#!/usr/bin/env python3
"""サムネイルを、1枚＝設定（`spec/<動画ID>.json`）の数行で組む。

    python3 tools/thumbs/make.py <動画ID> … --src <写真とコマの置き場> [--out <先>]   # 組む（既定の先は ./out）
    python3 tools/thumbs/make.py --sheet a.jpg b.jpg … --out 一覧.jpg              # 320px 幅に縮めて並べる（見直し用）

設定は `{"layers": [{…}, …]}`。上から順に重ねる。座標は 1280×720。使える部品（"t"）:
  photo  写真・コマを枠に敷く   src, crop[x0,y0,x1,y1], box[x,y,w,h], flip, poly[[x,y]…], edge[太さ,色], rot, shadow, hide[[x0,y0,x1,y1]…](ナンバーなどをつぶす), 色の直し
  cut    人・物を切り抜いて置く  src, crop, x, y, h, flip, edge[太さ,色,なだらかさ], cut[下,上](縁の残し方), keep[[x,y]…](残す形), drop[[[x,y]…]…](消す形), poly, whole(形だけで抜く), fade(左右の端をぼかす幅), 色の直し
  flag   はためく旗             c(国の2文字), x, y, w, name(下に出す国名), size, ink, line
  text   縁つきの字             s か runs[[字,倍率,色]…], x, y, size, font, fill(色か[上,下]), line[[太さ,色]…], ls, rot, skew, shadow, anchor(l/m/r)
  shade  なだらかな影・色       dir(l/r/t/b), c, a, frm, to ／ plate 板 box,c,a,r,skew,edge,shadow
  arrow  丸い矢印 x,y,r,c,ink ／ ring 囲み box,c,w
色の直し: bright, contrast, sat, lift(暗い所を上げる), sharp, warm, blur
本人の顔・体は描き変えない（明るさ・切り抜き・縁・くっきりだけ）。決まりは `docs/spec/copywriting.md` 4章。
字体と切り抜きの学習済みの重みは重いのでリポジトリに置かず、初回に落とす（THUMB_CACHE、既定 ~/.cache/ayato-thumbs）。
"""
import argparse, hashlib, json, os, sys, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

HERE = Path(__file__).resolve().parent
CACHE = Path(os.environ.get("THUMB_CACHE", Path.home() / ".cache/ayato-thumbs"))
S = 2  # 倍の大きさで組んで、最後に縮める
W, H = 1280, 720
GF = "https://raw.githubusercontent.com/google/fonts/main/ofl/"
FONTS = {"rock": "rocknrollone/RocknRollOne-Regular.ttf", "dela": "delagothicone/DelaGothicOne-Regular.ttf",
         "maru": "mplusrounded1c/MPLUSRounded1c-Black.ttf", "zen": "zenkakugothicnew/ZenKakuGothicNew-Black.ttf",
         "pop": "mochiypopone/MochiyPopOne-Regular.ttf", "potta": "pottaone/PottaOne-Regular.ttf",
         "reggae": "reggaeone/ReggaeOne-Regular.ttf", "mincho": "shipporiminchob1/ShipporiMinchoB1-ExtraBold.ttf",
         "anton": "anton/Anton-Regular.ttf"}
MODEL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-portrait-epoch_150.onnx"


def fetch(url, name):
    p = CACHE / name
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        t = p.with_suffix(".part"); urllib.request.urlretrieve(url, t); t.rename(p)
    return p


def rgb(c, a=1.0):
    c = c.lstrip("#"); c = "".join(x * 2 for x in c) if len(c) == 3 else c
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + (round(255 * a),)


def G(x, r):
    """ぼかし（配列のまま）"""
    if r <= 0: return x
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(x, (r, r) + (0,) * (x.ndim - 2), mode="nearest")


def grade(im, L):
    """明るさ・色・くっきり。形は変えない"""
    x = np.asarray(im.convert("RGB"), np.float32) / 255
    if L.get("blur"): x = G(x, L["blur"] * S)
    if L.get("lift"): l = x.max(2, keepdims=True); x = x * (1 + L["lift"] * np.exp(-l / .22))
    x = x * L.get("bright", 1)
    m = L.get("mid", .45); x = (x - m) * L.get("contrast", 1) + m
    g = x.mean(2, keepdims=True); x = g + (x - g) * L.get("sat", 1)
    if L.get("warm"): x = x * np.array([1 + L["warm"], 1, 1 - L["warm"]], np.float32)
    if L.get("sharp"): x = x + L["sharp"] * (x - G(x, 2.4)) + L["sharp"] * .5 * (x - G(x, 9))
    # 白飛びは、つぶさずになだらかに
    x = np.where(x > .9, .9 + .1 * np.tanh((x - .9) / .1), x)
    return Image.fromarray((np.clip(x, 0, 1) * 255).astype("uint8"))


