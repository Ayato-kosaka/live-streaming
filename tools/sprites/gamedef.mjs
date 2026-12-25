/**
 * 島のゲーム機能の**地形と街並みの確かめ**（`docs/island-game.md` G-130〜G-138・決定の記録 0068）。島の定義
 * （`islands/balkans.ts`）と地形の組み立て（`layout.ts` の `makeGeo`）から、決まりを数えて表を出す。数は書き写さず、
 * 決まりの帯（`layout.ts` の `BUILD_H`・`PROP_H`・`STREET`・`WALK_SEC`）とその場で比べる。
 *
 *   node tools/sprites/gamedef.mjs            # 表を出す。落ちた行があれば終了コード 1
 *   node tools/sprites/gamedef.mjs --walk     # 歩く秒の表も出す（広場 → 地区・地区の中の組・名所）
 *   node tools/sprites/gamedef.mjs --art      # 建物の絵の細かさの表も出す（G-130 の 1単位 10px）
 *   node tools/sprites/gamedef.mjs --decor    # 飾り（森の木・街灯・広場の物）を決まりから置き直し、balkans.ts の間に書く
 *   node tools/sprites/gamedef.mjs --def site/components/game/v4/district.ts:ISLAND4   # Ver.4 の島を数える（V-D05-8）
 *
 * 描き手も書き出しも要らない（TS をそのまま読む。Node 22 の型の取り除き）。長いログは出さない。
 * 第2版（0068）で、作り直しの並び（`layout.json`）との突き合わせをやめた（地図をゼロから組み直したので、写しの元が無い）。
 *
 * ## 見るもの（G-138 の順。**どの足にも、わざと1つずらした定義で落ちることを見る対照**を並べる）
 *
 * 1. 建物の高さ（家・施設 270〜330・名所 300〜600）と、木・街灯の背（主人公の 2.5〜4倍・1.3〜1.7倍）（G-130）
 * 2. 正面の向き（戸口にいちばん近い道の区間が、その建物の通り）・前庭の奥行き 20〜60 と通りごとの差 4 以内・
 *    隣り合う建物の間 80〜125 と差 8 以内・足元の道側のふちの差 2 以内（G-134）
 * 3. 道の区間ごとの格と幅（大通り 150〜180・路地 70〜100）・橋の板の幅がつながる道の格に合う（G-135）
 * 4. 地区（5つが名前と範囲を持ち、決めた施設がその中に在る）（G-136）
 * 5. 歩く秒（道の網の上の最短。`walkPlan()`）: 広場 → 地区の入口 6〜15 秒・地区の中の施設どうし 5 秒以内・
 *    名所の予定地 40 秒以内・端から端 60 秒以内（G-133）
 * 6. 空き地（歩ける陸のうち、建物・道・広場・森・畑・予定地・水辺のどれでもない所に 240 四方が入らない。升 20）（G-137）
 * 7. 当たり（前の版から引き継ぐ）: 降り立つ点から着く・立つ所が歩ける・橋の外の川の上を歩けない・飾りの足元・畑
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";
import { repoRoot } from "./repo.mjs";

process.removeAllListeners("warning");
const ROOT = repoRoot();
const SITE = join(ROOT, "site");
const args = process.argv.slice(2);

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
/*
 * `--def <ファイル>:<名前>` で、いまの島の代わりに別の定義を数える（Ver.4 の島 `site/components/game/v4/district.ts:ISLAND4`。
 * V-D05-8: 街並みの決まりと、この道具は地区の配置にもそのまま効く）。ファイルは置き場の頭からの道か、絶対の道
 * （地区の配置の見張り `functions/selftest/game_v4_district_selftest.mjs` が、わざと崩した定義を一時の置き場に書いて渡す）。
 * 名前が関数なら、引数なしで呼んだ答えを数える。`--decor` とは組まない
 */
const DEF_ARG = args.includes("--def") ? args[args.indexOf("--def") + 1] : null;
const DEF = await (async () => {
  if (!DEF_ARG) return (await import(pathToFileURL(BAL_FILE).href)).BALKANS;
  const [file, name] = DEF_ARG.split(":");
  const v = (await import(pathToFileURL(isAbsolute(file) ? file : join(ROOT, file)).href))[name];
  if (!v) throw new Error(`--def: ${DEF_ARG} が無い`);
  return typeof v === "function" ? v() : v;
})();
if (DEF_ARG && args.includes("--decor")) throw new Error("--def と --decor は組まない（飾りを書き戻すのはいまの島だけ）");
const LAY = await import(pathToFileURL(join(SITE, "components/game/layout.ts")).href);
const { makeGeo, polyDist, CELL, WALK_SEC, BUILD_H, PROP_H, STREET, AVATAR_H, ART_PX_PER_UNIT, newFacilities } = LAY;
const { ART, artSize, gameSize, hasGameArt } = await import(pathToFileURL(join(SITE, "components/game/art.ts")).href);
const { FIELDS } = await import(pathToFileURL(join(SITE, "content/game.ts")).href);
/**
 * Ver.4 の島（`--def site/components/game/v4/district.ts:ISLAND4`）か。地区ごとの並べ方の決まり（`townRules`）を持つ島は、
 * 建物の高さを帯（`band`）で、前庭・間・足元の線を通りの地区（`PathDef.zone`）の決まりで数える（VU-52〜VU-54）。
 * 野鳥冒険・畑・機能ごとの5つの地区は持たない（VU-48・VU-59）
 */
const V4 = !!DEF.townRules;
/** 高さの帯（VU-52）。旧市街の家・新市街の街区・塔・あずまや・通りの小さな飲食店（1階だけ。主人公の1.5〜1.8倍）・施設（G-130 の家と施設） */
const BAND_H = { old: [220, 300], new: [300, 400], tower: [450, 600], pavilion: [120, 220], stand: [90, 110], facility: BUILD_H.house };

let bad = 0;
const rows = [];
/** 表の1行。ok が false の行を数える */
function row(group, name, ok, detail) {
  rows.push({ group, name, ok, detail });
  if (!ok) bad++;
}
/** 対照の行: わざとずらした定義で、問題が出れば「通る」 */
function control(group, what, problems) {
  row(group, `対照: ${what}`, problems.length > 0, problems.length ? `落ちる（${problems.slice(0, 2).join("・")}）` : "落ちない（確かめが効いていない）");
}
const clone = (d) => structuredClone(d);
const r1 = (n) => Math.round(n * 10) / 10;
const DECOR_ONLY = args.includes("--decor");

/* ------------------------------------------------------------ 小さな道具 */

/** 種つきの乱数（同じ定義からは毎回同じ座標になる） */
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
const segDist = (x, y, [ax, ay], [bx, by]) => polyDist(x, y, [[ax, ay], [bx, by]]);
const inRect = (x, y, r, pad = 0) => x > r[0] - pad && x < r[2] + pad && y > r[1] - pad && y < r[3] + pad;
const inEllipse = (x, y, a, padX = 0, padY = padX) => ((x - a.x) / (a.rx + padX)) ** 2 + ((y - a.y) / (a.ry + padY)) ** 2 <= 1;

/** 道の区間（道と、橋の板）。橋は `bridge:<id>` の通りとして数える（銅像の橋の予定地は橋の板に面する） */
function roadsOf(def) {
  const out = def.paths.map((p) => ({ id: p.id, grade: p.grade ?? null, w: p.w, pts: p.pts }));
  for (const b of def.bridges) out.push({ id: `bridge:${b.id}`, grade: null, w: b.walkW, pts: b.ends, bridge: b });
  return out;
}
/** 点にいちばん近い道の区間 */
function nearestRoad(roads, x, y) {
  let best = null;
  for (const r of roads) {
    const d = polyDist(x, y, r.pts);
    if (!best || d < best.d) best = { id: r.id, d, road: r };
  }
  return best;
}
/** 道の区間がおもに横（東西）に走るか。戸口にいちばん近い区間の向きで見る */
function horizontalAt(road, x, y) {
  let best = null;
  for (let i = 0; i < road.pts.length - 1; i++) {
    const d = segDist(x, y, road.pts[i], road.pts[i + 1]);
    if (!best || d < best.d) best = { d, a: road.pts[i], b: road.pts[i + 1] };
  }
  return Math.abs(best.b[0] - best.a[0]) >= Math.abs(best.b[1] - best.a[1]);
}
/** 通りごとの建物（`makeGeo().buildings()` の street で束ねる） */
function streetsOf(def) {
  const by = new Map();
  for (const b of makeGeo(def).buildings()) {
    const k = b.street ?? "(通り無し)";
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(b);
  }
  return by;
}

