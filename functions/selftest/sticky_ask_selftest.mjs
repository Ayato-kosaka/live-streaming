/**
 * **応援所の困りごと（#1480）の口が、約束どおりに断り・隠し・数えるか。**
 *
 *   node functions/selftest/sticky_ask_selftest.mjs
 *
 * 終了コード 0=通った / 1=抜けたものがある / 2=確かめられなかった。
 *
 * 本物のルータ（`lib/islandApi.js`）を、偽の Firestore と偽の合言葉で動かす。
 * **本番にも資格情報にも1バイトも触らない。** 決まりは決定の記録 0024（非公開の付箋）と
 * 0025（道のりの数）、口の表は `docs/island-api.md` 4章と 14章。
 *
 * ## 見ているもの（どれも「通るもの」を先に見てから、断るほうを見る）
 *
 *  0. **通る**: ログインなしで、公開の質問（お題 `tip`）と非公開の問い合わせが貼れる・段が数えられる。
 *     ここが外れたら、断る側の数字は口がそこまで届いていなくても出るので 2 で落ちる
 *  1. **非公開が公開の一覧に出ない**（お題1つ・横断の新着・ハートの多い順）。対照は同じ字の公開の1枚
 *  2. **非公開を読めるのはあやとだけ**（丸腰・視聴者さんは 403）。届け先と手がかりはあやとにだけ返る。
 *     ハートは無いのと同じ 404（対照は公開の1枚の 200）。書いた本人の一覧には印つきで出て、届け先は出ない
 *  3. **しまうと届け先と手がかりが消える**。しまった棚（あやと）には出る
 *  4. **パスワード・カード・鍵・確認コードを断る**（公開でも非公開でも。名乗りの欄も）。
 *     対照は「パスワードを忘れました」のような使いかたの質問で、こちらは通る
 *  5. **公開の付箋はメールと電話番号を断る**。対照は同じ字の非公開で、こちらは通る
 *  6. **応援所の質問には絵を貼れない**。対照はほかのお題（同じ送りかたで 401 = 絵の関所まで届いている）
 *  7. **非公開の関所**: 罠の欄・速すぎ・時間なし・リンク・絵・形違いの届け先・知らない手がかり
 *  8. **回数の上限**: 1人5通で6通目が 429。島ぜんぶの枠が埋まると、別の人も 429
 *  9. **段の口に素性が入らない**: 本文・名前・メール・カード・トークン・uid を載せて送っても、
 *     書かれるのは段の数と印だけ。知らない段は 400。同じ端末の2回目は数えない
 * 10. **表どうしが同じ字**: 段の名前（口と画面）・手がかりの字（口と画面）・絵を受けないお題（口と島の表）
 * 11. **`firestore.rules` が新しい入れ物（`islandSteps`）を開けていない**
 *
 * どの断りも「4xx」と「書き込み0」の2つで見る（400 を返しながら先に1件書いていたら、塞がっていない）。
 *
 * ## わざと壊して、赤くなるかを見る
 *
 * `STICKY_LIB_DIR` に壊した `lib` を渡すと、そちらで回る（`tsc` は通さない）。
 *
 * ```bash
 * cd functions && npx tsc -b && cp -r lib /tmp/askbroken
 * # 公開の一覧から非公開を落とすところを外す
 * sed -i 's|!q.withPrivate && d.get("private") === true|false|' /tmp/askbroken/islandApi.js
 * STICKY_LIB_DIR=/tmp/askbroken node functions/selftest/sticky_ask_selftest.mjs   # 1 で落ちる
 * ```
 *
 * ## 視聴者さんの素性は1文字も出てこない
 *
 * 出てくるのは仕込んだ `uid-hito` `uid-boss`、`example.com` のメール、試し用のカード番号
 * （4242…。Stripe の試しの番号）と、こちらが書いた字だけ。
 */

