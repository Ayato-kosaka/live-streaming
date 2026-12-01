/**
 * 投げ銭アラートの字（名前・額・メッセージ）が、**箱の縁で切れていないか**を、描かれた画素で数える。
 *
 *   cd tools/sprites
 *   node alert-textfit.mjs --base http://localhost:4349 --out /tmp/alert-textfit
 *
 * オーナーの決まり（2026-10-24）: 本文（メッセージ）は見切れないこと。行数で切らず、… も使わず、
 * 全文を折り返して出す。長いメッセージ（200字前後・改行・絵文字）でも箱の左右・上下で切れない。
 * **長い組は島の投げ銭で撮る**（額の後ろが呼び名「ちゅ～る」で、いちばん長い。決定の記録 0033）。短い組は Doneru（円）。
 * 額の行が `<額><単位>` のまま描かれているか（呼び名・円が欠けていないか）も、字の塗りの層の字で見る。
 *
 * 字の層（`data-plate="slot"`）だけを残して、ほかを全部見えなくし、地を透明にして撮る。
 * **箱の縁から 2px の帯に、字の画素（不透明）が1つでもあれば「切れた」**。あわせて、字の
 * 行の矩形が箱の中にあるか（DOM）と、メッセージの全文が描かれているか（textContent）も見る。
 * 撮る秒は、字が出そろって止まったあと（段7の数え上げ・段4の書き終わりのあと）。
 *
 * PRISM の縮み方（`visualViewport.scale = 0.5`。豚だけが半分に描かれ、雨の落ちる先も半分の高さ）を
 * **既定で入れて撮る**（`prism.mjs`。`docs/island-misses.md` #311）。`--no-prism` で外すのは、
 * 外したときの数を見る対照だけ。外した数で判断しない。
 *
 * テーマは `--themes`（既定: 期間がいま効いている・60日以内に始まるテーマ ＋ 豚。`alertseason.mjs`）。
 * 動画の段は `--fx full` で（段ごとの待つ秒は manifest の revealAt から）。段を回すのはハロウィンと動画の段、
 * ほかは1段（1,500円）。`--control edge` は対照: 字の層を左へずらして縁で切る → 1 で落ちる。
 *
 * `--json <置き場>` で、同じ数を機械向けに書き出す（`tools/alert-theme/ci/` が読む。合否は終了コードと同じ）。
 *
 * 終了コード: 0 = 全部収まった / 1 = 切れた組がある / 2 = 測れなかった
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { chromePath } from "./chrome.mjs";
import { prism, prismNote } from "./prism.mjs";
import { fxManifest, seasonThemes, settleFor, tiered } from "./alertseason.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] != null ? process.argv[i + 1] : fallback;
}
const base = arg("base", "http://localhost:4338").replace(/\/$/, "");
const out = resolve(arg("out", "/tmp/alert-textfit"));
const amounts = arg("amounts", "100,300,700,1500,3000,7000,10000").split(",").map(Number);
const sizes = arg("sizes", "436x776,664x1180").split(",").map((s) => s.split("x").map(Number));
const DPR = Number(arg("dpr", "2"));
const jobs = Math.max(1, Number(arg("jobs", "3")));
const fx = arg("fx", "");
const control = arg("control", "");
if (control && control !== "edge") {
  console.error(`--control は edge（${control}）`);
  process.exit(2);
}
const themes = (arg("themes", null) ?? [...seasonThemes().map((t) => t.theme), "none"].join(",")).split(",").filter(Boolean);
const BAND = 2;
mkdirSync(out, { recursive: true });

/* 島の投げ銭の呼び名。応援所の字の1か所（`site/content/tip.ts`）を読む。写さない（`functions/selftest/tip_selftest.mjs` の 3b と同じ読み方） */
const TIP_NAME = (() => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../site/content/tip.ts"), "utf8");
  const m = /export const TIP_NAME = "([^"]+)";/.exec(src);
  if (!m) {
    console.error("site/content/tip.ts に TIP_NAME が見つからない");
    process.exit(2);
  }
  return m[1];
})();

