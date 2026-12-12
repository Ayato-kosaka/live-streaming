/**
 * **ミニゲームの1回（V-X08）。始める・続きから再開する・終える。**
 *
 * - 1回の中身（合図の並び・問いと選択肢・撮る対象）は、始めたときに種から決めて1回が持つ（V-X08-1・V-X08-4）。
 *   本番ではサーバーが種と予定を出して保存する。試作では、同じ形をブラウザの保存（`Store`）に置く
 * - 終わっていない1回があるあいだは、同じ趣味の次の1回を始めない。開き直すと、同じ1回の続きになる（V-X08-4）
 * - 材料・席・撮影の機会・スタミナは、始めたときに1回だけ使う。続きでは重ねて使わない（`spend` は新しい1回でだけ呼ぶ）
 *
 * ここは部品の中の決まりだけを持ち、画面とサーバーを知らない。画面は `Store` を1つ渡す。
 */

/** 保存の口。ブラウザでは localStorage、確かめでは手元の Map */
export interface Store {
  get(key: string): string | null;
  set(key: string, value: string): void;
  del(key: string): void;
}

export type Game = "cook" | "photo" | "quiz";

/** どの1回にも共通の欄 */
export type RunBase = {
  v: 1;
  game: Game;
  /** 1回の番号（始めた時刻と種から） */
  id: string;
  seed: number;
  /** 習熟度（始めたときの値） */
  lv: number;
  /** 始めた壁の時計（ms） */
  startedAt: number;
  /** 終わった壁の時計（終わるまで null） */
  doneAt: number | null;
};

const KEY = (game: Game) => `gv4.run.${game}`;

/** 保存してある1回を読む（壊れていたら無いものとして扱う） */
export function loadRun<R extends RunBase>(store: Store, game: Game): R | null {
  const raw = store.get(KEY(game));
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as R;
    return r && r.v === 1 && r.game === game ? r : null;
  } catch {
    return null;
  }
}

export function saveRun(store: Store, run: RunBase): void {
  store.set(KEY(run.game), JSON.stringify(run));
}

/** 終わった1回を片づける（次の1回を始められる形にする） */
export function clearRun(store: Store, game: Game): void {
  store.del(KEY(game));
}

/** 終わっていない1回があるか（始めるボタンを出すかどうか） */
export function hasOpenRun(store: Store, game: Game): boolean {
  const r = loadRun(store, game);
  return !!r && r.doneAt === null;
}

/**
 * **1回を始める。終わっていない1回が在れば、それを返す（続きから再開）。**
 * `make` は新しい1回を作る。`spend` は新しい1回でだけ1度呼ぶ（材料・席・機会・スタミナを使う）。
 */
export function begin<R extends RunBase>(store: Store, game: Game, make: () => R, spend?: (run: R) => void): { run: R; resumed: boolean } {
  const prev = loadRun<R>(store, game);
  if (prev && prev.doneAt === null) return { run: prev, resumed: true };
  const run = make();
  saveRun(store, run);
  spend?.(run);
  return { run, resumed: false };
}

/* ---- 種から引く乱数（同じ種なら、どこで何度引いても同じ並び） ---- */

/** mulberry32。0 以上 1 未満を返す関数 */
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

/** 並びをかき混ぜた写し（Fisher–Yates。引く順は種で決まる） */
export function shuffle<T>(xs: readonly T[], r: () => number): T[] {
  const out = xs.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 新しい種（壁の時計と乱数から。本番ではサーバーが出す） */
export function newSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}
