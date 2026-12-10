/**
 * **経済の見直し（#1685）の試算を回して、案どうしを同じ物差しで比べる。**
 *
 *   node --no-warnings tools/game/econ_v3/run.mjs                 # 全部（案4つ × 型 × 島の人数 × 手数料 × 推奨値の感度）。表を Markdown で出す
 *   node --no-warnings tools/game/econ_v3/run.mjs --seeds 4 --days 120
 *   node --no-warnings tools/game/econ_v3/run.mjs --json out.json   # 数を JSON でも残す
 *   node --no-warnings tools/game/econ_v3/run.mjs --only B          # 1つの案だけ
 *
 * 物差しは依頼の 6章（各趣味のレベル到達日数・全レシピと全作物の解放日数・ペットの購入可能日と購入日・レアの収集日数・
 * 名所と施設の解放日数・コインの出入りと保有・実プレイ1時間あたりの利益・ログイン1回あたりの行動数・行動不能率・
 * 手持ち無沙汰率・金策の集中度・市場の需給・新しい人の行き詰まり）。どれも種を変えた複数回の中央値と 10〜90% の幅で出す。
 *
 * 第2版の試算（`tools/game/econ_sim.mjs`）とその合格の帯は触らない。こちらは案を比べるための別の物差し。
 */
import { writeFileSync } from "node:fs";
import { loadContent } from "./content.mjs";
import { makeModels, variant } from "./models.mjs";
import { simulate, TYPES } from "./sim.mjs";

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf(k);
  return i < 0 ? d : argv[i + 1];
};
const SEEDS = Number(arg("--seeds", 6));
const DAYS = Number(arg("--days", 180));
const ONLY = arg("--only", null);
const JSON_OUT = arg("--json", null);

const content = loadContent();
const models = makeModels(content);

/* ---------------- 島の人数と顔ぶれ */
const TYPE_MIX_25 = { regular: 6, light: 5, heavy: 3, checkin: 2, cookOnly: 2, farmOnly: 2, errandOnly: 2, maximizer: 2, newbie: 1 };
const scaleMix = (mix, k) => Object.fromEntries(Object.entries(mix).map(([t, n]) => [t, Math.max(1, Math.round(n * k))]));
const SIZES = [
  { id: "1", label: "1人", mix: { regular: 1 } },
  { id: "3", label: "3人", mix: { regular: 1, light: 1, heavy: 1 } },
  { id: "6", label: "6人（実測を基にした仮定）", mix: { regular: 2, light: 2, heavy: 1, checkin: 1 } },
  { id: "25", label: "25人", mix: TYPE_MIX_25 },
  { id: "40", label: "40人", mix: scaleMix(TYPE_MIX_25, 1.6) },
  { id: "100", label: "100人", mix: scaleMix(TYPE_MIX_25, 4) },
];
/** 市場の無い1人の島で、型ごとに自立できるか */
const SOLO = ["cookOnly", "farmOnly", "errandOnly", "maximizer", "regular"];

/* ---------------- 集計の道具 */
const q = (xs, p) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))];
};
/** 未達（null）は Infinity として並べ、中央値が未達なら null */
const dist = (xs) => {
  const v = xs.map((x) => (x === null || x === undefined ? Infinity : x));
  const reach = v.filter((x) => Number.isFinite(x)).length / Math.max(1, v.length);
  const fin = (x) => (x === null || !Number.isFinite(x) ? null : x);
  return { p10: fin(q(v, 0.1)), p50: fin(q(v, 0.5)), p90: fin(q(v, 0.9)), reach, n: v.length };
};
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

