/**
 * **いまの状況にいちばん合う言葉を、1本選ぶ。** 純粋な関数だけ（描画・端末の記録・時計に触らない）。
 *
 * 前の選び方（`components/game/talk.ts` の `talkLines`）は、聞いた話をページのあいだしか覚えず、開き直すと最初に戻った。
 * 章のうわさは毎回の抽選で、1日5人と話すと7日で6割近くが同じ文だった（`gamev4_words_selftest.mjs` の `before`）。
 *
 * ## 選び方（`pick4`）
 *
 *  1. 条件（`when`）が全部合うものだけ残す
 *  2. きょう聞いた言葉は外す（**人が違っても、同じ日に同じ言葉は出さない**）。聞いてから `cool` 日たっていないものも外す
 *  3. `prio` がいちばん高い群 → 条件の数が多いもの → 聞いたのがいちばん古いもの（聞いていないものが先）
 *  4. なお並んだら、日付と人を種にした乱数で1本
 *  5. 何も残らなければ、`must` のときだけ、いちばん前に聞いた1本を返す（黙らせない）
 *
 * ## 1回の会話（`talk4`）
 *
 * - 1回目: 1言目は `prio` 50 以上から1本。2言目はその人の話か、旅と島の話。3言目は4割のときだけ
 * - 2回目: まだ言っていない話を 1〜2 言。3回目: 「また会ったね」の1言と、話を1言。4回目から: 「またあとでね」の1言
 * - 前から 60 秒以内の話しかけ直しは、回数を進めず、短い1言
 * - **2言目より後は、まだ聞いていない話があるときだけ足す**（足りない日は短くする。同じ話で行を埋めない）
 *
 * 物語の手順の相手のときは、物語の台詞が先（呼ぶ側が分ける。`say4.ts`）。
 */

import { bandOf4, type Band4 } from "./clock4";

/** 端末が覚えている出来事の種類。旅から帰った・初めての料理・名所が建った・久しぶり・こがした */
export type Ev4Kind = "trip" | "dish" | "built" | "away" | "burned";

/** 出来事の札1つ。`arg` は街・料理・名所の、画面に出す名前、`d` は日の連番、`by` は「時期:人」（この札を口にした人） */
export type Ev4 = { k: Ev4Kind; arg: string; d: number; by?: string[] };

/** 出来事の時期（当日・翌日・14日後）と、その時期に口にしてよい人の数 */
export const PHASES4 = [
  { id: "0", from: 0, to: 0, people: 2 },
  { id: "1", from: 1, to: 1, people: 2 },
  { id: "14", from: 14, to: 17, people: 1 },
] as const;

/** 言葉の種類。1回の会話のどこで使うかと、数の模擬の数え分けに使う */
export type Kind4 = "event" | "clock" | "own" | "trip" | "isle" | "guide" | "again" | "bye" | "quick";

/** 言葉の優先（依頼 words の 1章） */
export const PRIO4 = { event: 90, stream: 80, yesterday: 70, clock: 50, own: 40, trip: 30, guide: 10 } as const;

/** 出る条件。書いた欄が全部合うときだけ候補になる */
export type When4 = {
  /** 日本時間の時刻の帯 */
  band?: readonly Band4[];
  /** 曜日（0 が日曜） */
  dow?: readonly number[];
  /** 出来事の種類と時期（`PHASES4` の id） */
  event?: Ev4Kind;
  phase?: (typeof PHASES4)[number]["id"];
  /** この名所が建っているときだけ */
  built?: string;
  /** 島民レベルがこれ以上のときだけ */
  lvMin?: number;
  /** 今夜、決まった時刻の配信があるときだけ */
  night?: true;
};

/** 言葉1本 */
export type Word4 = {
  id: string;
  /** 話す人（住人の `icon`・NPC の id）。誰でもよいものは "any" */
  who: string;
  kind: Kind4;
  when?: When4;
  prio: number;
  /** 聞いてから、また出してよくなるまでの日数（書かなければ `COOL4`） */
  cool?: number;
  /** 同じ組の言葉は、1日に1本だけ（曜日・配信の前） */
  once?: string;
  text: string;
  /** 配信の出来事の出どころ（`facts.data.ts` の鍵）。画面には出さない */
  src?: string;
};

