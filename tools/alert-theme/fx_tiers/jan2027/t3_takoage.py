"""段3（500〜999円・緑）: 猫の家族4匹の凧揚げ。みんなで引いた凧が空へ上がり、金の紙吹雪が舞う（#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜0.8: 丸い若草の地面がせり上がって回りはじめ、大きなピポが凧の糸を引いて左から走り込む。あとから兄弟と母さんが
  ぴょんぴょん追いかけてくる。凧はまだ低い
- 登場 0.9〜1.6: ピポがぴょーんと大きく跳ぶと、凧が風をつかんで、うしろの空へ駆け上がる（1.5 で投げた人のキャラ絵）
- 山場 1.6〜2.4: 凧が空のいちばん上に着くと、紙吹雪がぱっとはじける。みんなは走り続ける
- 滞在（4秒の輪）: 地面が左へ回り続け、松とのぼり旗がつぎつぎ流れる。ピポが走り、3匹が追いかけて弾む。途中で風が吹くと凧が大きく
  舞ってピポの体が浮き、そのあと3匹がばんざいで跳ねる
- 締め 1.0秒: みんな右へ走り抜け、凧は空の上へ抜けて、光が消える

2026-12-22 作り直し（オーナー「10月に比べてかわいさがなくなった」「手前の背景が回ってたら疾走感あるかも」）: 綱引きのように座って引くのを
やめ、ピポが回る地面の上を走る形にした。ピポは 1.4倍。金の雲・またたく光をやめ、紙吹雪は 3分の1 に。

置き方: 猫はどの枠でも下の帯（〜1140）に収まる。凧はキャラ絵の箱より上（箱の上の端 0.2 より上）なので front に描く
（糸はキャラ絵の箱の高さでは back。横長のキャラ絵でも、糸が絵の途中で切れて見えない）。
地面の回りかたは、滞在の輪（4秒）で小物の並びがちょうど一巡する速さ（`OMEGA`）。走る絵は貯金箱のピポと同じ4枚。

2026-12-24 明滅を下げた（本物の配信画面の録画で 25.2%・滞在のあいだも 20% 前後。線は 25%）: 数えられていたのは光ではなく、白いふちの
猫たちの細かい上下。走る絵は1秒に 8枚、弾みは1歩に1回、追いかける3匹は1秒に2歩で少し低く。走り込むあいだは横へ流す（`put_run`）。
"""
import math
import os
import sys

import numpy as np

ME = os.path.dirname(os.path.abspath(__file__))  # fx_stage も HERE を持つので、別の名前に
sys.path.insert(0, os.path.join(ME, "..", ".."))
sys.path.insert(0, ME)
from fx_stage import *  # noqa: E402,F401,F403
from jan_low_kit import (FOIL, FOILS, IVORY, RED, Confetti, Patch, art_dir, catmull, confetti_pop, deco_art, globe, ground_y,  # noqa: E402
                         mask_below, on_globe, ribbon, rope, tail_path)
from xmas_kit import burst, pose_point  # noqa: E402
from xmas_t345 import StarSky, star_burst  # noqa: E402

