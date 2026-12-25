#!/usr/bin/env node
/**
 * **島の画面を、本物のブラウザで開いて、目と指と読み上げの足を当てる。**
 *
 *     node tools/sprites/v4look.mjs --dist site/.next-3130             # 全部の足 + 対照
 *     … --legs wrap,axe --screens market,pet                           # 絞る（対照は、絞った足の分だけ）
 *     … --shots <置き場>                                                # 画も残す
 *     … --css ':root{--u4-head:#955410}'                                # 書き出す前に、css の直しを当てて見る
 *     … --write                                                        # 直ったのに控え（v4look_known.json）に残っている物を消す
 *     … --webkit                                                       # iPhone の描き手で、代表6画面の tab・act・overlap
 *
 * 画面の並びと開き方は `site/selftest/_render4/screens.mjs` の `look`（画面 × 状態の検査と同じ1つの表。別に並べると、片方だけに
 * 在る画面が漏れる）。口は `game_tour.mjs` の手元の口（本番の決まりのまま）。
 *
 * | 足 | 見るもの | どこで |
 * | --- | --- | --- |
 * | isle | 近景・全景・見わたす・メニューを、ボタンを押して行き来する。毎回、押せるはずのボタンが上に在り、島の絵が一色でない | 390 |
 * | tab | Tab を20回。焦点が開いている板の外へ出ない。メニューは、閉じると開いたボタンへ返る | 390・全部の画面 |
 * | wrap | ボタンの字が、語の途中で折れない・枠からはみ出さない | 390・全部の画面 |
 * | axe | 字の対比 4.5（大きい字は 3）・見える字が読み上げの名前に入っている・名前の無いボタンと絵・行き先の無い aria | 390・全部の画面 |
 * | act | 並んだ品の最後を押しても、出てきたボタンが画面の中に在って押せる | 4つの幅・代表の画面 |
 * | overlap | 島の札が、開いた板の見出しの上に載らない。電波の切れた1行を出しても、題・「？」・「×」に重ならず、1行がいちばん上に在る | 4つの幅・代表の画面 |
 * | story | 名所の布を外したあとの「お話の続きを見る」を1度押すと、3秒のうちに主人公が歩き出すか、板が開く | 390・844×390 |
 *
 * 対照は、書き出しを作り直さずに、同じ画面へ壊した css か js を足して回し、同じ足が赤くなるかを見る。
 * 終了コード 0 通った / 1 落ちた / 2 見張れない（書き出し・ブラウザが無い、島が起きない）
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const argv = process.argv.slice(2);
const opt = (k, d = "") => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const die = (why) => (console.error(`v4look: 見張れません: ${why}`), process.exit(2));
const LEGS = ["isle", "tab", "wrap", "axe", "act", "overlap", "story"];
const legs = opt("legs") ? opt("legs").split(",") : argv.includes("--webkit") ? ["tab", "act", "overlap"] : LEGS;
for (const l of legs) if (!LEGS.includes(l)) die(`${l} という足は無い（${LEGS.join("・")}）`);
const dist = resolve(opt("dist", process.env.DIST ?? ""));
if (!existsSync(join(dist, "index.html"))) die(`${dist} に書き出しが無い（--dist）`);
let shots = opt("shots");
if (shots) mkdirSync(shots, { recursive: true });
const PORT = Number(opt("port", "4199"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 書き出しを配る（この道具の中だけ。終われば消える） */
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".txt": "text/plain" };
const web = createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
  const f = [p, `${p}.html`, `${p}/index.html`].map((x) => join(dist, x)).find((x) => x.startsWith(dist) && existsSync(x) && statSync(x).isFile());
  if (!f) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": TYPE[extname(f)] ?? "application/octet-stream" });
  createReadStream(f).pipe(r);
});
await new Promise((ok, no) => web.once("error", no).listen(PORT, "127.0.0.1", ok)).catch((e) => die(`ポート ${PORT} を使えない（${e.code}）`));

process.env.ORIGIN = `http://127.0.0.1:${PORT}`;
process.env.CHAR_RELAY ??= "http://127.0.0.1:9";
const tour = await import("./game_tour.mjs");
const { loadPlaywright } = await import("./repo.mjs");
const { PNG } = createRequire(import.meta.url)("pngjs");
const { SCREENS } = await import(pathToFileURL(join(ROOT, "site/selftest/_render4/screens.mjs")).href);
const { more } = await import(pathToFileURL(join(ROOT, "site/selftest/_render4/states.mjs")).href);
const { SEL, HOOK } = tour;
const G = await tour.loadGame();
const figs = (await import("./play_figs.mjs")).STATES;
const STATES = new Map([...tour.STATES, figs.find((s) => s.id === "life")].map((s) => [s.id, s]));
for (const s of await more({ imp: (p) => import(pathToFileURL(join(ROOT, p)).href) }, (id) => STATES.get(id))) STATES.set(s.id, s);

