#!/usr/bin/env python3
"""1月の貯金箱（だるまとピポ。`app/alertbox/season/bank/RunBank.tsx`）の絵を、描いてもらった元の絵から作る。

    python3 tools/alert-theme/bank_jan2027.py [road|daruma|coins|pipo ...]   # 何も渡さなければ全部
        public/alert/themes/jan2027/{road,daruma,pipo}/ に絵を、run.json にその寸法を書く

元の絵は `fx_art/jan2027/bank/` に置いてある（設定画は `settei-*.webp`。オーナー 2026-12-25「だるまは1番で、ピポは3番で」）。

- だるま: 1枚の絵から、**顔に目の無い体**・ぱっちりの目・閉じた目（ウインクの線）を分ける。目を差し替えても継ぎ目が
  出ないように、目を消した所は周りの肌から埋め、目の側は縁のにじみを透明度に直す（四角く切って貼らない）
- だるまの色のゲージ: 体の赤い塗りだけを灰色にした絵を重ね、額のぶんだけ下から外す（オーナー 2026-12-26「だるま自体の色を
  灰色から赤にしてゲージがわかるようにして欲しい」）。顔・水引・梅・窓の金の輪は、溜まる前から色のまま
- おなかの窓: ガラスを抜いて穴にし、つやだけを薄く残す。穴の奥に小判の山を置いて上下させると、窓の縁で切れ、
  つやが小判の上に重なる
- ピポ: ポーズの絵を1枚ずつ切り出し、**顔の幅**と**足の裏**を run.json に書く。画面はこの2つでそろえるので、
  ポーズが替わっても顔の大きさと足の位置が跳ねない
- 地面のふちを流れる飾り（road）: 沿道の帯の絵から1つずつ切り出す。暗い地でも形が出るように細いクリームのふちを足す
"""
import json
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import alert_theme as AT  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
ART = ROOT / "tools/alert-theme/fx_art/jan2027/bank"
OUT = ROOT / "public/alert/themes/jan2027"
CREAM = np.array([255, 244, 214.0])


def rgba(p):
    return AT.clean_alpha(np.array(Image.open(p).convert("RGBA")))


def save(a, rel, quality=92):
    """WebP で置く（つやのある塗りを 256 色に落とすと段が見える。PNG のままだと 1枚 300KB を超える）"""
    p = OUT / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    im = a if isinstance(a, Image.Image) else Image.fromarray(np.clip(a, 0, 255).astype("uint8"))
    im.save(p, "WEBP", quality=quality, method=6, alpha_quality=100)
    print(rel, im.size, f"{p.stat().st_size // 1024}KB")
    return [im.width, im.height]


def shrink(a, k):
    im = Image.fromarray(np.clip(a, 0, 255).astype("uint8")).convert("RGBa")
    return np.array(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert("RGBA"))


def update(key, value):
    p = OUT / "run.json"
    j = json.loads(p.read_text())
    j[key] = value
    out = []
    for k, v in j.items():
        if k == "props":
            body = "[\n" + ",\n".join("  " + json.dumps(q, ensure_ascii=False) for q in v) + "\n ]"
        elif isinstance(v, dict) and any(isinstance(q, dict) for q in v.values()):
            rows = []
            for a, b in v.items():
                if isinstance(b, dict) and any(isinstance(q, dict) for q in b.values()):
                    rows.append(f'  "{a}": {{\n' + ",\n".join(f'   "{c}": {json.dumps(d, ensure_ascii=False)}' for c, d in b.items()) + "\n  }")
                else:
                    rows.append(f'  "{a}": {json.dumps(b, ensure_ascii=False)}')
            body = "{\n" + ",\n".join(rows) + "\n }"
        else:
            body = json.dumps(v, ensure_ascii=False)
        out.append(f' "{k}": {body}')
    p.write_text("{\n" + ",\n".join(out) + "\n}\n")


# ------------------------------------------------------------------ 沿道の飾り

ROAD = {"pine-a": (30, 221), "nobori-red": (320, 420), "flags-a": (455, 574), "kadomatsu": (760, 845), "pine-b": (975, 1125), "nobori-white": (1215, 1317), "flags-b": (1350, 1458)}


