/**
 * 島のくらし Ver.4 の**操作の受け口**（段2。#1763）。
 *
 * 操作（行動）を1つ受けて、書類の写しを純粋な関数で次の状態にし、保存する形を返す。
 * 3〜7段（採集・旅歩き・クッキング・美食家・名所写真家）は、**自分の操作の部品（`Part4`）を
 * 1つ作って `parts.ts` の並びに1行足すだけ**で、ここに乗る。
 *
 * ## 1つの取引の流れ（1操作1取引。G-92）
 *
 * 1. **頭（`prepare`）**: 書類が無ければ作る（`fresh4`）。`v` が 4 でない始めた人の書類は
 *    書かずに保守中（VM-4）。島民レベルで開く趣味を開き、今日のデイリーが無ければ作り
 *    （VM-11）、各部品の `settle`（時間の限りのある段の締め切りなど。VM-10）を呼ぶ
 * 2. **二重**: 同じ操作の番号が控えにあれば、前の結果を返して何もしない（G-92）
 * 3. **部品の `run`**: 写しに各部品の `beforeOp`（受ける操作の名前を見て、その前に片付けるもの。
 *    休むのをやめるなど）を当ててから、写しを書き換えて、結果（`got`）と行動（`did`）を返す。断ったら
 *    写しを捨てる（頭で変わった分だけを書く）。続けて**スタミナの見張り**（`stamina.ts` の
 *    `staminaGuard`。段3）: 部品が `stamina` に書いていない動き（書いていない操作が減らす・
 *    K-12 と違う量を減らす・`eat` でない操作が戻す）は断って写しを捨てる（V-D03-2・V-D03-3・V-D03-8）
 * 4. **行動の数え（`credit`）**: 行動ごとに、導入クエストの数え（`noteEvent`）と
 *    デイリーの進み（`dailyHit`。達成したらその場で K-06 を付ける）。続けて、届いた手順を
 *    終え（K-77）、島民レベルで開く趣味を開く（K-03）。変わらなくなるまで繰り返す。島民レベルが
 *    上がったら、上がる前の上限で読んだスタミナを書いておく（`pinStamina`。V-D03-1）
 * 5. 操作の番号と結果を控え（直近 `OPS_KEEP` 件）、`rev` と `updatedAt` を進める
 * 6. **共同クエストの数え（段13）**: 通った操作の行動を `coop.ts` の `tallyOf4` に通し、足す数えを
 *    返す（口が同じ取引で島の数え札に足す。試しだけの操作は数えない。V-F01-2）
 *
 * 人ごとの書類のほかの書類（市場の出品。段12）は、操作の `reads` が取引の中で読む問いを出し、
 * 口が読んで `c.side` に入れ、`run` が書くもの（`puts`）を返し、口が同じ取引で書く。ここは
 * 問いと書くものを受け渡すだけで、置き場を知らない。
 *
 * 画面に返す形は `view4`（種・操作の控え・デイリーの操作の番号は返さない）。
 *
 * firebase の部品を読まない（読み書きは `serve.ts`）。
 */

import {OPS_KEEP, OP_ID} from "../reducer";
import {WEAR_DEFAULT} from "../rules.gen";
import {bagView4} from "./bagview";
import {level4} from "./catalog";
import {giveStarter} from "./cook";
import {soonest4, staminaMax} from "./cooldown";
import {dropHeld4, settleRares4} from "./book";
import {repair4, settlePlays4} from "./repair4";
import {questGains4, tallyOf4, type Tally4} from "./coop";
import {askOf4, asks4, dailyHit, ensureDaily, swapDaily4}
  from "./daily";
import {day4} from "./day";
import {deedOf4, deedsOf4, type Did4} from "./did";
import type {Got4} from "./got4";
import {hobbyLadder4, hobbyXp4} from "./hobbyview";
import {K} from "./k.gen";
import {placesView4} from "./places4";
import {
  pinStamina,
  staminaGuard,
  staminaView,
  type StaminaUse,
} from "./stamina";
import {
  advanceIntro,
  choosable,
  gainResident,
  introDone,
  introNext,
  introSteps,
  levelCoins,
  levelFloor,
  levelRows4,
  needAt,
  nextUnlock,
  noteEvent,
  residentLevel,
  stageOf,
  stepProgress,
  syncUnlocks,
  type World4,
} from "./level";
import {chapterGate, noteStory} from "./story";
import {
  DATA_VERSION,
  HOBBIES4,
  LEDGER_PREFIX,
  isObj,
  type Hobby4,
  type Life4,
} from "./shape";
import {type Op4, type Why4, type WhyOf4} from "./why4";

/** 本文・結果の形 */
export type Json = Record<string, unknown>;

/** どの書類に書くか: 切り替えの前の試しの書類か、本番の書類か */
export type Place4 = "trial" | "live";

