/**
 * **付箋の返信の名義（あやと／あやと島案内鳥）が、口で正しく持たれ、あやとの札でしか書けないか。**
 *
 *   node functions/selftest/sticky_guide_selftest.mjs
 *
 * 終了コード 0=通った / 1=抜けたものがある / 2=確かめられなかった。
 *
 * ## なぜ要るか（決定の記録 0104）
 *
 * 運営が毎日、島のゲームあての付箋を見回って返す（`.claude/skills/sticky-triage/SKILL.md`）。その返信を
 * **あやとの名で出さない**ために、返信に名義（`replyAs`）を持たせた。壊れかたは3つあって、どれも画面では気づきにくい:
 *
 * | 壊れかた | 起きること |
 * | --- | --- |
 * | 名義の無い既存の返信が案内鳥になる | あやとが書いた何百枚の返信が、ある日いっせいに運営の名に変わる |
 * | 机から書き直しても案内鳥のまま | あやとが書いた字が、運営の名で出る |
 * | 返信の口の関所が外れる | 誰でも「あやと島案内鳥」を名乗って公開の板に書ける |
 *
 * ## 見ているもの
 *
 *  0. **通るものが通る**: あやとの札で `as: "guide"` を付けて返すと 200、返りと書類に名義が立つ
 *  1. **公開の一覧**で、案内鳥の1枚は `replyAs: "guide"`、名義の無い既存の返信は名義なし（＝あやと）
 *  2. **机から書き直す**（`as` なし）と名義が消える。**取り消す**（空）と名義も消える
 *  3. **知らない名義の字**は `400 bad as` で、書き込み0
 *  4. **あやと以外**（合言葉なし・視聴者さん）は `as: "guide"` でも 403 で、書き込み0
 *  5. 書類に変な名義が入っていても一覧は返さない（返信の無い1枚・知らない字）
 *  6. 書いた本人の一覧（`?mine=1`）にも名義が届く（じぶんの付箋の面が「あやと島案内鳥から」と出せる）
 *  7. **対照**: 守りを1つずつ外した写し（`STICKY_BREAK=`。下の `BREAKS` と `DRILLS`）で自分をもう一度回し、
 *     **狙った足だけが**赤くなるかを見る
 *
 * 画面が名義を「あやと島案内鳥」と出すことは `site/selftest/replyname_selftest.mjs` が見る。
 *
 * ## 視聴者さんの素性は1文字も出てこない
 *
 * 出てくるのは仕込んだ `uid-hito` `uid-boss` と、こちらが書いた宛先の字だけ。
 */

import {execFileSync, spawnSync} from "node:child_process";
import {existsSync, readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const REPO = join(FUNCTIONS, "..");
const LIB = process.env.STICKY_LIB_DIR || join(FUNCTIONS, "lib");
const BUILD = !process.env.STICKY_LIB_DIR;
const SELF = fileURLToPath(import.meta.url);
/** 外す守り（7 の対照の子だけが持つ）。親では空 */
const BREAK = process.env.STICKY_BREAK ?? "";

/**
 * `STICKY_BREAK=` → `lib/islandApi.js` のどこをどう外すか。[探す字, 置き換える字]
 *
 * - `noguard`: 返信の口があやとの札を見ない（**誰でも案内鳥の名で返せる写し**）
 * - `anyas`: 名義の字を選ばない（知らない字でも 200 で書く）
 * - `nodrop`: 机から書き直しても、前の案内鳥の印が残る
 * - `allguide`: 一覧が、どの返信も案内鳥の名で返す（**名義の無い既存の返信まで案内鳥になる写し**）
 */
const BREAKS = {
  noguard: [[
    "if (method === \"POST\" && replyMatch) {\n            const uid = await ownerUid(req.headers.authorization);\n            if (!uid) {",
    "if (method === \"POST\" && replyMatch) {\n            const uid = (await ownerUid(req.headers.authorization)) || \"uid-hito\";\n            if (false) {",
  ]],
  anyas: [["if (as !== \"\" && as !== REPLY_AS_GUIDE) {", "if (false) {"]],
  nodrop: [[
    "replyAs: as === REPLY_AS_GUIDE ?\n                        REPLY_AS_GUIDE :\n                        admin.firestore.FieldValue.delete(),",
    "...(as === REPLY_AS_GUIDE ? {replyAs: REPLY_AS_GUIDE} : {}),",
  ]],
  allguide: [["replyAs: reply && v.replyAs === REPLY_AS_GUIDE ? REPLY_AS_GUIDE : undefined,", "replyAs: reply ? REPLY_AS_GUIDE : undefined,"]],
};
if (BREAK && !BREAKS[BREAK]) {
  console.error(`確かめられません: 知らない STICKY_BREAK: ${BREAK}`);
  process.exit(2);
}
/** 当たった細工の数。**当たらなかった細工を、黙って見逃さない** */
let broke = 0;

/** 確かめられない。**本物の数字を1つも出さずに落ちる**（§15）。 */
function nothing(why) {
  console.error(`確かめられません: ${why}`);
  process.exit(2);
}

let bad = 0;
let ok = 0;

/**
 * 1件の確かめ。
 * @param {string} name 何を見ているか
 * @param {boolean} good 通ったか
 * @param {string} [why] 落ちたときに出す中身
 */
function check(name, good, why = "") {
  if (good) {
    ok += 1;
    console.log(`  ok   ${name}`);
    return;
  }
  bad += 1;
  console.log(`  NG   ${name}${why ? ` — ${why}` : ""}`);
}

/* ---------------- 偽の Firestore ----------------
   **引く側も動かす。** `sticky_shut_selftest.mjs` の写しは一覧を空で
   返すが、こちらは「数える」ところを見るので、入れたものが出てこないと
   何も確かめられない。 */

/** 書類の中身。`<コレクション>/<書類ID>` -> object */
const STORE = new Map();
let seq = 0;

const merge = (cur, data) => {
  const out = {...(cur ?? {})};
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === "object" && v.__delete) delete out[k];
    else out[k] = v;
  }
  return out;
};

