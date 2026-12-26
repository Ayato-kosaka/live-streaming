/**
 * **`islandUsers.channelId` に、名乗っただけの値が入らないこと。結べなかった理由を捨てないこと。**
 *
 * ## 何を守っているか
 *
 * チャンネルIDは公開の値で、島は `islandUsers/{uid}.channelId` を鍵にして
 * 「その人のもの」を決めている。鍵が言い値だと、ログインできる人は誰でも:
 *
 *   - `GET /cards/mine` … 他人のカードが全部読める
 *   - `POST /stampline/mine` … **他人の「戻らないことば」を上書きできる**
 *     （2026-10-14 に口ごと閉じた。#860）
 *   - `listResidents()` … 他人のキャラクターの絵で島に立てる
 *
 * 3つとも「送られた値を信じず `islandUsers` から引き直す」正しい形で
 * 書いてあった。**引き直した先が言い値だった**ので空回りしていた。
 *
 * もう1つ（#1469）。結べなかったとき、前は**理由を捨てて `null` ひとつ**を返していた。
 * 画面はどの失敗でも「チャンネルが見つからなかった」1枚になり、同意画面で
 * YouTube のチェックを外しただけの人が、何度押しても抜け出せなかった。
 * いまは理由を5つ（`scope` / `quota` / `no-channel` / `bad-token` / `down`）に分けて返す。
 * **書く条件は今までのまま**——結べた回だけ、確かめの取れた値だけ。
 *
 * ## 3つを別々に見る
 *
 * | | 何を見るか | どう見るか |
 * | --- | --- | --- |
 * | A | `ownedChannel()` が、**合言葉の持ち主のチャンネルしか返さない**。失敗は理由つき | `lib/youtubeOwner.js` に偽の Google を渡して動かす |
 * | C | 失敗のどれでも `channelId` を書かない／**前に結んだ値が残る** | 同じ答えを `linkWrites()` に通し、`merge` と同じ重ね方で重ねる |
 * | B | `POST /me` が、**body から chanelId を読む道を1本も持たない**。`link` を返す | `src/islandApi.ts` の字を読む |
 *
 * **B を字で見るのは、`islandApi.ts` を読み込めないから。**
 * あちらは読み込んだ時点で `onRequest` の登録まで走るし、本番の資格情報が
 * この箱に無い（`stampline_mine_selftest.mjs` も同じ理由で `lib/` から読んでいる）。
 * 字で見る確かめは「無いこと」しか言えないので、**A・C で「在るべき道が
 * 1本だけ在ること」を動かして確かめてから**、B で「ほかの道が無いこと」を見る。
 *
 * ## 偽の Google の答え
 *
 * 形は本物の答えに合わせてある（403 は `error.errors[].reason` と
 * `error.details[].reason` の両方を持つ。`tokeninfo` の失敗は 400 `invalid_token`）。
 * 状態番号だけでなく**本文で**理由が決まることを見るため、403 は3通り並べる。
 *
 * ## 対照（`docs/island-standards.md` §13）
 *
 * **毎回いっしょに、わざと緩めた写しで回して、狙った行が赤くなるか**を見る。
 * 緩めるのは `BREAKS` の表（理由を全部 null に戻す・1つに潰す・本文を読まない・
 * 発行先を見ない・形を見ない・`mine=true` を外す・空でも叩く・成功を数えない・
 * `/me` が `link` を返さない・失敗でも `channelId` を書く・言い値を読む・言い値を黙って無視する）。
 *
 * 回しかた:
 *
 * ```bash
 * node functions/selftest/me_channel_selftest.mjs
 * ```
 */

import {execFileSync} from "node:child_process";
import {cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync}
  from "node:fs";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
/** 対照は、壊した写しを指すためにここを差し替える */
const LIB = process.env.ME_LIB_DIR || join(FUNCTIONS, "lib");
const SRC = process.env.ME_SRC_FILE || join(FUNCTIONS, "src", "islandApi.ts");
/* **対照は、毎回いっしょに回す。** 別の合言葉を付けたときだけ回る形に
   すると、CI では一生回らない（`fund_docid_selftest.mjs` と同じ決め）。
   写しの中から自分を呼ぶときは `ME_LIB_DIR` が立つので、そこで止まる。 */
