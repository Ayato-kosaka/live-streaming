import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
const { chromium } = createRequire(process.cwd() + "/tools/sprites/")("playwright-core");
const OUT = "/tmp/shots"; mkdirSync(OUT, { recursive: true });
const O = "http://127.0.0.1:4330";
const b = await chromium.launch();
let bad = 0;
for (const [w, h] of [[390, 844], [390, 664], [375, 667], [360, 640], [320, 568]])
  for (const look of ["one", "two"]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const me = readFileSync(`tools/try/me-${look}.json`, "utf8");
    await ctx.addInitScript(() => localStorage.setItem("island-game:layer", "v4"));
    await ctx.route("**/island-api/**", (r) => r.fulfill(/\/game\/v4\/me/.test(r.request().url()) ? { status: 200, contentType: "application/json", body: me } : { status: 404, body: "{}" }));
    const p = await ctx.newPage();
    try {
      await p.goto(`${O}/index.html?v4mock=1`, { waitUntil: "load" });
      await p.waitForSelector(".gi-walk", { state: "visible", timeout: 60000 });
      await p.click(".gi-walk");
      await p.waitForFunction(() => !!window.__game4 && document.querySelector(".gi-frame")?.dataset.view === "near", null, { timeout: 120000 });
      await p.waitForTimeout(2500);
      const id = process.env.BOARD;
      await p.evaluate((i) => window.__game4.open(i), id);
      await p.waitForSelector(".pt5-care", { state: "visible", timeout: 20000 });
      await p.waitForTimeout(2500);
      const r = await p.evaluate(() => [...document.querySelectorAll(".pt5-care")].map((e) => {
        const q = e.getBoundingClientRect(); const t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
        return { n: e.querySelector("b")?.textContent, top: Math.round(q.top), bottom: Math.round(q.bottom), w: Math.round(q.width), h: Math.round(q.height), hit: !!t && e.contains(t), scroll: document.querySelector(".u4-body")?.scrollTop ?? null };
      }));
      const ok = r.length === 5 && r.every((x) => x.hit && x.top >= 0 && x.bottom <= innerH(h));
      if (!ok) bad++;
      console.log(`${ok ? "ok" : "NG"} ${w}x${h} ${look} ${JSON.stringify(r)}`);
    } catch (e) { bad++; console.log(`NG ${w}x${h} ${look} ${String(e).split("\n")[0]}`); }
    await p.screenshot({ path: `${OUT}/pethouse-${w}x${h}-${look}.png` });
    await ctx.close();
  }
function innerH(h) { return h; }
await b.close(); process.exit(bad ? 1 : 0);
