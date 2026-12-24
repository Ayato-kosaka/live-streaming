/**
 * 島に着いた・YouTube へ出たを送る側（`site/lib/flow.ts`。決定の記録 0125）の見張り。
 *
 *     node site/selftest/flow_selftest.mjs
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった。口の側は `functions/selftest/flow_selftest.mjs`。
 *
 * | 足 | 見るもの |
 * | --- | --- |
 * | kinds | 参照元のホストが、決めた種類に落ちる。`google.com` を含むだけの字・ログインや支払いからの戻りを検索にしない |
 * | legacy | 古いドメインと1往復して戻った人（`lib/handoff.ts` の本物の字を走らせる）が、元の来かたに入る。控えるのは参照元の頭だけで、1回読んだら消える |
 * | again | 翌日に読み直した・「戻る」で開いた回は、着いたことにしない |
 * | body | 送る体は `event` `from` `page` `day` `cid` の5つだけ。参照元・検索語・問い合わせの字がどこにも無い |
 * | once | 同じ日に同じ来かたで着き直しても送らない・着いた面は最初のまま。来かたが違えば送る |
 * | day | 1日の切れ目は日本時間（UTC ではない）。日をまたいで出た人には、着いた日を付ける |
 * | page | 出たには、押した面ではなく着いた面を付ける。同じ日に2度は送らない |
 * | tabs | 島のタブが2つ在るとき、押したタブの来かたと着いた面を付ける |
 * | nomemo | 着いた覚えの無い人（島の中からの読み込みだけ）の出たは送らない |
 * | link | YouTube へのリンクだけ。規約の面・よそのリンク・その場で開いたもの（既定の動きを止めた）・右ボタンは数えない |
 * | skip | 本番以外・機械が動かすブラウザ・クローラ・あやとの端末からは1つも送らない |
 * | undo | 着いた知らせが届かなかった（429・503・500・電波切れ）なら、次に着いたときに送り直し、先に YouTube を押したら出たを送る。索引に無い面（400）は忘れる |
 * | wire | サイトで1回だけ組んである（`app/layout.tsx` の `<Flow />`） |
 *
 * `flow.ts` はその場で JS に落として動かす（写しを置かない）。窓・覚え書き・`fetch` は偽物で、どこにも送らない。
 * 守りを1本ずつ外した写し（`BREAKS`）で、狙った足だけが落ちることも見る。
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = readFileSync(join(SITE, "lib", "flow.ts"), "utf8");
const HANDOFF = readFileSync(join(SITE, "lib", "handoff.ts"), "utf8");
const LAYOUT = readFileSync(join(SITE, "app", "layout.tsx"), "utf8");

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
  loose: ["/^(?:(?:www|m|images)\\.)?google\\.(?:com|[a-z]{2}|com?\\.[a-z]{2})$/", "/google\\./", ["kinds"]],
  noutm: ['if (AI_UTM.has((here.searchParams.get("utm_source") ?? "").toLowerCase())) return "ai";', "", ["kinds"]],
  noround: [" || ROUND_TRIP.has(host)", "", ["kinds", "legacy"]],
  nokept: ["return kept ?? document.referrer;", "return document.referrer;", ["legacy"]],
  keepref: ['    sessionStorage.removeItem("ayato-handoff-ref");\n', "", ["legacy"]],
  reload: ["if (!live() || again()) return;", "if (!live()) return;", ["again"]],
  leak: ["body: JSON.stringify({ event, from, page, day, cid }),", "body: JSON.stringify({ event, from, page, day, cid, ref: document.referrer }),", ["body"]],
  fullurl: ["const page = first ?? window.location.pathname;", "const page = first ?? window.location.pathname + window.location.search;", ["body"]],
  resend: ["  if (first && !memo.owed.includes(from)) return;\n", "", ["once", "day", "undo"]],
  utc: ["new Date(now + 9 * 3600 * 1000)", "new Date(now)", ["day"]],
  outday: ['send("out", v, (status)', 'send("out", { ...v, day: jstDay(Date.now()) }, (status)', ["day"]],
  onetab: ["  if (here) return here;\n", "", ["tabs"]],
  pressed: ['send("out", v, (status)', 'send("out", { ...v, page: window.location.pathname }, (status)', ["page"]],
  outagain: ["  if (m?.day === v.day && m.outs.includes(v.from)) return;\n", "", ["page"]],
  terms: [' && !u.pathname.startsWith("/t/")', "", ["link"]],
  prevented: ["if (!e.defaultPrevented) out();", "out();", ["link"]],
  rightclick: ['  if (e.type === "auxclick" && e.button !== 1) return;\n', "", ["link"]],
  nobot: ["navigator.webdriver !== true", "true", ["skip"]],
  owner: [" && !rememberedAsOwner()", "", ["skip"]],
  noowed: ["if (!unknown && status !== 200) owed.push(from);", "", ["undo"]],
  forget: ["const unknown = status === 400;", "const unknown = status !== 200;", ["undo"]],
  nounknown: ["const unknown = status === 400;", "const unknown = false;", ["undo"]],
};

const T0 = Date.UTC(2026, 11, 24, 3);
class Element {
  constructor(href) {
    this.href = href;
  }
  closest() {
    return this.href ? this : null;
  }
}

const storage = (m) => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
const compile = (src) => ts.transpileModule(src, { compilerOptions: { module: "CommonJS", target: "ES2020" } }).outputText;

/** 引き継ぎ（`lib/handoff.ts`）の本物の字 */
const handoff = {};
new Function("require", "exports", compile(HANDOFF))(() => ({ SITE: { url: "https://ayato-arigato.com" } }), handoff);
if (!/^https:\/\/[^/]+$/.test(handoff.LEGACY ?? "") || !handoff.HANDOFF_SCRIPT) stop("lib/handoff.ts の LEGACY か HANDOFF_SCRIPT が読めない");

