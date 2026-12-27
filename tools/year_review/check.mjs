/* 「2026年、こんな1年でした」の検査。全部の押しを開いて測る。1つでも外れたら 1 で終わる。
     node tools/year_review/check.mjs            （先に build_2026.py）
   見るもの: 字の切れ・はみ出し・重なり・字の大きさ・横スクロール・JS の誤り・絵の読み込み・
   行きと戻りの押し・手元のスマホと配信画面のつなぎ（置き場の口は差し替える。本物には書かない）・
   出してはいけない字・noindex・どこからもリンクしていないこと。 */
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const FILE = join(ROOT, "public/2026_year_review.html");
const html = readFileSync(FILE, "utf8");
const bad = [];
const ng = (...a) => bad.push(a.join(" "));

/* 1. 字だけで分かること */
const words = html.replace(/data:[a-z]+\/[a-z0-9+-]+;base64,[A-Za-z0-9+/=]+/g, "");
for (const w of [/claude/i, /anthropic/i, /chatgpt/i, /生成AI|\bAI\b/, /インド/, /¥|スパチャ|投げ銭|貢献/, /\d+コメント|(?<!ストアの)ランキング|第?\d+位の/, /text-overflow/])
  if (w.test(words)) ng("出してはいけない字", w, words.match(new RegExp(".{12}" + w.source + ".{12}", w.flags))?.[0]);
