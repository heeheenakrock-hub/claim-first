/* Claim First — evidence-to-action workflow. No personal data or network submissions. */
(function(root){
'use strict';
const OPTIONS = {
  renewal:{label:'갱신·가입 직전', intro:'계약서에 서명하기 전에', questions:[
    ['coverage','가입하려는 상품의 보장 제외·면책·감액 조건을 약관에서 확인했나요?'],
    ['contact','보험금을 청구할 채널, 필요 서류 및 추가 심사 안내 방법을 확인했나요?']]},
  claim:{label:'청구하기 직전', intro:'서류를 보내기 전에', questions:[
    ['coverage','가입한 계약의 보장 항목과 청구 사유가 일치하는지 약관을 확인했나요?'],
    ['contact','필요한 서류 목록, 접수 방법 및 처리 진행 알림을 확인했나요?']]},
  delay:{label:'청구 지연·거절 통보', intro:'보험사에 다시 문의하기 전에', questions:[
    ['coverage','접수번호와 접수일, 요청받은 추가 서류를 정리했나요?'],
    ['contact','지연 또는 부지급 사유, 근거 약관 조항과 이의제기 안내를 서면으로 요청할 준비가 되었나요?']]}
};
const CONCERNS = {
  denial:{label:'부지급·보장 제외', key:'부지급률_E_pct', area:'claims', question:'이 청구가 보장에서 제외될 수 있는 구체적 약관 조항과 판단 기준은 무엇인가요?', unit:'%'},
  speed:{label:'지급 지연', key:'신속지급_비율_D_pct', area:'payment_speed', question:'통상 처리 기간과 추가 심사가 필요한 경우 예상 소요 기간, 지연 안내 방법은 무엇인가요?', unit:'%'},
  complaint:{label:'이의제기·민원', key:'cur_per_100k', area:'civil', question:'결과에 이의가 있을 때 담당 부서·접수 방법과 서면 사유 제공 절차는 무엇인가요?', unit:'건'}
};
const STORAGE='claimfirst-lab-v2', JOURNAL='claimfirst-journal-v3';
const EXAMPLES={travel:['kakaopay-insurance','travel','denial','long'],child:['kb-insurance','child','speed','long'],auto:['db-insurance','auto','denial','auto']};
const QUESTIONS={auto:'자동차보험 추천',cancer:'암보험 가입',child:'어린이보험 추천',life:'종신보험 가입',travel:'해외여행자보험 추천',trust:'신뢰받는 보험사'};
function transition(s,id,base){
 const ins=s?.insurers?.find(i=>i.id===id), a=s?.questions?.find(q=>q.id===base), b=s?.questions?.find(q=>q.id==='claim');
 if(!ins||!a||!b||base==='claim')return null;
 const list=(q)=>new Map((q.ai_answers||[]).filter(x=>Array.isArray(x.brands)).map(x=>[x.model_id,x]));
 const left=list(a),right=list(b);
 const pairs=[...left.keys()].filter(i=>right.has(i)).map(i=>({id:i,label:s.meta.panel.find(p=>p.id===i)?.name||i,from:left.get(i).brands.includes(ins.name),to:right.get(i).brands.includes(ins.name)}));
 return {base:a,claim:b,pairs,total:pairs.length,from:pairs.filter(p=>p.from).length,to:pairs.filter(p=>p.to).length,lost:pairs.filter(p=>p.from&&!p.to).length,gained:pairs.filter(p=>!p.from&&p.to).length,edition:s.meta.edition};
}
const SHARED_FIELDS={company:'cl-insurer',scenario:'cl-scenario',concern:'cl-concern',product:'cl-product',base:'cl-base'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f=(n,d=2)=>Number.isFinite(n)?n.toFixed(d):'미확인';
function evidence(s,k,insId,concern,product){
  const ins=s?.insurers?.find(x=>x.id===insId), q=s?.questions?.find(x=>x.id==='claim');
  if(!ins||!q||!k||!CONCERNS[concern]) return null;
  const info=CONCERNS[concern], claim=q.top10.find(x=>x.name===ins.name), data=k[info.area];
  const row=data.rows.find(x=>x.knia_name===ins.knia_name);
  const val=info.area==='civil'?row?.claim_type?.[info.key]:row?.[product]?.[info.key];
  const avg=info.area==='civil'?null:data.industry_avg?.[product]?.[info.key];
  const d=Number.isFinite(val)&&Number.isFinite(avg)?Math.round((val-avg)*100)/100:null;
  const trend=ins.trend_9w?.ranks||[];
  const models=(q.ai_answers||[]).filter(a=>Array.isArray(a.brands)).map(a=>({id:a.model_id,label:s.meta.panel.find(p=>p.id===a.model_id)?.name||a.model_id,mentioned:a.brands.includes(ins.name)}));
  return {ins,q,claim,info,models,val:Number.isFinite(val)?val:null,avg:Number.isFinite(avg)?avg:null,d,trend,source:data.source_url,date:data.basis_label,edition:s.meta.edition,week:s.meta.week_start};
}
function facts(s,k,insId,concern,product) {
  const x=evidence(s,k,insId,concern,product); if(!x)return null;
  const {ins,claim,info,val,avg,d,q}=x;
  const all=s.insurers.filter(i=>i.type==='nonlife');
  const leaders=all.filter(i=>q.top10.find(t=>t.name===i.name));
  const matched=leaders.map(i=>evidence(s,k,i.id,concern,product)).filter(t=>t&&t.val!==null&&t.avg!==null);
  // A reproducible, descriptive count only. No risk score, ranking or recommendation.
  const directional=info.area==='claims'?matched.filter(t=>t.d>0):info.area==='payment_speed'?matched.filter(t=>t.d<0):[];
  const diff=(d===null?'':(d>0?'+':'')+f(d)+'%p');
  const rankSentence=claim?`청구 질문 AI 상위 ${claim.rank}위 · ${claim.mentions||'언급 수 미확인'} 답변`:'청구 질문 공개 상위 10위 밖 (미언급·품질을 뜻하지 않음)';
  const scope=info.area==='civil'?'보상 민원 10만 건당 (전 상품)':(product==='auto'?'자동차':'장기');
  const label=info.area==='claims'?'부지급률':info.area==='payment_speed'?'신속지급 비율':'보상 민원';
  const comparison=val===null?'해당 공시 수치를 확인하지 못했습니다.':`${scope} ${label} ${f(val)}${info.unit}${avg===null?'':', 업계 공개 평균 '+f(avg)+'% ('+diff+')'}`;
  return {...x,rankSentence,comparison,scope,label,matched:matched.length,directional:directional.length};
}
root.ClaimLab={evidence,facts,transition};
if(typeof document==='undefined')return;
function boot(){
  const el=document.getElementById('claim-lab'); if(!el)return;
  const g=root.GenRankAdapter, k=root.KNIA_DISCLOSURE;
  const base=document.getElementById('cl-base'), sel=document.getElementById('cl-insurer'), sc=document.getElementById('cl-scenario'), con=document.getElementById('cl-concern'), prod=document.getElementById('cl-product'), out=document.getElementById('cl-result'), status=document.getElementById('cl-status'), storageNote=document.getElementById('cl-saved');
  let snap=root.GENRANK_SNAPSHOT, plan=null, saved=null, storageOK=true, journal={};
  try{saved=JSON.parse(localStorage.getItem(STORAGE)||'null');journal=JSON.parse(localStorage.getItem(JOURNAL)||'{}')||{};}catch(e){storageOK=false;}
  const showStatus=t=>status.textContent=t;
  const save=(keep=false)=>{try{const record={key:plan.key,edition:plan.edition,company:plan.company,scenario:plan.scenario,concern:plan.concern,product:plan.product,base:plan.base,done:plan.done};localStorage.setItem(STORAGE,JSON.stringify(record));if(keep||journal[plan.key])journal[plan.key]=record;const keys=Object.keys(journal);if(keys.length>30)delete journal[keys[0]];localStorage.setItem(JOURNAL,JSON.stringify(journal));storageOK=true;}catch(e){storageOK=false;} renderJournal();};
  function renderJournal(){const node=document.getElementById('cl-journal-list');if(!node)return;const entries=Object.values(journal).reverse();node.innerHTML=entries.length?entries.map(r=>{const i=snap?.insurers.find(i=>i.id===r.company);return '<div class="cl-journal-row"><button class="cl-journal-open" data-open="'+esc(r.key)+'"><b>'+esc(i?.name||r.company)+'</b><small>'+esc(OPTIONS[r.scenario]?.label||'')+' · '+esc(QUESTIONS[r.base]||'')+' · '+(r.edition===snap?.meta.edition?'확인 '+(r.done||[]).length+'/4':'새 측정 주 확인 필요')+'</small></button><button class="cl-journal-delete" data-remove="'+esc(r.key)+'" aria-label="이 확인표 삭제">삭제</button></div>';}).join(''):'<p>아직 확인표가 없습니다.</p>';
   node.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{const r=journal[b.dataset.open];for(const [key,id] of Object.entries(SHARED_FIELDS)){const field=document.getElementById(id);if(r&&[...field.options].some(o=>o.value===r[key]))field.value=r[key];}plan=null;saved=r;render();document.getElementById('cl-result').scrollIntoView({block:'start'});});
   node.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{delete journal[b.dataset.remove];try{localStorage.setItem(JOURNAL,JSON.stringify(journal));}catch(e){}renderJournal();});}
  function clear(){try{localStorage.removeItem(STORAGE);delete journal[stateKey()];localStorage.setItem(JOURNAL,JSON.stringify(journal));}catch(e){} saved=null; plan=null;render();}
  function selectOptions(s){
    const previous=sel.value;
    sel.innerHTML=s.insurers.map(i=>`<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
    if(s.insurers.some(i=>i.id===previous))sel.value=previous;else if(s.insurers.some(i=>i.id==='kb-insurance'))sel.value='kb-insurance';
  }
  function stateKey(){return [sel.value,sc.value,con.value,prod.value,base.value].join('|');}
  function getPlan(){
    const x=facts(snap,k,sel.value,con.value,prod.value);
    if(!x)return null;
    const options=OPTIONS[sc.value], checks=options.questions.concat([['issue',x.info.question],['evidence','공시 원문과 내 계약 약관을 열어 확인하고 보험사에 받은 답변을 기록할 준비가 되었나요?']]);
    const old=plan&&plan.key===stateKey()?plan:saved&&saved.key===stateKey()?saved:journal[stateKey()]||null;
    return {key:stateKey(),edition:x.edition,company:sel.value,scenario:sc.value,concern:con.value,product:prod.value,base:base.value,done:old&&old.edition===x.edition?old.done||[]:[],priorEdition:old&&old.edition!==x.edition?old.edition:null,checks,x};
  }
  function updateCompletion(){const n=plan.done.length,total=plan.checks.length;document.getElementById('cl-progress').textContent=n+' / '+total+' 확인';document.getElementById('cl-bar').value=n;storageNote.textContent=storageOK?'선택과 체크 상태는 이 브라우저에만 저장됩니다.':'이 브라우저는 저장을 허용하지 않아 새로 열면 초기화됩니다.';}
  function render(){
    if(!snap||!k||!snap.questions||!snap.insurers){out.innerHTML='<p role="alert">데이터를 열지 못했습니다. 새로고침하거나 아래 공시 원문에서 직접 확인하세요.</p>';return;}
    plan=getPlan(); if(!plan){out.innerHTML='<p role="alert">선택한 자료를 찾을 수 없습니다. 다른 대상을 선택해 주세요.</p>';return;}
    const {x}=plan, ins=x.ins, queryUrl=x.q.genrank_url, entity=ins.genrank_entity_url;
    const t=transition(snap,sel.value,base.value);
    const trace=t&&t.total?'<section class="cl-trace"><div class="cl-trace-kicker">질문을 바꿔 본 결과 · 동일 AI '+t.total+'개</div><h3>'+esc(ins.name)+'은 '+esc(QUESTIONS[base.value])+'에서 <span>'+t.from+'개</span>, 보험금 청구에서 <span>'+t.to+'개</span>에 등장</h3><div class="cl-trace-flow"><div><small>가입·상품 질문</small><strong>'+t.from+'<sub>/'+t.total+'</sub></strong></div><b aria-hidden="true">→</b><div><small>청구 질문</small><strong>'+t.to+'<sub>/'+t.total+'</sub></strong></div></div><p class="cl-trace-insight">같은 AI 답변에서 등장 → 미등장 '+t.lost+'개, 미등장 → 등장 '+t.gained+'개. '+(t.lost?'보험사 이름이 빠진 '+t.lost+'개 AI의 청구 답변도 확인하고, 약관과 공시를 별도로 확인하세요.':'질문만으로 적합성이 입증되지는 않습니다. 약관과 공시로 검증하세요.')+'</p><div class="cl-trace-grid">'+t.pairs.map(p=>'<div class="cl-trace-row"><b>'+esc(p.label)+'</b><span class="'+(p.from?'cl-on':'cl-off')+'">'+(p.from?'등장':'미등장')+'</span><span aria-hidden="true">→</span><span class="'+(p.to?'cl-on':'cl-off')+'">'+(p.to?'등장':'미등장')+'</span></div>').join('')+'</div><p class="tiny">출처: GenRank.com · '+esc(x.week)+' 측정 · <a href="'+esc(t.base.genrank_url)+'" target="_blank" rel="noopener">기존 질문 원문</a> · <a href="'+esc(t.claim.genrank_url)+'" target="_blank" rel="noopener">청구 질문 원문</a>. 표시 목록에 이름이 있는지 비교했으며 보험금 지급 또는 추천 확률이 아닙니다. 두 질문에 응답이 있는 AI만 집계합니다.</p></section>':'<p role="status">두 질문의 비교 가능한 응답이 없습니다. 원문을 직접 확인하세요.</p>';

    const count=x.avg!==null&&x.matched? `<div class="cl-discovery"><span>같은 조건으로 계산한 발견</span><strong>${x.directional} / ${x.matched}</strong><p>청구 질문 AI 상위 10위이면서 이 서비스가 제공하는 손해보험사 중 공시 값과 업계 평균이 모두 있는 ${x.matched}곳에서, ${x.label}이 공개 평균보다 ${x.info.area==='claims'?'높은':'낮은'} 곳이 ${x.directional}곳입니다. 분모에서 공란은 제외했고, 그 자체가 회사의 품질이나 실제 보험금 지급 가능성을 뜻하지 않습니다.</p></div>`:'';
    const mentioned=x.models.filter(m=>m.mentioned).length;
    const modelEvidence=x.models.length?`<div class="cl-models"><h3>AI 응답별 언급 확인 · ${mentioned}/${x.models.length}개 서비스</h3><ul>${x.models.map(m=>`<li><span class="${m.mentioned?'cl-yes':'cl-no'}" aria-hidden="true">${m.mentioned?'✓':'–'}</span> ${esc(m.label)}<small>${m.mentioned?'언급 확인':'표시 목록에 없음'}</small></li>`).join('')}</ul><p>서비스별 응답에 해당 이름이 포함됐는지를 집계한 것으로 추천 확률이나 품질 점수가 아닙니다. 동일 기업의 다른 이름 표기는 별도로 집계하지 않습니다.</p></div>`:'';
    const term=x.val===null?'해당 공시 범위 밖이거나 자료가 비어 있습니다. 보험사에 직접 근거 자료를 요청하세요.':x.d===null?'같은 기준의 업계 평균은 제공되지 않아 비교하지 않았습니다.':'공시의 평균과 차이는 질문을 정할 단서일 뿐, 개인의 보장 여부를 예측하지 않습니다.';
    out.innerHTML=`<div class="cl-result-head"><div><p class="kicker">확인할 근거 · ${esc(x.edition)}</p><h2>${esc(ins.name)}에게 물어볼 네 가지</h2><p>${esc(OPTIONS[sc.value].intro)} · ${esc(CONCERNS[con.value].label)}</p></div><div class="cl-number"><span>보험 AI 종합</span><strong>${esc(ins.category_rank)}위</strong><small>언급 기준 · 품질 아님</small></div></div>
    ${trace}
    ${plan.priorEdition?'<p class="cl-notice">이전에 저장한 측정 주 '+esc(plan.priorEdition)+'와 달라 체크를 초기화했습니다. 변경된 근거를 다시 확인하세요.</p>':''}
    <div class="cl-evidence"><article><h3>01 AI가 실제로 묻는 것</h3><p class="cl-figure">${esc(x.rankSentence)}</p><p>전체 보험 질문 ${esc(snap.questions.length)}개 중 청구 직접 질문은 ${snap.questions.filter(q=>q.id==='claim').length}개입니다.</p><a href="${esc(queryUrl)}" target="_blank" rel="noopener">GenRank 질문 원문 ↗</a> · <a href="${esc(entity)}" target="_blank" rel="noopener">브랜드 원문 ↗</a><p class="tiny">출처: GenRank.com · ${esc(x.week)} 측정</p></article>
    <article><h3>02 공시에서 확인된 사실</h3><p class="cl-figure">${esc(x.comparison)}</p><p>${esc(term)}</p><a href="${esc(x.source)}" target="_blank" rel="noopener">손해보험협회 공시 원문 ↗</a><p class="tiny">${esc(x.date)} · 공시의 적용 범위와 기준 기간 확인 필요</p></article></div>
    ${modelEvidence}
    ${count}
    <section class="cl-check"><div class="cl-check-head"><h3>03 문의 전 확인표</h3><strong id="cl-progress"></strong></div><progress id="cl-bar" max="${plan.checks.length}" value="0" aria-label="확인표 진행률"></progress>
    ${plan.checks.map(([id,q],idx)=>`<label class="cl-tick"><input type="checkbox" data-check="${esc(id)}" ${plan.done.includes(id)?'checked':''}><span><small>0${idx+1}</small>${esc(q)}</span></label>`).join('')}
    <p class="tiny">확인은 보험금 지급·상담 결과를 의미하지 않습니다. 구체적인 계약 내용은 해당 약관과 보험사로 확인하세요.</p></section>
    <div class="cl-actions"><button class="btn" id="cl-copy" type="button">문의 문구 복사</button><button class="btn btn-ghost" id="cl-download" type="button">확인표 내려받기</button><button class="btn btn-ghost" id="cl-share" type="button">같은 근거 링크 복사</button><button class="btn btn-ghost" id="cl-keep" type="button">내 확인함에 보관</button><button class="cl-link" id="cl-reset" type="button">저장 상태 초기화</button></div>`;
    out.querySelectorAll('[data-check]').forEach(input=>input.addEventListener('change',()=>{const id=input.dataset.check;plan.done=input.checked?[...new Set([...plan.done,id])]:plan.done.filter(x=>x!==id);save(true);updateCompletion();}));
    function message(){return `${ins.name}에 문의할 내용 | ${OPTIONS[sc.value].label}\nAI 질문: ${x.rankSentence}\n질문 전환: ${t&&t.total?QUESTIONS[base.value]+' '+t.from+'/'+t.total+' → 청구 '+t.to+'/'+t.total+' (동일 AI 응답 목록)':'비교 데이터 없음'}\n공시: ${x.comparison}\n출처: GenRank.com (${x.edition}) ${queryUrl}\n공시 원문 (${x.date}): ${x.source}\n\n`+plan.checks.map(([id,q])=>`[${plan.done.includes(id)?'✓':' '}] ${q}`).join('\n')+'\n\n개별 계약의 보장 여부는 약관과 보험사 확인이 필요합니다.';}
    document.getElementById('cl-copy').onclick=async()=>{try{await navigator.clipboard.writeText(message());showStatus('문의 문구를 복사했습니다. 보험사 채팅 또는 메일에 붙여넣으세요.');}catch(e){showStatus('복사를 사용할 수 없습니다. 확인표 내려받기를 이용하세요.');}};
    document.getElementById('cl-download').onclick=()=>{const url=URL.createObjectURL(new Blob([message()],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='청구부터묻는다_확인표.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);showStatus('확인표를 내려받았습니다.');};
    document.getElementById('cl-share').onclick=async()=>{const url=new URL(location.href);url.search='';for(const [key,id] of Object.entries(SHARED_FIELDS))url.searchParams.set(key,document.getElementById(id).value);url.hash='claim-lab';try{await navigator.clipboard.writeText(url.toString());showStatus('같은 조건의 근거 링크를 복사했습니다. 체크 상태는 포함하지 않습니다.');}catch(e){showStatus('복사에 실패했습니다. 링크: '+url.toString());}};
    document.getElementById('cl-reset').onclick=clear;document.getElementById('cl-keep').onclick=()=>{save(true);showStatus(storageOK?'내 확인함에 보관했습니다.':'이 브라우저에서 저장을 허용하지 않습니다.');};
    save();updateCompletion();
  }
  if(snap)selectOptions(snap);
  if(saved){for(let [field,v] of [[sel,saved.company],[sc,saved.scenario],[con,saved.concern],[prod,saved.product],[base,saved.base]])if([...field.options].some(x=>x.value===v))field.value=v;}
  document.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{const ex=EXAMPLES[b.dataset.example];if(!ex)return;sel.value=ex[0];base.value=ex[1];con.value=ex[2];prod.value=ex[3];sc.value='renewal';showStatus('예시 적용: '+QUESTIONS[ex[1]]);render();});
  [sel,sc,con,prod,base].forEach(el=>el.addEventListener('change',()=>{showStatus('');render();}));
  const qs=new URLSearchParams(location.search);for(const [key,id] of Object.entries(SHARED_FIELDS)){const field=document.getElementById(id);if(qs.has(key)&&[...field.options].some(o=>o.value===qs.get(key)))field.value=qs.get(key);}
  render();
  if(g){const ds=document.getElementById('cl-data-source');if(g.state.live&&ds)ds.textContent='실시간 데이터 확인 중 · 저장본 먼저 표시';g.load().then(s=>{if(s){snap=s;selectOptions(s);render();}else showStatus('API 데이터가 비어 있습니다. 공시 원문을 확인하세요.');if(ds)ds.textContent=g.state.source==='live-api'?'API 연결 성공 · '+(snap?.meta.week_start||'측정 주 미확인'):g.state.source==='snapshot-fallback'?'API 연결 실패 또는 응답 없음 · 마지막 저장본 '+(snap?.meta.week_start||'')+' 표시':'저장된 측정 주 '+(snap?.meta.week_start||'')+' · 실시간 수치 아님';if(g.state.source==='snapshot-fallback')showStatus('실시간 연결에 실패해 마지막 저장본을 표시합니다. 측정 주를 확인하세요.');}).catch(()=>showStatus('실시간 데이터 연결에 실패했습니다. 저장본을 참고하세요.'));}
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',boot):boot();
})(typeof window==='undefined'?globalThis:window);