const CONTROL = !process.env.ME_LIB_DIR;

let ok = 0;
let bad = 0;

/**
 * 1件の確かめ。
 * @param {string} name 何を見ているか
 * @param {boolean} good 通ったか
 * @param {string} [why] 落ちたときに出す中身（**偽の字だけ**）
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

/* ---------------- lib を、偽の admin で読み込む ---------------- */

if (!process.env.ME_LIB_DIR) {
  console.log("# tsc を回して、いまの src から読み込む");
  // -b: src が lib より新しいときだけ書き出す（src を変えれば作り直し、型の誤りでは今までどおり落ちる）。
  // Selftests では functions/selftest の見張りが同じ src から同じ lib を1本ずつ作り直していて、1本 10秒がほぼそれだった
  execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"], {cwd: FUNCTIONS});
}

/** 出たログ。**合言葉が1文字も出ていないかを、あとで数える** */
const logs = [];
const fakeFunctions = {
  logger: {
    warn: (...a) => logs.push(a.join(" ")),
    info: (...a) => logs.push(a.join(" ")),
    error: (...a) => logs.push(a.join(" ")),
  },
};
const fakeAdmin = {
  apps: [],
  initializeApp: () => {
    fakeAdmin.apps.push({});
  },
  firestore: Object.assign(() => ({collection: () => ({doc: () => ({})})}), {
    FieldValue: {serverTimestamp: () => 0},
  }),
  storage: () => {
    throw new Error("偽の admin は置き場を持たない");
  },
  auth: () => {
    throw new Error("偽の admin は合言葉を確かめない");
  },
};

const nodeRequire = createRequire(import.meta.url);
const loaded = new Map();

/**
 * `lib/<名前>.js` を、偽の admin を渡して読み込む。**写しは持たない。**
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

const {ownedChannel, linkWrites, linkAnswer, MINE_URL, TOKENINFO_URL,
  ISLAND_CLIENT} = load("youtubeOwner");
if (typeof ownedChannel !== "function" || typeof linkWrites !== "function" ||
  typeof linkAnswer !== "function") {
  console.error("lib/youtubeOwner.js から ownedChannel / linkWrites / linkAnswer を取り出せなかった");
  process.exit(2);
}

/* ---------------- 偽の Google ---------------- */

/** 本物のチャンネル1つ。**ぜんぶ偽の字。** */
const MINE = {
  id: "UCaaaaaaaaaaaaaaaaaaaaaa",
  snippet: {
    customUrl: "@mine-selftest",
    title: "にせもののチャンネル",
    thumbnails: {default: {url: "https://x.invalid/d.png"},
      medium: {url: "https://x.invalid/m.png"}},
  },
};
/** 他人のチャンネル。**合言葉では絶対に出てこない相手** */
const OTHER_ID = "UCbbbbbbbbbbbbbbbbbbbbbb";
/** 前に結んであった値。**失敗のどれでも、これが残ること** */
const PREV = {channelId: "UCcccccccccccccccccccccc", photo: "https://x.invalid/prev.png"};

/** 島の合言葉だと `tokeninfo` が言う答え */
const INFO_OK = {
  azp: ISLAND_CLIENT, aud: ISLAND_CLIENT, sub: "1",
  scope: "openid https://www.googleapis.com/auth/userinfo.email " +
    "https://www.googleapis.com/auth/youtube.readonly",
  expires_in: "3599",
};

/** Google の 403 の答え（形は本物と同じ。文面は偽） */
const g403 = (reason, info, status = "PERMISSION_DENIED") => ({
  error: {
    code: 403,
    message: "偽の文面。これがログに出たら負け",
    errors: [{message: "偽", domain: "global", reason}],
    status,
    ...(info ? {details: [{"@type": "type.googleapis.com/google.rpc.ErrorInfo",
      reason: info, domain: "googleapis.com"}]} : {}),
  },
});