/* ------------------------------------------------------------ 1. 建物の高さ（G-130） */

function heightProblems(def) {
  const out = [];
  for (const b of makeGeo(def).buildings()) {
    const [lo, hi] = b.kind === "landmark" ? BUILD_H.landmark : b.band ? BAND_H[b.band] : BUILD_H.house;
    if (!(b.h >= lo && b.h <= hi)) out.push(`${b.id} ${b.h}（${lo}〜${hi}）`);
  }
  return out;
}
/** 建物の目録の鍵（名所は建った絵と建つ前の絵の2つ）。絵の無い建物は空 */
function artKeysOf(def, b) {
  if (b.kind === "landmark") return [`${b.id.replace(/^plot:/, "")}:built`, `${b.id.replace(/^plot:/, "")}:plan`];
  const houses = {
    ...Object.fromEntries(Object.entries(def.town).map(([k, h]) => [`town:${k}`, h])),
    recipe: def.recipe,
    store: def.store,
    petshop: def.petShop,
    wardrobe: def.wardrobe,
    ...Object.fromEntries(newFacilities(def)),
  };
  return houses[b.id]?.art ? [houses[b.id].art] : [];
}
/** 写しの細かさの帯（1単位あたりの px。`tools/game/art_lo.py` の LO_PPU 2.5・MD_PPU 5 の前後） */
const LO_PPU = [2, 3];
const MD_PPU = [4.5, 5.5];
const sha12 = (path) => createHash("sha1").update(readFileSync(path)).digest("hex").slice(0, 12);
/**
 * 建物の絵の小さい写し（描き手が最初に読む。近景の周りだけ細かい絵に差し替える）: 目録の `lo` が在り、置き場に在り、
 * 1単位 2〜3px で、元の絵の中身と合う（`of`）。中くらいの写し（`md`。スマホの近景で元の絵の代わりに読む。G-156）も
 * 在り、1単位 4.5〜5.5px で、`lo` と同じ元の絵から焼かれている。`sizeOf` は鍵 → 目録の行
 */
