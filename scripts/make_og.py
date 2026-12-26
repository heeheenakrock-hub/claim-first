#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
make_og.py — 페이지별 og:image(1200×630 PNG)를 만든다. (Pillow 필요)

  python3 scripts/make_og.py

assets/og/ 아래에 og-cover.png, og-q-{id}.png, og-i-{id}.png, og-compare.png, og-card.png 를 쓴다.
같은 스타일(종이 바탕·잉크·인주 도장)을 유지한다.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

APP = Path(__file__).resolve().parent.parent
DATA = APP / "data"
OUT = APP / "assets" / "og"

SERIF_CANDIDATES = [
    "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.ttf",
    "/usr/share/fonts/truetype/noto/NotoSerifCJK-Regular.ttc",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
]
SANS_CANDIDATES = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
]
SANS_BOLD_CANDIDATES = [
    "/workspace/.fonts/NotoSansKR-Bold.ttf",
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
]


def pick(paths):
    for p in paths:
        if Path(p).exists():
            return p
    raise SystemExit("한국어 폰트를 찾을 수 없습니다: " + ", ".join(paths))


SERIF = pick(SERIF_CANDIDATES)
SANS = pick(SANS_CANDIDATES)
SANS_BOLD = pick(SANS_BOLD_CANDIDATES)

W, H = 1200, 630
PAPER = "#FAF8F3"
INK = "#15130F"
MUTED = "#6F695C"
SEAL = "#A8362A"
RULE = "#D8D1C2"


def font(path, size):
    return ImageFont.truetype(path, size)


def wrap(draw, text, fnt, max_w):
    lines, line = [], ""
    for ch in text:
        if ch == "\n":
            lines.append(line)
            line = ""
            continue
        if draw.textlength(line + ch, font=fnt) <= max_w:
            line += ch
        else:
            lines.append(line)
            line = ch
    if line:
        lines.append(line)
    return lines


def base():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    # seal
    d.rectangle([56, 48, 120, 112], fill=SEAL)
    d.text((88, 80), "請", font=font(SERIF, 36), fill="#FBF7EF", anchor="mm")
    d.text((134, 56), "청구부터 묻는다", font=font(SERIF, 26), fill=INK)
    d.text((136, 92), "C L A I M   F I R S T", font=font(SANS, 12), fill=MUTED)
    d.line([(56, 140), (W - 56, 140)], fill=INK, width=2)
    # footer
    d.line([(56, H - 86), (W - 56, H - 86)], fill=INK, width=2)
    d.text((56, H - 60), "출처: GenRank.com", font=font(SERIF, 26), fill=INK)
    d.text((W - 56, H - 52), "GenRank.com 보험 · 에디션 2026-52 · 손해보험협회 공시", font=font(SANS, 14), fill=MUTED, anchor="ra")
    return img, d


def save(img, name):
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / name, "PNG", optimize=True)


