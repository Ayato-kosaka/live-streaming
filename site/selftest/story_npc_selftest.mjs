/**
 * 物語の NPC（タカシおじさん・シェフおじ・案内鳥。物語の仕様 `docs/island-game-v4-story.md` VS-8 表2-1・VS-9）と
 * 施設の主2人（フレッド・ネクストレベルニキ）が、**島の定義ごとの表**（`site/components/game/keepers.ts`）どおりに立つかの確かめ。
 *
 *     node site/selftest/story_npc_selftest.mjs
 *     BREAK=v4-slot node site/selftest/story_npc_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は6本）
 *
 *  1. v4-stand  Ver.4 の島（`ISLAND4`）に5人が立ち、立つ所が地区の配置の表（`placeOf`）の立ち位置と一致する
 *               （タカシおじさん・案内鳥 = 乗り場の `npc`、シェフおじ = 宿の台所の `npc`、ネクストレベルニキ = 宿の `at`、
 *               フレッド = レシピ屋の `at`。#1810 2026-12-12 のコメント）。目的地の印が引く `keeperStand` も同じ点
 *  2. now-two   いまの島（`BALKANS`）の主は2人のまま（物語の3人は切り替えまで出さない）。立つ所は直す前と同じ座標
 *               （フレッド [2021, 1506]・ネクストレベルニキ [1670, 1490]。直す前の式「施設の立つ所＋ずれ」で出した数）
 *  3. art       主の絵の鍵が目録（`site/public/game/art.json`）に在り、絵のファイルが在り、絵の表（`art.ts`）に行が在る
 *               （描き手は `ART[鍵]` が無い主を並べない）
 *  4. unknown   表に無い島の定義（写した定義を含む）には、だれも立たない。知らない主の id は null
 *  5. names     名前の札が、物語の台本の話す人の名前（`v4/story/script.ts` の `NPCS`）と同じ（島の札と会話の名前がずれない。VS-9）
 *  6. draw      描き手（`scene.ts`）が主を `keepersOn(def)` で並べ（前の「レシピ屋以外はみな売店の前」の式が残っていない）、
 *               確かめ台（`v4/DistrictBench.tsx`）が Ver.4 の島の表（`keepersOn(D)`。`D = ISLAND4`）から立たせる
 *
 * 表と配置の TS は**本体をそのまま** Node の型の取り除きで読む（`story_reach_selftest.mjs`・`tools/sprites/gamedef.mjs` と同じ手。
 * `@/…` と拡張子の無い import を読み込みの口 `register()` で site/ の .ts に向ける）。前は写しを tsc に通していたが、
 * 地区の配置が `layout.ts` を読むようになって写しの組から外れ、組み立てで落ちていた。写しを置くと、本体を直したのに確かめが古いまま通る。
 * 対照の写しは、読み込みの口が URL の印（`?ctl=名前`）の付いた組だけ字を置き換えて読む（本体のファイルは触らない）。
 * 描き手・確かめ台・絵の表は、字がそのまま在るかだけを見る（`talkmenu_selftest.mjs` と同じ。画面の部品は tsc に通さない）。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み、狙った足だけが落ちて、ほかの足は通ることを見る。**どの足にも対照がある。**
 * `BREAK=<名前>` を渡すと、その写しだけで回して終了コード 1 を返す（手で赤を見るため）。
 */

import { existsSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");

/** tsc に通して読む TS（`components/game/` からの道） */
const TS = ["keepers.ts", "islands/balkans.ts", "islands/types.ts", "v4/district.ts", "v4/island4.ts", "v4/story/script.ts"];
/** 字だけを見るもの（鍵 → 道） */
const TEXT = {
  "art.ts": join(GAME, "art.ts"),
  "art.json": join(SITE, "public", "game", "art.json"),
  "scene.ts": join(GAME, "scene.ts"),
  "DistrictBench.tsx": join(GAME, "v4", "DistrictBench.tsx"),
};
const SRC = Object.fromEntries([...TS.map((f) => [f, readFileSync(join(GAME, f), "utf8")]), ...Object.entries(TEXT).map(([k, p]) => [k, readFileSync(p, "utf8")])]);

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  /* 乗り場・台所の NPC の立ち位置（`npc`）を見ずに、場所の点に立たせる */
  ["v4-slot", "v4-stand", "keepers.ts", "(s.npc ? p.npc?.[s.npc] : p.at)", "p.at"],
  /* いまの島のフレッドを 4 単位ずらす */
  ["now-dx", "now-two", "keepers.ts", '"npc-fred": { place: "recipe", dx: -54, dy: -8 },', '"npc-fred": { place: "recipe", dx: -50, dy: -8 },'],
  /* 切り替えの前に、いまの島へタカシおじさんを出す */
  ["now-leak", "now-two", "keepers.ts", '"npc-nextlevel": { place: STORE_AT, dx: 40, dy: -24 },', '"npc-nextlevel": { place: STORE_AT, dx: 40, dy: -24 },\n        "npc-takashi": { place: "recipe" },'],
  /* 絵の表からシェフおじの行を消す */
  ["art-row", "art", "art.ts", '  ["npc-chef", K_PROP, 52, 26, { sprite: "villager-male-c" }],\n', ""],
  /* 目録のタカシおじさんの絵を、無いファイルに向ける */
  ["art-file", "art", "art.json", '"src": "/game/npc/npc-takashi.webp"', '"src": "/game/npc/npc-takashi-missing.webp"'],
  /* 表に無い島には、いまの島の主を立たせる */
  ["unknown-fallback", "unknown", "keepers.ts", "const on = ON_ISLAND.get(def);", "const on = ON_ISLAND.get(def) ?? ON_ISLAND.get(BALKANS);"],
  /* 島の札の名前を、台本の名前とずらす */
  ["names-chef", "names", "keepers.ts", 'name: "シェフおじ"', 'name: "シェフおじさん"'],
  /* 描き手が、島の表ではなく前の式で並べる */
  ["draw-scene", "draw", "scene.ts", "for (const { keeper: k, at } of keepersOn(def)) {", 'for (const { keeper: k, at } of KEEPERS.map((keeper) => ({ keeper, at: (keeper.at === "recipe" ? def.recipe : def.store)!.stand }))) {'],
  /* 確かめ台が、いまの島の表から立たせる */
  ["draw-bench", "draw", "DistrictBench.tsx", "const NPCS = keepersOn(D)\n", "const NPCS = keepersOn(BALKANS)\n"],
];

const LEGS = ["v4-stand", "now-two", "art", "unknown", "names", "draw"];

/*
 * 読み込みの口: `@/…` と拡張子の無い import を site/ の .ts に向け、`?ctl=名前` の付いた組は、その対照が狙う TS の字を
 * 置き換えて読む（印は import した側から子へ引き継ぐので、対照ごとに別の組になる）
 */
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
  { data: { patch: Object.fromEntries(CONTROLS.filter((c) => TS.includes(c[2])).map((c) => [c[0], [["/components/game/" + c[2], c[3], c[4]]]])) } },
);

/** 写しの字（`ctl` が狙うファイルだけ置き換える） */
function variant(ctl, f) {
  let src = SRC[f];
  if (ctl && ctl[2] === f) {
    const n = src.split(ctl[3]).length - 1;
    if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
    src = src.replace(ctl[3], ctl[4]);
  }
  return src;
}

/** 読んだ組の控え（対照ごとに1回） */
const built = new Map();

/** 組を読む。`ctl` は外す守り（null なら本体のまま。TS を狙わない対照も本体の組） */
async function build(ctl) {
  const tsCtl = ctl && TS.includes(ctl[2]) ? ctl : null;
  if (tsCtl) variant(tsCtl, tsCtl[2]);
  const key = tsCtl ? tsCtl[0] : "clean";
  if (built.has(key)) return built.get(key);
  const js = (f) => import(pathToFileURL(join(GAME, f)).href + (tsCtl ? `?ctl=${key}` : ""));
  const m = { ...(await js("keepers.ts")), ...(await js("v4/district.ts")), BALKANS: (await js("islands/balkans.ts")).BALKANS, NPCS: (await js("v4/story/script.ts")).NPCS };
  built.set(key, m);
  return m;
}

