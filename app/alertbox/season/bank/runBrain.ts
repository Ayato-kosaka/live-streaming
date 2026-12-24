/**
 * だるまの貯金箱（`RunBank.tsx`）のピポが**次に何をするか**を決める。ここは決めるだけで、動かさない
 * （動かすのは `runner.ts`）。純粋な関数なので、90秒ぶんを机の上で回して確かめられる。
 *
 * 決めごと:
 * - 芸と芸のあいだは必ず**走る**（地面が回り続けているので、走っているのがふだん）。走るだけの長さは 1.6 秒まで
 * - いちばん多いのは**だるまのまわりを1周**（後ろを抜けて、手前か後ろから戻る）。10月のかわいさは、
 *   貯金箱のまわりを駆け回ることから出ていたので
 * - 頭に乗る・のぞき込むは目立つので、くじに任せず時刻で出す（続けて出ない・90秒見ていれば必ず見られる）。居眠りは約70秒に1回
 * - **同じ芸を2回続けない**。`joy`（喜ぶ）は 100% を超えたときだけ
 */
import { range, weighted, type Rand } from "../rig/motion";

export type RunTrick = "lap" | "ride" | "peek" | "dash" | "hop" | "spin" | "wash" | "tilt" | "nap" | "joy";

export type RunAction = { kind: "run"; ms: number } | { kind: "trick"; trick: RunTrick };

export type RunBrain = {
  /** 動き出してからの時刻（ms） */
  t: number;
  /** 100% を超えているか */
  overflow: boolean;
  /** 次は走る番か */
  runNext: boolean;
  lastTrick: RunTrick | null;
  nextRideAt: number;
  nextPeekAt: number;
  nextNapAt: number;
};

/** くじで引く芸の重み。`joy` は 100% を超えたときだけ。`ride`・`peek`・`nap` は時刻で決めるので 0 */
export const RUN_WEIGHTS: Record<RunTrick, number> = { lap: 5, ride: 0, peek: 0, dash: 2, hop: 2, spin: 1.5, wash: 1.5, tilt: 1.5, nap: 0, joy: 0 };
export const JOY_WEIGHT = 4;
/** 芸のあいだに走る長さ（ms） */
export const RUN_GAP: [number, number] = [600, 1600];
export const RIDE_GAP: [number, number] = [11000, 18000];
export const PEEK_GAP: [number, number] = [18000, 28000];
export const NAP_GAP: [number, number] = [60000, 80000];

/** 芸のだいたいの長さ（ms）。机の上で回すとき（試験）に使う */
export const TRICK_MS: Record<RunTrick, number> = {
  lap: 2400, ride: 5200, peek: 4600, dash: 1900, hop: 900, spin: 1300, wash: 2700, tilt: 1700, nap: 4600, joy: 1700,
};

export function initialRunBrain(r: Rand, overflow: boolean): RunBrain {
  return { t: 0, overflow, runNext: true, lastTrick: null, nextRideAt: range(r, 3000, 9000), nextPeekAt: range(r, 12000, 20000), nextNapAt: range(r, 40000, 60000) };
}

/** 次の動きを1つ決めて、状態を進める（`st` を書き換える）。呼ぶ側は、動き終わったあとに `st.t` を進める */
export function nextRunAction(st: RunBrain, r: Rand): RunAction {
  if (st.runNext) {
    st.runNext = false;
    return { kind: "run", ms: range(r, RUN_GAP[0], RUN_GAP[1]) };
  }
  st.runNext = true;
  let trick: RunTrick;
  if (st.t >= st.nextNapAt && st.lastTrick !== "nap") {
    trick = "nap";
    st.nextNapAt = st.t + range(r, NAP_GAP[0], NAP_GAP[1]);
  } else if (st.t >= st.nextRideAt && st.lastTrick !== "ride") {
    trick = "ride";
    st.nextRideAt = st.t + TRICK_MS.ride + range(r, RIDE_GAP[0], RIDE_GAP[1]);
  } else if (st.t >= st.nextPeekAt && st.lastTrick !== "peek") {
    trick = "peek";
    st.nextPeekAt = st.t + TRICK_MS.peek + range(r, PEEK_GAP[0], PEEK_GAP[1]);
  } else trick = weighted<RunTrick>(r, { ...RUN_WEIGHTS, joy: st.overflow ? JOY_WEIGHT : 0 }, st.lastTrick);
  st.lastTrick = trick;
  return { kind: "trick", trick };
}

/** 動きの長さ（ms）。机の上で回すとき（試験）に使う */
export const runActionMs = (a: RunAction) => (a.kind === "run" ? a.ms : TRICK_MS[a.trick]);
