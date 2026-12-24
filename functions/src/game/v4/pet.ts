/**
 * 島のくらし Ver.4 の**ペット**（`docs/island-game-v4.md` 15章 V-C08-1〜V-C08-9・
 * V-C09-1〜V-C09-6、16章のペットの行。段9。#1770。移行の文書 表8-1 T-09）。
 *
 * ## 迎える（V-C09-1〜V-C09-3）
 *
 * - 迎えられるのは、配信で出会った動物（いまのペット屋の一覧 `PETS`。`catalog.ts` の `PETS4`）。
 *   1匹ずつ1度だけ。値段は迎える順で決まる（K-47 の `byOrder`。何匹目かで読み、子の種類で変えない）
 * - 飼える数は、ペットの習熟度で増える（K-48 の `atLevel`。届いた段の数）。迎えられる動物も、
 *   この段で増える形で読む（種類ごとの段は K に無い。移行の文書 表2-13）
 * - 売る・手放す操作は置かない。ペットから出るコインは無い（V-C09-3。コインが動くのは迎えるときの
 *   支払いだけ）。迎えた子は図鑑の「ペット」の部に `p:<ペット>` で載る（V-E03-1）
 * - **迎えると、その子の物語（`pet:<ペット>`。`items.ts`）が始まり、物語を終えると連れて帰る**（V-C09-1・物語の仕様
 *   VS-19 表4-0。決定の記録 0092）。コインは迎えたときに払い、連れて帰る（`bringPet4`）ときに `pets` に入る。
 *   物語のあいだの子も、飼える数と次の値段の数に入れる（2度払い・数の抜け道を作らない）
 *
 * ## 世話（V-C08-1〜V-C08-5）
 *
 * - 世話は6つ: なでる・ご飯・お風呂・遊ぶ・芸・散歩（K-49 の鍵）。どれも、その子の親密度と、
 *   飼い主のペットの経験値（K-49）が入る。経験値の入口は `mastery.ts` の `gainHobbyXp` の1本
 * - ご飯のほかの5つは、種類ごとに間隔（K-18）を置く。最後にした時刻（`care.<種類>`）だけを書き、
 *   読むときに比べる（V-D06-3）。日の区切りで戻す数えは置かない（V-C08-4）
 * - 遊ぶ・芸は元気（K-17）を使う。元気は時間で戻る量で、足りなくても、なでる・ご飯・お風呂・散歩はできる
 *   （V-C08-3）。元気の書き方はスタミナと同じ量の部品（`cooldown.ts` の `meterUse`）
 * - **ご飯は間隔で区切らず、満腹度で区切る**（V-C08-4）: 満腹度に料理1皿ぶん（K-72 の `perDish`）を
 *   入れても上限を超えないときだけ出せる（K-18 に `feed` は無い）
 * - 遊ぶ・芸の練習を K-50 の回数重ねると、芸を上から順に1つ覚え、図鑑に `k:<ペット>.<芸>` で載る
 *   （V-C08-8）。練習の回数は `tricks.<芸>` に持つ
 *
 * ## 満腹度（V-C08-5・V-C08-6。V-G06-1 の例外）
 *
 * - `full`（ある時点の値）と `fullAt`（その時刻）だけを持ち、**読むたびに計算する**: 1時間に
 *   K-72 の `lossPerHour` ずつ減り、0 で止まる。ご飯の皿でだけ戻る。歩いた距離では減らない
 * - 機嫌の線（K-72 の `moodLine`）より下のあいだは、世話で入る親密度と経験値に K-72 の
 *   `growthMult` を掛ける（端数は切り捨て）。ご飯は、食べたあとの満腹度で見る（数値の試算と同じ）
 * - 不利益はこれだけ。親密度・元気・覚えた芸は時間で下がらない。病気・病院代・逃げる形・散歩の
 *   時刻（`walkAt`）を置かない
 *
 * ペットに品質の星を付けない（V-C08-9）。ペットの施設を共同クエストで開かない（V-C09-6）ので、
 * 島の様子（建った施設）を読まない。着せ替えで連れて歩く（V-C09-4）のは、図鑑と着せ替えの段（#1771）。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {PETS} from "../rules.gen";
import {bagEntries4, itemCount4, takeItem4} from "./bag";
import {firstDex} from "./book";
import {isPet} from "./catalog";
import {recipe4} from "./cook";
import {PET_TRICKS4} from "./content4";
import {
  energyRule,
  meterNextAt,
  meterRead,
  meterUse,
  recoverMs,
  slotWait,
  soonest4,
  type CareKind,
} from "./cooldown";
import {
  itemDone4, itemStarted4, startItem4, startedItems4, storyId4,
} from "./items";
import {K} from "./k.gen";
import {gainHobbyXp, hobbyLevel4} from "./mastery";
import {parseDishKey} from "./quality";
import {type Life4, type PetState4} from "./shape";
import {type WhyOf4} from "./why4";

const H = 3_600_000;

/* ======================================================= 世話の種類 */

