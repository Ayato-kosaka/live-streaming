/**
 * どの入口が見えて押されたかを送る側（`site/lib/tally.ts`。決定の記録 0143）の見張り。
 *
 *     node site/selftest/tally_selftest.mjs
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった。口の側と、表の突き合わせは `functions/selftest/tally_selftest.mjs`。
 *
 * | 足 | 見るもの |
 * | --- | --- |
 * | names | 道とホストが、決めたページ・行き先に落ちる。同じページの中・メール・表に無い道は数えない |
 * | see | 1秒見えて初めて数える。ほかのものに隠れているうちは数えず、出てきたら数える |
 * | tap | 押したら、場所と行き先で数える。トップで最初に押したものだけが「次の行き先」。見えたも一緒に入る |
 * | yt | YouTube へ移ったは、きょうトップを見た人・ゲームを開いた人の段にも入る。その場で開いたものは数えない |
 * | who | 28日以内に検索から＝search・28日以内にほか＝recent・それより前と数え始める前から＝usual。初めて／2回目以降 |
 * | once | 同じ項目は1日1回だけ。次の日はまた数え、端末に前の日の項目を残さない |
 * | body | 送る体は `day` `cid` `who` `items` の4つだけ。URL・問い合わせの字が、体にも覚え書きにも無い |
 * | sign | ログインを押したあとに入った人だけが「できた」。開くだけのボタンは押したに数えない |
 * | game | 歩く画面が開いているあいだの入口は、全部「game」。前の日にも開いた人が分かる |
 * | skip | 本番以外・機械・クローラ・OBS・オーナー・端末IDを置けない端末からは1つも送らない |
 * | undo | 口が落ちていたら送り直す（3回まで）。断られた回（4xx）は送り直さない |
 * | wire | 印が、数えたい所に付いている。歩く画面の印の字が `GameLive.tsx` に在る |
 *
 * `tally.ts` と `flow.ts` はその場で JS に落として動かす（写しを置かない）。窓・覚え書き・`fetch` は偽物で、どこにも送らない。
 * 守りを1本ずつ外した写し（`BREAKS`）で、狙った足だけが落ちることも見る。
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(SITE, p), "utf8");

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

/** 名前 → [元の字, 置き換える字, 落ちるはずの足] */
const BREAKS = {
  anchor: ["u.pathname === now.pathname ? null : pageOf(u.pathname)", "pageOf(u.pathname)", ["names"]],
  noguide: ['if (seg[0] === "travel" && seg.length === 3) return "guide";', "", ["names"]],
  covered: [" || !uncovered(el)", "", ["see"]],
  giveup: ["    known.delete(el); // 次の見回りで、もう一度見張る\n", "", ["see"]],
  quick: ["}, SEE_MS));", "}, 0));", ["see"]],
  everynext: ['.some((x) => x.startsWith("next "))', ".some(() => false)", ["tap"]],
  notseen: ["  note(`see ${spot} ${to}`);\n  note(`tap", "  note(`tap", ["tap"]],
  prevented: ['if (to !== "yt" || !e.defaultPrevented) tapped', "tapped", ["yt"]],
  nohome: ['if (done("home")) did("home_yt");', "", ["yt"]],
  forever: [">= RECENT_DAYS", ">= Infinity", ["who"]],
  allnew: ['first: CAME_BEFORE ? "" : day', "first: day", ["who"]],
  resend: ["  if (m.sent.includes(item)) return;\n", "", ["once"]],
  history: ["{ ...m, day, sent: [] }", "{ ...m, day, sent: [...m.sent, 'x'] }", ["once"]],
  leak: ["who: b.who, items: b.items }", "who: b.who, items: b.items, at: window.location.href }", ["body"]],
  anyok: ['if (done("signin_go")) did("signin_ok");', 'did("signin_ok");', ["sign"]],
  fold: ['if (!el.hasAttribute("data-fold")) did', "did", ["sign"]],
  nogame: ['if (walking()) return "game";', "", ["game"]],
  nolive: ['if (cid === "anon" || !live()) return;', "", ["skip"]],
  noretry: ["if (r.status >= 500) again();", "", ["undo"]],
  endless: ["if (b.left <= 1) return;", "", ["undo"]],
};

