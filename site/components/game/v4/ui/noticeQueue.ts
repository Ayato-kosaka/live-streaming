/**
 * **知らせの列の決まり。**（VU-45。画面を知らない純粋な関数だけ。自己テスト `site/selftest/gamev4_notice_selftest.mjs`）
 *
 * 前は来た順に1枚ずつ 1.5 秒で出し、上限もまとめも無かった。売店で続けて 14 個売ると「コイン +4」が店を出たあとも
 * 20 秒続き、そのあいだの別の操作の返事も後ろに回っていた。いまは次の形:
 *
 * - 同じ種類（「コイン +4」と「コイン +4」）は1枚のまま、数を足す（「コイン +8」）。同じ字は1枚のまま、出す長さだけ数え直す
 * - 同時に見せるのは `SHOW_MAX` 枚まで重ねて出す（待たせない）。列は `KEEP_MAX` 枚まで。あふれたら古い順に捨てる
 */

/** 島の上で横に並べる数（1段） */
export const ROW_MAX = 2;
/** 同時に見せる枚数（板を開いているあいだ） */
export const SHOW_MAX = 3;
/** 列に残す枚数（見せている分を含む） */
export const KEEP_MAX = 6;

/** 列の1枚（`bump` はまとめた回数。変わったら出す長さを数え直す） */
export type Queued4<T> = T & { id: number; bump: number };

/** 知らせのうち、列が見るところ（`item` は品の鍵。星ちがいの同じ品は鍵が違う） */
type Said = { text: unknown; item?: string };

/**
 * 「コイン +4」を、名前と数に分ける（足し算でまとめられる字だけ。数が2つ在る字はまとめない）。
 * @param text 知らせの字
 * @return 名前と数（まとめられなければ null）
 */
export function sumOf4(text: unknown): { name: string; n: number } | null {
  if (typeof text !== "string") return null;
  const m = /^([^+]+\+)([\d,]+)$/.exec(text);
  return m ? { name: m[1], n: Number(m[2].replaceAll(",", "")) } : null;
}

/**
 * いま見せる知らせ。板の上では古い順に `SHOW_MAX` 枚。島の上では1段だけ: 先頭が短い知らせ（「トマト +1」）なら、短いものを
 * `ROW_MAX` 個まで横に並べ、長い1行なら、それだけを出す。
 * @param q 列
 * @param isle 島の上か
 * @return 見せる知らせ
 */
export function shownNotices4<T extends { text: unknown }>(q: readonly Queued4<T>[], isle: boolean): Queued4<T>[] {
  if (!isle) return q.slice(0, SHOW_MAX);
  if (!q.length || !sumOf4(q[0].text)) return q.slice(0, 1);
  return q.filter((x) => sumOf4(x.text)).slice(0, ROW_MAX);
}

/**
 * 列に1枚足す（同じ種類が残っていれば、その1枚に足す。品は、名前が同じでも星が違えば別の1枚にする）。
 * @param q いまの列
 * @param n 知らせ
 * @param id 新しい1枚の番号
 * @return 新しい列
 */
export function addNotice4<T extends Said>(q: readonly Queued4<T>[], n: T, id: number): Queued4<T>[] {
  const s = sumOf4(n.text);
  const at = q.findIndex((x) => x.item === n.item && (s ? sumOf4(x.text)?.name === s.name : typeof n.text === "string" && x.text === n.text));
  if (at >= 0) {
    const old = q[at];
    const text = s ? `${s.name}${(s.n + (sumOf4(old.text)?.n ?? 0)).toLocaleString("ja-JP")}` : n.text;
    return q.map((x, i) => (i === at ? { ...x, ...n, text, id: x.id, bump: x.bump + 1 } : x));
  }
  const out = [...q, { ...n, id, bump: 0 }];
  return out.length > KEEP_MAX ? out.slice(out.length - KEEP_MAX) : out;
}
