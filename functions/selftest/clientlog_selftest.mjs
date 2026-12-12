/**
 * `POST /island-api/clientlog`（画面で起きた出来事。決定の記録 0086・`docs/island-api.md` 16章）の確かめ。
 * **偽の値だけで回す。** Cloud Logging にも Firestore にも1バイトも触らない。
 *
 * ## 何を守っているか
 *
 * 誰でも叩ける口で、返事はいつも中身の無い 204。だから「断られた」は返事では見えない。
 * **どの足も「書いた行」と「1日の枠を引いた回数」で見る。**
 *
 * | 足 | 見るもの |
 * | --- | --- |
 * | pass | 正しい体 → 204・`clientlog` の印の1行（構造化）。種類・道・版・端末・時刻が入る |
 * | beacon | 同じ体を字（sendBeacon の `text/plain`）で送っても1行 |
 * | shape | 形の違う体（知らない種類・道・版・端末・段・字でない字・時刻）→ 204・0行・枠を引かない |
 * | big | 2KB を超える体 → 204・0行・枠を引かない（ちょうどは通る） |
 * | daily | 1人1日の枠で止まる（51件目から0行） |
 * | minute | 口ぜんぶの1分の枠で止まる。次の1分には戻る |
 * | trust | **体の uid を信じない。** uid は合言葉からだけ。枠の鍵も合言葉の uid（無ければ端末ID） |
 * | query | 道の問い合わせの字と `#` から先を書かない |
 * | scrub | 字と履歴に、URL の問い合わせ・メール・二重引用符の中の入力を書かない |
 * | extras | 決めた欄のほか（名前・メール・本文・IP・端末ID）を書かない |
 * | clip | 字は先頭200字、履歴は先頭8行 |
 * | quiet | 枠・合言葉・書き先が落ちても 204（投げない） |
 * | method | POST 以外は 204・0行。ほかの道は扱わない |
 *
 * あわせて、**画面（`site/components/clientlog/send.ts`）と口が同じ種類の並び・同じ上限・同じ削り方を
 * 持っているか**を見る（2か所に別の数を置かない）。
 *
 * ## 先に「通る」ことを見る（`docs/island-standards.md` §15）
 *
 * 偽物が壊れていると全部が捨てられて「守れている」に見える。最初に正しい体が1行になることを見て、
 * 通らなければ 2 で落ちる。
 *
 * ## 対照
 *
 * 書き出した `lib/clientLog.js` の守りを1本ずつ外した写しで回して、**狙った足だけが赤くなる**ことを見る
 * （`BREAKS`）。当たらない細工は 2。
 *
 *     node functions/selftest/clientlog_selftest.mjs
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import Module from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const ROOT = join(FUNCTIONS, "..");

/**
 * 確かめられないまま終わる。**数字を1つも出さずに落ちる。**
 * @param {string} why 何が無かったか
 */
function nothing(why) {
  console.error(`確かめられない: ${why}`);
  process.exit(2);
}

console.log("# tsc を回して、いまの src から書き出す");
execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"], {cwd: FUNCTIONS});
const SRC = readFileSync(join(FUNCTIONS, "lib/clientLog.js"), "utf8");

/* ログは手元で拾う。**本物の logger を通さない**（書いた物を見るため） */
const LOGS = [];
globalThis.__clientLogFakeFF = {
  logger: {
    info: (...a) => LOGS.push(a),
    warn: (...a) => LOGS.push(a),
    error: (...a) => LOGS.push(a),
  },
};
const FF = 'require("firebase-functions")';
if (!SRC.includes(FF)) nothing("lib/clientLog.js が firebase-functions を読んでいない");

/**
 * 書き出した字から、モジュールを1つ組み立てる（ファイルは書かない）。
 * `./askGuard` は本物（lib/ の隣）を読む。
 * @param {string} src 字
 * @param {string} tag 名前（写しごとに変える）
 * @return {object} exports
 */
function load(src, tag) {
  const filename = join(FUNCTIONS, "lib", `clientLog.${tag}.js`);
  const m = new Module(filename);
  m.filename = filename;
  m.paths = Module._nodeModulePaths(dirname(filename));
  m._compile(src.replace(FF, "globalThis.__clientLogFakeFF"), filename);
  return m.exports;
}

