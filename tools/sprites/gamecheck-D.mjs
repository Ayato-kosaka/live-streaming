/**
 * 島のゲーム機能の作り直し（0053）の**包み D（メニュー・会話・案内）の確かめ**。interaction.md 7.4 の受け入れを
 * 1行ずつ測って、表にする。
 *
 *   SPORT=4221 node tools/sprites/gamecheck-D.mjs
 *   SPORT=4221 ONLY=talk node tools/sprites/gamecheck-D.mjs     # 一部だけ（menu・fresh・talk・words・tutorial）
 *
 * 書き出し（`tools/build.sh <ポート>`）を `python3 -m http.server <別のポート> --bind 127.0.0.1` で配ってから回す。
 * 開発サーバーは使わない。長いログは出さない（表と、落ちた行のメモだけ）。撮った画は `SHOTS`（既定は一時置き場）へ。
 *
 * ## 契約の仮を、道具の側で埋めるところ
 *
 * 時計（`.gm-watch`）の見た目は包み C が入れる。それまで `app/css/gameisle.css` は `.gm { display: none }` なので、
 * ここで `.gm` を出し、時計を HUD の箱（スマホ `W−72,0,W,92`・広い枠 `W−88,0,W,108`。interaction.md 1.6）の大きさで置く。
 * 描き手の「住人が近い」（`onFolk`）は包み B が入れるので、`__gameScene.folk(icon)` で同じ受け口へ渡して確かめる。
 *
 * 通れば終了コード 0。落ちた行があれば 1。
 */

import { createRequire } from "node:module";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { repoRoot } from "./route.mjs";

const ROOT = repoRoot();
/* playwright-core は箱にあるものを使う（版を上げない・install しない）。worktree には node_modules が無いので、元の置き場も見る */
function loadPw() {
  for (const base of [join(ROOT, "tools", "sprites") + "/", "/home/user/live-streaming/tools/sprites/"]) {
    try {
      return createRequire(base)("playwright-core");
    } catch {
      /* 次の置き場 */
    }
  }
  throw new Error("playwright-core が見つからない");
}
const { chromium } = loadPw();
const SPORT = process.env.SPORT || "4221";
const BASE = `http://127.0.0.1:${SPORT}`;
const SHOTS = process.env.SHOTS || join(tmpdir(), "gamecheck-D");
mkdirSync(SHOTS, { recursive: true });
const CHROME = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find((p) => existsSync(p));

const FRAMES = [
  { name: "スマホ", W: 390, H: 844 },
  { name: "広い枠", W: 1280, H: 800 },
];

/* 契約の仮（包み C が時計を入れるまで） */
const SHIM = `
.gm { display: block !important; }
.gm-watch { position: absolute; z-index: 4; top: 0; right: 0; width: 72px; height: 92px; border: 0; border-radius: 16px;
  background: rgba(255,255,255,.85); font: 12px/1 sans-serif; }
@media (min-width: 640px) { .gm-watch { width: 88px; height: 108px; } }
`;

const rows = [];
let bad = 0;
/** 1行足す。result は pass / fail / partial / not_run */
function row(criterion, frame, result, evidence) {
  if (result === "fail") bad++;
  rows.push({ 基準: criterion, 枠: frame, 結果: result, 数: evidence });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(browser, f, { fresh = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: f.W, height: f.H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
  if (process.env.DBG) {
    page.on("console", (m) => /^(CALL|SCROLL)/.test(m.text()) && console.log("PAGE", m.text().slice(0, 400)));
    await page.addInitScript(() => {
      const wrap = (obj, name) => {
        const o = obj[name];
        obj[name] = function (...a) {
          console.log(`CALL ${name} ${this?.className ?? ""} ${new Error().stack.split("\n").slice(2, 5).join(" | ")}`);
          return o.apply(this, a);
        };
      };
      wrap(Element.prototype, "scrollIntoView");
      wrap(Element.prototype, "scrollIntoViewIfNeeded");
      wrap(HTMLElement.prototype, "focus");
      wrap(window, "scrollTo");
      wrap(window, "scrollBy");
      let last = 0;
      addEventListener("scroll", () => {
        if (Math.abs(scrollY - last) > 50) {
          console.log(`SCROLL ${scrollY} active=${document.activeElement?.className ?? ""}`);
          last = scrollY;
        }
      });
    });
  }
  /* 戻るの確かめのため、前のページを1枚積んでから島へ */
  await page.goto(`${BASE}/about.html`, { waitUntil: "load" });
  await page.goto(`${BASE}/?gamemock=1`, { waitUntil: "load" });
  if (fresh) await page.evaluate(() => localStorage.clear());
  await page.addStyleTag({ content: SHIM });
  await page.evaluate(() => {
    window.__mark = 1;
  });
  return { ctx, page, errs };
}

/** 時計を押して起こし、描き手と持ち物が来るまで待つ。パネルは開いたまま返す */
async function wakeByWatch(page) {
  await page.click(".gm-watch");
  await page.waitForSelector(".gm-panel", { timeout: 30000 });
  await page.waitForFunction(() => !!window.__gameScene?.where() && !!document.querySelector(".gm-purse"), null, { timeout: 30000 });
  /* 島の絵が描けるまで（描き手の onReady）。この箱の描画は遅いので待つ。描けなくても先へ進む */
  await page.waitForSelector(".gi-play[data-ready]", { timeout: 30000 }).catch(() => {});
  await sleep(200);
}

const rectOf = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
  }, sel);
