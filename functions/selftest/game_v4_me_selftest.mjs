/**
 * **島のくらし Ver.4 の口（`GET /game/v4/me`・`POST /game/v4/act`）が、通行証を置き、キャラクターの書類の道を
 * 取り決めどおりに渡しているか。**（#1810 の物語の PR 6。`functions/src/game/v4/http4.ts`）
 *
 *     node functions/selftest/game_v4_me_selftest.mjs
 *     BREAK=me-nocard node functions/selftest/game_v4_me_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 取り決め（移行の文書 表8-7・表8-13・表8-15、#1810 の 2026-12-13 の申し送り）:
 * - `me` のとき、いまの口（`GET /game/me`）と同じに通行証（`walkPass`）を置く。置けなくても答えは返す
 * - キャラクターを持つ人にだけ、その人のキャラクターの書類の道を `Job4.card` に渡す（`me` と `act` の両方）。
 *   引き当てはいまの版の1か所（`wardrobe.ts`）を借りる。画面に返すくらしの `card` は、そのときだけ true
 * - 切り替えの前の試し（`trial`）では、道を渡してもキャラクターの書類に書かない（`syncCard4`）。本番の行き先では、
 *   `wear.set` のあとに札へ写す
 * - 書類の道や名前は画面に返さない（返すのは有無だけ）
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 借りる引き当て（`deps.characterPath`・`deps.walkPass`）は、呼ばれ方を覚える偽物を差す。
 *
 * 足（確かめ）の名前の頭は ME。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本以上ある。**
 */

import {CHANNELS, UID, blind, build, caller, fixedCrypto, load, logs, makeDb, runAll} from "./game_harness.mjs";

build();

/* ================================================================ 読み込み */

const STOCK = "game/v4/quiz.gen";
const cache = new Map();
/**
 * 細工を当てた一式を読み込む（同じ細工なら控えを返す）。
 * @param {object} patches 細工（`game/v4/http4` と、それが読む `game/v4/serve`）
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const qg = load(STOCK, {holder});
  const env = {
    holder,
    h4: load("game/v4/http4", {holder, patches, stubs: {[STOCK]: qg, crypto: fixedCrypto(7)}}),
    sv: load("game/v4/serve", {holder, stubs: {[STOCK]: qg}}),
  };
  cache.set(key, env);
  return env;
}

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
/** `a` のチャンネルのキャラクターの書類（偽の id）。`c` のチャンネルは結んでいるが、キャラクターを持たない */
const CHAR_A = "islandCharacter/selftestcharaaaaaaaaaaaa";
/** 画面に返してはいけない字（書類の道・id・入れ物の名前） */
const LEAK = /selftestchar|islandCharacter/;
/** 札に写っていた品（外すと変わる形で置く） */
const WORN = {key: "d:selftest", hold: {kind: "dish"}, x: 0.5, y: 0.5, s: 0.3, at: "2026-12-01T00:00:00.000Z", by: "u"};

let opN = 0;
const newOp = () => `op-me-${++opN}`;
const unwear = () => ({op: newOp(), type: "wear.set", item: null, pet: null});
const tip = (name) => ({op: newOp(), type: "story.tip", tip: name});

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}

/**
 * Ver.4 の口を叩く道具。関所はあやと・テスター（`t`・`a`・`c`）。`a` だけがキャラクターを持つ。
 * 借りる引き当ては、呼ばれ方を `spy` に覚え、`spy.pathFail`・`spy.passFail` で投げる。
 * @param {object} env 一式
 * @param {object} o `{v4}`（切り替えの目印を Ver.4 にして本番の行き先にする）
 * @return {object} `{f, call, quota, deps, spy}`
 */