/* 長い名前と、長いメッセージ（約200字・改行・絵文字）。短い組も1つ（ふだんの形が壊れていないか）。
   長い組は島の投げ銭（`?from=island`。額の後ろが呼び名でいちばん長い）、短い組は Doneru（円） */
const LONG_NAME = "もっと豆挽けコーヒー商店の店長さんいつもありがとう";
const LONG_MSG =
  "今日はマジ緊急の緊急で疲れてしもたな！🎃パンパンでパンと豆挽こうぜ！！\n" +
  "ハロウィンの配信、毎年たのしみにしてます👻 去年のかぼちゃのランタンの回がほんとに好きで、" +
  "あれから毎晩ちょっとずつ見返してました。今年もお菓子いっぱい用意してるので、" +
  "最後まで見届けます！🍬🍭🍫 体だけは気をつけて、無理せず続けてくださいね。" +
  "\nあ、それと来週の企画もめちゃくちゃ気になってます✨✨";
const TEXTS = [
  { key: "long", name: LONG_NAME, msg: LONG_MSG, from: "island", unit: TIP_NAME },
  { key: "short", name: "おためし", msg: "ありがと〜！", from: "", unit: "円" },
];
/* 字が出そろって止まる秒 */
const halloweenAt = (a) => (a >= 10000 ? 12 : a >= 5000 ? 10 : a >= 1000 ? 9 : 4);
const mans = {};
const settleAt = (theme, a) => settleFor({ theme, fx: theme === "none" ? "" : fx, man: mans[theme], amount: a, halloween: halloweenAt, plain: 3 });

async function one(browser, { theme, a, size: [W, H], text }) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
  try {
    await prism(ctx);
    await ctx.route("**/*", (r) => {
      const u = r.request().url();
      return u.startsWith(base) || u.startsWith("data:") ? r.continue() : r.abort();
    });
    const p = await ctx.newPage();
    const q = new URLSearchParams({ preview: "1", theme, amount: String(a), name: text.name, msg: text.msg });
    if (text.from) q.set("from", text.from);
    if (fx && theme !== "none") q.set("fx", fx);
    await p.goto(`${base}/alertbox/?${q}`, { waitUntil: "load" });
    // アラートの頭（動画の段は札が revealAt まで組まれないので、動画の層が先に出る）
    await p.waitForSelector('[data-plate="slot"], [data-fx-video="back"]', { state: "attached", timeout: 30000 });
    await p.waitForTimeout(settleAt(theme, a) * 1000);
    if (control === "edge")
      await p.addStyleTag({ content: '[data-plate="slot"]{transform:translateX(-45vw)!important}' });
    await p.evaluate(() => {
      document.getAnimations().forEach((x) => x.pause());
      window.requestAnimationFrame = () => 0;
    });
    // 字の層だけ残す（祖先は見せる、ほかは隠す）。地は透明
    const dom = await p.evaluate(() => {
      const slot = document.querySelector('[data-plate="slot"]');
      const keep = new Set();
      for (let e = slot; e; e = e.parentElement) keep.add(e);
      for (const el of document.body.querySelectorAll("*")) {
        if (keep.has(el) || slot.contains(el)) continue;
        el.style.setProperty("visibility", "hidden", "important");
      }
      document.documentElement.style.background = "transparent";
      document.body.style.background = "transparent";
      for (const e of keep) if (e instanceof HTMLElement) e.style.setProperty("background", "transparent", "important");
      const fill = slot.querySelectorAll('[data-ink="fill"]');
      const msgEl = [...fill].find((e) => e.tagName === "DIV");
      const rects = [];
      const range = document.createRange();
      const walk = document.createTreeWalker(slot, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.textContent.trim()) continue;
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) rects.push([r.left, r.top, r.right, r.bottom]);
      }
      return {
        // 字の塗りの層だけをつないだ字（縁取りの層は同じ字を重ねるので数えない）。額の行の `<額><単位>` を探す
        inkText: [...fill].map((e) => e.textContent).join(""),
        msgText: msgEl ? msgEl.textContent : null,
        msgFont: msgEl ? getComputedStyle(msgEl.parentElement).fontSize : null,
        outside: rects.filter(([l, t, r, b]) => l < 0 || t < 0 || r > innerWidth || b > innerHeight).length,
        rects: rects.length,
      };
    });
    const nm = `${theme}-${a}-${W}x${H}-${text.key}`;
    const buf = await p.screenshot({ path: join(out, `${nm}.png`), omitBackground: true });
    // 縁の帯の不透明な画素を数える（ブラウザの中で PNG を読む）
    const edge = await p.evaluate(
      async ({ b64, band }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        let any = 0;
        for (let y = 0; y < c.height; y++)
          for (let x = 0; x < c.width; x++) {
            const al = d[(y * c.width + x) * 4 + 3];
            if (al > 24) {
              any++;
              if (x < band || y < band || x >= c.width - band || y >= c.height - band) n++;
            }
          }
        return { n, any };
      },
      { b64: buf.toString("base64"), band: BAND * DPR }
    );
    const full = dom.msgText === text.msg;
    const unit = dom.inkText.includes(`${a.toLocaleString("ja-JP")}${text.unit}`);
    return { nm, theme, a, W, H, text: text.key, edge: edge.n, ink: edge.any, outside: dom.outside, full, unit, msgFont: dom.msgFont };
  } finally {
    await ctx.close();
  }
}

