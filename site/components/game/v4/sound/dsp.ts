/**
 * **音をその場で作る計算。** ブラウザの部品を使わない純粋な関数だけ（数の列を返す）。
 *
 * 音のファイルを1つも読まずに鳴らすため、波形を端末の中で作る。`OscillatorNode` などを並べて鳴らさないのは、鳴らす前に
 * 数で確かめるため。ここの関数は Node でも同じ数の列を返すので、長さ・山・大きさ・割れ・ぷつ音・高さを、書き出した波形で
 * 測れる（`site/selftest/gamev4_sound_selftest.mjs`・`tools/game/sound/measure.mjs`）。乱れの種は表に書いて固定する。
 *
 * 長い輪（まわりの音）は作るのに時間がかかるので、途中で手を止められる形（ジェネレーター）にしてある。`bank.ts` の
 * `makeSync` は一気に、`Bank` は画面の手が空いたときに少しずつ進める。
 */

/** 高さ。1つの数か、[始め, 終わり]（指数で滑る）か、[時刻の割合, Hz] の列 */
export type Hz = number | readonly [number, number] | readonly (readonly [number, number])[];

type Common = {
  /** 始まり（ミリ秒） */
  at?: number;
  /** 長さ（ミリ秒。無ければ音の終わりまで） */
  ms?: number;
  /** 立ち上がり（ミリ秒） */
  a?: number;
  /** 減りの時定数（ミリ秒。無ければ減らない） */
  tau?: number;
  /** 終わりの絞り（ミリ秒。無ければ 4） */
  r?: number;
  /** 大きさ（音の中での割合） */
  g?: number;
};
export type Part =
  /** 音程のある音。`h` は倍音 [倍率, 大きさ, 減りの倍率]。`loose` は種ごとの高さと大きさのばらつき */
  | (Common & { k: "tone"; hz: Hz; h?: readonly (readonly [number, number, number?])[]; loose?: number; vib?: readonly [number, number] })
  /** 雑音。`band` は通す帯。`am` は揺れ [Hz, 深さ] */
  | (Common & { k: "noise"; band: readonly [number, number]; am?: readonly [number, number] })
  /** 粒。`n` 個の短い雑音を、前寄りに散らす（`even` なら等しい間隔） */
  | (Common & { k: "grains"; n: number; band: readonly [number, number]; len: readonly [number, number]; even?: boolean })
  /** 言葉に聞こえない人の声のざわめき。`n` 人 */
  | (Common & { k: "crowd"; n: number })
  /** 水の泡。1秒に `n` 個の、上へ滑る短い音 */
  | (Common & { k: "bubbles"; n: number; band: readonly [number, number] });

export type Spec = {
  /** 長さ（ミリ秒） */
  ms: number;
  parts: readonly Part[];
  /** 乱れの種 */
  seed?: number;
  /** 輪にする（終わりと始めを重ねて、つなぎ目を消す） */
  loop?: boolean;
  /** 小さい部屋の響きを足す割合（楽器の音だけ） */
  room?: number;
};

type Step = Generator<void, void, void>;
const TAU = Math.PI * 2;
const SLICE = 8191;

/** 種の決まった乱数（mulberry32） */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2次のフィルター（RBJ の式）。1サンプルずつ通す */
export function biquad(type: "lp" | "hp" | "bp", hz: number, q: number, sr: number): (x: number) => number {
  const w = (TAU * Math.min(hz, sr * 0.46)) / sr;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  const b = type === "lp" ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === "hp" ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [al, 0, -al];
  return df2([b[0] / a0, b[1] / a0, b[2] / a0], [(-2 * c) / a0, (1 - al) / a0]);
}
function df2(b: readonly number[], a: readonly number[]): (x: number) => number {
  const [b0, b1, b2] = b;
  const [a1, a2] = a;
  let z1 = 0;
  let z2 = 0;
  return (x) => {
    const y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    return y;
  };
}

/** 帯だけを通す（上下とも 24dB/oct） */
function band(lo: number, hi: number, sr: number): (x: number) => number {
  const f = [biquad("hp", lo, 0.54, sr), biquad("hp", lo, 1.31, sr), biquad("lp", hi, 0.54, sr), biquad("lp", hi, 1.31, sr)];
  return (x) => f[3](f[2](f[1](f[0](x))));
}