const expanded = (page) => page.evaluate(() => document.querySelector(".gm-watch")?.getAttribute("aria-expanded"));
const panelOpen = (page) => page.evaluate(() => !!document.querySelector(".gm-panel"));
const band = (page) => page.evaluate(() => document.querySelector(".play-band p")?.textContent ?? "");
const r1 = (n) => Math.round(n * 10) / 10;

/* ------------------------------------------------------------ 1. メニューを開いた画・閉じる4つ */

async function checkMenu(browser, f) {
  const { ctx, page, errs } = await boot(browser, f);
  await wakeByWatch(page);
  const frame = await rectOf(page, ".gi-frame");
  const watch = await rectOf(page, ".gm-watch");
  const panel = await rectOf(page, ".gm-panel");
  const tiles = await page.evaluate(() =>
    [...document.querySelectorAll(".gm-tile")].map((t) => {
      const r = t.getBoundingClientRect();
      return { id: t.getAttribute("data-tile"), label: t.textContent.trim(), w: r.width, h: r.height };
    }),
  );
  const head = await page.evaluate(() => {
    const p = document.querySelector(".gm-purse");
    return { text: p?.textContent?.replace(/\s+/g, " ").trim() ?? "", imgs: p ? p.querySelectorAll("img").length : 0, help: !!document.querySelector(".gm-head .gm-help-btn") };
  });
  await page.screenshot({ path: join(SHOTS, `menu-${f.W}x${f.H}.png`) });
  const below = panel.t >= watch.b - 0.5;
  const inside = panel.l >= frame.l - 0.5 && panel.r <= frame.r + 0.5 && panel.t >= frame.t - 0.5 && panel.b <= frame.b + 0.5;
  const area = (panel.w * panel.h) / (frame.w * frame.h);
  const minTile = Math.min(...tiles.flatMap((t) => [t.w, t.h]));
  const labels = tiles.map((t) => t.label).join("・");
  const okOpen = below && inside && area < 0.6 && minTile >= 48 && head.imgs >= 2 && labels === "持ち物・料理図鑑・建設クエスト";
  row(
    "メニューを開いた画: パネルが時計の下・枠の中・面積60%未満・タイル48px以上・見出しにコインとジュエル",
    f.name,
    okOpen ? "pass" : "fail",
    `時計の下端 ${r1(watch.b)} → パネル上端 ${r1(panel.t)}（間 ${r1(panel.t - watch.b)}px）・枠の中 ${inside ? "はい" : "いいえ"}・パネル ${r1(panel.w)}×${r1(panel.h)}・面積 ${r1(area * 100)}%・タイル ${tiles.length} 枚（${labels}）最小 ${r1(minTile)}px・見出し「${head.text}」絵 ${head.imgs}・？ ${head.help ? "あり" : "なし"}`,
  );
  const ex0 = await expanded(page);

  /* 幕 */
  await page.click(".gm-scrim", { position: { x: 16, y: frame.h - 40 } });
  await sleep(300);
  const byScrim = { open: await panelOpen(page), ex: await expanded(page), st: await page.evaluate(() => !!history.state?.gameMenu) };
  /* とじる */
  await page.click(".gm-watch");
  await page.waitForSelector(".gm-panel");
  await page.click(".gm-close");
  await sleep(300);
  const byClose = {
    open: await panelOpen(page),
    ex: await expanded(page),
    focus: await page.evaluate(() => document.activeElement?.classList.contains("gm-watch")),
  };
  /* Esc（キーボードで開く → 焦点が最初のタイル → Esc で時計へ） */
  await page.focus(".gm-watch");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".gm-panel");
  await sleep(150);
  const kbFocus = await page.evaluate(() => document.activeElement?.getAttribute("data-tile"));
  await page.keyboard.press("Escape");
  await sleep(300);
  const byEsc = {
    open: await panelOpen(page),
    ex: await expanded(page),
    focus: await page.evaluate(() => document.activeElement?.classList.contains("gm-watch")),
  };
  /* 戻る */
  await page.click(".gm-watch");
  await page.waitForSelector(".gm-panel");
  await sleep(200);
  await page.evaluate(() => history.back());
  await sleep(800);
  const byBack = {
    open: await panelOpen(page),
    ex: await expanded(page),
    mark: await page.evaluate(() => window.__mark === 1),
    path: await page.evaluate(() => location.pathname),
  };
  /* 2回目の戻る（前の3回の閉じかたが履歴を残していなければ、前のページへ出る） */
  await Promise.all([page.waitForURL(/about/, { timeout: 8000 }).catch(() => {}), page.evaluate(() => history.back())]);
  await sleep(500);
  const second = page.url();
  const okClose =
    ex0 === "true" &&
    !byScrim.open && byScrim.ex === "false" && !byScrim.st &&
    !byClose.open && byClose.ex === "false" && byClose.focus &&
    !byEsc.open && byEsc.ex === "false" && byEsc.focus &&
    !byBack.open && byBack.ex === "false" && byBack.mark && byBack.path === "/" &&
    /about/.test(second);
  row(
    "幕・とじる・Esc・戻るの4つで閉じる（戻るで読み直さない・2回目の戻るで前のページ）・aria-expanded が替わる",
    f.name,
    okClose ? "pass" : "fail",
    `開: aria ${ex0}／幕: 開 ${byScrim.open}・aria ${byScrim.ex}・履歴の印 ${byScrim.st}／とじる: 開 ${byClose.open}・aria ${byClose.ex}・焦点が時計 ${byClose.focus}／` +
      `キーで開く: 焦点 ${kbFocus}・Esc: 開 ${byEsc.open}・aria ${byEsc.ex}・焦点が時計 ${byEsc.focus}／戻る: 開 ${byBack.open}・aria ${byBack.ex}・読み直し ${byBack.mark ? "なし" : "あり"}・道 ${byBack.path}／2回目の戻る: ${second.replace(BASE, "")}`,
  );
  row("ページの例外 0（メニュー）", f.name, errs.length ? "fail" : "pass", `例外 ${errs.length} 件 ${errs[0] ?? ""}`);
  await ctx.close();
}

