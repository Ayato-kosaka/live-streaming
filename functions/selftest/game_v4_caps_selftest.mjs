/**
 * **島のくらし Ver.4 が、遊ぶ量を1日で止めないか。**（オーナー 2026-12-22。V-X08-7・決定の記録 0106・記録 #406）
 *
 *     node functions/selftest/game_v4_caps_selftest.mjs
 *     BREAK=caps-act800 node functions/selftest/game_v4_caps_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 1日の呼び出しの数（800回）と1日に始める数（500回）で断り、「また明日」と出していた。残すのは機械の連打の
 * 歯止めだけ。ここで見るのは、長く遊んだ日も断られない・数える記録が失敗しても遊べる・歯止めの数に人が
 * 届かない・画面の断りの字が1日の終わりを言わない、の4つ。数える中身は本物（`lib/quota.js`）を使う。
 *
 * 足の名前の頭は CAP。対照（直す前の形に戻した写し）で、狙った足だけが赤くなるかも見る。
 */

import {readFileSync} from "node:fs";
import {join} from "node:path";
import {LIB, REPO, UID, blind, build, caller, fixedCrypto, load, makeDb, runAll} from "./game_harness.mjs";
import {readConst} from "../../tools/sprites/tsread.mjs";

build();

const STOCK = "game/v4/quiz.gen";
/** 字で見るファイル（対照の細工は `text:<名前>` で当てる） */
const TEXTS = {
  reply4: join(REPO, "site/components/game/v4/why4.ts"),
  tower4: join(REPO, "site/components/game/v4/world/photo/play.ts"),
  bench: join(REPO, "site/components/game/v4/LevelBench.tsx"),
  tool: join(REPO, "python/admin/game_v4_caps_check.py"),
  api: join(LIB, "islandApi.js"),
};

/**
 * 画面に返す形（`view4`）を組むのは `VIEW_EVERY` 回に1回だけにする細工（CAP-1 の 7,000回にだけ当てる）。
 * 断るかどうかは画面を組む前に決まるので、毎回組んでも見るものは増えず、時間の6割がそこに消えていた。
 * 間を空けて本物を組むのは、長く遊んだ書類でも画面が返ることを見続けるため（CAP-3・CAP-4 は毎回本物）
 */
const VIEW_EVERY = 100;
const THIN = {"game/v4/serve": [["(0, engine_1.view4)(r.s, c, reg)",
  `((globalThis.capsSeen = (globalThis.capsSeen ?? 0) + 1) % ${VIEW_EVERY} === 1 ? (0, engine_1.view4)(r.s, c, reg) : {})`]]};

/**
 * 細工を当てた一式を読み込む。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const holder = {};
  const code = {};
  const texts = Object.fromEntries(Object.entries(TEXTS).map(([k, p]) => [k, readFileSync(p, "utf8")]));
  for (const [rel, list] of Object.entries(patches)) {
    if (!rel.startsWith("text:")) {
      code[rel] = list;
      continue;
    }
    const k = rel.slice(5);
    for (const [from, to] of list) {
      if (!texts[k].includes(from)) blind(`細工が当たらない（${rel}）: ${from}`);
      texts[k] = texts[k].replace(from, to);
    }
  }
  const of = (...names) => Object.fromEntries(names.filter((n) => code[n]).map((n) => [n, code[n]]));
  const qg = load(STOCK, {holder});
  return {
    holder,
    texts,
    key: JSON.stringify(of("game/v4/http4", "game/v4/k.gen", "quota")),
    h4: load("game/v4/http4", {holder, patches: of("game/v4/http4", "game/v4/k.gen"),
      stubs: {[STOCK]: qg, crypto: fixedCrypto(7)}}),
    thin: () => load("game/v4/http4", {holder, patches: {...of("game/v4/http4", "game/v4/k.gen"), ...THIN},
      stubs: {[STOCK]: qg, crypto: fixedCrypto(7)}}),
    play: load("game/v4/play", {holder, patches: of("game/v4/play", "game/v4/k.gen")}),
    k: load("game/v4/k.gen", {holder, patches: of("game/v4/k.gen")}).K,
    quota: load("quota", {holder, patches: of("quota")}),
  };
}

/** 2026-12-22 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 22, 3, 0, 0);
let opN = 0;
const tip = () => ({op: `op-caps-${++opN}`, type: "story.tip", tip: "pick"});

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}

/**
 * Ver.4 の口を、本物の数えかたで叩く道具。
 * @param {object} env 一式
 * @param {boolean} broken 数える取引が投げるか
 * @param {object} h4 口（既定は、いつも画面まで組む本物）
 * @return {object} `{call, warned, set}`
 */