function snapOf(key, id) {
  const v = STORE.get(key);
  return {
    id,
    exists: v !== undefined,
    data: () => v,
    get: (f) => (v ?? {})[f],
  };
}

function refOf(col, id) {
  const key = `${col}/${id}`;
  return {
    id,
    _key: key,
    get: async () => snapOf(key, id),
    set: async (data, opts) => {
      STORE.set(key, opts?.merge ? merge(STORE.get(key), data) : data);
    },
    update: async (data) => {
      STORE.set(key, merge(STORE.get(key), data));
    },
    delete: async () => {
      STORE.delete(key);
    },
  };
}

/**
 * 引く側。**`orderBy("createdAt","desc")` と `limit` と `where` を本当に効かせる。**
 * @param {string} name コレクション名
 * @param {object} [plan] いまの絞り・並び
 * @return {object} query のふり
 */
function query(name, plan = {wheres: [], desc: false, cap: 1000}) {
  const q = {
    _name: name,
    where: (f, op, v) => query(name, {...plan, wheres: [...plan.wheres, [f, op, v]]}),
    orderBy: (f, dir) => query(name, {...plan, desc: f === "createdAt" && dir === "desc"}),
    limit: (n) => query(name, {...plan, cap: n}),
    startAfter: () => q,
    get: async () => {
      let docs = [...STORE.keys()]
        .filter((k) => k.startsWith(`${name}/`))
        .map((k) => snapOf(k, k.slice(name.length + 1)));
      for (const [f, op, v] of plan.wheres) {
        if (op !== "==") nothing(`偽の Firestore が知らない比べかた: ${op}`);
        docs = docs.filter((d) => d.get(f) === v);
      }
      docs.sort((a, b) => (Number(b.get("createdAt")) || 0) - (Number(a.get("createdAt")) || 0));
      if (!plan.desc) docs.reverse();
      docs = docs.slice(0, plan.cap);
      return {empty: docs.length === 0, size: docs.length, docs, forEach: (f) => docs.forEach(f)};
    },
  };
  return q;
}

function collection(name) {
  return {
    _name: name,
    doc: (id) => refOf(name, id ?? `d${String(++seq).padStart(19, "0")}`),
    add: async (data) => {
      const ref = refOf(name, `d${String(++seq).padStart(19, "0")}`);
      await ref.set(data);
      return ref;
    },
    where: (...a) => query(name).where(...a),
    orderBy: (...a) => query(name).orderBy(...a),
    limit: (...a) => query(name).limit(...a),
    get: async () => query(name).get(),
  };
}

const DB = {
  collection,
  runTransaction: async (fn) =>
    fn({
      get: async (ref) => snapOf(ref._key, ref.id),
      set: (ref, data, opts) =>
        STORE.set(ref._key, opts?.merge ? merge(STORE.get(ref._key), data) : data),
      update: (ref, data) => STORE.set(ref._key, merge(STORE.get(ref._key), data)),
      delete: (ref) => STORE.delete(ref._key),
    }),
  getAll: async (...refs) => refs.map((r) => snapOf(r._key, r.id)),
};

