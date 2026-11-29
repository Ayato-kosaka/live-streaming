/**
 * **Google アカウントのメール・表示名・写真が、口の外へ1字も出ないこと。**
 *
 * ## 何を守っているか（決定の記録 0030）
 *
 * 島は Google でログインする。ログインの合言葉（Firebase の ID トークン）にも、
 * YouTube を読む合言葉の `tokeninfo` の返事にも、**Google アカウントのメール**が
 * ひとりでに入っている。ID トークンには表示名（`name`）と写真（`picture`）も入る。
 * 島はどれも要らない。2026-11-29 まで、表示名は「島に出す名前」の最後の候補で、
 * チャンネルを結んでいない人の付箋の書き手として公開の掲示板に出ていた。
 *
 * `python/google_account_selftest.py` は**字を数えて**「読む所が増えていない」を見る。
 * こちらは**動かして**「読んだものが出ていかない」を見る。字で見る確かめは
 * 「無いこと」しか言えないので、在るべき道（uid だけ返す・YouTube の名前だけ書く）を
 * 偽の値で通して、出口（返り値・Firestore に書く欄・ログ）を全部数える。
 *
 * | | 何を見るか | どう見るか |
 * | --- | --- | --- |
 * | A | 合言葉を開く1か所（`verifiedClaims` / `verifiedUid`）が、**uid と島の印（`tipTest`）だけ**を返す | 偽の admin に、メール・表示名・写真・`identities` の詰まった中身を返させる |
 * | B | 島に出す名前（`islandName` / `nameWrite`）に、**Google の表示名が入る道が無い** | チャンネルの無い書類に表示名が残っている形を食わせる |
 * | C | `tokeninfo` の返事にメールが入っていても、**ログ・書く欄・返り値に出ない** | 成功と失敗の筋書きを全部回し、出た字を `tools/logident.py` で数える |
 *
 * **数えるのは `tools/logident.py` 1か所。** ここで自前のメールの探し方を持つと、
 * 探し方が2つに割れる（`python/logsafe_selftest.py` と同じ決め）。
 *
 * ## 対照（`docs/island-standards.md` §15）
 *
 * **毎回いっしょに、わざと緩めた写しで回して、狙った行が赤くなるか**を見る。
 *
 * | 緩めるもの | 赤くなってほしい行 |
 * | --- | --- |
 * | `verifiedClaims` が中身ごと返す | A |
 * | `islandName` がチャンネルを見ない（前の形） | B |
 * | `tokeninfo` の返事をそのままログに出す | C |
 *
 * 回しかた:
 *
 * ```bash
 * node functions/selftest/google_account_selftest.mjs
 * ```
 */

import {execFileSync, spawnSync} from "node:child_process";
import {cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync}
  from "node:fs";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const REPO = join(FUNCTIONS, "..");
/** 対照は、壊した写しを指すためにここを差し替える */
const LIB = process.env.GA_LIB_DIR || join(FUNCTIONS, "lib");
/* 対照は毎回いっしょに回す。写しの中から自分を呼ぶときは `GA_LIB_DIR` が立つ */
const CONTROL = !process.env.GA_LIB_DIR;

let ok = 0;
let bad = 0;

/**
 * 1件の確かめ。**落ちたときも、偽の値の中身は出さない**（数と札だけ）。
 * @param {string} name 何を見ているか
 * @param {boolean} good 通ったか
 * @param {string} [why] 落ちたときに出す字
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

if (!process.env.GA_LIB_DIR) {
  console.log("# tsc を回して、いまの src から読み込む");
  execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"], {cwd: FUNCTIONS});
}

/* ---------------- 偽の Google アカウント（ぜんぶこしらえもの） ---------------- */

const UID = "fakeUidSelftest000000000001";
const EMAIL = "fake.person+selftest@example.com";
/** 本名のような表示名。**これがどこかに出たら負け** */
const GOOGLE_NAME = "山田 花子にせもの";
const PICTURE = "https://lh3.googleusercontent.com/a/fake-selftest-picture";

