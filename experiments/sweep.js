'use strict';
// From the repository root, run node experiments/sweep.js [--check | --refine].
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const engine = require('../engine.js');
const total = 24, horizon = 90;


function measure(run, threshold_cm) {
  const { frames, params, land, dx, summary } = run;
  const areas = frames.map(({depth, roadArea}) => {
    let area = 0;
    for (let i = 0; i < land.length; i++) {
      if (land[i] === 1 && depth[i] >= threshold_cm / 100) area += dx * dx;
    }
    if (threshold_cm === 5) assert.equal(area, roadArea);
    return area;
  });
  const peak = Math.max(...areas);
  // One-minute trapezoidal integral. The last frame can still contain water.
  const integral = areas.slice(1).reduce((sum, a, i) => sum + (areas[i] + a) / 2, 0);
  const wet = areas.flatMap((a, i) => a > 0 ? [i] : []);
  return {
    rain_mm: total, duration_min: params.duration, availability_pct: params.drain,
    plan: params.plan, threshold_cm, peak_road_m2: peak,
    first_peak_min: peak ? areas.indexOf(peak) : '', first_wet_min: wet[0] ?? '',
    last_wet_min: wet.at(-1) ?? '', wet_samples: wet.length,
    road_m2_min: integral, road_at_90_m2: areas.at(-1),
    max_depth_mm: (summary.peakDepth * 1000).toFixed(4),
    max_depth_min: summary.peakMinute, storage_at_90_m3: summary.volume.toFixed(3)
  };
}

function sweep(step) {
  const rows = [];
  for (const duration of [15, 60]) {
    for (const drain of [0, 25, 50, 75, 100]) {
      for (const plan of engine.plans) {
        const run = engine.run({rain: total * 60 / duration, duration, drain, plan,
                                tail: horizon - duration, dt: step});
        assert.equal(run.frames.length, horizon + 1);
        assert.ok(Math.abs(run.summary.input - 1036.8) < 1e-8);
        assert.ok(run.summary.maxAbsError < 1e-7);
        for (const threshold of [2, 5, 8]) rows.push(measure(run, threshold));
      }
    }
  }
  assert.equal(rows.length, 120);
  return rows;
}

function compare(rows) {
  const pairs = rows.filter(r => r.duration_min === 15);
  const match = (r, plan, duration) => rows.find(other =>
    other.plan === plan && other.duration_min === duration &&
    other.threshold_cm === r.threshold_cm && other.availability_pct === r.availability_pct);
  const larger = pairs.filter(r => {
    const slow = match(r, r.plan, 60);
    return r.peak_road_m2 > slow.peak_road_m2 && r.road_m2_min > slow.road_m2_min;
  });
  const reversals = rows.filter(r => r.plan === 'green').filter(r => {
    const drains = match(r, 'drains', r.duration_min);
    return (r.peak_road_m2 - drains.peak_road_m2) * (r.road_m2_min - drains.road_m2_min) < 0;
  });
  console.log('Larger burst on both metrics:', larger.length, '/', pairs.length);
  console.log('Garden vs inlet rank reversals [duration, availability, threshold]:',
    reversals.map(r => [r.duration_min, r.availability_pct, r.threshold_cm]));
}

const rows = sweep(2);
compare(rows);
const csv = [Object.keys(rows[0]), ...rows.map(Object.values)].map(row => row.join(',')).join('\n') + '\n';
const file = join(__dirname, 'sweep.csv');
if (process.argv.includes('--refine')) {
  const fine = sweep(0.5);
  compare(fine);
  const delta = key => rows.map((r, i) => Math.abs(r[key] - fine[i][key]));
  console.log('Changed peak road areas:', delta('peak_road_m2').filter(Boolean).length);
  for (const key of ['peak_road_m2', 'road_m2_min', 'max_depth_mm']) {
    console.log('Maximum rounded difference in', key, Math.max(...delta(key)).toFixed(4));
  }
} else if (process.argv.includes('--check')) {
  if (csv !== readFileSync(file, 'utf8').replace(/\r\n/g, '\n')) {
    throw new Error('Recomputed results differ from sweep.csv');
  }
  console.log('All 120 rows reproduced.');
} else {
  writeFileSync(file, csv);
  console.log('Wrote 120 rows to experiments/sweep.csv');
}
