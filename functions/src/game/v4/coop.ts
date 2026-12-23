/**
 * 島のくらし Ver.4 の**共同クエストと島の発展**（`docs/island-game-v4.md` 20章 V-F01-1〜V-F01-3・
 * V-F02-1〜V-F02-5、K-43・K-59・K-60・K-70。段13。#1774）。
 *
 * - **数えは遊びの結果から取る**（V-F01-2）。受け口（`engine.ts` の `act4`）が、通った操作の行動
 *   （`did.ts` の `Did4`）を `tallyOf4` に通し、口（`serve.ts`）が同じ取引で数え札に足す。各段の操作の中身は
 *   変えない。届ける（納品する）操作は置かない。試しだけの操作・断った操作・同じ番号の2度目は数えない
 * - 島の書類（`gameIsland/{島}`。切り替えの前の試しは `gameTrial/island/gameIsland/{島}`）の
 *   `counts`・`open`・`base`・`people` を、数え札のまとめ（`step4`）が進める。施設の計画は種類（旅枠・
 *   コンロ・同時処理枠）ごとに1つずつ順に始まり（いまの G-120）、条件の量は K-60 の基準 × 人数^K-59
 *   （`catalog.ts` の `goal4`）。人数は、その計画が始まったときの直近 `QUEST.activeDays` 日に遊んだ人数
 *   （いまの G-34）。**あとで人が減ったら、残りだけをいまの人数の分まで軽くする**（`ease4`）。増えても重くしない
 * - 開いた施設と名所は閉じない（V-F02-3。`open` に一度書いた時刻は動かさない）。開いたものは島の全員が
 *   自分の分として使う（V-F02-2。島の様子 `World4` の数として読むだけで、人ごとの枠を島に持たない）
 * - 施設の、届いた量を超えた分は、同じ種類の次の計画に持ち越す（試算の `coopDays` と同じ、はじめから
 *   数えた累計で開く形。移行の文書 表8-7）
 * - **名所は4軒（K-85）を同時に進める**（V-F01-4。決定の記録 0126）。遊び1回は、建設中の全部の軒に
 *   `gain4` の点で入り、その軒に効く遊び（`PLOTS` の `likes`）は多く入る。点は `works`、どこまで
 *   入れたかは `seen` に持つ。数え札は遊びを足すだけで、まとめ（`stepPlots4`）が差を1度だけ入れる
 * - 名所は、旅で実際に見た建物（`PLOTS`。見た配信つき）だけを、見た日の順（`plotOrder`）に置く
 *   （V-F01-3・いまの G-35）。建っただけでは誰の図鑑にも載らない（V-F01-1。撮れたときに名所写真家が載せる）
 * - ペットの施設は開かない（V-C09-6・U-05 A。K-60 の計画にペットの行が無い）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

import {QUEST, plotOrder, type Plot} from "../rules.gen";
import {
  carryOf,
  gain4,
  goal4,
  kindsOf,
  landmark4,
  likes4,
  likesOf4,
  progress4,
  projects4,
  weight4,
  type Project4,
} from "./catalog";
import {islandPlots4} from "./chapter";
import {deedFrom4, deedKey4, type Deed4, type DeedKind4} from "./did";
import {K} from "./k.gen";
import {COUNTS4, isObj, type Count4, type Hobby4} from "./shape";

/* ======================================================= 数え */

/**
 * 1つの操作で足す数え（数え札の `counts` と `plays`）。`plays` の鍵は種類と対象
 * （`did.ts` の `deedKey4`）。島の `counts` に無いペットの世話は `plays` だけに入る
 */
export type Tally4 = {
  counts: Partial<Record<Count4, number>>;
  plays: Record<string, number>;
};

/**
 * 通った操作の行動から、足す数えを出す（数えるところはここの1か所）。足すものが無ければ null。何を数えるかは
 * `did.ts` の表（成功した調理・受け取った旅・終えた外食・写真を得た撮影・採集・受け取ったショート1本ずつ。V-F01-2・表1-6）。
 * @param {Deed4[]} deeds 数える行動
 * @return {Tally4 | null} 足す数え
 */
