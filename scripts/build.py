#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
청구부터 묻는다 / CLAIM FIRST — 정적 사이트 빌드 스크립트 (표준 라이브러리만 사용)

  python3 scripts/build.py

읽는 것
  data/genrank_snapshot.json   GenRank.com 공개 페이지 캐시 (에디션 2026-52)
  data/knia_disclosure.json    손해보험협회 공개 공시 (부지급률·해지비율·민원·지급기간)

쓰는 것
  data/genrank_snapshot.js, data/knia_disclosure.js   (file:// 에서도 동작하도록 window 전역 래퍼)
  index.html, q/{slug}.html, insurer/{id}.html, compare.html, card.html, 404.html
  robots.txt, sitemap.xml

환경변수
  SITE_URL   배포 주소 (기본 http://localhost:4173). canonical·og:url·og:image·sitemap 에 사용.
"""
import html
import json
import os
import statistics
import sys
import urllib.parse
from datetime import date
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
DATA = APP / "data"
SITE_URL = os.environ.get("SITE_URL", "http://localhost:4173").rstrip("/")
BUILT_AT = "2026-12-28"

# ────────────────────────────────────────────────────────────── data ──
snap = json.loads((DATA / "genrank_snapshot.json").read_text(encoding="utf-8"))
knia = json.loads((DATA / "knia_disclosure.json").read_text(encoding="utf-8"))

META = snap["meta"]
CAT = snap["category"]
QUESTIONS = snap["questions"]
INSURERS = snap["insurers"]
Q_BY_ID = {q["id"]: q for q in QUESTIONS}
Q_BY_SLUG = {q["slug"]: q for q in QUESTIONS}
INS_BY_ID = {i["id"]: i for i in INSURERS}
INS_BY_NAME = {i["name"]: i for i in INSURERS}

CLAIMS_LONG = {r["knia_name"]: r["long"] for r in knia["claims"]["rows"]}
CLAIMS_AUTO = {r["knia_name"]: r["auto"] for r in knia["claims"]["rows"] if r["auto"]}
AVG_CLAIMS_LONG = knia["claims"]["industry_avg"]["long"]
AVG_CLAIMS_AUTO = knia["claims"]["industry_avg"]["auto"]

CIVIL = {r["knia_name"]: r for r in knia["civil"]["rows"]}
PAY_LONG = {r["knia_name"]: r["long"] for r in knia["payment_speed"]["rows"]}
PAY_AUTO = {r["knia_name"]: r["auto"] for r in knia["payment_speed"]["rows"] if r["auto"]}
AVG_PAY_LONG = knia["payment_speed"]["industry_avg"]["long"]
AVG_PAY_AUTO = knia["payment_speed"]["industry_avg"]["auto"]

NONLIFE_FIRMS = [r["knia_name"] for r in knia["claims"]["rows"]]          # 16곳
CIVIL_FIRMS = [n for n in NONLIFE_FIRMS if n in CIVIL]                     # 민원 공시 16곳(서울보증 제외)
AUTO_FIRMS = [r["knia_name"] for r in knia["claims"]["rows"] if r["auto"]] # 11곳

ALIAS_TO_KNIA = {
    "KB손해보험": "KB손보", "DB손해보험": "DB손보", "한화손해보험": "한화손보",
    "농협손해보험": "농협손보", "NH농협손해보험": "농협손보", "하나손해보험": "하나손보",
    "신한EZ손보": "신한EZ손해보험", "라이나손보": "라이나손보(에이스손보)",
}
LIFE_NAMES = {
    "삼성생명", "한화생명", "교보생명", "신한라이프", "메트라이프생명", "동양생명", "KB라이프",
    "DB생명", "처브라이프생명", "하나생명", "미래에셋생명", "교보라이프플래닛", "라이나생명",
    "ABL생명", "푸본현대생명", "iM라이프", "KDB생명", "BNP파리바카디프생명", "AIA생명",
    "메트라이프", "흥국생명", "신한생명", "농협생명",
}
PLATFORM_NAMES = {"보험다모아", "마이뱅크", "토스", "토글 (Toggle)", "Naver Pay", "네이버페이"}
DIRECT_NAMES = {"삼성화재 다이렉트", "현대해상 다이렉트", "DB손해보험 다이렉트", "KB손해보험 다이렉트"}


def e(s):
    return html.escape(str(s), quote=True)


def fmt_int(n):
    if n is None:
        return "—"
    return f"{n:,}"


def fmt_pct(x, digits=2):
    if x is None:
        return "—"
    return f"{x:.{digits}f}%"


def fmt_x(x, digits=2):
    if x is None:
        return "—"
    return f"{x:.{digits}f}"


def fmt_mentions(m):
    if m is None or m == "":
        return "—"
    return str(m)


def fmt_score(x):
    if x is None:
        return "—"
    return f"{x:.1f}"


def fmt_pp(diff):
    if diff is None:
        return "—"
    if abs(diff) < 0.005:
        return "±0.00%p"
    return f"{'+' if diff > 0 else '−'}{abs(diff):.2f}%p"


def entity_url(name):
    return "https://www.genrank.com/ko-kr/e/" + urllib.parse.quote(name)


def knia_name_of(name):
    if name in ALIAS_TO_KNIA:
        return ALIAS_TO_KNIA[name]
    if name in CLAIMS_LONG:
        return name
    return None


def kind_of(name):
    """'nonlife' | 'life' | 'platform' | 'direct' | 'other'"""
    ins = INS_BY_NAME.get(name)
    if ins:
        return {"nonlife": "nonlife", "life": "life", "platform": "platform"}[ins["type"]]
    if name in LIFE_NAMES:
        return "life"
    if name in PLATFORM_NAMES:
        return "platform"
    if name in DIRECT_NAMES:
        return "direct"
    if knia_name_of(name):
        return "nonlife"
    return "other"


def kind_short(name):
    return {"nonlife": "손해보험", "life": "생명보험", "platform": "비교 플랫폼",
            "direct": "다이렉트 브랜드", "other": "기타"}[kind_of(name)]


def ins_link(name, root, cls=None):
    """모델링된 10곳은 내부 보험사 페이지로, 나머지는 GenRank.com 엔티티 페이지로."""
    ins = INS_BY_NAME.get(name)
    if ins:
        return f'<a href="{root}insurer/{e(ins["id"])}.html">{e(name)}</a>'
    return f'<a href="{e(entity_url(name))}" rel="noopener" target="_blank">{e(name)}</a>'


def insurer_page_url(name, root=""):
    ins = INS_BY_NAME.get(name)
    if ins:
        return f'{root}insurer/{ins["id"]}.html'
    return entity_url(name)


# ─────────────────────────────────────────────── distribution helpers ──
def _vals(values, names):
    out = {}
    for n in names:
        v = values.get(n)
        if v is not None:
            out[n] = v
    return out


def distribution(values, names):
    vals = sorted(_vals(values, names).values())
    return {
        "min": vals[0], "max": vals[-1], "n": len(vals),
        "median": statistics.median(vals),
    }


def order_stat(values, names, name, lower_better=True):
    """수치 정렬 위치 (순위 아님). 반환: (pos, n, 공동여부)"""
    v = values.get(name)
    if v is None:
        return None
    others = [x for k, x in values.items() if k in names and x is not None]
    if lower_better:
        pos = sum(1 for x in others if x < v - 1e-9) + 1
    else:
        pos = sum(1 for x in others if x > v + 1e-9) + 1
    tie = sum(1 for x in others if abs(x - v) < 1e-9) > 1
    return pos, len(others), tie


def ordinals_kr(pos, higher=False, tie=False):
    word = "높음" if higher else "낮음"
    return f"{pos}번째로 {word}" + ("(공동)" if tie else "")


def strip_svg(values, names, highlight, ref_value, ref_label, unit="%", digits=2,
              width=680, height=104, lo=None, hi=None, aria=None):
    """
    한 지표의 회사별 분포를 가로 축 위에 점으로 그린다.
    highlight: {회사명: "라벨"} — 인주색 큰 점 + 위쪽 라벨.
    ref_value: 업계평균/중앙값 (세로 점선)
    """
    vals = _vals(values, names)
    if not vals:
        return ""
    vmin, vmax = min(vals.values()), max(vals.values())
    if lo is None:
        lo = vmin
    if hi is None:
        hi = vmax
    span = (hi - lo) or 1
    lo_p, hi_p = lo - span * 0.06, hi + span * 0.06
    left, right = 18, width - 18

    def x(v):
        return left + (v - lo_p) / (hi_p - lo_p) * (right - left)

    yline = 56
    parts = [f'<svg viewBox="0 0 {width} {height}" role="img" aria-label="{e(aria or "분포")}" xmlns="http://www.w3.org/2000/svg" font-family="Noto Sans KR, Noto Sans CJK KR, sans-serif">']
    parts.append(f'<line x1="{left}" y1="{yline}" x2="{right}" y2="{yline}" stroke="#D8D1C2" stroke-width="1"/>')
    # ticks at edges
    parts.append(f'<text x="{left}" y="{height - 8}" font-size="10.5" fill="#9A9384">{vmin:.{digits}f}{unit}</text>')
    parts.append(f'<text x="{right}" y="{height - 8}" font-size="10.5" fill="#9A9384" text-anchor="end">{vmax:.{digits}f}{unit}</text>')
    # reference line
    if ref_value is not None:
        rx = x(ref_value)
        parts.append(f'<line x1="{rx:.1f}" y1="22" x2="{rx:.1f}" y2="{yline + 14}" stroke="#6F695C" stroke-width="1.2" stroke-dasharray="4 3"/>')
        anchor = "end" if rx > width * 0.72 else ("start" if rx < width * 0.2 else "middle")
        dy = 14 if rx > width * 0.72 or rx < width * 0.2 else -4
        parts.append(f'<text x="{rx + (4 if anchor == "start" else -4 if anchor == "end" else 0):.1f}" y="{26 if dy == -4 else 17}" font-size="10.5" fill="#6F695C" text-anchor="{anchor}">{e(ref_label)}</text>')
    # unhighlighted dots
    hl = highlight or {}
    for n, v in sorted(vals.items(), key=lambda kv: kv[1]):
        if n in hl:
            continue
        parts.append(f'<circle cx="{x(v):.1f}" cy="{yline}" r="3.6" fill="#C3BBAA"/>')
    # highlighted dots and labels (two staggered rows to avoid collisions)
    items = sorted([(n, v) for n, v in vals.items() if n in hl], key=lambda kv: kv[1])
    last_x = [-999, -999]
    for name, v in items:
        px = x(v)
        parts.append(f'<circle cx="{px:.1f}" cy="{yline}" r="6" fill="#A8362A"/>')
        label = hl[name]
        row = 0 if px - last_x[0] > 96 else (1 if px - last_x[1] > 96 else 0)
        if row == 0 and last_x[0] != -999 and px - last_x[0] <= 96:
            row = 1
        last_x[row] = px
        ly = 30 if row == 0 else 42
        anchor = "middle"
        tx = px
        if px < 52:
            anchor, tx = "start", px - 6
        elif px > width - 52:
            anchor, tx = "end", px + 6
        parts.append(f'<line x1="{px:.1f}" y1="{ly + 3}" x2="{px:.1f}" y2="{yline - 7}" stroke="#A8362A" stroke-width="1"/>')
        parts.append(f'<text x="{tx:.1f}" y="{ly}" font-size="11" font-weight="600" fill="#15130F" text-anchor="{anchor}">{e(label)}</text>')
    parts.append("</svg>")
    return "".join(parts)


def trend_polyline(weeks, ranks, width=240, height=72):
    """9주 순위 추이 미니 라인. 1위가 위. 순위 없음(None)은 건너뛴다."""
    pts = [(i, r) for i, r in enumerate(ranks) if r is not None]
    if not pts:
        return ""
    n = len(weeks)
    maxr = max(r for _, r in pts)
    maxr = max(maxr, 10)
    left, right, top, bottom = 14, width - 14, 12, height - 18

    def X(i):
        return left + (right - left) * (i / (n - 1))

    def Y(r):
        return top + (bottom - top) * ((r - 1) / (maxr - 1))

    parts = [f'<svg viewBox="0 0 {width} {height}" role="img" aria-label="최근 9주 순위 추이" xmlns="http://www.w3.org/2000/svg" font-family="Noto Sans KR, sans-serif">']
    parts.append(f'<line x1="{left}" y1="{bottom}" x2="{right}" y2="{bottom}" stroke="#D8D1C2" stroke-width="1"/>')
    # break the line where a week is missing
    seg = []
    segs = []
    for i, r in enumerate(ranks):
        if r is None:
            if len(seg) > 1:
                segs.append(seg)
            seg = []
        else:
            seg.append((i, r))
    if len(seg) > 1:
        segs.append(seg)
    for s in segs:
        d = " ".join(("M" if k == 0 else "L") + f"{X(i):.1f} {Y(r):.1f}" for k, (i, r) in enumerate(s))
        parts.append(f'<path d="{d}" fill="none" stroke="#15130F" stroke-width="1.6"/>')
    for i, r in pts:
        last = (i == pts[-1][0])
        parts.append(f'<circle cx="{X(i):.1f}" cy="{Y(r):.1f}" r="{3.2 if last else 2}" fill="{("#A8362A" if last else "#15130F")}"/>')
    i, r = pts[-1]
    parts.append(f'<text x="{X(i) - 4:.1f}" y="{Y(r) - 6:.1f}" font-size="10" text-anchor="end" fill="#15130F" font-weight="600">{r}위</text>')
    parts.append(f'<text x="{left}" y="{height - 4}" font-size="9" fill="#9A9384">2026-44</text>')
    parts.append(f'<text x="{right}" y="{height - 4}" font-size="9" fill="#9A9384" text-anchor="end">2026-52</text>')
    parts.append("</svg>")
    return "".join(parts)


# ─────────────────────────────────────────────────────────── documents ──
FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%23A8362A'/%3E%3Ctext x='32' y='45' font-family='Noto Serif CJK KR, serif' font-size='38' font-weight='700' text-anchor='middle' fill='%23FBF7EF'%3E%E8%AB%8B%3C/text%3E%3C/svg%3E"


def head(title, desc, path, root, og_name="og-cover.png", jsonld=None, page_type="website"):
    """path: SITE_URL 뒤 경로 (예: /q/....html). root: 상대 경로 접두('' 또는 '../')."""
    canonical = f"{SITE_URL}{path}"
    og_image = f"{SITE_URL}/assets/og/{og_name}"
    ld = ""
    if jsonld:
        ld = f'<script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>'
    return f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#FAF8F3">
<link rel="icon" href="{FAVICON}">
<link rel="canonical" href="{e(canonical)}">
<meta property="og:type" content="{page_type}">
<meta property="og:site_name" content="청구부터 묻는다 (CLAIM FIRST)">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{e(canonical)}">
<meta property="og:image" content="{e(og_image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{e(og_image)}">
<link rel="stylesheet" href="{root}assets/style.css">
{ld}
</head>
<body>
<a class="skip" href="#main">본문으로 건너뛰기</a>
"""


def masthead(root, current=""):
    def nav(href, label, key):
        cur = ' aria-current="page"' if key == current else ""
        return f'<a href="{root}{href}"{cur}>{label}</a>'
    return f"""<header class="masthead wrap">
  <div class="masthead-top">
    <a class="brand" href="{root}index.html" aria-label="청구부터 묻는다 홈">
      <span class="brand-seal" aria-hidden="true">請</span>
      <span class="brand-name">청구부터 묻는다</span>
      <span class="brand-sub">Claim First</span>
    </a>
    <nav class="nav" aria-label="주요 메뉴">
      {nav("index.html#claim-lab", "90초 검증", "lab")}
      {nav("index.html#questions", "질문 7", "questions")}
      {nav("index.html#insurers", "보험사 10", "insurers")}
      {nav("compare.html", "2사 대조", "compare")}
      {nav("card.html", "내 질문 카드", "card")}
    </nav>
  </div>
  <div class="dateline">
    <span><b>GenRank.com</b> 보험 · 에디션 {e(META["edition"])} · {e(META["week_start_label"])} 측정 · 방법론 v{e(META["methodology_version"])}</span>
    <span><b>손해보험협회 공시</b> 부지급률 {e(knia["claims"]["basis_label"])} · 민원 {e(knia["civil"]["basis_label"])} · <span class="mode" id="modeChip">저장된 스냅샷</span></span>
  </div>
</header>
"""


def footer(root):
    return f"""<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <p class="footer-credit">출처: GenRank.com</p>
        <p>손해보험협회 소비자포털 공개 공시 · <a href="{e(knia["claims"]["source_url"])}" rel="noopener" target="_blank">보험금 부지급률·청구 후 해지비율</a> · <a href="{e(knia["civil"]["source_url"])}" rel="noopener" target="_blank">민원건수</a> · <a href="{e(knia["payment_speed"]["source_url"])}" rel="noopener" target="_blank">보험금 지급기간</a></p>
        <div class="footer-links">
          <a href="{e(META["category_url"])}" rel="noopener" target="_blank">GenRank.com 보험 카테고리</a>
          <a href="https://www.genrank.com/ko-kr/contest" rel="noopener" target="_blank">GenRank.com 개발·영상 공모전 2027</a>
        </div>
      </div>
      <div>
        <p class="footer-note">GenRank.com 점수는 AI 서비스들이 브랜드를 얼마나 자주·앞에서 언급했는지를 합산한 값입니다. 품질이나 판매 순위가 아니며, AI 답변은 사실과 다를 수 있습니다(GenRank.com 안내). 이 서비스는 AI 추천을 손해보험협회 공시와 나란히 놓고 볼 뿐, 어느 보험사를 추천하거나 순위를 매기지 않습니다.</p>
        <p class="footer-note">부지급률은 직전 3개 회계연도의 신계약 중 해당 반기에 청구·심사가 완료된 건 기준입니다. 회사별 수치는 상품 구성이 달라 단순 비교로 지급 성향을 판단하기에는 한계가 있습니다.</p>
      </div>
    </div>
    <div class="footer-base">
      <span>청구부터 묻는다 · CLAIM FIRST · {BUILT_AT} 빌드</span>
      <span>GenRank.com 데이터 이용약관에 따른 출처 표기: Source: GenRank.com</span>
    </div>
  </div>
</footer>
<script src="{root}config.js"></script>
<script src="{root}data/genrank_snapshot.js"></script>
<script src="{root}data/knia_disclosure.js"></script>
<script src="{root}data/genrank_adapter.js"></script>
<script src="{root}assets/site.js"></script>
<script src="{root}assets/claim-lab.js"></script>
</body>
</html>
"""


# ────────────────────────────────────────────────────────── home page ──
def q_badge(q):
    """홈 질문 카드 옆 한 줄 공시 배지 (HTML)."""
    t = q["top10"][0]
    name = t["name"]
    kn = knia_name_of(name)
    kind = kind_of(name)
    if kind == "nonlife" and kn:
        if q["id"] == "auto" and kn in CLAIMS_AUTO:
            v = CLAIMS_AUTO[kn]["부지급률_E_pct"]
            a = AVG_CLAIMS_AUTO["부지급률_E_pct"]
            return f'자동차 부지급률 <b>{fmt_pct(v)}</b> · 업계평균 {fmt_pct(a)}'
        if kn in CLAIMS_LONG:
            v = CLAIMS_LONG[kn]["부지급률_E_pct"]
            a = AVG_CLAIMS_LONG["부지급률_E_pct"]
            extra = ""
            if q["id"] == "claim" and kn in CIVIL:
                extra = f' · 민원(보상) <b>{fmt_x(CIVIL[kn]["claim_type"]["cur_per_100k"])}건</b>'
            return f'장기 부지급률 <b>{fmt_pct(v)}</b> · 업계평균 {fmt_pct(a)}{extra}'
    if kind == "life":
        return "생명보험사 · 손해보험협회 공시 대상 아님"
    if kind == "platform":
        return "비교 플랫폼 · 공시 지표 없음"
    if kind == "direct":
        return "다이렉트 브랜드 · 별도 공시 없음"
    return "공시 지표 없음"


def page_home():
    root = ""
    title = "청구부터 묻는다 — AI가 고른 보험사, 청구는 잘해 줬을까?"
    desc = ("GenRank.com이 AI 6곳에 물어 매주 매기는 보험사 추천 순위를, 손해보험협회가 공개한 "
            "보험금 부지급률·청구 후 해지비율·민원건수·지급기간과 나란히 놓고 봅니다. "
            "보험 질문 7개 중 청구를 직접 묻는 질문은 1개. 출처: GenRank.com")
    jsonld = {
        "@context": "https://schema.org", "@type": "WebApplication",
        "name": "청구부터 묻는다 (CLAIM FIRST)",
        "url": f"{SITE_URL}/", "applicationCategory": "FinanceApplication",
        "operatingSystem": "Web", "inLanguage": "ko-KR", "description": desc,
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"},
    }
    out = [head(title, desc, "/index.html", root, "og-cover.png", jsonld)]
    out.append(masthead(root, "questions"))
    out.append('<main id="main">')

    # Start with a concrete decision moment, then offer the original research pages.
    out.append("""
<section id="claim-lab" class="wrap cl-lab" aria-label="90초 보험 청구 검증">
  <div class="cl-panel">
    <div class="cl-intro">
      <div>
        <p class="kicker">청구부터 묻는다 · 90초 증거 확인표</p>
        <h1 class="display">보험사에 전화하기 전,<br><strong>무엇을 물어볼까?</strong></h1>
        <p>갱신 견적을 받았거나 처음 보험금을 청구하려는 순간, AI가 언급한 보험사와 실제 공시를 확인하고 내 문의 문구까지 만들어 보세요.</p>
      </div>
      <aside><b>추천 점수가 놓친 질문을 찾습니다.</b><br>보험사가 더 좋거나 지급 확률이 높다고 판단하지 않습니다. 계약별 약관과 확인할 행동을 연결하는 정보 도구입니다.<br><a href="#questions">전체 질문·데이터 살펴보기 ↓</a></aside>
    </div>
    <div class="cl-controls">
      <label for="cl-scenario">1. 지금 상황<select id="cl-scenario"><option value="renewal">갱신·가입 직전</option><option value="claim">청구하기 직전</option><option value="delay">청구 지연·거절 통보</option></select></label>
      <label for="cl-insurer">2. 확인할 회사<select id="cl-insurer"><option value="kb-insurance">KB손보</option></select></label>
      <label for="cl-concern">3. 가장 궁금한 것<select id="cl-concern"><option value="denial">부지급·보장 제외</option><option value="speed">지급 지연</option><option value="complaint">이의제기·민원</option></select></label>
      <label for="cl-product">4. 공시 구분<select id="cl-product"><option value="long">장기보험</option><option value="auto">자동차보험</option></select></label>
    </div>
    <div id="cl-result"><p>선택한 자료를 불러오는 중입니다.</p><noscript>JavaScript를 활성화하면 맞춤 확인표를 사용할 수 있습니다. 아래 원본 데이터와 질문은 그대로 읽을 수 있습니다.</noscript></div>
    <p id="cl-status" role="status" aria-live="polite"></p>
    <p id="cl-saved" class="cl-privacy">선택값과 완료 체크 외 정보는 입력하지 않습니다.</p>
  </div>
</section>
""")
    # hero
    claim_q = Q_BY_ID["claim"]
    claim_top1 = claim_q["top10"][0]
    claim_kn = knia_name_of(claim_top1["name"])
    out.append(f"""
<section class="wrap hero">
  <div>
    <p class="kicker">보험 · AI 추천을 공시로 되묻다</p>
    <h2 class="display" style="font-size:clamp(30px,4vw,48px)">AI가 고른 보험사,<br><em>청구</em>는 잘해 줬을까?</h2>
    <p class="lede">GenRank.com은 AI 6곳에 보험 질문 7개를 묻고 보험사 순위를 매깁니다. 손해보험협회는 회사별 보험금 부지급률과 민원, 지급기간을 공시합니다. 이 둘을 같은 자리에 놓고 봅니다. 순위를 다시 보여 주려는 게 아니라, AI 추천을 공시로 되묻기 위해서입니다.</p>
    <div class="hero-actions">
      <a class="btn" href="q/{e(claim_q["slug"])}.html">청구 질문부터 보기 →</a>
      <a class="btn btn-ghost" href="#questions">보험 질문 7개</a>
    </div>
  </div>
  <dl class="hero-aside">
    <dt>무슨 데이터인가</dt>
    <dd><b>GenRank.com 보험 카테고리</b> — 질문 7개의 점수를 합산한 지수, 브랜드 {META["brands_total"]}곳(상위 {META["brands_published"]}곳 공개), 에디션 {e(META["edition"])}({e(META["week_start_label"])} 측정), 방법론 v{e(META["methodology_version"])}. AI {len(META["panel"])}곳의 답변을 봅니다.</dd>
    <dt>무엇과 나란히 두나</dt>
    <dd><b>손해보험협회 소비자포털 공시</b> — 보험금 부지급률·청구 후 해지비율(장기·자동차, {e(knia["claims"]["basis_label"])}), 민원건수({e(knia["civil"]["basis_label"])}), 보험금 지급기간({e(knia["payment_speed"]["basis_label"])}). 손해보험사 16곳.</dd>
    <dt>하지 않는 것</dt>
    <dd>보험사 순위 매기기, "청구 잘하는 보험사 1위" 같은 표현. 공시된 숫자와 AI가 말한 순위를 있는 그대로 대조하고, 비교의 한계를 함께 적습니다.</dd>
  </dl>
</section>
""")

    # finding plate
    out.append(f"""
<section class="wrap">
  <div class="finding">
    <div class="finding-num">1<small>/ 7 질문</small></div>
    <div class="finding-body">
      <h2>AI에게 보험을 묻는 질문 7개 중,<br>보험금 청구를 직접 묻는 질문은 <span style="color:var(--seal)">1개</span>뿐입니다.</h2>
      <p>그 하나의 질문 — “{e(claim_q["text"])}” — 에서 AI가 1위로 꼽은 곳은 <b>{e(claim_top1["name"])}</b>({fmt_score(claim_top1["score"])}점)입니다. 그런데 보험 카테고리 <b>종합 1위</b>는 <b>{e(CAT["rankings"][0]["name"])}</b>({fmt_score(CAT["rankings"][0]["score"])}점)이고, 청구 질문에서의 순위는 {next(t["rank"] for t in claim_q["top10"] if t["name"] == CAT["rankings"][0]["name"])}위입니다. AI는 ‘가입’ 질문에는 잘 답하지만, ‘청구’에 대해서는 7개 중 1개만 묻습니다.</p>
      <div class="ticks" aria-hidden="true">
        {"".join('<span class="on"></span>' if q["id"] == "claim" else "<span></span>" for q in QUESTIONS)}
      </div>
      <div class="ticks-labels" aria-hidden="true">
        <span>자동차</span><span>암</span><span>어린이</span><span>청구</span><span>종신</span><span>해외여행</span><span>신뢰</span>
      </div>
      <div class="finding-facts">
        <div><b>{fmt_pct(CLAIMS_LONG[claim_kn]["부지급률_E_pct"])}</b><span>KB손보 장기 부지급률 · 업계평균 {fmt_pct(AVG_CLAIMS_LONG["부지급률_E_pct"])}</span></div>
        <div><b>{fmt_x(CIVIL[claim_kn]["claim_type"]["cur_per_100k"])}건</b><span>KB손보 보상(보험금) 민원 환산 · 십만 건당</span></div>
        <div><b>{fmt_pct(PAY_LONG[claim_kn]["신속지급_비율_D_pct"])}</b><span>KB손보 신속지급 비율 · 업계평균 {fmt_pct(AVG_PAY_LONG["신속지급_비율_D_pct"])}</span></div>
      </div>
    </div>
  </div>
</section>
""")

    # question index
    rows = []
    for q in QUESTIONS:
        t1 = q["top10"][0]
        rows.append(f"""
    <a class="qrow" href="q/{e(q["slug"])}.html">
      <span class="qnum">{q["order"]:02d}</span>
      <span class="qmain">
        <h3>{e(q["text"])}</h3>
        <span class="qmeta">
          <span>답변 {q["answers_measured"]}개 · 언급 브랜드 {q["brands_in_answers"]}곳</span>
          <span class="tag">{e(q["short"])}</span>
          {('<span class="stamp">청구를 직접 묻는 유일한 질문</span>' if q["id"] == "claim" else "")}
        </span>
      </span>
      <span class="qside">
        <span class="who">AI 1위 · {fmt_score(t1["score"])}점</span>
        <span class="name">{e(t1["name"])}</span>
        <span class="disc">{q_badge(q)}</span>
      </span>
    </a>""")
    out.append(f"""
<section class="wrap section" id="questions">
  <div class="section-head">
    <h2>GenRank.com이 AI에게 묻는 보험 질문 7개</h2>
    <span class="idx">에디션 {e(META["edition"])} · {e(META["week_start_label"])}</span>
  </div>
  <div class="qindex">{"".join(rows)}
  </div>
  <p class="section-note">각 질문을 누르면 AI 상위 10곳의 점수·순위와, 그 회사들의 손해보험협회 공시 수치를 나란히 볼 수 있습니다. 공시 지표 열의 ‘—’는 손해보험협회(손보) 공시 대상이 아니라는 뜻입니다. <a href="{e(META["category_url"])}" rel="noopener" target="_blank">GenRank.com 보험 카테고리 원문 보기 →</a></p>
</section>
""")

    # insurer index
    irows = []
    for ins in sorted(INSURERS, key=lambda x: x["category_rank"]):
        irows.append(f"""
    <a class="irow" href="insurer/{e(ins["id"])}.html">
      <span class="rank">{ins["category_rank"]}</span>
      <span><span class="iname">{e(ins["name"])}</span><span class="ikind">{e(ins["type_label"])} · {len(ins["question_ranks"])}개 질문 상위 10위</span></span>
      <span class="iscore">{fmt_score(ins["category_score"])}<small>점 · 80곳 중</small></span>
    </a>""")
    out.append(f"""
<section class="wrap section" id="insurers">
  <div class="section-head">
    <h2>보험 카테고리 상위 10곳의 AI 추천 프로필과 공시</h2>
    <span class="idx">종합 점수 1~10위 · 80곳 중</span>
  </div>
  <div class="insurers" style="margin-top:8px">{"".join(irows)}
  </div>
  <p class="section-note">AI 추천 프로필(9주 순위 추이, 질문별 순위, AI 서비스별 언급) 옆에 공시 지표(부지급률·청구 후 해지비율·민원·지급기간)를 붙였습니다. 생명보험사 3곳과 보험 비교 플랫폼 1곳은 손해보험협회 공시 대상이 아니어서 공시 칸을 비워 두고 그 이유를 적었습니다.</p>
</section>
""")

    # method & sources
    cite_types = "".join(f'<div><span>{e(t["label"])}</span><b>{t["answers"]}건</b></div>' for t in snap["citation_types"]["types"])
    out.append(f"""
<section class="wrap section" id="method">
  <div class="section-head">
    <h2>데이터와 한계</h2>
    <span class="idx">읽는 법</span>
  </div>
  <div class="profile" style="padding-top:24px">
    <div class="pcol">
      <h2>GenRank.com 보험 지수 <small>출처: GenRank.com</small></h2>
      <p class="cap">GenRank.com 점수는 이 카테고리의 질문마다 브랜드가 받은 점수를 더한 값이며 상한이 없습니다. 같은 카테고리·같은 에디션 안에서만 비교합니다. 질문 하나의 수치는 브랜드마다 답변 최대 24개를 기반으로 하므로 흐름 참고용이며, 판단은 카테고리 순위로 하라고 GenRank.com이 안내합니다. ±는 표본이 충분할 때 표시하는 95% 신뢰구간입니다.</p>
      <p class="cap" style="margin-top:14px">AI 답변이 언급한 곳을 보여 줄 뿐 검증된 추천이 아닙니다. AI 답변은 각 AI 서비스가 만든 것으로 사실과 다를 수 있으며, GenRank.com의 의견이나 추천이 아닙니다.</p>
      <h2 style="margin-top:26px">측정 패널과 가중치 <small>AI 6곳</small></h2>
      <div class="cit-types">
        {"".join(f'<div><span>{e(p["name"])}{(" · " + e(p["variant"])) if p.get("variant") else ""}</span><b>{p["weight_pct"]}%</b></div>' for p in META["panel"])}
      </div>
    </div>
    <div class="pcol">
      <h2>손해보험협회 공시 <small>손해보험사 16곳</small></h2>
      <p class="cap">부지급률은 직전 3개 회계연도의 신계약 중 해당 반기에 청구·심사가 완료된 건 기준입니다. 건수 기준이라 금액이 큰 청구 한 건과 소액 청구 한 건을 똑같이 1건으로 셉니다. 회사마다 상품 구성이 달라, 회사별 수치를 단순 비교해 지급 성향을 판단하기에는 한계가 있습니다. 청구 후 해지비율의 해지 사유는 공시에 나오지 않습니다.</p>
      <p class="cap" style="margin-top:14px">이 서비스는 공시 수치로 보험사 순위를 매기지 않습니다. 분포 그림의 점은 수치를 낮은 순·높은 순으로 놓은 자리일 뿐 순위가 아닙니다.</p>
      <h2 style="margin-top:26px">이번 주 AI 답변이 인용한 출처 유형 <small>모든 질문 답변 기준 · 인용한 답변 수</small></h2>
      <div class="cit-types">{cite_types}</div>
      <p class="cap" style="margin-top:12px"><a href="{e(META["category_url"])}" rel="noopener" target="_blank">GenRank.com 보험 카테고리에서 원문 보기 →</a></p>
    </div>
  </div>
</section>
""")
    out.append("</main>")
    out.append(footer(root))
    return "".join(out)


# ───────────────────────────────────────────────────── question page ──
def ledger_top10(q):
    """질문 상위 10곳의 AI 점수와 공시 지표를 한 표로."""
    ds = "auto" if q["id"] == "auto" else "long"
    head_label = "자동차 부지급률" if ds == "auto" else "장기 부지급률"
    pay_label = "신속지급 비율(자동차)" if ds == "auto" else "신속지급 비율(장기)"
    rows = []
    for t in q["top10"]:
        name = t["name"]
        ins = INS_BY_NAME.get(name)
        kn = knia_name_of(name)
        kind = kind_of(name)
        link = ins_link(name, "../")
        if kind == "nonlife" and kn and ((CLAIMS_AUTO.get(kn) if ds == "auto" else CLAIMS_LONG.get(kn))):
            row = CLAIMS_AUTO[kn] if ds == "auto" else CLAIMS_LONG[kn]
            pay = PAY_AUTO.get(kn) if ds == "auto" else PAY_LONG.get(kn)
            civ = CIVIL.get(kn)
            cells = (
                f'<td class="n">{fmt_pct(row["부지급률_E_pct"])}</td>'
                f'<td class="n">{fmt_pct(row["청구이후해지비율_H_pct"]) if row["청구이후해지비율_H_pct"] is not None else "공란"}</td>'
                f'<td class="n">{fmt_x(civ["claim_type"]["cur_per_100k"]) if civ else "—"}</td>'
                f'<td class="n">{fmt_pct(pay["신속지급_비율_D_pct"]) if pay else "—"}</td>'
            )
        else:
            why = {"life": "생보 · 공시 대상 아님", "platform": "비교 플랫폼 · 공시 없음",
                   "direct": "다이렉트 · 별도 공시 없음"}.get(kind, "공시 없음")
            cells = f'<td class="dim" colspan="4">{why}</td>'
        rows.append(
            f'<tr><td class="n strong">{t["rank"]}</td><td class="strong">{link} <span class="tiny">{e(kind_short(name))}</span></td>'
            f'<td class="n">{fmt_score(t["score"])}<small> ±{fmt_x(t["ci"])}</small></td>{cells}</tr>'
        )
    avg = AVG_CLAIMS_AUTO if ds == "auto" else AVG_CLAIMS_LONG
    pay_avg = AVG_PAY_AUTO if ds == "auto" else AVG_PAY_LONG
    rows.append(
        f'<tr class="avg"><td class="n">—</td><td>업계평균</td><td class="n">—</td>'
        f'<td class="n">{fmt_pct(avg["부지급률_E_pct"])}</td><td class="n">{fmt_pct(avg["청구이후해지비율_H_pct"])}</td>'
        f'<td class="n">중앙값 {fmt_x(statistics.median([CIVIL[n]["claim_type"]["cur_per_100k"] for n in CIVIL_FIRMS]))}</td>'
        f'<td class="n">{fmt_pct(pay_avg["신속지급_비율_D_pct"])}</td></tr>'
    )
    table = f"""
<div class="ledger-wrap">
<table class="ledger ledger-q">
  <caption>질문 상위 10곳의 AI 점수(GenRank.com, 2026-52)와 손해보험협회 공시 수치. 공시 기준: 부지급률·지급기간 {e(knia["claims"]["basis_label"])}, 민원 {e(knia["civil"]["basis_label"])}.</caption>
  <thead>
    <tr>
      <th class="n">AI 순위</th><th>보험사</th><th class="n">AI 점수</th>
      <th class="n">{e(head_label)}<small>낮을수록 부지급 비중 작음</small></th>
      <th class="n">청구 후 해지비율<small>청구 계약건 대비</small></th>
      <th class="n">보상(보험금) 민원<small>보유계약 십만 건당</small></th>
      <th class="n">{e(pay_label)}<small>기한 내 지급 비중</small></th>
    </tr>
  </thead>
  <tbody>
    {"".join(rows)}
  </tbody>
</table>
</div>"""

    # strips
    dist = _vals({k: (v["부지급률_E_pct"]) for k, v in (CLAIMS_AUTO if ds == "auto" else CLAIMS_LONG).items()}, AUTO_FIRMS if ds == "auto" else NONLIFE_FIRMS)
    hl = {}
    for t in q["top10"][:3]:
        kn = knia_name_of(t["name"])
        if kn in dist:
            hl[kn] = f'AI {t["rank"]}위 {kn} {fmt_pct(dist[kn])}'
    strip1 = strip_svg({k: dist[k] for k in dist}, list(dist), hl, avg["부지급률_E_pct"], f'업계평균 {fmt_pct(avg["부지급률_E_pct"])}',
                       aria=f"{head_label} 16개사 분포와 AI 상위 3곳")
    n_firms = len(dist)
    firm_word = f"{n_firms}개사" if ds != "auto" else f"{n_firms}개사(자동차 공시)"
    html_out = f"""
<div class="strip">{strip1}
  <div class="strip-legend">
    <span><span class="legend-dot red"></span>AI 상위 3곳의 공시 수치</span>
    <span><span class="legend-dot"></span>공시 대상 {firm_word}</span>
    <span><span class="legend-line"></span>업계평균</span>
    <span>점의 자리는 수치를 낮은 순으로 놓은 위치이며 순위가 아닙니다.</span>
  </div>
</div>"""
    return table, html_out


def gap_sentence(t, ds):
    """AI 순위 vs 공시 — 한 insurers 문장. 반환: (html, is_nonlife)"""
    name = t["name"]
    kn = knia_name_of(name)
    kind = kind_of(name)
    if kind != "nonlife" or not kn:
        why = {"life": "생명보험사로 손해보험협회 공시(부지급률·민원) 대상이 아닙니다",
               "platform": "보험 비교 플랫폼으로 공시 지표가 없습니다",
               "direct": "다이렉트 브랜드로 별도 공시가 없습니다(모회사 공시 참고)"}.get(kind, "공시 지표가 없습니다")
        return f'<p class="gap-text"><span class="lead">AI {t["rank"]}위 {e(name)} — 공시로 되물을 수 없는 곳.</span> {e(why)}.</p>', False

    rows = CLAIMS_AUTO if ds == "auto" else CLAIMS_LONG
    names = AUTO_FIRMS if ds == "auto" else NONLIFE_FIRMS
    row = rows.get(kn)
    if not row:
        return f'<p class="gap-text"><span class="lead">AI {t["rank"]}위 {e(name)} — 공시 지표가 없는 곳.</span> 손해보험협회 {("자동차" if ds == "auto" else "장기")} 공시 표에 이 회사가 없습니다.</p>', False
    avg = AVG_CLAIMS_AUTO if ds == "auto" else AVG_CLAIMS_LONG
    v = row["부지급률_E_pct"]
    diff = round(v - avg["부지급률_E_pct"], 2)
    pos = order_stat({k: r["부지급률_E_pct"] for k, r in rows.items()}, names, kn, lower_better=True)
    h = row["청구이후해지비율_H_pct"]
    hd = None if h is None else round(h - avg["청구이후해지비율_H_pct"], 2)
    civ = CIVIL.get(kn)
    pay = (PAY_AUTO.get(kn) if ds == "auto" else PAY_LONG.get(kn))
    parts = [f'<span class="lead">AI {t["rank"]}위 {e(name)} — {fmt_score(t["score"])}점({fmt_mentions(t["mentions"])}개 답변에서 언급).</span>']
    parts.append(
        f'공시 {("자동차" if ds == "auto" else "장기")} 부지급률은 <b>{fmt_pct(v)}</b>로 업계평균 {fmt_pct(avg["부지급률_E_pct"])}보다 <b>{fmt_pp(diff)}</b> {("높고" if diff > 0 else ("낮고" if diff < 0 else "같고"))}, '
        f'{n_firms_word(ds)} 중 <b>{ordinals_kr(pos[0], tie=pos[2])}</b>입니다.'
    )
    if h is not None:
        parts.append(f' 청구 후 해지비율은 <b>{fmt_pct(h)}</b>(업계평균 {fmt_pct(avg["청구이후해지비율_H_pct"])}).')
    else:
        parts.append(' 청구 후 해지비율은 원문 공시 표에서 공란입니다.')
    if civ:
        cv = civ["claim_type"]["cur_per_100k"]
        med = statistics.median([CIVIL[n]["claim_type"]["cur_per_100k"] for n in CIVIL_FIRMS])
        cpos = order_stat({k: c["claim_type"]["cur_per_100k"] for k, c in CIVIL.items()}, CIVIL_FIRMS, kn, lower_better=True)
        parts.append(f' 보상(보험금) 민원은 <b>{fmt_x(cv)}건</b>(십만 건당, 16개사 중앙값 {fmt_x(med)}건, {ordinals_kr(cpos[0], tie=cpos[2])}).')
    if pay and pay.get("신속지급_비율_D_pct") is not None:
        pavg = AVG_PAY_AUTO if ds == "auto" else AVG_PAY_LONG
        pdiff = round(pay["신속지급_비율_D_pct"] - pavg["신속지급_비율_D_pct"], 2)
        ppos = order_stat({k: r["신속지급_비율_D_pct"] for k, r in (PAY_AUTO if ds == "auto" else PAY_LONG).items()}, AUTO_FIRMS if ds == "auto" else NONLIFE_FIRMS, kn, lower_better=False)
        parts.append(f' 신속지급 비율은 <b>{fmt_pct(pay["신속지급_비율_D_pct"])}</b>(업계평균 {fmt_pct(pavg["신속지급_비율_D_pct"])}보다 {fmt_pp(pdiff)}, {ordinals_kr(ppos[0], higher=True, tie=ppos[2])}).')
    return '<p class="gap-text">' + "".join(parts) + "</p>", True


def n_firms_word(ds):
    return f"{len(AUTO_FIRMS)}개사" if ds == "auto" else f"{len(NONLIFE_FIRMS)}개사"


def domain_counts(q):
    c = {}
    for a in q["ai_answers"]:
        seen = set()
        for d in a.get("citations") or []:
            if d not in seen:
                c[d] = c.get(d, 0) + 1
                seen.add(d)
    return sorted(c.items(), key=lambda kv: (-kv[1], kv[0]))


def page_question(q):
    root = "../"
    slug = q["slug"]
    t1 = q["top10"][0]
    ds = "auto" if q["id"] == "auto" else "long"
    ds_label = "자동차보험 공시(자동차 탭)" if ds == "auto" else "장기보험 공시(장기 탭)"
    title = f'{q["text"]} — AI 추천 순위 vs 손해보험협회 공시 | 청구부터 묻는다'
    desc = (f'GenRank.com {META["edition"]} 에디션: 이 질문의 AI 1위는 {t1["name"]}({fmt_score(t1["score"])}점). '
            f'상위 10곳의 AI 점수와 손해보험협회 공시(부지급률·청구 후 해지비율·민원·지급기간)를 나란히 봅니다. 출처: GenRank.com')
    jsonld = {
        "@context": "https://schema.org", "@type": "QAPage",
        "mainEntity": {"@type": "Question", "name": q["text"],
                       "answerCount": 1,
                       "acceptedAnswer": {"@type": "Answer", "text": desc}},
        "url": f"{SITE_URL}/q/{slug}.html", "inLanguage": "ko-KR",
    }
    out = [head(title, desc, f"/q/{slug}.html", root, f"og-q-{q['id']}.png", jsonld, "article")]
    out.append(masthead(root, "questions"))
    out.append('<main id="main">')
    out.append(f"""
<div class="wrap">
  <nav class="crumb" aria-label="위치"><a href="{root}index.html">홈</a> / 보험 질문 / {q["order"]:02d} {e(q["short"])}</nav>
  <header class="qhead">
    <p class="kicker">질문 {q["order"]:02d} · {e(q["short"])}</p>
    <h1 class="display">{e(q["text"])}</h1>
    <div class="meta">
      <span>GenRank.com <b>에디션 {e(META["edition"])}</b> · {e(META["week_start_label"])} 측정 · 방법론 v{e(META["methodology_version"])}</span>
      <span>AI {len(META["panel"])}곳 · 답변 <b>{q["answers_measured"]}개</b> · 언급 브랜드 <b>{q["brands_in_answers"]}곳</b></span>
      <span>공시 기준 <b>{e(knia["claims"]["basis_label"])}</b> ({e(ds_label)})</span>
    </div>
  </header>
  <div class="split">
    <main>
""")

    # 01 AI answer
    rails = "".join(
        f'<div class="rail{" on" if t["rank"] <= 3 else ""}"><span class="lbl">{t["rank"]}위 {e(t["name"])}</span>'
        f'<span class="track"><span class="bar" style="display:block;width:{max(2, t["score"] / max(1, q["top10"][0]["score"]) * 100):.1f}%"></span></span>'
        f'<span class="val">{fmt_score(t["score"])}</span></div>'
        for t in q["top10"][:5]
    )
    arows = []
    for t in q["top10"]:
        arows.append(
            f'<div class="airow{" top" if t["rank"] <= 3 else ""}"><span class="r">{t["rank"]}</span>'
            f'<span class="nm">{ins_link(t["name"], root)}<span class="sub">{e(kind_short(t["name"]))}</span></span>'
            f'<span class="mt">{e(fmt_mentions(t["mentions"]))} 답변</span>'
            f'<span class="sc">{fmt_score(t["score"])}<small>±{fmt_x(t["ci"])}</small></span></div>'
        )
    out.append(f"""
      <section class="block" style="padding-top:30px">
        <h2><span class="no">01 — AI가 답한 것</span>GenRank.com 순위 · 상위 10곳</h2>
        <p class="sub">이 질문에서 GenRank.com 점수가 높은 순입니다. 2026-12-20 주의 점수이며, ±는 표본이 충분할 때 표시하는 95% 신뢰구간입니다. 질문 하나의 수치는 브랜드마다 답변 최대 24개에 기대므로 흐름 참고용입니다.</p>
        <div class="block-body">
          <div style="margin-bottom:18px">{rails}</div>
          <div class="ailist">
            <div class="airow head"><span>순위</span><span>브랜드</span><span class="mt" style="text-align:right">언급 답변</span><span class="sc" style="text-align:right">점수</span></div>
            {"".join(arows)}
          </div>
          <p class="small" style="margin-top:12px"><a href="{e(q["genrank_url"])}" rel="noopener" target="_blank">GenRank.com에서 이 질문 원문과 AI별 답변 보기 →</a></p>
        </div>
      </section>
""")

    # 02 disclosure
    table, strip = ledger_top10(q)
    out.append(f"""
      <section class="block">
        <h2><span class="no">02 — 공시가 말한 것</span>손해보험협회 공시 수치</h2>
        <p class="sub">AI가 상위 10곳으로 꼽은 회사들의 공시 수치입니다. 회사마다 상품 구성이 달라 단순 비교로 지급 성향을 판단하기에는 한계가 있습니다. 이 표는 순위를 매기지 않습니다.</p>
        <div class="block-body">
          {table}
          {strip}
          <p class="tiny" style="margin-top:8px">출처: 손해보험협회 소비자포털 <a href="{e(knia["claims"]["source_url"])}" rel="noopener" target="_blank">보험금 부지급률/청구 후 해지비율</a>({e(knia["claims"]["basis_label"])}, {e(knia["claims"]["basis_period"])}) · <a href="{e(knia["civil"]["source_url"])}" rel="noopener" target="_blank">민원건수</a>({e(knia["civil"]["basis_label"])}) · <a href="{e(knia["payment_speed"]["source_url"])}" rel="noopener" target="_blank">보험금 지급기간</a>({e(knia["payment_speed"]["basis_label"])}). ‘공란’은 원문 공시 표에 값이 없음(KB손보 자동차 해지비율).</p>
        </div>
      </section>
""")

    # 03 gap
    gap_rows = []
    highlight_for_strip = {}
    for t in q["top10"][:3]:
        txt, is_nonlife = gap_sentence(t, ds)
        gap_rows.append(
            f'<div class="gap-row"><div class="gap-rank"><span class="big">{t["rank"]}위</span> <span class="co">{ins_link(t["name"], root)}</span>'
            f'<span class="ai">AI 점수 {fmt_score(t["score"])} · {e(t["mentions"])} 답변</span></div>{txt}</div>'
        )
    if q["id"] in ("life",):
        gap_note = '<div class="notice"><span class="stamp">공시 공백</span><b>AI가 고른 상위 3곳은 모두 생명보험사입니다.</b> 손해보험협회 공시(부지급률·민원)는 손해보험사만 다루므로 이 질문은 공시로 되물을 수 없습니다. 생명보험협회 경영공시실·금융감독원 자료는 이 MVP의 다음 단계입니다.</div>'
    elif q["id"] == "claim":
        gap_note = '<div class="notice"><span class="stamp">이 서비스가 아니면 보기 어려운 것</span>보험금 청구를 직접 묻는 질문은 <b>7개 중 1개</b>. 그 질문에서 AI 1위인 KB손보의 장기 부지급률은 1.23%로 업계평균(1.20%)과 0.03%p 차이이고, 민원(보상) 환산건수는 5.31건입니다. AI 답변은 “청구를 잘 준다”를 <b>소비자 포털·블로그·언론 기사</b>에서 읽었습니다(아래 04).</div>'
    else:
        gap_note = ""
    out.append(f"""
      <section class="block">
        <h2><span class="no">03 — AI 1위 vs 공시</span>같은 회사를 두 데이터로 겹쳐 보기</h2>
        <p class="sub">AI 상위 3곳을 {e(ds_label)} 수치로 되묻습니다. “n번째로 낮음·높음”은 16개사(자동차는 11개사) 수치를 낮은 순·높은 순으로 놓은 자리이며 순위가 아닙니다.</p>
        <div class="block-body">
          {gap_note}
          <div class="gap">{"".join(gap_rows)}</div>
        </div>
      </section>
""")

    # 04 citations
    cites = "".join(f'<div><span>{e(t["label"])}</span><b>{t["answers"]}건</b></div>' for t in snap["citation_types"]["types"])
    dc = domain_counts(q)
    cloud = "".join(f'<span>{e(d)}<b>{c}</b></span>' for d, c in dc[:16])
    ans_rows = []
    model_name = {p["id"]: p["name"] + ((" " + p["variant"]) if p.get("variant") else "") for p in META["panel"]}
    for a in q["ai_answers"]:
        if a.get("note") == "이 답변에는 브랜드나 업체 이름이 나오지 않았습니다.":
            brands_html = '<p class="none">이 답변에는 브랜드나 업체 이름이 나오지 않았습니다.</p>'
        else:
            brands_html = '<ol>' + "".join(f'<li><span>{e(b)}</span></li>' for b in a["brands"]) + '</ol>'
        exc = ""
        if a.get("excluded"):
            exc = '<div class="exc"><h5>브랜드·업체가 아닌 항목(제외)</h5>' + "".join(f"<span>{e(x)}</span>" for x in a["excluded"]) + "</div>"
        note = f'<p class="tiny" style="margin-top:8px">{e(a["note"])}</p>' if a.get("note") and a["note"] != "이 답변에는 브랜드나 업체 이름이 나오지 않았습니다." else ""
        cit_list = ", ".join(a.get("citations") or []) or "인용 목록 없음"
        total_txt = f'답변에 나온 이름 {a["names_total"]}개 중 {len(a["brands"])}개 표시' if a["names_total"] > len(a["brands"]) else f'답변에 나온 이름 {a["names_total"]}개'
        ans_rows.append(f"""
        <details class="ans">
          <summary><span><span class="mname">{e(model_name.get(a["model_id"], a["model_id"]))}</span> <span class="mw">· 가중치 {a["weight_pct"]}% · {e(total_txt)}</span></span><span class="plus">답변 펼치기</span></summary>
          <div class="ans-body">
            <div><h5>답변에 나온 이름(나온 순서)</h5>{brands_html}{exc}{note}</div>
            <div><h5>이 답변이 인용한 출처</h5><ul class="cites"><li>{e(cit_list)}</li></ul></div>
          </div>
        </details>""")
    out.append(f"""
      <section class="block">
        <h2><span class="no">04 — AI는 근거로 무엇을 읽었나</span>인용 출처와 AI별 답변</h2>
        <p class="sub">이 질문의 답변이 인용한 사이트와, AI 서비스별로 실제 받은 답변입니다. 인용 출처 유형은 이번 주 모든 질문 답변을 합친 GenRank.com 집계입니다.</p>
        <div class="block-body">
          <h3 style="font-size:12px;letter-spacing:.12em;color:var(--muted);text-transform:uppercase;font-weight:600;margin-bottom:4px">이 질문 답변이 인용한 사이트(도메인 · 인용한 AI 서비스 수)</h3>
          <div class="domain-cloud">{cloud or '<span>수집된 인용 목록 없음</span>'}</div>
          <h3 style="font-size:12px;letter-spacing:.12em;color:var(--muted);text-transform:uppercase;font-weight:600;margin:22px 0 4px">이번 주 보험 카테고리 인용 출처 유형</h3>
          <div class="cit-types">{cites}</div>
          <h3 style="font-size:12px;letter-spacing:.12em;color:var(--muted);text-transform:uppercase;font-weight:600;margin:24px 0 0">AI 서비스별 답변 ({e(META["week_start_label"])} 측정 · 가중치 순)</h3>
          <div style="border-top:1.5px solid var(--ink)">{"".join(ans_rows)}</div>
        </div>
      </section>
""")

    # 05 trend
    trend_html = ""
    if q.get("trend_4w"):
        tw = q["trend_4w"]
        cols = "".join(f'<span class="h">{e(w[5:])}</span>' for w in tw["weeks"])
        trows = []
        for r in tw["rows"]:
            cells = "".join(f'<span class="{"now" if i == len(r["ranks"]) - 1 else ("missing" if v is None else ("zero" if v > 10 else ""))}">{v if v is not None else "–"}</span>' for i, v in enumerate(r["ranks"]))
            trows.append(f'<span class="nm">{e(r["name"])}</span>{cells}')
        trend_html = f"""<div class="trend"><span class="h" style="text-align:left">브랜드</span>{cols}{"".join(trows)}</div>
        <p class="tiny" style="margin-top:8px">GenRank.com 질문 페이지의 최근 4주 순위(2026-49~2026-52). ‘–’는 그 주 순위권 밖.</p>"""
    else:
        trend_html = '<p class="small">이 질문의 4주 순위 표는 공개 페이지 캐시에서 수집하지 못했습니다. 라이브 API(<code>scripts/fetch_genrank.py</code>)로 갱신하면 채워집니다.</p>'
    out.append(f"""
      <section class="block">
        <h2><span class="no">05 — 지난주와 달라졌나</span>최근 4주 순위</h2>
        <div class="block-body">{trend_html}</div>
      </section>
    </main>
""")

    # aside
    claim_link = ""
    if q["id"] != "claim":
        cmp_url = f"{root}compare.html?a={INS_BY_NAME.get(q['top10'][0]['name'], {}).get('id', 'kb-insurance')}&b={INS_BY_NAME.get(q['top10'][1]['name'], {}).get('id', 'hyundai-marine')}"
        claim_link = f'<a href="{cmp_url}">이 질문 1·2위 2사 대조 →</a>'
    out.append(f"""
    <aside class="aside" aria-label="각주와 출처">
      <h4>각주 · 출처</h4>
      <dl>
        <dt>측정 주</dt><dd>GenRank.com 에디션 {e(META["edition"])} · {e(META["week_start_label"])} 측정 · 한국어 지수는 매주 일요일 00:00(KST) 시작 · 방법론 v{e(META["methodology_version"])}</dd>
        <dt>공시 기준</dt><dd>부지급률·청구 후 해지비율·지급기간: {e(knia["claims"]["basis_label"])}({e(knia["claims"]["basis_period"])}) · 민원건수: {e(knia["civil"]["basis_label"])}({e(knia["civil"]["basis_period"])})</dd>
        <dt>비교 한계</dt><dd>부지급률은 건수 기준이고 회사별 상품 구성이 달라, 단순 비교로 지급 성향을 판단하기엔 한계가 있습니다. 청구 후 해지 사유도 공시에 없습니다.</dd>
      </dl>
      <ul class="foot">
        <li>GenRank.com 점수는 AI가 브랜드를 언급한 빈도·순서를 합산한 값으로 품질이나 판매 순위가 아닙니다.</li>
        <li>AI 답변은 각 AI 서비스가 만든 것으로 사실과 다를 수 있고, GenRank.com의 의견이 아닙니다.</li>
        <li>이 페이지는 보험사를 추천하거나 순위를 매기지 않습니다.</li>
      </ul>
      <div class="links">
        <a href="{e(q["genrank_url"])}" rel="noopener" target="_blank">GenRank.com 질문 원문 →</a>
        <a href="{e(META["category_url"])}" rel="noopener" target="_blank">GenRank.com 보험 카테고리 →</a>
        <a href="{e(knia["claims"]["source_url"])}" rel="noopener" target="_blank">손해보험협회 부지급률 공시 →</a>
        <a href="{e(knia["civil"]["source_url"])}" rel="noopener" target="_blank">손해보험협회 민원건수 공시 →</a>
        {claim_link}
      </div>
      <p class="tiny" style="margin-top:16px">출처: GenRank.com<br>손해보험협회 소비자포털 공시</p>
    </aside>
  </div>
""")

    # pager
    idx = QUESTIONS.index(q)
    prev_q = QUESTIONS[idx - 1] if idx > 0 else None
    next_q = QUESTIONS[idx + 1] if idx < len(QUESTIONS) - 1 else None
    pager = ['<nav class="pager" aria-label="다른 질문">']
    if prev_q:
        pager.append(f'<a href="{e(prev_q["slug"])}.html"><span>← 질문 {prev_q["order"]:02d}</span><strong>{e(prev_q["text"])}</strong></a>')
    else:
        pager.append(f'<a href="{root}index.html"><span>← 처음으로</span><strong>보험 질문 7개 전체 보기</strong></a>')
    if next_q:
        pager.append(f'<a href="{e(next_q["slug"])}.html"><span>질문 {next_q["order"]:02d} →</span><strong>{e(next_q["text"])}</strong></a>')
    else:
        pager.append(f'<a href="{root}compare.html"><span>다음 →</span><strong>두 회사 나란히 대조하기</strong></a>')
    pager.append("</nav>")
    out.append("".join(pager))
    out.append("</div></main>")
    out.append(footer(root))
    return "".join(out)


# ────────────────────────────────────────────────────── insurer page ──
def page_insurer(ins):
    root = "../"
    iid = ins["id"]
    name = ins["name"]
    kn = ins.get("knia_name")
    typ = ins["type"]
    title = f'{name} — AI 추천 프로필과 손해보험협회 공시 | 청구부터 묻는다'
    desc = (f'GenRank.com 보험 카테고리 {ins["category_rank"]}위({fmt_score(ins["category_score"])}점, 80곳 중)인 {name}의 '
            f'AI 추천 프로필(9주 추이·질문별 순위·AI 서비스별 언급)과 손해보험협회 공시 지표를 나란히 봅니다. 출처: GenRank.com')
    jsonld = {
        "@context": "https://schema.org", "@type": "WebPage",
        "name": title, "url": f"{SITE_URL}/insurer/{iid}.html", "inLanguage": "ko-KR",
        "about": {"@type": "Organization", "name": name},
    }
    out = [head(title, desc, f"/insurer/{iid}.html", root, f"og-i-{iid}.png", jsonld, "article")]
    out.append(masthead(root, "insurers"))
    out.append('<main id="main">')
    out.append(f"""
<div class="wrap">
  <nav class="crumb" aria-label="위치"><a href="{root}index.html">홈</a> / <a href="{root}index.html#insurers">보험사 10</a> / {e(name)}</nav>
  <header class="ihead">
    <div>
      <p class="kicker">{e(ins["type_label"])} · 보험 카테고리 {ins["category_rank"]}위</p>
      <h1 class="display">{e(name)}</h1>
      <div class="kind">
        <span class="tag tag-ink">{e(ins["type_label"])}</span>
        <span class="tag">AI 질문 {len(ins["question_ranks"])}개에서 상위 10위</span>
        <span class="tag"><a href="{e(ins["genrank_entity_url"])}" rel="noopener" target="_blank">GenRank.com 브랜드 페이지 →</a></span>
        <a class="btn btn-sm" href="../index.html?company={e(ins["id"])}#claim-lab">이 회사 문의 확인표 만들기 →</a>
      </div>
    </div>
    <div class="rankbox">
      <div class="rk">{ins["category_rank"]}<small> / 80곳</small></div>
      <div class="sc">보험 카테고리 점수 <b>{fmt_score(ins["category_score"])}</b> · 에디션 {e(META["edition"])}</div>
    </div>
  </header>

  <div class="profile">
    <section class="pcol" aria-label="AI 추천 프로필">
      <h2>AI 추천 프로필 <small>GenRank.com · 2026-52</small></h2>
      <p class="cap">최근 9주 보험 카테고리 순위(전체 브랜드 {META["brands_total"]}곳 기준). 점수는 질문 7개 점수의 합산으로 상한이 없습니다.</p>
      <div style="margin-top:10px">{trend_polyline(ins["trend_9w"]["weeks"], ins["trend_9w"]["ranks"])}</div>
      <div class="trend" style="grid-template-columns:64px repeat(9,minmax(24px,1fr))">
        <span class="h" style="text-align:left">주차</span>{"".join(f'<span class="h">{w[5:]}</span>' for w in ins["trend_9w"]["weeks"])}
        <span class="nm">순위</span>{"".join(f'<span class="{"now" if i == 8 else ""}">{v}</span>' for i, v in enumerate(ins["trend_9w"]["ranks"]))}
      </div>
""")
    if ins["question_ranks"]:
        qrs = "".join(
            f'<a class="qr" href="{root}q/{e(x["question_slug"])}.html"><span class="qr-r">{x["rank"]}</span>'
            f'<span class="qr-t">{e(Q_BY_ID[x["question_id"]]["text"])} <span class="tag">{e(Q_BY_ID[x["question_id"]]["short"])}</span></span>'
            f'<span class="qr-s">{fmt_score(x["score"])}<small>{e(fmt_mentions(x["mentions"]))} 답변</small></span></a>'
            for x in sorted(ins["question_ranks"], key=lambda x: Q_BY_ID[x["question_id"]]["order"])
        )
        out.append(f'<h2 style="margin-top:28px">질문별 AI 순위 <small>상위 10위에 오른 질문</small></h2><div style="margin-top:6px">{qrs}</div>')
    else:
        out.append('<p class="cap" style="margin-top:16px">7개 질문 상위 10위 안에 오른 질문이 없습니다.</p>')
    # AI mentions
    surf = META["panel"]
    mrows = "".join(
        f'<div class="mrow"><span>{e(surf[i]["name"])}</span><span class="mtrack"><span class="mbar" style="display:block;width:{ins["ai_mentions_4w"]["surfaces"][i] / ins["ai_mentions_4w"]["answers"] * 100:.1f}%"></span></span><span class="mv">{ins["ai_mentions_4w"]["surfaces"][i]}/{ins["ai_mentions_4w"]["answers"]}</span></div>'
        for i in range(len(surf))
    )
    out.append(f"""
      <h2 style="margin-top:28px">AI 서비스별 언급 <small>최근 4주(2026-49~52) · 답변 {ins["ai_mentions_4w"]["answers"]}개 중</small></h2>
      <div class="mentions" style="grid-template-columns:1fr">{mrows}</div>
      <p class="cap">GenRank.com 카테고리 페이지의 ‘AI 서비스별 언급’ 표 값입니다. 숫자는 AI 서비스마다 최근 4주 답변 {ins["ai_mentions_4w"]["answers"]}개 중 이 브랜드를 언급한 답변 수입니다.</p>
    </section>

    <section class="pcol" aria-label="손해보험협회 공시">
      <h2>공시 지표 <small>손해보험협회 소비자포털</small></h2>
""")
    if typ == "nonlife" and kn:
        cl = CLAIMS_LONG.get(kn)
        ca = CLAIMS_AUTO.get(kn)
        civ = CIVIL.get(kn)
        pl = PAY_LONG.get(kn)
        pa = PAY_AUTO.get(kn)

        def d_order(values, names, key, lower=True):
            pos = order_stat(values, names, key, lower_better=lower)
            return pos

        long_dist = {k: v["부지급률_E_pct"] for k, v in CLAIMS_LONG.items()}
        auto_dist = {k: v["부지급률_E_pct"] for k, v in CLAIMS_AUTO.items()}
        pos_l = order_stat(long_dist, NONLIFE_FIRMS, kn, True)
        pos_a = order_stat(auto_dist, AUTO_FIRMS, kn, True) if kn in auto_dist else None
        hpos = order_stat({k: v["청구이후해지비율_H_pct"] for k, v in CLAIMS_LONG.items() if v["청구이후해지비율_H_pct"] is not None},
                          [k for k, v in CLAIMS_LONG.items() if v["청구이후해지비율_H_pct"] is not None], kn, True)
        cpos = order_stat({k: c["claim_type"]["cur_per_100k"] for k, c in CIVIL.items()}, CIVIL_FIRMS, kn, True)
        tpos = order_stat({k: c["total"]["cur_per_100k"] for k, c in CIVIL.items()}, CIVIL_FIRMS, kn, True)
        ppos = order_stat({k: v["신속지급_비율_D_pct"] for k, v in PAY_LONG.items()}, NONLIFE_FIRMS, kn, False)
        cmed = statistics.median([CIVIL[n]["claim_type"]["cur_per_100k"] for n in CIVIL_FIRMS])
        tmed = statistics.median([CIVIL[n]["total"]["cur_per_100k"] for n in CIVIL_FIRMS])

        strip = strip_svg(long_dist, NONLIFE_FIRMS, {kn: f"{kn} {fmt_pct(cl['부지급률_E_pct'])}"},
                          AVG_CLAIMS_LONG["부지급률_E_pct"], f'업계평균 {fmt_pct(AVG_CLAIMS_LONG["부지급률_E_pct"])}',
                          aria=f"{kn} 장기 부지급률 위치")
        out.append(f"""
      <p class="cap">공시 기준: 부지급률·청구 후 해지비율·지급기간 {e(knia["claims"]["basis_label"])}, 민원 {e(knia["civil"]["basis_label"])}. 공시는 손해보험사 16곳(자동차는 11곳) 기준입니다.</p>
      <div class="kpi">
        <div><div class="k">장기 부지급률</div><div class="v">{fmt_pct(cl["부지급률_E_pct"])}</div><div class="d">업계평균 {fmt_pct(AVG_CLAIMS_LONG["부지급률_E_pct"])} 대비 <b>{fmt_pp(round(cl["부지급률_E_pct"] - AVG_CLAIMS_LONG["부지급률_E_pct"], 2))}</b> · 16개사 중 <b>{ordinals_kr(pos_l[0], tie=pos_l[2])}</b></div></div>
        <div><div class="k">청구 후 해지비율</div><div class="v">{fmt_pct(cl["청구이후해지비율_H_pct"])}</div><div class="d">업계평균 {fmt_pct(AVG_CLAIMS_LONG["청구이후해지비율_H_pct"])} 대비 <b>{fmt_pp(round(cl["청구이후해지비율_H_pct"] - AVG_CLAIMS_LONG["청구이후해지비율_H_pct"], 2))}</b> · <b>{ordinals_kr(hpos[0], tie=hpos[2])}</b></div></div>
        <div><div class="k">보상(보험금) 민원 환산</div><div class="v">{fmt_x(civ["claim_type"]["cur_per_100k"])}<small>건 / 십만 건</small></div><div class="d">전분기 {fmt_x(civ["claim_type"]["prev_per_100k"])}건 → 당분기 · 16개사 중앙값 {fmt_x(cmed)}건 · <b>{ordinals_kr(cpos[0], tie=cpos[2])}</b></div></div>
        <div><div class="k">전체 민원 환산</div><div class="v">{fmt_x(civ["total"]["cur_per_100k"])}<small>건 / 십만 건</small></div><div class="d">전분기 {fmt_x(civ["total"]["prev_per_100k"])}건 · 16개사 중앙값 {fmt_x(tmed)}건 · <b>{ordinals_kr(tpos[0], tie=tpos[2])}</b></div></div>
        <div><div class="k">신속지급 비율(장기)</div><div class="v">{fmt_pct(pl["신속지급_비율_D_pct"])}</div><div class="d">업계평균 {fmt_pct(AVG_PAY_LONG["신속지급_비율_D_pct"])} · <b>{ordinals_kr(ppos[0], higher=True, tie=ppos[2])}</b> · 신속지급 평균 {fmt_x(pl["신속지급_평균기간_C_일"])}일</div></div>
        <div><div class="k">추가소요 지급 비율(장기)</div><div class="v">{fmt_pct(pl["추가소요_비율_H_pct"])}</div><div class="d">업계평균 {fmt_pct(AVG_PAY_LONG["추가소요_비율_H_pct"])} · 초과 시 평균 {fmt_x(pl["추가소요_평균기간_G_일"])}일</div></div>
      </div>
      {strip}
      <div class="strip-legend">
        <span><span class="legend-dot red"></span>{e(kn)} 장기 부지급률</span>
        <span><span class="legend-dot"></span>손해보험사 16곳</span>
        <span><span class="legend-line"></span>업계평균</span>
        <span>점의 자리는 수치를 낮은 순으로 놓은 위치이며 순위가 아닙니다.</span>
      </div>
""")
        auto_block = ""
        if ca:
            auto_block = f"""
      <div class="ledger-wrap" style="margin-top:22px">
        <table class="ledger">
          <caption>자동차보험 공시({e(knia["claims"]["basis_label"])}) — {e(kn)}</caption>
          <thead><tr><th>지표</th><th class="n">값</th><th class="n">업계평균</th><th class="n">16개사 중 위치</th></tr></thead>
          <tbody>
            <tr><td>부지급률</td><td class="n strong">{fmt_pct(ca["부지급률_E_pct"])}</td><td class="n">{fmt_pct(AVG_CLAIMS_AUTO["부지급률_E_pct"])}</td><td class="n">{ordinals_kr(pos_a[0], tie=pos_a[2]) if pos_a else "—"}</td></tr>
            <tr><td>청구 후 해지비율</td><td class="n strong">{fmt_pct(ca["청구이후해지비율_H_pct"]) if ca["청구이후해지비율_H_pct"] is not None else "공란"}</td><td class="n">{fmt_pct(AVG_CLAIMS_AUTO["청구이후해지비율_H_pct"])}</td><td class="n">—</td></tr>
            <tr><td>신속지급 비율</td><td class="n strong">{fmt_pct(pa["신속지급_비율_D_pct"]) if pa else "—"}</td><td class="n">{fmt_pct(AVG_PAY_AUTO["신속지급_비율_D_pct"])}</td><td class="n">—</td></tr>
            <tr><td>신속지급 평균기간</td><td class="n strong">{fmt_x(pa["신속지급_평균기간_C_일"]) if pa else "—"}일</td><td class="n">{fmt_x(AVG_PAY_AUTO["신속지급_평균기간_C_일"])}일</td><td class="n">—</td></tr>
          </tbody>
        </table>
      </div>"""
        else:
            auto_block = '<p class="cap" style="margin-top:18px">자동차보험 공시 표에는 이 회사가 없습니다(자동차보험 공시 대상 아님).</p>'
        out.append(auto_block)
        out.append(f"""
      <ul class="foot" style="margin-top:18px;display:grid;gap:8px">
        <li class="tiny">출처: <a href="{e(knia["claims"]["source_url"])}" rel="noopener" target="_blank">손해보험협회 부지급률·청구 후 해지비율 공시</a> · <a href="{e(knia["civil"]["source_url"])}" rel="noopener" target="_blank">민원건수 공시</a> · <a href="{e(knia["payment_speed"]["source_url"])}" rel="noopener" target="_blank">보험금 지급기간 공시</a></li>
        <li class="tiny">부지급률은 직전 3개 회계연도의 신계약 중 해당 반기에 청구·심사가 완료된 건 기준(건수 기준)입니다. 회사마다 상품 구성이 달라 단순 비교로 지급 성향을 판단하기에는 한계가 있습니다.</li>
        <li class="tiny">‘위치’는 16개사(자동차 11개사) 수치를 낮은 순·높은 순으로 놓은 자리일 뿐 순위가 아닙니다. 이 페이지는 보험사를 추천하지 않습니다.</li>
      </ul>
""")
    elif typ == "life":
        out.append(f"""
      <div class="notice"><span class="stamp">공시 범위 밖</span><b>{e(name)}은(는) 생명보험사입니다.</b> 손해보험협회 공시(보험금 부지급률·청구 후 해지비율·민원·지급기간)는 손해보험사만 다룹니다. 생명보험협회 경영공시실·금융감독원 핵심 경영정보의 생보사 지표는 이 MVP의 다음 단계이며, 이 화면에는 넣지 않았습니다.</div>
      <p class="cap" style="margin-top:16px">그래서 이 회사는 AI 추천 프로필만 보여 줍니다. AI가 생명보험사 질문(종신보험·암보험·신뢰)에서 이 회사를 꼽았더라도, 손해보험협회 공시로는 되물을 수 없습니다.</p>
      <p class="small" style="margin-top:14px"><a href="https://www.klia.or.kr" rel="noopener" target="_blank">생명보험협회 공시실 →</a> · <a href="https://www.fss.or.kr" rel="noopener" target="_blank">금융감독원 →</a></p>
""")
    else:  # platform
        out.append(f"""
      <div class="notice"><span class="stamp">보험사 아님</span><b>{e(name)}은(는) 보험사가 아닌 보험 비교 플랫폼입니다.</b> 손해보험협회의 부지급률·민원 공시 대상이 아니어서 공시 수치가 없습니다. AI가 가입 질문에서 이 이름을 꼽더라도, 그것은 보험사의 청구 성적과는 다른 층위입니다.</div>
      <p class="cap" style="margin-top:16px">GenRank.com 보험 카테고리 {ins["category_rank"]}위 · {fmt_score(ins["category_score"])}점. 질문별 순위: {", ".join(f'{Q_BY_ID[x["question_id"]]["short"]} {x["rank"]}위({fmt_score(x["score"])})' for x in ins["question_ranks"]) or "없음"}.</p>
""")
    out.append("""    </section>
  </div>
""")
    # compare links
    others = [o for o in INSURERS if o["id"] != iid][:3]
    cmp_pairs = [o for o in [INS_BY_ID["kb-insurance"], INS_BY_ID["hyundai-marine"], INS_BY_ID["samsung-fire"], INS_BY_ID["db-insurance"]] if o["id"] != iid][:3]
    cmp_links = "".join(
        f'<a class="btn btn-ghost btn-sm" href="{root}compare.html?a={iid}&b={o["id"]}">{e(name)} vs {e(o["name"])}</a>'
        for o in cmp_pairs
    )
    out.append(f"""
  <section class="block">
    <h2><span class="no">2사 대조</span>다른 회사와 나란히 보기</h2>
    <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px">{cmp_links}</div>
  </section>
</div></main>
""")
    out.append(footer(root))
    return "".join(out)


# ───────────────────────────────────────────────────────── compare/card ──
def insurer_options(selected=None):
    opts = []
    for i in sorted(INSURERS, key=lambda x: x["category_rank"]):
        sel = " selected" if i["id"] == selected else ""
        opts.append(f'<option value="{e(i["id"])}"{sel}>{e(i["name"])} — {e(i["type_label"])} · 종합 {i["category_rank"]}위</option>')
    return "".join(opts)


def page_compare():
    root = ""
    title = "2사 대조 — AI가 말한 것과 공시가 말한 것 | 청구부터 묻는다"
    desc = ("두 보험사의 GenRank.com AI 추천 순위·점수와 손해보험협회 공시(부지급률·청구 후 해지비율·민원·지급기간)를 "
            "나란히 놓고 차이를 봅니다. 각 숫자에 기준 기간과 출처 링크. 출처: GenRank.com")
    out = [head(title, desc, "/compare.html", root, "og-compare.png", None)]
    out.append(masthead(root, "compare"))
    out.append(f"""
<main id="main" class="wrap">
  <header class="page-head">
    <p class="kicker">2사 대조 · AI가 말한 것 / 공시가 말한 것</p>
    <h1 class="display">두 회사를 나란히 놓고,<br>같은 숫자로 되묻습니다.</h1>
    <p>왼쪽 ‘AI가 말한 것’은 GenRank.com 보험 카테고리({e(META["edition"])} 에디션, {e(META["week_start_label"])} 측정)의 순위·점수이고, 오른쪽 ‘공시가 말한 것’은 손해보험협회 공개 공시({e(knia["claims"]["basis_label"])}·{e(knia["civil"]["basis_label"])})입니다. 어느 쪽도 ‘청구 잘하는 보험사 순위’가 아닙니다.</p>
  </header>
  <div class="controls">
    <div class="field"><label for="sel-a">보험사 A</label><select id="sel-a">{insurer_options("kb-insurance")}</select></div>
    <div class="vs" aria-hidden="true">대</div>
    <div class="field"><label for="sel-b">보험사 B</label><select id="sel-b">{insurer_options("hyundai-marine")}</select></div>
  </div>
  <div id="compare-body" aria-live="polite"></div>
  <p class="cmp-foot">비교 한계: 부지급률은 직전 3개 회계연도의 신계약 중 해당 반기에 청구·심사가 완료된 건 기준(건수 기준)이고, 회사마다 상품 구성이 다릅니다. 청구 후 해지 사유는 공시에 나오지 않습니다. 손해보험협회 공시는 손해보험사(16곳, 자동차 11곳)만 대상으로 하므로 생명보험사·비교 플랫폼은 공시 값이 ‘—’로 표시됩니다. ‘낮음/높음’은 16개사 수치를 정렬한 자리일 뿐 순위가 아닙니다. 출처: GenRank.com · 손해보험협회 소비자포털 공시.</p>
</main>
""")
    out.append(footer(root))
    return "".join(out)


WORRIES = [
    ("claim", "보험금 청구가 거절될까 봐", "청구를 했는데 부지급·감액 통지를 받을까 걱정된다", "가장 직접 묻는 질문이 있어요"),
    ("renewal", "갱신 때 보험료가 오를까 봐", "갱신 주기와 인상 폭을 미리 알고 싶다", "AI 질문에는 없어요"),
    ("surrender", "해지하면 돌려받을 게 적을까 봐", "해약환급금과 감액완납을 따져 보고 싶다", "AI 질문에는 없어요"),
    ("terms", "약관이 어려워 못 알아볼까 봐", "면책·대기기간·청구 서류를 확인하고 싶다", "AI 질문에는 없어요"),
    ("agent", "설계사 말만 믿게 될까 봐", "권유한 상품과 설명이 약관과 같은지 확인하고 싶다", "AI 질문에는 없어요"),
    ("complaint", "가입 후 민원·불만이 생길까 봐", "회사별 민원 흐름을 미리 보고 싶다", "AI 질문에는 없어요"),
]


def page_card():
    root = ""
    title = "내 질문 카드 — 내 걱정은 AI 질문 7개에 있을까? | 청구부터 묻는다"
    desc = ("내 걱정(청구 거절·갱신·해지·약관·설계사·민원)을 고르면 GenRank.com이 AI에게 묻는 보험 질문 7개 중 "
            "직접 묻는 질문이 몇 개인지 보여 주고, 고른 보험사의 공시 수치와 체크리스트를 카드 이미지로 저장합니다. 입력은 브라우저에만 저장됩니다. 출처: GenRank.com")
    out = [head(title, desc, "/card.html", root, "og-card.png", None)]
    out.append(masthead(root, "card"))
    qopts = "".join(
        f'<label class="qopt"><input type="radio" name="worry" value="{w[0]}"{" checked" if i == 0 else ""}><span class="box" aria-hidden="true"></span>'
        f'<span><span class="qt">{e(w[1])}</span><span class="qd">{e(w[2])} · {e(w[3])}</span></span></label>'
        for i, w in enumerate(WORRIES)
    )
    out.append(f"""
<main id="main" class="wrap">
  <header class="page-head">
    <p class="kicker">내 질문 카드 · 브라우저에만 저장</p>
    <h1 class="display">내 걱정은,<br>AI에게 묻는 질문 7개에 있을까?</h1>
    <p>내 걱정을 고르면 GenRank.com이 AI에게 묻는 보험 질문 7개 중 그 걱정을 직접 묻는 질문이 몇 개인지 보여 줍니다. 원하는 보험사를 고르면 AI 추천 순위와 손해보험협회 공시 수치를 한 장의 카드로 묶어 드립니다. 입력은 서버로 보내지 않고 이 브라우저(localStorage)에만 저장됩니다.</p>
  </header>
  <div class="card-grid">
    <form class="card-form" id="cardForm" onsubmit="return false">
      <h3>1 · 내 걱정은?</h3>
      <div class="qset" role="radiogroup" aria-label="내 걱정">{qopts}</div>
      <div class="grp">
        <h3>2 · 관심 있는 보험사 (선택)</h3>
        <div class="field" style="margin-top:10px">
          <label for="sel-ins">보험사</label>
          <select id="sel-ins"><option value="">고르지 않음</option>{insurer_options("kb-insurance")}</select>
        </div>
      </div>
      <div class="card-result" id="cardResult" aria-live="polite"></div>
    </form>
    <aside class="canvas-side" aria-label="공유 카드">
      <div class="canvas-frame">
        <canvas id="shareCanvas" width="1080" height="1350" role="img" aria-label="내 질문 카드 이미지 미리보기"></canvas>
      </div>
      <div class="canvas-actions">
        <button class="btn btn-sm" type="button" id="btnDownload">카드 이미지 저장 (PNG)</button>
        <button class="btn btn-ghost btn-sm" type="button" id="btnCopy">카드 문구 복사</button>
      </div>
      <p class="status" id="cardStatus"></p>
      <p class="tiny">카드에는 ‘출처: GenRank.com’과 손해보험협회 공시 기준이 함께 들어갑니다. 질문을 제안하고 싶다면 <a href="https://www.genrank.com/ko-kr/proposals" rel="noopener" target="_blank">GenRank.com 질문 제안 페이지 →</a></p>
    </aside>
  </div>
</main>
""")
    out.append(footer(root))
    return "".join(out)


def page_404():
    root = ""
    out = [head("페이지를 찾을 수 없습니다 | 청구부터 묻는다", "요청한 주소에 페이지가 없습니다. 홈에서 GenRank.com 보험 질문 7개와 보험사 10곳, 2사 대조, 내 질문 카드를 볼 수 있습니다.", "/404.html", root)]
    out.append(masthead(root))
    out.append("""<main id="main" class="wrap"><header class="page-head"><p class="kicker">404</p><h1 class="display">이 주소에는 페이지가 없습니다.</h1><p>홈에서 GenRank.com 보험 질문 7개와 보험사 10곳을 볼 수 있습니다.</p><p style="margin-top:18px"><a class="btn" href="index.html">홈으로 →</a></p></header></main>""")
    out.append(footer(root))
    return "".join(out)


# ───────────────────────────────────────────────────────────── write ──
def write(rel, content):
    p = APP / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")
    return p


def main():
    written = []
    # 정적 호스팅용 기본 config.js (server.py 는 이 경로를 동적으로 덮어쓴다)
    write("config.js", "window.__GENRANK_CONFIG__ = " + json.dumps({"live": False, "endpoint": None, "mode": "snapshot"}, ensure_ascii=False) + ";\n")

    # window globals for file:// and static hosting
    write("data/genrank_snapshot.js", "window.GENRANK_SNAPSHOT = " + json.dumps(snap, ensure_ascii=False) + ";\n")
    write("data/knia_disclosure.js", "window.KNIA_DISCLOSURE = " + json.dumps(knia, ensure_ascii=False) + ";\n")

    written.append(write("index.html", page_home()))
    for q in QUESTIONS:
        written.append(write(f"q/{q['slug']}.html", page_question(q)))
    for ins in INSURERS:
        written.append(write(f"insurer/{ins['id']}.html", page_insurer(ins)))
    written.append(write("compare.html", page_compare()))
    written.append(write("card.html", page_card()))
    written.append(write("404.html", page_404()))

    # robots + sitemap
    urls = [f"{SITE_URL}/index.html", f"{SITE_URL}/compare.html", f"{SITE_URL}/card.html"]
    urls += [f"{SITE_URL}/q/{q['slug']}.html" for q in QUESTIONS]
    urls += [f"{SITE_URL}/insurer/{i['id']}.html" for i in INSURERS]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        sm.append(f"  <url><loc>{html.escape(u)}</loc><lastmod>{BUILT_AT}</lastmod></url>")
    sm.append("</urlset>")
    write("sitemap.xml", "\n".join(sm) + "\n")
    write("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {SITE_URL}/sitemap.xml\n")
    print(f"built {len(written)} html files + sitemap.xml + robots.txt (SITE_URL={SITE_URL})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
