/**
 * **配り直しをまたいだ画面が、壊れずに新しい版へ替わるか。**（決定の記録 0113）
 *
 *   tools/build.sh 3141
 *   DIST=site/.next-3141 node tools/sprites/deploygap.mjs            # 全部の道
 *   DIST=... ONLY=walk,abort node tools/sprites/deploygap.mjs        # 選んで回す
 *   DIST=... SHOTS=/tmp/x node tools/sprites/deploygap.mjs           # 画も残す
 *   DIST=... HOSTING=/tmp/old/firebase.json node …                   # 配り方の設定を差し替える（直す前と比べるとき）
 *
 * 本番は1日に何度も配り直す。配ると前の版の束は配り先から消え、開きっぱなしの画面が「字だけの画面」「真っ白」「押しても
 * 動かない」を踏んでいた（オーナー 2026-12-22）。画面1枚を撮る道具では、1つの版しか配らないので1度も見つからない。
 *
 * ## 2つの版の作り方
 *
 * 書き出し（A）を1つ渡すと、**束の名前（16桁の印）・ビルドの ID・書き出した時刻を全部入れ替えた写し（B）**をその場で作る。
 * もう1本書き出すと 1〜3分かかり、変わらなかった束の名前は同じままなので「前の束が全部消えた」形にならない。
 * 配り方は `firebase.json` をそのまま読んで真似る（`cleanUrls`・`/_next/static/**` の受け皿・`Refresh` の札）。
 *
 * ## 足
 *
 * | 名前 | すること | 合格 |
 * | --- | --- | --- |
 * | `link` | A を開いたまま B を配り、面の中のリンクを押す | 本物の道の、B の面 |
 * | `back` | A で面を移ってから B を配り、戻る | 同上 |
 * | `reload` | B を配り、読み直す | 同上 |
 * | `abort` | 面を移る取りにいきだけが切れる（回線が一瞬切れた） | 道が `.txt` にならず、面が出る |
 * | `stuck` | `/index.txt`・`/about.txt` に立ってしまった人が読み直す | 表紙に戻る |
 * | `walk` | A の表紙のまま B を配り、「島を歩く」を押す | B で島に降りている |
 * | `flaky` | 束の取りにいきが1回だけ落ちる（配り直しなし） | 読み直さずに島に降りている |
 * | `return` | B を配り、裏から戻る。字を打っているとき・歩いているときは替えない | 表紙だけ B に替わる |
 * | `boot` | 控えの古い HTML（A）が、もう無い束を指している | 1回の読み直しで B の面 |
 * | `loop` | 読み直しても古い HTML が返り続ける | ひとりでの読み直しは2回まで。「ひらきなおす」が出る |
 * | `fallen` | 面の束がどうしても届かない | 白い面ではなく、島の絵と「ひらきなおす」 |
 * | `odd` | 歩いている画面に、知らない種類・欠けた欄の混ざった答えが届く（サーバーだけ新しい） | 5つの趣味の画面・デイリー依頼・島民レベルが、どれも開く |
 * | `before` | 名指しの依頼と同時に建てている名所の欄が無い答えが届く（画面だけ新しい） | デイリー依頼・島民レベル・島クエストが開く |
 * | `shut` | 歩いている途中で、板の1枚がどうしても描けない | 島の上に1枚出て、「島にもどる」で歩ける |
 * | `health` | 何も起きていない | ひとりでに読み直さない・JS エラー 0 |
 *
 * 終了コード: 0＝全部合格／1＝落ちた足がある／2＝回せなかった（書き出しが無い・印が見つからない）
 */
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { fromRoot } from "./repo.mjs";
import { chromePath } from "./chrome.mjs";

const DIST = resolve(process.env.DIST || "");
const SHOTS = process.env.SHOTS || "";
const ONLY = (process.env.ONLY || "").split(",").filter(Boolean);
const blind = (why) => {
  console.log(`✕ 回せません: ${why}`);
  process.exit(2);
};
if (!process.env.DIST || !existsSync(join(DIST, "index.html"))) blind(`書き出しが無い（DIST=${DIST}）`);

