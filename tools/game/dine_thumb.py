#!/usr/bin/env python3
"""美食家の料理の写真を、料理がまん中に来る正方形に切りそろえる。

    python3 tools/game/dine_thumb.py          # 焼く（site/public/game/dine/<料理の id>.webp）
    python3 tools/game/dine_thumb.py check    # 表・在庫・焼いた絵がそろっているか（0=そろった / 1=足りない）

配信の写真は縦長・横長のまま来て、36〜80px のマスでは料理が端に寄る・机だけが見える・暗い、で何の料理か読めなかった。
写真は差し替えない（配信の本物の写真を使う。V-H03-1）。切る所と明るさだけを、ここの表で1枚ずつ決める。
料理を足したら、`CROP` に1行足して焼き直す（`site/selftest/gamev4_look_selftest.mjs` が、表に無い料理を赤くする）。
"""

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "site" / "public"
OUT = PUBLIC / "game" / "dine"
STOCK = ROOT / "tools" / "game" / "quiz" / "stock"
SIZE = 256
#: 切ったあとの明るさの平均の下限（これより暗い写真だけ持ち上げる）
LIGHT = 132

#: 料理の id → 切る正方形（中心の横・中心の縦・一辺。横と一辺は写真の幅、縦は写真の高さを1とする）
CROP = {
    "byrek": (0.50, 0.50, 0.96),
    "sufllaqe": (0.47, 0.44, 0.78),
    "qofte": (0.50, 0.605, 0.98),
    "kebapi": (0.53, 0.46, 0.80),
    "tavche": (0.50, 0.48, 0.95),
    "doner": (0.50, 0.50, 0.92),
    "bakery": (0.50, 0.27, 0.72),
    "leca-chorba": (0.56, 0.69, 0.74),
    "banitsa": (0.50, 0.50, 0.75),
    "musaka": (0.50, 0.50, 0.75),
    "mekitsa": (0.45, 0.65, 0.80),
    "sarmale": (0.52, 0.45, 0.92),
    "papanasi": (0.50, 0.50, 0.94),
}


def dishes() -> list[dict]:
    return [json.loads(p.read_text(encoding="utf-8"))["dish"] for p in sorted(STOCK.glob("*.json"))]


def bake(d: dict) -> None:
    im = Image.open(PUBLIC / d["photo"].lstrip("/")).convert("RGB")
    cx, cy, side = CROP[d["id"]]
    s = min(side * im.width, im.width, im.height)
    x = min(max(cx * im.width - s / 2, 0), im.width - s)
    y = min(max(cy * im.height - s / 2, 0), im.height - s)
    out = im.crop((round(x), round(y), round(x + s), round(y + s))).resize((SIZE, SIZE), Image.LANCZOS)
    h = out.convert("L").histogram()
    mean = sum(i * n for i, n in enumerate(h)) / sum(h)
    if mean < LIGHT:
        import math

        g = max(math.log(LIGHT / 255) / math.log(mean / 255), 0.62)
        out = out.point([round(255 * (i / 255) ** g) for i in range(256)] * 3)
    out.save(OUT / f"{d['id']}.webp", quality=82, method=6)


def main() -> int:
    ds = dishes()
    lack = [d["id"] for d in ds if d["id"] not in CROP]
    if lack:
        print(f"切る所の表に無い料理: {'・'.join(lack)}")
        return 1
    if sys.argv[1:] == ["check"]:
        gone = [d["id"] for d in ds if not (OUT / f"{d['id']}.webp").is_file()]
        print(f"料理 {len(ds)} 品・焼いた絵が無い {len(gone)} 品 {'・'.join(gone)}")
        return 1 if gone else 0
    OUT.mkdir(parents=True, exist_ok=True)
    for d in ds:
        bake(d)
    print(f"{len(ds)} 品を {OUT.relative_to(ROOT)} に焼いた")
    return 0


if __name__ == "__main__":
    sys.exit(main())
