/**
 * **島のくらし（ゲーム）の決まりごとが、仕様と配信の事実から外れていないか。経済が湧かないか。**
 *
 *     node --no-warnings site/selftest/game_rules_selftest.mjs
 *     # 0=通った / 1=食い違った / 2=数えるものが無い
 *
 * ## なぜ要るか（#1466）
 *
 * 数の正本は `site/content/game.ts` の1つで、画面・口・試算が同じものを読む。
 * 1行の打ち間違い（材料の slug・山札の枚数・値段の段）は型を通ったまま遊びを壊す。
 * しかも「コインが湧く」「最初の料理まで行けない」は、何十日も回さないと見えない。
 *
 * ## 何を見るか
 *
 * 1. 料理はすべて `content/recipes.ts` に在り、遊ぶ島の旅（`chapters.ts` の balkans）の期間に作ったもの（G-14）
 * 2. 建物の予定地は、見た配信の議事録（`streams/`）が在る（G-35）
 * 3. 山札1周に、どの素材も決まった枚数ずつ出る（G-21）
 * 4. おつかいは長いほど1時間あたりが少ない（G-20）。熟練の縮みは2割まで（G-26）
 * 5. 値段の段は上り続ける。ジュエルは ¥100 ごとに1つで、上限が無い（G-42・G-52。0051 決定4）。
 *    はじめのジュエルは 0 より多い整数（G-50。0051 決定5）
 * 6. 試算（`tools/game/econ_sim.mjs`）が決まりを1つも破らず、結果が仕様の帯に入る（G-63・G-64）。
 *    試算の CLI そのもの（人が数を変えたときに回す入口）も1筋だけ子として起こし、0 で終わるかを見る
 * 7. 難しさの物差し（G-67）: 案内・毎週の増え・いちばん難しいものが帯に入る。**帯を1つずつ外した数を
 *    判定に通し、その行が落ちることを先に見る**（対照。外れたら本物を見ずに 2）
 *
 * 2 では、予定地の記事の道（`Plot.article`）が `site/app` に面として在ること・予定地の条件が
 * 決まりの式（`plotGoal`・`LAST_COOKS`）どおりであること・絵（`art.json`）と `/play` の写しが在ることも見る。
 *
 * `chapters.ts` は `@/lib/builtAt` を引くので、そのままでは Node から読めない。
 * 作業用の場所に写し、その1行だけを決まった日付の差し替えに向けて読む（字を正規表現で拾わない）。
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..");

const G = await import(join(REPO, "site", "content", "game.ts"));
const { RECIPES } = await import(join(REPO, "site", "content", "recipes.ts"));
const SIM = await import(join(REPO, "tools", "game", "econ_sim.mjs"));

const bad = [];
const ok = (cond, msg) => {
  if (!cond) bad.push(msg);
};

if (!G.GAME_RECIPES.length || !G.MATERIALS.length) {
  console.error("数えるものが無い（game.ts が空）");
  process.exit(2);
}

/* 1. 料理は recipes.ts に在り、遊ぶ島の旅の期間に作ったもの */
const CH_TMP = mkdtempSync(join(tmpdir(), "game-rules-"));
writeFileSync(
  join(CH_TMP, "chapters.ts"),
  readFileSync(join(REPO, "site", "content", "chapters.ts"), "utf8").replace('"@/lib/builtAt"', '"./builtAt.ts"'),
);
writeFileSync(join(CH_TMP, "builtAt.ts"), 'export const BUILT_AT = new Date("2026-12-08T00:00:00Z");\n');
const { CHAPTERS } = await import(join(CH_TMP, "chapters.ts"));
rmSync(CH_TMP, { recursive: true, force: true });
const chapter = CHAPTERS.find((c) => c.slug === G.GAME_ISLAND);
ok(chapter && chapter.from, `chapters.ts に ${G.GAME_ISLAND} の章（from）が無い`);
const from = chapter?.from ?? "9999";
const to = chapter?.to || "9999-12-31";
const seenSlugs = new Set();
let starters = 0;
for (const r of G.GAME_RECIPES) {
  ok(!seenSlugs.has(r.slug), `料理が2回: ${r.slug}`);
  seenSlugs.add(r.slug);
  const rec = RECIPES.find((x) => x.slug === r.slug);
  ok(rec, `recipes.ts に無い料理: ${r.slug}`);
  if (rec) ok(rec.date >= from && rec.date <= to, `旅の期間の外の料理: ${r.slug} ${rec.date}`);
  if (rec) ok(rec.streams.some((s) => s.label === "調理" || s.label === "配信"), `作った回が無い料理: ${r.slug}`);
  ok(r.minutes > 0 && Number.isInteger(r.minutes), `調理時間が変: ${r.slug}`);
  const uses = Object.entries(r.uses);
  ok(uses.length > 0, `素材を使わない料理: ${r.slug}`);
  for (const [id, n] of uses) {
    ok(G.MATERIALS.some((x) => x.id === id), `無い素材: ${r.slug} ${id}`);
    ok(Number.isInteger(n) && n > 0, `素材の数が変: ${r.slug} ${id}`);
  }
  for (const d of Object.keys(r.dishes ?? {})) {
    ok(G.findRecipe(d), `材料の料理が無い: ${r.slug} ← ${d}`);
    ok(d !== r.slug, `自分を材料にしている: ${r.slug}`);
  }
  if (r.starter) starters++;
}
ok(starters === 1, `最初から持つ料理は1品（いま ${starters}）`);
const starter = G.GAME_RECIPES.find((r) => r.starter);
ok(starter && !starter.dishes, "最初の料理は、ほかの料理を材料にしない");
for (const [k] of Object.entries(G.STARTER.bag)) ok(G.isItemKey(k), `はじめの配りものの鍵が変: ${k}`);
if (starter) {
  for (const [id, n] of Object.entries(starter.uses)) {
    ok((G.STARTER.bag[G.materialKey(id)] ?? 0) >= n, `はじめの配りもので最初の料理が作れない: ${id}`);
  }
}

