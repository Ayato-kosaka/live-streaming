/**
 * **島のくらし Ver.4 の数値の制約（BAL-01〜BAL-49）と、その対照（`BREAKS`）。**
 *
 * - 制約1つ = 何を測るか・どの遊ぶ人の型か・合格の範囲・根拠・測る関数（`measure`）
 * - 型（`PERSONAS`）は、数値の仕様 `docs/island-game-v4-balance.md` 0章の定義をそのまま写す
 * - 対照（`BREAKS`）は、K の値を壊して「その制約だけ」が落ちることを確かめるためのもの。`run.mjs` の `BREAK=` と
 *   自己検査（`v4sim_breaks_selftest.mjs`・`v4sim_breaks_shops_selftest.mjs`）が使う
 *
 * 値は `k.mjs` から読む。ここに書いてある数は、型の定義（遊ぶ時刻と長さ）と、乱数の種と、モンテカルロの回数だけ。
 */

import { v, cloneK } from "./k.mjs";
import { RECIPES, LANDMARKS, STREETS, CITIES } from "./content.mjs";
import {
  simulate, rng, ASSUME, DAY, hobbyLevel, starCap, dishValue, editReward, cookBatch, cookStar, dishSec, stovesOf, quizStar, dineSec,
  shotStar, photoStar, photoSec, editSec, landmarkPool, dishPool, levelBonus, eatsIn,
} from "./sim.mjs";
import { COMMUNITIES, build, community, daysOf, longestGap } from "./coop.mjs";

export const SEEDS = [1, 2, 3];
/** 共同クエストの島を回す日数（最後の施設の段と、8軒目までが入る） */
const ISLE_DAYS = 42;
/** 島の記録の日付の切れ目（日本時間の時）。配信の記録・日誌は日本時間の暦の日付で数える */
export const ISLAND_DAY_HOUR_JST = 0;
const MC = 4000;
/** 店の時刻表を数える日数と種（枠・ひと回りの長さが24時間を割り切らないので、長く数えて時間帯の偏りを見る） */
const SHOP_DAYS = 180, SHOP_SEED = 1;

/** 旅歩きのレベルの上乗せ（K-22 の levelBonus。V-C02-7）の、いちばん大きい数（上限のレベルまで） */
const maxLevelBonus = (k) => Math.max(0, ...Array.from({ length: v(k, "K-51").cap }, (_, i) => levelBonus(k, i + 1)));

/* ------------------------------------------------------------ 遊ぶ人の型（0章） */

/** 島の施設の段（共同クエストで開く）。はじめ = 旅枠1・コンロの段0（K-70 で3台）・同時処理枠2・名所1 */
export const ISLANDS = {
  base: { tripSlots: 1, stoveTier: 0, editSlots: 2, landmarks: 1 },
  dev: { tripSlots: 2, stoveTier: 1, editSlots: 4, landmarks: 4 },
  max: { tripSlots: 3, stoveTier: 3, editSlots: 6, landmarks: 8 },
};

const S5x3 = [{ at: 480, len: 5 }, { at: 750, len: 5 }, { at: 1260, len: 5 }];
const S30 = [{ at: 1260, len: 30 }];
const S120 = [{ at: 1200, len: 120 }];
const SOUT = [{ at: 450, len: 2 }, { at: 1350, len: 2 }];

export const PERSONAS = {
  P1: { label: "5分×1日3回", sessions: S5x3, days: 14, policy: "balanced", island: ISLANDS.base, choice: "photo", daily: true },
  P2: { label: "30分×1日1回", sessions: S30, days: 30, policy: "balanced", island: ISLANDS.base, choice: "gourmet", daily: true },
  P3: { label: "2時間つづけて", sessions: S120, days: 14, policy: "balanced", island: ISLANDS.base, choice: "photo", daily: true },
  P4: { label: "1日2回・数分だけ開く人（受け取りと、次の旅・編集を始めるだけ）", sessions: SOUT, days: 14, policy: "logout", island: ISLANDS.base },
  P5: { label: "はじめての日（2時間）", sessions: S120, days: 1, policy: "balanced", island: ISLANDS.base, choice: "photo" },
  P6: { label: "趣味を全部開いたあと（2時間・はじめの島）", sessions: S120, days: 7, policy: "balanced", island: ISLANDS.base, start: "allOpen" },
  P6d: { label: "趣味を全部開いたあと（2時間・育った島）", sessions: S120, days: 7, policy: "balanced", island: ISLANDS.dev, start: "allOpen" },
  P6m: { label: "趣味を全部開いたあと（2時間・全部建った島）", sessions: S120, days: 7, policy: "balanced", island: ISLANDS.max, start: "allOpen" },
  P6g: { label: "外食だけを回す人（2時間）", sessions: S120, days: 4, policy: "gourmetMax", island: ISLANDS.base, start: "allOpen" },
  P6p: { label: "撮影を先に回す人（2時間）", sessions: S120, days: 4, policy: "photoMax", island: ISLANDS.base, start: "allOpen" },
  P6G: { label: "採集だけを回す人（2時間）", sessions: S120, days: 4, policy: "gatherMax", island: ISLANDS.base, start: "allOpen" },
  P2ad: { label: "30分×1日1回・広告を1日3回", sessions: S30, days: 30, policy: "balanced", island: ISLANDS.base, choice: "gourmet", daily: true, ads: true },
  P2st: { label: "30分×1日1回・ショートの案の付せんを毎日貼る", sessions: S30, days: 30, policy: "balanced", island: ISLANDS.base, choice: "gourmet", daily: true, sticky: true },
  P3st: { label: "2時間つづけて・ショートの案の付せんを毎日貼る", sessions: S120, days: 14, policy: "balanced", island: ISLANDS.base, choice: "photo", daily: true, sticky: true },
  P8: { label: "8時間休まず（連打の上限の確かめ）", sessions: [{ at: 600, len: 480 }], days: 2, policy: "balanced", island: ISLANDS.max, start: "allOpen" },
};

/* ------------------------------------------------------------ 測る道具 */

/** k と同じ中身で、読まれた番号を read に控える写し（控えるのは1度目だけ。2度目からは、ただの値を読む） */
function watched(k, read) {
  const w = {};
  for (const id of Object.keys(k)) {
    Object.defineProperty(w, id, { configurable: true, enumerable: true, get() {
      read.add(id);
      Object.defineProperty(w, id, { value: k[id], enumerable: true });
      return k[id];
    } });
  }
  return w;
}

/**
 * 1つの K で使い回す測りの入れ物。
 * @param {object} k K
 * @param {{isleSeeds?: number[], base?: object}} o
 *   isleSeeds: 島（`coop.mjs`）を回す種（無ければ 2つ）
 *   base: 素の値で回し終えた入れ物（`plainCtx`）。**回した中で1度でも読んだ番号の値が、素の値と全部同じ回だけ**、回し直さずに
 *   素の値の結果を使う（同じ種・同じ値なら結果は同じ。壊した番号を読まない型まで、対照ごとに回し直さない）
 */
export function makeCtx(k, { isleSeeds, base = null } = {}) {
  const memo = new Map();
  const moved = new Set(base ? Object.keys(k).filter((id) => JSON.stringify(k[id]) !== JSON.stringify(base.k[id])) : []);
  /** 名前つきの1回を、この入れ物の中で1度だけ回す。play(k, need) は k と need（中で使うほかの1回）だけで決まること */
  const once = (name, play) => {
    if (memo.has(name)) return memo.get(name);
    let hit = base?.done(name);
    if (!hit || [...hit.read].some((id) => moved.has(id))) {
      const read = new Set();
      const need = (other, how) => { const h = once(other, how); h.read.forEach((id) => read.add(id)); return h.value; };
      hit = { value: play(watched(k, read), need), read };
    }
    memo.set(name, hit);
    return hit;
  };
  /* 7人の島で2度合わせ、ほかの人数はその島から始めて1度で合わせる（開く日は人数でほとんど変わらないので、1度で合う。
     `results/` の表は全部を2度ずつ合わせる） */
  const isleKey = (name) => `isle:${name}:${isleSeeds}`;
  const isle = (name) => (kk, need) => community(kk, PERSONAS, COMMUNITIES[name],
    { days: ISLE_DAYS, seeds: isleSeeds, logOf: (who, play) => need(`log:${who}`, play), ...(name === "seven" ? {} : { passes: 1, from: need(isleKey("seven"), isle("seven")) }) });
  return {
    k,
    /** もう回した1回（まだなら無い） */
    done: (name) => memo.get(name),
    /** 共同クエストの島を回した結果（同じ k の中では1回だけ） */
    isle: (name) => once(isleKey(name), isle(name)).value,
    /** 型を種ごとに回した結果（同じ k の中では1回だけ回す） */
    run: (name) => once(`run:${name}`, (kk) => SEEDS.map((s) => simulate(kk, PERSONAS[name], s))).value,
    /** 店の時刻表の数え（同じ k の中では1回だけ） */
    shops: () => once("shops", (kk) => shopStats(kk)).value,
    /** 決まった型でない1回（同じ名前なら、同じ型を渡すこと） */
    solo: (name, persona) => once(`solo:${name}`, (kk) => simulate(kk, persona, SEEDS[0])).value,
  };
}

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const inTotal = (st) => sum(st.ledger.in) - (st.ledger.in.starter ?? 0);
const firstEvent = (st, ev) => st.events.find((e) => e.ev === ev)?.t ?? null;
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const f1 = (x) => x.toFixed(1);
const f2 = (x) => x.toFixed(2);
/** 島民レベル lv → lv+1 に要る島民経験値（K-78。`sim.mjs` の `islandLevel` と同じ読み） */
const ixpNeed = (k, lv) => { const { need, growAfter } = v(k, "K-78"); return need[lv - 1] ?? need[need.length - 1] + growAfter * (lv - need.length); };
const worst = (arr, f) => arr.reduce((a, b) => (f(b) > f(a) ? b : a));

/** モンテカルロの期待値（種は固定） */
function mc(seed, n, f) {
  const R = rng(seed);
  let s = 0;
  for (let i = 0; i < n; i++) s += f(R);
  return s / n;
}

function pickWeighted(pool, R) {
  const tot = pool.reduce((s, x) => s + x.w, 0);
  let x = R() * tot;
  for (const p of pool) { if (x < p.w) return p; x -= p.w; }
  return pool[pool.length - 1];
}

/** 遊ぶ時間1分あたりのコイン（期待値）。クッキングは手持ちの基本の食材の料理を、はじめの島のコンロ全部（K-70）で並行に */
export function hobbyRates(k, lv) {
  const r01 = RECIPES.find((r) => r.id === v(k, "K-66").recipe);
  const dishes = new Array(stovesOf(k, 0)).fill(r01);
  const sec = cookBatch(k, lv, dishes, 0.6, rng(10)).sec;
  const cook = mc(11, MC / 4, (R) => cookBatch(k, lv, dishes, 0.6, R).stars.reduce((a, s) => a + (s ? dishValue(k, r01, s) : 0), 0)) / sec * 60;
  const dpool = STREETS.flatMap((_, i) => dishPool(k, i)).filter((x) => lv >= v(k, "K-37").unlockLv[x.d.rarity]);
  const gourmet = mc(12, MC, (R) => editReward(k, "video", quizStar(k, lv, 0.7, R), pickWeighted(dpool, R).d.rarity)) / dineSec(k) * 60;
  const lpool = landmarkPool(k, LANDMARKS.length, lv);
  const photo = mc(13, MC, (R) => { const s = photoStar(k, lv, 0.6, R); return s ? editReward(k, "photo", s, pickWeighted(lpool, R).m.rarity) : 0; }) / photoSec() * 60;
  return { cook, gourmet, photo };
}

/* ------------------------------------------------------------ 店の時刻表の上を歩く人（BAL-03・BAL-46〜BAL-49） */

/**
 * 時刻表を長く並べて数える。**歩く人の模型**は、3つの通りを順に歩き抜け（`ASSUME.strollStreet` 秒ずつ）、いま居る通りで
 * 開いている店と、火を入れた店（煙と奥の灯り。V-C04-15。必ず開くので、開くまで前で待つ）に気づく。ほかの通りの店と、
 * 遠くから音や匂いで気づく分は数えない（厳しめに測る）
 * @param {object} k K
 */
function shopStats(k) {
  const lit = v(k, "K-15").litSec, step = 5, span = SHOP_DAYS * DAY, first = STREETS[0].dishes.find((d) => d.rarity === "common").id;
  const all = eatsIn(k, SHOP_SEED, 0, span).filter((e) => e.open >= 0);
  const quiet = {}, hours = {};
  for (const x of STREETS) {
    const mine = all.filter((e) => e.street === x.id);
    const at = new Uint8Array(span / step);
    for (const e of mine) at.fill(1, Math.ceil(e.open / step), Math.ceil(e.close / step));
    quiet[x.id] = 1 - at.reduce((a, b) => a + b, 0) / at.length;
    const h = new Array(24).fill(0);
    for (const e of mine) h[Math.floor((e.open % DAY) / 3600)]++;
    hours[x.id] = Math.max(...h) / Math.min(...h) - 1;
  }
  /** t から len 秒歩いて気づく店を、順に渡す（true を返したら止める） */
  const by = STREETS.map((x) => all.filter((e) => e.street === x.id));
  const walk = (t, len, see) => {
    const met = new Set(), i = by.map((row) => { let a = 0, b = row.length; while (a < b) { const m = (a + b) >> 1; if (row[m].open < t - 1800) a = m + 1; else b = m; } return a; });
    for (let u = 0; u < len; u += step) {
      const s = Math.floor(u / ASSUME.strollStreet) % by.length, now = t + u;
      for (let j = i[s]; j < by[s].length && by[s][j].open - lit <= now; j++) {
        const e = by[s][j];
        if (e.close > now && !met.has(e.id)) { met.add(e.id); if (see(e, Math.max(u, e.open - t))) return; }
      }
    }
  };
  const R = rng(77), wait = [], runs = [];
  let none = 0;
  const n = 4000, at0 = () => Math.floor(R() * (span - 3 * 3600));
  for (let i = 0; i < n; i++) {
    let got = Infinity;
    walk(at0(), 3 * 3600 - 60, (e, u) => { if (e.dish !== first) return false; got = u; return true; });
    wait.push(got); if (got > 300) none++;
  }
  for (let i = 0; i < 400; i++) {
    let run = 0;
    walk(at0(), 2 * 3600, (e) => { if (e.dish === first) { runs.push(run); run = 0; } else run++; return false; });
  }
  wait.sort((a, b) => a - b); runs.sort((a, b) => a - b);
  /* 全部のレシピを持つ人が、どの通りの店も1軒も逃さないときの、1時間の軒数（稼ぎの上限） */
  return { quiet, hours, wait: wait[Math.floor(n / 2)], none: none / n, run: runs[Math.floor(runs.length * 0.9)], perHour: all.length / (span / 3600) };
}

