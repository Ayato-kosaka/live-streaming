/**
 * 島のくらし Ver.4 への**移行の変換**（`docs/island-game-v4-migration.md` 2章・4章）。
 *
 * **置き場も時計も読まない純粋な関数だけ。** 書類の中身を受け取り、書く中身を返す。
 * 取引と読み書きは `store.ts`（同じ置き場の v4）、下見は `functions/tools/game_v4_dryrun.mjs`。
 *
 * - 表2-1 の57行は `ROWS`。行ごとの行き先（そのまま・変換・捨てる・新しい欄）を持ち、
 *   変換した書類ごとに、触った行を返す（見張りが57行の全部を通ったか数える）
 * - 進んでいる用事の受け取りは、**いまの口の計算そのもの**（`reducer.ts` の `reduce`）で決める
 *   （VM-16〜VM-18: いまの `errand.collect`・`cook.collect`・`farm.harvest` と同じ計算）
 * - 一覧と対応表のどちらにも無い鍵が1つでも在れば、その書類は書かずに止める（VM-22・VM-32）。
 *   `lifeOf` が読むときに黙って落とす鍵（4.5）を、移行で消さないため
 * - ご判断待ちの分岐は `answers.ts` の表だけを読む
 */

import {createHash} from "crypto";
import {
  CROPS,
  ERRAND_TIERS,
  FIELDS,
  GAME_ISLAND,
  HENS,
  HOBBIES,
  PET,
  PETS,
  PLOTS,
  STOVES,
  fertilizerPrice,
  findFacility,
  hobbyLevel,
  petLevel,
  questTotal,
  seedPrice,
  starterSeeds,
  type Act,
  type MaterialId,
  type QuestNeed,
} from "../rules.gen";
import {lifeOf, reduce, type Got, type IslandView, type Life} from "../reducer";
import {ANSWERS, type Answers} from "./answers";
import {
  DISHES4,
  INITIAL_OLD,
  bagKey4,
  carryOf,
  dexKey4,
  floorXp4,
  food4,
  goal4,
  isDish,
  isPet,
  isRare,
  knownBagKey4,
  landmark4,
  level4,
  mapXp,
  oldCap,
  oldLevel,
  projects4,
  kindsOf,
  type Project4,
} from "./catalog";
import {K} from "./k.gen";
import {
  COUNTS4,
  DATA_VERSION,
  NAMES,
  PREV_VERSION,
  isObj,
  type Count4,
  type PetState4,
  type Trip4,
} from "./shape";

/* ================================================================ 57行 */

/** 行き先（2章） */
export type Dest = "keep" | "convert" | "drop" | "new";
/** 表2-1 の1行 */
export type Row = {id: string; place: string; field: string; dest: Dest};

const P = "gamePlayers/{島}_{uid}";
const I = "gameIsland/{島}";
const L = "gameListings/{id}";
/** 表2-1（推奨の答えのときの行き先）。`rowsFor` が答えで R24・R25 を差し替える */
const ROW_LIST: ReadonlyArray<[string, string, string, Dest]> = [
  ["R01", P, "書類 ID", "keep"],
  ["R02", P, "island・uid", "keep"],
  ["R03", P, "made", "keep"],
  ["R04", P, "coins", "convert"],
  ["R05", P, "bag", "convert"],
  ["R06", P, "bagAt", "convert"],
  ["R07", P, "recipes", "keep"],
  ["R08", P, "seen", "convert"],
  ["R09", P, "cooked", "convert"],
  ["R10", P, "xp.errand", "convert"],
  ["R11", P, "xp.cook", "convert"],
  ["R12", P, "xp.farm", "convert"],
  ["R13", P, "xp.pet", "convert"],
  ["R14", P, "dex", "convert"],
  ["R15", P, "seeds", "convert"],
  ["R16", P, "hens", "convert"],
  ["R17", P, "stoves", "convert"],
  ["R18", P, "farm", "convert"],
  ["R19", P, "fert", "convert"],
  ["R20", P, "farmN", "drop"],
  ["R21", P, "wear.dish・x・y・s", "convert"],
  ["R22", P, "wear.pet", "keep"],
  ["R23", P, "pets", "keep"],
  ["R24", P, "petState.full・sick", "convert"],
  ["R25", P, "walkAt", "drop"],
  ["R26", P, "rares", "keep"],
  ["R27", P, "tutorial", "convert"],
  ["R28", P, "deck", "drop"],
  ["R29", P, "ads", "keep"],
  ["R30", P, "stall", "convert"],
  ["R31", P, "adTicket", "keep"],
  ["R32", P, "jewelDebt", "keep"],
  ["R33", P, "jewelMonth", "drop"],
  ["R34", P, "ops", "convert"],
  ["R35", P, "rev・updatedAt", "keep"],
  ["R36", P, "第1版の errand・orders・shelf", "drop"],
  ["R37", P, "新しい欄（プレイヤーごと）", "new"],
  ["R38", "gamePlayers/{id}/jewels/{grantId}", "ジュエル1件", "keep"],
  ["R39", I, "island", "keep"],
  ["R40", I, "cooks", "keep"],
  ["R41", I, "errands", "convert"],
  ["R42", I, "harvests", "drop"],
  ["R43", I, "open", "convert"],
  ["R44", I, "base・people", "convert"],
  ["R45", I, "first・rolledAt", "keep"],
  ["R46", "gameIsland/{島}/shards/{0..}", "cooks・errands・harvests・active",
    "convert"],
  ["R47", L, "key", "convert"],
  ["R48", L, "price・step", "keep"],
  ["R49", L, "qty・left・sold", "keep"],
  ["R50", L, "proceeds・live", "keep"],
  ["R51", L, "island・seller・createdAt・expiresAt・status・updatedAt", "keep"],
  ["R52", "gameIsland/{島} ほか", "新しい欄（島ごと）", "new"],
  ["R53", "gameWalk/{島}/walkers/{uid}", "近景表示の位置の印", "keep"],
  ["R54", "gameWalkPass/{uid}", "icon", "keep"],
  ["R55", "characters の書類", "wearing.dish", "keep"],
  ["R56", "ブラウザの保存", "menu-seen-2 ほか", "drop"],
  ["R57", "ブラウザの保存", "gameOverlay・gameDoor・逃げ道の段", "keep"],
];

/** 移行の道具が書かない行（ほかの持ち主が持つ。表2-1 の R53〜R57） */
export const NOT_WRITTEN: readonly string[] =
  ["R53", "R54", "R55", "R56", "R57"];

/**
 * 答えに合わせた57行（表6-2: U-04 で R24・R25 の行き先が変わる）。
 * @param {Answers} a 答え
 * @return {Row[]} 57行
 */
export function rowsFor(a: Answers = ANSWERS): Row[] {
  return ROW_LIST.map(([id, place, field, dest]) => {
    let d = dest;
    if (id === "R24") d = a.U04 === "A" ? "keep" : a.U04 === "C" ? "drop" : d;
    if (id === "R25") d = a.U04 === "A" ? "keep" : "drop";
    return {id, place, field, dest: d};
  });
}

/* ================================================================ 共通 */

/** 書類の中身 */
export type Data = Record<string, unknown>;
/** 移行の場（時刻と答え） */
export type Ctx = {now: number; answers?: Answers};

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const num = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) ? v : 0;
const add = (m: Record<string, number>, k: string, n: number): void => {
  m[k] = (m[k] ?? 0) + n;
};
const sum = (m: unknown): number =>
  isObj(m) ? Object.values(m).reduce((s: number, x) => s + num(x), 0) : 0;
