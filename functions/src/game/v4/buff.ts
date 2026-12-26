/**
 * 島のくらし Ver.4 の**アプリのバフ3つ**（`docs/island-game-v4.md` 9章 V-D04-1〜V-D04-8。
 * 段11。#1772）。
 *
 * あやとが作った3つのアプリを、売店で買う「回数で効く」バフにする。バフなしでも全部遊べる（V-D04-6）。
 *
 * アプリ（`site/content/apps.ts` の slug）ごとの、効く趣味・値段・効き目:
 *
 * - `spelieve`（スペリーブ）: 旅歩き。値段は K-19 `spelieve`。使ったあとに出発する旅1回の、
 *   珍品の当たりの確率を K-20 `spelieveRareMult` 倍（V-D04-2）
 * - `nanikore`（なにこれオーディオガイド）: 名所写真家。値段は K-19 `audioGuide`。
 *   K-20 `audioGuideUses` 回の撮影の機会のぶん、機会の数が減らない（V-D04-3）
 * - `nanitabeyo`（なに食べよ）: 美食家。値段は K-19 `nanitabeyo`。
 *   静かな通りで、次に来る1軒がすぐ火を入れて開く。早く来た店に K-20 `nanitabeyoUses` 回入るまで効く（V-D04-4）
 *
 * ## 持ち方（表1-3 の `buffs`・表1-4 の `b:<アプリ>`）
 *
 * - 売店で買うと持ち物に `b:<アプリ>` が1つ入る（売店でも市場でも売れない。V-B06-1・V-B07-1）
 * - 使うと持ち物から1つ減り、`buffs.<アプリ>` に `{at: 使った時刻, left: 残りの回数, trip: 付いた旅枠}` を書く。
 *   **時刻で切れない**（ログアウトしても残る。V-D04-5）。使い切ったら `buffs` から消す
 * - スペリーブは `left` 1・`trip` null で待ち、次に出発する旅（まだ見つかる珍品のある都市）に付いたら
 *   `left` 0・`trip` に旅枠を書く。その旅を受け取ったら消す（V-D04-2「使ってから、付いた旅を受け取るまで」）
 * - 効いているあいだ（`buffs` にあるあいだ）は、同じバフを使えない（V-D04-5）。違うアプリは同時に効く
 *
 * ## 趣味の側が読む口（1行で読める）
 *
 * - 旅歩き（`travel.ts` の `dispatchTrip`）: `boardTrip(s, 旅枠)` で付け、
 *   `rareMult(付いたか)` を確率に掛ける。受け取り（`receiveTrip`）で `landTrip(s, 旅枠)`
 * - 美食家（`gourmet.ts` の `callEat4`）: 効いているあいだだけ、次の1軒を早く開ける。早く来た店に入ったときに
 *   `spendBuff(s, "nanitabeyo")`（入れない店が来ても減らない）
 * - 名所写真家（段7）: 撮影の機会を使うときに `spendBuff(s, "nanikore")`。真なら機会を減らさない
 *
 * バフは**スタミナに触らない・星を上げない・開いていないものを開かない**（V-D04-6）。この3つの口は、確率の倍率と、
 * 店が来る早さ・機会の戻りだけを変える（どの店が来るかは変えない）。料理（クッキング）・ペット・基本採集のバフは置かない（V-D04-7）。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {K} from "./k.gen";
import {isObj, type Hobby4, type Life4} from "./shape";
import {type WhyOf4} from "./why4";

/** アプリの slug（`site/content/apps.ts`。名前と紹介は画面がそこから引く。V-D04-1） */
export const BUFF_APPS4 = ["spelieve", "nanikore", "nanitabeyo"] as const;
export type BuffApp4 = typeof BUFF_APPS4[number];

/** 回数で効くバフ（スペリーブは旅1回に付くので、ここに入らない） */
export type CountBuff4 = "nanikore" | "nanitabeyo";

/** バフ1つの決まり */
export type BuffDef4 = {
  app: BuffApp4;
  /** 効く趣味（開いていなければ買えない・使えない） */
  hobby: Hobby4;
  /** K-19 の鍵（値段） */
  price: keyof typeof K["K-19"];
  /** 何に効くか: 旅1回（`trip`）・入店の回数（`eat`）・撮影の機会の回数（`shot`） */
  on: "trip" | "eat" | "shot";
};

/** バフの表（V-D04-1〜V-D04-4・V-D04-7。3つのアプリを3つの趣味に当てるだけ） */
export const BUFFS4: readonly BuffDef4[] = [
  {app: "spelieve", hobby: "travel", price: "spelieve", on: "trip"},
  {app: "nanikore", hobby: "photo", price: "audioGuide", on: "shot"},
  {app: "nanitabeyo", hobby: "gourmet", price: "nanitabeyo", on: "eat"},
];

/** 持ち物の鍵（表1-4） */
export const BUFF_PREFIX = "b:";

/**
 * バフを引く。
 * @param {string} app アプリ
 * @return {BuffDef4 | undefined} 決まり
 */
export function buffDef(app: string): BuffDef4 | undefined {
  return BUFFS4.find((b) => b.app === app);
}

/**
 * 持ち物の鍵（`b:<アプリ>`）からアプリを読む。バフでなければ null。
 * @param {string} key 鍵
 * @return {BuffApp4 | null} アプリ
 */
