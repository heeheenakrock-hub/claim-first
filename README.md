# 청구부터 묻는다 v7 — 여행 사고 준비 카드

[실제 서비스](https://heeheenakrock-hub.github.io/claim-first/index.html) · [390px 좁은 화면 실제 앱](https://heeheenakrock-hub.github.io/claim-first/mobile-preview.html)

## 누구에게, 언제 필요한가
내일 해외 출국하는 사람이 보험을 들었더라도 실제 사고에서 어떤 자료를 받아야 하는지 몰라 놓치는 순간. 순위나 광고 분석을 읽는 대신 첫 화면에서 걱정되는 사고를 탭합니다. 항공편 지연, 해외 진료, 수하물 사고 중 하나를 누르면 바로 3개 확인할 항목과 구체적인 보험사 문의문이 생성됩니다. 확인할 때마다 이 기기에 자동 저장되고 다시 열면 이어서 확인할 수 있습니다. 파일 저장과 복사 기능은 계정이나 개인정보 없이 사용할 수 있습니다.

## 공개 인용 경로에서 발견한 것
2026-12-20 같은 측정 주, 동일 모델 ID의 여행보험 추천 질문과 일반 보험금 청구 질문을 짝지었습니다. 인용 도메인의 정확 일치 교집합을 실측했습니다.

- 6개 모델 중 4개는 두 질문 사이 공통 인용 도메인이 하나도 없었습니다.
- 나머지 두 모델에서 공통인 도메인은 blog.naver.com과 youtube.com뿐입니다. 두 질문 모두에서 동일 보험사 공식 도메인이 재등장한 사례는 없음.
- 보험사를 선택하면 공개 인용 목록에서 해당 회사 도메인이 두 문맥에 등장한 개수와 연속성을 별도로 계산합니다. 예: 카카오페이손해보험 공식 도메인은 여행 추천 2/6, 일반 청구 0/6, 양쪽 0/6. 실제 상품 안내로 연결하고 선택한 사고의 계약 질문·필요자료를 작성하는 이유입니다. 브랜드 순위나 언급률을 다시 보여주는 기능이 아닙니다.
- 인용 도메인 일치 여부는 같은 문서, 지급 가능성 또는 정답의 증거가 아닙니다. 질문 범위가 서로 다릅니다. 계약에 대한 판단을 내리지 않습니다. 사용자가 공식 자료와 답변으로 직접 확인합니다.
- [여행보험 질문 원문](https://www.genrank.com/ko-kr/q/financial-insurance-best-general-5) · [일반 보험금 청구 질문 원문](https://www.genrank.com/ko-kr/q/financial-insurance-best-general-3) · [보험 카테고리](https://www.genrank.com/ko-kr/c/services-financial-insurance)
- 공식 자료에는 [삼성화재](https://direct.samsungfire.com/mall/PP030701_001.html?ver=494), [DB손해보험](https://www.directdb.co.kr/gnrl/prd/trvl/ovse/custInfoView.do?pdcDvcd=g_ov_trvl&searchPdcCd=10543&searchPdcTrtHistCd=00), [KB손해보험](https://www.kbinsure.co.kr/CG205020007.ec), [카카오페이손해보험](https://kakaopayinscorp.co.kr/products/FAA001) 공식 상품 또는 청구 안내를 연결합니다(자료 확인 2026-12-30). 특약별 보장 조건은 서로 다름.

## 모바일 UX
첫 화면은 제목, 사고 선택 세 줄, 이어서 확인 버튼(저장 카드가 있을 때)만 놓습니다. 44px 이상 터치 영역, 명확한 선택, 텍스트 색상 대비, 키보드 초점, 진행률, 실패·빈 결과·느린 응답의 실제 화면 상태를 적용합니다. 초회 시작에 가입이나 보험사 선택을 요구하지 않습니다. 390px 실제 렌더링 iframe은 위 링크에서 사용할 수 있습니다.

## API와 실행
데이터 출처: GenRank.com. 실제 API v2 응답을 2026-12-26 받아 저장한 파일을 사용합니다. 브라우저에서 API 키를 호출하지 않고 JSON 파일을 확인합니다. 아래 GET API 경로는 저장소의 `scripts/fetch_genrank.py`에서 사용하는 실제 경로이며, 모두 언어를 ko로 요청합니다.

Base: https://www.genrank.com/api/v2

- `/runs?language=ko&weeks=4`
- `/categories/services-financial-insurance/questions?language=ko&limit=200`
- `/questions/results?slugs=…&language=ko`
- `/questions/{slug}/history?language=ko&weeks=4`
- `/categories/services-financial-insurance/rankings?language=ko&limit=50`
- `/categories/services-financial-insurance/history?language=ko&weeks=9&top=10`
- `/categories/services-financial-insurance/citations?language=ko&limit=20&urls=0`
- `/entities/search?q=…&language=ko&limit=5`, `/entities/{id}/overview?language=ko`

`GENRANK_API_KEY`는 서버 환경변수로만 전달합니다. 스냅샷 갱신은 `python scripts/fetch_genrank.py`로 수행합니다. 지난 측정 주와 다르거나 인용 목록이 비어 있으면 비교를 계산하지 않으며, 화면은 기존 저장본의 실제 측정 주를 표시합니다. JSON 요청이 느리거나 실패하면 오류 문구와 기존 저장본을 보여 주고 재시도할 수 있습니다.

로컬에서 실행: `python -m http.server 8080` 후 `http://localhost:8080/index.html`. `node test_v7.js`로 144개 사고·보험사·확인 조합, 동일 주 검증, 빈 데이터, 도메인 교집합과 파일 생성 데이터를 검증합니다. 다른 기존 질문/보험사별 원문 페이지와 상세 공시 화면은 `archive.html`에서 확인할 수 있습니다.

## 주의
보험 계약 또는 보험금 지급 판단·의료 조언이 아닙니다. 확인 결과·개인정보·보험증권을 서버에 수집하지 않습니다.
