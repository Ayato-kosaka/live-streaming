/**
 * **畑と肥料を入れた島の経済の試算**（決定の記録 0060）。`tools/game/econ_sim.mjs` の `farm` の筋書きから呼ぶ。
 *
 *   node --no-warnings tools/game/econ_sim.mjs farm          # 表を出す（帯を外れたら 1）
 *   node --no-warnings tools/game/econ_sim.mjs farm --json
 *
 * 決まりは `site/content/game.ts` をそのまま読む（写しを持たない）。オーナーが心配した
 * 「小麦を大量に植える → パン → 売る」を全力で回す人・園芸だけの人・冒険だけの人・混ぜる人を同じ島に置き、
 * 週ごとに **島のコインの総量・素材と料理の市場の値段・1日あたりの稼ぎ** を出す。
 *
 * ## 帯（インフレの印。`FARM_BANDS`）
 *
 * - コインの総量の伸び: 1人1週あたりに島へ入るコインが、後半の週でも前半の週の `growth` 倍を超えない（加速しない）
 * - 料理の値段の下がり: パンを全力で売る人がいても、パンの市場の段は下がるだけで、ほかの料理の段は崩れない
 *   （どの料理も、いちばん安い段より下に値は無い。パンの段が下がり切っても、パンの稼ぎが冒険を超えない）
 * - 稼ぎの帯: パンを全力で回す人の1日のコインが、冒険だけの人の `breadMax` 倍まで。園芸だけの人は冒険だけの人の `farmMin` 倍以上
 *   （どちらかが速すぎない。園芸 → 注文の板〈作物の注文・6-20〉→ 換金が正攻法として成り立つ）
 * - ペットが買える週: コインの使い道の目安（`PET_REF`）に、混ぜる人が届く週が `pet` の幅（初日には買えない・いつまでも買えない、でもない）
 */

import * as G from "../../site/content/game.ts";

const DAY = 1440;
const WEEKS = 8;
/**
 * ペットの値段の目安（コイン）。ペットは別の包みが値段を決める。決まるまでは、終盤のレシピ1枚と同じくらいの
 * 「コインの使い道」の物差しとして置く（いちばん高いレシピの値段）
 */
export const PET_REF = Math.max(...G.GAME_RECIPES.map((r) => G.recipePrice(r.slug)));

export const FARM_BANDS = {
  /** 後半4週の1人1週の島に入るコイン ÷ 前半4週（加速しない） */
  growth: 1.6,
  /** パンを全力で回す人の1日のコイン ÷ 冒険だけの人（速すぎない） */
  breadMax: 1.3,
  /** 園芸だけの人の1日のコイン ÷ 冒険だけの人（遅すぎない） */
  farmMin: 0.5,
  /** 混ぜる人がペットの目安に届く週の幅 */
  pet: [2, 8],
};

/** 遊ぶ人の型。`checkins` は1日に島を開く時刻（分） */
const every = (from, to, step) => {
  const out = [];
  for (let m = from; m <= to; m += step) out.push(m);
  return out;
};
export const FARM_TYPES = {
  bread: { label: "小麦を全力で植えてパンを売る（30分おき）", checkins: every(9 * 60, 23 * 60, 30), farm: "wheat", errands: false, fert: true },
  farmer: { label: "園芸だけ（1日5回）", checkins: [7 * 60, 12 * 60, 17 * 60, 20 * 60, 23 * 60], farm: "any", errands: false, fert: false },
  adventurer: { label: "冒険だけ（1日5回）", checkins: [7 * 60, 12 * 60, 17 * 60, 20 * 60, 23 * 60], farm: null, errands: true, fert: false },
  mixed: { label: "冒険と園芸を混ぜる（1日5回）", checkins: [7 * 60, 12 * 60, 17 * 60, 20 * 60, 23 * 60], farm: "any", errands: true, fert: true },
  casual: { label: "冒険と園芸を混ぜる（1日2回）", checkins: [8 * 60, 21 * 60 + 30], farm: "any", errands: true, fert: false },
};