/** 端末1台。`open()` が1回の読み込み（同じ端末なら覚え書きが残る）。`tab` を渡すと、そのタブの控えと、開きかた（`type`）を使う */
function phone(brk, o = {}) {
  let src = SRC;
  if (brk) {
    const [from, to] = BREAKS[brk];
    if (src.split(from).length !== 2) stop(`対照 ${brk} の細工が lib/flow.ts に1か所だけ当たらない`);
    src = src.replace(from, () => to);
  }
  const js = compile(src);
  const store = new Map();
  const p = { sent: [], now: T0, status: 200, store };
  p.open = (href, referrer = "", { tab = new Map(), type = "navigate" } = {}) => {
    const url = new URL(href, "https://ayato-arigato.com");
    if (o.host) url.hostname = o.host;
    const on = {};
    const timers = [];
    const window = {
      location: url,
      addEventListener: (k, f) => (on[k] = f),
      removeEventListener: (k) => delete on[k],
    };
    const exports = {};
    const need = (id) => {
      if (id === "./api") return { API_BASE: "/island-api", clientId: () => o.cid ?? "cid-0123456789" };
      if (id === "./auth") return { rememberedAsOwner: () => !!o.owner };
      if (id === "@/components/clientlog/send") return { LIVE_HOST: "ayato-arigato.com" };
      return stop(`flow.ts が知らないものを読んでいる: ${id}`);
    };
    const D = class extends Date {
      static now() {
        return p.now;
      }
    };
    new Function("require", "exports", "window", "document", "navigator", "localStorage", "sessionStorage", "performance", "fetch", "setTimeout", "Element", "Date", js)(
      need, exports, window, { referrer, addEventListener() {} }, { webdriver: !!o.webdriver, userAgent: o.ua ?? "Mozilla/5.0 (iPhone)" },
      storage(store), storage(tab), { getEntriesByType: (k) => (k === "navigation" ? [{ type }] : []) },
      (u, init) => {
        p.sent.push({ url: u, keepalive: init.keepalive, raw: init.body, ...JSON.parse(init.body) });
        return { then: (f, g) => (p.status ? f({ status: p.status, ok: p.status === 200 }) : g(new TypeError("Failed to fetch"))) };
      },
      (f) => timers.push(f), Element, D,
    );
    exports.watchFlow();
    const press = (to, e = {}) => {
      const type = e.type ?? "click";
      const ev = { type, button: 0, defaultPrevented: false, target: new Element(to), ...e };
      on[type]?.(ev);
      if (e.stop) ev.defaultPrevented = true; // 面の部品は、窓の聞き手より後に止める
      timers.splice(0).forEach((f) => f());
    };
    /* 島の中の移動は、読み直さずに道だけ変わる */
    const walk = (path) => (url.pathname = path);
    return { press, walk, mod: exports };
  };
  return p;
}

