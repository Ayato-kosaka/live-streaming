/**
 * 歩く画面を**端末に合わせる段**の見張り（`site/components/game/tier.ts`・`begin.ts`。決定の記録 0108・G-158・G-159）。
 *
 *     node site/selftest/game_tier_selftest.mjs
 *     BREAK=nolock node site/selftest/game_tier_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 足（7本）
 *
 *  1. table    段の表が、下へ行くほど重くならない（細かさ・地面・建物・雪・人数・回数）。いちばん下の段は WebGL を使わず、
 *              それでも地面・住人を持つ（歩けない段を作らない）
 *  2. device   端末の手がかりから、はじめの段が決めたとおりになる（iPhone は記憶の量を出さないので画面の大きさから）
 *  3. down     重いフレームが続けば1つずつ下がり、描き手を作り直さずに替えられる段（2）で止まる。1回の引っかかりでは下がらない
 *  4. up       余裕が続けば戻る。始めた段より上へは戻さない。描く仕事が詰まっていれば戻さない
 *  5. flip     戻してすぐまた重くなったら、その回はもう戻さない（行き来をくり返さない）
 *  6. again    その場の作り直し: 描く置き場を失う・描くたびに投げる・WebGL を作れないとき、軽い段で作り直し、
 *              立っている所と近景を引き継ぐ。ページは読み直さない
 *  7. resume   落ちた・読み直した・ログインの画面から戻ってきたページは同じ所から続ける。古い控え・ほかの面・ふつうに開いた面・続けて落ちる端末では続けない
 *
 * 2枚とも**その場で TypeScript から JS に落として**動かす（写しを置かない）。時計・window・document は偽物。
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");
const ts = createRequire(join(SITE, "package.json"))("typescript");
const SRC = Object.fromEntries(["tier", "guard", "begin"].map((n) => [n, readFileSync(join(GAME, `${n}.ts`), "utf8")]));
/** ログインの画面へ面ごと移った印の鍵。書く側（`lib/auth.tsx`）から読む */
const AWAY = /const AWAY = "([^"]+)";/.exec(readFileSync(join(GAME, "..", "..", "lib", "auth.tsx"), "utf8"))?.[1] ?? "?";
const LEGS = ["table", "device", "down", "up", "flip", "again", "resume"];

/** [名前, 落ちるはずの足, 書き換える1枚, 元の字, 置き換える字] */
const CONTROLS = [
  ["heavy3", ["table"], "tier", 'canvas: true', 'canvas: false'],
  ["noios", ["device"], "tier", "if (isApple(s)) {", "if (false) {"],
  ["once", ["down"], "tier", "const SLOW_RUNS = 2;", "const SLOW_RUNS = 1;"],
  ["over", ["up"], "tier", "if (tier <= start || locked", "if (tier <= 0 || locked"],
  ["nolock", ["flip"], "tier", "if (now - raisedAt < REGRET_MS) locked = true;", ""],
  ["nokeep", ["again"], "begin", "start = { x: w.x, y: w.y, near: w.mode === \"near\" };", ""],
  ["noveil", ["again"], "begin", "if (cur) cover(true);", ""],
  ["signin", ["resume"], "begin", " && !backFromSignin()", ""],
  ["loop", ["resume"], "begin", "if (n >= AGAIN_MAX) return false;", ""],
];

const clock = { now: 1_000_000 };
Date.now = () => clock.now;

function load(src, deps, win, doc) {
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", "require", "window", "document", "navigator", "performance", js)(mod, mod.exports, (n) => deps[n], win, doc, win.navigator, win.performance);
  return mod.exports;
}