/** 1人ぶんの物差し */
function playerMetrics(pl, days) {
  const r = pl.rec;
  const hours = r.playSec / 3600;
  const earn = sum(r.earn);
  const opCost = r.spend.stall + r.spend.market + r.spend.seed;
  const activeDays = Math.max(1, r.days);
  return {
    cook5: r.lvDay.cook5 ?? null,
    cookMax: r.lvDay[`cook${content.hobbies.cook}`] ?? null,
    farm5: r.lvDay.farm5 ?? null,
    farmMax: r.lvDay[`farm${content.hobbies.farm}`] ?? null,
    errand5: r.lvDay.errand5 ?? null,
    errandMax: r.lvDay[`errand${content.hobbies.errand}`] ?? null,
    pet4: r.lvDay.pet4 ?? null,
    allRecipes: r.allRecipes,
    allCrops: r.allCrops,
    raresAll: r.raresAll,
    ...Object.fromEntries(content.pets.map((p, i) => [`petAfford${i + 1}`, r.petAfford[p.id] ?? null])),
    ...Object.fromEntries(content.pets.map((p, i) => [`petBuy${i + 1}`, r.petBuy[p.id] ?? null])),
    earnPerDay: earn / activeDays,
    netPerDay: (earn - opCost) / activeDays,
    opMinPerDay: r.opSec / 60 / activeDays,
    /* 料理の操作を何分続けると、料理の経験値が 120 たまるか（1日の上限 120 を置く別案で、やり込みが何分から伸びなくなるか） */
    cookMinPer120Xp: r.cookXpRaw > 0 ? (120 * r.cookOpSec) / 60 / r.cookXpRaw : null,
    cookOpMinPerDay: r.cookOpSec / 60 / activeDays,
    spendPerDay: sum(r.spend) / activeDays,
    hold: pl.coins,
    profitPerHour: hours > 0 ? (earn - opCost) / hours : 0,
    playHoursPerDay: hours / activeDays,
    actionsPerLogin: r.logins ? r.actions / r.logins : 0,
    blockedRate: r.cookSessions ? r.blockedSessions / r.cookSessions : 0,
    idleRate: r.playSec ? r.idleSec / r.playSec : 0,
    dishesPerDay: r.dishes / activeDays,
    earnShare: earn ? { errand: r.earn.errand / earn, dish: r.earn.dish / earn, mat: (r.earn.mat + r.earn.market) / earn, rare: r.earn.rare / earn } : null,
    earlyEmpty: r.early.sessions ? r.early.empty / r.early.sessions : null,
  };
}

/** 島ぶんの物差し */
function islandMetrics(res, days) {
  const cooked = {};
  const harvested = {};
  const profit = {};
  for (const p of res.players) {
    for (const [s, n] of Object.entries(p.rec.cookedBy)) cooked[s] = (cooked[s] ?? 0) + n;
    for (const [c, n] of Object.entries(p.rec.harvestBy)) harvested[c] = (harvested[c] ?? 0) + n;
    for (const [s, n] of Object.entries(p.rec.profitBy)) profit[s] = (profit[s] ?? 0) + Math.max(0, n);
  }
  const top = (o) => {
    const t = sum(o);
    return t ? Math.max(...Object.values(o)) / t : null;
  };
  const doneBy = (d) => res.island.done.filter((x) => x.done < d).length;
  const coins = res.players.map((p) => p.coins);
  return {
    facility: Object.fromEntries(content.facilities.filter((f) => f.needs).map((f) => [f.id, res.island.openDay[f.id] ?? null])),
    landmarks30: doneBy(30),
    landmarks90: doneBy(90),
    landmarksEnd: doneBy(days),
    landmarksAll: res.island.done.length >= content.plots.length ? Math.max(...res.island.done.map((x) => x.done)) : null,
    landmarkStep: res.island.done.length > 1 ? (Math.max(...res.island.done.map((x) => x.done)) - Math.min(...res.island.done.map((x) => x.done))) / (res.island.done.length - 1) : null,
    topDishShare: top(cooked),
    topDishProfitShare: top(profit),
    topCropShare: top(harvested),
    marketFill: res.island.listed ? res.island.filled / res.island.listed : null,
    buyFromMarket: res.island.buyWanted ? res.island.buyMarket / res.island.buyWanted : null,
    coinsHeldMedian: q(coins, 0.5),
  };
}

