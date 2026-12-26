/**
 * 島のくらし Ver.4 の**持ち物の画面に返す1つの欄**（`docs/island-game-v4-screens.md` VU-31〜VU-33）。
 *
 * - 持ち物（書類の `bag`）の全種類と、珍品（手元の数 `rares`。V-E04-2）を、**1つの並び**で返す。
 *   並びは手に入れた時刻の新しい順（`bagAt`。無い珍品は図鑑の時刻 `dex["r:<珍品>"]`）。同じ時刻は札の順・鍵の順
 * - 星の違う同じ品は別の行（鍵に星が入っている。V-E01-6）。個数が 0 以下の鍵と、読めない鍵は返さない
 * - 札（`tab`）は画面の種類の札（すべて・食材・料理・素材・珍品・道具）の4つ目まで: 食材 `m:`・料理 `d:`・
 *   素材（動画素材 `v:`・写真素材 `f:`）・珍品・道具（アプリの棚の品 `b:`）
 * - 名前は、サーバーが持つ表から引けるもの（食材・素材・珍品）だけ返す。**料理とアプリの名前と絵は画面が
 *   料理の記録（`site/content/recipes.ts`）とアプリの表（`site/content/apps.ts`）から
 *   引く**（`GAME_RECIPES`・V-D04-1 の決まり。同じ名前を2か所に持たない。VU-11）
 * - 「どこで手に入れたか」（VU-32）は、都市でしか出ない素材と珍品は都市、素材は元の配信、珍品は元の配信を返す
 * - 「手に持つ」（VU-32）に渡す図鑑の鍵（`hold`）は、手に持つ絵がある品だけ（`canWear4`。買った品も、手元に
 *   在るので持てる。V-A02-2）
 *
 * 返すのは鍵・数・時刻・名前・絵の参照・出典だけ。視聴者さんの名前・チャンネル・uid は返さない（V-H03-5）。
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

import {BUFF_APPS4} from "./buff";
import {canWear4, mediaRef4, type MediaRef4} from "./bookview";
import {foodName4, rareInfo4} from "./catalog";
import {recipe4} from "./cook";
import {
  CITIES4,
  CITY_FOODS4,
  NEW_RARES4,
  RARE_LINE4,
  RARE_SRC4,
  type StreamSrc4,
} from "./content4";
import {parseDishKey} from "./quality";
import {isObj, type Life4} from "./shape";
import {parseMediaKey} from "./shop";

/** 持ち物の札（VU-31。「すべて」は画面が並べる） */
export type BagTab4 = "food" | "dish" | "media" | "rare" | "tool";

/** 札の並び（同じ時刻の品を並べる順にも使う） */
export const BAG_TABS4: readonly BagTab4[] =
  ["food", "dish", "media", "rare", "tool"];

/** 持ち物の1マス */
export type BagItem4 = {
  /** 持ち物の鍵（珍品は図鑑の鍵 `r:<珍品>`） */
  key: string;
  tab: BagTab4;
  /** 品の id（食材・料理・外食の料理・名所・珍品・アプリ） */
  id: string;
  /** 星（持たない品は 0） */
  star: number;
  n: number;
  /** 手に入れた時刻（最後に増えた時刻。わからなければ 0） */
  at: number;
  /** 名前（料理とアプリは画面が引くので返さない） */
  name?: string;
  /** 素材の絵（動画素材・写真素材） */
  media?: MediaRef4;
  /** 珍品の絵の鍵（`site/public/game/art.json` の鍵。まだ描いていなければ null） */
  rareArt?: string | null;
  /** どこで手に入れたか（都市の名前と、元の配信。珍品はそこであったことの1行も） */
  from?: {city?: string; src?: StreamSrc4; line?: string};
  /** 「手に持つ」で着せ替えに渡す図鑑の鍵（手に持てる品だけ） */
  hold?: string;
};

/** 画面に返す持ち物の欄 */
export type BagView4 = {items: BagItem4[]};

/**
 * 時刻を読む（数でなければ 0）。
 * @param {unknown} v 値
 * @return {number} 時刻
 */
const timeOf = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * 図鑑の鍵が手に持てるなら、その鍵（`canWear4`）。
 * @param {Life4} s 書類
 * @param {string} dex 図鑑の鍵
 * @return {object} `hold` を足すか
 */
function holdOf(s: Life4, dex: string): {hold?: string} {
  return canWear4(s, dex) ? {hold: dex} : {};
}

