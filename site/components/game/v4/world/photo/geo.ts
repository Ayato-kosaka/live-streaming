/**
 * **塔からの眺めの、置き場と合図の数。**（VU-97。描き手も画面も知らない関数だけ。`site/selftest/gamev4_photo_selftest.mjs`）
 *
 * 長さは島の枠の中の px。影の場所（0〜1）と、撮るときの枠の通り道は口が決める。ここは、それを画面のどこに描くかだけを持つ
 */

import { camAt, fitDist, type PhotoCam, type PhotoLook } from "../../photoCam";

export type Pt = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

/** 影1つ（口の `ShadeView4`。何の名所かは入っていない） */
export type Shade4 = { i: number; n: number; size: number; form: string; kira: number; x: number; y: number; far?: -1 | 0 | 1 };

const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** 押せる広さの半分（px。直径 64 以上） */
export const REACH = 40;
/** 輪が影に吸い付く近さ（影の幅の半分より、これだけ外でもよい） */
const SNAP = 14;

/** 眺めの段の高さ（画面の背の割合） */
export const LINE = { sea: 0.3, far: 0.345, near: 0.65, shore: 0.735, rail: 0.755, floor: 0.865, feet: 0.965 } as const;

/** 影を並べる幅（横に長い画面では、まん中に寄せる） */
export const bandOf = (W: number, H: number): { x: number; w: number } => {
  const w = Math.min(W, H * 1.45);
  return { x: (W - w) / 2, w };
};

/** 影の形ごとの、幅 ÷ 背（`public/game/fx/shade-*.webp` の寸法） */
export const ASPECT: Readonly<Record<string, number>> = { tower: 133 / 268, bridge: 268 / 96, dome: 268 / 151, castle: 268 / 233, stairs: 268 / 217, ship: 268 / 220, any: 268 / 180, any1: 200 / 236, any2: 268 / 196, any3: 268 / 168, any4: 236 / 214 };

/**
 * 影がまとう光（遠さで決まる。`far` は口の `ShadeView4`）。沖は夕日の金色・まん中は朝の白・手前は昼の水色。撮れた1枚の空と海も同じ光にする
 */
export const lightOf = (s: Shade4): { glow: number; a: number; sky: number; sea: number } =>
  s.far === 1 ? { glow: 0xffb14a, a: 0.85, sky: 0xffcf8f, sea: 0xf0a978 } : s.far === -1 ? { glow: 0xe8fbff, a: 0.6, sky: 0xa6e2ff, sea: 0x6fd6ee } : { glow: 0xffffff, a: 0, sky: 0xcfe0f8, sea: 0xa3cfe6 };

/** 型の決まらない影（`any`）の、描き分け。並んだ5つの枠で、同じ形が隣り合わない */
export const faceOf = (s: Shade4): string => (s.form === "any" ? ["any", "any1", "any2", "any3", "any4"][(((s.i * 3 + s.n) % 5) + 5) % 5] : s.form);

/**
 * 影を立てる所。`y` が 0 なら沖（小さく高い所）、1 なら手前（大きく低い所）。
 * @return 足元のまん中と、絵の幅・背
 */
export function placeOf(s: Shade4, W: number, H: number): { x: number; foot: number; w: number; h: number } {
  const b = bandOf(W, H);
  /* 横に長い画面は幅が余るので、影も少し大きく */
  const k = (W > H * 1.2 ? 1.12 : 1) * [0.8, 1, 1.22][clamp(Math.round(s.size), 1, 3) - 1];
  const a = ASPECT[faceOf(s)] ?? ASPECT.any;
  let h = Math.max(46, mix(0.105, 0.19, s.y) * H * k);
  const wide = mix(0.25, 0.4, s.y) * b.w * (0.75 + 0.2 * Math.min(k, 1.22));
  if (h * a > wide) h = wide / a;
  const w = h * a;
  return { x: clamp(b.x + b.w * s.x, b.x + w / 2 + 6, b.x + b.w - w / 2 - 6), foot: mix(LINE.far, LINE.near, s.y) * H, w, h };
}