export function tallyOf4(deeds: readonly Deed4[]): Tally4 | null {
  if (!deeds.length) return null;
  const counts: Partial<Record<Count4, number>> = {};
  const plays: Record<string, number> = {};
  for (const d of deeds) {
    if (d.kind !== "pet") counts[d.kind] = (counts[d.kind] ?? 0) + 1;
    /* 対象の無い数えは、`counts` との差で分かる（`sumShards4` の `plays`） */
    if (d.on === null) continue;
    const key = deedKey4(d);
    plays[key] = (plays[key] ?? 0) + 1;
  }
  return {counts, plays};
}

/**
 * 数え札に足したあとの中身（読んだ中身の欄は残す。移行の `pre` など）。
 * @param {Record<string, unknown> | null} had 読んだ数え札（無ければ null）
 * @param {Tally4} t 足す数え
 * @param {string} uid 遊んだ人（人数を数えるだけ。画面に返さない）
 * @param {number} now いま
 * @return {Record<string, unknown>} 書く中身
 */
export function addShard4(
  had: Record<string, unknown> | null,
  t: Tally4,
  uid: string,
  now: number,
): Record<string, unknown> {
  const h = had ?? {};
  const counts = numMap(h.counts);
  for (const c of COUNTS4) counts[c] = (counts[c] ?? 0) + (t.counts[c] ?? 0);
  const plays = numMap(h.plays);
  for (const [k, n] of Object.entries(t.plays)) plays[k] = (plays[k] ?? 0) + n;
  const active = numMap(h.active);
  active[uid] = Math.max(active[uid] ?? 0, now);
  return {...h, counts, plays, active, v: 4};
}

/**
 * 数の表として読む（数でない値は捨てる）。
 * @param {unknown} v 値
 * @return {Record<string, number>} 表
 */
function numMap(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const [k, n] of Object.entries(v)) {
    if (typeof n === "number" && Number.isFinite(n)) out[k] = n;
  }
  return out;
}

/* ======================================================= 島の書類 */

/**
 * 建設中の名所1軒の点と、建つ量（どちらも整数。`need` は置いたときに決め、人が減ったときだけ
 * `ease4` で軽くする）
 */
export type Work4 = {n: number; need: number};

/** 島の書類のうち、共同クエストが読み書きするもの（表1-6） */
export type Book4 = {
  counts: Record<Count4, number>;
  open: Record<string, number>;
  base: Record<string, Record<string, number>>;
  /** 量のもとの人数（施設は、軽くした量を K-60 の基準で割った端数も持つ） */
  people: Record<string, number>;
  /** 量を最後に決めた・軽くしたときの人数（無ければ `people`。`ease4`） */
  crowd: Record<string, number>;
  first: number | null;
  /** 建設中の名所 */
  works: Record<string, Work4>;
  /**
   * どこまで名所に入れたか（`plays` の鍵 → 回数。対象の無い数えは種類だけの鍵）。前の形の
   * 書類（まだ1度もまとめていない）は null
   */
  seen: Record<string, number> | null;
};

/**
 * 表の値を1つずつ読む（読めないものは捨てる）。
 * @param {unknown} v 値
 * @param {Function} read 1つの読み方（読めなければ null）
 * @return {Record<string, T>} 表
 */
function mapOf<T>(
  v: unknown,
  read: (x: unknown) => T | null,
): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObj(v)) return out;
  for (const [k, x] of Object.entries(v)) {
    const r = read(x);
    if (r !== null) out[k] = r;
  }
  return out;
}

/**
 * 有限の数なら数、ほかは null。
 * @param {unknown} v 値
 * @return {number | null} 数
 */