/** 操作の文脈（呼ぶ側が決める。部品は読むだけ） */
export type Ctx4 = {
  uid: string;
  now: number;
  /** 島の様子（建っている名所の数など） */
  world: World4;
  /** この取引の乱数のもと（口が引く。見張りは決めた値を渡す） */
  seed: number;
  /** 操作の番号（`me` のときは空） */
  op: string;
  place: Place4;
  /**
   * 人ごとの書類のほかに読んだ書類（段12。市場の出品）。操作の `reads` は取引の中で、
   * 部品の `look` は取引のあとで読む。名前は `Read4` の `name`
   */
  side?: Readonly<Record<string, readonly Row4[]>>;
  /**
   * 広告（見本）を出してよいか（時間短縮の広告。表8-6）。口が行き先から決める（`serve.ts` の
   * `adsOn4`）。無ければ出さない
   */
  ads?: boolean;
  /**
   * 本人がキャラクターの書類を持つか（口が `Job4.card` を渡したか）。画面に返すのは有無だけで、
   * 書類の道や名前は返さない（物語の初めて起きたときの1行。VS-26・#1810）。無ければ持たない
   */
  card?: boolean;
  /**
   * 前の画面からの操作か（口が本文の印 `NAMED_MARK4` の有無から決める）。前の画面は依頼を「料理を作る」と
   * しか見せないので、デイリーを種類だけで数える（V-F01-6）
   */
  byKind?: boolean;
};

/**
 * いまの画面が操作に付ける印（本文の `named: 1`。`api4.ts`）。名指しの依頼を見せる画面だと
 * 口に伝える。前の画面からの操作（印の無い操作）が7日続けて0件になったら、`byKind` と外す
 */
export const NAMED_MARK4 = "named";

/* ============================================ 人ごとの書類のほかの書類（段12） */

/**
 * 人ごとの書類のほかに読み書きする入れ物（段12。#1773）。道は行き先（試し・本番）ごとに
 * `serve.ts` が決める（部品は道を知らない）。`jewels` は本人の書類の下のジュエルの台帳
 * （時間短縮。表8-6）
 */
export type SideCol4 = "listings" | "jewels";

/** 読む問い。`id` があれば1件、無ければ条件で引く */
export type Read4 = {
  /** 読んだものを入れる名前（`c.side[name]`） */
  name: string;
  col: SideCol4;
  id?: string;
  where?: readonly (readonly [string, "==" | "<=" | ">",
    string | number | boolean])[];
  order?: readonly (readonly [string, "asc" | "desc"])[];
  limit?: number;
  /** 取引の外の読みを、温かいインスタンスで持つ時間（ms。古くてよい売り台だけ） */
  cacheMs?: number;
};

/** 読んだ1件 */
export type Row4 = {id: string; data: Json};

/** 書く1件（中身の全部を書く。同じ取引で読んだものに重ねて作る） */
export type Put4 = {col: SideCol4; id: string; data: Json};

/** 部品の `run` が返す結果（断りの理由は、その操作が `OPS4` に書いたものだけ） */
export type Done4<O extends Op4 = Op4> =
  | {
      ok: true; got?: Got4; puts?: Put4[];
      /** 起きたことと対象（`did.ts`）。導入クエスト・物語・デイリー・島の数えは、ここだけを読む */
      did?: Did4[];
      /** 終えた記録を書いた章（物語の部品だけ。報酬は `credit` が付ける。VS-27） */
      sealed?: string[];
    }
  /**
   * 断っても書くもの（`puts`）は、人の書類を変えない片付けだけ（期限の過ぎた出品を売り台から
   * 下げる。G-44）。書いた回は、口が同じ操作を1度だけやり直す（`serve.ts`）
   */
  | {ok: false; why: WhyOf4<O>; puts?: Put4[]};

/**
 * 操作の部品の1つ（`B` は形を見たあとの本文）。操作の名前ごとの形を並べたもので、`type` に書いた名前の
 * `OPS4` に無い理由を `run` が返すと、ここの型検査で落ちる
 */
export type OpDef4<B> = {[O in Op4]: OpShape4<B, O>}[Op4];

/** 操作の部品1つの形 */
type OpShape4<B, O extends Op4> = {
  /** 操作の名前（`type`。`why4.ts` の `OPS4` に、返しうる理由といっしょに書く） */
  type: O;
  /** 本文の形だけを見る。違えば null（**何も書かず、1日の枠も使わない**。G-95） */
  parse(body: Json): B | null;
  /** 切り替えの前の試しの書類でだけ受ける */
  trialOnly?: boolean;
  /** 開いていなければ `locked` で断る趣味 */
  hobby?: Hobby4;
  /**
   * スタミナに触るなら、その形（使う行動か、料理を食べる `eat`。`stamina.ts`）。**書いていない
   * 操作がスタミナを動かしたら、受け口が断る**（段3。試しだけの操作は見張りの外）
   */
  stamina?: StaminaUse;
  /**
   * 始めた1回の中の段の呼び出し（合図を出した・押した・終える）。1日の枠は `game4-act` でなく
   * `game4-play`（K-63 × 1回の段の呼び出しの上限）で数える（V-X08-2。段5）
   */
  inPlay?: boolean;
  /**
   * 取引の中で、人ごとの書類のほかに読む書類（段12。市場の出品）。読んだものは `c.side` に入り、
   * `run` が返す `puts` を同じ取引で書く
   */
  reads?(body: B, c: Ctx4): Read4[];
  /** 書類の写しを書き換える。断るときは `{ok: false}`（写しは捨てる） */
  run(s: Life4, body: B, c: Ctx4): Done4<O>;
};

