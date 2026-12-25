/* FloodTwin: conservative, deterministic surface-storage experiment. SI units internally. */
(function (root, factory) {
  'use strict';
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.FloodEngine = engine;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const NX = 48, NY = 36, DX = 5, CELL = DX * DX, N = NX * NY, THRESHOLD = 0.05;
  const plans = Object.freeze(['baseline', 'green', 'drains', 'hybrid']);
  const defaults = Object.freeze({rain: 60, duration: 60, drain: 100, plan: 'baseline', dt: 2, tail: 30});
  // Synthetic design values in the order grass, road, roof, paving, garden.
  const infiltration = [12, 0, 0, 2, 85]; // mm/h
  const diffusivity = [1.1, 2.6, 0, 1.8, 0.7]; // m²/s
  const INLET = 0.04; // nominal m³/s per inlet at full availability

  function configure(input) {
    const p = Object.assign({}, defaults, input);
    for (const [k, min, max] of [['rain',0,300], ['duration',1,input.quarters===undefined?180:360], ['drain',0,200]]) {
      if (!Number.isFinite(p[k]) || p[k] < min || p[k] > max) throw new RangeError(k);
    }
    if (p.quarters!==undefined) {
      if (!Array.isArray(p.quarters) || !p.quarters.length || p.quarters.length>24 ||
          Array.from(p.quarters).some(v=>!Number.isFinite(v)||v<0||v>200))
        throw new RangeError('Expected 1–24 consecutive quarter-hour rain depths in mm');
      p.duration=15*p.quarters.length;
      p.rain=p.quarters.reduce((a,b)=>a+b,0)*60/p.duration;
    }
    if (!Number.isInteger(p.duration)) throw new RangeError('duration must be whole minutes');
    if (!Number.isInteger(p.tail) || p.tail<0 || p.tail>180) throw new RangeError('tail must be 0–180 whole minutes');
    if (!plans.includes(p.plan)) throw new RangeError('plan');
    if (![0.5,1,2].includes(p.dt)) throw new RangeError('dt must be 0.5, 1 or 2 seconds');
    return p;
  }

  function layout(green) {
    const streets = {x:[[9,10],[22,24],[37,38]], y:[[8,9],[18,20],[29,30]]};
    const buildings = [], drains = [], gardens = [];
    const land = new Uint8Array(N), terrain = new Float64Array(N);
    const rainfallWeight = new Float64Array(N).fill(1);
    const xs = [[0,8],[11,21],[25,36],[39,47]], ys = [[0,7],[10,17],[21,28],[31,35]];
    for (let y=0; y<NY; y++) for (let x=0; x<NX; x++) {
      const i = y*NX+x;
      const road = streets.x.some(([a,b])=>x>=a && x<=b) || streets.y.some(([a,b])=>y>=a && y<=b);
      const u=(x-24)/24, v=(y-20)/20;
      // Gentle bowl graded toward the central intersection. Street cut 35 mm.
      terrain[i] = 0.035 + 0.27*u*u + 0.23*v*v + 0.08*u*v - (road ? 0.035 : 0);
      if (road) land[i]=1;
    }
    for (const y of [9,20,29]) for (const x of [10,24,37]) drains.push(y*NX+x);
    for (let row=0;row<4;row++) for(let col=0;col<4;col++) {
      const [left,right] = xs[col], [top,bottom] = ys[row];
      const wide=right-left>9;
      const strips=wide && (row+col)%2===1 ? [[left+1,left+4],[left+6,right-1]] : [[left+1+(row+col)%2,right-1-(row%2)]];
      for (let y=top;y<=bottom;y++) for(let x=left;x<=right;x++) {
        const i=y*NX+x;
        const garden = (x===(col<2?right:left) && y>top && y<bottom) ||
          (y===(row<2?bottom:top) && x>left && x<right);
        if (garden) gardens.push(i);
        land[i] = (green && garden) ? 4 : ((x===left || y===top || x===right || y===bottom || (row+col)%3===0) ? 0 : 3);
      }
      for (const [a,b] of strips) {
        const t=top+1+(row!==3?(row+col)%2:0), end=bottom-1-((col+1)%2 && row!==3 ? 1 : 0);
        buildings.push({x:a,y:t,w:b-a+1,h:end-t+1});
        for(let y=t;y<=end;y++) for(let x=a;x<=b;x++) {
          const i=y*NX+x;
          land[i]=2;
          rainfallWeight[i]=0;
          // Equal halves of each roof column drain to the two drip lines.
          rainfallWeight[(t-1)*NX+x]+=0.5;
          rainfallWeight[(end+1)*NX+x]+=0.5;
        }
      }
    }
    return {nx:NX,ny:NY,dx:DX,terrain,land,buildings,streets,drains,gardens,rainfallWeight};
  }

  // Symmetric unit-mean triangular storm. Midpoint integration is exact
  // because all steps end on the midpoint of a whole-minute storm.
  function intensity(t, duration, mean) {
    if (t<=0 || t>=duration) return 0;
    return 4*mean*Math.min(t/duration,1-t/duration);
  }

  function links(map,dt) {
    const a=[],b=[],alpha=[],dz=[];
    function add(i,j) {
      const d1=diffusivity[map.land[i]],d2=diffusivity[map.land[j]];
      if (!d1 || !d2) return;
      a.push(i); b.push(j);
      dz.push(map.terrain[i]-map.terrain[j]);
      alpha.push(2*d1*d2/(d1+d2)*dt/CELL);
    }
    for (let i=0;i<N;i++) {
      if (i%NX<NX-1) add(i,i+1);
      if (i<N-NX) add(i,i+NX);
    }
    return {a:Int32Array.from(a), b:Int32Array.from(b), alpha:Float64Array.from(alpha), dz:Float64Array.from(dz)};
  }

  // Face fluxes use one common water level snapshot. Each face changes both
  // cells by the same amount with opposite signs, including on dry ground.
  function route(h,dh,faces) {
    const {a,b,alpha,dz}=faces;
    dh.fill(0);
    for(let k=0;k<a.length;k++) {
      const i=a[k],j=b[k];
      const jump=h[i]-h[j]+dz[k];
      const delta=alpha[k]*(jump>0 ? Math.min(jump,h[i]) : Math.max(jump,-h[j]));
      dh[i]-=delta;
      dh[j]+=delta;
    }
    for(let i=0;i<h.length;i++) h[i]+=dh[i];
  }

  function run(input={}) {
    const params=configure(input);
    const {rain,duration,drain,plan,dt,quarters}=params;
    // The measured-input experiment uses constant intensity within each bin.
    const rate=t=>quarters ? 4*(quarters[Math.floor(t/900)]??0) : intensity(t,duration*60,rain);
    const map=layout(plan==='green'||plan==='hybrid');
    const {land,drains,rainfallWeight}=map;
    const faces=links(map,dt);
    const cap=INLET*drain/100*(plan==='drains'||plan==='hybrid'?2:1);
    const sink=cap*dt/CELL, uptake=Float64Array.from(land,c=>infiltration[c]*dt/3600000);
    const h=new Float64Array(N),dh=new Float64Array(N);
    const frames=[];
    const summary={peakDepth:0,peakMinute:0,peakArea:0,peakRoadArea:0,peakVolume:0,maxAbsError:0};
    let rainVolume=0,removed=0,absorbed=0;
    function sample(minute) {
      let maxDepth=0,area=0,roadArea=0,volume=0;
      for(let i=0;i<N;i++) {
        volume+=h[i]*CELL;
        if (h[i]>maxDepth) maxDepth=h[i];
        if (h[i]>=THRESHOLD) {
          area+=CELL;
          if(land[i]===1)roadArea+=CELL;
        }
      }
      const error=rainVolume-absorbed-removed-volume;
      frames.push({minute,rain:rate(minute*60),depth:h.slice(),maxDepth,area,roadArea,
        volume,input:rainVolume,infiltrated:absorbed,drained:removed,error});
      if (maxDepth>summary.peakDepth) {summary.peakDepth=maxDepth;summary.peakMinute=minute;}
      summary.peakArea=Math.max(summary.peakArea,area);
      summary.peakRoadArea=Math.max(summary.peakRoadArea,roadArea);
      summary.peakVolume=Math.max(summary.peakVolume,volume);
      summary.maxAbsError=Math.max(summary.maxAbsError,Math.abs(error));
    }
    sample(0);
    for(let step=1;step<=(duration+params.tail)*60/dt;step++) {
      const p=rate((step-0.5)*dt)*dt/3600000;
      rainVolume+=p*N*CELL;
      let loss=0;
      for(let i=0;i<N;i++) {
        const wet=h[i]+rainfallWeight[i]*p;
        const infiltrated=Math.min(wet,uptake[i]);
        h[i]=wet-infiltrated;
        loss+=infiltrated;
      }
      absorbed+=loss*CELL;
      for(let k=0;k<drains.length;k++) {
        const i=drains[k],out=Math.min(h[i],sink);
        h[i]-=out; removed+=out*CELL;
      }
      route(h,dh,faces);
      if(step%(60/dt)===0) sample(step*dt/60);
    }
    const last=frames[frames.length-1];
    for(const k of ['input','infiltrated','drained','volume','error'])summary[k]=last[k];
    return Object.assign(map,{frames,params,summary,dt,inletCapacity:cap,threshold:THRESHOLD});
  }
  return Object.freeze({run,defaults,plans,threshold:THRESHOLD,
    // Expose operators for reproducible small-scale verification.
    math:Object.freeze({route,links,layout,intensity})});
});