/**
 * なに食べよ1回ぶんの入店が、食事を何皿増やすか（V-D04-4）。全部のレシピを持つ人が3つの通りを歩いて2時間食べ続ける模型を、
 * 静かな通りで毎回呼ぶ形と、呼ばない形で回し、増えた皿数を、早く来た店に入った回数で割る。早めた1軒は、待っていれば
 * 元の時刻に会えた1軒なので、1より小さい
 * @param {object} k K
 */
function callGain(k) {
  const e = v(k, "K-15"), span = SHOP_DAYS * DAY, R = rng(78), step = 5;
  let more = 0, used = 0;
  for (let i = 0; i < 120; i++) {
    const t0 = Math.floor(R() * (span - 4 * 3600)), end = t0 + 2 * 3600;
    const row = eatsIn(k, SHOP_SEED, t0 - 1800, end + 5400);
    const meals = (call) => {
      const ate = new Set(); let n = 0, hit = 0, early = null;
      for (let t = t0; t < end;) {
        const s = STREETS[Math.floor((t - t0) / ASSUME.strollStreet) % STREETS.length].id;
        if (early && early.close <= t) early = null;
        const mine = row.filter((x) => x.street === s && !ate.has(x.id) && x.close > t).sort((a, b) => a.open - b.open);
        const go = early?.street === s && early.open - e.litSec <= t ? early : mine.find((x) => x.open - e.litSec <= t);
        if (go) { if (go === early) { hit++; early = null; } ate.add(go.id); n++; t = Math.max(t, go.open) + dineSec(k); continue; }
        if (call && !early && mine[0]) early = { ...mine[0], open: t + e.litSec, close: t + e.litSec + mine[0].close - mine[0].open };
        t += step;
      }
      return { n, hit };
    };
    const a = meals(true), b = meals(false);
    more += a.n - b.n; used += a.hit;
  }
  return more / used;
}

/* ------------------------------------------------------------ 制約 */

/**
 * @typedef {{ id: string, axis: string, letter?: string, title: string, persona: string, metric: string, pass: string,
 *   basis: string, ks: string[], measure: (ctx: any) => { value: string, ok: boolean } }} Check
 */

