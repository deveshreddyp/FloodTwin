'use strict';
const $=id=>document.getElementById(id);
const set=(id,text)=>$(id).textContent=text;
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:1});
const designs={baseline:'Existing streets',green:'Rain gardens',drains:'Larger inlets',hybrid:'Both upgrades'};
const initial={mode:'time',plan:'baseline',duration:15,drain:100,cut:5,minute:null};
const labels=['A','B'], strokes=['#006f72','#b94d22'];
const memo=new Map();
let state={...initial},pair=[],playing=null,selected=null,simId=0,toastId;
function fromURL(){
  const q=new URLSearchParams(location.search);
  for(const [k,v] of Object.entries({mode:['time','plan'],plan:[...Object.keys(designs),'duel'],duration:[15,60],drain:[0,25,50,75,100],cut:[2,5,8]})){
    state[k]=v.find(x=>String(x)===q.get(k))??initial[k];
  }
  const m=q.get('minute');
  if(m!==null&&/^\d+$/.test(m)&&+m<=90)state.minute=+m;
}
function shareURL(){
  const url=new URL(location.href);url.hash='';url.search='';
  for(const [k,v] of Object.entries(state))if(v!==initial[k])url.searchParams.set(k,v);
  return url.href;
}
function toast(t,wait=2300){
  clearTimeout(toastId);set('status',t);$('status').hidden=false;
  toastId=setTimeout(()=>$('status').hidden=true,wait);
}
function calc(duration,plan,drain,cut,dt=2){
  const key=[duration,plan,drain,dt].join('-');
  if(!memo.has(key)){
    if(memo.size>=9)memo.delete(memo.keys().next().value);
    memo.set(key,FloodEngine.run({duration,tail:90-duration,rain:1440/duration,plan,drain,dt}));
  }
  const r=memo.get(key);
  const series=r.frames.map(f=>{
    let n=0;
    for(let i=0;i<f.depth.length;i++)if(r.land[i]===1&&f.depth[i]>=cut/100)n++;
    return n*r.dx*r.dx;
  });
  const peak=Math.max(...series), at=peak?series.indexOf(peak):r.summary.peakMinute;
  const exposure=series.slice(1).reduce((s,v,i)=>s+(v+series[i])/2,0);
  return {r,peak,at,series,exposure};
}
function summarize(){
  const [a,b]=pair,t=state.mode==='time',cut=state.cut;
  const ratio=t?b.peak?(a.peak/b.peak).toFixed(2)+'×':a.peak?fmt(a.peak)+' m²':'Tie':
    a.peak===b.peak?'Tie':a.peak?Math.abs(100*(b.peak-a.peak)/a.peak).toFixed(1)+'%':fmt(b.peak)+' m²';
  set('ratio',ratio);
  set('meaning',a.peak===b.peak?'Equal peak road area at ≥ '+cut+' cm':t?
    b.peak?'the peak flooded road area in the burst (≥ '+cut+' cm)':'at ≥ '+cut+' cm at peak in A, none in B':
    (b.peak<a.peak?'less':'more')+' peak road area at ≥ '+cut+' cm in B vs. A');
  set('question',t?'What changes when 24 mm falls in 15 minutes instead of an hour?':
    'Which design limits flooding under the same '+state.duration+'-minute, 24 mm storm?');
  set('chartTitle','Road area with at least '+cut+' cm of water');
  const rev=(a.peak-b.peak)*(a.exposure-b.exposure)<0;
  const less=a.exposure<b.exposure?'A':'B';
  const final='At minute 90, A has '+fmt(a.series[90])+' m² at or above the threshold and B has '+fmt(b.series[90])+' m².';
  const peakHint=a.peak?'A reaches its largest footprint at minute '+a.at+' and its deepest water at minute '+a.r.summary.peakMinute+'. ':'A stays below the threshold. ';
  set('narrative',rev?'The ranking flips. '+(less==='A'?'B':'A')+' has the smaller peak, but '+less+' has less total exposure. '+final:peakHint+final);
  $('exposure').innerHTML='<strong>90-minute road exposure</strong>'+pair.map(({exposure},i)=>'<b class="'+(i?'b':'a')+'">'+labels[i]+' &nbsp;'+fmt(exposure)+' m²·min</b>').join('');
  set('hint','Exposure is the area under each curve, using one-minute samples. One cell is 25 m². The window ends at minute 90 even if water remains.');
  pair.forEach(({r},i)=>{
    const p=r.params;
    set('name'+i,t?(i?'60-min rain':'15-min burst'):designs[p.plan]);
    set('meta'+i,t?'24 mm · '+p.rain+' mm/h mean':p.duration+' min · '+p.rain+' mm/h mean');
  });
  $('balances').innerHTML=pair.map(({r},i)=>{
    const s=r.summary;
    const vals=[['Drained',s.drained,'#277cad'],['Infiltrated',s.infiltrated,'#35a889'],['On the surface',s.volume,'#eab56a']];
    return '<div class="'+(i?'b':'a')+'"><h2><i>'+labels[i]+'</i>'+designs[r.params.plan]+' · '+r.params.duration+' min</h2><div class="bar">'+vals.map(([,v,c])=>'<span style="background:'+c+';width:'+v/s.input*100+'%"></span>').join('')+'</div>'+vals.map(([k,v,c])=>'<div class="row"><span style="background:'+c+'"></span>'+k+'<b>'+v.toFixed(2)+' m³</b></div>').join('')+'</div>';
  }).join('');
  const err=Math.max(...pair.map(x=>x.r.summary.maxAbsError));
  set('check','Largest absolute balance error across both runs at sampled minutes: '+err.toExponential(2)+' m³.');
}
function chart(){
  if(!pair.length)return;
  const w=Math.floor($('chart').getBoundingClientRect().width)||900,h=w<520?190:206,ml=50,mr=15,y0=h-30;
  const mx=Math.max(...pair.map(x=>x.peak)), unit=mx>4000?1000:mx>1000?500:mx>200?100:25;
  const ceiling=Math.max(unit*2,Math.ceil(mx/unit)*unit);
  const x=m=>ml+(w-ml-mr)*m/90, y=n=>y0-(y0-22)*n/ceiling;
  const lin=(x1,y1,x2,y2,c,d='')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'" '+d+'/>';
  let s='<svg role="img" aria-label="Flooded road area in square metres versus elapsed minutes" viewBox="0 0 '+w+' '+h+'"><g font-size="12" fill="#49616b">';
  for(let i=0;i<=4;i++){
    const v=ceiling*i/4;
    s+=lin(ml,y(v),w-mr,y(v),'#dee7e7')+'<text x="41" y="'+(y(v)+4)+'" text-anchor="end">'+fmt(v)+'</text>';
  }
  for(let i=0;i<=90;i+=15)s+='<text text-anchor="middle" x="'+x(i)+'" y="'+(h-9)+'">'+i+'</text>';
  s+='</g>';
  pair.forEach(({series,at},i)=>{
    const pts=series.map((v,j)=>x(j)+','+y(v)).join(' '),col=strokes[i];
    s+='<polygon points="'+pts+' '+x(90)+','+y0+' '+x(0)+','+y0+'" fill="'+col+'" opacity=".075"/>';
    s+='<polyline fill="none" stroke-width="2.6" stroke-linejoin="round" stroke="'+col+'" '+(i?'stroke-dasharray="7 4"':'')+' points="'+pts+'"/>';
    const m=state.minute??at;
    s+=lin(x(m),22,x(m),y0,col,'stroke-dasharray="3 4" opacity=".55"')+'<circle cx="'+x(m)+'" cy="'+y(series[m])+'" r="5" fill="'+col+'" stroke="white" stroke-width="2"/>';
  });
  $('chart').innerHTML=s+'</svg>';
}
function draw(){
  const peaks=state.minute===null;
  $('peak').setAttribute('aria-pressed',peaks);
  set('stamp',peaks?'Peaks':state.minute+' min');
  $('scrub').value=state.minute??0;
  $('scrub').setAttribute('aria-valuetext',peaks?'Separate peak times. Choose a minute to synchronize.':state.minute+' minutes');
  const values=[];
  pair.forEach(({r,at,series,peak},i)=>{
    const m=state.minute??at,f=r.frames[m];
    set('road'+i,fmt(series[m])+' m²');
    set('time'+i,(peaks?(peak?'Peak footprint':'No crossing'):'Road')+' · '+m+' min');
    const canvas=$('map'+i);
    canvas.setAttribute('aria-label','Map '+labels[i]+', '+m+' min, '+series[m]+' square metres of road at or above '+state.cut+' cm. Arrow keys inspect cells.');
    StreetMap.render(canvas,r,f,selected);
    if(selected!=null)values.push(labels[i]+' '+(r.land[selected]===2?'roof':(100*f.depth[selected]).toFixed(2)+' cm'));
  });
  set('inspect',selected==null?'Tap either map to compare the same 5 m cell':'Cell '+(selected%48+1)+', '+(1+Math.floor(selected/48))+'   ·   '+values.join('   /   '));
}
function pause(){clearInterval(playing);playing=null;set('play','▶ Play')}
function seek(m){state.minute=m;draw();chart()}
function run(resetTime=true){
  pause();simId++;selected=null;
  if(resetTime)state.minute=null;
  const t=state.mode==='time';
  if(t&&state.plan==='duel')state.plan='baseline';
  if(!t&&state.plan==='baseline')state.plan='hybrid';
  $('durBox').hidden=t;
  set('planTitle',t?'Street design':'Compare with existing');
  $('plan').options[0].hidden=!t;
  $('plan').options[4].hidden=t;
  if(state.plan==='duel')set('planTitle','Design pair');
  for(const k of ['duration','plan','drain','cut'])$(k).value=state[k];
  for(const btn of $('mode').children)btn.setAttribute('aria-pressed',btn.dataset.value===state.mode);
  $('verify').disabled=false;set('verify','Check at 1 s steps');
  const plans=t?[state.plan,state.plan]:state.plan==='duel'?['green','drains']:['baseline',state.plan];
  pair=plans.map((p,i)=>calc(t?[15,60][i]:state.duration,p,state.drain,state.cut));
  summarize();draw();chart();compareGrid();
}
$('play').onclick=()=>{
  if(playing)return pause();
  if(state.minute===null||state.minute===90)seek(0);
  set('play','Ⅱ Pause');
  playing=setInterval(()=>{seek(state.minute+1);if(state.minute>=90)pause()},160);
};
$('peak').onclick=()=>{pause();seek(null)};
$('scrub').oninput=e=>{pause();seek(+e.target.value)};
$('chart').onclick=e=>{
  const b=$('chart').getBoundingClientRect();
  pause();seek(Math.max(0,Math.min(90,Math.round(90*(e.clientX-b.left-50)/(b.width-65)))));
};
for(const btn of $('mode').children)btn.onclick=()=>{state.mode=btn.dataset.value;run()};
for(const key of ['duration','plan','drain','cut'])$(key).onchange=e=>{state[key]=key==='plan'?e.target.value:+e.target.value;run()};
$('reset').onclick=()=>{state={...initial};run()};
$('example').onclick=()=>{
  state={...initial,mode:'plan',plan:'duel',duration:60,cut:2};run();document.querySelector('.intro').scrollIntoView();
};
$('share').onclick=async()=>{
  const url=shareURL();
  try{await navigator.clipboard.writeText(url);toast('Experiment link copied')}catch{window.prompt('Copy this experiment link',url)}
};
$('verify').onclick=()=>{
  const id=simId;$('verify').disabled=true;set('verify','Recomputing…');
  setTimeout(()=>{
    if(id!==simId)return;
    const fine=pair.map(({r})=>calc(r.params.duration,r.params.plan,state.drain,state.cut,1));
    const depth=Math.max(...pair.map(({r},i)=>Math.abs(r.summary.peakDepth-fine[i].r.summary.peakDepth)*1000));
    const areas=pair.map(({peak},i)=>Math.abs(peak-fine[i].peak));
    set('check','Halving the step from 2 s to 1 s changed peak road area by '+areas[0]+' m² in A and '+areas[1]+' m² in B. The larger change in peak depth was '+depth.toFixed(4)+' mm. Maximum 1 s balance error at sampled minutes: '+Math.max(...fine.map(x=>x.r.summary.maxAbsError)).toExponential(2)+' m³.');
    set('verify','1 s check complete');
  },60);
};
$('export').onclick=()=>{
  const rows=['case,storm_mm,duration_min,plan,inlet_pct,threshold_cm,step_s,minute,rain_mm_per_h,road_m2,max_depth_cm,rain_m3,infiltrated_m3,drained_m3,stored_m3,residual_m3'];
  pair.forEach(({r,series},i)=>r.frames.forEach(f=>rows.push([labels[i],24,r.params.duration,r.params.plan,state.drain,state.cut,r.dt,f.minute,f.rain,series[f.minute],f.maxDepth*100,f.input,f.infiltrated,f.drained,f.volume,f.error].join(','))));
  const a=document.createElement('a');a.download='FloodTwin-'+state.mode+'-'+state.plan+'-'+state.cut+'cm.csv';
  a.href=URL.createObjectURL(new Blob([rows.join('\n')+'\n'],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
for(const canvas of document.querySelectorAll('canvas')){
  const pick=e=>{
    const b=canvas.getBoundingClientRect();
    selected=Math.max(0,Math.min(47,Math.floor((e.clientX-b.left)/b.width*48)))+48*Math.max(0,Math.min(35,Math.floor((e.clientY-b.top)/b.height*36)));
    draw();
  };
  canvas.addEventListener('click',pick);
  canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')pick(e)});
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){selected=null;draw()}});
  canvas.onkeydown=e=>{
    const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-48,ArrowDown:48};
    if(e.key==='Escape')selected=null;
    else if(e.key in d){e.preventDefault();selected=Math.min(1727,Math.max(0,(selected??984)+d[e.key]))}
    draw();
  };
}
window.addEventListener('resize',chart);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
$('scale').innerHTML=StreetMap.breaks.map((v,i)=>'<span style="--swatch:'+StreetMap.colors[i]+'">'+v+'+</span>').join('');
fromURL();run(false);
function openPair(t,c,d){
  state={...initial,mode:'plan',plan:'duel',duration:t,cut:c,drain:d};
  run();document.querySelector('.intro').scrollIntoView();
}
function matrix(){
  const root=$('matrix');
  for(const duration of [15,60]){
    const grid=document.createElement('div');
    grid.innerHTML='<b>'+duration+' min</b>'+[0,25,50,75,100].map(d=>'<span>'+d+'%</span>').join('');
    for(const [t,c,d,a,b,g,h] of cases){
      if(t!==duration)continue;
      if(d===0)grid.insertAdjacentHTML('beforeend','<span>'+c+' cm</span>');
      const k=(a-b)*(g-h);
      const [cls,word]=k<0?['switch','Flip']:k===0?['tie','Tie']:a<b?['green','G']:['drains','I'];
      const btn=document.createElement('button');
      btn.className=cls;btn.textContent=word;
      const outcome=dx=>gridOrder(['green','drains'].map(plan=>gridCell(t,plan,d,c,dx)));
      if(outcome(5)!==outcome(2.5))btn.classList.add('sensitive');
      btn.title=t+' min, '+c+' cm, '+d+'% availability. Gardens vs larger inlets. Peak '+fmt(a)+' vs '+fmt(b)+' m². Exposure '+fmt(g)+' vs '+fmt(h)+' m²·min.';
      btn.setAttribute('aria-label',btn.title);btn.onclick=()=>openPair(t,c,d);
      grid.appendChild(btn);
    }
    root.appendChild(grid);
  }
}
matrix();

