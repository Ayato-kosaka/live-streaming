/**
 * 島のくらし Ver.4 の**基本採集**（`docs/island-game-v4.md` 6章
 * V-D01-1〜V-D01-8・V-D02-1。段3。#1764）。
 *
 * ## 場所とポイント
 *
 * - **場所**: K-08 の `pickSpots`・`shakeSpots` の数。島の上の、採集ポイントが出うる所。
 *   場所ごとに出る食材が決まる
 * - **ポイント**: 場所の数 × `activeShare`（四捨五入。`daily.ts` の `spotsOf`）。同時に出ている
 *   採集ポイントで、1つずつ K-09 のクールダウンを持つ
 *
 * - ポイントは本人だけのもの（書類の `local.{島}.points`）。ほかの人が採っても減らない（V-D01-3）
 * - 採ったポイントは消え、K-09 のあとに戻る（V-D06-2: 1つずつ戻る。`cooldown.ts` の `slotWait`）。
 *   戻る場所は**採ったときに決めて** `local.{島}.spots` に書く: 戻る時刻・本人・ポイントから決まる種で、
 *   ほかのポイントの居ない場所（自分のいまの場所を含む）から選ぶ。だから同じ場所に2つ出ず、
 *   開き直しても変わらない（V-D01-3）。一度も採っていないポイントは、本人と島から決まる始めの並びに出る
 * - 出る食材は場所で決まる（場所の番号を K-10 の種類の数で割った余り）。1回の量は K-10（V-D01-4）
 * - 拾うはスタミナを使わない。揺する・掘るは K-12 を使う（V-D01-2・V-D03-2）
 * - 道具・耐久・強化・ミニゲームを置かない（V-D01-7・V-D02-1）。趣味の経験値を生まない（V-D01-6）
 * - 戻る時間は種類（拾う・揺する）だけで決まり、食材で変えない・時間短縮を受けない（V-D06-4・V-D06-6）
 *
 * 数値の試算（`tools/game/v4sim/sim.mjs` の `doPick`・`doShake`）と同じ式: 同時に出ているポイントの数・
 * ポイントごとの戻り（拾う・揺するで別の K-09）・1回の量（K-10）・揺するのスタミナ（K-12）。
 * 突き合わせは `functions/selftest/game_v4_gather_selftest.mjs` の SIM-1。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {addItem4, itemCount4, localOf} from "./bag";
import {recoverMs, slotWait, type PointKind} from "./cooldown";
import {rng, seedOf, spotsOf} from "./daily";
import {K} from "./k.gen";
import {payStamina, staminaCost, staminaNow} from "./stamina";
import {type Life4, type Local4} from "./shape";

/** 採集ポイントの種類（V-D01-2）。並びは画面に返す順 */
export const POINT_KINDS: readonly PointKind[] = ["pick", "shake"];

/** 採る動き（画面の札。揺する・掘るは同じ種類で、絵と札だけが違う） */
export type GatherVerb = "pick" | "shake" | "dig";

/** 採集で出る食材1つ */
export type GatherFood = {food: string; verb: GatherVerb};

/** 種類 → 出る食材の並び */
export type FoodTable = Readonly<Record<PointKind, readonly GatherFood[]>>;

/**
 * **採集で出る基本の食材**（V-D01-4。種類の数は K-10 の `pickKinds`・`shakeKinds`）。
 *
 * 中身の仮の表: いまの素材の一覧（`catalog.ts` の `FOODS4`）から、料理に実際に使う基本の食材を選んだ。
 * 鶏肉・ミルク・お米は木や地面から採れないので、旅歩きと店の役にする。拾うに小麦とはちみつを入れたのは、
 * 最初のレシピ（K-66 の `recipe`。いまは `raisin-walnut-bread`。小麦2・はちみつ1）を、スタミナを使わない
 * 採集の食材だけで作れるようにするため（V-B04-3・物語の仕様 VS-16）。料理を本物に決めるクッキングの段
 * （5段目）で、この表ごと置き換えてよい
 */
