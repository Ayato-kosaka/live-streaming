/**
 * 島のゲーム機能の**オーナーの言葉の確かめ**（2026-12-08 22:35 の16点と、2026-12-09 に足された指摘）。
 * オーナーが言ったことを1行ずつ、ビルドの出力の上で測って、表（JSON と Markdown）にする。
 *
 *   SPORT=4481 node tools/sprites/gamecheck-owner.mjs
 *   SPORT=4481 OUT=/path/to/dir node tools/sprites/gamecheck-owner.mjs        # 表と画の置き場
 *   SPORT=4481 ONLY=help,quest node tools/sprites/gamecheck-owner.mjs         # 一部だけ（下の LINES の id）
 *   SPORT=4481 MARK_JSON='{"spots":{"farm":"field"}}' node tools/sprites/gamecheck-owner.mjs   # 印の名前を差し替える
 *
 * ビルドの出力（`tools/build.sh <ポート>`）を `python3 -m http.server <別のポート> --bind 127.0.0.1` で配ってから回す。
 * 開発サーバーは使わない。長いログは出さない（表と、落ちた行のメモだけ）。
 * `?gamemock=1`（口の見本）で、390×844（指で触る）と 1280×800（マウス）の2つの枠を開く。
 *
 * ## 結果の4つ
 *
 * - **通る** … オーナーの言葉どおり
 * - **落ちる** … 入っているのに、言葉どおりでない（終了コード 1）
 * - **未実装** … その機能の印（DOM の印・`__gameScene` / `__gameCam` の口・遊び場の鍵）がまだ無い。
 *   並行の包みが入れたら、同じ道具のまま通る行になる。落とさない（終了コード 0 のまま）
 * - **一部** … 測れるところは通ったが、測る口が無いところが残る
 *
 * ## 印の名前は、上の `MARK` 1か所
 *
 * 並行の包みが入れる印（遊び場の鍵・パネルの class・確かめの口の名前）は、包みの報告に合わせて `MARK` を直すか、
 * `MARK_JSON` で差し替える。測りかたは変えずに済むよう、印は全部ここから引く。
 */

import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { repoRoot } from "./repo.mjs";

/* site/content/game.ts を型を取り除いて読むときの「ESM として読み直した」の知らせを出さない（表だけを出す） */
process.removeAllListeners("warning");
const ROOT = repoRoot();
/*
 * playwright-core は箱にあるものを使う（版を上げない・install しない）。worktree には node_modules が無いので、
 * 本体の clone（git の共通の置き場の親）の `tools/sprites` も見る。場所は直に書かない（`rootcheck.mjs`）
 */
function loadPw() {
  const bases = [join(ROOT, "tools", "sprites") + "/"];
  try {
    const common = execFileSync("git", ["rev-parse", "--git-common-dir"], { cwd: ROOT, encoding: "utf8" }).trim();
    bases.unshift(join(resolve(ROOT, common), "..", "tools", "sprites") + "/");
  } catch {
    /* git の外。上の1か所だけ */
  }
  for (const base of bases) {
    try {
      return createRequire(base)("playwright-core");
    } catch {
      /* 次の置き場 */
    }
  }
  throw new Error("playwright-core が見つからない");
}
const { chromium } = loadPw();
const SPORT = process.env.SPORT || "4481";
const BASE = `http://127.0.0.1:${SPORT}`;
const OUT = process.env.OUT || join(tmpdir(), "gamecheck-owner");
const SHOTS = join(OUT, "shots");
mkdirSync(SHOTS, { recursive: true });
const CHROME = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";

/* ------------------------------------------------------------ 印（並行の包みの報告に合わせて直す所） */

const MARK_BASE = {
  frame: ".gi-frame",
  walk: ".gi-walk",
  watch: ".gm-watch",
  menuPanel: ".gm-panel",
  tile: ".gm-tile",
  /** 施設のパネル（`Help.tsx` の Panel・`ui.tsx` の Sheet） */
  panel: 'section[role="dialog"]',
  help: ".gp-q",
  tip: ".gp-tip",
  /** 「？」の外を押すときに押す所（吹き出しの外で、押しても何も起きない所） */
  helpOutside: "h2, .gm-me",
  close: ".g-close",
  stick: ".gi-stick",
  surface: ".gi-surface",
  band: ".play-band p",
  /** 料理図鑑の格子。建設の一覧がこの格子を使っていなければ、建設の図鑑はまだ入っていない（未実装） */
  bookGrid: "ul.g-book",
  /** 歩く段の全画面の印（島の枠の属性）。無ければ全画面はまだ入っていない（未実装） */
  fullAttr: "data-full",
  tierRow: ".gp-tier-row",
  wearSlot: ".g-wear-slot, h3",
  petItem: ".g-pet",
  petAsk: ".g-ask",
  /** HUD の絵のボタン（中の絵） */
  walkArt: ".gi-walk",
  watchArt: ".gm-watch",
  /** 遊び場の鍵（`__gameScene.arrive(id)` で開く） */
  spots: {
    kitchen: "kitchen",
    market: "market",
    recipe: "recipe",
    errand: "errand",
    wardrobe: "wardrobe",
    petshop: "petshop",
    farm: "farm",
    store: "store",
  },
  /** メニューのタイル */
  tiles: { bag: "bag", book: "book", quest: "island" },
  /** 施設の前に立つ人（会話の鍵 → 札の名前と、立つ施設の遊び場の鍵） */
  keepers: {
    "npc-fred": { name: "フレッド", at: "recipe" },
    "npc-nextlevel": { name: "ネクストレベルニキ", at: "store" },
  },
  /** ほかの人（モックで動く）を返す口の候補。`[{ x, y }]` を返すもの */
  othersHooks: ["__gameCam.others", "__gameScene.others", "__gameCam.players", "__gameScene.players"],
  /** 連れているペットの足元を返す口の候補。`{ x, y }` を返すもの */
  petHooks: ["__gameCam.pet", "__gameScene.pet"],
  /** 管理の定数の面 */
  adminPath: "/me/game-rules.html",
  adminLink: 'a[href*="game-rules"]',
  adminBody: ".r4, table, input, select, textarea",
  /** 使う人が「？」と思う言い方（decisions2 0-4・1-9） */
  badWords: ["持たせる", "つながる", "予定地"],
};
function merge(a, b) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b ?? {})) o[k] = v && typeof v === "object" && !Array.isArray(v) && typeof a[k] === "object" ? merge(a[k], v) : v;
  return o;
}
const MARK = merge(MARK_BASE, process.env.MARK_JSON ? JSON.parse(process.env.MARK_JSON) : {});
const PANEL = MARK.panel;

/* ------------------------------------------------------------ オーナーの言葉（表の行） */

const LINES = [
  ["help", "「？」が各パネルとメニューに在り、開いて閉じる"],
  ["quest", "建設が図鑑の並び（料理図鑑と同じ格子）で、建つ前は配信のリンク・国・日付が無い"],
  ["depth", "物の前後（足元の線）が合っている"],
  ["wardrobe", "着せ替えの家が島に在り、メニューに「持たせる」が無い"],
  ["market", "市場の説明が「ほかの人が売りに出したものを買える・自分のものを売れるお店」で、「つながる」が無い"],
  ["errandnum", "おつかいのパネルに業務の数字（素材の数・コインの幅）が無い"],
  ["recipe", "レシピ屋に熟練（★まで作ると次が並ぶ）の一文がある"],
  ["jewel", "はじめのジュエルが案内で使い切られる"],
  ["fullscreen", "歩く段で全画面・ページのスクロール 0（ジョイスティックを動かしてもページが動かない）"],
  ["farscroll", "全景では縦スクロールできる"],
  ["icons", "アイコン（島を歩く・メニュー）が絵のボタン"],
  ["center", "近景で降り立つと自分が画面の中央 ±10%"],
  ["errandart", "おつかいの小・中・大が違う絵で、出かけている演出がある"],
  ["petshop", "ペット屋がある"],
  ["wearslots", "着せ替えが2枠（手に持つもの・いっしょに歩く子）"],
  ["petfollow", "ペットがついて歩く"],
  ["farm", "畑のパネルがある"],
  ["veg", "野菜が1つにまとまらず、分かれている"],
  ["admin", "管理の定数の面がオーナー以外で何も出さない・/play からオーナーだけにリンク"],
  ["npc", "NPC（フレッドとネクストレベルニキ）が施設の前にいて話せる"],
  ["others", "ほかの人がモックで動いて見える"],
  ["errors", "ページの例外 0"],
  ["overflow", "はみ出し 0"],
  ["empty", "空の枠 0（中身の無い枠・壊れた絵）"],
];
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const on = (k) => !ONLY || ONLY.has(k);

