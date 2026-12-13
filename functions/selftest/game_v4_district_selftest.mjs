/**
 * **島のくらし Ver.4 の地区の配置が、仕様（`docs/island-game-v4.md` 21章 V-D05-1〜V-D05-8・7章 V-D03-4・
 * 物語の仕様 `docs/island-game-v4-story.md` VS-11 表2-2）どおりか。**（段14。#1775）
 *
 *     node functions/selftest/game_v4_district_selftest.mjs
 *     BREAK=d-spread node functions/selftest/game_v4_district_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 配置は画面の側の表（`site/components/game/v4/district.ts`・島の定義 `island4.ts`）にある。ここでは
 * それを TS のまま読み（Node の型の取り除き。`tools/sprites/gamedef.mjs` と同じ読み方）、**歩く秒は
 * 地形の組み立て（`layout.ts` の道の網）の上の最短**で数える（G-133 と同じ物差し）。口の側の数
 * （K・飲食店街 `STREETS4`・採集の食材 `foodAt`・操作の名前）は、本物の `lib/game/v4/*.js` から読む。
 * 試算（`tools/game/v4sim/sim.mjs`）の歩く秒の仮定 `ASSUME` とも突き合わせる（SIM。配置が仮定より
 * 遠いと、試算の制約が通っても遊ぶと崩れるため）。
 *
 * 足（確かめ）は条ごと。名前の頭は 地区 D・物語の場所 S・休む場所 R・試算 SIM。
 * 秒の線（隣り合う・歩いてすぐ 5 秒・近い 10 秒・歩いて行ける 15 秒）は、移行の文書の表8-4 の読み。
 *
 * ## 対照
 *
 * 表を1か所ずつ崩した写しで回し直して、狙った確かめだけが赤くなるかを見る
 * （`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {register} from "node:module";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {REPO, blind, build, load, runAll} from "./game_harness.mjs";

build();

/* ================================================================ 読み込み */

