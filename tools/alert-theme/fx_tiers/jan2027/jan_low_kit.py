"""1月（お正月）の段1〜3 の台本で共通に使う部品（紙吹雪・舞う花びら・羽根と凧の尾・綱・金の雲・後光）。

粒・星・はじけ・目印の置き方は 12月の `christmas/xmas_kit.py`・`xmas_t345.py` をそのまま借りる（同じものを2つ持たない）。
段の名前（t<段>_）を持たないので、ここを直して push すると 1月の段が全部焼き直される（fx_ci/run.py の plan）。
"""
import math
import os
import sys

import cv2
import numpy as np

HERE_LOW = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE_LOW, "..", ".."))
sys.path.insert(0, os.path.join(HERE_LOW, "..", "christmas"))
from fx_stage import GOLD, H, W, WHITE, ease_out, fxv, lerp, sprite  # noqa: E402

INK = np.float32([0.10, 0.06, 0.07])      # 絵の輪郭線の色
CREAM = np.float32([1.0, 0.95, 0.84])     # 外側のふち（設定画のステッカーのふち）
RED = np.float32([0.86, 0.13, 0.15])
IVORY = np.float32([0.99, 0.96, 0.90])
FOIL = np.float32([0.98, 0.76, 0.28])     # 金箔


def art_dir(tier):
    return os.path.join(HERE_LOW, "..", "..", "fx_art", "jan2027", f"t{tier}")


# ------------------------------------------------------------------ 面の描き込み（小さな多角形を 3倍で描いて縮める）
class Patch:
    """画面の一部だけの前掛けの面。多角形を滑らかな縁で描いて、canvas に重ねる"""
    SS = 3

    def __init__(self, x0, y0, x1, y1):
        self.x0, self.y0 = max(0, int(math.floor(x0))), max(0, int(math.floor(y0)))
        self.x1, self.y1 = min(W, int(math.ceil(x1))), min(H, int(math.ceil(y1)))
        self.ok = self.x1 > self.x0 and self.y1 > self.y0
        if self.ok:
            s = self.SS
            self.rgb = np.zeros(((self.y1 - self.y0) * s, (self.x1 - self.x0) * s, 3), np.float32)
            self.a = np.zeros(self.rgb.shape[:2], np.float32)

    def to(self, pts):
        return np.round((np.asarray(pts, np.float64) - [self.x0, self.y0]) * self.SS * 16).astype(np.int32)

    def poly(self, pts, col):
        if self.ok:
            p = self.to(pts)
            cv2.fillPoly(self.rgb, [p], tuple(float(v) for v in col), shift=4)
            cv2.fillPoly(self.a, [p], 1.0, shift=4)

    def line(self, pts, col, w):
        if self.ok:
            p = self.to(pts)
            t = max(1, int(round(w * self.SS)))
            cv2.polylines(self.rgb, [p], False, tuple(float(v) for v in col), t, shift=4)
            cv2.polylines(self.a, [p], False, 1.0, t, shift=4)

    def into(self, cv, k=1.0):
        if not self.ok or k <= 0.003:
            return
        size = (self.x1 - self.x0, self.y1 - self.y0)
        rgb = cv2.resize(self.rgb, size, interpolation=cv2.INTER_AREA) * k
        a = cv2.resize(self.a, size, interpolation=cv2.INTER_AREA) * k
        cv.over(rgb, a, self.x0, self.y0)


# ------------------------------------------------------------------ 金の紙吹雪（四角い箔が、くるくる裏返りながら降る）
FOILS = (FOIL, FOIL, np.float32([1.0, 0.86, 0.45]), FOIL, RED * 1.05, IVORY)