function gridCell(t,plan,d,c,dx){
  return gridResults.find(v=>v.duration_min===t&&v.plan===plan&&v.availability_pct===d&&v.cutoff_cm===c&&v.grid_m===dx);
}
function gridOrder([a,b]){
  return Math.sign(a.peak_m2-b.peak_m2)+','+Math.sign(a.exposure_m2_min-b.exposure_m2_min);
}
function compareGrid(){
  const lookup=dx=>pair.map(({r:{params:p}})=>gridCell(p.duration,p.plan,p.drain,state.cut,dx));
  const coarse=lookup(5),fine=lookup(2.5);
  const pooled=fine.map(v=>({peak_m2:v.pooled_peak_m2,exposure_m2_min:v.pooled_exposure_m2_min}));
  const same=gridOrder(coarse)===gridOrder(fine),time=state.mode==='time';
  const ratio=([a,b])=>b.peak_m2?(a.peak_m2/b.peak_m2).toFixed(2)+'×':null;
  const labels=pair.map((v,i)=>$('name'+i).textContent);
  const headline=same?'Both rankings hold on the finer grid':'The grid changes the ranking';
  set('gridTitle',headline);
  const numbers=time&&ratio(coarse)&&ratio(fine);
  set('shortGrid',numbers?'Grid check · '+ratio(coarse)+' → '+ratio(fine)+' ↓':(same?'Grid check · rankings hold ↓':'Grid check · ranking changes ↓'));
  $('shortGrid').classList.toggle('fragile',!same);
  const lower=(a,b)=>a===b?'Tie':labels[+(b<a)];
  set('gridNote',numbers?'The burst-to-hour ratio in peak road area changes from '+ratio(coarse)+' at 5 m to '+ratio(fine)+' at 2.5 m. The short storm produces a larger peak and greater exposure in 59 of 60 comparisons on each grid.':
    'Compare '+labels[0]+' (A) and '+labels[1]+' (B). In 4 of 30 garden versus inlet comparisons, changing the grid alters at least one ranking. Small differences deserve caution.');
  const f=n=>n.toLocaleString('en-US',{maximumFractionDigits:3});
  $('gridRows').innerHTML=[coarse,fine,pooled].map(([a,b],i)=>{
    const val=(k,unit)=>'<div class="lineVal"><span class="a">A &nbsp;'+f(a[k])+'</span><span class="b">B &nbsp;'+f(b[k])+'</span></div><small>Lower · '+lower(a[k],b[k])+'</small>';
    return '<div><h3>'+['5 m cells','2.5 m cells','2.5 m pooled to 5 m'][i]+'</h3><p>Peak road area · m²</p>'+val('peak_m2')+'<p>Exposure · m²·min</p>'+val('exposure_m2_min')+'</div>';
  }).join('');
}
let stage=-1,guideClock,guideFrame;
const tourSteps=[
  ['Each storm drops 1,036.8 m³. Compare the largest road footprints at different minutes.',()=>{
    state={...initial};run();document.querySelector('.intro').scrollIntoView();
  }],
  ['Watch both storms on the same clock. The short burst spreads across roads first.',()=>{
    seek(0);guideFrame=setInterval(()=>{if(state.minute>=90)clearInterval(guideFrame);else seek(state.minute+1)},84);
  }],
  ['A late snapshot gets the ranking backwards. At minute 90, only B still crosses 5 cm.',()=>{
    seek(90);document.querySelector('.playback').scrollIntoView({block:'center'});
  }],
  ['On the coarse grid, gardens reduce the peak more. Larger inlets reduce total exposure more.',()=>{
    openPair(60,2,100);document.querySelector('.maps').scrollIntoView({block:'center'});
  }],
  ['Smaller cells change the peak winner. The safer scientific conclusion is that this ranking is fragile.',()=>{
    $('grid').scrollIntoView({block:'center'});
  }],
  ['Do these equations transfer to a real sensor? Check the misses on six later Brooklyn storms.',()=>{
    $('method').previousElementSibling.scrollIntoView({block:'center'});
  }]
];
function endTour(){
  clearTimeout(guideClock);clearInterval(guideFrame);stage=-1;$('tour').hidden=true;
}
function advance(){
  clearTimeout(guideClock);clearInterval(guideFrame);
  if(++stage>=tourSteps.length){endTour();return}
  $('tour').hidden=false;
  set('tourStep','FLOODTWIN   /   '+(stage+1)+' OF '+tourSteps.length);
  set('tourText',tourSteps[stage][0]);
  set('tourNext',stage===5?'Finish':'Next →');
  tourSteps[stage][1]();
  guideClock=setTimeout(advance,[6500,8800,6500,7200,8000,8000][stage]);
}
$('guide').onclick=()=>{endTour();advance()};
$('tourNext').onclick=advance;$('tourExit').onclick=endTour;
document.addEventListener('click',e=>{if(stage>=0&&!e.target.closest('#tour,#guide'))endTour()},true);
document.addEventListener('keydown',e=>{if(stage>=0&&e.key==='Escape')endTour()});
if(new URLSearchParams(location.search).get('tour')==='1')advance();
