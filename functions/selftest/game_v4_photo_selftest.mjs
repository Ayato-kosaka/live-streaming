/**
 * **島のくらし Ver.4 の名所写真家（展望台の撮影・撮影の機会・写真素材）が、仕様（`docs/island-game-v4.md`
 * 13章 V-C06・V-C07、9章 V-D04-3、18章 V-E01-4、V-X08）どおりか。**（段7。#1768）
 *
 *     node functions/selftest/game_v4_photo_selftest.mjs
 *     BREAK=ph-leak node functions/selftest/game_v4_photo_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K と仕様の条から別に組む（受け口の関数の答えを写さない）。判定の幅は、K-40 と
 * 数値の仕様 表3-14 の「ふつうの腕前」のずれ（492ms）から、この見張りが自分の Φ（erf の近似）で組み直す。
 * **当たり・星の割合・出会いの重み・経験値・売値は、数値の試算（`tools/game/v4sim/`）と突き合わせる**（SIM-1〜SIM-3）。
 * **カメラの枠の通り道は、画面の側（`site/components/game/v4/photoCam.ts`）と突き合わせる**（CAM）。
 *
 * 足（確かめ）は条ごと。名前の頭は 撮影 PH・撮影の機会 CH・行動と口 EV / LK / TM / QT / ST / WD・
 * 試算との突き合わせ SIM・画面の通り道 CAM。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {existsSync, readFileSync} from "node:fs";
import {createRequire} from "node:module";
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
  ownAll,
  task4,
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
  const one = (name, stubs = {}) => load(name, {holder, patches: only(patches, closure(name)), stubs});
  const env = {
    patches,
    holder,
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    st: one("game/v4/stamina"),
    ph: one("game/v4/photo"),
    sh: one("game/v4/shop"),
    pc: one("game/v4/parts/cook"),
    cat: one("game/v4/catalog"),
    mig: one("game/v4/migrate"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
    h4: one("game/v4/http4", {crypto: fixedCrypto(7)}),
  };
  env.reg = env.en.registry(env.parts.PARTS);
  cache.set(key, env);
  return env;
}

/* ---------------------------------------------------------------- 画面の側 */

const nodeReq = createRequire(join(REPO, "functions", "package.json"));
const ts = nodeReq("typescript");
/**
 * 画面の側の TypeScript を1枚、JS にして読む（枠の通り道を、サーバーと突き合わせるため）。
 * @param {string} file `site/components/game/v4/` の中の名前
 * @return {object} exports
 */
function loadSite(file) {
  const src = readFileSync(join(REPO, "site/components/game/v4", file), "utf8");
  const js = ts.transpileModule(src, {compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const mod = {exports: {}};
  const req = (id) => {
    throw new Error(`画面の側の ${file} が知らないものを読む: ${id}`);
  };
  new Function("require", "module", "exports", js)(req, mod, mod.exports);
  return mod.exports;
}
const SITE_CAM = loadSite("photoCam.ts");

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const H = 3_600_000;
const MIN = 60_000;
const DAY = 24 * H;
const ISL = "balkans";
const ME = "uidSELFTESTPHOTOPHOTOPHOTOP";
/** 名所が8つ建った島（`built` が無いので、建つ順の頭から8つ） */
const W8 = {island: ISL, landmarks: 8};
const W0 = {island: ISL, landmarks: 0};
const TR = (uid) => `gameTrial/${ISL}_${uid}`;
/** ふつうの腕前の、押す時刻のずれ（数値の仕様 表3-14 の1行目。この見張りが持つ） */
const SKILL_SD = 492;
/** 1回で撮る回数（V-C06-3） */
const SHOTS = 3;
/** 撮ったあと次に押せるまでの間（試作の 700ms） */
const FREEZE = 700;

let opN = 0;
const newOp = () => `op-photo-${++opN}`;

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
  return {uid: ME, now: T0, world: W8, seed: 7, op: "", place: "trial", ...over};
}

/**
 * 受け口に1操作を通す（取引の外。書類の写しだけ）。
 * @param {object} env 一式
 * @param {object | null} raw 書類
 * @param {object} body 本文（`op` が無ければ付ける）
 * @param {object} c 文脈
 * @return {object} 結果
 */
function act(env, raw, body, c = ctx()) {
  const b = {op: newOp(), ...body};
  const p = env.en.parseAct4(b, env.reg);
  if (!p) throw new Error(`形が違う: ${JSON.stringify(body)}`);
  return env.en.act4(raw, p.act, p.def, {...c, op: p.act.op}, env.reg);
}
/** 取引の頭を通した、その日の書類（読み出しのあと） */
const me = (env, raw, c = ctx()) => env.en.me4(raw, c, env.reg).s;
/**
 * 名所写真家を開いた人の書類（その日のデイリーは空にして、名所写真家の数えだけを見る）。
 * @param {object} env 一式
 * @param {object} c 文脈
 * @param {boolean} open 名所写真家を開くか
 * @return {object} 書類
 */
function quiet(env, c = ctx(), open = true) {
  const s0 = ownAll(env.en.fresh4(c.uid, c.now), c.now);
  s0.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  const s = me(env, s0, c);
  if (open) s.hobbies = {...s.hobbies, photo: {at: c.now, by: "level"}};
  return s;
}
/** 画面に返す形の名所写真家の欄 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg).photo;
const planIn = (s) => s.play.photo.plan;
/** その習熟度になる最少の経験値（K-51 から） */
const xpFor = (K, lv) => K["K-51"].cum[Math.max(0, Math.min(lv, K["K-51"].cap) - 1)];
/** 星の上限（K-52・K-53 から、この見張りが組む） */
function capOf(K, lv) {
  let cap = 1;
  for (const [at, c] of K["K-52"].capByLevel) if (lv >= at) cap = c;
  return Math.min(cap, K["K-53"]);
}
/** 撮影の機会が戻るまで（K-16 から） */
const shotMs = (K) => K["K-16"].recoverMin * MIN;

/* ---------------------------------------------------------------- 判定の幅（この見張りが組む） */

/**
 * 誤差関数（Abramowitz・Stegun 7.1.26。誤差 1.5e-7。受け口の Φ⁻¹ とは別の式）。
 * @param {number} x x
 * @return {number} erf(x)
 */
function erf(x) {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t +
    0.254829592) * t * Math.exp(-a * a);
  return s * y;
}
/** 両側の割合 P(|δ| ≦ w)（δ は平均 0・標準偏差 sd の正規分布） */
const within = (w, sd = SKILL_SD) => erf(w / (sd * Math.SQRT2));
/**
 * 両側の割合が q になる幅（2分探索）。
 * @param {number} q 割合
 * @return {number} 幅（ms）
 */