def foil(cv, x, y, w, h, spin, rot, col, k):
    """箔1枚。spin で裏返る（幅が縮み、正面を向いた一瞬に光る）"""
    if k <= 0.01:
        return 0.0
    cs = math.cos(spin)
    hw, hh = max(0.6, abs(cs) * w / 2), h / 2
    c_, s_ = math.cos(rot), math.sin(rot)
    quad = lambda a, b: [(x + c_ * u - s_ * v, y + s_ * u + c_ * v) for u, v in ((-a, -b), (a, -b), (a, b), (-a, b))]
    r = max(w, h) * 0.8 + 3
    p = Patch(x - r, y - r, x + r, y + r)
    lit = 0.55 + 0.5 * abs(math.cos(spin - 0.5)) + (0.12 if cs > 0 else -0.05)
    # 細い濃いふち（明るい配信の景色の上でも、箔の形が見えるように）
    p.poly(quad(hw + 0.9, hh + 0.9), np.clip(col * 0.42, 0, 1))
    p.poly(quad(hw, hh), np.clip(col * lit, 0, 1.15))
    p.into(cv, k)
    return max(0.0, math.cos(spin - 0.5)) ** 14


class Confetti:
    """降り続ける紙吹雪（滞在の輪の周期。登場でも同じ式で、濃さ k だけを上げる）"""

    def __init__(self, seed, n, w=(7, 11), h=(9, 14), cols=FOILS, laps=(1, 2)):
        R = np.random.default_rng(seed)
        self.n = n
        self.x, self.ph, self.sw = R.random(n), R.random(n), R.random(n)
        self.m = R.integers(laps[0], laps[1] + 1, n)
        self.spin = R.integers(3, 7, n) * R.choice([-1, 1], n)
        self.turn = R.integers(1, 3, n) * R.choice([-1, 1], n)
        self.p0, self.p1 = R.random(n) * 6.283, R.random(n) * 6.283
        self.w = w[0] + R.random(n) * (w[1] - w[0])
        self.h = h[0] + R.random(n) * (h[1] - h[0])
        self.col = [cols[i] for i in R.integers(0, len(cols), n)]

    def draw(self, cv, kit, c, k, y0, y1, sway=22, x0=-10, x1=W + 10, size=1.0, skip=None):
        if k <= 0.01:
            return
        for j in range(self.n):
            a = (c.ph * self.m[j] + self.ph[j]) % 1.0
            x = lerp(x0, x1, self.x[j]) + sway * math.sin(6.283 * (2 * a + self.sw[j]))
            y = lerp(y0, y1, a)
            kk = k * min(1.0, math.sin(math.pi * a) * 4)
            if skip is not None:
                kk *= skip(x, y)
            gl = foil(cv, x, y, self.w[j] * size, self.h[j] * size, 6.283 * self.spin[j] * a + self.p0[j],
                      6.283 * self.turn[j] * a + self.p1[j], self.col[j], kk)
            if gl > 0.15 and kk > 0.2:
                fxv.stamp(cv.L, kit.star["gold"], x, y, 0.55 * gl * kk)


def confetti_pop(cv, kit, x, y, age, dur, seed, n=40, speed=620, up=0.5, size=1.0, k=1.0, cols=FOILS, grav=520):
    """紙吹雪がぱんとはじける（一度きり。age は秒。dur で消えきる）"""
    if not (0 <= age < dur):
        return
    R = np.random.default_rng(seed)
    q = age / dur
    drag = (1 - math.exp(-3.2 * age)) / 3.2
    for j in range(n):
        ang = 2 * math.pi * (j + R.random()) / n
        v = speed * (0.35 + 0.65 * R.random())
        px = x + math.cos(ang) * v * drag
        py = y + (math.sin(ang) * 0.85 - up) * v * drag + grav * age * age * 0.5
        gl = foil(cv, px, py, (8 + 6 * R.random()) * size, (10 + 7 * R.random()) * size, 6.283 * (age * (2 + 3 * R.random()) + R.random()),
                  6.283 * (age * R.random() + R.random()), cols[int(R.random() * len(cols))], k * (1 - q ** 3))
        if gl > 0.15:
            fxv.stamp(cv.L, kit.star["gold"], px, py, 0.6 * gl * k * (1 - q))


