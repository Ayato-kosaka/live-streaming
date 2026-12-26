/**
 * 島のくらし Ver.4 の**図鑑の書き込みの入口**（`docs/island-game-v4.md` 17章 V-E03-1〜V-E03-3・
 * V-E03-6。段10。#1771）。
 *
 * - 図鑑（書類の `dex`）と最高品質（`best`）を書くのは、ここの `firstDex` の**1本だけ**。遊びの部品は
 *   「自分の手で手に入れた」ところ（作った・食べた・撮った・旅で見つけた・迎えた）でだけ呼ぶ（V-E03-2）。
 *   市場で買う・売店で買う・品を受け取るところは呼ばない（種類を問わない。決定の記録 0141）
 * - 手に持てるか（着せ替えに付けられるか）も、ここの `mayHold4` の**1本だけ**で決める: 図鑑に自分で載せた品か、
 *   いま手元に1つ以上在る品（買った品を含む。V-A02-2）。手元から無くなった品は `dropHeld4` が外す（V-A02-3）
 * - 一度載ったら、載った時刻を動かさない。最高品質は大きいほうだけを書き、下がらない（V-E03-3）。
 *   品を売る・食べる・編集に入れる・ご飯にあげても、ここで書いたものは減らない（持ち物 `bag` と別の欄）
 * - 図鑑の報酬は、初めて載ったときの趣味の経験値の上乗せ（K-55）と、着せ替えに使えることだけ（V-E03-6）。
 *   **コイン・称号・島民経験値はここから出さない**。上乗せは、遊びの部品が経験値の式で `first` を見て足す
 * - そろえる前の書き込み（段4〜7）と、そろえた形は、移行の文書 表2-15
 *
 * 書類の形（`shape.ts`）と持ち物の数（`bag.ts`）だけを読む。ほかの遊びの部品を読まない（遊びの部品から読まれるため）。
 */

import {bagEntries4} from "./bag";
import {type DexKey4, type Life4} from "./shape";

/** 図鑑の部（V-E03-1） */
export type BookPart4 = "cook" | "dine" | "sight" | "trip" | "pet";

/** 図鑑の鍵の頭1つ（移行の文書 表1-5） */
export type BookKind4 = {
  head: string;
  part: BookPart4;
  /** 最高品質（星）を持つか */
  best: boolean;
  /** 品の枠に付けられる種類か（手に持つ絵を持つかは対象ごと。`bookview.ts` の `holdArt4`） */
  wear: boolean;
};

/**
 * **図鑑の鍵の種類**（表1-5 と同じ並び）。食材だけの部は置かない（V-E03-1）。地域の素材 `m:` は旅の記録の部
 */
export const BOOK_KINDS4: readonly BookKind4[] = [
  {head: "d", part: "cook", best: true, wear: true},
  {head: "o", part: "dine", best: true, wear: true},
  {head: "l", part: "sight", best: true, wear: true},
  {head: "t", part: "trip", best: false, wear: false},
  {head: "m", part: "trip", best: false, wear: false},
  {head: "r", part: "trip", best: false, wear: true},
  {head: "p", part: "pet", best: false, wear: false},
  {head: "k", part: "pet", best: false, wear: false},
];

/**
 * 鍵の種類。表に無い頭なら null。
 * @param {string} key 図鑑の鍵
 * @return {BookKind4 | null} 種類
 */
export function bookKind4(key: string): BookKind4 | null {
  const i = key.indexOf(":");
  if (i <= 0 || i === key.length - 1) return null;
  const head = key.slice(0, i);
  return BOOK_KINDS4.find((k) => k.head === head) ?? null;
}

/* ======================================================= 手に持てるか */

/**
 * 手元の品の鍵の頭（表1-4）→ 手に持つときの鍵の頭（図鑑の鍵と同じ。表1-5）。食材とアプリの品は、手に持つ絵が
 * 無いので入れない（V-A02-2）
 */
const HAND_HEADS4: ReadonlyMap<string, string> =
  new Map([["d", "d"], ["v", "o"], ["f", "l"], ["r", "r"]]);

/**
 * 手元の品の鍵を、手に持つときの鍵（図鑑の鍵と同じ形）にする。星は入らない（`d:<料理>:<星>` → `d:<料理>`、
 * 動画素材 `v:` → 外食 `o:`、写真素材 `f:` → 名所 `l:`）。手に持つ種類でなければ null。
 * @param {string} key 品の鍵
 * @return {DexKey4 | null} 手に持つときの鍵
 */
export function handKey4(key: string): DexKey4 | null {
  const [head, id] = key.split(":");
  const to = HAND_HEADS4.get(head);
  return to && id ? `${to}:${id}` as DexKey4 : null;
}

/**
 * いま手元に在る数（星のちがう同じ品は合わせて数える。市場に出しているあいだの品は手元に無い）。
 * @param {Life4} s 書類
 * @param {string} dexKey 手に持つときの鍵
 * @return {number} 数
 */
