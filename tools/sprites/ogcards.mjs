/**
 * **区画ごとの「貼られたときの1枚」を焼く**（`site/public/og/*.png`、1200×630）。
 *
 *   node tools/sprites/ogcards.mjs              # 全部焼く
 *   ONLY=kitchen,nordic node tools/sprites/ogcards.mjs
 *   OUT=/tmp/ogcards node tools/sprites/ogcards.mjs   # 置き場を変えて下見する
 *
 * 終了コード 0=ぜんぶ焼けた / 1=焼けたが絵になっていない / 2=焼けなかった。
 *
 * ## なぜ島の絵を貼り直すのではなく、組んで焼くのか
 *
 * `og.mjs`（表紙の1枚）は**島をそのまま撮る**。あれは島そのものを見せる面だから。
 * 区画の1枚は違う——`/kitchen` を貼った人が伝えたいのは「島のどこか」ではなく
 * **台所**なので、台所の物だけを大きく出す。相手の画面では 300px 前後に縮むので、
 * 置くのは3つだけ（`docs/island-design.md` 8章の決めごと4）——
 * **島の看板・区画の呼び名・その区画の物。**
 *
 * ## 字は呼び名ひとつだけ。出どころは `site/lib/ogCards.json`
 *
 * 面の題（`og:title`）と同じ出どころから引く。手で書くと、呼び名を変えた日に
 * 絵だけ古いまま配られる（`docs/island-misses.md` #134 がそれ）。
 * 食い違ったら `tools/sprites/ogmeta.mjs` が赤くする。
 *
 * ## 字は焼いた woff2 から出す
 *
 * `site/public/fonts/*.woff2` は島で使う字だけを焼いた丸ゴシック。
 * この箱の Chromium には日本語の字が入っていないので、**読まないと豆腐で焼ける。**
 * 焼く前に「呼び名の字が、どれかの束の `unicode-range` に入っているか」を
 * 数えて、1字でも外れていたら**絵を1枚も出さずに 2 で落ちる**
 * （豆腐は絵としては出るので、見ないと気づけない）。
 *
 * ## 絵は実寸より大きい版から縮める
 *
 * 2400×1260 で撮って 1200×630 へ落とす。等倍で撮ると、丸ゴシックの
 * 曲がりと接地影の端がざらつく。縮めるのは `sips` ではなく Python の
 * Pillow（この箱に在る）。
 */
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { chromium } from "playwright-core";
import { fromRoot, repoPath } from "./repo.mjs";

/** 焼いたスプライトの寸法（`site/content/sprites.json`。自動生成） */
const SIZES = JSON.parse(readFileSync(repoPath("site/content/sprites.json"), "utf8"));

/**
 * 置くものの実寸を出す。**背（`h`）と中心（`cx`）で指定して、幅は絵から決める。**
 *
 * 幅で指定すると、絵ごとに縦横の比が違うぶん背がそろわず、並べたときに
 * 大きさの揃っていない絵になる（`docs/island-standards.md` §11）。
 *
 * @returns {{w:number,h:number,left:number}|null} 寸法が分からなければ null
 */