def load(src, L):
    p = Path(src) / L["src"]
    im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
    for q in L.get("hide", []):  # 車のナンバーなど、写してはいけない所をつぶす（元の画素の座標）
        b = im.crop(q); im.paste(b.resize((4, 2), Image.BOX).resize(b.size, Image.BICUBIC), q[:2])
    return im.crop(L["crop"]) if L.get("crop") else im


# --- 切り抜き -------------------------------------------------------------
def net_alpha(im):
    import onnxruntime as ort
    o = ort.SessionOptions(); o.enable_cpu_mem_arena = False; o.enable_mem_pattern = False
    s = ort.InferenceSession(str(fetch(MODEL, "portrait.onnx")), o, providers=["CPUExecutionProvider"])
    a = np.asarray(im.resize((1024, 1024), Image.LANCZOS), np.float32) / 255
    a = ((a - [.485, .456, .406]) / [.229, .224, .225]).astype(np.float32)
    r = s.run(None, {s.get_inputs()[0].name: a.transpose(2, 0, 1)[None]})[-1][0, 0]
    return np.asarray(Image.fromarray(1 / (1 + np.exp(-r))).resize(im.size, Image.BICUBIC)).clip(0, 1)


def matte(im, L):
    """本人の形（0〜1）と、背景の色を落とした前景の色を返す。結果は控える（同じ切り方なら2回目は一瞬）"""
    from scipy.ndimage import binary_dilation, binary_erosion, label
    k = hashlib.md5(im.tobytes() + json.dumps([L.get(q) for q in ("keep", "drop", "crop", "hair", "whole", "cut")]).encode()).hexdigest()[:16]
    p = CACHE / "matte" / f"{k}.png"
    if p.exists(): return Image.open(p)
    z = min(1, 1300 / max(im.size)); sm = im.resize((round(im.width * z), round(im.height * z)), Image.LANCZOS)
    x0, y0 = (L.get("crop") or [0, 0])[:2]
    def shape(P):
        m = Image.new("L", sm.size, 0); ImageDraw.Draw(m).polygon([((x - x0) * z, (y - y0) * z) for x, y in P], fill=255)
        return np.asarray(m, np.float32) / 255
    I = np.asarray(sm, np.float64) / 255
    if L.get("whole"): a = G(shape(L["keep"]), .8); F = I.astype(np.float32)
    else:
        a = net_alpha(sm)
        if L.get("keep"): a = a * shape(L["keep"])
        for q in L.get("drop", []): a = a * (1 - shape(q))
        lb, n = label(a > .5)
        if n > 1:  # いちばん大きいかたまりだけ残す
            big = np.argmax(np.bincount(lb.ravel())[1:]) + 1; a = a * binary_dilation(lb == big, iterations=8)
        disk = np.hypot(*np.mgrid[-1:1.01:.5, -1:1.01:.5]) <= 1.1
        hin, hout = L.get("hair", [5, 5])
        fgd = binary_erosion(a > .9, disk, iterations=hin, border_value=1); bgd = ~binary_dilation(a > .1, disk, iterations=hout)
        try:
            from pymatting import estimate_alpha_cf, estimate_foreground_ml
            a = estimate_alpha_cf(I, np.where(fgd, 1., np.where(bgd, 0., .5)))
            F = estimate_foreground_ml(I, a).astype(np.float32)
        except ImportError:  # 無くても組める（髪の先は少し粗い）
            w = G((a > .95).astype(np.float32), 6)[..., None]; F = G(I * (a > .95)[..., None], 6) / (w + 1e-4)
            F = np.where(a[..., None] > .95, I, F * (w > .02) + I * (w <= .02)).astype(np.float32)
        for q in L.get("drop", []): a = a * (1 - shape(q))
        lo, hi = L.get("cut", [.06, .94]); a = np.clip((a - lo) / (hi - lo), 0, 1)
    r = Image.fromarray((np.dstack([np.clip(F, 0, 1), a]) * 255).astype("uint8"), "RGBA")
    p.parent.mkdir(parents=True, exist_ok=True); r.save(p); return r


