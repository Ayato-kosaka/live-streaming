/**
 * **島のくらし（ゲーム）第2版の決まりごとが、仕様と配信の事実から外れていないか。経済が湧かないか。**
 *
 *     node --no-warnings site/selftest/game_rules_selftest.mjs
 *     # 0=通った / 1=食い違った / 2=数えるものが無い・対照が効いていない
 *
 * ## なぜ要るか（#1466・決定の記録 0068）
 *
 * 数の正本は `site/content/game.ts` の1つで、画面・口・試算が同じものを読む。
 * 1行の打ち間違い（材料の slug・山札の枚数・値段の段・クエストの数）は型を通ったまま遊びを壊す。
 * しかも「コインが湧く」「施設が開かない」「30分おきの人だけが先へ行く」は、何十日も回さないと見えない。
 *
 * ## 何を見るか
 *
 * 1. 料理はすべて `content/recipes.ts` に在り、遊ぶ島の旅（`chapters.ts` の balkans）の期間に作ったもの（G-14）
 * 2. 名所: 見た配信の議事録・記事の道・思い出の1行・絵が在る（G-35）。中身は2〜3つ・難度 ★1〜★3（G-117〜G-119）
 * 3. 山札1周に、どの素材も決まった枚数ずつ出る（G-21）。最初の2枚は違う素材（G-116 の案内の Lv2）
 * 4. おつかいは長いほど1時間あたりが少ない。持ち帰りとお礼は幅の中（G-20 の残り・G-111）
 * 5. 趣味と習熟度（G-108〜G-115）: 表が上り続ける・時短は2割まで・バルカンの13品は Lv6 までに並ぶ・経験値の式
 * 6. 値段・売店・ジュエル（G-123・G-124・G-42・G-50・G-52）: 売店の中の輪で損をする・買い取りは市場の手取りより低い
 * 7. 共同クエストと島クエスト（G-117・G-120・G-35）: 置かれた・始まったときの数から数える・人数の係数・
 *    種類ごとに次の1つだけ・一度開いたら閉じない・名所は1日1軒で建設中は3軒まで
 * 8. 仕様の表（`docs/island-game.md` の G-109・G-118・G-121）が `game.ts` の数とぴったり同じ
 * 9. 試算（`tools/game/econ_sim.mjs`）を全部の筋書きで種 `SEEDS` 個回し、決まり（G-63）を1つも破らず、
 *    帯（G-116・G-122・G-64・G-124）が全部入る。**帯を1つずつ外した数を判定に通し、その行だけが落ちることを先に見る**（対照）。
 *    試算の CLI（人が数を変えたときに回す入口）も子として起こし、終了コードを見る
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
const SPEC = readFileSync(join(REPO, "docs", "island-game.md"), "utf8");

const bad = [];
const ok = (cond, msg) => {
  if (!cond) bad.push(msg);
};
const D = 86_400_000;

if (!G.GAME_RECIPES.length || !G.MATERIALS.length || !G.PLOTS.length) {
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
/* 第1版の決まり（廃止。0068）が game.ts に戻っていない（届ける・注文・熟練の星・関所・市場の儲けの幅） */
for (const k of ["questNeeds", "earlyDishes", "ORDERS", "dailyOrders", "MASTERY_STEPS", "MASTERY_SPEEDUP", "masteryStars", "marketMargin", "MARKET_MARGIN", "recipeGate", "recipeUnlocked", "shelfAdds", "questBase", "deliverRoom", "isBuilt", "orderPrice"]) {
  ok(!(k in G), `廃止した決まり（${k}）が game.ts に残っている（0068）`);
}

