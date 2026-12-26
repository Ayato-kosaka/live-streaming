/**
 * 島のくらし Ver.4 の**一覧と対応表**（`docs/island-game-v4-migration.md` VM-22）と、
 * 移行で使う写しの式（VM-13・VM-14・VM-26）。
 *
 * - Ver.4 の食材の一覧と、いまの素材 id → Ver.4 の食材 id の対応表を、ここ1か所に置く。
 *   **既定は同じ id で、いまの素材と作物の全部が Ver.4 の一覧に載る**（VM-22 の原則）。
 *   一覧から外す素材は、先に `FOOD_MAP` に写し先を書く（VM-22 の順を入れ替えない）
 * - 旅歩きの中身（`content4.ts`）で、都市でしか出ない素材・新しい珍品・足す料理を、いまの一覧の後ろに足す
 *   （V-C02-3・V-C02-4・BAL-09。いまの id は変えない）。ペットの一覧は、いまの一覧のまま
 * - 数は `k.gen.ts`（K の写し）といまの決まり（`rules.gen.ts`）からだけ読む
 */

import {
  FIELDS,
  GAME_RECIPES,
  HENS,
  HOBBIES,
  MATERIALS,
  PETS,
  PLOTS,
  RARE_ITEMS,
  STOVES,
  plotOrder,
  type HobbyId,
} from "../rules.gen";
import {BUFF_APPS4} from "./buff";
import {islandOfDate4, islandPlots4} from "./chapter";
import {CITY_FOODS4, NEW_DISHES4, NEW_RARES4} from "./content4";
import {DEED4, type Deed4} from "./did";
import {K} from "./k.gen";
import {QUIZ_DISHES4} from "./quiz.gen";
import {COUNTS4, type Count4} from "./shape";

/* ------------------------------------------------------- 一覧と対応表 */

/**
 * Ver.4 の食材の一覧（既定はいまの素材の全部。作物も素材の一覧に在る）。後ろに、都市でしか出ない素材
 * （`content4.ts` の `CITY_FOODS4`）を足す
 */
export const FOODS4: readonly string[] = MATERIALS.map<string>((m) => m.id)
  .concat(CITY_FOODS4.map((f) => f.id));
/**
 * 対応表: いまの素材 id → Ver.4 の食材 id。**載っていない id は同じ id に写す。**
 * `veg`（野菜を分ける前の袋）は対応表ではなく、いまの読み方（`lifeOf`）で野菜に配り直す
 */
export const FOOD_MAP: Readonly<Record<string, string>> = {};
/** Ver.4 の料理の一覧（いまの料理の後ろに、都市の素材を使う足す料理 `NEW_DISHES4`） */
export const DISHES4: readonly string[] = GAME_RECIPES
  .map<string>((r) => r.slug).concat(NEW_DISHES4.map((d) => d.id));
/** Ver.4 のペットの一覧 */
export const PETS4: readonly string[] = PETS.map((p) => p.id);
/** Ver.4 の珍品の一覧（いまの珍品の後ろに、新しい珍品 `NEW_RARES4`） */
export const RARES4: readonly string[] = RARE_ITEMS.map<string>((r) => r.id)
  .concat(NEW_RARES4.map((r) => r.id));

const FOOD_SET = new Set(FOODS4);
const DISH_SET = new Set(DISHES4);
const PET_SET = new Set(PETS4);
const RARE_SET = new Set(RARES4);
/** 外食の料理（動画素材 `v:` の鍵。美食家の在庫の店と料理。段6） */
const DINE_SET = new Set(QUIZ_DISHES4.map((d) => d.id));
/** アプリのバフの品（表1-4 の `b:<アプリ>`。段11） */
const BUFF_SET = new Set<string>(BUFF_APPS4);
/**
 * 写真素材 `f:<名所>:<星>` の名所（建った姿の絵のある予定地。名所写真家の段7。`photo.ts` の `landmarks4` と同じ）
 */
