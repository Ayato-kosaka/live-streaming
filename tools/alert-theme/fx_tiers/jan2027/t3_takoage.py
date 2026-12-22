"""段3（500〜999円・緑）: 猫の家族4匹の凧揚げ。みんなで引いた凧が空へ上がり、金の紙吹雪が舞う（#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜0.8: 金の雲がたなびく。低く飛ぶ大きな凧に引っぱられて、家族4匹が綱につかまったまま左からぴょんぴょん入ってくる
  （末っ子のピポがいちばん後ろで、宙に浮いている）
- 登場 0.8〜1.6: みんなで足をふんばって「うんとこしょ」。凧がぐいっと上を向き、1.0 から空へ駆け上がる。遠くなるほど小さく
  （1.5 で投げた人のキャラ絵）
- 山場 1.6〜2.4: 凧が空のいちばん上に着くと、後光が差し、金の紙吹雪が箱いっぱいにはじける。子どもたちが綱を放して
  ばんざいで跳ねる
- 滞在（4秒の輪）: 引く（1秒）→ 風が吹いて凧が大きく舞い、家族が引っぱられる。ピポは宙に浮く（1秒）→ 引き戻す →
  もう一度、空で紙吹雪がはじけて、子どもたちがばんざい → 綱に戻る。紙吹雪は降り続ける
- 締め 1.0秒: 家族は右へ引っぱられて帰り、凧は空の上へ抜けて、光が消える

置き方: 〜999円の決まりどおり、猫の全身はキャラ絵の箱の下の端より下〜1140 の帯に収める。
back（キャラ絵の後ろ）は箱の下半分より上に出さない。空へ上がった凧は、キャラ絵の箱（上の端 0.2）より上の空いた帯の中だけに
小さく置く（キャラ絵に重ならない。front の不透明の面の上限 2% の中）。そこへ伸びる糸は箱の右の端を通し、
下半分は back（キャラ絵の後ろ）、上半分だけを front の細い線にする。紙吹雪も、下半分の大半はキャラ絵と猫の後ろに降らせる。
段2 との差は、この「箱いっぱいの高さ」（足もとの家族 → 右の糸 → 空の凧 → 降る紙吹雪）で見せる。

絵は設定画と同じ会話で描いた（`fx_art/jan2027/t3/`）。引く・引っぱられる・ばんざいの3つの絵を同じ倍率で縮める。
綱は描いた線で、猫の上に通してから、握った手だけをもう一度重ねる（`patch_of`）。凧の尾は紅白のリボンを1コマずつ波打たせる。
"""
import math
import os
import sys

import numpy as np

ME = os.path.dirname(os.path.abspath(__file__))  # fx_stage も HERE を持つので、別の名前に
sys.path.insert(0, os.path.join(ME, "..", ".."))
sys.path.insert(0, ME)
from fx_stage import *  # noqa: E402,F401,F403
from jan_low_kit import (FOIL, FOILS, IVORY, RED, Confetti, art_dir, catmull, cloud_bank, confetti_pop, halo_rays, light_string,  # noqa: E402
                         patch_of, ribbon, rope, tail_path)
from xmas_kit import burst, pose_point  # noqa: E402
from xmas_t345 import StarSky, star_burst  # noqa: E402

SC = 0.372                       # 並べ絵 → 画面の倍率（4匹とも同じ。母の引っぱられる絵が 192px）
WHO = ("pipo", "oreo", "jimomo", "lovebu")            # 左（綱のいちばん後ろ）から
HOME = {"pipo": 82.0, "oreo": 206.0, "jimomo": 336.0, "lovebu": 482.0}
G = {"pipo": 1133.0, "oreo": 1129.0, "jimomo": 1133.0, "lovebu": 1131.0}
GRIP = {("pipo", "pull"): (0.71, 0.64), ("oreo", "pull"): (0.70, 0.67), ("jimomo", "pull"): (0.69, 0.66), ("lovebu", "pull"): (0.71, 0.63),
        ("pipo", "drag"): (0.87, 0.415), ("oreo", "drag"): (0.86, 0.42), ("jimomo", "drag"): (0.87, 0.43), ("lovebu", "drag"): (0.84, 0.40)}