/** 世話の6つ（V-C08-1。K-49 の鍵。画面に並べる順） */
export const CARES4 = ["pet", "feed", "bath", "play", "trick", "walk"] as const;
export type Care4 = typeof CARES4[number];

/** ご飯のほかの5つ（間隔 K-18 で区切る世話） */
export const TIMED_CARES4: readonly CareKind[] =
  ["pet", "bath", "play", "trick", "walk"];

/**
 * 間隔で区切る世話か。
 * @param {string} kind 世話
 * @return {boolean} そうなら true
 */
export function isTimedCare(kind: string): kind is CareKind {
  return (TIMED_CARES4 as readonly string[]).includes(kind);
}

/**
 * その世話が使う元気（K-17。遊ぶ・芸だけ。ほかは 0）。
 * @param {Care4} kind 世話
 * @return {number} 元気
 */
export function energyCost(kind: Care4): number {
  const k = K["K-17"];
  if (kind === "play") return k.play;
  if (kind === "trick") return k.trick;
  return 0;
}

/* ======================================================= 習熟度で決まるもの */

/**
 * 飼える数（K-48: 届いた段の数）。
 * @param {number} level ペットの習熟度
 * @return {number} 飼える数
 */
export function petCap(level: number): number {
  return K["K-48"].atLevel.filter((lv) => level >= lv).length;
}

/**
 * 次に飼える数が増えるレベル（もう増えなければ null）。
 * @param {number} level ペットの習熟度
 * @return {number | null} レベル
 */
export function nextCapLevel(level: number): number | null {
  return K["K-48"].atLevel.find((lv) => lv > level) ?? null;
}

/**
 * 迎えるコイン（K-47: 迎える順。`n` はもう迎えている数）。
 * @param {number} n 迎えている数
 * @return {number} コイン
 */
export function adoptPrice(n: number): number {
  const b = K["K-47"].byOrder;
  return b[Math.min(Math.max(0, n), b.length - 1)];
}

/**
 * 芸を1つ覚えるまでの練習の回数（K-50。レベルごとに減り、下限で止まる）。
 * @param {number} level ペットの習熟度
 * @return {number} 回数
 */
export function trickNeed(level: number): number {
  const k = K["K-50"];
  return Math.max(k.min, k.base - k.perLevel * (level - 1));
}

/* ======================================================= 満腹度 */

/**
 * 書いた満腹度と時刻（壊れた欄は、上限をその時刻に置いたものとして読む）。
 * @param {Partial<PetState4> | undefined} p その子の様子
 * @param {number} now いま
 * @return {{v: number, at: number}} 書いた値と時刻
 */
function fullOf(p: Partial<PetState4> | undefined, now: number):
  {v: number; at: number} {
  const F = K["K-72"];
  const v = typeof p?.full === "number" && Number.isFinite(p.full) ?
    Math.min(F.max, Math.max(0, p.full)) : F.max;
  const at = typeof p?.fullAt === "number" && Number.isFinite(p.fullAt) ?
    p.fullAt : now;
  return {v, at};
}

/**
 * **いまの満腹度**（K-72。1時間に `lossPerHour` ずつ減り、0 で止まる。V-C08-5）。
 * 数値の試算（`tools/game/v4sim/sim.mjs` の `fullness`）と同じ式。
 * @param {Partial<PetState4> | undefined} p その子の様子
 * @param {number} now いま
 * @return {number} 満腹度（小数のまま）
 */
