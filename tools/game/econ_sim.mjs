/**
 * **島のくらし（ゲーム）の経済を、何十日ぶんも回して確かめる試算。**
 *
 *   node --no-warnings tools/game/econ_sim.mjs            # 全部の筋書きを回して表を出す
 *   node --no-warnings tools/game/econ_sim.mjs --json     # 同じものを JSON で
 *   node --no-warnings tools/game/econ_sim.mjs solo-casual # 1つだけ
 *
 * 終了コード 0=どの筋書きも決まりを破らなかった / 1=破った（どれが・何が、を出す）/ 2=回せなかった。
 *
 * ## 何を回すか
 *
 * 決まりごとは `site/content/game.ts` を**そのまま**読む（写しを持たない）。
 * 1人ひとりが「いつ島を開くか」の型（毎日2回だけ・こまめ・広告を見る・ジュエルを使う…）を持ち、
 * 開いたときにサーバーと同じ順で動く: おつかいを受け取る → 料理を受け取る → レシピを買う →
 * 料理を始める → 余りを市場に出す → 足りない素材を市場で買う → おつかいに出す → 時短を使う。
 * 島の数え（受け取った料理）・市場・かまどの開きは、島の全員で共有する。
 *
 * ## 何を確かめるか（破ったら 1）
 *
 * - **コインは湧かない。** 島のコインの合計 = はじめの分 + おつかいのお礼 − レシピ代 − 手数料（1枚もずれない）
 * - **素材と料理は湧かない。** 持ち物 + 市場の在庫 = 引いた札 − 料理に使った分（料理も同じ）
 * - **残高は負にならない。** コイン・持ち物・ジュエル
 * - **市場の値段は段の外に出ない。**
 * - **ひとりの稼ぎに天井がある。** 1日のコインの増え方が「おつかいの上限 + 市場で売れた分」を超えない
 * - **はじめての人が詰まない。** 何も持たない人も、おつかいだけで最初の料理まで行ける
 *
 * 決まりを破らなくても「遅すぎる・速すぎる」は数字で出す（`docs/island-game.md` の表はここから）。
 */

import * as G from "../../site/content/game.ts";

const DAY = 1440;
const MS = 60_000;

/* ------------------------------------------------------------ 種つきの乱数 */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------ 遊ぶ人の型 */

const every = (from, to, step) => {
  const out = [];
  for (let m = from; m <= to; m += step) out.push(m);
  return out;
};

/**
 * 型。`checkins` は1日の中で島を開く時刻（分）。`miss` はその回を開かない確率。
 * `ads` は1日に見る広告の回数、`jewelsPerMonth` は月に付くジュエル（投げ銭 ¥100 ごとに1つ）。
 */
export const TYPES = {
  beginner: { label: "はじめて（3日でやめる）", checkins: [9 * 60, 13 * 60, 22 * 60], miss: 0.2, quitDay: 3 },
  casual: { label: "毎日2回だけ", checkins: [8 * 60, 21 * 60 + 30], miss: 0.15 },
  daily: { label: "毎日こまめ（5回）", checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60], miss: 0.1 },
  hardcore: { label: "30分おき（9〜23時）", checkins: every(9 * 60, 23 * 60, 30), miss: 0.05 },
  master: { label: "1品をきわめる", checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60], miss: 0.1, grind: true },
  ads: { label: "こまめ＋広告4回", checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60], miss: 0.1, ads: 4 },
  jewel: {
    label: "こまめ＋月¥10,000の投げ銭",
    checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60],
    miss: 0.1,
    jewelsPerMonth: 100,
  },
  whale: {
    label: "30分おき＋月¥50,000の投げ銭",
    checkins: every(9 * 60, 23 * 60, 30),
    miss: 0.05,
    jewelsPerMonth: 500,
    ads: 4,
  },
};

/* ------------------------------------------------------------ 筋書き */