# ------------------------------------------------------------------ 舞う絵（花びら・花・ぽち袋）
def flutter(cv, art, x, y, h, spin, rot, k=1.0, min_sx=0.22, **kw):
    """薄い絵1枚。spin で裏返る（横幅が縮む。0 にはしない＝線になって消えない）"""
    cs = math.cos(spin)
    sx = math.copysign(max(min_sx, abs(cs)), cs)
    lit = 0.82 + 0.18 * abs(cs)
    sprite(cv, art, x, y, h, anchor=(0.5, 0.5), rot=rot, sx=sx, k=k, grade=np.float32([lit] * 3), **kw)


class Drift:
    """滞在の輪で降り続ける絵の並び（花びら）。横へ流れながら、ひらひら落ちる"""

    def __init__(self, seed, n, h=(9, 15), laps=(1, 2), wind=60):
        R = np.random.default_rng(seed)
        self.n, self.wind = n, wind
        self.r = R.random((n, 6))
        self.m = R.integers(laps[0], laps[1] + 1, n)
        self.spin = R.integers(2, 5, n) * R.choice([-1, 1], n)
        self.turn = R.integers(1, 3, n) * R.choice([-1, 1], n)
        self.h = h[0] + self.r[:, 5] * (h[1] - h[0])

    def draw(self, cv, arts, c, k, y0, y1, x0=0.0, x1=float(W)):
        if k <= 0.01:
            return
        for j in range(self.n):
            r = self.r[j]
            a = (c.ph * self.m[j] + r[1]) % 1.0
            x = lerp(x0, x1, r[0]) + self.wind * (a - 0.5) + 16 * math.sin(6.283 * (2 * a + r[2]))
            y = lerp(y0, y1, a)
            kk = k * min(1.0, math.sin(math.pi * a) * 4)
            flutter(cv, arts[j % len(arts)], x, y, self.h[j], 6.283 * (self.spin[j] * a + r[3]), 360 * (self.turn[j] * a + r[4]), k=kk)


def bloom_pop(cv, flowers, petals, x, y, age, dur, seed, n_f=5, n_p=16, spread=120, k=1.0, top=0.0, size=1.0):
    """打つたびに咲く梅: 花が開きながら四方へ飛び、花びらが散って落ちる（一度きり。age は秒）"""
    if not (0 <= age < dur):
        return
    R = np.random.default_rng(seed)
    q = age / dur
    out = (1 - math.exp(-4.5 * age)) / (1 - math.exp(-4.5 * dur))
    for j in range(n_p):
        ang = 2 * math.pi * (j + R.random()) / n_p
        d = spread * (0.5 + 0.7 * R.random()) * out
        px = x + math.cos(ang) * d + 8 * math.sin(6.283 * (age * 1.5 + R.random()))
        py = y + math.sin(ang) * d * 0.75 + 95 * age * age
        py = max(py, top + 10)
        flutter(cv, petals[j % len(petals)], px, py, (13 + 9 * R.random()) * size, 6.283 * (age * (1 + 2 * R.random()) + R.random()),
                360 * (age * (R.random() - 0.5) * 2 + R.random()), k=k * (1 - q ** 2.5))
    for j in range(n_f):
        ang = 2 * math.pi * (j + 0.4 * R.random()) / n_f - math.pi / 2
        d = spread * (0.42 + 0.35 * R.random()) * out
        px, py = x + math.cos(ang) * d, y + math.sin(ang) * d * 0.7 + 55 * age * age
        h = (30 + 16 * R.random()) * size * ease_out(age / 0.16)
        py = max(py, top + h * 0.5)
        sprite(cv, flowers[j % len(flowers)], px, py, h, anchor=(0.5, 0.5), rot=(R.random() - 0.5) * 220 * out,
               k=k * (1 - q ** 3))