function widthFor(q) {
  let lo = 0;
  let hi = 10 * SKILL_SD;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (within(mid) < q) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
/**
 * K-40 から、1回の当たりと「星 k 以上」の割合（試算の `shotStar` と同じ読み）。
 * @param {object} K K
 * @param {number} lv 習熟度
 * @return {{p: number, S: number[]}} 当たりと、星1〜星5 以上の割合
 */
function k40(K, lv) {
  const c = K["K-40"];
  const p = Math.min(0.95, c.hitBase + c.hitPerLevel * (lv - 1));
  const d = [...c.starDist];
  const up = c.highPerLevel * (lv - 1);
  d[3] += up;
  d[4] += up;
  d[0] -= 2 * up;
  const S = d.map((_, k) => d.slice(k).reduce((a, x) => a + x, 0));
  return {p, S};
}
/** 判定の幅（星1〜星5 以上の片側の幅。ms） */
const bandsOf = (K, lv) => {
  const {p, S} = k40(K, lv);
  return S.map((x) => widthFor(p * x));
};
/** カメラの速さ（K-40 の cameraSpeed・cameraSlowPerLevel から。Lv1 の半分より遅くしない） */
const speedOf = (K, lv) => K["K-40"].cameraSpeed *
  Math.max(0.5, 1 - K["K-40"].cameraSlowPerLevel * (lv - 1));
/** 通り過ぎの時刻（通り道の値から、この見張りが組む） */
const tauOf = (cam, k) => (cam.first + k * cam.period) / cam.speed * 1000;
/** t より後（t を含む）の、いちばん早い通り過ぎ */
function passAfter(cam, t) {
  for (let k = 0; ; k++) if (tauOf(cam, k) >= t) return tauOf(cam, k);
}

/* ---------------------------------------------------------------- 1回を回す */

/**
 * 1回撮る（文脈の時刻を、押した時刻のあとに合わせる）。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {number} i 回
 * @param {number} t 押した時刻（遊んでいる時間の ms）
 * @param {object} c 文脈（`now` は始めた時刻のまま渡す）
 * @return {object} 結果
 */
function shoot(env, s, i, t, c) {
  const at = s.play.photo.startedAt + Math.max(0, Math.round(t)) + 50;
  return act(env, s, {type: "photo.shoot", i, t: Math.round(t)}, {...c, now: Math.max(c.now, at)});
}
/**
 * 1回の撮影を、始める → 3回撮る → 終える まで回す。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @param {number[]} offs 通り過ぎからのずれ（ms。3回ぶん）
 * @param {number} shade 選ぶ影（無ければ番号を送らない）
 * @return {object} `{a, f, s, got}`
 */
function round(env, s, c, offs = [0, 0, 0], shade = undefined) {
  const a = act(env, s, {type: "photo.start", ...(shade === undefined ? {} : {shade})}, c);
  need(a.ok && !a.got.started.resumed, `撮影を始められない（${a.why}）`);
  let cur = a.s;
  const cam = view(env, cur, c).play.cam;
  let t = 0;
  for (let i = 0; i < SHOTS; i++) {
    const tau = passAfter(cam, t + FREEZE + Math.abs(offs[i]) + 1);
    const r = shoot(env, cur, i, tau + offs[i], c);
    need(r.ok, `撮れない（${i}・${r.why}）`);
    cur = r.s;
    t = Math.round(tau + offs[i]);
  }
  const done = {...c, now: cur.play.photo.startedAt + t + 200};
  const f = act(env, cur, {type: "photo.finish"}, done);
  need(f.ok, `終えられない（${f.why}）`);
  return {a, f, s: f.s, got: f.got.photo, cam, done};
}

/* ---------------------------------------------------------------- 口 */

/**
 * 偽の置き場（試しの書類に、名所写真家を開いた人を置き、島の書類に建った名所を置く）。
 * @param {object} env 一式
 * @param {string[]} uids 置く人
 * @param {string[]} built 建った名所
 * @return {Promise<object>} 偽の置き場
 */
async function seedDb(env, uids, built = ["white-stairs", "river-galleon"]) {
  const f = makeDb();
  for (const uid of uids) {
    const s = quiet(env, ctx({uid}));
    f.docs.set(TR(uid), {v: structuredClone(s), ver: 0});
  }
  const open = Object.fromEntries([...built, "hen-2"].map((id) => [id, T0 - DAY]));
  await f.db.doc(`gameIsland/${ISL}`).set({island: ISL, open});
  return f;
}
/**
 * Ver.4 の口を叩く道具（関所は あやと・テスター `UID.t`）。
 * @param {object} env 一式
 * @param {object} f 偽の置き場
 * @return {object} `{call, quota, clock}`
 */
function v4Caller(env, f) {
  env.holder.db = f.db;
  const clock = {t: T0};
  const gate = {open: false, testers: new Set([UID.t])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  return {...caller(http, clock), clock};
}
/**
 * 口を通して1回の撮影を回す（どれも通り過ぎに合わせて押す）。
 * @param {Function} call 口
 * @param {object} clock 口の時計
 * @param {string} tok 本人
 * @return {Promise<object[]>} 返った本文の並び
 */
async function httpRound(call, clock, tok) {
  const bodies = [];
  const m = await call("GET", "/game/v4/me", tok);
  bodies.push(m.body);
  const s = await call("POST", "/game/v4/act", tok, {type: "photo.start", op: newOp()});
  need(s.status === 200 && s.body.ok, `口から始められない（${s.status}・${s.body?.why}）`);
  bodies.push(s.body);
  const p = s.body.me.photo.play;
  let t = 0;
  for (let i = 0; i < SHOTS; i++) {
    t = Math.round(passAfter(p.cam, t + FREEZE + 1));
    clock.t = p.startedAt + t + 50;
    const r = await call("POST", "/game/v4/act", tok, {type: "photo.shoot", i, t, op: newOp()});
    need(r.status === 200 && r.body.ok, `口から撮れない（${r.status}・${r.body?.why}）`);
    bodies.push(r.body);
  }
  const f = await call("POST", "/game/v4/act", tok, {type: "photo.finish", op: newOp()});
  need(f.status === 200 && f.body.ok, `口から終えられない（${f.status}・${f.body?.why}）`);
  bodies.push(f.body);
  return bodies;
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ---------------- 撮影（13.1） ---------------- */

add("PH-1 展望台は島に1か所で、撮る操作は撮る対象を受け取らない（始めるが受け取るのは影の番号だけ）。個々の名所へ行って撮る形を採らない（V-C06-1）", (env) => {
  for (let seed = 21; seed <= 40; seed++) {
    const c = ctx({seed, uid: `uid-${seed}`});
    const s0 = quiet(env, c);
    const a = act(env, s0, {type: "photo.start"}, c);
    const b = act(env, s0, {type: "photo.start", lm: "white-stairs", target: "river-galleon"}, c);
    need(a.ok && b.ok && planIn(a.s).lm === planIn(b.s).lm, "本文で撮る対象を選べた");
  }
  const ops = env.parts.PARTS.find((p) => p.name === "photo").ops.map((o) => o.type).sort();
  need(same(ops, ["photo.finish", "photo.shoot", "photo.start"]), `名所写真家の操作が3つでない: ${ops}`);
  return true;
});

add("PH-2 撮る対象は、島で建った名所のうち、習熟度で開いた名所だけ。撮っているあいだは名前と正体を返さず、影の見え方だけ。名所が0の島では始められず、機会もスタミナも1日の回数も使わない（V-C06-2・U-11 C）", (env) => {
  const K = env.K;
  const order = env.ph.landmarks4().map((m) => m.plot.id);
  const seen = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const c = ctx({seed, uid: `uid-${seed}`});
    const a = act(env, quiet(env, c), {type: "photo.start"}, c);
    need(a.ok, `始められない（${a.why}）`);
    const lm = planIn(a.s).lm;
    seen.add(lm);
    const i = order.indexOf(lm);
    need(i >= 0 && i < 8, `建っていない名所を撮る: ${lm}`);
    need(1 + Math.floor(i / K["K-39"].unlockLvStep) <= 1, `Lv1 で開いていない名所を撮る: ${lm}`);
    const v = view(env, a.s, c).play;
    const txt = JSON.stringify(v);
    const m = env.ph.landmarkOf(lm);
    need(!txt.includes(lm) && !txt.includes(m.plot.name) && !("lm" in v) && !("w" in v),
      `撮っているあいだに正体を返した: ${txt.slice(0, 120)}`);
    need(v.size === v.shade?.size && [1, 2, 3].includes(v.size), `影の見え方が無い: ${JSON.stringify(v.shade)}`);
  }
  need(seen.size === 2, `Lv1 で撮れる名所が建つ順の頭の2つでない: ${[...seen]}`);
  /* 名所が0の島: 選べる（開いている）が、始められない。何も使わない */
  const c0 = ctx({world: W0});
  const s0 = quiet(env, c0);
  const r = act(env, s0, {type: "photo.start"}, c0);
  need(!r.ok && r.why === "no-landmark", `名所が0なのに始められた（${r.why}）`);
  need(env.st.staminaNow(r.s, c0.now) === env.st.staminaNow(s0, c0.now) && same(r.s.local, s0.local) &&
    same(r.s.playDay, s0.playDay) && !r.s.play?.photo, "名所が0で断ったのに何かを使った");
  const v0 = view(env, s0, c0);
  need(v0.open && !v0.ready && v0.pool === 0, "名所が0の島で、展望台が見えない形を返さない");
  return true;
});

add("PH-3 1回の機会で3回撮り、3回とも同じ対象。3回撮るまで終えられず、4回目は撮れない（V-C06-3）", (env) => {
  const c = ctx({seed: 5});
  const a = act(env, quiet(env, c), {type: "photo.start"}, c);
  const lm = planIn(a.s).lm;
  const cam = view(env, a.s, c).play.cam;
  let cur = a.s;
  let t = 0;
  for (let i = 0; i < SHOTS; i++) {
    const early = act(env, cur, {type: "photo.finish"}, {...c, now: c.now + 20_000});
    need(!early.ok && early.why === "not-done", `${i} 回撮っただけで終えられた（${early.why}）`);
    t = Math.round(passAfter(cam, t + FREEZE + 1));
    const r = shoot(env, cur, i, t, c);
    need(r.ok && planIn(r.s).lm === lm, `${i} 回目で対象が変わった・撮れない（${r.why}）`);
    cur = r.s;
  }
  need(cur.play.photo.steps.length === SHOTS, "3回撮っていない");
  need(env.en.parseAct4({op: newOp(), type: "photo.shoot", i: SHOTS, t: t + 2000}, env.reg) === null,
    "4回目を撮る本文を受けた");
  const f = act(env, cur, {type: "photo.finish"}, {...c, now: c.now + 20_000});
  need(f.ok && f.got.photo.star > 0, `3回撮っても終えられない（${f.why}）`);
  return true;
});

add("PH-4 3回とも外れなら写真は得られず、正体も明かさない（図鑑・持ち物・経験値が動かない）。1回でも当たれば、3回のいちばん良い星の写真素材を1枚得て、撮れた名所を明かす（V-C06-4）", (env) => {
  const K = env.K;
  const b = bandsOf(K, 1);
  const c = ctx({seed: 31});
  const s0 = quiet(env, c);
  const miss = round(env, s0, c, [b[0] + 60, -(b[0] + 60), b[0] + 200]);
  need(miss.got.star === 0 && miss.got.item === null && miss.got.landmark === null && miss.got.xp === 0,
    `3回とも外れたのに何かを得た: ${JSON.stringify(miss.got)}`);
  need(same(miss.s.bag, s0.bag) && same(miss.s.dex, s0.dex) && same(miss.s.xp, s0.xp) && !miss.s.play?.photo,
    "3回とも外れたのに書類が動いた");
  // 書類（`s`）は口から返さない。持っている名所は書類の物語の記録に在る（決定の記録 0092）ので、返す欄だけを見る
  need(!JSON.stringify({...miss.f, s: null}).includes(planIn(miss.a.s).lm), "3回とも外れたのに正体を返した");
  /* 星2・外れ・星1 → いちばん良い星2 */
  const c2 = ctx({seed: 32, now: T0 + H});
  const s1 = quiet(env, c2);
  const two = round(env, s1, c2, [(b[1] + b[2]) / 2, b[0] + 80, (b[0] + b[1]) / 2]);
  const lm = planIn(two.a.s).lm;
  need(two.got.star === 2 && two.got.item === `f:${lm}:2` && two.got.landmark?.id === lm,
    `いちばん良い星の写真にならない・明かさない: ${JSON.stringify(two.got).slice(0, 160)}`);
  const changed = Object.keys({...two.s.bag, ...s1.bag}).filter((k) => (two.s.bag[k] ?? 0) !== (s1.bag[k] ?? 0));
  need(same(changed, [`f:${lm}:2`]) && two.s.bag[`f:${lm}:2`] === 1, `持ち物の変わり方が写真素材1枚でない: ${changed}`);
  return true;
});

add("PH-5 1回の星は、押した時刻と枠が対象の真ん中を通る時刻のずれで決まり（ずれが小さいほど高い星）、判定の幅は K-40 から決まる。星は始めたときの習熟度の上限（K-52）で頭打ち（V-C06-5・V-E01-4）", (env) => {
  const K = env.K;
  for (const lv of [1, 4, 6, 10]) {
    const b = bandsOf(K, lv);
    const cap = capOf(K, lv);
    const c = ctx({seed: 40 + lv});
    const s = quiet(env, c);
    s.xp = {...s.xp, photo: xpFor(K, lv)};
    const a = act(env, s, {type: "photo.start"}, c);
    need(a.ok && planIn(a.s).cap === cap && planIn(a.s).lv === lv, `Lv${lv}: 始めたときの習熟度と上限を控えない`);
    const cam = view(env, a.s, c).play.cam;
    /* 星 k の幅の内側と外側（幅の端から 1ms）で押すと、星 k と星 k−1 になる */
    for (let k = 0; k < 5; k++) {
      for (const [d, want] of [[b[k] - 1, Math.min(k + 1, cap)], [b[k] + 1, Math.min(k, cap)]]) {
        const tau = tauOf(cam, 3);
        const r = shoot(env, a.s, 0, tau + d, c);
        const r2 = shoot(env, a.s, 0, tau - d, c);
        const got = r.ok ? (Number(r.s.play.photo.steps[0].judge) || 0) : -1;
        const got2 = r2.ok ? (Number(r2.s.play.photo.steps[0].judge) || 0) : -1;
        need(got === want && got2 === want, `Lv${lv} ずれ ±${d.toFixed(1)}ms: 星${got}/${got2}（期待 ${want}）`);
      }
    }
  }
  /* 始めたあとにレベルが上がっても、その1回の上限は始めたときのまま */
  const c = ctx({seed: 49});
  const s = quiet(env, c);
  const a = act(env, s, {type: "photo.start"}, c);
  a.s.xp = {...a.s.xp, photo: xpFor(K, 10)};
  const cam = view(env, a.s, c).play.cam;
  const r = shoot(env, a.s, 0, tauOf(cam, 2), c);
  need(r.ok && Number(r.s.play.photo.steps[0].judge) === capOf(K, 1), "始めたあとに上がったレベルの上限で星を付けた");
  return true;
});

add("PH-6 習熟度が上がると、カメラの動きが遅くなり（K-40）、判定の幅が広がり、撮れる名所が増え、星の上限が上がる（V-C06-6）", (env) => {
  const K = env.K;
  let prev = null;
  for (let lv = 1; lv <= K["K-51"].cap; lv++) {
    const c = ctx({seed: 60 + lv});
    const s = quiet(env, c);
    s.xp = {...s.xp, photo: xpFor(K, lv)};
    const v = view(env, s, c);
    const a = act(env, s, {type: "photo.start"}, c);
    const cam = view(env, a.s, c).play.cam;
    need(Math.abs(cam.speed - speedOf(K, lv)) < 1e-12, `Lv${lv}: カメラの速さが K-40 と違う（${cam.speed}）`);
    const pool = Math.min(8, K["K-39"].unlockLvStep * lv);
    need(v.pool === pool && v.cap === capOf(K, lv) && v.level === lv, `Lv${lv}: 撮れる名所 ${v.pool}（${pool}）・上限 ${v.cap}`);
    const b = planIn(a.s).w.bands;
    if (prev) {
      need(cam.speed <= prev.speed && b[0] >= prev.b[0] && v.pool >= prev.pool && v.cap >= prev.cap,
        `Lv${lv}: 上がっても遅く・広く・多くならない`);
    }
    prev = {speed: cam.speed, b, pool: v.pool, cap: v.cap};
  }
  need(prev.speed < speedOf(K, 1) && prev.pool === 8 && prev.cap === K["K-53"], "Lv10 でも遅くならない・全部の名所が開かない");
  return true;
});

add("PH-7 操作の難しさは名所によらない: 同じ習熟度なら、どの名所を撮っていても、カメラの速さ・通り過ぎの周期・判定の幅が同じ（V-C06-7・V-E02-2）", (env) => {
  const K = env.K;
  const byLm = new Map();
  for (let seed = 1; seed <= 300; seed++) {
    const c = ctx({seed, uid: `uid-${seed}`});
    const s = quiet(env, c);
    s.xp = {...s.xp, photo: xpFor(K, 7)};
    const a = act(env, s, {type: "photo.start"}, c);
    const p = planIn(a.s);
    byLm.set(p.lm, JSON.stringify([p.cam.speed, p.cam.period, p.w.bands]));
  }
  const rar = new Set([...byLm.keys()].map((id) => env.ph.landmarkOf(id).rarity));
  need(byLm.size === 8 && rar.has("rare"), `見本の前提が崩れた（${byLm.size} 名所・${[...rar]}）`);
  need(new Set(byLm.values()).size === 1, "名所によって難しさが違う");
  return true;
});

add("PH-8 3回のいちばん良い出来を採るので、1回だけ撮るより高い星が出やすい。ふつうの腕前で回すと、星の割合は試算の photoStar と同じ（V-C06-8・K-40・K-53）", (env) => {
  const K = env.K;
  const k = KSRC.cloneK();
  const R = SIM.rng(808);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R());
  for (const lv of [1, 6]) {
    const N = 20_000;
    const best = Array(6).fill(0);
    const one = Array(6).fill(0);
    const sim = Array(6).fill(0);
    const w = env.ph.widths4(lv);
    const cap = capOf(K, lv);
    for (let n = 0; n < N; n++) {
      const cam = env.ph.makeCam(R, lv);
      let b = 0;
      for (let i = 0; i < 3; i++) {
        const t = tauOf(cam, 2 + i) + gauss() * SKILL_SD;
        const st = env.ph.shotStar4(w, cap, t - env.ph.passAt(cam, t));
        if (i === 0) one[st] += 1;
        b = Math.max(b, st);
      }
      best[b] += 1;
      sim[SIM.photoStar(k, lv, 0.6, R)] += 1;
    }
    const hi = (a) => (a[3] + a[4] + a[5]) / N;
    need(hi(best) > hi(one) * 1.5, `Lv${lv}: 3回のいちばん良い星が、1回より高く出ない`);
    for (let st = 0; st <= 5; st++) {
      need(Math.abs(best[st] - sim[st]) / N < 0.015,
        `Lv${lv} 星${st}: 実装 ${(best[st] / N).toFixed(3)} / 試算 ${(sim[st] / N).toFixed(3)}`);
    }
  }
  return true;
});

add("PH-9 写真素材の値打ちは星と名所の希少度だけで決まり、建った順では決めない。新しい名所を古い名所の上位互換にしない（V-C06-9・V-E02-3）", (env) => {
  const K = env.K;
  const ms = env.ph.landmarks4();
  for (const a of ms) {
    for (const b of ms) {
      if (a.rarity !== b.rarity) continue;
      for (let star = 1; star <= K["K-53"]; star++) {
        need(env.sh.mediaPrice(`f:${a.plot.id}:${star}`) === env.sh.mediaPrice(`f:${b.plot.id}:${star}`),
          `${a.plot.id} と ${b.plot.id}: 同じ希少度・星で値打ちが違う`);
      }
    }
  }
  const rank = {common: 0, uncommon: 1, rare: 2};
  const r8 = ms.slice(0, 8).map((m) => rank[m.rarity]);
  need(r8.some((x, i) => r8.slice(i + 1).some((y) => y < x)), "建つ順に希少度が上がるだけ（新しい名所が上位互換）");
  return true;
});

add("PH-10 初めて撮れた名所は図鑑に載り、最高品質を記録する（下がらない）。写真素材 f:<名所>:<星> は Ver.4 の一覧で読め、売店で安く売れる（編集の報酬 × K-46）（V-C06-10・V-B07-2）", (env) => {
  const K = env.K;
  const b = bandsOf(K, 6);
  const c = ctx({seed: 101});
  const s0 = quiet(env, c);
  s0.xp = {...s0.xp, photo: xpFor(K, 6)};
  const r1 = round(env, s0, c, [b[3] - 5, b[0] + 100, b[0] + 100]);
  const lm = r1.got.landmark.id;
  need(r1.got.star === 4 && r1.got.first && r1.s.dex[`l:${lm}`] === r1.done.now && r1.s.best[`l:${lm}`] === 4,
    `図鑑に初めて載らない: ${JSON.stringify(r1.got).slice(0, 120)}`);
  need(!env.mig.unknownOfPlayer4(r1.s).length, `写真素材の鍵が読めない鍵に数えられた: ${env.mig.unknownOfPlayer4(r1.s)}`);
  /* 同じ名所を低い星で撮っても、最高品質も載った時刻も動かない */
  let s = r1.s;
  let got = null;
  for (let seed = 102; seed < 160 && !got; seed++) {
    const c2 = ctx({seed, now: T0 + H + (seed - 101) * shotMs(K)});
    const t = round(env, s, c2, [(b[0] + b[1]) / 2, b[0] + 100, b[0] + 100]);
    s = t.s;
    if (t.got.landmark?.id === lm) got = t;
  }
  need(got && got.got.star === 1 && !got.got.first && s.best[`l:${lm}`] === 4 && s.dex[`l:${lm}`] === r1.done.now,
    "最高品質が下がった・図鑑の時刻が動いた");
  /* 売店: 写真素材を売れて、値は K-45 photo × K-54 × 希少度 × K-46 */
  const m = env.ph.landmarkOf(lm);
  const key = `f:${lm}:4`;
  const want = Math.round(Math.round(K["K-45"].base.photo * K["K-54"][3] * K["K-45"].rarityMult[m.rarity]) *
    K["K-46"].directShare);
  const before = Number(s.coins) || 0;
  const sold = act(env, s, {type: "shop.sell", key, n: 1}, ctx({now: T0 + 20 * H}));
  need(sold.ok && sold.got.sold.coins === want && sold.s.coins === before + want && !(sold.s.bag[key] > 0),
    `写真素材を売店で売れない・値が違う（${sold.why}・${sold.got?.sold?.coins}／${want}）`);
  const sv = env.en.view4(s, ctx({now: T0 + 20 * H}), env.reg).shop.media.find((x) => x.key === key);
  need(sv && sv.kind === "photo" && sv.name === m.plot.name && sv.value === want, "売店の画面に写真素材を出さない");
  return true;
});

add("PH-11 写真の絵は、あやと島カードの写真があればそれを、無ければ建った姿の絵を使い、どちらも島の中に在る。明かすときは見た日・配信・思い出の1行を付ける（V-C06-11）", (env) => {
  let cards = 0;
  for (const m of env.ph.landmarks4()) {
    const v = env.ph.landmarkView(m);
    need(existsSync(join(REPO, "site/public", v.photo)), `${m.plot.id}: 写真が島の中に無い: ${v.photo}`);
    const card = existsSync(join(REPO, "site/public/travel")) && v.photo.startsWith("/travel/");
    need(v.card === card, `${m.plot.id}: カードの印が写真と合わない`);
    if (card) cards += 1;
    else need(v.photo === `/game/lo/plot/${m.plot.id}-built.webp`, `${m.plot.id}: カードが無いのに建った姿の絵でない`);
    need(v.date === m.plot.seen.date && v.videoId === m.plot.seen.videoId && v.memory && v.name === m.plot.name,
      `${m.plot.id}: 見た日・配信・思い出が付かない`);
  }
  need(cards === 6, `あやと島カードの写真のある名所が6つでない（${cards}）`);
  return true;
});

add("PH-12 名所写真家の経験値は写真を得た撮影ごとに K-41（星が高いほど多い）、初めての名所は K-55 を足す。3回とも外れた機会は経験値にならない（V-C06-12）", (env) => {
  const K = env.K;
  const b = bandsOf(K, 1);
  const x = K["K-41"];
  const c = ctx({seed: 120});
  const s0 = quiet(env, c);
  const r = round(env, s0, c, [(b[1] + b[2]) / 2, b[0] + 100, b[0] + 100]);
  const want = x.base + x.perStar * (2 - 1) + K["K-55"];
  need(r.got.star === 2 && r.got.first && r.got.xp === want && r.s.xp.photo - (s0.xp.photo ?? 0) === want,
    `初めての名所の経験値が K-41＋K-55 の ${want} でない（${r.got.xp}）`);
  const others = Object.keys(r.s.xp).filter((h) => h !== "photo" && r.s.xp[h] !== s0.xp[h]);
  need(!others.length, `ほかの趣味の経験値が動いた: ${others}`);
  /* 図鑑に載っている名所: K-55 を足さない */
  const c2 = ctx({seed: 121, now: T0 + H});
  const s1 = structuredClone(r.s);
  for (const m of env.ph.landmarks4()) s1.dex[`l:${m.plot.id}`] = T0 - DAY;
  const r2 = round(env, s1, c2, [(b[0] + b[1]) / 2, b[0] + 100, b[0] + 100]);
  need(r2.got.star === 1 && r2.got.xp === x.base && r2.s.xp.photo - s1.xp.photo === x.base,
    `2度目の名所の経験値が K-41 の星1 でない（${r2.got.xp}）`);
  /* 3回とも外れ: 0 */
  const c3 = ctx({seed: 122, now: T0 + 2 * H});
  const r3 = round(env, r2.s, c3, [b[0] + 100, b[0] + 100, b[0] + 100]);
  need(r3.got.xp === 0 && r3.s.xp.photo === r2.s.xp.photo, "3回とも外れた機会に経験値が入った");
  return true;
});

add("PH-13 撮影の途中で離れて戻ると、同じ1回の続き: 撮る対象・通り道を引き直さず、二度払わず、機会を重ねて使わず、撮った回を保つ。判定の済んだ回を送り直しても、前の判定を返すだけ（V-C06-13・V-X08-4）", (env) => {
  const K = env.K;
  const b = bandsOf(K, 1);
  const c0 = ctx({seed: 130});
  const s0 = quiet(env, c0);
  const a = act(env, s0, {type: "photo.start"}, c0);
  const plan0 = structuredClone(planIn(a.s));
  const cam = view(env, a.s, c0).play.cam;
  const t0 = Math.round(tauOf(cam, 1) + (b[1] + b[2]) / 2);
  const one = shoot(env, a.s, 0, t0, c0);
  need(one.ok && one.got.shot.star === 2, `1回目を撮れない（${one.why}）`);
  /* 30分離れて開き直し、もう一度始めるを押す（口の種は取引ごとに変わる） */
  const t1 = T0 + 30 * MIN;
  const c1 = ctx({now: t1, seed: 999});
  const opened = me(env, one.s, c1);
  const v1 = view(env, opened, c1);
  need(v1.play && v1.play.id === a.s.play.photo.id && v1.play.shots.length === 1 && v1.play.shots[0].star === 2,
    "開き直すと、撮った回が見えない");
  const r = act(env, opened, {type: "photo.start"}, c1);
  need(r.ok && r.got.started.resumed && r.got.started.id === a.s.play.photo.id, `続きにならない（${r.why}）`);
  need(same(planIn(r.s), plan0), "続きで、撮る対象か通り道を引き直した");
  need(env.st.staminaNow(r.s, t1) === env.st.staminaNow(opened, t1), "続きでスタミナを二度払った");
  need(same(r.s.local, opened.local) && same(r.s.playDay, opened.playDay), "続きで機会か1日の回数を使った");
  const again = act(env, r.s, {type: "photo.shoot", i: 0, t: Math.round(tauOf(cam, 1))}, c1);
  need(again.ok && again.got.shot.already && again.got.shot.star === 2 && same(again.s.play.photo.steps, one.s.play.photo.steps),
    "判定の済んだ回を判定し直した");
  const skip = act(env, r.s, {type: "photo.shoot", i: 2, t: Math.round(tauOf(cam, 5))}, c1);
  need(!skip.ok && skip.why === "bad-request", `回を飛ばして撮れた（${skip.why}）`);
  return true;
});

/* ---------------- 霧の中の影（V-C06-2） ---------------- */

/** 画面に返す影の並びのうち、番号と「何回目か」だけ */
const berths = (v) => v.shades.map((x) => `${x.i}:${x.n}`).join(" ");
/** 書類に置いてある影 */
const stored = (s) => s.local[ISL].shade;

add("SH-1 影は、残りの機会によらず、いつも K-16 の数だけ漂う（機会が1つでも0でも、並んだ中から選べる）。返すのは番号・大きさ・形・きらめき・場所だけで、名所の id・名前・希少度を言わない（V-C06-2）", (env) => {
  const n = env.K["K-16"].count;
  for (const used of [0, n - 1, n]) {
    const c = ctx();
    const s = quiet(env, c);
    s.xp = {...s.xp, photo: xpFor(env.K, 4)};
    s.local = {...s.local, [ISL]: {points: {}, seats: {}, shots: Object.fromEntries(
      Array.from({length: used}, (_, i) => [String(i), c.now - i * MIN]))}};
    const v = view(env, s, c);
    need(v.chances.free === n - used && v.shades.length === n, `機会 ${n - used} のとき影が ${v.shades.length}`);
    need(v.chances.backs.length === used && v.chances.everyMs === shotMs(env.K) &&
      v.chances.backs.every((t) => t > c.now && t <= c.now + shotMs(env.K)), "消えたランタンが戻る時刻を返さない");
    for (const x of v.shades) {
      need(same(Object.keys(x).sort(), ["far", "form", "i", "kira", "light", "n", "size", "x", "y"]), `影に余計な欄: ${Object.keys(x)}`);
      need(x.x > 0 && x.x < 1 && x.y >= 0 && x.y <= 1, "影が景色の外に出る");
    }
    const txt = JSON.stringify(v.shades);
    for (const m of env.ph.landmarks4()) {
      need(!txt.includes(m.plot.id) && !txt.includes(m.plot.name), `影が正体を言う: ${m.plot.id}`);
    }
    need(!/common|uncommon|rare/.test(txt), "影が希少度を言う");
  }
  return true;
});

add("SH-2 選んだ影を撮る。読んだときに見えていた影と、撮り始めて書く影が同じで、待つ・開き直す・習熟度が上がる では変わらない。撮っている影は並びから外れる（V-C06-2）", (env) => {
  for (let k = 0; k < 40; k++) {
    const c = ctx({uid: `uid-sh2-${k}`, seed: 300 + k});
    const s0 = quiet(env, c);
    const v0 = view(env, s0, c);
    const pick = k % v0.shades.length;
    const a = act(env, s0, {type: "photo.start", shade: pick}, c);
    need(a.ok, `選んだ影で始められない（${a.why}）`);
    const v1 = view(env, a.s, c);
    need(same(v1.play.shade, v0.shades[pick]), "撮り始めると、選んだ影の見え方が変わった");
    need(planIn(a.s).lm === stored(a.s)[pick].lm, "選んだ影と違う名所を撮っている");
    need(same(v1.shades, v0.shades.filter((x) => x.i !== pick)), "撮り始めると、ほかの影が変わった・撮っている影が残った");
    /* 9日待って、習熟度も上がる */
    const c2 = ctx({uid: c.uid, now: T0 + 9 * DAY, seed: 900 + k});
    const later = me(env, a.s, c2);
    later.xp = {...later.xp, photo: xpFor(env.K, 4)};
    need(same(stored(later), stored(a.s)), "待つ・上達するだけで、影が入れ替わった");
  }
  return true;
});

add("SH-3 撮り終えると、撮れても外しても、その枠だけに次の影が湧き、ほかの影は残る（V-C06-2）", (env) => {
  const b = bandsOf(env.K, 1);
  for (const [name, off] of [["撮れた", 0], ["外れた", b[0] + 90]]) {
    const c = ctx({seed: 330});
    const s0 = quiet(env, c);
    const before = view(env, s0, c);
    const r = round(env, s0, c, [off, off, off], 3);
    need((r.got.star > 0) === (off === 0), `${name}の見本になっていない`);
    const after = view(env, r.s, r.done);
    need(berths(after) === berths(before).replace("3:0", "3:1"), `${name}: 枠の並びが違う（${berths(after)}）`);
    need(same(after.shades.filter((x) => x.i !== 3), before.shades.filter((x) => x.i !== 3)), `${name}: ほかの影が変わった`);
  }
  return true;
});

add("SH-4 無い番号の影では始めず、機会もスタミナも影も減らさない。番号の無い呼び出し（前の画面）は、いちばん先の影を撮る（V-C06-2・決定の記録 0125）", (env) => {
  const c = ctx({seed: 340});
  const s0 = quiet(env, c);
  const no = act(env, s0, {type: "photo.start", shade: env.K["K-16"].count}, c);
  need(!no.ok && no.why === "no-shade" && same(no.s.local, s0.local) && !no.s.play?.photo &&
    env.st.staminaNow(no.s, c.now) === env.st.staminaNow(s0, c.now), `無い影を撮れた・何かを使った（${no.why}）`);
  for (const bad of [-1, 0.5, "1", null]) {
    const p = env.en.parseAct4({op: newOp(), type: "photo.start", shade: bad}, env.reg);
    need(bad === null ? p?.act.shade === 0 || p !== null : p === null, `形の違う番号 ${JSON.stringify(bad)} を受けた`);
  }
  const old = act(env, s0, {type: "photo.start"}, c);
  need(old.ok && view(env, old.s, c).play.shade.i === 0, "番号の無い呼び出しが、いちばん先の影を撮らない");
  return true;
});

add("SH-5 形は手がかりまで: 撮れる名所が1つしか無い型は、型の決まらない影になる（別の型の形で見せない）。2つ以上ある型と、撮れる名所が1つだけの島は、その形で見える（V-C06-2）", (env) => {
  const all = env.ph.landmarks4();
  const pool = (ids) => ids.map((id) => ({m: env.ph.landmarkOf(id), w: 1}));
  const forms = (id, ids) => {
    const n = {};
    for (let i = 0; i < 1400; i++) {
      const f = env.ph.shadeView({lm: id, n: i}, i % 5, pool(ids), ME).form;
      n[f] = (n[f] ?? 0) + 1;
    }
    return n;
  };
  const lone = ["white-stairs", "river-galleon"].map((id) => forms(id, ["white-stairs", "river-galleon"]));
  for (const f of lone) {
    need(same(Object.keys(f), ["any"]), `1つしか無い型が、形で分かる: ${JSON.stringify(f)}`);
  }
  const two = forms("mineral-baths", ["mineral-baths", "column-theatre", "white-stairs"]);
  need(same(Object.keys(two), ["dome"]), `同じ型が2つあるのに、その形で見えない: ${JSON.stringify(two)}`);
  const only = forms("white-stairs", ["white-stairs"]);
  need(same(Object.keys(only), ["stairs"]), `撮れる名所が1つだけなのに、その形で見えない: ${JSON.stringify(only)}`);
  /* きらめくのは、珍しい名所と、やや珍しい名所の半分だけ */
  for (const m of all.slice(0, 8)) {
    const ks = Array.from({length: 600}, (_, i) => env.ph.shadeView({lm: m.plot.id, n: i}, i % 5, pool([m.plot.id]), ME).kira);
    const on = ks.filter(Boolean).length / 600;
    need(m.rarity === "rare" ? ks.every((k) => k === 2) : m.rarity === "uncommon" ? on > 0.4 && on < 0.6 && !ks.includes(2) : on === 0,
      `${m.plot.id}（${m.rarity}）のきらめきが違う: ${on}`);
  }
  return true;
});

add("SH-6 影を選べても、名所の出やすさ（K-39）は長い目で偏らない: いつもいちばんきらめく影を選ぶ人も、いつも同じ所を選ぶ人も、300回で表の割合から 2 ポイント以内（V-C06-2 の照らし「経済」）", (env) => {
  const K = env.K;
  const W = K["K-39"].weights;
  const tot = 4 * W.common + 3 * W.uncommon + W.rare;
  const best = (xs) => xs.reduce((a, x) => (x.kira > a.kira ? x : a), xs[0]).i;
  for (const [who, choose] of [["いちばん光る影", best], ["いつも同じ所", () => 0]]) {
    const n = {common: 0, uncommon: 0, rare: 0};
    const R = 40;
    const T = 300;
    for (let k = 0; k < R; k++) {
      const uid = `uid-sh6-${who}-${k}`;
      const s = quiet(env, ctx({uid}));
      s.xp = {...s.xp, photo: xpFor(K, 4)};
      for (let t = 0; t < T; t++) {
        const at = T0 + t * DAY;
        const i = choose(env.ph.photoView(s, W8, at, uid).shades);
        s.stamina = {v: 100, at};
        const a = env.ph.startPhoto(s, W8, at, k * 7919 + t, `op${t}`, uid, i);
        need("play" in a, `始められない（${a.why}）`);
        n[env.ph.landmarkOf(planIn(s).lm).rarity] += 1;
        s.play.photo.steps = [0, 1, 2].map((q) => ({i: q, input: {t: q}, judge: "miss"}));
        env.ph.finishPhoto(s, W8, at, (k * 104729 + t * 31337) >>> 0);
      }
    }
    const rare = n.rare / (R * T);
    const un = n.uncommon / (R * T);
    if (process.env.PHOTO_RATES) console.log(`  ${who}: 珍しい ${(rare * 100).toFixed(1)}%（表 ${(W.rare / tot * 100).toFixed(1)}%）・やや ${(un * 100).toFixed(1)}%（表 ${(3 * W.uncommon / tot * 100).toFixed(1)}%）`);
    need(Math.abs(rare - W.rare / tot) < 0.02 && Math.abs(un - 3 * W.uncommon / tot) < 0.02,
      `${who}を選ぶ人の出方が偏る: ${JSON.stringify(n)}`);
  }
  return true;
});

add("SH-7 影を選ぶ意味: 手前の影は当てやすく、沖の影は当てにくいが高い星が付きやすい。遠さは場所で決まり、名所にも習熟度にもよらない。写真の値打ちの平均は、どのレベルでも、まん中の影の ±6% に収まる（V-C06-2・V-C06-7・K-79）", (env) => {
  const {ph, K} = env;
  const n = K["K-16"].count;
  const c = ctx();
  const s = quiet(env, c);
  s.xp = {...s.xp, photo: xpFor(K, 4)};
  const shades = view(env, s, c).shades;
  need(new Set(shades.map((x) => x.far)).size === 3, `並んだ影の遠さが3通りない: ${shades.map((x) => x.far)}`);
  for (const x of shades) need(x.far === (x.y < 0.2 ? 1 : x.y > 0.85 ? -1 : 0), `見えている場所（${x.y}）と遠さ（${x.far}）が合わない`);
  for (const m of ph.landmarks4()) for (let i = 0; i < n; i++) need(ph.shadeView({lm: m.plot.id, n: 3}, i, [{m, w: 1}], ME).far === ph.farOf4(i), "遠さが名所で変わる");
  /* 選んだ影の遠さが、そのまま枠の速さと判定の幅に入る */
  for (let i = 0; i < n; i++) {
    const t = structuredClone(s);
    ph.startPhoto(t, W8, c.now, 11, "op", ME, i);
    const p = planIn(t);
    need(p.w.bands[0] === ph.widths4(p.lv, ph.farOf4(i)).bands[0] && p.cam.speed === ph.camSpeed4(p.lv, ph.farOf4(i)), `${i} 番の影の遠さが、撮影に入っていない`);
  }
  for (let lv = 1; lv <= K["K-51"].cap; lv++) {
    const cap = capOf(K, lv);
    const of = (far) => {
      const q = ph.starDist4(lv).map((_, k, d) => ph.hitRate(lv, far) * Math.pow(Math.max(0, 1 - d.slice(0, k).reduce((a, b) => a + b, 0)), 1 - K["K-79"].far.high * far));
      const best = q.map((x) => 1 - (1 - x) ** 3);
      return {miss: 1 - best[0], top: best[cap - 1], value: K["K-54"].slice(0, cap).reduce((v, m, k) => v + (m - (K["K-54"][k - 1] ?? 0)) * best[k], 0)};
    };
    const [a, b, z] = [of(-1), of(0), of(1)];
    need(a.miss < b.miss && b.miss < z.miss, `Lv${lv}: 手前ほど当てやすくなっていない`);
    need(a.top < b.top && b.top < z.top, `Lv${lv}: 沖ほど高い星が付きやすくなっていない`);
    for (const x of [a, z]) need(Math.abs(x.value / b.value - 1) < 0.06, `Lv${lv}: 写真の値打ちの平均が ${(x.value / b.value).toFixed(3)} 倍`);
  }
  return true;
});

add("SH-8 選んだ影の光が手元に残る: 光は枠で決まり、並んだ影の光は全部ちがう。撮れた光は名所ごとに1度だけ残り、結果と図鑑に返る。外れでは残さない。もう撮った印は、撮れる名所が1つだけの島の影にだけ付く（V-C06-2）", (env) => {
  const {ph} = env;
  const n = env.K["K-16"].count;
  const c = ctx();
  const s0 = quiet(env, c);
  const pool = ph.landmarkPool4(W8, 1, null).slice(0, 1);
  const two = ph.landmarks4().slice(0, 2).map((m) => ({m, w: 1}));
  const lights = Array.from({length: n}, (_, i) => ph.lightOf4(i));
  need(new Set(lights).size === n && lights.every((x) => ph.LIGHTS4.includes(x)), `同じ光の影が並ぶ: ${lights}`);
  /* 撮り終える（judge を置いて終える） */
  const take = (s, i, judge, k) => {
    s.stamina = {v: 100, at: c.now + k * DAY};
    const a = ph.startPhoto(s, W8, c.now + k * DAY, 7 + k, `op${k}`, ME, i);
    need("play" in a, `始められない（${a.why}）`);
    s.play.photo.steps = [0, 1, 2].map((q) => ({i: q, input: {t: q}, judge}));
    return ph.finishPhoto(s, W8, c.now + k * DAY, 99 + k);
  };
  const s = structuredClone(s0);
  const miss = take(s, 2, "miss", 0);
  need(!miss.light && !Object.keys(s.lights ?? {}).length, "外れなのに、光が残った");
  const seen = {};
  for (let k = 1; k <= 3 * n; k++) {
    const i = k % n;
    const r = take(s, i, "1", k);
    const lm = r.landmark.id;
    seen[lm] = [...new Set([...(seen[lm] ?? []), ph.lightOf4(i)])];
    need(r.light === ph.lightOf4(i), `選んだ影の光（${ph.lightOf4(i)}）でなく ${r.light} が残る`);
    need(same([...r.lights].sort(), [...seen[lm]].sort()) && same(ph.shotLights4(s, lm), r.lights), `${lm}: 残った光 ${r.lights} が、撮った光 ${seen[lm]} と違う`);
  }
  const x = {lm: pool[0].m.plot.id, n: 1};
  const got = {...s0, lights: {[x.lm]: [ph.lightOf4(0)]}};
  need(ph.shadeView(x, 0, pool, ME, got).had === true && !ph.shadeView(x, 1, pool, ME, got).had, "もう撮った光の印が合わない");
  need(!ph.shadeView({lm: two[0].m.plot.id, n: 1}, 0, two, ME, {...s0, lights: {[two[0].m.plot.id]: [...ph.LIGHTS4]}}).had, "撮れる名所が2つあるのに、印が正体の手がかりになる");
  return true;
});

/* ---------------- 撮影の機会（13.2） ---------------- */

add("CH-1 撮影の機会は K-16 の数で、使った機会は1つずつ、それぞれ K-16 の分のあとに戻る（U-09 B。V-C07-1）", (env) => {
  const K = env.K;
  const n = K["K-16"].count;
  let s = quiet(env, ctx());
  const v0 = view(env, s, ctx());
  need(v0.chances.size === n && v0.chances.free === n && v0.chances.nextAt === null, "はじめの機会が K-16 の数でない");
  for (let i = 0; i < n; i++) {
    const c = ctx({now: T0 + i * MIN, seed: 140 + i});
    const r = round(env, s, c);
    s = r.s;
  }
  const tEnd = T0 + n * MIN;
  const v1 = view(env, s, ctx({now: tEnd}));
  need(v1.chances.free === 0 && v1.chances.nextAt === T0 + shotMs(K), `使い切っても機会が残る・次の戻りが違う（${JSON.stringify(v1.chances)}）`);
  /* 1つ目だけが戻る（全部いっぺんに戻らない） */
  const v2 = view(env, s, ctx({now: T0 + shotMs(K)}));
  need(v2.chances.free === 1 && v2.chances.nextAt === T0 + MIN + shotMs(K), `1つずつ戻らない（${JSON.stringify(v2.chances)}）`);
  const v3 = view(env, s, ctx({now: T0 + shotMs(K) - 1}));
  need(v3.chances.free === 0, "K-16 の分より早く戻った");
  return true;
});

add("CH-2 撮影の機会は撮り始めたときに1つ使い、同時にスタミナを K-12 の photo だけ使う。スタミナが足りなければ始めず、機会も使わない（V-C07-2・V-D03-2）", (env) => {
  const K = env.K;
  const c = ctx();
  const s0 = quiet(env, c);
  const a = act(env, s0, {type: "photo.start"}, c);
  need(a.ok, `始められない（${a.why}）`);
  need(env.st.staminaNow(s0, c.now) - env.st.staminaNow(a.s, c.now) === K["K-12"].photo, "スタミナが K-12 の photo だけ減らない");
  need(view(env, a.s, c).chances.free === K["K-16"].count - 1, "機会が1つ減らない");
  /* スタミナが足りない */
  const low = quiet(env, c);
  low.stamina = {v: K["K-12"].photo - 1, at: c.now};
  const r = act(env, low, {type: "photo.start"}, c);
  need(!r.ok && r.why === "stamina" && same(r.s.local, low.local) && !r.s.play?.photo,
    `スタミナが足りないのに始めた・機会を使った（${r.why}）`);
  const v = view(env, low, c);
  need(!v.canPay && v.cost === K["K-12"].photo, "画面のスタミナの量が K-12 と違う");
  return true;
});

add("CH-3 機会が無いときは展望台で撮影を始めず、スタミナも1日の回数も使わない。画面には次の機会が戻る時刻を返す（V-C07-3）", (env) => {
  const K = env.K;
  const c = ctx();
  const s0 = quiet(env, c);
  s0.local = {...s0.local, [ISL]: {points: {}, seats: {}, shots: Object.fromEntries(
    Array.from({length: K["K-16"].count}, (_, i) => [String(i), c.now - i * MIN]))}};
  const r = act(env, s0, {type: "photo.start"}, c);
  need(!r.ok && r.why === "no-chance", `機会が無いのに始めた（${r.why}）`);
  need(env.st.staminaNow(r.s, c.now) === env.st.staminaNow(s0, c.now) && same(r.s.playDay, s0.playDay),
    "機会が無いと断ったのに何かを使った");
  const v = view(env, s0, c);
  need(v.chances.free === 0 && v.chances.nextAt === c.now - (K["K-16"].count - 1) * MIN + shotMs(K),
    "画面に、次の機会が戻る時刻を返さない");
  return true;
});

add("CH-4 長く遊ぶ人が待ちで止まらない: 機会を続けて使い切ったあと、最初の1つが戻るまでの待ちが K-64 の mediaWaitMaxSec 以下（V-C07-4・BAL-03）", (env) => {
  const K = env.K;
  const k = KSRC.cloneK();
  need(same(k["K-16"].value, K["K-16"]), "K-16 の写しが正本と違う");
  /* 受け口の戻りの時間（1つ使って、戻る時刻 − 使った時刻）から測る */
  const c = ctx();
  const a = act(env, quiet(env, c), {type: "photo.start"}, c);
  const back = view(env, a.s, c).chances.nextAt - c.now;
  const sec = back / 1000 - K["K-16"].count * SIM.photoSec();
  need(back === shotMs(K) && sec <= K["K-64"].mediaWaitMaxSec,
    `使い切ったあとの待ち ${sec.toFixed(0)}秒が K-64 の ${K["K-64"].mediaWaitMaxSec}秒を超える`);
  return true;
});

add("CH-5 なにこれオーディオガイドが効いているあいだは、撮影の機会を使っても減らず、残りの回数が1つ減る。使い切ったら、機会はふつうに減る。効いていても、空いた機会が1つは要る（V-C07-5・V-D04-3・K-20）", (env) => {
  const K = env.K;
  const n = K["K-20"].audioGuideUses;
  let s = quiet(env, ctx());
  s.bag = {...s.bag, "b:nanikore": 1};
  const u = act(env, s, {type: "buff.use", app: "nanikore"}, ctx());
  need(u.ok, `オーディオガイドを使えない（${u.why}）`);
  s = u.s;
  need(view(env, s, ctx()).guide === n, "画面に残りの回数を返さない");
  for (let i = 0; i < n; i++) {
    const c = ctx({now: T0 + i * MIN, seed: 150 + i});
    const r = round(env, s, c);
    s = r.s;
    const v = view(env, s, c);
    need(v.chances.free === K["K-16"].count && v.guide === n - i - 1, `${i + 1} 回目: 機会が減った・残りが減らない`);
  }
  need(!s.buffs?.nanikore, "使い切ってもバフが残る");
  const c = ctx({now: T0 + n * MIN, seed: 160});
  const r = round(env, s, c);
  need(view(env, r.s, c).chances.free === K["K-16"].count - 1, "使い切ったあとも機会が減らない");
  /* 機会が0のときに効かせても、空くまでは撮れない */
  const z = quiet(env, ctx());
  z.local = {...z.local, [ISL]: {points: {}, seats: {}, shots: Object.fromEntries(
    Array.from({length: K["K-16"].count}, (_, i) => [String(i), T0]))}};
  z.buffs = {nanikore: {at: T0, left: n, trip: null}};
  const no = act(env, z, {type: "photo.start"}, ctx());
  need(!no.ok && no.why === "no-chance" && no.s.buffs.nanikore.left === n, `機会が0でもガイドで撮れた（${no.why}）`);
  return true;
});

/* ---------------- 行動・口・押した時刻 ---------------- */

add("EV-1 行動 photo は写真を得た撮影のときだけ1度（デイリーの「名所を撮る」・導入クエスト）。始めただけ・撮っただけ・3回とも外れでは数えない（V-C06-12・V-G02）", (env) => {
  const K = env.K;
  const b = bandsOf(K, 1);
  const c = ctx({seed: 170});
  const s0 = quiet(env, c);
  s0.daily = {day: env.day.day4(c.now), at: c.now, tasks: [
    task4("photo", `l:${env.ph.landmarks4()[0].plot.id}`, {need: 2})]};
  const a = act(env, s0, {type: "photo.start"}, c);
  need(a.ok && a.s.daily.tasks[0].n === 0, "始めただけでデイリーが動いた");
  const miss = round(env, s0, c, [b[0] + 80, b[0] + 80, b[0] + 80]);
  need(miss.s.daily.tasks[0].n === 0, "3回とも外れてもデイリーに数えた");
  const hit = round(env, miss.s, ctx({seed: 171, now: T0 + H}));
  need(hit.s.daily.tasks[0].n === 1, `写真を得てもデイリーに数えない（${hit.s.daily.tasks[0].n}）`);
  return true;
});

add("LK-1 口が返すもの（読み出し・始める・撮る）に、撮っている名所の id・名前・絵の道・判定の幅・種を含めない。撮れて終えたときにだけ明かす（V-C06-2・V-C06-4）", async (env) => {
  const f = await seedDb(env, [UID.t]);
  const {call, clock} = v4Caller(env, f);
  const bodies = await httpRound(call, clock, "Bearer t");
  const last = bodies.pop();
  const lm = last.got.photo.landmark?.id;
  need(lm && last.got.photo.star > 0, "口から撮れた名所を明かさない");
  const m = env.ph.landmarkOf(lm);
  for (const b of bodies) {
    /* 名指しの依頼・いま撮れるものの一覧・建設中の名所・図鑑は、だれのくらしでも名前を持つ（V-G02-6・VU-31-1）。撮っている
       最中の影がそのどれかは言わない。影と答えの欄だけを見る */
    const txt = JSON.stringify(b, (k, v) => ["asks", "daily", "plots"].includes(k) ? undefined : v);
    for (const bad of [lm, m.plot.name, "bands", "\"seed\"", "\"lm\""]) {
      need(!txt.includes(bad), `撮っているあいだの口の返しに ${bad} が入る`);
    }
  }
  return true;
});

add("TM-1 押した時刻の言い分は、整数の ms で、前の回から 700ms 以上あと、始めてからの時間 + 通信の幅 以内のときだけ受ける。判定の済んだ回を別の時刻で送り直しても、星は変わらない（V-X08-1）", (env) => {
  const c = ctx({seed: 180});
  const a = act(env, quiet(env, c), {type: "photo.start"}, c);
  const cam = view(env, a.s, c).play.cam;
  const t1 = Math.round(tauOf(cam, 1));
  need(env.en.parseAct4({op: newOp(), type: "photo.shoot", i: 0, t: t1 + 0.5}, env.reg) === null, "整数でない時刻を受けた");
  const fut = act(env, a.s, {type: "photo.shoot", i: 0, t: t1}, {...c, now: c.now + t1 - 6000});
  need(!fut.ok && fut.why === "bad-request", `始めてからの時間より先の時刻を受けた（${fut.why}）`);
  const one = shoot(env, a.s, 0, t1, c);
  need(one.ok, `撮れない（${one.why}）`);
  const fast = shoot(env, one.s, 1, t1 + 699, c);
  need(!fast.ok && fast.why === "bad-request", `前の回から 700ms 未満で撮れた（${fast.why}）`);
  const ok2 = shoot(env, one.s, 1, t1 + 700, c);
  need(ok2.ok, `前の回から 700ms で撮れない（${ok2.why}）`);
  const re = shoot(env, one.s, 0, t1 + 1234, c);
  need(re.ok && re.got.shot.already && re.got.shot.star === one.got.shot.star, "送り直しで判定が変わった");
  return true;
});

add("QT-1 1日の枠は始めた1回で数える: 撮る・終えるは game4-act を使わず game4-play（K-63 × 1回の段の呼び出しの上限）で数え、始めるは game4-act。1回の段の呼び出し（3回撮る + 終える）は上限に収まる（V-X08-2・K-63）", async (env) => {
  const f = await seedDb(env, [UID.t]);
  const {call, quota, clock} = v4Caller(env, f);
  await httpRound(call, clock, "Bearer t");
  const used = (kind) => quota.get(`${kind}_${UID.t}`) ?? 0;
  need(used("game4-act") === 1, `始めるのほかに game4-act を使った（${used("game4-act")}）`);
  need(used("game4-play") === SHOTS + 1, `撮る・終えるを game4-play で数えない（${used("game4-play")}）`);
  const ops = env.parts.PARTS.find((p) => p.name === "photo").ops;
  const mark = Object.fromEntries(ops.map((o) => [o.type, !!o.inPlay]));
  need(same(mark, {"photo.start": false, "photo.shoot": true, "photo.finish": true}), `段の呼び出しの印が違う: ${JSON.stringify(mark)}`);
  need(SHOTS + 1 <= env.h4.PLAY_CALLS, `1回の段の呼び出し ${SHOTS + 1} が上限に収まらない`);
  return true;
});

add("ST-1 スタミナに触るのは始めるだけ（stamina: photo）で、撮る・終えるは触らない。名所写真家が開いていなければ、どの操作も locked（V-D03-2）", (env) => {
  const ops = env.parts.PARTS.find((p) => p.name === "photo").ops;
  const mark = Object.fromEntries(ops.map((o) => [o.type, o.stamina ?? null]));
  need(same(mark, {"photo.start": "photo", "photo.shoot": null, "photo.finish": null}), `スタミナの印が違う: ${JSON.stringify(mark)}`);
  const c = ctx({seed: 190});
  const r = round(env, quiet(env, c), c);
  need(r.a.ok && r.f.ok, "撮影を回せない");
  const closed = quiet(env, c, false);
  for (const body of [{type: "photo.start"}, {type: "photo.shoot", i: 0, t: 1000}, {type: "photo.finish"}]) {
    const x = act(env, closed, body, c);
    need(!x.ok && x.why === "locked", `${body.type}: 開いていないのに通した（${x.why}）`);
  }
  return true;
});

add("WD-1 撮る対象は、島の書類（open）で建った名所から引く: 建つ順の頭からでなく、実際に建った名所だけ（口を通して）", async (env) => {
  const f = await seedDb(env, [UID.t], ["river-galleon", "statue-bridge"]);
  const {call, clock} = v4Caller(env, f);
  const m = await call("GET", "/game/v4/me", "Bearer t");
  need(m.body.me.photo.ready && m.body.me.photo.pool === 1, `建った名所から数えない（${m.body.me.photo.pool}）`);
  const bodies = await httpRound(call, clock, "Bearer t");
  const got = bodies[bodies.length - 1].got.photo;
  need(got.landmark?.id === "river-galleon", `建った名所のうち開いたものを撮らない（${got.landmark?.id}）`);
  return true;
});

/* ================================================================ 試算・画面との突き合わせ */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CONTENT = await import(pathToFileURL(join(REPO, "tools/game/v4sim/content.mjs")).href);
const SIM_KS = ["K-12", "K-16", "K-39", "K-40", "K-41", "K-45", "K-46", "K-51", "K-52", "K-53", "K-54", "K-55", "K-79"];

add("SIM-1 判定の秒の幅と当たりの割合は K-40 と試算に一致: ふつうの腕前（ずれ 492ms）で、どのレベルでも1回の当たりは試算の shotStar の p、星 k 以上の割合は starDist を寄せた割合。Lv1 の当たりは 0.61", (env) => {
  const K = env.K;
  const k = KSRC.cloneK();
  for (const id of SIM_KS) need(same(k[id].value, K[id]), `${id} の写しが正本と違う`);
  for (let lv = 1; lv <= K["K-51"].cap; lv++) {
    const w = env.ph.widths4(lv).bands;
    const mine = bandsOf(K, lv);
    const {p, S} = k40(K, lv);
    for (let i = 0; i < 5; i++) {
      need(Math.abs(w[i] - mine[i]) < 0.05, `Lv${lv} 星${i + 1}: 幅 ${w[i].toFixed(2)}ms（見張り ${mine[i].toFixed(2)}ms）`);
      need(Math.abs(within(w[i]) - p * S[i]) < 1e-5, `Lv${lv} 星${i + 1} 以上の割合が K-40 と違う`);
    }
    /* 試算の shotStar の当たり（乱数で数える） */
    const R = SIM.rng(lv);
    let hit = 0;
    const N = 40_000;
    for (let n = 0; n < N; n++) if (SIM.shotStar(k, lv, 0.6, R) > 0) hit += 1;
    need(Math.abs(hit / N - within(w[0])) < 0.012, `Lv${lv}: 試算の当たり ${(hit / N).toFixed(3)} / 幅の当たり ${within(w[0]).toFixed(3)}`);
  }
  need(Math.abs(within(env.ph.widths4(1).bands[0]) - 0.61) < 1e-4, "Lv1 の1回の当たりが 0.61 でない");
  return true;
});

add("SIM-2 撮る対象の式は試算と同じ: 建った数・習熟度ごとに、試算の landmarkPool と同じ名所（建つ順）と重み。名所の並びと希少度は試算の中身（ゲームの表から焼いた `list.gen.mjs`）と同じ（K-39）", (env) => {
  const K = env.K;
  const k = KSRC.cloneK();
  const ms = env.ph.landmarks4();
  need(same(ms.map((m) => [m.plot.id, m.rarity]), CONTENT.LANDMARKS.map((m) => [m.id, m.rarity])),
    "名所の並びか希少度が試算の中身と違う（node tools/game/v4sim/list.mjs --write）");
  for (let built = 0; built <= CONTENT.LANDMARKS.length; built++) {
    for (let lv = 1; lv <= K["K-51"].cap; lv++) {
      const sim = SIM.landmarkPool(k, built, lv).map((x) => [x.m.order, x.w]);
      const impl = env.ph.landmarkPool4({island: ISL, landmarks: built}, lv).map((x) => [x.m.order, x.w]);
      need(same(impl, sim), `建った ${built}・Lv${lv}: ${JSON.stringify(impl)} / 試算 ${JSON.stringify(sim)}`);
    }
  }
  /* 引き方: 重みどおりに出る（Lv4 で8つ全部。普通 6・やや珍しい 3・珍しい 1） */
  const n = {};
  const N = 4000;
  for (let seed = 1; seed <= N; seed++) {
    const c = ctx({seed, uid: `uid-${seed}`});
    const s = quiet(env, c);
    s.xp = {...s.xp, photo: xpFor(K, 4)};
    const a = act(env, s, {type: "photo.start"}, c);
    const r = env.ph.landmarkOf(planIn(a.s).lm).rarity;
    n[r] = (n[r] ?? 0) + 1;
  }
  const W = K["K-39"].weights;
  const tot = 4 * W.common + 3 * W.uncommon + W.rare;
  need(Math.abs(n.rare / N - W.rare / tot) < 0.02 && Math.abs(n.common / N - 4 * W.common / tot) < 0.03,
    `希少度の出方が重みと違う: ${JSON.stringify(n)}`);
  return true;
});

add("SIM-3 経験値・習熟度・売値の式は試算と同じ: 試算の doPhoto の経験値（K-41・K-55）、hobbyLevel、写真素材の directSale。全部の名所×全星で、売店の値は編集の報酬より安い（V-B07-2）", (env) => {
  const K = env.K;
  const k = KSRC.cloneK();
  const x = k["K-41"].value;
  for (let star = 1; star <= K["K-53"]; star++) {
    need(env.ph.photoXp(star, false) === x.base + x.perStar * (star - 1) &&
      env.ph.photoXp(star, true) === x.base + x.perStar * (star - 1) + k["K-55"].value, `星${star} の経験値が試算と違う`);
    for (const m of env.ph.landmarks4()) {
      need(env.sh.mediaPrice(`f:${m.plot.id}:${star}`) === SIM.directSale(k, "photo", star, m.rarity),
        `${m.plot.id} 星${star}: 売値が試算の directSale と違う`);
      need(env.sh.mediaPrice(`f:${m.plot.id}:${star}`) < SIM.editReward(k, "photo", star, m.rarity),
        `${m.plot.id} 星${star}: 売店で売るほうが、編集に回すより高い`);
    }
  }
  for (let xp = 0; xp <= 12_000; xp += 13) {
    need(env.ph.photoLevel({xp: {photo: xp}}) === SIM.hobbyLevel(k, xp), `経験値 ${xp} の習熟度が試算と違う`);
  }
  for (let lv = 1; lv <= K["K-51"].cap + 2; lv++) {
    need(env.ph.widths4(lv).bands.length === 5 && capOf(K, lv) === SIM.starCap(k, lv), `Lv${lv} の星の上限が試算と違う`);
  }
  return true;
});

add("CAM 画面の枠の通り道（photoCam.ts）はサーバーと同じ値で、判定の時刻と見た目が合う: 通り過ぎの時刻に枠の真ん中は対象の上（手ぶれの幅の中）、当たりの縁では枠と対象の離れが 0.9、星の段の内側ほど近い", (env) => {
  const K = env.K;
  for (let seed = 1; seed <= 60; seed++) {
    const lv = 1 + (seed % K["K-51"].cap);
    const c = ctx({seed});
    const s = quiet(env, c);
    s.xp = {...s.xp, photo: xpFor(K, lv)};
    const a = act(env, s, {type: "photo.start"}, c);
    const v = view(env, a.s, c);
    const cam = v.play.cam;
    const look = v.look;
    const bands = planIn(a.s).w.bands;
    for (let t = 0; t < 30_000; t += 37) {
      const p = SITE_CAM.camAt(cam, look, t);
      const q = env.ph.camAt(cam, t);
      need(Math.abs(p.x - q.x) < 1e-12 && Math.abs(p.y - q.y) < 1e-12, `種${seed} t=${t}: 画面の枠とサーバーの枠が違う`);
    }
    const jit = 2 * look.jitter * Math.SQRT2 + 1e-9;
    for (let kk = 0; kk < 6; kk++) {
      const tau = tauOf(cam, kk);
      need(Math.abs(env.ph.passAt(cam, tau + 1) - tau) < 1e-6 && Math.abs(env.ph.passAt(cam, tau - 1) - tau) < 1e-6,
        `種${seed}: 判定の通り過ぎと見張りの通り過ぎが違う`);
      need(SITE_CAM.fitDist(cam, look, tau) <= jit, `種${seed}: 通り過ぎで枠が対象の上にない`);
      for (const sg of [-1, 1]) {
        const edge = SITE_CAM.fitDist(cam, look, tau + sg * bands[0]);
        need(Math.abs(edge - 0.9) <= jit, `種${seed}: 当たりの縁の離れが 0.9 でない（${edge.toFixed(3)}）`);
        let last = edge;
        for (let i = 1; i < 5; i++) {
          const d = SITE_CAM.fitDist(cam, look, tau + sg * bands[i]);
          need(d <= last + jit, `種${seed}: 星の段の内側ほど近くならない`);
          last = d;
        }
      }
    }
  }
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const M = (...xs) => {
  const out = {};
  for (const x of xs) for (const [k, v] of Object.entries(x)) out[k] = [...(out[k] ?? []), ...v];
  return out;
};
const breaks = {
  "ph-choose": {why: "始めるの本文で、撮る対象を選べる",
    patches: B("game/v4/parts/photo", "{ shade: i } : null;", "{ shade: b.lm ? 1 : i } : null;"),
    red: ["PH-1"]},
  "ph-zero": {why: "島で建った名所を見ず、全部の名所から引く（名所が0でも始められる）",
    patches: M(B("game/v4/photo", "if (!((_a = s.play) === null || _a === void 0 ? void 0 : _a.photo) && !builtOf(world).length)\n        return { why: \"no-landmark\" };", ""),
      B("game/v4/photo", "const pool = landmarkPool4(world, lv, unveiledOf4(s, world));", "const pool = landmarkPool4(Object.assign({}, world, { built: undefined, landmarks: 99 }), lv);")),
    red: ["PH-2", "PH-6", "PH-7", "WD-1"]},
  "ph-unlock": {why: "習熟度で開く名所（K-39 の unlockLvStep）を見ない",
    patches: B("game/v4/photo", ".filter((m) => lv >= unlockLv(m.order))", ""),
    red: ["PH-2", "PH-6", "SIM-2", "WD-1"]},
  "ph-leak": {why: "撮っているあいだの画面に、撮る対象の名所を返す",
    patches: B("game/v4/photo", "size: plan.size,\n", "size: plan.size, lm: plan.lm,\n"),
    red: ["PH-2", "LK-1"]},
  "ph-shots": {why: "2回撮っただけで終えられる",
    patches: B("game/v4/photo", "if (p.steps.length < exports.SHOTS4)", "if (p.steps.length < 2)"),
    red: ["PH-3"]},
  "ph-reveal": {why: "3回とも外れても、撮った名所を明かす",
    patches: B("game/v4/photo", "return { star: 0, item: null, xp: 0, first: false, landmark: null };",
      "return { star: 0, item: null, xp: 0, first: false, landmark: m ? landmarkView(m) : null };"),
    red: ["PH-4"]},
  "ph-last": {why: "3回のいちばん良い星でなく、最後の回の星を採る",
    patches: B("game/v4/photo", "Math.max(0, ...p.steps.map((x) => Number(x.judge) || 0))",
      "Math.max(0, Number(p.steps[p.steps.length - 1].judge) || 0)"),
    red: ["PH-4", "PH-10", "PH-12"]},
  "ph-cap": {why: "星を習熟度の上限で頭打ちにしない",
    patches: B("game/v4/photo", "return Math.min(star, cap);", "return star;"),
    red: ["PH-5", "PH-8"]},
  "ph-slow": {why: "習熟度が上がってもカメラを遅くしない",
    patches: B("game/v4/photo", "return c.cameraSpeed * way * Math.max(k_gen_1.K[\"K-79\"].minRate, 1 - c.cameraSlowPerLevel * (Math.max(1, lv) - 1));",
      "return c.cameraSpeed * way;"),
    red: ["PH-6"]},
  "ph-hard": {why: "珍しい名所ほど、判定の幅を狭める",
    patches: B("game/v4/photo", "cap: (0, quality_1.starCap)(lv), cam, w: widths4(lv, look.far) };",
      "cap: (0, quality_1.starCap)(lv), cam, w: landmarkOf(mine.lm).rarity === \"rare\" ? { bands: widths4(lv, look.far).bands.map((x) => x / 2) } : widths4(lv, look.far) };"),
    red: ["PH-7"]},
  "ph-newer": {why: "名所の希少度を建つ順に上げる（新しい名所が上位互換）",
    patches: B("game/v4/photo", "rarity: exports.LANDMARK_RARITY4[order % exports.LANDMARK_RARITY4.length]",
      "rarity: order < 3 ? \"common\" : order < 6 ? \"uncommon\" : \"rare\""),
    red: ["PH-9", "SH-6", "SIM-2"]},
  "ph-dexbest": {why: "図鑑の最高品質を、いまの星で上書きする",
    /* 図鑑と最高品質の入口は book.ts の1本（段10。#1771） */
    patches: B("game/v4/book", "if (star > was)", "if (star !== was)"),
    red: ["PH-10"]},
  "ph-census": {why: "写真素材の鍵を、Ver.4 の一覧で読めない鍵にする",
    patches: B("game/v4/catalog", "if (kind === \"d\" || kind === \"v\" || kind === \"f\") {", "if (kind === \"d\" || kind === \"v\") {"),
    red: ["PH-10"]},
  "ph-sell": {why: "写真素材を売店で買い取らない",
    patches: B("game/v4/parts/cook", "return key.startsWith(\"v:\") || key.startsWith(\"f:\");", "return key.startsWith(\"v:\");"),
    red: ["PH-10"]},
  "ph-card": {why: "あやと島カードの写真があっても、建った姿の絵を使う",
    patches: B("game/v4/photo", "const card = exports.PHOTO_CARD4[m.plot.id];", "const card = undefined;"),
    red: ["PH-11"]},
  "ph-xpmiss": {why: "3回とも外れた機会にも経験値を入れる",
    patches: B("game/v4/photo", "if (star <= 0 || !m) {\n        return",
      "if (star <= 0 || !m) {\n        (0, mastery_1.gainHobbyXp)(s, \"photo\", photoXp(1, false));\n        return"),
    red: ["PH-4", "PH-12"]},
  "ph-first": {why: "初めての名所に K-55 を足さない",
    patches: B("game/v4/photo", "return x.base + x.perStar * (star - 1) + (first ? (0, mastery_1.dexBonus)() : 0);",
      "return x.base + x.perStar * (star - 1);"),
    red: ["PH-12", "SIM-3"]},
  "sh-few": {why: "影を、残りの機会の数だけしか出さない",
    patches: B("game/v4/photo", ".filter((x) => x.i !== busy) : [],", ".filter((x) => x.i !== busy).slice(0, st.free) : [],"),
    red: ["SH-1", "SH-3"]},
  "sh-tell": {why: "影に、名所の希少度を添えて返す",
    patches: B("game/v4/photo", "n: x.n, size: Math", "n: x.n, rarity: rare, size: Math"),
    red: ["SH-1"]},
  "sh-other": {why: "選んだ影でなく、いちばん先の影を撮る",
    patches: B("game/v4/photo", "const mine = shades[shade];", "const mine = shades[shade] && shades[0];"),
    red: ["SH-2"]},
  "sh-time": {why: "読むたびに、影を全部引き直す",
    patches: M(B("game/v4/photo", "if (cur && can.has(String(cur.lm)))", "if (false)"),
      B("game/v4/photo", "|${i}|${n}`;", "|${i}|${n}|${globalThis.q = (globalThis.q ?? 0) + 1}`;")),
    red: ["PH-1", "SH-2", "SH-3"]},
  "sh-stay": {why: "撮り終えても、同じ影が残る",
    patches: B("game/v4/photo", "    nextShade(s, world,", "    if (false) nextShade(s, world,"),
    red: ["SH-3", "SH-6"]},
  "sh-none": {why: "無い番号の影でも、いちばん先の影で始める",
    patches: B("game/v4/photo", "const mine = shades[shade];", "const mine = shades[shade] || shades[0];"),
    red: ["SH-4"]},
  "sh-form": {why: "1つしか無い型も、そのままの形で見せる",
    patches: B("game/v4/photo", "alike > 1 || pool", "alike > 0 || pool"),
    red: ["SH-5"]},
  "sh-far": {why: "選んだ影の遠さを、撮影に入れない（どれを選んでも同じ）",
    patches: B("game/v4/photo", "w: widths4(lv, look.far) }", "w: widths4(lv) }"),
    red: ["SH-7"]},
  "sh-light": {why: "選んだ影の光を残さない（どの影を選んでも、手元に残るものが同じ）",
    patches: B("game/v4/photo", "if (light && !shotLights4(s, m.plot.id).includes(light)) {", "if (false) {"),
    red: ["SH-8"]},
  "ph-redraw": {why: "続きから戻ると、1回を作り直す（撮る対象を引き直す）",
    patches: B("game/v4/photo", "return (0, stamina_1.beginPaid)(s, \"photo\", \"photo\", now, () => {",
      "(0, play_1.endPlay)(s, \"photo\"); return (0, stamina_1.beginPaid)(s, \"photo\", \"photo\", now, () => {"),
    red: ["PH-13"]},
  "ch-ms": {why: "撮影の機会が戻るまでの時間を K-16 の倍にする",
    patches: B("game/v4/cooldown", "if (system === \"shot\")\n        return k_gen_1.K[\"K-16\"].recoverMin * MIN;",
      "if (system === \"shot\")\n        return k_gen_1.K[\"K-16\"].recoverMin * MIN * 2;"),
    red: ["SH-1", "CH-1", "CH-3", "CH-4"]},
  "ch-free": {why: "撮り始めても機会を使わない",
    patches: B("game/v4/photo", "chance = (_b = (0, cooldown_1.takeFromMap)(shots, size, ms, now)) !== null && _b !== void 0 ? _b : \"\";",
      "chance = \"\";"),
    red: ["CH-1", "CH-2", "CH-4", "CH-5"]},
  "ch-none": {why: "空いた機会が無くても撮り始められる",
    patches: B("game/v4/photo", "if ((0, cooldown_1.mapState)(shotsOf(s, world.island), size, ms, now).free <= 0) {\n            return { why: \"no-chance\" };\n        }", ""),
    red: ["CH-3", "CH-5"]},
  "ch-guide": {why: "なにこれオーディオガイドが効いていても、機会を減らす",
    patches: B("game/v4/photo", "if (!(0, buff_1.spendBuff)(s, \"nanikore\")) {", "if (true) {"),
    red: ["CH-5"]},
  "ev-miss": {why: "3回とも外れた撮影でも、行動 photo を出す",
    patches: B("game/v4/parts/photo", "r.star > 0 && r.landmark ?\n                [{ ev: \"photo\", on: `l:${r.landmark.id}` }] : []", "[{ ev: \"photo\", on: \"l:white-stairs\" }]"),
    red: ["EV-1"]},
  "tm-freeze": {why: "撮ったあとの間（700ms）を見ない",
    patches: B("game/v4/photo", "if (prev !== null && !(t >= prev + k_gen_1.K[\"K-79\"].freezeMs)) {", "if (false) {"),
    red: ["TM-1"]},
  "tm-future": {why: "始めてからの時間より先の時刻も受ける",
    patches: B("game/v4/photo", "if (t > now - p.startedAt + k_gen_1.K[\"K-79\"].netMs)", "if (false)"),
    red: ["TM-1"]},
  "qt-photo": {why: "撮るを、始める呼び出しと同じ game4-act の枠で数える",
    patches: B("game/v4/parts/photo", "type: \"photo.shoot\",\n    hobby: \"photo\",\n    inPlay: true,", "type: \"photo.shoot\",\n    hobby: \"photo\","),
    red: ["QT-1"]},
  "st-mark": {why: "撮るにも、スタミナに触る印を付ける",
    patches: B("game/v4/parts/photo", "type: \"photo.shoot\",\n    hobby: \"photo\",\n    inPlay: true,",
      "type: \"photo.shoot\",\n    hobby: \"photo\",\n    stamina: \"photo\",\n    inPlay: true,"),
    red: ["ST-1"]},
  "sim-sd": {why: "判定の幅のもとの腕前のずれを 492ms から 400ms にする",
    patches: B("game/v4/k.gen", "\"skillSdMs\": 492,", "\"skillSdMs\": 400,"),
    red: ["PH-5", "PH-8", "PH-10", "PH-12", "SIM-1"]},
  "sim-up": {why: "習熟度で高い星へ寄せない（highPerLevel を読まない）",
    patches: B("game/v4/photo", "const up = c.highPerLevel * (Math.max(1, lv) - 1);", "const up = 0;"),
    red: ["PH-5", "PH-8", "PH-10", "SIM-1"]},
  "cam-pass": {why: "判定の通り過ぎを、いちばん近い通り過ぎでなく、ひとつ前の通り過ぎにする",
    patches: B("game/v4/photo", "const k = Math.max(0, Math.round((s - c.first) / c.period));",
      "const k = Math.max(0, Math.floor((s - c.first) / c.period));"),
    red: ["PH-5", "PH-8", "CAM"]},
  "cam-edge": {why: "通り過ぎの周期を、当たりの縁で離れが 0.9 になる長さにしない（asin を使わない）",
    patches: B("game/v4/photo", "return Math.PI * half /\n        Math.asin(Math.min(1, k_gen_1.K[\"K-79\"].hitR / (2 * k_gen_1.K[\"K-79\"].swing)));",
      "return Math.PI * half / (k_gen_1.K[\"K-79\"].hitR / 2);"),
    red: ["CAM"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`PH-1` など）で書き、ここで確かめの名前に直す */
const legName = (leg) => {
  const c = checks.find((x) => x.name.startsWith(`${leg} `));
  if (!c) blind(`対照の狙いの足が無い: ${leg}`);
  return c.name;
};
for (const b of Object.values(breaks)) b.red = b.red.map(legName);
/* どの足にも、赤くする対照が1本ある */
if (!process.env.BREAK && !process.env.PHOTO_SURVEY) {
  for (const c of checks) {
    if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
  }
}

await runAll({
  title: "島のくらし Ver.4 の名所写真家（段7）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