import {execFileSync} from "node:child_process";
import {existsSync, readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const REPO = join(FUNCTIONS, "..");
const LIB = process.env.STICKY_LIB_DIR || join(FUNCTIONS, "lib");
const BUILD = !process.env.STICKY_LIB_DIR;

/** 確かめられない。**本物の数字を1つも出さずに落ちる**（§15）。 */
function nothing(why) {
  console.error(`確かめられません: ${why}`);
  process.exit(2);
}

let bad = 0;
let ok = 0;

function check(name, good, why = "") {
  if (good) {
    ok += 1;
    console.log(`  ok   ${name}`);
    return;
  }
  bad += 1;
  console.log(`  NG   ${name}${why ? ` — ${why}` : ""}`);
}

/* ---------------- 偽の Firestore（`sticky_seen_selftest.mjs` の写し＋increment） ---------------- */

const STORE = new Map();
let seq = 0;
/** 書いた回数。**断ったときに 0 のままか**を見る */
let writes = 0;
/** 1日の枠（`islandRate`）に書いた回数。**ハートの口は枠を先に数える**ので、そちらは分けて見る */
let rateWrites = 0;

const merge = (cur, data) => {
  const out = {...(cur ?? {})};
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === "object" && v.__delete) delete out[k];
    else if (v && typeof v === "object" && "__inc" in v) out[k] = (Number(out[k]) || 0) + v.__inc;
    else out[k] = v;
  }
  return out;
};

function snapOf(key, id) {
  const v = STORE.get(key);
  return {id, exists: v !== undefined, data: () => v, get: (f) => (v ?? {})[f]};
}

function put(key, data, opts) {
  writes += 1;
  if (key.startsWith("islandRate/")) rateWrites += 1;
  STORE.set(key, opts?.merge ? merge(STORE.get(key), data) : merge({}, data));
}

function refOf(col, id) {
  const key = `${col}/${id}`;
  return {
    id,
    _key: key,
    get: async () => snapOf(key, id),
    set: async (data, opts) => put(key, data, opts),
    update: async (data) => put(key, data, {merge: true}),
    delete: async () => {
      writes += 1;
      STORE.delete(key);
    },
  };
}

function query(name, plan = {wheres: [], desc: false, cap: 1000}) {
  const q = {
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
      set: (ref, data, opts) => put(ref._key, data, opts),
      update: (ref, data) => put(ref._key, data, {merge: true}),
      delete: (ref) => {
        writes += 1;
        STORE.delete(ref._key);
      },
    }),
  getAll: async (...refs) => refs.map((r) => snapOf(r._key, r.id)),
};

const TOKENS = {hito: "uid-hito", boss: "uid-boss", tanin: "uid-tanin"};
const admin = {
  apps: [],
  initializeApp: () => admin.apps.push({}),
  firestore: Object.assign(() => DB, {
    FieldValue: {
      delete: () => ({__delete: true}),
      increment: (n) => ({__inc: n}),
      serverTimestamp: () => 0,
    },
    FieldPath: {documentId: () => "__name__"},
    Timestamp: {now: () => ({toMillis: () => 0})},
  }),
  storage: () => ({bucket: () => ({file: () => ({save: async () => {}, delete: async () => {}})})}),
  auth: () => ({
    verifyIdToken: async (t) => {
      const uid = TOKENS[t];
      if (!uid) throw new Error("bad token");
      return {uid, name: ""};
    },
  }),
};
const functions = {logger: {warn: () => {}, info: () => {}, error: () => {}}};

if (BUILD) {
  console.log("# tsc を回して、いまの src から読み込む");
  execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"], {cwd: FUNCTIONS});
} else {
  console.log(`# 差し替えた lib で回す: ${LIB}`);
}
if (!existsSync(join(LIB, "islandApi.js"))) nothing(`${join(LIB, "islandApi.js")} が無い`);