/** 本物の `DecodedIdToken` と同じ形。メール・表示名・写真・`identities` が詰まっている */
const CLAIMS = {
  uid: UID, sub: UID, user_id: UID,
  aud: "fake-project", iss: "https://securetoken.google.com/fake-project",
  iat: 1, exp: 2, auth_time: 1,
  email: EMAIL, email_verified: true,
  name: GOOGLE_NAME, picture: PICTURE,
  /* 島が Admin SDK で付ける印（応援所の試しの人）。**これは通ってよい** */
  tipTest: true,
  firebase: {sign_in_provider: "google.com",
    identities: {"google.com": ["100000000000000000001"], "email": [EMAIL]}},
};

/** 出たログ。**あとで全部数える** */
const logs = [];
const fakeFunctions = {
  logger: {
    warn: (...a) => logs.push(a.map(String).join(" ")),
    info: (...a) => logs.push(a.map(String).join(" ")),
    error: (...a) => logs.push(a.map(String).join(" ")),
  },
};
const fakeAdmin = {
  apps: [{}],
  initializeApp: () => {},
  firestore: Object.assign(() => ({collection: () => ({doc: () => ({})})}), {
    FieldValue: {serverTimestamp: () => 0},
  }),
  auth: () => ({verifyIdToken: async () => JSON.parse(JSON.stringify(CLAIMS))}),
};

const nodeRequire = createRequire(import.meta.url);
const loaded = new Map();

/**
 * `lib/<名前>.js` を、偽の admin を渡して読み込む。
 * @param {string} name 拡張子なしの名前
 * @return {object} その module.exports
 */
function load(name) {
  if (loaded.has(name)) return loaded.get(name);
  const file = join(LIB, `${name}.js`);
  const src = readFileSync(file, "utf8");
  const mod = {exports: {}};
  loaded.set(name, mod.exports);
  const req = (id) => {
    if (id === "firebase-admin") return fakeAdmin;
    if (id === "firebase-functions") return fakeFunctions;
    if (id.startsWith("./")) return load(id.slice(2));
    return nodeRequire(id);
  };
  new Function("require", "exports", "module", "__filename", "__dirname", src)(
    req, mod.exports, mod, file, dirname(file),
  );
  loaded.set(name, mod.exports);
  return mod.exports;
}

const {verifiedUid, verifiedClaims} = load("idToken");
const {ownedChannel, linkWrites, islandName, nameWrite, TOKENINFO_URL,
  MINE_URL, ISLAND_CLIENT} = load("youtubeOwner");
if (typeof verifiedUid !== "function" || typeof verifiedClaims !== "function" ||
  typeof islandName !== "function" ||
  typeof nameWrite !== "function" || typeof ownedChannel !== "function") {
  console.error("lib から verifiedUid / islandName / nameWrite / ownedChannel を取り出せなかった");
  process.exit(2);
}

/**
 * 出た字のメールの形を `tools/logident.py` で数える。**探し方はあちら1か所。**
 *
 * チャンネルID・ハンドルは数えない。結べた回に書く欄（`channelId`）と返り値
 * （`@mine-selftest`）には、YouTube の字がわざと入っている——それは Google の
 * 利用者の字ではない。
 * @param {string} text 数える字
 * @return {number} メールの形の数
 */
function idents(text) {
  const run = spawnSync("python3", [join(REPO, "tools", "logident.py")],
    {input: text, encoding: "utf8"});
  const m = /\bemail=(\d+)/.exec(run.stdout ?? "");
  if (!m) {
    console.error("tools/logident.py が数えを返さなかった");
    process.exit(2);
  }
  return Number(m[1]);
}

/**
 * Google アカウントの字（メール・表示名・写真）がいくつ入っているか。
 * メールの形は `logident`、表示名と写真は**そのままの字**で探す（形では分からない）。
 * @param {unknown} v 調べるもの
 * @return {number} 見つかった数
 */
function googleBits(v) {
  const s = typeof v === "string" ? v : JSON.stringify(v ?? null);
  return idents(s) + [EMAIL, GOOGLE_NAME, PICTURE].filter((x) => s.includes(x)).length;
}

/* ---------------- A. 合言葉は uid だけになる ---------------- */

