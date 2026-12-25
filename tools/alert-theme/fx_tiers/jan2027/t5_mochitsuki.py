"""段5（2,000〜4,999円・橙）: 元日の里で、あやとの餅つき。「ぺったん」で餅がびよーんとのび、次のひとつきで金の「福」が
弾け、その福の中から投げた人が出てくる（#1936）。

流れ（秒は登場の動画の時刻）:
- 前兆 0〜0.6: 金色の朝の里が降りてきて、かまどの湯気が立つ。大きな臼が上からドスンと落ちる（0.42）
- 呼び出し 0.5〜0.8: 臼の後ろから、杵を振りかぶったあやとがひょいと跳び出す
- 1つ目 1.00: ぺったん。金の輪が広がり、顔の付いた丸餅が跳ねる
- のび 1.24〜1.80: 「よいしょ」と杵をかついで跳ぶと、杵に付いた餅がびよーんとのびる
- 山場 1.95: 2つ目のぺったんで餅が弾け、金の「福」が臼から大きく飛び出す。丸餅と梅の花と金の粉が箱いっぱいに散る
- 2.50〜2.84: あやとと臼が上の帯へ退き、「福」が真ん中で輝く
- キャラ絵が出たら（3.0）: 「福」が金の輪になって弾け、その中からキャラ絵が出る
- 滞在（3秒の輪）: 里の景色は全面のまま。あやとは上の帯で 1秒に1回ついて、つくたびに金の粉と丸餅が飛ぶ。
  下の隅で鏡餅と丸餅が弾み、湯気が立ち、梅の花びらが少し降る
- 締め 1.2秒: あやとが最後のひとつきで湯気の中へ消え、景色が溶ける

2026-12-22 作り直し（オーナー「10月に比べてかわいさがなくなった」）: 臼の横に、餅を返すピポを足した。杵が落ちるたびに、
ひゃっと手を引っ込めて弾む。里の背景は淡くぼかし、主役の後ろに光の丸を1つ。金の粒・花びら・飛ぶ餅は半分以下。

2026-12-24 明滅を下げた（本物の配信画面の録画で 40%。線は 25%）: 数えられていたのはキャラ絵の後ろの光ではなく、白いふちと細かい柄の
ピポとあやとが、1秒のあいだに何度も向きを変えて動くこと（跳ぶ・かがむ・引っ込む・福のあとの小刻みな跳ね）。動きの向きを変える
回数と幅を減らし、速い所は長くぶらす。福の光（里が沈む・字のつや）は 0.36秒かけてゆっくり。
"""
import math
import os
import sys

import numpy as np

ME = os.path.dirname(os.path.abspath(__file__))  # fx_stage も HERE を持つので、別の名前に
sys.path.insert(0, os.path.join(ME, "..", ".."))
sys.path.insert(0, ME)
from fx_stage import *  # noqa: E402,F401,F403
import fx_stage as fs  # noqa: E402
import jan_high as jh  # noqa: E402
from jan_high import RED, burst, hop  # noqa: E402
from xmas_t345 import star_burst  # noqa: E402

GROUND = 1012.0
FW_BIG, FW_BAND = 184.0, 96.0
FACE_BIG, FACE_BAND = (360.0, 412.0), (360.0, 113.0)
USU_BIG, USU_BAND = (440.0, GROUND + 6), (292.0, 436.0)  # 臼の幅・下の端の y
MOCHI = 0.17                                              # 臼の絵の中の、餅をつく所の高さ
CLIP = 230.0
HITS = (1.00, 1.95)                                       # つく絵の切り替えを増やさない（1秒に何度も替えると明滅に数えられる）
STAY_HITS = (0.45, 1.45, 2.45)                            # 滞在の輪の中でつく秒（1秒おき）
KINE_YOI = (0.127, 0.31)                                  # よいしょの絵の中の、杵の頭
DOWN = 0.24                                               # ついてから、杵が下にある秒
NOBI = (1.34, 1.80)                                       # 餅がのびている秒
RETREAT = (2.50, 2.84)
PIPO_BIG, PIPO_BAND = (592.0, GROUND + 26, 322.0), (560.0, 274.0, 190.0)   # 餅を返すピポの足もとの x, y と高さ（寄り・上の帯）
PIPO_IN = (0.52, 0.80)
FUKU = (1.97, 2.29)


