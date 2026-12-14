/**
 * **市場の画面に返す素材の絵（`market.pics`）が、持ち物と同じ写真か。**（市場の施設の画面。VU-10）
 *
 *     node functions/selftest/game_v4_marketpics_selftest.mjs
 *     BREAK=nopic node functions/selftest/game_v4_marketpics_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 売り台の品は、自分の持ち物に無いことがある。動画素材と写真素材の絵は画面が引けないので、市場の口が
 * 名前（`names`）と一緒に絵（`pics`）を返す。絵は持ち物と図鑑が出す写真（`bookview.ts` の `mediaRef4`）と
 * 同じでなければならない（同じ品が、市場と持ち物で違う絵にならない）。期待する値は `mediaRef4` から引き、
 * 市場の関数の答えを写さない。
 *
 * 足（確かめ）の名前の頭は MP。どの足にも、守りを1本外すと赤くなる対照（`BREAK=`）が1本以上ある
 * （`docs/island-standards.md` §15）。
 */

import {blind, build, load, runAll} from "./game_harness.mjs";

build();

const MARKET = "game/v4/market";
const PART = "game/v4/parts/market";

/**
 * 細工を差して読み込む。
 * @param {object} patches `{名前: [[外す字, 入れる字]]}`
 * @return {Promise<object>} 確かめに渡すもの
 */
async function envOf(patches) {
  const mine = (names) => Object.fromEntries(Object.entries(patches).filter(([k]) => names.includes(k)));
  const mk = load(MARKET, {patches: mine([MARKET])});
  const part = load(PART, {patches: mine([MARKET, PART])});
  const book = load("game/v4/bookview");
  const qg = load("game/v4/quiz.gen");
  const ph = load("game/v4/photo");
  return {mk, part, book, qg, ph};
}

const T0 = Date.UTC(2026, 11, 1, 3, 0, 0);

/** 動画素材と写真素材の鍵を全部（品質 2 で） */
const mediaKeys = (env) => [
  ...env.qg.QUIZ_DISHES4.map((d) => `v:${d.id}:2`),
  ...env.ph.landmarks4().map((m) => `f:${m.plot.id}:2`),
];

const checks = [];
const add = (name, run) => checks.push({name, run});

add("MP-1 動画素材と写真素材の絵は、どれも持ち物・図鑑と同じ写真。食材と料理には返さない", async (env) => {
  const keys = mediaKeys(env);
  if (keys.length < 2) return `素材の鍵が ${keys.length} 本しか無い`;
  for (const key of keys) {
    const want = env.book.mediaRef4(key)?.photo;
    if (!want) return `持ち物の絵が引けない（${key}）`;
    const got = env.mk.mediaPic4(key);
    if (got !== want) return `${key} の絵が持ち物と違う（${got} / ${want}）`;
  }
  for (const key of ["m:tomato", "d:shopska"]) {
    if (env.mk.mediaPic4(key) !== null) return `${key} に絵を返した（食材と料理の絵は画面が引く）`;
  }
  return true;
});

add("MP-2 市場の見え方は、出せる品の動画素材と写真素材の絵を全部 pics に入れる（食材は入れない）", async (env) => {
  const [video, photo] = [`v:${env.qg.QUIZ_DISHES4[0].id}:2`, `f:${env.ph.landmarks4()[0].plot.id}:2`];
  const s = {bag: {[video]: 2, [photo]: 1, "m:tomato": 3}};
  const c = {uid: "u-pics", now: T0, world: {island: "balkans", landmarks: 1}, side: {board: [], own: []}};
  const v = env.part.marketView4(s, c);
  const keys = v.sell.map((x) => x.key);
  if (!keys.includes(video) || !keys.includes(photo)) return `出せる品に素材が無い（${keys.join(",")}）`;
  for (const key of [video, photo]) {
    const want = env.book.mediaRef4(key)?.photo;
    if (v.pics?.[key] !== want) return `${key} の絵が返らない（${v.pics?.[key]} / ${want}）`;
    if (!v.names?.[key]) return `${key} の名前が返らない`;
  }
  if (v.pics["m:tomato"] !== undefined) return "食材の絵を返した";
  return true;
});

const breaks = {
  nopic: {
    why: "写真素材の絵を引かない",
    red: [checks[0].name, checks[1].name],
    patches: {[MARKET]: [["return m ? (0, photo_1.landmarkView)(m).photo : null;", "return null;"]]},
  },
  wrongpic: {
    why: "動画素材の絵を名所の絵の道で返す（持ち物と違う写真）",
    red: [checks[0].name, checks[1].name],
    patches: {[MARKET]: [["void 0 ? void 0 : _a.photo)", "void 0 ? void 0 : `/game/lo/plot/${_a.id}-built.webp`)"]]},
  },
  nopics: {
    why: "市場の見え方が pics を埋めない",
    red: [checks[1].name],
    patches: {[PART]: [["pics[key] = pic;", "void pic;"]]},
  },
};

if (!checks.length) blind("確かめが無い");
await runAll({title: "市場の素材の絵（market.pics）", checks, breaks, envOf, mustPass: checks.length});