const PHONE = { w: 390, h: 844, touch: true };
const SIZES = [PHONE, { w: 360, h: 640, touch: true }, { w: 844, h: 390, touch: true }, { w: 1280, h: 800, touch: false }];
/** 幅を替えて見る代表（板の形が違うもの） */
const FACES = ["store", "market", "pet", "edit", "travel", "bag", "wear", "menu", "hobby-cook-book", "level", "album", "follow"];
const want = opt("screens") ? opt("screens").split(",") : null;
const screens = SCREENS.filter((s) => s.look && (!want || want.includes(s.id)));
if (!screens.length) die("見る画面が無い");

/* ---- 画面の中で動く測り方 ---- */

/** いちばん上の板（無ければ body） */
const TOOLS = () => {
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest("[inert],[aria-hidden=true]");
  /** 目に見える（読み上げから外した飾りも含む） */
  const seenBy = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest("[inert]");
  const top = () => [...document.querySelectorAll(".w4-pick,.ph4-top,.st4-got,.gt,.st4-isle,.u4-full,.u4-panel,.g-sheet")].filter(vis).at(-1) ?? document.querySelector(".gi-frame") ?? document.body;
  const text = (e) => (e.innerText ?? e.textContent ?? "").replace(/[\u200b\u2060\s]+/g, "");
  const name = (e) => `${e.tagName.toLowerCase()}${typeof e.className === "string" && e.className ? `.${e.className.trim().split(/\s+/)[0]}` : ""}「${(e.getAttribute("aria-label") ?? text(e)).replace(/[\u200b\u2060\s]+/g, "").replace(/\d+/g, "N").slice(0, 24)}」`;
  const at = (e) => {
    const r = e.getBoundingClientRect();
    const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return { out: true };
    const h = document.elementFromPoint(x, y);
    return { ok: !!h && (h === e || e.contains(h) || h.contains(e)), by: h && name(h) };
  };
  /* `color-mix()` の答えは `color(srgb 0.99 0.96 0.8)` で返る（0〜1）。そのまま読むと真っ黒の地と数える */
  const rgba = (s) => { const m = s.match(/[\d.]+/g)?.map(Number), k = /^color\(srgb /.test(s) ? 255 : 1; return m && [m[0] * k, m[1] * k, m[2] * k, m[3] ?? 1]; };
  const over = (a, b) => { const k = a[3] + b[3] * (1 - a[3]); return k ? [0, 1, 2].map((i) => (a[i] * a[3] + b[i] * b[3] * (1 - a[3])) / k).concat(k) : [0, 0, 0, 0]; };
  const lum = (c) => [0.2126, 0.7152, 0.0722].reduce((n, k, i) => { const v = c[i] / 255; return n + k * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  /** 字の後ろに在りうる地の色ぜんぶ（重ねた絵や島の上なら null＝機械では決めない） */
  const grounds = (e) => {
    let acc = [[0, 0, 0, 0]];
    for (let n = e; n; n = n.parentElement) {
      const c = getComputedStyle(n);
      if (/url\(/.test(c.backgroundImage)) return null;
      const base = rgba(c.backgroundColor);
      const stops = (c.backgroundImage.match(/rgba?\([^)]+\)/g) ?? []).map(rgba);
      acc = stops.length ? acc.flatMap((a) => stops.map((x) => over(a, over(x, base)))) : acc.map((a) => over(a, base));
      if (acc.every((a) => a[3] > 0.99)) return acc;
      if (c.position === "fixed") return null;
    }
    return null;
  };
  window.__look = {
    wrap() {
      const bad = [];
      /* 助詞の後ろ（ひらがな → 漢字・カタカナ）で折れるのは、文節の切れ目 */
      const kana = (w) => /^\p{Script=Hiragana}{1,2}[\p{Script=Han}\p{Script=Katakana}]/u.test(w);
      const seg = new Intl.Segmenter("ja", { granularity: "word" });
      for (const b of top().querySelectorAll("button,[role=tab],[role=button],a,h1,h2,h3")) {
        if (!vis(b)) continue;
        const box = b.getBoundingClientRect();
        const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
        for (let n; (n = walk.nextNode()); ) {
          if (!seenBy(n.parentElement) || !n.data.trim()) continue;
          const c = getComputedStyle(n.parentElement);
          const r = document.createRange();
          for (const s of seg.segment(n.data)) {
            const w = s.segment.replace(/\u2060/g, "");
            if (w.length < 2 || !/[\p{L}\p{N}]/u.test(w)) continue;
            r.setStart(n, s.index);
            r.setEnd(n, s.index + s.segment.length);
            const q = [...r.getClientRects()].filter((x) => x.width > 0.5);
            if (new Set(q.map((x) => Math.round(x.y / 6))).size > 1 && !kana(w) && Math.max(...q.map((x) => x.y)) - Math.min(...q.map((x) => x.y)) > parseFloat(c.fontSize) * 0.7) bad.push(`${name(b)} の「${w}」が途中で折れる`);
            else if (b.matches(".u4-btn,[role=tab],.u4-panel button,.u4-full button") && c.textOverflow !== "ellipsis" && q.some((x) => x.left < box.left - 2 || x.right > box.right + 2)) bad.push(`${name(b)} の「${w}」が枠からはみ出す`);
          }
        }
      }
      return [...new Set(bad)];
    },
    axe() {
      const bad = [];
      const root = top();
      let unknown = 0, seen = 0;
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode()); ) {
        const e = n.parentElement;
        if (!n.data.replace(/[\s\u200b\u2060]/g, "") || !seenBy(e) || e.closest("button:disabled,[aria-disabled=true],script,style,noscript")) continue;
        const c = getComputedStyle(e);
        if (parseFloat(c.fontSize) < 1 || e.getBoundingClientRect().width < 2) continue;
        let fade = 1;
        for (let p = e; p; p = p.parentElement) fade *= Number(getComputedStyle(p).opacity);
        if (fade < 0.05) continue;
        seen++;
        const line = parseFloat(c.webkitTextStrokeWidth) >= 2 ? [rgba(c.webkitTextStrokeColor)] : null;
        const g = line ?? grounds(e);
        if (!g) { unknown++; continue; }
        const ink = rgba(c.color);
        ink[3] *= fade;
        const px = parseFloat(c.fontSize), big = px >= 24 || (px >= 18.66 && Number(c.fontWeight) >= 700);
        const each = g.map((x) => ratio(over(ink, x), x));
        const low = Math.min(...each);
        /* 模様の透けた所と重なる地は、どちらの色の上に字が在るか決められない */
        if (low < (big ? 3 : 4.5) - 0.005 && Math.max(...each) >= (big ? 3 : 4.5)) { unknown++; continue; }
        if (low < (big ? 3 : 4.5) - 0.005) bad.push(`対比 ${low.toFixed(2)}: ${name(e)} ${c.color} / ${g.map((x) => `rgb(${x.slice(0, 3).map(Math.round).join(",")})`).at(-1)}`);
      }
      for (const e of root.querySelectorAll("button,a[href],[role=button],[role=tab],[role=radio],[role=option]")) {
        if (!vis(e)) continue;
        const says = e.getAttribute("aria-label")?.replace(/[\u200b\u2060\s]+/g, "");
        /* 見える字（読み上げから外した飾りは除く） */
        const seenText = (() => { let s = ""; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode()); ) if (!n.parentElement.closest("[aria-hidden=true]") && n.parentElement.getClientRects().length) s += n.data; return s.replace(/[\u200b\u2060\s]+/g, ""); })();
        if (!says && !seenText && !e.getAttribute("aria-labelledby") && ![...e.querySelectorAll("img[alt],svg[aria-label],[aria-label]")].some((i) => i.alt || i.getAttribute("aria-label"))) bad.push(`名前の無いボタン: ${name(e)}`);
        if (says && /\p{L}/u.test(seenText) && !says.includes(seenText)) bad.push(`見える字「${seenText.replace(/\d+/g, "N").slice(0, 24)}」が、読み上げの名前「${says.replace(/\d+/g, "N").slice(0, 24)}」に無い`);
      }
      for (const e of root.querySelectorAll("img:not([alt])")) if (vis(e)) bad.push(`alt の無い絵: ${name(e)}`);
      for (const e of root.querySelectorAll("[role=tab]")) if (!e.closest("[role=tablist]")) bad.push(`tablist の外の tab: ${name(e)}`);
      for (const k of ["aria-labelledby", "aria-describedby", "aria-controls"]) for (const e of root.querySelectorAll(`[${k}]`)) for (const id of e.getAttribute(k).split(/\s+/)) if (id && !document.getElementById(id) && !(k === "aria-controls" && (e.getAttribute("aria-expanded") === "false" || e.getAttribute("aria-selected") === "false"))) bad.push(`${k} の先が無い: ${name(e)}`);
      return { bad: [...new Set(bad)], seen, unknown, at: name(root) };
    },
    focus() {
      const a = document.activeElement, t = top();
      return { on: a && a !== document.body ? name(a) : null, inside: t.matches("body,.gi-frame") || (t.matches(".st4-isle,.gt,.w4-pick,.ph4-top") && !!a?.closest(".gi-frame")) || !a || a === document.body || t.contains(a) || a === t };
    },
    /** 並んだ品の最後（選ぶと札やボタンが出る物）を押し、その前から在ったボタンを控える */
    last() {
      const t = top();
      const has = (e) => vis(e) && !e.disabled;
      const all = [...t.querySelectorAll(".u4-cell,[aria-pressed],[role=radio],[role=option],[aria-haspopup],[aria-expanded]:not(summary)")].filter((e) => has(e) && !e.closest(".u4-head,[role=tablist],.hp4") && !e.matches(".hp4-q"));
      window.__was = new Set([...t.querySelectorAll("button")].filter(vis));
      const e = all.at(-1);
      e?.scrollIntoView({ block: "center" });
      e?.setAttribute("data-look-last", "1");
      return e ? name(e) : null;
    },
    after() {
      const t = top();
      const all = [...t.querySelectorAll("button")].filter((b) => vis(b) && !b.disabled);
      const fresh = all.filter((b) => !window.__was.has(b));
      const foot = all.filter((b) => b.closest(".u4-foot,.pl4-foot"));
      return (fresh.length ? fresh : foot).map((b) => ({ n: name(b), ...at(b) })).filter((x) => x.out || !x.ok);
    },
    line() {
      const line = [...document.querySelectorAll(".l4 [data-line] > :not(:empty)")].filter(vis)[0];
      if (!line) return null;
      const a = line.getBoundingClientRect();
      const bad = [];
      /* 1行は指を下へ通す（`pointer-events: none`）。重なりの前後だけを測るので、測る間だけ受ける形にする */
      const box = line.closest(".l4");
      const all = [box, ...box.querySelectorAll("*")];
      for (const e of all) e.style.setProperty("pointer-events", "auto", "important");
      const h = at(line);
      for (const e of all) e.style.removeProperty("pointer-events");
      if (!h.ok) bad.push(`1行が ${h.out ? "画面の外" : `${h.by} の下`}に在る`);
      for (const e of top().querySelectorAll(".u4-head h2,.u4-head .u4-x,.u4-head .hp4-q,.u4-x,.g-close")) {
        if (!vis(e)) continue;
        /* 題の箱は横に伸びているので、字の在る所で測る */
        const w = document.createRange();
        w.selectNodeContents(e);
        const r = (e.matches("h2") ? w : e).getBoundingClientRect();
        const x = Math.min(a.right, r.right) - Math.max(a.left, r.left), y = Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top);
        if (x > 2 && y > 2) bad.push(`1行が ${name(e)} に重なる（${Math.round(x)}×${Math.round(y)}）`);
      }
      return bad;
    },
    /* 板の見出しの字（左・まん中・右）が、いちばん上に在る */
    head() {
      const bad = [];
      for (const e of top().querySelectorAll(".st4-act,.u4-head h2,.g-title")) {
        if (!vis(e) || !text(e)) continue;
        const w = document.createRange();
        w.selectNodeContents(e);
        const r = w.getBoundingClientRect();
        for (const k of [0.06, 0.5, 0.94]) {
          const [x, y] = [r.x + r.width * k, r.y + r.height / 2];
          if (y < 0 || y >= innerHeight) { bad.push(`見出しの${name(e)} が画面の外`); break; }
          const h = document.elementFromPoint(x, y);
          if (h && h !== e && !e.contains(h) && !h.contains(e)) { bad.push(`見出しの${name(e)} の上に ${name(h)} が載る`); break; }
        }
      }
      /* 「どれを進める？」の「とじる」が、送らずに下の縁まで見える */
      const shut = top().querySelector(".st4-follow + .st4-end button");
      if (shut) {
        const r = shut.getBoundingClientRect();
        const h = document.elementFromPoint(r.x + r.width / 2, r.bottom - 1);
        if (h !== shut && !shut.contains(h)) bad.push(`足元の${name(shut)} の下が欠ける`);
      }
      return bad;
    },
    hit: (sel) => { const e = [...document.querySelectorAll(sel)].filter(vis).at(-1); return e ? { n: name(e), ...at(e) } : null; },
  };
};

