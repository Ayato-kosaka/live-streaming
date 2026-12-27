/**
 * **施設の入口を2度押ししても、入った先の決定まで押されないか。会話や数を続けて押したら、必ず進むか。**（VU-99）
 *
 *     ORIGIN=http://127.0.0.1:4193 node tools/sprites/game_dbltap.mjs      # BREAK=tap で守りを外した対照（赤になるのが正しい）
 *     WHAT=mash MASH_GAPS=200,300,500 …                                    # 続けて押すほうだけ（ONLY=talk,quiz で絞る）
 *
 * 受入の巡回（`game_tour.mjs`）は、最後にこれも呼ぶ。入口の決めるボタンと、入った先の決定ボタンは同じ所に出る。2度押しで、
 * 食材を使って火にかけ、1つしかない料理をペットにあげ、選んでいない街へ発っていた（2026-12-23・記録 #431）。
 *
 * 入口の前に立たせ、間を変えて2度押し、**遊びの操作（`act`）が1つも送られない**ことを見る。物語の「開いた」だけの送りは数えない
 *
 * 2回だけでなく、続けて何回か押す指も当てる（`RUNS`: 0.3 秒おき3回・0.4 秒おき3回・0.2 秒おき7回。390px と 360px）。2回の守りだけのときは、
 * 3回目が決定になって、入っただけのつもりで料理をあげ、街へ発った（2026-12-23 の点検）。押し終えて間をあけた1回は、ちゃんと送られることも見る。
 * 右上の「メニュー」と板の外の暗い幕の2度押しも見る（開いた板が閉じない・閉じた板が開き直さない）
 *
 * 料理・美食家・名所写真家は板を開かず、島の中で始まる（決定の記録 0135）。開いたとみる目印は、コンロの前の選び口・塔の上・店の席（`SEEN`）。
 * 飲食店の「入る」は、その1回が決定（スタミナを使う）なので、入ることだけは1回まで数えず、席に着いた先まで押されないことを見る。
 * 店は時刻表で現れて消えるので、入れる店が開いている所まで、見本の口の時計を送る（`eatclock.mjs`）
 *
 * 守りの裏返しも見る。はじめの守りは、読まなかった押しのたびに時計を数え直していて、会話を 0.3〜0.5 秒おきに押すと、いつまでも
 * 進まなかった（出す前の点検で見つかった）。続けて押す所を本物の画面で押し続け、進むことを見る
 */
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { ownShop } from "./eatclock.mjs";

