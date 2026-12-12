/**
 * **島のくらし Ver.4 の操作の受け口・島民レベル・デイリー・導入クエスト・クールダウン・
 * ミニゲームの途中の保存が、仕様（`docs/island-game-v4.md` 5章・8章・V-X08）どおりか。**（段2。#1763）
 *
 *     node functions/selftest/game_v4_level_selftest.mjs
 *     BREAK=sw-place node functions/selftest/game_v4_level_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` と `lib/game/http.js` を、偽の Firestore（`game_harness.mjs`）で回す。
 * 本番にも資格情報にも触らない。期待する値は、この見張りが K と仕様の条から別に組む
 * （受け口の関数の答えを写さない）。島民レベルの読みと見積もりの秒は、数値の試算
 * （`tools/game/v4sim/`）の関数と突き合わせる。
 *
 * 足（確かめ）は条ごと。名前の頭は 切り替え SW・島民レベル LV・解放 UN・導入クエスト IQ・
 * デイリー DL・クールダウン CD・ミニゲームの途中 PL・受け口 OP。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {
  LIB,
  REPO,
  UID,
  blind,
  build,
  caller,
  fixedCrypto,
  load,
  makeDb,
  runAll,
} from "./game_harness.mjs";

build();

/* ================================================================ 読み込み */

/**
 * `lib/` の1枚が読み込む `lib/` の名前を全部（自分を含む）。細工を、読み込みの道の中の名前にだけ渡すため。
 * @param {string} name `game/v4/engine` など
 * @param {Set<string>} seen 辿った名前
 * @return {Set<string>} 名前
 */
function closure(name, seen = new Set()) {
  if (seen.has(name)) return seen;
  seen.add(name);
  const file = join(LIB, `${name}.js`);
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(/require\("(\.[^"]+)"\)/g)) {
    const abs = resolve(dirname(file), m[1]);
    closure(abs.slice(LIB.length + 1), seen);
  }
  return seen;
}

const only = (patches, names) =>
  Object.fromEntries(Object.entries(patches).filter(([k]) => names.has(k)));
const merge = (a, b) => {
  const out = {...a};
  for (const [k, v] of Object.entries(b)) out[k] = [...(out[k] ?? []), ...v];
  return out;
};

/* いまの口は Ver.4 の口を偽物に差し替えて読むので、細工は `game/http` の分だけ渡す */
const HTTP_NAMES = new Set(["game/http"]);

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
  const one = (name, stubs = {}) =>
    load(name, {holder, patches: only(patches, closure(name)), stubs});
  const env = {
    patches,
    holder,
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    cd: one("game/v4/cooldown"),
    lv: one("game/v4/level"),
    dl: one("game/v4/daily"),
    pl: one("game/v4/play"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
    sv: one("game/v4/serve"),
    mg: one("game/v4/migrate"),
    h4: one("game/v4/http4", {crypto: fixedCrypto(7)}),
    /** いまの口（Ver.4 の口は差し替えた偽物。いまの口が読み込まないことと、道の頭で渡すことを見る） */
    http: (stub) => load("game/http", {holder,
      patches: only(patches, HTTP_NAMES), stubs: {"game/v4/http4": stub}}),
    rules: one("game/rules.gen"),
    with: (extra) => envOf(merge(patches, extra)),
  };
  env.reg = env.en.registry([...env.parts.PARTS, samplePart(env)]);
  cache.set(key, env);
  return env;
}

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const H = 3_600_000;
const MIN = 60_000;
const DAY = 24 * H;
const ME = "uidSELFTESTMEMEMEMEMEMEMEME";
const W1 = {island: "balkans", landmarks: 1};
const W0 = {island: "balkans", landmarks: 0};
const P = (uid) => `gamePlayers/balkans_${uid}`;
const TR = (uid) => `gameTrial/balkans_${uid}`;

let opN = 0;
const newOp = () => `op-selftest-${++opN}`;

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

/**
 * 受け口に続けて通し、書類を進める（断られたら落とす）。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object[]} bodies 本文
 * @param {object} c 文脈
 * @return {object} 書類
 */
function drive(env, s, bodies, c = ctx()) {
  let cur = s;
  for (const b of bodies) {
    const r = act(env, cur, b, c);
    if (r.kind !== "done" || !r.ok) {
      throw new Error(`断られた: ${JSON.stringify(b)} → ${r.why ?? r.kind}`);
    }
    cur = r.s;
  }
  return cur;
}

