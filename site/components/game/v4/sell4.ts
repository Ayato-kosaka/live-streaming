/**
 * **売店で売れるもの**（V-B07-1「売店は、食材・料理・メディア素材・珍品を買い取る」。#1810 の依頼1）。
 *
 * 口の答えの `cook.foods`・`cook.dishes`（買い取り値は、クッキングの板と同じ `parts/cook.ts` の `sellPrice`）と
 * `shop.media`・`shop.rares`（珍品。前の口には無い。決定の記録 0141）を、売店の板（`ShopBench.tsx`）の行にする。送るのはどれも `shop.sell`（`{key, n}`）。1日の
 * 上限は無い（V-X08-7）。物語の第4話の手順「売店で、あまったものを売る」（K-77 の `sellShop`）は、
 * 素材をまだ持っていない時期に来るので、食材と料理が売店で売れないと先へ進めない。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く（自己テスト `gamev4_storyasks_selftest.mjs` が tsc に通して読む）。
 */

import { inBook4, partLine4, type HoldIn4 } from "./hold4";

/** 売店の板の1行 */
export type SellRow4 =
  | { kind: "food"; key: string; food: string; n: number; value: number }
  | { kind: "dish"; key: string; dish: string; star: number; n: number; value: number }
  | { kind: "media"; key: string; media: "video" | "photo"; name: string; star: number; n: number; value: number }
  | { kind: "rare"; key: string; name: string; n: number; value: number };

/** 読む欄（口の答えのうち、ここで読むところだけ） */
export type SellIn4 = {
  cook?: {
    foods?: readonly { key: string; food: string; n: number; value: number }[];
    dishes?: readonly { key: string; dish: string; star: number; n: number; value: number }[];
  };
  shop?: {
    media?: readonly { key: string; kind: "video" | "photo"; name: string; star: number; n: number; value: number }[];
    rares?: readonly { key: string; name: string; n: number; value: number }[];
  };
};

/**
 * 売れる行（食材 → 料理 → メディア素材 → 珍品の順。持っていない品と、値の無い品は並べない）。
 * @param v 口の答え
 * @return 行
 */
export function sellRows4(v: SellIn4): SellRow4[] {
  const ok = (n: number, value: number) => n > 0 && value > 0;
  return [
    ...(v.cook?.foods ?? []).filter((f) => ok(f.n, f.value)).map((f) => ({ kind: "food" as const, key: f.key, food: f.food, n: f.n, value: f.value })),
    ...(v.cook?.dishes ?? [])
      .filter((d) => ok(d.n, d.value))
      .map((d) => ({ kind: "dish" as const, key: d.key, dish: d.dish, star: d.star, n: d.n, value: d.value })),
    ...(v.shop?.media ?? [])
      .filter((m) => ok(m.n, m.value))
      .map((m) => ({ kind: "media" as const, key: m.key, media: m.kind, name: m.name, star: m.star, n: m.n, value: m.value })),
    ...(v.shop?.rares ?? []).filter((r) => ok(r.n, r.value)).map((r) => ({ kind: "rare" as const, key: r.key, name: r.name, n: r.n, value: r.value })),
  ];
}

/** 1回に売れる数の上限（口の `shop.sell` が受ける `n` の上限と同じ） */
export const SELL_MAX4 = 999;

/**
 * 選んだ数を、いま売れる数の中に収める（売ったあとに持っている数が減っても、減った数で止まる）。
 * @param n 選んだ数
 * @param have 持っている数
 * @return 1 から持っている数まで
 */
export const sellCount4 = (n: number, have: number): number => Math.max(1, Math.min(Math.floor(n) || 1, have, SELL_MAX4));

/**
 * 「ぜんぶ」を出してよいか。食材と自分の料理だけ。食べた店の写真・撮った名所の写真は図鑑や編集所の素材で、まとめて手放すと
 * 取り返せない思い出なので、数を選んで売るところまでにする。旅で見つけためずらしい品も同じ（V-E04-2）。
 * @param row 行
 * @return 出すか
 */
export const sellAll4 = (row: Pick<SellRow4, "kind">): boolean => row.kind === "food" || row.kind === "dish";

/**
 * **物語や案内が、こちらから選んで売らせてよい行**（めずらしい品は、本人が選んだときだけ売る。V-E04-2）。
 * @param rows 行
 * @return 珍品を除いた行（並びのまま）
 */
export const askSell4 = <T extends { kind: string }>(rows: readonly T[]): T[] => rows.filter((r) => r.kind !== "rare");

/**
 * 品を売る・売りに出す前に言うこと（V-E04-2・V-A02-3。売店と市場で同じ）。言うことが無ければ空。
 * - めずらしい品: 1つだけの品だと分かり、自分で見つけた品なら、図鑑と着せ替えに残ること
 * - 買っただけの品が、これで手元から無くなる: 手に持っている品が外れること・着せ替えからも無くなること
 * @param v 口の答え
 * @param key 品の鍵
 * @param have 持っている数
 * @param n 手放す数
 * @param verb 手放す操作（「売ると」「出すと」）
 * @return 文ごとの句の並び（画面は文を1つずつ行の頭から始め、句の切れ目でだけ折る）
 */
export function sellLine4(v: HoldIn4, key: string, have: number, n: number, verb: string): string[][] {
  const rare = key.startsWith("r:");
  const part = partLine4(v, { [key]: n }, verb);
  const then = part.length ? part : rare && inBook4(v, key) === true ? ["売っても、", "図鑑と", "着せ替えにはのこるよ"] : [];
  const what = rare ? [...(have === 1 ? ["1つだけの"] : []), then.length ? "めずらしい品だよ。" : "めずらしい品だよ"] : [];
  return [what, then].filter((x) => x.length > 0);
}

/**
 * 売るときに送る中身（クッキングの板と同じ `shop.sell`）。
 * @param row 行
 * @param n 売る数（既定は1つ）
 * @return 送る中身
 */
export function sellBody4(row: { key: string }, n = 1): { type: "shop.sell"; key: string; n: number } {
  return { type: "shop.sell", key: row.key, n: Math.max(1, Math.min(Math.floor(n) || 1, SELL_MAX4)) };
}

/**
 * 売った品の種類（`got.sold.key` から。知らない形なら null）。
 * @param key 品の鍵（`m:<食材>`・`d:<料理>:<星>`・`v:…`・`f:…`・`r:<珍品>`）
 * @return 種類と、品の id
 */
export function soldOf4(key: string): { kind: "food" | "dish" | "video" | "photo" | "rare"; id: string } | null {
  if (key.startsWith("m:")) return { kind: "food", id: key.slice(2) };
  const d = /^d:([a-z0-9-]+):\d+$/.exec(key);
  if (d) return { kind: "dish", id: d[1] };
  if (key.startsWith("r:")) return { kind: "rare", id: key.slice(2) };
  if (key.startsWith("v:")) return { kind: "video", id: key.split(":")[1] ?? "" };
  if (key.startsWith("f:")) return { kind: "photo", id: key.split(":")[1] ?? "" };
  return null;
}