const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === 2 && b.length === 2 && a[0] === b[0] && a[1] === b[1];
const fmt = (p) => (p ? `[${p[0]}, ${p[1]}]` : "null");
const count = (src, word) => src.split(word).length - 1;

/**
 * Ver.4 の島の立ち位置（#1810 2026-12-12T20:13Z のコメント）。[主, 場所の ID, 場所の NPC の立ち位置の名前（無ければ場所の点）]
 */
const V4 = [
  ["npc-takashi", "busstop", "takashi"],
  ["npc-guide", "busstop", "guide"],
  ["npc-chef", "kitchen", "chef"],
  ["npc-nextlevel", "hostel", "nextlevel"],
  ["npc-fred", "recipe", "fred"],
];
/** いまの島の主と、直す前の立つ所（施設の立つ所 [2075, 1514]・[1630, 1514] に、前の `dx`・`dy` を足した数） */
const NOW = [
  ["npc-fred", [2021, 1506]],
  ["npc-nextlevel", [1670, 1490]],
];
/** 主の id → 物語の台本の話す人 */
const WHO = { "npc-takashi": "takashi", "npc-chef": "chef", "npc-guide": "bird", "npc-fred": "fred", "npc-nextlevel": "nextlevel" };

function check(m, text) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, what) => {
    if (!cond) bad[leg].push(what);
  };

  /* 1. Ver.4 の島 */
  {
    const on = m.keepersOn(m.ISLAND4);
    ok("v4-stand", on.length === V4.length, `Ver.4 の島に立つのは ${V4.length} 人のはず（${on.map((x) => x.keeper.id).join("・")}）`);
    for (const [id, place, slot] of V4) {
      const p = m.placeOf(place);
      const want = p ? (slot ? p.npc?.[slot] : p.at) : null;
      ok("v4-stand", !!want, `${id}: 地区の配置の表に ${place}${slot ? ` の ${slot}` : ""} が無い`);
      const got = on.find((x) => x.keeper.id === id)?.at ?? null;
      ok("v4-stand", same(got, want), `${id}: 並べる所 ${fmt(got)} が placeOf("${place}")${slot ? `.npc.${slot}` : ".at"} ${fmt(want)} と違う`);
      const mark = m.keeperStand(m.ISLAND4, id);
      ok("v4-stand", same(mark, want), `${id}: 目的地の印が引く所 ${fmt(mark)} が ${fmt(want)} と違う`);
    }
  }

  /* 2. いまの島 */
  {
    const on = m.keepersOn(m.BALKANS);
    ok("now-two", on.length === NOW.length && NOW.every(([id], i) => on[i]?.keeper.id === id), `いまの島の主は ${NOW.map((x) => x[0]).join("・")} の2人のはず（${on.map((x) => x.keeper.id).join("・")}）`);
    for (const [id, want] of NOW) {
      const got = on.find((x) => x.keeper.id === id)?.at ?? null;
      ok("now-two", same(got, want), `${id}: いまの島の立つ所 ${fmt(got)} が直す前 ${fmt(want)} と違う`);
    }
    for (const id of ["npc-takashi", "npc-chef", "npc-guide"]) {
      const at = m.keeperStand(m.BALKANS, id);
      ok("now-two", at === null, `${id}: 切り替えの前に、いまの島に立っている ${fmt(at)}`);
    }
  }

  /* 3. 絵 */
  {
    let art = {};
    try {
      art = JSON.parse(text["art.json"]);
    } catch (e) {
      ok("art", false, `目録が読めない: ${e}`);
    }
    for (const k of m.KEEPERS) {
      const e = art[k.id];
      ok("art", !!e?.src, `${k.id}: 目録に絵の行が無い`);
      if (!e?.src) continue;
      ok("art", existsSync(join(SITE, "public", e.src)), `${k.id}: 絵のファイル ${e.src} が無い`);
      ok("art", e.w > 0 && e.h > 0 && Array.isArray(e.anchor) && e.anchor.length === 2, `${k.id}: 目録の寸法か足元が無い`);
      ok("art", count(text["art.ts"], `["${k.id}", `) === 1, `${k.id}: 絵の表（art.ts）に行が無い`);
    }
  }

  /* 4. 表に無い島 */
  {
    for (const [name, def] of [
      ["いまの島の写し", structuredClone(m.BALKANS)],
      ["Ver.4 の島の写し", structuredClone(m.ISLAND4)],
    ]) {
      const on = m.keepersOn(def);
      ok("unknown", on.length === 0, `${name}に主が立つ（${on.map((x) => x.keeper.id).join("・")}）`);
    }
    for (const id of ["npc-nobody", "constructor", "toString", ""]) {
      ok("unknown", m.keeperStand(m.ISLAND4, id) === null && m.keeperStand(m.BALKANS, id) === null, `知らない主の id「${id}」に立つ所がある`);
    }
  }

  /* 5. 名前 */
  {
    for (const k of m.KEEPERS) {
      const who = WHO[k.id];
      ok("names", !!who && m.NPCS[who]?.name === k.name, `${k.id}: 名前の札「${k.name}」が台本の「${who ? m.NPCS[who]?.name : "（話す人が無い）"}」と違う`);
    }
    ok("names", m.KEEPERS.length === Object.keys(WHO).length, `主は ${Object.keys(WHO).length} 人のはず（${m.KEEPERS.length}）`);
  }

  /* 6. 描き手と確かめ台 */
  {
    const s = text["scene.ts"];
    ok("draw", count(s, "keepersOn(def)") === 1, "描き手が主を keepersOn(def) で並べていない");
    ok("draw", count(s, 'k.at === "recipe"') === 0 && count(s, "def.store)!.stand") === 0 && count(s, "of KEEPERS") === 0 && count(s, "KEEPERS.map") === 0, "描き手に前の「レシピ屋以外はみな売店の前」の式が残っている");
    const b = text["DistrictBench.tsx"];
    ok("draw", count(b, "const D = ISLAND4;") === 1 && count(b, "const NPCS = keepersOn(D)\n") === 1, "確かめ台が Ver.4 の島の表から立たせていない");
  }

  return bad;
}

