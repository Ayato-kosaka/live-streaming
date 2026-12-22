"""段6（5,000〜9,999円・マゼンタ）: 初夢の夜の海を、宝船のあやとが水平線からこちらへ進んで来て、大波を越えて空へ昇る（#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜0.8: 藍と赤紫の夜空と天の川が降りてきて、水平線がほんのり金色に。金の光の道が手前へのび、金の波が3段せり上がる
- 呼び出し 0.55〜2.0: 水平線に小さく宝船が現れ、金の光の道をまっすぐこちらへ。波に揺られながら、どんどん大きくなる（櫂をこぐ）
- 山場 1.95〜2.7: 大波が「ざばーん」と割れて、船がしぶきの中から箱いっぱいに跳び出す。櫂を突き上げて「出発だ！」。
  宝の山から小判と紅白の梅が噴き上がる
- 2.74〜3.08: 船は金の川に乗って夜空を昇り、上の帯へ
- キャラ絵が出たら（3.2）: 金の輪がはじける
- 滞在（3秒の輪）: 夜の海は全面のまま。船は上の帯で波に乗って揺れ、櫂を突き上げる。金の川が流れ、小判と梅が降り、
  手前の金の波に千両箱・珊瑚・小槌が浮かんで揺れ、流れ星が走る
- 締め 1.2秒: 船が右の空へ走り去り、波が沈んで景色が溶ける
"""
import math
import os
import sys

import cv2
import numpy as np

ME = os.path.dirname(os.path.abspath(__file__))  # fx_stage も HERE を持つので、別の名前に
sys.path.insert(0, os.path.join(ME, "..", ".."))
sys.path.insert(0, ME)
from fx_stage import *  # noqa: E402,F401,F403
import fx_stage as fs  # noqa: E402
import jan_high as jh  # noqa: E402
from jan_high import RED, burst, hop  # noqa: E402
from xmas_t345 import StarSky, shooting_stars, star_burst  # noqa: E402

HZ = 554.0                          # 水平線（背景の1枚の 43%）
COME = (0.55, 1.98)                 # 船が水平線から来る
LEAP = (1.98, 2.70)                 # 大波を越える
RETREAT = (2.74, 3.08)
FW_BIG, FW_BAND = 178.0, 76.0       # 顔の幅（寄り・上の帯）。船の高さは顔の幅の 5.4 倍
BIG, BAND = (296.0, 575.0), (333.0, 152.0)       # 顔の真ん中（船の真ん中が箱の真ん中）
WATER = 2.75                        # 顔の真ん中から水の線まで（顔の幅の倍数）
CLIP = 230.0                        # これより下の船は、主役の層でなく奥の層に描く（キャラ絵の後ろへ回る画素を主役に数えない）
# 手前の波（どの絵か, 上の端の y, 幅, 横の揺れ, 上下の揺れ, 位相, 深さ）
WAVES = ((0, 905, 900, 14, 5, 0.0, 0.5), (1, 985, 980, 18, 7, 0.35, 0.75), (0, 1105, 1080, 24, 10, 0.7, 1.0))
# 波に浮かぶ宝（絵, x, 波の番号, 高さ, 沈み）
FLOAT = (("senryo", 112, 1, 150, 0.30), ("sango", 628, 1, 150, 0.28), ("kozuchi", 560, 2, 120, 0.25), ("fukuro", 200, 2, 118, 0.28))
SHOOT = ((3.9, 690.0, 60.0, 166.0, 330.0, 0.6), (5.6, 330.0, 40.0, 160.0, 280.0, 0.55))