# --- 部品 -----------------------------------------------------------------
def put(cv, im, x, y, shadow=None):
    """im を (x,y) に置く。shadow=[横,縦,ぼかし,濃さ]"""
    x, y = round(x), round(y)
    if shadow:
        dx, dy, b, a = shadow; pad = b * 3 * S
        m = Image.new("L", (im.width + 2 * pad, im.height + 2 * pad)); m.paste(im.getchannel("A"), (pad, pad))
        m = m.filter(ImageFilter.GaussianBlur(b * S)).point(lambda v: int(v * a))
        k = Image.new("RGBA", m.size, (0, 0, 0, 0)); k.putalpha(m); over(cv, k, x - pad + dx * S, y - pad + dy * S)
    over(cv, im, x, y)


def over(cv, im, x, y):
    l = Image.new("RGBA", cv.size, (0, 0, 0, 0)); l.paste(im, (round(x), round(y))); cv.alpha_composite(l)


def outline(im, w, c, smooth=0):
    """形のまわりに同じ太さの縁を付ける"""
    from scipy.ndimage import distance_transform_edt
    w = w * S; p = w + 6; q = Image.new("RGBA", (im.width + 2 * p, im.height + 2 * p), (0, 0, 0, 0)); q.paste(im, (p, p))
    # 髪の先のぎざぎざを拾わないように、なだらかにした形から測る
    d = distance_transform_edt(G(np.asarray(q.getchannel("A"), np.float32) / 255, smooth * S) < .5); m = np.clip(w + .5 - d, 0, 1)
    o = Image.new("RGBA", q.size, rgb(c)); o.putalpha(Image.fromarray((m * 255).astype("uint8"))); o.alpha_composite(q); return o, p


def tilt(im, deg):
    return im.rotate(deg, Image.BICUBIC, expand=True) if deg else im


def photo(cv, L, src):
    x, y, w, h = [v * S for v in L.get("box", [0, 0, W, H])]
    im = load(src, L); im = ImageOps.mirror(im) if L.get("flip") else im
    im = grade(ImageOps.fit(im, (round(w), round(h)), Image.LANCZOS, centering=L.get("at", (.5, .5))), L).convert("RGBA")
    if L.get("poly"):
        m = Image.new("L", im.size, 0); ImageDraw.Draw(m).polygon([(a * S - x, b * S - y) for a, b in L["poly"]], fill=255); im.putalpha(m)
    im = tilt(im, L.get("rot", 0)); p = 0
    if L.get("edge"): im, p = outline(im, *L["edge"])
    put(cv, im, x - p, y - p, L.get("shadow"))


def cut(cv, L, src):
    im = load(src, L); m = matte(im, L); h = L["h"] * S; m = m.resize((round(m.width * h / m.height), round(h)), Image.LANCZOS)
    if L.get("fade"):  # 服が画の端で切れている側を、まっすぐな切り口に見せない（元の画の左右の端から、置いた大きさで何画素か）
        t = np.linspace(0, 1, m.width); d = np.clip(np.minimum(t, 1 - t) * m.width / (L["fade"] * S), 0, 1); m.putalpha(Image.fromarray((np.asarray(m.getchannel("A")) * (d * d * (3 - 2 * d))[None]).astype("uint8")))
    a = m.getchannel("A"); m = grade(m, L).convert("RGBA"); m.putalpha(a); m = ImageOps.mirror(m) if L.get("flip") else m
    x, y = L["x"] * S, L["y"] * S
    if L.get("poly"):
        q = Image.new("L", m.size, 0); ImageDraw.Draw(q).polygon([(u * S - x, v * S - y) for u, v in L["poly"]], fill=255)
        m.putalpha(Image.fromarray(np.minimum(np.asarray(a if not L.get("flip") else ImageOps.mirror(a)), np.asarray(q))))
    m = tilt(m, L.get("rot", 0)); p = 0
    if L.get("edge"): m, p = outline(m, *L["edge"])
    put(cv, m, x - p, y - p, L.get("shadow", [0, 6, 14, .5]))