const PHOTO_SET = new Set(plotOrder().map((p) => p.id));

/**
 * 食材の名前（いまの素材の一覧、無ければ都市でしか出ない素材）。どちらにも無ければ id のまま。
 * @param {string} id 食材
 * @return {string} 名前
 */
export function foodName4(id: string): string {
  return MATERIALS.find((m) => m.id === id)?.name ??
    CITY_FOODS4.find((f) => f.id === id)?.name ?? id;
}

/**
 * 珍品の名前と絵の鍵（いまの珍品の一覧、無ければ新しい珍品。絵がまだ無ければ `art` は null）。
 * @param {string} id 珍品
 * @return {object} 名前と絵の鍵（`name`・`art`）
 */
export function rareInfo4(id: string): {name: string; art: string | null} {
  const now = RARE_ITEMS.find((r) => r.id === id);
  if (now) return {name: now.name, art: now.art};
  const add = NEW_RARES4.find((r) => r.id === id);
  return add ? {name: add.name, art: add.art} : {name: id, art: null};
}

/**
 * いまの素材 id を Ver.4 の食材 id に写す。一覧と対応表のどちらにも無ければ null。
 * @param {string} id いまの素材 id
 * @return {string | null} Ver.4 の食材 id
 */
export function food4(id: string): string | null {
  const to = FOOD_MAP[id] ?? id;
  return FOOD_SET.has(to) ? to : null;
}

/** 品質の無い料理に付ける星（K-61。VM-14）。鍵に入れる字 */
export const DEFAULT_STAR = String(K["K-61"]);

/**
 * いまの持ち物の鍵を、Ver.4 の鍵にする（表1-4）。写せなければ null（読めない鍵）。
 * - `m:<素材>` → `m:<食材>`（対応表）
 * - `d:<料理>` → `d:<料理>:<K-61>`（VM-14）
 * @param {string} key いまの鍵
 * @return {string | null} Ver.4 の鍵
 */
export function bagKey4(key: string): string | null {
  if (key.startsWith("m:")) {
    const f = food4(key.slice(2));
    return f ? `m:${f}` : null;
  }
  if (key.startsWith("d:") && DISH_SET.has(key.slice(2))) {
    return `d:${key.slice(2)}:${DEFAULT_STAR}`;
  }
  return null;
}

/**
 * Ver.4 の持ち物の鍵が、Ver.4 の一覧で読めるか（C-09）。
 * @param {string} key Ver.4 の鍵
 * @return {boolean} 読めるか
 */
export function knownBagKey4(key: string): boolean {
  const [kind, id, star, ...rest] = key.split(":");
  if (rest.length) return false;
  if (kind === "m") return star === undefined && FOOD_SET.has(id);
  if (kind === "b") return star === undefined && BUFF_SET.has(id);
  if (kind === "r") return star === undefined && RARE_SET.has(id);
  if (kind === "d" || kind === "v" || kind === "f") {
    const n = Number(star);
    return (kind === "d" ? DISH_SET : kind === "v" ? DINE_SET : PHOTO_SET)
      .has(id) && Number.isInteger(n) && n >= 1 && n <= Number(K["K-53"]);
  }
  return false;
}

/**
 * いまの図鑑の鍵を、Ver.4 の鍵にする（表1-5・VM-20）。写せなければ null。
 * 作物の `c:<作物>` は、地域の素材の `m:<食材>` へ寄せる。
 * @param {string} key いまの鍵
 * @return {string | null} Ver.4 の鍵
 */
export function dexKey4(key: string): string | null {
  const id = key.slice(2);
  switch (key.slice(0, 2)) {
  case "d:":
    return DISH_SET.has(id) ? key : null;
  case "c:":
  case "m:": {
    const f = food4(id);
    return f ? `m:${f}` : null;
  }
  case "r:":
    return RARE_SET.has(id) ? key : null;
  case "p:":
    return PET_SET.has(id) ? key : null;
  default:
    return null;
  }
}