/** 島の顔ぶれと日数。`mix` は型 → 人数 */
export const SCENARIOS = {
  "solo-casual": { label: "島に1人（毎日2回）", days: 60, mix: { casual: 1 } },
  "solo-daily": { label: "島に1人（こまめ）", days: 60, mix: { daily: 1 } },
  "small": { label: "島に6人", days: 60, mix: { casual: 2, daily: 2, master: 1, beginner: 1 } },
  "medium": {
    label: "島に40人",
    days: 60,
    mix: { beginner: 10, casual: 14, daily: 8, hardcore: 2, master: 2, ads: 2, jewel: 2 },
  },
  "large": {
    label: "島に300人",
    days: 45,
    mix: { beginner: 90, casual: 110, daily: 55, hardcore: 10, master: 10, ads: 15, jewel: 8, whale: 2 },
  },
  "drought": {
    label: "市場に誰も出さない（2人・どちらも売らない）",
    days: 45,
    mix: { casual: 1, daily: 1 },
    noSelling: true,
  },
  "long-run": {
    label: "全部開いたあと（40人・150日）",
    days: 150,
    mix: { casual: 16, daily: 12, hardcore: 4, master: 4, ads: 2, jewel: 2 },
  },
  "empty-start": {
    label: "何も持たずに始める（はじめの配りもの無し）",
    days: 7,
    mix: { casual: 1 },
    noStarter: true,
  },
};

/* ------------------------------------------------------------ 島（共有） */

function newWorld(sc, seed) {
  return {
    sc,
    rand: rng(seed),
    cooks: {}, // slug → 島で受け取った皿数
    listings: new Map(), // itemKey → [{id, seller, price, step, qty, t}]
    nextListing: 1,
    ledger: { starter: 0, errand: 0, recipes: 0, fees: 0 },
    drawn: {}, // 素材 → 引いた枚数（島の合計）
    used: {}, // 持ち物 → 料理に使った数
    made: {}, // 料理 → 受け取った皿数
    stoveDay: {}, // 開いた日
    plotDay: {},
    trades: 0,
    violations: [],
  };
}

function openStoves(w) {
  return G.STOVES.filter((s) => G.isOpen(s, w.cooks)).length;
}

function noteUnlocks(w, day) {
  for (const s of G.STOVES) if (!(s.id in w.stoveDay) && G.isOpen(s, w.cooks)) w.stoveDay[s.id] = day;
  for (const p of G.PLOTS) if (!(p.id in w.plotDay) && G.isOpen(p, w.cooks)) w.plotDay[p.id] = day;
}

/* ------------------------------------------------------------ 遊ぶ人 */

function newPlayer(w, id, type, seed) {
  const T = TYPES[type];
  const p = {
    id,
    type,
    T,
    seed: seed >>> 0,
    coins: 0,
    bag: {},
    recipes: new Set(G.GAME_RECIPES.filter((r) => r.starter).map((r) => r.slug)),
    cooked: {},
    seen: new Set(),
    errand: null, // {tier, endsAt}
    stoves: [], // index → {slug, endsAt} | null
    drawn: 0,
    errands: 0,
    jewels: 0,
    adsDay: "",
    adsUsed: 0,
    grind: null,
    stats: { errandCoins: 0, sold: 0, bought: 0, cooks: 0, cards: 0, jewelsUsed: 0, adsUsed: 0, recipeDay: {}, catalogDay: null },
    rand: rng(seed ^ 0xa5a5a5a5),
  };
  if (!w.sc.noStarter) {
    p.coins = G.STARTER.coins;
    w.ledger.starter += G.STARTER.coins;
    for (const [k, n] of Object.entries(G.STARTER.bag)) {
      p.bag[k] = (p.bag[k] ?? 0) + n;
      const id2 = k.slice(2);
      w.drawn[id2] = (w.drawn[id2] ?? 0) + n; // はじめの配りものも「島に入った素材」に数える
    }
  }
  for (const r of p.recipes) p.stats.recipeDay[r] = 0;
  return p;
}

const has = (p, k, n = 1) => (p.bag[k] ?? 0) >= n;
function give(p, k, n) {
  p.bag[k] = (p.bag[k] ?? 0) + n;
}
function take(w, p, k, n) {
  if (!has(p, k, n)) {
    w.violations.push(`持っていない物を使った: ${p.id} ${k}×${n}`);
    return false;
  }
  p.bag[k] -= n;
  return true;
}

