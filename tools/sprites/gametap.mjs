/**
 * **遊ぶ島で「押せそうに見えるのに、押しても何も起きない」ものを数える。**（記録 #372・決定の記録 0074）
 *
 *   ORIGIN=http://127.0.0.1:4150 node tools/sprites/gametap.mjs
 *   VIEWS=near,far,farwide ORIGIN=... node tools/sprites/gametap.mjs   # 既定は3つとも
 *   SHOT=<置き場> ORIGIN=... node tools/sprites/gametap.mjs           # 区画を押して開いた板を撮る（近景・全景 390 幅）
 *   DEBUG=1 ...                                                        # 押す先ごとの答えを全部出す
 *
 * 終了コード: 0＝何も起きないものが0件 / 1＝1件以上 / 2＝測れなかった（島が出ない・対照が外れた・本番を指している）
 *
 * ## なぜ要るか
 *
 * オーナー（2026-12-11、島のくらしを触って）:「押せない場所が多い。仮の建築だと思うけどその建設前オブジェがないので
 * バグってるように見える」。名所の区画は、置かれる順が来るまで雪原のまま何も描かれず、足元だけが歩けない壁だった。
 * 全景では、街の9軒のほかの建物を押しても何も起きなかった。どれも止まった1枚にも、型の検査にも写らない。
 *
 * ## 何を「押せそう」と数えるか（`CLASS`。名前で断るものも表に出す）
 *
 * | 区分 | 物 | 押せそうか | 理由 |
 * | --- | --- | --- | --- |
 * | 建物 | 家・施設（`house:*`） | はい | 戸口と看板がある |
 * | 名所の区画 | 予定地（`plot:*`。置かれていない区画も） | はい | 道に面した区画で、足元が歩けない。何かが建つ所に見える |
 * | 遊びの場所の物 | かまど・畑・市場の屋台・冒険の入口の札と停留所 | はい | 遊ぶ所の道具。押す先はその遊びの場所 |
 * | 景色 | 木・街灯・ベンチ・噴水・井戸・ぶどう棚・広場のツリー・橋 | いいえ | 戸口・台・札が無い。手本のゲーム（どう森）でも景色は板を開かない |
 * | 人 | 住人・ほかの人・主人公 | 数えない | 話しかけは別の見張り（`islewalk.mjs`） |
 *
 * ## 押しかた
 *
 * - **近景**: 近景で島を押しても何も起きないのが決まり（G-149）。押すのは**決めるボタン**なので、押す先の前に立ち
 *   （確かめの口 `__gameScene.peek` で、立つ所へ移す。歩きの道の良し悪しは `islewalk.mjs` が見る）、決めるボタンが
 *   **その押す先を指して**出るか、押して板・お知らせ・面の移動のどれかが起きるかを見る
 * - **全景**: 物の絵の矩形の中で、いちばん上の要素が島の面（`.gi-surface`）か入口のリンクになる点を実際のマウスで押す。
 *   画面の外・道具に覆われた物は押せないので「画面の外」に数える（何も起きないには数えない）
 * - 面の移動は止める（入口の面へ出ると、残りを測れない）。移動の頼み（文書か `_rsc`）を見たら「面へ出た」と数え、
 *   答えを 204 にして、いまの面に残す
 *
 * ## 対照（毎回。外れたら数字を出さずに 2）
 *
 * 1. 何も無い雪原の1点を押す → 「何も起きない」と読めること（読み取りが何でも反応ありにしていない）
 * 2. 街の入口の家を押す → 「反応あり」と読めること（読み取りが何も見ていない、ではない）
 *
 * 口の見本（`?gamemock=1`）で開くので、手元の配り（127.0.0.1・localhost）でしか測れない（`site/components/game/local.ts`）。
 */
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { at, LOCAL } from "./islereachsite.mjs";
import { ORIGIN } from "./prod.mjs";
import { offline } from "./route.mjs";

const VIEWS = (process.env.VIEWS || "near,far,farwide").split(",").filter(Boolean);
const SHOT = process.env.SHOT || "";
const DEBUG = process.env.DEBUG === "1";
/** 押してから、板・お知らせ・面の移動が起きるのを待つ上限（ミリ秒） */
const WAIT_MS = Number(process.env.WAIT_MS || 2500);
const dbg = (...a) => DEBUG && console.log("   ·", ...a);

