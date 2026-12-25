/**
 * **島のくらし Ver.4 の地区の配置が、仕様（`docs/island-game-v4.md` 21章 V-D05-1〜V-D05-8・7章 V-D03-4・
 * 物語の仕様 `docs/island-game-v4-story.md` VS-11 表2-2・画面の仕様 `docs/island-game-v4-screens.md` 12章 VU-48〜VU-58）
 * どおりか。**（段14。#1775。街並みの作り直しで地区を地形と道の形にした）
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
let ASSUME;
let ARTM;
let T4;
let MANI;
let IM4;
try {
  DM = await import(pathToFileURL(DISTRICT_FILE).href);
  LAY = await import(pathToFileURL(join(SITE, "components/game/layout.ts")).href);
  ARTM = await import(pathToFileURL(join(SITE, "components/game/art.ts")).href);
  T4 = await import(pathToFileURL(join(SITE, "components/game/v4/town4.ts")).href);
  IM4 = await import(pathToFileURL(join(SITE, "components/game/v4/island4.ts")).href);
  /* `art.ts` が読む目録と同じ1つ（同じ URL の JSON は1度しか読まれない）。S-6 は、これに偽の行を足して戻す */
  MANI = (await import(pathToFileURL(join(SITE, "public/game/art.json")).href, {with: {type: "json"}})).default;
  ASSUME = (await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href)).ASSUME;
} catch (e) {
  blind(`配置の表を読めない: ${String(e?.stack ?? e).slice(0, 300)}`);
}

const holder = {};
const K = load("game/v4/k.gen", {holder}).K;
const GOURMET = load("game/v4/gourmet", {holder});
const STREETS4 = GOURMET.STREETS4;
/** 物語の章（S-8 が、料理通りへ歩かせる章の渡す料理を引く） */
const STORY = load("game/v4/story", {holder}).STORY;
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

/** 物語の相手の「話す」に着く輪（`story/aim.ts`・`Isle4.tsx` の `ARRIVE`）。扉の前の点は、この外に置く */
const ARRIVE4 = 64;
/** 隣り合う・歩いてすぐ（G-133 の地区の中の施設どうしと同じ） */
const NEXT = LAY.WALK_SEC.inDistrict;
/** 近い・近く */
const NEAR = 10;
/** 歩いて行ける */
const WALKABLE = 15;
/** 料理通りからペットの家（入口を絵の扉の前へ移した。2026-12-22。前は扉の見えない角に置いて 15 秒に収めていた） */
const PET_WALK = 18;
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
/** 塔の背を 300 にした定義（VU-54 の塔の帯 450〜600 を外れる）を、一時の置き場に書く */
const BROKEN_DEF = (() => {
  const dir = mkdtempSync(join(tmpdir(), "gv4-district-"));
  const file = join(dir, "broken.mjs");
  writeFileSync(file, `import {ISLAND4} from ${JSON.stringify(pathToFileURL(DISTRICT_FILE).href)};\n` +
    "export const BROKEN = {...ISLAND4, homes: ISLAND4.homes.map((h) => (h.spot === \"tower\" ? {...h, h: 300} : h))};\n");
  return `${file}:BROKEN`;
})();