def wave(c, w):
    """平らな旗を布の波に沿って曲げ、傾きから明暗を付ける。左端（竿の側）は動きを小さく"""
    from scipy.ndimage import distance_transform_edt, map_coordinates
    f = np.asarray(Image.open(HERE / "flags" / f"{c}.png").convert("RGB").resize((900, 600), Image.LANCZOS), np.float32) / 255
    fh, fw = f.shape[:2]; pad = 110; X, Y = np.meshgrid(np.arange(fw), np.arange(fh + 2 * pad)); u = X / fw; v = (Y - pad) / fh
    th = 2 * np.pi * 1.55 * u + .4 + .55 * v
    sy = Y - pad - 31 * (.35 + .75 * u) * np.sin(th) - 15 * u * u + 6; sx = X + 9 * np.sin(th + .8) * u + 6 * np.sin(v * 3 + 1) * u
    m = ((sy >= 0) & (sy < fh) & (sx >= 0) & (sx < fw)).astype(np.float32)
    o = np.dstack([map_coordinates(f[..., i], [sy, sx], order=1, mode="nearest") for i in range(3)])
    sh = 1 + .27 * np.cos(th - .35) * (.55 + .6 * u); hi = np.clip(np.cos(th - .9), 0, 1) ** 10 * .20 * (.5 + .7 * u)
    o = np.clip(o * sh[..., None] + hi[..., None], 0, 1); q = 16; m = np.pad(m, q); o = np.pad(o, ((q, q), (q, q), (0, 0)), mode="edge")
    e = np.clip(12.5 - distance_transform_edt(m < .5), 0, 1); m = G(m, .9)[..., None]
    r = Image.fromarray((np.dstack([o * m + 1 - m, np.maximum(e, m[..., 0])]) * 255).astype("uint8"), "RGBA"); r = r.crop(r.getbbox())
    return r.resize((round(w), round(r.height * w / r.width)), Image.LANCZOS)


def flag(cv, L, src):
    f = wave(L["c"], L["w"] * S); put(cv, f, L["x"] * S, L["y"] * S, [0, 5, 9, .45])
    if L.get("name"):
        text(cv, dict(s=L["name"], x=L["x"] + L["w"] / 2 + L.get("dx", 0), y=L["y"] + f.height / S - L.get("up", 10), size=L.get("size", 40), font=L.get("font", "maru"),
                      fill=L.get("ink", "#fff"), line=[[L.get("lw", 9), L.get("line", "#0b1a2b")]], anchor="m", ls=L.get("ls", -.03)), src)


def text(cv, L, src):
    runs = L.get("runs") or [[L["s"], 1]]; z = L["size"] * S; name = L.get("font", "maru"); ls = L.get("ls", -.03) * z
    fp = str(fetch(GF + FONTS[name], "fonts/" + FONTS[name].split("/")[1])); line = L.get("line", [[10, "#111"]]); mw = max([l[0] for l in line] + [0]) * S
    G_ = []; x = 0
    for r in runs:  # [字, 倍率, 色]
        ft = ImageFont.truetype(fp, round(z * r[1]))
        for ch in r[0]:
            G_.append((ch, x, ft, r[2] if len(r) > 2 and r[2] else L.get("fill", "#fff"), r[1])); x += ft.getlength(ch) + ls * r[1]
    pad = mw + 30; bw, bh = round(x - ls + 2 * pad), round(z * 1.5 + 2 * pad); base = pad + z * 1.05
    def layer(sw, paint):
        m = Image.new("L", (bw, bh), 0); d = ImageDraw.Draw(m)
        for ch, gx, ft, c, _ in G_:
            if paint is None or c == paint: d.text((pad + gx, base), ch, font=ft, fill=255, anchor="ls", stroke_width=round(sw))
        return m
    im = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    for w_, c in sorted(line, key=lambda t: -t[0]): im.paste(Image.new("RGBA", im.size, rgb(c)), (0, 0), layer(w_ * S, None))
    done = []
    for *_, c, _k in G_:
        if c in done: continue
        done.append(c)
        if isinstance(c, list):  # 上から下へ色を移す
            t = np.clip((np.arange(bh) - (base - z * .88)) / (z * .96), 0, 1)[:, None, None]; a, b = np.array(rgb(c[0])), np.array(rgb(c[1]))
            col = Image.fromarray(np.broadcast_to((a * (1 - t) + b * t), (bh, bw, 4)).astype("uint8"), "RGBA")
        else: col = Image.new("RGBA", im.size, rgb(c))
        im.paste(col, (0, 0), layer(L.get("fat", 0) * S, c))
    if L.get("skew"): k = np.tan(np.radians(L["skew"])); im = im.transform((im.width + round(abs(k) * bh), bh), Image.AFFINE, (1, k, -k * base if k > 0 else -k * base, 0, 1, 0), Image.BICUBIC)
    im = tilt(im, L.get("rot", 0)); x0 = L["x"] * S - pad
    if L.get("anchor") == "m": x0 = L["x"] * S - im.width / 2
    if L.get("anchor") == "r": x0 = L["x"] * S - im.width + pad
    put(cv, im, x0, L["y"] * S - pad, L.get("shadow", [0, 5, 7, .4]))


