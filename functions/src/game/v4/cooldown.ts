/**
 * 島のくらし Ver.4 の**クールダウン4系統と、時間で戻る値**の共通の部品
 * （`docs/island-game-v4.md` 8章 V-D06-1〜V-D06-4・V-G05-1・V-G06-1）。
 *
 * | 系統 | 1つの単位 | 書類の欄（表1-3） | 戻る時間 |
 * | --- | --- | --- | --- |
 * | 採集ポイント | ポイントごと | `local.{島}.points`（ポイント → 使った時刻） | K-09 |
 * | 店の空席 | 席ごと | `local.{島}.seats`（飲食店街 → 使った時刻の並び） | K-15 |
 * | 撮影の機会 | 機会ごと | `local.{島}.shots`（機会 → 使った時刻） | K-16 |
 * | ペット | 元気は量・世話は種類ごと（ご飯を除く） | `petState.{ペット}.energy/energyAt`・`care` |
 * | | | | K-17・K-18 |
 *
 * - **どれも「使った1つが、それぞれの時間のあとに1つずつ戻る」形**（V-D06-2）。全部が一斉に
 *   戻る形・決まった時刻に戻る形を置かない
 * - 持つのは使った時刻（量は、ある時点の値とその時刻）だけで、**読むときに計算する**（V-D06-3）。
 *   ログアウト中も戻る。戻りきったものはそのまま待ち、減らない
 * - 一般の対象と希少な対象で、戻る時間を変えない（V-D06-4）。だから戻る時間は系統（と、
 *   採集ポイントの種類・世話の種類）だけで決まり、対象を受け取らない
 * - **時間短縮（ジュエル・広告）は受け取らない**（V-D06-6）。ここの関数には進める量の引数が無い
 *
 * スタミナ（K-11・K-13・K-74）は4系統の外だが、同じ「ある時点の値とその時刻」の形なので、
 * 量の部品（`meterRead` ほか）を共に使う。
 *
 * **ペットのご飯は、ここで区切らない**（V-C08-4。表8-1 T-09）。ご飯は間隔でなく満腹度（K-72）で
 * 区切るので、世話の間隔（K-18）に `feed` は無い（2026-12-13 に K から外した。
 * `recoverMs("care", "feed")` は投げる）。
 * 満腹度は時間で減る唯一の値（V-G06-1 の例外。V-C08-5）で、戻る向きの4系統とは別に `pet.ts` が持つ。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {K} from "./k.gen";

const MIN = 60_000;

/** クールダウンの系統（V-D06-1） */
export type System4 = "point" | "seat" | "shot" | "care";

/** 採集ポイントの種類（K-09） */
export type PointKind = "pick" | "shake";

/** 世話の種類のうち、間隔で区切るもの（K-18。ご飯は満腹度で区切るので K-18 に無い。V-C08-4） */
export type CareKind = keyof typeof K["K-18"];

/**
 * 系統ごとの、1つが戻るまでの時間（ms）。
 * @param {System4} system 系統
 * @param {string} sub 採集ポイントの種類（`point`）・世話の種類（`care`。ご飯は無い）
 * @return {number} 戻るまでの時間（ms）
 */
export function recoverMs(system: System4, sub?: string): number {
  if (system === "point") {
    const k = K["K-09"];
    return (sub === "shake" ? k.shakeMin : k.pickMin) * MIN;
  }
  if (system === "seat") return K["K-15"].recoverMin * MIN;
  if (system === "shot") return K["K-16"].recoverMin * MIN;
  const care = K["K-18"] as Readonly<Record<string, number>>;
  /* ご飯は満腹度で区切る（V-C08-4）ので K-18 に無く、ここで投げる */
  const m = sub ? care[sub] : undefined;
  if (typeof m !== "number") throw new Error(`間隔の無い世話: ${String(sub)}`);
  return m * MIN;
}

/**
 * 系統ごとの数（空席は飲食店街ごとの席の数、撮影の機会は機会の数。ほかは 1）。
 * @param {System4} system 系統
 * @return {number} 数
 */
export function sizeOf(system: System4): number {
  if (system === "seat") return K["K-15"].seatsPerStreet;
  if (system === "shot") return K["K-16"].count;
  return 1;
}

/**
 * いまより後の、いちばん早い時刻（部品の `next` が使う）。
 * @param {Array<number | null>} times 時刻（待っていなければ null）
 * @param {number} now いま
 * @return {number | null} 時刻（無ければ null）
 */
export function soonest4(
  times: readonly (number | null | undefined)[],
  now: number,
): number | null {
  let out: number | null = null;
  for (const t of times) {
    if (typeof t !== "number" || !Number.isFinite(t) || t <= now) continue;
    if (out === null || t < out) out = t;
  }
  return out;
}