export function buffOfKey(key: string): BuffApp4 | null {
  if (!key.startsWith(BUFF_PREFIX)) return null;
  const d = buffDef(key.slice(BUFF_PREFIX.length));
  return d ? d.app : null;
}

/**
 * 売店の値段（K-19）。
 * @param {BuffApp4} app アプリ
 * @return {number} コイン
 */
export function buffPrice(app: BuffApp4): number {
  const d = buffDef(app);
  return d ? Number(K["K-19"][d.price]) : NaN;
}

/**
 * 使ったときの回数（K-20。スペリーブは旅1回。V-D04-2）。
 * @param {BuffApp4} app アプリ
 * @return {number} 回数
 */
export function buffUses(app: BuffApp4): number {
  const u = K["K-20"];
  if (app === "nanikore") return u.audioGuideUses;
  if (app === "nanitabeyo") return u.nanitabeyoUses;
  return 1;
}

/** 効いているバフ（表1-3 の `buffs` の1件） */
export type Active4 = {at: number; left: number; trip: string | null};

/**
 * 効いているバフを読む（無ければ null）。
 * @param {Life4} s 書類
 * @param {BuffApp4} app アプリ
 * @return {Active4 | null} 効いているバフ
 */
export function activeBuff(s: Life4, app: BuffApp4): Active4 | null {
  const b = isObj(s.buffs) ? s.buffs[app] : undefined;
  if (!isObj(b)) return null;
  return {at: Number(b.at) || 0,
    left: Math.max(0, Math.floor(Number(b.left) || 0)),
    trip: typeof b.trip === "string" ? b.trip : null};
}

/**
 * バフを消す。
 * @param {Life4} s 書類（書き換える）
 * @param {BuffApp4} app アプリ
 */
function dropBuff(s: Life4, app: BuffApp4): void {
  const rest = {...(isObj(s.buffs) ? s.buffs : {})};
  delete rest[app];
  s.buffs = rest;
}

/**
 * **バフを効かせる**（持ち物から減らすのは呼ぶ側）。効いているあいだは断る（`active`。V-D04-5）。
 * @param {Life4} s 書類（書き換える）
 * @param {BuffApp4} app アプリ
 * @param {number} now いま
 * @return {Active4 | {why: string}} 効かせたバフか、断る理由
 */
export function startBuff(
  s: Life4,
  app: BuffApp4,
  now: number,
): Active4 | {why: WhyOf4<"buff.use">} {
  if (activeBuff(s, app)) return {why: "active"};
  const b: Active4 = {at: now, left: buffUses(app), trip: null};
  s.buffs = {...(isObj(s.buffs) ? s.buffs : {}), [app]: b};
  return b;
}

/**
 * **回数で効くバフを1回使う**（美食家の早く来た店への入店・名所写真家の撮影の機会が、使うときに1行で呼ぶ）。
 * 効いていれば残りを1つ減らして true（使い切ったら消す）。効いていなければ何もせず false。
 * @param {Life4} s 書類（書き換える）
 * @param {CountBuff4} app アプリ
 * @return {boolean} 効いたか
 */
export function spendBuff(s: Life4, app: CountBuff4): boolean {
  const b = activeBuff(s, app);
  if (!b || b.left < 1) return false;
  const left = b.left - 1;
  if (left > 0) s.buffs = {...s.buffs, [app]: {...b, left}};
  else dropBuff(s, app);
  return true;
}

/**
 * **出発する旅にスペリーブを付ける**（V-D04-2・V-D04-5）。使って待っているスペリーブがあれば、その旅枠に付けて
 * true。付いた旅が帰るまで、ほかの旅には付かない（1度に旅1回）。もう珍品の見つからない都市への旅には呼ばない
 * （呼ぶ側の `dispatchTrip` が見る）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} slot 旅枠
 * @return {boolean} 付いたか
 */
export function boardTrip(s: Life4, slot: string): boolean {
  const b = activeBuff(s, "spelieve");
  if (!b || b.trip !== null || b.left < 1) return false;
  s.buffs = {...s.buffs, spelieve: {at: b.at, left: 0, trip: slot}};
  return true;
}

/**
 * 旅を受け取ったら、その旅に付いていたスペリーブを消す（V-D04-2「付いた旅を受け取るまで」）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} slot 受け取った旅枠
 */
export function landTrip(s: Life4, slot: string): void {
  if (activeBuff(s, "spelieve")?.trip === slot) dropBuff(s, "spelieve");
}

/**
 * 珍品の当たりの確率に掛ける倍率（K-20。付いていなければ 1）。
 * @param {boolean} boarded スペリーブが付いたか
 * @return {number} 倍率
 */
export function rareMult(boarded: boolean): number {
  return boarded ? Number(K["K-20"].spelieveRareMult) : 1;
}

/**
 * **名所写真家（段7）が読む口。** なにこれオーディオガイドの残りの回数（効いていなければ 0）。
 * 撮影の機会を使うときは `spendBuff(s, "nanikore")` を1行で呼ぶ。
 * @param {Life4} s 書類
 * @return {number} 残りの回数
 */
export function audioGuideLeft(s: Life4): number {
  return activeBuff(s, "nanikore")?.left ?? 0;
}