function numOf(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * **島の書類の欄の表。** 読む・書く・変わったかを見る・空の形は、どれもここだけを見る。欄を
 * 足すときは、ここに1行足す（`Book4` に足してここを忘れると型で落ちる）。前は4か所に欄の名前を
 * 書いていて、1か所で落とすと、まとめのたびにその欄が消えた。
 */
const FIELDS4: {readonly [K in keyof Book4]: (v: unknown) => Book4[K]} = {
  counts: (v) => {
    const c = numMap(v);
    const out = {} as Record<Count4, number>;
    for (const k of COUNTS4) out[k] = c[k] ?? 0;
    return out;
  },
  open: numMap,
  base: (v) => mapOf(v, (x) => isObj(x) ? numMap(x) : null),
  people: numMap,
  crowd: numMap,
  first: numOf,
  works: (v) => mapOf(v, (x) => {
    const n = isObj(x) ? numOf(x.n) : null;
    const need = isObj(x) ? numOf(x.need) : null;
    return n !== null && need !== null && need > 0 ? {n, need} : null;
  }),
  seen: (v) => isObj(v) ? numMap(v) : null,
};
const FIELD_KEYS4 = Object.keys(FIELDS4) as readonly (keyof Book4)[];

/**
 * 島の書類を読む（形の違う欄は空として読む）。
 * @param {unknown} raw 島の書類の中身
 * @return {Book4} 島の書類
 */
export function bookOf4(raw: unknown): Book4 {
  const v = isObj(raw) ? raw : {};
  return Object.fromEntries(FIELD_KEYS4.map((k) => [k, FIELDS4[k](v[k])])) as
    unknown as Book4;
}

/**
 * 島の書類に書く欄（`null` の `seen` は書かない）。ほかの欄は、読んだ中身のまま残す（移行の
 * `pre` や、前の版だけが書いていた料理ごとの記録 `cooks`）。
 * @param {Book4} b 島の書類
 * @return {Record<string, unknown>} 書く欄
 */
export function bookData4(b: Book4): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of FIELD_KEYS4) {
    if (k === "seen" && b.seen === null) continue;
    out[k] = b[k];
  }
  return out;
}

/** 数え札を足し合わせたもの */
export type Sum4 = {
  counts: Record<Count4, number>;
  /**
   * 遊びの回数（種類と対象の鍵 → 回数）。対象の無い数え（`counts` の合計 − `plays` の合計。
   * 前の版が数えた分・街を持たない古い旅）は、種類だけの鍵（`cook`）で持つ
   */
  plays: Record<string, number>;
  /** 直近 `QUEST.activeDays` 日に遊んだ人数 */
  active: number;
};

/**
 * 数え札を足し合わせる。人数は、直近 `QUEST.activeDays` 日に遊んだ人（いまの G-34）。
 * @param {unknown[]} shards 数え札の中身
 * @param {number} now いま
 * @return {Sum4} 足し合わせたもの
 */
export function sumShards4(shards: readonly unknown[], now: number): Sum4 {
  const counts = {} as Record<Count4, number>;
  for (const k of COUNTS4) counts[k] = 0;
  const plays: Record<string, number> = {};
  const seen = new Map<string, number>();
  for (const raw of shards) {
    const s = isObj(raw) ? raw : {};
    const c = numMap(s.counts);
    for (const k of COUNTS4) counts[k] += c[k] ?? 0;
    for (const [k, n] of Object.entries(numMap(s.plays))) {
      plays[k] = (plays[k] ?? 0) + n;
    }
    for (const [uid, t] of Object.entries(numMap(s.active))) {
      if (t > (seen.get(uid) ?? -Infinity)) seen.set(uid, t);
    }
  }
  const from = now - QUEST.activeDays * 86_400_000;
  let active = 0;
  for (const t of seen.values()) if (t > from) active += 1;
  const named = kindSums4(plays);
  for (const k of COUNTS4) plays[k] = Math.max(0, counts[k] - named[k]);
  return {counts, plays, active};
}

/**
 * 遊びの回数を、種類ごとに足し合わせる。
 * @param {Record<string, number>} plays 鍵 → 回数
 * @return {Record<DeedKind4, number>} 種類 → 回数
 */
function kindSums4(
  plays: Readonly<Record<string, number>>,
): Record<DeedKind4, number> {
  const out = {pet: 0} as Record<DeedKind4, number>;
  for (const k of COUNTS4) out[k] = 0;
  for (const [key, n] of Object.entries(plays)) {
    const d = deedFrom4(key);
    if (d) out[d.kind] += n;
  }
  return out;
}

/* ======================================================= 進める */

/** 数え札をまとめる間（いまの G-93。島の様子は、口ごとにこの長さまで古い） */
export const ROLL_MS4 = 60_000;

/** 施設の種類（名所のほか。表の順に進める） */
export const FACILITY_KINDS4 = ["tripSlot", "stove", "editSlot"] as const;

/**
 * その種類の、次に開く計画（段の小さい順。全部開いていれば null）。
 * @param {string} kind 種類
 * @param {Record<string, number>} open 開いたもの
 * @return {Project4 | null} 計画
 */
export function nextOf4(
  kind: string,
  open: Readonly<Record<string, number>>,
): Project4 | null {
  return projects4().filter((p) => p.kind === kind && open[p.id] === undefined)
    .sort((x, y) => x.tier - y.tier)[0] ?? null;
}