function rig(env, broken = false, h4 = env.h4) {
  env.holder.db = makeDb().db;
  const gate = {open: false, testers: new Set([UID.t])};
  const {call, deps} = caller({handleGame: (q, res, d) => h4.handleV4(q, res, d, gate)}, {t: T0});
  const counts = makeDb();
  const cdb = broken ? {runTransaction: async () => {
    throw new Error("ABORTED");
  }} : counts.db;
  const warned = [];
  const path = (kind) => `islandRate/${kind}_2026-12-22_${UID.t}`;
  /* `islandApi.ts` が島のくらしの口に渡す形（数えられなければ通す。つながりは CAP-3 が見る） */
  deps.takeQuota = (who, kind, limit) => env.quota.countOne(cdb,
    counts.db.collection("islandRate").doc(`${kind}_2026-12-22_${who}`),
    {kind, day: "2026-12-22"}, limit, true, (e) => warned.push(e));
  return {call, warned, counts, set: (kind, n) => counts.docs.set(path(kind), {v: {n}, ver: 0}),
    n: (kind) => counts.docs.get(path(kind))?.v.n};
}

const checks = [];
const add = (name, run) => checks.push({name, run});

/** CAP-1 は 7,000回叩く。口と数えかたの細工が同じなら、前の答えを使う（対照のたびに回し直さない） */
const longDay = new Map();
add("CAP-1 1日に操作を 5,000回・読み出しを 2,000回重ねても断られない（本物の数えかたで数える）", (env) => {
  if (!longDay.has(env.key)) longDay.set(env.key, playLongDay(env));
  return longDay.get(env.key);
});

/**
 * 1日に 7,000回叩く。
 * @param {object} env 一式
 * @return {Promise<boolean>} 断られなければ true
 */
async function playLongDay(env) {
  const {call, n} = rig(env, false, env.thin());
  let views = 0;
  for (const [times, method, path, body, kind] of [
    [2000, "GET", "/game/v4/me", () => ({}), "game4-me"], [5000, "POST", "/game/v4/act", tip, "game4-act"]]) {
    for (let i = 0; i < times; i++) {
      const r = await call(method, path, "Bearer t", body());
      if (r.body?.me?.coins !== undefined) views++;
      need(r.status === 200 && r.body.ok, `${path} の ${i + 1}回目で断られた（${r.status} ${r.body?.why}）`);
    }
    need(n(kind) === times, `見本の前提: ${kind} を数えていない（${n(kind)}）`);
  }
  need(views >= 7000 / VIEW_EVERY, `見本の前提: 画面の形が返った回が少ない（${views}）`);
  return true;
}

add("CAP-2 ミニゲームを1日に 2,000回始めても断られない", (env) => {
  const s = {play: {cook: {}, gourmet: null, photo: null}};
  for (let i = 0; i < 2000; i++) {
    const r = env.play.beginPlay(s, "gourmet", T0, () => ({id: `p${i}`, seed: 1, plan: {}, paid: {}}));
    need(!("why" in r), `${i + 1}回目で始められない（${r.why}）`);
    need(env.play.endPlay(s, "gourmet"), "見本の前提: 終えられない");
  }
  need(s.playDay?.n === 2000, `見本の前提: 始めた回数を数えていない（${s.playDay?.n}）`);
  return true;
});

add("CAP-3 数える記録が失敗しても、読み出しも操作も通る（失敗は記録に残す）。ほかの口は断るまま。島のくらしの口にだけ「通す」で渡している", async (env) => {
  const {call, warned} = rig(env, true);
  const me = await call("GET", "/game/v4/me", "Bearer t");
  const act = await call("POST", "/game/v4/act", "Bearer t", tip());
  need(me.status === 200 && act.status === 200 && act.body.ok, `数えられないと断った（${me.status} ${act.status}）`);
  need(warned.length === 2, `失敗を記録に残していない（${warned.length}）`);
  const bad = {runTransaction: async () => {
    throw new Error("x");
  }};
  need(await env.quota.countOne(bad, null, {kind: "tip", day: "d"}, 9, false, () => {}) === false, "ほかの口まで通した");
  const src = env.texts.api;
  need(/async function takeQuota\(cid, kind, limit, onFail = false\)/.test(src), "`takeQuota` の既定が「断る」でない");
  const open = src.match(/takeQuota\([^()]*, true\)/g) ?? [];
  const game = src.slice(src.indexOf("game.handleGame("), src.indexOf("syncHeld:"));
  need(open.length === 1 && game.includes(open[0]), `「通す」で渡しているのが、島のくらしの口の1か所でない（${open.length}）`);
  return true;
});

