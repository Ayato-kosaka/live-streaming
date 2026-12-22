/**
 * **表紙 →「島を歩く」→ 近景で歩ける、までのあいだに、端末の中で何がどれだけ膨らむかを数える。**
 *
 *   ORIGIN=http://127.0.0.1:4214 API=https://ayato-arigato.com node tools/sprites/gamemem.mjs   # 手元の書き出し（口は本番へ回す）
 *   ORIGIN=https://ayato-arigato.com node tools/sprites/gamemem.mjs                             # 本番そのもの（Actions の上で）
 *   RUNS=3 OUT=/tmp/gm.json BUDGET=tools/sprites/gamemem_budget.json node tools/sprites/gamemem.mjs
 *   BREAK=1 BUDGET=tools/sprites/gamemem_budget.json ...                                       # 対照: わざと 4096×4096 を2枚足して、赤くなるか
 *   CRASHED=1 ...                                                                              # 前の歩く画面が落ちた端末（軽くする段 1 で歩けるか）
 *   CRASHED=3 ...                                                                              # 3回続けて落ちた端末（歩く画面を作らず、表紙のままか）
 *
 * 終了コード: 0＝予算の内（BUDGET が無ければ測れたら 0）/ 1＝予算を超えた・歩けなかった（`CRASHED=3` は表紙のままでなかった）/
 * 2＝測れなかった（島が出ない・ブラウザが無い）
 *
 * ## なぜ要るか（2026-12-11）
 *
 * 視聴者さんの報告:「ゲームしようとしたんだけど、準備中になって、その後クルクルになって、YouTube の画面に戻っちゃう」。
 * YouTube のアプリの中のブラウザは、ページが使う記憶の上限が低く、超えるとページの処理ごと落とされて閉じる。
 * 押してから歩けるまでの**速さ**は `tapwait.mjs` が測っているが、**どれだけ抱えたか**はどこも数えていなかった。
 *
 * ## 条件（低めのスマホ）
 *
 * 幅 390 × 高さ 844・画素比 3・触る端末・CPU を 4 倍に絞る（`RATE`）。Chromium は `--enable-low-end-device-mode`
 * （低い端末のふるまい。置き場を小さく持つ）で起こす。**見本の口（`?gamemock=1`）は使わない**——本番と同じ開きかた
 * （ログインしていない人の島）で、口（`/island-api/**`）は本番へ回す（`API`）。
 *
 * ## 数えるもの（押す前・押してから近景まで・近景で歩く、の3つの区間ごとの山）
 *
 * | 札 | 何か | どう数えるか |
 * | --- | --- | --- |
 * | heap | JS のヒープ（使っている分） | CDP `Performance.getMetrics` の `JSHeapUsedSize` を 200ms ごと |
 * | tex | 描き手の内部の絵（GPU の置き場）の、生きている合計 | WebGL の `texImage2D`／`texStorage2D`／`generateMipmap`／`deleteTexture` を横で数える（幅×高さ×4、ミップマップは 4/3） |
 * | canvas | 生きているキャンバスの画素の合計 | `getContext` を呼んだキャンバスの 幅×高さ×4。幅・高さを替えたらその場で、捨てられたら（GC）引く |
 * | decoded | 絵を開いた大きさの合計（累積） | `drawImage`・`texImage2D` に渡された絵の 自然な幅×高さ×4（同じ絵の要素は1回） |
 * | rss / gpu | 描くプロセス・GPU プロセスの記憶の山 | `/proc/<pid>/status` の `VmHWM`（Linux の上だけ。CI の GPU はソフトなので絵の置き場はここに載る） |
 * | bytes | 取りにいったバイト数 | CDP `Network.loadingFinished` の `encodedDataLength` |
 * | long | 長い仕事（50ms 超）の最長と合計 | `PerformanceObserver` の longtask |
 *
 * **測る仕掛けが測るものを変えない**（`docs/island-standards.md` §23.11）: 横で数えるだけで、絵もキャンバスも握らない
 * （キャンバスは `WeakRef`、捨てたかは `FinalizationRegistry` で知る）。
 *
 * ## 歩けたか
 *
 * 近景（`data-view="near"`）になったら、島の面に焦点がある状態で矢印キーを 4 方向へ 2.5 秒ずつ押し、
 * 「島をながめる」の小さい地図の自分の点（`.gi-look-dot`。主人公の足元が書き込まれる）が動いたかで見る。
 * 本番と同じ開きかたでは確かめの口（`window.__gameScene`）が出ないので、画面に出ている点を読む。
 * 建物や柵に当たって動けない向きがあるので、**2 方向以上**動けたら歩けたとする。
 *
 * ## 落ちない逃げ道（`site/components/game/guard.ts`・決定の記録 0076）
 *
 * `CRASHED=n` は、ページを開く前に「前の歩く画面が落ちた」印（`gi-walk-run`）と、段 n−1 を置く。描き手はそれを読んで
 * 段 n で始める。段 1・2 は軽くして歩けること、段 3 は歩く画面を作らず、表紙（止まった島と入口の札）のままで、
 * 「島を歩く」が出ていないことを見る。
 */