SKY = (580.0, 140.0)             # 空の凧の居場所
H_SKY, H_LOW = 96.0, 166.0      # 凧の高さ（空の上・低く飛ぶとき）
RISE = (1.0, 1.6)                # 凧が駆け上がる秒
GUST, YAY = (1.0, 1.95), (2.3, 3.45)   # 滞在の輪の中の、風と、ばんざい
PAPER = FOILS + (FOIL, FOIL, np.float32([0.20, 0.62, 0.36]))   # 金が主役。紅白と、段の色の緑を少し
SPLIT = 700.0                    # 凧の真ん中がこれより上なら front に描く


class Scene(Stage):
    TIER = 3
    INTRO, STAY, OUTRO, REVEAL = 2.4, 4.0, 1.0, 1.5
    PEAK = 1.9
    VARIANTS = ("full",)
    BUDGET_KB = {"full": 5000}
    FRONT = {"full": True}
    CHAR_BOTTOM = 0.72

    def setup(self):
        a = lambda n: Art.load(os.path.join(art_dir(3), n + ".webp"))
        self.art = {(w, p): a(f"{w}_{p}") for w in WHO for p in ("pull", "drag", "yay")}
        self.paw = {k: Art(patch_of(self.art[k].levels[0], g[0], g[1], 0.155, 0.105)) for k, g in GRIP.items()}
        self.kite, self.cloud = a("kite"), a("cloud")
        self.rain = Confetti(2731, 22, w=(9, 13), h=(11, 16), cols=PAPER, laps=(1, 2))
        self.low = Confetti(2732, 46, w=(9, 14), h=(11, 17), cols=PAPER, laps=(1, 2))
        self.sky = StarSky(2733, n=70, n_big=16, y0=24, y1=1100)
        self.bok = Loop(12, 2734, cycles=(1, 1))
        self.tw = Loop(30, 2735, cycles=(2, 3))

    def s_of(self, c):
        return (c.ph * self.STAY) % self.STAY if c.clip == "stay" else 0.0

    # ---------------- 風（0〜1。滞在の GUST で強まる）
    def gust(self, s):
        return ease(ramp(s, GUST[0], GUST[0] + 0.3)) * (1 - ease(ramp(s, GUST[1] - 0.25, GUST[1])))

    # ---------------- 凧
    def kite_at(self, c, dt=0.0):
        """返す: (x, y, 高さ, 傾き, 濃さ)"""
        T = c.T - dt
        ph = c.ph - dt / self.STAY
        drift = (17 * math.sin(2 * math.pi * 2 * ph), 9 * math.sin(2 * math.pi * 3 * ph))   # 滞在の頭で 0
        if c.clip == "intro":
            if T < RISE[0]:
                # 低く飛んで、家族を引っぱって入ってくる。0.8 で家族がふんばると、ぐっと止まって上を向く
                p = ease_out(ramp(T, 0.0, 0.8))
                x = lerp(110, 626, p)
                y = 915 + 26 * math.sin(T * 9.0) * (1 - ramp(T, 0.6, 0.9)) - 22 * p
                back = math.exp(-((T - 0.92) / 0.07) ** 2)
                return x - 26 * back, y + 24 * back, H_LOW, 20 - 6 * math.sin(T * 9.0) * (1 - p) - 34 * ease(ramp(T, 0.72, 0.98)), 1.0
            q = ramp(T, *RISE)
            e = q * q * (3 - 2 * q) * 0.35 + ease_out(q) * 0.65
            x = lerp(626, SKY[0], e) + 34 * math.sin(math.pi * e)
            y = lerp(893, SKY[1], e)
            h = lerp(H_LOW, H_SKY, 1 - (1 - e) ** 5)
            k = ease(ramp(T, RISE[1], 2.4))
            return x + drift[0] * k, y + drift[1] * k, h * (1 + 0.05 * math.exp(-((T - RISE[1] - 0.04) / 0.07) ** 2)), -14 * (1 - q) + 5 * k * math.sin(2 * math.pi * 2 * ph), 1.0
        if c.clip == "outro":
            u = c.u
            q = ease_in(ramp(u, 0.0, 0.85))
            return SKY[0] + 40 * q, SKY[1] - 330 * q, H_SKY * (1 - 0.25 * q), -10 * q, 1 - ease(ramp(u, 0.55, 0.9))
        s = (ph * self.STAY) % self.STAY
        x, y, rot = SKY[0] + drift[0], SKY[1] + drift[1], 5 * math.sin(2 * math.pi * 2 * ph)
        # 風: 左へ大きく弧を描いて戻る（下がらない。尾の先まで、キャラ絵の箱より上の帯の中）
        if GUST[0] <= s < GUST[1] + 0.25:
            q = (s - GUST[0]) / (GUST[1] + 0.25 - GUST[0])
            x -= 215 * math.sin(math.pi * ease(q))
            y -= 34 * math.sin(math.pi * ease(q)) ** 2 + 10 * math.sin(2 * math.pi * ease(q))
            rot += -26 * math.sin(2 * math.pi * ease(q))
        hop = math.exp(-((s - YAY[0] - 0.06) / 0.08) ** 2)
        return x, y - 6 * hop, H_SKY * (1 + 0.05 * hop), rot, 1.0

    def draw_kite(self, cv, c, x, y, h, rot, k):
        """凧と、紅白の尾（下の2つの角から。動きに遅れてなびく）"""
        a, b = self.kite_at(c), self.kite_at(c, 0.09)
        lag = (float(np.clip((b[0] - a[0]) * 1.5, -90, 90)), float(np.clip((b[1] - a[1]) * 0.9, -20, 70)) - 26 * self.gust(self.s_of(c)))
        r = math.radians(rot)
        s_ = h / self.kite.h
        for i, (fx, col) in enumerate(((0.27, RED), (0.73, IVORY), (0.5, np.float32([0.97, 0.74, 0.26])))):
            dx, dy = (fx - 0.5) * self.kite.w * s_, 0.42 * h
            px, py = x + math.cos(r) * dx - math.sin(r) * dy, y + math.sin(r) * dx + math.cos(r) * dy
            pts, sh = tail_path(px, py, 90 + rot * 0.6 + (fx - 0.5) * -24, h * (0.66 if i < 2 else 0.52), c, i * 0.31, amp=h * 0.075, laps=5, lag=lag)
            w = np.linspace(h * 0.075, h * 0.105, len(pts))
            ribbon(cv, pts, w, col, k=k, shade=sh)
        sprite(cv, self.kite, x, y, h, anchor=(0.5, 0.5), rot=rot, k=k, rim=0.3, light_dir=(-0.4, -1.0))

    # ---------------- 家族
    def cat(self, c, w):
        """返す: (姿, 絵の名前)"""
        T, u = c.T, c.u
        i = WHO.index(w)          # 0 がいちばん後ろのピポ
        A = lambda p: self.art[w, p]
        P = lambda p, dx=0.0, lift=0.0, **k: (Pose(A(p), A(p).h * SC, HOME[w] + dx, lift, **k), p)
        lagp = 0.045 * (3 - i)     # 引く動きは母から後ろへ伝わる
        if c.clip == "intro":
            if T < 0.8:
                # 凧に引っぱられて入ってくる（後ろほど高く跳ねる。ピポはほとんど宙）
                p = ease_out(ramp(T, 0.0, 0.76))
                q = (T * 3.1 + 0.27 * i) % 1.0
                amp = (30, 20, 16, 12)[i]
                lift = arc(q, amp) + (16 * (1 - p) if i == 0 else 0)
                land = math.exp(-(q / 0.13) ** 2) + math.exp(-((1 - q) / 0.13) ** 2)
                return P("drag", -(1 - p) * 640, lift, rot=(7 if i else 11) * math.sin(6.283 * (T * 3.1 + 0.27 * i)), sx=1 + 0.06 * land, sy=1 - 0.08 * land)
            if T < 1.62 + 0.03 * i:
                # ふんばって、うんとこしょ（ぐっと倒れて、ぷるぷる）
                t = T - 0.8 - lagp
                b = math.exp(-max(0.0, t) * 9) * math.cos(max(0.0, t) * 26)
                heave = env(T, 0.86 + lagp, 0.98 + lagp, 1.35, 1.6)
                return P("pull", -14 * heave + 1.2 * math.sin(T * 70 + i) * heave, rot=-9 * heave, sx=1 + 0.12 * b, sy=1 - 0.14 * b - 0.03 * heave)
            t0, t1 = 1.62 + 0.03 * i, 2.22
            if w != "lovebu" and T < t1:
                return self.yay(P, i, ramp(T, t0, t1), 1)
            if w == "lovebu" and T < t1:
                q = ramp(T, t0, t1)
                return P("pull", 0.0, 0.0, rot=-5 * math.sin(math.pi * q), sy=1 + 0.03 * math.sin(math.pi * 4 * q))
            q = ramp(T, t1, 2.36)
            z = math.sin(math.pi * q)
            return P("pull", sx=1 + 0.08 * z, sy=1 - 0.10 * z)
        if c.clip == "outro":
            if u < 0.1:
                return P("pull", -6 * math.sin(math.pi * u / 0.1))
            p = ramp(u, 0.1, 1.0)
            q = (p * 3 + 0.27 * i) % 1.0
            land = math.exp(-(q / 0.13) ** 2) + math.exp(-((1 - q) / 0.13) ** 2)
            return P("drag", 760 * p ** 1.7, arc(q, (28, 18, 16, 12)[i]) * min(1, p * 5), rot=5 * math.sin(6.283 * q), sx=1 + 0.05 * land, sy=1 - 0.07 * land)
        s = self.s_of(c)
        g0, g1 = GUST[0] + lagp * 0.8, GUST[1] + lagp * 0.8
        if s < g0:
            # うんとこ、どっこい（輪の頭で 0・速さも 0）
            q = s / g0
            e = math.sin(math.pi * q) ** 2 * (0.75 + 0.25 * math.cos(4 * math.pi * q))
            return P("pull", -13 * e, rot=-9 * e, sx=1 + 0.03 * e, sy=1 - 0.05 * e)
        if s < g1:
            # 風で引っぱられる。つま先立ちでずるずる、ピポは宙でぱたぱた
            q = (s - g0) / (g1 - g0)
            e = math.sin(math.pi * q) ** 0.6
            up = (34, 9, 6, 4)[i] * e
            return P("drag", (26, 24, 22, 20)[i] * e, up + 5 * abs(math.sin(6.283 * 2 * q)) * e, rot=(9 if i == 0 else 4) * math.sin(6.283 * (3 if i == 0 else 2) * q) * e,
                     sx=1 - 0.02 * e, sy=1 + 0.03 * e)
        t0, t1 = YAY[0] + 0.06 * i, YAY[1] - 0.05 * (2 - i)
        if s < t0 or w == "lovebu":
            # 引き戻して、ぷるんと止まる（母はそのまま凧を引き続ける）
            t = s - g1
            b = math.exp(-t * 8) * math.cos(t * 25) * (1 - ease(ramp(s, 3.6, 3.95)))
            e = 0.0
            if w == "lovebu":
                e = math.sin(math.pi * ramp(s, 2.35, 3.8)) ** 2 * (0.65 + 0.35 * math.cos(6.283 * 3 * ramp(s, 2.35, 3.8)))
            return P("pull", -10 * e, rot=-8 * e, sx=1 + 0.12 * b, sy=1 - 0.14 * b - 0.03 * e)
        if s < t1:
            return self.yay(P, i, ramp(s, t0, t1), 2)
        t = s - t1
        b = math.exp(-t * 11) * math.cos(t * 26) * (1 - ease(ramp(s, 3.75, 3.95)))
        return P("pull", sx=1 + 0.11 * b, sy=1 - 0.13 * b)

    @staticmethod
    def yay(P, i, q, n):
        """ばんざいで n 回跳ねる"""
        lift, land = hops(q, 0.0, 1.0, n, (34, 30, 26)[i])
        side = (1, -1, 1)[i]
        pose, name = P("yay", 0.0, lift, rot=side * 7 * math.sin(math.pi * n * q), sx=1 + 0.08 * land - 0.02 * lift / 34, sy=1 - 0.10 * land + 0.03 * lift / 34)
        pose.free = ease(clamp01(q * 7)) * ease(clamp01((1 - q) * 7))   # 綱が手を離れて足もとへ落ちる具合（跳び終わりに手へ戻る）
        return pose, name

    def ceiling(self, c):
        if c.clip == "intro" and c.T < self.REVEAL:
            return 890.0
        if c.clip == "intro" and c.T < self.REVEAL + 0.9:
            return 942.0
        return 926.0

    def draw(self, c):
        T, Ti, u = c.T, c.Ti, c.u
        cv, hero, top, front, kfront = Canvas(), Canvas(), Canvas(), Canvas(), Canvas()
        subj = Canvas()
        sp_f = Splat()
        intro = c.clip == "intro"
        s = self.s_of(c)
        out_k = 1 - ease(ramp(u, 0.45, 1.0))
        k = ease(ramp(Ti, 0.0, 0.25)) * out_k
        up_k = ease(ramp(Ti, RISE[1] - 0.1, RISE[1] + 0.25)) * (1 - ease(ramp(u, 0.2, 0.7)))   # 凧が空に着いてからの光
        amb = ease(ramp(Ti, RISE[1], 2.3)) * (1 - ease(ramp(u, 0.35, 0.9)))
        ceil = self.ceiling(c)

        # 足もとの金の雲（奥の段 → 手前の段。滞在の輪でゆっくり漂う）
        cloud_bank(cv, self.cloud, ((70, 1150, 104, False, 14, 0.1, 0.80), (300, 1146, 96, True, 16, 0.45, 0.80), (640, 1150, 122, False, 14, 0.8, 0.84)), c, k)
        for j in range(self.bok.n):
            rr, a1 = self.bok.r[j], self.bok.age(c)[j]
            kk = math.sin(math.pi * a1) ** 2 * (0.10 + 0.10 * rr[4]) * (0.3 * k + 0.7 * amb)
            fxv.stamp(cv.L, self.kit.bokeh_spr(16 + rr[5] * 18, j % 2, (GOLD * 0.9, WHITE * 0.6 + GOLD * 0.5)[j % 2], 4 + rr[6] * 4),
                      40 + rr[1] * 640 + 14 * math.sin(6.283 * (a1 + rr[2])), 1120 - 180 * a1, kk)

        # 下半分の紙吹雪（キャラ絵と猫の後ろ）
        self.low.draw(cv, self.kit, c, amb, 662, 1160)

        # 家族。綱を通してから、握った手を重ねる
        fk = 1 - ease(ramp(u, 0.8, 1.0))
        node, paws = {}, []
        for w in WHO:
            pose, p = self.cat(c, w)
            contact_shadow(cv, pose.x, G[w], 58 * (1 - min(0.6, pose.lift / 70)), 0.30 * k)
            put_pose((hero, subj), pose, G[w], ceil, k=fk, rim=0.35, light_dir=(-0.4, -1.0))
            if p != "yay":
                node[w] = pose_point(pose, *GRIP[w, p], G[w], ceil)
                paws.append((w, p, pose))
            else:
                hold = pose_point(Pose(self.art[w, "pull"], self.art[w, "pull"].h * SC, HOME[w]), *GRIP[w, "pull"], G[w], ceil)
                node[w] = (lerp(hold[0], HOME[w] + 22, pose.free), lerp(hold[1], 1124.0, pose.free))
        kx, ky, kh, krot, kk_ = self.kite_at(c)
        kr = math.radians(krot)
        tie = (kx - math.sin(kr) * -0.10 * kh, ky + 0.10 * kh)      # 糸の結び目（凧の真ん中の少し下）
        # 綱: 後ろの端 → ピポ → オレオ → ジモモ → 母 → 凧。放している子の所は、足もとの雲に垂れる
        px, py = node["pipo"]
        line = [(px - 78, 1131.0), (px - 46, min(1127.0, py + 34))] + [node[w] for w in WHO]
        mx, my = node["lovebu"]
        body = catmull(line, 10)
        low = ky > SPLIT
        if low:
            sag = 10 + 16 * math.sin(T * 9) * (1 - ramp(T, 0.6, 0.85))
            mid = ((mx + tie[0]) / 2, (my + tie[1]) / 2 + sag)
            string = catmull([(mx, my), mid, tie], 16)
            rope(hero, np.vstack([body, string]), k=fk, width=3.6)
        else:
            # 母の手から右の端を通って、空の凧へ。上のほう（キャラ絵の箱の高さ）は細い光の線
            edge = 660.0 + 8 * c.osc(1) + 8 * self.gust(s)
            # 高さは母の手 → 凧の割合で決める（駆け上がる途中でも、凧より上へ行きすぎない）
            v = lambda f: lerp(my, tie[1], f)
            string = catmull([(mx, my), (lerp(mx, edge, 0.62), v(0.105)), (edge, v(0.28)), (edge + 6, v(0.55)), (lerp(edge, tie[0], 0.30), v(0.82)), tie], 22)
            solid = string[string[:, 1] > 926]
            rope(hero, np.vstack([body, solid]), k=fk, width=3.6)
            sky_pts = string[string[:, 1] < 942]
            # キャラ絵の箱の高さは、下半分を back（キャラ絵の後ろ）・上半分を front の細い線で通す
            rope(cv, string[(string[:, 1] < 940) & (string[:, 1] > 652)], k=fk * kk_, width=2.6)
            hi = string[string[:, 1] < 664]
            if len(hi) > 1:
                rope(kfront, hi, k=0.92 * fk * kk_, width=2.0)
            light_string(sp_f, sky_pts, 0.8 * fk * kk_)
            # 糸を昇る光の粒（家族の「うんとこしょ」が凧へ届く）
            m = len(sky_pts)
            for j in range(3):
                q = (c.ph * 4 + j / 3) % 1.0
                x_, y_ = sky_pts[min(m - 1, int(q * (m - 1)))]
                fxv.stamp(front.L, self.kit.star["gold"], float(x_), float(y_), 0.8 * math.sin(math.pi * q) * up_k)
        for w, p, pose in paws:
            q = Pose(self.paw[w, p], pose.h, pose.x, pose.lift, rot=pose.rot, sx=pose.sx, sy=pose.sy)
            # 同じ下げ幅で重ねる（天井で下げた分をそろえる）
            y_top = sprite_top(self.art[w, p], pose.h, (0.5, 1.0), pose.rot, pose.sx, pose.sy)
            y_ = max(G[w] - pose.lift, ceil + y_top)
            sprite(hero, q.art, pose.x, y_, pose.h, rot=pose.rot, sx=pose.sx, sy=pose.sy, k=fk)

        # 凧
        if low:
            self.draw_kite(top, c, kx, ky, kh, krot, kk_ * ease(ramp(Ti, 0.0, 0.08)))
        else:
            halo_rays(front, kx, ky, 170, (0.42 + 0.08 * c.osc(2)) * up_k, c.ph * 2, n=16)
            self.draw_kite(kfront, c, kx, ky, kh, krot, kk_)
        # 駆け上がる光の尾
        if intro and RISE[0] < T < RISE[1] + 0.35:
            P_ = np.array([self.kite_at(c, d)[:2] for d in np.linspace(0, 0.30, 24)])
            ok = P_[:, 1] < 893
            if ok.sum() > 2:
                n = 160
                i_ = np.linspace(0, ok.sum() - 1, n)
                P_ = P_[ok]
                tx, ty = np.interp(i_, np.arange(len(P_)), P_[:, 0]), np.interp(i_, np.arange(len(P_)), P_[:, 1])
                e = (1 - np.linspace(0, 1, n)) ** 1.4 * (1 - ramp(T, RISE[1], RISE[1] + 0.3))
                for off, amp in ((0.0, 9.0), (-26.0, 5.0), (26.0, 5.0)):
                    sp_f.add_screen(tx + off, ty + 30, (GOLD * 1.2 + WHITE * 0.4)[None] * (e * amp)[:, None], coc=np.full(n, 3.0))

        # ふんばった足もとの光
        if intro:
            for j, w in enumerate(WHO):
                burst(cv, self.kit, HOME[w] + 30, G[w] - 4, (T - 0.82 - 0.03 * j) / 0.4, 2740 + j, n=8, spread=44, cols=("gold", "white"))
        # またたく光（雲のまわり）
        for j in range(self.tw.n):
            rr = self.tw.r[j]
            t_ = math.sin(math.pi * self.tw.age(c)[j]) ** 6
            if t_ > 0.04:
                fxv.stamp(cv.L, self.kit.star["gold" if j % 3 else "white"], 30 + rr[0] * 660, 1040 + rr[1] * 95, 0.55 * t_ * k)

        # ---- front: 空の星・紙吹雪・凧が着いたときの閃き（光と粒だけ。凧だけが小さな絵）
        sky_k = ease(ramp(Ti, 0.2, 1.2)) * (1 - ease(ramp(u, 0.2, 0.9)))
        wave = (SKY[0], SKY[1], T - RISE[1]) if intro else ((SKY[0], SKY[1], s - YAY[0]) if c.clip == "stay" else None)
        self.sky.draw(c, self.kit, front, sp_f, 0.8 * sky_k, wave=wave)
        self.rain.draw(front, self.kit, c, amb, -30, 1180, sway=30)
        if intro:
            confetti_pop(front, self.kit, SKY[0] - 30, SKY[1] + 30, T - RISE[1], 0.78, 2750, n=24, speed=1500, up=-0.25, size=1.1, grav=700)
            star_burst(self.kit, front, sp_f, SKY[0], SKY[1], T - RISE[1], 0.95 * (1 - ease(ramp(T, 2.2, 2.4))), 2751, n=34, reach=520, rays=16)
        if c.clip == "stay":
            for sx_, seed in ((SKY[0] - 30, 2752), (120.0, 2753)):
                confetti_pop(front, self.kit, sx_, SKY[1] + 10, s - YAY[0] - (0.12 if seed == 2753 else 0), 1.45, seed, n=10, speed=1050, up=-0.12,
                             size=1.1, grav=330)
            star_burst(self.kit, front, sp_f, kx, ky, s - YAY[0], 0.55 * (1 - ease(ramp(s, 3.4, 3.7))), 2754, n=22, reach=420, rays=12, ring=True)
        sp_f.into(front)

        out = cv.finish(bloom=0.5, edge=self.edge)
        out = over_rgba(self.finish_hero(hero, bloom=0.0), out)
        out = over_rgba(top.finish(bloom=0.3, edge=self.hero_edge), out)
        self.last_subject = subj.A.copy()
        f = self.finish_front(front, bloom=0.55)
        kf = kfront.finish(bloom=0.0, edge=self.hero_edge * self.hole)
        return out, over_rgba(kf, f)
