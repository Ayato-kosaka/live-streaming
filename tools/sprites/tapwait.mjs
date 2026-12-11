/**
 * **「島を歩く」（`.gi-walk`）を、読み込みのあとの色々な時刻に押して、押した見た目がいつ出て、
 * いつ歩けるようになるかを測る。** CPU は 4 倍に絞る（`Emulation.setCPUThrottlingRate`）。
 *
 *   ORIGIN=http://127.0.0.1:4213 node tools/sprites/tapwait.mjs            # 手元の書き出し（?gamemock=1 で開く）
 *   node tools/sprites/tapwait.mjs                                         # 本番（curl 経由）
 *   WAITS=0,5,11.5 VIEWS=wide node tools/sprites/tapwait.mjs               # 時刻・枠を絞る
 *   MODE=idle node tools/sprites/tapwait.mjs                               # 押さずに 60 秒、長い仕事（longtask）だけ測る
 *   SRCMAP_DIR=site/.next-ci PROF=1 MODE=idle ...                          # 書き出しにソースマップが在れば、関数の在りかを元のソースの行に直す
 *   SUMMARY=$GITHUB_STEP_SUMMARY ...                                       # 結果を Markdown の表で追記する（Actions の job summary 用）
 *
 * 回しかたは `.github/workflows/tapwait.yml`（Actions の静的書き出し・4倍絞り。作業箱では回さない）。
 * 終了コード: 0＝通った / 1＝赤い時刻があった / 2＝測れなかった（島が出ない）
 *
 * ## 何を測るか（`.gi-walk` が見えた時刻を 0 とする。N 秒待ってから押す）
 *
 * - **見た目 ms**: 押した（`click` の入力時刻）から、ボタンが押した状態（`.is-busy`）か歩く画面（`data-view=near`）に
 *   なって、次の描画に載るまで。**ページ内の時計で測る**——メインが固まっていると、外から `page.click` で
 *   測った値には「固まっている間の待ち」が混ざるが、押した入力の時刻はブラウザが打つので、
 *   ここで測れば「押した人が見た待ち」になる
 * - **歩ける ms**: 押してから `.gi-frame` が `data-view="near"` になるまで
 * - **応答 ms**: 押す直前の `page.evaluate(()=>1)` の往復（メインが空いているか）
 * - **長い仕事**: `PerformanceObserver` の longtask の最長と、長い描画フレーム（LoAF）の中身
 *
 * ## 合格（決め）
 *
 * 1. 見た目 ≤ 300ms（どの時刻・どの枠でも）
 * 2. 歩ける ≤ 10 秒（すぐ押した 0〜11.5 秒）。12 秒以降に押したら ≤ 4 秒
 * 3. `MODE=idle` の長い仕事の最長 ≤ 800ms（`LONG_MAX`）
 *
 * 絞り（4倍）自体が CPU を食うので、数は「直す前と後を同じ条件で比べる」ためのもの
 * （`CLAUDE.md`「CPU の絞りは、それ自体が CPU を食う」）。壁の時計は混み具合で揺れるので、同じ条件を2回測る。
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { at, net, LOCAL, ORIGIN } from "./islereachsite.mjs";

const RATE = Number(process.env.RATE || 4);
const WAITS = (process.env.WAITS || "0,5,11.5,12.5,15,30").split(",").map(Number);
const ALL = { wide: { name: "1280x800", w: 1280, h: 800, dpr: 2, mouse: true }, phone: { name: "390x844", w: 390, h: 844, dpr: 3, mouse: false } };
const VIEWS = (process.env.VIEWS || "wide,phone").split(",").map((k) => ALL[k]).filter(Boolean);
const MODE = process.env.MODE || "tap";
const PROF = process.env.PROF === "1";
const IDLE_S = Number(process.env.IDLE_S || 60);
const FEEDBACK_MAX = Number(process.env.FEEDBACK_MAX || 300);
const EARLY_MAX = Number(process.env.EARLY_MAX || 10000);
const LATE_MAX = Number(process.env.LATE_MAX || 4000);
const WALK_TIMEOUT = Number(process.env.WALK_TIMEOUT || 60000);
const OUT = process.env.OUT || "";
const SUMMARY = process.env.SUMMARY || "";
const SRCMAP_DIR = process.env.SRCMAP_DIR || "";
const LONG_MAX = Number(process.env.LONG_MAX || 800);
/* 手元の書き出しは拡張子なしの道が引けないので index.html を直に指す。見本の口（?gamemock=1）は手元の配りでだけ開く（`local.ts`） */
const QS = process.env.QS ? "&" + process.env.QS : "";
const URL_ = LOCAL ? `${ORIGIN}/index.html?gamemock=1${QS}` : at("/");