import { greetDone } from "./greet4.mjs";
import { chromium } from "playwright-core";
import fs from "node:fs";
import { at, LOCAL, ORIGIN } from "./islereachsite.mjs";
import { LEGACY_ORIGIN } from "./origin.mjs";

const RATE = Number(process.env.RATE || 4);
const W = Number(process.env.W || 390);
const H = Number(process.env.H || 844);
const DPR = Number(process.env.DPR || 3);
const RUNS = Number(process.env.RUNS || 1);
/** 「島を歩く」が見えてから押すまでの秒（押すまでに先読みと起こしが走る端末の形を含める） */
const WAIT_S = Number(process.env.WAIT || 6);
const WALK_TIMEOUT = Number(process.env.WALK_TIMEOUT || 90000);
const STEP_MS = Number(process.env.STEP_MS || 2500);
const SETTLE_MS = Number(process.env.SETTLE_MS || 4000);
/** 手元の配りのとき、口を回す先（本番。空にすると回さない） */
const API = process.env.API ?? (LOCAL ? LEGACY_ORIGIN : "");
const OUT = process.env.OUT || "";
const BUDGET = process.env.BUDGET || "";
const LABEL = process.env.LABEL || (LOCAL ? "手元の書き出し" : "本番");
const PATH = process.env.PAGE || "/";
/** 対照: 近景に入ったところで 4096×4096 を2枚（描き手の絵とキャンバス）足す。予算があれば必ず赤くなること */
const BREAK = process.env.BREAK === "1";
/** 前の歩く画面が何回続けて落ちた端末として開くか（`guard.ts` の段。0 はふつう） */
const CRASHED = Math.max(0, Math.min(3, Number(process.env.CRASHED || 0)));
/** 歩けたとする向きの数（4 方向のうち） */
const WALK_MIN = 2;

const MB = (b) => Math.round((b / 1e6) * 10) / 10;