/**
 * 都市でしか出ない素材が出る都市（最初の1つ）と、その元の配信。
 * @param {string} food 食材
 * @return {object | null} 出どころ
 */
function foodFrom(food: string): {city?: string; src?: StreamSrc4} | null {
  const own = CITY_FOODS4.find((f) => f.id === food);
  const city = CITIES4.find((c) => c.regional.includes(food));
  if (!own && !city) return null;
  return {...(city ? {city: city.name} : {}),
    ...(own?.src ?? city?.src ? {src: own?.src ?? city?.src} : {})};
}

/**
 * 珍品が出る都市と、元の配信と、そこであったことの1行（V-E04-3）。
 * @param {string} id 珍品
 * @return {object} 出どころ
 */
function rareFrom(
  id: string,
): {city?: string; src?: StreamSrc4; line?: string} {
  const city = CITIES4.find((c) => c.rares.includes(id));
  const add = NEW_RARES4.find((r) => r.id === id);
  const src = add?.src ?? RARE_SRC4[id] ?? city?.src;
  const line = add?.line ?? RARE_LINE4[id];
  return {...(city ? {city: city.name} : {}), ...(src ? {src} : {}),
    ...(line ? {line} : {})};
}

/**
 * 持ち物の鍵1つを、画面の1マスにする。読めない鍵なら null。
 * @param {Life4} s 書類
 * @param {string} key 持ち物の鍵
 * @param {number} n 個数
 * @param {number} at 手に入れた時刻
 * @return {BagItem4 | null} 1マス
 */
function itemOf(s: Life4, key: string, n: number, at: number): BagItem4 | null {
  const head = key.slice(0, 2);
  if (head === "m:") {
    const id = key.slice(2);
    const name = foodName4(id);
    /* 名前の引けない食材（品の表から消えた番号）は、書類に残して出さない */
    if (!id || name === id) return null;
    const from = foodFrom(id);
    return {key, tab: "food", id, star: 0, n, at, name,
      ...(from ? {from} : {})};
  }
  if (head === "d:") {
    const d = parseDishKey(key);
    if (!d || !recipe4(d.dish)) return null;
    return {key, tab: "dish", id: d.dish, star: d.star, n, at,
      ...holdOf(s, `d:${d.dish}`)};
  }
  if (head === "v:" || head === "f:") {
    const m = parseMediaKey(key);
    if (!m) return null;
    const media = mediaRef4(key);
    return {key, tab: "media", id: m.dish, star: m.star, n, at, name: m.name,
      ...(media ? {media, from: {src: {date: media.date, v: media.v}}} : {}),
      ...holdOf(s, `${head === "v:" ? "o" : "l"}:${m.dish}`)};
  }
  if (head === "b:") {
    const id = key.slice(2);
    if (!(BUFF_APPS4 as readonly string[]).includes(id)) return null;
    return {key, tab: "tool", id, star: 0, n, at};
  }
  return null;
}

/**
 * **持ち物の画面に返す欄（1つの並び）。**
 * @param {Life4} s 書類
 * @return {BagView4} 形
 */
export function bagView4(s: Life4): BagView4 {
  const items: BagItem4[] = [];
  const bag = isObj(s.bag) ? s.bag : {};
  const at = isObj(s.bagAt) ? s.bagAt : {};
  for (const [key, raw] of Object.entries(bag)) {
    const n = Math.floor(Number(raw) || 0);
    if (n <= 0) continue;
    const it = itemOf(s, key, n, timeOf(at[key]));
    if (it) items.push(it);
  }
  const rares = isObj(s.rares) ? s.rares : {};
  const dex = isObj(s.dex) ? s.dex : {};
  for (const [id, raw] of Object.entries(rares)) {
    const n = Math.floor(Number(raw) || 0);
    if (n <= 0) continue;
    const info = rareInfo4(id);
    if (info.name === id) continue;
    const key = `r:${id}`;
    items.push({key, tab: "rare", id, star: 0, n,
      at: timeOf(at[key]) || timeOf(dex[key]), name: info.name,
      rareArt: info.art, from: rareFrom(id), ...holdOf(s, key)});
  }
  const order = (t: BagTab4) => BAG_TABS4.indexOf(t);
  items.sort((a, b) => b.at - a.at || order(a.tab) - order(b.tab) ||
    a.key.localeCompare(b.key));
  return {items};
}
