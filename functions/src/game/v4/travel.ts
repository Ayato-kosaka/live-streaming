/**
 * 島のくらし Ver.4 の**旅歩き**（`docs/island-game-v4.md` 10章
 * V-C01-1〜V-C02-7・V-E04-1〜V-E04-3、16章の旅歩きの行。段4。#1765）。
 *
 * 旅歩きは「都市と乗り物を選んで、待って、受け取る」だけの待機型（V-C01-1）。**スタミナを使わない**
 * （V-D03-2・V-D03-3。部品は `stamina` を書かないので、受け口の見張りが動かしたら断る）。
 *
 * ## 出す（`dispatch`）
 *
 * - 都市（V-C02-2。並びは配信で行った順）と乗り物の4段（V-C01-2。時間は K-21。はじめての旅だけ K-83）を選ぶ。どちらも旅歩きの
 *   レベルで開く（K-25）。同時に出せるのは島の旅枠の数まで（V-C01-4。`trip-1` ははじめから在る）
 * - **持ち帰りは出発のときに全部決める**（V-C01-3・V-C01-6・V-E04-1）: 食材は都市ごとの山札（K-23 の枚数）から
 *   順にめくる（V-C02-6）。量とコインは乗り物の段で決まり（K-22）、都市によらない（V-C02-1）。旅歩きの
 *   レベルの上乗せは決まった数で、山札の続きからめくる（V-C02-7。確率にしない）。珍品の当たりだけを確率
 *   （K-24）で引く。経験値は乗り物の段で決まる（K-26）。時間短縮で縮めても、どれも変わらない
 * - 使って待っているスペリーブ（`buff.ts`。段11）は、まだ見つかる珍品のある都市へ出す旅1回に付き、当たりの確率を
 *   K-20 倍にする（V-D04-2）。付いた旅は `buff` に `spelieve` を持ち、受け取ると効き目が終わる
 * - 山札の種は書類の `decks` にだけ持ち、画面に返さない（V-C02-6）
 *
 * ## 受け取る（`receive`）
 *
 * - 帰る時刻を過ぎたら、いつまでも受け取れる（V-C01-3）。帰る前は受け取れない。出した旅は取り消さない
 * - 当たりの旅は、受け取るときに**その都市の珍品**から1つ持ち帰る。図鑑に無い品が先で、全部載っていれば手元に
 *   無い品（売った・市場に出した品）。図鑑に載っていて手元に在る品は重ねて出ず、その都市の珍品が全部そうなら、
 *   当たりは無くなる（V-E04-1・決定の記録 0141）。市場で買っただけの品は図鑑に無いので、旅で見つかる。
 *   手元の数は `rares`、見つけた記録は図鑑の `r:`（V-E04-2）
 * - 旅歩きの経験値は受け取ったときに入る。その都市が旅の記録（図鑑の `t:`）に初めて載った旅には K-55 を
 *   足す（V-C01-7）。前の冒険から移した旅（`old`）は、移行で決めた `xp` をそのまま足す（VM-16）
 *
 * 行動（導入クエストとデイリーの数え）: 出すと `dispatch`、2つ目の都市へ初めて出すと `trip2city`、
 * 2回目からの出すたびに `dispatch2`、受け取ると `receiveTrip`。
 *
 * 数値の試算（`tools/game/v4sim/sim.mjs` の `dispatch`・`receiveTrips`）と同じ式。突き合わせは
 * `functions/selftest/game_v4_travel_selftest.mjs` の SIM-1・SIM-2。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {addItem4, itemCount4} from "./bag";
import {firstDex} from "./book";
import {boardTrip, landTrip, rareMult} from "./buff";
import {foodName4, rareInfo4} from "./catalog";
import {CHAPTER_ITEMS4, CITIES4, CITY_FOODS4, type City4} from "./content4";
import {type Did4} from "./did";
import {itemDone4, storyId4} from "./items";
import {K} from "./k.gen";
import {dexBonus, gainHobbyXp, hobbyLevel4} from "./mastery";
import {rng, seedOf} from "./seed";
import {isObj, type Life4, type Trip4} from "./shape";
import {type WhyOf4} from "./why4";

/* ======================================================= 乗り物と都市 */

