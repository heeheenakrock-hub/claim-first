const assert=require('node:assert/strict');
require('./rehearsal.js');
const s=require('./data/genrank_snapshot.json');
const {evidence,across,plan,validRecord,INCIDENTS}=global.ClaimRehearsal;
const tr=evidence(s,'travel','카카오페이손해보험');
assert.equal(tr.total,6);
assert.equal(tr.mentions,13); assert.equal(tr.lost,8); assert.equal(tr.zeroSource,4);
assert.equal(tr.companyFrom,6);assert.equal(tr.companyLost,5);
assert.deepEqual(across(s),{total:36,mentions:118,lost:47,sourcePairs:36,zeroSource:26});
assert.equal(evidence(s,'invalid'),null);
assert.equal(evidence(s,'claim'),null);
const missing=JSON.parse(JSON.stringify(s));missing.questions.find(x=>x.id==='claim').week_start='2027-01-01';
assert.equal(evidence(missing,'travel'),null);
const noSources=JSON.parse(JSON.stringify(s));noSources.questions.find(x=>x.id==='travel').ai_answers[0].citations=[];
assert.equal(evidence(noSources,'travel').sourcePairs,5);
let tested=0;
for(const id of Object.keys(INCIDENTS)) for(let bits=0;bits<8;bits++){
 const a=[0,1,2].map(i=>bits&(1<<i)?'yes':'unknown');const p=plan(id,a);
 assert.equal(p.complete,a.filter(v=>v==='yes').length); assert.equal(p.pending.length,3-p.complete);
 assert.deepEqual(p.pending.map(x=>x.i),a.flatMap((v,i)=>v==='unknown'?[i]:[]));tested++;
}
assert.equal(validRecord({incident:'invalid',answers:[]}),null);
assert.deepEqual(validRecord({incident:'hospital',answers:['yes','x']}).answers,['yes','unknown','unknown']);
console.log('PASS '+tested+' rehearsal states, all 36 question/model pairs, source gaps, company-specific loss and missing-data behavior.');