/** 入口（遊び場の鍵）と、施設の画面の目印 */
export const DOORS = ["kitchen", "petshop", "busstop", "store", "market", "recipe", "tower", "seedShed"];
/** この回で見る入口（`ONLY=kitchen,petshop` で絞る） */
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : DOORS;
/** 2度目を押す時: 1度目から 90 ミリ秒後と、押した点に新しいボタンが見えてから 60 ミリ秒後（いちばん誤って押しやすい） */
const GAPS = ["90", "new"];
/** 物・スタミナを使う決定が、入ってすぐの同じ所に出る入口と、そこを続けて押す形（間・回数） */
const SPENDS = ["kitchen", "petshop", "busstop", "tower", "eat"];
/** 開いたとみる目印（板・コンロの前の選び口・塔の上・店の席） */
const SEEN = ".u4-full, .u4-panel:not(.m4), .w4-pick, .ph4-top, .ge-meal";
const RUNS = [
  [300, 3],
  [400, 3],
  [200, 7],
];
/** 見る画面の大きさ（ボタンの出る所が変わる） */
const VIEWS = { p390: { width: 390, height: 844 }, p360: { width: 360, height: 640 } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * 入口・メニュー・暗い幕を、2回と続けて何回か押す。
 * @param {import("playwright-core").Browser} browser ブラウザ
 * @param {{ G: object, makeServer: Function, states: object[], origin: string }} o 巡回の道具
 * @return {Promise<{ door: string, gap: string, sent: string[], why: string | null }[]>}
 */
export async function runDoubleTaps(browser, tools) {
  const rows = [];
  for (const id of process.env.VIEW ? process.env.VIEW.split(",") : Object.keys(VIEWS)) rows.push(...(await tapView(browser, tools, id)));
  return rows;
}

/**
 * 入れる店の前に立つ（席の途中の店も）。開いていなければ、開く所まで時計を送って、画面を開き直す
 * @param {import("playwright-core").Page} page 画面
 * @param {object} server 見本の口
 * @param {object} G 画面の表
 * @param {() => Promise<unknown>} boot 画面を開き直す
 * @return {Promise<string | null>} 立った店先の遊び場の id
 */
async function toShop(page, server, G, boot) {
  const own = await ownShop(server, G);
  if (!own) return null;
  if (own.moved) await boot();
  await page.evaluate((x) => window.__game4.near(x), own.spot);
  return page.waitForFunction(() => /^(入る|席にもどる)/.test(document.querySelector(".play-act")?.textContent ?? ""), null, { timeout: 8000 }).then(() => own.spot, () => null);
}

/** 1つの画面の大きさで回す */
async function tapView(browser, { G, makeServer, states, origin }, view) {
  const ctx = await browser.newContext({ viewport: VIEWS[view], deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
  const rows = [];
  const note = (row, good) => {
    rows.push(row);
    console.log(`game_dbltap: ${view} ${row.door}（${row.gap}）: ${row.why ?? good}`);
  };
  try {
    /* 5つの趣味が開いて、料理・食材・席がそろった人（どの入口にも、押せる決定がある） */
    const want = process.env.TAP_STATE || "life";
    const server = await makeServer(G, states.find((s) => s.id === want) ?? (await import("./play_figs.mjs")).STATES.find((s) => s.id === want));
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
      /* 休む・立つ（`rest.*`）は、ベンチのそばに立っていると画面がひとりでに送る。押した指が送ったものではないので数えない */
      if (typeof type === "string" && !/^(story|rest\.)/.test(type)) sent.push(type);
    });
    /* 守りを外した対照: 島の画面が window に掛ける、つかまえる向きの聞き手（`tap4.ts` だけ）を掛けさせない */
    if (process.env.BREAK === "tap")
      await page.addInitScript(() => {
        const add = window.addEventListener.bind(window);
        window.addEventListener = (t, f, o) => (["pointerdown", "click"].includes(t) && o && typeof o === "object" && o.capture && Object.keys(o).length === 1 ? undefined : add(t, f, o));
      });
    /* 読み直しでなく、毎回この道から開く（続けて何度も読み直すと、落ちた端末とみなして島ぜんぶの画から始まる） */
    const boot = async () => {
      await page.goto(`${origin}/index.html?v4mock=1&walk=1`, { waitUntil: "domcontentloaded", timeout: 60_000 });
      await page.waitForFunction(() => !!window.__game4 && document.querySelector(".gi-frame")?.dataset.view === "near" && document.querySelector(".gi-play")?.dataset.ready === "1", null, { timeout: 120_000 });
    };
    await boot();
    const calm = async () => {
      for (let i = 0, n = 0; i < 80 && n < 4; i++) {
        const free = await page.evaluate(() => {
          const say = [...document.querySelectorAll("button")].find((x) => /^(スキップ|とじる|つぎへ|次へ)/.test(x.textContent.trim()) && x.getClientRects().length);
          if (say) return say.click(), false;
          const back = document.querySelector(".u4-full .u4-back, .u4-full > .u4-head button, .u4-panel .u4-x");
          if (back) return back.click(), false;
          /* 選び口と塔の上は、Escape で閉じる・降りる */
          if (document.querySelector(".w4-pick, .ph4-top")) return "esc";
          return !document.querySelector(".st4-isle, .u4-full, .u4-panel, .ge-meal");
        });
        if (free === "esc") {
          n = 0;
          await page.keyboard.press("Escape");
          await sleep(400);
          continue;
        }
        n = free ? n + 1 : 0;
        await sleep(200);
      }
    };
    /* 次の押しは、前の押しの処理を待たずに指だけ置く（遅い端末で、画面が出る前に触れた形も入る） */
    const tap = (at) =>
      Promise.all([
        cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at[0], y: at[1] }] }),
        cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
      ]);
    /** `gap` ミリ秒おきに `n` 回押す */
    const taps = async (at, gap, n) => {
      const all = [];
      for (let i = 0, next = Date.now(); i < n; i++) {
        all.push(tap(at));
        next += gap;
        if (i < n - 1) await sleep(Math.max(0, next - Date.now()));
      }
      await Promise.all(all);
    };
    const middle = (sel) =>
      page
        .waitForFunction((q) => {
          const e = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length && !x.disabled);
          const r = e?.getBoundingClientRect();
          return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null;
        }, sel, { timeout: 8000 })
        .then((h) => h.jsonValue(), () => null);
    const board = () =>
      page
        .waitForFunction((q) => {
          const e = document.querySelector(q);
          return e && (e.getAttribute("aria-label") || { "ph4-top": "塔の上", "ge-meal": "店の席" }[e.classList[0]] || e.className);
        }, SEEN, { timeout: 6000 })
        .then((h) => h.jsonValue(), () => null);
    /** 入口の前に立って押す。`how` は押し方 */
    const enter = async (door, gap, how) => {
      const row = { door, gap, sent: [], why: null };
      await calm();
      if (door === "eat") {
        if (!(await toShop(page, server, G, async () => (await boot(), await calm())))) return note({ ...row, why: "開いている店が見つからない" }), null;
      } else await page.evaluate((id) => window.__game4.near(id), door);
      const at = await middle(".play-act");
      if (!at) return note({ ...row, why: "入口の決めるボタンが出ない" }), null;
      await sleep(500);
      sent.length = 0;
      await how(at);
      await sleep(1200);
      const opened = await board();
      /* 席に着くまでの演出のあと、最初の決めるボタンが出るところまで待ってから数える */
      if (door === "eat") await middle(".ge-shutter");
      row.sent = [...sent];
      if (door === "eat" && row.sent.includes("gourmet.enter")) row.sent.splice(row.sent.indexOf("gourmet.enter"), 1);
      if (row.sent.length) row.why = `続けて押した指で ${row.sent.join("・")} が送られた`;
      else if (!opened) row.why = "施設が開かない（守りが1度目まで止めている）";
      note(row, `「${opened}」が開き、何も送られない`);
      return row;
    };
    /* どの入口も2回。360px は、決定が同じ所に出る入口の続けて押す形だけを見る（回す長さを抑える） */
    for (const door of DOORS.filter((d) => ONLY.includes(d) && view === "p390"))
      for (const gap of GAPS)
        await enter(door, gap === "new" ? "2回・見えてすぐ" : `2回・${gap}ミリ秒`, async (at) => {
          if (gap !== "new") return taps(at, Number(gap), 2);
          const a = tap(at);
          await page
            .waitForFunction(([x, y]) => {
              const b = document.elementFromPoint(x, y)?.closest("button, a");
              return b && !b.classList.contains("play-act");
            }, at, { timeout: 2500, polling: 15 })
            .catch(() => {});
          await sleep(60);
          await Promise.all([a, tap(at)]);
        });
    for (const door of SPENDS.filter((d) => !process.env.ONLY || ONLY.includes(d))) {
      let last = null;
      for (const [gap, n] of RUNS) {
        /* 席は途中のまま残る。開き直して、同じ店の前からもう一度入る */
        if (door === "eat") await boot();
        last = await enter(door, `${n}回・${gap}ミリ秒`, (at) => taps(at, gap, n));
      }
      /* 裏返し: 押し終えて間をあけた1回は、いつもどおり読む */
      if (!last || last.why) continue;
      /* 席の最初の決定は、写真を1枚撮ること（口へは送らず、画が替わる） */
      if (door === "eat") {
        const shut = await middle(".ge-shutter");
        if (shut) await tap(shut);
        const next = !!shut && (await page.waitForFunction(() => !document.querySelector(".ge-shutter"), null, { timeout: 5000 }).then(() => true, () => false));
        note({ door, gap: "間をあけて1回", sent: [], why: next ? null : "写真が撮れない（守りが止めたままにしている）" }, "写真が撮れる");
        await boot();
        continue;
      }
      /* 塔の上は、影を1つ選んでから「撮る」が出る */
      if (door === "tower") {
        const pick = await middle(".ph4-go");
        if (pick) await tap(pick);
        await sleep(1500);
      }
      const go = await middle(door === "kitchen" ? ".w4-pick [data-spend4]" : door === "tower" ? ".ph4-go[data-spend4]" : "[data-spend4]");
      if (!go) {
        note({ door, gap: "間をあけて1回", sent: [], why: "押せる決定が無い（見本の状態が、この入口の守りを試せていない）" });
        continue;
      }
      sent.length = 0;
      await tap(go);
      await sleep(1500);
      note({ door, gap: "間をあけて1回", sent: [...sent], why: sent.length ? null : "決定が送られない（守りが止めたままにしている）" }, `${sent.join("・")} が送られる`);
      /* 旅の場面・遊びの途中を片づける（次の入口は、開き直して始める） */
      if (door !== SPENDS.at(-1)) await boot();
    }
    if (!process.env.ONLY || ONLY.includes("menu")) {
      await boot();
      /* 来たときの1行（食べかけの席の知らせ）が消えて、物語の帯が戻るのを待つ。知らせの字は押しても何も起きないので、守りを試せない */
      await calm();
      if (server.last()?.gourmet?.play) await page.waitForFunction(() => !!document.querySelector(".play-band.is-go"), null, { timeout: 40000 }).catch(() => null);
      if (!(await page.waitForFunction(() => !!document.querySelector(".play-band") && !document.querySelector(".play-band.is-say"), null, { timeout: 30000 }).then(() => true, () => false)))
        note({ door: "暗い幕の左上", gap: "-", sent: [], why: "物語の帯が戻らない（守りを試せていない）" });
      /* 守りを通った押しだけが、ここまで届く */
      await page.evaluate(() => {
        window.__taps = [];
        document.addEventListener("click", (e) => e.detail && window.__taps.push((e.target.closest?.("button, a")?.textContent || e.target.className || "?").toString().slice(0, 16)), true);
      });
      const menu = () => page.evaluate(() => !!document.querySelector(".u4-panel.m4"));
      for (const gap of [100, 250]) {
        await calm();
        const at = await middle('.h4-btn[data-hud="menu"]');
        if (!at) {
          note({ door: "メニュー", gap: `2回・${gap}ミリ秒`, sent: [], why: "「メニュー」のボタンが出ない" });
          break;
        }
        await sleep(500);
        await taps(at, gap, 2);
        await sleep(800);
        note({ door: "メニュー", gap: `2回・${gap}ミリ秒`, sent: [], why: (await menu()) ? null : "開いた板が、2度目の押しで閉じる" }, "開いたまま残る");
        /* 暗い幕の2度押し: 右上（下に「メニュー」）と、左上（下に物語の帯） */
        for (const [name, x] of [["右上", at[0]], ["左上", 60]]) {
          if (!(await menu())) await page.evaluate(() => window.__game4.menu(true));
          await sleep(900);
          await page.evaluate(() => void (window.__taps.length = 0));
          await taps([x, at[1]], gap, 2);
          await sleep(900);
          const hit = await page.evaluate(() => window.__taps);
          const why = hit.length > 1 ? `閉じたあと、下の「${hit[1]}」まで押される` : (await menu()) ? "板が閉じない" : null;
          note({ door: `暗い幕の${name}`, gap: `2回・${gap}ミリ秒`, sent: [], why }, "閉じたまま残る");
          await calm();
        }
      }
    }
  } catch (e) {
    note({ door: "-", gap: "-", sent: [], why: `回せない: ${String(e?.message ?? e).split("\n")[0].slice(0, 160)}` });
  } finally {
    await ctx.close();
  }
  return rows;
}