/* ---------------- 守りを外す（対照） ---------------- */

/* 名前 → [当てる字, 置き換え, 赤くなるはずの足（並び）] */
const BREAKS = {
  nosize: [/if \(bytes > exports\.CLIENTLOG_MAX_BYTES\)/, "if (false)", ["big"]],
  nokind: [/if \(!KINDS\.has\(kind\)\)\s*return "unknown kind";/, "", ["shape"]],
  /* 枠は引くが、答えを見ない（引いた回数を見る足を巻き込まない） */
  noquota: [
    /if \(!\(await deps\.takeQuota\(key, "clientlog", exports\.CLIENTLOG_PER_DAY\)\)\)/,
    'if (!(await deps.takeQuota(key, "clientlog", exports.CLIENTLOG_PER_DAY)) && false)',
    ["daily"],
  ],
  nominute: [/if \(allThisMinute >= exports\.CLIENTLOG_PER_MIN_ALL\)\s*return false;/, "", ["minute"]],
  bodyuid: [/let uid = null;/, "let uid = (q.body && q.body.uid) || null;", ["trust"]],
  noquery: [/const p = v\.split\(\/\[\?#\]\/\)\[0\];/, "const p = v;", ["query"]],
  noscrub: [/function scrub\(s\) \{[\s\S]*?\n\}/, "function scrub(s) {\n    return s;\n}", ["scrub"]],
  spread: [/const line = \{ kind, path, build/, "const line = { ...b, kind, path, build", ["trust", "extras"]],
  noclip: [/\.slice\(0, exports\.CLIENTLOG_MSG_MAX\)/, "", ["clip"]],
  nostack: [/\.slice\(0, exports\.CLIENTLOG_STACK_LINES\)/, "", ["clip"]],
  nocatch: [/try \{\s*await take\(q, deps\);\s*\}\s*catch \(_a\) \{[^}]*\}/, "await take(q, deps);", ["quiet"]],
};

/* ---------------- 偽物 ---------------- */

const T0 = Date.UTC(2026, 11, 12, 13, 0, 5);
const CID = "cid-fake-0123456789";
const GOOD_TOKEN = "tok-fake-me";

/**
 * 画面が送るのと同じ形の体（`site/components/clientlog/send.ts` の `bodyOf`）。
 * @param {object} o 足すもの・替えるもの
 * @return {object} 体
 */
const body = (o = {}) => ({
  kind: "error",
  path: "/island/bulgaria",
  msg: "TypeError: Cannot read properties of undefined (reading 'pick')",
  stack: "TypeError: x\n    at a (https://ayato-arigato.com/_next/static/chunks/app/page-1.js:1:2)",
  build: "2026-12-12T23:03:17.123Z",
  device: "phone/youtube",
  at: T0 - 1000,
  cid: CID,
  ...o,
});

/**
 * 1本ぶんの偽の口を組む。
 * @param {object} mod 組み立てたモジュール
 * @param {{quota?: number, write?: boolean}} o 1日の枠をいくつにするか・書き先を差し替えるか
 * @return {object} 叩く関数と数え
 */
function rig(mod, o = {}) {
  mod.resetClientLogForTest();
  const st = {lines: [], quota: [], uidOf: 0, now: T0};
  const deps = {
    uidOf: async (t) => {
      st.uidOf += 1;
      if (t === GOOD_TOKEN) return "uid-fake-me";
      throw new Error("bad token");
    },
    /* 鍵ごとに数える（`islandApi.ts` の `takeQuota` は `<種類>_<日>_<鍵>` の書類1枚） */
    takeQuota: async (key, kind, limit) => {
      st.quota.push({key, kind, limit});
      const n = st.quota.filter((q) => q.key === key && q.kind === kind).length;
      return n <= Math.min(limit, o.quota ?? limit);
    },
    now: () => st.now,
  };
  if (o.write !== false) deps.write = (line) => st.lines.push(line);
  /**
   * 1回叩く。
   * @param {object} q method/path/body/bytes/auth
   * @return {Promise<{handled: boolean, status: number, ended: boolean}>} 結果
   */
  const hit = async (q) => {
    const r = {status: 200, ended: false, cache: ""};
    const res = {
      set: (k, v) => {
        if (k === "Cache-Control") r.cache = v;
        return res;
      },
      status: (n) => {
        r.status = n;
        return res;
      },
      end: () => {
        r.ended = true;
        return res;
      },
    };
    const b = q.body;
    const bytes = q.bytes !== undefined ? q.bytes :
      Buffer.byteLength(typeof b === "string" ? b : JSON.stringify(b ?? {}));
    const handled = await mod.handleClientLog(
      {method: q.method ?? "POST", path: q.path ?? "/clientlog", auth: q.auth, body: b, bytes},
      res, deps);
    return {handled, ...r};
  };
  return {st, hit, deps};
}

/**
 * 足をぜんぶ回す。名前 → 通ったか。
 * @param {object} mod 組み立てたモジュール
 * @return {Promise<Map<string, {ok: boolean, why: string}>>} 結果
 */
async function suite(mod) {
  const out = new Map();
  const put = (name, ok, why = "") => out.set(name, {ok: !!ok, why});
  const safe = async (name, fn) => {
    try {
      await fn();
    } catch (e) {
      put(name, false, `投げた: ${String(e?.message ?? e).slice(0, 80)}`);
    }
  };

  // 通る（§15。ここが落ちたら他を数えない）
  await safe("pass", async () => {
    const {st, hit} = rig(mod);
    const r = await hit({body: body()});
    const l = st.lines[0];
    put("pass", r.handled && r.status === 204 && r.ended && r.cache === "no-store" &&
      st.lines.length === 1 && l.kind === "error" && l.path === "/island/bulgaria" &&
      l.build === "2026-12-12T23:03:17.123Z" && l.device === "phone/youtube" &&
      l.at === new Date(T0 - 1000).toISOString() && /reading 'pick'/.test(l.msg ?? "") &&
      Array.isArray(l.stack) && l.stack.length === 2 &&
      st.quota.length === 1 && st.quota[0].key === CID && st.quota[0].kind === "clientlog",
    `status ${r.status} / 行 ${st.lines.length} / ${JSON.stringify(l ?? null).slice(0, 160)}`);
    // 書き先を省くと、logger.warn の構造化の1行（印は clientlog）
    LOGS.length = 0;
    const {hit: hit2} = rig(mod, {write: false});
    await hit2({body: body({kind: "lite", lite: 2, msg: undefined, stack: undefined})});
    const w = LOGS[0];
    put("pass-log", LOGS.length === 1 && w[0] === "clientlog" && w.length === 2 &&
      w[1]?.constructor === Object && w[1].kind === "lite" && w[1].lite === 2,
    JSON.stringify(LOGS).slice(0, 160));
  });

  // sendBeacon は text/plain の字で届く
  await safe("beacon", async () => {
    const {st, hit} = rig(mod);
    const r = await hit({body: JSON.stringify(body())});
    put("beacon", r.status === 204 && st.lines.length === 1 && st.lines[0].kind === "error",
      `status ${r.status} / 行 ${st.lines.length}`);
  });

  // 形の違う体
  await safe("shape", async () => {
    const {st, hit} = rig(mod);
    const bad = [
      body({kind: "drop-table"}),
      body({kind: undefined}),
      body({path: "island/x"}),
      body({path: 12}),
      body({build: "x y"}),
      body({build: undefined}),
      body({device: "phone"}),
      body({device: "fridge/youtube"}),
      body({lite: 4}),
      body({lite: "1"}),
      body({msg: {text: "物"}}),
      body({stack: ["a"]}),
      body({at: "yesterday"}),
      [body()],
      "not json {",
      null,
    ];
    const got = [];
    for (const b of bad) got.push((await hit({body: b})).status);
    put("shape", got.every((s) => s === 204) && st.lines.length === 0 && st.quota.length === 0,
      `status ${[...new Set(got)].join(",")} / 行 ${st.lines.length} / 枠 ${st.quota.length}`);
  });

  // 大きい体
  await safe("big", async () => {
    const {st, hit} = rig(mod);
    const big = body({msg: "あ".repeat(1000)});
    const r = await hit({body: big});
    const r2 = await hit({body: big, bytes: null});
    const r3 = await hit({body: JSON.stringify(big)});
    const ok1 = [r, r2, r3].every((x) => x.status === 204) &&
      st.lines.length === 0 && st.quota.length === 0;
    // 上限ちょうどは通る（線の位置）
    const {st: st2, hit: hit2} = rig(mod);
    await hit2({body: body(), bytes: mod.CLIENTLOG_MAX_BYTES});
    put("big", ok1 && st2.lines.length === 1,
      `行 ${st.lines.length} / 枠 ${st.quota.length} / ちょうど ${st2.lines.length}`);
  });

  // 1人1日の枠
  await safe("daily", async () => {
    const {st, hit} = rig(mod);
    const n = mod.CLIENTLOG_PER_DAY;
    for (let i = 0; i < n + 5; i++) {
      st.now += 1000;
      await hit({body: body({msg: `e${i}`})});
    }
    put("daily", n === 50 && st.lines.length === n && st.quota.every((q) => q.limit === n),
      `行 ${st.lines.length} / 上限 ${n}`);
  });

  // 口ぜんぶの1分の枠
  await safe("minute", async () => {
    const {st, hit} = rig(mod);
    const all = mod.CLIENTLOG_PER_MIN_ALL;
    for (let i = 0; i < all + 20; i++) {
      await hit({body: body({cid: `cid-fake-${String(i).padStart(8, "0")}`})});
    }
    const first = st.lines.length;
    st.now += 60_000;
    await hit({body: body({cid: "cid-fake-next-minute"})});
    put("minute", first === all && st.lines.length === all + 1,
      `1分目 ${first} / 次の1分 ${st.lines.length - first} / 上限 ${all}`);
  });

  // 体の uid を信じない
  await safe("trust", async () => {
    const {st, hit} = rig(mod);
    // 合言葉なし・体に他人の uid → uid は書かない。枠は端末IDで数える
    await hit({body: body({uid: "uid-fake-victim"})});
    // 正しい合言葉・体に他人の uid → 合言葉の uid。枠もその uid
    await hit({auth: `Bearer ${GOOD_TOKEN}`, body: body({uid: "uid-fake-victim", msg: "m2"})});
    // だめな合言葉 → uid なしで、端末IDで数える
    await hit({auth: "Bearer tok-fake-bad", body: body({uid: "uid-fake-victim", msg: "m3"})});
    // だめな合言葉・端末IDも無い → 書かない
    await hit({auth: "Bearer tok-fake-bad", body: body({uid: "uid-fake-victim", msg: "m4", cid: "x"})});
    const [a, b, c] = st.lines;
    const text = JSON.stringify(st.lines);
    put("trust", st.lines.length === 3 && a.uid === undefined && b.uid === "uid-fake-me" &&
      c.uid === undefined && !text.includes("victim") &&
      st.quota.map((q) => q.key).join(",") === [CID, "uid-fake-me", CID].join(","),
    `行 ${st.lines.length} / uid ${st.lines.map((l) => l.uid).join(",")} / 鍵 ${st.quota.map((q) => q.key).join(",")}`);
  });

  // 道の問い合わせの字
  await safe("query", async () => {
    const {st, hit} = rig(mod);
    await hit({body: body({path: "/island/x?name=fake-taro&mail=fake@example.com#top"})});
    await hit({body: body({path: "/me/game-v4#board-3", msg: "q2"})});
    const text = JSON.stringify(st.lines);
    put("query", st.lines.length === 2 && st.lines[0].path === "/island/x" &&
      st.lines[1].path === "/me/game-v4" && !text.includes("fake-taro") && !text.includes("board-3"),
    text.slice(0, 160));
  });

  // 字と履歴を削る
  await safe("scrub", async () => {
    const {st, hit} = rig(mod);
    await hit({body: body({
      msg: "Failed https://ayato-arigato.com/island-api/x?token=fake-secret#h for fake.person@example.com: " +
        "Unexpected token 'a', \"Fake Input 山田\" is not valid JSON {\"error\":\"bad cid\"} /island-api/y?name=fake-q",
      stack: "Error: fetch https://x.example/a?k=fake-stack-q\n    at f (https://ayato-arigato.com/_next/a.js?v=fake-ver:1:2)",
    })});
    const l = st.lines[0] ?? {};
    const text = JSON.stringify(st.lines);
    put("scrub", st.lines.length === 1 &&
      !/fake-secret|fake\.person|example\.com:|Fake Input|山田|fake-q|fake-stack-q|fake-ver/.test(text) &&
      /https:\/\/ayato-arigato\.com\/island-api\/x/.test(l.msg ?? "") && /"bad cid"/.test(l.msg ?? "") &&
      /<mail>/.test(l.msg ?? ""),
    text.slice(0, 200));
  });

  // 決めた欄のほかは書かない
  await safe("extras", async () => {
    const {st, hit} = rig(mod);
    await hit({body: body({
      name: "fake-name-taro", email: "fake-mail@example.com", text: "fake-typed-words",
      ip: "203.0.113.9", channelId: "UCfakefakefakefakefakefa",
    })});
    const l = st.lines[0] ?? {};
    const keys = Object.keys(l).sort().join(",");
    const text = JSON.stringify(st.lines);
    put("extras", st.lines.length === 1 &&
      keys === ["at", "build", "device", "kind", "msg", "path", "stack"].sort().join(",") &&
      !/fake-name|fake-mail|fake-typed|203\.0\.113|UCfake|cid-fake/.test(text),
    `欄 ${keys}`);
  });

  // 先頭だけ
  await safe("clip", async () => {
    const {st, hit} = rig(mod);
    const stack = Array.from({length: 20}, (_, i) => `    at f${i} (https://ayato-arigato.com/a.js:1:${i})`).join("\n");
    await hit({body: body({msg: "x".repeat(500), stack})});
    const l = st.lines[0] ?? {};
    put("clip", st.lines.length === 1 && l.msg?.length === mod.CLIENTLOG_MSG_MAX &&
      l.stack?.length === mod.CLIENTLOG_STACK_LINES && mod.CLIENTLOG_MSG_MAX === 200 &&
      mod.CLIENTLOG_STACK_LINES === 8,
    `字 ${l.msg?.length} / 履歴 ${l.stack?.length}`);
  });

  // 落ちても 204
  await safe("quiet", async () => {
    const got = [];
    const {hit, deps} = rig(mod);
    deps.takeQuota = async () => {
      throw new Error("偽の置き場がこけました");
    };
    got.push((await hit({body: body()})).status);
    const {hit: hit2, deps: deps2} = rig(mod);
    deps2.uidOf = async () => {
      throw new Error("偽の合言葉がこけました");
    };
    deps2.write = () => {
      throw new Error("偽の書き先がこけました");
    };
    got.push((await hit2({auth: "Bearer x", body: body()})).status);
    put("quiet", got.every((s) => s === 204), `status ${got.join(",")}`);
  });

  // 道と method
  await safe("method", async () => {
    const {st, hit} = rig(mod);
    const g = await hit({method: "GET", body: undefined});
    const other = await hit({path: "/clientlogs", body: body()});
    const deeper = await hit({path: "/clientlog/x", body: body()});
    put("method", g.handled && g.status === 204 && other.handled === false &&
      deeper.handled === false && st.lines.length === 0,
    `GET ${g.status} / ほかの道 ${other.handled}・${deeper.handled}`);
  });
  return out;
}

/* ---------------- 本体 ---------------- */

let bad = 0;
/**
 * 1行出す。
 * @param {string} name 名前
 * @param {boolean} ok 通ったか
 * @param {string} why 落ちたときの添え書き
 */
function check(name, ok, why = "") {
  console.log(`  ${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `（${why}）`}`);
  if (!ok) bad += 1;
}

const NAMES = {
  "pass": "正しい体は 204 で、種類・道・版・端末・時刻の1行になる（枠は端末IDで1つ）",
  "pass-log": "書き先を省くと、logger.warn の構造化の1行（印は clientlog）",
  "beacon": "sendBeacon の字（text/plain）で届いても1行",
  "shape": "形の違う体 → 204・0行・枠を引かない",
  "big": "2KB を超える体 → 204・0行・枠を引かない（ちょうどは通る）",
  "daily": "1人1日 50件で止まる",
  "minute": "口ぜんぶの1分の枠で止まり、次の1分には戻る",
  "trust": "体の uid を信じない（uid も枠の鍵も合言葉から。無ければ端末ID）",
  "query": "道の問い合わせの字と # から先を書かない",
  "scrub": "字と履歴に、URL の問い合わせ・メール・引用符の中の入力を書かない",
  "extras": "決めた欄のほか（名前・メール・本文・IP・端末ID）を書かない",
  "clip": "字は先頭200字、履歴は先頭8行",
  "quiet": "枠・合言葉・書き先が落ちても 204",
  "method": "POST 以外は 204・0行。ほかの道は扱わない",
};
const LEGS = Object.keys(NAMES);

console.log("# 1. 口の守り（いまの書き出しで）");
const base = await suite(load(SRC, "base"));
if (!base.get("pass")?.ok) {
  nothing(`正しい体が通らない（${base.get("pass")?.why}）。偽物か本体が壊れている`);
}
for (const name of LEGS) {
  const r = base.get(name);
  check(NAMES[name], r?.ok, r?.why ?? "回っていない");
}

console.log("\n# 2. 画面（site/components/clientlog/send.ts）と口が、同じ並び・同じ上限・同じ削り方を持っている");
{
  const mod = load(SRC, "lists");
  const file = join(ROOT, "site/components/clientlog/send.ts");
  let client;
  try {
    const ts = createRequire(join(FUNCTIONS, "package.json"))("typescript");
    const js = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
    }).outputText;
    const fakes = {
      "@/lib/api": {API_BASE: "/island-api", clientId: () => CID},
      "@/lib/ask": {envOfThisDevice: () => ({device: "phone", browser: "youtube"})},
    };
    const m = {exports: {}};
    new Function("require", "module", "exports", js)((id) => {
      if (fakes[id]) return fakes[id];
      throw new Error(`知らない読み込み: ${id}`);
    }, m, m.exports);
    client = m.exports;
  } catch (e) {
    nothing(`send.ts を読めない: ${String(e?.message ?? e).split("\n")[0]}`);
  }
  const ck = [...client.CLIENTLOG_KINDS ?? []];
  const sk = [...mod.CLIENTLOG_KINDS];
  check(`種類の並びが同じ（画面 ${ck.length} / 口 ${sk.length}）`,
    ck.length > 0 && ck.join(",") === sk.join(","), `画面 [${ck}] / 口 [${sk}]`);
  for (const k of ["CLIENTLOG_MAX_BYTES", "CLIENTLOG_MSG_MAX", "CLIENTLOG_STACK_LINES"]) {
    check(`${k} が同じ（画面 ${client[k]} / 口 ${mod[k]}）`,
      typeof mod[k] === "number" && client[k] === mod[k]);
  }
  const SAMPLES = [
    "Failed https://a.example/x?token=fake#h and /island-api/y?name=fake ok",
    "mail fake.person@example.com and \"Fake Input\" vs \"bad cid\" and UCabcdefghijklmnopqrstuv",
    "Minified React error #418; visit https://react.dev/errors/418?args[]=fake for more",
    "at f@https://ayato-arigato.com/_next/a.js:1:2",
  ];
  const diff = SAMPLES.filter((s) => client.scrub(s) !== mod.scrub(s));
  check(`削り方が同じ（見本 ${SAMPLES.length} 本）`, diff.length === 0,
    diff.map((s) => `${client.scrub(s)} ≠ ${mod.scrub(s)}`).join(" / ").slice(0, 200));
}

console.log("\n# 3. 対照（守りを1本ずつ外して、狙った足だけが赤くなるか）");
for (const [name, [re, to, want]] of Object.entries(BREAKS)) {
  const src = SRC.replace(re, to);
  if (src === SRC) nothing(`BREAK=${name} が当たらなかった`);
  const got = await suite(load(src, name));
  const red = LEGS.filter((n) => !got.get(n)?.ok);
  check(`${name} を外すと、赤くなるのは ${want.join("・")} だけ`,
    red.length === want.length && want.every((w) => red.includes(w)),
    `赤くなったもの [${red.join(",")}]`);
}

console.log(`\n足 ${LEGS.length} 本・対照 ${Object.keys(BREAKS).length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
