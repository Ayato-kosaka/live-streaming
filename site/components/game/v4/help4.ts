/**
 * **島のくらし Ver.4 の「？」の字。**（`docs/island-game-v4-screens.md` VU-39・VU-11・VU-46。`docs/island-standards.md` §33.13）
 *
 * 画面の見出しの右に置く「？」の吹き出しの字。**字は遊び方の面（`/play`）の同じ節から引く**（`play4.ts`。2か所で書かない）。
 * ここが持つのは、「？」の名前の並び・読み上げ名・どの画面に置くか（`HELP4_PLACE`）だけ。字を直すときは `play4.ts` を直す
 * （遊び方の面とゲームの中が、同じ字でそろって変わる）。
 *
 * メニューの作り直し（VU-16）で、図鑑・島の発展・ショート編集所は独立の画面でなくなった。字の行き先は、図鑑は趣味の画面の
 * 図鑑の札（VU-22）、島の発展は趣味の画面の島クエストの札（VU-23）、ショート編集所は島の施設の画面（VU-57）。
 * 趣味の「？」は、趣味の画面と、その趣味で遊ぶ施設の画面の両方に置く（VU-20・VU-46）。
 *
 * 自己テスト `functions/selftest/game_v4_pages_selftest.mjs` が、字が遊び方の節と同じこと・2〜3文で数を書かないこと・
 * 旧版の字が無いこと・どの「？」もどこかの画面に置いてあることを見る。
 *
 * ## 持ち物と行き方の「？」（V-X03-2 の画面のほか。2026-12-14 の手直し）
 *
 * 持ち物（VU-31）と行き方（VU-38）の板にも「？」を1つ置く。字は遊び方の面の**同じ章から引く**（ここで書かない）:
 * 持ち物は「持ち物」の章の字、行き方は「歩きかた」の章のうち「行き方」を名指す1文（`HELP4_MORE`）。
 * 遊び方の節（`tip`）は V-X03-2 の画面だけに持たせたまま（`HELP4_BOARDS`。自己テストの「X03-2 画面」の表と同じ並び）。
 */

import { PLAY4_CHAPTERS, TIP4_IDS, joinLines4, play4Tips, type Line4, type Play4Id, type Tip4Id } from "./play4";

/** 「？」を置く画面の並び（V-X03-2 の画面。遊び方の節が `tip` を持つ） */
export const HELP4_BOARDS = TIP4_IDS;

/**
 * V-X03-2 の画面のほかに「？」を置く板と、字を引く遊び方の章（`has` があれば、章のうちその字を含む文だけ）。
 * 名前は板の見出しと同じ字
 */
export const HELP4_MORE = {
  bag: { title: "持ち物", chapter: "bag", has: null },
  route: { title: "行き方", chapter: "walk", has: "「行き方」" },
} as const satisfies Record<string, { title: string; chapter: Play4Id; has: string | null }>;

export type Help4Id = Tip4Id | keyof typeof HELP4_MORE;

const TIPS = play4Tips();

/** 板の「？」の字の元（遊び方の章の字。`has` があれば、その字を含む文だけ） */
const MORE_LINES = Object.fromEntries(
  (Object.keys(HELP4_MORE) as (keyof typeof HELP4_MORE)[]).map((id) => {
    const m = HELP4_MORE[id];
    const lines: readonly Line4[] = PLAY4_CHAPTERS.find((c) => c.id === m.chapter)?.lines ?? [];
    return [id, m.has ? lines.filter((l) => l.join("").includes(m.has)) : lines];
  }),
) as Record<keyof typeof HELP4_MORE, readonly Line4[]>;

const MORE_IDS = Object.keys(HELP4_MORE) as (keyof typeof HELP4_MORE)[];

/** 「？」の名前（遊び方の節の題。読み上げ「〇〇って？」） */
export const HELP4_NAME: Readonly<Record<Help4Id, string>> = Object.fromEntries([
  ...HELP4_BOARDS.map((id) => [id, TIPS.get(id)?.title ?? ""]),
  ...MORE_IDS.map((id) => [id, HELP4_MORE[id].title]),
]) as Record<Help4Id, string>;

/** 「？」の吹き出しの字（遊び方の節の字をつないだもの） */
export const HELP4: Readonly<Record<Help4Id, string>> = Object.fromEntries([
  ...HELP4_BOARDS.map((id) => [id, joinLines4(TIPS.get(id)?.lines ?? [])]),
  ...MORE_IDS.map((id) => [id, joinLines4(MORE_LINES[id])]),
]) as Record<Help4Id, string>;

/** 遊び方の面で、その字が載っている章（`/play#<章>`。「？」から遊び方へ見返すとき） */
export const HELP4_CHAPTER: Readonly<Record<Help4Id, string>> = Object.fromEntries([
  ...HELP4_BOARDS.map((id) => [id, TIPS.get(id)?.chapter ?? ""]),
  ...MORE_IDS.map((id) => [id, HELP4_MORE[id].chapter]),
]) as Record<Help4Id, string>;

/** どの画面のどこに「？」を置くか（Ver.4 の画面。メニューの作り直しのあとの行き先） */
export const HELP4_PLACE: Readonly<Record<Help4Id, string>> = {
  travel: "旅歩きの趣味の画面の見出し・乗り場の画面の見出し",
  cook: "クッキングの趣味の画面の見出し・宿の台所の画面の見出し",
  gourmet: "美食家の趣味の画面の見出し・飲食店の画面の見出し",
  photo: "名所写真家の趣味の画面の見出し・塔の画面の見出し",
  pet: "ペットの趣味の画面の見出し・ペットの家の画面の見出し",
  level: "島民レベルの画面の見出し",
  daily: "デイリー依頼の画面の見出し",
  book: "趣味の画面の図鑑の札",
  wear: "着せ替えの画面の見出し",
  shop: "売店の画面の見出し",
  market: "市場の画面の見出し",
  studio: "ショート編集所の画面の見出し",
  coop: "趣味の画面の島クエストの札",
  bag: "持ち物の画面の見出し",
  route: "行き方の画面の見出し",
};

/** 「？」ボタンの読み上げ名 */
export const help4Label = (id: Help4Id) => `${HELP4_NAME[id]}って？`;
