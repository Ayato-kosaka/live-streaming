"""1月（お正月・jan2027）の段4〜7 の台本だけが使う部品（段1〜3 は別の台本。12月の部品は christmas/ から借りる）。

- 速く動く物は、1コマのあいだに動いた道に沿って何枚も描いて平均する（`moving`）。ぶれの無い絵が飛ぶと、絵の細かい柄が
  1秒に何度も画素をまたいで、明滅の検査（flash_check.py。#1501）に数えられる（12月の段4・段7 で実際に落ちた）
- 降る物（花びら・小判）は `Falls` にまとめ、滞在の輪の周期で書く（継ぎ目でつながる）
段の名前（t<段>_）を持たないので、ここを直して push すると 1月の台本が全部焼き直される（fx_ci/run.py の plan）。
"""
import math
import os
import sys

import cv2
import numpy as np

HERE_ = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE_, "..", ".."))
sys.path.insert(0, os.path.join(HERE_, "..", "christmas"))
import fx_stage as fs  # noqa: E402
from fx_stage import FPS, GOLD, H, W, WHITE, Art, Canvas, clamp01, ease, ease_in, ease_out, fxv, glow, lerp, ramp, sprite  # noqa: E402,F401
from xmas_kit import burst, emit_masked, soft_dot, trail  # noqa: E402,F401
from jan_low_kit import disc  # noqa: E402,F401  主役の後ろの光の丸（段1〜3 と同じもの）

ART_ROOT = os.path.join(HERE_, "..", "..", "fx_art", "jan2027")
RED = np.float32([1.0, 0.25, 0.2])
SHUTTER, BLUR_PX, BLUR_MAX = 2.0, 4.0, 40


def art(tier, name, max_side=None):
    return Art.load(os.path.join(ART_ROOT, f"t{tier}", name + ".webp"), max_side)


def pale(ar, sat, tint, mix):
    """絵の彩度を落として、淡い色を混ぜる（波・富士・雲など、主役より奥の物）"""
    im = ar.levels[0]
    lum = (im[..., :3] @ np.float32([0.30, 0.59, 0.11]))[..., None]
    c3 = (lum + (im[..., :3] - lum) * sat) * (1 - mix) + np.float32(tint) * mix * im[..., 3:4]
    return Art(np.ascontiguousarray(np.dstack([c3, im[..., 3]]).astype(np.float32)))


def soften(ar, px):
    """絵を px だけぼかす（奥の物・流れる物）"""
    return Art(np.ascontiguousarray(cv2.GaussianBlur(ar.levels[0], (0, 0), px)))


def loop_strip(ar, lap=0.14):
    """横に流し続ける帯（波）。右の端を左の端へ溶かし込んで、横に並べてもつなぎ目が見えない絵にする"""
    im = ar.levels[0]
    w = im.shape[1]
    n = int(w * lap)
    q = np.linspace(0, 1, n, dtype=np.float32)[None, :, None]
    q = q * q * (3 - 2 * q)
    out = im[:, :w - n].copy()
    out[:, :n] = im[:, :n] * q + im[:, w - n:] * (1 - q)
    return Art(np.ascontiguousarray(out))


def sticker(ar, w, col=(1.0, 0.985, 0.95)):
    """絵のまわりに白いふちを付ける（あやとのポーズ絵と同じステッカーのふち）。黒いピポが、どんな色の背景の上でも立つように。
    w は絵の px。まわりに w ぶん広がるが、置く計算が変わらないよう、絵の大きさは変えない（はみ出すぶんは余白を足して返す）"""
    im = ar.levels[0]
    p = int(w) + 3
    im = cv2.copyMakeBorder(im, p, p, p, p, cv2.BORDER_CONSTANT, value=0)
    n = int(w) * 2 + 1
    m = cv2.dilate(im[..., 3], cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n)))
    m = np.clip(cv2.GaussianBlur(m, (0, 0), 1.2) * 1.6 - 0.3, 0, 1)
    out = np.dstack([im[..., :3] + np.float32(col) * (m * (1 - im[..., 3]))[..., None], np.maximum(m, im[..., 3])])
    return Art(np.ascontiguousarray(out.astype(np.float32)))


