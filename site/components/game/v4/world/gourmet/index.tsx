"use client";

/**
 * **島の中の遊び: 美食家（通りの匂い → 店を見つける → 席に着く → 写真）。**（VU-103）
 *
 * | ファイル | 持つもの |
 * | --- | --- |
 * | `table.ts` | 気配の数・店の寸法・ひとこと（1つの表） |
 * | `reach.ts` | どこに着けば「入る」が出るか |
 * | `store.ts` | どこにどの店が開いているか（口の時刻と、島の時計） |
 * | `road.ts` | 匂いの帯が乗る、道の並び |
 * | `shop.ts` | 店の見え方5つ・軒の灯り・看板と、頭の上の印 |
 * | `post.ts` | 通りの入口の、小さな立て看板 |
 * | `room.ts` | 席（透けた壁の奥の部屋・机・皿・湯気） |
 * | `Layer.tsx` | 歩いているあいだの気配 |
 * | `Peek.tsx` | 持っていない料理の店をのぞく |
 * | `Meal.tsx` | 席に着いてから、店を出るまで |
 */

import type { ExtraSpot } from "../../../scene";
import type { View4 } from "../../api4";
import { eateryOf } from "../../screens/place/fields4";
import { SHOPS4 } from "../../district";
import type { WorldPlay4 } from "../plays";
import Layer from "./Layer";
import { actWord4, doing4, openOf4 } from "./store";
import { footOf4 } from "./table";

/** 開いた店と屋台だけが、決めるボタンの的になる。閉まった店は、行き先（道を出す先）としてだけ残す。まだ美食家が始まっていない人には、
    錠と始まるレベルを言う的として残す（`Isle4.tsx` の `spotAction`） */
function spots(v: View4): ExtraSpot[] {
  const opens = openOf4(v);
  const shut = v.places?.diner?.open === false;
  const shops = SHOPS4.map((s) => {
    const open = opens.some((o) => o.at === s.at);
    return { id: s.spot, x: s.stand[0], y: s.stand[1], focus: open || shut, ...(open ? { shop: footOf4(s.at, s.foot) } : {}) };
  });
  const carts = opens.filter((o) => o.at.startsWith("cart:")).map((o) => ({ id: o.spot, x: o.stand[0], y: o.stand[1], focus: true, shop: footOf4(o.at, o.foot) }));
  return [...shops, ...carts];
}

export const gourmet4: WorldPlay4 = {
  id: "gourmet",
  ready: true,
  spots,
  act: (spot, v) => {
    const o = openOf4(v).find((x) => x.spot === spot);
    return o ? { label: actWord4(o), run: () => doing4.enter?.(spot), cost: o.resume || !o.own ? undefined : eateryOf(v)?.cost } : null;
  },
  Layer,
};
