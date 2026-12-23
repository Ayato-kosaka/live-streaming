/**
 * **施設の画面が引く絵の割り当て（都市・乗り物・品の鍵）。**（VU-10・VU-11・VU-60）
 *
 * 絵そのものは絵の目録（`site/public/game/art.json`）と品の表（`pics.ts`・`content/recipes.ts`・`content/apps.ts`）に在り、
 * ここに在るのは「どの都市・乗り物を、どの絵で見せるか」の割り当てだけ。名前と絵を書き写さない。
 *
 * - **都市の絵**は、その都市で配信のときに見た名所の絵（名所の予定地の建った絵 `<名所>:built`）。名所の無い都市
 *   （ティミショアラ）は、その都市で見た珍品の絵（クリスマスマーケットの回転木馬）
 * - **乗り物の絵**は V3 の乗り物の絵（`Ride.tsx` の目録の鍵 `errand-*`）を Ver.4 の4段に当てる。徒歩は歩く靴の絵
 *   （旅歩きのアイコンと同じ絵）。市バスの絵はまだ無いので、街の乗り物のトラムの絵で代える
 */

import { appBySlug } from "@/content/apps";
import { recipeBySlug } from "@/content/recipes";
import { MATERIALS } from "@/content/game";
import { gameSize } from "../../../art";
import type { BagItem4, Ride4, View4 } from "../../api4";
import { dishPic4, foodPic4, mediaPic4 } from "../../pics";
import { iconSrc4, itemLook4 } from "../table4";

/** 都市 → 絵の目録の鍵 */
export const CITY_ART4: Readonly<Record<string, string>> = {
  tirana: "white-stairs:built",
  skopje: "statue-bridge:built",
  sofia: "mineral-baths:built",
  bucharest: "light-bookstore:built",
  timisoara: "city-timisoara",
  belgrade: "cobble-street:built",
};

/**
 * 都市の絵。
 * @param id 都市
 * @return 絵の場所（無ければ null）
 */
export const cityArt4 = (id: string | null): string | null => (id && CITY_ART4[id] ? (gameSize(CITY_ART4[id])?.src ?? null) : null);

/** 乗り物 → 絵の目録の鍵（`/` で始まるものはそのまま） */
export const RIDE_ART4: Readonly<Record<Ride4, string>> = {
  walk: iconSrc4("travel"),
  bus: "errand-citybus",
  mini: "errand-minibus",
  flix: "errand-coach",
};

/**
 * 乗り物の絵。
 * @param id 乗り物
 * @return 絵の場所（無ければ null）
 */
export function rideArt4(id: string | null): string | null {
  const k = id ? RIDE_ART4[id as Ride4] : undefined;
  if (!k) return null;
  return k.startsWith("/") ? k : (gameSize(k)?.src ?? null);
}

/** 食材の名前（決まりの表に無い都市の素材は、口の `travel.names.foods`） */
export const foodName4 = (id: string, more?: Record<string, string>): string => MATERIALS.find((m) => m.id === id)?.name ?? more?.[id] ?? id;

/** 品の名前と絵 */
export type Look4 = { name: string; art: string | null; star: number };

/**
 * 品の鍵（`m:<食材>`・`d:<料理>:<星>`・`v:<料理>:<星>`・`f:<名所>:<星>`・`b:<アプリ>`・`r:<珍品>`）から、名前と絵。
 * 持ち物に在る品は持ち物の表（`itemLook4`）から引き、無い品（市場の売り台）は口が返した名前と絵（`more`）。
 * @param key 品の鍵
 * @param view 口の答え（持ち物・都市の素材の名前）
 * @param more 口が返した、素材の名前と絵（市場の `names`・`pics`）
 * @return 名前と絵と星
 */
export function lookOf4(key: string, view: View4, more?: { names?: Record<string, string>; pics?: Record<string, string> }): Look4 {
  const [head, id = "", s] = key.split(":");
  const star = s ? Number(s) || 0 : 0;
  const it: BagItem4 | undefined = view.bag?.items.find((x) => x.key === key);
  if (it) {
    const l = itemLook4(it);
    return { name: l.name, art: l.art, star: it.star };
  }
  if (head === "m") return { name: foodName4(id, view.travel?.names?.foods), art: foodPic4(id), star: 0 };
  if (head === "d") return { name: recipeBySlug(id)?.name ?? id, art: dishPic4(id), star };
  if (head === "b") {
    const app = appBySlug(id);
    return { name: app?.name ?? id, art: app?.logo ?? null, star: 0 };
  }
  return { name: more?.names?.[key] ?? id, art: mediaPic4(more?.pics?.[key]), star };
}