/**
 * 料理か（いまの一覧）。
 * @param {string} slug 料理
 * @return {boolean} 在るか
 */
export const isDish = (slug: string): boolean => DISH_SET.has(slug);
/**
 * 珍品か（いまの一覧）。
 * @param {string} id 珍品
 * @return {boolean} 在るか
 */
export const isRare = (id: string): boolean => RARE_SET.has(id);
/**
 * ペットか（いまの一覧）。
 * @param {string} id ペット
 * @return {boolean} 在るか
 */
export const isPet = (id: string): boolean => PET_SET.has(id);

/* ------------------------------------------------------- 経験値の写し */

/** いまの趣味 → Ver.4 の趣味（VM-13。園芸は写す先が無い） */
export const HOBBY_TO: Readonly<Partial<Record<HobbyId, "travel" | "cook" |
  "pet">>> = {errand: "travel", cook: "cook", pet: "pet"};

/**
 * いまの表（K-62 の `oldCum`）といまの上限で読むレベル（いまの `hobbyLevel` と同じ読み）。
 * @param {number} xp いまの累計
 * @param {number} cap いまの上限
 * @return {number} レベル
 */
export function oldLevel(xp: number, cap: number): number {
  const cum = K["K-62"].oldCum;
  let lv = 1;
  for (let i = 1; i < cum.length && i < cap; i++) if (xp >= cum[i]) lv = i + 1;
  return lv;
}

/**
 * いまの趣味の上限（K-62 の `oldCap`。園芸は K-62 に無いので、いまの一覧の上限）。
 * @param {HobbyId} hobby いまの趣味
 * @return {number} 上限
 */
export function oldCap(hobby: HobbyId): number {
  const to = HOBBY_TO[hobby];
  const caps = K["K-62"].oldCap as Readonly<Record<string, number>>;
  if (to && caps[to] !== undefined) return caps[to];
  return HOBBIES.find((h) => h.id === hobby)?.max ?? 1;
}

/**
 * 新しい表（K-51）で、そのレベルに要る累計（レベルの頭）。
 * @param {number} level レベル
 * @return {number} 累計の経験値
 */
export function floorXp4(level: number): number {
  const cum = K["K-51"].cum;
  return cum[Math.min(Math.max(level, 1), cum.length) - 1];
}

/**
 * 新しい表（K-51）で読むレベル。
 * @param {number} xp 累計
 * @return {number} レベル
 */
export function level4(xp: number): number {
  const {cum, cap} = K["K-51"];
  let lv = 1;
  for (let i = 1; i < cum.length && i < cap; i++) if (xp >= cum[i]) lv = i + 1;
  return lv;
}

/**
 * **K-62 の写しの式**（段の中の割合をそのまま写す）と **VM-13 の守り**（写した値と、
 * いまのレベルの頭の大きいほう）。いまの上限で止まった経験値は、割合を
 * `capFraction` にしてレベルの頭に置く。0 は 0 に写る。
 * @param {HobbyId} hobby いまの趣味（上限を引く）
 * @param {number} xp いまの累計
 * @return {number} Ver.4 の累計（整数）
 */
export function mapXp(hobby: HobbyId, xp: number): number {
  const old = K["K-62"].oldCum;
  const cum = K["K-51"].cum;
  const cap = oldCap(hobby);
  const v = Math.max(0, Number.isFinite(xp) ? xp : 0);
  const lv = oldLevel(v, cap);
  const frac = lv >= cap || lv >= old.length ?
    Number(K["K-62"].capFraction) :
    (v - old[lv - 1]) / (old[lv] - old[lv - 1]);
  const lo = floorXp4(lv);
  const hi = lv < cum.length ? cum[lv] : lo;
  const mapped = Math.floor(lo + Math.min(1, Math.max(0, frac)) * (hi - lo));
  return Math.max(mapped, floorXp4(lv));
}

