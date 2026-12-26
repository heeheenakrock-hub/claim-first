#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
server.py — 청구부터 묻는다 / CLAIM FIRST 로컬 서버 (표준 라이브러리만)

  python3 server.py                          # http://localhost:4173 · 저장된 스냅샷(에디션 2026-52)
  GENRANK_API_KEY=grk_... python3 server.py  # 라이브 모드: 서버가 키를 들고 API v2 를 백그라운드로 갱신

하는 일
  · app/ 폴더의 정적 HTML/CSS/JS/JSON 을 서빙한다. 확장자 없는 주소(/q/<slug>, /insurer/<id>, /compare, /card)도 지원.
  · /config.js  → window.__GENRANK_CONFIG__ = { live: <키 있음 여부>, endpoint: '/api/genrank/snapshot' }
  · /api/genrank/snapshot → 현재 스냅샷 JSON. 키가 있고 오래됐으면 백그라운드 갱신을 시작하고, 지금은 있는 것을 즉시 돌려준다.
  · /api/genrank/refresh  → 갱신을 지금 시작(백그라운드)하고 상태를 돌려준다.
  · /api/health

키는 환경변수에서만 읽고 화면·로그·파일에 남기지 않는다. (GenRank API v2 는 CORS 헤더가 없어 브라우저가 직접 못 부른다.)
--port / --host 로 포트를 바꿀 수 있다.
"""
import argparse
import json
import os
import sys
import threading
import time
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP = Path(__file__).resolve().parent
DATA = APP / "data"
SNAPSHOT = DATA / "genrank_snapshot.json"
SCRIPTS = APP / "scripts"

sys.path.insert(0, str(SCRIPTS))

API_KEY = os.environ.get("GENRANK_API_KEY", "").strip()
LIVE_TTL = int(os.environ.get("GENRANK_LIVE_TTL", "600"))  # 초. 이 시간이 지나면 다음 요청 때 백그라운드 갱신

STATE = {"running": False, "at": 0.0, "error": None, "week": None, "calls": 0}
LOCK = threading.Lock()


def snapshot_mtime():
    try:
        return SNAPSHOT.stat().st_mtime
    except FileNotFoundError:
        return 0


def is_stale():
    return (time.time() - max(STATE["at"], snapshot_mtime())) > LIVE_TTL


def refresh_worker():
    try:
        import fetch_genrank
        snap = fetch_genrank.refresh_snapshot(API_KEY, sleep_between=2.2, verbose=True, build=True)
        STATE["week"] = snap.get("meta", {}).get("week_start")
    except Exception as err:  # noqa: BLE001 — 라이브 실패는 스냅샷 폴백으로 흡수
        STATE["error"] = f"{type(err).__name__}: {err}"
        print(f"[live] 갱신 실패 — 저장된 스냅샷을 계속 서빙합니다: {STATE['error']}", file=sys.stderr)
    finally:
        STATE["at"] = time.time()
        STATE["running"] = False


def start_refresh():
    with LOCK:
        if STATE["running"] or not API_KEY:
            return False
        if not is_stale() and STATE["at"]:
            return False
        STATE["running"] = True
        STATE["error"] = None
        t = threading.Thread(target=refresh_worker, name="genrank-refresh", daemon=True)
        t.start()
        return True


class Handler(SimpleHTTPRequestHandler):
    server_version = "ClaimFirstMVP/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP), **kwargs)

    # ── helpers
    def _json(self, obj, status=200, extra_headers=None):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        for k, v in (extra_headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _text(self, text, ctype="text/plain; charset=utf-8", status=200):
        body = text.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _load_snapshot(self):
        try:
            return json.loads(SNAPSHOT.read_text(encoding="utf-8"))
        except Exception:
            return None

    # ── routing
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        p = urllib.parse.unquote(parsed.path)

        if p == "/config.js":
            cfg = {
                "live": bool(API_KEY),
                "endpoint": "/api/genrank/snapshot" if API_KEY else None,
                "mode": "live" if API_KEY else "snapshot",
                "ttl_seconds": LIVE_TTL,
            }
            return self._text("window.__GENRANK_CONFIG__ = " + json.dumps(cfg, ensure_ascii=False) + ";\n",
                              "application/javascript; charset=utf-8")

        if p == "/api/health":
            return self._json({"ok": True, "live": bool(API_KEY), "refreshing": STATE["running"],
                               "last_refresh_at": STATE["at"] or None, "error": STATE["error"],
                               "snapshot_mtime": snapshot_mtime()})

        if p == "/api/genrank/snapshot":
            if API_KEY and is_stale():
                start_refresh()
            snap = self._load_snapshot()
            if snap is None:
                return self._json({"error": "snapshot missing", "code": "NO_SNAPSHOT"}, 503)
            meta = dict(snap.get("meta", {}))
            meta["live"] = bool(API_KEY)
            meta["refreshing"] = STATE["running"]
            meta["live_error"] = STATE["error"]
            snap["meta"] = meta
            return self._json(snap, extra_headers={"X-GenRank-Source": "live" if API_KEY else "snapshot"})

        if p == "/api/genrank/refresh":
            started = start_refresh() if API_KEY else False
            return self._json({"live": bool(API_KEY), "started": started, "refreshing": STATE["running"],
                               "error": STATE["error"]})

        # clean URLs → .html
        if p != "/" and "." not in p.rsplit("/", 1)[-1]:
            cand_html = APP / (p.lstrip("/") + ".html")
            if cand_html.is_file():
                self.path = "/" + p.lstrip("/") + ".html"
            else:
                cand_idx = APP / p.lstrip("/") / "index.html"
                if cand_idx.is_file():
                    self.path = "/" + p.lstrip("/").rstrip("/") + "/index.html"

        # 404 page
        fs_path = self.translate_path(self.path)
        if p != "/" and not os.path.exists(fs_path):
            self.path = "/404.html"
            # status 404 while still serving the page
            f404 = APP / "404.html"
            if f404.is_file():
                body = f404.read_bytes()
                self.send_response(404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

        return super().do_GET()

    def do_POST(self):
        p = urllib.parse.urlparse(self.path).path
        if p == "/api/genrank/refresh":
            started = start_refresh() if API_KEY else False
            return self._json({"live": bool(API_KEY), "started": started, "refreshing": STATE["running"], "error": STATE["error"]})
        return self._json({"error": "method not allowed", "code": "METHOD_NOT_ALLOWED"}, 405)

    def end_headers(self):
        # 개발 편의: html/js/json 은 캐시하지 않는다 (정적 자산 이미지는 그대로)
        if self.path.split("?")[0].endswith((".html", ".js", ".json", "/")):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


def main():
    ap = argparse.ArgumentParser(description="청구부터 묻는다 로컬 서버")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", "4173")))
    args = ap.parse_args()

    srv = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"청구부터 묻는다 / CLAIM FIRST — http://{args.host}:{args.port}")
    print("모드:", "라이브(API 키 서버 보관, 주기적 갱신)" if API_KEY else "저장된 스냅샷(에디션 2026-52)")
    print("종료: Ctrl+C")
    if API_KEY and is_stale():
        print("시작 시 백그라운드 갱신을 시작합니다…")
        start_refresh()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n종료합니다.")
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
