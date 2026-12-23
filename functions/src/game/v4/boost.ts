/**
 * 島のくらし Ver.4 の**時間短縮**（ジュエル・広告。`docs/island-game-v4.md` V-D06-6・V-C01-6・
 * V-B08-9・V-D03-8・V-X07-2、いまの `docs/island-game.md` G-50〜G-57。読み方は移行の文書の表8-6）。
 *
 * 待つことが役割の2つ（旅歩きの旅1つ・ショート編集所の編集の1本）の残りを縮める。**クールダウンの
 * 4系統とスタミナには効かない**: 対象は `trip` と `edit` の2つしか形で受けない。部品は `stamina` を
 * 書かないので、スタミナを動かせば受け口の見張りが断る（V-D06-6・V-D03-8）。
 *
 * - **ジュエル**: 対象の残りを、いますぐ終える。使う数は「残り ÷ K-65 の `jewelMin` 分」の切り上げ
 *   （いまの `jewelsToFinish` と同じ形）。台帳は、はじめのジュエルから、そのあとは消える日の近いものから
 *   減らす（いまの G-53 の `spend`）。足りない・負い目がある（G-54）なら、何も書かずに断る
 * - **広告**（見本。いまの G-56・G-57）: 券を出す → 決まった時間（いまの `SKIP.adMinMs`）がたってから、
 *   その券で対象を K-65 の `adMin` 分進める。券は1枚だけ・1回きり・短い寿命（いまの `TICKET_MS`）。
 *   1人1日 K-65 の `adPerDay` 回まで。日は日本時間0時で替わる（`day.ts`。K-76）
 * - 旅は終わる時刻だけを早める（持ち帰り・珍品の当たり・経験値は出発で決まっていて動かさない。V-C01-6）。
 *   いまより前には戻さない（広告の残りの分は捨てる。試算の `watchAd` と同じ）。編集は編集所の進める分
 *   （`studio.ts` の `boostEdit`）に渡す（いちばん早く終わる1本から縮め、余りは次の1本へ。報酬は素材の
 *   鍵から出すので変わらない。V-B08-9）
 * - **縮める量・回数・ジュエルの残りは、K と書類と台帳だけから決める。** 端末が送るのは対象と券だけ
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）と、いまの版の広告の確かめの数
 * （`rules.gen.ts` の `SKIP`・`reducer.ts` の `TICKET_MS`）からだけ読む。
 */

import {
  LOTS_MAX,
  grantOf,
  jewelSummary,
  usableOf,
  type Grant,
  type LotUpdate,
} from "../ledger";
import {TICKET_MS} from "../reducer";
import {SKIP} from "../rules.gen";
import {day4} from "./day";
import {type Ctx4, type Json, type Put4, type Read4, type Row4} from "./engine";
import {K} from "./k.gen";
import {isObj, type Life4} from "./shape";
import {boostEdit, lanesOf} from "./studio";
import {type Why4} from "./why4";

/* ======================================================= 対象 */

/** 縮める対象（旅1つか、編集の1本）。クールダウンとスタミナは対象に置かない（V-D06-6） */
export type BoostAim = {target: "trip"; slot: string} | {target: "edit"};

/** 縮められる対象の名前（これ以外は形で断る） */
export const BOOST_TARGETS = ["trip", "edit"] as const;

/** 旅枠の形（`trip.take` と同じ） */
const TRIP_SLOT = /^trip-\d{1,3}$/;

/**
 * 本文から対象を読む（形だけ）。違えば null。
 * @param {Json} b 本文
 * @return {BoostAim | null} 対象
 */
export function aimOf(b: Json): BoostAim | null {
  if (b.target === "trip") {
    return typeof b.slot === "string" && TRIP_SLOT.test(b.slot) ?
      {target: "trip", slot: b.slot} : null;
  }
  return b.target === "edit" ? {target: "edit"} : null;
}

/**
 * ジュエル1つで進む分（K-65 の `jewelMin`。ms）。
 * @return {number} ms
 */
export function jewelMs4(): number {
  return K["K-65"].jewelMin * 60_000;
}

/**
 * 広告1回で進む分（K-65 の `adMin`。ms）。
 * @return {number} ms
 */
export function adMs4(): number {
  return K["K-65"].adMin * 60_000;
}

/**
 * 残りを、いますぐ終えるのに使うジュエルの数（いまの `jewelsToFinish` と同じ形）。
 * @param {number} rest 残り（ms）
 * @return {number} 数
 */
export function jewelCost4(rest: number): number {
  return rest > 0 ? Math.ceil(rest / jewelMs4()) : 0;
}

/**
 * いちばん早く終わる編集の1本の残り（ms。無ければ null）。取引の頭（`settleEdit`）のあとに読む。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {number | null} 残り
 */