export function box(c, sizes = SIZES) {
  const m = sizes[c.s.replace(/^hero\//, "")];
  if (!m) return null;
  const w = Math.round((c.h * m.w) / m.h);
  return { w, h: c.h, left: Math.round(c.cx - w / 2) };
}

/** 札の背景。配らない（`site/public` に置かない） */
const STAGE = repoPath("tools/sprites/og-stage.jpg");

const CARDS = JSON.parse(readFileSync(repoPath("site/lib/ogCards.json"), "utf8")).cards;

/**
 * 区画ごとに置く物。**x は左から、y は下から**（1200×630 の中の px）、w は幅。
 *
 * 置く数は3つまで。相手の画面で 300px に縮むので、主役を1つ大きく。絵は `site/public/sprites/hero/`（決定の記録 0166）。
 */
const CAST = {
  streams: [
    { s: "hero/tower-studio", h: 400, cx: 930, y: 70 },
    { s: "hero/signboard", h: 220, cx: 742, y: 58 },
  ],
  kitchen: [
    { s: "hero/hut-kitchen", h: 340, cx: 930, y: 140 },
    { s: "hero/dish-chicken-curry", h: 170, cx: 742, y: 58 },
    { s: "hero/dish-olive-margherita", h: 160, cx: 1040, y: 56 },
  ],
  map: [
    { s: "hero/signpost-flags", h: 390, cx: 960, y: 70 },
    { s: "hero/canoe", h: 190, cx: 746, y: 60 },
  ],
  apps: [
    { s: "hero/hut-workshop", h: 370, cx: 930, y: 80 },
    { s: "hero/log", h: 170, cx: 730, y: 58 },
  ],
  legends: [
    { s: "hero/stage-award", h: 390, cx: 920, y: 66 },
  ],
  months: [
    { s: "hero/tent-small", h: 380, cx: 940, y: 66 },
    { s: "hero/lantern", h: 250, cx: 724, y: 58 },
  ],
  friends: [
    { s: "hero/hut-home", h: 350, cx: 960, y: 110 },
    { s: "hero/guide-bird", h: 230, cx: 746, y: 58 },
  ],
  board: [
    { s: "hero/signboard", h: 360, cx: 944, y: 66 },
    { s: "hero/mailbox", h: 270, cx: 728, y: 58 },
  ],
  cards: [
    { s: "hero/tree-palm", h: 390, cx: 950, y: 90 },
    { s: "hero/guide-bird", h: 240, cx: 764, y: 58 },
  ],
  nordic: [
    { s: "hero/sled", h: 250, cx: 930, y: 90 },
    { s: "hero/signpost", h: 280, cx: 744, y: 58 },
  ],
  atlas: [
    { s: "hero/hall-museum", h: 370, cx: 930, y: 84 },
    { s: "hero/canoe", h: 170, cx: 730, y: 58 },
  ],
  goods: [
    { s: "hero/stall-green", h: 370, cx: 930, y: 84 },
    { s: "hero/cart", h: 190, cx: 734, y: 58 },
  ],
  all: [
    { s: "hero/signpost", h: 380, cx: 960, y: 76 },
    { s: "hero/bench", h: 190, cx: 750, y: 58 },
  ],
  updates: [
    { s: "hero/cart", h: 290, cx: 930, y: 84 },
    { s: "hero/hut-workshop", h: 250, cx: 752, y: 66 },
  ],
  bulgaria: [
    { s: "hero/fountain", h: 330, cx: 940, y: 80 },
    { s: "hero/stall", h: 220, cx: 736, y: 58 },
  ],
  northMacedonia: [
    { s: "hero/canoe", h: 250, cx: 940, y: 84 },
    { s: "hero/bench", h: 190, cx: 742, y: 62 },
  ],
};

/**
 * 物が枠から切れない内側の広さ。**ここを外れたら焼かずに落ちる**
 *
 * 右の端は 1144（56px の余白）。上は 566——**海にかぶるのは正しい**
 * （手前に立っている物は、遠くの水平線を隠す）が、枠で切れるのは違う。
 */
const FRAME = { left: 612, right: 1144, bottom: 56, top: 566 };


/**
 * 呼び名を1〜2行に割る。**行の折れ方は機械に任せない**
 * （`docs/island-standards.md` §16。`text-wrap: balance` は行の長さを均すだけで、
 * どこで切るかは選ばない）。`wrap` が無ければ1行。
 */
export function lines(label, wrap) {
  if (!wrap) return [label];
  const cs = [...label];
  return [cs.slice(0, wrap).join("").trim(), cs.slice(wrap).join("").trim()].filter(Boolean);
}

/** いちばん長い行の字数で、札の字の大きさを決める。相手の画面では 1/4 に縮む */
export function labelSize(ls) {
  const n = Math.max(...ls.map((l) => [...l].length));
  if (n <= 2) return 110;
  if (n <= 3) return 102;
  if (n <= 4) return 92;
  if (n <= 5) return 84;
  return 76;
}

/**
 * 焼いた woff2 が、その字を持っているか。
 *
 * **持っていないと豆腐で焼ける。** 絵としては出るので、
 * ここで数えないと「焼けた」と言ってしまう。
 */
export function missingGlyphs(label, fontsCss) {
  const ranges = [];
  for (const m of fontsCss.matchAll(/unicode-range:\s*([^;]+);/g)) {
    for (const part of m[1].split(",")) {
      const t = part.trim();
      const one = /^U\+([0-9A-Fa-f]+)$/.exec(t);
      const two = /^U\+([0-9A-Fa-f]+)-([0-9A-Fa-f]+)$/.exec(t);
      if (one) ranges.push([parseInt(one[1], 16), parseInt(one[1], 16)]);
      else if (two) ranges.push([parseInt(two[1], 16), parseInt(two[2], 16)]);
    }
  }
  const miss = [];
  for (const ch of label) {
    const c = ch.codePointAt(0);
    if (!ranges.some(([a, b]) => c >= a && c <= b)) miss.push(ch);
  }
  return miss;
}

/**
 * 枠から切れる物を探す。**切れた物は「置いた」のに写っていない。**
 *
 * 絵としては出るので、見張りでは捕まらない（`og:image` は在るし、1200×630 もある）。
 * 焼く前にここで数えて、1つでも外れていたら絵を1枚も出さずに落ちる。
 *
 * @returns {string[]} 外れたものの説明。空なら全部おさまっている
 */
export function clipped(cast = CAST, frame = FRAME, sizes = SIZES) {
  const out = [];
  for (const [k, items] of Object.entries(cast)) {
    for (const c of items) {
      const b = box(c, sizes);
      if (!b) { out.push(`${k}/${c.s}: 寸法が sprites.json に無い（大きさが決まらないので置けない）`); continue; }
      if (b.left < frame.left) out.push(`${k}/${c.s}: 左へ ${frame.left - b.left}px はみ出す`);
      if (b.left + b.w > frame.right) out.push(`${k}/${c.s}: 右へ ${b.left + b.w - frame.right}px はみ出す`);
      if (c.y < frame.bottom) out.push(`${k}/${c.s}: 下へ ${frame.bottom - c.y}px はみ出す`);
      if (c.y + b.h > frame.top) out.push(`${k}/${c.s}: 上へ ${c.y + b.h - frame.top}px はみ出す（背 ${b.h}px）`);
    }
  }
  return out;
}

/**
 * **情景で見せる札**（表紙と「あやとのこと」。`docs/adr/0120`）。物を3つ置く札とは組みかたが違う。
 *
 * Google の画像検索と検索結果の小さい絵は、**まん中だけを 4:3 か正方形に切って**縦 150px 前後で出す。
 * 2026-12-23 まで表紙の札は島の引き（家が 1/60 の大きさ）で、縮むと何の絵か分からなかった。
 * だから、名前と一言は `SQUARE`（まん中の正方形）、本人は `SAFE`（まん中 4:3）の中に、縮んでも読める大きさで置く。
 *
 * **場所・日付・本数は焼かない。** 旅が進んでも本当のことだけ（`docs/island-design.md` 8章の決めごと1）。
 * - `bg` は `site/public` の下の絵。`at` は [左, 上, 幅]（1200×630 の枠の px）
 * - `line` は名前の下に添える一言。`person` は手前に立つ本人（[左, 上, 幅]）。
 *   `dim` は後ろの街を冬の宵の色に沈める（細かい家が、手前の名前と本人に競り勝たないように）
 */
const SAFE = { left: 180, right: 1020 };
const SQUARE = { left: 285, right: 915 };
const SCENE = {
  home: {
    bg: "game/poster/balkans-wide.webp", at: [-1090, -330, 2975],
    mark: [292, 78, 440], line: "世界を旅して、毎晩生配信", plate: [292, 354, 440],
    person: ["characters/ayato.webp", 706, 88, 312], dim: true,
  },
  about: {
    bg: "characters/ayato-clay.webp", at: [0, -30, 1200],
    mark: [292, 24, 224], line: CARDS.about.label, plate: [292, 462, 372],
  },
};

/** 情景の札が、小さく切られても名前と本人を失わないか。外れたら焼かずに落ちる */
export function unsafe(scenes = SCENE, safe = SAFE, square = SQUARE) {
  const out = [];
  for (const [k, c] of Object.entries(scenes)) {
    for (const [what, l, w] of [["看板", c.mark[0], c.mark[2]], ["一言", c.plate[0], c.plate[2]],
      ...(c.person ? [["本人", c.person[1], c.person[3]]] : [])]) {
      const r = what === "本人" ? safe : square;
      if (l < r.left || l + w > r.right) out.push(`${k}/${what}: まん中（${r.left}〜${r.right}）を外れる（${l}〜${l + w}）`);
    }
  }
  return out;
}

function sceneHtml(c, cssHref) {
  const size = Math.floor((c.plate[2] - 56) / [...c.line].length);
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="stylesheet" href="${cssHref}">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:1200px;height:630px;overflow:hidden}
  body{position:relative;font-family:"Maru Island",system-ui,sans-serif}
  img{position:absolute;display:block}
  /* 冬の宵。雪の白を青く沈めると、家の窓と手前の2つが光って見える */
  .dusk{position:absolute;inset:0;mix-blend-mode:multiply;background:linear-gradient(180deg,#4a68c8 0%,#7f9cf0 52%,#a9b8ff 100%)}
  .mark{filter:drop-shadow(0 8px 5px rgba(32,40,60,.45))}
  .person{filter:drop-shadow(0 0 5px #fff) drop-shadow(0 0 3px #fff) drop-shadow(0 10px 7px rgba(32,40,60,.45))}
  .plate{
    position:absolute;text-align:center;padding:16px 0 20px;white-space:nowrap;
    background:linear-gradient(180deg,#fffbe8 0%,#fdf1cf 100%);
    border:6px solid #f2b054;border-radius:26px;box-shadow:0 9px 5px rgba(32,40,60,.38);
    font-weight:900;color:#5b3f15;line-height:1.15;
  }
</style></head><body>
<img src="/${c.bg}" alt="" style="left:${c.at[0]}px;top:${c.at[1]}px;width:${c.at[2]}px${c.dim ? ";filter:blur(1.2px) saturate(1.5) contrast(1.08)" : ""}">
${c.dim ? `<div class="dusk"></div>` : ""}
${c.person ? `<img class="person" src="/${c.person[0]}" alt="" style="left:${c.person[1]}px;top:${c.person[2]}px;width:${c.person[3]}px">` : ""}
<img class="mark" src="/logos/ayato-island-mark.webp" alt="" style="left:${c.mark[0]}px;top:${c.mark[1]}px;width:${c.mark[2]}px">
<div class="plate" style="left:${c.plate[0]}px;top:${c.plate[1]}px;width:${c.plate[2]}px;font-size:${size}px">${c.line}</div>
</body></html>`;
}

/** 1枚ぶんの HTML。地・島の看板・呼び名の札・その区画の物の4つしか置かない */
function cardHtml(key, card, cssHref) {
  const prop = (c, cls) => {
    const b = box(c);
    return `<img class="${cls}" src="/sprites/${c.s}.webp" style="width:${b.w}px;left:${b.left}px;bottom:${c.y}px">`;
  };
  const ls = lines(card.label, card.wrap);
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="stylesheet" href="${cssHref}">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:1200px;height:630px;overflow:hidden}
  body{
    position:relative;
    font-family:"Maru Island",system-ui,sans-serif;
    /* 地は描いた島の1枚（sprite_art.py の og1。沖・砂浜・空いた芝）。焼くときだけ使い、配らない */
    background:url(/__stage.jpg) center/cover;
  }
  .mark{position:absolute;left:64px;top:36px;width:236px;filter:drop-shadow(2px 7px 3px rgba(32,54,70,.34))}
  /* 呼び名の札。押せるものではないので厚みは付けない。落ち影だけ（3章の3） */
  .plate{
    position:absolute;left:64px;bottom:120px;
    padding:24px 40px 30px;
    background:linear-gradient(180deg,#fffbe8 0%,#fdf1cf 100%);
    border:7px solid #f2b054;border-radius:34px;
    box-shadow:3px 13px 3px rgba(40,54,26,.40);
  }
  .plate b{
    display:block;font-weight:900;color:#5b3f15;
    font-size:${labelSize(ls)}px;line-height:1.14;white-space:nowrap;letter-spacing:.01em;
  }
  .prop{position:absolute;filter:drop-shadow(0 10px 6px rgba(40,70,26,.34))}
</style></head><body>
${(CAST[key] || []).map((c) => prop(c, "prop")).join("\n")}
<img class="mark" src="/logos/ayato-island-mark.webp" alt="">
<div class="plate">${ls.map((l) => `<b>${l}</b>`).join("")}</div>
</body></html>`;
}

/** `site/public` と、組み立てた HTML を1つの置き場として配る */
function serve(pub, pages, cssText) {
  const TYPES = { ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".css": "text/css" };
  const srv = createServer((req, res) => {
    const path = decodeURIComponent(req.url.split("?")[0]);
    if (pages[path]) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(pages[path]);
    }
    if (path === "/__fonts.css") {
      res.writeHead(200, { "content-type": "text/css; charset=utf-8" });
      return res.end(cssText);
    }
    const f = path === "/__stage.jpg" ? STAGE : join(pub, path);
    if ((f !== STAGE && !f.startsWith(pub)) || !existsSync(f)) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" });
    res.end(readFileSync(f));
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok(srv)));
}

async function main() {
  const pub = repoPath("site/public");
  const out = fromRoot(process.env.OUT || "site/public/og");
  const only = (process.env.ONLY || "").split(",").filter(Boolean);
  const keys = Object.keys(CARDS).filter((k) => CARDS[k].made !== false && (!only.length || only.includes(k)));

  if (!keys.length) {
    console.log("::error::焼く札が1枚もありません（ogCards.json が読めていない）");
    return 2;
  }
  const noCast = keys.filter((k) => !CAST[k] && !SCENE[k]);
  const props = keys.filter((k) => !SCENE[k]);
  if (noCast.length) {
    console.log(`::error::置く物の決まっていない札: ${noCast.join(" ")}（CAST に足す）`);
    return 2;
  }

  // 字が焼いた束に入っているか。入っていなければ豆腐で焼ける
  const cssText = readFileSync(repoPath("site/app/css/fonts.css"), "utf8");
  const bad = keys
    .map((k) => [k, missingGlyphs(SCENE[k]?.line ?? CARDS[k].label, cssText)])
    .filter(([, m]) => m.length);
  if (bad.length) {
    for (const [k, m] of bad) console.log(`::error::${k}: 焼いた字に無い文字 ${m.join("")}（tools/fonts/subset.py を回す）`);
    return 2;
  }

  // 置く物が本当に在るか。無い絵は空で写る
  const cut = [
    ...clipped(Object.fromEntries(props.map((k) => [k, CAST[k]]))),
    ...unsafe(Object.fromEntries(keys.filter((k) => SCENE[k]).map((k) => [k, SCENE[k]]))),
  ];
  if (cut.length) {
    for (const c of cut) console.log(`::error::枠から切れる ${c}`);
    return 2;
  }

  const lost = existsSync(STAGE) ? [] : ["札の背景: tools/sprites/og-stage.jpg"];
  for (const k of props) for (const c of CAST[k]) {
    if (!existsSync(join(pub, "sprites", `${c.s}.webp`))) lost.push(`${k}: ${c.s}`);
  }
  for (const k of keys) for (const f of SCENE[k] ? [SCENE[k].bg, SCENE[k].person?.[0]].filter(Boolean) : []) {
    if (!existsSync(join(pub, f))) lost.push(`${k}: ${f}`);
  }
  if (lost.length) {
    for (const l of lost) console.log(`::error::置く絵が無い ${l}`);
    return 2;
  }

  const pages = {};
  for (const k of keys) pages[`/${k}.html`] = SCENE[k] ? sceneHtml(SCENE[k], "/__fonts.css") : cardHtml(k, CARDS[k], "/__fonts.css");
  const srv = await serve(pub, pages, cssText);
  const port = srv.address().port;

  mkdirSync(out, { recursive: true });
  const shots = mkdtempSync(join(tmpdir(), "ogcards-"));
  const chrome = process.env.CHROME || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  const b = await chromium.launch(existsSync(chrome) ? { executablePath: chrome } : {});
  const ctx = await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  const made = [];
  for (const k of keys) {
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${port}/${k}.html`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const big = join(shots, `${k}.png`);
    await page.screenshot({ path: big });
    await page.close();
    made.push([k, big, join(out, CARDS[k].file.replace(/^\/og\//, ""))]);
  }
  await b.close();
  srv.close();

  // 2400×1260 → 1200×630。縮めて、色を 256 に畳んでから置く
  //
  // 畳むのは置き場のため（1枚 346KB → 87KB。17枚で 5.9MB → 1.5MB）。
  // 絵はどれも平らな面と緩い階調なので、誤差拡散つきの 256 色で見分けがつかない
  // （並べて比べた）。情景の札（`SCENE`）は階調が多く 256 色では縞が出るので、JPEG で置く。
  const py = made.map(([, big, dest]) => `shrink(${JSON.stringify(big)},${JSON.stringify(dest)})`).join("\n");
  execFileSync("python3", ["-I", "-c",
    "from PIL import Image\n" +
    "def shrink(a,b):\n" +
    "    im=Image.open(a).convert('RGB').resize((1200,630),Image.LANCZOS)\n" +
    "    if b.endswith('.jpg'): im.save(b,quality=88,optimize=True,progressive=True,subsampling=0); return\n" +
    "    im.quantize(colors=256,method=Image.MEDIANCUT,dither=Image.FLOYDSTEINBERG).save(b,optimize=True)\n" +
    py]);
  rmSync(shots, { recursive: true, force: true });

  for (const [k, , dest] of made) console.log(`${k}: ${dest}`);
  console.log(`焼いた札 ${made.length}枚 / 置き場 ${out}`);
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(await main());