/** ページの中の計器。読み込みの最初から動かす。**絵もキャンバスも握らない** */
const INIT = () => {
  const w = window;
  const g = (w.__gm = { phase: "cover", peak: {}, tex: 0, canvas: 0, decoded: 0, decodedN: 0, top: [], canvasTop: [], lt: [], gl: 0, warmLoaded: 0 });
  const bump = () => {
    const p = (g.peak[g.phase] ||= { tex: 0, canvas: 0, decoded: 0 });
    if (g.tex > p.tex) p.tex = g.tex;
    if (g.canvas > p.canvas) {
      p.canvas = g.canvas;
      /* 山の時に生きていた大きいキャンバス（何が山を作ったかを読むため） */
      const arr = [];
      for (const [, rec] of cv) {
        const c = rec.ref.deref();
        if (c && rec.b) arr.push([rec.b, `${c.width}x${c.height}${rec.gl ? " gl" : ""}`]);
      }
      arr.sort((a, b) => b[0] - a[0]);
      p.canvasTop = arr.slice(0, 6).map((x) => x[1]);
    }
    if (g.decoded > p.decoded) p.decoded = g.decoded;
  };
  g.setPhase = (ph) => {
    g.phase = ph;
    bump();
  };
  /* ---- キャンバス ---- */
  const cv = new Map();
  let cid = 0;
  const fin = new FinalizationRegistry((id) => {
    const rec = cv.get(id);
    if (rec) {
      g.canvas -= rec.b;
      cv.delete(id);
    }
  });
  const idOf = new WeakMap();
  const resize = (c) => {
    const id = idOf.get(c);
    if (id == null) return;
    const rec = cv.get(id);
    const nb = c.width * c.height * 4;
    g.canvas += nb - rec.b;
    rec.b = nb;
    bump();
  };
  const P = HTMLCanvasElement.prototype;
  const gc = P.getContext;
  P.getContext = function (type, ...rest) {
    const ctx = gc.call(this, type, ...rest);
    if (ctx && !idOf.has(this)) {
      const id = ++cid;
      idOf.set(this, id);
      cv.set(id, { ref: new WeakRef(this), b: 0, gl: /webgl/.test(type) });
      fin.register(this, id);
      resize(this);
    }
    return ctx;
  };
  for (const k of ["width", "height"]) {
    const d = Object.getOwnPropertyDescriptor(P, k);
    Object.defineProperty(P, k, {
      get() {
        return d.get.call(this);
      },
      set(v) {
        d.set.call(this, v);
        resize(this);
      },
      configurable: true,
    });
  }
  /* ---- 絵を開いた大きさ（drawImage・texImage2D に渡された絵。同じ要素は1回） ---- */
  const opened = new WeakSet();
  const open = (src) => {
    if (!src || typeof src !== "object" || opened.has(src)) return;
    let wd = 0;
    let ht = 0;
    let name = "";
    if (src instanceof HTMLImageElement) {
      wd = src.naturalWidth;
      ht = src.naturalHeight;
      name = (src.currentSrc || src.src || "").split("/").slice(-1)[0].slice(0, 50);
    } else if (typeof ImageBitmap !== "undefined" && src instanceof ImageBitmap) {
      wd = src.width;
      ht = src.height;
      name = "ImageBitmap";
    } else return;
    opened.add(src);
    const b = wd * ht * 4;
    g.decoded += b;
    g.decodedN++;
    g.top.push([b, `${name} ${wd}x${ht}`]);
    g.top.sort((x, y) => y[0] - x[0]);
    g.top.length = Math.min(g.top.length, 400);
    bump();
  };
  const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (src, ...rest) {
    open(src);
    return di.call(this, src, ...rest);
  };
  /* ---- 描き手の内部の絵（WebGL のテクスチャ） ---- */
  const texB = new Map();
  for (const GL of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!GL) continue;
    const q = GL.prototype;
    const at = new WeakMap();
    const unitOf = (gl) => at.get(gl) || { unit: 0, bound: new Map() };
    const ensure = (gl) => {
      let s = at.get(gl);
      if (!s) at.set(gl, (s = { unit: 0, bound: new Map() }));
      return s;
    };
    const act = q.activeTexture;
    q.activeTexture = function (u) {
      ensure(this).unit = u;
      return act.call(this, u);
    };
    const bind = q.bindTexture;
    q.bindTexture = function (target, t) {
      const s = ensure(this);
      s.bound.set(`${s.unit}:${target}`, t);
      return bind.call(this, target, t);
    };
    const cur = (gl, target) => {
      const s = unitOf(gl);
      /* 立方体の面は TEXTURE_CUBE_MAP に縛ってある */
      const tg = target >= 0x8515 && target <= 0x851a ? 0x8513 : target;
      return s.bound.get(`${s.unit}:${tg}`) || null;
    };
    const setB = (t, b) => {
      if (!t) return;
      const old = texB.get(t) || { b: 0, mip: false };
      const nb = old.mip ? Math.round((b * 4) / 3) : b;
      g.tex += nb - (old.mip ? Math.round((old.b * 4) / 3) : old.b);
      texB.set(t, { b, mip: old.mip });
      bump();
    };
    const ti = q.texImage2D;
    q.texImage2D = function (...a) {
      if (a[1] === 0) {
        let wd = 0;
        let ht = 0;
        if (a.length >= 8 && typeof a[3] === "number") {
          wd = a[3];
          ht = a[4];
          /* WebGL2 は 幅・高さを書いたうえで絵を最後に渡す形がある（pixi はこちら） */
          if (a[8] && typeof a[8] === "object" && !ArrayBuffer.isView(a[8])) open(a[8]);
        } else {
          const src = a[5];
          open(src);
          wd = src?.naturalWidth || src?.videoWidth || src?.width || 0;
          ht = src?.naturalHeight || src?.videoHeight || src?.height || 0;
        }
        setB(cur(this, a[0]), wd * ht * 4);
      }
      return ti.apply(this, a);
    };
    const tsi = q.texSubImage2D;
    q.texSubImage2D = function (...a) {
      const src = a[a.length - 1];
      if (src && typeof src === "object" && !ArrayBuffer.isView(src)) open(src);
      return tsi.apply(this, a);
    };
    const ts = q.texStorage2D;
    if (ts)
      q.texStorage2D = function (target, levels, fmt, wd, ht) {
        const t = cur(this, target);
        if (t) {
          texB.set(t, { b: 0, mip: levels > 1 });
          setB(t, wd * ht * 4);
        }
        return ts.call(this, target, levels, fmt, wd, ht);
      };
    const gm = q.generateMipmap;
    q.generateMipmap = function (target) {
      const t = cur(this, target);
      const r = texB.get(t);
      if (t && r && !r.mip) {
        g.tex += Math.round((r.b * 4) / 3) - r.b;
        r.mip = true;
        bump();
      }
      return gm.call(this, target);
    };
    const dt = q.deleteTexture;
    q.deleteTexture = function (t) {
      const r = texB.get(t);
      if (r) {
        g.tex -= r.mip ? Math.round((r.b * 4) / 3) : r.b;
        texB.delete(t);
      }
      return dt.call(this, t);
    };
  }
  /* 対照（BREAK=1）: わざと 4096×4096 の絵を描き手の置き場とキャンバスに1枚ずつ足して握る。数える仕掛けと予算が赤くなるかを見る */
  g.bloat = () => {
    const c = document.createElement("canvas");
    c.width = c.height = 4096;
    c.getContext("2d").fillRect(0, 0, 1, 1);
    const gc2 = document.createElement("canvas");
    gc2.width = gc2.height = 1;
    const gl = gc2.getContext("webgl2") || gc2.getContext("webgl");
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4096, 4096, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    w.__gmHold = [c, gc2, gl, t];
  };
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) g.lt.push([g.phase, Math.round(e.duration)]);
    }).observe({ type: "longtask", buffered: true });
  } catch {}
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Linux の上で、プロセスの記憶の山（VmHWM）と今（VmRSS）。読めなければ null */
function vm(pid) {
  try {
    const s = fs.readFileSync(`/proc/${pid}/status`, "utf8");
    const hwm = /VmHWM:\s+(\d+) kB/.exec(s);
    const rss = /VmRSS:\s+(\d+) kB/.exec(s);
    return { hwm: hwm ? Number(hwm[1]) * 1024 : null, rss: rss ? Number(rss[1]) * 1024 : null };
  } catch {
    return null;
  }
}