/** 乗り物の4段（K-21 の鍵。短い順。V-C01-2） */
export const RIDES4 = ["walk", "bus", "mini", "flix"] as const;
export type Ride4 = typeof RIDES4[number];

/** 乗り物の名前（V-C01-2: 徒歩・市バス・ミニバス・FlixBus） */
export const RIDE_NAMES: Readonly<Record<Ride4, string>> = {
  walk: "徒歩",
  bus: "市バス",
  mini: "ミニバス",
  flix: "FlixBus",
};

/**
 * **都市の並びと中身**（配信で行った順の6都市。V-C02-2〜V-C02-4）は `content4.ts` の `CITIES4` に置く。
 * 部品はこの表しか読まない。
 */
export {CITIES4, type City4};

/**
 * 都市を引く。
 * @param {string} id 都市
 * @return {City4 | undefined} 都市
 */
export function findCity(id: string): City4 | undefined {
  return CITIES4.find((c) => c.id === id);
}

/**
 * **行き先を持っているか**（V-C02-2。決定の記録 0092）: 章が渡した行き先（`CHAPTER_ITEMS4.trip`。はじめの都市）か、
 * レシピ屋で買って、その街の物語（`trip:<都市>`）を終えた行き先。切り替えの前から行けた都市は、移行が物語を終えた
 * 記録を書く（V-C09-5 の形。`migrate.ts`）。
 * @param {Life4} s 書類
 * @param {string} id 都市
 * @return {boolean} 持っていれば true
 */
export function cityOwned4(s: Life4, id: string): boolean {
  return !!CHAPTER_ITEMS4.trip[id] || itemDone4(s, storyId4("trip", id));
}

/**
 * 乗り物の段か。
 * @param {string} id 段
 * @return {boolean} そうなら true
 */
export function isRide(id: string): id is Ride4 {
  return (RIDES4 as readonly string[]).includes(id);
}

/**
 * 都市を開く旅歩きのレベル（K-25 の `cities`。表より先の都市は開かない）。
 * @param {number} i 都市の並びの番号
 * @return {number} レベル
 */
export function cityLevel(i: number): number {
  const lv = (K["K-25"].cities as readonly number[])[i];
  return typeof lv === "number" ? lv : Infinity;
}

/**
 * **その食材を自分で手に入れるのに要る旅歩きのレベル**（旅でだけ持ち帰る地域の素材 = 都市の `regional`。採れる都市が
 * いくつかあれば、いちばん低いレベル）。島で拾う・揺する・売店で買う食材は 1。
 * @param {string} food 食材
 * @return {number} レベル
 */
export function foodTravelLevel4(food: string): number {
  if (!FOOD_LEVEL4) {
    FOOD_LEVEL4 = new Map();
    for (const [i, c] of CITIES4.entries()) {
      for (const f of c.regional) {
        const had = FOOD_LEVEL4.get(f) ?? Infinity;
        FOOD_LEVEL4.set(f, Math.min(had, cityLevel(i)));
      }
    }
  }
  return FOOD_LEVEL4.get(food) ?? 1;
}

/** 地域の素材 → 要るレベルの控え（都市の表は動かないので1回だけ組む。図鑑と棚が、レシピの材料ごとに引く） */
let FOOD_LEVEL4: Map<string, number> | null = null;

/**
 * 乗り物の段を開く旅歩きのレベル（K-25 の `vehicles`）。
 * @param {Ride4} r 段
 * @return {number} レベル
 */
export function rideLevel(r: Ride4): number {
  return K["K-25"].vehicles[r];
}

/**
 * 旅の時間（K-21。ms）。
 * @param {Ride4} r 段
 * @return {number} ms
 */
export function rideMs(r: Ride4): number {
  return K["K-21"][r] * 60_000;
}

/**
 * **はじめての旅か**（導入クエストの「旅に出る」の行動も、終えた記録もまだ無い。`intro`）。
 * @param {Life4} s 書類
 * @return {boolean} はじめてなら true
 */
