/**
 * 島のくらし Ver.4 の**島民レベル・趣味の解放・導入クエスト**
 * （`docs/island-game-v4.md` 5.1〜5.3。V-A04・V-A05・V-G01）。
 *
 * - 島民レベルは島民経験値（`residentXp`）から**読むたびに** K-01 の表で決める。上限は置かず、
 *   表の先は同じ決まりで伸ばす。経験値は足すだけなので、レベルは下がらない（V-A04-3）
 * - 上がったときの報酬はコイン（K-02）と、決まった段での趣味の解放（K-03）の2つだけ
 *   （V-A04-4）。スタミナの上限はレベルで変えない
 * - 島民経験値の入口は、導入クエスト（K-04）とデイリー（K-06）だけ（V-A04-2・U-02 の A）。
 *   ここには入口の関数を `gainResident` の1本しか置かない
 * - 趣味を開く順は 旅歩き → クッキング → 美食家か名所写真家を選ぶ → 残りの1つ → ペット
 *   （V-A05-1）。選ぶ段では、その場で選ぶ（券を使わない。V-A05-2）。名所が1つも建っていない
 *   島では、名所写真家を選べず、残りの段でも名所が建つまで開かない（U-11 の B）
 * - 導入クエストは K-04 の手順を**並びの順に1つずつ**見せる。手順の行動は、出る前にしてあっても
 *   数えておき、出たときにすぐ済みにする（同じことを2回させない。原則4。試算と同じ読み）。
 *   手順の段（`stage`）は K-03 の段で、その段に届くまで出さない（開いている趣味だけから作る）
 * - 段の終わりの条件（U-13）は K-04 の `ev` の書き方で読む: `lv:<趣味>:<段>` は趣味の
 *   レベル（B）、`n:<趣味>:<回数>` は遊んだ回数（C）。趣味は `travel` などのほか、
 *   `choice`（選んだ趣味）と `second`（残りの趣味）。**値の差し替えだけで A・B・C を替えられる**
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。書類（`Life4`）は呼ぶ側が写したものを
 * 渡し、ここは書き換えるだけ。数は K（`k.gen.ts`）からだけ読む。
 */

import {ANSWERS} from "./answers";
import {level4} from "./catalog";
import {K} from "./k.gen";
import {HOBBIES4, type Hobby4, type Life4} from "./shape";

/** 島の様子のうち、島民レベルとデイリーが見るもの（書類の外。口が島の書類から読む） */
export type World4 = {
  /** 章の島（`local` の鍵） */
  island: string;
  /** 建っている名所の数 */
  landmarks: number;
  /** 開いている旅枠の数（段4。`travel.ts` の `tripSlotsOf`。無ければ、はじめから在る1つ） */
  tripSlots?: number;
};

/* ======================================================= 島民レベル */

/**
 * レベル `lv` から次のレベルに要る島民経験値（K-01。表の先は `growAfter` ずつ伸ばす）。
 * @param {number} lv いまのレベル
 * @return {number} 要る量
 */
export function needAt(lv: number): number {
  const {need, growAfter} = K["K-01"];
  const i = Math.max(0, Math.floor(lv) - 1);
  if (i < need.length) return need[i];
  return need[need.length - 1] + growAfter * (i - need.length + 1);
}

/**
 * レベルの上限（K-01 の `cap`。null なら置かない）。
 * @return {number | null} 上限
 */
function capLevel(): number | null {
  const cap = K["K-01"].cap as number | null;
  return typeof cap === "number" && cap >= 1 ? cap : null;
}

/**
 * 島民経験値の累計 → 島民レベル（K-01）。
 * @param {number} xp 累計
 * @return {number} レベル（1から）
 */
export function residentLevel(xp: number): number {
  const total = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  const cap = capLevel();
  let lv = 1;
  let at = 0;
  for (;;) {
    if (cap !== null && lv >= cap) return lv;
    const n = needAt(lv);
    if (n <= 0 || total < at + n) return lv;
    at += n;
    lv += 1;
  }
}

/**
 * そのレベルの頭の累計（レベル1は 0）。
 * @param {number} lv レベル
 * @return {number} 累計
 */
export function levelFloor(lv: number): number {
  let at = 0;
  for (let i = 1; i < lv; i++) at += needAt(i);
  return at;
}