function loProblems(def, sizeOf = gameSize) {
  const out = [];
  const seen = new Set();
  for (const b of makeGeo(def).buildings()) {
    for (const key of artKeysOf(def, b)) {
      const e = sizeOf(key);
      if (!e?.src || seen.has(e.src) || !e.src.match(/^\/game\/(house|facility|plot)\//) || Math.max(e.w, e.h) <= 2048) continue;
      seen.add(e.src);
      if (!e.lo?.src) {
        out.push(`${key} 写しが無い`);
        continue;
      }
      if (!existsSync(join(SITE, "public", e.lo.src))) {
        out.push(`${key} 写しの絵が無い（${e.lo.src}）`);
        continue;
      }
      const ppu = (e.lo.h * (e.anchor?.[1] ?? 1)) / b.h;
      if (ppu < LO_PPU[0] || ppu > LO_PPU[1]) out.push(`${key} 1単位 ${r1(ppu)}px`);
      if (e.lo.of !== sha12(join(SITE, "public", e.src))) out.push(`${key} 元の絵が描き直されている`);
      /* 中くらいの写し（スマホの近景で元の絵の代わりに読む。#375・G-156） */
      if (!e.md?.src || !existsSync(join(SITE, "public", e.md.src))) {
        out.push(`${key} 中くらいの写しが無い`);
        continue;
      }
      const mppu = (e.md.h * (e.anchor?.[1] ?? 1)) / b.h;
      if (mppu < MD_PPU[0] || mppu > MD_PPU[1]) out.push(`${key} 中くらいの写し 1単位 ${r1(mppu)}px`);
      if (e.md.of !== e.lo.of) out.push(`${key} 中くらいの写しが古い`);
    }
  }
  return out;
}
/** 飾りの描いた背（ワールド単位）。目録の絵はその縮尺で、借りた絵は表の背で描く */
function propH(key) {
  const g = gameSize(key);
  const a = ART[key];
  if (g?.src && a) return g.h * (g.anchor?.[1] ?? 1) * a.k;
  return artSize(key)?.h ?? null;
}
function propProblems(def, heightOf = propH) {
  const out = [];
  const kinds = [...new Set(def.decor.map((d) => d.art))];
  for (const k of kinds) {
    const band = k.startsWith("tree-") ? PROP_H.tree : k.startsWith("lamp-") ? PROP_H.lamp : null;
    if (!band) continue;
    const h = heightOf(k);
    const t = h === null ? null : h / AVATAR_H;
    if (t === null || t < band[0] || t > band[1]) out.push(`${k} ${t === null ? "背が無い" : `${r1(t)}倍`}（${band[0]}〜${band[1]}）`);
  }
  return out;
}
if (!DECOR_ONLY) {
  const p = heightProblems(DEF);
  const n = makeGeo(DEF).buildings().length;
  row("建物", `高さ（家・施設 ${BUILD_H.house.join("〜")}・名所 ${BUILD_H.landmark.join("〜")}）`, p.length === 0, `${n - p.length}/${n}${p.length ? `。外: ${p.join("・")}` : ""}`);
  const c = clone(DEF);
  c.town.apps.h = BUILD_H.house[0] - 1;
  control("建物", `街の家 apps の背を ${BUILD_H.house[0] - 1} にした定義`, heightProblems(c));
  if (V4) {
    const bands = Object.entries(BAND_H).map(([k, [lo, hi]]) => `${k} ${lo}〜${hi}`).join("・");
    const homes = DEF.homes ?? [];
    row("建物", `型で描く建物の高さの帯（${bands}。VU-52）`, homes.length > 0 && p.length === 0, `${homes.length} 軒（旧市街 ${homes.filter((h) => h.band === "old").length}・新市街 ${homes.filter((h) => h.band === "new").length}・塔 ${homes.filter((h) => h.band === "tower").length}）`);
    const c2 = clone(DEF);
    const old = c2.homes.find((h) => h.band === "old");
    old.h = 310;
    control("建物", `旧市街の家 ${old.id} の背を 310 にした定義（旧市街の帯の外・新市街の帯の内）`, heightProblems(c2));
  }
  const q = propProblems(DEF);
  const kinds = [...new Set(DEF.decor.map((d) => d.art).filter((k) => k.startsWith("tree-") || k.startsWith("lamp-")))];
  row(
    "建物",
    `木の背 ${PROP_H.tree.join("〜")}倍・街灯 ${PROP_H.lamp.join("〜")}倍（主人公の背 ${AVATAR_H}）`,
    q.length === 0 && kinds.length > 0,
    `${kinds.length - q.length}/${kinds.length} 種（${kinds.map((k) => `${k.replace(/^(tree|lamp)-/, "")} ${r1(propH(k) / AVATAR_H)}`).join("・")}）${q.length ? `。外: ${q.join("・")}` : ""}`,
  );
  control("建物", "樅の木の背を 140 にした定義", propProblems(DEF, (k) => (k === "tree-fir-plain" ? 140 : propH(k))));
  const lp = loProblems(DEF);
  const ln = new Set(makeGeo(DEF).buildings().flatMap((b) => artKeysOf(DEF, b).map((k) => gameSize(k)?.lo?.src).filter(Boolean))).size;
  row("建物", `絵の小さい写し（1単位 ${LO_PPU.join("〜")}px）と中くらいの写し（${MD_PPU.join("〜")}px）・元の絵と同じ。tools/game/art_lo.py`, lp.length === 0 && ln > 0, `${ln}枚${lp.length ? `。外: ${lp.slice(0, 4).join("・")}` : ""}`);
  control(
    "建物",
    "観覧車の写しの `of` を1字変えた目録",
    loProblems(DEF, (k) => (k === "ferris-wheel:built" ? { ...gameSize(k), lo: { ...gameSize(k).lo, of: "x" + gameSize(k).lo.of.slice(1) } } : gameSize(k))),
  );
}

/* ------------------------------------------------------------ 2. 正面と並び（G-134） */

/**
 * 通りの並べ方の決まり。地区ごとの決まり（`townRules`。VU-53）を持つ島は、通りの地区（`PathDef.zone`）の決まりで数える。
 * 無い島・地区の無い通りは全島一律（G-134 の `STREET`）
 */
function ruleOf(def, street) {
  const zone = def.paths.find((p) => p.id === street)?.zone;
  return (zone && def.townRules?.[zone]) || STREET;
}
/** 隣り合う2軒の足元のあいだを、ほかの道・面が抜けるか（石段・路地・中庭が抜ける組は、間の決まりで数えない） */
function crossedBetween(def, street, a, b) {
  const x0 = a.foot[2];
  const x1 = b.foot[0];
  if (x1 - x0 < 4) return false;
  const ys = [Math.min(a.foot[1], b.foot[1]), Math.max(a.foot[3], b.foot[3])];
  for (let x = x0 + 2; x < x1; x += 6)
    for (let y = ys[0]; y <= ys[1]; y += 10) {
      if (def.paths.some((p) => p.id !== street && polyDist(x, y, p.pts) <= p.w / 2)) return true;
      if (def.areas.some((q) => inEllipse(x, y, q))) return true;
    }
  return false;
}

function frontProblems(def) {
  const roads = roadsOf(def);
  const out = [];
  for (const b of makeGeo(def).buildings()) {
    if (!b.street) {
      out.push(`${b.id} 通りが無い`);
      continue;
    }
    if (!roads.some((r) => r.id === b.street)) {
      out.push(`${b.id} 通り ${b.street} が道に無い`);
      continue;
    }
    const n = nearestRoad(roads, b.door[0], b.door[1]);
    if (n.id !== b.street) out.push(`${b.id} いちばん近いのは ${n.id}（通りは ${b.street}）`);
  }
  return out;
}
/** 前庭の奥行き（戸口から自分の通りのふちまで）。帯の外と、通りごとの差 */
function yardProblems(def) {
  const roads = roadsOf(def);
  const band = [];
  const spread = [];
  const per = {};
  for (const [st, list] of streetsOf(def)) {
    const road = roads.find((r) => r.id === st);
    if (!road) continue;
    const R = ruleOf(def, st);
    const ys = list.map((b) => ({ id: b.id, yard: polyDist(b.door[0], b.door[1], road.pts) - road.w / 2 }));
    per[st] = ys;
    for (const y of ys) if (y.yard < R.yard.min || y.yard > R.yard.max) band.push(`${y.id} ${r1(y.yard)}`);
    const v = ys.map((y) => y.yard);
    if (R.yard.spread !== null && v.length > 1 && Math.max(...v) - Math.min(...v) > R.yard.spread) spread.push(`${st} 差 ${r1(Math.max(...v) - Math.min(...v))}`);
  }
  return { band, spread, per };
}
/** 同じ通りの隣り合う建物の足元の隙間（横の通りは x の順、縦の通りは y の順） */
function gapProblems(def) {
  const roads = roadsOf(def);
  const band = [];
  const spread = [];
  const all = [];
  for (const [st, list] of streetsOf(def)) {
    const road = roads.find((r) => r.id === st);
    if (!road || list.length < 2) continue;
    const R = ruleOf(def, st);
    const h = horizontalAt(road, list[0].door[0], list[0].door[1]);
    const s = [...list].sort((a, b) => (h ? a.foot[0] - b.foot[0] : a.foot[1] - b.foot[1]));
    const gaps = [];
    for (let i = 0; i < s.length - 1; i++) {
      const g = h ? s[i + 1].foot[0] - s[i].foot[2] : s[i + 1].foot[1] - s[i].foot[3];
      /* 地区ごとの決まりの島: あいだを別の道・面が抜ける組（石段・路地・交差する大通り・中庭）は数えない */
      if (def.townRules && h && crossedBetween(def, st, s[i], s[i + 1])) continue;
      gaps.push(g);
      all.push(g);
      if (g < R.gap.min || g > R.gap.max) band.push(`${st} ${s[i].id}〜${s[i + 1].id} ${r1(g)}`);
    }
    if (R.gap.spread !== null && gaps.length && Math.max(...gaps) - Math.min(...gaps) > R.gap.spread) spread.push(`${st} 差 ${r1(Math.max(...gaps) - Math.min(...gaps))}`);
  }
  return { band, spread, all };
}
/** 足元の道側のふち（横の通りは下のふちの y、縦の通りは道に近いほうの x）の差 */
function alignProblems(def) {
  const roads = roadsOf(def);
  const out = [];
  for (const [st, list] of streetsOf(def)) {
    const road = roads.find((r) => r.id === st);
    if (!road || list.length < 2) continue;
    const R = ruleOf(def, st);
    if (R.align === null) continue;
    const h = horizontalAt(road, list[0].door[0], list[0].door[1]);
    const edge = list.map((b) => {
      if (h) return b.foot[3];
      const roadX = road.pts[0][0];
      return Math.abs(b.foot[0] - roadX) < Math.abs(b.foot[2] - roadX) ? b.foot[0] : b.foot[2];
    });
    if (Math.max(...edge) - Math.min(...edge) > R.align) out.push(`${st} 差 ${r1(Math.max(...edge) - Math.min(...edge))}`);
  }
  return out;
}
if (!DECOR_ONLY) {
  const nB = makeGeo(DEF).buildings().length;
  const f = frontProblems(DEF);
  row("並び", "正面: 戸口にいちばん近い道の区間が、その建物の通り", f.length === 0, `${nB - f.length}/${nB}${f.length ? `。外: ${f.slice(0, 4).join("・")}` : ""}`);
  {
    const c = clone(DEF);
    c.town.kitchen.street = "town-avenue-s";
    control("並び", "街の家 kitchen の通りを南の大通りにした定義", frontProblems(c));
  }
  const y = yardProblems(DEF);
  const yv = Object.values(y.per)
    .flat()
    .map((q) => q.yard);
  row("並び", `前庭の奥行き ${STREET.yard.min}〜${STREET.yard.max}`, y.band.length === 0, `${yv.length - y.band.length}/${yv.length}（${r1(Math.min(...yv))}〜${r1(Math.max(...yv))}）${y.band.length ? `。外: ${y.band.slice(0, 4).join("・")}` : ""}`);
  {
    const c = clone(DEF);
    c.town.map.y -= 25;
    control("並び", "街の家 map の戸口を 25 北へ寄せた定義（前庭 65）", yardProblems(c).band);
  }
  row("並び", `前庭の奥行きの差が通りごとに ${STREET.yard.spread} 以内`, y.spread.length === 0, `${Object.keys(y.per).length - y.spread.length}/${Object.keys(y.per).length} 本${y.spread.length ? `。外: ${y.spread.join("・")}` : ""}`);
  {
    const c = clone(DEF);
    c.town.map.y -= 5;
    control("並び", "街の家 map の戸口を 5 北へ寄せた定義（差 5）", yardProblems(c).spread);
  }
  const g = gapProblems(DEF);
  row("並び", `隣り合う建物の間 ${STREET.gap.min}〜${STREET.gap.max}`, g.band.length === 0, `${g.all.length - g.band.length}/${g.all.length}（${Math.min(...g.all)}〜${Math.max(...g.all)}）${g.band.length ? `。外: ${g.band.slice(0, 4).join("・")}` : ""}`);
  {
    const c = clone(DEF);
    c.town.map.x -= 30;
    control("並び", "街の家 map を 30 西へずらした定義（間 70）", gapProblems(c).band);
  }
  row("並び", `建物の間の差が通りごとに ${STREET.gap.spread} 以内`, g.spread.length === 0, g.spread.length ? `外: ${g.spread.join("・")}` : "外 0");
  {
    const c = clone(DEF);
    /* Ver.4 の島は map の両どなりのうち東の間を石段が抜ける（数えない）ので、西の間だけで差 10 にする */
    c.town.map.x -= V4 ? 10 : 5;
    control("並び", `街の家 map を ${V4 ? 10 : 5} 西へずらした定義（差 10）`, gapProblems(c).spread);
  }
  const a = alignProblems(DEF);
  row("並び", `足元の道側のふちの差が通りごとに ${STREET.align} 以内`, a.length === 0, a.length ? `外: ${a.join("・")}` : "外 0");
  {
    const c = clone(DEF);
    c.town.map.y -= 3;
    control("並び", "街の家 map の足元を 3 北へずらした定義", alignProblems(c));
  }
  if (V4) {
    const R = DEF.townRules;
    const zoneOf = (st) => DEF.paths.find((q) => q.id === st)?.zone ?? "—";
    const per = (z) => Object.entries(y.per).filter(([st]) => zoneOf(st) === z).flatMap(([, v]) => v.map((q) => q.yard));
    /* 地区の通りの外れ（「<通り> ...」で始まる行）だけを拾う */
    const inZone = (list, z) => list.filter((m) => zoneOf(m.split(" ")[0]) === z || (DEF.homes ?? []).some((h) => h.zone === z && m.startsWith(`${h.id} `)));
    const oy = per("old");
    const oBad = [...inZone(y.band, "old"), ...inZone(g.band, "old")];
    row("並び", `旧市街の前庭 ${R.old.yard.min}〜${R.old.yard.max}・間 ${R.old.gap.min}〜${R.old.gap.max}・足元の線は路地に沿う（VU-53）`, oBad.length === 0 && oy.length > 0, `前庭 ${oy.length} 軒（${r1(Math.min(...oy))}〜${r1(Math.max(...oy))}）${oBad.length ? `。外: ${oBad.slice(0, 4).join("・")}` : ""}`);
    const ny = per("new");
    const nBad = [...inZone(y.band, "new"), ...inZone(y.spread, "new"), ...inZone(g.band, "new"), ...inZone(g.spread, "new"), ...inZone(a, "new")];
    row("並び", `新市街の前庭 ${R.new.yard.min}〜${R.new.yard.max}（差 ${R.new.yard.spread}）・間 ${R.new.gap.min}〜${R.new.gap.max}（差 ${R.new.gap.spread}）・足元の線の差 ${R.new.align}（VU-53）`, nBad.length === 0 && ny.length > 0, `前庭 ${ny.length} 軒（${r1(Math.min(...ny))}〜${r1(Math.max(...ny))}）${nBad.length ? `。外: ${nBad.slice(0, 4).join("・")}` : ""}`);
    const c = clone(DEF);
    const h = c.homes.find((q) => q.zone === "old" && q.role === "home");
    h.y -= 25;
    control("並び", `旧市街の家 ${h.id} の戸口を 25 北へ寄せた定義（前庭が 20 を超える）`, yardProblems(c).band);
    const c2 = clone(DEF);
    const list = c2.homes.filter((q) => q.zone === "old" && q.role === "home").sort((p, q) => p.x - q.x);
    const pair = list.find((q, i) => list[i + 1] && list[i + 1].street === q.street && list[i + 1].x - list[i + 1].footprint.w / 2 - (q.x + q.footprint.w / 2) < 30);
    pair.footprint = { ...pair.footprint, w: pair.footprint.w - 60 };
    pair.x -= 30;
    control("並び", `旧市街の家 ${pair.id} を 60 細くした定義（東どなりとの間が 30 を超える）`, gapProblems(c2).band);
  }
}

/* ------------------------------------------------------------ 3. 道の格と幅（G-135） */

function roadProblems(def) {
  const out = [];
  for (const p of def.paths) {
    const band = STREET.road[p.grade];
    if (!band) out.push(`${p.id} 格が無い`);
    else if (p.w < band[0] || p.w > band[1]) out.push(`${p.id} ${p.grade} ${p.w}（${band.join("〜")}）`);
  }
  /* 橋の板: 両の端につながる道の格（大通りがあれば大通り）の幅の帯に入る */
  for (const b of def.bridges) {
    /* 建つまで無い橋（`dayOne: false`）の道は、川の土手の手前で終える（橋の無いあいだ、道が川の上で切れて見えない。第3周） */
    const reach = b.dayOne === false ? 70 : 4;
    const touch = def.paths.filter((p) => b.ends.some(([x, y]) => polyDist(x, y, p.pts) <= reach));
    if (!touch.length) {
      out.push(`橋 ${b.id} につながる道が無い`);
      continue;
    }
    const grade = touch.some((p) => p.grade === "avenue") ? "avenue" : touch.every((p) => p.grade === "lane") ? "lane" : "alley";
    const band = STREET.road[grade];
    if (b.walkW < band[0] || b.walkW > band[1]) out.push(`橋 ${b.id} 板 ${b.walkW}（つながる道は ${grade} ${band.join("〜")}）`);
  }
  return out;
}
if (!DECOR_ONLY) {
  const p = roadProblems(DEF);
  const n = DEF.paths.length + DEF.bridges.length;
  const av = DEF.paths.filter((q) => q.grade === "avenue").length;
  row(
    "道",
    `格と幅（大通り ${STREET.road.avenue.join("〜")}・路地 ${STREET.road.alley.join("〜")}・旧市街の細い路地と石段 ${STREET.road.lane.join("〜")}・橋の板は道の格）`,
    p.length === 0,
    `${n - p.length}/${n}（大通り ${av}・路地 ${DEF.paths.length - av}・橋 ${DEF.bridges.length}）${p.length ? `。外: ${p.slice(0, 4).join("・")}` : ""}`,
  );
  const c = clone(DEF);
  c.paths.find((q) => q.grade === "avenue").w = STREET.road.avenue[0] - 1;
  c.bridges.find((b) => b.id === "town-bridge").walkW = 84;
  control("道", "大通り1本の幅を 149・町の橋の板を 84 にした定義", roadProblems(c));
}

/* ------------------------------------------------------------ 4. 地区（G-136） */

/** 地区と、その中に在るはずの施設。Ver.4 の島は都市の形の3つの地区（VU-48・VU-57） */
const DISTRICT_WANT = V4
  ? {
      ring: Object.keys(DEF.town).map((k) => `town:${k}`),
      oldtown: ["kitchen", "recipe", "market", "inn"],
      newtown: ["store", "petshop", "seedShed"],
    }
  : {
      town: Object.keys(DEF.town).map((k) => `town:${k}`),
      cooking: ["kitchen", "recipe", "market", "store"],
      garden: ["farm", "seedShed"],
      pet: ["petshop", "wardrobe", "vet"],
      errand: ["coop", "errand"],
    };
function districtProblems(def) {
  const g = makeGeo(def);
  const out = [];
  const standOf = (id) => {
    const s = g.spotById(id);
    if (s) return [s.x, s.y];
    const f = newFacilities(def).find(([k]) => k === id);
    return f ? f[1].stand : null;
  };
  for (const [id, want] of Object.entries(DISTRICT_WANT)) {
    const d = (def.districts ?? []).find((q) => q.id === id);
    if (!d) {
      out.push(`${id} が無い`);
      continue;
    }
    const miss = want.filter((w) => !d.spots.includes(w));
    if (miss.length) out.push(`${id} に ${miss.join("・")} が無い`);
    for (const w of want) {
      const at = standOf(w);
      if (!at) out.push(`${id}: ${w} の置き場が無い`);
      else if (!inRect(at[0], at[1], d.box, 60)) out.push(`${id}: ${w} が範囲の外`);
    }
  }
  return out;
}
if (!DECOR_ONLY) {
  const p = districtProblems(DEF);
  const summary = Object.entries(DISTRICT_WANT)
    .map(([k, v]) => `${k} ${v.length}`)
    .join("・");
  row("地区", `${Object.keys(DISTRICT_WANT).length}つの地区が名前と範囲を持ち、決めた施設がその中に在る`, p.length === 0, p.length ? p.slice(0, 4).join("・") : summary);
  const c = clone(DEF);
  if (V4) c.districts.find((d) => d.id === "oldtown").spots = ["kitchen", "recipe", "market"];
  else c.districts.find((d) => d.id === "pet").spots = ["petshop", "wardrobe"];
  control("地区", V4 ? "旧市街から宿を外した定義" : "ペットの地区から動物病院を外した定義", districtProblems(c));
}

/* ------------------------------------------------------------ 5. 歩く秒（G-133） */

function walkProblems(def) {
  const wp = makeGeo(def).walkPlan();
  const district = [];
  for (const [id, s] of Object.entries(wp.districts)) {
    if (id === "town" || id === "ring") continue;
    if (!(s >= WALK_SEC.district[0] && s <= WALK_SEC.district[1])) district.push(`${id} ${s}`);
  }
  const inside = [];
  /* Ver.4 の島の地区は都市の形（旧市街・新市街）で、施設どうしの秒は物語の表（VS-11 表2-2）で数える（地区の配置の自己テスト S-2） */
  if (!def.townRules) for (const [id, v] of Object.entries(wp.inDistrict)) for (const p of v.pairs) if (!(p.s <= WALK_SEC.inDistrict)) inside.push(`${id} ${p.a}〜${p.b} ${p.s}`);
  const landmark = Object.entries(wp.landmarks)
    .filter(([, s]) => !(s <= WALK_SEC.landmark))
    .map(([id, s]) => `${id} ${s}`);
  const across = wp.across <= WALK_SEC.across ? [] : [`${wp.across}`];
  return { wp, district, inside, landmark, across };
}
const W = DECOR_ONLY ? null : walkProblems(DEF);
if (W) {
  const { wp } = W;
  const ds = Object.entries(wp.districts).filter(([k]) => k !== "town" && k !== "ring");
  row("歩く", `広場の真ん中 → 地区の入口 ${WALK_SEC.district.join("〜")} 秒`, W.district.length === 0, `${ds.map(([k, s]) => `${k} ${s}`).join("・")}${W.district.length ? `。外: ${W.district.join("・")}` : ""}`);
  {
    const c = clone(DEF);
    c.districts.find((d) => d.id === (V4 ? "oldtown" : "cooking")).entrance = [DEF.square.x, DEF.square.y];
    control("歩く", `${V4 ? "旧市街" : "料理の地区"}の入口を広場の真ん中にした定義`, walkProblems(c).district);
  }
  const pairs = Object.values(wp.inDistrict).flatMap((v) => v.pairs);
  const worst = Object.entries(wp.inDistrict)
    .map(([k, v]) => `${k} ${v.worst ? `${v.worst.s}（${v.worst.a}〜${v.worst.b}）` : "—"}`)
    .join("・");
  if (!V4) row("歩く", `地区の中の施設どうし（戸口から戸口）${WALK_SEC.inDistrict} 秒以内`, W.inside.length === 0, `${pairs.length - W.inside.length}/${pairs.length} 組。いちばん遠い組: ${worst}${W.inside.length ? `。外: ${W.inside.join("・")}` : ""}`);
  if (!V4) {
    const c = clone(DEF);
    c.districts.find((d) => d.id === "errand").spots = ["coop", "errand", "town:about"];
    control("歩く", "おつかいの地区に街の家 about を入れた定義", walkProblems(c).inside);
  }
  const lm = Object.entries(wp.landmarks).sort((a, b) => b[1] - a[1]);
  row("歩く", `広場の真ん中 → 名所の予定地 ${WALK_SEC.landmark} 秒以内`, W.landmark.length === 0, `${lm.length - W.landmark.length}/${lm.length}（いちばん遠い ${lm[0]?.[0]} ${lm[0]?.[1]} 秒）${W.landmark.length ? `。外: ${W.landmark.join("・")}` : ""}`);
  {
    /* 予定地1つの立つ所を、道の網から 240 より遠い所へ置いた定義（網に乗れず、着かない） */
    const c = clone(DEF);
    const p = c.plotSites.find((q) => q.id === "honey-fair");
    p.stand = [p.x, p.y - p.d - 400];
    control("歩く", "名所 honey-fair の立つ所を道から離した定義", walkProblems(c).landmark);
  }
  row("歩く", `島の端から端 ${WALK_SEC.across} 秒以内`, W.across.length === 0, `${wp.across} 秒（${wp.acrossEnds.map((p) => `(${p.join(", ")})`).join(" 〜 ")}）`);
  {
    const c = clone(DEF);
    /* Ver.4 の島（--def）は宿の通り `inn-street` も東西をつなぐので、それも外す（いまの島には無い） */
    /* Ver.4 の島は、島の外へ出る大通りと東の通りを外す（東西の行き来が海沿いの大通りへ回り道になる） */
    const cut = V4 ? ["ring", "boulevard"] : ["town-avenue-n", "inn-street"];
    c.paths = c.paths.filter((p) => !cut.includes(p.id));
    control("歩く", V4 ? "環状の大通りと島の外へ出る大通りを外した定義（回り道になる）" : "街の北の大通りを外した定義（回り道になる）", walkProblems(c).across);
  }
}

/* ------------------------------------------------------------ 6. 空き地（G-137） */

/** 森として数える木の冠の半径（木の絵の幅の半分ほど） */
const WOOD_R = 90;
/**
 * 歩ける陸（砂浜の帯の内側）のうち、建物・道・広場・森・畑・予定地・水辺のどれでもない升を数え、
 * 240 四方（升 12×12）がまるごと空いている所を返す。建物と予定地の足元・川・崖は歩けないので、はじめから外れる
 */
function emptySquares(def) {
  const g = makeGeo(def);
  const C = STREET.emptyCell;
  const N = Math.round(STREET.emptySquare / C);
  const GW = Math.ceil(def.world.w / C);
  const GH = Math.ceil(def.world.h / C);
  const trees = def.decor.filter((d) => d.art.startsWith("tree-"));
  const B = 200;
  const bucket = new Map();
  for (const t of trees) {
    const k = `${Math.floor(t.x / B)},${Math.floor(t.y / B)}`;
    if (!bucket.has(k)) bucket.set(k, []);
    bucket.get(k).push(t);
  }
  const wooded = (x, y) => {
    const bi = Math.floor(x / B);
    const bj = Math.floor(y / B);
    for (let j = bj - 1; j <= bj + 1; j++) for (let i = bi - 1; i <= bi + 1; i++) for (const t of bucket.get(`${i},${j}`) ?? []) if (Math.hypot(t.x - x, t.y - y) <= WOOD_R) return true;
    return false;
  };
  const roads = roadsOf(def);
  const pier = def.errand.pier;
  /* 建物と予定地の足元（絵の届いていない予定地・施設は歩けるが、置き場として埋まっている） */
  const feet = g.buildings().map((b) => b.foot);
  const free = new Uint8Array(GW * GH);
  let land = 0;
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = (i + 0.5) * C;
      const y = (j + 0.5) * C;
      if (!g.walkable(x, y) || !g.onLand(x, y, def.sand) || g.inBank(x, y)) continue;
      land++;
      if (roads.some((r) => polyDist(x, y, r.pts) <= r.w / 2)) continue;
      if (segDist(x, y, pier.from, pier.to) <= pier.w / 2) continue;
      if (def.areas.some((a) => inEllipse(x, y, a))) continue;
      if (def.farm && inRect(x, y, def.farm.box)) continue;
      if (feet.some((f) => inRect(x, y, f))) continue;
      if (wooded(x, y)) continue;
      free[j * GW + i] = 1;
    }
  /* 升 N×N がまるごと空いているか（累積の和） */
  const S = new Int32Array((GW + 1) * (GH + 1));
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) S[(j + 1) * (GW + 1) + i + 1] = free[j * GW + i] + S[j * (GW + 1) + i + 1] + S[(j + 1) * (GW + 1) + i] - S[j * (GW + 1) + i];
  const hits = [];
  for (let j = 0; j + N <= GH; j++)
    for (let i = 0; i + N <= GW; i++) {
      const s = S[(j + N) * (GW + 1) + i + N] - S[j * (GW + 1) + i + N] - S[(j + N) * (GW + 1) + i] + S[j * (GW + 1) + i];
      if (s === N * N) hits.push([i * C, j * C]);
    }
  return { hits, land, trees: trees.length };
}
if (!DECOR_ONLY) {
  const e = emptySquares(DEF);
  const at = e.hits
    .slice(0, 3)
    .map((p) => `(${p.join(", ")})`)
    .join("・");
  row("空き地", `歩ける陸に ${STREET.emptySquare} 四方の空き地が無い（升 ${STREET.emptyCell}・森は木の冠 ${WOOD_R}）`, e.hits.length === 0, `空き ${e.hits.length} か所${e.hits.length ? `（左上 ${at}）` : ""}。陸 ${e.land} 升・木 ${e.trees}`);
  /* 対照: 道からいちばん遠い木のまわり 500 四方の木を抜いた定義 */
  const c = clone(DEF);
  const roads = roadsOf(DEF);
  const trees = DEF.decor.filter((d) => d.art.startsWith("tree-"));
  const deep = trees.reduce((m, t) => {
    const d = Math.min(...roads.map((r) => polyDist(t.x, t.y, r.pts) - r.w / 2));
    return !m || d > m.d ? { t, d } : m;
  }, null);
  if (deep) c.decor = c.decor.filter((d) => !(d.art.startsWith("tree-") && Math.abs(d.x - deep.t.x) < 250 && Math.abs(d.y - deep.t.y) < 250));
  control(
    "空き地",
    `道からいちばん遠い木 (${deep?.t.x}, ${deep?.t.y}) のまわり 500 四方の木を抜いた定義`,
    emptySquares(c).hits.map((p) => `(${p.join(", ")})`),
  );
}

