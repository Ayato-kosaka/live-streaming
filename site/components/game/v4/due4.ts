/**
 * **島で待っている受け取り。1か所だけ。**（旅の荷物・できた料理・こげた鍋・仕上がったショート・市場の売り上げと売れ残り・おなかをすかせた子）
 *
 * 島の上の知らせ・施設の前の決めるボタン・行き方の一覧の札・「今日できること」（`story/today.ts`）は、ここの表から引く。前は旅と料理だけを
 * `Isle4.tsx` に1つずつ書いていて、編集が仕上がっても・市場で売れても、島では何も言わなかった。4つに増やしたあとも、こげた鍋は
 * 「料理ができました」と言い、期限の切れた売れ残りとペットの空腹は数えていなかった（2026-12-23 の総点検）。
 *
 * **種類を足すと、数え方・時刻・字・ボタンを全部書くまで型検査が通らない**（`satisfies Record<Due4, Row>`）。数えるのはここの
 * `count` だけで、呼ぶ側は数を渡さない。
 *
 * 知らせは**見えるときに出す**。数が増えたら `dueNews4` が「まだ言っていない」に入れ、島に降りきって板も会話も無いときに
 * `Isle4.tsx` が1枚にまとめて出す（降りる途中に出して、見える前に消えていた）。
 */

import type { View4 } from "./api4";
import { PLACES4, type PlaceId4 } from "./district";
import { PLACE_SPOT4 } from "./signs4";
import type { Board4 } from "./slot4";
import { burntPots, dishesUp, potsAt, type PotRow } from "./story/now";
import { TERMS4 } from "./terms4";

export type Due4 = "trip" | "dish" | "burnt" | "edit" | "sold" | "unsold" | "hungry";
export type DueCount4 = Record<Due4, number>;
/** 入った先がそのまま受け取る口（施設の画面が `takeClaim4` に渡す字。売り上げと売れ残りは、1回の操作で両方戻る） */
export type Claim4 = "trip" | "dish" | "edit" | "market";

/** 口の欄のうち、ここが読む所（前の口は返さない欄がある） */
export type DueView4 = {
  now?: number;
  travel?: { trips?: readonly { ready: boolean; endsAt: number }[] | null } | null;
  cook?: { row?: PotRow } | null;
  edit?: { busy?: readonly { endsAt: number }[] | null; done?: { n: number } | null } | null;
  market?: { mine?: readonly { proceeds?: number; left?: number; expiresAt?: number; status?: string }[] | null } | null;
  pet?: { open?: boolean; pets?: readonly { full?: { low?: boolean; lowAt?: number | null } }[] | null } | null;
};
type In = DueView4 | View4 | null | undefined;

type Row = {
  place: PlaceId4;
  /** 開いていれば、本人がもう見ている板 */
  board: Board4;
  /** いま待っている数。時刻が過ぎた分は、口を読み直さなくても数える */
  count: (v: DueView4, now: number) => number;
  /** 数が増える時刻（その時刻に数え直す） */
  times: (v: DueView4, now: number) => readonly (number | null | undefined)[];
  /** 知らせの1行 */
  line: string;
  /** 施設の前の決めるボタンの字 */
  act: string;
  /** 決めるボタンの隣の小さいボタン（絵と短い字）の字 */
  word: string;
  /** 行き方の一覧で、その施設に付ける短い札 */
  mark: string;
  /** 進める物語が無いときの「今日できること」の字（先に頼まないものは null） */
  todo: string | null;
  /** 入った先がそのまま受け取るか（押し直しの要るものは null） */
  claim: Claim4 | null;
  /** 島の上で知らせるか（false は、施設の前のボタンだけ。何度も言うと急かすもの） */
  push: boolean;
};

const at = (id: PlaceId4) => PLACES4[id].name;
/** 口の答えを受け取った時刻（鍋の調理の時計は、そのときの値） */
const seenOf = (v: DueView4, now: number) => v.now ?? now;
/** 売り台から下りて、受け取れば戻る残りがある出品か */
const back = (x: { left?: number; expiresAt?: number; status?: string }, now: number) => (x.left ?? 0) > 0 && (x.status !== "open" || (x.expiresAt ?? Infinity) <= now);