def road():
    out = OUT / "road"
    out.mkdir(parents=True, exist_ok=True)
    im = Image.open(ART / "roadside-near.png").convert("RGBA")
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


# ------------------------------------------------------------------ だるま

# 元の絵（`daruma.webp` 484×541）の px
EYE = (161.3, 209.2, 46.6)  # ぱっちりの目の円（真ん中と半径。縁の線の外側）
WINK = (284, 178, 384, 234)  # 閉じた目の線が入る四角
FACE_CX = 246.5  # 顔の真ん中（口の山）。左右の目はここで対になる
WIN = (239.4, 413.6, 81.6)  # 窓のガラスの円
DARUMA_K = 0.86


def fill_smooth(rgb, hole):
    """穴を、周りの色からなめらかに埋める（ラプラス方程式。縁の色にぴったり続く）"""
    ys, xs = np.nonzero(hole)
    idx = -np.ones(hole.shape, int)
    idx[ys, xs] = np.arange(len(ys))
    r, c, v = [np.arange(len(ys))], [np.arange(len(ys))], [np.full(len(ys), 4.0)]
    b = np.zeros((len(ys), 3))
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        j = idx[ys + dy, xs + dx]
        inn = j >= 0
        r.append(np.nonzero(inn)[0]); c.append(j[inn]); v.append(np.full(inn.sum(), -1.0))
        b[~inn] += rgb[ys[~inn] + dy, xs[~inn] + dx]
    A = coo_matrix((np.concatenate(v), (np.concatenate(r), np.concatenate(c)))).tocsc()
    out = rgb.copy()
    out[ys, xs] = np.stack([spsolve(A, b[:, i]) for i in range(3)], 1)
    return out


def unmix(p, base, ink):
    """肌 `base` と線 `ink` が混ざった画素の、線の濃さ 0〜1（肌より明るい縁は 0）"""
    d = ink - base
    return np.clip(((p - base) * d).sum(-1) / (d * d).sum(-1), 0, 1)


GREY = np.array([184, 180, 184.0])  # RED と同じ明るさの所に置く灰色
# 水引の左の帯（体の上に掛かる。縁の線がかすれていて、色だけでは体と切り離せない）
TAIL = [(247, 108), (250, 107), (270, 105), (290, 100), (310, 93), (322, 87), (331, 88), (333, 98), (338, 107), (300, 126), (268, 146), (250, 128)]
RED, GOLD, PALE = np.array([214, 12, 12.0]), np.array([240, 178, 30.0]), np.array([255, 238, 216.0])


def grey_body(body):
    """体の赤い塗りだけを、つやと陰を残したまま灰色にした重ね絵と、塗りの上の端・下の端（高さに対する割合）"""
    c, al = body[..., :3], body[..., 3]
    top, low = c.max(-1), c[..., 1:].max(-1)
    e = np.maximum(top - low, 1)
    warm = (c[..., 1] - c[..., 2]) / e  # 0 = 赤、0.4 を超えると金（左の肩はオレンジ寄りの赤で 0.3 まで）
    core = (top > 112) & (e > top * 0.5) & (warm < 0.4) & (al > 200)
    tail = Image.new("1", core.shape[::-1])
    ImageDraw.Draw(tail).polygon(TAIL, fill=1)
    tail = np.array(tail)
    core &= ~tail
    lab, n = ndi.label(core)
    h, w = core.shape
    boxes = ndi.find_objects(lab)
    size = ndi.sum(core, lab, range(1, n + 1))
    # いちばん大きい続き = 体。模様と窓の輪に囲まれて離れた、おなかの赤も足す（水引と口は上にあって入らない）
    keep = np.isin(lab, [i + 1 for i in range(n) if i == int(np.argmax(size)) or boxes[i][0].start > h * 0.6])
    out, m = ndi.label(~keep)
    area = ndi.sum(~keep, out, range(1, m + 1))
    small = np.isin(out, [i + 1 for i in range(m) if area[i] < 6000])  # 梅・点・つやは体の中の島
    near = (ndi.binary_dilation(keep, iterations=3) | small) & (al > 0) & ~tail
    yy, xx = np.mgrid[:h, :w]
    rim = ndi.binary_dilation(keep, iterations=5) & (xx < w * 0.31) & (yy < h * 0.6) & (top > 112) & (al > 200)  # 左の肩のふちの、だいだい色の照り返し
    near |= rim
    # 1画素を 赤・金・淡い色 の混ざりとして解き、赤のぶんだけを灰色に置き換える（境目のにじみに赤が残らない）
    a = np.clip((c @ np.linalg.inv(np.stack([RED, GOLD, PALE])))[..., 0], 0, None)
    a = np.where(a < 0.03, 0, a) * np.clip((top - 70) / 50, 0, 1)  # 外形の茶色い線はそのまま
    grey = c + a[..., None] * (GREY - RED)
    # 赤の濃淡（オレンジ寄り・紫寄り）は色味として残るので、赤かった所ほど無彩に寄せる
    k = (np.clip((e / np.maximum(top, 1) - 0.12) / 0.3, 0, 1) * np.where(rim, 1, np.clip((0.55 - warm) / 0.15, 0, 1)) * np.clip((top - 70) / 50, 0, 1))[..., None]
    grey = grey * (1 - k) + grey.mean(-1, keepdims=True) * np.array([1.0, 0.985, 1.0]) * k
    on = near & ((a > 0) | rim)
    ys = np.nonzero(keep.any(1))[0]
    return np.dstack([np.where(on[..., None], grey, 0), np.where(on, al, 0)]), [round(float(ys.min()) / h, 4), round(float(ys.max() + 1) / h, 4)]