const YT = "https://www.youtube.com/watch?v=abcdefghijk&t=30s";
const GOOGLE = "https://www.google.com/";
const SOFIA = "/travel/bulgaria/sofia";

function legs(brk) {
  const red = new Map();
  const leg = (name, good, why = "") => {
    if (!good) red.set(name, red.get(name) ?? why);
    else if (!red.has(name)) red.set(name, null);
  };
  const { sourceOf } = phone(brk).open("/").mod;
  const at = "https://ayato-arigato.com/x";
  for (const [ref, want, href = at] of [
    [GOOGLE, "search"], ["https://www.google.co.jp/", "search"], ["https://www.google.de/", "search"], ["https://search.yahoo.co.jp/", "search"],
    ["https://www.bing.com/", "search"], ["https://duckduckgo.com/", "search"], ["android-app://com.google.android.googlequicksearchbox/", "search"],
    ["https://chatgpt.com/", "ai"], ["https://www.perplexity.ai/", "ai"], ["https://gemini.google.com/", "ai"], ["https://copilot.microsoft.com/", "ai"],
    ["", "ai", `${at}?utm_source=chatgpt.com`], ["https://search.yahoo.co.jp/", "ai", `${at}?utm_source=openai`],
    ["https://www.youtube.com/", "youtube"], ["https://m.youtube.com/", "youtube"], ["android-app://com.google.android.youtube/", "youtube"],
    ["https://t.co/", "other"], ["https://news.google.com/", "other"], ["https://google.com.example/", "other"], ["https://notgoogle.com/", "other"],
    ["https://notchatgpt.com/", "other"], ["https://chiebukuro.yahoo.co.jp/", "other"],
    ["", "none"], ["", "none", `${at}?utm_source=PLANT`],
    ["https://ayato-arigato.com/travel", null], ["https://ayato-arigato.com/travel", null, `${at}?utm_source=openai`],
    ["https://accounts.google.com/", null], ["https://checkout.stripe.com/", null],
    [`${handoff.LEGACY}/`, null], ["https://live-streaming-d3cac.firebaseapp.com/", null],
  ]) {
    const got = sourceOf(ref, href);
    leg("kinds", got === want, `${ref || "（なし）"} ${href} → ${got}（${want} のはず）`);
  }

  let p = phone(brk);
  let v = p.open(`${SOFIA}?q=PLANT#x`, `${GOOGLE}search?q=PLANT-kensaku`);
  v.walk("/kitchen");
  v.press(YT);
  leg("body", p.sent.length === 2 && p.sent.every((s) => s.url === "/island-api/flow" && s.keepalive === true &&
    Object.keys(JSON.parse(s.raw)).sort().join() === "cid,day,event,from,page" && !/PLANT|google/.test(s.raw)) &&
    !/PLANT|google/.test([...p.store.values()].join()), JSON.stringify(p.sent));
  leg("page", p.sent[1]?.event === "out" && p.sent[1].page.startsWith(SOFIA) && p.sent[1].from === "search", JSON.stringify(p.sent[1]));
  v.press(YT);
  leg("page", p.sent.length === 2, `2度目に押した分も送った（${p.sent.length}）`);

  p = phone(brk);
  p.open(SOFIA, GOOGLE);
  v = p.open("/kitchen", GOOGLE);
  leg("once", p.sent.length === 1, `同じ来かたの着き直しで ${p.sent.length}本`);
  v.press(YT);
  leg("page", p.sent.at(-1).event === "out" && p.sent.at(-1).page === SOFIA, "その日に最初に着いた面に付いていない");
  p.open("/", "https://www.youtube.com/");
  leg("once", p.sent.at(-1).from === "youtube" && p.sent.at(-1).page === "/", "違う来かたの着いたを送らない");
  p.now += 24 * 3600000;
  p.open("/kitchen", GOOGLE);
  leg("once", p.sent.at(-1).event === "land" && p.sent.at(-1).page === "/kitchen", "次の日の着いたを送らない");
  /* 島の中のリンクを別のタブで開いた回。参照元は島なので着いたにはならず、出たは元の着いた面に付く */
  p.open("/streams", "https://ayato-arigato.com/kitchen").press(YT);
  leg("page", p.sent.at(-1).event === "out" && p.sent.at(-1).page === "/kitchen", "別のタブから出た人がつながらない");

  /* 古いドメインとの往復。検索 → 301 → 目印つきの面（ここで控える）→ 古いドメイン → 同じ面 */
  for (const [ref, want] of [[`${GOOGLE}search?q=PLANT-kensaku`, "search"], ["https://chatgpt.com/", "ai"], ["", "none"]]) {
    p = phone(brk);
    const tab = new Map();
    let gone = "";
    new Function("location", "document", "navigator", "history", "localStorage", "sessionStorage", "crypto", handoff.HANDOFF_SCRIPT)(
      { hostname: "ayato-arigato.com", pathname: SOFIA, search: "", hash: handoff.MARK, replace: (u) => (gone = u) },
      { referrer: ref }, { userAgent: "Mozilla/5.0 (iPhone)" }, { state: null, replaceState() {} }, storage(p.store), storage(tab), { getRandomValues: (a) => a.fill(7) });
    if (!gone.startsWith(`${handoff.LEGACY}/handoff#`)) stop("引き継ぎの往復が始まらない（lib/handoff.ts）");
    leg("legacy", !/PLANT/.test(gone + [...tab.values()].join()), "参照元の道か検索語を控えた・よそへ渡した");
    p.open(SOFIA, `${handoff.LEGACY}/`, { tab }).press(YT);
    leg("legacy", p.sent.map((s) => `${s.event} ${s.from} ${s.page}`).join() === `land ${want} ${SOFIA},out ${want} ${SOFIA}`, `${ref || "（なし）"} → ${JSON.stringify(p.sent)}`);
    p.now += 24 * 3600000;
    p.open("/kitchen", `${handoff.LEGACY}/me`, { tab });
    leg("legacy", p.sent.length === 2, "控えを2度使った・控えの無い古いドメインからを着いたことにした");
  }

  p = phone(brk);
  p.open(SOFIA, GOOGLE);
  p.now += 24 * 3600000;
  for (const type of ["reload", "back_forward"]) p.open("/kitchen", GOOGLE, { type });
  leg("again", p.sent.length === 1, `読み直し・戻るで ${p.sent.length - 1}本`);

  /* 日本時間 23:50 → 翌 00:10（UTC では同じ日） */
  p = phone(brk);
  p.now = Date.UTC(2026, 11, 24, 14, 50);
  v = p.open(SOFIA, GOOGLE);
  p.now += 20 * 60000;
  v.press(YT);
  p.open("/kitchen", GOOGLE);
  leg("day", p.sent.map((s) => `${s.event} ${s.day} ${s.page}`).join() === `land 2026-12-24 ${SOFIA},out 2026-12-24 ${SOFIA},land 2026-12-25 /kitchen`, JSON.stringify(p.sent));
  /* 日本時間 08:50 → 09:10（UTC だけ日が替わる） */
  p = phone(brk);
  p.now = Date.UTC(2026, 11, 24, 23, 50);
  p.open(SOFIA, GOOGLE);
  p.now += 20 * 60000;
  p.open("/kitchen", GOOGLE);
  leg("day", p.sent.length === 1, `日本時間の同じ日に ${p.sent.length}本`);

  for (const [ref, from] of [["", "none"], ["https://chatgpt.com/", "ai"]]) {
    p = phone(brk);
    v = p.open(SOFIA, GOOGLE);
    const w = p.open("/kitchen", ref);
    v.press(YT);
    w.press(YT);
    leg("tabs", p.sent.slice(2).map((s) => `${s.event} ${s.from} ${s.page}`).join() === `out search ${SOFIA},out ${from} /kitchen`, JSON.stringify(p.sent.slice(2)));
  }

  p = phone(brk);
  p.open("/kitchen", "https://ayato-arigato.com/").press(YT);
  leg("nomemo", p.sent.length === 0, `${p.sent.length}本`);

  p = phone(brk);
  v = p.open("/privacy", GOOGLE);
  for (const [to, e] of [["https://www.youtube.com/t/terms"], ["https://suzuri.jp/x"], ["https://youtube.com.example/"], ["/streams"], [""], [YT, { stop: true }], [YT, { type: "auxclick", button: 2 }]]) {
    v.press(to, e);
    leg("link", p.sent.length === 1, `数えないはずの ${to} ${JSON.stringify(e ?? {})}`);
    p.sent.length = 1;
  }
  for (const [to, e] of [["https://youtu.be/abcdefghijk"], ["https://www.youtube.com/@ayato"], [YT, { type: "auxclick", button: 1 }]]) {
    p = phone(brk);
    p.open("/privacy", GOOGLE).press(to, e);
    leg("link", p.sent.length === 2, `数えるはずの ${to} ${JSON.stringify(e ?? {})}`);
  }

  for (const o of [{ host: "127.0.0.1" }, { host: new URL(handoff.LEGACY).hostname }, { webdriver: true }, { ua: "Mozilla/5.0 (compatible; Googlebot/2.1)" }, { owner: true }, { cid: "anon" }]) {
    p = phone(brk, o);
    p.open(SOFIA, GOOGLE).press(YT);
    leg("skip", p.sent.length === 0, `${JSON.stringify(o)} から ${p.sent.length}本`);
  }

  for (const status of [429, 503, 500, 0]) {
    p = phone(brk);
    p.status = status;
    p.open(SOFIA, GOOGLE);
    p.status = 200;
    p.open("/kitchen", GOOGLE);
    p.open("/kitchen", GOOGLE);
    leg("undo", p.sent.length === 2 && p.sent[1].page === SOFIA, `${status}: 着いたを、最初の面で1度だけ送り直さない ${JSON.stringify(p.sent)}`);
    p = phone(brk);
    p.status = status;
    v = p.open(SOFIA, GOOGLE);
    p.status = 200;
    v.press(YT);
    leg("undo", p.sent.length === 2 && p.sent[1].event === "out" && p.sent[1].page === SOFIA, `${status}: 着いたが落ちたあとの出たを送らない ${JSON.stringify(p.sent)}`);
  }
  p = phone(brk);
  p.status = 400;
  v = p.open("/tip", GOOGLE);
  p.status = 200;
  v.press(YT);
  p.open(SOFIA, GOOGLE);
  leg("undo", p.sent.map((s) => `${s.event} ${s.page}`).join() === `land /tip,land ${SOFIA}`, `索引に無い面を忘れない ${JSON.stringify(p.sent)}`);
  return red;
}

let bad = 0;
const say = (name, why) => {
  console.log(`  ${why === null ? "○" : "×"} ${name}${why === null ? "" : `  ${why}`}`);
  if (why !== null) bad += 1;
};
for (const [name, why] of legs("")) say(name, why);
say("wire", LAYOUT.split("<Flow />").length === 2 && /import Flow from "@\/components\/flow\/Flow"/.test(LAYOUT) &&
  /useEffect\(watchFlow, \[\]\)/.test(readFileSync(join(SITE, "components", "flow", "Flow.tsx"), "utf8")) ? null : "layout.tsx に1回だけ組んでいない");
console.log("\n対照（守りを1本ずつ外すと、狙った足だけが落ちる）");
for (const [name, [, , want]] of Object.entries(BREAKS)) {
  const got = [...legs(name)].filter(([, why]) => why !== null).map(([k]) => k);
  say(`${name} → ${want.join("・")}`, got.sort().join() === [...want].sort().join() ? null : `落ちたのは [${got.join("・")}]`);
}
console.log(bad ? `\n${bad}本 落ちた` : "\nぜんぶ通った");
process.exit(bad ? 1 : 0);