if (!/<meta name="robots" content="noindex"/.test(html)) ng("noindex の札が無い");
const hosting = [JSON.parse(readFileSync(join(ROOT, "firebase.json"), "utf8")).hosting].flat();
const hidden = hosting.some((s) => (s.headers || []).some((h) => h.source.includes("2026_year_review") && h.headers.some((x) => x.key === "X-Robots-Tag" && x.value.includes("noindex"))));
if (!hidden) ng("firebase.json に noindex の行が無い");
const walk = (d) => readdirSync(d).flatMap((f) => (["node_modules", ".next", "out"].includes(f) ? [] : statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
for (const f of [...walk(join(ROOT, "site")), ...walk(join(ROOT, "public"))])
  if (/\.(tsx?|mjs|html|xml|txt|json)$/.test(f) && f !== FILE && statSync(f).size < 3e6 && /2026_year_review/.test(readFileSync(f, "utf8"))) ng("ほかの面から道が出ている", f);

const b = await chromium.launch();
const U = "http://year.test/2026_year_review.html";
/* 置き場の口の差し替え。同じ端末の2枚のあいだで、書いたものが届くだけの物 */
const STUB = {
  "firebase-app.js": "export const getApps=()=>[];export const initializeApp=()=>({});",
  "firebase-auth.js": "export const getAuth=()=>({});export class GoogleAuthProvider{};export const signInWithPopup=async()=>{};export const onAuthStateChanged=(a,f)=>setTimeout(()=>f({uid:'t'}),30);",
  "firebase-firestore.js": `const ch=new BroadcastChannel("db"),K="db";const snap=(d,e)=>({exists:()=>!!d,data:()=>d,metadata:{hasPendingWrites:e}});const L=[];
    export const getFirestore=()=>({});export const doc=(d,c,i)=>({c,i});
    export const onSnapshot=(r,f)=>{L.push(f);ch.onmessage=(e)=>L.forEach((g)=>g(snap(e.data,false)));const v=localStorage.getItem(K);setTimeout(()=>f(snap(v&&JSON.parse(v),false)),10)};
    export const setDoc=async(r,d)=>{localStorage.setItem(K,JSON.stringify(d));localStorage.setItem("writes",1+ +(localStorage.getItem("writes")||0));ch.postMessage(d);L.forEach((g)=>g(snap(d,true)))};`,
};
const ctx = async (o) => {
  const c = await b.newContext(o);
  await c.route("**/*", (r) => {
    const u = r.request().url();
    const m = u.match(/^http:\/\/year\.test\/2026_year_review\/([\w.-]+)$/);
    if (m) return existsSync(join(ROOT, "public/2026_year_review", m[1])) ? r.fulfill({ path: join(ROOT, "public/2026_year_review", m[1]) }) : (ng("写真か映像が無い", m[1]), r.fulfill({ status: 404, body: "" }));
    if (u.startsWith("http://year.test/")) return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    const k = Object.keys(STUB).find((x) => u.endsWith(x));
    if (k) return r.fulfill({ contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: STUB[k] });
    ng("外へ出た", u);
    return r.abort();
  });
  return c;
};
const open = async (c, q = "") => {
  const p = await c.newPage();
  p.on("pageerror", (e) => ng("JS の誤り", q, e.message));
  p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && ng("console", q, m.text()));
  await p.goto(U + q);
  await p.evaluate(() => document.fonts.ready);
  return p;
};
const STILL = "*{animation-duration:.01s!important;animation-delay:0s!important;transition:none!important}";

/* 2. 全部の押しを測る（5枚で手分け） */
let steps = 0, minPx = 99;
const measure = async (k, n) => {
  const p = await open(await ctx({ viewport: { width: 1080, height: 1080 } }));
  await p.addStyleTag({ content: STILL });
  const S = await p.evaluate(() => (window.__fill(), window.__scenes));
  if (k === 0) {
    const im = await p.evaluate(async () => (await Promise.all(Object.entries(IMG).map(async ([k, u]) => { const i = new Image(); i.src = u; try { await i.decode(); return i.naturalWidth > 100 ? null : k; } catch { return k; } }))).filter(Boolean));
    im.forEach((x) => ng("絵が開けない", x));
  }
  for (let i = k; i < S.length; i += n)
    for (let t = 0; t <= S[i].total; t++) {
      await p.evaluate(([a, c]) => window.__go(a, c), [i, t]);
      await p.evaluate(() => { document.body.offsetWidth; document.getAnimations().forEach((a) => a.effect.getComputedTiming().iterations === Infinity || a.finish()); });
      steps++;
      await p.waitForFunction(() => [...document.images].every((e) => !e.src || e.complete), null, { timeout: 4000 }).catch(() => {}); // 重なった面の先読みを待つ
      const r = await p.evaluate(() => {
        const out = [], vis = (e) => { for (let x = e; x && x.id !== "world"; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === "none" || c.visibility === "hidden" || +c.opacity < 0.05) return false; } return true; };
        const boxes = [];
        let min = 99;
        const root = document.getElementById("stage"), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) {
          const n = w.currentNode, e = n.parentElement;
          if (!n.data.trim() || !vis(e)) continue;
          const g = document.createRange();
          g.selectNodeContents(n);
          const R = [...g.getClientRects()], z = parseFloat(getComputedStyle(e).fontSize), T = n.data.trim().slice(0, 16);
          min = Math.min(min, z);
          if (z < 26) out.push(`字が小さい ${z}px ${T}`);
          if (e.matches("h1,.name,.row b") && z < 48) out.push(`名前・題が48pxに届かない ${z}px ${T}`);
          if (e.matches(".say,.sub") && z < 50) out.push(`語りが小さい ${z}px ${T}`);
          for (const q of R) if (q.left < 6 || q.right > 1074 || q.top < 2 || q.bottom > 1074) { out.push(`はみ出し ${T} ${[q.left, q.top, q.right, q.bottom].map(Math.round)}`); break; }
          if (/undefined|null|NaN/.test(n.data)) out.push(`抜け ${T}`);
          boxes.push({ T, e, l: Math.min(...R.map((q) => q.left)), r: Math.max(...R.map((q) => q.right)), t: Math.min(...R.map((q) => q.top + (q.height - z) / 2)), b: Math.max(...R.map((q) => q.bottom - (q.height - z) / 2)) });
        }
        for (const e of root.querySelectorAll(".paper")) {
          const q = e.getBoundingClientRect();
          if (q.height && vis(e) && (q.left < 0 || q.right > 1080 || q.bottom > 1062)) out.push(`箱が画面の端で切れる ${e.textContent.trim().slice(0, 16)} 下端${Math.round(q.bottom)}`);
        }
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i], c = boxes[j];
            if ([...root.querySelectorAll('.abs[data-step].on')].some((o) => /0px/.test(getComputedStyle(o).inset) && o.contains(a.e) !== o.contains(c.e))) continue; // 上にかぶせる幕の下は見えない
            const ox = Math.min(a.r, c.r) - Math.max(a.l, c.l), oy = Math.min(a.b, c.b) - Math.max(a.t, c.t);
            if (ox > 3 && oy > 3) out.push(`字が重なる ${a.T} × ${c.T}`);
          }
        /* 吹き出しのしっぽは外に出るので、札の大きさではなく字の位置で見る */
        for (const q of boxes) { const c = q.e.closest(".tag,.said,.n,.row,.seat,.print"); if (!c || c.matches(".print")) continue; const r = c.getBoundingClientRect(); if (q.l < r.left + 6 || q.r > r.right - 6 || q.t < r.top || q.b > r.bottom) out.push(`札から字が出る ${q.T}`); }
        for (const e of root.querySelectorAll("img")) if (vis(e) && e.src && (!e.complete || !e.naturalWidth)) out.push("絵が出ない");
        for (const e of root.querySelectorAll(".crowd img,.crowd .n")) { const q = e.getBoundingClientRect(); if (vis(e) && (q.bottom > 1078 || q.right > 1080 || q.left < 0)) out.push("並びがはみ出す " + e.textContent); }
        if (document.documentElement.scrollWidth > innerWidth) out.push("横スクロール");
        return { out: [...new Set(out)], min };
      });
      minPx = Math.min(minPx, r.min);
      r.out.forEach((x) => ng(`${i}-${t}（${S[i].title}）`, x));
    }
  return S;
};
const [S] = await Promise.all([0, 1, 2, 3, 4].map((k) => measure(k, 5)));

