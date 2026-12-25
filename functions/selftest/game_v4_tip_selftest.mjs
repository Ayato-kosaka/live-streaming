/**
 * **島のくらし Ver.4 の「初めて起きたときの1行」（物語の仕様 VS-26）を、1人1回だけ出すための記録が、
 * 取り決めどおりか。**
 *
 *     node functions/selftest/game_v4_tip_selftest.mjs
 *     BREAK=tp-again node functions/selftest/game_v4_tip_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 取り決め（2026-12-13 の依頼）: 出したかは、人ごとの書類の物語の記録 `story.done` に鍵 `tip:<名前>` と時刻で書く
 * （端末を替えても2回出さない。新しい欄は作らない）。名前は閉じた表（`pick`・`hobby:<Ver.4 の趣味>`・`petHungry`・
 * `wearOpen`）。操作は `story.tip` `{tip}` の1つで、書いてあれば何もしないで通す。島民経験値・コイン・持ち物は
 * 動かさない。画面に返す `story` 欄に、書いてある名前を `tips` で返す。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する表（名前・趣味の5つ）は、この見張りが取り決めから別に組む（`story.ts` の表を写さない）。
 *
 * 足（確かめ）の名前の頭は TP。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本以上ある。**
 */

import {UID, blind, build, caller, fixedCrypto, load, makeDb, runAll} from "./game_harness.mjs";

build();

/* ================================================================ 読み込み */

const cache = new Map();
/**
 * 細工を当てた一式を読み込む（同じ細工なら控えを返す）。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const qg = load("game/v4/quiz.gen", {holder});
  const stubs = {"game/v4/quiz.gen": qg};
  /* 細工は、その名前を読み込みの道に持つ読み込みにだけ渡す（道の外に渡すと harness が投げる） */
  const one = (name, names, extra = {}) => load(name, {holder,
    patches: Object.fromEntries(Object.entries(patches).filter(([k]) => names.includes(k))),
    stubs: {...stubs, ...extra}});
  const ALL = ["game/v4/story", "game/v4/parts/story", "game/v4/engine"];
  const env = {
    holder,
    K: one("game/v4/k.gen", []).K,
    day: one("game/v4/day", []),
    sy: one("game/v4/story", ["game/v4/story"]),
    en: one("game/v4/engine", ["game/v4/engine"]),
    parts: one("game/v4/parts", ALL),
    h4: one("game/v4/http4", ALL, {crypto: fixedCrypto(7)}),
  };
  env.reg = env.en.registry(env.parts.PARTS);
  cache.set(key, env);
  return env;
}

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const H = 3_600_000;
const ISL = "balkans";
const ME = "uidSELFTESTTIPTIPTIPTIPTIPT";
const W1 = {island: ISL, landmarks: 1};
const TR = (uid) => `gameTrial/${ISL}_${uid}`;

/** **Ver.4 の趣味の5つ**（`docs/island-game-v4.md` 表2-3。見張りが別に持つ） */
const HOBBIES = ["travel", "cook", "gourmet", "photo", "pet"];
/** **1行の名前の閉じた表**（依頼の取り決め。見張りが別に組む） */
const NAMES = ["pick", ...HOBBIES.map((h) => `hobby:${h}`), "petHungry", "wearOpen"];
/** 表に無い名前・形の違う本文（どれも形で断る） */
const BAD = ["fish", "hobby:fishing", "hobby:", "hobby", "tip:pick", "PICK", "pick ", " pick", "c1", "talk:bird.c1",
  "k77:pick", "bread", "__proto__", "constructor", "toString", "hobby:__proto__", "", "petHungry:x", "wearopen"];
const BAD_BODIES = [...BAD.map((tip) => ({tip})), {}, {tip: 1}, {tip: null}, {tip: true}, {tip: ["pick"]},
  {tip: {name: "pick"}}];

let opN = 0;
const newOp = () => `op-tip-${++opN}`;

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * 操作の文脈。
 * @param {object} over 上書き
 * @return {object} 文脈
 */
function ctx(over = {}) {
  return {uid: ME, now: T0, world: W1, seed: 7, op: "", place: "trial", ...over};
}