/** 並びに入れる形（本文の型を消したもの） */
export type AnyOp4 = {
  type: Op4;
  parse(body: Json): unknown;
  trialOnly?: boolean;
  hobby?: Hobby4;
  stamina?: StaminaUse;
  inPlay?: boolean;
  reads?(body: unknown, c: Ctx4): Read4[];
  run(s: Life4, body: unknown, c: Ctx4): Done4;
};

/**
 * 操作の部品を、並びに入れる形にする（本文の型は `parse` と `run` のあいだでだけ使う）。
 * @param {OpDef4} d 部品
 * @return {AnyOp4} 並びに入れる形
 */
export function defineOp<B>(d: OpDef4<B>): AnyOp4 {
  return d as unknown as AnyOp4;
}

/** 時間がたっただけでは、画面に返す欄が変わらない部品（`Part4.next` に書く） */
export const NEVER4 = "never";

/** 段ごとの部品（操作の束と、取引の頭の片付けと、画面に足す欄） */
export type Part4 = {
  /** 部品の名前（`level`・`gather` など） */
  name: string;
  ops: readonly AnyOp4[];
  /**
   * 取引の頭で呼ぶ（時間の限りのある段の締め切り・編集所の列を進めるなど。島の様子は段8で足した）。
   * 変えたら true
   */
  settle?: (s: Life4, now: number, world: World4) => boolean;
  /**
   * 操作を受ける前に、その操作の名前を見て、操作の写しに当てる（読み出しでは呼ばない。同じ操作の
   * 番号の2度目・形や関所で断った操作でも呼ばない。部品が断れば、写しごと捨てる）。島の休む場所で
   * 休んでいる人が、ほかの操作をしたら立たせる、など（段3の `rest`）
   */
  beforeOp?: (s: Life4, type: string, now: number) => void;
  /** 画面に返す形に足す欄（鍵は部品の名前） */
  view?: (s: Life4, c: Ctx4) => unknown;
  /**
   * この部品が画面に返す欄のうち、**次に中身が替わる時刻**（いま待っているものが無ければ null。時間では
   * 替わらない部品は `NEVER4`）。画面はこの時刻にくらしを読み直す（`view4` の `nextAt`）。
   *
   * **省けない。** 前は画面が、スタミナ・採集・日の切れ目だけを自分で数えていて、ペットの元気・市場の期限・
   * 編集の仕上がりは、開いたままだと古い値で止まった（2026-12-23 の総点検）。時間で替わる欄を足した人が、
   * ここで気づけるように型で求める。
   * 画面が手元の時計だけで描けるもの（鍋の合図・残り時間の字・短縮に要るジュエルの数）は数えない
   */
  next: ((s: Life4, c: Ctx4) => number | null) | typeof NEVER4;
  /**
   * 画面に返す形のために、取引のあとで読む書類（取引の外。段12。市場の売り台と自分の出品）。
   * 読んだものは `view` の `c.side` に入る
   */
  look?: (c: Ctx4) => Read4[];
};

/** 部品をまとめた並び */
export type Reg4 = {
  parts: readonly Part4[];
  ops: Readonly<Record<string, AnyOp4>>;
};

/**
 * 部品をまとめる。操作の名前が重なったら投げる（あとの段が名前をかぶせて黙って上書きしない）。
 * @param {Part4[]} parts 部品
 * @return {Reg4} 並び
 */
export function registry(parts: readonly Part4[]): Reg4 {
  const ops: Record<string, AnyOp4> = {};
  const names = new Set<string>();
  for (const p of parts) {
    if (names.has(p.name)) throw new Error(`部品の名前が重なる: ${p.name}`);
    names.add(p.name);
    for (const o of p.ops) {
      if (ops[o.type]) throw new Error(`操作の名前が重なる: ${o.type}`);
      ops[o.type] = o;
    }
  }
  return {parts, ops};
}

/** 形を見た操作 */
export type Act4 = {type: string; op: string; body: unknown};

/**
 * 要求の本文から操作を読む（`type`・`op` と、部品の `parse`）。形が違えば null。
 * @param {unknown} raw 本文
 * @param {Reg4} reg 並び
 * @return {{def: AnyOp4, act: Act4} | null} 操作
 */
