/**
 * **島のくらし Ver.4 の試算の本体。** 1人の遊ぶ人（型）を、決まった時刻に開いて閉じる形で何日も回す。
 *
 * - 開いているあいだは、そのとき遊べることを上から順に1つ選び（`choose()`）、かかった秒（1秒に切り上げ・5秒以上）だけ
 *   進める。何も選べないときは5秒進め、その5秒が
 *   「何もすることが無い時間」（BAL-01・BAL-02・BAL-04）。売店で食材を買って作るのは、遊べることに数えない（厳しめに測る）
 * - 閉じているあいだは時刻だけ進む。旅・編集・クールダウン・スタミナ・ペットの元気は、時刻から読むたびに計算する（V-D06-3）
 * - 乱数は種で決まる（同じ種なら同じ結果）。山札・抽選の種はサーバーが持つ形（V-C02-6）を、種つきの乱数で写す
 * - 中身（都市・料理・お店の料理・名所）はゲームの表そのもの（`list.gen.mjs`）。デイリーは対象の名指し（決定の記録 0126）
 * - 基本採集は本物の形で回す: 食材は入れ替えがきかない（`content.mjs` のレシピの `foods`）。場所ごとの食材と、台所と採集の
 *   場所のあいだを歩く秒は島の道から焼いた表（`walk.gen.mjs`。`walk.mjs` で焼く）から読み、採ったポイントは同じ食材の
 *   場所のあいだで移る（実装 `functions/src/game/v4/gather.ts`）。導入クエストの料理の課題のあいだは案内に従う（`guidedCook`）
 *
 * 値は全部 `k.mjs` から読む。ここに数を書かない（書いてあるのは、歩く秒・操作の秒などの試算の仮定だけで、頭の `ASSUME` に置く）。
 */

import { CITIES, RECIPES, STREETS, LANDMARKS, PET_CARES, PET_TRICKS, STORY_WAIT_SEC, PICK_FOODS, SHAKE_FOODS, REG_FOODS, isReg } from "./content.mjs";
import { v } from "./k.mjs";
import { WALK } from "./walk.gen.mjs";
import { eatsBetween } from "./eats.mjs";

/** 試算の仮定（K ではない。配置と操作の秒は8段目と試作で決まる） */
export const ASSUME = {
  tick: 5,               // 1歩の秒
  walkPick: 12,          // 採集1回に歩く秒の目安。試算の本体は島の道の秒（walk.gen.mjs）で歩き、これは表の上の見積もり（BAL-30）と、
                         // 歩きを決め打ちにする型（persona.fixedWalk。実装の自己検査 SIM-1）だけが使う
  actPick: 3,            // 採る操作の秒
  walkStreet: 15,        // 飲食店街まで
  peek: 8,               // 入れない店の窓をのぞく秒（V-C04-13。1つの料理に1度だけ数える）
  strollStreet: 26,      // 通り1つを歩き抜けて次の通りへ移る秒（3つの通りの1周が約78秒。数値の仕様 6-1）
  walkDeck: 15,          // 展望台まで
  shotSec: 12,           // 撮影1回の秒
  walkStove: 10,         // 台所まで歩く秒の目安（表の上の見積もり・cookBatch の既定だけ。試算の本体は今いる場所から道の秒で歩く）
  startSec: 3,           // コンロに材料を入れて始める秒（1品）
  pressSec: 2,           // 合図の出たコンロへ移って押す秒
  lapse: 0.02,           // ふつうの腕前（0.6）で、合図1つを見落とす割合
  walkRest: 15,          // 休む場所まで
  admin: 5,              // 受け取る・入れる・食べる・売る
  dispatch: 10,          // 旅を出す
  petCare: 10,
  heed: 0.5,             // 名指しの依頼1件を、その日のうちに自分から追う割合（残りは、ふだんの遊びで進んだ分だけ）
  keepDishes: 4,         // 食べる・ご飯のために残す皿
  keep: { pick: 12, shake: 8, reg: 6 },
  coinReserve: 100,
};

const DAY = 86400;
/** 料理の id → 料理と、材料を「旅で持ち帰る素材」「島で採れる食材」に分けたもの（1回の試算で何十万回も引く） */
const PARTS = new Map(RECIPES.map((r) => {
  const all = Object.entries(r.foods);
  return [r.id, { r, all, reg: all.filter(([f]) => isReg(f)), near: all.filter(([f]) => !isReg(f)) }];
}));
const recipeOf = (id) => PARTS.get(id).r;
/** その料理の、旅で持ち帰る素材 */
const regFoods = (r) => PARTS.get(r.id).reg.map(([f]) => f);
/** 旅の素材が手持ちで足りるか（島で採れる食材は、足りなくても採れる） */
const regOk = (st, r) => PARTS.get(r.id).reg.every(([f, q]) => (st.inv.food[f] ?? 0) >= q);
/** 数える遊び1回を、時刻と対象つきで控える（共同クエストの試算 `coop.mjs` が読む） */
const logEv = (st, k, id) => { st.log.push({ t: st.t, k, id }); };

/* ------------------------------------------------------------ 基本採集の場所・食材・歩く秒（島の道から焼いた表） */

/**
 * 基本採集の場所（拾う・揺する掘る）ごとの、表（`walk.gen.mjs`）の行と食材。実装の `SPOT_FOODS`（`gather.ts`）と
 * 島の置き場（`island4.ts` の `GATHER_ROWS4`）を写したもの。台所は表の 0 行
 */
export const KITCHEN = 0;
export const SPOTS = { pick: [], shake: [] };
WALK.places.forEach((id, i) => {
  const m = /^(pick|shake)-(\d+)$/.exec(id);
  if (m) SPOTS[m[1]][Number(m[2])] = { place: i, food: WALK.food[i] };
});
const KIND_OF = Object.fromEntries([...PICK_FOODS.map((f) => [f, "pick"]), ...SHAKE_FOODS.map((f) => [f, "shake"])]);
export const kindOf = (food) => KIND_OF[food];

/** 道の網で歩く秒（表の行と列） */
export const walkSec = (a, b) => WALK.sec[a][b];

/**
 * 食材ごとの場所の組と、その組に出るポイントの数（実装 `gather.ts` の `poolsOf` と同じ割り方）。
 * ポイントの数を場所の数に比べて最大剰余で割り、どの組も1つ以上・場所の数以下。ポイントは採ったあと、
 * **同じ食材の場所の中で**空いている所へ移り、食材は変わらない
 * @param {"pick"|"shake"} kind 拾う・揺する掘る
 * @param {number} n 出ているポイントの数（K-08）
 * @return {{food: string, spots: number[], n: number}[]} 食材の組
 */
export function poolsOf(kind, n) {
  const foods = [], at = new Map();
  SPOTS[kind].forEach((s, x) => { if (!at.has(s.food)) { at.set(s.food, []); foods.push(s.food); } at.get(s.food).push(x); });
  const total = SPOTS[kind].length;
  const size = foods.map((f) => at.get(f).length);
  const quota = size.map((m) => (m * n) / total);
  const got = quota.map((q, j) => Math.min(size[j], Math.max(1, Math.floor(q))));
  const rest = (j) => quota[j] - got[j];
  let sum = got.reduce((a, b) => a + b, 0);
  while (sum < n) {
    let best = -1;
    for (let j = 0; j < foods.length; j++) if (got[j] < size[j] && (best < 0 || rest(j) > rest(best))) best = j;
    if (best < 0) break;
    got[best]++; sum++;
  }
  while (sum > n) {
    let best = -1;
    for (let j = foods.length - 1; j >= 0; j--) if (got[j] > 1 && (best < 0 || rest(j) < rest(best))) best = j;
    if (best < 0) break;
    got[best]--; sum--;
  }
  return foods.map((food, j) => ({ food, spots: at.get(food), n: got[j] }));
}

/** はじめのポイント: 組ごとに、場所を種でかき混ぜて頭から置く。ready はいつ採れるようになるか（秒） */
function makePoints(R, kind, n) {
  const out = [];
  for (const pool of poolsOf(kind, n)) {
    const sp = pool.spots.slice();
    for (let i = sp.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [sp[i], sp[j]] = [sp[j], sp[i]]; }
    for (let i = 0; i < pool.n; i++) out.push({ kind, food: pool.food, spots: pool.spots, spot: sp[i], ready: 0 });
  }
  return out;
}

/** 食材の手持ち（拾う・揺する掘るの合計） */
const nOf = (st, kind) => (kind === "pick" ? PICK_FOODS : SHAKE_FOODS).reduce((a, f) => a + (st.inv.food[f] ?? 0), 0);
const addFood = (st, f, n) => { st.inv.food[f] = (st.inv.food[f] ?? 0) + n; };
/** 手持ちを、食材の並びに順に配る（はじめの配りもの・全部開いた型のはじめの手持ち） */
function dealFoods(st, row, n) { for (let j = 0; j < n && row.length; j++) addFood(st, row[j % row.length], 1); }

/* ------------------------------------------------------------ 種つきの乱数 */

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------ 共通の計算（checks.mjs も使う） */

/** 累計の経験値 → レベル（K-51。上限 cap） */
export function hobbyLevel(k, xp) {
  const { cum, cap } = v(k, "K-51");
  let lv = 1;
  for (let i = 1; i < cum.length && i < cap; i++) if (xp >= cum[i]) lv = i + 1;
  return lv;
}

/**
 * 旅歩きのレベルの、持ち帰る食材の上乗せ（K-22 の `levelBonus`。レベル → 枚数。V-C02-7）。
 * 決まった数で、確率にしない。どの乗り物の段にも同じ数を足し、上乗せの札も山札の続きからめくる（いまの G-111 の形）。
 * 表より上のレベルは表の最後の数。実装 `functions/src/game/v4/travel.ts` の `levelBonus` と同じ読み
 */