/* ---- 何を押せそうと数えるか ------------------------------------------------ */

/** 景色（押す物ではない）の絵の頭。ここに無い置き物は「わからない」で赤にする（表に足して理由を書く） */
const SCENERY = ["tree-", "lamp-", "bench", "cheshma", "courtyard-well", "pergola", "xmas-tree-plaza", "fountain-water", "string-lights", "antenna:", "bridge:", "flower", "rock-", "bush-", "snowman", "planter", "pot-", "chestnut-cart"];
/** 遊びの場所の物（絵の鍵の頭 → 押す先の遊び場）。押す先はその遊び場で、決めるボタンがそこを指せばよい */
const PLAY_PROPS = [
  ["market-stall", "market"],
  ["stove:", "kitchen"],
  ["farm", "farm"],
  ["errand-", "errand"],
  ["adventure-signpost", "errand"],
  ["signpost-flags", "errand"],
];

/**
 * 描かれた物1つ → 区分と押す先。押す先が同じ物（市場の屋台3つ・畑の柵）は1か所に数える
 * @returns {{ kind: "building"|"plot"|"play"|"scenery"|"person"|"unknown", target: string|null }}
 */
function classify(t) {
  const L = t.label;
  if (t.kind === "person") return { kind: "person", target: null };
  if (L.startsWith("house:")) {
    const id = L.slice(6);
    return { kind: "building", target: TOWN.has(id) ? `town:${id}` : id };
  }
  if (L.startsWith("plot:") || L.startsWith("plotkit:")) return { kind: "plot", target: `plot:${L.slice(L.indexOf(":") + 1)}` };
  for (const [head, spot] of PLAY_PROPS) if (L.startsWith(head)) return { kind: "play", target: spot };
  if (t.kind === "farm") return { kind: "play", target: "farm" };
  if (t.kind === "stove") return { kind: "play", target: "kitchen" };
  if (SCENERY.some((h) => L.startsWith(h))) return { kind: "scenery", target: null };
  if (t.kind === "bridge") return { kind: "scenery", target: null };
  return { kind: "unknown", target: null };
}
/** 街の入口の id（`site/components/island/layout.ts` の PLACES）。家の鍵が街の入口か遊びの施設かを分ける */
const TOWN = new Set(["friends", "streams", "map", "kitchen", "apps", "legends", "about", "goods", "board"]);
const KIND_NAME = { building: "建物（家・施設）", plot: "名所の区画", play: "遊びの場所の物", scenery: "景色（押す物ではない）", unknown: "わからない（表に無い）" };

/* ---- 開く・読む ------------------------------------------------------------- */

const urlOf = (path) => {
  const u = at(path);
  return u + (u.includes("?") ? "&" : "?") + "gamemock=1";
};

/** 面の移動の頼み（入口の面へ出る）を止めて、見た道を控える */
async function holdLeave(ctx, rec) {
  await ctx.route("**/*", async (r) => {
    const req = r.request();
    const u = new URL(req.url());
    const rsc = u.searchParams.has("_rsc") && !req.headers()["next-router-prefetch"];
    const doc = req.isNavigationRequest() && req.frame() === req.frame().page()?.mainFrame() && rec.armed;
    if ((rsc || doc) && rec.armed && !/^\/(index(\.html|\.txt)?)?$/.test(u.pathname)) {
      rec.left.push(u.pathname);
      return r.fulfill({ status: 204, body: "" });
    }
    return r.fallback();
  });
}

async function openIsle(p, rec) {
  rec.armed = false;
  await p.goto(urlOf("/"), { waitUntil: "load", timeout: 60000 }).catch(() => {});
  await p.waitForSelector(".gi-walk", { state: "visible", timeout: 30000 });
  await p.click(".gi-walk");
  await p.waitForFunction(
    () => {
      const f = document.querySelector(".gi-frame");
      return !!(f && f.dataset.view === "near" && f.dataset.live && window.__gameCam && window.__gameScene && !window.__gameCam.get().moving);
    },
    null,
    { timeout: 90000 },
  );
  await p.waitForTimeout(1200);
  rec.armed = true;
}

