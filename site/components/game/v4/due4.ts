/**
 * **島で待っている受け取り。1か所だけ。**（旅の荷物・できた料理・仕上がったショート・市場の売り上げ）
 *
 * 島の上の知らせと、施設の前の決めるボタンは、ここの表から引く。前は旅と料理だけを `Isle4.tsx` に1つずつ書いていて、編集が
 * 仕上がっても・市場で売れても、島では何も言わなかった。受け取れるものが増えたら、ここに1行足す。
 *
 * 知らせは**見えるときに出す**。数が増えたら `dueNews4` が「まだ言っていない」に入れ、島に降りきって板も会話も無いときに
 * `Isle4.tsx` が1枚にまとめて出す（降りる途中に出して、見える前に消えていた）。
 */

import type { View4 } from "./api4";
import { PLACES4, type PlaceId4 } from "./district";
import { DISH_UP_ACT4, DISH_UP_LINE4, TRIP_HOME_ACT4, TRIP_HOME_LINE4, tripsHome4 } from "./signs4";
import { TERMS4 } from "./terms4";

export type Due4 = "trip" | "dish" | "edit" | "market";
export type DueCount4 = Record<Due4, number>;

/** 並びは、知らせで言う順。`board` は、開いていれば本人がもう見ている板 */
export const DUE4: readonly { id: Due4; place: PlaceId4; spot: string; board: string; line: string; act: string }[] = [
  { id: "trip", place: "busstop", spot: "busstop", board: "travel", line: TRIP_HOME_LINE4, act: TRIP_HOME_ACT4 },
  { id: "dish", place: "kitchen", spot: "kitchen", board: "cook", line: DISH_UP_LINE4, act: DISH_UP_ACT4 },
  { id: "edit", place: "edit", spot: "seedShed", board: "studio", line: `ショートが仕上がりました。${PLACES4.edit.name}で受け取れます`, act: `${PLACES4.edit.name}で、${TERMS4.shortTake}` },
  { id: "market", place: "market", spot: "market", board: "market", line: `${PLACES4.market.name}に出した物が売れました。${PLACES4.market.name}で受け取れます`, act: `${PLACES4.market.name}で、売り上げを受け取る` },
];

export const NO_DUE4: DueCount4 = { trip: 0, dish: 0, edit: 0, market: 0 };

type EditIn = { busy?: readonly { endsAt: number }[] | null; done?: { n: number } | null } | null;
type MarketIn = { mine?: readonly { proceeds?: number }[] | null } | null;
const parts = (v: View4 | null | undefined) => v as (View4 & { edit?: EditIn; market?: MarketIn }) | null | undefined;

/**
 * いま受け取れる数。時刻が過ぎた分は、口を読み直さなくても数える
 * @param v 口の答え
 * @param dishes できあがった料理の数（鍋の時計は答えを受け取った時刻から測るので、呼ぶ側が数える）
 * @param now いま
 * @return 種類ごとの数
 */
export function dueCount4(v: View4 | null | undefined, dishes: number, now: number): DueCount4 {
  const { edit, market } = parts(v) ?? {};
  return {
    trip: tripsHome4(v?.travel?.trips, now),
    dish: dishes,
    edit: (edit?.done?.n ?? 0) + (edit?.busy ?? []).filter((b) => b.endsAt <= now).length,
    market: (market?.mine ?? []).filter((x) => (x.proceeds ?? 0) > 0).length,
  };
}

/** これから数が増える時刻（その時刻に数え直す。料理の分は呼ぶ側が足す） */
export function dueTimes4(v: View4 | null | undefined, now: number): number[] {
  return [...(v?.travel?.trips ?? []).filter((x) => !x.ready), ...(parts(v)?.edit?.busy ?? [])].map((x) => x.endsAt).filter((t) => t > now);
}

/**
 * 数が変わったあとの、まだ言っていないもの
 * @param wait まだ言っていないもの
 * @param was 前の数（はじめて読めたときは null。来たときに待っていたものも言う）
 * @param now いまの数
 * @param open 開いている板（その受け取りは、板が見せている）
 * @return まだ言っていないもの（表の並び）
 */
export function dueNews4(wait: readonly Due4[], was: DueCount4 | null, now: DueCount4, open: string | null): Due4[] {
  return DUE4.filter((d) => now[d.id] > 0 && (wait.includes(d.id) || (now[d.id] > (was?.[d.id] ?? 0) && open !== d.board))).map((d) => d.id);
}

/**
 * 知らせの1枚。2つより多ければ、行く所だけを並べる
 * @param ids 言うもの
 * @param back 島に降りた直後の1枚か（「おかえり」を付ける）
 */
export function dueLine4(ids: readonly Due4[], back: boolean): string | null {
  const on = DUE4.filter((d) => ids.includes(d.id));
  if (!on.length) return null;
  const hi = back ? "おかえり！" : "";
  if (on.length === 1) return hi + on[0].line;
  return `${hi}${on.map((d) => PLACES4[d.place].name).join("・")}で、受け取れるものがあります`;
}

/** 島の「◯◯を受け取る」で入った（入った先が1回だけ読み、そのまま受け取る。`takeClaim4`） */
let asked: { id: Due4; at: number } | null = null;
/** 覚えておく長さ（ミリ秒。板の組み立てを読むあいだ） */
const ASK_MS = 10_000;
/**
 * 島の受け取りのボタンを押した
 * @param spot 遊び場
 */
export const askClaim4 = (spot: string): void => {
  const d = DUE4.find((x) => x.spot === spot);
  asked = d ? { id: d.id, at: Date.now() } : null;
};
/**
 * 島の受け取りのボタンで入ったか（読んだら消す）
 * @param id 種類
 */
export const takeClaim4 = (id: Due4): boolean => {
  const hit = asked?.id === id && Date.now() - asked.at < ASK_MS;
  asked = null;
  return hit;
};

/** 施設の前の決めるボタンの字（受け取れるものが無ければ null） */
export const dueAct4 = (spot: string, n: DueCount4): string | null => DUE4.find((d) => d.spot === spot && n[d.id] > 0)?.act ?? null;

