/**
 * 島のゲーム機能の**定義と地形の確かめ**（作り直し 0053・interaction.md 7.1）。島の定義（`islands/balkans.ts`）と
 * 地形の組み立て（`layout.ts` の `makeGeo`）を、作り直しの並び（`layout.json`）と突き合わせて、表を出す。
 *
 *   node tools/sprites/gamedef.mjs --layout <layout.json>            # 表を出す。落ちた行があれば終了コード 1
 *   node tools/sprites/gamedef.mjs --layout <layout.json> --decor    # 飾りを区ごとに置き直し、balkans.ts の間に書く
 *
 * 描き手も書き出しも要らない（TS をそのまま読む。Node 22 の型の取り除き）。長いログは出さない。
 * `layout.json` はリポジトリの外（作り直しの並びの成果物）にあるので、道を渡す。渡さなければ終了コード 2。
 *
 * ## 見るもの（interaction.md 7.1 の受け入れの行と同じ順）
 *
 * 1. **数と座標が `layout.json` と同じか**（家・遊びの場所・予定地・空き地・橋・川の点・道・丘・斜面・面・かまどの輪）
 * 2. **降り立つ点から歩いて着くか**（A*。升は `layout.ts` の `CELL`、当たりは描き手と同じ式で飾り・柱・かまど・ツリー）。
 *    歩く秒を `layout.json walk.fromSpawnSec` と比べる。`layout.json` は道の網の上の最短で数えた秒なので、
 *    ±15% は**道の網だけを歩く A*** で比べる（写し間違いの確かめ）。雪の野も歩ける島の上の最短は近道のぶん
 *    短く出てよく、+15% より長く出たら落とす（道がふさがっている印）
 * 3. **石の橋が建つ前は y 880 で川を渡れない・建つと市場が近くなる**
 * 4. **川の上は橋の板の外では歩けない**（中心線の上を 10 単位ごと）
 * 5. **飾りの数が区ごとに `decorZones` と同じ・足元が道の歩ける幅・川・家と予定地の足元・橋に乗らない**
 * 6. **着せ替えの家が広場から 5 秒以内**（decisions2 1-7）
 * 7. **島の畑**（決定の記録 0066）: 柵の外形が雪の野の上で、崖・川・道・家と予定地と空き地の足元に掛からない／門の前が歩ける／
 *    置き場の数が `FIELDS` と同じ／門の前から市場 2.5 秒・広場 5 秒の内／南の帯に背 40 を越える飾りが無い。
 *    対照: 柵の外形を 1 単位北へずらした定義（砂浜に掛かる）で1行目が落ちることも見る
 *
 * 飾りを置き直す（`--decor`）ときは、区ごとの決まり（`decorZones[].rule`）を下の `ZONES` の形で持ち、種つきで置く。
 * 同じ定義からは毎回同じ座標になる。置き直したら、もう一度この道具で表を見る。
 */

import { readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { repoRoot } from "./repo.mjs";

process.removeAllListeners("warning");
const ROOT = repoRoot();
const SITE = join(ROOT, "site");
const args = process.argv.slice(2);
const opt = (k) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : null;
};
const LAYOUT = opt("--layout") || process.env.GAMEDEF_LAYOUT;
if (!LAYOUT) {
  console.error("layout.json の道を --layout で渡す（作り直しの並びの成果物。リポジトリの外にある）");
  process.exit(2);
}
const L = JSON.parse(readFileSync(LAYOUT, "utf8"));

