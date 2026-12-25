/**
 * **Ver.4 の島の町のつくりが、歩いて見ておかしくないか**（あやと島ゲームの第3周の見回りで見つけた形の見張り）。
 *
 *   node site/selftest/gamev4_town_selftest.mjs
 *
 * - road  : 車道の端は、必ずほかの車道に付く（何も無い雪の中で丸く切れない）
 * - river : 橋と板の道のほかは、道の端が川の土手に乗らない
 * - block : 採集の置き物の絵が、石段と橋の板をふさがない
 * - lot   : 空き区画の立ち物・畝・植え込みに当たりが在り、駐車場には絵の車が2台以上止まる
 * - woods : 森と山の木に、リボンと電球の付いた木が混ざらない
 * - mill  : 粉ひきの置き物は主人公の背（60）の前後（扉の小さい小屋にしない）
 * - mat   : 戸口のマットは、絵の扉の前（`DOOR_DX4`）
 * - cliff : 岩の丘は歩けない
 *
 * 1項目ずつ、直す前の字に戻した写し（`BREAKS`）で赤くなるのを確かめる。
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const GAME = join(SITE, "components", "game");
/** [名前, 落ちるはずの項目, ファイル, もとの字, 直す前の字] */
const BREAKS = [
  ["bend", "road", "v4/island4.ts", "[5640, 2822], [5560, Y_SEA]]", "[5640, 2822], [5600, 2700]]"],
  ["turn", "road", "v4/island4.ts", "[5130, 1210],\n  [5148, 976],", "[5130, 1210],\n  [5140, 1080],"],
  ["bridge", "road", "v4/island4.ts", "[RING[0], [1682, 2250]", "[[1682, 2330], [1682, 2350]"],
  ["lane", "river", "v4/island4.ts", "[1110, 2470], [1150, 2578]]", "[1110, 2470], [1180, 2640]]"],
  ["steps", "block", "v4/island4.ts", '"tomato", [2682, 1491])', '"tomato", [2730, 1491])'],
  ["deck", "block", "v4/island4.ts", '"spice", [1552, 1219])', '"spice", [1639, 1219])'],
  ["mid", "block", "v4/island4.ts", '[3888, 1395], [3891, 1365]', '[3870, 1395], [3873, 1365]'],
  ["beds", "lot", "ground.ts", 'for (const b of lotBeds({ x0, y0, x1, y1 })) band(', "for (const b of [] as { x: number; y: number; w: number; h: number }[]) band("],
  ["cars", "lot", "ground.ts", "if (i % 2 === 0) at(VANS[", "if (i > 98) at(VANS["],
  ["summer", "lot", "ground.ts", 'at("tree-berry-snow", x0 + 22, y0 + 26);', 'at("tree-plum", x0 + 22, y0 + 26);'],
  ["unread", "lot", "firstArt.ts", '"parked-van-b", "parked-van-c"]', '"parked-van-c"]'],
  ["tinsel", "woods", "v4/island4.ts", 'const KINDS = ["tree-fir-plain",', 'const KINDS = ["tree-fir-snow",'],
  ["hut", "mill", "v4/town4.ts", "mill: [100, 62],", "mill: [100, 92],"],
  ["mat", "mat", "ground.ts", "(def.townRules ? h.stand[0] : h.x)", "h.x"],
  ["knoll", "cliff", "v4/island4.ts", "height: 90, blocks: true,", "height: 90, blocks: false,"],
];
const TS_SRC = Object.fromEntries([...new Set(BREAKS.map((b) => b[2]))].map((f) => [f, readFileSync(join(GAME, f), "utf8")]));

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
  const [L, A, G, I4, D, T4, K, F] = await Promise.all([js("layout.ts"), js("art.ts"), js("ground.ts"), js("v4/island4.ts"), js("v4/district.ts"), js("v4/town4.ts"), js("keepers.ts"), js("firstArt.ts")]);
  return { L, A, G, I4, D, T4, K, F };
}

const segD = (x, y, [ax, ay], [bx, by]) => {
  const l = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l));
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
};
const lineD = (x, y, pts) => Math.min(...pts.slice(1).map((b, i) => segD(x, y, pts[i], b)));
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

