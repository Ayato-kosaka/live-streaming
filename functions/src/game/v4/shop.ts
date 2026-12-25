/**
 * 島のくらし Ver.4 の**売店**（`docs/island-game-v4.md` 19章 V-B07-1〜V-B07-4・
 * V-B04・V-B05、9章のバフ。段11。#1772）。
 *
 * 品ごとの値段（K-57。1日の上限は置かない。V-X08-7）:
 *
 * - **売店が売る（遊ぶ人が買う）**
 *   - 食材のうち K-57 の `sale` に値段のある分け方（いまは基本の食材だけ）。
 *     値段は K-57 `sale`
 *   - アプリのバフの品 `b:<アプリ>`（`buff.ts`）。値段は K-19。上限なし
 *     （重ねて使えない。V-D04-5）
 * - **売店が買い取る（遊ぶ人が売る）**
 *   - 食材・料理（`parts/cook.ts` の `shop.sell`。段5）。値段は K-57 `buyback`・K-56
 *   - 動画素材 `v:<外食の料理>:<星>`（段11で足した）。値段は K-45 × K-54 × 希少度 × K-46
 *   - 写真素材 `f:<名所>:<星>`（段7で足した）。値段は動画素材と同じ式で、K-45 の `photo`・名所の希少度
 *
 *   - 珍品 `r:<珍品>`（決定の記録 0141）。値段は K-57 `buyback` の `rare` で、どれも同じ
 *
 * - 売店は料理・珍品・メディア素材・地域の素材を売らない（V-B07-4。K-57 に販売値の無い品は売らない）
 * - 同じ品の買い取り値は販売値を超えない（V-B07-3）。売店で買った食材だけで作った料理を売っても、
 *   買った値を超えない（K-56・K-54。自己テスト `game_v4_shop_selftest.mjs` の SH-3 が全レシピ×全星で確かめる）
 * - 買うとコインが島から出ていく（V-B05-1 の出口）。売店で買うことでコインは生まれない（V-B04-2）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {addItem4, bagEntries4, itemCount4, takeItem4} from "./bag";
import {
  BUFFS4,
  BUFF_PREFIX,
  activeBuff,
  buffDef,
  buffOfKey,
  buffPrice,
  buffUses,
  startBuff,
  type Active4,
  type BuffApp4,
  type BuffDef4,
} from "./buff";
import {FOODS4, rareInfo4} from "./catalog";
import {CITIES4} from "./content4";
import {foodClass} from "./cook";
import {day4} from "./day";
import {RARITY4, dishOf, type Rarity4} from "./gourmet";
import {K} from "./k.gen";
import {landmarkOf} from "./photo";
import {isStar, starMult} from "./quality";
import {type PlaceId4} from "./places4";
import {isObj, type Hobby4, type Life4} from "./shape";
import {type WhyOf4} from "./why4";

/* ======================================================= 売店が売る品 */

/**
 * 食材の販売値（K-57 の `sale`）。販売値の無い分け方（地域の素材）は売らないので null。
 * @param {string} food 食材
 * @return {number | null} コイン
 */
export function foodSalePrice(food: string): number | null {
  if (!FOODS4.includes(food)) return null;
  const sale = K["K-57"].sale as Readonly<Record<string, number>>;
  const p = sale[foodClass(food)];
  return typeof p === "number" && p > 0 ? p : null;
}

/**
 * 売店が売る食材（Ver.4 の食材の一覧の順）。
 * @return {string[]} 食材
 */
export function saleFoods4(): string[] {
  return FOODS4.filter((f) => foodSalePrice(f) !== null);
}

/**
 * **売店の販売値**（1つ）。売らない品は null（V-B07-4）。
 * @param {string} key 品の鍵（`m:<食材>` か `b:<アプリ>`）
 * @return {number | null} コイン
 */
export function salePrice(key: string): number | null {
  if (key.startsWith("m:")) return foodSalePrice(key.slice(2));
  const app = buffOfKey(key);
  return app ? buffPrice(app) : null;
}

/**
 * その日に売店で買った食材の数。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {number} 数
 */
export function boughtToday(s: Life4, now: number): number {
  return s.stall?.day === day4(now) ? Number(s.stall.n) || 0 : 0;
}

/**
 * その日に売店から受け取ったコイン。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {number} コイン
 */
export function soldToday(s: Life4, now: number): number {
  return s.stall?.day === day4(now) ? Number(s.stall.coins) || 0 : 0;
}

/** 買ったもの（`got.bought`） */
export type Bought4 = {key: string; n: number; coins: number};