/** @type {Check[]} */
export const CHECKS = [
  /* ---------------- 待ちのバランス ---------------- */
  {
    id: "BAL-01", axis: "待ちのバランス", letter: "a",
    title: "2時間つづけて遊ぶ人に、何もできない時間がほとんど無い",
    persona: "P3・P5・P6・P6d・P6m", metric: "1回の遊びのうち、何もできない時間の割合（回ごとの最悪）",
    pass: "K-64 の idleMax（5%）以下",
    basis: "原則6（遊びたいときに遊べる）・CN-11 図5a（待ちが原因で遊べなくなった割合）・V-D06-5。5% は 2時間で6分",
    ks: ["K-08", "K-09", "K-12", "K-13", "K-15", "K-16", "K-64"],
    measure(ctx) {
      let w = 0;
      for (const n of ["P3", "P5", "P6", "P6d", "P6m"]) for (const r of ctx.run(n)) for (const m of r.sessions) w = Math.max(w, m.idle / m.len);
      return { value: pct(w), ok: w <= v(ctx.k, "K-64").idleMax };
    },
  },
  {
    id: "BAL-02", axis: "待ちのバランス", letter: "b",
    title: "開いている趣味と基本採集が、全部同時に待ちになる時間が続かない（続けて1分を超えない）",
    persona: "P1・P2・P3・P5・P6・P6d・P6m・P6g・P6p", metric: "続けて何もできなかった最長の秒数（全部の回・全部の種の最悪）。短い待ちの回数と合計は BAL-01・BAL-04 が見る",
    pass: "K-64 の stretchMaxSec（60秒）以下",
    basis: "V-D06-5（基本採集と旅歩きだけの始めの段で全部が待ちにならない）・原則6。60秒は「次のポイントへ歩けば何かある」の範囲（G-133 の端から端 60秒）",
    ks: ["K-08", "K-09", "K-12", "K-13", "K-14", "K-64", "K-66"],
    measure(ctx) {
      let w = 0;
      for (const n of ["P1", "P2", "P3", "P5", "P6", "P6d", "P6m", "P6g", "P6p"]) for (const r of ctx.run(n)) for (const m of r.sessions) w = Math.max(w, m.maxRun);
      return { value: `${w}秒`, ok: w <= v(ctx.k, "K-64").stretchMaxSec };
    },
  },
  {
    id: "BAL-03", axis: "待ちのバランス",
    title: "撮影の機会を使い切ったあとの待ちと、入れる店に次に会うまでの間が短い",
    persona: "計算（撮影は型によらない。入店はレシピが1つの人）", metric: "撮影: 続けて使い切ったあと、最初の1つが戻るまでの秒。入店: 料理のレシピがスフラキ1つの人が3つの通りを歩いて、次に入れる店へ会うまでの秒の中央値",
    pass: "K-64 の mediaWaitMaxSec（300秒）以下",
    basis: "オーナーの目安「5分くらいなら待てる」（Ver.4 9節。確定値ではない）・V-C07-4。2026-12-25 に、入店の側を「席が戻るまで」から「入れる店に会うまで」に作り直した（決定の記録 0150。席が無くなった）。偶然の出会いなので最悪でなく中央値で見て、会えない回の多さは BAL-47 が見る",
    ks: ["K-15", "K-16", "K-34", "K-64"],
    measure(ctx) {
      const k = ctx.k, o = v(k, "K-16");
      const photo = Math.max(0, o.recoverMin * 60 - o.count * photoSec());
      const dine = ctx.shops().wait;
      const w = Math.max(photo, dine);
      return { value: `撮影 ${+photo.toFixed(1)}秒・入店 ${+dine.toFixed(1)}秒`, ok: w <= v(k, "K-64").mediaWaitMaxSec };
    },
  },
  {
    id: "BAL-04", axis: "待ちのバランス",
    title: "5分と30分の遊び方でも、開いたら何かできる",
    persona: "P1・P2", metric: "1回の遊びのうち、何もできない時間の割合（回ごとの最悪）",
    pass: "K-64 の idleMaxShort（5%）以下",
    basis: "原則6・V-D06-5（短い・中くらいの型）。オーナーの目安 5分・30分（Ver.4 15節）",
    ks: ["K-08", "K-09", "K-21", "K-64", "K-66"],
    measure(ctx) {
      let w = 0;
      for (const n of ["P1", "P2"]) for (const r of ctx.run(n)) for (const m of r.sessions) w = Math.max(w, m.idle / m.len);
      return { value: pct(w), ok: w <= v(ctx.k, "K-64").idleMaxShort };
    },
  },
  {
    id: "BAL-05", axis: "待ちのバランス",
    title: "時間短縮（広告）は効くが、見ない人を置いていかない",
    persona: "P2 と P2ad", metric: "広告を1日3回見る人の30日の新しいコインの、見ない人に対する上乗せ",
    pass: "0% より大きく、25% 以下",
    basis: "V-D06-6（時間短縮はジュエルと広告。いまの G-50〜G-57）・原則3（投げ銭の特典は時間短縮まで。無課金の人は待てばよい）・V-C01-6（待てば同じものが手に入る）。25% は運営の線（「1週間で2日ぶん弱」の差）。差は K-65 の広告の1日の回数の上限で守る",
    ks: ["K-65", "K-21"],
    measure(ctx) {
      const a = ctx.run("P2ad").reduce((s, r) => s + inTotal(r.st), 0), b = ctx.run("P2").reduce((s, r) => s + inTotal(r.st), 0);
      const g = a / b - 1;
      return { value: `+${pct(g)}`, ok: g > 0 && g <= 0.25 };
    },
  },
  {
    id: "BAL-06", axis: "待ちのバランス",
    title: "ミニゲームを1日に始められる回数は、24時間休まず押し続けても届かない",
    persona: "P8", metric: "24時間、1秒に1回の呼び出しを続けたときに始められる回数（いちばん呼び出しの少ない1回で割る）と、8時間休まず遊んだ日の開始回数",
    pass: "K-63 が、24時間の回数を上回る",
    basis: "V-X08-7（遊ぶ量を1日で止めない。オーナー 2026-12-22）。機械の連打だけを止める",
    ks: ["K-63", "K-68", "K-34"],
    measure(ctx) {
      const m = Math.max(...ctx.run("P8").map((r) => (r.st.starts.cook + r.st.starts.dine + r.st.starts.photo) / PERSONAS.P8.days));
      /* 1回の呼び出しの数: 始める + 段 + 終える（クッキングは合図ごとに出す・押すの2回、撮影は3回撮る） */
      const calls = 2 + Math.min(2 * Math.min(...v(ctx.k, "K-68").signalsByLevel), v(ctx.k, "K-34").questions, 3);
      const day = Math.floor(86400 / calls);
      const cap = v(ctx.k, "K-63");
      return { value: `24時間で ${day} 回（8時間の型は ${Math.round(m)} 回）・歯止め ${cap}`, ok: cap > day && day > m * 3 };
    },
  },

  /* ---------------- 素材 ---------------- */
  {
    id: "BAL-07", axis: "素材", letter: "d",
    title: "旅歩きと基本採集の、どちらかが常に得にならない",
    persona: "P6G と計算", metric: "①採集だけを2時間回す人の1日の採集の値打ち ÷ 旅の値打ち ②いまから10分で手に入る基本の食材: 採集 ÷ 徒歩の旅（旅歩きのレベルの上乗せがいちばん大きいとき）",
    pass: "① 1.0 以下（採集は旅より得にならない）② 1.0 より大きい（いますぐ要るときは採集が早い）",
    basis: "V-D01-5（採集は旅より常に得にならない）と、Ver.4 15節（どちらかが常に得にならない）を両側の線にした",
    ks: ["K-08", "K-09", "K-10", "K-22", "K-57"],
    measure(ctx) {
      const k = ctx.k;
      const r1 = Math.max(...ctx.run("P6G").map((r) => r.st.gatherValue / r.st.travelValue));
      const g = v(k, "K-08"), spots = Math.round(g.pickSpots * g.activeShare);
      const now = spots * Math.min(1, 10 / v(k, "K-09").pickMin) * v(k, "K-10").perPick;
      // 徒歩の旅は、旅歩きのレベルの上乗せ（V-C02-7）がいちばん大きいレベルで比べる（採集に分の悪い側）
      const r2 = now / (v(k, "K-22").items.walk + maxLevelBonus(k));
      return { value: `① ${f2(r1)} ② ${f2(r2)}`, ok: r1 <= 1.0 && r2 > 1.0 };
    },
  },
  {
    id: "BAL-08", axis: "素材",
    title: "旅の4段は、帰ってくるまでの間ごとに別の段が得になる",
    persona: "計算", metric: "段ごとの持ち帰りの値打ち（食材は買い取り値で換算＋コイン＋珍品の買い取り値 × 確率）と、1時間あたりの値打ち。旅歩きのレベルの上乗せ（K-22 の levelBonus）が無いときと、いちばん大きいとき",
    pass: "値打ちは長いほど大きく、1時間あたりは長いほど小さい（4段とも。上乗せが無いときも、いちばん大きいときも）",
    basis: "V-C02-5。開いている人は短い旅を回し、ログアウトする人は戻るまでに収まる一番長い旅を出す。どの段も使われる。V-C02-7 の上乗せは決まった数をどの段にも足し、短い段ほど割合が大きいので、いちばん大きいときでも並びが崩れないかを見る",
    ks: ["K-21", "K-22", "K-23", "K-24", "K-57"],
    measure(ctx) {
      const k = ctx.k, D = v(k, "K-21"), T = v(k, "K-22"), d = v(k, "K-23").deck, bb = v(k, "K-57").buyback;
      const per = ((d.pick + d.shake) * bb.basic + (d.regionalA + d.regionalB) * bb.regional) / (d.pick + d.shake + d.regionalA + d.regionalB);
      const L = ["walk", "bus", "mini", "flix"];
      let ok = true;
      const shown = [];
      for (const plus of [...new Set([0, maxLevelBonus(k)])]) {
        const val = L.map((x) => (T.items[x] + plus) * per + T.coins[x] + v(k, "K-24")[x] * bb.rare);
        const hr = L.map((x, i) => val[i] / (D[x] / 60));
        for (let i = 1; i < 4; i++) ok = ok && val[i] > val[i - 1] && hr[i] < hr[i - 1] && D[L[i]] > D[L[i - 1]];
        shown.push(`${plus ? `上乗せ +${plus}: ` : ""}${L.map((x, i) => `${x} ${Math.round(val[i])}（${Math.round(hr[i])}/時）`).join("・")}`);
      }
      return { value: shown.join("／"), ok };
    },
  },
  {
    id: "BAL-09", axis: "素材", letter: "i",
    title: "新しい都市は、古い都市の上位版にならない",
    persona: "計算", metric: "後の都市の持ち帰りの増え方・古い都市にしかない素材と珍品",
    pass: "後の都市の量の上乗せ 0 以下・どの都市にも、その都市の素材を使うレシピと珍品がある",
    basis: "Ver.4 15節（新しいものが古いものの単純な上位互換にならない）・V-C02-1・V-C02-4",
    ks: ["K-22", "K-23", "K-25"],
    measure(ctx) {
      const k = ctx.k, step = v(k, "K-22").citySizeStep;
      const used = CITIES.map((c) => RECIPES.some((r) => c.regional.some((f) => r.foods[f])));
      const rares = CITIES.every((c) => c.rares.length > 0);
      return { value: `上乗せ ${step}・素材を使うレシピがある都市 ${used.filter(Boolean).length}/${CITIES.length}`, ok: step <= 0 && used.every(Boolean) && rares };
    },
  },

  /* ---------------- コインの収支 ---------------- */
  {
    id: "BAL-10", axis: "コインの収支", letter: "e",
    title: "売店で買って作って売っても、コインは増えない",
    persona: "計算", metric: "基本の食材だけの料理を星5 で売った値 ÷ その食材を売店で買った値（最大のレシピ）。買い取り値 ÷ 販売値",
    pass: "どちらも 1.0 以下",
    basis: "V-B07-3（同じ品の買い取り値は販売値を超えない）・V-B09-3（無限にコインが増える輪を作らない）",
    ks: ["K-54", "K-56", "K-57"],
    measure(ctx) {
      const k = ctx.k, s = v(k, "K-57"), top = v(k, "K-53");
      const basics = RECIPES.filter((r) => r.reg === 0);
      const loop = Math.max(...basics.map((r) => dishValue(k, r, top) / ((r.pick + r.shake) * s.sale.basic)));
      const bb = s.buyback.basic / s.sale.basic;
      return { value: `料理 ${f2(loop)}・買い取り ${f2(bb)}`, ok: loop <= 1.0 && bb <= 1.0 };
    },
  },
  {
    id: "BAL-11", axis: "コインの収支",
    title: "市場は売店より損にならず、売店との輪も作らない",
    persona: "計算", metric: "市場のいちばん低い段（買い取り値の倍率）・いちばん高い段 × 買い取り値 ÷ 売店の販売値・手数料",
    pass: "低い段 1.0 以上・高い段 1.0 以下・手数料 0 より大きい",
    basis: "V-B07-3・V-B06-2・V-B05-1。手数料はコインの出口",
    ks: ["K-57", "K-58"],
    measure(ctx) {
      const k = ctx.k, m = v(k, "K-58"), s = v(k, "K-57");
      const hi = Math.max(...m.tiers) * s.buyback.basic / s.sale.basic;
      return { value: `低い段 ${Math.min(...m.tiers)}・高い段 ${f2(hi)}・手数料 ${m.fee}`, ok: Math.min(...m.tiers) >= 1.0 && hi <= 1.0 && m.fee > 0 };
    },
  },
  {
    id: "BAL-12", axis: "コインの収支",
    title: "コインの入口が1つの趣味に偏らない",
    persona: "P2・P3", metric: "趣味の稼ぎ（旅・クッキング・美食家・名所写真家・採集の売り）のうち、いちばん大きい趣味の割合と、旅の割合",
    pass: "いちばん大きい趣味 50% 以下・旅 10% 以上",
    basis: "Ver.4 15節（趣味ごとの稼ぎ）。設計の原則には直接の条が無い（原則7 は「各趣味は1つのコンセプト」で、稼ぎの偏りは言っていない）",
    ks: ["K-22", "K-45", "K-56", "K-57"],
    measure(ctx) {
      let top = 0, trav = 1;
      for (const n of ["P2", "P3"]) for (const r of ctx.run(n)) {
        const h = r.st.hobbyCoins, t = sum(h);
        top = Math.max(top, Math.max(...Object.values(h)) / t);
        trav = Math.min(trav, h.travel / t);
      }
      return { value: `最大 ${pct(top)}・旅 ${pct(trav)}`, ok: top <= 0.5 && trav >= 0.1 };
    },
  },
  {
    id: "BAL-13", axis: "コインの収支",
    title: "コインに使い道があり、貯まるだけにならない",
    persona: "P2（30日）", metric: "30日の出たコイン ÷ 入ったコイン",
    pass: "0.3 以上 0.9 以下",
    basis: "原則8（積み上げを大切に）と V-B09-3 の間。使い道が無いと貯まるだけ、使いすぎると増える楽しみが無い",
    ks: ["K-19", "K-33", "K-47"],
    measure(ctx) {
      const xs = ctx.run("P2").map((r) => sum(r.st.ledger.out) / inTotal(r.st));
      const lo = Math.min(...xs), hi = Math.max(...xs);
      return { value: `${f2(lo)}〜${f2(hi)}`, ok: lo >= 0.3 && hi <= 0.9 };
    },
  },
  {
    id: "BAL-14", axis: "コインの収支",
    title: "はじめのペットとレシピに、無理なく手が届く",
    persona: "P2（30日）", metric: "ペットが開いてから1匹目を迎えるまでの日数・30日で持っているレシピの数",
    pass: `2日以内・全部（${RECIPES.length}。物語で開く ${RECIPES.filter((r) => r.story).length} つを含む）`,
    basis: "調査 H4（確認済み: はじめの1匹はコインで迎える）。30分の型が置いていかれない（原則6）",
    ks: ["K-33", "K-47"],
    measure(ctx) {
      let d = 0, rec = Infinity;
      for (const r of ctx.run("P2")) {
        const u = r.st.unlockDay.pet, a = firstEvent(r.st, "adopt");
        d = Math.max(d, u === undefined || a === null ? Infinity : (a - u) / DAY);
        rec = Math.min(rec, r.st.recipes.size);
      }
      return { value: `${d === Infinity ? "迎えられない" : `${d.toFixed(1)}日`}・レシピ ${rec}`, ok: d <= 2 && rec >= RECIPES.length };
    },
  },

  /* ---------------- 趣味ごとの稼ぎ ---------------- */
  {
    id: "BAL-15", axis: "趣味ごとの稼ぎ",
    title: "クッキング・美食家・名所写真家の、遊ぶ時間あたりの稼ぎがそろう",
    persona: "計算（Lv1 と Lv6・ふつうの腕前。クッキングははじめの島のコンロ全部で並行に）", metric: "遊ぶ1分あたりのコインの期待値の、いちばん大きい ÷ いちばん小さい",
    pass: "2.0 以下（Lv1・Lv6 とも）",
    basis: "Ver.4 15節（趣味ごとの稼ぎ）。好きな趣味を選んで損をしない（設計の原則には直接の条が無い）",
    ks: ["K-68", "K-70", "K-34", "K-40", "K-45", "K-54", "K-56"],
    measure(ctx) {
      const out = [];
      let ok = true;
      for (const lv of [1, 6]) {
        const r = hobbyRates(ctx.k, lv), xs = Object.values(r), q = Math.max(...xs) / Math.min(...xs);
        ok = ok && q <= 2.0;
        out.push(`Lv${lv} ${f2(q)}（料理 ${Math.round(r.cook)}・外食 ${Math.round(r.gourmet)}・撮影 ${Math.round(r.photo)}/分）`);
      }
      return { value: out.join("・"), ok };
    },
  },
  {
    id: "BAL-16", axis: "趣味ごとの稼ぎ", letter: "f",
    title: "無料の外食を編集に回すだけで、コインが青天井にならない",
    persona: "計算（Lv6）・P6g と P6", metric: "①時刻表と遊ぶ時間だけで決まる、外食1時間の稼ぎの上限（全部のレシピを持ち、3つの通りに出る店を1軒も逃さない人）（スタミナは料理で戻せるので数えない）÷ ふつうに遊ぶ人の1時間の新しいコイン ②外食だけを回す人の1日の新しいコイン ÷ ふつうに遊ぶ人",
    pass: "どちらも 1.3 以下",
    basis: "Ver.4 15節（無料の外食→編集の上限）・V-B09-3。外食はお金がかからない代わりに、店の時刻表（K-15）と時間で上限がつく（2026-12-25 に、席の数と戻る時間の式から、時刻表の軒数の式に作り直した。決定の記録 0150）",
    ks: ["K-12", "K-15", "K-34", "K-45"],
    measure(ctx) {
      const k = ctx.k;
      const perHour = Math.min(ctx.shops().perHour, 3600 / dineSec(k));
      const cap = perHour * hobbyRates(k, 6).gourmet * dineSec(k) / 60;
      const p6 = ctx.run("P6").reduce((s, r) => s + inTotal(r.st), 0) / SEEDS.length / PERSONAS.P6.days / (S120[0].len / 60);
      const g = ctx.run("P6g").reduce((s, r) => s + inTotal(r.st), 0) / PERSONAS.P6g.days;
      const b = ctx.run("P6").reduce((s, r) => s + inTotal(r.st), 0) / PERSONAS.P6.days;
      const q1 = cap / p6, q2 = g / b;
      return { value: `① ${f2(q1)}（上限 ${Math.round(cap)}/時）② ${f2(q2)}`, ok: q1 <= 1.3 && q2 <= 1.3 };
    },
  },
  {
    id: "BAL-17", axis: "趣味ごとの稼ぎ",
    title: "長く遊ぶ人ほど稼げるが、短い人と1日2回だけ開く人を置いていかない",
    persona: "P2・P3・P4", metric: "1日あたりの新しいコイン: 2時間 ÷ 30分・1日2回だけ開く人 ÷ 30分",
    pass: "2時間 ÷ 30分 1.5〜3.5・1日2回だけ開く人 ÷ 30分 0.3〜0.9",
    basis: "原則6（遊びたいときに遊べる）・CN-11。時間は4倍でも稼ぎは比例させない（待ちで頭打ち）。1日2回だけ開く人は旅だけで3割以上",
    ks: ["K-22", "K-45", "K-57"],
    measure(ctx) {
      const per = (n) => ctx.run(n).reduce((s, r) => s + inTotal(r.st), 0) / ctx.run(n).length / PERSONAS[n].days;
      const a = per("P3") / per("P2"), b = per("P4") / per("P2");
      return { value: `2時間 ${f2(a)}・1日2回だけ開く人 ${f2(b)}`, ok: a >= 1.5 && a <= 3.5 && b >= 0.3 && b <= 0.9 };
    },
  },
  {
    id: "BAL-18", axis: "趣味ごとの稼ぎ",
    title: "ペットは元気が0でも世話が続けられる",
    persona: "計算", metric: "元気を使わない世話の種類と、その経験値の速さ ÷ 全部の世話の経験値の速さ",
    pass: "3種類以上・0.4 以上",
    basis: "V-C08-3（元気が0でも、なでる・ご飯・お風呂・散歩はできる）。ペットはコインを稼がない（世話の楽しみ）",
    ks: ["K-17", "K-18", "K-49", "K-72"],
    measure(ctx) {
      // 世話ごとの間隔（分）。ご飯は間隔でなく満腹度で区切る（K-72）ので、満腹度が1皿ぶん下がるまでの分で読む
      const k = ctx.k, F = v(k, "K-72"), xp = v(k, "K-49").xp, en = v(k, "K-17");
      const iv = { ...v(k, "K-18"), feed: (F.perDish / F.lossPerHour) * 60 };
      const costs = { play: en.play, trick: en.trick };
      const rate = (c) => xp[c] / iv[c];
      const all = Object.keys(iv).reduce((s, c) => s + rate(c), 0);
      const free = Object.keys(iv).filter((c) => !(costs[c] > 0));
      const q = free.reduce((s, c) => s + rate(c), 0) / all;
      return { value: `${free.length}種類・${f2(q)}`, ok: free.length >= 3 && q >= 0.4 };
    },
  },

  /* ---------------- 編集所 ---------------- */
  {
    id: "BAL-19", axis: "編集所", letter: "c",
    title: "2時間集め続けても、入れ直しに戻らず、閉じたあと数時間で全部上がる",
    persona: "P3・P6", metric: "閉じたときに入りきらなかった素材の数・閉じてから最後の1本が上がるまでの時間（最悪）",
    pass: "0個・K-64 の editDoneMaxHours（6時間）以内",
    basis: "オーナーの目安「2時間遊んで20個集めても、20回ログインし直さない」（Ver.4 11節）・V-D06-5",
    ks: ["K-42", "K-43", "K-44", "K-64"],
    measure(ctx) {
      let unq = 0, dr = 0;
      for (const n of ["P3", "P6"]) for (const r of ctx.run(n)) for (const m of r.sessions) { unq = Math.max(unq, m.unqueued); dr = Math.max(dr, m.drainSec); }
      return { value: `${unq}個・${(dr / 3600).toFixed(1)}時間`, ok: unq === 0 && dr <= v(ctx.k, "K-64").editDoneMaxHours * 3600 };
    },
  },
  {
    id: "BAL-20", axis: "編集所",
    title: "同時処理枠と美食家のレベルが、待ちを目に見えて縮める",
    persona: "計算（P3 の閉じたときの最大の列）", metric: "枠2 → 枠6 で最後の1本までが縮む割合・美食家 Lv9 で1本の時間が縮む割合",
    pass: "40% 以上・30% 以上",
    basis: "V-D05-4（共同クエストで枠が増える）・V-C04（美食家の習熟が編集を早める）。増えたのが分かる差",
    ks: ["K-43", "K-44"],
    measure(ctx) {
      const k = ctx.k, q = Math.max(...ctx.run("P3").flatMap((r) => r.sessions.map((m) => m.queueAtClose)), 1);
      const drain = (slots) => Math.ceil(q / slots) * editSec(k, 1);
      const a = 1 - drain(Math.max(...v(k, "K-43").tiers)) / drain(v(k, "K-43").initial);
      const b = 1 - editSec(k, 9) / editSec(k, 1);
      return { value: `${pct(a)}・${pct(b)}`, ok: a >= 0.4 && b >= 0.3 };
    },
  },
  {
    id: "BAL-21", axis: "編集所",
    title: "編集を待つ価値がある（すぐ売るより高い）",
    persona: "計算", metric: "編集の報酬 ÷ そのまま売った値",
    pass: "2〜4倍",
    basis: "調査 H12（確認済み: 料理は素材のまま売るより高い。目安 1.3〜3倍）を、編集に形だけ倣う。2〜4倍は運営の線（2倍未満なら待たない、4倍を超えると売る道が死ぬ）で、調査の値ではない",
    ks: ["K-46"],
    measure(ctx) {
      const q = 1 / v(ctx.k, "K-46").directShare;
      return { value: `${f2(q)}倍`, ok: q >= 2 && q <= 4 };
    },
  },

  /* ---------------- 品質と希少性 ---------------- */
  {
    id: "BAL-22", axis: "品質と希少性", letter: "h",
    title: "3回撮っていちばん良い1枚を採っても、星が上がりすぎない",
    persona: "計算（ふつうの腕前）", metric: "Lv10 で星5 になる割合・3回のいちばん良い星と1回の星の差（Lv1・Lv10）",
    pass: "30% 以下・1.0 以下",
    basis: "Ver.4 9節（★5 10% が3回なら 27.1%。説明用の仮値で確定値ではない。30% の線は4章 J-8 で伺う）。3回撮る形（V-C07-1）で、星5 が当たり前にならない",
    ks: ["K-40", "K-52"],
    measure(ctx) {
      const k = ctx.k;
      const p5 = mc(21, MC, (R) => (photoStar(k, 10, 0.6, R) === 5 ? 1 : 0));
      let up = 0;
      for (const lv of [1, 10]) {
        const one = mc(22 + lv, MC, (R) => { for (;;) { const s = shotStar(k, lv, 0.6, R); if (s) return s; } });
        const best = mc(24 + lv, MC, (R) => { for (;;) { const s = photoStar(k, lv, 0.6, R); if (s) return s; } });
        up = Math.max(up, best - one);
      }
      return { value: `星5 ${pct(p5)}・差 ${f2(up)}`, ok: p5 <= 0.3 && up <= 1.0 };
    },
  },
  {
    id: "BAL-23", axis: "品質と希少性", letter: "i",
    title: "新しい名所は、古い名所の上位版にならない",
    persona: "計算", metric: "同じ希少度の名所の、出やすさ × 値打ちの、建った順による差",
    pass: "差なし（1.00）",
    basis: "Ver.4 15節（新しいものが古いものの単純な上位互換にならない）・V-C06-9（出やすさは希少度だけで決め、建った順で変えない）",
    ks: ["K-39", "K-45"],
    measure(ctx) {
      const k = ctx.k, pool = landmarkPool(k, LANDMARKS.length, 10);
      let q = 1;
      for (const rar of ["common", "uncommon", "rare"]) {
        const xs = pool.filter((p) => p.m.rarity === rar).map((p) => p.w * editReward(k, "photo", 3, rar));
        if (xs.length > 1) q = Math.max(q, Math.max(...xs) / Math.min(...xs));
      }
      return { value: f2(q), ok: Math.abs(q - 1) < 1e-9 };
    },
  },
  {
    id: "BAL-24", axis: "品質と希少性",
    title: "珍しいものは珍しいが、手が届かないほどではない",
    persona: "P2（30日）・計算（Lv6）", metric: "30分の型が30日に出した旅の数 × 珍品の確率（期待値。2つで1都市ぶん）・外食と撮影で珍しい店（ひと回りの枚数の割合。K-37）と名所に当たる割合",
    pass: "2つ以上・3〜20%",
    basis: "調査 H2（確認済み: 希少さは出る条件と必要レベルで付く）。原則8（積み上げを大切に）。確率のものは期待値で見る（種の運の振れ幅を測らない）",
    ks: ["K-24", "K-37", "K-39"],
    measure(ctx) {
      const k = ctx.k, p = v(k, "K-24");
      const ex = Math.min(...ctx.run("P2").map((r) => Object.entries(r.st.tripLens).reduce((a, [L, n]) => a + n * p[L], 0)));
      const dp = STREETS.flatMap((_, i) => dishPool(k, i)), lp = landmarkPool(k, LANDMARKS.length, 6);
      const share = (pool, f) => pool.filter((x) => f(x) === "rare").reduce((a, x) => a + x.w, 0) / pool.reduce((a, x) => a + x.w, 0);
      const q = (share(dp, (x) => x.d.rarity) + share(lp, (x) => x.m.rarity)) / 2;
      return { value: `珍品 ${ex.toFixed(1)}・珍しい素材 ${pct(q)}`, ok: ex >= 2 && q >= 0.03 && q <= 0.2 };
    },
  },
  {
    id: "BAL-25", axis: "品質と希少性",
    title: "星に値打ちの差があり、腕前と習熟で上がっていき、上限は1つの章で終わらない",
    persona: "計算・P2（30日）", metric: "①星5 ÷ 星1 の値打ち ②Lv1 の料理の失敗の割合 ③30分の型がクッキング・美食家・名所写真家の Lv6（星5 の段）に届くまでの日数 ④5つの趣味が Lv10 に届くまでの日数（15〜30日の伸びから外挿）",
    pass: "① 2倍以上 ② 10% 以下 ③ どれも 7〜30日 ④ いちばん早い趣味が 90日以上・いちばん遅い趣味が 365日以内",
    basis: "調査 H1・H3・H8（確認済み: 星1〜5・Lv6 で星5・上限はふつう Lv10）。早すぎると目標が消え、遅すぎると届かない。章（1つの国）をおよそ1か月と置いた仮定（出所なし。5-1）。④は、あやと（2026-12-12、J-7「ハートピアに倣う。趣味のレベルは章をまたぐので、すぐ上限に届かなくてよい」）に倣う。調査 H17（確認済み: 上限は Lv10〈上級で 13〜14〉で、伸びを縛るのは育成券。上限までの日数は確認できなかった）なので、日数はハートピアの値として写さず、上限を3つ目の章（およそ3か月）より先に置き、1年のうちには届く線にした",
    ks: ["K-26", "K-69", "K-71", "K-32", "K-38", "K-41", "K-49", "K-51", "K-54"],
    measure(ctx) {
      const k = ctx.k, m = v(k, "K-54"), q = m[m.length - 1] / m[0];
      const r01 = RECIPES.find((r) => r.id === v(k, "K-66").recipe);
      const fail = mc(31, MC, (R) => (cookBatch(k, 1, [r01], 0.6, R).stars[0] ? 0 : 1));
      let lo = Infinity, hi = 0, cap = Infinity, capHi = 0;
      const top = v(k, "K-51").cum[v(k, "K-51").cap - 1];
      for (const r of ctx.run("P2")) {
        for (const h of ["cook", "gourmet", "photo"]) {
          const t = firstEvent(r.st, `lv:${h}:6`), d = t === null ? Infinity : t / DAY;
          lo = Math.min(lo, d); hi = Math.max(hi, d);
        }
        const a = r.st.xpByDay[15], b = r.st.xp, days = PERSONAS.P2.days - 15;
        for (const h of Object.keys(b)) {
          const rate = (b[h] - a[h]) / days;
          const d = b[h] >= top ? (firstEvent(r.st, `lv:${h}:10`) ?? 0) / DAY : rate > 0 ? PERSONAS.P2.days + (top - b[h]) / rate : Infinity;
          cap = Math.min(cap, d); capHi = Math.max(capHi, d);
        }
      }
      const fd = (d) => (d === Infinity ? "届かない" : `${d.toFixed(1)}日`);
      return { value: `① ${f2(q)}倍 ② ${pct(fail)} ③ ${fd(lo)}〜${fd(hi)} ④ いちばん早い趣味 ${fd(cap)}・いちばん遅い趣味 ${fd(capHi)}`, ok: q >= 2 && fail <= 0.1 && lo >= 7 && hi <= 30 && cap >= 90 && capHi <= 365 };
    },
  },
  {
    id: "BAL-26", axis: "品質と希少性",
    title: "星5 の図鑑は、30日で埋まりきらず、手が届かないほどでもない",
    persona: "P2（30日）", metric: "図鑑（レシピ・外食の料理・名所）に載ったもののうち、最高の星が5 のものの割合",
    pass: "5〜60%",
    basis: "原則8（積み上げを大切に）。図鑑の量は配信から足す中身で決まるので測らず（1章の確かめ表）、星の埋まりで、章のあいだ目標が残るかを見る",
    ks: ["K-71", "K-35", "K-40", "K-51", "K-52"],
    measure(ctx) {
      let lo = 1, hi = 0;
      for (const r of ctx.run("P2")) {
        const d = r.st.dex, all = [...d.recipe.values(), ...d.dine.values(), ...d.landmark.values()];
        const x = all.filter((s) => s === 5).length / all.length;
        lo = Math.min(lo, x); hi = Math.max(hi, x);
      }
      return { value: `${pct(lo)}〜${pct(hi)}`, ok: lo >= 0.05 && hi <= 0.6 };
    },
  },

  /* ---------------- スタミナとバフ ---------------- */
  {
    id: "BAL-27", axis: "スタミナとバフ", letter: "j",
    title: "スタミナが0でも詰まない",
    persona: "計算", metric: "①拾う採集のスタミナ・拾う食材だけで作れるレシピ（Lv1）②0 から撮影か入店1回ぶんまで戻る時間",
    pass: "① 0・1つ以上 ② 30分以内",
    basis: "V-D03-9（スタミナの輪: 拾う → 作る → 食べる）・原則6。試算で、拾う食材だけのレシピが無いと0のまま動けなくなることを確かめた（3章）",
    ks: ["K-12", "K-13", "K-66"],
    measure(ctx) {
      const k = ctx.k, c = v(k, "K-12");
      const pickOnly = RECIPES.filter((r) => !r.story && r.tier === 1 && r.shake === 0 && r.reg === 0).length;  // 物語で開くレシピは、はじめは持っていないので数えない
      const sec = v(k, "K-13").secPerPoint * Math.max(c.dine, c.photo);
      return { value: `① ${c.pick}・${pickOnly}つ ② ${Math.round(sec / 60)}分`, ok: c.pick === 0 && pickOnly >= 1 && sec <= 1800 };
    },
  },
  {
    id: "BAL-28", axis: "スタミナとバフ",
    title: "揺するで集めた食材を食べても、スタミナが増え続けない",
    persona: "計算", metric: "食材1つぶんの回復（星5）÷ 揺する1回のスタミナ",
    pass: "1.0 以下",
    basis: "V-D03-9（スタミナを使って集め、食べて戻す輪が、増える輪にならない）",
    ks: ["K-12", "K-14"],
    measure(ctx) {
      const e = v(ctx.k, "K-14"), q = (e.perIngredient * Math.max(...e.starMult)) / v(ctx.k, "K-12").shake;
      return { value: f2(q), ok: q <= 1.0 };
    },
  },
  {
    id: "BAL-29", axis: "スタミナとバフ",
    title: "アプリのバフは値段に見合うが、買わないと損でもない",
    persona: "計算（Lv6）", metric: "オーディオガイド・なに食べよ: 効く回数ぶんの稼ぎ ÷ 値段。スペリーブ: 珍品1つを早める値段 ÷ FlixBus 1回の値打ち",
    pass: "0.6〜1.3・1〜5",
    basis: "V-D04-8（必ず買うほうが得にならず、見合わなくもない）。調査 H10 の値段は確認できなかったので倣わない",
    ks: ["K-19", "K-20", "K-24", "K-22"],
    measure(ctx) {
      const k = ctx.k, p = v(k, "K-19"), u = v(k, "K-20"), r = hobbyRates(k, 6);
      const audio = (u.audioGuideUses * r.photo * photoSec() / 60) / p.audioGuide;
      const nani = (u.nanitabeyoUses * callGain(k) * r.gourmet * dineSec(k) / 60) / p.nanitabeyo;
      const dp = v(k, "K-24").flix * (u.spelieveRareMult - 1);
      const T = v(k, "K-22"), flix = (T.items.flix + levelBonus(k, 6)) * 9.5 + T.coins.flix;
      const spe = (p.spelieve / dp) / flix;
      return { value: `オーディオ ${f2(audio)}・なに食べよ ${f2(nani)}・スペリーブ ${f2(spe)}`, ok: [audio, nani].every((x) => x >= 0.6 && x <= 1.3) && spe >= 1 && spe <= 5 };
    },
  },

  {
    id: "BAL-45", axis: "スタミナとバフ",
    title: "珍品をくり返し売っても、それだけで稼げる遊びにならない",
    persona: "計算・P2・P3・P4", metric: "①スペリーブ1つで増える珍品の売り（FlixBus の確率の上乗せ × 買い取り値）÷ スペリーブの値段 ②見つけた珍品を全部売る人の、珍品の売りの期待値（旅の数 × 確率 × 買い取り値）÷ 新しいコイン（いちばん大きい型）",
    pass: "① 1.0 未満 ② 20% 以下",
    basis: "あやと（2026-12-25「売れるようにしてください」「値段設定は決めていい」）・決定の記録 0141。①が 1.0 以上だと、バフを買って珍品を売るだけでコインが生まれる（V-B07-3 と同じ考え）。②の 20% は運営の線（珍品を売らない人が置いていかれない。デイリーの線 25%〈BAL-31〉より小さく置く）。確率のものは期待値で見る",
    ks: ["K-57", "K-19", "K-20", "K-24"],
    measure(ctx) {
      const k = ctx.k, p = v(k, "K-24"), rare = v(k, "K-57").buyback.rare;
      const back = p.flix * (v(k, "K-20").spelieveRareMult - 1) * rare / v(k, "K-19").spelieve;
      const share = Math.max(...["P2", "P3", "P4"].flatMap((n) => ctx.run(n).map((r) => Object.entries(r.st.tripLens).reduce((a, [L, x]) => a + x * p[L], 0) * rare / inTotal(r.st))));
      return { value: `① ${f2(back)} ② ${pct(share)}`, ok: back < 1 && share <= 0.2 };
    },
  },

  /* ---------------- デイリー ---------------- */
  {
    id: "BAL-30", axis: "デイリーの達成できること", letter: "g",
    title: "デイリーは、どの状態の人にも出せる・終わる",
    persona: "状態の組み合わせ（はじめて・途中・全部開いた・ペット無し・名所未建築・スタミナ0）", metric: "その状態で出せる依頼の型の数（件数は K-05 と型の数の少ないほう）・1件にかかる遊びの時間・1回で回れる量",
    pass: "型の数が3以上・1件 K-07 の maxMin 以内・その日の件数の合計 totalMaxMin 以内・量が1回で回れる数以内",
    basis: "V-G02-3（開いている趣味から出す。同じ型を重ねない）・V-G02-5（長い拘束を求めない）。ハートピアの5件・合計およそ20分（調査 H9・H18）に倣い、はじめての段（型が3つ）は3件から始める",
    ks: ["K-05", "K-07", "K-08", "K-76"],
    measure(ctx) {
      const k = ctx.k, D = v(k, "K-07"), g = v(k, "K-08");
      const spots = { pick: Math.round(g.pickSpots * g.activeShare), shake: Math.round(g.shakeSpots * g.activeShare) };
      const sec = {
        pick: ASSUME.walkPick + ASSUME.actPick, shake: ASSUME.walkPick + ASSUME.actPick, trip: ASSUME.dispatch,
        cook: ASSUME.walkStove + ASSUME.startSec + dishSec(k, RECIPES[0]) + ASSUME.admin + 3 * (ASSUME.walkPick + ASSUME.actPick), dine: dineSec(k), photo: photoSec() / v(k, "K-40").hitBase,
        edit: ASSUME.admin + photoSec(), pet: ASSUME.petCare,
      };
      const typeOf = { gather: ["pick", "shake"], trip: ["trip"], cook: ["cook"], dine: ["dine"], photo: ["photo"], edit: ["edit"], pet: ["pet"] };
      const combos = {
        はじめて: { cook: 0, dine: 0, photo: 0, pet: 0, landmarks: 1 },
        途中_クッキングまで: { cook: 1, dine: 0, photo: 0, pet: 0, landmarks: 1 },
        途中_名所未建築で写真家を選んだ: { cook: 1, dine: 0, photo: 1, pet: 0, landmarks: 0 },
        全部開いた: { cook: 1, dine: 1, photo: 1, pet: 1, landmarks: 1 },
        ペット無し: { cook: 1, dine: 1, photo: 1, pet: 0, landmarks: 1 },
        名所未建築: { cook: 1, dine: 1, photo: 1, pet: 1, landmarks: 0 },
      };
      let ok = true, minTypes = Infinity, maxMin = 0, maxTot = 0;
      for (const c of Object.values(combos)) {
        const avail = [];
        for (const [t, kinds] of Object.entries(typeOf)) for (const x of kinds) {
          const on = x === "pick" || x === "shake" || x === "trip" ? true
            : x === "photo" ? c.photo && c.landmarks > 0
              : x === "edit" ? (c.dine || (c.photo && c.landmarks > 0))
                : x === "pet" ? c.pet : c[x];
          if (!on) continue;
          const n = D.types[t][1];
          const fits = x === "pick" || x === "shake" ? n <= spots[x] : true;
          avail.push({ x, min: (n * sec[x]) / 60, fits });
        }
        minTypes = Math.min(minTypes, avail.length);
        const mins = avail.map((a) => a.min).sort((a, b) => b - a);
        maxMin = Math.max(maxMin, mins[0]);
        const tot = mins.slice(0, v(k, "K-05")).reduce((a, b) => a + b, 0);
        maxTot = Math.max(maxTot, tot);
        ok = ok && avail.length >= 3 && avail.every((a) => a.fits && a.min <= D.maxMin) && tot <= D.totalMaxMin;
      }
      return { value: `型 最少 ${minTypes}・1件 最長 ${maxMin.toFixed(1)}分・合計 最長 ${maxTot.toFixed(1)}分`, ok };
    },
  },
  {
    id: "BAL-31", axis: "デイリーの達成できること",
    title: "デイリーとレベルの報酬は上乗せにとどまる",
    persona: "P2（30日）", metric: "新しいコインのうち、デイリーと島民レベルの報酬の割合",
    pass: "25% 以下",
    basis: "V-G02-8（デイリーをしない人の成長の道を細らせない）・原則4（急かさない。毎日の義務にしない）",
    ks: ["K-02", "K-05", "K-06", "K-78"],
    measure(ctx) {
      const x = Math.max(...ctx.run("P2").map((r) => ((r.st.ledger.in.daily ?? 0) + (r.st.ledger.in.level ?? 0)) / inTotal(r.st)));
      return { value: pct(x), ok: x <= 0.25 };
    },
  },

  {
    id: "BAL-44", axis: "デイリーの達成できること",
    title: "名指しの依頼は、どの段階の人も終えられる",
    persona: "P1・P2・P3・P6・P6m と、名所0の島の P2・スタミナとコインが0の P3（毎日の依頼を、その日の状態の写しで追いきる）",
    metric: "作った依頼のうち、その日のうちに終えられないものの数・手を動かす分・候補が2つ以上ある型で、きのうと同じ対象の数。状態の組み合わせの全部は、実装の自己検査 `game_v4_asks` が別の検算で見る",
    pass: "終えられない 0件・1件 K-07 の maxMin 以内・合計 totalMaxMin 以内・きのうと同じ対象 0件",
    basis: "V-G02-5・V-G02-6・V-G02-9（あやと 2026-12-23。決定の記録 0126）",
    ks: ["K-05", "K-07"],
    measure(ctx) {
      const D = v(ctx.k, "K-07");
      let all = 0, open = 0, one = 0, tot = 0, rep = 0;
      for (const [name, p] of [...["P1", "P2", "P3", "P6", "P6m"].map((n) => [n, PERSONAS[n]]),
        ["P2 名所0", { ...PERSONAS.P2, island: { ...ISLANDS.base, landmarks: 0 } }], ["P3 スタミナ0", { ...PERSONAS.P3, poor: true }]]) {
        const { st } = ctx.solo(`BAL-44 ${name}`, { ...p, days: Math.min(p.days, 14), daily: true, probe: true });
        for (const d of st.dailyLog) {
          all += d.tasks.length;
          open += d.probe.tasks.filter((t) => !t.done).length;
          one = Math.max(one, ...d.probe.tasks.map((t) => t.act)); tot = Math.max(tot, d.probe.act);
          rep += d.tasks.filter((t) => t.rep && t.pool > 1).length;
        }
      }
      return { value: `終えられない ${open}/${all}件・1件 最長 ${one.toFixed(1)}分・合計 最長 ${tot.toFixed(1)}分・きのうと同じ ${rep}件`,
        ok: all > 100 && open === 0 && one <= D.maxMin && tot <= D.totalMaxMin && rep === 0 };
    },
  },

  /* ---------------- 共同クエスト ---------------- */
  {
    id: "BAL-32", axis: "共同クエスト", letter: "k",
    title: "少ない人数でも共同クエストが進む",
    persona: "5人（P1・P2×2・P3・P4）と1人（P2）", metric: "はじめの名所・旅枠2・同時処理枠3 が開く日（5人）、はじめの名所が開く日（1人）",
    pass: "5人: 名所 7日以内・旅枠2 と枠3 14日以内。1人: 名所 14日以内",
    basis: "V-F01-3（1人でも始められる）・原則1（交流させない）。人数の係数は K-59",
    ks: ["K-70", "K-43", "K-59", "K-60", "K-85"],
    measure(ctx) {
      const s = daysOf(ctx.k, ctx.isle("small")), o = daysOf(ctx.k, ctx.isle("solo"));
      const ok = s["名所1"] <= 7 && s["旅枠2"] <= 14 && s["同時処理枠3"] <= 14 && o["名所1"] <= 14;
      return { value: `5人: 名所 ${s["名所1"].toFixed(1)}日・旅枠2 ${s["旅枠2"].toFixed(1)}日・枠3 ${s["同時処理枠3"].toFixed(1)}日／1人: 名所 ${o["名所1"].toFixed(1)}日`, ok };
    },
  },
  {
    id: "BAL-33", axis: "共同クエスト",
    title: "大勢でも、共同クエストが一瞬で終わらない",
    persona: "200人（P1・P2 3割ずつ・P3 15%・P4 25%）", metric: "はじめの名所が開く日・最後の計画（同時処理枠6）が開く日",
    pass: "0.5日以上・30日以上",
    basis: "Ver.4 15節（共同クエストの母数）。章（1つの国）をおよそ1か月と置いた仮定（出所なし。5-1）で、最後の計画は章の終わりまで残る。計画は種類ごとに順に始まる（いまの G-120）",
    ks: ["K-59", "K-60"],
    measure(ctx) {
      const d = daysOf(ctx.k, ctx.isle("large")), last = Math.max(...v(ctx.k, "K-60").projects.filter((p) => p.kind !== "landmark").map((p) => d[p.id]));
      return { value: `名所 ${d["名所1"].toFixed(2)}日・最後 ${last.toFixed(1)}日`, ok: d["名所1"] >= 0.5 && last >= 30 };
    },
  },

  {
    id: "BAL-43", axis: "共同クエスト", letter: "k",
    title: "名所が止まらず、後の名所ほど重い",
    persona: "7人（1日5分×3回 2人・30分 3人・2時間 1人・受け取りだけ 1人）と、1人（30分）・30人・200人・はじめの7日だけ20人で、あとは3人の島",
    metric: "8軒目が建つ日・次の名所が建つまでの最長・レシピも店の料理も撮れる名所も持たない島で全部が建つか",
    pass: "7人の8軒目 24〜33日・ほかは 35日以内（人が減る島は、減ってからの速さなので8軒目を見ない）。間の最長 14日以内（どの型も。人が減る島も）。止まる名所 0軒",
    basis: "#1905「7人見積もりで30日くらい」・V-F01-4（あやと 2026-12-23。決定の記録 0126）。7人の混ざり方は K-60 と同じ",
    ks: ["K-59", "K-85"],
    measure(ctx) {
      const isles = ["seven", "solo", "thirty", "large", "fade"].map((name) => ({ name, b: ctx.isle(name) }));
      const eighth = isles.filter((x) => x.name !== "fade").map((x) => ({ name: x.name, day: (x.b.marks[7]?.at ?? Infinity) / DAY }));
      const gap = Math.max(...isles.map((x) => longestGap(x.b, ISLE_DAYS)));
      /* 効くものを1つもしない島（1種類の遊びだけ）でも、全部が建つか */
      const stuck = Math.max(...Object.keys(v(ctx.k, "K-85").unit).filter((x) => x !== "pet").map((kind) =>
        LANDMARKS.length - build(ctx.k, Array.from({ length: 80 }, (_, i) => ({ t: i, k: kind, id: "-", w: 1e4 })), 1).marks.length));
      const label = { seven: "7人", solo: "1人", thirty: "30人", large: "200人" };
      return { value: `8軒目 ${eighth.map((x) => `${label[x.name]} ${x.day.toFixed(1)}日`).join("・")}／間の最長 ${gap.toFixed(1)}日（20人→3人の島 ${longestGap(isles.at(-1).b, ISLE_DAYS).toFixed(1)}日）／止まる名所 ${stuck}軒`,
        ok: eighth[0].day >= 24 && eighth[0].day <= 33 && eighth.every((x) => x.day <= 35) && gap <= 14 && stuck === 0 };
    },
  },

  /* ---------------- 美食家の店の時刻表（決定の記録 0150） ---------------- */
  {
    id: "BAL-46", axis: "店の出現",
    title: "どの料理通りにも、1軒も開いていない間がある",
    persona: `計算（時刻表を ${SHOP_DAYS} 日ぶん）`, metric: "通りごとの、1軒も開いていない時間の割合の、いちばん小さい通りと、いちばん大きい通り",
    pass: "30% 以上・80% 以下",
    basis: "あやと 2026-12-25（「合計6個常に開いてる状態。遊び放題。遊んでは待って」「全然面白くなくて」）・V-C04-2。3割を切ると、いつ行っても開いている街に戻る。8割を超えると、歩いても見つからない街になる",
    ks: ["K-15"],
    measure(ctx) {
      const xs = Object.values(ctx.shops().quiet), lo = Math.min(...xs), hi = Math.max(...xs);
      return { value: `${pct(lo)}〜${pct(hi)}`, ok: lo >= 0.3 && hi <= 0.8 };
    },
  },
  {
    id: "BAL-47", axis: "店の出現",
    title: "レシピが1つの人も、3回に2回は、5分のうちに入れる店に会える",
    persona: "計算（レシピがスフラキ1つの人が、3つの通りを5分歩く。4,000回）", metric: "入れる店に1度も会えない回の割合",
    pass: "3回に1回（33.3%）以下",
    basis: "V-C04-12（入れるのはレシピを持っている店だけ）と、原則6（遊びたいときに遊べる）の両立。はじめたばかりの人がいちばん会いにくい",
    ks: ["K-15", "K-37"],
    measure(ctx) { const x = ctx.shops().none; return { value: pct(x), ok: x <= 1 / 3 }; },
  },
  {
    id: "BAL-48", axis: "店の出現",
    title: "入れない店とばかり、続けて会わない",
    persona: "計算（レシピがスフラキ1つの人が、3つの通りを2時間歩く。400回）", metric: "入れる店に会うまでに、続けて会う入れない店の数（9割の点）",
    pass: "5軒以下",
    basis: "V-C04-13（入れない店の前を、断られ続ける所にしない）。料理ごとのひと回りの枚数（K-37）で決まる",
    ks: ["K-37"],
    measure(ctx) { const x = ctx.shops().run; return { value: `${x}軒`, ok: x <= 5 }; },
  },
  {
    id: "BAL-49", axis: "店の出現",
    title: "どの時間帯に来ても、現れる店の数が変わらない",
    persona: `計算（時刻表を ${SHOP_DAYS} 日ぶん）`, metric: "24の時間帯の軒数の、いちばん多い ÷ いちばん少ない − 1（通りごとの最悪）",
    pass: "10% 以下",
    basis: "V-C04-10（この時刻に来ないと会えない、を作らない）・原則4（急かさない）",
    ks: ["K-15"],
    measure(ctx) { const x = Math.max(...Object.values(ctx.shops().hours)); return { value: pct(x), ok: x <= 0.1 }; },
  },

  /* ---------------- 章と移行 ---------------- */
  {
    id: "BAL-34", axis: "章と移行",
    title: "導入クエストは短く終わり、3つ目の趣味は島民経験値（デイリー）で届く。はじめての日の10分で料理に届く",
    persona: "計算・P5・P3", metric: "①選んだ趣味が開く段までの導入クエストの経験値 ÷ そこまでに要る島民経験値 ②はじめての日（2時間）に導入クエストの段2（料理の回数の手順）を終えるまでの分 ③初めて料理を作るまでの分 ④毎日2時間遊ぶ型（デイリーあり）が3つ目の趣味を開く日（はじめの日を1日目と数える）",
    pass: "① 0.5 以上 1.0 未満 ② 45分以内 ③ 10分以内 ④ 1〜2日目",
    basis: "あやと（2026-12-20、#1905「島民レベルの増加をイコールチュートリアルの進みで考えてるのがおかしい。チュートリアルは現実的な5-10回にして、経験値不足で、旅歩きなり料理なり自由にさせれば良い」。決定の記録 0102）。導入クエストだけでは3つ目の趣味に届かず（①が 1.0 未満）、足りない分はデイリーで貯める。半分以上は導入クエストで渡す（①が 0.5 以上。デイリーだけを待たせない）。前の線（2026-12-12 の J-2「チュートリアルを続けて進めると、3つ目まで開く」・① 1.0 以上・② 3つ目まで 120分以内）は置き換えた。③は CN-2a の6（待ちの長い遊びを最初に置かない）",
    ks: ["K-78", "K-03", "K-77", "K-66", "K-06"],
    measure(ctx) {
      const k = ctx.k, u = v(k, "K-03"), need = v(k, "K-78").need;
      let req = 0;
      for (let lv = 1; lv < u.choice; lv++) req += need[lv - 1];
      const got = v(k, "K-77").filter((s) => s.stage < 3).reduce((a, s) => a + s.xp, 0);
      const t0 = PERSONAS.P5.sessions[0].at * 60;
      let first = 0, end2 = 0;
      for (const r of ctx.run("P5")) {
        const t = firstEvent(r.st, "intro:cook"); first = Math.max(first, t === null ? Infinity : (t - t0) / 60);
        const e = r.st.events.find((x) => /^intro:n:cook:/.test(x.ev)); end2 = Math.max(end2, e ? (e.t - t0) / 60 : Infinity);
      }
      let lo = Infinity, hi = 0;
      for (const r of ctx.run("P3")) { const c = r.st.unlockDay[PERSONAS.P3.choice]; const d = c === undefined ? Infinity : Math.floor(c / DAY) + 1; lo = Math.min(lo, d); hi = Math.max(hi, d); }
      const mm = (x) => (x === Infinity ? "届かない" : `${x.toFixed(1)}分`);
      const dd = hi === Infinity ? "開かない" : lo === hi ? `${lo}日目` : `${lo}〜${hi}日目`;
      return { value: `① ${f2(got / req)} ② ${mm(end2)} ③ ${mm(first)} ④ ${dd}`, ok: got >= 0.5 * req && got < req && end2 <= 45 && first <= 10 && lo >= 1 && hi <= 2 };
    },
  },
  {
    id: "BAL-35", axis: "章と移行",
    title: "3つ目より先の趣味は、デイリーの島民経験値で1つずつ開く（30分の型で3日目・7日目・12日目ごろ）",
    persona: "P2・P5・P4", metric: "①30分の型（デイリーあり）で3つ目・4つ目・5つ目の趣味が開く日（はじめの日を1日目と数える）②はじめての日に続けて2時間遊んでも4つ目は開かない ③1日2回だけ開く人が旅歩き Lv4（FlixBus）に届くまでの日数",
    pass: "① 3つ目 2〜4日目・4つ目 6〜8日目・5つ目 11〜13日目 ② 開かない ③ 7日以内",
    basis: "あやと（2026-12-12、J-2「1日30分遊ぶ人で、3つ目の趣味が3日目ごろ、4つ目が7日目ごろ、5つ目が12日目ごろ。デイリーの経験値が間接的に解放の条件になる」）・調査 H16（確認済み: 3つ目より先はデイリーの勲章で1日ずつ進む）。前の線（1週間で全部そろう・BAL-35 の旧の線）は置き換えた。2026-12-20 から3つ目も、導入クエストを終えたあとの島民経験値（デイリー）で届く日として測る（#1905・決定の記録 0102。導入クエストを終えた日に届くとは見ない）",
    ks: ["K-78", "K-77", "K-05", "K-06", "K-25", "K-26"],
    measure(ctx) {
      const first = PERSONAS.P2.choice, second = first === "photo" ? "gourmet" : "photo";
      const span = (h) => {
        let lo = Infinity, hi = 0;
        for (const r of ctx.run("P2")) { const u = r.st.unlockDay[h]; const d = u === undefined ? Infinity : Math.floor(u / DAY) + 1; lo = Math.min(lo, d); hi = Math.max(hi, d); }
        return [lo, hi];
      };
      const [a0, a1] = span(first), [b0, b1] = span(second), [c0, c1] = span("pet");
      const p5 = ctx.run("P5").some((r) => r.st.unlockDay[PERSONAS.P5.choice === "photo" ? "gourmet" : "photo"] !== undefined);
      let f = 0;
      for (const r of ctx.run("P4")) { const t = firstEvent(r.st, "lv:travel:4"); f = Math.max(f, t === null ? Infinity : t / DAY); }
      const dd = (lo, hi) => (hi === Infinity ? "開かない" : lo === hi ? `${lo}日目` : `${lo}〜${hi}日目`);
      return {
        value: `① 3つ目 ${dd(a0, a1)}・4つ目 ${dd(b0, b1)}・5つ目 ${dd(c0, c1)} ② ${p5 ? "開く" : "開かない"} ③ ${f === Infinity ? "届かない" : `${f.toFixed(1)}日`}`,
        ok: a0 >= 2 && a1 <= 4 && b0 >= 6 && b1 <= 8 && c0 >= 11 && c1 <= 13 && !p5 && f <= 7,
      };
    },
  },
  {
    id: "BAL-36", axis: "章と移行",
    title: "切り替えで、星とレベルが損も得もしない",
    persona: "計算", metric: "①品質の無い料理の既定の星が、Lv1 の星の中央値と上限の間か ②いまの経験値を K-62 で写したとき、いまの表と上限で読むレベルから下がる・上がる経験値の数と、写しが減る向きになる数（旅歩き・クッキング・ペット、いまの上限の先まで5ずつ）③新しい上限 ≧ いまの各趣味の上限 ④畑の区画の振り替え先に同時処理枠が無い",
    pass: "① 間にある ② どれも0・0 は 0 に写る ③ はい ④ はい",
    basis: "V-C10-7（レベルを下げない）・V-X07-1・原則8（積み上げた成果を大切に）・移行の仕様 VM-13・VM-26（K-61・K-62・K-67 の守る線）",
    ks: ["K-61", "K-62", "K-51", "K-52", "K-67", "K-71"],
    measure(ctx) {
      const k = ctx.k, s = v(k, "K-61");
      const xs = [];
      const R = rng(41);
      for (let i = 0; i < MC; i++) xs.push(cookStar(k, 1, R));
      xs.sort((a, b) => a - b);
      const med = xs[Math.floor(xs.length / 2)], cap = starCap(k, 1);
      const m = v(k, "K-62"), L51 = v(k, "K-51"), cum = L51.cum;
      const oldLevel = (xp, capL) => { let lv = 1; for (let i = 1; i < m.oldCum.length && i < capL; i++) if (xp >= m.oldCum[i]) lv = i + 1; return lv; };
      const mapXp = (xp, capL) => {
        const L = oldLevel(xp, capL), lo = m.oldCum[L - 1], hi = m.oldCum[L];
        const fr = L >= capL || hi === undefined ? m.capFraction : (xp - lo) / (hi - lo);
        const nlo = cum[L - 1], nhi = cum[L] ?? cum[L - 1];
        return nlo + Math.min(fr, 1) * (nhi - nlo);
      };
      let drops = 0, gains = 0, back = 0;
      const top = m.oldCum[m.oldCum.length - 1] + 3000;
      for (const capL of Object.values(m.oldCap)) {
        let prev = -Infinity;
        for (let xp = 0; xp <= top; xp += 5) {
          const nx = mapXp(xp, capL), nl = hobbyLevel(k, nx), ol = oldLevel(xp, capL);
          if (nl < ol) drops++;
          if (nl > ol) gains++;
          if (nx < prev - 1e-9) back++;
          prev = nx;
        }
      }
      const zero = mapXp(0, 10) === 0;
      const capOk = Object.values(m.oldCap).every((c) => L51.cap >= c);
      const f = v(k, "K-67"), farmOk = f.to !== "editSlot" && f.overflow !== "editSlot";
      return {
        value: `① 既定 ${s}（中央値 ${med}・上限 ${cap}）② 下がる ${drops}・上がる ${gains}・減る向き ${back}・0→0 ${zero ? "はい" : "いいえ"} ③ 新しい上限 ${L51.cap}・いまの上限 ${Object.values(m.oldCap).join("・")} ④ 振り替え先 ${f.to}（尽きたら ${f.overflow}）`,
        ok: s >= med && s <= cap && drops === 0 && gains === 0 && back === 0 && zero && capOk && farmOk,
      };
    },
  },

  /* ---------------- 2026-12-12 のご回答で足した制約 ---------------- */
  {
    id: "BAL-37", axis: "趣味ごとの稼ぎ",
    title: "ペットの満腹は時間で減るが、1日1回遊ぶ人は無理なく機嫌を保て、放っておいても育ちが遅くなるだけ",
    persona: "計算・P2（30日）", metric: "①満腹を保つのに要る1日の皿数 ②満腹から機嫌の線まで下がる時間 ③30分の型で、機嫌が下がっていて失ったペットの経験値の割合",
    pass: "① 2皿以下 ② 24時間以上 ③ 10% 以下",
    basis: "あやと（2026-12-12、U-04「ハートピアに倣う。病気は不要」）・調査 H15（確認済み: 満腹は時間で減り、放っておくと機嫌が下がって育ちが遅くなる。病気・家出・死は無い）・原則4（急かさない）。V-C08-5 の例外",
    ks: ["K-72", "K-18", "K-49"],
    measure(ctx) {
      const k = ctx.k, F = v(k, "K-72");
      const dishes = (24 * F.lossPerHour) / F.perDish, hours = (F.max - F.moodLine) / F.lossPerHour;
      let lost = 0;
      for (const r of ctx.run("P2")) lost = Math.max(lost, r.st.petXp ? r.st.petXpLost / r.st.petXp : 0);
      return { value: `① ${f2(dishes)}皿 ② ${hours.toFixed(1)}時間 ③ ${pct(lost)}`, ok: dishes <= 2 && hours >= 24 && lost <= 0.1 };
    },
  },
  {
    id: "BAL-38", axis: "待ちのバランス",
    title: "長く遊んでも、することが無くならない（休む時間と何もできない時間を合わせても短く、集まる素材も多い）",
    persona: "P3・P6・P6d・P6m", metric: "①1回の遊びのうち、休む場所で休んだ時間と何もできない時間の割合（回ごとの最悪）②全部開いたあとの2時間で集まる素材の数（いちばん少ない回）",
    pass: "① 20% 以下 ② 30個以上",
    basis: "あやと（2026-12-12、J-4「することがなくなる問題を見て最適解を探す」）・調査 H19（確認済み: スタミナはベッドで約8分で満タンに戻り、スタミナを使わない遊びが多いことで、することが無くなるのを避けている）",
    ks: ["K-74", "K-75", "K-12", "K-13", "K-15", "K-16"],
    measure(ctx) {
      let w = 0, media = Infinity;
      for (const n of ["P3", "P6", "P6d", "P6m"]) for (const r of ctx.run(n)) for (const m of r.sessions) w = Math.max(w, (m.idle + m.rest) / m.len);
      for (const n of ["P6", "P6d", "P6m"]) for (const r of ctx.run(n)) {
        const per = (r.st.starts.dine + r.st.starts.photo) / PERSONAS[n].days;
        media = Math.min(media, per);
      }
      return { value: `① ${pct(w)} ② ${Math.round(media)}個`, ok: w <= 0.2 && media >= 30 };
    },
  },
  {
    id: "BAL-39", axis: "趣味ごとの稼ぎ",
    title: "コンロを全部使っても、ふつうの腕前なら合図に追いつける",
    persona: "計算（ふつうの腕前）", metric: "島の発展の段ごとのコンロの台数（K-70）で同じ料理を並べたときの、1品あたりの失敗の割合（Lv1 のはじめの料理と、Lv6 で開く合図の多い料理の、いちばん悪いほう）",
    pass: "10% 以下",
    basis: "あやと（2026-12-12「コンロを3台並べて回す」）・調査 H14（確認済み: 並べすぎると合図に追いつけず焦げる。合図1回で5鍋・合図4回で4鍋まで〈中国版〉）・V-C03-4（1つ逃したら失敗）",
    ks: ["K-68", "K-69", "K-70"],
    measure(ctx) {
      const k = ctx.k, r01 = RECIPES.find((r) => r.id === v(k, "K-66").recipe);
      const hard = RECIPES.filter((r) => r.tier === 6)[0];
      let worst = 0, at = "";
      for (let tier = 0; tier < v(k, "K-70").byTier.length; tier++) {
        const n = stovesOf(k, tier);
        for (const [lv, r] of [[1, r01], [6, hard]]) {
          const fail = mc(51 + tier, MC / 8, (R) => cookBatch(k, lv, new Array(n).fill(r), 0.6, R).stars.filter((x) => !x).length / n);
          if (fail >= worst) { worst = fail; at = `${n}台・Lv${lv}`; }
        }
      }
      return { value: `${pct(worst)}（${at}）`, ok: worst <= 0.1 };
    },
  },
  {
    id: "BAL-40", axis: "デイリーの達成できること",
    title: "ゲームの「今日」が、島の記録の「今日」と食い違わない",
    persona: "計算", metric: "ゲームの日の切れ目（K-76）と、島の記録の日付の切れ目（日本時間0時）の差",
    pass: "0時間",
    basis: "運営（2026-12-12。あやとの M-1 のお問い「島は0時なのに、合わせなくてよいのか」）。島の中に日の切れ目を2つ置かない",
    ks: ["K-76"],
    measure(ctx) {
      const h = v(ctx.k, "K-76").hourJst;
      return { value: `${h}時間`, ok: h === ISLAND_DAY_HOUR_JST };
    },
  },
  {
    id: "BAL-41", axis: "編集所",
    title: "ショートの提案の付せんの特典は、1人1日1回で、貼らない人を置いていかない",
    persona: "P2 と P2st・P3 と P3st", metric: "1日に特典が付く回数・毎日貼る人（編集がぜんぶ終わる）の新しいコインの、貼らない人に対する上乗せ（30分の型の30日・2時間の型の14日）",
    pass: "1回・どちらも 10% 以下",
    basis: "あやと（2026-12-22「全短縮でいい」）・原則3（全員無料。貼るのに投げ銭は要らないが、貼らない人が遅れすぎない）。報酬の量は変えず待ちだけを終わらせる（V-B08-9）ので、差は受け取りが早まる分に留まる。10% は運営の線（広告を毎日上限まで見る人の線 25%〈BAL-05〉より小さく置く）",
    ks: ["K-73", "K-42", "K-44"],
    measure(ctx) {
      const n = v(ctx.k, "K-73").perDay;
      const gain = (a, b) => ctx.run(a).reduce((s, r) => s + inTotal(r.st), 0) / ctx.run(b).reduce((s, r) => s + inTotal(r.st), 0) - 1;
      const g = [gain("P2st", "P2"), gain("P3st", "P3")];
      return { value: `${n}回・${g.map((x) => `${x < 0 ? "" : "+"}${pct(x)}`).join("・")}`, ok: n === 1 && g.every((x) => x <= 0.1) };
    },
  },
  {
    id: "BAL-42", axis: "章と移行",
    title: "第8話は、第7話のおよそ3日後に開き、その先は4〜5日ごとに1話を足せる",
    persona: "P2", metric: "①30分の型（デイリーあり）で、第7話の導入クエストを終えてから第8話が開くまでの日数（何日後の日に開くか） ②第8話が開いてから先の、島民レベルが1つ上がる間隔（レベル7〜9。1話ぶんの報酬 K-82 を引いて数える）",
    pass: "① 2〜4日後 ② 3.5〜5.5日",
    basis: "あやと（2026-12-12、ST5「A」。1日30分の人で第7話のおよそ3日後から、4〜5日ごとに1話になる開く条件）・VS-18・VS-27・決定の記録 0107。線は「およそ3日」「4〜5日」に、種ごとの揺れ（日の切れ目で1日・半日）を足した",
    ks: ["K-78", "K-82", "K-06"],
    measure(ctx) {
      let lo = Infinity, hi = 0, perDay = 0, n = 0;
      for (const r of ctx.run("P2")) {
        const end = firstEvent(r.st, "intro:petCare"), at = firstEvent(r.st, "story:c8");
        const d = end === null || at === null ? Infinity : Math.floor(at / DAY) - Math.floor(end / DAY);
        lo = Math.min(lo, d); hi = Math.max(hi, d);
        if (at !== null) { perDay += (r.st.dailyXp - r.st.story.c8xp) / (PERSONAS.P2.days - at / DAY); n++; }
      }
      perDay /= n;
      const xp = v(ctx.k, "K-82").c8.xp;
      const gaps = [6, 7, 8].map((lv) => (ixpNeed(ctx.k, lv) - xp) / perDay);
      const g0 = Math.min(...gaps), g1 = Math.max(...gaps);
      return {
        value: `① ${hi === Infinity ? "開かない" : lo === hi ? `${lo}日後` : `${lo}〜${hi}日後`} ② ${f1(g0)}〜${f1(g1)}日`,
        ok: lo >= 2 && hi <= 4 && g0 >= 3.5 && g1 <= 5.5,
      };
    },
  },
];

