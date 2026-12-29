const assert=require('assert/strict');
require('./experience.js');
const A=global.ClaimFirst4,s=require('./data/genrank_snapshot.json'),k=require('./data/knia_disclosure.json');
const x=A.transition(s,'kakaopay-insurance','travel');
assert.deepEqual([x.from,x.to,x.lost,x.gained,x.total],[6,1,5,0,6]);assert(x.source.topic.includes('financial-insurance-best-general-5'));assert(x.source.claim.includes('financial-insurance-best-general-3'));
let combos=0,disclosures=0,plans=0;for(const i of s.insurers){for(const topic of Object.keys(A.TOPICS)){const t=A.transition(s,i.id,topic);assert(t);assert.equal(t.to,t.from-t.lost+t.gained);assert.equal(t.total,6);assert.equal(t.pairs.length,6);assert(t.source.brand.startsWith('https://'));combos++;
for(const concern of Object.keys(A.CONCERNS))for(const scope of ['none','long','auto']){const d=A.disclosure(k,i,concern,scope);assert(d);assert(d.source.startsWith('https://'));assert(d.val===null||Number.isFinite(d.val));if(scope==='none'&&concern!=='complaint')assert.equal(d.val,null);if(i.type!=='nonlife')assert.equal(d.val,null);disclosures++;for(const scenario of Object.keys(A.SITUATIONS)){const cs=A.getChecks(scenario,concern,d);assert.equal(cs.length,4);assert.equal(new Set(cs.map(c=>c[0])).size,4);assert(cs.every(c=>c[1]&&c[2]));plans++;}}}}
const missing=JSON.parse(JSON.stringify(s));missing.questions.find(q=>q.id==='travel').ai_answers.pop();assert.equal(A.transition(missing,'kakaopay-insurance','travel').total,5);
const invalid=A.validate(s,{scenario:'fake',company:'bad',topic:'claim',scope:'travel',concern:'fake'});assert.equal(invalid.scenario,'renewal');assert.equal(invalid.scope,'none');assert.equal(invalid.topic,'auto');
const kb=s.insurers.find(i=>i.id==='kb-insurance');assert.equal(A.disclosure(k,kb,'denial','long').val,1.23);assert.equal(A.disclosure(k,kb,'speed','long').val,97.03);assert.equal(A.disclosure(k,kb,'complaint','none').val,5.31);assert.equal(A.disclosure(k,kb,'denial','none').val,null);
const policy=A.getChecks('delay','complaint',A.disclosure(k,kb,'complaint','long'));assert(policy[0][1].includes('접수번호'));assert(policy[2][1].includes('이의제기'));
console.log('PASS',combos,'paired transitions,',disclosures,'disclosure combinations,',plans,'scenario plans, exact values / missing models / invalid input');
