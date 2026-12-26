/**
 * **島の中の遊びを、秒ごとに撮って1枚に並べる。**（VU-102〜VU-106 の合格の画。人が見て合否を決めるための道具で、判定はしない）
 *
 *     tools/build.sh 3180 && python3 -m http.server 4180 --bind 127.0.0.1 --directory site/.next-3180 &
 *     ORIGIN=http://127.0.0.1:4180 PLAY=demo SHOW=stoves node tools/sprites/world_film.mjs
 *     ORIGIN=… PLAY=photo STATE=rich NEAR=tower AT="0,0.4,0.8,1.6" DO="0:act;0.8:tap:.w4-bub;1.6:drag:195,500>240,380" node …
 *
 * | 変数 | 中身 |
 * | --- | --- |
 * | `PLAY` | `gourmet`・`cook`・`photo`・`demo`（差し込み口の見本。`world/Demo4.tsx`） |
 * | `STATE` | 遊ぶ人の書類（`game_tour.mjs` の `STATES`。既定 `rich`） |
 * | `NEAR` | 立つ所（遊び場の点の id。既定は、台所・料理通り・塔） |
 * | `EAT` | 美食家だけ。`面:時[:通りか、店の `at`]`。面は `own`・`met`・`new`・`any`、時は `soon`（火を入れる少し前）・`lit`・`turn`（開く直前）・`open`・`late`（最後の灯りになる直前）・`shut`（店じまいの直前）・`ember`（閉まった直後）・`first`（はじめの1軒）。時刻表をそこまで進め、`NEAR` が無ければその店の前に立つ |
 * | `EATLOG` | 1 で、選んだ店の時刻と、画ごとの時計を出す |
 * | `OFF` | `EAT` の時から、さらに進める秒 |
 * | `AT` | 撮る秒（始めてからの、ゲームの中の秒） |
 * | `DO` | 秒ごとにすること（`;` 区切りの `秒:すること[:もの]`。下の `DOES`） |
 * | `W`・`H`・`DPR` | 画面の大きさ（既定 390×664・2倍） |
 * | `LITE=1` | 遅い端末の段（`?tier=2`）。`TIER=3` で段を名指し |
 * | `REDUCED=1` | 動きを減らす設定 |
 * | `NOTEXT=1` | 字と数を全部消す（字なしで伝わるかを見る） |
 * | `THUMB=1` | 画面の下半分だけを押す（上を押す台本は、そこで止まる） |
 * | `SHOW` | 見本のどれを出すか（`stoves`・`pick`・`tell`・`name`・`fly`・`scent`・`fog`） |
 * | `COST=1` | 見本だけ。見本を出したコマと出さないコマを交互に 6 回ずつ測り、重さの比を出す（`LITE=1` と一緒に） |
 * | `CROP=x,y,w,h` | 1枚ごとに切り抜く（画面の px） |
 * | `OUT` | 1枚の置き場（既定 `out/world_film/<遊び>-<state>.png`） |
 *
 * **時計は道具が進める。** 混んだ箱では1秒に数コマしか描けず、「0.4 秒」の画が 2 秒後の画になっていた。画面の時計を止め、
 * 決めた秒ぶんだけ 1/60 秒ずつ進めて撮るので、どの箱でも同じ秒の画になる（CSS の動きも同じだけ進める）
 *
 * 0=撮れた / 1=台本の途中で押す所が無い・画面の中で誤りが出た / 2=回せなかった
 */

import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { eatAt } from "./eatclock.mjs";
import { loadPlaywright } from "./repo.mjs";

const env = process.env;
const ORIGIN = env.ORIGIN || "http://127.0.0.1:4180";
const PLAY = env.PLAY || "demo";
const NEAR = env.NEAR || { demo: "kitchen", cook: "kitchen", photo: "tower" }[PLAY] || "";
const STATE = env.STATE || "rich";
const [W, H] = [Number(env.W || 390), Number(env.H || 664)];
const AT = (env.AT || "0,0.4,0.8,1.6,3,4.5").split(",").map(Number);
const OUT = resolve(env.OUT || `out/world_film/${PLAY}-${env.SHOW || STATE}.png`);
const DO = (env.DO || (PLAY === "demo" && env.SHOW ? `0:show:${env.SHOW}` : ""))
  .split(";")
  .map((x) => x.trim())
  .filter(Boolean)
  .map((x) => {
    const [t, what, ...arg] = x.split(":");
    return { t: Number(t), what, arg: arg.join(":") };
  });
