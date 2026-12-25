/**
 * 島のくらし Ver.4 の**ショートの提案の付せんの特典**（`docs/island-game-v4.md` 23章
 * V-A06-3〜V-A06-7・K-73・BAL-41。移行の文書 表8-1 T-11。段8。#1769。決定の記録 0111・0137）。
 *
 * 島の付せん（`/stickies`。いまの版の視聴者さん向けの口 `islandApi.ts`）は、
 * ショートのテーマ（`isShortTheme4`）に貼れたあと、ここの `markTip4` を1回呼ぶ。
 * **貼れたその取引で、編集所に入っている素材の編集をぜんぶ仕上げる**（`studio.ts` の `postEdit4`）:
 *
 * - 書くのは、その人の Ver.4 の書類の `edit` だけ。
 *   **切り替えの目印（`gameConfig/switch`）を同じ取引で読み、本番に切り替わっていれば本番の書類
 *   （`gamePlayers`）、まだなら試しの書類（`gameTrial`）に書く**
 *   （ゲームの口の行き先 `serve.ts` の `routeOf` と同じ分け方。
 *   保守中・目印が読めないときは書かない）。前は試しの書類だけに書いていて、公開のあと
 *   誰の編集にも届いていなかった（2026-12-22 に見つけた）
 * - **特典が付かないときは、1字も書かない**（その日の1回は残る。0137）。付かない訳は3つ:
 *   きょうの分は済んだ `used`・編集所が空 `empty`・書いてあることが足りない `thin`（`tipWorth4`）。
 *   前は空でも印を書いて1回を取り置いていた。「貼れば終わる」と言われて貼ったのに何も起きないので、やめた
 * - **書類が無い人（ゲームを始めていない人）・Ver.4 の形でない書類には書かない**（付せんのために書類を作らない）
 * - 付せんの中身（書いた字・名前・リンク・絵・宛先）を写さない。`markTip4` が受け取るのは、足りているかの真偽だけ
 * - 日の区切りはゲームの日（`day.ts` の `day4`。日本時間 K-76 時。V-G02-2）
 * - 重複を防ぐ仕組み（同じ動画の見分け・連投の制止）を置かない。配信中かどうかを読まない（V-A06-5）
 *
 * 付せんの振る舞い（貼れる・見える）は変えない: 呼ぶ側は貼れたあとに呼び、しくじっても付せんは貼れたまま。
 * firebase の部品を読まない（置き場はつないだものを受け取る）。
 */

import {homeLanes4} from "./serve";
import {DATA_VERSION, NAMES, isObj, playerDocId, switchOf, type Life4}
  from "./shape";
import {postEdit4, type TipMiss4} from "./studio";

/** ショートのテーマの id の形: `shorts` か、`shorts-` で始まるもの */
const SHORT_THEME = /^shorts(-[a-z0-9]+)*$/;

/**
 * ショートのテーマ（付せんの宛先の id。`islandNotes.theme`）か。テーマはあやとの机（`POST /notes/themes`）で
 * 立ち、id は `shorts-idea`（ショートの案）・`shorts-improvement-idea`（切り抜きの直してほしいところ）の
 * ように `shorts` で始まる。**頭の字で見る**ので、テーマが増えても、ここを直さずに特典が付く
 * （前は `shorts` の1つを名指していて、実際のテーマに1つも当たらなかった）。
 * @param {string} theme 宛先の id
 * @return {boolean} そうなら true
 */
export function isShortTheme4(theme: string): boolean {
  return SHORT_THEME.test(theme);
}

/** 特典が付く付せんの長さ（かな・漢字・英数字だけを数える。記号・空白・リンクは数えない） */
export const TIP_LETTERS4 = 30;
/** 特典が付く付せんの、書いてあることの数（場面・見せ場・面白がる人のうちの2つ） */
export const TIP_PARTS4 = 2;
/** 1つと数える、いちばん短い塊の字数（「はい。」「笑」を1つに数えない） */
const PART_LETTERS = 4;
/** 書く板が付ける見出し（`site/lib/shortNote.ts`）。書いた字ではないので数えない */
const LABEL = /^\s*(?:見せ場|気になったところ|こうしてほしい)[::]/gm;

