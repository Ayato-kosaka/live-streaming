/**
 * 島のゲーム機能の作り直し（0053）の**包み B（描き手とカメラ）の受け入れ**を、この箱で1行ずつ測って表にする。
 * 見るのは interaction.md 7.2 の7行と、物の前後（decisions2 1-10）・キーの取りかた（G-80）。
 *
 *   SPORT=4241 BPORT=4242 node tools/sprites/gamecheck-B.mjs            # 全部
 *   SPORT=4241 node tools/sprites/gamecheck-B.mjs --only=far,near,lift   # 一部だけ
 *
 * 書き出し（`tools/build.sh <ポート>`）を `python3 -m http.server <別のポート> --bind 127.0.0.1` で配ってから回す。
 * `BPORT` は比べる前の書き出し（重さと「直す前」の画）。無ければその2つを飛ばす。開発サーバーは使わない。
 * 撮った画は `SHOTS`（既定は箱の一時置き場）に置く。長いログは出さない（表と、落ちた行だけ）。
 *
 * 描き手の数はモックサーバー（`?gamemock=1`）のときだけ出る確かめの口 `window.__gameCam` から読む
 * （段・見えている矩形・倍率・足元の割合・知らせの控え・物ごとの足元の線）。住人の名前（icon）は表に出さない。
 *
 * ## 7.2 の行と、ここでの測りかた
 *
 * 1. 全景: 描き手の倍率と中心が、引きの解（`farLayout`）と ±0.5 単位で合う。いまの定義の外形と、
 *    並びの正本（layout.json）の外形の両方で解いて渡す（`setFar`）
 * 2. 近景（降り立つ点）: あやとの絵の高さ 101±2px / 147±2px、390 で広場の目印の頂が画面に入る
 * 3. 配信の家の前（1280）: 持ち上げで足元 ≥ 0.70、屋根の 8 単位上が画面に入る
 * 4. 切り替え: 200ms の途中を撮る・400±50ms・動きを減らす設定では1フレーム
 * 5. 全景で押す: 市場 → 市場の立つ所へ近景で降りる、家の絵 → 何も起きない
 * 6. 住人: 近づくと onFolk、離れると null、talk(icon) で止まってカメラが2人のまん中へ
 * 7. 30 秒歩いたときのフレーム時間の中央値が、前の書き出しより悪くない
 */

import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { repoRoot } from "./repo.mjs";
import { offline } from "./route.mjs";

const ROOT = repoRoot();
const SPORT = process.env.SPORT || "4241";
const BPORT = process.env.BPORT || "";
const SHOTS = process.env.SHOTS || join(tmpdir(), "gamecheck-B");
mkdirSync(SHOTS, { recursive: true });
const only = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7).split(",").filter(Boolean);
const want = (k) => !only.length || only.includes(k);
const FRAMES = [
  [390, 844],
  [1280, 800],
];
/** 並びの正本（layout.json）の数。いまの定義（包み A の仮）と違うところだけ、答えを横に並べるために持つ */
const SOT = { box: [245, 127, 2535, 1630], spawn: [1442, 985], star: 928 - 200, streams: { y: 823, h: 175, stand: 34 }, foot: 0.62 };
const AVATAR_H = 60;

/** playwright-core は worktree に入っていないことがあるので、本体の clone の `tools/sprites` からも探す */
function playwright() {
  const from = [join(ROOT, "tools", "sprites", "package.json")];
  try {
    const common = execFileSync("git", ["rev-parse", "--git-common-dir"], { cwd: ROOT, encoding: "utf8" }).trim();
    from.push(join(resolve(ROOT, common), "..", "tools", "sprites", "package.json"));
  } catch {
    /* git の外。上の1か所だけ */
  }
  for (const f of from) {
    try {
      return createRequire(f)("playwright-core");
    } catch {
      /* 次へ */
    }
  }
  throw new Error("gamecheck-B: playwright-core が見つかりません（tools/sprites/node_modules）");
}
const { chromium } = playwright();
const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});

const rows = [];
let bad = 0;
const r1 = (v) => Math.round(v * 10) / 10;
const r3 = (v) => Math.round(v * 1000) / 1000;
function row(項目, 枠, ok, 測った値, 基準) {
  const 結果 = ok === true ? "通る" : ok === false ? "落ちる" : ok;
  if (ok === false) bad++;
  rows.push({ 項目, 枠, 結果, 測った値, 基準 });
}