async function procs(browser) {
  try {
    const s = await browser.newBrowserCDPSession();
    const { processInfo } = await s.send("SystemInfo.getProcessInfo");
    await s.detach().catch(() => {});
    return processInfo;
  } catch {
    return [];
  }
}

async function once(n) {
  const exe = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  const b = await chromium.launch({
    ...(fs.existsSync(exe) ? { executablePath: exe } : {}),
    args: ["--no-sandbox", "--enable-low-end-device-mode", "--enable-precise-memory-info"],
  });
  const r = { run: n, label: LABEL, view: `${W}x${H}@${DPR}`, rate: RATE };
  try {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
    let proxied = 0;
    if (API) {
      /* 手元の配りには口が無い。本番の口へ回す（本番と同じ答えで島を開く。見本の口は使わない） */
      await ctx.route("**/island-api/**", async (route) => {
        const u = new URL(route.request().url());
        proxied++;
        try {
          const res = await route.fetch({ url: API + u.pathname + u.search });
          await route.fulfill({ response: res });
        } catch {
          await route.abort();
        }
      });
    }
    if (process.env.OFFLINE === "1") await (await import("./route.mjs")).offline(ctx);
    if (CRASHED)
      await ctx.addInitScript((n) => {
        /* 1回目に開いたときだけ置く（印は描き手が読んで消す） */
        if (sessionStorage.getItem("gm-seeded")) return;
        sessionStorage.setItem("gm-seeded", "1");
        const t = Date.now();
        localStorage.setItem("gi-walk-run", JSON.stringify({ t }));
        if (n > 1) localStorage.setItem("gi-walk-lite", JSON.stringify({ lv: n - 1, t }));
      }, CRASHED);
    await ctx.addInitScript(INIT);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
    await cdp.send("Performance.enable");
    await cdp.send("Network.enable");
    const bytes = { cover: 0, tap: 0, walk: 0 };
    let phase = "cover";
    cdp.on("Network.loadingFinished", (e) => (bytes[phase] += e.encodedDataLength || 0));
    const heap = { cover: 0, tap: 0, walk: 0 };
    let sampling = true;
    const sampler = (async () => {
      while (sampling) {
        try {
          const { metrics } = await cdp.send("Performance.getMetrics");
          const u = metrics.find((m) => m.name === "JSHeapUsedSize")?.value || 0;
          if (u > heap[phase]) heap[phase] = u;
        } catch {}
        await sleep(200);
      }
    })();
    const errs = [];
    page.on("pageerror", (e) => errs.push(String(e).slice(0, 160)));
    page.on("crash", () => errs.push("ページが落ちた（crash）"));
    const url = LOCAL ? at(PATH) : ORIGIN + PATH;
    await page.goto(url, { waitUntil: "commit", timeout: 120000 });
    if (CRASHED >= 3) {
      /* 歩く画面を作らない段: 表紙の止まった島が出て、「島を歩く」は隠れ、押しても近景にならない */
      await page.waitForSelector(".gi-frame[data-still]", { timeout: 90000 });
      await sleep(WAIT_S * 1000);
      r.still = await page.evaluate(() => ({
        walkShown: (() => {
          const b = document.querySelector(".gi-walk");
          return !!b && getComputedStyle(b).visibility !== "hidden";
        })(),
        view: document.querySelector(".gi-frame")?.getAttribute("data-view") || null,
        canvases: document.querySelectorAll("canvas.play-canvas").length,
        signs: document.querySelectorAll(".gi-frame a[href]").length,
      }));
      /* 隠れたボタンの位置を触ると下の入口の札を押してしまうので、ボタンそのものを押す */
      await page.evaluate(() => document.querySelector(".gi-walk")?.click());
      await sleep(3000);
      r.still.afterTap = await page.evaluate(() => document.querySelector(".gi-frame")?.getAttribute("data-view") || null);
      r.still.canvasesAfter = await page.evaluate(() => document.querySelectorAll("canvas.play-canvas").length);
      r.walkedDirs = 0;
      sampling = false;
      await sampler;
      r.heap = Object.fromEntries(Object.entries(heap).map(([k, v]) => [k, MB(v)]));
      r.errors = errs.slice(0, 5);
      await ctx.close();
      return r;
    }
    await page.waitForSelector(".gi-walk", { state: "visible", timeout: 90000 });
    await sleep(WAIT_S * 1000);
    /* 押す */
    phase = "tap";
    await page.evaluate(() => window.__gm.setPhase("tap"));
    const box = await page.locator(".gi-walk").boundingBox();
    const t0 = Date.now();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForFunction(() => document.querySelector(".gi-frame")?.getAttribute("data-view") === "near", null, { timeout: WALK_TIMEOUT, polling: 250 });
    r.nearMs = Date.now() - t0;
    phase = "walk";
    await page.evaluate(() => window.__gm.setPhase("walk"));
    if (BREAK) await page.evaluate(() => window.__gm.bloat());
    /* 初めて来た人には案内鳥のあいさつが自動で始まり、そのあいだは歩けない。人と同じに閉じてから歩く */
    r.greeted = await greetDone(page);
    /* 歩く: 島の面に焦点を置いて、矢印を 4 方向 */
    await sleep(600);
    const dotAt = () =>
      page.evaluate(() => {
        const d = document.querySelector(".gi-look-dot");
        return d && !d.hidden ? [parseFloat(d.style.left), parseFloat(d.style.top)] : null;
      });
    await page.evaluate(() => document.querySelector(".gi-surface")?.focus({ preventScroll: true }));
    const start = await dotAt();
    let moved = 0;
    let prev = start;
    for (const k of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"]) {
      await page.keyboard.down(k);
      await sleep(STEP_MS);
      await page.keyboard.up(k);
      await sleep(300);
      const now = await dotAt();
      if (prev && now && Math.hypot(now[0] - prev[0], now[1] - prev[1]) > 0.05) moved++;
      prev = now;
    }
    r.walkedDirs = moved;
    r.lite = await page.evaluate(() => {
      try {
        return JSON.parse(localStorage.getItem("gi-walk-lite") || "null")?.lv ?? 0;
      } catch {
        return null;
      }
    });
    r.walkMs = Date.now() - t0;
    await sleep(SETTLE_MS);
    sampling = false;
    await sampler;
    const gm = await page.evaluate(() => ({ peak: window.__gm.peak, top: window.__gm.top, lt: window.__gm.lt, decodedN: window.__gm.decodedN, glCanvas: [...document.querySelectorAll("canvas.play-canvas")].map((c) => `${c.width}x${c.height}`) }));
    r.heap = Object.fromEntries(Object.entries(heap).map(([k, v]) => [k, MB(v)]));
    r.tex = Object.fromEntries(Object.entries(gm.peak).map(([k, v]) => [k, MB(v.tex)]));
    r.canvas = Object.fromEntries(Object.entries(gm.peak).map(([k, v]) => [k, MB(v.canvas)]));
    r.decoded = Object.fromEntries(Object.entries(gm.peak).map(([k, v]) => [k, MB(v.decoded)]));
    r.canvasTopAtPeak = gm.peak.walk?.canvasTop || gm.peak.tap?.canvasTop || [];
    r.decodedTop = gm.top.map(([bb, s]) => `${MB(bb)}MB ${s}`).slice(0, 5);
    /* 1MB を超える絵の全部（表には上の5つだけ。どの絵から下げるかは、残した行のこれを読む） */
    r.decodedBig = gm.top.filter(([bb]) => bb > 1e6).map(([bb, s]) => `${MB(bb)} ${s}`);
    r.decodedN = gm.decodedN;
    r.playCanvas = gm.glCanvas;
    r.bytes = Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, MB(v)]));
    const lts = (ph) => gm.lt.filter((x) => x[0] === ph).map((x) => x[1]);
    r.long = Object.fromEntries(["cover", "tap", "walk"].map((ph) => [ph, { max: Math.max(0, ...lts(ph)), sum: lts(ph).reduce((a, c) => a + c, 0) }]));
    const ps = await procs(b);
    const rend = ps.filter((p) => p.type === "renderer").map((p) => vm(p.id)).filter(Boolean);
    const gpu = ps.filter((p) => p.type === "GPU").map((p) => vm(p.id)).filter(Boolean);
    r.rssPeak = rend.length ? MB(Math.max(...rend.map((x) => x.hwm || 0))) : null;
    r.gpuPeak = gpu.length ? MB(Math.max(...gpu.map((x) => x.hwm || 0))) : null;
    r.proxied = proxied;
    r.errors = errs.slice(0, 5);
    /* 合計の山（JS ヒープ＋キャンバス＋描き手の絵）。区間ごとの山を足すので、上から押さえた数 */
    r.sumPeak = Math.max(...["cover", "tap", "walk"].map((ph) => (r.heap[ph] || 0) + (r.canvas[ph] || 0) + (r.tex[ph] || 0)));
    r.sumPeak = Math.round(r.sumPeak * 10) / 10;
    await ctx.close();
  } catch (e) {
    r.error = String(e).slice(0, 200);
  } finally {
    await b.close();
  }
  return r;
}