/** 試しの書類（デイリーは空にして、導入クエストの経験値だけを見る） */
function quiet(env, c = ctx()) {
  const s = env.en.fresh4(ME, c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  return s;
}

const ev = (e) => ({type: "trial.event", ev: e});
const xpTo = (env, hobby, lv) =>
  ({type: "trial.xp", hobby, n: Math.max(1, env.K["K-51"].cum[lv - 1])});

/**
 * K-04 の手順を、並びの順に1つずつ本人の操作で終える（選ぶ段では `pick` を選ぶ）。
 * @param {object} env 一式
 * @param {object} s0 書類
 * @param {string} pick 選ぶ趣味
 * @param {object} c 文脈
 * @return {{s: object, log: object[]}} 終えたあとの書類と、手順ごとの記録
 */
function walkIntro(env, s0, pick = "gourmet", c = ctx()) {
  let s = s0;
  const log = [];
  const other = pick === "gourmet" ? "photo" : "gourmet";
  const PLAY = {travel: "dispatch", cook: "cook", gourmet: "dine", photo: "photo", pet: "petCare"};
  for (const st of env.K["K-04"]) {
    if (!s.hobbies[pick] && env.lv.choosable(s, c.world).includes(pick)) {
      s = drive(env, s, [{type: "choose", hobby: pick}], c);
    }
    const xp0 = s.residentXp;
    const m = /^(lv|n):([a-z]+):(\d+)$/.exec(st.ev);
    const slot = (h) => (h === "choice" ? pick : h === "second" ? other : h);
    let bodies;
    if (!m) {
      const e = st.ev === "media1" ? PLAY[pick] : st.ev === "media2" ? PLAY[other] : st.ev;
      bodies = [ev(e)];
    } else if (m[1] === "lv") {
      bodies = [xpTo(env, slot(m[2]), Number(m[3]))];
    } else {
      bodies = Array.from({length: Number(m[3])}, () => ev(PLAY[slot(m[2])]));
    }
    s = drive(env, s, bodies, c);
    log.push({ev: st.ev, xp: s.residentXp - xp0, done: s.intro.done[st.ev] !== undefined});
  }
  return {s, log};
}

/* ---------------------------------------------------------------- 見本の遊び */

/**
 * 見張りだけの遊びの部品（3段・答えは種から。ミニゲームの途中の保存の共通の部品を、
 * あとの段と同じ形で受け口に乗せて確かめる）。始めるときにコインを1枚使う。
 * @param {object} env 一式
 * @return {object} 部品
 */
function samplePart(env) {
  const {en, pl} = env;
  const reveal = (plan, i) => ({i, choices: 3});
  const judge = (plan, i, input) =>
    Number.isInteger(input) && input >= 0 && input < 3 ?
      (input === plan.answers[i] ? "hit" : "miss") : null;
  const start = en.defineOp({
    type: "sample.start", hobby: "cook",
    parse: () => ({}),
    run(s, _b, c) {
      const r = pl.beginPlay(s, "cook", c.now, () => {
        if (s.coins < 1) return {why: "coins"};
        s.coins -= 1;
        const seed = c.seed >>> 0;
        const answers = [seed % 3, Math.floor(seed / 3) % 3, Math.floor(seed / 9) % 3];
        return {id: c.op, seed, plan: {answers}, paid: {coins: 1}};
      });
      if ("why" in r) return {ok: false, why: r.why};
      pl.markShown(s, "cook", c.now);
      return {ok: true, got: {resumed: r.resumed, play: pl.publicPlay(r.play, 3, reveal)}};
    },
  });
  const step = en.defineOp({
    type: "sample.step", hobby: "cook",
    parse: (b) => (Number.isInteger(b.i) ? {i: b.i, pick: b.pick} : null),
    run(s, b, c) {
      const r = pl.stepPlay(s, "cook", b.i, b.pick, c.now, 3, judge);
      if ("why" in r) return {ok: false, why: r.why};
      pl.markShown(s, "cook", c.now);
      return {ok: true, got: {judge: r.step.judge, already: r.already}};
    },
  });
  const end = en.defineOp({
    type: "sample.end", hobby: "cook",
    parse: () => ({}),
    run(s) {
      const p = pl.endPlay(s, "cook");
      if (!p) return {ok: false, why: "no-play"};
      const hits = p.steps.filter((x) => x.judge === "hit").length;
      return {ok: true, got: {hits}, events: hits ? ["cook"] : []};
    },
  });
  return {
    name: "sample",
    ops: [start, step, end],
    /* 時間の限りのある段: 出してから10秒 */
    settle: (s, now) => pl.settlePlay(s, "cook", now, (_plan, _i, at) => at + 10_000),
  };
}

/* ---------------------------------------------------------------- 口 */

/**
 * 偽の置き場を作る（書類を置き、書いた記録を空にする）。
 * @param {object} docs 道 → 中身
 * @return {object} 偽の置き場
 */
function seedDb(docs = {}) {
  const f = makeDb();
  for (const [p, d] of Object.entries(docs)) {
    f.docs.set(p, {v: structuredClone(d), ver: 0});
  }
  return f;
}
const dump = (f) => Object.fromEntries([...f.docs].map(([p, d]) => [p, d.v]));

/**
 * Ver.4 の口を叩く道具（関所は あやと・テスター `UID.t`）。
 * @param {object} env 一式
 * @param {object} f 偽の置き場
 * @param {object} gate 関所
 * @return {object} `{call, quota, clock}`
 */
function v4Caller(env, f, gate = {open: false, testers: new Set([UID.t])}) {
  env.holder.db = f.db;
  const clock = {t: T0};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  const c = caller(http, clock);
  return {...c, clock};
}

/** いまの形（第3版）の遊ぶ人の書類 */
function v3Doc(uid) {
  return {island: "balkans", uid, made: T0 - 100 * H, coins: 120,
    bag: {"m:flour": 2}, bagAt: {"m:flour": T0 - 50 * H}, recipes: [], seen: [],
    cooked: {}, xp: {errand: 0, cook: 0, farm: 0, pet: 0}, dex: {}, ops: [], rev: 4,
    updatedAt: T0 - H};
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ---------------- 切り替え（VM-38・VM-8・VM-4） ---------------- */

add("SW-1 切り替え前は、あやととテスターの分を試しの書類にだけ書き、いまの書類に1つも書かない", async (env) => {
  for (const sw of [null, {mode: "v3"}]) {
    /* テスターはいまの書類を持たない人（書けば新しく作ってしまう）、あやとはいまの形の書類を持つ人 */
    const before = {[P(UID.owner)]: v3Doc(UID.owner), ...(sw ? {"gameConfig/switch": sw} : {})};
    const f = seedDb(before);
    const {call, clock} = v4Caller(env, f);
    for (const who of ["Bearer t", "Bearer owner"]) {
      const r = await call("GET", "/game/v4/me", who);
      for (const e of ["pick", "shake", "dispatch"]) {
        const a = await call("POST", "/game/v4/act", who, {...ev(e), op: newOp()});
        need(a.status === 200 && a.body.ok, `${who} の ${e} が断られた（${a.status}・${a.body.why}）`);
      }
      clock.t += DAY;
      await call("GET", "/game/v4/me", who);
      const bad = f.stats.writes.filter((p) => !p.startsWith("gameTrial/"));
      need(!bad.length, `${who}: 試しの書類の外に書いた: ${[...new Set(bad)].join(", ")}`);
      need(r.status === 200 && r.body.ok && r.body.me.place === "trial",
        `${who} の読み出しが試しにならない（${r.status}）`);
    }
    need(same(dump(f)[P(UID.owner)], before[P(UID.owner)]) && dump(f)[P(UID.t)] === undefined,
      "いまの書類が変わった・増えた");
    need(dump(f)[TR(UID.owner)]?.v === 4 && dump(f)[TR(UID.t)]?.v === 4,
      "試しの書類が Ver.4 の形で無い");
  }
  return true;
});

add("SW-2 切り替え前は、ほかの人を closed で断り、何も書かず1日の枠も使わない", async (env) => {
  const f = seedDb({[P(UID.a)]: v3Doc(UID.a)});
  const {call, quota} = v4Caller(env, f);
  const r = await call("GET", "/game/v4/me", "Bearer a");
  const a = await call("POST", "/game/v4/act", "Bearer a", {...ev("pick"), op: newOp()});
  need(r.status === 403 && r.body.why === "closed" && a.status === 403,
    `ほかの人を通した（${r.status}・${a.status}）`);
  need(!f.stats.writes.length && quota.size === 0, "断ったのに書いた・枠を使った");
  const n = await call("GET", "/game/v4/me", undefined);
  need(n.status === 401 && n.body.why === "signin", "ログインしていない人を通した");
  return true;
});

add("SW-3 目印 stop・形の違う目印は保守中。check はあやとだけ本番、v4 は v が 4 でない書類を書かずに保守中", async (env) => {
  for (const sw of [{mode: "stop"}, {mode: "nope"}, {}]) {
    const f = seedDb({"gameConfig/switch": sw, [P(UID.owner)]: v3Doc(UID.owner)});
    const {call} = v4Caller(env, f);
    const r = await call("GET", "/game/v4/me", "Bearer owner");
    need(r.status === 503 && r.body.why === "maintenance" && !f.stats.writes.length,
      `目印 ${JSON.stringify(sw)} で保守中にならない（${r.status}）`);
  }
  /* check: あやとは本番（いまの形の書類は書かずに保守中・始めていない人は Ver.4 の書類を作る）。テスターは保守中 */
  {
    const f = seedDb({"gameConfig/switch": {mode: "check"}, [P(UID.owner)]: v3Doc(UID.owner)});
    const {call} = v4Caller(env, f);
    const o = await call("GET", "/game/v4/me", "Bearer owner");
    need(o.status === 503 && !f.stats.writes.length, "いまの形の書類を Ver.4 の口が書いた（check）");
    const t = await call("GET", "/game/v4/me", "Bearer t");
    need(t.status === 503, "check でテスターを通した");
  }
  /* v4: いまの形の書類は保守中・Ver.4 の形なら本番の書類に書く・試しの書類は書かない */
  {
    const v4doc = env.en.fresh4(UID.c, T0 - DAY);
    const f = seedDb({"gameConfig/switch": {mode: "v4"}, [P(UID.owner)]: v3Doc(UID.owner),
      [P(UID.c)]: v4doc});
    const {call} = v4Caller(env, f, {open: true, testers: new Set()});
    const o = await call("GET", "/game/v4/me", "Bearer owner");
    need(o.status === 503 && !f.stats.writes.length, "いまの形の書類を Ver.4 の口が書いた（v4）");
    const c = await call("POST", "/game/v4/act", "Bearer c", {...ev("pick"), op: newOp()});
    need(c.status === 403 && c.body.why === "closed", "本番で試しだけの操作を通した");
    const m = await call("GET", "/game/v4/me", "Bearer c");
    need(m.status === 200 && m.body.me.place === "live" &&
      f.stats.writes.every((p) => p === P(UID.c)), "Ver.4 の書類を本番の置き場で読み書きしない");
  }
  return true;
});

add("SW-4 いまの口の動きは変わらない（Ver.4 の口は道の頭が /game/v4/ のときだけ渡す）", async (env) => {
  let calls = 0;
  let gate = null;
  const stub = {handleV4: async (q, res, deps, g) => {
    calls += 1;
    gate = g;
    res.json({ok: true});
    return true;
  }};
  const http = env.http(stub);
  const f = seedDb();
  env.holder.db = f.db;
  const clock = {t: T0};
  const {call} = caller(http, clock);
  const prev = process.env.GAME_TESTERS;
  process.env.GAME_TESTERS = UID.t;
  try {
    const me = await call("GET", "/game/me", "Bearer owner");
    const isl = await call("GET", "/game/island", undefined);
    need(me.status === 200 && typeof me.body?.coins === "number" && isl.status === 200,
      "いまの口が答えない");
    need(calls === 0, "いまの口の道で Ver.4 の口を呼んだ");
    need(!f.stats.writes.some((p) => p.startsWith("gameTrial/")), "いまの口が試しの書類に書いた");
    const v = await call("GET", "/game/v4/me", "Bearer owner");
    need(v.handled && calls === 1 && gate && gate.open === false && gate.testers.has(UID.t),
      "Ver.4 の道を渡さない・関所の材料を渡さない");
  } finally {
    if (prev === undefined) delete process.env.GAME_TESTERS;
    else process.env.GAME_TESTERS = prev;
  }
  return true;
});

/* ---------------- 島民レベル（V-A04・K-01・K-02） ---------------- */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const KSIM = KSRC.cloneK();

add("LV-1 島民レベルは K-01 の表で読み、上限を置かず表の先は伸ばす（試算の読みと同じ・下がらない）", (env) => {
  const {need: nd, growAfter} = env.K["K-01"];
  const k = KSIM;
  for (const [id, val] of Object.entries(env.K)) k[id].value = structuredClone(val);
  let last = 0;
  for (let xp = 0; xp <= 40000; xp += 7) {
    const lv = env.lv.residentLevel(xp);
    need(lv === SIM.islandLevel(k, xp), `${xp} で試算と違う（${lv}）`);
    need(lv >= last, "経験値が増えてレベルが下がった");
    last = lv;
  }
  const top = nd.reduce((a, b) => a + b, 0);
  need(env.lv.residentLevel(top) === nd.length + 1 &&
    env.lv.needAt(nd.length + 1) === nd[nd.length - 1] + growAfter &&
    env.lv.needAt(nd.length + 3) === nd[nd.length - 1] + 3 * growAfter, "表の先の伸び");
  need(env.lv.residentLevel(1e7) > 100, "上限で止まった");
  return true;
});

add("LV-2 上がったときの報酬は1段ごとに K-02 のコインだけ（スタミナの上限は変えない）", (env) => {
  const s = env.en.fresh4(ME, T0);
  const coins0 = s.coins;
  const nd = env.K["K-01"].need;
  const g = env.lv.gainResident(s, nd[0] + nd[1]);
  const k2 = env.K["K-02"];
  const want = (k2.base + k2.perLevel * 2) + (k2.base + k2.perLevel * 3);
  need(same(g.levels, [2, 3]) && g.coins === want && s.coins === coins0 + want,
    `コイン ${g.coins}（${want} のはず）`);
  need(env.cd.staminaRule().max === env.K["K-11"], "スタミナの上限が K-11 でない");
  const s2 = drive(env, s, [ev("pick")]);
  need(env.en.view4(s2, ctx(), env.reg).stamina.max === env.K["K-11"], "レベルでスタミナの上限が変わった");
  return true;
});

add("LV-3 島民経験値の入口は導入クエストとデイリーだけ（趣味の経験値・数えない行動では動かない）", (env) => {
  let s = walkIntro(env, quiet(env)).s;
  need(!env.lv.introNext(s), "導入クエストが終わらない");
  const xp0 = s.residentXp;
  s = drive(env, s, [xpTo(env, "cook", 6), ev("sellShop"), ev("eat"), ev("buyRecipe"),
    ev("dispatch"), ev("enqueue")]);
  need(s.residentXp === xp0, `入口の外で ${s.residentXp - xp0} 入った`);
  return true;
});

/* ---------------- 趣味の解放（V-A05・K-03・U-11） ---------------- */

/**
 * 島民レベルを lv の頭まで上げた書類。
 * @param {object} env 一式
 * @param {number} lv レベル
 * @return {object} 書類
 */
function atLevel(env, lv) {
  const s = env.en.fresh4(ME, T0);
  env.lv.gainResident(s, env.lv.levelFloor(lv));
  env.lv.syncUnlocks(s, W1, T0);
  return s;
}
const opened = (s) => Object.keys(s.hobbies).sort().join(",");

add("UN-1 開く順は 旅歩き→クッキング→選ぶ→残り→ペット（K-03）。選ぶまで残りは開かない", (env) => {
  const u = env.K["K-03"];
  const s = env.en.fresh4(ME, T0);
  env.lv.syncUnlocks(s, W1, T0);
  need(opened(s) === "travel", `はじめ: ${opened(s)}`);
  const up = (lv) => {
    env.lv.gainResident(s, env.lv.levelFloor(lv) - s.residentXp);
    env.lv.syncUnlocks(s, W1, T0);
  };
  up(u.cook);
  need(opened(s) === "cook,travel", `クッキングの段: ${opened(s)}`);
  up(u.choice);
  need(opened(s) === "cook,travel" && same(env.lv.choosable(s, W1), ["gourmet", "photo"]),
    `選ぶ段: ${opened(s)}`);
  up(u.remaining);
  need(opened(s) === "cook,travel", `選ぶ前に残りが開いた: ${opened(s)}`);
  need(env.lv.choose(s, "photo", W1, T0) === null, "選べない");
  env.lv.syncUnlocks(s, W1, T0);
  need(opened(s) === "cook,gourmet,photo,travel" && s.hobbies.photo.by === "choice" &&
    s.hobbies.gourmet.by === "level", `残りの段: ${opened(s)}`);
  const t = atLevel(env, u.choice);
  env.lv.choose(t, "gourmet", W1, T0);
  env.lv.syncUnlocks(t, W1, T0);
  need(opened(t) === "cook,gourmet,travel", `選んだ段で残りが開いた: ${opened(t)}`);
  up(u.pet);
  need(opened(s) === "cook,gourmet,pet,photo,travel", `ペットの段: ${opened(s)}`);
  return true;
});

add("UN-2 選ぶ段はその場で1度だけ。段の前は選べない。名所0の島では名所写真家を選べず、建つまで開かない（U-11 B）", (env) => {
  const u = env.K["K-03"];
  const pre = atLevel(env, u.choice - 1);
  need(env.lv.choose(pre, "gourmet", W1, T0) === "not-now", "段の前に選べた");
  const s = atLevel(env, u.choice);
  need(env.lv.choose(s, "pet", W1, T0) === "bad-request", "選ぶ段の外の趣味を選べた");
  need(same(env.lv.choosable(s, W0), ["gourmet"]), "名所0の島で名所写真家を選べる");
  need(env.lv.choose(s, "photo", W0, T0) === "not-now", "名所0の島で名所写真家を選べた");
  need(env.lv.choose(s, "gourmet", W0, T0) === null, "美食家を選べない");
  need(env.lv.choose(s, "photo", W1, T0) === "not-now", "2度選べた");
  env.lv.gainResident(s, env.lv.levelFloor(u.remaining) - s.residentXp);
  env.lv.syncUnlocks(s, W0, T0);
  need(!s.hobbies.photo, "名所0の島で名所写真家が開いた");
  env.lv.syncUnlocks(s, W1, T0);
  need(s.hobbies.photo?.by === "level", "名所が建っても開かない");
  return true;
});

add("UN-3 切り替えで開いていた趣味と、一度開いた趣味は閉じない（理由も書き換えない）", (env) => {
  const s = env.en.fresh4(ME, T0);
  s.hobbies = {travel: {at: 1, by: "switch"}, cook: {at: 1, by: "switch"},
    pet: {at: 1, by: "switch"}};
  const t = drive(env, s, [ev("pick")]);
  need(t.hobbies.travel.by === "switch" && t.hobbies.cook.by === "switch" &&
    t.hobbies.pet.by === "switch" && t.hobbies.travel.at === 1, "切り替えの趣味が書き換わった");
  need(env.lv.residentLevel(t.residentXp) < env.K["K-03"].cook, "見本の前提が崩れた");
  return true;
});

add("UN-4 個人のロードマップは次に開く1つと、そこまでの島民経験値（全部開けば次のレベルのコインだけ）", (env) => {
  const u = env.K["K-03"];
  const s = env.en.fresh4(ME, T0);
  env.lv.syncUnlocks(s, W1, T0);
  const n1 = env.lv.nextUnlock(s);
  need(n1?.what === "cook" && n1.level === u.cook && n1.xpLeft === env.lv.levelFloor(u.cook),
    `はじめ: ${JSON.stringify(n1)}`);
  const c = atLevel(env, u.choice);
  need(env.lv.nextUnlock(c)?.what === "choice", "選ぶ段で選ぶを出さない");
  env.lv.choose(c, "gourmet", W1, T0);
  const n3 = env.lv.nextUnlock(c);
  need(n3?.what === "photo" && n3.level === u.remaining, `選んだあと: ${JSON.stringify(n3)}`);
  const all = atLevel(env, u.pet);
  env.lv.choose(all, "gourmet", W1, T0);
  env.lv.syncUnlocks(all, W1, T0);
  need(env.lv.nextUnlock(all) === null, "全部開いたのに次の趣味を出した");
  const v = env.en.view4(all, ctx(), env.reg);
  const k2 = env.K["K-02"];
  need(v.next === null && v.resident.nextCoins === k2.base + k2.perLevel * (v.resident.level + 1),
    "全部開いたあとに次のレベルのコインを出さない");
  return true;
});

/* ---------------- 導入クエスト（V-G01-2・K-04・V-A05-3） ---------------- */

add("IQ-1 手順は並びの順に1つずつ、段に届くまで出さず、終えたら K-04 の島民経験値が入る", (env) => {
  const {s, log} = walkIntro(env, quiet(env));
  const steps = env.K["K-04"];
  need(log.every((x, i) => x.done && x.xp === steps[i].xp),
    `手順の経験値が K-04 と違う: ${JSON.stringify(log.find((x, i) => !x.done || x.xp !== steps[i].xp))}`);
  need(s.residentXp === steps.reduce((a, x) => a + x.xp, 0), "合計が K-04 の合計と違う");
  /* 段に届くまで出さない: はじめの段で、2段目の「売店で売る」をしても終えない */
  const t = drive(env, quiet(env), [ev("sellShop")]);
  need(t.intro.done.sellShop === undefined && env.lv.introNext(t).ev === steps[0].ev,
    "段に届く前の手順を終えた");
  const v = env.en.view4(t, ctx(), env.reg).intro.step;
  need(v.ev === steps[0].ev && v.reachable && v.n === 0 && v.need === 1, "出す手順が並びの頭でない");
  /* 並びの頭が上の段にあり、島民レベルが届いていない（切り替えで終えた扱いの手順が多い人）: 済みにしない */
  const g = quiet(env);
  const head = steps.find((x) => x.stage === 3);
  g.intro = {done: Object.fromEntries(steps.filter((x) => x.stage < 3).map((x) => [x.ev, T0])),
    seen: {[head.ev]: 1}};
  need(env.lv.introNext(g).ev === head.ev && env.lv.advanceIntro(g, T0).steps.length === 0,
    "島民レベルが段に届く前に手順を終えた");
  need(env.en.view4(g, ctx(), env.reg).intro.step.reachable === false, "届かない段の手順を届くと出した");
  return true;
});

add("IQ-2 先にやってあった手順は、出たときにすぐ済みにする（同じことを2回させない）", (env) => {
  let s = drive(env, quiet(env), [ev("sellShop"), ev("pick"), ev("shake")]);
  need(s.intro.done.sellShop === undefined, "段の前に終えた");
  s = drive(env, s, [ev("dispatch"), ev("cook"), ev("eat")]);
  need(s.intro.done.sellShop !== undefined, "先にした「売店で売る」が、出たときに済みにならない");
  need(env.lv.introNext(s).ev === "buyRecipe", `次の手順: ${env.lv.introNext(s).ev}`);
  return true;
});

add("IQ-3 段の終わりの条件は K-04 の書き方で読む（n: は回数・lv: はレベル）。値を差し替えるだけで替わる", (env) => {
  /* いまの K-04（U-13 の推奨 C の形）: 「料理を N 回作る」は回数で終わり、レベルでは終わらない */
  const st = env.K["K-04"].find((x) => x.ev.startsWith("n:cook:"));
  need(!!st, "K-04 に n:cook が無い（U-13 の推奨 C の形でない）");
  const N = Number(st.ev.split(":")[2]);
  need(N >= 2, `段の終わりの回数 ${N}（見本の前提: 先に作った1回のあとに、まだ届かない回が要る）`);
  /* その段の、条件つきの手順の前までを本人の操作で終える */
  const toLv = (e, s0) => {
    let s = s0;
    for (const x of e.K["K-04"]) {
      if (x.stage > st.stage || (x.stage === st.stage && x.ev.includes(":"))) break;
      if (x.ev.includes(":")) continue;
      s = drive(e, s, [ev(x.ev)]);
    }
    return s;
  };
  let s = toLv(env, quiet(env));
  s = drive(env, s, [xpTo(env, "cook", 6)]);
  need(s.intro.done[st.ev] === undefined, "C の形なのにレベルで終えた");
  /* 回数ははじめから数える: 手順「初めて料理を作る」の1回も入る */
  const have = s.intro.seen?.cook ?? 0;
  need(have >= 1 && have < N, `先に作った回数 ${have}（見本の前提）`);
  const before = s.residentXp;
  s = drive(env, s, Array.from({length: N - 1 - have}, () => ev("cook")));
  need(s.intro.done[st.ev] === undefined, "C の形で回数に届く前に終えた");
  s = drive(env, s, [ev("cook")]);
  need(s.intro.done[st.ev] !== undefined && s.residentXp - before === st.xp,
    "C の形で回数に届いて終えない");
  /* B の形（U-13 の答えが B）に値だけ差し替える: 「クッキングを Lv3」は経験値で終わり、回数では終わらない */
  const b = env.with({"game/v4/k.gen": [[`"ev": "${st.ev}"`, "\"ev\": \"lv:cook:3\""]]});
  let u = toLv(b, quiet(b));
  u = drive(b, u, Array.from({length: N}, () => ev("cook")));
  need(u.intro.done["lv:cook:3"] === undefined, "B の形なのに回数で終えた");
  u = drive(b, u, [xpTo(b, "cook", 3)]);
  need(u.intro.done["lv:cook:3"] !== undefined, "B の形でレベルに届いて終えない");
  /* A の形（U-13 の答えが A）は回数を1にするだけ: 開いた趣味を一度遊べば、待たずに次の段の頭を出す */
  const a = env.with({"game/v4/k.gen": [[`"ev": "${st.ev}"`, "\"ev\": \"n:cook:1\""]]});
  const w = toLv(a, quiet(a));
  need(w.intro.done["n:cook:1"] !== undefined && a.lv.introNext(w)?.stage === st.stage + 1,
    `A の形で次の段の頭を出さない: ${JSON.stringify(a.lv.introNext(w))}`);
  return true;
});

add("IQ-4 導入クエストだけで最後の段（ペット）まで届く。デイリーをしない人も届く（V-A05-3）", (env) => {
  const {s} = walkIntro(env, quiet(env));
  const u = env.K["K-03"];
  need(env.lv.residentLevel(s.residentXp) >= u.pet && s.hobbies.pet,
    `導入クエストだけで Lv${env.lv.residentLevel(s.residentXp)}`);
  need(Object.values(s.daily.tasks).length === 0, "デイリーを使った（見本の前提）");
  const upto = env.K["K-04"].filter((x) => x.stage < 5).reduce((a, x) => a + x.xp, 0);
  need(upto >= env.lv.levelFloor(u.pet), "ペットの段の前までの合計が足りない");
  return true;
});

add("IQ-5 切り替えで終えた扱いの手順（M-2 B）は飛ばし、残りを並びの順に出す", (env) => {
  const s = quiet(env);
  s.intro = {done: {dispatch: T0 - H, cook: T0 - H}};
  s.residentXp = 50 + 80;
  const n = env.lv.introNext(s);
  need(n.ev === "pick", `次: ${n.ev}`);
  const t = drive(env, s, [ev("pick"), ev("shake")]);
  need(env.lv.introNext(t).ev === "eat", `終えた扱いの手順を出した: ${env.lv.introNext(t).ev}`);
  need(t.intro.done.cook === T0 - H, "終えた扱いの時刻を書き換えた");
  return true;
});

/* ---------------- デイリー（V-G02） ---------------- */

add("DL-1 当日の初回アクセスで作って書き、同じ日の2度目は作らない・書かない（VM-11）", async (env) => {
  const f = seedDb();
  const {call, clock} = v4Caller(env, f);
  const r1 = await call("GET", "/game/v4/me", "Bearer owner");
  const d1 = dump(f)[TR(UID.owner)].daily;
  need(r1.body.me.daily.tasks.length === env.K["K-05"] && d1?.at === T0, "初回に作らない");
  const w1 = f.stats.writes.length;
  clock.t += 5 * H;
  const r2 = await call("GET", "/game/v4/me", "Bearer owner");
  need(f.stats.writes.length === w1, "同じ日の2度目の読み出しで書いた");
  need(same(r2.body.me.daily, r1.body.me.daily), "同じ日の2度目に違う中身を返した");
  clock.t += 2 * H;
  await call("POST", "/game/v4/act", "Bearer owner", {...ev("shake"), op: newOp()});
  const d2 = dump(f)[TR(UID.owner)].daily;
  need(d2.at === T0 && same(d2.tasks.map((x) => x.id), d1.tasks.map((x) => x.id)),
    "同じ日の操作で作り直した");
  clock.t = T0 + DAY;
  await call("GET", "/game/v4/me", "Bearer owner");
  const d3 = dump(f)[TR(UID.owner)].daily;
  need(d3.day === env.day.day4(T0 + DAY) && d3.at === T0 + DAY, "次の日に作らない");
  return true;
});

add("DL-2 日の区切りは、いまのゲームの adDay（日本時間の朝4時）にそろえる", (env) => {
  const before = Date.UTC(2026, 11, 20, 18, 59, 59);
  const after = Date.UTC(2026, 11, 20, 19, 0, 0);
  need(env.day.day4(before) === "2026-12-20" && env.day.day4(after) === "2026-12-21",
    `4時で切らない: ${env.day.day4(before)} / ${env.day.day4(after)}`);
  for (let t = T0; t < T0 + 3 * DAY; t += 37 * MIN) {
    need(env.day.day4(t) === env.rules.adDay(t), "adDay と違う日");
  }
  const s = env.en.fresh4(ME, before - H);
  env.dl.ensureDaily(s, W1, ME, before - H);
  need(env.dl.ensureDaily(s, W1, ME, before) === false &&
    env.dl.ensureDaily(s, W1, ME, after) === true, "区切りの前後で作り直しが合わない");
  return true;
});

/** デイリーを確かめる状態（V-G02-7 の6つ） */
function states(env) {
  const u = env.K["K-03"];
  const mk = (lv, over = {}) => {
    const s = atLevel(env, lv);
    if (lv >= u.choice) env.lv.choose(s, "photo", W1, T0);
    env.lv.syncUnlocks(s, W1, T0);
    return Object.assign(s, over);
  };
  return [
    {name: "始めたばかり", s: mk(1), world: W1},
    {name: "解放の途中（クッキングまで）", s: mk(u.cook, {recipes: ["x"]}), world: W1},
    {name: "全部開いた", s: mk(u.pet, {recipes: ["x"], pets: ["p"]}), world: W1},
    {name: "ペットを迎えていない", s: mk(u.pet, {recipes: ["x"], pets: []}), world: W1},
    {name: "名所が1つも建っていない", s: mk(u.pet, {recipes: ["x"], pets: ["p"]}), world: W0},
    {name: "コインが少ない", s: mk(u.pet, {recipes: ["x"], pets: ["p"], coins: 0}), world: W1},
  ];
}

/**
 * 見張りが別に組む「出してよい」（V-G02-5）。
 * @param {object} t 依頼
 * @param {object} s 書類
 * @param {object} w 島の様子
 * @return {boolean} 出してよいか
 */
function okFor(t, s, w) {
  const h = s.hobbies;
  if (t.type === "gather") return t.target === "pick" || t.target === "shake";
  if (t.type === "trip") return !!h.travel;
  if (t.type === "cook") return !!h.cook && s.recipes.length > 0;
  if (t.type === "dine") return !!h.gourmet;
  if (t.type === "photo") return !!h.photo && w.landmarks > 0;
  if (t.type === "edit") return !!h.gourmet || (!!h.photo && w.landmarks > 0);
  if (t.type === "pet") return !!h.pet && s.pets.length > 0;
  return false;
}

/**
 * 件数・量の幅・時間の上限を見る。
 * @param {object} env 一式
 * @param {object} d デイリー
 * @return {string | null} 落ちた理由
 */
function bounds(env, d) {
  const D = env.K["K-07"];
  if (d.tasks.length !== env.K["K-05"]) return `件数 ${d.tasks.length}`;
  let total = 0;
  for (const t of d.tasks) {
    const [lo, hi] = D.types[t.type];
    if (t.need < lo || t.need > hi) return `${t.type} の量 ${t.need} が幅の外`;
    const min = env.dl.taskMin({type: t.type, target: t.target}, t.need);
    if (min > D.maxMin + 1e-9) return `${t.type} が ${min.toFixed(1)} 分`;
    total += min;
  }
  if (total > D.totalMaxMin + 1e-9) return `合計 ${total.toFixed(1)} 分`;
  return null;
}

add("DL-3 作り方は決定的（日付と uid と状態だけ）で、件数 K-05・量は K-07 の幅・1件10分以内・合計15分以内", (env) => {
  const run = (e) => {
    for (const st of states(e)) {
      for (let d = 0; d < 40; d++) {
        const now = T0 + d * DAY;
        for (const uid of [ME, UID.a, UID.b]) {
          const a = e.dl.makeDaily(st.s, st.world, uid, now);
          const b = e.dl.makeDaily(structuredClone(st.s), st.world, uid, now + 3 * H);
          if (!same(a.tasks, b.tasks)) return `${st.name} で同じ日に違う中身`;
          const why = bounds(e, a);
          if (why) return `${st.name}: ${why}`;
        }
      }
    }
    return null;
  };
  const why = run(env);
  need(!why, why);
  /* 量の幅を広げた K（値の差し替え）でも、時間の上限を守る */
  const wide = env.with({"game/v4/k.gen": [[
    "\"cook\": [1, 2], \"dine\": [1, 2], \"photo\": [1, 2], \"edit\": [1, 2]",
    "\"cook\": [1, 8], \"dine\": [1, 8], \"photo\": [1, 8], \"edit\": [1, 8]"]]});
  const why2 = run(wide);
  need(!why2, `量を広げた K で: ${why2}`);
  return true;
});

add("DL-4 作った依頼は、どの状態でも達成できる型だけ（V-G02-5・V-G02-7 の6つの状態）", (env) => {
  for (const st of states(env)) {
    for (let d = 0; d < 60; d++) {
      const dd = env.dl.makeDaily(st.s, st.world, ME, T0 + d * DAY);
      const bad = dd.tasks.find((t) => !okFor(t, st.s, st.world));
      need(!bad, `${st.name} で ${bad?.type} を出した`);
    }
  }
  return true;
});

/**
 * 決めた依頼を持つ書類（今日のデイリーを差し替える）。
 * @param {object} env 一式
 * @param {object[]} tasks 依頼
 * @return {object} 書類
 */
function withTasks(env, tasks) {
  const s = env.en.fresh4(ME, T0);
  s.intro = {done: Object.fromEntries(env.K["K-04"].map((x) => [x.ev, T0])), seen: {}};
  s.daily = {day: env.day.day4(T0), at: T0, tasks: tasks.map((t, i) => ({
    id: `d${i}`, target: null, n: 0, done: null, op: null, ...t}))};
  return s;
}

add("DL-5 1つの行動は並びの上の1件だけに数え、達成した取引の中で K-06 を1回だけ付ける", (env) => {
  const r6 = env.K["K-06"];
  let s = withTasks(env, [{type: "gather", target: "pick", need: 2},
    {type: "gather", target: "pick", need: 3}, {type: "trip", need: 1}]);
  const c0 = s.coins;
  const x0 = s.residentXp;
  s = drive(env, s, [ev("pick")]);
  need(s.daily.tasks[0].n === 1 && s.daily.tasks[1].n === 0, "上の1件だけに数えない");
  const r = act(env, s, ev("pick"));
  s = r.s;
  need(s.daily.tasks[0].done === T0 && s.daily.tasks[1].n === 0, "達成した行動が下の依頼にも数えた");
  need(s.residentXp === x0 + r6.xp && s.coins - c0 === r.got.progress.coins &&
    s.coins - c0 >= r6.coins, `報酬が K-06 でない（経験値 ${s.residentXp - x0}）`);
  need(r.got.progress.daily.includes("d0") && r.got.progress.xp === r6.xp, "達成した取引で知らせない");
  need(s.daily.tasks[0].op === r.s.ops[r.s.ops.length - 1].op, "報酬を付けた操作の番号を控えない");
  const c1 = s.coins;
  s = drive(env, s, [ev("pick"), ev("pick"), ev("dispatch")]);
  need(s.daily.tasks[1].n === 2 && s.coins === c1, "終えた依頼にもう一度報酬を付けた");
  need(s.daily.tasks[2].n === 0, "旅を出しただけで数えた（受け取ったときに数える）");
  return true;
});

add("DL-6 持ち越さない・罰が無い（終えなかった依頼は次の日に消え、コインも経験値も減らない）", (env) => {
  let s = withTasks(env, [{type: "gather", target: "pick", need: 3}]);
  s = drive(env, s, [ev("pick")]);
  const c0 = s.coins;
  const x0 = s.residentXp;
  const r = env.en.me4(s, ctx({now: T0 + DAY}), env.reg);
  need(r.s.daily.day === env.day.day4(T0 + DAY) && r.s.daily.tasks.every((t) => t.n === 0),
    "前の日の依頼を持ち越した");
  need(r.s.coins === c0 && r.s.residentXp === x0, "やらなかった日に減った");
  return true;
});

/* ---------------- クールダウン（V-D06） ---------------- */

add("CD-1 4系統は使った1つが、それぞれの時間のあとに1つずつ戻る（一斉に戻らない）", (env) => {
  const {cd} = env;
  const shot = cd.recoverMs("shot");
  const n = cd.sizeOf("shot");
  const map = {};
  for (let i = 0; i < 3; i++) need(cd.takeFromMap(map, n, shot, T0 + i * MIN) !== null, "使えない");
  need(cd.mapState(map, n, shot, T0 + 2 * MIN).free === n - 3, "使った数が合わない");
  need(cd.mapState(map, n, shot, T0 + shot).free === n - 2, "1つ目が戻らない・一斉に戻った");
  need(cd.mapState(map, n, shot, T0 + MIN + shot).free === n - 1, "2つ目が戻らない");
  const seat = cd.recoverMs("seat");
  const m = cd.sizeOf("seat");
  let seats = [];
  for (let i = 0; i < m; i++) seats = cd.takeFromList(seats, m, seat, T0 + i * MIN);
  need(cd.takeFromList(seats, m, seat, T0 + m * MIN) === null, "空席が無いのに入れた");
  const st = cd.listState(seats, m, seat, T0 + seat);
  need(st.free === 1 && st.nextAt === T0 + MIN + seat, `空席の戻り: ${JSON.stringify(st)}`);
  const care = {};
  need(cd.takeSlot(care, "bath", cd.recoverMs("care", "bath"), T0) &&
    !cd.takeSlot(care, "bath", cd.recoverMs("care", "bath"), T0 + MIN) &&
    cd.takeSlot(care, "pet", cd.recoverMs("care", "pet"), T0 + MIN), "世話の種類ごとに戻らない");
  return true;
});

add("CD-2 戻る時間は系統と種類だけで決まり、K から読む（希少な対象でも同じ・時間短縮を受けない）", (env) => {
  const {cd, K} = env;
  need(cd.recoverMs("point", "pick") === K["K-09"].pickMin * MIN &&
    cd.recoverMs("point", "shake") === K["K-09"].shakeMin * MIN, "採集ポイント");
  need(cd.recoverMs("seat") === K["K-15"].recoverMin * MIN && cd.sizeOf("seat") === K["K-15"].seatsPerStreet,
    "空席");
  need(cd.recoverMs("shot") === K["K-16"].recoverMin * MIN && cd.sizeOf("shot") === K["K-16"].count,
    "撮影の機会");
  for (const [c, m] of Object.entries(K["K-18"])) need(cd.recoverMs("care", c) === m * MIN, `世話 ${c}`);
  need(cd.energyRule().max === K["K-17"].max && cd.energyRule().stepMs === K["K-17"].secPerPoint * 1000,
    "ペットの元気");
  need(cd.recoverMs.length === 2 && cd.takeSlot.length === 4 && cd.meterRead.length === 3,
    "時間を進める引数がある");
  return true;
});

add("CD-3 量はログアウト中も戻り、上限で止まって減らない。端数の時間は失わない（V-D06-3）", (env) => {
  const {cd} = env;
  const rule = cd.staminaRule();
  const st = rule.stepMs;
  const m0 = {v: 0, at: T0};
  need(cd.meterRead(m0, rule, T0 + 10 * st).v === 10, "時間で戻らない");
  const used = cd.meterUse(cd.meterRead(m0, rule, T0 + 1.5 * st), 1, rule, T0 + 1.5 * st);
  need(used && used.v === 0 && cd.meterRead(used, rule, T0 + 2 * st).v === 1,
    "使ったときに端数の時間を捨てた");
  const full = cd.meterRead(m0, rule, T0 + 1000 * st);
  need(full.v === rule.max && cd.meterRead(full, rule, T0 + 5000 * st).v === rule.max,
    "上限で止まらない・上限のあとに減った");
  need(cd.meterUse({v: 3, at: T0}, 4, rule, T0) === null, "足りないのに使えた");
  need(cd.meterAdd({v: rule.max - 1, at: T0}, 50, rule, T0).v === rule.max, "上限を超えた");
  return true;
});

/* ---------------- ミニゲームの途中（V-X08・VM-9・VM-10） ---------------- */

/**
 * 見本の遊びを始められる書類（クッキングが開いている）。
 * @param {object} env 一式
 * @return {object} 書類
 */
function cookReady(env) {
  const s = atLevel(env, env.K["K-03"].cook);
  s.daily = {day: env.day.day4(T0), at: T0, tasks: []};
  return s;
}

/**
 * 偽の置き場で、見本の遊びを本物の取引（`serve4`）に通す。
 * @param {object} env 一式
 * @param {object} f 偽の置き場
 * @param {object} body 本文
 * @param {number} now いま
 * @param {number} seed 種
 * @return {Promise<object>} 結果
 */
async function serveIt(env, f, body, now, seed) {
  const p = env.en.parseAct4({op: newOp(), ...body}, env.reg);
  return env.sv.serve4(f.db, {uid: ME, who: {operator: true, tester: false, open: false},
    now, seed, world: W1, route: "trial", act: p}, env.reg);
}

add("PL-1 途中から戻っても引き直さない（同じ1回・同じ中身・済んだ段を保ち、材料を重ねて使わず、回数に数えない）", async (env) => {
  const f = seedDb({[TR(ME)]: cookReady(env)});
  const coins0 = dump(f)[TR(ME)].coins;
  const a = await serveIt(env, f, {type: "sample.start"}, T0, 101);
  need(a.ok && a.got.resumed === false, "始められない");
  const ans = dump(f)[TR(ME)].play.cook.plan.answers;
  const s1 = await serveIt(env, f, {type: "sample.step", i: 0, pick: ans[0]}, T0 + 1000, 5);
  need(s1.ok && s1.got.judge === "hit", "1段目");
  /* 離れて、開き直す（別の種で始め直す） */
  const b = await serveIt(env, f, {type: "sample.start"}, T0 + H, 999);
  const doc = dump(f)[TR(ME)];
  need(b.ok && b.got.resumed === true && b.got.play.id === a.got.play.id, "続きにならない");
  need(same(doc.play.cook.plan.answers, ans) && doc.play.cook.seed === 101, "中身を引き直した");
  /* 済んだ段は保つ（出ていた段は、締め切りを過ぎたので「逃した」で続く。VM-10） */
  need(doc.play.cook.steps[0].judge === "hit" && b.got.play.steps[0].judge === "hit" &&
    doc.play.cook.steps.length === 2 && doc.play.cook.steps[1].judge === "miss", "済んだ段を失った");
  need(doc.coins === coins0 - 1 && doc.playDay.n === 1, "材料を重ねて使った・回数に数えた");
  return true;
});

add("PL-2 判定の済んだ段は保ち、段は順に1つずつ。種・控え・正しい項目を画面に返さない", async (env) => {
  const f = seedDb({[TR(ME)]: cookReady(env)});
  const a = await serveIt(env, f, {type: "sample.start"}, T0, 202);
  const ans = dump(f)[TR(ME)].play.cook.plan.answers;
  const wrong = (ans[0] + 1) % 3;
  const s1 = await serveIt(env, f, {type: "sample.step", i: 0, pick: wrong}, T0 + 500, 1);
  const s2 = await serveIt(env, f, {type: "sample.step", i: 0, pick: ans[0]}, T0 + 900, 1);
  need(s1.got.judge === "miss" && s2.ok && s2.got.judge === "miss" && s2.got.already === true,
    "判定の済んだ段を引き直した");
  const skip = await serveIt(env, f, {type: "sample.step", i: 2, pick: 0}, T0 + 950, 1);
  need(!skip.ok && skip.why === "bad-request", "段を飛ばせた");
  const txt = JSON.stringify([a.got, s1, s2]);
  need(!/"seed"|"paid"|"answers"|"plan"/.test(txt), "種・控え・正しい項目を返した");
  return true;
});

add("PL-3 時間の限りのある段は、離れていたら次の取引の頭で「逃した」にする（VM-10）", async (env) => {
  const f = seedDb({[TR(ME)]: cookReady(env)});
  await serveIt(env, f, {type: "sample.start"}, T0, 303);
  /* 出してから10秒の締め切りを過ぎて戻る（読み出しの取引の頭で片づく） */
  const r = await env.sv.serve4(f.db, {uid: ME, who: {operator: true, tester: false, open: false},
    now: T0 + 60_000, seed: 1, world: W1, route: "trial", act: null}, env.reg);
  const p = dump(f)[TR(ME)].play.cook;
  need(r.wrote && p.steps.length === 1 && p.steps[0].judge === "miss" && p.steps[0].at === T0 + 10_000,
    `逃した段にならない: ${JSON.stringify(p.steps)}`);
  need(p.shownAt === null, "まだ出ていない段の時間を進めた");
  await env.sv.serve4(f.db, {uid: ME, who: {operator: true, tester: false, open: false},
    now: T0 + 10 * H, seed: 1, world: W1, route: "trial", act: null}, env.reg);
  need(dump(f)[TR(ME)].play.cook.steps.length === 1, "出ていない段を逃した扱いにした");
  return true;
});

add("PL-4 ミニゲームを始めた回数は1日 K-63 まで（日が替われば戻る）", (env) => {
  const s = cookReady(env);
  s.playDay = {day: env.day.day4(T0), n: env.K["K-63"]};
  const r = act(env, s, {type: "sample.start"});
  need(r.kind === "done" && !r.ok && r.why === "limit", `上限で断らない（${r.why}）`);
  const t = act(env, s, {type: "sample.start"}, ctx({now: T0 + DAY}));
  need(t.ok && t.s.playDay.n === 1, "次の日に始められない");
  return true;
});

/* ---------------- 受け口（G-92・G-95） ---------------- */

add("OP-1 形の違う要求は 400 で、1日の枠を使わず何も書かない（G-95）", async (env) => {
  const f = seedDb();
  const {call, quota} = v4Caller(env, f);
  for (const body of [{type: "trial.event", ev: "pick", op: "x"}, {type: "nope", op: newOp()},
    {type: "trial.event", ev: "fly", op: newOp()}, {type: "choose", op: newOp()},
    {type: "trial.xp", hobby: "cook", n: 1.5, op: newOp()}]) {
    const r = await call("POST", "/game/v4/act", "Bearer owner", body);
    need(r.status === 400 && r.body.why === "bad-request", `${JSON.stringify(body)} を通した（${r.status}）`);
  }
  need(!f.stats.writes.length && quota.size === 0, "形の違う要求で書いた・枠を使った");
  return true;
});

add("OP-2 同じ操作の番号の2度目は、前の結果を返して何も足さない（G-92）", async (env) => {
  const f = seedDb();
  const {call} = v4Caller(env, f);
  await call("GET", "/game/v4/me", "Bearer owner");
  const body = {...ev("pick"), op: newOp()};
  const a = await call("POST", "/game/v4/act", "Bearer owner", body);
  const d1 = dump(f)[TR(UID.owner)];
  const b = await call("POST", "/game/v4/act", "Bearer owner", body);
  const d2 = dump(f)[TR(UID.owner)];
  need(a.body.ok && b.body.ok && same(a.body.got, b.body.got), "2度目に前の結果を返さない");
  need(d2.residentXp === d1.residentXp && d2.rev === d1.rev &&
    same(d2.daily, d1.daily), "2度目に足した");
  return true;
});

add("OP-3 開いていない趣味の操作は locked で断り、写しを捨てる（頭で変わった分だけ書く）", (env) => {
  const s = env.en.fresh4(ME, T0);
  const r = act(env, s, {type: "sample.start"}, ctx({now: T0 + DAY}));
  need(r.kind === "done" && !r.ok && r.why === "locked", `開いていない趣味を通した（${r.why}）`);
  need(r.s.coins === s.coins && !r.s.play.cook && r.s.daily.day === env.day.day4(T0 + DAY),
    "断ったのに書類が進んだ・頭の分を書かない");
  return true;
});

add("OP-4 部品と操作の名前が重なったら読み込みで落ちる（あとの段が黙って上書きしない）", (env) => {
  const one = env.parts.PARTS[0];
  let threw = false;
  try {
    env.en.registry([one, {name: "other", ops: [one.ops[0]]}]);
  } catch {
    threw = true;
  }
  need(threw, "操作の名前が重なっても通した");
  return true;
});

add("OP-5 画面に返す形に、種・操作の控え・デイリーの操作の番号を出さない", (env) => {
  const s = drive(env, withTasks(env, [{type: "gather", target: "pick", need: 1}]), [ev("pick")]);
  const v = JSON.stringify(env.en.view4(s, ctx(), env.reg));
  need(s.daily.tasks[0].op && !v.includes(s.daily.tasks[0].op), "デイリーの操作の番号を返した");
  need(!/"ops"|"seed"|"op"/.test(v), "操作の控え・種を返した");
  return true;
});

add("OP-6 見積もりの秒は、数値の試算の前提と同じ（BAL-30 と同じ式）", (env) => {
  const k = KSRC.cloneK();
  for (const [id, val] of Object.entries(env.K)) k[id].value = structuredClone(val);
  const A = SIM.ASSUME;
  for (const key of Object.keys(env.dl.OP_SEC)) {
    need(env.dl.OP_SEC[key] === A[key], `${key} が試算と違う（${env.dl.OP_SEC[key]} / ${A[key]}）`);
  }
  const pick = A.walkPick + A.actPick;
  const want = {gather: pick, trip: A.dispatch,
    cook: A.walkStove + SIM.cookSec(k, 1) + 3 * pick, dine: SIM.dineSec(k),
    photo: SIM.photoSec() / k["K-40"].value.hitBase, edit: A.admin + SIM.photoSec(), pet: A.petCare};
  for (const [type, sec] of Object.entries(want)) {
    const got = env.dl.unitSec({type, target: "pick"});
    need(Math.abs(got - sec) < 1e-9, `${type} ${got} 秒（試算 ${sec}）`);
  }
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "sw-place": {why: "試しの書類でなく、いまの書類に書く",
    patches: B("game/v4/serve", "route === \"trial\" ? shape_1.NAMES.trial : shape_1.NAMES.players",
      "shape_1.NAMES.players"),
    /* 試しの書類を読む確かめは、書く先が変わるので一緒に赤くなる */
    red: ["SW-1", "DL-1", "OP-2", "PL-1", "PL-2", "PL-3"]},
  "sw-gate": {why: "切り替え前に、誰でも試しの書類で通す",
    patches: B("game/v4/serve", "who.operator || who.tester ? \"trial\" : \"closed\"", "\"trial\""),
    red: ["SW-2"]},
  "sw-v": {why: "v が 4 でない書類を保守中にしない",
    patches: B("game/v4/engine", "raw.v !== shape_1.DATA_VERSION", "false"), red: ["SW-3"]},
  "sw-route": {why: "いまの口の道を全部 Ver.4 の口へ渡す",
    patches: B("game/http", "q.path.startsWith(\"/game/v4/\")", "q.path.startsWith(\"/game/\")"),
    red: ["SW-4"]},
  "lv-grow": {why: "表の先を伸ばさない",
    patches: B("game/v4/level", "need[need.length - 1] + growAfter * (i - need.length + 1)",
      "need[need.length - 1]"), red: ["LV-1"]},
  "lv-coin": {why: "上がったレベルでなく前のレベルでコインを決める",
    patches: B("game/v4/level", "k_gen_1.K[\"K-02\"].perLevel * lv;", "k_gen_1.K[\"K-02\"].perLevel * (lv - 1);"),
    red: ["LV-2", "UN-4"]},
  "lv-entry": {why: "数える行動のたびに島民経験値を足す（入口を増やす）",
    patches: B("game/v4/engine", "(0, level_1.noteEvent)(s, ev);",
      "(0, level_1.noteEvent)(s, ev); (0, level_1.gainResident)(s, 1);"),
    red: ["LV-3", "IQ-1", "IQ-3", "DL-5"]},
  "un-order": {why: "選ぶ段で残りも開く",
    patches: B("game/v4/level", "if (c && lv >= u.remaining)", "if (c && lv >= u.choice)"),
    red: ["UN-1"]},
  "un-u11": {why: "名所0の島でも名所写真家を選べる（U-11 を見ない）",
    patches: B("game/v4/level", "answers_1.ANSWERS.U11 !== \"B\" || world.landmarks > 0", "true"),
    red: ["UN-2"]},
  "un-keep": {why: "開いている趣味を、島民レベルの理由で開き直す",
    patches: B("game/v4/level", "if ((_a = s.hobbies) === null || _a === void 0 ? void 0 : _a[h])\n            return;",
      "if (((_a = s.hobbies) === null || _a === void 0 ? void 0 : _a[h]) && s.hobbies[h].by === \"level\")\n            return;"),
    red: ["UN-3"]},
  "un-road": {why: "開いた趣味もロードマップに出す",
    patches: B("game/v4/level", "if (done)\n            continue;", ""), red: ["UN-4"]},
  "iq-stage": {why: "段に届く前の手順も終える",
    patches: B("game/v4/level", "if (st.stage > stageOf(residentLevel(s.residentXp)))", "if (false)"),
    red: ["IQ-1"]},
  "iq-seen": {why: "先にやってあった行動を数えない",
    patches: B("game/v4/level", "if (!cap)\n            continue;", "continue;"),
    red: ["IQ-1", "IQ-2", "IQ-3", "IQ-4", "IQ-5", "LV-3"]},
  "iq-cond": {why: "段の終わりの条件を読まない（全部1度の行動として読む）",
    patches: B("game/v4/level", "/^(lv|n):([a-z]+):(\\d+)$/", "/^$/"),
    red: ["IQ-1", "IQ-3", "IQ-4", "LV-3"]},
  "iq-count": {why: "回数の条件をレベルで読む（U-13 の C を B として読む）",
    patches: B("game/v4/level", "const got = c.kind === \"lv\" ?", "const got = c.kind !== \"once\" ?"),
    /* いまの K-04 が C の形なので、導入クエストを最後まで歩く確かめ（IQ-1・IQ-4・LV-3）も赤くなる */
    red: ["IQ-1", "IQ-3", "IQ-4", "LV-3"]},
  "iq-xp": {why: "手順を終えても島民経験値を付けない",
    patches: B("game/v4/level", "gainResident(s, st.xp)", "gainResident(s, 0)"),
    red: ["IQ-1", "IQ-2", "IQ-3", "IQ-4", "LV-3"]},
  "iq-skip": {why: "終えた扱いの手順を数で読み、並びの頭から出す",
    patches: B("game/v4/level", "introSteps().find((st) => done[st.ev] === undefined)",
      "introSteps().find((st, i) => i >= Object.keys(done).length)"),
    red: ["IQ-5"]},
  "dl-twice": {why: "同じ日でもデイリーを作り直す",
    patches: B("game/v4/daily", "if (s.daily && s.daily.day === (0, day_1.day4)(now))", "if (false)"),
    /* 作り直すと進みが消えるので、デイリーと導入の進みを読む確かめも赤くなる。デイリーが5件（K-05。2026-12-12）になってから、
       段の終わりの条件を歩く IQ-3 も赤くなる */
    red: ["DL-1", "DL-2", "DL-5", "IQ-1", "IQ-3", "IQ-4", "OP-2", "OP-5"]},
  "dl-day": {why: "日の区切りを世界時の0時にする",
    patches: B("game/v4/day", "(0, rules_gen_1.adDay)(now)", "new Date(now).toISOString().slice(0, 10)"),
    red: ["DL-2"]},
  "dl-time": {why: "1件と合計の時間の上限を見ない",
    patches: {"game/v4/daily": [["taskMin(kind, need) > D.maxMin", "false"],
      ["total() > D.totalMaxMin", "false"]]},
    red: ["DL-3"]},
  "dl-ok": {why: "名所0の島でも撮影の依頼を出す",
    patches: B("game/v4/daily", "return !!h.photo && world.landmarks > 0;", "return !!h.photo;"),
    red: ["DL-4"]},
  "dl-top": {why: "1つの行動を並びの下の依頼に数える",
    patches: B("game/v4/daily", "s.daily.tasks.find((x) =>", "[...s.daily.tasks].reverse().find((x) =>"),
    red: ["DL-5"]},
  "dl-carry": {why: "前の日の依頼を持ち越す",
    patches: B("game/v4/daily", "s.daily = makeDaily(s, world, uid, now);",
      "s.daily = s.daily ? {...s.daily, day: (0, day_1.day4)(now)} : makeDaily(s, world, uid, now);"),
    red: ["DL-1", "DL-6"]},
  "cd-each": {why: "使った分が一斉に戻る（いちばん新しい1つが戻るまで、全部戻らない）",
    patches: B("game/v4/cooldown", ".filter((t) => t + ms > now)",
      ".filter((t, _i, xs) => Math.max(...xs) + ms > now)"),
    red: ["CD-1"]},
  "cd-k": {why: "空席の戻りを撮影の機会の K で読む",
    patches: B("game/v4/cooldown", "return k_gen_1.K[\"K-15\"].recoverMin * MIN;",
      "return k_gen_1.K[\"K-16\"].recoverMin * MIN;"),
    red: ["CD-2"]},
  "cd-frac": {why: "読むたびに端数の時間を捨てる",
    patches: B("game/v4/cooldown", "{ v, at: at0 + got * rule.stepMs }", "{ v, at: now }"),
    red: ["CD-3"]},
  "pl-redraw": {why: "始め直すと新しい1回を作る（引き直す）",
    patches: B("game/v4/play", "if (cur)\n        return { play: cur, resumed: true };", ""),
    red: ["PL-1"]},
  "pl-keep": {why: "判定の済んだ段の2度目を受け付けない",
    patches: B("game/v4/play", "if (i < p.steps.length)\n        return { step: p.steps[i], already: true };", ""),
    red: ["PL-2"]},
  "pl-miss": {why: "締め切りを過ぎた段を逃した扱いにしない",
    patches: B("game/v4/play", "if (due === null || now <= due)", "if (true)"),
    red: ["PL-1", "PL-3"]},
  "pl-limit": {why: "1日に始める回数を数えない",
    patches: B("game/v4/play", "k_gen_1.K[\"K-63\"] - (0, day_1.todayCount)(s.playDay, now)",
      "k_gen_1.K[\"K-63\"]"), red: ["PL-4"]},
  "op-parse": {why: "操作の番号の形を見ない",
    patches: B("game/v4/engine", "if (!reducer_1.OP_ID.test(op))", "if (false)"), red: ["OP-1"]},
  "op-again": {why: "同じ操作の番号の2度目も通す",
    patches: B("game/v4/engine", "if (prev) {", "if (false) {"), red: ["OP-2"]},
  "op-locked": {why: "開いていない趣味の操作も通す",
    patches: B("game/v4/engine", "if (def.hobby && !((_b = s.hobbies) === null || _b === void 0 ? void 0 : _b[def.hobby]))",
      "if (false)"), red: ["OP-3"]},
  "op-dup": {why: "操作の名前が重なっても通す",
    patches: B("game/v4/engine", "if (ops[o.type])", "if (false)"), red: ["OP-4"]},
  "op-view": {why: "画面にデイリーの操作の番号を返す",
    patches: B("game/v4/engine", "done: t.done !== null,", "done: t.done !== null, op: t.op,"),
    red: ["OP-5"]},
  "op-est": {why: "見積もりの秒が試算からずれる",
    patches: B("game/v4/daily", "walkPick: 12,", "walkPick: 2,"), red: ["OP-6"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`SW-1` など）で書き、ここで確かめの名前に直す */
const legName = (leg) => {
  const c = checks.find((x) => x.name.startsWith(`${leg} `));
  if (!c) blind(`対照の狙いの足が無い: ${leg}`);
  return c.name;
};
for (const b of Object.values(breaks)) b.red = b.red.map(legName);

await runAll({
  title: "島のくらし Ver.4 の操作の受け口・島民レベル・デイリー（段2）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