/** 並びは、知らせで言う順・同じ施設で先に出す順 */
export const DUE4 = {
  trip: {
    place: "busstop", board: "travel", claim: "trip", push: true,
    count: (v, now) => (v.travel?.trips ?? []).filter((x) => x.ready || x.endsAt <= now).length,
    times: (v) => (v.travel?.trips ?? []).filter((x) => !x.ready).map((x) => x.endsAt),
    line: `旅の荷物が届きました。${at("busstop")}で受け取れます`,
    act: `${at("busstop")}で、荷物を受け取る`,
    word: "受け取る",
    mark: "届いた",
    todo: "届いた荷物を受け取りに行く",
  },
  dish: {
    place: "kitchen", board: "cook", claim: "dish", push: true,
    count: (v, now) => dishesUp(v.cook?.row, seenOf(v, now), now),
    times: (v, now) => potsAt(v.cook?.row, seenOf(v, now)),
    line: `料理ができました。${at("kitchen")}で受け取れます`,
    act: `${at("kitchen")}で、料理を受け取る`,
    word: "受け取る",
    mark: "できた",
    todo: "できた料理を受け取りに行く",
  },
  burnt: {
    place: "kitchen", board: "cook", claim: null, push: true,
    count: (v) => burntPots(v.cook?.row),
    times: () => [],
    line: `料理がこげてしまいました。${at("kitchen")}で鍋を片づけられます`,
    act: `${at("kitchen")}で、鍋を片づける`,
    word: "片づける",
    mark: "こげた",
    todo: "こげた鍋を片づけに行く",
  },
  edit: {
    place: "edit", board: "edit", claim: "edit", push: true,
    count: (v, now) => (v.edit?.done?.n ?? 0) + (v.edit?.busy ?? []).filter((b) => b.endsAt <= now).length,
    times: (v) => (v.edit?.busy ?? []).map((b) => b.endsAt),
    line: `ショートが仕上がりました。${at("edit")}で受け取れます`,
    act: `${at("edit")}で、${TERMS4.shortTake}`,
    word: "受け取る",
    mark: "できた",
    todo: "できたショートを受け取りに行く",
  },
  sold: {
    place: "market", board: "market", claim: "market", push: true,
    count: (v) => (v.market?.mine ?? []).filter((x) => (x.proceeds ?? 0) > 0).length,
    times: () => [],
    line: `${at("market")}に出した物が売れました。${at("market")}で受け取れます`,
    act: `${at("market")}で、売り上げを受け取る`,
    word: "受け取る",
    mark: "売れた",
    todo: "売り上げを受け取りに行く",
  },
  unsold: {
    place: "market", board: "market", claim: "market", push: true,
    count: (v, now) => (v.market?.mine ?? []).filter((x) => back(x, now)).length,
    times: (v) => (v.market?.mine ?? []).filter((x) => (x.left ?? 0) > 0 && x.status === "open").map((x) => x.expiresAt),
    line: `${at("market")}に、売れ残った物があります。${at("market")}で受け取れます`,
    act: `${at("market")}で、売れ残りを受け取る`,
    word: "受け取る",
    mark: "売れ残り",
    todo: "売れ残りを受け取りに行く",
  },
  /* 知らせにしない（初めての1回は案内鳥の「おなかがすいたみたい」が言う。`story/tips.ts` の `petHungry`）。「今日できること」にも
     入れない（ご飯にする料理を持っていない日がある） */
  hungry: {
    place: "petshop", board: "pet", claim: null, push: false,
    count: (v, now) => (v.pet?.open ? (v.pet.pets ?? []).filter((p) => p.full?.low || (p.full?.lowAt ?? Infinity) <= now).length : 0),
    times: (v) => (v.pet?.open ? (v.pet.pets ?? []).map((p) => p.full?.lowAt) : []),
    line: `ペットがおなかをすかせています。${at("petshop")}でご飯をあげられます`,
    act: `${at("petshop")}で、ご飯をあげる`,
    word: "ご飯をあげる",
    mark: "おなかすいた",
    todo: null,
  },
} satisfies Record<Due4, Row>;

const ROWS: Readonly<Record<Due4, Row>> = DUE4;
export const DUE_IDS4 = Object.keys(DUE4) as readonly Due4[];

const each = (f: (id: Due4) => number): DueCount4 => Object.fromEntries(DUE_IDS4.map((id) => [id, f(id)])) as DueCount4;
export const NO_DUE4: DueCount4 = each(() => 0);

/**
 * いま待っている数（種類ごと）
 * @param v 口の答え
 * @param now いま
 */
export const dueCount4 = (v: In, now: number): DueCount4 => (v ? each((id) => ROWS[id].count(v as DueView4, now)) : NO_DUE4);

/** 2つの数が同じか */
export const sameDue4 = (a: DueCount4, b: DueCount4): boolean => DUE_IDS4.every((id) => a[id] === b[id]);