/* ---------------- 偽の合言葉 ----------------
   `Bearer hito` が視聴者さん、`Bearer boss` があやと。 */

const TOKENS = {hito: "uid-hito", boss: "uid-boss"};
const auth = () => ({
  verifyIdToken: async (t) => {
    const uid = TOKENS[t];
    if (!uid) throw new Error("bad token");
    return {uid, name: ""};
  },
});

const admin = {
  apps: [],
  initializeApp: () => admin.apps.push({}),
  firestore: Object.assign(() => DB, {
    FieldValue: {delete: () => ({__delete: true}), serverTimestamp: () => 0},
    FieldPath: {documentId: () => "__name__"},
    Timestamp: {now: () => ({toMillis: () => 0})},
  }),
  storage: () => ({bucket: () => ({file: () => ({save: async () => {}, delete: async () => {}})})}),
  auth,
};

const functions = {logger: {warn: () => {}, info: () => {}, error: () => {}}};

/* ---------------- lib/*.js を、偽の admin で読み込む ---------------- */

if (BUILD) {
  console.log("# tsc を回して、いまの src から読み込む");
  // -b: src が lib より新しいときだけ書き出す（src を変えれば作り直し、型の誤りでは今までどおり落ちる）。
  // Selftests では functions/selftest の見張りが同じ src から同じ lib を1本ずつ作り直していて、1本 10秒がほぼそれだった
  execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"], {cwd: FUNCTIONS});
} else {
  console.log(`# 差し替えた lib で回す: ${LIB}`);
}
if (!existsSync(join(LIB, "islandApi.js"))) {
  nothing(`${join(LIB, "islandApi.js")} が無い`);
}

const nodeRequire = createRequire(import.meta.url);
const loaded = new Map();

function load(name) {
  if (loaded.has(name)) return loaded.get(name);
  const file = join(LIB, `${name}.js`);
  let src = readFileSync(file, "utf8");
  if (name === "islandApi") {
    for (const [from, to] of BREAKS[BREAK] ?? []) {
      if (!src.includes(from)) nothing(`STICKY_BREAK=${BREAK} が lib/islandApi.js に当たらなかった`);
      src = src.split(from).join(to);
      broke += 1;
    }
  }
  const mod = {exports: {}};
  loaded.set(name, mod.exports);
  const req = (id) => {
    if (id === "firebase-admin") return admin;
    if (id === "firebase-functions") return functions;
    if (id.startsWith("./")) return load(id.slice(2));
    return nodeRequire(id);
  };
  new Function("require", "exports", "module", "__filename", "__dirname", src)(
    req, mod.exports, mod, file, dirname(file),
  );
  loaded.set(name, mod.exports);
  return mod.exports;
}

const api = load("islandApi");
if (BREAK && broke !== BREAKS[BREAK].length) {
  nothing(`STICKY_BREAK=${BREAK} の細工が ${broke}/${BREAKS[BREAK].length} しか当たらなかった`);
}
if (typeof api.islandApi !== "function") {
  nothing("lib/islandApi.js から islandApi を取り出せなかった");
}

/**
 * 口を1回叩く。
 * @param {string} method GET / POST
 * @param {string} path パス（`?` 付きでよい）
 * @param {object} [body] 送る中身
 * @param {string} [token] `hito` か `boss`
 * @return {Promise<object>} 状態と返り
 */
function call(method, path, body, token) {
  const [p, qs] = path.split("?");
  const query = Object.fromEntries(new URLSearchParams(qs ?? ""));
  return new Promise((done) => {
    let code = 200;
    const res = {
      on: () => res,
      status: (c) => {
        code = c;
        return res;
      },
      set: () => res,
      setHeader: () => res,
      getHeader: () => undefined,
      json: (o) => done({code, body: o}),
      send: (o) => done({code, body: o}),
      end: () => done({code, body: null}),
    };
    api.islandApi(
      {
        method,
        path: `/island-api${p}`,
        query,
        headers: token ? {authorization: `Bearer ${token}`} : {},
        body: body ?? {},
      },
      res,
    );
  });
}

/** あやとを admin にしておく（`ownerUid` が見る場所） */
STORE.set("islandUsers/uid-boss", {admin: true});

/** 表に無い＝いつでも書ける宛先。島の表のどれでもない字にする */
const DEST = "selftest-guide-dest";

