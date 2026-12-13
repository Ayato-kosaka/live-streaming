/**
 * **遊び方の面（`/play`）の画面の写し11枚を、書き出しから撮り直す。**（G-142）
 *
 *   tools/build.sh 4321 && (cd site/.next-4321 && python3 -m http.server 4321 &)
 *   SPORT=4321 node tools/game/playshots.mjs                 # 11枚ぜんぶ
 *   SPORT=4321 ONLY=walk,errand node tools/game/playshots.mjs  # 選んだ場面だけ
 *
 * 見本の口（`?gamemock=pet,levels,rich,nochar`。ペット1匹・趣味レベル4・コイン多め・あやとの姿）で島に降り、場面ごとに
 * 遊び場へ歩いて板を開き、390×844 の画面を 2 倍で撮って幅 600 に縮め、webp（質 `QUALITY`）で
 * `site/public/play/shot/<場面>.webp` に書く。寸法は `site/app/play/Stand.tsx` の `SHOT` と同じ。
 * 書き終えたら、場面ごとと合計の重さ（前 → 後）を出す。ページのエラーが1つでもあれば終了コード 1。
 *
 * ## いつ撮り直すか
 *
 * 道・建物の絵・板の形・遊びの名前を変えたら撮り直す。2026-12-10、道を石畳にし「おつかい鶏」を「野鳥」に
 * 改めたあとも、写しだけが黄色い道と古い名前のまま残り、本文と食い違った（`docs/island-misses.md` #363）。
 * 写しは撮る道具が無く手で撮っていたので、ここで1行にした。
 *
 * ## 場面
 *
 * 本文の章（`site/app/play/page.tsx` の `CHAPTERS`）と同じ鍵。板の名前は画面の字で探す
 * （`site/components/game/words.ts` の `NAMES`・`HOBBY_TILE`。名前を変えたらここも直す）。
 */