/** 島の描き手（S-6 は、街並みを置く所が絵の差し替え口を通るかを見る） */
const SCENE_SRC = readFileSync(join(SITE, "components/game/scene.ts"), "utf8");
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
    GATHER_FOODS4: clone(DM.GATHER_FOODS4),
    homes: clone(D.homes ?? []),
    gatherSpots: clone(D.gatherSpots ?? []),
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
    /** 対照の写しでないか（保留の行は本物の一式でだけ控える） */
    real: !patches.tag,
    art: ART,
    town4Art: ARTM.town4Art,
    mani: MANI,
    PROP_SIZE4: T4.PROP_SIZE4,
    GATHER_SIZE: T4.GATHER_SIZE,
    gatherShape: T4.gatherShape,
    sceneSrc: SCENE_SRC,
    LOT_W4: {...IM4.LOT_W4},
    /** 通りに面した建物の足元（`makeGeo().buildings()`）と、道（S-7 が絵の左右と比べる） */
    feet: clone(LAY.makeGeo(D).buildings().map((b) => ({id: b.id, street: b.street, foot: b.foot}))),
    paths: clone(D.paths),
    store: clone(D.store),
    townArt: ARTM.townArt,
  };
  const east = (p) => p[0] >= DM.DISTRICTS4[2].x0;
  switch (patches.tag) {
    case "d-xline": env.districtAt = (p) => (p[0] < 2900 ? "oldtown" : p[0] < 4000 ? "ring" : "newtown"); break;
    case "d-food": env.GATHER_FOODS4.pick = [env.GATHER_FOODS4.pick[1], env.GATHER_FOODS4.pick[0], ...env.GATHER_FOODS4.pick.slice(2)]; break;
    case "d-fixture": env.gatherSpots[0].idle = env.gatherSpots[0].ripe; break;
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
    case "sim-rest": env.assume.walkRest = 5; break;
    case "d-tree": env.SHAKE_TREES4 = [0, 1]; break;
    case "s-block": env.PLACES4.recipe.npc.fred = clone(env.PLACES4.recipe.at); break;
    case "s-keeper": delete env.PLACES4.hostel.npc; break;
    case "a-none": env.town4Art = () => null; break;
    case "a-all":
      env.town4Art = (k, h, w) => (k.startsWith("home-") && Object.keys(env.mani).some((m) => m.startsWith("home-") && env.mani[m]?.src)
        ? {src: "/game/any.webp", foot: [0.5, 1], k: h / 400} : ARTM.town4Art(k, h, w));
      break;
    case "a-scene": env.sceneSrc = SCENE_SRC.replace("townPiece(h.kind,", "paintTown4(h.kind,"); break;
    case "a-lot": env.LOT_W4 = {}; break;
    case "s-pet":
      /* ペットの家を、もう1つ西の通り（新市街の大通りの西の端）へ移す（料理通りから 15 秒を越える） */
      env.PLACES4.petshop = {...env.PLACES4.petshop, at: [D.petShop.x - 700, D.petShop.y + 34]};
      break;
    case "s-door":
      /* 直す前: 売店の立つ所を、広場の南の口の東の歩道（扉から左上へ 325。タカシおじさんの隣）に戻す */
      env.PLACES4.store = {...env.PLACES4.store, at: [3475, 2105]};
      break;
    case "s-beside":
      /* 直す前: 乗り場の主を、売店の扉の前に立たせる */
      env.PLACES4.busstop.npc.takashi = [D.store.x + 20, D.store.y + 40];
      break;
    case "s-diner": {
      /* 料理通りを旧市街の市場の通りの飲食店街（スコピエの通り）に戻す（決定の記録 0094 の前の置き場） */
      const old = env.EATS4.find((e) => e.district === "oldtown");
      env.PLACES4.diner = {...env.PLACES4.diner, district: "oldtown", at: clone(old.doors[0].at), back: clone(old.shops[0])};
      break;
    }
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

add("D-1 地区（V-D05-1・VU-48）: 飲食店街の数（K-15 の時刻表の通り）と同じ数で、名前とならった街を持つ。島の道はどこもどれかの地区で、どの地区も入口がその地区の中で歩いて着き、境目は x の線でない（同じ x の帯に旧市街と新市街が両方ある）。環状の大通りの上は境目の広場",
  wrap((env) => {
    const ds = env.DISTRICTS4;
    const lanes = Object.keys(K["K-15"].slotMin).length;
    need(ds.length === lanes, `地区 ${ds.length}（飲食店街 ${lanes}）`);
    need(ds.every((d) => d.name && d.city && /^[a-z]+$/.test(d.id)), "名前・ならった街・id の無い地区");
    const ids = new Set(ds.map((d) => d.id));
    const cols = new Map();
    for (const {p} of ROAD) {
      const id = env.districtAt(p);
      need(ids.has(id), `(${p}) の地区が ${id}`);
      const col = Math.floor(p[0] / 200);
      if (!cols.has(col)) cols.set(col, new Set());
      cols.get(col).add(id);
    }
    need([...cols.values()].some((c) => c.has("oldtown") && c.has("newtown")), "旧市街と新市街が x の線で分かれている（同じ x の帯に両方が無い）");
    for (const d of ds) {
      need(env.districtAt(d.entrance) === d.id, `${d.id} の入口 (${d.entrance}) が ${env.districtAt(d.entrance)}`);
      need(reach(d.entrance), `${d.id} の入口に歩いて着かない`);
    }
    const ring = D.paths.find((p) => p.id === "ring");
    need(ring && ring.pts.every((q) => env.districtAt(q) === "ring"), "環状の大通りの上が境目の広場でない");
  }));

add("D-2 飲食店街（V-D05-2・V-C04-2）: 地区ごとに1つ、口の飲食店街（STREETS4）と1つずつ組み、店の置き場が2〜3つ、面は自分の地区の中で歩いて着く",
  wrap((env) => {
    const ids = env.EATS4.map((e) => e.street).sort().join(",");
    need(ids === STREETS4.map((s) => s.id).sort().join(","), `飲食店街 ${ids}（口は ${STREETS4.map((s) => s.id)}）`);
    for (const e of env.EATS4) need(e.name === STREETS4.find((x) => x.id === e.street)?.name, `${e.street} の名前「${e.name}」が口の表と違う`);
    need(env.DISTRICTS4.every((d) => env.EATS4.filter((e) => e.district === d.id).length === 1), "飲食店街が1つでない地区");
    for (const d of env.DISTRICTS4) need(env.EATS4.find((e) => e.district === d.id)?.street === d.street, `${d.id} の組む通りが違う`);
    for (const e of env.EATS4) {
      need(e.shops.length >= 2 && e.shops.length <= 3, `${e.street} の店 ${e.shops.length}`);
      need(env.districtAt([e.area.x, e.area.y]) === e.district, `${e.street} の面が地区の外`);
      need(reach([e.area.x, e.area.y]), `${e.street} の面に歩いて着かない`);
      need(!inFoot([e.area.x, e.area.y]), `${e.street} の面が建物の足元`);
    }
  }));

add("D-3 基本採集（V-D05-3・K-08・VU-58）: 拾う所と揺する・掘る所が K-08 の数だけ在り、どの地区にも両方、島に揺する木と掘る所が両方在る。場所ごとの食材は画面と口（SPOT_FOODS）で同じ。どれも道の脇か畑の中で、建物に掛からず歩いて着く",
  wrap((env) => {
    const {pick, shake} = env.GATHER4;
    need(pick.length === K["K-08"].pickSpots, `拾う所 ${pick.length}（K-08 ${K["K-08"].pickSpots}）`);
    need(shake.length === K["K-08"].shakeSpots, `揺する・掘る所 ${shake.length}（K-08 ${K["K-08"].shakeSpots}）`);
    for (const d of env.DISTRICTS4) {
      need(pick.some((p) => env.districtAt(p) === d.id), `${d.id} に拾う所が無い`);
      need(shake.some((p) => env.districtAt(p) === d.id), `${d.id} に揺する・掘る所が無い`);
    }
    for (const kind of ["pick", "shake"]) {
      env.GATHER4[kind].forEach((_, i) => need(env.GATHER_FOODS4[kind][i] === foodAt(kind, i).food,
        `${kind} ${i} の食材が画面 ${env.GATHER_FOODS4[kind][i]}・口 ${foodAt(kind, i).food}（場所ごとの表 VU-58 が食い違う）`));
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

add("D-4 名所写真家の塔（V-D05-4・V-C06-2・VU-57 の改め）: 1か所で旧市街の中、旧市街の高台の広場を見下ろす端（立つ所が環状の大通りの北で、x が広場の東西の幅の中）、広場から歩いて 15 秒以内、名所の予定地が 1,000 単位以内に3つ以上（名所が見える）、歩いて着く",
  wrap((env) => {
    need(Array.isArray(env.DECK4) && env.DECK4.length === 2, "塔が1点でない");
    need(env.districtAt(env.DECK4) === "oldtown", `塔 (${env.DECK4}) が旧市街の外（${env.districtAt(env.DECK4)}）`);
    const sq = D.square;
    const ringY = Math.min(...D.paths.find((p) => p.id === "ring").pts.filter((p) => Math.abs(p[0] - env.DECK4[0]) < 400).map((p) => p[1]));
    need(env.DECK4[1] < ringY && Math.abs(env.DECK4[0] - sq.x) <= sq.rx, `塔 (${env.DECK4}) が広場の北の高台に無い（広場 x ${sq.x - sq.rx}〜${sq.x + sq.rx}・環状の大通り y ${ringY}）`);
    const s = sec([sq.x, sq.y], env.DECK4);
    need(s <= WALKABLE, `広場 → 塔 ${r1(s)} 秒（${WALKABLE}）`);
    const seen = D.plotSites.filter((p) => Math.hypot(p.x - env.DECK4[0], p.y - env.DECK4[1]) <= VIEW.r);
    need(seen.length >= VIEW.n, `見える予定地 ${seen.length}`);
    need(reach(env.DECK4), "塔に歩いて着かない");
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

add("S-2 置き場の要件（表2-2・VU-57 の改め）: 遊び始め→乗り場 10 秒・乗り場→宿 10 秒（入口を絵の扉の前へ移した）・宿→台所 5 秒・宿→売店 10 秒（同じ）・台所→市場 15 秒・料理通りと奥の店→ペットの家 18 秒（同じ）・宿から 10 秒以内に拾う所と揺する・掘る所・レシピ屋と市場は旧市街の市場の通り・編集所は1か所・料理通りは店2〜3で奥の店が在る",
  wrap((env) => {
    const P = env.PLACES4;
    const rows = [
      ["遊び始め → 乗り場", sec(SPAWN, P.busstop.at), NEAR],
      ["乗り場 → 宿", sec(P.busstop.at, P.hostel.at), NEAR],
      ["宿 → 宿の台所", sec(P.hostel.at, P.kitchen.at), NEXT],
      ["宿 → 売店", sec(P.hostel.at, P.store.at), NEAR],
      ["宿の台所 → 市場", sec(P.kitchen.at, P.market.at), WALKABLE],
      ["料理通り → ペットの家", sec(P.diner.at, P.petshop.at), PET_WALK],
      ["奥の店 → ペットの家", sec(P.diner.back, P.petshop.at), PET_WALK],
      ["宿 → 拾う所", Math.min(...env.GATHER4.pick.map((p) => sec(P.hostel.at, p))), NEAR],
      ["宿 → 揺する・掘る所", Math.min(...env.GATHER4.shake.map((p) => sec(P.hostel.at, p))), NEAR],
    ];
    for (const [what, s, max] of rows) need(s <= max, `${what} ${r1(s)} 秒（${max}）`);
    /* レシピ屋は VU-57 の「旧市街の川沿いの市場の通り」（市場と同じ通り。表2-2 の「いまのまま」より画面の仕様の表が新しい） */
    for (const id of ["recipe", "market"]) {
      need(Math.abs(P[id].at[1] - DM.MARKET_Y4) <= 60 && env.districtAt(P[id].at) === "oldtown", `${id} が旧市街の市場の通りに無い（${P[id].at}）`);
    }
    need(Object.values(P).filter((p) => p.building === "seedShed").length === 1 && D.seedShed, "編集所が1か所でない");
    const eats = env.EATS4.find((e) => e.doors.some((x) => same(x.at, P.diner.at)));
    need(eats && eats.shops.length >= 2 && eats.shops.length <= 3, "料理通りの点が、どの飲食店街の店の扉の前でもないか、大きい店が2〜3でない");
    need(eats.shops.some((s) => same(s, P.diner.back)), "料理通りの奥の店が、店の置き場に無い");
  }));

add("S-3 宿と NPC の立ち位置（VS-11・表2-1・VU-57）: 宿は隊商宿、タカシおじさんは乗り場の扉のそば・案内鳥は降り立つ所の車寄せの中、シェフおじは宿の台所（かまどの広場）の中、フレッドはレシピ屋・ネクストレベルニキは宿の前（立つ所から 80 単位以内）、どれも建物の足元に掛からず歩いて着く",
  wrap((env) => {
    need(D.inn?.art === "han" && env.homes.some((h) => h.spot === "inn" && h.kind === "han"), `宿が隊商宿でない（${D.inn?.art}）`);
    const ride = D.areas.find((a) => a.id === "terminal-apron");
    const {takashi, guide} = env.PLACES4.busstop.npc;
    const {chef} = env.PLACES4.kitchen.npc;
    const fred = env.PLACES4.recipe.npc?.fred;
    const nextlevel = env.PLACES4.hostel.npc?.nextlevel;
    need(ride && inEll(guide, ride, 20), "案内鳥が車寄せの外");
    const [bx, by] = env.PLACES4.busstop.at;
    const off = Math.hypot(takashi[0] - bx, (takashi[1] - by) * 1.4);
    need(off <= 130 && off > ARRIVE4, `タカシおじさんが乗り場の扉のそばにいない（扉から ${Math.round(off)}。${ARRIVE4} を越えて 130 まで）`);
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
      ["市場・レシピ屋 → はじめのコンロ（いちばん遠い）",
        Math.max(...["market", "recipe"].map((id) => sec(env.PLACES4[id].at, env.STOVES4[0]))), env.assume.walkStove],
      ["売店 → はじめのコンロ", sec(env.PLACES4.store.at, env.STOVES4[0]), env.assume.walkStove],
    ];
    for (const [what, s, max] of rows) need(s <= max, `${what} ${r1(s)} 秒（試算 ${max}）`);
  }));

add("D-8 島の物（VU-57・VU-58）: 飲食店街ごとに建物の1階の店と店構えの小物、休む場所ごとにベンチが2つ、乗り場はバスターミナルの建物、塔の点のすぐ奥に塔の建物、揺する木は口の表で揺する番号の点だけ。採集の場所ごとに「実っている姿」と「採ったあとの姿」の違う2つの絵を持ち、品のアイコンを地面に置かない。編集所は事務所の1階。どの絵も目録に届いているか、型で描く表に在る",
  wrap((env) => {
    const at = (zone) => env.decor.filter((p) => p.zone === zone);
    for (const d of env.DISTRICTS4) {
      need(env.homes.some((h) => h.spot === `eat:${d.id}`), `${d.id} の飲食店の建物が無い`);
      const fronts = at(`eats-${d.id}`);
      need(fronts.some((p) => /^eatery-/.test(p.art)) && fronts.every((p) => /^(eatery-|lamp-|flower-|shop-|cafe-|rug-|bench)/.test(p.art)), `${d.id} の店構え ${fronts.map((p) => p.art)}`);
      const r = env.RESTS4.find((q) => q.district === d.id);
      const benches = at(r.id).filter((p) => p.art === "rest-bench");
      need(benches.length === 2, `${d.id} の休む場所のベンチ ${benches.length}`);
    }
    /* 乗り場の点は、バスターミナルの建物の足元のふちから 160 単位以内（建物は大通りへ正面を向け、点は広場の南の口の脇） */
    const term = env.homes.find((h) => h.spot === "busstop");
    need(term && term.kind === "bus-terminal" && footGap(term, env.PLACES4.busstop.at) <= 160,
      `乗り場の建物 ${term?.kind}（点まで ${term ? Math.round(footGap(term, env.PLACES4.busstop.at)) : "-"}）`);
    const tower = env.homes.find((h) => h.spot === "tower");
    need(tower && tower.band === "tower" && Math.hypot(tower.x - env.DECK4[0], tower.y - env.DECK4[1]) <= 60, `塔の建物 ${JSON.stringify(tower?.kind)}`);
    const shakeIdx = env.GATHER4.shake.map((_, i) => i).filter((i) => verbOf(i) === "shake");
    need(same(shakeIdx, env.SHAKE_TREES4), `揺する木の番号 ${env.SHAKE_TREES4}（口の表 ${shakeIdx}）`);
    need(env.gatherSpots.length === env.GATHER4.pick.length + env.GATHER4.shake.length, `採集の置き物 ${env.gatherSpots.length}`);
    for (const g of env.gatherSpots) {
      need(g.ripe && g.idle && g.ripe !== g.idle, `${g.kind} ${g.spot} の姿が2つでない（${g.ripe}・${g.idle}）`);
      need(!/^(item|food|icon|m)[-:]/.test(g.ripe), `${g.kind} ${g.spot} が品のアイコン ${g.ripe}`);
    }
    need(env.studio === "office-studio", `編集所の絵 ${env.studio}`);
    const drawn = new Set(DM.TOWN_DRAWN);
    const keys = new Set([
      ...env.decor.filter((p) => /^(eats-|rest-|terminal|gather-)/.test(p.zone ?? "")).map((p) => p.art),
      ...env.gatherSpots.flatMap((g) => [g.ripe, g.idle]),
      ...env.homes.map((h) => h.kind),
      env.studio,
    ]);
    const missing = [...keys].filter((k) => !env.art[k]?.src && !drawn.has(k));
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
 * 建物の足元の矩形のふちから点までの距離（中なら 0）。
 * @param {{x: number, y: number, footprint: {w: number, d: number}}} h 建物
 * @param {number[]} p 点
 * @return {number} 距離
 */
function footGap(h, p) {
  const dx = Math.max(h.x - h.footprint.w / 2 - p[0], 0, p[0] - (h.x + h.footprint.w / 2));
  const dy = Math.max(h.y - h.footprint.d - p[1], 0, p[1] - h.y);
  return Math.hypot(dx, dy);
}

/**
 * 点が同じか。
 * @param {number[]} a 点
 * @param {number[]} b 点
 * @return {boolean} 同じ
 */
function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

add("S-6 絵の差し替え口（town4.json の 37 枚）: 一般住宅・施設の建物・採集の置き物・町の門と城壁は、目録に同じ鍵の絵が届いた物だけ絵で描き、ほかは型で描く。目録に偽の行を1つ足すと、その鍵の物だけが絵に替わり（縮尺は定義の背）、消すと戻る。描き手は3か所ともこの口を通って置く",
  wrap((env) => {
    const pieces = [
      ...env.homes.map((h) => [h.kind, h.h]),
      ...env.gatherSpots.flatMap((g) => {
        const fh = (env.GATHER_SIZE[env.gatherShape(g.ripe).shape] ?? [60, 50])[1];
        return [[g.ripe, fh], [g.idle, fh]];
      }),
      ...env.decor.filter((d) => !env.art[d.art] && env.PROP_SIZE4[d.art]).map((d) => [d.art, env.PROP_SIZE4[d.art][1]]),
    ];
    /* 町の門は、目録（art.ts）に絵が届くと型の口を通らずに絵で置く（scene.ts の z4）。届く前は型の口に在る */
    need(pieces.length > 0 && (pieces.some(([k]) => k === "city-gate") || !!env.art["city-gate"]?.src), `街並みの物 ${pieces.length}（町の門が型の口にも目録にも無い）`);
    const swapped = () => pieces.filter(([k, h]) => env.town4Art(k, h)).map(([k]) => k);
    need(swapped().every((k) => env.mani[k]?.src), `目録に無い鍵が絵になった ${swapped().filter((k) => !env.mani[k]?.src)}`);
    /* 偽の行を足す鍵は、旧市街の家の1つ。絵が届いていれば、いったん目録から外して「型で描く」に戻してから足す
       （旧市街の家が全部描き上がっても、差し替え口を確かめられるように。2026-12-15） */
    const fake = pieces.find(([k]) => !env.mani[k]?.src && /^home-old-/.test(k))?.[0] ?? pieces.find(([k]) => /^home-old-/.test(k))?.[0];
    need(fake, "偽の行を足す鍵（旧市街の家）が無い");
    const real = env.mani[fake];
    delete env.mani[fake];
    try {
      const before = swapped();
      need(!before.includes(fake), `目録から外した ${fake} が、まだ絵で描かれる`);
      const want = pieces.filter(([k]) => k === fake).length;
      env.mani[fake] = {src: "/game/fake.webp", w: 400, h: 400, anchor: [0.5, 0.95]};
      try {
        const after = swapped();
        need(after.length - before.length === want && after.filter((k) => k === fake).length === want,
          `偽の行 ${fake} で絵に替わった物 ${after.length - before.length}（その鍵の物 ${want}）`);
        const a = env.town4Art(fake, 100);
        need(a && a.src === "/game/fake.webp" && Math.abs(a.k * 400 * 0.95 - 100) < 1e-6, `偽の行の絵の縮尺 ${a?.k}`);
      } finally {
        delete env.mani[fake];
      }
      need(swapped().length === before.length, "偽の行を消しても型の絵に戻らない");
    } finally {
      if (real) env.mani[fake] = real;
    }
    for (const [what, re] of [
      ["一般住宅と施設の建物", /townPiece\(h\.kind,/],
      ["採集の置き物", /townPiece\(key, fw, fh,/],
      ["町の門と城壁", /townPiece\(d\.art,/],
      ["口の中身", /const a = town4Art\(key, h, fitW\);\s*if \(a\) return place\(a,/],
      ["区画の幅", /townPiece\(h\.kind, [^\n]*LOT_W4\[h\.id\]\)/],
    ]) need(re.test(env.sceneSrc), `描き手が差し替え口を通らない: ${what}`);
  }));

add("S-7 新市街の施設と売店の絵（目録に届いた絵を、描き手と同じ縮尺で置いた左右）が、区画（LOT_W4）に収まり、同じ通りのほかの建物の足元と、通りを横切る道に重ならない（第3便 I3 の横に長い絵。2026-12-16）",
  wrap((env) => {
    const bad = [];
    let seen = 0;
    /* 施設の建物（差し替え口）と、売店（家の絵。描き手の家の id は store） */
    const pieces = [
      ...env.homes.filter((q) => q.role === "facility" && q.zone === "new").map((h) => ({h, key: h.kind, art: () => env.town4Art(h.kind, h.h, env.LOT_W4[h.id])})),
      ...(env.store ? [{h: {...env.store, id: "store"}, key: env.store.art, art: () => env.townArt(env.store, env.LOT_W4.store)}] : []),
    ];
    for (const {h, key, art} of pieces) {
      const m = env.mani[key];
      if (!m?.w) continue;
      seen++;
      /* 差し替え口が絵を返さない物は型で描く（足元の幅で描くので、はみ出さない） */
      const a = art();
      if (!a) continue;
      const w = m.w * a.k;
      const fx = h.flip ? 1 - a.foot[0] : a.foot[0];
      const [l, r] = [h.x - w * fx, h.x + w * (1 - fx)];
      if (env.LOT_W4[h.id] && w > env.LOT_W4[h.id] + 0.5) bad.push(`${h.id} 幅 ${w.toFixed(0)}（区画 ${env.LOT_W4[h.id]}）`);
      for (const b of env.feet) {
        if (b.id === h.id || b.street !== h.street) continue;
        const ov = Math.min(r, b.foot[2]) - Math.max(l, b.foot[0]);
        if (ov > 0) bad.push(`${h.id} [${l.toFixed(0)}, ${r.toFixed(0)}] が ${b.id} の足元に ${ov.toFixed(0)}`);
      }
      for (const p of env.paths) {
        if (p.id === h.street) continue;
        for (let i = 0; i + 1 < p.pts.length; i++) {
          const [[x0, y0], [x1, y1]] = [p.pts[i], p.pts[i + 1]];
          if (Math.abs(x1 - x0) > Math.abs(y1 - y0) || (h.y - Math.min(y0, y1)) * (h.y - Math.max(y0, y1)) > 0) continue;
          const x = x0 + ((x1 - x0) * (h.y - y0)) / (y1 - y0 || 1);
          const ov = Math.min(r, x + p.w / 2) - Math.max(l, x - p.w / 2);
          if (ov > 0) bad.push(`${h.id} [${l.toFixed(0)}, ${r.toFixed(0)}] が道 ${p.id} に ${ov.toFixed(0)}`);
        }
      }
    }
    need(seen > 0, "絵の届いた新市街の施設が1つも無い");
    need(bad.length === 0, bad.slice(0, 4).join("・"));
  }));

add("S-8 料理通りの飲食店街に、章が渡す料理の出る通りが在る（決定の記録 0094）: 料理通りへ歩かせる章（go:diner）がそれより前に渡す料理（reward:dish。第5話のスフラキ）は、口の表でその料理が入る飲食店街（STREETS4）が、料理通りの飲食店街と同じ",
  wrap((env) => {
    const eats = env.EATS4.find((e) => e.doors.some((x) => same(x.at, env.PLACES4.diner.at)));
    need(eats, `料理通り (${env.PLACES4.diner.at}) が飲食店街の店の扉の前でない`);
    let seen = 0;
    for (const ch of STORY) {
      const at = ch.steps.indexOf("go:diner");
      if (at < 0) continue;
      for (const step of ch.steps.slice(0, at).filter((s) => s.startsWith("reward:dish:"))) {
        const id = step.slice("reward:dish:".length);
        const dish = GOURMET.dishOf(id);
        need(dish, `${ch.id} の渡す料理 ${id} が、店と料理の一覧に無い`);
        const st = GOURMET.streetOf(dish);
        need(st?.id === eats.street,
          `${ch.id} が渡す ${id}（${dish.city}）は ${st?.id ?? "どの通りにも無い"} に出るが、料理通りは ${eats.street}（${eats.district}）。店の席が全部「準備中」になる`);
        seen += 1;
      }
    }
    need(seen > 0, "料理通りへ歩かせる前に料理を渡す章が無い（第5話の美食家の章の手順が変わった）");
  }));

add("S-9 施設に入る所は、絵の扉の前（利用者の付箋 2026-12-22）: 決めるボタンが出る点が、絵で測った扉のまん中（DOOR_DX4・小さな店の door）から横に 24 以内・戸口の南 20〜50。NPC の「話す」の輪（56）と、ほかの施設の点が、その点に掛からない",
  wrap((env) => {
    const P = env.PLACES4;
    const dx = IM4.DOOR_DX4;
    /* 小さな店の扉は、店の行が持つ（絵との突き合わせは `site/selftest/gamev4_door_selftest.mjs`） */
    const small = Object.fromEntries(IM4.EAT_SHOPS_SMALL.map((r) => [`eat-${r.id}`, r.door]));
    const at = (k, h) => [h.x + (dx[k] ?? small[k] ?? 0), h.y];
    const homeOf = (id) => env.homes.find((h) => h.id === id);
    const rows = [
      ["乗り場", P.busstop.at, at("bus-terminal", homeOf("bus-terminal"))],
      ["売店", P.store.at, at("discount-store", D.store)],
      ["ペットの家", P.petshop.at, at("pet-shop", D.petShop)],
      ["レシピ屋", P.recipe.at, at("recipe-shop", D.recipe)],
      ["ショート編集所", P.edit.at, at("office-studio", homeOf("office-studio"))],
      ["展望の塔", P.tower.at, at("tower", homeOf("tower"))],
      ...DM.SHOPS4.map((q) => {
        const h = homeOf(q.home);
        const d = env.EATS4.flatMap((e) => e.doors).find((x) => x.id === q.spot);
        return [`料理店 ${q.id}`, d?.at ?? [0, 0], h ? at(h.id, h) : [Infinity, 0], !!d && h?.spot === q.spot];
      }),
    ];
    const npcs = Object.values(P).flatMap((p) => Object.entries(p.npc ?? {}));
    for (const [what, p, door, key = true] of rows) {
      need(key, `${what}の建物を押したときの鍵と、扉の点の鍵が違う`);
      need(Math.abs(p[0] - door[0]) <= 24 && p[1] - door[1] >= 20 && p[1] - door[1] <= 50,
        `${what}の立つ所（${p}）が、絵の扉（${door}）の前でない`);
      for (const [who, q] of npcs) {
        need(Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.4) > ARRIVE4, `${what}の扉の前が、${who} の「話す」と重なる`);
      }
      for (const [other, q] of rows) {
        /* 小さな店は軒を並べる（間口 84）。入るボタンは近いほうの店に出る */
        const row = /^料理店/.test(what) && /^料理店/.test(other) ? 84 : 100;
        need(other === what || Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.4) > row, `${what}と${other}の点が近すぎる`);
      }
    }
  }));

/* ================================================================ 対照 */

const breaks = {
  "d-xline": {why: "地区を x の線で3つに切った（飲食店街の面と塔も地区の外になる）", red: [checks[0].name, checks[1].name, checks[3].name]},
  "d-street": {why: "飲食店街の1つを口に無い通りに組んだ", red: [checks[1].name]},
  "d-pick": {why: "拾う所を1つ減らした（置き物の数とも合わなくなる）", red: [checks[2].name, checks[14].name]},
  "d-deck": {why: "塔の点を新市街の飲食店街へ移した（塔の建物は元の点に残り、展望台までの道の平均も試算を越える）", red: [checks[3].name, checks[13].name, checks[14].name]},
  "d-rest": {why: "旧市街の休む場所を境目の広場のベンチへ移した", red: [checks[4].name]},
  "d-spread": {why: "東の採集の場所を1か所に寄せた（場所ごとの食材と地区の両方がそろわなくなり、宿のそばの揺する・掘る所も無くなる）", red: [checks[2].name, checks[5].name, checks[8].name]},
  "d-tool": {why: "塔の背を 300 にした定義を道具に渡した", red: [checks[6].name]},
  "s-id": {why: "placeOf が petshop を引けない", red: [checks[7].name]},
  "s-ride": {why: "乗り場の点を旧市街の東へ移した（バスターミナルの建物から離れる）", red: [checks[8].name, checks[9].name, checks[14].name, checks[19].name]},
  "s-npc": {why: "タカシおじさんを展望台の点に立たせた（乗り場の外で、展望台の点もふさぐ）", red: [checks[9].name, checks[15].name, checks[19].name]},
  "s-stove": {why: "はじめのコンロを奥の列にした（市場・売店からはじめのコンロまでの秒も試算を越える）", red: [checks[10].name, checks[13].name]},
  "r-full": {why: "上限でも休み始める", red: [checks[11].name]},
  "r-op": {why: "口から rest.stop を外した", red: [checks[12].name]},
  "sim-rest": {why: "試算の休む場所までの秒を 5 にした", red: [checks[13].name]},
  "d-food": {why: "画面の拾う 0 と 1 の食材を入れ替えた（口の場所ごとの表と食い違う）", red: [checks[2].name]},
  "d-fixture": {why: "採集の置き物 0 の「採ったあとの姿」を実っている姿と同じにした", red: [checks[14].name]},
  "d-tree": {why: "揺する木を、口の表で掘る所の番号（1）に置いた", red: [checks[14].name]},
  "s-block": {why: "フレッドをレシピ屋の立つ所に重ねた", red: [checks[15].name, checks[19].name]},
  "s-keeper": {why: "ネクストレベルニキを宿の前から外した（立ち位置を消した）", red: [checks[9].name]},
  "a-none": {why: "差し替え口が目録を見ない（絵が届いても型で描く）", red: [checks[16].name]},
  "a-all": {why: "家の絵が1枚届くと、どの家もその絵になる", red: [checks[16].name]},
  "a-scene": {why: "描き手が一般住宅を差し替え口を通さず型で描く", red: [checks[16].name]},
  "a-lot": {why: "施設の区画の幅を外した（横に長いカフェ・乗り場と売店の絵が、背から決めた幅のまま隣と道に重なる）", red: [checks[17].name]},
  "s-pet": {why: "ペットの家を西へ 700 移した（料理通りから 18 秒を越え、扉の前でもない）", red: [checks[8].name, checks[19].name]},
  "s-door": {why: "直す前: 売店の入口を、扉から左上へ離れた歩道（乗り場の主の隣）に置く", red: [checks[19].name]},
  "s-beside": {why: "直す前: 乗り場の主が、売店の決めるボタンの点に立つ", red: [checks[9].name, checks[19].name]},
  "s-diner": {why: "料理通りを旧市街の市場の通りの飲食店街（スコピエの通り）に戻した（スフラキはティラナの通りにだけ出る）", red: [checks[18].name]},
};
for (const [tag, b] of Object.entries(breaks)) b.patches = {tag};

await runAll({
  title: "島のくらし Ver.4 の地区の配置（段14）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
