/**
 * 島の応援の配信エフェクト10個の描きかた（決定の記録 0036・0038。#1481 の試作 #1501 から移した）。
 * **どれを出すかはここでは決めない。** 表（id・名前・段）と「その額で選べるもの」は `site/content/tip.ts` の
 * `TIP_EFFECTS`・`choosableEffects`・`defaultEffect`、通知からどれを出すかは `pick.ts`。ここは id ごとの描きかただけ。
 *
 * どれも2枚の板に描く（`run.ts`）:
 *   - back  … その人のキャラ絵の**後ろ**（zIndex 0）。大きな光・虹・花火・オーロラ。キャラ絵の不透明な所に隠れる
 *   - front … キャラ絵の**前**（zIndex 2。字の後ろ）。小さな粒だけ。顔と字の場所は run.ts が毎コマ消す（穴）
 * 季節の段（城など）が出ている日は、季節の主役の帯（キャラ絵の箱の外）にも描かない（run.ts が消す）。
 *
 * 守ること（#1481）: 名前・額・メッセージ・キャラ絵を邪魔しない／配信を覆いすぎない／**激しい点滅をしない**
 * （光は 0.12 秒より速く上げない・画面の大きな面を一度に明るくしない・明滅は 1 秒に 3 回より遅く）／季節と喧嘩しない。
 * 低い段（〜999円）は短く小さく（7〜10 秒で消える）、上の段ほど広く長く。
 *
 * キャラ絵は箱いっぱいに出ることが多く、後ろの板はほとんど隠れ、前の板は顔の穴で上半分が消える。なので見せ場の粒は
 * **前の板の見える帯（`fy`〜`y1`。キャラ絵の足もと）**に置き、後ろの板は輪郭のまわりからのぞく奥行きにする。
 *
 * 座標は**出始めの箱の CSS px**。箱を手で広げたら、run.ts が板ごと拡げる（箱は 9:16 のまま大きさだけ変わる）。
 * 乱数は通知ごとに決まる（同じ通知からは同じ並び。録画を撮り直しても同じ絵になる）。
 */
import * as sp from "./sprites";
import type { Rect } from "../season/show/faceHole";
import type { TipEffectId } from "@/site/content/tip";

/** 板1枚。`b` は 部品の座標（出始めの箱の CSS px）→ 板の画素。`fade` は終わりぎわの全体の薄まり */
export type Layer = { c: CanvasRenderingContext2D; b: number; fade: number };
/** キャラ絵の中身 C・顔 F（C の上 45%）・字 T・描いてよい帯 y0〜y1・前の板で見える帯の上の端 fy（run.ts の frontTop） */
export type Geo = { W: number; H: number; C: Rect; F: Rect; T: Rect | null; y0: number; y1: number; fy: number };
export type Frame = { t: number; dt: number; g: Geo; back: Layer; front: Layer };
export type Fx = { life: number; step: (f: Frame) => void };
export type Make = (g: Geo, R: () => number, dur: number) => Fx;

const TAU = Math.PI * 2;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const outCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const outBack = (x: number) => {
  const u = clamp01(x) - 1;
  return 1 + 2.70158 * u * u * u + 1.70158 * u * u;
};
/** a〜b で 0→1、c〜d で 1→0 */
const env = (t: number, a: number, b: number, c: number, d: number) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));

type Img = HTMLCanvasElement;

/** 部品を (x, y) を真ん中に、長い辺 size・回転 rot・不透明度 a で置く（sx・sy は裏返し・つぶし） */
function put(L: Layer, img: Img, x: number, y: number, size: number, rot: number, a: number, sx = 1, sy = 1) {
  const al = a * L.fade;
  if (al <= 0.004 || size <= 0.3) return;
  const s = (size / Math.max(img.width, img.height)) * L.b;
  const cos = Math.cos(rot) * s;
  const sin = Math.sin(rot) * s;
  L.c.globalAlpha = al > 1 ? 1 : al;
  L.c.setTransform(cos * sx, sin * sx, -sin * sy, cos * sy, L.b * x, L.b * y);
  L.c.drawImage(img, -img.width / 2, -img.height / 2);
}

/** 光を足して置く（重なると明るくなる） */
function add(L: Layer, img: Img, x: number, y: number, size: number, rot: number, a: number, sx = 1, sy = 1) {
  L.c.globalCompositeOperation = "lighter";
  put(L, img, x, y, size, rot, a, sx, sy);
  L.c.globalCompositeOperation = "source-over";
}

const center = (g: Geo) => ({ cx: g.C.x + g.C.w / 2, cy: g.C.y + g.C.h / 2 });

/* ------------------------------------------------------------------ 段1（100円〜） */