class Scene(Stage):
    TIER = 5
    INTRO, STAY, OUTRO, REVEAL = 3.6, 3.0, 1.2, 3.0
    VARIANTS = ("full",)
    FRONT = {"full": True}

    def setup(self):
        a = lambda n: jh.art(5, n)  # noqa: E731
        self.plate = jh.Plate(os.path.join(jh.ART_ROOT, "t5", "plate.webp"), soft=(0.62, (1.0, 0.95, 0.86), 0.42, 5.0))
        self.poses = jh.Poses(5)
        self.usu, self.nobi, self.fuku, self.kagami = a("usu"), a("nobi"), a("fuku"), a("kagami")
        self.pipo = jh.sticker(a("pipo"), 9)
        self.maru = [a("mochi0"), a("mochi1"), a("mochi2")]
        t4 = lambda n: jh.art(4, n)  # noqa: E731
        self.ume, self.petal = [t4("ume_red"), t4("ume_white")], t4("petal")
        self.kine = a("kine")                              # ぺったんの絵の、杵だけ（臼の餅の手前に重ねる）
        self.fuku_gold = fs.gold_mask(self.fuku.levels[0])
        self.fall = jh.Falls([self.petal, self.ume[0], self.petal, self.petal, self.ume[1]], 10, 5201, size=(18, 36))
        self.leaf = jh.Falls([Art(jh.gold_leaf(s)) for s in (1, 2, 3)], 10, 5210, size=(12, 26), cycles=(1, 2), sway=60, spin=3)
        self.boom = jh.Shower([self.maru[0], self.ume[0], self.maru[1], self.petal, self.maru[2], self.ume[1], self.petal], 8, 5202,
                              vx=(-820, 820), vy=(-1350, -250), g=1500, size=(40, 104), life=1.15)
        # あやとの手前に飛ぶぶん（左右へ大きく。顔の上は通らない）
        self.boom_f = [jh.Shower([self.maru[0], self.ume[0], self.petal, self.maru[1]], 3, 5208 + i, vx=v, vy=(-900, 100), g=1300, size=(56, 124), life=1.1)
                       for i, v in enumerate(((-980, -420), (420, 980)))]
        self.pop1 = jh.Shower([self.maru[0], self.maru[1], self.maru[2]], 3, 5203, vx=(-430, 430), vy=(-900, -600), g=2100, size=(56, 78), life=0.85)
        self.pop_s = jh.Shower([self.maru[2], self.petal, self.maru[0], self.ume[0]], 4, 5204, vx=(-560, 560), vy=(-460, -200), g=820, size=(30, 50), life=1.3)
        self.mist = fs.Mist(5205)
        self.motes = jh.Motes(5206)
        self.spark = np.random.default_rng(5207).random((10, 4))

    # ---------------- 拍
    def hits(self, c):
        """いままでのぺったんからの秒 [(経過, 何番目)]（いちばん近いものから）"""
        if c.clip == "intro":
            return sorted((c.T - t, j) for j, t in enumerate(HITS) if c.T >= t)
        s = c.T - self.INTRO
        out = [(s - t - n * self.STAY, 10 + j) for j, t in enumerate(STAY_HITS) for n in (-1, 0)]
        return sorted(h for h in out if h[0] >= 0)

    def next_hit(self, c):
        if c.clip == "intro":
            nx = [t - c.T for t in HITS if t > c.T]
            return min(nx) if nx else STAY_HITS[0] + self.INTRO - c.T
        s = c.T - self.INTRO
        return min(t + n * self.STAY - s for t in STAY_HITS for n in (0, 1) if t + n * self.STAY > s)

    def thump(self, c):
        """ついた瞬間のつぶれ（1 → 0）"""
        h = self.hits(c)
        return jh.thud(h[0][0], 0.0, 1.0, 0.05) if h else 0.0   # 0 から沈んで戻る（いきなり 1 から始めると、ついたコマで二重に見える）

    # ---------------- 臼とあやと
    def place(self, c):
        r = ease(ramp(c.T, *RETREAT)) if c.clip == "intro" else 1.0
        w = lerp(USU_BIG[0], USU_BAND[0], r)
        y = lerp(USU_BIG[1], USU_BAND[1], r)
        if c.clip == "intro":
            y -= 1200 * (1 - ramp(c.T, 0.14, 0.42)) ** 2 if c.T < 0.42 else 0.0
        return r, w, y

    def usu_items(self, c):
        """臼（あやとの手前）と、餅にめりこむ杵"""
        if c.clip == "intro" and c.T < 0.14:
            return None
        r, w, y = self.place(c)
        sq = self.thump(c) * 0.06
        if c.clip == "intro":
            sq += 0.12 * jh.thud(c.T, 0.42, 1.0, 0.05)
        h = w * self.usu.h / self.usu.w
        out = [(0, self.usu, 360, y, h, dict(anchor=(0.5, 1.0), sx=1 + 0.7 * sq, sy=1 - sq, rim=0.3))]
        ho = self.hero_items(c)
        if ho and self.pose_at(c) == "pettan":
            _, art, x, hy, hh, kw = ho[0]
            out.append((0, self.kine, x, hy, hh, dict(anchor=kw["anchor"], rot=kw["rot"], rim=0.3, clip_below=y - h * (1 - MOCHI) + 0.05 * h)))
        return out

    def pose_at(self, c):
        T = jh.pose_T(c)                                  # 絵はコマごとに1枚（ぶれは位置と傾きだけ）
        if T != c.T:
            q = Ctx(c.clip, c.i, self.INTRO, self.STAY, self.OUTRO, self.variant)
            q.T = T
            return self.pose_at(q)
        h = self.hits(c)
        age, wait = (h[0][0] if h else 9), self.next_hit(c)
        if age < DOWN or wait < 0.035:
            return "pettan"
        if c.clip == "intro" and HITS[1] <= T < RETREAT[0] + 0.17:   # 福が出ているあいだは、ついた姿のまま（絵を替えない）
            return "pettan"
        if c.clip == "intro" and T < HITS[1]:
            return "yoi" if T >= HITS[0] + DOWN else "furi"
        return "yoi"

    def hero_items(self, c):
        T, u = c.T, c.u
        if c.clip == "intro" and T < 0.30:
            return None
        r, w, _ = self.place(c)
        h = self.hits(c)
        age = h[0][0] if h else 9
        wait = self.next_hit(c)
        name = self.pose_at(c)
        down = name == "pettan"
        fw = lerp(FW_BIG, FW_BAND, r)
        art, hh, face = self.poses.at(name, fw)
        x, y = lerp(FACE_BIG[0], FACE_BAND[0], r), lerp(FACE_BIG[1], FACE_BAND[1], r)
        z = fw / FW_BIG
        if c.clip == "intro" and T < 0.9:
            y += 330 * (1 - ease_out(ramp(T, 0.50, 0.72)))
        lift = 26 * z * ease(ramp(age, DOWN, DOWN + 0.35)) * (not down) - 14 * z * jh.thud(age, 0.0, 1.0, 0.06) * down
        if c.clip == "intro" and HITS[0] <= T < HITS[1]:  # よいしょ、と伸び上がって餅をのばす
            lift += 80 * ease(ramp(T, HITS[0] + DOWN, HITS[0] + DOWN + 0.12)) * (1 - ease(ramp(T, NOBI[1], HITS[1] - 0.05))) * z
        rot = (2.5 * math.sin(2 * math.pi * (T - self.INTRO) / self.STAY)) * r - 3 * ease(1 - min(1.0, wait / 0.16)) * (not down)
        y -= lift
        if c.clip == "outro":
            y += 220 * ease_in(ramp(u, 0.3, 0.6))
        clip, kin = lerp(2000, CLIP, ease(ramp(r, 0.5, 1.0))), 1.0
        if c.clip == "intro" and T < 0.9:                 # 臼の後ろに隠れている足が、臼の下から見えないように
            clip, kin = GROUND - 30, ease(ramp(T, 0.48, 0.62))
        return [(0, art, x, y, hh, dict(anchor=face, rot=rot, rim=0.5, light_dir=(0.3, -1.0), k=kin, clip_below=clip))]

    # ---------------- 餅を返すピポ（臼の横）
    def pipo_items(self, c):
        """つくあいだに臼へ手をのばして餅を返し、杵が落ちるたびに、ひゃっと後ろへ弾む"""
        T, u = c.T, c.u
        if c.clip == "intro" and T < PIPO_IN[0] - 0.12:
            return None
        r, _, _ = self.place(c)
        h = self.hits(c)
        age, wait = (h[0][0] if h else 9), self.next_hit(c)
        x, y, hh = (lerp(PIPO_BIG[i], PIPO_BAND[i], r) for i in range(3))
        z = hh / PIPO_BIG[2]
        p = clamp01(age / 0.34)
        jump = 0 if c.clip == "intro" and T >= HITS[1] and r < 1 else 32       # 福が出たあとは、跳んで下りる道だけ
        up, back = hop(p, jump), 18 * math.exp(-((p - 0.45) / 0.35) ** 2) * (age < 0.6)
        land = math.exp(-((age - 0.36) / 0.05) ** 2)
        # 臼へかがみこむ（杵が上がっているあいだ。つく直前に引っ込める）
        lean = ease(ramp(age, 0.40, 0.55)) * ease(ramp(wait, 0.03, 0.16)) if h or wait < 9 else 0.0
        if c.clip == "intro":
            if not h:
                lean = 0.5 * ease(ramp(T, 0.80, 0.90)) * ease(ramp(wait, 0.03, 0.12))
            x += 330 * (1 - ease_out(ramp(T, *PIPO_IN)))
            up += hop(ramp(T, *PIPO_IN), 28)
            if T >= HITS[1]:                              # 福が飛び出したら、福の右下の手前へ跳んでよろこぶ
                q = ease(ramp(T, HITS[1], HITS[1] + 0.40)) * (1 - r)
                x, y = x + 22 * q, y + 104 * q
                lean *= r                                 # もう臼へはかがまない
        if c.clip == "outro":
            y += 220 * ease_in(ramp(u, 0.3, 0.6))
        bob = math.sin(2 * math.pi * 3 * age) * lean * r
        return [(0, self.pipo, x + back - 14 * lean, y - up, hh,
                 dict(rot=8 * math.exp(-((p - 0.4) / 0.3) ** 2) * (age < 0.6) - (lerp(6, 11, r) + 2 * bob) * lean, sx=1 + 0.08 * land - 0.03 * p * (1 - p), sy=1 - 0.10 * land + 0.05 * p * (1 - p), rim=0.4))]

    # ---------------- 1コマ
    def draw(self, c):
        Ti, T, u = c.Ti, c.T, c.u
        intro = c.clip == "intro"
        out_k = 1 - ease(ramp(u, 0.3, 0.95))
        back, front, heroc, lipc = Canvas(), Canvas(), Canvas(), Canvas()
        sp_b, sp_f = Splat(), Splat()
        yy = np.arange(H, dtype=np.float32)[:, None]
        sk = ease(ramp(Ti, 0.0, 0.4)) * out_k
        drop = np.clip((Ti * 2800 - yy) / 500, 0, 1)
        r, uw, uy = self.place(c)
        zoom = 1.14 - 0.14 * ease(ramp(Ti, RETREAT[0], RETREAT[1])) if intro else 1.0
        shake = 0.0
        if intro:
            shake = jh.thud(T, 0.42, 9) + jh.thud(T, HITS[0], 6) + jh.thud(T, HITS[1], 13)
        kw = dict(zoom=zoom, px=360, py=640, dy=shake)
        warm = ease(ramp(Ti, 0.1, 0.8))
        # 3つ目で里をすっと沈めて、金の福を光らせる（キャラ絵が出るときに戻る）
        dim = ease(ramp(T, HITS[1], HITS[1] + 0.36)) * (1 - ease(ramp(T, 2.86, 3.12))) if intro else 0.0
        self.plate.draw(back, drop * sk, grade=np.float32([1.0, 1.0, 1.0]) * (0.82 + 0.18 * warm) * (1 - 0.14 * dim), blur=2.0 * dim, **kw)
        glow(back, 590, 150, 300, GOLD * 0.55 + WHITE * 0.15, (0.18 + 0.05 * c.osc(1)) * sk * warm)       # 朝の光
        glow(back, 64, 700, 70, AMBER, (0.24 + 0.12 * c.osc(5) + 0.06 * c.osc(8, 0.3)) * sk * (1 - dim))   # かまどの火
        self.plate.lights(back, lambda y_, x_: 0.55 + 0.45 * np.sin(6.283 * (c.ph * 3 + x_ * 8 + y_ * 7)) ** 2, 0.18 * sk * warm, **kw)
        # 光の丸（主役の後ろに1つ。あやとが跳び出すのと一緒にふくらみ、退くと消える）
        dk = ramp(T, 0.46, 0.56) * (1 - ease(ramp(T, RETREAT[0], RETREAT[0] + 0.2))) if intro else 0.0
        jh.disc(back, 360, 600, 322 * back_out(ramp(T, 0.46, 0.76), 1.2), dk)
        # かまどの湯気（左から）と、里の朝もや
        for y0, y1, amt, laps in ((520, 980, 0.30, 1), (820, 1230, 0.24, -1)):
            m = self.mist.layer(c, y0, y1, amt * sk, (1.0, 0.95, 0.88), laps=laps)
            if m is not None:
                back.over(*m)
        self.fall.draw(c, back, ease(ramp(Ti, 0.5, 1.2)) * out_k)
        self.leaf.draw(c, back, ease(ramp(Ti, HITS[1], HITS[1] + 0.4)) * out_k)          # 福が出たあとは、金箔も舞い続ける

        # ---- 鏡餅と丸餅（下の隅。キャラ絵の後ろ）
        self.corners(c, back, out_k)

        # ---- 臼の影と、落ちた輪
        uk = 1 - ease(ramp(u, 0.45, 0.8))
        if intro:
            contact_shadow(back, 360, GROUND + 8, 300, 0.45 * ramp(T, 0.3, 0.42) * (1 - ease(ramp(T, *RETREAT))))
            jh.beat_ring(back, 360, GROUND, T - 0.42, k=0.8)
        # ---- ぺったん: 金の輪と粉
        rimy = uy - uw * self.usu.h / self.usu.w * (1 - MOCHI)
        z = uw / USU_BIG[0]
        for age, j in self.hits(c):
            big = {0: 0.85, 1: 1.5}.get(j, 0.8)
            jh.beat_ring(back, 360, rimy, age, k=0.9 * big * uk, r0=40 * z, r1=560 * z * big, dur=0.6, squash=0.36, width=(6 * z + 1, 22 * z + 2))
            burst(back, self.kit, 360, rimy, age / 0.6, 5300 + j, n=8, spread=190 * z * big, cols=("gold", "white"), k=uk)
            if j == 0:
                self.pop1.draw(back, 360, rimy, age, k=1.0)
            elif j >= 10:
                self.pop_s.draw(back, 360, rimy, age, k=uk, scale=1.0)
        # ---- 3つ目: 金の福
        a3 = T - HITS[1] if intro else -1
        if 0 <= a3 < 1.4:
            glow(back, 360, 760, 420, GOLD * 0.8 + AMBER * 0.25, 0.55 * dim)
            self.boom.draw(back, 360, 700, a3, k=1 - ease(ramp(T, 2.95, 3.16)))
        sh = 1.6
        if intro:                                         # 落ちてくる・伸び上がる・つきに下りる・退くところは長くぶらす
            fast = T < 0.74 or HITS[0] + DOWN <= T < HITS[0] + DOWN + 0.13 or NOBI[1] <= T < HITS[1] - 0.04
            sh = 4.0 if fast else 3.0 if T > RETREAT[0] else 1.6
        sh_h = 7.0 if intro and T < 0.74 else sh          # 臼の後ろから跳び出すあやと
        sh_p = (1.8 if T > 0.95 else 3.0) if intro else 0.8
        jh.moving(self, c, [heroc], self.hero_items, k=1 - ease(ramp(u, 0.45, 0.62)), shutter=sh_h, px=5)
        jh.moving(self, c, [lipc], self.usu_items, k=uk, shutter=sh, px=5)
        self.stretch(c, lipc, rimy)
        near = intro and HITS[1] <= T < RETREAT[1]        # 福より手前に居るあいだは、福のあとに描く
        if not near:
            jh.moving(self, c, [lipc], self.pipo_items, k=uk, shutter=sh_p, px=2)
        # 上の帯の臼の下は、湯気に溶ける
        self.steam_bank(c, lipc, r * uk)
        fx = Canvas()
        if intro:
            if 0 <= a3:
                bk = 1 - ease(ramp(T, 2.95, 3.16))
                sp_x = Splat()
                star_burst(self.kit, fx, sp_x, 360, 780, a3 - 0.02, 0.65, 5210, n=11, reach=600, rays=0)
                sp_x.into(fx)
                for b_ in self.boom_f:
                    b_.draw(fx, 360, 800, a3, k=bk)
            self.put_fuku(c, fx)
            if near:
                jh.moving(self, c, [fx], self.pipo_items, k=uk, shutter=sh_p, px=2)

        sp_b.into(back)
        jh.reveal_ring(back, front, self.kit, T if intro else -9, self.REVEAL)
        out_b = back.finish(bloom=0.8, edge=self.edge)
        out_b = over_rgba(self.finish_hero(heroc, bloom=0.4), out_b)
        out_b = over_rgba(lipc.finish(bloom=0.1, edge=self.hero_edge), out_b)
        if fx.A.any() or fx.L.any():
            out_b = over_rgba(fx.finish(bloom=0.8, edge=self.edge), out_b)

        self.motes.draw(c, self.kit, front, sp_f, ease(ramp(Ti, 0.8, 1.6)) * out_k, tint=RED)
        sp_f.into(front)
        return out_b, self.finish_front(front, bloom=0.7)

    # ---------------- 部品
    def stretch(self, c, cv, rimy):
        """2つ目のあと、杵に付いた餅がびよーんとのびて、3つ目でばちんと戻る"""
        T = c.T
        if c.clip != "intro" or not (HITS[0] + DOWN <= T < HITS[1] - 0.04):
            return
        ho = self.hero_items(c)
        if not ho:
            return
        _, art, x, y, hh, kw = ho[0]
        # 杵の頭（よいしょの絵の中の割合）が、いま画面のどこにあるか
        u, v = KINE_YOI
        px, py = x + (u - kw["anchor"][0]) * hh * art.w / art.h, y + (v - kw["anchor"][1]) * hh
        bx, by = 352.0, rimy + 26
        q = ease(ramp(T, HITS[0] + DOWN, HITS[0] + DOWN + 0.05))
        ln = math.hypot(px - bx, py - by) * lerp(0.35, 1.0, q)
        wob = 3 * math.sin((T - HITS[0]) * 20) * (1 - ramp(T, HITS[0] + DOWN, NOBI[1]))
        sprite(cv, self.nobi, bx, by, ln * 1.06, anchor=(0.5, 0.97), rot=math.degrees(math.atan2(px - bx, by - py)) + wob,
               sx=(330 * self.nobi.h / self.nobi.w / 2.0) / max(ln, 1) * 0.9, rim=0.25)

    def put_fuku(self, c, cv):
        """金の福: 臼から飛び出して真ん中で輝き、キャラ絵が出る瞬間に金の粉になる"""
        T = c.T
        if T < FUKU[0]:
            return
        q = back_out(ramp(T, *FUKU), 1.1)
        k = 1 - ease(ramp(T, self.REVEAL - 0.02, self.REVEAL + 0.14))
        if k <= 0.01:
            return
        out = ramp(T, self.REVEAL - 0.02, self.REVEAL + 0.14)
        h = 440 * q * (1 + 0.35 * out)
        y = lerp(880, 800, ease_out(ramp(T, *FUKU))) 
        glow(cv, 360, y, 270, GOLD * 0.9 + WHITE * 0.3, 0.55 * k * min(1.0, q))
        dst = sprite(cv, self.fuku, 360, y, h, anchor=(0.5, 0.5), rot=-6 * (1 - ramp(T, *FUKU)), k=k, rim=0.6)
        if dst is not None:
            s = ramp(T, 2.34, 2.90)
            em = fs.sweep(self.fuku_gold, s, -0.4, 1.5, width=0.20)[..., None] * (GOLD * 0.5 + WHITE * 0.7) * 0.55 * k
            n = self.fuku_gold.shape
            rr = fs.warp_into(em.astype(np.float32), np.float32([[0, 0], [n[1], 0], [n[1], n[0]], [0, n[0]]]), dst)
            if rr is not None:
                cv.emit(rr[0][..., :3], rr[1], rr[2])
        for j, (a, b, d, e) in enumerate(self.spark):
            tw = max(0.0, math.sin(6.283 * ((T - 2.0) * (1.0 + a) + b))) ** 3
            fxv.stamp(cv.L, self.kit.star["gold" if j % 3 else "white"], 360 + (d - 0.5) * 620, y + (e - 0.5) * 560, 0.9 * tw * k * min(1.0, q))

    def steam_bank(self, c, cv, k):
        """上の帯の臼の足もとの、つきたての餅の湯気（やわらかい白いもこもこ。滞在の輪でゆっくり流れる）"""
        if k <= 0.01:
            return
        yy, xx = np.mgrid[300:560, 0:W].astype(np.float32)
        a = np.zeros(yy.shape, np.float32)
        for j in range(9):
            x = 360 + (j - 4) * 52 + 12 * math.sin(2 * math.pi * (c.ph + j * 0.29))
            y = 432 + 22 * math.cos(j * 2.1) + 8 * math.sin(2 * math.pi * (c.ph + j * 0.41))
            rr = 58 + 16 * math.sin(j * 1.7)
            a = np.maximum(a, np.exp(-(((xx - x) / (rr * 1.25)) ** 2 + ((yy - y) / rr) ** 2) * 1.1))
        a = (np.clip(a * 1.25, 0, 1) * 0.92 * k).astype(np.float32)
        sh = np.clip((yy - 380) / 130, 0, 1)[..., None]
        col = np.float32([1.0, 0.985, 0.95]) * (1 - sh) + np.float32([0.97, 0.88, 0.80]) * sh
        cv.over((a[..., None] * col).astype(np.float32), a, 0, 300)

    def corners(self, c, cv, k):
        T, intro = c.T, c.clip == "intro"
        q = back_out(ramp(T, 2.56, 2.90), 1.4) if intro else 1.0
        if q > 0.02:
            sq = 0.04 * self.thump(c)
            sprite(cv, self.kagami, 118, 1190, 250, anchor=(0.5, 1.0), sx=q * (1 + sq), sy=q * (1 - sq), k=k, rim=0.3)
        for j, (x, y, h, ph) in enumerate(((548, 1180, 92, 0.0), (636, 1188, 112, 0.33))):
            q = back_out(ramp(T, 2.60 + 0.07 * j, 2.92 + 0.05 * j), 1.6) if intro else 1.0
            if q <= 0.02:
                continue
            p = (c.ph * 4 + ph) % 1.0 if not intro else ((T - self.INTRO) / self.STAY * 4 + ph) % 1.0
            up, land = hop(p, 34), math.exp(-(min(p, 1 - p) / 0.10) ** 2)
            contact_shadow(cv, x, y, 60, 0.3 * q * k)
            sprite(cv, self.maru[j], x, y - up, h, anchor=(0.5, 1.0), sx=q * (1 + 0.12 * land), sy=q * (1 - 0.14 * land), k=k, rim=0.3)