/**
 * 受け口に1操作を通す（取引の外。書類の写しだけ）。
 * @param {object} env 一式
 * @param {object | null} raw 書類
 * @param {object} body 本文（`op` は付ける）
 * @param {object} c 文脈
 * @return {object} 結果
 */
function act(env, raw, body, c = ctx()) {
  const b = {op: newOp(), ...body};
  const p = env.en.parseAct4(b, env.reg);
  if (!p) throw new Error(`形が違う: ${JSON.stringify(body)}`);
  return env.en.act4(raw, p.act, p.def, {...c, op: p.act.op}, env.reg);
}

const tip = (name) => ({type: "story.tip", tip: name});
/** 読み出しの取引（頭の片付けだけ）の後の書類 */
const me = (env, s, c = ctx()) => env.en.me4(s, c, env.reg).s;
/** 画面に返す `story` 欄 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg).story;

/** 始めた人の書類（取引の頭を1回通して、今日のデイリーも作った形） */
const fresh = (env) => me(env, env.en.fresh4(ME, T0, ISL));

/** 物語の操作で動いてよいもの（`story`・操作の控え・書いた回数と時刻）を除いた写し */
function rest(d) {
  const x = structuredClone(d);
  for (const k of ["story", "ops", "rev", "updatedAt"]) delete x[k];
  return x;
}

/**
 * **物語の進みの見本**（章の骨組みの順に、手順を1つずつ済ませた書類の並び）。章を終えた記録（`<章>`）は
 * 書かない（`sealChapters` が書く形を見るため）。K-77 の手順は行動の数え（`intro.seen`）、`choose` は
 * 選んだ趣味を置く。見本は物語の数えの比べだけに使う（遊びの部品は通さない）。
 * @param {object} env 一式
 * @return {object[]} 書類
 */
function storyDocs(env) {
  const S = env.sy;
  let s = fresh(env);
  const out = [structuredClone(s)];
  let t = T0;
  // ほったらかしパンは、第3話のあとレシピ屋で買って始める物語（決定の記録 0092）
  const BR = "recipe:hottarakashi-bread";
  const order = ["c1", "c2", "c3", BR, "c4", "c5g", "c6", "c7"];
  for (const id of order) {
    const ch = S.chapterOf(id);
    if (id === BR) s.story = {...s.story, items: [BR]};
    if (ch.need === "remaining") s.hobbies.photo = {at: t, by: "level"};
    if (ch.need === "pet") s.hobbies.pet = {at: t, by: "level"};
    if (ch.need === "cook") s.hobbies.cook = s.hobbies.cook ?? {at: t, by: "level"};
    for (const st of ch.steps) {
      t += 60_000;
      const k = S.kindOf(st);
      if (k === "k77") {
        const e = st.slice(4);
        const m = /^n:([a-z]+):(\d+)$/.exec(e);
        const ev = m ? {cook: "cook"}[m[1]] : e;
        s.intro.seen = {...s.intro.seen, [ev]: m ? Number(m[2]) : 1};
      } else if (k === "choose") {
        s.hobbies.gourmet = {at: t, by: "choice"};
      } else {
        s.story.done = {...s.story.done, [S.doneKey(ch, st)]: t};
      }
      out.push(structuredClone(s));
    }
  }
  return out;
}

/**
 * 1行を全部書いた写し。
 * @param {object} env 一式
 * @param {object} s 書類
 * @return {object} 写し
 */
function withTips(env, s) {
  const x = structuredClone(s);
  for (const n of NAMES) {
    const r = env.sy.markTip(x, n, T0 + 7 * H);
    if ("why" in r) throw new Error(`表の名前 ${n} を書けない`);
  }
  return x;
}

/**
 * 偽の置き場を作る（書類を置き、書いた記録を空にする）。
 * @param {object} docs 道 → 中身
 * @return {object} 偽の置き場
 */
function seedDb(docs = {}) {
  const f = makeDb();
  for (const [p, d] of Object.entries(docs)) f.docs.set(p, {v: structuredClone(d), ver: 0});
  return f;
}

/**
 * Ver.4 の口を叩く道具（関所は あやと・テスター `UID.t`。切り替えの前）。
 * @param {object} env 一式
 * @param {object} f 偽の置き場
 * @param {number} t 時計の始め
 * @return {object} `{call, quota, clock}`
 */