/* ------------------------------------------------------------ 対照（BREAK=） */

/**
 * 制約ごとに、K の値を壊して「その制約だけ」を落とす。`apply(k)` は写しを書き換える。
 * `kind`: 値 = 遊びの値を壊す（本物の対照）／線 = 合格線（K-64 など）を壊す（測りが効いているかの対照）
 */
export const BREAKS = {
  "BAL-01": { kind: "線", note: "K-64 の idleMax を -0.01 に（2時間の型の測りが効いているか）", apply: (k) => { k["K-64"].value.idleMax = -0.01; } },
  "BAL-02": { kind: "値", alsoFails: ["BAL-01", "BAL-04"], note: "K-09 揺する・掘るの戻りを 18分に（2026-12-23 に料理の1品を短くしてから〈K-68〉、30分では BAL-38 まで落ちるので弱めた。それまでは 30分）（拾う食材が尽きたあと、揺するで手が埋まらない）。2026-12-13 に物語で開く2レシピを試算に入れてから、40分では BAL-01 も一緒に落ちるようになったので、狙いの1つだけが落ちる 30分に替えた。2026-12-16 に試算を本物の採集（食材は入れ替えがきかない）に直してから、導入クエストの料理の課題のあいだは揺する・掘る（オリーブ）と食べてから揺するで手を埋めるので、揺するを遅らせると同じ課題の 30分の型（BAL-04）と2時間の型（BAL-01）の待ちも一緒に増える（10分でも BAL-02 70秒・BAL-04 6.4%）。3つは同じ待ちを長さ・割合で見ているので、結びつきとして申告した", apply: (k) => { k["K-09"].value.shakeMin = 18; } },
  "BAL-03": { kind: "値", note: "K-16 撮影の機会の戻りを 12分に。2026-12-25 に、店を時刻表にして〈決定の記録 0150〉12分では BAL-35 も落ちたので 10分に弱めたが、珍品の売り〈0141〉と合わせてからは反対に 10分で BAL-35 が落ち、12分では落ちないので戻した", apply: (k) => { k["K-16"].value.recoverMin = 12; } },
  "BAL-04": { kind: "線", note: "K-64 の idleMaxShort を -0.01 に（5分・30分の型の測りが効いているか）", apply: (k) => { k["K-64"].value.idleMaxShort = -0.01; } },
  "BAL-05": { kind: "値", note: "K-65 広告の1日の回数を 30 に", apply: (k) => { k["K-65"].value.adPerDay = 30; } },
  "BAL-06": { kind: "値", note: "K-63 を 500回に（2026-12-22 までの値）", apply: (k) => { k["K-63"].value = 500; } },
  "BAL-07": { kind: "値", note: "K-08 出ている採集の場所を、いつも全部にする（採集だけを回す人が旅より得になる）。2026-12-12 の並べたコンロと旅歩きの上乗せが重なり、拾う採集の戻りを縮める壊し方は BAL-25 ③ も落とすようになり、旅の持ち帰りを半分にする壊し方は 2026-12-13 に物語で開く2レシピを入れてから BAL-04 も一緒に落ちるようになったので、採集の側を太らせる形に替えた。2026-12-16 に拾う採集の戻りを 9分にしてから（K-09）、全部にすると BAL-25 ③ も落ちるようになったので 0.9 に、2026-12-23 に試算の中身をゲームの表にそろえてから 0.9 では BAL-26 も、道の秒を合わせてから 0.85 では BAL-35 も落ちるので 0.82 にした", apply: (k) => { k["K-08"].value.activeShare = 0.82; } },
  "BAL-08": { kind: "値", alsoFails: ["BAL-35"], note: "K-22 ミニ旅行のコインを 250 に（いちばん短い旅が、1分あたりバスより得になる）。2026-12-13 に物語で開く2レシピを入れてから、バスの持ち帰りを減らす壊し方では BAL-02・BAL-04 も一緒に落ちるようになったので、反対の側（ミニ旅行を太らせる）から壊す形に替えた。BAL-35 も一緒に落ちる（2026-12-25 に店を時刻表にしてから、5つ目の趣味が開くのは線の端の11日目で、旅のコインが増えると1日早まる）", apply: (k) => { k["K-22"].value.coins.mini = 250; } },
  "BAL-09": { kind: "値", note: "K-22 後の都市ほど量を 5% ずつ増やす", apply: (k) => { k["K-22"].value.citySizeStep = 0.05; } },
  "BAL-10": { kind: "値", alsoFails: ["BAL-12"], note: "K-54 星5 の倍率を 3.8 に（星5 の料理が、材料を売店で買った値を超える）。前は K-57 基本の食材の販売値を 13 にしていたが、2026-12-16 に料理の売値（K-56）を 1.1 にしてから落ちなくなり、販売値をさらに下げると BAL-11 が先に落ちるので、料理の側から壊す形に替えた。BAL-12 も一緒に落ちる（2026-12-25 に店を時刻表にしてから、いちばん偏る型の割合が線の端の 49.4% で、星5 の写真の値打ちが上がると5割を超える）", apply: (k) => { k["K-54"].value = [1, 1.25, 1.5, 2, 3.8]; } },
  "BAL-11": { kind: "値", note: "K-58 手数料を 0 に", apply: (k) => { k["K-58"].value.fee = 0; } },
  "BAL-12": { kind: "値", alsoFails: ["BAL-15"], note: "K-45 写真の編集の基礎を 26 に・K-22 の旅のコインを3割減らす（名所写真家の割合が5割を超える）。BAL-15 も一緒に落ちる（写真の1分の稼ぎが外食の2倍を超えるため。外食の1問を 16.7秒に延ばしてから結びついた）。2026-12-13 に物語で開く2レシピを入れてから、25・1割減では 48.8% で5割に届かなくなったので強めた。写真の側だけを太らせると BAL-15・BAL-16 が、旅の側だけを細らせると BAL-07 が先に落ちるので、2つを組んで壊す。2026-12-16 に拾う採集の戻りを 9分にしてから（K-09）、徒歩の旅のコインまで減らすと BAL-07 も落ちるので、減らすのはバス・ミニ旅行・FlixBus だけにした", apply: (k) => { k["K-45"].value.base.photo = 26; for (const x of ["bus", "mini", "flix"]) k["K-22"].value.coins[x] = Math.round(k["K-22"].value.coins[x] * 0.7); } },
  "BAL-13": { kind: "値", alsoFails: ["BAL-12"], note: "K-33 レシピと K-47 ペットの値段を 1/4 に（2026-12-25 に店を時刻表にしてから、1/10 では BAL-35 も落ちるので弱めた）。BAL-12 も一緒に落ちる（趣味が早く育ち、長く遊ぶ人の撮影が5割を超える）。1/10 では BAL-25 も落ちた（2026-12-20 に導入クエストの料理を10回にしてから〈決定の記録 0102〉、30分の型が自由に遊び始めるのが早まり、レシピが安いと趣味の Lv6 に 6.9日で届くため）", apply: (k) => { k["K-33"].value.byTier = k["K-33"].value.byTier.map((x) => x / 4); k["K-47"].value.byOrder = k["K-47"].value.byOrder.map((x) => x / 4); } },
  "BAL-14": { kind: "値", alsoFails: ["BAL-42"], note: "K-47 はじめのペットを 4000 に。BAL-42 も一緒に落ちる（ペットを迎えるのが遅れて第7話の終わりが延び、その間に島民レベルが第8話に届く）。2026-12-16 に試算を本物の採集に直してから、6000 ではペットを迎えない分ほかの趣味が伸び、BAL-25 ④ も落ちる（いちばん早い趣味 88.9日）ようになったので 4000 にした", apply: (k) => { k["K-47"].value.byOrder[0] = 4000; } },
  "BAL-15": { kind: "値", alsoFails: ["BAL-02"], note: "K-70 はじめの島のコンロを 5台に（2026-12-23 に料理の1品を短くしてから〈K-68〉、8台では、入れ終わる前にはじめの合図が出て BAL-39 まで落ちるので 6台に、2026-12-25 に店の時刻表〈決定の記録 0150〉と珍品の売り〈0141〉を合わせてから、6台では BAL-43 の間の日が線の端の 14日にかかるので 5台に弱めた。はじめは 8台）（クッキングが1分あたり稼ぎすぎる）。BAL-02 との結びつきを申告している（導入クエストの料理の課題の案内は、コンロの台数ぶんの材料がそろうまで採集を指す〈`now.ts` の dishShort〉ので、8台ぶんを待つあいだ手が止まりうる。2026-12-16 に試算を本物の採集に直したときに申告した。決定の記録 0094 のあとの実行では BAL-02 は 30秒のままで、一緒には落ちない）", apply: (k) => { k["K-70"].value.byTier[0] = 5; } },
  "BAL-16": { kind: "値", alsoFails: ["BAL-29"], note: "K-15 の枠を、ティラナの通り 3.3分・ほかの2つ 5.5分に・開く長さを 1.5〜2.5分に（店が次々に出て、外食の上限が時間だけで決まる）。BAL-29 も一緒に落ちる（待たずに次の店へ入れるので、なに食べよで早める得が無くなる）。2026-12-25 に店の時刻表〈決定の記録 0150〉と珍品の売り〈0141〉を合わせてから、ふつうに遊ぶ人の稼ぎが増え、3.7分・6.1分では ①が 1.25 で落ちなくなったので強めた（①は 1.40）", apply: (k) => { Object.assign(k["K-15"].value, { slotMin: { s1: 3.3, s2: 5.5, s3: 5.5 }, openMin: [1.5, 2.5], gapSec: 60 }); } },
  "BAL-17": { kind: "値", alsoFails: ["BAL-12", "BAL-16"], note: "K-57 地域の素材の買い取りを 60・K-22 徒歩とバスのコインを 5・15 に（1日2回だけ開く人だけが得をする）。BAL-12 との結びつきを申告している（地域の素材の買い取りが上がり、30分の型の稼ぎの中で旅の割合が5割を超えるため。旅歩きの上乗せ（levelBonus）と、外食の1問を 16.7秒に延ばしたのが重なった 2026-12-12 の値で一緒に落ちた。2026-12-13 の実行から後は一緒には落ちず、決定の記録 0094 のあとの実行の BAL-12 は最大 42.0%）。2026-12-25 に島の中の遊び（決定の記録 0135）と名指しの依頼（0126）を合わせて歩く秒と1品の秒が替わり、40 では1日2回だけ開く人が 0.89 に留まり壊れなくなったので 55 に、店を時刻表にしてから 55 では BAL-43 の間の日が線の端にかかるので 60 にした。BAL-16 も一緒に落ちる（2時間の型の1時間の稼ぎが下がり、外食だけの人との比が上がる）", apply: (k) => { k["K-57"].value.buyback.regional = 60; k["K-22"].value.coins.walk = 5; k["K-22"].value.coins.bus = 15; } },
  "BAL-18": { kind: "値", note: "K-49 元気を使わない世話の経験値を 1〜2 に", apply: (k) => { Object.assign(k["K-49"].value.xp, { pet: 1, feed: 2, bath: 2, walk: 2 }); } },
  "BAL-19": { kind: "値", note: "K-44 編集1本の基礎を 25分に。2026-12-25 に店を時刻表にしてから、30分では BAL-12 も落ちるので弱めた", apply: (k) => { k["K-44"].value.baseMin = 25; } },
  "BAL-20": { kind: "値", note: "K-44 美食家のレベルでの短縮を Lv ごと 2% に。2026-12-25 に店を時刻表にしてから、1% では BAL-12 も落ちるので弱めた", apply: (k) => { k["K-44"].value.cutPerLevel = 0.02; } },
  "BAL-21": { kind: "値", note: "K-46 直接売る値を編集の 0.8 に", apply: (k) => { k["K-46"].value.directShare = 0.8; } },
  "BAL-22": { kind: "値", alsoFails: ["BAL-15", "BAL-12"], note: "K-40 星の出方を 星5 に寄せる（2026-12-16 に、もっと寄せると BAL-25 ④ も落ちるようになったので、少し弱めた）。BAL-15 との結びつきを申告している（写真の星が上がると写真の1分の稼ぎが上がる。2026-12-17 にはじめのコンロを1台にしてから、Lv6 でいちばん稼ぎの小さい趣味がクッキングになり、写真がその2倍を超えるため。星5 を 53% まで弱めても一緒に落ちる。決定の記録 0097）。2026-12-25 に島の中の遊び（決定の記録 0135）と名指しの依頼（0126）を合わせて歩く秒と1品の秒が替わり、星5 を 53% まで寄せると写真が稼ぎの半分を超えて BAL-12 まで落ちるので、狙いの1つだけが落ちる所まで弱めた。BAL-12 も一緒に落ちる（2026-12-25 に店を時刻表にしてから、撮影の割合が線の端の 49.4% で、写真の星が上がると5割を超える）", apply: (k) => { k["K-40"].value.starDist = [0.15, 0.25, 0.25, 0.2, 0.15]; } },
  "BAL-23": { kind: "値", note: "K-39 後に建った名所ほど出やすく（1つごと +50%）", apply: (k) => { k["K-39"].value.newerWeightBonus = 0.5; } },
  "BAL-24": { kind: "値", note: "K-37 珍しい店をひと回りに 0枚に（珍しい料理の店が、いつまでも現れない）", apply: (k) => { for (const c of Object.values(k["K-37"].value.cards)) c.rare = 0; } },
  "BAL-25": { kind: "値", alsoFails: ["BAL-29"], note: "K-54 星の倍率を 1・1.2・1.45・1.7・1.95 に（星5 が星1 の2倍に届かない）。2026-12-25 に島の中の遊び（決定の記録 0135）と名指しの依頼（0126）を合わせて歩く秒と1品の秒が替わり、まん中の段が 1.25・1.5・1.75 では BAL-26 が線の端（62.1%）にかかるので、まん中だけ下げた。BAL-29 も一緒に落ちる（写真の基礎を 14 にしてから、星の倍率が下がるとオーディオガイドの得が 0.6 を割る）", apply: (k) => { k["K-54"].value = [1, 1.2, 1.45, 1.7, 1.95]; } },
  "BAL-26": { kind: "値", note: "K-52 星5 の段を Lv11（届かない）に", apply: (k) => { k["K-52"].value.capByLevel = [[1, 3], [4, 4], [11, 5]]; } },
  "BAL-27": { kind: "値", note: "K-13 スタミナの戻りを 1点 190秒に。2026-12-25 に店を時刻表にしてから、200秒では BAL-12・BAL-43 も落ちるので弱めた", apply: (k) => { k["K-13"].value.secPerPoint = 190; } },
  "BAL-28": { kind: "値", alsoFails: ["BAL-02", "BAL-12"], note: "K-12 揺するのスタミナを 7 に（2026-12-25 までは 8。7 では BAL-44 も落ちていたため。2026-12-25 に店の時刻表〈決定の記録 0150〉と珍品の売り〈0141〉を合わせてから、7 で BAL-44 は落ちず、8 では BAL-43 の間の日が線の端の 14日にかかるので 7 に戻した）。BAL-02・BAL-12 も一緒に落ちる（2026-12-25 に店を時刻表にしてから、揺するが安いと食事と撮影に回るスタミナの配分が替わり、レシピが1つの日の待ちが 75〜90秒になる）", apply: (k) => { k["K-12"].value.shake = 7; } },
  "BAL-29": { kind: "値", note: "K-19 オーディオガイドを 1000 に", apply: (k) => { k["K-19"].value.audioGuide = 1000; } },
  "BAL-45": { kind: "値", note: "K-57 珍品の買い取り値を 450 に（②が2割を超える）。①の側から壊す（スペリーブの値段・倍率を動かす）と、同じ値を見る BAL-29 も一緒に落ちるので、②の側から壊す", apply: (k) => { k["K-57"].value.buyback.rare = 450; } },
  "BAL-30": { kind: "値", alsoFails: ["BAL-44"], note: "K-07 撮影の依頼の量を 6〜8 回に（1件が10分を超える）。BAL-44 も一緒に落ちる（同じ K-07 の時間の線を、実際に追いきった分で測っているため）", apply: (k) => { k["K-07"].value.types.photo = [6, 8]; } },
  "BAL-31": { kind: "値", note: "K-06 デイリー1件のコインを 95 に。2026-12-13 に物語で開く2レシピを入れてから、70 では BAL-02 も一緒に落ちるようになったので、BAL-02 に響かない 100 に、2026-12-23 に 100 では BAL-42（第8話が開く日）も落ちるようになったので 95 に替えた", apply: (k) => { k["K-06"].value.coins = 95; } },
  "BAL-32": { kind: "値", alsoFails: ["BAL-43"], note: "K-59 人数の係数を 2.2 に（条件が人数の2.2乗で増え、5人の島で旅枠2 と枠3 が14日で開かない）。名所の量は人数に比例で固定（K-85）なので、はじめの名所の日は動かない。BAL-43 も一緒に落ちる（施設が遅れて旅と編集の回数が減り、名所の8軒目も線より遅れる）", apply: (k) => { k["K-59"].value.alpha = 2.2; } },
  "BAL-33": { kind: "値", note: "K-60 計画の基準を全部 1/10 に（2026-12-25 までは 1/20。K-85 の段の量と合わせると BAL-43 まで落ちるので弱めた）", apply: (k) => { for (const p of k["K-60"].value.projects) p.base /= 10; } },
  "BAL-34": { kind: "値", alsoFails: ["BAL-02", "BAL-04"], note: "K-77 料理の回数の手順を 22回に（はじめは 25回。2026-12-25 に店の時刻表〈決定の記録 0150〉と珍品の売り〈0141〉を合わせてから、23回では BAL-43 の間の日が線の端の 14日にかかる。導入クエストが長く、はじめての日の2時間で段2 を終えるのに45分を超える）。2026-12-20 に線を「導入クエストは短く終わり、3つ目は島民経験値で届く」に改めたので（決定の記録 0102）、導入クエストの長さの側から壊す形に替えた。BAL-02・BAL-04 との結びつきを申告している（2026-12-25 に島の中の遊び（決定の記録 0135）と名指しの依頼（0126）を合わせて歩く秒と1品の秒が替わり、料理の課題が長いほど、コンロの台数ぶんの材料がそろうまでの待ちが何度も来て、5分の型の手が止まる。17回〜24回のどこでも一緒に落ちる。素の回数では落ちない）", apply: (k) => { k["K-77"].value.find((s) => /^n:cook:\d+$/.test(s.ev)).ev = "n:cook:22"; } },
  "BAL-35": { kind: "値", alsoFails: ["BAL-42"], note: "K-06 デイリー1件の島民経験値を 50 に（60 では BAL-37 の割合も、2026-12-25 に店を時刻表にしてから 55 では BAL-02・BAL-04 も落ちる。4つ目・5つ目が早く開きすぎる）。BAL-42 も一緒に落ちる（第8話が開く日と、その先の間隔も、同じデイリーの島民経験値で決まる）", apply: (k) => { k["K-06"].value.xp = 50; } },
  "BAL-36": { kind: "値", note: "K-61 既定の星を 4 に", apply: (k) => { k["K-61"].value = 4; } },
  "BAL-37": { kind: "値", note: "K-72 満腹の減りを1時間 8 に", apply: (k) => { k["K-72"].value.lossPerHour = 8; } },
  "BAL-38": { kind: "値", alsoFails: ["BAL-16", "BAL-01", "BAL-02", "BAL-04", "BAL-12", "BAL-35", "BAL-43"], note: "K-14 料理の回復を食材1つ 1 に（スタミナが尽き、2時間で集まる素材が減る）。BAL-01 も一緒に落ちる（2026-12-23 に料理の1品を短くしてから〈K-68〉、材料が早く料理になり、2時間の型も同じ待ちを受ける）。BAL-16 も一緒に落ちる（2時間の型の1時間の稼ぎが下がり、外食の上限の比が上がるため）。BAL-02・BAL-04 も一緒に落ちる（導入クエストの料理の課題のあいだは、作った料理を食べてから揺する・掘るで手を埋めるので、回復が細ると手が止まる。2026-12-16 に試算を本物の採集に直してから結びついた）。BAL-35 も一緒に落ちる（この壊し方では5つ目の趣味が1日ほど早く開く。前から 11〜12日目に早まっていて、2026-12-23 に採集の置き場を動かして 10〜11日目になり、線の下の端 11日目を越えた。素の値は 12日目で線の内）。BAL-43 も一緒に落ちる（スタミナが尽きて遊びの回数が減り、名所の8軒目が線より遅れる）。BAL-12 も一緒に落ちる（2026-12-25 に珍品を売れるようにしてから〈決定の記録 0141〉。スタミナが尽きて、稼ぎが1つの趣味に寄る。いちばん大きい趣味が 51.0%）", apply: (k) => { k["K-14"].value.perIngredient = 1; } },
  "BAL-39": { kind: "値", note: "K-68 Lv6 のレシピの合図を 11 に（10 はハートピアの Lv11 の数。10 では 2026-12-25 に店を時刻表にしてから BAL-43 の間の日が線の端の 14日にかかる。並べた台数で追いつけない）", apply: (k) => { k["K-68"].value.signalsByLevel[5] = 11; } },
  "BAL-40": { kind: "値", note: "K-76 日の切れ目を 4時に（いまの島のくらしの形）", apply: (k) => { k["K-76"].value.hourJst = 4; } },
  "BAL-43": { kind: "値", note: "K-85 段の量を全部 1.5 倍に（7人の8軒目が33日を超える）", apply: (k) => { k["K-85"].value.step = k["K-85"].value.step.map((x) => x * 1.5); } },
  "BAL-46": { kind: "値", note: "K-15 の開く長さを 8〜9分に（次の店が来るまで開いたまま。常に開いている街に戻る。2026-12-25 に店の時刻表〈決定の記録 0150〉と珍品の売り〈0141〉を合わせてから、8〜10分では BAL-43 の間の日も線を越えるので弱めた）", apply: (k) => { k["K-15"].value.openMin = [8, 9]; } },
  "BAL-47": { kind: "値", alsoFails: ["BAL-12"], note: "K-15 の枠を、ティラナの通りだけ 8.5分に。BAL-12 も一緒に落ちる（食事が減って、長く遊ぶ人の稼ぎが撮影に寄る）", apply: (k) => { k["K-15"].value.slotMin.s1 = 8.5; } },
  "BAL-48": { kind: "値", alsoFails: ["BAL-03", "BAL-47"], note: "K-37 ティラナの通りのひと回りを、スフラキ 4枚・スープ 5枚に。BAL-03・BAL-47 も一緒に落ちる（レシピが1つの人の入れる店が減るのを、待ちの長さ・会えない回・続けて断られる数の3つの側から見ているため）", apply: (k) => { Object.assign(k["K-37"].value.cards.s1, { common: 4, uncommon: 5 }); } },
  "BAL-49": { kind: "値", note: "K-15 の枠を、スコピエの通りだけ 12分に（ひと回りが96分になり、24時間にちょうど15回で、毎日同じ時刻に同じ番が来る）", apply: (k) => { k["K-15"].value.slotMin.s2 = 12; } },
  "BAL-44": { kind: "値", alsoFails: ["BAL-12", "BAL-43"], note: "K-07 料理の依頼を同じ料理3皿に（旅の素材が1皿ぶんしか無い日に終えられない）。BAL-12・BAL-43 も一緒に落ちる（2026-12-25 に店を時刻表にしてから、依頼を終えられない日が出て、撮影に寄り、名所の点が遅れる）", apply: (k) => { k["K-07"].value.types.cook = [3, 3]; } },
  "BAL-42": { kind: "値", note: "K-78 Lv5→6 を前の 1100 に戻す（第8話が第7話の6〜7日後になる）", apply: (k) => { k["K-78"].value.need[4] = 1100; } },
  "BAL-41": { kind: "値", note: "K-73 特典の付く付せんを1日3回に", apply: (k) => { k["K-73"].value.perDay = 3; } },
};

