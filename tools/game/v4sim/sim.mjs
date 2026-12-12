/**
 * **島のくらし Ver.4 の試算の本体。** 1人の遊ぶ人（型）を、決まった時刻に開いて閉じる形で何日も回す。
 *
 * - 開いているあいだは 5秒ずつ進め、そのとき遊べることを上から順に1つ選ぶ（`choose()`）。何も選べない5秒が
 *   「何もすることが無い時間」（BAL-01・BAL-02・BAL-04）。売店で食材を買って作るのは、遊べることに数えない（厳しめに測る）
 * - 閉じているあいだは時刻だけ進む。旅・編集・クールダウン・スタミナ・ペットの元気は、時刻から読むたびに計算する（V-D06-3）
 * - 乱数は種で決まる（同じ種なら同じ結果）。山札・抽選の種はサーバーが持つ形（V-C02-6）を、種つきの乱数で写す
 *
 * 値は全部 `k.mjs` から読む。ここに数を書かない（書いてあるのは、歩く秒・操作の秒などの試算の仮定だけで、頭の `ASSUME` に置く）。
 */

import { CITIES, RECIPES, STREETS, LANDMARKS, PET_CARES } from "./content.mjs";
import { v } from "./k.mjs";

/** 試算の仮定（K ではない。配置と操作の秒は8段目と試作で決まる） */
export const ASSUME = {
  tick: 5,               // 1歩の秒
  walkPick: 12,          // 次の採集ポイントまで歩く秒（G-133: 地区の中は5秒以内・端から端は60秒以内）
  actPick: 3,            // 採る操作の秒
  walkStreet: 15,        // 飲食店街まで
  walkDeck: 15,          // 展望台まで
  shotSec: 12,           // 撮影1回の秒
  walkStove: 10,
  admin: 5,              // 受け取る・入れる・食べる・売る
  dispatch: 10,          // 旅を出す
  petCare: 10,
  keepDishes: 4,         // 食べる・ご飯のために残す皿
  keep: { pick: 12, shake: 8, reg: 6 },
  coinReserve: 100,
};

const DAY = 86400;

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