async function toFar(p) {
  await p.evaluate(() => window.__gameScene.mode("far"));
  await p.waitForFunction(() => document.querySelector(".gi-frame")?.dataset.view === "far" && !window.__gameCam.get().moving, null, { timeout: 30000 });
  await p.waitForTimeout(900);
}

/** いま出ている反応（板・お知らせ・面の移動）。押す前と比べる */
const STATE = `(() => {
  const band = document.querySelector(".play-band.is-say");
  const sheet = document.querySelector(".play-sheets");
  return {
    sheet: sheet ? (sheet.querySelector("h2")?.textContent || "板") + (sheet.querySelector("[data-plot]")?.getAttribute("data-plot") ? "#" + sheet.querySelector("[data-plot]").getAttribute("data-plot") : "") : null,
    say: band ? band.textContent.trim() : null,
    path: location.pathname,
    act: document.querySelector(".play-act")?.textContent?.trim() ?? null,
    focus: window.__gameCam?.get().focus ?? null,
  };
})()`;
/** 押す前の姿（いま出ている反応と、面の移動の頼みを数え始める位置） */
const beforeOf = async (p, rec) => ({ ...(await p.evaluate(STATE)), left: rec.left.length });

async function settleReaction(p, rec, before) {
  /* 移動の頼みは押した直後に出るので、数え始めは押す前（`before.left`） */
  const n0 = before.left;
  const t0 = Date.now();
  while (Date.now() - t0 < WAIT_MS) {
    await p.waitForTimeout(150);
    const s = await p.evaluate(STATE);
    if (rec.left.length > n0) return { how: "面へ出る", what: rec.left[rec.left.length - 1] };
    if (s.path !== before.path) return { how: "面へ出る", what: s.path };
    if (s.sheet && s.sheet !== before.sheet) return { how: "板が開く", what: s.sheet };
    if (s.say && s.say !== before.say) return { how: "お知らせ", what: s.say };
  }
  return null;
}

/**
 * 開いた板と、住人のほうから声をかけてきた会話（`.gt`。1ページに1回）を閉じる（次の押す先の邪魔をしない。
 * 会話のあいだは決めるボタンが出ない）
 */
async function tidy(p) {
  for (let i = 0; i < 4; i++) {
    const open = await p.evaluate(() => ({ sheet: !!document.querySelector(".play-sheets"), talk: !!document.querySelector(".gt") }));
    if (!open.sheet && !open.talk) break;
    if (open.talk) await p.click(".gt-close", { timeout: 1500 }).catch(() => p.keyboard.press("Escape"));
    else await p.keyboard.press("Escape");
    await p.waitForTimeout(400);
  }
}

/* ---- 押す先を集める --------------------------------------------------------- */

/** 描かれた物（`__gameCam.things`）と、区画の立つ所（`__gameScene.spots` の plot:*）を、押す先ごとにまとめる */
async function targetsOf(p) {
  const raw = await p.evaluate(() => {
    const c = window.__gameCam.get();
    const things = window.__gameCam.things().map((t) => ({
      label: t.label,
      kind: t.kind,
      /* 枠の中の px の矩形 → ワールド単位（いまの視野の左上と倍率から） */
      w: [c.x0 + t.b[0] / c.s, c.y0 + t.b[1] / c.s, c.x0 + t.b[2] / c.s, c.y0 + t.b[3] / c.s],
    }));
    return { things, spots: window.__gameScene.spots() };
  });
  const by = new Map();
  const count = { building: 0, plot: 0, play: 0, scenery: 0, person: 0, unknown: 0 };
  const unknown = new Set();
  for (const t of raw.things) {
    const c = classify(t);
    count[c.kind]++;
    if (c.kind === "unknown") unknown.add(t.label);
    if (!c.target) continue;
    const g = by.get(c.target) ?? { target: c.target, kind: c.kind, labels: [], boxes: [] };
    g.labels.push(t.label);
    g.boxes.push(t.w);
    by.set(c.target, g);
  }
  /* 置かれていない区画は描かれていない（直す前）。立つ所だけ在るので、押す先として足し、「描かれていない」と控える */
  for (const s of raw.spots) {
    if (!s.id.startsWith("plot:")) continue;
    if (!by.has(s.id)) by.set(s.id, { target: s.id, kind: "plot", labels: [], boxes: [], undrawn: true });
  }
  const spot = new Map(raw.spots.map((s) => [s.id, s]));
  for (const g of by.values()) {
    const s = spot.get(g.target);
    if (s) g.stand = [s.x, s.y];
    else if (g.boxes.length) {
      /* 遊び場の一覧に無い施設（種の小屋・動物病院・鶏小屋）は、絵の足元のまん中の 34 単位前（島の定義の立つ所と同じ） */
      const b = g.boxes[0];
      g.stand = [(b[0] + b[2]) / 2, b[3] + 34];
    }
  }
  return { targets: [...by.values()], count, unknown: [...unknown] };
}