/**
 * **特典が付くだけのことが書いてあるか**（V-A06-7・決定の記録 0137）。どの配信の何の話か分からない
 * ひとことだけの付せんには付けない。字が {@link TIP_LETTERS4} 字以上で、文の切れ目（改行・句点・「！」「？」・※）で
 * 分けた塊が {@link TIP_PARTS4} つ以上。**読点では分けない**（「〜を、もっと見たいです」の1文を2つと数えると、
 * 長いだけのひとことに特典が付く）。中身の良し悪しは見ない。画面の側の写しは `site/lib/shortNote.ts` の
 * `worthOf`（同じ答えになることを `site/selftest/gamev4_sticky_selftest.mjs` が見る）。
 * @param {string} text 付せんの字
 * @return {boolean} 足りているか
 */
export function tipWorth4(text: string): boolean {
  const said = text.normalize("NFKC")
    .replace(/https?:\/\/\S+/g, " ").replace(LABEL, "");
  const letters = (x: string) => (x.match(/[\p{L}\p{N}]/gu) ?? []).length;
  const parts = said.split(/[\n。!?※→]|\.{2,}/)
    .filter((x) => letters(x) >= PART_LETTERS);
  return letters(said) >= TIP_LETTERS4 && parts.length >= TIP_PARTS4;
}

/** 貼った1枚の答え: 仕上がった本数か、付かない訳（書類の無い人・ほかのテーマは null） */
export type TipAnswer4 = {n: number} | {miss: TipMiss4 | "thin"} | null;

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
 * 印を書く入れ物（目印の読みから）。
 * @param {TipSnap} snap 切り替えの目印の書類
 * @return {string | null} 入れ物の名前（書かないときは null）
 */
function placeOf(snap: TipSnap): string | null {
  if (!snap.exists) return NAMES.trial;
  const sw = switchOf(snap.data());
  if (!sw.readable || sw.mode === "stop") return null;
  return sw.mode === "v3" ? NAMES.trial : NAMES.players;
}

/**
 * **付せんの口が呼ぶ。** ショートのテーマに貼れた人の編集を、ぜんぶ仕上げる（1取引。目印・書類・島の枠の数を
 * 読んで、`edit` だけを書く。付かないときは何も書かない）。
 * @param {TipDb} db 置き場
 * @param {string} uid 貼った人（ログインした人だけ）
 * @param {string} theme 宛先の id
 * @param {number} now 貼った時刻
 * @param {boolean} worth 特典が付くだけのことが書いてあるか（`tipWorth4`）
 * @return {Promise<TipAnswer4>} 仕上がった本数か、付かない訳
 */
export async function markTip4(
  db: TipDb,
  uid: string,
  theme: string,
  now: number,
  worth: boolean,
): Promise<TipAnswer4> {
  if (!uid || !isShortTheme4(theme)) return null;
  const sw = db.doc(`${NAMES.config}/${NAMES.switchDoc}`);
  return db.runTransaction(async (tx) => {
    const place = placeOf(await tx.get(sw));
    if (!place) return null;
    const ref = db.doc(`${place}/${playerDocId(uid)}`);
    const snap = await tx.get(ref);
    const raw = snap.exists ? snap.data() : undefined;
    if (!isObj(raw) || raw.v !== DATA_VERSION ||
      typeof raw.made !== "number") return null;
    const got = postEdit4(raw as unknown as Life4,
      await homeLanes4(async (path) => {
        const d = await tx.get(db.doc(path));
        return d.exists ? d.data() : undefined;
      }, place === NAMES.trial), now);
    if ("miss" in got) return got;
    if (!worth) return {miss: "thin"};
    tx.update(ref, {edit: got.edit});
    return {n: got.n};
  });
}
