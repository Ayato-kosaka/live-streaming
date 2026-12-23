/**
 * **表紙・ながめる・行き方の絵が、降りて歩く島と同じ島を指しているか**の見張り。
 *
 *     node site/selftest/isle_cover_selftest.mjs
 *     BREAK=plates node site/selftest/isle_cover_selftest.mjs   # 1つ壊した形で回す → 1
 *
 * ## なぜ要るか（レビュー 2026-12-22）
 *
 * 歩く島は Ver.4 に替わったのに、全景の札（配信・アプリ…）は前の島の定義から解いていて、別の建物の上に出ていた。表紙の
 * 止まった1枚も前の島で、押すと別の街に降りた。行き方・デイリー依頼・島クエストの建物の絵も前の島の建物で、見た絵を
 * 探しても島に無かった。撤去した冒険の停留所の柱だけは、降り立つ点の目の前に残っていた。
 *
 * ## 何を見ているか（足は4本）
 *
 *  1. plates  表紙の面が解く島（`islands/cover.ts`）が Ver.4 の島で、スマホ2つと PC の枠で入口の札が全部、自分の家の絵の
 *             近く（家の札の点から `FAR_PLATE.maxLead` の内）に出る。`GameIsland`・`GameLive` がその島から解いている
 *  2. pics    行き方の絵の表（`PLACE_ART4`・`EATERY_ART4`）の鍵が、どれも島に建っている施設・置いてある小物の絵の鍵
 *  3. errand  冒険の入口の無い島（`noErrand`）で、描き手が停留所の柱（`errand-stop`）を置かない
 *  4. poster  最初の1枚を焼くとき（`cover`）は、いつも Ver.4 の島
 */

import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const GAME = join(SITE, "components", "game");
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
const imp = (p) => import(pathToFileURL(join(GAME, p)).href);
const [D, C, I, F, T, G] = await Promise.all([imp("v4/district.ts"), imp("islands/cover.ts"), imp("islands/index.ts"), imp("farLayout.ts"), imp("v4/screens/table4.ts"), imp("v4/gate4.ts")]);
const L = await imp("layout.ts");
const read = (p) => readFileSync(join(GAME, p), "utf8");
const FILES = { island: read("GameIsland.tsx"), live: read("GameLive.tsx"), scene: read("scene.ts") };

/** 壊した形（足 → 壊しかた） */
const BREAKS = {
  plates: (x) => ({ ...x, cover: I.gameIslandOf }),
  wire: (x) => ({ ...x, files: { ...x.files, live: x.files.live.replaceAll("coverIslandOf(island)", "gameIslandOf(island)") } }),
  pics: (x) => ({ ...x, places: { ...x.places, market: "market-street" } }),
  eats: (x) => ({ ...x, eats: { ...x.eats, oldtown: "eatery-oldtown" } }),
  errand: (x) => ({ ...x, files: { ...x.files, scene: x.files.scene.replace("if (!noErrand) {\n    await cut(1507);", "{\n    await cut(1507);") } }),
  poster: (x) => ({ ...x, layer: (i) => G.layerOf({ ...i, cover: false }) }),
};
const AIM = { plates: "plates", wire: "plates", pics: "pics", eats: "pics", errand: "errand", poster: "poster" };

function check({ cover, files, places, eats, layer }) {
  const out = {};
  const v4 = D.ISLAND4;
  out.plates = (() => {
    const def = cover("balkans");
    if (!def) return "表紙の島が引けない";
    if (!/coverIslandOf\(island\)/.test(files.island) || !/coverIslandOf\(island\)/.test(files.live)) return "表紙の面が `coverIslandOf` から解いていない";
    const inp = F.farIn(def);
    for (const [W, H] of [[390, 664], [390, 844], [360, 640], [1280, 800]]) {
      const o = F.farLayout(inp, W, H);
      const at = (x, y) => [(x - o.cx) * o.s + W / 2, (y - o.cy) * o.s + H / 2];
      for (const [id, h] of Object.entries(v4.town)) {
        const p = o.plates.find((q) => q.kind === "door" && q.id === id);
        if (!p) return `${W}×${H}: 「${id}」の札が無い`;
        /* Ver.4 の島の、その家の上か下のふちから札までの間 */
        const [hx, top] = at(h.x, h.y - h.h);
        const [, foot] = at(h.x, h.y);
        const half = (h.footprint.w / 2) * o.s;
        const dx = Math.max(0, p.rect[0] - (hx + half), hx - half - p.rect[2]);
        const dy = Math.max(0, top - p.rect[3], p.rect[1] - foot);
        if (Math.hypot(dx, dy) > L.FAR_PLATE.maxLead) return `${W}×${H}: 「${id}」の札が、自分の家から ${Math.round(Math.hypot(dx, dy))}px 離れている`;
      }
    }
    return true;
  })();
  out.pics = (() => {
    const kinds = new Set([
      ...v4.homes.map((h) => h.kind),
      ...["recipe", "store", "petShop"].map((k) => v4[k]?.art),
      ...v4.decor.map((p) => p.art.replace(/-v4$/, "")),
      ...v4.gatherSpots.flatMap((g) => [g.ripe, g.idle]),
      /* 宿の中庭のコンロ（島の飾りの鍵 `court-stove-open` は、この絵を引く） */
      ...(v4.decor.some((p) => p.art === "court-stove-open") ? ["stove-1:open"] : []),
    ]);
    for (const id of Object.keys(D.PLACES4)) {
      const k = places[id];
      if (!k) return `場所「${id}」の絵が無い`;
      if (!kinds.has(k)) return `場所「${id}」の絵 ${k} が、島に建っていない`;
    }
    for (const e of D.EATS4) {
      const near = v4.decor.filter((p) => p.art === eats[e.district] && Math.hypot(p.x - e.area.x, p.y - e.area.y) < 400);
      if (!near.length) return `料理通り「${e.district}」の絵 ${eats[e.district]} が、その通りに無い`;
    }
    return true;
  })();
  out.errand = !v4.noErrand ? "Ver.4 の島に冒険の入口が在ることになっている" : /if \(!noErrand\) \{\s*await cut\(1507\);[\s\S]{0,1600}errand-stop/.test(files.scene) ? true : "停留所の柱を、冒険の入口の無い島にも置く";
  out.poster = layer({ poster: true, cover: true, signedIn: false, probe: null, open: null, hint: null }) === "v4" ? true : "最初の1枚を前の島で焼く";
  return out;
}

const base = { cover: C.coverIslandOf, files: FILES, places: T.PLACE_ART4, eats: T.EATERY_ART4, layer: G.layerOf };
const brk = process.env.BREAK;
const now = check(brk ? BREAKS[brk](base) : base);
let bad = 0;
for (const [k, v] of Object.entries(now)) {
  console.log(v === true ? `ok  ${k}` : `NG  ${k}: ${v}`);
  if (v !== true) bad++;
}
if (!brk)
  for (const [k, f] of Object.entries(BREAKS)) {
    const got = Object.entries(check(f(base))).filter(([, v]) => v !== true).map(([n]) => n);
    const good = got.length === 1 && got[0] === AIM[k];
    console.log(`[対照] BREAK=${k} → ${good ? `○ ${AIM[k]} だけが落ちる` : `✕ 落ちた足: ${got.join("・") || "なし"}`}`);
    if (!good) bad++;
  }
console.log(bad ? "落ちた" : "通った（足 4・対照 6）");
process.exit(bad ? 1 : 0);
