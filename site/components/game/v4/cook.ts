/**
 * **クッキングの決まり（V-C03-1〜V-C03-11）。** 画面もサーバーも知らない純粋な関数だけを置く。
 *
 * 1回の流れ: 始めたときに合図の並び（押す時刻）を種から決める → 時計を進めながら合図を出す →
 * 押した時刻と合図の時刻の差で「ちょうど・間に合った・逃した」を付ける → 逃した数が K-29 に届いたら失敗 →
 * 最後まで行けば、出来（K-30）から星を決め、習熟度の上限（K-52）で頭打ちにする。
 *
 * 時計は「遊んでいる時間」だけ進む（`elapsed`）。画面を離れているあいだは進めない（V-X08-4）。
 */

import { starCap, type CookK } from "./k";
import { rng, type RunBase } from "./run";

export type Grade = "perfect" | "ok" | "miss";

/** 配信の失敗に根拠のある料理は、失敗したときに思い出の1行を出す（V-C03-4） */
export type FailMemory = { date: string; v: string; line: string };

/** 部品の入力: 作る料理 */
export type CookRecipe = {
  id: string;
  name: string;
  /** レシピの難しさ（1〜6）。合図の数が決まる（V-C03-6・K-27） */
  tier: number;
  /** 料理の絵 */
  art: string;
  /** かまどの絵 */
  stove: string;
  fail?: FailMemory;
};

/** 合図1つの判定。`dt` は押した時刻 − 合図の時刻（押していなければ null） */
export type CookMark = { g: Grade; dt: number | null; by: "tap" | "early" | "late" | "leave" };

export type CookResult = { failed: boolean; perfect: number; ok: number; miss: number; score: number; star: number | null };

export type CookRun = RunBase & {
  game: "cook";
  recipe: CookRecipe;
  k: CookK;
  /** 1回の長さ（遊んでいる時間の ms） */
  durMs: number;
  /** 合図ごとの、押す時刻（遊んでいる時間の ms） */
  at: number[];
  /** 合図ごとの判定（まだなら null） */
  marks: (CookMark | null)[];
  /** 出した合図の数（出たところで保存する。出ていた合図は、離れたら逃した扱い） */
  shown: number;
  /** ここまで遊んだ時間（ms） */
  elapsed: number;
  /** 押した時刻（遊んでいる時間の ms。記録のため） */
  taps: number[];
  result: CookResult | null;
};

/** レシピの難しさの合図の数（K-27 signalsByTier） */
export function signalsFor(k: CookK, tier: number): number {
  const i = Math.min(k.signalsByTier.length - 1, Math.max(0, Math.round(tier) - 1));
  return Math.max(1, Math.round(k.signalsByTier[i]));
}

/** 1回の長さ（K-27: 土台 + 合図1つあたり × 合図の数） */
export function cookDurMs(k: CookK, n: number): number {
  return Math.round((k.baseSec + k.secPerSignal * n) * 1000);
}

/** 判定の幅（K-28: Lv1 の幅を、習熟度が1つ上がるごとに widenPerLevel ずつ広げる） */
export function windows(k: CookK, lv: number): { perfect: number; ok: number } {
  const f = 1 + k.widenPerLevel * (Math.max(1, lv) - 1);
  return { perfect: k.perfectMs * f, ok: k.okMs * f };
}

/** 差 dt（ms）の判定 */
export function judgeDt(dt: number, w: { perfect: number; ok: number }): Grade {
  const a = Math.abs(dt);
  if (a <= w.perfect) return "perfect";
  if (a <= w.ok) return "ok";
  return "miss";
}

/**
 * 合図の並び。はじめの数秒と終わりの数秒を空け、残りを合図の数で等しく割って、区画の真ん中から少しずらす。
 * 種が同じなら同じ並び（開き直しても引き直さない。V-C03-11）
 */
export function planSignals(seed: number, k: CookK, n: number, durMs: number): number[] {
  const r = rng(seed);
  const head = 2500 + k.leadMs;
  const tail = 2000 + k.okMs;
  const slot = Math.max(1, durMs - head - tail) / n;
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(Math.round(head + slot * (i + 0.5) + (r() - 0.5) * slot * 0.5));
  return out;
}

