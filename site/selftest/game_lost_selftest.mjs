/**
 * 歩く画面が**描く置き場（WebGL）を失ったまま戻らない**とき、段を上げてその場で作り直させることの見張り（`site/components/game/guard.ts` の `watchLost`）。
 *
 *     node site/selftest/game_lost_selftest.mjs
 *     BREAK=bubble node site/selftest/game_lost_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## なぜ要るか（2026-12-11 の付箋「画面が一部しか表示されない」）
 *
 * 記憶の足りない端末では、ページは生きたまま描く置き場だけを取り上げられることがある。島の絵が消えて、
 * 上に重ねた札とボタンだけが残る。戻ってくれば Pixi が描き直すが、戻らなければそのまま止まる。
 * 落ちたページの逃げ道（決定の記録 0076・`markRunning`）はページごと消えたときしか拾わないので、こちらを足した。
 *
 * ## 足（6本）
 *
 *  1. giveup   見えているあいだに失い、待つ長さのうちに戻らない → 段を**ちょうど1つ**上げて呼び手に知らせる（1回だけ）。
 *              歩く画面の順（段を読む → 印を置く → 見張る）で回し、置いた印を「前に落ちた」と二重に数えない
 *  2. restore  失っても待つ長さのうちに戻れば、何もしない
 *  3. hidden   裏へ回したあいだに失うのは数えない。裏のまま戻らなくても知らせない。見えるところへ戻って、なお戻らなければ知らせる
 *  4. away     見えているあいだに失って、待つ長さのうちに裏へ回したら、裏にいるあいだは知らせない
 *  5. reload   知らせたあと読み直した次のページは、上げた段で始まる。いちばん軽い段より上には上げない
 *
 *  6. tier     端末の手がかりで軽い段から動いていたら、**動いていた段**の1つ上へ上げる（失ったときも、落ちたときも）。
 *              呼んだあとも見張り続け、作り直した描き手がまた失えばもう1つ上げる
 *
 * guard.ts は**その場で TypeScript から JS に落として**動かす（写しを置かない）。時計・window・document・
 * 画布の箱は偽物。画布の出来事は泡立たないので、偽の箱は捕まえる側（capture）の受け手にしか届けない（本物と同じ）。
 *
 * ## 対照（わざと壊すと、狙った足だけが落ちる）
 *
 * `BREAK=<名前>` で、その写しだけで回して終了コード 1 を返す。名前なしで回すと、全部の対照が狙った足だけを
 * 赤くすることも見る。
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const SRC = readFileSync(join(SITE, "components", "game", "guard.ts"), "utf8");

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

let ts;
try {
  ts = createRequire(join(SITE, "package.json"))("typescript");
} catch {
  stop("site/node_modules に typescript がありません（cd site && npm ci）");
}

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足（並び）, 元の字, 置き換える字] */
const CONTROLS = [
  ["bubble", ["giveup", "hidden", "reload", "tier"], 'host.addEventListener("webglcontextlost", lost, true);', 'host.addEventListener("webglcontextlost", lost);'],
  ["noup", ["giveup", "reload", "tier"], "const lv = Math.min(LITE_MAX, Math.max(liteLevel(), cur) + 1) as Lite;", "const lv = liteLevel();"],
  ["nowait", ["restore", "hidden"], "    down = false;\n    window.clearTimeout(timer);\n", ""],
  ["nocur", ["tier"], "Math.max(liteLevel(), cur) + 1", "liteLevel() + 1"],
  ["nolv", ["tier"], "Math.max(lv, Number(run!.lv) || 0) + 1", "lv + 1"],
  ["inback", ["hidden"], 'if (document.visibilityState !== "hidden") arm();', "arm();"],
  ["keepon", ["away"], 'if (document.visibilityState === "hidden") window.clearTimeout(timer);', 'if (document.visibilityState === "hidden") void 0;'],
];
const LEGS = ["giveup", "restore", "hidden", "away", "reload", "tier"];
const LOST_MS = Number((SRC.match(/const LOST_MS = (\d+);/) || [])[1]);
if (!LOST_MS) stop("guard.ts に LOST_MS が見つかりません");

/* ---------------------------------------------------------------- 偽の世界 */

