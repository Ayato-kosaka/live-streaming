"""段1（〜199円・青）: ぽち袋がひらひら降ってきて、末っ子のピポが飛びついて抱える（画面の下の帯だけ。暗くしない。#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜0.42: 光の丸の前、赤い座布団の上で大きなピポがおしりをふりふり。横に鏡餅がぽんと立ち、上からぽち袋がひらひら降りてくる
- 登場 0.42〜0.92: ぐっと縮んで飛びつき、宙でぎゅっと抱きとめる（0.68）。青と金の光がはじける（0.7 で投げた人のキャラ絵）。
  座布団にぽふっと着地する
- 山場 0.92〜1.6: ふかふかの座布団に半分しずんで、ぽち袋を抱えてにっこり。小さなぽち袋があと2枚だけ舞い降りる
- 滞在（4秒の輪）: 抱えてゆらゆら（まばたき）→ 目を細めてほっぺをすりすり → 立ち上がって頭の上に掲げ、2回跳ねる → また座る
- 締め 1.0秒: ぽち袋を掲げたまま右へぴょんぴょん帰り、飾りが消える

2026-12-22 作り直し（オーナー「10月に比べてかわいさがなくなった」）: ピポを 1.5倍に（帯の高さに入りきらない足もとは、座布団に
しずめて隠す）、門松と後光をやめて物を減らし、顔を主役にした。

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
from jan_low_kit import INK, art_dir, disc, flutter, mask_below  # noqa: E402
from xmas_kit import burst  # noqa: E402

SC = 0.525                     # 並べ絵 → 画面の倍率（ピポの顔の幅が約 143px）
CX = 336.0                     # 座布団とピポの真ん中
G_CUSH, W_CUSH, FLAT = 1206.0, 400.0, 0.54   # 座布団の下の端・幅・縦の縮め（横から見た厚み）
SEAT = 1174.0                  # ピポの足もと（座布団にしずむ。1140 から下は座布団の手前の半分が隠す）
LIP = 1124.0                   # 座布団の手前の半分が始まる高さ（ピポの体の真ん中）
G_DECO = 1184.0
X_MOCHI, H_MOCHI = 612.0, 176.0
FALLS = ((92.0, 0.12, 1), (196.0, 0.62, 3))    # 舞い降りる小さなぽち袋（x・位相・どの柄か）。抱えた1枚と合わせて3枚
JUMP, CATCH, LAND = 0.48, 0.68, 0.92
H_POCHI = (66.0, 94.0)         # 降ってくる大きなぽち袋（奥で小さく、手もとで抱えた絵のぽち袋の大きさに。上の端が箱の下 30% から出る量を fx_check の 0.5% に収める）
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
        self.cushion, self.mochi = a("cushion"), a("mochi")
        self.h_cush = W_CUSH * self.cushion.h / self.cushion.w
        self.float_ = Loop(9, 2712, cycles=(1, 2))

    def ceiling(self, c):
        if c.clip == "intro" and c.T < self.REVEAL:
            return 880.0
        if c.clip == "intro" and c.T < self.REVEAL + 0.9:
            return lerp(942.0, 926.0, ease(ramp(c.T, self.REVEAL + 0.55, self.REVEAL + 0.88)))   # 滞在（926）へ、ずれずにつなぐ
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
                return P(self.crouch, 6 * math.sin(T * 44) * w, 14, rot=2.2 * math.sin(T * 44) * w), 0.25
            if T < JUMP:
                q = ease((T - 0.4) / (JUMP - 0.4))
                return P(self.crouch, 0.0, 14, sx=1 + 0.09 * q, sy=1 - 0.17 * q), 0.25 + 0.6 * q
            if T < CATCH:
                q = (T - JUMP) / (CATCH - JUMP)
                return P(self.jump, 0.0, 92 * math.sin(math.pi / 2 * ease_out(q)), sx=1 - 0.08 * math.sin(math.pi * q),
                         sy=1 + 0.10 * math.sin(math.pi * q), rot=3 * q), -0.3 * (1 - q)
            if T < LAND:
                q = (T - CATCH) / (LAND - CATCH)
                pop = math.exp(-(q / 0.25) ** 2)
                return P(self.catch, 4 * (1 - q), 88 * (1 - q * q), rot=-9 * math.sin(math.pi * q), sx=1 + 0.07 * pop,
                         sy=1 + 0.05 * pop), 0.0
            # 着地: つぶれて、ぷるんと戻る（1.6 までに止まる）
            q = T - LAND
            b = math.exp(-q * 7.5) * math.cos(q * 21) * (1 - ease(ramp(T, 1.35, 1.58)))
            return P(self.hug, sx=1 + 0.13 * b, sy=1 - 0.16 * b), 0.3 + 0.75 * b
        if c.clip == "outro":
            if u < 0.12:
                return P(self.hug, sx=1 + 0.08 * math.sin(math.pi * u / 0.12), sy=1 - 0.13 * math.sin(math.pi * u / 0.12)), 0.3 + 0.3 * math.sin(math.pi * u / 0.12)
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

    def cushion_lip(self, cv, press, k):
        """座布団の手前の半分（ピポの足もとを隠す）。重みで真ん中がくぼみ、両わきがぷくっと盛り上がる"""
        sprite(cv, self.cushion, CX, G_CUSH, self.h_cush, sx=1 + 0.05 * press, sy=FLAT * (1 - 0.16 * press), k=k, rim=0.2, light_dir=(-0.4, -1.0))
        xx, yy = np.arange(W, dtype=np.float32)[None, :], np.arange(H, dtype=np.float32)[:, None]
        q = np.clip(np.abs(xx - CX) / 124.0, 0, 1.6)
        edge = LIP + 5 * press - 24 * np.exp(-((q - 1.0) / 0.42) ** 2) * (0.4 + 0.6 * press)
        m = np.clip((yy - edge) / 2.0, 0, 1) * np.clip((1.55 - q) / 0.25, 0, 1)
        for a in (cv.P, cv.L):
            a *= m[..., None]
        cv.A *= m
        ln = np.exp(-((yy - edge - 1) / 2.4) ** 2) * np.clip((1.28 - q) / 0.3, 0, 1) * np.clip(press * 3, 0, 1) * k * 0.85
        cv.over((ln[..., None] * INK).astype(np.float32), ln.astype(np.float32))

    def draw(self, c):
        T, Ti, u = c.T, c.Ti, c.u
        cv, hero = Canvas(), Canvas()
        intro = c.clip == "intro"
        out_k = 1 - ease(ramp(u, 0.4, 1.0))
        lit = ease(ramp(Ti, CATCH - 0.03, CATCH + 0.25)) * out_k
        flash = math.exp(-((T - CATCH - 0.03) / 0.09) ** 2) * intro

        # 光の丸（主役の後ろに1つ。抱きとめた瞬間にぽんとふくらむ）
        grow = (back_out(ramp(Ti, 0.0, 0.3), 1.4) if intro else 1.0) * (1 + 0.05 * flash)
        disc(cv, CX, 1040, 132 * max(0.0, grow), ease(ramp(Ti, 0.0, 0.15)) * out_k, col=(0.80, 0.91, 1.0), ring=(1.0, 0.80, 0.36))

        # 小さなぽち袋が2枚だけ舞い降りる（ピポの後ろ。滞在の輪で同じ落ちかた）
        fk = ease(ramp(Ti, 0.05, 0.6)) * out_k
        for x0, ph, n in FALLS:
            a_ = (c.ph + ph) % 1.0
            flutter(cv, self.pochi[n], x0 + 26 * math.sin(6.283 * (2 * a_ + ph)), 906 + 250 * a_, 84, 0.75 * math.sin(6.283 * (2 * a_ + ph)),
                    20 * math.cos(6.283 * (2 * a_ + ph)), k=fk * min(1.0, math.sin(math.pi * a_) * 3.2))

        # 鏡餅（ぽん、と立つ）
        for art, x, h, t0 in ((self.mochi, X_MOCHI, H_MOCHI, 0.07),):
            p = ramp(Ti, t0, t0 + 0.26)
            s_ = back_out(p, 2.2) if intro else 1.0
            b = 0.05 * math.exp(-((T - LAND - 0.03) / 0.05) ** 2) * intro   # ピポの着地でぴょこっと揺れる
            contact_shadow(cv, x, G_DECO, 100, 0.26 * p * out_k)
            sprite(cv, art, x, G_DECO - 26 * b * 4, h * max(0.05, s_), sx=1 - b, sy=1 + b, k=min(1.0, p * 4) * out_k, rim=0.25,
                   light_dir=(-0.4, -1.0))

        # 座布団（ピポの重みでくぼむ）
        pose, press = self.pipo(c)
        ck = ease(ramp(Ti, 0.0, 0.12)) * out_k
        contact_shadow(cv, CX, G_CUSH - 4, 250, 0.32 * ck)
        sprite(cv, self.cushion, CX, G_CUSH, self.h_cush, sx=1 + 0.05 * press, sy=FLAT * (1 - 0.16 * press), k=ck, rim=0.2,
               light_dir=(-0.4, -1.0))
        contact_shadow(cv, pose.x, LIP + 6, 120 * (1 - min(0.5, pose.lift / 160)), 0.34 * ck)

        # ピポと、大きなぽち袋（抱きとめるまで。左右に揺れながら降りてきて、飛びついた両手のあいだに収まる）
        big = Canvas()
        if intro and T < CATCH:
            q = clamp01(T / (JUMP + 0.06))
            x = CX - 4 + 120 * (1 - q) * math.cos(2.2 * math.pi * q)
            h = lerp(*H_POCHI, q)
            y = 846 + 13 * min(1.0, 1.6 * q) + 0.53 * h + 3 * math.sin(2.2 * math.pi * q)
            flutter(big, self.pochi[0], x, y, h, 0.9 * math.sin(4 * math.pi * q), 30 * math.cos(2.2 * math.pi * q) * (1 - q),
                    k=ease(ramp(T, 0.0, 0.1)), min_sx=0.35)
            glow(cv, x, y, 34, GOLD * 0.6 + BLUE * 0.3, 0.35 * ramp(T, 0, 0.2))
        put_pose((hero,), pose, SEAT, self.ceiling(c), k=(1 - ease(ramp(u, 0.75, 1.0))), rim=0.35, light_dir=(-0.4, -1.0))
        mask_below(hero, 1139.0)
        lip = Canvas()
        self.cushion_lip(lip, press, ck)

        # 光の粒: 抱きとめた瞬間にぱっとはじけ、滞在はぽち袋のまわりから昇る
        top = Canvas()
        if intro:
            # はじける光は顔にかぶせない: 星はピポの後ろの層、手前はぽち袋のまわりのやわらかい光だけ
            burst(cv, self.kit, CX + 8, 1010, (T - CATCH + 0.04) / 0.6, 2714, n=12, spread=170, cols=("cyan", "gold", "white"))
            glow(top, CX + 24, 1060, 46, WHITE * 0.45 + BLUE * 0.4, 0.5 * flash)
            for sd in (-1, 1):
                burst(cv, self.kit, CX + sd * 150, LIP, (T - LAND) / 0.4, 2715 + sd, n=6, spread=54, cols=("gold", "white"))
        if c.clip == "stay":
            s = (c.ph * self.STAY) % self.STAY
            for t0, seed in ((2.69, 2716), (3.23, 2717)):   # 掲げて跳んだ頂で、ぽち袋がきらり
                burst(cv, self.kit, CX + 34, 968, (s - t0) / 0.55, seed, n=8, spread=120, cols=("gold", "cyan", "white"))
        g = self.float_
        a_ = g.age(c)
        for j in range(g.n):
            rr = g.r[j]
            x = CX + (rr[0] - 0.5) * 440 + 12 * math.sin(6.283 * (a_[j] + rr[1]))
            y = 1128 - a_[j] * 205
            tw = (0.5 + 0.5 * math.sin(6.283 * (a_[j] * 3 + rr[3]))) ** 2
            kk = math.sin(math.pi * a_[j]) * (0.35 + 0.55 * rr[2]) * tw * lit
            if y > 912 and kk > 0.02:
                fxv.stamp(top.L, self.kit.star[("cyan", "gold", "white", "cyan")[j % 4]], x, y, kk)

        out = over_rgba(self.finish_hero(hero, bloom=0.0), cv.finish(bloom=0.5, edge=self.edge))
        out = over_rgba(lip.finish(bloom=0.0, edge=self.edge), out)
        if intro and T < CATCH:
            out = over_rgba(big.finish(bloom=0.0, edge=self.edge), out)
        return over_rgba(top.finish(bloom=0.5, edge=self.edge), out), None
