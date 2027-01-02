/**
 * **島のくらし Ver.4 の島で、主人公が立つ所が、手前の建物・小物に隠れないか。**
 *
 *     node site/selftest/gamev4_heroview_selftest.mjs                  # 確かめと対照
 *     TABLE=1 node site/selftest/gamev4_heroview_selftest.mjs          # 立つ所ぜんぶの表（覆われる割合の大きい順。TABLE=5 で上位5）
 *     AT="1950,1632 2540,1640" node site/selftest/gamev4_heroview_selftest.mjs  # 任意の点に立ったときの覆われ方（置き場を探す）
 *     BREAK=pick1 node site/selftest/gamev4_heroview_selftest.mjs      # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（読むファイルか、画素を読む道具 sharp が無い）。
 *
 * 受入の撮影（run 49848881276 の `pc-new-scale-bazaar-w`・`phone-new-scale-bazaar-e`）で、旧市街の市場の通りの店の戸口に立つ
 * 主人公の下半分が、南の家並みの屋根に覆われて写しの影絵になり、路地の道も屋根で見えなかった。同じ理由（立つ所の手前に背の
 * 高い建物が来る）で崩れている所を、1か所ずつではなく全部数える。
 *
 * 数えかた（描き手 `scene.ts` の近景のまま）:
 * - 立つ所: 店と施設の戸口・街の入口の家・名所の予定地・市場・宿の台所・コンロの前・休む場所・乗り場と降り立つ点・展望の塔・
 *   飲食店街の店の前・物語が歩かせる場所の点（料理通りの奥の店も）・NPC の立ち位置・採集の場所（`立つ所の表` の `spots`）
 * - 主人公の絵の枠: 足元の x の左右 `FIGURE_W` の半分・足元から上 `AVATAR_H`（`layout.ts`）
 * - 手前の物: 描き手が近景で `things` に置く物のうち、前後を決める線（足元。`sortUp` の絵はその線）が主人公（`me.y + 0.5`）より
 *   手前の物。一般住宅・施設（`town4Art`）・街の入口の家と店（`townArt`。区画の幅 `LOT_W4`）・名所の区画（建った姿と工事の姿の
 *   大きいほう）・飾り（並木・街灯・屋台・店構え・バス・コンロ・ベンチ・門）・空き区画の木と街灯（`lotProps`）・広場の目印・
 *   採集の置き物。矩形は描き手と同じ縮尺と足元（絵の目録 `art.json` の寸法 × 縮尺）
 * - 覆われる割合: 主人公の枠のうち、手前の物の絵の不透明な画素（濃さ半分より上）に入る面積の割合（1 単位の升で数える）。画素は
 *   目録の軽い版（`lo`）を sharp で読む。矩形だけで数えると、屋根の透明な角まで覆うと数えて2倍近くに出る（焼き場の西の戸口が
 *   矩形で 100%、画素で 62%）
 * - 画角: 覆われる割合はワールドの中の前後で決まるので、スマホ（390×844）と PC（1280×800）で同じ。表には、近景の倍率
 *   （`sNear`）で主人公の枠が何 px に写り、そのうち何 px が覆われるかを両方の画角で出す
 *
 * 線（`docs/island-design.md` 2章「主人公が立つ所は、手前の物に隠さない」・決定の記録 0096）: **どの立つ所も、覆われる割合 0%**
 * （頭から足まで見える）。
 *
 * TS は本体をそのまま Node の型の取り除きで読む（`gamev4_walkview_selftest.mjs` と同じ手）。対照の写しは、読み込みの口が URL の
 * 印（`?ctl=名前`）の付いた組だけ字を置き換えて読む。どの対照も、直しを1つ外すと、その所だけが落ちる（`docs/island-standards.md` §15）。
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire, register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");

/** 組み立てる TS（`components/game/` からの道） */
const TS = {
  "art.ts": join(GAME, "art.ts"),
  "layout.ts": join(GAME, "layout.ts"),
  "ground.ts": join(GAME, "ground.ts"),
  "v4/island4.ts": join(GAME, "v4", "island4.ts"),
  "v4/district.ts": join(GAME, "v4", "district.ts"),
  "v4/town4.ts": join(GAME, "v4", "town4.ts"),
};
const JSONS = { art: join(SITE, "public", "game", "art.json"), sprites: join(SITE, "content", "spritesPast.json") };
for (const [k, p] of Object.entries({ ...TS, ...JSONS })) {
  if (!existsSync(p)) {
    console.log(`見張れません: ${k}（${p}）が無い`);
    process.exit(2);
  }
}
const ART_JSON = JSON.parse(readFileSync(JSONS.art, "utf8"));
const SPRITES = JSON.parse(readFileSync(JSONS.sprites, "utf8"));
const TS_SRC = Object.fromEntries(Object.entries(TS).map(([k, p]) => [k, readFileSync(p, "utf8")]));