# ------------------------------------------------------------------ 凧の尾（紅白のリボン）と、綱
def ribbon(cv, pts, width, col, k=1.0, shade=None):
    """リボン1本（絵と同じ太い輪郭線とクリームのふち）。pts は根もとから先へ、shade は点ごとの明るさ"""
    pts = np.asarray(pts, np.float64)
    d = np.gradient(pts, axis=0)
    nrm = np.stack([-d[:, 1], d[:, 0]], -1) / (np.hypot(d[:, 0], d[:, 1])[:, None] + 1e-6)
    w = np.full(len(pts), width) if np.isscalar(width) else np.asarray(width)
    lo, hi = pts.min(0) - w.max() - 6, pts.max(0) + w.max() + 6
    p = Patch(lo[0], lo[1], hi[0], hi[1])
    if not p.ok:
        return
    shade = np.ones(len(pts)) if shade is None else np.asarray(shade)
    for grow, c_ in ((3.6, CREAM), (1.9, INK), (0.0, None)):
        for i in range(len(pts) - 1):
            a0, a1 = w[i] / 2 + grow, w[i + 1] / 2 + grow
            quad = [pts[i] + nrm[i] * a0, pts[i + 1] + nrm[i + 1] * a1, pts[i + 1] - nrm[i + 1] * a1, pts[i] - nrm[i] * a0]
            p.poly(quad, c_ if c_ is not None else np.clip(col * shade[i], 0, 1))
            if grow:
                e = grow / 2
                p.line([quad[0], quad[1]], c_, e)
                p.line([quad[2], quad[3]], c_, e)
    p.into(cv, k)


def tail_path(x, y, ang, length, c, phase, amp=9.0, waves=1.3, laps=3, n=26, lag=(0.0, 0.0)):
    """凧の尾の形: 根もと (x, y) から ang（度。90 が真下）の向きへ、先ほど大きく波打つ。lag は先が流される量（px）"""
    t = np.linspace(0, 1, n)
    a = math.radians(ang)
    dx, dy = math.cos(a), math.sin(a)
    wob = amp * t ** 0.8 * np.sin(2 * math.pi * (waves * t - laps * c.ph + phase))
    px = x + dx * length * t - dy * wob + lag[0] * t ** 1.6
    py = y + dy * length * t + dx * wob + lag[1] * t ** 1.6
    slope = np.cos(2 * math.pi * (waves * t - laps * c.ph + phase))
    return np.stack([px, py], -1), 0.86 + 0.16 * slope


def comet(cv, x, y, width, col, k):
    """先細りの帯（羽根の尾）。x, y は頭から尾へ。尾へ向かって細く・うすく"""
    n = len(x)
    if n < 3 or k <= 0.01:
        return
    P = np.stack([x, y], -1).astype(np.float64)
    d = np.gradient(P, axis=0)
    nrm = np.stack([-d[:, 1], d[:, 0]], -1) / (np.hypot(d[:, 0], d[:, 1])[:, None] + 1e-6)
    t = np.linspace(0, 1, n)
    w = width * (1 - t) ** 0.8 / 2
    lo, hi = P.min(0) - width, P.max(0) + width
    p = Patch(lo[0], lo[1], hi[0], hi[1])
    if not p.ok:
        return
    p.poly(np.vstack([P + nrm * w[:, None], (P - nrm * w[:, None])[::-1]]), col)
    size = (p.x1 - p.x0, p.y1 - p.y0)
    a = cv2.GaussianBlur(cv2.resize(p.a, size, interpolation=cv2.INTER_AREA), (0, 0), 1.6)
    # 濃さは頭からの近さで（いちばん近い尾の点の進み）
    yy, xx = np.mgrid[p.y0:p.y1, p.x0:p.x1].astype(np.float32)
    dist = np.hypot(xx - P[0, 0], yy - P[0, 1]) / (np.hypot(*(P[-1] - P[0])) + 1e-6)
    a = a * np.clip(1 - dist, 0, 1) ** 0.9 * k
    cv.over((a[..., None] * col).astype(np.float32), a.astype(np.float32), p.x0, p.y0)