export function parseAct4(
  raw: unknown,
  reg: Reg4,
): {def: AnyOp4; act: Act4} | null {
  if (!isObj(raw)) return null;
  const {type, op} = raw;
  if (typeof type !== "string" || typeof op !== "string") return null;
  if (!OP_ID.test(op)) return null;
  const def = Object.prototype.hasOwnProperty.call(reg.ops, type) ?
    reg.ops[type] : undefined;
  if (!def) return null;
  const body = def.parse(raw);
  if (body === null || body === undefined) return null;
  return {def, act: {type, op, body}};
}

/* ======================================================= 書類を作る */

/**
 * 深い写し（書類は JSON の値だけを持つ。答えは `JSON.parse(JSON.stringify(v))` と同じ: 値の無い欄は落ち、
 * 配列の中の値の無い所と数でない数は null になる）。
 *
 * 操作1回で書類を2度写す。字にして読み直すと、操作1つの計算の半分がここだった（2026-12-23 に測った）ので、
 * 素の入れ物と配列はそのまま写し、ほかの種類（時刻など）だけを字に通す。
 * @param {T} v 値
 * @return {T} 写し
 */
function clone<T>(v: T): T {
  return copy(v) as T;
}

/**
 * `clone` の中身。
 * @param {unknown} v 値
 * @return {unknown} 写し（JSON に無い値なら undefined）
 */
function copy(v: unknown): unknown {
  if (v === null || typeof v === "string" || typeof v === "boolean") return v;
  if (typeof v === "number") return Number.isFinite(v) ? v + 0 : null;
  if (typeof v !== "object") return viaText(v);
  if (Array.isArray(v)) {
    const out: unknown[] = [];
    for (let i = 0; i < v.length; i++) out.push(copy(v[i]) ?? null);
    return out;
  }
  const proto = Object.getPrototypeOf(v);
  if ((proto !== Object.prototype && proto !== null) ||
    typeof (v as Json).toJSON === "function" ||
    Object.prototype.hasOwnProperty.call(v, "__proto__")) return viaText(v);
  const out: Json = {};
  for (const k of Object.keys(v)) {
    const x = copy((v as Json)[k]);
    if (x !== undefined) out[k] = x;
  }
  return out;
}

/**
 * 字に通した写し（素の入れ物でないもの。JSON に無い値は undefined のまま返す）。
 * @param {unknown} v 値
 * @return {unknown} 写し
 */
function viaText(v: unknown): unknown {
  const t = JSON.stringify(v);
  return t === undefined ? undefined : JSON.parse(t);
}

/**
 * **書類の形の素**（表1-3 の形。`v` は 4）。欄は全部そろっていて、持ち物とコインは空。
 * 始めた人の書類（`fresh4`）と、欄の欠けた書類をそろえる（`fill4`）の両方がここから組む
 * （形を2か所に書かない。片方だけに欄を足すと、欠けた人の画面だけが崩れる）。
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {Life4} 書類
 */
export function blank4(uid: string, now: number): Life4 {
  return {
    island: LEDGER_PREFIX,
    uid,
    made: now,
    v: DATA_VERSION,
    rev: 0,
    updatedAt: now,
    ops: [],
    starterAt: now,
    residentXp: 0,
    xp: {travel: 0, cook: 0, gourmet: 0, photo: 0, pet: 0},
    hobbies: {},
    recipes: [],
    dex: {},
    best: {},
    fails: {},
    seen: [],
    cooked: {},
    wear: {item: null, x: WEAR_DEFAULT.x, y: WEAR_DEFAULT.y,
      s: WEAR_DEFAULT.s, pet: null},
    pets: [],
    petState: {},
    rares: {},
    decks: {},
    intro: {done: {}, seen: {}},
    story: {done: {}},
    coins: 0,
    bag: {},
    bagAt: {},
    stamina: {v: K["K-11"], at: now},
    trips: {},
    edit: {queue: [], lanes: {}, done: []},
    buffs: {},
    play: {},
    local: {},
    stall: {day: "", n: 0, sold: 0, coins: 0},
  };
}

/**
 * **始めた人の書類**（表1-3 の形。`v` は 4）。はじめの配りもの（V-B04-3）のコイン（K-66）と、
 * 最初のレシピとその材料（段5。`cook.ts` の `giveStarter`）を渡す。
 * @param {string} uid 本人
 * @param {number} now いま
 * @param {string} island 章の島（はじめの配りものを置く先。持ち物は章をまたいで書類の直下に持つ。U-06）
 * @return {Life4} 書類
 */
export function fresh4(uid: string, now: number,
  island: string = LEDGER_PREFIX): Life4 {
  const s = blank4(uid, now);
  s.coins = K["K-66"].coins;
  giveStarter(s, island, now);
  return s;
}