/**
 * **段の路地の名所の立つ所（線の外。決定の記録 0096 の「対象外」）。** 旧市街の段の路地は、路地と路地の間（およそ 190）が
 * 南の段の家と名所の背（220〜340）より狭く、どの路地に立っても南の段の屋根に覆われる。置き場の小さな手直しでは空かない
 * （区画の左右の端まで 10 刻みで探しても、空く点が無いか、区画から 100 以上離れる）。ここに無い所が覆われたら落ち、ここの所が
 * 空いたら、表から外すよう知らせる
 */
const KNOWN = new Set([
  "plot:white-stairs",
  "plot:mountain-cookie-stand",
  "plot:mineral-baths",
  "plot:spice-market",
  "plot:drip-coffee",
  "plot:city-arch",
  "plot:queue-diner",
  "plot:light-bookstore",
  "plot:oldtown-terrace",
]);

/**
 * 対照: [名前, 落ちるはずの立つ所（表の id）, ファイル（TS の鍵）, 外す字, 入れる字]。どれも決定の記録 0096 の直しを1つ外す
 */
const BREAKS = [
  ["bazaar-homes", ["facility:shop-skopje-2", "facility:eat-doner", "facility:eat-chorba", "eat:oldtown:0", "eat:oldtown:1", "rest-oldtown"], "v4/island4.ts", `...fillHomes(SLOTS, 1404).filter((h) => h.street !== "old-lane-0")]`, `...fillHomes(SLOTS, 1404)]`],
  ["rest-old", ["rest-oldtown", "facility:hammam"], "v4/island4.ts", `{ id: "rest-oldtown", x: REST_OLD_AT[0], y: REST_OLD_AT[1],`, `{ id: "rest-oldtown", x: HAMMAM_X - 30, y: Math.round(yAt(LANE2, HAMMAM_X) + W_LANE / 2 + 35),`],
  ["well", ["rest-oldtown"], "v4/island4.ts", `"courtyard-well", restOld.x, restOld.y - 34)`, `"courtyard-well", restOld.x, restOld.y + 20)`],
  ["ring-bench", ["rest-ring"], "v4/island4.ts", `const REST_RING_BENCH = 56;`, `const REST_RING_BENCH = 45;`],
  ["plot-trees", ["plot:river-galleon", "plot:space-capsule", "plot:hill-fortress"], "v4/island4.ts", `    ...PLOT_SITES.map((p) => p.stand),\n  ];`, `  ];`],
  ["boathouse", ["plot:canyon-boathouse"], "v4/island4.ts", `const BOATHOUSE_STAND_DX = -40;`, `const BOATHOUSE_STAND_DX = 0;`],
  ["pick1", ["pick1"], "v4/island4.ts", `"flour", [2558, 1734], [2590, 1695])`, `"flour", [2715, 1630], [2715, 1604])`],
  ["shake9", ["shake9"], "v4/island4.ts", `[SQUARE.x - SQUARE.rx + 48, SQUARE.y - 76]`, `[SQUARE.x - SQUARE.rx - 20, SQUARE.y - 28]`],
  ["pick15", ["pick15"], "v4/island4.ts", `"flour", [5830, 2140], [5830, 2110])`, `"flour", [5800, 2140], [5800, 2114])`],
  ["legends-h", ["town:about"], "v4/island4.ts", `S_DOOR, 250, 150, 274, "legends-rotunda")`, `S_DOOR, 250, 150, 300, "legends-rotunda")`],
  ["theatre-h", ["town:legends", "facility:bus-terminal"], "v4/island4.ts", `"column-theatre", "square-facing", X_B1 + W_AV2 / 2 + 60 + 210, SEA_DOOR, 420, 170, 346)`, `"column-theatre", "square-facing", X_B1 + W_AV2 / 2 + 60 + 210, SEA_DOOR, 420, 170, 380)`],
  ["sea-h", ["town:board"], "v4/island4.ts", `const SEA_H_MAX = 345;`, `const SEA_H_MAX = 400;`],
  ["skopje-h", ["facility:hammam"], "v4/island4.ts", `"bazaar", x, BAZAAR_DOOR, w, 110, 240 + i * 10,`, `"bazaar", x, BAZAAR_DOOR, w, 110, 240 + i * 20,`],
];