/** 島を開いて、描き手が描き終わるまで待つ（全景のまま。押さずに焦点だけ渡して起こす） */
async function open(port, W, H, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: o.reduced ? "reduce" : "no-preference" });
  await offline(ctx);
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
  await page.goto(`http://127.0.0.1:${port}/?gamemock=1`, { waitUntil: "load" });
  await page.focus(".gi-surface");
  const live = await page
    .waitForFunction(() => !!document.querySelector(".gi-frame[data-live]") && !!window.__gameScene?.where(), null, { timeout: 40000 })
    .then(
      () => true,
      () => false,
    );
  const frame = await page.evaluate(() => {
    const r = document.querySelector(".gi-frame").getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  return { ctx, page, errs, live, frame, close: () => ctx.close() };
}
/** 段を替えて、切り替えが終わるまで待つ。同じ段の別の所へは、いったん反対の段を通る（同じ段の setMode は何もしない） */
async function modeTo(page, m, at) {
  const go = async (m, at) => {
    await page.evaluate(([m, at]) => window.__gameScene.mode(m, at || undefined), [m, at ?? ""]);
    await page.waitForFunction((m) => {
      const c = window.__gameCam.get();
      return c.mode === m && !c.moving;
    }, m);
  };
  if (at && (await page.evaluate(() => window.__gameCam.get().mode)) === m) await go(m === "near" ? "far" : "near");
  await go(m, at);
  await page.waitForTimeout(300);
}
const cam = (page) => page.evaluate(() => window.__gameCam.get());

/* ------------------------------------------------------------ 1. 全景 */

async function checkFar() {
  for (const [W, H] of FRAMES) {
    const o = await open(SPORT, W, H);
    if (!o.live) {
      row("1 全景", `${W}x${H}`, false, "描き手が起きない", "");
      await o.close();
      continue;
    }
    const a = await o.page.evaluate(() => {
      const c = window.__gameCam.get();
      const signs = window.__gameCam.things().filter((t) => t.kind === "sign").length;
      return { s: window.__gameScene.where().s, cx: c.cx, cy: c.cy, f: c.far, mode: c.mode, signs, H: c.H };
    });
    const ok1 = a.mode === "far" && Math.abs(a.s - a.f.s) < 1e-9 && Math.abs(a.cx - a.f.cx) <= 0.5 && Math.abs(a.cy - a.f.cy) <= 0.5 && a.signs === 0;
    row(
      "1 全景（いまの定義の外形）",
      `${W}x${a.H}`,
      ok1,
      `where().s=${r3(a.s)}・解 s=${r3(a.f.s)}・中心のずれ ${r1(Math.abs(a.cx - a.f.cx))}/${r1(Math.abs(a.cy - a.f.cy))} 単位・近景の札 ${a.signs}`,
      "倍率は解と同じ・中心 ±0.5 単位・札は描かない",
    );
    /* 並びの正本の外形で解いて渡す（島の枠が setFar で渡すのと同じ口） */
    const b = await o.page.evaluate(async (box) => {
      const out = window.__gameCam.solveFar(box);
      window.__gameCam.setFar(out);
      await new Promise((r) => setTimeout(r, 200));
      const c = window.__gameCam.get();
      return { s: window.__gameScene.where().s, cx: c.cx, cy: c.cy, f: out };
    }, SOT.box);
    const expect = W < 640 ? 0.4 : 0.4239;
    const ok2 = Math.abs(b.s - b.f.s) < 1e-9 && Math.abs(b.s - expect) < 0.0005 && Math.abs(b.cx - b.f.cx) <= 0.5 && Math.abs(b.cy - b.f.cy) <= 0.5;
    row(
      "1 全景（layout.json の外形を setFar）",
      `${W}x${a.H}`,
      ok2,
      `where().s=${r3(b.s)}（解 ${r3(b.f.s)}）・中心のずれ ${r1(Math.abs(b.cx - b.f.cx))}/${r1(Math.abs(b.cy - b.f.cy))} 単位`,
      `s=${expect}・中心 ±0.5 単位`,
    );
    if (o.errs.length) row("ページの例外", `${W}x${H}`, false, o.errs[0], "0");
    await o.close();
  }
}

/* ------------------------------------------------------------ 2. 近景（降り立つ点） */

async function checkNear() {
  for (const [W, H] of FRAMES) {
    const o = await open(SPORT, W, H);
    await modeTo(o.page, "near");
    await o.page.waitForTimeout(600);
    const a = await o.page.evaluate(() => {
      const c = window.__gameCam.get();
      const w = window.__gameScene.where();
      const t = window.__gameCam.things();
      const npc = t.find((x) => x.label === "npc");
      const me = t.find((x) => x.label === "me");
      const sq = window.__gameCam.place("square");
      return { s: w.s, x: w.x, y: w.y, c, npcH: npc ? npc.b[3] - npc.b[1] : null, meH: me ? me.b[3] - me.b[1] : null, sq };
    });
    const fig = AVATAR_H * a.s;
    const target = W < 640 ? 101 : 147;
    const okFig = Math.abs(fig - target) <= 2 && (a.npcH === null || Math.abs(a.npcH - target) <= 2);
    row(
      "2 近景 あやとの絵の高さ",
      `${W}x${a.c.H}`,
      okFig,
      `60 単位×${r3(a.s)}=${r1(fig)}px・町の人のあやとの絵 ${a.npcH === null ? "-" : r1(a.npcH)}px（自分の姿 ${a.meH === null ? "-" : r1(a.meH)}px）`,
      `${target}±2px`,
    );
    if (W < 640) {
      /* 広場の目印の頂（いまの定義は噴水、正本はツリーの星）が、見えている矩形の中か */
      const top = a.sq.y - a.sq.h;
      const inNow = top >= a.c.y0 && a.sq.x >= a.c.x0 && a.sq.x <= a.c.x0 + a.c.w;
      const y0Sot = SOT.spawn[1] - (a.c.H * a.c.foot) / a.s;
      const y0Sot62 = SOT.spawn[1] - (a.c.H * SOT.foot) / a.s;
      row(
        "2 近景 390 で目印の頂が入る",
        `${W}x${a.c.H}`,
        inNow ? (y0Sot <= SOT.star ? true : "一部") : false,
        `いまの定義: 頂 y=${r1(top)}・画面の上 y=${r1(a.c.y0)}（足元 ${a.c.foot}）→ ${inNow ? "入る" : "入らない"}／正本の並び（降り立つ点 y=985・星 y=728）では画面の上 ${r1(y0Sot)}（足元 ${a.c.foot}）→ ${y0Sot <= SOT.star ? "入る" : "入らない"}・足元 0.62 なら ${r1(y0Sot62)} → ${y0Sot62 <= SOT.star ? "入る" : "入らない"}`,
        "頂 y ≥ 画面の上",
      );
    }
    await o.page.screenshot({ path: join(SHOTS, `near-spawn-${W}.png`) });
    if (o.errs.length) row("ページの例外", `${W}x${H}`, false, o.errs[0], "0");
    await o.close();
  }
}

/* ------------------------------------------------------------ 3. 配信の家の前（持ち上げ） */

async function checkLift() {
  for (const [W, H] of FRAMES) {
    const o = await open(SPORT, W, H);
    await modeTo(o.page, "near", "town:streams");
    await o.page.waitForTimeout(1500);
    const a = await o.page.evaluate(() => {
      const c = window.__gameCam.get();
      const w = window.__gameScene.where();
      return { c, w: { x: w.x, y: w.y, s: w.s }, p: window.__gameCam.place("town:streams") };
    });
    const roof = a.p.y - a.p.h - 8;
    const onScreen = roof >= a.c.y0;
    const sotNeed = ((SOT.streams.y + SOT.streams.stand - (SOT.streams.y - SOT.streams.h - 8)) * a.w.s) / a.c.H;
    const ok = a.c.lift === "town:streams" && a.c.foot >= 0.7 - 1e-3 && onScreen;
    row(
      "3 配信の家の前 持ち上げ",
      `${W}x${a.c.H}`,
      W < 640 ? (onScreen ? "参考" : false) : ok ? true : onScreen ? "一部" : false,
      `焦点 ${a.c.lift}・足元 ${r3(a.c.foot)}・屋根の8単位上 y=${r1(roof)} / 画面の上 y=${r1(a.c.y0)} → ${onScreen ? "入る" : "切れる"}（いまの定義の家は背 ${a.p.h}）／正本の家（背 175）で屋根を入れるのに要る足元 ${r3(sotNeed)}`,
      W < 640 ? "（1280 の行が基準）" : "足元 ≥ 0.70・屋根の8単位上が入る",
    );
    await o.page.screenshot({ path: join(SHOTS, `near-streams-${W}.png`) });
    await o.close();
  }
}

/* ------------------------------------------------------------ 4. 切り替え */

async function checkTransition() {
  for (const [W, H] of FRAMES) {
    for (const reduced of [false, true]) {
      const o = await open(SPORT, W, H, { reduced });
      const a = await o.page.evaluate(async () => {
        await new Promise((r) => setTimeout(r, 100));
        const s0 = window.__gameCam.get().s;
        window.__gameScene.mode("near");
        const mid = await new Promise((r) => setTimeout(() => r(window.__gameCam.get()), 200));
        await new Promise((r) => setTimeout(r, 700));
        const tr = window.__gameCam.trail().filter((x) => x.e === "onMode" && x.a[0] === "near");
        const st = tr.find((x) => x.a[1] === "start");
        const en = tr.find((x) => x.a[1] === "end");
        /* 何フレーム目で終わったか（描き手の数えたフレームの差。始めは頼まれた時、終わりは描いた後に出る） */
        const frames = st && en ? en.f - st.f : -1;
        return { s0, mid: { s: mid.s, moving: mid.moving }, dur: st && en ? en.t - st.t : -1, frames, s1: window.__gameCam.get().s };
      });
      let shot = "";
      if (!reduced) {
        /* 途中の1枚: 全景へ戻してから、もう一度近景へ。撮るのに 100ms ほどかかるので、頼んで 100ms 後に撮り始める */
        await o.page.evaluate(() => window.__gameScene.mode("far"));
        await o.page.waitForFunction(() => window.__gameCam.get().mode === "far" && !window.__gameCam.get().moving);
        const t0 = await o.page.evaluate(() => {
          window.__gameScene.mode("near");
          return performance.now();
        });
        await o.page.waitForTimeout(100);
        const b0 = await o.page.evaluate((t0) => ({ el: performance.now() - t0, m: window.__gameCam.get().moving }), t0);
        await o.page.screenshot({ path: join(SHOTS, `transition-mid-${W}.png`) });
        const b1 = await o.page.evaluate((t0) => ({ el: performance.now() - t0, m: window.__gameCam.get().moving }), t0);
        shot = `・途中の1枚 ${Math.round(b0.el)}〜${Math.round(b1.el)}ms の間に撮った（${b0.m && b1.m ? "切り替えの途中" : "端にかかった"}）`;
      }
      const ok = reduced ? a.frames === 1 : Math.abs(a.dur - 400) <= 50 && a.mid.moving && a.mid.s > a.s0 && a.mid.s < a.s1;
      row(
        reduced ? "4 切り替え（動きを減らす）" : "4 切り替え",
        `${W}x${H}`,
        ok,
        reduced
          ? `始め→終わり ${r1(a.dur)}ms・頼んだ次の ${a.frames} フレーム目で終わる`
          : `始め→終わり ${r1(a.dur)}ms（${a.frames} フレーム）・200ms の倍率 ${r3(a.mid.s)}（${r3(a.s0)}→${r3(a.s1)} の途中）${shot}`,
        reduced ? "1フレーム" : "400±50ms・途中を撮る",
      );
      await o.close();
    }
  }
}

/* ------------------------------------------------------------ 5. 全景で押す */

async function checkFarTap() {
  for (const [W, H] of FRAMES) {
    const o = await open(SPORT, W, H);
    const { page, frame } = o;
    /* 市場: 本物の指で押す（枠の中に見えていなければ、押すのと同じ口 tapAt で） */
    const m = await page.evaluate(() => {
      const p = window.__gameCam.place("market");
      const sc = window.__gameCam.toScreen(p.x, p.y - 30);
      const spot = window.__gameScene.spots().find((s) => s.id === "market");
      return { sc, spot };
    });
    const inFrame = m.sc.x > 8 && m.sc.x < frame.w - 8 && m.sc.y > 8 && m.sc.y < frame.h - 8;
    const top = inFrame ? await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className ?? "", [frame.x + m.sc.x, frame.y + m.sc.y]) : "";
    const real = inFrame && /gi-surface/.test(String(top));
    if (real) await page.mouse.click(frame.x + m.sc.x, frame.y + m.sc.y);
    else await page.evaluate(([x, y]) => window.__gameScene.tapAt(x, y), [m.sc.x, m.sc.y]);
    await page.waitForFunction(() => window.__gameCam.get().mode === "near" && !window.__gameCam.get().moving, null, { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => {
      const w = window.__gameScene.where();
      return { x: w.x, y: w.y, mode: w.mode, picks: window.__gameCam.trail().filter((x) => x.e === "onFarPick").map((x) => x.a[0]) };
    });
    const okM = after.mode === "near" && after.picks.join() === "market" && Math.hypot(after.x - m.spot.x, after.y - m.spot.y) < 1;
    row(
      "5 全景で市場を押す",
      `${W}x${H}`,
      okM,
      `${real ? "指で押した" : "枠の外なので tapAt"}・onFarPick=${after.picks.join("/") || "なし"}・段 ${after.mode}・立つ所からのずれ ${r1(Math.hypot(after.x - m.spot.x, after.y - m.spot.y))} 単位`,
      "近景で市場の立つ所に降りる",
    );
    await o.close();

    /* 家の絵: 押しても何も起きない（入口は HTML の札が持つ）。ほかの遊びの場所は onFarPick の鍵を返す */
    const o2 = await open(SPORT, W, H);
    const h = await o2.page.evaluate(async () => {
      const g = window.__gameScene;
      const c = window.__gameCam;
      const out = {};
      const plot = g.spots().find((x) => x.id.startsWith("plot:"))?.id ?? "plot:-";
      for (const id of ["town:streams", "town:about", "town:map", "kitchen", "recipe", "errand", "square", plot, "wardrobe"]) {
        const p = c.place(id);
        if (!p) {
          out[id] = "定義なし";
          continue;
        }
        const n0 = c.trail().length;
        const sc = c.toScreen(p.x, p.y - Math.max(10, p.h * 0.45));
        g.tapAt(sc.x, sc.y);
        const hit = c.trail().slice(n0).find((x) => x.e === "onFarPick");
        out[id] = hit ? hit.a[0] : "なし";
        if (c.get().mode !== "far") {
          await new Promise((r) => setTimeout(r, 50));
          g.mode("far");
          await new Promise((r) => setTimeout(r, 600));
        }
      }
      return { out, plot, url: location.pathname, mode: c.get().mode };
    });
    const houses = ["town:streams", "town:about", "town:map"].every((id) => h.out[id] === "なし");
    row(
      "5 全景で家の絵を押す",
      `${W}x${H}`,
      houses && h.url === "/",
      `配信の塔・あやとのこと・歩いた国 → ${["town:streams", "town:about", "town:map"].map((id) => h.out[id]).join("/")}・ページ ${h.url}`,
      "何も起きない（onFarPick なし・移らない）",
    );
    const plays = ["kitchen", "recipe", "errand", "square", h.plot];
    row(
      "5 全景で遊びの場所を押す",
      `${W}x${H}`,
      plays.every((id) => h.out[id] === id),
      `${plays.map((id) => `${id}→${h.out[id]}`).join("・")}・wardrobe→${h.out.wardrobe}`,
      "その鍵で onFarPick（着せ替えの家は定義に欄が入ってから）",
    );
    await o2.close();
  }
}

/* ------------------------------------------------------------ 6. 住人 */

async function checkFolk() {
  for (const [W, H] of FRAMES) {
    const o = await open(SPORT, W, H);
    const { page } = o;
    await modeTo(page, "near");
    /* いちばん近い住人を押して話しに行く */
    const a = await page.evaluate(async () => {
      const g = window.__gameScene;
      const c = window.__gameCam;
      const me = g.where();
      const fs = c.folk();
      if (!fs.length) return { none: true };
      fs.sort((p, q) => Math.hypot(p.x - me.x, p.y - me.y) - Math.hypot(q.x - me.x, q.y - me.y));
      const f = fs[0];
      const sc = c.toScreen(f.x, f.y - 20);
      g.tapAt(sc.x, sc.y);
      const t0 = performance.now();
      let arrived = null;
      while (performance.now() - t0 < 6000 && !arrived) {
        await new Promise((r) => setTimeout(r, 100));
        arrived = c.trail().find((x) => x.e === "onArrive" && String(x.a[0]).startsWith("folk:"));
      }
      const near = c.trail().find((x) => x.e === "onFolk" && x.a[0]);
      return { none: false, arrived: !!arrived, icon: arrived ? String(arrived.a[0]).slice(5) : null, near: !!near };
    });
    if (a.none) {
      row("6 住人", `${W}x${H}`, false, "住人が描かれていない", "");
      await o.close();
      continue;
    }
    /* 話す: 止まって、カメラが2人のまん中へ（足元 0.50） */
    const b = await page.evaluate(async (icon) => {
      const g = window.__gameScene;
      const c = window.__gameCam;
      const f0 = c.folk().find((f) => f.icon === icon);
      g.talk(icon);
      await new Promise((r) => setTimeout(r, 300));
      const f1 = c.folk().find((f) => f.icon === icon);
      await new Promise((r) => setTimeout(r, 1500));
      const f2 = c.folk().find((f) => f.icon === icon);
      const me = g.where();
      const k = c.get();
      const mid = { x: (me.x + f2.x) / 2, y: (me.y + f2.y) / 2 };
      const res = {
        moved: Math.hypot(f2.x - f1.x, f2.y - f1.y),
        talk: f2.talk,
        dx: Math.abs(k.cx - mid.x),
        dy: Math.abs(k.cy - mid.y),
        foot: k.foot,
        gap: Math.hypot(me.x - f0.x, me.y - f0.y),
      };
      g.talk(null);
      await new Promise((r) => setTimeout(r, 300));
      res.after = c.folk().find((f) => f.icon === icon)?.talk;
      /* 離れる */
      g.walkTo("market", false);
      await new Promise((r) => setTimeout(r, 6000));
      const tr = c.trail().filter((x) => x.e === "onFolk");
      res.lastNull = tr.length > 0 && tr[tr.length - 1].a[0] === null;
      res.nFolk = tr.length;
      return res;
    }, a.icon);
    row(
      "6 住人に近づく・離れる",
      `${W}x${H}`,
      a.near && b.lastNull,
      `近づいて onFolk(住人)=${a.near ? "出た" : "出ない"}・押して着いた onArrive(folk:…)=${a.arrived ? "出た" : "出ない"}・離れて onFolk(null)=${b.lastNull ? "出た" : "出ない"}（onFolk ${b.nFolk} 回）`,
      "近づくと出て、離れると null",
    );
    row(
      "6 talk(icon)",
      `${W}x${H}`,
      b.talk && b.moved < 0.5 && b.dx <= 1 && b.dy <= 1 && Math.abs(b.foot - 0.5) < 0.01 && b.after === false,
      `話している ${b.talk}・1.5 秒で住人が動いた ${r1(b.moved)} 単位・カメラの中心と2人のまん中のずれ ${r1(b.dx)}/${r1(b.dy)} 単位・足元 ${r3(b.foot)}・talk(null) で戻る ${b.after === false}`,
      "止まる・中心が2人のまん中（±1 単位）・足元 0.50",
    );
    await page.screenshot({ path: join(SHOTS, `folk-${W}.png`) });
    await o.close();
  }
}

/* ------------------------------------------------------------ 7. 重さ（30 秒歩く） */

async function walkMedian(port, W, H) {
  const o = await open(port, W, H);
  if (!o.live) {
    await o.close();
    return null;
  }
  await o.page.evaluate(() => window.__gameScene.mode("near"));
  await o.page.waitForTimeout(1200);
  const r = await o.page.evaluate(async () => {
    const g = window.__gameScene;
    const route = ["market", "kitchen", "recipe", "errand", "town:streams", "town:about"];
    const dts = [];
    let last = 0;
    let on = true;
    const tick = (t) => {
      if (last) dts.push(t - last);
      last = t;
      if (on) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const t0 = performance.now();
    let i = 0;
    let moved = 0;
    let p0 = g.where();
    while (performance.now() - t0 < 30000) {
      g.walkTo(route[i++ % route.length], false);
      for (let k = 0; k < 10; k++) {
        await new Promise((res) => setTimeout(res, 500));
        const p = g.where();
        moved += Math.hypot(p.x - p0.x, p.y - p0.y);
        p0 = p;
      }
    }
    on = false;
    dts.sort((a, b) => a - b);
    const q = (f) => dts[Math.min(dts.length - 1, Math.floor(dts.length * f))];
    return { n: dts.length, med: q(0.5), p95: q(0.95), moved };
  });
  await o.close();
  return r;
}
async function checkPerf() {
  if (!BPORT) {
    row("7 重さ", "-", "飛ばした", "BPORT（比べる前の書き出し）が無い", "");
    return;
  }
  for (const [W, H] of FRAMES) {
    /* 前・後・前・後の順で2回ずつ測り、中央値の小さいほうで比べる（箱の揺れを片方だけに乗せない） */
    const base = [];
    const now = [];
    for (let k = 0; k < 2; k++) {
      base.push(await walkMedian(BPORT, W, H));
      now.push(await walkMedian(SPORT, W, H));
    }
    const bm = Math.min(...base.map((x) => x?.med ?? Infinity));
    const nm = Math.min(...now.map((x) => x?.med ?? Infinity));
    const fmt = (xs) => xs.map((x) => (x ? `${r1(x.med)}ms（p95 ${r1(x.p95)}・${x.n}枚・${Math.round(x.moved)}単位）` : "-")).join(" / ");
    row("7 30 秒歩くフレーム時間の中央値", `${W}x${H}`, nm <= bm * 1.05 + 0.2, `前 ${fmt(base)}｜後 ${fmt(now)}`, "後 ≤ 前（揺れ 5%）");
  }
}

/* ------------------------------------------------------------ 物の前後（decisions2 1-10） */

/**
 * 近景の数か所で、画面の上で重なっている物の組を全部挙げ、描く順（zIndex）が足元の線の順と合っているかを見る。
 * 「直す前」は作り直しの前の描き手が付けていた順（町の人のあやとは止まっているあいだ 0・市場の通りの1枚は手前の足元・
 * かまどの煙は物より上の層）。同じ所を前の書き出し（BPORT）でも撮って、2枚並べる
 */
async function checkDepth() {
  const places = [
    ["市場の立つ所", "market"],
    ["あやとの家の前", "town:about"],
    ["かまどの広場", "kitchen"],
    ["降り立つ点", "square"],
    ["配信の塔の前", "town:streams"],
  ];
  const pairs = new Map();
  for (const [W, H] of FRAMES) {
    const o = await open(SPORT, W, H);
    const { page } = o;
    for (const [name, id] of places) {
      await modeTo(page, "near", id);
      await page.waitForTimeout(800);
      const list = await page.evaluate(() => window.__gameCam.things());
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          const ox = Math.min(a.b[2], b.b[2]) - Math.max(a.b[0], b.b[0]);
          const oy = Math.min(a.b[3], b.b[3]) - Math.max(a.b[1], b.b[1]);
          if (ox <= 2 || oy <= 2) continue;
          if (a.b[2] < 0 || a.b[0] > W || b.b[2] < 0 || b.b[0] > W) continue;
          const truth = Math.sign(a.sort - b.sort);
          if (!truth) continue;
          const now = Math.sign(a.z - b.z) === truth;
          const before = Math.sign((a.legacy ?? a.sort) - (b.legacy ?? b.sort)) === truth;
          const key = [a.label, b.label].sort().join(" × ");
          const had = pairs.get(key) ?? { where: new Set(), frames: new Set(), now: true, before: true, n: 0, kinds: `${a.kind}/${b.kind}` };
          had.where.add(name);
          had.frames.add(W);
          had.now &&= now;
          had.before &&= before;
          had.n++;
          pairs.set(key, had);
        }
      }
      await page.screenshot({ path: join(SHOTS, `depth-after-${id.replace(":", "-")}-${W}.png`) });
    }
    await o.close();
    /* 直す前の画（前の書き出し）。同じ所に移して同じ倍率で撮る（`peek`） */
    if (BPORT) {
      const ob = await open(BPORT, W, H);
      const spots = await ob.page.evaluate(() => window.__gameScene.spots());
      await ob.page.evaluate(() => window.__gameScene.mode("near"));
      await ob.page.waitForTimeout(600);
      for (const [, id] of places) {
        const sp = id === "square" ? null : spots.find((x) => x.id === id);
        /* 近景の倍率（layout.ts の sNear と同じ式。前の書き出しには近景の段が無いので、ここで出して渡す） */
        const near = W < 640 ? W / (60 * (442 / 640) * 5.6) : Math.min(W / (60 * (442 / 640) * 5.6), ob.frame.h / 280);
        await ob.page.evaluate(([x, y, s]) => window.__gameScene.peek(x, y, s), [sp?.x ?? 1200, sp?.y ?? 1018, near]);
        await ob.page.waitForTimeout(900);
        await ob.page.screenshot({ path: join(SHOTS, `depth-before-${id.replace(":", "-")}-${W}.png`) });
      }
      await ob.close();
    }
  }
  const wrongBefore = [...pairs].filter(([, v]) => !v.before);
  const wrongNow = [...pairs].filter(([, v]) => !v.now);
  row(
    "前後 重なる組",
    "390/1280",
    wrongNow.length === 0,
    `重なる組 ${pairs.size}・直す前に逆だった組 ${wrongBefore.length}・いま逆の組 ${wrongNow.length}`,
    "いま逆の組 0",
  );
  /* 重なる組を物の種類の組でまとめた表（人×家・人×木 …）と、直す前かいまに逆だった組の表 */
  const kinds = new Map();
  for (const [, v] of pairs) {
    const k = v.kinds.split("/").sort().join(" × ");
    const had = kinds.get(k) ?? { n: 0, before: 0, now: 0 };
    had.n++;
    if (!v.before) had.before++;
    if (!v.now) had.now++;
    kinds.set(k, had);
  }
  const byKind = [...kinds]
    .sort((a, b) => b[1].n - a[1].n)
    .map(([k, v]) => ({ 種類の組: k, 重なる組: v.n, 直す前に逆: v.before, いま逆: v.now }));
  const wrong = [...wrongBefore, ...wrongNow.filter(([k]) => !wrongBefore.some(([q]) => q === k))].map(([k, v]) => ({
    組: k,
    種類: v.kinds,
    見た所: [...v.where].join("・"),
    枠: [...v.frames].join("/"),
    直す前: v.before ? "合う" : "逆",
    いま: v.now ? "合う" : "逆",
  }));
  return [byKind, wrong];
}

