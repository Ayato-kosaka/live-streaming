/**
 * **近景で、いまログインしているほかの人が歩いて見えるか**（`components/game/walkers.ts`・G-102〜G-104）を、
 * 見本の口の2つのタブ（2人。`?gamemock=1&walkas=<絵>`）で確かめる。
 *
 *   SPORT=<ポート> node tools/sprites/gamecheck-walkers.mjs [撮った画の置き場]
 *
 * 確かめること（表1枚）:
 *   1. 2人とも近景にいると、互いの絵が相手の画面に出る（自分は出ない）
 *   2. A が歩くと、B の画面の A が動く（受けた位置へ寄る）
 *   3. A が全景へ戻ると、A は印を「居なくなった」にし、B の画面から消える。A の画面にも誰も描かない
 *   4. 住人と同じ人は、島に1人だけ描かれる（G-102・決定の記録 0073）。今日の顔ぶれの住人 X として A が入ると、
 *      A の画面（近景・全景）でも、B の画面（A が近景で歩いているあいだ。B が X と話し終わった直後も）でも、X の姿は1つ。
 *      A が全景へ戻ると、B の画面の X は住人として戻る（数は描き手の確かめの口 `__gameCam` の、いま描いている
 *      自分・住人・ほかの人から数える。話し終わった直後のほかは、描き手が隠し直すまで落ち着くのを待って読む）
 * 390×844 と 1280×800 で、B の画面（A が見えている近景）を撮る。
 *
 * `ONLY=twins` で 4 だけ回す（直す前の書き出しに当てて、同じ道具で二重を数える対照に使う）。
 * 住人の絵の鍵は出さない（数と、合否だけ）。
 */

import { join } from "node:path";
import { loadPlaywright, mainRoot } from "./repo.mjs";
import { existsSync, mkdirSync, readFileSync } from "node:fs";

const { chromium } = loadPlaywright();

const BASE = `http://127.0.0.1:${process.env.SPORT ?? "4441"}`;
const OUT = process.argv[2] ?? null;
if (OUT) mkdirSync(OUT, { recursive: true });

/* キャラクターの絵は口（/island-api/characters/…）が配る。手元の配りには無いので、置き場の控え（128px）で答える */
const CHAR_DIR = join(mainRoot(), "public", "review", "c");

const A_ICON = "18okO58dwMaci-9R1go0Rj1dTqliSWlz3";
const B_ICON = "f203e9529b7941c89940a568e03b83b00";

const rows = [];
const check = (name, ok, note = "") => rows.push({ name, ok, note });