/**
 * 中まで欄をそろえる欄（決まった欄を持つもの）。ほかの入れ物の欄（`dex`・`bag` など。鍵が人ごとに違う）は、
 * 入れ物であることだけをそろえる
 */
const STRUCT4 = new Set(["xp", "wear", "intro", "story", "stamina", "edit",
  "stall"]);

/**
 * 素の欄と同じ種類の値か。素が null の欄（`wear.item`・`wear.pet`）は、null か字なら同じとみなす。
 * @param {unknown} v 書類の値
 * @param {unknown} d 素の値
 * @return {boolean} 同じ種類なら true
 */
function sameKind(v: unknown, d: unknown): boolean {
  if (d === null) return v === null || typeof v === "string";
  if (Array.isArray(d)) return Array.isArray(v);
  if (isObj(d)) return isObj(v);
  if (typeof d === "number") return typeof v === "number" && Number.isFinite(v);
  return typeof v === typeof d;
}

/**
 * **欄の欠けた書類・形の違う欄を、素の形にそろえる。**（再発防止。2026-12-11 の
 * 「画面が一部しか表示されない」の調べで、Ver.4 の読み出しは欄が欠けても落ちないが、
 * コイン・島民経験値・持つ位置が欠けた人には、画面に返す形からその欄ごと消えると分かった）
 * 値の入っている欄は触らない。欠けた欄・種類の違う欄だけを素の値（空・0・決まった位置）にする。
 * はじめの配りもの（コイン K-66・最初のレシピ）は配らない（作り直しで2度配らない）。
 * 入れ物の中の1件ずつは `repair4.ts` が検める。
 * @param {Life4} s 書類の写し（書き換える）
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {number} そろえた欄と、直した1件の数
 */
export function fill4(s: Life4, uid: string, now: number): number {
  const t = s as unknown as Json;
  const base = blank4(uid, now) as unknown as Json;
  let n = 0;
  for (const [k, d] of Object.entries(base)) {
    if (!sameKind(t[k], d)) {
      t[k] = clone(d);
      n++;
      continue;
    }
    if (!STRUCT4.has(k)) continue;
    const cur = t[k] as Json;
    for (const [k2, d2] of Object.entries(d as Json)) {
      if (sameKind(cur[k2], d2)) continue;
      cur[k2] = clone(d2);
      n++;
    }
  }
  return n + repair4(s, now) + settleRares4(s);
}

/* ======================================================= 行動の数え */

/** 1つの操作で進んだもの（`got.progress`） */
export type Progress4 = {
  /** 終えた導入クエストの手順 */
  intro: string[];
  /** 終えたデイリー */
  daily: string[];
  /** 入った島民経験値 */
  xp: number;
  /** 上がった島民レベル */
  levels: number[];
  /** 入ったコイン（レベルとデイリー） */
  coins: number;
  /** 開いた趣味（1行の知らせ。V-A05-5） */
  unlocked: Hobby4[];
  /** 終えた話の報酬（第8話から先。K-82。VS-27） */
  chapter?: {id: string; xp: number; coins: number};
};

/**
 * 空の進み。
 * @return {Progress4} 進み
 */
function noProgress(): Progress4 {
  return {intro: [], daily: [], xp: 0, levels: [], coins: 0, unlocked: []};
}

/**
 * 届いた手順を終え、開く趣味を開く（変わらなくなるまで）。
 * @param {Life4} s 書類（書き換える）
 * @param {Ctx4} c 文脈
 * @param {Progress4} p 進み（足す）
 */
function settleProgress(s: Life4, c: Ctx4, p: Progress4): void {
  for (let guard = 0; guard < 100; guard++) {
    const a = advanceIntro(s, c.now);
    const u = syncUnlocks(s, c.world, c.now);
    p.intro.push(...a.steps);
    p.xp += a.gain.xp;
    p.levels.push(...a.gain.levels);
    p.coins += a.gain.coins;
    p.unlocked.push(...u);
    if (!a.steps.length && !u.length) return;
  }
}

/**
 * **行動を数える。** 導入クエストの数えとデイリーの進み（達成したら K-06 をその場で）を付け、
 * 続けて手順と解放を進める。行動は、物語の趣味の手順（`play:`。VS-27）にも数える。
 * 島民経験値の入口は、メインストーリー（導入クエストと、第8話から先の話を終えた報酬 K-82）とデイリー（V-A04-2）。
 * 話を終えた報酬は、この操作で章の記録を書いた章（`sealed`）に付ける。記録は1度しか書かれないので、2度は付かない。
 * @param {Life4} s 書類（書き換える）
 * @param {Did4[]} did 行動
 * @param {Ctx4} c 文脈
 * @param {string[]} sealed この操作で終えた記録を書いた章
 * @return {Progress4} 進んだもの
 */