export function firstTrip4(s: Life4): boolean {
  return !(Number(s.intro?.seen?.dispatch) > 0) &&
    s.intro?.done?.dispatch === undefined;
}

/**
 * **その人の旅の時間**（ms）。はじめての旅だけは、どの乗り物でも K-83 の長さで帰る（第3話を読み終えるころに
 * 帰り、第4話の1周で受け取れる。10分や1時間を待つだけにしない。決定の記録 0115）。
 * @param {Life4} s 書類（出す前）
 * @param {Ride4} r 段
 * @return {number} ms
 */
export function tripMs4(s: Life4, r: Ride4): number {
  return firstTrip4(s) ? Math.min(rideMs(r), K["K-83"].min * 60_000) :
    rideMs(r);
}

/**
 * **旅歩きのレベルの上乗せ（V-C02-7。決まった数で、確率にしない）。** K-22 の `levelBonus`（Lv1 から順に、
 * レベル → 枚数）を読む。表より上のレベルは表の最後の数。どの乗り物の段にも同じ数を足し、コインには足さない。
 * 数値の試算（`tools/game/v4sim/sim.mjs` の `levelBonus`）と同じ読み。
 * @param {number} level 旅歩きのレベル（出発のとき）
 * @return {number} 上乗せの枚数
 */
export function levelBonus(level: number): number {
  const t: readonly number[] = K["K-22"].levelBonus;
  if (!Array.isArray(t) || !t.length) return 0;
  const v = Number(t[Math.min(Math.max(1, Math.floor(level)), t.length) - 1]);
  return Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
}

/**
 * 持ち帰る食材の数とコイン（K-22。`citySizeStep` は後の都市ほど増やす割合で、いまは 0。試算と同じ式）。
 * @param {Ride4} r 段
 * @param {number} cityIndex 都市の並びの番号
 * @param {number} level 旅歩きのレベル（出発のとき）
 * @return {{items: number, coins: number}} 数
 */
export function haulSize(
  r: Ride4,
  cityIndex: number,
  level: number,
): {items: number; coins: number} {
  const k = K["K-22"];
  const grow = 1 + Number(k.citySizeStep) * cityIndex;
  return {
    items: Math.round(k.items[r] * grow) + levelBonus(level),
    coins: Math.round(k.coins[r] * grow),
  };
}

/* ======================================================= 旅枠 */

/**
 * 旅枠の番号（`trip-<n>`。表1-3・表1-6）。
 * @param {number} n 何番目（1から）
 * @return {string} 旅枠
 */
export function slotId(n: number): string {
  return `trip-${n}`;
}

/**
 * 島で開いている旅枠の数（V-C01-4）。`trip-1` ははじめから在り、2つ目から先は島の書類の `open` に
 * `trip-<n>` が書かれたもの。切り替えの前の島の書類（いまの形）では、野鳥の `hen-<n>` を同じ番号の旅枠として
 * 読む（移行の R43 と同じ写し）。
 * @param {Readonly<Record<string, unknown>> | null | undefined} open 島の `open`
 * @return {number} 旅枠の数
 */
export function tripSlotsOf(
  open: Readonly<Record<string, unknown>> | null | undefined,
): number {
  const got = new Set<number>([1]);
  for (const id of Object.keys(open ?? {})) {
    const m = /^(?:trip|hen)-(\d{1,3})$/.exec(id);
    if (m) got.add(Number(m[1]));
  }
  return got.size;
}

/**
 * 空いている旅枠（番号の小さい順の最初の1つ。無ければ null）。**出ている旅の数が旅枠の数に届いていれば、
 * 空いた番号があっても null**（V-G04-4: 前の章から持ち越した旅は、次の章の島の枠を超えていても終わるまで
 * 続け、新しく出すのは枠が空いてから）。同じ島のあいだは、出ている旅がどれも枠の中なので、空いた番号が
 * 在れば数も届いていない（前と同じ答え）。
 * @param {Life4} s 書類
 * @param {number} slots 旅枠の数
 * @return {string | null} 旅枠
 */
