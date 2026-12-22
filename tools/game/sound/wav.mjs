/** WAV（16bit）の読み書きと、波形を測る関数。音の道具と自己テストが使う */
import { readFileSync, writeFileSync } from "node:fs";

/**
 * 書く
 * @param {string} file 先
 * @param {Float32Array[]} ch 左右（1本ならモノラル）
 * @param {number} sr 標本化
 */
export function writeWav(file, ch, sr) {
  const n = ch[0].length;
  const c = ch.length;
  const b = Buffer.alloc(44 + n * c * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * c * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(c, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * c * 2, 28);
  b.writeUInt16LE(c * 2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(ch[k][i] * 32767))), 44 + (i * c + k) * 2);
  writeFileSync(file, b);
}

/** 読む（16bit の PCM だけ） */
export function readWav(file) {
  const b = readFileSync(file);
  let p = 12;
  let c = 1;
  let sr = 44100;
  while (p < b.length - 8) {
    const id = b.toString("latin1", p, p + 4);
    const len = b.readUInt32LE(p + 4);
    if (id === "fmt ") {
      if (b.readUInt16LE(p + 22) !== 16) throw new Error(`${file}: 16bit の WAV ではない`);
      c = b.readUInt16LE(p + 10);
      sr = b.readUInt32LE(p + 12);
    } else if (id === "data") {
      const n = Math.floor(Math.min(len, b.length - p - 8) / (2 * c));
      const ch = Array.from({ length: c }, () => new Float32Array(n));
      for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) ch[k][i] = b.readInt16LE(p + 8 + (i * c + k) * 2) / 32768;
      return { ch, sr };
    }
    p += 8 + len + (len & 1);
  }
  throw new Error(`${file}: data が無い`);
}

export const db = (x) => 20 * Math.log10(Math.max(1e-6, x));
export const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0); // NaN が1つでも在れば NaN（外れとして出る）

/** 高速フーリエ変換（2のべき。その場で） */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(w * k);
        const s = Math.sin(w * k);
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b] * c - im[b] * s;
        const xi = re[b] * s + im[b] * c;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
}

/** 強さの分布（2乗）。`n` は2のべき。足りない分は 0 で埋める */
export function power(x, sr, n = 0) {
  const size = n || 2 ** Math.ceil(Math.log2(Math.max(4096, x.length)));
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < Math.min(size, x.length); i++) re[i] = x[i];
  fft(re, im);
  const p = new Float64Array(size / 2);
  for (let i = 0; i < p.length; i++) p[i] = re[i] ** 2 + im[i] ** 2;
  return { p, hz: sr / size };
}

/** スペクトルの中心（強さの重みつき平均の Hz） */
export function centroid(x, sr) {
  const { p, hz } = power(x, sr);
  let a = 0;
  let b = 0;
  for (let i = 1; i < p.length; i++) {
    a += p[i] * i * hz;
    b += p[i];
  }
  return b ? a / b : 0;
}
/** [lo, hi] の帯に入っている強さの割合（0〜1） */
export function share(x, sr, lo, hi) {
  const { p, hz } = power(x, sr);
  let a = 0;
  let b = 0;
  for (let i = 1; i < p.length; i++) {
    b += p[i];
    if (i * hz >= lo && i * hz <= hi) a += p[i];
  }
  return b ? a / b : 0;
}
/** `hz` のまわり ±`k`（割合）でいちばん強い所の Hz と、いちばん強い山に対する dB */
export function near(x, sr, hz, k = 0.06) {
  const { p, hz: step } = power(x, sr, 2 ** Math.max(15, Math.ceil(Math.log2(x.length))));
  let top = 0;
  let at = 0;
  let all = 0;
  for (let i = 1; i < p.length; i++) {
    all = Math.max(all, p[i]);
    if (Math.abs(i * step - hz) <= hz * k && p[i] > top) {
      top = p[i];
      at = i * step;
    }
  }
  return { hz: at, db: 10 * Math.log10(top / all) };
}
/** いちばん強い高さ */
export function tallest(x, sr, lo = 40, hi = 12000) {
  const { p, hz } = power(x, sr, 2 ** Math.max(15, Math.ceil(Math.log2(x.length))));
  let at = 0;
  for (let i = Math.ceil(lo / hz); i < Math.min(p.length, hi / hz); i++) if (!at || p[i] > p[at]) at = i;
  return at * hz;
}

/**
 * まとまりの大きさ（LUFS。ITU-R BS.1770 の門つき。400ms の窓・100ms ずつ）
 * @param {Float32Array[]} ch 左右
 * @param {number} sr 標本化
 * @param {(sr: number) => (x: number) => number} kWeight 重み
 * @return {number} LUFS
 */
export function lufs(ch, sr, kWeight) {
  const hop = Math.round(sr * 0.1);
  const n = Math.floor(ch[0].length / hop);
  const q = new Float64Array(n);
  for (const c of ch) {
    const f = kWeight(sr);
    for (let i = 0; i < n * hop; i++) q[Math.floor(i / hop)] += f(c[i]) ** 2 / hop;
  }
  const w = [];
  for (let i = 0; i + 4 <= n; i++) w.push((q[i] + q[i + 1] + q[i + 2] + q[i + 3]) / 4);
  const l = (v) => -0.691 + 10 * Math.log10(v + 1e-12);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
  const a = w.filter((v) => l(v) > -70);
  if (!a.length) return -120;
  const gate = l(mean(a)) - 10;
  return l(mean(a.filter((v) => l(v) > gate)));
}
