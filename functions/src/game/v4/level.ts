/**
 * 島のくらし Ver.4 の**島民レベル・趣味の解放・導入クエスト**
 * （`docs/island-game-v4.md` 5.1〜5.3。V-A04・V-A05・V-G01）。
 *
 * - 島民レベルは島民経験値（`residentXp`）から**読むたびに** K-78 の表で決める。上限は置かず、
 *   表の先は同じ決まりで伸ばす。経験値は足すだけなので、レベルは下がらない（V-A04-3）
 * - 上がったときの報酬はコイン（K-02）と、決まった段での趣味の解放（K-03）の2つだけ
 *   （V-A04-4）。スタミナの上限は、報酬ではなく、レベルから決まる値（K-74。`stamina.ts`）
 * - 島民経験値の入口は、メインストーリー（導入クエスト K-77 と、第8話から先の話を終えた報酬 K-82）と
 *   デイリー（K-06）だけ（V-A04-2・U-02 の A・VS-27）。
 *   ここには入口の関数を `gainResident` の1本しか置かない
 * - 趣味を開く順は 旅歩き → クッキング → 美食家か名所写真家を選ぶ → 残りの1つ → ペット
 *   （V-A05-1）。選ぶ段では、その場で選ぶ（券を使わない。V-A05-2）。名所が1つも建っていない
 *   島でも、名所写真家を選べ、残りの段でも開く（U-11 のご回答 C。撮影を始めないのは展望台の側。V-C06-2）
 * - 導入クエストは K-77 の手順を**並びの順に1つずつ**見せる。手順の行動は、出る前にしてあっても
 *   数えておき、出たときにすぐ済みにする（同じことを2回させない。原則4。試算と同じ読み）。
 *   手順の段（`stage`）は K-03 の段で、その段に届くまで出さない（開いている趣味だけから作る）
 * - 導入クエストを続けて遊ぶと3つ目の趣味（選ぶ段）まで開き、その先（4つ目・5つ目）はデイリーの
 *   島民経験値で開く（V-A05-3・V-G01-2。J-2 のご回答）。回数の条件はクッキングの段の終わりにだけ
 *   置く（K-77 の `n:<趣味>:<回数>`。はじめから数える）。ほかの手順は一度ずつの行動
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。書類（`Life4`）は呼ぶ側が写したものを
 * 渡し、ここは書き換えるだけ。数は K（`k.gen.ts`）からだけ読む。
 */

import {CHAPTER_ITEMS4} from "./content4";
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
  /**
   * 開いている編集所の同時処理枠の数（段8。`studio.ts` の `editLanesOf`。無ければ K-43 の初めの数）
   */
  editLanes?: number;
  /** 共同クエストで開いたコンロの段（段13。`cook.ts` の `stoveTierOf`。無ければ 0 = はじめの台数） */
  stoveTier?: number;
  /** 建った名所の id（名所写真家が撮る対象を引く。`photo.ts` の `builtOf`） */
  built?: string[];
  /**
   * 島の書類の `open`（段13。口が島の書類から読んだときだけ。切り替えの前の試しは、試しの島の
   * 書類を重ねて組み直す。`serve.ts` の `trialWorld4`）
   */
  open?: Record<string, number>;
  /**
   * 島の発展の板（段13。`coop.ts` の `coopView4` の答え。口が島の書類から読んだときだけ）。
   * 形は `coop.ts` の `CoopView4`。ここで `coop.ts` を読み込まないのは、物語の台本の見張り
   * （`site/selftest/story_script_selftest.mjs`）が、この1枚を物語の骨組みと一緒に単独で通すため
   */
  coop?: {rows: readonly unknown[]; counts: Readonly<Record<string, number>>;
    plots: readonly {id: string}[]};
  /**
   * 店の出現の時刻表の種（`timetable.ts`。島の書類の `eats`）。**画面に返さない・ログに出さない**（V-C04-3。先の店を
   * 外から計算できてしまう）。読めないときは時刻表が空になる
   */
  eats?: string;
};

/* ======================================================= 島民レベル */

/**
 * レベル `lv` から次のレベルに要る島民経験値（K-78。表の先は `growAfter` ずつ伸ばす）。
 * @param {number} lv いまのレベル
 * @return {number} 要る量
 */
export function needAt(lv: number): number {
  const {need, growAfter} = K["K-78"];
  const i = Math.max(0, Math.floor(lv) - 1);
  if (i < need.length) return need[i];
  return need[need.length - 1] + growAfter * (i - need.length + 1);
}

/**
 * レベルの上限（K-78 の `cap`。null なら置かない）。
 * @return {number | null} 上限
 */
