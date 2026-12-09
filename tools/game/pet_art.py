#!/usr/bin/env python3
"""
ペット屋のペット（猫4匹）と、絵が届くまでの仮の絵（ペット屋・めずらしい品3つ）を焼いて、目録に載せる。

ペットは投げ銭のアラートの 10〜12月の季節の猫（`public/alert/themes/`）から作る（決定の記録 0061）:

- 城主のピポ（11月のブラン城）… `castle/pipo-walk0/1`（歩き2コマ）・`pipo-sit`（座る）
- サンタのピポ（12月のクリスマス）… `christmas/bank/pipo-walk0/1`・`pipo-sit`
- まじょのクロ（10月のハロウィン）… 魔法使いのポーズの絵から、ほうきに乗った猫だけを切り抜く（1枚。歩きは画面が左右反転と上下の弾みで作る）
- すずのクロ（10月のおかしバケツ）… 貯金箱の黒猫（部品の絵 `rig/kuro`）を、決まった姿で1枚に組む

出すもの: `site/public/game/pet/<鍵>.webp`（高さ `H` px）と、目録 `site/public/game/art.json` の行。
仮の絵は `provisional: true` を付ける（絵の作業が同じ鍵で描き直したら、その行を差し替える）。

  python3 tools/game/pet_art.py
"""

from __future__ import annotations

import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

REPO = Path(__file__).resolve().parents[2]
ALERT = REPO / "public" / "alert" / "themes"
OUT = REPO / "site" / "public" / "game"
ART = OUT / "art.json"
H = 160  # ペットの絵の高さ（px）。島では背 26 単位ほどに縮める（あやとの背が 60）


def trim(im: Image.Image) -> Image.Image:
    box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    return im.crop(box) if box else im


def fit(im: Image.Image, h: int = H) -> Image.Image:
    im = trim(im)
    w = max(1, round(im.width * h / im.height))
    return im.resize((w, h), Image.LANCZOS)


def save(im: Image.Image, rel: str, key: str, manifest: dict, provisional: bool = False, anchor=(0.5, 0.97)) -> None:
    path = OUT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=90, method=6)
    row = {"src": f"/game/{rel}", "w": im.width, "h": im.height, "anchor": [anchor[0], anchor[1]]}
    if provisional:
        row["provisional"] = True
    manifest[key] = row
    print(f"  {key:28s} {im.width}x{im.height}{'  （仮）' if provisional else ''}")


def kuro_rig() -> Image.Image:
    """貯金箱の黒猫を、部品の約束（rig.json）どおりに1枚に組む（目は開き・口は開き）"""
    d = ALERT / "halloween" / "rig" / "kuro"
    rig = json.loads((d / "rig.json").read_text())
    parts = {p["id"]: p for p in rig["parts"]}
    W, Hh = rig["size"]
    canvas = Image.new("RGBA", (W * 2, Hh * 2), (0, 0, 0, 0))
    pos: dict[str, tuple[float, float]] = {}

    def file_of(p):
        if "file" in p:
            return p["file"]
        sw = p["swaps"]
        return sw.get("open") or next(iter(sw.values()))

    def origin(pid: str) -> tuple[float, float]:
        if pid in pos:
            return pos[pid]
        p = parts[pid]
        if p["parent"] is None:
            ox, oy = p["at"][0] - p["pivot"][0] + W / 2, p["at"][1] - p["pivot"][1] + Hh / 2
        else:
            px, py = origin(p["parent"])
            ox, oy = px + p["at"][0] - p["pivot"][0], py + p["at"][1] - p["pivot"][1]
        pos[pid] = (ox, oy)
        return pos[pid]

    for p in sorted(rig["parts"], key=lambda p: p.get("z", 0)):
        im = Image.open(d / file_of(p)).convert("RGBA")
        ox, oy = origin(p["id"])
        canvas.alpha_composite(im, (round(ox), round(oy)))
    return canvas


def wizard_cat() -> Image.Image:
    """魔法使いのポーズの絵から、ほうきに乗った猫だけを切り抜く（手とマントを外す）。

    帽子の先（上の端 y≈391）・穂先（右の端 x≈1102・下の端 y≈947）まで入れる。前の切り抜きは上を y=450・下を y=895 で
    切っていて、帽子の先と穂先が枠で切れていた（G-125。オーナーの指摘「魔女のクロの画像が切れている」）。
    柄はマントの陰から出るところ（x≈777）で縦に切る。手の指先（x≤701）は入れない
    """
    im = Image.open(ALERT / "halloween" / "poses" / "wizard" / "idle.webp").convert("RGBA")
    mask = Image.new("L", im.size, 0)
    poly = [(703, 450), (720, 420), (746, 397), (772, 383), (870, 381), (915, 415), (1045, 515), (1075, 590), (1108, 690),
            (1108, 965), (848, 965), (814, 905), (793, 838), (778, 806), (777, 744), (742, 730), (692, 690), (683, 630),
            (697, 560), (698, 522), (703, 512)]
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(0.8))
    a = Image.composite(im.getchannel("A"), Image.new("L", im.size, 0), mask)
    c = im.copy()
    c.putalpha(a)
    return c


