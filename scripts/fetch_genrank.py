#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fetch_genrank.py — GenRank.com API v2 라이브 갱신 (표준 라이브러리만 사용)

  GENRANK_API_KEY=grk_... python3 scripts/fetch_genrank.py

환경변수만 넣으면 됩니다. 키는 화면·파일·로그에 절대 남기지 않으며, 이 스크립트는 키를 출력하지 않습니다.
(GenRank API v2 는 CORS 헤더가 없어 브라우저에서 직접 부를 수 없으므로 서버에서만 호출합니다.)

쓰는 API 경로 (모두 GET, Authorization: Bearer <key>, language=ko 필수)
  /runs?language=ko&weeks=3                         최신 완료 측정 주 확인
  /categories/services-financial-insurance/questions?language=ko&limit=200
  /questions/{slug}/history?language=ko&weeks=4     질문별 최근 4주 순위
  /questions/results?slugs=...&language=ko          질문별 AI 답변·엔티티·인용 (최대 50문항 일괄)
  /categories/services-financial-insurance/rankings?language=ko&limit=50
  /categories/services-financial-insurance/history?language=ko&weeks=9&top=10
  /categories/services-financial-insurance/citations?language=ko&limit=20&urls=0
  /entities/search?q=<브랜드>&language=ko&limit=5
  /entities/{id}/overview?language=ko

한도: 개발 트랙 키 기준 분당 30 · 하루 1,000 · 한 달 10,000 (2027-01-19까지).
이 스크립트는 요청 사이 2.2초 간격을 두고, 429 가 오면 Retry-After 만큼 기다립니다(최대 2회).
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
DATA = APP / "data"
BASE = "https://www.genrank.com/api/v2"
CATEGORY = "services-financial-insurance"
KST = timezone(timedelta(hours=9))

TYPE_LABEL = {
    "portal": "포털", "public": "공공", "media": "언론", "social": "소셜", "community": "커뮤니티",
    "directory": "리뷰 및 중개 플랫폼", "shopping": "쇼핑", "reference": "레퍼런스", "other": "그 외",
}


class ApiError(RuntimeError):
    pass


class Client:
    def __init__(self, key, sleep_between=2.2, verbose=True):
        if not key:
            raise ApiError("GENRANK_API_KEY 환경변수가 없습니다.")
        self._key = key
        self.sleep_between = sleep_between
        self.verbose = verbose
        self._last = 0.0
        self.calls = 0

    def get(self, path, **params):
        params.setdefault("language", "ko")
        url = f"{BASE}{path}?{urllib.parse.urlencode(params)}"
        for attempt in range(3):
            wait = self.sleep_between - (time.time() - self._last)
            if wait > 0:
                time.sleep(wait)
            req = urllib.request.Request(url, headers={
                "Authorization": f"Bearer {self._key}",
                "Accept": "application/json",
                "User-Agent": "claim-first-mvp/1.0 (GenRank hackathon 2027)",
            })
            self._last = time.time()
            self.calls += 1
            try:
                with urllib.request.urlopen(req, timeout=40) as res:
                    raw = res.read()
                    if res.headers.get("X-GenRank-Stale"):
                        if self.verbose:
                            print(f"  · stale read: {path} (computed {res.headers.get('X-GenRank-Stale')})")
                    return json.loads(raw.decode("utf-8"))
            except urllib.error.HTTPError as err:
                body = err.read().decode("utf-8", "replace")
                code = ""
                retry = 0
                try:
                    j = json.loads(body)
                    code = j.get("code", "")
                    retry = int(j.get("retry_after_seconds") or err.headers.get("Retry-After") or 0)
                except Exception:
                    pass
                if err.code in (429, 503) and attempt < 2:
                    sleep_s = min(max(retry, 2), 70)
                    if self.verbose:
                        print(f"  · {err.code} {code} on {path} — {sleep_s}s 뒤 재시도")
                    time.sleep(sleep_s)
                    continue
                raise ApiError(f"{path}: HTTP {err.code} {code} {body[:200]}")
            except urllib.error.URLError as err:
                raise ApiError(f"{path}: 네트워크 오류 {err}")
        raise ApiError(f"{path}: 재시도 끝에 실패")