/* ---- 近景: 前に立って、決めるボタンを押す ----------------------------------- */

async function pressNear(p, rec, g, s0) {
  await tidy(p);
  await p.evaluate(([x, y, s]) => window.__gameScene.peek(x, y, s), [g.stand[0], g.stand[1], s0]);
  await p.waitForTimeout(700);
  /* 立ったとたんに住人が声をかけてきたら閉じて、立ち直す */
  if (await p.$(".gt")) {
    await tidy(p);
    await p.waitForTimeout(500);
  }
  const before = await beforeOf(p, rec);
  /* 決めるボタンが、この押す先を指しているか（指していなければ、ほかの物の札。この物は押せていない） */
  const mine = before.focus === g.target || (g.target === "errand" && before.focus === "coop") || (g.target === "coop" && before.focus === "errand");
  if (!before.act || !mine) {
    dbg("   立った所", JSON.stringify(await p.evaluate(() => ({ w: window.__gameScene?.where(), view: document.querySelector(".gi-frame")?.dataset.view, path: location.pathname }))));
    return { ok: false, why: before.act ? `決めるボタンがほかを指す（${before.focus}）` : "決めるボタンが出ない" };
  }
  await p.click(".play-act").catch(() => {});
  const r = await settleReaction(p, rec, before);
  if (!r) return { ok: false, why: `「${before.act}」を押しても何も起きない` };
  dbg("   押した", JSON.stringify(r));
  return { ok: true, why: `${before.act} → ${r.how}（${r.what}）`, r };
}

/* ---- 全景: 絵の上を押す ----------------------------------------------------- */

/** 物の矩形の中で、押せる点（いちばん上が島の面か入口のリンク）を探す。無ければ null */
async function tapPoint(p, g) {
  return p.evaluate((boxes) => {
    const c = window.__gameCam.get();
    const world = document.querySelector(".gi-world").getBoundingClientRect();
    const ok = (x, y) => {
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
      const e = document.elementFromPoint(x, y);
      return !!e && (e.classList.contains("gi-surface") || !!e.closest(".gi-door"));
    };
    let best = null;
    for (const b of boxes) {
      const x0 = (b[0] - c.x0) * c.s + world.left;
      const y0 = (b[1] - c.y0) * c.s + world.top;
      const x1 = (b[2] - c.x0) * c.s + world.left;
      const y1 = (b[3] - c.y0) * c.s + world.top;
      if (x1 - x0 < 3 || y1 - y0 < 3) continue;
      const cx = (x0 + x1) / 2;
      const cy = y0 + (y1 - y0) * 0.6;
      for (const fy of [0.6, 0.45, 0.75, 0.3, 0.85]) for (const fx of [0.5, 0.35, 0.65, 0.2, 0.8]) {
        const x = x0 + (x1 - x0) * fx;
        const y = y0 + (y1 - y0) * fy;
        if (!ok(x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (!best || d < best.d) best = { x, y, d };
      }
    }
    return best;
  }, g.boxes);
}

async function pressFar(p, rec, g) {
  await tidy(p);
  if (g.undrawn || !g.boxes.length) return { ok: false, why: "描かれていない（雪原のまま）", undrawn: true };
  const pt = await tapPoint(p, g);
  if (!pt) return { ok: null, why: "画面の外か、道具に覆われている" };
  const before = await beforeOf(p, rec);
  await p.mouse.click(pt.x, pt.y);
  const r = await settleReaction(p, rec, before);
  if (!r) return { ok: false, why: "押しても何も起きない" };
  return { ok: true, why: `${r.how}（${r.what}）`, r };
}

/* ---- 回す ------------------------------------------------------------------- */

if (!LOCAL) {
  console.log(`！ ${ORIGIN} は手元の配りではない。口の見本（?gamemock=1）は 127.0.0.1・localhost でしか開かないので、測れない`);
  process.exit(2);
}

const b = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});