const SITE = join(REPO, "site");
/* `@/…` と拡張子の無い import を site/ の .ts に向ける（gamedef.mjs と同じ。Next の tsconfig の paths） */
register("data:text/javascript," + encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json")
  ? {...r, importAttributes: {...(ctx.importAttributes || {}), type: "json"}} : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) {
      try { return json(await next(spec + ext, ctx), ctx); } catch {}
    }
    throw e;
  }
}`));
process.removeAllListeners("warning");

const DISTRICT_FILE = join(SITE, "components/game/v4/district.ts");
let DM;
let LAY;
let BAL;
let ASSUME;
try {
  DM = await import(pathToFileURL(DISTRICT_FILE).href);
  LAY = await import(pathToFileURL(join(SITE, "components/game/layout.ts")).href);
  BAL = (await import(pathToFileURL(join(SITE, "components/game/islands/balkans.ts")).href)).BALKANS;
  ASSUME = (await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href)).ASSUME;
} catch (e) {
  blind(`配置の表を読めない: ${String(e?.stack ?? e).slice(0, 300)}`);
}

const holder = {};
const K = load("game/v4/k.gen", {holder}).K;
const STREETS4 = load("game/v4/gourmet", {holder}).STREETS4;
const foodAt = load("game/v4/gather", {holder}).foodAt;
const OPS = Object.keys(load("game/v4/parts", {holder}).REG4.ops);

const D = DM.ISLAND4;
/** 絵の目録（`site/public/game/art.json`）。島に置く物の絵が届いているかを見る */
const ART = JSON.parse(readFileSync(join(SITE, "public/game/art.json"), "utf8"));
const geo = LAY.makeGeo(D);
const NET = geo.roadNet();
const FEET = geo.buildings().map((b) => b.foot);
const SPEED = LAY.WALK_SPEED;
const SPAWN = [D.spawn.x, D.spawn.y];

/* ================================================================ 歩く秒（道の網の上の最短） */

const fieldMemo = new Map();
/**
 * 点の群れから、網の升ごとの最短（単位）。
 * @param {number[][]} pts 点
 * @return {Float64Array} 升ごとの距離
 */
function fieldOf(pts) {
  const key = JSON.stringify(pts);
  if (fieldMemo.has(key)) return fieldMemo.get(key);
  const es = pts.map((p) => NET.entry(p[0], p[1])).filter(Boolean);
  const f = NET.field(es.map((e) => e.c), es.map((e) => e.d));
  fieldMemo.set(key, f);
  return f;
}
/**
 * 2点のあいだの歩く秒（網に乗れなければ Infinity）。
 * @param {number[]} a 点
 * @param {number[]} b 点
 * @return {number} 秒
 */
function sec(a, b) {
  const eb = NET.entry(b[0], b[1]);
  if (!NET.entry(a[0], a[1]) || !eb) return Infinity;
  return (fieldOf([a])[eb.c] + eb.d) / SPEED;
}
/** 遊び始めの位置から歩いて着くか */
const reach = (p) => Number.isFinite(sec(SPAWN, p));
/** 建物の足元の中か */
const inFoot = (p) => FEET.some(([l, t, r, b]) => p[0] > l && p[0] < r && p[1] > t && p[1] < b);
const inEll = (p, a, pad = 0) =>
  ((p[0] - a.x) / (a.rx + pad)) ** 2 + ((p[1] - a.y) / (a.ry + pad)) ** 2 <= 1;
/** 畑の中か（掘る所のいくつかは、いまの島の畑の畝に置く。畑は道でないが歩ける） */
const inFarm = (p) => {
  const b = D.farm?.box;
  return Boolean(b) && p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3];
};
/** 道の升ぜんぶ（遊び始めの位置から着くもの）の中心 */
const ROAD = (() => {
  const f = fieldOf([SPAWN]);
  const out = [];
  for (let c = 0; c < NET.road.length; c++) {
    if (!NET.road[c] || !Number.isFinite(f[c])) continue;
    out.push({c, p: [((c % NET.GW) + 0.5) * NET.cell, (Math.floor(c / NET.GW) + 0.5) * NET.cell]});
  }
  return out;
})();
/**
 * 道のどの升からも、点の群れのいちばん近いものまでの秒（平均と最大）。
 * @param {number[][]} pts 点
 * @return {{mean: number, max: number, at: number[]}} 秒
 */
function cover(pts) {
  const f = fieldOf(pts);
  let s = 0;
  let max = 0;
  let at = null;
  for (const {c, p} of ROAD) {
    s += f[c];
    if (f[c] > max) {
      max = f[c];
      at = p;
    }
  }
  return {mean: s / ROAD.length / SPEED, max: max / SPEED, at};
}
const r1 = (x) => Math.round(x * 10) / 10;

/* ================================================================ 秒の線（表8-4 の読み） */

/** 隣り合う・歩いてすぐ（G-133 の地区の中の施設どうしと同じ） */
const NEXT = LAY.WALK_SEC.inDistrict;
/** 近い・近く */
const NEAR = 10;
/** 歩いて行ける */
const WALKABLE = 15;
/** 名所が見える: 展望台から予定地までの単位と、見える数 */
const VIEW = {r: 1000, n: 3};
/** 採集の場所どうしの、散らす間（単位） */
const SPREAD = 40;
/** 採集の場所が道から離れてよい間（単位） */
const OFF_ROAD = 60;
/**
 * NPC の当たりの半径（`scene.ts` が主の足元に置く当たり。中心は足元の 2 上、縦は 2 倍に数える楕円）と、
 * 遊ぶ人の体の半径（主と同じ幅とみる）。立つ所から、この和より離す
 */
const NPC_R = 10;
const ME_R = 10;
/** 施設の主が「施設の前」にいるとみなす、立つ所からの距離（単位） */
const KEEPER_NEAR = 80;

/* ================================================================ 写しと対照 */

const gamedefMemo = new Map();
/**
 * 地形の確かめの道具を、定義を渡して回す（終了コード）。
 * @param {string} spec `ファイル:名前`
 * @return {number} 終了コード
 */
function gamedef(spec) {
  if (gamedefMemo.has(spec)) return gamedefMemo.get(spec);
  let code = 0;
  try {
    execFileSync(process.execPath, [join(REPO, "tools/sprites/gamedef.mjs"), "--def", spec],
      {cwd: REPO, stdio: "ignore"});
  } catch (e) {
    code = e.status ?? 9;
  }
  gamedefMemo.set(spec, code);
  return code;
}
/** 宿の背を 200 にした定義（G-130 の 270〜330 を外れる）を、一時の置き場に書く */
const BROKEN_DEF = (() => {
  const dir = mkdtempSync(join(tmpdir(), "gv4-district-"));
  const file = join(dir, "broken.mjs");
  writeFileSync(file, `import {ISLAND4} from ${JSON.stringify(pathToFileURL(DISTRICT_FILE).href)};\n` +
    "export const BROKEN = {...ISLAND4, inn: {...ISLAND4.inn, h: 200}};\n");
  return `${file}:BROKEN`;
})();

const clone = (v) => structuredClone(v);
/**
 * 確かめに渡す一式（表は写し。対照はこの写しを崩す）。
 * @param {object} patches `{tag}`
 * @return {object} 一式
 */
function envOf(patches) {
  const env = {
    DISTRICTS4: clone(DM.DISTRICTS4),
    EATS4: clone(DM.EATS4),
    GATHER4: clone(DM.GATHER4),
    DECK4: clone(DM.DECK4),
    STOVES4: clone(DM.STOVES4),
    RESTS4: clone(DM.RESTS4),
    PLACES4: clone(DM.PLACES4),
    PLACE_IDS4: [...DM.PLACE_IDS4],
    placeOf: DM.placeOf,
    districtAt: DM.districtAt,
    restNear: DM.restNear,
    restIntent: DM.restIntent,
    ops: [...OPS],
    assume: {...ASSUME},
    def: "site/components/game/v4/district.ts:ISLAND4",
    SHAKE_TREES4: [...DM.SHAKE_TREES4],
    decor: clone(D.decor),
    studio: D.seedShed?.art ?? null,
    art: ART,
  };
  const east = (p) => p[0] >= DM.DISTRICTS4[2].x0;
  switch (patches.tag) {
    case "d-gap": env.DISTRICTS4[1].x0 += 100; break;
    case "d-street": env.EATS4[0].street = "s9"; break;
    case "d-pick": env.GATHER4.pick.pop(); break;
    case "d-deck": env.DECK4 = [env.EATS4[2].area.x, env.EATS4[2].area.y]; break;
    case "d-rest": env.RESTS4[0].at = clone(env.RESTS4[2].at); break;
    case "d-spread": {
      const to = env.GATHER4.pick.find(east);
      env.GATHER4.pick = env.GATHER4.pick.map((p) => (east(p) ? clone(to) : p));
      env.GATHER4.shake = env.GATHER4.shake.map((p) => (east(p) ? clone(to) : p));
      break;
    }
    case "d-tool": env.def = BROKEN_DEF; break;
    case "s-id": env.placeOf = (id) => (id === "petshop" ? null : DM.placeOf(id)); break;
    case "s-ride": env.PLACES4.busstop.at = clone(env.GATHER4.pick[13]); break;
    case "s-npc": env.PLACES4.busstop.npc.takashi = clone(env.PLACES4.tower.at); break;
    case "s-stove": env.STOVES4 = [...env.STOVES4.slice(3), ...env.STOVES4.slice(0, 3)]; break;
    case "r-full":
      env.restIntent = (near, resting) => (near && !resting ? "rest.start" : !near && resting ? "rest.stop" : null);
      break;
    case "r-op": env.ops = env.ops.filter((o) => o !== "rest.stop"); break;
    case "sim-deck": env.assume.walkDeck = 10; break;
    case "d-tree": env.SHAKE_TREES4 = [0, 1]; break;
    case "s-block": env.PLACES4.recipe.npc.fred = clone(env.PLACES4.recipe.at); break;
    case "s-keeper": delete env.PLACES4.hostel.npc; break;
    default: break;
  }
  return env;
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});
const need = (ok, why) => {
  if (!ok) throw new Error(why);
};
const wrap = (fn) => (env) => {
  try {
    fn(env);
    return true;
  } catch (e) {
    return String(e?.message ?? e);
  }
};
const verbOf = (i) => foodAt("shake", i).verb;

/* ---------------- 地区（V-D05） ---------------- */

add("D-1 地区（V-D05-1）: 飲食店街の数（K-15 streets）と同じ数で、名前とならった街を持ち、範囲は島の西から東まで隙間も重なりもない",
  wrap((env) => {
    const ds = env.DISTRICTS4;
    need(ds.length === K["K-15"].streets, `地区 ${ds.length}（飲食店街 ${K["K-15"].streets}）`);
    need(ds.every((d) => d.name && d.city && /^[a-z]+$/.test(d.id)), "名前・ならった街・id の無い地区");
    need(ds[0].x0 === 0 && ds[ds.length - 1].x1 === D.world.w, "島の西のふちか東のふちが範囲の外");
    for (let i = 1; i < ds.length; i++) need(ds[i].x0 === ds[i - 1].x1, `${ds[i - 1].id}〜${ds[i].id} の境が合わない`);
    for (let x = 10; x < D.world.w; x += 200) {
      const want = ds.find((d) => x >= d.x0 && x < d.x1)?.id;
      need(env.districtAt([x, 1500]) === want, `x ${x} の地区が ${env.districtAt([x, 1500])}（範囲では ${want}）`);
    }
  }));

add("D-2 飲食店街（V-D05-2・V-C04-2）: 地区ごとに1つ、口の飲食店街（STREETS4）と1つずつ組み、店の置き場が2〜3つ、面は自分の地区の中で歩いて着く",
  wrap((env) => {
    const ids = env.EATS4.map((e) => e.street).sort().join(",");
    need(ids === STREETS4.map((s) => s.id).sort().join(","), `飲食店街 ${ids}（口は ${STREETS4.map((s) => s.id)}）`);
    need(env.DISTRICTS4.every((d) => env.EATS4.filter((e) => e.district === d.id).length === 1), "飲食店街が1つでない地区");
    for (const d of env.DISTRICTS4) need(env.EATS4.find((e) => e.district === d.id)?.street === d.street, `${d.id} の組む通りが違う`);
    for (const e of env.EATS4) {
      need(e.shops.length >= 2 && e.shops.length <= 3, `${e.street} の店 ${e.shops.length}`);
      need(env.districtAt([e.area.x, e.area.y]) === e.district, `${e.street} の面が地区の外`);
      need(reach([e.area.x, e.area.y]), `${e.street} の面に歩いて着かない`);
      need(D.areas.some((a) => a.id === e.area.id), `${e.street} の面が島の定義に無い`);
    }
  }));

add("D-3 基本採集（V-D05-3・K-08）: 拾う所と揺する・掘る所が K-08 の数だけ在り、どの地区にも両方、島に揺する木と掘る所が両方在る。どれも道の脇か畑の中で、建物に掛からず歩いて着く",
  wrap((env) => {
    const {pick, shake} = env.GATHER4;
    need(pick.length === K["K-08"].pickSpots, `拾う所 ${pick.length}（K-08 ${K["K-08"].pickSpots}）`);
    need(shake.length === K["K-08"].shakeSpots, `揺する・掘る所 ${shake.length}（K-08 ${K["K-08"].shakeSpots}）`);
    for (const d of env.DISTRICTS4) {
      need(pick.some((p) => env.districtAt(p) === d.id), `${d.id} に拾う所が無い`);
      need(shake.some((p) => env.districtAt(p) === d.id), `${d.id} に揺する・掘る所が無い`);
    }
    const verbs = new Set(shake.map((_, i) => verbOf(i)));
    need(verbs.has("shake") && verbs.has("dig"), `揺する・掘るの片方が無い（${[...verbs]}）`);
    for (const p of [...pick, ...shake]) {
      const e = NET.entry(p[0], p[1]);
      need(e && (e.d <= OFF_ROAD || inFarm(p)), `(${p}) が道から ${e ? Math.round(e.d) : "遠すぎる"}`);
      need(!inFoot(p), `(${p}) が建物の足元`);
      need(reach(p), `(${p}) に歩いて着かない`);
    }
  }));

add("D-4 展望台（V-D05-4・V-C06-2・表2-2）: 1か所で街の広場の面の中、名所の予定地が 1,000 単位以内に3つ以上（名所が見える）",
  wrap((env) => {
    need(Array.isArray(env.DECK4) && env.DECK4.length === 2, "展望台が1点でない");
    need(inEll(env.DECK4, D.square), `展望台 (${env.DECK4}) が広場の外`);
    const seen = D.plotSites.filter((s) => Math.hypot(s.x - env.DECK4[0], s.y - env.DECK4[1]) <= VIEW.r);
    need(seen.length >= VIEW.n, `見える予定地 ${seen.length}`);
    need(reach(env.DECK4), "展望台に歩いて着かない");
  }));

add("D-5 施設（V-D05-5・K-70）: 乗り場・編集所・売店・市場・レシピ屋・ペットの家・コンロの置き場・地区ごとの休む場所が歩いて着き、休む場所はその地区の飲食店街と展望台から 5 秒以内",
  wrap((env) => {
    for (const id of ["busstop", "edit", "store", "market", "recipe", "petshop"]) need(reach(env.PLACES4[id].at), `${id} に歩いて着かない`);
    need(env.STOVES4.length === Math.max(...K["K-70"].byTier), `コンロの置き場 ${env.STOVES4.length}`);
    for (const s of env.STOVES4) need(reach(s), `コンロ (${s}) に歩いて着かない`);
    for (const d of env.DISTRICTS4) {
      const r = env.RESTS4.filter((q) => q.district === d.id);
      need(r.length === 1, `${d.id} の休む場所 ${r.length}`);
      const e = env.EATS4.find((q) => q.district === d.id);
      const s = sec([e.area.x, e.area.y], r[0].at);
      need(s <= NEXT, `${d.id} 飲食店街 → 休む場所 ${r1(s)} 秒`);
    }
    const s = Math.min(...env.RESTS4.map((r) => sec(env.DECK4, r.at)));
    need(s <= NEXT, `展望台 → 休む場所 ${r1(s)} 秒`);
  }));

add("D-6 歩くあいだのつながり（V-D05-6）: 道のどの升からも、いちばん近い基本採集・飲食店街・展望台まで、試算の「次の採集ポイントまで」以内。採集の場所どうしは散らす（40 単位より離す）",
  wrap((env) => {
    const pts = [...env.GATHER4.pick, ...env.GATHER4.shake];
    const any = cover([...pts, ...env.EATS4.map((e) => [e.area.x, e.area.y]), env.DECK4]);
    need(any.max <= env.assume.walkPick, `いちばん遠い升 (${any.at}) ${r1(any.max)} 秒（${env.assume.walkPick}）`);
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        need(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) > SPREAD, `(${pts[i]}) と (${pts[j]}) が近すぎる`);
      }
    }
  }));

add("D-7 地形の確かめの道具（G-130〜G-138。歩く秒の上限 G-133＝V-D05-7・V-D05-8）が、Ver.4 の島で通る",
  wrap((env) => {
    const code = gamedef(env.def);
    need(code === 0, `node tools/sprites/gamedef.mjs --def ${env.def} が ${code}`);
  }));

/* ---------------- 物語の場所（VS-11 表2-2） ---------------- */

add("S-1 物語が歩かせる場所（VS-11 表2-2）: 場所の ID は英小文字の短い名前で11、placeOf で引け（知らない ID は null）、どれも地区を持ち歩いて着く",
  wrap((env) => {
    need(env.PLACE_IDS4.length === 11 && new Set(env.PLACE_IDS4).size === 11, `ID ${env.PLACE_IDS4.length}`);
    for (const id of env.PLACE_IDS4) {
      need(/^[a-z]{2,8}$/.test(id), `ID ${id} の形`);
      const p = env.placeOf(id);
      need(p && p.id === id, `placeOf("${id}") が引けない`);
      need(env.DISTRICTS4.some((d) => d.id === p.district), `${id} の地区 ${p.district}`);
      need(reach(p.at), `${id} に歩いて着かない`);
      need(p.name, `${id} に名前が無い`);
    }
    for (const id of ["nope", "", "toString", "__proto__", "diner-back"]) need(env.placeOf(id) === null, `知らない ID「${id}」で null を返さない`);
  }));

add("S-2 置き場の要件（表2-2）: 遊び始め→乗り場 10 秒・乗り場→宿 5 秒・宿→台所と売店 5 秒・台所→市場 15 秒・料理通りと奥の店→ペットの家 15 秒・宿から 10 秒以内に拾う所と揺する・掘る所・レシピ屋はいまのまま・編集所は1か所・料理通りは店2〜3で奥の店が在る",
  wrap((env) => {
    const P = env.PLACES4;
    const rows = [
      ["遊び始め → 乗り場", sec(SPAWN, P.busstop.at), NEAR],
      ["乗り場 → 宿", sec(P.busstop.at, P.hostel.at), NEXT],
      ["宿 → 宿の台所", sec(P.hostel.at, P.kitchen.at), NEXT],
      ["宿 → 売店", sec(P.hostel.at, P.store.at), NEXT],
      ["宿の台所 → 市場", sec(P.kitchen.at, P.market.at), WALKABLE],
      ["料理通り → ペットの家", sec(P.diner.at, P.petshop.at), WALKABLE],
      ["奥の店 → ペットの家", sec(P.diner.back, P.petshop.at), WALKABLE],
      ["宿 → 拾う所", Math.min(...env.GATHER4.pick.map((p) => sec(P.hostel.at, p))), NEAR],
      ["宿 → 揺する・掘る所", Math.min(...env.GATHER4.shake.map((p) => sec(P.hostel.at, p))), NEAR],
    ];
    for (const [what, s, max] of rows) need(s <= max, `${what} ${r1(s)} 秒（${max}）`);
    need(same(P.recipe.at, BAL.recipe.stand) && same(D.recipe, BAL.recipe), "レシピ屋がいまの島から動いた");
    need(Object.values(P).filter((p) => p.building === "seedShed").length === 1 && D.seedShed, "編集所が1か所でない");
    const eats = env.EATS4.find((e) => same([e.area.x, e.area.y], P.diner.at));
    need(eats && eats.shops.length >= 2 && eats.shops.length <= 3, "料理通りが飲食店街でないか、店が2〜3でない");
    need(eats.shops.some((s) => same(s, P.diner.back)), "料理通りの奥の店が、店の置き場に無い");
  }));

add("S-3 宿と NPC の立ち位置（VS-11・表2-1）: 宿の絵は住人の家、タカシおじさんは乗り場の面の中、シェフおじは宿の台所（かまどの広場）の中、フレッドはレシピ屋・ネクストレベルニキは宿の前（立つ所から 80 単位以内）、どれも建物の足元に掛からず歩いて着く",
  wrap((env) => {
    need(D.inn?.art === "residents-ohrid-house", `宿の絵 ${D.inn?.art}`);
    const ride = D.areas.find((a) => a.id === "ride-stop");
    const {takashi, guide} = env.PLACES4.busstop.npc;
    const {chef} = env.PLACES4.kitchen.npc;
    const fred = env.PLACES4.recipe.npc?.fred;
    const nextlevel = env.PLACES4.hostel.npc?.nextlevel;
    need(ride && inEll(takashi, ride) && inEll(guide, ride, 20), "タカシおじさんか案内鳥が乗り場の外");
    need(inEll(chef, D.kitchen), "シェフおじが宿の台所の外");
    need(fred && Math.hypot(fred[0] - env.PLACES4.recipe.at[0], fred[1] - env.PLACES4.recipe.at[1]) <= KEEPER_NEAR,
      `フレッドがレシピ屋の前にいない（${fred}）`);
    need(nextlevel && Math.hypot(nextlevel[0] - env.PLACES4.hostel.at[0], nextlevel[1] - env.PLACES4.hostel.at[1]) <= KEEPER_NEAR,
      `ネクストレベルニキが宿の前にいない（${nextlevel}）`);
    for (const p of [takashi, guide, chef, fred, nextlevel]) need(!inFoot(p) && reach(p), `(${p}) が建物の足元か、歩いて着かない`);
  }));

add("S-4 コンロの置き場（K-70・V-C03-8）: 置き場はみな宿の台所の中で、はじめの台数（K-70 の段1）は宿の戸口から近い順の頭、置き場どうしは 60 単位より離れる",
  wrap((env) => {
    const n = K["K-70"].byTier[0];
    const inn = env.PLACES4.hostel.at;
    for (const s of env.STOVES4) need(inEll(s, D.kitchen), `コンロ (${s}) が台所の外`);
    const far = Math.max(...env.STOVES4.slice(0, n).map((s) => sec(inn, s)));
    const rest = Math.min(...env.STOVES4.slice(n).map((s) => sec(inn, s)));
    need(far <= rest, `はじめの ${n} 台のいちばん遠い ${r1(far)} 秒が、あとの置き場 ${r1(rest)} 秒より遠い`);
    for (let i = 0; i < env.STOVES4.length; i++) {
      for (let j = i + 1; j < env.STOVES4.length; j++) {
        const [a, b] = [env.STOVES4[i], env.STOVES4[j]];
        need(Math.hypot(a[0] - b[0], a[1] - b[1]) > 60, `コンロ ${i + 1} と ${j + 1} が近すぎる`);
      }
    }
  }));

/* ---------------- 休む場所（V-D03-4） ---------------- */

add("R-1 近づいて休む・離れると立つ（V-D03-4）: 休む場所の中で restNear がその場所を返し、面から離れると返さない。restIntent は 近い・休んでいない・上限でない → rest.start／離れて休んでいる → rest.stop／ほかは送らない",
  wrap((env) => {
    for (const r of DM.RESTS4) {
      need(env.restNear([r.area.x, r.area.y])?.id === r.id, `${r.id} のまん中で restNear が引けない`);
      need(env.restNear([r.area.x + r.area.rx + DM.REST_REACH + 30, r.area.y]) === null, `${r.id} の外で restNear が返す`);
    }
    need(env.restNear(SPAWN) === null, "遊び始めの位置で休む");
    const want = [
      [true, false, false, "rest.start"],
      [true, false, true, null],
      [true, true, false, null],
      [true, true, true, null],
      [false, true, false, "rest.stop"],
      [false, true, true, "rest.stop"],
      [false, false, false, null],
      [false, false, true, null],
    ];
    for (const [near, resting, full, op] of want) {
      need(env.restIntent(near, resting, full) === op, `近い ${near}・休んでいる ${resting}・上限 ${full} で ${env.restIntent(near, resting, full)}`);
    }
  }));

add("R-2 画面が送る操作（rest.start・rest.stop）が、口の部品に在る",
  wrap((env) => {
    for (const op of ["rest.start", "rest.stop"]) need(env.ops.includes(op), `${op} が口に無い`);
  }));

/* ---------------- 試算との突き合わせ ---------------- */

add("SIM-1 試算の歩く秒の仮定（v4sim の ASSUME）を配置が守る: 採集の場所どうしの最寄りの平均・道から飲食店街・展望台・休む場所の平均・料理の地区の店からはじめのコンロ",
  wrap((env) => {
    const pts = [...env.GATHER4.pick, ...env.GATHER4.shake];
    const nn = pts.map((p, i) => Math.min(...pts.filter((_, j) => j !== i).map((q) => sec(p, q))));
    const rows = [
      ["次の採集ポイントまで（最寄りの平均）", nn.reduce((a, b) => a + b, 0) / nn.length, env.assume.walkPick],
      ["飲食店街まで（道の平均）", cover(env.EATS4.map((e) => [e.area.x, e.area.y])).mean, env.assume.walkStreet],
      ["展望台まで（道の平均）", cover([env.DECK4]).mean, env.assume.walkDeck],
      ["休む場所まで（道の平均）", cover(env.RESTS4.map((r) => r.at)).mean, env.assume.walkRest],
      ["売店・市場・レシピ屋 → はじめのコンロ（いちばん遠い）",
        Math.max(...["store", "market", "recipe"].map((id) => sec(env.PLACES4[id].at, env.STOVES4[0]))), env.assume.walkStove],
    ];
    for (const [what, s, max] of rows) need(s <= max, `${what} ${r1(s)} 秒（試算 ${max}）`);
  }));

add("D-8 島の物（V-D05-9）: 飲食店街ごとに地区の店構えが3つ、休む場所ごとにベンチが2つ、乗り場に停留所、展望台の点のすぐ奥に展望台、揺する木は口の表で揺する番号の点だけ、掘る所は畑の外の掘る番号の点に置き、編集所は編集所の絵。どの物の絵も目録に届いている",
  wrap((env) => {
    const at = (zone) => env.decor.filter((p) => p.zone === zone);
    for (const d of env.DISTRICTS4) {
      const shops = at(`eats-${d.id}`);
      need(shops.length === 3 && shops.every((p) => p.art === `eatery-${d.id}`), `${d.id} の店構え ${shops.map((p) => p.art)}`);
      const benches = at(`rest-${d.id}`);
      need(benches.length === 2 && benches.every((p) => p.art === "rest-bench"), `${d.id} の休む場所 ${benches.map((p) => p.art)}`);
    }
    need(at("ride-stop").map((p) => p.art).join() === "bus-stop", `乗り場 ${at("ride-stop").map((p) => p.art)}`);
    const deck = at("deck");
    need(deck.length === 1 && deck[0].art === "lookout-deck" && Math.hypot(deck[0].x - env.DECK4[0], deck[0].y - env.DECK4[1]) <= 20,
      `展望台 ${JSON.stringify(deck)}`);
    const shakeIdx = env.GATHER4.shake.map((_, i) => i).filter((i) => verbOf(i) === "shake");
    need(same(shakeIdx, env.SHAKE_TREES4), `揺する木の番号 ${env.SHAKE_TREES4}（口の表 ${shakeIdx}）`);
    const near = (list, p) => list.some((q) => Math.hypot(q.x - p[0], q.y - p[1]) <= 20);
    env.GATHER4.shake.forEach((p, i) => {
      const tree = near(at("gather-shake"), p);
      const dig = near(at("gather-dig"), p);
      if (env.SHAKE_TREES4.includes(i)) need(tree && !dig, `揺する ${i} (${p}) に木が無い`);
      else need(!tree && (dig || inFarm(p)), `掘る ${i} (${p}) に掘る所が無い`);
    });
    need(env.studio === "shorts-studio", `編集所の絵 ${env.studio}`);
    const keys = new Set([...env.decor.filter((p) => /^(eats-|rest-|ride-stop|deck|gather-)/.test(p.zone ?? "")).map((p) => p.art), env.studio]);
    const missing = [...keys].filter((k) => !env.art[k]?.src);
    need(missing.length === 0, `絵が届いていない ${missing}`);
  }));

add("S-5 NPC の立ち位置が、遊ぶ人の立つ所をふさがない（#1810 2026-12-13）: どの NPC の当たり（半径 10。足元の楕円）も、場所の点・奥の店・建物の立つ所・コンロの置き場に立つ遊ぶ人の当たりと重ならない",
  wrap((env) => {
    const npcs = Object.values(env.PLACES4).flatMap((p) => Object.entries(p.npc ?? {}).map(([who, at]) => [`${p.id}.${who}`, at]));
    const stands = [
      ...Object.values(env.PLACES4).flatMap((p) => [[`${p.id} の点`, p.at], ...(p.back ? [[`${p.id} の奥の店`, p.back]] : [])]),
      ...["inn", "recipe", "store", "market", "kitchen", "seedShed", "petShop"]
        .filter((k) => D[k]?.stand).map((k) => [`${k} の立つ所`, D[k].stand]),
      ...env.STOVES4.map((s, i) => [`コンロ ${i + 1}`, s]),
    ];
    for (const [who, n] of npcs) {
      for (const [what, q] of stands) {
        const d = Math.hypot(q[0] - n[0], (q[1] - (n[1] - 2)) * 2);
        need(d >= NPC_R + ME_R, `${who} (${n}) が ${what} (${q}) をふさぐ（${r1(d)} 単位）`);
      }
    }
  }));

/**
 * 点が同じか。
 * @param {number[]} a 点
 * @param {number[]} b 点
 * @return {boolean} 同じ
 */
function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/* ================================================================ 対照 */

const breaks = {
  "d-gap": {why: "新市街の範囲の西を 100 ずらした（隙間）", red: [checks[0].name]},
  "d-street": {why: "飲食店街の1つを口に無い通りに組んだ", red: [checks[1].name]},
  "d-pick": {why: "拾う所を1つ減らした", red: [checks[2].name]},
  "d-deck": {why: "展望台を旧市街の飲食店街へ移した（展望台の絵は元の点に残る）", red: [checks[3].name, checks[14].name]},
  "d-rest": {why: "バザールの休む場所を旧市街へ移した", red: [checks[4].name]},
  "d-spread": {why: "旧市街の採集の場所を1か所に寄せた（揺する木と掘る所の物は元の点に残る）", red: [checks[5].name, checks[14].name]},
  "d-tool": {why: "宿の背を 200 にした定義を道具に渡した", red: [checks[6].name]},
  "s-id": {why: "placeOf が petshop を引けない", red: [checks[7].name]},
  "s-ride": {why: "乗り場の点を旧市街の東へ移した", red: [checks[8].name]},
  "s-npc": {why: "タカシおじさんを展望台の点に立たせた（乗り場の外で、展望台の点もふさぐ）", red: [checks[9].name, checks[15].name]},
  "s-stove": {why: "はじめのコンロを奥の列にした", red: [checks[10].name]},
  "r-full": {why: "上限でも休み始める", red: [checks[11].name]},
  "r-op": {why: "口から rest.stop を外した", red: [checks[12].name]},
  "sim-deck": {why: "試算の展望台までの秒を 10 にした", red: [checks[13].name]},
  "d-tree": {why: "揺する木を、口の表で掘る所の番号（1）に置いた", red: [checks[14].name]},
  "s-block": {why: "フレッドをレシピ屋の立つ所に重ねた", red: [checks[15].name]},
  "s-keeper": {why: "ネクストレベルニキを宿の前から外した（立ち位置を消した）", red: [checks[9].name]},
};
for (const [tag, b] of Object.entries(breaks)) b.patches = {tag};

await runAll({
  title: "島のくらし Ver.4 の地区の配置（段14）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
