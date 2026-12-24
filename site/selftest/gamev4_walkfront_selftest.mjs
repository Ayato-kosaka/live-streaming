/**
 * **スティックで歩いて、何もない所で止まらないか・着いた所で、案内している物のボタンが出るか**の確かめ（Ver.4 の島）。
 *
 *     node site/selftest/gamev4_walkfront_selftest.mjs
 *     BREAK=bulge node site/selftest/gamev4_walkfront_selftest.mjs   # 守りを1つ外した形で回す → 1
 *
 * ## なぜ要るか（レビュー 2026-12-23・記録 #425）
 *
 * 建物の当たりの円が足元の矩形より手前へ 28 ふくらみ、正面に沿って斜めに歩くと、ふくらみと矩形の角に挟まって止まった
 * （76 棟のうち 68 棟の前）。木や立て札の真正面でも 201 の升で止まった。自動で歩くと、レシピ屋のとなりのトマトの畑の
 * 手前で止まり、近いほうのレシピ屋のボタンが出て、物語が進まなかった。
 *
 * ## 何を見ているか（足は4本）
 *
 *  1. front  建物の正面を、壁へ 0〜45° に倒して端から端まで歩いて、途中で止まらない
 *  2. thin   歩ける升のどこから8方向のどれへ歩いても、すぐ向こうが空いている物（木・立て札）の前で止まらない
 *  3. led    案内の行き先が届く所では、決めるボタンの的がその行き先（遊び場・採集の点の全部の組。自動で歩いて着く所からも、
 *            スティックで手前 48 まで寄った所からも）。ほかの店の扉の真ん前では、その店
 *  4. scene  描き手がこの2つ（`walkStep`・`pickSpot`）を使っていて、自動の歩きを立つ所まで歩き切ってから止める
 *
 * ## 対照
 *
 * - `bulge` 建物の円を、前のとおり正面へふくらませ、抜け道も探さない → front が落ちる
 * - `noway` 抜け道を探さない → thin が落ちる
 * - `near`  的を近さだけで選ぶ → led が落ちる
 */
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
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
const imp = (rel) => import(pathToFileURL(join(GAME, rel)).href);
const LAY = await imp("layout.ts");
const ARTS = await imp("art.ts");
const T4 = await imp("v4/town4.ts");
const KEEP = await imp("keepers.ts");
const def = (await imp("v4/district.ts")).ISLAND4;
const SCENE = readFileSync(join(GAME, "scene.ts"), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");

const STOP = 48;
const DT = 1 / 60;
const WALK = LAY.WALK_SPEED;

/** 描き手と同じ、通れない円。`built` は名所がみな建った島 */
function world(built, bulge) {
  const geo = LAY.makeGeo(def);
  if (built) geo.setOpen(Object.fromEntries(geo.sites.map((x) => [x.id, true])));
  else for (const f of geo.feet) if (f.id.startsWith("plot:")) f.r = [0, 0, 0, 0];
  const obs = [...(def.blocks ?? [])];
  const houses = [
    ...Object.values(def.town),
    def.recipe,
    def.wardrobe,
    def.petShop,
    def.store,
    ...LAY.newFacilities(def).filter(([, h]) => ARTS.hasGameArt(h.art)).map(([, h]) => h),
    ...(def.homes ?? []),
  ].filter(Boolean);
  for (const h of houses) {
    if (bulge) {
      const r = Math.min(72, h.footprint.w * 0.46);
      obs.push({ x: h.x, y: h.y - 8, r });
      if (h.footprint.d > 50) obs.push({ x: h.x, y: h.y - h.footprint.d / 2, r });
    } else obs.push(...LAY.footRounds(h.x, h.y, h.footprint.w, h.footprint.d));
    if (h.prop && h.prop.sprite !== "@antenna") obs.push({ x: h.x + h.prop.dx, y: h.y + h.prop.dy - 2, r: 12 });
  }
  for (const g of def.gatherSpots ?? []) {
    const { shape } = T4.gatherShape(g.ripe);
    const [fw] = T4.GATHER_SIZE[shape] ?? [60, 50];
    if (g.group === "mill" || g.group === "hive") obs.push({ x: g.x, y: g.y - 8, r: Math.round(fw * 0.3) });
    if (g.group === "garden" || g.group === "field") obs.push({ x: g.x, y: g.y - 14, r: Math.round(fw * 0.36) });
  }
  for (const d of def.decor) {
    if (d.r) obs.push({ x: d.x, y: d.y, r: d.r });
    for (const px of def.posts?.[d.art] ?? []) obs.push({ x: d.x + (d.flip ? -px : px), y: d.y - 4, r: 9 });
  }
  const cp = def.centerpiece;
  if (cp?.r) obs.push({ x: cp.x, y: cp.y, r: cp.r });
  const M = def.market;
  if (M.sign) obs.push({ x: M.sign[0], y: M.sign[1], r: 8 });
  for (const p of geo.sites) {
    if (p.bridge) continue;
    obs.push({ x: p.sign?.[0] ?? p.x + Math.min(82, p.w / 2 + 16), y: p.sign?.[1] ?? p.y + 10, r: 8 });
    const r = Math.min(64, p.w * 0.42, p.d);
    if (built) obs.push({ x: p.x, y: p.y - r / 2, r });
  }
  for (const { at } of KEEP.keepersOn(def)) obs.push({ x: at[0], y: at[1] - 2, r: 10 });
  /* 升ごとに近い円だけ見る（島じゅうを歩くので） */
  const B = 160;
  const bins = new Map();
  for (const o of obs)
    for (let i = Math.floor((o.x - o.r - B) / B); i <= Math.floor((o.x + o.r + B) / B); i++)
      for (let j = Math.floor((o.y - o.r - B) / B); j <= Math.floor((o.y + o.r + B) / B); j++) {
        const k = `${i},${j}`;
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(o);
      }
  const near = (x, y) => bins.get(`${Math.floor(x / B)},${Math.floor(y / B)}`) ?? [];
  const clear = (x, y) => geo.walkable(x, y) && near(x, y).every((o) => Math.hypot(x - o.x, (y - o.y) * 2) >= o.r - 1e-6);
  const go = (x, y, dx, dy, sec, way = true) => {
    for (let t = 0; t < sec; t += DT) {
      const p = LAY.walkStep(x, y, dx, dy, WALK * DT, near(x, y), geo.walkable, way);
      x = p.x;
      y = p.y;
    }
    return [x, y];
  };
  return { geo, obs, near, clear, go };
}

const RUN = { bulge: false, way: true, pick: LAY.pickSpot };
function check(run = RUN) {
  const bad = {};
  const say = (leg, why) => (bad[leg] ??= []).push(why);
  let fronts = 0;
  for (const built of [false, true]) {
    const W = world(built, run.bulge);
    const plain = run.bulge ? world(built, false) : W;
    for (const f of W.geo.feet) {
      const [l, t, r, b] = f.r;
      if (f.plot || f.id === "farm" || r - l <= 40 || b - t <= 8) continue;
      let open = true;
      /* 正面に植え込みや立て札が置いてある建物は、壁に沿っては抜けられない（回って歩く）ので見ない */
      for (let x = l; x <= r; x += 8) for (let y = b + 3; y <= b + 44; y += 8) if (!plain.clear(x, y)) open = false;
      if (!open) continue;
      for (const s of [-1, 1])
        for (const deg of [0, 5, 10, 15, 20, 30, 45]) {
          const x0 = s < 0 ? r - 4 : l + 4;
          const y0 = b + 3;
          if (!W.clear(x0, y0)) continue;
          fronts++;
          const a = (deg * Math.PI) / 180;
          const need = r - l - 8;
          const [x1] = W.go(x0, y0, s * Math.cos(a), -Math.sin(a), (need + 60) / WALK / Math.cos(a) + 3, run.way);
          if ((x1 - x0) * s < need) say("front", `${f.id} の正面を ${s < 0 ? "左" : "右"}へ ${deg}° で歩くと ${Math.round((x1 - x0) * s)}/${Math.round(need)} で止まる`);
        }
    }
    /* 薄い物の前: 歩いても進まず、その向きの 48 の内から先が空いている升 */
    const D = Math.SQRT1_2;
    const DIRS = [[1, 0], [D, D], [0, 1], [-D, D], [-1, 0], [-D, -D], [0, -1], [D, -D]];
    let thin = 0;
    let first = "";
    for (let y = 4; y < def.world.h; y += 8)
      for (let x = 4; x < def.world.w; x += 8) {
        if (!W.clear(x, y)) continue;
        for (const [dx, dy] of DIRS) {
          if (W.clear(x + dx * 4, y + dy * 4)) continue;
          let way = false;
          for (let t = 8; t <= 44 && !way; t += 4) way = [0, 8, 16, 24, 32].every((k) => W.clear(x + dx * (t + k), y + dy * (t + k)));
          if (!way) continue;
          /* 円が並んだ垣根（2つ以上に同時に触れる所）は壁。回り込む先が遠い */
          if (W.near(x, y).filter((o) => Math.hypot(x - o.x, (y - o.y) * 2) < o.r + 10).length > 1) continue;
          /* 岸・崖・壁と物のあいだの、体の入らないすきま */
          if ([-6, 6].some((k) => !W.geo.walkable(x - dy * k + dx * 4, y + dx * k + dy * 4))) continue;
          const [a, b] = W.go(x, y, dx, dy, 0.5, run.way);
          if (Math.hypot(a - x, b - y) < 3) {
            thin++;
            if (process.env.SHOW) console.log(built, x, y, dx.toFixed(2), dy.toFixed(2), W.near(x, y).filter((o) => Math.hypot(x - o.x, (y - o.y) * 2) < o.r + 40));
            first ||= `(${x},${y}) → (${dx.toFixed(1)},${dy.toFixed(1)})`;
          }
        }
      }
    if (thin) say("thin", `${built ? "みな建った島" : "空いた島"}で、すぐ向こうが空いているのに止まる所が ${thin}（${first}）`);
  }

  /* 決めるボタンの的 */
  const geo = LAY.makeGeo(def);
  const spots = [
    ...geo.spots.map((s) => ({ id: s.id, at: [s.x, s.y], reach: s.kind === "kitchen" ? LAY.REACH_KITCHEN : LAY.REACH })),
    ...LAY.newFacilities(def).map(([id, h]) => ({ id, at: h.stand, reach: LAY.REACH })),
    ...(def.gatherSpots ?? []).map((g, i) => ({ id: `g:${g.group}:${i}`, at: g.at, reach: LAY.REACH })),
  ].filter((s, i, a) => s.id !== "farm" && a.findIndex((x) => x.id === s.id) === i);
  const at = (x, y, goal) =>
    run.pick(
      spots
        .map((s) => ({ id: s.id, q: Math.hypot(x - s.at[0], (y - s.at[1]) * 1.4) / s.reach, led: !!goal && (s === goal || Math.hypot(s.at[0] - goal.at[0], s.at[1] - goal.at[1]) < 6) }))
        .filter((c) => c.q < 1),
    );
  let pairs = 0;
  for (const g of spots) {
    /* 立つ所の近くに、ほかの遊び場が在る組だけ */
    if (!spots.some((s) => s !== g && Math.hypot(s.at[0] - g.at[0], s.at[1] - g.at[1]) < s.reach + STOP)) continue;
    pairs++;
    const from = [[0, 0]];
    for (let k = 0; k < 16; k++) from.push([Math.cos((k / 16) * Math.PI * 2) * STOP, (Math.sin((k / 16) * Math.PI * 2) * STOP) / 1.4]);
    for (const [ox, oy] of from) {
      const p = at(g.at[0] + ox, g.at[1] + oy, g);
      if (!p?.led && !(p && p.q < 0.12)) {
        say("led", `${g.id} へ案内しているのに、(${Math.round(ox)},${Math.round(oy)}) では「${p?.id ?? "なし"}」のボタンが出る`);
        break;
      }
    }
    for (const s of spots) {
      if (s === g || Math.hypot(s.at[0] - g.at[0], s.at[1] - g.at[1]) < 20) continue;
      const p = at(s.at[0], s.at[1], g);
      if (p && p.id !== s.id && Math.hypot(...spots.find((x) => x.id === p.id).at.map((v, i) => v - s.at[i])) > 6) say("led", `${g.id} へ案内しているあいだ、${s.id} の扉の前で「${p.id}」のボタンが出る`);
    }
  }

  const s = strip(SCENE);
  if (!/walkStep\(me\.x, me\.y, dx, dy, step, obstacles, walkable, !me\.target\)/.test(s)) say("scene", "描き手が walkStep で歩いていない");
  if (!/pickSpot\(all\)/.test(s)) say("scene", "描き手が pickSpot で的を選んでいない");
  if (!/footRounds\(/.test(s) || /footprint\.w \* 0\.46/.test(s)) say("scene", "描き手の建物の円が footRounds ではない");
  if (!/const going = autoRoute && !!me\.target;\s*if \(!going && Math\.hypot/.test(s)) say("scene", "自動の歩きが、立つ所まで歩き切る前に止まる");
  return { bad, fronts, pairs };
}

const CTRL = {
  bulge: [{ ...RUN, bulge: true, way: false }, "front"],
  noway: [{ ...RUN, way: false }, "thin"],
  near: [{ ...RUN, pick: (l) => l.reduce((a, b) => (!a || b.q < a.q ? b : a), null) }, "led"],
};
const only = process.env.BREAK;
if (only) {
  const { bad } = check(CTRL[only][0]);
  for (const [leg, why] of Object.entries(bad)) console.log(`NG ${leg}: ${why.length} 件。${why[0]}`);
  process.exit(Object.keys(bad).length ? 1 : 0);
}
const { bad, fronts, pairs } = check();
let ng = 0;
for (const [leg, why] of Object.entries(bad)) {
  ng++;
  console.log(`NG ${leg}: ${why.length} 件`);
  for (const w of why.slice(0, 12)) console.log(`   ${w}`);
}
for (const [name, [run, leg]] of Object.entries(CTRL)) {
  const r = check(run).bad;
  if (!r[leg]) {
    ng++;
    console.log(`NG 対照 ${name}: ${leg} が落ちない`);
  }
}
console.log(ng ? `不合格 ${ng}` : `合格（正面を歩く ${fronts} 通り・ほかの遊び場が近い的 ${pairs}。対照 ${Object.keys(CTRL).length} 本）`);
process.exit(ng ? 1 : 0);