/** 高さの列を、時刻の割合 u の Hz にする */
function hzAt(hz: Hz, u: number): number {
  if (typeof hz === "number") return hz;
  if (typeof hz[0] === "number") {
    const [a, b] = hz as readonly [number, number];
    return a * (b / a) ** u;
  }
  const p = hz as readonly (readonly [number, number])[];
  let i = 0;
  while (i < p.length - 2 && u > p[i + 1][0]) i++;
  const f = Math.max(0, Math.min(1, (u - p[i][0]) / (p[i + 1][0] - p[i][0])));
  return p[i][1] * (p[i + 1][1] / p[i][1]) ** f;
}

/** 立ち上がり・減り・終わりの絞り（終わりは必ず 0 へ下ろす。切り口のぷつ音を出さない） */
function envelope(p: Common, n: number, sr: number): (i: number) => number {
  const a = Math.max(1, ((p.a ?? 1) / 1000) * sr);
  const k = p.tau ? Math.exp(-1000 / (p.tau * sr)) : 1;
  const end = Math.min(n * 0.4, ((p.r ?? 4) / 1000) * sr);
  let e = p.g ?? 1;
  return (i) => {
    const up = i < a ? 0.5 - 0.5 * Math.cos((Math.PI * i) / a) : 1;
    const down = i > n - end ? 0.5 - 0.5 * Math.cos((Math.PI * (n - 1 - i)) / end) : 1;
    const v = e * up * Math.max(0, down);
    if (i >= a) e *= k;
    return v;
  };
}

function* tone(out: Float32Array, from: number, n: number, p: Extract<Part, { k: "tone" }>, sr: number, r: () => number): Step {
  const off = p.loose ? 1 + p.loose * (r() * 2 - 1) : 1;
  const top = (p.g ?? 1) * (p.loose ? 0.75 + 0.25 * r() : 1);
  for (const [mul, g, dk = 1] of p.h ?? [[1, 1]]) {
    const env = envelope({ ...p, tau: p.tau ? p.tau * dk : undefined, g: top * g }, n, sr);
    let ph = 0;
    let w = (TAU * hzAt(p.hz, 0) * off * mul) / sr;
    if (w * sr > Math.PI * sr * 0.95) continue; /* 出せない高さの倍音は作らない */
    const glide = typeof p.hz !== "number" || !!p.vib;
    for (let i = 0; i < n; i++) {
      if (glide && (i & 15) === 0) {
        const v = p.vib ? 1 + p.vib[1] * Math.min(1, i / (0.25 * sr)) * Math.sin((TAU * p.vib[0] * i) / sr) : 1;
        w = (TAU * hzAt(p.hz, i / n) * off * mul * v) / sr;
      }
      out[from + i] += Math.sin(ph) * env(i);
      ph += w;
      if (ph > TAU) ph -= TAU;
      if ((i & SLICE) === SLICE) yield;
    }
  }
}

function* noise(out: Float32Array, from: number, n: number, p: Extract<Part, { k: "noise" }>, sr: number, r: () => number): Step {
  const f = band(p.band[0], p.band[1], sr);
  const env = envelope(p, n, sr);
  for (let i = -256; i < 0; i++) f(r() * 2 - 1); /* フィルターの立ち上がりを捨てる */
  for (let i = 0; i < n; i++) {
    const am = p.am ? 1 - p.am[1] * (0.5 + 0.5 * Math.cos((TAU * p.am[0] * i) / sr)) : 1;
    out[from + i] += f(r() * 2 - 1) * env(i) * am * 2;
    if ((i & SLICE) === SLICE) yield;
  }
}

function* grains(out: Float32Array, from: number, n: number, p: Extract<Part, { k: "grains" }>, sr: number, r: () => number): Step {
  const lift = ((p.a ?? 1) / 1000) * sr;
  for (let j = 0; j < p.n; j++) {
    const len = Math.max(8, Math.round(((p.len[0] + (p.len[1] - p.len[0]) * r()) / 1000) * sr));
    const u = p.even ? j / p.n : ((j + r()) / p.n) ** 1.25;
    const s = Math.min(n - len, Math.round(u * (n - len)));
    /* 高さは帯の中で散らす（対数で等しく）。1粒ずつ違う高さなので、砂や雪が砕ける音になる */
    const hz = p.band[0] * (p.band[1] / p.band[0]) ** (0.12 + 0.76 * r());
    const f = biquad("bp", hz, 3, sr);
    const g = (p.g ?? 1) * (0.45 + 0.55 * r()) * Math.min(1, (s + len * 0.5) / lift) * (p.tau ? Math.exp((-1000 * s) / (p.tau * sr)) : 1);
    for (let i = 0; i < len; i++) {
      const e = Math.abs(Math.sin((Math.PI * i) / (len - 1))) ** 1.5;
      out[from + s + i] += f(r() * 2 - 1) * e * g * 3;
    }
    if ((j & 15) === 15) yield;
  }
}

