/**
 * **試作で遊んだ1回ごとの記録。** 判定・秒数・押した時刻をブラウザの保存に残し、
 * 「同じ値（習熟度と K）で何回やったか・平均の星・失敗の割合・1回の秒数」に束ねる。
 * オーナーが触った記録を書き出して、既定値を決める材料にする（数値の仕様 表2-1 の「試作で確定」）。
 */

import { kKey } from "./k";
import type { CookRun } from "./cook";
import type { PhotoRun } from "./photo";
import type { QuizRun } from "./quiz";
import type { Game, Store } from "./run";

export type LogEntry = {
  game: Game;
  /** 始めた壁の時計 */
  at: number;
  /** 1回にかかった、遊んでいる時間（ms） */
  ms: number;
  lv: number;
  /** 何を作った・撮った・食べたか */
  what: string;
  /** 合図の数（クッキングだけ。K-68 でレシピの習熟度から決まる） */
  signals?: number;
  /** 1回を始めたときの K の値 */
  k: object;
  /** 段ごとの判定（クッキング: 合図・撮影: 3回・クイズ: 問い） */
  steps: object[];
  /** 押した時刻（遊んでいる時間の ms） */
  taps: number[];
  star: number | null;
  failed: boolean;
};

const KEY = "gv4.log";
const KEEP = 1000;

export function readLog(store: Store): LogEntry[] {
  try {
    const xs = JSON.parse(store.get(KEY) || "[]");
    return Array.isArray(xs) ? (xs as LogEntry[]) : [];
  } catch {
    return [];
  }
}

export function appendLog(store: Store, e: LogEntry): void {
  const xs = readLog(store);
  /* 同じ1回を二度書かない（開き直したときに、終わった1回をもう一度書かない） */
  if (xs.some((x) => x.game === e.game && x.at === e.at)) return;
  xs.push(e);
  store.set(KEY, JSON.stringify(xs.slice(-KEEP)));
}

export function clearLog(store: Store): void {
  store.del(KEY);
}

/** 終わった1回から、記録の1行を作る */
export function entryOf(run: CookRun | PhotoRun | QuizRun): LogEntry | null {
  if (!run.result) return null;
  if (run.game === "cook") {
    return {
      game: "cook",
      at: run.startedAt,
      ms: Math.round(run.elapsed),
      lv: run.lv,
      what: run.recipe.id,
      signals: run.at.length,
      k: run.k,
      steps: run.marks.map((m, i) => ({ at: run.at[i], g: m?.g ?? null, t: m && m.t !== null ? Math.round(m.t) : null, by: m?.by ?? null })),
      taps: run.taps,
      star: run.result.star,
      failed: run.result.failed,
    };
  }
  if (run.game === "photo") {
    return {
      game: "photo",
      at: run.startedAt,
      ms: Math.round(run.elapsed),
      lv: run.lv,
      what: run.subject.id,
      k: run.k,
      steps: run.shots.map((s) => ({ d: Math.round(s.d * 1000) / 1000, star: s.star, t: Math.round(s.t) })),
      taps: run.shots.map((s) => Math.round(s.t)),
      star: run.result.star,
      failed: run.result.star === null,
    };
  }
  const ms = run.answers.reduce((s, a) => s + a.ms, 0);
  return {
    game: "quiz",
    at: run.startedAt,
    ms,
    lv: run.lv,
    what: run.dish,
    k: run.k,
    steps: run.answers.map((a, i) => ({ q: run.asked[i].qid, kind: run.asked[i].kind, pts: a.pts, of: run.asked[i].opts.filter((o) => o.ok).length, ms: a.ms, hint: a.hint, by: a.by })),
    taps: [],
    star: run.result.star,
    failed: false,
  };
}

export type LogRow = {
  game: Game;
  lv: number;
  /** 合図の数（クッキングだけ。合図の数が違えば1品の秒数も違うので、別の束にする） */
  signals?: number;
  k: object;
  n: number;
  /** 平均の星（失敗・写真無しは 0 として数える） */
  avgStar: number;
  /** 失敗の数（クッキングの失敗・撮影の写真無し） */
  fails: number;
  /** 星ごとの数（0 は失敗・写真無し） */
  dist: number[];
  /** 1回の秒数の平均 */
  avgSec: number;
};

/** 同じ趣味・同じ習熟度・同じ合図の数・同じ K の値ごとに束ねる（新しく遊んだ束が上） */
export function summarize(entries: readonly LogEntry[]): LogRow[] {
  const rows = new Map<string, LogRow & { last: number }>();
  for (const e of entries) {
    const key = `${e.game}|${e.lv}|${e.signals ?? ""}|${kKey(e.k)}`;
    const row = rows.get(key) ?? { game: e.game, lv: e.lv, signals: e.signals, k: e.k, n: 0, avgStar: 0, fails: 0, dist: [0, 0, 0, 0, 0, 0], avgSec: 0, last: 0 };
    const s = e.star ?? 0;
    row.avgStar = (row.avgStar * row.n + s) / (row.n + 1);
    row.avgSec = (row.avgSec * row.n + e.ms / 1000) / (row.n + 1);
    row.n++;
    if (e.failed) row.fails++;
    row.dist[Math.min(5, Math.max(0, s))]++;
    row.last = Math.max(row.last, e.at);
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.last - a.last).map(({ last: _last, ...r }) => r);
}
