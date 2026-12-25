/**
 * **美食家の食事のクイズの決まり（V-C04-6・V-C05-1〜V-C05-11）。** 画面もサーバーも知らない純粋な関数だけを置く。
 *
 * 1回の流れ: 店に入ったときに、在庫からその料理の問題を引き、選択肢の並びを決める（種から。開き直しても引き直さない）→
 * 1問ずつ、正しいものを全部選んで答える → 問題ごとに段階の点（正しい項目 +1・誤りの項目 −1、0〜正しい項目の数）→
 * 合計の点から星（K-35）を決め、習熟度の上限（K-52）で頭打ちにする。全部まちがえても星1 の動画素材を1つ得る（V-C05-4）。
 *
 * 問題は A（料理そのもの）と B（その料理を食べた配信の出来事・発言・感想）の2種（V-C05-2）。
 * 本番では答えをサーバーが判定し、画面へ正解を先に渡さない（V-C05-11）。ここの `questionPts` がその判定の決まり。
 */

import { starCap, type QuizK } from "./k";
import { rng, shuffle, type RunBase } from "./run";

/** 問題の根拠（議事録のファイルと節、または島の中身のファイル。配信の video_id） */
export type QSource = { file: string; sec: string; v?: string; t?: number };

/** 在庫の問題1つ（V-C05-6）。正しい項目・誤りの項目・ヒント・根拠を持つ */
export type Question = {
  id: string;
  dish: string;
  kind: "A" | "B";
  q: string;
  right: readonly string[];
  wrong: readonly string[];
  hint: string;
  src: readonly QSource[];
};

/** 店と料理（部品の入力）。絵はあやと島カードの写真があればそれ（V-C04-8） */
export type QuizDish = {
  id: string;
  name: string;
  shop: string;
  city: string;
  date: string;
  v: string;
  photo: string;
  card: boolean;
  /** 料理の紹介（配信を見ていない人のため。V-C05-2） */
  intro: string;
  /** その配信の思い出の1行 */
  memory: string;
};

export type Opt = { text: string; ok: boolean };
export type Asked = { qid: string; kind: "A" | "B"; q: string; hint: string; opts: Opt[] };
export type Answer = { picked: number[]; pts: number; ms: number; hint: boolean; by: "tap" | "timeout" };
export type QuizResult = { pts: number; max: number; star: number };

export type QuizRun = RunBase & {
  game: "quiz";
  k: QuizK;
  dish: string;
  asked: Asked[];
  answers: Answer[];
  /** いまの問いで使った時間（ms。画面を離れているあいだは足さない） */
  used: number;
  /** いまの問いでヒントを開いたか */
  hint: boolean;
  result: QuizResult | null;
};

/** 根拠のある問題か・選択肢を組めるか（V-C05-7 の機械の検査）。だめな理由を返す（空なら通る） */
export function auditQuestion(q: Question, k: Pick<QuizK, "choices" | "correct">): string[] {
  const bad: string[] = [];
  if (q.right.length < Math.max(1, k.correct)) bad.push("正しい項目が足りない");
  if (q.wrong.length < Math.max(1, k.choices - k.correct)) bad.push("誤りの項目が足りない");
  const all = [...q.right, ...q.wrong];
  if (new Set(all).size !== all.length) bad.push("選択肢が重なる");
  if (!q.src.length || q.src.some((s) => !s.file || !s.sec)) bad.push("根拠が無い");
  if (!q.hint.trim()) bad.push("ヒントが無い");
  if ([q.q, q.hint, ...all].some((s) => /@|UC[\w-]{20,}/.test(s))) bad.push("視聴者さんを指す字がある");
  return bad;
}

/** その料理の在庫の数（V-C05-8: 下限 K-36 に届かない料理は店に出さない） */
export function stockOf(stock: readonly Question[], dish: string): number {
  return stock.filter((q) => q.dish === dish).length;
}

/** 配信そのもの（議事録・配信の事実）を根拠に持つ問題か。無ければ、ガイドや島の中身の説明を聞く問題 */
export const fromStream = (q: Question): boolean => q.src.some((s) => s.file.startsWith("streams/"));

/**
 * 配信の問題を前へ（それぞれの中の並びは変えない）。店に入って思い出すのは、配信で起きたことと本人の言葉。ガイドの説明を聞く問題は、
 * 配信の問題が足りないときだけ、うしろに出す
 */
const streamFirst = (qs: Question[]): Question[] => [...qs.filter(fromStream), ...qs.filter((q) => !fromStream(q))];

