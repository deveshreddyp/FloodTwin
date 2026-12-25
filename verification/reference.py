"""Check the two baseline hydrographs against a second implementation of MODEL.md."""
import json
from pathlib import Path
import subprocess

import numpy as np

DT, CELL, MINUTES = 2, 25, 90  # seconds, m², minutes
ROOT = Path(__file__).resolve().parents[1]


def browser_output(duration):
    """Fetch the land raster and comparison targets. No intermediate solver data."""
    script = """
      const duration = Number(process.argv[1]);
      const {land, frames} = require('./engine.js').run({
        duration, rain: 1440 / duration, tail: 90-duration,
        plan: 'baseline', drain: 100, dt: 2
      });
      process.stdout.write(JSON.stringify({
        land: Array.from(land), frames: frames.map(f => ({...f, depth: Array.from(f.depth)}))
      }));
    """
    data = json.loads(subprocess.check_output(
        ['node', '-e', script, str(duration)], cwd=ROOT))
    return np.array(data['land']).reshape(36, 48), data['frames']


def rain_weights(land):
    """Find each vertical run of roof pixels and its two drip edges."""
    weights = (land != 2).astype(float)
    for x, roof in enumerate((land == 2).T):
        edges = np.flatnonzero(np.diff(roof, prepend=False, append=False))
        for top, stop in edges.reshape(-1, 2):
            weights[[top - 1, stop], x] += (stop - top) / 2
    np.testing.assert_equal(weights.sum(), land.size)
    return weights


def reference(land, duration):
    y, x = np.indices(land.shape)
    u, v = (x - 24) / 24, (y - 20) / 20
    bed = 0.27*u**2 + 0.23*v**2 + 0.08*u*v + 0.035*(land != 1)
    weights = rain_weights(land)
    soak = np.choose(land, [12, 0, 0, 2]) * DT / 3_600_000
    capacity = np.zeros_like(bed)
    capacity[np.ix_([9, 20, 29], [10, 24, 37])] = 0.04 * DT / CELL

    # Mean resistance on interior faces. A roof presents infinite resistance.
    resistance = np.choose(land, [1/1.1, 1/2.6, np.inf, 1/1.8])
    kx = (DT / CELL) / ((resistance[:, 1:] + resistance[:, :-1]) / 2)
    ky = (DT / CELL) / ((resistance[1:] + resistance[:-1]) / 2)

    # Integrate the triangular storm analytically at every step boundary.
    t = np.minimum(1, np.arange(0, MINUTES*60 + DT, DT) / (60*duration))
    rain = 0.024 * np.where(t <= 0.5, 2*t**2, 1 - 2*(1-t)**2)
    h = np.zeros_like(bed)
    absorbed = drained = 0.0
    yield h.copy(), [0, 0, 0, 0]
    for step, increment in enumerate(np.diff(rain), 1):
        h += increment * weights
        loss = np.minimum(h, soak)
        h -= loss
        absorbed += CELL * loss.sum()
        out = np.minimum(h, capacity)
        h -= out
        drained += CELL * out.sum()

        # x and y staggered flux arrays. Zero outer flux closes the domain.
        level = bed + h
        east = kx * np.clip(-np.diff(level, axis=1), -h[:, 1:], h[:, :-1])
        south = ky * np.clip(-np.diff(level, axis=0), -h[1:], h[:-1])
        h -= np.diff(east, axis=1, prepend=0, append=0)
        h -= np.diff(south, axis=0, prepend=0, append=0)
        if step * DT % 60 == 0:
            yield h.copy(), [CELL*land.size*rain[step], absorbed, drained, CELL*h.sum()]


def check(duration):
    land, frames = browser_output(duration)
    np.testing.assert_equal(len(frames), MINUTES + 1)
    depths, budgets = map(np.stack, zip(*reference(land, duration)))
    target = np.array([f['depth'] for f in frames]).reshape(depths.shape)
    keys = ['input', 'infiltrated', 'drained', 'volume']
    expected = np.array([[f[k] for k in keys] for f in frames])
    road = CELL * np.count_nonzero((depths >= 0.05) & (land == 1), axis=(1, 2))
    np.testing.assert_array_equal([f['minute'] for f in frames], np.arange(MINUTES + 1))
    np.testing.assert_array_equal(road, [f['roadArea'] for f in frames])
    np.testing.assert_allclose(depths, target, atol=1e-11, rtol=0, equal_nan=False)
    np.testing.assert_allclose(budgets, expected, atol=1e-7, rtol=0, equal_nan=False)
    np.testing.assert_allclose(budgets[:, 0], budgets[:, 1:].sum(axis=1), atol=1e-7, rtol=0)
    print(f'{duration} min | {depths.size:,} depths | max abs differences '
          f'{np.max(abs(depths-target)):.3e} m, {np.max(abs(budgets-expected)):.3e} m³ '
          f'| road areas identical, peak {road.max():,} m²')


if __name__ == '__main__':
    for minutes in (15, 60):
        check(minutes)
