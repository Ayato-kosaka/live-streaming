/**
 * **クッキングの決まり（V-C03-1〜V-C03-11。島のコンロで作る形。決定の記録 0082）。** 画面もサーバーも知らない純粋な関数だけを置く。
 *
 * 島にコンロを並べ（K-70。はじめ1台）、1台に1品ずつ入れる。1品は時間をかけて進み（K-68）、ときどき合図が出る。
 * **合図が出ているうちに1回押せば押せた、出ているあいだ（K-69）を過ぎたら逃した。1つ逃したら失敗。**
 * 押した時刻の精度は判定しない。星は押す上手さで決めず、できあがったときに習熟度で決まる確率（K-71）で引く。
 *
 * 時計はコンロごとに持つ（`elapsed`。調理の時計）。島にいるあいだは壁の時計どおりに進み、島を離れているあいだは
 * 合図を出さず、次の合図の手前（`COOK_HOLD_MS`）で止まって待つ（V-C03-11）。離れた瞬間に出ていた合図は、
 * 押していないので逃した扱い（V-X08-4）。合図が残っていなければ、離れていても1品の長さまで進んでできあがる。
 *
 * 式はサーバー（`functions/src/game/v4/cook.ts`）と数値の試算（`tools/game/v4sim/sim.mjs`）と同じ（自己テスト PROTO-1・SIM-1）。
 */

import { starCap, type CookK } from "./k";
import { rng, type RunBase } from "./run";

/** 合図の判定（押せた・逃した。V-C03-3） */
export type Grade = "hit" | "miss";

/** 配信の失敗に根拠のある料理は、失敗したときに思い出の1行を出す（V-C03-4） */
export type FailMemory = { date: string; v: string; line: string };

/** 部品の入力: 作る料理 */
export type CookRecipe = {
  id: string;
  name: string;
  /** レシピが開く習熟度（Lv1〜6）。合図の数が決まる（V-C03-6・K-68） */
  level: number;
  /** 料理の絵 */
  art: string;
  fail?: FailMemory;
};

/** 合図1つの判定。`t` は押した調理の時計の時刻（押していなければ null） */
export type CookMark = { g: Grade; t: number | null; by: "tap" | "late" | "leave" };

export type CookResult = { failed: boolean; hit: number; miss: number; star: number | null };

/** コンロ1台の1品 */
export type CookRun = RunBase & {
  game: "cook";
  /** コンロの番号（1から） */
  slot: string;
  recipe: CookRecipe;
  k: CookK;
  /** 1品の長さ（調理の時計の ms） */
  durMs: number;
  /** 合図ごとの、出る時刻（調理の時計の ms） */
  at: number[];
  /** 合図が出ているあいだ（ms。始めたときの習熟度で決まる） */
  grace: number;
  /** 合図ごとの判定（まだなら null） */
  marks: (CookMark | null)[];
  /** 出た合図の数（出たところで保存する。出ていた合図は、離れたら逃した扱い） */
  shown: number;
  /** 調理の時計（ms） */
  elapsed: number;
  /** `elapsed` を最後に進めた壁の時計（離れていたあいだを、戻ったときに足す） */
  seenAt: number;
  /** 押した時刻（調理の時計の ms。記録のため） */
  taps: number[];
  result: CookResult | null;
};

/** 島を離れているあいだ、次の合図のどれだけ手前で止まるか（ms。正は k.mjs の K-80 `holdMs`。自己テスト PROTO-1 が突き合わせる） */
export const COOK_HOLD_MS = 3000;

/** そのレシピの合図の数（K-68 signalsByLevel。レシピが開く習熟度で増える） */
export function signalsFor(k: CookK, level: number): number {
  const by = k.signalsByLevel;
  const i = Math.min(by.length - 1, Math.max(0, Math.round(level) - 1));
  return Math.max(1, Math.round(by[i]));
}

/** 1品の長さ（K-68 secByLevel。レシピが開く習熟度ごと。やさしい料理ほど早くできる） */
export function dishMs(k: CookK, level: number): number {
  const by = k.secByLevel;
  const i = Math.min(by.length - 1, Math.max(0, Math.round(level) - 1));
  return Math.round(by[i] * 1000);
}

/** 合図が出ているあいだ（K-69: Lv1 で graceSec、Lv2 で widenLv2、Lv10 で widenLv10 だけ広がる。ms に丸める） */
export function graceMs(k: CookK, lv: number): number {
  const widen = lv <= 1 ? 0 : k.widenLv2 + (k.widenLv10 - k.widenLv2) * Math.min(1, (lv - 2) / 8);
  return Math.round(k.graceSec * (1 + widen) * 1000);
}

/** 合図の出る時刻: 1品の長さを合図の数 + 1 に等しく割った区切り（どの料理も同じ操作。V-C03-6） */
export function signalTimes(n: number, durMs: number): number[] {
  return Array.from({ length: n }, (_, j) => Math.round((durMs * (j + 1)) / (n + 1)));
}

/**
 * 料理の星（K-71）。Lv1 の配分から、習熟度が1つ上がるごとに星4・星5 を highPerLevel ずつ増やし、星1 をその2倍減らす。
 * 引いた数 x（0 以上 1 未満）で配分を上から読み、習熟度の星の上限（K-52）で頭打ちにする。押す上手さは使わない
 */