/** 島の顔ぶれ。ふつうの島と、全員がパンを全力で回す島（いちばんインフレしやすい形） */
export const FARM_MIXES = {
  island: { bread: 2, farmer: 2, adventurer: 2, mixed: 1, casual: 2 },
  allBread: { bread: 6, adventurer: 1 },
};

const BREAD = G.GAME_RECIPES.find((r) => r.starter)?.slug ?? "hottarakashi-bread";
const add = (bag, k, n) => {
  bag[k] = (bag[k] ?? 0) + n;
  if (bag[k] <= 0) delete bag[k];
};

function newPlayer(id, type, seed) {
  const starters = G.GAME_RECIPES.filter((r) => r.starter).map((r) => r.slug);
  return {
    id, type,
    coins: G.STARTER.coins, bag: { ...G.STARTER.bag }, recipes: [...starters], cooked: {},
    errand: null, stoves: {}, farm: {}, fert: 0, farmN: 0,
    deck: { seed: (seed * 2654435761) >>> 0, drawn: 0, count: 0 },
    sold: { day: -1, used: 0 },
    income: { errand: 0, buyback: 0, crop: 0, market: 0 }, spend: { recipe: 0, fert: 0, market: 0, fee: 0 },
    made: 0, harvested: 0, petWeek: null,
  };
}

/** その日の注文の板（口と同じ `G.dailyOrders`。日付は試算の日の番号。手持ちはその日はじめて開いたとき） */
function boardOf(p, day) {
  if (!p.board || p.board.day !== day) {
    const list = G.dailyOrders(p.deck.seed, `d${day}`, p.recipes, (s) => p.bag[G.dishKey(s)] ?? 0, (id) => p.bag[G.materialKey(id)] ?? 0);
    p.board = { day, list, done: [] };
  }
  return p.board;
}

/** めざす札: まだ納めていない札のうち、お礼のいちばん高いもの（作れない料理・育てられない作物の札は外す） */
function targetOf(p, b) {
  if (b.done.length >= G.ORDERS.perDay) return null;
  const T = FARM_TYPES[p.type];
  return b.list
    .map((o, i) => ({ o, i }))
    .filter(({ o, i }) => !b.done.includes(i) && (o.crop ? (T.farm === "any" && (p.bag[G.orderKey(o)] ?? 0) >= 1) || (p.bag[G.orderKey(o)] ?? 0) >= o.n : p.recipes.includes(o.slug)))
    .sort((a, c) => c.o.coins - a.o.coins)[0] ?? null;
}

/** 注文に納めるために取っておく作物（めざす札が作物の注文なら、その個数） */
function reserved(p, m) {
  const b = p.board;
  if (!b) return 0;
  const tg = targetOf(p, b);
  return tg && tg.o.crop && tg.o.slug === m ? tg.o.n : 0;
}

function haveFor(p, slug) {
  const r = G.findRecipe(slug);
  for (const [m, n] of Object.entries(r.uses)) if ((p.bag[G.materialKey(m)] ?? 0) - reserved(p, m) < n) return false;
  for (const [d, n] of Object.entries(r.dishes ?? {})) if ((p.bag[G.dishKey(d)] ?? 0) < n) return false;
  return true;
}

/**
 * 料理に要る作物のうち、手持ちがいちばん足りないもの（植える作物を選ぶ）。園芸だけの人は、ふだんは作物の注文の個数の下の端
 * （`ORDERS.crops.n`）までしか貯めず、頼まれた作物を植えて増やす（売り先は注文の板。上の端より多く持つ作物は頼まれない。6-20）
 */
function wantedCrop(p) {
  const need = {};
  for (const slug of p.recipes) {
    for (const [m, n] of Object.entries(G.findRecipe(slug).uses)) if (G.findCrop(m)) need[m] = (need[m] ?? 0) + n;
  }
  const cap = FARM_TYPES[p.type].errands ? Infinity : G.ORDERS.crops.n[0];
  let best = null;
  let gap = -Infinity;
  for (const c of G.CROPS) {
    const have = p.bag[G.materialKey(c.id)] ?? 0;
    if (have < 1) continue;
    if (have + Object.values(p.farm).filter((j) => j.crop === c.id).length * G.FARM.yield > cap && c.id !== "flour") continue;
    const g = (need[c.id] ?? 0) - have / 4;
    if (g > gap) [best, gap] = [c.id, g];
  }
  return best;
}