const FRAMES = [
  { key: "390", name: "390×844", W: 390, H: 844, touch: true },
  { key: "1280", name: "1280×800", W: 1280, H: 800, touch: false },
];

/** id → 枠 → { result, evidence } */
const table = new Map(LINES.map(([id]) => [id, {}]));
let bad = 0;
function row(id, frame, result, evidence) {
  const t = table.get(id);
  if (!t) throw new Error(`知らない行 ${id}`);
  t[frame] = { result, evidence: String(evidence ?? "").slice(0, 400) };
}
const PASS = "通る";
const FAIL = "落ちる";
const TODO = "未実装";
const PART = "一部";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 枠ごとの、ページの例外・はみ出し・空の枠の控え */
const ERR = { 390: [], 1280: [] };
const OVER = { 390: [], 1280: [] };
const EMPTY = { 390: [], 1280: [] };
const SEEN_PANELS = { 390: [], 1280: [] };

/* ------------------------------------------------------------ 起こす・開く・閉じる */

async function boot(browser, f, path = "/?gamemock=1") {
  const ctx = await browser.newContext({ viewport: { width: f.W, height: f.H }, deviceScaleFactor: 1, hasTouch: f.touch, isMobile: f.touch });
  /* はじめての人として開く（前の回の案内・見た印を持ち越さない）。開き直したときは消さない */
  await ctx.addInitScript(() => {
    try {
      if (!sessionStorage.getItem("__owner_check")) {
        localStorage.clear();
        sessionStorage.setItem("__owner_check", "1");
      }
    } catch {
      /* 覚えられない端末 */
    }
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => ERR[f.key].push(String(e).split("\n")[0].slice(0, 160)));
  await page.goto(`${BASE}${path}`, { waitUntil: "load" });
  return { ctx, page };
}

/** 時計を押して遊ぶ層を起こし、描き手と持ち物が来るまで待つ。メニューは閉じて返す */
async function wake(page) {
  const clicked = await page.click(MARK.watch, { timeout: 8000 }).then(
    () => true,
    () => false,
  );
  if (!clicked) await page.click(MARK.surface, { position: { x: 40, y: 200 } }).catch(() => {});
  await page.waitForFunction(() => !!window.__gameScene?.where() && !!window.__gameMock?.state(), null, { timeout: 45000 });
  await page.waitForSelector(".gi-play[data-ready]", { timeout: 30000 }).catch(() => {});
  await sleep(300);
  if (await page.$(MARK.menuPanel)) {
    await page.keyboard.press("Escape");
    await sleep(250);
  }
}

const panelOpen = (page) => page.evaluate((s) => !!document.querySelector(s), PANEL);
const panelText = (page) => page.evaluate((s) => document.querySelector(s)?.innerText ?? "", PANEL);
const panelTitle = (page) => page.evaluate((s) => document.querySelector(s)?.getAttribute("aria-label") ?? "", PANEL);

async function closePanel(page) {
  for (let i = 0; i < 3 && (await panelOpen(page)); i++) {
    await page.keyboard.press("Escape");
    await sleep(250);
    if (await panelOpen(page)) await page.click(`${PANEL} ${MARK.close}`, { timeout: 1500 }).catch(() => {});
    await sleep(200);
  }
  if (await page.$(MARK.menuPanel)) {
    await page.keyboard.press("Escape");
    await sleep(200);
  }
}

async function openMenu(page) {
  if (!(await page.$(MARK.menuPanel))) await page.click(MARK.watch, { timeout: 5000 });
  await page.waitForSelector(MARK.menuPanel, { timeout: 5000 });
  await sleep(200);
}

/** メニューのタイルか遊び場の鍵でパネルを開く。開いたら true */
async function openBy(page, how) {
  await closePanel(page);
  if (how.tile) {
    await openMenu(page);
    const sel = `${MARK.tile}[data-tile="${how.tile}"]`;
    if (!(await page.$(sel))) {
      await closePanel(page);
      return false;
    }
    await page.click(sel);
  } else {
    const has = await page.evaluate((id) => (window.__gameScene.spots?.() ?? []).some((s) => s.id === id) || !!window.__gameCam?.place?.(id), how.spot);
    if (!has) return false;
    await page.evaluate((id) => window.__gameScene.arrive?.(id), how.spot);
  }
  return page.waitForSelector(PANEL, { timeout: 6000 }).then(
    () => sleep(350).then(() => true),
    () => false,
  );
}

/** 「？」: 押すと出る・もう一度押すと消える・Esc で吹き出しだけ消える・外を押すと消える */
async function checkHelpIn(page, root) {
  const q = `${root} ${MARK.help}`;
  if (!(await page.$(q))) return { has: false };
  const tipText = () =>
    page.evaluate(
      ([r, t]) => {
        const el = document.querySelector(`${r} ${t}`);
        if (!el || el.hidden || el.closest("[hidden]")) return "";
        const b = el.getBoundingClientRect();
        return b.height > 0 && getComputedStyle(el).visibility !== "hidden" ? el.innerText.trim() : "";
      },
      [root, MARK.tip],
    );
  await page.click(q);
  await sleep(200);
  const t1 = await tipText();
  await page.click(q);
  await sleep(200);
  const t2 = await tipText();
  await page.click(q);
  await sleep(200);
  await page.keyboard.press("Escape");
  await sleep(200);
  const t3 = await tipText();
  const keep = !!(await page.$(root));
  let t4 = "skip";
  if (keep) {
    await page.click(q);
    await sleep(200);
    /* 外の点: 見出しの字の左はし → パネルの左下 → 左上の順に、吹き出しにも押せるものにも当たらない点 */
    const pt = await page.evaluate(
      ([r, o]) => {
        const rootEl = document.querySelector(r);
        if (!rootEl) return null;
        const R = rootEl.getBoundingClientRect();
        const h = rootEl.querySelector(`:is(${o})`)?.getBoundingClientRect();
        const cands = [h ? [h.left + 6, h.top + h.height / 2] : null, [R.left + 10, R.bottom - 10], [R.left + 10, R.top + 10]].filter(Boolean);
        for (const [x, y] of cands) {
          const e = document.elementFromPoint(x, y);
          if (e && rootEl.contains(e) && !e.closest(".gp-help, button, a, input, label, select")) return [x, y];
        }
        return null;
      },
      [root, MARK.helpOutside],
    );
    if (pt) {
      await page.mouse.click(pt[0], pt[1]);
      await sleep(200);
      t4 = await tipText();
    }
  }
  const ok = t1.length >= 10 && !t2 && !t3 && keep && !t4;
  return { has: true, ok, note: `出る${t1.length}字・押し直し${t2 ? "残る" : "消える"}・Esc${t3 ? "残る" : "消える"}${keep ? "" : "（パネルまで閉じた）"}・外${t4 === "skip" ? "未確認" : t4 ? "残る" : "消える"}` };
}

/** パネル1枚の、はみ出し・空の枠・壊れた絵を数える（控えに足す） */
async function audit(page, f, root, name) {
  const r = await page.evaluate((s) => {
    const rootEl = document.querySelector(s);
    if (!rootEl) return null;
    const R = rootEl.getBoundingClientRect();
    const W = innerWidth;
    const desc = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}「${(el.innerText || "").trim().slice(0, 12)}」`;
    const over = [];
    const empty = [];
    const broken = [];
    const scrollsX = (el) => {
      for (let p = el.parentElement; p && p !== rootEl; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === "auto" || ox === "scroll") return true;
      }
      return false;
    };
    for (const el of rootEl.querySelectorAll("*")) {
      if (el.closest("[hidden]")) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const b = el.getBoundingClientRect();
      if (b.width <= 1 || b.height <= 1) continue;
      if (el.matches(".g-sr, .sr-only")) continue;
      if (!scrollsX(el) && (b.left < Math.max(0, R.left) - 1.5 || b.right > Math.min(W, R.right) + 1.5)) over.push(desc(el));
      else if (el.childElementCount === 0 && (cs.overflowX === "hidden" || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1) over.push(`${desc(el)}（字が切れる）`);
      if (el.tagName === "IMG" && el.getAttribute("src") && el.complete && el.naturalWidth === 0) broken.push(el.getAttribute("src"));
      if (el.matches("li, button, .g-cell, .g-page, .g-row, .gp-quest")) {
        const txt = (el.innerText || "").trim();
        if (!txt && !el.querySelector("img, svg, canvas, picture") && !el.getAttribute("aria-label")) empty.push(desc(el));
      }
    }
    return { over, empty, broken, pageOver: document.documentElement.scrollWidth > innerWidth + 1 };
  }, root);
  if (!r) return;
  SEEN_PANELS[f.key].push(name);
  for (const o of r.over) OVER[f.key].push(`${name}: ${o}`);
  if (r.pageOver) OVER[f.key].push(`${name}: ページが横にはみ出す`);
  for (const e of r.empty) EMPTY[f.key].push(`${name}: ${e}`);
  for (const b of r.broken) EMPTY[f.key].push(`${name}: 壊れた絵 ${b}`);
}

const shot = (page, f, name) => page.screenshot({ path: join(SHOTS, `${f.key}-${name}.png`) }).catch(() => {});

/* ------------------------------------------------------------ 1. 「？」 */

const HELP_PANELS = [
  ["メニュー", null],
  ["持ち物", { tile: MARK.tiles.bag }],
  ["料理図鑑", { tile: MARK.tiles.book }],
  ["建設", { tile: MARK.tiles.quest }],
  ["かまど", { spot: MARK.spots.kitchen }],
  ["市場", { spot: MARK.spots.market }],
  ["レシピ屋", { spot: MARK.spots.recipe }],
  ["おつかい", { spot: MARK.spots.errand }],
  ["着せ替えの家", { spot: MARK.spots.wardrobe }],
  ["ペット屋", { spot: MARK.spots.petshop }, true],
  /* 畑は島の地図の上の菜園から開く（決定の記録 0066 段8。メニューのタイルは外した） */
  ["畑", { spot: MARK.spots.farm }, true],
];

async function checkHelp(page, f) {
  const notes = [];
  let fails = 0;
  let missingCore = 0;
  for (const [name, how, optional] of HELP_PANELS) {
    if (!how) {
      await openMenu(page);
      await audit(page, f, MARK.menuPanel, name);
      const h = await checkHelpIn(page, MARK.menuPanel);
      if (!h.has) fails++;
      else if (!h.ok) fails++;
      notes.push(`${name}: ${h.has ? h.note : "「？」が無い"}`);
      await closePanel(page);
      continue;
    }
    const opened = await openBy(page, how);
    if (!opened) {
      if (!optional) missingCore++;
      notes.push(`${name}: パネルが開かない${optional ? "（未実装）" : ""}`);
      continue;
    }
    await shot(page, f, `panel-${name}`);
    await audit(page, f, PANEL, name);
    const h = await checkHelpIn(page, PANEL);
    if (!h.has || !h.ok) fails++;
    notes.push(`${name}: ${h.has ? h.note : "「？」が無い"}`);
    await closePanel(page);
  }
  row("help", f.key, fails || missingCore ? FAIL : PASS, notes.join("／"));
}

/* ------------------------------------------------------------ 2. 建設は図鑑の並び・建つ前は配信の手がかりを出さない */

const COUNTRY = /ブルガリア|北マケドニア|マケドニア|ルーマニア|セルビア|ギリシャ|アルバニア|コソボ|モンテネグロ|ボスニア|クロアチア|スロベニア|トルコ|ハンガリー|モルドバ/;
const DATE = /\d{4}\s*[年/.-]\s*\d{1,2}\s*[月/.-]\s*\d{1,2}|\d{1,2}月\d{1,2}日/;

async function gridOf(page, sel) {
  return page.evaluate((s) => {
    const all = [...document.querySelectorAll(s)];
    if (!all.length) return null;
    /* いちばん多く並べている ul を格子とみなす */
    const ul = all.sort((a, b) => b.children.length - a.children.length)[0];
    const cs = getComputedStyle(ul);
    const li = ul.children[0]?.getBoundingClientRect();
    return {
      display: cs.display,
      cols: cs.gridTemplateColumns === "none" ? 0 : cs.gridTemplateColumns.split(" ").length,
      w: li ? Math.round(li.width) : 0,
      h: li ? Math.round(li.height) : 0,
      n: ul.children.length,
      cls: ul.className,
    };
  }, sel);
}

async function checkQuest(page, f) {
  if (!(await openBy(page, { tile: MARK.tiles.book }))) return row("quest", f.key, FAIL, "料理図鑑が開かない");
  const book = await gridOf(page, `${PANEL} ${MARK.bookGrid}`);
  await closePanel(page);
  if (!(await openBy(page, { tile: MARK.tiles.quest }))) return row("quest", f.key, FAIL, "建設のパネルが開かない");
  await shot(page, f, "quest");
  const q = await gridOf(page, `${PANEL} ul`);
  /* 建つ前のものに、配信のリンク・国・日付が出ていないか（名前の字は除く） */
  const leak = async () =>
    page.evaluate(
      ([s, c, d]) => {
        const root = document.querySelector(s);
        if (!root) return { yt: 0, time: 0, country: "", date: "", built: 0, plan: 0 };
        const COUNTRY = new RegExp(c);
        const DATE = new RegExp(d);
        const items = [...root.querySelectorAll("[data-plot]")].map((e) => e.closest("li") ?? e);
        const built = items.filter((e) => e.matches(".is-built, .is-made") || !!e.querySelector(".is-built"));
        const plan = items.filter((e) => !built.includes(e));
        const hit = { yt: 0, time: 0, country: "", date: "", built: built.length, plan: plan.length };
        const scan = (el) => {
          hit.yt += el.querySelectorAll('a[href*="youtube.com"], a[href*="youtu.be"]').length;
          hit.time += el.querySelectorAll("time").length;
          const clone = el.cloneNode(true);
          for (const n of clone.querySelectorAll(".g-name, .gp-quest-name")) n.remove();
          const t = clone.textContent ?? "";
          hit.country ||= (t.match(COUNTRY) ?? [""])[0];
          hit.date ||= (t.match(DATE) ?? [""])[0];
        };
        if (!built.length) scan(root);
        else for (const e of plan) scan(e);
        return hit;
      },
      [PANEL, COUNTRY.source, DATE.source],
    );
  const list = await leak();
  /* 図鑑の札を押すと中が出る形なら、建つ前の1枚を開いて、中も見る */
  let detail = null;
  const btn = await page.$(`${PANEL} li:not(.is-made):not(.is-built) button[data-plot]`);
  if (btn) {
    await btn.click().catch(() => {});
    await sleep(400);
    detail = await leak();
    await shot(page, f, "quest-detail");
  }
  await closePanel(page);
  const sameGrid = !!book && !!q && q.display === "grid" && q.cols === book.cols && Math.abs(q.w - book.w) <= 2;
  const clean = (h) => !h || (!h.yt && !h.time && !h.country && !h.date);
  const hasBook = !!q && MARK.bookGrid.split(".").slice(1).every((c) => q.cls.split(/\s+/).includes(c));
  const ok = sameGrid && clean(list) && clean(detail);
  const fmt = (h) => (h ? `配信のリンク${h.yt}・日付の印${h.time}${h.date ? `・日付「${h.date}」` : ""}${h.country ? `・国「${h.country}」` : ""}` : "-");
  row(
    "quest",
    f.key,
    ok ? PASS : !clean(list) || !clean(detail) || hasBook ? FAIL : TODO,
    `料理図鑑 ${book ? `${book.display} ${book.cols}列・札 ${book.w}×${book.h}` : "格子なし"} / 建設 ${q ? `${q.display} ${q.cols}列・札 ${q.w}×${q.h}・${q.n}件（${q.cls}）` : "一覧なし"} → 同じ格子 ${sameGrid ? "はい" : "いいえ"}。建つ前の一覧: ${fmt(list)}（工事まえ・工事中 ${list.plan}・完成 ${list.built}）${detail ? `。建つ前の1枚の中: ${fmt(detail)}` : ""}`,
  );
}

/* ------------------------------------------------------------ 3. 物の前後 */

async function nearAt(page, at) {
  await page.evaluate((a) => window.__gameScene.mode("near", a ?? undefined), at);
  await page.waitForFunction(() => window.__gameScene.where()?.mode === "near" && !window.__gameCam?.get().moving, null, { timeout: 15000 }).catch(() => {});
  await sleep(700);
}

async function checkDepth(page, f) {
  if (!(await page.evaluate(() => typeof window.__gameCam?.things === "function"))) return row("depth", f.key, TODO, "__gameCam.things が無い");
  const places = [null, MARK.spots.market, MARK.spots.kitchen, MARK.spots.recipe, MARK.spots.wardrobe];
  let pairs = 0;
  const wrong = new Set();
  for (const at of places) {
    await nearAt(page, at);
    const list = await page.evaluate(() => window.__gameCam.things());
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const ox = Math.min(a.b[2], b.b[2]) - Math.max(a.b[0], b.b[0]);
        const oy = Math.min(a.b[3], b.b[3]) - Math.max(a.b[1], b.b[1]);
        if (ox <= 2 || oy <= 2) continue;
        if (a.b[2] < 0 || a.b[0] > f.W || b.b[2] < 0 || b.b[0] > f.W) continue;
        const truth = Math.sign(a.sort - b.sort);
        if (!truth) continue;
        pairs++;
        if (Math.sign(a.z - b.z) !== truth) wrong.add(`${a.kind}:${a.label} × ${b.kind}:${b.label}（${at ?? "降り立つ点"}）`);
      }
    }
  }
  await shot(page, f, "depth");
  row("depth", f.key, wrong.size ? FAIL : PASS, `重なる組 ${pairs}・逆の組 ${wrong.size}${wrong.size ? `: ${[...wrong].slice(0, 4).join("／")}` : ""}`);
}

/* ------------------------------------------------------------ 4. 着せ替えの家・「持たせる」 */

async function checkWardrobe(page, f) {
  const onIsland = await page.evaluate(
    (id) => (window.__gameScene.spots?.() ?? []).some((s) => s.id === id) || !!window.__gameCam?.place?.(id),
    MARK.spots.wardrobe,
  );
  await openMenu(page);
  const menu = await page.evaluate(
    ([p, t]) => ({
      text: document.querySelector(p)?.innerText ?? "",
      tiles: [...document.querySelectorAll(`${p} ${t}`)].map((e) => e.getAttribute("data-tile")),
    }),
    [MARK.menuPanel, MARK.tile],
  );
  await closePanel(page);
  const opened = onIsland && (await openBy(page, { spot: MARK.spots.wardrobe }));
  const title = opened ? await panelTitle(page) : "";
  const text = opened ? await panelText(page) : "";
  await closePanel(page);
  const word = MARK.badWords[0];
  const inMenu = menu.text.includes(word) || menu.tiles.includes("wear");
  const ok = onIsland && opened && !inMenu && !text.includes(word);
  row(
    "wardrobe",
    f.key,
    !onIsland ? TODO : ok ? PASS : FAIL,
    `島の家 ${onIsland ? "あり" : "なし"}・押すと「${title || "開かない"}」・メニューのタイル ${menu.tiles.join("/")}・メニューに「${word}」${inMenu ? "あり" : "なし"}・家のパネルに「${word}」${text.includes(word) ? "あり" : "なし"}`,
  );
}

/* ------------------------------------------------------------ 5〜7. 市場の字・おつかいの数字・レシピ屋の熟練・おつかいの絵 */

async function checkWords(page, f) {
  /* 市場（説明の字は「？」の吹き出しも含めて読む） */
  if (await openBy(page, { spot: MARK.spots.market })) {
    const visible = await panelText(page);
    const all = await page.evaluate((s) => document.querySelector(s)?.textContent ?? "", PANEL);
    const buy = /売りに出し|出品|出した(もの|材料|料理)/.test(all) && /買え/.test(all);
    const sell = /売りに出す|売れ|出せ/.test(all);
    const bad = /つながる/.test(all);
    row("market", f.key, buy && sell && !bad ? PASS : FAIL, `「買える」${buy ? "あり" : "なし"}・「売れる／出せる」${sell ? "あり" : "なし"}・「つながる」${bad ? "あり" : "なし"}／見える字「${visible.replace(/\s+/g, " ").slice(0, 70)}」`);
    await closePanel(page);
  } else row("market", f.key, FAIL, "市場のパネルが開かない");

  /* レシピ屋（見える字に熟練の一文） */
  if (await openBy(page, { spot: MARK.spots.recipe })) {
    const t = (await panelText(page)).replace(/\s+/g, " ");
    const m = t.match(/[^。]{0,30}(★|熟練)[^。]{0,40}(並|ならぶ|買え)[^。]{0,10}/);
    row("recipe", f.key, m ? PASS : FAIL, m ? `「${m[0].trim().slice(0, 60)}」` : `熟練の一文が見える字に無い（「${t.slice(0, 80)}」）`);
    await closePanel(page);
  } else row("recipe", f.key, FAIL, "レシピ屋のパネルが開かない");

  /* おつかい（選ぶ前の画） */
  if (!(await openBy(page, { spot: MARK.spots.errand }))) {
    row("errandnum", f.key, FAIL, "おつかいのパネルが開かない");
    row("errandart", f.key, FAIL, "おつかいのパネルが開かない");
    return;
  }
  const e = await page.evaluate(
    ([p, r]) => {
      const root = document.querySelector(p);
      const rows = [...root.querySelectorAll(r)];
      const sig = rows.map((li) =>
        [
          ...[...li.querySelectorAll("img")].map((i) => i.getAttribute("src")),
          ...[...li.querySelectorAll("svg")].map((s) => `${s.getAttribute("class") ?? ""}:${s.innerHTML.length}`),
          ...[...li.querySelectorAll("*")].map((x) => getComputedStyle(x).backgroundImage).filter((b) => b && b !== "none"),
        ].join("|"),
      );
      return { text: root.innerText, coins: root.querySelectorAll(".g-coin").length, rows: rows.length, distinct: new Set(sig).size };
    },
    [PANEL, MARK.tierRow],
  );
  const counts = e.text.match(/\d+\s*(個|こ|枚|コイン|皿)|[×x]\s*\d+|\d+\s*[〜~～–-]\s*\d+/g) ?? [];
  row("errandnum", f.key, counts.length || e.coins ? FAIL : PASS, `数の字 ${counts.length}${counts.length ? `（${counts.slice(0, 3).join("・")}）` : ""}・コインの印 ${e.coins}`);
  /* 出かけている演出: 1つ頼んで、パネルの中の動き（CSS の動き）か、島の上の乗り物を数える */
  let anims = 0;
  let ride = 0;
  const go = await page.$(`${PANEL} ${MARK.tierRow} button`);
  if (go) {
    await go.click().catch(() => {});
    await sleep(900);
    anims = await page.evaluate((p) => {
      const root = document.querySelector(p);
      if (!root) return 0;
      return document.getAnimations().filter((a) => a.playState === "running" && root.contains(a.effect?.target ?? null)).length;
    }, PANEL);
    await shot(page, f, "errand-away");
  }
  await closePanel(page);
  ride = await page.evaluate(() => (window.__gameCam?.things?.() ?? []).filter((t) => /\b(ride|tram|minibus|bus|coach)\b/i.test(`${t.kind} ${t.label}`)).length);
  const distinct = e.rows >= 3 && e.distinct >= 3;
  const show = anims > 0 || ride > 0;
  row(
    "errandart",
    f.key,
    e.distinct <= 1 && !show ? TODO : distinct && show ? PASS : FAIL,
    `長さの行 ${e.rows}・違う絵 ${e.distinct}・出かけているあいだのパネルの動き ${anims}・島の上の乗り物 ${ride}`,
  );
}

/* ------------------------------------------------------------ 8. ジュエルを案内で使い切る（D の案内の回し方と同じ） */

async function act(page, body) {
  return page.evaluate(async (b) => {
    const r = await window.__gameMock.act(b);
    await window.__gameScene.reload();
    await new Promise((res) => setTimeout(res, 150));
    return r.ok ? "ok" : r.why;
  }, body);
}
const band = (page) => page.evaluate((s) => document.querySelector(s)?.textContent ?? "", MARK.band);
const jewels = (page) => page.evaluate(() => window.__gameMock.state().jewels.n);

async function checkJewel(browser, f) {
  const { ctx, page } = await boot(browser, f);
  await wake(page);
  await nearAt(page, null);
  await page.waitForFunction((s) => !!document.querySelector(s), MARK.band, { timeout: 15000 }).catch(() => {});
  const start = await jewels(page);
  const st = await page.evaluate(() => window.__gameMock.state());
  const stove = Object.keys(st.stoves)[0];
  const slug = st.recipes[0];
  const log = [];
  let end = "";
  for (let i = 0; i < 40; i++) {
    const b = await band(page);
    const n = await jewels(page);
    log.push(`${b.slice(0, 14) || "帯なし"}(${n})`);
    end = b;
    if (/ひととおりおしまい|料理図鑑を開いてみよう/.test(b)) break;
    if (/レシピ屋で/.test(b)) {
      await page.evaluate((id) => window.__gameScene.arrive(id), MARK.spots.recipe);
      await sleep(500);
      await closePanel(page);
    } else if (/きせかえ小屋で/.test(b)) {
      /* 手に持つ段: きせかえ小屋で、はじめの料理を選んで決める（画面の道どおり） */
      if (await openBy(page, { spot: MARK.spots.wardrobe })) {
        await page.click(`${PANEL} .g-chip.is-pic`, { timeout: 2000 }).catch(() => {});
        await sleep(200);
        await page.click(`${PANEL} .g-confirm button`, { timeout: 2000 }).catch(() => {});
        await sleep(600);
        await closePanel(page);
      }
      await page.evaluate(() => window.__gameScene.reload());
      await sleep(200);
    } else if (/を焼いてみよう/.test(b)) await act(page, { type: "cook.start", stove, slug });
    else if (/すぐ焼きあげよう/.test(b)) {
      const s2 = await page.evaluate(() => window.__gameMock.state());
      const job = Object.entries(s2.stoves).find(([, j]) => j && j.endsAt > s2.now)?.[0] ?? stove;
      await act(page, { type: "skip", job, source: "jewel" });
    } else if (/かまどから受け取ろう/.test(b)) await act(page, { type: "cook.collect", stove });
    else if (/をたのもう/.test(b)) await act(page, { type: "errand.start", tier: "s" });
    else if (/すぐ帰ってもらおう/.test(b)) await act(page, { type: "skip", job: "errand", source: "jewel" });
    else if (/帰ってきたよ。受け取ろう/.test(b)) await act(page, { type: "errand.collect" });
    else {
      await page.evaluate(() => window.__gameMock.advance(30));
      await page.evaluate(() => window.__gameScene.reload());
      await sleep(150);
    }
  }
  const n = await jewels(page);
  row("jewel", f.key, start > 0 && n === 0 ? PASS : FAIL, `はじめ ${start} 個 → 案内の「${end.slice(0, 14)}」の段で ${n} 個／${log.slice(0, 10).join(" → ")}`);
  await ctx.close();
}

/* ------------------------------------------------------------ 9〜10. 全画面・ページを送らない・全景は送れる */

async function touchDrag(page, x, y, dx, dy, steps = 12) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * i) / steps, y: y + (dy * i) / steps }] });
    await sleep(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}
const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY || document.scrollingElement?.scrollTop || 0));
async function settleScroll(page) {
  let last = -1;
  for (let i = 0; i < 10; i++) {
    await sleep(200);
    const y = await scrollY(page);
    if (y === last) return y;
    last = y;
  }
  return last;
}
/** 島の面（札・HUD の無い所）の点を探す */
const surfacePoint = (page, x0, y0) =>
  page.evaluate(
    ([x0, y0, s]) => {
      for (let d = 0; d <= 300; d += 20)
        for (const [sx, sy] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const x = x0 + sx * d;
          const y = y0 + sy * d;
          const e = document.elementFromPoint(x, y);
          if (e && e.matches(s)) return [x, y];
        }
      return null;
    },
    [x0, y0, MARK.surface],
  );

async function checkScroll(page, f) {
  /* 全景: 縦に送れる */
  await page.evaluate(() => window.__gameScene.mode("far"));
  await page.waitForFunction(() => window.__gameScene.where()?.mode === "far" && !window.__gameCam?.get().moving, null, { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(400);
  const canScroll = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 50);
  const pt = (await surfacePoint(page, f.W * 0.2, f.H * 0.5)) ?? [f.W * 0.2, f.H * 0.5];
  if (f.touch) await touchDrag(page, pt[0], pt[1], 0, -320);
  else {
    await page.mouse.move(pt[0], pt[1]);
    await page.mouse.wheel(0, 400);
  }
  const farY = await settleScroll(page);
  row("farscroll", f.key, canScroll && farY > 40 ? PASS : FAIL, `ページの背 ${canScroll ? "画面より高い" : "画面と同じ"}・島の上で${f.touch ? "指で払う" : "ホイール"} → scrollY ${farY}`);

  /* 近景（島を歩く）: 全画面・ページを送らない */
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(300);
  const walk = await page.$(MARK.walk);
  if (walk && (await walk.isVisible())) await walk.click().catch(() => {});
  else await page.evaluate(() => window.__gameScene.mode("near"));
  await page.waitForFunction(() => window.__gameScene.where()?.mode === "near" && !window.__gameCam?.get().moving, null, { timeout: 15000 }).catch(() => {});
  await sleep(600);
  const rect = await page.evaluate((s) => {
    const b = document.querySelector(s).getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
  }, MARK.frame);
  const full = rect.l <= 1 && rect.t <= 1 && rect.r >= f.W - 1 && rect.b >= f.H - 1;
  const marked = await page.evaluate(([s, a]) => document.querySelector(s)?.hasAttribute(a) ?? false, [MARK.frame, MARK.fullAttr]);
  const y0 = await scrollY(page);
  const moved = [];
  /* ジョイスティック（指の画面）・島の面を払う・ホイール */
  const stick = await page.$(MARK.stick);
  if (stick && (await stick.isVisible())) {
    const b = await stick.boundingBox();
    if (f.touch) await touchDrag(page, b.x + b.width / 2, b.y + b.height / 2, 30, -110);
    else {
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2 - 110, { steps: 10 });
      await page.mouse.up();
    }
    moved.push(`ジョイスティック ${(await settleScroll(page)) - y0}`);
  } else moved.push("ジョイスティック 見えない");
  const sp = await surfacePoint(page, f.W / 2, f.H * 0.45);
  if (sp) {
    if (f.touch) await touchDrag(page, sp[0], sp[1], 0, -300);
    else {
      await page.mouse.move(sp[0], sp[1]);
      await page.mouse.wheel(0, 500);
    }
    moved.push(`島の面${f.touch ? "を払う" : "でホイール"} ${(await settleScroll(page)) - y0}`);
  }
  await shot(page, f, "near-full");
  const still = (await scrollY(page)) === y0;
  row(
    "fullscreen",
    f.key,
    full && still ? PASS : !full && !marked ? TODO : FAIL,
    `枠 ${rect.l},${rect.t}–${rect.r},${rect.b}（画面 ${f.W}×${f.H}）→ 全画面 ${full ? "はい" : "いいえ"}・全画面の印（${MARK.fullAttr}）${marked ? "あり" : "なし"}・ページの動き: ${moved.join("・")}`,
  );
}

/* ------------------------------------------------------------ 11. HUD の絵のボタン */

async function artOf(page, sel) {
  return page.evaluate((s) => {
    const btn = document.querySelector(s);
    if (!btn) return null;
    const imgs = [...btn.querySelectorAll("img")].filter((i) => i.naturalWidth > 0);
    const colors = new Set();
    let grad = 0;
    for (const svg of btn.querySelectorAll("svg")) {
      grad += svg.querySelectorAll("linearGradient, radialGradient").length;
      for (const el of svg.querySelectorAll("*")) {
        for (const a of ["fill", "stroke", "stop-color"]) {
          const v = el.getAttribute(a);
          if (v && v !== "none" && v !== "currentColor" && !v.startsWith("url(")) colors.add(v.toLowerCase());
        }
        const cs = getComputedStyle(el);
        if (cs.fill && cs.fill !== "none" && !cs.fill.startsWith("url(")) colors.add(cs.fill);
      }
    }
    return { imgs: imgs.length, colors: colors.size, grad };
  }, sel);
}

async function checkIcons(page, f) {
  await page.evaluate(() => window.__gameScene.mode("far"));
  await page.waitForFunction(() => window.__gameScene.where()?.mode === "far", null, { timeout: 15000 }).catch(() => {});
  await sleep(500);
  const w = await artOf(page, MARK.walkArt);
  const m = await artOf(page, MARK.watchArt);
  const isArt = (a) => !!a && (a.imgs > 0 || a.grad > 0 || a.colors >= 4);
  const fmt = (a) => (a ? `絵 ${a.imgs}・色 ${a.colors}・ぼかし ${a.grad}` : "ボタンなし");
  const both = isArt(w) && isArt(m);
  row("icons", f.key, both ? PASS : !isArt(w) && !isArt(m) ? TODO : FAIL, `島を歩く（${fmt(w)}）${isArt(w) ? "絵" : "線のアイコン"}・メニュー（${fmt(m)}）${isArt(m) ? "絵" : "線のアイコン"}`);
}

/* ------------------------------------------------------------ 12. 降り立つと自分が画面の中央 */

/** あやとの絵の背（ワールド単位。描き手の AVATAR_H と同じ） */
const AVATAR_H = 60;

async function checkCenter(page, f) {
  if (!(await page.evaluate(() => typeof window.__gameCam?.toScreen === "function"))) return row("center", f.key, TODO, "__gameCam.toScreen が無い");
  const out = [];
  let ok = true;
  for (const [name, at] of [
    ["島を歩く", "walk"],
    ["市場", MARK.spots.market],
    ["着せ替えの家", MARK.spots.wardrobe],
  ]) {
    await page.evaluate(() => window.__gameScene.mode("far"));
    await page.waitForFunction(() => window.__gameScene.where()?.mode === "far" && !window.__gameCam?.get().moving, null, { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(300);
    if (at === "walk") {
      const walk = await page.$(MARK.walk);
      if (walk && (await walk.isVisible())) await walk.click().catch(() => {});
      else await page.evaluate(() => window.__gameScene.mode("near"));
    } else {
      const has = await page.evaluate((id) => (window.__gameScene.spots?.() ?? []).some((s) => s.id === id), at);
      if (!has) {
        out.push(`${name}: 遊び場なし`);
        continue;
      }
      await page.evaluate((id) => window.__gameScene.mode("near", id), at);
    }
    await page.waitForFunction(() => window.__gameScene.where()?.mode === "near" && !window.__gameCam?.get().moving, null, { timeout: 15000 }).catch(() => {});
    await sleep(700);
    const r = await page.evaluate((ah) => {
      const w = window.__gameScene.where();
      const c = window.__gameCam.get();
      const p = window.__gameCam.toScreen(w.x, w.y);
      return { x: p.x, y: p.y - (ah / 2) * c.s, W: c.W, H: c.H };
    }, AVATAR_H);
    const dx = (r.x - r.W / 2) / r.W;
    const dy = (r.y - r.H / 2) / r.H;
    const good = Math.abs(dx) <= 0.1 && Math.abs(dy) <= 0.1;
    ok &&= good;
    out.push(`${name}: 横 ${(dx * 100).toFixed(0)}%・縦 ${(dy * 100).toFixed(0)}%${good ? "" : "（外）"}`);
    if (at === "walk") await shot(page, f, "center-walk");
  }
  row("center", f.key, ok ? PASS : FAIL, `からだの中心の、画面のまん中からのずれ（画面の幅・高さに対する割合）: ${out.join("／")}`);
}

/* ------------------------------------------------------------ 13〜18. ペット・畑・野菜・NPC・ほかの人 */

async function hookCall(page, names) {
  return page.evaluate((list) => {
    for (const n of list) {
      const [o, k] = n.split(".");
      const fn = window[o]?.[k];
      if (typeof fn === "function") {
        try {
          return { name: n, v: fn() };
        } catch (e) {
          return { name: n, v: null, err: String(e) };
        }
      }
    }
    return null;
  }, names);
}

async function checkPets(page, f) {
  const opened = await openBy(page, { spot: MARK.spots.petshop });
  const shopTitle = opened ? await panelTitle(page) : "";
  let bought = "";
  if (opened) {
    await page.evaluate(() => window.__gameMock.coins(100000));
    await page.evaluate(() => window.__gameScene.reload());
    await sleep(400);
    const buy = await page.$(`${PANEL} ${MARK.petItem}:not(.is-have) button:not([disabled])`);
    if (buy) {
      await buy.click().catch(() => {});
      await sleep(600);
      /* 1回の押しでは買わない（確かめの板「はい／やめておく」が出る。petAsk.ts）。板の「はい」を押す */
      const yes = (await page.$(`${PANEL} ${MARK.petAsk} .g-go.is-main:not([disabled])`)) ?? (await page.$(`${PANEL} ${MARK.petItem} button:not([disabled])`));
      if (yes && !(await page.$(`${PANEL} ${MARK.petItem}.is-have`))) await yes.click().catch(() => {});
      await sleep(500);
      bought = (await page.$(`${PANEL} ${MARK.petItem}.is-have`)) ? "迎えた" : "迎えられない";
    } else bought = "迎えるボタンなし";
    await shot(page, f, "petshop");
    await closePanel(page);
  }
  row("petshop", f.key, opened ? PASS : TODO, opened ? `「${shopTitle}」が開く・${bought}` : `遊び場「${MARK.spots.petshop}」が無い`);

  /* 着せ替えの2枠。迎えた子がいれば選んで決める */
  if (await openBy(page, { spot: MARK.spots.wardrobe })) {
    const slots = await page.evaluate(([p, s]) => [...document.querySelectorAll(`${p} :is(${s})`)].map((e) => e.innerText.trim()).filter(Boolean), [PANEL, MARK.wearSlot]);
    row("wearslots", f.key, slots.length >= 2 ? PASS : opened ? FAIL : TODO, `枠の見出し ${slots.length}（${slots.join("・") || "なし"}）`);
    const pick = await page.$(`${PANEL} .g-wear-pick .g-chip.is-pic`);
    if (pick) {
      await pick.click().catch(() => {});
      await sleep(300);
      const confirm = await page.$(`${PANEL} .g-confirm button:not([disabled]):last-child`);
      if (confirm) await confirm.click().catch(() => {});
      await sleep(800);
    }
    await closePanel(page);
  } else row("wearslots", f.key, FAIL, "着せ替えの家のパネルが開かない");

  /* ついて歩く: 口が返すペットの足元が、歩いたあとも主人公のそばにあるか */
  if (!opened) return row("petfollow", f.key, TODO, "ペット屋が無い");
  await nearAt(page, null);
  const before = await hookCall(page, MARK.petHooks);
  if (!before) return row("petfollow", f.key, PART, `ペット屋はあるが、ペットの足元を返す口（${MARK.petHooks.join("・")}）が無い`);
  await page.evaluate((id) => window.__gameScene.walkTo(id, false), MARK.spots.market);
  await sleep(2500);
  const after = await hookCall(page, MARK.petHooks);
  const me = await page.evaluate(() => window.__gameScene.where());
  const p = after?.v;
  const gap = p ? Math.hypot(p.x - me.x, p.y - me.y) : Infinity;
  const movedPet = p && before.v ? Math.hypot(p.x - before.v.x, p.y - before.v.y) : 0;
  row("petfollow", f.key, p && gap < 90 && movedPet > 20 ? PASS : FAIL, `口 ${after?.name}・ペットが動いた ${Math.round(movedPet)} 単位・主人公との間 ${Number.isFinite(gap) ? Math.round(gap) : "-"} 単位`);
}

async function checkFarm(page, f) {
  /* 畑は島の地図の上の菜園（砦の丘の北の岬）から開く（決定の記録 0066 段8。メニューのタイルは外した。Menu.tsx の TILES） */
  const opened = await openBy(page, { spot: MARK.spots.farm });
  if (!opened) return row("farm", f.key, FAIL, `島の畑（遊び場「${MARK.spots.farm}」）から畑のパネルが開かない`);
  const title = await panelTitle(page);
  const text = await panelText(page);
  await shot(page, f, "farm");
  await closePanel(page);
  /* 板を閉じたあと、畑の前の近景（区画・柵・門・かかし）を撮る。目で見る（板を開いても人は歩かないので、寄りを畑に合わせる） */
  await nearAt(page, MARK.spots.farm);
  await shot(page, f, "farm-map");
  row("farm", f.key, /畑/.test(title + text) ? PASS : FAIL, `「${title}」が開く`);
}

async function checkNpc(page, f) {
  const out = [];
  let found = 0;
  let good = 0;
  for (const [id, k] of Object.entries(MARK.keepers)) {
    const hasAt = await page.evaluate((a) => (window.__gameScene.spots?.() ?? []).some((s) => s.id === a) || !!window.__gameCam?.place?.(a), k.at);
    if (hasAt) await nearAt(page, k.at);
    await sleep(500);
    const r = await page.evaluate(
      ([icon, at]) => {
        const folk = (window.__gameCam?.folk?.() ?? []).find((x) => x.icon === icon) ?? null;
        const place = window.__gameCam?.place?.(at) ?? null;
        return { folk, place };
      },
      [id, k.at],
    );
    await page.evaluate((icon) => window.__gameScene.arrive?.(`folk:${icon}`), id);
    await sleep(600);
    const talk = await page.evaluate(() => window.__gameScene.talking?.() ?? null);
    if (talk) {
      await page.keyboard.press("Escape");
      await sleep(300);
    }
    const talks = !!talk && talk.name === k.name;
    const near = !!r.folk && !!r.place && Math.abs(r.folk.x - r.place.x) <= 160 && r.folk.y - r.place.y >= -20 && r.folk.y - r.place.y <= 140;
    if (r.folk || talks) found++;
    if (near && talks) good++;
    out.push(
      `${k.name}: 施設「${k.at}」${hasAt ? "" : "なし"}・島の上 ${r.folk ? `(${Math.round(r.folk.x)},${Math.round(r.folk.y)})` : "いない"}${r.place ? `／施設の足元 (${Math.round(r.place.x)},${Math.round(r.place.y)})` : ""}・話す ${talk ? `「${talk.name ?? "名前なし"}」` : "話せない"}`,
    );
  }
  await shot(page, f, "npc");
  const n = Object.keys(MARK.keepers).length;
  row("npc", f.key, !found ? TODO : good === n ? PASS : FAIL, out.join("／"));
}

async function checkOthers(page, f) {
  await nearAt(page, null);
  const a = await hookCall(page, MARK.othersHooks);
  if (!a || !Array.isArray(a.v)) return row("others", f.key, TODO, `ほかの人を返す口（${MARK.othersHooks.join("・")}）が無い`);
  await sleep(2500);
  const b = await hookCall(page, MARK.othersHooks);
  const list0 = a.v;
  const list1 = Array.isArray(b?.v) ? b.v : [];
  let moved = 0;
  for (let i = 0; i < Math.min(list0.length, list1.length); i++) if (Math.hypot(list1[i].x - list0[i].x, list1[i].y - list0[i].y) > 5) moved++;
  row("others", f.key, list0.length > 0 && moved > 0 ? PASS : FAIL, `口 ${a.name}・ほかの人 ${list0.length}・2.5 秒で動いた ${moved}`);
}

/* ------------------------------------------------------------ 枠によらない行（野菜・管理の面） */

async function checkVeg() {
  try {
    const { MATERIALS } = await import(pathToFileURL(join(ROOT, "site", "content", "game.ts")).href);
    const names = MATERIALS.map((m) => m.name);
    const VEG = /玉ねぎ|たまねぎ|にんじん|じゃがいも|きのこ|豆|ねぎ|白菜|キャベツ|パプリカ|ピーマン|ズッキーニ|なす|かぼちゃ|トマト|きゅうり/;
    const veg = names.filter((n) => VEG.test(n));
    const lumped = names.includes("野菜");
    const ok = !lumped && veg.length >= 3;
    const res = ok ? PASS : lumped ? TODO : FAIL;
    for (const f of FRAMES) row("veg", f.key, res, `素材 ${names.length} 種（${names.join("・")}）・「野菜」1つにまとめた素材 ${lumped ? "あり" : "なし"}・野菜の素材 ${veg.length}`);
  } catch (e) {
    for (const f of FRAMES) row("veg", f.key, FAIL, `site/content/game.ts が読めない: ${String(e).split("\n")[0].slice(0, 120)}`);
  }
}

async function checkAdmin(browser, f) {
  /* オーナーとして開く差し込み（`asme.mjs`）。無ければオーナーの側は測らない */
  let asOwner = null;
  try {
    asOwner = (await import(pathToFileURL(join(ROOT, "tools", "sprites", "asme.mjs")).href)).apply;
  } catch {
    asOwner = null;
  }
  const look = async (owner) => {
    const ctx = await browser.newContext({ viewport: { width: f.W, height: f.H }, deviceScaleFactor: 1 });
    if (owner) {
      await asOwner(ctx, { admin: true });
      await ctx.addInitScript(() => {
        try {
          localStorage.setItem("ayato-island-owner", JSON.stringify({ uid: "fakeuid0001", admin: true }));
        } catch {
          /* 覚えられない端末 */
        }
      });
    }
    const page = await ctx.newPage();
    page.on("pageerror", (e) => ERR[f.key].push(`管理の面: ${String(e).split("\n")[0].slice(0, 120)}`));
    const res = await page.goto(`${BASE}${MARK.adminPath}`, { waitUntil: "load" }).catch(() => null);
    const status = res?.status() ?? 0;
    await sleep(1500);
    const body = await page.evaluate((s) => document.querySelectorAll(s).length, MARK.adminBody);
    const main = await page.evaluate(() => (document.querySelector("main")?.innerText ?? "").replace(/\s+/g, " ").trim());
    /* 面が横に動かないか・確率の合計が 100% からずれていないか・表が章の数だけ在るか（V-X04-1） */
    const fit = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - window.innerWidth,
      bad: document.querySelectorAll(".r4-bad, .r4-warn").length,
      chapters: document.querySelectorAll(".r4-ch .r4-cards").length,
      tables: document.querySelectorAll(".r4-t").length,
    }));
    if (owner) await shot(page, f, "admin-owner");
    await page.goto(`${BASE}/play.html`, { waitUntil: "load" }).catch(() => {});
    await sleep(1200);
    const link = await page.evaluate((s) => document.querySelectorAll(s).length, MARK.adminLink);
    await ctx.close();
    return { status, body, main, link, fit };
  };
  const g = await look(false);
  if (g.status === 404) return row("admin", f.key, TODO, `${MARK.adminPath} が無い（404）`);
  const o = asOwner ? await look(true) : null;
  const guestQuiet = g.body === 0;
  const fits = !!o && o.fit.over <= 0 && o.fit.bad === 0 && o.fit.chapters > 0 && o.fit.tables >= o.fit.chapters;
  const ok = guestQuiet && g.link === 0 && !!o && o.body > 0 && o.link > 0 && fits;
  row(
    "admin",
    f.key,
    ok ? PASS : FAIL,
    `オーナー以外: 定数の表・欄 ${g.body}・/play のリンク ${g.link}（本文「${g.main.slice(0, 40)}」）／オーナー: ${o ? `定数の表・欄 ${o.body}・/play のリンク ${o.link}・章 ${o.fit.chapters}・表 ${o.fit.tables}・横のはみ出し ${o.fit.over}px・合計のずれ ${o.fit.bad}` : "差し込み（asme.mjs）が無く未確認"}`,
  );
}

/* ------------------------------------------------------------ 回す */

const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const safe = async (id, f, fn) => {
  try {
    await fn();
  } catch (e) {
    row(id, f.key, FAIL, `道具が止まった: ${String(e).split("\n")[0].slice(0, 160)}`);
  }
};

for (const f of FRAMES) {
  const { ctx, page } = await boot(browser, f);
  try {
    await wake(page);
    const spots = await page.evaluate(() => (window.__gameScene.spots?.() ?? []).map((s) => s.id));
    writeFileSync(join(OUT, `spots-${f.key}.json`), JSON.stringify(spots));
    if (on("help")) await safe("help", f, () => checkHelp(page, f));
    if (on("quest")) await safe("quest", f, () => checkQuest(page, f));
    if (on("wardrobe")) await safe("wardrobe", f, () => checkWardrobe(page, f));
    if (on("market") || on("recipe") || on("errandnum") || on("errandart")) await safe("market", f, () => checkWords(page, f));
    if (on("depth")) await safe("depth", f, () => checkDepth(page, f));
    if (on("icons")) await safe("icons", f, () => checkIcons(page, f));
    if (on("center")) await safe("center", f, () => checkCenter(page, f));
    if (on("npc")) await safe("npc", f, () => checkNpc(page, f));
    if (on("others")) await safe("others", f, () => checkOthers(page, f));
    if (on("farm")) await safe("farm", f, () => checkFarm(page, f));
    if (on("petshop") || on("wearslots") || on("petfollow")) await safe("petshop", f, () => checkPets(page, f));
    /* 送りの確かめは最後（全画面に入って、ページの止めを外さないまま閉じてよい） */
    if (on("fullscreen") || on("farscroll")) await safe("fullscreen", f, () => checkScroll(page, f));
  } catch (e) {
    row("errors", f.key, FAIL, `島が起きない: ${String(e).split("\n")[0].slice(0, 160)}`);
  }
  await ctx.close();
  if (on("jewel")) await safe("jewel", f, () => checkJewel(browser, f));
  if (on("admin")) await safe("admin", f, () => checkAdmin(browser, f));
}
if (on("veg")) await checkVeg();
await browser.close();

for (const f of FRAMES) {
  if (!table.get("errors")[f.key]) row("errors", f.key, ERR[f.key].length ? FAIL : PASS, `例外 ${ERR[f.key].length}${ERR[f.key].length ? `: ${[...new Set(ERR[f.key])].slice(0, 3).join("／")}` : ""}`);
  row("overflow", f.key, OVER[f.key].length ? FAIL : PASS, `見たパネル ${SEEN_PANELS[f.key].length}・はみ出し ${OVER[f.key].length}${OVER[f.key].length ? `: ${OVER[f.key].slice(0, 4).join("／")}` : ""}`);
  row("empty", f.key, EMPTY[f.key].length ? FAIL : PASS, `見たパネル ${SEEN_PANELS[f.key].length}・空の枠と壊れた絵 ${EMPTY[f.key].length}${EMPTY[f.key].length ? `: ${EMPTY[f.key].slice(0, 4).join("／")}` : ""}`);
}

/* ------------------------------------------------------------ 表 */

const rows = LINES.filter(([id]) => on(id) || ["errors", "overflow", "empty"].includes(id)).map(([id, label], i) => {
  const t = table.get(id);
  return { no: i + 1, id, label, ...Object.fromEntries(FRAMES.map((f) => [f.key, t[f.key] ?? { result: "測らず", evidence: "" }])) };
});
for (const r of rows) for (const f of FRAMES) if (r[f.key].result === FAIL) bad++;
const tally = {};
for (const r of rows) for (const f of FRAMES) tally[r[f.key].result] = (tally[r[f.key].result] ?? 0) + 1;
const at = new Date().toISOString().replace(/\.\d+Z$/, "Z");
writeFileSync(join(OUT, "owner-table.json"), JSON.stringify({ at, base: BASE, mark: MARK, tally, rows }, null, 2));
const esc = (s) => String(s).replace(/\|/g, "｜").replace(/\n/g, " ");
const md = [
  `# オーナーの言葉の確かめ（${at}）`,
  "",
  `結果: ${Object.entries(tally)
    .map(([k, v]) => `${k} ${v}`)
    .join("・")}（行 ${rows.length} × 枠 ${FRAMES.length}）。出どころ: \`tools/sprites/gamecheck-owner.mjs\`（${BASE}/?gamemock=1）`,
  "",
  "| # | オーナーの言葉 | 390×844 | 1280×800 | 根拠（390×844） | 根拠（1280×800） |",
  "| --- | --- | --- | --- | --- | --- |",
  ...rows.map((r) => `| ${r.no} | ${esc(r.label)} | ${r["390"].result} | ${r["1280"].result} | ${esc(r["390"].evidence)} | ${esc(r["1280"].evidence)} |`),
  "",
  `画: \`${SHOTS}\``,
  "",
].join("\n");
writeFileSync(join(OUT, "owner-table.md"), md);
console.table(rows.map((r) => ({ 行: `${r.no} ${r.label.slice(0, 30)}`, 390: r["390"].result, 1280: r["1280"].result })));
for (const r of rows) for (const f of FRAMES) if (r[f.key].result === FAIL) console.log(`- [落ちる] ${f.name} ${r.label}\n    ${r[f.key].evidence.slice(0, 240)}`);
console.log(`表: ${join(OUT, "owner-table.md")}`);
process.exit(bad ? 1 : 0);
