/**
 * **売店で売れるもの**（V-B07-1「売店は、食材・料理・メディア素材を買い取る」。#1810 の依頼1）。
 *
 * 口の答えの `cook.foods`・`cook.dishes`（買い取り値は、クッキングの板と同じ `parts/cook.ts` の `sellPrice`）と
 * `shop.media` を、売店の板（`ShopBench.tsx`）の行にする。送るのはどれも `shop.sell`（`{key, n}`）。1日の
 * 上限は無い（V-X08-7）。物語の第4話の手順「売店で、あまったものを売る」（K-77 の `sellShop`）は、
 * 素材をまだ持っていない時期に来るので、食材と料理が売店で売れないと先へ進めない。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く（自己テスト `gamev4_storyasks_selftest.mjs` が tsc に通して読む）。
 */

/** 売店の板の1行 */
export type SellRow4 =
  | { kind: "food"; key: string; food: string; n: number; value: number }
  | { kind: "dish"; key: string; dish: string; star: number; n: number; value: number }
  | { kind: "media"; key: string; media: "video" | "photo"; name: string; star: number; n: number; value: number };

/** 読む欄（口の答えのうち、ここで読むところだけ） */
export type SellIn4 = {
  cook?: {
    foods?: readonly { key: string; food: string; n: number; value: number }[];
    dishes?: readonly { key: string; dish: string; star: number; n: number; value: number }[];
  };
  shop?: {
    media?: readonly { key: string; kind: "video" | "photo"; name: string; star: number; n: number; value: number }[];
  };
};

/**
 * 売れる行（食材 → 料理 → メディア素材の順。持っていない品と、値の無い品は並べない）。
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
 * 取り返せない思い出なので、数を選んで売るところまでにする。
 * @param row 行
 * @return 出すか
 */
export const sellAll4 = (row: Pick<SellRow4, "kind">): boolean => row.kind !== "media";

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
 * @param key 品の鍵（`m:<食材>`・`d:<料理>:<星>`・`v:…`・`f:…`）
 * @return 種類と、食材か料理の id
 */
export function soldOf4(key: string): { kind: "food" | "dish" | "video" | "photo"; id: string } | null {
  if (key.startsWith("m:")) return { kind: "food", id: key.slice(2) };
  const d = /^d:([a-z0-9-]+):\d+$/.exec(key);
  if (d) return { kind: "dish", id: d[1] };
  if (key.startsWith("v:")) return { kind: "video", id: key.split(":")[1] ?? "" };
  if (key.startsWith("f:")) return { kind: "photo", id: key.split(":")[1] ?? "" };
  return null;
}