/**
 * **売店で買う**（V-B07-1）。断るときは理由（`bad-request` 売らない品・`locked` バフの趣味が開いていない・
 * `coins` コインが足りない）。断るときは何も変えない。
 * @param {Life4} s 書類（書き換える）
 * @param {string} key 品の鍵
 * @param {number} n 個数
 * @param {string} island 章の島（持ち物の置き場）
 * @param {number} now いま
 * @return {Bought4 | {why: string}} 買ったものか、断る理由
 */
export function buyShop(
  s: Life4,
  key: string,
  n: number,
  island: string,
  now: number,
): Bought4 | {why: WhyOf4<"shop.buy">} {
  const price = salePrice(key);
  if (price === null || !Number.isInteger(n) || n < 1) {
    return {why: "bad-request"};
  }
  const app = buffOfKey(key);
  const def = app ? buffDef(app) : undefined;
  if (def && !s.hobbies?.[def.hobby]) return {why: "locked"};
  const day = day4(now);
  const used = boughtToday(s, now);
  const coins = price * n;
  if ((Number(s.coins) || 0) < coins) return {why: "coins"};
  s.coins = (Number(s.coins) || 0) - coins;
  addItem4(s, island, key, n, now);
  if (!app) {
    const same = s.stall?.day === day;
    s.stall = {day, n: used + n, sold: same ? Number(s.stall.sold) || 0 : 0,
      coins: same ? Number(s.stall.coins) || 0 : 0};
  }
  return {key, n, coins};
}

/* ======================================================= バフを使う */

/**
 * **バフの品を1つ使う**（V-D04-2〜V-D04-5）。断るときは理由（`locked` 趣味が開いていない・`no-item` 持って
 * いない・`active` 同じバフが効いている）。断るときは何も変えない。
 * @param {Life4} s 書類（書き換える）
 * @param {BuffApp4} app アプリ
 * @param {string} island 章の島（持ち物の置き場）
 * @param {number} now いま
 * @return {Active4 | {why: string}} 効かせたバフか、断る理由
 */
export function useBuffItem(
  s: Life4,
  app: BuffApp4,
  island: string,
  now: number,
): Active4 | {why: WhyOf4<"buff.use">} {
  const def = buffDef(app);
  if (!def) return {why: "bad-request"};
  if (!s.hobbies?.[def.hobby]) return {why: "locked"};
  const key = `${BUFF_PREFIX}${app}`;
  if (itemCount4(s, island, key) < 1) return {why: "no-item"};
  const r = startBuff(s, app, now);
  if ("why" in r) return r;
  takeItem4(s, island, key, 1);
  return r;
}

/* ======================================================= バフが効く施設 */

/**
 * **アプリのバフが、どの施設で効くか**（画面は、その施設の頭に「効いています」の印を出す）。
 * 前は展望の塔だけが自分で印を書いていて、料理店と乗り場では、使ったアプリが効いているか分からなかった
 * （2026-12-23 の総点検）。何に効くか（`BuffDef4.on`）と施設の対応は、ここだけに書く
 */
export const BUFF_PLACES4: Readonly<Record<BuffApp4, readonly PlaceId4[]>> = {
  spelieve: ["busstop"],
  nanikore: ["tower"],
  nanitabeyo: ["diner"],
};

/* ======================================================= 売店が買い取るメディア素材 */

/**
 * 編集所で1本にしたときの報酬（試算の `editReward` と同じ: K-45 × K-54 × 希少度を丸める）。編集所の段（8段目）も
 * この式を読む。
 * @param {"video" | "photo"} kind 素材の種類
 * @param {number} star 星
 * @param {Rarity4} rarity 希少度
 * @return {number} コイン
 */
export function editReward4(
  kind: "video" | "photo",
  star: number,
  rarity: Rarity4,
): number {
  const e = K["K-45"];
  return Math.round(e.base[kind] * starMult(star) * e.rarityMult[rarity]);
}

/** メディア素材1つ（動画素材は外食の料理、写真素材は名所） */
export type Media4 = {
  kind: "video" | "photo";
  /** 外食の料理か名所の id（動画素材の画面の欄 `dish` と同じ） */
  dish: string;
  star: number;
  rarity: Rarity4;
  name: string;
};

/**
 * メディア素材の鍵（動画素材 `v:<外食の料理>:<星>`・写真素材 `f:<名所>:<星>`）を読む。
 * 形が違う・在庫に無い料理・撮れない名所なら null。
 * @param {string} key 鍵
 * @return {Media4 | null} 素材
 */