const blind = (m) => {
  console.error(`world_film: 回せません: ${m}`);
  process.exit(2);
};
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(ORIGIN)) blind("手元の配り（127.0.0.1）でだけ回せる");
if (AT.some(Number.isNaN) || DO.some((d) => Number.isNaN(d.t))) blind("AT か DO の秒が読めない");

async function pwOf() {
  if (env.PLAYWRIGHT_MODULE) return import(pathToFileURL(env.PLAYWRIGHT_MODULE).href);
  try {
    return await loadPlaywright();
  } catch {
    const p = ["playwright", "playwright-core"].map((x) => `/opt/node-tools/node_modules/${x}/index.mjs`).find(existsSync);
    return p ? import(pathToFileURL(p).href) : blind("playwright-core が見つからない（tools/sprites で npm ci）");
  }
}
const pw = await pwOf();
/* 状態の一覧と、本物の口（`functions/src/game/v4/`）を、受入の巡回と同じ形で使う */
const { STATES, SEL, HOOK, loadGame, makeServer } = await import("./game_tour.mjs");
const { greetDone } = await import("./greet4.mjs");
const state = STATES.find((s) => s.id === STATE) ?? blind(`状態 ${STATE} が無い（${STATES.map((s) => s.id).join("・")}）`);
const G = await loadGame();
const server = await makeServer(G, state);

const exe = env.CHROME || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
const browser = await pw.chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({
  ...pw.devices["iPhone 13"],
  defaultBrowserType: undefined,
  viewport: { width: W, height: H },
  screen: { width: W, height: H },
  deviceScaleFactor: Number(env.DPR || 2),
  locale: "ja-JP",
  timezoneId: "Asia/Tokyo",
  reducedMotion: env.REDUCED === "1" ? "reduce" : "no-preference",
});
await server.attach(ctx);
if (env.NOTEXT === "1") {
  await ctx.addInitScript(() => {
    /* 島の絵の中の字（札・看板）も消す */
    for (const C of [CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].filter(Boolean)) C.prototype.fillText = C.prototype.strokeText = () => {};
    addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "*,*::before,*::after{color:transparent!important;-webkit-text-stroke-color:transparent!important;text-shadow:none!important}svg text{display:none!important}";
      document.head.append(s);
    });
  });
}
/* `LS="鍵=値"` 端末の控えを、開く前に置く（布の外れる場面など、前に見た数との差で始まるもの） */
if (env.LS) await ctx.addInitScript((kv) => localStorage.setItem(kv.slice(0, kv.indexOf("=")), kv.slice(kv.indexOf("=") + 1)), env.LS);
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
page.on("console", (m) => m.type() === "error" && /game-v4/.test(m.text()) && errs.push(m.text().slice(0, 200)));
await page.clock.install();
const tier = env.TIER ?? (env.LITE === "1" ? "2" : "");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function finish(code) {
  await browser.close();
  process.exit(code);
}
try {
  await page.goto(`${ORIGIN}/index.html?v4mock=${state.query ?? "1"}&walk=1${tier ? `&tier=${tier}` : ""}`, { waitUntil: "domcontentloaded", timeout: 90_000 });
  await page.waitForFunction(
    ([S, K]) => !!window[K] && document.querySelector(S.frame)?.dataset.view === "near" && document.querySelector(S.play)?.dataset.ready === "1",
    [{ frame: SEL.frame, play: SEL.play }, HOOK],
    { timeout: 240_000 },
  );
  for (let i = 0; i < 120 && !server.stats.me; i++) await wait(250);
  await greetDone(page, 2500);
  /* 開いているもの（会話・板・お知らせ）を閉じる */
  for (let i = 0; i < 6; i++) {
    const open = await page.evaluate((q) => !!document.querySelector(q), `${SEL.sheet}, ${SEL.menuPanel}, .st4-isle.is-talk`);
    if (!open) break;
    await page.keyboard.press("Escape");
    await wait(700);
  }
  if (NEAR) await page.evaluate(([K, at]) => window[K].near(at), [HOOK, NEAR]);
  /* 細かい絵が届くまで */
  await wait(Number(env.WARM_MS || 5000));
} catch (e) {
  console.error(await page.evaluate(() => document.body.innerText.slice(0, 300)).catch(() => ""));
  await browser.close();
  blind(`島が起きない（${String(e).split("\n")[0].slice(0, 160)}）`);
}

/* ------------------------------------------------------------ 時計を止めて、決めた秒だけ進める */