export function freeSlot(s: Life4, slots: number): string | null {
  const trips = isObj(s.trips) ? s.trips : {};
  const out = Object.values(trips).filter((t) => isObj(t)).length;
  if (out >= slots) return null;
  for (let n = 1; n <= slots; n++) if (!trips[slotId(n)]) return slotId(n);
  return null;
}

/**
 * **その街の荷物を受け取れる、いちばん早い時刻**（デイリーの旅の依頼。V-G02-5）: もう向かっている（帰っている）
 * 旅の荷物が届く時刻か、空いた旅枠からいま、届いている乗り物のうちいちばん早いもので出たときに届く時刻。
 * @param {Life4} s 書類
 * @param {string} id 都市
 * @param {number} slots 旅枠の数
 * @param {number} now いま
 * @param {boolean} wait 旅枠がふさがっていれば、いちばん早く空く時刻に出るとして数えるか（もう出した依頼を残すかの判定）
 * @return {number} 時刻（受け取れなければ Infinity）
 */
export function tripReady4(
  s: Life4,
  id: string,
  slots: number,
  now: number,
  wait = false,
): number {
  if (!s.hobbies?.travel) return Infinity;
  const trips = Object.values(isObj(s.trips) ? s.trips : {}).filter(isObj);
  const at = trips.filter((t) => t.city === id).map((t) => t.endsAt);
  const i = CITIES4.findIndex((c) => c.id === id);
  const lv = hobbyLevel4(s, "travel");
  /* 出られる時刻。枠の数を超えて出ている旅（前の章から持ち越した分）は、その数だけ終わるまで待つ */
  const ends = trips.map((t) => t.endsAt).sort((a, b) => a - b);
  const from = freeSlot(s, slots) !== null ? now :
    wait ? Math.max(now, ends[trips.length - slots] ?? Infinity) : Infinity;
  if (i >= 0 && cityOwned4(s, id) && lv >= cityLevel(i)) {
    at.push(...RIDES4.filter((r) => lv >= rideLevel(r))
      .map((r) => from + tripMs4(s, r)));
  }
  return Math.min(Infinity, ...at);
}

/* ======================================================= 山札 */

/**
 * 都市の山札の1周の札（K-23 の枚数。並べ替える前）。
 * @param {City4} c 都市
 * @return {string[]} 食材
 */
export function deckCards(c: City4): string[] {
  const d = K["K-23"].deck;
  const out: string[] = [];
  const deal = (pool: readonly string[], n: number) => {
    for (let i = 0; i < n; i++) out.push(pool[i % pool.length]);
  };
  deal(c.pick, d.pick);
  deal(c.shake, d.shake);
  deal([c.regional[0]], d.regionalA);
  deal([c.regional[1]], d.regionalB);
  return out;
}

/**
 * 山札の `index` 枚目（1周ごとに種で並べ替え、順にめくる。いまの G-21 の形を都市ごとに）。
 * @param {City4} c 都市
 * @param {number} seed 山札の種
 * @param {number} index 何枚目（0から）
 * @return {string} 食材
 */
export function cardAt4(c: City4, seed: number, index: number): string {
  const cards = deckCards(c);
  const n = cards.length;
  const cycle = Math.floor(index / n);
  const r = rng((seed ^ Math.imul(cycle + 1, 0x9e3779b1)) >>> 0);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards[index - cycle * n];
}

/**
 * 珍品の当たりの引き（0 以上 1 未満）。山札の種と、その都市へ出した回数から決まる（サーバーだけが種を持つ）。
 * @param {string} city 都市
 * @param {number} seed 山札の種
 * @param {number} count その都市へ出した回数（この旅の前）
 * @return {number} 引き
 */
export function rareRoll4(city: string, seed: number, count: number): number {
  return rng(seedOf(`rare:${city}:${seed >>> 0}:${count}`))();
}

/**
 * その都市で、つぎに見つかる珍品の並び（V-E04-1。決定の記録 0141）: 図鑑に無い品（市場で買って手元に在るだけの
 * 品を含む）→ 図鑑に載っていて手元に無い品（売った・市場に出した）の順で、どちらも都市の表の並びのまま。空なら、
 * その都市では何も出ない。試算（`tools/game/v4sim/sim.mjs` の `rareNext`。市場で買う人は居ない）と同じ順
 * @param {City4} c 都市
 * @param {Pick<Life4, "rares" | "dex">} s 書類
 * @return {string[]} 珍品
 */