/** 素の値で、全部の制約を測り終えた入れ物（対照と範囲の端が、変わらない回を使い回すための `base`） */
export function plainCtx() {
  const ctx = makeCtx(cloneK(), { isleSeeds: QUICK_SEEDS });
  for (const c of CHECKS) c.measure(ctx);
  return ctx;
}
/** 速く見る回（`evaluate` の `quick`）の、島を回す種 */
const QUICK_SEEDS = [1];

/**
 * 制約を全部測る。`quick` は、値を壊して「どれが落ちるか」だけを見る回（対照49本・範囲の端）で、島を回す種を1つにする
 * （島は1回で60人ぶんを42日回す。素の値はいつも種2つで測る）。`base` は `plainCtx()`
 */
export function evaluate(k, quick = false, base = null) {
  const ctx = makeCtx(k, { base, ...(quick ? { isleSeeds: QUICK_SEEDS } : {}) });
  return CHECKS.map((c) => {
    let r;
    try { r = c.measure(ctx); } catch (e) { r = { value: `測れない: ${e.message}`, ok: false }; }
    return { id: c.id, axis: c.axis, letter: c.letter ?? "", title: c.title, persona: c.persona, metric: c.metric, pass: c.pass, value: r.value, ok: r.ok };
  });
}

/**
 * 対照を1つ回す。合格 = 狙った制約が落ち、ほかに落ちたのが `alsoFails`（申告した結びつき）だけ。
 * 素の状態で落ちている制約は数えない（素で落ちているものは 3章に書く）。`base` は `plainCtx()`
 */
export function runBreak(id, baseFails = new Set(), base = null) {
  const b = BREAKS[id];
  const k = cloneK();
  b.apply(k);
  const res = evaluate(k, true, base);
  const newly = res.filter((r) => !r.ok && !baseFails.has(r.id)).map((r) => r.id);
  const target = res.find((r) => r.id === id);
  const extra = newly.filter((x) => x !== id);
  const allowed = new Set(b.alsoFails ?? []);
  const ok = !target.ok && extra.every((x) => allowed.has(x));
  return { id, kind: b.kind, note: b.note, ok, targetFailed: !target.ok, extra, value: target.value };
}
