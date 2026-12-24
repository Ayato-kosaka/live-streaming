#!/usr/bin/env python3
"""10月の黒猫の切り絵（`public/alert/themes/halloween/rig/kuro/`）を、1月のお正月のピポに着せ替える。

    python3 tools/alert-theme/pipo_newyear.py      # public/alert/themes/jan2027/rig/kuro/ に一式を書く

10月の「顔のあるピポが動き回るかわいさ」は、部品14枚の動き（`season/bank/kuro.ts`）から出ている。絵を描き直すと
その動きが合わなくなるので、**同じ部品・同じ関節のまま、着ているものとふちだけ**を手元で変える。

- ふち: 紫 → クリーム色（#FFF4D6。1月のほかの絵と同じ）
- 帽子 → 赤い鉢巻（id `band`。頭に固定なので `hat` の名前は使わない: 名前が無ければ、帽子の跳ねる動きは飛ばされる）
- 帽子の先（id `hat_tip`）→ 揺れる結び目の端
- 体のスカーフ: 橙 → 赤（下のふちに白い線）、赤白のたすきを足す。鈴はそのまま
- 耳の付け根と結び目: 帽子に隠れていた紫のふちが頭の上に出るので、頭の中に入るぶんを消す
顔・目・口・足・しっぽの形は変えない。

丸い地面のふちを流れる飾り（`public/alert/themes/jan2027/road/`）も、沿道の帯の絵（`fx_art/jan2027/bank/roadside-near.png`）
から1つずつ切り出す。大きな1枚を回さず、小さな飾りを1つずつ回すため。暗い地でも形が出るように細いクリームのふちを足す。
"""
import json
import pathlib

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "public/alert/themes/halloween/rig/kuro"
OUT = ROOT / "public/alert/themes/jan2027/rig/kuro"
CREAM = np.array([255, 244, 214.0])
RIM = np.array([201, 113, 251.0])
INK = (24, 7, 16)
RED, RED_DK, RED_HI = (226, 45, 40), (176, 26, 32), (255, 128, 98)
SS = 4
# 元の絵は、1月の枠で出す大きさの約5倍ある。0.6 倍にして色数を落とさずに置く（毛の濃淡がまだらにならない）
K = 0.6


def load(name):
    return np.asarray(Image.open(SRC / name).convert("RGBA")).astype(float)


def rim_mask(a):
    """紫のふちの濃さ 0〜1（ふちと線のあいだのにじみは、混ざりぐあいで）"""
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    purple = (b > r) & (r > g * 1.15) & (b - g > 24)
    t = np.clip((b - 60) / (RIM[2] - 60), 0, 1) * purple * (al > 0)
    core = (np.abs(a[..., :3] - RIM).sum(-1) < 60) & (al > 120)
    near = ndi.binary_dilation(core, iterations=4)
    return t * near, core


def recolor_rim(a):
    t, _ = rim_mask(a)
    out = a.copy()
    dark = np.array(INK, float)
    mix = dark * (1 - t[..., None]) + CREAM * t[..., None]
    out[..., :3] = np.where(t[..., None] > 0.02, mix, a[..., :3])
    # 切り出したときの小さな切れ端（ふちだけの欠片）を消す
    lab, n = ndi.label(out[..., 3] > 40)
    if n > 1:
        size = ndi.sum(np.ones_like(lab), lab, range(1, n + 1))
        for i, s in enumerate(size, 1):
            if s < 260:
                out[lab == i, 3] = 0
    return out


def curve(pts, n=14):
    """点を通るなめらかな線（Catmull-Rom）"""
    p = [np.array(q, float) for q in pts]
    p = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = p[i - 1 : i + 3]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    out.append(p[-2])
    return [tuple(q) for q in out]


class Pen:
    """4倍で描いて縮める（にじみを自分で決めない）"""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))

    def _mask(self, poly):
        m = Image.new("L", self.im.size, 0)
        ImageDraw.Draw(m).polygon([(x * SS, y * SS) for x, y in poly], fill=255)
        return m

    def blob(self, poly, fill, line=0.0, inner=()):
        """塗った形。`line` は線の太さ（形の外へ半分・内へ半分）。`inner` は形の中だけに塗る (形, 色)"""
        m = self._mask(poly)
        if line:
            k = int(line * SS / 2) * 2 + 1
            big = m.filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.GaussianBlur(1.2))
            self.im.paste(Image.new("RGBA", self.im.size, (*INK, 255)), (0, 0), big)
        body = Image.new("RGBA", self.im.size, (*fill, 255))
        for q, c in inner:
            body.paste(Image.new("RGBA", self.im.size, (*c, 255)), (0, 0), self._mask(q).filter(ImageFilter.GaussianBlur(2)))
        core = m.filter(ImageFilter.MinFilter(int(line * SS / 4) * 2 + 1)) if line else m
        self.im.paste(body, (0, 0), core)

    def rim(self, px):
        """いま描いてあるものの外に、クリーム色のふちを敷く"""
        a = self.im.getchannel("A")
        dist = ndi.distance_transform_edt(np.asarray(a) < 128)
        m = np.clip(px * SS - dist, 0, SS) / SS * 255
        under = Image.new("RGBA", self.im.size, (*map(int, CREAM), 255))
        under.putalpha(Image.fromarray(m.astype("uint8")))
        under.alpha_composite(self.im)
        self.im = under

    def done(self):
        return self.im.resize((self.w, self.h), Image.LANCZOS)