export function credit(
  s: Life4,
  did: readonly Did4[],
  c: Ctx4,
  sealed: readonly string[] = [],
): Progress4 {
  const p = noProgress();
  const lv0 = residentLevel(s.residentXp);
  for (const id of sealed) {
    const r = chapterGate(id);
    if (!r) continue;
    p.chapter = {id, xp: r.xp, coins: r.coins};
    s.coins = (Number(s.coins) || 0) + r.coins;
    p.coins += r.coins;
    const g = gainResident(s, r.xp);
    p.xp += g.xp;
    p.levels.push(...g.levels);
    p.coins += g.coins;
  }
  for (const d of did) {
    noteEvent(s, d.ev);
    noteStory(s, d.ev, c.now);
    const deed = deedOf4(d);
    const t = deed ? dailyHit(s, deed, c.op, c.now, c.byKind) : null;
    if (!t) continue;
    p.daily.push(t.id);
    const r = K["K-06"];
    s.coins = (Number(s.coins) || 0) + r.coins;
    p.coins += r.coins;
    const g = gainResident(s, r.xp);
    p.xp += g.xp;
    p.levels.push(...g.levels);
    p.coins += g.coins;
  }
  settleProgress(s, c, p);
  pinStamina(s, lv0, c.now);
  return p;
}

/* ======================================================= 取引 */

/** 取引の結果 */
export type Out4 =
  | {kind: "maintenance"}
  | {
      kind: "done";
      /** 画面に返す書類 */
      s: Life4;
      /** 書くか（変わったときだけ） */
      write: boolean;
      ok: boolean;
      why?: Why4;
      got?: Json;
      /** 同じ番号の2度目だった */
      again?: boolean;
      /** 人ごとの書類のほかに書くもの（段12。同じ取引で書く） */
      puts: Put4[];
      /**
       * 島の共同クエストに足す数え（段13。通った操作の行動から `tallyOf4` が出す。口が同じ取引で
       * 数え札に足す）。試しだけの操作・断った操作・同じ番号の2度目は持たない
       */
      tally?: Tally4 | null;
    };

/**
 * **取引の頭。** 書類が無ければ作り、開く趣味を開き、今日のデイリーを作り、部品の片付けを呼ぶ。
 * @param {Json | null} raw 書類の中身（無ければ null）
 * @param {Ctx4} c 文脈
 * @param {Reg4} reg 並び
 * @return {Life4 | null} 写し（保守中なら null）
 */
export function prepare(raw: Json | null, c: Ctx4, reg: Reg4): Life4 | null {
  let s: Life4;
  if (!raw || typeof raw.made !== "number") {
    s = {...clone(raw ?? {}), ...fresh4(c.uid, c.now, c.world.island)} as Life4;
  } else if (raw.v !== DATA_VERSION) {
    return null;
  } else {
    s = clone(raw) as unknown as Life4;
    fill4(s, c.uid, c.now);
    settlePlays4(s, c.world.island, c.now);
  }
  const p = noProgress();
  const lv0 = residentLevel(s.residentXp);
  settleProgress(s, c, p);
  pinStamina(s, lv0, c.now);
  ensureDaily(s, c.world, c.uid, c.now);
  for (const part of reg.parts) part.settle?.(s, c.now, c.world);
  dropHeld4(s);
  return s;
}

/**
 * 依頼の表（K-07）に在る種類か（表から消えた種類は、書類に残して画面に返さない）。
 * @param {object} t 依頼
 * @return {boolean} 在れば true
 */
const knownTask4 = (t: {type: string}): boolean =>
  Object.keys(K["K-07"].types).includes(t.type);

/**
 * 変わったか（書くかどうか）。
 * @param {Life4} s 写し
 * @param {Json | null} raw 読んだ中身
 * @return {boolean} 変わったか
 */
function changed(s: Life4, raw: Json | null): boolean {
  return !sameText(s, raw);
}

/**
 * 2つの値を JSON の字にしたとき、同じ字になるか（`JSON.stringify(a) === JSON.stringify(b)` と同じ答え）。
 *
 * 字にして比べると、書類1つの操作で大きい字を2つ作る。操作1つの計算の1割がここだった（2026-12-23 に測った）ので、
 * 素の入れ物と配列は歩いて比べ、違うところで止まる。鍵の並びが違えば「違う」（字にしたときと同じ）。
 * ほかの種類（時刻など）だけを字に通す。
 * @param {unknown} a 片方
 * @param {unknown} b もう片方
 * @return {boolean} 同じ字になるか
 */
function sameText(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === typeof b &&
    (typeof a === "string" || typeof a === "boolean")) return false;
  if (typeof a === "number" && typeof b === "number") {
    return !Number.isFinite(a) && !Number.isFinite(b);
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!sameText(inList(a[i]), inList(b[i]))) return false;
    }
    return true;
  }
  if (!plainBox(a) || !plainBox(b)) {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  const ka = Object.keys(a).filter((k) => hasText(a[k]));
  const kb = Object.keys(b).filter((k) => hasText(b[k]));
  if (ka.length !== kb.length) return false;
  for (let i = 0; i < ka.length; i++) {
    const k = ka[i];
    if (k !== kb[i] || !sameText(a[k], b[k])) return false;
  }
  return true;
}

