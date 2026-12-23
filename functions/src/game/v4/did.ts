/**
 * 島のくらし Ver.4 の**出来事1本**（決定の記録 0126。`docs/island-game-v4.md` V-F01-2・V-G02-4）。
 *
 * 遊びの部品は、通った操作のたびに「何をしたか」と「何に対して」を1つの形 `Did4` で返す。導入クエスト・物語・
 * デイリー・島の共同クエストは、どれもこの1本だけを読む。前は行動の名前だけを返し、対象（どの料理・どの街）は
 * 結果の `got` を読み直して拾っていたので、読み手ごとに対象を落とした。`on` は必須で、書き忘れると型で落ちる。
 *
 * 対象の鍵は、持ち物・図鑑の鍵と同じ頭を使う（星は付けない）:
 *
 * | 頭 | 対象 | 頭 | 対象 |
 * | --- | --- | --- | --- |
 * | `m:` | 食材 | `o:` | お店の料理 |
 * | `t:` | 街 | `l:` | 名所 |
 * | `d:` | 料理 | `p:` | ペット |
 *
 * 名前は、ミニゲームの途中の保存 `Play4`（`shape.ts`・`play.ts`）と分けて `Did4`・`Deed4` にする。
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

/* 形だけの読み込みは `import type`（`{type …}` だと、試算の道具が TS をそのまま読むときに輪になる） */
import type {PointKind} from "./cooldown";
import type {DailyType} from "./daily";
import {K} from "./k.gen";
import type {Care4} from "./pet";
import type {Count4} from "./shape";

/** 動画・写真の元になった、お店の料理か名所 */
export type Source4 = `o:${string}` | `l:${string}`;

/** 部品が返す行動（1つの操作で起きたことを、起きた順に並べる） */
export type Did4 =
  | {ev: PointKind; on: `m:${string}`}
  | {ev: "cook" | "cook2" | "eat" | "buyRecipe"; on: `d:${string}`}
  | {ev: "dispatch" | "dispatch2" | "trip2city"; on: `t:${string}`}
  /** 街を持たない古い旅（移行の前に出した旅）だけ null */
  | {ev: "receiveTrip"; on: `t:${string}` | null}
  | {ev: "dine"; on: `o:${string}`}
  /** 写真を得たときだけ */
  | {ev: "photo"; on: `l:${string}`}
  | {ev: "enqueue" | "receiveEdit" | "sellMedia"; on: Source4}
  /** 売った品（持ち物の鍵） */
  | {ev: "sellShop"; on: string}
  | {ev: "adoptPet"; on: `p:${string}`}
  | {ev: "petCare"; on: `p:${string}`; care: Care4};

/** 数える遊びの種類（島の数え `COUNTS4` に、島では数えないペットの世話を足したもの） */
export type DeedKind4 = Count4 | "pet";

/** 数える行動1回 */
export type Deed4 = {
  kind: DeedKind4;
  /** 対象の鍵（街を持たない古い旅だけ null） */
  on: string | null;
  /** 採集の動き（拾うか、揺する・掘る） */
  spot?: PointKind;
  care?: Care4;
};

/**
 * 種類の表は、ここの1つだけ（`daily` は書類に残るデイリーの型の名前、`unit` は名所の
 * 1回の点 K-85 の鍵）
 */
export const DEED4: Readonly<Record<DeedKind4,
  {daily: DailyType; unit: keyof typeof K["K-85"]["unit"]}>> = {
    gather: {daily: "gather", unit: "gather"},
    trip: {daily: "trip", unit: "trip"},
    cook: {daily: "cook", unit: "cook"},
    dine: {daily: "dine", unit: "dine"},
    shot: {daily: "photo", unit: "photo"},
    edit: {daily: "edit", unit: "edit"},
    pet: {daily: "pet", unit: "pet"},
  };

/**
 * 行動 → 数える種類。数えない行動は null と書く（行動を足して決め忘れると、型で落ちる）。
 * 料理は成功した調理だけ・旅と編集は受け取ったとき・撮影は写真を得たとき（部品がそのときだけ返す）。
 * 2品目の料理の `cook2` は、同じ1皿を `cook` で数えている
 */
const KIND_OF: Readonly<Record<Did4["ev"], DeedKind4 | null>> = {
  pick: "gather",
  shake: "gather",
  cook: "cook",
  cook2: null,
  eat: null,
  buyRecipe: null,
  dispatch: null,
  dispatch2: null,
  trip2city: null,
  receiveTrip: "trip",
  dine: "dine",
  photo: "shot",
  enqueue: null,
  receiveEdit: "edit",
  sellMedia: null,
  sellShop: null,
  adoptPet: null,
  petCare: "pet",
};

/** 行動の名前の全部 */
export const DID_EVS4 = Object.keys(KIND_OF) as readonly Did4["ev"][];

/**
 * 行動を、数える1回にする（数えない行動は null）。
 * @param {Did4} d 行動
 * @return {Deed4 | null} 数える1回
 */
export function deedOf4(d: Did4): Deed4 | null {
  const kind = KIND_OF[d.ev];
  if (!kind) return null;
  return {kind, on: d.on,
    ...(d.ev === "pick" || d.ev === "shake" ? {spot: d.ev} : {}),
    ...(d.ev === "petCare" ? {care: d.care} : {})};
}

/**
 * 1つの操作の行動のうち、数えるものだけ（起きた順）。
 * @param {Did4[]} did 行動
 * @return {Deed4[]} 数えるもの
 */
export function deedsOf4(did: readonly Did4[]): Deed4[] {
  return did.map(deedOf4).filter((x): x is Deed4 => x !== null);
}

/**
 * 数え札の `plays` の鍵（`cook:d:assassins-pasta`）。対象の無い数えは種類だけ（`trip`）。
 * @param {Deed4} d 数える1回
 * @return {string} 鍵
 */
export function deedKey4(d: Pick<Deed4, "kind" | "on">): string {
  return d.on === null ? d.kind : `${d.kind}:${d.on}`;
}

/**
 * `plays` の鍵を読む（知らない種類なら null。後の版が足した種類の数えで落ちない）。
 * @param {string} key 鍵
 * @return {Deed4 | null} 数える1回
 */
export function deedFrom4(key: string): Deed4 | null {
  const i = key.indexOf(":");
  const kind = i < 0 ? key : key.slice(0, i);
  if (!Object.prototype.hasOwnProperty.call(DEED4, kind)) return null;
  return {kind: kind as DeedKind4, on: i < 0 ? null : key.slice(i + 1)};
}

/**
 * 動画素材 `v:<お店の料理>:<星>`・写真素材 `f:<名所>:<星>` の、元の料理か名所。
 * @param {string} key 素材の鍵
 * @return {Source4} 元の鍵
 */
export function sourceOf4(key: string): Source4 {
  const id = key.split(":")[1] ?? "";
  return key.startsWith("v:") ? `o:${id}` : `l:${id}`;
}
