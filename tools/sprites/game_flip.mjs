/**
 * **歩く画面の切り替わりを、押した瞬間から全コマ撮って見る。**（`docs/island-standards.md` §4）
 *
 *     ORIGIN=http://127.0.0.1:4190 OUT=out/game_tour node tools/sprites/game_flip.mjs     # これだけを回す
 *     DEVICES=phone STEPS=see,back … ／ BREAK=resize …（壊した対照。赤になるのが正しい）
 *
 * 受入の巡回（`game_tour.mjs`）は、最後にこれを呼ぶ。
 *
 * ## なぜ在るか
 *
 * 2026-12-23、本番の「見わたす」「島をながめる」「島を歩く」で、島が 0.2〜1 秒近く真っ黒になっていた（記録 #431）。巡回は
 * どの場面も「押して 1.5 秒待って1枚」で撮っていたので、切り替わりの途中を誰も見ておらず、緑のまま本番に出た。
 *
 * ## 何を赤にするか
 *
 * - 押した瞬間から、画面が替わったコマを全部受け取る（`Page.startScreencast`）。CPU は 3 倍に絞る（遅い端末で起きた）
 * - 島の画布の大半が**真っ黒・真っ白・1色だけ**（海だけ・下地だけ）のコマが、1つでもあれば赤
 * - 「見わたす」「もどる」の途中で、画面の左右の端が海の色になるコマ（地面の板が抜けた）が在れば赤
 * - 押せなかった・コマが足りない（見ていないのと同じ）も赤
 * - 「見わたす」「もどる」の途中で、描く段（画質）を必ず1回替える。枠の大きさが替わらないこの2つは、段が替わった瞬間にだけ真っ黒に
 *   なり得るのに、替わるのを偶然に任せていたので、壊れた作りに戻しても緑だった。替えられなかった回も赤
 *
 * 数字が合格でも、**一覧画（`flip-<端末>.png`）は人が開いて見る。** 地面のモザイク・ボタンが飛ぶ、は数字に出ない。
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { fromRoot } from "./repo.mjs";

/** 押す順（1つの島を続けて回る） */
export const STEPS = [
  { id: "see", label: "見わたす", sel: ".gi-zoom" },
  { id: "back", label: "もどる", sel: ".gi-zoom" },
  { id: "look", label: "島をながめる", sel: ".gi-look" },
  { id: "walk", label: "島を歩く", sel: ".gi-walk" },
];
export const FLIP_DEVICES = [
  { id: "phone", label: "スマホ", ctx: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  { id: "pc", label: "PC", ctx: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
];
const CPU = Number(process.env.FLIP_CPU || 3);
/** 1つ押すごとに撮る長さ（ミリ秒） */
const SPAN = Number(process.env.FLIP_MS || 5000);
/** 一覧画の1行のコマ数 */
const COLS = 12;
/** これより少ないと、見たことにならない */
export const FRAMES_MIN = 4;

/** 1コマの、色ごとの割合（0〜1）。`flat` はいちばん多い1色の割合 */
/** `edge` は、左右どちらかの端の列が海の色の割合（多いほう） */
/** @typedef {{ dark: number, white: number, flat: number, edge?: number }} Share */

/**
 * **このコマは空か**（純粋な式。自己テスト `game_flip_selftest.mjs` が見る）。
 * @param {Share} s コマの割合
 * @param {Share} base 押す前と、落ち着いたあとの、多いほう（夜の島・雪の島を「黒」「白」と言わないため）
 * @return {string | null} 空の種類
 */
export function emptyOf(s, base) {
  if (s.dark > 0.5 && s.dark > base.dark + 0.3) return "真っ黒";
  if (s.white > 0.6 && s.white > base.white + 0.3) return "真っ白";
  if (s.flat > 0.8 && s.flat > base.flat + 0.2) return "1色だけ";
  if ((s.edge ?? 0) > 0.3 && s.edge > (base.edge ?? 0) + 0.25) return "端が海の色";
  return null;
}

/**
 * **1回の押しの採点**（純粋な式）。
 * @param {{ at: number, share: Share }[]} frames 押した時刻からのコマ（`at` はミリ秒。押す前のコマは負）
 * @return {{ bad: { at: number, kind: string }[], why: string | null }}
 */
export function judgeFlip(frames) {
  const after = frames.filter((f) => f.at >= 0);
  if (after.length < FRAMES_MIN) return { bad: [], why: `コマが ${after.length} しか撮れていない` };
  const ends = [frames[0], frames.at(-1)].map((f) => f.share);
  /* 落ち着いたコマ自体が空なら、比べる相手にしない */
  const ok = ends.filter((s) => s.dark <= 0.5 && s.white <= 0.6 && s.flat <= 0.8);
  const max = (k) => Math.max(0, ...ok.map((s) => s[k]));
  const base = { dark: max("dark"), white: max("white"), flat: max("flat"), edge: Math.max(0, ...ok.map((s) => s.edge ?? 0)) };
  const bad = after.map((f) => ({ at: f.at, kind: emptyOf(f.share, base) })).filter((x) => x.kind);
  return { bad, why: bad.length ? `島が${[...new Set(bad.map((x) => x.kind))].join("・")}のコマが ${bad.length}（押して ${bad[0].at}〜${bad.at(-1).at} ミリ秒）` : null };
}

/**
 * 画素から割合を数える（純粋な式。ブラウザの中でもそのまま使う）。
 * @param {Uint8ClampedArray | number[]} px RGBA
 * @return {Share}
 */
export function shareOf(px) {
  const n = px.length / 4;
  let dark = 0;
  let white = 0;
  const bins = new Map();
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    if (r < 14 && g < 14 && b < 14) dark++;
    if (r > 248 && g > 248 && b > 248) white++;
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    bins.set(k, (bins.get(k) ?? 0) + 1);
  }
  return { dark: dark / n, white: white / n, flat: Math.max(...bins.values()) / n };
}

/** 海の色の割合（端の列だけに使う。地面の板が抜けると、その列が海の色になる） */
export function seaOf(px) {
  let n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i] < 110 && px[i + 1] > 130 && px[i + 2] > 150 && px[i + 2] > px[i] + 80) n++;
  return n / (px.length / 4);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 物語の札・会話を送り、切り替えのボタンが押せるまで待つ */