export function fullNow(p: Partial<PetState4> | undefined, now: number):
  number {
  const f = fullOf(p, now);
  const lost = (Math.max(0, now - f.at) / H) * K["K-72"].lossPerHour;
  return Math.max(0, f.v - lost);
}

/**
 * 満腹度が機嫌の線（K-72 の `moodLine`）より下か。
 * @param {number} full 満腹度
 * @return {boolean} 下なら true
 */
export function moodLow(full: number): boolean {
  return full < K["K-72"].moodLine;
}

/**
 * 機嫌の線を下回る時刻（もう下なら null）。
 * @param {Partial<PetState4> | undefined} p その子の様子
 * @param {number} now いま
 * @return {number | null} 時刻
 */
export function lowAt(p: Partial<PetState4> | undefined, now: number):
  number | null {
  const F = K["K-72"];
  if (moodLow(fullNow(p, now))) return null;
  const f = fullOf(p, now);
  return f.at + ((f.v - F.moodLine) / F.lossPerHour) * H;
}

/**
 * 満腹度が 0 になる時刻（もう 0 なら null）。
 * @param {Partial<PetState4> | undefined} p その子の様子
 * @param {number} now いま
 * @return {number | null} 時刻
 */
export function emptyAt(p: Partial<PetState4> | undefined, now: number):
  number | null {
  if (fullNow(p, now) <= 0) return null;
  const f = fullOf(p, now);
  return f.at + (f.v / K["K-72"].lossPerHour) * H;
}

/**
 * ご飯をあげられるか（満腹度に1皿ぶんの空きがあるか。V-C08-4。試算の `petCare` と同じ比べ方）。
 * @param {number} full 満腹度
 * @return {boolean} あげられるなら true
 */
export function feedRoom(full: number): boolean {
  const F = K["K-72"];
  return !(full > F.max - F.perDish);
}

/**
 * 育ちの倍率（機嫌の線より下なら K-72 の `growthMult`。V-C08-5）。
 * @param {number} full 満腹度
 * @return {number} 倍率
 */
export function growthOf(full: number): number {
  return moodLow(full) ? K["K-72"].growthMult : 1;
}

/* ======================================================= 1匹の様子 */

/**
 * 迎えたときの様子（移行 VM-28 と同じ形: 親密度 0・元気は上限・満腹度は上限・世話と芸は空）。
 * @param {number} now いま
 * @return {PetState4} 様子
 */
export function newPet4(now: number): PetState4 {
  return {bond: 0, energy: Number(K["K-17"].max), energyAt: now,
    full: Number(K["K-72"].max), fullAt: now, care: {}, tricks: {}};
}

/**
 * 迎えた子の様子を写しにして、書類に差し戻す（書き換える1匹ぶん）。欄が欠けていれば埋める。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id ペット
 * @param {number} now いま
 * @return {PetState4} 書き換えてよい様子
 */
function petOf(s: Life4, id: string, now: number): PetState4 {
  const cur = s.petState?.[id];
  const base = newPet4(now);
  const p: PetState4 = {...base, ...(cur ?? {})};
  if (!(typeof p.bond === "number" && Number.isFinite(p.bond))) p.bond = 0;
  p.care = {...(cur?.care ?? {})};
  p.tricks = {...(cur?.tricks ?? {})};
  const f = fullOf(cur, now);
  p.full = f.v;
  p.fullAt = f.at;
  s.petState = {...s.petState, [id]: p};
  return p;
}

/**
 * 迎えているか。
 * @param {Life4} s 書類
 * @param {string} id ペット
 * @return {boolean} 迎えているなら true
 */
export function hasPet(s: Life4, id: string): boolean {
  return Array.isArray(s.pets) && s.pets.includes(id);
}

/* ======================================================= 操作 */

/**
 * 迎えた結果（`got.adopted`）。`story` は始まった物語の id（物語を終えると連れて帰る。`bringPet4`）、`n` は
 * 迎えた数（物語のあいだの子を含む）
 */
export type Adopted4 = {pet: string; price: number; n: number; story: string};

