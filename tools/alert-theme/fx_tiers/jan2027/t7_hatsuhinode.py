"""段7（10,000円〜・赤）: 金の雲が画面いっぱいに開くと、富士と初日の出。晴れ着のあやとが雲に乗って昇り、金の扇を開くと、
鶴と鷹が舞う（#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜1.15: 夜明け前の空に、屏風絵のような金の雲が左右から湧いて、箱ぜんぶを覆う。すき間から光がもれる
- 1.15〜2.1: 金の雲が、手前のものほど速く左右へ割れて開く。奥に、藍色の富士と雲海
- 2.0〜2.95: 初日の出。富士の肩からやわらかい朝日が昇り、空が藍 → 紫 → 桃 → 金に明けて、雲海の頭が金色に染まる
- 2.55〜3.15: 晴れ着のあやとが、金の雲に乗って雲海から箱の真ん中へ大きく昇ってくる（閉じた扇を胸に構えて）
- 3.30: 扇をぱっと開く。同時に、あやとの後ろで箱の幅いっぱいの金の大扇が、端から端へ開く。金箔と梅の花がはじける
- 3.45〜4.6: 鶴が2羽、あやとの手前を、左右の下から大きく舞い上がる
- 4.35〜5.25: 鷹が朝日の中から右の手前へ大きく舞い降りて、右の空へ（一富士二鷹。初夢の縁起）
- 4.42〜4.8: あやとと大扇が上の帯へ退き、左から松、右から紅梅の枝がのびて、花が咲く
- 4.80〜5.3: 真ん中に、紅白と金の水引の大きな結び目がぽんと結ばれ、朝日の光が滑る
- キャラ絵が出たら（5.3）: 水引がほどけて金の輪になり、その中からキャラ絵が出る（贈り物の結び目）
- 滞在（3秒の輪）: 全面の景色のまま。朝日の光がゆっくり息をし、金の雲が流れ、鶴と鷹が羽ばたき、金箔と花びらが降る。
  上の帯で、大扇を背にしたあやとが扇を振って舞う
- 締め 1.5秒: 金の雲がまた左右から閉じかけて、景色ごと金の粉になって消える

朝日は、ふちのやわらかい丸い光とにじみだけで描く。**赤い丸から光の筋が放射状に伸びる形にしない**（旭日旗に見える図柄に
なるため。海外の視聴者さんがいる。god_rays も使わない）。扇の骨も、朝日に重ならない所（あやとの真後ろ）に置く。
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

CORAL = np.float32([1.0, 0.55, 0.38])
HZ = 575.0                              # 雲海の地平線（背景の1枚の 45%）
FUJI = (250.0, 800.0)                   # 富士の頂の x・絵の幅
SUN = (562.0, 410.0, 98.0)              # 落ち着いた朝日（中心・半径）
CLOSE, OPEN = (0.0, 0.85), (1.15, 2.1)  # 金の雲が閉じる・開く
DAWN = (2.0, 3.0)
KNOT = (4.80, 5.04)                     # 水引の大きな結び目が、真ん中に結ばれる
RISE = (2.55, 3.15)                     # あやとが昇ってくる
FAN = (3.30, 3.66)                      # 扇がひらく
RETREAT = (4.42, 4.80)
FW_BIG, FW_BAND = 190.0, 92.0           # 顔の幅（寄り・上の帯）
BIG, BAND = (360.0, 560.0), (360.0, 118.0)   # 顔の真ん中
CLIP = 230.0
FAN_BIG, FAN_BAND = 700.0, 430.0        # 大扇の幅

# 金の雲（絵の番号, 閉じた所 x, y, 幅, 開いて残る所 x, y, 手前ほど 1 に近い深さ, 左右を返す）
CLOUDS = ((0, 150, 150, 760, -60, 300, 0.35, False), (1, 590, 240, 700, 800, 210, 0.35, True),
          (2, 330, 420, 640, -150, 560, 0.45, True), (0, 640, 560, 820, 800, 690, 0.55, True),
          (1, 80, 640, 760, -40, 830, 0.55, False), (2, 470, 800, 700, 800, 940, 0.7, False),
          (0, 170, 930, 860, -30, 1090, 0.8, False), (1, 600, 1080, 860, 760, 1150, 0.9, True),
          (0, 330, 1210, 960, 250, 1330, 1.0, False))


# 鳥の絵の中の、体の真ん中（割合）。羽ばたきの絵は切り口の大きさがちがうので、体で重ねる
CRANE_BODY = ((250 / 516, 270 / 319), (250 / 487, 126 / 172), (263 / 501, 54 / 276))
HAWK_BODY = ((352 / 658, 340 / 538), (456 / 870, 142 / 348))


class Scene(Stage):
    TIER = 7
    INTRO, STAY, OUTRO, REVEAL = 6.0, 3.0, 1.5, 5.3
    VARIANTS = ("full",)
    FRONT = {"full": True}
    # 札が降りてくる道の上の端: 上の帯に退いたあとの、あやとの顔の下の端（滞在でいちばん下がって 0.132）＋2%。
    # manifest の heroBands の段7（顔の線）も同じ face_box から引いてある。帯の置き方を直したら両方引き直す
    PLATE_TOP = 0.152

    def setup(self):
        a = lambda n: jh.art(7, n)  # noqa: E731
        self.plate = jh.Plate(os.path.join(jh.ART_ROOT, "t7", "sky.webp"))
        self.poses = jh.Poses(7)
        self.fuji, self.kumo = a("fuji"), [a("kumo0"), a("kumo1"), a("kumo2")]
        self.crane, self.hawk = [a("crane0"), a("crane1"), a("crane2")], [a("hawk0"), a("hawk1")]
        self.ogi, self.pine, self.plum, self.knot = a("ogi"), a("pine"), a("plum"), a("mizuhiki")
        t4 = lambda n: jh.art(4, n)  # noqa: E731
        self.ume, self.petal = [t4("ume_red"), t4("ume_white")], t4("petal")
        self.leaf = [Art(self.gold_leaf(s)) for s in (1, 2, 3)]
        self.fall = jh.Falls([self.petal, self.leaf[0], self.ume[0], self.leaf[1], self.petal, self.leaf[2], self.ume[1]], 34, 7201, size=(14, 32), sway=46)
        self.boom = jh.Shower([self.leaf[0], self.ume[0], self.leaf[1], self.petal, self.leaf[2], self.ume[1]], 60, 7202,
                              vx=(-760, 760), vy=(-1150, 100), g=1050, size=(18, 58), life=1.5)
        self.sky = StarSky(7203, n=90, n_big=12, y0=20, y1=520)
        self.motes = jh.Motes(7204, n=60, n_bok=12)
        self.glint = fs.Loop(26, 7205, cycles=(1, 2))
        yy = np.arange(H, dtype=np.float32)[:, None]
        self.sea = np.broadcast_to(ease_arr((yy - (HZ + 4)) / 60), (H, W)).astype(np.float32).copy()
        # 大扇を、要のまわりの角度で少しずつ見せるための格子（絵の割合）
        gh, gw = self.ogi.levels[1].shape[:2]
        ys, xs = np.mgrid[0:gh, 0:gw].astype(np.float32)
        self.ogi_ang = np.arctan2((xs / gw - 0.5) * gw, np.maximum((0.97 - ys / gh) * gh, 1e-3))   # 真上が 0・左がマイナス
        self.ogi_src = self.ogi.levels[1]

    @staticmethod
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

    # ---------------- 金の雲
    def cloud_items(self, c):
        """奥（深さの小さいもの）から順に。返す: moving に渡す並び"""
        T = c.T
        out = []
        for j, (n, x0, y0, wd, x1, y1, d, flip) in enumerate(CLOUDS):
            art = self.kumo[n]
            side = -1 if x1 < 360 else 1
            drift = 9 * d * math.sin(2 * math.pi * (c.ph + 0.17 * j)) if c.clip != "outro" else 9 * d * math.sin(2 * math.pi * 0.17 * j)
            if c.clip == "intro" and T < OPEN[0]:
                q = back_out(ramp(T, CLOSE[0] + 0.05 * (j % 4), CLOSE[1] - 0.12 + 0.05 * (j % 4)), 0.8)
                x, y, s = lerp(x0 + side * (900 + 200 * d), x0, q), y0 + 60 * (1 - q), 1.0
            else:
                q = ease(ramp(T, OPEN[0] + 0.10 * (1 - d), OPEN[1] - 0.25 * d + 0.12)) if c.clip == "intro" else 1.0
                # 手前のものほど大きく外へふくらんでから、残る所へ落ち着く
                over = math.sin(math.pi * q) * 130 * d
                x, y, s = lerp(x0, x1, q) + side * over, lerp(y0, y1, q), 1 + 0.25 * d * math.sin(math.pi * q)
                s *= lerp(1.0, 0.80, q)
            if c.clip == "outro":
                q = ease_in(ramp(c.u, 0.0, 0.8))
                x = lerp(x1, x0 + side * 120, q)
            h = wd * s * art.h / art.w
            out.append((0, art, x + drift, y, h, dict(anchor=(0.5, 0.5), sx=-1.0 if flip else 1.0, rim=0.25,
                                                 grade=np.float32([0.80, 0.74, 0.74]) + np.float32([0.26, 0.30, 0.26]) * d)))   # 奥の雲ほど沈める
        return out

    # ---------------- あやと
    def hero_at(self, c):
        """返す: (ポーズ, 顔の x, y, 顔の幅, 傾き, 退きの進み)"""
        T, u = c.T, c.u
        if c.clip == "intro" and T < RISE[0]:
            return None
        t = T - self.INTRO
        bob = math.sin(2 * math.pi * t / self.STAY)
        if c.clip == "intro" and T < FAN[0]:
            name = "kamae"
        elif c.clip == "intro" and T < RETREAT[1]:
            name = "hiraku"
        else:
            # 滞在は3秒で、扇ひらき ⇄ ばんざい を2回ずつ（切り替えは輪の継ぎ目から外す）
            name = "iwau" if int(math.floor((t + self.STAY) / 0.75 + 0.5)) % 2 else "hiraku"
        r = ease(ramp(T, *RETREAT)) if c.clip == "intro" else 1.0
        up = back_out(ramp(T, *RISE), 0.7) if c.clip == "intro" else 1.0
        x, y = lerp(BIG[0], BAND[0], r), lerp(BIG[1] + 900 * (1 - up), BAND[1], r)
        fw = lerp(FW_BIG, FW_BAND, r)
        pop = math.exp(-((T - FAN[0] - 0.05) / 0.07) ** 2) if c.clip == "intro" else 0.0
        rot = 3.0 * r * math.sin(2 * math.pi * 2 * t / self.STAY)
        y += 3 * bob * r - 26 * pop
        if c.clip == "outro":
            y -= 430 * ease_in(ramp(u, 0.1, 0.7))
        return name, x, y, fw * (1 + 0.05 * pop), rot, r

    def face_box(self, c):
        """顔の箱（画面の px: x0, y0, x1, y1）。manifest の顔の線（heroBands の段7）と PLATE_TOP はここから引く"""
        hp = self.hero_at(c)
        if hp is None:
            return None
        name, x, y, fw, _, _ = hp
        fh = fw * self.poses.p[name]["fh"]
        return x - fw / 2, y - fh / 2, x + fw / 2, y + fh / 2

    def hero_items(self, c):
        """あやと（主役の層 0）と、足もとの金の雲（手前の層 1）"""
        hp = self.hero_at(c)
        if hp is None:
            return None
        name, x, y, fw, rot, r = hp
        art, h, face = self.poses.at(name, fw)
        z = fw / FW_BIG
        cl = self.kumo[1]
        wd = lerp(620, 500, r)
        cy = lerp(y + 330 * z, CLIP - 26, r)
        clip = lerp(cy + 60 * z, CLIP, r)
        return [(0, art, x, y, h, dict(anchor=face, rot=rot, rim=0.5, light_dir=(0.5, -0.8), clip_below=clip)),
                (1, cl, x, cy, wd * cl.h / cl.w, dict(anchor=(0.5, 0.12), rim=0.3))]

    def put_ogi(self, c, cv, k):
        """あやとの後ろの金の大扇。左の端から右の端へ、骨がひろがるように開く"""
        hp = self.hero_at(c)
        if hp is None or c.T < FAN[0] - 0.02:
            return
        _, x, y, fw, rot, r = hp
        op = back_out(ramp(c.T, *FAN), 0.6) if c.clip == "intro" else 1.0
        wd = lerp(FAN_BIG, FAN_BAND, r)
        src = self.ogi_src
        lim = (math.pi / 2 + 0.12) * min(op, 1.0)
        m = np.clip((lim - np.abs(self.ogi_ang)) / 0.03, 0, 1)
        im = Art.__new__(Art)
        im.levels, im.h, im.w = [np.ascontiguousarray(src * m[..., None])], src.shape[0], src.shape[1]
        im.level_for = lambda s: 0
        py = lerp(y + 150 * fw / FW_BIG, 222.0 + (y - BAND[1]), r)
        dst = sprite(cv, im, x, py, wd * src.shape[0] / src.shape[1] * (1 + 0.04 * max(0, op - 1)), anchor=(0.5, 0.97), rot=0.6 * rot, k=k, rim=0.3)
        # 金の面を光の帯が滑る
        if dst is not None and op > 0.9:
            s = c.ph if c.clip != "intro" else ramp(c.T, FAN[1], FAN[1] + 0.8)
            if not hasattr(self, "_gm"):
                self._gm = fs.gold_mask(src)
            em = fs.sweep(self._gm, s, -0.4, 1.5, width=0.10)[..., None] * (GOLD * 0.6 + WHITE * 0.5) * 0.7 * k
            rr = fs.warp_into(em.astype(np.float32), np.float32([[0, 0], [src.shape[1], 0], [src.shape[1], src.shape[0]], [0, src.shape[0]]]), dst)
            if rr is not None:
                cv.emit(rr[0][..., :3], rr[1], rr[2])

    # ---------------- 鳥
    def cranes(self, c):
        """鶴2羽。登場はあやとの手前を大きく舞い上がり（顔には掛からない左右の端を通る）、滞在は残る所のまわりで羽ばたく"""
        T, out = c.T, []
        ph = c.ph if c.clip != "outro" else 0.0
        up = 340 * ease_in(ramp(c.u, 0.1, 0.8))
        seq = (0, 1, 2, 1)
        for j, (t0, P, h, flip) in enumerate(((3.30, ((-240, 1120), (180, 1080), (190, 760), (112, 470)), 0.40, False),
                                              (3.58, ((960, 1220), (520, 1120), (540, 860), (612, 700)), 0.36, True))):
            q = ease(ramp(T, t0, t0 + 1.45)) if c.clip == "intro" else 1.0
            if q <= 0:
                continue
            x, y = bez(P, q)
            s = 1 + 1.3 * math.sin(math.pi * q) if c.clip == "intro" else 1.0
            fl = (T - self.INTRO) * 4 / 3 * 2 if c.clip == "intro" else ph * 8          # 3秒で 8 段（2 羽ばたき）
            n = seq[int(math.floor(fl + 0.5 + 2 * j)) % 4]
            art = self.crane[n]
            x += 10 * math.sin(2 * math.pi * (ph + 0.3 * j)) * q
            y += 12 * math.sin(2 * math.pi * (2 * ph + 0.2 * j)) * q - up
            out.append((0, art, x, y, art.h * h * s, dict(anchor=CRANE_BODY[n], sx=-1.0 if flip else 1.0, rot=(-14 if not flip else 14) * (1 - q), rim=0.35)))
        return out or None

    def hawks(self, c):
        """鷹。朝日の中から、右の手前へ大きく舞い降りて（真ん中の水引には重ねない）、右の空に残る"""
        T, ph = c.T, c.ph if c.clip != "outro" else 0.0
        up, out = 340 * ease_in(ramp(c.u, 0.1, 0.8)), []
        q = ramp(T, 4.35, 5.25) if c.clip == "intro" else 1.0
        if q > 0:
            x, y = bez(((SUN[0], SUN[1]), (470, 620), (590, 1120), (612, 392)), ease(q))
            s = 0.2 + 0.8 * ease(q) + 1.5 * math.sin(math.pi * ease(q)) if c.clip == "intro" else 1.0
            fl = (T - self.INTRO) * 2 if c.clip == "intro" else ph * 6
            n = int(math.floor(fl + 0.5)) % 2
            art = self.hawk[n]
            out.append((0, art, x + 8 * math.sin(2 * math.pi * (ph + 0.6)), y + 9 * math.sin(2 * math.pi * (ph * 2 + 0.1)) - up, art.h * 0.34 * s,
                        dict(anchor=HAWK_BODY[n], rot=-10 * math.sin(2 * math.pi * q), rim=0.35)))
        return out or None

    # ---------------- 1コマ
    def draw(self, c):
        Ti, T, u = c.Ti, c.T, c.u
        intro = c.clip == "intro"
        out_k = 1 - ease(ramp(u, 0.25, 0.95))
        back, front, heroc, cloudc, fanc = Canvas(), Canvas(), Canvas(), Canvas(), Canvas()
        sp_b, sp_f = Splat(), Splat()
        dawn = ease(ramp(Ti, *DAWN))
        sk = ease(ramp(Ti, 0.0, 0.5)) * out_k
        zoom = 1.10 - 0.10 * ease(ramp(Ti, OPEN[0], 3.0))
        kw = dict(zoom=zoom, px=360, py=HZ)

        # ---- 空（夜明け前 → 朝）
        g0, g1 = np.float32([0.34, 0.38, 0.62]), np.float32([1.0, 1.0, 1.0])
        grade = g0 + (g1 - g0) * dawn
        self.plate.draw(back, sk, grade=grade, **kw)
        self.sky.draw(c, self.kit, back, sp_b, 0.8 * sk * (1 - 0.65 * dawn))

        # ---- 朝日（ふちのやわらかい丸い光とにじみ。放射状の筋は描かない）
        self.sun(c, back, dawn, sk)

        # ---- 富士と、その前の雲海（背景の1枚の地平線から下を、もう一度手前に重ねる）
        fk = ease(ramp(Ti, 0.9, 1.2)) * out_k
        wd = FUJI[1] * zoom
        sprite(back, self.fuji, 360 + (FUJI[0] - 360) * zoom, HZ + 46, wd * self.fuji.h / self.fuji.w, anchor=(0.5, 1.0), k=fk,
               grade=np.float32([0.40, 0.42, 0.66]) + (np.float32([1.05, 1.0, 1.0]) - np.float32([0.40, 0.42, 0.66])) * dawn,
               rim=0.9 * dawn, light_dir=(-0.8, -0.3))
        self.plate.draw(back, self.sea * sk, grade=grade, **kw)
        self.sea_glints(c, back, dawn * out_k)

        # ---- 松と梅の枝
        self.branches(c, back, out_k)
        # ---- 降る金箔と花びら
        self.fall.draw(c, back, ease(ramp(Ti, 0.2, 0.9)) * out_k)

        # ---- 金の雲（奥の5つは鳥の後ろ・手前の4つは鳥の前）
        ck = ease(ramp(Ti, 0.0, 0.25)) * (1 - ease(ramp(u, 0.55, 1.0)))
        jh.moving(self, c, [back], lambda q: self.cloud_items(q)[:5], k=ck, px=6, nmax=20)
        a0 = T - FAN[0] if intro else -1
        if 0 <= a0 < 1.6:
            star_burst(self.kit, back, sp_b, 360, BIG[1] + 60, a0, 1.0, 7210, n=40, reach=520, rays=0)
            self.boom.draw(back, 360, BIG[1] + 160, a0)
        birdk = 1 - ease(ramp(u, 0.5, 0.8))
        crane_cv = Canvas() if (intro and T < 5.0) else back
        jh.moving(self, c, [back], self.hawks, k=birdk, shutter=1.0, nmax=20)
        jh.moving(self, c, [crane_cv], self.cranes, k=birdk, shutter=0.8, nmax=16)
        jh.moving(self, c, [back], lambda q: self.cloud_items(q)[5:], k=ck, px=6, nmax=24)
        if intro and T < OPEN[1]:
            # 閉じた雲のすき間からもれる光
            m = env(T, 0.5, 1.1, 1.2, 1.7)
            glow(back, 360, 620, 260, GOLD * 0.9 + WHITE * 0.4, 0.55 * m)
            fxv.stamp(back.L, self.kit.flare, 360, 620, 0.55 * math.exp(-((T - 1.18) / 0.14) ** 2))

        # ---- 大扇・あやと・足もとの雲
        hk = 1 - ease(ramp(u, 0.4, 0.75))
        self.put_ogi(c, fanc, hk)
        jh.moving(self, c, [heroc, cloudc], self.hero_items, k=hk, shutter=3.0, px=6)
        sp_b.into(back)
        jh.reveal_ring(back, front, self.kit, T if intro else -9, self.REVEAL)
        out_b = back.finish(bloom=0.8, edge=self.edge)
        if fanc.A.any():
            out_b = over_rgba(fanc.finish(bloom=0.5, edge=self.hero_edge), out_b)
        out_b = over_rgba(self.finish_hero(heroc, bloom=0.4), out_b)
        out_b = over_rgba(cloudc.finish(bloom=0.0, edge=self.hero_edge), out_b)
        if crane_cv is not back and crane_cv.A.any():
            out_b = over_rgba(crane_cv.finish(bloom=0.0, edge=self.edge), out_b)
        if intro and T >= KNOT[0]:
            kc = Canvas()
            self.put_knot(c, kc)
            out_b = over_rgba(kc.finish(bloom=0.6, edge=self.edge), out_b)

        # ---- front（光と粒だけ）
        self.motes.draw(c, self.kit, front, sp_f, ease(ramp(Ti, 0.6, 1.4)) * out_k, tint=CORAL)
        sp_f.into(front)
        return out_b, self.finish_front(front, bloom=0.7)

    # ---------------- 部品
    def put_knot(self, c, cv):
        """紅白と金の水引: ぽんと結ばれ、キャラ絵が出る瞬間にほどけて金の粉になる"""
        T, R0 = c.T, self.REVEAL
        q = lerp(0.84, 1.0, back_out(ramp(T, *KNOT), 1.7))
        out = ramp(T, R0 - 0.02, R0 + 0.16)
        k = 1 - ease(out)
        if k <= 0.01 or q <= 0.01:
            return
        h = 640 * self.knot.h / self.knot.w
        glow(cv, 360, 740, 230, GOLD * 0.8 + WHITE * 0.2, 0.35 * k * min(1.0, q))
        dst = sprite(cv, self.knot, 360, 760, h, anchor=(0.5, 0.42), sx=q * (1 + 0.06 * out), sy=q * (1 + 0.06 * out),
                     k=k * ease(ramp(T, KNOT[0], KNOT[0] + 0.10)), rim=0.4)
        if dst is not None:
            if not hasattr(self, "_km"):
                self._km = fs.gold_mask(self.knot.levels[0])
            em = fs.sweep(self._km, ramp(T, 4.92, 5.28), -0.4, 1.5, width=0.12)[..., None] * (GOLD * 0.5 + WHITE * 0.7) * k
            n = self._km.shape
            rr = fs.warp_into(em.astype(np.float32), np.float32([[0, 0], [n[1], 0], [n[1], n[0]], [0, n[0]]]), dst)
            if rr is not None:
                cv.emit(rr[0][..., :3], rr[1], rr[2])
        burst(cv, self.kit, 360, 740, (T - KNOT[0] - 0.12) / 0.55, 7230, n=12, spread=330, cols=("gold", "white", "pink"))

    def sun(self, c, cv, dawn, k):
        if dawn <= 0.003 or k <= 0.003:
            return
        x, y1, r = SUN
        y = lerp(HZ + 95, y1, ease(ramp(c.Ti, DAWN[0] - 0.1, DAWN[1] + 0.15)))
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        d = np.hypot(xx - x, yy - y)
        br = 1 + 0.07 * c.osc(1)
        disc = 1 / (1 + np.exp(np.clip((d - r) / 5.0, -30, 30)))
        core = np.exp(-(d / (r * 0.95)) ** 2)
        a = (disc * 0.96 * k * min(1.0, dawn * 2)).astype(np.float32)
        col = np.float32([1.0, 0.60, 0.30]) * (1 - core[..., None]) + np.float32([1.0, 0.90, 0.62]) * core[..., None]
        cv.over((a[..., None] * col).astype(np.float32), a)
        halo = (np.exp(-(d / (r * 2.0)) ** 2) * 0.24 + np.exp(-(d / (r * 4.6)) ** 2) * 0.10)[..., None]
        cv.emit((halo * (GOLD * 0.62 + CORAL * 0.42) * dawn * k * br * 0.8).astype(np.float32))

    def sea_glints(self, c, cv, k):
        """雲海の頭の、金のきらめき"""
        if k <= 0.01:
            return
        g, a = self.glint, self.glint.age(c)
        for j in range(g.n):
            y = HZ + 40 + g.r[j, 0] ** 0.8 * 560
            x = 20 + g.r[j, 1] * 680
            fxv.stamp(cv.L, self.kit.star["gold" if j % 3 else "white"], x, y, 0.85 * math.sin(math.pi * a[j]) ** 4 * k)

    def branches(self, c, cv, out_k):
        T, intro = c.T, c.clip == "intro"
        for art, x, y, wd, t0, side in ((self.pine, -26, 905, 330, 4.55, -1), (self.plum, 746, 930, 330, 4.70, 1)):
            q = back_out(ramp(T, t0, t0 + 0.42), 1.1) if intro else 1.0
            if q <= 0.01:
                continue
            sw = 1.6 * math.sin(2 * math.pi * (c.ph + (0.25 if side > 0 else 0)))
            sprite(cv, art, x + side * 260 * (1 - q), y, wd * art.h / art.w, anchor=(0.0 if side < 0 else 1.0, 0.5), rot=sw + side * 14 * (1 - q),
                   k=out_k, rim=0.35)
            if intro:
                for i in range(4):
                    burst(cv, self.kit, x - side * (70 + 62 * i), y - 40 + 30 * (i % 2), (T - t0 - 0.2 - 0.07 * i) / 0.5, 7300 + i, n=10, spread=60,
                          cols=("gold", "white", "pink"))


def ease_arr(v):
    v = np.clip(v, 0, 1)
    return v * v * (3 - 2 * v)


def bez(P, s):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = P
    m = 1 - s
    return (m ** 3 * x0 + 3 * m * m * s * x1 + 3 * m * s * s * x2 + s ** 3 * x3,
            m ** 3 * y0 + 3 * m * m * s * y1 + 3 * m * s * s * y2 + s ** 3 * y3)