function v4Caller(env, f, t = T0) {
  env.holder.db = f.db;
  const clock = {t};
  const gate = {open: false, testers: new Set([UID.t])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  return {...caller(http, clock), clock};
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

add("TP-1 名前の表は取り決めのとおり（拾う・Ver.4 の趣味の5つ・ペットのおなか・着せ替え）。どの名前も `story.tip` で、物語の記録 `story.done[\"tip:<名前>\"]` に口の時計の時刻で書かれ、口を通しても試しの書類に書かれる", async (env) => {
  const S = env.sy;
  need(same(S.TIP_NAMES, NAMES), `名前の表が違う: ${S.TIP_NAMES}`);
  for (const n of NAMES) {
    const s0 = fresh(env);
    const r = act(env, s0, tip(n), ctx({now: T0 + H}));
    need(r.kind === "done" && r.ok, `${n} が通らない（${r.why ?? r.kind}）`);
    need(r.s.story.done[`tip:${n}`] === T0 + H, `${n} の記録が tip:${n} に無い（${JSON.stringify(r.s.story.done)}）`);
    need(same(r.got.tip, {tip: n, at: T0 + H, first: true}), `${n} の答えが違う: ${JSON.stringify(r.got.tip)}`);
    const keys = Object.keys(r.s.story.done).filter((k) => !(k in s0.story.done));
    need(same(keys, [`tip:${n}`]), `${n} で書いた鍵が tip:${n} の1つでない: ${keys}`);
  }
  /* 口を通す（形を見て、取引の中で書き、me を返す） */
  const f = seedDb();
  const {call, clock} = v4Caller(env, f);
  clock.t = T0 + 2 * H;
  const r = await call("POST", "/game/v4/act", "Bearer t", {op: newOp(), ...tip("hobby:cook")});
  need(r.status === 200 && r.body.ok, `口が story.tip を通さない（${r.status} ${r.body?.why}）`);
  const doc = f.docs.get(TR(UID.t))?.v;
  need(doc?.story?.done?.["tip:hobby:cook"] === T0 + 2 * H, `試しの書類に記録が無い: ${JSON.stringify(doc?.story)}`);
  return true;
});

add("TP-2 書いてある名前をもう一度送っても、何もしないで通す（時刻は初めのまま。物語の記録も変わらない。別の端末・送り直し）", async (env) => {
  for (const n of NAMES) {
    const a = act(env, fresh(env), tip(n), ctx({now: T0 + H}));
    const b = act(env, a.s, tip(n), ctx({now: T0 + 5 * H}));
    need(b.kind === "done" && b.ok, `${n} の2回目が断られた（${b.why}）`);
    need(same(b.got.tip, {tip: n, at: T0 + H, first: false}), `${n} の2回目の答えが違う: ${JSON.stringify(b.got.tip)}`);
    need(same(b.s.story, a.s.story), `${n} の2回目で物語の記録が変わった`);
  }
  /* 口を通して、別の時刻にもう一度 */
  const f = seedDb();
  const {call, clock} = v4Caller(env, f);
  const post = () => call("POST", "/game/v4/act", "Bearer t", {op: newOp(), ...tip("petHungry")});
  need((await post()).body.ok, "1回目が通らない");
  clock.t = T0 + 9 * H;
  const r2 = await post();
  need(r2.body.ok, `2回目が断られた（${r2.body.why}）`);
  need(f.docs.get(TR(UID.t)).v.story.done["tip:petHungry"] === T0, "2回目で記録の時刻が変わった");
  return true;
});

add("TP-3 表に無い名前・形の違う本文は断る（形で断るので、何も書かず、1日の枠も使わない）。中の書き手も、表に無い名前では何も変えない", async (env) => {
  for (const body of BAD_BODIES) {
    need(!env.en.parseAct4({op: newOp(), type: "story.tip", ...body}, env.reg), `形の違う ${JSON.stringify(body)} を受けた`);
  }
  for (const n of BAD) {
    const s = fresh(env);
    const before = structuredClone(s);
    const r = env.sy.markTip(s, n, T0);
    need(r.why === "bad-request" && same(s, before), `表に無い名前 ${JSON.stringify(n)} を書いた`);
  }
  const f = seedDb();
  const {call, quota} = v4Caller(env, f);
  for (const body of [{tip: "fish"}, {tip: "tip:pick"}, {}]) {
    const r = await call("POST", "/game/v4/act", "Bearer t", {op: newOp(), type: "story.tip", ...body});
    need(r.status === 400 && r.body.why === "bad-request", `口が ${JSON.stringify(body)} を受けた（${r.status}）`);
  }
  need(!f.stats.writes.length && quota.size === 0, "断った本文で書いた・枠を使った");
  return true;
});

add("TP-4 1行の記録は、島民経験値・趣味の経験値・コイン・持ち物・スタミナ・導入クエスト・デイリー・付せんの特典を動かさず、行動も出さない（書くのは物語の記録だけ）", (env) => {
  /* 遊んだあとの形（コイン・袋・経験値・導入クエストの数えが入っている）でも見る */
  const base = fresh(env);
  const played = structuredClone(base);
  played.coins = 345;
  played.residentXp = 120;
  played.xp = {...played.xp, cook: 70, pet: 15};
  played.bag = {...played.bag, "m:flour": 3};
  played.intro.seen = {...played.intro.seen, pick: 1};
  played.edit = {...played.edit, tips: {[env.day.day4(T0)]: 1}};
  for (const s0 of [base, played]) {
    for (const n of NAMES) {
      const pre = me(env, s0);
      const r = act(env, pre, tip(n));
      need(r.ok, `${n} が通らない`);
      need(same(rest(r.s), rest(pre)), `${n} で物語の記録のほかが動いた`);
      need(r.got.progress === undefined, `${n} で進んだものがある: ${JSON.stringify(r.got.progress)}`);
      need(!r.tally, `${n} で共同クエストの数えが出た`);
      const doneKeys = Object.keys(r.s.story.done).filter((k) => r.s.story.done[k] !== pre.story.done[k]);
      need(same(doneKeys, [`tip:${n}`]), `${n} で物語の記録の別の鍵が動いた: ${doneKeys}`);
    }
  }
  return true;
});

add("TP-5 画面に返す `story` 欄に、書いてある名前が表の順で `tips` に出る（はじめは空・時刻でない値は数えない）。口の読み出し（me）にも出る", async (env) => {
  const s = fresh(env);
  need(same(view(env, s).tips, []), `はじめの tips が空でない: ${view(env, s).tips}`);
  const a = act(env, act(env, s, tip("petHungry")).s, tip("pick")).s;
  need(same(view(env, a).tips, ["pick", "petHungry"]), `tips が表の順でない: ${view(env, a).tips}`);
  const b = structuredClone(s);
  b.story.done = {...b.story.done, "tip:pick": "x", "tip:hobby:cook": null, "tip:wearOpen": Number.NaN,
    "tip:fish": T0, "tip:petHungry": T0};
  need(same(env.sy.storyView(b).tips, ["petHungry"]), `時刻でない値・表に無い名前を数えた: ${env.sy.storyView(b).tips}`);
  const all = NAMES.reduce((x, n) => act(env, x, tip(n)).s, s);
  need(same(view(env, all).tips, NAMES), `全部書いたのに tips が違う: ${view(env, all).tips}`);
  const f = seedDb({[TR(UID.t)]: a});
  const {call} = v4Caller(env, f);
  const m = await call("GET", "/game/v4/me", "Bearer t");
  need(m.status === 200 && same(m.body.me.story.tips, ["pick", "petHungry"]), `口の読み出しに tips が無い: ${JSON.stringify(m.body.me?.story)}`);
  return true;
});

add("TP-6 章の数えに `tip:` が混ざらない: 1行を全部書いても、終えた章の一覧・いまの章と手順・始まっている章・手順が済んだか・章を終えた記録（`sealChapters`）・手順を進めた結果が、書かないときと同じ。`tips` に章の記録も混ざらない", (env) => {
  const S = env.sy;
  need(!S.STORY.some((ch) => ch.id === "tip" || ch.id.startsWith("tip:")), "章の id が tip とぶつかる");
  need(S.kindOf("tip:pick") === null && ![...S.STEP_IDS].some((x) => x.startsWith("tip:")), "物語の手順で tip: を書ける");
  const docs = storyDocs(env);
  need(docs.length > 60, `進みの見本が少ない（${docs.length}）`);
  const without = ({tips, ...v}) => v;
  let sealedAny = false;
  for (const [i, s] of docs.entries()) {
    const t = withTips(env, s);
    const v0 = S.storyView(s);
    const v1 = S.storyView(t);
    need(same(without(v0), without(v1)), `見本 ${i}: 1行を書くと物語の欄が変わる（${JSON.stringify(v0.done)} / ${JSON.stringify(v1.done)}）`);
    need(same(v1.tips, NAMES), `見本 ${i}: tips に章の記録が混ざる・欠ける: ${v1.tips}`);
    for (const ch of S.STORY) {
      need(S.chapterDone(s, ch) === S.chapterDone(t, ch) && S.chapterOpen(s, ch) === S.chapterOpen(t, ch),
        `見本 ${i}: ${ch.id} の終えた・始まったが変わる`);
      for (const st of ch.steps) {
        need(S.stepDone(s, ch, st) === S.stepDone(t, ch, st), `見本 ${i}: ${ch.id} の ${st} の済んだかが変わる`);
      }
    }
    const a = structuredClone(s);
    const b = structuredClone(t);
    const sa = S.sealChapters(a, T0 + 30 * H);
    const sb = S.sealChapters(b, T0 + 30 * H);
    need(same(sa, sb), `見本 ${i}: 章を終えた記録が変わる（${sa} / ${sb}）`);
    for (const id of sa) need(b.story.done[id] === T0 + 30 * H, `見本 ${i}: ${id} の記録が無い`);
    if (sa.length) sealedAny = true;
    /* いまの手順を口から進めても、結果と記録の鍵が同じ */
    const step = v0.open.find((x) => S.recorded(x.step) && !x.step.startsWith("quiz:") &&
      !x.step.startsWith("wait:") && !x.step.startsWith("own:") && !x.step.startsWith("wear:"));
    if (step) {
      const ra = act(env, s, {type: "story.step", step: step.step});
      const rb = act(env, t, {type: "story.step", step: step.step});
      need(ra.ok === rb.ok && same(ra.got?.story, rb.got?.story), `見本 ${i}: ${step.step} を進めた結果が変わる`);
      if (ra.ok) {
        const ka = Object.keys(ra.s.story.done).filter((k) => !k.startsWith("tip:")).sort();
        const kb = Object.keys(rb.s.story.done).filter((k) => !k.startsWith("tip:")).sort();
        need(same(ka, kb), `見本 ${i}: ${step.step} を進めた記録の鍵が変わる`);
      }
    }
  }
  need(sealedAny, "見本に章を終える形が無い（sealChapters を見ていない）");
  return true;
});

add("TP-7 欄の欠けた書類（物語の欄が無い・null・記録が配列）でも、取引の頭（`fill4`）がそろえて `story.tip` が書け、`tips` は空から始まる。書いてある1行は、取引の頭でも読み出しでも消えない", (env) => {
  const holes = [
    (s) => delete s.story,
    (s) => (s.story = null),
    (s) => (s.story = {done: null}),
    (s) => (s.story = {done: []}),
    (s) => (s.story = {}),
  ];
  for (const [i, hole] of holes.entries()) {
    const s = env.en.fresh4(ME, T0, ISL);
    hole(s);
    need(same(view(env, me(env, s)).tips, []), `欠け ${i}: tips が空から始まらない`);
    const r = act(env, s, tip("pick"));
    need(r.ok && r.s.story.done["tip:pick"] === T0, `欠け ${i}: 書けない（${r.why}）`);
    need(same(view(env, r.s).tips, ["pick"]), `欠け ${i}: 書いたのに tips に出ない`);
  }
  /* 書いてある書類は、取引の頭でそろえても変わらない（章の記録といっしょに残る） */
  const docs = storyDocs(env);
  const s = withTips(env, docs[docs.length - 1]);
  const x = structuredClone(s);
  const n = env.en.fill4(x, ME, T0 + 40 * H);
  need(n === 0 && same(x.story, s.story), `そろえる処理で物語の記録が変わった（${n} 欄）`);
  const after = me(env, s, ctx({now: T0 + 40 * H}));
  for (const k of NAMES) need(after.story.done[`tip:${k}`] === T0 + 7 * H, `読み出しで tip:${k} が消えた`);
  need(same(view(env, after).tips, NAMES), "読み出しのあとの tips が欠けた");
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "tp-names": {why: "口が表を見ずに、どんな名前でも受ける",
    patches: B("game/v4/parts/story", "typeof b.tip === \"string\" && story_1.TIP_NAMES.includes(b.tip) ?",
      "typeof b.tip === \"string\" ?"),
    red: ["TP-3"]},
  "tp-guard": {why: "中の書き手が表を見ない（口の形の見張りだけに頼る）",
    patches: B("game/v4/story", "if (!exports.TIP_NAMES.includes(name))\n        return { why: \"bad-request\" };\n", ""),
    red: ["TP-3"]},
  "tp-prefix": {why: "鍵を名前だけにする（tip: の頭を付けない。章の id とぶつかりうる）",
    patches: B("game/v4/story", "return `${TIP_HEAD}${name}`;", "return name;"),
    /* 頭が無いと、物語の記録の鍵から1行の記録を見分けられない（手順を進めた記録の鍵に混ざる） */
    red: ["TP-1", "TP-2", "TP-4", "TP-5", "TP-6", "TP-7"]},
  "tp-again": {why: "書いてあっても書き直す（2回目で時刻が変わる）",
    patches: B("game/v4/story", "if (at !== null)\n        return { tip: name, at, first: false };\n", ""),
    red: ["TP-2"]},
  "tp-coins": {why: "1行を書くたびにコインを付ける",
    patches: B("game/v4/parts/story", "return { ok: true, got: { tip: r } };",
      "s.coins += 5;\n        return { ok: true, got: { tip: r } };"),
    red: ["TP-4"]},
  "tp-events": {why: "1行の操作が行動を出す（拾ったと数える）",
    patches: B("game/v4/parts/story", "return { ok: true, got: { tip: r } };",
      "return { ok: true, got: { tip: r }, did: [{ ev: \"pick\", on: \"m:flour\" }] };"),
    red: ["TP-4"]},
  "tp-view": {why: "画面に返す欄に、書いてある名前を出さない",
    patches: B("game/v4/story", "tips: tipsOf(s),", "tips: [],"),
    red: ["TP-5", "TP-6", "TP-7"]},
  "tp-all": {why: "物語の記録の鍵を全部、出した1行として返す（章の記録が混ざる）",
    patches: B("game/v4/story", "return exports.TIP_NAMES.filter((name) => timeOf(s, tipKey(name)) !== null);",
      "return Object.keys((s.story && s.story.done) || {});"),
    red: ["TP-5", "TP-6", "TP-7"]},
  "tp-mix": {why: "終えた章の一覧に、出した1行も並べる",
    patches: B("game/v4/story", ".filter((ch) => chapterDone(s, ch)).map((ch) => ch.id),\n        items:",
      ".filter((ch) => chapterDone(s, ch)).map((ch) => ch.id).concat(tipsOf(s)),\n        items:"),
    red: ["TP-6"]},
  "tp-fill": {why: "取引の頭で、種類の合っている欄も素の値で上書きする（書いた1行が消える）",
    patches: B("game/v4/engine", "if (sameKind(cur[k2], d2))\n                continue;\n", ""),
    red: ["TP-2", "TP-5", "TP-7"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`TP-1` など）で書き、ここで確かめの名前に直す */
const legName = (leg) => {
  const c = checks.find((x) => x.name.startsWith(`${leg} `));
  if (!c) blind(`対照の狙いの足が無い: ${leg}`);
  return c.name;
};
for (const b of Object.values(breaks)) b.red = b.red.map(legName);
for (const c of checks) {
  if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
}

await runAll({
  title: "島のくらし Ver.4 の「初めて起きたときの1行」の記録（VS-26）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