export function newCook(seed: number, recipe: CookRecipe, lv: number, k: CookK, wall: number): CookRun {
  const n = signalsFor(k, recipe.tier);
  const durMs = cookDurMs(k, n);
  return {
    v: 1,
    game: "cook",
    id: `cook-${wall.toString(36)}-${seed.toString(36)}`,
    seed,
    lv,
    startedAt: wall,
    doneAt: null,
    recipe,
    k,
    durMs,
    at: planSignals(seed, k, n, durMs),
    marks: Array.from({ length: n }, () => null),
    shown: 0,
    elapsed: 0,
    taps: [],
    result: null,
  };
}

/** 出来・星（K-30・K-52）。失敗（K-29）なら星は無い */
export function cookResult(marks: readonly (CookMark | null)[], k: CookK, lv: number): CookResult {
  let perfect = 0;
  let ok = 0;
  let miss = 0;
  for (const m of marks) {
    if (!m) continue;
    if (m.g === "perfect") perfect++;
    else if (m.g === "ok") ok++;
    else miss++;
  }
  const n = marks.length || 1;
  const score = (2 * perfect + ok) / (2 * n);
  const failed = miss >= k.failAt;
  if (failed) return { failed, perfect, ok, miss, score, star: null };
  let star = 1;
  for (const at of k.starAt) if (score >= at - 1e-9) star++;
  return { failed, perfect, ok, miss, score, star: Math.min(star, starCap(lv)) };
}

function settle(run: CookRun, t: number, wall: number): CookRun {
  const misses = run.marks.filter((m) => m?.g === "miss").length;
  const allMarked = run.marks.every((m) => m !== null);
  if (misses >= run.k.failAt || (t >= run.durMs && allMarked)) {
    return { ...run, elapsed: Math.min(t, run.durMs), result: cookResult(run.marks, run.k, run.lv), doneAt: wall };
  }
  return run;
}

/**
 * 時計を t（遊んでいる時間の ms）まで進める。出る時刻になった合図を「出した」にし、
 * 押す時刻を「間に合った」の幅より過ぎても押していない合図を逃した扱いにする
 */
export function cookTick(run: CookRun, t: number, wall: number): CookRun {
  if (run.result) return run;
  const w = windows(run.k, run.lv);
  let marks = run.marks;
  run.at.forEach((at, i) => {
    if (!marks[i] && t > at + w.ok) {
      if (marks === run.marks) marks = marks.slice();
      marks[i] = { g: "miss", dt: null, by: "late" };
    }
  });
  let shown = run.shown;
  while (shown < run.at.length && run.at[shown] - run.k.leadMs <= t) shown++;
  return settle({ ...run, marks, shown, elapsed: Math.max(run.elapsed, t) }, t, wall);
}

/**
 * 押した。いま出ている合図のうち、いちばん前の判定の済んでいない1つに当てる。
 * 出ている合図が無ければ、押した時刻だけを記録する（空振りは罰にしない）。
 * 出ているのに「間に合った」の幅より早く押したら、その合図は逃した扱い（連打で当てる道を作らない）
 */
export function cookTap(run: CookRun, t: number, wall: number): CookRun {
  if (run.result) return run;
  const ticked = cookTick(run, t, wall);
  if (ticked.result) return { ...ticked, taps: [...ticked.taps, t] };
  const w = windows(run.k, run.lv);
  const i = ticked.at.findIndex((at, j) => !ticked.marks[j] && at - run.k.leadMs <= t && t <= at + w.ok);
  if (i < 0) return { ...ticked, taps: [...ticked.taps, t] };
  const dt = t - ticked.at[i];
  const g = judgeDt(dt, w);
  const marks = ticked.marks.slice();
  marks[i] = { g, dt, by: g === "miss" ? "early" : "tap" };
  return settle({ ...ticked, marks, taps: [...ticked.taps, t] }, t, wall);
}

/**
 * **画面を離れた（V-X08-4）。** 出ていて判定の済んでいない合図は、その時点までの入力で判定する（押していないので逃した）。
 * まだ出ていない合図は残し、戻ってから出す。時計は進めない
 */
export function cookLeave(run: CookRun, wall: number): CookRun {
  if (run.result) return run;
  const marks = run.marks.map((m, i) => (m === null && i < run.shown ? ({ g: "miss", dt: null, by: "leave" } as CookMark) : m));
  return settle({ ...run, marks }, run.elapsed, wall);
}