def band():
    """鉢巻（頭の絵の座標でそのまま描く）。後ろ頭から、耳の付け根を隠して、額（目の上）まで"""
    top = curve([(38, 112), (84, 86), (150, 74), (226, 84), (276, 102), (309, 122)])
    bot = curve([(315, 146), (280, 131), (228, 118), (152, 110), (88, 122), (36, 152)])
    p = Pen(383, 356)
    mid = lambda k: [(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k) for a, b in zip(top, bot[::-1])]
    shade = mid(0.68) + bot
    hi = mid(0.2)[14:44] + mid(0.34)[14:44][::-1]
    p.blob(top + bot, RED, 9, [(shade, RED_DK), (hi, RED_HI)])
    return p.done()


KNOT = (112, 96)


def knot():
    """結び目と、後ろへなびく2本の端。`KNOT` が結び目の真ん中（＝関節）"""
    x, y = KNOT
    p = Pen(150, 190)
    up_t = curve([(x, y - 9), (x - 34, y - 22), (x - 62, y - 46), (x - 98, y - 60)])
    up_b = curve([(x - 90, y - 24), (x - 56, y - 14), (x - 28, y + 4), (x, y + 6)])
    dn_t = curve([(x, y - 4), (x - 26, y + 14), (x - 52, y + 22), (x - 84, y + 26)])
    dn_b = curve([(x - 66, y + 64), (x - 40, y + 54), (x - 14, y + 36), (x + 6, y + 8)])
    m = lambda a, b, k: [(u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k) for u, v in zip(a, b[::-1])]
    p.blob(dn_t + dn_b, RED, 9, [(m(dn_t, dn_b, 0.6) + dn_b, RED_DK)])
    p.blob(up_t + up_b, RED, 9, [(m(up_t, up_b, 0.62) + up_b, RED_DK), (m(up_t, up_b, 0.16)[8:34] + m(up_t, up_b, 0.3)[8:34][::-1], RED_HI)])
    c = [(x + 17 * np.cos(t), y + 19 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 40)]
    h = [(x - 4 + 7 * np.cos(t), y - 7 + 5 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 20)]
    p.blob(c, RED, 9, [(h, RED_HI)])
    p.rim(10)
    return p.done()


def body():
    a = recolor_rim(load("body.png"))
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    r, g, b, al = (a[..., i] for i in range(4))
    bell = (xx - 286) ** 2 + (yy - 106) ** 2 < 25**2
    orange = (r > 120) & (r > g * 1.7) & (g > b * 1.05) & (al > 60) & ~bell
    scarf = ndi.binary_closing(orange, iterations=2) & ~bell
    # たすき（白・赤・白）。スカーフの下から腹まで。線（暗い所）とスカーフは残す
    p = Pen(w, h)
    x0, y0, x1, y1 = 168, 74, 226, 172
    d = np.array([x1 - x0, y1 - y0], float)
    n = np.array([-d[1], d[0]]) / np.hypot(*d)
    strip = lambda s, e: [(x0 + n[0] * s, y0 + n[1] * s), (x1 + n[0] * s, y1 + n[1] * s), (x1 + n[0] * e, y1 + n[1] * e), (x0 + n[0] * e, y0 + n[1] * e)]
    p.blob(strip(-21, 21), (255, 250, 240), 6, [(strip(-9, 9), RED)])
    sash = np.asarray(p.done()).astype(float)
    lum = a[..., :3].mean(-1)
    on_fur = np.clip((lum - 26) / 14, 0, 1) * (al > 200) * ~ndi.binary_dilation(scarf, iterations=3) * ~bell
    k = (sash[..., 3] / 255 * on_fur)[..., None]
    a[..., :3] = a[..., :3] * (1 - k) + sash[..., :3] * k
    # スカーフ: 濃淡を残したまま赤へ。下のふちの内側に白い線
    red = np.stack([r * 0.9, g * 0.4, np.maximum(b, 30) * 1.1], -1)
    a[..., :3] = np.where((orange & scarf)[..., None], red, a[..., :3])
    down = lambda px: np.roll(scarf, -px, 0)
    line = scarf & down(4) & ~down(11) & (xx < 244)
    soft = ndi.gaussian_filter(line.astype(float), 0.8)[..., None]
    a[..., :3] = a[..., :3] * (1 - soft) + np.array([255, 246, 236.0]) * soft
    return a


def save(name, a):
    im = a if isinstance(a, Image.Image) else Image.fromarray(np.clip(a, 0, 255).astype("uint8"))
    small(im).save(OUT / name, optimize=True)