const rows = [];
for (let i = 1; i <= RUNS; i++) {
  const r = await once(i);
  rows.push(r);
  console.log(JSON.stringify(r));
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));

if (CRASHED >= 3) {
  /* 歩く画面を作らない段の合否: 表紙の止まった島のまま・「島を歩く」が出ていない・押しても近景にならない・描き手が無い */
  let bad = 0;
  console.log(`\n### ${LABEL}（3回続けて落ちた端末として開く。${W}x${H}・画素比${DPR}）\n`);
  console.log("| 回 | 島を歩く | 近景になった | 描き手のキャンバス | 入口の札 | 合否 |\n| --- | --- | --- | ---: | ---: | --- |");
  for (const r of rows) {
    const s = r.still;
    const pass = !r.error && s && !s.walkShown && s.view !== "near" && s.afterTap !== "near" && s.canvasesAfter === 0 && s.signs > 0;
    if (!pass) bad++;
    console.log(`| ${r.run} | ${s ? (s.walkShown ? "出ている" : "隠れている") : "—"} | ${s ? (s.afterTap === "near" ? "なった" : "ならない") : "—"} | ${s?.canvasesAfter ?? "—"} | ${s?.signs ?? "—"} | ${pass ? "通る" : `**落ちる**${r.error ? `（${r.error}）` : ""}`} |`);
  }
  process.exit(bad ? 1 : 0);
}