export function raresLeft(
  c: City4,
  s: Pick<Life4, "rares" | "dex">,
): string[] {
  const known = (r: string) => s.dex?.[`r:${r}`] !== undefined;
  const have = (r: string) => (Number(s.rares?.[r]) || 0) > 0;
  return [...c.rares.filter((r) => !known(r)),
    ...c.rares.filter((r) => known(r) && !have(r))];
}

/* ======================================================= 出す */

/** 出したときに返すもの（持ち帰りは返さない。V-C01-5） */
export type Dispatched = {
  slot: string;
  city: string;
  ride: Ride4;
  endsAt: number;
  /** 行動（導入クエストと物語の数え） */
  did: Did4[];
};

/**
 * **旅に出る。** 断るときは理由（`level` 開いていない都市か乗り物・`full` 旅枠が空いていない）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} cityId 都市
 * @param {Ride4} ride 乗り物の段
 * @param {number} slots 旅枠の数
 * @param {number} seed この取引の乱数のもと（新しい都市の山札の種にする）
 * @param {number} now いま
 * @return {Dispatched | {why: string}} 結果
 */
export function dispatchTrip(
  s: Life4,
  cityId: string,
  ride: Ride4,
  slots: number,
  seed: number,
  now: number,
): Dispatched | {why: WhyOf4<"trip.go">} {
  const i = CITIES4.findIndex((c) => c.id === cityId);
  const city = CITIES4[i];
  if (!city) return {why: "bad-request"};
  /* 行き先はレシピ屋で買い、その街の物語を終えると行ける（V-C02-2） */
  if (!cityOwned4(s, city.id)) return {why: "not-owned"};
  const lv = hobbyLevel4(s, "travel");
  if (lv < cityLevel(i) || lv < rideLevel(ride)) return {why: "level"};
  const slot = freeSlot(s, slots);
  if (!slot) return {why: "full"};

  const decks = isObj(s.decks) ? s.decks : {};
  const before = Object.keys(decks).length;
  const fresh = !decks[city.id];
  const deck = fresh ?
    {seed: seedOf(`deck:${city.id}:${seed >>> 0}`), drawn: 0, count: 0} :
    {...decks[city.id]};

  const size = haulSize(ride, i, lv);
  const items: Record<string, number> = {};
  for (let j = 0; j < size.items; j++) {
    const key = `m:${cardAt4(city, deck.seed, deck.drawn + j)}`;
    items[key] = (items[key] ?? 0) + 1;
  }
  const left = raresLeft(city, s);
  /* スペリーブ（V-D04-2）: まだ見つかる珍品のある都市への旅にだけ付ける。付かなければ次の旅まで残る */
  const boarded = left.length > 0 && boardTrip(s, slot);
  const roll = rareRoll4(city.id, deck.seed, deck.count);
  const hit = left.length > 0 &&
    roll < K["K-24"][ride] * rareMult(boarded);
  s.decks = {...decks, [city.id]: {seed: deck.seed,
    drawn: deck.drawn + size.items, count: deck.count + 1}};

  const trip: Trip4 = {
    city: city.id, ride, startedAt: now, endsAt: now + tripMs4(s, ride),
    haul: {items, coins: size.coins}, rare: null, hit,
    xp: K["K-26"][ride], buff: boarded ? "spelieve" : null, old: false,
  };
  s.trips = {...(isObj(s.trips) ? s.trips : {}), [slot]: trip};

  const on = `t:${city.id}` as const;
  const did: Did4[] = [{ev: "dispatch", on}];
  if (fresh && before + 1 >= 2) did.push({ev: "trip2city", on});
  if (before > 0) did.push({ev: "dispatch2", on});
  return {slot, city: city.id, ride, endsAt: trip.endsAt, did};
}

/* ======================================================= 受け取る */