/** ふわふわハート: 足もとからふわっと湧いて、揺れながら上へ（顔の手前で消える）。4割はキャラ絵の脇の後ろから */
const heart: Make = (g, R, dur) => {
  const k = g.W / 436;
  const imgs = [
    sp.heart("#FFC4D8", "#FF4F8B", "rgba(255,80,140,0.9)"),
    sp.heart("#FFE6EF", "#FF8DB4", "rgba(255,140,185,0.9)"),
    sp.heart("#FFD0E6", "#E8559E", "rgba(240,90,160,0.9)"),
  ];
  const pop = sp.sparkle("#FFD6E7");
  const { cx } = center(g);
  const hs = Array.from({ length: 18 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const back = i % 5 < 2;
    const x = back ? cx + side * g.C.w * (0.2 + 0.26 * R()) : g.W / 2 + side * g.W * (0.12 + 0.34 * R());
    const y = back ? g.C.y + g.C.h * (0.3 + 0.3 * R()) : lerp(g.fy + (g.y1 - g.fy) * 0.35, g.y1 - 12 * k, R());
    const rise = back ? (230 + 130 * R()) * k : Math.max(60 * k, (y - g.fy) * (0.75 + 0.3 * R()));
    return {
      born: 0.1 + i * 0.2 + R() * 0.12,
      life: back ? 3.2 + R() * 0.8 : 2.3 + R() * 0.6,
      x: clamp(x, 14 * k, g.W - 14 * k),
      y,
      dx: side * (16 + 30 * R()) * k,
      rise,
      size: (back ? 38 + 20 * R() : 44 + 18 * R()) * k,
      sw: (6 + 8 * R()) * k,
      ph: R() * TAU,
      back,
      img: imgs[i % 3],
    };
  });
  return {
    life: Math.min(dur, 7.6),
    step(f) {
      for (const h of hs) {
        const a = f.t - h.born;
        if (a < 0 || a > h.life) continue;
        const u = a / h.life;
        const L = h.back ? f.back : f.front;
        const x = h.x + h.dx * outCubic(u) + Math.sin(a * 3.1 + h.ph) * h.sw;
        const y = h.y - h.rise * (0.2 * outCubic(a / 0.5) + 0.8 * u);
        put(L, h.img, x, y, h.size * outBack(a / 0.42), Math.sin(a * 2.3 + h.ph) * 0.22, 1 - smooth((u - 0.62) / 0.38));
        if (!h.back && a < 0.5) add(L, pop, h.x + h.size * 0.45, h.y - h.size * 0.35, h.size * 0.8 * Math.sin((Math.PI * a) / 0.5), a * 2, 0.85);
      }
    },
  };
};

/* ------------------------------------------------------------------ 段2（200円〜） */

/** ふちのきらめき: キャラ絵の輪郭のまわりを、きらめきが時計回りに1周半ともる。足もとから細かい光の粒 */
const twinkle: Make = (g, R, dur) => {
  const k = g.W / 436;
  const imgs = [sp.sparkle("#FFE08A"), sp.sparkle("#E9F4FF"), sp.sparkle("#FFC2E0")];
  const dot = sp.glow("#FFE7A8");
  const halo = sp.glow("#FFF1C4");
  const { cx, cy } = center(g);
  const rx = g.C.w * 0.42 + 10 * k;
  const ry = g.C.h * 0.5 + 14 * k;
  const n = 34;
  const ss = Array.from({ length: n }, (_, i) => {
    const th = -Math.PI / 2 + (i / n) * TAU * 1.5 + (R() - 0.5) * 0.25;
    const y = clamp(cy + Math.sin(th) * ry + (R() - 0.5) * 22 * k, g.y0 + 10 * k, g.y1 - 10 * k);
    return {
      born: 0.1 + i * 0.17 + R() * 0.08,
      life: 1.25 + R() * 0.55,
      x: clamp(cx + Math.cos(th) * rx + (R() - 0.5) * 22 * k, 10 * k, g.W - 10 * k),
      y,
      size: (40 + 34 * R()) * k,
      rot: R() * 0.7,
      /* 輪の下側（前の板の見える帯）は前に、上側は輪郭の後ろからのぞく */
      back: y < g.fy,
      img: imgs[i % 3],
    };
  });
  const ds = Array.from({ length: 26 }, (_, i) => ({
    born: 0.4 + i * 0.3 + R() * 0.2,
    x: g.W * (0.08 + 0.84 * R()),
    y: lerp(g.fy + (g.y1 - g.fy) * 0.3, g.y1 - 8 * k, R()),
    rise: (60 + 60 * R()) * k,
    size: (12 + 10 * R()) * k,
  }));
  return {
    life: Math.min(dur, 8.2),
    step(f) {
      for (const s of ss) {
        const a = f.t - s.born;
        if (a < 0 || a > s.life) continue;
        const u = a / s.life;
        const L = s.back ? f.back : f.front;
        const sz = s.size * Math.pow(Math.sin(Math.PI * u), 1.3);
        add(L, halo, s.x, s.y, sz * 1.3, 0, 0.4);
        add(L, s.img, s.x, s.y, sz, s.rot + u * 0.9, 1);
      }
      for (const d of ds) {
        const a = f.t - d.born;
        if (a < 0 || a > 2.2) continue;
        add(f.front, dot, d.x, d.y - d.rise * (a / 2.2), d.size, 0, Math.sin((Math.PI * a) / 2.2) * 0.9);
      }
    },
  };
};

/** 星のシャワー: 金・白・桃の小さな星が、上からゆっくり降る（半分はキャラ絵の後ろ）。ときどき光る */
const starfall: Make = (g, R, dur) => {
  const k = g.W / 436;
  const imgs = [sp.star5("#FFF3B0", "#FFB627"), sp.star5("#FFFFFF", "#FFD86B"), sp.star5("#FFE0F0", "#FF9CCB")];
  const glint = sp.sparkle("#FFF6D0");
  const ss = Array.from({ length: 40 }, (_, i) => ({
    born: 0.05 + i * 0.12 + R() * 0.1,
    x: lerp(0.05, 0.95, (i * 0.618 + R() * 0.2) % 1) * g.W,
    v: (110 + 60 * R()) * k,
    size: (22 + 16 * R()) * k,
    spin: (R() - 0.5) * 3,
    ph: R() * TAU,
    sw: (5 + 8 * R()) * k,
    back: R() < 0.3,
    img: imgs[i % 3],
  }));
  const span = g.y1 - g.y0;
  return {
    life: Math.min(dur, 9.5),
    step(f) {
      for (const s of ss) {
        const a = f.t - s.born;
        if (a < 0) continue;
        const y = g.y0 - 16 * k + s.v * a;
        if (y > g.y1 + 16 * k) continue;
        const x = s.x + Math.sin(a * 1.7 + s.ph) * s.sw;
        const al = smooth(a / 0.3) * (1 - smooth((y - (g.y1 - span * 0.16)) / (span * 0.16)));
        const L = s.back ? f.back : f.front;
        const sz = s.size * (s.back ? 0.8 : 1);
        put(L, s.img, x, y, sz, s.ph + a * s.spin, al);
        const gl = (a + s.ph) % 1.3;
        if (gl < 0.4) add(L, glint, x, y, sz * 1.5 * Math.sin((Math.PI * gl) / 0.4), 0.4, al * 0.9);
      }
    },
  };
};

