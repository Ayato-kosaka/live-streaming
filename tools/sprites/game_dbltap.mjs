/**
 * **施設の入口を2度押ししても、入った先の決定まで押されないか。**（VU-99）
 *
 *     ORIGIN=http://127.0.0.1:4190 node tools/sprites/game_dbltap.mjs      # BREAK=tap で守りを外した対照（赤になるのが正しい）
 *
 * 受入の巡回（`game_tour.mjs`）は、最後にこれも呼ぶ。入口の決めるボタンと、入った先の決定ボタンは同じ所に出る。2度押しで、
 * 食材を使って火にかけ、1つしかない料理をペットにあげ、選んでいない街へ発っていた（2026-12-23・記録 #426）。
 *
 * 入口の前に立たせ、間を変えて2度押し、**遊びの操作（`act`）が1つも送られない**ことを見る。物語の「開いた」だけの送りは数えない
 */
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** 入口（遊び場の鍵）と、施設の画面の目印 */
export const DOORS = ["kitchen", "petshop", "busstop", "store", "market", "recipe", "tower", "seedShed"];
/** この回で見る入口（`ONLY=kitchen,petshop` で絞る） */
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : DOORS;
/** 2度目を押す時: 1度目から 90 ミリ秒後と、押した点に新しいボタンが見えてから 60 ミリ秒後（いちばん誤って押しやすい） */
const GAPS = ["90", "new"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {import("playwright-core").Browser} browser ブラウザ
 * @param {{ G: object, makeServer: Function, states: object[], origin: string }} o 巡回の道具
 * @return {Promise<{ door: string, gap: string, sent: string[], why: string | null }[]>}
 */
export async function runDoubleTaps(browser, { G, makeServer, states, origin }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
  const rows = [];
  try {
    const server = await makeServer(G, states.find((s) => s.id === (process.env.TAP_STATE || "rich")));
    await server.attach(ctx);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    const sent = [];
    page.on("request", (r) => {
      if (r.method() !== "POST") return;
      let type = null;
      try {
        type = r.postDataJSON()?.type;
      } catch {
        /* 字の送りでない */
      }
      if (typeof type === "string" && !type.startsWith("story")) sent.push(type);
    });
    /* 守りを外した対照: 島の画面が window に掛ける、つかまえる向きの聞き手（`tap4.ts` だけ）を掛けさせない */
    if (process.env.BREAK === "tap")
      await page.addInitScript(() => {
        const add = window.addEventListener.bind(window);
        window.addEventListener = (t, f, o) => (["pointerdown", "click"].includes(t) && o && typeof o === "object" && o.capture && Object.keys(o).length === 1 ? undefined : add(t, f, o));
      });
    await page.goto(`${origin}/index.html?v4mock=1&walk=1`, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForFunction(() => !!window.__game4 && document.querySelector(".gi-frame")?.dataset.view === "near" && document.querySelector(".gi-play")?.dataset.ready === "1", null, { timeout: 120_000 });
    const calm = async () => {
      for (let i = 0, n = 0; i < 80 && n < 4; i++) {
        const free = await page.evaluate(() => {
          const say = [...document.querySelectorAll("button")].find((x) => /^(スキップ|とじる|つぎへ|次へ)/.test(x.textContent.trim()) && x.getClientRects().length);
          if (say) return say.click(), false;
          const back = document.querySelector(".u4-full .u4-back, .u4-full > .u4-head button");
          if (back) return back.click(), false;
          return !document.querySelector(".st4-isle, .u4-full, .u4-panel:not(.m4)");
        });
        n = free ? n + 1 : 0;
        await sleep(200);
      }
    };
    for (const door of ONLY) {
      for (const gap of GAPS) {
        const row = { door, gap, sent: [], why: null };
        rows.push(row);
        await calm();
        await page.evaluate((id) => window.__game4.near(id), door);
        const at = await page
          .waitForFunction(() => {
            const r = document.querySelector(".play-act")?.getBoundingClientRect();
            return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null;
          }, null, { timeout: 8000 })
          .then((h) => h.jsonValue(), () => null);
        if (!at) {
          row.why = "入口の決めるボタンが出ない";
          continue;
        }
        await sleep(500);
        sent.length = 0;
        /* 2度目は、1度目の処理を待たずに指だけ置く（遅い端末で、画面が出る前に触れた形も入る） */
        const tap = () =>
          Promise.all([
            cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at[0], y: at[1] }] }),
            cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
          ]);
        const a = tap();
        if (gap === "new") {
          await page
            .waitForFunction(([x, y]) => {
              const b = document.elementFromPoint(x, y)?.closest("button, a");
              return b && !b.classList.contains("play-act");
            }, at, { timeout: 2500, polling: 15 })
            .catch(() => {});
          await sleep(60);
        } else await sleep(Number(gap));
        await Promise.all([a, tap()]);
        await sleep(1200);
        row.sent = [...sent];
        row.opened = await page.evaluate(() => document.querySelector(".u4-full, .u4-panel:not(.m4)")?.getAttribute("aria-label") ?? null);
        if (row.sent.length) row.why = `2度押しで ${row.sent.join("・")} が送られた`;
        else if (!row.opened) row.why = "施設が開かない（守りが1度目まで止めている）";
        console.log(`game_dbltap: ${door}（${gap === "new" ? "見えてすぐ" : `${gap}ミリ秒`}）: ${row.why ?? `「${row.opened}」が開き、何も送られない`}`);
      }
    }
  } catch (e) {
    rows.push({ door: "-", gap: "-", sent: [], why: `回せない: ${String(e?.message ?? e).split("\n")[0].slice(0, 160)}` });
    console.log(`game_dbltap: ${rows.at(-1).why}`);
  } finally {
    await ctx.close();
  }
  return rows;
}

/* 直に起こされたとき。`game_tour.mjs` はこのファイルを読むので、待たずに起こす（ここで待つと、互いに待って進まない） */
async function alone() {
  const { loadGame, makeServer, STATES } = await import("./game_tour.mjs");
  const { loadPlaywright } = await import("./repo.mjs");
  const pw = await loadPlaywright();
  const exe = process.env.CHROME || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  const browser = await (pw.chromium ?? pw.default.chromium).launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
  const rows = await runDoubleTaps(browser, { G: await loadGame(), makeServer, states: STATES, origin: (process.env.ORIGIN || "").replace(/\/$/, "") });
  await browser.close();
  process.exit(rows.some((r) => r.why) ? 1 : 0);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void alone();