/** 受け取ったもの（`got.trip`。珍品を先に置く。V-E04-3） */
export type Received = {
  rare: string | null;
  /** その珍品が図鑑に初めて載ったか（売ったあとにまた見つけたら false） */
  rareFirst: boolean;
  slot: string;
  city: string | null;
  ride: string | null;
  items: Record<string, number>;
  coins: number;
  /** 入った旅歩きの経験値（初めての都市の上乗せを含む） */
  xp: number;
  /** その都市が旅の記録に初めて載った */
  firstCity: boolean;
  /** 旅歩きのレベル（受け取る前と後） */
  level: {from: number; to: number};
  /** レベルが上がって開いた都市と乗り物 */
  opened: {cities: string[]; rides: Ride4[]};
};

/**
 * 当たりの旅の珍品を手元に入れて、図鑑に載せる（V-E04-1）。前の冒険から移した旅（`old`）は、移行で決めた品が
 * もう図鑑に載っていて手元に在れば付けない（VM-16）。
 * @param {Life4} s 書類（書き換える）
 * @param {Trip4} t 旅
 * @param {City4 | undefined} city 都市
 * @param {string} island 章の島
 * @param {number} now いま
 * @return {object} 持ち帰った珍品と、図鑑に初めて載ったか
 */
function takeRare(
  s: Life4,
  t: Trip4,
  city: City4 | undefined,
  island: string,
  now: number,
): {rare: string | null; rareFirst: boolean} {
  let rare: string | null = null;
  if (t.old) {
    const r = typeof t.rare === "string" ? t.rare : null;
    rare = r && (s.dex?.[`r:${r}`] === undefined ||
      itemCount4(s, island, `r:${r}`) <= 0) ? r : null;
  } else if (t.hit && city) {
    rare = raresLeft(city, s)[0] ?? null;
  }
  if (!rare) return {rare: null, rareFirst: false};
  addItem4(s, island, `r:${rare}`, 1, now);
  return {rare, rareFirst: firstDex(s, `r:${rare}`, now)};
}

/**
 * **旅を受け取る。** 断るときは理由（`no-trip` その旅枠に旅が無い・`not-yet` まだ帰っていない）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} slot 旅枠
 * @param {string} island 章の島（持ち物の置き場。U-06）
 * @param {number} now いま
 * @return {Received | {why: string}} 結果
 */
export function receiveTrip(
  s: Life4,
  slot: string,
  island: string,
  now: number,
): Received | {why: WhyOf4<"trip.take">} {
  const trips = isObj(s.trips) ? s.trips : {};
  const t = trips[slot];
  if (!isObj(t)) return {why: "no-trip"};
  if (!(now >= Number(t.endsAt))) return {why: "not-yet"};
  const rest = {...trips};
  delete rest[slot];
  s.trips = rest;
  landTrip(s, slot);

  const items: Record<string, number> = {};
  const haulItems = isObj(t.haul) && isObj(t.haul.items) ? t.haul.items : {};
  for (const [key, n0] of Object.entries(haulItems)) {
    const n = Math.max(0, Math.floor(Number(n0) || 0));
    if (!n) continue;
    addItem4(s, island, key, n, now);
    items[key] = n;
  }
  const coins = Math.max(0, Math.floor(Number(t.haul?.coins) || 0));
  s.coins = (Number(s.coins) || 0) + coins;

  const city = typeof t.city === "string" ? findCity(t.city) : undefined;
  const {rare, rareFirst} = takeRare(s, t, city, island, now);

  let firstCity = false;
  if (!t.old && city) {
    firstCity = firstDex(s, `t:${city.id}`, now);
    for (const f of city.regional) {
      if (items[`m:${f}`]) firstDex(s, `m:${f}`, now);
    }
  }
  const xp = Math.max(0, Math.floor(Number(t.xp) || 0)) +
    (firstCity ? dexBonus() : 0);
  const g = gainHobbyXp(s, "travel", xp);
  return {
    rare, rareFirst, slot, city: city ? city.id : null,
    ride: typeof t.ride === "string" ? t.ride : null,
    items, coins, xp: g.xp, firstCity,
    level: {from: g.from, to: g.to},
    opened: openedBetween(g.from, g.to),
  };
}

