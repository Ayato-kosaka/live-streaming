/**
 * **歩き始めに電波が切れて読めなかった絵が、あとから必ず差し込まれるか**（`site/components/game/late.ts` と、使う側の `scene.ts`）。
 *
 *     node site/selftest/game_late_selftest.mjs
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。`BREAK=<対照>` で、壊した写しを読ませる。
 *
 * 起きたこと（2026-12-23）: 1回読めなかった絵を二度と読まず、数秒の電波切れで、主人公・木・建物が消えたままだった。
 *
 *  1. retry   読めなかった絵を、間をおいて読み直し、届いたら待っていた続きをもう1回呼ぶ（呼ぶのは1回だけ）
 *  2. now     電波が戻ったら、間を待たずに読む。画面に出ていないあいだは読まない
 *  3. gate    描き手を作っている途中に届いても、作り終わるまで続きを動かさない。片づけたあとは動かさない
 *  4. scene   描き手が使っている: 読む所（絵・写真）が読み直しを頼み、置く所・橋・主人公・ペットが届くのを待ち、
 *             電波が戻った・画面に戻ったで読み直し、主人公の姿が無いうちは「描けた」と言わない
 *  5. stage   島の中の遊び（`world/core.ts` の `tex`）が待っていた絵にも、あとから届く（席の皿が、通信が戻っても空のままだった。2026-12-25）
 */

import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ts = createRequire(join(SITE, "package.json"))("typescript");
const SRC = { late: readFileSync(join(SITE, "components/game/late.ts"), "utf8"), scene: readFileSync(join(SITE, "components/game/scene.ts"), "utf8"), core: readFileSync(join(SITE, "components/game/v4/world/core.ts"), "utf8") };

/** [名前, 落ちるはずの足, どの字, 直す前, 直した後] */
const CONTROLS = [
  ["noretry", ["retry", "gate", "stage"], "late", "if (!host.gone()) again();", ""],
  ["nohook", ["retry", "stage"], "late", "if (t === null) when(key, (x) => void ok(x));", ""],
  ["slow", ["now"], "late", "        l.again();\n      }", "      }"],
  ["hidden", ["now"], "late", "host.gone() || host.hidden()", "host.gone()"],
  ["nogate", ["gate"], "late", "host.gate() ?? Promise.resolve()", "Promise.resolve()"],
  ["forget", ["scene"], "scene", "late.missed(url, () => void need0(url, k));", ""],
  ["noplace", ["scene"], "scene", "if (!t && !late.has(art.src)) return null;", "if (!t) return null;"],
  ["nohero", ["scene"], "scene", "lookReady = isAyato;", "lookReady = true;"],
  ["offline", ["scene"], "scene", 'window.addEventListener("online", again);', ""],
  ["lost", ["stage"], "core", "const p = h.load(url, (px) => hh / px);", "const p = h.load(url, (px) => hh / px).then((t) => t);"],
  ["dead", ["stage"], "core", "ok(gone ? null : t)", "ok(t)"],
  ["ground", ["scene"], "scene", "groundTry = setTimeout(groundRead, 10_000);", ""],
];

const load = (src, env) => {
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const m = { exports: {} };
  vm.runInNewContext(js, { module: m, exports: m.exports, Promise, Map, Math, ...env });
  return m.exports;
};
const settle = () => new Promise((ok) => setImmediate(ok));

function bench(src) {
  const timers = new Map();
  let id = 0;
  const L = load(src.late, { setTimeout: (f, ms) => (timers.set(++id, { f, ms }), id), clearTimeout: (n) => timers.delete(n) });
  const w = { got: new Map(), gone: false, hidden: false, gate: null, net: false, reads: 0, timers };
  const late = L.makeLate({ gone: () => w.gone, had: (k) => w.got.get(k), gate: () => w.gate, hidden: () => w.hidden });
  const read = async (k) => {
    w.reads++;
    if (!w.net) return late.missed(k, () => void read(k)), null;
    w.got.set(k, `絵:${k}`);
    late.arrived(k, `絵:${k}`);
    return `絵:${k}`;
  };
  w.need = (k) => late.hook(k, read(k));
  w.late = late;
  w.tick = async () => {
    const [n, t] = [...timers][0] ?? [];
    if (!t) return null;
    timers.delete(n);
    t.f();
    await settle();
    return t.ms;
  };
  return w;
}

