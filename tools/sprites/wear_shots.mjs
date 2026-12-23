/** 使い捨て: 着せ替えの状態ごとの before/after（この枝だけ。master には入れない） */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadGame, makeServer, loadPw, STATES } from "./game_tour.mjs";
import { fromRoot } from "./repo.mjs";
import { apply as asMe } from "./asme.mjs";

const OUT = process.env.OUT || "/tmp/shots";
mkdirSync(OUT, { recursive: true });
const SIDES = [["before", process.env.BEFORE], ["after", process.env.AFTER]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NAME = "ためしのひと";
const CH = "UCtestchanneltestchannel";
const resid = /icon: "([^"]+)"[^}]*?channel: "([^"]+)"/.exec(readFileSync(fromRoot("site/content/residents.ts"), "utf8"));
const pic = (n) => `/tip/${n}.webp`;
const outfit = (n, i) => ({ id: `outfit000${i}`, name: ["いつもの", "1周年"][i - 1], addedAt: "2026-09-01T00:00:00Z", plain: { full: pic(n), sizes: { 128: pic(n), 256: pic(n), 640: pic(n) } }, scene: null });
const shelf = (n) => ({ character: { id: "testchar0001", emoji: "🐦" }, wearing: { outfit: n ? "outfit0001" : null }, outfits: [outfit("pipo-sit", 1), outfit("pipo-cheer", 2)].slice(0, n) });
const NOBODY = { character: null };
/* [id, 名前, 棚の答え（"down"・"wait"・答え）, /me のチャンネル] */
const CASES = [
  ["empty", "書類は在るが棚が空", shelf(0), CH],
  ["roster", "名簿でだけ結ばれている", NOBODY, resid[2]],
  ["shelf2", "棚に絵が2枚", shelf(2), CH],
  ["none", "キャラクターが居ない", NOBODY, CH],
  ["channel", "チャンネルを結んでいない", NOBODY, null],
  ["down", "棚が読めない・断られた", "down", CH],
  ["rosterdown", "名簿に居て、棚が読めない", "down", resid[2]],
  ["medown", "自分を読めない", "down", "down"],
  ["mewait", "自分を読んでいる途中（棚の口は「居ない」）", NOBODY, "wait"],
  ["again", "読めないあと、読み直しを押す", "press", CH],
  ["wait", "読んでいる途中", "wait", CH],
  ["out", "ログインしていない", NOBODY, null],
];
const want = (process.env.CASES || "").split(",").filter(Boolean);
const G = await loadGame();
const { chromium } = await loadPw();
const browser = await chromium.launch();
const rows = [];
for (const [side, base] of SIDES) {
  for (const [id, label, ans, channelId] of CASES.filter((c) => !want.length || want.includes(c[0]))) {
    const ctx = await browser.newContext({ viewport: process.env.WIDE ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
    const page = await ctx.newPage();
    const row = { side, id, label };
    try {
      const server = await makeServer(G, STATES.find((s) => s.id === "rich"));
      if (id !== "out") await asMe(ctx, { name: NAME, photo: null, ytPhoto: null });
      await server.attach(ctx);
      await ctx.route(/\/island-api\/characters\/[^/]+\/plain-/, (r) => r.fulfill({ status: 200, contentType: "image/webp", body: readFileSync(fromRoot("site/public/tip/pipo-sit.webp")) }));
      await ctx.route(/\/island-api\/me(\/wardrobe)?$/, async (r) => {
        const json = (s, b) => r.fulfill({ status: s, contentType: "application/json", body: JSON.stringify(b) });
        if (!r.request().url().endsWith("/wardrobe")) {
          if (channelId === "down") return json(500, { error: "x" });
          if (channelId === "wait") return;
          await sleep(300);
          return json(200, { uid: "fakeuid0001", name: NAME, nickname: NAME, ...(channelId ? { channelId } : {}), admin: false });
        }
        if (ans === "down") return json(500, { error: "x" });
        if (ans === "wait") return;
        if (ans === "press") { if (!row.pressed) return json(500, { error: "x" }); await sleep(300); return json(200, shelf(0)); }
        await sleep(1500);
        return json(200, ans);
      });
      if (id === "out") await ctx.route(/\/island-api\/game\/island/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ island: "balkans", cooks: {}, errands: {}, harvests: {}, open: {}, people: {}, first: null, at: Date.now(), v4: true }) }));
      await page.goto(`${base}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.locator("button.gi-walk").click({ timeout: 60000 });
      await page.waitForFunction(() => document.querySelector(".gi-frame")?.dataset.view === "near" && document.querySelector(".gi-play")?.dataset.ready === "1", null, { timeout: 90000 });
      await sleep(5000);
      for (let i = 0; i < 8 && (await page.$(".st4-isle, .gt")); i++) { await page.keyboard.press("Escape"); await sleep(400); }
      await page.screenshot({ path: `${OUT}/${side}-${id}-walk.png` });
      await page.locator('.h4-btn[data-hud="menu"]').click({ timeout: 10000 });
      await page.locator('#gm-panel [data-tile="wear"]').click({ timeout: 10000 });
      const P = '.u4-panel[data-panel="wear"]';
      await page.locator(P).waitFor({ timeout: 10000 });
      const read = () => page.evaluate((s) => {
        const p = document.querySelector(s);
        const f = (u) => (u ? decodeURIComponent(u).replace(/^.*\/(characters\/)[^/]+/, "$1自分").split("/").slice(-2).join("/") : null);
        const over = [...p.querySelectorAll("p, span, b, figcaption")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").length;
        return { big: f(p.querySelector(".wd-big .wd-body")?.getAttribute("src")), mini: p.querySelector(".wd-mini") ? f(p.querySelector(".wd-mini .wd-body")?.getAttribute("src")) ?? `字: ${p.querySelector(".wd-mini-box")?.textContent}` : "枠なし", over };
      }, P);
      await sleep(700);
      row.t1 = await read();
      await page.screenshot({ path: `${OUT}/${side}-${id}-1.png` });
      await sleep(2800);
      row.t2 = await read();
      await page.screenshot({ path: `${OUT}/${side}-${id}-2.png` });
      if (id === "again") {
        const b = page.locator(`${P} .wd-retry`).first();
        row.button = await b.count();
        if (row.button) {
          row.pressed = true;
          await b.click();
          await sleep(3000);
          row.t3 = await read();
          await page.screenshot({ path: `${OUT}/${side}-${id}-2.png` });
          await page.keyboard.press("Escape");
          await sleep(1500);
          await page.screenshot({ path: `${OUT}/${side}-${id}-walk.png` });
        }
      }
    } catch (e) {
      row.err = String(e).split("\n")[0].slice(0, 200);
      await page.screenshot({ path: `${OUT}/${side}-${id}-err.png` }).catch(() => {});
    }
    rows.push(row);
    console.log(JSON.stringify(row));
    await ctx.close();
  }
}
/* before | after を並べた1枚（状態ごと。左から 直前の開いた直後・読み終わり、直後の開いた直後・読み終わり） */
const page = await browser.newPage({ viewport: { width: 1640, height: 900 } });
for (const [id, label] of CASES) {
  const img = (s, n) => { try { return `<figure><figcaption>${s === "before" ? "直す前" : "直した後"}・${n === 1 ? "開いて0.7秒" : "読み終わり"}</figcaption><img src="data:image/png;base64,${readFileSync(`${OUT}/${s}-${id}-${n}.png`).toString("base64")}"></figure>`; } catch { return ""; } };
  await page.setContent(`<style>body{margin:12px;font-family:sans-serif}div{display:flex;gap:12px}img{width:390px}figure{margin:0}</style><h2>${label}</h2><div>${img("before", 1)}${img("before", 2)}${img("after", 1)}${img("after", 2)}</div>`);
  await page.screenshot({ path: `${OUT}/sheet-${id}.png`, fullPage: true });
}
writeFileSync(`${OUT}/rows.json`, JSON.stringify(rows, null, 1));
await browser.close();
process.exit(rows.some((r) => r.err) ? 1 : 0);