/**
 * 森は町の外だけ（VU-54。Ver.4 の島）。区 `woods` の木が町の外形（`townArea`）の中に無いか
 * @param def 定義
 * @return 町の中に入った木
 */
function woodsInTown(def) {
  const inPoly = (x, y, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  return def.decor.filter((d) => d.zone === "woods" && (def.townArea ?? []).some((p) => inPoly(d.x, d.y, p))).map((d) => `${d.art}(${d.x},${d.y})`);
}
if (V4 && !DECOR_ONLY) {
  const w = woodsInTown(DEF);
  const n = DEF.decor.filter((d) => d.zone === "woods").length;
  row("空き地", "森（区 woods の木）は町の外形の外だけ（VU-54）", w.length === 0 && n > 0 && (DEF.townArea ?? []).length > 0, `森の木 ${n} 本・町の中 ${w.length}${w.length ? `（${w.slice(0, 3).join("・")}）` : ""}`);
  const c = clone(DEF);
  c.decor.push({ art: "tree-fir-snow", x: DEF.square.x, y: DEF.square.y + 120, r: 18, zone: "woods" });
  control("空き地", "広場の南に森の木を1本足した定義", woodsInTown(c));
}

/* ------------------------------------------------------------ 7. 当たり（降り立つ点から着く・立つ所・川・飾り・畑） */

const geo = makeGeo(DEF);
/** 描き手と同じ当たり（飾り・柱・かまど・ツリー・冒険の入口の門の柱）。`hypot(dx, dy·2) ≥ r + pad` */
function obstaclesOf() {
  const ob = [];
  for (const d of DEF.decor) {
    if (d.r) ob.push({ x: d.x, y: d.y, r: d.r });
    for (const px of DEF.posts[d.art] ?? []) ob.push({ x: d.x + (d.flip ? -px : px), y: d.y - 4, r: 9 });
  }
  /* Ver.4 の島は V3 のかまどの輪と野鳥冒険の門を持たない（VU-59。コンロは宿の中庭の置き場 `STOVES4`） */
  if (!V4) for (const s of Object.values(geo.stoveAt)) ob.push({ x: s.x, y: s.y - 4, r: 30 });
  if (DEF.centerpiece) ob.push({ x: DEF.centerpiece.x, y: DEF.centerpiece.y, r: DEF.centerpiece.r });
  if (!DEF.noErrand) for (const [x, y] of DEF.errand.posts) ob.push({ x, y, r: 12 });
  return ob;
}
const OBB = 160;
const obBucket = new Map();
for (const o of obstaclesOf()) {
  const k = `${Math.floor(o.x / OBB)},${Math.floor(o.y / OBB)}`;
  if (!obBucket.has(k)) obBucket.set(k, []);
  obBucket.get(k).push(o);
}
const GW = Math.ceil(DEF.world.w / CELL);
const GH = Math.ceil(DEF.world.h / CELL);
function clearAt(x, y, pad = 8) {
  if (!geo.walkable(x, y)) return false;
  const bi = Math.floor(x / OBB);
  const bj = Math.floor(y / OBB);
  for (let j = bj - 1; j <= bj + 1; j++) for (let i = bi - 1; i <= bi + 1; i++) for (const o of obBucket.get(`${i},${j}`) ?? []) if (Math.hypot(x - o.x, (y - o.y) * 2) < o.r + pad) return false;
  return true;
}
function grid() {
  const free = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) free[j * GW + i] = clearAt((i + 0.5) * CELL, (j + 0.5) * CELL) ? 1 : 0;
  return free;
}
const cellOf = (x, y) => Math.min(GH - 1, Math.max(0, Math.floor(y / CELL))) * GW + Math.min(GW - 1, Math.max(0, Math.floor(x / CELL)));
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
      const d = Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - y);
      if (d < bd) [bd, best] = [d, j * GW + i];
    }
  return best;
}
/** 升の上の届く所（8方向・角を切らない） */
function reach(free, start) {
  const seen = new Uint8Array(GW * GH);
  const q = [start];
  seen[start] = 1;
  while (q.length) {
    const c = q.pop();
    const i = c % GW;
    const j = Math.floor(c / GW);
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
        const n = nj * GW + ni;
        if (!free[n] || seen[n]) continue;
        if (di && dj && (!free[j * GW + ni] || !free[nj * GW + i])) continue;
        seen[n] = 1;
        q.push(n);
      }
  }
  return seen;
}
if (!DECOR_ONLY) {
  const targets = [
    ...geo.spots.map((s) => [s.id, [s.x, s.y]]),
    ...newFacilities(DEF).map(([id, h]) => [id, h.stand]),
    ...(DEF.noErrand ? [] : [["errand:pier-end", [DEF.errand.pier.to[0], DEF.errand.pier.to[1] - 12]]]),
    ...(DEF.homes ?? []).filter((h) => h.spot).map((h) => [h.id, h.stand]),
  ];
  geo.setOpen({});
  const free = grid();
  const seen = reach(free, nearestFree(free, DEF.spawn.x, DEF.spawn.y));
  const un = targets.filter(([, at]) => {
    const c = nearestFree(free, at[0], at[1]);
    return c < 0 || !seen[c];
  });
  row("当たり", `降り立つ点から歩いて着く（初日の橋・升 ${CELL}・飾りの当たり込み）`, un.length === 0, `${targets.length - un.length}/${targets.length}${un.length ? `。着かない: ${un.map((t) => t[0]).join("・")}` : ""}`);
  const blocked = targets.filter(([, at]) => !geo.walkable(at[0], at[1])).map((t) => t[0]);
  row("当たり", "立つ所がみな歩ける（遊び場・家・予定地・新しい施設）", blocked.length === 0, `${targets.length - blocked.length}/${targets.length}${blocked.length ? `。歩けない: ${blocked.join("・")}` : ""}`);

  const count = (open) => {
    geo.setOpen(open);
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
  row("当たり", "橋の板の外の川の上を歩けない", n0 === 0 && n1 === 0, `中心線 ${all} 点（10 単位ごと）: 初日 ${n0}・銅像の橋が建ったあと ${n1}`);
  const sb = DEF.bridges.find((b) => b.plot);
  if (sb) {
    const scan = (open) => {
      geo.setOpen(open);
      let wet = 0;
      const [[ax, ay], [bx, by]] = sb.ends;
      for (let k = 0; k <= 50; k++) if (!geo.walkable(ax + ((bx - ax) * k) / 50, ay + ((by - ay) * k) / 50)) wet++;
      geo.setOpen({});
      return wet;
    };
    const before = scan({});
    const after = scan({ [sb.plot]: true });
    row("当たり", `${sb.id} は建つ前は渡れない・建つと渡れる`, before > 0 && after === 0, `板の線 51 点のうち歩けない: 建つ前 ${before}・建ったあと ${after}`);
  }

  /* 飾りの足元: 道の歩ける幅・川・建物と予定地の足元・橋 */
  const feetOf = (d) => {
    const posts = DEF.posts[d.art];
    return posts ? posts.map((px) => [d.x + (d.flip ? -px : px), d.y - 4]) : [[d.x, d.y]];
  };
  const roads = roadsOf(DEF).filter((r) => !r.bridge);
  const onPath = [];
  const wet = [];
  const onFoot = [];
  const onBridge = [];
  const feet = geo.buildings().map((b) => b.foot);
  /* 通りの上に置く物（市場の屋台・飲食店の看板とテラス席・乗り場に停まったバス。VU-57）は、道の幅の上でよい */
  const ON_STREET = new Set(["market", "eats-oldtown", "eats-ring", "eats-newtown", "terminal"]);
  for (const d of DEF.decor) {
    for (const [x, y] of feetOf(d)) {
      if (!(V4 && ON_STREET.has(d.zone)) && roads.some((p) => polyDist(x, y, p.pts) < p.w / 2)) onPath.push(d);
      if (geo.inRiver(x, y)) wet.push(d);
      if (feet.some((f) => inRect(x, y, f))) onFoot.push(d);
      if (geo.bridges.some((b) => segDist(x, y, b.ends[0], b.ends[1]) < b.artW / 2)) onBridge.push(d);
    }
  }
  const n = DEF.decor.length;
  const names = (a) => [...new Set(a.map((d) => `${d.art}(${d.x},${d.y})`))].slice(0, 4).join("・");
  row("飾り", "足元が道の歩ける幅に乗らない", onPath.length === 0, `${n - new Set(onPath).size}/${n}${onPath.length ? `。乗る: ${names(onPath)}` : ""}`);
  const hit = [...wet, ...onFoot, ...onBridge];
  row("飾り", "足元が川・建物と予定地の足元・橋に乗らない", hit.length === 0, `川 ${wet.length}・足元 ${onFoot.length}・橋 ${onBridge.length}${hit.length ? `（${names(hit)}）` : ""}`);
}

/* 畑（決定の記録 0066・G-136 の園芸）: 柵の外形が雪の野の上で、崖・川・道・建物と予定地の足元に掛からない */
function farmProblems(def, F) {
  const g = makeGeo(def);
  const B = F.box;
  const out = [];
  const edge = [];
  for (let x = B[0]; x <= B[2]; x += 2) edge.push([x, B[1]], [x, B[3]]);
  for (let y = B[1]; y <= B[3]; y += 2) edge.push([B[0], y], [B[2], y]);
  const inside = [];
  for (let x = B[0]; x <= B[2]; x += 4) for (let y = B[1]; y <= B[3]; y += 4) inside.push([x, y]);
  const sand = edge.filter(([x, y]) => !g.onLand(x, y, def.sand)).length;
  if (sand) out.push(`砂浜に掛かる ${sand} 点`);
  const cliff = inside.filter(([x, y]) => g.inCliff(x, y)).length;
  if (cliff) out.push(`崖 ${cliff} 点`);
  const wetN = inside.filter(([x, y]) => g.inBank(x, y) || g.inPond(x, y) || g.inSpring(x, y)).length;
  if (wetN) out.push(`川・池・湯 ${wetN} 点`);
  const paths = def.paths.filter((p) => inside.concat(edge).some(([x, y]) => polyDist(x, y, p.pts) < p.w / 2));
  if (paths.length) out.push(`道 ${paths.map((p) => p.id).join("・")}`);
  const over = (r) => r[0] < B[2] && r[2] > B[0] && r[1] < B[3] && r[3] > B[1];
  const feet = g.buildings().filter((b) => over(b.foot));
  if (feet.length) out.push(`足元 ${feet.map((b) => b.id).join("・")}`);
  const decor = def.decor.filter((d) => inRect(d.x, d.y, B));
  if (decor.length) out.push(`柵の中の飾り ${decor.map((d) => `${d.art}(${d.x},${d.y})`).join("・")}`);
  return out;
}
if (DEF.farm && !DECOR_ONLY) {
  const F = DEF.farm;
  const ng = farmProblems(DEF, F);
  row("畑", "柵の外形が雪の野の上で、崖・川・道・建物と予定地の足元に掛からない", ng.length === 0, `柵 x ${F.box[0]}〜${F.box[2]}・y ${F.box[1]}〜${F.box[3]}${ng.length ? `。${ng.join("・")}` : "。掛かり 0"}`);
  const c = clone(DEF);
  c.farm.box = [F.box[0], F.box[1] + 50, F.box[2], F.box[3] + 50];
  control("畑", "柵の外形を 50 南へずらした定義（通りに掛かる）", farmProblems(c, c.farm));
  const standOk = geo.walkable(F.stand[0], F.stand[1]);
  const beds = Object.keys(geo.fieldAt).length;
  row(
    "畑",
    "門の前が歩ける・区画の置き場が FIELDS の数ぶん在る",
    standOk && beds === FIELDS.length && F.beds.length >= FIELDS.length,
    `門の前 (${F.stand.join(", ")}) ${standOk ? "歩ける" : "歩けない"}・置き場 ${F.beds.length}・FIELDS ${FIELDS.length}`,
  );
  /* 畑の中は歩ける（G-150。あやと 2026-12-09「畑の中を、歩けるようにして欲しい」）: 門の間と、門のすぐ内と、どの畝のまん中も歩ける。
     見る点は、いまの定義の門と畝から取る（対照の定義でも同じ点を見る） */
  const farmInside = (def) => {
    const g = makeGeo(def);
    const out = [];
    const [gx, gy] = F.gate;
    if (!g.walkable(gx, gy)) out.push(`門の間 (${gx}, ${gy})`);
    if (!g.walkable(gx, gy - 24)) out.push(`門のすぐ内 (${gx}, ${gy - 24})`);
    for (const [bx, by] of F.beds) if (!g.walkable(bx, by - F.bed.d / 2)) out.push(`畝 (${bx}, ${by})`);
    return out;
  };
  const inside = farmInside(DEF);
  row("畑", "畑の中を歩ける（門の間・門のすぐ内・どの畝のまん中も）", inside.length === 0, inside.length ? `歩けない: ${inside.join("・")}` : `門 1・畝 ${F.beds.length} とも歩ける`);
  const shut = clone(DEF);
  shut.farm.gate = [F.box[0] - 300, F.gate[1]];
  control("畑", "門を柵の外へずらした定義（柵が閉じて中へ入れない）", farmInside(shut));
}

/* ------------------------------------------------------------ 飾りを置き直す（--decor） */

/**
 * 決まりから飾りを置く（種つき。同じ定義からは毎回同じ座標）。
 * - **森**: 歩ける陸のうち、道・建物の並び（足元・前庭・建物の間の路地）・広場・畑・立つ所・水辺から離れた所に、
 *   ずらした六角の格子（間 150）で木を置く（G-137 の「空いた所は森」）。街に近い所は電球の樅と菩提樹を混ぜる
 * - **街灯**: 建物の並ぶ通りの、建物の間の路地の口（前庭の線）と並びの両端。広場のふち
 * - **広場の物**: ベンチ・湧き水・焼き栗の屋台・ホットワインの樽・雪だるま（広場のふち）
 */
function placeDecor(def) {
  const g = makeGeo(def);
  const R = rng(1634);
  const out = [];
  const roads = roadsOf(def);
  const pier = def.errand.pier;
  const bl = g.buildings();
  /* 建物の並び（足元から前庭の道のふちまで。建物の間の路地も含む）。通りごと */
  const bands = [];
  for (const [, list] of streetsOf(def)) {
    bands.push([
      Math.min(...list.map((b) => b.foot[0])) - 40,
      Math.min(...list.map((b) => b.foot[1])) - 30,
      Math.max(...list.map((b) => b.foot[2])) + 40,
      Math.max(...list.map((b) => b.door[1])) + STREET.yard.max + 10,
    ]);
  }
  const stands = [...g.spots.map((s) => [s.x, s.y]), ...newFacilities(def).map(([, h]) => h.stand), [def.spawn.x, def.spawn.y]];
  const sq = def.square;
  const treeOk = (x, y) => {
    if (!g.walkable(x, y) || !g.onLand(x, y, def.sand + 30)) return false;
    const rv = g.riverDist(x, y);
    if (rv.d < rv.w / 2 + 18 + 45) return false;
    if (roads.some((r) => polyDist(x, y, r.pts) < r.w / 2 + 32)) return false;
    if (segDist(x, y, pier.from, pier.to) < pier.w / 2 + 40) return false;
    if (bands.some((b) => inRect(x, y, b))) return false;
    if (bl.some((b) => inRect(x, y, b.foot, 40))) return false;
    if (def.areas.some((a) => inEllipse(x, y, a, 60, 45))) return false;
    if (def.farm && inRect(x, y, def.farm.box, 60)) return false;
    if (stands.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 70)) return false;
    if (def.bridges.some((b) => b.ends.some(([ex, ey]) => Math.hypot(ex - x, ey - y) < 90))) return false;
    return true;
  };
  /* 森の木: ずらした六角の格子 */
  const S = 150;
  const trees = [];
  for (let j = 0; ; j++) {
    const y0 = 60 + j * S * 0.866;
    if (y0 > def.world.h) break;
    for (let i = 0; ; i++) {
      const x0 = 60 + i * S + (j % 2 ? S / 2 : 0);
      if (x0 > def.world.w) break;
      const x = Math.round(x0 + (R() - 0.5) * 70);
      const y = Math.round(y0 + (R() - 0.5) * 60);
      const u = R();
      const flip = R() < 0.5 ? 1 : 0;
      if (!treeOk(x, y)) continue;
      if (trees.some((t) => Math.hypot(t[0] - x, (t[1] - y) * 1.3) < 112)) continue;
      const nearTown = Math.hypot((x - sq.x) / 1.6, y - sq.y) < 700;
      const nearWater = g.riverDist(x, y).d < 260 || !g.onLand(x, y, def.sand + 200);
      let art;
      if (nearTown) art = u < 0.3 ? "tree-fir-lights" : u < 0.5 ? "tree-linden-lights" : u < 0.8 ? "tree-fir-snow" : "tree-birch-snow";
      else if (nearWater) art = u < 0.35 ? "tree-poplar-winter" : u < 0.65 ? "tree-birch-snow" : "tree-fir-snow";
      else art = u < 0.55 ? "tree-fir-snow" : u < 0.72 ? "tree-birch-snow" : u < 0.86 ? "tree-walnut-bare" : u < 0.94 ? "tree-linden-lights" : "tree-poplar-winter";
      trees.push([x, y]);
      out.push(["woods", art, x, y, flip]);
    }
  }
  /* 街灯: 建物の並ぶ通りの、建物の間の口と並びの両端（前庭の線。道のふちから 14 手前） */
  const lampOk = (x, y) =>
    g.walkable(x, y) &&
    !roads.some((r) => polyDist(x, y, r.pts) < r.w / 2 + 6) &&
    !bl.some((b) => inRect(x, y, b.foot, 12)) &&
    !stands.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 50) &&
    !out.some((o) => Math.hypot(o[2] - x, o[3] - y) < 40);
  for (const [st, list] of streetsOf(def)) {
    const road = roads.find((r) => r.id === st);
    if (!road || road.bridge || list.length < 2) continue;
    const s = [...list].sort((a, b) => a.foot[0] - b.foot[0]);
    const yard = polyDist(s[0].door[0], s[0].door[1], road.pts) - road.w / 2;
    const yl = Math.round(s[0].door[1] + yard - 14);
    const xs = [s[0].foot[0] - 45, ...s.slice(0, -1).map((b, i) => (b.foot[2] + s[i + 1].foot[0]) / 2), s.at(-1).foot[2] + 45];
    for (const x of xs) if (lampOk(Math.round(x), yl)) out.push(["lamps", "lamp-gas-snow", Math.round(x), yl, 0]);
  }
  /* 広場のふち: 街灯 6・ベンチ 4・広場の物 */
  const rim = (deg, k = 1) => {
    const a = (deg * Math.PI) / 180;
    return [Math.round(sq.x + Math.cos(a) * sq.rx * k), Math.round(sq.y + Math.sin(a) * sq.ry * k)];
  };
  for (const deg of [200, 240, 300, 340, 20, 160]) {
    const [x, y] = rim(deg, 1.04);
    if (lampOk(x, y)) out.push(["town-square", "lamp-gas-snow", x, y, 0]);
  }
  for (const [deg, flip] of [
    [215, 0],
    [325, 1],
    [35, 1],
    [145, 0],
  ]) {
    const [x, y] = rim(deg, 0.84);
    out.push(["town-square", "bench-snow", x, y, flip]);
  }
  for (const [art, deg, k] of [
    ["cheshma", 180, 0.72],
    ["chestnut-cart", 0, 0.7],
    ["hotwine-barrel", 250, 0.62],
    ["snowman", 120, 0.6],
  ]) {
    const [x, y] = rim(deg, k);
    out.push(["town-square", art, x, y, 0]);
  }
  return out;
}
if (DECOR_ONLY) {
  const placed = placeDecor(DEF);
  const src = readFileSync(BAL_FILE, "utf8");
  const begin = src.indexOf("/* ---- gamedef:decor begin");
  const end = src.indexOf("/* ---- gamedef:decor end ---- */");
  if (begin < 0 || end < 0) throw new Error("balkans.ts に gamedef:decor の間が無い");
  const head = src.slice(begin, src.indexOf("\n", begin) + 1);
  const body = `const DECOR: [string, string, number, number, 0 | 1][] = [\n${placed.map((d) => `  ${JSON.stringify(d).replace(/,/g, ", ")},`).join("\n")}\n];\n`;
  writeFileSync(BAL_FILE, src.slice(0, begin) + head + body + src.slice(end));
  const n = {};
  for (const d of placed) n[d[0]] = (n[d[0]] ?? 0) + 1;
  console.log(`飾りを置き直した: ${placed.length}（${Object.entries(n).map(([k, v]) => `${k} ${v}`).join("・")}）。もう一度、--decor なしで表を見る`);
  process.exit(0);
}