/** 1つの島を `WEEKS` 週回す */
export function farmRun(mixName = "island", seed = 20261209) {
  const mix = FARM_MIXES[mixName];
  const players = [];
  let n = 0;
  for (const [type, k] of Object.entries(mix)) for (let i = 0; i < k; i++) players.push(newPlayer(`${type}-${i}`, type, seed + ++n));
  const island = { cooks: {}, harvests: {} };
  /* 市場: 品 → いまの段（0 がいちばん安い）と、出品の山（数） */
  const market = {};
  const stepOf = (k) => (market[k] ??= { step: 2, stock: 0, sold: 0, listed: 0 });
  const weeks = [];
  const openStoves = () => G.STOVES.filter((s) => G.isOpen(s, island.cooks)).map((s) => s.id);
  const openFields = () => G.FIELDS.filter((f) => G.isOpen(f, island.harvests)).map((f) => f.id);
  let coinsIn = 0;
  let coinsOut = 0;

  for (let day = 0; day < WEEKS * 7; day++) {
    const events = [];
    for (const p of players) for (const m of FARM_TYPES[p.type].checkins) events.push({ t: day * DAY + m, p });
    events.sort((a, b) => a.t - b.t);
    for (const { t, p } of events) {
      const T = FARM_TYPES[p.type];
      /* 受け取る: おつかい・料理・畑 */
      if (p.errand && p.errand.endsAt <= t) {
        const h = G.errandHaul(p.deck.seed, p.deck.drawn, p.deck.count, p.errand.tier);
        for (const c of h.cards) add(p.bag, G.materialKey(c), 1);
        p.coins += h.coins; p.income.errand += h.coins; coinsIn += h.coins;
        p.deck.drawn += h.cards.length; p.deck.count += 1; p.errand = null;
      }
      for (const [id, j] of Object.entries(p.stoves)) {
        if (j.endsAt > t) continue;
        add(p.bag, G.dishKey(j.slug), 1);
        p.cooked[j.slug] = (p.cooked[j.slug] ?? 0) + 1;
        island.cooks[j.slug] = (island.cooks[j.slug] ?? 0) + 1;
        p.made += 1;
        delete p.stoves[id];
      }
      for (const [id, j] of Object.entries(p.farm)) {
        if (j.endsAt > t) continue;
        const y = G.harvestYield(p.deck.seed, p.farmN, j.fert);
        p.farmN += 1;
        add(p.bag, G.materialKey(j.crop), y);
        island.harvests[j.crop] = (island.harvests[j.crop] ?? 0) + 1;
        p.harvested += 1;
        delete p.farm[id];
      }
      /* 住人の注文: その日の板（`G.dailyOrders`。料理の札と作物の札〈6-20〉）を口と同じに作り、1日 `perDay` 枚まで納める。
         めざすのはお礼のいちばん高い札（`target`）。そろえば納め、その日の最後に開いたときは、そろっている札のうちお礼の高いもの */
      const b = boardOf(p, day);
      const last = t - day * DAY === T.checkins[T.checkins.length - 1];
      const ready = b.list.map((o, i) => ({ o, i })).filter(({ o, i }) => !b.done.includes(i) && (p.bag[G.orderKey(o)] ?? 0) >= o.n);
      const tg = targetOf(p, b);
      const fill = ready.find((x) => tg && x.i === tg.i) ?? (last ? ready.sort((a, c) => c.o.coins - a.o.coins)[0] : null);
      if (fill && b.done.length < G.ORDERS.perDay) {
        const { o, i } = fill;
        add(p.bag, G.orderKey(o), -o.n); p.coins += o.coins; coinsIn += o.coins; b.done.push(i);
        if (o.crop) p.income.crop += o.coins;
        else p.income.buyback += o.coins;
      }
      /* 売り切れなかった料理は市場に出す（パンを全力で回す人の山はここに積もる） */
      for (const k of Object.keys(p.bag).filter((x) => x.startsWith("d:"))) {
        const q = p.bag[k];
        if (q > 3) {
          const m = stepOf(k); m.stock += q - 3; m.listed += q - 3; m.sellers = [...(m.sellers ?? []), [p, q - 3]];
          add(p.bag, k, -(q - 3));
        }
      }
      /* レシピを買う（並びの順。1つ前の料理の星を見る） */
      for (const slug of G.recipeOrder()) {
        if (p.recipes.includes(slug)) continue;
        if (!G.recipeUnlocked(slug, p.cooked)) break;
        const price = G.recipePrice(slug);
        if (p.coins < price) break;
        p.coins -= price; p.spend.recipe += price; coinsOut += price; p.recipes.push(slug);
      }
      /* 肥料を買う（使う人だけ。区画の数まで） */
      if (T.fert) {
        const price = G.fertilizerPrice();
        while (p.fert < openFields().length && p.coins >= price * 2 + 100) {
          p.coins -= price; p.fert += 1; p.spend.fert += price; coinsOut += price;
        }
      }
      /* 畑に植える（料理より先。植える分を残してから、余りで料理する。ヘイデイで小麦を食べ尽くさないのと同じ） */
      if (T.farm) {
        for (const id of openFields()) {
          if (p.farm[id]) continue;
          /* 作物の注文をめざしていて、まだ足りなければ、その作物から植える（6-20） */
          const tg = targetOf(p, boardOf(p, day));
          const want = tg?.o.crop && (p.bag[G.orderKey(tg.o)] ?? 0) + Object.values(p.farm).filter((j) => j.crop === tg.o.slug).length < tg.o.n * 2 && (p.bag[G.orderKey(tg.o)] ?? 0) >= 1 ? tg.o.slug : null;
          const crop = T.farm === "wheat" ? ((p.bag["m:flour"] ?? 0) > 0 ? "flour" : null) : want ?? wantedCrop(p);
          if (!crop) break;
          const fert = T.fert && p.fert > 0;
          add(p.bag, G.materialKey(crop), -1);
          if (fert) p.fert -= 1;
          p.farm[id] = { crop, fert, endsAt: t + G.cropMinutes(crop) };
        }
      }
      /* 料理を始める: パンを全力で回す人はパン、ほかは作れるうちでいちばん高く売れるもの */
      for (const id of openStoves()) {
        if (p.stoves[id]) continue;
        const pick = T.farm === "wheat" ? (haveFor(p, BREAD) ? BREAD : null)
          : [...p.recipes].sort((a, b) => G.orderPrice(b) - G.orderPrice(a)).find((s) => haveFor(p, s));
        if (!pick) break;
        const r = G.findRecipe(pick);
        for (const [m, k] of Object.entries(r.uses)) add(p.bag, G.materialKey(m), -k);
        for (const [d, k] of Object.entries(r.dishes ?? {})) add(p.bag, G.dishKey(d), -k);
        p.stoves[id] = { slug: pick, endsAt: t + G.cookMinutes(pick, p.cooked[pick] ?? 0) };
      }
      /* 園芸だけの人は、持っていない作物を売店で1つずつ買って育て始める（作物の注文は、育てられる作物を頼む。6-20） */
      if (T.farm === "any" && !T.errands) {
        for (const c of G.CROPS) {
          const k = G.materialKey(c.id);
          const price = Math.round(G.materialValue(c.id) * G.STALL.priceRate);
          if ((p.bag[k] ?? 0) > 0 || Object.values(p.farm).some((j) => j.crop === c.id) || p.coins < price + 50) continue;
          p.coins -= price; p.spend.market += price; coinsOut += price;
          add(p.bag, k, 1);
        }
      }
      /* 園芸だけの人・パンの人は、手持ちの作物が尽きたら市場の作物を1つ買う（種の代わり） */
      if (T.farm && !T.errands && Object.keys(p.farm).length === 0) {
        const k = "m:flour";
        const price = G.priceSteps(k)[stepOf(k).step];
        if (p.coins >= price) {
          p.coins -= price; p.spend.market += price;
          const fee = G.marketFee(price); coinsOut += fee; p.spend.fee += fee;
          add(p.bag, k, 1);
        }
      }
      /* おつかい */
      if (T.errands && !p.errand) {
        const next = FARM_TYPES[p.type].checkins.find((m) => m > t - day * DAY);
        const gap = next === undefined ? DAY - (t - day * DAY) + FARM_TYPES[p.type].checkins[0] : next - (t - day * DAY);
        const tier = [...G.ERRAND_TIERS].reverse().find((x) => x.minutes <= gap) ?? G.ERRAND_TIERS[0];
        p.errand = { tier: tier.id, endsAt: t + tier.minutes };
      }
    }
    /* 1日の終わりに市場の段を動かす: 出品が売れ残れば1段下げ、売り切れれば1段上げる。買い手は料理の材料に困っている人 */
    for (const [k, m] of Object.entries(market)) {
      const price = G.priceSteps(k)[m.step];
      let demand = 0;
      for (const p of players) {
        if (p.coins < price * 3) continue;
        /* 料理は建設クエスト・持たせる用に1日1皿ほど買う人がいる（島の人数の1/4） */
        if (k.startsWith("d:") && p.id.endsWith("-0")) demand += 1;
      }
      const sold = Math.min(m.stock, demand);
      if (sold > 0) {
        let left = sold;
        for (const s of m.sellers ?? []) {
          const take = Math.min(left, s[1]);
          if (take <= 0) continue;
          const gross = take * price; const fee = G.marketFee(gross);
          s[0].coins += gross - fee; s[0].income.market += gross - fee; coinsOut += fee; s[1] -= take; left -= take;
        }
        const buyers = players.filter((p) => p.coins >= price * 3 && p.id.endsWith("-0"));
        for (let i = 0; i < sold; i++) { const b = buyers[i % buyers.length]; b.coins -= price; b.spend.market += price; }
        m.sellers = (m.sellers ?? []).filter((s) => s[1] > 0);
      }
      m.stock -= sold; m.sold += sold;
      if (m.stock > demand * 2 && m.step > 0) m.step -= 1;
      else if (m.stock === 0 && m.step < G.MARKET.steps.length - 1) m.step += 1;
    }
    if ((day + 1) % 7 === 0) {
      const w = (day + 1) / 7;
      for (const p of players) if (p.petWeek === null && p.coins >= PET_REF) p.petWeek = w;
      weeks.push({
        week: w,
        coins: players.reduce((a, p) => a + p.coins, 0),
        coinsIn, coinsOut,
        fields: openFields().length,
        stoves: openStoves().length,
        breadStep: market[G.dishKey(BREAD)]?.step ?? null,
        breadStock: market[G.dishKey(BREAD)]?.stock ?? 0,
      });
    }
  }
  const byType = {};
  for (const p of players) {
    const b = (byType[p.type] ??= { n: 0, coinsPerDay: 0, valuePerDay: 0, harvests: 0, petWeek: [] });
    const gross = p.income.errand + p.income.buyback + p.income.crop + p.income.market;
    b.n += 1;
    b.coinsPerDay += gross / (WEEKS * 7);
    b.parts = b.parts ?? { errand: 0, buyback: 0, crop: 0, market: 0 };
    for (const k of Object.keys(b.parts)) b.parts[k] += p.income[k] / (WEEKS * 7);
    b.harvests += p.harvested;
    b.petWeek.push(p.petWeek);
  }
  for (const b of Object.values(byType)) {
    b.coinsPerDay = Math.round(b.coinsPerDay / b.n);
    for (const k of Object.keys(b.parts)) b.parts[k] = Math.round(b.parts[k] / b.n);
    b.harvests = Math.round(b.harvests / b.n / (WEEKS * 7) * 10) / 10;
  }
  return { mix: mixName, players: players.length, weeks, byType };
}

