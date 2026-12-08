/**
 * **遊ぶ層の字。** 断られた理由・持ち物の名前・残り時間の言いかたを、1か所で持つ。
 *
 * 書くのは**その人がこれから何をするか**だけ（`docs/island-standards.md` §6）。
 * 時計がどこにあるか、誰が決めるか、のような仕組みの話はしない。絵文字は使わない。
 */

import { ERRAND_TIERS, MARKET, MATERIALS, type ItemKey, type MaterialId, type Me, type Why } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { MATERIAL_ART, artUrl } from "./art";

/** 断られたときの1行 */
export const WHY: Record<Why, string> = {
  signin: "ログインすると、ここから遊べます",
  closed: "いま島につながりません。少しあとで、もう一度",
  "bad-request": "うまくいきませんでした。もう一度どうぞ",
  "no-recipe": "このレシピを、まだ持っていません",
  "no-material": "材料が足りません",
  busy: "いま使っているところです",
  "not-done": "まだできあがっていません",
  "stove-closed": "このかまどは、まだ使えません",
  coins: "コインが足りません",
  jewels: "ジュエルが足りません",
  "ad-limit": "きょうの分は、もう見ました",
  "ad-off": "いまは見られません",
  limit: "はじめの1回は、もう使いました",
  "listing-limit": `いっぺんに出せるのは ${MARKET.maxListings} つまでです`,
  "sold-out": "売り切れました",
  gone: "もう片づいていました",
};

/** 受け取っていないものの上限。いっぺんに出せる数より先に当たったら、受け取りを促す */
export const UNCLAIMED_FULL = "受け取っていないものが、たまっています。先に受け取ってから出しましょう";

/**
 * 出せない理由の1行。口は2つの上限（いっぺんに出せる数・受け取らずに持てる数）を同じ `listing-limit` で
 * 断るので、どちらに当たったかはこちらの持ち物から見分ける。
 */
export function listingWord(me: Pick<Me, "listings">): string {
  return me.listings.length >= MARKET.maxUnclaimed ? UNCLAIMED_FULL : WHY["listing-limit"];
}

/** 素材の名前 */
export const materialName = (id: MaterialId) => MATERIALS.find((m) => m.id === id)?.name ?? id;

/** 料理の名前 */
export const dishName = (slug: string) => recipeBySlug(slug)?.name ?? slug;

/** 持ち物の鍵（`m:flour` `d:ajillo`）から、名前と絵 */
export function itemOf(key: ItemKey): { name: string; img: string; dish: boolean; id: string } {
  if (key.startsWith("d:")) {
    const slug = key.slice(2);
    const r = recipeBySlug(slug);
    return { name: r?.name ?? slug, img: artUrl(r?.icon ?? "food-plate-deep"), dish: true, id: slug };
  }
  const id = key.slice(2) as MaterialId;
  return { name: materialName(id), img: artUrl(MATERIAL_ART[id] ?? "sack"), dish: false, id };
}

/** 料理の絵 */
export const dishImg = (slug: string) => artUrl(recipeBySlug(slug)?.icon ?? "food-plate-deep");

/** おつかいの行き先の言いかた */
export const tierName = (id: string) => ERRAND_TIERS.find((t) => t.id === id)?.name ?? "";

/** 分を「15分」「2時間」「8時間」に */
export function minutesWord(min: number): string {
  if (min < 60) return `${Math.round(min)}分`;
  const h = Math.floor(min / 60);
  const m = Math.round(min - h * 60);
  return m ? `${h}時間${m}分` : `${h}時間`;
}

/** 残り（ミリ秒）を「あと 12:04」「あと 1時間20分」に */
export function leftWord(ms: number): string {
  if (ms <= 0) return "できあがり";
  const s = Math.ceil(ms / 1000);
  if (s < 3600) {
    const m = Math.floor(s / 60);
    return `あと ${m}:${String(s % 60).padStart(2, "0")}`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return m ? `あと ${h}時間${m}分` : `あと ${h}時間`;
}

/** コインの数 */
export const coinWord = (n: number) => `${n.toLocaleString("ja-JP")}`;