/**
 * 物語のあいだの子（迎えて、まだ連れて帰っていない。始めた順）。
 * @param {Life4} s 書類
 * @return {string[]} ペット
 */
export function petsOnStory(s: Life4): string[] {
  const pets = Array.isArray(s.pets) ? s.pets : [];
  return startedItems4(s).filter((x) => x.startsWith("pet:"))
    .map((x) => x.slice(4))
    .filter((id) => !pets.includes(id) && !itemDone4(s, storyId4("pet", id)));
}

/**
 * **迎える**（V-C09-1・V-C09-2）: コインを払い、その子の物語を始める（連れて帰るのは物語の最後。`bringPet4`）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id ペット
 * @return {Adopted4 | {why: string}} 結果か、断った理由
 */
export function adopt4(s: Life4, id: string):
  Adopted4 | {why: WhyOf4<"pet.adopt">} {
  if (!isPet(id)) return {why: "bad-request"};
  const pets = Array.isArray(s.pets) ? s.pets : [];
  const story = storyId4("pet", id);
  if (pets.includes(id) || itemStarted4(s, story)) return {why: "already"};
  const n = pets.length + petsOnStory(s).length;
  if (n >= petCap(hobbyLevel4(s, "pet"))) return {why: "cap"};
  const price = adoptPrice(n);
  const coins = Number(s.coins) || 0;
  if (coins < price) return {why: "coins"};
  s.coins = coins - price;
  startItem4(s, story);
  return {pet: id, price, n: n + 1, story};
}

/** 連れて帰った結果（物語の最後の手順。`bonus` は図鑑に初めて載った上乗せ K-55。V-E03-6・移行の文書 表2-15） */
export type Brought4 = {pet: string};

/**
 * **連れて帰る**（物語の最後の手順 `reward:pet:<ペット>`。V-C09-1）: `pets` に入れ、様子を置く。
 * 図鑑に載せるのは物語の手順の側（`story.ts`。図鑑を書く操作は `story.step`）。
 * もう連れていれば何もしない。コインは迎えたときに払ってある（ここでは動かさない）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id ペット
 * @param {number} now いま
 * @return {Brought4 | null} 結果（連れていた・知らない子なら null）
 */
export function bringPet4(s: Life4, id: string, now: number): Brought4 | null {
  if (!isPet(id)) return null;
  const pets = Array.isArray(s.pets) ? s.pets : [];
  if (pets.includes(id)) return null;
  s.pets = [...pets, id];
  s.petState = {...s.petState, [id]: newPet4(now)};
  return {pet: id};
}

/** 世話をした結果（`got.cared`） */
export type Cared4 = {
  pet: string;
  kind: Care4;
  /** 入った親密度と経験値（機嫌が下がっていれば `growthMult` を掛けて切り捨てた数） */
  bond: number;
  xp: number;
  /** 機嫌が下がっていて、育ちが遅かったか */
  low: boolean;
  /** 経験値が入る前と後のペットの習熟度 */
  from: number;
  to: number;
  /**
   * この世話で覚えた芸（無ければ null）。芸は図鑑に載っても上乗せ（K-55）を足さない（移行の文書 表2-15・
   * 表2-17。世話を重ねると自然に覚えるもので、足すとペットの習熟が試算の線より早く上限に届く）
   */
  trick: string | null;
};

/**
 * 遊ぶ・芸の練習を1回数え、届いたら芸を1つ覚える（V-C08-8）。回数は入ったあとのレベルで読む
 * （数値の試算と同じ）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id ペット
 * @param {PetState4} p その子の様子（書き換える）
 * @param {number} now いま
 * @return {string | null} 覚えた芸
 */
function practice(s: Life4, id: string, p: PetState4, now: number):
  string | null {
  const next = PET_TRICKS4.find((t) =>
    s.dex?.[`k:${id}.${t.id}`] === undefined);
  if (!next) return null;
  const n = (Number(p.tricks?.[next.id]) || 0) + 1;
  p.tricks = {...p.tricks, [next.id]: n};
  if (n < trickNeed(hobbyLevel4(s, "pet"))) return null;
  firstDex(s, `k:${id}.${next.id}`, now);
  return next.id;
}

