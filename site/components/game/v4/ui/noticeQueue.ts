/**
 * **知らせの列の決まり。**（VU-45。画面を知らない純粋な関数だけ。自己テスト `site/selftest/gamev4_notice_selftest.mjs`）
 *
 * 前は来た順に1枚ずつ 1.5 秒で出し、上限もまとめも無かった。売店で続けて 14 個売ると「コイン +4」が店を出たあとも
 * 20 秒続き、そのあいだの別の操作の返事も後ろに回っていた。いまは次の形:
 *
 * - 同じ種類（「コイン +4」と「コイン +4」）は1枚のまま、数を足す（「コイン +8」）。同じ字は1枚のまま、出す長さだけ数え直す
 * - 名所の進み（`quest`）は、4軒ぶんで1枚。続けて採ったら、軒ごとに数を足す（VU-31-1）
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

/** 名所の進みの1軒（`api4.ts` の `Quest4`） */
type Q4 = { id: string; add: number; hot: boolean };
/** 列に入れるもの */
type Say4 = Said & { quest?: readonly Q4[] };

/** 同じ名所の分を足す（続けた採集・編集のまとめ受け取り）。並びは、効いた名所が先・多く入った順 */
export function sumQuest4(a: readonly Q4[], b: readonly Q4[]): Q4[] {
  const ids = [...new Set([...a, ...b].map((q) => q.id))];
  return ids
    .map((id) => {
      const hit = [...a, ...b].filter((q) => q.id === id);
      return { id, add: hit.reduce((n, q) => n + q.add, 0), hot: hit.some((q) => q.hot) };
    })
    .filter((q) => q.add > 0)
    .sort((x, y) => Number(y.hot) - Number(x.hot) || y.add - x.add);
}

/** 横に並べられる短い知らせか（「トマト +1」と、名所の進み） */
const short4 = (x: Say4): boolean => !!x.quest || !!sumOf4(x.text);

/**
 * いま見せる知らせ。板の上では古い順に `SHOW_MAX` 枚。島の上では1段だけ: 先頭が短い知らせ（「トマト +1」）なら、短いものを
 * `ROW_MAX` 個まで横に並べ、長い1行なら、それだけを出す。
 * @param q 列
 * @param isle 島の上か
 * @return 見せる知らせ
 */
export function shownNotices4<T extends Say4>(q: readonly Queued4<T>[], isle: boolean): Queued4<T>[] {
  if (!isle) return q.slice(0, SHOW_MAX);
  if (!q.length || !short4(q[0])) return q.slice(0, 1);
  return q.filter(short4).slice(0, ROW_MAX);
}

/**
 * 列に1枚足す（同じ種類が残っていれば、その1枚に足す。品は、名前が同じでも星が違えば別の1枚にする）。
 * @param q いまの列
 * @param n 知らせ
 * @param id 新しい1枚の番号
 * @return 新しい列
 */
export function addNotice4<T extends Say4>(q: readonly Queued4<T>[], n: T, id: number): Queued4<T>[] {
  if (n.quest) {
    const add = n.quest;
    const was = q.findIndex((x) => x.quest);
    if (was >= 0) return q.map((x, i) => (i === was ? { ...x, quest: sumQuest4(x.quest ?? [], add), bump: x.bump + 1 } : x));
  }
  const s = sumOf4(n.text);
  const at = n.quest ? -1 : q.findIndex((x) => x.item === n.item && (s ? sumOf4(x.text)?.name === s.name : typeof n.text === "string" && x.text === n.text));
  if (at >= 0) {
    const old = q[at];
    const text = s ? `${s.name}${(s.n + (sumOf4(old.text)?.n ?? 0)).toLocaleString("ja-JP")}` : n.text;
    return q.map((x, i) => (i === at ? { ...x, ...n, text, id: x.id, bump: x.bump + 1 } : x));
  }
  const out = [...q, { ...n, id, bump: 0 }];
  return out.length > KEEP_MAX ? out.slice(out.length - KEEP_MAX) : out;
}