function canCook(p, r) {
  for (const [m, n] of Object.entries(r.uses)) if (!has(p, G.materialKey(m), n)) return false;
  for (const [d, n] of Object.entries(r.dishes ?? {})) if (!has(p, G.dishKey(d), n)) return false;
  return true;
}

/* ------------------------------------------------------------ 受け取る */

function collect(w, p, t, day) {
  if (p.errand && p.errand.endsAt <= t) {
    const tier = G.findErrand(p.errand.tier);
    const haul = G.errandHaul(p.seed, p.drawn, p.errands, tier.id);
    p.drawn += haul.cards.length;
    p.errands += 1;
    for (const m of haul.cards) {
      give(p, G.materialKey(m), 1);
      w.drawn[m] = (w.drawn[m] ?? 0) + 1;
    }
    p.coins += haul.coins;
    w.ledger.errand += haul.coins;
    p.stats.errandCoins += haul.coins;
    p.stats.cards += haul.cards.length;
    p.errand = null;
  }
  for (let i = 0; i < p.stoves.length; i++) {
    const job = p.stoves[i];
    if (job && job.endsAt <= t) {
      give(p, G.dishKey(job.slug), 1);
      p.cooked[job.slug] = (p.cooked[job.slug] ?? 0) + 1;
      p.seen.add(job.slug);
      w.cooks[job.slug] = (w.cooks[job.slug] ?? 0) + 1;
      w.made[job.slug] = (w.made[job.slug] ?? 0) + 1;
      p.stats.cooks += 1;
      p.stoves[i] = null;
    }
  }
  if (p.stats.catalogDay === null && G.GAME_RECIPES.every((r) => (p.cooked[r.slug] ?? 0) > 0)) {
    p.stats.catalogDay = day;
  }
  noteUnlocks(w, day);
}

/* ------------------------------------------------------------ 市場 */

function book(w, key) {
  if (!w.listings.has(key)) w.listings.set(key, []);
  return w.listings.get(key);
}

function myListings(w, p) {
  let n = 0;
  for (const l of w.listings.values()) for (const x of l) if (x.seller === p) n++;
  return n;
}

function list(w, p, key, qty, step, t) {
  if (w.sc.noSelling) return;
  if (myListings(w, p) >= G.MARKET.maxListings) return;
  qty = Math.min(qty, G.MARKET.maxQty);
  if (qty <= 0 || !take(w, p, key, qty)) return;
  const price = G.priceSteps(key)[step];
  book(w, key).push({ id: w.nextListing++, seller: p, price, step, qty, t });
}

/** 期限切れ・長く売れないものを戻す（売れないものは1段下げて出し直す） */
function tidy(w, p, t) {
  for (const [key, l] of w.listings) {
    for (let i = l.length - 1; i >= 0; i--) {
      const x = l[i];
      if (x.seller !== p) continue;
      const age = t - x.t;
      if (age >= G.MARKET.hours * 60 || (age >= DAY && x.step > 0)) {
        l.splice(i, 1);
        give(p, key, x.qty);
        if (age < G.MARKET.hours * 60) list(w, p, key, x.qty, x.step - 1, t);
      }
    }
  }
}

/** いちばん安く・早く出されたものから買う。`maxStep` の段まで */
function buy(w, p, key, want, maxStep) {
  const l = book(w, key);
  const cap = G.priceSteps(key)[maxStep];
  l.sort((a, b) => a.price - b.price || a.t - b.t);
  let got = 0;
  for (let i = 0; i < l.length && got < want; ) {
    const x = l[i];
    if (x.price > cap) break;
    if (x.seller === p) {
      i++;
      continue;
    }
    const n = Math.min(want - got, x.qty, G.MARKET.maxBuy, Math.floor(p.coins / x.price));
    if (n <= 0) break;
    const total = n * x.price;
    const fee = G.marketFee(total);
    p.coins -= total;
    x.seller.coins += total - fee;
    w.ledger.fees += fee;
    x.seller.stats.sold += total - fee;
    p.stats.bought += total;
    give(p, key, n);
    got += n;
    w.trades += 1;
    x.qty -= n;
    const steps = G.priceSteps(key);
    if (x.price < steps[0] || x.price > steps[steps.length - 1]) w.violations.push(`段の外の値段: ${key} ${x.price}`);
    if (x.qty === 0) l.splice(i, 1);
  }
  return got;
}