def norm_text(s):
    return re.sub(r"[\s\?\.\!\,~'\"“”‘’]+", "", s or "")


# API v2 모델 ID(제공자/모델명) → 화면 패널 ID (meta.panel[].id)
MODEL_ID_TO_PANEL = {
    "anthropic/claude-haiku-5.5": "claude",
    "google/gemini-3.5-flash-lite": "gemini",
    "openai/gpt-6-luna": "chatgpt",
    "serpapi/google-ai-overview": "google_aio",
    "serpapi/naver-ai-mode": "naver_aitab",
    "serpapi/naver-ai-overview": "naver_briefing",
}


def panel_model_id(raw_id):
    if raw_id in MODEL_ID_TO_PANEL:
        return MODEL_ID_TO_PANEL[raw_id]
    low = (raw_id or "").lower()
    if "claude" in low:
        return "claude"
    if "gemini" in low:
        return "gemini"
    if "gpt" in low or "openai" in low:
        return "chatgpt"
    if "google-ai-overview" in low:
        return "google_aio"
    if "naver-ai-mode" in low:
        return "naver_aitab"
    if "naver-ai-overview" in low:
        return "naver_briefing"
    return raw_id


def week_code(date_str, anchor_date, anchor_code):
    """API의 week_start(날짜 2026-11-29)를 스냅샷의 에디션 코드(2026-49)로 바꾼다."""
    try:
        d = datetime.strptime(date_str[:10], "%Y-%m-%d")
        a = datetime.strptime(anchor_date[:10], "%Y-%m-%d")
        num = int(anchor_code.split("-")[1]) - int((a - d).days // 7)
        if 1 <= num <= 53:
            return f"{anchor_code.split('-')[0]}-{num:02d}"
    except Exception:
        pass
    return date_str[:10]


def week_label(date_str):
    try:
        d = datetime.strptime(date_str[:10], "%Y-%m-%d")
        return f"{d.year}년 {d.month}월 {d.day}일"
    except Exception:
        return date_str


def latest_completed_week(client):
    data = client.get("/runs", weeks=4)
    runs = [r for r in data.get("runs", []) if r.get("status") == "completed" and r.get("scope", "national") == "national"]
    runs.sort(key=lambda r: r.get("week_start", ""), reverse=True)
    if not runs:
        raise ApiError("/runs: 완료된 national 실행이 없습니다.")
    return runs[0].get("week_start")


def _model_weight_pct(models, model_id):
    for m in models:
        if m.get("model_id") == model_id:
            w = m.get("weight")
            if w is None:
                return None
            return round(w * 100) if w <= 1 else round(w)
    return None


def _pick_question(old_q, api_qs, idx=0):
    """이전 스냅샷의 질문 하나를 API 질문에 연결한다(슬러그 우선, 없으면 정규화한 문구)."""
    by_slug = {q.get("slug"): q for q in api_qs}
    if old_q.get("slug") in by_slug:
        return old_q, by_slug[old_q["slug"]]
    by_text = {norm_text(q.get("text")): q for q in api_qs}
    hit = by_text.get(norm_text(old_q.get("text")))
    if hit:
        return old_q, hit
    return old_q, None


def refresh_snapshot(api_key, out_path=None, sleep_between=2.2, verbose=True, build=True):
    """라이브 API로 스냅샷을 갱신하고 out_path(기본 data/genrank_snapshot.json)에 원자적으로 씁니다."""
    out_path = Path(out_path) if out_path else DATA / "genrank_snapshot.json"
    old = json.loads(out_path.read_text(encoding="utf-8"))
    snap = json.loads(json.dumps(old))  # deep copy
    client = Client(api_key, sleep_between=sleep_between, verbose=verbose)

    if verbose:
        print("1/6 최신 측정 주 확인…")
    week = latest_completed_week(client)

    if verbose:
        print("2/6 보험 질문 목록·질문별 4주 순위…")
    qlist = client.get(f"/categories/{CATEGORY}/questions", limit=200)
    # API는 은퇴한 질문(status=retired)까지 돌려준다 — 지금 측정 중인 질문만 쓴다.
    api_qs = [q for q in qlist.get("questions", []) if (q.get("status") or "active") == "active"]
    if not api_qs:
        raise ApiError("질문 목록이 비어 있습니다.")

    results_by_slug = {}
    slugs = [q["slug"] for q in api_qs]
    if verbose:
        print(f"3/6 질문별 AI 답변 일괄 조회 ({len(slugs)}문항 = 일일 한도 {len(slugs)}회 차감)…")
    bulk = client.get("/questions/results", slugs=",".join(slugs))
    for r in bulk.get("results", []):
        results_by_slug[r["question"]["slug"]] = r

    edition_code = old.get("meta", {}).get("edition") or week
    for i, old_q in enumerate(snap["questions"]):
        oldq, apiq = _pick_question(old_q, api_qs, i)
        if not apiq:
            continue
        slug = apiq["slug"]
        old_q["slug"] = slug
        old_q["text"] = apiq.get("text", old_q["text"])
        old_q["genrank_url"] = "https://www.genrank.com/ko-kr/q/" + slug

        # 4주 추이 + 최신 주 순위
        h = client.get(f"/questions/{slug}/history", weeks=4)
        ents = {e["id"]: e["name"] for e in h.get("entities", [])}
        ent_by_name = {e["name"]: e["id"] for e in h.get("entities", [])}
        # 엔티티 이름 표기 (질문 상위 목록과 맞추기 위해 이전 스냅샷 이름을 우선)
        name_map = {}
        for t in old_q.get("top10", []):
            eid = ent_by_name.get(t["name"])
            if eid:
                name_map[eid] = t["name"]
                t["genrank_entity_id"] = eid
        points = h.get("points", [])
        raw_weeks = sorted({p["week_start"] for p in points})
        weeks = [week_code(w, week, edition_code) for w in raw_weeks]
        # v2 /questions/{slug}/history 는 모델별 포인트만 준다(통합 순위 포인트가 없으면 cross_exists=False).
        cross_exists = any(p.get("model_id") in (None, "") for p in points)
        if raw_weeks:
            same_week = week == old.get("meta", {}).get("week_start")
            need_top = (not same_week) or (not old_q.get("top10")) or all(t.get("score") is None for t in old_q.get("top10", []))
            if need_top and cross_exists:
                # 같은 에디션이면 공개 질문 페이지에서 읽은 점수·언급·신뢰구간을 그대로 둔다.
                latest = raw_weeks[-1]
                pts_latest = [p for p in points if p["week_start"] == latest and p.get("model_id") in (None, "") and p.get("rank")]
                ranks = {p["entity_id"]: p["rank"] for p in pts_latest}
                order = sorted(ranks.items(), key=lambda kv: kv[1])[:10]
                new_top = []
                for rank_i, (eid, rk) in enumerate(order, 1):
                    nm = name_map.get(eid) or ents.get(eid, eid)
                    prev = next((t for t in old_q.get("top10", []) if t["name"] == nm), None)
                    new_top.append({
                        "rank": rank_i, "name": nm,
                        "mentions": prev["mentions"] if (prev and same_week) else None,
                        "score": prev["score"] if (prev and same_week) else None,
                        "ci": prev["ci"] if (prev and same_week) else None,
                        "genrank_entity_id": eid,
                    })
                if new_top:
                    old_q["top10"] = new_top
            # 4주 추이 표: API history 에 통합(cross-model) 포인트가 있을 때만 갱신한다.
            if cross_exists:
                rows = []
                for t in old_q.get("top10", [])[:10]:
                    eid, nm = t.get("genrank_entity_id"), t["name"]
                    if not eid:
                        continue
                    rr = []
                    for w in raw_weeks[-4:]:
                        hit = [p for p in points if p["week_start"] == w and p["entity_id"] == eid and p.get("model_id") in (None, "") and p.get("rank")]
                        rr.append(hit[0]["rank"] if hit else None)
                    if any(x is not None for x in rr):
                        rows.append({"name": nm, "ranks": rr})
                if rows:
                    old_q["trend_4w"] = {"weeks": weeks[-4:], "rows": rows}

        # AI별 답변·인용
        res = results_by_slug.get(slug)
        if res:
            models = res.get("models", [])
            ai_answers = []
            for resp in res.get("responses", []):
                if resp.get("status") != "ok":
                    continue
                ents_resp = [e for e in resp.get("entities", []) if e.get("role") == "answer"]
                cites = []
                for c in resp.get("citations", []) or []:
                    d = c.get("domain")
                    if d and d not in cites:
                        cites.append(d)
                raw_mid = resp.get("model_id")
                ai_answers.append({
                    "model_id": panel_model_id(raw_mid),
                    "weight_pct": _model_weight_pct(models, raw_mid),
                    "names_total": len(ents_resp),
                    "brands": [e.get("name") for e in ents_resp],
                    "excluded": [],
                    "citations": cites,
                    "note": "이 답변에는 브랜드나 업체 이름이 나오지 않았습니다." if not ents_resp else None,
                })
            order = [p.get("id") for p in snap.get("meta", {}).get("panel", [])]
            ai_answers.sort(key=lambda a: order.index(a["model_id"]) if a["model_id"] in order else 99)
            if ai_answers:
                old_q["ai_answers"] = ai_answers
            if res.get("week_start"):
                old_q["week_start"] = res.get("week_start")

    if verbose:
        print("4/6 카테고리 순위·추이·인용 유형…")
    ranks = client.get(f"/categories/{CATEGORY}/rankings", limit=50)
    if ranks.get("rankings"):
        snap["category"]["rankings"] = [
            {"rank": r["rank"], "name": r["name"], "score": r["score"], "genrank_id": r.get("id"), "genrank_slug": r.get("slug")}
            for r in ranks["rankings"]
        ]
        snap["meta"]["methodology_version"] = ranks.get("methodology_version") or snap["meta"]["methodology_version"]
    hist = client.get(f"/categories/{CATEGORY}/history", weeks=9, top=10)
    if hist.get("points"):
        raw_hw = [w["week_start"] for w in hist.get("weeks", [])]
        hw = [week_code(w, week, edition_code) for w in raw_hw]
        hz = {e["id"]: e["name"] for e in hist.get("entities", [])}
        rows = []
        for e in hist.get("entities", []):
            rr = []
            for w in raw_hw:
                hit = [p for p in hist["points"] if p["week_start"] == w and p["entity_id"] == e["id"]]
                rr.append(hit[0]["rank"] if hit else None)
            if any(x is not None for x in rr):
                rows.append({"name": e["name"], "ranks": rr})
        snap["category"]["history_top10"] = {"weeks": hw, "rows": rows[:10]}

    # 인용 출처 유형: API /citations 의 types[].by_model[].responses 는 '그 유형을 인용한 답변 수'라서
    # GenRank.com 공개 카테고리 페이지의 '출처 유형별 인용' 수(인용 건수)와 지표가 다르다.
    # 화면은 공개 페이지에서 읽은 스냅샷의 citation_types 를 그대로 쓰고, API 값으로 덮어쓰지 않는다.

    if verbose:
        print("4/6 카테고리 순위·추이…")

    if verbose:
        print("5/6 보험사 10곳 엔티티 조회 (search → overview)…")
    by_name = {r["name"]: r for r in snap["category"]["rankings"]}
    for ins in snap["insurers"]:
        s = client.get("/entities/search", q=ins["name"], limit=5)
        cand = s.get("entities") or []
        hit = next((c for c in cand if c.get("name") == ins["name"]), cand[0] if cand else None)
        if not hit:
            continue
        ins["genrank_entity_id"] = hit.get("id")
        ins["genrank_entity_slug"] = hit.get("slug")
        ov = client.get(f"/entities/{hit['id']}/overview")
        cats = [c for c in ov.get("categories", []) if c.get("key") == CATEGORY]
        if cats:
            ins["category_rank"] = cats[0].get("rank", ins["category_rank"])
            ins["category_score"] = cats[0].get("score", ins["category_score"])
        # 질문별 순위: 우리 스냅샷 질문 상위 목록에서 찾는다
        qranks = []
        for q in snap["questions"]:
            for t in q.get("top10", []):
                if t["name"] == ins["name"]:
                    qranks.append({"question_id": q["id"], "question_slug": q["slug"], "rank": t["rank"],
                                   "score": t.get("score"), "mentions": t.get("mentions")})
        ins["question_ranks"] = qranks
        # 9주 추이 — overview 는 최근 4주만 주므로, 기존 9주 표에 새 주를 덮어 써서 합친다.
        for tr in ov.get("trend", []):
            if tr.get("category", {}).get("key") == CATEGORY:
                pts = tr.get("points", [])
                if not pts:
                    continue
                old_tr = ins.get("trend_9w") or {"weeks": [], "ranks": []}
                merged = dict(zip(old_tr.get("weeks", []), old_tr.get("ranks", [])))
                for p in pts:
                    merged[week_code(p["week_start"], week, edition_code)] = p.get("rank")
                ws = sorted(merged.keys())[-9:]
                ins["trend_9w"] = {"weeks": ws, "ranks": [merged[w] for w in ws]}
        # 질문 상위 목록에 없는 브랜드의 순위는 overview.questions 로 보강
        if not qranks and ov.get("questions"):
            for oq in ov["questions"][:10]:
                for q in snap["questions"]:
                    if q.get("slug") == oq.get("slug"):
                        qranks.append({"question_id": q["id"], "question_slug": q["slug"], "rank": None,
                                       "score": None, "mentions": f'{oq.get("inclusion_rate_4w")} 언급률'})
        ins["question_ranks"] = qranks

    if verbose:
        print("6/6 스냅샷 저장…")
    snap["meta"].update({
        "week_start": week,
        "week_start_label": week_label(week),
        "edition": snap["meta"].get("edition") if old["meta"].get("week_start") == week else week_code(week, old["meta"].get("week_start") or week, edition_code),
        "fetched_at": datetime.now(KST).strftime("%Y-%m-%d %H:%M (KST)"),
        "fetched_via": "GenRank API v2 라이브 호출 (scripts/fetch_genrank.py)",
        "api_verified": True,
    })
    if not snap["questions"] or not snap["category"]["rankings"]:
        raise ApiError("검증 실패: 질문 또는 순위가 비어 있어 저장하지 않았습니다.")

    tmp = out_path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(snap, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(out_path)
    if verbose:
        print(f"저장 완료: {out_path} (API 호출 {client.calls}회, 최신 완료 주 {week})")

    if build:
        import subprocess
        r = subprocess.run([sys.executable, str(APP / "scripts" / "build.py")], cwd=str(APP))
        if r.returncode != 0:
            print("경고: build.py 실패 — 스냅샷은 저장됨", file=sys.stderr)
    return snap


def main():
    ap = argparse.ArgumentParser(description="GenRank.com API v2 라이브 갱신")
    ap.add_argument("--out", default=None, help="출력 스냅샷 경로 (기본 data/genrank_snapshot.json)")
    ap.add_argument("--sleep", type=float, default=2.2, help="요청 간격(초). 기본 2.2 (분당 30회 한도)")
    ap.add_argument("--no-build", action="store_true", help="갱신 후 정적 페이지 재빌드 생략")
    args = ap.parse_args()

    key = os.environ.get("GENRANK_API_KEY", "").strip()
    if not key:
        print("GENRANK_API_KEY 환경변수를 설정하세요. 예: GENRANK_API_KEY=grk_... python3 scripts/fetch_genrank.py", file=sys.stderr)
        return 2
    try:
        refresh_snapshot(key, out_path=args.out, sleep_between=args.sleep, build=not args.no_build)
    except ApiError as err:
        print(f"갱신 실패: {err}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