/**
 * 帯で判定する。`hard` はインフレの印と、畑だけの人の稼ぎ（運営の決定 6-20。外れたら試算が 1 を返す）、`soft` は混ぜる人が
 * ペットの目安に届く週（表に「外れ」と出す。ペットの帯は本体の試算の G-67 が見る）
 */
export function judgeFarm(run) {
  const hard = [];
  const out = [];
  const per = (a, b) => (run.weeks[b].coinsIn - (a > 0 ? run.weeks[a - 1].coinsIn : 0)) / run.players / (b - a + 1);
  const early = per(0, 3);
  const late = per(4, WEEKS - 1);
  if (late > early * FARM_BANDS.growth) hard.push(`${run.mix}: 島に入るコインが加速した（前半 ${early.toFixed(0)}・後半 ${late.toFixed(0)} /人・週）`);
  const T = run.byType;
  if (T.bread && T.adventurer && T.bread.coinsPerDay > T.adventurer.coinsPerDay * FARM_BANDS.breadMax) {
    hard.push(`${run.mix}: パンを全力で回す人が速すぎる（${T.bread.coinsPerDay} / 冒険 ${T.adventurer.coinsPerDay} コイン/日）`);
  }
  /* 畑だけの人 ÷ 冒険だけの人 ≥ `farmMin`（運営の決定 6-20。「冒険した方が早いってなると園芸を誰もしなくなる」）。外れたら 1 */
  if (T.farmer && T.adventurer && T.farmer.coinsPerDay < T.adventurer.coinsPerDay * FARM_BANDS.farmMin) {
    hard.push(`${run.mix}: 園芸だけの人が遅すぎる（${T.farmer.coinsPerDay} / 冒険 ${T.adventurer.coinsPerDay} コイン/日。帯 ${FARM_BANDS.farmMin} 倍以上）`);
  }
  if (T.mixed) {
    const w = T.mixed.petWeek[0];
    const [lo, hi] = FARM_BANDS.pet;
    if (w === null || w < lo || w > hi) out.push(`${run.mix}: 混ぜる人がペットの目安に届く週 ${w ?? "—"}（帯 ${lo}〜${hi}）`);
  }
  if (G.fertilizerPrice() <= 0) hard.push("肥料の値段が 0");
  return { hard, soft: out };
}