/* ------------------------------------------------------------ キー（G-80） */

async function checkKeys() {
  const [W, H] = [390, 844];
  const o = await open(SPORT, W, H);
  const { page } = o;
  const press = async (label) => {
    const r = await page.evaluate(() => {
      const before = window.__gameScene.where();
      return { x: before.x, y: before.y, sy: window.scrollY };
    });
    await page.evaluate(() => {
      window.__kd = null;
      window.addEventListener("keydown", (e) => (window.__kd = e.defaultPrevented), { once: true });
    });
    await page.keyboard.down("ArrowDown");
    await page.waitForTimeout(500);
    await page.keyboard.up("ArrowDown");
    const a = await page.evaluate(() => {
      const w = window.__gameScene.where();
      return { x: w.x, y: w.y, kd: window.__kd, sy: window.scrollY };
    });
    return { label, moved: Math.hypot(a.x - r.x, a.y - r.y), prevented: a.kd };
  };
  await page.focus(".gi-surface");
  const far = await press("全景");
  await page.evaluate(() => window.scrollTo(0, 0));
  await modeTo(page, "near");
  await page.focus(".gi-surface");
  const near = await press("近景・画面の中");
  /* 島を画面の外へ送る（焦点は島に残す） */
  await page.evaluate(() => window.scrollTo(0, document.querySelector(".gi-frame").getBoundingClientRect().bottom + window.scrollY + 40));
  await page.waitForTimeout(300);
  const off = await press("近景・画面の外");
  const ok = !far.prevented && far.moved < 1 && near.prevented && near.moved > 20 && !off.prevented && off.moved < 1;
  row(
    "キー（全景・画面の外では取らない）",
    `${W}x${H}`,
    ok,
    [far, near, off].map((x) => `${x.label}: 止めた ${x.prevented}・歩いた ${r1(x.moved)}`).join("｜"),
    "全景と画面の外は取らない・近景の画面の中だけ歩く",
  );
  await o.close();
}

