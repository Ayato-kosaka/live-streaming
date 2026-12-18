/**
 * **試算の歩く秒の表を、Ver.4 の島の道から焼く。**
 *
 *     node tools/game/v4sim/walk.mjs --write   # walk.gen.mjs を書き直す
 *     node tools/game/v4sim/walk.mjs           # 書いてある表が島と同じかを見る（違えば 1）
 *
 * 試算（`sim.mjs`）は、台所（宿の中庭の立つ所。島の上の行き来のまん中とみる）と、基本採集の場所の全部（拾う・揺する
 * 掘る）のあいだを、描き手と同じ道の網（`site/components/game/layout.ts` の `makeGeo(...).roadNet()`）の秒で歩く。
 * 前は「次の採集ポイントまで 12 秒」の決め打ちで、小麦粉とはちみつが島の端にしかないのに 12 秒で着く形になり、
 * 料理の速さを約3〜4倍に見積もっていた（導入クエストの「料理を40回」の分析 2026-12-16）。
 *
 * 場所ごとの食材（`district.ts` の `GATHER_FOODS4`。口の `SPOT_FOODS` と同じ）も一緒に写す。島の置き場や食材を
 * 直したら、この道具で焼き直す（`v4sim_selftest.mjs` が、焼いた表と島が同じかを見る）。
 */

import { register } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..", "..", "..", "site");
const OUT = join(HERE, "walk.gen.mjs");

/* `@/…` と拡張子の無い import を site/ の .ts に向ける（`site/selftest/walk_grid_selftest.mjs` と同じ） */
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

const GAME = join(SITE, "components", "game");
const [L, D] = await Promise.all([
  import(pathToFileURL(join(GAME, "layout.ts")).href),
  import(pathToFileURL(join(GAME, "v4", "district.ts")).href),
]);

const def = D.ISLAND4;
const net = L.makeGeo(def).roadNet();
const hub = D.placeOf("kitchen").at;
const places = [{ id: "kitchen", food: "", at: hub }];
for (const kind of ["pick", "shake"]) {
  D.GATHER4[kind].forEach((at, i) => places.push({ id: `${kind}-${i}`, food: D.GATHER_FOODS4[kind][i], at }));
}
const fields = places.map((p) => {
  const e = net.entry(p.at[0], p.at[1]);
  if (!e) throw new Error(`${p.id} (${p.at}) が道の網に乗らない`);
  return net.field([e.c], [e.d]);
});
const sec = places.map((a, i) =>
  places.map((b, j) => {
    if (i === j) return 0;
    const e = net.entry(b.at[0], b.at[1]);
    return Math.round(((fields[i][e.c] + e.d) / L.WALK_SPEED) * 10) / 10;
  }),
);
for (const row of sec) for (const x of row) if (!Number.isFinite(x)) throw new Error("歩いて着かない場所がある");

const body = `/**
 * **試算の歩く秒の表（自動生成。手で直さない）。** 焼き直しは \`node tools/game/v4sim/walk.mjs --write\`。
 * 台所（宿の中庭の立つ所）と基本採集の場所のあいだを、Ver.4 の島の道の網（\`layout.ts\` の \`roadNet\`。
 * 歩く速さ ${L.WALK_SPEED}/秒）で歩く秒。\`places\` の並びが \`sec\` の行と列。食材は場所ごとの表（\`GATHER_FOODS4\`）
 */
export const WALK = ${JSON.stringify({ speed: L.WALK_SPEED, places: places.map((p) => p.id), food: places.map((p) => p.food), sec })};
`;

if (process.argv.includes("--write")) {
  writeFileSync(OUT, body);
  console.log(`書いた: ${OUT}（場所 ${places.length}）`);
} else {
  let now = "";
  try { now = readFileSync(OUT, "utf8"); } catch { /* 無い */ }
  if (now !== body) {
    console.log("NG   試算の歩く秒の表（walk.gen.mjs）が島の道・置き場・食材と違う。node tools/game/v4sim/walk.mjs --write で焼き直す");
    process.exitCode = 1;
  } else {
    console.log(`ok   試算の歩く秒の表は島と同じ（場所 ${places.length}）`);
  }
}