/** 表（`sim.md` に貼る形） */
export function farmMarkdown(runs) {
  const L = [];
  L.push(`畑の決まり: 待ち時間の値打ち ${G.FARM.coinsPerPlotHour} コイン/区画・時間、肥料 ${G.fertilizerPrice()} コイン、区画 ${G.FIELDS.length} 枚まで、ペットの目安 ${PET_REF} コイン`);
  L.push("");
  L.push("| 作物 | めやす | 市場のいちばん安い段 | 待ち時間 |");
  L.push("| --- | --- | --- | --- |");
  for (const c of G.CROPS) L.push(`| ${G.MATERIALS.find((m) => m.id === c.id).name} | ${G.materialValue(c.id)} | ${G.priceSteps(G.materialKey(c.id))[0]} | ${G.cropMinutes(c.id)}分 |`);
  for (const r of runs) {
    L.push("");
    L.push(`### 島: ${r.mix}（${r.players}人・${WEEKS}週）`);
    L.push("");
    L.push("| 週 | 島のコイン | 入った（累計） | 出た（累計） | 畑 | かまど | パンの市場の段 | パンの売れ残り |");
    L.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
    for (const w of r.weeks) L.push(`| ${w.week} | ${w.coins} | ${w.coinsIn} | ${w.coinsOut} | ${w.fields} | ${w.stoves} | ${w.breadStep ?? "—"} | ${w.breadStock} |`);
    L.push("");
    L.push("| 型 | 人 | 1日のコイン | うち おつかいのお礼・料理の注文・作物の注文・市場 | 1日の収穫 | ペットの目安に届く週 |");
    L.push("| --- | --- | --- | --- | --- | --- |");
    for (const [k, b] of Object.entries(r.byType)) L.push(`| ${FARM_TYPES[k].label} | ${b.n} | ${b.coinsPerDay} | ${b.parts.errand}・${b.parts.buyback}・${b.parts.crop}・${b.parts.market} | ${b.harvests} | ${b.petWeek.map((x) => x ?? "—").join("・")} |`);
    const { hard, soft } = judgeFarm(r);
    L.push("");
    L.push(hard.length ? `インフレの印: ${hard.join(" / ")}` : "インフレの印なし（コインの総量は加速せず、パンを全力で回しても冒険より速くない・畑だけの人は冒険だけの人の5割以上）");
    if (soft.length) L.push(`稼ぎの釣り合いの外れ（次の周で直す）: ${soft.join(" / ")}`);
  }
  return L.join("\n");
}