/** ページの中に置く計器。読み込みの最初から動かす */
const INIT = () => {
  const w = window;
  w.__tw = { lt: [], loaf: [], ev: [], click: null, handler: null, busy: null, raf1: null, near: null, paintBusy: null, paintNear: null };
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) w.__tw.lt.push({ s: Math.round(e.startTime), d: Math.round(e.duration) });
    }).observe({ type: "longtask", buffered: true });
  } catch {}
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        w.__tw.loaf.push({
          s: Math.round(e.startTime),
          d: Math.round(e.duration),
          block: Math.round(e.blockingDuration || 0),
          rs: Math.round(e.renderStart ? e.renderStart - e.startTime : 0),
          sc: (e.scripts || []).map((x) => ({
            u: (x.sourceURL || "").split("/").slice(-2).join("/").slice(0, 60),
            f: (x.sourceFunctionName || "").slice(0, 40),
            t: x.invokerType,
            d: Math.round(x.duration),
          })),
        });
      }
    }).observe({ type: "long-animation-frame", buffered: true });
  } catch {}
  /* 入力から次の描画までの長さ（Event Timing。「押した見た目が出るまで」の標準の測りかた） */
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) w.__tw.ev.push({ n: e.name, s: Math.round(e.startTime), q: Math.round(e.processingStart - e.startTime), p: Math.round(e.processingEnd - e.processingStart), d: e.duration });
    }).observe({ type: "event", durationThreshold: 16, buffered: true });
  } catch {}
  document.addEventListener(
    "click",
    (e) => {
      if (w.__tw.click == null && e.target instanceof Element && e.target.closest(".gi-walk")) {
        w.__tw.click = e.timeStamp;
        w.__tw.handler = performance.now();
      }
    },
    true,
  );
  const look = () => {
    const t = performance.now();
    const t0 = w.__tw.click;
    if (t0 == null) return;
    const busy = !!document.querySelector(".gi-walk.is-busy");
    const near = document.querySelector(".gi-frame")?.getAttribute("data-view") === "near";
    if ((busy || near) && w.__tw.busy == null) {
      w.__tw.busy = t;
      requestAnimationFrame(() => {
        w.__tw.raf1 = performance.now();
        requestAnimationFrame(() => (w.__tw.paintBusy = performance.now()));
      });
    }
    if (near && w.__tw.near == null) {
      w.__tw.near = t;
      requestAnimationFrame(() => requestAnimationFrame(() => (w.__tw.paintNear = performance.now())));
    }
  };
  const start = () => {
    new MutationObserver(look).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["class", "data-view", "aria-busy"] });
  };
  if (document.documentElement) start();
  else document.addEventListener("DOMContentLoaded", start, { once: true });
};


/** 書き出しに `.js.map` が在るとき、束ねたあとの位置（url の行・桁）を元のソースの行に直す。
 *  在りかを突き止めるためだけの道具で、本番の書き出しはソースマップを持たない */