/* 表（中央の回） */
const ok = rows.filter((r) => !r.error);
if (!ok.length) {
  console.error("測れなかった:", rows.map((r) => r.error).join(" | "));
  process.exit(2);
}
const med = (f) => {
  const xs = ok.map(f).filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  return xs.length ? xs[Math.floor((xs.length - 1) / 2)] : null;
};
const line = (name, f) => console.log(`| ${name} | ${["cover", "tap", "walk"].map((ph) => med((r) => f(r, ph)) ?? "—").join(" | ")} |`);
console.log(`\n### ${LABEL}（${ok.length}/${rows.length} 回の中央。${W}x${H}・画素比${DPR}・CPU ${RATE}倍絞り）\n`);
console.log("| 山（MB） | 押す前 | 押してから近景まで | 近景で歩く |\n| --- | ---: | ---: | ---: |");
line("JS ヒープ", (r, ph) => r.heap[ph]);
line("描き手の絵（GPU）", (r, ph) => r.tex[ph]);
line("キャンバス", (r, ph) => r.canvas[ph]);
line("開いた絵（累積）", (r, ph) => r.decoded[ph]);
line("取りにいった", (r, ph) => r.bytes[ph]);
line("長い仕事の最長（ms）", (r, ph) => r.long[ph].max);
console.log(`\n- 合計の山（ヒープ＋キャンバス＋描き手の絵）: ${med((r) => r.sumPeak)} MB / 描くプロセスの山: ${med((r) => r.rssPeak) ?? "—"} MB / GPU プロセスの山: ${med((r) => r.gpuPeak) ?? "—"} MB`);
console.log(`- 押してから近景: ${med((r) => r.nearMs)} ms / 歩けた向き: ${ok.map((r) => r.walkedDirs).join(",")}（4 が満点。${WALK_MIN} 以上で歩けた）/ 口を本番へ回した: ${ok.map((r) => r.proxied).join(",")} 件`);
if (CRASHED) console.log(`- 軽くする段（前の歩く画面が ${CRASHED} 回続けて落ちた端末として開いた）: ${ok.map((r) => r.lite).join(",")}`);
console.log(`- 描き手のキャンバス: ${ok[0].playCanvas.join(",")} / 山の時の大きいキャンバス: ${ok[0].canvasTopAtPeak.join(", ")}`);
console.log(`- 大きく開いた絵: ${ok[0].decodedTop.join(" / ")}`);
const errs = ok.flatMap((r) => r.errors);
if (errs.length) console.log(`- ページの誤り: ${errs.slice(0, 3).join(" | ")}`);

let bad = rows.length - ok.length;
for (const r of ok) if (r.walkedDirs < WALK_MIN || (CRASHED && r.lite !== CRASHED)) bad++;
if (BUDGET) {
  const B = JSON.parse(fs.readFileSync(BUDGET, "utf8"));
  const got = {
    texMB: med((r) => Math.max(...Object.values(r.tex))),
    canvasMB: med((r) => Math.max(...Object.values(r.canvas))),
    heapMB: med((r) => Math.max(...Object.values(r.heap))),
    decodedMB: med((r) => Math.max(...Object.values(r.decoded))),
    sumMB: med((r) => r.sumPeak),
  };
  console.log("\n| 予算 | 測った | 上限 | 合否 |\n| --- | ---: | ---: | --- |");
  for (const [k, lim] of Object.entries(B.limits || {})) {
    const v = got[k];
    const pass = v != null && v <= lim;
    if (!pass) bad++;
    console.log(`| ${k} | ${v ?? "—"} | ${lim} | ${pass ? "内" : "**超えた**"} |`);
  }
}
process.exit(bad ? 1 : 0);