async function session(w, h) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await offline(ctx);
  const rec = { armed: false, left: [] };
  await holdLeave(ctx, rec);
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
  await openIsle(p, rec);
  return { ctx, p, rec, errs };
}

/** 1つの見えかたで、押す先を全部押す */
async function runView(view) {
  const wide = view === "farwide";
  const S = await session(wide ? 1280 : 390, wide ? 800 : 844);
  const { p, rec } = S;
  const s0 = await p.evaluate(() => window.__gameCam.get().s);
  const { targets, count, unknown } = await targetsOf(p);
  /* 対照の2点（何も無い雪原・街の入口の家）を先に押す */
  const control = { dead: null, live: null };
  if (view === "near") {
    /* 雪原: 降り立つ点から北の山すそ（建物も遊び場も無い）。街の入口: いちばん近い入口の家 */
    const where = await p.evaluate(() => window.__gameScene.where());
    const snow = await p.evaluate(() => {
      const sp = window.__gameScene.spots();
      /* 遊び場の立つ所からいちばん遠い、島の中の点（格子で探す） */
      let best = null;
      for (let x = 1200; x <= 5600; x += 200)
        for (let y = 700; y <= 3100; y += 150) {
          const d = Math.min(...sp.map((s) => Math.hypot(s.x - x, (s.y - y) * 1.4)));
          if (!best || d > best.d) best = { x, y, d };
        }
      return best;
    });
    await p.evaluate(([x, y, s]) => window.__gameScene.peek(x, y, s), [snow.x, snow.y, s0]);
    await p.waitForTimeout(700);
    const st = await p.evaluate(STATE);
    control.dead = !st.act ? "何も起きない（決めるボタンが出ない）" : `反応あり（${st.act}）`;
    const town = targets.find((g) => g.target.startsWith("town:"));
    const r = town ? await pressNear(p, rec, town, s0) : { ok: false, why: "街の入口が無い" };
    control.live = r.ok ? `反応あり（${r.why}）` : `何も起きない（${r.why}）`;
    dbg("対照", JSON.stringify(control), "降りた所", JSON.stringify(where));
  } else {
    await toFar(p);
    /* 雪原: 枠の中で、いちばん上が島の面で、どの物の矩形にも入らない点 */
    const pt = await p.evaluate(() => {
      const c = window.__gameCam.get();
      const world = document.querySelector(".gi-world").getBoundingClientRect();
      const boxes = window.__gameCam.things().map((t) => t.b);
      for (let fy = 0.3; fy < 0.9; fy += 0.05)
        for (let fx = 0.1; fx < 0.9; fx += 0.05) {
          const x = world.left + world.width * fx;
          const y = world.top + world.height * fy;
          if (y > innerHeight) continue;
          const e = document.elementFromPoint(x, y);
          if (!e || !e.classList.contains("gi-surface")) continue;
          const lx = x - world.left;
          const ly = y - world.top;
          if (boxes.some((b) => lx >= b[0] - 6 && lx <= b[2] + 6 && ly >= b[1] - 6 && ly <= b[3] + 6)) continue;
          return { x, y, c: c.s };
        }
      return null;
    });
    if (pt) {
      const before = await beforeOf(p, rec);
      await p.mouse.click(pt.x, pt.y);
      const r = await settleReaction(p, rec, before);
      control.dead = r ? `反応あり（${r.how}）` : "何も起きない";
    } else control.dead = "雪原の点が見つからない";
    const town = targets.find((g) => g.target.startsWith("town:") && g.boxes.length);
    const r = town ? await pressFar(p, rec, town) : { ok: false, why: "街の入口が無い" };
    control.live = r.ok ? `反応あり（${r.why}）` : `何も起きない（${r.why}）`;
  }
  const rows = [];
  for (const g of targets) {
    const r = view === "near" ? await pressNear(p, rec, g, s0) : await pressFar(p, rec, g);
    rows.push({ ...g, r });
    dbg(view, g.target, r.ok === true ? "○" : r.ok === null ? "－" : "×", r.why);
    /* 区画を押して開いた板を撮る（近景と全景の 390 幅。直した姿の確かめ） */
    if (SHOT && r.ok && g.kind === "plot" && r.r?.how === "板が開く" && !rows.some((x) => x !== rows[rows.length - 1] && x.kind === "plot" && x.r.shot)) {
      if (view !== "farwide") {
        mkdirSync(SHOT, { recursive: true });
        await p.waitForTimeout(500);
        await p.screenshot({ path: `${SHOT}/board-${view}-${g.target.replace(":", "_")}.png` });
        r.shot = true;
      }
    }
  }
  const out = { view, count, unknown, control, rows, errs: S.errs };
  if (SHOT && view !== "farwide") {
    await tidy(p);
    if (view === "near") {
      /* 置かれていない区画の前に立った1枚（建設前の姿） */
      const yet = rows.find((x) => x.kind === "plot" && (x.undrawn || /予定/.test(x.r.why)));
      if (yet) {
        await p.evaluate(([x, y, s]) => window.__gameScene.peek(x, y, s), [yet.stand[0], yet.stand[1], s0]);
        await p.waitForTimeout(2500);
        await p.screenshot({ path: `${SHOT}/near-${yet.target.replace(":", "_")}.png` });
      }
    } else {
      await p.screenshot({ path: `${SHOT}/far-390.png` });
    }
  }
  await S.ctx.close();
  return out;
}