add("CAP-4 歯止めは、24時間1秒に1回押し続けても届かない数。達したときの理由は `quota`（売店の1日の数の `limit` と分ける）。数える道具も同じ数", async (env) => {
  const q = env.h4.V4_QUOTA;
  need(Object.values(q).every((x) => x > 86400), `人が届く歯止めがある: ${JSON.stringify(q)}`);
  /* いちばん呼び出しの少ない1回は4回（始める・合図を出す・押す・終える） */
  need(env.k["K-63"] > 86400 / 4, `K-63 に人が届く（${env.k["K-63"]}）`);
  const {call, set} = rig(env);
  for (const [kind, method, path, body] of [["game4-me", "GET", "/game/v4/me", {}], ["game4-act", "POST", "/game/v4/act", tip()]]) {
    set(kind, q[kind]);
    const r = await call(method, path, "Bearer t", body);
    need(r.status === 429 && r.body.why === "quota", `${kind} の歯止めが ${r.status} ${r.body?.why}`);
  }
  const caps = env.texts.tool.match(/^CAPS = (\{.*\})$/m);
  need(caps, "数える道具の CAPS が読めない");
  const tool = JSON.parse(caps[1]);
  need(Object.keys(q).every((k) => tool[k] === q[k]), `数える道具の数が違う: ${caps[1]} / ${JSON.stringify(q)}`);
  return true;
});

add("CAP-5 歯止めの断りの字は、1日の終わりを言わない（「今日」「明日」「たくさん」が無い）。展望の塔も同じ字を使う。売店の `limit` の字（「今日の分はおしまい」）は無い", (env) => {
  const why4 = readConst(env.texts.reply4, "SAME4");
  for (const [k, table] of [["reply4", why4], ["bench", readConst(env.texts.bench, "WHY")]]) {
    const line = table.quota;
    need(line && !/今日|明日|たくさん|上限/.test(line), `${k} の quota の字: ${line}`);
  }
  need(why4.quota && !/\blimit:/.test(env.texts.reply4), "売店の1日の数の字（「今日の分はおしまい」）が残っている（1日の上限は無い）");
  need(!/また明日|今日はたくさん/.test(env.texts.tower4) && /p\.playsLeft < 1\) return this\.deny\(whyOf\("quota"/.test(env.texts.tower4),
    "展望の塔が、1日の終わりを言う字を持っている");
  return true;
});

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "caps-act800": {why: "直す前: 操作を1日 800回で止める",
    patches: B("game/v4/http4", "\"game4-act\": 100000", "\"game4-act\": 800"), red: ["CAP-1", "CAP-4"]},
  "caps-me1500": {why: "直す前: 読み出しを1日 1,500回で止める",
    patches: B("game/v4/http4", "\"game4-me\": 100000", "\"game4-me\": 1500"), red: ["CAP-1", "CAP-4"]},
  "caps-k63": {why: "直す前: ミニゲームを1日 500回で止める",
    patches: B("game/v4/k.gen", "\"K-63\": 25000", "\"K-63\": 500"), red: ["CAP-2", "CAP-4"]},
  "caps-fail": {why: "直す前: 数える記録が失敗すると断る",
    patches: B("quota", "return onFail;", "return false;"), red: ["CAP-3"]},
  "caps-wire": {why: "島のくらしの口に「通す」を渡し忘れる",
    patches: B("text:api", "takeQuota(who, kind, limit, true)", "takeQuota(who, kind, limit)"), red: ["CAP-3"]},
  "caps-why": {why: "直す前: 歯止めの理由を、売店の1日の数と同じ `limit` で返す（画面に「また明日」が出る）",
    patches: B("game/v4/http4", "refuse(res, 429, \"quota\")", "refuse(res, 429, \"limit\")"), red: ["CAP-4"]},
  "caps-word": {why: "直す前の断りの字",
    patches: B("text:reply4", "quota: \"うまくいきませんでした。少し待ってから、もう一度押してください。\"", "quota: \"今日はたくさん遊んだね。続きはまた明日。\""),
    red: ["CAP-5"]},
  "caps-tower": {why: "直す前の展望の塔の字",
    patches: B("text:tower4", "whyOf(\"quota\", \"photo.start\")", "\"今日はたくさん撮ったね。続きはまた明日。\""), red: ["CAP-5"]},
};

const legName = (leg) => checks.find((c) => c.name.startsWith(`${leg} `))?.name ?? blind(`対照の狙いの足が無い: ${leg}`);
for (const b of Object.values(breaks)) b.red = b.red.map(legName);
for (const c of checks) {
  if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
}

await runAll({title: "島のくらし Ver.4 は、遊ぶ量を1日で止めない（オーナー 2026-12-22）", checks, breaks, envOf, mustPass: 1});
