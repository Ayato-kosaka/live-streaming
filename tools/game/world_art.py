#!/usr/bin/env python3
"""
**島の中の遊びの絵（通りの小さな店・屋台・火の番の物・霧の中の影。決定の記録 0134）を、島に置ける形に焼く。**

描かせるのは `.claude/skills/chatgpt-image/game_art.py world4-draw`（目録 `game/world4.json`・頼み書き `game/world4-draw.json`）。
あちらの焼き方は「1枚に1つの物」なので、次の4つはここで焼く（`take` のあとに流す）:

- `shops`: 1軒の**開いた姿と閉まった姿を、同じ縦横・同じ足元**にそろえる。続けて描かせても大きさと位置が数 % ずれ、そのまま
  差し替えると店が動いて見える。閉まった姿を、開いた姿に重なる縮尺と位置に合わせてから、同じ枠で切る
- `overs`: いまある4つの建物の1階だけの「閉まった姿」。建物の前の面を切って渡し、返ってきた絵を元の絵に重ねて、
  1階の間口だけを切り取る。箱の外（上の階・屋根）は元の絵のまま見える
- `sheets`: 1枚に並べて描かせた小さい物（手に持つ物・泡の印・影・ランタン）を切り分ける
- `strips`: 横長の絵（塔の手すり・遠い海・霧2枚）。霧は紺の地に白で描かせ、明るさを濃さに読み替えて、左右の端をつなぐ

    python3 tools/game/world_art.py fronts --work <作業箱>    # 渡す前の面（<作業箱>/refs/front-*.png）を切る
    python3 tools/game/world_art.py shops|overs|sheets|strips --work <game_art.py の作業箱>
    python3 tools/game/world_art.py weigh      # 足した絵の重さの表

焼いた絵は `site/public/game/{eat,fx}/`、行は `site/public/game/art.json`。店は1単位 5.5px なので、写し（lo・md）は要らない
（`art_lo.py` が写すのは1単位 10px の建物だけ）。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

REPO = Path(__file__).resolve().parents[2]
SKILL = REPO / ".claude" / "skills" / "chatgpt-image"
PUB = REPO / "site" / "public"
ART = PUB / "game" / "art.json"
CAT = SKILL / "game" / "world4.json"
#: 店と屋台の細かさ（1ワールド単位あたりの px）。スマホの近景（画素比 2 で 5px）に足りる
PPU = 5.5


def catalog() -> dict[str, dict]:
    return {a["key"]: a for a in json.loads(CAT.read_text(encoding="utf-8"))["assets"]}


def write_art(rows: dict[str, dict]) -> None:
    art = json.loads(ART.read_text(encoding="utf-8"))
    art.update(rows)
    ART.write_text(json.dumps(dict(sorted(art.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def save(im: Image.Image, src: str, q: int = 85, aq: int = 90) -> int:
    dst = PUB / src.lstrip("/")
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, "WEBP", quality=q, method=6, alpha_quality=aq)
    return dst.stat().st_size


def shrink(im: Image.Image, w: int, h: int) -> Image.Image:
    """透明の縁が黒ずまないよう、色に透明度を掛けてから縮める"""
    return im.convert("RGBa").resize((max(1, w), max(1, h)), Image.LANCZOS).convert("RGBA")


# ---------------------------------------------------------------- 店（開いた姿と閉まった姿を重ねる）

def raw_rgba(work: Path, key: str) -> np.ndarray:
    """持ち帰った絵。地を抜き、薄いざらつきを消し、接地影を島の色にそろえる（切り抜かない。位置合わせに元の枠が要る）"""
    sys.path.insert(0, str(SKILL))
    import game_art as G  # noqa: E402

    spec = json.loads((SKILL / "game" / "world4-draw.json").read_text(encoding="utf-8"))
    v = int(spec.get("items", {}).get(key, {}).get("v", 1))
    p = G.raw_of(work, key + (str(v) if v > 1 else ""))
    if p is None:
        raise FileNotFoundError(key)
    im = Image.open(p)
    arr = np.asarray(im.convert("RGBA")).copy()
    if G.needs_cutout(arr):
        from cutout import cut

        arr = cut(np.asarray(im.convert("RGB")).astype(float))
    arr[..., 3][arr[..., 3] <= G.NOISE_A] = 0
    arr[..., 3][arr[..., 3] >= 250] = 255
    # 離れた粒（本体の 0.4% より小さい塊）を落とす
    lab, n = ndi.label(arr[..., 3] > 0)
    if n > 1:
        size = np.bincount(lab.ravel())
        size[0] = 0
        arr[..., 3][(size < size.max() * 0.004)[lab] & (lab > 0)] = 0
    return arr


def shade(arr: np.ndarray) -> np.ndarray:
    import game_art as G

    return G.recolor_shadow(arr.copy())[0]


def warp(arr: np.ndarray, s: float, tx: float, ty: float, shape: tuple[int, int]) -> np.ndarray:
    """arr を s 倍して (tx, ty) へ置いた絵を、`shape`（縦・横）の枠に描く"""
    im = Image.fromarray(arr, "RGBA").convert("RGBa")
    return np.asarray(
        im.transform((shape[1], shape[0]), Image.AFFINE, (1 / s, 0, -tx / s, 0, 1 / s, -ty / s), Image.BICUBIC).convert("RGBA")
    ).copy()


def fit(base: np.ndarray, moving: np.ndarray) -> tuple[float, float, float, float]:
    """moving を base に重ねる縮尺と位置。屋根と外の壁のふちが主に効くよう、輝度の勾配と透明度の2つで比べる。
    縮尺を刻んで FFT でいちばん重なる位置を探し、粗い → 細かいの2段で決める"""

    def feat(a: np.ndarray) -> np.ndarray:
        al = a[..., 3:].astype(float) / 255
        g = (a[..., :3].astype(float) * al + 255 * (1 - al)).mean(2)
        g = ndi.gaussian_filter(g, 1.0)
        m = np.hypot(ndi.sobel(g, 0), ndi.sobel(g, 1))
        return np.minimum(m, 160.0)

    H, W = base.shape[:2]
    best = (-1.0, 1.0, 0.0, 0.0)
    for size, scales in ((256, np.arange(0.86, 1.161, 0.01)), (768, None)):
        r = size / max(H, W)
        bs = np.asarray(shrink(Image.fromarray(base, "RGBA"), round(W * r), round(H * r)))
        fb = feat(bs)
        N = 2 * max(bs.shape[:2])
        FB = np.fft.rfft2(fb - fb.mean(), (N, N))
        for s in scales if scales is not None else np.arange(best[1] - 0.012, best[1] + 0.0121, 0.002):
            mw, mh = round(moving.shape[1] * r * s), round(moving.shape[0] * r * s)
            fm = feat(np.asarray(shrink(Image.fromarray(moving, "RGBA"), mw, mh)))
            fm = fm - fm.mean()
            c = np.fft.irfft2(FB * np.conj(np.fft.rfft2(fm, (N, N))), (N, N)) / (np.linalg.norm(fb) * np.linalg.norm(fm) + 1e-9)
            y, x = np.unravel_index(int(c.argmax()), c.shape)
            v = float(c[y, x])
            if scales is not None and v <= best[0]:
                continue
            if scales is None and v <= best[0] and best[0] < 2:
                continue
            best = (v, float(s), (x - N if x > N // 2 else x) / r, (y - N if y > N // 2 else y) / r)
        best = (-1.0, *best[1:]) if scales is not None else best
    return best[1], best[2], best[3], best[0]


def shops(work: Path, only: list[str] | None) -> None:
    import importlib

    cat = catalog()
    rows = {}
    pairs = [(k, k + "-shut") for k in cat if k + "-shut" in cat] + [("eat-cart", "eat-cart-rare")]
    for a, b in pairs:
        if only and a not in only:
            continue
        try:
            A, B = raw_rgba(work, a), raw_rgba(work, b)
        except FileNotFoundError as e:
            print(f"{a}: まだ描けていない（{e}）")
            continue
        G = importlib.import_module("game_art")
        s, tx, ty, score = fit(A, B)
        pad = 120
        H, W = A.shape[0] + 2 * pad, A.shape[1] + 2 * pad
        A = shade(warp(A, 1, pad, pad, (H, W)))
        B = shade(warp(B, s, tx + pad, ty + pad, (H, W)))
        # 背は閉まった姿（湯気・前に出した台を含まない）で決める。屋台は開いた姿
        ref = G.obj_box((B if b.endswith("-shut") else A)[..., 3])
        # 目録の背と幅の箱に収める（隣の店との間が 95 単位しか無い所がある）
        k = PPU * min(cat[a]["world"]["h"] / (ref[3] - ref[1] + 1), cat[a]["world"]["w"] / (ref[2] - ref[0] + 1))
        both = np.maximum(A[..., 3], B[..., 3]) > 8
        ys, xs = np.where(both)
        m = round(3 / k)
        x0, y0, x1, y1 = xs.min() - m, ys.min() - m, xs.max() + 1 + m, ys.max() + 1 + m
        w, h = round((x1 - x0) * k), round((y1 - y0) * k)
        foot = None
        for key, arr in ((b, B), (a, A)):
            im = shrink(Image.fromarray(arr, "RGBA").crop((x0, y0, x1, y1)), w, h)
            t = np.asarray(im).copy()
            t[..., 3][t[..., 3] >= 250] = 255
            t[..., 3][t[..., 3] <= 8] = 0
            t[..., :3][t[..., 3] == 0] = 0
            if foot is None:
                foot = G.anchor_of(t if b.endswith("-shut") else np.asarray(shrink(Image.fromarray(A, "RGBA").crop((x0, y0, x1, y1)), w, h)), "F1")[0]
            src = cat[key]["file"]
            n = save(Image.fromarray(t, "RGBA"), src, 82, 85)
            rows[key] = {"src": src, "w": w, "h": h, "anchor": foot, "k": round(1 / PPU, 4)}
            print(f"{key}: {w}x{h} 足元 {foot} {n / 1024:.1f}KB" + (f"（重ね: ×{s:.3f} 一致 {score:.2f}）" if key == b else ""))
    if rows:
        write_art(rows)


# ---------------------------------------------------------------- いまある建物の1階の「閉まった姿」

#: 建物の絵のうち、渡す前の面の上の端（絵の背に対する割合）と、差し替える所（前の面に対する割合の箱）。
#: 箱の外は、返ってきた絵がどう変わっていても元の絵のまま。重ね絵は下の絵を消せないので、壁の外へ張り出した物
#: （開いた雨戸・日よけの端）は、箱に入れずに残すか、同じ輪郭の物に描き替えてもらう
FRONTS: dict[str, tuple[float, list[tuple[float, float, float, float]]]] = {
    "shop-old-1": (0.45, [(0.06, 0.06, 0.945, 0.86)]),
    "shop-old-2": (0.55, [(0.07, 0.0, 0.9, 0.76)]),
    "tirana-block": (0.72, [(0.065, 0.1, 0.84, 0.9)]),
    "cafe-block": (0.66, [(0.0, 0.0, 1.0, 0.92)]),
}


#: 地の抜きで透けた所を埋める箱（前の面に対する割合。壁の中だけ）
FILL: dict[str, tuple[float, float, float, float]] = {"cafe-block": (0.085, 0.17, 0.885, 0.86)}


def front_of(key: str) -> tuple[Image.Image, int]:
    """建物の中くらいの写し（1単位 5px）と、前の面の上の端（px）"""
    art = json.loads(ART.read_text(encoding="utf-8"))[key]
    im = Image.open(PUB / art["md"]["src"].lstrip("/")).convert("RGBA")
    return im, round(FRONTS[key][0] * im.height)


def fronts(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    for key in FRONTS:
        im, y0 = front_of(key)
        im = im.crop((0, y0, im.width, im.height))
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
        bg.alpha_composite(im)
        bg.convert("RGB").save(out / f"front-{key}.png")


def overs(work: Path, only: list[str] | None) -> None:
    rows = {}
    for key, (_, boxes) in FRONTS.items():
        name = f"eat-shut-{key}"
        if only and name not in only:
            continue
        try:
            got = raw_rgba(work, name)
        except FileNotFoundError:
            print(f"{name}: まだ描けていない")
            continue
        im, y0 = front_of(key)
        base = np.asarray(im.crop((0, y0, im.width, im.height))).copy()
        H, W = base.shape[:2]
        # 白い窓枠と傘の雪が地の抜きで透けるので、壁の中（FILL の箱）だけは白の上に戻して埋める
        if key in FILL:
            x0, ya, x1, yb = (round(v * n) for v, n in zip(FILL[key], (got.shape[1], got.shape[0]) * 2))
            c = got[ya:yb, x0:x1]
            a = c[..., 3:].astype(float) / 255
            c[..., :3] = (c[..., :3] * a + 255 * (1 - a)).round()
            c[..., 3] = 255
        # 渡した絵の幅にそろえてから、細かい縮尺と位置を合わせる
        got = np.asarray(shrink(Image.fromarray(got, "RGBA"), W, round(got.shape[0] * W / got.shape[1])))
        s, tx, ty, score = fit(base, got)
        g = warp(got, s, tx, ty, (H, W)).astype(float)
        b = base.astype(float)
        zone = np.zeros((H, W), bool)
        for x0, ya, x1, yb in boxes:
            zone[round(ya * H) : round(yb * H), round(x0 * W) : round(x1 * W)] = True
        solid = (b[..., 3] > 250) & (g[..., 3] > 250)
        # 全体の色のずれを、変わっていない所（差の小さい画素）でそろえる
        for _ in range(2):
            d = np.abs(g[..., :3] - b[..., :3]).max(2)
            same = solid & (d < np.percentile(d[solid], 45))
            for c in range(3):
                k, m = np.polyfit(g[..., c][same], b[..., c][same], 1)
                g[..., c] = np.clip(g[..., c] * k + m, 0, 255)
        al = np.clip(ndi.gaussian_filter(ndi.binary_erosion(np.pad(zone, 8, mode="edge"), iterations=3, border_value=1).astype(float), 2.0)[8:-8, 8:-8], 0, 1)
        al = al * b[..., 3] / 255 * (g[..., 3] > 200)
        ys, xs = np.where(al > 0.02)
        x0, ya, x1, yb = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        o = np.dstack([g[..., :3], al * 255]).round().astype(np.uint8)[ya:yb, x0:x1]
        o[..., :3][o[..., 3] == 0] = 0
        art = json.loads(ART.read_text(encoding="utf-8"))[key]
        ax, ay = art["anchor"]
        # 足元は建物と同じ点。前の面だけの絵なので、割合が 0〜1 の外に出ることがある
        anchor = [round(float((ax * im.width - x0) / (x1 - x0)), 4), round(float((ay * im.height - y0 - ya) / (yb - ya)), 4)]
        src = catalog()[name]["file"]
        n = save(Image.fromarray(o, "RGBA"), src, 80, 80)
        rows[name] = {"src": src, "w": int(x1 - x0), "h": int(yb - ya), "anchor": anchor}
        print(f"{name}: {x1 - x0}x{yb - ya} 足元 {anchor} {n / 1024:.1f}KB（重ね ×{s:.3f} 一致 {score:.2f}）縮尺は建物の {art['w'] / im.width:.4f} 倍")
    if rows:
        write_art(rows)


# ---------------------------------------------------------------- 1枚に並べた小さい物を切り分ける

def parts(arr: np.ndarray, n: int) -> list[np.ndarray]:
    """離れた塊を大きい順に n 個。返す順は、段（上から）→ 左から"""
    al = arr[..., 3] > 40
    lab, m = ndi.label(ndi.binary_dilation(al, iterations=6))
    size = np.bincount(lab.ravel(), weights=al.ravel())
    size[0] = 0
    keep = np.argsort(size)[::-1][:n]
    if m < n:
        sys.exit(f"塊が {m} 個しか無い（{n} 個のはず）")
    cells = []
    for i in keep:
        ys, xs = np.where((lab == i) & (arr[..., 3] > 8))
        a = arr[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1].copy()
        a[..., 3][lab[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1] != i] = 0
        cells.append(((ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2, ys.max() - ys.min(), a))
    cells.sort(key=lambda c: c[0])
    rows, row = [], [cells[0]]
    for c in cells[1:]:
        if c[0] - row[-1][0] > 0.45 * max(c[2], row[-1][2]):
            rows.append(row)
            row = []
        row.append(c)
    rows.append(row)
    return [c[3] for r in rows for c in sorted(r, key=lambda c: c[1])]


def put(rows: dict, key: str, im: Image.Image, anchor: list[float], k: float | None = None, q: int = 85) -> None:
    src = f"/game/fx/{key}.webp"
    n = save(im, src, q, 85)
    rows[key] = {"src": src, "w": im.width, "h": im.height, "anchor": anchor, **({"k": k} if k else {})}
    print(f"{key}: {im.width}x{im.height} {n / 1024:.1f}KB")


#: 手に持つ物: 鍵・長さ（単位）・握る所（絵に対する割合）
HOLD = [("hold-pan", 40, [0.1, 0.5]), ("hold-turner", 36, [0.12, 0.5]), ("hold-mitt", 24, [0.12, 0.5]), ("hold-camera", 26, [0.3, 0.8]), ("hold-broom", 40, [0.12, 0.5])]
ICONS = ["ic-pot", "ic-turner", "ic-mitt", "ic-broom"]
SHADES = ["tower", "bridge", "dome", "castle", "stairs", "ship", "any"]
#: 影の色（霧の中の1色）
SHADE_RGB = (81, 98, 127)


def sheets(work: Path) -> None:
    rows: dict = {}

    def have(key: str) -> np.ndarray | None:
        try:
            return raw_rgba(work, key)
        except FileNotFoundError:
            print(f"{key}: まだ描けていない")
            return None

    if (a := have("sheet-hold")) is not None:
        for (key, L, grip), p in zip(HOLD, parts(a, len(HOLD))):
            r = L * PPU / p.shape[1]
            put(rows, key, shrink(Image.fromarray(p, "RGBA"), round(p.shape[1] * r), round(p.shape[0] * r)), grip, round(1 / PPU, 4))
    if (a := have("sheet-ic")) is not None:
        for key, p in zip(ICONS, parts(a, 4)):
            r = 88 / max(p.shape[:2])
            im = shrink(Image.fromarray(p, "RGBA"), round(p.shape[1] * r), round(p.shape[0] * r))
            box = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
            box.alpha_composite(im, ((96 - im.width) // 2, (96 - im.height) // 2))
            put(rows, key, box, [0.5, 0.5])
    if (a := have("sheet-shade")) is not None:
        for name, p in zip(SHADES, parts(a, 7)):
            r = 240 / max(p.shape[:2])
            m = shrink(Image.fromarray(p, "RGBA"), round(p.shape[1] * r), round(p.shape[0] * r))
            al = np.pad(np.asarray(m)[..., 3].astype(float), 14)
            al = ndi.gaussian_filter(al, 4.2)
            # 足元は霧に沈む（下の4分の1で薄れる）
            y = np.linspace(0, 1, al.shape[0])[:, None]
            al *= np.clip((1.02 - y) / 0.26, 0, 1) ** 0.7
            o = np.zeros((*al.shape, 4), np.uint8)
            o[..., :3] = SHADE_RGB
            o[..., 3] = al.round()
            o[..., :3][o[..., 3] == 0] = 0
            put(rows, f"shade-{name}", Image.fromarray(o, "RGBA"), [0.5, 0.92], q=40)
    if (a := have("sheet-lamp")) is not None:
        two = parts(a, 2)
        # 灯った姿と消えた姿を同じ枠に置く（足元と左右のまん中をそろえる）
        obj = []
        for p in two:
            ys, xs = np.where(p[..., 3] > 200)
            obj.append((p, (xs.min() + xs.max()) / 2, ys.max(), ys.max() - ys.min() + 1))
        r = 22 * PPU / max(o[3] for o in obj)
        for key, (p, cx, by, h) in zip(("deck-lamp-on", "deck-lamp-off"), obj):
            r1 = 22 * PPU / h
            im = shrink(Image.fromarray(p, "RGBA"), round(p.shape[1] * r1), round(p.shape[0] * r1))
            box = Image.new("RGBA", (112, 136), (0, 0, 0, 0))
            box.alpha_composite(im, (max(0, round(56 - cx * r1)), max(0, round(130 - by * r1))))
            put(rows, key, box, [0.5, round(131 / 136, 3)], round(1 / PPU, 4))
    if (a := have("sheet-seat")) is not None:
        for key, H, p in zip(("eat-table", "eat-chair"), (32, 40), parts(a, 2)):
            r = H * PPU / p.shape[0]
            put(rows, key, shrink(Image.fromarray(p, "RGBA"), round(p.shape[1] * r), round(H * PPU)), [0.5, 0.98], round(1 / PPU, 4))
    if (a := have("fx-char")) is not None:
        ys, xs = np.where(a[..., 3] > 40)
        im = Image.fromarray(a, "RGBA").crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        put(rows, "fx-char", shrink(im, 256, round(im.height * 256 / im.width)), [0.5, 1])
    if rows:
        write_art(rows)


# ---------------------------------------------------------------- 横長の絵（手すり・遠い海・霧）

def strips(work: Path) -> None:
    import importlib

    rows: dict = {}
    sys.path.insert(0, str(SKILL))
    G = importlib.import_module("game_art")

    def raw(key: str) -> Image.Image | None:
        spec = json.loads((SKILL / "game" / "world4-draw.json").read_text(encoding="utf-8"))
        v = int(spec.get("items", {}).get(key, {}).get("v", 1))
        p = G.raw_of(work, key + (str(v) if v > 1 else ""))
        if p is None:
            print(f"{key}: まだ描けていない")
        return Image.open(p) if p else None

    if (im := raw("view-sea")) is not None:
        im = im.convert("RGB")
        im = im.resize((1280, round(im.height * 1280 / im.width)), Image.LANCZOS)
        put(rows, "view-sea", im, [0.5, 0.5], q=92)
    if raw("deck-rail") is not None:
        a = raw_rgba(work, "deck-rail")
        ys, xs = np.where(a[..., 3] > 200)
        # 左右の端の斜め（切れ目の丸み）を落とし、画面の端まで続いて見えるようにする
        m = round((xs.max() - xs.min()) * 0.012)
        im = Image.fromarray(a, "RGBA").crop((xs.min() + m, ys.min(), xs.max() + 1 - m, ys.max() + 1))
        put(rows, "deck-rail", shrink(im, 1170, round(im.height * 1170 / im.width)), [0.5, 1])
    if (im := raw("sheet-fog")) is not None:
        fog_from(np.asarray(im.convert("RGB")).astype(float), rows)
    if rows:
        write_art(rows)


def fog_from(a: np.ndarray, rows: dict) -> None:
    """紺の地に白で描かせた霧2すじ。地からの明るさを濃さに読み替え、左右の端を重ね合わせてつなぐ"""
    bg = np.median(a[:8].reshape(-1, 3), 0)
    al = np.clip(((a - bg) / (255 - bg)).mean(2) * 1.04 - 0.03, 0, 1)
    W = al.shape[1]
    # 2すじのあいだ（白い所の無い行の並びのうち、上と下の両方に白い所がある、いちばん広いもの）で分ける
    lab, n = ndi.label(ndi.gaussian_filter1d(al.mean(1), 2) < 0.012)
    gaps = [np.where(lab == i)[0] for i in range(1, n + 1)]
    gaps = [g for g in gaps if g[0] > 0 and g[-1] < len(al) - 1] or sys.exit("霧の2すじが分かれていない")
    mid = int(np.median(max(gaps, key=len)))
    for key, b, h, gain in (("fog-far", al[:mid], 150, 1.0), ("fog-near", al[mid:], 260, 1.05)):
        ys = np.where(b.max(1) > 0.03)[0]
        b = b[max(0, ys[0] - 6) : ys[-1] + 7]
        ov = round(W * 0.16)
        t = np.linspace(0, 1, ov) ** 1
        body = b[:, : W - ov].copy()
        body[:, :ov] = body[:, :ov] * t + b[:, W - ov :] * (1 - t)
        body = np.clip(body * gain, 0, 1)
        n = body.shape[0]
        y = np.linspace(0, 1, n)[:, None]
        body = body * np.clip((1 - y) / 0.2, 0, 1) ** 0.8 * np.clip(y / 0.05, 0, 1)
        lit = body / max(1e-6, body.max())
        rgb = np.array([204, 219, 240.0]) + (np.array([255, 255, 255.0]) - np.array([204, 219, 240.0])) * np.clip(lit * 1.2, 0, 1)[..., None]
        im = Image.fromarray(np.dstack([rgb, body * 255]).round().astype(np.uint8), "RGBA")
        put(rows, key, shrink(im, 1024, round(n * 1024 / im.width)), [0.5, 0.5], q=70)


def weigh() -> None:
    art = json.loads(ART.read_text(encoding="utf-8"))
    fs = sorted([*(PUB / "game" / "eat").glob("*.webp"), *(PUB / "game" / "fx").glob("*.webp")])
    used = {e["src"] for e in art.values()}
    tot = px = 0
    for f in fs:
        n = f.stat().st_size
        with Image.open(f) as im:
            w, h = im.size
        tot += n
        px += w * h * 4
        s = "/" + str(f.relative_to(PUB))
        print(f"{n / 1024:7.1f}KB {w:5}x{h:<5} {s}" + ("" if s in used else "  ← 目録に無い"))
    print(f"{len(fs)}枚・{tot / 1024 / 1024:.2f}MB・開くと {px / 1024 / 1024:.0f}MB")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    ap.add_argument("cmd", choices=["fronts", "shops", "overs", "sheets", "strips", "weigh"])
    ap.add_argument("--work", type=Path)
    ap.add_argument("--only", nargs="*")
    a = ap.parse_args()
    if a.cmd == "weigh":
        weigh()
    elif not a.work:
        ap.error("--work が要る")
    elif a.cmd == "fronts":
        fronts(a.work / "refs")
    elif a.cmd in ("shops", "overs"):
        (shops if a.cmd == "shops" else overs)(a.work, a.only)
    else:
        (sheets if a.cmd == "sheets" else strips)(a.work)
    return 0


if __name__ == "__main__":
    sys.exit(main())