function capLevel(): number | null {
  const cap = K["K-78"].cap as number | null;
  return typeof cap === "number" && cap >= 1 ? cap : null;
}

/**
 * 島民経験値の累計 → 島民レベル（K-78）。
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
 * 導入クエストの「選んだ趣味を遊ぶ」（`media1`）・「もう1つの趣味を遊ぶ」（`media2`）が、その人のどちらの趣味か。
 * デイリーの名指しと、美食家のはじめの1軒（V-C04-14）が同じこれを読む。
 * @param {Life4} s 書類
 * @param {string} ev 手順の行動
 * @return {Media | null} 趣味（その2つの手順でなければ null）
 */
export function mediaOf4(s: Life4, ev: string): Media | null {
  if (ev !== "media1" && ev !== "media2") return null;
  return (ev === "media1") === (chosenOf(s) === "gourmet") ?
    "gourmet" : "photo";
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
 * いま選べる趣味（選ぶ段に届いていて、まだ選んでいないときだけ）。名所が1つも建っていない島でも
 * 名所写真家を選べる（U-11 のご回答 C。V-A05-2）ので、島の様子では絞らない。
 * @param {Life4} s 書類
 * @param {World4} _world 島の様子（呼ぶ側の形をそろえるために受ける。ここでは読まない）
 * @return {Media[]} 選べる趣味
 */
export function choosable(s: Life4, _world: World4): Media[] {
  const lv = residentLevel(s.residentXp);
  if (lv < K["K-03"].choice || chosenOf(s)) return [];
  return MEDIA.filter((h) => !s.hobbies?.[h]);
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
 * 開いた趣味は閉じない（切り替えの時点で開いていたものも。V-A05-6）。名所が0の島でも、
 * 残りの段で名所写真家を開く（U-11 のご回答 C）。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} _world 島の様子（呼ぶ側の形をそろえるために受ける。ここでは読まない）
 * @param {number} now いま
 * @return {Hobby4[]} 新しく開いた趣味
 */
export function syncUnlocks(s: Life4, _world: World4, now: number): Hobby4[] {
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
  if (c && lv >= u.remaining) open(otherOf(c));
  if (lv >= u.pet) open("pet");
  return out;
}

/**
 * 趣味が開く島民レベル（K-03）。美食家と名所写真家は、選ぶ前は選ぶ段、片方を選んだあとは残りの段。
 * @param {Life4} s 書類
 * @param {Hobby4} h 趣味
 * @return {number} 島民レベル
 */
export function hobbyLevelAt4(s: Life4, h: Hobby4): number {
  const u = K["K-03"];
  if (h !== "gourmet" && h !== "photo") return u[h];
  const c = chosenOf(s);
  return c && c !== h ? u.remaining : u.choice;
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

/* ======================================================= 島民レベルの画面の表 */

/**
 * 島民レベルの画面の「使えるようになる機能」の鍵（名前と絵は画面の表
 * `site/components/game/v4/screens/table4.ts` の `FEATURE4`）
 */
export type Feature4 =
  | "gather" | "book" | "wear" | "store" | "recipe" | "market"
  | "rest" | "edit" | "daily" | "buffs" | "pet-wear";

/**
 * **島民レベルごとの「使えるようになる機能」**（VU-65。決定の記録 0099。#1846 の B）。
 * 物語（第1話〜第7話）と導入クエスト（K-77）が、その機能へ初めて案内する手順の章の段に置く。並びは段の中で物語の順。
 * 段の島民レベルは K-03 から読む（段の趣味と同じレベル）。**機能は閉じない**（並べるだけ。決定の記録 0099 の 2）。
 * `step` は、その機能へ初めて案内する物語の手順の id（`story.ts` の `STORY`。この1枚はほかの部品を読み込まないので、
 * 突き合わせは `functions/selftest/game_v4_screens_selftest.mjs` の LT-story）
 */
export const FEATURES4: readonly {
  id: Feature4; stage: StageKey; step: string;
}[] = [
  {id: "gather", stage: "travel", step: "k77:pick"},
  {id: "book", stage: "cook", step: "open:book"},
  {id: "wear", stage: "cook", step: "wear:dish"},
  {id: "store", stage: "cook", step: "k77:sellShop"},
  {id: "market", stage: "cook", step: "go:market"},
  {id: "recipe", stage: "cook", step: "talk:fred.c4"},
  {id: "rest", stage: "choice", step: "go:rest"},
  {id: "edit", stage: "choice", step: "go:edit"},
  {id: "daily", stage: "choice", step: "open:daily"},
  {id: "buffs", stage: "remaining", step: "open:buffs"},
  {id: "pet-wear", stage: "pet", step: "wear:pet"},
];

/**
 * 島民レベルの画面の1段（`docs/island-game-v4-screens.md` VU-25・VU-27）。数の変化は「前 → 後」で返し、
 * 画面は式を組み直さない（VU-11）
 */
export type LevelRow4 = {
  level: number;
  /**
   * そのレベルで開く趣味。選ぶ段（`pick: "one"`）は、選ぶ前は2つ・選んだあとは選んだ1つ。
   * 残りの段（`pick: "other"`）は、選ぶ前は2つ・選んだあとは残りの1つ。開く趣味が無い段は空
   */
  hobbies: Hobby4[];
  pick: "one" | "other" | null;
  /**
   * そのレベルで使えるようになる機能（`FEATURES4`。物語の順。#1846 の B・VU-65）。
   * 機能の無い段は空で、画面はカードを出さない
   */
  features: Feature4[];
  /** スタミナの上限（そのレベルに上がる前 → 上がったあと。K-11・K-74。レベル1は同じ値） */
  stamina: {from: number; to: number};
  /** そのレベルに上がったときのコイン（K-02。レベル1は上がらないので 0） */
  coins: number;
  /** そのレベルから次のレベルまでに要る島民経験値（K-78） */
  need: number;
};

/** 島民レベルの画面に、現在のレベルから少なくとも何段先まで返すか（VU-27） */
export const LEVEL_AHEAD = 5;

/**
 * **島民レベルの画面の表**（レベル1から、現在のレベルの `LEVEL_AHEAD` 先まで。趣味が全部開く段までは必ず含む。
 * その先は同じ決まり。上限があれば上限で止める）。
 * スタミナの上限は呼ぶ側が渡す（`cooldown.ts` の `staminaMax`。この1枚は物語の見張りが単独で通すので、
 * ほかの部品を読み込まない）。
 * @param {Life4} s 書類
 * @param {function(number): number} staminaMax レベル → スタミナの上限
 * @return {LevelRow4[]} 表
 */
export function levelRows4(
  s: Life4,
  staminaMax: (lv: number) => number,
): LevelRow4[] {
  const lv = residentLevel(s.residentXp);
  const u = K["K-03"] as Readonly<Record<StageKey, number>>;
  const lastStage = Math.max(...STAGES.map((k) => u[k]));
  const cap = capLevel();
  let top = Math.max(lv + LEVEL_AHEAD, lastStage);
  if (cap !== null) top = Math.min(top, cap);
  const c = chosenOf(s);
  const rows: LevelRow4[] = [];
  for (let at = 1; at <= top; at++) {
    const hobbies: Hobby4[] = [];
    let pick: LevelRow4["pick"] = null;
    for (const k of STAGES) {
      if (u[k] !== at) continue;
      if (k === "choice") {
        pick = "one";
        hobbies.push(...(c ? [c] : MEDIA));
      } else if (k === "remaining") {
        pick = "other";
        hobbies.push(...(c ? [otherOf(c)] : MEDIA));
      } else {
        hobbies.push(k as Hobby4);
      }
    }
    rows.push({
      level: at,
      hobbies: [...new Set(hobbies)],
      pick,
      features: FEATURES4.filter((f) => u[f.stage] === at).map((f) => f.id),
      stamina: {from: staminaMax(Math.max(1, at - 1)), to: staminaMax(at)},
      coins: at > 1 ? levelCoins(at) : 0,
      need: needAt(at),
    });
  }
  return rows;
}

/* ======================================================= 導入クエスト */

/** 導入クエストの手順（K-77 の1行） */
export type IntroStep = {stage: number; ev: string; xp: number; label: string};

/**
 * 手順の一覧（K-77 の並び）。
 * @return {IntroStep[]} 手順
 */
export function introSteps(): readonly IntroStep[] {
  return K["K-77"] as readonly IntroStep[];
}

/**
 * 趣味を遊んだと数える行動（クッキングの段の終わりの `n:` の条件で数える。V-G01-2）。
 * 旅歩きは「旅に出る」、クッキングは「作れた」、美食家は「入って食べる」、名所写真家は「撮る」、
 * ペットは「世話」（数値の試算 `sim.mjs` の `plays` と同じ行動）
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
  | {kind: "count"; hobby: Hobby4; n: number};

/**
 * 手順の `ev` を読む（`n:<趣味>:<回数>` は、その趣味を遊んだ回数。それ以外は1度の行動）。
 * 趣味の名前でない `n:` の形は読まない（1度の行動として読み、自己テストが K-77 の形を見張る）。
 * @param {string} ev 手順の `ev`
 * @return {Cond} 条件
 */
export function condOf(ev: string): Cond {
  const m = /^n:([a-z]+):(\d+)$/.exec(ev);
  if (!m || !(HOBBIES4 as readonly string[]).includes(m[1])) {
    return {kind: "once", ev};
  }
  return {kind: "count", hobby: m[1] as Hobby4, n: Number(m[2])};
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
 * 「ペットを迎える」を、もう済んだとみるか。前の版からペットを飼っている人は、一般公開の戻し（VM-39）の
 * あとも子が残り、導入クエストだけがはじめからになる。もう1匹を求めると、飼える数の上限（K-48）で断られ、
 * 全部の子がいる人は迎える相手もいないので、第7話が終わらない（物語の仕様 VS-13-3。記録 #409）。
 * @param {Life4} s 書類
 * @param {string} ev 行動
 * @return {boolean} 済んだとみるなら true
 */
function keptPet(s: Life4, ev: string): boolean {
  return ev === "adoptPet" && Array.isArray(s.pets) && s.pets.length > 0;
}

/**
 * 「レシピ屋でレシピを買う」を、もう済んだとみるか。はじめの配りものと章が渡すレシピのほかに、レシピ屋に並ぶレシピを
 * もう持っている人（買った記録の無い古い書類）に、もう1つ買うことを求めない。材料の街へまだ行けないレシピは
 * 並ばないので（V-C03-7）、棚が空のまま、買う手順から進めなくなる（2026-12-22 の点検）。
 * @param {Life4} s 書類
 * @param {string} ev 行動
 * @return {boolean} 済んだとみるなら true
 */
function keptRecipe(s: Life4, ev: string): boolean {
  return ev === "buyRecipe" && (s.recipes ?? []).some((id) =>
    id !== K["K-66"].recipe && !CHAPTER_ITEMS4.recipe[id]);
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
  if (c.kind === "once") {
    const kept = keptPet(s, c.ev) || keptRecipe(s, c.ev);
    return {n: kept ? 1 : Math.min(1, seenOf(s, c.ev)), need: 1};
  }
  return {n: Math.min(c.n, seenOf(s, PLAY_EV[c.hobby])), need: c.n};
}

/**
 * 行動を数える上限（K-77 に出てくる行動だけを数え、上限で止める。書類を太らせない）。
 * @param {string} ev 行動
 * @return {number} 上限（数えない行動は 0）
 */
export function seenCap(ev: string): number {
  let cap = 0;
  for (const step of introSteps()) {
    const c = condOf(step.ev);
    if (c.kind === "once" && c.ev === ev) cap = Math.max(cap, 1);
    if (c.kind === "count" && PLAY_EV[c.hobby] === ev) cap = Math.max(cap, c.n);
  }
  return cap;
}

/**
 * 手順を終えたか（`intro.done`）。**回数の条件の手順は、同じ趣味の回数の手順を前の回数で終えた記録も、
 * 終えたと読む。** 記録の鍵は K-77 の `ev`（`n:cook:25`）なので、回数を決め直すと鍵が変わる。2026-12-20 に
 * 料理を 25回から10回にしたとき（決定の記録 0102）、25回で終えた人に10回の手順をもう一度出して島民経験値を
 * 2度付けない。
 * @param {Life4} s 書類
 * @param {IntroStep} st 手順
 * @return {boolean} 終えていれば true
 */
export function introDone(s: Life4, st: IntroStep): boolean {
  const done = s.intro?.done ?? {};
  if (done[st.ev] !== undefined) return true;
  const c = condOf(st.ev);
  if (c.kind !== "count") return false;
  return Object.keys(done).some((k) => {
    const o = condOf(k);
    return o.kind === "count" && o.hobby === c.hobby && done[k] !== undefined;
  });
}

/**
 * 次に出す手順（並びの順で、まだ終えていない最初の1つ。全部終えていれば null）。
 * @param {Life4} s 書類
 * @return {IntroStep | null} 手順
 */
export function introNext(s: Life4): IntroStep | null {
  return introSteps().find((st) => !introDone(s, st)) ?? null;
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
 * 出ている手順が済んでいれば終えて、島民経験値（K-77）を付ける。続けて済んでいる手順も、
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

/**
 * **覚えているあいだに、もう作った品の数**（導入クエストの「料理を10回」を終えるまで。`intro`。K-84・V-C03-14）。
 * 前は1品目だけで、2品目からいきなり3秒の合図になり、よそ見のうちにこげて材料集めに戻った（レビュー 2026-12-23）。
 * @param {Life4} s 書類
 * @return {number | null} 作った数。覚え終えていれば null
 */
export function learnCook4(s: Life4): number | null {
  const st = introSteps().find((x) => {
    const c = condOf(x.ev);
    return c.kind === "count" && c.hobby === "cook";
  });
  if (!st || introDone(s, st)) return null;
  const {n, need} = stepProgress(s, st);
  return n < need ? n : null;
}