/** 1ページぶんの偽の世界 */
function page(src, store, { search = "", path = "/", type = "navigate", nav = {}, session = {} } = {}) {
  let seq = 0;
  const timers = new Map();
  const bag = () => {
    const m = new Map();
    return {
      add: (t, f) => m.set(t, [...(m.get(t) || []), f]),
      del: (t, f) => m.set(t, (m.get(t) || []).filter((x) => x !== f)),
      fire: (t, e = {}) => (m.get(t) || []).forEach((f) => f(e)),
    };
  };
  const W = bag();
  const D = bag();
  const H = bag();
  /** いま掛かっている幕の数 */
  let veils = 0;
  const el = () => ({ setAttribute() {}, appendChild: (c) => c, remove: () => (veils -= 1) });
  const doc = { visibilityState: "visible", addEventListener: D.add, removeEventListener: D.del, createElement: el };
  const every = [];
  const win = {
    sessionStorage: { getItem: (k) => session[k] ?? null, setItem() {}, removeItem() {} },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    location: { pathname: path, search, hostname: "127.0.0.1", reload: () => (w.reloads += 1) },
    navigator: { userAgent: "Chrome", maxTouchPoints: 0, ...nav },
    screen: { width: 1440, height: 900 },
    devicePixelRatio: 1,
    performance: { now: () => clock.now, getEntriesByType: () => [{ type }] },
    setTimeout: (f, ms) => (timers.set(++seq, { f, at: clock.now + ms }), seq),
    clearTimeout: (id) => timers.delete(id),
    setInterval: (f, ms) => (every.push({ f, ms, next: clock.now + ms }), every.length),
    clearInterval: (id) => id && (every[id - 1].f = () => {}),
    requestAnimationFrame: (f) => win.setTimeout(f, 16),
    addEventListener: W.add,
    removeEventListener: W.del,
  };
  const host = { addEventListener: H.add, removeEventListener: H.del, appendChild: () => (veils += 1), dataset: {} };
  const tier = load(src.tier, {}, win, doc);
  const guard = load(src.guard, {}, win, doc);
  const begin = load(src.begin, { "./guard": guard, "./tier": tier, "./local": { onLocal: () => search !== "" } }, win, doc);
  const w = {
    tier,
    guard,
    begin,
    host,
    reloads: 0,
    veils: () => veils,
    lose: () => H.fire("webglcontextlost"),
    leave: () => W.fire("pagehide"),
    pass(ms) {
      const end = clock.now + ms;
      while (clock.now < end) {
        clock.now = Math.min(end, clock.now + 100);
        for (const [id, t] of [...timers]) if (t.at <= clock.now) (timers.delete(id), t.f());
        for (const e of every) if (e.next <= clock.now) ((e.next = clock.now + e.ms), e.f());
      }
    },
  };
  return w;
}
const settle = () => new Promise((ok) => setImmediate(ok));

/** 偽の描き手を起こす */
function run(w, { failBelow = 0, island = "v4" } = {}) {
  const log = [];
  const puts = [];
  const pos = { x: 100, y: 200, mode: "near" };
  const stop = w.begin.runScene({
    host: w.host,
    island,
    make: async (b) => {
      log.push(b);
      if (b.tier < failBelow) throw new Error("no webgl");
      if (b.start) ((pos.x = b.start.x), (pos.y = b.start.y));
      return { where: () => ({ ...pos }), destroy: () => {} };
    },
    put: (s) => puts.push(!!s),
  });
  return { log, puts, pos, stop };
}