export function levelBonus(k, level) {
  const t = v(k, "K-22").levelBonus;
  if (!Array.isArray(t) || !t.length) return 0;
  const n = Number(t[Math.min(Math.max(1, Math.floor(level)), t.length) - 1]);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

/** 島民経験値の累計 → 島民レベル（K-78。上限なし）。実装（functions/src/game/v4/level.ts）の自己検査も突き合わせる */
export function islandLevel(k, xp) {
  const { need, growAfter } = v(k, "K-78");
  let lv = 1, at = 0;
  for (let i = 0; ; i++) {
    const n = i < need.length ? need[i] : need[need.length - 1] + growAfter * (i - need.length + 1);
    if (xp < at + n) return lv;
    at += n; lv++;
    if (lv > 500) return lv;
  }
}

/** 星の上限（K-52） */
export function starCap(k, lv) {
  let cap = 1;
  for (const [atLv, s] of v(k, "K-52").capByLevel) if (lv >= atLv) cap = s;
  return Math.min(cap, v(k, "K-53"));
}

export const starMult = (k, star) => v(k, "K-54")[star - 1];

/** 料理の星1 の買い取り（K-56 × 材料の買い取り） */
export function dishBase(k, r) {
  const bb = v(k, "K-57").buyback;
  return v(k, "K-56").factor * (bb.basic * (r.pick + r.shake) + bb.regional * r.reg);
}

export const dishValue = (k, r, star) => Math.round(dishBase(k, r) * starMult(k, star));

/** 編集の報酬（K-45 × 星 K-54） */
export function editReward(k, kind, star, rarity) {
  const e = v(k, "K-45");
  return Math.round(e.base[kind] * starMult(k, star) * e.rarityMult[rarity]);
}

export const directSale = (k, kind, star, rarity) => Math.round(editReward(k, kind, star, rarity) * v(k, "K-46").directShare);

/** 料理を食べたときの回復（K-14） */
export function eatRestore(k, r, star) {
  const e = v(k, "K-14");
  return e.perIngredient * (r.pick + r.shake + r.reg) * e.starMult[star - 1];
}

/* ---------------- クッキング（K-68〜K-71。ハートピアの形: 島のコンロで時間をかけて進み、合図が消える前に1回押せば成功） */

/** そのレシピの合図の数（K-68。レシピが開く習熟度のレベルで増える） */
export const signalsOf = (k, r) => v(k, "K-68").signalsByLevel[r.tier - 1];

/** 1品が上がるまでの秒（K-68。レシピが開く習熟度のレベルごと） */
export const dishSec = (k, r) => v(k, "K-68").secByLevel[r.tier - 1];

/** 合図の出る時刻（秒。1品を始めてから）: 1品の長さを合図の数 + 1 に等しく割った区切り。実装（functions/src/game/v4/cook.ts の signalTimes）も同じ */
export const signalTimes = (k, r) => {
  const n = signalsOf(k, r), dur = dishSec(k, r);
  return Array.from({ length: n }, (_, j) => (dur * (j + 1)) / (n + 1));
};

/** 合図が出ているあいだの秒（K-69。習熟度で広がる。Lv2 で widenLv2、Lv10 で widenLv10 の上乗せ） */
export function signalWindow(k, lv) {
  const w = v(k, "K-69");
  const widen = lv <= 1 ? 0 : w.widenLv2 + (w.widenLv10 - w.widenLv2) * Math.min(1, (lv - 2) / 8);
  return w.baseSec * (1 + widen);
}

/** 島のコンロの台数（K-70。島の発展の段 0〜3） */
export const stovesOf = (k, tier) => v(k, "K-70").byTier[Math.min(tier, v(k, "K-70").byTier.length - 1)];

/** 料理の星（K-71）。押す上手さでは決めず、習熟度の上限（K-52）の中の確率で決める */
export function cookStar(k, lv, R) {
  const c = v(k, "K-71");
  const d = c.starDist.slice();
  const up = c.highPerLevel * (lv - 1);
  d[3] += up; d[4] += up; d[0] -= 2 * up;
  let x = R(), star = 1;
  for (let i = 0; i < 5; i++) { if (x < d[i]) { star = i + 1; break; } x -= d[i]; star = i + 1; }
  return Math.min(star, starCap(k, lv));
}

/** 合図1つを見落とす割合（試算の仮定。腕前 0.6 で ASSUME.lapse） */
const lapseOf = (skill) => ASSUME.lapse * (1.6 - skill);

/**
 * コンロの1回: 空いているコンロ全部に料理を入れ、全部が上がるまでコンロのそばで見守る。
 * 入れるのに1品 ASSUME.startSec。合図は時刻の順に、1つ ASSUME.pressSec（隣のコンロへ移って押す）で押す。
 * 合図が消える前（K-69）に押せなければ、その料理は失敗（1つ逃したら失敗。V-C03-4）。
 * 返すのは、かかった秒（歩く・入れる・見守る・取り出す）と、料理ごとの星（0 は失敗）。walk は台所まで歩く秒
 */
export function cookBatch(k, lv, dishes, skill, R, walk = ASSUME.walkStove) {
  const w = signalWindow(k, lv);
  const sig = [];
  let end = 0;
  dishes.forEach((r, i) => {
    const s0 = (i + 1) * ASSUME.startSec;
    for (const t of signalTimes(k, r)) sig.push({ i, t: s0 + t });
    end = Math.max(end, s0 + dishSec(k, r));
  });
  sig.sort((a, b) => a.t - b.t || a.i - b.i);
  const failed = dishes.map(() => false);
  let free = dishes.length * ASSUME.startSec;
  for (const s of sig) {
    if (failed[s.i]) continue;
    const at = Math.max(s.t, free);
    if (at + ASSUME.pressSec > s.t + w || R() < lapseOf(skill)) { failed[s.i] = true; continue; }
    free = at + ASSUME.pressSec;
  }
  const stars = dishes.map((_, i) => (failed[i] ? 0 : cookStar(k, lv, R)));
  return { sec: walk + Math.max(end, free) + ASSUME.admin, stars };
}

/** クイズの星（K-34・K-35）。全部まちがえても星1（V-C05-4） */
export function quizStar(k, lv, q, R) {
  const z = v(k, "K-34");
  let total = 0;
  for (let i = 0; i < z.questions; i++) {
    let p = 0;
    for (let c = 0; c < z.correct; c++) if (R() < q) p++;
    for (let w = 0; w < z.choices - z.correct; w++) if (R() < (1 - q) * 0.3) p--;
    total += Math.max(0, p);
  }
  const at = v(k, "K-35").starAt;
  let star = 1;
  for (let i = 0; i < at.length; i++) if (total >= at[i]) star = i + 1;
  return Math.min(star, starCap(k, lv));
}

export const dineSec = (k) => ASSUME.walkStreet + v(k, "K-34").questions * v(k, "K-34").secPerQuestion;

/** 撮影1回（3回撮る）の星。0 は3回とも失敗（K-40） */
export function shotStar(k, lv, skill, R) {
  const c = v(k, "K-40");
  const p = Math.min(v(k, "K-79").hitMax, (c.hitBase + c.hitPerLevel * (lv - 1)) * Math.sqrt(skill / 0.6));
  if (R() >= p) return 0;
  const d = c.starDist.slice();
  const up = c.highPerLevel * (lv - 1);
  d[3] += up; d[4] += up; d[0] -= 2 * up;
  let x = R(), star = 1;
  for (let i = 0; i < 5; i++) { if (x < d[i]) { star = i + 1; break; } x -= d[i]; star = i + 1; }
  return Math.min(star, starCap(k, lv));
}

export function photoStar(k, lv, skill, R) {
  let best = 0;
  for (let i = 0; i < 3; i++) best = Math.max(best, shotStar(k, lv, skill, R));
  return best;
}

export const photoSec = () => ASSUME.walkDeck + 3 * ASSUME.shotSec;

/** 編集1本の処理秒（K-44。枠に入ったときの美食家のレベル） */
export function editSec(k, gourmetLv) {
  const e = v(k, "K-44");
  return e.baseMin * 60 * (1 - Math.min(e.cutMax, e.cutPerLevel * (gourmetLv - 1)));
}

/**
 * 都市の山札（K-23）を種でかき混ぜた1巡。拾う札・揺する札は、その都市の食材の並びを頭から順に配る
 * （実装 `travel.ts` の `deckCards`）。地域の素材の札は "reg"
 */
function deckFor(k, city, R) {
  const d = v(k, "K-23").deck, c = CITIES[city];
  const cards = [];
  for (let i = 0; i < d.pick; i++) cards.push(c.pick[i % c.pick.length]);
  for (let i = 0; i < d.shake; i++) cards.push(c.shake[i % c.shake.length]);
  for (let i = 0; i < d.regionalA; i++) cards.push(c.regional[0]);
  for (let i = 0; i < d.regionalB; i++) cards.push(c.regional[1]);
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  return cards;
}

/** 名所の抽選（K-39）。建っていて、名所写真家のレベルで開いたものだけ */
export function landmarkPool(k, built, photoLv) {
  const L = v(k, "K-39");
  return (Array.isArray(built) ? LANDMARKS.filter((m) => built.includes(m.id)) : LANDMARKS.slice(0, built))
    .filter((m) => photoLv >= Math.min(v(k, "K-51").cap, 1 + Math.floor(m.order / L.unlockLvStep)))
    .map((m) => ({ m, w: L.weights[m.rarity] * (1 + L.newerWeightBonus * m.order) }));
}

/** その通りに出る料理と、ひと回りの中の割合（K-37 の枚数）。遊ぶ人の習熟度と持ち物では変わらない（V-C04-3） */
export function dishPool(k, street) {
  const st = STREETS[street], cards = v(k, "K-37").cards[st.id];
  return st.dishes.map((d) => ({ d, w: cards[d.rarity] / st.dishes.filter((x) => x.rarity === d.rarity).length }));
}

/* ------------------------------------------------------------ 店の時刻表（K-15・K-37。eats.mjs） */

/** 種と日ごとの、3つの通りに出る店（開く順）。同じ K の中では1度だけ並べる */
const EATS_OF = new WeakMap();
export function eatsOfDay(k, seed, day) {
  let m = EATS_OF.get(k);
  if (!m) EATS_OF.set(k, m = new Map());
  const key = `${seed}:${day}`;
  if (!m.has(key)) m.set(key, STREETS.flatMap((x) => eatsBetween(k, x, seed, day * DAY, (day + 1) * DAY)).sort((a, b) => a.open - b.open));
  return m.get(key);
}
/** from から to までに開いている時間が重なる店（日をまたぐ店は1度だけ） */
export function eatsIn(k, seed, from, to) {
  const out = new Map();
  for (let d = Math.floor(from / DAY); d * DAY < to; d++) for (const e of eatsOfDay(k, seed, d)) if (e.close > from && e.open < to) out.set(e.id, e);
  return [...out.values()];
}

function pick(pool, R) {
  const tot = pool.reduce((s, x) => s + x.w, 0);
  let x = R() * tot;
  for (const p of pool) { if (x < p.w) return p; x -= p.w; }
  return pool[pool.length - 1];
}

/** 建っている名所（共同クエストに合わせて育つ島なら id の並び、施設を止めた島なら軒数） */
const marksOf = (st) => (st.persona.islandAt ? st.built : st.persona.island.landmarks);
const marksN = (st) => (st.persona.islandAt ? st.built.length : st.persona.island.landmarks);
/** 島の施設と名所を、共同クエストの試算が開いた時刻から写す（`persona.islandAt`。無ければ、型の島のまま動かない） */
function syncIsland(st) {
  if (!st.persona.islandAt) return;
  const w = st.persona.islandAt(st.t);
  st.built = w.built; st.stoveTier = w.stoveTier;
  while (st.trips.length < w.tripSlots) st.trips.push(null);
  while (st.edit.slots.length < w.editSlots) st.edit.slots.push(null);
}

/* ------------------------------------------------------------ 遊ぶ人の状態 */

const HOBBIES = ["travel", "cook", "gourmet", "photo", "pet"];

/** ゲームの日（K-76。日本時間の K-76 時で切れる。島の記録と同じ0時） */
export const gameDay = (k, t) => Math.floor((t - v(k, "K-76").hourJst * 3600) / DAY);

/** スタミナの上限（K-11 は島民 Lv1 の上限。島民レベルで K-74 ずつ増える） */
export function staminaCap(k, ilv) {
  const g = v(k, "K-74");
  return v(k, "K-11") + Math.min(g.maxBonus, g.perLevel * (ilv - 1));
}

/* ------------------------------------------------------------ デイリー（K-05〜K-07） */

/** 依頼の種類 → K-07 の型（採集は「拾う」と「揺する・掘る」を別の種類として出す） */
const DAILY_TYPE = { pick: "gather", shake: "gather", trip: "trip", cook: "cook", dine: "dine", photo: "photo", edit: "edit", pet: "pet" };
const DAILY_KINDS = ["pick", "shake", "trip", "cook", "dine", "photo", "edit", "pet"];

/** 食材ごとの、同時に出ているポイントの数（採集の依頼の量の上限。実装 `gather.ts` の `outOf`） */
export function outOf(k, food) {
  const g = v(k, "K-08");
  return Math.max(...["pick", "shake"].flatMap((kind) =>
    poolsOf(kind, Math.min(SPOTS[kind].length, Math.round((kind === "pick" ? g.pickSpots : g.shakeSpots) * g.activeShare)))
      .filter((p) => p.food === food).map((p) => p.n)), 0);
}

/** 食事の依頼に出してよい通り（V-G02-5。レシピを2つ以上〈章の料理の通りは1つ〉持ち、その日の残りに入れる店があと K-07 の `dineMeets` 回より多く現れる。無ければ、どこかの店。`daily.ts` の `dineReady` と同じ） */
function dineAsks(st) {
  const k = st.k, most = v(k, "K-07").dineMeets, end = (gameDay(k, st.t) + 1) * DAY + v(k, "K-76").hourJst * 3600;
  const meets = eatsIn(k, st.seed, st.t, end).filter((e) => st.owned.dishes.has(e.dish) && !st.ate.has(e.id));
  const named = STREETS.filter((x) => {
    const own = x.dishes.filter((d) => st.owned.dishes.has(d.id));
    return (own.length >= 2 || own.some((d) => d.id === STREETS[0].dishes[0].id)) && meets.filter((e) => e.street === x.id).length >= most;
  }).map((x) => x.id);
  return named.length ? named : meets.length >= most ? ["any"] : [];
}

/** 種類ごとの、いま出してよい対象（持っているレシピ・手持ちか島で集まる材料・撮れる名所・料理の通り…） */
export function candidates(st) {
  const k = st.k, o = {};
  if (st.open.travel) {
    o.pick = [...PICK_FOODS]; o.shake = [...SHAKE_FOODS];
    const fly = [...new Set(st.trips.filter(Boolean).map((x) => CITIES[x.city].id))];
    o.trip = st.trips.includes(null) ? openCities(st).map((i) => CITIES[i].id) : fly;   // 枠がふさがっていれば、もう向かっている先だけ
  }
  if (st.open.cook) o.cook = [...st.recipes].filter((id) => regOk(st, recipeOf(id)));
  if (st.open.gourmet) o.dine = dineAsks(st);
  if (st.open.photo) o.photo = landmarkPool(k, marksOf(st), lvOf(st, "photo")).map((x) => x.m.id);
  if (st.open.gourmet || st.open.photo) o.edit = [...new Set([...st.inv.media, ...st.edit.queue, ...st.edit.slots.filter(Boolean).map((x) => x.item), ...(st.edit.done ?? [])].map((m) => m.id))];
  if (st.open.pet && st.pets.length) {
    const iv = v(k, "K-17"), F = v(k, "K-72"); o.pet = [];
    st.pets.forEach((p, i) => {
      const energy = Math.min(iv.max, p.energy + (st.t - p.eT) / iv.secPerPoint);
      for (const c of PET_CARES) {
        if (c === "feed") { if (!st.inv.dish.length || fullness(k, p, st.t) > F.max - F.perDish) continue; }
        else if (p.care[c] > st.t) continue;
        if ((c === "play" && energy < iv.play) || (c === "trick" && energy < iv.trick)) continue;
        o.pet.push(`${i}:${c}`);
      }
    });
  }
  return o;
}

/** 出した対象を後ろへ回す日数（実装 `daily.ts` の `REST_DAYS`） */
const PAST_DAYS = 3;

/**
 * その日の依頼を出す（V-G02-4〜6。実装 `daily.ts` の `makeDaily` と同じ決め方）: 種類を混ぜ、きのうと同じ対象しか無い種類を
 * 後ろへ回し、K-05 件まで。対象は、直近に出していないものから引く
 */
function newDaily(st, day) {
  const k = st.k, R = st.R, C = candidates(st);
  const kinds = DAILY_KINDS.filter((x) => C[x]?.length);
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  st.past ??= {};
  const stale = (x) => C[x].every((y) => (st.past[`${x}:${y}`] ?? -99) === day - 1) ? 1 : 0;
  kinds.sort((x, y) => stale(x) - stale(y));
  const tasks = kinds.slice(0, Math.min(v(k, "K-05"), kinds.length)).map((kind) => {
    const all = C[kind], last = (x) => st.past[`${kind}:${x}`] ?? -99;
    let row = all.filter((x) => day - last(x) > PAST_DAYS);
    if (!row.length) { const m = Math.min(...all.map(last)); row = all.filter((x) => last(x) === m); }
    const target = row[Math.floor(R() * row.length)];
    const [lo, hi] = v(k, "K-07").types[DAILY_TYPE[kind]];
    const top = DAILY_TYPE[kind] === "gather" ? Math.min(hi, outOf(k, target)) : hi;
    const need = lo + Math.floor(R() * (Math.max(lo, top) - lo + 1));
    return { kind, target, need, skip: R() >= (st.persona.heed ?? ASSUME.heed), got: 0, done: false, rep: last(target) === day - 1, pool: all.length };
  });
  for (const x of tasks) st.past[`${x.kind}:${x.target}`] = day;
  st.daily = { day, at: st.t, tasks };
  st.dailyLog.push(st.daily);
  if (st.persona.probe) st.daily.probe = probe(st);
}

/** スタミナを need まで戻す（食べる → 休む） */
function restTo(st, need) {
  const k = st.k, s = stamina(st);
  if (s >= need) return 0;
  const e = eat(st); if (e) return e;
  const rate = 1 / v(k, "K-75").secPerPoint + 1 / v(k, "K-13").secPerPoint;
  const sec = ASSUME.walkRest + (need - s) / rate;
  setStamina(st, need - sec / v(k, "K-13").secPerPoint);
  st.actSec.rest += sec;
  return sec;
}

/** 名指しの依頼を、上から順に1歩進める（待つしかないときは0） */
function aimDaily(st) {
  const k = st.k, c = v(k, "K-12");
  for (const t of st.daily?.tasks ?? []) {
    if (t.done || (t.skip && st.persona.heed !== 1)) continue;
    if (t.kind === "dine") {
      const s = doDine(st, t.target) || (shopsFor(st, t.target).length ? restTo(st, c.dine) : 0);
      if (s) return s;
    } else if (t.kind === "photo") {
      const s = doPhoto(st, t.target) || (freeIdx(st.opps, st.t) >= 0 ? restTo(st, c.photo) : 0); if (s) return s;
    } else if (t.kind === "cook") {
      const r = recipeOf(t.target);
      if (canMake(st, r)) return doCook(st, r);
      if (!regOk(st, r)) continue;
      const lack = new Set(Object.entries(r.foods).filter(([f, q]) => q > (st.inv.food[f] ?? 0)).map(([f]) => f));
      const s = take(st, ["pick", "shake"], lack) || (outPts(st, "shake", lack).length ? restTo(st, c.shake) : 0); if (s) return s;
    } else if (t.kind === "pick" || t.kind === "shake") {
      const F = new Set([t.target]);
      const s = take(st, [t.kind], F) || (t.kind === "shake" && outPts(st, "shake", F).length ? restTo(st, c.shake) : 0); if (s) return s;
    } else if (t.kind === "pet") {
      const s = petCare(st, t.target); if (s) return s;
    }
  }
  return 0;
}

/**
 * **その日の依頼を、いまの状態から依頼だけを追って全部やってみる**（写しの上で。本人の遊びは動かさない。BAL-44）。
 * 待ちが明けるまでの時間も進める（旅の荷物・編集）。`persona.poor` なら、スタミナもコインも 0 から始める
 * @return {{wall: number, act: number, tasks: {kind: string, target: string, done: boolean, act: number}[]}} かかった分・手を動かした分・依頼
 */
function probe(st0, maxMin = 240) {
  const { k, persona, R, dailyLog, log, events, ...rest } = st0;
  const st = Object.assign(structuredClone(rest), { k, persona: { ...persona, heed: 1, probe: false }, ...(persona.poor ? { sta: 0, staT: st0.t, coins: 0 } : {}), R: rng(7 + st0.t % 9973), dailyLog: [], log: [], events: [] });
  const t0 = st.t; let act = 0, at = 0;
  while (st.daily.tasks.some((x) => !x.done) && st.t < t0 + maxMin * 60 && gameDay(k, st.t) === st.daily.day) {
    let s = receiveTrips(st) || receiveEdits(st);
    const tk = st.daily.tasks.find((x) => x.kind === "trip" && !x.done);
    if (!s && tk) { const ci = CITIES.findIndex((c) => c.id === tk.target); if (st.trips.includes(null) && !st.trips.some((x) => x && x.city === ci)) s = dispatch(st, "walk", ci); }
    if (!s && st.daily.tasks.some((x) => x.kind === "edit" && !x.done) && st.inv.media.length && enqueue(st)) s = ASSUME.admin;
    if (!s) s = aimDaily(st);
    if (!s) st.t += ASSUME.tick; else { const d = Math.max(ASSUME.tick, Math.ceil(s)); act += d; st.t += d; }
    advanceEdits(st, st.t);
    /* 1件ごとの分: 前の1件を終えてから、これを終えるまでに手を動かした秒 */
    for (const x of st.daily.tasks) if (x.done && x.act === undefined) { x.act = act - at; at = act; }
  }
  return { wall: (st.t - t0) / 60, act: act / 60, tasks: st.daily.tasks.map((x) => ({ kind: x.kind, target: x.target, done: x.done, act: (x.act ?? 0) / 60 })) };
}

/** 種類と対象の両方が合う行動1つを、その日の依頼に数え、終えた依頼の報酬（K-06）を渡す */
function daily(st, kind, target) {
  const d = st.daily;
  if (!d || gameDay(st.k, st.t) !== d.day) return;
  for (const tk of d.tasks) {
    if (tk.kind !== kind || tk.done || (tk.target !== target && !(kind === "dine" && tk.target === "any"))) continue;
    if (++tk.got < tk.need) return;
    tk.done = true;
    const r = v(st.k, "K-06");
    st.coins += r.coins; add(st, "in", "daily", r.coins);
    st.dailyXp += r.xp;
    gainIxp(st, r.xp);
    return;
  }
}

function initState(k, persona, R, seed = 0) {
  const isl = persona.island;
  const g = v(k, "K-08");
  const nPick = Math.round(g.pickSpots * g.activeShare);
  const nShake = Math.round(g.shakeSpots * g.activeShare);
  const st = {
    k, persona, R, seed,
    t: 0,
    coins: 0, ixp: 0, ilv: 1, introAt: 0,
    xp: { travel: 0, cook: 0, gourmet: 0, photo: 0, pet: 0 },
    open: { travel: false, cook: false, gourmet: false, photo: false, pet: false },
    sta: v(k, "K-11"), staT: 0,
    daily: null, dailyLog: [], dailyXp: 0, cookFails: 0, petXpLost: 0, petXp: 0,
    inv: { food: {}, dish: [], media: [] },
    // 今いる場所（walk.gen.mjs の行）。開いたとき・採集でない行動のあとは台所（宿の中庭。島の行き来のまん中とみる）
    pos: KITCHEN,
    recipes: new Set(),
    // 物語を終えて持っている行き先（都市の番号）と料理（決定の記録 0092。はじめの行き先は第2話が渡す）
    owned: { cities: new Set([0]), dishes: new Set() },
    pts: { pick: makePoints(R, "pick", Math.min(nPick, SPOTS.pick.length)), shake: makePoints(R, "shake", Math.min(nShake, SPOTS.shake.length)) },
    // 食べた出現（番号 → 店じまい）・見かけた料理・なに食べよで早く来た1軒
    ate: new Map(), met: new Set(), early: null,
    opps: new Array(v(k, "K-16").count).fill(0),
    // 数えた遊び（時刻・種類・対象）と、育つ島で建っている名所
    log: [], built: [],
    trips: new Array(isl.tripSlots).fill(null),
    edit: { queue: [], slots: new Array(isl.editSlots).fill(null), lastDone: 0, maxQueue: 0 },
    pets: [],
    petLv: 1,
    decks: CITIES.map(() => ({ cards: [], i: 0 })),
    // 珍品: 図鑑に載った品（減らない）と、手元に在る品（売ると減る。V-E04-1・V-E04-2）
    rares: new Set(), rareHeld: new Set(),
    dex: { recipe: new Map(), dine: new Map(), landmark: new Map(), city: new Set(), fail: new Set() },
    buff: { spelieve: 0, audio: 0, nani: 0 },
    ledger: { in: {}, out: {} },
    counts: { cook: 0, trip: 0, dine: 0, photo: 0, gather: 0, edit: 0 },
    // 趣味を遊んだ回数（導入クエストの段の終わりの "n:" の条件で読む。U-13 の C）。実装の PLAY_EV と同じ行動を数える:
    // 旅歩き＝旅に出る・クッキング＝作れた・美食家＝入って食べた・名所写真家＝撮れた・ペット＝世話
    plays: { travel: 0, cook: 0, gourmet: 0, photo: 0, pet: 0 },
    rarity: { common: 0, uncommon: 0, rare: 0 },
    tripLens: { walk: 0, bus: 0, mini: 0, flix: 0 },
    actSec: { cook: 0, gourmet: 0, photo: 0, gather: 0, pet: 0, admin: 0, rest: 0 },
    hobbyCoins: { travel: 0, cook: 0, gourmet: 0, photo: 0, gatherSale: 0 },
    gatherValue: 0, travelValue: 0,
    sold: { day: -1, buyback: 0, sale: 0 },
    starts: { cook: 0, dine: 0, photo: 0 },
    tripCities: new Set(), lastCity: -1,
    ads: { day: -1, used: 0 },
    sticky: { day: -1, used: 0 },
    shopCook: { coinsIn: 0, coinsOut: 0 },
    unlockDay: {},
    events: [],
    // 物語で開くレシピの進み（時刻。storyTick）。c3=第3話で開いた・c3done=第3話を終えた・knead=パンをこねた・
    // lid=ふたを開けた・bread=パンが開いた
    story: {},
    seen: new Set(),
    idleWhy: {},
    xpByDay: [],
  };
  if (persona.start === "allOpen") {
    const lv = persona.startLevel ?? 6;
    const cum = v(k, "K-51").cum;
    for (const h of HOBBIES) { st.xp[h] = cum[lv - 1]; st.open[h] = true; }
    st.ixp = 1450; st.ilv = islandLevel(k, st.ixp); st.introAt = v(k, "K-77").length;
    for (const r of RECIPES) if (r.tier <= lv) st.recipes.add(r.id);
    // 切り替えの前から持っていた行き先は持ったまま（V-C09-5・`migrate.ts`）。料理は、美食家の章が渡す1皿だけを持ち、
    // ほかは持っていない形で読む（買う分だけ厳しい。決定の記録 0094）
    CITIES.forEach((_, i) => { if (v(k, "K-25").cities[i] <= lv) st.owned.cities.add(i); });
    st.story = { c3: 0, c3done: 0, buy: 0, knead: 0, lid: 0, bread: 0 };   // 物語も終えている
    giveChapterDish(st);
    st.coins = 3000;
    dealFoods(st, PICK_FOODS, 10); dealFoods(st, SHAKE_FOODS, 6); for (const c of CITIES) for (const f of c.regional) addFood(st, f, 3);
    st.pets.push(newPet(k, 0));
  } else {
    const s = v(k, "K-66");
    // はじめの配りもの: 食材の数を、そのレシピの食材の並び（小麦・小麦・はちみつ…）に順に配る（実装 `cook.ts` の giveStarter）
    st.recipes.add(s.recipe);
    const r0 = recipeOf(s.recipe);
    const row = (set) => Object.entries(r0.foods).filter(([f]) => set.includes(f)).flatMap(([f, q]) => new Array(q).fill(f));
    dealFoods(st, row(PICK_FOODS), s.pick); dealFoods(st, row(SHAKE_FOODS), s.shake);
    st.coins = s.coins; add(st, "in", "starter", s.coins);
    st.open.travel = true;
  }
  if (persona.choice === undefined) persona.choice = "photo";
  return st;
}

function newPet(k, t) {
  const care = {};
  for (const c of PET_CARES) care[c] = 0;
  return { energy: v(k, "K-17").max, eT: t, full: v(k, "K-72").max, fT: t, care, trickPractice: 0, tricks: 0, intimacy: 0 };
}

/** ペットの満腹（K-72）。時間で減り（閉じているあいだも）、0 より下がらない。病気にはならない */
export function fullness(k, p, t) {
  return Math.max(0, p.full - ((t - p.fT) / 3600) * v(k, "K-72").lossPerHour);
}

function add(st, dir, key, n) { st.ledger[dir][key] = (st.ledger[dir][key] ?? 0) + n; }

function stamina(st) {
  const k = st.k;
  return Math.min(staminaCap(k, st.ilv ?? 1), st.sta + (st.t - st.staT) / v(k, "K-13").secPerPoint);
}
function setStamina(st, s) { st.sta = s; st.staT = st.t; }

const lvOf = (st, h) => hobbyLevel(st.k, st.xp[h]);

function gainXp(st, h, n) {
  const before = lvOf(st, h);
  st.xp[h] += n;
  if (lvOf(st, h) > before) { st.events.push({ t: st.t, ev: `lv:${h}:${lvOf(st, h)}` }); intro(st); }
}

function gainIxp(st, n) {
  const k = st.k;
  st.ixp += n;
  const lv = islandLevel(k, st.ixp);
  while (st.ilv < lv) {
    st.ilv++;
    const c = v(k, "K-02").base + v(k, "K-02").perLevel * st.ilv;
    st.coins += c; add(st, "in", "level", c);
  }
  const u = v(k, "K-03");
  const openIt = (h) => { if (!st.open[h]) { st.open[h] = true; st.unlockDay[h] = st.t; } };
  if (st.ilv >= u.cook) openIt("cook");
  const first = st.persona.choice, second = first === "photo" ? "gourmet" : "photo";
  if (st.ilv >= u.choice) openIt(first);
  if (st.ilv >= u.remaining) openIt(second);
  if (st.ilv >= u.pet) openIt("pet");
}

function stageOf(st) {
  const u = v(st.k, "K-03");
  if (st.ilv >= u.pet) return 5;
  if (st.ilv >= u.remaining) return 4;
  if (st.ilv >= u.choice) return 3;
  if (st.ilv >= u.cook) return 2;
  return 1;
}

/** 導入クエストを1つ進める（順に1つずつ。いま出ている手順と同じ行動だけ数える） */
function intro(st, ev) {
  // 先にやってあった手順は、出たときにすぐ済みにする（同じことを2回させない。原則4）
  if (ev) st.seen.add(ev);
  const steps = v(st.k, "K-77");
  while (st.introAt < steps.length) {
    const s = steps[st.introAt];
    if (!stepDone(st, s) || s.stage > stageOf(st)) return;
    st.introAt++;
    st.events.push({ t: st.t, ev: `intro:${s.ev}` });
    gainIxp(st, s.xp);
  }
}

/**
 * 手順が済んだか（実装 `functions/src/game/v4/level.ts` の `condOf` と同じ読み）。
 * "lv:<趣味>:<Lv>" はその趣味のレベル（U-13 の B）、"n:<趣味>:<回数>" はその趣味を遊んだ回数（U-13 の C。
 * はじめから数える）。choice は選んだ趣味・second は残りの趣味。どちらでもなければ1度の行動
 */
function stepDone(st, s) {
  const m = /^(lv|n):([a-z]+):(\d+)$/.exec(s.ev);
  if (!m) return st.seen.has(s.ev);
  const [, kind, h0, n] = m;
  const first = st.persona.choice, second = first === "photo" ? "gourmet" : "photo";
  const h = h0 === "choice" ? first : h0 === "second" ? second : h0;
  return (kind === "lv" ? lvOf(st, h) : st.plays[h]) >= Number(n);
}

const introNow = (st) => {
  const steps = v(st.k, "K-77");
  if (st.introAt >= steps.length) return null;
  const s = steps[st.introAt];
  return s.stage <= stageOf(st) ? s.ev : null;
};

/**
 * **物語で開くレシピ**（V-C03-7・物語の仕様 VS-13・VS-15・VS-19・VS-20。実装 `functions/src/game/v4/story.ts` の章の骨組み `STORY`）。
 * レシピ屋に並ばず（`buyRecipe`）、コインを動かさず、島民経験値も出さない。開いている回の1歩ごとと、開いた回の頭に見る。
 * - 第3話（`story: "c3"`）: 第2話（初めて旅に出る。`dispatch`）を終え、クッキングが開いていれば始まり、頭の3手順
 *   （台所へ歩く・シェフおじと話す・レシピを受け取る）ですぐ開く
 * - 第3話を終えるのは、料理を作る・食べる・旅から受け取る（`cook`・`eat`・`receiveTrip`）を全部したとき。
 *   間の画面だけの手順（図鑑を開く・作った料理を着せ替えに付ける）は、作ったあとならいつでも済むので待たない
 * - ほったらかしパン（`story: "bread"`）: 第3話を終えたあと、小麦を2つ持っていればこねて（持っているかを見るだけで
 *   減らさない）、発酵を待つ（8時間）。待ちが明けたあとの
 *   開いている回でふたを開け、もう一度待って（2時間）焼くと開く
 * 物語の会話・歩く・画面だけの手順の秒は数えない（導入クエストの手順の秒に含める仮定。手順は K-77 に重ねてある。VS-12）
 */
function storyTick(st) {
  const S = st.story;
  if (st.open.gourmet) giveChapterDish(st);
  chapterTick(st);
  if (S.c3 === undefined && st.open.cook && st.seen.has("dispatch")) S.c3 = openStory(st, "c3");
  if (S.c3 === undefined) return;
  if (S.c3done === undefined && ["cook", "eat", "receiveTrip"].every((e) => st.seen.has(e))) S.c3done = st.t;
  if (S.c3done === undefined || S.bread !== undefined) return;
  /* ほったらかしパンは、第3話のあとにレシピ屋で買って始まる（決定の記録 0092。値は K-33 の段1） */
  if (S.buy === undefined) {
    const price = v(st.k, "K-33").byTier[0];
    if (!st.open.cook || st.coins < price + ASSUME.coinReserve) return;
    st.coins -= price; add(st, "out", "recipe", price);
    S.buy = st.t;
    return;
  }
  if (S.knead === undefined) { if ((st.inv.food.flour ?? 0) >= 2) S.knead = st.t; return; }
  if (S.lid === undefined) { if (st.t >= S.knead + STORY_WAIT_SEC.ferment) S.lid = st.t; return; }
  if (st.t >= S.lid + STORY_WAIT_SEC.rest) S.bread = openStory(st, "bread");
}

/**
 * **第8話から先の話**（VS-27・K-82。実装 `functions/src/game/v4/story.ts` の `needMet`・`engine.ts` の `credit`）。前の話を終えて
 * 島民レベルが届いたら始まる（`story:c8.open`）。終えたことにするのは、始まったその回のうち（会話・歩く・1回の行動は、
 * 導入クエストの手順と同じく秒を数えない。VS-12）。終えたら島民経験値とコインを1度だけ付ける。
 * 第7話の終わりは、導入クエストの最後の手順（`petCare`）を終えた時刻
 * @param {object} st 遊ぶ人
 */
function chapterTick(st) {
  if (!st.open.pet || !st.seen.has("petCare") || st.introAt < v(st.k, "K-77").length) return;
  for (const [id, r] of Object.entries(v(st.k, "K-82"))) {
    if (st.story[id] !== undefined) continue;
    if (st.ilv < r.level) return;
    openStory(st, id);
    st.story[id] = st.t; st.story[`${id}xp`] = st.dailyXp;
    st.coins += r.coins; add(st, "in", "chapter", r.coins);
    gainIxp(st, r.xp);
  }
}

/** 章が渡す料理（`STREETS` の頭の通りの普通の1皿。実装のスフラキに当たる） */
const CHAPTER_DISH = STREETS[0].dishes.find((d) => d.rarity === "common");

/**
 * **美食家の章の始まりに、章が料理を1つ渡す**（決定の記録 0094。実装 `functions/src/game/v4/story.ts` の第5話〈美食家〉と
 * 第6話の `reward:dish:sufllaqe`）。美食家が開いたとき（選んだ人は第5話、名所写真家を選んだ人は第6話）に、コインを動かさずに
 * 持っている料理に足す。物語の手順の秒は数えない（VS-12）。前は、開いたその場で棚から1皿買う形で回避していた
 * @param {object} st 遊ぶ人
 */
function giveChapterDish(st) {
  if (st.owned.dishes.has(CHAPTER_DISH.id)) return;
  st.owned.dishes.add(CHAPTER_DISH.id);
  st.events.push({ t: st.t, ev: "story:dish" });
}

function openStory(st, chapter) {
  for (const r of RECIPES) if (r.story === chapter) st.recipes.add(r.id);
  st.events.push({ t: st.t, ev: `story:${chapter}` });
  return st.t;
}

/* ------------------------------------------------------------ 時間で進むもの */

function advanceEdits(st, now) {
  const E = st.edit;
  for (;;) {
    let i = -1, e = Infinity;
    for (let j = 0; j < E.slots.length; j++) if (E.slots[j] && E.slots[j].end <= now && E.slots[j].end < e) { e = E.slots[j].end; i = j; }
    if (i < 0) break;
    E.done = E.done ?? [];
    E.done.push(E.slots[i].item);
    E.slots[i] = null;
    if (E.queue.length) E.slots[i] = { item: E.queue.shift(), end: e + editSec(st.k, lvOf(st, "gourmet")) };
    if (!E.queue.length && E.slots.every((x) => !x)) E.lastDone = e;
  }
}

function enqueue(st) {
  const E = st.edit, cap = v(st.k, "K-42");
  let n = 0;
  while (st.inv.media.length && E.queue.length + E.slots.filter(Boolean).length < cap) {
    const item = st.inv.media.shift();
    const free = E.slots.indexOf(null);
    if (free >= 0) E.slots[free] = { item, end: st.t + editSec(st.k, lvOf(st, "gourmet")) };
    else E.queue.push(item);
    n++;
  }
  E.maxQueue = Math.max(E.maxQueue, E.queue.length + E.slots.filter(Boolean).length);
  return n;
}

/**
 * ショートの提案の付せんの特典（K-73。決定の記録 0111・0138）: 編集所に入っている素材の編集が、いまぜんぶ終わる。
 * `sticky` の型は、1日 K-73 の回数だけ、閉じる前（その日の素材を全部入れたあと。いちばん得な時機）に貼る。
 * 空なら貼らない（実装でも、空のときは特典が付かず、その日の1回は減らない）
 */
function useSticky(st) {
  if (!st.persona.sticky) return false;
  const d = gameDay(st.k, st.t);
  if (st.sticky.day !== d) st.sticky = { day: d, used: 0 };
  if (st.sticky.used >= v(st.k, "K-73").perDay || !editBusy(st)) return false;
  const E = st.edit;
  E.done = [...(E.done ?? []), ...E.slots.filter(Boolean).map((x) => x.item), ...E.queue];
  E.slots = E.slots.map(() => null);
  E.queue = [];
  E.lastDone = st.t;
  st.sticky.used++;
  return true;
}

function editBusy(st) { return st.edit.queue.length + st.edit.slots.filter(Boolean).length; }

/* ------------------------------------------------------------ 行動 */


/** r を n 皿作れるだけの手持ちがあるか（食材は入れ替えがきかない） */
function canMake(st, r, n = 1) {
  for (const [f, q] of PARTS.get(r.id).all) if ((st.inv.food[f] ?? 0) < q * n) return false;
  return true;
}

function canCook(st, notStarter) {
  if (!st.open.cook) return null;
  const skip = notStarter ? v(st.k, "K-66").recipe : null;
  let best = null;
  for (const id of st.recipes) {
    const r = recipeOf(id);
    if (r.id === skip) continue;
    // 手持ちを数えるのは、いまの1品より良いときだけ（答えは同じ。数えるほうが重い）
    if (best && !(r.tier > best.tier || (r.tier === best.tier && !st.dex.recipe.has(r.id)))) continue;
    if (canMake(st, r)) best = r;
  }
  return best;
}

/**
 * コンロの1回（cookBatch）。今いる場所から台所へ道の秒で歩き、空いているコンロ全部に、手持ちの食材で作れるいちばん良い
 * レシピを1品ずつ入れる
 */
function doCook(st, first) {
  const k = st.k, R = st.R;
  const n = stovesOf(k, st.stoveTier ?? st.persona.island.stoveTier);
  const dishes = [];
  let r = first;
  while (r && dishes.length < n) {
    for (const [f, q] of Object.entries(r.foods)) st.inv.food[f] -= q;
    dishes.push(r);
    r = canCook(st);
  }
  const lv = lvOf(st, "cook");
  const walk = st.persona.fixedWalk ? ASSUME.walkStove : walkSec(st.pos, KITCHEN);
  st.pos = KITCHEN;
  const { sec, stars } = cookBatch(k, lv, dishes, st.persona.skill ?? 0.6, R, walk);
  st.starts.cook += dishes.length;
  st.actSec.cook += sec;
  dishes.forEach((d, i) => {
    const star = stars[i];
    if (!star) { st.dex.fail.add(d.id); st.cookFails++; return; }
    st.inv.dish.push({ r: d, star });
    if (!st.dex.recipe.has(d.id)) gainXp(st, "cook", v(k, "K-55"));
    st.dex.recipe.set(d.id, Math.max(st.dex.recipe.get(d.id) ?? 0, star));
    gainXp(st, "cook", v(k, "K-32").base + v(k, "K-32").perStar * (star - 1));
    st.counts.cook++; logEv(st, "cook", d.id);
    st.plays.cook++;
    daily(st, "cook", d.id);
    if (d.id !== v(k, "K-66").recipe) intro(st, "cook2");
    intro(st, "cook");
  });
  return sec;
}

function eat(st) {
  // ペットがいれば、ご飯の2皿（満腹を保つ1日の皿数。BAL-37 ①）は食べずに残す
  if (st.inv.dish.length <= (st.pets.length ? 2 : 0)) return 0;
  st.inv.dish.sort((a, b) => a.star - b.star || dishBase(st.k, a.r) - dishBase(st.k, b.r));
  const d = st.inv.dish[0];
  const gain = eatRestore(st.k, d.r, d.star);
  const s = stamina(st), cap = staminaCap(st.k, st.ilv);
  if (s >= cap - 0.001) return 0;   // 上限のときは食べる操作を断る。上限を超えては戻らない（V-D03-6）
  st.inv.dish.shift();
  setStamina(st, Math.min(cap, s + gain));
  intro(st, "eat");
  return ASSUME.admin;
}

function freeIdx(arr, t) { for (let i = 0; i < arr.length; i++) if (arr[i] <= t) return i; return -1; }

/** 出ているポイント（いま採れるもの）。foods を渡せば、その食材のものだけ */
const outPts = (st, kind, foods) => st.pts[kind].filter((p) => p.ready <= st.t && (!foods || foods.has(p.food)));

/**
 * 基本採集の1回: 出ているポイント（kinds の。foods を渡せばその食材だけ）のうち、今いる場所から道の秒でいちばん近いものへ
 * 歩いて採る。揺する・掘るは、着いたときにスタミナ（K-12）が足りるものだけ。戻り（K-09）は着いて採った時刻から数え、
 * 採ったポイントは**同じ食材の場所の中で**、ほかのポイントの居ない所へ移る（実装 `gather.ts` の nextSpot。食材は変わらない）。
 * `persona.fixedWalk` の型は、歩く秒を ASSUME.walkPick に決め打ちにし、場所を動かない（実装の自己検査 SIM-1）
 */
function take(st, kinds, foods) {
  const k = st.k, fixed = st.persona.fixedWalk;
  const placeOf = (p) => SPOTS[p.kind][p.spot].place;
  const cost = v(k, "K-12").shake;
  let best = null, bw = Infinity;
  for (const kind of kinds) {
    for (const p of outPts(st, kind, foods)) {
      const w = fixed ? ASSUME.walkPick : walkSec(st.pos, placeOf(p));
      if (w >= bw) continue;
      if (kind === "shake") {
        const t0 = st.t; st.t += w; const ok = stamina(st) >= cost; st.t = t0;
        if (!ok) continue;
      }
      best = p; bw = w;
    }
  }
  if (!best) return 0;
  const p = best, kind = p.kind, at = st.t + bw;
  if (!fixed) st.pos = placeOf(p);
  if (kind === "shake") { const t0 = st.t; st.t = at; setStamina(st, stamina(st) - cost); st.t = t0; }
  p.ready = at + v(k, "K-09")[kind === "pick" ? "pickMin" : "shakeMin"] * 60;
  const others = new Set(st.pts[kind].filter((q) => q !== p).map((q) => q.spot));
  const free = p.spots.filter((x) => !others.has(x));
  p.spot = free[Math.floor(st.R() * free.length)];
  const n = v(k, "K-10")[kind === "pick" ? "perPick" : "perShake"];
  addFood(st, p.food, n);
  st.counts.gather++; logEv(st, "gather", p.food);
  daily(st, kind, p.food);
  st.gatherValue += v(k, "K-57").buyback.basic * n;
  const sec = bw + ASSUME.actPick;
  st.actSec.gather += sec;
  st.gathered = true;
  intro(st, kind);
  return sec;
}

const doPick = (st) => take(st, ["pick"]);
const doShake = (st) => take(st, ["shake"]);

/**
 * 料理のために採る食材: 作れるレシピ（地域の素材が要るものは、その手持ちがあるものだけ。onlyGather なら採集だけで作れる
 * ものだけ）のうち、batch 皿に足りない食材がいちばん少ないレシピを狙い、その足りない食材を返す。足りない食材の
 * ポイントが1つも出ていないレシピは大きく数える。同じなら新しく覚えたレシピ（実装 `now.ts` の gatherDish と同じ読み。
 * 案内はコンロの台数ぶん。案内の無いふだんの遊びは1皿ぶん: 皿を切らさないことを先にする）
 */
function shortFoods(st, onlyGather, batch) {
  const k = st.k;
  const staOk = stamina(st) >= v(k, "K-12").shake;
  const out = new Set();
  for (const kind of staOk ? ["pick", "shake"] : ["pick"]) for (const p of st.pts[kind]) if (p.ready <= st.t) out.add(p.food);
  let best = null, bn = Infinity;
  const have = st.inv.food;
  for (const id of [...st.recipes].reverse()) {
    const { r, near } = PARTS.get(id);
    if (onlyGather ? r.reg > 0 : !regOk(st, r)) continue;
    let n = 0;
    for (const [f, q] of near) {
      const lack = Math.max(0, q * batch - (have[f] ?? 0));
      n += lack + (lack && !out.has(f) ? 1000 : 0);
      if (n >= bn) break;   // もう、いまのいちばんより多い（足りない数は減らない）
    }
    if (n < bn) { bn = n; best = r; }
  }
  if (!best) return new Set();
  return new Set(PARTS.get(best.id).near.filter(([f, q]) => q * batch > (st.inv.food[f] ?? 0)).map(([f]) => f));
}

/**
 * **導入クエストの料理の課題（"n:cook:<回数>"）のあいだの案内**（実装 `site/components/game/v4/story/now.ts` の
 * dishShort・gatherDish・gatherLead と同じ読み）。案内に従って遊ぶ人の形:
 * - 採集だけで作れるレシピのどれかが、コンロの台数ぶん作れれば、台所へ作りに行く
 * - 作れなければ、足りない食材（shortFoods）のポイントのうち、いちばん近いものを採る
 * - 足りない食材のポイントが1つも出ていなくて、1皿でも作れれば作りに行く。作れなければ、出ているいちばん近いポイントを採る
 *   （代わりの採集）
 * 旅に出る・受け取るへは案内しない（`aim.ts` の storyAsks が求めない。乗り場はふさがないが、案内に従う人は寄らない）ので、
 * この課題のあいだは旅を回さない
 */
function guidedCook(st) {
  const k = st.k, batch = stovesOf(k, st.stoveTier ?? st.persona.island.stoveTier);
  for (const id of st.recipes) {
    const r = recipeOf(id);
    if (r.reg === 0 && canMake(st, r, batch)) return doCook(st, canCook(st));
  }
  const short = shortFoods(st, true, batch);
  const staOk = stamina(st) >= v(k, "K-12").shake;
  const anyOut = [...short].some((f) => outPts(st, kindOf(f), new Set([f])).length && (kindOf(f) === "pick" || staOk));
  const r = canCook(st);
  if (!anyOut && r) return doCook(st, r);
  const s = take(st, ["pick", "shake"], short) || take(st, ["pick", "shake"]);
  if (s) return s;
  // 揺する・掘るのポイントが出ていて、スタミナだけが足りないときは、作った料理を食べてから揺する（食べても作った回数は減らない）
  if (outPts(st, "shake").length && stamina(st) < v(k, "K-12").shake) return eat(st);
  return 0;
}

/** その人を、その店が待つ秒（珍しい店だけ。K-37。`gourmet.ts` の `staySec4`） */
const staySec = (k, d, lv) => { const g = v(k, "K-37"); return d.rarity === "rare" ? Math.min(g.stayMaxSec, Math.max(0, g.stayPerLevelSec * (lv - g.unlockLv.rare))) : 0; };
const DISH = new Map(STREETS.flatMap((x) => x.dishes).map((d) => [d.id, d]));
/** 美食家の章の食事の手順の人にだけ開く、はじめの1軒（V-C04-14） */
function firstShop(st) {
  const now = introNow(st), mine = st.persona.choice === "gourmet" ? "media1" : "media2";
  if (st.dex.dine.size || now !== mine) return null;
  const x = STREETS[0];
  return { id: "first", street: x.id, dish: x.dishes[0].id, open: 0, close: Infinity };
}
/** その人に、いま開いている店（歩いて着くまでに、戸を押さえている分も過ぎる店は数えない） */
function openShops(st) {
  const k = st.k, lv = lvOf(st, "gourmet"), hold = v(k, "K-15").holdSec, t = st.t;
  const list = eatsIn(k, st.seed, t - v(k, "K-37").stayMaxSec, t + 1).filter((e) => e.id !== st.early?.id)
    .map((e) => ({ ...e, close: e.close + staySec(k, DISH.get(e.dish), lv) }));
  if (st.early) list.push(st.early);
  const f = firstShop(st); if (f) list.push(f);
  return list.filter((e) => e.open <= t && t < e.close && t + ASSUME.walkStreet < e.close + hold && !st.ate.has(e.id));
}
/** そのうち、レシピを持っていて入れる店（`want` は依頼の通り） */
const shopsFor = (st, want) => openShops(st).filter((e) => st.owned.dishes.has(e.dish) && (!want || want === "any" || e.street === want));
/** 入れない店を、料理ごとに1度だけのぞく（V-C04-13。スタミナを使わず、見かけたと控えるだけ） */
function doPeek(st) {
  if (!st.open.gourmet) return 0;
  const e = openShops(st).find((x) => !st.owned.dishes.has(x.dish) && !st.met.has(x.dish));
  if (!e) return 0;
  st.met.add(e.dish);
  st.actSec.gourmet += ASSUME.walkStreet + ASSUME.peek;
  return ASSUME.walkStreet + ASSUME.peek;
}
/**
 * なに食べよで早く来る1軒（V-D04-4。`gourmet.ts` の `callEat4` と同じ式）。開いている店か、もう火の入った店が在れば来ない。
 * @param {object} e K-15
 * @param {{open: number, close: number}[]} row その通りの、これから閉まる店（開く順。食べた店は除く）
 * @param {number} t いま（秒）
 */
export function earlyShop(e, row, t) {
  const n = row[0];
  if (!n || n.open - e.litSec <= t) return null;
  const open = t + e.litSec, close = open + (n.close - n.open);
  return { ...n, open, close: close + e.gapSec >= n.open ? n.close : close };
}
/** なに食べよ: 静かな通りの次の1軒に、すぐ火を入れてもらう（どの店が来るかは時刻表のまま） */
function callShop(st) {
  const k = st.k, e = v(k, "K-15"), t = st.t;
  if (st.early && st.early.close <= t) st.early = null;
  if (!st.open.gourmet || st.buff.nani < 1 || st.early) return 0;
  const row = eatsIn(k, st.seed, t - v(k, "K-37").stayMaxSec, t + 5400).filter((x) => !st.ate.has(x.id));
  const own = (x) => x.dishes.filter((d) => st.owned.dishes.has(d.id)).length / x.dishes.length;
  for (const x of STREETS.slice().sort((a, b) => own(b) - own(a))) {
    const early = own(x) ? earlyShop(e, row.filter((y) => y.street === x.id).sort((a, b) => a.open - b.open), t) : null;
    if (!early) continue;
    st.early = early;
    return ASSUME.admin;
  }
  return 0;
}
function doDine(st, want) {
  const k = st.k, R = st.R;
  if (!st.open.gourmet) return 0;
  const cost = v(k, "K-12").dine;
  if (stamina(st) < cost) return 0;
  const open = shopsFor(st, want);
  if (!open.length) return 0;
  const e = open[Math.floor(R() * open.length)], lv = lvOf(st, "gourmet"), d = DISH.get(e.dish);
  /* その出現では1度だけ（V-C04-2）。同じ番号は2度と現れないので、古い控えは捨てる */
  for (const [id, until] of st.ate) if (until < st.t) st.ate.delete(id);
  if (e.id !== "first") st.ate.set(e.id, st.t + 7200);
  if (e === st.early) { st.buff.nani--; st.early = null; }
  setStamina(st, stamina(st) - cost);
  st.starts.dine++;
  const star = quizStar(k, lv, st.persona.quiz ?? 0.7, R);
  st.inv.media.push({ kind: "video", id: d.id, star, rarity: d.rarity });
  st.rarity[d.rarity]++;
  if (!st.dex.dine.has(d.id)) gainXp(st, "gourmet", v(k, "K-55"));
  st.dex.dine.set(d.id, Math.max(st.dex.dine.get(d.id) ?? 0, star));
  gainXp(st, "gourmet", v(k, "K-38").base + v(k, "K-38").perStar * (star - 1));
  st.counts.dine++; logEv(st, "dine", d.id);
  st.plays.gourmet++;
  daily(st, "dine", e.street);
  const sec = dineSec(k);
  st.actSec.gourmet += sec;
  intro(st, st.persona.choice === "gourmet" ? "media1" : "media2");
  return sec;
}

/**
 * 霧の中の影から1つ選ぶ（V-C06-2。依頼の名所 `wish` があれば、影の1つが必ずそれで、それを撮る。V-G02-9。影はいつも K-16 の数だけ漂い、撮った1つだけが入れ替わる）。
 * 人は、いちばん光る影から選ぶ（珍しい影はいつも光り、やや珍しい影は半分だけ弱く光る。`photo.ts` の `shadeView`）
 */
export function pickShade(st, pool, size, R, wish = null) {
  const list = (st.shades ??= []);
  for (let i = 0; i < size; i++) {
    const at = list[i] && pool.find((x) => x.m.id === list[i].m.id);
    if (at) continue;
    const { m } = pick(pool, R);
    list[i] = { m, kira: m.rarity === "rare" ? 2 : m.rarity === "uncommon" && R() < 0.5 ? 1 : 0 };
  }
  const asked = pool.find((x) => x.m.id === wish)?.m;
  if (asked) {
    const at = list.findIndex((x) => x.m.id === asked.id);
    list[at < 0 ? 0 : at] = null;
    return { m: asked };
  }
  let b = 0;
  if (st.persona?.shade !== "same") for (let i = 1; i < size; i++) if (list[i].kira > list[b].kira) b = i;
  const { m } = list[b];
  list[b] = null;
  return { m };
}

function doPhoto(st, want) {
  const k = st.k, R = st.R;
  if (!st.open.photo) return 0;
  const cost = v(k, "K-12").photo;
  if (stamina(st) < cost) return 0;
  const i = freeIdx(st.opps, st.t);
  if (i < 0) return 0;
  const lv = lvOf(st, "photo");
  const pool = landmarkPool(k, marksOf(st), lv);
  if (!pool.length) return 0;
  if (st.buff.audio > 0) st.buff.audio--; else st.opps[i] = st.t + v(k, "K-16").recoverMin * 60;
  setStamina(st, stamina(st) - cost);
  st.starts.photo++;
  /* 依頼の名所があれば、それを選ぶ（依頼を運にしない） */
  const wish = want ?? (st.daily?.tasks ?? []).find((x) => x.kind === "photo" && !x.done && x.target)?.target;
  const { m } = pickShade(st, pool, v(k, "K-16").count, R, wish);
  const star = photoStar(k, lv, st.persona.skill ?? 0.6, R);
  const sec = photoSec();
  st.actSec.photo += sec;
  if (!star) return sec;
  st.inv.media.push({ kind: "photo", id: m.id, star, rarity: m.rarity });
  st.rarity[m.rarity]++;
  if (!st.dex.landmark.has(m.id)) gainXp(st, "photo", v(k, "K-55"));
  st.dex.landmark.set(m.id, Math.max(st.dex.landmark.get(m.id) ?? 0, star));
  gainXp(st, "photo", v(k, "K-41").base + v(k, "K-41").perStar * (star - 1));
  st.counts.photo++; logEv(st, "photo", m.id);
  st.plays.photo++;
  daily(st, "photo", m.id);
  intro(st, st.persona.choice === "photo" ? "media1" : "media2");
  return sec;
}

function petCare(st, want) {
  const k = st.k;
  if (!st.open.pet || !st.pets.length) return 0;
  const iv = v(k, "K-18"), en = v(k, "K-17"), g = v(k, "K-49"), F = v(k, "K-72");
  for (const p of st.pets) {
    const energy = Math.min(en.max, p.energy + (st.t - p.eT) / en.secPerPoint);
    const full = fullness(k, p, st.t);
    for (const c of PET_CARES) {
      if (want && want !== `${st.pets.indexOf(p)}:${c}`) continue;
      // ご飯は間隔ではなく満腹で区切る（満腹に1皿ぶんの空きがあるときだけ。K-72・ハートピアの形）
      if (c === "feed") { if (!st.inv.dish.length || full > F.max - F.perDish) continue; }
      else if (p.care[c] > st.t) continue;
      if ((c === "play" && energy < en.play) || (c === "trick" && energy < en.trick)) continue;
      if (c === "feed") { st.inv.dish.sort((a, b) => a.star - b.star); st.inv.dish.shift(); p.full = Math.min(F.max, full + F.perDish); p.fT = st.t; }
      p.energy = energy - (c === "play" ? en.play : c === "trick" ? en.trick : 0); p.eT = st.t;
      p.care[c] = st.t + iv[c] * 60;
      p.intimacy += g.intimacy[c];
      // 満腹が機嫌の線（moodLine）より下だと、育ちが遅くなる（それ以外の不利益は無い。V-C08-5 の例外）
      const mult = (c === "feed" ? p.full : full) < F.moodLine ? F.growthMult : 1;
      st.petXp += g.xp[c]; st.petXpLost += g.xp[c] * (1 - mult);
      gainXp(st, "pet", g.xp[c] * mult);
      daily(st, "pet", `${st.pets.indexOf(p)}:${c}`);
      // 芸は1匹6つまで。覚えきった子は練習を数えない（実装の practice と同じ）
      if ((c === "trick" || c === "play") && p.tricks < PET_TRICKS.length) {
        p.trickPractice++;
        const need = Math.max(v(k, "K-50").min, v(k, "K-50").base - v(k, "K-50").perLevel * (lvOf(st, "pet") - 1));
        // 芸は図鑑に載っても K-55 の上乗せを足さない（移行の文書 表2-15・表2-17。足すと K-18 の仮の範囲の端で BAL-25 ④ が落ちる）
        if (p.trickPractice >= need) { p.tricks++; p.trickPractice = 0; }
      }
      st.actSec.pet += ASSUME.petCare;
      st.plays.pet++;
      intro(st, "petCare");
      return ASSUME.petCare;
    }
  }
  return 0;
}

/* ------------------------------------------------------------ 旅 */

function tripLens(st) {
  const vh = v(st.k, "K-25").vehicles, lv = lvOf(st, "travel");
  return ["walk", "bus", "mini", "flix"].filter((L) => lv >= vh[L]);
}

function openCities(st) {
  const c = v(st.k, "K-25").cities, lv = lvOf(st, "travel");
  return CITIES.map((_, i) => i).filter((i) => lv >= c[i] && st.owned.cities.has(i));
}

function chooseLen(st, gapSec) {
  const D = v(st.k, "K-21");
  const ok = tripLens(st).filter((L) => D[L] * 60 <= gapSec);
  if (!ok.length) return "walk";
  // 次に開くまでの間に、いちばん多く持ち帰れる長さ（長さ1つで1回だけ回す近似）
  const it = v(st.k, "K-22").items;
  return ok.reduce((a, b) => (it[b] > it[a] ? b : a));
}

function chooseCity(st) {
  const cs = openCities(st);
  // 行ったことのない都市 → 珍品の残る都市 → 順に回す
  const fresh = cs.find((c) => !st.tripCities.has(c));
  if (fresh !== undefined) return fresh;
  const order = cs.map((_, i) => cs[(cs.indexOf(st.lastCity) + 1 + i) % cs.length]);
  return order.find((c) => CITIES[c].rares.some((r) => !st.rares.has(r))) ?? order[0];
}

/** その都市で次に見つかる珍品（実装 `functions/src/game/v4/travel.ts` の `raresLeft`）: 図鑑に無い品が先、そろったら手元に無い品 */
const rareNext = (st, city) => {
  const left = CITIES[city].rares.filter((r) => !st.rareHeld.has(r));
  return left.find((r) => !st.rares.has(r)) ?? left[0];
};

function dispatch(st, len, wantCity) {
  const k = st.k, R = st.R;
  const i = st.trips.indexOf(null);
  if (i < 0) return 0;
  const ask = (st.daily?.tasks ?? []).find((x) => x.kind === "trip" && !x.done && !x.skip && x.target);
  const ai = ask ? CITIES.findIndex((c) => c.id === ask.target) : -1;
  const city = wantCity ?? (ai >= 0 && !st.trips.some((tr) => tr && tr.city === ai) ? ai : chooseCity(st));
  // 量は乗り物の段で決まり（都市によらない。V-C02-1）、旅歩きのレベルの上乗せ（V-C02-7）は出発のときのレベルで足す
  const n = Math.round(v(k, "K-22").items[len] * (1 + v(k, "K-22").citySizeStep * city)) + levelBonus(k, lvOf(st, "travel"));
  const coins = Math.round(v(k, "K-22").coins[len] * (1 + v(k, "K-22").citySizeStep * city));
  const items = [];
  const dk = st.decks[city];
  for (let j = 0; j < n; j++) {
    if (dk.i >= dk.cards.length) { dk.cards = deckFor(k, city, R); dk.i = 0; }
    items.push(dk.cards[dk.i++]);
  }
  let rp = v(k, "K-24")[len];
  const allRares = rareNext(st, city) === undefined;
  if (st.persona.buffs && st.open.travel && !allRares && len === "flix" && st.coins >= v(k, "K-19").spelieve + ASSUME.coinReserve) {
    st.coins -= v(k, "K-19").spelieve; add(st, "out", "buff", v(k, "K-19").spelieve);
    rp *= v(k, "K-20").spelieveRareMult;
  }
  const rare = R() < rp;
  st.trips[i] = { end: st.t + v(k, "K-21")[len] * 60, city, len, items, coins, rare };
  st.tripLens[len]++;
  const firstCity = !st.tripCities.has(city);
  st.tripCities.add(city); st.lastCity = city;
  const again = st.plays.travel > 0;
  st.plays.travel++;
  intro(st, "dispatch");
  if (st.tripCities.size >= 2 && firstCity) intro(st, "trip2city");
  // 「もう一度旅に出る」は名前のとおり2本目から数える（実装 `functions/src/game/v4/travel.ts` の `dispatchTrip` と同じ。
  // 移行の文書の表2-9）
  if (again) intro(st, "dispatch2");
  return ASSUME.dispatch;
}

function receiveTrips(st) {
  const k = st.k;
  let n = 0;
  for (let i = 0; i < st.trips.length; i++) {
    const tr = st.trips[i];
    if (!tr || tr.end > st.t) continue;
    st.trips[i] = null; n++;
    for (const c of tr.items) {
      addFood(st, c, 1);
      st.travelValue += isReg(c) ? v(k, "K-57").buyback.regional : v(k, "K-57").buyback.basic;
    }
    st.coins += tr.coins; add(st, "in", "trip", tr.coins); st.hobbyCoins.travel += tr.coins; st.travelValue += tr.coins;
    if (tr.rare) {
      const r = rareNext(st, tr.city);
      if (r !== undefined) { st.rares.add(r); st.rareHeld.add(r); }
    }
    if (!st.dex.city.has(tr.city)) { st.dex.city.add(tr.city); gainXp(st, "travel", v(k, "K-55")); }
    gainXp(st, "travel", v(k, "K-26")[tr.len]);
    st.counts.trip++; logEv(st, "trip", CITIES[tr.city].id); daily(st, "trip", CITIES[tr.city].id);
    intro(st, "receiveTrip");
  }
  return n ? ASSUME.admin : 0;
}

function receiveEdits(st) {
  const k = st.k, E = st.edit;
  if (!E.done || !E.done.length) return 0;
  for (const it of E.done) {
    const c = editReward(k, it.kind, it.star, it.rarity);
    st.coins += c; add(st, "in", "edit", c);
    st.hobbyCoins[it.kind === "video" ? "gourmet" : "photo"] += c;
    st.counts.edit++; logEv(st, "edit", it.id);
    daily(st, "edit", it.id);
  }
  E.done = [];
  intro(st, "receiveEdit");
  return ASSUME.admin;
}

/* ------------------------------------------------------------ 売店 */

function shopDay(st) {
  const d = gameDay(st.k, st.t);
  if (st.sold.day !== d) st.sold = { day: d, buyback: 0, sale: 0 };
  return st.sold;
}

function sellTo(st, coins, key, hobby) {
  const s = shopDay(st);
  s.buyback += coins; st.coins += coins; add(st, "in", key, coins);
  if (hobby) st.hobbyCoins[hobby] += coins;
  return true;
}

function sellSurplus(st, force) {
  const k = st.k, bb = v(k, "K-57").buyback, keep = ASSUME.keep;
  let sold = 0;
  st.inv.dish.sort((a, b) => dishValue(k, b.r, b.star) - dishValue(k, a.r, a.star));
  while (st.inv.dish.length > (force ? 0 : ASSUME.keepDishes)) {
    const d = st.inv.dish[0];
    if (!sellTo(st, dishValue(k, d.r, d.star), "shopDish", "cook")) break;
    st.inv.dish.shift(); sold++;
  }
  // 珍品は、見つけるたびに全部売る（いちばん稼ぐ見立て。飾って残す人はこれより少ない）
  for (const r of [...st.rareHeld]) if (sellTo(st, bb.rare, "shopRare", "travel")) { st.rareHeld.delete(r); sold++; }
  // 食材は、いちばん多く持っているものから売る
  for (const kind of ["pick", "shake"]) {
    while (nOf(st, kind) > keep[kind] && sellTo(st, bb.basic, "shopIngredient", "gatherSale")) { st.inv.food[mostOf(st, kind)]--; sold++; }
  }
  for (const c of REG_FOODS) while ((st.inv.food[c] ?? 0) > keep.reg && sellTo(st, bb.regional, "shopIngredient", "travel")) { st.inv.food[c]--; sold++; }
  return sold;
}

/** いちばん多く持っている食材（kind の） */
function mostOf(st, kind) {
  const row = kind === "pick" ? PICK_FOODS : SHAKE_FOODS;
  return row.reduce((a, f) => ((st.inv.food[f] ?? 0) > (st.inv.food[a] ?? 0) ? f : a), row[0]);
}

function sellOneMedia(st) {
  const m = st.inv.media[0];
  if (!m) return 0;
  if (!sellTo(st, directSale(st.k, m.kind, m.star, m.rarity), "shopMedia", m.kind === "video" ? "gourmet" : "photo")) return 0;
  st.inv.media.shift();
  intro(st, "sellMedia");
  return ASSUME.admin;
}

/**
 * レシピ屋でレシピを買う。低い段から。同じ段なら、地域の素材の要らないものから（手元の食材ですぐ作れる）。物語で開く
 * レシピは並ばない（V-C03-7）。any でなければ、地域の素材の都市へまだ旅に出せないレシピは買わない（買っても作れない。
 * 導入クエストの「レシピを買う」の手順だけは、案内のとおり作れなくても買う）
 */
function buyRecipe(st, any) {
  const k = st.k, lv = lvOf(st, "cook");
  if (!st.open.cook) return 0;
  const reach = new Set(openCities(st));
  const cand = RECIPES.filter((r) => !st.recipes.has(r.id) && !r.story && r.tier <= lv && (any || r.reg === 0 || regFoods(r).every((f) => CITIES.some((c, i) => reach.has(i) && c.regional.includes(f)))))
    .sort((a, b) => a.tier - b.tier || a.reg - b.reg);
  for (const r of cand) {
    const price = v(k, "K-33").byTier[r.tier - 1];
    if (st.coins < price + ASSUME.coinReserve) return 0;
    st.coins -= price; add(st, "out", "recipe", price);
    st.recipes.add(r.id);
    intro(st, "buyRecipe");
    return ASSUME.admin;
  }
  return 0;
}

/**
 * 旅歩きの棚から行き先を買う（決定の記録 0092・V-C02-2。安い順。物語の手順の秒は数えない）。
 * @param {object} st 遊ぶ人
 * @return {number} 使った秒
 */
function buyTrip(st) {
  const k = st.k, lv = lvOf(st, "travel"), c = v(k, "K-25").cities;
  if (!st.open.travel) return 0;
  const i = CITIES.map((_, j) => j).find((j) => !st.owned.cities.has(j) && lv >= c[j]);
  if (i === undefined) return 0;
  const price = v(k, "K-33").trip[i];
  if (st.coins < price + ASSUME.coinReserve) return 0;
  st.coins -= price; add(st, "out", "trip", price);
  st.owned.cities.add(i);
  return ASSUME.admin;
}

/**
 * 美食家の棚から料理を買う（決定の記録 0092・V-C04-7。出会える習熟度の低い順・安い順）。
 * @param {object} st 遊ぶ人
 * @return {number} 使った秒
 */
function buyDish(st) {
  const k = st.k, lv = lvOf(st, "gourmet"), G = v(k, "K-37");
  if (!st.open.gourmet) return 0;
  const all = STREETS.flatMap((s) => s.dishes).filter((d) => lv >= G.unlockLv[d.rarity] && !st.owned.dishes.has(d.id));
  const d = all.sort((a, b) => G.unlockLv[a.rarity] - G.unlockLv[b.rarity])[0];
  if (!d) return 0;
  const price = v(k, "K-33").dish[d.rarity];
  if (st.coins < price + ASSUME.coinReserve) return 0;
  st.coins -= price; add(st, "out", "dish", price);
  st.owned.dishes.add(d.id);
  return ASSUME.admin;
}

function adoptPet(st) {
  const k = st.k;
  if (!st.open.pet) return 0;
  const lvs = v(k, "K-48").atLevel, lv = lvOf(st, "pet");
  const capN = lvs.filter((x) => lv >= x).length;
  if (st.pets.length >= capN) return 0;
  const price = v(k, "K-47").byOrder[Math.min(st.pets.length, v(k, "K-47").byOrder.length - 1)];
  if (st.coins < price) return 0;
  st.coins -= price; add(st, "out", "pet", price);
  st.pets.push(newPet(k, st.t));
  gainXp(st, "pet", v(k, "K-55")); // 迎えた子が図鑑に初めて載る（K-55 の上乗せ。V-E03-6）
  st.events.push({ t: st.t, ev: "adopt" });
  intro(st, "adoptPet");
  return ASSUME.admin;
}

function buyBuffs(st) {
  if (!st.persona.buffs) return;
  const k = st.k, p = v(k, "K-19"), u = v(k, "K-20");
  if (st.open.photo && st.buff.audio === 0 && st.coins >= p.audioGuide + ASSUME.coinReserve) {
    st.coins -= p.audioGuide; add(st, "out", "buff", p.audioGuide); st.buff.audio = u.audioGuideUses;
  }
  if (st.open.gourmet && st.buff.nani === 0 && st.coins >= p.nanitabeyo + ASSUME.coinReserve) {
    st.coins -= p.nanitabeyo; add(st, "out", "buff", p.nanitabeyo); st.buff.nani = u.nanitabeyoUses;
  }
}

/* ------------------------------------------------------------ 選ぶ */

function choose(st, t1, nextGap) {
  const k = st.k, pol = st.persona.policy;
  storyTick(st);
  // 0. 導入クエストのいまの手順を先にする（手順を見て遊ぶ人）
  const now = introNow(st);
  if (now === "sellShop" && st.open.cook) {
    if (st.inv.dish.length && sellTo(st, dishValue(k, st.inv.dish[0].r, st.inv.dish[0].star), "shopDish", "cook")) { st.inv.dish.shift(); intro(st, "sellShop"); return ASSUME.admin; }
    if (nOf(st, "pick") && sellTo(st, v(k, "K-57").buyback.basic, "shopIngredient", "gatherSale")) { st.inv.food[mostOf(st, "pick")]--; intro(st, "sellShop"); return ASSUME.admin; }
  }
  if (now === "buyRecipe") { const s = buyRecipe(st, true); if (s) return s; }
  if (now === "adoptPet") { const s = adoptPet(st); if (s) return s; }
  if (now === "sellMedia") { const s = sellOneMedia(st); if (s) return s; }
  if (now === "shake") { const s = doShake(st); if (s) return s; }
  if (now === "eat" && st.inv.dish.length) {
    const s = eat(st); if (s) return s;
    // 満タンで食べられないときは、揺するでスタミナを使ってから食べる
    const s2 = doShake(st); if (s2) return s2;
  }
  if (now === "pick") { const s = doPick(st); if (s) return s; }
  if (now === "media1" || now === "media2") {
    const h = (now === "media1") === (st.persona.choice === "photo") ? doPhoto : doDine;
    const s = h(st); if (s) return s;
  }
  if (now === "cook2") {
    const r = canCook(st, true); if (r) return doCook(st, r);
  }
  // 料理の課題のあいだは、案内（台所と採集ポイントだけを指す）に従う。案内に何も出ないとき（出ているポイントが無く、
  // 作れる皿も無い）だけ、開いているほかの趣味（旅に出る・受け取る。デイリーで先に開いた趣味）をする
  const cookStep = now && /^n:cook:/.test(now) && st.open.cook;
  if (cookStep) { const s = guidedCook(st); if (s) return s; }
  // 1. 受け取る
  let s = receiveTrips(st); if (s) return s;
  s = receiveEdits(st); if (s) return s;
  // 2. 旅を出す
  if (st.open.travel && st.trips.includes(null)) {
    const left = t1 - st.t;
    // この回のうちに戻る徒歩の旅を回す。戻らないなら、次に開くまでに戻るいちばん長い旅
    const len = left >= v(k, "K-21").walk * 60 + 60 && pol !== "logout" ? "walk" : chooseLen(st, nextGap - st.t);
    s = dispatch(st, len); if (s) return s;
  }
  // 3. 編集所に入れる
  if (st.inv.media.length && (st.open.gourmet || st.open.photo)) {
    const n = enqueue(st);
    if (n) { intro(st, "enqueue"); return ASSUME.admin; }
  }
  if (pol === "logout") return 0;
  if (st.persona.daily) { s = aimDaily(st); if (s) return s; }
  // 4. ペットの世話・食べる・趣味
  if (pol !== "gatherMax") { s = petCare(st); if (s) return s; }
  const minCost = Math.min(v(k, "K-12").dine, v(k, "K-12").photo);
  if (pol !== "gatherMax" && (st.open.gourmet || st.open.photo) && stamina(st) < minCost) { s = eat(st); if (s) return s; }
  if (pol === "gatherMax") {
    s = doPick(st); if (s) return s;
    s = doShake(st); if (s) return s;
    return 0;
  }
  // 皿を切らさない（スタミナが尽きてから作り始めると、拾う採集の戻りを待つことになる）
  if (st.inv.dish.length < 2) { const r0 = canCook(st); if (r0) return doCook(st, r0); }
  // 料理に足りない拾う食材を切らさない（出ているポイントを、戻りしだい拾う。まとめて拾うと、まとめて待つことになる）
  const sh = shortFoods(st, false, 1);
  if (sh.size) { s = take(st, ["pick"], sh); if (s) return s; }
  // 時間短縮（広告）: 出ている旅が、この回のうちに戻らないときに1回使う（K-65）
  if (st.persona.ads && st.trips.some((tr) => tr && tr.end > st.t)) { const s2 = watchAd(st); if (s2) return s2; }
  const call = callShop(st); if (call) return call;
  const media = pol === "gourmetMax" ? [doDine] : pol === "photoMax" ? [doPhoto, doDine]
    : (st.starts.photo <= st.starts.dine ? [doPhoto, doDine] : [doDine, doPhoto]);
  for (const f of media) { s = f(st); if (s) return s; }
  s = doPeek(st); if (s) return s;
  if (pol === "gourmetMax") {
    // 外食だけを遊ぶ人: スタミナを料理で戻すために、拾う・作る・食べるだけはする
    if (stamina(st) < v(k, "K-12").dine) { s = eat(st); if (s) return s; }
  }
  const r = canCook(st);
  if (r) return doCook(st, r);
  // 揺する・掘る → 拾う。料理に足りない食材（上の sh。ここまでに何かしていれば、もう戻っているので変わらない）の
  // ポイントを先に、無ければいちばん近いもの（売る分）
  s = take(st, ["shake"], sh) || doShake(st); if (s) return s;
  s = take(st, ["pick"], sh) || doPick(st); if (s) return s;
  // 揺する・掘るの場所が空いていて、スタミナだけが足りないときは、料理を食べてから揺する
  if (outPts(st, "shake").length && stamina(st) < v(k, "K-12").shake) { s = eat(st); if (s) return s; }
  return doRest(st);
}

/**
 * 島の休む場所（K-75）で休む: 撮影の機会か入れる店が在って、スタミナだけが足りないとき、次の1回ぶんまで休む。
 * 何もできない時間には数えず、休んだ秒として数える（BAL-38 が「することが無い」の側で見る）
 */
function doRest(st) {
  const k = st.k;
  if (!(st.open.gourmet || st.open.photo)) return 0;
  const seat = st.open.gourmet && shopsFor(st).length > 0, opp = st.open.photo && marksN(st) > 0 && freeIdx(st.opps, st.t) >= 0;
  if (!seat && !opp) return 0;
  const need = seat && opp ? Math.min(v(k, "K-12").dine, v(k, "K-12").photo) : seat ? v(k, "K-12").dine : v(k, "K-12").photo;
  const s = stamina(st);
  if (s >= need) return 0;
  const rate = 1 / v(k, "K-75").secPerPoint + 1 / v(k, "K-13").secPerPoint;
  const sec = ASSUME.walkRest + (need - s) / rate;
  // 休み終えたときにちょうど need になるように置く（時間の戻りは stamina() が足す）
  setStamina(st, need - sec / v(k, "K-13").secPerPoint);
  st.actSec.rest += sec;
  return sec;
}

function idleWhy(st) {
  const k = st.k;
  const sta = stamina(st) < Math.min(v(k, "K-12").dine, v(k, "K-12").photo) ? "sta0" : "sta+";
  const seat = st.open.gourmet && shopsFor(st).length ? "shop" : "noshop";
  const opp = freeIdx(st.opps, st.t) >= 0 ? "opp" : "noopp";
  const ing = `p${Math.min(nOf(st, "pick"), 9)}s${Math.min(nOf(st, "shake"), 9)}`;
  return `${sta} ${seat} ${opp} dish${Math.min(st.inv.dish.length, 5)} ${ing} ${introNow(st) ?? "-"}`;
}

/* ------------------------------------------------------------ 回す */

function useAds(st) {
  if (!st.persona.ads) return;
  const k = st.k, a = v(k, "K-65");
  const d = gameDay(k, st.t);
  if (st.ads.day !== d) st.ads = { day: d, used: 0 };
  while (st.ads.used < a.adPerDay) {
    const tr = st.trips.filter(Boolean).sort((x, y) => y.end - x.end)[0];
    if (!tr || tr.end <= st.t) break;
    tr.end = Math.max(st.t, tr.end - a.adMin * 60);
    st.ads.used++;
  }
}

function watchAd(st) {
  const k = st.k, a = v(k, "K-65");
  const d = gameDay(k, st.t);
  if (st.ads.day !== d) st.ads = { day: d, used: 0 };
  if (st.ads.used >= a.adPerDay) return 0;
  const tr = st.trips.filter((x) => x && x.end > st.t).sort((x, y) => x.end - y.end)[0];
  if (!tr) return 0;
  tr.end = Math.max(st.t, tr.end - a.adMin * 60);
  st.ads.used++;
  return 30;   // 広告1本を見る秒（試算の仮定）
}

function sessionList(persona) {
  const out = [];
  for (let d = 0; d < persona.days; d++)
    for (const s of persona.sessions) out.push({ day: d, t0: d * DAY + s.at * 60, t1: d * DAY + s.at * 60 + s.len * 60 });
  return out;
}

export function simulate(k, persona0, seed) {
  const persona = { ...persona0 };
  const R = rng(seed);
  const st = initState(k, persona, R, seed);
  const list = sessionList(persona);
  const sessions = [];
  for (let si = 0; si < list.length; si++) {
    const S = list[si];
    const nextGap = si + 1 < list.length ? list[si + 1].t0 : S.t1 + DAY;
    st.t = S.t0;
    st.pos = KITCHEN;
    advanceEdits(st, st.t);
    syncIsland(st);
    const rollDaily = () => { if (persona.daily && (!st.daily || st.daily.day !== gameDay(k, st.t))) newDaily(st, gameDay(k, st.t)); };
    rollDaily();
    if (!st.xpByDay[S.day]) st.xpByDay[S.day] = { ...st.xp };
    useAds(st);
    buyBuffs(st);
    const m = { day: S.day, t0: S.t0, len: S.t1 - S.t0, idle: 0, maxRun: 0, stage: stageOf(st), unqueued: 0, picks: 0, lastDone: null, rest0: st.actSec.rest };
    const picks0 = st.counts.gather;
    let run = 0;
    while (st.t < S.t1) {
      st.gathered = false;
      const dur = choose(st, S.t1, nextGap);
      // 採集でない行動のあとは、台所（島の行き来のまん中）に居るとみる
      if (dur && !st.gathered) st.pos = KITCHEN;
      if (!dur) {
        if (persona.policy === "logout") break;   // 受け取りと仕込みが終わったら閉じる（何もできない時間に数えない）
        m.idle += ASSUME.tick; run += ASSUME.tick; m.maxRun = Math.max(m.maxRun, run);
        if (persona.debug) { const w = idleWhy(st); st.idleWhy[w] = (st.idleWhy[w] ?? 0) + ASSUME.tick; }
        st.t += ASSUME.tick;
      } else {
        run = 0;
        st.t += Math.max(ASSUME.tick, Math.ceil(dur));
      }
      advanceEdits(st, st.t);
      rollDaily();
    }
    m.rest = st.actSec.rest - m.rest0;
    // 閉じる前: 受け取る・旅を出す・売る・買う・入れる（入らなかった素材は「入れに戻る」ことになる。BAL-19）
    receiveTrips(st);
    while (st.open.travel && st.trips.includes(null) && dispatch(st, chooseLen(st, nextGap - st.t)));
    enqueue(st);
    while (useSticky(st)) { receiveEdits(st); enqueue(st); }
    m.unqueued = st.inv.media.length;
    while (adoptPet(st));
    storyTick(st);
    while (buyRecipe(st));
    while (buyTrip(st));
    while (buyDish(st));
    sellSurplus(st, false);
    m.picks = st.counts.gather - picks0;
    m.queueAtClose = editBusy(st);
    m.drainSec = editDrainSec(k, st, st.t);
    m.closeAt = st.t;
    sessions.push(m);
  }
  // 編集の最後の1本が上がる時刻（閉じたあとも進む）
  st.t = list[list.length - 1].t1 + 7 * DAY;
  advanceEdits(st, st.t);
  return { st, sessions };
}

/** 2時間の回を閉じたあと、列の最後の1本が上がるまでの時間（秒）を測る: 閉じた時点の状態から時刻だけ進める */
export function editDrainSec(k, st, from) {
  const E = st.edit;
  if (!E.queue.length && E.slots.every((x) => !x)) return 0;
  // 写しで進める
  const slots = E.slots.map((x) => (x ? x.end : from));
  const q = E.queue.length;
  const dur = editSec(k, lvOf(st, "gourmet"));
  for (let i = 0; i < q; i++) {
    let j = 0;
    for (let x = 1; x < slots.length; x++) if (slots[x] < slots[j]) j = x;
    slots[j] = Math.max(slots[j], from) + dur;
  }
  return Math.max(...slots) - from;
}

export { HOBBIES, DAY, lvOf, stamina, stageOf };