/**
 * レベル `lv` に上がったときのコイン（K-02: base + perLevel × lv）。
 * @param {number} lv 上がった先のレベル
 * @return {number} コイン
 */
export function levelCoins(lv: number): number {
  return K["K-02"].base + K["K-02"].perLevel * lv;
}

/** 島民経験値が入った結果 */
export type Gain = {xp: number; levels: number[]; coins: number};

/**
 * **島民経験値の入口（1本だけ）。** 経験値を足し、上がったレベルごとのコイン（K-02）を付ける。
 * 趣味の解放は `syncUnlocks` が受け持つ（呼ぶ側が続けて呼ぶ）。
 * @param {Life4} s 書類（書き換える）
 * @param {number} xp 足す島民経験値（0 以上）
 * @return {Gain} 入った結果
 */
export function gainResident(s: Life4, xp: number): Gain {
  const add = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  const before = residentLevel(s.residentXp);
  s.residentXp = (Number(s.residentXp) || 0) + add;
  const after = residentLevel(s.residentXp);
  const levels: number[] = [];
  let coins = 0;
  for (let lv = before + 1; lv <= after; lv++) {
    levels.push(lv);
    coins += levelCoins(lv);
  }
  s.coins = (Number(s.coins) || 0) + coins;
  return {xp: add, levels, coins};
}

/* ======================================================= 趣味の解放 */

/** 解放の段（K-03 の鍵の順。段の番号は 1 から） */
export const STAGES = ["travel", "cook", "choice", "remaining", "pet"] as const;
export type StageKey = typeof STAGES[number];

/**
 * 島民レベルが届いている解放の段（1〜5）。
 * @param {number} lv 島民レベル
 * @return {number} 段
 */
export function stageOf(lv: number): number {
  const u = K["K-03"] as Readonly<Record<StageKey, number>>;
  let s = 1;
  STAGES.forEach((k, i) => {
    if (lv >= u[k]) s = Math.max(s, i + 1);
  });
  return s;
}

/** 選ぶ段の2つ（V-A05-1） */
export const MEDIA = ["gourmet", "photo"] as const;
export type Media = typeof MEDIA[number];

/**
 * 選ぶ段で選んだ趣味（無ければ null）。
 * @param {Life4} s 書類
 * @return {Media | null} 選んだ趣味
 */
export function chosenOf(s: Life4): Media | null {
  for (const h of MEDIA) if (s.hobbies?.[h]?.by === "choice") return h;
  return null;
}

/**
 * 選ばなかったほう。
 * @param {Media} h 選んだ趣味
 * @return {Media} 残りの趣味
 */
export function otherOf(h: Media): Media {
  return h === "gourmet" ? "photo" : "gourmet";
}

/**
 * 名所写真家を開いてよい島か（U-11。B なら名所が1つ以上建っていること）。
 * @param {World4} world 島の様子
 * @return {boolean} 開いてよいか
 */
export function photoReady(world: World4): boolean {
  return ANSWERS.U11 !== "B" || world.landmarks > 0;
}

/**
 * いま選べる趣味（選ぶ段に届いていて、まだ選んでいないときだけ）。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @return {Media[]} 選べる趣味
 */
export function choosable(s: Life4, world: World4): Media[] {
  const lv = residentLevel(s.residentXp);
  if (lv < K["K-03"].choice || chosenOf(s)) return [];
  return MEDIA.filter((h) =>
    !s.hobbies?.[h] && (h !== "photo" || photoReady(world)));
}

/**
 * 選ぶ段で選ぶ（V-A05-2）。選べないときは理由を返し、何も変えない。
 * @param {Life4} s 書類（書き換える）
 * @param {string} h 選ぶ趣味
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @return {"bad-request" | "not-now" | null} 断る理由（選べたら null）
 */
export function choose(
  s: Life4,
  h: string,
  world: World4,
  now: number,
): "bad-request" | "not-now" | null {
  if (!(MEDIA as readonly string[]).includes(h)) return "bad-request";
  if (!choosable(s, world).includes(h as Media)) return "not-now";
  s.hobbies = {...s.hobbies, [h]: {at: now, by: "choice"}};
  return null;
}

/**
 * 島民レベルで開く趣味を開く（V-A05-1。何度呼んでも同じ）。開いたものを返す。
 * 開いた趣味は閉じない（切り替えの時点で開いていたものも。V-A05-6）。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @return {Hobby4[]} 新しく開いた趣味
 */