/** 同じ言葉をまた出してよくなるまでの日数 */
export const COOL4 = 14;

/** 1本の字数の上限（シェフおじは短く話すので 25） */
export const maxOf4 = (who: string) => (who === "npc-chef" ? 25 : 28);

/** 「{街}」「{料理}」「{名所}」を、札の品の名前に置き換える */
export const fill4 = (text: string, arg = "") => text.replace(/\{[^}]+\}/g, () => arg);

/** いまの状況（呼ぶ側が集めて渡す） */
export type Now4 = {
  who: string;
  /** 日の連番・時・曜日（`clock4`） */
  day: number;
  hour: number;
  dow: number;
  /** いま（ミリ秒。話しかけ直しの 60 秒にだけ使う） */
  at: number;
  /** 建った名所の id */
  built: readonly string[];
  lv: number;
  /** 今夜、決まった時刻の配信があるか（旅の休みの期間は false） */
  night: boolean;
};

/** 覚えているもの（`said4.ts` が端末に置く） */
export type Rec4 = {
  v: 1;
  /** 言葉の id → 最後に聞いた日の連番 */
  said: Record<string, number>;
  /** 人 → きょう話した回数と、最後に話した時刻（ミリ秒） */
  met: Record<string, { d: number; n: number; at: number }>;
  ev: Ev4[];
  /** 最後に島に来た日の連番 */
  last?: number;
};