/* ------------------------------------------------------------------ 段3（500円〜） */

type Dust = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; img: Img; back: boolean };

/** 流れ星の群れ（流れ星と、段7 の空にも使う） */
function meteors(g: Geo, R: () => number, times: number[], band: [number, number], split = true) {
  const k = g.W / 436;
  const tail = sp.streak("#BFE3FF");
  const head = sp.glow("#CFE8FF");
  const dustImgs = [sp.sparkle("#DDEBFF"), sp.sparkle("#E8D9FF"), sp.glow("#FFF2C8")];
  /* split: 1本おきに前の板の見える帯（足もと）を浅い角度で横切る。残りは上の空を、キャラ絵の後ろを抜ける */
  const ms = times.map((t0, i) => {
    const front = split && i % 2 === 1;
    const ang = front ? Math.PI * (0.88 + 0.04 * R()) : Math.PI * (0.8 + 0.05 * R());
    const len = g.W * (1.25 + 0.2 * R());
    const sx = g.W * (0.78 + 0.35 * R());
    const sy = front ? lerp(g.fy, g.y1, 0.08 + 0.3 * R()) : lerp(g.y0, g.y1, lerp(band[0], band[1], R())) - (i % 2) * 10 * k;
    return { t0, dur: 0.9 + 0.25 * R(), sx, sy, ang, len, size: (1 + 0.3 * R()) * k, front };
  });
  let dust: Dust[] = [];
  return (f: Frame) => {
    for (const m of ms) {
      const a = f.t - m.t0;
      if (a < 0 || a > m.dur) continue;
      const u = a / m.dur;
      const dx = Math.cos(m.ang);
      const dy = Math.sin(m.ang);
      const x = m.sx + dx * m.len * u;
      const y = m.sy + dy * m.len * u;
      const al = env(u, 0, 0.12, 0.72, 1);
      const L = 320 * m.size;
      const ML = m.front ? f.front : f.back;
      add(ML, tail, x - dx * L * 0.5, y - dy * L * 0.5, L, m.ang, al * 0.5, 1, 2.6);
      add(ML, tail, x - dx * L * 0.5, y - dy * L * 0.5, L, m.ang, al);
      add(ML, head, x, y, 54 * m.size, 0, al);
      for (let j = Math.round(f.dt * 90); j > 0; j--)
        dust.push({
          x: x - dx * R() * 30 * k,
          y: y - dy * R() * 30 * k,
          vx: (R() - 0.5) * 16 * k,
          vy: (16 + 20 * R()) * k,
          born: f.t,
          life: 1.2 + R() * 1.0,
          size: (12 + 12 * R()) * k,
          img: dustImgs[Math.floor(R() * 3)],
          back: !m.front && R() < 0.62,
        });
    }
    let dead = 0;
    for (const d of dust) {
      const a = f.t - d.born;
      if (a > d.life) {
        dead++;
        continue;
      }
      const u = a / d.life;
      add(d.back ? f.back : f.front, d.img, d.x + d.vx * a, d.y + d.vy * a, d.size * (0.7 + 0.3 * Math.sin(a * 6 + d.x)), a, (1 - u) * 0.95);
    }
    if (dead > 40) dust = dust.filter((d) => f.t - d.born <= d.life);
  };
}

/** 流れ星: 6本の流れ星が右から左へ。上の空はキャラ絵の後ろを抜け、1本おきに足もとの前を横切る。光の粉を落としていく */
const meteor: Make = (g, R, dur) => {
  const run = meteors(g, R, [0.15, 1.15, 2.25, 3.4, 4.7, 6.0], [0.02, 0.24]);
  return { life: Math.min(dur, 9.5), step: run };
};

/* ------------------------------------------------------------------ 段4（1,000円〜） */

type Flake = { x: number; y: number; v: number; size: number; sw: number; fq: number; ph: number; spin: number; layer: 0 | 1 | 2; dead: boolean };

/** 雪の降る場（奥はぼけの玉・真ん中は結晶・手前は大きな結晶）。thinAt を過ぎたら半分に減らし、until の 3 秒前から足さない */
function snowField(g: Geo, R: () => number, opt: { far: number; mid: number; near: number; from: number; thinAt: number; until: number; gust: number }) {
  const k = g.W / 436;
  const fl = sp.flake();
  const dot = sp.bokeh("#EAF5FF");
  const SPEED = [
    [26, 40],
    [44, 64],
    [74, 98],
  ];
  const SIZE = [
    [7, 12],
    [17, 25],
    [32, 46],
  ];
  const span = g.y1 - g.y0;
  /* 6割は始めから帯の中に置き、ふわっと現れる（inA）。残りは上から入ってくる。全部を上に置くと、奥の遅い雪が出そろうまで 20 秒かかる */
  const mk = (layer: 0 | 1 | 2): Flake => ({
    x: R() * g.W,
    y: R() < 0.6 ? lerp(g.y0, g.y1, R()) : g.y0 - 20 * k - R() * span * 0.5,
    v: lerp(SPEED[layer][0], SPEED[layer][1], R()) * k,
    size: lerp(SIZE[layer][0], SIZE[layer][1], R()) * k,
    sw: (6 + 10 * R()) * k * (layer + 1) * 0.6,
    fq: 0.6 + 0.7 * R(),
    ph: R() * TAU,
    spin: (R() - 0.5) * 1.6,
    layer,
    dead: false,
  });
  const fs: Flake[] = [
    ...Array.from({ length: opt.far }, () => mk(0)),
    ...Array.from({ length: opt.mid }, () => mk(1)),
    ...Array.from({ length: opt.near }, () => mk(2)),
  ];
  let last = opt.from;
  return (f: Frame) => {
    if (f.t < opt.from) return;
    const dt = Math.max(0, f.t - last);
    last = f.t;
    const wind = (14 * Math.sin(f.t * 0.27) + opt.gust * Math.exp(-(f.t - opt.from) / 1.6)) * k;
    const inA = smooth((f.t - opt.from) / 1.2);
    for (const s of fs) {
      if (s.dead) continue;
      s.y += s.v * dt;
      s.x += wind * dt * (0.5 + 0.25 * s.layer);
      if (s.y > g.y1 + 24 * k) {
        const keep = f.t < opt.until - 3 && (f.t < opt.thinAt || R() < 0.5);
        if (!keep) {
          s.dead = true;
          continue;
        }
        s.y = g.y0 - 20 * k;
        s.x = R() * g.W;
      }
      if (s.x < -20 * k) s.x += g.W + 40 * k;
      if (s.x > g.W + 20 * k) s.x -= g.W + 40 * k;
      const x = s.x + Math.sin(f.t * s.fq + s.ph) * s.sw;
      const edge = 1 - smooth((s.y - (g.y1 - span * 0.1)) / (span * 0.1));
      if (s.layer === 0) put(f.back, dot, x, s.y, s.size, 0, 0.6 * inA * edge);
      else put(s.layer >= 1 ? f.front : f.back, fl, x, s.y, s.size, s.ph + f.t * s.spin, (s.layer === 2 ? 0.95 : 0.85) * inA * edge);
    }
  };
}