/**
 * **人が減った島の、残りの量**（V-F01-4）。量は始めたときの人数で決まるので、そのままだと、人が減った島は
 * 前の人数の量を少ない人で背負い、何十日も止まる。残りだけを人数の比で軽くする。入った分（`n`）には
 * 触らないので、進みの割合は下がらない。人が増えても重くしない。
 * @param {Work4} w いまの点と量
 * @param {number} was その量を決めたときの人数
 * @param {number} who いまの人数
 * @return {number} 建つ・開く量
 */
export function ease4(w: Work4, was: number, who: number): number {
  if (!(was > who) || w.n >= w.need) return w.need;
  return up4(w.n + (w.need - w.n) * who / was);
}

/** 名所の点の1（遊び1回の点 K-85。採集とペットの世話は割り切れるように、これより小さい） */
const POINT = K["K-85"].unit.cook;

/**
 * 前の形で建設中だった名所を、点と量に写す（割合はそのまま。切り上げなので減らない）。前の形は、
 * 始まったときの数え（`base`）からの重みつきの差を、K-60 の量と比べていた。
 *
 * **残す理由と消す条件**（V-F01-6）: 本番で建設中の1軒の量を変えない。前の版へ戻しても進みが
 * 残る。引き継いだ1軒が建ち、前の版へ戻さないと決めたら、`mirror4` と K-60 の名所の行と
 * いっしょに外す。
 * @param {Project4} p 名所の計画（K-60 の行）
 * @param {Book4} b 島の書類
 * @return {Work4} 点と量
 */
function adopt4(
  p: Project4,
  b: Pick<Book4, "counts" | "base" | "people">,
): Work4 {
  return {n: Math.max(0, up4(POINT *
    progress4(p, b.counts, b.base[p.id] ?? {}))),
  need: POINT * goal4(p, b.people[p.id] ?? 1)};
}

/**
 * 切り上げ（重み 0.2 の足し算の端数で1つ増えないようにする）。
 * @param {number} x 値
 * @return {number} 整数
 */
function up4(x: number): number {
  return Math.ceil(x - 1e-6);
}

/** 建設中の名所1軒（並びの順の番号つき） */
export type Building4 = Work4 & {plot: Plot; at: number};

/**
 * **建設中の名所**（並びの順）。前の形の書類で、まだまとめていないものは、写したあとの値で返す
 * （書類を配り直す前でも、板の帯が消えない）。
 * @param {Book4} b 島の書類
 * @param {string | undefined} island 章の島（無ければ、絵のある予定地の全部）
 * @return {Building4[]} 建設中の名所
 */
export function buildingOf4(b: Book4, island?: string): Building4[] {
  const out: Building4[] = [];
  plotsOf(island).forEach((plot, at) => {
    if (b.open[plot.id] !== undefined) return;
    const p = b.works[plot.id] || !b.base[plot.id] ? null : landmark4(plot.id);
    const w = b.works[plot.id] ?? (p ? adopt4(p, b) : null);
    if (w) out.push({...w, plot, at});
  });
  return out;
}

/**
 * 名所の予定地の並び（章の島を渡せばその島で見たものだけ。無ければ絵のある予定地の全部）。
 * @param {string | undefined} island 章の島
 * @return {Plot[]} 予定地（見た日の順）
 */
function plotsOf(island: string | undefined): Plot[] {
  return island === undefined ? plotOrder() : islandPlots4(island);
}

/**
 * **数え札のまとめで、共同クエストを進める**（純粋な関数。`now` が開いた時刻と始まった時刻になる）。
 *
 * 1. 島で最初の数えが入ったまとめを `first` にする。それまでは何も始めない（G-35 と同じ）
 * 2. 種類ごとに次の1つを始める（`base` にそのときの数え・`people` にそのときの人数。あとで動かすのは、
 *    人が減って残りを軽くするとき〈`ease4`〉だけ）。島が始まったまとめで始める計画は、0 から数える（島の数えは、はじめから全部が島の遊び）
 * 3. 届いたら `open` に時刻を書き、超えた分を次の計画に持ち越す（1回のまとめで何段でも開く）
 * 4. 名所は `stepPlots4`（4軒を同時に進める）。`island` を渡せば、その章の島で見た予定地だけを置く
 *    （`chapter.ts` の `islandPlots4`。前の章の名所を次の章の島に出さない。V-G04-4）
 * @param {Book4} prev いままでの島の書類
 * @param {Sum4} sum 数え札を足し合わせたもの
 * @param {number} now いま
 * @param {string} island 章の島（無ければ、絵のある予定地の全部）
 * @return {Book4} 次の島の書類
 */