function runIsland(M, mix, days, seeds) {
  const per = {};
  const isl = [];
  for (let s = 0; s < seeds; s++) {
    const res = simulate(content, M, mix, days, 1000 + s * 7919);
    for (const p of res.players) (per[p.type] ??= []).push(playerMetrics(p, days));
    isl.push(islandMetrics(res, days));
  }
  return { per, isl };
}

const KEYS_P = [
  "cook5",
  "cookMax",
  "farm5",
  "farmMax",
  "errand5",
  "errandMax",
  "pet4",
  "allRecipes",
  "allCrops",
  "raresAll",
  "petAfford1",
  "petBuy1",
  "petAfford2",
  "petBuy2",
  "petAfford3",
  "petBuy3",
  "petAfford4",
  "petBuy4",
  "earnPerDay",
  "netPerDay",
  "opMinPerDay",
  "cookMinPer120Xp",
  "cookOpMinPerDay",
  "spendPerDay",
  "hold",
  "profitPerHour",
  "playHoursPerDay",
  "actionsPerLogin",
  "blockedRate",
  "idleRate",
  "dishesPerDay",
  "earlyEmpty",
];
const summarizeP = (rows) => Object.fromEntries(KEYS_P.map((k) => [k, dist(rows.map((x) => x[k]))]));
const summarizeI = (rows) => {
  const o = {};
  for (const k of ["landmarks30", "landmarks90", "landmarksEnd", "landmarksAll", "landmarkStep", "topDishShare", "topDishProfitShare", "topCropShare", "marketFill", "buyFromMarket", "coinsHeldMedian"]) o[k] = dist(rows.map((x) => x[k]));
  o.facility = Object.fromEntries(Object.keys(rows[0].facility).map((f) => [f, dist(rows.map((x) => x.facility[f]))]));
  return o;
};

/* ---------------- 回す */
const list = [models.now, models.A, models.B, models.C].filter((m) => !ONLY || m.id === ONLY);
const fees = [0, 0.03, 0.05, 0.1].map((f) => variant(content, models.B, { fee: f }, `B-fee${Math.round(f * 100)}`, `B 手数料${Math.round(f * 100)}%`));