/**
 * 答え1つ。`body` は json() が返すもの。`"throw"` は通信の失敗、`"hang"` は時間切れまで返さない。
 * @param {number} status 状態番号
 * @param {unknown} body 本文
 * @return {object} 偽の答え
 */
const R = (status, body) => ({status, body});
const THROW = "throw";
const HANG = "hang";

/**
 * 筋書き。**どの口に、何を返すか。** `info` は tokeninfo、`yt` は YouTube。
 * `want` は決まるべき理由（`ok` は結べる）。`ytCalls` は YouTube を叩いてよい回数。
 */
const CASES = [
  ["ふつうに結べる", {info: R(200, INFO_OK), yt: R(200, {items: [MINE]})}, "ok", 1],
  ["403 insufficientPermissions（本文つき） → scope",
    {info: R(200, {...INFO_OK, scope: undefined}),
      yt: R(403, g403("insufficientPermissions", "ACCESS_TOKEN_SCOPE_INSUFFICIENT"))},
    "scope", 1],
  ["403 で details だけが ACCESS_TOKEN_SCOPE_INSUFFICIENT → scope",
    {info: R(200, {...INFO_OK, scope: undefined}),
      yt: R(403, {error: {code: 403, details: [{reason: "ACCESS_TOKEN_SCOPE_INSUFFICIENT"}]}})},
    "scope", 1],
  ["tokeninfo の許可に YouTube が無い → scope（YouTube を叩かない）",
    {info: R(200, {...INFO_OK, scope: "openid https://www.googleapis.com/auth/userinfo.email"}),
      yt: R(200, {items: [MINE]})},
    "scope", 0],
  ["403 quotaExceeded → quota",
    {info: R(200, INFO_OK), yt: R(403, g403("quotaExceeded"))}, "quota", 1],
  ["403 rateLimitExceeded → quota",
    {info: R(200, INFO_OK), yt: R(403, g403("rateLimitExceeded"))}, "quota", 1],
  ["429 → quota", {info: R(200, INFO_OK), yt: R(429, {})}, "quota", 1],
  ["403 accessNotConfigured → down",
    {info: R(200, INFO_OK), yt: R(403, g403("accessNotConfigured", "SERVICE_DISABLED"))},
    "down", 1],
  ["403 で本文が読めない → down",
    {info: R(200, INFO_OK), yt: R(403, THROW)}, "down", 1],
  ["YouTube が 500 → down", {info: R(200, INFO_OK), yt: R(500, {})}, "down", 1],
  ["YouTube が時間切れ → down", {info: R(200, INFO_OK), yt: HANG}, "down", 1],
  ["YouTube に届かない → down", {info: R(200, INFO_OK), yt: THROW}, "down", 1],
  ["200 で items が空 → no-channel",
    {info: R(200, INFO_OK), yt: R(200, {items: []})}, "no-channel", 1],
  ["200 で items の欄が無い → no-channel",
    {info: R(200, INFO_OK), yt: R(200, {kind: "youtube#channelListResponse",
      pageInfo: {totalResults: 0}})}, "no-channel", 1],
  ["id の欄が無い → down（「無い」ではない）",
    {info: R(200, INFO_OK), yt: R(200, {items: [{snippet: {title: "からっぽ"}}]})}, "down", 1],
  ["id が UC+22字の形でない → down",
    {info: R(200, INFO_OK), yt: R(200, {items: [{id: "notachannel", snippet: {}}]})},
    "down", 1],
  ["YouTube が 401 → bad-token",
    {info: R(200, INFO_OK), yt: R(401, {error: {code: 401, errors: [{reason: "authError"}]}})},
    "bad-token", 1],
  ["aud 違い（よそのアプリの合言葉） → bad-token（YouTube を叩かない）",
    {info: R(200, {...INFO_OK, aud: "1-other.apps.googleusercontent.com",
      azp: "1-other.apps.googleusercontent.com"}), yt: R(200, {items: [MINE]})},
    "bad-token", 0],
  ["tokeninfo が 400 invalid_token → bad-token",
    {info: R(400, {error: "invalid_token", error_description: "Invalid Value"}),
      yt: R(200, {items: [MINE]})}, "bad-token", 0],
  ["tokeninfo が 503 → down（「腐っている」と言わない）",
    {info: R(503, {}), yt: R(200, {items: [MINE]})}, "down", 0],
  ["tokeninfo が時間切れ → down", {info: HANG, yt: R(200, {items: [MINE]})}, "down", 0],
];