/* ------------------------------------------------------------ 2. 赤い点・+N */

async function checkFresh(browser, f) {
  const { ctx, page, errs } = await boot(browser, f);
  await wakeByWatch(page);
  await page.keyboard.press("Escape");
  await sleep(200);
  const before = await page.evaluate(() => document.querySelector(".gm")?.getAttribute("data-fresh"));
  /* 持ち物にまだ無い材料を1つ足す */
  const key = await page.evaluate(async () => {
    const bag = window.__gameMock.state().bag;
    const k = ["m:tomato", "m:honey", "m:milk", "m:olive", "m:rice"].find((x) => !(bag[x] > 0));
    window.__gameMock.give(k, 1);
    await window.__gameScene.reload();
    return k;
  });
  await sleep(300);
  const watchDot = await page.evaluate(() => document.querySelector(".gm")?.getAttribute("data-fresh"));
  await page.click(".gm-watch");
  await page.waitForSelector(".gm-panel");
  await sleep(150);
  const tileDot = await page.evaluate(() => {
    const t = document.querySelector('.gm-tile[data-tile="bag"]');
    const id = t?.getAttribute("aria-describedby");
    return { dot: !!t?.querySelector(".gm-tile-dot"), sr: id ? document.getElementById(id)?.textContent : null };
  });
  await page.screenshot({ path: join(SHOTS, `dot-${f.W}x${f.H}.png`) });
  await page.click('.gm-tile[data-tile="bag"]');
  await page.waitForSelector(".g-sheet", { timeout: 5000 }).catch(() => {});
  await sleep(300);
  const sheetOpen = await page.evaluate(() => !!document.querySelector(".g-sheet"));
  const menuAfterTile = await panelOpen(page);
  await page.keyboard.press("Escape");
  await sleep(300);
  const afterWatch = await page.evaluate(() => document.querySelector(".gm")?.getAttribute("data-fresh"));
  await page.click(".gm-watch");
  await page.waitForSelector(".gm-panel");
  const afterTile = await page.evaluate(() => !!document.querySelector('.gm-tile[data-tile="bag"] .gm-tile-dot'));
  await page.keyboard.press("Escape");
  await sleep(300);
  const okDot = before === "false" && watchDot === "true" && tileDot.dot && tileDot.sr === "新しいものがあります" && sheetOpen && !menuAfterTile && afterWatch === "false" && !afterTile;
  row(
    "持ち物を1つ増やす → 時計とタイルに赤い点・開くと消える",
    f.name,
    okDot ? "pass" : "fail",
    `足した ${key}・前の時計 ${before} → 足したあと時計 ${watchDot}・タイルの点 ${tileDot.dot}・読み上げ「${tileDot.sr}」／タイルで板 ${sheetOpen ? "開いた" : "開かない"}・パネル ${menuAfterTile ? "開いたまま" : "閉じた"}／板のあと 時計 ${afterWatch}・タイルの点 ${afterTile}`,
  );

  /* +12。出た時刻と消えた時刻を、フレームごとに見る */
  const toast = await page.evaluate(async () => {
    window.__gameMock.coins(12);
    const t0 = performance.now();
    await window.__gameScene.reload();
    const tRead = performance.now();
    let seen = null;
    let gone = null;
    let text = "";
    let sr = "";
    while (performance.now() - t0 < 5000) {
      await new Promise((r) => requestAnimationFrame(r));
      const el = document.querySelector(".gm-toast-in");
      const now = performance.now();
      if (el && seen === null) {
        seen = now;
        text = el.querySelector("b")?.textContent ?? "";
        sr = el.querySelector(".g-sr")?.textContent ?? "";
      }
      if (!el && seen !== null) {
        gone = now;
        break;
      }
    }
    return { read: tRead - t0, after: seen === null ? null : seen - tRead, shown: seen !== null && gone !== null ? gone - seen : null, text, sr };
  });
  await sleep(100);
  const okToast = toast.text === "+12" && toast.shown !== null && Math.abs(toast.shown - 1600) <= 150 && toast.sr === "コイン 12 ふえた";
  row(
    "コインを +12 → 「+12」が出て 1.6 秒で消える",
    f.name,
    okToast ? "pass" : "fail",
    `字「${toast.text}」・読み上げ「${toast.sr}」・読めてから出るまで ${toast.after === null ? "-" : Math.round(toast.after)}ms（まとめる間 600ms）・出ていた長さ ${toast.shown === null ? "-" : Math.round(toast.shown)}ms`,
  );
  /* 600ms のあいだの増減は1つにまとめる（+5 と +7 → +12 が1つ）・減ったら「−」 */
  const gather = await page.evaluate(async () => {
    const seen = [];
    const obs = new MutationObserver(() => {
      const b = document.querySelector(".gm-toast-in b");
      if (b && seen[seen.length - 1] !== b.textContent) seen.push(b.textContent);
    });
    obs.observe(document.querySelector(".gm-toast"), { childList: true, subtree: true, characterData: true });
    window.__gameMock.coins(5);
    await window.__gameScene.reload();
    window.__gameMock.coins(7);
    await window.__gameScene.reload();
    await new Promise((r) => setTimeout(r, 2600));
    window.__gameMock.coins(-30);
    await window.__gameScene.reload();
    await new Promise((r) => setTimeout(r, 1200));
    const minus = document.querySelector(".gm-toast-in .g-sr")?.textContent ?? "";
    obs.disconnect();
    return { seen, minus };
  });
  const okGather = gather.seen[0] === "+12" && gather.seen.includes("−30") && gather.minus === "コイン 30 へった";
  row(
    "600ms のあいだの増減は1つの +N にまとめる・減ったら「−30」",
    f.name,
    okGather ? "pass" : "fail",
    `出た順「${gather.seen.join("」「")}」・減ったときの読み上げ「${gather.minus}」`,
  );
  row("ページの例外 0（点と +N）", f.name, errs.length ? "fail" : "pass", `例外 ${errs.length} 件 ${errs[0] ?? ""}`);
  await ctx.close();
}