const out = { meta: { seeds: SEEDS, days: DAYS, at: new Date().toISOString().slice(0, 10) }, models: {} };
const t0 = Date.now();
for (const M of list) {
  const o = { label: M.label, types: null, sizes: {}, solo: {} };
  const types = runIsland(M, TYPE_MIX_25, DAYS, SEEDS);
  o.types = Object.fromEntries(Object.entries(types.per).map(([t, rows]) => [t, summarizeP(rows)]));
  o.types25island = summarizeI(types.isl);
  for (const S of SIZES) {
    if (S.id === "25") {
      o.sizes[S.id] = { label: S.label, island: o.types25island, regular: o.types.regular };
      continue;
    }
    const r = runIsland(M, S.mix, DAYS, SEEDS);
    o.sizes[S.id] = { label: S.label, island: summarizeI(r.isl), regular: r.per.regular ? summarizeP(r.per.regular) : null };
  }
  for (const t of SOLO) {
    const r = runIsland(M, { [t]: 1 }, DAYS, SEEDS);
    o.solo[t] = summarizeP(r.per[t]);
  }
  out.models[M.id] = o;
  process.stderr.write(`${M.id} done ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
}
if (!ONLY || ONLY === "B") {
  out.fees = {};
  for (const M of fees) {
    const r = runIsland(M, TYPE_MIX_25, DAYS, SEEDS);
    out.fees[M.id] = { label: M.label, island: summarizeI(r.isl), types: Object.fromEntries(Object.entries(r.per).map(([t, rows]) => [t, summarizeP(rows)])) };
  }
  process.stderr.write(`fees done ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
  /* 感度: 推奨（B）の値を1つずつ動かす */
  const sens = [
    [{}, "B-base", "B（推奨）"],
    [{ cropExp: 0.35 }, "B-crop35", "作物の曲がり 0.35"],
    [{ cropExp: 0.75 }, "B-crop75", "作物の曲がり 0.75（ハートピア並み）"],
    [{ xpDayCap: 120 }, "B-cap120", "1日の経験値の上限 120"],
    [{ xpDayCap: 150 }, "B-cap150", "1日の経験値の上限 150"],
    [{ xpGapStep: 0 }, "B-xpflat", "自分のレベルより低い料理でも経験値を減らさない"],
    [{ questMul: 1 }, "B-quest1", "共同クエストの量を掛けない"],
    [
      { errands: models.B.o.errands.map((e) => ({ ...e, cards: e.cards * 2 })) },
      "B-errand2",
      "冒険の素材を2倍（1・2・3 → 2・4・6枚）",
    ],
    [
      { errands: models.B.o.errands.map((e) => ({ ...e, cards: content.now.errands.find((n) => n.id === e.id).cards })) },
      "B-errandNow",
      "冒険の素材をいまのまま（2・9・30枚）",
    ],
  ].map(([patch, id, label]) => variant(content, models.B, patch, id, label));
  out.sens = {};
  for (const M of sens) {
    const r = runIsland(M, TYPE_MIX_25, DAYS, SEEDS);
    out.sens[M.id] = { label: M.label, island: summarizeI(r.isl), types: Object.fromEntries(Object.entries(r.per).map(([t, rows]) => [t, summarizeP(rows)])) };
  }
  process.stderr.write(`sens done ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
}
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(out, null, 1));

/* ---------------- 表 */
const f = (d, digits = 0) => {
  if (!d) return "—";
  if (d.p50 === null) return d.reach > 0 ? `未達（到達${Math.round(d.reach * 100)}%）` : "未達";
  const n = (x) => (x === null ? "未達" : x.toFixed(digits));
  return `${n(d.p50)}（${n(d.p10)}〜${n(d.p90)}）`;
};
const pct = (d) => (d && d.p50 !== null ? `${Math.round(d.p50 * 100)}%` : "—");
const lines = [];
lines.push(`# 経済の案の比較（種 ${SEEDS} 本 × ${DAYS} 日・${out.meta.at}）`, "");
lines.push("値は中央値（10%〜90%）。日数は始めた日から。「未達」は期間内に届かなかった。", "");
const typeOrder = ["light", "regular", "heavy", "checkin", "cookOnly", "farmOnly", "errandOnly", "maximizer"];
const rowsSpec = [
  ["クッキング Lv5（日）", "cook5"],
  ["クッキング 上限（日）", "cookMax"],
  ["園芸 上限（日）", "farmMax"],
  ["野鳥冒険 上限（日）", "errandMax"],
  ["ペット Lv4（日）", "pet4"],
  ["全レシピ（日）", "allRecipes"],
  ["1匹目を買えた日", "petAfford1"],
  ["1匹目を買った日", "petBuy1"],
  ["2匹目を買った日", "petBuy2"],
  ["4匹目を買った日", "petBuy4"],
  ["レア全種（日）", "raresAll"],
  ["手取り（コイン/日）", "netPerDay"],
  ["実プレイ1時間の利益", "profitPerHour"],
  ["手を動かした分（分/日）", "opMinPerDay", 1],
  ["ログイン1回の行動数", "actionsPerLogin", 1],
];
for (const M of list) {
  const o = out.models[M.id];
  lines.push(`## ${o.label}`, "", `### 型ごと（25人の島）`, "");
  lines.push(`| 物差し | ${typeOrder.map((t) => TYPES[t].label).join(" | ")} |`);
  lines.push(`| --- | ${typeOrder.map(() => "---").join(" | ")} |`);
  for (const [label, k, dg] of rowsSpec) lines.push(`| ${label} | ${typeOrder.map((t) => f(o.types[t]?.[k], dg ?? 0)).join(" | ")} |`);
  lines.push(`| 行動不能率 | ${typeOrder.map((t) => pct(o.types[t]?.blockedRate)).join(" | ")} |`);
  lines.push(`| 手持ち無沙汰率 | ${typeOrder.map((t) => pct(o.types[t]?.idleRate)).join(" | ")} |`);
  lines.push("");
  lines.push(`### 島の人数ごと（ふつうの人の値と島の値）`, "");
  const sz = SIZES.map((S) => S.id);
  lines.push(`| 物差し | ${SIZES.map((S) => S.label).join(" | ")} |`);
  lines.push(`| --- | ${sz.map(() => "---").join(" | ")} |`);
  lines.push(`| ふつう: クッキング上限（日） | ${sz.map((s) => f(o.sizes[s].regular?.cookMax)).join(" | ")} |`);
  lines.push(`| ふつう: 1匹目を買った日 | ${sz.map((s) => f(o.sizes[s].regular?.petBuy1)).join(" | ")} |`);
  lines.push(`| ふつう: 実プレイ1時間の利益 | ${sz.map((s) => f(o.sizes[s].regular?.profitPerHour)).join(" | ")} |`);
  lines.push(`| 名所 30日で | ${sz.map((s) => f(o.sizes[s].island.landmarks30)).join(" | ")} |`);
  lines.push(`| 名所 90日で | ${sz.map((s) => f(o.sizes[s].island.landmarks90)).join(" | ")} |`);
  lines.push(`| 名所 ${DAYS}日で | ${sz.map((s) => f(o.sizes[s].island.landmarksEnd)).join(" | ")} |`);
  lines.push(`| かまど5 が開く日 | ${sz.map((s) => f(o.sizes[s].island.facility["stove-5"])).join(" | ")} |`);
  lines.push(`| 畑6 が開く日 | ${sz.map((s) => f(o.sizes[s].island.facility["field-6"])).join(" | ")} |`);
  lines.push(`| 巣箱3 が開く日 | ${sz.map((s) => f(o.sizes[s].island.facility["hen-3"])).join(" | ")} |`);
  lines.push(`| 市場に出した素材が売れた割合 | ${sz.map((s) => pct(o.sizes[s].island.marketFill)).join(" | ")} |`);
  lines.push(`| 買った素材のうち市場から | ${sz.map((s) => pct(o.sizes[s].island.buyFromMarket)).join(" | ")} |`);
  lines.push(`| いちばん作られた料理の割合 | ${sz.map((s) => pct(o.sizes[s].island.topDishShare)).join(" | ")} |`);
  lines.push(`| いちばん儲けた料理の利益の割合 | ${sz.map((s) => pct(o.sizes[s].island.topDishProfitShare)).join(" | ")} |`);
  lines.push(`| いちばん育てた作物の割合 | ${sz.map((s) => pct(o.sizes[s].island.topCropShare)).join(" | ")} |`);
  lines.push("");
  lines.push(`### 市場の無い1人の島（自立できるか）`, "");
  lines.push(`| 物差し | ${SOLO.map((t) => TYPES[t].label).join(" | ")} |`);
  lines.push(`| --- | ${SOLO.map(() => "---").join(" | ")} |`);
  for (const [label, k, dg] of [["手取り（コイン/日）", "netPerDay"], ["実プレイ1時間の利益", "profitPerHour"], ["クッキング上限（日）", "cookMax"], ["園芸上限（日）", "farmMax"], ["野鳥冒険上限（日）", "errandMax"]]) lines.push(`| ${label} | ${SOLO.map((t) => f(o.solo[t]?.[k], dg ?? 0)).join(" | ")} |`);
  lines.push(`| 行動不能率 | ${SOLO.map((t) => pct(o.solo[t]?.blockedRate)).join(" | ")} |`);
  lines.push(`| 手持ち無沙汰率 | ${SOLO.map((t) => pct(o.solo[t]?.idleRate)).join(" | ")} |`);
  lines.push("");
}
if (out.fees) {
  lines.push(`## 市場の手数料（B・25人の島）`, "");
  const ids = Object.keys(out.fees);
  lines.push(`| 物差し | ${ids.map((i) => out.fees[i].label).join(" | ")} |`);
  lines.push(`| --- | ${ids.map(() => "---").join(" | ")} |`);
  lines.push(`| 市場に出した素材が売れた割合 | ${ids.map((i) => pct(out.fees[i].island.marketFill)).join(" | ")} |`);
  lines.push(`| 買った素材のうち市場から | ${ids.map((i) => pct(out.fees[i].island.buyFromMarket)).join(" | ")} |`);
  lines.push(`| 園芸専門の手取り（コイン/日） | ${ids.map((i) => f(out.fees[i].types.farmOnly?.netPerDay)).join(" | ")} |`);
  lines.push(`| 冒険専門の手取り（コイン/日） | ${ids.map((i) => f(out.fees[i].types.errandOnly?.netPerDay)).join(" | ")} |`);
  lines.push(`| 料理専門の手取り（コイン/日） | ${ids.map((i) => f(out.fees[i].types.cookOnly?.netPerDay)).join(" | ")} |`);
  lines.push(`| 金策最優先の手取り（コイン/日） | ${ids.map((i) => f(out.fees[i].types.maximizer?.netPerDay)).join(" | ")} |`);
  lines.push(`| ふつうの手取り（コイン/日） | ${ids.map((i) => f(out.fees[i].types.regular?.netPerDay)).join(" | ")} |`);
  lines.push(`| ふつう: 1匹目を買った日 | ${ids.map((i) => f(out.fees[i].types.regular?.petBuy1)).join(" | ")} |`);
  lines.push("");
}
if (out.sens) {
  lines.push(`## 推奨の値を1つずつ動かしたとき（B・25人の島）`, "");
  const ids = Object.keys(out.sens);
  const T = (i, t, k) => f(out.sens[i].types[t]?.[k]);
  lines.push(`| 物差し | ${ids.map((i) => out.sens[i].label).join(" | ")} |`);
  lines.push(`| --- | ${ids.map(() => "---").join(" | ")} |`);
  for (const [label, t, k] of [
    ["ふつう: 手取り（コイン/日）", "regular", "netPerDay"],
    ["ライト: 手取り（コイン/日）", "light", "netPerDay"],
    ["園芸専門: 手取り（コイン/日）", "farmOnly", "netPerDay"],
    ["冒険専門: 手取り（コイン/日）", "errandOnly", "netPerDay"],
    ["料理専門: 手取り（コイン/日）", "cookOnly", "netPerDay"],
    ["ふつう: 1匹目を買った日", "regular", "petBuy1"],
    ["ライト: 1匹目を買った日", "light", "petBuy1"],
    ["料理専門: 1匹目を買えた日", "cookOnly", "petAfford1"],
    ["園芸専門: 1匹目を買えた日", "farmOnly", "petAfford1"],
    ["冒険専門: 1匹目を買えた日", "errandOnly", "petAfford1"],
    ["ふつう: クッキング上限（日）", "regular", "cookMax"],
    ["ライト: クッキング上限（日）", "light", "cookMax"],
    ["やり込み: クッキング上限（日）", "heavy", "cookMax"],
    ["ふつう: 園芸上限（日）", "regular", "farmMax"],
    ["ふつう: 冒険上限（日）", "regular", "errandMax"],
    ["ふつう: 全レシピ（日）", "regular", "allRecipes"],
  ]) lines.push(`| ${label} | ${ids.map((i) => T(i, t, k)).join(" | ")} |`);
  lines.push(`| 名所 30日で | ${ids.map((i) => f(out.sens[i].island.landmarks30)).join(" | ")} |`);
  lines.push(`| 名所 90日で | ${ids.map((i) => f(out.sens[i].island.landmarks90)).join(" | ")} |`);
  lines.push(`| 名所 ${DAYS}日で | ${ids.map((i) => f(out.sens[i].island.landmarksEnd)).join(" | ")} |`);
  lines.push(`| 市場に出した素材が売れた割合 | ${ids.map((i) => pct(out.sens[i].island.marketFill)).join(" | ")} |`);
  lines.push(`| いちばん育てた作物の割合 | ${ids.map((i) => pct(out.sens[i].island.topCropShare)).join(" | ")} |`);
  lines.push("");
}
console.log(lines.join("\n"));
