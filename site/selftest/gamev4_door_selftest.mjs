/**
 * **施設の入口（決めるボタンが出る点・目的地の印・物語の着く点）が、建物の絵の扉の前に在るか。**
 *
 *     node site/selftest/gamev4_door_selftest.mjs
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 売店は建物の背中の側の、乗り場の主が立つあたりが入口になっていて、扉の前では入れなかった（利用者の指摘 2026-12-23）。
 * 同じ形で、乗り場・ペットの家・市場の通りの店もずれていた。立つ所を手で書くと、建物・絵・通りの直しのたびにずれるので、
 * **絵の扉の位置から数え直した点**と、島が使う点の差を全施設で測る。
 *
 * - 扉の位置は、絵を目で読んだ横の割合（`DOOR`。左のふち 0・右のふち 1）。絵が替わったら印（`sig`）が合わず、読み直しを求めて落ちる
 * - 世界の座標には、描き手と同じ縮尺（目録の寸法を定義の背に合わせる。区画の幅 `LOT_W4` で縮むぶんも）で直す
 * - 測る点: 遊び場（`geo.spots`・`district.ts` の `EATS4` の `doors`）・場所の表（`PLACES4`。印と物語の `go:`）
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
register(
  "data:text/javascript," +
    encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { return json(await next(spec + ext, ctx), ctx); } catch {} }
    throw e;
  }
}`),
);
process.removeAllListeners("warning");
const load = (p) => import(pathToFileURL(join(SITE, "components/game", p)).href);

/** 絵の鍵 → 扉のまん中の横の割合と、読んだ絵の印（`sha256` の頭8字） */
const DOOR = {
  "discount-store": { x: 0.494, sig: "49a0702e" },
  "pet-shop": { x: 0.637, sig: "3123d608" },
  "recipe-shop": { x: 0.727, sig: "2539d031" },
  "office-studio": { x: 0.274, sig: "20ed2272" },
  tower: { x: 0.447, sig: "d7a2d34b" },
  "bus-terminal": { x: 0.162, sig: "3e1e67a3" },
  "cafe-block": { x: 0.48, sig: "312f0f3e" },
  "tirana-block": { x: 0.218, sig: "71d13f23" },
  "shop-old-1": { x: 0.209, sig: "725481ae" },
  "shop-old-2": { x: 0.224, sig: "0728e8ff" },
  "residents-ohrid-house": { x: 0.387, sig: "b50b707f" },
  "streams-clock-tower": { x: 0.463, sig: "61f2263d" },
  "walked-countries-han": { x: 0.489, sig: "10a50fe7" },
  "cooked-dishes-mehana": { x: 0.45, sig: "9ea08809" },
  "apps-workshop": { x: 0.386, sig: "817b469f" },
  "legends-rotunda": { x: 0.48, sig: "f5e579d9" },
  "about-ayato-house": { x: 0.509, sig: "2705035e" },
  "goods-xmas-chalet": { x: 0.489, sig: "eeccab84" },
  /* 小さな飲食店8軒（閉まった姿。開いた姿の扉も同じ所に在る） */
  "eat-byrek-shut": { x: 0.7, sig: "4eaa5f39" },
  "eat-gjelltore-shut": { x: 0.71, sig: "fc53ec31" },
  "eat-doner-shut": { x: 0.265, sig: "581c2f8c" },
  "eat-chorba-shut": { x: 0.285, sig: "02370e44" },
  "eat-banitsa-shut": { x: 0.71, sig: "f4a6e497" },
  "eat-mekitsa-shut": { x: 0.21, sig: "a538a1bc" },
  "eat-papanasi-shut": { x: 0.72, sig: "07e0336b" },
  "eat-musaka-shut": { x: 0.25, sig: "d430fd00" },
  "requests-board": { x: 0.496, sig: "7438a55f" },
};
/** 扉のまん中から左右にずれてよい幅（単位。主人公の体の半分ほど） */
const DX = 12;
/** 扉の線（足元の線）から手前へ離れてよい幅 */
const DY = [16, 50];

/**
 * 直す前の点（対照: この点では落ちる）。はじめの7つは決定の記録 0116 の前、あとの3つは、そのとき残ったずれ（記録 #428）。
 * 横の線（`DX`）は 0116 の「24 以内」より狭く取る。いまはどの施設も8以内にそろっているので、離れはじめたら先に分かる
 */