/** 1人ずつ: 声の高さのパルスを2つの共鳴に通し、音節の速さ（1秒に3〜5回）で開け閉めする。言葉にはならない */
function* crowd(out: Float32Array, from: number, n: number, p: Extract<Part, { k: "crowd" }>, sr: number, r: () => number): Step {
  const g = (p.g ?? 1) / Math.sqrt(p.n);
  for (let v = 0; v < p.n; v++) {
    const f0 = 95 + 150 * r();
    const f1 = biquad("bp", 380 + 320 * r(), 4, sr);
    const f2 = biquad("bp", 950 + 500 * r(), 6, sr);
    let ph = r();
    let hz = f0;
    let open = 0;
    let want = 0;
    let left = Math.round(r() * sr * 0.4);
    const near = 0.35 + 0.65 * r();
    for (let i = 0; i < n; i++) {
      if (left-- <= 0) {
        /* 話す・息を継ぐ を行き来する */
        want = r() < 0.72 ? 0.35 + 0.65 * r() : 0;
        hz = f0 * (0.86 + 0.32 * r());
        left = Math.round(sr * (want ? 0.09 + 0.17 * r() : 0.15 + 0.6 * r()));
      }
      open += (want - open) * (30 / sr);
      ph += hz / sr;
      if (ph >= 1) ph -= 1;
      const src = (ph < 0.12 ? 1 - ph / 0.06 : -0.02) + (r() - 0.5) * 0.12;
      out[from + i] += (f1(src) + 0.5 * f2(src)) * open * near * g;
      if ((i & SLICE) === SLICE) yield;
    }
  }
}

function* bubbles(out: Float32Array, from: number, n: number, p: Extract<Part, { k: "bubbles" }>, sr: number, r: () => number): Step {
  const count = Math.round((p.n * n) / sr);
  for (let j = 0; j < count; j++) {
    const len = Math.round(sr * (0.018 + 0.05 * r()));
    const s = Math.floor(r() * Math.max(1, n - len));
    const hz = p.band[0] * (p.band[1] / p.band[0]) ** r();
    const up = 1.1 + 0.5 * r();
    const g = (p.g ?? 1) * (0.2 + 0.8 * r() ** 2);
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const u = i / (len - 1);
      out[from + s + i] += Math.sin(ph) * Math.sin(Math.PI * Math.sqrt(u)) * (1 - u) * g;
      ph += (TAU * hz * up ** u) / sr;
    }
    if ((j & 31) === 31) yield;
  }
}

/** 小さい部屋の響き（櫛形4本と、散らす2段）。長さは音の `ms` の中に収める */
function* room(out: Float32Array, wet: number, sr: number): Step {
  const n = out.length;
  const sum = new Float32Array(n);
  for (const [sec, fb] of [[0.0297, 0.74], [0.0371, 0.72], [0.0411, 0.7], [0.0437, 0.68]] as const) {
    const d = Math.round(sec * sr);
    const buf = new Float32Array(d);
    let lp = 0;
    for (let i = 0, k = 0; i < n; i++) {
      const y = buf[k];
      lp += (y - lp) * 0.55;
      buf[k] = out[i] + lp * fb;
      sum[i] += y * 0.25;
      if (++k === d) k = 0;
      if ((i & SLICE) === SLICE) yield;
    }
  }
  for (const sec of [0.005, 0.0017]) {
    const d = Math.round(sec * sr);
    const buf = new Float32Array(d);
    for (let i = 0, k = 0; i < n; i++) {
      const y = buf[k] - 0.7 * sum[i];
      buf[k] = sum[i] + 0.7 * y;
      sum[i] = y;
      if (++k === d) k = 0;
    }
  }
  const end = Math.round(0.08 * sr);
  for (let i = 0; i < n; i++) out[i] += sum[i] * wet;
  for (let i = 0; i < end; i++) out[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / end);
}