async function legs(src) {
  const out = {};
  const leg = async (name, f) => {
    try {
      out[name] = await f();
    } catch (e) {
      out[name] = `投げた: ${e.message}`;
    }
  };
  await leg("retry", async () => {
    const w = bench(src);
    const got = [];
    void w.need("木").then((t) => got.push(t));
    await settle();
    if (got.length !== 1 || got[0] !== null) return `読めなかったのに ${JSON.stringify(got)}`;
    const waits = [await w.tick(), await w.tick()];
    if (waits.some((x) => !x || x > 30_000) || waits[1] <= waits[0]) return `読み直しの間 ${waits}`;
    w.net = true;
    await w.tick();
    await settle();
    if (got.length !== 2 || got[1] !== "絵:木") return `届いても続きが動かない ${JSON.stringify(got)}`;
    if (w.timers.size) return "届いたのに、まだ読み直す";
    return "";
  });
  await leg("now", async () => {
    const w = bench(src);
    void w.need("家");
    await settle();
    w.hidden = true;
    w.late.now();
    await settle();
    if (w.reads !== 1) return "画面に出ていないのに読んだ";
    w.hidden = false;
    w.net = true;
    w.late.now();
    await settle();
    return w.got.has("家") ? "" : "電波が戻っても、すぐ読まない";
  });
  await leg("gate", async () => {
    const w = bench(src);
    const got = [];
    let open;
    w.gate = new Promise((ok) => (open = ok));
    w.late.missed("橋", () => {
      w.got.set("橋", 1);
      w.late.arrived("橋", 1);
    });
    w.late.when("橋", (t) => got.push(t));
    await w.tick();
    if (got.length) return "作っている途中に続きを動かした";
    open();
    await settle();
    if (got.length !== 1) return "作り終えても続きが動かない";
    const g = bench(src);
    void g.need("石").then(() => g.gone && got.push("石"));
    await settle();
    g.net = true;
    g.gone = true;
    await g.tick();
    await settle();
    return got.length === 1 ? "" : "片づけたあとに続きを動かした";
  });
  await leg("stage", async () => {
    /* 遊びの描き手の `tex` だけを抜き出して、本物の読み直しにつなぐ */
    const sf = ts.createSourceFile("core.ts", src.core, ts.ScriptTarget.ES2022, true);
    let decl = null;
    const walk = (n) => {
      if (!decl && ts.isVariableDeclaration(n) && n.name.getText(sf) === "tex" && ts.isArrowFunction(n.initializer)) decl = n.initializer.getText(sf);
      ts.forEachChild(n, walk);
    };
    walk(sf);
    if (!decl) return "core.ts の tex が読めない";
    const w = bench(src);
    const texOf = (gone) => load(`export const tex = (${decl});`, { h: { load: (k) => w.need(k) }, gone }).tex;
    const tex = texOf(false);
    const got = [];
    void tex("皿").then((t) => got.push(t));
    await settle();
    w.net = true;
    await w.tick();
    await settle();
    if (got.join() !== ",絵:皿") return `通信が戻っても、皿の絵が届かない ${JSON.stringify(got)}`;
    const late = [];
    void texOf(true)("皿").then((t) => late.push(t));
    await settle();
    if (late.join() !== "") return "片づけた遊びに、絵を渡した";
    return "";
  });
  await leg("scene", async () => {
    const s = src.scene;
    const want = [
      ["絵を読む所が、読み直しを頼まない", "late.missed(url, () => void need0(url, k));"],
      ["写真を読む所が、読み直しを頼まない", "late.missed(key, () => void needPhoto(url));"],
      ["絵を待つ約束に、続きを付けていない", "return late.hook(url,"],
      ["読めなかった置き物を、立てておかない", "if (!t && !late.has(art.src)) return null;"],
      ["橋が、届いた絵を分けない", "late.when(art.src, () => splitBridge("],
      ["あやとの歩く絵を、あとから切らない", "late.when(AYATO_WALK_SRC,"],
      ["ペットの歩く絵を、待ち直さない", "late.when(u, () => needAll(urls, k, f))"],
      ["姿が無いのに「描けた」と言う", "lookReady = isAyato;"],
      ["電波が戻っても読み直さない", 'window.addEventListener("online", again);'],
      ["画面に戻っても読み直さない", 'document.addEventListener("visibilitychange", again);'],
      ["地面を1回しか読み直さない", "groundTry = setTimeout(groundRead, 10_000);"],
    ];
    return want.filter(([, t]) => !s.includes(t)).map(([n]) => n).join("・");
  });
  return out;
}

const br = process.env.BREAK;
if (br) {
  const c = CONTROLS.find(([n]) => n === br);
  if (!c) process.exit(2);
  SRC[c[2]] = SRC[c[2]].replace(c[3], c[4]);
}
let bad = 0;
for (const [n, why] of Object.entries(await legs(SRC))) {
  console.log(`${why ? "✕" : "○"}  ${n}${why ? `: ${why}` : ""}`);
  if (why) bad++;
}
if (!br)
  for (const [n, want, file, from, to] of CONTROLS) {
    if (!SRC[file].includes(from)) {
      console.error(`見張れない: 対照 ${n} の字が ${file} に無い`);
      process.exit(2);
    }
    const r = await legs({ ...SRC, [file]: SRC[file].replace(from, to) });
    const fell = Object.keys(r).filter((k) => r[k]);
    const ok = fell.length && fell.every((x) => want.includes(x));
    console.log(`  ${ok ? "ok  " : "NG  "} BREAK=${n} → 落ちた [${fell}]`);
    if (!ok) bad++;
  }
console.log(bad ? `${bad} 件 NG` : "ぜんぶ OK");
process.exit(bad ? 1 : 0);
