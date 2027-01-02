# 청구부터 묻는다 v9 — 사고 현장 증빙 키트

**여행 중 사고를 겪은 사람이 현장을 떠나기 전 3분 만에 재발급이 어려운 기록을 챙기고, 공식 청구 경로를 검증한 다음 접수 후속 조치를 관리할 수 있는 도구.** 기존 보험사 추천·인용 비교 화면은 연구 아카이브에 남겼고, 메인 경험은 사건을 기록하는 업무 흐름으로 재설계했다.

## 1. 실제 사용 시나리오
- 항공편 지연/결항, 해외 병원 진료, 수하물 사고 중 하나 선택 → 기록 생성.
- 사고별 증빙 목록을 확인하고, 현장에서 직원에게 보여줄 큰 글자의 영문 증빙 발급 요청을 펼친다. 확보 여부에 따라 실제 기록의 상태와 확인 시각이 달라진다.
- 가입한 보험사와 추천을 확인했던 AI를 선택하면 GenRank 데이터로 해당 회사의 이름·공식 도메인 관측을 검증한다. 공식 출처가 인용되지 않았으면 다른 AI에서 관측된 공식 도메인을 표시하되 해당 보험사의 계약 조건은 **반드시 직접 공식 확인**하도록 유도한다.
- 현장에서 확보하지 못한 자료와 보험사의 실제 안내 메모를 포함한 문의문을 생성한다. 파일 저장·복사·인쇄, 접수번호 입력, 본인 확인 후 접수 완료 표시, 다음 확인 날짜를 기기에 저장하고 .ics 파일로 직접 등록한다.
- 같은 기기에서 여러 사고 기록을 다시 열어 이어서 기록할 수 있으며, 개인정보나 파일을 서버에 수집하지 않는다. 실제 보험사에 자동으로 접수하지 않는다. 개인 식별번호/증권·의료자료를 업로드하지 않는다.

## 2. API 데이터가 사용자 행동을 바꾸는 이유
측정 주 2026-12-20, 수집 2026-12-26 11:44 KST. 공식 GenRank [해외여행자보험 추천 질문](https://www.genrank.com/ko-kr/q/financial-insurance-best-general-5)과 [일반 보험금 청구 질문](https://www.genrank.com/ko-kr/q/financial-insurance-best-general-3)을 같은 모델·주차·실제 도메인 기준으로 대조한다.
DB손해보험의 여행 질문에서 이름을 언급한 AI는 Claude/Gemini 2개, 공식 도메인을 표시한 AI는 ChatGPT/구글 AI 개요 2개로 겹치는 모델이 0개다. 일반 청구 질문에서 회사 공식 도메인 인용은 0개다. 사용자가 'DB' 및 'Claude'를 선택하면 근거 경로가 실제로 분기한다. 이 결과는 두 질문의 차이를 보여주는 관측이며 금융상품 추천·지급 가능성·AI 답변 정확성의 척도가 아니다. 특정 회사나 AI를 평가하지 않는다.
데이터 파일이 비거나 다른 주차의 자료이면 결과를 만들어 내지 않는다. 응답 지연·파일 오류는 화면에서 알려 주고 이전 저장본 표시 시 측정일을 그대로 유지한다. 공식 안내·증빙 기록은 자료 오류 상태에서도 이용한다.

## 3. 실행과 API 경로
```sh
python -m http.server 8769
# http://localhost:8769/index.html
node test_v9.js
python scripts/verify.py
```
데이터 출처: GenRank.com. 브라우저는 API 응답을 저장한 data/genrank_snapshot.json 및 동일한 JS 내장본을 사용한다. 새 측정은 서버 환경변수 GENRANK_API_KEY를 주입해 `python3 scripts/fetch_genrank.py`로 갱신한다. 키는 클라이언트나 저장소·로그에 노출하지 않는다. **이번 작업은 새 API 호출이나 최신 수치 갱신을 하지 않았다.**
실제 API v2 GET 호출 경로(기존 fetch_genrank.py):
- /runs?language=ko&weeks=3
- /categories/services-financial-insurance/questions?language=ko&limit=200
- /questions/{slug}/history?language=ko&weeks=4
- /questions/results?slugs=...&language=ko
- /categories/services-financial-insurance/rankings?language=ko&limit=50
- /categories/services-financial-insurance/history?language=ko&weeks=9&top=10
- /categories/services-financial-insurance/citations?language=ko&limit=20&urls=0
- /entities/search?q=<brand>&language=ko&limit=5
- /entities/{id}/overview?language=ko
상세 설명과 이전 렌더 결과는 README-v8.md와 README-v6.md에 보존한다. 기존 질문·보험사별 SEO 페이지와 아카이브도 유지한다.

## 4. 검증
- v9 172개 데이터·기록 상태 테스트(3사고×6보험사 상태×8체크 조합, 4사×7모델 선택, 날짜 검증 및 누락/다른 주차 데이터 방어).
- 이전 v7 144개 조합과 v8 데이터 단위 테스트 유지.
- 정적 HTML/메타/출처/링크/데이터 829개 체크 통과.
- 실제 모바일·데스크톱 렌더와 전체 버튼 동작은 배포 전후 별도 검수해야 한다. 로컬 환경에는 Chromium 바이너리가 없어 자동 브라우저 테스트를 아직 수행하지 못했다. 실제 테스트되지 않은 동작을 성공으로 기재하지 않는다.

응급 상황에는 현지 응급 서비스와 의료진 안내가 우선. 실제 지급 여부·서류·신청 기한은 계약과 공식 보험사 안내가 기준이다.