/* 2. 名所: 見た配信の議事録・記事の道・思い出・絵。中身の形（G-117〜G-119） */
const streamFiles = new Set();
const sdir = join(REPO, "streams");
if (existsSync(sdir)) {
  for (const y of readdirSync(sdir)) {
    if (!/^\d{4}$/.test(y)) continue;
    for (const mo of readdirSync(join(sdir, y))) {
      if (!/^\d{2}$/.test(mo)) continue;
      for (const f of readdirSync(join(sdir, y, mo))) streamFiles.add(f);
    }
  }
}
const ids = new Set();
for (const u of [...G.STOVES, ...G.FIELDS, ...G.HENS, ...G.PLOTS]) {
  ok(!ids.has(u.id), `施設・名所の id が2回: ${u.id}`);
  ids.add(u.id);
}
const ART = JSON.parse(readFileSync(join(REPO, "site", "public", "game", "art.json"), "utf8"));
const PLAY_LONG = JSON.parse(readFileSync(join(REPO, "site", "content", "playArt.json"), "utf8")).long ?? {};
const undrawn = [];
const needOk = (n, where) => {
  ok(Number.isInteger(n.count) && n.count > 0, `中身の数が正の整数でない: ${where} ${G.needKey(n)} ${n.count}`);
  if (n.kind === "dish") ok(n.slug === undefined || G.findRecipe(n.slug), `中身に無い料理: ${where} ${n.slug}`);
  else if (n.kind === "errand") ok(n.tier === undefined || G.findErrand(n.tier), `中身に無いおつかいの長さ: ${where} ${n.tier}`);
  else if (n.kind === "crop") ok(n.crop === undefined || G.findCrop(n.crop), `中身に無い作物: ${where} ${n.crop}`);
  else bad.push(`中身の種類が変: ${where} ${n.kind}`);
};
for (const p of G.PLOTS) {
  const hit = [...streamFiles].some((f) => f.startsWith(p.seen.date) && f.includes(p.seen.videoId));
  ok(hit, `名所の見た配信の議事録が無い: ${p.id} ${p.seen.date} ${p.seen.videoId}`);
  ok(p.seen.date >= from && p.seen.date <= to, `旅の期間の外の名所: ${p.id}`);
  ok(typeof p.memory === "string" && p.memory.trim().length > 0, `建ったあとの思い出の1行が無い: ${p.id}`);
  ok(typeof p.article === "string" && p.article.startsWith(`/travel/${p.country}`), `名所の記事の道が、その国の旅の面でない: ${p.id} ${p.article}`);
  ok(typeof p.article === "string" && !/[?#]/.test(p.article) && existsSync(join(REPO, "site", "app", ...p.article.split("/").filter(Boolean), "page.tsx")), `名所の記事の道に面が無い: ${p.id} ${p.article}`);
  /* 中身は2〜3つ（G-117）。同じ鍵を2回入れない。★1 は早く並ぶ料理（Lv4 まで）と早い作物（Lv3 まで。G-119） */
  ok(Array.isArray(p.needs) && p.needs.length >= 2 && p.needs.length <= 3, `名所の中身が2〜3つでない: ${p.id}（${p.needs?.length}）`);
  ok([1, 2, 3].includes(p.stars), `名所の難度が ★1〜★3 でない: ${p.id}`);
  ok(new Set(p.needs.map(G.needKey)).size === p.needs.length, `名所の中身に同じものが2回: ${p.id}`);
  ok(p.needs.every((n) => (n.kind === "dish" ? !!n.slug : n.kind === "errand" ? !!n.tier : !!n.crop)), `名所の中身に「どれでも」がある（名所は名前の出た中身だけ。G-118）: ${p.id}`);
  if (p.stars === 1) {
    ok(p.needs.every((n) => n.kind !== "dish" || G.recipeLevel(n.slug) <= 4), `★1 の料理が Lv4 までに並ぶ料理でない: ${p.id}`);
    ok(p.needs.every((n) => n.kind !== "crop" || G.cropLevel(n.crop) <= 3), `★1 の作物が Lv3 までの作物でない: ${p.id}`);
  }
  ok(p.needs.every((n) => n.kind !== "crop" || G.cropLevel(n.crop) <= G.findHobby("farm").max), `名所の作物が園芸の上限までに植えられない: ${p.id}`);
  for (const n of p.needs) needOk(n, p.id);
  /* 絵（建った・まだ）と、遊び方の面（/play）の写し。絵は描けたものから入る（0054 決定16）。絵の行が在れば、ファイルと写しまで揃う */
  if (!ART[`${p.id}:built`] && !ART[`${p.id}:plan`]) {
    undrawn.push(p.id);
    continue;
  }
  for (const st of ["built", "plan"]) {
    const row = ART[`${p.id}:${st}`];
    ok(row && existsSync(join(REPO, "site", "public", ...row.src.split("/").filter(Boolean))), `名所の絵が無い: ${p.id}:${st}`);
  }
  ok(PLAY_LONG[`${p.id}:built`] > 0, `遊び方の面の写しの表に無い: ${p.id}:built`);
  /* 写しを焼く道具の名前を、下の知らせの字に書かない。このファイルは子を起こす（spawnSync）ので、棚卸し
     （python/watch_census_selftest.py）が字の中の道具名を「ここから走っている」と数え、手で回す断り
     （python/watch_excuses.py）を「古い」と言って CI を赤くした（2026-12-09）。焼きかたは表の _why が持つ */
  ok(existsSync(join(REPO, "site", "public", "play", `${p.id}-built.webp`)), `遊び方の面の写しが焼けていない: ${p.id}（焼きかたは site/content/playArt.json の _why）`);
}
if (undrawn.length) console.log(`（参考）絵がまだ無い名所 ${undrawn.length}件: ${undrawn.join(" ")}`);
{
  const drawn = G.PLOTS.filter((p) => `${p.id}:built` in ART).map((p) => p.id).sort();
  ok(JSON.stringify(drawn) === JSON.stringify([...G.PLOTS_DRAWN].sort()), `PLOTS_DRAWN が art.json の建った絵の行と合わない（絵あり: ${drawn.join(",")}）`);
  const po = G.plotOrder();
  ok(po.every((p, i) => i === 0 || po[i - 1].seen.date <= p.seen.date), "名所を置く順が、見た日の順でない");
  ok(po.length === G.PLOTS_DRAWN.length && po.every((p) => G.PLOTS_DRAWN.includes(p.id)), "絵の無い名所が置く順に入った");
}
/* 施設（島クエスト。G-120・G-121）: 種類ごとに、はじめの1つだけが中身なし。最大 かまど5・畑6・鶏3 */
for (const kind of G.FACILITY_KINDS) {
  const fs = G.facilitiesOf(kind);
  ok(fs[0].needs === null && fs.slice(1).every((f) => Array.isArray(f.needs) && f.needs.length >= 1 && f.needs.length <= 3), `施設の表の形が変（はじめの1つだけ中身なし・ほかは1〜3つ）: ${kind}`);
  for (const f of fs.slice(1)) {
    for (const n of f.needs) needOk(n, f.id);
    ok(new Set(f.needs.map(G.needKey)).size === f.needs.length, `島クエストの中身に同じものが2回: ${f.id}`);
  }
}
ok(G.STOVES.length === 5 && G.FIELDS.length === 6 && G.HENS.length === 3, `施設の最大が かまど5・畑6・鶏3 でない（${G.STOVES.length}・${G.FIELDS.length}・${G.HENS.length}）`);

/* 3. 山札1周に、どの素材も決まった枚数ずつ。最初の2枚は違う素材 */
ok(G.DECK_SIZE === G.MATERIALS.reduce((a, x) => a + x.cards, 0), "山札の枚数が合わない");
for (const seed of [1, 42, 0xdeadbeef, 20261208, ...SIM.seedList(20)]) {
  for (const cycle of [0, 1, 7]) {
    const count = {};
    for (let i = 0; i < G.DECK_SIZE; i++) {
      const c = G.cardAt(seed, cycle * G.DECK_SIZE + i);
      count[c] = (count[c] ?? 0) + 1;
    }
    for (const x of G.MATERIALS) ok(count[x.id] === x.cards, `山札1周の枚数がずれた: 種 ${seed} 周 ${cycle} ${x.id}`);
  }
  /* 案内のいちばん短いおつかい（2枚）で、図鑑に2つ載る（+50 を2回。案内のうちに Lv2。G-116） */
  ok(G.cardAt(seed, 0) !== G.cardAt(seed, 1), `種 ${seed}: 山札の最初の2枚が同じ素材`);
}
ok(G.cardAt(7, 5) === G.cardAt(7, 5), "同じ種・同じ枚目で違う札が出た");

/* 4. おつかい */
const tiers = G.ERRAND_TIERS;
for (let i = 1; i < tiers.length; i++) {
  ok(tiers[i].minutes > tiers[i - 1].minutes, "おつかいが短い順に並んでいない");
  ok(tiers[i].cards > tiers[i - 1].cards, "長いおつかいのほうが1回の持ち帰りが少ない");
  ok(tiers[i].cards / tiers[i].minutes < tiers[i - 1].cards / tiers[i - 1].minutes, `長いおつかいのほうが1時間あたり多い: ${tiers[i].id}`);
  ok(G.errandXp(tiers[i].id) > G.errandXp(tiers[i - 1].id), `長いおつかいのほうが経験値が少ない: ${tiers[i].id}`);
}
for (const t of tiers) {
  for (const lv of [1, G.findHobby("errand").max]) {
    const b = G.errandBonus(t.id, lv);
    const h = G.errandHaul(99, 0, 0, t.id, b);
    ok(h.cards.length === t.cards + b && h.coins >= t.coins[0] && h.coins <= t.coins[1], `おつかいの持ち帰りが幅の外: ${t.id} Lv${lv}`);
  }
}

/* 5. 趣味と習熟度（G-108〜G-115） */
{
  const L = G.LEVEL_XP;
  ok(L[0] === 0 && L.every((x, i) => i === 0 || x > L[i - 1]), "必要経験値の表が 0 から上り続けていない");
  ok(L.every((x, i) => i < 2 || x - L[i - 1] >= L[i - 1] - L[i - 2]), "必要経験値の幅が後半ほど広くない（G-109）");
  ok(JSON.stringify(G.HOBBIES.map((h) => `${h.id}:${h.max}`)) === JSON.stringify(["errand:8", "farm:8", "cook:10", "pet:6"]), "趣味と上限が 野鳥冒険8・園芸8・クッキング10・ペット6 でない（G-108・G-109）");
  ok(L.length >= Math.max(...G.HOBBIES.map((h) => h.max)), "必要経験値の表が、いちばん高い上限まで無い");
  for (const h of G.HOBBIES) {
    for (let lv = 2; lv <= h.max; lv++) {
      ok(G.hobbyLevel(h.id, L[lv - 1]) === lv && G.hobbyLevel(h.id, L[lv - 1] - 1) === lv - 1, `${h.id}: 累計 ${L[lv - 1]} で Lv${lv} にならない`);
    }
    ok(G.hobbyLevel(h.id, 1e9) === h.max && G.levelOf(h.id, 1e9).max && G.levelOf(h.id, 1e9).need === null, `${h.id}: 上限で止まらない`);
    const mid = G.levelOf(h.id, L[1] + 3);
    ok(mid.level === 2 && mid.into === 3 && mid.need === L[2] - L[1] && !mid.max, `${h.id}: levelOf の into・need が変`);
    let prev = 0;
    for (let lv = 1; lv <= h.max; lv++) {
      const s = G.speedupAt(h.id, lv);
      ok(s >= prev && s <= G.LEVEL_SPEEDUP_MAX, `${h.id} Lv${lv}: 時短が下がった・2割を超えた（G-115）`);
      prev = s;
    }
  }
  ok(G.LEVEL_SPEEDUP_MAX === 0.2 && G.speedupAt("pet", 6) === 0, "時短の上限が2割でない・ペットに時短がある");
  /* 野鳥冒険: Lv1 で小冒険、長さは短い順に開く。上乗せは中冒険・大冒険だけ */
  ok(G.errandLevel("s") === 1 && G.errandLevel("s") < G.errandLevel("m") && G.errandLevel("m") < G.errandLevel("l") && G.errandLevel("l") <= G.findHobby("errand").max, "冒険の長さが Lv1 の小冒険から短い順に開かない（G-111）");
  ok(G.errandBonus("s", 99) === 0 && G.errandBonus("l", G.findHobby("errand").max) > 0, "持ち帰りの上乗せが小冒険に付く・大冒険に付かない");
  /* クッキング: 値段の上限が上り続け、いまのバルカンの13品が Lv6 までに並ぶ（G-113） */
  ok(G.COOK_LEVELS.every((x, i) => i === 0 || x.cap > G.COOK_LEVELS[i - 1].cap), "レシピの値段の上限が上り続けていない");
  ok(G.COOK_LEVELS.length === G.findHobby("cook").max, "クッキングの表の行の数が上限と違う");
  for (const r of G.GAME_RECIPES) {
    ok(G.recipeLevel(r.slug) <= 6, `Lv6 までに並ばない料理: ${r.slug}（Lv${G.recipeLevel(r.slug)}）`);
    ok(r.starter ? G.recipePrice(r.slug) === 0 && G.recipeLevel(r.slug) === 1 : G.recipePrice(r.slug) > 0, `レシピの値段・レベルが変: ${r.slug}`);
    for (let lv = 1; lv <= 10; lv++) ok(G.cookMinutes(r.slug, lv) >= Math.ceil(r.minutes * (1 - G.LEVEL_SPEEDUP_MAX)), `時短が2割より縮んだ: ${r.slug} Lv${lv}`);
    ok(G.cookXp(r.slug) === Math.ceil(r.minutes / G.XP.cookMinutes), `クッキングの経験値が「基準の調理時間 ÷ ${G.XP.cookMinutes}分」の切り上げでない: ${r.slug}`);
    ok(G.petFeedXp(r.slug) === Math.ceil(Math.min(r.minutes, G.DISH_MARKUP.maxMinutes) / G.XP.cookMinutes) && G.petFeedXp(r.slug) <= G.cookXp(r.slug), `ペットのご飯の経験値が、めやすと同じ上限で頭を打った調理時間の式でない: ${r.slug}`);
  }
  const gainsOf = (h, f) => Array.from({ length: G.findHobby(h).max }, (_, i) => G.levelGains(h, i + 1)[f]).flat();
  ok(new Set(gainsOf("cook", "recipes")).size === G.GAME_RECIPES.length, "クッキングのレベルで並ぶレシピに抜けがある（levelGains）");
  ok(new Set(gainsOf("farm", "crops")).size === G.CROPS.length, "園芸のレベルで植えられる作物に抜けがある（levelGains）");
  ok(new Set(gainsOf("errand", "tiers")).size === G.ERRAND_TIERS.length, "野鳥冒険のレベルで行ける冒険に抜けがある（levelGains）");
  ok(new Set(gainsOf("pet", "pets")).size === G.PETS.length, "ペットのレベルで迎えられる子に抜けがある（levelGains）");
  ok(G.levelGains("cook", 3).speedup === G.speedupAt("cook", 3) && G.levelGains("cook", 4).speedup === null, "levelGains の時短が、前のレベルより増えたときだけでない");
  /* 園芸: 作物の並びの先頭だけ Lv1（はじめから持つ）。種の袋の値段は めやす × 15 を 10 単位で切り上げ（G-112） */
  const co = G.cropOrder();
  ok(co.length === G.CROPS.length && new Set(co).size === co.length, "作物の並びに抜けか重なりがある");
  ok(JSON.stringify(G.starterSeeds()) === JSON.stringify([co[0]]) && G.seedPrice(co[0]) === 0, "はじめから持つ種の袋が、並びの先頭の1つでない");
  for (const c of co.slice(1)) {
    ok(G.cropLevel(c) >= 2 && G.cropLevel(c) <= G.findHobby("farm").max, `作物のレベルが Lv2〜上限の外: ${c}`);
    ok(G.seedPrice(c) === Math.ceil((G.materialValue(c) * G.SEED_PRICE_FACTOR) / 10) * 10, `種の袋の値段が式と違う: ${c}`);
  }
  for (const c of G.CROPS) ok(G.farmXp(c.id) === Math.ceil(G.cropMinutes(c.id) / G.XP.farmMinutes), `園芸の経験値が式と違う: ${c.id}`);
  /* ペット: いまの子が全部 Lv4 までに迎えられる（G-114・G-116） */
  ok(G.PET_LEVELS.every((x, i) => i === 0 || x > G.PET_LEVELS[i - 1]) && G.PETS.every((p) => G.petLevel(p.id) <= 4), "ペットの値段の上限が上り続けない・Lv4 までに迎えられない子がいる");
  /* 図鑑の鍵 → 趣味 */
  ok(G.dexHobby(G.dexKey.dish("x")) === "cook" && G.dexHobby(G.dexKey.crop("flour")) === "farm" && G.dexHobby(G.dexKey.found("flour")) === "errand" && G.dexHobby(G.dexKey.rare("gear")) === "errand" && G.dexHobby(G.dexKey.pet("kuro")) === "pet", "図鑑の鍵の趣味が変");
}

/* 6. 値段・売店・ジュエル */
const keys = [...G.MATERIALS.map((x) => G.materialKey(x.id)), ...G.GAME_RECIPES.map((r) => G.dishKey(r.slug))];
ok(G.MARKET.steps.every((x, i) => i === 0 || x > G.MARKET.steps[i - 1]), "値段の段が上り続けていない");
for (const k of keys) {
  const s = G.priceSteps(k);
  ok(s.length === G.MARKET.steps.length && s.every((x, i) => i === 0 || x > s[i - 1]) && s[0] >= 1, `値段の段が変: ${k}`);
  /* 売店の買い取りは、市場のいちばん安い段で売れたときの手取りより低い（市場に出す意味を残す。G-123） */
  ok(G.stallSellPrice(k) < s[0] - G.marketFee(s[0]) || s[0] - G.marketFee(s[0]) <= 1, `売店の買い取りが市場の手取り以上: ${k}（${G.stallSellPrice(k)} / ${s[0] - G.marketFee(s[0])}）`);
}
ok(G.STALL.sellRate < G.MARKET.steps[0] * (1 - G.MARKET.fee), "売店の買い取りの率が、市場のいちばん安い段の手取りの率以上");
for (const r of G.GAME_RECIPES) {
  ok(G.dishValue(r.slug) > G.inputValue(r.slug), `料理のめやすが材料のめやすの合計以下: ${r.slug}`);
  if (!r.starter) ok(G.recipePrice(r.slug) === Math.round((G.dishValue(r.slug) * G.RECIPE_PRICE_FACTOR) / 10) * 10, `レシピの値段が料理のめやすの決まった倍でない: ${r.slug}`);
  /* 売店の中の輪: 売店で材料を全部買って作り、売店に売ると損をする（G-123・G-124） */
  const loop = G.stallLoop(r.slug);
  ok(loop.sell < loop.cost, `売店の中の輪でコインが増える: ${r.slug}（買う ${loop.cost}・売る ${loop.sell}）`);
}
{
  /* 対照: 買い取りの率を 1.2 倍にすると、輪で増える料理が出る（確かめが何かを言っている） */
  const was = G.STALL.sellRate;
  G.STALL.sellRate = 1.2;
  try {
    ok(G.GAME_RECIPES.some((r) => G.stallLoop(r.slug).sell >= G.stallLoop(r.slug).cost), "対照: 買い取りの率を上げても、売店の中の輪が赤にならない");
  } finally {
    G.STALL.sellRate = was;
  }
}
ok(Number.isInteger(G.STALL.sellCoins) && G.STALL.sellCoins >= Math.max(...keys.map((k) => G.stallSellPrice(k))), "売店で1日に受け取れるコインの上限が、いちばん高い品の1個より少ない（売れない品が出る）");
ok(Number.isInteger(G.STALL.perDay) && Number.isInteger(G.STALL.sellPerDay) && G.STALL.perDay > 0 && G.STALL.sellPerDay > 0, "売店の1日の数が正の整数でない");
ok(G.MARKET.lots.every((n) => Number.isInteger(n) && n > 0 && n <= G.MARKET.maxQty), "出せる口数が上限の外");
ok(G.marketFee(5) === 1 && G.marketFee(100) === 10, "手数料の切り捨てと最低1コイン");
ok(G.jewelsForTip(99) === 0 && G.jewelsForTip(1000) === 10 && G.jewelsForTip(1099) === 10, "ジュエルが ¥100 ごとに1つでない");
ok(G.jewelsForTip(20000) === 200 && G.jewelsForTip(100000) === 1000, "ジュエルに上限が付いている（0051 決定4）");
ok(G.jewelsForTip(Number.NaN) === 0 && G.jewelsForTip(Infinity) === 0, "数でない額で付いた");
ok(!("jewelPerTip" in G.SKIP) && !("jewelPerMonth" in G.SKIP), "ジュエルの上限の数が SKIP に残っている");
ok(G.jewelsToFinish(0) === 0 && G.jewelsToFinish(1) === 1 && G.jewelsToFinish(30 * 60_000) === 1 && G.jewelsToFinish(30 * 60_000 + 1) === 2, "ジュエルの切り上げ");
ok(G.adDay(Date.UTC(2026, 11, 8, 18, 59)) === "2026-12-08" && G.adDay(Date.UTC(2026, 11, 8, 19, 0)) === "2026-12-09", "広告の日付は日本時間の朝4時で変わる");
/* はじめのジュエルは、案内で使う数ちょうど（最初の料理といちばん短いおつかいの時短）。余りは0（G-50・0054） */
{
  const need = G.jewelsToFinish(G.cookMinutes(starter.slug, 1) * 60_000) + G.jewelsToFinish(G.TUTORIAL_ERRAND.minutes * 60_000);
  ok(G.TUTORIAL_JEWELS === need && G.SKIP.starterJewels === need, `はじめのジュエル ${G.SKIP.starterJewels} が、案内で使う数 ${need} と違う`);
  ok(SIM.tutorial().left === 0, `案内のあとにジュエルが ${SIM.tutorial().left} 残る`);
  /* 案内の時短は、はじめのジュエルの残りだけで払える用事（投げ銭のジュエルを使いこまない。4-6） */
  const t0 = 1_000_000;
  const big = { jewels: { n: 51, nextExpiry: null, debt: 0, starter: 1 }, hens: { "hen-1": { tier: "l", startedAt: t0, endsAt: t0 + 480 * 60_000 } }, stoves: {} };
  ok(G.tutorialSkip(big, t0) === null, "はじめのジュエルで払えない用事を返した");
  const small = { jewels: { n: 51, nextExpiry: null, debt: 0, starter: 1 }, hens: { "hen-1": { tier: "s", startedAt: t0, endsAt: t0 + 15 * 60_000 } }, stoves: {} };
  ok(JSON.stringify(G.tutorialSkip(small, t0)) === JSON.stringify({ job: "hen-1", jewels: 1 }), "はじめのジュエルで払える用事（おつかい鶏）を返さない");
}

/* 畑（決定の記録 0060・0068）: 野菜を分けても1枚あたりの値打ちは前の「野菜」と同じ・作物は料理に使う素材だけ・
   待ち時間は1本の式・肥料は得も損もしない値段 */
{
  const vegValue = Math.round((G.CARD_VALUE * G.DECK_SIZE) / (9 * 5));
  for (const id of ["onion", "carrot", "potato", "paprika", "garlic"]) ok(G.materialValue(id) === vegValue, `分けた野菜の値打ちが前と違う: ${id}`);
  ok(!G.MATERIALS.some((m) => m.id === "veg"), "ひとまとめの「野菜」が残っている");
  const used = new Set(G.GAME_RECIPES.flatMap((r) => Object.keys(r.uses)));
  for (const c of G.CROPS) ok(used.has(c.id), `料理に使わない作物: ${c.id}`);
  ok(!G.CROPS.some((c) => c.id === "milk" || c.id === "chicken"), "酪農の作物がある（まだやらない）");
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
}

/* 7. 共同クエストと島クエスト（G-117・G-120・G-35） */
{
  const S = G.QUEST.scale;
  /* 人数の係数: 1人（0人も）は基準 × 人の少ない島の率、人の少ない島の境から上は人数^指数、上の端で頭打ち */
  ok(G.questScale(0) === S.small.rate && G.questScale(1) === S.small.rate, "1人・0人の島の係数が、人の少ない島の率でない");
  ok(G.questScale(S.small.below - 1) === Math.pow(S.small.below - 1, S.exp) * S.small.rate && G.questScale(S.small.below) === Math.pow(S.small.below, S.exp), "人の少ない島の境の係数が変");
  ok(G.questScale(S.maxPeople * 3) === G.questScale(S.maxPeople) && G.questScale(40) > G.questScale(S.small.below), "人数の係数の上の端が変");
  ok(G.questGoal({ kind: "dish", count: 5 }, 1) === Math.max(1, Math.ceil(5 * S.small.rate)) && G.questGoal({ kind: "dish", count: 1 }, 0) >= 1, "要る数が「基準の数 × 係数」の切り上げ（1以上）でない");
  /* 進み: 置かれたときの数から。長い冒険で短い条件は埋まらない。どれでもは合計。数え直しで減っても負にしない */
  const x = { id: "q", needs: [{ kind: "errand", tier: "s", count: 4 }, { kind: "dish", count: 3 }, { kind: "crop", crop: "flour", count: 2 }] };
  const tally = (s, l, cooks, flour) => ({ errands: { s, l }, cooks, harvests: { flour } });
  const base = { q: G.questSnapshot(x.needs, tally(10, 10, { a: 5, b: 5 }, 7)) };
  ok(JSON.stringify(base.q) === JSON.stringify({ "e:s": 10, "d:*": 10, "c:flour": 7 }), `始まったときの数の控えが鍵ごとでない ${JSON.stringify(base.q)}`);
  const at = (t) => G.questProgress(x, { ...t, base, people: { q: S.small.below } });
  ok(at(tally(10, 10, { a: 5, b: 5 }, 7)).every((r) => r.now === 0), "置いた・始まったときに、もう進んでいる");
  ok(at(tally(10, 99, { a: 5, b: 5 }, 7))[0].now === 0, "大冒険で小冒険の条件が埋まった");
  ok(at(tally(12, 10, { a: 6, b: 7, c: 1 }, 9)).map((r) => r.now).join(",") === "2,4,2", "どれでもの料理が合計で数えられない・進みが始まってからの数でない");
  ok(at(tally(0, 0, {}, 0)).every((r) => r.now === 0), "数え直しで減ったときに、進みが負になった");
  ok(G.questProgress(x, { ...tally(99, 99, { a: 99 }, 99), base: {}, people: {} }).every((r) => r.now === 0), "まだ始まっていない（base に無い）ものが進んだ");
  const tot = G.questTotal(x, { ...tally(99, 10, { a: 5, b: 5 }, 7), base, people: { q: S.small.below } });
  ok(tot.have === G.questGoal(x.needs[0], S.small.below) && tot.need === x.needs.reduce((a, n) => a + G.questGoal(n, S.small.below), 0), "1本の帯が、中身ごとに要る数で止めて足したものでない");

  /* 島のまとめ（stepIsland）: 種類ごとに次の1つだけが始まる・始まったまとめでは開かない・開いたら閉じない・人数は始まったときのまま */
  const t0 = 1_000_000;
  const T = (dish, extra = {}) => ({ cooks: { "hottarakashi-bread": dish }, errands: { s: 0, m: 0, l: 0, ...(extra.errands ?? {}) }, harvests: { flour: 0, ...(extra.harvests ?? {}) } });
  const b0 = G.stepIsland({ open: {}, base: {}, people: {}, first: null }, T(0), 5, t0);
  ok(b0.first === null && G.PLOTS.every((p) => b0.base[p.id] === undefined), "まだ誰も受け取っていない島に名所を置いた");
  ok(G.FACILITY_KINDS.every((k) => b0.base[G.facilitiesOf(k)[1].id] !== undefined && b0.base[G.facilitiesOf(k)[2].id] === undefined), "島クエストが、種類ごとに次の1つだけ始まっていない");
  const s2 = G.STOVES[1];
  const g2 = G.questGoal(s2.needs[0], 5);
  const b1 = G.stepIsland(b0, T(1), 5, t0 + 60_000);
  const first = G.plotOrder()[0];
  ok(b1.first === t0 + 60_000 && b1.base[first.id]?.[G.PLACED_KEY] === t0 + 60_000 && b1.people[first.id] === 5, "最初に受け取ったまとめで、見た日の順の1軒目を、そのときの人数で置かない");
  ok(b1.open[first.id] === undefined, "置いたまとめで名所が建った");
  const huge = T(1e6, { errands: { m: 1e6, l: 1e6 }, harvests: { flour: 1e6, onion: 1e6 } });
  const b2 = G.stepIsland(b1, huge, 50, t0 + 120_000);
  ok(b2.open[s2.id] === t0 + 120_000 && b2.base[G.STOVES[2].id] !== undefined && b2.open[G.STOVES[2].id] === undefined, "届いた島クエストが開かない、または次の1つが同じまとめで開いた");
  ok(b2.people[s2.id] === 5 && b2.people[first.id] === 5, "あとで人が増えて、始まったときの人数が変わった");
  ok(G.questGoal(s2.needs[0], 5) === g2 && g2 > 1, "確かめの前提が崩れた（2基目の要る数）");
  const b3 = G.stepIsland(b2, T(0), 1, t0 + 180_000);
  ok(b3.open[s2.id] === t0 + 120_000, "数え直しで減ったら、開いた施設が閉じた（G-33）");
  const b4 = G.stepIsland(b2, { ...huge, cooks: { "hottarakashi-bread": 2e6 }, harvests: { flour: 2e6, onion: 2e6 }, errands: { s: 2e6, m: 2e6, l: 2e6 } }, 50, t0 + 240_000);
  ok(b4.open[G.STOVES[2].id] === t0 + 240_000 && b4.open[G.STOVES[3].id] === undefined, "次の島クエストが、始まってからの数で開かない（または2つ先まで一度に開いた）");

  /* 名所を置く速さ: 待ちのあいだ1日1軒・建設中が上限なら置かない・1軒建てば次（G-35・0054 5-4） */
  const po = G.plotOrder();
  const t = 1_000_000;
  ok(G.nextPlot({ base: {}, open: {}, first: null }, t) === null, "最初の受け取りが無いのに名所を置いた");
  ok(G.nextPlot({ base: {}, open: {}, first: t }, t)?.id === po[0].id, "最初の受け取りのまとめで、1軒目を置かない");
  const one = { [po[0].id]: { [G.PLACED_KEY]: t } };
  ok(G.nextPlot({ base: one, open: {}, first: t }, t + D - 1) === null && G.nextPlot({ base: one, open: {}, first: t }, t + D)?.id === po[1].id, "待ちのあいだ1日1軒になっていない");
  const full = Object.fromEntries(po.slice(0, G.QUEST.maxBuilding).map((p, i) => [p.id, { [G.PLACED_KEY]: t + i * D }]));
  ok(G.nextPlot({ base: full, open: {}, first: t }, t + 30 * D) === null, `建設中が${G.QUEST.maxBuilding}軒あるのに次を置いた`);
  ok(G.nextPlot({ base: full, open: { [po[0].id]: t + 5 * D }, first: t }, t + 30 * D)?.id === po[G.QUEST.maxBuilding].id, "1軒建ったのに次を置かない");
  ok(JSON.stringify(G.buildingPlots({ base: { [po[0].id]: {}, [po[1].id]: {} }, open: { [po[0].id]: 1 } })) === JSON.stringify([po[1].id]), "建設中の数えかたが、置かれていて建っていないものでない");
  const unbased = G.PLOTS.filter((p) => G.isPlaced({ open: {} }, p.id)).map((p) => p.id);
  ok(unbased.length === Math.min(G.QUEST.maxBuilding, po.length) && unbased.every((id) => po.slice(0, G.QUEST.maxBuilding).some((p) => p.id === id)), `置いた時刻を持たない画面で、見た日の順の頭から建設中の上限だけを出していない（${unbased.length}軒）`);
}

/* 8. 仕様の表と game.ts がぴったり同じ（G-109・G-118・G-121）。表は game.ts から組んだ行がそのまま在ること */
const COUNTRY = { albania: "アルバニア", "north-macedonia": "北マケドニア", bulgaria: "ブルガリア", romania: "ルーマニア", serbia: "セルビア" };
const num = (x) => x.toLocaleString("en-US");
const dishName = (slug) => RECIPES.find((r) => r.slug === slug)?.name ?? slug;
const matName = (id) => G.MATERIALS.find((m) => m.id === id)?.name ?? id;
const needWord = (n) =>
  n.kind === "dish"
    ? n.slug
      ? `${dishName(n.slug)} ${num(n.count)}皿`
      : `料理（どれでも）${num(n.count)}皿`
    : n.kind === "errand"
      ? n.tier
        ? `${G.findErrand(n.tier).name} ${num(n.count)}回`
        : `冒険（どの長さでも）${num(n.count)}回`
      : n.crop
        ? `${matName(n.crop)} ${num(n.count)}個`
        : `作物（どれでも）${num(n.count)}個`;
const section = (from, to) => {
  const a = SPEC.indexOf(`**${from}**`);
  const b = SPEC.indexOf(`**${to}**`, a + 1);
  return a < 0 || b < 0 ? "" : SPEC.slice(a, b);
};
const tableRows = (sec, re) => sec.split("\n").filter((l) => re.test(l));
{
  const sec = section("G-109", "G-110");
  const want = G.LEVEL_XP.map((x, i) => `| ${i + 1} | ${i + 1 < G.LEVEL_XP.length ? num(G.LEVEL_XP[i + 1] - x) : "—"} | ${num(x)} |`);
  const got = tableRows(sec, /^\| \d+ \|/);
  ok(JSON.stringify(got) === JSON.stringify(want), `仕様 G-109 の必要経験値の表が game.ts の LEVEL_XP と違う（仕様 ${got.length} 行）`);
  for (const h of G.HOBBIES) ok(sec.includes(`| ${h.name} | ${h.max} |`), `仕様 G-109 の上限の表に「${h.name} ${h.max}」が無い`);
}
{
  const order = G.PLOTS.map((p, i) => ({ p, i }))
    .sort((a, b) => (a.p.seen.date < b.p.seen.date ? -1 : a.p.seen.date > b.p.seen.date ? 1 : a.i - b.i))
    .map((x) => x.p);
  for (const p of order) ok(COUNTRY[p.country], `名所の国の名前が、この確かめの表に無い: ${p.country}（COUNTRY に足す）`);
  const col = (p, kind) => p.needs.filter((n) => n.kind === kind).map(needWord).join("・") || "—";
  const want = order.map((p, i) => `| ${i + 1} | ${p.name} | ${COUNTRY[p.country]} | ★${p.stars} | ${col(p, "dish")} | ${col(p, "errand")} | ${col(p, "crop")} |`);
  const got = tableRows(section("G-118", "G-119"), /^\| \d+ \|/);
  ok(JSON.stringify(got) === JSON.stringify(want), `仕様 G-118 の名所の表が game.ts の PLOTS と違う（${want.find((w, i) => w !== got[i]) ?? `仕様 ${got.length} 行`}）`);
}
{
  const KIND = { stove: "かまど", field: "畑", hen: "おつかい鶏" };
  const which = (f, i) => (f.kind === "stove" ? `${i + 1}基目 ${f.name}` : f.kind === "field" ? `${i + 1}区画目` : `${i + 1}羽目`);
  const want = G.FACILITY_KINDS.flatMap((k) =>
    G.facilitiesOf(k)
      .map((f, i) => (f.needs ? `| ${KIND[k]} | ${which(f, i)} | ${f.needs.map(needWord).join("・")} |` : null))
      .filter(Boolean),
  );
  const got = tableRows(section("G-121", "G-122"), /^\| (かまど|畑|おつかい鶏) \|/);
  ok(JSON.stringify(got) === JSON.stringify(want), `仕様 G-121 の島クエストの表が game.ts の施設と違う（${want.find((w, i) => w !== got[i]) ?? `仕様 ${got.length} 行`}）`);
}

/* 9. 試算: 全部の筋書きを種 SEEDS 個で回し、決まりを破らず、帯が全部入る */
const runs = SIM.runAll(Object.keys(SIM.SCENARIOS), SIM.SEEDS);
for (const [name, rs] of Object.entries(runs)) for (const r of rs) for (const v of r.violations) bad.push(`試算 ${name}（種 ${r.seed}）: ${v}`);
ok(G.GAME_RECIPES.length === seenSlugs.size && !G.PLOTS.some((p) => p.id.startsWith("sim-")) && !G.PLOTS_DRAWN.some((id) => id.startsWith("sim-")), "毎週の増えの名所が、回し終わったあとも表に残っている");
ok(Object.values(runs).every((rs) => rs.length === SIM.SEEDS) && SIM.SEEDS >= 20, `種の数が20より少ない（${SIM.SEEDS}。運営の決定 6-24）`);
const measured = SIM.measure(runs);
const realRows = SIM.judge(measured);
const realBad = new Set(realRows.filter((r) => !r.ok).map((r) => r.id));
/* 対照: 帯を1つずつ、悪い側の外の値（と、測れない）にして判定に通し、その行だけが新しく落ちること */
{
  const missed = [];
  const expect = (id, v, what) => {
    const got = new Set(SIM.judge(v).filter((r) => !r.ok).map((r) => r.id));
    const want = new Set([...realBad, id]);
    if (got.size !== want.size || [...want].some((x) => !got.has(x))) missed.push(`${id}（${what}）: 外したのに [${[...got].join(",")}]`);
  };
  for (const [id, b] of Object.entries(SIM.BANDS)) {
    if (!measured[id]) continue;
    const d = Math.max(0.01, Math.abs(Number.isFinite(b.hi) ? b.hi : b.lo) * 0.01);
    if ((b.bad === "hi" || b.bad === "both") && Number.isFinite(b.hi)) expect(id, { ...measured, [id]: measured[id].map(() => b.hi + d) }, "上の外");
    if (b.bad === "lo" || b.bad === "both") expect(id, { ...measured, [id]: measured[id].map(() => (b.after ? b.lo : b.lo - d)) }, "下の外");
    /* 悪い側の1割だけが外れても落ちる（中央値だけを見ていない） */
    if (b.bad === "hi" && Number.isFinite(b.hi) && measured[id].length >= 10) {
      const xs = [...measured[id]].sort((p, q) => p - q);
      const k = Math.ceil(xs.length * 0.15);
      expect(id, { ...measured, [id]: xs.map((x, i) => (i >= xs.length - k ? b.hi + d : Math.min(x, b.hi))) }, "悪い側の1割");
    }
    const gone = { ...measured };
    delete gone[id];
    expect(id, gone, "測れない");
  }
  /* 式で決まる行の対照: はじめのジュエルを1つ多く配ると、余りの行が落ちる */
  const was = G.SKIP.starterJewels;
  G.SKIP.starterJewels = was + 1;
  try {
    const t = SIM.tutorial();
    expect("tutorialLeft", { ...measured, tutorialLeft: [t.left] }, "はじめのジュエルを1つ多く配った");
  } finally {
    G.SKIP.starterJewels = was;
  }
  if (missed.length) {
    console.error(`試算の帯の対照が外れた（${missed.length}）`);
    for (const x of missed) console.error(`- ${x}`);
    process.exit(2);
  }
}
ok(realRows.length === Object.keys(SIM.BANDS).length, "帯の行の数が BANDS と違う");
for (const r of realRows) ok(r.ok, `帯 ${r.what}: ${r.got}（帯 ${r.band}）`);

/* 試算の CLI（数を変えた人が回す入口）。1筋だけ種2つで起こして、0 で終わり JSON が読めるか。無い筋書きは 2 */
const cli = spawnSync(process.execPath, ["--no-warnings", join(REPO, "tools", "game", "econ_sim.mjs"), "empty", "--seeds", "2", "--json"], { encoding: "utf8" });
ok(cli.status === 0, `試算の CLI が ${cli.status} で終わった: ${(cli.stderr || "").slice(0, 200)}`);
let cliOut = null;
try {
  cliOut = JSON.parse(cli.stdout);
} catch {
  /* 下で落とす */
}
ok(cliOut && Array.isArray(cliOut.violations) && cliOut.violations.length === 0 && Array.isArray(cliOut.rows) && cliOut.rows.some((r) => r.id === "emptyStart"), "試算の CLI の JSON が読めない、決まりを破った、または絞った筋書きの帯が無い");
const cliBad = spawnSync(process.execPath, ["--no-warnings", join(REPO, "tools", "game", "econ_sim.mjs"), "no-such-scenario"], { encoding: "utf8" });
ok(cliBad.status === 2, `無い筋書きを渡した CLI が 2 で終わらない（${cliBad.status}）`);

if (bad.length) {
  console.log(`食い違い ${bad.length} 件`);
  for (const b of bad) console.log(`- ${b}`);
  process.exit(1);
}
console.log(
  `通った: 料理 ${G.GAME_RECIPES.length}・素材 ${G.MATERIALS.length}・施設 ${G.STOVES.length + G.FIELDS.length + G.HENS.length}・名所 ${G.PLOTS.length}・` +
    `試算 ${Object.keys(runs).length} 筋 × 種 ${SIM.SEEDS}・帯 ${realRows.length} 行（対照つき）`,
);
process.exit(0);