/** 粉雪: 奥・真ん中・手前の3つの深さで、風に流されながら降る。アラートのあいだ降り続け、12 秒から半分に */
const snow: Make = (g, R, dur) => {
  const run = snowField(g, R, { far: 50, mid: 30, near: 10, from: 0, thinAt: 12, until: dur, gust: 70 });
  return { life: dur, step: run };
};

/** 雪のうず: 結晶がキャラ絵のまわりを、前と後ろを通って渦を巻きながら昇り、6 秒で外へはじけて、粉雪に変わる */
const blizzard: Make = (g, R, dur) => {
  const k = g.W / 436;
  const fl = sp.flake();
  const shine = sp.glow("#DDF0FF");
  const wind = sp.streak("#E6F4FF");
  const life = Math.min(dur, 14);
  const tb = 6.2;
  const vs = Array.from({ length: 54 }, () => ({
    rx: g.C.w * (0.28 + 0.16 * R()) + 10 * k,
    w: 1.2 + 0.5 * R(),
    th: R() * TAU,
    d: R() * 1.6,
    lift: R(),
    size: (22 + 16 * R()) * k,
    spin: (R() - 0.5) * 3,
    trail: R() < 0.5,
  }));
  const after = snowField(g, R, { far: 30, mid: 14, near: 5, from: 5.4, thinAt: 9, until: life, gust: 0 });
  return {
    life,
    step(f) {
      after(f);
      /* 渦は足もとの見える帯で巻く（上へ昇ると顔の穴に消える） */
      const yb = g.y1 - (g.y1 - g.y0) * 0.05;
      const yt = g.fy + (g.y1 - g.fy) * 0.12;
      const { cx } = center(g);
      for (const v of vs) {
        const a = f.t - v.d;
        if (a < 0) continue;
        const burst = outCubic((f.t - tb) / 1.3);
        const out = f.t > tb ? 1 - smooth((f.t - tb) / 1.4) : 1;
        if (out <= 0) continue;
        const th = v.th + v.w * a;
        const rise = smooth(a / 4.2);
        const yc = lerp(yb, yt, clamp01(rise * (0.75 + 0.25 * v.lift)));
        const r = v.rx * (0.82 + 0.18 * Math.sin(a * 1.3 + v.th)) * (1 + 1.6 * burst);
        const depth = Math.sin(th);
        const x = cx + Math.cos(th) * r;
        const y = yc + depth * r * 0.26;
        const front = depth > 0;
        const al = smooth(a / 0.5) * out * (0.62 + 0.38 * depth);
        const L = front ? f.front : f.back;
        /* 半分は、進む向きに細い風の筋を引く（渦に見えるように） */
        if (v.trail && burst < 0.5) {
          const ta = Math.atan2(0.26 * Math.cos(th), -Math.sin(th));
          const tl = 60 * k;
          add(L, wind, x - Math.cos(ta) * tl * 0.5, y - Math.sin(ta) * tl * 0.5, tl, ta, al * 0.45);
        }
        put(L, fl, x, y, v.size * (0.82 + 0.3 * depth), v.spin * a, al);
      }
      /* 渦の芯に、淡い光（はじける前まで。ゆっくり上げてゆっくり下げる） */
      const core = env(f.t, 0.4, 2.4, tb - 0.4, tb + 0.8);
      if (core > 0) add(f.back, shine, cx, lerp(yb, yt, 0.55), g.C.w * 1.1, 0, core * 0.35);
    },
  };
};

/* ------------------------------------------------------------------ 段5（2,000円〜） */

const CONFETTI = ["#FF5A8A", "#FFC93C", "#4FD1FF", "#7CFF8A", "#B57CFF", "#FF8A3D", "#FFFFFF", "#FF7AD9"];
type Bit = { x: number; y: number; vx: number; vy: number; w: number; h: number; rot: number; vr: number; flip: number; vf: number; color: string; back: boolean; born: number; ph: number };

