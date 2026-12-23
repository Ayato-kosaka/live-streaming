#!/usr/bin/env python3
"""遊び方の面（/play）の挿し絵を、出す寸法に焼く。

    python3 tools/game/play_art.py --raw <描いた絵の置き場>      # 11枚の挿し絵（<id>.jpg か <id>.png）
    python3 tools/game/play_art.py --pairs                       # 旅の写真 → 島の絵の組と、店の印（リポジトリの絵から）
    python3 tools/game/play_art.py --raw <置き場> --only travel   # 1枚だけ

- 描いた絵の頼み書きは `.claude/skills/chatgpt-image/game/play.json`（置き場の id = そこの id）。
- 出す先は `site/public/play/art/<id>.webp`。寸法は `site/app/play/figs.ts` の ART・COVER・COVER_TALL・PAIR と同じにする。
- 組の写真は、サイトの体験記に出している配信者本人の写真だけ（よその人の写真を入れない。決定の記録 0114）。
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
PUB = ROOT / "site" / "public"
OUT = PUB / "play" / "art"

ART = (864, 576)
PAIR = (480, 360)
# id: (出す寸法, 質, 縦の切り出しの中心 0〜1, 横の切り出しの中心 0〜1)
PLAN: dict[str, tuple[tuple[int, int], int, float, float]] = {
    "cover": ((1440, 960), 70, 0.5, 0.5),
    # スマホの扉。空と桟橋の余りを落として、島と2人が最初の1画面に入る比にする
    "cover-tall": ((900, 1037), 68, 0.52, 0.5),
    **{k: (ART, 66, 0.5, 0.5) for k in ("travel", "cook", "gourmet", "photo", "pet", "together", "album", "studio", "evening")},
}
# 旅の写真 → 島の絵（`play4.ts` の `Pair4` の id）
PAIRS: dict[str, tuple[str, str]] = {
    "ship": ("travel/north-macedonia/skopje/ship-960.webp", "game/plot/river-galleon-built.webp"),
    "bridge": ("travel/north-macedonia/skopje/bridge-960.webp", "game/plot/statue-bridge-built.webp"),
    "biryani": ("travel/bulgaria/sofia/biryani-plate-960.webp", "game/dish/biryani.webp"),
}

# メニューにアイコンの無い店の印（「島のくらしの道具」。ゲームの建物の絵を小さく）
MARKS: dict[str, str] = {"store": "game/facility/discount-store.webp", "market": "game/facility/market-stall-veg.webp"}


def save(im: Image.Image, name: str, q: int) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT / f"{name}.webp"
    im.save(p, "WEBP", quality=q, method=6)
    print(f"{name}\t{im.width}x{im.height}\t{p.stat().st_size / 1024:.1f}KB")


def bake_raw(raw: Path, only: set[str]) -> int:
    miss = 0
    for name, (size, q, cy, cx) in PLAN.items():
        if only and name not in only:
            continue
        src = next((p for p in (raw / f"{name}.png", raw / f"{name}.jpg") if p.exists()), None)
        if not src:
            print(f"{name}\t元の絵が無い（{raw}）", file=sys.stderr)
            miss += 1
            continue
        im = Image.open(src).convert("RGB")
        save(ImageOps.fit(im, size, Image.LANCZOS, centering=(cx, cy)), name, q)
    return miss


def bake_pairs() -> None:
    for name, (photo, game) in PAIRS.items():
        im = Image.open(PUB / photo).convert("RGB")
        save(ImageOps.fit(im, PAIR, Image.LANCZOS), f"pair-{name}-photo", 68)
        g = Image.open(PUB / game).convert("RGBA")
        g = g.crop(g.getchannel("A").getbbox())
        g.thumbnail((PAIR[0] - 16, PAIR[1] - 16), Image.LANCZOS)
        board = Image.new("RGBA", PAIR, (0, 0, 0, 0))
        # 下をそろえて置く（建物が宙に浮かない）
        board.paste(g, ((PAIR[0] - g.width) // 2, PAIR[1] - g.height - 8), g)
        save(board, f"pair-{name}-game", 68)
    for name, art in MARKS.items():
        g = Image.open(PUB / art).convert("RGBA")
        g = g.crop(g.getchannel("A").getbbox())
        # 横に長い建物は、看板のある真ん中を正方形に近く切る（小さい印で、細い帯に見えない）
        if g.width > g.height * 1.25:
            w = int(g.height * 1.25)
            g = g.crop(((g.width - w) // 2, 0, (g.width - w) // 2 + w, g.height))
        g.thumbnail((128, 128), Image.LANCZOS)
        board = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        board.paste(g, ((128 - g.width) // 2, (128 - g.height) // 2), g)
        save(board, f"mark-{name}", 80)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--raw", type=Path, help="描いた絵の置き場")
    ap.add_argument("--only", default="", help="id をカンマで")
    ap.add_argument("--pairs", action="store_true", help="旅の写真 → 島の絵の組と、店の印を焼く")
    a = ap.parse_args()
    if not a.raw and not a.pairs:
        ap.error("--raw か --pairs を渡す")
    if a.pairs:
        bake_pairs()
    return 1 if a.raw and bake_raw(a.raw, {x for x in a.only.split(",") if x}) else 0


if __name__ == "__main__":
    sys.exit(main())