/** `EAT` の店（時刻表を先へ送り、頼まれた面の店を探す。`eatclock.mjs`） */
const eatOf = async (q) => {
  const [face, when, ...rest] = q.split(":");
  const r = (await eatAt(server, G, { face, when, street: rest.join(":"), off: Number(env.OFF || 0) * 1000 })) ?? blind(`時刻表に ${q} の店が無い`);
  if (env.EATLOG) console.log("店", r.x.at, r.x.id, r.x.litAt, r.x.openAt, r.x.closeAt);
  return r;
};
const eat = env.EAT ? await eatOf(env.EAT) : null;
await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 200 + (eat?.skip ?? 0)));
if (eat) {
  await page.evaluate(([K, p]) => window[K].near(p), [HOOK, env.NEAR || eat.spot]);
  /* 送った時刻の答えが届くまで */
  for (let i = 0; i < 8; i++) {
    await page.clock.runFor(i < 2 ? 700 : 60);
    await wait(250);
  }
}
let clock = 0;
/* 口の時計も、いっしょに止めて進める（1秒撮るのに数秒かかる。口だけ実の時計で進むと、火の時間が縮んで写る） */
const at0 = await page.evaluate(() => Date.now());
const ahead = server.advance(0);
server.follow(() => at0 + clock * 1000 - ahead);
/** CSS の動きと Web Animations を、ゲームの時計と同じだけ進める */
const anims = (ms) =>
  page.evaluate((d) => {
    for (const a of document.getAnimations()) {
      a.__at = a.__at === undefined ? 0 : a.__at + d;
      if (a.playState !== "paused") a.pause();
      const end = a.effect?.getComputedTiming().endTime ?? 0;
      if (a.__at >= end && Number.isFinite(Number(end))) a.finish();
      else a.currentTime = a.__at;
    }
  }, ms);
async function to(t) {
  await anims(0);
  while (t - clock > 1e-6) {
    const d = Math.min(0.1, t - clock);
    await page.clock.runFor(Math.round(d * 1000));
    clock += d;
    await anims(d * 1000);
  }
}
const low = (y, what) => {
  if (env.THUMB === "1" && y < H / 2) throw new Error(`${what} は画面の上半分（${Math.round(y)}px）に在る。片手で押せない`);
};
const xy = (s) => s.split(",").map(Number);
/** 押す所のまん中（見えて、いちばん前に在ること） */
async function spot(sel) {
  const at = await page.evaluate((q) => {
    for (const el of document.querySelectorAll(q)) {
      const r = el.getBoundingClientRect();
      const p = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      const top = document.elementFromPoint(p.x, p.y);
      if (r.width && getComputedStyle(el).visibility !== "hidden" && top && (el.contains(top) || top.contains(el))) return p;
    }
    return null;
  }, sel);
  if (!at) throw new Error(`押せる「${sel}」が画面に無い`);
  low(at.y, `「${sel}」`);
  return at;
}
let held = false;
async function tap(p) {
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.clock.runFor(40);
  clock += 0.04;
  await page.mouse.up();
}
const DOES = {
  /** 右下の決めるボタン */
  act: async () => tap(await spot(".play-act button, button.play-act")),
  /** `tap:<CSS の選び方>` か `tap:x,y` */
  tap: async (a) => {
    const p = /^[\d.]+,[\d.]+$/.test(a) ? { x: xy(a)[0], y: xy(a)[1] } : await spot(a);
    low(p.y, a);
    await tap(p);
  },
  /** `down:x,y`・`move:x,y`・`up` 指を置いたままにする */
  down: async (a) => {
    const [x, y] = xy(a);
    low(y, a);
    await page.mouse.move(x, y);
    await page.mouse.down();
    held = true;
  },
  move: async (a) => page.mouse.move(...xy(a), { steps: 4 }),
  up: async () => {
    if (held) await page.mouse.up();
    held = false;
  },
  /** `drag:x,y>x,y` */
  drag: async (a) => {
    const [p, q] = a.split(">").map(xy);
    low(p[1], a);
    await page.mouse.move(...p);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) {
      await page.mouse.move(p[0] + ((q[0] - p[0]) * i) / 6, p[1] + ((q[1] - p[1]) * i) / 6);
      await page.clock.runFor(16);
      clock += 0.016;
    }
    await page.mouse.up();
  },
  key: async (a) => page.keyboard.press(a),
  /** `hold:ArrowLeft`・`free:ArrowLeft` キーを押したまま歩く */
  hold: async (a) => page.keyboard.down(a),
  free: async (a) => page.keyboard.up(a),
  /** `back` 端末の「戻る」 */
  back: async () => page.evaluate(() => history.back()),
  /** `open:<板>`・`near:<点>`・`menu:1` 撮影の台の口 */
  open: async (a) => page.evaluate(([K, b]) => window[K].open(b), [HOOK, a]),
  near: async (a) => page.evaluate(([K, b]) => window[K].near(b), [HOOK, a]),
  menu: async (a) => page.evaluate(([K, b]) => window[K].menu(b), [HOOK, a !== "0"]),
  /** `folk` いちばん近い住人との会話を始める */
  folk: async () => page.evaluate((K) => window[K].arrive(`folk:${window[K].folkIcons()[0]}`), HOOK),
  /** `look:<n>` 主人公を、島の n 人目の住人の姿にする（着せ替えた姿の見本。空ならあやと） */
  look: async (a) => page.evaluate(([K, n]) => window[K].look(n === "" ? null : window[K].folkIcons()[Number(n)]), [HOOK, a]),
  /** `show:<見本>`・`body:<動き>`・`js:<式>` 見本の口（`window.__world4`） */
  show: async (a) => page.evaluate((b) => window.__world4.show(b === "none" ? null : b), a),
  body: async (a) => page.evaluate((b) => window.__world4.body(b), a),
  js: async (a) => page.evaluate(a),
};
if (PLAY === "demo") await page.waitForFunction(() => !!window.__world4, null, { timeout: 60_000, polling: 250 }).catch(() => blind("見本の口（__world4）が出ない"));

