/**
 * **売店とアプリのバフの部品**（段11。`docs/island-game-v4.md` 9章 V-D04・19章 V-B07。#1772）。
 *
 * 操作は2つ。どちらも**スタミナを書かない**（バフはスタミナを戻さない。V-D04-6。動かしたら受け口の見張りが断る）。
 *
 * | 操作 | 本文 | すること |
 * | --- | --- | --- |
 * | `shop.buy` | `{key, n}` | 食材（`m:<食材>`。K-57）かバフの品（`b:<アプリ>`。K-19）を買う |
 * | `buff.use` | `{app}` | 持っているバフの品を1つ使い、効かせる（効いているあいだは断る。V-D04-5） |
 *
 * - 売店に売る操作（`shop.sell`）は段5の部品（`parts/cook.ts`）にあり、段11で動画素材の買い取りを足した
 * - 売らない品（料理・珍品・メディア素材・地域の素材）は本文の形で断る（V-B07-4。1日の枠も使わない）
 * - バフの品は、効く趣味が開いていなければ買えない・使えない（`locked`。V-D04-6: 開いていないものを開かない）
 * - 行動は出さない（導入クエストとデイリーに、売店で買う・バフを使う手順は無い）
 *
 * 画面に返す欄 `shop`（`shop.ts` の `shopView`）は、売る食材・その日の数え・バフの値段と持っている数と効いている
 * 様子・売れるメディア素材。
 */

import {BUFF_APPS4, type BuffApp4} from "../buff";
import {dayEnd4} from "../day";
import {defineOp, type Part4} from "../engine";
import {buyShop, salePrice, shopView, useBuffItem} from "../shop";

const buyOp = defineOp<{key: string; n: number}>({
  type: "shop.buy",
  parse(b) {
    const n = b.n === undefined ? 1 : b.n;
    if (typeof b.key !== "string" || salePrice(b.key) === null ||
      typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 999) {
      return null;
    }
    return {key: b.key, n};
  },
  run(s, b, c) {
    const r = buyShop(s, b.key, b.n, c.world.island, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {bought: r}};
  },
});

const useOp = defineOp<{app: BuffApp4}>({
  type: "buff.use",
  parse: (b) => typeof b.app === "string" &&
    (BUFF_APPS4 as readonly string[]).includes(b.app) ?
    {app: b.app as BuffApp4} : null,
  run(s, b, c) {
    const r = useBuffItem(s, b.app, c.world.island, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {used: {app: b.app, left: r.left}}};
  },
});

/** 売店とアプリのバフの部品 */
export const shopPart: Part4 = {
  name: "shop",
  ops: [buyOp, useOp],
  view: (s, c) => shopView(s, c.world.island, c.now),
  /* その日に売り買いした数は、日の切れ目で 0 に戻る */
  next: (_s, c) => dayEnd4(c.now),
};
