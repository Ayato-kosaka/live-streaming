/**
 * **売店で売れるもの**（V-B07-1「売店は、食材・料理・メディア素材を買い取る」。#1810 の依頼1）。
 *
 * 口の答えの `cook.foods`・`cook.dishes`（買い取り値は、クッキングの板と同じ `parts/cook.ts` の `sellPrice`）と
 * `shop.media` を、売店の板（`ShopBench.tsx`）の行にする。送るのはどれも `shop.sell`（`{key, n}`）で、1日の上限
 * （K-57 の `buybackCapPerDay`）は3つで1つ。物語の第4話の手順「売店で、あまったものを売る」（K-77 の `sellShop`）は、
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

/**
 * 1つ売るときに送る中身（クッキングの板と同じ `shop.sell`）。
 * @param row 行
 * @return 送る中身
 */
export function sellBody4(row: { key: string }): { type: "shop.sell"; key: string; n: number } {
  return { type: "shop.sell", key: row.key, n: 1 };
}

/**
 * 1つ売れるか（その日の買い取りの上限を超えない）。
 * @param row 行
 * @param sold その日に受け取ったコインと上限
 * @return 売れるなら true
 */
export function canSell4(row: { n: number; value: number }, sold: { coins: number; cap: number }): boolean {
  return row.n > 0 && sold.coins + row.value <= sold.cap;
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
