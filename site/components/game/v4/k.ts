/**
 * **島のくらし Ver.4 の試作で動かす数（K）の既定値と、仮の範囲。**
 *
 * 値の出所は数値の仕様（`docs/island-game-v4-balance.md` 表2-1。PR #1758）の「試作で確定」の行。
 * 試作は、この既定値から操作盤で値を動かし、遊んだ記録（`log.ts`）から既定値を決める材料を出す。
 * 決まった値は数値の仕様の正（`tools/game/v4sim/k.mjs`）へ戻す。**ここは試作の写しで、正ではない。**
 *
 * - `range` は仮の範囲（操作盤のつまみの端）。範囲の外へは出さない
 * - 1回を始めたときの値を、その1回が持つ（`run.ts`）。途中で操作盤を動かしても、遊んでいる1回の値は変わらない
 */

/** 星の上限が上がる習熟度（K-52。試算で確定）。3つの趣味で同じ形 */
export const STAR_CAP: readonly (readonly [number, number])[] = [
  [1, 3],
  [4, 4],
  [6, 5],
];

/** 習熟度 lv の星の上限（K-52） */
export function starCap(lv: number): number {
  let cap = 1;
  for (const [at, c] of STAR_CAP) if (lv >= at) cap = c;
  return cap;
}

/** 星の段の数（K-53） */
export const STARS = 5;

export const LV_MIN = 1;
export const LV_MAX = 10;

/**
 * クッキング（K-68〜K-71。島のコンロで作る形。決定の記録 0082）。秒・割合。
 * 正は `tools/game/v4sim/k.mjs`。サーバー（`functions/src/game/v4/cook.ts`）も同じ値を読む
 */
export type CookK = {
  /** K-68 1品の長さの土台（秒） */
  baseSec: number;
  /** K-68 合図1つあたりに足す長さ（秒） */
  perSignalSec: number;
  /** K-68 レシピが開く習熟度（Lv1〜6）ごとの合図の数 */
  signalsByLevel: readonly number[];
  /** K-69 合図が出ているあいだ（Lv1。秒） */
  graceSec: number;
  /** K-69 Lv2 で広がる割合 */
  widenLv2: number;
  /** K-69 Lv10 で広がる割合（そのあいだは等しく伸びる） */
  widenLv10: number;
  /** K-70 島に並ぶコンロの台数（はじめの段。共同クエストで増える） */
  stoves: number;
  /** K-71 Lv1 の星1〜5 の出やすさ */
  starDist: readonly number[];
  /** K-71 習熟度が1つ上がるごとに、星4・星5 に足す割合（星1 からその2倍を引く） */
  highPerLevel: number;
};

export const COOK_K: CookK = {
  baseSec: 80,
  perSignalSec: 10,
  signalsByLevel: [1, 1, 1, 1, 1, 4],
  graceSec: 3,
  widenLv2: 0.2,
  widenLv10: 0.5,
  stoves: 3,
  starDist: [0.3, 0.35, 0.25, 0.07, 0.03],
  highPerLevel: 0.015,
};

/** 名所写真家（K-40）。距離は撮影の枠の半分の大きさを 1 とした、枠の真ん中から対象の真ん中まで */
export type PhotoK = {
  /** カメラの揺れの速さ（Lv1。K-40 cameraSpeed。1 で、いちばん大きい揺れが約3秒で1往復） */
  speed: number;
  /** 習熟度が1つ上がるごとに、カメラが遅くなる割合（K-40 cameraSlowPerLevel） */
  slowPerLevel: number;
  /** この距離までなら撮れた（成功）。外なら「ぶれた」 */
  hitR: number;
  /** 距離がこの値以下で星2・3・4・5（成功は星1 から） */
  starR: readonly number[];
  /** 1回の機会で撮る回数（V-C06-3。仕様で 3 に決まっている。動かさない） */
  shots: number;
};

export const PHOTO_K: PhotoK = {
  /* あやと 2026-12-12「難しさ 0.95 倍」（#1713）。正は k.mjs の K-40 cameraSpeed */
  speed: 0.95,
  slowPerLevel: 0.05,
  hitR: 0.9,
  starR: [0.6, 0.4, 0.25, 0.12],
  shots: 3,
};

