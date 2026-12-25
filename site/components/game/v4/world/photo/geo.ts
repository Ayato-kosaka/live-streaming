/**
 * **塔からの眺めの、置き場と合図の数。**（VU-105。描き手も画面も知らない関数だけ。`site/selftest/gamev4_photo_selftest.mjs`）
 *
 * 長さは島の枠の中の px。影の場所（0〜1）と、撮るときの枠の通り道は口が決める。ここは、それを画面のどこに描くかだけを持つ
 */

import { camAt, fitDist, type PhotoCam, type PhotoLook } from "../../photoCam";

export type Pt = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

/** 影1つ（口の `ShadeView4`。何の名所かは入っていない） */
/** 影の形の型。`any` は、どの型でもない影（口の `photo.ts` の `Form4` と同じ） */
export type Form4 = "tower" | "bridge" | "dome" | "castle" | "stairs" | "ship" | "any";
export type Shade4 = { i: number; n: number; size: number; form: Form4; kira: number; x: number; y: number; far?: -1 | 0 | 1; light?: Light4; had?: true };

/** 影がまとう光（口の `photo.ts` の `LIGHTS4` と同じ並び） */
export type Light4 = "morning" | "snow" | "sunset" | "night" | "day";
export const LIGHTS4: readonly Light4[] = ["morning", "snow", "sunset", "night", "day"];

const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** 押せる広さの半分（px。直径 64 以上） */
export const REACH = 40;
/** 輪が影に吸い付く近さ（影の幅の半分より、これだけ外でもよい） */
const SNAP = 14;

/** 眺めの段の高さ（画面の背の割合） */
export const LINE = { sea: 0.3, far: 0.345, near: 0.65, shore: 0.735, rail: 0.755, floor: 0.865, feet: 0.965 } as const;

/** 影を並べる幅（横に長い画面では、まん中に寄せる） */
export const barsOf = (W: number, H: number): { x: number; w: number } => {
  const w = Math.min(W, H * 1.45);
  return { x: (W - w) / 2, w };
};

/** 影の形ごとの、幅 ÷ 背（`public/game/fx/shade-*.webp` の寸法） */
export const ASPECT: Readonly<Record<string, number>> = { tower: 133 / 268, bridge: 268 / 96, dome: 268 / 151, castle: 268 / 233, stairs: 268 / 217, ship: 268 / 220, any: 268 / 180, any1: 200 / 236, any2: 268 / 196, any3: 268 / 168, any4: 236 / 214 };

/** 光1つ: 影の後ろの光の色と濃さ・写真の空と海（上→下）・写真の中の影の色・名所にかぶせる色・呼び名 */
export type Glow4 = { glow: number; a: number; sky: readonly [string, string]; sea: readonly [string, string]; ink: number; tint: number; name: string };
export const GLOWS4: Readonly<Record<Light4, Glow4>> = {
  morning: { glow: 0xffd3df, a: 0.7, sky: ["#f4c3d6", "#fff1d8"], sea: ["#d9e6ee", "#8fc3da"], ink: 0x6a6f9c, tint: 0xfff0ea, name: "朝" },
  snow: { glow: 0xffffff, a: 0.75, sky: ["#a7b8d2", "#e6edf5"], sea: ["#b4c9da", "#86a5c2"], ink: 0x566a92, tint: 0xe4ecfb, name: "雪" },
  sunset: { glow: 0xffb14a, a: 0.9, sky: ["#ee7a55", "#ffdc90"], sea: ["#ef9f66", "#a85878"], ink: 0x6b3558, tint: 0xffdcb8, name: "夕やけ" },
  night: { glow: 0x5468cf, a: 0.85, sky: ["#1b2762", "#5d6dbc"], sea: ["#34509c", "#182860"], ink: 0x0f1840, tint: 0xb4c0f4, name: "夜" },
  day: { glow: 0xe8fbff, a: 0.7, sky: ["#5fb9f5", "#cdf1ff"], sea: ["#5fd3e8", "#2fa9d2"], ink: 0x475684, tint: 0xffffff, name: "昼" },
};
/** 影の光。口が返す光。返さない口（版の違う間）では、遠さから */
export const lightName = (s: Pick<Shade4, "far" | "light">): Light4 => (s.light && GLOWS4[s.light] ? s.light : s.far === 1 ? "sunset" : s.far === -1 ? "day" : "morning");
export const lightOf = (s: Pick<Shade4, "far" | "light">): Glow4 => GLOWS4[lightName(s)];
/** 影を選んだときの1行（依頼の名所か・光・狙いやすさ） */
export const sayOf = (s: Shade4): string =>
  `${lightOf(s).name}の影です。${s.far === 1 ? "むずかしいけれど、星がつきやすい。" : s.far === -1 ? "近くて、ねらいやすい。" : "ほどよい近さです。"}`;

/** 型の決まらない影（`any`）の、描き分け。並んだ5つの枠で、同じ形が隣り合わない */
export const faceOf = (s: Shade4): string => (s.form === "any" ? ["any", "any1", "any2", "any3", "any4"][(((s.i * 3 + s.n) % 5) + 5) % 5] : s.form);

/** 同じ形の影の、見える向き: 左右（`flip`）・横から見た細さ（`wide`）・足元から霧に隠れる背の割合（`hide`） */
export type Turn4 = { flip: 1 | -1; wide: number; hide: number };
const FRONT: Turn4 = { flip: 1, wide: 1, hide: 0 };
/** 枠ごとの向き。どの2つも、向き・細さ・霧のどれかが見て分かるほど違う */
const TURNS: readonly Turn4[] = [FRONT, { flip: -1, wide: 0.86, hide: 0 }, { flip: 1, wide: 0.7, hide: 0 }, { flip: -1, wide: 1, hide: 0.42 }, { flip: 1, wide: 0.86, hide: 0.42 }];
/**
 * 影1つの向き。撮れる名所が1つの島では、眺めの5つが全部同じ形になり、判で押したように並んだ。同じ形の影が並ぶときだけ、
 * 枠ごとに向きを変える（ほかに同じ形の無い影は、名所の絵のとおり）。枠で決まるので、降りて登り直しても同じ
 * @param s 影
 * @param all いっしょに並ぶ影（その影を含んでいてよい）
 */
export const turnOf = (s: Shade4, all: readonly Shade4[]): Turn4 => (all.some((o) => o.i !== s.i && faceOf(o) === faceOf(s)) ? TURNS[((s.i % TURNS.length) + TURNS.length) % TURNS.length] : FRONT);

/**
 * 影を立てる所。`y` が 0 なら沖（小さく高い所）、1 なら手前（大きく低い所）。
 * @return 足元のまん中と、絵の幅・背
 */
export function placeOf(s: Shade4, W: number, H: number): { x: number; foot: number; w: number; h: number } {
  const b = barsOf(W, H);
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