export function step4(
  prev: Book4,
  sum: Sum4,
  now: number,
  island?: string,
): Book4 {
  const open = {...prev.open};
  const base: Record<string, Record<string, number>> = {};
  for (const [id, b] of Object.entries(prev.base)) base[id] = {...b};
  const people = {...prev.people};
  const crowd = {...prev.crowd};
  const counts = {...sum.counts};
  const any = COUNTS4.some((k) => counts[k] > 0);
  const first = prev.first ?? (any ? now : null);
  const out: Book4 = {counts, open, base, people, crowd, first,
    works: {...prev.works}, seen: prev.seen};
  if (first === null) return out;
  const fresh = prev.first === null;
  const who = Math.max(1, Math.floor(sum.active) || 1);

  /* 始める（始まっていれば何もしない）。持ち越しは、重みのある最初の種類の始まりの数を下げて足す */
  const start = (p: Project4, carry: number) => {
    if (base[p.id] !== undefined) return;
    const b: Record<string, number> = {};
    for (const k of kindsOf(p)) b[k] = fresh ? 0 : counts[k] ?? 0;
    if (carry > 0) {
      const c = carryOf(p);
      b[c] = (b[c] ?? 0) - carry / (weight4(c) || 1);
    }
    base[p.id] = b;
    people[p.id] = who;
    crowd[p.id] = who;
  };
  /* 人が減っていれば、残りを軽くする（量は「K-60 の基準 × `people`」で読むので、`people` を直す） */
  const ease = (p: Project4) => {
    const was = crowd[p.id] ?? people[p.id] ?? who;
    if (was <= who) return;
    const need = goal4(p, people[p.id] ?? who);
    const to = ease4({n: progress4(p, counts, base[p.id] ?? {}), need},
      was, who);
    /* 半分引くのは、割って掛け戻した端数で、切り上げが1つ増えないようにするため */
    people[p.id] = Math.min(people[p.id] ?? who,
      Math.pow((to - 0.5) / p.base, 1 / K["K-59"].alpha));
    crowd[p.id] = who;
  };
  /* 届いていれば開いて、超えた分を返す（届いていなければ null） */
  const reach = (p: Project4): number | null => {
    const have = progress4(p, counts, base[p.id] ?? {});
    const need = goal4(p, people[p.id] ?? who);
    if (have < need) return null;
    open[p.id] = now;
    return have - need;
  };

  for (const kind of FACILITY_KINDS4) {
    let carry = 0;
    for (let guard = 0; guard < 64; guard++) {
      const p = nextOf4(kind, open);
      if (!p) break;
      start(p, carry);
      ease(p);
      const left = reach(p);
      if (left === null) break;
      carry = left;
    }
  }

  stepPlots4(prev, sum, out, now, fresh, who, island);
  return out;
}

/**
 * **名所を進める**（V-F01-4・V-F01-6。決定の記録 0126）。
 *
 * 1. 建った軒を `works` から外す（試しの島に、本番で開いたものが重なった分も）
 * 2. 島が始まったまとめなら、先に4軒置く（はじめの遊びから数えるため）
 * 3. 前のまとめ（`seen`）から増えた遊びの点を、建設中の全部の軒に足す。`seen` の無い、前の形の
 *    書類では足さず、いまの回数を控えるだけ（その分は、次の引き継ぎが割合で写す）
 * 4. 控えは前と今の大きいほう（数え札が減って見えても戻さず、同じ遊びを2度入れない）
 * 5. 前の形で建設中だった軒を引き継ぐ（`adopt4`）
 * 6. 前の版が最後にまとめていたら（前の版は `seen` を進めない）、そのとき画面に見えていた割合まで
 *    上げる。足さずに大きいほうを取る（足すと、同じ遊びが二重に入る）
 * 7. 置いたときより人が減っていれば、残りを軽くする（`ease4`）
 * 8. 届いた軒を開き、超えた分を次に置く1軒に回して、4軒になるまで置く。届かなくなるまで繰り返す
 * 9. 前の版へ戻しても同じ割合で読めるように、`base` を書き直す（`mirror4`）
 * @param {Book4} prev いままでの島の書類
 * @param {Sum4} sum 数え札を足し合わせたもの
 * @param {Book4} out 次の島の書類（書き換える）
 * @param {number} now いま
 * @param {boolean} fresh 島が始まったまとめか
 * @param {number} who いまの人数
 * @param {string | undefined} island 章の島
 */
