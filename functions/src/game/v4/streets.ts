/**
 * 島のくらし Ver.4 の**料理通りの表**（通り・料理の希少度・店と屋台の置き場・問題の在庫。`docs/island-game-v4.md`
 * 12章・V-D05-2・V-D05-10）。
 *
 * 出現の時刻表（`timetable.ts`）と、食事の1回（`gourmet.ts`）の両方が読む。遊ぶ人のことは1つも知らない表だけを置く。
 * どの料理がどの通りに出るか（V-C04-3: 顔ぶれは通りごとに決まっている）は、`cities` と
 * `quiz.gen.ts` の `city` で決まる。
 */

import {CHAPTERS4} from "./chapter";
import {K} from "./k.gen";
import {
  QUIZ_DISHES4,
  QUIZ_STOCK4,
  type QuizDish4,
  type QuizQ4,
} from "./quiz.gen";

/* ======================================================= 店と料理の表 */

/** 希少度（K-37 の鍵） */
export type Rarity4 = "common" | "uncommon" | "rare";
export const RARITIES4: readonly Rarity4[] = ["common", "uncommon", "rare"];

/**
 * 飲食店街（V-D05-2。章の島の地区ごとに1つ）。`island` はその通りの在る章の島で、
 * 無ければ最初の章の島（`chapter.ts` の `CHAPTERS4` の頭。バルカン）。前の章の通りは次の章の島に出さない
 * （V-G04-4。`streetsOf4`）
 */
export type Street4 = {
  id: string;
  name: string;
  cities: readonly string[];
  island?: string;
};

/**
 * **飲食店街と、そこに入る街**（暫定の表。島の地区の配置の段〈14段目〉で地区の名前と組みを決め直す）。
 *
 * 章（バルカン）で回った街を、旅の順に3つに分けた: アルバニア・北マケドニア・ブルガリアとルーマニア。
 * 在庫の料理（`quiz.gen.ts`）は、`city` でどれか1つの通りに入る（入らない料理は自己テストが落とす）
 */
export const STREETS4: readonly Street4[] = [
  {id: "s1", name: "ティラナの通り", cities: ["ティラナ"]},
  {id: "s2", name: "スコピエの通り", cities: ["スコピエ"]},
  {id: "s3", name: "ソフィアとブカレストの通り", cities: ["ソフィア", "ブカレスト"]},
];

/**
 * **店と料理の希少度**（暫定の表。V-C04-3・V-C04-4・V-E02-1）。
 *
 * 各通りに珍しい店を1つ、残りを普通とやや珍しいに半分ずつ（普通を多めに）置いた（試算の仮の中身の割合
 * 普通3・やや珍しい2・珍しい1 に寄せた）。どれを珍しくするかは**食べた日付と関係なく**、料理の id の種
 * （`seed.ts` の `seedOf`）の順で決めた。新しい店を古い店の上位互換にしないため（V-E02-3 に倣う）。
 * 料理を足すときは、この表に1行足す（無い料理は時刻表に載らない。自己テストが落とす）
 *
 * **例外: スフラキは普通。** 美食家の章の始まりに章が渡す料理（`content4.ts` の `CHAPTER_ITEMS4.dish`）で、
 * 美食家を開いたばかりの習熟度1（K-37 の `unlockLv` で普通だけ）で入る、最初の1軒になる。
 * 種の順ではやや珍しいだったので、同じ通りの普通（ミートボールのスープ）と入れ替えた（通りごとの数は変えない。
 * V-D06-5・決定の記録 0094）
 */
export const RARITY4: Readonly<Record<string, Rarity4>> = {
  "qofte": "uncommon",
  "sufllaqe": "common",
  "byrek": "rare",
  "leca-chorba": "common",
  "bakery": "common",
  "kebapi": "uncommon",
  "doner": "uncommon",
  "tavche": "rare",
  "sarmale": "common",
  "papanasi": "common",
  "mekitsa": "uncommon",
  "banitsa": "uncommon",
  "musaka": "rare",
};

/** 匂いの種類（V-C04-15。肉・焼いた生地・煮込み・甘いもの。画面は、料理の名前の代わりにこれを言う） */
export type Scent4 = "meat" | "dough" | "stew" | "sweet";
export const SCENT4: Readonly<Record<string, Scent4>> = {
  "qofte": "meat",
  "sufllaqe": "meat",
  "byrek": "dough",
  "leca-chorba": "stew",
  "bakery": "dough",
  "kebapi": "meat",
  "doner": "meat",
  "tavche": "stew",
  "sarmale": "stew",
  "papanasi": "sweet",
  "mekitsa": "dough",
  "banitsa": "dough",
  "musaka": "meat",
};

/**
 * **その章の島の飲食店街**（V-G04-4。前の章の島の店は、その島を訪ねたときだけ出る）。
 * @param {string} island 章の島
 * @return {Street4[]} 飲食店街
 */
export function streetsOf4(island: string): Street4[] {
  const first = CHAPTERS4[0]?.id;
  return STREETS4.filter((st) => (st.island ?? first) === island);
}

/**
 * 料理を引く。
 * @param {string} id 料理
 * @param {QuizDish4[]} dishes 店と料理の一覧
 * @return {QuizDish4 | null} 料理
 */
export function dishOf(
  id: string,
  dishes: readonly QuizDish4[] = QUIZ_DISHES4,
): QuizDish4 | null {
  return dishes.find((d) => d.id === id) ?? null;
}