const nodeRequire = createRequire(import.meta.url);
const loaded = new Map();
function load(name) {
  if (loaded.has(name)) return loaded.get(name);
  const file = join(LIB, `${name}.js`);
  const src = readFileSync(file, "utf8");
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
if (typeof api.islandApi !== "function") nothing("lib/islandApi.js から islandApi を取り出せなかった");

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

STORE.set("islandUsers/uid-boss", {admin: true});

const CID = "11111111-2222-4333-8444-555555555555";
let cidSeq = 0;
/** 毎回ちがう端末ID（1人の枠に当てないため） */
const freshCid = () => `22222222-2222-4333-8444-${String(++cidSeq).padStart(12, "0")}`;

/** 公開の付箋を1枚貼る */
const pub = (text, extra = {}, token) =>
  call("POST", "/stickies", {theme: "tip", text, cid: freshCid(), ...extra}, token);
/** 非公開の付箋を1枚送る（人が書いた形: 罠は空・開いてから5秒） */
const priv = (text, extra = {}, token) =>
  call("POST", "/stickies", {
    theme: "tip", text, cid: freshCid(), private: true, hp: "", t: 5000, ...extra,
  }, token);

/** 断られて、しかも1バイトも書かれていないか */
async function refused(name, run, wantCode, wantError, {rateOk = false} = {}) {
  const before = writes;
  const rateBefore = rateWrites;
  const r = await run();
  const codeOk = r.code === wantCode;
  const errOk = !wantError || r.body?.error === wantError;
  const wrote = writes - before - (rateOk ? rateWrites - rateBefore : 0);
  check(name, codeOk && errOk && wrote === 0,
    `返り ${r.code} ${JSON.stringify(r.body)} / 書き込み ${wrote}`);
}

/* ---- 0. 通るものが通る ---- */
console.log("## 0. ログインなしで、公開の質問・非公開の問い合わせ・段が通る");
const P1 = await pub("PayPay で払うとき、どこを押せばいい？");
const S1 = await priv("PayPay で払ったのに出てこない。二重に払ったかも", {
  contact: "taro@example.com",
  env: {device: "phone", browser: "line", screen: "pay", error: "pay_timeout"},
});
const ST = await call("POST", "/steps", {step: "open", cid: CID});
if (P1.code !== 200 || S1.code !== 200 || ST.code !== 200) {
  nothing(`通るはずの3本が通らない（公開 ${P1.code} / 非公開 ${S1.code} / 段 ${ST.code}）——口の手前で落ちている`);
}
const pubId = P1.body.note.id;
const privId = S1.body.note.id;
check("公開の質問が 200 で貼れる（ログインなし）", P1.code === 200);
check("非公開の問い合わせが 200 で送れる（ログインなし）", S1.code === 200);
check("送った人への返りに、届け先も手がかりも入らない",
  !("contact" in S1.body.note) && !("env" in S1.body.note) && S1.body.note.private === true,
  JSON.stringify(S1.body.note));
check("段が 200 で数えられる", ST.code === 200 && ST.body.counted === true, JSON.stringify(ST.body));

/* ---- 1. 非公開が公開の一覧に出ない ---- */
console.log("\n## 1. 非公開の付箋は、公開の一覧に1枚も出ない（対照: 公開の1枚は出る）");
for (const [label, path] of [
  ["お題1つ", "/stickies?theme=tip"],
  ["お題1つ・ハート順", "/stickies?theme=tip&sort=hearts"],
  ["横断の新着", "/stickies"],
]) {
  const r = await call("GET", path);
  const ids = (r.body?.notes ?? []).map((n) => n.id);
  check(`${label}: 公開の1枚は出る（対照）`, r.code === 200 && ids.includes(pubId), JSON.stringify(ids));
  check(`${label}: 非公開の1枚は出ない`, !ids.includes(privId), JSON.stringify(ids));
  const raw = JSON.stringify(r.body);
  check(`${label}: 届け先と手がかりの字が1文字も無い`,
    !raw.includes("example.com") && !raw.includes("pay_timeout"));
}

/* ---- 2. 非公開を読めるのはあやとだけ ---- */
console.log("\n## 2. 非公開を読めるのはあやとだけ。ハートは 404。書いた本人には印つきで出る");
for (const [who, tok] of [["丸腰", undefined], ["視聴者さん", "hito"]]) {
  const r = await call("GET", "/stickies?private=1", null, tok);
  check(`${who}は 403`, r.code === 403 && !JSON.stringify(r.body).includes("二重"), `${r.code}`);
}
{
  const r = await call("GET", "/stickies?private=1", null, "boss");
  const n = (r.body?.notes ?? []).find((x) => x.id === privId);
  check("あやとには出る（届け先と手がかりつき）",
    r.code === 200 && n?.contact === "taro@example.com" && n?.env?.browser === "line" &&
      n?.signedIn === false && !(r.body.notes ?? []).some((x) => x.id === pubId),
    JSON.stringify(r.body));
  check("あやとへの返りにも端末ID・uid は出ない",
    !JSON.stringify(r.body).includes("22222222-") && !JSON.stringify(r.body).includes("uid-"));
}
{
  const h1 = await call("POST", `/stickies/${pubId}/heart`, {cid: CID});
  check("公開の1枚にはハートが押せる（対照）", h1.code === 200, `${h1.code}`);
  /* ハートの口は、1日の枠を先に1つ使ってから付箋を読む（押す・外すの繰り返しで書き込みを
     起こさせないため。`HEARTS_PER_DAY` の注）。**付箋とハートの置き場に0**を見る */
  await refused("非公開の1枚のハートは 404（無いのと同じ。付箋とハートの置き場に書き込み0）",
    () => call("POST", `/stickies/${privId}/heart`, {cid: CID}), 404, "no note", {rateOk: true});
}
{
  // 本人の一覧（ログインして送った1枚）
  const mine = await priv("ログインしてから払えない", {}, "hito");
  const r = await call("GET", "/stickies?mine=1", null, "hito");
  const n = (r.body?.notes ?? []).find((x) => x.id === mine.body?.note?.id);
  check("書いた本人の一覧に、非公開の印つきで出る", mine.code === 200 && n?.private === true,
    JSON.stringify(r.body));
  const other = await call("GET", "/stickies?mine=1", null, "tanin");
  check("よその人の一覧には出ない",
    !(other.body?.notes ?? []).some((x) => x.id === mine.body?.note?.id));
  const w = await call("GET", "/stickies/waiting", null, "boss");
  check("机の「まだ」の数に入る（届いたことが札の数で分かる）",
    w.code === 200 && w.body.ids.includes(privId) && w.body.ids.includes(pubId), JSON.stringify(w.body));
}

/* ---- 3. しまうと届け先と手がかりが消える ---- */
console.log("\n## 3. しまうと、届け先と手がかりが消える");
{
  const s = await priv("返金してほしい", {contact: "hanako@example.com", env: {device: "pc"}});
  const id = s.body.note.id;
  const a = await call("POST", `/stickies/${id}/archive`, {on: true}, "boss");
  const doc = STORE.get(`islandNotes/${id}`);
  check("しまったら contact と env が書類から消える",
    a.code === 200 && doc && !("contact" in doc) && !("env" in doc) && doc.text === "返金してほしい",
    JSON.stringify(doc));
  const bin = await call("GET", "/stickies?archived=1", null, "boss");
  check("しまった棚（あやと）には出る", (bin.body?.notes ?? []).some((x) => x.id === id));
  const pubAll = await call("GET", "/stickies?archived=1", null, "hito");
  check("しまった棚は、視聴者さんには 403 のまま", pubAll.code === 403);
}

/* ---- 4. パスワード・カード・鍵・確認コードを断る ---- */
console.log("\n## 4. パスワード・カード・鍵・確認コードを断る（公開でも非公開でも）");
const SECRETS = [
  ["カード（空白区切り）", "カードは 4242 4242 4242 4242 です", "card"],
  ["カード（全角・ハイフン）", "番号は４２４２-４２４２-４２４２-４２４２", "card"],
  ["パスワード", "パスワードは hoge1234 です", "password"],
  ["password:", "password: Abc!2345", "password"],
  ["確認コード", "確認コードは 123456 でした", "code"],
  ["セキュリティコード", "セキュリティコード 987", "code"],
  ["JWT", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig", "token"],
  ["Stripe の秘密鍵", "sk_live_abcdefghijklmnop1234", "token"],
];
for (const [label, text, kind] of SECRETS) {
  await refused(`公開: ${label}`, async () => {
    const r = await pub(text);
    return {...r, body: r.body?.kind === kind ? r.body : {...r.body, error: `kind=${r.body?.kind}`}};
  }, 400, "secret");
  await refused(`非公開: ${label}`, async () => {
    const r = await priv(text);
    return {...r, body: r.body?.kind === kind ? r.body : {...r.body, error: `kind=${r.body?.kind}`}};
  }, 400, "secret");
}
await refused("名乗りの欄のパスワード", () => pub("ログインできない", {by: "パスワード Qw3rty!"}), 400, "secret");
const BENIGN = [
  "パスワードを忘れました",
  "ログインのパスワードはどこで変えますか",
  "password reset のメールが来ない",
  "確認コードが届きません",
  "PayPay で1200円払いたい",
  "2026-11-29 の配信で払いました",
  "番号は 4242 4242 4242 4241 で合ってる？",
];
for (const text of BENIGN) {
  const r = await pub(text);
  check(`対照（通る）: ${text}`, r.code === 200, `${r.code} ${JSON.stringify(r.body)}`);
}

/* ---- 5. 公開はメールと電話番号を断る。非公開は通す ---- */
console.log("\n## 5. 公開の付箋はメールと電話番号を断る（対照: 非公開は通す）");
for (const [label, text, kind] of [
  ["メール", "連絡は taro@example.com へ", "email"],
  ["全角のメール", "ｔａｒｏ＠ｅｘａｍｐｌｅ．ｃｏｍ に返事ください", "email"],
  ["電話", "090-1234-5678 に電話して", "phone"],
  ["国番号つき", "+81 90 1234 5678", "phone"],
]) {
  await refused(`公開: ${label}`, async () => {
    const r = await pub(text);
    return {...r, body: r.body?.kind === kind ? r.body : {...r.body, error: `kind=${r.body?.kind}`}};
  }, 400, "contact");
  const p = await priv(text);
  check(`非公開: ${label} は通る（対照）`, p.code === 200, `${p.code} ${JSON.stringify(p.body)}`);
}
await refused("公開: 名乗りにメール", () => pub("ログインできない", {by: "a@example.jp"}), 400, "contact");

/* ---- 6. 応援所の質問には絵を貼れない ---- */
console.log("\n## 6. 応援所の質問（tip）には絵を貼れない（対照: ほかのお題は絵の関所＝401 まで届く）");
await refused("tip に絵", () => pub("この画面です", {image: "aGVsbG8=", thumb: "aGVsbG8="}), 400, "no picture here");
{
  const r = await call("POST", "/stickies",
    {theme: "selftest-ask-other", text: "この画面です", cid: freshCid(), image: "aGVsbG8=", thumb: "aGVsbG8="});
  check("ほかのお題では、絵はログインの関所で 401（対照）", r.code === 401, `${r.code}`);
}

/* ---- 7. 非公開の関所 ---- */
console.log("\n## 7. 非公開の関所（罠・時間・リンク・絵・届け先・手がかり）");
await refused("罠の欄が埋まっている", () => priv("返金について", {hp: "http://spam"}), 400, "bad form");
await refused("開いて1秒で送った", () => priv("返金について", {t: 900}), 400, "bad form");
await refused("時間が無い", () => priv("返金について", {t: undefined}), 400, "bad form");
await refused("リンク", () => priv("返金について", {link: "https://example.com"}), 400, "private takes text only");
await refused("絵", () => priv("返金について", {image: "aGVsbG8=", thumb: "aGVsbG8="}), 400, "private takes text only");
await refused("届け先がメールの形でない", () => priv("返金について", {contact: "090-1234-5678"}), 400, "bad contact");
await refused("手がかりに知らない欄（UA の字）", () => priv("返金について", {env: {ua: "Mozilla/5.0"}}), 400, "bad env");
await refused("手がかりに知らない値", () => priv("返金について", {env: {browser: "netscape"}}), 400, "bad env");
await refused("手がかりのエラーに自由な字", () => priv("返金について", {env: {error: "taro@example.com"}}), 400, "bad env");
await refused("非公開の付箋をあやとが立てる", () => priv("返金について", {byOwner: true}, "boss"), 400, "private by owner");

/* ---- 8. 回数の上限 ---- */
console.log("\n## 8. 回数の上限（1人5通・島ぜんぶの枠）");
{
  const one = "33333333-2222-4333-8444-555555555555";
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await priv(`返金のこと ${i}`, {cid: one})).code);
  check("同じ人の5通目までは通る（対照）", codes.every((c) => c === 200), codes.join(","));
  await refused("6通目は 429", () => priv("返金のこと 6", {cid: one}), 429, "too many asks today");
  // 島ぜんぶの枠を埋める（偽の置き場に、今日ぶんを100通にしておく）
  const day = new Date().toISOString().slice(0, 10);
  STORE.set(`islandRate/askall_${day}_island`, {n: 100, kind: "askall", day});
  const fresh = await priv("別の人の1通目");
  check("島ぜんぶの枠が埋まると、別の人も 429", fresh.code === 429, `${fresh.code}`);
  STORE.delete(`islandRate/askall_${day}_island`);
  const back = await priv("枠が空けば通る");
  check("枠が空けば、また通る（対照）", back.code === 200, `${back.code}`);
}