const strs = (x: unknown): string[] =>
  Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : [];

/** いまの遊ぶ人の書類が持つ欄（`reducer.ts` の `Life`・`store.ts`・第1版の欄） */
export const KNOWN3: readonly string[] = [
  "island", "uid", "made", "coins", "bag", "bagAt", "recipes", "seen",
  "cooked", "xp", "dex", "seeds", "hens", "stoves", "farm", "fert", "farmN",
  "wear", "pets", "petState", "walkAt", "rares", "tutorial", "deck", "ads",
  "stall", "adTicket", "jewelDebt", "jewelMonth", "ops", "rev", "updatedAt",
  "errand", "orders", "shelf",
];
/** Ver.4 で足す欄（表1-3。いまの書類に在ってはいけない） */
export const NEW4: readonly string[] = [
  "v", "starterAt", "legacy", "pre", "residentXp", "hobbies", "best",
  "fails", "decks", "intro", "story", "stamina", "trips", "edit", "buffs",
  "play", "local", "daily", "playDay",
];

const CROP_IDS = new Set(CROPS.map((c) => c.id as string));
const TIER_IDS = new Set(ERRAND_TIERS.map((t) => t.id as string));
const HOBBY_IDS = new Set(HOBBIES.map((h) => h.id as string));
const STOVE_IDS = new Set(STOVES.map((s) => s.id));
const FIELD_IDS = new Set(FIELDS.map((f) => f.id));
const HEN_IDS = new Set(HENS.map((h) => h.id));
const PLOT_IDS = new Set(PLOTS.map((p) => p.id));
const DISH_IDS = new Set(DISHES4);

/**
 * 用事の形が、いまの `lifeOf` で読める形か（読めない用事は黙って落ちる）。
 * @param {unknown} j 用事
 * @param {string} name 名前の欄
 * @param {Set<string>} ids 名前の一覧
 * @return {boolean} 読めるか
 */
function jobOk(j: unknown, name: string, ids: ReadonlySet<string>): boolean {
  return isObj(j) && typeof j.startedAt === "number" &&
    typeof j.endsAt === "number" && typeof j[name] === "string" &&
    ids.has(j[name] as string);
}

/* ================================================================ 鍵 */

/**
 * **一覧と対応表のどちらにも無い鍵**（VM-22 の2・C-09）を、人ごとの書類から拾う。
 * いまの `lifeOf` が読むときに落とすもの（素材・料理・ペット・趣味・施設・作物・
 * 形の違う用事）は全部ここに出る。着せ替えの品だけは VM-21 で null にして控えるので出さない。
 * @param {Data} raw 書類の中身
 * @return {string[]} 読めない鍵（`欄:鍵`）
 */
export function unknownOfPlayer(raw: Data): string[] {
  const out: string[] = [];
  const bad = (field: string, key: string) => out.push(`${field}:${key}`);
  for (const k of Object.keys(raw)) {
    if (!KNOWN3.includes(k)) bad("欄", k);
  }
  if (isObj(raw.bag)) {
    for (const [k, n] of Object.entries(raw.bag)) {
      if (typeof n !== "number" || !Number.isInteger(n)) bad("bag", k);
      else if (k !== "m:veg" && !bagKey4(k)) bad("bag", k);
    }
  }
  for (const s of strs(raw.recipes)) if (!isDish(s)) bad("recipes", s);
  for (const s of strs(raw.seen)) if (!isDish(s)) bad("seen", s);
  if (isObj(raw.cooked)) {
    for (const s of Object.keys(raw.cooked)) if (!isDish(s)) bad("cooked", s);
  }
  if (isObj(raw.dex)) {
    for (const k of Object.keys(raw.dex)) if (!dexKey4(k)) bad("dex", k);
  }
  if (isObj(raw.xp)) {
    for (const h of Object.keys(raw.xp)) if (!HOBBY_IDS.has(h)) bad("xp", h);
  }
  for (const c of strs(raw.seeds)) if (!CROP_IDS.has(c)) bad("seeds", c);
  const jobs = (field: string, v: unknown, ids: ReadonlySet<string>,
    name: string, names: ReadonlySet<string>) => {
    if (v === undefined) return;
    if (!isObj(v)) {
      bad(field, "形");
      return;
    }
    for (const [id, j] of Object.entries(v)) {
      if (!ids.has(id) || !jobOk(j, name, names)) bad(field, id);
    }
  };
  jobs("hens", raw.hens, HEN_IDS, "tier", TIER_IDS);
  if (raw.hens === undefined && raw.errand !== undefined &&
    raw.errand !== null && !jobOk(raw.errand, "tier", TIER_IDS)) {
    bad("errand", "形");
  }
  jobs("stoves", raw.stoves, STOVE_IDS, "slug", DISH_IDS);
  jobs("farm", raw.farm, FIELD_IDS, "crop", CROP_IDS);
  for (const p of strs(raw.pets)) if (!isPet(p)) bad("pets", p);
  if (isObj(raw.petState)) {
    const pets = strs(raw.pets);
    for (const p of Object.keys(raw.petState)) {
      if (!pets.includes(p)) bad("petState", p);
    }
  }
  if (isObj(raw.rares)) {
    for (const r of Object.keys(raw.rares)) if (!isRare(r)) bad("rares", r);
  }
  const w = isObj(raw.wear) ? raw.wear : {};
  if (typeof w.pet === "string" && !isPet(w.pet)) bad("wear.pet", w.pet);
  return out;
}

/**
 * Ver.4 の書類に残った、Ver.4 の一覧で読めない鍵（C-09。持ち物・旅の持ち帰り）。
 * @param {Data} doc Ver.4 の書類
 * @return {string[]} 読めない鍵
 */
export function unknownOfPlayer4(doc: Data): string[] {
  const out: string[] = [];
  const bags: unknown[] = [doc.bag];
  if (isObj(doc.local)) {
    for (const l of Object.values(doc.local)) if (isObj(l)) bags.push(l.bag);
  }
  for (const b of bags) {
    if (!isObj(b)) continue;
    for (const k of Object.keys(b)) if (!knownBagKey4(k)) out.push(`bag:${k}`);
  }
  if (isObj(doc.trips)) {
    for (const t of Object.values(doc.trips)) {
      const items = isObj(t) && isObj(t.haul) ? t.haul.items : null;
      if (!isObj(items)) continue;
      for (const k of Object.keys(items)) {
        if (!knownBagKey4(k)) out.push(`trips:${k}`);
      }
    }
  }
  return out;
}

/* ================================================================ 人 */

/** 人ごとの書類の変換の結果 */
export type PlayerOut =
  | {kind: "skip"; why: "not-started" | "already"}
  | {kind: "stop"; unknown: string[]}
  | {kind: "write"; doc: Data; rows: string[]};

const NO_ISLAND: IslandView = {cooks: {}, harvests: {}, errands: {}, open: {},
  base: {}, people: {}, first: null};

/**
 * 持ち物を Ver.4 の鍵で数える（R05・R06）。いまの `lifeOf` が読んだ持ち物に、
 * **`lifeOf` が読むときに落とした鍵**（いまの一覧に無く、対応表に在る素材）を
 * 書類の字から足す（4.5 の落とし穴を、移行で消さない）。`m:veg` は `lifeOf` の配り直しのまま。
 * @param {Data} raw 書類の中身
 * @param {Life} life0 受け取りの前に読んだくらし
 * @param {Life} life1 受け取りのあとのくらし（持ち物はここから）
 * @return {{bag: Record<string, number>, bagAt: Record<string, number>}} 持ち物
 */