/** 虹と紙吹雪: キャラ絵の後ろに虹が左から右へかかり、両の下の角から紙吹雪が打ち上がって舞い落ちる */
const rainbow: Make = (g, R, dur) => {
  const k = g.W / 436;
  const { cx } = center(g);
  const cy = g.C.y + g.C.h * 0.62;
  const r = Math.max(40 * k, Math.min(Math.max(g.C.w * 0.6, g.W * 0.42), cy - g.y0 - 16 * k, g.W * 0.56));
  const band = r * 0.26;
  const arc = sp.rainbow(r, band);
  const sheen = sp.glow("#FFFFFF");
  const tw = sp.sparkle("#FFFFFF");
  const G = 760 * k;
  const bits: Bit[] = [];
  const bit = (x: number, y: number, vx: number, vy: number, born: number): Bit => {
    const ribbon = R() < 0.2;
    return {
      x,
      y,
      vx,
      vy,
      w: (ribbon ? 4.5 : 11 + 6 * R()) * k,
      h: (ribbon ? 20 + 6 * R() : 7 + 3 * R()) * k,
      rot: R() * TAU,
      vr: (R() - 0.5) * 9,
      flip: R() * TAU,
      vf: 6 + 7 * R(),
      color: CONFETTI[Math.floor(R() * CONFETTI.length)],
      back: R() < 0.45,
      born,
      ph: R() * TAU,
    };
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 64; i++) {
      const a = side < 0 ? -Math.PI * (0.3 + 0.17 * R()) : -Math.PI * (0.7 - 0.17 * R());
      const v = (1050 + 450 * R()) * k;
      bits.push(bit(side < 0 ? -8 * k : g.W + 8 * k, g.y1 - (g.y1 - g.y0) * 0.05, Math.cos(a) * v, Math.sin(a) * v, 0.25 + R() * 0.12));
    }
  }
  for (let i = 0; i < 44; i++) bits.push(bit(R() * g.W, g.y0 - 12 * k, (R() - 0.5) * 50 * k, (50 + 60 * R()) * k, 1.6 + R() * 3.4));
  const sparks = Array.from({ length: 12 }, () => ({ th: Math.PI * (1.08 + 0.84 * R()), born: 1.9 + R() * 6, size: (14 + 12 * R()) * k }));
  let last = 0;
  return {
    life: Math.min(dur, 13),
    step(f) {
      const dt = Math.max(0, f.t - last);
      last = f.t;
      /* 虹: 0.35〜1.75 秒で左から右へかかる。3 秒から少し透かし、9.5〜12.5 秒で消える */
      const sweep = smooth((f.t - 0.35) / 1.4);
      const al = (0.92 - 0.3 * smooth((f.t - 3) / 3)) * env(f.t, 0.3, 0.5, 9.5, 12.5);
      if (sweep > 0 && al > 0) {
        const c = f.back.c;
        c.save();
        c.setTransform(f.back.b, 0, 0, f.back.b, 0, 0);
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, r + 30 * k, Math.PI, Math.PI + sweep * Math.PI);
        c.closePath();
        c.clip();
        put(f.back, arc, cx, cy - r / 2, 2 * r + 40, 0, al);
        c.restore();
        if (sweep < 1) {
          const ph = Math.PI + sweep * Math.PI;
          const hx = cx + Math.cos(ph) * (r - band / 2);
          const hy = cy + Math.sin(ph) * (r - band / 2);
          add(f.back, sheen, hx, hy, band * 2.2, 0, 0.7 * al);
          add(f.back, tw, hx, hy, band * 1.4, f.t * 2, 0.9 * al);
        }
        for (const s of sparks) {
          const a = f.t - s.born;
          if (a < 0 || a > 1.4) continue;
          add(f.back, tw, cx + Math.cos(s.th) * (r - band / 2), cy + Math.sin(s.th) * (r - band / 2), s.size * Math.sin((Math.PI * a) / 1.4), a, al);
        }
      }
      /* 紙吹雪 */
      for (const b of bits) {
        const a = f.t - b.born;
        if (a < 0) continue;
        if (b.y > g.y1 + 30 * k) continue;
        const drag = Math.exp(-1.9 * dt);
        b.vx *= drag;
        b.vy = b.vy * drag + G * dt;
        const term = (105 + 25 * Math.sin(b.ph)) * k;
        if (b.vy > term) b.vy = term;
        b.x += b.vx * dt + Math.sin(f.t * 3.6 + b.ph) * 26 * k * dt;
        b.y += b.vy * dt;
        b.rot += b.vr * dt;
        b.flip += b.vf * dt;
        const L = b.back ? f.back : f.front;
        const fy = Math.cos(b.flip);
        const sy = Math.abs(fy) < 0.15 ? 0.15 * Math.sign(fy || 1) : fy;
        const alpha = (0.78 + 0.22 * Math.abs(fy)) * L.fade * smooth(a / 0.08);
        if (alpha <= 0.01) continue;
        const cos = Math.cos(b.rot) * L.b;
        const sin = Math.sin(b.rot) * L.b;
        L.c.globalAlpha = alpha;
        L.c.setTransform(cos, sin, -sin * sy, cos * sy, L.b * b.x, L.b * b.y);
        L.c.fillStyle = b.color;
        L.c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      }
    },
  };
};

/* ------------------------------------------------------------------ 段6（5,000円〜） */

type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; img: Img; drag: number; g: number; trail: number; ph: number; front: boolean };