function stepPlots4(
  prev: Book4,
  sum: Sum4,
  out: Book4,
  now: number,
  fresh: boolean,
  who: number,
  island: string | undefined,
): void {
  const k85 = K["K-85"];
  const {works, open} = out;
  const order = plotsOf(island);
  const building = () => buildingOf4({...out, base: {}}, island);
  let carry = 0;
  const place = () => {
    for (let on = building(); on.length < k85.parallel; on = building()) {
      const at = order.findIndex((p) => open[p.id] === undefined &&
        !works[p.id]);
      if (at < 0) return;
      const left = Math.max(0, ...on.map((w) => w.need - w.n));
      const step = k85.step[Math.min(at, k85.step.length - 1)];
      works[order[at].id] = {n: carry, need: left + POINT * step * who};
      out.people[order[at].id] = who;
      out.crowd[order[at].id] = who;
      carry = 0;
    }
  };

  for (const id of Object.keys(works)) {
    if (open[id] !== undefined) delete works[id];
  }
  if (fresh) place();
  const had = prev.seen ?? (fresh ? {} : null);
  if (had) {
    for (const [key, n] of Object.entries(sum.plays)) {
      const d = deedFrom4(key);
      const add = n - (had[key] ?? 0);
      if (!d || add <= 0) continue;
      for (const w of building()) {
        works[w.plot.id] = {n: w.n + add * gain4(w.plot.id, d), need: w.need};
      }
    }
  }
  out.seen = {...sum.plays};
  for (const [key, n] of Object.entries(prev.seen ?? {})) {
    out.seen[key] = Math.max(out.seen[key] ?? 0, n);
  }

  for (const w of buildingOf4(out, island)) {
    works[w.plot.id] ??= {n: w.n, need: w.need};
  }
  if (prev.seen && rolledByOld4(prev.counts, prev.seen)) {
    for (const w of building()) {
      const p = landmark4(w.plot.id);
      if (!p || !prev.base[p.id]) continue;
      const old = adopt4(p, prev);
      works[p.id] = {n: Math.max(w.n,
        up4(Math.min(1, old.n / old.need) * w.need)), need: w.need};
    }
  }

  for (const w of building()) {
    const {id} = w.plot;
    const was = out.crowd[id] ?? out.people[id] ?? who;
    if (was <= who) continue;
    works[id] = {n: w.n, need: ease4(w, was, who)};
    out.crowd[id] = who;
  }

  for (let guard = 0; guard < 256; guard++) {
    const done = building().filter((w) => w.n >= w.need);
    for (const w of done) {
      open[w.plot.id] = now;
      carry += w.n - w.need;
      delete works[w.plot.id];
    }
    place();
    if (!done.length) break;
  }
  for (const w of building()) mirror4(out, w);
}

/**
 * 前の版が最後にまとめたか。前の版は `counts` だけを進め、`seen` を進めない。
 * @param {Record<string, number>} counts 島の書類の数え
 * @param {Record<string, number>} seen 名所に入れた回数
 * @return {boolean} 前の版なら true
 */
function rolledByOld4(
  counts: Readonly<Record<Count4, number>>,
  seen: Readonly<Record<string, number>>,
): boolean {
  const by = kindSums4(seen);
  return COUNTS4.some((k) => counts[k] > by[k]);
}

/**
 * **前の版へ戻す備え。** 前の版は、名所の進みを「いまの数え − 始まったときの数え（`base`）」と
 * K-60 の量で読む。どちらの版で読んでも同じ割合になるように、`base` を書き直す。人数（`people`）は
 * 置いたときのまま動かさない。消す条件は `adopt4` と同じ。
 * @param {Book4} out 島の書類（書き換える）
 * @param {Building4} w 建設中の名所
 */
function mirror4(out: Book4, w: Building4): void {
  const p = landmark4(w.plot.id);
  if (!p) return;
  const base: Record<string, number> = {...out.counts};
  const have = Math.min(1, w.n / w.need) * goal4(p, out.people[p.id] ?? 1);
  const c = carryOf(p);
  base[c] = (base[c] ?? 0) - have / (weight4(c) || 1);
  out.base[p.id] = base;
}