/**
 * 続けて押す所。`open` で開き、`at` の物を `moves` 回ずつ押し続ける（`first` は開いてから先に押す物）。`mark` の字が替わった回数を数える。
 * `share` は、押した回数のうち替わるべき割合（字の替わるボタンは守りが 0.4 秒おきに読むので、3回に1回）
 */
const MASHES = [
  { id: "level", label: "島民レベルの前後送り", board: "level", at: ["[aria-label='前のレベル']", "[aria-label='次のレベル']"], mark: ".lv5-title", moves: 4, share: 0.6 },
  { id: "count", label: "売店の数の増減", board: "store", first: ".pl4-main .u4-cell", at: ["[aria-label='1つ増やす']", "[aria-label='1つ減らす']"], mark: ".pl4-count", moves: 5, share: 0.6 },
  { id: "album", label: "アルバムの前後送り", board: "album", first: ".st4-al-item", at: [".st4-al-nav button:last-child", ".st4-al-nav button:first-child"], mark: ".st4-mo-title", moves: 3, share: 0.6 },
  { id: "edit", label: "編集所の「ぜんぶ選ぶ」「選びなおす」", board: "@seedShed", at: [".er4-all"], mark: ".er4-all", moves: 8, share: 0.25 },
  { id: "quiz", label: "クイズの「つぎの問題」", board: "" },
  { id: "shutter", label: "撮影のシャッター", board: "" },
];
const PLAIN = (s) => (s ?? "").replace(/[\u200b\s]/g, "");