/** 叩いた記録。URL・やりかた・ヘッダ・本文 */
let calls = [];

/**
 * 偽の `fetch`。**筋書きどおりに返す。** 時間切れは `signal` が止めるまで返さない。
 * @param {object} plan `{info, yt}`
 * @return {Function} fetch のかわり
 */
const fakeFetch = (plan) => (url, init) => {
  calls.push({url, method: init?.method ?? "GET",
    auth: init?.headers?.authorization ?? "", body: init?.body ?? ""});
  const a = url === TOKENINFO_URL ? plan.info : url === MINE_URL ? plan.yt : R(404, {});
  if (a === THROW) return Promise.reject(new TypeError("fetch failed"));
  if (a === HANG) {
    return new Promise((_, no) => {
      init.signal.addEventListener("abort", () => {
        const e = new Error("This operation was aborted");
        e.name = "AbortError";
        no(e);
      });
    });
  }
  return Promise.resolve({
    ok: a.status >= 200 && a.status < 300,
    status: a.status,
    json: async () => {
      if (a.body === THROW) throw new SyntaxError("Unexpected token <");
      return a.body;
    },
  });
};

/** 時間切れの筋書きを待つ上限。本物（6秒）を待たない */
const QUICK_MS = 60;

/* ---------------- A. `ownedChannel()` を動かす ---------------- */

console.log("\n# A. 合言葉の持ち主のチャンネルしか返さない");
{
  calls = [];
  const got = await ownedChannel("good-token", fakeFetch(CASES[0][1]));
  check("合言葉が通れば、そのチャンネルが返る",
    got?.ok === true && got.channel?.channelId === MINE.id, JSON.stringify(got));
  check("ハンドルも、YouTube が言ったほうを使う",
    got?.channel?.handle === "@mine-selftest", String(got?.channel?.handle));
  check("顔も、YouTube が言ったほうを使う",
    got?.channel?.thumbnail === "https://x.invalid/m.png", String(got?.channel?.thumbnail));
  check("他人のチャンネルは、どうやっても返らない",
    got?.channel?.channelId !== OTHER_ID, String(got?.channel?.channelId));

  console.log("\n# A2. 叩く先に、他人を指す手がかりが1つも無い。合言葉は URL に出さない");
  check("`mine=true` が付いている", MINE_URL.includes("mine=true"), MINE_URL);
  check("`id=` が付いていない", !/[?&]id=/.test(MINE_URL), MINE_URL);
  check("`forHandle=` が付いていない", !MINE_URL.includes("forHandle"), MINE_URL);
  const yt = calls.filter((c) => c.url === MINE_URL);
  const info = calls.filter((c) => c.url === TOKENINFO_URL);
  check("YouTube を叩いたのは1回だけ", yt.length === 1, `${yt.length} 回`);
  check("発行先（tokeninfo）を、YouTube より先に1回だけ訊く",
    info.length === 1 && calls[0]?.url === TOKENINFO_URL,
    calls.map((c) => c.url).join(" → "));
  check("ほかの先を1つも叩かない", calls.length === 2, `${calls.length} 回`);
  check("tokeninfo へは POST の本文で渡す（URL に出さない）",
    info[0]?.method === "POST" && info[0]?.body.includes("good-token") &&
      !info[0]?.url.includes("good-token"),
    `${info[0]?.method} ${info[0]?.url}`);
  check("YouTube へは Authorization に載せる（URL に出さない）",
    yt[0]?.auth === "Bearer good-token" && !yt[0]?.url.includes("good-token"),
    String(yt[0]?.url));
}