/* 3. 行きと戻り */
const total = S.reduce((a, s) => a + s.total + 1, 0);
{
  const p = await open(await ctx({ viewport: { width: 540, height: 540 } }));
  await p.evaluate(() => window.__fill());
  let n = 0;
  for (; n < 400; n++) { const a = JSON.stringify(await p.evaluate(() => window.__state())); await p.keyboard.press("Enter"); if (a === JSON.stringify(await p.evaluate(() => window.__state()))) break; }
  if (n !== total - 1) ng("最後まで行く押しの数", n, "≠", total - 1);
  for (let i = 0; i < n; i++) await p.keyboard.press("Backspace");
  const s = await p.evaluate(() => window.__state());
  if (s.scene || s.step) ng("頭まで戻らない", JSON.stringify(s));
  for (let i = 0; i <= 9; i++) { await p.keyboard.press(String(i)); const q = await p.evaluate(() => window.__scenes[window.__state().scene]); if (q.sec !== i) ng("場面の頭へ飛べない", i); }
  await p.mouse.click(400, 300);
  await p.keyboard.press("0");
  await p.mouse.click(400, 300);
  if (JSON.stringify(await p.evaluate(() => { const s = window.__state(); return [s.scene, s.step]; })) !== JSON.stringify(await p.evaluate(() => (window.__scenes[0].total ? [0, 1] : [1, 0])))) ng("画面を押しても1つ進まない");
}