/* ---- 開く・行き来する ---- */

const pw = await loadPlaywright();
const kind = argv.includes("--webkit") ? "webkit" : "chromium";
const exe = process.env.CHROME_PATH ?? (kind === "chromium" ? ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync) : undefined);
const br = await (pw[kind] ?? pw.default[kind]).launch({ ...(exe ? { executablePath: exe } : {}), args: kind === "chromium" ? ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] : [] }).catch((e) => die(`ブラウザが起きない（${String(e).split("\n")[0]}）`));

async function island(state, size = PHONE, css = opt("css")) {
  const st = STATES.get(state) ?? die(`${state} という状態は無い`);
  const srv = await tour.makeServer(G, st);
  const ctx = await br.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, ...(size.touch && kind !== "firefox" ? { isMobile: true } : {}), deviceScaleFactor: 1, locale: "ja-JP", timezoneId: "Asia/Tokyo", reducedMotion: "reduce" });
  await srv.attach(ctx);
  await ctx.addInitScript(TOOLS);
  const page = await ctx.newPage();
  const q = st.query ?? "1";
  await page.goto(`${process.env.ORIGIN}/index.html?v4mock=${q}`, { waitUntil: "domcontentloaded" });
  if (css) await page.addStyleTag({ content: css });
  await page.waitForSelector(SEL.walk, { state: "visible", timeout: 90_000 });
  await sleep(800);
  const cover = legs.includes("axe") && !want && size === PHONE && state === "life" ? await page.evaluate(() => window.__look.axe()) : null;
  await page.click(SEL.walk);
  await page.waitForFunction((H) => !!window[H] && document.querySelector(".gi-play")?.dataset.ready === "1", HOOK, { timeout: 150_000 }).catch(() => die(`島が起きない（${state}）`));
  await sleep(1500);
  const P = { page, ctx, state, size, cover };
  await calm(P);
  return P;
}
/** 会話・祝い・札を閉じる。何も出ていないのが2回続いたら済み（はじめての人の会話は、島が出てから1〜2秒遅れて始まる） */
async function calm({ page }) {
  let quiet = 0;
  for (let i = 0; i < 24; i++) {
    const s = await page.evaluate((H) => ({ busy: !!document.querySelector(".w4-pick,.ph4-top,.st4-isle button,.gt,.u4-gain,.st4-got,.st4-mo,.u4-full,.u4-panel:not(.m4)"), menu: !!document.querySelector("#gm-panel"), far: document.querySelector(".gi-frame")?.dataset.view === "far", H: !!window[H] }), HOOK);
    if (s.menu) await page.evaluate((H) => window[H].menu(false), HOOK);
    else if (s.busy) await page.keyboard.press("Escape");
    else if (s.far) await page.click(SEL.walk).catch(() => {});
    else if (++quiet > 1) return true;
    else {
      await sleep(900);
      continue;
    }
    quiet = 0;
    await sleep(350);
  }
  return false;
}
async function go(P, s) {
  const { page } = P;
  for (const [what, a] of s.look.do) {
    if (what === "board") await page.evaluate(([H, id]) => window[H].open(id), [HOOK, a]);
    else if (what === "menu") await page.click(SEL.menuButton);
    else if (what === "band") await page.click(".st4-band", { timeout: 12_000 });
    else if (what === "far") await page.click(SEL.far);
    else if (what === "near") {
      /* はじめての人の会話が、降ろすのと同時に始まることがある。閉じてから、もう一度降ろす */
      for (let k = 0; k < 4; k++) {
        await page.evaluate(([H, id]) => window[H].near(id), [HOOK, a]);
        await sleep(900);
        if (!(await page.evaluate(() => !!document.querySelector(".st4-isle button,.gt,.st4-mo")))) break;
        await calm(P);
      }
    }
    else if (what === "peek") {
      const p = G.aim.standOf(a.split(":")[1]);
      await page.evaluate(([H, x, y]) => window[H].peek(x, y), [HOOK, p[0] - 44, p[1] + 2]);
    } else if (what === "press") {
      const at = s.look.do.find(([w]) => w === "near")?.[1];
      for (let k = 0; ; k++) {
        const got = await page
          .waitForFunction(([S, t]) => document.querySelector(S)?.textContent.replace(/[\u200b\u2060\s]/g, "").includes(t), [SEL.act, a], { timeout: 12_000 })
          .catch((e) => e);
        if (!(got instanceof Error)) break;
        /* 降ろしたあとに会話が始まった（混んだ箱では、降ろしてから1秒より後に始まる）: 閉じてから、もう一度降ろす。会話でなければ赤 */
        const talk = await page.evaluate(() => !!document.querySelector(".st4-isle button,.gt,.st4-mo"));
        if (k > 1 || !at || !talk) {
          const act = await page.evaluate((S) => document.querySelector(S)?.textContent ?? "無し", SEL.act);
          throw new Error(`「${a}」が出ない（出ているのは ${act}${talk ? "・会話中" : ""}）`);
        }
        await calm(P);
        await page.evaluate(([H, id]) => window[H].near(id), [HOOK, at]);
      }
      await page.click(SEL.act);
    } else die(`${s.id}: ${what} という開き方を知らない`);
    await sleep(500);
  }
  /* 島の中の遊びの層は板でないので、画面の表が書いた目印（`look.see`）で開いたとみる */
  const box = !s.look.see && (s.is.some((x) => /^(sheet|board):/.test(x)) || s.id === "menu");
  if (s.look.see) await page.waitForSelector(s.look.see, { state: "visible", timeout: 20_000 });
  if (box) await page.waitForSelector(".u4-full,.u4-panel,.g-sheet", { state: "visible", timeout: 12_000 });
  if (s.id === "talk" || s.id === "follow") await page.waitForSelector(".st4-isle", { state: "visible", timeout: 12_000 });
  await sleep(900);
}
async function picture(P, name) {
  const b = await P.page.screenshot({ ...(shots ? { path: join(shots, `${name}-${P.size.w}.png`) } : {}) });
  return b;
}
/** 島の絵が一色か（真っ白・真っ黒・海だけの1色） */
async function plain(P) {
  const png = PNG.sync.read(await P.page.screenshot());
  const n = new Map();
  let all = 0;
  for (let y = Math.floor(png.height * 0.25); y < png.height * 0.75; y += 7) for (let x = 5; x < png.width; x += 7) {
    const i = (y * png.width + x) * 4;
    const k = (png.data[i] >> 4) * 256 + (png.data[i + 1] >> 4) * 16 + (png.data[i + 2] >> 4);
    n.set(k, (n.get(k) ?? 0) + 1);
    all++;
  }
  return Math.max(...n.values()) / all > 0.9;
}

