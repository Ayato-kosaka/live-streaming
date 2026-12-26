/**
 * **共同クエストの試算**: 遊ぶ人たちの遊びの控え（`sim.mjs` の `st.log`。時刻・種類・対象）を時刻の順に流し、施設の段と
 * 名所がいつ開くかを出す（決定の記録 0126）。
 *
 * - 施設（旅枠・コンロ・同時処理枠）: 種類ごとに1つずつ。条件は 基準 × 人数^α（K-60・K-59）、超えた分は次の段へ
 * - 名所: K-85 の `parallel` 軒が同時に進む。遊び1回は、建設中の全部の軒に `unit` 点、効くものなら `like` 倍入る。1軒の量は
 *   「建設中のほかの軒の残りの最大 ＋ 5 × `step` × 人数」。建ったら、並びの次の1軒を置く
 * - 人が減った島は、施設も名所も、残りだけをいまの人数の比で軽くする（増えても重くしない）
 * - 開いた施設と名所は、遊ぶ人の側に戻す（旅枠が増えれば旅も増え、名所が建てば撮れる）。控えと島を2度ずつ回して合わせる
 *
 * 式は実装（`functions/src/game/v4/coop.ts` の `step4`）を写さず、ここで別に書く。`game_v4_coop_selftest.mjs` の CO-6 が、
 * 同じ遊びを実装に流して、開く日が同じになるかを見る。
 */

import { v } from "./k.mjs";
import { LANDMARKS } from "./content.mjs";
import { simulate, DAY } from "./sim.mjs";

/** 島の人数と、型の混ざり方（数値の仕様 0章） */
export const COMMUNITIES = {
  small: { n: 5, mix: { P1: 1, P2: 2, P3: 1, P4: 1 } },
  seven: { n: 7, mix: { P1: 2, P2: 3, P3: 1, P4: 1 } },
  solo: { n: 1, mix: { P2: 1 } },
  thirty: { n: 30, mix: { P1: 9, P2: 9, P3: 4, P4: 8 } },
  large: { n: 200, mix: { P1: 60, P2: 60, P3: 30, P4: 50 } },
  /* 人が減る島（はじめだけ大勢が来て、`then.day` 日目から少ない人数に落ち着く）。名所の量は建て始めの人数で決まるので、
     何もしなければ、残った人が前の人数の量を背負って止まる */
  fade: { n: 20, mix: { P1: 6, P2: 6, P3: 3, P4: 5 }, then: { day: 7, n: 3, mix: { P1: 1, P2: 1, P4: 1 } } },
};
/** 人数に数える間（直近7日に遊んだ人。遊ぶのをやめても、この間は人数に残る） */
const ACTIVE_DAYS = 7;

const SEEDS = [1, 2];
const FACILITY = { tripSlot: "trip", stove: "cook", editSlot: "edit" };

/** 遊び1回が、その名所に効くか（食材・街・料理・お店の料理は名所の表、撮影と写真の編集は4軒前の名所） */
export function hot(mark, e) {
  if (e.k === "photo") return mark.shot === `l:${e.id}`;
  if (e.k === "edit") return mark.likes.includes(`o:${e.id}`) || mark.shot === `l:${e.id}`;
  const head = { gather: "m:", trip: "t:", cook: "d:", dine: "o:" }[e.k];
  return mark.likes.includes(head + e.id);
}

/**
 * 遊びの並び（時刻の順。`w` は同じ遊びをした人の数）を島に流す。
 * @param {object} k K
 * @param {{t: number, k: string, id: string, w: number}[]} log 遊び
 * @param {number | ((t: number) => number)} crowd 人数（減る島は、時刻から引く関数）
 * @return {{marks: {id: string, at: number}[], facilities: {id: string, kind: string, at: number}[], tail: object}} 開いた時刻（秒）
 */
