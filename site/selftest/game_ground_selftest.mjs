/**
 * **先に焼いた地面の板が、いまの描き方と島の定義で焼いたものか**の見張り（`tools/sprites/groundbake.mjs`。決定の記録 0108）。
 *
 *     node site/selftest/game_ground_selftest.mjs
 *     BREAK=road node site/selftest/game_ground_selftest.mjs   # わざと食い違わせて回す → 1
 *
 * Ver.4 の島の地面は、歩く人の端末で描かずに、焼いた絵を読む。道・区画・丘・描き方（`ground.ts`）を変えて焼き直しを
 * 忘れると、**歩ける所と、見えている道が食い違う**。型の検査もビルドも通るので、ここで止める。
 *
 * ## 足（2本）
 *  1. print  焼いたときの指紋（描き方の字と、島の定義のうち地面が読む欄）が、いまのものと同じ
 *  2. files  一覧（`ground4.gen.ts`）に在る板が、細かい・軽いの両方そろい、余分も無い。島ぜんぶの3枚も在る
 *
 * 赤くなったら `node tools/sprites/groundbake.mjs` で焼き直す（手元で1〜2分。ネットは要らない）。
 */
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { groundPrint, hook } from "../../tools/sprites/groundbake.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
hook();
const { ISLAND4 } = await import(pathToFileURL(join(V4, "district.ts")).href);
const { GROUND4_PRINT, GROUND4_TILES } = await import(pathToFileURL(join(V4, "ground4.gen.ts")).href);
const DIR = join(SITE, "public", "game", "ground", "v4");

function legs(def, tiles) {
  const now = groundPrint(def);
  const print = now === GROUND4_PRINT ? "" : `焼いたとき ${GROUND4_PRINT}・いま ${now}`;
  const want = tiles.flatMap((row, j) => [...row].flatMap((c, i) => (c === "1" ? [`${i}-${j}.webp`] : []))).sort();
  let files = "";
  for (const k of ["hi", "lo"]) {
    const has = readdirSync(join(DIR, k)).sort();
    const miss = want.filter((f) => !has.includes(f));
    const more = has.filter((f) => !want.includes(f));
    if (miss.length || more.length) files ||= `${k}: 足りない ${miss.length}（${miss[0] ?? ""}）・余分 ${more.length}（${more[0] ?? ""}）`;
  }
  for (const f of ["far.webp", "far-md.webp", "far-lo.webp"]) if (!existsSync(join(DIR, f))) files ||= `${f} が無い`;
  return { print, files };
}
const moved = { ...ISLAND4, paths: ISLAND4.paths.map((p, i) => (i ? p : { ...p, w: p.w + 2 })) };
const holed = GROUND4_TILES.map((r, i) => (i === 5 ? r.replace("1", "0") : r));
const CONTROLS = { road: ["print", [moved, GROUND4_TILES]], hole: ["files", [ISLAND4, holed]] };
const red = (r) => Object.entries(r).filter(([, v]) => v).map(([k]) => k);

const only = process.env.BREAK;
if (only) {
  const r = legs(...(CONTROLS[only]?.[1] ?? process.exit(2)));
  console.log(r);
  process.exit(red(r).length ? 1 : 0);
}
let bad = 0;
const r = legs(ISLAND4, GROUND4_TILES);
for (const [k, v] of Object.entries(r)) {
  if (v) bad++;
  console.log(`  ${v ? `NG ${v}（node tools/sprites/groundbake.mjs で焼き直す）` : "ok"}  ${k}`);
}
for (const [name, [leg, args]] of Object.entries(CONTROLS)) {
  const got = red(legs(...args));
  const good = got.join() === leg;
  if (!good) bad++;
  console.log(`  ${good ? "ok" : "NG"}  BREAK=${name} → 落ちた [${got}]（狙い ${leg}）`);
}
process.exit(bad ? 1 : 0);