/* ------------------------------------------------------------ 3. 会話 */

async function openTalkVia(page, icon) {
  await page.evaluate((i) => window.__gameScene.folk(i), icon);
  await page.waitForFunction(() => document.querySelector(".play-act")?.textContent?.trim() === "話す", null, { timeout: 5000 });
  await sleep(300);
  await page.click(".play-act");
  await page.waitForSelector(".gt", { timeout: 5000 });
  await sleep(250);
}

async function checkTalk(browser, f) {
  const { ctx, page, errs } = await boot(browser, f);
  await wakeByWatch(page);
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.__gameScene.mode("near"));
  await page.waitForFunction(() => document.querySelector(".gi-frame")?.getAttribute("data-view") === "near", null, { timeout: 5000 });
  const icon = await page.evaluate(() => window.__gameScene.folkIcons()[0]);
  await page.evaluate((i) => window.__gameScene.folk(i), icon);
  await page.waitForFunction(() => !!document.querySelector(".play-act"), null, { timeout: 5000 }).catch(() => {});
  /* 決めるボタンは出るときに 0.18 秒ふくらむ。ふくらみ終わってから押す（途中で押すと、確かめる道具がページを送って押し直す） */
  await sleep(300);
  const act = await page.evaluate(() => document.querySelector(".play-act")?.textContent?.trim() ?? "");
  const syBefore = await page.evaluate(() => scrollY);
  if (process.env.DBG)
    console.log(
      "hit",
      await page.evaluate(() => {
        const r = document.querySelector(".play-act").getBoundingClientRect();
        const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return `${r.top}-${r.bottom} ${el?.tagName}.${el?.className}`;
      }),
    );
  await page.click(".play-act");
  await page.waitForSelector(".gt", { timeout: 5000 });
  await sleep(300);
  const syAfter = await page.evaluate(() => scrollY);
  if (process.env.DBG) console.log("scrollY", f.name, syBefore, syAfter);
  const gt = await rectOf(page, ".gt");
  const tag = await rectOf(page, ".gt-tag");
  const hud = await page.evaluate(() => {
    const vis = (s) => {
      const el = document.querySelector(s);
      if (!el) return "要素なし";
      return getComputedStyle(el).visibility;
    };
    return {
      talk: document.querySelector(".gi-frame")?.getAttribute("data-talk"),
      stick: vis(".gi-stick"),
      menu: vis(".gm"),
      look: vis(".gi-look"),
      band: vis(".play-band"),
      act: vis(".play-act"),
      tag: document.querySelector(".gt-tag")?.textContent ?? "",
      line: document.querySelector(".gt-line")?.textContent ?? "",
      focus: document.activeElement?.classList.contains("gt"),
      color: getComputedStyle(document.querySelector(".gt-tag")).backgroundColor,
    };
  });
  await page.screenshot({ path: join(SHOTS, `talk-${f.W}x${f.H}.png`) });
  const wantW = f.W < 640 ? f.W - 24 : Math.min(720, Math.max(420, f.W * 0.55));
  const overlap = tag.t < gt.t && tag.b > gt.t && tag.l >= gt.l && tag.l - gt.l <= 24;
  const hidden = hud.stick === "hidden" && hud.menu === "hidden" && (hud.look === "hidden" || hud.look === "要素なし") && hud.band !== "visible";
  await page.keyboard.press("Escape");
  await sleep(300);
  const after = await page.evaluate(() => ({
    gt: !!document.querySelector(".gt"),
    talk: document.querySelector(".gi-frame")?.getAttribute("data-talk"),
    focus: document.activeElement?.classList.contains("gi-surface"),
  }));
  const okTalk = act === "話す" && Math.abs(gt.w - wantW) <= 1 && overlap && hidden && hud.talk === "1" && hud.focus && !after.gt && after.talk === null && after.focus;
  row(
    "近景で「話す」→ 会話の画: 板の幅 366/704px・名前の札が左上に重なる・ジョイスティック・メニュー・ながめるが見えない・Esc で閉じて焦点が島へ",
    f.name,
    okTalk ? (hud.look === "要素なし" ? "partial" : "pass") : "fail",
    `決めるボタン「${act}」・板 ${r1(gt.w)}×${r1(gt.h)}px（目標 ${r1(wantW)}）・札 上端 ${r1(tag.t)}／板 上端 ${r1(gt.t)}・札の左 板+${r1(tag.l - gt.l)}px・` +
      `data-talk ${hud.talk}・隠し: ジョイスティック ${hud.stick}・メニュー ${hud.menu}・ながめる ${hud.look}・帯 ${hud.band}・決めるボタン ${hud.act}／焦点が板 ${hud.focus}／` +
      `Esc のあと 板 ${after.gt ? "残る" : "消えた"}・data-talk ${after.talk}・焦点が島 ${after.focus}` +
      (hud.look === "要素なし" ? "（「島をながめる」は包み C の部品で、この枝にまだ無い）" : ""),
  );
  /* 名前の札: 名前なし → 島の住人・出してよい名前の見本 → その名前 */
  await page.evaluate((i) => window.__gameMock.names({ [i]: "見本の名前" }), icon);
  await openTalkVia(page, icon);
  const named = await page.evaluate(() => document.querySelector(".gt-tag")?.textContent ?? "");
  /* 押した数を数えて閉じるまで（話す＝1回目） */
  let presses = 1;
  const lines = [];
  for (let k = 0; k < 6; k++) {
    const l = await page.evaluate(() => document.querySelector(".gt-line")?.textContent ?? null);
    if (l === null) break;
    lines.push(l);
    await page.click(".gt", { position: { x: 30, y: 60 } });
    presses++;
    await sleep(120);
    if (!(await page.evaluate(() => !!document.querySelector(".gt")))) break;
  }
  const closedAt = presses;
  await page.evaluate((i) => window.__gameMock.names({}), icon);
  const okName = hud.tag === "島の住人" && named === "見本の名前";
  row(
    "名前なしの住人で「島の住人」、出してよい名前の見本で名前",
    f.name,
    okName ? "pass" : "fail",
    `名前なし「${hud.tag}」・名前の見本「${named}」`,
  );
  const uniq = new Set(lines).size === lines.length;
  row(
    "1回の会話は3言まで・4回目の押しで閉じる・同じ会話で同じ言葉を言わない",
    f.name,
    lines.length <= 3 && closedAt === lines.length + 1 && uniq ? "pass" : "fail",
    `言葉 ${lines.length} 言・閉じた押し ${closedAt} 回目・重なり ${uniq ? "なし" : "あり"}`,
  );
  /* 島（板の外）を押して閉じる */
  await openTalkVia(page, icon);
  const fr = await rectOf(page, ".gi-surface");
  await page.mouse.click(fr.l + fr.w / 2, fr.t + 140);
  await sleep(250);
  const closedBySurface = !(await page.evaluate(() => !!document.querySelector(".gt")));
  row("島（板の外）を押すと会話が閉じる", f.name, closedBySurface ? "pass" : "fail", `閉じた ${closedBySurface}`);
  row("ページの例外 0（会話）", f.name, errs.length ? "fail" : "pass", `例外 ${errs.length} 件 ${errs[0] ?? ""}`);
  await ctx.close();
}