console.log("\n# A3. 偽の Google の答えごとに、理由が決まる");
/** C で使う。筋書きの名前 → 答え */
const answers = [];
for (const [name, plan, want, ytCalls] of CASES) {
  calls = [];
  const got = await ownedChannel("good-token", fakeFetch(plan), QUICK_MS);
  answers.push([name, got]);
  const why = got?.ok ? "ok" : got?.why;
  check(name, why === want, `${JSON.stringify(got)}（${want} のはず）`);
  const n = calls.filter((c) => c.url === MINE_URL).length;
  if (ytCalls === 0) {
    check(`  └ YouTube を叩かない（${name.split(" →")[0]}）`, n === 0, `${n} 回`);
  }
}

console.log("\n# A3b. 合言葉そのものが使えない → bad-token（叩かない）");
for (const [name, token] of [
  ["合言葉が空", ""],
  ["合言葉が文字列でない", null],
  ["合言葉に改行が混ざっている", "aaa\nbbb"],
  ["合言葉に空白が混ざっている", "aaa bbb"],
]) {
  /* **偽の Google は「結べる」と答える。** 形の見張りが外れたら、ここが ok に化けて赤くなる */
  const got = await ownedChannel(token, fakeFetch(CASES[0][1]));
  answers.push([name, got]);
  check(`${name} → bad-token`, got?.ok === false && got?.why === "bad-token",
    JSON.stringify(got));
}

console.log("\n# A4. 叩かなくてよい回は、叩かない（割り当てを削らない）");
for (const [name, token] of [
  ["合言葉が空", ""],
  ["合言葉が undefined", undefined],
  ["形の違う合言葉", "aaa bbb"],
]) {
  calls = [];
  await ownedChannel(token, fakeFetch(CASES[0][1]));
  check(`${name} → YouTube を1回も叩かない`, calls.length === 0,
    `${calls.length} 回`);
}

console.log("\n# A5. ログは状態番号と理由の英字だけ。うまくいった回も数える");
{
  const all = logs.join("\n");
  check("合言葉が出ていない",
    !all.includes("good-token") && !all.includes("Bearer"), all.slice(0, 120));
  check("チャンネルIDが出ていない", !all.includes("UC"), all.slice(0, 120));
  check("Google の文面が出ていない", !all.includes("偽"), all.slice(0, 120));
  const fails = logs.filter((l) => l.startsWith("youtube mine failed"));
  const shape = /^youtube mine failed (scope|quota|no-channel|bad-token|down) [a-z]+ (\d{3}|-) [A-Za-z_]+$/;
  const off = fails.filter((l) => !shape.test(l));
  check("失敗の行は「理由・どこで・状態番号・理由の英字」だけ", fails.length > 0 && off.length === 0,
    off.slice(0, 2).join(" / "));
  check("403 の行に、YouTube の理由の英字が残る",
    fails.some((l) => / youtube 403 insufficientPermissions$/.test(l)) &&
      fails.some((l) => / youtube 403 quotaExceeded$/.test(l)),
    fails.filter((l) => l.includes(" 403 ")).join(" / "));
  const oks = logs.filter((l) => l === "youtube mine ok").length;
  const wantOk = answers.filter(([, g]) => g?.ok).length + 1;
  check("うまくいった回も1行数える", oks === wantOk, `${oks} 行（${wantOk} のはず）`);
  console.log(`  出たログ: ${logs.length} 行`);
}

/* ---------------- C. 失敗のどれでも書かない。前の値が残る ---------------- */

console.log("\n# C. 失敗のどれでも channelId を書かない／前に結んだ値が残る");
for (const [name, got] of answers) {
  const w = linkWrites(got);
  /* `ref.set(patch, {merge: true})` と同じ重ね方 */
  const after = {...PREV, ...w};
  if (got?.ok) {
    check(`${name}: 結べた回は、確かめた値で書く`,
      w.channelId === MINE.id && after.channelId === MINE.id && w.photo === "https://x.invalid/m.png",
      JSON.stringify(w));
    continue;
  }
  check(`${name}: channelId も顔も書かない`, Object.keys(w).length === 0, JSON.stringify(w));
  check(`${name}: 前に結んだ値が残る`,
    after.channelId === PREV.channelId && after.photo === PREV.photo, JSON.stringify(after));
  const a = linkAnswer(got);
  check(`${name}: 画面には理由の英字だけ返す`,
    a?.ok === false && a?.why === got?.why && Object.keys(a).length === 2, JSON.stringify(a));
}
check("訊かなかった回（合言葉が来なかった）は、何も書かない・何も返さない",
  Object.keys(linkWrites(null)).length === 0 && linkAnswer(null) === undefined);