/** 島民経験値の累計 → 島民レベル（K-01。上限なし） */
export function islandLevel(k, xp) {
  const { need, growAfter } = v(k, "K-01");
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

/** 調理1回の出来（K-27〜K-30）。0 は失敗 */
export function cookOutcome(k, lv, tier, skill, R) {
  const w = v(k, "K-28");
  const n = v(k, "K-27").signalsByTier[tier - 1];
  const s = skill / 0.6;
  const pPerf = Math.min(w.perfectMax, (w.perfectBase + w.perfectPerLevel * (lv - 1)) * s);
  const pMiss = Math.max(w.missMin, (w.missBase - w.missPerLevel * (lv - 1)) * (1.6 - skill));
  let perf = 0, miss = 0, ok = 0;
  for (let i = 0; i < n; i++) {
    const x = R();
    if (x < pMiss) miss++;
    else if (x < pMiss + pPerf) perf++;
    else ok++;
  }
  if (miss >= v(k, "K-29")) return 0;
  const score = (2 * perf + ok) / (2 * n);
  const at = v(k, "K-30").starAt;
  let star = 1;
  for (let i = 0; i < at.length; i++) if (score >= at[i]) star = i + 1;
  return Math.min(star, starCap(k, lv));
}

export const cookSec = (k, tier) => v(k, "K-27").baseSec + v(k, "K-27").secPerSignal * v(k, "K-27").signalsByTier[tier - 1];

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
  const p = Math.min(0.95, (c.hitBase + c.hitPerLevel * (lv - 1)) * Math.sqrt(skill / 0.6));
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

/** 都市の山札（K-23）を種でかき混ぜた1巡 */
function deckFor(k, city, R) {
  const d = v(k, "K-23").deck;
  const cards = [];
  for (let i = 0; i < d.pick; i++) cards.push("pick");
  for (let i = 0; i < d.shake; i++) cards.push("shake");
  for (let i = 0; i < d.regionalA + d.regionalB; i++) cards.push("reg");
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  return cards;
}

/** 名所の抽選（K-39）。建っていて、名所写真家のレベルで開いたものだけ */
export function landmarkPool(k, built, photoLv) {
  const L = v(k, "K-39");
  return LANDMARKS.slice(0, built)
    .filter((m) => photoLv >= 1 + Math.floor(m.order / L.unlockLvStep))
    .map((m) => ({ m, w: L.weights[m.rarity] * (1 + L.newerWeightBonus * m.order) }));
}

/** 店と料理の抽選（K-37） */
export function dishPool(k, street, gourmetLv) {
  const G = v(k, "K-37");
  return STREETS[street].dishes
    .filter((d) => gourmetLv >= G.unlockLv[d.rarity])
    .map((d) => ({ d, w: G.weights[d.rarity] * (d.rarity === "rare" ? 1 + G.rarePerLevel * (gourmetLv - G.unlockLv.rare) : 1) }));
}

function pick(pool, R) {
  const tot = pool.reduce((s, x) => s + x.w, 0);
  let x = R() * tot;
  for (const p of pool) { if (x < p.w) return p; x -= p.w; }
  return pool[pool.length - 1];
}

/* ------------------------------------------------------------ 遊ぶ人の状態 */

const HOBBIES = ["travel", "cook", "gourmet", "photo", "pet"];

function initState(k, persona, R) {
  const isl = persona.island;
  const g = v(k, "K-08");
  const nPick = Math.round(g.pickSpots * g.activeShare);
  const nShake = Math.round(g.shakeSpots * g.activeShare);
  const f = v(k, "K-15");
  const st = {
    k, persona, R,
    t: 0,
    coins: 0, ixp: 0, ilv: 1, introAt: 0,
    xp: { travel: 0, cook: 0, gourmet: 0, photo: 0, pet: 0 },
    open: { travel: false, cook: false, gourmet: false, photo: false, pet: false },
    sta: v(k, "K-11"), staT: 0,
    inv: { pick: 0, shake: 0, reg: [0, 0, 0, 0, 0, 0], dish: [], media: [] },
    recipes: new Set(),
    pickPts: new Array(nPick).fill(0),
    shakePts: new Array(nShake).fill(0),
    seats: new Array(f.streets * f.seatsPerStreet).fill(0),
    opps: new Array(v(k, "K-16").count).fill(0),
    trips: new Array(isl.tripSlots).fill(null),
    edit: { queue: [], slots: new Array(isl.editSlots).fill(null), lastDone: 0, maxQueue: 0 },
    pets: [],
    petLv: 1,
    decks: CITIES.map(() => ({ cards: [], i: 0 })),
    rares: new Set(),
    dex: { recipe: new Map(), dine: new Map(), landmark: new Map(), city: new Set(), fail: new Set() },
    buff: { spelieve: 0, audio: 0, nani: 0 },
    ledger: { in: {}, out: {} },
    counts: { cook: 0, trip: 0, dine: 0, photo: 0, gather: 0, edit: 0 },
    // 趣味を遊んだ回数（導入クエストの段の終わりの "n:" の条件で読む。U-13 の C）。実装の PLAY_EV と同じ行動を数える:
    // 旅歩き＝旅に出す・クッキング＝作れた・美食家＝入って食べた・名所写真家＝撮れた・ペット＝世話
    plays: { travel: 0, cook: 0, gourmet: 0, photo: 0, pet: 0 },
    rarity: { common: 0, uncommon: 0, rare: 0 },
    tripLens: { walk: 0, bus: 0, mini: 0, flix: 0 },
    actSec: { cook: 0, gourmet: 0, photo: 0, gather: 0, pet: 0, admin: 0 },
    hobbyCoins: { travel: 0, cook: 0, gourmet: 0, photo: 0, gatherSale: 0 },
    gatherValue: 0, travelValue: 0,
    sold: { day: -1, buyback: 0, sale: 0 },
    starts: { cook: 0, dine: 0, photo: 0 },
    tripCities: new Set(), lastCity: -1,
    ads: { day: -1, used: 0 },
    shopCook: { coinsIn: 0, coinsOut: 0 },
    unlockDay: {},
    events: [],
    seen: new Set(),
    idleWhy: {},
    xpByDay: [],
  };
  if (persona.start === "allOpen") {
    const lv = persona.startLevel ?? 6;
    const cum = v(k, "K-51").cum;
    for (const h of HOBBIES) { st.xp[h] = cum[lv - 1]; st.open[h] = true; }
    st.ixp = 1450; st.ilv = islandLevel(k, st.ixp); st.introAt = v(k, "K-04").length;
    for (const r of RECIPES) if (r.tier <= lv) st.recipes.add(r.id);
    st.coins = 3000;
    st.inv.pick = 10; st.inv.shake = 6; st.inv.reg = [4, 4, 4, 4, 4, 4];
    st.pets.push(newPet(k));
  } else {
    const s = v(k, "K-66");
    st.recipes.add(s.recipe); st.inv.pick = s.pick; st.inv.shake = s.shake;
    st.coins = s.coins; add(st, "in", "starter", s.coins);
    st.open.travel = true;
  }
  if (persona.choice === undefined) persona.choice = "photo";
  return st;
}

function newPet(k) {
  const care = {};
  for (const c of PET_CARES) care[c] = 0;
  return { energy: v(k, "K-17").max, eT: 0, care, trickPractice: 0, tricks: 0, intimacy: 0 };
}

function add(st, dir, key, n) { st.ledger[dir][key] = (st.ledger[dir][key] ?? 0) + n; }

function stamina(st) {
  const k = st.k;
  return Math.min(v(k, "K-11"), st.sta + (st.t - st.staT) / v(k, "K-13").secPerPoint);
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
  const day = Math.floor(st.t / DAY);
  const openIt = (h) => { if (!st.open[h]) { st.open[h] = true; st.unlockDay[h] = st.t; } };
  if (st.ilv >= u.cook) openIt("cook");
  const first = st.persona.choice, second = first === "photo" ? "gourmet" : "photo";
  if (st.ilv >= u.choice) openIt(first);
  if (st.ilv >= u.remaining) openIt(second);
  if (st.ilv >= u.pet) openIt("pet");
  void day;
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
  const steps = v(st.k, "K-04");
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
  const steps = v(st.k, "K-04");
  if (st.introAt >= steps.length) return null;
  const s = steps[st.introAt];
  return s.stage <= stageOf(st) ? s.ev : null;
};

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

function editBusy(st) { return st.edit.queue.length + st.edit.slots.filter(Boolean).length; }

/* ------------------------------------------------------------ 行動 */

function canCook(st, notStarter) {
  if (!st.open.cook) return null;
  let best = null;
  for (const id of st.recipes) {
    const r = RECIPES.find((x) => x.id === id);
    if (notStarter && r.id === v(st.k, "K-66").recipe) continue;
    const have = st.inv.pick >= r.pick && st.inv.shake >= r.shake && (r.reg === 0 || st.inv.reg[r.city] >= r.reg);
    if (have && (!best || r.tier > best.tier || (r.tier === best.tier && !st.dex.recipe.has(r.id)))) best = r;
  }
  return best;
}

function doCook(st, r) {
  const k = st.k, R = st.R, isl = st.persona.island;
  let plates = 0;
  while (plates < isl.stoves && st.inv.pick >= r.pick * (plates + 1) && st.inv.shake >= r.shake * (plates + 1)
    && (r.reg === 0 || st.inv.reg[r.city] >= r.reg * (plates + 1))) plates++;
  st.inv.pick -= r.pick * plates; st.inv.shake -= r.shake * plates;
  if (r.reg) st.inv.reg[r.city] -= r.reg * plates;
  st.starts.cook++;
  const lv = lvOf(st, "cook");
  const star = cookOutcome(k, lv, r.tier, st.persona.skill ?? 0.6, R);
  const sec = ASSUME.walkStove + cookSec(k, r.tier);
  st.actSec.cook += sec;
  if (!star) { st.dex.fail.add(r.id); return sec; }
  for (let i = 0; i < plates; i++) st.inv.dish.push({ r, star });
  const firstTime = !st.dex.recipe.has(r.id);
  if (firstTime) gainXp(st, "cook", v(k, "K-55"));
  st.dex.recipe.set(r.id, Math.max(st.dex.recipe.get(r.id) ?? 0, star));
  gainXp(st, "cook", v(k, "K-32").base + v(k, "K-32").perStar * (star - 1));
  st.counts.cook++;
  st.plays.cook++;
  if (r.id !== v(k, "K-66").recipe) intro(st, "cook2");
  intro(st, "cook");
  return sec;
}

function eat(st) {
  if (!st.inv.dish.length) return 0;
  st.inv.dish.sort((a, b) => a.star - b.star || dishBase(st.k, a.r) - dishBase(st.k, b.r));
  const d = st.inv.dish[0];
  const gain = eatRestore(st.k, d.r, d.star);
  const s = stamina(st);
  if (s + gain > v(st.k, "K-11") + 0.001) return 0;   // 上限を超えては食べない（V-D03-6）
  st.inv.dish.shift();
  setStamina(st, s + gain);
  intro(st, "eat");
  return ASSUME.admin;
}

function freeIdx(arr, t) { for (let i = 0; i < arr.length; i++) if (arr[i] <= t) return i; return -1; }

function doPick(st) {
  const i = freeIdx(st.pickPts, st.t);
  if (i < 0) return 0;
  st.pickPts[i] = st.t + v(st.k, "K-09").pickMin * 60;
  st.inv.pick += v(st.k, "K-10").perPick;
  st.counts.gather++;
  st.gatherValue += v(st.k, "K-57").buyback.basic * v(st.k, "K-10").perPick;
  const sec = ASSUME.walkPick + ASSUME.actPick;
  st.actSec.gather += sec;
  intro(st, "pick");
  return sec;
}

function doShake(st) {
  const k = st.k;
  const i = freeIdx(st.shakePts, st.t);
  const cost = v(k, "K-12").shake;
  if (i < 0 || stamina(st) < cost) return 0;
  st.shakePts[i] = st.t + v(k, "K-09").shakeMin * 60;
  setStamina(st, stamina(st) - cost);
  st.inv.shake += v(k, "K-10").perShake;
  st.counts.gather++;
  st.gatherValue += v(k, "K-57").buyback.basic * v(k, "K-10").perShake;
  const sec = ASSUME.walkPick + ASSUME.actPick;
  st.actSec.gather += sec;
  intro(st, "shake");
  return sec;
}

function doDine(st) {
  const k = st.k, R = st.R;
  if (!st.open.gourmet) return 0;
  const cost = v(k, "K-12").dine;
  if (stamina(st) < cost) return 0;
  const i = freeIdx(st.seats, st.t);
  if (i < 0) return 0;
  const street = Math.floor(i / v(k, "K-15").seatsPerStreet);
  const lv = lvOf(st, "gourmet");
  const pool = dishPool(k, street, lv);
  if (!pool.length) return 0;
  if (st.buff.nani > 0) st.buff.nani--; else st.seats[i] = st.t + v(k, "K-15").recoverMin * 60;
  setStamina(st, stamina(st) - cost);
  st.starts.dine++;
  const { d } = pick(pool, R);
  const star = quizStar(k, lv, st.persona.quiz ?? 0.7, R);
  st.inv.media.push({ kind: "video", star, rarity: d.rarity });
  st.rarity[d.rarity]++;
  if (!st.dex.dine.has(d.id)) gainXp(st, "gourmet", v(k, "K-55"));
  st.dex.dine.set(d.id, Math.max(st.dex.dine.get(d.id) ?? 0, star));
  gainXp(st, "gourmet", v(k, "K-38").base + v(k, "K-38").perStar * (star - 1));
  st.counts.dine++;
  st.plays.gourmet++;
  const sec = dineSec(k);
  st.actSec.gourmet += sec;
  intro(st, st.persona.choice === "gourmet" ? "media1" : "media2");
  return sec;
}

function doPhoto(st) {
  const k = st.k, R = st.R;
  if (!st.open.photo) return 0;
  const cost = v(k, "K-12").photo;
  if (stamina(st) < cost) return 0;
  const i = freeIdx(st.opps, st.t);
  if (i < 0) return 0;
  const lv = lvOf(st, "photo");
  const pool = landmarkPool(k, st.persona.island.landmarks, lv);
  if (!pool.length) return 0;
  if (st.buff.audio > 0) st.buff.audio--; else st.opps[i] = st.t + v(k, "K-16").recoverMin * 60;
  setStamina(st, stamina(st) - cost);
  st.starts.photo++;
  const { m } = pick(pool, R);
  const star = photoStar(k, lv, st.persona.skill ?? 0.6, R);
  const sec = photoSec();
  st.actSec.photo += sec;
  if (!star) return sec;
  st.inv.media.push({ kind: "photo", star, rarity: m.rarity });
  st.rarity[m.rarity]++;
  if (!st.dex.landmark.has(m.id)) gainXp(st, "photo", v(k, "K-55"));
  st.dex.landmark.set(m.id, Math.max(st.dex.landmark.get(m.id) ?? 0, star));
  gainXp(st, "photo", v(k, "K-41").base + v(k, "K-41").perStar * (star - 1));
  st.counts.photo++;
  st.plays.photo++;
  intro(st, st.persona.choice === "photo" ? "media1" : "media2");
  return sec;
}

function petCare(st) {
  const k = st.k;
  if (!st.open.pet || !st.pets.length) return 0;
  const iv = v(k, "K-18"), en = v(k, "K-17"), g = v(k, "K-49");
  for (const p of st.pets) {
    const energy = Math.min(en.max, p.energy + (st.t - p.eT) / en.secPerPoint);
    for (const c of PET_CARES) {
      if (p.care[c] > st.t) continue;
      if (c === "feed" && !st.inv.dish.length) continue;
      if ((c === "play" && energy < en.play) || (c === "trick" && energy < en.trick)) continue;
      if (c === "feed") { st.inv.dish.sort((a, b) => a.star - b.star); st.inv.dish.shift(); }
      p.energy = energy - (c === "play" ? en.play : c === "trick" ? en.trick : 0); p.eT = st.t;
      p.care[c] = st.t + iv[c] * 60;
      p.intimacy += g.intimacy[c];
      gainXp(st, "pet", g.xp[c]);
      if (c === "trick" || c === "play") {
        p.trickPractice++;
        const need = Math.max(v(k, "K-50").min, v(k, "K-50").base - v(k, "K-50").perLevel * (lvOf(st, "pet") - 1));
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
  return CITIES.map((_, i) => i).filter((i) => lv >= c[i]);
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

function dispatch(st, len) {
  const k = st.k, R = st.R;
  const i = st.trips.indexOf(null);
  if (i < 0) return 0;
  const city = chooseCity(st);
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
  const allRares = CITIES[city].rares.every((r) => st.rares.has(r));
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
  // 「もう一度旅に出す」は名前のとおり2本目から数える（実装 `functions/src/game/v4/travel.ts` の `dispatchTrip` と同じ。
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
      if (c === "pick") st.inv.pick++;
      else if (c === "shake") st.inv.shake++;
      else st.inv.reg[tr.city]++;
      st.travelValue += c === "reg" ? v(k, "K-57").buyback.regional : v(k, "K-57").buyback.basic;
    }
    st.coins += tr.coins; add(st, "in", "trip", tr.coins); st.hobbyCoins.travel += tr.coins; st.travelValue += tr.coins;
    if (tr.rare) {
      const left = CITIES[tr.city].rares.filter((r) => !st.rares.has(r));
      if (left.length) st.rares.add(left[0]);
    }
    if (!st.dex.city.has(tr.city)) { st.dex.city.add(tr.city); gainXp(st, "travel", v(k, "K-55")); }
    gainXp(st, "travel", v(k, "K-26")[tr.len]);
    st.counts.trip++;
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
    st.counts.edit++;
  }
  E.done = [];
  intro(st, "receiveEdit");
  return ASSUME.admin;
}

/* ------------------------------------------------------------ 売店 */

function shopDay(st) {
  const d = Math.floor(st.t / DAY);
  if (st.sold.day !== d) st.sold = { day: d, buyback: 0, sale: 0 };
  return st.sold;
}

function sellTo(st, coins, key, hobby) {
  const s = shopDay(st), cap = v(st.k, "K-57").buybackCapPerDay;
  if (s.buyback + coins > cap) return false;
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
  while (st.inv.pick > keep.pick && sellTo(st, bb.basic, "shopIngredient", "gatherSale")) { st.inv.pick--; sold++; }
  while (st.inv.shake > keep.shake && sellTo(st, bb.basic, "shopIngredient", "gatherSale")) { st.inv.shake--; sold++; }
  for (let c = 0; c < 6; c++) while (st.inv.reg[c] > keep.reg && sellTo(st, bb.regional, "shopIngredient", "travel")) { st.inv.reg[c]--; sold++; }
  return sold;
}

function sellOneMedia(st) {
  const m = st.inv.media[0];
  if (!m) return 0;
  if (!sellTo(st, directSale(st.k, m.kind, m.star, m.rarity), "shopMedia", m.kind === "video" ? "gourmet" : "photo")) return 0;
  st.inv.media.shift();
  intro(st, "sellMedia");
  return ASSUME.admin;
}

function buyRecipe(st) {
  const k = st.k, lv = lvOf(st, "cook");
  if (!st.open.cook) return 0;
  // 低い段から。同じ段なら、地域の素材の要らないものから（手元の食材ですぐ作れる）
  const cand = RECIPES.filter((r) => !st.recipes.has(r.id) && r.tier <= lv).sort((a, b) => a.tier - b.tier || a.reg - b.reg);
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

function adoptPet(st) {
  const k = st.k;
  if (!st.open.pet) return 0;
  const lvs = v(k, "K-48").atLevel, lv = lvOf(st, "pet");
  const capN = lvs.filter((x) => lv >= x).length;
  if (st.pets.length >= capN) return 0;
  const price = v(k, "K-47").byOrder[Math.min(st.pets.length, v(k, "K-47").byOrder.length - 1)];
  if (st.coins < price) return 0;
  st.coins -= price; add(st, "out", "pet", price);
  st.pets.push(newPet(k));
  st.events.push({ t: st.t, ev: "adopt" });
  intro(st, "adoptPet");
  return ASSUME.admin;
}

function buyBuffs(st) {
  const k = st.k, p = v(k, "K-19"), u = v(k, "K-20");
  if (!st.persona.buffs) return;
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
  // 0. 導入クエストのいまの手順を先にする（手順を見て遊ぶ人）
  const now = introNow(st);
  if (now === "sellShop" && st.open.cook) {
    if (st.inv.dish.length && sellTo(st, dishValue(k, st.inv.dish[0].r, st.inv.dish[0].star), "shopDish", "cook")) { st.inv.dish.shift(); intro(st, "sellShop"); return ASSUME.admin; }
    if (st.inv.pick && sellTo(st, v(k, "K-57").buyback.basic, "shopIngredient", "gatherSale")) { st.inv.pick--; intro(st, "sellShop"); return ASSUME.admin; }
  }
  if (now === "buyRecipe") { const s = buyRecipe(st); if (s) return s; }
  if (now === "adoptPet") { const s = adoptPet(st); if (s) return s; }
  if (now === "sellMedia") { const s = sellOneMedia(st); if (s) return s; }
  if (now === "shake") { const s = doShake(st); if (s) return s; }
  if (now === "eat" && st.inv.dish.length) {
    const s = eat(st); if (s) return s;
    // 満タンで食べられないときは、揺するでスタミナを使ってから食べる
  }
  if (now === "pick") { const s = doPick(st); if (s) return s; }
  if (now === "media1" || now === "media2") {
    const h = (now === "media1") === (st.persona.choice === "photo") ? doPhoto : doDine;
    const s = h(st); if (s) return s;
  }
  if (now === "cook2") {
    const r = canCook(st, true); if (r) return doCook(st, r);
  }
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
  // 拾う食材を切らさない（出ているポイントを、戻りしだい拾う。まとめて拾うと、まとめて待つことになる）
  if (st.inv.pick < 6) { s = doPick(st); if (s) return s; }
  // 時間短縮（広告）: 出ている旅が、この回のうちに戻らないときに1回使う（K-65）
  if (st.persona.ads && st.trips.some((tr) => tr && tr.end > st.t)) { const s2 = watchAd(st); if (s2) return s2; }
  const media = pol === "gourmetMax" ? [doDine] : pol === "photoMax" ? [doPhoto, doDine]
    : (st.starts.photo <= st.starts.dine ? [doPhoto, doDine] : [doDine, doPhoto]);
  for (const f of media) { s = f(st); if (s) return s; }
  if (pol === "gourmetMax") {
    // 外食だけを遊ぶ人: スタミナを料理で戻すために、拾う・作る・食べるだけはする
    if (stamina(st) < v(k, "K-12").dine) { s = eat(st); if (s) return s; }
  }
  const r = canCook(st);
  if (r) return doCook(st, r);
  s = doShake(st); if (s && (stamina(st) >= minCost + v(k, "K-12").shake || !(st.open.gourmet || st.open.photo))) return s;
  if (s) return s;
  s = doPick(st); if (s) return s;
  return 0;
}

function idleWhy(st) {
  const k = st.k;
  const sta = stamina(st) < Math.min(v(k, "K-12").dine, v(k, "K-12").photo) ? "sta0" : "sta+";
  const seat = freeIdx(st.seats, st.t) >= 0 ? "seat" : "noseat";
  const opp = freeIdx(st.opps, st.t) >= 0 ? "opp" : "noopp";
  const ing = `p${Math.min(st.inv.pick, 9)}s${Math.min(st.inv.shake, 9)}r${st.inv.reg.reduce((a, b) => a + b, 0) > 0 ? 1 : 0}`;
  return `${sta} ${seat} ${opp} dish${Math.min(st.inv.dish.length, 5)} ${ing}`;
}

/* ------------------------------------------------------------ 回す */

function useAds(st) {
  const k = st.k, a = v(k, "K-65");
  if (!st.persona.ads) return;
  const d = Math.floor(st.t / DAY);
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
  const d = Math.floor(st.t / DAY);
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
  const st = initState(k, persona, R);
  const list = sessionList(persona);
  const sessions = [];
  let dailyDay = -1;
  for (let si = 0; si < list.length; si++) {
    const S = list[si];
    const nextGap = si + 1 < list.length ? list[si + 1].t0 : S.t1 + DAY;
    st.t = S.t0;
    advanceEdits(st, st.t);
    if (persona.daily && dailyDay !== S.day) {
      dailyDay = S.day;
      const n = v(k, "K-05"), r = v(k, "K-06");
      st.coins += n * r.coins; add(st, "in", "daily", n * r.coins);
      gainIxp(st, n * r.xp);
    }
    if (!st.xpByDay[S.day]) st.xpByDay[S.day] = { ...st.xp };
    useAds(st);
    buyBuffs(st);
    const m = { day: S.day, t0: S.t0, len: S.t1 - S.t0, idle: 0, maxRun: 0, stage: stageOf(st), unqueued: 0, picks: 0, lastDone: null };
    const picks0 = st.counts.gather;
    let run = 0;
    while (st.t < S.t1) {
      const dur = choose(st, S.t1, nextGap);
      if (!dur) {
        if (persona.policy === "logout") break;   // 受け取りと仕込みが終わったら閉じる（何もできない時間に数えない）
        m.idle += ASSUME.tick; run += ASSUME.tick; m.maxRun = Math.max(m.maxRun, run);
        if (persona.debug) { const w = idleWhy(st); st.idleWhy[w] = (st.idleWhy[w] ?? 0) + ASSUME.tick; }
        st.t += ASSUME.tick;
      } else {
        run = 0;
        st.t += Math.max(ASSUME.tick, Math.ceil(dur / ASSUME.tick) * ASSUME.tick);
      }
      advanceEdits(st, st.t);
    }
    // 閉じる前: 受け取る・旅を出す・売る・買う・入れる（入らなかった素材は「入れに戻る」ことになる。BAL-19）
    receiveTrips(st);
    while (st.open.travel && st.trips.includes(null) && dispatch(st, chooseLen(st, nextGap - st.t)));
    enqueue(st);
    m.unqueued = st.inv.media.length;
    while (adoptPet(st));
    while (buyRecipe(st));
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
