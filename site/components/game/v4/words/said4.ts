/**
 * **聞いた話・会った人・さっきの出来事の、端末の記録**（`ayato-words4`）。
 *
 * - 利用者ごとに分ける（1台を2人で使っても混ざらない）。口の書類には足さない
 * - 上限: 聞いた話 400・出来事 20・会った人はきょうの分だけ。古い順に捨てる。保存は 14 KB まで
 * - **読めない・書けない端末でも会話は出る**（そのページのあいだだけ、メモリで覚える）
 */

import type { Ev4, Ev4Kind, Rec4 } from "./pick4";

/** 記録の鍵の頭。うしろに利用者ごとの字が付く */
export const KEY4 = "ayato-words4";
export const MAX_SAID4 = 400;
export const MAX_EV4 = 20;
/** 保存する字の上限（UTF-8 のバイト） */
export const MAX_BYTES4 = 14 * 1024;
/** 「久しぶり」と言う、あいた日の数 */
export const AWAY_DAYS4 = 3;

const EVS: readonly Ev4Kind[] = ["trip", "dish", "built", "away", "burned"];

export const emptyRec4 = (): Rec4 => ({ v: 1, said: {}, met: {}, ev: [] });

/** 端末の置き場のうち、ここが使う口だけ */
export type Store4 = Pick<Storage, "getItem" | "setItem">;

/** 置き場（使えない端末では null。触るだけで投げる端末がある） */
function store(): Store4 | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});

/**
 * 保存した字を記録に直す。形の合わない所だけを捨てる（全部は捨てない）。
 * @param raw 保存した字
 * @return 記録
 */
export function parse4(raw: string | null): Rec4 {
  let j: unknown = null;
  try {
    j = raw ? JSON.parse(raw) : null;
  } catch {
    j = null;
  }
  const r = obj(j);
  const out = emptyRec4();
  if (r.v !== 1) return out;
  for (const [id, d] of Object.entries(obj(r.said))) if (num(d)) out.said[id] = d;
  for (const [who, m] of Object.entries(obj(r.met))) {
    const o = obj(m);
    if (num(o.d) && num(o.n) && num(o.at)) out.met[who] = { d: o.d, n: o.n, at: o.at };
  }
  if (Array.isArray(r.ev)) {
    for (const e of r.ev) {
      const o = obj(e);
      if (!EVS.includes(o.k as Ev4Kind) || typeof o.arg !== "string" || !num(o.d)) continue;
      const by = Array.isArray(o.by) ? o.by.filter((s): s is string => typeof s === "string") : [];
      out.ev.push({ k: o.k as Ev4Kind, arg: o.arg, d: o.d, ...(by.length ? { by } : {}) });
    }
  }
  if (num(r.last)) out.last = r.last;
  return out;
}

const bytes = (s: string) => new TextEncoder().encode(s).length;

/**
 * 上限まで捨てる。会った人はきょうの分だけ残し、聞いた話は日の古い順に捨てる。
 * @param rec 記録
 * @param day きょうの連番
 * @return 上限に収まる記録
 */
export function trim4(rec: Rec4, day: number): Rec4 {
  const met = Object.fromEntries(Object.entries(rec.met).filter(([, m]) => m.d === day));
  const ev = rec.ev.slice(-MAX_EV4);
  let said = Object.entries(rec.said)
    .sort((a, b) => a[1] - b[1])
    .slice(-MAX_SAID4);
  const make = (): Rec4 => ({ v: 1, said: Object.fromEntries(said), met, ev, ...(rec.last === undefined ? {} : { last: rec.last }) });
  while (said.length && bytes(JSON.stringify(make())) > MAX_BYTES4) said = said.slice(Math.max(1, Math.ceil(said.length / 10)));
  return make();
}

/** このページのあいだの控え（置き場が使えない端末と、続けて話したときの読み直しを省くため） */
const memory = new Map<string, Rec4>();
const keyOf = (uid: string | null) => (uid ? `${KEY4}:${uid}` : KEY4);

/**
 * 記録を読む。
 * @param uid 利用者（入っていない人は null）
 * @param s 置き場（自己テストが差し替える）
 * @return 記録（無い・読めないなら空）
 */
export function loadSaid4(uid: string | null, s: Store4 | null = store()): Rec4 {
  const k = keyOf(uid);
  const held = memory.get(k);
  if (held) return held;
  let raw: string | null = null;
  try {
    raw = s?.getItem(k) ?? null;
  } catch {
    raw = null;
  }
  const rec = parse4(raw);
  memory.set(k, rec);
  return rec;
}

/**
 * 記録を書く（上限まで捨ててから）。書けない端末ではメモリだけに残る。
 * @param uid 利用者
 * @param rec 記録
 * @param day きょうの連番
 * @param s 置き場
 * @return 書いた記録
 */
export function saveSaid4(uid: string | null, rec: Rec4, day: number, s: Store4 | null = store()): Rec4 {
  const k = keyOf(uid);
  const out = trim4(rec, day);
  memory.set(k, out);
  try {
    s?.setItem(k, JSON.stringify(out));
  } catch {
    /* 置き場がいっぱい・使えない: このページのあいだはメモリが持つ */
  }
  return out;
}

/**
 * 出来事の札を足す。同じ種類・同じ品の札は、いちばん新しい日の1つだけを持つ（毎日同じ街へ旅しても、札であふれない）。
 * @param rec 記録
 * @param k 種類
 * @param arg 品（街・料理・名所の、画面に出す名前）
 * @param day 起きた日の連番
 * @return 新しい記録
 */
export function noteEv4(rec: Rec4, k: Ev4Kind, arg: string, day: number): Rec4 {
  if (rec.ev.some((e) => e.k === k && e.arg === arg && e.d >= day)) return rec;
  const ev: Ev4[] = [...rec.ev.filter((e) => e.k !== k || e.arg !== arg), { k, arg, d: day }];
  return { ...rec, ev: ev.sort((a, b) => a.d - b.d).slice(-MAX_EV4) };
}

/**
 * 島に来た日を書く（**島に降りたとき・話したとき・何かをしたとき**の、どれでも。話した日だけを数えると、毎日遊ぶ人に「久しぶり」と言う）。
 * `AWAY_DAYS4` 日以上あいていたら「久しぶり」の札を足す。
 * @param rec 記録
 * @param day きょうの連番
 * @return 新しい記録
 */
export function arrive4(rec: Rec4, day: number): Rec4 {
  if (rec.last === day) return rec;
  const back = rec.last !== undefined && day - rec.last >= AWAY_DAYS4;
  return { ...(back ? noteEv4(rec, "away", "", day) : rec), last: day };
}

/** 確かめる道具だけが使う: このページのあいだの控えを捨てる */
export const forgetSaid4 = () => memory.clear();