def main():
    snap = json.loads((DATA / "genrank_snapshot.json").read_text(encoding="utf-8"))
    knock = json.loads((DATA / "knia_disclosure.json").read_text(encoding="utf-8"))
    claims = {r["knia_name"]: r["long"] for r in knock["claims"]["rows"]}
    avg = knock["claims"]["industry_avg"]["long"]

    # cover
    img, d = base()
    d.text((56, 186), "AI가 고른 보험사,", font=font(SERIF, 72), fill=INK)
    d.text((56, 276), "청구는 잘해 줬을까?", font=font(SERIF, 72), fill=INK)
    d.text((56, 396), "보험 질문 7개 중 청구를 직접 묻는 질문은 1개. GenRank.com 순위를 손해보험협회 공시로 되묻습니다.", font=font(SANS, 24), fill=MUTED)
    d.text((56, 450), "부지급률 · 청구 후 해지비율 · 민원 · 지급기간", font=font(SANS_BOLD, 22), fill=SEAL)
    save(img, "og-cover.png")

    # questions
    for q in snap["questions"]:
        img, d = base()
        t1 = q["top10"][0]
        d.text((56, 170), f'질문 {q["order"]:02d} · {q["short"]}', font=font(SANS_BOLD, 18), fill=SEAL)
        lines = wrap(d, q["text"], font(SERIF, 56), W - 112)[:2]
        y = 214
        for ln in lines:
            d.text((56, y), ln, font=font(SERIF, 56), fill=INK)
            y += 70
        d.line([(56, y + 14), (W - 56, y + 14)], fill=RULE, width=1)
        d.text((56, y + 36), f'AI 1위 {t1["name"]} · {t1["score"]:.1f}점 (±{t1["ci"]:.1f})', font=font(SERIF, 30), fill=INK)
        sub = f'AI 6곳 · 답변 24개 · 언급 브랜드 {q["brands_in_answers"]}곳 · 2026-12-20 측정'
        d.text((56, y + 86), sub, font=font(SANS, 18), fill=MUTED)
        kn = t1["name"] if t1["name"] in claims else {"KB손해보험": "KB손보", "DB손해보험": "DB손보", "한화손해보험": "한화손보"}.get(t1["name"])
        if kn and kn in claims:
            d.text((56, y + 122), f'공시 장기 부지급률 {claims[kn]["부지급률_E_pct"]:.2f}% · 업계평균 {avg["부지급률_E_pct"]:.2f}%', font=font(SANS_BOLD, 20), fill=SEAL)
        else:
            label = {"life": "생명보험사 · 손해보험협회 공시 대상 아님", "platform": "비교 플랫폼 · 공시 지표 없음"}.get(
                next((i["type"] for i in snap["insurers"] if i["name"] == t1["name"]), "life"),
                "손해보험협회 공시 대상 아님")
            d.text((56, y + 122), label, font=font(SANS_BOLD, 20), fill=MUTED)
        save(img, f'og-q-{q["id"]}.png')

    # insurers
    for ins in snap["insurers"]:
        img, d = base()
        d.text((56, 168), f'{ins["type_label"]} · 보험 카테고리 {ins["category_rank"]}위 / 80곳', font=font(SANS_BOLD, 18), fill=SEAL)
        d.text((56, 204), ins["name"], font=font(SERIF, 84), fill=INK)
        d.text((56, 326), f'AI 보험 카테고리 점수 {ins["category_score"]:.1f} · AI 질문 {len(ins["question_ranks"])}개 상위 10위', font=font(SANS, 22), fill=MUTED)
        d.line([(56, 382), (W - 56, 382)], fill=RULE, width=1)
        k = ins.get("knia_name")
        if k and k in claims:
            c = claims[k]
            d.text((56, 408), f'{c["부지급률_E_pct"]:.2f}%', font=font(SERIF, 56), fill=INK)
            d.text((56, 480), f'장기 부지급률 · 업계평균 {avg["부지급률_E_pct"]:.2f}%', font=font(SANS, 18), fill=MUTED)
            d.text((430, 408), f'{c["청구이후해지비율_H_pct"]:.2f}%', font=font(SERIF, 56), fill=INK)
            d.text((430, 480), f'청구 후 해지비율 · 업계평균 {avg["청구이후해지비율_H_pct"]:.2f}%', font=font(SANS, 18), fill=MUTED)
        else:
            d.text((56, 414), "손해보험협회 공시 대상이 아닙니다", font=font(SERIF, 34), fill=INK)
            d.text((56, 470), "생명보험사·비교 플랫폼은 공시 지표를 따로 봐야 합니다.", font=font(SANS, 18), fill=MUTED)
        save(img, f'og-i-{ins["id"]}.png')

    # compare
    img, d = base()
    d.text((56, 186), "AI가 말한 것,", font=font(SERIF, 66), fill=INK)
    d.text((56, 268), "공시가 말한 것.", font=font(SERIF, 66), fill=INK)
    d.text((56, 372), "두 회사를 나란히 놓고 같은 숫자로 되묻습니다. 각 숫자 옆에 기준 기간과 출처.", font=font(SANS, 22), fill=MUTED)
    save(img, "og-compare.png")

    # card
    img, d = base()
    d.text((56, 186), "내 걱정은,", font=font(SERIF, 66), fill=INK)
    d.text((56, 268), "AI 질문 7개에 있을까?", font=font(SERIF, 66), fill=INK)
    d.text((56, 372), "7개 중 내 걱정을 직접 묻는 질문의 수를 세고, 보험사 공시 수치와 체크리스트를 카드로 저장합니다.", font=font(SANS, 22), fill=MUTED)
    save(img, "og-card.png")
    print("og images:", len(list(OUT.glob('*.png'))))


if __name__ == "__main__":
    sys.exit(main())
