/**
 * **応援所の困りごと（#1480）の口が、約束どおりに断り・隠し・数えるか。**
 *
 *   node functions/selftest/sticky_ask_selftest.mjs
 *
 * 終了コード 0=通った / 1=抜けたものがある / 2=確かめられなかった。
 *
 * 本物のルータ（`lib/islandApi.js`）を、偽の Firestore と偽の合言葉で動かす。
 * **本番にも資格情報にも1バイトも触らない。** 決まりは決定の記録 0027（非公開の付箋）と
 * 0028（道のりの数）、口の表は `docs/island-api.md` 4章と 14章。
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
 * 12. **こちらの試しの回は数えない**（決定の記録 0037）: 道具（`tools/tip/test_device.mjs`）が置く端末IDなら、
 *     14段のどれも数えず1バイトも書かない。**対照は同じ送りかたのふつうの端末**で、こちらは14段とも1ずつ増える。
 *     ふつうの端末ID（`crypto.randomUUID()` 1,000本）が1本も試しにならない。頭の字・置く鍵が道具と口と面で同じ。
 *     道具のブラウザの箱が、どれも試しの印つき（`tools/tip/` の `newContext(` は `test_device.mjs` の1か所だけ。
 *     外すのは名前で断った1本だけで、断った名前から `newContext(` が消えたら赤）
 * 13. **対照**: 分けない写し（`nosplit`）と、誰でも試しにする写し（`allsplit`）と、公開の一覧が非公開を落とさない写し
 *     （`pubpriv`）と、罠を見ない写し（`nohp`）で自分をもう一度回し、**狙った足だけが**赤くなるかを見る
 *     （`STICKY_BREAK=`。下の `BREAKS` と `DRILLS`。後ろの2つは 14 の道具の行も狙う）
 * 14. **本番で通す道具を、偽の口で回す**（#1480）: `tools/tip/tip_ask.mjs` の `askRun`（`tip_e2e.yml` の `what=ask` が
 *     本番で回すのと同じ1本）に、本物のルータと偽の置き場を渡す。どの行も通り、片づけたあとに試しの人の字が残らない。
 *     **付箋を書いても鳴る道が無い**（`functions/src` に Firestore の書き込みで起きる関数が無い・`POST /stickies` の枝は外へ送らない。
 *     道具が本番で1通送っても、あやとに知らせが飛ばないことの見張り）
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

import {execFileSync, spawnSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {existsSync, readFileSync, readdirSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
/* TS の表は**字で読まない**。島じゅうで1本の読み方（`tools/sprites/tsread.mjs`）を通す */
import {arrayBody, closeAt, codeOnly, cutBlock, must, readArray, stringsIn} from "../../tools/sprites/tsread.mjs";
/* 道具が置く試しの端末の印。**道具そのものを読む**（ここに頭の字を写さない） */
import * as testDevice from "../../tools/tip/test_device.mjs";
/* 本番で非公開の問い合わせを通す道具。**通しの1本（`askRun`）をそのまま読む**（Playwright も Firebase も読まない） */
import * as tipAsk from "../../tools/tip/tip_ask.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const REPO = join(FUNCTIONS, "..");
const LIB = process.env.STICKY_LIB_DIR || join(FUNCTIONS, "lib");
const BUILD = !process.env.STICKY_LIB_DIR;
const SELF = fileURLToPath(import.meta.url);
/** 外す守り（13 の対照の子だけが持つ）。親では空 */
const BREAK = process.env.STICKY_BREAK ?? "";

/**
 * `STICKY_BREAK=` → `lib/` のどのファイルの、どこをどう外すか。[ファイル, 探す字, 置き換える字]
 *
 * - `nosplit`: 試しの端末も、ふつうの端末と同じに数える（**分けない写し**）
 * - `allsplit`: どの端末も試しにする（**落としすぎる写し**。ふつうの視聴者さんの回が落ちる）
 * - `pubpriv`: 公開の一覧が非公開の付箋を落とさない（`listStickies` の1か所。private の印を見ない写し）
 * - `nohp`: 罠の欄（`hp`）を見ない
 */
