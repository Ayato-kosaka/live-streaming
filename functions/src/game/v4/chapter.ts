/**
 * 島のくらし Ver.4 の**章の島**（`docs/island-game-v4.md` 24章 V-G04-1〜V-G04-6、
 * `docs/island-game-v4-migration.md` 表8-10・表8-11。章の切り替えの手入れ #664）。
 *
 * - **いまの章の島は `GAME_ISLAND` の1か所で決まる**（正本は `site/content/game.ts`。画面と口が
 *   同じ字を読む）。章はあやとの指示があるまでバルカンのまま（M-1）。切り替えの手順は表8-11
 * - 章の島の並び（`CHAPTERS4`）は、遊びの中身（名所の予定地・飲食店街）が在る島を章の順に並べる。
 *   **前の章の島を並びから消さない**（施設・名所・共同クエストの記録を島ごとに残す。V-G04-2）。
 *   次の章の中身は、切り替えより先に並びへ足してよい（いまの章より後ろの島には、だれも行けない）
 * - 人ごとの書類とジュエルの台帳の鍵は、章の島ではなく台帳の接頭辞（`shape.ts` の `LEDGER_PREFIX`）で
 *   引く（V-G04-6・VM-1・VM-2）。ここは鍵を持たない
 * - 前の章の島を訪ねているあいだ（人ごとの書類の `away`）も、施設の枠はいまの章の島のもの
 *   （V-G04-4。`serve.ts` の `awayWorld4`）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

import {GAME_ISLAND, plotOrder, type Plot} from "../rules.gen";

/** 章の島1つ */
export type Chapter4 = {
  /** 章の島（`site/content/chapters.ts` の slug と同じ字。島の書類 `gameIsland/{島}` の id） */
  id: string;
  /**
   * その章が始まった日（`site/content/chapters.ts` の `from` の写し。自己テストが突き合わせる）。
   * この日から次の章の始まりの前の日までに見た建物を、この島の名所の予定地にする
   */
  from: string;
};

/**
 * **章の島の並び**（章の順）。次の章の島は、その島の中身（名所の予定地・飲食店街・都市）と一緒に
 * 後ろへ足す（表8-11 の1）。消さない・並べ替えない
 */
export const CHAPTERS4: readonly Chapter4[] = [
  {id: "balkans", from: "2026-09-28"},
];

/** **いまの章の島**（設定の1か所は `GAME_ISLAND`。表8-11 の2） */
export const CHAPTER4 = String(GAME_ISLAND);

/**
 * いまの章の島の、並びの中の番号（並びに無ければ -1）。
 * @return {number} 番号
 */
export function chapterIndex4(): number {
  return CHAPTERS4.findIndex((c) => c.id === CHAPTER4);
}

/**
 * **訪ねられる前の章の島**（章の順）。いまの章より前の島だけ。
 * @return {string[]} 島
 */
export function pastIslands4(): string[] {
  return CHAPTERS4.slice(0, Math.max(0, chapterIndex4())).map((c) => c.id);
}

/**
 * 人ごとの書類の `away`（訪ねている前の章の島）を読む。前の章の島でなければ null
 * （いまの章の島に居る）。
 * @param {unknown} away 書類の `away`
 * @return {string | null} 訪ねている島
 */
export function awayOf4(away: unknown): string | null {
  return typeof away === "string" && pastIslands4().includes(away) ?
    away : null;
}

/**
 * 見た日が属する章の島（並びのうち、始まった日がその日より前か同じ、いちばん後ろの島。どれよりも前なら
 * 最初の島）。
 * @param {string} date 見た日（`YYYY-MM-DD`）
 * @return {string} 島
 */
export function islandOfDate4(date: string): string {
  let at = CHAPTERS4[0]?.id ?? CHAPTER4;
  for (const c of CHAPTERS4) if (c.from <= date) at = c.id;
  return at;
}

/**
 * **その島の名所の予定地**（建った姿の絵のある予定地のうち、その章の島で見たもの。見た日の順）。
 * 共同クエストはこの順に1軒ずつ置き、条件の量（K-60）もこの中の何番目かで引く。
 * @param {string} island 章の島
 * @return {Plot[]} 予定地
 */
export function islandPlots4(island: string): Plot[] {
  return plotOrder().filter((p) => islandOfDate4(p.seen.date) === island);
}