/** 大輪の花火: 9発。上の空ではキャラ絵の後ろに、1発おきに足もとの左右の前に開く。牡丹・菊（尾を引く）・柳（金がしだれる）・輪。開く芯の光は小さく、ゆっくり消す。最後に金の粉が前に降る */
const fireworks: Make = (g, R, dur) => {
  const k = g.W / 436;
  const PAL = ["#FFD36B", "#FF6FB5", "#7FE3FF", "#C79BFF", "#FFF4D6", "#9CFFB0"];
  const imgs = PAL.map((c) => sp.glow(c));
  const gold = sp.glow("#FFC861");
  const rocketImg = sp.glow("#FFE9B8");
  const twGold = sp.sparkle("#FFE08A");
  const types = ["peony", "chrys", "peony", "willow", "ring", "peony", "chrys", "peony", "willow"] as const;
  const times = [0.15, 1.05, 1.95, 3.0, 4.1, 5.3, 6.6, 7.0, 8.4];
  /* 1発おきに、前の板の見える帯（足もと）の左右で開く。残りは上の空でキャラ絵の後ろに開く */
  const shells = times.map((t, i) => ({
    t,
    type: types[i],
    front: i % 2 === 1,
    x: i % 2 === 1 ? g.W * (i % 4 === 1 ? 0.24 : 0.76) + (R() - 0.5) * 30 * k : g.W * (0.16 + 0.68 * ((i * 0.37 + R() * 0.12) % 1)),
    by: i % 2 === 1 ? lerp(g.fy, g.y1, 0.22 + 0.22 * R()) : lerp(g.y0, g.y1, 0.1 + 0.22 * R()),
    color: i % PAL.length,
    done: false,
  }));
  let sparks: Spark[] = [];
  const rise = 0.78;
  const rain = Array.from({ length: 44 }, () => ({ born: 8.9 + R() * 2.4, x: R() * g.W, y: lerp(g.y0, g.y1, 0.05 + 0.3 * R()), v: (40 + 40 * R()) * k, size: (18 + 14 * R()) * k, ph: R() * TAU }));
  let last = 0;
  return {
    life: Math.min(dur, 13.5),
    step(f) {
      const dt = Math.max(0, f.t - last);
      last = f.t;
      for (const s of shells) {
        const a = f.t - s.t;
        if (a < 0) continue;
        const y0 = g.y1 + 10 * k;
        if (a < rise) {
          const y = lerp(y0, s.by, outCubic(a / rise));
          add(s.front ? f.front : f.back, rocketImg, s.x, y, 20 * k, 0, 0.95);
          for (let j = Math.round(dt * 50); j > 0; j--)
            sparks.push({ x: s.x, y, vx: (R() - 0.5) * 20 * k, vy: (20 + 30 * R()) * k, born: f.t, life: 0.35 + 0.2 * R(), size: 10 * k, img: rocketImg, drag: 1.5, g: 40 * k, trail: 0, ph: 0, front: s.front });
          continue;
        }
        if (!s.done) {
          s.done = true;
          const n = s.type === "ring" ? 64 : s.type === "willow" ? 90 : 110;
          for (let i = 0; i < n; i++) {
            const th = (i / n) * TAU + (s.type === "ring" ? 0 : (R() - 0.5) * 0.12);
            const sp0 = s.type === "ring" ? 280 : s.type === "willow" ? 200 + 50 * R() : 250 + 60 * R();
            const willow = s.type === "willow";
            sparks.push({
              x: s.x,
              y: s.by,
              vx: Math.cos(th) * sp0 * k,
              vy: Math.sin(th) * sp0 * k,
              born: f.t,
              life: willow ? 2.6 + 0.6 * R() : 1.35 + 0.5 * R(),
              size: (willow ? 13 : 15) * k,
              img: willow ? gold : imgs[s.color],
              drag: willow ? 1.3 : 1.7,
              g: (willow ? 120 : 95) * k,
              trail: s.type === "chrys" || willow ? 4 : 1,
              ph: R() * TAU,
              front: s.front,
            });
          }
          if (s.type === "ring")
            for (let i = 0; i < 24; i++) {
              const th = (i / 24) * TAU;
              sparks.push({ x: s.x, y: s.by, vx: Math.cos(th) * 160 * k, vy: Math.sin(th) * 160 * k, born: f.t, life: 1.3, size: 13 * k, img: imgs[(s.color + 2) % PAL.length], drag: 1.9, g: 95 * k, trail: 0, ph: 0, front: s.front });
            }
        }
        /* 開いた芯の光。0.15 秒かけて上げ、0.7 秒で消す（ぱっと光らせない） */
        const b = a - rise;
        if (b < 0.9) add(s.front ? f.front : f.back, imgs[s.color], s.x, s.by, 170 * k * outCubic(b / 0.18), 0, 0.55 * outCubic(b / 0.15) * (1 - smooth(b / 0.9)));
      }
      let dead = 0;
      for (const p of sparks) {
        const a = f.t - p.born;
        if (a > p.life) {
          dead++;
          continue;
        }
        const dr = Math.exp(-p.drag * dt);
        p.vx *= dr;
        p.vy = p.vy * dr + p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const u = a / p.life;
        const al = Math.pow(1 - u, 1.4) * (0.82 + 0.18 * Math.sin(a * 18 + p.ph));
        const sz = p.size * (1 - 0.4 * u);
        const PL = p.front ? f.front : f.back;
        add(PL, p.img, p.x, p.y, sz, 0, al);
        for (let j = 1; j <= p.trail; j++) add(PL, p.img, p.x - p.vx * 0.022 * j, p.y - p.vy * 0.022 * j, sz * (1 - 0.18 * j), 0, (al * 0.55) / j);
      }
      if (dead > 120) sparks = sparks.filter((p) => f.t - p.born <= p.life);
      for (const d of rain) {
        const a = f.t - d.born;
        if (a < 0 || a > 2.6) continue;
        add(f.front, twGold, d.x + Math.sin(a * 2 + d.ph) * 6 * k, d.y + d.v * a, d.size * Math.sin((Math.PI * a) / 2.6), a, 0.9);
      }
    },
  };
};

/* ------------------------------------------------------------------ 段7（10,000円〜） */