export function bag4(
  raw: Data,
  life0: Life,
  life1: Life,
): {bag: Record<string, number>; bagAt: Record<string, number>} {
  const bag: Record<string, number> = {};
  const bagAt: Record<string, number> = {};
  const put = (k: string, n: number, t: unknown) => {
    const k4 = bagKey4(k);
    if (!k4) throw new Error(`持ち物の鍵が写せない: ${k}`);
    add(bag, k4, n);
    if (typeof t === "number") bagAt[k4] = Math.max(bagAt[k4] ?? t, t);
  };
  for (const [k, n] of Object.entries(life1.bag)) put(k, n, life1.bagAt[k]);
  const at = isObj(raw.bagAt) ? raw.bagAt : {};
  for (const [k, n] of Object.entries(isObj(raw.bag) ? raw.bag : {})) {
    if (k === "m:veg" || life0.bag[k] !== undefined) continue;
    if (typeof n !== "number" || !Number.isInteger(n) || n <= 0) continue;
    put(k, n, at[k]);
  }
  return {bag, bagAt};
}

/**
 * いまの口の受け取りを1つ通す（**いまの `reduce` そのもの**）。終わっていない用事も、
 * その1件の終わる時刻だけを移行の時刻にそろえて受け取る（持ち帰りの計算は時刻を使わない）。
 * @param {Life} life いまのくらし
 * @param {Act} act 受け取りの操作
 * @param {string} job 用事の置き場（鶏・かまど・区画）
 * @param {number} now 移行の時刻
 * @return {{life: Life, got: Got}} 受け取ったあと
 */
function collect(
  life: Life,
  act: Act,
  job: string,
  now: number,
): {life: Life; got: Got} {
  const l = clone(life);
  for (const m of [l.hens, l.stoves, l.farm] as Record<string,
    {endsAt: number}>[]) {
    if (m[job]) m[job].endsAt = Math.min(m[job].endsAt, now);
  }
  const step = reduce(l, act, now, NO_ISLAND, {adsOn: false, newId: "",
    lots: []});
  if (!step.ok) throw new Error(`受け取りが通らない: ${act.type} ${step.why}`);
  return {life: step.life, got: step.got ?? {}};
}

/**
 * 導入クエストの手順の島民経験値（K-04）。
 * @param {string} ev 手順
 * @return {number} 島民経験値
 */
function introXp(ev: string): number {
  return K["K-04"].find((s) => s.ev === ev)?.xp ?? 0;
}

/**
 * **人ごとの書類を Ver.4 の形にする**（表2-1 の R01〜R37。VM-12〜VM-25）。
 * - `made` が無い（まだ始めていない）書類と、`v` が 4 の書類は書かない（VM-4）
 * - 一覧と対応表に無い鍵が在れば、書かずに止める（VM-22）
 * - 写す前の中身を `pre` に置く（VM-35）。ジュエルの台帳は読まない・書かない（VM-2）
 * @param {Data} raw 書類の中身
 * @param {Ctx} ctx 移行の時刻と答え
 * @return {PlayerOut} 結果
 */
export function migratePlayer(raw: Data, ctx: Ctx): PlayerOut {
  if (typeof raw.made !== "number") return {kind: "skip", why: "not-started"};
  if (raw.v === DATA_VERSION) return {kind: "skip", why: "already"};
  const unknown = unknownOfPlayer(raw);
  if (unknown.length) return {kind: "stop", unknown};
  try {
    return convertPlayer(raw, ctx);
  } catch (e) {
    return {kind: "stop", unknown: [`計算できない:${String(e).slice(0, 80)}`]};
  }
}

/**
 * `migratePlayer` の本体（読めない鍵が無いと確かめたあと）。
 * @param {Data} raw 書類の中身
 * @param {Ctx} ctx 移行の時刻と答え
 * @return {PlayerOut} 結果
 */