/** 美食家のクイズ（K-34〜K-36） */
export type QuizK = {
  /** K-34 1回の問題の数 */
  questions: number;
  /** K-34 1問の選択肢の数 */
  choices: number;
  /** K-34 1問の正しい選択肢の数 */
  correct: number;
  /** K-34 1問の制限時間（秒。0 なら無し） */
  secPerQuestion: number;
  /** K-35 合計点がこの値以上で星2・3・4・5（問題3つ・正しい選択肢2つ = 満点6 のときの値。ほかの満点では比で読む） */
  starAt: readonly number[];
  /** K-36 問題の在庫の最少の数（届かない料理は本番では店に出さない。V-C05-8） */
  minStock: number;
  /** K-36 直近に解いた問題を避ける数 */
  avoidRecent: number;
};

export const QUIZ_K: QuizK = {
  questions: 3,
  choices: 5,
  correct: 2,
  /* あやと 2026-12-12「速さ 0.9 倍」で 15 ÷ 0.9 ≒ 16.7秒（#1713）。正は k.mjs の K-34 */
  secPerQuestion: 16.7,
  starAt: [2, 3, 5, 6],
  minStock: 12,
  avoidRecent: 6,
};

/** 操作盤のつまみ1本（値の範囲と刻み）。`k` は数値の仕様の番号 */
export type Knob = { key: string; k: string; label: string; min: number; max: number; step: number; unit?: string };

/** 仮の範囲（数値の仕様 表2-1 の「仮の範囲」）。範囲の書いていない値は、試作で触れる広さに置いた */
export const COOK_KNOBS: readonly Knob[] = [
  { key: "baseSec", k: "K-68", label: "1品の長さの土台", min: 80, max: 120, step: 5, unit: "秒" },
  { key: "perSignalSec", k: "K-68", label: "合図1つで足す長さ", min: 5, max: 20, step: 1, unit: "秒" },
  { key: "graceSec", k: "K-69", label: "合図が出ているあいだ（Lv1）", min: 2.5, max: 4, step: 0.1, unit: "秒" },
  { key: "stoves", k: "K-70", label: "並べるコンロ", min: 3, max: 6, step: 1, unit: "台" },
];

export const PHOTO_KNOBS: readonly Knob[] = [
  { key: "speed", k: "K-40", label: "カメラの速さ（Lv1）", min: 0.5, max: 1.6, step: 0.05, unit: "倍" },
  { key: "slowPerLevel", k: "K-40", label: "Lv ごとに遅くなる", min: 0.03, max: 0.06, step: 0.01, unit: "割" },
  { key: "hitR", k: "K-40", label: "撮れる距離", min: 0.6, max: 1.2, step: 0.05, unit: "枠" },
];

export const QUIZ_KNOBS: readonly Knob[] = [
  { key: "questions", k: "K-34", label: "問題の数", min: 2, max: 4, step: 1, unit: "問" },
  { key: "choices", k: "K-34", label: "選択肢の数", min: 4, max: 6, step: 1, unit: "つ" },
  { key: "correct", k: "K-34", label: "正しい選択肢の数", min: 1, max: 3, step: 1, unit: "つ" },
  { key: "secPerQuestion", k: "K-34", label: "1問の制限時間（0 は無し）", min: 0, max: 30, step: 0.1, unit: "秒" },
  { key: "avoidRecent", k: "K-36", label: "直近を避ける数", min: 0, max: 9, step: 1, unit: "問" },
  { key: "minStock", k: "K-36", label: "在庫の下限", min: 6, max: 15, step: 1, unit: "問" },
];

/** 値をつまみの範囲と刻みに収める */
export function clampKnob(knob: Knob, v: number): number {
  if (!Number.isFinite(v)) return knob.min;
  const n = Math.round((Math.min(knob.max, Math.max(knob.min, v)) - knob.min) / knob.step) * knob.step + knob.min;
  return Math.round(n * 1000) / 1000;
}

/** 増えていく段の区切り（星2〜5 の4つ）を、つまみで動かせる形に整える（前の区切りより下にしない） */
export function monotone(xs: readonly number[]): number[] {
  const out: number[] = [];
  for (const x of xs) out.push(out.length ? Math.max(out[out.length - 1], x) : x);
  return out;
}

/** 減っていく段の区切り（撮影の距離）を整える */
export function monotoneDown(xs: readonly number[]): number[] {
  const out: number[] = [];
  for (const x of xs) out.push(out.length ? Math.min(out[out.length - 1], x) : x);
  return out;
}

/** 値の組の短い名前（同じ値で何回遊んだかを束ねる鍵）。並びを固定して JSON にする */
export function kKey(o: object): string {
  const keys = Object.keys(o).sort();
  return JSON.stringify(keys.map((k) => [k, (o as Record<string, unknown>)[k]]));
}