SC = 0.32                        # 追いかける3匹の倍率（ピポより一回り小さく。母がいちばん背が高い）
RUN_H = 0.95                     # ピポの走る絵 → 画面の倍率（高さ約 190px。前の 1.4倍）
WHO = ("lovebu", "jimomo", "oreo")                    # 追いかける3匹（後ろから）
HOME = {"pipo": 484.0, "oreo": 316.0, "jimomo": 204.0, "lovebu": 84.0}
GLOBE = (300.0, 2212.0, 1100.0)  # 丸い地面（円の真ん中と半径。真上が y 1112）
GREEN = (0.385, 0.66, 0.29)      # 若草色（#62A84A）
DECO = 14.0                      # 小物の間（度）。松と旗が交互で、28度で一巡
OMEGA = 28.0 * 3 / 4.0           # 1秒に回る角度（滞在の4秒で、並びがちょうど3巡）
HOLD = (0.30, 0.40)              # 走る絵の中の、糸を結んだ所（たすきの肩）
SKY = (158.0, 142.0)             # 空の凧の居場所（ピポの後ろの空）
H_SKY, H_LOW = 104.0, 150.0      # 凧の高さ（空の上・低く飛ぶとき）
LEAP = (0.86, 1.30)              # ピポがぴょーんと跳ぶ
RUN_SHUTTER = 3.0                # 走り込むとき、何コマぶん横へ流すか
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
        self.art = {(w, p): a(f"{w}_{p}") for w in WHO for p in ("drag", "yay")}
        self.run = [a(f"pipo_run{i}") for i in range(4)]
        self.kite = a("kite")
        self.deco = [deco_art("pine"), deco_art("flag")]
        self.rain = Confetti(2731, 9, w=(10, 14), h=(12, 17), cols=PAPER, laps=(1, 2))
        self.low = Confetti(2732, 12, w=(10, 15), h=(12, 18), cols=PAPER, laps=(1, 2))
        self.sky = StarSky(2733, n=20, n_big=5, y0=24, y1=480)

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
                # 低く、ピポの後ろをふわふわ付いてくる
                p = ease_out(ramp(T, 0.0, 0.8))
                return lerp(-330, 196, p), 850 + 10 * math.sin(T * 6.0), H_LOW, 7 * math.sin(T * 6.0 + 1.0) + 8, 1.0
            q = ramp(T, *RISE)
            e = q * q * (3 - 2 * q) * 0.35 + ease_out(q) * 0.65
            x = lerp(196, SKY[0], e) - 60 * math.sin(math.pi * e)
            y = lerp(850 + 10 * math.sin(RISE[0] * 6.0), SKY[1], e)
            h = lerp(H_LOW, H_SKY, 1 - (1 - e) ** 5)
            k = ease(ramp(T, RISE[1], 2.4))
            return x + drift[0] * k, y + drift[1] * k, h * (1 + 0.05 * math.exp(-((T - RISE[1] - 0.04) / 0.07) ** 2)), 14 * (1 - q) + 5 * k * math.sin(2 * math.pi * 2 * ph), 1.0
        if c.clip == "outro":
            u = c.u
            q = ease_in(ramp(u, 0.0, 0.85))
            return SKY[0] + 220 * q, SKY[1] - 330 * q, H_SKY * (1 - 0.25 * q), -10 * q, 1 - ease(ramp(u, 0.55, 0.9))
        s = (ph * self.STAY) % self.STAY
        x, y, rot = SKY[0] + drift[0], SKY[1] + drift[1], 5 * math.sin(2 * math.pi * 2 * ph)
        # 風: 右へ大きく弧を描いて戻る（下がらない。尾の先まで、キャラ絵の箱より上の帯の中）
        if GUST[0] <= s < GUST[1] + 0.25:
            q = (s - GUST[0]) / (GUST[1] + 0.25 - GUST[0])
            x += 215 * math.sin(math.pi * ease(q))
            y -= 34 * math.sin(math.pi * ease(q)) ** 2 + 10 * math.sin(2 * math.pi * ease(q))
            rot += 26 * math.sin(2 * math.pi * ease(q))
        hop = math.exp(-((s - YAY[0] - 0.06) / 0.08) ** 2)
        return x, y - 6 * hop, H_SKY * (1 + 0.05 * hop), rot, 1.0

    def draw_kite(self, cv, c, x, y, h, rot, k):
        """凧と、紅白の尾（下の2つの角から。動きに遅れてなびく）"""
        a, b = self.kite_at(c), self.kite_at(c, 0.09)
        lag = (float(np.clip((b[0] - a[0]) * 1.5, -90, 90)) - 26, float(np.clip((b[1] - a[1]) * 0.9, -20, 70)) - 26 * self.gust(self.s_of(c)))
        r = math.radians(rot)
        s_ = h / self.kite.h
        for i, (fx, col) in enumerate(((0.27, RED), (0.73, IVORY), (0.5, np.float32([0.97, 0.74, 0.26])))):
            dx, dy = (fx - 0.5) * self.kite.w * s_, 0.42 * h
            px, py = x + math.cos(r) * dx - math.sin(r) * dy, y + math.sin(r) * dx + math.cos(r) * dy
            pts, sh = tail_path(px, py, 90 + rot * 0.6 + (fx - 0.5) * -24, h * (0.66 if i < 2 else 0.52), c, i * 0.31, amp=h * 0.075, laps=5, lag=lag)
            w = np.linspace(h * 0.075, h * 0.105, len(pts))
            ribbon(cv, pts, w, col, k=k, shade=sh)
        sprite(cv, self.kite, x, y, h, anchor=(0.5, 0.5), rot=rot, k=k, rim=0.3, light_dir=(-0.4, -1.0))

    # ---------------- 走るピポ
    def turn(self, c):
        """地面の回った角度（滞在の頭で 0。輪の終わりで、小物の並びがちょうど3巡）"""
        return OMEGA * (c.T - self.INTRO)

    def pipo(self, c):
        T, u, s = c.T, c.u, self.s_of(c)
        f = (T - self.INTRO) * 8.0                        # 1秒に8枚（滞在の4秒で 32枚＝8巡）
        n = int(math.floor(f + 1e-6)) % 4
        step = (f % 4) / 4
        dx, lift, rot, sx, sy = 0.0, 5 * math.sin(math.pi * step) ** 2, 1.6 * math.sin(2 * math.pi * step), 1.0, 1.0
        if c.clip == "intro":
            dx = -620 * (1 - ease_out(ramp(T, 0.0, 0.75)))
            q = ramp(T, *LEAP)
            if 0 < q < 1:
                n, lift = 1, 68 * math.sin(math.pi * q)
                rot, sx, sy = lerp(-13, 9, q), 1 + 0.06 * math.sin(math.pi * q), 1 - 0.02 * math.sin(math.pi * q)
            b = T - LEAP[1]
            if 0 <= b < 0.3:
                z = math.exp(-b * 14) * math.cos(b * 26)
                sx, sy = 1 + 0.10 * z, 1 - 0.13 * z
        if c.clip == "stay":
            dx = 14 * math.sin(2 * math.pi * s / self.STAY)
            g = self.gust(s)                              # 風: 体が浮いて、足だけぱたぱた
            lift += 13 * g
            rot -= 7 * g
            dx -= 22 * g
        if c.clip == "outro":
            dx = 460 * ease_in(ramp(u, 0.0, 0.75))
        art = self.run[n]
        x = HOME["pipo"] + dx
        return Pose(art, art.h * RUN_H, x, lift, rot=rot, sx=sx, sy=sy)

    # ---------------- 追いかける3匹
    def cat(self, c, w):
        T, u, s = c.T, c.u, self.s_of(c)
        i = WHO.index(w)                                  # 0 がいちばん後ろの母さん
        ph = (T - self.INTRO) * 2.0 + 0.31 * i            # 1秒に2歩（滞在の4秒で8歩）
        q = ph % 1.0
        land = math.exp(-(q / 0.13) ** 2) + math.exp(-((1 - q) / 0.13) ** 2)
        lift, dx, rot = arc(q, (11, 18, 20)[i]), 0.0, 3.5 * math.sin(6.283 * q)
        art = self.art[w, "drag"]
        if c.clip == "intro":
            dx = -(560 + 60 * (2 - i)) * (1 - ease_out(ramp(T, 0.10 + 0.05 * (2 - i), 0.95 + 0.05 * (2 - i))))
        if c.clip == "outro":
            dx = 760 * ease_in(ramp(u, 0.02 * (2 - i), 0.9))
        if c.clip == "stay":
            dx = 9 * math.sin(2 * math.pi * (s / self.STAY + 0.2 * i))
            if YAY[0] + 0.08 * (2 - i) <= s < YAY[1] - 0.1:                # ばんざいで跳ねる（跳ね方の拍は走るときと同じ）
                art = self.art[w, "yay"]
                rot *= 1.3
        x = HOME[w] + dx
        return Pose(art, art.h * SC, x, lift, rot=rot, sx=1 + 0.06 * land, sy=1 - 0.08 * land)

    def put_run(self, c, fn, tgts, bottom, ceil, k):
        """走る猫を1匹描く。走り込む・走り抜けるあいだは、横に動いた道に沿って何枚も描いて平均する（ふちが1コマごとに跳ぶと、
        明滅に数えられる）。流すのは横の位置だけで、絵と姿勢はそのコマの1枚に決める。返す: そのコマの姿勢"""
        now = fn(c)
        v = 0.0
        if c.clip != "stay" and not LEAP[0] <= c.T < LEAP[1] + 0.3:
            v = fn(self.ctx(c.clip, c.i + 0.5)).x - fn(self.ctx(c.clip, c.i - 0.5)).x
        n = int(np.clip(math.ceil(abs(v) * RUN_SHUTTER / 4.0), 1, 40))
        if n == 1:
            put_pose(tgts, now, bottom(now.x), ceil, k=k, rim=0.35, light_dir=(-0.4, -1.0))
            return now
        x0, acc = now.x, Canvas()
        for j in range(n):
            now.x = x0 + v * RUN_SHUTTER * ((j + 0.5) / n - 0.5)
            sub = Canvas()
            put_pose((sub,), now, bottom(x0), ceil, k=k, rim=0.35, light_dir=(-0.4, -1.0))
            acc.P += sub.P / n
            acc.A += sub.A / n
        now.x = x0
        for t in tgts:
            t.over(acc.P, acc.A)
        return now

    def ceiling(self, c):
        if c.clip == "intro" and c.T < self.REVEAL:
            return 850.0
        if c.clip == "intro" and c.T < self.REVEAL + 0.9:
            return lerp(942.0, 926.0, ease(ramp(c.T, self.REVEAL + 0.55, self.REVEAL + 0.88)))   # 滞在（926）へ、ずれずにつなぐ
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

        # 下半分の紙吹雪（キャラ絵と猫の後ろ。少しだけ）
        self.low.draw(cv, self.kit, c, amb, 676, 1100)

        # 丸い地面（円の真ん中まわりに左へ回り続ける）と、ふちの松・のぼり旗
        gx, gy, gr = GLOBE
        gy += 240 * (1 - (back_out(ramp(Ti, 0.0, 0.34), 0.9) if intro else 1.0)) + 200 * ease_in(ramp(u, 0.4, 1.0))
        turn = self.turn(c)
        n0 = int(math.floor((turn - 24) / DECO))
        for j in range(n0, n0 + 6):
            a = j * DECO + 5.0 - turn
            if -26 < a < 34:
                x, y = on_globe(gx, gy, gr - 6, a)
                sprite(cv, self.deco[j % 2], x, y, 118 if j % 2 == 0 else 128, rot=a, k=k)
        globe(cv, gx, gy, gr, GREEN, k, turn)
        # 走る足もとの土けむり（丸いぽふぽふ。ピポの後ろへ流れる）
        pose = self.pipo(c)
        yp = ground_y(gx, gy, gr, pose.x)
        for j in range(3):
            q = ((c.T - self.INTRO) * 2.5 + j / 3) % 1.0
            x = pose.x - 70 - 74 * q
            r = 7 + 9 * q
            t = np.linspace(0, 2 * math.pi, 28, endpoint=False)
            p = Patch(x - r - 3, yp - r * 2 - 14 * q - 3, x + r + 3, yp + 6)
            p.poly(np.stack([x + np.cos(t) * r, yp - r - 10 * q + np.sin(t) * r], -1), np.float32([1.0, 0.98, 0.92]))
            p.into(cv, 0.85 * k * (1 - q) * (1 if pose.lift < 30 else 0))

        # 3匹（奥）→ ピポ（手前）
        fk = 1 - ease(ramp(u, 0.8, 1.0))
        for w in WHO:
            q = self.cat(c, w)
            gnd = lambda x: ground_y(gx, gy, gr, clamp01(x / W) * W) + 5  # noqa: E731
            g = gnd(q.x)
            contact_shadow(cv, q.x, g, 58 * (1 - min(0.6, q.lift / 70)), 0.30 * k)
            self.put_run(c, lambda q_, w=w: self.cat(q_, w), (hero, subj), gnd, ceil, fk)
        contact_shadow(cv, pose.x, yp + 3, 100 * (1 - min(0.6, pose.lift / 90)), 0.34 * k)
        self.put_run(c, self.pipo, (hero, subj), lambda x: yp + 5, ceil, fk)
        mask_below(hero, 1139.0)
        mask_below(subj, 1139.0)
        kx, ky, kh, krot, kk_ = self.kite_at(c)
        kr = math.radians(krot)
        tie = (kx - math.sin(kr) * -0.10 * kh, ky + 0.10 * kh)      # 糸の結び目（凧の真ん中の少し下）
        mx, my = pose_point(pose, *HOLD, yp + 5, ceil)
        low = ky > SPLIT
        if low:
            mid = ((mx + tie[0]) / 2, (my + tie[1]) / 2 + 12 + 10 * math.sin(T * 9))
            rope(top, catmull([(mx, my), mid, tie], 16), k=fk, width=3.4)
        else:
            # ピポの肩から、うしろの空の凧へ。風のたるみを少し付けて、キャラ絵の後ろを斜めに通す
            bow = 34 + 8 * c.osc(1) - 26 * self.gust(s)
            at = lambda f: (lerp(mx, tie[0], f) - bow * math.sin(math.pi * f), lerp(my, tie[1], f) + bow * math.sin(math.pi * f))  # noqa: E731
            string = catmull([at(f) for f in (0.0, 0.2, 0.4, 0.6, 0.8, 1.0)], 22)
            rope(top, string[string[:, 1] > 926], k=fk, width=3.4)
            sky_pts = string[string[:, 1] < 942]
            # 空の糸は細く（箱の上半分に出てよい量は fx_check の 0.5% まで）
            rope(cv, string[(string[:, 1] < 940) & (string[:, 1] > 248)], k=fk * kk_, width=2.0, ink=1.4)
            hi = string[string[:, 1] < 258]
            if len(hi) > 1:
                rope(kfront, hi, k=fk * kk_, width=2.0, ink=1.4)
            # 糸を昇る光の粒（ピポの走りが凧へ届く）
            m = len(sky_pts)
            for j in range(2):
                q = (c.ph * 4 + j / 2) % 1.0
                x_, y_ = sky_pts[min(m - 1, int(q * (m - 1)))]
                fxv.stamp(front.L, self.kit.star["gold"], float(x_), float(y_), 0.8 * math.sin(math.pi * q) * up_k)

        # 凧
        if low:
            self.draw_kite(top, c, kx, ky, kh, krot, kk_ * ease(ramp(Ti, 0.0, 0.08)))
        else:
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

        # 着地の光
        if intro:
            burst(cv, self.kit, HOME["pipo"] - 10, yp, (T - LEAP[1]) / 0.4, 2740, n=8, spread=70, cols=("gold", "white"))

        # ---- front: 空の星・紙吹雪・凧が着いたときの閃き（光と粒だけ。凧だけが小さな絵）
        sky_k = ease(ramp(Ti, 0.2, 1.2)) * (1 - ease(ramp(u, 0.2, 0.9)))
        wave = (SKY[0], SKY[1], T - RISE[1]) if intro else ((SKY[0], SKY[1], s - YAY[0]) if c.clip == "stay" else None)
        self.sky.draw(c, self.kit, front, sp_f, 0.8 * sky_k, wave=wave)
        self.rain.draw(front, self.kit, c, amb, -30, 1180, sway=30)
        if intro:
            confetti_pop(front, self.kit, SKY[0], SKY[1] + 30, T - RISE[1], 0.78, 2750, n=14, speed=1300, up=-0.25, size=1.1, grav=700)
            star_burst(self.kit, front, sp_f, SKY[0], SKY[1], T - RISE[1], 0.85 * (1 - ease(ramp(T, 2.2, 2.4))), 2751, n=14, reach=380, rays=0)
        if c.clip == "stay":
            confetti_pop(front, self.kit, SKY[0], SKY[1] + 10, s - YAY[0], 1.45, 2752, n=10, speed=1050, up=-0.12, size=1.1, grav=330)
            star_burst(self.kit, front, sp_f, kx, ky, s - YAY[0], 0.5 * (1 - ease(ramp(s, 3.4, 3.7))), 2754, n=8, reach=300, rays=0, ring=False)
        sp_f.into(front)

        out = cv.finish(bloom=0.5, edge=self.edge)
        out = over_rgba(self.finish_hero(hero, bloom=0.0), out)
        out = over_rgba(top.finish(bloom=0.3, edge=self.hero_edge), out)
        self.last_subject = subj.A.copy()
        f = self.finish_front(front, bloom=0.55)
        kf = kfront.finish(bloom=0.0, edge=self.hero_edge * self.hole)
        return out, over_rgba(kf, f)