export function syncUnlocks(s: Life4, world: World4, now: number): Hobby4[] {
  const lv = residentLevel(s.residentXp);
  const u = K["K-03"];
  const out: Hobby4[] = [];
  const open = (h: Hobby4) => {
    if (s.hobbies?.[h]) return;
    s.hobbies = {...s.hobbies, [h]: {at: now, by: "level"}};
    out.push(h);
  };
  if (lv >= u.travel) open("travel");
  if (lv >= u.cook) open("cook");
  const c = chosenOf(s);
  if (c && lv >= u.remaining) {
    const o = otherOf(c);
    if (o !== "photo" || photoReady(world)) open(o);
  }
  if (lv >= u.pet) open("pet");
  return out;
}

/** 次に開くもの（個人のロードマップ。V-A05-4）。全部開いていれば null */
export type Next4 = {what: Hobby4 | "choice"; level: number; xpLeft: number};

/**
 * 次に開く趣味と、そこまでの島民経験値（見せるのは次の1つだけ。V-A05-4）。
 * @param {Life4} s 書類
 * @return {Next4 | null} 次に開くもの
 */
export function nextUnlock(s: Life4): Next4 | null {
  const u = K["K-03"];
  const has = (h: Hobby4) => !!s.hobbies?.[h];
  const c = chosenOf(s);
  const rows: [Hobby4 | "choice", number, boolean][] = [
    ["travel", u.travel, has("travel")],
    ["cook", u.cook, has("cook")],
    ["choice", u.choice, c !== null],
    [c ? otherOf(c) : "choice", u.remaining, c ? has(otherOf(c)) : false],
    ["pet", u.pet, has("pet")],
  ];
  for (const [what, level, done] of rows) {
    if (done) continue;
    const xpLeft = Math.max(0, levelFloor(level) - (s.residentXp || 0));
    return {what, level, xpLeft};
  }
  return null;
}

/* ======================================================= 導入クエスト */

/** 導入クエストの手順（K-04 の1行） */
export type IntroStep = {stage: number; ev: string; xp: number; label: string};

/**
 * 手順の一覧（K-04 の並び）。
 * @return {IntroStep[]} 手順
 */
export function introSteps(): readonly IntroStep[] {
  return K["K-04"] as readonly IntroStep[];
}

/**
 * 趣味を遊んだと数える行動（段の終わりの `n:` の条件で数える。U-13 の C）。
 * 旅歩きは「旅に出す」、美食家は「入って食べる」、名所写真家は「撮る」、ペットは「世話」
 */
export const PLAY_EV: Readonly<Record<Hobby4, string>> = {
  travel: "dispatch",
  cook: "cook",
  gourmet: "dine",
  photo: "photo",
  pet: "petCare",
};

/** 手順の条件（`ev` の書き方を読んだもの） */
export type Cond =
  | {kind: "once"; ev: string}
  | {kind: "lv" | "count"; slot: string; n: number};

/**
 * 手順の `ev` を読む（`lv:<趣味>:<段>`・`n:<趣味>:<回数>`・それ以外は1度の行動）。
 * @param {string} ev 手順の `ev`
 * @return {Cond} 条件
 */
export function condOf(ev: string): Cond {
  const m = /^(lv|n):([a-z]+):(\d+)$/.exec(ev);
  if (!m) return {kind: "once", ev};
  return {kind: m[1] === "lv" ? "lv" : "count", slot: m[2], n: Number(m[3])};
}

/**
 * 条件の趣味（`choice` は選んだ趣味、`second` は残りの趣味。まだ選んでいなければ null）。
 * @param {Life4} s 書類
 * @param {string} slot 条件の趣味
 * @return {Hobby4 | null} 趣味
 */
function hobbyOfSlot(s: Life4, slot: string): Hobby4 | null {
  if ((HOBBIES4 as readonly string[]).includes(slot)) return slot as Hobby4;
  const c = chosenOf(s);
  if (slot === "choice") return c;
  if (slot === "second") return c ? otherOf(c) : null;
  return null;
}

/**
 * 行動の数え（`intro.seen`）を読む。
 * @param {Life4} s 書類
 * @param {string} ev 行動
 * @return {number} 回数
 */