/**
 * まとめで変わったか（`FIELDS4` の欄のどれか）。変わらなければ書かない。
 * @param {Book4} a 前
 * @param {Book4} b 後
 * @return {boolean} 変わったか
 */
export function bookChanged4(a: Book4, b: Book4): boolean {
  return FIELD_KEYS4.some((k) =>
    JSON.stringify(sorted(a[k])) !== JSON.stringify(sorted(b[k])));
}

/**
 * 鍵の順をそろえた写し（比べるため。入れ子の表も）。
 * @param {unknown} v 値
 * @return {unknown} 写し
 */
function sorted(v: unknown): unknown {
  if (!isObj(v)) return v;
  return Object.keys(v).sort().map((k) => [k, sorted(v[k])]);
}

/* ======================================================= 画面に返す形 */

/** 施設と名所の1行（島の発展の板・趣味の画面の島クエストの札） */
export type CoopRow4 = {
  kind: "landmark" | "tripSlot" | "stove" | "editSlot";
  /** その行を見せる趣味の画面（VU-23。`HOBBY_ROW4` の逆引き） */
  hobby: Hobby4;
  /** いまの数（名所は建った数・旅枠と同時処理枠は枠の数・コンロは台数） */
  now: number;
  /** 次の段の数（全部開いていれば null） */
  next: number | null;
  /** 最大の数（名所はその章の島の予定地の数・施設は表のいちばん上の段） */
  max: number;
  /** 次の段までの進み（0〜1。始まっていなければ 0） */
  ratio: number;
  /** 次の段までの進みの、島の数え（重みを掛けて切り捨て）と要る量（始まっていなければ 0 と 0） */
  have: number;
  need: number;
  /** 進める遊び（数えの種類） */
  by: Count4[];
  /** 名所の行だけ: いま建てている名所（建てていなければ null） */
  plot?: {id: string; name: string} | null;
};

/**
 * 建設中の名所1軒（名所の板と、遊んだその場の「どこがどれだけ進んだか」。VU-31-1）。
 * `have`・`need` は点の整数
 */
export type CoopPlot4 = {
  id: string;
  name: string;
  have: number;
  need: number;
  /** 効くものの鍵（食材 `m:`・街 `t:`・料理 `d:`・お店の料理 `o:`） */
  likes: readonly string[];
  /** 撮ると効く名所の鍵（`l:`。1軒目は無い） */
  shot: string | null;
};

/**
 * **趣味の画面の島クエストの札に出す行**（VU-23）。ペットは行を持たない（V-F02-1）。美食家は、編集の
 * 材料の動画素材が美食家から出るので、ショート編集所の同時処理枠
 */
export const HOBBY_ROW4: Readonly<Record<Exclude<Hobby4, "pet">,
  CoopRow4["kind"]>> = {
    travel: "tripSlot",
    cook: "stove",
    gourmet: "editSlot",
    photo: "landmark",
  };

/**
 * 行の種類から、その行を見せる趣味。
 * @param {string} kind 行の種類
 * @return {Hobby4} 趣味
 */
function hobbyOfRow(kind: CoopRow4["kind"]): Hobby4 {
  const hit = Object.entries(HOBBY_ROW4).find(([, k]) => k === kind);
  return (hit?.[0] ?? "photo") as Hobby4;
}

/** 島の発展の板に返す形（人を指す字は返さない。V-G07-1） */
export type CoopView4 = {
  rows: CoopRow4[];
  /** 建設中の名所（並びの順。K-85 の軒数まで） */
  plots: CoopPlot4[];
  /** 島の数え（種類ごとの回数） */
  counts: Record<Count4, number>;
};

/**
 * 計画の進み（0〜1）。
 * @param {Book4} b 島の書類
 * @param {Project4} p 計画
 * @return {number} 進み
 */
function ratioOf(b: Book4, p: Project4): number {
  const {have, need} = amountOf(b, p);
  return need > 0 ? Math.max(0, Math.min(1, have / need)) : 0;
}

/**
 * 計画の進みの量（島の数えと要る量。始まっていなければ 0 と 0）。帯と分数に出すので整数にする
 * （数えは切り捨て・要る量は `goal4` のまま）。
 * @param {Book4} b 島の書類
 * @param {Project4} p 計画
 * @return {{have: number, need: number}} 量
 */