# ------------------------------------------------------------------ 動きのぶれ
def pose_T(c):
    """どの絵（ポーズ・羽ばたきの段）を出すかを決める時刻。ぶれのために前後の時刻を描くときも、絵はそのコマの1枚に決める。
    前後の時刻のまま絵を選ぶと、切り替えの前後のコマで2つのポーズが半透明に重なり、顔が読めなくなる
    （段4 の1.8秒。運営の指摘 2026-12-22）。位置・傾き・伸び縮みだけを、前後の時刻で動かす"""
    return getattr(c, "Tpose", c.T)


def moving(st, c, cvs, fn, k=1.0, shutter=SHUTTER, px=BLUR_PX, nmax=BLUR_MAX):
    """fn(c) は、そのコマに描く絵の並び [(どの面か, 絵, x, y, 高さ, sprite の残りの引数の dict)…]（無ければ None）。
    shutter コマのあいだの動きを測り、速ければ道に沿って何枚も描いて平均する（ゆっくりなら1枚）。cvs は面の並び"""
    def at(i):
        q = st.ctx(c.clip, i)
        q.Tpose = c.T
        return fn(q)

    now = fn(c)
    if now is None:
        return None
    a, b = at(c.i - shutter / 2), at(c.i + shutter / 2)
    n = 1
    if a is not None and b is not None and c.clip != "stay":
        d = 0.0
        for p, q in zip(a, b):
            d = max(d, math.hypot(p[2] - q[2], p[3] - q[3]), abs(p[4] - q[4]),
                    abs(p[5].get("rot", 0) - q[5].get("rot", 0)) * p[4] * 0.0175)
        n = int(np.clip(math.ceil(d / px), 1, nmax))
    if n == 1:
        for w_, ar, x, y, h, kw in now or []:
            sprite(cvs[w_], ar, x, y, h, **{**kw, "k": kw.get("k", 1.0) * k})
        return now
    acc = [Canvas() for _ in cvs]
    for j in range(n):
        got = at(c.i + ((j + 0.5) / n - 0.5) * shutter)
        if got is None:
            continue
        sub = [Canvas() for _ in cvs]
        for w_, ar, x, y, h, kw in got:
            sprite(sub[w_], ar, x, y, h, **{**kw, "k": kw.get("k", 1.0) * k})
        for s, t in zip(acc, sub):
            s.P += t.P
            s.A += t.A
            s.L += t.L
    for s, cv in zip(acc, cvs):
        if s.A.any():
            cv.over(s.P / n, s.A / n)
            cv.L += s.L / n
    return now