/* 読み込みの口: `@/…` と拡張子の無い import を site/ の .ts に向け、`?ctl=名前` の付いた組は、その対照が狙う TS の字を置き換えて読む */
register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
let PATCH = {};
export function initialize(d) { PATCH = d.patch; }
const json = (r, ctx) => (r.url.split("?")[0].endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  const p = ctx.parentURL ?? "";
  const tag = p.includes("?ctl=") ? p.slice(p.indexOf("?ctl=")) : "";
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  if (tag && r.url.startsWith(SITE) && !r.url.includes("?")) r = { ...r, url: r.url + tag };
  return json(r, ctx);
}
export async function load(url, ctx, next) {
  const i = url.indexOf("?ctl=");
  if (i < 0 || !url.endsWith(".ts", i)) return next(url, ctx);
  const file = fileURLToPath(url.slice(0, i));
  let src = readFileSync(file, "utf8");
  for (const [f, a, b] of PATCH[url.slice(i + 5)] ?? []) if (file.endsWith(f)) src = src.replace(a, b);
  return { format: "module-typescript", source: src, shortCircuit: true };
}`),
  { data: { patch: Object.fromEntries(BREAKS.map((c) => [c[0], [["/components/game/" + c[2], c[3], c[4]]]])) } },
);

/** TS の組を読む（`ctl` があれば、その写し） */
async function build(ctl) {
  if (ctl) {
    const n = TS_SRC[ctl[2]].split(ctl[3]).length - 1;
    if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${ctl[2]} に ${n} か所（1か所のはず）`);
  }
  const tag = ctl ? `?ctl=${ctl[0]}` : "";
  const js = (f) => import(pathToFileURL(join(GAME, f)).href + tag);
  const [L, A, G, I4, D, T4, K] = await Promise.all([js("layout.ts"), js("art.ts"), js("ground.ts"), js("v4/island4.ts"), js("v4/district.ts"), js("v4/town4.ts"), js("keepers.ts")]);
  return { L, A, G, I4, D, T4, K };
}

/** 絵の道 → 目録の寸法（px） */
const BY_SRC = new Map(Object.values(ART_JSON).filter((e) => e && e.src).map((e) => [e.src, e]));
/** 絵（`Art`）の、元の画素の寸法。目録の絵か、表紙の島のスプライト */
function texOf(a) {
  if (!a || !a.src) return null;
  if (a.src.startsWith("/sprites/past/")) {
    const m = SPRITES[a.src.slice("/sprites/past/".length).replace(/\.webp$/, "")];
    return m ? { w: m.w, h: m.h } : null;
  }
  const e = BY_SRC.get(a.src);
  return e ? { w: e.w, h: e.h } : null;
}

/**
 * **手前になりうる物の矩形**（描き手が近景で `things` に置く物。足元と縮尺は描き手と同じ）。
 * @return [{ id, kind, x0, x1, y0, y1, z }]（z は前後を決める線）
 */
