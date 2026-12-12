/**
 * 島のくらし Ver.4 の**ショートの提案の付せんの特典の記録**（`docs/island-game-v4.md` 23章
 * V-A06-3〜V-A06-5・K-73・BAL-41。移行の文書 表8-1 T-11。段8。#1769）。
 *
 * 島の付せん（`/stickies`。いまの版の視聴者さん向けの口 `islandApi.ts`）は、ショートのテーマ（`SHORT_THEMES4`）に
 * 貼れたあと、ここの `markTip4` を1回呼ぶ。書くのは**その人がその日に貼ったかの印**だけ:
 *
 * - 置き場は、その人の Ver.4 の書類の `edit.tips.<ゲームの日>`（貼った数。K-73 の `perDay` で止める）。
 *   切り替えまでは試しの書類（`gameTrial`）だけに書く（VM-38）。**書類が無い人（試しの台を開いていない人）・
 *   Ver.4 の形でない書類には書かない**（試しの書類を、遊んでいない人のために作らない）
 * - 付せんの中身（書いた字・名前・リンク・絵・宛先）を写さない。数えるのは日付と数だけ
 * - 日の区切りはゲームの日（`day.ts` の `day4`。日本時間 K-76 時。V-G02-2）
 * - 重複を防ぐ仕組み（同じ動画の見分け・連投の制止）を置かない。配信中かどうかを読まない（V-A06-5）
 *
 * 印を特典（編集を K-73 の分だけ早める）に換えるのは、次の取引の頭の `studio.ts` の `settleEdit`。
 * 特典は1日 K-73 の `perDay` 件まで（2件目からも貼るのは自由で、特典は付かない。V-A06-4）。
 *
 * 付せんの振る舞い（貼れる・見える）は変えない: 呼ぶ側は貼れたあとに呼び、しくじっても付せんは貼れたまま。
 * firebase の部品を読まない（置き場はつないだものを受け取る）。
 */

import {day4} from "./day";
import {K} from "./k.gen";
import {DATA_VERSION, NAMES, isObj, playerDocId} from "./shape";

/**
 * ショートのテーマ（付せんの宛先の id。`islandNotes.theme`）。宛先そのものは島の付せんの表
 * （`site/content/themes.ts`）か、あやとの机（`POST /notes/themes`）で立てる
 */
export const SHORT_THEMES4: readonly string[] = ["shorts"];

/**
 * ショートのテーマか。
 * @param {string} theme 宛先の id
 * @return {boolean} そうなら true
 */
export function isShortTheme4(theme: string): boolean {
  return SHORT_THEMES4.includes(theme);
}

/**
 * 書類の印の欄（`edit.tips.<日>`）の値を読む。
 * @param {unknown} raw 書類の中身
 * @param {string} day ゲームの日
 * @return {number} その日に貼った数（印の上限まで）
 */
function postedOn(raw: Record<string, unknown>, day: string): number {
  const e = raw.edit;
  const tips = isObj(e) && isObj(e.tips) ? e.tips : {};
  const n = Number(tips[day]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * **書く印**（純粋な関数）。始めた Ver.4 の書類なら、その日の印を1つ進める欄を返す。始めていない・
 * Ver.4 でない書類、その日の印が K-73 の `perDay` に届いている書類には書かない（null）。
 * @param {unknown} raw 書類の中身（無ければ undefined）
 * @param {number} now 貼った時刻
 * @return {Record<string, number> | null} `update` に渡す欄
 */
export function tipPatch4(
  raw: unknown,
  now: number,
): Record<string, number> | null {
  if (!isObj(raw) || raw.v !== DATA_VERSION || typeof raw.made !== "number") {
    return null;
  }
  const day = day4(now);
  const n = postedOn(raw, day);
  if (n >= K["K-73"].perDay) return null;
  return {[`edit.tips.${day}`]: n + 1};
}

/** 書類の読み（firebase-admin の `DocumentSnapshot` のうち、使うもの） */
export type TipSnap = {exists: boolean; data(): unknown};
/** 取引（読むと、欄だけを書く） */
export type TipTx = {
  get(ref: unknown): Promise<TipSnap>;
  update(ref: unknown, v: Record<string, unknown>): unknown;
};
/** 置き場（firebase-admin の `Firestore` のうち、使うもの） */
export type TipDb = {
  doc(path: string): unknown;
  runTransaction<T>(fn: (tx: TipTx) => Promise<T>): Promise<T>;
};

/**
 * **付せんの口が呼ぶ。** ショートのテーマに貼れた人の、試しの書類に印を書く（1取引。読んで、欄だけを書く）。
 * @param {TipDb} db 置き場
 * @param {string} uid 貼った人（ログインした人だけ）
 * @param {string} theme 宛先の id
 * @param {number} now 貼った時刻
 * @return {Promise<boolean>} 書いたか
 */
export async function markTip4(
  db: TipDb,
  uid: string,
  theme: string,
  now: number,
): Promise<boolean> {
  if (!uid || !isShortTheme4(theme)) return false;
  const ref = db.doc(`${NAMES.trial}/${playerDocId(uid)}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const patch = tipPatch4(snap.exists ? snap.data() : undefined, now);
    if (!patch) return false;
    tx.update(ref, patch);
    return true;
  });
}