function soonestEdit(s: Life4, now: number): number | null {
  const lanes = isObj(s.edit) && isObj(s.edit.lanes) ? s.edit.lanes : {};
  let rest = Infinity;
  for (const l of Object.values(lanes)) {
    if (isObj(l) && typeof l.endsAt === "number" && l.endsAt > now) {
      rest = Math.min(rest, l.endsAt - now);
    }
  }
  return Number.isFinite(rest) ? rest : null;
}

/**
 * 対象の残り（ms）。縮めるものが無ければ理由（`no-trip` その旅枠に旅が無い・`no-target` もう
 * 帰っている旅か、編集中の1本が無い）。
 * @param {Life4} s 書類
 * @param {BoostAim} aim 対象
 * @param {number} now いま
 * @return {number | {why: Why4}} 残りか、断る理由
 */
export function restOf(
  s: Life4,
  aim: BoostAim,
  now: number,
): number | {why: Why4} {
  if (aim.target === "edit") {
    const rest = soonestEdit(s, now);
    return rest === null ? {why: "no-target"} : rest;
  }
  const t = isObj(s.trips) ? s.trips[aim.slot] : undefined;
  if (!isObj(t)) return {why: "no-trip"};
  const rest = Number(t.endsAt) - now;
  return rest > 0 ? rest : {why: "no-target"};
}

/**
 * **対象を `ms` だけ進める。** 旅は終わる時刻だけを早め（いまより前に戻さない）、編集は編集所の
 * 進める分に渡す。持ち帰り・経験値・報酬には触らない（V-C01-6・V-B08-9）。
 * @param {Life4} s 書類（書き換える）
 * @param {BoostAim} aim 対象（`restOf` で在ると確かめたもの）
 * @param {number} ms 進める分
 * @param {number} lanes 編集所の同時処理枠の数
 * @param {number} now いま
 * @return {number} 進んだ分（旅はいまで止めたあとの分）
 */
export function shorten(
  s: Life4,
  aim: BoostAim,
  ms: number,
  lanes: number,
  now: number,
): number {
  if (aim.target === "edit") {
    boostEdit(s, ms, lanes, now);
    return ms;
  }
  const t = s.trips[aim.slot];
  const endsAt = Math.max(now, t.endsAt - ms);
  const moved = t.endsAt - endsAt;
  s.trips = {...s.trips, [aim.slot]: {...t, endsAt}};
  return moved;
}

/* ======================================================= ジュエルの台帳 */

/** 台帳を読んだものの名前（`c.side`） */
export const JEWEL_READ = "jewels";

/**
 * いま使えるジュエルを引く問い（いまの `lotsQuery` と同じ: 使えるものを、消える日の近い順に
 * `LOTS_MAX` 件まで。索引は `firestore.indexes.json` の `jewels`）。
 * @param {number} now いま
 * @return {Read4} 問い
 */
export function jewelRead(now: number): Read4 {
  return {name: JEWEL_READ, col: "jewels",
    where: [["usable", "==", true], ["expiresAt", ">", now]],
    order: [["expiresAt", "asc"]], limit: LOTS_MAX};
}

/**
 * 読んだ行を台帳にする（読めない行は捨てる）。
 * @param {Row4[] | undefined} rows 行
 * @return {Grant[]} 台帳
 */
export function lotsOf(rows: readonly Row4[] | undefined): Grant[] {
  const out: Grant[] = [];
  for (const r of rows ?? []) {
    const g = grantOf(r.id, r.data);
    if (g) out.push(g);
  }
  return out;
}

/**
 * 残りを直す1件ずつを、書くもの（読んだ中身に重ねた全部）にする。
 * @param {Row4[]} rows 取引の中で読んだ行
 * @param {LotUpdate[]} updates 直す残り
 * @return {Put4[]} 書くもの
 */
export function lotPuts(
  rows: readonly Row4[],
  updates: readonly LotUpdate[],
): Put4[] {
  const by = new Map(rows.map((r) => [r.id, r.data]));
  return updates.map((u) => ({col: "jewels" as const, id: u.id,
    data: {...(by.get(u.id) ?? {}), left: u.left, usable: usableOf(u.left)}}));
}

/**
 * 試しの書類で受け取れるジュエルの数（いちばん長い乗り物の旅を1本、いますぐ終えられる数。K-21・K-65）。
 * @return {number} 数
 */
export function trialJewels4(): number {
  const longest = Math.max(...Object.values(K["K-21"]));
  return Math.ceil(longest / K["K-65"].jewelMin);
}

/* ======================================================= 広告 */