/* ------------------------------------------------------------ 最初の1枚（poster） */

/** 描き手を「窓だけを決まった倍率で描く」に切り替えて、1枚が出るか（焼く道具 gameposter.mjs と同じ開きかた。焼いた絵は書かない） */
async function checkPoster() {
  for (const kind of ["phone", "wide"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errs = [];
    page.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
    await page.goto(`http://127.0.0.1:${SPORT}/island/balkans.html?play=1&poster=${kind}`, { waitUntil: "load" });
    const got = await page
      .waitForFunction(() => typeof window.__gamePoster === "string", null, { timeout: 60000 })
      .then(
        () => page.evaluate(() => window.__gamePoster.length),
        () => 0,
      );
    row("最初の1枚が焼ける", kind, got > 10000 && !errs.length, `PNG の字数 ${got}・例外 ${errs.length}${errs[0] ? `（${errs[0]}）` : ""}`, "1枚が出る・例外 0");
    await page.close();
  }
}

/* ------------------------------------------------------------ 回す */

const depthRows = [];
if (want("far")) await checkFar();
if (want("near")) await checkNear();
if (want("lift")) await checkLift();
if (want("transition")) await checkTransition();
if (want("tap")) await checkFarTap();
if (want("folk")) await checkFolk();
if (want("keys")) await checkKeys();
if (want("poster")) await checkPoster();
if (want("depth")) depthRows.push(...(await checkDepth()));
if (want("perf")) await checkPerf();
await browser.close();
console.table(rows);
for (const t of depthRows) if (t.length) console.table(t);
console.log(`撮った画: ${SHOTS}`);
process.exit(bad ? 1 : 0);
