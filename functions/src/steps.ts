/**
 * 応援所の道のりを、段ごとに**数だけ**数える（#1480。決定の記録 0025）。
 *
 * ## 何を残すか
 *
 * `islandSteps/{YYYY-MM-DD}`（日本時間の暦日）1日1書類に、段の名前ごとの**人数**だけ。
 * `{day, updatedAt, open: 12, login_start: 4, …}`。
 *
 * **誰が来たかは残さない。** 同じ端末を1日1回だけ数えるために、`islandRate` に
 * 「この端末はきょうこの段を数えた」の印を1枚置く（`/visit` と同じ持ち方）。
 * 印の書類IDに端末IDが入るが、中身は回数だけで、**段の数の書類からは辿れない。**
 *
 * **受け取るのは段の名前1つと端末IDだけ。** 段の名前は下の表から選ぶだけで、
 * 自由な字を受け取らない——メッセージの本文・名前・メール・カード・トークンを
 * 載せる欄が、そもそも無い（載せても断る。`sticky_ask_selftest.mjs` が送って確かめる）。
 *
 * ## 段の表
 *
 * **画面（`site/lib/steps.ts`）と同じ字の並び**（selftest が突き合わせる）。
 * 足すときは両方を同じ回に足す。名前は**変えない**（変えると、前の日の数と並ばない）。
 */

/** 段の名前。並びは道のりの順 */
export const STEPS = [
  /** 応援所を開いた */
  "open",
  /** ログインを始めた・できた・できなかった */
  "login_start",
  "login_ok",
  "login_fail",
  /** チャンネルを結べた */
  "channel_ok",
  /** 金額を選ぶところへ */
  "amount",
  /** 確かめるところへ */
  "confirm",
  /** 支払いの画面へ出た */
  "pay",
  /** 支払いから戻って、払えたと分かった */
  "paid",
  /** 島の記録に入ったと分かった（`GET /tip/status` が `recorded`） */
  "saved",
  /** 困ったとき（`site/components/live/TipHelp.tsx`）を開いた */
  "help_open",
  /** みんなの質問（答えの付いた付箋）が画面に出た */
  "faq_view",
  /** 公開の質問を貼った */
  "question",
  /** 非公開で問い合わせた */
  "ask",
] as const;

export type Step = (typeof STEPS)[number];

export const isStep = (v: unknown): v is Step =>
  typeof v === "string" && (STEPS as readonly string[]).includes(v);

/** Firestore のうち、ここが使う形だけ（偽物で回せるように、型を狭くしておく） */
type Db = FirebaseFirestore.Firestore;

/**
 * 1つ数える。**同じ端末・同じ段・同じ日は、2回目から数えない。**
 *
 * 印と数を**同じ取引で**書く。別々に書くと、印だけ入って数が落ちた回に、
 * その日のその人は二度と数えられない。
 * @param {Db} db Firestore
 * @param {string} cid 端末ID（呼ぶ側が形を確かめてから渡す）
 * @param {Step} step 段
 * @param {string} day 日本時間の暦日（`YYYY-MM-DD`。呼ぶ側が `jstDay` で渡す）
 * @param {number} now いまのミリ秒
 * @param {unknown} inc `FieldValue.increment(1)`（偽物で回せるよう、呼ぶ側が渡す）
 * @return {Promise<boolean>} 数えたら true。もう数えてあれば false
 */
export async function countStep(
  db: Db,
  cid: string,
  step: Step,
  day: string,
  now: number,
  inc: unknown,
): Promise<boolean> {
  const mark = db.collection("islandRate").doc(`step-${step}_${day}_${cid}`);
  const counts = db.collection("islandSteps").doc(day);
  return db.runTransaction(async (tx) => {
    const seen = await tx.get(mark);
    if (seen.exists) return false;
    tx.set(mark, {n: 1, kind: `step-${step}`, day, updatedAt: now});
    tx.set(counts, {day, updatedAt: now, [step]: inc}, {merge: true});
    return true;
  });
}
