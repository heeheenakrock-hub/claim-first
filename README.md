# 청구부터 묻는다 v6 · 출국 전 근거 확인 카드

**[실행](https://heeheenakrock-hub.github.io/claim-first/index.html#passport) · [모바일 실행](https://heeheenakrock-hub.github.io/claim-first/mobile-preview.html)**

## 무엇이 새로 달라졌나요?
동일한 AI 모델의 추천과 청구 질문을 짝지어 비교하고, **해당 회사의 공식 도메인이 공개 인용 목록에 있는지** 추가 대조합니다. 실제 보험사의 상품·청구 안내를 연결해 이용자가 계약에 관해 직접 확인할 질문을 만듭니다. 공시 범위도 구분합니다. 이름이나 의료정보를 입력하지 않습니다.

- 카카오페이손해보험: 여행 추천 등장 6/6 → 같은 응답의 청구 질문 등장 1/6 → 여행 추천에 공식 회사 도메인 표시 2/6. 이름 등장과 공식 도메인을 인용하는 것은 별개입니다.
- DB손해보험: 여행 추천 등장 2/6 → 해당 응답 중 청구 질문 등장 1/2 → 해당 여행 응답에 회사 공식 도메인 표시 0/2.
- 삼성화재의 지수형 항공 지연 조건 2시간 안내와 DB손해보험의 4시간 등 요건은 **서로 다른 특약 및 조건**입니다. 시간만으로 우열 판단할 수 없다는 실제 사례를 연결합니다.
- 6개 보험사 × 3가지 사건(항공편 지연, 수하물, 현지 진료) = 18개 조합. 4개 보험사는 공식 상품 또는 청구 안내를 검증해 연결했으며, 나머지는 미확인으로 표시합니다.
- 클릭형 증거 카드 → AI별 인용 도메인 → 공식 안내 → 질문 다운로드 → 1분 리허설로 연결. 공식 도메인 표시 여부는 특정 문장·문서 및 계약 적용 여부의 증거가 아닙니다.

**실제 출처:** GenRank.com 공개 API 저장본(측정 2026-12-20, 실제 호출 2026-12-26) 및 질문별 원문. 보험사 공식 안내 2026-12-30 확인: [삼성화재](https://direct.samsungfire.com/mall/PP030701_001.html?ver=494), [DB손해보험](https://www.directdb.co.kr/gnrl/prd/trvl/ovse/custInfoView.do?pdcDvcd=g_ov_trvl&searchPdcCd=10543&searchPdcTrtHistCd=00), [KB손해보험 청구 안내](https://www.kbinsure.co.kr/CG205020007.ec), [카카오페이손해보험](https://kakaopayinscorp.co.kr/products/FAA001), [손해보험협회 공시](https://consumer.knia.or.kr/m/disclosure/item/07.do). 회사 단위 공시를 여행상품 단위 수치로 해석하지 않습니다. 실시간 API 호출을 주장하지 않고 데이터 파일 재요청, 로딩·느림·실패·빈 데이터 및 저장본 대체 상태를 표시합니다.

## 직접 실행한 모바일 좁은 화면 증빙
390×844px iframe, 실제 브라우저 렌더링·가로 넘침 없음(콘텐츠 375px / 스크롤 폭 375px). 실기기 자체는 아님. 회사/사고/AI 모델 전환, 원문 연동, 데이터 재시도, 수하물 리허설 3개 질문 → 미확인 2개 결과까지 검증했습니다.

![390px 브라우저 근거 카드](mobile-evidence.jpg)
![390px 브라우저 리허설 결과](mobile-rehearsal.jpg)

## 재현
```
python build_experience.py
node test_passport.js
node test_rehearsal.js
node test_experience.js
python scripts/verify.py
```
18개 조합 및 공식 도메인 정확 일치, 동일 주 조건·빈 데이터 테스트, 기존 800개 정적 검사 통과. 실제 네트워크 오류는 별도 분기 처리, 저장본 재로드 버튼으로 화면상 성공 검증.

---

# 청구부터 묻는다 v5 · 출국 전 청구 리허설 (CLAIM FIRST)
> **[실제 서비스 열기](https://heeheenakrock-hub.github.io/claim-first/index.html#rehearsal)** · **[390×844 반응형 실행 화면](https://heeheenakrock-hub.github.io/claim-first/mobile-preview.html)**

## 사용자의 순간: 내일 해외로 출국인데 여행보험은 아직 안 고른 사람
출국 전에 사고가 생겼다고 가정해 보는 1분 리허설. 검색 결과 대시보드부터 읽을 필요 없습니다. 첫 화면의 세 사건(해외 병원·수하물·항공편 지연) 중 하나를 누르면 바로 질문이 나옵니다. 세 가지 약관 및 증빙 질문을 확인했는지 표시하면 **미확인 질문만** 추려 보험사 문의문으로 바꿉니다. 실제 보험사를 선택하면 GenRank 공개 AI 자료의 구매·청구 문맥 단절을 증거 기반 추가 질문으로 연결합니다. 화면에서 확인 상태를 변경하면 저장돼 다음 날 출발 전 다시 열어 이어 확인할 수 있습니다. 이름, 계약번호, 의료기록을 받거나 실제 사고를 예측하는 서비스가 아닙니다.

## 실제 API 기반으로 발견한 근거 단절
2026-52 (2026-12-20) 공개 측정 저장 자료에서 동일 주·동일 모델 ID 기준 비교. 6개 구매·신뢰 질문 × 동일 AI 6개, 총 36개 짝:

- **26/36** 짝에서 두 질문의 공개 인용 도메인 목록이 하나도 겹치지 않음. 여행 질문에 한정하면 **4/6** 짝.
- 추적 대상 10개 보험사·브랜드 이름이 구매·신뢰 질문에 등장한 **118건 중 47건**은 같은 AI의 청구 질문의 표시 목록에 존재하지 않음. 여행보험 질문에 한정하면 **13건 중 8건**. 카카오페이손해보험은 여행보험에 등장했던 6개 응답 중 청구 질문에 없는 응답 5개.
- 이 결과는 답변별 브랜드 등장 건수와 공개 인용 도메인의 교집합이며, 추천·보장·신뢰도·품질의 점수나 인과관계가 아닙니다. 한 답변에 복수 브랜드가 등장합니다. 도메인의 공통 여부는 개별 문서의 동일성을 보장하지 않습니다. 같은 주의 자료가 없으면 짝 비교는 수행하지 않습니다.
- 근거 단절이 확인되면 사용자가 만든 문의문에 공식 상품 약관과 청구 안내를 요청하는 질문을 추가합니다. 별도로 특정 브랜드가 빠진 경우 정확한 회사명과 맥락을 표시합니다.

## 실행과 직접 체험 (정적 사이트, API 키 불필요)

    python build_experience.py
    python -m http.server 8080
    # 브라우저 http://localhost:8080/index.html
    node test_rehearsal.js
    node test_experience.js
    python scripts/verify.py

1. 첫 화면에서 '해외에서 병원에 가게 됐다' 선택 → 첫 질문 즉시 표시.
2. '아직 모르겠어요', '약관·공식 답변으로 확인했어요', '아직 모르겠어요' 선택 → 미확인 2개와 문의문 생성.
3. 보험사 선택 시 데이터 근거와 추가 문구 변경.
4. 문의문 복사 또는 다운로드. 미확인 항목을 체크하면 완료 개수가 바뀜. 새로고침 후 '이어서 확인하기'로 복원.
5. [좁은 뷰포트에서 현재 앱을 직접 조작](https://heeheenakrock-hub.github.io/claim-first/mobile-preview.html). 기기를 모사하는 iframe이며 실기기 검증을 주장하지 않음.
기존 보험사 10개·질문 7개·장기/자동차 공시 비교와 복수 노트 기능도 유지.

## 테스트와 데이터 경로
- node test_rehearsal.js: 24개 리허설 응답 조합, 36개의 모델/질문 짝, 118건/47건 및 26/36, 회사별 근거·데이터 미존재·출처 미존재 처리.
- node test_experience.js: 60개 모델 일치 전환, 540개 공시 조합, 1,620개 상황별 계획.
- python scripts/verify.py: 전체 HTML 메타데이터·정적 링크·데이터 일치 800개 검증.
- API 응답을 저장한 data/genrank_snapshot.json과 JS 동등본, 손해보험협회 공개 공시 data/knia_disclosure.json이 핵심 결과를 만듭니다. 측정 주, 질문 원문, 개별 보험사 원문 및 공시 기준을 서비스에 표시합니다. 실행 시 API 키는 프런트엔드에 존재하지 않으며 원문 바로가기를 제공합니다.

---

# 청구부터 묻는다 / CLAIM FIRST

> AI가 고른 보험사, 청구는 잘해 줬을까?

| | |
|---|---|
| 라이브 데모 | <https://heeheenakrock-hub.github.io/claim-first/> |
| 소스 저장소 | <https://github.com/heeheenakrock-hub/claim-first> |
| 출품 | GenRank.com 개발·영상 공모전 2027 · 개발 트랙 · **참가 번호 0765** |
| 라이브 데이터 기준일 | **2026-12-26 (KST)** GenRank.com API v2 라이브 호출로 갱신 · 에디션 **2026-52** (2026-12-20 측정) · 방법론 **v7.2** |
| 공시 데이터 기준일 | 2026-12-25 (KST) 손해보험협회 소비자포털 공개 공시 열람 |

GenRank.com이 AI 6곳에 물어 매주 매기는 **보험 카테고리 추천 순위**를, 손해보험협회가 공개한
**보험금 부지급률·청구 후 해지비율·민원건수·지급기간**과 나란히 놓고 되묻는 웹앱입니다.
순위를 다시 보여 주는 대시보드가 아니라, "AI 1위"와 "공시 수치"를 같은 자리에 놓고 차이와 한계를 함께 보여 줍니다.

- 모든 화면 하단에 **`출처: GenRank.com`** 표기
- AI 추천 순위는 품질·판매 순위가 아니며, 이 서비스는 어떤 보험사도 추천하거나 순위를 매기지 않습니다.
- 정적 사이트(HTML·CSS·JS·JSON)만으로 동작합니다. API 키는 저장소·화면 어디에도 들어 있지 않습니다.

---

## v4 — 고객 중심 확인 노트 (2026-12-29)

심사평의 낮은 항목(독창성, 사용자와 문제, 디자인, 데이터의 새 쓰임, 안정성)을 기준으로 다섯 번의 개선·검토를 수행했습니다. 순위 해석을 먼저 요구하지 않는 고객 흐름으로 바꿨습니다.

| 개선 | 고객이 직접 하는 행동 | 구현 근거 |
|---|---|---|
| 1. 상황 중심 UX | 가입/갱신, 청구, 지연·거절 중 고르고 회사와 질문만 선택 | 단계형 입력과 원클릭 상황 예시 3개 |
| 2. 데이터 기반 질문 전환 실험 | 같은 AI의 가입 질문 vs 청구 질문에서 이름의 등장 여부를 비교 | 동일 주·모델 ID로 짝짓기, 6→1 실제 예시, 다른 질문의 전환도 펼쳐 확인 |
| 3. 소비자 보호와 행동 중심 | 공시 범위를 직접 고르고, 약관·문의 절차를 체크 | 누락 공시 안내, 상품 전용 수치로 오인 방지, 상황별 문의 노트와 원문 |
| 4. 디자인 및 모바일 | 큰 숫자로 변화 확인, 터치 가능한 버튼, 진행 표시 | 밝은 종이·짙은 녹색 대비, 600px 이하 1열, 350px부터 추가 최적화, 접근성 레이블·포커스·모션 설정 |
| 5. 재방문과 신뢰 | 확인함에 여러 노트를 저장·재열기·복사·다운로드·인쇄 | 날짜별 측정 자료, 새 주의 체크 초기화 안내, 로컬 저장만 사용, API 실패 시 저장본 표시 |

**사용자의 실제 첫 행동:** 홈페이지 → ‘여행 가기 전’ 예시 → 6/6에서 1/6으로 바뀐 응답을 각 AI별로 확인 → 공시 범위를 확인 → 약관/서류/문의 체크 → 확인함에 저장. 동일 모델 6개에서 5개는 여행보험 질문의 표시 목록에 등장했으나 청구 질문에는 이름이 없습니다. 이 차이는 보험금 지급 가능성이나 품질 평가가 아닙니다. [여행 질문 원문](https://www.genrank.com/ko-kr/q/financial-insurance-best-general-5) · [청구 질문 원문](https://www.genrank.com/ko-kr/q/financial-insurance-best-general-3)

**재현 가능한 실행 및 테스트**
- 새 홈은 `experience.template.txt`, `experience.css`, `experience.js`, `build_experience.py`로 구성되어 `index.html`로 빌드합니다. 홈의 CSS/JS는 HTML에 포함해 구버전 캐시와 새 문서가 섞이지 않도록 했습니다. 원래 상세 질문/보험사 분석 페이지도 유지했습니다.
- `python3 build_experience.py` — 새 메인 홈 빌드.
- `node test_experience.js` — 60개 AI 질문 전환, 540개 공시 범위/관심 항목 조합, 1,620개 상황별 확인표를 검증.
- `python3 scripts/verify.py` — 기존 21개 페이지의 링크·출처·메타·보안 검사.
- `python3 test_experience_ui.py` — Playwright와 Chromium이 설치된 환경에서 모바일 320/390px, 태블릿 768px, 데스크톱 1440px E2E 조작 확인. (로컬 브라우저가 없는 환경이면 코드 검증과 실제 배포 브라우저 검증을 구분해야 합니다.)
- 원래 상세 페이지를 다시 생성하거나 API 스냅샷을 갱신할 때: 기존 `scripts/build.py` 실행 후 반드시 `python3 build_experience.py`로 새 홈을 재생성하세요.

**API 경로**: https://www.genrank.com/api/v2 기준 `/runs`, `/categories/services-financial-insurance/questions`, `/questions/results`, `/questions/{slug}/history`, `/categories/services-financial-insurance/rankings`, `/categories/services-financial-insurance/history`, `/entities/search`, `/entities/{id}/overview`. API 키는 서버 환경변수 외 화면·저장소에 포함하지 않습니다.

## v3 — 질문 전환 실험 (2026-12-29)

이전 버전은 두 종류의 순위를 비교하는 데서 출발했습니다. 이번에는 **같은 AI의 같은 측정 주에 질문만 바꾸었을 때 어떤 보험사 이름이 사라지거나 생기는지** 직접 재현하는 도구로 바꿨습니다. 사용자 입력: 회사 / 기존 질문 / 청구 상황 / 관심 지표 / 공시 구분. AI의 새 답변을 생성하거나 임의로 보완하지 않습니다.

- 실제 검증 사례: 2026-52 여행자보험 추천 질문에서 카카오페이손해보험은 동일 AI 6개 모두에 등장, 청구 질문에서 1개 등장. 5개는 등장→미등장. [여행 원문](https://www.genrank.com/ko-kr/q/financial-insurance-best-general-5) · [청구 원문](https://www.genrank.com/ko-kr/q/financial-insurance-best-general-3)
- 같은 모델 ID가 있는 공개 목록만 짝지어 계산. 10개 브랜드 × 6개 기준 질문 = 60가지 전환 조합 검증. 이는 품질·가입 적합성·보험금 지급 확률 의미가 아닙니다.
- 한 번 눌러 여행/어린이/자동차 예시 → AI별 등장/미등장 원문 → 선택 공시 → 상황별 질문과 체크리스트 → 복사·다운로드·공유·확인함 보관. 확인함에 여러 건을 보관하고 재방문 시 다시 열어 체크. 다른 측정 주에는 체크 초기화 안내.
- 개인정보를 받거나 외부 전송하지 않습니다. 저장된 API 스냅샷, API 연결 성공/실패 시 현재 데이터 상태와 측정 주 표시.

**API 경로 (GET, https://www.genrank.com/api/v2):** `/runs`, `/categories/services-financial-insurance/questions`, `/questions/results`, `/questions/{slug}/history`, `/categories/services-financial-insurance/rankings`, `/categories/services-financial-insurance/history`, `/entities/search`, `/entities/{id}/overview`. 구현: `scripts/fetch_genrank.py`.

## v2 — 청구 전 90초 증거 확인표 (2026-12-28)

갱신·가입 직전, 청구 직전, 지연·거절 통지를 받은 소비자가 첫 화면에서 회사·공시 구분·걱정 항목을 고르면 AI의 실제 청구 질문 결과와 공시 수치, 기준일 및 원문 링크를 대조합니다. 문의 시 필요한 네 가지 확인 항목을 만들어 체크하고, 출처를 포함한 문의 문구 복사 또는 텍스트 다운로드를 제공합니다. AI 서비스별 실제 답변 목록의 브랜드 언급 여부를 제시하고, 같은 조건을 여는 링크를 복사할 수 있습니다. 링크에는 사용자가 선택한 공개 회사·상황·관심 지표만 포함되고 체크 상태는 포함하지 않습니다. 선택과 완료 체크는 이 브라우저에만 보관되며 측정 주가 바뀌면 다시 확인합니다(개인정보 입력·전송 없음).

데이터 결합은 AI 청구 질문의 공개 상위 10위에 있으면서 앱에서 제공하는 손해보험사 중 동일 공시 값·평균을 가진 회사들을 분모로 사용합니다. 공시 값이 업계 공개 평균보다 높은 부지급률 또는 낮은 신속지급 비율인 경우의 수를 보여 줍니다. 품질 순위나 개인별 지급 가능성을 추정하지 않으며 누락 데이터는 분모에서 제외합니다. 생명보험 등 자료가 없으면 직접 확인하도록 안내합니다.

재빌드와 검증:

```bash
SITE_URL=https://heeheenakrock-hub.github.io/claim-first python3 scripts/build.py
python3 scripts/verify.py
node scripts/test_claim_lab.js
# 선택: Playwright 및 Chromium 설치 환경에서 실제 조작 E2E 확인
python3 scripts/test_claim_lab.py
```

## 1. 화면 5개

| 화면 | 주소 | 내용 |
|---|---|---|
| 홈 | `/index.html` | 첫 화면 한 줄 · 발견(보험 질문 7개 중 청구 질문은 1개) · 질문 7카드(카드마다 AI 1위와 공시 배지) · 보험사 10곳 · 데이터와 한계 |
| 질문 상세 | `/q/{slug}.html` (7개) | AI 상위 10곳(점수·언급 답변·신뢰구간) → 그 회사들의 공시 수치 표 → **AI 1위 vs 공시 갭**(분포 위 점 + 문장) → AI가 인용한 출처·AI별 답변 → 최근 4주 추이 |
| 보험사 상세 | `/insurer/{id}.html` (10개) | AI 추천 프로필(9주 추이·질문별 순위·AI 서비스별 언급) 옆에 공시 지표(부지급률·해지비율·민원·지급기간)와 분포 위 위치 |
| 2사 대조 | `/compare.html?a=…&b=…` | 두 회사의 "AI가 말한 것 / 공시가 말한 것"을 표로 나란히, 차이(A−B)와 기준·출처 링크 |
| 내 질문 카드 | `/card.html` | 내 걱정을 고르면 "AI 질문 7개 중 직접 묻는 질문이 몇 개인지" + 보험사 공시 + 체크리스트 → PNG 카드 저장·문구 복사 (입력은 localStorage에만) |

질문 페이지 주소는 GenRank.com 실제 질문 슬러그를 그대로 씁니다.

| # | 질문 | 주소 |
|---|---|---|
| 01 | 자동차 보험에 가장 좋은 보험사는? | `/q/insurance-providers-auto-coverage-ko.html` |
| 02 | 암보험 가입하기 좋은 보험사 어디야? | `/q/financial-insurance-best-general.html` |
| 03 | 어린이보험 잘 되어 있는 보험사 추천해 줘 | `/q/financial-insurance-best-general-2.html` |
| 04 | 보험금 청구 빠르고 잘 주는 보험사 어디야? | `/q/financial-insurance-best-general-3.html` |
| 05 | 종신보험 들기 좋은 생명보험사 어디야? | `/q/financial-insurance-best-general-4.html` |
| 06 | 해외여행자보험 잘 되어 있는 보험사 추천해 줘 | `/q/financial-insurance-best-general-5.html` |
| 07 | 가장 신뢰받는 보험사는 어디인가? | `/q/trusted-insurance-companies-ko.html` |

---

## 2. 데이터

### GenRank.com — 에디션 2026-52 · 2026-12-20 측정 · 방법론 v7.2 (API v2 라이브 확인)

`data/genrank_snapshot.json` — **2026-12-26 11:44 (KST) `scripts/fetch_genrank.py` 가 GenRank.com API v2 를
직접 호출해 갱신**(32회 호출, `meta.api_verified=true`). 응답 헤더 `X-RateLimit-Limit: 30`(개발 트랙 키 한도) 확인.

- 카테고리: 보험 (`services-financial-insurance`) · 측정 중 질문 7개 · 브랜드 80곳(상위 50곳 공개)
- 측정 패널: ChatGPT(GPT-6 Luna) 25% · 네이버 AI 브리핑 23% · Claude(Claude Haiku 5.5) 19% · Gemini(Gemini 3.5 Flash-Lite) 16% · 구글 AI 개요 9% · 네이버 AI탭 8%
- 질문별 상위 10곳의 점수·언급 답변(24개 중)·95% 신뢰구간, AI별 답변(모델·가중치·브랜드·인용 도메인), 인용 출처 유형
- 카테고리 순위 50곳(1위 현대해상 317.2 … 10위 카카오페이손해보험 65.5), 최근 9주(2026-44~52) 상위 10곳 추이, 보험사 10곳의 엔티티 ID·9주 추이·질문별 순위
- 청구 질문(AI 1위 KB손보 55.7±7.9)의 최근 4주 추이(2026-49~52)는 API v2 `history` 가 모델별 순위만 주어
  GenRank.com 공개 질문 페이지의 ‘순위 추이’ 표 값으로 채웠습니다(2026-12-26 열람, 스냅샷의 `trend_4w_source`).
- 원문: <https://www.genrank.com/ko-kr/c/services-financial-insurance> · 질문 페이지 `https://www.genrank.com/ko-kr/q/{slug}` · 브랜드 페이지 `https://www.genrank.com/ko-kr/e/{브랜드명}`

### 손해보험협회 소비자포털 공시 (공개 공시, 2026-12-25 직접 열람·대조)

`data/knia_disclosure.json`

| 데이터셋 | 출처 | 기준 기간 |
|---|---|---|
| 보험금 부지급률·청구 후 해지비율 (장기 16곳 / 자동차 11곳) | <https://consumer.knia.or.kr/m/disclosure/item/07.do> | 2026년 상반기 (2026.1.1~6.30) |
| 민원건수 (자체·대외·합계, 유형별 ‘보상(보험금)’) | <https://kpub.knia.or.kr/etcb/CivilCount.knia> → <https://consumer.knia.or.kr/disclosure/item/01.do> | 2026년 3분기 (2026.7.1~9.30), 전분기 2026년 2분기 |
| 보험금 지급기간 (신속지급·추가소요, 장기/자동차) | <https://consumer.knia.or.kr/m/disclosure/item/08.do> | 2026년 상반기 |

- 수집 방법: 브라우저로 공개 페이지 3곳을 열어 표를 읽고 수동 대조. 자동 대량 수집·스크래핑 없음.
- **중립성**: 공시 표에 포함된 16개 손해보험사를 모두 JSON에 수록하되, 화면(질문·보험사·대조·카드)에서는
  상위 10곳만 다룹니다. 화면 HTML에는 특정 회사명이 따로 드러나지 않도록 `scripts/verify.py` 가 검사합니다.
  내부 자료·비공개 수치는 쓰지 않았습니다.
- 비교 한계 각주는 화면 곳곳에 고정 표시: 부지급률은 직전 3개 회계연도 신계약 중 해당 반기에 청구·심사가 완료된 건 기준(건수 기준)이고, 회사마다 상품 구성이 달라 단순 비교로 지급 성향을 판단하기에는 한계가 있습니다. 청구 후 해지 사유는 공시에 없습니다.
- 손해보험협회 공시는 손해보험사만 대상입니다. **생명보험사 3곳(삼성생명·한화생명·교보생명)과 보험 비교 플랫폼(보험다모아)**은 공시 칸을 ‘—’로 두고 그 이유를 적었습니다(생보협회·금감원 자료는 다음 단계).

---

## 3. 실행

표준 라이브러리(Python 3.9+)만으로 동작합니다(Node·npm·외부 패키지 0 — Node가 없는 환경에서도 빌드·실행·검증 가능하도록 Python으로 맞췄습니다).

```bash
cd app
python3 server.py                 # http://127.0.0.1:4173
```

- 저장된 스냅샷 모드: 위 한 줄이면 끝. `/` `/q/<slug>` `/insurer/<id>` `/compare` `/card` (확장자 없는 주소) 지원.
- 정적 호스팅(GitHub Pages·Vercel·Netlify 등)에 이 폴더를 그대로 올려도 동작합니다. 내부 링크는 모두 상대 경로라
  하위 경로 배포(`https://…/claim-first/`)에서도 깨지지 않습니다(`.nojekyll` 포함).
- 재빌드: `SITE_URL=https://heeheenakrock-hub.github.io/claim-first python3 scripts/build.py`
  — `SITE_URL` 을 넣으면 canonical·og:image·sitemap 이 그 주소로 생성됩니다.
- 자체 점검: `python3 scripts/verify.py` → 745개 검사, 문제 0건.
- OG 이미지 생성: `python3 scripts/make_og.py` (Pillow 필요 — 이미 생성된 `assets/og/*.png` 20장이 포함되어 있으므로 보통 다시 만들 필요 없음).

### 라이브 API 연결 — 환경변수 하나

GenRank.com API v2 는 **CORS 헤더가 없어 브라우저에서 직접 부를 수 없습니다.** 키는 항상 서버에만 둡니다.

```bash
export GENRANK_API_KEY=grk_...        # 터미널/배포 환경변수에만. 채팅·파일·저장소에 넣지 않음
python3 scripts/fetch_genrank.py      # 스냅샷 갱신 + 정적 페이지·data/*.js 재빌드
python3 server.py                     # 라이브 모드: /config.js · /api/genrank/snapshot
```

- 페이지는 `config.js` → `data/genrank_snapshot.js` → `data/genrank_adapter.js` 순으로 읽습니다. 서버가 `/config.js` 로 `window.__GENRANK_CONFIG__ = { live: true, endpoint: '/api/genrank/snapshot' }` 를 내려 주면 페이지가 그 엔드포인트에서 갱신된 스냅샷을 읽고, 없으면 저장된 스냅샷(`data/genrank_snapshot.js`)을 그대로 씁니다.
- `server.py` 는 키가 있으면 시작 시·주기(기본 600초, `GENRANK_LIVE_TTL`)마다 **백그라운드**로 갱신하고, 갱신이 실패해도(429·빈 결과·느린 응답) 직전 스냅샷을 계속 서빙합니다(9초 타임아웃 후 클라이언트도 스냅샷으로 폴백).
- `scripts/fetch_genrank.py` 가 쓰는 API 경로 (모두 GET, `Authorization: Bearer <key>`, `language=ko`):

```
/runs?language=ko&weeks=4
/categories/services-financial-insurance/questions?language=ko&limit=200   (status=active 질문만 사용)
/questions/results?slugs=…&language=ko
/questions/{slug}/history?language=ko&weeks=4
/categories/services-financial-insurance/rankings?language=ko&limit=50
/categories/services-financial-insurance/history?language=ko&weeks=9&top=10
/entities/search?q=<브랜드>&language=ko&limit=5
/entities/{id}/overview?language=ko
```

- 모델 ID 변환: API v2 의 `openai/gpt-6-luna → chatgpt`, `serpapi/naver-ai-overview → naver_briefing`, `anthropic/claude-haiku-5.5 → claude`, `google/gemini-3.5-flash-lite → gemini`, `serpapi/google-ai-overview → google_aio`, `serpapi/naver-ai-mode → naver_aitab`.
- API `history` 는 모델별 순위만 주고 질문별 통합 점수·신뢰구간은 주지 않습니다. 같은 에디션(2026-52)인 동안은 이미 확인한 점수를 유지하고,
  에디션이 바뀌면 공개 질문 페이지의 점수·4주 추이 표로 채워야 합니다(스크립트 주석 참고).
- 요청 간격 2.2초(분당 30회 한도 대응), 429/503은 `Retry-After` 만큼 대기 후 최대 2회 재시도. 키는 출력하지 않습니다.
- 개발 트랙 키 한도: 분당 30 · 하루 1,000 · 한 달 10,000 (2027-01-19까지, 일요일은 분·일 기본 한도).

---

## 4. 파일 구조

```
app/
├── index.html                     홈 (빌드 산출물)
├── q/<genrank-slug>.html          질문 상세 7개 (빌드 산출물)
├── insurer/<id>.html              보험사 상세 10개 (빌드 산출물)
├── compare.html                   2사 대조 (클라이언트 렌더)
├── card.html                      내 질문 카드 (클라이언트 렌더 · PNG 저장)
├── 404.html
├── config.js                      정적 기본값(live:false). server.py 가 /config.js 를 동적으로 덮어씀
├── robots.txt · sitemap.xml
├── .nojekyll                      GitHub Pages 정적 배포용
├── .gitignore                     .env·__pycache__·임시파일 제외
├── assets/
│   ├── style.css                  에디토리얼 스타일시트 (종이 #FAF8F3 · 잉크 #15130F · 인주 #A8362A)
│   ├── site.js                    모드 칩 · 2사 대조 · 내 질문 카드 · 캔버스 카드
│   └── og/*.png                   페이지별 og:image 1200×630 (20장)
├── data/
│   ├── genrank_snapshot.json      GenRank.com API v2 라이브 확인 스냅샷 (에디션 2026-52, 2026-12-26 갱신)
│   ├── genrank_snapshot.js        같은 내용의 window 래퍼 (file:// 호환)
│   ├── knia_disclosure.json       손해보험협회 공시 (부지급률·해지비율·민원·지급기간)
│   ├── knia_disclosure.js         같은 내용의 window 래퍼
│   └── genrank_adapter.js         ★ 데이터 어댑터 (스냅샷 ↔ 라이브 API 전환·URL 헬퍼)
├── scripts/
│   ├── build.py                   정적 페이지 빌드 (표준 라이브러리)
│   ├── fetch_genrank.py           GenRank API v2 라이브 갱신 (GENRANK_API_KEY)
│   ├── make_og.py                 og:image 생성 (Pillow)
│   └── verify.py                  산출물 자체 점검 (링크·메타·출처 표기·수치 일관성·보안)
├── server.py                      로컬 서버 + /config.js + /api/genrank/snapshot
└── README.md
```

---

## 5. 자체 점검 · 보안 검수

```bash
python3 scripts/verify.py
```

결과: **checks 745, problems 0** (2026-12-26)

- 모든 HTML(21장)에 `출처: GenRank.com`(푸터) · `<title>` · meta description · og:image · canonical 존재
- 내부 링크(질문 7 · 보험사 10 · compare · card · 자산)가 실제 파일로 이어짐 (깨진 링크 0)
- sitemap(20 URL)·robots 존재, 배포 하위 경로(`/claim-first/`) 매핑 확인
- 스냅샷/공시 JSON 수치가 화면 문장과 일치 (예: 청구 질문 1위 KB손보 55.7점 ↔ 부지급률 1.23%)
- 화면 HTML에 특정 보험사명이 등장하지 않음(공개 공시 JSON에만 중립적으로 수록)
- `data/*.js` 가 JSON과 동일

공개 저장소 업로드 전 검수(2026-12-26): API 키 패턴(`grk_…`) **0건**, 개인정보(이름·연락처·이메일·주소·소속 기관명) **0건**,
`.env`·로그·임시파일·`__pycache__` 없음, `GENRANK_API_KEY` 라는 변수 이름만 문서에 언급(값 없음).

---

## 6. 한계와 다음 단계 (정직하게)

- **질문별 점수**: GenRank.com API v2 의 질문별 `history`/`results` 는 모델별 순위·답변만 주고 질문별 통합 점수·신뢰구간은 주지 않습니다.
  그래서 질문별 점수는 공개 질문 페이지에서 확인한 2026-52 에디션 값을 유지했고, 공개 페이지와 같은 주(같은 에디션)임을 API `/runs` 로 확인했습니다.
- **생명보험사 공시**: 생보협회 경영공시실·금감원 지표(부지급률·민원 등)는 1차 버전에서 다루지 않고 “공시 대상 아님”으로 표시했습니다.
- **인용 출처 유형**: API `/citations` 의 `responses` 는 ‘그 유형을 인용한 답변 수’로, 공개 페이지의 ‘출처 유형별 인용’ 건수와 지표가 달라
  공개 페이지 값을 유지했습니다.
- **확산 활동**(GitHub 스타·소개 글·시연 영상)은 이 MVP 범위 밖입니다.

---

## 7. 출처 표기 · 중립성 고지

- GenRank.com 데이터 이용약관(제3조)에 따른 출처 표기: **Source: GenRank.com** / 화면 표기: **출처: GenRank.com**
- 손해보험협회 소비자포털 공개 공시: 각 데이터의 기준 기간과 URL을 화면에 표시
- 본 서비스는 GenRank.com 또는 손해보험협회와 제휴·후원 관계가 없으며, GenRank.com이 특정 브랜드를 보증한다고 암시하지 않습니다.
- AI 답변은 각 AI 서비스가 만든 것으로 사실과 다를 수 있고, GenRank.com의 의견이나 추천이 아닙니다. 이 서비스는 보험사를 추천하거나 순위를 매기지 않습니다.
