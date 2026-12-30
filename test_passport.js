const assert=require('assert'),fs=require('fs');
require('./rehearsal.js');require('./passport.js');
const s=JSON.parse(fs.readFileSync('data/genrank_snapshot.json')),k=JSON.parse(fs.readFileSync('data/knia_disclosure.json'));
const {inspect,hostMatch,SCENES}=ClaimPassport;
let n=0;
for(const id of ['hyundai-marine','samsung-fire','kb-insurance','db-insurance','meritz-fire','kakaopay-insurance'])for(const scene of Object.keys(SCENES)){const p=inspect(s,k,id,scene);assert(p&&p.e.total===6&&p.named>0);assert(p.retained<=p.named);assert(p.officialNamed<=p.named);assert(p.disclosure&&!p.travelSpecific);assert(p.scene.question);n++}
const x=inspect(s,k,'kakaopay-insurance','delay');assert.deepEqual([x.named,x.retained,x.officialNamed,x.officialClaimNamed],[6,1,2,0]);
assert.deepEqual([inspect(s,k,'db-insurance','delay').named,inspect(s,k,'db-insurance','delay').retained,inspect(s,k,'db-insurance','delay').officialNamed],[2,1,0]);
assert(hostMatch('direct.samsungfire.com','samsungfire.com'));assert(!hostMatch('fake-samsungfire.com','samsungfire.com'));assert(!hostMatch('samsungfire.com.fake.net','samsungfire.com'));assert.equal(inspect(null,k,'samsung-fire','delay'),null);
const newer=JSON.parse(JSON.stringify(s));newer.questions.find(q=>q.id==='claim').week_start='2026-12-27';assert.equal(inspect(newer,k,'samsung-fire','delay'),null);
console.log('PASS '+n+' insurer/incident combinations, exact domain ownership matching, cross-source data mismatch and empty data states');
