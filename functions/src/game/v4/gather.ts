/**
 * 島のくらし Ver.4 の**基本採集**（`docs/island-game-v4.md` 6章
 * V-D01-1〜V-D01-8・V-D02-1。段3。#1764）。
 *
 * ## 場所とポイント
 *
 * - **場所**: K-08 の `pickSpots`・`shakeSpots` の数。島の上の、採集ポイントが出うる所。
 *   場所ごとに出る食材が決まる
 * - **ポイント**: 場所の数 × `activeShare`（四捨五入。`pointCount`）。同時に出ている
 *   採集ポイントで、1つずつ K-09 のクールダウンを持つ
 *
 * - ポイントは本人だけのもの（書類の `local.{島}.points`）。ほかの人が採っても減らない（V-D01-3）
 * - 採ったポイントは消え、K-09 のあとに戻る（V-D06-2: 1つずつ戻る。`cooldown.ts` の `slotWait`）。
 *   戻る場所は**採ったときに決めて** `local.{島}.spots` に書く: 戻る時刻・本人・ポイントから決まる種で、
 *   **同じ食材の場所の組**（`poolsOf`）のうち、ほかのポイントの居ない場所（自分のいまの場所を含む）から選ぶ。
 *   だから同じ場所に2つ出ず、開き直しても変わらず（V-D01-3）、**ポイントの食材は移っても変わらない**
 *   （前は空いた場所ならどこへでも移り、小麦のポイントが採るたびにトマトやパプリカに化けて、小麦の料理が
 *   材料の出る量で止まった。導入クエストの「料理を40回」の分析 2026-12-16）。一度も採っていないポイントは、
 *   本人と島から決まる、組の中の始めの並びに出る
 * - 出る食材は場所で決まる（場所ごとの表 `SPOT_FOODS`）。1回の量は K-10（V-D01-4）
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
import {K} from "./k.gen";
import {learnCook4} from "./level";
import {payStamina, staminaCost, staminaNow} from "./stamina";
import {rng, seedOf} from "./seed";
import {type Life4, type Local4} from "./shape";
import {type WhyOf4} from "./why4";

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
 * 同時に出ているポイントの数（K-08 の割合。四捨五入）。
 * @param {PointKind} kind 種類
 * @return {number} 数
 */