function problems({ L, A, G, I4, D, T4, F }) {
  const def = D.ISLAND4;
  const geo = L.makeGeo(def);
  const out = [];
  const bad = (leg, s) => out.push([leg, s]);
  /* road: 自分の端どうし（車回し）か、ほかの車道の帯の中 */
  const cars = def.paths.filter((p) => p.surface === "asphalt");
  for (const p of cars)
    for (const [e, o] of [[p.pts[0], p.pts[p.pts.length - 1]], [p.pts[p.pts.length - 1], p.pts[0]]]) {
      const loop = Math.hypot(e[0] - o[0], e[1] - o[1]) < 4;
      if (!loop && !cars.some((q) => q !== p && lineD(e[0], e[1], q.pts) < q.w * 0.3 + p.w * 0.15)) bad("road", `${p.id} の端 (${e}) がどの車道にも付いていない`);
    }
  /* river */
  const onBridge = (x, y) => def.bridges.some((b) => segD(x, y, b.ends[0], b.ends[1]) < b.walkW / 2 + 30 && b.dayOne);
  for (const p of def.paths) {
    if (p.surface === "boardwalk") continue;
    for (const [a, b] of [[p.pts[1], p.pts[0]], [p.pts[p.pts.length - 2], p.pts[p.pts.length - 1]]]) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      for (const s of [-0.7, 0, 0.7]) {
        /* 丸い端の、先と左右ななめ前 */
        const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        const c = Math.sqrt(1 - s * s);
        const x = b[0] + (ux * c - uy * s) * p.w * 0.45;
        const y = b[1] + (uy * c + ux * s) * p.w * 0.45;
        if (geo.inBank(x, y) && !onBridge(x, y)) bad("river", `${p.id} の端が川の土手に乗る (${Math.round(x)}, ${Math.round(y)})`);
      }
    }
  }
  /* block: 絵の幅 × 足元から奥へ 14 */
  const steps = def.paths.filter((p) => p.surface === "steps" || /^steps-/.test(p.id ?? "")).map((p) => [Math.min(...p.pts.map((q) => q[0])) - p.w / 2, Math.min(...p.pts.map((q) => q[1])), Math.max(...p.pts.map((q) => q[0])) + p.w / 2, Math.max(...p.pts.map((q) => q[1]))]);
  const decks = def.bridges.map((b) => [Math.min(b.ends[0][0], b.ends[1][0]), b.y - b.walkW / 2, Math.max(b.ends[0][0], b.ends[1][0]), b.y + b.walkW / 2]);
  for (const g of def.gatherSpots) {
    const [w] = T4.GATHER_SIZE[T4.gatherShape(g.ripe).shape] ?? [60, 50];
    const r = [g.x - w / 2, g.y - 14, g.x + w / 2, g.y];
    if ([...steps, ...decks].some((q) => hit(r, q))) bad("block", `${g.kind}:${g.spot}（${g.ripe}）が石段か橋の板をふさぐ`);
  }
  /* lot */
  const kinds = G.lotKinds(def);
  const props = G.lotProps(def);
  const blocks = G.lotBlocks(def);
  const covered = (site, x, y) => blocks.some((b) => b.site === site && Math.hypot(b.x - x, (b.y - y) * 2) < b.r + 14);
  for (const o of props) if (!covered(o.site, o.x, o.y)) bad("lot", `${o.site} の ${o.art} に当たりが無い`);
  /* 読む並びに無い絵は、置かれずに当たりだけが残る（見えない壁） */
  for (const k of new Set(props.map((o) => o.art))) if (k.startsWith("tree-") && !/-(snow|plain|lights|winter|bare)$/.test(k)) bad("lot", `${k} は夏の葉の木（雪の地面に立てない。VU-51）`);
  const reads = new Set(F.firstArts(def).map((x) => x.src));
  for (const k of new Set(props.map((o) => o.art))) if (!reads.has(A.ART[k]?.src)) bad("lot", `${k} の絵を、描き手がはじめに読まない`);
  for (const [id, kind] of kinds) {
    const mine = blocks.filter((b) => b.site === id);
    if (kind === "garden" && mine.length < props.filter((o) => o.site === id).length + 5) bad("lot", `${id} の畝の上を歩ける`);
    if (kind === "parking") {
      const vans = props.filter((o) => o.site === id && o.art.startsWith("parked-van"));
      if (vans.length < 2 || vans.some((o) => !A.ART[o.art]?.src || A.ART[o.art].provisional)) bad("lot", `${id} の駐車場に絵の車が無い`);
    }
  }
  /* woods */
  for (const o of def.decor) if (["woods", "mountain-firs"].includes(o.zone) && (/-lights$/.test(o.art) || o.art === "tree-fir-snow")) { bad("woods", `森に飾り付きの木 ${o.art} (${o.x}, ${o.y})`); break; }
  /* mill */
  if (T4.GATHER_SIZE.mill[1] > 70) bad("mill", `粉ひきの背 ${T4.GATHER_SIZE.mill[1]}`);
  /* mat */
  for (const h of [...Object.values(def.town), def.recipe, def.store, def.petShop]) {
    const want = h.x + (I4.DOOR_DX4[h.art] ?? 0);
    if (Math.abs(G.doorMatX(def, h) - want) > 13) bad("mat", `${h.art} のマットが扉から ${Math.round(G.doorMatX(def, h) - want)} ずれる`);
  }
  /* cliff */
  for (const h of def.hills) {
    if (!/^rock-/.test(h.kind)) continue;
    const cx = h.poly.reduce((s, q) => s + q[0], 0) / h.poly.length;
    const cy = h.poly.reduce((s, q) => s + q[1], 0) / h.poly.length;
    if (!geo.inCliff(cx, cy)) bad("cliff", `${h.id} の岩の上を歩ける`);
  }
  return out;
}

let fail = 0;
const real = problems(await build(null));
for (const [leg, s] of real) console.log(`✕ ${leg}: ${s}`);
fail += real.length;
for (const c of BREAKS) {
  const legs = new Set(problems(await build(c)).map(([l]) => l));
  const ok = legs.has(c[1]);
  if (!ok) fail++;
  console.log(`${ok ? "ok  " : "✕ "} 対照 ${c[0]} → ${c[1]}${ok ? " が赤くなる" : ` が赤くならない（${[...legs]}）`}`);
}
console.log(fail ? `✕ 落ちた ${fail}` : "町のつくり: 8項目・対照つきで通った");
process.exit(fail ? 1 : 0);