/* ---- 9. 段の口に素性が入らない ---- */
console.log("\n## 9. 段の口に素性が入らない。知らない段は断る。同じ端末は1日1回");
{
  const PLANT = {
    text: "PLANT-本文", by: "PLANT-名前", email: "plant@example.com", card: "4242424242424242",
    token: "eyJplant.plant", uid: "uid-plant", amount: 5000,
  };
  const r1 = await call("POST", "/steps", {step: "pay", cid: CID, ...PLANT});
  const r2 = await call("POST", "/steps", {step: "pay", cid: CID, ...PLANT});
  const r3 = await call("POST", "/steps", {step: "pay", cid: "44444444-2222-4333-8444-555555555555"});
  check("1回目は数える・同じ端末の2回目は数えない・別の端末は数える",
    r1.body?.counted === true && r2.body?.counted === false && r3.body?.counted === true,
    `${JSON.stringify(r1.body)} ${JSON.stringify(r2.body)} ${JSON.stringify(r3.body)}`);
  const days = [...STORE.entries()].filter(([k]) => k.startsWith("islandSteps/"));
  check("段の数の書類は1日1枚", days.length === 1, `${days.length}`);
  const [, doc] = days[0] ?? [null, {}];
  const keys = Object.keys(doc).sort();
  check("書類にあるのは day・updatedAt と段の名前だけ",
    keys.every((k) => ["day", "updatedAt", "open", "pay"].includes(k)), keys.join(","));
  check("pay は2人", doc.pay === 2, `${doc.pay}`);
  const all = JSON.stringify([...STORE.entries()].filter(([k]) => !k.startsWith("islandNotes/")));
  check("段の口から、仕込んだ字がどこにも書かれていない",
    !/PLANT|plant@|4242424242424242|eyJplant|uid-plant/.test(all));
  const marks = [...STORE.entries()].filter(([k]) => k.startsWith("islandRate/step-"));
  check("1日1回の印は、回数と日付だけ",
    marks.length > 0 && marks.every(([, v]) => Object.keys(v).sort().join(",") === "day,kind,n,updatedAt"),
    JSON.stringify(marks.map(([, v]) => v)));
  await refused("知らない段は 400", () => call("POST", "/steps", {step: "PLANT-本文", cid: CID}), 400, "bad step");
  await refused("段が無い", () => call("POST", "/steps", {cid: CID}), 400, "bad step");
  await refused("端末IDの形が違う", () => call("POST", "/steps", {step: "open", cid: "x"}), 400, "bad cid");
}