def daruma():
    a = rgba(ART / "daruma.webp").astype(float)
    h, w = a.shape[:2]
    yy, xx = np.mgrid[:h, :w]
    rgb = a[..., :3]
    # 目を消した肌。線のまわりのにじみ・明るい縁ごと、少し広めに埋める
    ex, ey, er = EYE
    dist = np.hypot(xx - ex, yy - ey)
    x0, y0, x1, y1 = WINK
    inwink = (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
    line = inwink & (rgb.sum(-1) < 560)
    hole = (dist < er + 4) | ndi.binary_dilation(line, iterations=6)
    skin = fill_smooth(rgb, hole)
    rng = np.random.default_rng(1)
    skin[hole] += rng.normal(0, 1.2, (int(hole.sum()), 1))  # 肌の細かなざらつき（のっぺりした円に見えない）
    ink = np.array([34, 6, 6.0])

    def layer(alpha, color, box):
        out = np.dstack([color, alpha * 255])
        out[alpha <= 0] = 0
        l, t, r, b = box
        return out[t:b, l:r]

    # ぱっちりの目: 円の中はそのまま、いちばん外の線のにじみだけ透明度に直す
    m = unmix(rgb, skin, ink)
    alpha = np.where(dist < er - 3, 1, np.where(dist < er + 2.5, m, 0))
    alpha[alpha < 0.03] = 0
    col = np.where((dist >= er - 3)[..., None], ink, rgb)
    eb = [int(ex - er) - 4, int(ey - er) - 4, int(ex + er) + 6, int(ey + er) + 6]
    eye = layer(alpha, col, eb)
    # 閉じた目（右のウインクの線。左は左右反転）
    alpha = np.where(ndi.binary_dilation(line, iterations=4), m, 0)
    alpha[alpha < 0.03] = 0
    body_col = np.where((alpha > 0.35)[..., None], (rgb - (1 - alpha[..., None]) * skin) / np.maximum(alpha, 0.35)[..., None], ink)
    wink = layer(alpha, np.clip(body_col, 0, 255), list(WINK))
    wc = ((x0 + x1) / 2, (y0 + y1) / 2)

    # 窓: ガラスを抜いて、つやだけ残す
    gx, gy, gr = WIN
    gd = np.hypot(xx - gx, yy - gy)
    glass = gd < gr
    u, v = (xx - gx) / gr, (yy - gy) / gr
    terms = np.stack([np.ones_like(u), u, v, u * u, u * v, v * v, u ** 3, u * u * v, u * v * v, v ** 3], -1)
    fit = gd < gr - 5
    for _ in range(4):  # つやを外しながら、ガラスの地の色を3次の面で当てる
        co = np.linalg.lstsq(terms[fit], rgb[fit], rcond=None)[0]
        base = terms @ co
        fit = (gd < gr - 5) & ((rgb - base).sum(-1) < 9)
    white = np.array([255, 255, 255.0])
    d = white - base
    shine = np.clip(((rgb - base) * d).sum(-1) / (d * d).sum(-1), 0, 1)
    shine = np.where(shine < 0.16, 0, shine)
    shine = ndi.gaussian_filter(shine, 0.5) * (gd < gr - 2)
    # 縁の影（中が奥まって見える）: 上ほど濃く、小判の上にも落ちる
    shade = np.clip((gd - gr * 0.74) / (gr * 0.26), 0, 1) ** 2 * (0.34 - 0.16 * v)
    # 縁の線: 元の絵はガラスと線が1〜2画素で混ざっていて、そのまま抜くとぎざぎざに残る。
    # 混ざった帯は、すぐ外の線の色（同じ向き）で塗り直してから、なめらかに透かす
    k = np.maximum(gd, 1)
    at = [gy + (yy - gy) / k * (gr + 2.4), gx + (xx - gx) / k * (gr + 2.4)]
    ring = ndi.gaussian_filter(np.stack([ndi.map_coordinates(rgb[..., i], at, order=1) for i in range(3)], -1), (0.7, 0.7, 0))
    edge = np.clip((gd - (gr - 1.4)) / 1.8, 0, 1)
    al_dark = 1 - (1 - shade) * (1 - edge)
    al = shine + al_dark * (1 - shine)
    dark = np.where((edge > 0)[..., None], ring, np.array([92, 40, 12.0]))
    over = (shine[..., None] * white + (al_dark * (1 - shine))[..., None] * dark) / np.maximum(al, 1e-6)[..., None]
    body = np.dstack([np.where(hole[..., None], skin, rgb), a[..., 3]])
    inside = gd < gr + 2.4
    body[inside] = np.dstack([over, al * 255])[inside]
    # ガラスの地（穴の奥にいちばん先に敷く。穴より少し大きく）
    g0, g1 = int(gx - gr) - 3, int(gy - gr) - 3
    side = int(2 * gr) + 7
    back = np.dstack([np.clip(base, 0, 255), np.where(gd < gr + 1.5, 255, 0)])[g1:g1 + side, g0:g0 + side]

    K = DARUMA_K
    size = save(shrink(body, K), "daruma/daruma.webp", 94)
    grey, span = grey_body(body)
    save(shrink(grey, K), "daruma/grey.webp", 94)
    save(shrink(back, K), "daruma/glass.webp")
    es = save(shrink(eye, K), "daruma/eye.webp", 95)
    ws = save(shrink(wink, K), "daruma/eye-closed.webp", 95)
    n = lambda x, y: [round(x / w, 4), round(y / h, 4)]  # noqa: E731
    ec = ((eb[0] + eb[2]) / 2, (eb[1] + eb[3]) / 2)
    j = json.loads((OUT / "run.json").read_text()).get("daruma", {})
    update("daruma", {
        "size": size, "body": "daruma/daruma.webp", "glass": "daruma/glass.webp", "grey": "daruma/grey.webp", "fill": span,
        **{k: j[k] for k in ("coins", "coinsSize") if k in j},
        "window": [*n(gx, gy), round(gr / w, 4)],
        "eye": {"file": "daruma/eye.webp", "size": es, "at": [n(*ec), n(2 * FACE_CX - 2 * ex + ec[0], ec[1])]},
        "closed": {"file": "daruma/eye-closed.webp", "size": ws, "at": [n(2 * FACE_CX - wc[0], wc[1]), n(*wc)]},
    })


# ------------------------------------------------------------------ 小判

COINS_W = 300


def coins():
    """窓の中の小判の山。上の端はでこぼこのまま、左右の端と下は絵の端まで詰まっている"""
    a = rgba(ART / "coins.webp")
    ys, xs = np.nonzero(a[..., 3] > 128)
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    b = Image.fromarray(shrink(a, COINS_W / a.shape[1]))
    # 満タンでも窓の底に隙間が空かないよう、左右を返したもう1枚を下に重ねて背を伸ばす（上の端の輪郭が、手前の山に見える）
    c = Image.new("RGBA", (b.width, round(b.height * 1.5)))
    c.alpha_composite(b)
    c.alpha_composite(b.transpose(Image.FLIP_LEFT_RIGHT), (0, c.height - b.height))
    size = save(c, "daruma/coins.webp")
    j = json.loads((OUT / "run.json").read_text())["daruma"]
    update("daruma", {**j, "coins": "daruma/coins.webp", "coinsSize": size})


# ------------------------------------------------------------------ ピポ

# 名前: (元の絵, 左右・上下のどのコマか, 顔の真ん中 x・目の高さ y・顔の幅, 足もとの x, ちゅ～るを持つ所)。px は元の絵のもの。
# 顔の幅は、ひげを除いた頬から頬まで。走りの足もとの x は顔の真ん下（向きを変えても顔がその場に残る）
POSES = {
    "stretch": ("p1", (0, 0), (510, 232, 296), 510, None),
    "land": ("p1", (1, 0), (1264, 255, 295), 1264, None),
    "gather": ("p1", (0, 1), (481, 743, 296), 481, None),
    "kick": ("p1", (1, 1), (1254, 724, 293), 1254, None),
    "wave": ("wave", None, (232, 303, 361), 228, (392, 418)),
    "cheer": ("p2", (0, 0), (452, 208, 278), 454, (616, 212)),
    "catch": ("p2", (1, 0), (1130, 202, 280), 1128, (1322, 196)),
    "jump": ("p2", (0, 1), (475, 719, 282), 475, None),
    "wash": ("p2", (1, 1), (1135, 754, 281), 1126, None),
    "sleep": ("p3", (0, 0), (384, 314, 295), 384, None),
    "balance": ("p3", (1, 0), (1138, 195, 282), 1121, None),
    "peek": ("p3", (0, 1), (458, 765, 312), 458, None),
    "tilt": ("p3", (1, 1), (1145, 726, 290), 1167, None),
}
MIRROR = {"sleep"}  # 頭が左にある絵。ほかと同じ右向き（頭が前）にそろえて書き出す
FACE_PX = 178  # 書き出しの顔の幅（配信の画面では 126px ほどに出る）
RIM = 5  # いちばん外の光のふち。足の裏はこのぶん内側


def pipo():
    poses = {}
    sheets = {}
    for name, (sheet, cell, (fx, fy, fw), footx, hold) in POSES.items():
        if sheet not in sheets:
            a = AT.drop_specks(rgba(ART / f"{sheet}.webp"), 2000)
            sheets[sheet] = (a, *ndi.label(a[..., 3] > 0))
        a, lab, n = sheets[sheet]
        h, w = a.shape[:2]
        # 顔の真ん中を含む塊が、その子（コマの枠で切らないので、隣へはみ出したしっぽも切れない）
        if cell is None:
            m = a[..., 3] > 0
        else:
            m = lab == lab[int(fy), int(fx)]
            cx, cy = ndi.center_of_mass(m)[::-1]
            assert (int(cx > w / 2), int(cy > h / 2)) == cell, (name, cx, cy)
        ys, xs = np.nonzero(m)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        q = np.where(m[..., None], a, 0)[y0:y1, x0:x1]
        if name in MIRROR:
            q = q[:, ::-1]
            fx, footx = x0 + x1 - fx, x0 + x1 - footx
        k = FACE_PX / fw
        size = save(shrink(np.pad(q, ((2, 2), (2, 2), (0, 0))), k), f"pipo/{name}.webp")
        at = lambda x, y: [round((x - x0 + 2) * k, 1), round((y - y0 + 2) * k, 1)]  # noqa: E731
        poses[name] = {"file": f"pipo/{name}.webp", "size": size, "face": [*at(fx, fy), round(fw * k, 1)], "foot": at(footx, y1 - RIM)}
        if hold:
            poses[name]["hold"] = at(*hold)
    update("pipo", {"poses": poses})


if __name__ == "__main__":
    want = sys.argv[1:] or ["road", "daruma", "coins", "pipo"]
    for n in want:
        globals()[n]()
