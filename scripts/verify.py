#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify.py — 산출물 자체 점검 (표준 라이브러리만)

  python3 scripts/verify.py

확인하는 것
  1) 필수 파일 존재 (index, q 7, insurer 10, compare, card, 404, robots, sitemap, data/*.js, adapter)
  2) 모든 HTML: <title> · meta description · og:image · canonical · 푸터의 '출처: GenRank.com'
  3) 내부 링크·자산(상대 경로)이 실제 파일로 이어짐
  4) sitemap URL → 파일 매핑
  5) 데이터 일관성: 질문 7 · 보험사 10 · 공시 16곳 · 핵심 수치(청구 1위 KB손보 55.7 ↔ 부지급률 1.23%)
  6) 화면(HTML)에 AXA가 등장하지 않음(중립성: 공시 JSON에만 수록)
  7) data/*.js 가 JSON과 동일
"""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

APP = Path(__file__).resolve().parent.parent
DATA = APP / "data"

problems = []
checks = 0


def ok(cond, msg):
    global checks
    checks += 1
    if not cond:
        problems.append(msg)


class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.meta = {}
        self.title = ""
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("a", "link") and a.get("href"):
            self.links.append(a["href"])
        if tag in ("script", "img") and a.get("src"):
            self.links.append(a["src"])
        if tag == "meta":
            k = a.get("name") or a.get("property")
            if k:
                self.meta[k] = a.get("content", "")
        if tag == "title":
            self._in_title = True

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data


def main():
    snap = json.loads((DATA / "genrank_snapshot.json").read_text(encoding="utf-8"))
    knia = json.loads((DATA / "knia_disclosure.json").read_text(encoding="utf-8"))

    # 1) files
    required = ["index.html", "compare.html", "card.html", "404.html", "robots.txt", "sitemap.xml",
                "config.js", "assets/style.css", "assets/site.js", "data/genrank_adapter.js",
                "data/genrank_snapshot.json", "data/genrank_snapshot.js",
                "data/knia_disclosure.json", "data/knia_disclosure.js",
                "assets/og/og-cover.png"]
    for r in required:
        ok((APP / r).exists(), f"missing file: {r}")
    ok(len(snap["questions"]) == 7, f"questions != 7 ({len(snap['questions'])})")
    ok(len(snap["insurers"]) == 10, f"insurers != 10 ({len(snap['insurers'])})")
    for q in snap["questions"]:
        ok((APP / "q" / f"{q['slug']}.html").exists(), f"missing question page: {q['slug']}")
        ok(len(q["top10"]) == 10, f"{q['id']}: top10 length {len(q['top10'])}")
        ok([t["rank"] for t in q["top10"]] == list(range(1, 11)), f"{q['id']}: ranks not 1..10")
    for ins in snap["insurers"]:
        ok((APP / "insurer" / f"{ins['id']}.html").exists(), f"missing insurer page: {ins['id']}")

    # 2) every html page
    html_files = sorted(list(APP.glob("*.html")) + list((APP / "q").glob("*.html")) + list((APP / "insurer").glob("*.html")))
    ok(len(html_files) == 22, f"html count {len(html_files)} != 22")
    for f in html_files:
        txt = f.read_text(encoding="utf-8")
        p = LinkParser()
        p.feed(txt)
        rel = f.relative_to(APP)
        ok(bool(p.title.strip()), f"{rel}: empty <title>")
        ok(len(p.meta.get("description", "")) >= 40, f"{rel}: description too short")
        ok(p.meta.get("og:image", "").startswith("http"), f"{rel}: og:image missing")
        ok("canonical" in txt, f"{rel}: canonical missing")
        ok("출처: GenRank.com" in txt, f"{rel}: footer credit missing")
        ok("config.js" in txt, f"{rel}: config.js script tag missing")
        ok("출처" in txt and "GenRank.com" in txt, f"{rel}: credit text")
        # neutrality: AXA not shown on screens
        ok("AXA" not in txt, f"{rel}: AXA appears on page (should stay in disclosure JSON only)")
        # internal links
        for href in p.links:
            if href.startswith(("http://", "https://", "mailto:", "tel:", "data:", "#", "javascript:")):
                continue
            target = href.split("#")[0].split("?")[0]
            if not target:
                continue
            resolved = (f.parent / target).resolve()
            try:
                resolved.relative_to(APP.resolve())
            except ValueError:
                problems.append(f"{rel}: link escapes app: {href}")
                continue
            ok(resolved.exists(), f"{rel}: broken link {href}")

    # 3) sitemap
    sm = (APP / "sitemap.xml").read_text(encoding="utf-8")
    locs = re.findall(r"<loc>(.*?)</loc>", sm)
    ok(len(locs) >= 19, f"sitemap urls {len(locs)}")
    # GitHub Pages 하위 경로(/claim-first/) 배포면 그 접두어를 떼고 파일을 찾는다.
    base_path = ""
    for loc in locs:
        u = urlparse(loc)
        if u.path.endswith("index.html"):
            base_path = u.path[: -len("index.html")].rstrip("/")
            break
    for loc in locs:
        path = urlparse(loc).path
        if base_path and path.startswith(base_path + "/"):
            path = path[len(base_path):]
        path = path.lstrip("/")
        ok((APP / path).exists(), f"sitemap url has no file: {loc}")
    ok("Sitemap:" in (APP / "robots.txt").read_text(encoding="utf-8"), "robots.txt sitemap line")

    # 4) data consistency
    rows = {r["knia_name"]: r["long"] for r in knia["claims"]["rows"]}
    avg = knia["claims"]["industry_avg"]["long"]
    claim_q = next(q for q in snap["questions"] if q["id"] == "claim")
    ok(claim_q["top10"][0]["name"] == "KB손보" and claim_q["top10"][0]["score"] == 55.7, "claim Q1 mismatch")
    ok(rows["KB손보"]["부지급률_E_pct"] == 1.23, "KB long denial rate mismatch")
    ok(avg["부지급률_E_pct"] == 1.2, "industry avg mismatch")
    # KB 자동차 해지비율 공란 유지
    kb_auto = next(r["auto"] for r in knia["claims"]["rows"] if r["knia_name"] == "KB손보")
    ok(kb_auto["청구이후해지비율_H_pct"] is None, "KB auto lapse rate should stay null")
    # 16 non-life
    ok(len(knia["claims"]["rows"]) == 16, "claims rows != 16")
    for ins in snap["insurers"]:
        if ins["type"] == "nonlife":
            ok(ins["knia_name"] in rows, f"insurer {ins['id']} knia_name not in disclosure")
    ok("AXA손보" in rows, "AXA row should be kept in disclosure JSON (neutral)")

    # claim page contains key sentence numbers
    ct = (APP / "q" / f"{claim_q['slug']}.html").read_text(encoding="utf-8")
    for needle in ["55.7", "1.23%", "1.20%", "5.31", "97.03%", "출처: GenRank.com", "보상(보험금)", "부지급률"]:
        ok(needle in ct or needle.replace(" ", "") in ct.replace(" ", ""), f"claim page missing {needle}")

    # 5) js wrappers equal json
    js_snap = (DATA / "genrank_snapshot.js").read_text(encoding="utf-8").strip()
    js_knia = (DATA / "knia_disclosure.js").read_text(encoding="utf-8").strip()
    ok(js_snap.startswith("window.GENRANK_SNAPSHOT = ") and js_snap.endswith(";"), "snapshot js wrapper")
    ok(json.loads(js_snap[len("window.GENRANK_SNAPSHOT = "):-1]) == snap, "snapshot js != json")
    ok(json.loads(js_knia[len("window.KNIA_DISCLOSURE = "):-1]) == knia, "knia js != json")

    print(f"checks: {checks}, problems: {len(problems)}")
    for p in problems:
        print("  ✗", p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
