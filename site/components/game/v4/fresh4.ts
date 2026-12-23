/**
 * **Ver.4 の島のメニューの赤い点。**（VU-15。読み方は移行の文書 表8-13）
 *
 * 赤い点は「新しく使えるようになった・まだ開いていない」ものだけに付け、数を付けない。Ver.4 の口の答え（`View4`）だけ
 * から数え、口へは何も送らない。
 *
 * | 点の付く項目 | 何を見るか | いつ消えるか |
 * | --- | --- | --- |
 * | 5つの趣味 | 趣味が開いた（影絵から色に変わった） | その趣味の画面を開いたとき |
 *
 * 付けないもの: 終わっていないデイリー依頼（CN-13 の4・V-G02-3）・届いた荷物や仕上がった料理などの「受け取れる」・
 * レベルが上がった・図鑑や持ち物が増えた・コインが増えた。どれも島の上の知らせ（VU-45）で返す。
 *
 * 覚え方は、いまの版の `../Menu.tsx` の `useMenuFresh` と同じ決まり: **はじめて数を見たときは点を出さない**（島に来た
 * 全員のメニューに最初から点が付くと、点の意味が無くなる）・数が減ったら覚えも下げる。覚える置き場は、いまの版と分ける
 * （`SEEN_KEY4`。いまの版の覚えを書き換えない）。「使えるようになる機能」（#1846）が入ったら、ここに行を足す。
 */

import type { Hobby4, View4 } from "./api4";

/** 点を付ける項目（いまは5つの趣味だけ） */
export type Dot4 = Hobby4;

export const DOT_TILES4: readonly Dot4[] = ["travel", "cook", "gourmet", "photo", "pet"];

/** 覚える置き場（いまの版は `menu-seen-2`。Ver.4 の前の決まりの覚えは `menu4-seen-1`） */
export const SEEN_KEY4 = "menu4-seen-2";

export type Seen4 = Partial<Record<Dot4, number>>;

const zero = (): Record<Dot4, number> => Object.fromEntries(DOT_TILES4.map((id) => [id, 0])) as Record<Dot4, number>;

/**
 * **開いたもの**の数（項目ごと。開いていれば 1）。レベル・コイン・デイリー・持ち物は数えない。
 * @param v 口の答え
 * @return 項目ごとの数
 */
export function countsOf4(v: View4): Record<Dot4, number> {
  const out = zero();
  for (const h of v.hobbies ?? []) if ((DOT_TILES4 as readonly string[]).includes(h.id)) out[h.id] = h.open ? 1 : 0;
  return out;
}

/**
 * 覚えを数に合わせる（はじめて見た数は覚えるだけ・減ったら下げる）。変わらなければ同じものを返す。
 * @param seen 覚え
 * @param now いまの数
 * @return 新しい覚え
 */
export function settleSeen4(seen: Seen4, now: Record<Dot4, number>): Seen4 {
  let next: Seen4 | null = null;
  for (const id of DOT_TILES4) {
    const v = seen[id];
    if (v === undefined || now[id] < v) {
      next ??= { ...seen };
      next[id] = now[id];
    }
  }
  return next ?? seen;
}

/**
 * 項目ごとの点（前に開いたときより増えた）。
 * @param seen 覚え（`settleSeen4` を通したもの）
 * @param counts いまの数（`countsOf4`）
 * @return 項目ごとの点
 */
export function dotsOf4(seen: Seen4, counts: Record<Dot4, number>): Record<Dot4, boolean> {
  const out = {} as Record<Dot4, boolean>;
  for (const id of DOT_TILES4) out[id] = seen[id] !== undefined && counts[id] > (seen[id] ?? 0);
  return out;
}