/* ------------------------------------------------------- 1つずつの単位 */

/**
 * 1つの単位（ポイント・機会・世話の種類）が戻るまでの残り（ms。0 なら使える）。
 * @param {unknown} usedAt 使った時刻（無ければ使える）
 * @param {number} ms 戻るまでの時間
 * @param {number} now いま
 * @return {number} 残り（ms）
 */
export function slotWait(usedAt: unknown, ms: number, now: number): number {
  if (typeof usedAt !== "number" || !Number.isFinite(usedAt)) return 0;
  return Math.max(0, usedAt + ms - now);
}

/**
 * 1つの単位を使う。使えなければ何も変えずに false。
 * @param {Record<string, number>} map 単位 → 使った時刻（書き換える）
 * @param {string} key 単位
 * @param {number} ms 戻るまでの時間
 * @param {number} now いま
 * @return {boolean} 使えたか
 */
export function takeSlot(
  map: Record<string, number>,
  key: string,
  ms: number,
  now: number,
): boolean {
  if (slotWait(map[key], ms, now) > 0) return false;
  map[key] = now;
  return true;
}

/* ------------------------------------------------------- 決まった数の束 */

/** 束の様子 */
export type PoolState = {
  /** いま使える数 */
  free: number;
  /** 次の1つが戻る時刻（全部使えるなら null） */
  nextAt: number | null;
  /** 全部が戻る時刻（全部使えるなら null）。画面の目安。急かす知らせに使わない */
  fullAt: number | null;
};

/**
 * 使った時刻の並びのうち、まだ戻っていないもの（古い順）。
 * @param {unknown[]} times 使った時刻
 * @param {number} ms 戻るまでの時間
 * @param {number} now いま
 * @return {number[]} 戻っていない時刻
 */
function live(times: readonly unknown[], ms: number, now: number): number[] {
  return times
    .filter((t): t is number => typeof t === "number" && Number.isFinite(t))
    .filter((t) => t + ms > now)
    .sort((a, b) => a - b);
}

/**
 * 束（飲食店街の空席）の様子。**1つずつ、それぞれの時間のあとに戻る。**
 * @param {unknown[]} times 使った時刻の並び
 * @param {number} size 束の数
 * @param {number} ms 戻るまでの時間
 * @param {number} now いま
 * @return {PoolState} 様子
 */
export function listState(
  times: readonly unknown[],
  size: number,
  ms: number,
  now: number,
): PoolState {
  const busy = live(times, ms, now).slice(-size);
  return {
    free: Math.max(0, size - busy.length),
    nextAt: busy.length ? busy[0] + ms : null,
    fullAt: busy.length ? busy[busy.length - 1] + ms : null,
  };
}

/**
 * 束から1つ使う。使えなければ null（何も変えない）。戻った分は並びから外す。
 * @param {unknown[]} times 使った時刻の並び
 * @param {number} size 束の数
 * @param {number} ms 戻るまでの時間
 * @param {number} now いま
 * @return {number[] | null} 新しい並び
 */
export function takeFromList(
  times: readonly unknown[],
  size: number,
  ms: number,
  now: number,
): number[] | null {
  const busy = live(times, ms, now).slice(-size);
  if (busy.length >= size) return null;
  return [...busy, now];
}

/**
 * 番号つきの束（撮影の機会。`0`〜`size-1` → 使った時刻）の様子。
 * @param {Record<string, unknown>} map 機会 → 使った時刻
 * @param {number} size 機会の数
 * @param {number} ms 戻るまでの時間
 * @param {number} now いま
 * @return {PoolState} 様子
 */
export function mapState(
  map: Record<string, unknown>,
  size: number,
  ms: number,
  now: number,
): PoolState {
  const times: unknown[] = [];
  for (let i = 0; i < size; i++) times.push(map[String(i)]);
  return listState(times, size, ms, now);
}

/**
 * 番号つきの束から1つ使う（使える中で番号のいちばん小さいもの）。使えなければ null。
 * @param {Record<string, number>} map 機会 → 使った時刻（書き換える）
 * @param {number} size 機会の数
 * @param {number} ms 戻るまでの時間
 * @param {number} now いま
 * @return {string | null} 使った機会
 */
export function takeFromMap(
  map: Record<string, number>,
  size: number,
  ms: number,
  now: number,
): string | null {
  for (let i = 0; i < size; i++) {
    const key = String(i);
    if (takeSlot(map, key, ms, now)) return key;
  }
  return null;
}

