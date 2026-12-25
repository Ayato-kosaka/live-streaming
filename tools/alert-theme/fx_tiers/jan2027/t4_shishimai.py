"""段4（1,000〜1,999円・黄）: 夜明け前の神社で、唐草の布から獅子舞のあやとが飛び出して踊り、大きな獅子が画面ごと
「パクッ」と噛んで福を呼ぶ（#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜1.0: 灯りの神社が降りてきて、提灯が外から真ん中へ順にともる。「ドン、ドン」と金の太鼓の輪が2つ広がり、
  真ん中に唐草の布の山がもこもこと盛り上がって、中で何かが動く
- 呼び出し 1.05〜1.45: バッ！と布の山から、獅子頭をかぶったあやとが箱いっぱいに跳び出す（金の閃き・紅白の梅がはじける）
- 注目 1.45〜2.0: 左、右と見得を切る
- 山場 1.94〜3.0: 丸い目の大きな獅子が、口を開けて上から降りてきて「パクッ」（2.18）。噛んだまま歯のあいだから金の光がもれ、
  ぱっと口を開けると（2.70）、あふれる金の光の中から、朱の「福」の大判が小判の束と梅を連れて大きく飛び出す。あやとは上の帯へ移っている（引きのカメラの代わりに、口が場面を替える）
- キャラ絵が出たら（3.4〜3.84）: 「福」の大判が金の輪になってはじけ、その中からキャラ絵が出る。景色がすっと引いて、縁（上の帯の提灯・左右の灯籠・下の隅の門松）だけが残る
- 滞在（3秒の輪）: 上の帯で、唐草の布から体を出したあやとが、0.5秒の拍で左右に見得を切って踊り続ける。提灯がまたたき、
  梅の花びらと小判が降り、金の光が獅子のまわりを回る
- 締め 1.0秒: あやとが布の中へすぽっと戻り、布がひと跳ねして、景色が溶ける

噛まれると福が来る（獅子舞の縁起）を、いちばん下の「あやとが出る段」の山場にした。999円までは下の帯の猫たちなので、
1,000円で「画面ごと噛まれる」のがいちばん大きな差になる。
2026-12-22 作り直し（オーナー「10月に比べてかわいさがなくなった」）: 大きな獅子を、丸い目のかわいい獅子に描き替え、顔ぜんぶが見える
大きさで上からぱくっと来る形に。獅子の後ろ足役のピポが布の後ろから顔を出し、滞在中もあやとの隣にいる。神社の背景は淡く
ぼかし、主役の後ろに光の丸を1つ置いた。花びら・小判・星は半分以下。

2026-12-24 明滅を下げた（本物の配信画面の録画で 23.2%。線は 25%）: 白いふちと細かい柄の絵が、着地のあとと噛んだあとに小刻みに震えて、
輪郭が何度も同じ画素をまたいでいた。もぐもぐはゆっくりひと噛み、ピポとあやとの弾みは小さく、降りてくる獅子は長くぶらす。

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
HX = 268.0                         # 見得を切るときの、あやとの足もとの x（右隣にピポが出る）
FW_BIG, FW_BAND = 176.0, 90.0      # あやとの顔の幅（寄り・上の帯）
BAND_X, BAND_Y = 296.0, 151.0      # 上の帯の、顔の真ん中
CLIP = 230.0                       # これより下のあやとは描かない（キャラ絵の後ろへ回る画素を残さない。手前の布が隠す）
CLOTH_TOP, CLOTH_W, CLOTH_H = 196.0, 320.0, 106.0  # 上の帯の布の山（上の端・幅・高さ。y 300 より下は fx_check の真ん中）
DRUM = (0.22, 0.62)                # 太鼓の輪
MOUND = (0.32, 0.47)               # 布の山が盛り上がる
WRIG = (0.74, 0.92)                # 中で何かが動く
POP, LAND = 1.05, 1.42
STEP = 1.68                        # 見得を替える秒（左 → 右）
BITE_IN, BITE, BITE_OUT = (1.86, 2.18), 2.18, (2.70, 3.02)
PIPO_IN = (1.46, 1.70)               # ピポが布の後ろからひょこっと出る（1つ目の見得のあと）
PIPO_BIG, PIPO_BAND = (560.0, GROUND + 6, 282.0), (492.0, 288.0, 186.0)   # ピポの足もとの x, y と高さ（寄り・上の帯）
FLOOD = (2.80, 2.88, 3.12)          # 口からあふれる金の光（箱ぜんぶをつつむ・引き始める・引ききる）
TEETH = 800.0                      # 噛んだときの歯の線（画面の y）
LION_W = 706.0                     # 大きな獅子の幅（顔ぜんぶが箱に入る大きさ）
UP_W, UP_H, LO_AT = 999.0, 715.0, (110.0, 505.0)   # 上あごの絵の大きさと、噛んだときに下あごの左上が来る所
GAPE = 250.0                       # 降りてくるときの口の開き
OBAN = (2.74, 2.96)                # 「福」の大判が飛び出す
BEAT = 0.5
FRAME = (74.0, 646.0, 180.0, 1156.0, 90.0, 45.0, 0.90, 0.36, 0.80)   # 残す額（thin_keep。12月の段4 と同じ形）


class Scene(Stage):
    TIER = 4
    INTRO, STAY, OUTRO, REVEAL = 4.0, 3.0, 1.0, 3.4
    VARIANTS = ("full",)
    FRONT = {"full": True}
    THIN = (3.44, 3.84)

    def setup(self):
        a = lambda n: jh.art(4, n)  # noqa: E731
        self.plate = jh.Plate(os.path.join(jh.ART_ROOT, "t4", "plate.webp"), sx=0.735, soft=(0.62, (0.93, 0.86, 0.95), 0.42, 5.0))
        self.poses = jh.Poses(4)
        self.cloth, self.up, self.lo = a("cloth"), a("lion_up"), a("lion_lo")
        self.pipo, self.gape = jh.sticker(a("pipo"), 9), Art(self.gape_art())
        self.ume, self.petal = [a("ume_red"), a("ume_white")], a("petal")
        self.koban = [a("koban0"), a("koban1")]
        self.oban = a("fuku_oban")                         # 朱の「福」の大判（小判の絵に、段5 の福の字を朱の漆の色で載せたもの）
        self.oban_gold = fs.gold_mask(self.oban.levels[0])
        self.keep = self.thin_keep()
        mid = lambda x, y: 0.0 if 130 < x < 590 and y > 300 else 1.0  # noqa: E731
        self.mid = mid
        self.fall = jh.Falls([self.petal, self.petal, self.ume[0], self.petal, self.ume[1]], 9, 4201, size=(18, 32))
        self.fall_k = jh.Falls(self.koban, 5, 4202, size=(30, 46), cycles=(1, 1), sway=18, spin=2)
        self.pop_f = jh.Shower([self.ume[0], self.petal, self.ume[1], self.petal], 11, 4203, vx=(-620, 620), vy=(-1250, -350), size=(26, 60), life=1.2)
        self.luck = jh.Shower([self.koban[0], self.ume[0], self.koban[1], self.petal, self.koban[0], self.ume[1]], 12, 4204,
                              vx=(-1500, 1500), vy=(-1500, 300), g=1700, size=(56, 112), life=0.85)
        self.sky = StarSky(4205, n=28, n_big=4, y0=20, y1=420)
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
        g = back_out(ramp(T, *MOUND), 0.9)
        # もぞっ、もぞっと2回ふくらむ（細かく震わせない。白い唐草の柄が1秒に何度も画素をまたぐ）
        wob = sum(math.exp(-((T - t) / 0.055) ** 2) for t in WRIG)
        rot = 1.6 * (math.exp(-((T - WRIG[0]) / 0.07) ** 2) - math.exp(-((T - WRIG[1]) / 0.07) ** 2))
        q = ramp(T, POP, POP + 0.28)
        h = 640 * self.cloth.h / self.cloth.w
        sy = max(0.02, g * (1 + 0.07 * wob) * (1 - 0.94 * ease_out(q)))
        return [(0, self.cloth, 360 + 0.6 * rot, GROUND + 26, h, dict(anchor=(0.5, 1.0), rot=rot, sx=1 + 0.35 * ease_out(q) - 0.03 * wob,
                                                                      sy=sy, k=1 - ease(ramp(q, 0.4, 1.0)), rim=0.35))]

    # ---------------- あやと
    def hero_at(self, c):
        T, u = c.T, c.u
        Tp = jh.pose_T(c)                                 # 絵はコマごとに1枚（ぶれは位置と傾きだけ）
        if c.clip == "intro" and Tp < POP:
            return None
        if c.clip == "intro" and Tp < BITE + 0.12:
            if Tp < LAND:                                  # 布から跳び出す
                p = ramp(T, POP, LAND)
                art, h, _ = self.poses.at("tobu", FW_BIG * lerp(0.62, 1.0, ease_out(p / 0.5)))
                y = GROUND + 120 * (1 - p) ** 2 - 150 * (1 - (2 * p - 1) ** 4)
                return [(0, art, lerp(360, HX, ease(p)), y, h, dict(anchor=self.poses.foot("tobu"), rot=lerp(-10, 3, p), rim=0.5, light_dir=(0.0, -1.0)))]
            # 左 → 右 と見得。絵は1コマで替え、足もとを軸に軽く沈んで伸びる弾みだけでつなぐ
            # （跳ねたり傾いたりしながら替えると、2つの絵が重なって見えるか、輪郭が何度も画素をまたぐ）
            n = int(Tp >= STEP)
            name, side = ("miR", 1) if n else ("miL", -1)
            a = T - (STEP if n else LAND)
            sq = math.exp(-a / 0.05) * math.cos(a * 24) if a > 0 else 1.0
            art, h, _ = self.poses.at(name, FW_BIG)
            return [(0, art, HX + 8 * side, GROUND, h,
                     dict(anchor=self.poses.foot(name), rot=1.5 * side, sx=1 + 0.018 * sq, sy=1 - 0.028 * sq, rim=0.5, light_dir=(0.0, -1.0)))]
        if c.clip == "intro" and Tp < FLOOD[0]:  # 噛まれているあいだは、口の中
            return None
        # ---- 上の帯
        t = T - self.INTRO + (self.STAY if c.clip != "stay" else 0)
        b = t / BEAT + 0.5                                # 拍の頭を、輪の継ぎ目から半拍ずらす
        n = int(math.floor((Tp - T) / BEAT + b))
        q = max(0.0, b - n)
        side = -1 if n % 2 == 0 else 1
        name = "miL" if side < 0 else "miR"
        art, h, face = self.poses.at(name, FW_BAND)
        s = ease_out(min(1.0, q / 0.45))
        y = BAND_Y - hop(min(1.0, q / 0.55), 10) + 2
        x = BAND_X + side * lerp(-18, 22, s)
        if c.clip == "intro":                             # 口が開いたら、布からひょいと顔を出す
            y += 150 * (1 - back_out(ramp(T, 2.80, 3.04), 1.3))
        if c.clip == "outro":                             # 少し伸び上がって、布の中へ戻る
            y += -10 * math.sin(math.pi * clamp01(u / 0.14)) * (u < 0.14) + 260 * ease_in(ramp(u, 0.12, 0.42))
        return [(0, art, x, y, h, dict(anchor=face, rot=side * lerp(-3, 5, s), rim=0.45, light_dir=(0.0, -1.0), clip_below=CLIP))]

    def band_cloth(self, c):
        """上の帯の、あやとの体を隠す唐草の布の山（拍に合わせてふくらむ）"""
        T, u = c.T, c.u
        if c.clip == "intro" and T < FLOOD[0]:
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

    # ---------------- ピポ（獅子の後ろ足役。唐草の布をかぶっている）
    def pipo_at(self, c):
        T, u, Tp = c.T, c.u, jh.pose_T(c)
        if c.clip == "intro" and Tp < BITE + 0.12:
            if Tp < PIPO_IN[0]:
                return None
            x1, y, h = PIPO_BIG
            q = back_out(ramp(T, *PIPO_IN), 1.0)
            a = T - STEP - 0.04
            up = hop(ramp(a, 0.0, 0.2), 12)
            sq = math.exp(-max(0.0, a - 0.2) / 0.05) * math.cos(max(0.0, a - 0.2) * 24) if a > 0.2 else 0.0
            return [(0, self.pipo, lerp(400, x1, q), y - up, h, dict(rot=lerp(-16, 5, min(q, 1.0)), sx=1 + 0.03 * sq, sy=1 - 0.035 * sq, rim=0.4))]
        if c.clip == "intro" and Tp < FLOOD[0]:
            return None
        # 上の帯: あやとと半拍ずらして、ぴょこぴょこ
        x, y, h = PIPO_BAND
        q = ((T - self.INTRO) / BEAT + 1.0) % 1.0
        up, land = hop(min(1.0, q / 0.6), 13), math.exp(-(min(q, 1 - q) / 0.12) ** 2)
        n = int(math.floor((Tp - self.INTRO) / BEAT + 6)) % 2
        if c.clip == "intro":
            y += 190 * (1 - back_out(ramp(T, 2.88, 3.12), 1.3))
        if c.clip == "outro":
            y += 260 * ease_in(ramp(u, 0.16, 0.46))
        return [(0, self.pipo, x, y - up, h, dict(rot=(4 if n else -4) * math.sin(math.pi * q), sx=1 + 0.05 * land, sy=1 - 0.06 * land, rim=0.4, clip_below=300.0))]

    # ---------------- 大きな獅子
    @staticmethod
    def gape_art():
        """口の奥（上下のあごのあいだに敷く、暗い赤の丸い四角）"""
        n = 256
        yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / (n - 1) * 2 - 1
        d = (np.abs(xx) ** 3.2 + np.abs(yy) ** 3.2) ** (1 / 3.2)
        a = np.clip((0.985 - d) * n / 4, 0, 1)
        sh = np.clip(1 - np.hypot(xx, yy), 0, 1)[..., None]
        col = np.float32([0.36, 0.03, 0.06]) * (1 - 0.45 * sh)
        return np.dstack([col * a[..., None], a]).astype(np.float32)

    def jaw(self, T):
        """返す: (口の開き px, 顔ぜんぶの上下のずれ px)。None は居ない"""
        if T < BITE_IN[0] or T > FLOOD[1] - 0.02:          # 口が開いて、金の光が箱ぜんぶをつつんでいるうちに消える
            return None
        if T < BITE:                                      # 口を開けたまま上から降りてきて、ぱくっ
            return GAPE * (1 - ease_in(ramp(T, BITE - 0.09, BITE))), -1150 * (1 - ease_out(ramp(T, BITE_IN[0], BITE - 0.07)))
        if T < BITE_OUT[0]:
            return 0.0, 0.0
        return 1500 * ramp(T, *BITE_OUT) ** 2, 0.0

    def lion(self, c):
        if c.clip != "intro":
            return None
        got = self.jaw(c.T)
        if got is None:
            return None
        o, dy = got
        T = c.T
        s = LION_W / UP_W
        # 噛んだら、ほっぺをふくらませてもぐもぐ
        a = max(0.0, T - BITE)
        chew = (math.exp(-a / 0.05) * 0.05 + 0.018 * math.sin(2 * math.pi * 2.2 * a) * ramp(a, 0.05, 0.12) * (1 - ramp(T, 2.62, 2.70))) if a > 0 else 0.0
        sx, sy = s * (1 + chew), s * (1 - chew)
        x0 = 360 - UP_W * sx / 2
        yt = TEETH + dy + jh.thud(T, BITE, 9, 0.05) - o * 0.55
        y0 = yt - UP_H * 0.985 * sy
        yl = y0 + LO_AT[1] * sy + o
        out = []
        if 6 < o:
            y1, y2 = yt - 40, yl + 0.16 * self.lo.h * sy + 30
            hh = y2 - y1
            out.append((0, self.gape, 360, (y1 + y2) / 2, hh, dict(anchor=(0.5, 0.5), sx=0.60 * LION_W / hh)))
        else:
            out.append((0, self.gape, 360, yt, 60, dict(anchor=(0.5, 0.5), sx=0.5 * LION_W / 60)))
        out.append((0, self.lo, x0 + LO_AT[0] * sx, yl, self.lo.h * s, dict(anchor=(0.0, 0.0), sx=sx / s, sy=sy / s)))
        out.append((0, self.up, x0, y0, self.up.h * s, dict(anchor=(0.0, 0.0), sx=sx / s, sy=sy / s)))
        return out

    # ---------------- 1コマ
    def draw(self, c):
        Ti, T, u = c.Ti, c.T, c.u
        intro = c.clip == "intro"
        out_k = 1 - ease(ramp(u, 0.35, 1.0))
        back, front, hero, clothc, lionc, facec = Canvas(), Canvas(), Canvas(), Canvas(), Canvas(), Canvas()
        sp_b, sp_f = Splat(), Splat()
        thin = ease(ramp(Ti, *self.THIN))
        yy = np.arange(H, dtype=np.float32)[:, None]

        # ---- 灯りの神社（上から降りてくる。寄りから、口が開くときに引いた姿へ）
        sk = ease(ramp(Ti, 0.0, 0.45)) * out_k
        drop = np.clip((Ti * 2600 - yy) / 500, 0, 1)
        zoom = 1.16 - 0.05 * ease(ramp(Ti, 0.0, 2.0)) if (intro and T < BITE + 0.1) else 1 + 0.05 * (1 - ease_out(ramp(Ti, BITE_OUT[0], 3.45)))
        shake = sum(jh.thud(T, t, 6) for t in DRUM + (LAND, BITE)) if intro else 0.0
        kw = dict(zoom=zoom, px=360, py=620, dy=shake)
        warm = ease(ramp(Ti, 0.1, 0.7))
        # あやとが大きく踊るあいだは、奥を少しぼかして沈める（手前のあやとが立つ）
        foc = ease(ramp(T, POP, POP + 0.2)) * (1 - ease(ramp(T, BITE, BITE + 0.05))) if intro else 0.0
        self.plate.draw(back, drop * sk, grade=np.float32([1.0, 1.0, 1.0]) * (0.78 + 0.22 * warm), blur=1.6 * foc, **kw)
        # 光の丸（主役の後ろに1つ。寄りのあいだだけ）
        if intro and T < BITE + 0.1:
            jh.disc(back, 360, 742, 306 * back_out(ramp(T, POP - 0.05, POP + 0.22), 1.2), ramp(T, POP - 0.05, POP + 0.05))
        self.plate.lights(back, lambda y_, x_: np.clip((Ti - 0.12 - (0.5 - np.abs(x_ - 0.5)) * 1.0) / 0.12, 0, 1)
                          * (0.62 + 0.38 * np.sin(6.283 * (c.ph * 3 + x_ * 9 + y_ * 6)) ** 2), 0.40 * sk, **kw)

        # ---- 太鼓の輪・布の山
        if intro:
            for t0 in DRUM:
                jh.beat_ring(back, 360, GROUND + 10, T - t0, k=1.0 * sk)
            jh.beat_ring(back, 360, GROUND + 10, T - LAND, k=0.9)
            m = ease(ramp(T, 0.55, 1.0)) * (1 - ramp(T, POP, POP + 0.1))
            glow(back, 360, GROUND - 170, 260, GOLD * 0.7 + RED * 0.2, 0.7 * m)
            contact_shadow(back, 360, GROUND + 14, 330, 0.45 * ease(ramp(T, *MOUND)) * (1 - ramp(T, BITE, BITE + 0.05)))
            jh.moving(self, c, [back], self.mound, shutter=4.0, px=8)

        # ---- 引いて縁だけに
        if thin > 0.002:
            m = 1 - thin * (1 - self.keep)
            back.P *= m[..., None]
            back.A *= m
            back.L *= m[..., None]
        self.sky.draw(c, self.kit, back, sp_b, 0.6 * sk)

        # ---- 降る梅の花びらと小判（真ん中は少しだけ。キャラ絵の後ろ）
        fk = ease(ramp(Ti, 0.4, 1.0)) * out_k
        self.fall.draw(c, back, fk, keep=lambda x, y: 1.0 if self.mid(x, y) > 0 else 1 - 0.55 * thin)
        self.fall_k.draw(c, back, ease(ramp(Ti, BITE_OUT[0], BITE_OUT[1])) * out_k, keep=lambda x, y: 1.0 if self.mid(x, y) > 0 else 1 - thin)

        # ---- 跳び出す閃き
        a0 = T - POP if intro else -1
        if 0 <= a0 < 1.3:
            star_burst(self.kit, back, sp_b, 360, GROUND - 260, a0, 1.0, 4210, n=11, reach=480, rays=0)
            self.pop_f.draw(back, 360, GROUND - 160, a0)
        # ---- ピポ・あやと（主役だけの層）と、手前の布
        hk = 1.0
        big = intro and T < BITE + 0.12
        if big:                                            # 寄りでは布の後ろ（あやとの奥）から、上の帯では隣（布の手前）に
            jh.moving(self, c, [hero], self.pipo_at, k=hk, shutter=2.4, px=3)
        jh.moving(self, c, [hero], self.hero_at, k=hk, shutter=3.2 if intro and T < LAND else 1.3, px=5)
        ck = 1 - ease(ramp(u, 0.6, 0.95))
        jh.moving(self, c, [clothc], self.band_cloth, k=ck)
        if not big:
            jh.moving(self, c, [clothc], self.pipo_at, k=ck, shutter=1.3, px=5)
        if not (intro and T < BITE):
            self.orbit(c, back, front, sp_b, sp_f, 0.6 * out_k * ease(ramp(Ti, 2.80, 3.2)))

        # ---- 大きな獅子が噛む
        o = self.jaw(T) if intro else None
        if o is not None:
            jh.moving(self, c, [facec], self.lion, shutter=3.0 if T < BITE else 1.6, px=6, nmax=60)
            self.bite_light(c, lionc)
        self.flood(c, lionc)
        if intro and T >= OBAN[0]:
            self.luck.draw(lionc, 360, TEETH, T - OBAN[0], k=1 - ease(ramp(T, self.REVEAL - 0.1, self.REVEAL + 0.2)))
        self.put_oban(c, lionc)

        sp_b.into(back)
        jh.reveal_ring(back, front, self.kit, T if intro else -9, self.REVEAL)
        out_b = back.finish(bloom=0.8, edge=self.edge)
        out_b = over_rgba(self.finish_hero(hero, bloom=0.4), out_b)
        out_b = over_rgba(clothc.finish(bloom=0.0, edge=self.hero_edge), out_b)
        if facec.A.any():
            out_b = over_rgba(facec.finish(bloom=0.0, edge=self.hero_edge), out_b)
        if lionc.A.any() or lionc.L.any():
            out_b = over_rgba(lionc.finish(bloom=0.7, edge=self.edge), out_b)

        # ---- front（光と粒だけ）
        self.motes.draw(c, self.kit, front, sp_f, ease(ramp(Ti, 0.8, 1.6)) * out_k * (1 - 0.4 * thin), tint=RED)
        sp_f.into(front)
        return out_b, self.finish_front(front, bloom=0.7)

    # ---------------- 部品
    def flood(self, c, cv):
        T = c.T
        if c.clip != "intro" or not (BITE_OUT[0] - 0.05 <= T < FLOOD[2]):
            return
        g = ease(ramp(T, BITE_OUT[0] - 0.05, FLOOD[0]))
        k = g * (1 - ease(ramp(T, FLOOD[1], FLOOD[2])))
        yy = np.arange(H, dtype=np.float32)[:, None]
        xx = np.arange(W, dtype=np.float32)[None, :]
        reach = lerp(30, 1500, g)
        a = np.clip((reach - np.abs(yy - TEETH)) / (0.45 * reach + 60), 0, 1)
        a = np.broadcast_to(a * a * (3 - 2 * a) * k, (H, W)).astype(np.float32)
        m = np.exp(-(((xx - 360) / 520) ** 2 + ((yy - TEETH) / 620) ** 2))[..., None]
        col = np.float32([1.0, 0.70, 0.26]) * (1 - m) + np.float32([1.0, 0.92, 0.66]) * m
        cv.over((a[..., None] * col).astype(np.float32), a.copy())

    def oban_items(self, c):
        """大判と、その後ろに扇にひらく小判の束・紅白の梅"""
        T = c.T
        if c.clip != "intro" or T < OBAN[0]:
            return None
        q = lerp(0.12, 1.0, back_out(ramp(T, *OBAN), 1.5))
        out = ramp(T, self.REVEAL - 0.02, self.REVEAL + 0.14)
        k = 1 - ease(out)
        z = q * (1 + 0.12 * out)
        y = lerp(TEETH, 730, ease_out(ramp(T, *OBAN))) + 5 * math.sin((T - OBAN[1]) * 5) * ramp(T, OBAN[1], OBAN[1] + 0.2)
        items = []
        op = back_out(ramp(T, OBAN[0] + 0.05, OBAN[1] + 0.10), 1.2)          # 束が扇にひらく
        for j in range(5):
            a = math.radians((j - 2) * 40 * op)
            items.append((0, self.koban[0], 360 + math.sin(a) * 262 * z, y - math.cos(a) * 262 * z, 176 * z, dict(anchor=(0.5, 0.5), rot=math.degrees(a), k=k, rim=0.4)))
        for j, (dx, dy, h, n) in enumerate(((-222, 206, 132, 0), (222, 206, 132, 1))):
            items.append((0, self.ume[n], 360 + dx * z * op, y + dy * z * op, h * z, dict(anchor=(0.5, 0.5), rot=12 * (dx > 0) - 12 * (dx < 0), k=k)))
        items.append((0, self.oban, 360, y, 590 * z, dict(anchor=(0.5, 0.5), rot=-10 * (1 - ramp(T, *OBAN)), k=k, rim=0.5)))
        return items

    def put_oban(self, c, cv):
        if c.clip != "intro" or not (OBAN[0] <= c.T < self.REVEAL + 0.14):
            return
        got = jh.moving(self, c, [cv], self.oban_items, px=6, nmax=20)
        if not got:
            return
        _, ar, x, y, h, kw = got[-1]
        w = h * ar.w / ar.h
        em = fs.sweep(self.oban_gold, ramp(c.T, OBAN[1] + 0.04, self.REVEAL - 0.04), -0.4, 1.5, width=0.14)[..., None] * (GOLD * 0.5 + WHITE * 0.6) * kw["k"]
        n = self.oban_gold.shape
        rr = fs.warp_into(em.astype(np.float32), np.float32([[0, 0], [n[1], 0], [n[1], n[0]], [0, n[0]]]),
                          np.float32([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]]))
        if rr is not None:
            cv.emit(rr[0][..., :3], rr[1], rr[2])

    def bite_light(self, c, cv):
        """噛んだ瞬間の火花と、歯のあいだからもれる金の光"""
        T = c.T
        a = T - BITE
        if a < 0:
            return
        k = (0.35 + 0.65 * ease(ramp(T, BITE, BITE_OUT[0]))) * (1 - ramp(T, BITE_OUT[0], BITE_OUT[0] + 0.12))
        yy = np.arange(H, dtype=np.float32)[:, None] - TEETH
        xx = np.arange(W, dtype=np.float32)[None, :]
        band = np.exp(-(yy / (4 + 9 * k)) ** 2) * np.exp(-((xx - 360) / 200) ** 4)
        cv.emit((band[..., None] * (GOLD * 1.2 + WHITE * 0.5) * 0.7 * k).astype(np.float32))
        fl = math.exp(-((a - 0.02) / 0.05) ** 2)
        fs.streak(cv, 360, TEETH, 0.8 * fl, col=GOLD * 0.7 + WHITE * 0.5, len_=420, thick=4)
        for j, x in enumerate((70, 650)):
            burst(cv, self.kit, x, TEETH, a / 0.34, 4220 + j, n=8, spread=150, cols=("gold", "white"))

    def orbit(self, c, back, front, sp_b, sp_f, k):
        """金の光の筋が2本、獅子のあやとのまわりを回る（1.5秒で1周）。奥を通る所は back、手前は front"""
        if k <= 0.003:
            return
        tt = np.linspace(0, 0.4, 420)
        for j in range(2):
            ang = 2 * math.pi * ((c.T - self.INTRO) / 1.5 + j * 0.5 + 0.07) - 2 * math.pi * tt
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