export function pointCount(kind: PointKind): number {
  return Math.max(1, Math.round(spotCount(kind) * K["K-08"].activeShare));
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
 * **拾う場所の食材の数は、料理の使う量に合わせる**（2026-12-16。導入クエストの「料理を40回」の分析）。
 * レシピの表（`cook.ts` の `RECIPES4`）で拾う食材を使う量は 小麦粉 11・スパイス 10・トマト 6・はちみつ 3・
 * パプリカ 2 で、はじめに作れるパン（小麦粉2・はちみつ1）とパスタ（小麦粉1・トマト2・スパイス1・オリーブ1）は
 * どちらも小麦粉を使う。前は小麦粉とはちみつが 20 か所のうち3か所ずつで島の端（台所から 22〜27 秒）にしかなく、
 * パプリカが5か所あった。小麦粉 6・はちみつ 4・トマト 5・スパイス 3・パプリカ 2 にし、小麦粉の2か所と
 * はちみつの1か所を宿の台所の前の広場（台所から 3〜4 秒）に置いた。
 *
 * - 拾う 0・2・4・17・19: 旧市街と境目の家の中庭の菜園（トマト）／3: 菜園（パプリカ）／18: パプリカの干し棚
 * - 拾う 1: 市場の裏の粉ひき小屋（小麦粉）／5・6: 宿の前の広場の粉ひき小屋（小麦粉）／14〜16: 新市街の外れの粉ひき小屋
 * - 拾う 7: 宿の前の広場の巣箱（はちみつ）／11〜13: 森の縁の養蜂の巣箱（はちみつ）
 * - 拾う 8〜10: 市場の通りの裏庭（スパイス）
 * - 揺する 0〜3: 南の海沿いの斜面のオリーブの林／掘る 4〜7: 町の外れの畑／8〜9: 集合住宅の家庭菜園
 */
export const SPOT_FOODS: FoodTable = {
  pick: [
    pick("tomato"), pick("flour"), pick("tomato"),
    pick("paprika"), pick("tomato"), pick("flour"),
    pick("flour"), pick("honey"),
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

/** 同じ食材の場所の組と、その組に出るポイント */
export type SpotPool = {
  food: string;
  /** 組の場所（場所の番号。表の順） */
  spots: readonly number[];
  /** 組に出るポイント（何番目。続いた番号） */
  points: readonly number[];
};

const POOLS = new Map<PointKind, readonly SpotPool[]>();

/**
 * **同じ食材の場所の組と、組ごとのポイントの数**（V-D01-3。ポイントは組の中でだけ移る）。
 * 組は場所ごとの表（`SPOT_FOODS`）で同じ食材の場所。同時に出ているポイントの数（K-08 の割合。`pointCount`）を、
 * 組の場所の数に比べて配る（最大剰余。どの組にも1つ以上・場所の数より多くしない。余りが同じなら表で先の組）。
 * ポイントの番号は組の順（表で先に出る食材から）に続けて振る。だから食材ごとに同時に出ている割合は K-08 の
 * `activeShare` に近く、ポイントの合計は K-08 のまま（`pointCount`）。
 * @param {PointKind} kind 種類
 * @return {SpotPool[]} 組（表で先に出る食材から）
 */
export function poolsOf(kind: PointKind): readonly SpotPool[] {
  const hit = POOLS.get(kind);
  if (hit) return hit;
  const total = spotCount(kind);
  const n = pointCount(kind);
  const foods: string[] = [];
  const at = new Map<string, number[]>();
  for (let x = 0; x < total; x++) {
    const f = foodAt(kind, x).food;
    if (!at.has(f)) {
      at.set(f, []);
      foods.push(f);
    }
    (at.get(f) as number[]).push(x);
  }
  const size = foods.map((f) => (at.get(f) as number[]).length);
  const quota = size.map((m) => (m * n) / total);
  const got = quota.map((q, j) =>
    Math.min(size[j], Math.max(1, Math.floor(q))));
  const rest = (j: number) => quota[j] - got[j];
  let sum = got.reduce((a, b) => a + b, 0);
  while (sum < n) {
    let best = -1;
    for (let j = 0; j < foods.length; j++) {
      if (got[j] < size[j] && (best < 0 || rest(j) > rest(best))) best = j;
    }
    if (best < 0) break;
    got[best] += 1;
    sum += 1;
  }
  while (sum > n) {
    let best = -1;
    for (let j = foods.length - 1; j >= 0; j--) {
      if (got[j] > 1 && (best < 0 || rest(j) < rest(best))) best = j;
    }
    if (best < 0) break;
    got[best] -= 1;
    sum -= 1;
  }
  let next = 0;
  const out = foods.map((food, j) => {
    const points = Array.from({length: got[j]}, (_, k) => next + k);
    next += got[j];
    return {food, spots: at.get(food) as number[], points};
  });
  POOLS.set(kind, out);
  return out;
}

/**
 * その食材が同時に出ているポイントの数（採集の依頼の量の上限。V-G02-5。島に無ければ 0）。
 * @param {PointKind} kind 種類
 * @param {string} food 食材
 * @return {number} 数
 */
export function outOf4(kind: PointKind, food: string): number {
  return poolsOf(kind).find((p) => p.food === food)?.points.length ?? 0;
}

/**
 * ポイント i の組（ポイントの数の外は、最後の組）。
 * @param {PointKind} kind 種類
 * @param {number} i 何番目
 * @return {SpotPool} 組
 */
export function poolOf(kind: PointKind, i: number): SpotPool {
  const pools = poolsOf(kind);
  return pools.find((p) => p.points.includes(i)) ?? pools[pools.length - 1];
}

/**
 * 組の場所の、本人と島から決まる並び（組の食材ごとに別の種）。
 * @param {SpotPool} pool 組
 * @param {string} uid 本人
 * @param {string} island 章の島
 * @param {PointKind} kind 種類
 * @return {number[]} 組の場所の並び
 */
function poolOrder(
  pool: SpotPool,
  uid: string,
  island: string,
  kind: PointKind,
): number[] {
  const r = rng(seedOf(`gather:${island}:${uid}:${kind}:${pool.food}`));
  const out = [...pool.spots];
  for (let x = out.length - 1; x > 0; x--) {
    const j = Math.floor(r() * (x + 1));
    [out[x], out[j]] = [out[j], out[x]];
  }
  return out;
}

/**
 * 本人と島から決まる、ポイントの始めの場所（一度も採っていないポイント i は i 番目の値の場所に出る）。
 * ポイントは自分の組（同じ食材の場所）の中の、組の並びの順の場所に出る。
 * @param {string} uid 本人
 * @param {string} island 章の島
 * @param {PointKind} kind 種類
 * @return {number[]} ポイント i → 場所（長さはポイントの数）
 */
export function homeSpots(
  uid: string,
  island: string,
  kind: PointKind,
): number[] {
  const out: number[] = new Array(pointCount(kind)).fill(-1);
  for (const pool of poolsOf(kind)) {
    const order = poolOrder(pool, uid, island, kind);
    pool.points.forEach((i, k) => {
      out[i] = order[k];
    });
  }
  return out;
}

/**
 * **いまのポイントごとの場所**（戻るのを待っているポイントは、戻ったあとに出る場所）。
 * 書いてある場所が自分の組（同じ食材の場所）の中なら先に置き、書いていない・場所の数の外・組の外・ほかと
 * 重なるものは、組の並びで空いている場所に置く（K-08 や場所ごとの表を直す前の書類でも、重ならず、
 * ポイントの食材が変わらない）。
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
  const home = homeSpots(uid, island, kind);
  const kept = l && l.spots && typeof l.spots === "object" ? l.spots : {};
  const out: number[] = new Array(n).fill(-1);
  const used = new Set<number>();
  for (let i = 0; i < n; i++) {
    const v = kept[pointId(kind, i)];
    if (Number.isInteger(v) && poolOf(kind, i).spots.includes(v) &&
      !used.has(v)) {
      out[i] = v;
      used.add(v);
    }
  }
  for (let i = 0; i < n; i++) {
    if (out[i] >= 0) continue;
    const pool = poolOf(kind, i);
    const at = !used.has(home[i]) ? home[i] :
      poolOrder(pool, uid, island, kind).find((x) => !used.has(x)) as number;
    out[i] = at;
    used.add(at);
  }
  return out;
}

/**
 * ポイント i が戻ったあとに出る場所（V-D01-3）。同じ食材の場所の組のうち、ほかのポイントの居ない場所から、
 * 戻る時刻・本人・ポイントで決まる種で選ぶ。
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
  const free = poolOf(kind, i).spots.filter((x) => !others.has(x));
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
 * **料理を覚えているあいだ（`learnCook4`）は、拾う食材ごとに1つは必ず出ている**（いちばん早く戻るものを、待たずに出す）。
 * 小麦粉が島から無くなると、案内が別の食材を拾わせるか、9分待つかになり、導入の「料理を10回」が進まなかった（V-D01-3）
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
    if (kind !== "pick" || learnCook4(s) === null) continue;
    for (const pool of poolsOf(kind)) {
      const own = out.filter((x) => x.kind === kind &&
        pool.points.includes(parsePoint(x.id)?.i ?? -1));
      const first = own.reduce((a, b) => (b.wait < a.wait ? b : a));
      first.wait = 0;
    }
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
): Gathered | {why: WhyOf4<"gather">} {
  const p = parsePoint(id);
  if (!p) return {why: "bad-request"};
  const ms = recoverMs("point", p.kind);
  if (pointsOf(s, island, uid, now).find((x) => x.id === id)?.wait !== 0) {
    return {why: "not-now"};
  }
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