/* `@/…` と拡張子の無い import を、site/ の .ts に向ける（Next の tsconfig の paths と同じ） */
register(
  "data:text/javascript," +
    encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
/* site の .ts は JSON（art.json・sprites.json）を属性なしで読む。Next は通すが Node は type: json を求めるので、ここで足す */
const json = (r, ctx) => (r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { return json(await next(spec + ext, ctx), ctx); } catch {} }
    throw e;
  }
}`),
);
const BAL_FILE = join(SITE, "components/game/islands/balkans.ts");
const { BALKANS: DEF, DECOR_R } = await import(pathToFileURL(BAL_FILE).href);
const { makeGeo, polyDist, CELL, WALK_SPEED } = await import(pathToFileURL(join(SITE, "components/game/layout.ts")).href);
const { KEEPERS } = await import(pathToFileURL(join(SITE, "components/game/keepers.ts")).href);
const { artSize } = await import(pathToFileURL(join(SITE, "components/game/art.ts")).href);
const { FIELDS } = await import(pathToFileURL(join(SITE, "content/game.ts")).href);
/**
 * `layout.json` の後に、決定の記録で足した道（並びの成果物には無い）。「数 / 道」の突き合わせからは外し、表の数に名前を出す
 */
const ADDED_PATHS = { "farm-lane": "0066" };
/**
 * 畑の南の帯（丘の斜面。決定の記録 0066 段2）: 柵の手前の列を隠さないよう、背 40 を越える飾りを置かない。
 * 柵の外形から西へ 20・東へ 14・南へ 68 の帯（x 600〜860・y 492〜560）
 */
const FARM_SOUTH = DEF.farm ? [DEF.farm.box[0] - 20, DEF.farm.box[3], DEF.farm.box[2] + 14, DEF.farm.box[3] + 68] : null;
const FARM_TALL = 40;

let bad = 0;
const rows = [];
/** 表の1行。ok が false の行を数える */
function row(group, name, ok, detail) {
  rows.push({ group, name, ok, detail });
  if (!ok) bad++;
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ------------------------------------------------------------ 飾りを置き直す（--decor） */

/** 種つきの乱数（区ごとに種を変えて、区を足しても他の区の座標が動かないように） */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}
const segDist = (x, y, [ax, ay], [bx, by]) => polyDist(x, y, [[ax, ay], [bx, by]]);
const inRect = (x, y, r, pad = 0) => x > r[0] - pad && x < r[2] + pad && y > r[1] - pad && y < r[3] + pad;
const footRect = (s, d = s.d ?? s.footprint?.d, w = s.w ?? s.footprint?.w) => [s.x - w / 2, s.y - d, s.x + w / 2, s.y];

/**
 * 区の決まり（`layout.json decorZones[].rule` を、置きかたの形にしたもの）。
 * area: 楕円 / 道 / 丘 / 川 / 浜。clusters: 塊の中心と広がり（木を塊で置く区）。where: 区だけの追加の決まり
 */
function zonePlans(geo) {
  const sq = DEF.square;
  const town = Object.values(DEF.town);
  const pathById = (id) => DEF.paths.find((p) => p.id === id);
  const behindHouse = (x, y, r) =>
    town.some((h) => {
      const f = footRect(h);
      const near = x > f[0] - 70 && x < f[2] + 70 && y > f[1] - 80 && y < f[3] + 10;
      const front = y > h.y - 6 && Math.abs(x - h.x) < h.footprint.w / 2 + 14;
      return near && !front;
    });
  return {
    "town-square": {
      where: (x, y, r, art) => art === "lamp-gas-snow" || ((x - sq.x) / (sq.rx - r)) ** 2 + ((y - sq.y) / (sq.ry - r)) ** 2 < 1,
      /* 街灯は道の口の両わきだけ（南の通りと西の通り。左右をずらして対称にしない） */
      fixed: {
        "lamp-gas-snow": [
          [1386, 1050],
          [1466, 1058],
          [1262, 838],
          [1270, 924],
        ],
      },
    },
    "town-edges": {
      where: (x, y, r) => ((x - sq.x) / (sq.rx + 18)) ** 2 + ((y - sq.y) / (sq.ry + 16)) ** 2 > 1 && behindHouse(x, y, r),
    },
    boulevard: { path: ["boulevard"], step: [72, 88], sideAlt: true },
    bazaar: {
      /* 屋台は layout.json の置き場そのまま（傘の通りの北側。通りとカメラの両方を向く） */
      fixed: {
        "market-stall-veg": [DEF.market.stalls[0]],
        "market-stall-dairy-honey": [DEF.market.stalls[1]],
        "market-stall-bakery": [DEF.market.stalls[2]],
      },
      force: true,
      /* 通りの幅 90 の外に置くので、区の楕円（160×70）より縦に広く探す */
      area: { x: 790, y: 860, rx: 175, ry: 105 },
      /* 北側は屋台の裏に吊り棚・敷物・巣箱、南側は低い壺だけ（通りを隠さない） */
      where: (x, y, r, art) =>
        art === "string-lights-warm" ? y < DEF.market.y - 40 : art === "pottery-stack" ? y > DEF.market.y + 20 : y < DEF.market.y,
    },
    "kitchen-courtyard": {
      fixed: {
        /* ぶどう棚は北の回廊のまん中の口（柱は回廊の足元の端に立つ） */
        "pergola-winter": [[DEF.kitchen.gate[0], 978]],
        /* 井戸は中庭のまん中の北（立つ所 y 1118 の前を空ける） */
        "courtyard-well": [[DEF.kitchen.x, 1066]],
      },
      forceArt: ["pergola-winter"],
      where: (x, y, r) => ((x - DEF.kitchen.x) / (DEF.kitchen.rx - r - 4)) ** 2 + ((y - DEF.kitchen.y) / (DEF.kitchen.ry - r - 4)) ** 2 < 1,
    },
    /* 劇場の庭は小道（幅 40）と劇場の前・噴水で埋まるので、楕円の少し外まで探す */
    "theatre-garden": { area: { x: 1140, y: 1490, rx: 190, ry: 76 } },
    "waterfront-park": {
      clusters: { "tree-birch-snow": [[1548, 1404, 30], [1722, 1398, 30]] },
      where: (x, y) => !inRect(x, y, footRect(DEF.plotSites.find((p) => p.id === "ferris-wheel")), 40),
    },
    riverbanks: { river: true },
    "north-mountain": {
      hill: "north-mountain",
      clusters: { "tree-fir-snow": [[1120, 405, 55], [1520, 385, 60], [1960, 380, 55]], "rock-snow-a/b": [[1300, 260, 80], [1780, 280, 80], [1560, 320, 60]] },
    },
    /* 畑の南の帯には背の高い物を置かない（柵の手前の列を隠す。決定の記録 0066 段2）。区ごとの数は変えない */
    "fortress-knoll": {
      hill: "fortress-knoll",
      where: (x, y, r, art) => !(FARM_SOUTH && inRect(x, y, FARM_SOUTH) && (artSize(art)?.h ?? 0) > FARM_TALL),
    },
    "east-hill-meadow": {
      hill: "east-hill",
      /* 白樺は塊で 5・4・3 本。見晴らしの道の南の斜面に（空き地 R08・R09 の上は空ける） */
      clusters: { "tree-birch-snow": [[2050, 752, 24], [2190, 758, 26], [2300, 702, 22]] },
      clusterSizes: { "tree-birch-snow": [5, 4, 3] },
      where: (x, y, r) => !["R08", "R09"].some((id) => inRect(x, y, footRect(DEF.reservedSites.find((s) => s.id === id)), r + 16)),
    },
    "west-bank-fields": {
      /* 市場とハンの裏（中庭の楕円の外）。冒険の入口の門の前と桟橋は空ける */
      where: (x, y) => {
        const k = DEF.kitchen;
        const outHan = ((x - k.x) / (k.rx + 24)) ** 2 + ((y - k.y) / (k.ry + 24)) ** 2 > 1;
        const clearErrand = Math.hypot(x - DEF.errand.stand[0], y - DEF.errand.stand[1]) > 110 && Math.hypot(x - DEF.errand.x, y - DEF.errand.y) > 100;
        return outHan && clearErrand;
      },
    },
    "east-woods": {},
    "street-lights": { paths: ["west-street", "south-street", "lower-street", "market-lane", "wb-riverside"] },
    coast: { coast: true },
    _paths: pathById,
  };
}

/** 木の絵の背と幅（ワールド単位。`art.ts` の WINTER の表と同じ）。梢が川の上に掛かるかを見る */
const CROWN = {
  "tree-fir-snow": { h: 110, w: 70 },
  "tree-fir-lights": { h: 110, w: 70 },
  "tree-birch-snow": { h: 120, w: 56 },
  "tree-poplar-winter": { h: 150, w: 40 },
  "tree-linden-lights": { h: 120, w: 90 },
  "tree-walnut-bare": { h: 130, w: 120 },
};

function placeDecor(geo) {
  const plans = zonePlans(geo);
  const placed = [];
  const blockers = [];
  const town = Object.values(DEF.town);
  const sites = [...DEF.plotSites, ...DEF.reservedSites, ...DEF.overflowZones.flatMap((z) => (z.lot ? [z.lot] : []))];
  /* 売店とペット屋も建物（足元と戸口の前に飾りを置かない。前は外れていて、売店の戸口の前に吊り棚と巣箱が立った） */
  const buildings = [...town, DEF.recipe, ...[DEF.wardrobe, DEF.store, DEF.petShop].filter(Boolean)];
  const tallLots = sites.filter((s) => s.w >= 180 && !DEF.plotSites.includes(s));
  const feet = [
    ...buildings.map((h) => footRect(h)),
    ...sites.map((s) => footRect(s)),
    ...(DEF.kitchen.colonnade ?? []).map((c) => c.foot),
    /* 冒険の入口の門（足元 120×40）と、市場の傘の通り */
    footRect({ x: DEF.errand.x, y: DEF.errand.y, w: 120, d: 40 }),
    /* 島の畑の柵の中（決定の記録 0066） */
    ...(DEF.farm ? [DEF.farm.box] : []),
  ];
  const fronts = [...buildings.map((h) => [h, h.footprint.w]), ...sites.map((s) => [s, s.w])].map(([s, w]) => [
    s.x - Math.max(40, w * 0.32),
    s.y,
    s.x + Math.max(40, w * 0.32),
    s.y + 48,
  ]);
  /* 施設の主（フレッド・ネクストレベルニキ）の立つ所も空ける（売店の戸口の脇に敷物が重なった） */
  const keeperAt = KEEPERS.flatMap((k) => {
    const h = k.at === "recipe" ? DEF.recipe : DEF.store;
    return h ? [[h.stand[0] + k.dx, h.stand[1] + k.dy]] : [];
  });
  const stands = [...geo.spots.map((s) => [s.x, s.y]), DEF.kitchen.gate, ...keeperAt];
  const stoves = Object.values(geo.stoveAt);
  const cp = DEF.centerpiece;
  const blocksHill = DEF.hills.filter((h) => h.blocks);
  const postsOf = (art, x, y, flip) => (DEF.posts[art] ?? []).map((px) => [x + (flip ? -px : px), y - 4]);

  function fits(zone, plan, art, x, y, flip) {
    const r = DECOR_R[art] ?? 0;
    const posts = postsOf(art, x, y, flip);
    const feetPts = posts.length ? posts : [[x, y]];
    const fr = posts.length ? 9 : r;
    /* 陸（浜の区は砂の帯の上だけ） */
    if (plan.coast) {
      if (!geo.onLand(x, y, 6) || geo.onLand(x, y, DEF.sand - 8)) return false;
    } else if (!geo.onLand(x, y, DEF.sand * 0.6 + r * 0.5)) return false;
    /* 水と土手 */
    for (const [px, py] of feetPts) {
      if (geo.inBank(px, py)) return false;
      const rd = geo.riverDist(px, py);
      if (rd.d < rd.w / 2 + (DEF.river?.bank ?? 0) + fr * 0.6) return false;
    }
    if (DEF.pond && ((x - DEF.pond.x) / (DEF.pond.rx + r + 6)) ** 2 + ((y - DEF.pond.y) / (DEF.pond.ry + r * 0.6 + 4)) ** 2 < 1) return false;
    const hs = DEF.hotSpring;
    if (hs && Math.hypot(x - hs.x, (y - hs.y) * 1.4) < hs.r + r + 10) return false;
    /* 崖の丘は、その丘の区だけ。城の丘は頂と坂道を避けて斜面だけ */
    for (const h of blocksHill) {
      const inside = inPoly(x, y, h.poly);
      if (plan.hill === h.id) {
        if (!inside) return false;
        if (h.open?.top && inPoly(x, y, h.open.top)) return false;
      } else if (inside) return false;
    }
    if (plan.hill && !blocksHill.some((h) => h.id === plan.hill)) {
      const h = DEF.hills.find((q) => q.id === plan.hill);
      if (!inPoly(x, y, h.poly)) return false;
    }
    /* 大きな名所の区画（幅 180 以上の空き地）の絵のうしろ。置いても絵に隠れる（浜の大きなクリスマスマーケット） */
    for (const s of tallLots) if (Math.abs(x - s.x) < s.w * 0.7 && y < s.y && y > s.y - (s.hMax ?? s.h ?? 0) * 0.8) return false;
    /* 家・予定地・空き地の足元と戸口の前 */
    for (const f of feet) for (const [px, py] of feetPts) if (inRect(px, py, f, fr + 6)) return false;
    for (const f of fronts) if (inRect(x, y, f, 2)) return false;
    /* 道の歩ける幅（柱のある物は柱で見る）と桟橋。店の戸口の石畳の口（aprons）も空ける */
    for (const p of [...DEF.paths, ...(DEF.aprons ?? [])]) for (const [px, py] of feetPts) if (polyDist(px, py, p.pts) < p.w / 2 + fr + 4) return false;
    const pier = DEF.errand.pier;
    if (segDist(x, y, pier.from, pier.to) < pier.w / 2 + r + 6) return false;
    /* 橋（川の区は橋のたもと 40 単位を空ける） */
    for (const b of geo.bridges) {
      const d = segDist(x, y, b.ends[0], b.ends[1]);
      if (d < b.artW / 2 + r + 8) return false;
      if (plan.river && Math.min(...b.ends.map(([ex, ey]) => Math.hypot(x - ex, y - ey))) < 40 + r) return false;
    }
    /* 立つ所・降り立つ点・ツリーの輪・かまど */
    for (const [sx, sy] of stands) if (Math.hypot(x - sx, y - sy) < r + 26) return false;
    /*
     * 背の高い木は、絵の幹から梢までが川の上に掛からない所だけ（足元が岸でも、川が斜めに流れる所では梢が水の上に
     * 立って見えた。近景・川べりの糸杉。第4周の見残し）
     */
    const crown = CROWN[art];
    if (crown) {
      for (let t = crown.h * 0.25; t <= crown.h * 0.95; t += 12)
        for (const dx of [-crown.w * 0.3, 0, crown.w * 0.3]) {
          const rd = geo.riverDist(x + dx, y - t);
          if (rd.d < rd.w / 2 + 4) return false;
        }
    }
    if (Math.hypot(x - DEF.spawn.x, y - DEF.spawn.y) < 60 + r) return false;
    if (cp && Math.hypot(x - cp.x, y - cp.y) < 90 + r) return false;
    for (const s of stoves) if (Math.hypot(x - s.x, y - s.y) < 30 + r + 6) return false;
    /* ほかの飾りと重ならない（木の塊は詰めてよい） */
    const gap = plan.clusters?.[art] ? 2 : 8;
    for (const o of [...placed, ...blockers]) {
      /* ガス灯どうしは 80 単位あける（並んで2本に見えた。かまどの広場・川べりの通り） */
      if (art === "lamp-gas-snow" && o.art === art && Math.hypot(x - o.x, y - o.y) < 80) return false;
      /* 電球の綱どうしは 100 単位あける（城の丘へ上る道の口に3本が重なった） */
      if (art === "string-lights-warm" && o.art === art && Math.hypot(x - o.x, y - o.y) < 100) return false;
      const ro = o.r ?? DECOR_R[o.art] ?? 0;
      if (Math.hypot(x - o.x, (y - o.y) * 1.4) < Math.max(10, r + ro + gap)) return false;
    }
    if (plan.where && !plan.where(x, y, r, art)) return false;
    return true;
  }

  /* 単独の置き物（区の数に入らない。interaction.md 6.5） */
  const singles = [
    ["garden-fountain", ...L.terrain.plazas.theatreGarden.fountain],
    ["spring-tap", ...L.terrain.hotSpring.tap],
    ["adventure-signpost", 410, 1066],
  ];
  for (const [art, x, y] of singles) blockers.push({ art, x, y });
  const out = singles.map(([art, x, y]) => ["props", art, x, y, 0]);

  for (const z of L.decorZones) {
    const plan = plans[z.zone];
    if (!plan) throw new Error(`区の決まりが無い: ${z.zone}`);
    const r = rng(hash(z.zone));
    /* 塊で置く物を先に、あとは大きい物から（小さい物は隙間に入る） */
    const items = Object.entries(z.items)
      .filter(([art]) => !["xmas-tree-plaza", "stove-pad", "pond-ice"].includes(art))
      .sort(
        (a, b) =>
          Number(!!plan.clusters?.[a[0]]) * -1000 + Number(!!plan.clusters?.[b[0]]) * 1000 +
          (DECOR_R[b[0].replace("/b", "")] ?? 0) - (DECOR_R[a[0].replace("/b", "")] ?? 0),
      );
    for (const [kind, n] of items) {
      const arts = kind === "rock-snow-a/b" ? ["rock-snow-a", "rock-snow-b"] : [kind];
      let got = 0;
      const fixed = plan.fixed?.[kind] ?? [];
      const accept = (art, x, y, flip) => {
        const p = { art, x: Math.round(x), y: Math.round(y), r: DECOR_R[art] ?? 0, zone: z.zone, flip };
        placed.push(p);
        out.push([z.zone, art, p.x, p.y, flip ? 1 : 0]);
        got++;
      };
      /* 決まった置き場（layout.json の屋台・門のぶどう棚・道の口の街灯）。合わなければ近くを 40 単位まで探す */
      for (const [fx, fy] of fixed) {
        if (got >= n) break;
        const art = arts[0];
        if (plan.force || plan.forceArt?.includes(art)) {
          accept(art, fx, fy, 0);
          continue;
        }
        let done = false;
        for (let rad = 0; rad <= 40 && !done; rad += 4)
          for (let k = 0; k < Math.max(1, rad) && !done; k++) {
            const t = (k / Math.max(1, rad)) * Math.PI * 2;
            const x = fx + Math.cos(t) * rad;
            const y = fy + Math.sin(t) * rad * 0.7;
            if (fits(z.zone, plan, art, x, y, 0)) {
              accept(art, x, y, 0);
              done = true;
            }
          }
        if (!done) console.error(`決まった置き場に置けない: ${z.zone} ${art} (${fx}, ${fy})`);
      }
      const cand = candidates(z, plan, kind, r);
      let fails = 0;
      for (let i = 0; i < 30000 && got < n; i++) {
        const c = cand(got, fails);
        if (!c) break;
        const art = arts[got % arts.length];
        const flip = r() < 0.5 ? 1 : 0;
        if (fits(z.zone, plan, art, c[0], c[1], flip)) {
          accept(art, c[0], c[1], flip);
          fails = 0;
        } else fails++;
      }
      if (got < n) console.error(`置ききれない: ${z.zone} ${kind} ${got}/${n}`);
    }
  }
  return out;
}

/** 区の形から、置き場の候補を1つずつ出す（種つき） */
function candidates(z, plan, kind, r) {
  const a = plan.area ?? z.area;
  const pathById = (id) => DEF.paths.find((p) => p.id === id);
  const alongPath = (pts, s) => {
    let left = s;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const l = Math.hypot(bx - ax, by - ay);
      if (left <= l) {
        const t = left / l;
        return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, nx: -(by - ay) / l, ny: (bx - ax) / l };
      }
      left -= l;
    }
    return null;
  };
  const lenOf = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  const R = DECOR_R[kind.replace("/b", "")] ?? 10;
  const cl = plan.clusters?.[kind];
  if (cl) {
    const sizes = plan.clusterSizes?.[kind];
    return (got, fails) => {
      let k = Math.floor(r() * cl.length);
      /* 塊の大きさが決まっている区は、決めた順に埋める（埋まらない塊は 3000 回で次の塊へ回す） */
      if (sizes && fails < 3000) {
        let acc = 0;
        k = sizes.findIndex((n) => (acc += n) > got);
        if (k < 0) k = cl.length - 1;
      }
      const [cx, cy, spread] = cl[k];
      const t = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * spread * 1.6;
      return [cx + Math.cos(t) * d, cy + Math.sin(t) * d * 0.7];
    };
  }
  if (kind === "string-lights-warm" && plan.paths) {
    /* 電球の綱: 南北の道はまたぐ（柱が道の両わき）。東西の道は柱が横に並ぶ絵なので、道の北のふちに沿わせる */
    /*
     * 1本の道に1か所ずつ（決まりは 西の通り・南の通り・市場の通り）。南の通りは両わきに家と空き地が詰まっていて
     * 柱を立てる所が無いので、置けなければ下の通りへ回す（4000 回で次の道）
     */
    const ids = ["west-street", "market-lane", "south-street", "lower-street"];
    let k = 0;
    let last = 0;
    return (got, fails) => {
      if (got !== last) {
        last = got;
        k++;
      } else if (fails > 0 && fails % 4000 === 0) k++;
      const id = ids[Math.min(k, ids.length - 1)];
      const p = pathById(id);
      const at = alongPath(p.pts, lenOf(p.pts) * (0.15 + r() * 0.7));
      if (!at) return null;
      const ns = Math.abs(at.ny) < 0.5;
      if (ns) return [at.x, at.y];
      const side = r() < 0.5 ? 1 : -1;
      return [at.x, at.y + side * (p.w / 2 + 13 + r() * 6)];
    };
  }
  if (plan.paths || plan.path) {
    const ids = plan.paths ?? plan.path;
    const lens = ids.map((id) => lenOf(pathById(id).pts));
    const total = lens.reduce((s, l) => s + l, 0);
    const step = plan.step ?? (kind === "lamp-gas-snow" && plan.paths ? [180, 230] : [60, 140]);
    let s = 20 + r() * 40;
    let side = 1;
    return () => {
      s += step[0] + r() * (step[1] - step[0]);
      if (s > total) s = (s % total) + r() * 30;
      let left = s;
      let k = 0;
      while (k < ids.length - 1 && left > lens[k]) left -= lens[k++];
      const p = pathById(ids[k]);
      const at = alongPath(p.pts, left);
      if (!at) return null;
      side = plan.sideAlt ? -side : plan.paths ? 1 : r() < 0.5 ? 1 : -1;
      const off = p.w / 2 + R + 6 + r() * (plan.paths ? 6 : 22);
      return [at.x + at.nx * off * side, at.y + at.ny * off * side];
    };
  }
  if (plan.river) {
    const pts = geoRef.riverPath;
    const bank = DEF.river.bank;
    return () => {
      const i = Math.floor(r() * (pts.length - 1));
      const p = pts[i];
      const q = pts[i + 1];
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = -(q.y - p.y) / l;
      const ny = (q.x - p.x) / l;
      /* ポプラは東岸に列（流れの右手 = side −1 が東）、西岸はまばら */
      const side = kind === "tree-poplar-winter" ? (r() < 0.75 ? -1 : 1) : r() < 0.5 ? -1 : 1;
      /* 背の高い木は梢が川に掛からない所まで離れることがあるので、探す幅を倍に */
      const off = p.w / 2 + bank + R + 4 + r() * (CROWN[kind] ? a.offset * 2 : a.offset);
      return [p.x + nx * off * side, p.y + ny * off * side];
    };
  }
  if (plan.hill) {
    const h = DEF.hills.find((q) => q.id === plan.hill);
    const xs = h.poly.map((p) => p[0]);
    const ys = h.poly.map((p) => p[1]);
    return () => [Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), Math.min(...ys) + r() * (Math.max(...ys) - Math.min(...ys))];
  }
  if (plan.coast) {
    const S = DEF.shore;
    /* 岩は塊で（6か所）、小舟の1つは桟橋のわき */
    const centers = Array.from({ length: 6 }, () => r() * Math.PI * 2);
    let boatPier = kind === "boat-snow";
    return () => {
      if (boatPier) {
        boatPier = false;
        return [DEF.errand.pier.from[0] + 58 + r() * 20, DEF.errand.pier.from[1] + 60 + r() * 40];
      }
      const t = kind === "boat-snow" ? r() * Math.PI * 2 : centers[Math.floor(r() * centers.length)] + (r() - 0.5) * 0.12;
      const rr = geoRef.shoreRadius(t) - 8 - r() * (DEF.sand - 18);
      return [S.cx + Math.sin(t) * rr, S.cy - Math.cos(t) * rr * S.squash];
    };
  }
  /* 楕円の区 */
  return () => {
    const t = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    return [a.x + Math.cos(t) * a.rx * d, a.y + Math.sin(t) * a.ry * d];
  };
}

const geoRef = makeGeo(DEF);

if (args.includes("--decor")) {
  const out = placeDecor(geoRef);
  const body = out.map(([z, art, x, y, f]) => `  ["${z}", "${art}", ${x}, ${y}, ${f}],`).join("\n");
  const src = readFileSync(BAL_FILE, "utf8");
  const re = /(\/\* ---- gamedef:decor begin[^\n]*\n)[\s\S]*?(\/\* ---- gamedef:decor end)/;
  if (!re.test(src)) throw new Error("balkans.ts に gamedef:decor の印が無い");
  const next = src.replace(re, `$1const DECOR: [string, string, number, number, 0 | 1][] = [\n${body}\n];\n$2`);
  writeFileSync(BAL_FILE, next);
  console.log(`飾りを置き直した: ${out.length} 件（balkans.ts）。もう一度 --decor なしで表を見る`);
  process.exit(0);
}

/* ------------------------------------------------------------ 1. 数と座標 */

const geo = geoRef;
{
  const H = L.town.houses;
  const mine = Object.entries(DEF.town);
  const diff = H.filter((h) => {
    const m = DEF.town[h.id];
    return !m || !eq([m.x, m.y, m.h, m.footprint.w, m.footprint.d, m.stand, m.art, m.signAnchor, m.nearSignAnchorY], [h.x, h.y, h.h, h.footprint.w, h.footprint.d, h.stand, h.art, h.signAnchor, h.nearSignAnchorY]);
  });
  row("数", "家", mine.length === H.length && !diff.length, `${mine.length}/${H.length}、座標の違い ${diff.length}${diff.length ? `（${diff.map((h) => h.id).join("・")}）` : ""}`);
}
{
  const P = L.play;
  const checks = [
    ["かまどの広場", eq([DEF.kitchen.x, DEF.kitchen.y, DEF.kitchen.rx, DEF.kitchen.ry, DEF.kitchen.gate, DEF.kitchen.east, DEF.kitchen.west, DEF.kitchen.stand], [P.kitchen.x, P.kitchen.y, P.kitchen.courtyard.rx, P.kitchen.courtyard.ry, P.kitchen.gate, P.kitchen.eastOpening, P.kitchen.westExit, P.kitchen.stand]) && eq(DEF.kitchen.colonnade, P.kitchen.colonnade)],
    ["市場", eq([DEF.market.x, DEF.market.y, DEF.market.len, DEF.market.w, DEF.market.stand, DEF.market.stalls], [P.market.x, P.market.y, P.market.len, P.market.w, P.market.stand, P.market.stalls])],
    ["レシピ屋", eq([DEF.recipe.x, DEF.recipe.y, DEF.recipe.footprint.w, DEF.recipe.footprint.d, DEF.recipe.h, DEF.recipe.stand, DEF.recipe.art], [P.recipe.x, P.recipe.y, P.recipe.w, P.recipe.d, P.recipe.h, P.recipe.stand, P.recipe.art])],
    ["冒険の入口", eq([DEF.errand.x, DEF.errand.y, DEF.errand.stand, DEF.errand.posts, DEF.errand.pier], [P.errand.x, P.errand.y, P.errand.stand, P.errand.posts, P.errand.pier])],
  ];
  const ng = checks.filter((c) => !c[1]).map((c) => c[0]);
  row("数", "遊びの場所", ng.length === 0 && checks.length === Object.keys(P).length, `${checks.length}/${Object.keys(P).length}、座標の違い ${ng.length}${ng.length ? `（${ng.join("・")}）` : ""}`);
}
{
  const ng = L.plots.filter((p) => {
    const m = DEF.plotSites.find((s) => s.id === p.id);
    return !m || !eq([m.terrainKind, m.x, m.y, m.w, m.d, m.h, m.stand, m.bridge ?? null], [p.terrainKind, p.x, p.y, p.w, p.d, p.h, p.stand, p.bridge ?? null]);
  });
  row("数", "予定地", DEF.plotSites.length === L.plots.length && !ng.length, `${DEF.plotSites.length}/${L.plots.length}、座標の違い ${ng.length}${ng.length ? `（${ng.map((p) => p.id).join("・")}）` : ""}`);
}
{
  const ng = L.reservedSites.filter((p) => {
    const m = DEF.reservedSites.find((s) => s.id === p.id);
    return !m || !eq([m.terrainKind, m.x, m.y, m.w, m.d, m.hMax, m.stand], [p.terrainKind, p.x, p.y, p.w, p.d, p.hMax, p.stand]);
  });
  const assigned = DEF.reservedSites.filter((s) => s.plot || s.facility).length;
  row("数", "空き地", DEF.reservedSites.length === L.reservedSites.length && !ng.length, `${DEF.reservedSites.length}/${L.reservedSites.length}、座標の違い ${ng.length}。割り当て ${assigned}（建物の候補 ${DEF.reservedSites.filter((s) => s.plot).length}・着せ替えの家 ${DEF.reservedSites.filter((s) => s.facility).length}）`);
}
{
  const ng = L.bridges.filter((b) => {
    const m = DEF.bridges.find((s) => s.id === b.id);
    return !m || !eq([m.x, m.y, m.ends, m.artW, m.walkW, m.dayOne, m.plot ?? null], [b.x, b.y, b.ends, b.artW, b.walkW, b.dayOne, b.plot ?? null]);
  });
  row("数", "橋", DEF.bridges.length === L.bridges.length && !ng.length, `${DEF.bridges.length}/${L.bridges.length}、違い ${ng.length}`);
}
{
  const R = L.terrain.river;
  const same = eq(DEF.river.points, R.points) && DEF.river.bank === R.bank && eq(DEF.river.waterfall, L.terrain.waterfall && { top: L.terrain.waterfall.top, pool: L.terrain.waterfall.pool });
  row("数", "川の点", DEF.river.points.length === R.points.length && same, `${DEF.river.points.length}/${R.points.length}、点・幅・土手・滝 ${same ? "同じ" : "違う"}`);
}
{
  const ng = L.paths.filter((p) => {
    const m = DEF.paths.find((s) => s.id === p.id);
    return !m || !eq([m.surface, m.w, m.pts], [p.surface, p.w, p.pts]);
  });
  /* 決定の記録で足した道（ADDED_PATHS）は数えない。それ以外に layout.json に無い道があれば落とす */
  const added = DEF.paths.filter((p) => !L.paths.some((q) => q.id === p.id));
  const stray = added.filter((p) => !(p.id in ADDED_PATHS));
  const mine = DEF.paths.length - added.length + stray.length;
  row("数", "道", mine === L.paths.length && !ng.length, `${mine}/${L.paths.length}、違い ${ng.length}${ng.length ? `（${ng.map((p) => p.id).join("・")}）` : ""}${added.length ? `。記録で足した道 ${added.map((p) => `${p.id}${ADDED_PATHS[p.id] ? `（${ADDED_PATHS[p.id]}）` : "（記録なし）"}`).join("・")}` : ""}`);
}
{
  const ng = L.terrain.hills.filter((h) => {
    const m = DEF.hills.find((s) => s.id === h.id);
    return !m || !eq([m.kind, m.height, m.poly, m.blocks], [h.kind, h.height, h.poly, h.walkable !== true]);
  });
  row("数", "丘", DEF.hills.length === L.terrain.hills.length && !ng.length, `${DEF.hills.length}/${L.terrain.hills.length}、違い ${ng.length}`);
}
{
  const ng = L.terrain.slopes.filter((s) => {
    const m = DEF.slopes.find((q) => q.id === s.id);
    return !m || !eq([m.on, m.from, m.to, m.rise], [s.on, s.from, s.to, s.rise]);
  });
  row("数", "斜面", DEF.slopes.length === L.terrain.slopes.length && !ng.length, `${DEF.slopes.length}/${L.terrain.slopes.length}、違い ${ng.length}`);
}
{
  const T = L.terrain;
  const want = {
    "town-square": [L.square.x, L.square.y, L.square.rx, L.square.ry],
    "bridge-head": [T.plazas.bridgeHead.x, T.plazas.bridgeHead.y, T.plazas.bridgeHead.rx, T.plazas.bridgeHead.ry],
    "theatre-garden": [T.plazas.theatreGarden.x, T.plazas.theatreGarden.y, T.plazas.theatreGarden.rx, T.plazas.theatreGarden.ry],
    "kitchen-courtyard": [T.plazas.kitchenCourtyard.x, T.plazas.kitchenCourtyard.y, T.plazas.kitchenCourtyard.rx, T.plazas.kitchenCourtyard.ry],
    "waterfront-park": [T.waterfrontPark.x, T.waterfrontPark.y, T.waterfrontPark.rx, T.waterfrontPark.ry],
  };
  const ng = Object.entries(want).filter(([id, v]) => {
    const m = DEF.areas.find((a) => a.id === id);
    return !m || !eq([m.x, m.y, m.rx, m.ry], v);
  });
  const misc = [
    ["池", eq([DEF.pond.x, DEF.pond.y, DEF.pond.rx, DEF.pond.ry], [T.pond.x, T.pond.y, T.pond.rx, T.pond.ry])],
    ["湯", eq([DEF.hotSpring.x, DEF.hotSpring.y, DEF.hotSpring.r, DEF.hotSpring.tap], [T.hotSpring.x, T.hotSpring.y, T.hotSpring.r, T.hotSpring.tap])],
    ["ツリー", eq(DEF.centerpiece, { x: L.tree.x, y: L.tree.y, w: L.tree.w, h: L.tree.h, r: L.tree.r, art: L.tree.art })],
    ["降り立つ点", eq([DEF.spawn.x, DEF.spawn.y], [L.spawn.x, L.spawn.y])],
    ["島の外形", eq(DEF.far.box, L.world.islandBBox) && eq([DEF.world.w, DEF.world.h], [L.world.w, L.world.h])],
    ["浜", eq([DEF.shore.cx, DEF.shore.cy, DEF.shore.squash, DEF.shore.radii, DEF.sand], [L.shore.cx, L.shore.cy, L.shore.squash, L.shore.radii, L.shore.sand])],
    ["住人の歩く楕円", eq(DEF.residentsWander, L.residentsWander.map(({ area, x, y, rx, ry, max }) => ({ area, x, y, rx, ry, max })))],
    ["空き地のつなぎ", eq(DEF.reservedFallback, L.reservedRule.fallback)],
    ["はみ出しの所", eq(DEF.overflowZones.map((z) => [z.poly[0], z.poly[2], z.kinds]), L.overflowZones.map((z) => [[z.area[0], z.area[1]], [z.area[2], z.area[3]], z.kinds]))],
  ];
  const ng2 = misc.filter((m) => !m[1]).map((m) => m[0]);
  row("数", "面・池・湯・ツリーほか", !ng.length && !ng2.length, `面 ${DEF.areas.length}/5、違い ${[...ng.map((n) => n[0]), ...ng2].join("・") || "なし"}`);
}
{
  const want = L.play.kitchen.stoves;
  const got = Object.values(geo.stoveAt).map((p) => [p.x, p.y]);
  row("数", "かまどの輪（stoveAt）", eq(got, want), `${got.length}/${want.length}口、順まで${eq(got, want) ? "同じ" : `違う（いま ${JSON.stringify(got[0])} が1口目）`}`);
}

/* ------------------------------------------------------------ 2. 歩いて着くか（A*） */

/** 描き手と同じ当たり（飾り・柱・かまど・ツリー・冒険の入口の門の柱）。`hypot(dx, dy·2) ≥ r + pad` */
function obstaclesOf() {
  const ob = [];
  for (const d of DEF.decor) {
    if (d.r) ob.push({ x: d.x, y: d.y, r: d.r });
    for (const px of DEF.posts[d.art] ?? []) ob.push({ x: d.x + (d.flip ? -px : px), y: d.y - 4, r: 9 });
  }
  for (const s of Object.values(geo.stoveAt)) ob.push({ x: s.x, y: s.y - 4, r: 30 });
  if (DEF.centerpiece) ob.push({ x: DEF.centerpiece.x, y: DEF.centerpiece.y, r: DEF.centerpiece.r });
  for (const [x, y] of DEF.errand.posts) ob.push({ x, y, r: 12 });
  return ob;
}
const OB = obstaclesOf();
const GW = Math.ceil(DEF.world.w / CELL);
const GH = Math.ceil(DEF.world.h / CELL);
const clearAt = (x, y, pad = 8) => geo.walkable(x, y) && OB.every((o) => Math.hypot(x - o.x, (y - o.y) * 2) >= o.r + pad);
function grid() {
  const free = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) free[j * GW + i] = clearAt((i + 0.5) * CELL, (j + 0.5) * CELL) ? 1 : 0;
  return free;
}
const cellOf = (x, y) => Math.min(GH - 1, Math.max(0, Math.floor(y / CELL))) * GW + Math.min(GW - 1, Math.max(0, Math.floor(x / CELL)));
const center = (c) => [((c % GW) + 0.5) * CELL, (Math.floor(c / GW) + 0.5) * CELL];
function nearestFree(free, x, y) {
  const c0 = cellOf(x, y);
  if (free[c0]) return c0;
  const ci = c0 % GW;
  const cj = Math.floor(c0 / GW);
  let best = -1;
  let bd = Infinity;
  for (let dj = -3; dj <= 3; dj++)
    for (let di = -3; di <= 3; di++) {
      const i = ci + di;
      const j = cj + dj;
      if (i < 0 || j < 0 || i >= GW || j >= GH || !free[j * GW + i]) continue;
      const [cx, cy] = center(j * GW + i);
      const d = Math.hypot(cx - x, cy - y);
      if (d < bd) [bd, best] = [d, j * GW + i];
    }
  return best;
}
/** A*（8方向・角を切らない）。距離の表を全部埋める（ダイクストラ）——行き先が多いので1回で済ませる */
function distField(free, start) {
  const dist = new Float64Array(GW * GH).fill(Infinity);
  const prev = new Int32Array(GW * GH).fill(-1);
  dist[start] = 0;
  /* 二分ヒープ */
  const heap = [[0, start]];
  const push = (e) => {
    heap.push(e);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  while (heap.length) {
    const [d, c] = pop();
    if (d > dist[c]) continue;
    const i = c % GW;
    const j = Math.floor(c / GW);
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
        const n = nj * GW + ni;
        if (!free[n]) continue;
        if (di && dj && (!free[j * GW + ni] || !free[nj * GW + i])) continue;
        const nd = d + (di && dj ? Math.SQRT2 : 1) * CELL;
        if (nd < dist[n]) {
          dist[n] = nd;
          prev[n] = c;
          push([nd, n]);
        }
      }
  }
  return { dist, prev };
}
/** 升の道を、見通しの効く点まで一直線にのばして（描き手と同じ）、歩く長さを出す */
function walkLen(free, field, from, to) {
  const goal = nearestFree(free, to[0], to[1]);
  if (goal < 0 || !Number.isFinite(field.dist[goal])) return null;
  const cells = [];
  for (let c = goal; c !== -1; c = field.prev[c]) cells.push(c);
  cells.reverse();
  const pts = [from, ...cells.slice(1, -1).map(center), to];
  const see = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.ceil(l / 4);
    for (let k = 1; k < n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n;
      const y = a[1] + ((b[1] - a[1]) * k) / n;
      if (!free[cellOf(x, y)]) return false;
    }
    return true;
  };
  let len = 0;
  let a = pts[0];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !see(a, pts[j])) j--;
    len += Math.hypot(pts[j][0] - a[0], pts[j][1] - a[1]);
    a = pts[j];
    i = j;
  }
  return len;
}

const TARGETS = [
  ...Object.entries(DEF.town).map(([id, h]) => [`house:${id}`, h.stand, true]),
  ["play:kitchen", DEF.kitchen.stand, true],
  ["play:market", DEF.market.stand, true],
  ["play:recipe", DEF.recipe.stand, true],
  ["play:errand", DEF.errand.stand, true],
  ["play:kitchen-gate", DEF.kitchen.gate, false],
  ["play:first-stove", [Object.values(geo.stoveAt)[0].x, Object.values(geo.stoveAt)[0].y + 30], false],
  ...DEF.plotSites.map((p) => [`plot:${p.id}`, p.stand, true]),
  ...DEF.reservedSites.map((s) => [`reserved:${s.id}`, s.stand, false]),
  ["pier-end", [DEF.errand.pier.to[0], DEF.errand.pier.to[1] - 12], false],
];
/*
 * 道の網だけを歩く升（layout.json の歩く秒と同じ数えかたに寄せる）。layout.json は「道・橋・桟橋を辺、広場などの面は
 * 中を自由に、立つ所は最寄りの道へ垂線」で数えている。島の上の最短（雪の野を横切る近道を含む）と比べると、
 * 近道のぶんだけ短く出て、写し間違いと見分けられない。写しを確かめるのは道の網どうしで比べ、近道は参考の列に残す
 */
function roadMask(free) {
  const pts = [[DEF.spawn.x, DEF.spawn.y], ...TARGETS.map((t) => t[1])];
  /* 立つ所から最寄りの道への垂線 */
  const links = pts.map((p) => {
    let best = null;
    let bd = Infinity;
    for (const path of DEF.paths)
      for (let i = 0; i < path.pts.length - 1; i++) {
        const [ax, ay] = path.pts[i];
        const [bx, by] = path.pts[i + 1];
        const L2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / L2));
        const q = [ax + (bx - ax) * t, ay + (by - ay) * t];
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (d < bd) [bd, best] = [d, q];
      }
    return [p, best];
  });
  const pier = DEF.errand.pier;
  const out = new Uint8Array(free.length);
  for (let c = 0; c < free.length; c++) {
    if (!free[c]) continue;
    const [x, y] = center(c);
    const near =
      DEF.paths.some((p) => polyDist(x, y, p.pts) <= Math.max(p.w / 2, CELL * 0.75)) ||
      DEF.areas.some((a) => ((x - a.x) / a.rx) ** 2 + ((y - a.y) / a.ry) ** 2 <= 1) ||
      geo.onBridge(x, y) ||
      segDist(x, y, pier.from, pier.to) <= Math.max(pier.w / 2, CELL * 0.75) ||
      links.some(([a, b]) => b && segDist(x, y, a, b) <= CELL * 0.75);
    if (near) out[c] = 1;
  }
  return out;
}
function measure(built, roadsOnly = false) {
  geo.setOpen(built);
  const free = roadsOnly ? roadMask(grid()) : grid();
  const s = nearestFree(free, DEF.spawn.x, DEF.spawn.y);
  const field = distField(free, s);
  const out = {};
  for (const [id, at] of TARGETS) {
    const len = walkLen(free, field, [DEF.spawn.x, DEF.spawn.y], at);
    out[id] = len === null ? null : Math.round((len / WALK_SPEED) * 10) / 10;
  }
  if (DEF.wardrobe) {
    const len = walkLen(free, field, [DEF.spawn.x, DEF.spawn.y], DEF.wardrobe.stand);
    out.wardrobe = len === null ? null : Math.round((len / WALK_SPEED) * 10) / 10;
  }
  return { out, free };
}
const day = measure({});
const built = measure({ "statue-bridge": true });
const dayRoad = measure({}, true);
const builtRoad = measure({ "statue-bridge": true }, true);
geo.setOpen({});
{
  const must = TARGETS.filter((t) => t[2]);
  const unreached = must.filter(([id]) => day.out[id] === null).map(([id]) => id);
  row("歩く", "降り立つ点から着く（初日の橋・CELL 16）", unreached.length === 0, `${must.length - unreached.length}/${must.length}（家 9・遊び 4・予定地 7）${unreached.length ? `。着かない: ${unreached.join("・")}` : ""}`);
  const want = L.walk.fromSpawnSec.dayOne;
  const wantB = L.walk.fromSpawnSec.stoneBridgeBuilt;
  /* 道の網どうしで比べる（写しの確かめ）。初日と石の橋のあとの両方 */
  const linesR = must.map(([id]) => [id, want[id], dayRoad.out[id], wantB[id], builtRoad.out[id]]);
  const inR = (w, g) => g !== null && Math.abs(g - w) <= w * 0.15;
  const okR = linesR.filter(([, w, g, wb, gb]) => inR(w, g) && inR(wb, gb));
  const offR = linesR.filter(([, w, g, wb, gb]) => !(inR(w, g) && inR(wb, gb)));
  row(
    "歩く",
    "歩く秒が layout.json の ±15%（道の網の A*。layout.json と同じ数えかた）",
    okR.length === linesR.length,
    `${okR.length}/${linesR.length} が初日・石の橋のあとの両方で ±15% の内${offR.length ? `。外: ${offR.map(([id, w, g, wb, gb]) => `${id} ${g}/${w}・${gb}/${wb}`).join("、")}` : ""}`,
  );
  /* 島の上の最短（雪の野の近道を含む）。長く出たらふさがっている印なので落とす。短いのは近道で、数だけ残す */
  const lines = must.map(([id]) => [id, want[id], day.out[id]]);
  const within = lines.filter(([, w, g]) => g !== null && Math.abs(g - w) <= w * 0.15);
  const longer = lines.filter(([, w, g]) => g !== null && g > w * 1.15);
  const shorter = lines.filter(([, w, g]) => g !== null && g < w * 0.85);
  row(
    "歩く",
    "島の上の最短が layout.json の +15% より長くない（近道は短く出てよい）",
    longer.length === 0,
    `±15% の内 ${within.length}/${lines.length}・近道で −15% より短い ${shorter.length}（${shorter.map((l) => `${l[0]} ${l[2]}/${l[1]}`).join("・") || "なし"}）・+15% より長い ${longer.length}（${longer.map((l) => l[0]).join("・") || "なし"}）`,
  );
  rows.push({ table: lines.map(([id, w, g]) => [id, w, dayRoad.out[id], g, built.out[id], builtRoad.out[id], wantB[id]]) });
}

/* ------------------------------------------------------------ 3. 石の橋 */
{
  const scan = () => {
    let wet = 0;
    for (let x = 930; x <= 1090; x += 2) if (!geo.walkable(x, 880)) wet++;
    return wet;
  };
  geo.setOpen({});
  const before = scan();
  geo.setOpen({ "statue-bridge": true });
  const after = scan();
  geo.setOpen({});
  const m0 = day.out["play:market"];
  const m1 = built.out["play:market"];
  row("石の橋", "建つ前は y 880 で渡れない・建つと渡れる", before > 0 && after === 0, `x 930〜1090 を 2 単位ごと: 建つ前 歩けない ${before} 点・建ったあと ${after} 点`);
  row(
    "石の橋",
    "市場まで 4.3 → 2.8 秒前後",
    m0 !== null && m1 !== null && m1 < m0 && Math.abs(m1 - 2.8) <= 2.8 * 0.15,
    `いま ${m0} → ${m1} 秒（layout.json ${L.walk.fromSpawnSec.dayOne["play:market"]} → ${L.walk.fromSpawnSec.stoneBridgeBuilt["play:market"]}）`,
  );
}

/* ------------------------------------------------------------ 4. 川の上 */
{
  const count = (built) => {
    geo.setOpen(built);
    const pts = geo.riverPath;
    let n = 0;
    let all = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      for (let d = 0; d < l; d += 10) {
        const x = a.x + ((b.x - a.x) * d) / l;
        const y = a.y + ((b.y - a.y) * d) / l;
        all++;
        if (geo.walkable(x, y) && !geo.onBridge(x, y)) n++;
      }
    }
    geo.setOpen({});
    return [n, all];
  };
  const [n0, all] = count({});
  const [n1] = count({ "statue-bridge": true });
  row("川", "橋の板の外の川の上で歩ける点", n0 === 0 && n1 === 0, `中心線 ${all} 点（10 単位ごと）: 初日 ${n0}・石の橋が建ったあと ${n1}`);
}

/* ------------------------------------------------------------ 5. 飾り */
{
  const want = {};
  for (const z of L.decorZones) for (const [k, n] of Object.entries(z.items)) want[`${z.zone}|${k}`] = n;
  /*
   * 決めて外した飾り。北の山の斜面の岩は、足元の影も地面も無く宙に浮いて見えたので置かない（第4周・デザインの高。
   * balkans.ts の `onMountainFace`。山の面は ground.ts の `paintMountain` が岩の段と雪で描く）。並びの数からも引く
   */
  const dropped = {};
  for (const k of ["north-mountain|rock-snow-a/b"]) {
    if (!(k in want)) continue;
    const art = k.split("|")[1];
    dropped[art] = (dropped[art] ?? 0) + want[k];
    delete want[k];
  }
  const got = {};
  for (const d of DEF.decor) {
    if (d.zone === "props") continue;
    const k = d.art.startsWith("rock-snow-") ? "rock-snow-a/b" : d.art;
    got[`${d.zone}|${k}`] = (got[`${d.zone}|${k}`] ?? 0) + 1;
  }
  /* 絵にしない3つ: かまどの台座は地面に塗る（stoveAt）、ツリーは centerpiece、池は pond */
  got["kitchen-courtyard|stove-pad"] = Object.keys(geo.stoveAt).length;
  got["town-square|xmas-tree-plaza"] = DEF.centerpiece ? 1 : 0;
  got["waterfront-park|pond-ice"] = DEF.pond ? 1 : 0;
  const keys = new Set([...Object.keys(want), ...Object.keys(got)]);
  const ng = [...keys].filter((k) => (want[k] ?? 0) !== (got[k] ?? 0));
  const total = Object.values(got).reduce((s, n) => s + n, 0);
  row("飾り", "区ごとの数が decorZones と同じ", ng.length === 0, `${keys.size - ng.length}/${keys.size} 行が同じ。合わせて ${total}/${L.decorTotalCount}${ng.length ? `。違い: ${ng.slice(0, 6).map((k) => `${k} ${got[k] ?? 0}/${want[k] ?? 0}`).join("・")}` : ""}`);
  const tot = {};
  for (const [k, n] of Object.entries(got)) {
    const art = k.split("|")[1];
    tot[art] = (tot[art] ?? 0) + n;
  }
  const ngT = Object.keys(L.decorTotals).filter((k) => (tot[k] ?? 0) + (dropped[k] ?? 0) !== L.decorTotals[k]);
  row("飾り", "絵ごとの合計が decorTotals と同じ", ngT.length === 0, `${Object.keys(L.decorTotals).length - ngT.length}/${Object.keys(L.decorTotals).length}${ngT.length ? `。違い: ${ngT.join("・")}` : ""}`);
  const singles = ["garden-fountain", "spring-tap", "adventure-signpost"].filter((a) => !DEF.decor.some((d) => d.art === a));
  row("飾り", "単独の置き物（噴水・湯の蛇口・道しるべ）", singles.length === 0, singles.length ? `無い: ${singles.join("・")}` : "3/3");

  /* 足元: 道の歩ける幅・川・家と予定地と空き地の足元・橋 */
  const feetOf = (d) => {
    const posts = DEF.posts[d.art];
    return posts ? posts.map((px) => [d.x + (d.flip ? -px : px), d.y - 4]) : [[d.x, d.y]];
  };
  const onPath = [];
  const wet = [];
  const onFoot = [];
  const onBridge = [];
  const sites = [...DEF.plotSites, ...DEF.reservedSites, ...DEF.overflowZones.flatMap((z) => (z.lot ? [z.lot] : []))];
  const buildings = [...Object.values(DEF.town), DEF.recipe, ...(DEF.wardrobe ? [DEF.wardrobe] : [])];
  for (const d of DEF.decor) {
    for (const [x, y] of feetOf(d)) {
      if (DEF.paths.some((p) => polyDist(x, y, p.pts) < p.w / 2)) onPath.push(d);
      if (geo.inRiver(x, y)) wet.push(d);
      if ([...buildings.map((h) => footRect(h)), ...sites.map((s) => footRect(s))].some((f) => inRect(x, y, f))) onFoot.push(d);
      if (geo.bridges.some((b) => segDist(x, y, b.ends[0], b.ends[1]) < b.artW / 2)) onBridge.push(d);
    }
  }
  const n = DEF.decor.length;
  const names = (a) => [...new Set(a.map((d) => `${d.art}(${d.x},${d.y})`))].slice(0, 4).join("・");
  row("飾り", "足元が道の歩ける幅に乗らない", onPath.length === 0, `${n - new Set(onPath).size}/${n}${onPath.length ? `。乗る: ${names(onPath)}` : ""}`);
  row("飾り", "足元が川・家と予定地と空き地の足元・橋に乗らない", !wet.length && !onFoot.length && !onBridge.length, `川 ${wet.length}・足元 ${onFoot.length}・橋 ${onBridge.length}${[...wet, ...onFoot, ...onBridge].length ? `（${names([...wet, ...onFoot, ...onBridge])}）` : ""}`);
}

/* ------------------------------------------------------------ 6. 着せ替えの家・立つ所 */
{
  const w = day.out.wardrobe;
  row("着せ替えの家", "降り立つ点から 5 秒以内（空き地から選ぶ）", w !== null && w <= 5 && DEF.reservedSites.some((s) => s.id === DEF.wardrobe?.site), `${DEF.wardrobe?.site}: ${w} 秒`);
  const blocked = geo.spots.filter((s) => !geo.walkable(s.x, s.y)).map((s) => s.id);
  row("立つ所", "遊び場の立つ所がみな歩ける", blocked.length === 0, `${geo.spots.length - blocked.length}/${geo.spots.length}${blocked.length ? `。歩けない: ${blocked.join("・")}` : ""}`);
}

/* ------------------------------------------------------------ 7. 島の畑（決定の記録 0066） */

/**
 * 柵の外形が置ける所か。問題の行を返す（空なら置ける）。雪の野（砂浜の内側 = `onLand(x, y, sand)`）・崖・川と土手・池・湯の外、
 * 道（畑の小道の外）の歩ける幅・家と予定地と空き地の足元・回廊に掛からず、飾りが柵の中に無い
 */
function farmProblems(F) {
  const B = F.box;
  const out = [];
  const edge = [];
  for (let x = B[0]; x <= B[2]; x += 2) edge.push([x, B[1]], [x, B[3]]);
  for (let y = B[1]; y <= B[3]; y += 2) edge.push([B[0], y], [B[2], y]);
  const inside = [];
  for (let x = B[0]; x <= B[2]; x += 4) for (let y = B[1]; y <= B[3]; y += 4) inside.push([x, y]);
  const sand = edge.filter(([x, y]) => !geo.onLand(x, y, DEF.sand)).length;
  if (sand) out.push(`砂浜に掛かる ${sand} 点`);
  const cliff = inside.filter(([x, y]) => geo.inCliff(x, y)).length;
  if (cliff) out.push(`崖 ${cliff} 点`);
  const wet = inside.filter(([x, y]) => geo.inBank(x, y) || geo.inPond(x, y) || geo.inSpring(x, y)).length;
  if (wet) out.push(`川・池・湯 ${wet} 点`);
  const paths = DEF.paths.filter((p) => p.id !== "farm-lane" && inside.concat(edge).some(([x, y]) => polyDist(x, y, p.pts) < p.w / 2));
  if (paths.length) out.push(`道 ${paths.map((p) => p.id).join("・")}`);
  const sites = [...DEF.plotSites, ...DEF.reservedSites, ...DEF.overflowZones.flatMap((z) => (z.lot ? [z.lot] : []))];
  const buildings = [...Object.values(DEF.town), DEF.recipe, ...[DEF.wardrobe, DEF.store, DEF.petShop].filter(Boolean)];
  const hit = (r) => r[0] < B[2] && r[2] > B[0] && r[1] < B[3] && r[3] > B[1];
  const feet = [
    ...buildings.map((h) => [h.art ?? "家", footRect(h)]),
    ...sites.map((s) => [s.id, footRect(s)]),
    ...(DEF.kitchen.colonnade ?? []).map((c) => [c.id, c.foot]),
  ].filter(([, r]) => hit(r));
  if (feet.length) out.push(`足元 ${feet.map((f) => f[0]).join("・")}`);
  const decor = DEF.decor.filter((d) => inRect(d.x, d.y, B));
  if (decor.length) out.push(`柵の中の飾り ${decor.map((d) => `${d.art}(${d.x},${d.y})`).join("・")}`);
  return out;
}
if (DEF.farm) {
  const F = DEF.farm;
  const ng = farmProblems(F);
  row("畑", "柵の外形が雪の野の上で、崖・川・道・家と予定地と空き地の足元に掛からない", ng.length === 0, `柵 x ${F.box[0]}〜${F.box[2]}・y ${F.box[1]}〜${F.box[3]}${ng.length ? `。${ng.join("・")}` : "。掛かり 0"}`);
  /* 対照: 1 単位北へずらすと砂浜に掛かる（いまの柵の北のふちは、雪の野のふちまで 1 単位） */
  const shifted = { ...F, box: [F.box[0], F.box[1] - 1, F.box[2], F.box[3] - 1] };
  const ngC = farmProblems(shifted);
  row("畑", "対照: 柵の外形を 1 単位北へずらした定義で、上の行が落ちる", ngC.length > 0, ngC.length ? `落ちる（${ngC.join("・")}）` : "落ちない（確かめが効いていない）");
  const lane = DEF.paths.find((p) => p.id === "farm-lane");
  const standOk = geo.walkable(F.stand[0], F.stand[1]);
  const laneOk = !!lane && polyDist(F.stand[0], F.stand[1], lane.pts) < lane.w / 2;
  const beds = Object.keys(geo.fieldAt).length;
  row(
    "畑",
    "門の前が歩けて小道がつながる・置き場の数が FIELDS と同じ",
    standOk && laneOk && beds === FIELDS.length && F.beds.length === FIELDS.length,
    `門の前 (${F.stand.join(", ")}) ${standOk ? "歩ける" : "歩けない"}・小道 ${laneOk ? "届く" : "届かない"}・置き場 ${beds}/${FIELDS.length}`,
  );
  const free = day.free;
  const field = distField(free, nearestFree(free, F.stand[0], F.stand[1]));
  const secTo = (to) => {
    const len = walkLen(free, field, F.stand, to);
    return len === null ? null : Math.round((len / WALK_SPEED) * 10) / 10;
  };
  const toMarket = secTo(DEF.market.stand);
  const toSquare = secTo([DEF.spawn.x, DEF.spawn.y]);
  const toKitchen = secTo(DEF.kitchen.stand);
  const toRecipe = secTo(DEF.recipe.stand);
  row(
    "畑",
    "門の前から市場 2.5 秒・広場（降り立つ点）5 秒の内（升の最短）",
    toMarket !== null && toMarket <= 2.5 && toSquare !== null && toSquare <= 5,
    `市場 ${toMarket}・レシピ屋 ${toRecipe}・かまどの広場 ${toKitchen}・広場 ${toSquare} 秒`,
  );
  const tall = DEF.decor.filter((d) => inRect(d.x, d.y, FARM_SOUTH) && (artSize(d.art)?.h ?? 0) > FARM_TALL);
  row("畑", `南の帯 x ${FARM_SOUTH[0]}〜${FARM_SOUTH[2]}・y ${FARM_SOUTH[1]}〜${FARM_SOUTH[3]} に背 ${FARM_TALL} を越える飾りが無い`, tall.length === 0, tall.length ? `在る: ${tall.map((d) => `${d.art}(${d.x},${d.y})`).join("・")}` : "0");
}

/* ------------------------------------------------------------ 表 */
console.log("| 群 | 見るもの | 結果 | 数 |");
console.log("| --- | --- | --- | --- |");
for (const r of rows) if (!r.table) console.log(`| ${r.group} | ${r.name} | ${r.ok ? "通る" : "落ちる"} | ${r.detail} |`);
const t = rows.find((r) => r.table);
if (t && args.includes("--walk")) {
  console.log("\n| 行き先 | layout.json 初日 | 初日（道の網） | 初日（島の上の最短） | 石の橋のあと（島の上） | 石の橋のあと（道の網） | layout.json 石の橋のあと |");
  console.log("| --- | --- | --- | --- | --- | --- | --- |");
  for (const r of t.table) console.log(`| ${r.join(" | ")} |`);
}
console.log(`\n落ちた行: ${bad}`);
process.exit(bad ? 1 : 0);
