/**
 * **島の上の字の帯（`.play-band`）に、1行がいま何行で入るかを、ブラウザに描いて測る。**
 *
 * 帯はスマホ（390 幅）で本文 174px。文節で折る（`word-break: auto-phrase`）ので、入る字数は語の切れ目しだいで
 * 16〜20字まで揺れる。字数で見ていたころは、15行のうち13行が「…」で切れていても緑だった（レビュー r5 words・bugs）。
 * だから**本物の `game.css` と書体で帯を組み、`scrollHeight` と行の高さから行数を出す。**
 *
 * - 読むのは worktree の `site/components/game/game.css`・`site/app/css/tokens.css`・`site/app/css/fonts.css` と
 *   `site/public/fonts/`（`repoPath()`。本体の置き場を直書きしない。`island-misses.md` #129）
 * - playwright-core は `loadPlaywright()` で借りる（版を上げない・install しない。`docs/island-verify.md` 1章）
 * - ブラウザは、この箱と CI の reachkeys が置く `/opt/pw-browsers/chromium-1194` を先に、無ければ playwright の既定
 *
 * 使い方（判定は `site/selftest/tutorial_words_selftest.mjs` が持つ。ここは測るだけ）:
 *   import { measureBand } from "../../tools/sprites/bandfit.mjs";
 *   const got = await measureBand([{ text: "かまどで、パンを焼いてみよう", toast: false }], { width: 390 });
 *   // → [{ text, toast, lines, clamp, clipped, width }]
 *
 *   node tools/sprites/bandfit.mjs "かまどで、パンを焼いてみよう" …   （1行ずつ測って出す）
 */

import { existsSync, readFileSync } from "node:fs";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPlaywright, repoPath } from "./repo.mjs";

const HOST = "http://band.test";
const CHROME = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
const TYPES = { ".css": "text/css", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png" };

/** 帯を1本だけ置いたページ。島の枠（`.gi-play` は枠いっぱいに重なる層）を、測る幅の箱に入れる */
const PAGE = (width) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=${width}">
<link rel="stylesheet" href="/css/tokens.css">
<link rel="stylesheet" href="/css/fonts.css">
<link rel="stylesheet" href="/css/game.css">
<style>html,body{margin:0}#frame{position:relative;width:${width}px;height:320px;overflow:hidden}</style>
</head><body><div id="frame"><div class="gi-play" data-ready="1"></div></div></body></html>`;

/** 1行を帯に入れて、行数を返す（ページの中で走る） */
function measureIn({ text, toast }) {
  const layer = document.querySelector(".gi-play");
  layer.innerHTML = "";
  const band = document.createElement("div");
  band.className = toast ? "play-band is-say" : "play-band";
  band.style.animation = "none";
  band.innerHTML = `<img src="/tip/bird-s.webp" alt="" width="34" height="34"><p></p>${toast ? "" : '<button class="play-band-go">つれていって</button>'}`;
  band.querySelector("p").textContent = text;
  layer.appendChild(band);
  const p = band.querySelector("p");
  const cs = getComputedStyle(p);
  const lh = parseFloat(cs.lineHeight);
  const clampRaw = cs.webkitLineClamp || cs.getPropertyValue("-webkit-line-clamp");
  const clamp = Number.parseInt(clampRaw, 10) || 0;
  const clipped = p.scrollHeight > p.clientHeight + 1;
  /* 切らずに置いたときの行数（行の高さで割る） */
  p.style.display = "block";
  p.style.webkitLineClamp = "unset";
  p.style.overflow = "visible";
  const lines = Math.round(p.getBoundingClientRect().height / lh);
  return { lines, clamp, clipped, width: Math.round(p.getBoundingClientRect().width) };
}

/**
 * `rows` … `{ text, toast }` の並び（`toast` は断られた理由・受け取ったもの。案内は false）
 * 返り … 同じ並びで `{ text, toast, lines, clamp, clipped, width }`
 */
export async function measureBand(rows, { width = 390 } = {}) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({
    ...(existsSync(CHROME) ? { executablePath: CHROME } : {}),
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: 1 });
    const files = {
      "/css/tokens.css": repoPath("site", "app", "css", "tokens.css"),
      "/css/fonts.css": repoPath("site", "app", "css", "fonts.css"),
      "/css/game.css": repoPath("site", "components", "game", "game.css"),
    };
    await page.route(`${HOST}/**`, (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/") return route.fulfill({ body: PAGE(width), contentType: "text/html" });
      const file = files[path] ?? repoPath("site", "public", ...path.split("/").filter(Boolean));
      if (!existsSync(file)) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? "application/octet-stream" });
    });
    await page.goto(`${HOST}/`);
    /* 帯の字が全部ある書体で測る（書体が来る前に測ると、端末の書体の幅になる） */
    const all = rows.map((r) => r.text).join("");
    await page.evaluate(async (t) => {
      await document.fonts.load('800 13px "Maru Island"', t);
      await document.fonts.ready;
    }, all);
    const out = [];
    for (const r of rows) out.push({ ...r, ...(await page.evaluate(measureIn, r)) });
    return out;
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const texts = process.argv.slice(2);
  if (!texts.length) {
    console.log('使い方: node tools/sprites/bandfit.mjs "測る1行" …');
    process.exit(2);
  }
  for (const r of await measureBand(texts.map((text) => ({ text, toast: false }))))
    console.log(`${r.lines}行（切る行 ${r.clamp}・幅 ${r.width}px${r.clipped ? "・切れる" : ""}）「${r.text}」`);
}