/* ---------------- B. `POST /me` に、言い値を読む道が無い ---------------- */

console.log("\n# B. `POST /me` が、body からチャンネルを読まない。理由を返す");
{
  const src = readFileSync(SRC, "utf8");
  /* **コメントを落としてから数える**（`docs/island-audit.md` の決まり。
     「前はこうしていた」と書いた注を、直っていない証拠として数えない）。 */
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
  /* `body.channelId` に触れてよいのは**断る行の1本だけ。**
     値として使う行（`clean(body.channelId, …)` など）は1本も無い。 */
  const chLines = (code.match(/.*body\.channelId.*/g) ?? []).map((x) => x.trim());
  check("`body.channelId` に触るのは、断る行の1本だけ",
    chLines.length === 1 && chLines[0].includes("!== undefined"),
    chLines.join(" / "));
  check("`body.handle` を読む行が1本も無い",
    !/body\.handle/.test(code),
    (code.match(/.*body\.handle.*/) ?? [""])[0].trim());
  check("`body.thumbnail` を読む行が1本も無い",
    !/body\.thumbnail/.test(code),
    (code.match(/.*body\.thumbnail.*/) ?? [""])[0].trim());
  check("`body.title` を読む行が1本も無い",
    !/body\.title/.test(code),
    (code.match(/.*body\.title.*/) ?? [""])[0].trim());
  check("`ownedChannel(` を通っている",
    /ownedChannel\(body\.ytToken\)/.test(code));
  /* **言い値を送られたら断る。** 黙って無視するだけだと、塞がったことを
     本番で確かめる手がかりが1つも残らない（`docs/island-api.md` 7章）。 */
  check("`body.channelId` が在ったら 400 で断る",
    /body\.channelId !== undefined/.test(code) &&
      /channelId not accepted/.test(code));
  /* **断るのは、合言葉を見るより前。** あとに置くと、確かめるのに本物の
     ログインが要る＝書く側を叩かないと確かめられない。 */
  const meHead = code.slice(code.indexOf('path === "/me"')).slice(0, 1200);
  check("断る判定が、合言葉を見るより前に在る",
    meHead.indexOf("channelId not accepted") <
      meHead.indexOf("^Bearer (.+)$"),
    `断り ${meHead.indexOf("channelId not accepted")} / ` +
      `合言葉 ${meHead.indexOf("^Bearer (.+)$")}`);
  check("`owned` は、結べた答え（`got.ok`）からしか来ない",
    /const owned = got && got\.ok \? got\.channel : null;/.test(code));
  check("`channelId` に入るのは `owned` から来た値だけ",
    /const channelId = owned\?\.channelId \?\? "";/.test(code));

  /* ここから下は `/me` の中だけを見る（ほかの口の `patch` を数えない） */
  const at = code.indexOf('path === "/me"');
  const end = code.indexOf("return;\n      }", code.indexOf("res.json({", at));
  const me = code.slice(at, end > at ? end : at + 6000);
  check("合言葉が来た回だけ訊く（空の body で YouTube を叩かない）",
    /body\.ytToken !== undefined \? await ownedChannel\(body\.ytToken\) : null/.test(me));
  check("チャンネルと顔は `linkWrites(got)` からだけ書く",
    /Object\.assign\(patch, linkWrites\(got\)\)/.test(me) &&
      !/patch\.channelId\s*=/.test(me) && !/patch\.photo\s*=/.test(me),
    (me.match(/.*patch\.(channelId|photo)\s*=.*/) ?? [""])[0].trim());
  check("`merge` で書く（書かなかった欄は前の値が残る）",
    /ref\.set\(patch, \{merge: true\}\)/.test(me));
  check("`channelId` を消す・空で上書きする行が無い",
    !/FieldValue\.delete/.test(me) && !/channelId:\s*(null|""|undefined)/.test(me),
    (me.match(/.*(FieldValue\.delete|channelId:\s*(null|""|undefined)).*/) ?? [""])[0].trim());
  check("`/me` が `link` を返す（結んだ結果を捨てない）",
    /link: linkAnswer\(got\)/.test(me));
  /* 自分のキャラクターは、保存してあるチャンネルと図鑑の突き合わせだけで決める（決定の記録 0149）。
     読めなかった回は欄ごと返さない（`null`＝居ない、と言い切らない） */
  check("`/me` の `icon` は、保存してあるチャンネルを図鑑で引いた答え",
    /const mine = myCh \? await charactersByChannel\(\) : null;/.test(me) &&
      /icon: mine \? \(mine\.get\(myCh\) \?\? null\) : undefined/.test(me));

  /* **言い値を別の名前で受け直していないか。** 上の4つを避けても、
     `clean(body.ch, 64)` のような行が1本在れば穴は戻る。だから
     「どの欄を body から読んでいるか」を数えて、**本人が決めるもの
     （`nickname` / `showName` / `showPhoto`）以外が1つも無い**ことを見る。
     `ytToken` は合言葉で、チャンネルを指す値ではない。 */
  /* 断る行（`body.channelId !== undefined`）は**値を読んでいない**ので、
     数える前に外す。上で「その行が1本だけ在ること」は別に見てある。 */
  const inMe = code
    .slice(code.indexOf('path === "/me"'))
    .slice(0, 3000)
    .replace(/body\.channelId !== undefined/g, "");
  const MINE_OK = new Set(["nickname", "showName", "showPhoto", "ytToken"]);
  const read = [...inMe.matchAll(/body\.([A-Za-z]+)/g)]
    .map((m) => m[1])
    .filter((k) => !MINE_OK.has(k));
  check("`/me` が body から読むのは、本人が決める欄だけ",
    read.length === 0, [...new Set(read)].join(" / "));
}

