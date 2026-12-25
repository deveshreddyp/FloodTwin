'use strict';
// See README.md for the measured data, source, assumptions and scope.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const plots = fs.readFileSync(path.join(__dirname,'observations.csv'),'utf8')
  .trim().split(/\r?\n/).slice(1).map(row => {
    const [id, surface, ...q] = row.split(',');
    assert.equal(q.length, 3);
    assert(q.every(s => Number.isFinite(+s) && +s >= 0));
    return { id:+id, surface, q:q.map(Number) };
  });
assert.deepEqual(plots.map(p => p.id), [1,2,3,4,5,6,7,8]);
const avg = values => values.reduce((s,v) => s+v,0)/values.length;
const measure = (pred, obs) => {
  const errors = pred.map((q,i) => q-obs[i]);
  return {mae:avg(errors.map(Math.abs)), rmse:Math.sqrt(avg(errors.map(e=>e**2))), bias:avg(errors)};
};
function median(values){
  const sorted = values.slice().sort((a,b)=>a-b);
  const j = Math.floor(values.length/2);
  return values.length % 2 ? sorted[j] : (sorted[j-1]+sorted[j])/2;
}
function fit(train,P,center = avg){
  // Estimate of P - effective loss per pulse, bounded by input.
  const predict = qs => Math.min(P, Math.max(0, center(qs)));
  return {
    sealed: [P, P, P],
    constant: Array(3).fill(predict(train.flatMap(p=>p.q))),
    sequence: [0,1,2].map(i => predict(train.map(p=>p.q[i])))
  };
}
function evaluate(P, split = 'id', center = avg){
  const rows=[];
  for(const test of plots){
    const train = plots.filter(p => p[split] !== test[split]);
    assert.equal(train.length,split === 'id' ? 7 : 4);
    assert(!train.includes(test));
    const estimates = fit(train,P,center);
    test.q.forEach((q,i) => rows.push({plot:test.id, event:i+1, observed:q,
      ...Object.fromEntries(Object.keys(estimates).map(k=>[k,estimates[k][i]]))}));
  }
  assert.equal(rows.length,24);
  const scores={};
  for(const method of ['sealed','constant','sequence']){
    scores[method] = measure(rows.map(r=>r[method]), rows.map(r=>r.observed));
  }
  for(const score of Object.values(scores))assert(Object.values(score).every(Number.isFinite));
  return {rows,scores};
}
function csv(rows){
  return [Object.keys(rows[0]),...rows.map(row=>Object.values(row).map(v=>+v.toFixed(6)))]
    .map(vals=>vals.join(',')).join('\n')+'\n';
}
function save(file, data){
  const dst=path.join(__dirname,file);
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(dst,'utf8').replace(/\r\n/g,'\n'),data);
  else fs.writeFileSync(dst,data);
}
const P=45*30/60;
const means = [0,1,2].map(i=>avg(plots.map(p=>p.q[i])));
const rates = fit(plots,P).sequence.map(v => (P-v)*2);
if(require.main===module){
  console.log('Observed means (mm)',means,'Effective losses (mm/h)',rates);
  const {rows,scores}=evaluate(P);
  console.table(scores);
  save('predictions.csv',csv(rows));
  console.log('Plot-level MAE difference (constant minus sequence, mm)');
  console.log(plots.map(p=>{
    const r=rows.filter(row=>row.plot===p.id);
    return avg(r.map(x=>Math.abs(x.observed-x.constant)-Math.abs(x.observed-x.sequence)));
  }));
  console.log('Sensitivity to median fitting rather than least squares');
  console.table(evaluate(P,'id',median).scores);
  for(const [pulse,fold] of [[P*0.9,'id'],[P*1.1,'id'],[P,'surface']]){
    console.log('Sensitivity (pulse mm, held-out unit):', pulse, fold);
    console.table(evaluate(pulse,fold).scores);
  }
}

