/**
 * 島のくらし Ver.4 の**共同クエストと島の発展**（`docs/island-game-v4.md` 20章 V-F01-1〜V-F01-3・
 * V-F02-1〜V-F02-5、K-43・K-59・K-60・K-70。段13。#1774）。
 *
 * - **数えは遊びの結果から取る**（V-F01-2）。受け口（`engine.ts` の `act4`）が、通った操作の行動
 *   （`events`）を `tallyOf4` に通し、口（`serve.ts`）が同じ取引で数え札に足す。各段の操作の中身は
 *   変えない。届ける（納品する）操作は置かない。試しだけの操作・断った操作・同じ番号の2度目は数えない
 * - 島の書類（`gameIsland/{島}`。切り替えの前の試しは `gameTrial/island/gameIsland/{島}`）の
 *   `counts`・`open`・`base`・`people` を、数え札のまとめ（`step4`）が進める。計画は種類（名所・旅枠・
 *   コンロ・同時処理枠）ごとに1つずつ順に始まり（いまの G-120）、条件の量は K-60 の基準 × 人数^K-59
 *   （`catalog.ts` の `goal4`）。人数は、その計画が始まったときの直近 `QUEST.activeDays` 日に遊んだ人数
 *   （いまの G-34）で、あとで人が増減しても変えない
 * - 開いた施設と名所は閉じない（V-F02-3。`open` に一度書いた時刻は動かさない）。開いたものは島の全員が
 *   自分の分として使う（V-F02-2。島の様子 `World4` の数として読むだけで、人ごとの枠を島に持たない）
 * - 届いた量を超えた分は、同じ種類の次の計画に持ち越す（試算の `coopDays` と同じ、はじめから数えた累計で
 *   開く形。移行の文書 表8-7）
 * - 名所は、旅で実際に見た建物（`PLOTS`。見た配信つき）だけを、見た日の順（`plotOrder`）に1軒ずつ置く
 *   （V-F01-3・いまの G-35）。建っただけでは誰の図鑑にも載らない（V-F01-1。撮れたときに名所写真家が載せる）
 * - ペットの施設は開かない（V-C09-6・U-05 A。K-60 の計画にペットの行が無い）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

import {PLOTS, QUEST, plotOrder, type Plot} from "../rules.gen";
import {
  carryOf,
  goal4,
  kindsOf,
  landmark4,
  progress4,
  projects4,
  weight4,
  type Project4,
} from "./catalog";
import {islandPlots4} from "./chapter";
import {K} from "./k.gen";
import {COUNTS4, isObj, type Count4, type Hobby4} from "./shape";

/* ======================================================= 数え */

/**
 * **行動 → 共同クエストの数えの種類**（V-F01-2・表1-6）。成功した調理（`cook`。失敗は行動を出さない）・
 * 受け取った旅・終えた外食・写真を得た撮影（`photo`。星が無ければ行動を出さない）・基本採集の拾う・揺する・
 * できたショート（受け取った1本ずつ）。ここに無い行動（市場・売店・食べる・世話など）は数えない
 */
export const COOP_EVENTS4: Readonly<Record<string, Count4>> = {
  cook: "cook",
  receiveTrip: "trip",
  dine: "dine",
  photo: "shot",
  pick: "gather",
  shake: "gather",
  receiveEdit: "edit",
};

/** 1つの操作で足す数え（数え札の `counts` と `cooks`） */
export type Tally4 = {
  counts: Partial<Record<Count4, number>>;
  /** 料理 → 皿数（島で作られた料理の記録。V-C03-12） */
  cooks: Record<string, number>;
};

/**
 * 通った操作の結果から、足す数えを出す（数えるところはここの1か所）。足すものが無ければ null。
 * @param {string[]} events 操作の行動
 * @param {unknown} got 操作の結果（成功した調理の料理を記録に足す）
 * @return {Tally4 | null} 足す数え
 */
