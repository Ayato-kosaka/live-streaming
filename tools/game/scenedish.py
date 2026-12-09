"""遊ぶ島の上に置く、**料理の小さい写し**（長辺 128px）を焼く。

    python3 tools/game/scenedish.py           # 料理ぜんぶぶん焼く
    python3 tools/game/scenedish.py --check   # 焼かずに、置いてある写しが元の絵と合っているか

終了コード 0=通った / 1=ずれている / 2=数えるものが無い（元の絵が読めない）。

## なぜ要るか

料理の絵（`site/public/game/dish/<slug>.webp`）は、板・図鑑・持たせる見本で大きく見せるために
長辺 512px で描いてある。島の上では、住人や遊ぶ人が手に持っても 40〜60px にしかならない。
元の絵のまま島じゅうの住人に持たせると、1品 30〜40KB を人数ぶん読み、スマホの GPU にも
512px の絵を何枚も載せることになる。島の上はこの写しを読み（`components/game/art.ts` の
`sceneDish`）、板・図鑑・持たせる見本は元の絵のまま（`dishArt`）。

## 焼いた先

`site/public/game/dish-128/<slug>.webp`。元の絵が描き直されたら、ここを回し直す
（`--check` が「写しが元の絵と違う」で落ちる）。縮め方は `tools/game/playthumbs.py` と同じ
（透明のふちが黒く滲まないよう、掛けた形で縮める）。
"""

from __future__ import annotations

import io
import sys
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
SRC = REPO / "site" / "public" / "game" / "dish"
OUT = REPO / "site" / "public" / "game" / "dish-128"

#: 長辺。島の上でいちばん寄せたとき（段 1・dpr2）に、手に持つ料理が 60px 前後になる
LONG = 128
#: webp の質。`tools/game/playthumbs.py` とそろえる
QUALITY = 86


def render(src: Path) -> tuple[bytes, tuple[int, int]]:
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    longest = max(w, h)
    if longest > LONG:
        r = LONG / longest
        size = (max(1, int(w * r + 0.5)), max(1, int(h * r + 0.5)))
        im = im.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=QUALITY, method=6)
    return buf.getvalue(), im.size


def main() -> int:
    check = "--check" in sys.argv[1:]
    srcs = sorted(SRC.glob("*.webp"))
    if not srcs:
        print(f"読めない: {SRC}")
        return 2
    bad = 0
    total = 0
    for src in srcs:
        data, (w, h) = render(src)
        dst = OUT / src.name
        if check:
            if not dst.is_file():
                print(f"  NG  {src.stem:24s} 写しが無い")
                bad += 1
                continue
            if dst.read_bytes() != data:
                print(f"  NG  {src.stem:24s} 写しが元の絵と違う（回し直す）")
                bad += 1
                continue
        else:
            OUT.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(data)
        total += len(data)
        print(f"  ok  {src.stem:24s} → {w}x{h} ({len(data) / 1024:4.1f}KB)")
    # 元の絵が消えた料理の写しは残さない
    stale = [p for p in OUT.glob("*.webp") if not (SRC / p.name).is_file()]
    for p in stale:
        print(f"  NG  {p.stem:24s} 元の絵が無い写し")
        bad += 1
        if not check:
            p.unlink()
    print(f"{'NG' if bad else 'ok'}: {len(srcs)}品・{total / 1024:.1f}KB" + (f"・ずれ {bad}" if bad else ""))
    return 1 if bad and check else 0


if __name__ == "__main__":
    sys.exit(main())