export const GATHER_FOODS: FoodTable = {
  pick: [
    {food: "flour", verb: "pick"},
    {food: "tomato", verb: "pick"},
    {food: "paprika", verb: "pick"},
    {food: "spice", verb: "pick"},
    {food: "honey", verb: "pick"},
  ],
  shake: [
    {food: "olive", verb: "shake"},
    {food: "potato", verb: "dig"},
    {food: "carrot", verb: "dig"},
    {food: "onion", verb: "dig"},
    {food: "garlic", verb: "dig"},
  ],
};

/**
 * 場所の数（K-08）。
 * @param {PointKind} kind 種類
 * @return {number} 数
 */
export function spotCount(kind: PointKind): number {
  const g = K["K-08"];
  return kind === "shake" ? g.shakeSpots : g.pickSpots;
}

/**
 * 同時に出ているポイントの数（K-08。デイリーが量の頭を抑える数と同じ式を使う）。
 * @param {PointKind} kind 種類
 * @return {number} 数
 */
export function pointCount(kind: PointKind): number {
  return spotsOf(kind);
}

/**
 * 1回で採れる量（K-10）。
 * @param {PointKind} kind 種類
 * @return {number} 量
 */
export function yieldOf(kind: PointKind): number {
  const k = K["K-10"];
  return kind === "shake" ? k.perShake : k.perPick;
}

const pick = (food: string): GatherFood => ({food, verb: "pick"});
const dig = (food: string): GatherFood => ({food, verb: "dig"});
const OLIVE: GatherFood = {food: "olive", verb: "shake"};

/**
 * **場所ごとの食材**（VU-58。土地の使い方のまとまりごとに食材を決め、場所の番号の余りで決めない）。
 * 並びの番号が場所の番号で、長さは K-08 の `pickSpots`・`shakeSpots`。画面の置き場の表
 * （`site/components/game/v4/island4.ts` の `GATHER_ROWS4`）と同じ並び・同じ食材にする
 * （地区の配置の自己テスト D-3 が突き合わせる）。
 *
 * - 拾う 0〜5・17〜19: 旧市街と境目の家の中庭の菜園（トマト・パプリカ）／6〜7: パプリカの干し棚
 * - 拾う 8〜10: 市場の通りの裏庭（スパイス）／11〜13: 森の縁の巣箱（はちみつ）／14〜16: 新市街の外れの粉ひき小屋（小麦粉）
 * - 揺する 0〜3: 南の海沿いの斜面のオリーブの林／掘る 4〜7: 町の外れの畑／8〜9: 集合住宅の家庭菜園
 */
export const SPOT_FOODS: FoodTable = {
  pick: [
    pick("tomato"), pick("paprika"), pick("tomato"),
    pick("paprika"), pick("tomato"), pick("tomato"),
    pick("paprika"), pick("paprika"),
    pick("spice"), pick("spice"), pick("spice"),
    pick("honey"), pick("honey"), pick("honey"),
    pick("flour"), pick("flour"), pick("flour"),
    pick("tomato"), pick("paprika"), pick("tomato"),
  ],
  shake: [
    OLIVE, OLIVE, OLIVE, OLIVE,
    dig("potato"), dig("carrot"), dig("onion"), dig("garlic"),
    dig("potato"), dig("carrot"),
  ],
};

/**
 * その場所で出る食材（場所ごとの表 `SPOT_FOODS`）。場所の数の外の番号は `layout` が置き直すので来ないが、
 * 来ても表の端に寄せて、表の外の食材を出さない。
 * @param {PointKind} kind 種類
 * @param {number} spot 場所
 * @return {GatherFood} 食材
 */
export function foodAt(kind: PointKind, spot: number): GatherFood {
  const rows = SPOT_FOODS[kind];
  return rows[Math.min(Math.max(Math.trunc(spot) || 0, 0), rows.length - 1)];
}

/**
 * ポイントの番号（`pick-0` など）。
 * @param {PointKind} kind 種類
 * @param {number} i 何番目
 * @return {string} 番号
 */
export function pointId(kind: PointKind, i: number): string {
  return `${kind}-${i}`;
}

/**
 * ポイントの番号を読む。いまの数の外・形の違うものは null。
 * @param {string} id 番号
 * @return {{kind: PointKind, i: number} | null} 種類と何番目
 */
export function parsePoint(id: string): {kind: PointKind; i: number} | null {
  const m = /^(pick|shake)-(\d{1,3})$/.exec(id);
  if (!m) return null;
  const kind = m[1] as PointKind;
  const i = Number(m[2]);
  return i < pointCount(kind) ? {kind, i} : null;
}