export function cookStar(k: CookK, lv: number, x: number): number {
  const d = k.starDist.slice();
  const up = k.highPerLevel * (lv - 1);
  d[3] += up;
  d[4] += up;
  d[0] -= 2 * up;
  let star = 1;
  for (let i = 0; i < 5; i++) {
    if (x < d[i]) {
      star = i + 1;
      break;
    }
    x -= d[i];
    star = i + 1;
  }
  return Math.min(star, starCap(lv));
}

/** コンロ `slot` に1品を入れる。合図の並び・猶予・星を引く種は、ここで決めて1品が持つ（開き直しても引き直さない） */
export function newCook(seed: number, recipe: CookRecipe, lv: number, k: CookK, wall: number, slot: string): CookRun {
  const n = signalsFor(k, recipe.level);
  const durMs = dishMs(k, recipe.level);
  return {
    v: 1,
    game: "cook",
    slot,
    id: `cook-${slot}-${wall.toString(36)}-${seed.toString(36)}`,
    seed,
    lv,
    startedAt: wall,
    doneAt: null,
    recipe,
    k,
    durMs,
    at: signalTimes(n, durMs),
    grace: graceMs(k, lv),
    marks: Array.from({ length: n }, () => null),
    shown: 0,
    elapsed: 0,
    seenAt: wall,
    taps: [],
    result: null,
  };
}

/** 出来: 1つでも逃したら失敗、全部押せて1品の長さまで進んだら、種で星を引く */
function settle(run: CookRun, wall: number): CookRun {
  if (run.result) return run;
  const miss = run.marks.filter((m) => m?.g === "miss").length;
  const hit = run.marks.filter((m) => m?.g === "hit").length;
  if (miss > 0) return { ...run, result: { failed: true, hit, miss, star: null }, doneAt: wall };
  if (hit === run.at.length && run.elapsed >= run.durMs) {
    const star = cookStar(run.k, run.lv, rng(run.seed)());
    return { ...run, elapsed: run.durMs, result: { failed: false, hit, miss: 0, star }, doneAt: wall };
  }
  return run;
}

/** いま出ている合図（判定の済んでいない、出た合図。無ければ -1） */
export function liveSignal(run: CookRun): number {
  const i = run.marks.findIndex((m) => m === null);
  return i >= 0 && i < run.shown ? i : -1;
}

/**
 * 調理の時計を t まで進める（島にいるあいだ）。出る時刻になった合図を「出た」にし、出ているあいだを過ぎても
 * 押していない合図を逃した扱いにする。逃したら、そのあとの合図は出さない
 */
export function cookTick(run: CookRun, t: number, wall: number): CookRun {
  if (run.result) return run;
  let marks = run.marks;
  let shown = run.shown;
  let elapsed = Math.max(run.elapsed, t);
  for (let i = 0; i < run.at.length; i++) {
    if (marks[i]) continue;
    if (run.at[i] > elapsed) break;
    shown = Math.max(shown, i + 1);
    if (elapsed > run.at[i] + run.grace) {
      marks = marks.slice();
      marks[i] = { g: "miss", t: null, by: "late" };
      elapsed = Math.min(elapsed, run.at[i] + run.grace);
    }
    break;
  }
  return settle({ ...run, marks, shown, elapsed, seenAt: wall }, wall);
}

/**
 * 押した。出ている合図があれば、それを押せた（出ているあいだなら、いつ押しても同じ）。
 * 出ている合図が無ければ、押した時刻だけを記録する（空振りは罰にしない）
 */
export function cookTap(run: CookRun, t: number, wall: number): CookRun {
  if (run.result) return run;
  const ticked = cookTick(run, t, wall);
  const i = liveSignal(ticked);
  if (ticked.result || i < 0) return { ...ticked, taps: [...ticked.taps, t] };
  const marks = ticked.marks.slice();
  marks[i] = { g: "hit", t, by: "tap" };
  return settle({ ...ticked, marks, taps: [...ticked.taps, t] }, wall);
}

/**
 * **島を離れた（V-X08-4）。** 出ていて判定の済んでいない合図は、その時点までの入力で判定する（押していないので逃した）。
 * まだ出ていない合図は残し、戻ってから出す
 */
export function cookLeave(run: CookRun, wall: number): CookRun {
  if (run.result) return run;
  const i = liveSignal(run);
  if (i < 0) return { ...run, seenAt: wall };
  const marks = run.marks.slice();
  marks[i] = { g: "miss", t: null, by: "leave" };
  return settle({ ...run, marks, seenAt: wall }, wall);
}

/**
 * **島に戻った（V-C03-11）。** 離れていたあいだの分だけ時計を進めるが、次の合図の手前（COOK_HOLD_MS）で止める。
 * 合図が残っていなければ、1品の長さまで進んでできあがる
 */
export function cookBack(run: CookRun, wall: number): CookRun {
  if (run.result) return run;
  const left = cookLeave(run, run.seenAt);
  if (left.result) return { ...left, seenAt: wall };
  const next = left.marks.findIndex((m) => m === null);
  const stop = next >= 0 ? Math.max(left.elapsed, left.at[next] - COOK_HOLD_MS) : left.durMs;
  const elapsed = Math.min(stop, left.elapsed + Math.max(0, wall - left.seenAt));
  return settle({ ...left, elapsed, seenAt: wall }, wall);
}