/** これから数が増える時刻（その時刻に数え直す） */
export function dueTimes4(v: In, now: number): number[] {
  return v ? DUE_IDS4.flatMap((id) => ROWS[id].times(v as DueView4, now)).filter((t): t is number => typeof t === "number" && t > now) : [];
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
  return DUE_IDS4.filter((id) => ROWS[id].push && now[id] > 0 && (wait.includes(id) || (now[id] > (was?.[id] ?? 0) && open !== ROWS[id].board)));
}

/** 読めたとみなす長さ（ミリ秒） */
const READ_MS = 2_000;
/**
 * 知らせの1枚を、あとから来た別の1行が読む前に置き換えたとき、もう一度言うもの（1行は1つしか出せない）
 * @param shown 出していたもの
 * @param ms 出してからの長さ
 */
export const dueAgain4 = (shown: readonly Due4[], ms: number): readonly Due4[] => (ms < READ_MS ? shown : []);

/**
 * 知らせに「おかえり」を付けるか。島に来たときに待っていたものを言うときだけ（居続けているあいだにこげた料理に
 * 「おかえり！」と言っていた）
 * @param ids 言うもの
 * @param home 島に来たときに待っていた数（まだ読めていなければ null）
 */
export const dueHome4 = (ids: readonly Due4[], home: DueCount4 | null): boolean => ids.some((id) => (home?.[id] ?? 0) > 0);

/** 受け取り終えたものがあるか（出ている知らせを、すぐ消す） */
export const dueTaken4 = (was: DueCount4 | null, now: DueCount4): boolean => !!was && DUE_IDS4.some((id) => was[id] > 0 && now[id] === 0);

/**
 * 知らせの1枚。2つより多ければ、行く所だけを並べる（同じ所は1回だけ）
 * @param ids 言うもの
 * @param back 島に来たときに待っていたものの1枚か（「おかえり」を付ける。`dueHome4`）
 */
export function dueLine4(ids: readonly Due4[], back: boolean): string | null {
  const on = DUE_IDS4.filter((id) => ids.includes(id));
  if (!on.length) return null;
  const hi = back ? "おかえり！" : "";
  if (on.length === 1) return hi + ROWS[on[0]].line;
  const where = [...new Set(on.map((id) => at(ROWS[id].place)))].join("・");
  return `${hi}${where}で、${on.includes("burnt") ? "待っているもの" : "受け取れるもの"}があります`;
}

/** 施設の前で、いま先に出す1つ（待っているものが無ければ null） */
const dueAt4 = (spot: string, n: DueCount4): Due4 | null => DUE_IDS4.find((id) => PLACE_SPOT4[ROWS[id].place] === spot && n[id] > 0) ?? null;

/** 島の「◯◯を受け取る」で入った（入った先が1回だけ読み、そのまま受け取る。`takeClaim4`） */
let asked: { id: Claim4; at: number } | null = null;
/** 覚えておく長さ（ミリ秒。板の組み立てを読むあいだ） */
const ASK_MS = 10_000;
/**
 * 島の受け取りのボタンを押した
 * @param spot 遊び場
 * @param n いま待っている数
 */
export const askClaim4 = (spot: string, n: DueCount4): void => {
  const id = dueAt4(spot, n);
  const claim = id && ROWS[id].claim;
  asked = claim ? { id: claim, at: Date.now() } : null;
};
/**
 * 島の受け取りのボタンで入ったか（読んだら消す）
 * @param id 受け取る口
 */
export const takeClaim4 = (id: Claim4): boolean => {
  const hit = asked?.id === id && Date.now() - asked.at < ASK_MS;
  asked = null;
  return hit;
};

/** 行き方の一覧で、施設に付ける札（待っているものが無ければ null） */
export const dueMark4 = (place: PlaceId4, n: DueCount4): string | null => {
  const id = DUE_IDS4.find((x) => ROWS[x].place === place && n[x] > 0);
  return id ? ROWS[id].mark : null;
};

/** 決めるボタンの隣の小さいボタンの字（待っているものが無ければ null）。焦げた鍋の前で「受け取る」と言わない */
export const dueWord4 = (spot: string, n: DueCount4): string | null => {
  const id = dueAt4(spot, n);
  return id && ROWS[id].word;
};

/** 施設の前の決めるボタンの字（待っているものが無ければ null） */
export const dueAct4 = (spot: string, n: DueCount4): string | null => {
  const id = dueAt4(spot, n);
  return id && ROWS[id].act;
};