function convertPlayer(raw: Data, ctx: Ctx): PlayerOut {
  const a = ctx.answers ?? ANSWERS;
  const now = ctx.now;
  const rows = new Set<string>(["R01", "R02", "R03", "R35", "R37"]);
  const has = (k: string, row: string) => {
    if (raw[k] !== undefined) rows.add(row);
  };
  const life0 = lifeOf(raw) as Life;

  /* --- 調理中の皿（VM-17）と畑（VM-18）を、いまの受け取りで受け取る */
  let life = life0;
  const dishes: Record<string, number> = {};
  const harvest: Record<string, number> = {};
  for (const s of STOVES) {
    if (!life.stoves[s.id]) continue;
    rows.add("R17");
    const r = collect(life, {op: `v4mig-${s.id}`, type: "cook.collect",
      stove: s.id}, s.id, now);
    life = r.life;
    for (const slug of r.got.dishes ?? []) add(dishes, slug, 1);
  }
  for (const f of FIELDS) {
    if (!life.farm[f.id]) continue;
    rows.add("R18");
    const r = collect(life, {op: `v4mig-${f.id}`, type: "farm.harvest",
      field: f.id}, f.id, now);
    life = r.life;
    for (const c of r.got.cards ?? []) add(harvest, `m:${food4(c)}`, 1);
  }
  const life1 = life;

  /* --- 出ている冒険（VM-16）: いまの受け取りの計算で持ち帰りを決め、受け取れる旅にする */
  const trips: Record<string, Trip4> = {};
  const order = HENS.map((h) => h.id).filter((id) => life1.hens[id])
    .sort((x, y) => life1.hens[x].endsAt - life1.hens[y].endsAt);
  for (const hen of order) {
    rows.add(isObj(raw.hens) ? "R16" : "R36");
    const job = life.hens[hen];
    const before = life.xp.errand ?? 0;
    const r = collect(life, {op: `v4mig-${hen}`, type: "errand.collect", hen},
      hen, now);
    life = r.life;
    const xpE = life.xp.errand ?? 0;
    const items: Record<string, number> = {};
    for (const c of r.got.cards ?? []) add(items, `m:${food4(c)}`, 1);
    trips[hen.replace(/^hen-/, "trip-")] = {
      city: null, ride: null, startedAt: job.startedAt, endsAt: job.endsAt,
      haul: {items, coins: r.got.coins ?? 0}, rare: r.got.rare ?? null,
      xp: mapXp("errand", xpE) - mapXp("errand", before),
      buff: null, old: true,
    };
  }
  has("deck", "R28");

  /* --- 持ち物（R05・R06。料理に K-61 の星。VM-14） */
  const {bag, bagAt} = bag4(raw, life0, life1);
  has("bag", "R05");
  has("bagAt", "R06");

  /* --- 種の袋と肥料の払い戻し（VM-19） */
  const starters = new Set<string>(starterSeeds());
  const paid = [...new Set(life0.seeds)].filter((c) => !starters.has(c));
  const refundSeeds = paid
    .reduce((s, c) => s + seedPrice(c as MaterialId), 0);
  const refundFert = life0.fert * fertilizerPrice();
  const refund = refundSeeds + refundFert;
  has("seeds", "R15");
  has("fert", "R19");
  has("farmN", "R20");
  rows.add("R04");

  /* --- 経験値（VM-12・VM-13） */
  const farmXp = life1.xp.farm ?? 0;
  const farmMapped = mapXp("farm", farmXp);
  const xp = {
    travel: Math.max(mapXp("errand", life1.xp.errand ?? 0),
      floorXp4(oldLevel(life1.xp.errand ?? 0, oldCap("errand")))),
    cook: Math.max(mapXp("cook", life1.xp.cook ?? 0),
      floorXp4(oldLevel(life1.xp.cook ?? 0, oldCap("cook")))),
    gourmet: 0,
    photo: 0,
    pet: Math.max(mapXp("pet", life1.xp.pet ?? 0),
      floorXp4(oldLevel(life1.xp.pet ?? 0, oldCap("pet")))),
  };
  if (a.U10 === "C") xp[a.U10to] += farmMapped;
  if (isObj(raw.xp)) for (const r of ["R10", "R11", "R12", "R13"]) rows.add(r);

  /* --- 図鑑・最高品質・見た印（VM-20） */
  const dex: Record<string, number> = {};
  for (const [k, t] of Object.entries(life1.dex)) {
    const k4 = dexKey4(k) as string;
    dex[k4] = Math.min(dex[k4] ?? t, t);
  }
  const best: Record<string, number> = {};
  for (const [slug, n] of Object.entries(life1.cooked)) {
    if (!(n >= 1)) continue;
    const k = `d:${slug}`;
    if (dex[k] === undefined) dex[k] = now;
    best[k] = Number(K["K-61"]);
  }
  const seen = [...new Set(life1.seen.map((s) => `d:${s}`))];
  has("dex", "R14");
  has("cooked", "R09");
  has("seen", "R08");

  /* --- 開いた趣味（VM-15） */
  const hobbies: Record<string, {at: number; by: "switch"}> = {
    travel: {at: now, by: "switch"},
    cook: {at: now, by: "switch"},
  };
  const shopLv = Math.min(...PETS.map((p) => petLevel(p.id)));
  if (life1.pets.length > 0 ||
    hobbyLevel("pet", life1.xp.pet ?? 0) >= shopLv) {
    hobbies.pet = {at: now, by: "switch"};
  }

  /* --- 着せ替え（VM-21） */
  const w = life0.wear;
  const item = w.dish === null ? null : isDish(w.dish) ? `d:${w.dish}` :
    isRare(w.dish) ? `r:${w.dish}` : null;
  const wear = {item, x: w.x, y: w.y, s: w.s, pet: w.pet ?? null};
  has("wear", "R21");
  has("wear", "R22");

  /* --- ペット（VM-28。U-04 の答えで分ける） */
  const petState: Record<string, PetState4> = {};
  for (const id of life1.pets) {
    const was = life1.petState[id];
    const fresh: PetState4 = {bond: 0, energy: Number(K["K-17"].max),
      energyAt: now, care: {}, tricks: {}};
    if (a.U04 === "A") {
      petState[id] = {...fresh, full: was.full, sick: was.sick};
    } else if (a.U04 === "B") petState[id] = {...fresh, full: PET.full};
    else petState[id] = fresh;
  }
  has("pets", "R23");
  has("petState", "R24");
  has("walkAt", "R25");
  has("rares", "R26");

  /* --- 導入クエスト（VM-23・6.3。M-2 の答えで分ける） */
  const done: Record<string, number> = {};
  let resident = 0;
  if (a.M2 !== "A") {
    const evs: string[] = [];
    if (!life1.tutorial.errand) evs.push("dispatch");
    if (!life1.tutorial.cook) evs.push("cook");
    if (life1.pets.length > 0) evs.push("adoptPet");
    for (const ev of evs) {
      done[ev] = now;
      if (a.M2 === "B") resident += introXp(ev);
    }
  }
  if (a.U10 === "A") resident += farmMapped;
  has("tutorial", "R27");

  /* --- 日ごとの数え・控え */
  has("ads", "R29");
  has("stall", "R30");
  has("adTicket", "R31");
  has("jewelDebt", "R32");
  has("jewelMonth", "R33");
  has("ops", "R34");
  for (const k of ["errand", "orders", "shelf"]) has(k, "R36");
  has("recipes", "R07");
  const ops = (Array.isArray(raw.ops) ? raw.ops : [])
    .filter((o): o is {op: string} => isObj(o) && typeof o.op === "string")
    .map((o) => ({op: o.op, old: true}));

  /* --- 持ち物の置き場（U-06。C だけ章の島ごと） */
  const local: Record<string, unknown> = {};
  const top: Data = {bag, bagAt};
  if (a.U06 === "C") {
    local[String(GAME_ISLAND)] = {points: {}, seats: {}, shots: {}, bag, bagAt};
    top.bag = {};
    top.bagAt = {};
  }

  const legacy: Data = {
    from: PREV_VERSION,
    at: now,
    farmXp,
    farmLevel: oldLevel(farmXp, oldCap("farm")),
    refund,
    refundSeeds,
    refundFert,
    trips: Object.keys(trips).length,
    dishes: Object.values(dishes).reduce((s, n) => s + n, 0),
    cooks: dishes,
    harvest,
  };
  if (w.dish !== null && item === null) legacy.wear = w.dish;

  const doc: Data = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!KNOWN3.includes(k)) doc[k] = v;
  }
  Object.assign(doc, {
    island: raw.island,
    uid: raw.uid,
    made: raw.made,
    v: DATA_VERSION,
    rev: num(raw.rev) + 1,
    updatedAt: now,
    ops,
    starterAt: raw.made,
    legacy,
    pre: clone(raw),
    residentXp: resident,
    xp,
    hobbies,
    recipes: clone(raw.recipes ?? []),
    dex,
    best,
    fails: {},
    seen,
    cooked: {...life1.cooked},
    wear,
    pets: clone(raw.pets ?? []),
    petState,
    rares: clone(raw.rares ?? {}),
    decks: {},
    intro: {done},
    story: {done: {}},
    coins: life1.coins + refund,
    ...top,
    stamina: {v: Number(K["K-11"]), at: now},
    trips,
    edit: {queue: [], lanes: {}, done: []},
    buffs: {},
    play: {},
    local,
    stall: {day: "", n: 0, sold: 0, coins: 0},
  });
  for (const k of ["ads", "adTicket", "jewelDebt"]) {
    if (raw[k] !== undefined) doc[k] = clone(raw[k]);
  }
  if (a.U04 === "A" && raw.walkAt !== undefined) doc.walkAt = raw.walkAt;
  return {kind: "write", doc, rows: [...rows].sort()};
}

/* ================================================================ 島 */

/** 数え札1枚 */
export type ShardIn = {id: string; data: Data};
/** 島の書類の変換の結果 */
export type IslandOut =
  | {kind: "skip"; why: "already" | "missing"}
  | {kind: "stop"; unknown: string[]}
  | {kind: "write"; doc: Data; shards: {id: string; data: Data}[];
      rows: string[]};

/**
 * 島の書類と数え札から、読めない鍵を拾う（施設・名所・料理・長さ・作物）。
 * @param {Data | null} raw 島の書類
 * @param {ShardIn[]} shards 数え札
 * @return {string[]} 読めない鍵
 */
export function unknownOfIsland(raw: Data | null, shards: ShardIn[]): string[] {
  const out: string[] = [];
  const known = (id: string) => STOVE_IDS.has(id) || FIELD_IDS.has(id) ||
    HEN_IDS.has(id) || PLOT_IDS.has(id);
  const r = raw ?? {};
  if (isObj(r.open)) {
    for (const id of Object.keys(r.open)) {
      if (!known(id)) out.push(`open:${id}`);
    }
  }
  if (isObj(r.base)) {
    for (const id of Object.keys(r.base)) {
      if (!known(id)) out.push(`base:${id}`);
    }
  }
  for (const s of shards) {
    for (const k of Object.keys(isObj(s.data.cooks) ? s.data.cooks : {})) {
      if (!isDish(k)) out.push(`shards.cooks:${k}`);
    }
    for (const k of Object.keys(isObj(s.data.errands) ? s.data.errands : {})) {
      if (!TIER_IDS.has(k)) out.push(`shards.errands:${k}`);
    }
    for (const k of Object.keys(isObj(s.data.harvests) ?
      s.data.harvests : {})) {
      if (!CROP_IDS.has(k)) out.push(`shards.harvests:${k}`);
    }
  }
  return out;
}