/**
 * 続けて押して、進むかを見る。
 * @param {import("playwright-core").Browser} browser ブラウザ
 * @param {{ G: object, makeServer: Function, states: object[], origin: string }} o 巡回の道具
 * @return {Promise<{ door: string, gap: string, why: string | null }[]>}
 */
export async function runMashes(browser, { G, makeServer, states, origin }) {
  const gaps = (process.env.MASH_GAPS || "250").split(",").map(Number);
  const only = process.env.ONLY?.split(",");
  const rows = [];
  const say = (door, gap, why, note) => {
    rows.push({ door, gap: String(gap), why });
    console.log(`game_dbltap: 続けて押す ${door}（${gap}ミリ秒おき）: ${why ?? note}`);
  };
  const stand = async (id) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
    /* 続けて押す所の中身がそろった人（料理・名所・素材を持っている）は、遊び方の図の状態を使う */
    const server = await makeServer(G, states.find((s) => s.id === id) ?? (await import("./play_figs.mjs")).STATES.find((s) => s.id === id));
    await server.attach(ctx);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await page.goto(`${origin}/index.html?v4mock=1&walk=1`, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForFunction(() => !!window.__game4 && document.querySelector(".gi-frame")?.dataset.view === "near" && document.querySelector(".gi-play")?.dataset.ready === "1", null, { timeout: 120_000 });
    /** いま押せる物のまん中を1回押す（無ければ null） */
    const tap = async (sel) => {
      const at = await page.evaluate((q) => {
        const e = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length && !x.disabled);
        if (!e) return null;
        const r = e.getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight) e.scrollIntoView({ block: "center" });
        const s = e.getBoundingClientRect();
        return [s.x + s.width / 2, s.y + s.height / 2];
      }, sel);
      if (!at) return null;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at[0], y: at[1] }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      return at;
    };
    const read = (sel) => page.evaluate((q) => document.querySelector(q)?.textContent ?? "", sel);
    return { ctx, page, tap, read, server };
  };

  /* 会話: 新しく始めた人の、最初の案内鳥の話を押し続ける（頁ごとに「全文を出す」「送る」の2回で足りる） */
  if (!only || only.includes("talk"))
    for (const gap of gaps) {
      let on = null;
      try {
        on = await stand("new");
        await on.page.waitForSelector(".st4-talk-text", { timeout: 60_000 });
        const pages = new Set();
        const t0 = Date.now();
        let n = 0;
        for (; n < 40; n++) {
          const now = PLAIN(await on.read(".st4-isle.is-talk .st4-talk-words"));
          if (!now) break;
          pages.add(now.slice(0, 12));
          await on.tap(".st4-talk-text");
          await sleep(gap);
        }
        const most = pages.size * 4 + 2;
        say("会話", gap, n > most ? `${pages.size} 頁に ${n} 回かかった（${n >= 40 ? "進まない" : `${most} 回まで`}）` : null, `${pages.size} 頁を ${n} 回・${((Date.now() - t0) / 1000).toFixed(1)} 秒で送れた`);
      } catch (e) {
        say("会話", gap, `回せない: ${String(e?.message ?? e).split("\n")[0].slice(0, 160)}`);
      } finally {
        await on?.ctx.close();
      }
    }

  const list = MASHES.filter((m) => !only || only.includes(m.id));
  if (!list.length) return rows;
  let on = null;
  try {
    on = await stand("life");
    const { page, tap, read, server } = on;
    for (const m of list)
      for (const gap of gaps) {
        try {
          /* 前の板を閉じてから開く（同じ板を開き直しても、中の段が残る） */
          for (let i = 0; i < 3; i++) {
            await page.evaluate(() => document.querySelector(".u4-full .u4-x, .u4-panel:not(.m4) .u4-x")?.click());
            await sleep(400);
          }
          if (m.board) await page.evaluate((id) => (id[0] === "@" ? window.__game4.arrive(id.slice(1)) : window.__game4.open(id)), m.board);
          await sleep(900);
          if (m.first && !(await tap(m.first))) throw new Error("開く物が無い");
          if (m.first) await sleep(700);
          if (m.id === "quiz" || m.id === "shutter") {
            /* 席に着いて1問目に答える／塔に登って影に光を投げるまで、1つずつ押して進める */
            const until = m.id === "quiz" ? ".ge-ask[data-review]" : ".ph4-top[data-phase=shoot]";
            /* 前の遊びの途中（席）から始めない */
            const open = async () => {
              await page.goto(`${origin}/index.html?v4mock=1&walk=1`, { waitUntil: "domcontentloaded", timeout: 60_000 });
              await page.waitForFunction(() => !!window.__game4 && document.querySelector(".gi-frame")?.dataset.view === "near" && document.querySelector(".gi-play")?.dataset.ready === "1", null, { timeout: 120_000 });
            };
            await open();
            if (m.id === "quiz") await toShop(page, server, G, open);
            else await page.evaluate(() => window.__game4.near("tower"));
            await sleep(900);
            /* 混んだ箱では、決めるボタンが前の行き先から替わる前に押すことがある。入るところは2度押しの確かめが別に見る */
            const inside = m.id === "quiz" ? ".ge-meal" : ".ph4-top";
            for (let i = 0; i < 3 && !(await page.$(inside)); i++) {
              await tap(".play-act");
              await page.waitForSelector(inside, { timeout: 8000 }).catch(() => {});
            }
            await page.waitForSelector(m.id === "quiz" ? ".ge-meal" : ".ph4-go", { timeout: 15_000 });
            for (let i = 0; i < 24 && !(await page.$(until)); i++) {
              await sleep(900);
              if (m.id === "shutter") await tap(".ph4-go");
              else if (await page.$(".ge-shutter")) await tap(".ge-shutter");
              else {
                if (!(await page.$(".ge-opt[aria-pressed='true']"))) await tap(".ge-opt:not([disabled])");
                await sleep(500);
                await tap(".ge-go:not([disabled])");
              }
              await sleep(700);
            }
            if (!(await page.$(until))) throw new Error("続けて押す所まで進めない");
            const was = await read(m.id === "quiz" ? ".ge-talk" : ".ph4-read");
            const t0 = Date.now();
            let n = 0;
            const gone = () => page.evaluate((q) => !document.querySelector(q), until);
            for (; n < 60 && !(await gone()); n++) {
              await tap(m.id === "quiz" ? ".ge-go" : ".ph4-go");
              await sleep(gap);
            }
            const sec = (Date.now() - t0) / 1000;
            const most = m.id === "quiz" ? 5 : 20;
            say(m.label, gap, !(await gone()) || sec > most ? `${n} 回・${sec.toFixed(1)} 秒押しても進まない（${PLAIN(was).slice(0, 12)}）` : null, `${n} 回・${sec.toFixed(1)} 秒で次へ進んだ`);
            continue;
          }
          /* 押すたびに替わる物。待たずに押し続け、画面の字が替わった回数を数える */
          await page.evaluate((q) => {
            const text = () => document.querySelector(q)?.textContent ?? "";
            const it = (window.__mash = { n: 0, was: text() });
            it.watch = new MutationObserver(() => {
              const now = text();
              if (now !== it.was) it.n++;
              it.was = now;
            });
            it.watch.observe(document.body, { subtree: true, childList: true, characterData: true });
          }, m.mark);
          let pressed = 0;
          let next = Date.now();
          for (const sel of m.at)
            for (let i = 0; i < m.moves; i++) {
              if (!(await tap(sel))) break;
              pressed++;
              next = Math.max(next + gap, Date.now());
              await sleep(next - Date.now());
            }
          await sleep(700);
          const moved = await page.evaluate(() => (window.__mash.watch.disconnect(), window.__mash.n));
          const want = Math.max(1, Math.floor(pressed * m.share));
          say(m.label, gap, pressed < 3 ? `押せたのが ${pressed} 回だけ` : moved < want ? `${pressed} 回押して ${moved} 回しか替わらない（${want} 回以上）` : null, `${pressed} 回押して ${moved} 回替わった`);
        } catch (e) {
          say(m.label, gap, `回せない: ${String(e?.message ?? e).split("\n")[0].slice(0, 160)}`);
        }
      }
  } catch (e) {
    say("-", "-", `回せない: ${String(e?.message ?? e).split("\n")[0].slice(0, 160)}`);
  } finally {
    await on?.ctx.close();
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
  const tools = { G: await loadGame(), makeServer, states: STATES, origin: (process.env.ORIGIN || "").replace(/\/$/, "") };
  const what = process.env.WHAT || "tap,mash";
  const rows = [...(what.includes("tap") ? await runDoubleTaps(browser, tools) : []), ...(what.includes("mash") ? await runMashes(browser, tools) : [])];
  await browser.close();
  process.exit(rows.some((r) => r.why) ? 1 : 0);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void alone();
