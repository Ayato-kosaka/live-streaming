/**
 * **島の中の遊びの、物の見え方。**（湯気・匂いの帯・煙・灯り・光の粒・霧・きらめき）
 *
 * 絵を1枚も読まず、これだけで伝わるように描く。置いた物は、口（`stage`）が片づくと一緒に消える。返す `off()` で先に消せる。
 * 遅い端末・動きを減らす設定では、粒は**ぜんぶ合わせて同時に 24 まで**、帯と霧は止めた1枚。灯り・合図・影は、どの端末でも出す
 */

import { CanvasSource, Container, Graphics, Sprite, Texture } from "pixi.js";
import type { P4, Stage4 } from "./stage";

export type Fx4 = { off: () => void };

/** 軽い段で、同時に出してよい粒の数（島ぜんぶで） */
export const LITE_MAX4 = 24;
let alive = 0;
/** 粒を1つ数えに入れる（軽い段で上限なら false） */
const room = (lite: boolean, n = 1): boolean => !lite || alive + n <= LITE_MAX4;
/** いま出ている粒の数（見張りが読む） */
export const grains4 = (): number => alive;

const TAU = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/* ---- ぼけた丸（灯り・湯気・霧の元。1枚だけ焼いて使い回す） */
let puff: Texture | null = null;
function puffTex(): Texture {
  if (puff && !puff.destroyed) return puff;
  const n = 64;
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const c = cv.getContext("2d")!;
  const g = c.createRadialGradient(n / 2, n / 2, 1, n / 2, n / 2, n / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(255,255,255,.62)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
  puff = new Texture({ source: new CanvasSource({ resource: cv }) });
  return puff;
}
const puffAt = (r: number, color: number, alpha = 1) => {
  const s = new Sprite(puffTex());
  s.anchor.set(0.5);
  s.width = s.height = r * 2;
  s.tint = color;
  s.alpha = alpha;
  return s;
};

/* ------------------------------------------------------------ 湯気・煙（下から上へ、ほどけていく丸） */

/** 焦げの段ごとの煙の色（白 → 灰 → 濃い灰 → 黒） */
export const SMOKE4 = [0xffffff, 0xc4c8cf, 0x747a86, 0x23232a] as const;

/**
 * 湯気・煙。`step` を上げるほど、色が濃く、太く、速くなる。
 * @param at 立ちのぼる所（世界の点。物の口）
 * @param o `step` 0 湯気・1〜3 焦げの煙／`z` 前後（既定は `at.y`）／`size` 大きさの倍率
 */
export function smoke4(stage: Stage4, at: P4, o: { step?: 0 | 1 | 2 | 3; z?: number; size?: number } = {}): Fx4 & { step: (n: 0 | 1 | 2 | 3) => void } {
  const box = new Container();
  box.position.set(at.x, at.y);
  const drop = stage.put(box, "things", o.z ?? at.y + 0.05);
  let step = o.step ?? 0;
  const k = o.size ?? 1;
  const list: { s: Sprite; t: number; T: number; dx: number; r: number }[] = [];
  let wait = 0;
  const kill = (i: number) => {
    if (!list[i].s.destroyed) list[i].s.destroy();
    list.splice(i, 1);
    alive--;
  };
  const stop = stage.tick((dt, now, lite, calm) => {
    if (box.destroyed) return off();
    if (calm) {
      /* 止めた1枚: 3つの丸を積む */
      if (list.length && list[0].T > 0) while (list.length) kill(0);
      while (list.length < 3) {
        const i = list.length;
        const s = puffAt((9 + i * 5) * k * (1 + step * 0.25), SMOKE4[step], step ? 0.85 : 0.6);
        s.position.set((i % 2 ? 5 : -3) * k, -12 * k - i * 17 * k);
        box.addChild(s);
        list.push({ s, t: 0, T: 0, dx: 0, r: 0 });
        alive++;
      }
      for (const p of list) p.s.tint = SMOKE4[step];
      return;
    }
    wait -= dt;
    if (wait <= 0 && room(lite)) {
      wait = (step ? 0.2 - step * 0.03 : 0.34) * (lite ? 1.8 : 1);
      const s = puffAt(1, SMOKE4[step]);
      box.addChild(s);
      list.push({ s, t: 0, T: 1.5 + step * 0.15, dx: (Math.random() - 0.5) * 10, r: (8 + step * 3.5) * k });
      alive++;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.t += dt;
      const q = p.t / p.T;
      if (q >= 1) {
        kill(i);
        continue;
      }
      const r = p.r * (0.6 + 1.5 * q);
      p.s.width = p.s.height = r * 2;
      p.s.position.set((p.dx * q + Math.sin(now * 0.003 + p.dx) * 5 * q) * k, -q * (58 + step * 14) * k);
      p.s.alpha = (step ? 0.88 : 0.62) * Math.min(1, q * 6) * (1 - q);
    }
  });
  function off() {
    free();
    stop();
    while (list.length) kill(0);
    drop();
  }
  const free = stage.onGone(off);
  return { off, step: (n) => (step = n) };
}
export const steam4 = (stage: Stage4, at: P4, o: { z?: number; size?: number } = {}): Fx4 => smoke4(stage, at, { ...o, step: 0 });

/* ------------------------------------------------------------ 匂いの帯（店から、道に沿って流れてくる） */

/** 帯の点の細かさ（単位） */
const GRAIN = 8;
/**
 * 匂いの帯。`path` は**店から**主人公の側への道の点の並び。帯は店で太く、先へ細く消える。店が画面の外でも、
 * 帯は道の上に乗っているので、画面のふちから流れこんで見える
 * @param o `color` 店ごとの色・`up` 地面からの高さ・`w` 太さ
 */
export function scent4(stage: Stage4, path: readonly P4[], o: { color: number; up?: number; w?: number } ): Fx4 & { path: (p: readonly P4[]) => void; strength: (v: number) => void } {
  const up = o.up ?? 34;
  const W = o.w ?? 17;
  const g = new Graphics();
  const drop = stage.put(g, "over");
  let pts: { x: number; y: number; d: number }[] = [];
  let L = 0;
  let power = 1;
  let drawn = "";
  const set = (p: readonly P4[]) => {
    pts = [];
    L = 0;
    drawn = "";
    /* 細かい点に割り直し、角を丸める（折れた帯は、板に見える） */
    const raw: P4[] = [];
    for (let i = 0; i < p.length - 1; i++) {
      const n = Math.max(1, Math.ceil(Math.hypot(p[i + 1].x - p[i].x, p[i + 1].y - p[i].y) / GRAIN));
      for (let k = 0; k < n; k++) raw.push({ x: p[i].x + ((p[i + 1].x - p[i].x) * k) / n, y: p[i].y + ((p[i + 1].y - p[i].y) * k) / n });
    }
    if (p.length) raw.push(p[p.length - 1]);
    for (let r = 0; r < 26; r++) for (let i = 1; i < raw.length - 1; i++) raw[i] = { x: (raw[i - 1].x + raw[i].x * 2 + raw[i + 1].x) / 4, y: (raw[i - 1].y + raw[i].y * 2 + raw[i + 1].y) / 4 };
    /* 先は、くるりと巻く（匂いの絵の形。どちらが先かが、止めた画でも分かる） */
    const e = raw[raw.length - 1];
    const b = raw[raw.length - 4];
    if (e && b) {
      const way = e.x < b.x ? -1 : 1;
      let a = Math.atan2(e.y - b.y, e.x - b.x);
      let { x, y } = e;
      for (let k = 0; k < 15; k++) {
        a -= way * (0.16 + k * 0.035);
        x += Math.cos(a) * 7;
        y += Math.sin(a) * 7;
        raw.push({ x, y });
      }
    }
    raw.forEach((q, i) => {
      if (i) L += Math.hypot(q.x - raw[i - 1].x, q.y - raw[i - 1].y);
      pts.push({ ...q, d: L });
    });
  };
  set(path);
  function draw(t: number, lite: boolean) {
    g.clear();
    if (pts.length < 6) return;
    /* 2本の帯が、よじれながら流れる。軽い段は1本 */
    for (const lane of lite ? [0] : [1, 0]) {
      const mid = pts.map((p, i) => {
        const q = pts[Math.min(i + 1, pts.length - 1)];
        const o0 = pts[Math.max(i - 1, 0)];
        const l = Math.hypot(q.x - o0.x, q.y - o0.y) || 1;
        const f = p.d / L;
        /* 先の巻いた所は、揺らさない */
        const calm = Math.min(1, (L - p.d) / 130);
        const wave = (Math.sin(p.d * 0.026 - t * 2.4 + lane * 2.6) * (9 + 5 * lane) + lane * 9) * calm;
        const nx = -(q.y - o0.y) / l;
        const ny = (q.x - o0.x) / l;
        /* 店で太く、先で細い。両端はとがらせる */
        const w = W * (lane ? 0.4 : 0.8) * (1 - 0.6 * f) * Math.min(1, p.d / 50) ** 0.7 * Math.min(1, (L - p.d) / 90) ** 0.6 * (0.82 + 0.18 * Math.sin(p.d * 0.04 - t * 3 + lane));
        return { x: p.x + nx * wave, y: p.y - up + ny * wave, nx, ny, w };
      });
      const ribbon = (k: number, dy = 0) => {
        const out: number[] = [];
        for (const m of mid) out.push(m.x + m.nx * m.w * k, m.y + m.ny * m.w * k + dy);
        for (let i = mid.length - 1; i >= 0; i--) out.push(mid[i].x - mid[i].nx * mid[i].w * k, mid[i].y - mid[i].ny * mid[i].w * k + dy);
        return out;
      };
      /* 外のにじみ → 帯 → 上の明るい面（硬いふちを付けない） */
      g.poly(ribbon(1.55)).fill({ color: o.color, alpha: 0.2 * power });
      g.poly(ribbon(1)).fill({ color: o.color, alpha: (lane ? 0.55 : 0.6) * power });
      g.poly(ribbon(0.42, -W * 0.16)).fill({ color: 0xffffff, alpha: 0.5 * power });
      if (lite) continue;
      /* 帯の中を先へ走る、明るい粒（どちらへ流れているか） */
      for (let k = 0; k < L; k += 105) {
        const at = (k + t * 130 + lane * 50) % L;
        const m = mid[pts.findIndex((p) => p.d >= at)];
        if (m) g.circle(m.x, m.y, 1.2 + m.w * 0.26).fill({ color: 0xffffff, alpha: 0.9 * power });
      }
    }
  }
  const stop = stage.tick((_dt, now, lite) => {
    if (g.destroyed) return stop();
    if (!lite) return draw(now / 1000, false);
    /* 軽い段: 1枚だけ描いて、動かさない */
    const key = `${power}:${pts.length}:${pts[0]?.x}`;
    if (key !== drawn) draw(0.4, true);
    drawn = key;
  });
  return {
    path: set,
    strength: (v) => (power = clamp(v)),
    off() {
      stop();
      drop();
    },
  };
}

/* ------------------------------------------------------------ 灯り（窓・足元の光。どの端末でも出す） */

/**
 * 窓の灯りと、足元に落ちる光。
 * @param at 足元の光のまん中
 * @param o `windows` 窓の矩形（世界の点。左上と大きさ）・`r` 足元の光の半径・`color`・`z` 窓の前後（店の `y` より少し大きく）
 */
export function lamp4(stage: Stage4, at: P4, o: { windows?: readonly { x: number; y: number; w: number; h: number }[]; r?: number; color?: number; z?: number } = {}): Fx4 & { power: (v: number) => void } {
  const color = o.color ?? 0xffc45a;
  const r = o.r ?? 62;
  const pool = puffAt(r, color, 0.7);
  pool.height = r * 0.86;
  pool.position.set(at.x, at.y);
  const offs = [stage.put(pool, "under")];
  let win: Container | null = null;
  if (o.windows?.length) {
    win = new Container();
    for (const w of o.windows) {
      const halo = puffAt(Math.max(w.w, w.h), color, 0.75);
      halo.position.set(w.x + w.w / 2, w.y + w.h / 2);
      win.addChild(halo, new Graphics().roundRect(w.x, w.y, w.w, w.h, 2).fill({ color: 0xffe6a3, alpha: 0.72 }));
    }
    offs.push(stage.put(win, "things", o.z ?? at.y + 0.1));
  }
  let to = 1;
  let v = 0;
  const stop = stage.tick((dt, now, _lite, calm) => {
    if (pool.destroyed) return stop();
    v = calm ? to : v + (to - v) * (1 - Math.exp(-dt * 7));
    const f = calm ? 1 : 0.94 + 0.06 * Math.sin(now * 0.004 + at.x);
    pool.alpha = 0.7 * v * f;
    if (win && !win.destroyed) win.alpha = v * f;
  });
  return {
    power: (n) => (to = clamp(n)),
    off() {
      stop();
      for (const f of offs) f();
    },
  };
}

/* ------------------------------------------------------------ 影（人・名所の、色を持たない形） */

/** 足元の影（柔らかい楕円。どの端末でも出す） */
export function shade4(stage: Stage4, at: P4, rx: number, ry: number, alpha = 0.34): Fx4 {
  const s = puffAt(rx, 0x39425f, alpha);
  s.width = rx * 2.3;
  s.height = ry * 2.3;
  s.position.set(at.x, at.y);
  return { off: stage.put(s, "under") };
}

/* ------------------------------------------------------------ 光の粒（弧で飛ぶ・ぱっと散る・きらめく） */

const star = (g: Graphics, r: number, color: number) => g.star(0, 0, 4, r, r * 0.34).fill(color).stroke({ color: 0xffffff, width: r * 0.16, alpha: 0.9 });

/**
 * 光の粒が、a から b へ弧を描いて飛ぶ（手に入れた・届いた）。
 * @param o `n` 粒の数・`color`・`up` 弧の高さ・`s` 長さ（秒）
 */
export function arc4(stage: Stage4, a: P4, b: P4, o: { n?: number; color?: number; up?: number; s?: number; onEnd?: () => void } = {}): Fx4 {
  const T = o.s ?? 0.62;
  const want = o.n ?? 9;
  const n = stage.lite() ? Math.min(5, want, Math.max(1, LITE_MAX4 - alive)) : want;
  const box = new Container();
  const drop = stage.put(box, "over");
  const list = Array.from({ length: n }, (_, i) => {
    const g = star(new Graphics(), 7 - (i % 3), i % 2 ? 0xffffff : (o.color ?? 0xffd34d));
    g.visible = false;
    box.addChild(g);
    return { g, t: -i * 0.045 };
  });
  alive += n;
  let over = false;
  const stop = stage.tick((dt, _now, _lite, calm) => {
    let left = 0;
    for (const p of list) {
      p.t += dt;
      const q = p.t / T;
      if (box.destroyed || q >= 1) {
        if (!box.destroyed) p.g.visible = false;
        continue;
      }
      left++;
      if (q < 0) continue;
      p.g.visible = true;
      /* 動きを減らす設定では、着く所で光って消える */
      const e = calm ? 1 : q * q * (3 - 2 * q);
      p.g.position.set(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e - (calm ? 0 : Math.sin(q * Math.PI) * (o.up ?? 60)));
      p.g.rotation = calm ? 0 : q * 5;
      p.g.alpha = q > 0.8 ? (1 - q) / 0.2 : 1;
    }
    if (!left) off();
  });
  function off() {
    if (over) return;
    over = true;
    alive -= n;
    free();
    stop();
    drop();
    if (!cut) o.onEnd?.();
  }
  let cut = false;
  const free = stage.onGone(() => {
    cut = true;
    off();
  });
  return { off };
}

/** ぱっと散る粒（当たり・できあがり・焦げの火の粉） */
export function burst4(stage: Stage4, at: P4, o: { n?: number; color?: number; r?: number } = {}): Fx4 {
  const want = o.n ?? 12;
  const n = stage.lite() ? Math.min(6, want, Math.max(1, LITE_MAX4 - alive)) : want;
  const box = new Container();
  box.position.set(at.x, at.y);
  const drop = stage.put(box, "over");
  const R = o.r ?? 46;
  const list = Array.from({ length: n }, (_, i) => {
    const g = star(new Graphics(), 6.5 - (i % 3) * 1.2, i % 3 ? (o.color ?? 0xffd34d) : 0xffffff);
    box.addChild(g);
    return { g, a: (i / n) * TAU + Math.random() * 0.4, r: R * (0.7 + Math.random() * 0.5) };
  });
  alive += n;
  let t = 0;
  let over = false;
  const stop = stage.tick((dt, _now, _lite, calm) => {
    t += dt;
    const q = t / 0.6;
    if (q >= 1 || box.destroyed) return off();
    const e = calm ? 0.7 : 1 - (1 - q) ** 3;
    for (const p of list) {
      p.g.position.set(Math.cos(p.a) * p.r * e, Math.sin(p.a) * p.r * e * 0.8 + (calm ? 0 : 22 * q * q));
      p.g.alpha = 1 - q;
    }
  });
  function off() {
    if (over) return;
    over = true;
    alive -= n;
    free();
    stop();
    drop();
  }
  const free = stage.onGone(off);
  return { off };
}

/** きらめき（まわりで順に光る。きらめく影・珍しい店）。`gap` は、まん中から左右へ空ける幅（顔や皿の上で光らせない） */
export function twinkle4(stage: Stage4, at: P4, o: { w: number; h: number; n?: number; color?: number; gap?: number }): Fx4 {
  const n = stage.lite() ? 3 : (o.n ?? 6);
  const box = new Container();
  box.position.set(at.x, at.y);
  const drop = stage.put(box, "over");
  const list = Array.from({ length: n }, (_, i) => {
    const g = star(new Graphics(), 8, o.color ?? 0xffe27a);
    const [side, gap] = [Math.sin(i * 2.4), o.gap ?? 0];
    g.position.set(side * (o.w * 0.5 - gap) + (side < 0 ? -gap : gap), -o.h * (0.15 + 0.8 * ((i * 0.618) % 1)));
    box.addChild(g);
    return g;
  });
  alive += n;
  let over = false;
  const stop = stage.tick((_dt, now, _lite, calm) => {
    if (box.destroyed) return off();
    list.forEach((g, i) => {
      const v = calm ? (i % 2 ? 0.6 : 1) : Math.max(0, Math.sin(now * 0.0036 + i * 1.9));
      g.scale.set(0.35 + 0.75 * v);
      g.alpha = v;
    });
  });
  function off() {
    if (over) return;
    over = true;
    alive -= n;
    free();
    stop();
    drop();
  }
  const free = stage.onGone(off);
  return { off };
}

/* ------------------------------------------------------------ 霧（2枚をずらして流す） */

/**
 * 霧。`box` の中を、柔らかい雲の2段が、ちがう速さで横へ流れる。軽い段は止めた1枚。
 * @param o `alpha` 濃さ・`color`・`layer`（既定 `over`）
 */
export function fog4(stage: Stage4, box: { x: number; y: number; w: number; h: number }, o: { alpha?: number; color?: number; layer?: "things" | "over"; z?: number } = {}): Fx4 & { alpha: (v: number) => void } {
  const root = new Container();
  const drop = stage.put(root, o.layer ?? "over", o.z);
  const rows: { p: Sprite; x: number; span: number; v: number }[] = [];
  const lite = stage.lite();
  for (const lane of lite ? [0] : [0, 1]) {
    const r = box.h * (lane ? 0.42 : 0.56);
    const step = r * 1.05;
    const n = Math.ceil(box.w / step) + 1;
    for (let i = 0; i < n; i++) {
      const p = puffAt(r, o.color ?? 0xf2f6fb, 0.9);
      p.width = r * 2.9;
      p.height = r * 1.7;
      p.position.set(box.x + i * step - step / 2, box.y + box.h * (lane ? 0.34 : 0.62) + Math.sin(i * 1.7 + lane) * r * 0.22);
      root.addChild(p);
      rows.push({ p, x: i * step, span: n * step, v: lane ? -13 : 9 });
    }
  }
  let to = o.alpha ?? 0.9;
  let a = 0;
  const stop = stage.tick((dt, now, _l, calm) => {
    if (root.destroyed) return stop();
    a = calm ? to : a + (to - a) * (1 - Math.exp(-dt * 4));
    root.alpha = a;
    if (lite || calm) return;
    for (const r of rows) {
      const x = (((r.x + (now / 1000) * r.v) % r.span) + r.span) % r.span;
      r.p.x = box.x + x - (r.span - box.w) / 2;
      /* 端から端へ回るところは、薄くなってから */
      r.p.alpha = 0.9 * Math.min(1, (Math.min(x, r.span - x) / r.span) * 7);
    }
  });
  return {
    alpha: (v) => (to = clamp(v)),
    off() {
      stop();
      drop();
    },
  };
}

/* ------------------------------------------------------------ 置いた所の輪（狙い・呼びかけ） */

/** 地面の輪（広がって消えるのをくり返す。動きを減らす設定では止めた輪）。合図なのでどの端末でも出す */
export function ripple4(stage: Stage4, at: P4, o: { color?: number; r?: number } = {}): Fx4 {
  const g = new Graphics();
  g.position.set(at.x, at.y);
  const drop = stage.put(g, "under");
  const R = o.r ?? 34;
  const stop = stage.tick((_dt, now, _lite, calm) => {
    if (g.destroyed) return stop();
    g.clear();
    for (const k of calm ? [0.6] : [0, 0.5]) {
      const p = calm ? k : (now / 1300 + k) % 1;
      g.ellipse(0, 0, R * (0.35 + 0.75 * p), R * 0.42 * (0.35 + 0.75 * p)).stroke({ color: o.color ?? 0xffd34d, width: 3.4, alpha: calm ? 0.9 : 1 - p });
    }
  });
  return {
    off() {
      stop();
      drop();
    },
  };
}