/**
 * 料理の入る飲食店街。
 * @param {QuizDish4} d 料理
 * @return {Street4 | null} 飲食店街
 */
export function streetOf(d: QuizDish4): Street4 | null {
  return STREETS4.find((s) => s.cities.includes(d.city)) ?? null;
}

/* ======================================================= 店と屋台の置き場 */

/**
 * **料理 → 島に建つ店**（V-D05-10 の表21-1。どの料理も自分の店を1つ持つ）。画面の置き場の表
 * （`site/components/game/v4/district.ts` の `SHOPS4`）と同じ id で、自己テストが突き合わせる
 */
export const SHOP_OF4: Readonly<Record<string, string>> = {
  "sufllaqe": "sufllaqe",
  "byrek": "byrek",
  "qofte": "gjelltore",
  "kebapi": "kosmos",
  "tavche": "kosmos",
  "bakery": "panpan",
  "doner": "doner",
  "leca-chorba": "chorba",
  "sarmale": "cafe",
  "banitsa": "banitsa",
  "mekitsa": "mekitsa",
  "papanasi": "papanasi",
  "musaka": "musaka",
};

/**
 * **屋台の置き場**（飲食店街の外。通りごとに2つ以上）。`back` は通りの奥・坂の上・橋のたもとで、珍しい料理だけが出る。
 * 画面の表（`district.ts` の `CARTS4`）と同じ id
 */
export const CARTS4: readonly {id: string; street: string; back?: true}[] = [
  {id: "ring-1", street: "s1"},
  {id: "ring-2", street: "s1", back: true},
  {id: "old-1", street: "s2"},
  {id: "old-2", street: "s2"},
  {id: "old-3", street: "s2", back: true},
  {id: "new-1", street: "s3"},
  {id: "new-2", street: "s3"},
  {id: "new-3", street: "s3"},
  {id: "new-4", street: "s3"},
  {id: "new-5", street: "s3", back: true},
];

/* ======================================================= 在庫 */

/** 視聴者さんを指す字（ハンドル・チャンネルの id。試作の `auditQuestion` と同じ見分け） */
const WHO = /@|UC[\w-]{20,}/;

/**
 * 出してよい問題か（V-C05-6・V-C05-7 の機械の検査: 根拠が在る・正しい項目と誤りの項目が K-34 の数だけ在る・
 * 選択肢が重ならない・ヒントが在る・視聴者さんを指す字が無い。試作の `auditQuestion` が通すものと同じ）。
 * @param {QuizQ4} q 問題
 * @return {boolean} 出してよいか
 */
export function usable(q: QuizQ4): boolean {
  const z = K["K-34"];
  const all = [...q.right, ...q.wrong];
  return q.src.length > 0 && q.src.every((x) => !!x.file && !!x.sec) &&
    q.right.length >= Math.max(1, z.correct) &&
    q.wrong.length >= Math.max(1, z.choices - z.correct) &&
    new Set(all).size === all.length && q.hint.trim().length > 0 &&
    ![q.q, q.hint, ...all].some((x) => WHO.test(x));
}

/** `usable` の答え（問題ごとに1回だけ調べる。在庫は配ったあと変わらない） */
const FIT = new WeakMap<QuizQ4, boolean>();

/**
 * 出してよい問題か（`usable` を問題ごとに1回だけ）。出す料理は操作のたびに読むので、前は毎回、在庫の全問の字を
 * 調べ直していた（2026-12-23。自己テストが 80 秒から 300 秒に延びて分かった）。
 * @param {QuizQ4} q 問題
 * @return {boolean} 出してよいか
 */
function fit(q: QuizQ4): boolean {
  let v = FIT.get(q);
  if (v === undefined) FIT.set(q, v = usable(q));
  return v;
}

/**
 * その料理の、出してよい問題。
 * @param {string} dish 料理
 * @param {QuizQ4[]} stock 在庫
 * @return {QuizQ4[]} 問題
 */
export function stockOf4(
  dish: string,
  stock: readonly QuizQ4[] = QUIZ_STOCK4,
): QuizQ4[] {
  return stock.filter((q) => q.dish === dish && fit(q));
}

/**
 * 店に出してよい料理か（V-C05-8: 出してよい問題が K-36 の下限以上）。
 * @param {string} dish 料理
 * @param {QuizQ4[]} stock 在庫
 * @return {boolean} 出してよいか
 */
export function servable(
  dish: string,
  stock: readonly QuizQ4[] = QUIZ_STOCK4,
): boolean {
  return stockOf4(dish, stock).length >= K["K-36"].minStock;
}

/**
 * **その通りの顔ぶれ**（希少度の決まっている料理。料理の表の順）。レシピも習熟度も見ない。問題の足りない料理も並びに
 * 入れたまま、時刻表がその1枚を空けておく（V-C05-8・V-C05-9。外した料理の枠に、ほかの料理を詰めない）。
 * @param {Street4} street 飲食店街
 * @return {QuizDish4[]} 料理
 */
export function castOf4(street: Street4): QuizDish4[] {
  return QUIZ_DISHES4.filter((d) =>
    street.cities.includes(d.city) && !!RARITY4[d.id]);
}

/**
 * 料理の店（`shop:<店>`）。
 * @param {string} dish 料理
 * @return {string} 所
 */
export const shopAt4 = (dish: string): string =>
  `shop:${SHOP_OF4[dish] ?? dish}`;