/** オーロラと光の精: 上の空にオーロラが3枚ゆらぎ、足もとからも光が立ちのぼる。光の精が3つ足もとを前後に飛び、2 秒で金の粉が降る */
const aurora: Make = (g, R, dur) => {
  const k = g.W / 436;
  const ah = (g.y1 - g.y0) * 0.52;
  const curt = (
    [
      ["#4DFFC3", 0.0],
      ["#6AD8FF", 1.7],
      ["#C58BFF", 3.1],
    ] as const
  ).map(([c, s]) => sp.aurora(c, g.W, ah, s));
  const starImg = sp.sparkle("#F2F6FF");
  const orbImgs = ["#A8FFE6", "#D9C2FF", "#FFC8E8", "#FFF0B8"].map((c) => sp.bokeh(c));
  const wispImgs = ["#E6FFF8", "#F0E0FF", "#FFF3C8"].map((c) => sp.glow(c));
  const dustImgs = [sp.sparkle("#E6FFF8"), sp.sparkle("#F0E0FF"), sp.sparkle("#FFF3C8")];
  const goldTw = sp.sparkle("#FFE08A");
  const stars = Array.from({ length: 34 }, () => ({ x: R() * g.W, y: lerp(g.y0, g.y0 + ah * 0.9, R()), size: (11 + 11 * R()) * k, per: 2.4 + 1.8 * R(), ph: R() * TAU }));
  const span = g.y1 - g.y0;
  const orbs = Array.from({ length: 22 }, (_, i) => ({
    x: R() * g.W,
    y: lerp(g.y0, g.y1, R()),
    v: (12 + 14 * R()) * k,
    size: (20 + 30 * R()) * k,
    per: 3 + 2 * R(),
    ph: R() * TAU,
    back: R() < 0.35,
    img: orbImgs[i % 4],
  }));
  const wisps = [0, 1, 2].map((i) => ({ w: 0.9 + 0.25 * i, ph: (i * TAU) / 3, img: wispImgs[i], dust: dustImgs[i], from: { x: i === 1 ? g.W + 40 * k : -40 * k, y: lerp(g.y0, g.y1, 0.2 + 0.3 * i) } }));
  let dust: Dust[] = [];
  const shower = Array.from({ length: 60 }, () => ({ born: 2.0 + R() * 3, x: R() * g.W, v: (70 + 50 * R()) * k, size: (18 + 14 * R()) * k, back: R() < 0.5, ph: R() * TAU }));
  const sky = meteors(g, R, [6.5, 13, 21, 30, 41, 52].filter((t) => t < dur - 2), [0.0, 0.12], false);
  let last = 0;
  return {
    life: dur,
    step(f) {
      const dt = Math.max(0, f.t - last);
      last = f.t;
      const c = f.back.c;
      /* オーロラ（横に少し伸び縮み・傾く。明るさは 9 秒ほどの周期でゆっくり） */
      c.globalCompositeOperation = "lighter";
      curt.forEach((img, i) => {
        const al = smooth((f.t - 0.3) / 2.4) * (0.82 + 0.18 * Math.sin(0.55 * f.t + i * 1.9)) * f.back.fade;
        if (al <= 0.01) return;
        const sx = 1 + 0.07 * Math.sin(0.31 * f.t + i * 2.3);
        const sk = 0.08 * Math.sin(0.43 * f.t + i * 1.3);
        const tx = 14 * k * Math.sin(0.23 * f.t + i);
        const B = f.back.b;
        c.globalAlpha = al;
        c.setTransform(B * sx, 0, B * sk, B, B * (g.W / 2 + tx - (sx * g.W) / 2 - (sk * ah) / 2), B * (g.y0 + i * ah * 0.08));
        c.drawImage(img, 0, 0, g.W, ah);
      });
      c.globalCompositeOperation = "source-over";
      sky(f);
      /* 足もとから立ちのぼる光（前の板。幕を上下に返して、明るい所を見える帯の下に置く） */
      const mist = smooth((f.t - 0.8) / 2.5) * (0.42 + 0.1 * Math.sin(0.6 * f.t)) * f.front.fade;
      if (mist > 0.01) {
        const fc = f.front.c;
        const B = f.front.b;
        const mh = (g.y1 - g.fy) * 1.1;
        fc.globalCompositeOperation = "lighter";
        fc.globalAlpha = mist;
        fc.setTransform(B, 0, 0, (-B * mh) / ah, 0, B * g.y1);
        fc.drawImage(curt[1], 0, 0, g.W, ah);
        fc.globalCompositeOperation = "source-over";
      }
      for (const s of stars) add(f.back, starImg, s.x, s.y, s.size, 0, smooth((f.t - 0.8) / 1.5) * (0.45 + 0.4 * Math.sin((TAU * f.t) / s.per + s.ph)));
      for (const o of orbs) {
        o.y -= o.v * dt;
        if (o.y < g.y0 - 30 * k && f.t < dur - 3) {
          o.y = g.y1 + 30 * k;
          o.x = R() * g.W;
        }
        const al = smooth((f.t - 0.4) / 1.6) * (0.6 + 0.2 * Math.sin((TAU * f.t) / o.per + o.ph)) * (1 - smooth((o.y - (g.y1 - span * 0.08)) / (span * 0.08)));
        add(o.back ? f.back : f.front, o.img, o.x + Math.sin(f.t * 0.8 + o.ph) * 10 * k, o.y, o.size, 0, al);
      }
      for (const w of wisps) {
        const th = w.w * f.t + w.ph;
        const ox = g.W / 2 + Math.cos(th) * g.W * 0.36;
        const oy = lerp(g.fy, g.y1, 0.45) + Math.sin(2 * th) * (g.y1 - g.fy) * 0.28;
        const inU = outCubic(f.t / 1.6);
        const x = lerp(w.from.x, ox, inU);
        const y = lerp(w.from.y, oy, inU);
        const front = Math.sin(th) > 0;
        const L = front ? f.front : f.back;
        add(L, w.img, x, y, 64 * k, 0, 0.95);
        add(L, w.dust, x, y, 40 * k, f.t * 1.5, 0.9);
        for (let j = Math.round(dt * 32); j > 0; j--)
          dust.push({ x: x + (R() - 0.5) * 8 * k, y: y + (R() - 0.5) * 8 * k, vx: (R() - 0.5) * 10 * k, vy: (8 + 12 * R()) * k, born: f.t, life: 1.1 + 0.7 * R(), size: (12 + 9 * R()) * k, img: w.dust, back: !front });
      }
      let dead = 0;
      for (const d of dust) {
        const a = f.t - d.born;
        if (a > d.life) {
          dead++;
          continue;
        }
        add(d.back ? f.back : f.front, d.img, d.x + d.vx * a, d.y + d.vy * a, d.size, a, (1 - a / d.life) * 0.85);
      }
      if (dead > 60) dust = dust.filter((d) => f.t - d.born <= d.life);
      for (const s of shower) {
        const a = f.t - s.born;
        if (a < 0 || a > 3.2) continue;
        add(s.back ? f.back : f.front, goldTw, s.x + Math.sin(a * 2 + s.ph) * 8 * k, g.y0 + s.v * a, s.size * (0.75 + 0.25 * Math.sin(a * 5 + s.ph)), a, Math.sin((Math.PI * a) / 3.2));
      }
    },
  };
};