export function tallyOf4(
  events: readonly string[],
  got: unknown,
): Tally4 | null {
  const counts: Partial<Record<Count4, number>> = {};
  let n = 0;
  for (const ev of events) {
    const k = COOP_EVENTS4[ev];
    if (!k) continue;
    counts[k] = (counts[k] ?? 0) + 1;
    n += 1;
  }
  if (!n) return null;
  const cooks: Record<string, number> = {};
  const c = isObj(got) && isObj(got.cooked) ? got.cooked : null;
  if (counts.cook && c && c.failed === false && typeof c.dish === "string") {
    cooks[c.dish] = counts.cook;
  }
  return {counts, cooks};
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
  const cooks = numMap(h.cooks);
  for (const [d, n] of Object.entries(t.cooks)) cooks[d] = (cooks[d] ?? 0) + n;
  const active = numMap(h.active);
  active[uid] = Math.max(active[uid] ?? 0, now);
  return {...h, counts, cooks, active, v: 4};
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

/** 島の書類のうち、共同クエストが読み書きするもの（表1-6） */
export type Book4 = {
  counts: Record<Count4, number>;
  cooks: Record<string, number>;
  open: Record<string, number>;
  base: Record<string, Record<string, number>>;
  people: Record<string, number>;
  first: number | null;
};

/**
 * 島の書類を読む（形の違う欄は空として読む）。
 * @param {unknown} raw 島の書類の中身
 * @return {Book4} 島の書類
 */
export function bookOf4(raw: unknown): Book4 {
  const v = isObj(raw) ? raw : {};
  const c = numMap(v.counts);
  const counts = {} as Record<Count4, number>;
  for (const k of COUNTS4) counts[k] = c[k] ?? 0;
  const base: Record<string, Record<string, number>> = {};
  if (isObj(v.base)) {
    for (const [id, b] of Object.entries(v.base)) {
      if (isObj(b)) base[id] = numMap(b);
    }
  }
  const first = typeof v.first === "number" && Number.isFinite(v.first) ?
    v.first : null;
  return {counts, cooks: numMap(v.cooks), open: numMap(v.open), base,
    people: numMap(v.people), first};
}

/** 数え札を足し合わせたもの */
export type Sum4 = {
  counts: Record<Count4, number>;
  cooks: Record<string, number>;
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
  const cooks: Record<string, number> = {};
  const seen = new Map<string, number>();
  for (const raw of shards) {
    const s = isObj(raw) ? raw : {};
    const c = numMap(s.counts);
    for (const k of COUNTS4) counts[k] += c[k] ?? 0;
    for (const [d, n] of Object.entries(numMap(s.cooks))) {
      cooks[d] = (cooks[d] ?? 0) + n;
    }
    for (const [uid, t] of Object.entries(numMap(s.active))) {
      if (t > (seen.get(uid) ?? -Infinity)) seen.set(uid, t);
    }
  }
  const from = now - QUEST.activeDays * 86_400_000;
  let active = 0;
  for (const t of seen.values()) if (t > from) active += 1;
  return {counts, cooks, active};
}

/* ======================================================= 進める */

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
 * 建設中の名所（置かれて、まだ建っていない予定地。表の順）。
 * @param {Book4} b 島の書類
 * @return {Project4[]} 計画
 */
export function buildingOf4(
  b: Pick<Book4, "open" | "base">,
): Project4[] {
  const out: Project4[] = [];
  for (const p of PLOTS) {
    if (b.open[p.id] !== undefined || b.base[p.id] === undefined) continue;
    const pj = landmark4(p.id);
    if (pj) out.push(pj);
  }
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
 * 2. 種類ごとに次の1つを始める（`base` にそのときの数え・`people` にそのときの人数。一度書いたら
 *    変えない）。島が始まったまとめで始める計画は、0 から数える（島の数えは、はじめから全部が島の遊び）
 * 3. 届いたら `open` に時刻を書き、超えた分を次の計画に持ち越す（1回のまとめで何段でも開く）
 * 4. 名所は、建設中が無いときだけ、見た日の順の次の予定地を置く。`island` を渡せば、その章の島で
 *    見た予定地だけを置く（`chapter.ts` の `islandPlots4`。前の章の名所を次の章の島に出さない。V-G04-4）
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
  const counts = {...sum.counts};
  const any = COUNTS4.some((k) => counts[k] > 0);
  const first = prev.first ?? (any ? now : null);
  const out: Book4 = {counts, cooks: {...sum.cooks}, open, base, people, first};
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
      const left = reach(p);
      if (left === null) break;
      carry = left;
    }
  }

  let carry = 0;
  for (let guard = 0; guard < 256; guard++) {
    const building = buildingOf4(out);
    let opened = 0;
    for (const p of building) {
      const left = reach(p);
      if (left === null) continue;
      opened += 1;
      carry = left;
    }
    if (building.length > opened) break;
    const next = plotsOf(island).find((x) =>
      open[x.id] === undefined && base[x.id] === undefined);
    const p = next ? landmark4(next.id) : null;
    if (!p) break;
    start(p, carry);
    carry = 0;
  }
  return out;
}

/**
 * まとめで変わったか（数え・開いたもの・始まった計画と人数・最初の時刻）。変わらなければ書かない。
 * @param {Book4} a 前
 * @param {Book4} b 後
 * @return {boolean} 変わったか
 */
export function bookChanged4(a: Book4, b: Book4): boolean {
  const key = (x: Book4) => JSON.stringify([x.counts, sorted(x.cooks),
    sorted(x.open), sorted(x.base), sorted(x.people), x.first]);
  return key(a) !== key(b);
}

/**
 * 鍵の順をそろえた写し（比べるため）。
 * @param {Record<string, unknown>} o 表
 * @return {Array<[string, unknown]>} 並び
 */
function sorted(o: Record<string, unknown>): [string, unknown][] {
  return Object.entries(o).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0));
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
  const building = buildingOf4(b);
  /* 建てている名所のうち、いちばん進んでいるもの（板の帯と、次に建つ名所の名前） */
  const mark = building.map((p) => ({p, r: ratioOf(b, p)}))
    .sort((x, y) => y.r - x.r)[0]?.p ?? null;
  const plots = plotsOf(island);
  const plot = mark ? PLOTS.find((x) => x.id === mark.id) ?? null : null;
  rows.push({kind: "landmark", hobby: hobbyOfRow("landmark"),
    now: now.landmarks,
    next: plots.some((p) => b.open[p.id] === undefined) ?
      now.landmarks + 1 : null,
    max: Math.max(plots.length, now.landmarks),
    ratio: mark ? ratioOf(b, mark) : 0,
    ...(mark ? amountOf(b, mark) : {have: 0, need: 0}),
    by: [...COUNTS4].filter((k) => weight4(k) > 0),
    plot: plot ? {id: plot.id, name: plot.name} : null});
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
  return {rows, counts: {...b.counts}};
}