def shade(cv, L, src):
    n = {"l": W, "r": W, "t": H, "b": H}[L["dir"]] * S; t = np.linspace(0, 1, n)
    t = 1 - t if L["dir"] in "rb" else t; t = np.clip((t - L.get("frm", 0)) / (L.get("to", .5) - L.get("frm", 0)), 0, 1); t = L.get("a", .8) * (1 - t * t * (3 - 2 * t))
    a = np.broadcast_to(t[None, :] if L["dir"] in "lr" else t[:, None], (H * S, W * S)); k = Image.new("RGBA", cv.size, rgb(L.get("c", "#000")))
    k.putalpha(Image.fromarray((a * 255).astype("uint8"))); cv.alpha_composite(k)


def plate(cv, L, src):
    x, y, w, h = [v * S for v in L["box"]]; k = L.get("skew", 0) * S; q = 20 * S; im = Image.new("RGBA", (round(w + abs(k) + 2 * q), round(h + 2 * q)), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = rgb(L.get("c", "#000"), L.get("a", 1))
    if k: d.polygon([(q + k, q), (q + w + k, q), (q + w, q + h), (q, q + h)], fill=c)
    else: d.rounded_rectangle((q, q, q + w, q + h), L.get("r", 0) * S, fill=c)
    im = tilt(im, L.get("rot", 0)); p = 0
    if L.get("edge"): im, p = outline(im, *L["edge"])
    put(cv, im, x - q - p, y - q - p, L.get("shadow"))


def arrow(cv, L, src):
    r = L.get("r", 26) * S; q = Image.new("RGBA", (r * 2 + 40, r * 2 + 40), (0, 0, 0, 0)); d = ImageDraw.Draw(q); c = r + 20
    d.ellipse((20, 20, 20 + 2 * r, 20 + 2 * r), fill=rgb(L.get("c", "#ffb400")), outline=rgb(L.get("ring", "#ffffff")), width=round(r * .12)); i = rgb(L.get("ink", "#111"))
    d.rectangle((c - r * .52, c - r * .13, c + r * .1, c + r * .13), fill=i); d.polygon([(c + r * .02, c - r * .42), (c + r * .56, c), (c + r * .02, c + r * .42)], fill=i)
    put(cv, tilt(q, L.get("rot", 0)), L["x"] * S - c, L["y"] * S - c, [0, 3, 6, .4])


def ring(cv, L, src):
    x, y, w, h = [v * S for v in L["box"]]; q = Image.new("RGBA", cv.size, (0, 0, 0, 0)); d = ImageDraw.Draw(q); t = L.get("w", 9) * S
    d.ellipse((x - 5 * S, y - 5 * S, x + w + 5 * S, y + h + 5 * S), outline=rgb(L.get("out", "#ffffff")), width=t + 10 * S); d.ellipse((x, y, x + w, y + h), outline=rgb(L.get("c", "#ff2d55")), width=t); cv.alpha_composite(q)


PART = dict(photo=photo, cut=cut, flag=flag, text=text, shade=shade, plate=plate, arrow=arrow, ring=ring)


def build(vid, src, out, spec=HERE / "spec"):
    d = json.loads((Path(spec) / f"{vid}.json").read_text()); cv = Image.new("RGBA", (W * S, H * S), rgb(d.get("bg", "#111111")))
    for L in d["layers"]: PART[L["t"]](cv, L, src)
    im = cv.convert("RGB").resize((W, H), Image.LANCZOS); p = Path(out) / f"{vid}.jpg"; p.parent.mkdir(parents=True, exist_ok=True)
    im.save(p, quality=93, subsampling=0); print(p, p.stat().st_size // 1024, "KB"); assert p.stat().st_size < 2_000_000


def sheet(files, out, w=320, cols=4):
    h = w * 9 // 16; c = Image.new("RGB", (cols * (w + 8) + 8, -(-len(files) // cols) * (h + 8) + 8), "#0f0f0f")
    for i, f in enumerate(files): c.paste(Image.open(f).convert("RGB").resize((w, h), Image.LANCZOS), (8 + i % cols * (w + 8), 8 + i // cols * (h + 8)))
    c.save(out, quality=92); print(out)


if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("ids", nargs="*"); a.add_argument("--src", default="."); a.add_argument("--out", default="out"); a.add_argument("--sheet", nargs="+")
    o = a.parse_args()
    if o.sheet: sheet(o.sheet, o.out)
    for v in o.ids: build(v, o.src, o.out)