def catmull(nodes, per=12):
    """節の点をなめらかに結ぶ"""
    P = np.asarray(nodes, np.float64)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, per, endpoint=False):
            a, b, c_, d = P[i - 1], P[i], P[i + 1], P[i + 2]
            out.append(0.5 * (2 * b + (c_ - a) * t + (2 * a - 5 * b + 4 * c_ - d) * t * t + (3 * b - a - 3 * c_ + d) * t ** 3))
    out.append(P[-2])
    return np.asarray(out)


def rope(cv, pts, k=1.0, width=3.4, col=None, ink=2.8):
    """綱（絵と同じ太い輪郭線・生成り色）"""
    pts = np.asarray(pts)
    lo, hi = pts.min(0) - 8, pts.max(0) + 8
    p = Patch(lo[0], lo[1], hi[0], hi[1])
    p.line(pts, INK, width + ink)
    p.line(pts, np.float32([0.93, 0.80, 0.55]) if col is None else col, width)
    p.into(cv, k)


# ------------------------------------------------------------------ 金の雲（足もとの帯）
def cloud_bank(cv, art, rows, c, k):
    """金の雲を並べた足もと。rows は (x, 下の端の y, 高さ, 返すか, 漂う px, 漂う位相, 明るさ) の並び"""
    if k <= 0.003:
        return
    for x, y, h, fl, dr, ph, lit in rows:
        sprite(cv, art, x + dr * math.sin(2 * math.pi * (c.ph + ph)), y, h, anchor=(0.5, 1.0), sx=-1 if fl else 1, k=k,
               grade=np.float32([lit] * 3))


def patch_of(art_rgba, u, v, ru, rv):
    """絵の一部（だ円。割合で）だけを残した RGBA。綱を持つ手を、綱の上にもう一度重ねるのに使う"""
    hh, ww = art_rgba.shape[:2]
    yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
    d = np.hypot((xx / ww - u) / ru, (yy / hh - v) / rv)
    return np.ascontiguousarray(art_rgba * np.clip((1.0 - d) / 0.12, 0, 1)[..., None])


def halo_rays(cv, x, y, r, k, phase, n=14, col=None, top=0.0):
    """後光（主役の後ろでゆっくり回る、やわらかい金の光の筋）。phase は 0〜1 で1本ぶん回る（輪でつながる）"""
    if k <= 0.003:
        return
    x0, x1, y0, y1 = max(0, int(x - r)), min(W, int(x + r)), max(0, int(y - r)), min(H, int(y + r))
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    d = np.hypot(xx - x, yy - y) / r
    th = np.arctan2(yy - y, xx - x)
    ray = (0.5 + 0.5 * np.cos(n * th + 6.283 * phase)) ** 3 * (0.75 + 0.25 * np.cos(3 * th))
    g = (0.55 * ray + 0.22) * np.clip(1 - d, 0, 1) ** 1.4
    if top:
        g = g * np.clip((yy - top) / 26.0, 0, 1)
    col = GOLD * 0.75 + WHITE * 0.2 if col is None else col
    cv.L[y0:y1, x0:x1] += (g[..., None] * col * k).astype(np.float32)


# ------------------------------------------------------------------ 主役を大きく見せる舞台（2026-12-22。10月に比べて猫が小さく、物で混み合っていた）
def mask_below(cv, y, soft=3.0):
    """この y より下を消す。大きくした猫の足もとを、手前の座布団・雪・地面に隠すとき（帯の下の端 1140 を主役が越えないように）"""
    yy = np.arange(H, dtype=np.float32)[:, None]
    m = np.clip((y - yy) / soft, 0, 1)
    cv.P *= m[..., None]
    cv.A *= m
    cv.L *= m[..., None]