/**
 * 出す問題を引く（V-C05-5）。直近に解いた問題（K-36 avoidRecent）を避け、足りなければ古く解いたものから足す。
 * A と B が両方在れば、両方を1問以上入れる。選択肢は、正しい項目から K-34 correct 個・誤りの項目から残りを引いて混ぜる。
 * どちらの種類も配信の問題を先に引き、出す順も配信の問題が先
 */
export function quizPlan(seed: number, dish: string, stock: readonly Question[], recent: readonly string[], k: QuizK): Asked[] {
  const r = rng(seed);
  const pool = stock.filter((q) => q.dish === dish);
  const avoid = new Set(k.avoidRecent > 0 ? recent.slice(-k.avoidRecent) : []);
  const fresh = streamFirst(
    shuffle(
      pool.filter((q) => !avoid.has(q.id)),
      r,
    ),
  );
  /* 避けた問題は、古く解いた順に後ろへ足す */
  const stale = pool.filter((q) => avoid.has(q.id)).sort((a, b) => recent.lastIndexOf(a.id) - recent.lastIndexOf(b.id));
  const order = [...fresh, ...stale];
  const n = Math.min(k.questions, order.length);
  const picked: Question[] = [];
  if (n >= 2) {
    for (const kind of ["A", "B"] as const) {
      const q = fresh.find((x) => x.kind === kind && !picked.includes(x));
      if (q) picked.push(q);
    }
  }
  for (const q of order) if (picked.length < n && !picked.includes(q)) picked.push(q);
  return streamFirst(shuffle(picked, r)).map((q) => {
    const nr = Math.min(Math.max(1, k.correct), q.right.length);
    const nw = Math.min(Math.max(1, k.choices - nr), q.wrong.length);
    const opts = [...shuffle(q.right, r).slice(0, nr).map((text) => ({ text, ok: true })), ...shuffle(q.wrong, r).slice(0, nw).map((text) => ({ text, ok: false }))];
    return { qid: q.id, kind: q.kind, q: q.q, hint: q.hint, opts: shuffle(opts, r) };
  });
}

export function newQuiz(seed: number, dish: string, stock: readonly Question[], recent: readonly string[], lv: number, k: QuizK, wall: number): QuizRun {
  return {
    v: 1,
    game: "quiz",
    id: `quiz-${wall.toString(36)}-${seed.toString(36)}`,
    seed,
    lv,
    startedAt: wall,
    doneAt: null,
    k,
    dish,
    asked: quizPlan(seed, dish, stock, recent, k),
    answers: [],
    used: 0,
    hint: false,
    result: null,
  };
}

/** 1問の段階の点（K-35）: 選んだ正しい項目 +1・選んだ誤りの項目 −1。0 より下げず、正しい項目の数より上げない */
export function questionPts(opts: readonly Opt[], picked: readonly number[]): number {
  const set = new Set(picked);
  let right = 0;
  let wrong = 0;
  opts.forEach((o, i) => {
    if (!set.has(i)) return;
    if (o.ok) right++;
    else wrong++;
  });
  const max = opts.filter((o) => o.ok).length;
  return Math.min(max, Math.max(0, right - wrong));
}

/** 満点（問題ごとの正しい項目の数の合計） */
export function quizMax(asked: readonly Asked[]): number {
  return asked.reduce((s, a) => s + a.opts.filter((o) => o.ok).length, 0);
}

/**
 * 合計の点から星（K-35 starAt。満点6 で決めた区切りを、満点の比で読む）。いちばん低くて星1（V-C05-4）。
 * 習熟度の上限（K-52）で頭打ち
 */
export function quizStar(pts: number, max: number, k: QuizK, lv: number): number {
  const scale = max / 6;
  let star = 1;
  for (const at of k.starAt) if (pts >= at * scale - 1e-9) star++;
  return Math.min(star, starCap(lv));
}

/** いまの問い（答えていない最初の問い。全部答えたら null） */
export function quizAt(run: QuizRun): number | null {
  return run.answers.length < run.asked.length ? run.answers.length : null;
}

/** 答えた。全部答えたら終わる */
export function quizAnswer(run: QuizRun, picked: readonly number[], hint: boolean, by: Answer["by"], wall: number): QuizRun {
  const i = quizAt(run);
  if (i === null || run.result) return run;
  const pts = questionPts(run.asked[i].opts, picked);
  const answers = [...run.answers, { picked: [...picked], pts, ms: Math.round(run.used), hint, by }];
  const next: QuizRun = { ...run, answers, used: 0, hint: false };
  if (answers.length < run.asked.length) return next;
  const total = answers.reduce((s, a) => s + a.pts, 0);
  const max = quizMax(run.asked);
  return { ...next, result: { pts: total, max, star: quizStar(total, max, run.k, run.lv) }, doneAt: wall };
}