/**
 * 世話で育つ（親密度と経験値。機嫌が下がっていれば遅くなる。V-C08-1・V-C08-5）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id ペット
 * @param {PetState4} p その子の様子（書き換える）
 * @param {Care4} kind 世話
 * @param {number} full 育ちを決める満腹度
 * @param {number} now いま
 * @return {Cared4} 結果
 */
function grow(
  s: Life4,
  id: string,
  p: PetState4,
  kind: Care4,
  full: number,
  now: number,
): Cared4 {
  const mult = growthOf(full);
  const g = K["K-49"];
  const bond = Math.floor(g.intimacy[kind] * mult);
  p.bond = (Number(p.bond) || 0) + bond;
  const x = gainHobbyXp(s, "pet", g.xp[kind] * mult);
  const trick = kind === "play" || kind === "trick" ?
    practice(s, id, p, now) : null;
  return {pet: id, kind, bond, xp: x.xp, low: mult < 1, from: x.from,
    to: x.to, trick};
}

/**
 * **ご飯のほかの世話**（なでる・お風呂・遊ぶ・芸・散歩。V-C08-3・V-C08-4）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id ペット
 * @param {CareKind} kind 世話
 * @param {number} now いま
 * @return {Cared4 | {why: string}} 結果か、断った理由
 */
export function care4(s: Life4, id: string, kind: CareKind, now: number):
  Cared4 | {why: WhyOf4<"pet.care">} {
  if (!hasPet(s, id)) return {why: "no-pet"};
  if (!isTimedCare(kind)) return {why: "bad-request"};
  const last = s.petState?.[id]?.care?.[kind];
  if (slotWait(last, recoverMs("care", kind), now) > 0) return {why: "not-now"};
  const cost = energyCost(kind);
  const was = s.petState?.[id];
  const left = cost > 0 ? meterUse({v: was?.energy, at: was?.energyAt}, cost,
    energyRule(), now) : null;
  if (cost > 0 && !left) return {why: "energy"};
  const p = petOf(s, id, now);
  if (left) {
    p.energy = left.v;
    p.energyAt = left.at;
  }
  p.care = {...p.care, [kind]: now};
  return grow(s, id, p, kind, fullNow(p, now), now);
}

/** ご飯をあげた結果（`got.fed`） */
export type Fed4 = Cared4 & {key: string; full: number};

/**
 * **ご飯**（V-C08-4・V-C08-7）。図鑑に載った料理（自分で作ったことのある料理）で、
 * 料理の表の印（`RECIPES4` の `pet`）がある皿だけ。満腹度に1皿ぶんの空きがあるときだけ。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id ペット
 * @param {string} key 皿の鍵（`d:<料理>:<星>`）
 * @param {string} island 章の島（持ち物の部品の形をそろえる引数）
 * @param {number} now いま
 * @return {Fed4 | {why: string}} 結果か、断った理由
 */
export function feed4(
  s: Life4,
  id: string,
  key: string,
  island: string,
  now: number,
): Fed4 | {why: WhyOf4<"pet.feed">} {
  if (!hasPet(s, id)) return {why: "no-pet"};
  const d = parseDishKey(key);
  const r = d ? recipe4(d.dish) : null;
  if (!d || !r) return {why: "bad-request"};
  if (!r.pet) return {why: "not-food"};
  if (s.dex?.[`d:${d.dish}`] === undefined) return {why: "not-dex"};
  if (itemCount4(s, island, key) < 1) return {why: "no-item"};
  const cur = fullNow(s.petState?.[id], now);
  if (!feedRoom(cur)) return {why: "full"};
  takeItem4(s, island, key, 1);
  const p = petOf(s, id, now);
  p.full = Math.min(K["K-72"].max, cur + K["K-72"].perDish);
  p.fullAt = now;
  return {...grow(s, id, p, "feed", p.full, now), key, full: p.full};
}

/* ======================================================= 画面に返す形 */