def disc(cv, x, y, r, k, col=(1.0, 0.97, 0.90), ring=None, a=0.82, soft=2.0):
    """主役の後ろの光の丸（1つだけ）。ふちに細い輪。黒猫の輪郭が、どんな配信の景色の上でも立つように"""
    if k <= 0.003 or r <= 2:
        return
    p = r + 16
    x0, x1, y0, y1 = max(0, int(x - p)), min(W, int(x + p)), max(0, int(y - p)), min(H, int(y + p))
    if x1 <= x0 or y1 <= y0:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    d = np.hypot(xx - x, yy - y)
    m = (np.clip((r - d) / soft, 0, 1) * a * k * (0.80 + 0.20 * np.clip(d / r, 0, 1) ** 2)).astype(np.float32)
    cv.over(m[..., None] * np.float32(col), m, x0, y0)
    ring = GOLD if ring is None else np.float32(ring)
    for rr, w in ((r - 2, 2.6), (r - 13, 1.1)):
        g = (np.clip(w - np.abs(d - rr), 0, 1) * k * 0.95).astype(np.float32)
        cv.over(g[..., None] * ring, g, x0, y0)


def snow_mound(cv, x, y, k, size=1.0, flip=1):
    """もこもこの雪の山（絵と同じ太い線とクリームのふち）。大きくした猫の足もとを、この後ろに隠す"""
    if k <= 0.003:
        return
    t = np.linspace(0, 2 * math.pi, 60, endpoint=False)
    lumps = ((-4 * flip, -4, 66, 48), (-88 * flip, 0, 50, 40), (84 * flip, 3, 52, 36), (-44 * flip, 16, 84, 24), (46 * flip, 16, 84, 24))
    p = Patch(x - 165 * size, y - 60 * size, x + 165 * size, y + 60 * size)
    for g, col, up in ((6.5, CREAM, 0), (3.2, INK, 0), (0.0, np.float32([0.80, 0.90, 1.0]), 0), (-4.0, np.float32([1.0, 1.0, 1.0]), -5)):
        for dx, dy, rx, ry in lumps:
            p.poly(np.stack([x + (dx + np.cos(t) * (rx + g)) * size, y + (dy + up + np.sin(t) * (ry + g)) * size], -1), col)
    p.into(cv, k)


def globe(cv, x, y, r, col, k, deg, step=7.0):
    """手前で回り続ける丸い地面。(x, y) は円の真ん中、deg は回った角度（増えるほど左へ流れる）。草の印が一緒に回って、速さが見える"""
    if k <= 0.003:
        return
    half = math.degrees(math.asin(min(1.0, (W / 2 + 60 + abs(x - W / 2)) / r)))
    t = np.radians(np.linspace(-half, half, 160))
    top = y - r
    p = Patch(0, top - 10, W, H)
    col = np.float32(col)
    arc_ = lambda g: np.stack([x + np.sin(t) * (r + g), y - np.cos(t) * (r + g)], -1)
    shut = lambda P: np.vstack([P, [[W + 90, H + 40], [-90, H + 40]]])
    p.poly(shut(arc_(6.5)), CREAM)
    p.poly(shut(arc_(3.0)), INK)
    p.poly(shut(arc_(0.0)), col * 1.0 + 0.16 * (1 - col))
    p.poly(shut(arc_(-13.0)), col)
    p.poly(shut(arc_(-74.0)), col * np.float32([0.88, 0.92, 0.90]))
    a0 = math.floor(-half / step) - 1
    off = deg % step
    lap = math.floor(deg / step)
    for j in range(int(a0), int(half / step) + 3):
        n = int(j + lap)
        rr = r - (34 if n % 2 else 54)
        a = np.radians(np.linspace(-0.9, 0.9, 8) + j * step - off)
        p.line(np.stack([x + np.sin(a) * rr, y - np.cos(a) * rr], -1), col + 0.30 * (1 - col), 7.0)
    p.into(cv, k)