const compile = (src) => ts.transpileModule(src, { compilerOptions: { module: "CommonJS", target: "ES2020" } }).outputText;
const FLOW = compile(read("lib/flow.ts"));
const T0 = Date.UTC(2026, 11, 26, 3);
const DAY = 86400000;
const ORIGIN = "https://ayato-arigato.com";

/** 画面の部品1つ。`spot` はいちばん近い箱の名前・`hidden` はほかのものに隠れている */
class Element {
  constructor(attrs = {}, { spot = null, hidden = false } = {}) {
    Object.assign(this, { attrs, spot, hidden, isConnected: true });
  }
  getAttribute(k) {
    return this.attrs[k] ?? null;
  }
  hasAttribute(k) {
    return k in this.attrs;
  }
  closest(q) {
    if (q === "[data-spot]") return this.spot ? new Element({ "data-spot": this.spot }) : null;
    if (q === "[data-tap]") return "data-tap" in this.attrs ? this : null;
    return "href" in this.attrs || "data-to" in this.attrs ? this : null;
  }
  contains(x) {
    return x === this;
  }
  getBoundingClientRect() {
    return { left: 0, right: 100, top: 0, bottom: 50 };
  }
}
class HTMLAnchorElement extends Element {
  get href() {
    return this.attrs.href;
  }
}
const link = (href, o) => new HTMLAnchorElement({ href: new URL(href, ORIGIN).href }, o);

const built = new Map();
/** 動かす字（`brk` があれば、守りを1本外した写し） */
function code(brk) {
  if (built.has(brk)) return built.get(brk);
  let src = read("lib/tally.ts");
  if (brk) {
    const [from, to] = BREAKS[brk];
    if (src.split(from).length !== 2) stop(`対照 ${brk} の細工が lib/tally.ts に1か所だけ当たらない`);
    src = src.replace(from, () => to);
  }
  built.set(brk, compile(src));
  return built.get(brk);
}
/** 端末1台。`open()` が1回の読み込み（同じ端末なら覚え書きが残る） */
function phone(brk, o = {}) {
  const js = code(brk);
  const p = { sent: [], now: T0, status: 200, store: new Map(Object.entries(o.store ?? {})) };
  p.items = () => p.sent.flatMap((s) => s.items);
  p.open = (path, referrer = "") => {
    const url = new URL(path, ORIGIN);
    if (o.host) url.hostname = o.host;
    const on = {};
    let timers = [];
    const v = { els: [], near: false, url };
    const later = (f, ms = 0, every = 0) => timers.push({ id: ++p.ids, f, at: p.now + ms, every }) && p.ids;
    const drop = (id) => (timers = timers.filter((t) => t.id !== id));
    const window = {
      location: url, innerWidth: 390, innerHeight: 800,
      addEventListener: (k, f) => (on[k] ??= []).push(f), removeEventListener() {},
      setTimeout: later, clearTimeout: drop, setInterval: (f, ms) => later(f, ms, ms), clearInterval: drop,
    };
    const document = {
      referrer, visibilityState: "visible", addEventListener: (k, f) => (on[k] ??= []).push(f), removeEventListener() {},
      querySelector: () => (v.near ? new Element() : null), querySelectorAll: () => v.els,
      elementFromPoint: () => v.els.find((e) => e === v.asking && !e.hidden) ?? new Element(),
    };
    class Sight {
      constructor(f) {
        this.f = f;
      }
      observe(el) {
        this.f([{ target: el, isIntersecting: true, intersectionRatio: 1, intersectionRect: { height: 50 } }]);
      }
      unobserve(el) {
        v.asking = el;
      }
      disconnect() {}
    }
    window.IntersectionObserver = Sight;
    const D = class extends Date {
      static now() {
        return p.now;
      }
    };
    const storage = { getItem: (k) => p.store.get(k) ?? null, setItem: (k, x) => p.store.set(k, String(x)), removeItem: (k) => p.store.delete(k) };
    const run = (code, need) => {
      const exports = {};
      new Function("require", "exports", "window", "document", "navigator", "localStorage", "sessionStorage", "performance", "fetch", "setTimeout",
        "Element", "HTMLAnchorElement", "IntersectionObserver", "Date", code)(
        need, exports, window, document, { webdriver: !!o.webdriver, userAgent: o.ua ?? "Mozilla/5.0 (iPhone)" }, storage, { getItem: () => null, removeItem() {} },
        { getEntriesByType: () => [{ type: "navigate" }] },
        (u, init) => {
          if (u.endsWith("/tally")) p.sent.push({ url: u, raw: init.body, ...JSON.parse(init.body) });
          return { then: (f, g) => (p.status ? f({ status: u.endsWith("/tally") ? p.status : 200 }) : g(new TypeError("x"))) };
        }, later, Element, HTMLAnchorElement, Sight, D);
      return exports;
    };
    const api = { API_BASE: "/island-api", clientId: () => {
      if (o.anon) return "anon";
      p.store.set("ayato-island-cid", "cid");
      return "cid";
    } };
    const flow = run(FLOW, (id) => (id === "./api" ? api : id === "./auth" ? { rememberedAsOwner: () => !!o.owner } : { LIVE_HOST: "ayato-arigato.com" }));
    v.mod = run(js, (id) => (id === "./api" ? api : id === "./flow" ? flow : stop(`tally.ts が知らないものを読んでいる: ${id}`)));
    v.wait = (ms) => {
      const end = p.now + ms;
      for (;;) {
        const t = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!t) break;
        p.now = Math.max(p.now, t.at);
        drop(t.id);
        if (t.every) timers.push({ ...t, at: t.at + t.every });
        t.f();
      }
      p.now = end;
    };
    v.press = (el, e = {}) => {
      const ev = { type: "click", button: 0, defaultPrevented: false, target: el, ...e };
      (on.click ?? []).forEach((f) => f(ev));
      if (e.stop) ev.defaultPrevented = true;
      v.wait(0);
    };
    v.leave = () => (on.pagehide ?? []).forEach((f) => f());
    flow.watchFlow();
    v.mod.watchTally();
    v.mod.tallyPage(url.pathname);
    return v;
  };
  p.ids = 0;
  return p;
}