/* 2. 建物の予定地は、見た配信の議事録が在る */
const streamFiles = new Set();
const sdir = join(REPO, "streams");
if (existsSync(sdir)) {
  for (const y of readdirSync(sdir)) {
    const yd = join(sdir, y);
    if (!/^\d{4}$/.test(y)) continue;
    for (const mo of readdirSync(yd)) {
      const md = join(yd, mo);
      if (!/^\d{2}$/.test(mo)) continue;
      for (const f of readdirSync(md)) streamFiles.add(f);
    }
  }
}
const ids = new Set();
for (const u of [...G.STOVES, ...G.PLOTS]) {
  ok(!ids.has(u.id), `かまど・予定地の id が2回: ${u.id}`);
  ids.add(u.id);
}
for (const p of G.PLOTS) {
  const hit = [...streamFiles].some((f) => f.startsWith(p.seen.date) && f.includes(p.seen.videoId));
  ok(hit, `予定地の見た配信の議事録が無い: ${p.id} ${p.seen.date} ${p.seen.videoId}`);
  ok(p.seen.date >= from && p.seen.date <= to, `旅の期間の外の建物: ${p.id}`);
  ok(p.goal !== null, `予定地は最初から建たない: ${p.id}`);
  if (p.goal && p.goal.metric.kind === "cooks-of") {
    for (const s of p.goal.metric.slugs) ok(G.findRecipe(s), `予定地の条件に無い料理: ${p.id} ${s}`);
  }
}
/* 予定地の記事の道（G-35・0051 決定8）。その建物の記事、無ければその街・国の案内。`site/app` に面が在ること */
const ART = JSON.parse(readFileSync(join(REPO, "site", "public", "game", "art.json"), "utf8"));
const PLAY_LONG = JSON.parse(readFileSync(join(REPO, "site", "content", "playArt.json"), "utf8")).long ?? {};
for (const p of G.PLOTS) {
  const a = p.article;
  ok(typeof a === "string" && a.startsWith(`/travel/${p.country}`), `予定地の記事の道が、その国の旅の面でない: ${p.id} ${a}`);
  ok(typeof a === "string" && !/[?#]/.test(a) && existsSync(join(REPO, "site", "app", ...a.split("/").filter(Boolean), "page.tsx")), `予定地の記事の道に面が無い: ${p.id} ${a}`);
  /* 条件の皿数は決まりの式どおり（手で1つずつ決めない） */
  if (p.goal && p.goal.metric.kind === "cooks-of") {
    const slugs = p.goal.metric.slugs;
    const nth = [0, 1, 2, 3].find((k) => G.plotGoal(slugs, k).count === p.goal.count);
    ok(nth !== undefined, `予定地の皿数が plotGoal の式に無い: ${p.id} ${p.goal.count}`);
  } else {
    ok(p.goal?.count === G.LAST_COOKS, `島ぜんぶで建つ予定地は LAST_COOKS: ${p.id}`);
  }
  /* 絵（建った・まだ）と、遊び方の面（/play）の写し */
  for (const st of ["built", "plan"]) {
    const row = ART[`${p.id}:${st}`];
    ok(row && existsSync(join(REPO, "site", "public", ...row.src.split("/").filter(Boolean))), `予定地の絵が無い: ${p.id}:${st}`);
  }
  ok(PLAY_LONG[`${p.id}:built`] > 0, `遊び方の面の写しの表に無い: ${p.id}:built`);
  ok(existsSync(join(REPO, "site", "public", "play", `${p.id}-built.webp`)), `遊び方の面の写しが焼けていない: ${p.id}（python3 tools/game/playthumbs.py）`);
}
ok(G.STOVES[G.STOVES.length - 1].goal?.count === G.LAST_COOKS, "最後のかまどは LAST_COOKS");
ok(G.STOVES[0].goal === null, "1口目のかまどは最初から開いている");
for (let i = 2; i < G.STOVES.length; i++) {
  ok(G.STOVES[i].goal.count > G.STOVES[i - 1].goal.count, `かまどの条件が上り続けていない: ${G.STOVES[i].id}`);
}

/* 3. 山札1周に、どの素材も決まった枚数ずつ */
ok(G.DECK_SIZE === G.MATERIALS.reduce((a, x) => a + x.cards, 0), "山札の枚数が合わない");
for (const seed of [1, 42, 0xdeadbeef, 20261208]) {
  for (const cycle of [0, 1, 7]) {
    const count = {};
    for (let i = 0; i < G.DECK_SIZE; i++) {
      const c = G.cardAt(seed, cycle * G.DECK_SIZE + i);
      count[c] = (count[c] ?? 0) + 1;
    }
    for (const x of G.MATERIALS) ok(count[x.id] === x.cards, `山札1周の枚数がずれた: 種 ${seed} 周 ${cycle} ${x.id}`);
  }
}
ok(G.cardAt(7, 5) === G.cardAt(7, 5), "同じ種・同じ枚目で違う札が出た");

/* 4. おつかいと熟練 */
const tiers = G.ERRAND_TIERS;
for (let i = 1; i < tiers.length; i++) {
  ok(tiers[i].minutes > tiers[i - 1].minutes, "おつかいが短い順に並んでいない");
  ok(tiers[i].cards > tiers[i - 1].cards, "長いおつかいのほうが1回の持ち帰りが少ない");
  ok(tiers[i].cards / tiers[i].minutes < tiers[i - 1].cards / tiers[i - 1].minutes, `長いおつかいのほうが1時間あたり多い: ${tiers[i].id}`);
}
for (const t of tiers) {
  const h = G.errandHaul(99, 0, 0, t.id);
  ok(h.cards.length === t.cards && h.coins >= t.coins[0] && h.coins <= t.coins[1], `おつかいの持ち帰りが幅の外: ${t.id}`);
}
ok(Math.max(...G.MASTERY_SPEEDUP) <= 0.2, "熟練の縮みが2割を超えている");
for (let i = 1; i < G.MASTERY_SPEEDUP.length; i++) ok(G.MASTERY_SPEEDUP[i] >= G.MASTERY_SPEEDUP[i - 1], "熟練で調理が遅くなる段がある");
ok(G.MASTERY_SPEEDUP.length === G.MASTERY_STEPS.length + 1, "熟練の段と縮みの数が合わない");
ok(G.masteryStars(0) === 0 && G.masteryStars(1) === 1, "1回作れば星1");
for (const r of G.GAME_RECIPES) ok(G.cookMinutes(r.slug, 9999) >= Math.ceil(r.minutes * 0.8), `熟練しても2割より縮んだ: ${r.slug}`);

/* 5. 値段とジュエル */
for (const k of [...G.MATERIALS.map((x) => G.materialKey(x.id)), ...G.GAME_RECIPES.map((r) => G.dishKey(r.slug))]) {
  const s = G.priceSteps(k);
  ok(s.length === G.MARKET.steps.length, `値段の段の数: ${k}`);
  for (let i = 1; i < s.length; i++) ok(s[i] > s[i - 1], `値段の段が上り続けていない: ${k}`);
  ok(s[0] >= 1, `1コイン未満の段: ${k}`);
}
for (const r of G.GAME_RECIPES) ok(r.starter ? G.recipePrice(r.slug) === 0 : G.recipePrice(r.slug) > 0, `レシピの値段が変: ${r.slug}`);
ok(G.MARKET.lots.every((n) => Number.isInteger(n) && n > 0 && n <= G.MARKET.maxQty), "出せる口数が上限の外");
ok(G.marketFee(5) === 1 && G.marketFee(100) === 10, "手数料の切り捨てと最低1コイン");
ok(G.jewelsForTip(99) === 0, "¥99 でジュエルが付いた");
ok(G.jewelsForTip(1000) === 10, "¥1,000 で10にならない");
ok(G.jewelsForTip(1099) === 10, "¥100 未満の端数でジュエルが付いた");
/* **上限なし**（0051 決定4）。前の上限（1回50・月100）に当たる額で確かめる */
ok(G.jewelsForTip(20000) === 200, `¥20,000 で200にならない（${G.jewelsForTip(20000)}）`);
ok(G.jewelsForTip(100000) === 1000, `¥100,000 で1000にならない（${G.jewelsForTip(100000)}）`);
ok(G.jewelsForTip(Number.NaN) === 0 && G.jewelsForTip(Infinity) === 0, "数でない額で付いた");
ok(!("jewelPerTip" in G.SKIP) && !("jewelPerMonth" in G.SKIP), "ジュエルの上限の数が SKIP に残っている");
ok(Number.isInteger(G.SKIP.starterJewels) && G.SKIP.starterJewels > 0, `はじめのジュエルが正の整数でない（${G.SKIP.starterJewels}）`);
ok(G.jewelsToFinish(0) === 0 && G.jewelsToFinish(1) === 1 && G.jewelsToFinish(30 * 60_000) === 1 && G.jewelsToFinish(30 * 60_000 + 1) === 2, "ジュエルの切り上げ");
ok(G.adDay(Date.UTC(2026, 11, 8, 18, 59)) === "2026-12-08" && G.adDay(Date.UTC(2026, 11, 8, 19, 0)) === "2026-12-09", "広告の日付は日本時間の朝4時で変わる");

/* 6. 試算 */
const byName = {};
for (const name of ["solo-casual", "small", "medium", "drought", "empty-start", "weekly", "hardest", "large"]) {
  const s = SIM.summarize(SIM.simulate(name));
  byName[name] = s;
  for (const v of s.violations) bad.push(`試算 ${name}: ${v}`);
}
const row = (name, type) => byName[name].rows.find((r) => r.type === type);
const casual = row("medium", "casual");
const daily = row("medium", "daily");
const hard = row("medium", "hardcore");
const ads = row("medium", "ads");
const jewel = row("medium", "jewel");
ok(casual.allRecipesDay !== null && casual.allRecipesDay >= 18 && casual.allRecipesDay <= 35, `毎日2回の人が全レシピまで ${casual.allRecipesDay} 日（帯 18〜35）`);
const r1 = daily.cardsPerDay / casual.cardsPerDay;
ok(r1 >= 1.1 && r1 <= 1.6, `こまめ/毎日2回 = ${r1.toFixed(2)}（帯 1.1〜1.6）`);
ok(hard.cardsPerDay / casual.cardsPerDay <= 2.0, `30分おき/毎日2回 = ${(hard.cardsPerDay / casual.cardsPerDay).toFixed(2)}（2.0以下）`);
ok(ads.cardsPerDay / daily.cardsPerDay <= 1.5, `広告/こまめ = ${(ads.cardsPerDay / daily.cardsPerDay).toFixed(2)}（1.5以下）`);
ok(jewel.cardsPerDay / daily.cardsPerDay <= 1.5, `投げ銭/こまめ = ${(jewel.cardsPerDay / daily.cardsPerDay).toFixed(2)}（1.5以下）`);
const solo2 = byName["solo-casual"].stoves["stove-2"];
ok(solo2 !== undefined && solo2 <= 7, `島に1人で2口目まで ${solo2} 日（7日以内）`);
const allOpen = byName.medium.stoves[G.STOVES[G.STOVES.length - 1].id];
ok(allOpen === undefined || allOpen > 14, `40人の島で全部のかまどが ${allOpen} 日で開いた（14日より後）`);
ok(byName["empty-start"].rows[0].cooksPerDay > 0, "何も持たずに始めた人が1皿も作れない");

/* 7. 難しさの物差し（G-67）。先に対照: 帯を1つずつ外した数を判定に通し、その行だけが新しく落ちるか */
const measured = SIM.measureDifficulty(byName);
if (!measured) {
  console.error("難しさの物差しを測れない（weekly・hardest・large のどれかが無い）");
  process.exit(2);
}
const realRows = SIM.judgeDifficulty(measured);
const realBad = new Set(realRows.filter((r) => !r.ok).map((r) => r.id));
const BREAKS = {
  tutorial: (m) => (m.tutorial.firstDishSec = SIM.DIFFICULTY_BANDS.tutorialSec + 1),
  "tutorial-left": (m) => (m.tutorial.leftCards = m.tutorial.casualCardsPerDay),
  "weekly-daily": (m) => (m.weekly.daily.maxBacklog = SIM.DIFFICULTY_BANDS.dailyBacklog + 1),
  "weekly-casual": (m) => (m.weekly.casual.lag = m.weekly.daily.lag),
  "weekly-plot": (m) => (m.weekly.plotLag = SIM.DIFFICULTY_BANDS.plotLag + 1),
  "hard-40": (m) => (m.hardest.plotLast = m.hardest.days - 1),
  "hard-300": (m) => (m.large.stoveLast = null),
  star5: (m) => (m.hardest.dailyStar5Share = 1 / 8),
};
const bandIds = realRows.map((r) => r.id);
const missedControl = [];
for (const id of bandIds) {
  if (!BREAKS[id]) {
    missedControl.push(`${id}: 対照が無い`);
    continue;
  }
  const m2 = structuredClone(measured);
  BREAKS[id](m2);
  const got = new Set(SIM.judgeDifficulty(m2).filter((r) => !r.ok).map((r) => r.id));
  const want = new Set([...realBad, id]);
  if (got.size !== want.size || [...want].some((x) => !got.has(x))) missedControl.push(`${id}: 外したのに [${[...got].join(",")}]`);
}
for (const id of Object.keys(BREAKS)) if (!bandIds.includes(id)) missedControl.push(`${id}: 判定に行が無い`);
if (missedControl.length) {
  console.error(`難しさの物差しの対照が外れた（${missedControl.length}）`);
  for (const x of missedControl) console.error(`- ${x}`);
  process.exit(2);
}
for (const r of realRows) ok(r.ok, `G-67 ${r.what}: ${r.got}（帯 ${r.band}）`);
/* 毎週の増えが、測った数だけ足されたか（足していなければ「追いついた」は何も言っていない） */
let wantDishes = 0;
let wantPlots = 0;
for (let wk = 1; wk <= SIM.WEEKLY.weeks; wk++) {
  wantDishes += SIM.perWeek(SIM.WEEKLY.dishesTenths, wk);
  wantPlots += SIM.perWeek(SIM.WEEKLY.plotsTenths, wk);
}
ok(byName.weekly.added.dishes === wantDishes && wantDishes > 0, `毎週の増えの料理が ${byName.weekly.added.dishes}（${wantDishes} のはず）`);
ok(byName.weekly.added.plots === wantPlots && wantPlots > 0, `毎週の増えの予定地が ${byName.weekly.added.plots}（${wantPlots} のはず）`);
/* 足したものは回し終わったら残らない（ほかの筋書き・画面の表に混ざらない） */
ok(G.GAME_RECIPES.length === seenSlugs.size, "毎週の増えの料理が、回し終わったあとも表に残っている");
ok(!G.PLOTS.some((p) => /^w\d+-plot/.test(p.id)), "毎週の増えの予定地が、回し終わったあとも表に残っている");

/* 試算の CLI（数を変えた人が回す入口）。1筋だけ起こして、0 で終わり JSON が読めるか */
const cli = spawnSync(process.execPath, ["--no-warnings", join(REPO, "tools", "game", "econ_sim.mjs"), "empty-start", "--json"], { encoding: "utf8" });
ok(cli.status === 0, `試算の CLI が ${cli.status} で終わった: ${(cli.stderr || "").slice(0, 200)}`);
let cliRows = null;
try {
  cliRows = JSON.parse(cli.stdout);
} catch {
  /* 下で落とす */
}
ok(Array.isArray(cliRows) && cliRows[0]?.violations?.length === 0, "試算の CLI の JSON が読めない、または決まりを破った");
const cliBad = spawnSync(process.execPath, ["--no-warnings", join(REPO, "tools", "game", "econ_sim.mjs"), "no-such-scenario"], { encoding: "utf8" });
ok(cliBad.status === 2, `無い筋書きを渡した CLI が 2 で終わらない（${cliBad.status}）`);

if (bad.length) {
  console.log(`食い違い ${bad.length} 件`);
  for (const b of bad) console.log(`- ${b}`);
  process.exit(1);
}
console.log(
  `通った: 料理 ${G.GAME_RECIPES.length}・素材 ${G.MATERIALS.length}・かまど ${G.STOVES.length}・予定地 ${G.PLOTS.length}・試算 ${Object.keys(byName).length} 筋・` +
    `難しさの帯 ${realRows.length} 行（対照 ${Object.keys(BREAKS).length}）・毎週の増え 料理 ${wantDishes}・予定地 ${wantPlots}`,
);
process.exit(0);