function show(bad) {
  for (const leg of LEGS) {
    if (!bad[leg].length) console.log(`ok  ${leg}`);
    else for (const w of bad[leg]) console.log(`✕  ${leg}: ${w}`);
  }
}

/** 写しの字だけのもの（描き手・確かめ台・絵の表・目録） */
const textOf = (ctl) => Object.fromEntries(Object.keys(TEXT).map((k) => [k, variant(ctl && ctl[2] === k ? ctl : null, k)]));

const BREAK = process.env.BREAK || "";
if (BREAK) {
  const ctl = CONTROLS.find((c) => c[0] === BREAK);
  if (!ctl) {
    console.log(`BREAK=${BREAK} は無い（${CONTROLS.map((c) => c[0]).join(" / ")}）`);
    process.exit(2);
  }
  const bad = check(await build(ctl), textOf(ctl));
  show(bad);
  const failed = LEGS.filter((l) => bad[l].length);
  console.log(`BREAK=${BREAK}: 落ちた足 ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`);
  process.exit(failed.length ? 1 : 0);
}

let fails = 0;
const clean = check(await build(null), textOf(null));
show(clean);
if (LEGS.some((l) => clean[l].length)) fails++;

for (const ctl of CONTROLS) {
  const bad = check(await build(ctl), textOf(ctl));
  const failed = LEGS.filter((l) => bad[l].length);
  const only = failed.length === 1 && failed[0] === ctl[1];
  console.log(`[対照] BREAK=${ctl[0]} → ${only ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
  if (!only) fails++;
}
const covered = LEGS.filter((l) => CONTROLS.some((c) => c[1] === l));
if (covered.length !== LEGS.length) {
  console.log(`対照の無い足: ${LEGS.filter((l) => !covered.includes(l)).join("・")}`);
  fails++;
}

if (fails) {
  console.log("落ちた");
  process.exit(1);
}
console.log(`足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本。物語の NPC は Ver.4 の島の表の立ち位置に立ち、いまの島の主2人は前と同じ所に立つ`);