function drawn(M) {
  const { L, A, G, I4, D, T4, K } = M;
  const def = D.ISLAND4;
  const out = [];
  const miss = [];
  const art = (id, kind, a, x, y, flip) => {
    const t = texOf(a);
    if (!t) return miss.push(id);
    const W = t.w * a.k;
    const H = t.h * a.k;
    const ax = flip ? 1 - a.foot[0] : a.foot[0];
    const x0 = x - ax * W;
    const y0 = y - a.foot[1] * H;
    out.push({ id, kind, x0, x1: x0 + W, y0, y1: y0 + H, z: a.sortUp ? y - a.sortUp * H : y, src: a.src, flip: !!flip });
  };
  const box = (id, kind, x, y, w, h) => out.push({ id, kind, x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y, z: y });
  /* 街の入口の家・レシピ屋・店（`scene.ts` の `houses`）。Ver.4 の島は区画の幅に収める */
  const houses = [
    ...Object.entries(def.town),
    ["recipe", def.recipe],
    ["wardrobe", def.wardrobe],
    ["petshop", def.petShop],
    [K.STORE_AT, def.store],
    ...L.newFacilities(def).filter(([, h]) => A.hasGameArt(h.art)),
  ];
  for (const [id, h] of houses) {
    if (!h) continue;
    art(`town:${id}`, "house", A.townArt(h, def.townRules ? I4.LOT_W4[id] : undefined), h.x, h.y, h.flip);
  }
  /* 一般住宅と施設の建物（型で描く街並み。目録に絵が無ければ型の矩形） */
  for (const h of def.homes ?? []) {
    const a = A.town4Art(h.kind, h.h, I4.LOT_W4[h.id]);
    if (a) art(`home:${h.id}`, "home", a, h.x, h.y, h.flip);
    else box(`home:${h.id}`, "home", h.x, h.y, h.footprint.w, h.h);
  }
  /* 名所の区画（建った姿と工事の姿。どちらも同じ足元に描く） */
  for (const p of def.plotSites ?? []) {
    if (!A.hasPlotArt(p.id)) continue;
    art(`plot:${p.id}`, "plot", A.plotArt(p.id, true, p.h), p.x, p.y, false);
    art(`plot:${p.id}:plan`, "plot", A.plotArt(p.id, false, p.h), p.x, p.y, false);
  }
  /* 空き区画の木・ベンチ・街灯（名所が置かれるまで） */
  for (const o of G.lotProps(def)) if (A.ART[o.art]) art(`lot:${o.site}:${o.art}`, "prop", A.ART[o.art], o.x, o.y, o.flip);
  /* 飾り（並木・街灯・屋台・店構え・バス・コンロ・ベンチ・門と壁） */
  const cp = def.centerpiece;
  for (const d of def.decor) {
    if (cp && d.art === cp.art && Math.hypot(d.x - cp.x, d.y - cp.y) < 4) continue;
    const z4 = A.ART[d.art] ? undefined : T4.PROP_SIZE4[d.art];
    const id = `decor:${d.art}@${d.x},${d.y}`;
    if (z4) {
      const a = A.town4Art(d.art, z4[1]);
      if (a) art(id, "prop", a, d.x, d.y, d.flip);
      else box(id, "prop", d.x, d.y, z4[0], z4[1]);
      continue;
    }
    if (!d.spot && A.unplaced(d.art)) continue;
    if (A.ART[d.art]) art(id, "prop", A.ART[d.art], d.x, d.y, d.flip);
    else miss.push(id);
  }
  if (cp && A.ART[cp.art]) art(`center:${cp.art}`, "prop", A.ART[cp.art], cp.x, cp.y, false);
  /* 採集の置き物（実っている姿と採ったあとの姿） */
  for (const g0 of def.gatherSpots ?? []) {
    const [fw, fh] = T4.GATHER_SIZE[T4.gatherShape(g0.ripe).shape] ?? [60, 50];
    for (const key of [g0.ripe, g0.idle]) {
      const a = A.town4Art(key, fh);
      if (a) art(`gather:${g0.kind}${g0.spot}:${key}`, "prop", a, g0.x, g0.y, g0.flip);
      else box(`gather:${g0.kind}${g0.spot}:${key}`, "prop", g0.x, g0.y, fw, fh);
    }
  }
  return { rects: out, miss };
}

/**
 * **主人公が立つ所の表**（島の定義と地区の配置から。同じ点は1行にまとめる）
 * @return [{ id, cat, x, y }]
 */