/* ------------------------------------------------------------ 考えて動く */

function reserveOf(p) {
  const need = {};
  for (const slug of p.recipes) {
    const r = G.findRecipe(slug);
    for (const [m, n] of Object.entries(r.uses)) need[G.materialKey(m)] = (need[G.materialKey(m)] ?? 0) + n;
    for (const [d, n] of Object.entries(r.dishes ?? {})) need[G.dishKey(d)] = (need[G.dishKey(d)] ?? 0) + n * 2;
  }
  return need;
}

function buyRecipes(w, p, day) {
  for (;;) {
    const next = G.GAME_RECIPES.filter((r) => !p.recipes.has(r.slug))
      .map((r) => ({ slug: r.slug, price: G.recipePrice(r.slug) }))
      .sort((a, b) => a.price - b.price)[0];
    if (!next || p.coins < next.price) return;
    p.coins -= next.price;
    w.ledger.recipes += next.price;
    p.recipes.add(next.slug);
    p.seen.add(next.slug);
    p.stats.recipeDay[next.slug] = day;
  }
}

function pickRecipe(p, gap) {
  const owned = G.GAME_RECIPES.filter((r) => p.recipes.has(r.slug));
  let best = null;
  let bestScore = -Infinity;
  for (const r of owned) {
    if (!canCook(p, r)) continue;
    const mins = G.cookMinutes(r.slug, p.cooked[r.slug] ?? 0);
    let s = G.dishValue(r.slug);
    if (!(p.cooked[r.slug] > 0)) s += 1000; // まだ作っていない（図鑑）を先に
    if (p.grind === r.slug) s += 500;
    if (mins > gap) s -= 300; // 次に開くまでに終わらないものは後回し
    // パンはアヒージョに要る分だけ優先
    if (r.slug === "hottarakashi-bread" && p.recipes.has("ajillo") && (p.bag[G.dishKey("hottarakashi-bread")] ?? 0) < 1) s += 400;
    if (s > bestScore) {
      bestScore = s;
      best = r;
    }
  }
  return best;
}

function startCooks(w, p, t, gap) {
  const open = openStoves(w);
  while (p.stoves.length < open) p.stoves.push(null);
  for (let i = 0; i < open; i++) {
    if (p.stoves[i]) continue;
    const r = pickRecipe(p, gap);
    if (!r) return;
    for (const [m, n] of Object.entries(r.uses)) {
      take(w, p, G.materialKey(m), n);
      w.used[m] = (w.used[m] ?? 0) + n;
    }
    for (const [d, n] of Object.entries(r.dishes ?? {})) {
      take(w, p, G.dishKey(d), n);
      w.used[`d:${d}`] = (w.used[`d:${d}`] ?? 0) + n;
    }
    p.stoves[i] = { slug: r.slug, endsAt: t + G.cookMinutes(r.slug, p.cooked[r.slug] ?? 0) };
  }
}

/** 足りない素材を市場で買う（まだ作っていない料理と、きわめる1品のため） */
function shop(w, p) {
  const targets = G.GAME_RECIPES.filter((r) => p.recipes.has(r.slug) && (!(p.cooked[r.slug] > 0) || p.grind === r.slug));
  for (const r of targets) {
    const reps = p.grind === r.slug ? 3 : 1;
    for (const [m, n] of Object.entries(r.uses)) {
      const key = G.materialKey(m);
      const lack = n * reps - (p.bag[key] ?? 0);
      if (lack > 0) buy(w, p, key, lack, 3);
    }
  }
  // 図鑑のために、まだ見たことのない料理を1皿ずつ（コインに余裕があるとき）
  if (p.coins > 400) {
    for (const r of G.GAME_RECIPES) {
      if (p.seen.has(r.slug)) continue;
      if (buy(w, p, G.dishKey(r.slug), 1, 2) > 0) p.seen.add(r.slug);
    }
  }
}

