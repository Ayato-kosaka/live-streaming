"""段2（200〜499円・水色）: 兄のジモモとオレオの羽根つき。羽根が弧を描き、打つたびに梅の花が咲く（画面の下の帯。暗くしない。#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜0.4: 左右から満開の紅梅の枝がのび、金の雲がたなびく。ジモモが左から、オレオが右から跳ねてくる
- 登場 0.4〜0.67: ジモモが羽根をぽんと放り上げて、最初の一打。水色の光がはじけ、梅の花がぱっと咲く
- 山場 0.67〜2.0: 羽根が高く大きな弧を描いて（1.1 で投げた人のキャラ絵）、オレオが跳び上がって強く打ち返す（1.33）。梅が大きく咲く
- 滞在（4秒の輪）: 0.67秒ごとに打ち合う6打。ジモモの3打目と、オレオの6打目は、跳び上がっての強打（光の筋がまっすぐ走り、
  花がひとまわり大きく咲く）。打たない側は足を踏みかえて構える。花びらはずっと舞う
- 締め 1.0秒: 羽根は高く上がって光になり、ふたりはばんざいで左右へ帰る

置き方は 12月の段2 と同じ決まり: 〜999円の猫は、キャラ絵が出る瞬間のふくらみ（942）より下〜1140 に収まる。
物は箱の下 1/3（y 853）より上に出さない（fx_check の〜999円の場所）。
絵は設定画と同じ会話で描いた（`fx_art/jan2027/t2/`）。構え・打つ・跳んで打つの3つの絵を、打つ時刻のまわりで切り替える。
"""
import math
import os
import sys

import numpy as np

ME = os.path.dirname(os.path.abspath(__file__))  # fx_stage も HERE を持つので、別の名前に
sys.path.insert(0, os.path.join(ME, "..", ".."))
sys.path.insert(0, ME)
from fx_stage import *  # noqa: E402,F401,F403
from jan_low_kit import Drift, art_dir, bloom_pop, cloud_bank, comet  # noqa: E402
from xmas_kit import burst, pose_point  # noqa: E402

SC = 0.405                       # 並べ絵 → 画面の倍率（ふたりとも同じ。顔の幅が約 100px）
JX, OX = 142.0, 578.0            # ジモモ（左）・オレオ（右）
G = 1131.0
BEAT = 4.0 / 6                   # 一打の間
N_PRE = 2                        # 登場のうちに打つ数（滞在の頭の前に2打）
JUMPS = (2, 5)                   # 跳んで打つ番（0 からの番号。偶数がジモモ・奇数がオレオ）
RACK = {"hit": 0.84, "hit_y": 0.30, "jump": 0.84, "jump_y": 0.16}   # 羽子板の面の真ん中（右向きの絵の割合。オレオは左右さかさ）
H_HANE = 60.0
AQUA = np.float32([0.40, 0.88, 1.0])
UP = 26.0                        # 跳んで打つ高さ


