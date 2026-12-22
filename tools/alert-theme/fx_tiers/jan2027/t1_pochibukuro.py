"""段1（〜199円・青）: ぽち袋がひらひら降ってきて、末っ子のピポが飛びついて抱える（画面の下の帯だけ。暗くしない。#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜0.42: 門松と鏡餅がぽんと立ち、赤い座布団の上でピポがおしりをふりふり。上から大きなぽち袋がひらひら降りてくる
- 登場 0.42〜0.92: ぐっと縮んで飛びつき、宙でぎゅっと抱きとめる（0.68）。青と金の光がはじける（0.7 で投げた人のキャラ絵）。
  座布団にぽふっと着地する
- 山場 0.92〜1.6: ぽち袋を抱えてにっこり。後ろに金の後光、小さなぽち袋がつぎつぎ舞い降りる
- 滞在（4秒の輪）: 抱えてゆらゆら（まばたき）→ 目を細めてほっぺをすりすり → 立ち上がって頭の上に掲げ、2回跳ねる → また座る
- 締め 1.0秒: ぽち袋を掲げたまま右へぴょんぴょん帰り、飾りが消える

置き方は 12月の段1〜3 と同じ決まり: 〜999円の猫は、どの枠でも全身がキャラ絵の箱の下の端より下〜箱を広げたときに切れる高さ
（1140）に収まる。物は箱の下 30%（y 896）より上に出さない（fx_check の〜999円の場所）。
絵は設定画と同じ会話で描いた（`fx_art/jan2027/t1/`）。ポーズ絵は1枚の並べ絵なので、同じ倍率（SC）で縮めて顔の大きさをそろえる。
"""
import math
import os
import sys

import numpy as np

ME = os.path.dirname(os.path.abspath(__file__))  # fx_stage も HERE を持つので、別の名前に
sys.path.insert(0, os.path.join(ME, "..", ".."))
sys.path.insert(0, ME)
from fx_stage import *  # noqa: E402,F401,F403
from jan_low_kit import art_dir, flutter, halo_rays  # noqa: E402
from xmas_kit import burst, soft_dot  # noqa: E402

SC = 0.35                      # 並べ絵 → 画面の倍率（ピポの顔の幅が約 95px）
CX = 360.0                     # 座布団とピポの真ん中
G_CUSH, W_CUSH, FLAT = 1139.0, 232.0, 0.56   # 座布団の下の端・幅・縦の縮め（横から見た厚み）
SEAT = 1110.0                  # ピポの足もと（座布団のくぼみ）
G_DECO = 1137.0
X_MATSU, H_MATSU = 166.0, 174.0
X_MOCHI, H_MOCHI = 556.0, 138.0
JUMP, CATCH, LAND = 0.48, 0.68, 0.92
H_POCHI = 68.0                 # 降ってくる大きなぽち袋（抱えた絵のぽち袋と同じ大きさ）
BLUE = np.float32([0.45, 0.75, 1.0])