function seenOf(s: Life4, ev: string): number {
  const n = s.intro?.seen?.[ev];
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
}

/**
 * 手順の進み（画面の「1/3」と、済んだかの判定に使う）。
 * @param {Life4} s 書類
 * @param {IntroStep} step 手順
 * @return {{n: number, need: number}} 進み
 */
export function stepProgress(
  s: Life4,
  step: IntroStep,
): {n: number; need: number} {
  const c = condOf(step.ev);
  if (c.kind === "once") return {n: Math.min(1, seenOf(s, c.ev)), need: 1};
  const h = hobbyOfSlot(s, c.slot);
  if (!h) return {n: 0, need: c.n};
  const got = c.kind === "lv" ?
    level4(Number(s.xp?.[h]) || 0) :
    seenOf(s, PLAY_EV[h]);
  return {n: Math.min(c.n, got), need: c.n};
}

/**
 * 行動を数える上限（K-04 に出てくる行動だけを数え、上限で止める。書類を太らせない）。
 * @param {string} ev 行動
 * @return {number} 上限（数えない行動は 0）
 */
export function seenCap(ev: string): number {
  let cap = 0;
  for (const step of introSteps()) {
    const c = condOf(step.ev);
    if (c.kind === "once" && c.ev === ev) cap = Math.max(cap, 1);
    if (c.kind !== "count") continue;
    const evs = c.slot === "choice" || c.slot === "second" ?
      [PLAY_EV.gourmet, PLAY_EV.photo] :
      (HOBBIES4 as readonly string[]).includes(c.slot) ?
        [PLAY_EV[c.slot as Hobby4]] : [];
    if (evs.includes(ev)) cap = Math.max(cap, c.n);
  }
  return cap;
}

/**
 * 次に出す手順（並びの順で、まだ終えていない最初の1つ。全部終えていれば null）。
 * @param {Life4} s 書類
 * @return {IntroStep | null} 手順
 */
export function introNext(s: Life4): IntroStep | null {
  const done = s.intro?.done ?? {};
  return introSteps().find((st) => done[st.ev] === undefined) ?? null;
}

/**
 * 行動を1つ、導入クエストの数えに入れる。選ぶ段の趣味（美食家・名所写真家）を遊んだら、
 * 選んだほうは `media1`、残りは `media2` も数える。全部終えたあとは数えない。
 * @param {Life4} s 書類（書き換える）
 * @param {string} ev 行動
 */
export function noteEvent(s: Life4, ev: string): void {
  if (!introNext(s)) return;
  const evs = [ev];
  if (ev === PLAY_EV.gourmet || ev === PLAY_EV.photo) {
    const h: Media = ev === PLAY_EV.gourmet ? "gourmet" : "photo";
    evs.push(chosenOf(s) === h ? "media1" : "media2");
  }
  for (const e of evs) {
    const cap = seenCap(e);
    if (!cap) continue;
    const seen = {...(s.intro?.seen ?? {})};
    seen[e] = Math.min(cap, seenOf(s, e) + 1);
    s.intro = {...s.intro, done: {...(s.intro?.done ?? {})}, seen};
  }
}

/** 導入クエストが進んだ結果 */
export type IntroGain = {steps: string[]; gain: Gain};

/**
 * 出ている手順が済んでいれば終えて、島民経験値（K-04）を付ける。続けて済んでいる手順も、
 * 段に届くかぎり続けて終える。
 * @param {Life4} s 書類（書き換える）
 * @param {number} now いま
 * @return {IntroGain} 終えた手順と、入った島民経験値
 */
export function advanceIntro(s: Life4, now: number): IntroGain {
  const steps: string[] = [];
  const gain: Gain = {xp: 0, levels: [], coins: 0};
  for (;;) {
    const st = introNext(s);
    if (!st) break;
    if (st.stage > stageOf(residentLevel(s.residentXp))) break;
    const p = stepProgress(s, st);
    if (p.n < p.need) break;
    s.intro = {...s.intro, done: {...(s.intro?.done ?? {}), [st.ev]: now}};
    const g = gainResident(s, st.xp);
    steps.push(st.ev);
    gain.xp += g.xp;
    gain.levels.push(...g.levels);
    gain.coins += g.coins;
  }
  return {steps, gain};
}