/* ---------------- 対照 ---------------- */

/** [名前, どのファイル, 探す字, 置き換える字, 落ちてほしい行] */
const BREAKS = [
  [
    "理由を全部 null に戻す（前の形）",
    "lib",
    "return { ok: false, why };",
    "return null;",
    "403 insufficientPermissions（本文つき） → scope",
  ],
  [
    "理由を1つ（down）に潰す",
    "lib",
    "return { ok: false, why };",
    "return { ok: false, why: \"down\" };",
    "200 で items が空 → no-channel",
  ],
  [
    "403 の本文を読まない（状態番号だけで決める）",
    "lib",
    "const rs = reasonsOf(await bodyOf(res));",
    "const rs = [];",
    "403 quotaExceeded → quota",
  ],
  [
    "合言葉の発行先を見なくする",
    "lib",
    "(ib === null || ib === void 0 ? void 0 : ib.aud) !== exports.ISLAND_CLIENT && ",
    "false && ",
    "aud 違い（よそのアプリの合言葉） → bad-token（YouTube を叩かない）",
  ],
  [
    "チャンネルIDの形を見なくする",
    "lib",
    "/^UC[A-Za-z0-9_-]{22}$/.test(channelId)",
    "true",
    "id の欄が無い → down（「無い」ではない）",
  ],
  [
    "`mine=true` を外す",
    "lib",
    "?part=snippet&mine=true&maxResults=1",
    "?part=snippet&maxResults=1",
    "`mine=true` が付いている",
  ],
  [
    "形の違う合言葉を落とさなくする",
    "lib",
    "/^[A-Za-z0-9._~+/=-]+$/.test(token)",
    "true",
    "合言葉に改行が混ざっている → bad-token",
  ],
  [
    "合言葉が空でも叩きに行く",
    "lib",
    ["if (!token)\n        return no(", "if (false)\n        return no("],
    ["/^[A-Za-z0-9._~+/=-]+$/.test(token)", "true"],
    "合言葉が空 → YouTube を1回も叩かない",
  ],
  [
    "うまくいった回を数えない",
    "lib",
    "firebase_functions_1.logger.info(\"youtube mine ok\");",
    "",
    "うまくいった回も1行数える",
  ],
  [
    "`/me` が `link` を返さない（前の形）",
    "src",
    "link: linkAnswer(got),",
    "",
    "`/me` が `link` を返す（結んだ結果を捨てない）",
  ],
  [
    "失敗でも `channelId` を書く",
    "src",
    "Object.assign(patch, linkWrites(got));",
    "patch.channelId = channelId;",
    "チャンネルと顔は `linkWrites(got)` からだけ書く",
  ],
  [
    "`POST /me` に言い値を読む行を戻す",
    "src",
    'const channelId = owned?.channelId ?? "";',
    'const channelId = clean(body.channelId, 64);',
    "`body.channelId` に触るのは、断る行の1本だけ",
  ],
  [
    "言い値を断らず、黙って無視する",
    "src",
    "if (body.channelId !== undefined) {",
    "if (false) {",
    "`body.channelId` が在ったら 400 で断る",
  ],
];