function sell(w, p, t) {
  const need = reserveOf(p);
  const grindR = p.grind ? G.findRecipe(p.grind) : null;
  const keys = Object.keys(p.bag).sort();
  for (const key of keys) {
    let keep = Math.ceil((need[key] ?? 1) * 1.5);
    if (grindR && key.startsWith("m:") && grindR.uses[key.slice(2)]) keep += 20;
    if (key.startsWith("d:")) keep = Math.max(1, need[key] ?? 0);
    const extra = (p.bag[key] ?? 0) - keep;
    if (extra >= 2) list(w, p, key, extra, 2, t);
  }
}

function errandFor(gap) {
  const fit = G.ERRAND_TIERS.filter((x) => x.minutes <= Math.max(gap, G.ERRAND_TIERS[0].minutes));
  return fit[fit.length - 1];
}

function startErrand(p, t, gap) {
  if (p.errand) return;
  const tier = errandFor(gap);
  p.errand = { tier: tier.id, endsAt: t + tier.minutes };
}

/**
 * 時短。広告とジュエルは同じ計算（残りを何分すすめるか）。
 * 使える分があるあいだは「ちかくの市場」を出して進め、なくなったら次に開くまでの長さで出す。
 */
function useSkips(w, p, t, day) {
  const today = G.adDay(t * MS);
  if (p.adsDay !== today) {
    p.adsDay = today;
    p.adsUsed = 0;
  }
  const adsLeft = () => (p.T.ads ?? 0) > p.adsUsed;
  for (let guard = 0; guard < 400; guard++) {
    if (!p.errand) {
      if (!adsLeft() && p.jewels < 1) break;
      startErrand(p, t, G.ERRAND_TIERS[0].minutes);
    }
    const left = p.errand.endsAt - t;
    if (left <= 0) {
      collect(w, p, t, day);
      continue;
    }
    if (adsLeft()) {
      p.adsUsed += 1;
      p.stats.adsUsed += 1;
      p.errand.endsAt -= G.SKIP.adMinutes;
      continue;
    }
    const cost = G.jewelsToFinish(left * MS);
    if (cost > 0 && cost <= 1 && p.jewels >= cost) {
      p.jewels -= cost;
      p.stats.jewelsUsed += cost;
      p.errand.endsAt = t;
      continue;
    }
    break;
  }
}

function checkin(w, p, t, day, gap) {
  tidy(w, p, t);
  collect(w, p, t, day);
  if (p.T.grind && !p.grind && p.recipes.size >= 4) {
    p.grind = [...p.recipes].sort((a, b) => G.dishValue(b) - G.dishValue(a))[0];
  }
  buyRecipes(w, p, day);
  shop(w, p);
  startCooks(w, p, t, gap);
  if (p.T.ads || p.T.jewelsPerMonth) {
    useSkips(w, p, t, day);
    startCooks(w, p, t, gap);
  }
  sell(w, p, t);
  startErrand(p, t, gap);
}

/* ------------------------------------------------------------ 回す */

