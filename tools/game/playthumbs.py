"""遊び方の面（`/play`）に出す、**島のくらしの絵の小さい写し**を焼く。

    python3 tools/game/playthumbs.py           # 表ぜんぶぶん焼く
    python3 tools/game/playthumbs.py --check   # 焼かずに、置いてある写しが元の絵と表に合っているか

終了コード 0=通った / 1=ずれている / 2=数えるものが無い（表・元の絵が読めない）。

## なぜ要るか

島のくらしの絵（`site/public/game/`。名簿は `art.json`）は、遊ぶ層で大きく置くために
長辺 512〜1024px で描いてある。`/play` はそれを 60〜200px で並べるので、元の絵をそのまま
出すと、スマホの最初の1画面（上限 810KB。`tools/sprites/firstload.mjs`）を絵だけで超える
（料理13品だけで 455KB、建物6つで 464KB）。縦横で4〜8倍なので、ほとんどの画素は捨てられる。

## 表は1つ

どの絵を何 px に落とすかは `site/content/playArt.json` の `long` が持つ。面の側
（`site/app/play/art.ts`）も同じ表を読み、同じ式で寸法を出す。ここに数を書き写さない。

## 焼いた先

`site/public/play/<鍵>.webp`（鍵の `:` は `-` に）。足元（`anchor`）は割合なので、縮めても
`art.json` の値がそのまま使える。元の絵が描き直されたら、ここを回し直す（`--check` が
「写しが元の絵と違う」で落ちる）。

## 伸ばさない

長辺が表の数より小さい絵は、そのまま写す。
"""

from __future__ import annotations

import io
import json
import sys
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
PUBLIC = REPO / "site" / "public"
ART = PUBLIC / "game" / "art.json"
TABLE = REPO / "site" / "content" / "playArt.json"
OUT = PUBLIC / "play"

#: webp の質。ステッカーの小さい写し（`tools/goods/stickerthumb.py`）とそろえる
QUALITY = 86


def half_up(x: float) -> int:
    """`.5` を大きいほうへ。面の側の `Math.round` とそろえる（`round()` は偶数へ寄せる）。"""
    return int(x + 0.5)


def box(w: int, h: int, long_side: int) -> tuple[int, int]:
    """長辺を `long_side` に落としたときの寸法。**伸ばさない。** `site/app/play/art.ts` の `fit` と同じ式。"""
    longest = max(w, h)
    if longest <= long_side:
        return w, h
    r = long_side / longest
    return max(1, half_up(w * r)), max(1, half_up(h * r))


def dst_of(key: str) -> Path:
    return OUT / f"{key.replace(':', '-')}.webp"


def render(src: Path, long_side: int) -> tuple[bytes, tuple[int, int]]:
    """縮めた webp のバイト列。**透明のふちが黒く滲まないよう、掛けた形（RGBa）で縮める。**"""
    im = Image.open(src).convert("RGBA")
    w, h = box(*im.size, long_side)
    if (w, h) != im.size:
        im = im.convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=QUALITY, method=6)
    return buf.getvalue(), (w, h)


def load() -> tuple[dict, dict]:
    if not ART.is_file() or not TABLE.is_file():
        print(f"読めない: {ART if not ART.is_file() else TABLE}")
        sys.exit(2)
    art = json.loads(ART.read_text(encoding="utf-8"))
    table = json.loads(TABLE.read_text(encoding="utf-8")).get("long") or {}
    if not table:
        print(f"表が空: {TABLE}")
        sys.exit(2)
    return art, table


def main() -> int:
    check = "--check" in sys.argv[1:]
    art, table = load()
    bad = 0
    total = 0
    for key, long_side in table.items():
        row = art.get(key)
        if not row:
            print(f"  NG  {key:24s} art.json に無い鍵")
            bad += 1
            continue
        src = PUBLIC / row["src"].lstrip("/")
        if not src.is_file():
            print(f"  NG  {key:24s} 元の絵が無い: {row['src']}")
            bad += 1
            continue
        data, (w, h) = render(src, int(long_side))
        dst = dst_of(key)
        if check:
            if not dst.is_file():
                print(f"  NG  {key:24s} 写しが無い: {dst.relative_to(PUBLIC)}")
                bad += 1
                continue
            if dst.read_bytes() != data:
                print(f"  NG  {key:24s} 写しが元の絵・表と違う（回し直す）")
                bad += 1
                continue
        else:
            OUT.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(data)
        total += len(data)
        print(f"  ok  {key:24s} {row['w']}x{row['h']} → {w}x{h} ({len(data) / 1024:5.1f}KB)")
    print(f"{'NG' if bad else 'ok'}: {len(table)}枚・{total / 1024:.1f}KB" + (f"・ずれ {bad}" if bad else ""))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