/* ------------------------------------------------------- 出る場所 */

/**
 * 本人と島から決まる、場所の始めの並び（一度も採っていないポイント i は i 番目の場所に出る）。
 * @param {string} uid 本人
 * @param {string} island 章の島
 * @param {PointKind} kind 種類
 * @return {number[]} 場所の並び（全部の場所を1度ずつ）
 */
export function homeSpots(
  uid: string,
  island: string,
  kind: PointKind,
): number[] {
  const r = rng(seedOf(`gather:${island}:${uid}:${kind}`));
  const out = Array.from({length: spotCount(kind)}, (_, x) => x);
  for (let x = out.length - 1; x > 0; x--) {
    const j = Math.floor(r() * (x + 1));
    [out[x], out[j]] = [out[j], out[x]];
  }
  return out;
}

/**
 * **いまのポイントごとの場所**（戻るのを待っているポイントは、戻ったあとに出る場所）。
 * 書いてある場所を先に置き、書いていない・場所の数の外・ほかと重なるものは、始めの並びで
 * 空いている場所に置く（K-08 を直したあとの書類でも重ならない）。
 * @param {Local4 | undefined} l 章の島の待ち
 * @param {string} uid 本人
 * @param {string} island 章の島
 * @param {PointKind} kind 種類
 * @return {number[]} ポイント i → 場所
 */
export function layout(
  l: Partial<Local4> | undefined,
  uid: string,
  island: string,
  kind: PointKind,
): number[] {
  const n = pointCount(kind);
  const total = spotCount(kind);
  const home = homeSpots(uid, island, kind);
  const kept = l && l.spots && typeof l.spots === "object" ? l.spots : {};
  const out: number[] = new Array(n).fill(-1);
  const used = new Set<number>();
  for (let i = 0; i < n; i++) {
    const v = kept[pointId(kind, i)];
    if (Number.isInteger(v) && v >= 0 && v < total && !used.has(v)) {
      out[i] = v;
      used.add(v);
    }
  }
  for (let i = 0; i < n; i++) {
    if (out[i] >= 0) continue;
    const at = !used.has(home[i]) ? home[i] :
      home.find((x) => !used.has(x)) as number;
    out[i] = at;
    used.add(at);
  }
  return out;
}

/**
 * ポイント i が戻ったあとに出る場所（V-D01-3）。ほかのポイントの居ない場所から、戻る時刻・本人・
 * ポイントで決まる種で選ぶ。
 * @param {number[]} lay いまの場所（`layout`）
 * @param {number} i ポイント
 * @param {PointKind} kind 種類
 * @param {string} uid 本人
 * @param {string} island 章の島
 * @param {number} backAt 戻る時刻
 * @return {number} 場所
 */
export function nextSpot(
  lay: readonly number[],
  i: number,
  kind: PointKind,
  uid: string,
  island: string,
  backAt: number,
): number {
  const others = new Set(lay.filter((_, j) => j !== i));
  const free: number[] = [];
  for (let x = 0; x < spotCount(kind); x++) if (!others.has(x)) free.push(x);
  const seed = seedOf(`gather:${island}:${uid}:${pointId(kind, i)}:${backAt}`);
  return free[seed % free.length];
}

/* ------------------------------------------------------- 読む・採る */

/**
 * 章の島の待ちを読む（無ければ undefined。書き換えない）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @return {Local4 | undefined} 待ち
 */
function localRead(s: Life4, island: string): Local4 | undefined {
  return s.local && typeof s.local === "object" ? s.local[island] : undefined;
}

/** ポイント1つの様子 */
export type PointState = {
  id: string;
  kind: PointKind;
  spot: number;
  /** 戻るまでの残り（ms。0 なら出ている） */
  wait: number;
};

/**
 * ポイントの全部（出ているものと、戻るのを待っているもの）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {PointState[]} ポイント
 */
export function pointsOf(
  s: Life4,
  island: string,
  uid: string,
  now: number,
): PointState[] {
  const l = localRead(s, island);
  const used = l && l.points && typeof l.points === "object" ? l.points : {};
  const out: PointState[] = [];
  for (const kind of POINT_KINDS) {
    const lay = layout(l, uid, island, kind);
    const ms = recoverMs("point", kind);
    lay.forEach((spot, i) => {
      const id = pointId(kind, i);
      out.push({id, kind, spot, wait: slotWait(used[id], ms, now)});
    });
  }
  return out;
}