/* ---------------------------------------------------------------- 2つ目の版 */

const walkDir = function* (dir, rel = "") {
  for (const n of readdirSync(join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${n.name}` : n.name;
    if (n.isDirectory()) {
      if (/^(cache|server|types|diagnostics)$/.test(r) || /^(game|sprites|og|characters|fonts|goods|guide)$/.test(r)) continue;
      yield* walkDir(dir, r);
    } else yield r;
  }
};
const HEX = /[0-9a-f]{16}/g;
const flip = (h) => [...h].reverse().join("");

function makeTwin() {
  const out = mkdtempSync(join(tmpdir(), "deploygap-"));
  const files = [...walkDir(DIST)];
  const marks = new Set();
  for (const f of files) if (f.startsWith("_next/static/")) for (const h of f.match(HEX) ?? []) marks.add(h);
  const id = /_next\/static\/([^/]+)\/_buildManifest\.js/.exec(files.find((f) => f.endsWith("_buildManifest.js")) ?? "")?.[1];
  const html = readFileSync(join(DIST, "index.html"), "utf8");
  let built = null;
  for (const f of files) {
    if (!f.startsWith("_next/static/chunks/") || !f.endsWith(".js")) continue;
    built = /"(20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z)"/.exec(readFileSync(join(DIST, f), "utf8"))?.[1] ?? null;
    if (built) break;
  }
  if (!marks.size || !id || !built) blind(`束の印 ${marks.size}・ビルドの ID ${id}・書き出した時刻 ${built} のどれかが見つからない`);
  const id2 = `B${id.slice(1)}`;
  const built2 = built.replace(/^20\d\d/, "2099");
  let n = 0;
  for (const f of files) {
    if (!/\.(html|txt|js|css|json)$/.test(f)) continue;
    const raw = readFileSync(join(DIST, f), "utf8");
    const to = raw.replace(HEX, (h) => (marks.has(h) ? flip(h) : h)).split(id).join(id2).split(built).join(built2);
    const name = f.startsWith("_next/static/") ? f.replace(HEX, (h) => (marks.has(h) ? flip(h) : h)).replace(id, id2) : f;
    if (to === raw && name === f) continue;
    mkdirSync(dirname(join(out, name)), { recursive: true });
    writeFileSync(join(out, name), to);
    n += 1;
  }
  return { out, n, built, built2, hasMark: html.includes(id) };
}
const twin = makeTwin();
process.on("exit", () => rmSync(twin.out, { recursive: true, force: true }));
console.log(`# 配り直しをまたぐ画面（A: ${twin.built} → B: ${twin.built2}・書き替えた ${twin.n} 枚）`);

/* ---------------------------------------------------------------- 配る（firebase.json を真似る） */

const HOSTING = JSON.parse(readFileSync(process.env.HOSTING || fromRoot("firebase.json"), "utf8")).hosting;
const globRe = (g) =>
  new RegExp(
    `^${g
      .replace(/^(?!\/)/, "/")
      .replace(/@\(([^)]*)\)/g, (_, a) => `(?:${a.split("|").map((x) => x.replace(/[.]/g, "\\.")).join("|")})`)
      .split(/(\(\?:[^)]*\))/)
      .map((p, i) => (i % 2 ? p : p.replace(/[.+^${}]/g, "\\$&").replace(/\*\*\//g, "\u0001").replace(/\*\*/g, "\u0002").replace(/\*/g, "[^/]*").replace(/\u0001/g, "(?:.*/)?").replace(/\u0002/g, ".*")))
      .join("")}$`,
  );
const HEADS = HOSTING.headers.map((h) => [globRe(h.source), h.headers]);
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".jpg": "image/jpeg" };

/** いまの配り先。`html` は面、`built` は版の印、`statics` は束。ふだんは3つとも同じ版 */
const S = { html: "A", statics: "A", built: "A", hits: {}, onceHtml: null };
const deploy = (v) => Object.assign(S, { html: v, statics: v, built: v });

function find(path, v) {
  const inB = (p) => (v === "B" && existsSync(join(twin.out, p)) ? join(twin.out, p) : null);
  const inA = (p) => (existsSync(join(DIST, p)) && statSync(join(DIST, p)).isFile() ? join(DIST, p) : null);
  const p = path.replace(/^\/+/, "");
  if (p.startsWith("_next/static/")) return v === "B" ? inB(p) : inA(p);
  for (const c of p === "" ? ["index.html"] : [p, `${p}.html`]) {
    const f = inB(c) ?? inA(c);
    if (f) return f;
  }
  return null;
}
const server = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const path = decodeURIComponent(u.pathname);
  S.hits[path] = (S.hits[path] ?? 0) + 1;
  if (path.startsWith("/island-api/")) {
    const ok = path === "/island-api/game/island";
    res.writeHead(ok ? 200 : 404, { "content-type": "application/json" });
    return res.end(JSON.stringify(ok ? { v4: true, island: "balkans", cooks: {}, errands: {}, harvests: {}, open: {}, people: {}, first: null, at: Date.now() } : { ok: false, why: "down" }));
  }
  if (/\.html$/.test(path) || (path.length > 1 && path.endsWith("/"))) {
    res.writeHead(301, { location: (path.replace(/(?:index)?\.html$|\/$/, "") || "/") + u.search });
    return res.end();
  }
  const isPage = !extname(path);
  let v = path.startsWith("/_next/static/") ? S.statics : path === "/built.json" ? S.built : S.html;
  if (isPage && S.onceHtml) {
    v = S.onceHtml;
    S.onceHtml = null;
  }
  const f = find(path, v);
  const heads = { "cache-control": "no-cache" };
  for (const [re, hs] of HEADS) if (re.test(path)) for (const h of hs) heads[h.key.toLowerCase()] = h.value;
  if (path.startsWith("/_next/static/")) heads["cache-control"] = "no-store"; /* 端末の控えから出てくると、消えた束が在るように見える */
  if (!f) {
    res.writeHead(404, { ...heads, "content-type": "text/html" });
    return res.end("<h1>404</h1>");
  }
  res.writeHead(200, { ...heads, "content-type": MIME[extname(f)] ?? "application/octet-stream" });
  res.end(readFileSync(f));
});
await new Promise((ok) => server.listen(Number(process.env.PORT || 0), "127.0.0.1", ok));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

