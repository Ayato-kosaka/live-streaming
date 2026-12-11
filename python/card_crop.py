#!/usr/bin/env python3
"""国の面の街のカード（`site/components/travel/CityCard.tsx`）の絵を、**表示と同じ 16:9 に切った版**で焼く。

カードは絵を 16:9 の枠に `object-fit: cover` で出す（`cities.css` の `.tg-city-ph img`）。
縦長や 3:2 の絵（ルクソールの道は 960×1280）を丸ごと運ぶと、枠からはみ出して見えない所まで運ぶことになる。
**運ぶ前に切っておく**——切る位置は CSS と同じ（`object-position`。ガイドのカードは中央、入口のカードは記事の
`cover.pos`）なので、見た目は変わらない。

  python3 python/card_crop.py            # 焼く（site/public に -card-960 / -card-480 を足し、cardCrops.json を書く）
  python3 python/card_crop.py --check    # 置いてあるものが今の材料と合っているか（落ちたら 1）
  python3 python/card_crop.py --list     # 対象の絵だけ（src の道）

## どの絵を切るか
カードに出る絵のうち、16:9 でないもの。ガイドのカードは街のガイドの表紙（`content/guidebook/`）、
入口のカードは **その街のいちばん新しい（公開済みの）記事で、表紙を持つもの**（`content/travel/entry.ts` の
`cover`。同じ日は名簿の順）。面は `cardCrops.json` に載っている絵だけ切った版へ向け、
載っていなければ元の絵のまま出す（焼き忘れで面が壊れない）。

元は今ある 960 の WebP（元の写真は持たない）。品質は `guide_bake` と同じ 72 のまま、1回だけ書く。
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
OUT = SITE / "content" / "travel" / "cardCrops.json"
# 切った版は2回目の符号化（元は guide_bake の 72）なので、同じ 72 では劣化が重なる。82 で元の 960 との SSIM 0.97 以上
QUALITY = 82
WIDTHS = (960, 480)
RATIO = 16 / 9

COVER = re.compile(r"^ \"cover\": (\{.*?^ \})", re.S | re.M)


def cover_of(ts: Path) -> dict | None:
    m = COVER.search(ts.read_text(encoding="utf-8"))
    return json.loads(m.group(1)) if m else None


def is_16x9(w: int, h: int) -> bool:
    return abs(w / h - RATIO) < 0.01


def crop_box(w: int, h: int, pos: str | None) -> tuple[float, float, float, float]:
    """`object-fit: cover` で 16:9 の枠に入れたときに見える所（左・上・右・下）。`pos` は CSS の `object-position`。
    **小数のまま返す**——3:2 の絵は上下を 49.5px ずつ切るので、整数に丸めると半画素ずれ、細かい絵では見た目が変わる"""
    px, py = 0.5, 0.5
    if pos:
        m = re.fullmatch(r"\s*(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%\s*", pos)
        if not m:
            raise ValueError(f"object-position の書き方が読めない: {pos!r}")
        px, py = float(m.group(1)) / 100, float(m.group(2)) / 100
    if w / h > RATIO:  # 横に長い: 左右を切る
        cw = h * RATIO
        x = (w - cw) * px
        return x, 0, x + cw, h
    ch = w / RATIO  # 縦に長い（3:2 を含む）: 上下を切る
    y = (h - ch) * py
    return 0, y, w, y + ch


def _neg(d: str) -> str:
    return "".join(chr(0x10FFFF - ord(ch)) for ch in d)


def variant(src: str, width: int) -> str:
    return re.sub(r"-960\.webp$", f"-card-{width}.webp", src)


def targets() -> list[tuple[str, str | None]]:
    """(src, pos)。16:9 でないカードの絵"""
    cities = (SITE / "content" / "cities.ts").read_text(encoding="utf-8")
    rows = re.findall(r"\{ country: \"([^\"]+)\", slug: \"([^\"]+)\"[^}]*\}", cities)
    flags = {(c, s): body for c, s, body in re.findall(r"\{ country: \"([^\"]+)\", slug: \"([^\"]+)\"([^}]*)\}", cities)}
    out: dict = {}
    travel = (SITE / "content" / "travel.ts").read_text(encoding="utf-8")
    order = {k: i for i, k in enumerate(re.findall(r"\{ country: \"([^\"]+)\", city: \"([^\"]+)\", slug: \"([^\"]+)\"", travel))}
    draft_art = {(c, ci, s) for c, ci, s in re.findall(r"country: \"([^\"]+)\", city: \"([^\"]+)\", slug: \"([^\"]+)\"[^}]*draft: true", travel)}
    for c, s in rows:
        body = flags[(c, s)]
        if "draft: true" in body:
            continue
        if "entry: true" in body:
            best: list[tuple[str, int, dict]] = []
            for ts in sorted((SITE / "content" / "travel" / c).glob(f"{s}-*.ts")):
                a = cover_of(ts)
                slug = ts.stem[len(s) + 1 :]
                pub = re.search(r"^ \"published\": \"([^\"]+)\"", ts.read_text(encoding="utf-8"), re.M)
                if not a or not pub or (c, s, slug) in draft_art:
                    continue
                best.append((pub.group(1), order.get((c, s, slug), 10**6), a))
            if best:
                # entry.ts と同じ: 公開日の新しい順（同じ日は名簿の順）の、表紙を持つ最初の1本
                _, _, a = min(best, key=lambda t: (_neg(t[0]), t[1]))
                out.setdefault(a["src"], (a, a.get("pos")))
        else:
            gb = SITE / "content" / "guidebook" / f"{c}-{s}.ts"
            if gb.exists():
                a = cover_of(gb)
                if a:
                    out.setdefault(a["src"], (a, None))
    res = []
    for src, (a, pos) in out.items():
        if not is_16x9(a["w"], a["h"]):
            res.append((src, pos))
    return sorted(res)


def bake(src: str, pos: str | None) -> dict:
    from PIL import Image

    im = Image.open(SITE / "public" / src.lstrip("/")).convert("RGB")
    # 元が 960 に届かない写真もある（Geograph の写真は長辺 640 が最大。グラスゴーの川）。
    # 拡げると重さだけ増えて細部は増えないので、**元の幅を超えて拡げない**（-card-960 は元の幅のまま切る）。
    # 480 に届かない元は、カードの小さい版すら作れないので止める
    if not src.endswith("-960.webp") or im.width < 480:
        raise SystemExit(f"card_crop: {src} は -960.webp で幅 480 以上の絵でない（{im.width}px）。切り方を足すまで止める")
    box = crop_box(im.width, im.height, pos)
    made = {}
    for w in WIDTHS:
        w_out = min(w, im.width)
        h = round(w_out / RATIO)
        dst = variant(src, w)  # 名前は面が指す道のまま（-card-960 / -card-480）
        im.resize((w_out, h), Image.LANCZOS, box=box).save(SITE / "public" / dst.lstrip("/"), "WEBP", quality=QUALITY, method=6)
        made[w] = dst
    return {"src": made[960], "small": made[480]}


def main(argv: list[str]) -> int:
    ts = targets()
    if not ts:
        print("card_crop: 対象が0枚（置き場が動いた）", file=sys.stderr)
        return 2
    if "--list" in argv:
        for s, p in ts:
            print(s, p or "")
        return 0
    if "--check" in argv:
        want = {s for s, _ in ts}
        have = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
        bad = [f"表に無い: {s}" for s in sorted(want - set(have))] + [f"表に余る: {s}" for s in sorted(set(have) - want)]
        from PIL import Image

        for s, v in have.items():
            for k in ("src", "small"):
                f = SITE / "public" / v[k].lstrip("/")
                if not f.exists():
                    bad.append(f"置いていない: {v[k]}")
                else:
                    w, h = Image.open(f).size
                    if not is_16x9(w, h):
                        bad.append(f"16:9 でない: {v[k]} {w}x{h}")
        print("\n".join(bad) or f"ok {len(want)}枚")
        return 1 if bad else 0
    table = {s: bake(s, p) for s, p in ts}
    OUT.write_text(json.dumps(table, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    print(f"{len(table)}枚焼いた")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