/* ---- 足 ---- */
const found = new Map();
let sees = 0, dim = 0;
const hit = (leg, id, what) => found.set(`${leg} | ${id} | ${what}`, true);

const LEG = {
  async tab(P, s) {
    const { page } = P;
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("Tab");
      const f = await page.evaluate(() => window.__look.focus());
      if (!f.inside) return hit("tab", s.id, `Tab で板の外の ${f.on} へ出る`);
    }
    if (s.id !== "menu") return;
    await page.keyboard.press("Escape");
    await sleep(600);
    if (!(await page.evaluate((q) => document.activeElement?.matches(q), SEL.menuButton))) hit("tab", s.id, "閉じても、開いたボタンへ焦点が返らない");
  },
  async wrap(P, s) {
    for (const w of await P.page.evaluate(() => window.__look.wrap())) hit("wrap", s.id, w);
  },
  async axe(P, s) {
    const r = await P.page.evaluate(() => window.__look.axe());
    sees += r.seen;
    dim += r.unknown;
    if (process.env.LOUD) console.log(s.id, r.at, r.seen, r.unknown);
    for (const w of r.bad) hit("axe", s.id, w);
  },
  async act(P, s) {
    const { page, size } = P;
    if (!s.look.pick) return;
    for (const t of [s.look.pick].flat()) if (t !== true) (await page.locator("[role=tab]", { hasText: t }).last().click({ timeout: 4000 }), await sleep(500));
    const n = await page.evaluate(() => window.__look.last());
    if (!n) return hit("act", s.id, `${size.w}: 選べる品が1つも無い`);
    await sleep(250);
    if (!(await page.click("[data-look-last]", { timeout: 4000 }).then(() => true, () => false))) return hit("act", s.id, `${size.w}: 最後の品 ${n} を押せない`);
    await sleep(700);
    if (shots) await picture(P, `${s.id}-act`);
    for (const x of await page.evaluate(() => window.__look.after())) hit("act", s.id, `${size.w}: 最後の品を選ぶと、${x.n} が${x.out ? "画面の外" : `${x.by} の下`}`);
  },
  async overlap(P, s) {
    const { page, ctx, size } = P;
    for (const w of await page.evaluate(() => window.__look.head())) hit("overlap", s.id, `${size.w}: ${w}`);
    await ctx.setOffline(true);
    await page.evaluate(() => dispatchEvent(new Event("offline")));
    let r = null;
    for (let i = 0; i < 12 && !r; i++) (await sleep(300), (r = await page.evaluate(() => window.__look.line())));
    if (shots) await picture(P, `${s.id}-line`);
    await ctx.setOffline(false);
    await page.evaluate(() => dispatchEvent(new Event("online")));
    if (!r) return hit("overlap", s.id, `${size.w}: 電波が切れても、1行が出ない`);
    for (const w of r) hit("overlap", s.id, `${size.w}: ${w}`);
  },
  /* 押すかどうかは引数で替える（対照は、押さずに同じ所を見る） */
  async story(P, _s, press = true) {
    const { page, size } = P;
    const at = () => page.evaluate((H) => ({ ...window[H].where(), open: !!document.querySelector(".st4-isle") }), HOOK);
    const act = (t) => page.waitForFunction(([S, w]) => document.querySelector(S)?.textContent.replace(/[\u200b\u2060\s]/g, "").includes(w), [SEL.act, t], { timeout: 20_000 }).then(() => true, () => false);
    await page.evaluate((H) => window[H].near("plot:white-stairs"), HOOK);
    if (!(await act("布を外す"))) return hit("story", "名所", `${size.w}: 「布を外す」が出ない`);
    await page.click(SEL.act);
    await page.waitForSelector(".u4-gain", { state: "visible", timeout: 30_000 }).catch(() => {});
    await calm(P);
    if (!(await act("お話の続き"))) return hit("story", "名所", `${size.w}: 「お話の続きを見る」が出ない`);
    const was = await at();
    if (press) await page.click(SEL.act);
    for (let i = 0; i < 10; i++) {
      await sleep(300);
      const now = await at();
      if (now.open || Math.hypot(now.x - was.x, now.y - was.y) > 60) return;
    }
    hit("story", "名所", `${size.w}: 「お話の続きを見る」を押しても、歩き出さず、板も開かない`);
  },
  async isle(P) {
    const { page } = P;
    const see = async (where, sels) => {
      await sleep(1200);
      for (const q of sels) {
        const h = await page.evaluate((x) => window.__look.hit(x), q);
        if (!h) hit("isle", where, `${q} が無い`);
        else if (h.out || !h.ok) hit("isle", where, `${h.n} が${h.out ? "画面の外" : `${h.by} の下`}`);
      }
      if (await plain(P)) hit("isle", where, "島の絵が一色");
      if (shots) await picture(P, `isle-${where}`);
    };
    const press = (q) => page.click(q, { timeout: 5000 }).catch(() => hit("isle", "行き来", `${q} を押せない`));
    const view = (v) => page.waitForFunction((x) => document.querySelector(".gi-frame")?.dataset.view === x, v, { timeout: 12_000 }).catch(() => hit("isle", "行き来", `${v === "far" ? "全景" : "近景"}へ移らない`));
    await see("近景", [SEL.menuButton, SEL.far, SEL.zoom]);
    await press(SEL.zoom);
    await see("見わたす", [SEL.menuButton, SEL.zoom]);
    await press(SEL.zoom);
    await see("見わたすから戻る", [SEL.menuButton, SEL.far]);
    await press(SEL.far);
    await view("far");
    await see("全景", [SEL.walk]);
    await press(SEL.walk);
    await view("near");
    await see("全景から戻る", [SEL.menuButton, SEL.far, SEL.zoom]);
    await press(SEL.menuButton);
    await see("メニュー", [SEL.tiles]);
  },
};