export function inHand4(s: Life4, dexKey: string): number {
  let n = 0;
  for (const [key, have] of bagEntries4(s, s.island)) {
    if (handKey4(key) === dexKey) n += have;
  }
  return n;
}

/**
 * **手に持てる品か**（V-A02-2・決定の記録 0141）: 図鑑に自分で載せた品か、いま手元に1つ以上在る品。自分の姿・
 * 持ち物・着せ替えの操作・アラートと住人の札・物語の手順は、どれもここを通す（手に持つ絵が在るかは
 * `bookview.ts` の `canWear4` が合わせて見る）。
 * @param {Life4} s 書類
 * @param {string} dexKey 手に持つときの鍵
 * @return {boolean} 手に持てるか
 */
export function mayHold4(s: Life4, dexKey: string): boolean {
  return s.dex?.[dexKey] !== undefined || inHand4(s, dexKey) > 0;
}

/**
 * **手元から無くなった品を、着せ替えから外す**（V-A02-3）。品が減る操作ごとに書き足さず、取引の頭と、通った操作の
 * 終わりで1度ずつ見る（`engine.ts`）。図鑑に自分で載せた品は、手元に無くても外れない。
 * @param {Life4} s 書類（書き換える）
 * @return {boolean} 外したか
 */
export function dropHeld4(s: Life4): boolean {
  const item = s.wear?.item;
  if (typeof item !== "string" || mayHold4(s, item)) return false;
  s.wear = {...s.wear, item: null};
  return true;
}

/**
 * **図鑑を書く操作の一覧**（操作 → 載せる鍵の頭）。図鑑を書く遊びの部品を足したら、ここに1行足す。
 * 自己テスト（`game_v4_book_selftest.mjs` の BK-6）が、`firstDex` を呼ぶ部品とこの表を突き合わせ、
 * 表の操作ごとに「初めて載った回と、もう載っていた回の差は、趣味の経験値の上乗せ（K-55）と図鑑の欄だけ」を見る
 * （ペットの図鑑は上乗せを足さないので、差は図鑑の欄だけ。移行の文書 表2-15）
 */
export const BOOK_OPS4: Readonly<Record<string, readonly string[]>> = {
  "cook.end": ["d"],
  "gourmet.finish": ["o"],
  "photo.finish": ["l"],
  "trip.take": ["t", "m", "r"],
  "story.step": ["p"],
  "pet.care": ["k"],
};

/**
 * **図鑑に載せる（入口は1本）。** 初めて載ったときだけ時刻を書いて true を返す（載った時刻は動かさない）。
 * 星を渡したら、最高品質を持つ種類（料理・外食・名所）だけ、大きいほうを書く（下がらない。V-E03-3）。
 * @param {Life4} s 書類（書き換える）
 * @param {DexKey4} key 図鑑の鍵（表1-5）
 * @param {number} now いま
 * @param {number} star 手に入れた星（最高品質を持つ種類だけ。無ければ書かない）
 * @return {boolean} 初めて載ったか
 */
export function firstDex(
  s: Life4,
  key: DexKey4,
  now: number,
  star?: number,
): boolean {
  const first = !(s.dex && s.dex[key] !== undefined);
  if (first) s.dex = {...s.dex, [key]: now};
  if (star !== undefined && bookKind4(key)?.best &&
    Number.isInteger(star) && star >= 1) {
    const was = Number(s.best?.[key]) || 0;
    if (star > was) s.best = {...s.best, [key]: star};
  }
  return first;
}

/**
 * **珍品の数と図鑑をそろえる**（取引の頭。`engine.ts` の `fill4`。決定の記録 0141）。何も無ければ何も書かない。
 *
 * - 前の版の部品が持ち物 `bag` に入れた珍品（版を戻したあいだに、出品を取り下げた・受け取ったとき）を、手元の数
 *   `rares` へ移す。移した鍵は `bag` から消すので、二度は足さない
 * - 売り買いが始まる前に旅で見つけたのに、図鑑に無い珍品を、図鑑に載せる。始まる前の珍品は、手に入れた時刻
 *   （`bagAt` の `r:`）を持たない。時刻を持つ品は、市場で買っただけかもしれないので載せない（V-E03-2）
 * @param {Life4} s 書類（書き換える）
 * @return {number} 直した数
 */
export function settleRares4(s: Life4): number {
  let n = 0;
  for (const [key, raw] of Object.entries(s.bag ?? {})) {
    if (!key.startsWith("r:")) continue;
    const id = key.slice(2);
    const add = Math.max(0, Math.floor(Number(raw) || 0));
    s.bag = {...s.bag};
    delete s.bag[key];
    if (add) {
      s.rares = {...s.rares, [id]: (Number(s.rares?.[id]) || 0) + add};
    }
    n++;
  }
  for (const [id, have] of Object.entries(s.rares ?? {})) {
    if (!(Number(have) > 0) || s.dex?.[`r:${id}`] !== undefined ||
      s.bagAt?.[`r:${id}`] !== undefined) continue;
    firstDex(s, `r:${id}`, Number(s.made) || 0);
    n++;
  }
  return n;
}