class Scene(Stage):
    TIER = 2
    INTRO, STAY, OUTRO, REVEAL = 2.0, 4.0, 1.0, 1.1
    VARIANTS = ("full",)
    BUDGET_KB = {"full": 3000}
    FRONT = {"full": False}
    CHAR_BOTTOM = 0.72

    def setup(self):
        a = lambda n: Art.load(os.path.join(art_dir(2), n + ".webp"))
        self.art = {w: {p: a(f"{n}_{p}") for p in ("ready", "hit", "jump")} for w, n in (("j", "jimomo"), ("o", "oreo"))}
        self.hane, self.branch, self.cloud = a("hane"), a("branch"), a("cloud")
        self.flowers, self.petals = [a("ume_red"), a("ume_white")], [a("petal"), a("petal"), a("ume_white")]
        self.drift = Drift(2721, 40, h=(13, 21), laps=(1, 2), wind=70)
        self.tw = Loop(30, 2722, cycles=(2, 3))
        # 打つ所（羽子板の面の真ん中が、打つ瞬間にいる所）
        self.pt = {}
        for w in ("j", "o"):
            for kind in ("hit", "jump"):
                p = self.swing(w, kind, 0.0)
                fx = RACK[kind] if w == "j" else 1 - RACK[kind]
                self.pt[w, kind] = pose_point(p, fx, RACK[kind + "_y"], G, 926.0)

    # ---------------- 打つ番
    def beat(self, c):
        """いまの一打の番号（登場は負から。滞在は 0〜6 の輪）と、その中の進み 0〜1"""
        t = c.T - self.INTRO
        if c.clip == "stay":
            t = (c.ph * self.STAY) % self.STAY
        n = math.floor(t / BEAT + 1e-6)
        return n, t / BEAT - n

    @staticmethod
    def who(n):
        return "j" if n % 2 == 0 else "o"

    def kind(self, n):
        return "jump" if (n % 6) in JUMPS else "hit"

    def swing(self, w, kind, d):
        """打つ時刻からの秒 d（−0.05〜0.24）の、振り抜く姿"""
        side = 1 if w == "j" else -1
        home = JX if w == "j" else OX
        art = self.art[w][kind]
        q = clamp01((d + 0.05) / 0.12)
        rot = side * (lerp(-13, 0, ease(clamp01((d + 0.05) / 0.05))) + 9 * ease(clamp01(d / 0.16)))
        st = math.exp(-((d - 0.01) / 0.05) ** 2)
        lift = 0.0
        if kind == "jump":
            lift = UP * max(0.0, 1 - ((d - 0.03) / 0.21) ** 2)
        return Pose(art, art.h * SC, home + side * (8 + 10 * q), lift, rot=rot, sx=1 + 0.07 * st, sy=1 - 0.03 * st)

    def cat(self, c, w):
        T, Ti, u = c.T, c.Ti, c.u
        side = 1 if w == "j" else -1
        home = JX if w == "j" else OX
        A = self.art[w]
        R = lambda dx=0.0, lift=0.0, **k: Pose(A["ready"], A["ready"].h * SC, home + side * dx, lift, **k)
        if c.clip == "intro":
            t0, t1 = (0.04, 0.4) if w == "j" else (0.1, 0.56)
            if T < t0:
                return None
            if T < t1:
                p = ease_out(ramp(T, t0, t1))
                lift, land = hops(T, t0, t1, 2 if w == "j" else 3, 26)
                return R(-(1 - p) * 330, lift, rot=side * 5 * (1 - p), sx=1 + 0.09 * land, sy=1 - 0.11 * land)
        if c.clip == "outro":
            if u < 0.2:
                return self.swing(w, "hit", 0.03 + u) if w == "j" and u < 0.16 else R(sx=1 + 0.05, sy=0.93)
            p = ramp(u, 0.2, 1.0)
            lift, land = hops(u, 0.2, 1.0, 3, 24)
            art = A["jump"]
            return Pose(art, art.h * SC, home - side * 330 * p ** 1.3, lift, rot=side * 7 * math.sin(6.283 * 3 * p), sx=1 + 0.08 * land,
                        sy=1 - 0.1 * land)
        # いちばん近い自分の打つ番からの秒
        n, f = self.beat(c)
        best = None
        for m in range(n - 2, n + 3):
            if self.who(m) == w and (m >= -N_PRE):
                d = (n + f - m) * BEAT
                if best is None or abs(d) < abs(best[0]):
                    best = (d, self.kind(m))
        d, kind = best
        if -0.05 <= d < 0.24:
            return self.swing(w, kind, d)
        if 0.24 <= d < 0.36:
            q = math.sin(math.pi * (d - 0.24) / 0.12)
            return R(6 * (1 - (d - 0.24) / 0.12), sx=1 + 0.09 * q, sy=1 - 0.12 * q)
        if -0.24 <= d < -0.05:
            # 溜め: ぐっと沈んで、羽子板を引く
            q = ease((d + 0.24) / 0.19)
            return R(-12 * q, 0.0, rot=-side * 8 * q, sx=1 + (0.08 if kind == "jump" else 0.05) * q, sy=1 - (0.16 if kind == "jump" else 0.09) * q)
        # 待つあいだは、足を踏みかえて小さく跳ねる（溜めの頭と着地の尻で 0）
        lo, hi = (0.36, 2 * BEAT - 0.24)
        x = d if d > 0 else d + 2 * BEAT
        q = clamp01((x - lo) / (hi - lo))
        lift, land = hops(q, 0.0, 1.0, 2, 13)
        return R(-10 * math.sin(math.pi * q) * math.cos(math.pi * q), lift, rot=side * 3.5 * math.sin(2 * math.pi * q),
                 sx=1 + 0.05 * land * math.sin(math.pi * q), sy=1 - 0.06 * land * math.sin(math.pi * q))

    # ---------------- 羽根の道
    def hane_at(self, c, dt=0.0):
        """いま（dt 秒前）の羽根の (x, y, vx, vy, 強打か, 濃さ)。無ければ None"""
        t = (c.T - self.INTRO) - dt
        if c.clip == "stay":
            t = ((c.ph * self.STAY) - dt) % self.STAY
        n = math.floor(t / BEAT + 1e-6)
        f = clamp01(t / BEAT - n)
        if c.clip == "outro" and t >= 0:
            # 最後の一打は高く上がって、光になって消える
            x0, y0 = self.pt["j", "hit"]
            q = clamp01(t / 0.55)
            return x0 + 190 * q, y0 - 150 * ease_out(q), 190, -300 * (1 - q), False, 1 - ease(ramp(q, 0.55, 1.0))
        if n < -N_PRE:
            # 放り上げて、最初の一打を待つ
            t0 = -N_PRE * BEAT
            s = clamp01((t - (t0 - 0.27)) / 0.27)
            if t < t0 - 0.27:
                return None
            x1, y1 = self.pt["j", "hit"]
            return lerp(x1 - 6, x1, s), lerp(y1 + 26, y1, s) - arc(s, 74), 1.0, -1 + 2 * s, False, 1.0
        n1 = n + 1
        k0, k1 = self.kind(n), self.kind(n1)
        x0, y0 = self.pt[self.who(n), k0]
        x1, y1 = self.pt[self.who(n1), k1]
        hgt = 128.0 if n == -N_PRE else (6.0 if k0 == "jump" else 58.0)
        if k0 == "jump":
            f = f ** 0.8     # 強打は出だしが速い
        x, y = lerp(x0, x1, f), lerp(y0, y1, f) - arc(f, hgt)
        return x, y, (x1 - x0), (y1 - y0) - 4 * hgt * (1 - 2 * f), k0 == "jump", 1.0

    def draw(self, c):
        T, Ti, u = c.T, c.Ti, c.u
        cv, hero, top = Canvas(), Canvas(), Canvas()
        sp = Splat()
        intro = c.clip == "intro"
        out_k = 1 - ease(ramp(u, 0.4, 1.0))
        k = ease(ramp(Ti, 0.0, 0.22)) * out_k

        # 紅梅の枝（左右からのびてくる。風でゆれる）と、金の雲
        gr = back_out(ramp(Ti, 0.0, 0.42), 1.3) if intro else 1.0
        sway = 1.8 * c.osc(1) + 0.8 * c.osc(2, 0.2)
        for side, x in ((1, -52.0), (-1, W + 52.0)):
            # 猫より一段奥: 少し暗く、ほんの少しぼかして、猫の輪郭を立たせる
            sprite(cv, self.branch, x, 1112.0, 214.0 * max(0.05, gr), anchor=(0.02, 0.98), rot=side * (sway - 6 * (1 - min(1, gr))), sx=side, k=k,
                   blur=0.9, grade=np.float32([0.80, 0.74, 0.80]))
        cloud_bank(cv, self.cloud, ((JX + 8, 1176, 92, False, 8, 0.0, 0.94), (OX - 8, 1176, 92, True, 8, 0.4, 0.94), (360, 1176, 66, False, 14, 0.7, 1.0)), c, k)

        # 舞う花びら（猫の後ろと、手前に少し）
        amb = ease(ramp(Ti, 0.3, 1.2)) * (1 - ease(ramp(u, 0.3, 0.9)))
        self.drift.draw(cv, self.petals, c, 0.95 * amb, 884, 1140)

        # 打つたびに梅が咲く（滞在の輪で同じ番が同じ花。登場の2打は番 4・5 と同じ）
        for m in range(6):
            base = self.INTRO + m * BEAT
            for age, _ in c.events(base, self.STAY, first=self.INTRO - N_PRE * BEAT - 0.01, dur=1.1):
                if c.clip == "outro" and T - age > self.INTRO + 0.01:
                    continue
                w = self.who(m)
                big = self.kind(m) == "jump"
                x, y = self.pt[w, "jump" if big else "hit"]
                sd = 2730 + m
                ek = 1 - ease(ramp(u, 0.3, 0.9))
                bloom_pop(cv, self.flowers if w == "o" else self.flowers[::-1], self.petals, x, y, age, 1.1, sd, n_f=9 if big else 6, n_p=22 if big else 14,
                          spread=178 if big else 126, k=ek, top=862.0, size=1.12 if big else 1.0)
                fl = math.exp(-(age / 0.07) ** 2)
                glow(top, x, y, 34 if big else 26, AQUA * 0.7 + WHITE * 0.6, (0.95 if big else 0.7) * fl * ek)
                burst(cv, self.kit, x, y, age / 0.5, sd + 20, n=20 if big else 14, spread=130 if big else 84, cols=("cyan", "white", "cyan"), k=ek)
                if age < 0.4:
                    # 水色の光の輪
                    r = 16 + (120 if big else 78) * ease_out(age / 0.4)
                    an = np.linspace(0, 2 * math.pi, 150, endpoint=False)
                    yy = y + np.sin(an) * r * 0.8
                    vis = np.clip((yy - 866) / 20, 0, 1)[:, None]
                    sp.add_screen(x + np.cos(an) * r, yy, (AQUA * 1.1 + WHITE * 0.4)[None] * vis * (1.1 * (1 - age / 0.4) ** 1.4 * ek), coc=np.full(150, 1.7))

        # ふたり
        ceil = 900.0 if intro and T < self.REVEAL else (942.0 if intro and T < self.REVEAL + 0.9 else 926.0)
        fk = 1 - ease(ramp(u, 0.7, 1.0))
        for w in ("j", "o"):
            p = self.cat(c, w)
            if p is None:
                continue
            contact_shadow(cv, p.x, G, 70 * (1 - min(0.6, p.lift / 60)), 0.32 * k)
            put_pose((hero,), p, G, ceil, k=fk, rim=0.35, light_dir=(-0.4, -1.0))

        # 羽根（いつも玉が先。光の尾を引く）
        h = self.hane_at(c)
        if h is not None:
            x, y, vx, vy, hard, hk = h
            tail = []
            for i in range(1, 41):
                g = self.hane_at(c, i / 100.0)
                if g is None:
                    break
                if tail and math.hypot(g[0] - tail[-1][0], g[1] - tail[-1][1]) > 60:
                    break
                tail.append((g[0], g[1]))
            if tail:
                P = np.array([(x, y)] + tail)
                n = 150
                t_ = np.linspace(0, 1, n)
                i_ = np.linspace(0, len(P) - 1, n)
                tx, ty = np.interp(i_, np.arange(len(P)), P[:, 0]), np.interp(i_, np.arange(len(P)), P[:, 1])
                e = (1 - t_) ** 1.5 * hk
                # 明るい配信の景色の上でも弧が見えるように、うすい水色の帯を敷く（先細り）
                comet(cv, tx[::3], ty[::3], 17.0 if hard else 12.0, np.float32([0.72, 0.95, 1.0]), 0.62 * hk)
                sp.add_screen(tx, ty, (WHITE * 0.8 + AQUA * 0.9)[None] * (e * (3.4 if hard else 2.6))[:, None], coc=np.full(n, 1.8))
                sp.add_screen(tx[::2], ty[::2], (AQUA * 1.1)[None] * (e[::2] * (11.0 if hard else 7.5))[:, None], coc=np.full(len(tx[::2]), 5.0))
            ang = math.degrees(math.atan2(vy, vx)) - 90
            sprite(top, self.hane, x, y, H_HANE * (1.12 if hard else 1.0), anchor=(0.5, 0.62), rot=ang, k=hk, rim=0.3, light_dir=(-0.3, -1.0))
            if c.clip == "outro":
                burst(top, self.kit, x, y, (u - 0.3) / 0.5, 2760, n=14, spread=60, cols=("cyan", "gold", "white"))
        # またたく光（枝と雲のまわり）
        for j in range(self.tw.n):
            rr = self.tw.r[j]
            tw = math.sin(math.pi * self.tw.age(c)[j]) ** 6
            if tw > 0.04:
                fxv.stamp(cv.L, self.kit.star[("gold", "white", "cyan")[j % 3]], 30 + rr[0] * 660, 905 + rr[1] * 225, 0.6 * tw * amb)
        sp.into(cv)

        out = cv.finish(bloom=0.5, edge=self.edge)
        out = over_rgba(self.finish_hero(hero, bloom=0.0), out)
        return over_rgba(top.finish(bloom=0.45, edge=self.edge), out), None