/* ------------------------------------------------------- 共同クエスト */

/** 共同クエストの1つ（K-60 の `projects` の1行を、Ver.4 の施設 id にしたもの） */
export type Project4 = {
  /** Ver.4 の id: `trip-<n>`・`stove-<n>`・`lane-<n>`・名所は `landmark-<k>` */
  id: string;
  kind: "landmark" | "tripSlot" | "stove" | "editSlot";
  /** 数える種類。`all` は全部の種類を重みで足す */
  count: "all" | Count4;
  /** 基準の量（K-60） */
  base: number;
  /** 段の番号（施設）・名所の順（名所） */
  tier: number;
};

const KIND_PREFIX: Readonly<Record<string, string>> = {
  tripSlot: "trip", stove: "stove", editSlot: "lane", landmark: "landmark",
};

/**
 * K-60 の計画を、Ver.4 の id の表にする。段の番号は K-60 の id の末尾の数
 * （「旅枠2」→ `trip-2`）。名所は K-60 の並びの順（名所1 → `landmark-1`）。
 * @return {Project4[]} 計画
 */
export function projects4(): Project4[] {
  const out: Project4[] = [];
  for (const p of K["K-60"].projects) {
    const m = /(\d+)$/.exec(p.id);
    if (!m) throw new Error(`K-60 の id に段の番号が無い: ${p.id}`);
    const tier = Number(m[1]);
    out.push({id: `${KIND_PREFIX[p.kind]}-${tier}`, kind: p.kind,
      count: (p.count as string) === "photo" ? "shot" :
        p.count as Project4["count"],
      base: p.base, tier});
  }
  return out;
}

/**
 * 数えの種類の重み（K-60 の `weights`。撮影は K-60 では `photo` と書く）。
 * @param {Count4} kind 種類
 * @return {number} 重み
 */
export function weight4(kind: Count4): number {
  const w = K["K-60"].weights as Readonly<Record<string, number>>;
  return w[kind === "shot" ? "photo" : kind] ?? 0;
}

/**
 * 共同クエストの条件の量（K-60 の基準 × 人数^K-59。切り上げ。1以上）。
 * @param {Project4} p 計画
 * @param {number} people 始まったときの人数
 * @return {number} 要る量
 */
export function goal4(p: Project4, people: number): number {
  const n = Math.max(1, Number.isFinite(people) ? people : 1);
  return Math.max(1, Math.ceil(p.base * Math.pow(n, K["K-59"].alpha)));
}

/**
 * 計画が数える種類。
 * @param {Project4} p 計画
 * @return {Count4[]} 種類
 */
export function kindsOf(p: Project4): Count4[] {
  return p.count === "all" ? [...COUNTS4] : [p.count];
}

/**
 * Ver.4 の共同クエストの進み（重みつき）。始まったときの数に無い種類は 0 から。
 * @param {Project4} p 計画
 * @param {Record<string, number>} counts いまの数え
 * @param {Record<string, number>} base 始まったときの数
 * @return {number} 進み
 */
export function progress4(
  p: Project4,
  counts: Readonly<Record<string, number>>,
  base: Readonly<Record<string, number>>,
): number {
  let s = 0;
  for (const k of kindsOf(p)) {
    const now = counts[k] ?? 0;
    s += weight4(k) * (now - (base[k] ?? now));
  }
  return s;
}

/**
 * 進みを寄せる種類（重みのある最初の種類）。`all` の計画は、どの種類に寄せても
 * 重み1なら進みの式は同じ（`progress4`）。
 * @param {Project4} p 計画
 * @return {Count4} 種類
 */
export function carryOf(p: Project4): Count4 {
  return kindsOf(p).find((k) => weight4(k) > 0) ?? "cook";
}