/**
 * 次に開く段（その種類の、まだ開いていないいちばん低い段）。
 * @param {string} kind 計画の種類
 * @param {Record<string, number>} open 開いたもの
 * @return {Project4 | null} 計画
 */
function nextTier(kind: string, open: Record<string, number>): Project4 | null {
  return projects4().filter((p) => p.kind === kind && open[p.id] === undefined)
    .sort((x, y) => x.tier - y.tier)[0] ?? null;
}

/**
 * K-67: 開いた畑の区画1つを振り替える先（旅枠の次の段、尽きたらコンロ）。
 * @param {Record<string, number>} open 開いたもの
 * @return {Project4 | null} 振り替え先
 */
function fieldTarget(open: Record<string, number>): Project4 | null {
  const r = K["K-67"];
  return nextTier(r.to, open) ?? nextTier(r.overflow, open);
}

/**
 * **島の書類と数え札を Ver.4 の形にする**（R39〜R46・R52。VM-26）。
 * `playerCooks` は、移行で受け取った調理中の皿（人ごとの書類の `legacy.cooks` の合計。R40）。
 * @param {Data | null} raw 島の書類（無ければ null）
 * @param {ShardIn[]} shards 数え札
 * @param {Record<string, number>} playerCooks 移行で受け取った皿（料理 → 皿数）
 * @param {Ctx} ctx 移行の時刻
 * @return {IslandOut} 結果
 */
export function migrateIsland(
  raw: Data | null,
  shards: ShardIn[],
  playerCooks: Record<string, number>,
  ctx: Ctx,
): IslandOut {
  if (raw && raw.v === DATA_VERSION) return {kind: "skip", why: "already"};
  if (!raw && !shards.length) return {kind: "skip", why: "missing"};
  const unknown = unknownOfIsland(raw, shards);
  if (unknown.length) return {kind: "stop", unknown};
  const now = ctx.now;
  const r = raw ?? {};
  const rows = new Set<string>(["R39", "R45", "R52"]);

  /* --- 数え札（R46）: 料理の合計を counts.cook、冒険の合計を counts.trip へ */
  const sorted = [...shards].sort((x, y) => x.id.localeCompare(y.id));
  const outShards: {id: string; data: Data}[] = [];
  const cooks: Record<string, number> = {};
  const errands: Record<string, number> = {};
  let harvests = 0;
  const counts: Record<string, number> = {};
  for (const c of COUNTS4) counts[c] = 0;
  const target = sorted[0]?.id ?? "0";
  /* 数え札が1枚も無い島は、島の書類のまとめを1枚目の札にする（移行で作った札。戻しで消す） */
  if (!sorted.length) {
    sorted.push({id: target, data: {cooks: r.cooks ?? {},
      errands: r.errands ?? {}, harvests: r.harvests ?? {}}});
  }
  for (const s of sorted) {
    const d = s.data;
    rows.add("R46");
    const sc: Record<string, number> = {};
    for (const [k, n] of Object.entries(isObj(d.cooks) ? d.cooks : {})) {
      add(sc, k, num(n));
    }
    if (s.id === target) {
      for (const [k, n] of Object.entries(playerCooks)) add(sc, k, n);
    }
    const se: Record<string, number> = {};
    for (const [k, n] of Object.entries(isObj(d.errands) ? d.errands : {})) {
      add(se, k, num(n));
    }
    harvests += sum(d.harvests);
    for (const [k, n] of Object.entries(sc)) add(cooks, k, n);
    for (const [k, n] of Object.entries(se)) add(errands, k, n);
    const sCounts: Record<string, number> = {};
    for (const c of COUNTS4) sCounts[c] = 0;
    sCounts.cook = sum(sc);
    sCounts.trip = sum(se);
    counts.cook += sCounts.cook;
    counts.trip += sCounts.trip;
    const out: Data = {};
    for (const [k, v] of Object.entries(d)) {
      if (k !== "errands" && k !== "harvests") out[k] = v;
    }
    Object.assign(out, {counts: sCounts, cooks: sc, v: DATA_VERSION,
      pre: shards.some((x) => x.id === s.id) ? clone(d) : null});
    outShards.push({id: s.id, data: out});
  }
  if (r.cooks !== undefined) rows.add("R40");
  if (r.errands !== undefined) rows.add("R41");
  if (r.harvests !== undefined) rows.add("R42");

  /* --- 開いた施設と名所（R43。VM-26・K-67）。開いた時刻は動かさない */
  const open = isObj(r.open) ? r.open as Record<string, number> : {};
  const open4: Record<string, number> = {};
  const legacyOpen: Record<string, number> = {};
  const fields: [string, number][] = [];
  for (const [id, t] of Object.entries(open)) {
    if (STOVE_IDS.has(id) || PLOT_IDS.has(id)) open4[id] = t;
    else if (HEN_IDS.has(id)) open4[id.replace(/^hen-/, "trip-")] = t;
    else if (INITIAL_OLD.has(id) && K["K-67"].skipInitial) legacyOpen[id] = t;
    else fields.push([id, t]);
  }
  fields.sort((x, y) => FIELDS.findIndex((f) => f.id === x[0]) -
    FIELDS.findIndex((f) => f.id === y[0]));
  for (const [id, t] of fields) {
    const to = fieldTarget(open4);
    if (to) open4[to.id] = t;
    else legacyOpen[id] = t;
  }
  if (r.open !== undefined) rows.add("R43");

  /* --- 進んでいる共同クエスト（R44。VM-26）: 進みの割合を保って写す */
  const base = isObj(r.base) ? r.base as Record<string,
    Record<string, number>> : {};
  const people = isObj(r.people) ? r.people as Record<string, number> : {};
  const tally = {cooks, errands, harvests: harvestTally(sorted)};
  const carried: Record<string, {ratio: number; people: number;
    placed?: number; p: Project4}> = {};
  const dropped: Record<string, number> = {};
  for (const [id, b] of Object.entries(base)) {
    if (open[id] !== undefined) continue;
    const def = findFacility(id) ?? PLOTS.find((p) => p.id === id);
    if (!def || !def.needs) continue;
    const t = questTotal({id, needs: def.needs as readonly QuestNeed[]},
      {...tally, base, people});
    const ratio = t.need > 0 ? Math.min(1, t.have / t.need) : 0;
    let to: Project4 | null = null;
    if (PLOT_IDS.has(id)) to = landmark4(id);
    else if (STOVE_IDS.has(id)) to = nextTier("stove", open4);
    else if (HEN_IDS.has(id)) to = nextTier("tripSlot", open4);
    else if (FIELD_IDS.has(id)) to = fieldTarget(open4);
    if (!to || open4[to.id] !== undefined) {
      dropped[id] = ratio;
      continue;
    }
    const was = carried[to.id];
    if (!was || ratio > was.ratio) {
      carried[to.id] = {ratio, people: num(people[id]) || 1, p: to,
        ...(typeof b["t:placed"] === "number" ? {placed: b["t:placed"]} : {})};
    }
  }
  const base4: Record<string, Record<string, number>> = {};
  const people4: Record<string, number> = {};
  for (const [id, c] of Object.entries(carried)) {
    const b: Record<string, number> = {};
    for (const k of kindsOf(c.p)) b[k] = counts[k] ?? 0;
    const carry = carryOf(c.p) as Count4;
    b[carry] -= c.ratio * goal4(c.p, c.people) / Number(
      (K["K-60"].weights as Record<string, number>)[
        carry === "shot" ? "photo" : carry] ?? 1);
    if (c.placed !== undefined) b["t:placed"] = c.placed;
    base4[id] = b;
    people4[id] = c.people;
  }
  if (r.base !== undefined || r.people !== undefined) rows.add("R44");

  const doc: Data = {};
  for (const [k, v] of Object.entries(r)) {
    if (!["errands", "harvests"].includes(k)) doc[k] = v;
  }
  Object.assign(doc, {
    island: r.island ?? GAME_ISLAND,
    counts,
    cooks,
    open: open4,
    base: base4,
    people: people4,
    v: DATA_VERSION,
    legacy: {from: PREV_VERSION, at: now, errands, harvests,
      open: legacyOpen, base: clone(base), people: clone(people),
      quests: dropped},
    pre: raw ? clone(raw) : null,
  });
  return {kind: "write", doc, shards: outShards, rows: [...rows].sort()};
}