export function build(k, log, crowd) {
  const q = v(k, "K-85"), alpha = v(k, "K-59").alpha;
  const at = typeof crowd === "function" ? crowd : () => crowd;
  let n = at(0);
  const point = q.unit.cook;
  const marks = [], facilities = [], on = [];
  let next = 0, carry = 0;
  /* 計画1つの量（始めたときの人数で決める。人が減ったら残りだけを軽くする） */
  const goal = (f) => { if (f.list.length) f.need = f.list[0].base * Math.pow(n, alpha); };
  const place = () => {
    while (on.length < q.parallel && next < LANDMARKS.length) {
      const left = Math.max(0, ...on.map((w) => w.need - w.n));
      on.push({ m: LANDMARKS[next], n: carry, need: left + point * q.step[Math.min(next, q.step.length - 1)] * n });
      carry = 0; next++;
    }
  };
  place();
  const rows = Object.entries(FACILITY).map(([kind, by]) =>
    ({ kind, by, have: 0, list: v(k, "K-60").projects.filter((p) => p.kind === kind) }));
  rows.forEach(goal);
  for (const e of log) {
    /* 順は実装のまとめ（`step4`）と同じ: 遊びを足す → 人が減っていれば残りを軽くする → 届いたものを開く。先に軽くすると、その1回の分だけ
       量がずれて、開く日が1回早くなっていた（2026-12-23） */
    for (const f of rows) if (f.by === e.k) f.have += e.w;
    for (const w of on) w.n += e.w * q.unit[e.k] * (hot(w.m, e) ? q.like : 1);
    const now = at(e.t);
    if (now < n) {
      const ease = (have, need) => have + Math.ceil(Math.max(0, need - have) * now / n - 1e-6);
      for (const f of rows) f.need = ease(f.have, f.need);
      for (const w of on) w.need = ease(w.n, w.need);
    }
    n = now;
    for (const f of rows) {
      while (f.list.length && f.have >= f.need) {
        const p = f.list.shift();
        f.have -= f.need;
        goal(f);
        facilities.push({ id: p.id, kind: f.kind, at: e.t });
      }
    }
    for (;;) {
      const i = on.findIndex((w) => w.n >= w.need);
      if (i < 0) break;
      const [w] = on.splice(i, 1);
      marks.push({ id: w.m.id, at: e.t });
      carry += w.n - w.need;
      place();
    }
  }
  return { marks, facilities, on };
}

/** 開いた時刻から、その時の島（`sim.mjs` の `persona.islandAt`） */
const islandAt = (b, k) => (t) => {
  const n = (kind) => b.facilities.filter((x) => x.kind === kind && x.at <= t).length;
  return { built: b.marks.filter((x) => x.at <= t).map((x) => x.id), tripSlots: 1 + n("tripSlot"), stoveTier: n("stove"),
    editSlots: v(k, "K-43").initial + n("editSlot") };
};

/**
 * 1つの島を回す。
 * @param {object} k K
 * @param {object} personas 型の表（`checks.mjs` の `PERSONAS`）
 * @param {{n: number, mix: object}} com 島
 * @param {{days: number, passes?: number, from?: object, seeds?: number[], logOf?: Function}} o 日数・合わせる回数・はじめに使う島・種。
 *   `logOf(name, play)` は、1人ぶんの遊びの控えを出す所。遊びは「型・種・日数・施設と名所が開いた時刻」だけで決まり、
 *   人数にはよらない（人数は `build` が重みで数える）ので、同じ名前の控えは使い回せる（`checks.mjs` の `makeCtx`）
 * @return {object} `build` の答え（`log` に、最後の回の遊び）
 */
export function community(k, personas, com, { days, passes = 2, from = null, seeds = SEEDS, logOf = (_, play) => play(k) }) {
  let b = from ?? { marks: [], facilities: [] }, log = [];
  const { then } = com;
  const stays = (name, t) => (then && t >= then.day * DAY ? then.mix[name] ?? 0 : com.mix[name]);
  const crowd = (t) => (then && t >= (then.day + ACTIVE_DAYS) * DAY ? then.n : com.n);
  for (let i = 0; i < passes; i++) {
    log = [];
    const isle = b, opened = JSON.stringify([days, b.marks, b.facilities]);
    for (const name of Object.keys(com.mix)) {
      for (const s of seeds) {
        const plays = logOf(`${name}:${s}:${opened}`, (kk) =>
          simulate(kk, { ...personas[name], days, islandAt: islandAt(isle, kk) }, s * 13 + name.charCodeAt(1)).st.log);
        for (const e of plays) if (stays(name, e.t) > 0) log.push({ ...e, w: stays(name, e.t) / seeds.length });
      }
    }
    log.sort((x, y) => x.t - y.t);
    b = build(k, log, crowd);
  }
  return { ...b, log, crowd };
}

/** 開いた時刻の表（計画の id → 日。名所は `名所1`〜。開かなければ無限） */
export function daysOf(k, b) {
  const out = {};
  for (const p of v(k, "K-60").projects) if (p.kind !== "landmark") out[p.id] = (b.facilities.find((x) => x.id === p.id)?.at ?? Infinity) / DAY;
  LANDMARKS.forEach((_, i) => { out[`名所${i + 1}`] = (b.marks[i]?.at ?? Infinity) / DAY; });
  return out;
}

/** 次の名所が建つまでの最長（日。はじめの1軒までと、測った日数の終わりまで建たなかった間も数える） */
export function longestGap(b, days) {
  const at = [0, ...b.marks.map((x) => x.at / DAY)];
  if (b.marks.length < LANDMARKS.length) at.push(days);
  return Math.max(...at.slice(1).map((x, i) => x - at[i]));
}