/* ------------------------------------------------------------ 表 */
console.log("| 群 | 見るもの | 結果 | 数 |");
console.log("| --- | --- | --- | --- |");
for (const r of rows) console.log(`| ${r.group} | ${r.name} | ${r.ok ? "通る" : "落ちる"} | ${r.detail} |`);
if (args.includes("--walk")) {
  const { wp } = W;
  console.log("\n| 歩く | 秒 |");
  console.log("| --- | --- |");
  for (const [k, s] of Object.entries(wp.districts)) console.log(`| 広場 → ${k} の入口 | ${s} |`);
  for (const [k, v] of Object.entries(wp.inDistrict)) for (const p of v.pairs) console.log(`| ${k}: ${p.a} 〜 ${p.b} | ${p.s} |`);
  for (const [k, s] of Object.entries(wp.landmarks).sort((a, b) => b[1] - a[1])) console.log(`| 広場 → ${k} | ${s} |`);
  console.log(`| 端から端 | ${wp.across} |`);
}
if (args.includes("--art")) {
  /* 絵の細かさ（G-130）: 絵の元の画素の背 ÷ 描く背（単位）。目録に絵が無い建物は「絵なし」 */
  const houses = {
    ...Object.fromEntries(Object.entries(DEF.town).map(([k, h]) => [`town:${k}`, h])),
    recipe: DEF.recipe,
    store: DEF.store,
    petshop: DEF.petShop,
    wardrobe: DEF.wardrobe,
    ...Object.fromEntries(newFacilities(DEF)),
  };
  console.log(`\n| 建物 | 絵の鍵 | 描く背 | 足元の幅 | 元の画素（幅×背） | 1単位あたり | ${ART_PX_PER_UNIT}px に |`);
  console.log("| --- | --- | --- | --- | --- | --- | --- |");
  for (const b of geo.buildings()) {
    const key = b.kind === "landmark" ? `${b.id.replace(/^plot:/, "")}:built` : houses[b.id]?.art;
    const e = key ? gameSize(key) : null;
    const wFoot = b.foot[2] - b.foot[0];
    if (!e?.src || !hasGameArt(key)) {
      console.log(`| ${b.id} | ${key ?? "—"} | ${b.h} | ${wFoot} | 絵なし | — | 描く |`);
      continue;
    }
    const pxH = e.h * (e.anchor?.[1] ?? 1);
    const ppu = pxH / b.h;
    console.log(`| ${b.id} | ${key} | ${b.h} | ${wFoot} | ${e.w}×${e.h} | ${r1(ppu)} | ${ppu >= ART_PX_PER_UNIT ? "足りる" : "足りない"} |`);
  }
}
console.log(`\n落ちた行: ${bad}`);
process.exit(bad ? 1 : 0);