/* ------------------------------------------------------- 時間で戻る量 */

/** ある時点の量と、その時刻（スタミナ `stamina`・ペットの元気 `energy/energyAt`） */
export type Meter = {v: number; at: number};

/** 量の決まり（上限と、1つ戻るまでの時間） */
export type MeterRule = {max: number; stepMs: number};

/**
 * スタミナの上限（V-D03-1）: 島民レベル1で K-11、レベルが1つ上がるごとに K-74 の `perLevel` ずつ
 * 増え、増える分は `maxBonus` で止まる（数値の試算 `sim.mjs` の `staminaCap` と同じ式）。
 * @param {number} level 島民レベル（1 から）
 * @return {number} 上限
 */
export function staminaMax(level: number): number {
  const g = K["K-74"];
  const lv = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return K["K-11"] + Math.min(g.maxBonus, g.perLevel * (lv - 1));
}

/**
 * スタミナの決まり（上限は島民レベルで決まる K-11 ＋ K-74。戻る速さは K-13）。
 * @param {number} level 島民レベル（1 から。省けば 1）
 * @return {MeterRule} 決まり
 */
export function staminaRule(level = 1): MeterRule {
  return {max: staminaMax(level), stepMs: K["K-13"].secPerPoint * 1000};
}

/**
 * ペットの元気の決まり（K-17）。
 * @return {MeterRule} 決まり
 */
export function energyRule(): MeterRule {
  return {max: K["K-17"].max, stepMs: K["K-17"].secPerPoint * 1000};
}

/**
 * いまの量に読み直す（戻った分を足し、端数の時間は `at` に残す）。上限で止まり、
 * 止まったあとは減らない（V-D06-3）。
 * @param {unknown} m 書類の欄
 * @param {MeterRule} rule 決まり
 * @param {number} now いま
 * @return {Meter} いまの量（上限なら `at` は now）
 */
export function meterRead(m: unknown, rule: MeterRule, now: number): Meter {
  const o = (m ?? {}) as Partial<Meter>;
  const v0 = typeof o.v === "number" && Number.isFinite(o.v) ? o.v : rule.max;
  const at0 = typeof o.at === "number" && Number.isFinite(o.at) ? o.at : now;
  if (v0 >= rule.max) return {v: rule.max, at: now};
  const got = Math.max(0, Math.floor((now - at0) / rule.stepMs));
  const v = Math.min(rule.max, v0 + got);
  return v >= rule.max ? {v, at: now} : {v, at: at0 + got * rule.stepMs};
}

/**
 * 量を使う。足りなければ null（何も変えない）。
 * @param {unknown} m 書類の欄
 * @param {number} cost 使う量
 * @param {MeterRule} rule 決まり
 * @param {number} now いま
 * @return {Meter | null} 使ったあとの量
 */
export function meterUse(
  m: unknown,
  cost: number,
  rule: MeterRule,
  now: number,
): Meter | null {
  const r = meterRead(m, rule, now);
  if (r.v < cost) return null;
  return {v: r.v - cost, at: r.at};
}

/**
 * 量を足す（料理を食べる。上限で止める）。端数（星の倍率で 19.8 など）は、量に
 * 入れずに、次の1つまでの時間を進めて持つ（`v` はいつも整数。続けて読んだ値は
 * 「`v` ＋ 経った時間 ÷ 刻み」の連続な値の切り捨てと同じになり、数値の試算の
 * `stamina()` と一致する）。
 * @param {unknown} m 書類の欄
 * @param {number} n 足す量
 * @param {MeterRule} rule 決まり
 * @param {number} now いま
 * @return {Meter} 足したあとの量
 */
export function meterAdd(
  m: unknown,
  n: number,
  rule: MeterRule,
  now: number,
): Meter {
  const r = meterRead(m, rule, now);
  const add = Math.max(0, n);
  const whole = Math.floor(add);
  let v = r.v + whole;
  let at = r.at - Math.round((add - whole) * rule.stepMs);
  if (now - at >= rule.stepMs) {
    v += 1;
    at += rule.stepMs;
  }
  v = Math.min(rule.max, v);
  return v >= rule.max ? {v, at: now} : {v, at};
}

/**
 * 次の1つが戻る時刻（上限なら null）。
 * @param {unknown} m 書類の欄
 * @param {MeterRule} rule 決まり
 * @param {number} now いま
 * @return {number | null} 時刻
 */
export function meterNextAt(
  m: unknown,
  rule: MeterRule,
  now: number,
): number | null {
  const r = meterRead(m, rule, now);
  return r.v >= rule.max ? null : r.at + rule.stepMs;
}
