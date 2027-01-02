(function(root){'use strict';
const C={
kakao:{name:'카카오페이손해보험',alias:['카카오페이손해보험'],domains:['kakaopayinscorp.co.kr'],url:'https://kakaopayinscorp.co.kr/products/FAA001'},
samsung:{name:'삼성화재',alias:['삼성화재'],domains:['samsungfire.com'],url:'https://direct.samsungfire.com/mall/PP030701_001.html?ver=494'},
db:{name:'DB손해보험',alias:['DB손해보험','DB손보'],domains:['directdb.co.kr','dbinsure.co.kr'],url:'https://www.directdb.co.kr/gnrl/prd/trvl/ovse/custInfoView.do?pdcDvcd=g_ov_trvl&searchPdcCd=10543&searchPdcTrtHistCd=00'},
kb:{name:'KB손해보험',alias:['KB손해보험','KB손보'],domains:['kbinsure.co.kr'],url:'https://www.kbinsure.co.kr/CG205020007.ec'}
};
const scenes={
delay:{name:'항공편 지연·결항',tasks:[
['운항 지연·결항 확인서','항공편 번호, 실제 변경 시각, 지연·결항 사유가 기재된 공식 자료를 요청하세요.','May I have a written confirmation of the flight delay or cancellation, including the flight number, actual times and reason?'],
['탑승권·예약 내역','변경 전후 항공편 예약 내역과 탑승권을 함께 보관하세요.','Could you provide a copy of my original and changed flight itinerary, including the flight number?'],
['실제로 지출한 비용 영수증','숙박·식사·이동 등 추가 비용이 발생했다면 항목별 증빙을 보관하세요.','Could I have an itemized receipt showing the date, service, payment and currency?']]},
hospital:{name:'해외 병원 진료',tasks:[
['진료 내역·진단서 또는 소견서','진료 일자, 진단·처치 내용이 담긴 기록을 요청하세요. 응급치료가 우선입니다.','Could I have a medical report showing the date of treatment, diagnosis and treatment provided?'],
['항목별 청구서와 결제 영수증','병원과 약국의 항목별 비용 및 실제 결제 영수증을 각각 보관하세요.','Could I have an itemized medical invoice and a receipt confirming payment, including the currency?'],
['병원 연락처·자료 재발급 경로','병원 또는 담당 부서의 공식 연락처와 자료 재발급 방법을 확보하세요.','How can I contact the hospital to obtain additional medical records or copies of these documents later?']]},
luggage:{name:'수하물 지연·손실',tasks:[
['항공사 수하물 사고 신고 기록','수하물 서비스 데스크에서 신고하고 접수 번호 또는 PIR(수하물 사고보고서)을 요청하세요.','My checked baggage has not arrived. Could you file a baggage irregularity report and give me the reference number and a copy?'],
['항공편·수하물표·탑승권','항공사, 항공편 번호, 수하물표와 탑승권을 보관하세요.','Could you confirm the baggage tag number and the flight details in writing?'],
['추가 구매 영수증과 수하물 내역','필수품을 구매했다면 실제 영수증과 수하물 미수령 기록을 보관하세요.','Could I have an itemized receipt with the date, items, payment and currency?']]}
};
const norm=v=>String(v??'').trim().toLowerCase();const unique=x=>[...new Set(x.map(norm).filter(Boolean))];
function route(data,key,model='all'){
 const co=C[key],travel=data?.questions?.find(q=>q.id==='travel'),claim=data?.questions?.find(q=>q.id==='claim');
 if(!co||!data?.meta?.week_start||travel?.week_start!==data.meta.week_start||claim?.week_start!==data.meta.week_start||!Array.isArray(travel.ai_answers)||!Array.isArray(claim.ai_answers))return null;
 const pm=new Map((data.meta.panel||[]).map(x=>[x.id,x.name])),lookup=new Map(claim.ai_answers.map(a=>[a.model_id,a]));
 const inspect=a=>Array.isArray(a?.citations)&&Array.isArray(a?.brands)&&a.citations.length?{name:a.brands.some(n=>co.alias.map(norm).includes(norm(n))),official:unique(a.citations).filter(d=>co.domains.some(x=>d===x||d.endsWith('.'+x))),sources:unique(a.citations)}:null;
 const rows=travel.ai_answers.map(a=>({id:a.model_id,model:pm.get(a.model_id)||a.model_id,travel:inspect(a),claim:inspect(lookup.get(a.model_id))})).filter(a=>a.travel&&a.claim);
 if(!rows.length)return null;
 const named=rows.filter(x=>x.travel.name),official=rows.filter(x=>x.travel.official.length),both=named.filter(x=>x.travel.official.length),claimOfficial=rows.filter(x=>x.claim.official.length),selected=rows.find(x=>x.id===model);
 return {name:co.name,week:data.meta.week_start,fetched:data.meta.fetched_at,travelURL:travel.genrank_url,claimURL:claim.genrank_url,rows,named,official,both,claimOfficial,selected,otherEvidence:official.filter(x=>x.id!==model),matched: model==='all'||!!selected};
}
function report(c,proof){
 const sc=scenes[c.scene],co=C[c.insurer];if(!sc)return '';
 let lines=['[여행 사고 자료 확인 요청]','사고 유형: '+sc.name,'기록 생성: '+new Date(c.created).toLocaleString('ko-KR'),'보험사: '+(co?.name||'미확인')];
 if(c.note)lines.push('현장 메모: '+c.note);
 lines.push('','확보한 자료:');
 sc.tasks.forEach((t,i)=>lines.push((c.checks[i]?'[확보] ':'[미확보] ')+t[0]+(c.checks[i]?' · '+new Date(c.checks[i]).toLocaleString('ko-KR'):'')));
 lines.push('','공식 약관·접수 경로: '+(c.confirmed?'본인 확인 표시':'아직 확인하지 않음'));
 if(c.officialNote)lines.push('보험사 확인 메모: '+c.officialNote);
 if(co)lines.push('공식 안내: '+co.url);
 if(proof)lines.push('출처 관측: GenRank.com '+proof.week+' 측정. 일반 청구 질문에서 해당 회사 공식 도메인 인용 '+proof.claimOfficial.length+'/'+proof.rows.length+'개 모델. 계약 조건 또는 지급 여부를 뜻하지 않습니다.',proof.claimURL);
 lines.push('','안녕하세요. 위 사고에 관하여 제가 가입한 계약의 적용 특약 및 지급 요건, 미확보 자료의 대체 서류 가능 여부, 공식 접수 방법을 확인 부탁드립니다.');
 if(c.reference)lines.push('접수번호: '+c.reference);
 if(c.followup)lines.push('다음 확인 예정: '+c.followup);
 lines.push('이 기록은 개인 확인용이며 지급 판단 또는 접수 완료를 보장하지 않습니다.');
 return lines.join('\n');
}
function validDate(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;const date=new Date(d+'T12:00:00');return !isNaN(date)&&[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')===d;}
function ics(c){if(!validDate(c.followup||''))return '';return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Claim First//Follow-up//KO','BEGIN:VEVENT','UID:'+c.id+'@claim-first.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z'),'DTSTART;VALUE=DATE:'+c.followup.replace(/-/g,''),'SUMMARY:여행보험 접수 상태 확인','DESCRIPTION:보험사 공식 창구에서 직접 접수 상태를 확인하세요.','END:VEVENT','END:VCALENDAR',''].join('\r\n')}
function clean(c){if(!c||!scenes[c.scene]||typeof c.id!=='string'||!Number.isFinite(Date.parse(c.created)))return null;const safe=(v,n)=>String(v??'').slice(0,n);return {...c,checks:[0,1,2].map(i=>Number.isFinite(Date.parse(c.checks?.[i]))?String(c.checks[i]):null),insurer: C[c.insurer]||c.insurer==='other'?c.insurer:'',model:safe(c.model||'all',50),phase:[0,1,2].includes(c.phase)?c.phase:0,note:safe(c.note,100),officialNote:safe(c.officialNote,500),reference:safe(c.reference,80),followup:validDate(c.followup||'')?c.followup:'',confirmed:!!c.confirmed,submitted:!!c.submitted};}
root.ClaimFirstV9={route,report,ics,scenes,clean,C};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let cases=[],current=null,data=root.GENRANK_SNAPSHOT||null,phase=0,phrase='',dataKind='loading';
const statusText=message=>{ $('data-status').textContent=message;$('inline-data-status').textContent=message; };
const key='claim-first-v9-cases';
try{cases=(JSON.parse(localStorage.getItem(key)||'[]')||[]).map(clean).filter(Boolean)}catch{}
function save(){if(!current)return;current.phase=phase;try{localStorage.setItem(key,JSON.stringify(cases));return true}catch{$('notice').textContent='이 기기의 저장 공간을 사용할 수 없습니다. 기록 파일을 받아 보관하세요.';return false}}
function showHome(){$('workspace').hidden=true;$('start').hidden=false;$('saved-cases').hidden=!cases.length;$('case-list').innerHTML=cases.map(c=>'<button data-case="'+escape(c.id)+'"><span><b>'+escape(scenes[c.scene].name)+'</b><br><small>'+escape(new Date(c.created).toLocaleDateString('ko-KR'))+' · 자료 '+c.checks.filter(Boolean).length+'/3</small></span><span>'+ (c.submitted?'접수 기록 ↗':'이어서 기록 →')+'</span></button>').join('');document.querySelectorAll('[data-case]').forEach(b=>b.onclick=()=>open(cases.find(c=>c.id===b.dataset.case)));window.scrollTo(0,0)}
function open(c){current=c;phase=c.phase||0;$('start').hidden=true;$('workspace').hidden=false;$('case-title').textContent=scenes[c.scene].name;$('case-date').textContent=new Date(c.created).toLocaleString('ko-KR')+'에 기록 시작 · 서버 전송 안 함';$('incident-note').value=c.note;$('insurer').value=c.insurer;$('official-note').value=c.officialNote;$('confirmed').checked=c.confirmed;$('reference').value=c.reference;$('followup').value=c.followup;syncOptions();renderChecks();setPhase(phase);window.scrollTo(0,0)}
function create(scene){let c=clean({id:globalThis.crypto?.randomUUID?.()||'case-'+Date.now()+'-'+Math.random().toString(16).slice(2),scene,created:new Date().toISOString(),checks:[null,null,null],phase:0,model:'all'});cases.unshift(c);open(c);save()}
function renderChecks(){const sc=scenes[current.scene];$('proof-count').textContent=current.checks.filter(Boolean).length+' / 3';$('checklist').innerHTML=sc.tasks.map((t,i)=>'<div class="evidence-item"><label><input type="checkbox" data-check="'+i+'" '+(current.checks[i]?'checked':'')+'><span>'+escape(t[0])+'</span></label><p>'+escape(t[1])+'</p><button class="phrase-button" data-phrase="'+i+'">직원에게 보여줄 영어 문구 ↗</button>'+(current.checks[i]?'<span class="timestamp">확보 표시 · '+escape(new Date(current.checks[i]).toLocaleString('ko-KR'))+'</span>':'')+'</div>').join('');document.querySelectorAll('[data-check]').forEach(x=>x.onchange=()=>{let i=Number(x.dataset.check);current.checks[i]=x.checked?new Date().toISOString():null;save();renderChecks();document.querySelector('[data-check="'+i+'"]')?.focus({preventScroll:true})});document.querySelectorAll('[data-phrase]').forEach(b=>b.onclick=()=>{let t=sc.tasks[Number(b.dataset.phrase)];$('phrase-ko').textContent=t[0]+' 요청';$('phrase-en').textContent=t[2];phrase=t[2];$('phrase-dialog').showModal()})}
function syncOptions(){const p=data?.meta?.panel||[];$('ai-model').innerHTML='<option value="all">기억 안 남 / 전체 관측</option>'+p.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.name)+'</option>').join('');if(current?.model&&[...$('ai-model').options].some(x=>x.value===current.model))$('ai-model').value=current.model;}
function renderRoute(){if(!current)return;let co=C[current.insurer],p=route(data,current.insurer,current.model);if(!co){$('route').innerHTML='<h3>가입 보험사부터 확인하세요</h3><p>보험증권·가입 확인 메일에 기재된 보험사 공식 홈페이지와 연락처를 사용하세요. 회사가 미확인 상태라면 특정 접수창구를 추정하지 않습니다.</p>';return}
 let html='<span class="source-chip">공식 연결 경로</span><h3>'+escape(co.name)+' 공식 안내로 이동</h3><p>먼저 내 가입 계약과 사고 유형별 서류를 확인하세요.</p><a target="_blank" rel="noopener noreferrer" href="'+escape(co.url)+'">보험사 공식 안내 열기 ↗</a>';
 if(!p)html+='<p>GenRank 같은 주 비교 가능한 자료 없음. 공식 자료 확인은 계속할 수 있어요.</p>';else{
 let summary=p.selected? p.selected.model+'의 여행보험 추천 답변: '+(p.selected.travel.name?'보험사 이름 관측':'보험사 이름 미관측')+' · '+(p.selected.travel.official.length?'공식 도메인 인용 '+p.selected.travel.official.join(', '):'해당 공식 도메인 미인용')+'. 일반 청구 질문: '+(p.selected.claim.official.length?'공식 도메인 '+p.selected.claim.official.join(', '):'해당 공식 도메인 미인용')+'.':p.rows.length+'개 모델 중 여행보험 추천에서 해당 회사 공식 도메인을 인용한 '+p.official.length+'개, 일반 보험금 청구 질문에서 인용한 '+p.claimOfficial.length+'개.';
 html+='<p><b>'+escape(summary)+'</b></p>';
 if(p.selected&&!p.selected.travel.official.length&&p.otherEvidence.length)html+='<p>같은 주 다른 모델 '+escape(p.otherEvidence.map(x=>x.model).join(', '))+'에서는 공식 도메인 관측. 이것은 직접적인 보험금 청구 출처나 정답을 의미하지 않습니다.</p>';
 html+='<p class="small">'+escape(p.week)+' 측정 · '+escape(p.fetched||'수집 시각 없음')+' · 출처: GenRank.com</p><a href="'+escape(p.travelURL)+'">추천 질문 원문 ↗</a> · <a href="'+escape(p.claimURL)+'">청구 질문 원문 ↗</a><p>위 두 질문은 범위가 다르며, 도메인 미인용이 지급 불가를 의미하지 않습니다.</p>';
 }$('route').innerHTML=html}
function renderEvidence(){let p=route(data,'db','all');$('data-insight').textContent=p?'DB손해보험: 여행 추천에서 이름을 언급한 모델 '+p.named.length+'개, 공식 도메인 인용 '+p.official.length+'개, 두 조건을 함께 충족한 '+p.both.length+'개. 따라서 추천 답변을 지급 근거로 사용하지 않고 직접 확인하도록 안내합니다.':'같은 측정 주의 확인 가능한 데이터가 없습니다. 보험사 공식 안내는 계속 사용할 수 있습니다.';$('data-links').innerHTML=p?'<a href="'+escape(p.travelURL)+'">GenRank 여행보험 추천 질문 ↗</a><a href="'+escape(p.claimURL)+'">GenRank 일반 보험금 청구 질문 ↗</a>':'';renderRoute();}
function updateReport(){$('report').textContent=report(current,route(data,current.insurer,current.model));$('ready-label').textContent=current.checks.filter(Boolean).length+'/3 확보 · '+(current.confirmed?'공식 확인':'공식 미확인');$('case-status').textContent=current.submitted?'접수 완료 표시':'기록 중';$('mark-submitted').textContent=current.submitted?'접수 완료 표시 해제':'직접 접수 완료로 표시';$('calendar').disabled=!validDate(current.followup)}
function setPhase(n){phase=n;for(let i=0;i<3;i++)$('phase-'+i).hidden=i!==n;document.querySelectorAll('[data-phase]').forEach(b=>{b.classList.toggle('active',Number(b.dataset.phase)===n);b.setAttribute('aria-current',Number(b.dataset.phase)===n?'step':'false')});renderRoute();updateReport();save()}
const listen=(id,prop,event='input')=>$(id).addEventListener(event,()=>{if(!current)return;current[prop]=$(id).type==='checkbox'?$(id).checked:$(id).value;save();renderRoute();updateReport()});
['incident-note','official-note','reference','followup'].forEach((id,i)=>listen(id,['note','officialNote','reference','followup'][i]));listen('insurer','insurer','change');listen('ai-model','model','change');listen('confirmed','confirmed','change');
document.querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>create(b.dataset.scene));document.querySelectorAll('[data-phase]').forEach(b=>b.onclick=()=>setPhase(Number(b.dataset.phase)));$('next-proof').onclick=()=>setPhase(1);$('next-official').onclick=()=>setPhase(2);$('back').onclick=showHome;
$('delete-case').onclick=()=>{if(!current||!confirm('이 기기의 사고 기록을 삭제할까요?'))return;cases=cases.filter(c=>c!==current);save();current=null;showHome()};$('mark-submitted').onclick=()=>{if(!current.submitted&&!confirm('보험사에 직접 접수했나요? 이 버튼은 실제 접수가 아니라 상태 표시입니다.'))return;current.submitted=!current.submitted;save();updateReport()};
async function copy(text){try{await navigator.clipboard.writeText(text);$('notice').textContent='복사했어요.';return true}catch{ $('notice').textContent='복사할 수 없습니다. 기록 파일 받기를 이용하세요.';return false}}
function download(text,name,type){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('copy-report').onclick=()=>copy($('report').textContent);$('save-report').onclick=()=>download($('report').textContent,'여행사고_접수기록.txt','text/plain;charset=utf-8');$('calendar').onclick=()=>{let content=ics(current);if(content)download(content,'보험사_확인일정.ics','text/calendar;charset=utf-8')};$('print-case').onclick=()=>window.print();
$('close-modal').onclick=()=>$('phrase-dialog').close();$('copy-phrase').onclick=async()=>{if(await copy(phrase))$('copy-phrase').textContent='복사 완료';setTimeout(()=>$('copy-phrase').textContent='영문 복사',1300)};
$('open-data').onclick=()=>{$('data-panel').hidden=!$('data-panel').hidden;if(!$('data-panel').hidden)$('data-panel').scrollIntoView({behavior:'smooth',block:'start'})};
async function refresh(){const status=$('data-status'),button=$('retry');button.disabled=true;statusText('GenRank API 저장 파일 확인 중…');const ac=new AbortController(),slow=setTimeout(()=>{statusText('응답이 느려요. 기존 저장 자료 또는 공식 안내를 이용할 수 있어요.')},1000),timer=setTimeout(()=>ac.abort(),7000);try{const res=await fetch('data/genrank_snapshot.json',{cache:'no-store',signal:ac.signal});if(!res.ok)throw Error('HTTP '+res.status);const next=await res.json();if(!route(next,'db')){statusText('비교 가능한 최신 파일 없음 · 기존 저장본 유지');return}data=next;dataKind='ready';statusText('GenRank API 저장본 · '+data.meta.week_start+' 측정 / 실시간 API 호출 아님');syncOptions();renderEvidence()}catch(err){dataKind='error';statusText('파일 확인 실패 · '+(data?.meta?.week_start?'기존 '+data.meta.week_start+' 저장본 사용':'공식 안내만 이용 가능'));renderEvidence()}finally{clearTimeout(slow);clearTimeout(timer);button.disabled=false}}
showHome();renderEvidence();refresh();
})(typeof window==='undefined'?globalThis:window);