export function simulate(name, seed = 20261208) {
  const sc = SCENARIOS[name];
  if (!sc) throw new Error(`筋書きが無い: ${name}`);
  const w = newWorld(sc, seed);
  const players = [];
  let n = 0;
  for (const [type, count] of Object.entries(sc.mix)) {
    for (let i = 0; i < count; i++) players.push(newPlayer(w, `${type}-${i}`, type, Math.floor(w.rand() * 2 ** 32) ^ n++));
  }
  // はじめる日をばらす（全員が同じ日に来ない）。最初の1人は0日目
  for (const [i, p] of players.entries()) p.startDay = i === 0 ? 0 : Math.floor(w.rand() * Math.min(10, sc.days / 3));
  const daily = [];
  for (let day = 0; day < sc.days; day++) {
    const events = [];
    for (const p of players) {
      if (day < p.startDay) continue;
      if (p.T.quitDay !== undefined && day - p.startDay >= p.T.quitDay) continue;
      if (p.T.jewelsPerMonth && (day - p.startDay) % 30 === 0) {
        // 月の投げ銭を ¥1,000 ずつに分けて付ける（上限なし。G.jewelsForTip。0051 決定4）
        let month = 0;
        for (let yen = p.T.jewelsPerMonth * 100; yen > 0; yen -= 1000) month += G.jewelsForTip(Math.min(1000, yen));
        p.jewels += month;
        p.stats.jewelsGranted = (p.stats.jewelsGranted ?? 0) + month;
      }
      const times = p.T.checkins;
      for (let i = 0; i < times.length; i++) {
        if (p.rand() < p.T.miss) continue;
        const jitter = Math.floor((p.rand() - 0.5) * 40);
        const t = day * DAY + times[i] + jitter;
        const next = i + 1 < times.length ? times[i + 1] : DAY + times[0];
        events.push({ t, p, gap: next - times[i] });
      }
    }
    events.sort((a, b) => a.t - b.t);
    for (const e of events) {
      const before = e.p.coins;
      const soldBefore = e.p.stats.sold;
      checkin(w, e.p, e.t, day, e.gap);
      if (e.p.coins < 0 || e.p.jewels < 0) w.violations.push(`負の残高: ${e.p.id}`);
      for (const [k, v] of Object.entries(e.p.bag)) if (v < 0) w.violations.push(`負の持ち物: ${e.p.id} ${k}`);
      void before;
      void soldBefore;
    }
    daily.push({
      day,
      stoves: openStoves(w),
      coins: players.reduce((a, p) => a + p.coins, 0),
      listed: [...w.listings.values()].reduce((a, l) => a + l.reduce((b, x) => b + x.qty, 0), 0),
    });
  }
  audit(w, players, sc);
  return { name, sc, w, players, daily };
}

/* ------------------------------------------------------------ 帳尻 */

function audit(w, players, sc) {
  const coins = players.reduce((a, p) => a + p.coins, 0);
  const expect = w.ledger.starter + w.ledger.errand - w.ledger.recipes - w.ledger.fees;
  if (coins !== expect) w.violations.push(`コインがずれた: 手元 ${coins} / 帳簿 ${expect}`);

  const held = {};
  for (const p of players) for (const [k, v] of Object.entries(p.bag)) held[k] = (held[k] ?? 0) + v;
  for (const l of w.listings.values()) for (const x of l) held[w_keyOf(w, x)] = (held[w_keyOf(w, x)] ?? 0) + x.qty;
  for (const m of G.MATERIALS) {
    const k = G.materialKey(m.id);
    const expectM = (w.drawn[m.id] ?? 0) - (w.used[m.id] ?? 0);
    if ((held[k] ?? 0) !== expectM) w.violations.push(`素材がずれた: ${m.id} 手元 ${held[k] ?? 0} / 帳簿 ${expectM}`);
  }
  for (const r of G.GAME_RECIPES) {
    const k = G.dishKey(r.slug);
    const expectD = (w.made[r.slug] ?? 0) - (w.used[k] ?? 0);
    if ((held[k] ?? 0) !== expectD) w.violations.push(`料理がずれた: ${r.slug} 手元 ${held[k] ?? 0} / 帳簿 ${expectD}`);
  }

  // ひとりの稼ぎの天井: おつかいのお礼は「1時間あたりいちばん多い段」を休まず回した分を超えない
  const best = Math.max(...G.ERRAND_TIERS.map((x) => x.coins[1] / x.minutes));
  for (const p of players) {
    const days = Math.max(1, sc.days - p.startDay);
    const skipMin = p.stats.adsUsed * G.SKIP.adMinutes + p.stats.jewelsUsed * G.SKIP.jewelMinutes;
    const cap = best * (days * DAY + skipMin) + G.STARTER.coins;
    if (p.stats.errandCoins > cap) w.violations.push(`おつかいの稼ぎが天井を超えた: ${p.id}`);
  }
}

function w_keyOf(w, x) {
  for (const [k, l] of w.listings) if (l.includes(x)) return k;
  return "?";
}

/* ------------------------------------------------------------ 表にする */

const median = (xs) => {
  const s = xs.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b);
  if (!s.length) return null;
  return s[Math.floor(s.length / 2)];
};