const YT = "https://www.youtube.com/watch?v=abcdefghijk";
const GOOGLE = "https://www.google.com/search?q=PLANT";

function legs(brk) {
  const red = new Map();
  const leg = (name, good, why = "") => {
    if (!good) red.set(name, red.get(name) ?? why);
    else if (!red.has(name)) red.set(name, null);
  };
  let p = phone(brk);
  let v = p.open("/");
  const { toOf } = v.mod;
  for (const [href, want, here = "/"] of [["/streams", "streams"], ["/travel", "travel"], ["/travel/bulgaria", "travel"], ["/travel/bulgaria/sofia", "guide"],
    ["/months/2026-12", "months"], ["/#now", null], ["/streams?x=1#y", null, "/streams"], ["/", "home", "/about"], ["/home", null], ["/guide", null], ["/design/x", null],
    ["mailto:a@example.com", null], [YT, "yt"], ["https://www.youtube.com/t/terms", "ext"], ["https://doneru.jp/x", "doneru"], ["https://suzuri.jp/x", "suzuri"],
    ["https://x.com/x", "sns"], ["https://notx.com/x", "ext"], ["https://apps.apple.com/jp/app/id6751139648", "nanitabeyo"], ["https://example.com/", "ext"]]) {
    const got = toOf(href, new URL(here, ORIGIN).href);
    leg("names", got === want, `${href} → ${got}（${want} のはず）`);
  }

  const shy = link("/kitchen", { spot: "home-past", hidden: true });
  v.els = [link("/streams", { spot: "home-now" }), shy, new Element({ "data-see": "game_memory" })];
  v.wait(3500);
  v.leave();
  leg("see", !p.items().some((x) => x.startsWith("see")), "1秒たつ前に数えた");
  v.wait(5000);
  v.leave();
  leg("see", p.items().includes("see home-now streams") && p.items().includes("did game_memory") && !p.items().includes("see home-past kitchen"), p.items().join());
  shy.hidden = false;
  v.wait(8000);
  v.leave();
  leg("see", p.items().includes("see home-past kitchen"), "隠れていたものが出てきても数えない");

  p = phone(brk);
  v = p.open("/");
  v.press(link("/streams", { spot: "home-now" }));
  v.press(link("/kitchen", { spot: "foot" }));
  v.leave();
  leg("tap", ["see home-now streams", "tap home-now streams", "next streams", "tap home-foot kitchen"].every((x) => p.items().includes(x)) &&
    p.items().filter((x) => x.startsWith("next")).length === 1, p.items().join());
  v = p.open("/about");
  v.press(link("/streams", { spot: "nav" }));
  v.press(link("/kitchen"));
  v.leave();
  leg("tap", ["tap nav streams", "tap about kitchen"].every((x) => p.items().includes(x)) && p.items().filter((x) => x.startsWith("next")).length === 1, p.items().join());

  p = phone(brk);
  v = p.open("/about");
  v.press(link(YT), { stop: true });
  v.leave();
  leg("yt", !p.items().includes("did yt"), "その場で開いたものを、移ったに数えた");
  v.press(link(YT));
  v.leave();
  leg("yt", p.items().includes("did yt") && !p.items().includes("did home_yt"), p.items().join());
  p = phone(brk);
  p.open("/").leave();
  v = p.open("/about");
  v.press(link(YT));
  v.leave();
  leg("yt", p.items().includes("did home_yt") && !p.items().includes("did game_yt"), p.items().join());

  for (const [ref, who, came] of [[GOOGLE, "search", "search"], ["https://chatgpt.com/", "search", "ai"], ["https://www.youtube.com/", "recent", "youtube"], ["", "recent", "none"]]) {
    p = phone(brk);
    p.open("/about", ref).leave();
    leg("who", p.sent[0].who === who && p.items().includes(`came ${came} first`), `${ref} → ${p.sent[0].who} ${p.items().join()}`);
    p.now += 27 * DAY;
    p.sent.length = 0;
    p.open("/about", "").leave();
    leg("who", p.sent[0].who === who && p.items().includes("came none again"), `27日後 → ${p.sent[0].who} ${p.items().join()}`);
    p.now += DAY;
    p.sent.length = 0;
    p.open("/about", GOOGLE).leave();
    leg("who", p.sent[0].who === "usual", `28日後 → ${p.sent[0].who}`);
  }
  p = phone(brk, { store: { "ayato-island-cid": "mae" } });
  p.open("/about", GOOGLE).leave();
  leg("who", p.sent[0].who === "usual" && p.items().includes("came search again"), `前から来ていた端末 → ${p.sent[0].who} ${p.items().join()}`);

  p = phone(brk);
  for (let i = 0; i < 2; i += 1) {
    v = p.open("/about");
    v.press(link("/streams"));
    v.press(link("/streams"));
    v.leave();
  }
  const twice = p.items();
  leg("once", new Set(twice).size === twice.length && twice.includes("tap about streams"), twice.join());
  p.now += DAY;
  p.sent.length = 0;
  p.open("/kitchen").leave();
  leg("once", p.items().includes("did visit") && !/about|"x"/.test(p.store.get("ayato-island-tally")), p.store.get("ayato-island-tally"));

  p = phone(brk);
  v = p.open("/about?q=PLANT-q#PLANT", GOOGLE);
  v.press(link("https://example.com/PLANT"));
  v.wait(20000);
  leg("body", p.sent.length > 0 && p.sent.every((s) => s.url === "/island-api/tally" && Object.keys(JSON.parse(s.raw)).sort().join() === "cid,day,items,who" &&
    !/PLANT|http/.test(s.raw)) && !/PLANT|http/.test(p.store.get("ayato-island-tally")), JSON.stringify(p.sent));

  const go = (fold) => new Element({ "data-to": "signin", ...(fold ? { "data-fold": "" } : {}) });
  p = phone(brk);
  v = p.open("/me");
  v.mod.tallySigned({ uid: "x" });
  v.leave();
  leg("sign", p.items().includes("did signed") && !p.items().includes("did signin_ok"), "前から入っている人を、できたに数えた");
  p = phone(brk);
  v = p.open("/me");
  v.mod.tallySigned(undefined);
  v.press(go(true));
  v.leave();
  leg("sign", p.items().includes("did signin_see") && !p.items().includes("did signin_go") && !p.items().includes("did signed"), p.items().join());
  v.press(go(false));
  v = p.open("/me"); // Google の画面へ行って、戻ってきた
  v.mod.tallySigned({ uid: "x" });
  v.leave();
  leg("sign", p.items().includes("did signin_ok"), p.items().join());

  p = phone(brk);
  v = p.open("/");
  v.near = true;
  v.mod.tallySigned({ uid: "x" });
  v.wait(3500);
  v.press(link("/kitchen", { spot: "home-past" }));
  v.press(link(YT));
  v.leave();
  leg("game", ["did game_open", "did game_signed", "tap game kitchen", "tap game yt", "did game_yt"].every((x) => p.items().includes(x)) &&
    !p.items().some((x) => /home-|game_back|next/.test(x)), p.items().join());
  p.now += 3 * DAY;
  v = p.open("/");
  v.near = true;
  v.wait(3500);
  v.leave();
  leg("game", p.items().includes("did game_back"), "前の日にも開いた人が分からない");

  for (const o of [{ host: "127.0.0.1" }, { webdriver: true }, { ua: "Googlebot/2.1" }, { ua: "Mozilla/5.0 Chrome/127 OBS/31.0.0 Safari/537" }, { owner: true }, { anon: true }]) {
    p = phone(brk, o);
    v = p.open("/", GOOGLE);
    v.press(link(YT));
    v.wait(60000);
    v.leave();
    leg("skip", p.sent.length === 0, `${JSON.stringify(o)} から ${p.sent.length}本`);
  }

  for (const status of [500, 0]) {
    p = phone(brk);
    p.status = status;
    v = p.open("/about");
    v.wait(12000);
    p.status = 200;
    v.wait(60000);
    leg("undo", p.sent.length === 2 && p.sent[0].raw === p.sent[1].raw, `${status}: ${p.sent.length}本`);
    p = phone(brk);
    p.status = status;
    p.open("/about").wait(600000);
    leg("undo", p.sent.length === 3, `${status} のまま: ${p.sent.length}本`);
  }
  p = phone(brk);
  p.status = 429;
  p.open("/about").wait(600000);
  leg("undo", p.sent.length === 1, `429: ${p.sent.length}本`);
  return red;
}

