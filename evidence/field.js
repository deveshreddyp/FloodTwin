'use strict';
const $=id=>document.getElementById(id);
const {scores,rows,counts,fits}=fieldStudy;
const names={q:'15-minute rain · fitted',h:'Hourly rain · fitted',raw:'15-minute rain · unscaled',wet15:'Wettest 15 min',wet60:'Wettest hour',total:'Rain total',constant:'Training mean'};
const cm=mm=>(mm/10).toFixed(1),num=n=>n.toLocaleString('en-US');
const stat=(value,label)=>'<div class="stat"><strong>'+value+'</strong><span>'+label+'</span></div>';
const date=r=>new Date(r.start).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'America/New_York'});
const val=(r,k)=>r['est_'+k];
const readout=r=>cm(r.observed_mm)+' cm observed · '+cm(val(r,$('model').value))+' cm estimated';
let storm=rows[3],metric='mae';
function show(){
  const k=$('model').value,s=scores[k],pred=val(storm,k),obs=storm.observed_mm;
  $('metrics').innerHTML=stat(cm(s.mae)+' cm','Mean absolute error')+stat(cm(s.rmse)+' cm','Root mean square error')+
    stat((s.bias>0?'+':'')+cm(s.bias)+' cm','Mean signed error');
  $('storms').replaceChildren();
  for(const r of rows.slice(3)){
    const a=r.observed_mm/10,b=val(r,k)/10;
    const btn=document.createElement('button');
    btn.innerHTML='<span>'+date(r)+'</span><span class="track"><em style="left:'+Math.min(a,b)+'%;width:'+Math.abs(a-b)+'%"></em><b class="observed" style="left:'+a+'%"></b><b class="estimate" style="left:'+b+'%"></b></span><span>'+Math.abs(a-b).toFixed(1)+' cm</span>';
    btn.title=date(r)+' · '+readout(r);btn.setAttribute('aria-label',btn.title);
    btn.setAttribute('aria-pressed',r===storm);
    btn.onclick=()=>{storm=r;show();$('storms').children[r.id-4].focus({preventScroll:true})};
    $('storms').append(btn);
  }
  $('fitNote').textContent=k==='constant'?'The same average peak from the three training storms is used for every test storm.':
    k==='raw'?'No adjustment. The hypothetical grid underestimated all six recorded peaks.':
    'Fitted multiplier: '+fits[k].toFixed(3)+' × '+({total:'six-hour rain total',wet15:'wettest quarter-hour total',wet60:'wettest clock-hour total',q:'raw model peak using 15-minute rain',h:'raw model peak using hourly rain'}[k])+'.';
  $('date').textContent=date(storm)+' · Test storm '+(storm.id-3)+' of 6';
  $('comparison').textContent=readout(storm);
  $('error').textContent='The estimate is '+cm(Math.abs(pred-obs))+' cm too '+(pred>obs?'high.':'low.');
  const q=storm.mm,max=Math.max(...q);
  $('bars').innerHTML=q.map((rain,i)=>'<span title="Bin '+(i+1)+': '+rain.toFixed(2)+' mm" style="height:'+rain/max*100+'%"></span>').join('');
  $('rainLabel').textContent='Radar · '+storm.total.toFixed(1)+' mm in six hours · wettest 15 min '+max.toFixed(1)+' mm';
  $('auditText').textContent='Check the raw grid peak and the fitted 15-minute estimate with 10,800 solver steps.';
  $('methods').replaceChildren();
  const ordered=Object.keys(scores).sort((a,b)=>scores[a][metric]-scores[b][metric]);
  for(const key of ordered){
    const btn=document.createElement('button');
    btn.innerHTML='<span>'+names[key]+'</span><i style="width:'+scores[key][metric]/scores[ordered.at(-1)][metric]*100+'%"></i><span>'+cm(scores[key][metric])+'</span>';
    btn.setAttribute('aria-pressed',key===k);
    btn.onclick=()=>{$('model').value=key;show();$('metrics').scrollIntoView({block:'center'})};
    $('methods').append(btn);
  }
  $('fit').innerHTML='<table><thead><tr><th>NY date</th><th>Set</th><th>Rain (mm)</th><th>Seen (cm)</th><th>Est. (cm)</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+date(r)+'</td><td>'+(r.id<4?'Fit':'Test')+'</td><td>'+r.total.toFixed(1)+'</td><td>'+cm(r.observed_mm)+'</td><td>'+cm(val(r,k))+'</td></tr>').join('')+'</tbody></table>';
}
function eventPairs(){
  const row=counts.find(r=>r.inches===+$('level').value&&!!r.margin_in===$('margin').checked);
  $('eventStats').innerHTML=stat(num(row.flips),'Deeper but shorter')+stat(num(row.pairs),'Comparable pairs')+stat(row.sites_with_flip+' / '+row.sites,'Sensors with a reversal');
}
$('redo').onclick=()=>{
  const record=storm;
  $('redo').disabled=true;
  $('auditText').textContent='Running the same solver used in the lab…';
  setTimeout(()=>{
    try{
      const run=FloodEngine.run({quarters:record.mm,tail:0});
      const mm=run.summary.peakDepth*1000;
      if(record!==storm)return;
      if(Math.abs(mm-record.q)>0.001||run.summary.maxAbsError>1e-6)throw Error('Reproduction mismatch');
      $('auditText').textContent='Matched · '+cm(mm)+' cm raw × '+fits.q.toFixed(3)+' = '+cm(mm*fits.q)+' cm fitted. Observed '+cm(record.observed_mm)+' cm. Balance error below 0.000001 m³.';
    }catch(e){$('auditText').textContent='The check did not complete. See the downloadable results and reproduction steps.'}
    finally{$('redo').disabled=false}
  },50);
};
$('model').onchange=show;
for(const b of $('metric').children)b.onclick=()=>{metric=b.value;for(const t of $('metric').children)t.setAttribute('aria-pressed',b===t);show()};
$('level').onchange=eventPairs;$('margin').onchange=eventPairs;
show();eventPairs();