def small(im):
    """`K` 倍に縮める（透明な所の色がにじまないように、濃さを掛けてから縮めて戻す）"""
    a = np.asarray(im.convert("RGBA")).astype(float) / 255
    size = (round(im.width * K), round(im.height * K))
    ch = lambda x: np.asarray(Image.fromarray(x.astype("float32"), "F").resize(size, Image.LANCZOS))
    al = np.clip(ch(a[..., 3]), 0, 1)
    rgb = np.stack([ch(a[..., i] * a[..., 3]) for i in range(3)], -1) / np.maximum(al, 1e-3)[..., None]
    out = np.dstack([np.clip(rgb, 0, 1), al])
    out[al < 0.01] = 0
    return Image.fromarray((out * 255).round().astype("uint8"))


def trim(a, p, solid):
    """頭より手前の部品のふちのうち、頭の中に入るぶんを消す（頭の丸みに白い筋が残らないように）"""
    ox, oy = (round(p["at"][i] - p["pivot"][i]) for i in (0, 1))
    yy, xx = np.mgrid[0 : a.shape[0], 0 : a.shape[1]]
    ok = (yy + oy >= 0) & (yy + oy < solid.shape[0]) & (xx + ox >= 0) & (xx + ox < solid.shape[1])
    inside = np.zeros(a.shape[:2], bool)
    inside[ok] = solid[(yy + oy)[ok], (xx + ox)[ok]]
    cream = np.clip((a[..., :3].min(-1) - 60) / 150, 0, 1) * (np.abs(a[..., 0] - a[..., 1]) < 30)
    a[..., 3] = np.where(inside & (cream > 0.12), 0, a[..., 3])
    return a


ROAD = {"pine-a": (30, 221), "nobori-red": (320, 420), "flags-a": (455, 574), "kadomatsu": (760, 845), "pine-b": (975, 1125), "nobori-white": (1215, 1317), "flags-b": (1350, 1458)}


def road():
    out = ROOT / "public/alert/themes/jan2027/road"
    out.mkdir(parents=True, exist_ok=True)
    im = Image.open(ROOT / "tools/alert-theme/fx_art/jan2027/bank/roadside-near.png").convert("RGBA")
    pad = 6
    for name, (a, b) in ROAD.items():
        q = im.crop((a, 0, b, im.height))
        q = q.crop(q.getbbox())
        c = Image.new("RGBA", (q.width + pad * 2, q.height + pad), (0, 0, 0, 0))
        c.alpha_composite(q, (pad, pad))
        d = ndi.distance_transform_edt(np.asarray(c.getchannel("A")) < 128)
        under = Image.new("RGBA", c.size, (*map(int, CREAM), 255))
        under.putalpha(Image.fromarray((np.clip(pad - 1 - d, 0, 1) * 255).astype("uint8")))
        under.alpha_composite(c)
        under.save(out / f"{name}.png", optimize=True)
        print(name, under.size)


def main():
    road()
    OUT.mkdir(parents=True, exist_ok=True)
    rig = json.loads((SRC / "rig.json").read_text())
    by = {p["id"]: p for p in rig["parts"]}
    save("body.png", body())
    head = load("head.png")
    solid = (head[..., 3] > 200) & (np.abs(head[..., :3] - RIM).sum(-1) > 90)
    save("head.png", recolor_rim(head))
    save("ear_near.png", trim(recolor_rim(load("ear_near.png")), by["ear_near"], solid))
    save("ear_far.png", recolor_rim(load("ear_far.png")))
    for n in ("leg_f_near", "leg_f_far", "leg_b_near", "leg_b_far", "tail_root", "tail_tip"):
        save(f"{n}.png", recolor_rim(load(f"{n}.png")))
    for f in [*by["eye"]["swaps"].values(), *by["mouth"]["swaps"].values()]:
        save(f, load(f))
    save("band.png", band())
    tip = {"id": "hat_tip", "file": "hat_tip.png", "parent": "head", "pivot": list(map(float, KNOT)), "at": [42.0, 132.0], "z": 65}
    save("hat_tip.png", trim(np.asarray(knot()).astype(float), tip, solid))
    parts = []
    for p in rig["parts"]:
        if p["id"] == "hat":
            p = {"id": "band", "file": "band.png", "parent": "head", "pivot": [176.0, 100.0], "at": [176.0, 100.0], "z": 70}
        elif p["id"] == "hat_tip":
            p = tip
        parts.append({**p, "pivot": [round(v * K, 1) for v in p["pivot"]], "at": [round(v * K, 1) for v in p["at"]]})
    lines = ",\n".join("  " + json.dumps(p, ensure_ascii=False) for p in parts)
    (OUT / "rig.json").write_text('{\n "name": "kuro",\n "size": %s,\n "parts": [\n%s\n ]\n}\n' % (json.dumps([round(v * K) for v in rig["size"]]), lines))


if __name__ == "__main__":
    main()
