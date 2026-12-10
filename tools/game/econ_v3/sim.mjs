/**
 * **経済の見直し（#1685）の試算の本体。** 1つの島の何人かを、何十日ぶん「ログインした回の中で」動かす。
 *
 * 第2版の試算（`tools/game/econ_sim.mjs`）との違い:
 * - 遊ぶ人は「1日のログイン回数」「1回の滞在の分」「趣味の好み」「金策の重さ」「売り買いするか」「施設を使う割合」
 *   「共同クエストに合わせる割合」を**別々の変数**で持つ（依頼 5章）
 * - 1回のログインの中で時間が進む。短い作物・短い冒険・1分未満の料理は、その回の中で何度も回る
 * - 何もできずに待っている秒（手持ち無沙汰）・材料かコインが足りずに作れなかった回（行動不能）を数える
 *
 * 値（値段・時間・経験値）は案（`models.mjs`）から、顔ぶれは `content.mjs` から読む。乱数は種つき。
 */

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

const DAY = 1440;
const HOB = ["cook", "farm", "errand", "pet"];
const DISCOVERY_XP = 50;

/**
 * 遊ぶ人の型。どれも独立の変数の組み合わせ（依頼 5章）:
 * - `logins` 1日のログイン回数・`minutes` 1回の滞在（分）→ 1日の総プレイ時間はその積
 * - `pref` 能動の時間を料理と畑にどう分けるか（`only` はその趣味だけ）
 * - `money` 金策効率を重視する度合い（0〜1。1 は儲けの率だけで選ぶ）
 * - `buy` 素材を売店・市場で買うか・`market` 余りを市場に出すか
 * - `facility` 開いている施設のうち使う割合・`quest` 共同クエストの中身に合わせる割合・`miss` その回を休む確率
 * - `focus` 滞在のうち、料理・畑・冒険の手を動かす割合（残りは歩く・話す・飾るなど。仮定）
 */
export const TYPES = {
  light: { label: "ライト（10分×2回）", logins: 2, minutes: 10, money: 0.3, buy: true, market: true, facility: 1, quest: 0.5, focus: 0.7, miss: 0.1 },
  regular: { label: "ふつう（20分×3回）", logins: 3, minutes: 20, money: 0.4, buy: true, market: true, facility: 1, quest: 0.5, focus: 0.7, miss: 0.1 },
  heavy: { label: "やり込み（90分×2回）", logins: 2, minutes: 90, money: 0.5, buy: true, market: true, facility: 1, quest: 0.8, focus: 0.75, miss: 0.05 },
  checkin: { label: "のぞくだけ（3分×5回）", logins: 5, minutes: 3, money: 0.3, buy: true, market: true, facility: 1, quest: 0.5, focus: 0.9, miss: 0.1 },
  cookOnly: { label: "料理専門（20分×3回）", logins: 3, minutes: 20, money: 0.4, buy: true, market: true, facility: 1, quest: 0.5, focus: 0.75, miss: 0.1, only: "cook" },
  farmOnly: { label: "園芸専門（20分×3回）", logins: 3, minutes: 20, money: 0.4, buy: false, market: true, facility: 1, quest: 0.5, focus: 0.7, miss: 0.1, only: "farm" },
  errandOnly: { label: "冒険専門（3分×4回）", logins: 4, minutes: 3, money: 0.4, buy: false, market: true, facility: 1, quest: 0.5, focus: 0.9, miss: 0.1, only: "errand" },
  maximizer: { label: "金策最優先（40分×3回）", logins: 3, minutes: 40, money: 1, buy: true, market: true, facility: 1, quest: 0, focus: 0.9, miss: 0.05 },
  newbie: { label: "はじめて（10分×2回・3日でやめる）", logins: 2, minutes: 10, money: 0.3, buy: true, market: true, facility: 1, quest: 0.3, focus: 0.6, miss: 0.2, quitDay: 3 },
};

/** ログインの時刻（分）。回数ごとの並び */
const SCHEDULE = {
  1: [21 * 60],
  2: [8 * 60, 21 * 60 + 30],
  3: [8 * 60, 12 * 60 + 30, 21 * 60],
  4: [8 * 60, 12 * 60, 18 * 60, 22 * 60],
  5: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60],
};

function levelOf(levelXp, max, xp) {
  let lv = 1;
  for (let i = 1; i < levelXp.length && i < max; i++) if (xp >= levelXp[i]) lv = i + 1;
  return lv;
}

/**
 * 1つの島を回す。`mix` は型 → 人数、`days` は日数、`opt.market` を false にすると市場が無い島。
 * 返すのは、人ごとの記録と島の記録（数だけ）
 */