const BREAKS = {
  nosplit: [["steps", "if ((0, exports.isTestCid)(cid))", "if (false)"]],
  allsplit: [["steps", "cid.startsWith(exports.TEST_DEVICE.prefix)", "true"]],
  pubpriv: [["islandApi", '!q.withPrivate && d.get("private") === true', "false"]],
  nohp: [["islandApi", '(hp !== undefined && hp !== null && hp !== "")', "false"]],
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
  let src = readFileSync(file, "utf8");
  for (const [where, from, to] of BREAKS[BREAK] ?? []) {
    if (where !== name) continue;
    if (!src.includes(from)) nothing(`STICKY_BREAK=${BREAK} が lib/${name}.js に当たらなかった`);
    src = src.split(from).join(to);
    broke += 1;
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
if (typeof api.islandApi !== "function") nothing("lib/islandApi.js から islandApi を取り出せなかった");
if (BREAK && broke !== BREAKS[BREAK].length) nothing(`STICKY_BREAK=${BREAK} の細工が ${broke}/${BREAKS[BREAK].length} しか当たらなかった`);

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
/** `export const NAME = [ "a", "b" ]` の字の並び。読めなければ 2 で止まる */
const listIn = (file, name) => {
  const got = stringsIn(arrayBody(codeOnly(read(file)), name));
  if (!got.length) nothing(`${file} の ${name} が読めない`);
  return got;
};
{
  const fn = listIn("functions/src/steps.ts", "STEPS");
  const site = listIn("site/lib/steps.ts", "STEPS");
  check("段の名前（functions/src/steps.ts と site/lib/steps.ts）", fn.join() === site.join(),
    `${fn.join()} / ${site.join()}`);
  for (const name of ["ENV_DEVICES", "ENV_BROWSERS", "ENV_SCREENS"]) {
    const a = listIn("functions/src/askGuard.ts", name);
    const b = listIn("site/lib/ask.ts", name);
    check(`手がかりの字 ${name}`, a.join() === b.join(), `${a.join()} / ${b.join()}`);
  }
  const noPicFn = listIn("functions/src/askGuard.ts", "NO_PIC_THEME_IDS").sort();
  const rows = must(readArray(read("site/content/themes.ts"), "THEME_ROWS", {keys: ["id", "noPic"], idKey: "id"}),
    "themes.ts の THEME_ROWS");
  const noPicSite = rows.filter((r) => r.noPic === "true").map((r) => r.id).sort();
  check("絵を受けないお題（askGuard.ts と themes.ts の noPic）",
    noPicFn.join() === noPicSite.join(), `${noPicFn.join()} / ${noPicSite.join()}`);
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

/* ---- 12. こちらの試しの回は数えない ---- */
console.log("\n## 12. 試しの回の端末は数えない（対照: 同じ送りかたのふつうの端末は数える）");
const STEPS = listIn("functions/src/steps.ts", "STEPS");
/** 13 の対照が名前で拾う足。**同じ字を2か所に書かない** */
const LEG = {
  testNone: `試しの端末は、どの段も数えない（${STEPS.length}段とも 200・counted: false）`,
  testZero: "試しの端末は、印も数も1バイトも書かない",
  normAll: `対照: ふつうの端末は、同じ送りかたで${STEPS.length}段とも数える`,
  normUp: "対照: ふつうの端末の数が、段ごとに1ずつ増える",
  uuid: "ふつうの端末ID（crypto.randomUUID 1,000本）は、1本も試しにならない",
};
{
  const steps = load("steps");
  check("試しの頭は、道具（tools/tip/test_device.mjs）と口（TEST_DEVICE）で同じ字",
    !!testDevice.TEST_PREFIX && testDevice.TEST_PREFIX === steps.TEST_DEVICE?.prefix,
    `${testDevice.TEST_PREFIX} / ${steps.TEST_DEVICE?.prefix}`);
  check("道具が置く鍵は、面の clientId と同じ字（site/lib/api.ts）",
    (cutBlock(read("site/lib/api.ts"), "export function clientId(") ?? "").includes(`"${testDevice.CID_KEY}"`),
    testDevice.CID_KEY);
  check("道具の段の表は、口の STEPS と同じ字", testDevice.STEP_NAMES.join() === STEPS.join(),
    `${testDevice.STEP_NAMES.join()} / ${STEPS.join()}`);

  /* 道具の置きかた（addInitScript に渡す1本）を、偽の localStorage で回す。面が先に置いた字があっても置き直す */
  const box = new Map([[testDevice.CID_KEY, randomUUID()]]);
  const had = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {getItem: (k) => box.get(k) ?? null, setItem: (k, v) => void box.set(k, String(v))},
  });
  const tcid = testDevice.newTestCid();
  try {
    testDevice.seedCid({key: testDevice.CID_KEY, cid: tcid});
  } finally {
    if (had) Object.defineProperty(globalThis, "localStorage", had);
    else delete globalThis.localStorage;
  }
  check("道具の置きかた（seedCid）で、面の端末IDが試しの字になる", box.get(testDevice.CID_KEY) === tcid);

  const dayKey = [...STORE.keys()].find((k) => k.startsWith("islandSteps/"));
  const counts = () => ({...(dayKey ? STORE.get(dayKey) : null)});
  /* 試しの端末で14段を送る。**書き込み0**で見る */
  const w0 = writes;
  const c0 = counts();
  const test = [];
  for (const st of STEPS) test.push(await call("POST", "/steps", {step: st, cid: tcid}));
  check(LEG.testNone,
    test.every((r) => r.code === 200 && r.body?.counted === false),
    test.map((r) => `${r.code}:${r.body?.counted}`).join(","));
  const c1 = counts();
  check(LEG.testZero,
    writes === w0 && JSON.stringify(c0) === JSON.stringify(c1) &&
      ![...STORE.keys()].some((k) => k.includes(tcid)),
    `書き込み ${writes - w0}`);

  /* 対照: 同じ送りかた・同じ段で、ふつうの端末（面が作るのと同じ crypto.randomUUID()） */
  const ncid = randomUUID();
  const norm = [];
  for (const st of STEPS) norm.push(await call("POST", "/steps", {step: st, cid: ncid}));
  check(LEG.normAll,
    norm.every((r) => r.code === 200 && r.body?.counted === true),
    norm.map((r) => `${r.code}:${r.body?.counted}`).join(","));
  const after = {...STORE.get([...STORE.keys()].find((k) => k.startsWith("islandSteps/")) ?? "")};
  check(LEG.normUp,
    STEPS.every((st) => (Number(after[st]) || 0) === (Number(c1[st]) || 0) + 1),
    STEPS.map((st) => `${st} ${Number(c1[st]) || 0}→${Number(after[st]) || 0}`).join("・"));
  let caught = 0;
  for (let i = 0; i < 1000; i += 1) if (steps.isTestCid(randomUUID())) caught += 1;
  check(LEG.uuid, caught === 0, `${caught}本`);

  /* 道具のブラウザの箱。**全部拾って、外すものだけ名前で断る**（§25.1） */
  const TIP = join(REPO, "tools/tip");
  const SKIP = {
    "tip_screens.mjs": "手元の書き出し（next build）を開く。口と Stripe は道具が返し、本番の口へは出ない",
  };
  const hits = readdirSync(TIP).filter((f) => f.endsWith(".mjs")).map((f) => {
    const src = codeOnly(readFileSync(join(TIP, f), "utf8"));
    return [f, (src.match(/\.newContext\(|\.launchPersistentContext\(|\bbrowser\.newPage\(/g) ?? []).length];
  });
  const raw = hits.filter(([f, n]) => n > 0 && f !== "test_device.mjs" && !SKIP[f]);
  const own = hits.find(([f]) => f === "test_device.mjs")?.[1] ?? 0;
  check("道具のブラウザの箱は、どれも試しの印つき（tools/tip の newContext は test_device.mjs の1か所だけ）",
    raw.length === 0 && own === 1, `印の無い箱: ${raw.map(([f, n]) => `${f} ${n}`).join("・") || "無し"}／test_device.mjs ${own}`);
  for (const [f, reason] of Object.entries(SKIP)) {
    check(`外した道具がまだ箱を作っている（${f}: ${reason}）`, (hits.find(([g]) => g === f)?.[1] ?? 0) > 0,
      "名前で断った道具から箱が消えた。外す理由が無くなったので SKIP から外す");
  }
}

/* ---- 13. 対照: 守りを外した写しで、狙った足だけが赤くなる ---- */
/** 14 の道具の行の名前（道具の `ROW` の字に頭を付ける。**同じ字を2か所に書かない**） */
const TOOL = (name) => `道具: ${name}`;
/** 写し → 赤くなるはずの足（名前は check の1つ目と同じ字） */
const DRILLS = {
  /* 1 の3本と、道具の「公開の一覧に0件」だけ。机の口・関所・片づけの行は赤くならない */
  pubpriv: [
    "お題1つ: 非公開の1枚は出ない",
    "お題1つ・ハート順: 非公開の1枚は出ない",
    "横断の新着: 非公開の1枚は出ない",
    TOOL(tipAsk.ROW.pubList),
  ],
  /* 7 の罠の1本と、道具の罠の行だけ。通った1通は片づけが消すので、片づけの行は赤くならない */
  nohp: ["罠の欄が埋まっている", TOOL(tipAsk.ROW.hp)],
  nosplit: [LEG.testNone, LEG.testZero],
  /* ふつうの回が落ちると、0 と 9 の「数える」側の足も赤くなる */
  allsplit: [
    "段が 200 で数えられる",
    "1回目は数える・同じ端末の2回目は数えない・別の端末は数える",
    "段の数の書類は1日1枚",
    "pay は2人",
    "1日1回の印は、回数と日付だけ",
    LEG.normAll,
    LEG.normUp,
    LEG.uuid,
  ],
};
if (!BREAK && BUILD) {
  console.log("\n## 13. 対照: 公開の一覧が非公開を落とさない写し・罠を見ない写し・分けない写し・落としすぎる写しで、狙った足だけが赤くなる");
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

/* ---- 14. 本番で通す道具を、偽の口で回す ---- */
console.log("\n## 14. 本番の確かめの道具（tools/tip/tip_ask.mjs）を偽の口で回す。付箋を書いても鳴る道が無い");
{
  /* 8 で島ぜんぶの枠を埋めて戻したので、その日の枠を新しい日の形にする（道具の1通が 429 にならないように） */
  for (const k of [...STORE.keys()]) if (k.startsWith("islandRate/askall_")) STORE.delete(k);
  const tuid = "tip-e2e-ask-selftest";
  TOKENS["tok-ask"] = tuid;
  /* 道具が本番で使うのと同じ、試しの頭の端末ID（口を直に叩く1本と、面が送る1本） */
  const tcid = testDevice.newTestCid();
  const pageCid = testDevice.newTestCid();
  STORE.set(`islandUsers/${tuid}`, {name: "案内鳥のためし", showName: false, showPhoto: false, tipE2e: true});
  const day = new Date().toISOString().slice(0, 10);
  const TOK = {anon: undefined, tester: "tok-ask", owner: "boss"};
  const io = {
    db: DB,
    cid: tcid,
    who: () => ({uid: tuid, cids: [tcid, pageCid], days: [day]}),
    ready: async () => {},
    /* 面（`AskPrivate.tsx`）が送るのと同じ体。ブラウザはここでは開かない（面の押しどころは本番の回が見る） */
    send: async (text) => {
      const body = {theme: "tip", text, private: true, hp: "", t: 3000, cid: pageCid};
      const r = await call("POST", "/stickies", body, "tok-ask");
      return {status: r.code, json: r.body, id: r.body?.note?.id ?? null, body, signed: true, locked: true, done: r.code === 200, posts: 1};
    },
    api: async (method, path, body, who) => {
      const r = await call(method, path, body, TOK[who]);
      return {status: r.code, body: r.body};
    },
    close: async () => {},
    dropUser: async () => void STORE.delete(`islandUsers/${tuid}`),
    userGone: async () => !STORE.has(`islandUsers/${tuid}`),
  };
  const out = await tipAsk.askRun(io);
  for (const r of out.rows) check(TOOL(r.name), r.ok === true, r.detail);
  check("道具: 途中で止まらない・行がそろう", !out.stopped && out.rows.length === Object.keys(tipAsk.ROW).length,
    out.stopped ?? `${out.rows.length}行`);
  const marks = [tuid, tcid, pageCid];
  const left = [...STORE.entries()].filter(([k, v]) => marks.some((m) => k.includes(m) || JSON.stringify(v ?? {}).includes(m)));
  check("道具: 片づけのあと、偽の置き場に試しの人・端末の字が1つも無い", left.length === 0, left.map(([k]) => k.split("/")[0]).join("・"));
  check("道具: 島ぜんぶの1日の枠を、使ったぶん戻した", !STORE.has(`islandRate/askall_${day}_island`),
    JSON.stringify(STORE.get(`islandRate/askall_${day}_island`) ?? null));

  /* 鳴る道が無い。**本番で1通送っても、あやとに知らせが飛ばない**ことを、口の字で見張る */
  const srcDir = join(FUNCTIONS, "src");
  const trig = readdirSync(srcDir).filter((f) => f.endsWith(".ts")).filter((f) =>
    /\bonDocument(?:Created|Written|Updated|Deleted)\b|\bfirestore\s*\.\s*document\s*\(/.test(
      codeOnly(readFileSync(join(srcDir, f), "utf8"))));
  check("付箋を書いても鳴る道が無い: functions/src に Firestore の書き込みで起きる関数が無い", trig.length === 0,
    trig.join("・"));
  const apiSrc = codeOnly(read("functions/src/islandApi.ts"));
  const HEAD = 'if (method === "POST" && path === "/stickies")';
  const at = apiSrc.indexOf(HEAD);
  const block = at < 0 || apiSrc.indexOf(HEAD, at + 1) >= 0 ? "" : apiSrc.slice(at, closeAt(apiSrc, apiSrc.indexOf("{", at)) + 1);
  const rings = block.match(/\bfetch\s*\(|\.messaging\s*\(|sendMail|liveChatMessages|commentOn|notify/g) ?? [];
  check("付箋を書いても鳴る道が無い: POST /stickies の枝は外へ送らない",
    block.includes("ref.set(") && rings.length === 0,
    `枝 ${block.length}字・外へ送る字 ${rings.join("・") || "無し"}`);
}

console.log(`\n見た数: ${ok + bad}（ok ${ok} / NG ${bad}）`);
if (ok < 20) nothing(`見た数が少なすぎる（${ok}）`);
process.exit(bad ? 1 : 0);