async function settle(page) {
  let calm = 0;
  for (let i = 0; i < 150 && calm < 6; i++) {
    const free = await page.evaluate(() => {
      const say = [...document.querySelectorAll("button")].find((x) => /^(スキップ|とじる|つぎへ|次へ)/.test(x.textContent.trim()) && x.getClientRects().length);
      if (say) return say.click(), false;
      const z = document.querySelector(".gi-zoom");
      const f = document.querySelector(".gi-frame");
      return !!z && !f.hasAttribute("data-talk") && getComputedStyle(z).visibility === "visible";
    });
    calm = free ? calm + 1 : 0;
    await sleep(250);
  }
  return calm >= 6;
}

/** 島の画布の、画面の中の四角（枠が縮むので、押す前と後で重なる所だけを見る） */
const rectOf = (page) =>
  page.evaluate(() => {
    const r = document.querySelector(".gi-frame").getBoundingClientRect();
    return { x0: Math.max(0, r.left), y0: Math.max(0, r.top), x1: Math.min(innerWidth, r.right), y1: Math.min(innerHeight, r.bottom), w: innerWidth, h: innerHeight };
  });

/**
 * 画が動き始めたら、描く段を1つ替えてもらう（ページの中で走る）。遊びながら替わるのと同じ所で替わる（`scene.ts` の `askTier`）。
 * ふつうのキャンバスの段（3）は描く道具ごと違うので、替えない
 */
