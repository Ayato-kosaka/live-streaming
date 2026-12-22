"""段4（1,000〜1,999円・黄）: 夜明け前の神社で、唐草の布から獅子舞のあやとが飛び出して踊り、大きな獅子が画面ごと
「パクッ」と噛んで福を呼ぶ（#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜1.0: 灯りの神社が降りてきて、提灯が外から真ん中へ順にともる。「ドン、ドン」と金の太鼓の輪が2つ広がり、
  真ん中に唐草の布の山がもこもこと盛り上がって、中で何かが動く
- 呼び出し 1.05〜1.45: バッ！と布の山から、獅子頭をかぶったあやとが箱いっぱいに跳び出す（金の閃き・紅白の梅がはじける）
- 注目 1.45〜2.0: 左・右・左と見得を切って踊る
- 山場 1.92〜2.85: 画面いっぱいの大きな獅子頭が上下から迫って「パクッ」（2.18）。噛んだまま歯のあいだから金の光がもれ、
  ぱっと口を開けると（2.52）、中から小判と梅の福があふれる。あやとは上の帯へ移っている（引きのカメラの代わりに、口が場面を替える）
- キャラ絵が出たら（3.0〜3.38）: 金の輪がはじけ、景色がすっと引いて、縁（上の帯の提灯・左右の灯籠・下の隅の門松）だけが残る
- 滞在（3秒の輪）: 上の帯で、唐草の布から体を出したあやとが、0.5秒の拍で左右に見得を切って踊り続ける。提灯がまたたき、
  梅の花びらと小判が降り、金の光が獅子のまわりを回る
- 締め 1.0秒: あやとが布の中へすぽっと戻り、布がひと跳ねして、景色が溶ける

噛まれると福が来る（獅子舞の縁起）を、いちばん下の「あやとが出る段」の山場にした。999円までは下の帯の猫たちなので、
1,000円で「画面ごと噛まれる」のがいちばん大きな差になる。
滞在で残してよい景色の量は fx_check の THIN（全体 0.2・真ん中 0.03）。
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
from xmas_t345 import StarSky, star_burst  # noqa: E402

GROUND = 1040.0                    # 寄りの場面の足もと
FW_BIG, FW_BAND = 205.0, 90.0      # あやとの顔の幅（寄り・上の帯）
BAND_X, BAND_Y = 360.0, 151.0      # 上の帯の、顔の真ん中
CLIP = 230.0                       # これより下のあやとは描かない（キャラ絵の後ろへ回る画素を残さない。手前の布が隠す）
CLOTH_TOP, CLOTH_W, CLOTH_H = 196.0, 350.0, 106.0  # 上の帯の布の山（上の端・幅・高さ。y 300 より下は fx_check の真ん中）
DRUM = (0.22, 0.62)                # 太鼓の輪
MOUND = (0.28, 0.66)               # 布の山が盛り上がる
POP, LAND = 1.05, 1.42
STEPS = (1.60, 1.78)               # 見得を替える秒（左 → 右 → 左）
BITE_IN, BITE, BITE_OUT = (1.92, 2.18), 2.18, (2.52, 2.84)
TEETH = 770.0                      # 噛んだときの歯の線（画面の y）
LION_W = 850.0                     # 大きな獅子の幅（箱より広い）
UP_TEETH, LO_TEETH, LO_W = 0.9236, 0.0617, 0.835   # 絵の中の歯の線（高さの割合）と、歯の幅をそろえる下あごの幅
BEAT = 0.5
FRAME = (78.0, 642.0, 188.0, 1150.0, 90.0, 45.0, 0.95, 0.5, 0.95)   # 残す額（thin_keep。12月の段4 と同じ形）


class Scene(Stage):
    TIER = 4
    INTRO, STAY, OUTRO, REVEAL = 3.4, 3.0, 1.0, 3.0
    VARIANTS = ("full",)
    FRONT = {"full": True}
    THIN = (3.02, 3.38)

    def setup(self):
        a = lambda n: jh.art(4, n)  # noqa: E731
        self.plate = jh.Plate(os.path.join(jh.ART_ROOT, "t4", "plate.webp"), sx=0.735)
        self.poses = jh.Poses(4)
        self.cloth, self.up, self.lo = a("cloth"), a("lion_up"), a("lion_lo")
        self.ume, self.petal = [a("ume_red"), a("ume_white")], a("petal")
        self.koban = [a("koban0"), a("koban1")]
        self.keep = self.thin_keep()
        mid = lambda x, y: 0.0 if 130 < x < 590 and y > 300 else 1.0  # noqa: E731
        self.mid = mid
        self.fall = jh.Falls([self.petal, self.petal, self.ume[0], self.petal, self.ume[1]], 30, 4201, size=(18, 32))
        self.fall_k = jh.Falls(self.koban, 12, 4202, size=(30, 46), cycles=(1, 1), sway=18, spin=2)
        self.pop_f = jh.Shower([self.ume[0], self.petal, self.ume[1], self.petal], 34, 4203, vx=(-620, 620), vy=(-1250, -350), size=(26, 60), life=1.2)
        self.luck = jh.Shower([self.koban[0], self.ume[0], self.koban[1], self.petal, self.koban[0], self.ume[1]], 54, 4204,
                              vx=(-900, 900), vy=(-1100, 250), g=1300, size=(44, 96), life=1.15)
        self.sky = StarSky(4205, n=80, n_big=14, y0=20, y1=420)
        self.motes = jh.Motes(4206)

    # ---------------- 引いたあとに残す縁
    def thin_keep(self):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        sm = lambda v: v * v * (3 - 2 * v)  # noqa: E731
        x0, x1, y0, y1, rad, f, wt, ws, wb = FRAME
        cx_, cy_ = np.clip(xx, x0 + rad, x1 - rad), np.clip(yy, y0 + rad, y1 - rad)
        k = sm(np.clip((np.hypot(xx - cx_, yy - cy_) - rad) / f, 0, 1))
        w = cv2.GaussianBlur(np.where(yy < y0 + rad, wt, np.where(yy > y1 - rad, wb, ws)).astype(np.float32), (0, 0), 40)
        return (k * w).astype(np.float32)

    # ---------------- 布の山（寄り）。返す: moving に渡す並び
    def mound(self, c):
        T = c.T
        if c.clip != "intro" or T < MOUND[0] or T > POP + 0.3:
            return None
        g = back_out(ramp(T, *MOUND), 1.4)
        wob = sum(math.exp(-((T - t) / 0.05) ** 2) for t in (0.76, 0.92))
        rot = 5.0 * math.sin((T - 0.7) * 40) * ease(ramp(T, 0.68, 0.74)) * (1 - ease(ramp(T, POP - 0.04, POP)))
        q = ramp(T, POP, POP + 0.28)
        h = 640 * self.cloth.h / self.cloth.w
        sy = max(0.02, g * (1 + 0.16 * wob) * (1 - 0.94 * ease_out(q)))
        return [(0, self.cloth, 360 + 0.6 * rot, GROUND + 26, h, dict(anchor=(0.5, 1.0), rot=rot, sx=1 + 0.35 * ease_out(q) - 0.05 * wob,
                                                                      sy=sy, k=1 - ease(ramp(q, 0.4, 1.0)), rim=0.35))]

    # ---------------- あやと
    def hero_at(self, c):
        T, u = c.T, c.u
        if c.clip == "intro" and T < POP:
            return None
        if c.clip == "intro" and T < BITE + 0.12:
            if T < LAND:                                  # 布から跳び出す
                p = ramp(T, POP, LAND)
                art, h, _ = self.poses.at("tobu", FW_BIG * lerp(0.62, 1.0, ease_out(p / 0.5)))
                y = GROUND + 120 * (1 - p) ** 2 - hop(p, 235)
                return [(0, art, 360, y, h, dict(anchor=self.poses.foot("tobu"), rot=lerp(-10, 3, p), rim=0.5, light_dir=(0.0, -1.0)))]
            n = sum(T >= s for s in STEPS)                # 左 → 右 → 左 と見得
            t0 = (LAND,) + STEPS
            q = ramp(T, t0[n], t0[n] + 0.15)
            name = ("miL", "miR", "miL")[n]
            side = (-1, 1, -1)[n]
            sq = math.exp(-((q - 1.0) / 0.35) ** 2) * (1 - ramp(T, t0[n] + 0.15, t0[n] + 0.24)) + (n == 0) * math.exp(-((T - LAND) / 0.05) ** 2)
            art, h, _ = self.poses.at(name, FW_BIG)
            return [(0, art, 360 + 26 * side * q, GROUND - hop(q, 46) * (n > 0), h,
                     dict(anchor=self.poses.foot(name), rot=3.5 * side * q, sx=1 + 0.06 * sq, sy=1 - 0.09 * sq, rim=0.5, light_dir=(0.0, -1.0)))]
        if c.clip == "intro" and T < BITE_OUT[0] + 0.02:  # 噛まれているあいだは、口の中
            return None
        # ---- 上の帯
        t = T - self.INTRO + (self.STAY if c.clip != "stay" else 0)
        b = t / BEAT + 0.5                                # 拍の頭を、輪の継ぎ目から半拍ずらす
        n, q = int(math.floor(b)), b - math.floor(b)
        side = -1 if n % 2 == 0 else 1
        name = "miL" if side < 0 else "miR"
        art, h, face = self.poses.at(name, FW_BAND)
        s = ease_out(min(1.0, q / 0.45))
        y = BAND_Y - hop(min(1.0, q / 0.55), 10) + 2
        x = BAND_X + side * lerp(-18, 22, s)
        if c.clip == "intro":                             # 口が開いたら、布からひょいと顔を出す
            y += 150 * (1 - back_out(ramp(T, 2.62, 2.86), 1.3))
        if c.clip == "outro":                             # 少し伸び上がって、布の中へ戻る
            y += -10 * math.sin(math.pi * clamp01(u / 0.14)) * (u < 0.14) + 200 * ease_in(ramp(u, 0.12, 0.42))
        return [(0, art, x, y, h, dict(anchor=face, rot=side * lerp(-3, 5, s), rim=0.45, light_dir=(0.0, -1.0), clip_below=CLIP))]

    def band_cloth(self, c):
        """上の帯の、あやとの体を隠す唐草の布の山（拍に合わせてふくらむ）"""
        T, u = c.T, c.u
        if c.clip == "intro" and T < BITE_OUT[0] + 0.02:
            return None
        t = T - self.INTRO
        beat = math.exp(-(((t / BEAT + 0.5) % 1.0) / 0.22) ** 2)
        lift = 0.0
        if c.clip == "outro":
            lift = hop(ramp(u, 0.44, 0.66), 26)
        h = CLOTH_W * self.cloth.h / self.cloth.w
        sway = 2.2 * math.sin(2 * math.pi * t / 1.5)
        sy = CLOTH_H / h * (1 + 0.06 * beat)
        return [(0, self.cloth, BAND_X, CLOTH_TOP + CLOTH_H - lift, h, dict(anchor=(0.5, 1.0), rot=0.5 * sway, sx=1 - 0.02 * beat, sy=sy, rim=0.35))]

    # ---------------- 大きな獅子
    def jaw(self, T):
        """口の開き（1 = 画面の外まで開いている・0 = 噛んだ）"""
        if T < BITE_IN[0] or T > BITE_OUT[1]:
            return None
        if T < BITE:
            return 1 - ease_in(ramp(T, *BITE_IN)) if T > BITE_IN[0] else 1.0
        if T < BITE_OUT[0]:
            return 0.03 * abs(math.sin(math.pi * clamp01((T - BITE) / 0.12))) * (T < BITE + 0.12)
        return ramp(T, *BITE_OUT) ** 2

    def lion(self, c):
        if c.clip != "intro":
            return None
        o = self.jaw(c.T)
        if o is None:
            return None
        sh = 9 * math.sin((c.T - BITE) * 90) * math.exp(-(c.T - BITE) / 0.06) * (c.T >= BITE) * (c.T < BITE_OUT[0])
        hu, hl = LION_W * self.up.h / self.up.w, LION_W * LO_W * self.lo.h / self.lo.w
        z = 1 + 0.10 * o
        return [(0, self.lo, 360, TEETH + sh + o * 640, hl, dict(anchor=(0.5, LO_TEETH), sx=z, sy=z)),
                (0, self.up, 360, TEETH + sh - o * 1010, hu, dict(anchor=(0.5, UP_TEETH), sx=z, sy=z))]

    # ---------------- 1コマ
    def draw(self, c):
        Ti, T, u = c.Ti, c.T, c.u
        intro = c.clip == "intro"
        out_k = 1 - ease(ramp(u, 0.35, 1.0))
        back, front, hero, clothc, lionc = Canvas(), Canvas(), Canvas(), Canvas(), Canvas()
        sp_b, sp_f = Splat(), Splat()
        thin = ease(ramp(Ti, *self.THIN))
        yy = np.arange(H, dtype=np.float32)[:, None]

        # ---- 灯りの神社（上から降りてくる。寄りから、口が開くときに引いた姿へ）
        sk = ease(ramp(Ti, 0.0, 0.45)) * out_k
        drop = np.clip((Ti * 2600 - yy) / 500, 0, 1)
        zoom = 1.16 - 0.05 * ease(ramp(Ti, 0.0, 2.0)) if (intro and T < BITE + 0.1) else 1 + 0.05 * (1 - ease_out(ramp(Ti, BITE_OUT[0], self.INTRO - 0.1)))
        shake = 7 * math.sin(T * 70) * sum(math.exp(-((T - t) / 0.05) ** 2) for t in DRUM + (LAND,)) if intro else 0.0
        kw = dict(zoom=zoom, px=360, py=620, dy=shake)
        warm = ease(ramp(Ti, 0.1, 0.7))
        # あやとが大きく踊るあいだは、奥を少しぼかして沈める（手前のあやとが立つ）
        foc = ease(ramp(T, POP, POP + 0.2)) * (1 - ease(ramp(T, BITE, BITE + 0.05))) if intro else 0.0
        self.plate.draw(back, drop * sk, grade=np.float32([1.0, 0.98, 1.0]) * (0.62 + 0.38 * warm) * (1 - 0.16 * foc), blur=2.4 * foc, **kw)
        glow(back, 360, 640, 300, GOLD * 0.55 + RED * 0.1, 0.34 * foc)
        self.plate.lights(back, lambda y_, x_: np.clip((Ti - 0.12 - (0.5 - np.abs(x_ - 0.5)) * 1.0) / 0.12, 0, 1)
                          * (0.62 + 0.38 * np.sin(6.283 * (c.ph * 3 + x_ * 9 + y_ * 6)) ** 2), 1.0 * sk, **kw)

        # ---- 太鼓の輪・布の山
        if intro:
            for t0 in DRUM:
                jh.beat_ring(back, 360, GROUND + 10, T - t0, k=1.0 * sk)
            jh.beat_ring(back, 360, GROUND + 10, T - LAND, k=0.9)
            m = ease(ramp(T, 0.55, 1.0)) * (1 - ramp(T, POP, POP + 0.1))
            glow(back, 360, GROUND - 170, 260, GOLD * 0.7 + RED * 0.2, 0.7 * m)
            contact_shadow(back, 360, GROUND + 14, 330, 0.45 * ease(ramp(T, *MOUND)) * (1 - ramp(T, BITE, BITE + 0.05)))
            jh.moving(self, c, [back], self.mound)

        # ---- 引いて縁だけに
        if thin > 0.002:
            m = 1 - thin * (1 - self.keep)
            back.P *= m[..., None]
            back.A *= m
            back.L *= m[..., None]
        self.sky.draw(c, self.kit, back, sp_b, 0.75 * sk * (1 if intro and T < BITE else 1.0))

        # ---- 降る梅の花びらと小判（真ん中は少しだけ。キャラ絵の後ろ）
        fk = ease(ramp(Ti, 0.4, 1.0)) * out_k
        self.fall.draw(c, back, fk, keep=lambda x, y: 1.0 if self.mid(x, y) > 0 else 1 - 0.55 * thin)
        self.fall_k.draw(c, back, ease(ramp(Ti, BITE_OUT[0], BITE_OUT[1])) * out_k, keep=lambda x, y: 1.0 if self.mid(x, y) > 0 else 1 - thin)

        # ---- 跳び出す閃き
        a0 = T - POP if intro else -1
        if 0 <= a0 < 1.3:
            star_burst(self.kit, back, sp_b, 360, GROUND - 260, a0, 1.0, 4210, n=34, reach=460, rays=12)
            self.pop_f.draw(back, 360, GROUND - 160, a0)
        # ---- あやと（主役だけの層）と、手前の布
        hk = 1.0
        jh.moving(self, c, [hero], self.hero_at, k=hk)
        ck = 1 - ease(ramp(u, 0.6, 0.95))
        jh.moving(self, c, [clothc], self.band_cloth, k=ck)
        if not (intro and T < BITE):
            self.orbit(c, back, front, sp_b, sp_f, out_k * ease(ramp(Ti, 2.62, 3.0)))

        # ---- 大きな獅子が噛む
        o = self.jaw(T) if intro else None
        if o is not None:
            self.mouth(c, lionc, o)
            jh.moving(self, c, [lionc], self.lion, shutter=1.6, nmax=36)
            self.bite_light(c, lionc, o)
        if intro and T >= BITE_OUT[0]:
            self.luck.draw(lionc, 360, TEETH, T - BITE_OUT[0], k=1 - ease(ramp(T, self.REVEAL + 0.1, self.INTRO - 0.04)))

        sp_b.into(back)
        jh.reveal_ring(back, front, self.kit, T if intro else -9, self.REVEAL)
        out_b = back.finish(bloom=0.8, edge=self.edge)
        out_b = over_rgba(self.finish_hero(hero, bloom=0.4), out_b)
        out_b = over_rgba(clothc.finish(bloom=0.0, edge=self.hero_edge), out_b)
        if lionc.A.any() or lionc.L.any():
            out_b = over_rgba(lionc.finish(bloom=0.7, edge=self.edge), out_b)

        # ---- front（光と粒だけ）
        self.motes.draw(c, self.kit, front, sp_f, ease(ramp(Ti, 0.8, 1.6)) * out_k * (1 - 0.4 * thin), tint=RED)
        sp_f.into(front)
        return out_b, self.finish_front(front, bloom=0.7)

    # ---------------- 部品
    def mouth(self, c, cv, o):
        """上下のあごのあいだ（口の中）。噛む前は暗く、開くときは中が金の光であふれる"""
        T = c.T
        top, bot = TEETH - 30 - o * 1010, TEETH + 20 + o * 640
        yy = np.arange(H, dtype=np.float32)[:, None]
        inside = np.clip((yy - top) / 60, 0, 1) * np.clip((bot - yy) / 60, 0, 1)
        if T < BITE_OUT[0]:
            a = np.broadcast_to(inside * 0.9 * ease(1 - o) ** 2, (H, W)).astype(np.float32)
            cv.over((a[..., None] * np.float32([0.16, 0.02, 0.03])).astype(np.float32), a.copy())
        else:
            q = ramp(T, *BITE_OUT)
            a = np.broadcast_to(inside * (1 - ease(ramp(q, 0.25, 0.95))), (H, W)).astype(np.float32)
            xx = np.arange(W, dtype=np.float32)[None, :]
            g = np.exp(-(((xx - 360) / 420) ** 2 + ((yy - TEETH) / 330) ** 2))[..., None]
            col = np.float32([1.0, 0.72, 0.25]) * (1 - g) + np.float32([1.0, 0.95, 0.72]) * g
            cv.over((a[..., None] * col).astype(np.float32), a.copy())

    def bite_light(self, c, cv, o):
        """噛んだ瞬間の火花と、歯のあいだからもれる金の光"""
        T = c.T
        a = T - BITE
        if a < 0:
            return
        k = (0.35 + 0.65 * ease(ramp(T, BITE, BITE_OUT[0]))) * (1 - ramp(T, BITE_OUT[0], BITE_OUT[0] + 0.12))
        yy = np.arange(H, dtype=np.float32)[:, None] - TEETH
        xx = np.arange(W, dtype=np.float32)[None, :]
        band = np.exp(-(yy / (4 + 9 * k)) ** 2) * (0.55 + 0.45 * np.sin(xx / 23.0) ** 2) * np.exp(-((xx - 360) / 330) ** 4)
        cv.emit((band[..., None] * (GOLD * 1.2 + WHITE * 0.5) * 1.1 * k).astype(np.float32))
        fl = math.exp(-((a - 0.02) / 0.05) ** 2)
        fs.streak(cv, 360, TEETH, 0.8 * fl, col=GOLD * 0.7 + WHITE * 0.5, len_=420, thick=4)
        for j, x in enumerate((90, 230, 360, 490, 630)):
            burst(cv, self.kit, x, TEETH, a / 0.42, 4220 + j, n=12, spread=120, cols=("gold", "white"))

    def orbit(self, c, back, front, sp_b, sp_f, k):
        """金の光の筋が2本、獅子のあやとのまわりを回る（1.5秒で1周）。奥を通る所は back、手前は front"""
        if k <= 0.003:
            return
        tt = np.linspace(0, 0.4, 420)
        for j in range(2):
            ang = 2 * math.pi * ((c.T - self.INTRO) / 1.5 + j * 0.5) - 2 * math.pi * tt
            tilt = math.radians(-10 if j == 0 else 9)
            lx, ly = np.cos(ang) * 205, np.sin(ang) * 58
            x = BAND_X + lx * math.cos(tilt) - ly * math.sin(tilt)
            y = BAND_Y + 34 + lx * math.sin(tilt) + ly * math.cos(tilt)
            far = np.sin(ang) < 0
            n = len(x)
            fade = (1 - np.arange(n) / n) ** 1.6
            col = (GOLD * 1.3 + WHITE * 0.5)[None] * (fade * 0.6 * k)[:, None]
            sp_b.add_screen(x[far], y[far], col[far], coc=np.full(int(far.sum()), 1.2))
            sp_f.add_screen(x[~far], y[~far], col[~far] * 0.8, coc=np.full(int((~far).sum()), 1.2))
            fxv.stamp((back if far[0] else front).L, self.kit.star["gold"], float(x[0]), float(y[0]), 0.9 * k)
