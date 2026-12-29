/* CLAIM FIRST v4. No personal identifiers, network submissions or product recommendations. */
(function(root){
'use strict';
const SITUATIONS={
  renewal:{label:'가입·갱신 전',verb:'가입할 때',desc:'보장 조건을 비교하고 싶어요',next:'가입 전에 약관과 청구 절차를 확인하세요.',checks:[
    ['policy','상품명과 보장 항목, 보장 제외·면책·감액 조건을 확인하기','가입할 상품의 약관과 상품설명서를 기준으로 읽어요.'],
    ['contact','보험금 접수 방법과 필요 서류를 확인하기','신청 채널, 추가 심사와 진행 알림 방법을 알아두세요.']]},
  claim:{label:'보험금 청구 전',verb:'청구를 준비할 때',desc:'빠뜨릴 서류가 없는지 궁금해요',next:'내 계약과 접수 서류부터 확인하세요.',checks:[
    ['policy','가입한 계약에서 청구 사유가 보장되는지 확인하기','계약별 특약과 보장 제외 조건을 약관에서 확인해요.'],
    ['contact','필요한 서류와 접수·추가 심사 안내 확인하기','어떤 원본이나 추가 자료가 필요한지 보험사에 물어요.']]},
  delay:{label:'지연·거절 통보',verb:'답변을 기다릴 때',desc:'왜 지연됐는지 확인하고 싶어요',next:'근거와 처리 일정을 서면으로 요청하세요.',checks:[
    ['policy','접수번호·접수일·추가 서류 요청 내역 정리하기','개인정보는 이 웹앱에 적지 말고 본인에게만 보관하세요.'],
    ['contact','지연·거절의 구체적인 사유와 약관 조항 요청하기','처리 예상 시점과 이의제기 절차도 서면으로 받아 두세요.']]}
};
const TOPICS={auto:'자동차보험',cancer:'암보험',child:'어린이보험',life:'종신보험',travel:'해외여행자보험',trust:'신뢰받는 보험사'};
const CONCERNS={
  denial:{label:'보장 제외·부지급',area:'claims',key:'부지급률_E_pct',unit:'%',name:'보험금 부지급률',question:'내 상품에서 보험금 지급이 제외되는 구체적인 약관 조건과 판단 기준은 무엇인가요?',action:'부지급 판단 기준과 제외 약관 조항 확인하기'},
  speed:{label:'지급 지연',area:'payment_speed',key:'신속지급_비율_D_pct',unit:'%',name:'신속지급 비율',question:'통상 처리 기간, 추가 심사가 필요한 경우의 예상 기간과 지연 통지 방법은 무엇인가요?',action:'지급 일정·추가 심사 안내 확인하기'},
  complaint:{label:'민원·이의제기',area:'civil',key:'cur_per_100k',unit:'건',name:'보상 민원 환산 건수',question:'결과에 이의가 있다면 담당 부서와 접수 방법, 서면 사유 제공 및 처리 절차를 알려주시겠어요?',action:'이의제기 담당 부서와 절차 확인하기'}
};
const EXAMPLES={travel:['kakaopay-insurance','travel','renewal','denial','none'],child:['kb-insurance','child','claim','speed','long'],auto:['db-insurance','auto','delay','complaint','auto']};
const STORE='claimfirst-cases-v4', ACTIVE='claimfirst-active-v4';
const DEFAULT={company:'kakaopay-insurance',topic:'travel',scenario:'renewal',concern:'denial',scope:'none'};
const fmt=(v)=>Number.isFinite(v)?v.toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=(s)=>typeof s==='string'&&/^https:\/\/(www\.)?(genrank\.com|consumer\.knia\.or\.kr|kpub\.knia\.or\.kr)\//i.test(s)?s:'#';
function transition(s,id,topic){
 const ins=s?.insurers?.find(i=>i.id===id),q=s?.questions?.find(i=>i.id===topic),claim=s?.questions?.find(i=>i.id==='claim');
 if(!ins||!q||!claim||topic==='claim')return null;
 const list=q=>new Map((q.ai_answers||[]).filter(a=>Array.isArray(a.brands)&&a.model_id).map(a=>[a.model_id,a.brands]));
 const a=list(q),b=list(claim);
 const pairs=[...a.keys()].filter(k=>b.has(k)).map(k=>({id:k,label:s.meta?.panel?.find(p=>p.id===k)?.name||k,from:a.get(k).includes(ins.name),to:b.get(k).includes(ins.name)}));
 const source={topic:safeUrl(q.genrank_url),claim:safeUrl(claim.genrank_url),brand:safeUrl(ins.genrank_entity_url)};
 const count=(f)=>pairs.filter(f).length;
 return {ins,q,claim,pairs,total:pairs.length,from:count(p=>p.from),to:count(p=>p.to),lost:count(p=>p.from&&!p.to),gained:count(p=>!p.from&&p.to),retained:count(p=>p.from&&p.to),source,edition:s.meta?.edition||'미확인',week:s.meta?.week_start||'미확인'};
}
function disclosure(k,ins,concern,scope){
 const c=CONCERNS[concern];if(!k||!c||!ins)return null;
 const data=k[c.area];if(!data)return null;
 const isCivil=c.area==='civil',row=data.rows?.find(x=>x.knia_name===ins.knia_name);
 const result=isCivil?row?.claim_type?.[c.key]:scope==='none'?null:row?.[scope]?.[c.key];
 const avg=isCivil||scope==='none'?null:data.industry_avg?.[scope]?.[c.key];
 return {info:c,val:Number.isFinite(result)?result:null,avg:Number.isFinite(avg)?avg:null,diff:Number.isFinite(result)&&Number.isFinite(avg)?Math.round((result-avg)*100)/100:null,scope:isCivil?'전 상품 보상 민원 (계약 10만 건당)':scope==='auto'?'자동차보험 공시':scope==='long'?'장기보험 공시':'공시 범위 미선택',source:safeUrl(data.source_url),basis:data.basis_label||'미확인'};
}
function getChecks(scenario,concern,d){
 const s=SITUATIONS[scenario],c=CONCERNS[concern];if(!s||!c)return [];
 return [...s.checks,['issue',c.action,c.question],['evidence',d&&d.val!==null?'공시의 적용 범위와 내 계약의 차이 확인하기':'공시에서 확인하지 못한 항목을 보험사에 직접 요청하기','공개 수치는 개인 보험금 결과가 아닙니다. 실제 보험사 답변·약관으로 따로 확인하세요.']];
}
function validate(s,values){
 const v={...DEFAULT,...values};
 if(!s?.insurers?.some(i=>i.id===v.company))v.company=s?.insurers?.[0]?.id||DEFAULT.company;
 if(!TOPICS[v.topic]||!s?.questions?.some(q=>q.id===v.topic))v.topic=s?.questions?.find(q=>TOPICS[q.id])?.id||DEFAULT.topic;
 if(!SITUATIONS[v.scenario])v.scenario=DEFAULT.scenario;
 if(!CONCERNS[v.concern])v.concern=DEFAULT.concern;
 if(!['none','long','auto'].includes(v.scope)||v.concern==='complaint')v.scope='none';
 return {company:v.company,topic:v.topic,scenario:v.scenario,concern:v.concern,scope:v.scope};
}
const key=v=>[v.company,v.topic,v.scenario,v.concern,v.scope].join('|');
root.ClaimFirst4={transition,disclosure,validate,getChecks,DEFAULT,EXAMPLES,SITUATIONS,TOPICS,CONCERNS,key};
if(typeof document==='undefined')return;
const by=id=>document.getElementById(id);
let s=root.GENRANK_SNAPSHOT,k=root.KNIA_DISCLOSURE,current=null,done=[],journal={},storageOK=true,scenario=DEFAULT.scenario,lastEdition=null,rendered=null;
const status=t=>{by('status').textContent=t;};
try{
 const j=JSON.parse(localStorage.getItem(STORE)||'{}');if(j&&typeof j==='object'&&!Array.isArray(j))journal=j;
 current=JSON.parse(localStorage.getItem(ACTIVE)||'null');
}catch(e){storageOK=false;}
function safeSave(){
 try{if(!current)return;localStorage.setItem(ACTIVE,JSON.stringify({...current,done,edition:s.meta?.edition}));localStorage.setItem(STORE,JSON.stringify(journal));storageOK=true;}
 catch(e){storageOK=false;}
 by('storage-note').textContent=storageOK?'확인함은 이 브라우저에만 저장됩니다. 개인정보를 수집하지 않습니다.':'이 브라우저에서는 저장할 수 없어 새로고침하면 확인 상태가 사라질 수 있습니다.';
}
function getValues(){return validate(s,{company:by('company').value,topic:by('topic').value,scenario,concern:by('concern').value,scope:by('scope').value});}
function setScenario(sc){scenario=sc;document.querySelectorAll('[data-situation]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.situation===sc)));}
function setControls(v,disclosureToo=true){
 by('company').value=v.company;by('topic').value=v.topic;setScenario(v.scenario);
 if(disclosureToo){by('concern').value=v.concern;by('scope').value=v.scope;}
}
function setDisclosures(){by('concern').innerHTML=Object.entries(CONCERNS).map(([id,c])=>'<option value="'+id+'">'+esc(c.label)+'</option>').join('');}
function fillSelects(){
 by('company').innerHTML=(s.insurers||[]).map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+'</option>').join('');
 by('topic').innerHTML=Object.entries(TOPICS).filter(([id])=>s.questions.some(q=>q.id===id)).map(([id,v])=>'<option value="'+id+'">'+esc(v)+'</option>').join('');
 setDisclosures();
}
function openValues(values,{restore=true,scroll=false}={}){
 const prev=current;const v=validate(s,values),saved=journal[key(v)];
 const old=(restore&&prev&&key(prev)===key(v))?{...prev,done,edition:lastEdition||s?.meta?.edition}:restore?saved:null;
 current=v;const epoch=s.meta?.edition;done=old&&old.edition===epoch&&Array.isArray(old.done)?old.done.filter(x=>['policy','contact','issue','evidence'].includes(x)):[];
 lastEdition=epoch;
 setControls(v);
 render(old&&old.edition&&old.edition!==epoch);
 if(scroll)by('result').scrollIntoView({block:'start',behavior:'smooth'});
}
const sourceLink=(url,label)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener">'+label+' ↗</a>';
function render(oldEdition=false){
 const v=current,t=transition(s,v.company,v.topic),d=disclosure(k,t?.ins,v.concern,v.scope),concern=CONCERNS[v.concern],sit=SITUATIONS[v.scenario];
 rendered={t,d,v};if(!t){by('trace-dynamic').innerHTML='<p class="dataNotice" role="alert">비교할 AI 자료가 없습니다. 원문에서 직접 확인하세요.</p>';return;}
 by('result-name').textContent=t.ins.name+' 확인 노트';
 by('result-label').textContent=sit.label+' · '+TOPICS[v.topic]+' 질문 · '+t.edition;
 by('result-tip').textContent=sit.next;
 const comparison=t.total?'<div class="transition"><div><small>'+esc(TOPICS[v.topic])+' 질문</small><div class="digits">'+t.from+'<sub>/'+t.total+'</sub></div><small>브랜드가 등장한 AI</small></div><div class="arrow" aria-hidden="true">→</div><div><small>보험금 청구 질문</small><div class="digits">'+t.to+'<sub>/'+t.total+'</sub></div><small>브랜드가 등장한 AI</small></div></div><p class="meaning">같은 AI '+t.total+'개에서 이름이 빠진 응답 '+t.lost+'개'+(t.gained?', 새로 등장한 응답 '+t.gained+'개':'')+'. '+(t.lost?'가입 추천만으로 청구까지 판단하지 말고 아래 계약 기준을 확인하세요.':'질문에 따른 이름 변화가 작아도 보장 조건을 별도로 확인하세요.')+'</p><ul class="models" aria-label="AI별 질문 응답 비교">'+t.pairs.map(p=>'<li><b>'+esc(p.label)+'</b><span class="state '+(p.from?'on':'off')+'">'+(p.from?'등장':'미등장')+'</span><span aria-hidden="true">→</span><span class="state '+(p.to?'on':'off')+'">'+(p.to?'등장':'미등장')+'</span></li>').join('')+'</ul>':'<p class="dataNotice" role="status">두 질문에서 모델 ID가 일치하는 데이터가 없습니다. 직접 원문에서 찾아보세요.</p>';
 const sweep=Object.entries(TOPICS).map(([id,name])=>{const x=transition(s,v.company,id);return x&&x.total?'<li><span>'+esc(name)+'</span><b>'+x.from+'/'+x.total+' → '+x.to+'/'+x.total+'</b></li>':''}).join('');
 by('trace-dynamic').innerHTML=comparison+'<p class="src">출처: GenRank.com · '+esc(t.week)+' 측정 · '+sourceLink(t.source.topic,'기존 질문')+' · '+sourceLink(t.source.claim,'청구 질문')+' · '+sourceLink(t.source.brand,'브랜드 원문')+'</p><details class="details"><summary>다른 가입 질문과도 비교하기</summary><ul class="sweep">'+sweep+'</ul><p>같은 모델 ID와 공개 목록을 매칭한 값입니다. 등장 여부만 비교하며 추천 확률, 실제 품질, 개인 보험금 지급 가능성은 아닙니다.</p></details>';
 by('disclosure-value').innerHTML=(!d)?'<p class="dataNotice">공시 자료가 없습니다. 보험사에 직접 문의하세요.</p>':d.val===null?'<div class="value"><strong>확인 필요</strong><small>'+esc(d.scope)+'</small><p>'+(!t.ins.knia_name?'손해보험협회 공시에서 해당 범위를 확인할 수 없습니다.':v.scope==='none'&&v.concern!=='complaint'?'보험 종류별 공시가 있는 장기·자동차 중 해당 범위를 직접 선택하세요. 여행자보험 등 다른 상품의 전용 지표는 이 화면에서 제공하지 않습니다.':'해당 범위의 수치가 비어 있거나 공시 대상이 아닙니다.')+'</p></div><p class="src">'+sourceLink(d.source,'공시 원문')+' · '+esc(d.basis)+'</p>':'<div class="value"><strong>'+fmt(d.val)+esc(d.info.unit)+'</strong><small>'+esc(d.info.name)+' · '+esc(d.scope)+'</small>'+(d.avg!==null?'<div class="delta">업계 공개 평균 '+fmt(d.avg)+'% · 차이 '+(d.diff>0?'+':'')+fmt(d.diff)+'%p</div>':'')+'</div><p class="src">'+sourceLink(d.source,'손해보험협회 공시 원문')+' · '+esc(d.basis)+'</p>';
 by('scope').disabled=v.concern==='complaint';
 const checks=getChecks(v.scenario,v.concern,d);
 by('checks').innerHTML=checks.map(([id,title,detail])=>'<li><label class="check"><input type="checkbox" data-check="'+id+'" '+(done.includes(id)?'checked':'')+'><span><b>'+esc(title)+'</b><small>'+esc(detail)+'</small></span></label></li>').join('');
 by('checks').querySelectorAll('[data-check]').forEach(i=>i.addEventListener('change',()=>{
   done=i.checked?[...new Set([...done,i.dataset.check])]:done.filter(x=>x!==i.dataset.check);
   updateProgress();if(journal[key(current)])persistCase();else safeSave();}));
 updateProgress();renderJournal();safeSave();
 if(oldEdition)status('측정 주가 바뀌어 이전 체크를 초기화했어요. 변경된 자료를 다시 확인해 주세요.');
}
function updateProgress(){by('progress').value=done.length;by('progress-text').textContent=done.length+' / 4 완료';}
function persistCase(){
 if(!current)return;
 journal[key(current)]={...current,done:[...done],edition:s.meta?.edition,savedAt:new Date().toISOString()};
 if(Object.keys(journal).length>30){const list=Object.entries(journal).sort((a,b)=>String(a[1].savedAt||'').localeCompare(String(b[1].savedAt||'')));delete journal[list[0][0]];}
 safeSave();renderJournal();
}
function renderJournal(){
 const records=Object.entries(journal).filter(([id,v])=>v&&typeof v==='object'&&key(validate(s,v))===id).sort((a,b)=>String(b[1].savedAt||'').localeCompare(String(a[1].savedAt||'')));
 by('saved-count').textContent=records.length;
 by('saved-list').innerHTML=records.length?records.map(([id,r])=>{const ins=s.insurers.find(i=>i.id===r.company);return '<div class="case"><button class="reopen" data-open="'+esc(id)+'"><b>'+esc(ins?.name||r.company)+' · '+esc(SITUATIONS[r.scenario]?.label||'')+'</b><small>'+esc(TOPICS[r.topic])+' · '+esc(CONCERNS[r.concern]?.label||'')+' · '+(r.edition===s.meta?.edition?(r.done||[]).length+'/4 완료':'새 측정 주 확인 필요')+'</small></button><button type="button" class="delete" data-delete="'+esc(id)+'" aria-label="'+esc(ins?.name||r.company)+' 확인 노트 삭제">삭제</button></div>'}).join(''):'<p class="empty">아직 저장한 확인 노트가 없어요. 확인하고 싶은 보험사가 있으면 위에서 저장해 주세요.</p>';
 by('saved-list').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{const r=journal[b.dataset.open];if(!r)return;current=null;openValues(r,{restore:true,scroll:true});if(r.edition===s.meta?.edition)status('저장한 확인 노트를 열었어요.');});
 by('saved-list').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{delete journal[b.dataset.delete];safeSave();renderJournal();status('선택한 확인 노트를 삭제했어요.');});
}
function inquiry(){
 const {t,d,v}=rendered||{};if(!t)return '';
 const metric=d?.val!=null?d.info.name+' '+fmt(d.val)+d.info.unit+' ('+d.scope+')':'해당 공시 수치를 화면에서 확인하지 못함';
 return [t.ins.name+' 문의를 준비하며',SITUATIONS[v.scenario].label+' · '+CONCERNS[v.concern].label,'GenRank.com '+t.week+' 측정: '+TOPICS[v.topic]+' '+t.from+'/'+t.total+' → 청구 '+t.to+'/'+t.total+' (같은 AI 표시 목록 기준)', '질문 원문: '+t.source.topic+' / '+t.source.claim,'공시: '+metric+(d?' / '+d.source+' ('+d.basis+')':''),'','질문: '+CONCERNS[v.concern].question,'',...getChecks(v.scenario,v.concern,d).map(([id,title])=>'['+(done.includes(id)?'✓':' ')+'] '+title),'','개인별 보장 여부는 실제 계약·약관 및 보험사 답변으로 확인해야 합니다.'].join('\n');
}
function download(){const text=inquiry();if(!text)return;const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='청구부터묻는다_확인노트.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('확인 노트를 내려받았어요.');}
async function copy(text,success){try{await navigator.clipboard.writeText(text);status(success);}catch(e){status('복사를 사용할 수 없어요. 확인 노트 내려받기를 이용하세요.');}}
function share(){
 const url=new URL(location.href);url.search='';Object.entries(current).forEach(([k,v])=>url.searchParams.set(k,v));url.hash='result';copy(url.toString(),'같은 비교 링크를 복사했어요. 체크 상태나 개인정보가 포함되지 않습니다.');
}
function init(){
 if(!s?.insurers?.length||!s?.questions?.length){by('data-state').textContent='데이터 파일을 열지 못했습니다. 원문은 아래에 있습니다.';by('data-state').setAttribute('role','alert');return;}
 const old=current, qs=new URLSearchParams(location.search),params={};
 for(const q of Object.keys(DEFAULT))if(qs.has(q))params[q]=qs.get(q);
 fillSelects();
 if(old){done=Array.isArray(old.done)?old.done:[];lastEdition=old.edition;current=validate(s,old);}
 openValues({...DEFAULT,...(old||{}),...params},{restore:true});
 document.querySelectorAll('[data-situation]').forEach(b=>b.onclick=()=>{const q=getValues();q.scenario=b.dataset.situation;q.concern=q.scenario==='delay'?'complaint':q.scenario==='claim'?'speed':'denial';openValues(q);});
 document.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{const x=EXAMPLES[b.dataset.example];if(!x)return;openValues({company:x[0],topic:x[1],scenario:x[2],concern:x[3],scope:x[4]},{scroll:true});});
 by('company').onchange=()=>openValues(getValues());by('topic').onchange=()=>{const v=getValues();v.scope=v.topic==='auto'?'auto':'none';openValues(v);};by('concern').onchange=()=>openValues(getValues());by('scope').onchange=()=>openValues(getValues());
 by('show-result').onclick=()=>{openValues(getValues(),{scroll:true});status('선택한 상황과 보험사에 맞는 확인 노트를 만들었어요.');};
 by('save-case').onclick=()=>{persistCase();status(storageOK?'내 확인함에 보관했어요. 나중에 다시 열 수 있습니다.':'이 브라우저는 저장을 허용하지 않아요. 내려받기를 이용하세요.');};
 by('copy-case').onclick=()=>copy(inquiry(),'문의 문구를 복사했어요. 보험사의 공식 상담 채널에 붙여넣으세요.');
 by('download-case').onclick=download;by('share-case').onclick=share;
 by('print-case').onclick=()=>window.print();
 const updateLabel=(mode)=>{by('data-state').textContent=mode+' · GenRank.com '+(s.meta?.week_start||'측정 주 미확인')+' 측정';};
 updateLabel('저장된 측정 자료');
 if(root.GenRankAdapter){const live=root.__GENRANK_CONFIG__?.live;if(live)updateLabel('API 확인 중, 저장 자료 표시');root.GenRankAdapter.load().then(fresh=>{
    if(!fresh){updateLabel('API 결과 없음, 저장 자료');return;}
    const oldV=current,oldE=s.meta?.edition;s=fresh;
    if(oldE!==s.meta?.edition){lastEdition=oldE;fillSelects();openValues(oldV);}
    else if(root.GenRankAdapter.state.source==='live-api'){fillSelects();openValues(oldV);}
    const mode=root.GenRankAdapter.state.source;if(mode==='snapshot-fallback')updateLabel('API 응답 실패, 마지막 저장 자료');else if(mode==='live-api')updateLabel('API 연결 성공');else updateLabel('저장된 측정 자료');
 }).catch(()=>updateLabel('API 연결 오류, 저장 자료'));}
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})(typeof window==='undefined'?globalThis:window);