async function main() {
  console.log(prismNote());
  const browser = await chromium.launch({ executablePath: chromePath() ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--no-proxy-server"] });
  const queue = [];
  for (const theme of themes) {
    mans[theme] = theme === "none" ? null : await fxManifest(base, theme);
    const each = tiered(theme, fx, mans[theme]) ? amounts : amounts.includes(1500) ? [1500] : [amounts[0]];
    for (const a of each) for (const size of sizes) for (const text of TEXTS) queue.push({ theme, a, size, text });
  }
  console.log(`テーマ ${themes.join("・")}${fx ? `（旗 fx=${fx}）` : ""}・${queue.length} 組${control ? `・対照 ${control}` : ""}`);
  const rows = [];
  const errs = [];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      try {
        const r = await one(browser, job);
        rows.push(r);
        console.log(`${r.nm}: 縁の字の画素 ${r.edge} / 箱の外の行 ${r.outside} / 全文 ${r.full ? "○" : "×"} / 額と単位 ${r.unit ? "○" : "×"} / メッセージ ${r.msgFont}`);
      } catch (e) {
        errs.push(`${job.theme} ${job.a} ${job.size.join("x")} ${job.text.key}: ${String(e).slice(0, 160)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  await browser.close();
  const bad = rows.filter((r) => r.edge > 0 || r.outside > 0 || !r.full || !r.unit || r.ink === 0);
  console.log(`\n${rows.length} 組。切れた・欠けた組 ${bad.length}`);
  for (const r of bad) console.log(`  ${r.nm}: 縁 ${r.edge} / 外 ${r.outside} / 全文 ${r.full} / 額と単位 ${r.unit} / 字の画素 ${r.ink}`);
  if (errs.length) {
    console.log(`測れなかった ${errs.length}:`);
    for (const e of errs) console.log("  " + e);
  }
  const code = errs.length || !rows.length ? 2 : bad.length ? 1 : 0;
  const json = arg("json", "");
  if (json)
    writeFileSync(
      resolve(json),
      JSON.stringify(
        {
          tool: "alert-textfit",
          exit: code,
          rows: rows.length,
          themes,
          fx,
          byTheme: Object.fromEntries(themes.map((t) => [t, rows.filter((r) => r.theme === t).length])),
          tiers: Object.fromEntries(themes.map((t) => [t, new Set(rows.filter((r) => r.theme === t).map((r) => r.a)).size])),
          edge: rows.reduce((s, r) => s + r.edge, 0),
          outside: rows.reduce((s, r) => s + r.outside, 0),
          bad: bad.map(({ nm, theme, a, W, H, text, edge, outside, full, unit, ink }) => ({ nm, theme, a, size: `${W}x${H}`, text, edge, outside, full, unit, ink })),
          errs,
        },
        null,
        1
      )
    );
  process.exit(code);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
