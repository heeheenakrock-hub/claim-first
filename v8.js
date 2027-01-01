(function(root){
'use strict';
const companies={
kakao:{name:'카카오페이손해보험',aliases:['카카오페이손해보험'],domains:['kakaopayinscorp.co.kr'],url:'https://kakaopayinscorp.co.kr/products/FAA001'},
samsung:{name:'삼성화재',aliases:['삼성화재'],domains:['samsungfire.com'],url:'https://direct.samsungfire.com/mall/PP030701_001.html?ver=494'},
db:{name:'DB손해보험',aliases:['DB손해보험','DB손보'],domains:['directdb.co.kr','dbinsure.co.kr'],url:'https://www.directdb.co.kr/gnrl/prd/trvl/ovse/custInfoView.do?pdcDvcd=g_ov_trvl&searchPdcCd=10543&searchPdcTrtHistCd=00'},
kb:{name:'KB손해보험',aliases:['KB손해보험','KB손보'],domains:['kbinsure.co.kr'],url:'https://www.kbinsure.co.kr/CG205020007.ec'}
};
const str=x=>String(x??'').trim().toLowerCase(),unique=x=>[...new Set(x.map(str).filter(Boolean))].sort();
function matrix(s,key){
 const c=companies[key],t=s?.questions?.find(q=>q.id==='travel'),a=s?.questions?.find(q=>q.id==='claim');
 if(!c||!s?.meta?.week_start||t?.week_start!==s.meta.week_start||a?.week_start!==s.meta.week_start||!Array.isArray(t.ai_answers)||!Array.isArray(a.ai_answers))return null;
 const m=new Map(a.ai_answers.map(x=>[x.model_id,x])),panel=new Map((s.meta.panel||[]).map(x=>[x.id,x.name]));
 const inspect=(x)=>{if(!Array.isArray(x?.brands)||!Array.isArray(x?.citations)||!x.citations.length)return null;const names=x.brands.map(String),sources=unique(x.citations),official=sources.filter(d=>c.domains.some(h=>d===h||d.endsWith('.'+h)));const matchedNames=names.filter(n=>c.aliases.map(str).includes(str(n)));return {name:matchedNames.length>0,matchedNames,official:official.length>0,officialDomains:official,sources}};
 const rows=t.ai_answers.map(x=>({id:x.model_id,name:panel.get(x.model_id)||x.model_id,travel:inspect(x),claim:inspect(m.get(x.model_id))})).filter(x=>x.travel&&x.claim);
 if(!rows.length)return null;
 const count=(q,k)=>rows.filter(r=>r[q][k]).length;
 return {key,name:c.name,week:s.meta.week_start,edition:s.meta.edition,fetched:s.meta.fetched_at||null,api:s.meta.api_verified===true,travelURL:t.genrank_url,claimURL:a.genrank_url,rows,n:rows.length,travelName:count('travel','name'),travelOfficial:count('travel','official'),travelBoth:rows.filter(r=>r.travel.name&&r.travel.official).length,claimName:count('claim','name'),claimOfficial:count('claim','official'),carryName:rows.filter(r=>r.travel.name&&r.claim.name).length,officialCarry:rows.filter(r=>r.travel.official&&r.claim.official).length,unbacked:rows.filter(r=>r.travel.name&&!r.travel.official).length};
}
function localDate(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;const d=new Date(date+'T12:00:00');const valid=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');return Number.isNaN(d.valueOf())||date!==valid?null:d}
function dayBefore(date){const d=localDate(date);if(!d)return null;d.setDate(d.getDate()-1);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('')}
function calendar(date){const day=dayBefore(date);if(!day)return '';const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');const output=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CLAIM FIRST//Trip Prep//KO','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:claim-first-'+day+'@local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+day,'SUMMARY:여행보험 사고 준비 카드 확인','DESCRIPTION:출국 전날 보험 약관과 증빙 경로를 확인하세요.','END:VEVENT','END:VCALENDAR'];return output.join('\r\n')+'\r\n'}
root.ClaimPassportV8={matrix,calendar,dayBefore,companies};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let data=root.GENRANK_SNAPSHOT,key='kakao',state='loading',status='공개 API 저장 자료 확인 중…',expanded=null;const fmt=(a,n)=>'<b>'+a+'<span>/'+n+'</span></b>';
function chip(v){return v.name&&v.official?'<span class="state-chip strong"><b>이름 + 공식</b></span>':v.name?'<span class="state-chip name"><b>이름만</b></span>':v.official?'<span class="state-chip source"><b>공식만</b></span>':'<span class="state-chip"><b>없음</b></span>'}
function setStatus(kind,message,next){state=kind;status=message;if(next!==undefined)data=next;render()}
function render(){
 const x=matrix(data,key);$('global-data').dataset.kind=state;$('global-status').textContent=status;$('global-retry').disabled=state==='loading'||state==='slow';
 $('passport-company').value=key;$('matrix-company').value=key;
 $('matrix-status').textContent=status;for(const id of ['passport-official','passport-next']){const official=$(id);official.href=companies[key].url;official.textContent=companies[key].name+' 공식 안내에서 내 특약과 증빙 확인 ↗';}
 if(!x){$('hero-week').textContent='측정 자료 없음';$('proof-steps').innerHTML='<div><b>—</b><small>여행 추천 이름</small></div><div><b>—</b><small>여행 공식 출처</small></div><div class="outcome"><b>—</b><small>청구 공식 출처</small></div>';$('passport-context').textContent='일치하는 비교 자료가 없어요. 사고 준비 카드나 원문을 확인하세요.';$('matrix-rows').innerHTML='<p>같은 주, 같은 모델의 두 질문 자료가 모두 있어야 비교할 수 있습니다.</p>';$('matrix-summary').textContent='비교 가능한 자료가 아직 없습니다.';return}
 $('hero-week').textContent=x.week+' 측정';$('proof-steps').innerHTML='<div>'+fmt(x.travelName,x.n)+'<small>여행 추천 이름</small></div><div>'+fmt(x.travelOfficial,x.n)+'<small>여행 공식 출처</small></div><div class="outcome">'+fmt(x.claimOfficial,x.n)+'<small>청구 공식 출처</small></div>';
 $('passport-context').textContent='추천에서 이름과 공식 도메인이 함께 표시된 AI '+x.travelBoth+'개, 이름만 표시된 AI '+x.unbacked+'개. '+(x.travelName>0&&x.travelOfficial>0&&!x.travelBoth?'이름을 말한 AI와 공식 도메인을 인용한 AI가 서로 달라요.':'이 값은 출처 관측일 뿐 보장 여부 판단이 아니에요.');
 $('travel-source').href=x.travelURL;$('claim-source').href=x.claimURL;
 $('matrix-summary').textContent=x.name+' 이름은 여행 추천 '+x.travelName+'/'+x.n+' → 일반 청구 '+x.claimName+'/'+x.n+' 모델에서 표시됐어요. 두 질문 모두 공식 도메인이 인용된 모델은 '+x.officialCarry+'/'+x.n+'입니다.';
 $('matrix-rows').innerHTML=x.rows.map(r=>'<button type="button" class="matrix-row" data-matrix-model="'+escape(r.id)+'" aria-expanded="'+(expanded===r.id)+'" aria-controls="detail-'+escape(r.id)+'"><span class="model-name">'+escape(r.name)+' <span aria-hidden="true">'+(expanded===r.id?'−':'+')+'</span></span>'+chip(r.travel)+chip(r.claim)+'</button><div id="detail-'+escape(r.id)+'" class="matrix-detail" '+(expanded===r.id?'':'hidden')+'><p><b>추천에 표시된 회사명:</b> '+escape(r.travel.matchedNames.join(', ')||'없음')+' · <b>해당 회사 도메인:</b> '+escape(r.travel.officialDomains.join(', ')||'없음')+'</p><p><b>청구에 표시된 회사명:</b> '+escape(r.claim.matchedNames.join(', ')||'없음')+' · <b>해당 회사 도메인:</b> '+escape(r.claim.officialDomains.join(', ')||'없음')+'</p><p><b>추천 인용 전체</b> '+escape(r.travel.sources.join(', '))+'</p><p><b>청구 인용 전체</b> '+escape(r.claim.sources.join(', '))+'</p><p>'+escape(x.week)+' 측정 · '+(x.api?'실제 API 저장본':'공개 저장본')+' · '+escape(x.fetched||'수집 시각 미기록')+'</p><a href="'+escape(x.travelURL)+'">GenRank 추천 원문 ↗</a> · <a href="'+escape(x.claimURL)+'">GenRank 청구 원문 ↗</a></div>').join('');
 document.querySelectorAll('[data-matrix-model]').forEach(b=>b.onclick=()=>{expanded=expanded===b.dataset.matrixModel?null:b.dataset.matrixModel;render();document.querySelector('[data-matrix-model="'+b.dataset.matrixModel+'"]')?.focus()});
}
function openMatrix(){const box=$('passport-detail');box.hidden=false;box.scrollIntoView({behavior:'smooth',block:'start'});$('matrix-title').focus({preventScroll:true})}
$('passport-open').onclick=openMatrix;$('matrix-back').onclick=()=>{ $('passport-detail').hidden=true;$('passport-open').focus();$('passport-open').scrollIntoView({block:'center'})};
[$('passport-company'),$('matrix-company')].forEach(e=>e.addEventListener('change',()=>{key=e.value;expanded=null;render()}));
$('global-retry').onclick=()=>$('retry').click();
const TRIP='claim-first-v8-trip',cardsKey='claim-first-v7-cards';
function tripProgress(){let cards={};try{cards=JSON.parse(localStorage.getItem(cardsKey)||'{}')}catch{};const counts=Object.values(cards).filter(x=>Array.isArray(x?.checked));$('trip-progress').textContent=counts.length?'저장된 준비 카드 '+counts.length+'개 · '+counts.reduce((n,c)=>n+c.checked.filter(Boolean).length,0)+'/'+(counts.length*3)+' 항목 확인':''}
function showTrip(){tripProgress();const d=$('trip-date').value;if(!d){$('trip-message').textContent='날짜와 카드 진행률은 이 기기에만 기록됩니다. 일정 파일은 출국 전날 확인 일정을 담아요.';$('calendar-export').disabled=true;return}const date=localDate(d),now=new Date();now.setHours(12,0,0,0);const diff=Math.round((date-now)/86400000);$('trip-message').textContent=(diff>0?'출국까지 '+diff+'일':diff===0?'오늘 출국일':'출국일로부터 '+(-diff)+'일')+' · '+(diff>0?'전날 확인 일정을 파일로 받아 등록하세요.':'사고가 발생했다면 저장한 카드를 다시 확인하세요.');$('calendar-export').disabled=false}
try{$('trip-date').value=localStorage.getItem(TRIP)||''}catch{};$('trip-date').onchange=()=>{try{localStorage.setItem(TRIP,$('trip-date').value)}catch{};showTrip()};$('calendar-export').onclick=()=>{const content=calendar($('trip-date').value);if(!content)return;const url=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='claim-first-trip-precheck.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
document.addEventListener('click',e=>{if(e.target.id==='back'||e.target.id==='resume'||e.target.closest('[data-scene]'))setTimeout(tripProgress,0)});
root.addEventListener('claim-data-state',e=>setStatus(e.detail.kind,e.detail.message,e.detail.data));
render();showTrip();
})(typeof window==='undefined'?globalThis:window);