/**
 * 数え札の作物の数え（いまの島クエストの割合を決めるのにだけ使う）。
 * @param {ShardIn[]} shards 数え札
 * @return {Record<string, number>} 作物 → 個数
 */
function harvestTally(shards: ShardIn[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of shards) {
    const h = isObj(s.data.harvests) ? s.data.harvests : {};
    for (const [k, n] of Object.entries(h)) add(out, k, num(n));
  }
  return out;
}

/* ================================================================ 出品 */

/** 出品の変換の結果 */
export type ListingOut =
  | {kind: "skip"; why: "already" | "settled"}
  | {kind: "stop"; unknown: string[]}
  | {kind: "write"; doc: Data; rows: string[]};

/**
 * **出品の鍵を写す**（R47〜R51。VM-27）。まだ出した人に戻っていない出品（`open` か
 * `live`）だけ。前の鍵を `preKey` に残し、ほかの欄は1文字も変えない。
 * @param {Data} raw 出品の中身
 * @return {ListingOut} 結果
 */
export function migrateListing(raw: Data): ListingOut {
  if (raw.preKey !== undefined) return {kind: "skip", why: "already"};
  if (!(raw.status === "open" || raw.live === true)) {
    return {kind: "skip", why: "settled"};
  }
  const key = String(raw.key ?? "");
  const k4 = bagKey4(key);
  if (!k4) return {kind: "stop", unknown: [`listing.key:${key}`]};
  return {kind: "write", doc: {...clone(raw), key: k4, preKey: key},
    rows: ["R47", "R48", "R49", "R50", "R51"]};
}

/* ================================================================ 戻す・片づける */

/**
 * **開ける前の戻し**（VM-35）: Ver.4 の書類を `pre` の中身に書き戻す。
 * `pre` の無い書類は書かない。移行で作った数え札（`pre` が null）は消す。
 * 出品は `preKey` を鍵に戻す。
 * @param {Data} raw いまの中身
 * @return {{kind: "skip"} | {kind: "write", doc: Data} | {kind: "delete"}} 結果
 */
export function rollbackDoc(
  raw: Data,
): {kind: "skip"} | {kind: "write"; doc: Data} | {kind: "delete"} {
  if (raw.preKey !== undefined) {
    const doc = clone(raw);
    doc.key = raw.preKey;
    delete doc.preKey;
    return {kind: "write", doc};
  }
  if (raw.v !== DATA_VERSION || !("pre" in raw)) return {kind: "skip"};
  if (raw.pre === null) return {kind: "delete"};
  if (!isObj(raw.pre)) return {kind: "skip"};
  return {kind: "write", doc: clone(raw.pre)};
}

/**
 * **後片付け**（VM-36）: Ver.4 の書類の `pre` を消す。`legacy` は消さない。
 * @param {Data} raw いまの中身
 * @return {{kind: "skip"} | {kind: "write", doc: Data}} 結果
 */
export function cleanupDoc(
  raw: Data,
): {kind: "skip"} | {kind: "write"; doc: Data} {
  if (raw.v !== DATA_VERSION || !("pre" in raw)) return {kind: "skip"};
  const doc = clone(raw);
  delete doc.pre;
  return {kind: "write", doc};
}

/* ================================================================ 写しの集まり */

/** 置き場の写し（道 → 中身）。道は `gamePlayers/{id}` などの書類の道 */
export type Snap = Record<string, Data>;
/** 書く予定（道 → 中身。null は消す） */
export type Plan = {
  writes: Record<string, Data | null>;
  stops: string[];
  /** 変換で触った57行の行（見張りが数える） */
  rows: string[];
  /** 数え（書く件数・飛ばした件数） */
  n: Record<string, number>;
  /**
   * 移行で受け取った皿（料理 → 皿数）。**Ver.4 になった人ごとの書類の全部**の
   * `legacy.cooks` の合計（途中で止めて流し直しても、前の回に写した人の皿を落とさない）
   */
  cooks: Record<string, number>;
};

const isPlayer = (p: string) => /^gamePlayers\/[^/]+$/.test(p);
const isJewel = (p: string) => /^gamePlayers\/[^/]+\/jewels\/[^/]+$/.test(p);
const isIsland = (p: string) => /^gameIsland\/[^/]+$/.test(p);
const shardOf = (p: string) =>
  /^gameIsland\/([^/]+)\/shards\/([^/]+)$/.exec(p);
const isListing = (p: string) => /^gameListings\/[^/]+$/.test(p);

/**
 * **移行の予定を立てる**（書かない）。人 → 島と数え札 → 出品の順（表3-1 の 5-5）。
 * 1件でも止まる理由が在れば、書く予定を空にして理由だけを返す（VM-32）。
 * @param {Snap} s 置き場の写し
 * @param {Ctx} ctx 移行の時刻と答え
 * @return {Plan} 予定
 */