class Scene(Stage):
    TIER = 1
    INTRO, STAY, OUTRO, REVEAL = 1.6, 4.0, 1.0, 0.7
    VARIANTS = ("full",)
    BUDGET_KB = {"full": 2000}
    FRONT = {"full": False}
    CHAR_BOTTOM = 0.72

    def setup(self):
        a = lambda n: Art.load(os.path.join(art_dir(1), n + ".webp"))
        self.crouch, self.jump, self.catch = a("crouch"), a("jump"), a("catch")
        self.hug, self.nuzzle, self.lift = a("hug"), a("nuzzle"), a("lift")
        self.pochi = [a(f"pochi{i}") for i in range(4)]
        self.cushion, self.matsu, self.mochi = a("cushion"), a("kadomatsu"), a("mochi")
        self.h_cush = W_CUSH * self.cushion.h / self.cushion.w
        self.fall = Loop(8, 2711, cycles=(1, 2))
        self.float_ = Loop(26, 2712, cycles=(1, 2))
        self.dust = Loop(46, 2713, cycles=(1, 2))
        self.dot = soft_dot(1.7, GOLD * 1.0 + WHITE * 0.3)
        self.dot_b = soft_dot(2.4, BLUE * 1.1 + WHITE * 0.2)

    def ceiling(self, c):
        if c.clip == "intro" and c.T < self.REVEAL:
            return 902.0
        if c.clip == "intro" and c.T < self.REVEAL + 0.9:
            return 942.0
        return 926.0

    # ---------------- ピポ
    def pipo(self, c):
        """返す: (姿, 座布団のつぶれ 0〜1)"""
        T, u = c.T, c.u
        P = lambda art, dx=0.0, lift=0.0, **k: Pose(art, art.h * SC, CX + dx, lift, **k)
        if c.clip == "intro":
            if T < 0.4:
                # おしりをふりふり（だんだん速く）
                w = env(T, 0.04, 0.12, 0.34, 0.4)
                return P(self.crouch, 4 * math.sin(T * 44) * w, rot=2.2 * math.sin(T * 44) * w), 0.25
            if T < JUMP:
                q = ease((T - 0.4) / (JUMP - 0.4))
                return P(self.crouch, sx=1 + 0.09 * q, sy=1 - 0.17 * q), 0.25 + 0.6 * q
            if T < CATCH:
                q = (T - JUMP) / (CATCH - JUMP)
                return P(self.jump, 0.0, 62 * math.sin(math.pi / 2 * ease_out(q)), sx=1 - 0.08 * math.sin(math.pi * q),
                         sy=1 + 0.10 * math.sin(math.pi * q), rot=3 * q), -0.3 * (1 - q)
            if T < LAND:
                q = (T - CATCH) / (LAND - CATCH)
                pop = math.exp(-(q / 0.25) ** 2)
                return P(self.catch, 4 * (1 - q), 56 * (1 - q * q), rot=-9 * math.sin(math.pi * q), sx=1 + 0.07 * pop,
                         sy=1 + 0.05 * pop), 0.0
            # 着地: つぶれて、ぷるんと戻る（1.6 までに止まる）
            q = T - LAND
            b = math.exp(-q * 7.5) * math.cos(q * 21) * (1 - ease(ramp(T, 1.35, 1.58)))
            return P(self.hug, sx=1 + 0.13 * b, sy=1 - 0.16 * b), 0.3 + 0.75 * b
        if c.clip == "outro":
            if u < 0.12:
                return P(self.hug, sx=1 + 0.08 * math.sin(math.pi * u / 0.12), sy=1 - 0.13 * math.sin(math.pi * u / 0.12)), 0.6
            w = ramp(u, 0.12, 1.0)
            lift, land = hops(u, 0.12, 1.0, 3, 26)
            return P(self.lift, 420 * w ** 1.25, lift, rot=5 * math.sin(6.283 * 3 * w), sx=1 + 0.07 * land, sy=1 - 0.09 * land), 0.3 * (1 - w)
        s = (c.ph * self.STAY) % self.STAY
        if s < 1.1:
            # 抱えてゆらゆら。途中で1回まばたき（目を細めた絵は同じ姿）
            q = s / 1.1
            art = self.nuzzle if 0.56 <= s < 0.66 else self.hug
            return P(art, 3 * math.sin(2 * math.pi * q), rot=4.0 * math.sin(2 * math.pi * q),
                     sy=1 + 0.018 * math.sin(2 * math.pi * 2 * q)), 0.3
        if s < 2.3:
            # ほっぺをすりすり（左右に小さく速く。ぎゅっと縮んで伸びる）
            q = (s - 1.1) / 1.2
            e = math.sin(math.pi * q) ** 0.5
            return P(self.nuzzle, 6 * math.sin(2 * math.pi * 3 * q) * e, rot=6.5 * math.sin(2 * math.pi * 3 * q) * e,
                     sx=1 + 0.03 * math.sin(2 * math.pi * 6 * q) * e, sy=1 - 0.035 * math.sin(2 * math.pi * 6 * q) * e), 0.36
        if s < 2.42:
            q = math.sin(math.pi * (s - 2.3) / 0.12)
            return P(self.hug, sx=1 + 0.09 * q, sy=1 - 0.15 * q), 0.3 + 0.6 * q
        if s < 3.5:
            # 頭の上に掲げて、2回ぴょんぴょん
            q = (s - 2.42) / 1.08
            lift, land = hops(s, 2.42, 3.5, 2, 26)
            return P(self.lift, 4.0, lift - 8, rot=6 * math.sin(2 * math.pi * q), sx=1 - 0.03 * (lift / 26) + 0.09 * land,
                     sy=1 + 0.02 * (lift / 26) - 0.11 * land), 0.3 + 0.6 * land - 0.3 * lift / 26
        q = s - 3.5
        b = math.exp(-q * 9) * math.cos(q * 24) * (1 - ease(ramp(s, 3.8, 3.97)))
        return P(self.hug, sx=1 + 0.11 * b, sy=1 - 0.14 * b), 0.3 + 0.7 * b

    def draw(self, c):
        T, Ti, u = c.T, c.Ti, c.u
        cv, hero = Canvas(), Canvas()
        intro = c.clip == "intro"
        out_k = 1 - ease(ramp(u, 0.4, 1.0))
        lit = ease(ramp(Ti, CATCH - 0.03, CATCH + 0.25)) * out_k
        flash = math.exp(-((T - CATCH - 0.03) / 0.09) ** 2) * intro

        # 後光（抱きとめると灯る。滞在の輪でゆっくり回る）
        halo_rays(cv, CX, 1036, 150, (0.62 + 0.10 * c.osc(2)) * lit + 0.6 * flash, c.ph * 2, top=905)

        # 小さなぽち袋がつぎつぎ舞い降りる（ピポの後ろ。滞在の輪で同じ落ちかた）
        g = self.fall
        a_ = g.age(c)
        fk = ease(ramp(Ti, 0.05, 0.6)) * out_k
        for j in range(g.n):
            rr = g.r[j]
            x = 62 + (j + 0.5 + 0.5 * (rr[0] - 0.5)) * (596 / g.n) + 24 * math.sin(6.283 * (1.5 * a_[j] + rr[1]) if g.m[j] % 2 == 0 else 6.283 * (a_[j] + rr[1]))
            y = 918 + 214 * a_[j]
            kk = fk * min(1.0, math.sin(math.pi * a_[j]) * 3.2)
            sw = 6.283 * ((2 if rr[2] < 0.5 else 1) * a_[j] + rr[3])
            flutter(cv, self.pochi[1 + j % 3], x, y, 40 + 10 * rr[4], sw, 22 * math.sin(6.283 * (2 * a_[j] + rr[1])), k=kk)

        # 門松と鏡餅（ぽん、と立つ）
        for art, x, h, t0 in ((self.matsu, X_MATSU, H_MATSU, 0.0), (self.mochi, X_MOCHI, H_MOCHI, 0.07)):
            p = ramp(Ti, t0, t0 + 0.26)
            s_ = back_out(p, 2.2) if intro else 1.0
            b = 0.05 * math.exp(-((T - LAND - 0.03) / 0.05) ** 2) * intro   # ピポの着地でぴょこっと揺れる
            contact_shadow(cv, x, G_DECO, 78, 0.26 * p * out_k)
            sprite(cv, art, x, G_DECO - 26 * b * 4, h * max(0.05, s_), sx=1 - b, sy=1 + b, k=min(1.0, p * 4) * out_k, rim=0.25,
                   light_dir=(-0.4, -1.0))

        # 座布団（ピポの重みでくぼむ）
        pose, press = self.pipo(c)
        ck = ease(ramp(Ti, 0.0, 0.12)) * out_k
        contact_shadow(cv, CX, G_CUSH, 150, 0.32 * ck)
        sprite(cv, self.cushion, CX, G_CUSH, self.h_cush, sx=1 + 0.05 * press, sy=FLAT * (1 - 0.16 * press), k=ck, rim=0.2,
               light_dir=(-0.4, -1.0))
        contact_shadow(cv, pose.x, SEAT, 74 * (1 - min(0.5, pose.lift / 120)), 0.34 * ck)

        # ピポと、大きなぽち袋（抱きとめるまで。左右に揺れながら降りてきて、飛びついた両手のあいだに収まる）
        big = Canvas()
        if intro and T < CATCH:
            q = clamp01(T / (JUMP + 0.06))
            x = CX - 4 + 96 * (1 - q) * math.cos(2.2 * math.pi * q)
            y = 882 + 30 * q ** 1.2 + 10 * math.sin(2.2 * math.pi * q)
            flutter(big, self.pochi[0], x, y, H_POCHI, 0.9 * math.sin(4 * math.pi * q), 30 * math.cos(2.2 * math.pi * q) * (1 - q),
                    k=ease(ramp(T, 0.0, 0.1)), min_sx=0.35)
            glow(cv, x, y, 34, GOLD * 0.6 + BLUE * 0.3, 0.35 * ramp(T, 0, 0.2))
        put_pose((hero,), pose, SEAT, self.ceiling(c), k=(1 - ease(ramp(u, 0.75, 1.0))), rim=0.35, light_dir=(-0.4, -1.0))

        # 光の粒: 抱きとめた瞬間にぱっとはじけ、滞在はぽち袋のまわりから昇る
        top = Canvas()
        if intro:
            # はじける光は顔にかぶせない: 星はピポの後ろの層、手前はぽち袋のまわりのやわらかい光だけ
            burst(cv, self.kit, CX + 8, 1010, (T - CATCH + 0.04) / 0.6, 2714, n=22, spread=150, cols=("cyan", "gold", "white"))
            glow(top, CX + 18, 1036, 38, WHITE * 0.45 + BLUE * 0.4, 0.5 * flash)
            for sd in (-1, 1):
                burst(cv, self.kit, CX + sd * 96, SEAT - 4, (T - LAND) / 0.4, 2715 + sd, n=8, spread=48, cols=("gold", "white"))
        if c.clip == "stay":
            s = (c.ph * self.STAY) % self.STAY
            for t0, seed in ((2.69, 2716), (3.23, 2717)):   # 掲げて跳んだ頂で、ぽち袋がきらり
                burst(cv, self.kit, CX + 30, 965, (s - t0) / 0.55, seed, n=16, spread=104, cols=("gold", "cyan", "white"))
        g = self.float_
        a_ = g.age(c)
        for j in range(g.n):
            rr = g.r[j]
            x = CX + (rr[0] - 0.5) * 330 + 12 * math.sin(6.283 * (a_[j] + rr[1]))
            y = 1128 - a_[j] * 205
            tw = (0.5 + 0.5 * math.sin(6.283 * (a_[j] * 3 + rr[3]))) ** 2
            kk = math.sin(math.pi * a_[j]) * (0.35 + 0.55 * rr[2]) * tw * lit
            if y > 912 and kk > 0.02:
                fxv.stamp(top.L, self.kit.star[("cyan", "gold", "white", "cyan")[j % 4]], x, y, kk)
        g = self.dust
        a_ = g.age(c)
        for j in range(g.n):
            rr = g.r[j]
            x = 40 + rr[0] * 640 + 16 * math.sin(6.283 * (a_[j] + rr[1]))
            y = 912 + a_[j] * 218
            fxv.stamp(cv.L, self.dot if j % 3 else self.dot_b, x, y, math.sin(math.pi * a_[j]) ** 0.7 * 0.5 * (0.4 + 0.6 * rr[2]) * fk)

        out = over_rgba(self.finish_hero(hero, bloom=0.0), cv.finish(bloom=0.5, edge=self.edge))
        if intro and T < CATCH:
            out = over_rgba(big.finish(bloom=0.0, edge=self.edge), out)
        return over_rgba(top.finish(bloom=0.5, edge=self.edge), out), None