/** 偽の localStorage（ページをまたいで残す） */
function makeStore(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

/** 偽の時計。ページをまたいで1本（読み直したあとも同じ時の流れ） */
const clock = { now: 1_000_000 };
Date.now = () => clock.now;

/** 1ページぶんの偽の世界。src（guard.ts の写し）をここで動かす */
function page(src, store) {
  let seq = 0;
  const timers = new Map();
  const ls = new Map();
  const on = (map) => (t, f, cap) => {
    if (!map.has(t)) map.set(t, []);
    map.get(t).push({ f, cap: cap === true || (cap && cap.capture === true) });
  };
  const off = (map) => (t, f) => map.set(t, (map.get(t) || []).filter((x) => x.f !== f));
  const docL = new Map();
  const doc = {
    visibilityState: "visible",
    addEventListener: on(docL),
    removeEventListener: off(docL),
  };
  const win = {
    localStorage: store,
    setTimeout: (f, ms) => (timers.set(++seq, { f, at: clock.now + ms }), seq),
    clearTimeout: (id) => timers.delete(id),
    setInterval: () => 0,
    clearInterval: () => {},
    addEventListener: on(ls),
    removeEventListener: off(ls),
  };
  const hostL = new Map();
  const host = { addEventListener: on(hostL), removeEventListener: off(hostL) };
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", "window", "document", js)(mod, mod.exports, win, doc);
  const g = mod.exports;
  const w = {
    g,
    store,
    host,
    /** 画布から出来事が来る（泡立たない。捕まえる側の受け手だけに届く） */
    canvas(type) {
      for (const x of hostL.get(type) || []) if (x.cap) x.f({ type });
    },
    hide(h) {
      doc.visibilityState = h ? "hidden" : "visible";
      for (const x of docL.get("visibilitychange") || []) x.f({});
    },
    /** 時計を進め、来た時刻の手番を順に呼ぶ */
    pass(ms) {
      const end = clock.now + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        clock.now = due[1].at;
        timers.delete(due[0]);
        due[1].f();
      }
      clock.now = end;
    },
    /** ページを閉じる（読み直す前。歩く画面の印を消す） */
    unload() {
      for (const x of ls.get("pagehide") || []) x.f({});
    },
    listeners: () => [...hostL.values()].flat().length,
  };
  return w;
}

/* ---------------------------------------------------------------- 足 */

function lvOf(store) {
  try {
    return JSON.parse(store.getItem("gi-walk-lite") || "null")?.lv ?? 0;
  } catch {
    return -1;
  }
}