/** 1匹の様子（画面） */
export type PetOne4 = {
  id: string;
  name: string;
  art: string | null;
  bond: number;
  energy: {v: number; max: number; nextAt: number | null};
  full: {
    /** 満腹度（切り捨てた整数） */
    v: number;
    max: number;
    /** 機嫌の線より下か */
    low: boolean;
    /** 機嫌の線を下回る時刻（もう下なら null） */
    lowAt: number | null;
    /** 1皿ぶんの空きがあるか */
    room: boolean;
  };
  /** ご飯のほかの世話（`at` は次にできる時刻。いまできるなら null） */
  cares: {kind: CareKind; at: number | null; cost: number}[];
  tricks: {
    learned: string[];
    next: {id: string; n: number; need: number} | null;
  };
};

/** ペットの欄（`view4` の `pet`） */
export type PetView4 = {
  open: boolean;
  level: number;
  /** 飼える数・迎えている数・次に飼える数が増えるレベル */
  cap: number;
  have: number;
  capAt: number | null;
  /** 次に迎えるコイン（飼える数に届いていれば null） */
  price: number | null;
  trickNeed: number;
  /** 満腹度の上限・機嫌の線・1皿で戻る量（K-72） */
  line: {max: number; mood: number; perDish: number};
  /** 配信で出会った動物（迎えたか） */
  shop: {id: string; name: string; from: string; art: string;
    adopted: boolean;
    /** 迎えて、物語のあいだ（終えると連れて帰る。V-C09-1） */
    story: boolean}[];
  pets: PetOne4[];
  /** ご飯にできる皿（図鑑に載った料理で、印のあるもの） */
  dishes: {key: string; dish: string; star: number; n: number}[];
  /** 芸の名前（覚える順） */
  trickNames: {id: string; name: string}[];
};

/**
 * **いま、その世話ができるか**（デイリーの世話の依頼。V-G02-5）。ご飯は、あげられる皿が手元に在り、満腹度に
 * 空きがあるとき。ほかは、間が空いていて、元気が足りるとき。
 * @param {Life4} s 書類
 * @param {string} id ペット
 * @param {Care4} kind 世話
 * @param {string} island 章の島
 * @param {number} now いま
 * @return {boolean} できるなら true
 */
export function careOpen4(
  s: Life4,
  id: string,
  kind: Care4,
  island: string,
  now: number,
): boolean {
  /* 名簿から消えた子は、画面に出ないので名指ししない */
  if (!s.hobbies?.pet || !hasPet(s, id) || !isPet(id)) return false;
  const p = s.petState?.[id];
  if (!isTimedCare(kind)) {
    return feedRoom(fullNow(p, now)) &&
      bagEntries4(s, island).some(([key]) => feedable(s, key));
  }
  const rule = energyRule();
  return slotWait(p?.care?.[kind], recoverMs("care", kind), now) <= 0 &&
    meterRead({v: p?.energy, at: p?.energyAt}, rule, now).v >=
      energyCost(kind);
}

/**
 * ご飯にできる皿か（印と図鑑）。
 * @param {Life4} s 書類
 * @param {string} key 皿の鍵
 * @return {boolean} できるなら true
 */
export function feedable(s: Life4, key: string): boolean {
  const d = parseDishKey(key);
  const r = d ? recipe4(d.dish) : null;
  return !!d && !!r && r.pet && s.dex?.[`d:${d.dish}`] !== undefined;
}

/** 元気の量を読み直す刻み（点）。1点ごと（90秒）に読むと、画面を開いているだけで1時間に60回を超える */
const ENERGY_STEP = 5;

/**
 * 元気を次に読み直す時刻。元気を使う世話（遊ぶ・芸）ができるところまで戻る時（灰色のボタンが押せるようになる）は
 * ちょうど、量だけが増えるあいだは、どの子も同じ刻みの切れ目（子が増えても、読む回数は増えない）。
 * @param {PetState4 | undefined} p その子の記録
 * @param {number} now いま
 * @return {number | null} 時刻（満ちていれば null）
 */
function energyNextAt(p: PetState4 | undefined, now: number): number | null {
  const m = {v: p?.energy, at: p?.energyAt};
  const next = meterNextAt(m, energyRule(), now);
  if (next === null) return null;
  const v = Math.floor(meterRead(m, energyRule(), now).v);
  const k = K["K-17"];
  const step = k.secPerPoint * 1000;
  const aim = Math.min(...[k.play, k.trick, k.max].filter((x) => x > v));
  const grid = ENERGY_STEP * step;
  return Math.min(next + (aim - v - 1) * step,
    (Math.floor(now / grid) + 1) * grid);
}

