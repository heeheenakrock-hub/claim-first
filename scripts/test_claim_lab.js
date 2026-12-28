require('../assets/claim-lab.js');
const assert=require('assert');
const s=require('../data/genrank_snapshot.json'),k=require('../data/knia_disclosure.json');
const get=(id,c,p)=>global.ClaimLab.facts(s,k,id,c,p);
const f=get('kb-insurance','denial','long');
assert.strictEqual(f.val,1.23);assert.strictEqual(f.avg,1.2);assert.strictEqual(f.d,0.03);
assert.strictEqual(f.matched,5);assert.strictEqual(f.directional,3);
assert.strictEqual(f.models.length,6);assert.strictEqual(f.models.filter(m=>m.mentioned).length,4);
assert.strictEqual(get('kb-insurance','speed','long').val,97.03);
assert.strictEqual(get('kb-insurance','complaint','long').val,5.31);
assert.strictEqual(get('samsung-life','denial','long').val,null);
for(const i of s.insurers)for(const c of ['denial','speed','complaint'])for(const p of ['long','auto']){
  const x=get(i.id,c,p);
  assert.ok(x);assert.ok(!x.comparison.includes('NaN'));assert.ok(x.matched>=x.directional);
}
console.log('PASS 60 evidence combinations, exact values, missing-data handling');