/**
 * レベルが `from` から `to` に上がって開いた都市と乗り物（1行の知らせ。V-A05-5 の形）。
 * @param {number} from 前のレベル
 * @param {number} to 後のレベル
 * @return {{cities: string[], rides: Ride4[]}} 開いたもの
 */
export function openedBetween(
  from: number,
  to: number,
): {cities: string[]; rides: Ride4[]} {
  const at = (lv: number) => lv > from && lv <= to;
  return {
    cities: CITIES4.filter((_, i) => at(cityLevel(i))).map((c) => c.id),
    rides: RIDES4.filter((r) => at(rideLevel(r))),
  };
}

/* ======================================================= 画面に返す形 */

/** 出ている旅1件（持ち帰り・当たり・経験値は返さない。V-C01-5） */
export type TripView = {
  slot: string;
  city: string | null;
  ride: string | null;
  startedAt: number;
  endsAt: number;
  ready: boolean;
  /** 前の冒険から移した旅 */
  old: boolean;
};

/** 画面に返す旅歩きの欄 */
export type TravelView = {
  level: number;
  slots: number;
  trips: TripView[];
  cities: {id: string; name: string; lv: number; open: boolean;
    /** 持っている行き先か（章が渡した・物語を終えた。V-C02-2） */
    owned: boolean;
    rares: {have: number; of: number}}[];
  rides: {id: Ride4; name: string; min: number; lv: number; open: boolean}[];
  /**
   * 名前の表（画面の決まりの表 `site/content/game.ts` に無い、都市でしか出ない素材と新しい珍品のため）。
   * 都市の素材は食材 → 名前、珍品は珍品 → 名前と絵の鍵（絵がまだ無ければ null）。中身の出やすさは返さない
   */
  names: {
    foods: Record<string, string>;
    rares: Record<string, {name: string; art: string | null}>;
  };
};

/**
 * 画面に返す形。都市・乗り物・かかる時間と、出ている旅の帰る時刻だけ（持ち帰る数と確率・山札の種は返さない）。
 * @param {Life4} s 書類
 * @param {number} slots 旅枠の数
 * @param {number} now いま
 * @return {TravelView} 形
 */
export function travelView(s: Life4, slots: number, now: number): TravelView {
  const lv = hobbyLevel4(s, "travel");
  const trips = isObj(s.trips) ? s.trips : {};
  const num = (id: string) => Number(id.replace(/^\D+/, "")) || 0;
  return {
    level: lv,
    slots,
    trips: Object.keys(trips).sort((a, b) => num(a) - num(b))
      .filter((id) => isObj(trips[id]))
      .map((id) => {
        const t = trips[id];
        /* 表から消えた街・乗り物は、前の冒険から移した旅と同じく、名前なしで返す */
        const city = CITIES4.find((c) => c.id === t.city)?.id ?? null;
        const ride = RIDES4.find((x) => x === t.ride) ?? null;
        return {slot: id, city, ride,
          startedAt: Number(t.startedAt), endsAt: Number(t.endsAt),
          ready: now >= Number(t.endsAt), old: !!t.old};
      }),
    cities: CITIES4.map((c, i) => ({
      id: c.id, name: c.name, lv: cityLevel(i),
      open: lv >= cityLevel(i) && cityOwned4(s, c.id),
      owned: cityOwned4(s, c.id),
      rares: {have: c.rares.filter((r) => s.dex?.[`r:${r}`] !== undefined)
        .length, of: c.rares.length},
    })),
    rides: RIDES4.map((r) => ({id: r, name: RIDE_NAMES[r],
      min: tripMs4(s, r) / 60_000,
      lv: rideLevel(r), open: lv >= rideLevel(r)})),
    names: {
      foods: Object.fromEntries(
        CITY_FOODS4.map((f) => [f.id, foodName4(f.id)])),
      rares: Object.fromEntries(CITIES4.flatMap((c) => c.rares)
        .map((r) => [r, rareInfo4(r)])),
    },
  };
}