# ------------------------------------------------------------------ 背景の1枚
class Plate:
    """人の居ない背景の1枚（1024×1536）。縦横べつの倍率で箱に敷く（横を少し詰めて、左右の端の見どころを箱に残す）。
    draw の zoom・px・py は寄り（zoom 1 で落ち着いた姿。px, py を中心に寄る）"""

    def __init__(self, path, sx=0.775, sy=0.845, soft=None):
        """soft=(彩度, 混ぜる淡い色, 混ぜる量, ぼかし px): 主役のふちがはっきり立つよう、背景の彩度と細かさを落として淡くする
        （2026-12-22。写実的で派手な背景に、主役が埋もれていた）"""
        self.rgba = fs.load_rgba(path)
        self.h, self.w = self.rgba.shape[:2]
        self.sx, self.sy = sx * 1024 / self.w, sy * 1536 / self.h
        self.win = fs.window_mask(self.rgba)
        if soft is not None:
            sat, tint, mix, blur = soft
            c3 = self.rgba[..., :3]
            lum = (c3 @ np.float32([0.30, 0.59, 0.11]))[..., None]
            c3 = (lum + (c3 - lum) * sat) * (1 - mix) + np.float32(tint) * mix
            c3 = cv2.GaussianBlur(c3.astype(np.float32), (0, 0), blur)
            self.rgba = np.ascontiguousarray(np.dstack([c3, self.rgba[..., 3]]).astype(np.float32))

    def mat(self, zoom=1.0, px=W / 2, py=H / 2, dy=0.0):
        x0 = (W - self.w * self.sx) / 2
        y0 = (H - self.h * self.sy) / 2
        return np.float32([[self.sx * zoom, 0, px + (x0 - px) * zoom], [0, self.sy * zoom, py + (y0 - py) * zoom + dy]])

    def layer(self, zoom=1.0, px=W / 2, py=H / 2, dy=0.0, blur=0.0):
        out = cv2.warpAffine(self.rgba, self.mat(zoom, px, py, dy), (W, H), flags=cv2.INTER_AREA if zoom * self.sx < 0.8 else cv2.INTER_LINEAR,
                             borderMode=cv2.BORDER_REPLICATE)
        if blur > 0.5:
            out = cv2.GaussianBlur(out, (0, 0), blur)
        return np.ascontiguousarray(out[..., :3])

    def draw(self, cv, a, grade=None, **kw):
        """a は (H,W) か (H,1) の濃さ"""
        p = self.layer(**kw)
        if grade is not None:
            p = p * np.asarray(grade, np.float32)
        a = np.broadcast_to(np.asarray(a, np.float32), (H, W)) if np.ndim(a) else np.full((H, W), float(a), np.float32)
        cv.over((p * a[..., None]).astype(np.float32), a.astype(np.float32).copy())

    def lights(self, cv, on, k, col=None, small=2, **kw):
        """描かれた灯り（提灯・窓）を on(yy, xx)（絵の割合の格子）の濃さで光らせる"""
        if k <= 0.003:
            return
        w = self.win[::small, ::small]
        ih, iw = w.shape
        yy = np.linspace(0, 1, ih, dtype=np.float32)[:, None]
        xx = np.linspace(0, 1, iw, dtype=np.float32)[None, :]
        col = GOLD * 0.9 + WHITE * 0.4 if col is None else col
        em = ((w * on(yy, xx))[..., None] * col * 0.75 * k).astype(np.float32)
        M = self.mat(**kw)
        M[:, :2] *= small
        cv.L += cv2.warpAffine(em, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


# ------------------------------------------------------------------ 降る物
class Falls:
    """花びら・小判が、ひらひら回りながら降る（滞在の輪の周期）。keep(x, y) は置いてよい濃さ（0〜1）"""

    def __init__(self, arts, n, seed, size=(18, 34), cycles=(1, 1), sway=40, y0=-60, y1=1340, spin=2, tumble=True, xs=(0, W)):
        self.arts, self.n = arts, n
        self.g = fs.Loop(n, seed, cycles=cycles)
        self.size, self.sway, self.y0, self.y1, self.spin, self.tumble, self.xs = size, sway, y0, y1, spin, tumble, xs

    def draw(self, c, cv, k, keep=None, blur=0.0, grade=None):
        if k <= 0.01:
            return
        g, a = self.g, self.g.age(c)
        for j in range(self.n):
            r = g.r[j]
            x = self.xs[0] + r[0] * (self.xs[1] - self.xs[0]) + self.sway * math.sin(6.283 * (a[j] * (1 + int(r[5] * 2)) + r[1]))
            y = self.y0 + a[j] * (self.y1 - self.y0)
            kk = k * min(1.0, a[j] / 0.06, (1 - a[j]) / 0.06)
            if keep is not None:
                kk *= keep(x, y)
            if kk <= 0.02:
                continue
            h = lerp(self.size[0], self.size[1], r[2])
            q = 6.283 * (a[j] * self.spin * (1 + int(r[3] * 2)) + r[4])
            sx = math.cos(q) if self.tumble else 1.0
            sx = math.copysign(max(0.18, abs(sx)), sx)
            rot = 360 * (a[j] * (1 if r[6] > 0.5 else -1) + r[7])
            sh = (0.82 + 0.3 * abs(sx)) if self.tumble else 1.0
            sprite(cv, self.arts[j % len(self.arts)], x, y, h, anchor=(0.5, 0.5), rot=rot, sx=sx, k=kk, blur=blur,
                   grade=np.float32([sh, sh, sh]) if grade is None else np.asarray(grade) * sh)


def gold_leaf(seed):
    """金箔のかけら（ふちが少しちぎれた四角）"""
    R = np.random.default_rng(seed)
    n = 64
    pts = [(32 + 24 * math.cos(t) * (0.7 + 0.5 * R.random()), 32 + 24 * math.sin(t) * (0.7 + 0.5 * R.random()))
           for t in np.linspace(0, 2 * math.pi, 7, endpoint=False)]
    m = np.zeros((n, n), np.float32)
    cv2.fillPoly(m, [np.int32(np.array(pts) * 16)], 1.0, cv2.LINE_AA, shift=4)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n
    sh = 0.75 + 0.45 * np.clip(1.2 - np.abs(xx - yy) * 3, 0, 1)
    col = np.dstack([1.0 * sh, 0.76 * sh, 0.30 * sh])
    return np.dstack([np.clip(col, 0, 1.15) * m[..., None], m]).astype(np.float32)


class Shower:
    """一度きりの噴き出し（小判・花びら・餅）。t0 に (x, y) から v で飛び出し、重力で落ちる"""

    def __init__(self, arts, n, seed, vx=(-520, 520), vy=(-1150, -500), g=1500, size=(26, 56), life=1.2):
        R = np.random.default_rng(seed)
        self.arts, self.n, self.gv, self.life = arts, n, g, life
        self.v = np.stack([vx[0] + R.random(n) * (vx[1] - vx[0]), vy[0] + R.random(n) * (vy[1] - vy[0])], -1)
        self.r = R.random((n, 5))
        self.size = size

    def draw(self, cv, x, y, age, k=1.0, scale=1.0, grade=None):
        if not (0 <= age < self.life) or k <= 0.01:
            return
        for j in range(self.n):
            r = self.r[j]
            ag = age - r[4] * 0.10
            if ag <= 0:
                continue
            xx = x + self.v[j, 0] * ag * scale
            yy = y + (self.v[j, 1] * ag + 0.5 * self.gv * ag * ag) * scale
            if yy > H + 80:
                continue
            kk = k * (1 - ease(ramp(age, self.life * 0.72, self.life)))
            sx = math.cos(6.283 * (ag * (1.0 + r[1]) + r[2]))
            sx = math.copysign(max(0.2, abs(sx)), sx)
            h = lerp(self.size[0], self.size[1], r[0]) * scale
            speed = math.hypot(self.v[j, 0], self.v[j, 1] + self.gv * ag) * scale / FPS
            sprite(cv, self.arts[j % len(self.arts)], xx, yy, h, anchor=(0.5, 0.5), rot=360 * (r[3] + ag * (r[1] - 0.5) * 2), sx=sx, k=kk,
                   blur=min(3.0, speed * 0.06), grade=grade)


# ------------------------------------------------------------------ 光
def beat_ring(cv, x, y, age, k=1.0, r0=60, r1=620, dur=0.7, squash=0.42, col=None, width=(7, 26)):
    """太鼓の音のように、地面をひろがる金の輪（一度きり）"""
    if not (0 <= age < dur) or k <= 0.003:
        return
    q = age / dur
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rr = lerp(r0, r1, ease_out(q))
    d = np.hypot(xx - x, (yy - y) / squash) - rr
    band = np.exp(-(d / lerp(width[0], width[1], q)) ** 2) * (1 - q) ** 1.5 * k
    col = GOLD * 1.1 + WHITE * 0.4 if col is None else col
    cv.emit((band[..., None] * col).astype(np.float32))


def reveal_ring(back, front, kit, T, t0, tint=RED, seed=78, dur=0.6):
    """キャラ絵が出る瞬間: 真ん中の後ろから金の輪と、ふちの星。登場の動画の中で消えきるよう、dur は INTRO - REVEAL 以下に
    （12月は輪が残ったまま滞在に替わり、1コマで消えていた）"""
    rv = (T - t0) / dur
    if 0 <= rv < 1:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        rr = 110 + 300 * ease_out(rv)
        d = np.hypot(xx - 360, (yy - 760) * 1.12) - rr
        band = np.exp(-(d / (8 + 26 * rv)) ** 2) * (1 - rv) ** 1.4
        back.emit((band[..., None] * (GOLD * 1.1 + WHITE * 0.5 + tint * 0.25) * 1.2).astype(np.float32))
        glow(back, 360, 760, 220, GOLD * 0.7 + WHITE * 0.2, 0.6 * (1 - rv) ** 2)
    a = T - t0
    if 0 <= a < dur:
        R = np.random.default_rng(seed)
        for k in range(26):
            ang = R.random() * 6.283
            dist = 170 + 220 * ease_out(a / dur) * (0.6 + 0.4 * R.random())
            fxv.stamp(front.L, kit.star["gold" if k % 3 else "white"], 360 + math.cos(ang) * dist * 0.9,
                      760 + math.sin(ang) * dist * 1.05, 0.85 * (1 - a / dur) ** 1.5 * (0.5 + 0.5 * R.random()))


class Motes:
    """金の粉が昇る（front）と、大きなぼけ玉（front）。光と粒だけ"""

    def __init__(self, seed, n=20, n_bok=4):
        self.d = fs.Loop(n, seed, cycles=(1, 2))
        self.b = fs.Loop(n_bok, seed + 1, cycles=(1, 1))

    def draw(self, c, kit, front, sp_f, k, tint=GOLD):
        if k <= 0.01:
            return
        dd, a3 = self.d, self.d.age(c)
        x = 60 + dd.r[:, 0] * 600 + 30 * np.sin(6.283 * (a3 + dd.r[:, 1]))
        y = 1250 - a3 * 1150
        tw = (0.5 + 0.5 * np.sin(6.283 * (a3 * 3 + dd.r[:, 2]))) ** 2
        sp_f.add_screen(x, y, GOLD[None] * (np.sin(np.pi * a3) ** 1.5 * (0.25 + 0.6 * dd.r[:, 3] ** 2) * tw * k)[:, None])
        for j in range(self.b.n):
            rr, a1 = self.b.r[j], self.b.age(c)[j]
            x = (rr[0] * 1.1 - 0.05) * W + 30 * math.sin(6.283 * (a1 + rr[1]))
            y = H * (0.95 - 0.8 * a1) - rr[2] * 120
            kk = math.sin(math.pi * a1) ** 2 * (0.07 + 0.07 * rr[3]) * k
            spr = kit.bokeh_spr(26 + rr[4] * 40, j % 3, [GOLD, tint * 0.6 + GOLD * 0.4, GOLD * 0.7 + WHITE * 0.4][j % 3], 6 + rr[5] * 6)
            fxv.stamp(front.L, spr, x, y, kk)


# ------------------------------------------------------------------ あやと（ポーズ絵。顔の幅でそろえてある）
class Poses:
    """fx_art/jan2027/t<段>/poses.json（tools/alert-theme/poses.py が書く）の、顔の位置と幅。
    at(名前, 顔の幅 px) → (絵, 高さ, 顔の真ん中の割合)。顔の真ん中を anchor に置けば、ポーズを替えても顔が跳ねない"""

    def __init__(self, tier):
        import json
        d = os.path.join(ART_ROOT, f"t{tier}")
        self.p = {}
        for name, e in json.load(open(os.path.join(d, "poses.json"), encoding="utf-8"))["poses"].items():
            ar = Art.load(os.path.join(d, name + ".webp"))
            w, h = e["size"]
            x0, y0, x1, y1 = e["face"]
            self.p[name] = dict(art=ar, w=w, h=h, fw=(x1 - x0) / w, face=((x0 + x1) / 2 / w, (y0 + y1) / 2 / h),
                                foot=(e["bottom"][0] / w, e["bottom"][1] / h), fh=(y1 - y0) / (x1 - x0))

    def at(self, name, face_w):
        q = self.p[name]
        return q["art"], face_w / q["fw"] * q["h"] / q["w"], q["face"]

    def foot(self, name):
        return self.p[name]["foot"]


def thud(T, t0, px, w=0.06):
    """ドスン、と1回だけ沈む揺れ（px 下へ。w 秒で戻る）。画面を細かく震わせると、描き込みの多い背景の柄が
    1秒に何度も画素をまたいで明滅に数えられる（段4 の1回目の焼きは、震わせたコマで箱の 4割以上だった）"""
    a = T - t0
    return px * (a / w) * math.exp(1 - a / w) if a > 0 else 0.0


def hop(p, h):
    p = clamp01(p)
    return 4 * h * p * (1 - p)


class Ribbon:
    """金の光の帯（3次ベジェの道に、光の粒を撒く。明るさの波が、滞在の輪の周期で流れる）。12月の段7 のリボンと同じ描き方"""

    def __init__(self, P, width, seed, n=640):
        R = np.random.default_rng(seed)
        self.P, self.w, self.n = P, width, n
        self.s = np.linspace(0, 1, n)
        self.o = np.clip(R.normal(0, 0.4, n), -1, 1)
        self.ph, self.m = R.random(n), R.integers(1, 3, n)

    def draw(self, c, cv, sp, kit, prog, k, j=0, laps=2):
        if prog <= 0.001 or k <= 0.003:
            return
        s = self.s
        (x0, y0), (x1, y1), (x2, y2), (x3, y3) = self.P
        m = 1 - s
        x = m ** 3 * x0 + 3 * m * m * s * x1 + 3 * m * s * s * x2 + s ** 3 * x3
        y = m ** 3 * y0 + 3 * m * m * s * y1 + 3 * m * s * s * y2 + s ** 3 * y3
        dx = 3 * m * m * (x1 - x0) + 6 * m * s * (x2 - x1) + 3 * s * s * (x3 - x2)
        dy = 3 * m * m * (y1 - y0) + 6 * m * s * (y2 - y1) + 3 * s * s * (y3 - y2)
        q = np.hypot(dx, dy) + 1e-6
        nx, ny = -dy / q, dx / q
        wob = 9 * np.sin(2 * np.pi * (s * 1.5 - c.ph + 0.3 * j))
        off = self.w * self.o + wob
        vis = np.clip((prog - s) / 0.04, 0, 1)
        flow = (0.5 + 0.5 * np.sin(2 * np.pi * (s * 3 - c.ph * laps + 0.3 * j))) ** 2
        tw = 0.5 + 0.5 * np.sin(2 * np.pi * (c.ph * self.m + self.ph))
        b = (0.3 + 0.7 * flow) * (0.4 + 0.6 * tw) * vis * k
        col = GOLD * 1.4 + WHITE * 0.4
        cx, cy = x + nx * wob, y + ny * wob
        sp.add_screen(cx, cy, col[None] * (b * 2.0)[:, None], coc=np.full(self.n, 1.0))
        sp.add_screen(x + nx * off, y + ny * off, col[None] * (b * 1.5)[:, None], coc=np.full(self.n, 1.0))
        sp.add_screen(cx[::2], cy[::2], (GOLD * 1.2)[None] * (b[::2] * 6.5)[:, None], coc=np.full(len(s[::2]), 3.5))
        sp.add_screen(cx[::4], cy[::4], (GOLD * 0.9 + RED * 0.2)[None] * (b[::4] * 13.0)[:, None], coc=np.full(len(s[::4]), 7.0))
        for i in range(0, self.n, 32):
            fxv.stamp(cv.L, kit.star["gold" if i % 64 else "white"], float((x + nx * off)[i]), float((y + ny * off)[i]), 0.7 * float(b[i]))
        if prog < 1.0:
            i = int(prog * (self.n - 1))
            fxv.stamp(cv.L, kit.star_big["gold"], float(cx[i]), float(cy[i]), 1.0 * k)
