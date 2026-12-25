'use strict';
// Run with: node --test tests/engine.test.js
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {run,math,plans}=require('../engine.js');
const {route,layout,links,intensity}=math;
const close=(actual,expected,tolerance=1e-9)=>
  assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected} by more than ${tolerance}`);
const sum=array=>array.reduce((s,x)=>s+x,0);
const storm=(minutes,plan='baseline',dt=2)=>run({
  rain:24*60/minutes,duration:minutes,tail:90-minutes,plan,dt
});

test('The storm triangle integrates to its requested depth, including odd durations',()=>{
  for (const duration of [1,15,37,60,120,179]) for (const dt of [0.5,1,2]) {
    let depth=0;
    for(let t=dt/2;t<duration*60;t+=dt)depth+=intensity(t,60*duration,55)*dt/3600;
    close(depth,55*duration/60);
    assert.equal(intensity(30*duration,60*duration,55),110);
    assert.equal(intensity(60*duration+1,60*duration,55),0);
  }
});

test('Roof redistribution and garden retrofits preserve the contributing area',()=>{
  const dry=layout(false),green=layout(true);
  assert.equal(dry.nx*dry.ny*dry.dx**2,43200);
  assert.equal(sum(dry.rainfallWeight),1728);
  assert.deepEqual(dry.rainfallWeight,green.rainfallWeight);
  assert.equal(dry.buildings.length,20);
  assert.equal(dry.gardens.length,216);
  assert.equal(new Set(dry.gardens).size,216);
  assert.equal(new Set(dry.drains).size,9);
  for(const inlet of dry.drains)assert.equal(dry.land[inlet],1);
  for(const i of dry.gardens)assert.equal(dry.land[i]===0 && green.land[i]===4,true);
  for(let i=0;i<dry.land.length;i++)assert.equal(dry.rainfallWeight[i]===0,dry.land[i]===2);
  assert.deepEqual(green.terrain,dry.terrain);
});

test('Every face joins adjacent ground cells and satisfies the explicit positivity bound',()=>{
  for(const green of [false,true]){
    const map=layout(green),f=links(map,2);
    const weights=new Float64Array(map.land.length);
    for(let k=0;k<f.a.length;k++){
      const i=f.a[k],j=f.b[k];
      assert.ok(j-i===map.nx || (j-i===1 && j%map.nx!==0));
      assert.ok(map.land[i]!==2 && map.land[j]!==2);
      assert.ok(f.alpha[k]>0);
      weights[i]+=f.alpha[k];
      weights[j]+=f.alpha[k];
    }
    close(Math.max(...weights),0.832);
    assert.ok(weights.every(w=>w<=1));
  }
});

test('A lake at rest over sloping terrain remains stationary',()=>{
  const z=[0,0.25,0.5,1,2];
  const h=Float64Array.from(z,v=>Math.max(0,1-v));
  const start=h.slice();
  const f={a:[0,1,2,3],b:[1,2,3,4],dz:[-0.25,-0.25,-0.5,-1],alpha:[0.2,0.2,0.2,0.2]};
  for(let t=0;t<100;t++)route(h,new Float64Array(h.length),f);
  assert.deepEqual(h,start);
});

test('A wet cell above a steep dry step can lose at most its stored water',()=>{
  const f={a:[0,0,0,0],b:[1,2,3,4],dz:[5,4,10,2],alpha:[0.208,0.208,0.208,0.208]};
  const h=Float64Array.of(0.001,0,0,0,0);
  route(h,new Float64Array(h.length),f);
  close(h[0],0.000168);
  close(sum(h),0.001);
  assert.ok(h.every(v=>v>=0));
});

test('Two level cells reproduce the exact discrete solution and approach the continuous exponential',()=>{
  // Initial depths 0.3 and 0.1 m, K=1 m²/s, dx=5 m, total time=10 s.
  const exact=0.2+0.1*Math.exp(-2*10/25);
  const errors=[];
  for(const dt of [2,1,0.5]){
    const h=Float64Array.of(0.3,0.1);
    const f={a:[0],b:[1],dz:[0],alpha:[dt/25]};
    for(let t=0;t<10;t+=dt)route(h,new Float64Array(2),f);
    close(sum(h),0.4);
    close(h[0],0.2+0.1*(1-2*dt/25)**(10/dt),1e-13);
    errors.push(Math.abs(h[0]-exact));
  }
  assert.ok(errors[1]<errors[0] && errors[2]<errors[1]);
});

test('Dry conditions remain exactly dry and closed drains remove no water',()=>{
  const dry=run({rain:0,duration:3,tail:1,plan:'hybrid'});
  for(const f of dry.frames)assert.ok(f.depth.every(v=>v===0));
  assert.equal(dry.summary.error,0);
  const blocked=run({rain:30,duration:10,tail:3,drain:0});
  assert.equal(blocked.summary.drained,0);
  close(blocked.summary.infiltrated+blocked.summary.volume,216,1e-7);
});

test('All four designs conserve mass at each reported minute and keep roofs dry',()=>{
  for(const plan of plans){
    const result=storm(15,plan);
    assert.equal(result.frames.length,91);
    close(result.summary.input,1036.8,1e-7);
    let previous=result.frames[0];
    for(const f of result.frames){
      assert.ok(f.depth.every((h,i)=>h>=0 && Number.isFinite(h) && (h===0 || result.land[i]!==2)));
      assert.ok(previous.drained<=f.drained && previous.infiltrated<=f.infiltrated);
      assert.ok(f.drained-previous.drained<=60*result.inletCapacity*result.drains.length+1e-8);
      close(f.input,f.drained+f.infiltrated+sum(f.depth)*result.dx**2,1e-7);
      assert.ok(Math.abs(f.error)<1e-7);
      const count=f.depth.reduce((n,x)=>n+(x>=0.05),0);
      assert.equal(f.area,25*count);
      assert.ok(f.roadArea<=f.area);
      previous=f;
    }
  }
});

test('Equal-volume short and extended storms give distinct, repeatable exposure',()=>{
  const short=storm(15), long=storm(60);
  close(short.summary.input,long.summary.input);
  assert.equal(short.summary.peakRoadArea,5775);
  assert.equal(long.summary.peakRoadArea,2325);
  assert.deepEqual(short.summary,storm(15).summary);
});

test('The four paired cases remain within 0.05 mm of peak depth when the step is quartered',()=>{
  const table=[];
  for(const duration of [15,60]) for(const plan of ['baseline','hybrid']){
    const results=[2,1,0.5].map(dt=>{
      const s=storm(duration,plan,dt).summary;
      table.push({duration,plan,dt,peak_mm:+(1000*s.peakDepth).toFixed(4),minute:s.peakMinute,
        area_m2:s.peakArea,road_m2:s.peakRoadArea,stored_m3:+s.volume.toFixed(4)});
      return s;
    });
    const [a,b,c]=results;
    assert.ok(Math.abs(a.peakDepth-c.peakDepth)<0.00005);
    assert.ok(Math.abs(b.peakDepth-c.peakDepth)<Math.abs(a.peakDepth-c.peakDepth));
    assert.ok(Math.abs(a.peakArea-c.peakArea)<=25);
    assert.equal(a.peakRoadArea,c.peakRoadArea);
  }
  if(process.env.REPORT==='1')console.table(table);
});

test('Rejects invalid parameters instead of silently simulating them',()=>{
  for(const invalid of [{rain:-1},{duration:1.25},{duration:0},{drain:NaN},{dt:3},{tail:-1},{plan:'pipe'}])
    assert.throws(()=>run(invalid),RangeError);
});

test('Quarter-hour radar input is mass-conserving and ceases at its boundary',()=>{
  const E = require('../engine.js');
  const {frames,summary}=E.run({quarters:[0,8,4,12],tail:3});
  assert.equal(frames.length,64);
  for(const [min,rate,mm] of [[0,0,0],[15,32,0],[30,16,8],[45,48,12],[60,0,24],[63,0,24]]){
    assert.equal(frames[min].rain,rate);
    assert.ok(Math.abs(frames[min].input-43.2*mm)<1e-7);
  }
  assert.ok(summary.maxAbsError<1e-7);
  for(const bad of [[],[-1],[NaN],[Infinity],[null],[201],new Array(3),Array(25).fill(0)]){
    assert.throws(()=>E.run({quarters:bad}),RangeError);
  }
});