let bad = 0;
const say = (name, why) => {
  console.log(`  ${why === null ? "○" : "×"} ${name}${why === null ? "" : `  ${why}`}`);
  if (why !== null) bad += 1;
};
for (const [name, why] of legs("")) say(name, why);

/** 印が付いているはずの所。**消えると、その入口だけ静かに0人になる** */
for (const [file, ...marks] of [
  ["components/flow/Flow.tsx", "useEffect(watchFlow, []);\n  useEffect(watchTally, []);", "tallyPage(path)", "tallySigned(user)"],
  ["app/page.tsx", 'data-spot="home-isle"'],
  ["components/home/Chapter.tsx", "data-spot={`home-${id}`}"],
  ["components/ui/PageShell.tsx", 'data-spot="nav"', 'data-spot="foot"'],
  ["components/game/GameLive.tsx", 'data-to="walk"', 'className="gi-frame"', "data-view={view}"],
  ["components/game/v4/ui/SignInGo4.tsx", 'data-to="signin"'],
  ["components/live/SignIn.tsx", 'data-to="signin" data-fold=""', 'ref={go} className="signin-go" data-to="signin"'],
  ["components/tip/TipPanels.tsx", 'data-to="signin"'],
  ["components/game/v4/story/MemoryCard.tsx", 'data-see="game_memory"', 'data-tap="game_play"'],
  ["components/game/v4/story/Moment4.tsx", 'data-see="game_memory"'],
  ["components/game/v4/story/Album4.tsx", 'data-see="game_memory"'],
]) {
  const src = read(file);
  const miss = marks.filter((m) => !src.includes(m));
  say(`wire ${file}`, miss.length ? `無い: ${miss.join(" / ")}` : null);
}
{
  const chapters = [...read("app/page.tsx").matchAll(/<Chapter\s+id="([a-z]+)"/g)].map((m) => `home-${m[1]}`);
  const spots = read("lib/tally.ts");
  const miss = chapters.filter((c) => !spots.includes(`"${c}"`));
  say("wire トップの章", chapters.length && !miss.length ? null : `場所の表に無い章: ${miss.join("・") || "章が読めない"}`);
}

console.log("\n対照（守りを1本ずつ外すと、狙った足だけが落ちる）");
for (const [name, [, , want]] of Object.entries(BREAKS)) {
  const got = [...legs(name)].filter(([, why]) => why !== null).map(([k]) => k);
  say(`${name} → ${want.join("・")}`, got.sort().join() === [...want].sort().join() ? null : `落ちたのは [${got.join("・")}]`);
}
console.log(bad ? `\n${bad}本 落ちた` : "\nぜんぶ通った");
process.exit(bad ? 1 : 0);