const base = { memory: null, cores: null, short: 390, long: 844, dpr: 3, touch: true, ua: "", save: false };
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1";
/** [何の端末か, 手がかり, はじめの段] */
const DEVICES = [
  ["iPhone 15・16（393×852）", { ua: IOS, short: 393, long: 852 }, 0],
  ["iPhone 12・13（390×844）", { ua: IOS }, 1],
  ["iPhone 13 mini（375×812）", { ua: IOS, short: 375, long: 812 }, 1],
  ["iPhone 11（414×896）", { ua: IOS, short: 414, long: 896 }, 1],
  ["iPhone SE（375×667）", { ua: IOS, short: 375, long: 667 }, 1],
  ["初代 iPhone SE（320×568）", { ua: IOS, short: 320, long: 568 }, 2],
  ["iPhone 15 の YouTube の中の窓", { ua: `${IOS} YouTube/19.0`, short: 393, long: 852 }, 1],
  ["iPad（Macintosh と名乗る）", { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605", short: 820, long: 1180 }, 1],
  ["Android 記憶 2GB", { ua: "Android Chrome", memory: 2, cores: 8 }, 2],
  ["Android 記憶 4GB", { ua: "Android Chrome", memory: 4, cores: 8 }, 1],
  ["Android 記憶 8GB", { ua: "Android Chrome", memory: 8, cores: 8 }, 0],
  ["Android の Firefox（記憶の量を出さない）", { ua: "Android Firefox", cores: 8 }, 1],
  ["パソコン", { ua: "Windows Chrome", memory: 8, cores: 8, touch: false, short: 1080, long: 1920, dpr: 1 }, 0],
  ["パソコン 2コア・4GB", { ua: "Windows Chrome", memory: 4, cores: 2, touch: false, short: 768, long: 1366, dpr: 1 }, 1],
];

/** 係に、同じ間・同じ仕事のフレームを `ms` ミリ秒ぶん流す。段が替わった並びを返す */
function flow(g, t, ms, gap, busy) {
  const out = [];
  const end = t.now + ms;
  while (t.now < end) {
    t.now += gap;
    const r = g.frame(t.now, gap, busy);
    if (r !== null) out.push(r);
  }
  return out;
}

async function legs(src) {
  const out = {};
  const check = async (name, fn) => {
    try {
      const why = await fn();
      out[name] = why ? `NG ${why}` : "ok";
    } catch (e) {
      out[name] = `NG 投げた: ${e && e.message}`;
    }
  };
  const T = page(src, new Map()).tier;

  await check("table", () => {
    const rows = [0, 1, 2, 3].map((k) => T.TIERS[k]);
    for (let k = 1; k < 4; k++) {
      const [a, b] = [rows[k - 1], rows[k]];
      for (const f of ["res", "groundBytes", "sharp", "sharpBytes", "snow", "folk", "walkers"]) if (b[f] > a[f]) return `段 ${k} の ${f} が、段 ${k - 1} より重い（${a[f]} → ${b[f]}）`;
      if ((a.fps || 60) < (b.fps || 60)) return `段 ${k} の描く回数が、段 ${k - 1} より多い`;
    }
    const low = rows[3];
    if (!low.canvas) return "いちばん下の段が WebGL を使う（WebGL を失った端末の行き先が無い）";
    if (rows.slice(0, 3).some((r) => r.canvas)) return "WebGL を使えない段が、途中にある（遊びながら替えられない）";
    if (!(low.folk > 0 && low.groundBytes > 0 && low.fps >= 30)) return "いちばん下の段に、住人・地面・毎秒 30 回が無い";
    return "";
  });

  await check("device", () => {
    for (const [name, s, want] of DEVICES) {
      const got = T.deviceTier({ ...base, ...s });
      if (got !== want) return `${name} が段 ${got}（${want} のはず）`;
    }
    return "";
  });

  await check("down", () => {
    const t = { now: 0 };
    const g = T.makeGovernor(0);
    if (flow(g, t, 60_000, 16.7, 8).length) return "軽いのに段が動いた";
    const one = flow(g, t, 2_700, 80, 60).concat(flow(g, t, 20_000, 16.7, 8));
    if (one.length) return `1回の引っかかりで段が動いた（${one}）`;
    const bad = flow(g, t, 60_000, 80, 60);
    if (bad.join() !== "1,2") return `重いのが続いたときの動き [${bad}]（1,2 のはず）`;
    /* 省電力の iPhone は、軽くても毎秒 30 回しか描かせてもらえない。それを重いと読まない */
    if (flow(T.makeGovernor(0), { now: 0 }, 60_000, 33.4, 8).length) return "毎秒 30 回に抑えられた端末を、重いと読んだ";
    return "";
  });

  await check("up", () => {
    const t = { now: 0 };
    const g = T.makeGovernor(1);
    if (flow(g, t, 12_000, 80, 60).join() !== "2") return "1 → 2 に下がらない";
    if (flow(g, t, 40_000, 33.4, 25).length) return "描く仕事が詰まっているのに戻した";
    t.now += 0;
    const r = flow(g, t, 200_000, 33.4, 4).concat(flow(g, t, 200_000, 16.7, 3));
    if (r.join() !== "1") return `余裕が続いたときの動き [${r}]（1 だけのはず。始めた段より上へは戻さない）`;
    return "";
  });

  await check("flip", () => {
    const t = { now: 0 };
    const g = T.makeGovernor(0);
    let n = 0;
    /* 軽い段では余裕があり、上の段では重い端末を 20 分歩く */
    let tier = 0;
    for (let k = 0; k < 480; k++) {
      const r = tier >= 1 ? flow(g, t, 2_600, 16.7, 3) : flow(g, t, 2_600, 80, 60);
      for (const x of r) ((tier = x), n++);
    }
    if (n > 3) return `段が ${n} 回替わった（下げる → 戻す → 下げる、の3回まで）`;
    if (tier !== 1) return `落ち着いた段が ${tier}（1 のはず）`;
    return "";
  });

  await check("again", async () => {
    /* 描く置き場を失って戻らない */
    const w = page(src, new Map());
    const r = run(w);
    await settle();
    r.pos.x = 700;
    r.pos.y = 900;
    w.lose();
    if (w.veils() !== 1) return "失っているあいだ、真っ黒な画布を見せたまま（幕が無い）";
    w.pass(6000);
    await settle();
    if (w.veils() !== 1) return "最初の1枚を描く前に、幕を上げた（真っ黒な画布が見える）";
    w.pass(500);
    if (w.veils()) return "作り直したあとも、幕が掛かったまま";
    if (w.reloads) return "ページを読み直した";
    if (r.log.length !== 2) return `描き手を作った回数 ${r.log.length}（2 のはず）`;
    const b = r.log[1];
    if (b.tier !== 1) return `作り直しの段 ${b.tier}（1 のはず）`;
    if (!b.start || b.start.x !== 700 || b.start.y !== 900 || !b.start.near) return `立っている所を引き継いでいない（${JSON.stringify(b.start)}）`;
    /* 描くたびに投げる */
    b.onStuck();
    await settle();
    if (r.log.length !== 3 || r.log[2].tier !== 2) return "描けなくなったと言っても、作り直さない";
    /* WebGL を作れない */
    const w2 = page(src, new Map());
    const r2 = run(w2, { failBelow: 3 });
    await settle();
    await settle();
    if (r2.log.map((x) => x.tier).join() !== "0,3" || r2.puts.at(-1) !== true) return `WebGL を作れないときの段 [${r2.log.map((x) => x.tier)}]（0,3 のはず）`;
    return "";
  });

  await check("resume", async () => {
    const walked = async (store, opt) => {
      const w = page(src, store, opt);
      const r = run(w);
      await settle();
      r.pos.x = 1234;
      r.pos.y = 567;
      w.pass(3000);
      return { w, r };
    };
    /* 落ちた（pagehide が来ない）→ 同じ所から */
    const s1 = new Map();
    await walked(s1);
    const b = page(src, s1);
    if (!b.begin.resumeWalk()) return "落ちたあとのページで、続きから始めない";
    const rb = run(b);
    await settle();
    if (rb.log[0].start?.x !== 1234 || rb.log[0].start?.y !== 567) return `続きの所が違う（${JSON.stringify(rb.log[0].start)}）`;
    if (rb.log[0].tier !== 1) return `落ちたあとの段 ${rb.log[0].tier}（1 のはず）`;
    if (b.begin.resumeWalk()) return "1ページで2回、続きから始めた";
    /* 読み直した（pagehide が来る。落ちてはいない） */
    const s2 = new Map();
    (await walked(s2)).w.leave();
    if (!page(src, s2, { type: "reload" }).begin.resumeWalk()) return "読み直しで、続きから始めない";
    /* ふつうに開いた・ほかの面・古い控え・別の面へ移った */
    const s3 = new Map();
    (await walked(s3)).w.leave();
    if (page(src, new Map(s3)).begin.resumeWalk()) return "ふつうに開いた面で、勝手に歩き始めた";
    if (!page(src, new Map(s3), { session: { [AWAY]: "1" } }).begin.resumeWalk()) return "ログインの画面へ面ごと移って戻ったのに、表紙に着く";
    if (page(src, new Map(s3), { type: "reload", path: "/island" }).begin.resumeWalk()) return "ほかの面で歩き始めた";
    clock.now += 11 * 60_000;
    if (page(src, new Map(s3), { type: "reload" }).begin.resumeWalk()) return "古い控えで歩き始めた";
    const s4 = new Map();
    const q = await walked(s4);
    q.r.stop();
    if (page(src, s4, { type: "reload" }).begin.resumeWalk()) return "別の面へ移ったあとの控えが残っている";
    /* 続けて落ちる端末 */
    const s5 = new Map();
    let n = 0;
    for (let k = 0; k < 6; k++) {
      const p = page(src, s5);
      if (p.begin.resumeWalk()) n++;
      const r = run(p);
      await settle();
      p.pass(3000);
    }
    if (n !== 3) return `続けて落ちる端末で、ひとりでに ${n} 回歩き始めた（3 回まで）`;
    return "";
  });
  return out;
}

const show = (r) => LEGS.map((n) => `  ${r[n] === "ok" ? "ok" : r[n]}  ${n}`).join("\n");
const patched = ([name, , file, from, to]) => {
  if (!SRC[file].includes(from)) {
    console.log(`✕ 見張れません: 対照 ${name} の元の字が ${file}.ts に見つかりません（直したら対照も直す）`);
    process.exit(2);
  }
  return { ...SRC, [file]: SRC[file].replace(from, to) };
};
const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only);
  if (!ctl) {
    console.log(`知らない BREAK: ${only}`);
    process.exit(2);
  }
  const r = await legs(patched(ctl));
  console.log(show(r));
  process.exit(LEGS.some((n) => r[n] !== "ok") ? 1 : 0);
}
console.log("# 端末に合わせる段と、その場の作り直し・続きから");
const real = await legs(SRC);
console.log(show(real));
let bad = LEGS.filter((n) => real[n] !== "ok").length;
console.log("# 対照: 守りを1本ずつ外すと、狙った足だけが落ちる");
for (const ctl of CONTROLS) {
  const r = await legs(patched(ctl));
  const red = LEGS.filter((n) => r[n] !== "ok");
  const good = red.join() === ctl[1].join();
  if (!good) bad++;
  console.log(`  ${good ? "ok" : "NG"}   BREAK=${ctl[0]} → 落ちた [${red.join("・")}]${good ? "" : ` 狙い [${ctl[1].join("・")}] ${red.map((n) => r[n]).join(" / ")}`}`);
}
console.log(`\n足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