/* ---- 10. 表どうしが同じ字 ---- */
console.log("\n## 10. 口と画面の表が同じ字");
const read = (p) => readFileSync(join(REPO, p), "utf8");
const listIn = (src, name) => {
  const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\]`, "s").exec(src);
  if (!m) nothing(`${name} の並びが読めない`);
  return [...m[1].matchAll(/"([a-z_]+)"/g)].map((x) => x[1]);
};
{
  const fn = listIn(read("functions/src/steps.ts"), "STEPS");
  const site = listIn(read("site/lib/steps.ts"), "STEPS");
  check("段の名前（functions/src/steps.ts と site/lib/steps.ts）", fn.length > 0 && fn.join() === site.join(),
    `${fn.join()} / ${site.join()}`);
  for (const name of ["ENV_DEVICES", "ENV_BROWSERS", "ENV_SCREENS"]) {
    const a = listIn(read("functions/src/askGuard.ts"), name);
    const b = listIn(read("site/lib/ask.ts"), name);
    check(`手がかりの字 ${name}`, a.length > 0 && a.join() === b.join(), `${a.join()} / ${b.join()}`);
  }
  const guard = read("functions/src/askGuard.ts");
  const m = /NO_PIC_THEMES[^=]*= new Set\(\[([^\]]*)\]\)/.exec(guard);
  if (!m) nothing("NO_PIC_THEMES が読めない");
  const noPicFn = [...m[1].matchAll(/"([a-z0-9-]+)"/g)].map((x) => x[1]).sort();
  const themes = read("site/content/themes.ts");
  const rows = themes.split(/\n {2}\{\n/).slice(1);
  const noPicSite = rows
    .filter((r) => /\n {4}noPic: true,/.test(r))
    .map((r) => /\n {4}id: "([a-z0-9-]+)"/.exec(r)?.[1])
    .filter(Boolean)
    .sort();
  check("絵を受けないお題（askGuard.ts と themes.ts の noPic）",
    noPicFn.length > 0 && noPicFn.join() === noPicSite.join(), `${noPicFn.join()} / ${noPicSite.join()}`);
}

/* ---- 11. firestore.rules ---- */
console.log("\n## 11. `firestore.rules` が islandSteps を開けていない");
{
  const rules = read("firestore.rules");
  const named = /match \/islandSteps\/\{[^}]+\}\s*\{([^}]*)\}/.exec(rules);
  check("islandSteps に allow true が無い", !named || !/if true/.test(named[1]), named?.[0] ?? "");
  check("名指しの無いものは、最後の囲いで全部 deny",
    /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/.test(rules));
}

console.log(`\n見た数: ${ok + bad}（ok ${ok} / NG ${bad}）`);
if (ok < 20) nothing(`見た数が少なすぎる（${ok}）`);
process.exit(bad ? 1 : 0);