/**
 * JSON の字になる値か（値の無い欄と関数は、入れ物から落ちる）。
 * @param {unknown} v 値
 * @return {boolean} なるか
 */
function hasText(v: unknown): boolean {
  return v !== undefined && typeof v !== "function" && typeof v !== "symbol";
}

/**
 * 配列の中の値（字にならない値は null になる）。
 * @param {unknown} v 値
 * @return {unknown} 値か null
 */
function inList(v: unknown): unknown {
  return hasText(v) ? v : null;
}

/**
 * 素の入れ物か（字にする決まりを自分で持つ値・配列・クラスの値は含まない）。
 * @param {unknown} v 値
 * @return {boolean} 素の入れ物か
 */
function plainBox(v: unknown): v is Json {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return (proto === Object.prototype || proto === null) &&
    typeof (v as Json).toJSON !== "function";
}

/**
 * 書く前に、書いた回数と時刻を進める。
 * @param {Life4} s 写し（書き換える）
 * @param {number} now いま
 */
function stamp(s: Life4, now: number): void {
  s.rev = (Number(s.rev) || 0) + 1;
  s.updatedAt = now;
}

/**
 * **読み出し（`me`）の取引。** その日の最初なら作ったデイリーを書く。達成できなくなった依頼は、ここでだけ
 * 替える（V-G02-9）。変わらなければ書かない。
 * @param {Json | null} raw 書類の中身
 * @param {Ctx4} c 文脈
 * @param {Reg4} reg 並び
 * @return {Out4} 結果
 */
export function me4(raw: Json | null, c: Ctx4, reg: Reg4): Out4 {
  const s = prepare(raw, c, reg);
  if (!s) return {kind: "maintenance"};
  swapDaily4(s, c.world, c.uid, c.now);
  const write = changed(s, raw);
  if (write) stamp(s, c.now);
  return {kind: "done", s, write, ok: true, puts: []};
}

/**
 * **操作の取引。**
 * @param {Json | null} raw 書類の中身
 * @param {Act4} act 操作
 * @param {AnyOp4} def 操作の部品
 * @param {Ctx4} c 文脈（`op` は `act.op`）
 * @param {Reg4} reg 並び
 * @return {Out4} 結果
 */
export function act4(
  raw: Json | null,
  act: Act4,
  def: AnyOp4,
  c: Ctx4,
  reg: Reg4,
): Out4 {
  const s = prepare(raw, c, reg);
  if (!s) return {kind: "maintenance"};
  const headOnly = (ok: boolean, extra: Partial<Out4> = {}): Out4 => {
    const write = changed(s, raw);
    if (write) stamp(s, c.now);
    return {kind: "done", s, write, ok, puts: [], ...extra} as Out4;
  };
  const prev = (s.ops ?? []).find((o) => isObj(o) && o.op === act.op);
  if (prev) {
    return headOnly(true, {again: true,
      ...(prev.got !== undefined ? {got: prev.got as Json} : {})});
  }
  if (def.trialOnly && c.place !== "trial") {
    return headOnly(false, {why: "closed"});
  }
  if (def.hobby && !s.hobbies?.[def.hobby]) {
    return headOnly(false, {why: "locked"});
  }
  const work = clone(s);
  const before = new Set(Object.keys(work.hobbies ?? {}));
  for (const part of reg.parts) part.beforeOp?.(work, act.type, c.now);
  const r = def.run(work, act.body, c);
  if (!r.ok) return headOnly(false, {why: r.why, puts: r.puts ?? []});
  const guard = def.trialOnly ? null :
    staminaGuard(def.stamina, s, work, c.now);
  if (guard) return headOnly(false, {why: guard});
  /* 買っただけの品が手元から無くなったら、着せ替えから外す（減る操作の全部を、ここの1か所で。V-A02-3） */
  dropHeld4(work);
  const p = credit(work, r.did ?? [], c, r.sealed ?? []);
  for (const h of Object.keys(work.hobbies ?? {}) as Hobby4[]) {
    if (!before.has(h) && !p.unlocked.includes(h)) p.unlocked.push(h);
  }
  const moved = p.intro.length || p.daily.length || p.xp || p.coins ||
    p.levels.length || p.unlocked.length;
  const deeds = def.trialOnly ? [] : deedsOf4(r.did ?? []);
  const quest = questGains4(c.world.coop?.plots, deeds);
  /* 経験値は、どの部品から入っても、前と後の差で1度だけ言う（`got4.ts`） */
  const xp: Partial<Record<Hobby4, number>> = {};
  for (const h of HOBBIES4) {
    const n = (Number(work.xp?.[h]) || 0) - (Number(s.xp?.[h]) || 0);
    if (n > 0) xp[h] = n;
  }
  const got: Got4 = {...(r.got ?? {}),
    ...(Object.keys(xp).length ? {xp} : {}),
    ...(moved ? {progress: p} : {}),
    ...(quest.length ? {quest} : {})};
  work.ops = [...(work.ops ?? []), {op: act.op, got}].slice(-OPS_KEEP);
  stamp(work, c.now);
  /* 共同クエストの数え（V-F01-2）。数えるのはここの1か所で、各段の操作は変えない */
  const tally = tallyOf4(deeds);
  return {kind: "done", s: work, write: true, ok: true, got,
    puts: r.puts ?? [], tally};
}