export function summarize(res) {
  const { w, players, sc } = res;
  const byType = {};
  for (const p of players) (byType[p.type] ??= []).push(p);
  const rows = [];
  for (const [type, ps] of Object.entries(byType)) {
    const active = (p) => Math.max(1, Math.min(sc.days, p.startDay + (p.T.quitDay ?? sc.days)) - p.startDay);
    const allRecipes = ps.map((p) => {
      const ds = Object.values(p.stats.recipeDay);
      return ds.length === G.GAME_RECIPES.length ? Math.max(...ds) - p.startDay : null;
    });
    const catalog = ps.map((p) => (p.stats.catalogDay === null ? null : p.stats.catalogDay - p.startDay));
    rows.push({
      type,
      label: TYPES[type].label,
      n: ps.length,
      cardsPerDay: median(ps.map((p) => p.stats.cards / active(p))),
      coinsPerDay: median(ps.map((p) => p.stats.errandCoins / active(p))),
      soldPerDay: median(ps.map((p) => p.stats.sold / active(p))),
      cooksPerDay: median(ps.map((p) => p.stats.cooks / active(p))),
      recipes: median(ps.map((p) => p.recipes.size)),
      allRecipesDay: median(allRecipes),
      allRecipesShare: allRecipes.filter((x) => x !== null).length / ps.length,
      catalogDay: median(catalog),
      maxStars: median(ps.map((p) => Math.max(0, ...Object.values(p.cooked).map((c) => G.masteryStars(c))))),
      coinsLeft: median(ps.map((p) => p.coins)),
    });
  }
  return {
    name: res.name,
    label: sc.label,
    days: sc.days,
    players: players.length,
    stoves: w.stoveDay,
    plots: w.plotDay,
    trades: w.trades,
    ledger: w.ledger,
    violations: w.violations,
    rows,
  };
}

const f1 = (x) => (x === null || x === undefined ? "—" : Number.isInteger(x) ? String(x) : x.toFixed(1));

export function toMarkdown(s) {
  const out = [];
  out.push(`### ${s.label}（${s.players}人・${s.days}日）`);
  out.push("");
  out.push("| 型 | 人 | 札/日 | お礼/日 | 売れた/日 | 料理/日 | レシピ | 全レシピまで(日) | 図鑑を埋めるまで(日) | いちばんの星 | 残りコイン |");
  out.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const r of s.rows) {
    out.push(
      `| ${r.label} | ${r.n} | ${f1(r.cardsPerDay)} | ${f1(r.coinsPerDay)} | ${f1(r.soldPerDay)} | ${f1(r.cooksPerDay)} | ${f1(r.recipes)} | ${f1(r.allRecipesDay)}（${Math.round(r.allRecipesShare * 100)}%） | ${f1(r.catalogDay)} | ${f1(r.maxStars)} | ${f1(r.coinsLeft)} |`,
    );
  }
  out.push("");
  const st = G.STOVES.map((x) => `${x.id.replace("stove-", "")}口目 ${x.id in s.stoves ? s.stoves[x.id] + "日" : "—"}`).join("・");
  const pl = G.PLOTS.map((x) => `${x.name} ${x.id in s.plots ? s.plots[x.id] + "日" : "—"}`).join("・");
  out.push(`- かまど: ${st}`);
  out.push(`- 建物: ${pl}`);
  out.push(
    `- 市場の取引 ${s.trades} 回。コイン: はじめ ${s.ledger.starter} + お礼 ${s.ledger.errand} − レシピ ${s.ledger.recipes} − 手数料 ${s.ledger.fees}`,
  );
  out.push(`- 決まりを破ったところ: ${s.violations.length ? s.violations.slice(0, 5).join(" / ") : "なし"}`);
  return out.join("\n");
}

/* ------------------------------------------------------------ CLI */

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const names = args.filter((a) => !a.startsWith("--"));
  const list2 = names.length ? names : Object.keys(SCENARIOS);
  let bad = 0;
  const all = [];
  for (const name of list2) {
    if (!SCENARIOS[name]) {
      console.error(`筋書きが無い: ${name}`);
      process.exit(2);
    }
    const s = summarize(simulate(name));
    all.push(s);
    if (s.violations.length) bad++;
    if (!json) console.log(toMarkdown(s) + "\n");
  }
  if (json) console.log(JSON.stringify(all, null, 2));
  process.exit(bad ? 1 : 0);
}