/* 4. 手元のスマホ → 配信画面 */
{
  const c = await ctx({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const ctl = await open(c, "?role=ctrl"), view = await open(c, "?role=view");
  await ctl.waitForTimeout(200);
  const st = (p) => p.evaluate(() => { const s = window.__state(); return `${s.scene}-${s.step}`; });
  const same = async (l) => { await view.waitForTimeout(120); const [a, d] = [await st(ctl), await st(view)]; if (a !== d) ng("2画面がずれる", l, a, d); return a; };
  if ((await ctl.textContent("#c-status-text")) !== "同期中") ng("同期中にならない", await ctl.textContent("#c-status-text"));
  for (let i = 0; i < 5; i++) await ctl.tap("#c-next");
  const five = await ctl.evaluate(() => { let n = 5, i = 0; while (n > window.__scenes[i].total) n -= window.__scenes[i++].total + 1; return `${i}-${n}`; });
  if ((await same("5回押す")) !== five) ng("5回押して5つ進まない", await st(ctl), five);
  const nx = await ctl.evaluate(() => window.__scenes[window.__state().scene].sec + 1);
  await ctl.tap("#c-chap");
  if ((await ctl.evaluate(() => window.__scenes[window.__state().scene].sec)) !== nx) ng("つぎの章へ飛ばない");
  await same("つぎの章");
  /* 当時の映像: 出る・字が出る・もう一度流せる */
  const ci = S.findIndex((s) => s.kind === "clip");
  await ctl.evaluate((i) => window.__go(i, 0), ci);
  await same("映像");
  await view.waitForTimeout(700);
  const at0 = await view.evaluate(() => { const v = document.querySelector("#slot video"); return v && [v.currentTime, v.error && v.error.message]; });
  if (!at0 || !(at0[0] > 0) || at0[1]) ng("映像が流れない", JSON.stringify(at0));
  await ctl.tap("#c-again");
  await view.waitForTimeout(250);
  if (!((await view.evaluate(() => document.querySelector("#slot video").currentTime)) < at0?.[0] + 0.1)) ng("もう一度流れない");
  await ctl.evaluate(() => window.__go(window.__scenes.findIndex((s) => s.kind === "end"), 0));
  for (const g of ["はじめましてさん", "@ayatojima_test"]) { await ctl.fill("#c-guest", g); await ctl.tap("#c-add"); }
  await ctl.tap("#c-next"); // 今夜の席
  await same("最後");
  await view.waitForTimeout(100);
  const seat = await view.textContent("#seat");
  if (!seat.includes("はじめましてさん") || !seat.includes("ayatojima_test")) ng("今夜の人が席に出ない", seat);
  if (!(await view.locator(".conf").count())) ng("紙吹雪が出ない");
  const at = await st(ctl), w0 = await ctl.evaluate(() => localStorage.writes);
  await ctl.reload();
  await ctl.waitForTimeout(250);
  if ((await st(ctl)) !== at || (await same("開き直し")) !== at) ng("手元を開き直すと進行が変わる", await st(ctl), at);
  if ((await ctl.evaluate(() => localStorage.writes)) !== w0) ng("手元を開いただけで書いてしまう");
  /* 勝ち抜き戦: 選ぶまで進まない・選ぶと配信画面に出る・選び直すと先が消える・最後に優勝が出る */
  const G = (k) => ctl.locator("#c-game button").nth(k);
  await ctl.evaluate(() => window.__go(window.__scenes.findIndex((s) => s.kind === "cup"), 0));
  await G(1).tap(); // 8枚
  await ctl.tap("#c-next");
  const a0 = await same("1試合目");
  await ctl.tap("#c-next");
  if ((await same("選ぶ前")) !== a0) ng("勝ちを選ぶ前に進んでしまう");
  for (let k = 0; k < 7; k++) {
    if (k === 2) { await ctl.tap("#c-back"); await G(0).tap(); await same("選び直し"); if ((await view.evaluate(() => window.__state().picks.length)) !== 2) ng("選び直しても先の勝ちが残る"); await ctl.tap("#c-next"); }
    await G(1).tap();
    await same("勝ち");
    if (!(await view.locator('.side.win[data-side="1"]').count())) ng("配信画面に勝ちが出ない", k + 1);
    await ctl.tap("#c-next");
  }
  await same("優勝");
  if (!(await view.locator("#stage").innerText()).includes(await view.evaluate(() => D.cup_win))) ng("優勝の1枚が出ない");
  /* 番号の投票 */
  await ctl.evaluate(() => window.__go(window.__scenes.findIndex((s) => s.kind === "panic"), 0));
  await ctl.tap("#c-next");
  if (!(await same("番号の前")).endsWith("-0")) ng("番号を選ぶ前に進んでしまう");
  await G(2).tap();
  await same("番号");
  if ((await view.locator("#pw").innerText()).includes(await view.evaluate(() => D.panic[2].title)) === false) ng("選んだ番号が配信画面に出ない");
  if (await ctl.evaluate(() => document.documentElement.scrollWidth > innerWidth)) ng("手元の画面が横に動く");
}
await b.close();
console.log(`面 ${S.length}・押し ${total}（測った ${steps}）・いちばん小さい字 ${minPx}px・外れ ${bad.length}`);
bad.slice(0, 60).forEach((x) => console.log("  ×", x));
process.exit(bad.length ? 1 : 0);