const shots = [];
let fail = "";
const plan = [...DO.map((d) => ({ ...d, k: 0 })), ...AT.map((t) => ({ t, k: 1 }))].sort((a, b) => a.t - b.t || a.k - b.k);
for (const p of plan) {
  await to(p.t);
  try {
    if (p.k === 0) {
      if (!DOES[p.what]) throw new Error(`「${p.what}」という動作は無い（${Object.keys(DOES).join("・")}）`);
      await DOES[p.what](p.arg);
      await page.clock.runFor(20);
      await anims(0);
      continue;
    }
    const clip = env.CROP ? (([x, y, width, height]) => ({ x, y, width, height }))(xy(env.CROP)) : undefined;
    if (env.EATLOG) console.log(p.t, "画面", await page.evaluate(() => Date.now()), "口", server.now());
    shots.push({ t: p.t, png: (await page.screenshot({ clip, animations: "allow", timeout: 90_000 })).toString("base64") });
  } catch (e) {
    fail = `${p.t} 秒: ${String(e.message ?? e).split("\n")[0]}`;
    shots.push({ t: p.t, png: (await page.screenshot({ timeout: 90_000 }).catch(() => Buffer.alloc(0))).toString("base64"), bad: fail });
    break;
  }
}

if (env.COST === "1" && PLAY === "demo") {
  /* 同じ頁の中で、出す・消すを交互に測る（混んだ箱でも、比は動きにくい） */
  const one = async (what) => {
    await page.evaluate((b) => window.__world4.show(b), what);
    await page.clock.runFor(700);
    const t = performance.now();
    await page.clock.runFor(2000);
    return performance.now() - t;
  };
  const on = [];
  const off = [];
  for (let i = 0; i < 6; i++) {
    off.push(await one(null));
    on.push(await one(env.SHOW || "stoves"));
  }
  const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  console.log(`world_film: 重さ ${(mid(on) / mid(off)).toFixed(2)} 倍（2秒ぶんのコマ。出さない ${Math.round(mid(off))}ms・出す ${Math.round(mid(on))}ms）`);
}

/* ------------------------------------------------------------ 1枚に並べる */

const sheet = await browser.newPage({ deviceScaleFactor: 1 });
const cw = env.CROP ? xy(env.CROP)[2] : W;
const cols = Math.min(shots.length, Number(env.COLS || Math.max(1, Math.floor(1980 / (cw + 8)))));
const esc = (s) => s.replace(/[<&]/g, (c) => `&#${c.charCodeAt(0)};`);
await sheet.setViewportSize({ width: cols * (cw + 8) + 8, height: 200 });
await sheet.setContent(
  `<style>body{margin:8px;background:#26221d;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:8px;font:700 13px sans-serif;color:#fff}figure{margin:0}img{display:block;width:${cw}px}b.bad{color:#ff9a8a}</style>` +
    shots.map((s) => `<figure><img src="data:image/png;base64,${s.png}">${s.bad ? `<b class="bad">${esc(s.bad)}</b>` : `${s.t}s`}</figure>`).join(""),
  { waitUntil: "load" },
);
mkdirSync(dirname(OUT), { recursive: true });
await sheet.screenshot({ path: OUT, fullPage: true });
console.log(`world_film: ${PLAY} ${shots.length} 枚 → ${OUT}`);
if (fail) console.log(`world_film: 止まった ${fail}`);
for (const e of [...new Set(errs)].slice(0, 6)) console.log(`world_film: 画面の誤り ${e}`);
await finish(fail || errs.length ? 1 : 0);