/* ---------------------------------------------------------------- 足 */

const exe = chromePath();
if (!exe) blind("ブラウザが見つからない（tools/sprites/chrome.mjs）");
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(path = "/", o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "ja-JP", serviceWorkers: "block" });
  await ctx.route((u) => u.origin !== ORIGIN, (r) => r.abort());
  await ctx.addInitScript(() => {
    const k = "__loads";
    try {
      sessionStorage.setItem(k, String(Number(sessionStorage.getItem(k) || 0) + 1));
    } catch {}
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).split("\n")[0]));
  if (o.before) await o.before(ctx, page);
  await page.goto(ORIGIN + path, { waitUntil: "load" });
  await sleep(o.settle ?? 1200);
  return { ctx, page, errs };
}

/** いま立っている所。版は、読み込まれている束の名前が A と B のどちらに在るか */
async function where(page) {
  const w = await page.evaluate(() => ({
    path: location.pathname,
    type: document.contentType,
    text: (document.body?.innerText || "").trim().slice(0, 60),
    css: document.styleSheets.length,
    srcs: [...document.scripts].map((s) => s.src).filter((s) => s.includes("/_next/static/chunks/")),
    view: document.querySelector(".gi-frame")?.dataset.view ?? null,
    ready: document.querySelector("[data-ready]")?.getAttribute("data-ready") ?? null,
    fallen: document.querySelector("[data-fallen]")?.getAttribute("data-fallen") ?? null,
    loads: Number(sessionStorage.getItem("__loads") || 0),
  }));
  const own = w.srcs.map((s) => new URL(s).pathname.slice(1));
  const ver = own.some((p) => existsSync(join(twin.out, p))) ? "B" : own.length ? "A" : "?";
  return { ...w, ver };
}
const plain = (w) => (w.type !== "text/html" || /\.txt$/.test(w.path) ? `字だけの画面（${w.path}「${w.text.slice(0, 24)}」）` : null);
const isPage = (w, path, ver) =>
  plain(w) ?? (w.path !== path ? `道が ${w.path}（${path} のはず）` : w.ver !== ver ? `版が ${w.ver}（${ver} のはず）` : w.text.length < 20 ? `面が空（「${w.text}」）` : null);