async function open(ctx, icon) {
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?gamemock=1&walkas=${icon}`, { waitUntil: "load" });
  /* 表紙（全景）には時計が無い（G-145）。`islewalk.mjs` と同じく「島を歩く」から入る */
  await page.waitForSelector(".gi-walk", { state: "visible", timeout: 60000 });
  await page.click(".gi-walk");
  await page.waitForFunction(() => !!window.__gameScene?.where() && !!window.__gameCam, null, { timeout: 60000 });
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForFunction(() => window.__gameScene.look()?.startsWith("char:"), null, { timeout: 45000 });
  /* 開いた直後の見せる動きの最中に頼むと、全景のまま残ることがある（箱が重いとき）。近景になるまで頼み直す */
  for (let i = 0; ; i++) {
    await page.evaluate(() => window.__gameScene.mode("near"));
    const near = await page
      .waitForFunction(() => document.querySelector(".gi-frame")?.getAttribute("data-view") === "near", null, { timeout: 5000 })
      .then(() => true, () => false);
    if (near) break;
    if (i >= 8) throw new Error(`近景に入れない（${icon}）`);
  }
  return page;
}

/* 会話の板が開いていたら閉じる（住人のほうからは話しかけない。G-89・決定の記録 0072。押して開いた板が残っていたときのため） */
async function hush(page) {
  for (let i = 0; i < 3; i++) {
    const b = await page.$(".gt-close");
    if (!b) return;
    await b.click().catch(() => {});
    await page.waitForTimeout(250);
  }
}

const seen = (page) => page.evaluate(() => window.__gameScene.walkers?.() ?? []);

async function size(browser, W, H, tag) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  /* 印の入れ物（localStorage）は、新しい箱ごとに空。ページを開くたびに消すと、先に開いた A の印を B が消してしまう */
  await ctx.route("**/island-api/characters/**", (route) => {
    const icon = decodeURIComponent(new URL(route.request().url()).pathname.split("/")[3] ?? "");
    const f = `${CHAR_DIR}/${icon}-128.webp`;
    return existsSync(f) ? route.fulfill({ body: readFileSync(f), contentType: "image/webp" }) : route.fulfill({ status: 404, body: "" });
  });
  const a = await open(ctx, A_ICON);
  const b = await open(ctx, B_ICON);
  /* 2人とも同じ降り立つ点から始まる。印が行き来するまで待つ */
  await b.waitForFunction((icon) => (window.__gameScene.walkers?.() ?? []).some((w) => w.icon === icon), A_ICON, { timeout: 20000 }).catch(() => {});
  const onB = await seen(b);
  await a.waitForFunction((icon) => (window.__gameScene.walkers?.() ?? []).some((w) => w.icon === icon), B_ICON, { timeout: 20000 }).catch(() => {});
  const onA = await seen(a);
  const fmt = (l) => JSON.stringify(l.map((w) => [w.icon.slice(0, 6), Math.round(w.x), Math.round(w.y), w.walking]));
  check(`${tag} B の画面に A が出る`, onB.some((w) => w.icon === A_ICON), fmt(onB));
  check(`${tag} A の画面に B が出る`, onA.some((w) => w.icon === B_ICON), fmt(onA));
  check(`${tag} 自分は出ない`, !onA.some((w) => w.icon === A_ICON) && !onB.some((w) => w.icon === B_ICON));

  /* A が画面の右下へ歩く（2人の画面は同じところを映しているので、B の画面の中を歩く） */
  const before = onB.find((w) => w.icon === A_ICON);
  await hush(a);
  await hush(b);
  const a0 = await a.evaluate(() => window.__gameScene.where());
  /* 押した先が歩けない所だと少ししか歩かない。150〜400 離れた遊び場へ歩かせる（2人の画面に入る長さ） */
  await a.evaluate((at) => {
    const s = window.__gameScene.spots().map((p) => ({ ...p, d: Math.hypot(p.x - at.x, p.y - at.y) })).filter((p) => p.d > 150 && p.d < 400);
    s.sort((p, q) => p.d - q.d);
    if (s[0]) window.__gameScene.walkTo(s[0].id);
  }, a0);
  await b.waitForTimeout(1600);
  await hush(b);
  const mid = (await seen(b)).find((w) => w.icon === A_ICON);
  if (OUT) await b.screenshot({ path: `${OUT}/walkers-${tag}-B-walking.png` });
  await b.waitForTimeout(3500);
  const after = (await seen(b)).find((w) => w.icon === A_ICON);
  await hush(b);
  if (OUT) {
    await b.screenshot({ path: `${OUT}/walkers-${tag}-B-stopped.png` });
    await a.screenshot({ path: `${OUT}/walkers-${tag}-A.png` });
  }
  const last = after ?? mid;
  const moved = before && last && Math.hypot(last.x - before.x, last.y - before.y) > 20;
  check(`${tag} A が歩くと B の画面の A が動く`, !!moved, fmt([before, mid, after].filter(Boolean)));
  check(`${tag} A が止まると、止まった印が届く`, !!after && after.walking === false);

  /* A が全景へ → B から消える */
  await a.evaluate(() => window.__gameScene.mode("far"));
  await b.waitForFunction((icon) => !(window.__gameScene.walkers?.() ?? []).some((w) => w.icon === icon), A_ICON, { timeout: 8000 }).catch(() => {});
  const gone = await seen(b);
  check(`${tag} A が全景へ戻ると B の画面から消える`, !gone.some((w) => w.icon === A_ICON));
  await a.waitForTimeout(600);
  check(`${tag} 全景の A は誰も描かない`, (await seen(a)).length === 0);
  await ctx.close();
}

/*
 * 4. 住人と同じ人は島に1人（G-102・決定の記録 0073）。X は今日の顔ぶれから選ぶ（日替わりなので決め打ちしない）。
 * 数えるのは描かれているもの: 自分の姿（`things()` の "me" が見えていて、姿が X）・見えている住人・見えているほかの人
 */
const COUNT = `((x) => {
  const cam = window.__gameCam, sc = window.__gameScene;
  const me = cam.things().some((t) => t.label === "me") && sc.look() === "char:" + x ? 1 : 0;
  const fs = cam.folk().filter((f) => f.icon === x);
  const other = cam.others().filter((o) => o.icon === x).length;
  return { me, folk: fs.length, other, n: me + fs.length + other, talk: fs.some((f) => f.talk) };
})`;
/**
 * 数える。描き手は印を読むたび（2〜5秒）に隠し直すので、落ち着くまで `SETTLE_MS` 待ってから読む
 * （話し終わった直後・印が届いた直後の1コマを、二重として数えない）
 */
const SETTLE_MS = Number(process.env.SETTLE_MS || 6000);
const count = async (page, x, want) => {
  await page.waitForFunction(`${COUNT}(${JSON.stringify(x)}).n === ${want}`, null, { timeout: SETTLE_MS, polling: 200 }).catch(() => {});
  return page.evaluate(`${COUNT}(${JSON.stringify(x)})`);
};
const fmtN = (c) => `自分 ${c.me}・住人 ${c.folk}${c.talk ? "（話し中）" : ""}・ほかの人 ${c.other} = ${c.n}`;

async function twins(browser, W, H, tag) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.route("**/island-api/characters/**", (route) => {
    const icon = decodeURIComponent(new URL(route.request().url()).pathname.split("/")[3] ?? "");
    const f = `${CHAR_DIR}/${icon}-128.webp`;
    return existsSync(f) ? route.fulfill({ body: readFileSync(f), contentType: "image/webp" }) : route.fulfill({ status: 404, body: "" });
  });
  /* B（見る人）を先に開き、今日の顔ぶれから B でない住人を X に選ぶ。住人の絵が届くのを待つ */
  const b = await open(ctx, B_ICON);
  await b.waitForFunction(() => (window.__gameCam?.folk() ?? []).length > 0, null, { timeout: 20000 }).catch(() => {});
  const x = await b.evaluate((bi) => (window.__gameScene.folkIcons?.() ?? []).find((i) => i !== bi && window.__gameCam.folk().some((f) => f.icon === i)) ?? null, B_ICON);
  if (!x) {
    check(`${tag} 同じ人 — 今日の顔ぶれに住人が見えない`, false, "測れない");
    await ctx.close();
    return;
  }
  const bAlone = await count(b, x, 1);
  check(`${tag} 同じ人 — X が居ないとき、B の画面の X は住人1人`, bAlone.n === 1 && bAlone.folk === 1, fmtN(bAlone));
  /* B は住人 X と話している（話しているあいだは、本人が来ても住人を隠さない。G-102） */
  await hush(b);
  await b.evaluate((i) => window.__gameScene.talk(i), x);
  /* A が X として入る（本人＝住人の1人） */
  const a = await open(ctx, x);
  await a.waitForFunction(() => (window.__gameCam?.folk() ?? []).length > 0, null, { timeout: 20000 }).catch(() => {});
  await a.waitForTimeout(1200);
  await hush(a);
  const aNear = await count(a, x, 1);
  check(`${tag} 同じ人 (a) 本人の画面・近景で X は1つ`, aNear.n === 1 && aNear.me === 1, fmtN(aNear));
  /* B の画面に A（X）が歩いて見えるまで待つ。話し終わった直後（印を次に読む前）にも、住人 X はもう出ない */
  await b.waitForFunction((i) => (window.__gameCam?.others() ?? []).some((o) => o.icon === i), x, { timeout: 20000 }).catch(() => {});
  await b.evaluate(() => window.__gameScene.talk(null));
  await b.waitForTimeout(150);
  const bTalked = await b.evaluate(`${COUNT}(${JSON.stringify(x)})`);
  check(`${tag} 同じ人 (b) B が X と話し終わった直後も、X は1つ`, bTalked.n === 1 && bTalked.other === 1, fmtN(bTalked));
  await hush(b);
  const bWith = await count(b, x, 1);
  check(`${tag} 同じ人 (b) B の画面で、歩いて見える X は1つ`, bWith.n === 1 && bWith.other === 1, fmtN(bWith));
  if (OUT) {
    await a.screenshot({ path: `${OUT}/twins-${tag}-A-near.png` });
    await b.screenshot({ path: `${OUT}/twins-${tag}-B-near.png` });
  }
  /* A が全景へ。A の画面の X は姿だけ、B の画面の X は住人に戻る */
  await a.evaluate(() => window.__gameScene.mode("far"));
  await a.waitForFunction(() => document.querySelector(".gi-frame")?.getAttribute("data-view") === "far", null, { timeout: 8000 }).catch(() => {});
  await a.waitForTimeout(900);
  const aFar = await count(a, x, 1);
  check(`${tag} 同じ人 (a) 本人の画面・全景で X は1つ`, aFar.n === 1 && aFar.me === 1, fmtN(aFar));
  await b.waitForFunction((i) => !(window.__gameCam?.others() ?? []).some((o) => o.icon === i), x, { timeout: 10000 }).catch(() => {});
  await b.waitForTimeout(400);
  const bBack = await count(b, x, 1);
  check(`${tag} 同じ人 (b) A が離れると、B の画面の X は住人1人に戻る`, bBack.n === 1 && bBack.folk === 1, fmtN(bBack));
  await ctx.close();
}

const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  if (process.env.ONLY !== "twins") {
    await size(browser, 390, 844, "390");
    await size(browser, 1280, 800, "1280");
  }
  await twins(browser, 390, 844, "390");
  await twins(browser, 1280, 800, "1280");
} finally {
  await browser.close();
}
for (const r of rows) console.log(`${r.ok ? "OK " : "NG "} ${r.name}${r.note ? `  ${r.note}` : ""}`);
process.exit(rows.every((r) => r.ok) ? 0 : 1);
