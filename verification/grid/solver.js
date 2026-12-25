'use strict';
// Run from the project root: node verification/grid/grid.js [--check]
(function (root,factory) {
  if (typeof module==='object' && module.exports) module.exports=factory(require('../../engine.js'));
  else root.FloodGrid=factory(root.FloodEngine);
})(globalThis,function(engine){
function assert(ok) { if (!ok) throw new Error('Grid verification failed'); }
assert.equal=(a,b)=>assert(a===b);
const {route, intensity, layout} = engine.math;
const dt = 0.5, minutes = 90;
const D = [1.1, 2.6, 0, 1.8, 0.7];
const loss = [12, 0, 0, 2, 85];

// Subdivide every physical footprint; resample only the analytic surface.
function geometry(base, scale) {
  const width = base.nx * scale, height = base.ny * scale;
  const n = width * height, dx = base.dx / scale, cell = dx * dx;
  assert(4 * Math.max(...D) * dt / cell <= 1);
  const land = new Uint8Array(n), z = new Float64Array(n);
  const parent = new Int32Array(n), weight = new Float64Array(n);
  const drains = [];
  for (let i=0; i<n; i++) {
    const x = i % width, y = Math.floor(i/width);
    const j = Math.floor(y/scale) * base.nx + Math.floor(x/scale);
    land[i] = base.land[j];
    parent[i] = j;
    weight[i] = base.rainfallWeight[j];
    if (base.drains.includes(j)) drains.push(i);
    const u = ((x + 0.5)/scale - 0.5 - 24)/24;
    const v = ((y + 0.5)/scale - 0.5 - 20)/20;
    z[i] = 0.035 + 0.27*u*u + 0.23*v*v + 0.08*u*v - (land[i]===1 ? 0.035 : 0);
    if (scale===1) assert.equal(z[i], base.terrain[i]);
  }
  assert.equal(drains.length * cell, base.drains.length * base.dx**2);
  assert.equal(weight.reduce((a,b)=>a+b,0)*cell, 43200);
  for (let c=0; c<D.length; c++) {
    assert.equal(land.filter(l=>l===c).length * cell, base.land.filter(l=>l===c).length * base.dx**2);
  }
  const a = [], b = [], alpha = [], dz = [];
  function link(i,j) {
    const d = D[land[i]], e = D[land[j]];
    if (!d || !e) return;
    a.push(i); b.push(j); alpha.push(2*d*e/(d+e)*dt/cell); dz.push(z[i]-z[j]);
  }
  for (let i=0; i<n; i++) {
    if (i % width < width-1) link(i,i+1);
    if (i < n-width) link(i,i+width);
  }
  const faces = {a:Int32Array.from(a),b:Int32Array.from(b),
    alpha:Float64Array.from(alpha),dz:Float64Array.from(dz)};
  return {n, width, height, dx, cell, faces, land, weight, drains, parent};
}


function run({duration=15,plan='baseline',drain=100,scale=2,frames=false}={}) {
  assert([15,60].includes(duration) && engine.plans.includes(plan));
  assert([1,2].includes(scale) && [0,25,50,75,100].includes(drain));
  const base = layout(plan==='green'||plan==='hybrid');
  const {n,width,height,dx,cell,faces,land,weight,drains,parent}=geometry(base,scale);
  const h = new Float64Array(n), dh = new Float64Array(n);
  const average = new Float64Array(base.land.length);
  const uptake = Float64Array.from(land,l=>loss[l]*dt/3600000);
  const cap = 0.04*drain/100*(plan==='drains'||plan==='hybrid'?2:1);
  const sink = cap * dt / (scale**2 * cell); // Capacity divided evenly over inlet area.
  const rain = 1440/duration;
  const ref = scale===1 ? engine.run({rain,duration,tail:minutes-duration,drain,plan,dt}) : null;
  let input = 0, infiltrated = 0, drained = 0;
  let maxDepth = 0, maxResidual = 0;
  const thresholds = [2,5,8];
  const series = thresholds.map(cm=>({cm,areas:[0],averaged:[0]}));
  const history = frames ? [h.slice()] : null;
  for (let step=1; step<=minutes*60/dt; step++) {
    const p = intensity((step-0.5)*dt,duration*60,rain)*dt/3600000;
    input += p * n * cell;
    let sum = 0;
    for (let i=0; i<n; i++) {
      const wet = h[i] + weight[i]*p;
      const used = Math.min(wet,uptake[i]);
      h[i] = wet-used;
      sum += used;
    }
    infiltrated += sum*cell;
    for (const i of drains) {
      const out = Math.min(h[i],sink);
      h[i] -= out; drained += out*cell;
    }
    route(h,dh,faces);
    if (step % (60/dt) !== 0) continue;
    const minute = step*dt/60;
    if (history) history.push(h.slice());
    average.fill(0);
    let storage = 0;
    for (let i=0; i<n; i++) {
      assert(h[i]>=0);
      if (ref) assert.equal(h[i],ref.frames[minute].depth[i]);
      maxDepth = Math.max(maxDepth,h[i]);
      storage += h[i]*cell;
      average[parent[i]] += h[i]/(scale*scale);
    }
    for (const {cm,areas,averaged} of series) {
      let area=0, common=0;
      for(let i=0;i<n;i++) if (land[i]===1 && h[i]>=cm/100) area += cell;
      for(let i=0;i<average.length;i++) {
        if (base.land[i]===1 && average[i]>=cm/100) common += base.dx**2;
      }
      areas.push(area);
      averaged.push(common);
    }
    maxResidual = Math.max(maxResidual,Math.abs(input-infiltrated-drained-storage));
  }
  assert(Math.abs(input-1036.8) < 1e-8 && maxResidual<1e-7);
  const integral = xs=>xs.slice(1).reduce((s,v,i)=>s+(xs[i]+v)/2,0);
  const rows=series.map(({cm,areas,averaged})=>({
    duration_min:duration, plan, availability_pct:drain, cutoff_cm:cm, grid_m:dx, step_s:dt,
    peak_m2:Math.max(...areas), first_peak_min:Math.max(...areas)>0?areas.indexOf(Math.max(...areas)):null,
    exposure_m2_min:integral(areas), max_depth_mm:+(maxDepth*1000).toFixed(4),
    pooled_peak_m2:Math.max(...averaged), pooled_exposure_m2_min:integral(averaged)}));
  return {rows,series,maxResidual,nx:width,ny:height,dx,land,frames:history};
}
return Object.freeze({run});
});
