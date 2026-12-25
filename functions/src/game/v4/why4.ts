/**
 * **断りの理由の表。**（どの操作が、どの理由で断るか。言い方は画面の側が持つ）
 *
 * 理由も操作の名前も、前は字（`string`）のままだった。綴りを違えた理由も、画面がまだ知らない理由も、型検査を
 * 素通りして、遊ぶ人には「うまくいきませんでした」とだけ出た（2026-12-23 の総点検。画面の言い方の表が6つに
 * 割れて、同じ理由で違う意味の字が出ていた）。
 *
 * - `COMMON4`: どの操作でも起きる断り。いつも同じ字で言う
 * - `WHYS4`: 操作の中で決まる断り
 * - `OPS4`: 操作ごとの、`WHYS4` のうち返しうる理由。操作を1つ足したら、ここに1行足すまで部品の型検査
 *   （`engine.ts` の `OpDef4.type`）が通らない。`COMMON4` は全部の操作に付くので書かない
 *
 * **何も読み込まない**（画面の側も、この1枚だけをそのまま読めるように）。
 */

/**
 * どの操作でも起きる断り。`signin`〜`quota` は口の関所（`http4.ts`）、`bad-request` は本文の形、
 * `down`・`unread` は画面だけが作る（届かなかった・くらしをまだ読めていない）。
 * `quota` は、1日に始められる回数（K-63）の断りにも使う
 */
export const COMMON4 = ["signin", "closed", "maintenance", "quota",
  "bad-request", "down", "unread"] as const;

/** 操作の中で決まる断り（綴りの正はここ） */
export const WHYS4 = [
  "active", "ad-limit", "ad-off", "already", "bad-play", "cap", "claim-first",
  "coins", "early", "energy", "full", "gone", "jewels", "level",
  "listing-limit", "locked", "no-art", "no-chance", "no-done", "no-item",
  "no-landmark", "no-material", "no-pet", "no-play", "no-recipe",
  "no-target", "no-trip", "not-built", "not-dex", "not-done", "not-food",
  "not-now", "not-owned", "not-worn", "not-yet", "owned", "queue-full",
  "sold-out", "stamina", "stamina-guard", "started", "story", "stove",
  "ticket", "wrong",
] as const;

/** 操作の中で決まる断り1つ */
export type OpWhy4 = typeof WHYS4[number];
/** 断りの理由 */
export type Why4 = OpWhy4 | typeof COMMON4[number];

/**
 * 操作ごとの、返しうる理由。`locked` は、趣味が開いていないときに受け口が断る分も含む。
 * `stamina-guard`（決まりに無いスタミナの動き）は作りの誤りの見張りで、どの操作にも書かない
 */
export const OPS4 = {
  "wear.set": ["no-art", "no-pet", "not-dex"],
  "boost.jewel": ["jewels", "no-target", "no-trip"],
  "boost.ticket": ["ad-limit", "ad-off"],
  "boost.ad": [
    "ad-limit", "ad-off", "no-target", "no-trip", "not-done", "ticket"],
  "trial.jewels": [],
  "cook.start": [
    "bad-play", "locked", "no-material", "no-play", "no-recipe", "stove"],
  "cook.show": ["early", "locked", "no-play"],
  "cook.step": ["bad-play", "locked", "no-play"],
  "cook.end": ["locked", "no-play", "not-done"],
  "recipe.buy": ["coins", "locked", "not-yet", "owned", "story"],
  "dish.eat": ["full", "no-item"],
  "shop.sell": ["no-item"],
  gather: ["not-now", "stamina"],
  "gourmet.enter": ["gone", "locked", "no-recipe", "stamina"],
  "gourmet.peek": ["gone", "locked"],
  "gourmet.call": ["active", "locked", "no-item", "not-now"],
  "gourmet.answer": ["locked", "no-play"],
  "gourmet.finish": ["locked", "no-play", "not-done"],
  choose: ["not-now"],
  "market.list": ["claim-first", "listing-limit", "no-item"],
  "market.cancel": ["already", "gone"],
  "market.buy": ["coins", "sold-out"],
  "market.claim": ["already"],
  "photo.start": [
    "locked", "no-chance", "no-landmark", "no-target", "stamina"],
  "photo.shoot": ["locked", "no-play"],
  "photo.finish": ["locked", "no-play", "not-done"],
  "pet.adopt": ["already", "cap", "coins", "locked"],
  "pet.care": ["energy", "locked", "no-pet", "not-now"],
  "pet.feed": ["full", "locked", "no-item", "no-pet", "not-dex", "not-food"],
  "region.go": [],
  "rest.start": ["full"],
  "rest.stop": ["not-now"],
  "shelf.trip": ["coins", "locked", "not-yet", "owned"],
  "shelf.dish": ["coins", "locked", "not-yet", "owned"],
  "landmark.unveil": ["already", "locked", "not-built"],
  "shop.buy": ["coins", "locked"],
  "buff.use": ["active", "locked", "no-item"],
  "edit.add": ["no-item", "queue-full"],
  "edit.back": ["started"],
  "edit.take": ["no-done"],
  "story.step": ["no-item", "not-now", "not-worn", "not-yet", "wrong"],
  "story.tip": [],
  "trial.event": ["locked"],
  "trial.xp": ["locked"],
  "trial.reset": [],
  "trip.go": ["full", "level", "locked", "not-owned"],
  "trip.take": ["locked", "no-trip", "not-yet"],
} as const;

/** 操作の名前 */
export type Op4 = keyof typeof OPS4;

/**
 * その操作の部品が返してよい理由（`OPS4` の行と、どの操作でも起きるもののうち、部品の中で決まる3つ）。
 * 部品と、部品が呼ぶ関数の戻りの型はこれで書く（`Why4` と書くと、表に足し忘れた理由が型を素通りする）
 */
export type WhyOf4<O extends Op4> = typeof OPS4[O][number] |
  "bad-request" | "quota" | "closed";

/**
 * 操作が返しうる理由（`OPS4` に、綴りの表に無い理由を書くと、ここの型検査で落ちる）。
 * @param {Op4} op 操作
 * @return {OpWhy4[]} 理由
 */
export const whysOf4 = (op: Op4): readonly OpWhy4[] => OPS4[op];