const near = async (page, ms = 60_000) =>
  page.waitForFunction(() => document.querySelector(".gi-frame")?.dataset.view === "near", null, { timeout: ms }).then(() => true, () => false);
const link = (page, href) => page.evaluate((h) => {
  const a = [...document.querySelectorAll("a[href]")].find((x) => x.getAttribute("href") === h);
  if (!a) return false;
  a.click();
  return true;
}, href);
const seen = (page, on) => page.evaluate((v) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v });
  document.dispatchEvent(new Event("visibilitychange"));
}, on ? "visible" : "hidden");
const shot = async (page, name) => {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};

const LEGS = {
  async health() {
    const { ctx, page, errs } = await open("/");
    await seen(page, false);
    await seen(page, true);
    await sleep(1500);
    const w = await where(page);
    await ctx.close();
    if (w.loads !== 1) return `何も起きていないのに ${w.loads} 回読み込んだ`;
    if (errs.length) return `JS エラー ${errs.length}（${errs[0]}）`;
    return isPage(w, "/", "A");
  },
  async link() {
    const { ctx, page } = await open("/about");
    deploy("B");
    if (!(await link(page, "/"))) return "表紙へのリンクが無い";
    await sleep(3500);
    const w = await where(page);
    await shot(page, "link");
    await ctx.close();
    return isPage(w, "/", "B");
  },
  async back() {
    const { ctx, page } = await open("/about");
    await link(page, "/");
    await page.waitForFunction(() => location.pathname === "/" , null, { timeout: 8000 }).catch(() => {});
    await sleep(800);
    deploy("B");
    await page.goBack({ waitUntil: "commit" }).catch(() => {});
    await sleep(2500);
    const w = await where(page);
    await ctx.close();
    /* 端末に残っていた面がそのまま出るのはよい（字だけ・空でなければ） */
    return plain(w) ?? (w.path !== "/about" ? `道が ${w.path}` : w.text.length < 20 ? "面が空" : null);
  },
  async reload() {
    const { ctx, page } = await open("/");
    deploy("B");
    await page.reload({ waitUntil: "load" });
    await sleep(1000);
    const w = await where(page);
    await ctx.close();
    return isPage(w, "/", "B");
  },
  async abort() {
    for (const [from, to] of [["/about", "/"], ["/", "/about"]]) {
      const { ctx, page } = await open(from);
      await ctx.route(/\.txt(\?|$)/, (r) => (r.request().resourceType() === "document" ? r.continue() : r.abort("connectionreset")));
      if (!(await link(page, to))) {
        await ctx.close();
        return `${from} に ${to} へのリンクが無い`;
      }
      await sleep(3500);
      const w = await where(page);
      await shot(page, `abort-${to === "/" ? "top" : to.slice(1)}`);
      await ctx.close();
      const bad = isPage(w, to, "A");
      if (bad) return bad;
    }
    return null;
  },
  async stuck() {
    for (const p of ["/index.txt", "/about.txt", "/island/balkans.txt"]) {
      const { ctx, page } = await open(p, { settle: 2500 });
      const w = await where(page);
      await ctx.close();
      const bad = isPage(w, "/", "A");
      if (bad) return `${p}: ${bad}`;
    }
    /* 本物の字のファイルは、字のまま */
    const r = await fetch(`${ORIGIN}/llms.txt`);
    if (r.headers.get("refresh")) return "/llms.txt まで表紙へ送っている";
    return null;
  },
  async walk() {
    const { ctx, page } = await open("/");
    deploy("B");
    const t0 = Date.now();
    await page.click(".gi-walk");
    const ok = await near(page);
    const w = await where(page).catch(() => ({ type: "?" }));
    await sleep(1500);
    await shot(page, "walk");
    await ctx.close();
    if (!ok) return `島に降りられない（${plain(w) ?? (w.fallen ? `受け止めの1枚: ${w.fallen}` : `「${w.text}」`)}）`;
    console.log(`     押してから島に降りるまで ${((Date.now() - t0) / 1000).toFixed(1)} 秒・読み込み ${w.loads} 回`);
    return w.ver !== "B" ? `版が ${w.ver}` : w.loads !== 2 ? `${w.loads} 回読み込んだ（2回のはず）` : null;
  },
  async flaky() {
    const { ctx, page } = await open("/");
    let n = 0;
    await ctx.route(/\/_next\/static\/chunks\/[^/]+\.js/, (r) => (n++ < 1 ? r.abort("connectionreset") : r.continue()));
    await page.click(".gi-walk");
    const ok = await near(page);
    const w = await where(page);
    await ctx.close();
    if (!n) return "束を1つも取りにいかない（この足が何も見ていない）";
    return !ok ? `島に降りられない（「${w.text}」）` : w.loads !== 1 ? `${w.loads} 回読み込んだ（1回のはず）` : null;
  },
  async return() {
    /* 字を打っている（掲示板の無い表紙に、打ちかけの欄を置いて見る） */
    let t = await open("/");
    await t.page.evaluate(() => {
      const x = document.createElement("textarea");
      x.value = "打ちかけ";
      document.body.append(x);
    });
    deploy("B");
    await seen(t.page, false);
    await seen(t.page, true);
    await sleep(1800);
    let w = await where(t.page);
    if (w.ver !== "A") return "字を打っているのに読み直した";
    await t.page.evaluate(() => document.querySelector("textarea").remove());
    await seen(t.page, false);
    await seen(t.page, true);
    await sleep(2500);
    w = await where(t.page);
    await t.ctx.close();
    const bad = isPage(w, "/", "B");
    if (bad) return `表紙で裏から戻ったのに: ${bad}`;
    /* 歩いている（近景の印）。すぐ戻ったときは替えない */
    deploy("A");
    t = await open("/");
    await t.page.click(".gi-walk");
    if (!(await near(t.page))) return "島に降りられない（この足が見られない）";
    deploy("B");
    await seen(t.page, false);
    await seen(t.page, true);
    await sleep(1800);
    w = await where(t.page);
    await t.ctx.close();
    if (w.loads !== 1 || w.view !== "near") return `歩いている途中で読み直した（${w.loads} 回）`;
    return null;
  },
  async boot() {
    deploy("B");
    S.onceHtml = "A";
    const { ctx, page } = await open("/", { settle: 3500 });
    const w = await where(page);
    await ctx.close();
    return isPage(w, "/", "B") ?? (w.loads !== 2 ? `${w.loads} 回読み込んだ（2回のはず）` : null);
  },
  async loop() {
    const { ctx, page } = await open("/");
    /* 版の印だけ新しく、面はいつまでも古い（途中の控え）。束は B しか無い */
    Object.assign(S, { statics: "B", built: "B", html: "A" });
    await page.click(".gi-walk");
    await sleep(9000);
    const w = await where(page);
    await sleep(3000);
    const w2 = await where(page);
    await ctx.close();
    if (w2.loads !== w.loads) return `読み直し続けている（${w.loads} → ${w2.loads}）`;
    return w.loads > 3 ? `ひとりでに ${w.loads - 1} 回読み直した` : null;
  },
  async fallen() {
    const { ctx, page } = await open("/");
    await ctx.route(/\/_next\/static\/chunks\/[^/]+\.js/, (r) => r.abort("connectionreset"));
    await page.click(".gi-walk");
    const up = await page.waitForSelector('[data-fallen="down"]', { timeout: 25_000 }).then(() => true, () => false);
    const w = await where(page);
    await sleep(400);
    await shot(page, "fallen-walk");
    if (!up) {
      await ctx.close();
      return `歩く画面が開けないとき、「ひらきなおす」が出ない（「${w.text}」）`;
    }
    await ctx.unroute(/\/_next\/static\/chunks\/[^/]+\.js/);
    await page.click('[data-fallen] button');
    const ok = await near(page);
    await ctx.close();
    if (!ok) return "「ひらきなおす」を押しても島に降りられない";
    /* 面の束が届かない（面を移った先） */
    const t = await open("/about");
    await t.ctx.route(/\/_next\/static\/(?:chunks|css)\//, (r) => r.abort("connectionreset"));
    await link(t.page, "/");
    const up2 = await t.page.waitForSelector('[data-fallen="down"]', { timeout: 25_000 }).then(() => true, () => false);
    const w2 = await where(t.page);
    await sleep(400);
    await shot(t.page, "fallen-page");
    await t.ctx.close();
    return up2 || w2.text.length > 200 ? null : `面の束が届かないとき、「ひらきなおす」が出ない（${w2.path}「${w2.text}」）`;
  },
};

/* ---------------------------------------------------------------- くらしの答え（`game_tour.mjs` の、ログインの要らない口） */

let tour = null;
/** 歩く画面を、くらしの答え（`change` で書き換えたもの）で開く */
async function life(change) {
  tour ??= await import("./game_tour.mjs").then(async (m) => ({ m, G: await m.loadGame() }));
  const mock = await tour.m.makeServer(tour.G, tour.m.STATES.find((x) => x.id === "rich"));
  const t = await open("/?v4mock=1&walk=1", {
    async before(ctx) {
      await mock.attach(ctx);
      await ctx.addInitScript(`(() => {
        const raw = window.fetch, change = ${change};
        window.fetch = async (u, o) => {
          const r = await raw(u, o);
          if (!/\\/game\\/v4\\/(me|act)/.test(String(u && u.url || u))) return r;
          const j = await r.clone().json();
          if (j.me) change(j.me);
          return new Response(JSON.stringify(j), { status: r.status, headers: { "content-type": "application/json" } });
        };
      })()`);
    },
  });
  await near(t.page);
  await t.page.waitForFunction(() => !!window.__game4, null, { timeout: 30_000 });
  await sleep(3000);
  return t;
}
const board = async (page, id) => {
  await page.evaluate((b) => window.__game4.open(b), id);
  await sleep(1200);
  return page.evaluate(() => ({ shut: document.querySelector("[data-shut]")?.getAttribute("data-shut") ?? null, text: document.body.innerText }));
};

LEGS.odd = async () => {
  const { ctx, page } = await life(`(me) => {
    for (const h of me.hobbies) for (const s of h.ladder) s.gains.push({ kind: "balloon", id: "x" }, { kind: "skill", id: "fly" });
    for (const p of me.book.parts) p.items.push({ key: "z:unknown", at: 1 }, { key: "d:no-such", at: 1, n: 2 });
    for (const h of ["travel", "cook", "gourmet", "photo"]) me.coop.rows.unshift({ kind: "tower-" + h, hobby: h, now: 1, next: 2, ratio: 0, by: ["fly"] });
    /* 名指しの依頼と、同時に建てている名所（決定の記録 0126）: 知らない種類・知らない対象・読めない進み */
    me.daily.tasks.push({ id: "x1", type: "balloon", on: "z:unknown", need: 1, n: 0, done: false }, { id: "x2", type: "cook", on: "d:no-such", need: 1, n: 0, done: false });
    me.coop.plots = [...(me.coop.plots || []), { id: "no-such-plot", name: "まだ知らない名所", have: 1, need: 10, likes: ["d:no-such"], shot: null }, { id: "bad" }, null];
    me.asks = { can: { cook: ["d:no-such"], fly: ["z:1"] }, ev: { "k77:cook": { type: "balloon", on: "z:1" } } };
  }`);
  const errs = [];
  for (const [id, name] of [["travel", "旅歩き"], ["cook", "クッキング"], ["gourmet", "美食家"], ["photo", "名所写真家"], ["pet", "ペット"]]) {
    for (const [tab, word] of [["", "習熟度"], [":book", "図鑑"], [id === "pet" ? ":care" : ":quest", id === "pet" ? "お世話" : "島クエスト"]]) {
      const w = await board(page, `hobby:${id}${tab}`);
      if (w.shut || !w.text.includes(name) || !w.text.includes(word)) errs.push(`${name}の${word}が開かない${w.shut ? "（落ちた）" : ""}`);
      if (id === "gourmet" && !tab) await shot(page, "odd-gourmet");
      await page.goBack().catch(() => {});
      await sleep(500);
    }
  }
  for (const id of ["daily", "level"]) {
    const w = await board(page, id);
    if (w.shut || /undefined|NaN|no-such/.test(w.text)) errs.push(`${id === "daily" ? "デイリー依頼" : "島民レベル"}が、知らない対象で崩れる`);
    await page.goBack().catch(() => {});
    await sleep(500);
  }
  await ctx.close();
  return errs.length ? errs.join("・") : null;
};
/* 前の口につないだ数分（画面だけ新しい）: 名指しの欄が1つも無い */
LEGS.before = async () => {
  const { ctx, page } = await life(`(me) => {
    delete me.asks; delete me.coop.plots;
    for (const t of me.daily.tasks) { delete t.on; delete t.verb; delete t.care; }
  }`);
  const errs = [];
  for (const [id, word] of [["daily", "デイリー依頼"], ["level", "島民レベル"], ["hobby:photo:quest", "島クエスト"], ["hobby:cook:quest", "島クエスト"]]) {
    const w = await board(page, id);
    if (w.shut || !w.text.includes(word) || /undefined|NaN/.test(w.text)) errs.push(`${id} が、前の口で開かない`);
    await page.goBack().catch(() => {});
    await sleep(500);
  }
  await ctx.close();
  return errs.length ? errs.join("・") : null;
};
LEGS.shut = async () => {
  const { ctx, page } = await life("(me) => { delete me.travel; }");
  const w = await board(page, "travel");
  await sleep(400);
  await shot(page, "shut");
  if (!w.shut) {
    await ctx.close();
    return "板が落ちたのに、島の上に何も出ない";
  }
  await page.click("[data-shut] button");
  await sleep(1200);
  const v = await where(page);
  const left = await page.evaluate(() => !!document.querySelector("[data-shut]"));
  await ctx.close();
  return left ? "「島にもどる」を押しても閉じない" : v.view !== "near" || v.loads !== 1 ? `島に戻らない（${v.view}・${v.loads} 回）` : null;
};

let bad = 0;
for (const [name, fn] of Object.entries(LEGS)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  deploy("A");
  S.onceHtml = null;
  let why;
  try {
    why = await fn();
  } catch (e) {
    why = `投げた: ${String(e?.message ?? e).split("\n")[0]}`;
  }
  if (why) bad += 1;
  console.log(`  ${why ? "NG" : "ok"}   ${name}${why ? `  … ${why}` : ""}`);
}
await browser.close();
server.close();
console.log(`\n落ちた足 ${bad}`);
process.exit(bad ? 1 : 0);
