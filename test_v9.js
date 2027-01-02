const assert=require('node:assert/strict'); require('./v9.js');
const {route,report,ics,clean,scenes,C}=globalThis.ClaimFirstV9;
const d=require('./data/genrank_snapshot.json');
let tested=0;
for(const k of Object.keys(C))for(const m of ['all',...d.meta.panel.map(p=>p.id)]){
 const p=route(d,k,m);assert.equal(p.rows.length,6); assert.equal(p.matched,true);assert.equal(p.both.length,p.named.filter(x=>x.travel.official.length).length);tested++;
}
const p=route(d,'db','claude');assert.equal(p.named.length,2);assert.equal(p.official.length,2);assert.equal(p.both.length,0);assert.equal(p.selected.travel.name,true);assert.equal(p.selected.travel.official.length,0);assert.equal(p.claimOfficial.length,0);
const invalid=structuredClone(d);invalid.questions.find(q=>q.id==='claim').week_start='2026-12-13';assert.equal(route(invalid,'db'),null);
const empty=structuredClone(d);empty.questions.find(q=>q.id==='travel').ai_answers=[];assert.equal(route(empty,'db'),null);
for(const scene of Object.keys(scenes))for(const insurer of ['',...Object.keys(C),'other'])for(let n=0;n<8;n++){
 const c=clean({scene,insurer,id:'case-test',created:'2027-01-02T01:00:00Z',checks:[0,1,2].map(i=>n&(1<<i)?'2027-01-02T01:01:00Z':null),followup:'2027-01-03',confirmed:false});
 const r=report(c,route(d,insurer));assert.equal((r.match(/\[확보\]/g)||[]).length,c.checks.filter(Boolean).length);assert.match(r,/아직 확인하지 않음/);assert.match(r,/지급 판단/);assert.match(ics(c),/DTSTART;VALUE=DATE:20270103/);tested++;
}
assert.equal(ics({id:'test',followup:'2027-02-30'}),'');assert.equal(clean({id:'test',scene:'unknown',created:'2027-01-02T01:00:00Z'}),null);
console.log(tested+' data and incident-state tests passed');