const consumers = new Map();
function origin(url, line, col) {
  if (!SRCMAP_DIR || !url) return "";
  try {
    const pth = decodeURIComponent(new URL(url).pathname);
    if (!consumers.has(pth)) {
      const f = path.join(SRCMAP_DIR, pth + ".map");
      let c = null;
      if (fs.existsSync(f)) {
        const req = createRequire(path.resolve("site/package.json"));
        let SM;
        for (const n of ["next/dist/compiled/source-map", "source-map-js", "source-map"]) {
          try {
            SM = req(n);
            break;
          } catch {}
        }
        if (SM) c = new SM.SourceMapConsumer(JSON.parse(fs.readFileSync(f, "utf8")));
      }
      consumers.set(pth, c);
    }
    const c = consumers.get(pth);
    if (!c) return "";
    const o = c.originalPositionFor({ line: line + 1, column: col });
    return o && o.source ? ` ⇒ ${String(o.source).replace(/^.*\/(site|node_modules)\//, "$1/")}:${o.line}:${o.column}${o.name ? " " + o.name : ""}` : "";
  } catch {
    return "";
  }
}
const label = (cf) => `${cf.functionName || "(無名)"} ${cf.url.split("/").slice(-1)[0].slice(0, 28)}:${cf.lineNumber}:${cf.columnNumber}${origin(cf.url, cf.lineNumber, cf.columnNumber)}`;