const t0 = Date.now();
const took = () => ((Date.now() - t0) / 1000).toFixed(0);
/** 1つの幅で、状態ごとに島を1度だけ起こし、画面を順に開く */
async function sweep(list, size, run, css) {
  for (const state of new Set(list.map((s) => s.look.state))) {
    let P = await island(state, size, css);
    if (P.cover) for (const w of P.cover.bad) hit("axe", "cover", w);
    for (const s of list.filter((x) => x.look.state === state)) {
      try {
        await go(P, s);
        if (shots && size === PHONE) await picture(P, s.id);
        for (const l of run) await LEG[l](P, s);
      } catch (e) {
        if (shots) await picture(P, `${s.id}-error`).catch(() => {});
        hit("開く", s.id, `${size.w}: ${String(e).split("\n")[0].slice(0, 80)}`);
      }
      if (!(await calm(P))) (await P.ctx.close(), (P = await island(state, size, css)));
    }
    await P.ctx.close();
  }
  console.log(`  … ${size.w}×${size.h} ${list.length} 画面 ${run.join("・")}（${took()} 秒）`);
}

const KNOWN_AT = join(HERE, "v4look_known.json");
const known = existsSync(KNOWN_AT) ? JSON.parse(readFileSync(KNOWN_AT, "utf8")) : {};
let red = false;
try {
  /* tab は最後（メニューを閉じるため）。wrap・axe は開いた形のまま */
  const every = ["wrap", "axe", "tab"].filter((l) => legs.includes(l));
  const wide = ["act", "overlap"].filter((l) => legs.includes(l));
  if (legs.includes("isle") && !want) {
    const P = await island("life");
    await LEG.isle(P);
    await P.ctx.close();
    console.log(`  … 島の行き来（${took()} 秒）`);
  }
  if (legs.includes("story") && !want) for (const z of kind === "webkit" ? [PHONE] : [PHONE, SIZES[2]]) {
    const P = await island("veil", z);
    await LEG.story(P);
    await P.ctx.close();
    console.log(`  … ${z.w}×${z.h} 名所の「お話の続きを見る」（${took()} 秒）`);
  }
  if (every.length) await sweep(kind === "webkit" ? screens.filter((s) => FACES.slice(0, 6).includes(s.id)) : screens, PHONE, every);
  if (wide.length) for (const z of kind === "webkit" ? [PHONE] : SIZES) await sweep(screens.filter((s) => FACES.includes(s.id)), z, wide);

  const seen = new Set(found.keys());
  const fresh = [...seen].filter((k) => !known[k]);
  for (const k of fresh) (red = true), console.error(`✗ ${k}`);
  const ran = (k) => { const [l, id] = k.split(" | "); return (legs.includes(l) || l === "開く") && (!want || want.includes(id)) && kind === "chromium"; };
  const gone = Object.keys(known).filter((k) => ran(k) && !seen.has(k));
  if (argv.includes("--write")) {
    for (const k of gone) delete known[k];
    writeFileSync(KNOWN_AT, `${JSON.stringify(known, null, 1)}\n`);
  } else for (const k of gone) (red = true), console.error(`✗ 直ったのに控えに残っている（--write で消す）: ${k}`);

  /* 対照: 同じ画面を、壊した css か js で開いて、同じ足が赤くなるか */
  const one = (id) => SCREENS.find((s) => s.id === id);
  const CONTROL = {
    wrap: ["market", ".u4-full :is(button,[role=tab]),.u4-full :is(button,[role=tab]) *{max-width:2.2em!important;min-width:0!important;padding:0!important;word-break:break-all!important;white-space:normal!important}"],
    axe: ["store", ":root,.u4-full,.u4-panel{--u4-head:#d9b98a!important}"],
    act: ["store", ".u4-full .u4-btn{transform:translateY(-2000px)!important}"],
    overlap: ["store", ".l4{top:0!important;--l4-top:4px!important;z-index:1!important}"],
    tab: ["store", null, () => { const p = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "inert"); Object.defineProperty(HTMLElement.prototype, "inert", { ...p, set() {} }); }],
    isle: [null, ".gi-look{pointer-events:none!important}"],
    story: [null, "", () => {}, "veil", false],
    /* 見出しの足（overlap の中）: 横に持ったスマホで、スタミナの札を引っこめない（板は、選ぶものが多くて背いっぱいのとき） */
    head: ["follow", ".h4-st{visibility:visible!important}.st4-isle{min-height:calc(100% - 96px)!important}", null, "bought-dish", undefined, SIZES[2]],
    /* 足元の足（overlap の中）: 一覧を1列のまま、背を決めずに並べる */
    foot: ["follow", ".st4-follow{grid-template-columns:none!important;max-height:none!important}", null, "bought-dish", undefined, SIZES[2]],
  };
  /* overlap の中の足ごとに、赤くなった訳の頭の字 */
  const PART = { head: "見出し", foot: "足元" };
  shots = "";
  if (!argv.includes("--main") && kind === "chromium") for (const c of legs.flatMap((l) => (l === "overlap" ? [l, ...Object.keys(PART)] : [l]))) {
    const l = PART[c] ? "overlap" : c;
    const [id, css, js, who, how, size] = CONTROL[c];
    const before = new Set(found.keys());
    const P = await island(who ?? "life", size ?? PHONE, css ?? "");
    if (js) await P.page.evaluate(js);
    if (id) await go(P, one(id));
    await LEG[l](P, id ? one(id) : null, how);
    await P.ctx.close();
    const ok = [...found.keys()].some((k) => k.startsWith(`${l} |`) && !before.has(k) && (!PART[c] || k.includes(PART[c])));
    if (!ok) red = true;
    console.log(`  対照 ${c.padEnd(8)} ${ok ? "○" : "✗ 壊しても赤くならない"}`);
  }
  console.log(`  画面 ${screens.length}・字 ${sees}（地が絵で決められない ${dim}）・控え ${Object.keys(known).length}・${took()} 秒`);
} finally {
  await br.close();
  web.close();
  web.closeAllConnections?.();
}
if (red) process.exit(1);
console.log("○ ブラウザで見て、控えのほかの漏れは無い");