def on_globe(x, y, r, a):
    """丸い地面のふちの、角度 a（度。真上が 0・右がプラス）の点"""
    return x + math.sin(math.radians(a)) * r, y - math.cos(math.radians(a)) * r


def ground_y(cx, cy, r, x):
    return cy - math.sqrt(max(0.0, r * r - (x - cx) ** 2))


def deco_art(kind):
    """地面のふちに立つ小物（丸い松・のぼり旗）。絵と同じ太い線・クリームのふち"""
    s = 4
    w, h = 110 * s, 130 * s
    a = np.zeros((h, w), np.float32)
    shapes = []
    q = lambda P: np.int32(np.array(P, np.float64) * s * 16)
    if kind == "pine":
        shapes = [("p", [(50, 78), (60, 78), (62, 126), (48, 126)], (0.60, 0.36, 0.22)),
                  ("e", (55, 78, 40, 18), (0.16, 0.50, 0.30)), ("e", (55, 54, 31, 17), (0.20, 0.57, 0.34)), ("e", (55, 32, 20, 15), (0.26, 0.64, 0.38))]
    else:
        shapes = [("p", [(24, 8), (30, 8), (30, 126), (24, 126)], (0.80, 0.56, 0.30)), ("p", [(30, 12), (98, 34), (30, 58)], (1.0, 0.97, 0.90)),
                  ("e", (48, 35, 9, 9), (0.92, 0.20, 0.20))]
    rgb = np.zeros((h, w, 3), np.float32)
    for grow, c_ in ((7.0, CREAM), (3.6, INK), (0.0, None)):
        for t, g, col in shapes:
            if c_ is not None and kind != "pine" and t == "e":
                continue
            m = np.zeros((h, w), np.float32)
            if t == "p":
                cv2.fillPoly(m, [q(g)], 1.0, cv2.LINE_AA, shift=4)
            else:
                cv2.ellipse(m, (int(g[0] * s), int(g[1] * s)), (int(g[2] * s), int(g[3] * s)), 0, 0, 360, 1.0, -1, cv2.LINE_AA)
            if grow:
                n = int(grow * s) * 2 + 1
                m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n)))
            rgb = rgb * (1 - m[..., None]) + np.float32(col if c_ is None else c_) * m[..., None]
            a = np.maximum(a, m)
    im = np.dstack([rgb, a]).astype(np.float32)
    from fx_stage import Art
    return Art(cv2.resize(im, (w // 2, h // 2), interpolation=cv2.INTER_AREA))


def dots_trail(cv, pts, k, r0=6.0, gap=19.0, col=(1.0, 1.0, 1.0), edge=(0.06, 0.45, 0.72)):
    """羽根の通ったあとの丸い点（いま居る所ほど大きい）。にじんだ尾より、弧の形がはっきり見える"""
    P = np.asarray(pts, np.float64)
    if len(P) < 3 or k <= 0.01:
        return
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
    total = s[-1]
    for j, d in enumerate(np.arange(gap * 1.6, total, gap)):
        q = d / max(total, 1)
        x, y = float(np.interp(d, s, P[:, 0])), float(np.interp(d, s, P[:, 1]))
        r = r0 * (1 - 0.45 * q)
        t = np.linspace(0, 2 * math.pi, 20, endpoint=False)
        p = Patch(x - r - 5, y - r - 5, x + r + 5, y + r + 5)
        p.poly(np.stack([x + np.cos(t) * (r + 2.2), y + np.sin(t) * (r + 2.2)], -1), edge)
        p.poly(np.stack([x + np.cos(t) * r, y + np.sin(t) * r], -1), col)
        p.into(cv, k * (1 - 0.55 * q))