const BEFORE = {
  store: [3475, 2105],
  busstop: [3365, 2105],
  petshop: [2440, 2352],
  recipe: [2610, 1494],
  seedShed: [5135, 2364],
  "eat:oldtown": [1963, 1500],
  "eat:ring": [3730, 1685],
  "town:friends": [2895, 1679],
  "town:kitchen": [4110, 2052],
  "town:apps": [4510, 2052],
  /* 小さな飲食店の、建物のまん中（扉は左右どちらかに寄っている） */
  "eat:byrek": [3690, 1922],
  "eat:mekitsa": [1935, 2666],
};

let M;
try {
  const [D, I4, L] = await Promise.all([load("v4/district.ts"), load("v4/island4.ts"), load("layout.ts")] );
  M = { D, I4, L, isle: readFileSync(join(SITE, "components/game/v4/Isle4.tsx"), "utf8") };
} catch (e) {
  console.error("見張れません:", String(e?.stack ?? e).slice(0, 400));
  process.exit(2);
}
const { I4, L } = M;
/** 店の扉の点（`EATS4` の `doors`） */
const DOORS = M.D.EATS4.flatMap((e) => e.doors.map((d) => ({ id: d.id, at: d.at, eats: e })));
const D = { ...M.D, eatSpots4: () => DOORS };
const def = D.ISLAND4;
const geo = L.makeGeo(def);
const art = JSON.parse(readFileSync(join(SITE, "public/game/art.json"), "utf8"));

const fails = [];
for (const [k, d] of Object.entries(DOOR)) {
  const sig = createHash("sha256").update(readFileSync(join(SITE, "public", art[k].src))).digest("hex").slice(0, 8);
  if (sig !== d.sig) fails.push(`${k}: 絵が読んだものと違う（印 ${sig}・読んだのは ${d.sig}）。扉の位置を読み直して DOOR と DOOR_DX4 を直す`);
}

/** 建物1軒の、絵の扉の世界の x */
function doorX(key, h) {
  const e = art[key];
  const fit = I4.LOT_W4[h.id];
  const shown = fit ? Math.min(h.h, (fit * e.h * e.anchor[1]) / e.w) : h.h;
  const width = (shown / (e.h * e.anchor[1])) * e.w;
  return h.x + (DOOR[key].x - e.anchor[0]) * width * (h.flip ? -1 : 1);
}

/** 施設の行（鍵・名前・扉の x・扉の線の y） */
const rows = [];
const add = (id, label, key, h) => rows.push({ id, label, key, door: [doorX(key, h), h.y] });
for (const [id, h] of Object.entries(def.town)) add(`town:${id}`, `街の入口 ${id}`, h.art, { ...h, id });
add("recipe", "レシピ屋", def.recipe.art, { ...def.recipe, id: "recipe" });
add("store", "売店", def.store.art, { ...def.store, id: "store" });
add("petshop", "ペットの家", def.petShop.art, { ...def.petShop, id: "petshop" });
const fac = (def.homes ?? []).filter((h) => h.role === "facility");
const one = (spot) => fac.find((h) => h.spot === spot);
add("busstop", "乗り場", "bus-terminal", one("busstop"));
add("tower", "展望の塔", "tower", one("tower"));
add("seedShed", "ショート編集所", "office-studio", one("seedShed"));
for (const s of D.eatSpots4()) {
  const h = fac.filter((x) => x.spot === s.id).sort((a, b) => Math.abs(a.x - s.at[0]) - Math.abs(b.x - s.at[0]))[0];
  add(s.id, `飲食店 ${h.id}`, h.kind, h);
}
/* どの飲食店の建物にも扉の点が在る */
for (const h of fac.filter((x) => String(x.spot).startsWith("eat:"))) if (!rows.some((r) => r.label === `飲食店 ${h.id}`)) fails.push(`${h.id} に「店に入る」の点が無い`);

/** 島が使う点（遊び場の鍵 → 点。描き手の `geo.spots` と、島の画面が足す点） */
const used = Object.fromEntries([
  /* 島の画面が落とす遊び場（`Isle4.tsx` の DROP）は数えない */
  ...geo.spots.filter((s) => !["farm", "errand", "vet", "coop"].includes(s.kind)).map((s) => [s.id, [s.x, s.y]]),
  ["busstop", D.PLACES4.busstop.at],
  ["tower", D.DECK4],
  ["seedShed", D.PLACES4.edit.at],
  ...D.eatSpots4().map((s) => [s.id, s.at]),
]);
/* 島の画面が足す点が、上と同じ表から来ている */
for (const line of [
  '{ id: "busstop", x: PLACES4.busstop.at[0], y: PLACES4.busstop.at[1], focus: true }',
  '{ id: "tower", x: DECK4[0], y: DECK4[1], focus: true }',
  '{ id: "seedShed", x: PLACES4.edit.at[0], y: PLACES4.edit.at[1], focus: true }',
  "...EATS4.flatMap((e) => e.doors.map((d) => ({ id: d.id, x: d.at[0], y: d.at[1], focus: true }))),",
]) if (!M.isle.includes(line)) fails.push(`Isle4.tsx が遊び場の点を表から引いていない: ${line}`);

