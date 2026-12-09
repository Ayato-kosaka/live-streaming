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
 *    はじめのジュエルは案内で使う数ちょうどで、余りが0（G-50。0054）。
 *    市場: 料理のめやすは材料のめやすの合計より高く、買って作って売る儲けは全部の料理で `MARKET_MARGIN` の幅（G-41。0054）。
 *    レシピ屋は値段の順に並び、1つ前の料理を星 `RECIPE_STARS_TO_UNLOCK` まで作ると次が買える（G-24。0054）
 * 6. 試算（`tools/game/econ_sim.mjs`）が決まりを1つも破らず、結果が仕様の帯に入る（G-63・G-64）。
 *    試算の CLI そのもの（人が数を変えたときに回す入口）も1筋だけ子として起こし、0 で終わるかを見る
 * 7. 難しさの物差し（G-67）: 案内・毎週の増え（2国の章・1国だけの章、いまの島）・かまど（いまの島・常連の島）・
 *    いちばん難しいもの・市場が帯に入る。
 *    **帯を1つずつ外した数を判定に通し、その行だけが落ちることを先に見る**（対照。外れたら本物を見ずに 2）
 * 8. 建物は島に置かれてからの数で建つ（`questProgress` に `base`。条件の鍵ごと。G-35）。料理は届けた皿、おつかいは長い順に余りを回し、条件の数は人数の係数つき。
 *    かまどは、どの料理でも島の累計
 * 9. 一度並んだレシピは閉じない（くらしの控え `shelf`）。熟練は星3。条件の1品目は早い料理。料理のめやすの調理時間に上限（0054）
 *
 * 2 では、建物の記事の道（`Plot.article`）が `site/app` に面として在ること・建物の条件が
 * 決まりの式（`questNeeds`。1品目は早い料理、2品目はその建物の国の料理）とぴったり同じであること・
 * 建ったあとの思い出の1行（`Plot.memory`）が在ること・絵（`art.json`）と `/play` の写しが在ることも見る。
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
  ok(Array.isArray(p.needs) && p.needs.length > 0, `建物に条件が無い（最初から建つ）: ${p.id}`);
  ok(typeof p.memory === "string" && p.memory.trim().length > 0, `建ったあとの思い出の1行が無い: ${p.id}`);
  for (const n of p.needs) {
    ok(Number.isInteger(n.count) && n.count > 0, `建物の条件の数が変: ${p.id} ${n.count}`);
    if (n.kind === "dish") ok(G.findRecipe(n.slug), `建物の条件に無い料理: ${p.id} ${n.slug}`);
    else ok(G.ERRAND_TIERS.some((t) => t.id === n.tier), `建物の条件に無いおつかいの長さ: ${p.id} ${n.tier}`);
  }
}
/* 予定地の記事の道（G-35・0051 決定8）。その建物の記事、無ければその街・国の案内。`site/app` に面が在ること */
const ART = JSON.parse(readFileSync(join(REPO, "site", "public", "game", "art.json"), "utf8"));
const PLAY_LONG = JSON.parse(readFileSync(join(REPO, "site", "content", "playArt.json"), "utf8")).long ?? {};
const undrawn = [];
for (const p of G.PLOTS) {
  const a = p.article;
  ok(typeof a === "string" && a.startsWith(`/travel/${p.country}`), `予定地の記事の道が、その国の旅の面でない: ${p.id} ${a}`);
  ok(typeof a === "string" && !/[?#]/.test(a) && existsSync(join(REPO, "site", "app", ...a.split("/").filter(Boolean), "page.tsx")), `予定地の記事の道に面が無い: ${p.id} ${a}`);
  /* 条件は決まりの式（`questNeeds`）とぴったり同じ（数を1軒ずつ手で決めない）。料理は1〜2品・おつかいの長さは1〜2つ、
     同じものを2回入れない。1つ目の料理は、その建物の国で作った料理（recipes.ts の国。主にその国の料理で建てる） */
  const dishes = (p.needs ?? []).filter((n) => n.kind === "dish").map((n) => n.slug);
  const tiersOf = (p.needs ?? []).filter((n) => n.kind === "errand").map((n) => n.tier);
  ok(JSON.stringify(p.needs) === JSON.stringify(G.questNeeds(dishes, tiersOf)), `建物の条件が questNeeds の式と違う: ${p.id}`);
  ok(dishes.length >= 1 && dishes.length <= 2 && tiersOf.length >= 1 && tiersOf.length <= 2, `建物の条件の形が、料理1〜2品・おつかい1〜2つでない: ${p.id}`);
  ok(new Set(dishes).size === dishes.length && new Set(tiersOf).size === tiersOf.length, `建物の条件に同じものが2回: ${p.id}`);
  /* 1品目は早い料理（だれでも持っている。0054）、2品目はその建物の国で作った料理 */
  ok(G.earlyDishes().includes(dishes[0]), `建物の1品目が早い料理でない: ${p.id} ${dishes[0]}`);
  /* その国で作った料理がまだ無い建物（セルビアの候補）だけ、1品で置ける */
  /* はじめに置く数軒（`QUEST.earlyPlots`）は、2品目も早い料理（5-4） */
  const firstFew = G.plotOrder().slice(0, G.QUEST.earlyPlots).some((x) => x.id === p.id);
  ok(firstFew ? dishes.every((d) => G.earlyDishes().includes(d)) : dishes.length === 2 ? RECIPES.find((x) => x.slug === dishes[1])?.country === p.country : !RECIPES.some((x) => x.country === p.country), `建物の2品目が、その建物の国の料理でない（はじめの数軒は早い料理でない）: ${p.id} ${dishes[1]}`);
  /* 絵（建った・まだ）と、遊び方の面（/play）の写し。**建物の候補は全部 PLOTS に在り、絵は描けたものから入る**
     （0054 決定16）。絵の無い候補は島の上と紹介の面に出ない（一覧で書き出す）。絵の行が在れば、ファイルと写しまで揃う */
  if (!ART[`${p.id}:built`] && !ART[`${p.id}:plan`]) {
    undrawn.push(p.id);
    continue;
  }
  for (const st of ["built", "plan"]) {
    const row = ART[`${p.id}:${st}`];
    ok(row && existsSync(join(REPO, "site", "public", ...row.src.split("/").filter(Boolean))), `予定地の絵が無い: ${p.id}:${st}`);
  }
  ok(PLAY_LONG[`${p.id}:built`] > 0, `遊び方の面の写しの表に無い: ${p.id}:built`);
  /* 写しを焼く道具の名前を、下の知らせの字に書かない。このファイルは子を起こす（spawnSync）ので、棚卸し
     （python/watch_census_selftest.py）が字の中の道具名を「ここから走っている」と数え、手で回す断り
     （python/watch_excuses.py）を「古い」と言って CI を赤くした（2026-12-09）。焼きかたは表の _why が持つ */
  ok(existsSync(join(REPO, "site", "public", "play", `${p.id}-built.webp`)), `遊び方の面の写しが焼けていない: ${p.id}（焼きかたは site/content/playArt.json の _why）`);
}
if (undrawn.length) console.log(`（参考）絵がまだ無い建物の候補 ${undrawn.length}件: ${undrawn.join(" ")}`);
/* この枝では、絵の在る建物は前の7軒から石の橋を除いた6軒（銅像の橋の絵は、絵の取り込みの枝に在る） */
ok(G.PLOTS.length - undrawn.length >= 6, "絵の在る建物が減った");
/* 建設クエストの量の物差し（`QUEST`）。料理は正のめやす、おつかいはどの長さにも正の回数 */
ok(G.QUEST.dishCoins > 0 && G.ERRAND_TIERS.every((t) => Number.isInteger(G.QUEST.errands[t.id]) && G.QUEST.errands[t.id] > 0), "建設クエストの量の数が変");
ok(G.questNeeds(["hottarakashi-bread"], ["s"])[0].count === Math.ceil(G.QUEST.dishCoins / G.dishValue("hottarakashi-bread")), "questNeeds の皿数が、めやすの合計 ÷ 料理のめやすでない");
ok(G.questNeeds(["biryani", "hottarakashi-bread"], [])[0].count < G.questNeeds(["biryani", "hottarakashi-bread"], [])[1].count, "値の高い料理ほど皿数が少なくない");
for (const k of ["plotGoal", "LAST_COOKS", "PLOT_PER_DISH", "PLOT_MIN", "PLOT_MAX", "PLOT_STEP", "isPlot", "COOK_MINUTE_VALUE"]) ok(!(k in G), `前の建物の決まり（${k}）が残っている`);
for (const u of G.STOVES) ok(u.goal === null || u.goal.metric.kind === "cooks", `かまどの条件が、どの料理でも数えるものでない: ${u.id}`);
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
/* はじめのジュエルは、案内で使う数ちょうど（最初の料理といちばん短いおつかいの時短）。余りは0（0054） */
{
  const st = G.GAME_RECIPES.find((r) => r.starter);
  const shortest = Math.min(...G.ERRAND_TIERS.map((t) => t.minutes));
  const need = G.jewelsToFinish(G.cookMinutes(st.slug, 0) * 60_000) + G.jewelsToFinish(shortest * 60_000);
  ok(G.TUTORIAL_JEWELS === need && G.SKIP.starterJewels === need, `はじめのジュエル ${G.SKIP.starterJewels} が、案内で使う数 ${need} と違う`);
  ok(SIM.tutorial().left === 0, `案内のあとにジュエルが ${SIM.tutorial().left} 残る`);
}

/* 市場の物差し（0054）。料理のめやす > 材料のめやすの合計。買って作って売る儲けは全部の料理で幅の中 */
for (const r of G.GAME_RECIPES) {
  ok(G.dishValue(r.slug) > G.inputValue(r.slug), `料理のめやすが材料のめやすの合計以下: ${r.slug}`);
  const mg = G.marketMargin(r.slug);
  ok(mg >= G.MARKET_MARGIN[0] && mg <= G.MARKET_MARGIN[1], `買って作って売る儲けが幅の外: ${r.slug} ${(mg * 100).toFixed(1)}%`);
  if (!r.starter) ok(G.recipePrice(r.slug) === Math.round((G.dishValue(r.slug) * G.RECIPE_PRICE_FACTOR) / 10) * 10, `レシピの値段が料理のめやすの決まった倍でない: ${r.slug}`);
}
ok(G.itemValue(G.dishKey("biryani")) === G.dishValue("biryani"), "持ち物のめやすが料理のめやすと違う");

/* レシピ屋の並びと熟練の条件（G-24。0054） */
{
  const N = G.RECIPE_STARS_TO_UNLOCK;
  ok(Number.isInteger(N) && N >= 1 && N <= G.MASTERY_STEPS.length, `熟練の条件の星が変（${N}）`);
  const order = G.recipeOrder();
  ok(order.length === G.GAME_RECIPES.length && new Set(order).size === order.length, "レシピ屋の並びに抜けか重なりがある");
  ok(G.findRecipe(order[0])?.starter === true, "レシピ屋の並びの先頭が最初の1品でない");
  for (let i = 1; i < order.length; i++) {
    ok(G.recipePrice(order[i]) >= G.recipePrice(order[i - 1]), `レシピ屋の並びが値段の順でない: ${order[i]}`);
    ok(G.recipeGate(order[i]) === order[i - 1], `熟練の条件の料理が並びの1つ前でない: ${order[i]}`);
  }
  ok(G.recipeGate(order[0]) === null && G.recipeUnlocked(order[0], {}), "最初の1品に条件が付いた");
  /* 関所を見るのは、建設中の予定地の条件に無い料理（建設中の予定地が無ければ、全部の料理に関所。5-3） */
  const qd = G.questDishes();
  const i2 = order.findIndex((slug, i) => i >= 2 && !qd.has(slug));
  const second = order[i2];
  const at = G.MASTERY_STEPS[N - 1];
  ok(i2 >= 2 && G.recipeUnlocked(second, { [order[i2 - 1]]: at }), `1つ前を星${N}（${at}回）まで作ったのに並ばない`);
  ok(!G.recipeUnlocked(second, { [order[i2 - 1]]: at - 1 }), `1つ前を星${N}まで作っていないのに並んだ`);
  ok(!G.recipeUnlocked(second, { [order[i2 - 2]]: 1e6 }), "2つ前だけ作って、並びを飛ばして買えた");
}
ok(G.jewelsToFinish(0) === 0 && G.jewelsToFinish(1) === 1 && G.jewelsToFinish(30 * 60_000) === 1 && G.jewelsToFinish(30 * 60_000 + 1) === 2, "ジュエルの切り上げ");
ok(G.adDay(Date.UTC(2026, 11, 8, 18, 59)) === "2026-12-08" && G.adDay(Date.UTC(2026, 11, 8, 19, 0)) === "2026-12-09", "広告の日付は日本時間の朝4時で変わる");

/* 8. 建物は島に置かれてからの数（G-35）。料理は届けた皿（その予定地に）、おつかいは長い順に余りを短い条件へ回す（0054）。
      条件の数は、置かれたときの人数の係数を掛けたもの。base は条件の鍵（d:<料理>・e:<長さ>）で持つ。かまどは島の累計 */
{
  const plot = G.PLOTS.find((p) => p.id === "white-stairs");
  const stove = G.STOVES[1];
  ok(plot && plot.needs.some((n) => n.kind === "errand" && n.tier === "s") && plot.needs.some((n) => n.kind === "errand" && n.tier === "m") && !plot.needs.some((n) => n.kind === "errand" && n.tier === "l"),
    "white-stairs の条件が、小と中のおつかい（大は無し）でない（確かめの前提が崩れた）");
  const dishes = plot.needs.filter((n) => n.kind === "dish");
  const goalOf = (tier, people) => G.questGoal(plot.needs.find((n) => n.kind === "errand" && n.tier === tier), people);
  /* 鍵: 料理は d:<slug>、おつかいは e:<長さ>。base はおつかいの3つの長さ全部を持つ（長い冒険を短い条件へ回すため） */
  ok(G.needKey(dishes[0]) === `d:${dishes[0].slug}` && G.errandKey("s") === "e:s", "条件の鍵の形が変");
  const errands0 = { s: 50, m: 50, l: 50 };
  const b0 = G.questBase(plot, { errands: errands0, delivered: { [plot.id]: { [dishes[0].slug]: 2 } } });
  ok(b0["e:s"] === 50 && b0["e:m"] === 50 && b0["e:l"] === 50 && b0[G.needKey(dishes[0])] === 2 && b0[G.needKey(dishes[1])] === 0, `questBase が鍵ごとの数でない ${JSON.stringify(b0)}`);
  const base = { [plot.id]: { ...b0, [G.needKey(dishes[0])]: 0 } };
  const people = { [plot.id]: 3 };
  const full = Object.fromEntries(dishes.map((n) => [n.slug, G.questGoal(n, 3)]));
  const tally = (errands, delivered = full) => ({ errands, delivered: { [plot.id]: delivered }, base, people });
  /* 置いた日: 島の累計があっても進まない */
  ok(G.questProgress(plot, tally(errands0, {})).every((q) => q.now === 0), "置いた日の建物が、島の累計で進んだ");
  /* 係数: 3人で置かれた島の数 = 基準の数 × 3^exp（切り上げ）。1人は基準のまま、人数の上の端で頭打ち、0人は1人と同じ */
  ok(G.questProgress(plot, tally(errands0)).every((q, i) => q.goal === Math.max(1, Math.ceil(plot.needs[i].count * Math.pow(3, G.QUEST.scale.exp)))), "条件の数が、基準の数 × 人数の係数でない");
  ok(G.questScale(1) === G.QUEST.scale.small.rate && G.questScale(0) === G.QUEST.scale.small.rate && G.questScale(3) === Math.pow(3, G.QUEST.scale.exp) && G.questScale(G.QUEST.scale.maxPeople * 3) === G.questScale(G.QUEST.scale.maxPeople) && G.questScale(40) > G.questScale(3), "人数の係数の端が変");
  /* 割り当て: 大の回数は大の条件（無い）→ 中 → 小の順に余りが回る。大だけで小と中が埋まる */
  const gs = goalOf("s", 3);
  const gm = goalOf("m", 3);
  ok(G.isBuilt(plot, tally({ s: 50, m: 50, l: 50 + gs + gm })), "大の冒険だけで、中と小の条件が埋まらない（長いものは短い条件も埋める）");
  ok(!G.isBuilt(plot, tally({ s: 50, m: 50, l: 50 + gs + gm - 1 })), "大の冒険が1回足りないのに建った");
  /* 小の回数は中の条件に回らない（短いものは長い条件を埋めない） */
  ok(!G.isBuilt(plot, tally({ s: 50 + gs + gm, m: 50, l: 50 })), "小の冒険で中の条件が埋まった");
  /* 中の余りは小へ */
  const q2 = G.questProgress(plot, tally({ s: 50, m: 50 + gm + 3, l: 50 }));
  ok(q2[plot.needs.findIndex((n) => n.tier === "s")].now === 3, "中の余りが小の条件に回らない");
  /* 料理は、その予定地に届けた皿だけ（ほかの予定地に届けた皿・島で作った皿は数えない）。足りなければ建たない */
  ok(!G.isBuilt(plot, { errands: { s: 50 + gs, m: 50 + gm, l: 50 }, delivered: { "stone-bridge": full }, base, people }), "ほかの予定地に届けた料理で建った");
  ok(G.isBuilt(plot, tally({ s: 50 + gs, m: 50 + gm, l: 50 })), "置かれてから条件ぶん届けて、おつかいを終えても建たない");
  ok(!G.isBuilt(plot, tally({ s: 50 + gs, m: 50 + gm, l: 50 }, { ...full, [dishes[1].slug]: full[dishes[1].slug] - 1 })), "料理が1皿足りないのに建った");
  /* 届けられる数（`deliverRoom`）は、残りの皿数。条件に無い料理は 0 */
  ok(G.deliverRoom(plot, dishes[0].slug, tally(errands0, {})) === full[dishes[0].slug] && G.deliverRoom(plot, dishes[0].slug, tally(errands0)) === 0, "届けられる数が、残りの皿数でない");
  ok(G.deliverRoom(plot, G.GAME_RECIPES.find((r) => !dishes.some((n) => n.slug === r.slug)).slug, tally(errands0, {})) === 0, "条件に無い料理を届けられる");
  /* まだ置かれていない（base に無い）・数え直しで減った・控えに無い鍵 */
  ok(!G.isBuilt(plot, { errands: { s: 1e6, m: 1e6, l: 1e6 }, delivered: { [plot.id]: full }, base: {}, people }), "まだ置かれていない（base に無い）建物が建った");
  ok(G.questProgress(plot, tally({ s: 0, m: 0, l: 0 }, {})).every((q) => q.now === 0), "数え直しで減ったときに、進みが負になった");
  /* 控えは鍵で引く: 条件の並びを入れ替えても、同じ控えで同じ進み（並びの添字で持つと、別の条件の控えが当たる） */
  const swapped = { ...plot, needs: [...plot.needs].reverse() };
  const a1 = G.questProgress(plot, tally({ s: 50 + 4, m: 50 + 2, l: 50 }));
  const a2 = G.questProgress(swapped, tally({ s: 50 + 4, m: 50 + 2, l: 50 })).reverse();
  ok(JSON.stringify(a1) === JSON.stringify(a2), "条件の並びを入れ替えると進みが変わる（base を並びで引いている）");
  /* 条件に料理を差し替えても、控えに無い鍵は「いま」から数える（前の料理の控えが当たらない） */
  const other = G.GAME_RECIPES.find((r) => !dishes.some((n) => n.slug === r.slug)).slug;
  const replaced = { ...plot, needs: plot.needs.map((n, i) => (n.kind === "dish" && i === 0 ? { ...n, slug: other } : n)) };
  ok(G.questProgress(replaced, { errands: errands0, delivered: { [plot.id]: { [other]: 7 } }, base, people })[0].now === 0, "控えに無い鍵が、島の累計で数えられた");
  /* 見本（base を渡さない）は累計で数え、係数は下の端 */
  ok(G.isBuilt(plot, { errands: { s: 1e3, m: 1e3 }, delivered: { [plot.id]: Object.fromEntries(dishes.map((n) => [n.slug, n.count])) } }), "base を渡さない見本で、島の累計で数えない");
  ok(G.isOpen(stove, { [other]: stove.goal.count }) && !G.isOpen(stove, { [other]: stove.goal.count - 1 }), "かまどが、どの料理でも島の累計で数えない");
}

/* 9. 一度並んだレシピは閉じない（くらしの控え `shelf`。0054）。並びの1つ前が変わっても、控えに在れば並ぶ */
{
  const order = G.recipeOrder();
  const at = G.MASTERY_STEPS[G.RECIPE_STARS_TO_UNLOCK - 1];
  ok(G.RECIPE_STARS_TO_UNLOCK === 3 && at === 10, `熟練の条件が星3（10回）でない（${G.RECIPE_STARS_TO_UNLOCK}・${at}回）`);
  /* **建設中の予定地**の条件の料理だけが、関所なしで並ぶ（5-3）。置かれる前・建ったあとの予定地の料理は関所が残る */
  const building = ["column-theatre"];
  const quest = G.questDishes(building);
  ok(quest.has("biryani") && G.questDishes().size === 0, "関所を外す料理が、建設中の予定地の条件の料理になっていない");
  ok(G.recipeUnlocked("biryani", {}, [], building) && !G.recipeUnlocked("biryani", {}), "建設中でない予定地の料理の関所が外れた（または建設中の料理の関所が残った）");
  ok(JSON.stringify(G.buildingPlots({ base: { a: {}, "white-stairs": {}, "column-theatre": {} }, open: { "white-stairs": 1 } })) === JSON.stringify(["column-theatre"]), "建設中の予定地の数えかたが、置かれていて建っていないものでない");
  /* 置いた時刻を持たない画面（島の答えが届く前の最初の1枚・見本）も一斉に置かない（G-35。第4周のレビュー「工事中の影16か所」） */
  const unbased = G.PLOTS.filter((p) => G.isPlaced({ open: {} }, p.id)).map((p) => p.id);
  ok(
    unbased.length === Math.min(G.QUEST.maxBuilding, G.plotOrder().length) && unbased.every((id) => G.plotOrder().slice(0, G.QUEST.maxBuilding).some((p) => p.id === id)),
    `置いた時刻を持たない画面で、見た日の順の頭から建設中の上限（${G.QUEST.maxBuilding}軒）だけを出していない（${unbased.length}軒）`,
  );
  ok(G.buildingPlots({ open: {} }).length <= G.QUEST.maxBuilding, "置いた時刻を持たない画面の建設中が、上限より多い（関所を外しすぎる）");
  const gated = order.find((slug, i) => i > 1 && !quest.has(slug));
  ok(!!gated && !G.recipeUnlocked(gated, {}) && G.recipeUnlocked(gated, {}, [gated]), "控えに在るレシピが閉じた");
  ok([...quest].every((slug) => G.recipeUnlocked(slug, {}, [], building)), "建設中の予定地の条件の料理が、関所なしで並ばない");
  const adds = G.shelfAdds({ [order[0]]: at }, [order[0]], [], building);
  ok(adds.includes(order[1]) && adds.every((slug) => slug === order[1] || quest.has(slug)), `星に届いた次のレシピと条件の料理だけを控えに足さない ${JSON.stringify(adds)}`);
  const rest = (owned, shelf) => G.shelfAdds({ [order[0]]: at }, owned, shelf).filter((slug) => !quest.has(slug));
  ok(rest([order[0], order[1]], []).length === 0 && rest([order[0]], [order[1]]).length === 0, "持っている・控えたレシピを、また控えに足した");
  /* 条件の1品目は早い料理（レシピ屋の並びの頭から）。2品目はその建物の国の料理 */
  ok(G.earlyDishes().length === G.QUEST.early && G.earlyDishes()[0] === order[0], "早い料理が、レシピ屋の並びの頭でない");
  /* 料理のめやすの調理時間に上限（長い料理が足されても、儲けが幅の上を超えない） */
  ok(G.DISH_MARKUP.maxMinutes > 0 && G.GAME_RECIPES.every((r) => r.minutes <= G.DISH_MARKUP.maxMinutes || G.marketMargin(r.slug) <= G.MARKET_MARGIN[1]), "料理のめやすの調理時間に上限が無い");
}

/* 10. 住人の注文の板・予定地の置きかた・案内の時短（決定の記録 0054・4-1〜4-6・5-2〜5-5） */
{
  /* 注文のお礼の1皿は料理のめやすから手数料を引いたもの。いちばん安い段で材料を買って作って納めると、手数料のあと5〜15% */
  for (const r of G.GAME_RECIPES) {
    const v = G.dishValue(r.slug);
    ok(G.orderPrice(r.slug) === v - G.marketFee(v), `注文のお礼が料理のめやすから決まらない: ${r.slug}`);
    const m = G.marketMargin(r.slug);
    ok(m >= G.MARKET_MARGIN[0] && m <= G.MARKET_MARGIN[1], `いちばん安い段で買って作って売った儲けが幅の外: ${r.slug} ${(m * 100).toFixed(1)}%`);
  }
  ok(G.MARKET.steps[0] === 0.95 && G.MARKET.steps[G.MARKET.steps.length - 1] === 1.2, `値段の段が 0.95〜1.2 倍でない（${G.MARKET.steps.join(",")}）`);
  ok(Number.isInteger(G.ORDERS.perDay) && G.ORDERS.perDay >= 1 && G.ORDERS.board > G.ORDERS.perDay, "注文の1日の枚数が正の整数でない・板の枚数より少なくない");
  /* 注文の板: 種と日付とレシピだけで決まる（同じなら同じ板）。持っているレシピだけ。お礼は1皿のお礼 × 皿数 */
  {
    const rs = G.recipeOrder().slice(0, 5);
    const b1 = G.dailyOrders(7, "2026-12-09", rs);
    const b2 = G.dailyOrders(7, "2026-12-09", rs);
    const b3 = G.dailyOrders(7, "2026-12-10", rs);
    /* 料理の札は `board` 枚、その後ろに作物の札（6-20）が `crops.cards` 枚 */
    const dishOf = (b) => b.filter((o) => !o.crop);
    const cropOf = (b) => b.filter((o) => o.crop);
    ok(dishOf(b1).length === G.ORDERS.board && cropOf(b1).length === G.ORDERS.crops.cards && JSON.stringify(b1) === JSON.stringify(b2), "注文の板が、同じ種・日付・レシピで同じにならない（料理の札と作物の札の枚数）");
    ok(b1.findIndex((o) => o.crop) === G.ORDERS.board, "作物の札が料理の札の後ろに無い");
    ok(dishOf(b1).every((o) => rs.includes(o.slug) && o.n >= G.ORDERS.dishes[0] && o.n <= G.ORDERS.dishes[1] && o.coins === G.orderPrice(o.slug) * o.n), "注文が持っていないレシピ・幅の外の皿数・お礼の式の外");
    ok(new Set(dishOf(b1).map((o) => o.slug)).size === G.ORDERS.board, "レシピが板の枚数より多いのに、同じ料理の注文が重なった");
    /* 作物の札（6-20）: 作物そのもの・個数は幅の中・お礼は式のとおり・鍵は素材の鍵 */
    const [clo, chi] = G.ORDERS.crops.n;
    ok(cropOf(b1).every((o) => G.findCrop(o.slug) && o.n >= clo && o.n <= chi && o.coins === G.cropOrderCoins(o.slug, o.n) && G.orderKey(o) === G.materialKey(o.slug)), "作物の札が、作物でない・幅の外の個数・お礼の式の外");
    /* 作物の札は手持ちだけでは納まらない（手持ちより多く頼む）。育てられる作物（手持ちが1つ以上）を頼む。上の端より多く持つ作物は頼まない */
    const c5 = G.dailyOrders(7, "2026-12-09", rs, () => 0, () => 5);
    ok(cropOf(c5).length === 1 && cropOf(c5)[0].n > 5, "作物の札が、手持ちだけで納まる個数を頼んだ");
    const tom = G.dailyOrders(7, "2026-12-09", rs, () => 0, (id) => (id === "tomato" ? 3 : 0));
    ok(cropOf(tom).length === 1 && cropOf(tom)[0].slug === "tomato", "作物の札が、育てられない作物（手持ち0）を頼んだ");
    ok(cropOf(G.dailyOrders(7, "2026-12-09", rs, () => 0, () => chi)).length === 0, "どの作物も上の端まで持っているのに、作物の札が出た（手持ちだけで納まる）");
    /* 市場のいちばん安い段で作物を買って納めても、少しだけの儲け（`MARKET_MARGIN` の幅。料理と同じ物差し） */
    for (const c of G.CROPS) {
      for (let n = clo; n <= chi; n++) {
        const m = G.cropOrderCoins(c.id, n) / (G.priceSteps(G.materialKey(c.id))[0] * n) - 1;
        ok(m >= G.MARKET_MARGIN[0] && m <= G.MARKET_MARGIN[1], `作物を安い段で買って納めた儲けが幅の外: ${c.id} ${n}個 ${(m * 100).toFixed(1)}%`);
      }
    }
    ok(JSON.stringify(b1) !== JSON.stringify(b3), "注文の板が、日が変わっても入れ替わらない");
    ok(G.dailyOrders(7, "2026-12-09", []).length === 0, "レシピの無い人に注文が出た");
    /* はじめての人（レシピ1つ・2つ）は、持っているレシピの数だけ・別の料理で出す（6-6） */
    const one = G.dailyOrders(7, "2026-12-09", rs.slice(0, 1));
    const two = G.dailyOrders(7, "2026-12-09", rs.slice(0, 2));
    ok(dishOf(one).length === 1 && dishOf(two).length === 2 && new Set(dishOf(two).map((o) => o.slug)).size === 2, `レシピが板の枚数より少ない人に、同じ料理の札が並んだ（${dishOf(one).length}枚・${dishOf(two).length}枚）`);
    /* 手持ちの少ない料理から選ぶ（6-1）: 1品だけ手持ちが無ければ、その料理が板に載る */
    const lack = rs[4];
    const held = G.dailyOrders(7, "2026-12-09", rs, (slug) => (slug === lack ? 0 : G.DISH_CAP));
    ok(held.some((o) => o.slug === lack), "手持ちの無い料理が、板に載らない（手持ちの少ない料理から選んでいない）");
  }
  /* 予定地は、絵のあるものを見た日の順に、待ちのあいだ1日1軒・建設中が3軒未満のとき（5-4） */
  const po = G.plotOrder();
  ok(po.every((p, i) => i === 0 || po[i - 1].seen.date <= p.seen.date), "予定地を置く順が、見た日の順でない");
  ok(po.length === G.PLOTS_DRAWN.length && po.every((p) => G.PLOTS_DRAWN.includes(p.id)), "絵の無い予定地が置く順に入った");
  {
    const ART = JSON.parse(readFileSync(join(REPO, "site", "public", "game", "art.json"), "utf8"));
    const drawn = G.PLOTS.filter((p) => `${p.id}:built` in ART).map((p) => p.id).sort();
    ok(JSON.stringify(drawn) === JSON.stringify([...G.PLOTS_DRAWN].sort()), `PLOTS_DRAWN が art.json の建った絵の行と合わない（絵あり: ${drawn.join(",")}）`);
  }
  ok(po.slice(0, G.QUEST.earlyPlots).every((p) => p.needs.every((n) => n.kind !== "dish" || G.earlyDishes().includes(n.slug))), "はじめに置く数軒の料理が、早い料理だけでない");
  {
    const D = 86_400_000;
    const t = 1_000_000;
    ok(G.nextPlot({ base: {}, open: {}, first: null }, t) === null, "最初の受け取りが無いのに予定地を置いた");
    ok(G.nextPlot({ base: {}, open: {}, first: t }, t)?.id === po[0].id, "最初の受け取りのまとめで、1軒目を置かない");
    const b1 = { [po[0].id]: { [G.PLACED_KEY]: t } };
    ok(G.nextPlot({ base: b1, open: {}, first: t }, t + D - 1) === null && G.nextPlot({ base: b1, open: {}, first: t }, t + D)?.id === po[1].id, "待ちのあいだ1日1軒になっていない");
    const b3 = Object.fromEntries(po.slice(0, G.QUEST.maxBuilding).map((p, i) => [p.id, { [G.PLACED_KEY]: t + i * D }]));
    ok(G.nextPlot({ base: b3, open: {}, first: t }, t + 30 * D) === null, `建設中が${G.QUEST.maxBuilding}軒あるのに次を置いた`);
    ok(G.nextPlot({ base: b3, open: { [po[0].id]: t + 5 * D }, first: t }, t + 30 * D)?.id === po[G.QUEST.maxBuilding].id, "1軒建ったのに次を置かない");
  }
  ok(G.PLOTS.some((p) => p.id === "statue-bridge") && !G.PLOTS.some((p) => p.id === "stone-bridge"), "石の橋が銅像の橋に差し替わっていない");
  ok(new Set(G.PLOTS.map((p) => p.id)).size === G.PLOTS.length, "予定地の id が重なった");
  ok(G.QUEST.errands.s === 10 && G.QUEST.errands.m === 6 && G.QUEST.errands.l === 4 && G.QUEST.scale.exp === 0.8, "おつかいの基準が 小10・中6・大4、指数 0.8 でない");
  /* 案内の時短は、はじめのジュエルの残りだけで払える用事（投げ銭のジュエルを使いこまない。4-6） */
  const t0 = 1_000_000;
  const big = { jewels: { n: 51, nextExpiry: null, debt: 0, starter: 1 }, errand: { tier: "l", startedAt: t0, endsAt: t0 + 480 * 60_000 }, stoves: {} };
  ok(G.tutorialSkip(big, t0) === null, "投げ銭のジュエルが先に付いている人に、はじめのジュエルで払えない用事を返した");
  const small = { jewels: { n: 51, nextExpiry: null, debt: 0, starter: 1 }, errand: { tier: "s", startedAt: t0, endsAt: t0 + 15 * 60_000 }, stoves: {} };
  ok(JSON.stringify(G.tutorialSkip(small, t0)) === JSON.stringify({ job: "errand", jewels: 1 }), "はじめのジュエルで払える用事を返さない");
}

/* 6. 試算 */
const byName = {};
for (const name of [...new Set(["solo-casual", "small", "medium", "drought", "empty-start", ...SIM.DIFFICULTY_SCENARIOS])]) {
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
/* 全部のレシピまでの帯は、種を6つ変えても入る（二巡目の検証 低-1。4-7） */
for (const seed of [7, 42, 1, 2, 3]) {
  const c = SIM.summarize(SIM.simulate("medium", seed)).rows.find((r) => r.type === "casual");
  ok(c.allRecipesDay !== null && c.allRecipesDay >= 18 && c.allRecipesDay <= 35, `種 ${seed}: 毎日2回の人が全レシピまで ${c.allRecipesDay} 日（帯 18〜35）`);
}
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
  console.error("難しさの物差しを測れない（weekly・real-long・hardest のどれかが無い）");
  process.exit(2);
}
const realRows = SIM.judgeDifficulty(measured);
const realBad = new Set(realRows.filter((r) => !r.ok).map((r) => r.id));
const B = SIM.DIFFICULTY_BANDS;
const BREAKS = {
  /* 案内のおつかいの時短を、はじめのジュエルで払いきれない人がいる */
  tutorial: (m) => (m.tutorial.paid = 0.9),
  /* 案内のあとにジュエルが1つ残る */
  "tutorial-left": (m) => (m.tutorial.left = 1),
  /* 1国だけの章で、こまめの人の溜まりが帯を超える */
  "weekly-daily": (m) => (m.weekly.one.daily.maxBacklog = B.dailyBacklog + 1),
  /* 2国の章で、毎日2回の人の遅れが帯を超える（こまめより長いかは見ない） */
  "weekly-casual": (m) => (m.weekly.two.casual.lag = B.casualLag + 1),
  /* 1国だけの章で、足した建物が速すぎる（置いた日の数で建つのに近い）。下のはしの対照 */
  "weekly-plot": (m) => (m.weekly.one.plotLag = B.plotLag[0] - 1),
  /* いまの島で、最後のかまどがすぐ開く（下のはし） */
  "stove-real": (m) => (m.stoves.realLast = B.realLastStove[0] - 1),
  /* 常連の島で、最後のかまどが2週のうちに開く */
  "stove-regular": (m) => (m.stoves.regularLast = B.regularLastStoveAfter),
  /* 30分おきの人が、だれも届かない（いちばん難しいものに、だれも届かない） */
  star5: (m) => (m.hardest.hardStar5Share = 0),
  /* 注文がほとんど手持ちで納まる（料理ごとの持てる数の上限が効いていない。6-1） */
  "steady-stock": (m) => (m.dishes.one.steady.stockShare = B.stockOrderMax + 0.01),
  /* 料理と冒険をやめても、注文でコインが入り続ける（6-1） */
  "idle-coins": (m) => (m.idle.share = B.idleCoinMax + 0.01),
  /* 買って作って売ると、儲けが幅の上を超える料理がある */
  "market-margin": (m) => (m.market.margins[0].margin = G.MARKET_MARGIN[1] + 0.01),
  /* お礼のコインで、持ち帰るのと同じ数の素材が買える長さがある */
  "market-errand": (m) => (m.market.errands[0].buys = m.market.errands[0].cards),
  /* 1日2回の人だけの島で、足した建物が2週より遅い */
  "small-plot": (m) => (m.small["3c"].lag = B.smallPlotLag + 1),
  /* 40人の島で、置いた日に建つ建物がある */
  "big-plot": (m) => (m.big.sameDay = 1),
  /* 1国の章で、市場で料理が売れない */
  "dish-market": (m) => (m.dishes.one.dishShare = 0),
  /* パンを待つ人に、はじめのジュエルが残る */
  "starter-gone": (m) => (m.starter.waitBread.notGone = 1),
  /* 島に入るコインが、前の帯より多い */
  "coin-inflow": (m) => (m.dishes.one.inflow.total = B.inflow[1] + 1),
  /* はじめに表に在る建物が、置かれてから2週より遅い */
  "first-plots": (m) => (m.firstPlots.lag = B.firstPlotLag + 1),
  /* 定常の島に入るコインが帯より多い（5-6） */
  "coin-steady": (m) => (m.dishes.one.steady.inflow = B.inflow[1] + 1),
  /* 定常で素材が市場で動かない（5-6） */
  "steady-market": (m) => (m.dishes.two.steady.materials = 0),
  /* 建設中が上限より多い（5-4） */
  "plot-building": (m) => (m.dishes.one.maxBuilding = G.QUEST.maxBuilding + 1),
  /* ペットがホイホイ買える（コインが余っている。決定の記録 0061） */
  pets: (m) => (m.pets.firstWeeks = B.petFirstWeeks[0] - 0.5),
};
/* 帯のはしの対照をもう何本か（同じ行の別のはし）。狙った行だけが落ちること */
const EDGE_BREAKS = {
  "weekly-plot": [
    (m) => (m.weekly.two.plotLagMax = B.plotLagMax + 1),
    (m) => (m.weekly.two.plotsSameDay = 1),
    (m) => (m.weekly.one.plotLag = B.plotLag[1] + 1),
  ],
  star5: [(m) => (m.hardest.dailyStar5Share = 1 / 8)],
  tutorial: [(m) => (m.tutorial.firstDishSec = B.tutorialSec + 1)],
  "stove-real": [(m) => (m.stoves.realLast = null), (m) => (m.stoves.realLast = B.realLastStove[1] + 1)],
  "market-margin": [(m) => (m.market.margins[m.market.margins.length - 1].margin = G.MARKET_MARGIN[0] - 0.01)],
  "small-plot": [(m) => (m.small["3"].lagMax = B.smallPlotLagMax + 1), (m) => (m.small["3"].sameDay = 1), (m) => (m.small["1c"].lag = B.smallPlotLag + 1), (m) => (m.small["2c"].lag = B.smallPlotLag + 1)],
  "coin-inflow": [(m) => (m.dishes.two.inflow.total = B.inflow[0] - 1)],
  "first-plots": [(m) => (m.firstPlots.lagMax = B.firstPlotLagMax + 1)],
  "coin-steady": [(m) => (m.dishes.two.steady.inflow = B.inflow[0] - 1)],
  "steady-market": [(m) => (m.dishes.one.steady.capShare = B.orderCapMax + 0.01)],
  "plot-building": [(m) => (m.small["3c"].p90 = B.smallPlotP90 + 1), (m) => (m.small["1c"].building = G.QUEST.maxBuilding + 1)],
  "dish-market": [(m) => (m.dishes.two.perPerson = B.perPerson - 0.1), (m) => ((m.dishes.two.deliveredShare = 0), (m.dishes.two.dishShare = B.dishUse - 0.01))],
  "starter-gone": [(m) => (m.starter.pickMedium.goneDay = B.starterGoneDays + 1), (m) => (m.starter.beginner.expired = 1)],
  /* 最初の1匹が遠すぎる・測れていない・2匹目がすぐ買える */
  pets: [(m) => (m.pets.firstWeeks = B.petFirstWeeks[1] + 0.5), (m) => (m.pets.firstWeeks = null), (m) => (m.pets.secondMinWeeks = B.petSecondAfterWeeks - 1)],
};
const bandIds = realRows.map((r) => r.id);
const missedControl = [];
const tryBreak = (id, f) => {
  const m2 = structuredClone(measured);
  f(m2);
  const got = new Set(SIM.judgeDifficulty(m2).filter((r) => !r.ok).map((r) => r.id));
  const want = new Set([...realBad, id]);
  if (got.size !== want.size || [...want].some((x) => !got.has(x))) missedControl.push(`${id}: 外したのに [${[...got].join(",")}]`);
};
for (const id of bandIds) {
  if (!BREAKS[id]) {
    missedControl.push(`${id}: 対照が無い`);
    continue;
  }
  tryBreak(id, BREAKS[id]);
  for (const f of EDGE_BREAKS[id] ?? []) tryBreak(id, f);
}
for (const id of [...Object.keys(BREAKS), ...Object.keys(EDGE_BREAKS)]) if (!bandIds.includes(id)) missedControl.push(`${id}: 判定に行が無い`);
if (missedControl.length) {
  console.error(`難しさの物差しの対照が外れた（${missedControl.length}）`);
  for (const x of missedControl) console.error(`- ${x}`);
  process.exit(2);
}
/*
 * 観測の行（KNOWN_OPEN）: 値は表に出し続けるが、赤でも終了コードを1にしない。帯の値は変えない。
 * 料理ごとの持てる数の上限（運営の決定 6-1）が出す版に入らないため、入るまで観測に下げる（決定 6-14。#1655）。
 * 入ったら、ここから外して判定に戻す。ほかの行は緩めない。ペット屋の行は決定 6-20 で決まりに戻した。
 */
const KNOWN_OPEN = {
  "steady-market": "6-1 が入り、素材の売買は帯に入った。残るのは2国の『上限に届いた日』（1日1枚の注文がほぼ毎日納まる）。注文の枚数の決めかたを直すまで観測（#1655）",
  star5: "30分おきの人が120日で全部の星5に届くかは、持てる数の上限（6-1）で溜まりが変わるため、入るまで観測（#1655）",
  /* ペット屋の行は、運営の決定 6-20（決定の記録 0065）で帯を 4〜12週に改め、観測から決まりに戻した */
};
for (const r of realRows) {
  if (KNOWN_OPEN[r.id]) {
    console.log(`${r.ok ? "✓" : "△"} 観測（KNOWN_OPEN・#1655）G-67 ${r.what}: ${r.got}（帯 ${r.band}）— ${KNOWN_OPEN[r.id]}`);
    continue;
  }
  ok(r.ok, `G-67 ${r.what}: ${r.got}（帯 ${r.band}）`);
}
/* 毎週の増えが、測った数だけ足されたか（足していなければ「追いついた」は何も言っていない）。
   足した予定地は、置いた日に建たない（置かれてからの数で数えている。前の試算は 15 のうち 14 が置いた日に建っていた） */
let wantDishes = 0;
let wantPlots = 0;
for (const name of SIM.DIFFICULTY_SCENARIOS.filter((n) => SIM.SCENARIOS[n].weekly)) {
  const weeks = SIM.SCENARIOS[name].weekly.weeks;
  let d = 0;
  let pl = 0;
  for (let wk = 1; wk <= weeks; wk++) {
    d += SIM.perWeek(SIM.WEEKLY.dishesTenths, wk);
    pl += SIM.perWeek(SIM.WEEKLY.plotsTenths, wk);
  }
  if (name === "weekly") [wantDishes, wantPlots] = [d, pl];
  ok(byName[name].added.dishes === d && d > 0, `${name}: 毎週の増えの料理が ${byName[name].added.dishes}（${d} のはず）`);
  ok(byName[name].added.plots === pl && pl > 0, `${name}: 毎週の増えの建物が ${byName[name].added.plots}（${pl} のはず）`);
}
/* 建物は街歩きの配信1回につき1軒（0054）。料理は調理の回の数（実測） */
ok(
  SIM.WEEKLY.plotsTenths === SIM.REAL.buildingsTenths && SIM.REAL.buildingsTenths <= SIM.REAL.walksTenths && SIM.WEEKLY.dishesTenths === 13,
  "毎週の増えの数が、測った数（料理 1.3・建物は建物の立った街歩きの回数）と違う",
);
/* 足したものは回し終わったら残らない（ほかの筋書き・画面の表に混ざらない） */
ok(G.GAME_RECIPES.length === seenSlugs.size, "毎週の増えの料理が、回し終わったあとも表に残っている");
ok(!G.PLOTS.some((p) => /^w\d+-plot/.test(p.id)), "毎週の増えの建物が、回し終わったあとも表に残っている");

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

/* 畑（決定の記録 0060）: 野菜を分けても1枚あたりの値打ちは前の「野菜」と同じ・作物は料理に使う素材だけ・
   待ち時間は1本の式・区画の上限は作物の種類の数・肥料は得も損もしない値段・試算にインフレの印が無い */
{
  const vegValue = Math.round((G.CARD_VALUE * G.DECK_SIZE) / (9 * 5));
  for (const id of ["onion", "carrot", "potato", "paprika", "garlic"]) ok(G.materialValue(id) === vegValue, `分けた野菜の値打ちが前と違う: ${id}`);
  ok(!G.MATERIALS.some((m) => m.id === "veg"), "ひとまとめの「野菜」が残っている");
  const used = new Set(G.GAME_RECIPES.flatMap((r) => Object.keys(r.uses)));
  for (const c of G.CROPS) ok(used.has(c.id), `料理に使わない作物: ${c.id}`);
  ok(!G.CROPS.some((c) => c.id === "milk" || c.id === "chicken"), "酪農の作物がある（まだやらない）");
  ok(G.FIELDS.length === G.CROPS.length, `区画の数（${G.FIELDS.length}）が作物の種類（${G.CROPS.length}）と違う`);
  for (const c of G.CROPS) {
    const perHour = ((G.FARM.yield - 1) * G.materialValue(c.id)) / (G.cropMinutes(c.id) / 60);
    ok(perHour <= G.FARM.coinsPerPlotHour && perHour > G.FARM.coinsPerPlotHour * 0.9, `待ち時間の値打ちがそろわない: ${c.id}（${perHour.toFixed(2)}）`);
  }
  const avg = G.CROPS.reduce((a, c) => a + G.materialValue(c.id), 0) / G.CROPS.length;
  const ev = G.FARM.fertilizer.chance * (G.FARM.bumper - G.FARM.yield) * avg;
  ok(G.fertilizerPrice() >= ev && G.fertilizerPrice() < ev + 5, `肥料の値段（${G.fertilizerPrice()}）が豊作の見込み（${ev.toFixed(1)}）と合わない`);
  let bumpers = 0;
  for (let i = 0; i < 1000; i++) bumpers += G.harvestYield(20261209, i, true) === G.FARM.bumper ? 1 : 0;
  ok(Math.abs(bumpers / 1000 - G.FARM.fertilizer.chance) < 0.05, `豊作の割合が決まりと違う（${bumpers / 1000}）`);
  ok([0, 1, 2, 3].every((i) => G.harvestYield(7, i, false) === G.FARM.yield), "肥料なしで豊作になった");
  const farm = spawnSync(process.execPath, ["--no-warnings", join(REPO, "tools", "game", "econ_sim.mjs"), "farm"], { encoding: "utf8" });
  ok(farm.status === 0, `畑の試算にインフレの印が出た: ${farm.stdout.split("\n").filter((l) => l.startsWith("インフレの印:")).join(" / ")}`);
  /* 畑だけの人 ÷ 冒険だけの人 ≥ 0.5（運営の決定 6-20）。種を変えて3つの島で。**対照**: 作物の注文を外すと、この帯が赤になる
     （作物の注文が畑の稼ぎを立てていることを確かめる。帯が何も言っていない、を防ぐ） */
  const F = await import(join(REPO, "tools", "game", "farm_sim.mjs"));
  const farmBad = (r) => F.judgeFarm(r).hard.filter((x) => x.includes("園芸だけの人が遅すぎる"));
  for (const seed of [20261209, 7, 42]) {
    const r = F.farmRun("island", seed);
    const ratio = r.byType.farmer.coinsPerDay / r.byType.adventurer.coinsPerDay;
    ok(farmBad(r).length === 0 && ratio >= F.FARM_BANDS.farmMin, `畑だけの人が冒険だけの人の ${F.FARM_BANDS.farmMin} 倍に届かない（種 ${seed}: ${r.byType.farmer.coinsPerDay} / ${r.byType.adventurer.coinsPerDay}）`);
  }
  const cards = G.ORDERS.crops.cards;
  G.ORDERS.crops.cards = 0;
  try {
    const off = F.farmRun("island", 20261209);
    ok(farmBad(off).length === 1, `対照: 作物の注文を外しても、畑の帯が赤にならない（${off.byType.farmer.coinsPerDay} / ${off.byType.adventurer.coinsPerDay}）`);
    ok(G.dailyOrders(7, "2026-12-09", G.recipeOrder().slice(0, 5)).every((o) => !o.crop), "対照: 作物の注文を外しても、作物の札が出た");
  } finally {
    G.ORDERS.crops.cards = cards;
  }
}

if (bad.length) {
  console.log(`食い違い ${bad.length} 件`);
  for (const b of bad) console.log(`- ${b}`);
  process.exit(1);
}
console.log(
  `通った: 料理 ${G.GAME_RECIPES.length}・素材 ${G.MATERIALS.length}・かまど ${G.STOVES.length}・建物 ${G.PLOTS.length}・試算 ${Object.keys(byName).length} 筋・` +
    `難しさの帯 ${realRows.length} 行（対照 ${Object.keys(BREAKS).length}）・毎週の増え 料理 ${wantDishes}・建物 ${wantPlots}`,
);
process.exit(0);