const res = [];
for (const v of VIEWS) {
  try {
    res.push(await runView(v));
  } catch (e) {
    console.log(`！ ${v} を測れない: ${String(e).slice(0, 200)}`);
    await b.close();
    process.exit(2);
  }
}
await b.close();

/* ---- 表にする --------------------------------------------------------------- */

const VNAME = { near: "近景 390×844", far: "全景 390×844", farwide: "全景 1280×800" };
let bad = 0;
let blind = 0;
console.log(`${ORIGIN}  押せそうに見える物を押した（${new Date().toISOString().slice(0, 16)}Z）`);
for (const o of res) {
  console.log(`\n■ ${VNAME[o.view]}`);
  console.log(`  対照: 雪原 → ${o.control.dead} ／ 街の入口 → ${o.control.live}`);
  if (!/^何も起きない/.test(o.control.dead ?? "") || !/^反応あり/.test(o.control.live ?? "")) {
    console.log("  ！ 対照が外れた（雪原は何も起きない・街の入口は反応あり、と読めない）。この見えかたの数は読めない");
    blind++;
  }
  const c = o.count;
  console.log(`  描かれた物: 建物 ${c.building}・名所の区画 ${c.plot}・遊びの場所の物 ${c.play}・景色 ${c.scenery}・人 ${c.person}・わからない ${c.unknown}`);
  if (o.unknown.length) {
    console.log(`  ！ 表に無い置き物（区分を決めて CLASS に足す）: ${o.unknown.join(" ")}`);
    bad++;
  }
  console.log("  | 区分 | 押す先 | 反応あり | 何も起きない | うち描かれていない | 画面の外 |");
  console.log("  | --- | ---: | ---: | ---: | ---: | ---: |");
  for (const k of ["building", "plot", "play"]) {
    const rs = o.rows.filter((r) => r.kind === k);
    const yes = rs.filter((r) => r.r.ok === true).length;
    const no = rs.filter((r) => r.r.ok === false).length;
    const und = rs.filter((r) => r.r.ok === false && (r.undrawn || r.r.undrawn)).length;
    const off = rs.filter((r) => r.r.ok === null).length;
    console.log(`  | ${KIND_NAME[k]} | ${rs.length} | ${yes} | ${no} | ${und} | ${off} |`);
  }
  const fails = o.rows.filter((r) => r.r.ok === false);
  bad += fails.length;
  for (const r of fails) console.log(`    × ${r.target}: ${r.r.why}`);
  if (o.errs.length) console.log(`  ！ JSエラー ${o.errs.length}: ${o.errs[0]}`);
}
const total = res.reduce((n, o) => n + o.rows.filter((r) => r.r.ok === false).length, 0);
console.log(`\n押せそうに見えて何も起きない: ${total}件（${res.map((o) => `${VNAME[o.view]} ${o.rows.filter((r) => r.r.ok === false).length}`).join("・")}）`);
if (blind) process.exit(2);
process.exit(bad ? 1 : 0);