/** 採った結果（`got`） */
export type Gathered = {
  point: string;
  kind: PointKind;
  food: string;
  verb: GatherVerb;
  n: number;
  /** 使ったスタミナ（拾うは 0） */
  stamina: number;
};

/**
 * **1つのポイントで採る**（V-D01-1・V-D01-7）。出ていなければ `not-now`、揺する・掘るで
 * スタミナが足りなければ `stamina`（何も変えない）。採れたら、食材を持ち物に入れ、ポイントを
 * 使った時刻と、戻ったあとに出る場所を書く。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id ポイントの番号
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {Gathered | {why: string}} 結果か、断る理由
 */
export function takePoint(
  s: Life4,
  id: string,
  island: string,
  uid: string,
  now: number,
): Gathered | {why: string} {
  const p = parsePoint(id);
  if (!p) return {why: "bad-request"};
  const ms = recoverMs("point", p.kind);
  const l0 = localRead(s, island);
  if (slotWait(l0?.points?.[id], ms, now) > 0) return {why: "not-now"};
  /* 拾うはスタミナを使わない（V-D01-2。K-12 の `pick` は 0 で固定）。揺する・掘るだけが払う */
  const cost = p.kind === "shake" ? staminaCost("shake") : 0;
  if (p.kind === "shake" && !payStamina(s, "shake", now)) {
    return {why: "stamina"};
  }
  const l = localOf(s, island);
  const lay = layout(l, uid, island, p.kind);
  const f = foodAt(p.kind, lay[p.i]);
  const n = yieldOf(p.kind);
  l.points = {...l.points, [id]: now};
  l.spots = {...l.spots,
    [id]: nextSpot(lay, p.i, p.kind, uid, island, now + ms)};
  addItem4(s, island, `m:${f.food}`, n, now);
  return {point: id, kind: p.kind, food: f.food, verb: f.verb, n,
    stamina: cost};
}

/** 画面に返す採集の形 */
export type GatherView = {
  /** 出ているポイント（場所の順） */
  points: {id: string; kind: PointKind; spot: number; food: string;
    verb: GatherVerb; cost: number}[];
  /** 場所の数（画面が島の上に並べる枠） */
  spots: Record<PointKind, number>;
  /** 戻るのを待っている数と、次の1つが戻る時刻 */
  waiting: Record<PointKind, {n: number; nextAt: number | null}>;
  /** いまのスタミナで揺する・掘るができるか（V-D03-5 の見せ方の手がかり） */
  canShake: boolean;
  /** 採集で出る食材の、いま持っている数（食材 → 個数。0 も返す） */
  have: Record<string, number>;
};

/**
 * 画面に返す形（出ていないポイントの場所は返さない。戻ってから出す）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {GatherView} 形
 */
export function gatherView(
  s: Life4,
  island: string,
  uid: string,
  now: number,
): GatherView {
  const all = pointsOf(s, island, uid, now);
  const waiting = {} as GatherView["waiting"];
  const spots = {} as GatherView["spots"];
  for (const kind of POINT_KINDS) {
    const w = all.filter((x) => x.kind === kind && x.wait > 0);
    waiting[kind] = {n: w.length,
      nextAt: w.length ? now + Math.min(...w.map((x) => x.wait)) : null};
    spots[kind] = spotCount(kind);
  }
  const points = all.filter((x) => x.wait === 0)
    .map((x) => {
      const f = foodAt(x.kind, x.spot);
      return {id: x.id, kind: x.kind, spot: x.spot, food: f.food, verb: f.verb,
        cost: x.kind === "shake" ? staminaCost("shake") : 0};
    })
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.spot - b.spot);
  const have: Record<string, number> = {};
  for (const kind of POINT_KINDS) {
    for (const f of GATHER_FOODS[kind]) {
      have[f.food] = itemCount4(s, island, `m:${f.food}`);
    }
  }
  return {points, spots, waiting, have,
    canShake: staminaNow(s, now) >= staminaCost("shake")};
}