/**
 * ペットの欄が次に替わる時刻: 元気が押せるところまで戻る（`energyNextAt`）・世話がまたできる・満腹度が1つ減る（機嫌の線も1皿ぶんの空きも、
 * 満腹度の1つの替わり目で変わる）。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {number | null} 時刻（待っているものが無ければ null）
 */
export function petsNextAt4(s: Life4, now: number): number | null {
  if (!s.hobbies?.pet) return null;
  const perPoint = H / K["K-72"].lossPerHour;
  const ids = (Array.isArray(s.pets) ? s.pets : []).filter((id) => isPet(id));
  return soonest4(ids.flatMap((id) => {
    const p = s.petState?.[id];
    const full = fullNow(p, now);
    /* ちょうどの整数を下回った次の1ミリ秒で、切り捨てた数が1つ減る */
    const less = full > 0 ?
      Math.floor(now + (full - Math.floor(full)) * perPoint) + 1 : null;
    return [
      energyNextAt(p, now),
      less,
      ...TIMED_CARES4.map((kind) =>
        now + slotWait(p?.care?.[kind], recoverMs("care", kind), now)),
    ];
  }), now);
}

/**
 * **画面に返すペットの欄。**
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {PetView4} 欄
 */
export function petView(s: Life4, now: number): PetView4 {
  const level = hobbyLevel4(s, "pet");
  const pets = Array.isArray(s.pets) ? s.pets : [];
  const cap = petCap(level);
  const F = K["K-72"];
  const one = (id: string): PetOne4 => {
    const p = s.petState?.[id];
    const info = PETS.find((x) => x.id === id);
    const m = {v: p?.energy, at: p?.energyAt};
    const e = meterRead(m, energyRule(), now);
    const full = fullNow(p, now);
    const dex = s.dex ?? {};
    const learned = PET_TRICKS4
      .filter((t) => dex[`k:${id}.${t.id}`] !== undefined).map((t) => t.id);
    const next = PET_TRICKS4.find((t) => !learned.includes(t.id));
    return {
      id,
      name: info?.name ?? id,
      art: info?.art ?? null,
      bond: Number(p?.bond) || 0,
      energy: {v: e.v, max: energyRule().max,
        nextAt: meterNextAt(m, energyRule(), now)},
      full: {v: Math.floor(full), max: F.max, low: moodLow(full),
        lowAt: lowAt(p, now), room: feedRoom(full)},
      cares: TIMED_CARES4.map((kind) => {
        const wait = slotWait(p?.care?.[kind], recoverMs("care", kind), now);
        return {kind, at: wait > 0 ? now + wait : null, cost: energyCost(kind)};
      }),
      tricks: {
        learned,
        next: next ? {id: next.id, n: Number(p?.tricks?.[next.id]) || 0,
          need: trickNeed(level)} : null,
      },
    };
  };
  const dishes = bagEntries4(s, "")
    .filter(([key]) => feedable(s, key))
    .map(([key, n]) => {
      const d = parseDishKey(key) as {dish: string; star: number};
      return {key, dish: d.dish, star: d.star, n};
    });
  const onStory = petsOnStory(s);
  const n = pets.length + onStory.length;
  return {
    open: !!s.hobbies?.pet,
    level,
    cap,
    have: n,
    capAt: nextCapLevel(level),
    price: n < cap ? adoptPrice(n) : null,
    trickNeed: trickNeed(level),
    line: {max: F.max, mood: F.moodLine, perDish: F.perDish},
    shop: PETS.map((x) => ({id: x.id, name: x.name, from: x.from, art: x.art,
      adopted: pets.includes(x.id) || onStory.includes(x.id),
      story: onStory.includes(x.id)})),
    // ペットの趣味が開くまで、迎えた子を欄に出さない（書類は残す。V-C09-5 の改め）
    pets: s.hobbies?.pet ? pets.filter((id) => isPet(id)).map(one) : [],
    dishes,
    trickNames: PET_TRICKS4.map((t) => ({id: t.id, name: t.name})),
  };
}