/** 後光と金の花びら: 顔の後ろから光の筋がゆっくり回り、頭に光の輪。金と桃の花びらが前と後ろを通って渦を巻いて昇り、そのあと舞い落ちる */
const radiance: Make = (g, R, dur) => {
  const k = g.W / 436;
  const hx = g.F.x + g.F.w / 2;
  const hy = g.F.y + g.F.h * 0.55;
  const RAYC = ["#FFE7A3", "#FFFFFF", "#FFC2E2"];
  const rays = Array.from({ length: 16 }, (_, i) => ({
    th: (i / 16) * TAU + R() * 0.12,
    len: (0.75 + 0.4 * R()) * Math.max(g.W, g.y1 - g.y0) * 0.6,
    wide: 0.6 + 0.7 * R(),
    a: 0.2 + 0.14 * R(),
    img: sp.ray(RAYC[i % 3]),
  }));
  const halo = sp.ring("#FFE7A3");
  const warm = sp.glow("#FFE2A0");
  const tw = sp.sparkle("#FFF1C2");
  const petals = [sp.petal("#FFE9A8", "#F5B83D"), sp.petal("#FFD9EA", "#FF8FC0"), sp.petal("#FFFFFF", "#FFE4B8")];
  const { cx } = center(g);
  const swirl = Array.from({ length: 48 }, (_, i) => ({
    rx: g.C.w * (0.3 + 0.16 * R()) + 10 * k,
    w: 1.4 + 0.6 * R(),
    th: R() * TAU,
    d: R() * 1.4,
    size: (26 + 12 * R()) * k,
    vf: 4 + 5 * R(),
    img: petals[i % 3],
  }));
  const fall = Array.from({ length: 34 }, (_, i) => ({ born: 5.6 + R() * Math.max(1, dur - 9), x: R() * g.W, v: (45 + 35 * R()) * k, size: (24 + 10 * R()) * k, vf: 3 + 4 * R(), ph: R() * TAU, back: R() < 0.4, img: petals[i % 3] }));
  const glints = Array.from({ length: 24 }, () => ({ th: R() * TAU, r: (0.25 + 0.6 * R()) * g.W * 0.55, born: 1.2 + R() * 6, size: (22 + 16 * R()) * k }));
  const tb = 6.0;
  return {
    life: dur,
    step(f) {
      const inA = smooth(f.t / 1.5);
      /* 後ろの温かい光と、光の筋（ゆっくり回る。明るさの揺れは筋ごとにずらす） */
      add(f.back, warm, cx, g.C.y + g.C.h * 0.45, g.C.w * 1.35, 0, 0.32 * inA);
      for (const [i, r] of rays.entries()) {
        const th = r.th + f.t * 0.07;
        const al = r.a * inA * (0.75 + 0.25 * Math.sin(0.9 * f.t + i));
        add(f.back, r.img, hx + (Math.cos(th) * r.len) / 2, hy + (Math.sin(th) * r.len) / 2, r.len, th, al, 1, r.wide);
      }
      /* 頭の輪（0〜1.4 秒は大きく広がって薄れる輪も） */
      add(f.back, halo, hx, hy, Math.min(g.F.w, g.F.h) * 1.35 * (1 + 0.03 * Math.sin(f.t * 1.4)), 0, 0.75 * inA);
      const bu = f.t / 1.4;
      if (bu < 1) add(f.back, halo, hx, hy, g.W * lerp(0.3, 1.3, outCubic(bu)), 0, 0.45 * (1 - bu));
      for (const s of glints) {
        const a = f.t - s.born;
        const ph = a % 3.4;
        if (a < 0 || ph > 1.3) continue;
        add(f.back, tw, hx + Math.cos(s.th) * s.r, hy + Math.sin(s.th) * s.r, s.size * Math.sin((Math.PI * ph) / 1.3), ph, 0.9);
      }
      /* 花びらの渦（前と後ろを通って昇り、6 秒で外へ） */
      /* 渦は足もとの見える帯で巻く（上へ昇ると顔の穴に消える） */
      const yb = g.y1 - (g.y1 - g.y0) * 0.05;
      const yt = g.fy + (g.y1 - g.fy) * 0.12;
      for (const p of swirl) {
        const a = f.t - p.d;
        if (a < 0) continue;
        const burst = outCubic((f.t - tb) / 1.4);
        const out = f.t > tb ? 1 - smooth((f.t - tb) / 1.5) : 1;
        if (out <= 0) continue;
        const th = p.th + p.w * a;
        const r = p.rx * (1 + 1.5 * burst);
        const depth = Math.sin(th);
        const x = cx + Math.cos(th) * r;
        const y = lerp(yb, yt, smooth(a / 4.5)) + depth * r * 0.24;
        put(depth > 0 ? f.front : f.back, p.img, x, y, p.size * (0.85 + 0.25 * depth), th + a, smooth(a / 0.5) * out * (0.7 + 0.3 * depth), 1, Math.cos(a * p.vf));
      }
      for (const p of fall) {
        const a = f.t - p.born;
        if (a < 0) continue;
        const y = g.y0 - 16 * k + p.v * a;
        if (y > g.y1 + 16 * k) continue;
        put(p.back ? f.back : f.front, p.img, p.x + Math.sin(a * 1.3 + p.ph) * 22 * k, y, p.size, p.ph + a * 0.8, smooth(a / 0.4), 1, Math.cos(a * p.vf));
      }
    },
  };
};

/** id → 描きかた。**表（`TIP_EFFECTS`）の id と同じだけ在る**（足りない・余るは型で落ちる） */
export const MAKERS: Record<TipEffectId, Make> = { heart, twinkle, starfall, meteor, snow, blizzard, rainbow, fireworks, aurora, radiance };