export function parseMediaKey(key: string): Media4 | null {
  const m = /^([vf]):([a-z0-9-]+):(\d+)$/.exec(key);
  if (!m) return null;
  const star = Number(m[3]);
  if (!isStar(star)) return null;
  if (m[1] === "v") {
    const d = dishOf(m[2]);
    return d ? {kind: "video", dish: m[2], star,
      rarity: RARITY4[m[2]] ?? "common", name: d.name} : null;
  }
  const l = landmarkOf(m[2]);
  return l ? {kind: "photo", dish: m[2], star, rarity: l.rarity,
    name: l.plot.name} : null;
}

/**
 * **メディア素材の売店の買い取り値**（V-B07-2。試算の `directSale` と同じ: 編集の報酬 × K-46 を丸める）。
 * 編集に回したほうが高い（K-46 が 1 より小さい）。メディア素材でなければ null。
 * @param {string} key 品の鍵
 * @return {number | null} コイン
 */
export function mediaPrice(key: string): number | null {
  const v = parseMediaKey(key);
  if (!v) return null;
  return Math.round(editReward4(v.kind, v.star, v.rarity) *
    K["K-46"].directShare);
}

/* ======================================================= 画面に返す形 */

/** 画面に返すバフ1つ（名前と紹介は画面が `site/content/apps.ts` から引く。V-D04-1） */
export type BuffView4 = {
  app: BuffApp4;
  hobby: Hobby4;
  on: BuffDef4["on"];
  /** 効く施設（`BUFF_PLACES4`） */
  places: readonly PlaceId4[];
  price: number;
  /** 使ったときの回数（K-20。スペリーブは旅1回） */
  uses: number;
  /** 効く趣味が開いているか（開いていなければ買えない・使えない） */
  open: boolean;
  /** 持っている数 */
  have: number;
  /** 効いているバフ（無ければ null） */
  active: Active4 | null;
};

/**
 * 売店の1日の上限の欄に返す、届かない数。上限は無い（V-X08-7）が、開きっぱなしの
 * 前の画面は `cap` と比べて「売る」を押せるか決めるので、欄は残す（いまの画面は読まない）
 */
export const NO_CAP4 = 1_000_000_000;

/** 画面に返す売店の欄 */
export type ShopView4 = {
  /** 売店が売る食材 */
  foods: {key: string; food: string; price: number; have: number}[];
  /** その日に買った食材の数（`cap` は前の画面のため。`NO_CAP4`） */
  bought: {n: number; cap: number};
  /** その日に受け取ったコイン（同じ） */
  sold: {coins: number; cap: number};
  buffs: BuffView4[];
  /** 売れるメディア素材（`name` は外食の料理か名所の名前） */
  media: {key: string; kind: Media4["kind"]; dish: string; name: string;
    star: number; n: number; value: number}[];
  /** 売れる珍品（手元に在る分。並びは品の表の順。前のサーバーは返さない） */
  rares: {key: string; id: string; name: string; art: string | null;
    n: number; value: number}[];
};

/**
 * 画面に返す形。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {number} now いま
 * @return {ShopView4} 形
 */
export function shopView(s: Life4, island: string, now: number): ShopView4 {
  const media: ShopView4["media"] = [];
  for (const [key, n] of bagEntries4(s, island)) {
    const v = parseMediaKey(key);
    const value = mediaPrice(key);
    if (v && value !== null) {
      media.push({key, kind: v.kind, dish: v.dish, name: v.name,
        star: v.star, n, value});
    }
  }
  media.sort((a, b) => b.kind.localeCompare(a.kind) ||
    a.dish.localeCompare(b.dish) || b.star - a.star);
  const rares: ShopView4["rares"] = CITIES4.flatMap((c) => c.rares)
    .map((id) => ({key: `r:${id}`, id, ...rareInfo4(id),
      n: itemCount4(s, island, `r:${id}`), value: K["K-57"].buyback.rare}))
    .filter((r) => r.n > 0);
  return {
    foods: saleFoods4().map((f) => ({key: `m:${f}`, food: f,
      price: foodSalePrice(f) as number,
      have: itemCount4(s, island, `m:${f}`)})),
    bought: {n: boughtToday(s, now), cap: NO_CAP4},
    sold: {coins: soldToday(s, now), cap: NO_CAP4},
    buffs: BUFFS4.map((d) => ({
      app: d.app, hobby: d.hobby, on: d.on, places: BUFF_PLACES4[d.app],
      price: buffPrice(d.app),
      uses: buffUses(d.app), open: !!s.hobbies?.[d.hobby],
      have: itemCount4(s, island, `${BUFF_PREFIX}${d.app}`),
      active: isObj(s.buffs) ? activeBuff(s, d.app) : null,
    })),
    media,
    rares,
  };
}