function askTier() {
  const cam = window.__gameCam;
  const { s, tier } = cam.get();
  const to = tier === 3 ? 3 : tier ? tier - 1 : 1;
  const it = (window.__flipTier = { from: tier, to, at: 0, done: to === tier });
  const until = performance.now() + 4500;
  const look = () => {
    const g = cam.get();
    if (g.tier === to) it.done = true;
    if (!it.at && (g.zooming || Math.abs(g.s / s - 1) > 0.02)) {
      it.at = Date.now();
      if (to !== tier) cam.tier(to);
    }
    if (performance.now() < until) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

/** 端末1つぶん */
async function flipDevice(browser, { G, makeServer, state, origin, dev, steps, out }) {
  const ctx = await browser.newContext({ ...dev.ctx, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
  const rows = [];
  try {
    const server = await makeServer(G, state);
    await server.attach(ctx);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    let shots = [];
    let on = false;
    cdp.on("Page.screencastFrame", (f) => {
      if (on) shots.push({ t: Math.round(f.metadata.timestamp * 1000), data: f.data });
      cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    });
    await page.goto(`${origin}/index.html?v4mock=${state.query ?? "1"}&walk=1${process.env.TIER ? `&tier=${process.env.TIER}` : ""}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForFunction(() => document.querySelector(".gi-frame")?.dataset.view === "near" && document.querySelector(".gi-play")?.dataset.ready === "1", null, { timeout: 120_000 });
    if (!(await settle(page))) throw new Error("物語の札が片づかない");
    /* 壊した対照: 枠の大きさが替わってから 0.25 秒、島を真っ黒にする（2026-12-23 に本番で見えていた長さ。撮る・数えるの両方が
       効いていることを見る。本物の壊れ方（寸法を描くコマの外で替える）でも赤になることは、その日に書き出して確かめた） */
    if (process.env.BREAK === "resize")
      await page.evaluate(() => {
        const c = document.querySelector(".gi-frame canvas");
        let first = true;
        new ResizeObserver(() => {
          if (first) return void (first = false);
          c.style.filter = "brightness(0)";
          setTimeout(() => (c.style.filter = ""), 250);
        }).observe(document.querySelector(".gi-frame"));
      });
    if (CPU > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
    const [W, H] = [dev.ctx.viewport.width, dev.ctx.viewport.height];
    for (const st of steps) {
      const row = { device: dev.id, label: dev.label, step: st.id, name: st.label, frames: 0, bad: [], why: null };
      rows.push(row);
      const at = await page.evaluate((sel) => {
        const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length && getComputedStyle(x).visibility === "visible");
        if (!e) return null;
        const r = e.getBoundingClientRect();
        const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
        return document.elementFromPoint(x, y)?.closest(sel) ? [x, y] : null;
      }, st.sel);
      if (!at) {
        row.why = `「${st.label}」が見えていない・押せない`;
        break;
      }
      const a = await rectOf(page);
      shots = [];
      on = true;
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 70, maxWidth: Math.min(W, 640), maxHeight: 844 });
      await sleep(350);
      const swap = ["see", "back"].includes(st.id);
      if (swap) await page.evaluate(askTier);
      const t0 = Date.now();
      await (dev.ctx.hasTouch ? page.touchscreen.tap(...at) : page.mouse.click(...at));
      await sleep(SPAN);
      on = false;
      await cdp.send("Page.stopScreencast").catch(() => {});
      const b = await rectOf(page);
      const cut = { x0: Math.max(a.x0, b.x0) / W, y0: Math.max(a.y0, b.y0) / H, x1: Math.min(a.x1, b.x1) / W, y1: Math.min(a.y1, b.y1) / H };
      const got = shots.map((s) => ({ at: s.t - t0, data: s.data }));
      /* 押す前のコマは、いちばん最後の1つだけ残す */
      const from = Math.max(0, got.findLastIndex((g) => g.at < 0));
      const kept = got.slice(from);
      const swapped = swap ? await page.evaluate(() => window.__flipTier) : null;
      const share = await sharesOf(browser, kept, cut);
      /* 全景では、島のまわりに海があるのが正しい。端は「見わたす・もどる」だけで見る */
      if (!["see", "back"].includes(st.id)) for (const s of share) delete s.edge;
      Object.assign(row, { frames: kept.length, shares: kept.map((k, i) => ({ at: k.at, ...share[i] })), pics: kept }, judgeFlip(kept.map((k, i) => ({ at: k.at, share: share[i] }))));
      if (swap && !row.why && !(swapped?.at && swapped.done)) row.why = `途中で描く段を替えられない（${JSON.stringify(swapped)}）`;
      if (swap) row.tier = swapped;
      console.log(`game_flip: ${dev.label}・${st.label}: コマ ${row.frames}・${row.why ?? "空のコマ 0"}${swapped?.at ? `・描く段 ${swapped.from}→${swapped.to}（押して ${Math.round(swapped.at - t0)} ミリ秒）` : ""}`);
    }
    if (process.env.FLIP_RAW) {
      mkdirSync(join(out, "flip"), { recursive: true });
      for (const r of rows) (r.pics ?? []).forEach((p, i) => writeFileSync(join(out, "flip", `${dev.id}-${r.step}-${String(i).padStart(3, "0")}_${p.at}.jpg`), Buffer.from(p.data, "base64")));
    }
    await sheet(browser, rows, join(out, `flip-${dev.id}.png`), dev);
  } catch (e) {
    rows.push({ device: dev.id, label: dev.label, step: "-", name: "-", frames: 0, bad: [], why: `回せない: ${String(e?.message ?? e).split("\n")[0].slice(0, 160)}` });
    console.log(`game_flip: ${dev.label}: ${rows.at(-1).why}`);
  } finally {
    await ctx.close();
  }
  return rows;
}

/** コマごとの割合（JPEG はブラウザに開かせる） */
async function sharesOf(browser, pics, cut) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(
      async ({ list, cut, fn, sea }) => {
        const shareOf = new Function(`return (${fn})`)();
        const seaOf = new Function(`return (${sea})`)();
        const c = Object.assign(document.createElement("canvas"), { width: 64, height: 96 });
        const g = c.getContext("2d", { willReadFrequently: true });
        const out = [];
        let prev = null;
        for (const d of list) {
          const i = new Image();
          i.src = `data:image/jpeg;base64,${d}`;
          await i.decode();
          const [w, h] = [(cut.x1 - cut.x0) * i.width, (cut.y1 - cut.y0) * i.height];
          /* 上下の札・ボタンの列を除いた、島の真ん中 */
          g.drawImage(i, cut.x0 * i.width + w * 0.05, cut.y0 * i.height + h * 0.16, w * 0.9, h * 0.6, 0, 0, 64, 96);
          const px = g.getImageData(0, 0, 64, 96).data;
          const s = shareOf(px);
          /* 前のコマからの変わり（一覧画に並べるコマを選ぶ） */
          s.move = prev ? px.reduce((a, x, k) => a + Math.abs(x - prev[k]), 0) / px.length : 0;
          prev = px;
          s.edge = 0;
          for (const x of [cut.x0 * i.width + 1, cut.x1 * i.width - 2]) {
            g.drawImage(i, x, cut.y0 * i.height + h * 0.16, 1, h * 0.7, 0, 0, 1, 96);
            s.edge = Math.max(s.edge, seaOf(g.getImageData(0, 0, 1, 96).data));
          }
          out.push(s);
        }
        return out;
      },
      { list: pics.map((p) => p.data), cut, fn: shareOf.toString(), sea: seaOf.toString() },
    );
  } finally {
    await page.close();
  }
}

/** 一覧画。1行が1つの押し。空のコマは赤い枠で必ず入れ、残りは変わりの大きい所に寄せる */
async function sheet(browser, rows, file, dev) {
  const pick = (r) => {
    const all = r.pics.map((_, i) => i);
    if (all.length <= COLS) return all;
    const bad = new Set(r.bad.map((b) => b.at));
    const set = new Set([0, all.length - 1, ...all.filter((i) => bad.has(r.pics[i].at)).slice(0, 4)]);
    /* 変わりの累積で等分する（止まっているコマより、替わっていく途中のコマを多く並べる） */
    const cum = [];
    for (const x of r.shares) cum.push((cum.at(-1) ?? 0) + x.move + 0.15);
    for (let k = 1; set.size < COLS && k < COLS * 4; k++) {
      const want = (cum.at(-1) * ((k * 7) % (COLS * 4))) / (COLS * 4);
      set.add(all.reduce((p, q) => (Math.abs(cum[q] - want) < Math.abs(cum[p] - want) ? q : p), 0));
    }
    return [...set].sort((a, b) => a - b);
  };
  const w = dev.ctx.isMobile ? 150 : 260;
  const html = rows
    .filter((r) => r.pics)
    .map((r) => {
      const bad = new Map(r.bad.map((b) => [b.at, b.kind]));
      const cells = pick(r).map((i) => r.pics[i]);
      return `<h2>${r.name}（コマ ${r.frames}・${r.why ?? "空のコマ 0"}）</h2><div>${cells.map((p) => `<figure class="${bad.has(p.at) ? "bad" : ""}"><img src="data:image/jpeg;base64,${p.data}"><figcaption>${p.at}ミリ秒 ${bad.get(p.at) ?? ""}</figcaption></figure>`).join("")}</div>`;
    })
    .join("");
  const page = await browser.newPage({ viewport: { width: (w + 8) * COLS + 20, height: 600 } });
  try {
    await page.setContent(`<meta charset="utf-8"><style>body{margin:10px;font:12px sans-serif;background:#fff}h2{font-size:14px;margin:8px 0 4px}div{display:flex;gap:8px}figure{margin:0;width:${w}px}img{width:100%;display:block}.bad{outline:4px solid #d00}</style>${html}`);
    await page.screenshot({ path: file, fullPage: true });
  } finally {
    await page.close();
  }
}

/**
 * 全部の端末を回す。
 * @param {import("playwright-core").Browser} browser ブラウザ
 * @param {{ G: object, makeServer: Function, states: object[], origin: string, out: string }} o 巡回の道具
 * @return {Promise<object[]>} 押しごとの行（`why` が在れば赤）
 */
export async function runFlips(browser, { G, makeServer, states, origin, out }) {
  mkdirSync(out, { recursive: true });
  const list = (v) => (v ? v.split(",").map((s) => s.trim()) : null);
  const devs = FLIP_DEVICES.filter((d) => list(process.env.DEVICES)?.includes(d.id) ?? true);
  const steps = STEPS.filter((s) => list(process.env.STEPS)?.includes(s.id) ?? true);
  const state = states.find((s) => s.id === (process.env.FLIP_STATE || "existing"));
  const rows = [];
  for (const dev of devs) rows.push(...(await flipDevice(browser, { G, makeServer, state, origin, dev, steps, out })));
  for (const r of rows) delete r.pics;
  writeFileSync(join(out, "flip.json"), JSON.stringify(rows));
  return rows;
}

/** 表（ワークフローの要約に足す） */
export const flipTable = (rows) =>
  ["", `## 切り替わりの全コマ（CPU ${CPU} 倍絞り。一覧画は \`flip-phone.png\`・\`flip-pc.png\`）`, "", "| 端末 | 押したもの | コマ | 結果 |", "| --- | --- | --- | --- |", ...rows.map((r) => `| ${r.label} | ${r.name} | ${r.frames} | ${r.why ? `**${r.why}**` : "空のコマ 0"} |`), ""].join("\n");

/* 直に起こされたとき。`game_tour.mjs` はこのファイルを読むので、待たずに起こす（ここで待つと、互いに待って進まない） */
async function alone() {
  const { loadGame, makeServer, STATES } = await import("./game_tour.mjs");
  const { loadPlaywright } = await import("./repo.mjs");
  const pw = await loadPlaywright();
  const exe = process.env.CHROME || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  const browser = await (pw.chromium ?? pw.default.chromium).launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
  const rows = await runFlips(browser, { G: await loadGame(), makeServer, states: STATES, origin: (process.env.ORIGIN || "").replace(/\/$/, ""), out: fromRoot(process.env.OUT || "out/game_tour") });
  await browser.close();
  console.log(flipTable(rows));
  process.exit(rows.some((r) => r.why) ? 1 : 0);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void alone();
