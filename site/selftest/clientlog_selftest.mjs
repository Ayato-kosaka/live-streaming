/**
 * 画面で起きた出来事を運営の記録へ送る側（`site/components/clientlog/send.ts`。決定の記録 0086）の見張り。
 *
 *     node site/selftest/clientlog_selftest.mjs
 *     BREAK=nodedupe node site/selftest/clientlog_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 足（9本）
 *
 *  1. pass     島の道で `window` の `error` が起きると、口（`/island-api/clientlog`）へ1件送る。体は決めた欄だけで、
 *              ログインしていなければ sendBeacon で送る
 *  2. dedupe   同じ出来事（種類と字が同じもの）は1ページ1回。字か種類が違えば別に送る
 *  3. cap      1ページで5件まで
 *  4. outside  島の道（`/`・`/island…`・`/play`・`/game…`・`/me/game-v4…`）の外では、`error`・`unhandledrejection` を拾わない
 *  5. query    道の問い合わせの字と `#` から先、字の中の URL の問い合わせ・メール・引用符の中の入力を送らない
 *  6. token    ログインしていれば合言葉を付けて keepalive の fetch で送る（体に uid は載せない）
 *  7. raise    歩く画面の段上げ（`guard.ts` の `onRaise`）が `lite` で届く。知らせ先をつなぐ前に起きた分も
 *  8. wire     サイトで1回組む（`app/layout.tsx` の `<ClientLog />`）・Ver.4 の板の受け止めと段上げから送る、がつながっている
 *  9. live     本番（`ayato-arigato.com`）を人が開いているときだけ送る。手元の配りと、機械が動かすブラウザからは送らない
 *
 * send.ts と guard.ts は**その場で TypeScript から JS に落として**動かす（写しを置かない）。`window`・`navigator`・
 * `fetch` は偽物。`@/lib/ask`（端末の種類）は本物を読む。口にも本番にも1バイトも送らない。
 *
 * ## 対照（わざと壊すと、狙った足だけが落ちる）
 *
 * `BREAK=<名前>` で、その写しだけで回して終了コード 1 を返す。名前なしで回すと、全部の対照が狙った足だけを
 * 赤くすることも見る。
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const SEND = join(SITE, "components", "clientlog", "send.ts");
const SEND_SRC = readFileSync(SEND, "utf8");
const GUARD_SRC = readFileSync(join(SITE, "components", "game", "guard.ts"), "utf8");
const ASK_SRC = readFileSync(join(SITE, "lib", "ask.ts"), "utf8");

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

let ts;
try {
  ts = createRequire(join(SITE, "package.json"))("typescript");
} catch {
  stop("site/node_modules に typescript がありません（cd site && npm ci）");
}

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足（並び）, 元の字, 置き換える字, 何か所] */
const CONTROLS = [
  ["nodedupe", ["dedupe"], "    if (sent.has(key)) return;\n", "", 1],
  ["nocap", ["cap"], "    if (count >= CLIENTLOG_PER_PAGE) return;\n", "", 1],
  ["nopath", ["outside"], "    if (!onIslandPath(cleanPath(env.path()))) return;\n", "", 2],
  ["noquery", ["query"], "  p = p.split(/[?#]/)[0];\n", "", 1],
  ["nolive", ["live"], "    if (!env.live()) return;\n", "", 1],
  ["nobot", ["live"], " && navigator.webdriver !== true", "", 1],
  ["noscrub", ["query"], "  return s\n    .replace(", "  return s; s\n    .replace(", 1],
];
const LEGS = ["pass", "dedupe", "cap", "outside", "query", "token", "raise", "wire", "live"];

/* ---------------------------------------------------------------- 偽の世界 */

const BUILT = "2026-12-12T23:03:17.123Z";
const CID = "cid-fake-0123456789";
/** iPhone の YouTube アプリの中のブラウザ */
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 com.google.ios.youtube/19.45.4";

function makeWorld() {
  const listeners = new Map();
  const store = new Map();
  const w = {
    sent: [],
    location: { pathname: "/", hostname: "ayato-arigato.com" },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    addEventListener: (t, fn) => {
      if (!listeners.has(t)) listeners.set(t, new Set());
      listeners.get(t).add(fn);
    },
    removeEventListener: (t, fn) => listeners.get(t)?.delete(fn),
    fire: (t, ev) => {
      for (const fn of listeners.get(t) ?? []) fn(ev);
    },
    setTimeout,
    clearTimeout,
  };
  const nav = {
    userAgent: UA,
    sendBeacon: (url, body) => {
      w.sent.push({ via: "beacon", url, body: JSON.parse(body), raw: body, token: null });
      return true;
    },
  };
  const fetchFake = (url, init) => {
    const auth = init?.headers?.authorization ?? null;
    w.sent.push({ via: "fetch", url, body: JSON.parse(init.body), raw: init.body, token: auth, keepalive: init?.keepalive });
    return Promise.resolve({ ok: true, status: 204 });
  };
  return { w, nav, fetchFake };
}