function spots(M) {
  const { L, I4, D, K } = M;
  const def = D.ISLAND4;
  const out = [];
  const add = (cat, id, p) => {
    if (!p) return;
    const [x, y] = Array.isArray(p) ? p : [p.x, p.y];
    out.push({ cat, id, x, y });
  };
  /* 店と施設の戸口・街の入口の家 */
  for (const [id, h] of Object.entries(def.town)) add("戸口", `town:${id}`, h.stand);
  add("戸口", "recipe", def.recipe.stand);
  if (def.petShop) add("戸口", "petshop", def.petShop.stand);
  if (def.store) add("戸口", K.STORE_AT, def.store.stand);
  for (const [id, h] of L.newFacilities(def)) add("戸口", id, h.stand);
  for (const h of I4.FACILITY_HOMES) add("戸口", `facility:${h.id}`, h.stand);
  add("戸口", "market", def.market.stand);
  add("戸口", "kitchen", def.kitchen.stand);
  /* 名所の予定地の立つ所 */
  for (const p of def.plotSites ?? []) add("名所", `plot:${p.id}`, p.stand);
  /* 飲食店街の店の前 */
  for (const e of D.EATS4) e.shops.forEach((p, i) => add("店の前", `eat:${e.district}:${i}`, p));
  for (const c of D.CARTS4) add("屋台の前", `eat:cart:${c.id}`, c.stand);
  /* コンロの前（足元をコンロの足元の線にそろえる。島の定義の注記「前のコンロの絵が奥に立つ人を隠さない」と同じ見かた） */
  D.STOVES4.forEach(([x, y], i) => add("コンロ", `stove:${i}`, [x, y + STOVE_FRONT]));
  /* 休む場所・乗り場・降り立つ点・展望の塔 */
  for (const r of D.RESTS4) add("休む", r.id, r.at);
  add("乗り場", "spawn", [def.spawn.x, def.spawn.y]);
  add("展望", "deck", D.DECK4);
  /* 物語の場所の点と NPC の立ち位置 */
  for (const p of Object.values(D.PLACES4)) {
    add("物語", `go:${p.id}`, p.at);
    if (p.back) add("物語", `go:${p.id}-back`, p.back);
    for (const [who, at] of Object.entries(p.npc ?? {})) add("NPC", `npc:${who}`, at);
  }
  /* 採集の場所 */
  for (const g0 of def.gatherSpots ?? []) add("採集", `${g0.kind}${g0.spot}`, g0.at);
  /* 同じ点（2 単位の内）は1行に（はじめの名前に、ほかの名前を添える） */
  const rows = [];
  for (const s of out) {
    const same = rows.find((r) => Math.abs(r.x - s.x) < 2 && Math.abs(r.y - s.y) < 2);
    if (same) same.also.push(s.id);
    else rows.push({ ...s, also: [] });
  }
  return rows;
}
/** コンロの前の立つ所（コンロの足元から南へ。単位）。料理そのものは宿の台所の立つ所でする */
const STOVE_FRONT = 0;

/** 絵の不透明さ（絵の道 → 軽い版の濃さの升）。矩形の中の透明な所は覆わないと数える */
const ALPHA = new Map();
const opaque = (r, x, y) => {
  const m = r.src && ALPHA.get(r.src);
  if (!m) return true;
  let u = (x - r.x0) / (r.x1 - r.x0);
  if (r.flip) u = 1 - u;
  const v = (y - r.y0) / (r.y1 - r.y0);
  const i = Math.min(m.w - 1, Math.floor(u * m.w));
  const j = Math.min(m.h - 1, Math.floor(v * m.h));
  return m.a[j * m.w + i] > 128;
};
const createRequireSharp = () => createRequire(join(SITE, "package.json"))("sharp");
async function loadAlpha(rects) {
  const sharp = createRequireSharp();
  for (const src of new Set(rects.map((r) => r.src).filter(Boolean))) {
    if (ALPHA.has(src)) continue;
    const e = BY_SRC.get(src);
    const file = join(SITE, "public", (e?.lo?.src ?? src).slice(1));
    if (!existsSync(file)) continue;
    const { data, info } = await sharp(file).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
    ALPHA.set(src, { w: info.width, h: info.height, a: data });
  }
}
/** 升の細かさ（単位） */
const CELL = 1;
/**
 * 立つ所ひとつの、主人公の枠の覆われ方
 * @return { cover: 覆われる割合, top: 枠の上から覆われずに見える割合（頭から下へ）, by: 覆う物の id }
 */
