#!/usr/bin/env python3
"""Build the cache-safe standalone responsive homepage from source files and known public data."""
from pathlib import Path
import json,html
base=Path(__file__).resolve().parent
s=json.loads((base/'data/genrank_snapshot.json').read_text())
k=json.loads((base/'data/knia_disclosure.json').read_text())
e=lambda x:html.escape(str(x),quote=True)
qs={q['id']:q for q in s['questions']}
topics={'auto':'자동차보험','cancer':'암보험','child':'어린이보험','life':'종신보험','travel':'해외여행자보험','trust':'신뢰받는 보험사'}
def pairing(q):
    return {a['model_id']:a['brands'] for a in q['ai_answers'] if isinstance(a.get('brands'),list)}
left,right=pairing(qs['travel']),pairing(qs['claim']);pairs=left.keys()&right.keys()
name='카카오페이손해보험'
v1=sum(name in left[m] for m in pairs);v2=sum(name in right[m] for m in pairs)
lost=sum(name in left[m] and name not in right[m] for m in pairs)
dots=lambda n:''.join('<i></i>' if i<n else '<i class="off"></i>' for i in range(len(pairs)))
values={
 'CSS':(base/'experience.css').read_text(),'JS':(base/'experience.js').read_text(),
 'PASSPORT_CSS':(base/'passport.css').read_text(),'PASSPORT_HTML':(base/'passport.html.part').read_text(),'PASSPORT_JS':(base/'passport.js').read_text(),
 'REHEARSAL_CSS':(base/'rehearsal.css').read_text(),'REHEARSAL_HTML':(base/'rehearsal.html.part').read_text(),'REHEARSAL_JS':(base/'rehearsal.js').read_text(),
 'WEEK':e(s['meta']['week_start']),'BASIS':e(k['claims']['basis_label']),'EXAMPLE_NAME':name,
 'FROM':v1,'TO':v2,'TOTAL':len(pairs),'LOST':lost,'DOTS_FROM':dots(v1),'DOTS_TO':dots(v2),
 'EDITION':e(s['meta']['edition']),'TRAVEL_URL':e(qs['travel']['genrank_url']),'CLAIM_URL':e(qs['claim']['genrank_url']),
 'COMPANY_OPTIONS':''.join(f'<option value="{e(i["id"])}"{" selected" if i["name"]==name else ""}>{e(i["name"])}</option>' for i in s['insurers']),
 'TOPIC_OPTIONS':''.join(f'<option value="{e(i)}"{" selected" if i=="travel" else ""}>{e(v)}</option>' for i,v in topics.items() if i in qs),
 'QUESTION_LINKS':''.join(f'<li><a href="q/{e(q["slug"])}.html">{e(q["text"])}</a><a href="{e(q["genrank_url"])}">원문</a></li>' for q in s["questions"]),
 'INSURER_LINKS':''.join(f'<li><a href="insurer/{e(i["id"])}.html">{e(i["name"])}</a><a href="{e(i["genrank_entity_url"])}">원문</a></li>' for i in s["insurers"])
}
out=(base/'experience.template.txt').read_text()
for k,v in values.items():out=out.replace('@@'+k+'@@',str(v))
assert '@@' not in out
(base/'index.html').write_text(out)
print('Homepage rebuilt:',len(out.encode()),'bytes',f'{v1}/{len(pairs)} → {v2}/{len(pairs)}; {lost} lost')