function legs(src) {
  const out = {};
  const check = (name, fn) => {
    try {
      const why = fn();
      out[name] = why ? `NG ${why}` : "ok";
    } catch (e) {
      out[name] = `NG 投げた: ${e && e.message}`;
    }
  };

  check("giveup", () => {
    const store = makeStore();
    const { w, lite, gave } = start(src, store);
    if (lite !== 0) return `始めの段が ${lite}`;
    w.canvas("webglcontextlost");
    w.pass(LOST_MS - 1);
    if (gave() !== 0) return "待つ長さの前に知らせた";
    w.pass(LOST_MS * 3);
    if (gave() !== 1) return `知らせた回数 ${gave()}（1 のはず）`;
    if (lvOf(store) !== 1) return `段 ${lvOf(store)}（1 のはず）`;
    return "";
  });

  check("restore", () => {
    const store = makeStore();
    const { w, gave } = start(src, store);
    w.canvas("webglcontextlost");
    w.pass(Math.floor(LOST_MS / 2));
    w.canvas("webglcontextrestored");
    w.pass(LOST_MS * 5);
    if (gave() !== 0) return "戻ったのに知らせた";
    if (lvOf(store) !== 0) return `段が ${lvOf(store)} に上がった`;
    return "";
  });

  check("hidden", () => {
    const store = makeStore();
    const { w, gave } = start(src, store);
    w.hide(true);
    w.canvas("webglcontextlost");
    w.pass(60_000);
    if (gave() !== 0) return "裏にいるあいだに知らせた";
    w.hide(false);
    w.pass(LOST_MS - 1);
    if (gave() !== 0) return "戻ってすぐ知らせた（待たずに）";
    w.pass(LOST_MS);
    if (gave() !== 1) return `見えるところへ戻って戻らないのに知らせない（${gave()} 回）`;
    // 裏で失って裏で戻ったものは数えない
    const s2 = makeStore();
    const b = start(src, s2);
    b.w.hide(true);
    b.w.canvas("webglcontextlost");
    b.w.pass(10_000);
    b.w.canvas("webglcontextrestored");
    b.w.hide(false);
    b.w.pass(LOST_MS * 3);
    if (b.gave() !== 0) return "裏で失って裏で戻ったのに知らせた";
    return "";
  });

  check("away", () => {
    const store = makeStore();
    const { w, gave } = start(src, store);
    w.canvas("webglcontextlost");
    w.pass(Math.floor(LOST_MS / 4));
    w.hide(true);
    w.pass(LOST_MS * 10);
    if (gave() !== 0) return "裏へ回したあとに知らせた";
    return "";
  });

  check("reload", () => {
    const store = makeStore();
    const a = start(src, store);
    a.w.canvas("webglcontextlost");
    a.w.pass(LOST_MS * 2);
    if (a.gave() !== 1) return `1枚目で知らせない（${a.gave()} 回）`;
    a.w.unload();
    const b = start(src, store);
    if (b.lite !== 1) return `読み直した次のページの段 ${b.lite}（1 のはず）`;
    // いちばん軽い段で止まる
    const s3 = makeStore({ "gi-walk-lite": JSON.stringify({ lv: 3, t: clock.now }) });
    const c = start(src, s3);
    c.w.canvas("webglcontextlost");
    c.w.pass(LOST_MS * 2);
    if (lvOf(s3) !== 3) return `段が ${lvOf(s3)} になった（3 で止まるはず）`;
    // 止めたあとは何も受けない
    const s4 = makeStore();
    const d = start(src, s4);
    d.unwatch();
    if (d.w.listeners() !== 0) return `止めたのに受け手が ${d.w.listeners()} 残る`;
    return "";
  });

  check("tier", () => {
    const store = makeStore();
    const a = start(src, store, 1);
    a.w.canvas("webglcontextlost");
    a.w.pass(LOST_MS * 2);
    if (lvOf(store) !== 2) return `段 1 で動いていて失ったのに、段 ${lvOf(store)}（2 のはず）`;
    a.w.canvas("webglcontextlost");
    a.w.pass(LOST_MS * 2);
    if (a.gave() !== 2 || lvOf(store) !== 3) return `作り直したあとにまた失った: 知らせ ${a.gave()} 回・段 ${lvOf(store)}（2 回・3 のはず）`;
    /* 段 1 で動いていたページが、印を残したまま落ちた（pagehide が来ない） */
    const s2 = makeStore();
    start(src, s2, 1);
    clock.now += 5000;
    const b = start(src, s2);
    if (b.lite !== 2) return `段 1 で動いていて落ちた次のページが、段 ${b.lite}（2 のはず）`;
    if (!b.w.g.crashed()) return "落ちたあとのページで crashed が偽";
    return "";
  });

  return out;
}

/** 歩く画面の順に起こす（`begin.ts`: 段を読む → 印を置く → 見張る） */
function start(src, store, tier = 0) {
  const w = page(src, store);
  const lite = w.g.liteLevel();
  if (tier) w.g.noteTier(tier);
  w.g.markRunning();
  let gave = 0;
  const unwatch = w.g.watchLost(w.host, () => gave++);
  return { w, lite, gave: () => gave, unwatch };
}

/* ---------------------------------------------------------------- 回す */

function patched(ctl) {
  if (!SRC.includes(ctl[2])) stop(`対照 ${ctl[0]} の元の字が guard.ts に見つかりません（直したら対照も直す）`);
  return SRC.replace(ctl[2], ctl[3]);
}

const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only) ?? stop(`知らない BREAK: ${only}`);
  console.log(`# 描く置き場を失ったときの逃げ道（BREAK=${only}）`);
  const r = legs(patched(ctl));
  let bad = 0;
  for (const n of LEGS) {
    console.log(`  ${r[n] === "ok" ? "ok" : r[n]}  ${n}`);
    if (r[n] !== "ok") bad++;
  }
  process.exit(bad ? 1 : 0);
}

console.log("# 描く置き場（WebGL）を失ったまま戻らないとき、段を上げて作り直させる");
const r = legs(SRC);
let bad = 0;
for (const n of LEGS) {
  console.log(`  ${r[n] === "ok" ? "ok" : r[n]}  ${n}`);
  if (r[n] !== "ok") bad++;
}
console.log("# 対照: 守りを1本ずつ外すと、狙った足だけが落ちる");
for (const ctl of CONTROLS) {
  const rr = legs(patched(ctl));
  const red = LEGS.filter((n) => rr[n] !== "ok");
  const good = red.join(",") === ctl[1].join(",");
  if (!good) bad++;
  console.log(`  ${good ? "ok" : "NG"}   BREAK=${ctl[0]} → ${good ? `落ちたのは ${red.join("・")} だけ` : `落ちた: [${red.join(", ")}] 狙い: [${ctl[1].join(", ")}]`}`);
}
console.log(`\n足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