/** 扉と点の差が線の外なら理由 */
const off = (r, at) => {
  const dx = Math.round(at[0] - r.door[0]);
  const dy = Math.round(at[1] - r.door[1]);
  return { dx, dy, bad: Math.abs(dx) > DX || dy < DY[0] || dy > DY[1] };
};
console.log("| 施設 | 扉の x・足元の線 y | 前の差（東西・南北） | いまの点 | いまの差 |\n| --- | --- | --- | --- | --- |");
for (const r of rows) {
  const at = used[r.id];
  if (!at) { fails.push(`${r.label}（${r.id}）の遊び場の点が無い`); continue; }
  const o = off(r, at);
  const b = BEFORE[r.id] ? off(r, BEFORE[r.id]) : null;
  console.log(`| ${r.label} | ${Math.round(r.door[0])}・${r.door[1]} | ${b ? `${b.dx}・${b.dy}` : "同じ"} | ${at.join("・")} | ${o.dx}・${o.dy} |`);
  if (o.bad) fails.push(`${r.label}: 入口の点 (${at}) が絵の扉 (${Math.round(r.door[0])}, ${r.door[1]}) から ${o.dx}・${o.dy} ずれている`);
  if (!geo.walkable(at[0], at[1])) fails.push(`${r.label}: 入口の点 (${at}) に立てない`);
  /* 扉の真ん前に立つ人に、この施設のボタンが出る（ほかの施設の点のほうが近くない） */
  const me = [r.door[0], r.door[1] + 34];
  const near = Object.entries(used).filter(([id]) => !id.startsWith("plot:")).map(([id, p]) => [id, Math.hypot(me[0] - p[0], (me[1] - p[1]) * 1.4) / (id === "kitchen" ? L.REACH_KITCHEN : L.REACH)]).sort((a, z) => a[1] - z[1])[0];
  if (near[0] !== r.id || near[1] >= 1) fails.push(`${r.label}: 扉の前で決めるボタンが出るのは ${near[0]}（近さ ${near[1].toFixed(2)}）`);
}

/* 目的地の印と物語の `go:` の着く点が、遊び場の点と同じ（`diner` は飲食店街の面のまん中で、扉から東へ 46 離れていた） */
const SPOT_OF = { busstop: "busstop", store: "store", tower: "tower", recipe: "recipe", edit: "seedShed", petshop: "petshop", diner: "eat:ring" };
for (const [place, spot] of Object.entries(SPOT_OF)) {
  const p = D.PLACES4[place].at;
  if (String(p) !== String(used[spot])) fails.push(`場所の表の ${place} (${p}) が、入口の点 (${used[spot]}) と違う`);
}
/* 開き直した人が立つ所（降り立つ点のまわり）が、壁の中でない */
for (let i = 0; i < 24; i++) for (const q of [0, 14, 40]) {
  const a = (i / 24) * Math.PI * 2;
  const x = def.spawn.x + Math.cos(a) * q;
  const y = def.spawn.y + Math.sin(a) * q * 0.5;
  if (!geo.walkable(x, y)) fails.push(`降り立つ点のまわり (${Math.round(x)}, ${Math.round(y)}) に立てない`);
}

if (String([D.EATS4[1].area.x, D.EATS4[1].area.y]) === String(used["eat:ring"])) fails.push("対照: 飲食店街の面のまん中が扉の点と同じになり、料理通りの確かめが何も見ていない");

/* 対照: 直す前の点なら、直した施設が全部落ちる */
let red = 0;
for (const [id, at] of Object.entries(BEFORE)) {
  const r = rows.find((x) => x.id === id);
  if (r && off(r, at).bad) red += 1;
  else fails.push(`対照: 直す前の ${id} (${at}) が落ちない（見張りが何も見ていない）`);
}
console.log(`\n施設 ${rows.length} 軒・直す前の点の対照 ${red}/${Object.keys(BEFORE).length} が落ちた`);
if (fails.length) {
  console.error(fails.map((f) => `FAIL ${f}`).join("\n"));
  process.exit(1);
}
console.log("ok 入口の点は、どの施設も絵の扉の前に在る");
