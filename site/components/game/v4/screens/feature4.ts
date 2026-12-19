/**
 * 島民レベルで「使えるようになる機能」の名前と絵（鍵は `functions/src/game/v4/level.ts` の `FEATURES4`。VU-65）。
 * 島民レベルの画面（`Level4.tsx`）と、レベルが上がったときのカード（`reply4.ts`）が同じ表を引く。
 * 前はこの表が `Level4.tsx` の中だけにあり、カードは鍵（`book`・`wear` など）をそのまま字に出していた。
 * 施設は行き先の表の名前と場所の絵、画面はメニューのアイコンを使う（新しい絵を作らない）
 */

import { gameSize } from "../../art";
import { PLACES4 } from "../district";
import { BASIC4 } from "../Menu4";
import type { Feature4 } from "../api4";
import { iconSrc4, placeArt4 } from "./table4";

/** メニューの基本の項目の名前（`Menu4.tsx` の `BASIC4`。字を書き写さない） */
const basic = (id: string): string => BASIC4.find((b) => b.id === id)?.label ?? "";

export const FEATURE4: Readonly<Record<Feature4, { name: string; art: string | null }>> = {
  gather: { name: PLACES4.gather.name, art: placeArt4("gather") },
  book: { name: "図鑑", art: gameSize("menu-book")?.src ?? null },
  wear: { name: basic("wear"), art: iconSrc4("wear") },
  store: { name: PLACES4.store.name, art: placeArt4("store") },
  market: { name: PLACES4.market.name, art: placeArt4("market") },
  recipe: { name: PLACES4.recipe.name, art: placeArt4("recipe") },
  rest: { name: "休む場所", art: gameSize("hammam")?.src ?? null },
  edit: { name: PLACES4.edit.name, art: placeArt4("edit") },
  daily: { name: basic("daily"), art: iconSrc4("daily") },
  buffs: { name: "アプリの棚", art: gameSize("store-shelf")?.src ?? null },
  "pet-wear": { name: "ペットを連れて歩く", art: iconSrc4("wear") },
};