export function planMigrate(s: Snap, ctx: Ctx): Plan {
  const writes: Record<string, Data | null> = {};
  const stops: string[] = [];
  const rows = new Set<string>();
  const n: Record<string, number> = {players: 0, playersSkip: 0,
    playersStop: 0, island: 0, shards: 0, listings: 0, started: 0,
    startedNot4: 0};
  const paths = Object.keys(s).sort();
  for (const p of paths.filter(isPlayer)) {
    const d = s[p];
    if (typeof d.made === "number") n.started += 1;
    if (typeof d.made === "number" && d.v !== DATA_VERSION) n.startedNot4 += 1;
    /* 写し済みは読まない（取引の中の `migratePlayer` も同じ確かめをする。二重の守り） */
    if (d.v === DATA_VERSION) {
      n.playersSkip += 1;
      continue;
    }
    const r = migratePlayer(d, ctx);
    if (r.kind === "stop") {
      stops.push(...r.unknown.map((u) => `人:${u}`));
      n.playersStop += 1;
    } else if (r.kind === "write") {
      writes[p] = r.doc;
      n.players += 1;
      r.rows.forEach((x) => rows.add(x));
    } else n.playersSkip += 1;
  }
  if (n.players + n.playersStop !== n.startedNot4) {
    stops.push("数え:写す件数と、v が 4 でない始めた人の書類の数が合わない");
  }
  /* 島: 移行で受け取った皿（Ver.4 の人ごとの書類の legacy.cooks の合計）を足す */
  const cooks: Record<string, number> = {};
  for (const p of paths.filter(isPlayer)) {
    const d = (writes[p] ?? s[p]) as Data;
    if (d.v !== DATA_VERSION || !isObj(d.legacy)) continue;
    const c = d.legacy.cooks;
    if (isObj(c)) for (const [k, x] of Object.entries(c)) add(cooks, k, num(x));
  }
  const islands = new Set<string>(paths.filter(isIsland)
    .map((p) => p.split("/")[1]));
  for (const p of paths) {
    const m = shardOf(p);
    if (m) islands.add(m[1]);
  }
  for (const isl of [...islands].sort()) {
    const ip = `${NAMES.islands}/${isl}`;
    const shards = paths.map((p) => [p, shardOf(p)] as const)
      .filter(([, m]) => m && m[1] === isl)
      .map(([p, m]) => ({id: (m as RegExpExecArray)[2], data: s[p]}));
    const r = migrateIsland(s[ip] ?? null, shards,
      isl === GAME_ISLAND ? cooks : {}, ctx);
    if (r.kind === "stop") stops.push(...r.unknown.map((u) => `島:${u}`));
    if (r.kind !== "write") continue;
    writes[ip] = r.doc;
    n.island += 1;
    for (const sh of r.shards) {
      writes[`${ip}/${NAMES.shards}/${sh.id}`] = sh.data;
      n.shards += 1;
    }
    r.rows.forEach((x) => rows.add(x));
  }
  for (const p of paths.filter(isListing)) {
    const r = migrateListing(s[p]);
    if (r.kind === "stop") stops.push(...r.unknown.map((u) => `出品:${u}`));
    if (r.kind !== "write") continue;
    writes[p] = r.doc;
    n.listings += 1;
    r.rows.forEach((x) => rows.add(x));
  }
  if (paths.some(isJewel)) rows.add("R38");
  if (stops.length) {
    return {writes: {}, stops, rows: [...rows].sort(), n, cooks};
  }
  return {writes, stops, rows: [...rows].sort(), n, cooks};
}

/**
 * 戻しの予定（VM-35）。
 * @param {Snap} s 置き場の写し
 * @return {Plan} 予定
 */
export function planRollback(s: Snap): Plan {
  const writes: Record<string, Data | null> = {};
  for (const p of Object.keys(s).sort()) {
    if (isJewel(p)) continue;
    if (!(isPlayer(p) || isIsland(p) || shardOf(p) || isListing(p))) continue;
    const r = rollbackDoc(s[p]);
    if (r.kind === "write") writes[p] = r.doc;
    if (r.kind === "delete") writes[p] = null;
  }
  return {writes, stops: [], rows: [], n: {writes: Object.keys(writes).length},
    cooks: {}};
}

/**
 * 後片付けの予定（VM-36）。
 * @param {Snap} s 置き場の写し
 * @return {Plan} 予定
 */
export function planCleanup(s: Snap): Plan {
  const writes: Record<string, Data | null> = {};
  for (const p of Object.keys(s).sort()) {
    if (!(isPlayer(p) || isIsland(p) || shardOf(p))) continue;
    const r = cleanupDoc(s[p]);
    if (r.kind === "write") writes[p] = r.doc;
  }
  return {writes, stops: [], rows: [], n: {writes: Object.keys(writes).length},
    cooks: {}};
}

/**
 * 予定を写しに当てる（手元だけ。下見と見張りが使う）。
 * @param {Snap} s 置き場の写し
 * @param {Plan} plan 予定
 * @return {Snap} 当てたあとの写し
 */
export function applyPlan(s: Snap, plan: Plan): Snap {
  const out: Snap = clone(s);
  for (const [p, d] of Object.entries(plan.writes)) {
    if (d === null) delete out[p];
    else out[p] = clone(d);
  }
  return out;
}

/* ================================================================ 数え（表4-2） */

/**
 * 中身を、鍵の順をそろえた字にする（指紋のため）。
 * @param {unknown} v 値
 * @return {string} 字
 */