/* ------------------------------------------------------------ 4. 言葉ぜんぶ・札の色 */

async function checkWords(browser) {
  const f = FRAMES[0];
  const { ctx, page } = await boot(browser, f);
  await wakeByWatch(page);
  const r = await page.evaluate(() => {
    const s = window.__gameScene.sayings();
    const PICTO = /\p{Extended_Pictographic}/u;
    const NAME = /@[\w.-]|UC[\w-]{22}/;
    const count = (a, re) => a.filter((t) => re.test(t)).length;
    const lum = (rgb) => {
      const c = rgb.match(/\d+/g).slice(0, 3).map((x) => {
        const v = Number(x) / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const probe = document.createElement("i");
    document.querySelector(".gi-play").appendChild(probe);
    const ratios = [1, 2, 3, 4, 5, 6].map((n) => {
      probe.style.color = `var(--gt-c${n})`;
      return Math.round((1.05 / (lum(getComputedStyle(probe).color) + 0.05)) * 100) / 100;
    });
    probe.remove();
    return {
      raw: s.raw.length,
      rawPicto: count(s.raw, PICTO),
      rawName: count(s.raw, NAME),
      live: s.live.length,
      livePicto: count(s.live, PICTO),
      liveName: count(s.live, NAME),
      shown: s.shown.length,
      shownPicto: count(s.shown, PICTO),
      shownName: count(s.shown, NAME),
      oldWords: s.raw.filter((t) => /「いまどこ」|名前が出/.test(t)).length,
      ratios,
    };
  });
  row(
    "出る言葉ぜんぶ（全住人の linesOf＋greetOf）に絵文字 0・名前 0",
    "共通",
    r.shown > 0 && r.shownPicto === 0 && r.shownName === 0 && r.rawPicto === 0 && r.rawName === 0 ? "pass" : "fail",
    `元の字 ${r.raw} 本（絵文字 ${r.rawPicto}・名前の手がかり ${r.rawName}）・名簿の全員がいま言いうるもの ${r.live} 本（絵文字 ${r.livePicto}・名前 ${r.liveName}）・板に出すもの ${r.shown} 本（絵文字 ${r.shownPicto}・名前 ${r.shownName}）`,
  );
  row(
    "古い言葉（無くなった建物「いまどこ」・「近づくと名前が出る」）が残っていない",
    "共通",
    r.oldWords === 0 ? "pass" : "fail",
    `残り ${r.oldWords} 本（元の字 ${r.raw} 本を見た）`,
  );
  row(
    "名前の札の6色が、白い字と 4.5 以上の明るさの比",
    "共通",
    r.ratios.every((x) => x >= 4.5) ? "pass" : "fail",
    `比 ${r.ratios.join("・")}`,
  );
  await ctx.close();
}

/* ------------------------------------------------------------ 5. 案内（ジュエルを使い切る・タイルの輪） */

async function act(page, body) {
  return page.evaluate(async (b) => {
    const r = await window.__gameMock.act(b);
    await window.__gameScene.reload();
    await new Promise((res) => setTimeout(res, 150));
    return r.ok ? "ok" : r.why;
  }, body);
}
const jewels = (page) => page.evaluate(() => window.__gameMock.state().jewels.n);

/** 案内の段を、帯の字どおりに1つずつ進める。帯の字・ジュエルの数を記録する */
async function runTutorial(page, { tier = "s", breadFirst = false, stopAt, log }) {
  const st = await page.evaluate(() => window.__gameMock.state());
  const stove = Object.keys(st.stoves)[0];
  const slug = st.recipes[0];
  for (let i = 0; i < 40; i++) {
    const b = await band(page);
    const n = await jewels(page);
    log.push(`${b || "（帯なし）"}（ジュエル ${n}）`);
    if (stopAt.test(b)) return { end: b, n };
    if (/料理図鑑を開いてみよう/.test(b)) {
      await page.click(".gm-watch");
      await page.waitForSelector(".gm-panel");
      await page.click('.gm-tile[data-tile="book"]');
      await sleep(400);
      await page.keyboard.press("Escape");
      await sleep(300);
    } else if (/レシピ屋で/.test(b)) {
      await page.evaluate(() => window.__gameScene.arrive("recipe"));
      await sleep(500);
      await page.keyboard.press("Escape");
      await sleep(300);
    } else if (/を焼いてみよう/.test(b)) {
      await act(page, { type: "cook.start", stove, slug });
      if (breadFirst) await page.evaluate(() => window.__gameMock.advance(25));
    } else if (/すぐ焼きあげよう/.test(b)) {
      const s2 = await page.evaluate(() => window.__gameMock.state());
      const job = Object.entries(s2.stoves).find(([, j]) => j && j.endsAt > s2.now)?.[0] ?? stove;
      await act(page, { type: "skip", job, source: "jewel" });
    } else if (/かまどから受け取ろう/.test(b)) {
      await act(page, { type: "cook.collect", stove });
    } else if (/おねがいし/.test(b)) {
      await act(page, { type: "errand.start", tier });
      tier = "s";
    } else if (/すぐ帰ってきてもらおう/.test(b)) {
      await act(page, { type: "skip", job: "errand", source: "jewel" });
    } else if (/おみやげを受け取ろう/.test(b)) {
      await act(page, { type: "errand.collect" });
    } else {
      /* 案内が無い（払いきれないあいだ）・ほかの段: 見本の時計を進めて待つ */
      await page.evaluate(() => window.__gameMock.advance(30));
      await page.evaluate(() => window.__gameScene.reload());
      await sleep(150);
    }
  }
  return { end: await band(page), n: await jewels(page) };
}

async function checkTutorial(browser) {
  /* 1本目: 案内どおり（パンをジュエルで → 小冒険をジュエルで → 残りがあれば使い切る） */
  for (const sc of [
    { label: "案内どおりに進める", tier: "s", breadFirst: false, stopAt: /料理図鑑を開いてみよう/ },
    { label: "パンが先に焼けた・おつかいでいちばん長い行き先を選んだ", tier: "l", breadFirst: true, stopAt: /ひととおりおしまい/ },
  ]) {
    const f = FRAMES[0];
    const { ctx, page, errs } = await boot(browser, f);
    await wakeByWatch(page);
    await page.keyboard.press("Escape");
    if (sc.tier === "s") {
      /* 案内の字は近景の帯にだけ出す（interaction.md 3.8）。全景で帯が無く、近景へ降りると出る */
      await sleep(800);
      const farBand = await band(page);
      await page.evaluate(() => window.__gameScene.mode("near"));
      await page.waitForFunction(() => !!document.querySelector(".play-band p"), null, { timeout: 15000 }).catch(() => {});
      const nearBand = await band(page);
      row(
        "最初の案内「かまどの広場で…焼いてみよう」は近景の帯に出し、全景の帯には出さない",
        f.name,
        !farBand && /かまどの広場で/.test(nearBand) ? "pass" : "fail",
        `全景の帯「${farBand || "なし"}」・近景の帯「${nearBand || "なし"}」`,
      );
    } else {
      await page.evaluate(() => window.__gameScene.mode("near"));
    }
    await page.waitForFunction(() => !!document.querySelector(".play-band p"), null, { timeout: 15000 }).catch(() => {});
    const start = await jewels(page);
    const log = [];
    const r = await runTutorial(page, { tier: sc.tier, breadFirst: sc.breadFirst, stopAt: sc.stopAt, log });
    const skips = log.filter((l) => /すぐ/.test(l)).length;
    row(
      `はじめのジュエルを案内のうちに使い切る（${sc.label}）`,
      f.name,
      r.n === 0 && sc.stopAt.test(r.end) ? "pass" : "fail",
      `はじめ ${start} 個 → 「${r.end.slice(0, 12)}…」の段で ${r.n} 個・「すぐ」の段 ${skips} 回・段の数 ${log.length}／${log.slice(0, 14).join(" → ")}${log.length > 14 ? " → …" : ""}`,
    );
    if (sc.tier === "s") {
      /* 案内が料理図鑑（menu:book）を指す → 時計に輪（包み C）→ 開くとタイルに輪 */
      const watchRing = await page.evaluate(() => document.querySelector(".gm-watch")?.classList.contains("is-guide") ?? false);
      await page.click(".gm-watch");
      await page.waitForSelector(".gm-panel");
      await sleep(150);
      const tileRing = await page.evaluate(() => document.querySelector('.gm-tile[data-tile="book"]')?.classList.contains("is-guide") ?? false);
      await page.screenshot({ path: join(SHOTS, `guide-tile-${f.W}x${f.H}.png`) });
      await page.click('.gm-tile[data-tile="book"]');
      await sleep(400);
      await page.keyboard.press("Escape");
      await sleep(300);
      const next = await band(page);
      row(
        "案内がメニューのタイル（料理図鑑）を指す → 時計に輪 → 開くとタイルに輪 → 開くと次の段",
        f.name,
        tileRing && /レシピ屋/.test(next) ? (watchRing ? "pass" : "partial") : "fail",
        `時計の輪 ${watchRing ? "あり" : "なし（時計の見た目は包み C。この枝の島の枠はまだ輪を付けない）"}・タイルの輪 ${tileRing ? "あり" : "なし"}・料理図鑑を開いたあとの帯「${next}」`,
      );
    }
    row(`ページの例外 0（案内: ${sc.label}）`, f.name, errs.length ? "fail" : "pass", `例外 ${errs.length} 件 ${errs[0] ?? ""}`);
    await ctx.close();
  }
  /* 全景の札（包み C）と、札から近景の行き先へ降りる動き（包み B）が入ってから測る。遊ぶ層は案内の行き先を
     島の枠へ渡す（onGuide）ところまで。4つの包みがそろった統合の版で、この行を測る行に替える */
  const far = FRAMES[0];
  row(
    "案内がかまどのとき、スマホの全景で左のふちの札が出て、押すとかまどの前に降りる",
    far.name,
    "not_run",
    "全景の札（包み C）と札から降りる動き（包み B）がこの枝に無い。遊ぶ層は案内の行き先を島の枠へ渡すところまで",
  );
}

/* ------------------------------------------------------------ 回す */

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const safe = async (name, fn) => {
  try {
    await fn();
  } catch (e) {
    row(name, "-", "fail", `道具が止まった: ${String(e).split("\n")[0].slice(0, 160)}`);
  }
};
/* `ONLY=talk,menu` で一部だけ回す（直している途中の確かめ。既定は全部） */
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const on = (k) => !ONLY || ONLY.has(k);
if (on("menu")) for (const f of FRAMES) await safe(`メニュー（${f.name}）`, () => checkMenu(browser, f));
if (on("fresh")) for (const f of FRAMES) await safe(`赤い点と +N（${f.name}）`, () => checkFresh(browser, f));
if (on("talk")) for (const f of FRAMES) await safe(`会話（${f.name}）`, () => checkTalk(browser, f));
if (on("words")) await safe("言葉", () => checkWords(browser));
if (on("tutorial")) await safe("案内", () => checkTutorial(browser));
await browser.close();

console.table(rows.map((r) => ({ 基準: r.基準.slice(0, 48), 枠: r.枠, 結果: r.結果 })));
for (const r of rows) console.log(`- [${r.結果}] ${r.枠} ${r.基準}\n    ${r.数}`);
writeFileSync(join(SHOTS, "gamecheck-D.json"), JSON.stringify(rows, null, 2));
console.log(`画: ${SHOTS}`);
process.exit(bad ? 1 : 0);