function amountOf(b: Book4, p: Project4): {have: number; need: number} {
  const at = b.base[p.id];
  if (!at) return {have: 0, need: 0};
  const need = goal4(p, b.people[p.id] ?? 1);
  const have = Math.floor(Math.max(0, progress4(p, b.counts, at)));
  return {have: Math.min(have, need), need};
}

/**
 * **島の発展の板**（種類ごとのいまの数・次の数・次までの進み）。数は島の様子の読み方
 * （旅枠 `tripSlotsOf`・コンロ K-70・同時処理枠 `editLanesOf`）と同じものを渡す。
 * @param {Book4} b 島の書類（まとめたもの）
 * @param {object} now いまの数（島の様子）
 * @param {string} island 章の島（無ければ、絵のある予定地の全部から次の名所を見る）
 * @return {CoopView4} 板
 */
export function coopView4(
  b: Book4,
  now: {landmarks: number; tripSlots: number; stoves: number; lanes: number},
  island?: string,
): CoopView4 {
  const byTier = K["K-70"].byTier;
  const rows: CoopRow4[] = [];
  const marks: CoopPlot4[] = buildingOf4(b, island).map((w) => {
    const q = likesOf4(w.plot.id);
    return {id: w.plot.id, name: w.plot.name,
      have: Math.min(Math.floor(w.n), w.need), need: w.need,
      likes: q.keys, shot: q.shot};
  });
  /*
   * いちばん進んだ1軒。名所の行の1軒だけの欄（`plot`・`ratio`・`have`・`need`）は、開いたままの前の
   * 画面が読む。前の画面からの呼び出しが7日続けて0件になったら、4つの欄を外す（V-F01-6）
   */
  const mark = [...marks]
    .sort((x, y) => y.have / y.need - x.have / x.need)[0] ?? null;
  const plots = plotsOf(island);
  rows.push({kind: "landmark", hobby: hobbyOfRow("landmark"),
    now: now.landmarks,
    next: plots.some((p) => b.open[p.id] === undefined) ?
      now.landmarks + 1 : null,
    max: Math.max(plots.length, now.landmarks),
    ratio: mark ? mark.have / mark.need : 0,
    have: mark?.have ?? 0,
    need: mark?.need ?? 0,
    by: [...COUNTS4].filter((k) => weight4(k) > 0),
    plot: mark ? {id: mark.id, name: mark.name} : null});
  const facility = (kind: CoopRow4["kind"], cur: number,
    nextNum: (p: Project4) => number) => {
    const p = nextOf4(kind, b.open);
    const all = projects4().filter((x) => x.kind === kind);
    const any = p ?? all[0];
    const top = Math.max(cur, ...all.map(nextNum));
    rows.push({kind, hobby: hobbyOfRow(kind), now: cur,
      next: p ? Math.max(cur, nextNum(p)) : null, max: top,
      ratio: p ? ratioOf(b, p) : 0,
      ...(p ? amountOf(b, p) : {have: 0, need: 0}),
      by: any ? kindsOf(any) : []});
  };
  facility("tripSlot", now.tripSlots, (p) => p.tier);
  facility("stove", now.stoves,
    (p) => byTier[Math.min(p.tier - 1, byTier.length - 1)]);
  facility("editSlot", now.lanes, (p) => p.tier);
  return {rows, plots: marks, counts: {...b.counts}};
}

/** 遊び1回（1つの操作）で、建設中の名所1軒に入った点（`got.quest`） */
export type QuestGain4 = {
  id: string;
  add: number;
  /** 効く遊びが入った（画面は大きく先に出す） */
  hot: boolean;
};

/**
 * **この操作で、建設中のどの名所がどれだけ進んだか**（VU-31-1）。1つの操作で遊びが何回もあれば
 * （編集のまとめ受け取り）、軒ごとに足す。島の様子の写し（1分）から読むだけで、書き込みは増えない。
 * @param {ReadonlyArray<{id: string}> | undefined} plots 建設中の名所（板の `plots`）
 * @param {Deed4[]} deeds 遊び
 * @return {QuestGain4[]} 軒ごとの点（並びの順。遊びが無ければ空）
 */
export function questGains4(
  plots: readonly {id: string}[] | undefined,
  deeds: readonly Deed4[],
): QuestGain4[] {
  if (!plots || !deeds.length) return [];
  return plots.map(({id}) => ({id,
    add: deeds.reduce((a, d) => a + gain4(id, d), 0),
    hot: deeds.some((d) => likes4(id, d))}));
}