export function simulate(content, M, mix, days, seed, opt = {}) {
  const r = rng(seed);
  const matIds = content.materials.map((m) => m.id);
  const deck = [];
  for (const m of content.materials) for (let i = 0; i < m.cards; i++) deck.push(m.id);
  const recipeIds = Object.keys(M.recipes);
  const cropIds = Object.keys(M.crops);
  const people = Object.values(mix).reduce((a, b) => a + b, 0);
  const marketOn = opt.market !== false && people > 1;

  /* ---------------- 島 */
  const island = {
    open: { stove: 1, field: 1, hen: 1 },
    openDay: {},
    tally: { dish: 0, crop: 0, errand: 0, dishBy: {}, cropBy: {}, errandBy: {} },
    active: [],
    placed: 0,
    lastPlace: -99,
    done: [],
    listings: new Map(),
    listed: 0,
    filled: 0,
    expired: 0,
    buyWanted: 0,
    buyMarket: 0,
  };
  const facilities = content.facilities.filter((f) => f.needs);
  const tallyOf = (n, t) => (n.kind === "dish" ? (n.slug ? t.dishBy[n.slug] ?? 0 : t.dish) : n.kind === "crop" ? (n.crop ? t.cropBy[n.crop] ?? 0 : t.crop) : n.tier ? t.errandBy[n.tier] ?? 0 : t.errand);

  /* ---------------- 人 */
  const players = [];
  for (const [type, n] of Object.entries(mix)) {
    for (let i = 0; i < n; i++) {
      const T = TYPES[type];
      players.push({
        type,
        T,
        coins: content.starter.coins,
        bag: Object.fromEntries(matIds.map((id) => [id, 0])),
        dishes: {},
        recipes: new Set(recipeIds.filter((s) => M.recipes[s].price === 0)),
        seedsOnce: new Set(cropIds.filter((c) => (M.crops[c].seedOnce ?? 0) === 0)),
        xp: { cook: 0, farm: 0, errand: 0, pet: 0 },
        found: new Set(),
        pets: [],
        petFull: 100,
        sick: false,
        rares: {},
        hens: [],
        plots: [],
        stoves: [],
        soldToday: {},
        toStall: {},
        day: -1,
        stall: { buy: 0, sell: 0, coins: 0 },
        rec: {
          lvDay: {},
          allRecipes: null,
          allCrops: null,
          petAfford: {},
          petBuy: {},
          raresAll: null,
          earn: { errand: 0, dish: 0, mat: 0, market: 0, rare: 0 },
          spend: { stall: 0, market: 0, seed: 0, seedBag: 0, recipe: 0, pet: 0, heal: 0 },
          fee: 0,
          matIn: { errand: 0, farm: 0 },
          playSec: 0,
          loopSec: 0,
          opSec: 0,
          cookOpSec: 0,
          cookXpRaw: 0,
          idleSec: 0,
          actions: 0,
          logins: 0,
          wantCook: 0,
          blocked: 0,
          cookSessions: 0,
          blockedSessions: 0,
          profitBy: {},
          cookedBy: {},
          harvestBy: {},
          early: { sessions: 0, empty: 0 },
          dishes: 0,
          days: 0,
          harvests: 0,
          errands: 0,
        },
      });
      players[players.length - 1].bag.flour += content.starter.bag.flour;
    }
  }

  /** 趣味ごとの必要経験値（案が `levelXpBy` で趣味ごとに曲線を持てる） */
  const lv = (p, h) => levelOf(M.levelXpBy?.[h] ?? M.levelXp, content.hobbies[h], p.xp[h]);
  /** 現行の時短（レベルで待ちが縮む）。新しい案は null */
  const speed = (p, h) => (M.speedup ? 1 - (M.speedup[h][lv(p, h) - 1] ?? 0) : 1);
  const addXp = (p, h, n, dayNo) => {
    if (M.xpDayCap) {
      p.xpDay ??= {};
      const k = `${dayNo}:${h}`;
      const used = p.xpDay[k] ?? 0;
      n = Math.max(0, Math.min(n, M.xpDayCap - used));
      p.xpDay[k] = used + n;
    }
    const before = lv(p, h);
    p.xp[h] += n;
    const after = lv(p, h);
    if (after > before) for (let L = before + 1; L <= after; L++) p.rec.lvDay[`${h}${L}`] ??= dayNo;
  };
  const discover = (p, key, h, dayNo) => {
    if (p.found.has(key)) return;
    p.found.add(key);
    addXp(p, h, DISCOVERY_XP, dayNo);
  };

  /* 売店の1日の上限（無い案は通す） */
  const stallCan = (p, kind, n, coins = 0) => {
    const c = M.stall.caps;
    if (!c) return n;
    if (kind === "buy") return Math.max(0, Math.min(n, c.buy - p.stall.buy));
    let k = Math.max(0, Math.min(n, c.sell - p.stall.sell));
    if (coins > 0) k = Math.min(k, Math.floor(Math.max(0, c.coins - p.stall.coins) / coins));
    return k;
  };
  const dishPrice = (p, slug) => {
    const base = M.recipes[slug].sell;
    const d = M.stall.decay;
    if (!d) return base;
    return Math.max(1, Math.round(base * Math.max(d.floor, 1 - d.perUnit * Math.max(0, (p.soldToday[slug] ?? 0) - (d.free ?? 0)))));
  };

  /* 市場: いちばん安い出品から買う（自分の出品は買わない） */
  const marketTake = (buyer, id, n) => {
    const L = island.listings.get(id);
    if (!L || !marketOn) return 0;
    let got = 0;
    for (const x of L) {
      if (got >= n) break;
      if (x.seller === buyer || x.qty <= 0) continue;
      const k = Math.min(n - got, x.qty);
      const cost = k * x.price;
      if (buyer.coins < cost) break;
      buyer.coins -= cost;
      buyer.rec.spend.market += cost;
      x.qty -= k;
      got += k;
      const fee = Math.round(cost * M.market.fee);
      x.seller.coins += cost - fee;
      x.seller.rec.earn.market += cost - fee;
      x.seller.rec.fee += fee;
      island.filled += k;
    }
    island.listings.set(
      id,
      L.filter((x) => x.qty > 0),
    );
    return got;
  };

  /* 足りない材料を買う（市場 → 売店）。買えた分だけ true */
  const buyFor = (p, slug, want) => {
    const uses = M.recipes[slug].uses;
    /* 払える皿数ぶんだけ、まとめて買う（片方の材料だけ買って作れずに売り戻す損を、遊ぶ人はしない） */
    const costFor = (k) => Object.entries(uses).reduce((a, [id, n]) => a + Math.max(0, n * k - p.bag[id]) * M.material[id].buy, 0);
    const onMarket = (id) => (marketOn ? (island.listings.get(id) ?? []).reduce((a, x) => a + (x.seller === p ? 0 : x.qty), 0) : 0);
    const capOk = (k) => !M.stall.caps || Object.entries(uses).reduce((a, [id, n]) => a + Math.max(0, Math.max(0, n * k - p.bag[id]) - onMarket(id)), 0) <= Math.max(0, M.stall.caps.buy - p.stall.buy);
    let times = want;
    while (times > 0 && (costFor(times) > p.coins || !capOk(times))) times--;
    if (times <= 0) return false;
    for (const [id, n] of Object.entries(uses)) {
      let need = n * times - p.bag[id];
      if (need <= 0) continue;
      island.buyWanted += need;
      const m = marketTake(p, id, need);
      island.buyMarket += m;
      p.bag[id] += m;
      need -= m;
      if (need <= 0) continue;
      const price = M.material[id].buy;
      const k = Math.min(stallCan(p, "buy", need), Math.floor(p.coins / price));
      if (k > 0) {
        p.coins -= k * price;
        p.rec.spend.stall += k * price;
        p.stall.buy += k;
        p.bag[id] += k;
        need -= k;
      }
      if (need > 0) return false;
    }
    return true;
  };
  /** そろうまで作れる回数（自分の袋だけで） */
  const canMake = (p, slug) => {
    let k = Infinity;
    for (const [id, n] of Object.entries(M.recipes[slug].uses)) k = Math.min(k, Math.floor(p.bag[id] / n));
    return k;
  };
  /**
   * 材料の元値。材料を買う人は、袋の中のぶんも「買い直す値段」で数える（使えば買い足すことになる）。
   * 買わない人は、袋のぶんを売店の買い取りで数える（使わなければ売れた値段）
   */
  const costOf = (p, slug) => {
    let c = 0;
    for (const [id, n] of Object.entries(M.recipes[slug].uses)) {
      const own = Math.min(n, p.bag[id]);
      c += own * (p.T.buy ? M.material[id].buy : M.material[id].sell) + (n - own) * M.material[id].buy;
    }
    return c;
  };

  const questWants = () => {
    const w = { dish: new Set(), crop: new Set(), errand: new Set() };
    for (const a of island.active) for (const n of a.needs) if (tallyOf(n, island.tally) - (a.snap[needKey(n)] ?? 0) < a.goal[needKey(n)]) {
      if (n.kind === "dish" && n.slug) w.dish.add(n.slug);
      if (n.kind === "crop" && n.crop) w.crop.add(n.crop);
      if (n.kind === "errand" && n.tier) w.errand.add(n.tier);
    }
    return w;
  };

  /* ---------------- 受け取る（冒険・畑・待つ料理） */
  const collect = (p, now, dayNo) => {
    let acts = 0;
    for (let i = 0; i < p.hens.length; i++) {
      const h = p.hens[i];
      if (!h || h.end > now) continue;
      const t = M.errands.find((e) => e.id === h.tier);
      for (let c = 0; c < t.cards; c++) {
        const id = deck[Math.floor(r() * deck.length)];
        p.bag[id]++;
        p.rec.matIn.errand += M.material[id].value;
      }
      const coins = t.coins[0] + Math.floor(r() * (t.coins[1] - t.coins[0] + 1));
      p.coins += coins;
      p.rec.earn.errand += coins;
      addXp(p, "errand", t.xp, dayNo);
      if (r() < t.rare) {
        const id = content.rares[Math.floor(r() * content.rares.length)];
        if (!p.rares[id]) discover(p, `rare:${id}`, "errand", dayNo);
        p.rares[id] = (p.rares[id] ?? 0) + 1;
        if (p.rec.raresAll === null && content.rares.every((x) => p.rares[x])) p.rec.raresAll = dayNo;
      }
      island.tally.errand++;
      island.tally.errandBy[t.id] = (island.tally.errandBy[t.id] ?? 0) + 1;
      p.rec.errands++;
      p.hens[i] = null;
      acts++;
    }
    for (let i = 0; i < p.plots.length; i++) {
      const x = p.plots[i];
      if (!x || x.end > now) continue;
      const c = M.crops[x.crop];
      p.bag[x.crop] += c.yield;
      p.rec.matIn.farm += c.yield * M.material[x.crop].value;
      addXp(p, "farm", c.xp, dayNo);
      discover(p, `crop:${x.crop}`, "farm", dayNo);
      island.tally.crop += c.yield;
      island.tally.cropBy[x.crop] = (island.tally.cropBy[x.crop] ?? 0) + c.yield;
      p.rec.harvestBy[x.crop] = (p.rec.harvestBy[x.crop] ?? 0) + 1;
      p.rec.harvests++;
      p.plots[i] = null;
      acts++;
    }
    for (let i = 0; i < p.stoves.length; i++) {
      const s = p.stoves[i];
      if (!s || s.end > now) continue;
      finishDish(p, s.slug, dayNo, s.cost);
      p.stoves[i] = null;
      acts++;
    }
    p.rec.opSec += acts * 2;
    return acts;
  };

  /** 1皿の経験値（格下のレシピは減る） */
  const xpOf = (p, R) => (M.xpGap ? Math.max(1, Math.round(R.xp * Math.max(M.xpGap.floor, 1 - M.xpGap.step * Math.max(0, lv(p, "cook") - R.level)))) : R.xp);

  const finishDish = (p, slug, dayNo, cost) => {
    const R = M.recipes[slug];
    p.dishes[slug] = (p.dishes[slug] ?? 0) + 1;
    p.rec.cookXpRaw += xpOf(p, R);
    addXp(p, "cook", xpOf(p, R), dayNo);
    discover(p, `dish:${slug}`, "cook", dayNo);
    island.tally.dish++;
    island.tally.dishBy[slug] = (island.tally.dishBy[slug] ?? 0) + 1;
    p.rec.cookedBy[slug] = (p.rec.cookedBy[slug] ?? 0) + 1;
    p.rec.profitBy[slug] = (p.rec.profitBy[slug] ?? 0) + (R.sell - cost);
    p.rec.dishes++;
  };

  /* ---------------- 冒険に出す */
  const errandFor = (p, remainMin, gapMin, wants) => {
    const open = M.errands.filter((e) => lv(p, "errand") >= e.level);
    if (!open.length) return null;
    const q = wants && r() < p.T.quest ? open.find((e) => wants.errand.has(e.id) && e.min <= Math.max(remainMin, gapMin)) : null;
    if (q) return q;
    const inSession = open.filter((e) => e.min <= remainMin);
    if (inSession.length) return inSession.reduce((a, b) => (b.cards / b.min > a.cards / a.min ? b : a));
    const fits = open.filter((e) => e.min <= gapMin);
    if (fits.length) return fits.reduce((a, b) => (b.cards > a.cards ? b : a));
    return open.reduce((a, b) => (b.min < a.min ? b : a));
  };
  const cropFor = (p, remainMin, gapMin, wants) => {
    const open = cropIds.filter((c) => lv(p, "farm") >= M.crops[c].level && p.seedsOnce.has(c));
    if (!open.length) return null;
    const profit = (c) => M.crops[c].yield * M.material[c].sell - M.crops[c].seed;
    const ok = open.filter((c) => p.coins >= M.crops[c].seed);
    if (!ok.length) return null;
    const q = wants && r() < p.T.quest ? ok.find((c) => wants.crop.has(c) && M.crops[c].growMin <= Math.max(remainMin, gapMin)) : null;
    if (q) return q;
    const inSession = ok.filter((c) => M.crops[c].growMin <= remainMin);
    if (inSession.length) return inSession.reduce((a, b) => (profit(b) / M.crops[b].growMin > profit(a) / M.crops[a].growMin ? b : a));
    const fits = ok.filter((c) => M.crops[c].growMin <= gapMin);
    if (fits.length) return fits.reduce((a, b) => (profit(b) > profit(a) ? b : a));
    return ok.reduce((a, b) => (M.crops[b].growMin < M.crops[a].growMin ? b : a));
  };

  /* ---------------- 料理を選ぶ（能動）。返すのは slug（作れないなら null）。`wanted` は作りたかったか */
  const pickDish = (p, wants) => {
    let best = null;
    let bestScore = -Infinity;
    for (const slug of p.recipes) {
      const R = M.recipes[slug];
      const own = canMake(p, slug) >= 1;
      if (!own && !p.T.buy) continue;
      const cost = costOf(p, slug);
      if (!own) {
        let need = 0;
        for (const [id, n] of Object.entries(R.uses)) need += Math.max(0, n - p.bag[id]) * M.material[id].buy;
        if (need > p.coins) continue;
      }
      const sec = Math.max(R.wallSec / Math.max(1, p.stovesN), R.attnSec);
      const gain = dishPrice(p, slug) - cost;
      /* 材料を買い足して損の出る皿は、手元が少ないうちは作らない（材料が買えなくなる行き詰まりを、遊ぶ人は避ける）。
         手持ちの材料だけで作れるなら、損でも経験値と図鑑のために作る（いまの仕様で、売るより安い料理を作るのと同じ） */
      if (gain < 0 && !own && p.coins < 2000) continue;
      const profit = gain / sec;
      const xp = xpOf(p, R) / sec;
      let s = p.T.money * profit + (1 - p.T.money) * xp * 3;
      /* 共同クエストの料理は、参加の度合いに応じて優先する。ただし同じ料理の値が下がり始めたら（その日の満額の皿数を
         超えたら）優先をやめる（損をしてまで島のために作り続ける人は少ない、という仮定） */
      if (wants && wants.dish.has(slug) && dishPrice(p, slug) >= M.recipes[slug].sell) s += 2 * (1 - p.T.money) * (p.T.quest ?? 0.5);
      if (!own) s -= 0.05;
      if (s > bestScore) {
        bestScore = s;
        best = slug;
      }
    }
    return best;
  };

  /* ---------------- 1回のログイン */
  const session = (p, dayNo, startMin, L, gapMin) => {
    const startAbs = dayNo * DAY + startMin;
    /* 滞在のうち手を動かす時間（残りは歩く・話す。仮定 `focus`）。手持ち無沙汰はこの時間の中で数える */
    const endSec = Math.round(L * 60 * (p.T.focus ?? 1));
    let t = 0;
    let idle = 0;
    let acts = 0;
    const now = () => startAbs + t / 60;
    const wants = questWants();
    const only = p.T.only;
    const doCook = !only || only === "cook";
    const doFarm = !only || only === "farm";
    const doErrand = !only || only === "errand";
    p.stovesN = Math.max(1, Math.round(island.open.stove * p.T.facility));
    const nHen = Math.max(1, Math.round(island.open.hen * p.T.facility));
    const nField = Math.max(1, Math.round(island.open.field * p.T.facility));
    while (p.hens.length < nHen) p.hens.push(null);
    while (p.plots.length < nField) p.plots.push(null);
    while (p.stoves.length < p.stovesN) p.stoves.push(null);
    const early = dayNo < 3;
    const dishesBefore = p.rec.dishes + p.stoves.filter(Boolean).length;
    const blockedBefore = p.rec.blocked;
    let firstUseful = null;

    for (let guard = 0; guard < 5000 && t < endSec; guard++) {
      const nowMin = now();
      const remain = (endSec - t) / 60;
      let a = collect(p, nowMin, dayNo);
      /* 冒険 */
      if (doErrand) {
        for (let i = 0; i < p.hens.length; i++) {
          if (p.hens[i]) continue;
          const e = errandFor(p, remain, remain + gapMin, wants);
          if (!e) break;
          p.hens[i] = { tier: e.id, end: nowMin + e.min * speed(p, "errand") };
          t += 3;
          p.rec.opSec += 3;
          a++;
        }
      }
      /* 畑 */
      if (doFarm) {
        for (let i = 0; i < p.plots.length; i++) {
          if (p.plots[i]) continue;
          const c = cropFor(p, remain, remain + gapMin, wants);
          if (!c) break;
          p.coins -= M.crops[c].seed;
          p.rec.spend.seed += M.crops[c].seed;
          p.plots[i] = { crop: c, end: nowMin + M.crops[c].growMin * speed(p, "farm") };
          t += M.crops[c].attnSec;
          p.rec.opSec += M.crops[c].attnSec;
          a++;
        }
      }
      /* 料理 */
      let cooked = false;
      if (doCook) {
        const passive = Object.values(M.recipes).some((x) => x.waitMin > 0);
        if (passive) {
          for (let i = 0; i < p.stoves.length; i++) {
            if (p.stoves[i]) continue;
            const slug = pickDish(p, wants);
            p.rec.wantCook++;
            if (!slug) {
              p.rec.blocked++;
              break;
            }
            if (canMake(p, slug) < 1 && !buyFor(p, slug, 1)) {
              p.rec.blocked++;
              break;
            }
            const cost = costOf(p, slug);
            for (const [id, n] of Object.entries(M.recipes[slug].uses)) p.bag[id] -= n;
            p.stoves[i] = { slug, end: nowMin + M.recipes[slug].waitMin * speed(p, "cook"), cost };
            t += M.recipes[slug].attnSec;
            p.rec.opSec += M.recipes[slug].attnSec;
            p.rec.cookOpSec += M.recipes[slug].attnSec;
            a++;
          }
        } else if (t < endSec) {
          const slug = pickDish(p, wants);
          p.rec.wantCook++;
          if (!slug) p.rec.blocked++;
          else {
            const R = M.recipes[slug];
            const sec = Math.max(R.wallSec / p.stovesN, R.attnSec);
            const room = Math.floor((endSec - t) / sec);
            if (room >= 1) {
              let k = Math.min(room, M.stall.decay ? 1 : 8);
              const ownK = canMake(p, slug);
              if (ownK < k) {
                buyFor(p, slug, k);
                k = Math.min(k, canMake(p, slug));
              }
              if (k < 1) p.rec.blocked++;
              for (let j = 0; j < k; j++) {
                const cost = costOf(p, slug);
                for (const [id, n] of Object.entries(R.uses)) p.bag[id] -= n;
                finishDish(p, slug, dayNo, cost);
                t += sec;
                p.rec.opSec += R.attnSec;
                p.rec.cookOpSec += R.attnSec;
                a++;
                cooked = true;
              }
              if (k > 0) sellDishes(p);
            }
          }
        }
      }
      acts += a;
      if (a > 0 && firstUseful === null) firstUseful = t;
      if (cooked) continue;
      /* できることが無い: この回の中で次に終わるもの（冒険・畑）まで待つ。無ければ残りは手持ち無沙汰 */
      let next = Infinity;
      for (const h of p.hens) if (h) next = Math.min(next, h.end);
      for (const x of p.plots) if (x) next = Math.min(next, x.end);
      for (const s of p.stoves) if (s) next = Math.min(next, s.end);
      const waitSec = (next - now()) * 60;
      if (next === Infinity || t + waitSec > endSec) {
        idle += endSec - t;
        t = endSec;
        break;
      }
      idle += Math.max(0, waitSec);
      t += Math.max(1, waitSec);
    }
    if (p.lastDay !== dayNo) p.rec.days++;
    p.lastDay = dayNo;
    if (doCook) {
      p.rec.cookSessions++;
      const made = p.rec.dishes + p.stoves.filter(Boolean).length - dishesBefore;
      if (made <= 0 && p.rec.blocked > blockedBefore) p.rec.blockedSessions++;
    }
    p.rec.playSec += L * 60;
    p.rec.loopSec += endSec;
    p.rec.idleSec += Math.min(idle, endSec);
    p.rec.actions += acts;
    p.rec.logins++;
    if (early) {
      p.rec.early.sessions++;
      if (acts === 0) p.rec.early.empty++;
    }
    afterSession(p, dayNo, L, wants);
  };

  /** 料理を売店に売る（ペットのご飯に2皿残す）。ログインの中でも、作ったらその場で売る（コインを材料に回す） */
  const sellDishes = (p) => {
    let keep = p.pets.length ? 2 : 0;
    for (const slug of Object.keys(p.dishes)) {
      let n = p.dishes[slug];
      if (keep > 0) {
        const k = Math.min(keep, n);
        keep -= k;
        n -= k;
      }
      while (n > 0) {
        const price = dishPrice(p, slug);
        const k = stallCan(p, "sell", 1, price);
        if (k < 1) break;
        p.coins += price;
        p.rec.earn.dish += price;
        p.stall.sell++;
        p.stall.coins += price;
        p.soldToday[slug] = (p.soldToday[slug] ?? 0) + 1;
        p.dishes[slug]--;
        n--;
      }
    }
  };

  /* 売る・買う・ペット（ログインの終わり） */
  const afterSession = (p, dayNo, L, wants) => {
    /* ペット: 歩いた距離で満腹度が減る（滞在の3割を歩く）。75 以下ならご飯（作った料理）。0 で病気 */
    if (p.pets.length) {
      const units = content.walkSpeed * L * 60 * 0.3;
      p.petFull = Math.max(0, p.petFull - units / content.pet.perUnits);
      while (p.petFull <= content.pet.feedAt) {
        const slug = Object.keys(p.dishes).find((s) => p.dishes[s] > 0);
        if (!slug) break;
        p.dishes[slug]--;
        p.petFull = Math.min(100, p.petFull + content.pet.feedGain);
        addXp(p, "pet", M.recipes[slug].petXp, dayNo);
      }
      if (p.petFull <= 0 && !p.sick) p.sick = true;
      if (p.sick) {
        const price = M.petPrice[p.pets[p.pets.length - 1]];
        const heal = Math.round(price * content.pet.healRate);
        if (p.coins >= heal) {
          p.coins -= heal;
          p.rec.spend.heal += heal;
          p.sick = false;
          p.petFull = content.pet.healFull;
        }
      }
    }
    sellDishes(p);
    /* 素材の余り: 作る人は 8 個ずつ残す。市場に出す（売れ残りは 72 時間で戻る）か、売店へ */
    const keepMat = p.T.only && p.T.only !== "cook" ? 0 : 8;
    for (const id of matIds) {
      const extra = p.bag[id] - keepMat;
      if (extra <= 0) continue;
      if (marketOn && p.T.market && !p.toStall[id]) {
        const L2 = island.listings.get(id) ?? [];
        L2.push({ seller: p, price: M.material[id].value, qty: extra, until: dayNo + 3 });
        island.listings.set(id, L2);
        island.listed += extra;
        p.bag[id] -= extra;
      } else {
        const price = M.material[id].sell;
        const k = stallCan(p, "sell", extra, price);
        if (k > 0) {
          p.coins += k * price;
          p.rec.earn.mat += k * price;
          p.stall.sell += k;
          p.stall.coins += k * price;
          p.bag[id] -= k;
        }
        if (p.bag[id] <= keepMat) p.toStall[id] = false;
      }
    }
    /* めずらしい品: 1つ残して、ダブりをシステムに売る */
    if (M.rareSell) {
      for (const id of Object.keys(p.rares)) {
        const extra = p.rares[id] - 1;
        if (extra > 0) {
          p.coins += extra * M.rareSell;
          p.rec.earn.rare += extra * M.rareSell;
          p.rares[id] = 1;
        }
      }
    }
    /* 買う: ペット（いちばん安い持っていない子＋次のレシピに届いたら先に）→ レシピ → 種の袋（現行の案だけ）。
       手元に「材料を買い直すぶん」（reserve）は残す（全部を使って材料が買えなくなる行き詰まりを、遊ぶ人は避ける） */
    const reserve = p.T.only === "cook" || p.T.buy ? 150 : 0;
    const nextPet = content.pets.find((x) => !p.pets.includes(x.id));
    const nextRecipe = Object.keys(M.recipes)
      .filter((s) => !p.recipes.has(s) && lv(p, "cook") >= M.recipes[s].level)
      .sort((a, b) => M.recipes[a].price - M.recipes[b].price)[0];
    /* 買えた日（手持ちが値段に届いた日）は型を問わず数える。買うのは、ご飯を作る人だけ（専門の人は買わない仮定） */
    for (const x of content.pets) if (p.rec.petAfford[x.id] === undefined && p.coins >= M.petPrice[x.id]) p.rec.petAfford[x.id] = dayNo;
    if (nextPet && !p.T.only) {
      const price = M.petPrice[nextPet.id];
      const petLvOk = lv(p, "pet") >= nextPet.level || p.pets.length === 0;
      if (petLvOk && p.coins >= price + reserve + (nextRecipe ? M.recipes[nextRecipe].price : 0)) {
        p.coins -= price;
        p.rec.spend.pet += price;
        p.pets.push(nextPet.id);
        p.rec.petBuy[nextPet.id] = dayNo;
      }
    }
    if (nextRecipe && (!p.T.only || p.T.only === "cook") && p.coins >= M.recipes[nextRecipe].price + reserve) {
      p.coins -= M.recipes[nextRecipe].price;
      p.rec.spend.recipe += M.recipes[nextRecipe].price;
      p.recipes.add(nextRecipe);
    }
    if (p.rec.allRecipes === null && recipeIds.every((s) => p.recipes.has(s))) p.rec.allRecipes = dayNo;
    for (const c of cropIds) {
      if (p.seedsOnce.has(c) || lv(p, "farm") < M.crops[c].level) continue;
      const price = M.crops[c].seedOnce;
      if ((!p.T.only || p.T.only === "farm") && p.coins >= price) {
        p.coins -= price;
        p.rec.spend.seedBag += price;
        p.seedsOnce.add(c);
      }
    }
    if (p.rec.allCrops === null && cropIds.every((c) => p.seedsOnce.has(c) && lv(p, "farm") >= M.crops[c].level)) p.rec.allCrops = dayNo;
  };

  /* ---------------- 日を回す */
  const order = [];
  for (const p of players) {
    const times = SCHEDULE[p.T.logins] ?? SCHEDULE[3];
    order.push({ p, times });
  }
  for (let dayNo = 0; dayNo < days; dayNo++) {
    for (const p of players) {
      p.stall = { buy: 0, sell: 0, coins: 0 };
      p.soldToday = {};
    }
    /* その日のログインを時刻順に並べる（島の中で順に動く） */
    const ev = [];
    for (const { p, times } of order) {
      if (p.T.quitDay !== undefined && dayNo >= p.T.quitDay) continue;
      times.forEach((m, i) => {
        if (r() < p.T.miss) return;
        const jitter = Math.round((r() - 0.5) * 60);
        const nextGap = i + 1 < times.length ? times[i + 1] - m : DAY - m + times[0];
        ev.push({ p, at: Math.max(0, Math.min(DAY - 1, m + jitter)), gap: Math.max(10, nextGap - p.T.minutes) });
      });
    }
    ev.sort((a, b) => a.at - b.at);
    for (const e of ev) session(e.p, dayNo, e.at, e.p.T.minutes, e.gap);
    /* 市場の売れ残りを戻す */
    for (const [id, L] of island.listings) {
      const keepL = [];
      for (const x of L) {
        /* 売れ残りは手元に戻り、次のログインでは売店に売る（同じ品を出し直し続けない） */
        if (x.until <= dayNo) {
          x.seller.bag[id] += x.qty;
          x.seller.toStall[id] = true;
          island.expired += x.qty;
        } else keepL.push(x);
      }
      island.listings.set(id, keepL);
    }
    /* 島: 施設と名所 */
    stepIsland(dayNo);
  }

  function stepIsland(dayNo) {
    for (const f of facilities) {
      if (island.openDay[f.id] !== undefined) continue;
      const ok = f.needs.every((n) => tallyOf(n, island.tally) >= n.count);
      if (ok) {
        island.openDay[f.id] = dayNo;
        island.open[f.kind]++;
      }
    }
    /* 量の人数は「直近7日に遊んだ人」（現行の G-93 と同じ数え方） */
    const activeN = Math.max(1, players.filter((p) => p.lastDay !== undefined && dayNo - p.lastDay < content.quest.activeDays).length);
    /* 案ごとの量の掛け（数なら全部に、{ dish, crop, errand } なら種類ごとに） */
    const mulOf = (n) => (typeof M.questMul === "object" && M.questMul ? M.questMul[n.kind] ?? 1 : M.questMul ?? 1);
    const goalOf = (n) => Math.max(1, Math.ceil(n.count * content.questScale(activeN) * mulOf(n)));
    for (const a of island.active) {
      if (a.done !== null) continue;
      if (a.needs.every((n) => tallyOf(n, island.tally) - (a.snap[needKey(n)] ?? 0) >= a.goal[needKey(n)])) {
        a.done = dayNo;
        island.done.push({ id: a.id, stars: a.stars, placed: a.placedDay, done: dayNo });
      }
    }
    island.active = island.active.filter((a) => a.done === null);
    if (island.active.length < content.quest.maxBuilding && island.placed < content.plots.length && dayNo - island.lastPlace >= content.quest.placeEveryDays) {
      const P = content.plots[island.placed++];
      const snap = {};
      const goal = {};
      for (const n of P.needs) {
        snap[needKey(n)] = tallyOf(n, island.tally);
        goal[needKey(n)] = goalOf(n);
      }
      island.active.push({ id: P.id, stars: P.stars, needs: P.needs, snap, goal, placedDay: dayNo, done: null });
      island.lastPlace = dayNo;
    }
  }

  return {
    players: players.map((p) => ({ type: p.type, rec: p.rec, coins: p.coins, xp: { ...p.xp }, pets: p.pets.length, recipes: p.recipes.size })),
    island: { openDay: island.openDay, done: island.done, placed: island.placed, listed: island.listed, filled: island.filled, expired: island.expired, buyWanted: island.buyWanted, buyMarket: island.buyMarket, people, tally: { dish: island.tally.dish, crop: island.tally.crop, errand: island.tally.errand } },
  };
}

function needKey(n) {
  return `${n.kind}:${n.slug ?? n.crop ?? n.tier ?? "*"}`;
}