function rig(env, o = {}) {
  const f = makeDb();
  env.holder.db = f.db;
  if (o.v4) f.docs.set("gameConfig/switch", {v: {mode: "v4"}, ver: 0});
  f.docs.set(CHAR_A, {v: {channelId: CHANNELS["Bearer a"], wearing: {item: WORN, pet: null, outfit: "o1"}}, ver: 0});
  const clock = {t: T0};
  const gate = {open: false, testers: new Set([UID.t, UID.a, UID.c])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  const {call, quota, deps} = caller(http, clock);
  const spy = {path: [], pass: [], pathFail: false, passFail: false};
  deps.characterPath = async (channelId) => {
    spy.path.push(channelId);
    if (spy.pathFail) throw new Error("引けない");
    return channelId === CHANNELS["Bearer a"] ? CHAR_A : null;
  };
  deps.walkPass = async (uid, channelId) => {
    spy.pass.push([uid, channelId]);
    if (spy.passFail) throw new Error("置けない");
    return channelId === CHANNELS["Bearer a"];
  };
  return {f, call, quota, deps, spy};
}

/** キャラクターの書類への書き込みの数 */
const charWrites = (f) => f.stats.writes.filter((p) => p.startsWith("islandCharacter/")).length;

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

add("ME-1 `GET /game/v4/me` の `card` は、キャラクターを持つ人だけ true（結んだチャンネルで引き当てを借りる）。結んでいるが持たない人・結んでいない人・引き当てを借りていない口では false", async (env) => {
  const {call, spy, deps} = rig(env);
  const a = await call("GET", "/game/v4/me", "Bearer a");
  need(a.status === 200 && a.body.me?.card === true, `持つ人の card が true でない（${a.status} ${a.body.me?.card}）`);
  need(spy.path.length === 1 && spy.path[0] === CHANNELS["Bearer a"], `引き当てを結んだチャンネルで借りていない: ${JSON.stringify(spy.path)}`);
  for (const tok of ["Bearer c", "Bearer t", "Bearer owner"]) {
    const r = await call("GET", "/game/v4/me", tok);
    need(r.status === 200 && r.body.me?.card === false, `${tok} の card が false でない（${r.status} ${r.body.me?.card}）`);
  }
  delete deps.characterPath;
  const b = await call("GET", "/game/v4/me", "Bearer a");
  need(b.status === 200 && b.body.me?.card === false, `引き当てを借りていない口で card が true（${b.body.me?.card}）`);
  return true;
});

add("ME-2 `POST /game/v4/act` の答えの `card` も、`me` と同じ（持つ人は true・持たない人は false。操作のあとに画面のくらしが替わっても、持つかが消えない）", async (env) => {
  const {call, spy} = rig(env);
  for (const [tok, want] of [["Bearer a", true], ["Bearer c", false], ["Bearer t", false]]) {
    await call("GET", "/game/v4/me", tok);
    const n = spy.path.length;
    const r = await call("POST", "/game/v4/act", tok, tip("pick"));
    need(r.status === 200 && r.body.ok && r.body.me?.card === want, `${tok} の操作の答えの card が ${want} でない（${r.status} ${r.body.me?.card}）`);
    need(spy.path.length === n + 1, `${tok} の操作で引き当てを借りていない`);
  }
  return true;
});

add("ME-3 通行証は `me` のときだけ、本人の uid と結んだチャンネルで1回置く。操作・断った要求（ログインしていない・試す人でない・1日の枠を超えた）では置かず、引き当ても借りない", async (env) => {
  const {call, spy, quota} = rig(env);
  await call("GET", "/game/v4/me", "Bearer a");
  await call("GET", "/game/v4/me", "Bearer t");
  need(JSON.stringify(spy.pass) === JSON.stringify([[UID.a, CHANNELS["Bearer a"]], [UID.t, undefined]]),
    `me で通行証を置く呼び方が違う: ${JSON.stringify(spy.pass)}`);
  const n = spy.pass.length;
  await call("POST", "/game/v4/act", "Bearer a", tip("pick"));
  await call("POST", "/game/v4/act", "Bearer a", unwear());
  need(spy.pass.length === n, "操作で通行証を置いた");
  const p0 = spy.path.length;
  const none = await call("GET", "/game/v4/me", undefined);
  const closed = await call("GET", "/game/v4/me", "Bearer b");
  quota.set(`game4-me_${UID.c}`, 1e9);
  const limit = await call("GET", "/game/v4/me", "Bearer c");
  need(none.status === 401 && closed.status === 403 && limit.status === 429,
    `断るはずの要求が通った（${none.status} ${closed.status} ${limit.status}）`);
  need(spy.pass.length === n && spy.path.length === p0, "断った要求で通行証を置いた・引き当てを借りた");
  return true;
});

add("ME-4 通行証が置けない・引き当てが投げても、くらしの答えは返す（200・`me` あり）。通行証だけが投げたら `card` は道のとおり、引き当てが投げたら持たないとみなす。どちらも記録に残す", async (env) => {
  const {call, spy} = rig(env);
  logs.warn.length = 0;
  spy.passFail = true;
  const a = await call("GET", "/game/v4/me", "Bearer a");
  need(a.status === 200 && a.body.ok && a.body.me?.card === true, `通行証が置けないと答えが返らない（${a.status} ${a.body?.why} ${a.body?.me?.card}）`);
  need(logs.warn.some((w) => /walk pass/.test(w)), "通行証が置けなかったことを記録に残さない");
  spy.passFail = false;
  spy.pathFail = true;
  const b = await call("GET", "/game/v4/me", "Bearer a");
  need(b.status === 200 && b.body.ok && b.body.me?.card === false, `引き当てが投げると答えが返らない（${b.status} ${b.body?.why} ${b.body?.me?.card}）`);
  const c = await call("POST", "/game/v4/act", "Bearer a", tip("pick"));
  need(c.status === 200 && c.body.ok && c.body.me?.card === false, `引き当てが投げると操作の答えが返らない（${c.status} ${c.body?.why}）`);
  need(logs.warn.some((w) => /character path/.test(w)), "引き当てが投げたことを記録に残さない");
  spy.passFail = true;
  const d = await call("GET", "/game/v4/me", "Bearer a");
  need(d.status === 200 && d.body.ok && d.body.me, `両方投げると答えが返らない（${d.status}）`);
  return true;
});

add("ME-5 切り替えの前の試し（`trial`）では、道を渡しても `wear.set` のあとにキャラクターの書類へ書かない（本番の書類が違う着せ替えを持っていても）。本番の行き先では、持つ人の札に写し（`wearing.item`・`wearing.pet`。`wearing.dish` などは触らない）、持たない人はキャラクターの書類に書かない", async (env) => {
  /* 試し: 本番の書類を、札と違う着せ替えで置く（試しの守りが外れると、写して札が変わる） */
  const t = rig(env);
  need((await t.call("GET", "/game/v4/me", "Bearer a")).body.me?.card === true, "試しで card が true でない");
  const trialDoc = t.f.docs.get(env.sv.pathOf("trial", UID.a))?.v;
  need(trialDoc, "試しの書類ができない");
  t.f.docs.set(env.sv.pathOf("live", UID.a), {v: structuredClone(trialDoc), ver: 0});
  const w0 = charWrites(t.f);
  const r = await t.call("POST", "/game/v4/act", "Bearer a", unwear());
  need(r.status === 200 && r.body.ok, `試しで着せ替えが通らない（${r.status} ${r.body?.why}）`);
  need(charWrites(t.f) === w0, "試しで、キャラクターの書類に書いた");
  need(JSON.stringify(t.f.docs.get(CHAR_A).v.wearing.item) === JSON.stringify(WORN), "試しで、札が変わった");
  /* 本番の行き先 */
  const l = rig(env, {v4: true});
  for (const u of [UID.a, UID.c]) l.f.docs.set(env.sv.pathOf("live", u), {v: {...structuredClone(trialDoc), uid: u}, ver: 0});
  const m = await l.call("GET", "/game/v4/me", "Bearer a");
  need(m.status === 200 && m.body.me?.card === true, `本番の行き先で card が true でない（${m.status} ${m.body?.why}）`);
  const live = await l.call("POST", "/game/v4/act", "Bearer a", unwear());
  need(live.status === 200 && live.body.ok, `本番の行き先で着せ替えが通らない（${live.status} ${live.body?.why}）`);
  const c1 = l.f.docs.get(CHAR_A).v;
  need(c1.wearing.item === null && c1.wearing.pet === null, `本番の行き先で、持つ人の札に写らない: ${JSON.stringify(c1.wearing)}`);
  need(c1.wearing.outfit === "o1" && c1.channelId === CHANNELS["Bearer a"], "札のほかの欄を書き換えた");
  const w1 = charWrites(l.f);
  const other = await l.call("POST", "/game/v4/act", "Bearer c", unwear());
  need(other.status === 200 && other.body.ok, `持たない人の着せ替えが通らない（${other.status} ${other.body?.why}）`);
  need(charWrites(l.f) === w1, "持たない人の着せ替えで、キャラクターの書類に書いた");
  return true;
});

add("ME-6 書類の道・id・入れ物の名前は、画面に返さない（`me`・操作の答えの全部。試しと本番の行き先の両方）", async (env) => {
  for (const v4 of [false, true]) {
    const {call, f} = rig(env, {v4});
    if (v4) {
      const pre = rig(env);
      await pre.call("GET", "/game/v4/me", "Bearer a");
      const d = pre.f.docs.get(env.sv.pathOf("trial", UID.a)).v;
      env.holder.db = f.db;
      f.docs.set(env.sv.pathOf("live", UID.a), {v: structuredClone(d), ver: 0});
    }
    const out = [
      await call("GET", "/game/v4/me", "Bearer a"),
      await call("POST", "/game/v4/act", "Bearer a", tip("pick")),
      await call("POST", "/game/v4/act", "Bearer a", unwear()),
    ];
    need(out.every((r) => r.status === 200 && r.body.ok), `${v4 ? "本番" : "試し"}で答えが返らない: ${out.map((r) => r.status)}`);
    const leak = out.find((r) => LEAK.test(JSON.stringify(r.body)));
    need(!leak, `${v4 ? "本番" : "試し"}で書類の道を返した: ${leak ? JSON.stringify(leak.body).match(LEAK)?.[0] : ""}`);
  }
  return true;
});

add("ME-7 返事が消えた操作は、`me?ops=<番号>` で済んだかを確かめられる: 済んでいればその結果が `landed` に入り、済んでいない番号・ほかの人の番号・形の違う番号は入らない。聞いただけでは何も実行しない。同じ番号の送り直しは重ねて数えない（V-X08-2・G-92）", async (env) => {
  const {call, f} = rig(env);
  await call("GET", "/game/v4/me", "Bearer a");
  await call("GET", "/game/v4/me", "Bearer t");
  const buy = {op: newOp(), type: "shop.buy", key: "m:flour", n: 1};
  const never = newOp();
  /* 買ったが、返事は画面に届かなかった */
  const lost = await call("POST", "/game/v4/act", "Bearer a", buy);
  need(lost.body.ok, `見本の前提（小麦を買える）が崩れた（${lost.body.why}）`);
  const writes = f.stats.writes.length;
  const r = await call("GET", `/game/v4/me?ops=${buy.op},${never},x`, "Bearer a");
  need(r.status === 200 && JSON.stringify(Object.keys(r.body.landed ?? {})) === JSON.stringify([buy.op]) &&
    JSON.stringify(r.body.landed[buy.op]) === JSON.stringify(lost.body.got), `済んだ操作の結果を返さない（${JSON.stringify(r.body.landed)}）`);
  need(r.body.me.coins === lost.body.me.coins && !f.stats.writes.slice(writes).some((p) => /gameTrial|gamePlayers/.test(p)), "聞いただけで、くらしを書いた");
  const other = await call("GET", `/game/v4/me?ops=${buy.op}`, "Bearer t");
  need(JSON.stringify(other.body.landed) === "{}", `ほかの人の操作の結果を返した（${JSON.stringify(other.body.landed)}）`);
  const plain = await call("GET", "/game/v4/me", "Bearer a");
  need(!("landed" in plain.body), "聞いていないのに landed を返した");
  const twice = await call("POST", "/game/v4/act", "Bearer a", buy);
  need(twice.body.ok && twice.body.me.coins === lost.body.me.coins, "同じ番号の送り直しで、2回買った");
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "me-nocard": {why: "キャラクターの書類の道を、取引に渡さない",
    patches: B("game/v4/http4", "card }, (isMe &&", "}, (isMe &&"),
    red: ["ME-1", "ME-2", "ME-4", "ME-5"]},
  "me-actcard": {why: "道を `me` のときだけ引く（操作の答えの card が消え、本番の着せ替えが札に写らない）",
    patches: B("game/v4/http4", "        cardOf4(deps, who, isMe),\n", "        isMe ? cardOf4(deps, who, isMe) : null,\n"),
    red: ["ME-2", "ME-5"]},
  "me-nopass": {why: "Ver.4 の口で通行証を置かない",
    patches: B("game/v4/http4", "        isMe && deps.walkPass ?\n", "        false && deps.walkPass ?\n"),
    red: ["ME-3", "ME-4"]},
  "me-passact": {why: "操作のたびに通行証を置く",
    patches: B("game/v4/http4", "        isMe && deps.walkPass ?\n", "        deps.walkPass ?\n"),
    red: ["ME-3"]},
  "me-passthrow": {why: "通行証が置けないと、くらしの答えごと落ちる",
    patches: B("game/v4/http4", "deps.walkPass(who.uid, who.channelId).catch(warn(\"walk pass\"))", "deps.walkPass(who.uid, who.channelId)"),
    red: ["ME-4"]},
  "me-paththrow": {why: "引き当てが投げると、くらしの答えごと落ちる",
    patches: B("game/v4/http4", "deps.characterPath(who.channelId).catch(warn(\"character path\"))", "deps.characterPath(who.channelId)"),
    red: ["ME-4"]},
  "me-trialwrite": {why: "切り替えの前の試しでも、キャラクターの書類に写す",
    patches: B("game/v4/serve", "    if (job.route !== \"live\")\n        return { ok: false, why: \"trial\" };\n", ""),
    red: ["ME-5"]},
  "me-landed": {why: "済んだかを聞かれても、返さない（画面は、届かなかったと思って2回買う）",
    patches: B("game/v4/serve", "asked.includes(o.op)", "false"),
    red: ["ME-7"]},
  "me-leak": {why: "画面に返すくらしに、キャラクターの書類の道を載せる",
    patches: B("game/v4/http4", "Object.assign({ ok: true, me: out.me },", "Object.assign({ ok: true, me: Object.assign({}, out.me, { cardPath: card }) },"),
    red: ["ME-6"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`ME-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 の口の通行証とキャラクターの書類の道（#1810 の物語の PR 6）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
