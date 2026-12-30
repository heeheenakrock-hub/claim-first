/* CLAIM FIRST / 여행보험 청구 리허설. No health, identity, date or policy numbers. */
(function(root){
'use strict';
const INCIDENTS={
 hospital:{title:'해외에서 병원에 가게 됐다',sub:'진료비 · 치료 기록',steps:[
 ['진료비 보장 조건','내가 고려하는 상품의 해외 의료비 보장 여부, 보장 한도와 제외 조건은 무엇인가요?','가입할 상품의 보장표와 약관에서 확인해요.'],
 ['현지에서 남겨야 할 기록','해외에서 진료를 받으면 어떤 진료기록·영수증·번역 서류가 필요한가요?','서류를 나중에 다시 구하기 어려울 수 있어요.'],
 ['도움을 요청할 방법','여행 중 보험사에 어떻게 연락하고, 사전 연락이나 신고가 필요한 상황이 있나요?','공식 상담 채널과 긴급 연락처를 따로 보관하세요.']]},
 luggage:{title:'공항에 도착했는데 짐이 없다',sub:'수하물 · 분실 접수',steps:[
 ['수하물 관련 보장','수하물 분실 또는 지연에 대한 보장 항목과 지급 조건이 있나요?','분실과 지연은 서로 다른 조건일 수 있어요.'],
 ['항공사 기록','어떤 항공사 확인서, 분실 신고서, 영수증을 받아야 하나요?','상품에 따라 필요한 증빙이 다릅니다.'],
 ['다른 보상과 청구 절차','항공사 보상과 보험 청구가 겹치는 경우 어떤 자료와 절차가 필요한가요?','중복 보상 여부를 가정하지 말고 약관으로 확인하세요.']]},
 delay:{title:'항공편이 취소되거나 늦어졌다',sub:'항공편 변경 · 추가 지출',steps:[
 ['보장되는 지연·취소 사유','항공편 지연이나 취소 중 어떤 사유와 시간 요건이 보장되나요?','지연이라고 모두 보장되는 것은 아닙니다.'],
 ['현장에서 확보할 증빙','항공편 변경 확인서와 추가 지출 영수증 중 어떤 자료가 필요한가요?','항공사 확인서 발급 가능 여부를 먼저 확인하세요.'],
 ['지급 제외와 처리 방식','환불 또는 항공사 지원을 받았을 때 보장 범위와 보험금 신청 방식은 어떻게 되나요?','실제 상품의 지급 제외 조건과 절차를 확인하세요.']]}
};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=d=>String(d??'').toLowerCase().replace(/^www\./,'').replace(/\.$/,'');
const safeURL=d=>typeof d==='string'&&/^https:\/\/(www\.)?genrank\.com\//i.test(d)?d:'#';
function evidence(snapshot,topic='travel',companyName=null){
 const q=snapshot?.questions?.find(x=>x.id===topic),claim=snapshot?.questions?.find(x=>x.id==='claim');
 if(!q||!claim||q.id==='claim'||q.week_start!==claim.week_start)return null;
 const names=new Set(snapshot.insurers?.map(i=>i.name)||[]),other=new Map((claim.ai_answers||[]).filter(a=>a.model_id&&Array.isArray(a.brands)&&Array.isArray(a.citations)).map(a=>[a.model_id,a]));
 const pairs=(q.ai_answers||[]).filter(a=>a.model_id&&Array.isArray(a.brands)&&Array.isArray(a.citations)&&other.has(a.model_id)).map(a=>{
  const b=other.get(a.model_id),brands=[...new Set(a.brands)].filter(x=>names.has(x)),lost=brands.filter(x=>!b.brands.includes(x));
  const left=[...new Set(a.citations.map(norm).filter(Boolean))],right=[...new Set(b.citations.map(norm).filter(Boolean))],shared=left.filter(x=>right.includes(x));
  return {model:a.model_id,label:snapshot.meta?.panel?.find(p=>p.id===a.model_id)?.name||a.model_id,brands,lost,left,right,shared,comparable:left.length>0&&right.length>0,from:companyName?brands.includes(companyName):false,to:companyName?b.brands.includes(companyName):false};
 });
 return {q,claim,pairs,total:pairs.length,mentions:pairs.reduce((n,p)=>n+p.brands.length,0),lost:pairs.reduce((n,p)=>n+p.lost.length,0),
 sourcePairs:pairs.filter(p=>p.comparable).length,zeroSource:pairs.filter(p=>p.comparable&&p.shared.length===0).length,
 companyFrom:pairs.filter(p=>p.from).length,companyLost:pairs.filter(p=>p.from&&!p.to).length};
}
function across(snapshot){const all=(snapshot?.questions||[]).filter(q=>q.id!=='claim').map(q=>evidence(snapshot,q.id)).filter(Boolean);return all.reduce((a,r)=>{for(const k of ['total','mentions','lost','sourcePairs','zeroSource'])a[k]+=r[k];return a;},{total:0,mentions:0,lost:0,sourcePairs:0,zeroSource:0});}
function evidenceQuestion(e,company){
 if(!e)return '현재 공개 답변을 비교할 수 없으니, 공식 약관과 보장·청구 안내 원문 링크를 알려주세요.';
 if(company&&e.companyLost>0)return company+'이 여행보험 추천 응답에는 등장하지만 일부 청구 응답에는 나타나지 않았습니다. 추천 여부와 별개로 이 상품의 청구 안내 공식 페이지와 약관 조항을 알려주세요.';
 if(e.zeroSource>0)return '여행보험 추천과 청구 질문의 공개 답변이 서로 다른 출처를 참고한 경우가 있습니다. 가입할 상품의 청구 증빙과 보장 조건을 확인할 공식 약관·안내 링크를 함께 알려주세요.';
 return '공개 AI 답변만으로 상품을 판단하지 않도록, 가입할 상품의 공식 약관과 청구 안내를 알려주세요.';
}
function plan(incident,answers){const item=INCIDENTS[incident];if(!item)return null;const pending=item.steps.map((step,i)=>({i,label:step[0],question:step[1],detail:step[2],answer:answers?.[i]==='yes'?'yes':'unknown'})).filter(s=>s.answer==='unknown');return {pending,complete:item.steps.length-pending.length,total:item.steps.length};}
function validRecord(record){if(!record||!INCIDENTS[record.incident]||!Array.isArray(record.answers))return null;return {...record,answers:[0,1,2].map(i=>record.answers[i]==='yes'?'yes':'unknown')};}
root.ClaimRehearsal={evidence,across,plan,INCIDENTS,validRecord,evidenceQuestion};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),snap=root.GENRANK_SNAPSHOT;
if(!$('rehearsal'))return;
const STORE='claimfirst-travel-rehearsal-v5';
let rec=validRecord(null),step=0,storage=true,initialCompany='';
try{rec=validRecord(JSON.parse(localStorage.getItem(STORE)||'null'))}catch(e){storage=false}
function persist(){
 try{if(rec)localStorage.setItem(STORE,JSON.stringify(rec));else localStorage.removeItem(STORE);storage=true}catch(e){storage=false}
 $('rehearsal-storage').textContent=storage?'선택과 확인 진행률은 이 기기에만 저장돼요.':'이 브라우저에서 저장할 수 없어요. 문의문을 내려받아 보관하세요.';
}
const status=t=>{$('rehearsal-status').textContent=t};
function selectedCompany(){return (snap?.insurers||[]).find(i=>i.id===rec?.company)}
function trainingEvidence(){
 if(!snap?.insurers?.length){$('lab-data-question').textContent=evidenceQuestion(null,null);return;}
 const c=selectedCompany()||(snap.insurers||[]).find(i=>i.id===initialCompany),e=evidence(snap,'travel',c?.name),a=across(snap);
 if(!e){$('research-detail').textContent='현재 비교 가능한 질문·청구 데이터가 없어요. 원문을 직접 확인할 수 있습니다.';$('lab-data-question').textContent=evidenceQuestion(e,c?.name);return}
 $('lab-data-question').textContent=evidenceQuestion(e,c?.name);
 $('rehearsal-data').textContent=c&&e.companyFrom>0?(e.companyLost===0?c.name+' 관련 여행보험 응답 '+e.companyFrom+'개 모두 대응하는 청구 질문에도 보험사 이름이 나왔어요.':c.name+' 관련 여행보험 응답 '+e.companyFrom+'개 중 '+e.companyLost+'개는 대응하는 청구 질문에 보험사 이름이 없었어요.'):'여행보험 질문의 분석 대상 보험사 등장 '+e.mentions+'건 중 '+e.lost+'건은 같은 AI의 청구 질문에 이름이 없었어요.';
 $('research-detail').innerHTML='<p>여행 질문과 청구 질문을 같은 주·같은 AI별로 짝지으면, 양쪽 모두 인용 도메인이 있는 '+e.sourcePairs+'개 짝 중 <b>'+e.zeroSource+'개는 서로 겹치는 인용 도메인이 없었습니다.</b> 전체 6개 구매·신뢰 질문과 청구 질문의 비교에서는 '+a.sourcePairs+'개 짝 중 '+a.zeroSource+'개가 겹치는 도메인이 없었고, 추적 대상 보험사 이름 등장 '+a.mentions+'건 중 '+a.lost+'건이 청구 질문에서 빠졌습니다.</p><p>이 수치는 실제 상품 보장 유무가 아닌 공개 답변의 출처와 이름 변화예요. 여기서 인용은 공개 목록에 표시된 도메인만 세며, 동일 도메인도 동일 문서라는 뜻은 아닙니다. 한 모델에서 여러 브랜드가 등장하므로 이름 등장 건수는 사람·답변 수와 다릅니다.</p><ul>'+e.pairs.map(p=>'<li><b>'+esc(p.label)+'</b> · 여행 '+p.left.length+'개 / 청구 '+p.right.length+'개 / 공통 '+p.shared.length+'개'+(p.shared.length?' ('+p.shared.map(esc).join(', ')+')':'')+'</li>').join('')+'</ul><p class="lab-source">출처: GenRank.com · '+esc(e.q.week_start)+' · <a href="'+safeURL(e.q.genrank_url)+'">여행보험 질문 원문</a> · <a href="'+safeURL(e.claim.genrank_url)+'">청구 질문 원문</a></p>';
}
function setInitial(){
 $('rehearsal-select').hidden=false;$('rehearsal-card').hidden=true;$('rehearsal-complete').hidden=true;
 $('resume-trial').hidden=!rec;
 $('resume-trial').textContent=rec?'이어서 확인하기 · '+plan(rec.incident,rec.answers).complete+'/3 항목 확인':'';
}
function start(id){rec={incident:id,company:initialCompany||rec?.company||'',answers:['unknown','unknown','unknown']};step=0;persist();showStep();status('첫 번째 확인 질문을 열었어요.');}
function showStep(){
 if(!rec)return setInitial();
 $('rehearsal-select').hidden=true;$('rehearsal-card').hidden=false;$('rehearsal-complete').hidden=true;
 const item=INCIDENTS[rec.incident], s=item.steps[step];
 $('lab-incident').textContent=item.title;
 $('lab-progress').textContent=(step+1)+' / 3';
 $('lab-bar').value=step+1;$('lab-label').textContent=s[0];$('lab-question').textContent=s[1];$('lab-help').textContent=s[2];$('lab-back').disabled=step===0;
 $('lab-company').value=rec.company||'';
 trainingEvidence();
 $('lab-question').focus({preventScroll:true});
}
function answer(v){rec.answers[step]=v;persist();if(step<2){step++;showStep();status((step+1)+'번째 확인 질문이에요.');}else{showComplete();status('세 질문을 검토했어요. 남은 확인 항목을 살펴보세요.');}}
function showComplete(){
 const p=plan(rec.incident,rec.answers);
 $('rehearsal-select').hidden=true;$('rehearsal-card').hidden=true;$('rehearsal-complete').hidden=false;
 $('lab-outcome').textContent=p.pending.length?p.pending.length+'개, 출국 전 직접 물어보세요.':'세 항목을 모두 확인했어요.';
 $('lab-suboutcome').textContent=p.pending.length?'지금 답을 모르는 항목만 모았어요. 가입 여부 판단은 약관과 보험사의 답변을 확인한 후에 하세요.':'직접 확인했다는 기록일 뿐 보장 또는 지급이 확정된 것은 아니에요. 약관에서 확인한 내용에 따라 결정하세요.';
 $('lab-done').textContent=p.complete+'/3 직접 확인';
 $('lab-pending').innerHTML=p.pending.length?p.pending.map(s=>'<li><label><input type="checkbox" data-complete="'+s.i+'"><span><b>'+esc(s.label)+'</b><small>'+esc(s.question)+'</small></span></label></li>').join(''):'<li class="all-done">직접 확인하지 못한 질문이 없어요.</li>';
 $('lab-pending').querySelectorAll('[data-complete]').forEach(i=>i.onchange=()=>{if(i.checked){rec.answers[Number(i.dataset.complete)]='yes';persist();showComplete();status('답변 확인 상태를 저장했어요.');}});
 $('lab-company').value=rec.company||'';trainingEvidence();$('lab-outcome').focus({preventScroll:true});
}
function requestText(){
 if(!rec)return '';
 const p=plan(rec.incident,rec.answers),c=selectedCompany(),e=evidence(snap,'travel',c?.name);
 return ['여행보험 가입 전 확인 질문',INCIDENTS[rec.incident].title,(c?.name||'보험사 미선택')+' 담당자님께','출국 전에 고려 중인 상품의 약관 기준으로 아래 사항을 확인하고 싶습니다.',...(p.pending.length?p.pending.map((s,i)=>(i+1)+'. '+s.question):['현재 미확인 질문이 없습니다.']), '', '추가 확인: '+evidenceQuestion(e,c?.name),'답변 가능한 공식 채널 또는 관련 약관 조항을 알려주세요.', ...(e?['','참고: GenRank.com '+e.q.week_start+' 질문 원문','여행: '+e.q.genrank_url,'청구: '+e.claim.genrank_url]:[])].join('\n');
}
async function copy(){try{await navigator.clipboard.writeText(requestText());status('미확인 질문을 복사했어요. 공식 상담 채널에서 확인해 주세요.')}catch(e){status('복사 권한이 없어 문의문 내려받기를 이용해 주세요.');}}
function download(){const u=URL.createObjectURL(new Blob([requestText()],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='여행보험_출국전_확인질문.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);status('다운로드를 요청했어요. 브라우저 다운로드 목록에서 파일을 확인해 주세요.');}
function init(){
 const choice=$('lab-company');
 if(!snap?.insurers?.length){$('lab-data-state').textContent='측정 자료를 열 수 없음 · 리허설은 계속 이용 가능합니다.'}
 else{const travel=snap.questions.find(q=>q.id==='travel');const travelNames=new Set((travel?.ai_answers||[]).flatMap(a=>a.brands||[]));choice.innerHTML='<option value="">보험사 아직 미정 (선택하지 않아도 돼요)</option>'+snap.insurers.filter(i=>travelNames.has(i.name)).map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+'</option>').join('');$('lab-data-state').textContent='저장된 GenRank.com '+snap.meta.week_start+' 측정 자료 · 최신 자료 확인은 원문';}
 if(rec?.company&&!Array.from(choice.options).some(o=>o.value===rec.company))rec.company='';
 if(rec)persist();
 document.querySelectorAll('[data-incident]').forEach(b=>b.onclick=()=>start(b.dataset.incident));
 $('resume-trial').onclick=()=>{showComplete();status('저장한 확인 상태를 불러왔어요.');};$('lab-restart').onclick=()=>setInitial();$('lab-reset').onclick=()=>{rec=null;step=0;persist();setInitial();status('저장한 리허설을 지웠어요.');};
 $('lab-back').onclick=()=>{if(step>0){step--;showStep();}};
 $('lab-yes').onclick=()=>answer('yes');$('lab-no').onclick=()=>answer('unknown');
 $('lab-edit').onclick=()=>{step=0;showStep();};$('lab-new').onclick=setInitial;$('lab-copy').onclick=copy;$('lab-download').onclick=download;
 choice.onchange=()=>{initialCompany=choice.value;if(rec){rec.company=choice.value;persist();}trainingEvidence();};
 if(rec){initialCompany=rec.company||'';choice.value=initialCompany;}setInitial();persist();trainingEvidence();
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})(typeof window==='undefined'?globalThis:window);