def gear() -> Image.Image:
    """仮のギア（歯車）。絵の作業が rare-gear を描くまで"""
    s = 320
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    cx = cy = s / 2
    pts = []
    teeth = 10
    for i in range(teeth * 4):
        a = i / (teeth * 4) * math.tau
        r = 140 if (i % 4) in (0, 1) else 112
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    dr.polygon(pts, fill=(84, 72, 64, 255))
    pts2 = [(cx + (r - 12) * math.cos(a), cy + (r - 12) * math.sin(a)) for (a, r) in
            [(i / (teeth * 4) * math.tau, 140 if (i % 4) in (0, 1) else 112) for i in range(teeth * 4)]]
    dr.polygon(pts2, fill=(214, 168, 76, 255))
    dr.ellipse((cx - 70, cy - 70, cx + 70, cy + 70), fill=(236, 196, 104, 255), outline=(84, 72, 64, 255), width=10)
    dr.ellipse((cx - 28, cy - 28, cx + 28, cy + 28), fill=(84, 72, 64, 255))
    dr.ellipse((cx - 50, cy - 58, cx - 10, cy - 36), fill=(255, 236, 180, 200))
    return im


def yogurt() -> Image.Image:
    """仮のいちごヨーグルト（白い器にいちご）"""
    s = 320
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    ink = (84, 60, 60, 255)
    dr.polygon([(60, 130), (260, 130), (232, 290), (88, 290)], fill=(250, 246, 238, 255), outline=ink)
    dr.line([(60, 130), (88, 290), (232, 290), (260, 130)], fill=ink, width=10, joint="curve")
    dr.ellipse((52, 104, 268, 156), fill=(255, 196, 210, 255), outline=ink, width=10)
    dr.rectangle((84, 200, 236, 226), fill=(240, 120, 150, 255))
    for x, y in ((120, 92), (176, 84), (150, 70)):
        dr.ellipse((x - 26, y - 26, x + 26, y + 30), fill=(222, 52, 72, 255), outline=ink, width=8)
        dr.polygon([(x - 14, y - 26), (x, y - 40), (x + 14, y - 26)], fill=(80, 160, 70, 255))
    return im


def shaver() -> Image.Image:
    """仮のドラゴンの髭剃り（緑のうろこの持ち手と、銀の刃）"""
    s = 320
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    ink = (40, 56, 44, 255)
    dr.rounded_rectangle((130, 120, 190, 300), radius=26, fill=(76, 158, 92, 255), outline=ink, width=10)
    for y in range(140, 290, 28):
        dr.arc((140, y, 180, y + 30), 200, 340, fill=(40, 110, 60, 255), width=6)
    dr.rounded_rectangle((80, 40, 240, 120), radius=20, fill=(206, 214, 224, 255), outline=ink, width=10)
    for x in range(100, 230, 18):
        dr.line([(x, 52), (x, 108)], fill=(150, 160, 176, 255), width=6)
    dr.polygon([(190, 140), (236, 118), (214, 160)], fill=(230, 90, 60, 255), outline=ink)
    dr.polygon([(130, 140), (84, 118), (106, 160)], fill=(230, 90, 60, 255), outline=ink)
    return im


def pet_shop(manifest: dict) -> Image.Image:
    """仮のペット屋: 着せ替えの家の絵に、城主のピポの看板猫をのせる（絵の作業が pet-shop を描くまで）。
    看板猫は、連れて歩く子と同じくらいの背で戸口に座らせる（人と同じ背にすると、大きな猫が立っているように見える）"""
    base = Image.open(OUT / "facility" / "wardrobe-house.webp").convert("RGBA")
    base = base.transpose(Image.FLIP_LEFT_RIGHT)
    cat = fit(Image.open(ALERT / "castle" / "pipo-sit.png").convert("RGBA"), 140)
    base.alpha_composite(cat, (base.width // 2 - cat.width // 2 + 205, base.height - cat.height - 22))
    return base


def main() -> None:
    manifest = json.loads(ART.read_text())
    print("ペット")
    for pid, d in (("pipo-castle", ALERT / "castle"), ("pipo-xmas", ALERT / "christmas" / "bank")):
        save(fit(Image.open(d / "pipo-walk0.png").convert("RGBA")), f"pet/{pid}.webp", f"pet-{pid}", manifest)
        save(fit(Image.open(d / "pipo-walk1.png").convert("RGBA")), f"pet/{pid}-1.webp", f"pet-{pid}-1", manifest)
        save(fit(Image.open(d / "pipo-sit.png").convert("RGBA")), f"pet/{pid}-sit.webp", f"pet-{pid}-sit", manifest)
    save(fit(wizard_cat()), "pet/kuro.webp", "pet-kuro", manifest)
    save(fit(kuro_rig()), "pet/kuro-bell.webp", "pet-kuro-bell", manifest)
    print("仮の絵（絵の作業が同じ鍵で描き直す）")
    save(fit(gear(), 128), "rare/gear.webp", "rare-gear", manifest, provisional=True, anchor=(0.5, 0.5))
    save(fit(yogurt(), 128), "rare/strawberry-yogurt.webp", "rare-strawberry-yogurt", manifest, provisional=True, anchor=(0.5, 0.5))
    save(fit(shaver(), 128), "rare/dragon-shaver.webp", "rare-dragon-shaver", manifest, provisional=True, anchor=(0.5, 0.5))
    if not manifest.get("pet-shop") or manifest["pet-shop"].get("provisional"):
        shop = pet_shop(manifest)
        save(shop, "facility/pet-shop.webp", "pet-shop", manifest, provisional=True, anchor=(0.507, 0.979))
    ART.write_text(json.dumps(dict(sorted(manifest.items())), ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