/* ======================================================= 画面に返す形 */

/**
 * 画面に返す形の中身が、次に替わる時刻（スタミナの次の1つと、部品ごとの `next` のいちばん早いもの）。
 * @param {Life4} s 書類
 * @param {Ctx4} c 文脈
 * @param {Reg4} reg 並び
 * @return {number | null} 時刻（待っているものが無ければ null）
 */
function nextAt4(s: Life4, c: Ctx4, reg: Reg4): number | null {
  return soonest4([staminaView(s, c.now).nextAt, ...reg.parts.map((p) =>
    p.next === NEVER4 ? null : p.next(s, c))], c.now);
}

/**
 * **画面に返す形。** 種・操作の控え・デイリーに控えた操作の番号は返さない。
 * @param {Life4} s 書類
 * @param {Ctx4} c 文脈
 * @param {Reg4} reg 並び
 * @return {Json} 画面に返す形
 */
export function view4(s: Life4, c: Ctx4, reg: Reg4): Json {
  const lv = residentLevel(s.residentXp);
  const floor = levelFloor(lv);
  const next = introNext(s);
  const steps = introSteps();
  const today = day4(c.now);
  const daily = s.daily && s.daily.day === today ? s.daily : null;
  const out: Json = {
    place: c.place,
    /* 口の時計。画面は端末の時計でなく、これに合わせた時計で「帰ってきた・できた」を見る（VU-92） */
    now: c.now,
    day: today,
    coins: s.coins,
    stamina: staminaView(s, c.now),
    resident: {
      level: lv,
      xp: s.residentXp,
      into: s.residentXp - floor,
      need: needAt(lv),
      nextCoins: levelCoins(lv + 1),
    },
    next: nextUnlock(s),
    /* 施設が使えるか（画面は自分で判定しない。`places4.ts`） */
    places: placesView4(s),
    /*
     * 島民レベルの画面の表（レベル1から現在の5つ先まで。VU-25・VU-27）。画面は式を組み直さない
     */
    levels: levelRows4(s, staminaMax),
    /* 持ち物の画面の1つの欄（全種類・手に入れた新しい順・珍品。VU-31〜VU-33） */
    bag: bagView4(s),
    /* キャラクターを持つかだけ（書類の道は返さない。#1810） */
    card: c.card === true,
    /*
     * 趣味の画面の習熟度の札（VU-21）: 経験値の進みとレベルの梯子（5つとも。まだ開いていない趣味の画面も
     * 開けるので、梯子も返す。VU-24・決定の記録 0105。`hobbyview.ts`）。画面は式を組み直さない
     */
    hobbies: HOBBIES4.map((h) => ({
      id: h,
      open: !!s.hobbies?.[h],
      by: s.hobbies?.[h]?.by ?? null,
      level: level4(Number(s.xp?.[h]) || 0),
      ...hobbyXp4(s, h),
      ladder: hobbyLadder4(s, h, c.world),
    })),
    choice: choosable(s, c.world),
    intro: {
      done: steps.filter((st) => introDone(s, st)).length,
      total: steps.length,
      step: next ? {
        ev: next.ev,
        label: next.label,
        xp: next.xp,
        stage: next.stage,
        reachable: next.stage <= stageOf(lv),
        ...stepProgress(s, next),
      } : null,
    },
    /*
     * 名指しできるもの（画面の帯・「いまやること」・島クエストは、ここからだけ引く。`daily.ts` の `asks4`）
     */
    asks: asks4(s, c.world, c.now),
    daily: {
      day: today,
      reward: K["K-06"],
      tasks: (daily?.tasks ?? []).filter(knownTask4).map((t) => ({
        id: t.id, type: t.type, need: t.need, n: t.n, done: t.done !== null,
        /* `target` は前の画面が読む種類の別。いまの画面は `on` を読む */
        target: t.target,
        ...askOf4(t),
      })),
    },
  };
  for (const part of reg.parts) {
    if (part.view) out[part.name] = part.view(s, c);
  }
  out.nextAt = nextAt4(s, c, reg);
  return out;
}