/**
 * 付箋を1枚、入れ物に直に置く（名義の無い既存の返信は口からは作れないので、形だけこしらえる）。
 * @param {string} id 書類ID
 * @param {object} v 中身
 */
function put(id, v) {
  STORE.set(`islandNotes/${id}`, {
    theme: DEST,
    text: "ここを直してほしい",
    hearts: 0,
    byOwner: false,
    hidden: false,
    archived: false,
    cid: "11111111-2222-4333-8444-555555555555",
    uid: "uid-hito",
    createdAt: 1_760_000_000_000 + (Number(id.slice(-3)) || 0),
    ...v,
  });
}

const G = "dguide0000000000001"; // 案内鳥で返す1枚
const OLD = "dguide0000000000002"; // 名義の無い既存の返信（あやと）
const BARE = "dguide0000000000003"; // 返信の無い1枚に、名義の字だけ入っている
const ODD = "dguide0000000000004"; // 返信はあるが、名義が知らない字
const FREE = "dguide0000000000005"; // 断る側で使う、返信の無い1枚
put(G, {});
put(OLD, {reply: "ありがとう", repliedAt: 1_760_000_100_000, repliedBy: "uid-boss"});
put(BARE, {replyAs: "guide"});
put(ODD, {reply: "見ました", repliedAt: 1_760_000_100_000, replyAs: "claude"});
put(FREE, {});

/** 一覧から1枚 */
async function board() {
  const r = await call("GET", `/stickies?theme=${DEST}&limit=200`);
  if (r.code !== 200 || !Array.isArray(r.body?.notes)) nothing(`公開の一覧が引けない（code=${r.code}）`);
  return new Map(r.body.notes.map((n) => [n.id, n]));
}

/** 7 の対照が名前で拾う足。**同じ字を2か所に書かない** */
const LEG = {
  okCode: "0: あやとの札で案内鳥の名で返すと 200",
  okBody: "0: 返りに名義が立つ",
  okDoc: "0: 書類に名義が立つ",
  boardGuide: "1: 公開の一覧で、案内鳥の1枚は名義つき",
  boardOld: "1: 名義の無い既存の返信は、一覧でも名義なし（あやと）",
  rewrite: "2: 机から書き直すと、名義が消える（一覧）",
  rewriteDoc: "2: 机から書き直すと、書類からも名義の欄が消える",
  clear: "2: 取り消すと、名義も消える",
  badAs: "3: 知らない名義の字は 400 bad as",
  badAsZero: "3: 知らない名義の字では1文字も書かない",
  anon403: "4: 合言葉なしは 403",
  hito403: "4: 視聴者さんの合言葉は 403",
  denyZero: "4: 断ったあと、書類は1文字も変わらない",
  bare: "5: 返信の無い1枚は、名義の字があっても名義を返さない",
  odd: "5: 知らない名義の字は返さない（あやととして出る）",
  mine: "6: 書いた本人の一覧にも名義が届く",
};

/* ---- 0. 通るものが通る ---- */
console.log("\n## 0. あやとの札で、案内鳥の名で返せる");
{
  const r = await call("POST", `/stickies/${G}/reply`, {text: "直しました。また遊んでくださいね。", as: "guide"}, "boss");
  check(LEG.okCode, r.code === 200, `code=${r.code} ${JSON.stringify(r.body)}`);
  check(LEG.okBody, r.body?.replyAs === "guide", JSON.stringify(r.body));
  check(LEG.okDoc, STORE.get(`islandNotes/${G}`)?.replyAs === "guide", JSON.stringify(STORE.get(`islandNotes/${G}`)?.replyAs));
}

/* ---- 1. 公開の一覧 ---- */
console.log("\n## 1. 公開の一覧: 案内鳥は名義つき、既存の返信は名義なし");
{
  const b = await board();
  check(LEG.boardGuide, b.get(G)?.replyAs === "guide" && !!b.get(G)?.reply, JSON.stringify(b.get(G)));
  check(LEG.boardOld, !!b.get(OLD)?.reply && b.get(OLD)?.replyAs === undefined, JSON.stringify(b.get(OLD)));
}

/* ---- 5. 書類に変な名義 ---- */
console.log("\n## 5. 書類に変な名義が入っていても返さない");
{
  const b = await board();
  check(LEG.bare, b.has(BARE) && b.get(BARE)?.replyAs === undefined, JSON.stringify(b.get(BARE)));
  check(LEG.odd, b.has(ODD) && b.get(ODD)?.replyAs === undefined, JSON.stringify(b.get(ODD)));
}