function canon(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
  if (isObj(v)) {
    return `{${Object.keys(v).sort()
      .map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/**
 * 書類の集まりの指紋（道と中身の並びの sha256。4.2・C-08）。
 * @param {Snap} s 置き場の写し
 * @param {Function} pick 数える道
 * @return {string} 指紋（16進）
 */
export function fingerprint(s: Snap, pick: (p: string) => boolean): string {
  const h = createHash("sha256");
  for (const p of Object.keys(s).filter(pick).sort()) {
    h.update(p).update("\u0000").update(canon(s[p])).update("\u0001");
  }
  return h.digest("hex");
}

/** 件数の突き合わせに使う数え（表4-2 の「前」「後」） */
export type Measure = {
  started: number;
  notStarted: number;
  v4: number;
  notStartedWithV: number;
  coins: number;
  refund: number;
  oldJobs: number;
  oldTrips: number;
  leftover: number;
  foods: Record<string, number>;
  harvestIn: Record<string, number>;
  dishes: number;
  dishIn: number;
  recipes: number;
  rares: number;
  levels: Record<string, Record<string, number>>;
  dex: number;
  dexMerged: number;
  bestMismatch: number;
  jewels: number;
  jewelPrint: string;
  unknown: number;
  openCount: number;
  openTimes: number[];
  listings: number;
  listingLeft: number;
  listingProceeds: number;
  legacyDocs: number;
  preDocs: number;
};

const INITIAL4 = new Set<string>(["trip-1", "stove-1",
  ...Array.from({length: Number(K["K-43"].initial)},
    (_, i) => `lane-${i + 1}`)]);
const OLD_JOBS = ["stoves", "farm", "hens", "seeds", "fert", "errand"];

/**
 * 置き場の写しを数える（表4-2）。前（いまの形）と後（Ver.4 の形）の両方を読む。
 * @param {Snap} s 置き場の写し
 * @return {Measure} 数え
 */
export function measure(s: Snap): Measure {
  const m: Measure = {started: 0, notStarted: 0, v4: 0, notStartedWithV: 0,
    coins: 0, refund: 0, oldJobs: 0, oldTrips: 0, leftover: 0, foods: {},
    harvestIn: {}, dishes: 0, dishIn: 0, recipes: 0, rares: 0, levels: {},
    dex: 0, dexMerged: 0, bestMismatch: 0, jewels: 0, jewelPrint: "",
    unknown: 0, openCount: 0, openTimes: [], listings: 0, listingLeft: 0,
    listingProceeds: 0, legacyDocs: 0, preDocs: 0};
  for (const p of Object.keys(s).sort()) {
    const d = s[p];
    if (isPlayer(p)) measurePlayer(m, p, d);
    else if (isIsland(p)) measureIsland(m, d);
    else if (isListing(p)) {
      if (d.status === "open" || d.live === true) {
        m.listings += 1;
        m.listingLeft += num(d.left);
        m.listingProceeds += num(d.proceeds);
        /* C-09: Ver.4 で読めない鍵のまま残った出品（写し忘れも数える） */
        if (!knownBagKey4(String(d.key))) m.unknown += 1;
      }
    } else if (isJewel(p)) m.jewels += 1;
  }
  m.jewelPrint = fingerprint(s, isJewel);
  m.openTimes.sort((x, y) => x - y);
  return m;
}

/**
 * 人ごとの書類1件を数える。
 * @param {Measure} m 数え（書き足す）
 * @param {string} p 道
 * @param {Data} d 中身
 */
function measurePlayer(m: Measure, p: string, d: Data): void {
  if (typeof d.made !== "number") {
    m.notStarted += 1;
    if (d.v !== undefined) m.notStartedWithV += 1;
    return;
  }
  m.started += 1;
  m.coins += num(d.coins);
  m.recipes += strs(d.recipes).length;
  m.rares += sum(d.rares);
  m.dex += isObj(d.dex) ? Object.keys(d.dex).length : 0;
  if (d.v === DATA_VERSION) {
    m.v4 += 1;
    if (isObj(d.legacy)) {
      m.legacyDocs += 1;
      m.refund += num(d.legacy.refund);
      m.dishIn += num(d.legacy.dishes);
      const h = d.legacy.harvest;
      if (isObj(h)) {
        for (const [k, n] of Object.entries(h)) add(m.harvestIn, k, num(n));
      }
    }
    if ("pre" in d) m.preDocs += 1;
    if (isObj(d.trips)) {
      m.oldTrips += Object.values(d.trips)
        .filter((t) => isObj(t) && t.old === true).length;
    }
    if (OLD_JOBS.some((k) => d[k] !== undefined)) m.leftover += 1;
    const bags = [d.bag, ...(isObj(d.local) ? Object.values(d.local)
      .map((l) => isObj(l) ? l.bag : undefined) : [])];
    for (const b of bags) {
      if (!isObj(b)) continue;
      for (const [k, n] of Object.entries(b)) {
        if (k.startsWith("m:")) add(m.foods, k, num(n));
        if (k.startsWith("d:")) m.dishes += num(n);
      }
    }
    const xp = isObj(d.xp) ? d.xp : {};
    m.levels[p] = {travel: level4(num(xp.travel)), cook: level4(num(xp.cook)),
      pet: level4(num(xp.pet))};
    const cooked = new Set(Object.entries(isObj(d.cooked) ? d.cooked : {})
      .filter(([, n]) => num(n) >= 1).map(([k]) => `d:${k}`));
    const best = new Set(Object.keys(isObj(d.best) ? d.best : {})
      .filter((k) => k.startsWith("d:")));
    if (cooked.size !== best.size || [...cooked].some((k) => !best.has(k))) {
      m.bestMismatch += 1;
    }
    m.unknown += unknownOfPlayer4(d).length;
    return;
  }
  const life = lifeOf(d);
  const hens = isObj(d.hens) ? Object.keys(d.hens).length :
    isObj(d.errand) ? 1 : 0;
  m.oldJobs += hens;
  if (life) {
    /* 移行と同じ読み方（`lifeOf` が落とす鍵も数える）。写せない鍵は C-09 で数える */
    let bag: Record<string, number> = {};
    try {
      bag = bag4(d, life, life).bag;
    } catch {
      for (const [k, n] of Object.entries(life.bag)) {
        const k4 = bagKey4(k);
        if (k4) add(bag, k4, n);
      }
    }
    for (const [k, n] of Object.entries(bag)) {
      if (k.startsWith("m:")) add(m.foods, k, n);
      if (k.startsWith("d:")) m.dishes += n;
    }
  }
  const xp = isObj(d.xp) ? d.xp : {};
  m.levels[p] = {
    travel: oldLevel(num(xp.errand), oldCap("errand")),
    cook: oldLevel(num(xp.cook), oldCap("cook")),
    pet: oldLevel(num(xp.pet), oldCap("pet")),
  };
  const dex = isObj(d.dex) ? d.dex : {};
  for (const k of Object.keys(dex)) {
    if (k.startsWith("c:") && dex[`m:${k.slice(2)}`] !== undefined) {
      m.dexMerged += 1;
    }
  }
  m.unknown += unknownOfPlayer(d).length;
}

/**
 * 島の書類1件を数える（はじめから在る施設は数えない）。
 * @param {Measure} m 数え（書き足す）
 * @param {Data} d 中身
 */
function measureIsland(m: Measure, d: Data): void {
  const open = isObj(d.open) ? d.open : {};
  const initial = d.v === DATA_VERSION ? INITIAL4 : INITIAL_OLD;
  for (const [id, t] of Object.entries(open)) {
    if (initial.has(id)) continue;
    m.openCount += 1;
    m.openTimes.push(num(t));
  }
}

/** 突き合わせの1行 */
export type Check = {id: string; ok: boolean; why: string};

/**
 * **件数の突き合わせ（表4-2 の C-01〜C-12）。**
 * @param {Measure} b 前
 * @param {Measure} a 後
 * @return {Check[]} 12行
 */
export function reconcile(b: Measure, a: Measure): Check[] {
  const c = (id: string, ok: boolean, why: string): Check => ({id, ok, why});
  const foodsOk = Object.keys({...b.foods, ...a.foods, ...a.harvestIn})
    .every((k) => (a.foods[k] ?? 0) ===
      (b.foods[k] ?? 0) + (a.harvestIn[k] ?? 0));
  const levelDown = Object.keys(b.levels).filter((p) => a.levels[p] &&
    ["travel", "cook", "pet"].some((h) => a.levels[p][h] < b.levels[p][h]));
  const times = [...a.openTimes];
  const timesOk = b.openTimes.every((t) => {
    const i = times.indexOf(t);
    if (i < 0) return false;
    times.splice(i, 1);
    return true;
  });
  return [
    c("C-01", b.started === a.started && a.v4 === a.started,
      `始めた ${b.started}→${a.started} v4 ${a.v4}`),
    c("C-02", b.notStarted === a.notStarted && a.notStartedWithV === 0,
      `始めていない ${b.notStarted}→${a.notStarted} v 付き ${a.notStartedWithV}`),
    c("C-03", a.coins === b.coins + a.refund,
      `コイン ${b.coins}→${a.coins} 払い戻し ${a.refund}`),
    c("C-04", a.oldTrips === b.oldJobs && a.leftover === 0,
      `冒険 ${b.oldJobs}→旅 ${a.oldTrips} 残った欄 ${a.leftover}`),
    c("C-05", foodsOk && a.dishes === b.dishes + a.dishIn &&
      a.recipes === b.recipes && a.rares === b.rares,
    `料理 ${b.dishes}+${a.dishIn}→${a.dishes} レシピ ${b.recipes}→` +
      `${a.recipes} 珍品 ${b.rares}→${a.rares} 食材 ${foodsOk ? "合う" : "合わない"}`),
    c("C-06", levelDown.length === 0, `下がった書類 ${levelDown.length}`),
    c("C-07", a.dex >= b.dex - b.dexMerged && a.bestMismatch === 0,
      `図鑑 ${b.dex}（寄せる ${b.dexMerged}）→${a.dex} 最高品質のずれ ${a.bestMismatch}`),
    c("C-08", a.jewels === b.jewels && a.jewelPrint === b.jewelPrint,
      `ジュエル ${b.jewels}→${a.jewels} 指紋 ${a.jewelPrint === b.jewelPrint ?
        "同じ" : "違う"}`),
    c("C-09", a.unknown === 0, `読めない鍵 ${a.unknown}`),
    c("C-10", a.openCount >= b.openCount && timesOk,
      `開いた ${b.openCount}→${a.openCount} 時刻 ${timesOk ? "同じ" : "違う"}`),
    c("C-11", a.listings === b.listings && a.listingLeft === b.listingLeft &&
      a.listingProceeds === b.listingProceeds,
    `出品 ${b.listings}→${a.listings} 残り ${b.listingLeft}→${a.listingLeft}` +
      ` 売り上げ ${b.listingProceeds}→${a.listingProceeds}`),
    c("C-12", a.legacyDocs === a.v4 && a.preDocs === a.v4,
      `控え ${a.legacyDocs} 写し ${a.preDocs} v4 ${a.v4}`),
  ];
}