/** V8 のサンプリング・プロファイル。自分の時間（self）の大きい関数を、読み込んだ場所つきで上から返す */
async function profStart(cdp) {
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 2000 });
  await cdp.send("Profiler.start");
}
let lastProfile = null;
async function profStop(cdp, n = 14) {
  const { profile } = await cdp.send("Profiler.stop");
  lastProfile = profile;
  const byId = new Map(profile.nodes.map((x) => [x.id, x]));
  const self = new Map();
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (profile.timeDeltas[i] || 0)));
  const agg = new Map();
  for (const [id, us] of self) {
    const cf = byId.get(id).callFrame;
    const k = label(cf);
    agg.set(k, (agg.get(k) || 0) + us);
  }
  return [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, us]) => `${Math.round(us / 1000)}ms ${k}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(b, v) {
  const ctx = await b.newContext({
    viewport: { width: v.w, height: v.h },
    deviceScaleFactor: v.dpr,
    hasTouch: !v.mouse,
    isMobile: !v.mouse,
  });
  if (LOCAL) await (await import("./route.mjs")).offline(ctx);
  await net(ctx);
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  await page.goto(URL_, { waitUntil: "commit", timeout: 120000 });
  const logs = [];
  page.on("pageerror", (e) => logs.push("pageerror " + String(e).slice(0, 200)));
  page.on("console", (m) => m.type() === "error" && logs.push("console " + m.text().slice(0, 200)));
  page.on("requestfailed", (r) => logs.push("requestfailed " + r.url().slice(-80)));
  try {
    await page.waitForSelector(".gi-walk", { state: "visible", timeout: Number(process.env.OPEN_TIMEOUT || 90000) });
  } catch (e) {
    const info = await page.evaluate(() => ({ frame: !!document.querySelector(".gi-frame"), walk: !!document.querySelector(".gi-walk"), h1: document.querySelector("h1")?.textContent?.slice(0, 40), url: location.href })).catch(() => null);
    console.error("島が出ない:", JSON.stringify(info), logs.slice(0, 8).join(" | "));
    throw e;
  }
  const visAt = await page.evaluate(() => performance.now());
  return { ctx, page, cdp, visAt };
}

async function tapOnce(b, v, waitS) {
  const { ctx, page, cdp, visAt } = await open(b, v);
  if (PROF) await profStart(cdp);
  const t0 = Date.now();
  /* 読み込みが終わった時刻からでなく、ボタンが見えた時刻から N 秒待つ */
  await sleep(Math.max(0, waitS * 1000 - (Date.now() - t0)));
  const r = { wait: waitS, view: v.name };
  let s = Date.now();
  await page.evaluate(() => 1);
  r.respond = Date.now() - s;
  const box = await page.locator(".gi-walk").boundingBox();
  if (!box) throw new Error("gi-walk が見えない");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  s = Date.now();
  if (v.mouse) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.up();
  } else {
    await page.touchscreen.tap(x, y);
  }
  r.clickCall = Date.now() - s;
  /* 歩けるまで（ページの外の時計で） */
  const end = Date.now() + WALK_TIMEOUT;
  let tw = null;
  while (Date.now() < end) {
    tw = await page.evaluate(() => ({ ...window.__tw, over: window.__sliceOver || [] })).catch(() => null);
    if (tw && tw.near != null && tw.paintNear != null) break;
    await sleep(250);
  }
  if (!tw || tw.click == null) {
    r.error = "押せなかった（click が来ない）";
  } else {
    r.feedback = tw.paintBusy != null ? Math.round(tw.paintBusy - tw.click) : null;
    /* 内訳: 入力が処理されるまで / React が札を替えるまで / 最初の rAF まで / 次の rAF まで。Event Timing の最長 */
    r.parts = [tw.handler - tw.click, tw.busy - tw.handler, tw.raf1 - tw.busy, tw.paintBusy - tw.raf1].map((x) => (Number.isFinite(x) ? Math.round(x) : null));
    const evs = (tw.ev || []).filter((e) => e.s >= tw.click - 200 && e.s <= tw.click + 200 && /^(pointerdown|pointerup|mousedown|mouseup|click)$/.test(e.n));
    r.inp = evs.length ? Math.round(Math.max(...evs.map((e) => e.d))) : null;
    r.walk = tw.paintNear != null ? Math.round(tw.paintNear - tw.click) : null;
    r.clickAtVisible = Math.round(tw.click - visAt);
  }
  if (PROF) r.prof = await profStop(cdp);
  const lts = (tw?.lt || []).map((x) => x.d);
  r.longMax = lts.length ? Math.max(...lts) : 0;
  r.longN = lts.length;
  r.over = [...(tw?.over || [])].sort((a, b) => b[2] - a[2]).slice(0, 8);
  const early = waitS < 12;
  const lim = early ? EARLY_MAX : LATE_MAX;
  r.ok = r.feedback != null && r.feedback <= FEEDBACK_MAX && r.walk != null && r.walk <= lim;
  r.lim = lim;
  await ctx.close();
  return r;
}

async function idle(b, v) {
  const { ctx, page, cdp, visAt } = await open(b, v);
  /* 読み込みの直後から IDLE_S 秒。トレースで一番長い仕事の中身を取る */
  await cdp.send("Tracing.start", { categories: "devtools.timeline,v8.execute,disabled-by-default-devtools.timeline", transferMode: "ReturnAsStream" }).catch(() => {});
  const done = new Promise((res) => cdp.once("Tracing.tracingComplete", res));
  if (PROF) await profStart(cdp);
  await sleep(IDLE_S * 1000);
  const prof = PROF ? await profStop(cdp) : null;
  await cdp.send("Tracing.end").catch(() => {});
  const ev = await done.catch(() => null);
  const tw = await page.evaluate(() => ({ ...window.__tw, over: window.__sliceOver || [] }));
  const r = { view: v.name, visAt: Math.round(visAt) };
  const lts = tw.lt.filter((x) => x.s >= visAt - 1);
  r.longMax = lts.length ? Math.max(...lts.map((x) => x.d)) : 0;
  r.longN = lts.length;
  r.longAll = tw.lt.length ? Math.max(...tw.lt.map((x) => x.d)) : 0;
  if (prof) r.prof = prof;
  r.over = [...tw.over].sort((a, b) => b[2] - a[2]).slice(0, 10);
  r.loafTop = [...tw.loaf].sort((a, b) => b.d - a.d).slice(0, 4);
  if (ev?.stream) {
    let txt = "";
    for (;;) {
      const c = await cdp.send("IO.read", { handle: ev.stream });
      txt += c.data;
      if (c.eof) break;
    }
    try {
      const j = JSON.parse(txt);
      const evs = (j.traceEvents || j).filter((e) => e.ph === "X" && e.dur);
      const main = evs.filter((e) => e.name === "RunTask").sort((a, b) => b.dur - a.dur);
      const top = main[0];
      if (top) {
        const inside = evs
          .filter((e) => e.tid === top.tid && e.pid === top.pid && e.ts >= top.ts && e.ts + e.dur <= top.ts + top.dur && e !== top && e.name !== "RunTask")
          .sort((a, b) => b.dur - a.dur)
          .slice(0, 8)
          .map((e) => ({ name: e.name, ms: Math.round(e.dur / 1000), url: (e.args?.data?.url || e.args?.data?.functionName || "").split("/").slice(-1)[0].slice(0, 50) }));
        r.topTaskMs = Math.round(top.dur / 1000);
        r.topTaskInside = inside;
      }
      /* 200ms を超える仕事を、読み込みからの時刻順に（どこで何が長いか） */
      const t0 = Math.min(...evs.map((e) => e.ts));
      r.longTasks = main
        .filter((e) => e.dur > 200000)
        .sort((x, y) => x.ts - y.ts)
        .slice(0, 12)
        .map((e) => {
          const kids = evs.filter((k) => k.tid === e.tid && k.pid === e.pid && k.ts >= e.ts && k.ts + k.dur <= e.ts + e.dur && k !== e && k.name !== "RunTask").sort((x, y) => y.dur - x.dur);
          return `${Math.round((e.ts - t0) / 1000)}ms:${Math.round(e.dur / 1000)}ms:${kids[0]?.name ?? "-"}`;
        });
      /* 1 秒を超えた仕事の中で、何の関数が自分の時間を使ったか（トレースと CPU プロファイルは同じ時計） */
      if (lastProfile) {
        const P = lastProfile;
        const byId = new Map(P.nodes.map((x) => [x.id, x]));
        let t = P.startTime;
        const times = P.samples.map((_, i) => (t += P.timeDeltas[i] || 0));
        r.longDetail = main
          .filter((e) => e.dur > 1000000)
          .sort((x, y) => x.ts - y.ts)
          .slice(0, 6)
          .map((e) => {
            const agg = new Map();
            P.samples.forEach((id, i) => {
              if (times[i] < e.ts || times[i] > e.ts + e.dur) return;
              const cf = byId.get(id).callFrame;
              const k = label(cf);
              agg.set(k, (agg.get(k) || 0) + (P.timeDeltas[i] || 0));
            });
            const top = [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, us]) => `${Math.round(us / 1000)}ms ${k}`);
            return `@${Math.round((e.ts - t0) / 1000)}ms ${Math.round(e.dur / 1000)}ms: ${top.join(" | ")}`;
          });
      }
      /* 名前ごとの合計（入れ子の合計なので目安） */
      const sum = {};
      for (const e of evs) if (["Decode Image", "ImageDecodeTask", "Decode LazyPixelRef", "EvaluateScript", "v8.compile", "v8.run", "FunctionCall", "Layout", "Paint", "ParseHTML"].includes(e.name)) sum[e.name] = (sum[e.name] || 0) + e.dur / 1000;
      r.sums = Object.fromEntries(Object.entries(sum).map(([k, v2]) => [k, Math.round(v2)]));
    } catch (e) {
      r.traceError = String(e).slice(0, 80);
    }
  }
  await ctx.close();
  return r;
}

const b = await chromium.launch({
  ...(fs.existsSync("/opt/pw-browsers/chromium-1194/chrome-linux/chrome") ? { executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome" } : {}),
  args: ["--no-sandbox", "--enable-features=LongAnimationFrameTiming"],
});
const rows = [];
let bad = 0;
try {
  for (const v of VIEWS) {
    if (MODE === "idle") {
      const r = await idle(b, v);
      r.ok = r.longMax <= LONG_MAX;
      if (!r.ok) bad++;
      rows.push(r);
      console.log(JSON.stringify(r));
      continue;
    }
    for (const w of WAITS) {
      let r;
      try {
        r = await tapOnce(b, v, w);
      } catch (e) {
        console.error(`測れなかった: ${v.name} ${w}s: ${String(e).slice(0, 120)}`);
        process.exitCode = 2;
        continue;
      }
      rows.push(r);
      if (!r.ok) bad++;
      console.log(
        `${r.ok ? "OK  " : "赤  "} ${v.name.padEnd(8)} 待ち${String(w).padStart(5)}s  見た目 ${r.feedback ?? "-"}ms  歩ける ${r.walk ?? "-"}ms(≤${r.lim})  応答 ${r.respond}ms  押す呼び出し ${r.clickCall}ms  長い仕事 最長${r.longMax}ms/${r.longN}本  内訳 ${r.parts?.join("/")} 入力→描画 ${r.inp ?? "-"}ms${r.error ? "  " + r.error : ""}${r.over?.length ? "  割れ目超過 " + r.over.map((o) => o.join("→")).join(" ") : ""}`,
      );
    }
  }
} finally {
  await b.close();
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
if (SUMMARY) fs.appendFileSync(SUMMARY, summary(rows));
if (MODE === "idle") {
  console.log(bad ? `赤 ${bad} / ${rows.length}（長い仕事の最長 ≤ ${LONG_MAX}ms）` : `全部 OK（${rows.length}）`);
} else {
  console.log(bad ? `赤 ${bad} / ${rows.length}` : `全部 OK（${rows.length}）`);
}
if (!process.exitCode) process.exitCode = bad ? 1 : 0;

/** job summary に追記する表。読む人は表だけ読めばよい */
function summary(rs) {
  const md = [];
  if (MODE === "idle") {
    md.push(`### 読み込みのあと ${IDLE_S}秒（押さない）の長い仕事 ≤ ${LONG_MAX}ms\n`);
    md.push("| 枠 | 最長 ms | 本数 | 判定 |", "| --- | ---: | ---: | :---: |");
    for (const r of rs) md.push(`| ${r.view} | ${r.longMax} | ${r.longN} | ${r.ok ? "OK" : "赤"} |`);
    for (const r of rs) {
      md.push(`\n**${r.view}**`);
      if (r.longTasks?.length) md.push("\n200ms 超の仕事（読み込みからの時刻:長さ:中身）: `" + r.longTasks.join("` `") + "`");
      if (r.longDetail?.length) md.push("\n1秒超の仕事の中身:\n\n" + r.longDetail.map((x) => "- " + x).join("\n"));
      if (r.prof?.length) md.push("\n自分の時間の大きい関数:\n\n" + r.prof.slice(0, 10).map((x) => "- " + x).join("\n"));
      if (r.over?.length) md.push("\n割れ目超過: " + r.over.map((o) => o.join("→")).join(" "));
    }
  } else {
    md.push(`### 「島を歩く」を押す（4倍絞り・見た目 ≤ ${FEEDBACK_MAX}ms・歩ける 0〜11.5秒 ≤ ${EARLY_MAX}ms / 12秒〜 ≤ ${LATE_MAX}ms）\n`);
    md.push("| 枠 | 待ち s | 見た目 ms | 歩ける ms | 応答 ms | 長い仕事 最長 ms | 判定 |", "| --- | ---: | ---: | ---: | ---: | ---: | :---: |");
    for (const r of rs) md.push(`| ${r.view} | ${r.wait} | ${r.feedback ?? "-"} | ${r.walk ?? "-"} | ${r.respond} | ${r.longMax} | ${r.ok ? "OK" : "赤"} |`);
    const ov = rs.flatMap((r) => (r.over || []).map((o) => `${r.view}/${r.wait}s ${o.join("→")}`));
    if (ov.length) md.push("\n割れ目超過: " + [...new Set(ov)].slice(0, 16).join(" / "));
  }
  return md.join("\n") + "\n\n";
}