/** 撮るときに見える範囲（口の 0〜1 を写す箱） */
export function finderOf(W: number, H: number): Box {
  const w = Math.min(W, 520, H * 0.7);
  return { x: (W - w) / 2, y: H * 0.1, w, h: w * 0.9 };
}

export const at = (b: Box, p: Pt): Pt => ({ x: b.x + b.w * p.x, y: b.y + b.h * p.y });

/** いちばん近い影（届かなければ -1）。輪の吸い付きと、影に触れたかの両方に使う */
export function nearest(p: Pt, spots: readonly { i: number; x: number; y: number; w: number; h: number }[]): number {
  let best = -1;
  let d0 = Infinity;
  for (const s of spots) {
    const d = Math.hypot(p.x - s.x, p.y - s.y);
    const r = Math.max(REACH, Math.min(s.w, s.h * 1.4) / 2 + SNAP);
    if (d < r && d < d0) {
      d0 = d;
      best = s.i;
    }
  }
  return best;
}

/** 当たりの線（枠の半分を 1 とした離れ。口の K-79 `hitR` と同じ。自己テストが突き合わせる） */
export const HIT = 0.9;

/** まん中に来た、と見せる近さ（影から星がこぼれる） */
const BEST = 0.32;

/**
 * **撮るときの合図。** 枠が影に重なっているあいだ（＝いま押せば撮れるあいだ）だけ輪郭が光り、霧が切れる。まん中ほど強い
 * @param d `fitDist` の離れ
 */
export function signalOf(d: number): { on: boolean; best: boolean; rim: number; mist: number } {
  const on = d < HIT;
  return { on, best: d < BEST, rim: on ? 0.55 + 0.45 * (1 - d / HIT) : 0, mist: on ? 0.12 * (d / HIT) : clamp(0.3 + (d - HIT) * 0.9) };
}
/** その時刻の合図（遊んでいる時間の ms） */
export const signalAt = (cam: PhotoCam, look: PhotoLook, t: number) => signalOf(fitDist(cam, look, t));
export { camAt };

/**
 * 撮っているあいだの時計を1コマ進める。枠の時刻 `t` と、押せない間の残り `hold` を**同じ量だけ**動かす（1コマの上限は 50ms）。
 * 別々に数えると、遅い端末で、口の決まりの間（K-79 `freezeMs`）より早く次が押せて、その1枚が断られる
 * @return まだ押せないなら true
 */
export function runClock(r: { t: number; hold: number }, dt: number): boolean {
  const ms = Math.min(dt, 0.05) * 1000;
  r.t += ms;
  r.hold = Math.max(0, r.hold - ms);
  return r.hold > 0;
}

/** ゆらぎの回数（1〜3。影ごとに決まっていて、開き直しても同じ） */
export const wobbles = (s: { i: number; n: number } | null): number => (s ? 1 + ((s.i * 7 + s.n * 5) % 3) : 1);

/** 光の弧の上の点（手元 a → 影 b。p は 0〜1） */
export const arcAt = (a: Pt, b: Pt, p: number): Pt => {
  const up = 40 + Math.abs(b.x - a.x) * 0.12 + Math.abs(b.y - a.y) * 0.22;
  return { x: mix(a.x, b.x, p) + Math.sin(p * Math.PI) * (b.x < a.x ? -1 : 1) * 14, y: mix(a.y, b.y, p) - Math.sin(p * Math.PI) * up };
};

/**
 * ランタンの灯り（0 消えている・1 灯っている）。機会が戻る順に並び、消えたものは戻る時刻へ向けて少しずつ明るくなる
 * @param size ランタンの数
 * @param backs 戻る時刻（早い順。過ぎたものは灯っている）
 * @param every 1つが戻るまでの長さ
 */
export function lampsOf(size: number, backs: readonly number[], every: number, now: number): number[] {
  const off = backs.filter((t) => t > now).sort((a, b) => a - b);
  return Array.from({ length: size }, (_, i) => {
    const k = i - (size - off.length);
    return k < 0 ? 1 : 0.4 * clamp(1 - (off[k] - now) / Math.max(1, every)) ** 1.6;
  });
}