import { mkdirSync, readFileSync, existsSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { loadPlaywright, mainRoot, repoPath } from "../sprites/repo.mjs";

const SPORT = process.env.SPORT || "4321";
const BASE = process.env.BASE || `http://127.0.0.1:${SPORT}`;
/* `nochar`: あやとの決まった姿で歩く（写しに視聴者さんのキャラクターを「自分」として載せない。G-28 で
   着せ替え・ペットはキャラクターの有無で分けないので、板は持っている人と同じに写る） */
const MOCK = "pet,levels,rich,nochar";
/** 撮る画面（CSS px）と倍率。縮めた先は `Stand.tsx` の `SHOT` */
const VIEW = { width: 390, height: 844 };
const DSF = 2;
const OUT_W = 600;
const OUT_H = 1298;
/** webp の質。本文の横に 220〜240px で出す写しなので、軽さを取る（前の手撮りの写しと同じ重さの帯） */
const QUALITY = 70;
const OUT = repoPath("site", "public", "play", "shot");

/** sharp は site の依存。worktree に無ければ本体の clone から借りる（playwright-core と同じ。`repo.mjs`） */
function loadSharp() {
  for (const base of [repoPath("site") + "/", join(mainRoot(), "site") + "/"]) {
    try {
      return createRequire(base)("sharp");
    } catch {
      /* 次へ */
    }
  }
  throw new Error("playshots: sharp が見つかりません（site で npm ci を1回通す）");
}

/** メニューのタイル（`HOBBY_TILE`・`NAMES.quest`） */
const TILE = { cook: "クッキング", pet: "ペット", build: "建築観察" };

/** 場面ごとの手順。どれも島に降りた直後から始める */
const SCENES = {
  /** はじめかた: かまど広場の前に立ち、上の案内と右下の決めるボタンが見えている */
  start: async (p) => {
    await walkNear(p, "kitchen");
  },
  /** 島を歩く: 案内の「行き方」を押し、足あとと「自動で歩く」が出ている */
  walk: async (p) => {
    await p.getByRole("button", { name: "行き方", exact: true }).first().click();
    await p.getByText("自動で歩く").first().waitFor();
    await p.waitForTimeout(1200);
  },
  /** 時計のメニュー */
  menu: async (p) => {
    await openMenu(p);
  },
  /** 野鳥冒険: 巣箱の前（戸口まで行くと巣箱の柵に重なるので、少し下がる） */
  errand: async (p) => {
    await walkNear(p, "errand");
    await stick(p, 0, 1, 700);
    await arrive(p, "errand");
  },
  farm: async (p) => {
    await walkNear(p, "farm");
    await arrive(p, "farm");
  },
  cook: async (p) => {
    await walkNear(p, "kitchen");
    await arrive(p, "kitchen");
  },
  /** 習熟度: クッキングのレベルと、レベルで増えるもの */
  level: async (p) => {
    await openTile(p, TILE.cook);
    await tab(p, "習熟度");
  },
  /** ペット: 連れている子と、ご飯 */
  pet: async (p) => {
    await openTile(p, TILE.pet);
    await tab(p, "ご飯");
  },
  /** 名所と島クエスト: 建築観察 */
  build: async (p) => {
    await openTile(p, TILE.build);
  },
  /** 売店: 売る */
  store: async (p) => {
    await walkNear(p, "store");
    await arrive(p, "store");
    await tab(p, "売る");
  },
  wear: async (p) => {
    await walkNear(p, "wardrobe");
    await arrive(p, "wardrobe");
  },
};

async function closeTalk(p) {
  if (await p.$(".gi-frame[data-talk]")) {
    await p.getByText("とじる").first().click();
    await p.waitForTimeout(600);
  }
}

/** 遊び場の手前まで歩かせ、止まるまで待つ（着いたことにはしない。板は `arrive` で開く） */
async function walkNear(p, id) {
  await p.evaluate((x) => window.__gameScene.walkTo(x, false), id);
  let last = "";
  let still = 0;
  for (let i = 0; i < 80 && still < 4; i++) {
    await p.waitForTimeout(250);
    const w = await p.evaluate(() => {
      const v = window.__gameScene.where();
      return v ? `${Math.round(v.x)},${Math.round(v.y)}` : "";
    });
    still = w === last ? still + 1 : 0;
    last = w;
  }
  await closeTalk(p);
}

/** ジョイスティックを (dx, dy) の向きに ms だけ倒す */
async function stick(p, dx, dy, ms) {
  const b = await (await p.$(".gi-stick")).boundingBox();
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  await p.mouse.move(cx, cy);
  await p.mouse.down();
  await p.mouse.move(cx + dx * 40, cy + dy * 40, { steps: 4 });
  await p.waitForTimeout(ms);
  await p.mouse.up();
  await p.waitForTimeout(600);
}

async function arrive(p, id) {
  await p.evaluate((x) => window.__gameScene.arrive(x), id);
  await p.waitForTimeout(400);
}

async function openMenu(p) {
  await p.getByRole("button", { name: "メニュー" }).click();
  await p.locator(".gm-tile").first().waitFor();
}

async function openTile(p, name) {
  await openMenu(p);
  await p.locator(".gm-tile", { hasText: name }).first().click();
  await p.waitForTimeout(400);
}

async function tab(p, name) {
  await p.locator("[role=dialog]").getByText(name, { exact: true }).first().click();
  await p.waitForTimeout(400);
}

async function land(p) {
  await p.goto(`${BASE}/?gamemock=${MOCK}`, { waitUntil: "networkidle" });
  await p.waitForSelector(".gi-walk", { timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.click(".gi-walk");
  await p.waitForFunction(() => window.__gameScene?.where()?.mode === "near", null, { timeout: 60000 });
  /* 近景の細かい板と絵が届くまで */
  await p.waitForTimeout(3500);
  await closeTalk(p);
}

const only = (process.env.ONLY || "").split(",").filter(Boolean);
const ids = only.length ? only : Object.keys(SCENES);
for (const id of ids) if (!SCENES[id]) throw new Error(`playshots: 知らない場面 ${id}（${Object.keys(SCENES).join("・")}）`);

const sharp = loadSharp();
const { chromium } = loadPlaywright();
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
let bad = 0;
let before = 0;
let after = 0;
for (const id of ids) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DSF, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e).split("\n")[0]));
  try {
    await land(p);
    await SCENES[id](p);
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(1200);
    const png = await p.screenshot({ type: "png" });
    const webp = await sharp(png).resize(OUT_W, OUT_H, { fit: "fill", kernel: "lanczos3" }).webp({ quality: QUALITY }).toBuffer();
    const file = join(OUT, `${id}.webp`);
    const was = existsSync(file) ? statSync(file).size : 0;
    writeFileSync(file, webp);
    before += was;
    after += webp.length;
    console.log(`  ok  ${id}.webp ${(was / 1024).toFixed(1)} → ${(webp.length / 1024).toFixed(1)}KB${errors.length ? `  ⚠ ${errors.join(" / ")}` : ""}`);
    if (errors.length) bad++;
  } catch (e) {
    console.error(`::error::${id}: 撮れませんでした ${String(e).split("\n")[0]} ${errors.join(" / ")}`);
    bad++;
  }
  await ctx.close();
}
await browser.close();
console.log(`合計 ${(before / 1024).toFixed(1)} → ${(after / 1024).toFixed(1)}KB（${ids.length}枚）`);
if (bad) {
  console.error(`撮れなかった・エラーのあった場面 ${bad}`);
  process.exit(1);
}