function compile(src, file) {
  return ts.transpileModule(src, {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
}

/** send.ts と、本物の ask.ts・guard.ts を、1つの偽の世界で読む */
function loadAll(sendSrc) {
  const { w, nav, fetchFake } = makeWorld();
  const doc = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
  const ask = { exports: {} };
  new Function("module", "exports", "navigator", "document", compile(ASK_SRC, "ask.ts"))(ask, ask.exports, nav, doc);
  const api = { API_BASE: "/island-api", clientId: () => CID };
  const send = { exports: {} };
  const req = (id) => {
    if (id === "@/lib/api") return api;
    if (id === "@/lib/ask") return ask.exports;
    throw new Error(`send.ts が知らないものを読む: ${id}`);
  };
  new Function("require", "module", "exports", "window", "navigator", "fetch", "process", compile(sendSrc, "send.ts"))(
    req, send, send.exports, w, nav, fetchFake, { env: { NEXT_PUBLIC_BUILT_AT: BUILT } },
  );
  const guard = { exports: {} };
  new Function("module", "exports", "window", "document", compile(GUARD_SRC, "guard.ts"))(guard, guard.exports, w, doc);
  return { w, nav, send: send.exports, guard: guard.exports };
}

const tick = () => new Promise((ok) => setTimeout(ok, 0));
const errorAt = (w, path, msg) => {
  w.location.pathname = path;
  const e = new Error(msg);
  w.fire("error", { error: e, message: msg });
};

/* ---------------------------------------------------------------- 足 */

async function legs(sendSrc) {
  const out = {};
  const run = async (name, fn) => {
    try {
      out[name] = await fn();
    } catch (e) {
      out[name] = `投げた: ${String(e?.message ?? e).split("\n")[0]}`;
    }
  };

  await run("pass", async () => {
    const { w, send } = loadAll(sendSrc);
    send.watchWindow(w);
    errorAt(w, "/island/bulgaria", "Cannot read properties of undefined (reading 'pick')");
    await tick();
    if (w.sent.length !== 1) return `送った数が ${w.sent.length}（1件のはず）`;
    const s = w.sent[0];
    const keys = Object.keys(s.body).sort().join(",");
    if (s.url !== "/island-api/clientlog") return `送り先が ${s.url}`;
    if (s.via !== "beacon") return `ログインしていないのに ${s.via} で送った`;
    if (keys !== ["at", "build", "cid", "device", "kind", "msg", "path", "stack"].sort().join(",")) return `欄が ${keys}`;
    const b = s.body;
    if (b.kind !== "error" || b.path !== "/island/bulgaria" || b.build !== BUILT || b.device !== "phone/youtube" || b.cid !== CID) {
      return `体が違う: ${s.raw.slice(0, 160)}`;
    }
    if (!/reading 'pick'/.test(b.msg) || b.stack.split("\n").length > send.CLIENTLOG_STACK_LINES) return `字か履歴が違う: ${s.raw.slice(0, 160)}`;
    if (new TextEncoder().encode(s.raw).length > send.CLIENTLOG_MAX_BYTES) return "本文が上限を超えた";
    /* 大きすぎる字と履歴は、上限に収めて送る */
    send.reportClient({ kind: "render", part: "基本採集", msg: "あ".repeat(5000), stack: "い".repeat(3000) });
    const big = w.sent[1];
    if (!big || new TextEncoder().encode(big.raw).length > send.CLIENTLOG_MAX_BYTES) return "大きい出来事を上限に収めずに送った";
    return true;
  });

  await run("dedupe", async () => {
    const { w, send } = loadAll(sendSrc);
    send.watchWindow(w);
    errorAt(w, "/island/x", "boom");
    errorAt(w, "/island/x", "boom");
    errorAt(w, "/island/y", "boom");
    if (w.sent.length !== 1) return `同じ出来事を ${w.sent.length} 回送った`;
    errorAt(w, "/island/x", "boom2");
    w.fire("unhandledrejection", { reason: new Error("boom") });
    if (w.sent.length !== 3) return `字か種類が違う出来事を、別に送らなかった（${w.sent.length} 件）`;
    return true;
  });

  await run("cap", async () => {
    const { w, send } = loadAll(sendSrc);
    send.watchWindow(w);
    for (let i = 0; i < 8; i++) errorAt(w, "/play", `e${i}`);
    send.reportClient({ kind: "render", part: "旅歩き", msg: "later" });
    if (send.CLIENTLOG_PER_PAGE !== 5) return `上限が ${send.CLIENTLOG_PER_PAGE}`;
    if (w.sent.length !== 5) return `1ページで ${w.sent.length} 件送った（5件まで）`;
    return true;
  });

  await run("outside", async () => {
    const { w, send } = loadAll(sendSrc);
    send.watchWindow(w);
    const outside = ["/about", "/board", "/me/desk", "/me/game-rules", "/islands", "/travel/bulgaria", "/player"];
    for (const p of outside) {
      errorAt(w, p, `out ${p}`);
      w.location.pathname = p;
      w.fire("unhandledrejection", { reason: new Error(`out-r ${p}`) });
    }
    if (w.sent.length) return `島の道の外で ${w.sent.length} 件拾った（${w.sent.map((s) => s.body.path).join(",")}）`;
    /* 島の道では拾う（1ページの数えは道ごとに空にして、5件までの上限とは切り離して見る） */
    const inside = ["/", "/island", "/island/bulgaria/day/3", "/play", "/game/x", "/me/game-v4"];
    for (const p of inside) {
      send.resetClientLogForTest();
      errorAt(w, p, `in ${p}`);
    }
    send.resetClientLogForTest();
    w.location.pathname = "/island";
    w.fire("unhandledrejection", { reason: "plain-reason" });
    const got = w.sent.map((s) => s.body.path);
    if (got.length !== inside.length + 1) return `島の道で拾った数が ${got.length}（${inside.length + 1} のはず。拾った道 ${got.join(",")}）`;
    /* よそのスクリプトの中身の無い失敗は送らない */
    const fresh = loadAll(sendSrc);
    fresh.send.watchWindow(fresh.w);
    fresh.w.location.pathname = "/island";
    fresh.w.fire("error", { error: null, message: "Script error." });
    if (fresh.w.sent.length) return "中身の無い「Script error.」を送った";
    return true;
  });

  await run("query", async () => {
    const { w, send } = loadAll(sendSrc);
    send.watchWindow(w);
    w.location.pathname = "/island/x?name=fake-taro#top";
    const e = new Error(
      'Failed https://ayato-arigato.com/island-api/x?token=fake-secret#h for fake.person@example.com: "Fake Input 山田" /island-api/y?q=fake-q',
    );
    w.fire("error", { error: e, message: e.message });
    await tick();
    const s = w.sent[0];
    if (!s) return "送らなかった";
    if (s.body.path !== "/island/x") return `道に問い合わせの字が残った: ${s.body.path}`;
    const bad = ["fake-taro", "#top", "fake-secret", "fake.person", "Fake Input", "山田", "fake-q"].filter((x) => s.raw.includes(x));
    if (bad.length) return `送ってはいけない字が残った: ${bad.join(",")}`;
    if (!s.raw.includes("https://ayato-arigato.com/island-api/x")) return "URL ごと消した（道は残す）";
    if (send.cleanPath("https://ayato-arigato.com/me/game-v4?x=1#y") !== "/me/game-v4") return "URL まるごとから道だけにしない";
    return true;
  });

  await run("token", async () => {
    const { w, send } = loadAll(sendSrc);
    send.setClientLogToken(() => Promise.resolve("tok-fake-me"));
    send.watchWindow(w);
    errorAt(w, "/me/game-v4", "signed-in boom");
    await tick();
    await tick();
    const s = w.sent[0];
    if (!s) return "送らなかった";
    if (s.via !== "fetch" || s.token !== "Bearer tok-fake-me" || s.keepalive !== true) return `合言葉を付けて keepalive で送らなかった（${s.via}・${s.token}）`;
    if ("uid" in s.body) return "体に uid を載せた";
    /* ログインしていない（その場で null）なら、待たずに sendBeacon */
    send.setClientLogToken(() => null);
    errorAt(w, "/me/game-v4", "signed-out boom");
    if (w.sent[1]?.via !== "beacon") return "ログインしていないのに、待ってから送った";
    return true;
  });

  await run("raise", async () => {
    const { w, send, guard } = loadAll(sendSrc);
    /* 前のページが歩く画面の途中で落ちた印 */
    w.localStorage.setItem("gi-walk-run", JSON.stringify({ t: Date.now() - 1000 }));
    const lv = guard.liteLevel();
    if (lv !== 1) return `段が ${lv}（1 のはず）`;
    if (w.sent.length) return "知らせ先をつなぐ前に送った";
    /* ClientLog.tsx と同じつなぎ方 */
    const off = guard.onRaise((kind, l) => send.reportClient({ kind, lite: l }));
    const s = w.sent[0];
    if (!s || s.body.kind !== "lite" || s.body.lite !== 1) return `段上げが届かない（${s ? s.raw : "送っていない"}）`;
    off();
    return true;
  });

  await run("wire", async () => {
    const layout = readFileSync(join(SITE, "app", "layout.tsx"), "utf8");
    const box = readFileSync(join(SITE, "components", "clientlog", "ClientLog.tsx"), "utf8");
    const v4 = readFileSync(join(SITE, "components", "game", "v4", "Guard.tsx"), "utf8");
    if ((layout.match(/<ClientLog \/>/g) ?? []).length !== 1) return "app/layout.tsx に <ClientLog /> が1つではない";
    if (layout.indexOf("<ClientLog />") > layout.indexOf("{children}")) return "<ClientLog /> がページより後ろにある";
    for (const need of ["watchWindow(window)", "onRaise((kind, lv) => reportClient({ kind, lite: lv }))", "setClientLogToken("]) {
      if (!box.includes(need)) return `ClientLog.tsx に ${need} が無い`;
    }
    const catchAt = v4.indexOf("componentDidCatch(");
    const body = v4.slice(catchAt, v4.indexOf("componentDidUpdate("));
    if (catchAt < 0 || !body.includes('import("../../clientlog/send")') || !body.includes('kind: "render"')) {
      return "Ver.4 の板の受け止めが送っていない";
    }
    const lost = GUARD_SRC.slice(GUARD_SRC.indexOf("export function watchLost"));
    if (!(lost.indexOf('raised("gl-lost", lv);') > 0 && lost.indexOf('raised("gl-lost", lv);') < lost.indexOf("giveUp(lv);"))) {
      return "描く置き場を失って段を上げたとき、作り直す前に知らせていない";
    }
    return true;
  });

  await run("live", async () => {
    const url = readFileSync(join(SITE, "content", "site.ts"), "utf8").split('url: "https://')[1]?.split('"')[0];
    const at = (host, bot) => {
      const x = loadAll(sendSrc);
      x.w.location.hostname = host;
      x.nav.webdriver = bot;
      x.send.watchWindow(x.w);
      errorAt(x.w, "/", "boom");
      x.send.reportClient({ kind: "render", part: "趣味", msg: "boom2" });
      return [x.w.sent.length, x.send.LIVE_HOST];
    };
    const [n, host] = at(url, false);
    if (host !== url) return `送ってよい配り先が ${host}（content/site.ts は ${url}）`;
    if (n !== 2) return `本番の人の画面から ${n} 件（2件のはず）`;
    for (const h of ["127.0.0.1", "localhost", "preview--ayato-arigato.example"]) if (at(h, false)[0]) return `${h} から送った`;
    if (at(url, true)[0]) return "機械が動かすブラウザから送った";
    return true;
  });
  return out;
}

/* ---------------------------------------------------------------- 回す */

function swap(src, ctl) {
  const n = src.split(ctl[2]).length - 1;
  if (n !== ctl[4]) stop(`対照 ${ctl[0]}: 書き換える字が ${n} か所（${ctl[4]} か所のはず）`);
  return src.split(ctl[2]).join(ctl[3]);
}

function print(r) {
  let bad = 0;
  for (const leg of LEGS) {
    const good = r[leg] === true;
    if (!good) bad++;
    console.log(`  ${good ? "ok" : "NG"}   ${leg}${good ? "" : `  … ${r[leg]}`}`);
  }
  return bad;
}

const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only) ?? stop(`知らない BREAK: ${only}`);
  console.log(`# 画面の出来事を送る側（BREAK=${only}）`);
  process.exit(print(await legs(swap(SEND_SRC, ctl))) ? 1 : 0);
}

console.log("# 画面の出来事を送る側");
const base = await legs(SEND_SRC);
if (base.pass !== true) stop(`正しい出来事が送れない（${base.pass}）。偽物か本体が壊れている`);
let bad = print(base);

console.log("\n# 対照: 守りを1本ずつ外すと、狙った足だけが落ちる");
for (const ctl of CONTROLS) {
  const r = await legs(swap(SEND_SRC, ctl));
  const red = LEGS.filter((l) => r[l] !== true);
  const good = red.length === ctl[1].length && ctl[1].every((l) => red.includes(l));
  if (!good) bad++;
  console.log(`  ${good ? "ok" : "NG"}   BREAK=${ctl[0]} → 落ちたのは ${red.join("・") || "なし"}${good ? " だけ" : `（${ctl[1].join("・")} のはず）`}`);
}

console.log(`\n足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