function coverAt(L, rects, s) {
  const half = L.FIGURE_W / 2;
  const fx0 = s.x - half;
  const fx1 = s.x + half;
  const fy0 = s.y - L.AVATAR_H;
  const fy1 = s.y;
  const front = rects.filter((r) => r.z > s.y + 0.5 && r.x0 < fx1 && r.x1 > fx0 && r.y0 < fy1 && r.y1 > fy0);
  if (!front.length) return { cover: 0, top: 1, by: [] };
  let hit = 0;
  let n = 0;
  let firstRow = Infinity;
  for (let y = fy0 + CELL / 2; y < fy1; y += CELL) {
    for (let x = fx0 + CELL / 2; x < fx1; x += CELL) {
      n++;
      if (front.some((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1 && opaque(r, x, y))) {
        hit++;
        firstRow = Math.min(firstRow, y);
      }
    }
  }
  return { cover: hit / n, top: Number.isFinite(firstRow) ? (firstRow - CELL / 2 - fy0) / L.AVATAR_H : 1, by: [...new Set(front.map((r) => r.id))] };
}

/** 画角（近景の倍率で、主人公の枠の背が何 px に写るか） */
const VIEWS = { phone: [390, 844], pc: [1280, 800] };

function measure(M) {
  const { L } = M;
  const { rects, miss } = drawn(M);
  const rows = spots(M).map((s) => ({ ...s, ...coverAt(L, rects, s) }));
  return { rows, rects, miss };
}

/* ---------------------------------------------------------------- 表 */
if (process.env.RECTS) {
  const M = await build(null);
  const want = process.env.RECTS.split(",");
  for (const r of drawn(M).rects) if (want.some((w) => r.id.includes(w))) console.log(r.id, [r.x0, r.x1, r.y0, r.y1, r.z].map((v) => Math.round(v)).join(" "));
  process.exit(0);
}
if (process.env.AT) {
  /* 任意の点に立ったときの覆われ方（置き場を探すとき。`AT="x,y x,y"`） */
  const M = await build(null);
  const { rects } = drawn(M);
  await loadAlpha(rects);
  for (const p of process.env.AT.trim().split(/\s+/)) {
    const [x, y] = p.split(",").map(Number);
    const c = coverAt(M.L, rects, { x, y });
    console.log(`${x},${y} ${(c.cover * 100).toFixed(1)}% ${c.by.join("・")}`);
  }
  process.exit(0);
}
if (process.env.TABLE) {
  const M = await build(null);
  await loadAlpha(drawn(M).rects);
  const { rows, miss } = measure(M);
  const px = Object.fromEntries(Object.entries(VIEWS).map(([k, [w, h]]) => [k, M.L.sNear(w, h) * M.L.AVATAR_H]));
  rows.sort((a, b) => b.cover - a.cover || a.top - b.top);
  const n = Number(process.env.TABLE) > 1 ? Number(process.env.TABLE) : rows.length;
  console.log(`| 立つ所 | 区分 | 足元 | 覆われる割合 | 頭から見える | スマホ px（覆われる/背） | PC px（覆われる/背） | 覆う物 |`);
  console.log(`| --- | --- | --- | ---: | ---: | ---: | ---: | --- |`);
  for (const r of rows.slice(0, n)) {
    const ph = (k) => `${Math.round((1 - r.top) * px[k])}/${Math.round(px[k])}`;
    console.log(
      `| ${r.id}${r.also.length ? `（${r.also.join("・")}）` : ""} | ${r.cat} | ${Math.round(r.x)},${Math.round(r.y)} | ${(r.cover * 100).toFixed(1)}% | ${(r.top * 100).toFixed(0)}% | ${ph("phone")} | ${ph("pc")} | ${r.by.join("・")} |`,
    );
  }
  console.log(`\n立つ所 ${rows.length} 行・覆われる所 ${rows.filter((r) => r.cover > 0).length} 行${miss.length ? `・絵の寸法が読めない物 ${miss.length}（${miss.slice(0, 5).join("・")}）` : ""}`);
  process.exit(0);
}

/* ---------------------------------------------------------------- 確かめ */
/** 線を外れた立つ所（覆われる割合 0% でない所。段の路地の名所は除く） */
function check(M) {
  const { rows, miss } = measure(M);
  const bad = rows.filter((r) => r.cover > 0 && !KNOWN.has(r.id));
  return { bad, miss, rows };
}
const fmt = (r) => `${r.id}${r.also.length ? `（${r.also.join("・")}）` : ""} ${(r.cover * 100).toFixed(1)}%（${r.by.join("・")}）`;

try {
  createRequireSharp();
} catch {
  console.log("見張れません: 画素を読む道具 sharp が site/node_modules に無い（`cd site && npm ci`）");
  process.exit(2);
}
const only = process.env.BREAK;
let fail = 0;
if (!only) {
  const M = await build(null);
  await loadAlpha(drawn(M).rects);
  const { bad, miss, rows } = check(M);
  if (miss.length) {
    fail++;
    console.log(`FAIL 絵の寸法が読めない物 ${miss.length}（${miss.slice(0, 5).join("・")}）。覆われ方を数えられない`);
  }
  for (const r of bad) {
    fail++;
    console.log(`FAIL ${fmt(r)}`);
  }
  for (const id of KNOWN) {
    const r = rows.find((q) => q.id === id);
    if (!r) {
      fail++;
      console.log(`FAIL 段の路地の名所の表の ${id} が、立つ所に無い（表を直す）`);
    } else if (r.cover === 0) console.log(`お知らせ: ${id} が空いた。段の路地の名所の表（KNOWN）から外す`);
  }
  /* 布を外す見せ場（`v4/unveil4.ts`）: 線の外の9か所でも、手前を薄くしているあいだは、立っている主人公も名所の下半分も隠れない。
     全部の名所で、同じ通りの隣の家は薄くしない。対照: 何も薄くしない・隣の家まで薄くする、で落ちる */
  const { hidesPlot4 } = await import(pathToFileURL(join(GAME, "v4", "unveil4.ts")).href);
  const { rects } = drawn(M);
  const show = (hides) => {
    const out = [];
    for (const p of M.D.ISLAND4.plotSites) {
      const mine = rects.filter((r) => !r.id.startsWith(`plot:${p.id}`) && !r.id.startsWith(`lot:${p.id}:`));
      const front = mine.filter((r) => hides(p, r));
      const rest = mine.filter((r) => !front.includes(r));
      const c = coverAt(M.L, rest, { x: p.stand[0], y: p.stand[1] });
      if (c.cover > 0) out.push(`${p.id}: 見せ場でも主人公が ${(c.cover * 100).toFixed(0)}% 隠れる（${c.by.join("・")}）`);
      const low = coverAt({ FIGURE_W: p.w * 0.6, AVATAR_H: p.h * 0.5 }, rest, { x: p.x, y: p.y });
      if (low.cover > 0.05) out.push(`${p.id}: 見せ場でも名所の下半分が ${(low.cover * 100).toFixed(0)}% 隠れる（${low.by.join("・")}）`);
      for (const r of front) if (r.z <= p.y + 20) out.push(`${p.id}: 隣の ${r.id} まで薄くする`);
    }
    return out;
  };
  for (const w of show(hidesPlot4)) (fail++, console.log(`FAIL ${w}`));
  const none = show(() => false);
  for (const id of KNOWN) if (!none.some((w) => w.startsWith(`${id.slice(5)}:`))) (fail++, console.log(`FAIL 対照: 何も薄くしないのに、${id} が隠れたと言わない`));
  if (!show((p, o) => hidesPlot4({ ...p, y: p.y - 60 }, o)).some((w) => w.includes("まで薄くする"))) (fail++, console.log("FAIL 対照: 隣の家まで薄くしても、落ちない"));
  if (!/for \(const f of show\.front\)/.test(readFileSync(join(GAME, "scene.ts"), "utf8")) || !/for \(const f of x\.front\)/.test(readFileSync(join(GAME, "scene.ts"), "utf8"))) (fail++, console.log("FAIL 描き手が、見せ場で薄くする・戻す のどちらかをしていない"));
  console.log(`立つ所 ${rows.length} 行のうち、線（覆われる割合 0%）を外れた所 ${bad.length}・段の路地の名所（線の外）${KNOWN.size}`);
}
/* 対照: 直しを1つ外すと、狙った所だけが落ちる */
let ctlOk = 0;
for (const c of BREAKS) {
  if (only && c[0] !== only) continue;
  let got;
  try {
    const M = await build(c);
    await loadAlpha(drawn(M).rects);
    got = check(M).bad.map((r) => r.id);
  } catch (e) {
    fail++;
    console.log(`FAIL 対照 ${c[0]}: 組めない（${e.message}）`);
    continue;
  }
  const want = c[1];
  const same = got.length === want.length && want.every((id) => got.includes(id));
  if (only) {
    console.log(`対照 ${c[0]}: 落ちた所 ${got.join("・") || "なし"}`);
    process.exit(got.length ? 1 : 0);
  }
  if (same) ctlOk++;
  else {
    fail++;
    console.log(`FAIL 対照 ${c[0]}: 落ちるはず ${want.join("・")}／落ちた ${got.join("・") || "なし"}`);
  }
}
if (only) {
  console.log(`対照 ${only} は無い`);
  process.exit(2);
}
console.log(`対照 ${ctlOk}/${BREAKS.length} が狙った所だけを落とした`);
console.log(fail ? `FAIL ${fail}` : "ok");
process.exit(fail ? 1 : 0);