console.log("\n# A. 合言葉を開く1か所が、uid と島の印だけを返す");
{
  const got = await verifiedUid("fake-id-token");
  check("A: uid の字だけが返る", typeof got === "string" && got === UID,
    `型 ${typeof got}`);
  check("A: 返り値に Google アカウントの字が無い", googleBits(got) === 0,
    `${googleBits(got)} 個`);
  const claims = await verifiedClaims("fake-id-token");
  const keys = Object.keys(claims ?? {}).sort().join(",");
  check("A: verifiedClaims が uid と島の印のほかを返さない", keys === "tipTest,uid", keys);
  check("A: 島の印はそのまま通る（試しの人を見分けられる）",
    claims?.uid === UID && claims?.tipTest === true);
  check("A: verifiedClaims の返り値に Google アカウントの字が無い",
    googleBits(claims) === 0, `${googleBits(claims)} 個`);
}

/* ---------------- B. 島に出す名前に、表示名が入る道が無い ---------------- */

console.log("\n# B. 島に出す名前に、Google の表示名が入る道が無い");
{
  const H = "@fake-handle";
  const T = "にせもののチャンネル";
  const CID = "UCzzFAKE000000000000001";
  /* チャンネルを結ぶ前のログインで、表示名が焼かれた書類（2026-11-29 より前の形） */
  const leftover = {name: GOOGLE_NAME, showName: true, lastSeenAt: 1};
  check("B: チャンネルの無い書類の名前（表示名の残り）は読まない",
    islandName(leftover) === "");
  check("B: 空の body の /me は、表示名の残りを書き戻さない",
    nameWrite("", null, leftover) === "");
  const owned = {channelId: CID, handle: "", title: T, thumbnail: ""};
  check("B: チャンネルが結べた回は、チャンネル名で上書きする",
    nameWrite("", owned, leftover) === T);
  check("B: ハンドルがあれば、ハンドルが先",
    nameWrite(H, owned, leftover) === H &&
    islandName({handle: H, name: GOOGLE_NAME, channelId: CID}) === H);
  check("B: 結んだ人の名前は、空の body でもそのまま",
    nameWrite("", null, {name: T, channelId: CID}) === T);
  const outs = [islandName(leftover), nameWrite("", null, leftover),
    nameWrite("", {...owned, title: ""}, leftover)];
  check("B: どの組み合わせでも、表示名が出てこない",
    outs.every((x) => !x.includes(GOOGLE_NAME)), outs.map((x) => x.length).join("/"));
}

/* ---------------- C. tokeninfo のメールは、どこにも出ない ---------------- */

console.log("\n# C. tokeninfo の返事のメールが、ログ・書く欄・返り値に出ない");
{
  /* Google の `tokeninfo` は、`email` の許可があると返事にメールを入れる（本物と同じ形） */
  const INFO = {
    azp: ISLAND_CLIENT, aud: ISLAND_CLIENT, sub: "100000000000000000001",
    scope: "openid https://www.googleapis.com/auth/userinfo.email " +
      "https://www.googleapis.com/auth/userinfo.profile " +
      "https://www.googleapis.com/auth/youtube.readonly",
    email: EMAIL, email_verified: "true", expires_in: "3599",
  };
  const MINE = {id: "UCaaaaaaaaaaaaaaaaaaaaaa", snippet: {customUrl: "@mine-selftest",
    title: "にせもののチャンネル", thumbnails: {default: {url: "https://x.invalid/d.png"}}}};
  const R = (status, body) => ({status, body});
  const plans = [
    ["結べた", {info: R(200, INFO), yt: R(200, {items: [MINE]})}],
    ["よそのアプリの合言葉", {info: R(200, {...INFO, aud: "x", azp: "x"}), yt: R(200, {})}],
    ["YouTube の許可が無い", {info: R(200, {...INFO, scope: "openid email"}), yt: R(200, {})}],
    ["腐った合言葉", {info: R(400, {error: "invalid_token", email: EMAIL}), yt: R(200, {})}],
    ["チャンネルが無い", {info: R(200, INFO), yt: R(200, {items: []})}],
    ["YouTube が 403", {info: R(200, INFO), yt: R(403, {error: {code: 403,
      message: `偽の文面 ${EMAIL}`, errors: [{reason: "forbidden"}]}})}],
  ];
  const outs = [];
  let lines = 0;
  for (const [what, plan] of plans) {
    logs.length = 0;
    const fake = (url) => {
      const a = url === TOKENINFO_URL ? plan.info : url === MINE_URL ? plan.yt : R(404, {});
      return Promise.resolve({ok: a.status >= 200 && a.status < 300, status: a.status,
        json: async () => JSON.parse(JSON.stringify(a.body))});
    };
    const got = await ownedChannel("good-token", fake);
    const writes = {...linkWrites(got),
      name: nameWrite(got.ok ? got.channel.handle : "", got.ok ? got.channel : null, {})};
    const n = googleBits(logs.join("\n"));
    outs.push(n);
    lines += logs.length;
    check(`C: ${what} … ログに Google アカウントの字が出ない`, n === 0,
      `${n} 個（${logs.length} 行）`);
    check(`C: ${what} … 書く欄と返り値に出ない`,
      googleBits(writes) + googleBits(got) === 0);
  }
  /* 0 個が「ログを1行も見ていない」の 0 でないこと（`docs/island-standards.md` §15） */
  check("C: ログは出ている（黙っていない）", lines >= plans.length, `${lines} 行`);
}