/** 音1つを、途中で手を止められる形で作る。最後に返すのが波形 */
export function* render(spec: Spec, sr: number): Generator<void, Float32Array, void> {
  const len = Math.max(1, Math.round((spec.ms / 1000) * sr));
  const lap = spec.loop ? Math.round(0.25 * sr) : 0;
  const all = new Float32Array(len + lap);
  const r = rng(spec.seed ?? 1);
  for (const p of spec.parts) {
    const from = Math.min(len - 1, Math.round(((p.at ?? 0) / 1000) * sr));
    const n = p.ms ? Math.min(all.length - from, Math.round((p.ms / 1000) * sr)) : all.length - from;
    if (p.k === "tone") yield* tone(all, from, n, p, sr, r);
    else if (p.k === "noise") yield* noise(all, from, n, p, sr, r);
    else if (p.k === "grains") yield* grains(all, from, n, p, sr, r);
    else if (p.k === "crowd") yield* crowd(all, from, n, p, sr, r);
    else yield* bubbles(all, from, n, p, sr, r);
    yield;
  }
  if (spec.room) yield* room(all, spec.room, sr);
  if (!lap) return all;
  /* 輪のつなぎ目: 余分に作った終わりを、頭へ重ねる（雑音どうしなので、2乗の和が 1 の重み） */
  const out = all.slice(0, len);
  for (let i = 0; i < lap; i++) {
    const u = (i / lap) * (Math.PI / 2);
    out[i] = all[i] * Math.sin(u) + all[len + i] * Math.cos(u);
  }
  return out;
}


/* ---------------------------------------------------------------- 大きさの物差し */

/** K特性（耳の感じ方の重み。ITU-R BS.1770 の2段。どの標本化でも同じ形になる式） */
export function kWeight(sr: number): (x: number) => number {
  const K1 = Math.tan((Math.PI * 1681.974450955533) / sr);
  const Q1 = 0.7071752369554196;
  const Vh = 10 ** (3.999843853973347 / 20);
  const Vb = Vh ** 0.4996667741545416;
  const a0 = 1 + K1 / Q1 + K1 * K1;
  const shelf = df2(
    [(Vh + (Vb * K1) / Q1 + K1 * K1) / a0, (2 * (K1 * K1 - Vh)) / a0, (Vh - (Vb * K1) / Q1 + K1 * K1) / a0],
    [(2 * (K1 * K1 - 1)) / a0, (1 - K1 / Q1 + K1 * K1) / a0],
  );
  const K2 = Math.tan((Math.PI * 38.13547087602444) / sr);
  const Q2 = 0.5003270373238773;
  const c0 = 1 + K2 / Q2 + K2 * K2;
  const high = df2([1, -2, 1], [(2 * (K2 * K2 - 1)) / c0, (1 - K2 / Q2 + K2 * K2) / c0]);
  return (x) => high(shelf(x));
}

/**
 * 大きさ（dBFS。K特性）を、途中で手を止められる形で測る
 * @param x 波形
 * @param sr 標本化
 * @param winMs 窓（ミリ秒）。渡すと、その窓で測ったいちばん大きい所。0 なら全体の平均
 * @return dBFS（無音は −120）
 */
export function* loudness(x: Float32Array, sr: number, winMs = 0): Generator<void, number, void> {
  const f = kWeight(sr);
  const win = winMs ? Math.max(1, Math.round((winMs / 1000) * sr)) : x.length;
  const q = winMs ? new Float64Array(x.length) : null;
  let sum = 0;
  let top = 0;
  for (let i = 0; i < x.length; i++) {
    const y = f(x[i]) ** 2;
    sum += y;
    if (q) {
      q[i] = y;
      if (i >= win) sum -= q[i - win];
      if (sum > top) top = sum;
    }
    if ((i & SLICE) === SLICE) yield;
  }
  return Math.max(-120, 10 * Math.log10((q ? top : sum) / win + 1e-12));
}
/** `loudness` を一気に測る */
export function loud(x: Float32Array, sr: number, winMs = 0): number {
  const g = loudness(x, sr, winMs);
  for (;;) {
    const s = g.next();
    if (s.done) return s.value;
  }
}
/** 短い音の大きさを測る窓（ミリ秒） */
export const LOUD_MS = 50;
