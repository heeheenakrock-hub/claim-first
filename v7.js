(function(root){
'use strict';
const SCENES={
delay:{name:'비행기 지연 준비 카드',tasks:[
['지연·결항 보장 시간과 특약 확인','지수형 정액 보상과 실제 추가비용 보상은 달라요. 가입 약관에서 정확한 기준을 확인하세요.','제가 가입한 항공편 지연·결항 특약은 몇 시간부터이며 실제 비용형인지 지수형인지 알려 주세요.'],
['항공사에 받을 지연 증빙 확인','지연 원인, 실제 출발·도착 시각을 확인할 수 있는 공식 확인서 발급 경로를 알아 두세요.','항공사 지연·결항 확인서에 필요한 내용과 발급 방식은 무엇인가요?'],
['추가 비용 영수증 보관 준비','숙박·식사·이동 등에 지출했다면 영수증을 따로 보관하세요. 모든 비용이 보장되는 것은 아니에요.','어떤 추가 비용과 영수증이 인정되며, 청구 접수 절차는 어떻게 되나요?']]},
hospital:{name:'해외 병원 진료 준비 카드',tasks:[
['해외 의료비 담보와 제외 조건 확인','보장 한도, 자기부담금, 기존 질환 등 계약의 제외 조건을 살펴보세요.','해외 의료비 담보 한도와 자기부담금, 제외 조건을 알려 주세요.'],
['현지 진료 기록과 영수증 확보 방법 확인','진단명·진료 내역과 의료비 결제 영수증이 필요할 수 있어요. 원문을 빠짐없이 보관하세요.','해외 병원에서 받는 진단 또는 진료 기록과 영수증은 어떤 형식이 필요한가요?'],
['현지 긴급 도움·보험사 연락 방법 저장','보험사 긴급 지원 전화와 접수 방법을 출국 전 확인하세요.','현지 긴급 지원과 보험금 청구 창구, 필요한 사전 연락 여부는 무엇인가요?']]},
luggage:{name:'수하물 사고 준비 카드',tasks:[
['지연·손실·도난 특약 구분','항공사 수하물 사고와 휴대품 도난, 단순 분실은 같은 담보가 아닐 수 있어요.','수하물 지연·손실과 휴대품 도난·단순 분실에 적용되는 담보를 각각 알려 주세요.'],
['항공사 신고 및 사고확인서 확보 방법 확인','공항 수하물 담당 창구에 즉시 신고하고 필요한 서류를 어떻게 발급받는지 알아 두세요.','항공사에서 발급받아야 할 사고확인서와 수하물표 등 증빙은 무엇인가요?'],
['필요 물품 구매 영수증·손해 자료 보관','지연 중 구매한 필수품, 사고 물품 정보 등 실제 손해 관련 기록을 남길 준비를 하세요.','지연 중 구매 경비나 손해 물품 자료의 인정 범위와 청구 접수 절차는 무엇인가요?']]}
};
const OFFICIAL={
samsung:{name:'삼성화재',url:'https://direct.samsungfire.com/mall/PP030701_001.html?ver=494',delay:'공식 상품 안내에는 특정 항공편 지수형 특약의 2시간 기준이 있습니다. 적용 특약과 노선을 확인하세요.',hospital:'공식 안내는 해외 의료비 실손 특약과 한국어 지원을 소개합니다. 가입 계약에서 적용 조건을 확인하세요.',luggage:'공식 안내는 단순 분실 제외 및 별도 수하물 지연·손실 담보를 구분합니다.'},
db:{name:'DB손해보험',url:'https://www.directdb.co.kr/gnrl/prd/trvl/ovse/custInfoView.do?pdcDvcd=g_ov_trvl&searchPdcCd=10543&searchPdcTrtHistCd=00',delay:'공식 상품 안내에 4시간 이상 지연 등 별도 조건이 있습니다. 삼성화재 지수형 특약과 같은 보장이 아닙니다.',hospital:'공식 상품 및 청구 안내는 해외 진료비 특약과 진료 기록·영수증 확인을 안내합니다.',luggage:'공식 안내는 휴대품 도난·파손과 수하물 지연·손실 담보를 구분합니다.'},
kb:{name:'KB손해보험',url:'https://www.kbinsure.co.kr/CG205020007.ec',delay:'공식 청구 서류 안내에서 결항 항공편 정보와 추가 비용 자료 확인이 가능합니다.',hospital:'공식 청구 서류 안내에서 진단명·질병분류코드 등 사고별 자료를 확인할 수 있습니다.',luggage:'공식 청구 서류 안내는 휴대품 도난과 단순 분실을 구분합니다. 항공사 수하물 특약은 별도 확인하세요.'},
kakao:{name:'카카오페이손해보험',url:'https://kakaopayinscorp.co.kr/products/FAA001',delay:'공식 상품 안내에 항공편 지연 상황이 소개됩니다. 시간과 지급 요건은 가입 약관에서 확인하세요.',hospital:'공식 상품 안내에 여행 중 진료 상황이 소개됩니다. 실제 의료비 한도·조건은 약관에서 확인하세요.',luggage:'공식 상품 안내는 소지품 파손·도난을 소개합니다. 수하물 지연, 단순 분실 여부는 약관에서 확인하세요.'}
};
const platforms=new Set(['blog.naver.com','youtube.com','cafe.naver.com','brunch.co.kr']);
function analyze(s){
 if(!s?.meta||!Array.isArray(s.questions))return null;
 const travel=s.questions.find(q=>q.id==='travel'),claim=s.questions.find(q=>q.id==='claim');
 if(!travel||!claim||!Array.isArray(travel.ai_answers)||!Array.isArray(claim.ai_answers)||!travel.week_start||travel.week_start!==claim.week_start||travel.week_start!==s.meta.week_start)return null;
 const norm=a=>[...new Set(a.map(d=>String(d).toLowerCase().replace(/\.$/,'')))].sort();
 const map=new Map(claim.ai_answers.map(a=>[a.model_id,a]));const panel=new Map((s.meta.panel||[]).map(m=>[m.id,m.name]));
 const pairs=travel.ai_answers.filter(a=>map.has(a.model_id)&&Array.isArray(a.citations)&&Array.isArray(map.get(a.model_id).citations)&&a.citations.length&&map.get(a.model_id).citations.length).map(a=>{
 const from=norm(a.citations),to=norm(map.get(a.model_id).citations),common=from.filter(d=>to.includes(d));
 return {id:a.model_id,name:panel.get(a.model_id)||a.model_id,from,to,common,onlyPlatforms:common.length>0&&common.every(d=>platforms.has(d))};
 });
 if(!pairs.length)return null;
 return {week:travel.week_start,edition:s.meta.edition,pairs,total:pairs.length,noOverlap:pairs.filter(p=>p.common.length===0).length,onlyPlatforms:pairs.filter(p=>p.onlyPlatforms).length,overlap:[...new Set(pairs.flatMap(p=>p.common))].sort(),travelURL:travel.genrank_url,claimURL:claim.genrank_url};
}
const HOSTS={samsung:'samsungfire.com',db:'directdb.co.kr',kb:'kbinsure.co.kr',kakao:'kakaopayinscorp.co.kr'};
function connection(a,company){
 if(!a)return null;const host=HOSTS[company];
 if(!host)return {message:a.noOverlap+'/'+a.total+'개 AI의 인용 도메인이 추천과 청구 질문 간 하나도 겹치지 않습니다. 나머지 중 '+a.onlyPlatforms+'개는 공통 도메인이 플랫폼뿐입니다. 보험사 공식 약관을 별도로 확인하세요.'};
 const has=(ls)=>ls.some(d=>d===host||d.endsWith('.'+host)),before=a.pairs.filter(p=>has(p.from)),after=a.pairs.filter(p=>has(p.to)),carry=a.pairs.filter(p=>has(p.from)&&has(p.to));
 return {before:before.length,after:after.length,carry:carry.length,total:a.total,message:OFFICIAL[company].name+' 공식 도메인('+host+') 표시: 여행 추천 '+before.length+'/'+a.total+' · 일반 청구 '+after.length+'/'+a.total+' · 두 질문 모두 '+carry.length+'/'+a.total+'. '+(carry.length?'해당 도메인 표시는 계약 조건을 입증하지 않으므로 정확한 약관명과 서류 안내를 확인하세요.':'추천 질문에서 청구 질문으로 이어지는 동일 회사 공식 도메인이 확인되지 않았어요. 아래 공식 안내에서 내 특약 이름과 필요한 서류를 직접 검증하세요.')};
}
function makeCard(scene,company,checked,proof){const sc=SCENES[scene],off=OFFICIAL[company];if(!sc)return '';let lines=[sc.name,'보험사: '+(off?.name||(company==='other'?'다른 보험사':'미정')),'공식 안내에서 직접 확인한 항목: '+checked.filter(Boolean).length+'/3',''];sc.tasks.forEach((t,i)=>lines.push((checked[i]?'[확인] ':'[미확인] ')+t[0],t[1]));lines.push('','보험사에 확인할 질문:');sc.tasks.forEach((t,i)=>{if(!checked[i])lines.push('- '+t[2])});if(checked.every(Boolean))lines.push('모든 항목을 확인했습니다. 조건 변경 시 다시 확인하세요.');if(off)lines.push('공식 안내: '+off.url);const c=connection(proof,company);if(c)lines.push('공개 인용 자료 '+proof.week+' 측정: '+c.message,'추천 질문 원문: '+proof.travelURL,'청구 질문 원문: '+proof.claimURL);lines.push('출처: GenRank.com · 여행보험/일반 청구 질문 인용 도메인 공개자료','보장이나 지급을 확정하지 않습니다. 실제 계약과 공식 답변 확인 필요.');return lines.join('\n')}
root.ClaimCardV7={analyze,connection,makeCard,SCENES,OFFICIAL};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STORAGE='claim-first-v7-cards';let scene=null,company='',checked=[false,false,false],db={},data=root.GENRANK_SNAPSHOT,proof=analyze(data),storageOK=true;
try{const parsed=JSON.parse(localStorage.getItem(STORAGE)||'{}');if(parsed&&typeof parsed==='object')db=parsed}catch{storageOK=false}
function save(){if(!scene)return;db[scene]={company,checked:[...checked],t:Date.now()};try{localStorage.setItem(STORAGE,JSON.stringify(db));storageOK=true}catch{storageOK=false}}
function latest(){return Object.entries(db).filter(([k,v])=>SCENES[k]&&v&&Array.isArray(v.checked)).sort((a,b)=>(b[1].t||0)-(a[1].t||0))[0]}
function updateResume(){const last=latest(),b=$('resume');b.classList.toggle('visible',!!last);if(last){b.textContent='이어서 확인하기 · '+SCENES[last[0]].name+' '+last[1].checked.filter(Boolean).length+'/3';b.onclick=()=>openCard(last[0])}}
function updateProgress(){const count=checked.filter(Boolean).length;$('progress').textContent=count+' / 3 확인';$('bar').style.width=(count/3*100)+'%';$('progressbar').setAttribute('aria-valuenow',count);$('message').textContent=storageOK?(count===3?'모두 확인했어요. 카드 저장 또는 다시 열어 점검하세요.':'체크한 항목은 이 기기에 자동 저장돼요.'):'이 기기에서 자동 저장할 수 없어요. 카드 파일로 보관해 주세요.'}
function renderOfficial(){const gap=connection(proof,company);$('gap-card').textContent=gap?gap.message:'인용 비교 자료 없음. 공식 약관 확인으로 계속하세요.';if(proof){const p=document.createElement('p');p.className='footnote';p.textContent=proof.week+' 측정 · 출처: GenRank.com · ';for(const [label,url] of [['추천 원문',proof.travelURL],['청구 원문',proof.claimURL]]){const a=document.createElement('a');a.href=url;a.textContent=label+' ↗ ';p.appendChild(a)}$('gap-card').appendChild(p);}const o=OFFICIAL[company],box=$('official');if(o){box.innerHTML='<strong>'+esc(o.name)+' 공식 참고 자료</strong><br>'+esc(o[scene])+'<a href="'+esc(o.url)+'" target="_blank" rel="noopener noreferrer">보험사 공식 안내 열기 ↗</a><span class="footnote">원문 확인 2026-12-30 · 실제 계약 확인 필요</span>'}else{box.innerHTML='<strong>가입 전이라면?</strong><br>보험사를 고르면 확인한 공식 상품·청구 안내를 연결해 드려요. 다른 보험사라면 공식 약관 또는 고객센터에서 자료를 확인하세요.'}}
function openCard(k){if(!SCENES[k])return;scene=k;let rec=db[k]||{};company=['','samsung','db','kb','kakao','other'].includes(rec.company)?rec.company:'';checked=Array.from({length:3},(_,i)=>rec.checked?.[i]===true);$('home').hidden=true;$('card').hidden=false;$('scene-title').textContent=SCENES[k].name;$('insurer').value=company;
 $('tasks').innerHTML=SCENES[k].tasks.map((t,i)=>'<label class="task"><input type="checkbox" data-task="'+i+'" '+(checked[i]?'checked':'')+'><span><b>'+esc(t[0])+'</b><small>'+esc(t[1])+'</small></span></label>').join('');
 $('tasks').querySelectorAll('input').forEach(t=>t.addEventListener('change',()=>{checked[Number(t.dataset.task)]=t.checked;save();updateProgress()}));save();renderOfficial();updateProgress();window.scrollTo(0,0);$('back').focus({preventScroll:true});
}
function renderProof(){
 const select=$('model-select');if(!proof){$('finding').textContent='비교 자료가 아직 없습니다';$('interpretation').textContent='같은 측정 주에 두 질문의 인용 목록이 있는 경우에만 계산합니다. 원문 링크로 직접 확인할 수 있습니다.';$('data-proof').innerHTML='';select.innerHTML='<option value="all">전체 모델</option>';return}
 const prev=select.value;select.innerHTML='<option value="all">전체 모델</option>'+proof.pairs.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');if(proof.pairs.some(p=>p.id===prev))select.value=prev;
 $('home-finding').textContent='같은 AI '+proof.total+'개 중 '+proof.noOverlap+'개는 두 질문의 인용 출처가 하나도 겹치지 않았어요.';
 $('finding').textContent=proof.total+'개 AI 중 '+proof.noOverlap+'개의 인용 목록은 완전히 달랐어요';
 $('interpretation').textContent='나머지 '+(proof.total-proof.noOverlap)+'개 중 '+proof.onlyPlatforms+'개도 공통 도메인이 블로그·영상 등 플랫폼뿐입니다. 전체 공통 도메인: '+(proof.overlap.join(', ')||'없음')+'. 가입 추천 출처를 그대로 청구 증빙 안내로 쓰기는 어렵다는 관찰입니다.';
 const p=select.value==='all'?proof.pairs:proof.pairs.filter(p=>p.id===select.value);
 $('data-proof').innerHTML=p.map(x=>'<div class="model"><span class="source-label">'+esc(x.name)+'</span><div class="source-line"><div class="source-node"><b>여행보험 추천</b><span>'+esc(x.from.join(' · '))+'</span></div><span class="linkgap">'+(x.common.length?'공통 '+x.common.length:'공통 없음')+'</span><div class="source-node"><b>보험금 청구</b><span>'+esc(x.to.join(' · '))+'</span></div></div>'+(x.common.length?'<span class="footnote">공통: '+esc(x.common.join(', '))+'</span>':'')+'</div>').join('');
}
async function refresh(){
 const state=$('data-state'),button=$('retry');const report=(kind,message)=>{state.textContent=message;root.dispatchEvent(new CustomEvent('claim-data-state',{detail:{kind,message,data}}))};button.disabled=true;report('loading','공개 API 저장 파일 확인 중…');let slow=setTimeout(()=>{report('slow','응답이 느립니다. '+(proof?'기존 자료로 계속 이용하세요.':'사고 준비는 계속할 수 있어요.'))},800),controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6500);
 try{const res=await fetch('data/genrank_snapshot.json',{cache:'no-store',signal:controller.signal});if(!res.ok)throw Error('http');const next=await res.json(),a=analyze(next);if(!a){report('empty','비교 가능한 같은 주의 자료가 비어 있어요. '+(proof?'이전 저장본을 표시합니다.':'원문을 확인하세요.'));return}data=next;proof=a;if(scene)renderOfficial();report('ready','GenRank 공개 API 저장본 · '+proof.week+' 측정 · 실시간 API 호출 아님');renderProof()}
 catch{report('error','데이터 파일을 열 수 없어요. '+(proof?'이전 저장본을 표시합니다.':'원문을 확인하세요.'))}
 finally{clearTimeout(slow);clearTimeout(timeout);button.disabled=false}
}
function openEvidence(){const d=$('evidence');d.open=true;d.scrollIntoView({block:'start',behavior:'smooth'});d.querySelector('summary').focus({preventScroll:true})}
document.querySelectorAll('[data-scene]').forEach(b=>b.addEventListener('click',()=>openCard(b.dataset.scene)));
$('back').onclick=()=>{$('card').hidden=true;$('home').hidden=false;updateResume();window.scrollTo(0,0);document.querySelector('[data-scene="'+scene+'"]').focus({preventScroll:true})};
$('insurer').onchange=()=>{company=$('insurer').value;save();renderOfficial();updateProgress()};
$('download').onclick=()=>{const blob=new Blob([makeCard(scene,company,checked,proof)],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='여행사고_준비카드.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('message').textContent='준비 카드를 파일로 만들었어요.'};
$('copy').onclick=async()=>{const t=makeCard(scene,company,checked,proof);try{await navigator.clipboard.writeText(t);$('message').textContent='미확인 질문과 준비 카드가 복사됐어요.'}catch{$('message').textContent='복사할 수 없어요. 준비 카드 저장 버튼을 이용하세요.'}};
$('open-evidence').onclick=openEvidence;$('why-link').onclick=openEvidence;$('retry').onclick=refresh;$('model-select').onchange=renderProof;updateResume();renderProof();if(proof)$('data-state').textContent='공개 API 저장본 · '+proof.week+' 측정 · 실시간 호출 아님';else $('data-state').textContent='비교 가능한 데이터 없음 · 원문 또는 다시 불러오기';refresh();
})(typeof window==='undefined'?globalThis:window);