/** 2つに分けた種（日と人）から、0〜1 の数を1つ作る（同じ日・同じ人・同じ番なら同じ） */
export function seeded4(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 札の、きょうの時期（どの時期でもなければ null） */
export const phaseOf4 = (ev: Ev4, day: number) => PHASES4.find((p) => day - ev.d >= p.from && day - ev.d <= p.to) ?? null;

/**
 * この言葉が触れてよい札（種類・時期・品が合い、その時期に口にした人の数が上限より少なく、この人はまだ言っていない）。
 * @param w 言葉（`when.event` を持つもの）
 * @param now いま
 * @param rec 覚えているもの
 * @return 札（無ければ null）
 */
export function evFor4(w: Word4, now: Now4, rec: Rec4): Ev4 | null {
  const c = w.when;
  if (!c?.event) return null;
  for (let i = rec.ev.length - 1; i >= 0; i--) {
    const ev = rec.ev[i];
    if (ev.k !== c.event) continue;
    const p = phaseOf4(ev, now.day);
    if (!p || p.id !== c.phase) continue;
    const by = ev.by ?? [];
    if (by.filter((s) => s.startsWith(`${p.id}:`)).length >= p.people) continue;
    if (by.includes(`${p.id}:${now.who}`)) continue;
    /* 名前を入れると長すぎる・名前が無い札では、名前の無い言い方に譲る */
    if (w.text.includes("{") && (!ev.arg || fill4(w.text, ev.arg).length > maxOf4(now.who))) continue;
    return ev;
  }
  return null;
}

/** 条件が全部合うか */
export function fits4(w: Word4, now: Now4, rec: Rec4): boolean {
  if (w.who !== "any" && w.who !== now.who) return false;
  const c = w.when;
  if (!c) return true;
  if (c.band && !c.band.includes(bandOf4(now.hour))) return false;
  if (c.dow && !c.dow.includes(now.dow)) return false;
  if (c.built && !now.built.includes(c.built)) return false;
  if (c.lvMin && now.lv < c.lvMin) return false;
  if (c.night && !now.night) return false;
  if (c.event && !evFor4(w, now, rec)) return false;
  return true;
}

const onceKey = (s: string) => `1:${s}`;
const weight = (w: Word4) => (w.when ? Object.keys(w.when).length : 0);

/**
 * いちばん合う1本。
 * @param pool 候補
 * @param now いま
 * @param rec 覚えているもの
 * @param o `skip` はこの会話でもう使った id。`slot` は会話の何言目か（乱数の種）。`must` なら、全部外れても1本返す
 * @return 言葉（無ければ null）
 */
export function pick4(
  pool: readonly Word4[],
  now: Now4,
  rec: Rec4,
  o: { skip?: ReadonlySet<string>; slot?: number; must?: boolean } = {},
): Word4 | null {
  const ok = pool.filter((w) => !o.skip?.has(w.id) && fits4(w, now, rec));
  const last = (w: Word4) => rec.said[w.id] ?? -Infinity;
  const spent = (w: Word4) => !!w.once && rec.said[onceKey(w.once)] === now.day;
  const fresh = ok.filter((w) => last(w) !== now.day && !spent(w) && now.day - last(w) >= (w.cool ?? COOL4));
  const key = `${now.day}|${now.who}|${o.slot ?? 0}`;
  const best = (list: Word4[], score: ((w: Word4) => number)[]) => {
    let cur = list;
    for (const f of score) {
      const m = Math.max(...cur.map(f));
      cur = cur.filter((w) => f(w) === m);
    }
    return cur[Math.floor(seeded4(key) * cur.length)] ?? null;
  };
  if (fresh.length) return best(fresh, [(w) => w.prio, weight, (w) => -last(w)]);
  if (!o.must || !ok.length) return null;
  return best(ok, [(w) => -last(w)]);
}

/** 話しかけ直しと見なす間（ミリ秒） */
export const QUICK_MS = 60_000;
/** 3言目を足す割合 */
export const THIRD = 0.4;
/** 2回目に、話を2つする割合 */
export const SECOND = 0.5;

const is = (...k: Kind4[]) => (w: Word4) => k.includes(w.kind);

/**
 * 1回の会話で話す言葉と、話したあとの記録。記録は新しく作って返す（渡したものは書き換えない）。
 * @param pool この人が話せる言葉（`pool4.ts`）
 * @param now いま
 * @param rec 覚えているもの
 * @return 話す言葉（1〜3本）と、言葉ごとの札の品の名前（`fill4` に渡す）と、新しい記録。候補が1本も無い人は空
 */
export function talk4(pool: readonly Word4[], now: Now4, rec: Rec4): { words: Word4[]; args: (string | undefined)[]; rec: Rec4 } {
  const met = rec.met[now.who];
  const before = met && met.d === now.day ? met.n : 0;
  const quick = before > 0 && now.at - met.at < QUICK_MS && now.at >= met.at;
  const n = quick ? before : before + 1;
  const words: Word4[] = [];
  const used = new Set<string>();
  const roll = (s: string) => seeded4(`${now.day}|${now.who}|${n}|${s}`);
  const add = (list: readonly Word4[], must = false) => {
    const w = pick4(list, now, rec, { skip: used, slot: n * 10 + words.length, must });
    if (!w) return false;
    words.push(w);
    used.add(w.id);
    return true;
  };
  const story = pool.filter(is("own", "trip", "isle", "guide"));
  if (quick) add(pool.filter(is("quick")), true);
  else if (n >= 4) add(pool.filter(is("bye")), true);
  else if (n === 3) {
    add(pool.filter(is("again")), true);
    add(story);
  } else {
    if (n === 1) add(pool.filter((w) => w.prio >= PRIO4.clock && (w.kind === "event" || w.kind === "clock")));
    else add(pool.filter(is("event")));
    add(story, !words.length);
    if (words.length === 1 && n === 2 && roll("b") < SECOND) add(story);
    if (words.length === 2 && n === 1 && roll("c") < THIRD) add(story);
  }
  if (!words.length) add(pool, true);
  return { words, args: words.map((w) => evFor4(w, now, rec)?.arg), rec: words.length ? noted(words, now, rec, n) : rec };
}

function noted(words: readonly Word4[], now: Now4, rec: Rec4, n: number): Rec4 {
  const said = { ...rec.said };
  let ev = rec.ev;
  for (const w of words) {
    const hit = evFor4(w, now, { ...rec, ev });
    if (hit) {
      const p = phaseOf4(hit, now.day);
      ev = ev.map((e) => (e === hit && p ? { ...e, by: [...(e.by ?? []), `${p.id}:${now.who}`] } : e));
    }
    said[w.id] = now.day;
    if (w.once) said[onceKey(w.once)] = now.day;
  }
  return { ...rec, said, ev, met: { ...rec.met, [now.who]: { d: now.day, n, at: now.at } } };
}