/* ---------------- 対照 ---------------- */

/** [名前, どのファイル, 探す字, 置き換える字, 落ちてほしい行] */
const BREAKS = [
  [
    "verifiedClaims が中身ごと返す",
    "idToken.js",
    "const { uid, tipTest } = await admin.auth().verifyIdToken(idToken);\n    return { uid, tipTest };",
    "const t = await admin.auth().verifyIdToken(idToken);\n    return t;",
    "A: verifiedClaims が uid と島の印のほかを返さない",
  ],
  [
    "islandName がチャンネルを見ない（前の形）",
    "youtubeOwner.js",
    "if (!(0, streamEvents_1.clean)(saved.channelId, 64))",
    "if (false)",
    "B: チャンネルの無い書類の名前（表示名の残り）は読まない",
  ],
  [
    "tokeninfo の返事をそのままログに出す",
    "youtubeOwner.js",
    "if (!ib || typeof ib !== \"object\") {",
    "firebase_functions_1.logger.info(\"tokeninfo\", JSON.stringify(ib));\n" +
      "        if (!ib || typeof ib !== \"object\") {",
    "C: 結べた … ログに Google アカウントの字が出ない",
  ],
];

if (CONTROL) {
  console.log("\n# 対照（わざと緩めた写しで回して、狙った行が赤くなるか）");
  /**
   * 壊した写しで、自分をもう一度回す。
   * @param {string|null} file 壊すファイル。null ならそのまま
   * @param {string|null} broken 壊した中身
   * @return {object} spawnSync の返り
   */
  const runCopy = (file, broken) => {
    const box = mkdtempSync(join(tmpdir(), "gacct-"));
    cpSync(LIB, join(box, "lib"), {recursive: true});
    try {
      symlinkSync(join(FUNCTIONS, "node_modules"), join(box, "node_modules"));
    } catch {
      /* 既に在るなら、そのまま */
    }
    if (file !== null) writeFileSync(join(box, "lib", file), broken, "utf8");
    const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
      env: {...process.env, GA_LIB_DIR: join(box, "lib")},
      encoding: "utf8",
    });
    rmSync(box, {recursive: true, force: true});
    return run;
  };

  {
    const run = runCopy(null, null);
    check("壊していない写しは緑のまま", run.status === 0,
      `終了コード ${run.status}`);
  }
  for (const [what, file, from, to, wantRow] of BREAKS) {
    const base = readFileSync(join(LIB, file), "utf8");
    if (!base.includes(from)) {
      check(`${what}: 緩める字が当たる`, false, `${file} に無い`);
      continue;
    }
    const run = runCopy(file, base.replace(from, to));
    const hit = (run.stdout ?? "").includes(`NG   ${wantRow}`);
    const reds = ((run.stdout ?? "").match(/^ {2}NG /gm) ?? []).length;
    check(`${what}: 「${wantRow}」が赤くなる（赤 ${reds} 行）`, run.status === 1 && hit,
      `終了コード ${run.status} / その行が赤い: ${hit}`);
  }
}

console.log(`\n通った ${ok}件 / 落ちた ${bad}件`);
if (ok === 0) {
  console.log("数えるものが1件も無かった。");
  process.exit(2);
}
process.exit(bad ? 1 : 0);