if (CONTROL) {
  console.log("\n# 対照（わざと緩めた写しで回して、狙った行が赤くなるか）");
  const libSrc = readFileSync(join(LIB, "youtubeOwner.js"), "utf8");
  const srcSrc = readFileSync(SRC, "utf8");

  /**
   * 壊した写しで、自分をもう一度回す。
   * @param {string|null} brokenLib 壊した `youtubeOwner.js`。null ならそのまま
   * @param {string|null} brokenSrc 壊した `islandApi.ts`。null ならそのまま
   * @return {object} spawnSync の返り
   */
  const runCopy = (brokenLib, brokenSrc) => {
    const box = mkdtempSync(join(tmpdir(), "mechan-"));
    cpSync(LIB, join(box, "lib"), {recursive: true});
    try {
      symlinkSync(join(FUNCTIONS, "node_modules"), join(box, "node_modules"));
    } catch {
      /* 既に在るなら、そのまま */
    }
    if (brokenLib !== null) {
      writeFileSync(join(box, "lib", "youtubeOwner.js"), brokenLib, "utf8");
    }
    let srcPath = SRC;
    if (brokenSrc !== null) {
      srcPath = join(box, "islandApi.ts");
      writeFileSync(srcPath, brokenSrc, "utf8");
    }
    const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
      env: {...process.env, ME_LIB_DIR: join(box, "lib"), ME_SRC_FILE: srcPath},
      encoding: "utf8",
    });
    rmSync(box, {recursive: true, force: true});
    return run;
  };

  {
    const run = runCopy(null, null);
    check("壊していない写しは緑のまま", run.status === 0,
      `終了コード ${run.status} / ${(run.stdout ?? "").slice(-300)}`);
  }
  for (const [what, which, from, to, wantRow] of BREAKS) {
    const base = which === "lib" ? libSrc : srcSrc;
    /* 2か所いっぺんに緩めないと表に出ないものがある（空の合言葉は、
       形の見張りにも引っかかるので、片方だけ外しても落ちない）。
       **だから「何を緩めたか」を配列でも書けるようにしてある。** */
    const pairs = Array.isArray(from) ? [from, to] : [[from, to]];
    let broken = base;
    let missing = "";
    for (const [f, t] of pairs) {
      if (!broken.includes(f)) {
        missing = f;
        break;
      }
      broken = broken.replace(f, t);
    }
    if (missing) {
      check(`${what}: 緩める字が当たる`, false, `「${missing}」が ${which} に無い`);
      continue;
    }
    const run = which === "lib" ? runCopy(broken, null) : runCopy(null, broken);
    const hit = (run.stdout ?? "").includes(`NG   ${wantRow}`);
    /* 何行赤くなったかも出す（PR に貼って、効き目の広さを見せる） */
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
