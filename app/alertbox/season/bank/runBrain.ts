/**
 * 走るピポ（`RunBank.tsx`）が**次に何をするか**を決める。ここは決めるだけで、動かさない。
 * 純粋な関数なので、90秒ぶんを机の上で回して確かめられる（`__tests__/run.test.ts`）。
 *
 * 考え方は城のピポ（`castleBrain.ts`）・ハロウィンのクロ（`kuroBrain.ts`）と同じく、くじで次を決める。違うのは
 * **止まりきらないこと**（疾走感が主役。オーナー 2026-12-21）。座る・眠るは持たず、どの出来事のあいだも地面は流れ続ける。
 *
 * - ふだんは走る（2.2〜4.2 秒）。そのあと**出来事を1つ**（重み付きのくじ。**同じ芸を2回続けない**）:
 *   - `dash` 一気に加速して前へ出る（線が増え、地面が速く流れる）
 *   - `hop` 小さく跳ぶ（着地でハートがぽんと出る）
 *   - `wave` 振り返って手を振る（走りながら）
 *   - `lookUp` ゴールの札を見上げる（札がきらっと光る）
 *   - `cheer` バンザイで跳ねる（100% を超えたときだけ）
 * - 最初の出来事は開いて 1.2〜2.4 秒後（録画の頭で、走るだけが続かないように）
 *
 * 「次に何をするか分からない」が見続けさせる。走る長さ・芸の順番を毎回くじで決める。
 */
import { range, weighted, type Rand } from "../rig/motion";

export type RunTrick = "dash" | "hop" | "wave" | "lookUp" | "cheer";

export type RunAction = { kind: "run"; ms: number } | { kind: "trick"; trick: RunTrick };

export type RunBrain = {
  /** 動き出してからの時刻（ms） */
  t: number;
  /** 100% を超えているか */
  overflow: boolean;
  nextTrickAt: number;
  lastTrick: RunTrick | null;
};

/** 出来事の重み。`cheer` は 100% を超えたときだけ */
export const RUN_WEIGHTS: Record<RunTrick, number> = { dash: 3, hop: 3, wave: 2, lookUp: 2, cheer: 0 };
export const CHEER_WEIGHT = 3;

/** 出来事のあいだに走る長さ（ms） */
export const RUN_GAP: [number, number] = [2200, 4200];

/** 出来事の長さ（ms）。`RunBank` はこの長さで動かす（机の上で回すときも同じ） */
export const TRICK_MS: Record<RunTrick, number> = { dash: 1500, hop: 700, wave: 1500, lookUp: 1400, cheer: 1200 };

export function initialRunBrain(r: Rand, overflow: boolean): RunBrain {
  return { t: 0, overflow, nextTrickAt: range(r, 1200, 2400), lastTrick: null };
}

/**
 * 次の動きを1つ決めて、状態を進める（`st` を書き換える）。呼ぶ側は、動き終わったあとに `st.t` を進める。
 * 出来事の時刻が来ていなければ「その時刻まで走る」を返す
 */
export function nextRunAction(st: RunBrain, r: Rand): RunAction {
  if (st.t < st.nextTrickAt) return { kind: "run", ms: Math.max(1, st.nextTrickAt - st.t) };
  const w = { ...RUN_WEIGHTS, cheer: st.overflow ? CHEER_WEIGHT : 0 };
  const trick = weighted<RunTrick>(r, w, st.lastTrick);
  st.lastTrick = trick;
  st.nextTrickAt = st.t + TRICK_MS[trick] + range(r, RUN_GAP[0], RUN_GAP[1]);
  return { kind: "trick", trick };
}

/** 動きの長さ（ms）。机の上で回すとき（試験）に使う */
export const runActionMs = (a: RunAction) => (a.kind === "run" ? a.ms : TRICK_MS[a.trick]);