/* ---- 6. 書いた本人の一覧 ---- */
console.log("\n## 6. 書いた本人の一覧（?mine=1）");
{
  const r = await call("GET", "/stickies?mine=1", null, "hito");
  const n = (r.body?.notes ?? []).find((x) => x.id === G);
  check(LEG.mine, r.code === 200 && n?.replyAs === "guide", `code=${r.code} ${JSON.stringify(n)}`);
}

/* ---- 3. 知らない名義の字 ---- */
console.log("\n## 3. 知らない名義の字は断る");
{
  const before = JSON.stringify(STORE.get(`islandNotes/${FREE}`));
  const r = await call("POST", `/stickies/${FREE}/reply`, {text: "こんにちは", as: "claude"}, "boss");
  check(LEG.badAs, r.code === 400 && r.body?.error === "bad as", `code=${r.code} ${JSON.stringify(r.body)}`);
  check(LEG.badAsZero, JSON.stringify(STORE.get(`islandNotes/${FREE}`)) === before, "書類が変わった");
}

/* ---- 4. あやと以外は書けない ---- */
console.log("\n## 4. あやと以外は、案内鳥の名でも返せない");
{
  const before = JSON.stringify(STORE.get(`islandNotes/${FREE}`));
  const a = await call("POST", `/stickies/${FREE}/reply`, {text: "案内鳥です", as: "guide"});
  check(LEG.anon403, a.code === 403, `code=${a.code}`);
  const h = await call("POST", `/stickies/${FREE}/reply`, {text: "案内鳥です", as: "guide"}, "hito");
  check(LEG.hito403, h.code === 403, `code=${h.code}`);
  check(LEG.denyZero, JSON.stringify(STORE.get(`islandNotes/${FREE}`)) === before, "書類が変わった");
}

/* ---- 2. 書き直す・取り消す ---- */
console.log("\n## 2. 机から書き直すとあやとの名に戻り、取り消すと名義も消える");
{
  await call("POST", `/stickies/${G}/reply`, {text: "あやとです。ありがとう！"}, "boss");
  const b = await board();
  check(LEG.rewrite, b.get(G)?.reply === "あやとです。ありがとう！" && b.get(G)?.replyAs === undefined, JSON.stringify(b.get(G)));
  check(LEG.rewriteDoc, !("replyAs" in (STORE.get(`islandNotes/${G}`) ?? {})), JSON.stringify(STORE.get(`islandNotes/${G}`)));
  await call("POST", `/stickies/${G}/reply`, {text: "また直しました", as: "guide"}, "boss");
  await call("POST", `/stickies/${G}/reply`, {text: ""}, "boss");
  const doc = STORE.get(`islandNotes/${G}`) ?? {};
  check(LEG.clear, !("reply" in doc) && !("replyAs" in doc), JSON.stringify(doc));
}

/* ---- 7. 対照 ---- */
/** 写しごとに、赤くなるはずの足。**ほかの足は緑のまま**でなければならない */
const DRILLS = {
  noguard: [LEG.anon403, LEG.hito403, LEG.denyZero],
  anyas: [LEG.badAs, LEG.badAsZero],
  nodrop: [LEG.rewrite, LEG.rewriteDoc],
  allguide: [LEG.boardOld, LEG.odd, LEG.rewrite],
};
if (!BREAK) {
  console.log("\n## 7. 対照: 守りを1つずつ外した写しで、狙った足だけが赤くなる");
  for (const [name, want] of Object.entries(DRILLS)) {
    const r = spawnSync(process.execPath, [SELF], {
      env: {...process.env, STICKY_BREAK: name, STICKY_LIB_DIR: LIB},
      encoding: "utf8",
    });
    const got = String(r.stdout ?? "").split("\n")
      .filter((l) => l.startsWith("  NG   "))
      .map((l) => l.slice(7).split(" — ")[0]);
    const same = r.status === 1 && got.length === want.length && want.every((w) => got.includes(w));
    check(`STICKY_BREAK=${name} → 赤いのは狙った ${want.length} 本だけ`, same,
      `終了 ${r.status} / 赤 [${got.join(" | ")}]` + (r.status === 2 ? ` / ${String(r.stderr).slice(0, 160)}` : ""));
  }
}

/* ---------------- まとめ ---------------- */

console.log(`\n見た数: ${ok + bad}（ok ${ok} / NG ${bad}）`);
if (bad > 0) {
  console.error(`\n${bad}件、通っていない。`);
  process.exit(1);
}
console.log("ぜんぶ通った。");