/** 広告で進めた回数（その日の分。いまと同じ形 `{day, used}`。表1-3） */
export type Ads4 = {day: string; used: number};
/** 広告の券（いまと同じ形 `{id, at, exp}`。表1-3） */
export type Ticket4 = {id: string; at: number; exp: number};

/** 券の番号の形 */
export const TICKET4 = /^[a-f0-9]{8,32}$/;

/**
 * 今日、広告で進めた回数（日付が今日でなければ 0。いまの版の朝4時の日付も前の日として読む。VM-37）。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {number} 回数
 */
export function adsUsed4(s: Life4, now: number): number {
  const a = s.ads;
  if (!isObj(a) || a.day !== day4(now)) return 0;
  const n = Number(a.used);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * 持っている券（形が違えば null）。
 * @param {Life4} s 書類
 * @return {Ticket4 | null} 券
 */
export function ticketOf4(s: Life4): Ticket4 | null {
  const t = s.adTicket;
  if (!isObj(t) || typeof t.id !== "string" || typeof t.at !== "number" ||
    typeof t.exp !== "number") return null;
  return {id: t.id, at: t.at, exp: t.exp};
}

/**
 * 新しい券（番号は取引の乱数のもとと時刻から。1枚だけ持つので、前の券は消える）。
 * @param {number} seed 取引の乱数のもと
 * @param {number} now いま
 * @return {Ticket4} 券
 */
export function newTicket4(seed: number, now: number): Ticket4 {
  const id = `${Math.floor(now).toString(16)}${(seed >>> 0).toString(16)
    .padStart(8, "0")}`.slice(-32);
  return {id, at: now, exp: now + TICKET_MS};
}

/** 券を出してから、見終わりを受け取るまでの最短（ms。いまの G-56 の `SKIP.adMinMs`） */
export const AD_WAIT_MS4: number = SKIP.adMinMs;
/** 試しの書類で付けるジュエルの期限の日数（いまの G-53 の `SKIP.jewelDays`） */
export const JEWEL_DAYS4: number = SKIP.jewelDays;

/* ======================================================= 画面に返す形 */

/** 画面に返す時間短縮の欄 */
export type BoostView4 = {
  /** ジュエルの残り（台帳を読めていなければ null） */
  jewels: {n: number; debt: number; nextExpiry: number | null} | null;
  /** ジュエル1つ・広告1回で進む分（K-65） */
  jewelMin: number;
  adMin: number;
  /** 広告（見本）: 出せるか・今日の残り・1日の回数・券を出してから見終わりまで（秒） */
  ads: {on: boolean; left: number; perDay: number; waitSec: number};
  /** 出ている旅ごとの、いますぐ終えるのに使うジュエルの数（帰った旅は載せない） */
  trips: Record<string, number>;
  /** いちばん早く終わる編集の1本を、いますぐ終えるのに使うジュエルの数（無ければ null） */
  edit: number | null;
  /** 試しの書類で受け取れるジュエルの数（本番の書類では null） */
  trial: number | null;
};

/**
 * 画面に返す形（読むだけ）。
 * @param {Life4} s 書類
 * @param {Ctx4} c 文脈（台帳は部品の `look` が読んだ `c.side`）
 * @return {BoostView4} 形
 */
export function boostView(s: Life4, c: Ctx4): BoostView4 {
  const rows = c.side?.[JEWEL_READ];
  const sum = rows ?
    jewelSummary(lotsOf(rows), Number(s.jewelDebt) || 0, c.now) : null;
  const trips: Record<string, number> = {};
  for (const [slot, t] of Object.entries(isObj(s.trips) ? s.trips : {})) {
    const rest = isObj(t) ? Number(t.endsAt) - c.now : 0;
    if (rest > 0) trips[slot] = jewelCost4(rest);
  }
  const edit = soonestEdit(s, c.now);
  const k = K["K-65"];
  return {
    jewels: sum ? {n: sum.n, debt: sum.debt, nextExpiry: sum.nextExpiry} :
      null,
    jewelMin: k.jewelMin,
    adMin: k.adMin,
    ads: {on: !!c.ads, left: c.ads ? Math.max(0, k.adPerDay -
      adsUsed4(s, c.now)) : 0, perDay: k.adPerDay,
    waitSec: Math.ceil(AD_WAIT_MS4 / 1000)},
    trips,
    edit: edit === null ? null : jewelCost4(edit),
    trial: c.place === "trial" ? trialJewels4() : null,
  };
}

/**
 * 編集所の同時処理枠の数（部品が `shorten` に渡す）。
 * @param {Ctx4} c 文脈
 * @return {number} 枠の数
 */
export function lanesAt(c: Ctx4): number {
  return lanesOf(c.world);
}