/**
 * いまの名所（予定地）の id を、Ver.4 の名所の計画にする。名所の id はそのまま
 * （VM-26）で、条件の量は、**その予定地を見た章の島の予定地**（`chapter.ts` の `islandPlots4`。
 * 見た日の順）の何番目かで K-60 の名所の行を引く（K-60 の名所より後ろは、K-60 の最後の名所の量）。
 * 次の章の島の名所は、その島の1軒目から K-60 の頭の量で建つ（表8-10）。
 * @param {string} id 予定地の id
 * @return {Project4 | null} 計画（名所でなければ null）
 */
export function landmark4(id: string): Project4 | null {
  const plot = PLOTS.find((p) => p.id === id);
  if (!plot) return null;
  const marks = projects4().filter((p) => p.kind === "landmark");
  if (!marks.length) return null;
  const order = islandPlots4(islandOfDate4(plot.seen.date)).map((p) => p.id);
  const i = order.indexOf(id);
  const row = marks[Math.min(i < 0 ? marks.length - 1 : i, marks.length - 1)];
  return {...row, id};
}

/* ------------------------------------------------------- 名所に効く遊び */

/** 同じころに建てている軒数だけ前の名所は、もう建っていて撮れる */
const SHOT_BACK = K["K-85"].parallel;

/**
 * **その名所の進みに効く、撮影の名所**（V-F01-5）。並びの4軒前。2〜4軒目は1軒目、
 * 1軒目は無し（まだどこも建っていない）。
 * @param {string} id 名所
 * @return {string | null} 撮る名所
 */
export function shotLikesOf(id: string): string | null {
  const order = plotOrder().map((p) => p.id);
  const i = order.indexOf(id);
  return i > 0 ? order[Math.max(0, i - SHOT_BACK)] : null;
}

/** 名所に効くものの鍵（食材 `m:`・街 `t:`・料理 `d:`・お店の料理 `o:` と、撮る名所 `l:`） */
export type Likes4 = {keys: readonly string[]; shot: string | null};

const LIKES = new Map<string, Likes4>();

/**
 * 名所に効くものの鍵（名所の表 `PLOTS` の `likes` から組む。効くかの判定と画面の板が、同じ
 * これを読む）。
 * @param {string} id 名所
 * @return {Likes4} 鍵
 */
export function likesOf4(id: string): Likes4 {
  const hit = LIKES.get(id);
  if (hit) return hit;
  const q = PLOTS.find((p) => p.id === id)?.likes;
  const shot = shotLikesOf(id);
  const out = {
    keys: q ? [...q.dish.map((x) => `d:${x}`), ...q.eat.map((x) => `o:${x}`),
      ...q.city.map((x) => `t:${x}`), ...q.food.map((x) => `m:${x}`)] : [],
    shot: shot === null ? null : `l:${shot}`,
  };
  LIKES.set(id, out);
  return out;
}

/**
 * その名所に効く遊びか。対象の無い数え（移行の前に出した旅・前の版が数えた分）と、ペットの
 * 世話は効かない（1倍で入る）。
 * @param {string} id 名所
 * @param {Deed4} d 遊び
 * @return {boolean} 効くか
 */
export function likes4(id: string, d: Pick<Deed4, "kind" | "on">): boolean {
  if (d.on === null) return false;
  const q = likesOf4(id);
  return q.shot === d.on || q.keys.includes(d.on);
}

/**
 * **遊び1回で、その名所に入る点**（K-85。整数）。効かない遊びも0にしない（V-F01-4）。
 * @param {string} id 名所
 * @param {Deed4} d 遊び
 * @return {number} 点
 */
export function gain4(id: string, d: Pick<Deed4, "kind" | "on">): number {
  const k = K["K-85"];
  return k.unit[DEED4[d.kind].unit] * (likes4(id, d) ? k.like : 1);
}

/** はじめから在る施設（いまの決まり。`needs` が無いもの） */
export const INITIAL_OLD: ReadonlySet<string> = new Set(
  [...STOVES, ...FIELDS, ...HENS].filter((f) => f.needs === null)
    .map((f) => f.id));