class Scene(Stage):
    TIER = 6
    INTRO, STAY, OUTRO, REVEAL = 4.0, 3.0, 1.2, 3.2
    VARIANTS = ("full",)
    FRONT = {"full": True}
    BUDGET_KB = {"full": 5650}          # 波の柄が細かいので、ほかの段（5300）より少し多く。1通り 6MB の約束の内

    def setup(self):
        a = lambda n: jh.art(6, n)  # noqa: E731
        self.plate = jh.Plate(os.path.join(jh.ART_ROOT, "t6", "plate.webp"))
        self.poses = jh.Poses(6)
        self.waves, self.splash = [a("nami0"), a("nami1")], a("shibuki")
        # 上の帯の船を乗せる波は、下の辺と左右を溶かす（宙に浮くので、帯の切り口を見せない）
        w1 = self.waves[1].levels[0]
        v, u = np.linspace(0, 1, w1.shape[0], dtype=np.float32)[:, None], np.linspace(0, 1, w1.shape[1], dtype=np.float32)[None, :]
        sm = lambda q: q * q * (3 - 2 * q)  # noqa: E731
        self.crest = Art(np.ascontiguousarray(w1 * (sm(np.clip((1 - v) / 0.42, 0, 1)) * sm(np.clip(np.minimum(u, 1 - u) / 0.20, 0, 1)))[..., None]))
        self.items = {n: a(n) for n in ("senryo", "sango", "kozuchi", "fukuro", "hoju")}
        t4 = lambda n: jh.art(4, n)  # noqa: E731
        self.koban = [t4("koban0"), t4("koban1")]
        self.ume, self.petal = [t4("ume_red"), t4("ume_white")], t4("petal")
        self.fall = jh.Falls([self.koban[0], self.petal, self.koban[1], self.ume[0], self.koban[0], self.petal, self.ume[1]], 24, 6201, size=(24, 44), sway=30)
        gold = [self.koban[0], self.ume[0], self.koban[1], self.koban[0], self.petal, self.koban[1], self.ume[1]]
        self.boom = jh.Shower(gold, 22, 6202, vx=(-780, 780), vy=(-1500, -350), g=1500, size=(34, 88), life=1.35)
        # 船の手前に飛ぶぶんは左右だけ（あやとの顔の前を通さない）
        self.boom_f = [jh.Shower(gold, 9, 6210 + i, vx=v, vy=(-1250, -200), g=1500, size=(54, 116), life=1.25) for i, v in enumerate(((-980, -430), (430, 980)))]
        self.drops = jh.Shower([Art(self.drop_art())], 16, 6203, vx=(-700, 700), vy=(-1250, -300), g=1900, size=(12, 34), life=0.9)
        self.sky = StarSky(6204, n=130, n_big=18, y0=20, y1=560)
        self.motes = jh.Motes(6205, n=56)
        self.path = fs.Loop(38, 6206, cycles=(1, 2))
        self.rib = [jh.Ribbon(((-60, 940), (260, 930), (690, 660), (430, 380)), 26, 6207),
                    jh.Ribbon(((-60, 1010), (330, 990), (760, 660), (480, 380)), 18, 6208),
                    jh.Ribbon(((540, 330), (640, 320), (690, 210), (800, 170)), 14, 6209)]

    @staticmethod
    def drop_art():
        """しぶきのしずく（白い芯に金のふち）"""
        n = 48
        yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) - (n - 1) / 2
        d = np.hypot(xx, yy)
        a = np.clip((20 - d) / 2, 0, 1)
        core = np.clip((13 - d) / 5, 0, 1)[..., None]
        col = np.float32([1.0, 0.80, 0.38]) * (1 - core) + np.float32([1.0, 0.98, 0.94]) * core
        return np.dstack([col * a[..., None], a]).astype(np.float32)

    # ---------------- 船
    def ship_at(self, c):
        """返す: (ポーズ, 顔の x, y, 顔の幅, 傾き, 濃さ, 退きの進み)"""
        T, u, Tp = c.T, c.u, jh.pose_T(c)                 # 絵は Tp で選ぶ（コマごとに1枚）
        if c.clip == "intro" and Tp < COME[0]:
            return None
        t = T - self.INTRO
        if c.clip == "intro" and T < RETREAT[0]:
            p = ramp(T, *COME)
            s = 0.06 + 0.94 * p ** 2.1                        # 奥からこちらへ（近づくほど速く大きく）
            x = 360 + (BIG[0] - 360) * s + 30 * math.sin(6.283 * 1.0 * p) * (0.3 + 0.7 * p) * (1 - ease(ramp(p, 0.8, 1.0)))
            y = lerp(HZ + 8, BIG[1] + 26 + WATER * FW_BIG, p ** 2.1) - WATER * FW_BIG * s
            y -= 14 * s * math.sin(6.283 * 2.5 * p)
            rot = 2.6 * math.sin(6.283 * 1.4 * p + 0.6) * (0.4 + 0.6 * p) * (1 - ease(ramp(p, 0.85, 1.0)))
            q = ramp(T, *LEAP)
            if q > 0:
                y -= 26 * ease(ramp(q, 0.0, 0.4)) + hop(q, 26)
                rot += -3 * math.sin(math.pi * ramp(q, 0.0, 0.5)) + 1.5 * math.sin(math.pi * ramp(q, 0.5, 1.0))
                s *= 1 + 0.03 * math.sin(math.pi * q)
            return ("ganbaru" if Tp >= LEAP[0] + 0.10 else "kogu"), x, y, FW_BIG * s, rot, ease(ramp(T, COME[0], COME[0] + 0.2)), 0.0
        r = ease(ramp(T, *RETREAT)) if c.clip == "intro" else 1.0
        x = lerp(BIG[0], BAND[0], r) + 60 * math.sin(math.pi * r) + 12 * r * math.sin(2 * math.pi * t / self.STAY)
        y = lerp(BIG[1], BAND[1], r) + 5 * r * math.sin(2 * math.pi * 2 * t / self.STAY)
        rot = -5 * math.sin(math.pi * r) + 3.2 * r * math.sin(2 * math.pi * 2 * t / self.STAY + 0.9)
        if c.clip == "outro":
            q = ease_in(ramp(u, 0.0, 0.75))
            x, y, rot = x + 760 * q, y - 90 * q, rot - 8 * q
        # 滞在は 0.75秒ごとに こぐ ⇄ 突き上げる（切り替えは輪の継ぎ目から外す）
        name = "ganbaru"
        if c.clip != "intro" or Tp > self.INTRO - 0.3:
            name = "kogu" if int(math.floor((Tp - self.INTRO + self.STAY) / 0.75 + 0.5)) % 2 else "ganbaru"
        return name, x, y, lerp(FW_BIG, FW_BAND, r), rot, 1.0, r

    def ship_items(self, c):
        sp = self.ship_at(c)
        if sp is None:
            return None
        name, x, y, fw, rot, k, r = sp
        art, h, face = self.poses.at(name, fw)
        if c.clip == "intro" and c.T < COME[1]:            # 遠いあいだは、夜の海の色に沈める
            f = 0.55 + 0.45 * ease(ramp(fw, 20, 90))
            kw = dict(anchor=face, rot=rot, k=k, rim=0.5, light_dir=(0.0, -1.0), grade=np.float32([f, f * 0.98, f]))
        else:
            kw = dict(anchor=face, rot=rot, k=k, rim=0.5, light_dir=(0.0, -1.0))
        if r <= 0:
            return [(0, art, x, y, h, kw)]
        clip = lerp(1400, CLIP, ease(ramp(r, 0.3, 1.0)))
        out = [(0, art, x, y, h, dict(kw, clip_below=clip)), (2, art, x, y, h, kw)]
        # 船を乗せる金の波（主役より手前の層）
        w1, t = self.crest, c.T - self.INTRO
        wd = 560 * (0.7 + 0.3 * r)
        out.append((1, w1, x + 27 + 14 * math.sin(2 * math.pi * t / self.STAY + 2.0), y + 2.35 * fw + 4 * math.sin(2 * math.pi * 2 * t / self.STAY),
                    wd * w1.h / w1.w, dict(anchor=(0.5, 0.0), k=k * ease(ramp(r, 0.4, 0.95)), rim=0.35)))
        return out

    # ---------------- 1コマ
    def draw(self, c):
        Ti, T, u = c.Ti, c.T, c.u
        intro = c.clip == "intro"
        out_k = 1 - ease(ramp(u, 0.3, 0.95))
        back, front, heroc, wavec, hullc = Canvas(), Canvas(), Canvas(), Canvas(), Canvas()
        sp_b, sp_f, sp_r = Splat(), Splat(), Splat()
        yy = np.arange(H, dtype=np.float32)[:, None]
        sk = ease(ramp(Ti, 0.0, 0.45)) * out_k
        drop = np.clip((Ti * 2600 - yy) / 500, 0, 1)
        zoom = 1.12 - 0.12 * ease(ramp(Ti, 1.2, 3.1))
        shake = jh.thud(T, 2.02, 10) if intro else 0.0
        kw = dict(zoom=zoom, px=360, py=HZ, dy=shake)
        lit = ease(ramp(Ti, 0.2, 1.0))
        self.plate.draw(back, drop * sk, grade=np.float32([0.98, 0.98, 1.0]) * (0.7 + 0.3 * lit), **kw)
        self.plate.lights(back, lambda y_, x_: 0.5 + 0.5 * np.sin(6.283 * (c.ph * 2 + x_ * 7 + y_ * 5)) ** 2, 0.24 * sk * lit, **kw)
        self.sky.draw(c, self.kit, back, sp_b, 0.95 * sk)
        shooting_stars(c, self.kit, back, sp_b, SHOOT, self.STAY, sk * (c.clip != "outro"))
        # 水平線の金の明るさと、手前へのびる光の道のきらめき
        glow(back, 360, HZ - 6, 170, GOLD * 0.6 + MAGENTA * 0.25, (0.30 + 0.06 * c.osc(1)) * lit * sk)
        g, a = self.path, self.path.age(c)
        for j in range(g.n):
            d = g.r[j, 0] ** 1.6
            y = HZ + 12 + d * 560
            x = 360 + (g.r[j, 1] - 0.5) * (60 + 420 * d)
            fxv.stamp(back.L, self.kit.star["gold" if j % 4 else "white"], x, y, (0.35 + 0.6 * d) * math.sin(math.pi * a[j]) ** 3 * lit * sk)

        # ---- 金の川（船が昇る道。滞在は流れ続ける）
        for j, rb in enumerate(self.rib):
            pr = (ease_out(ramp(Ti, 2.45 + 0.12 * j, 3.15 + 0.12 * j)) if intro else 1.0)
            rb.draw(c, back, sp_r, self.kit, pr, 0.9 * out_k, j=j)
        sp_r.into(back)
        self.fall.draw(c, back, ease(ramp(Ti, 2.1, 2.7)) * out_k)

        # ---- 船（水平線から来るあいだは、手前の波より後ろ）と、金の波
        hk = 1 - ease(ramp(u, 0.45, 0.7))
        big = intro and T < RETREAT[0]
        if big:
            jh.moving(self, c, [heroc, wavec, hullc], self.ship_items, k=hk, shutter=3.6, px=7, nmax=40)
        near = wavec if big else back
        sunk = 260 * ease_in(ramp(u, 0.2, 0.9))
        for i, w in enumerate(WAVES):
            self.wave(c, near, i, w, out_k, sunk)
            if intro and i == 0:                          # しぶきは、手前の2つの波の後ろから上がる
                self.splashes(c, near)
        if not big:
            jh.moving(self, c, [heroc, wavec, hullc], self.ship_items, k=hk, shutter=3.6, px=7, nmax=40)
        a0 = T - 2.05 if intro else -1
        fx = Canvas()
        if 0 <= a0 < 1.4:
            star_burst(self.kit, back, sp_b, 360, 700, a0, 1.0, 6210, n=24, reach=540, rays=10)
            bk = 1 - ease(ramp(T, 3.05, 3.3))
            self.boom.draw(back, 360, 820, a0 - 0.05, k=bk)
            for b_ in self.boom_f:
                b_.draw(fx, 360, 860, a0 - 0.05, k=bk)

        sp_b.into(back)
        jh.reveal_ring(back, front, self.kit, T if intro else -9, self.REVEAL, tint=MAGENTA)
        out_b = back.finish(bloom=0.8, edge=self.edge)
        if hullc.A.any():
            out_b = over_rgba(hullc.finish(bloom=0.0, edge=self.hero_edge), out_b)
        out_b = over_rgba(self.finish_hero(heroc, bloom=0.4), out_b)
        out_b = over_rgba(wavec.finish(bloom=0.15, edge=self.edge if big else self.hero_edge), out_b)
        if fx.A.any():
            out_b = over_rgba(fx.finish(bloom=0.5, edge=self.edge), out_b)

        self.motes.draw(c, self.kit, front, sp_f, ease(ramp(Ti, 0.8, 1.6)) * out_k, tint=MAGENTA)
        sp_f.into(front)
        return out_b, self.finish_front(front, bloom=0.7)

    # ---------------- 部品
    def wave(self, c, cv, i, w, k, sunk):
        n, top, wd, ax, ay, ph, d = w
        T, intro = c.T, c.clip == "intro"
        up = back_out(ramp(T, 0.15 + 0.12 * (2 - i), 0.62 + 0.12 * (2 - i)), 0.9) if intro else 1.0
        t = T - self.INTRO
        x = 360 + ax * math.sin(2 * math.pi * (t / self.STAY + ph)) * (1 if i % 2 else -1)
        y = top + ay * math.sin(2 * math.pi * (2 * t / self.STAY + ph)) + 420 * (1 - up) + sunk
        art = self.waves[n]
        # 宝は波の後ろに半分沈んで浮かぶ
        for nm, fx_, wi, h, sink in FLOAT:
            if wi != i:
                continue
            q = back_out(ramp(T, 2.75, 3.1), 1.3) if intro else 1.0
            if q > 0.02:
                p = 2 * math.pi * (2 * t / self.STAY + ph + 0.12)
                sprite(cv, self.items[nm], fx_, y + 34 + h * sink + 6 * math.sin(p) + 160 * (1 - q), h, anchor=(0.5, 1.0),
                       rot=5 * math.sin(p + 1.2), k=k, rim=0.35)
        fog = 0.80 + 0.20 * d
        sprite(cv, art, x, y, wd * art.h / art.w, anchor=(0.5, 0.0), sx=-1.0 if i == 2 else 1.0, k=k, grade=np.float32([fog, fog, fog]), rim=0.3,
               blur=1.6 * (1 - d))                       # 奥の波ほど少しぼかす（奥行き。細かい柄のまま動かすと画質の予算も食う）
        # 波の下は、同じ色の海で埋める（帯の絵の下の辺を見せない）
        for j in range(6):
            tw = max(0.0, math.sin(2 * math.pi * (c.ph * (1 + j % 2) + 0.17 * j + ph))) ** 4
            fxv.stamp(cv.L, self.kit.star["gold"], (x + (j - 2.5) * 120) % W, y + 26 + 14 * (j % 3), 0.8 * tw * k)

    def splashes(self, c, cv):
        """ざばーん: 船が大波を割って跳び出す"""
        T = c.T
        q = ramp(T, 1.92, 2.62)
        if not (0 < q < 1):
            return
        # 立ち上がって割れるのは一息で。そのあとは落とさず、その場で消す（細かい波の柄を上下に2度通さない）
        art = self.splash
        h = 800 * art.h / art.w * 1.9
        jh.moving(self, c, [cv], lambda p: [(0, art, 360, 1140, h, dict(anchor=(0.5, 1.0), sx=0.9 + 0.30 * ease_out(ramp(p.T, 1.92, 2.5)),
                                                                        sy=max(0.03, 1.12 * back_out(ramp(p.T, 1.92, 2.16), 1.0)), rim=0.3))],
                  k=1 - ease(ramp(q, 0.55, 1.0)), shutter=4.0, px=7)
        self.drops.draw(cv, 360, 960, T - 1.99)
