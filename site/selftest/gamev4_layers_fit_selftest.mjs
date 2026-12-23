/**
 * **同時に出る組の全部を、本物の部品と本物の css で本物のブラウザに出し、上にあるべきものが上に来て、閉じられ、戻れるか。**（VU-100・VU-101）
 *
 *     node site/selftest/gamev4_layers_fit_selftest.mjs
 *     BREAK=under node site/selftest/gamev4_layers_fit_selftest.mjs        # 対照を1本だけ → 1
 *     SHOT=/tmp/layers node site/selftest/gamev4_layers_fit_selftest.mjs   # 落ちた組の形を、画面ごとに撮る（<SHOT>-<幅>x<背>.png）
 *
 * 起きたこと（2026-12-23 の点検）: 受け取りの札が思い出の1枚の裏・「ひらきなおす」が空の裏・メニューを開いたまま Tab で島の外・全景の板の
 * 上で電波の1行が出ない・横向きで案内鳥の1行が板の題と「×」の上。どれも、1つずつ出して見る検査では起きない。
 *
 * 板（下）: なし・全画面・持ち物の形・高い持ち物の形・メニュー・ログイン。上: 受け取りの札・祝いのカード・思い出・旅に出る・落ちた板。
 * 画面: 390×844・360×740・844×390・1280×800。
 *
 *  1. front   いちばん上の箱の、見えているボタンの全部が、その場所を押すと本当に押せる（`elementFromPoint`）
 *  2. inert   いちばん上の箱の外に、焦点の行くものが無い（幕・置き場は別）。閉じたら、下の板が押せるように戻る
 *  3. close   閉じるボタンで閉じる。閉じたあと、その箱も幕も残らない
 *  4. wait    出てはいけない組は、出さずに待ち、上が閉じてから出る（祝い・思い出）
 *  5. line    電波・案内鳥・知らせ・+N の1行が、板の題・「？」・「×」・お互いに重ならず、画面の中に収まり、読める（上に何も無い）
 *  6. net     電波の1行が、全景 / 近景 × 板のあるなしの4通りで、出る・出ないを守る（全景の板なしだけ出さない）
 *  7. fallen  島へ着くまでの場面の途中で島が落ちても、「ひらきなおす」が見えて押せる
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（ブラウザか部品が無い）
 */

import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(join(SITE, "package.json"));
const G = "components/game";
const V = `${G}/v4`;
function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}
const CHROME = [process.env.CHROME, "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!CHROME) stop("ブラウザが無い");
let ts;
try {
  ts = req("typescript");
} catch (e) {
  stop(`site の依存が無い（${e.message}）。site で npm ci`);
}

const VIEWS = process.env.ONE ? [process.env.ONE.split("x").map(Number)] : [[390, 844], [360, 740], [844, 390], [1280, 800]];
const LEGS = ["front", "inert", "close", "wait", "line", "net", "fallen"];
/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字, 見る画面] */
const CONTROLS = [
  ["under", "front", "app/css/strata.css", "--z4-got: 2147482400", "--z4-got: 2147482150", [390, 844]],
  ["leak", "inert", `${V}/ui/inert4.ts`, "export function shutOthers(root: Element): () => void {", "export function shutOthers(root: Element): () => void {\n  if (root) return () => {};", [390, 844]],
  ["stay", "close", `${V}/ui/gotcard4.tsx`, 'className="st4-got-scrim" onClick={() => void onClose()}', 'className="st4-got-scrim"', [390, 844]],
  ["rush", "wait", `${V}/ui/layer4.ts`, "  got: NONE,", "  got: { ...NONE, gain: true, moment: true },", [390, 844]],
  ["head", "line", `${V}/ui/line4.tsx`, "if (!full && room >= tall + 8) return Math.min(8, Math.floor((room - tall) / 2));", "if (tall) return 8;", [844, 390]],
  ["farnet", "net", `${V}/ui/line4.tsx`, '  if (s.board || s.card) return "board";\n  if (s.far) return null;', '  if (s.far) return null;\n  if (s.board || s.card) return "board";', [390, 844]],
  ["hideall", "fallen", `${V}/arrive/arrive.css`, ".gi-play) { visibility: hidden !important; transition", ".gi-play), .gi-frame[data-ride] > *:not(.ar) { visibility: hidden !important; transition", [390, 844]],
];

/* ---------------------------------------------------------------- 束ねる */

const text = new Map();
const read = (f) => {
  if (!text.has(f)) text.set(f, readFileSync(join(SITE, f), "utf8"));
  return text.get(f);
};
const built = new Map();
const js = (f, src) => {
  const key = `${f}\n${src}`;
  if (!built.has(key)) {
    built.set(key, ts.transpileModule(src, { fileName: f, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText);
  }
  return built.get(key);
};
/** この検査では動かさないもの（ページの移動・記録を送る口） */
const STUB = { "next/link": "exports.default = (p) => require('react').createElement('a', p);" };
const VENDOR = {
  react: "react/cjs/react.production.js",
  "react/jsx-runtime": "react/cjs/react-jsx-runtime.production.js",
  "react-dom": "react-dom/cjs/react-dom.production.js",
  "react-dom/client": "react-dom/cjs/react-dom-client.production.js",
  scheduler: "scheduler/cjs/scheduler.production.js",
};
const find = (base) => ["", ".tsx", ".ts", "/index.tsx", "/index.ts"].map((x) => base + x).find((p) => /\.(tsx?|json)$/.test(p) && existsSync(join(SITE, p)));

const ENTRY = "selftest/__layers__.tsx";
/** 舞台。島の枠・板・その上の箱を、`window.put` で1つずつ出し入れする。部品は全部本物で、出すかどうかは本物の `useStage4` が決める */
const STAGE = `
import { useState, useMemo } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { FullScreen4, WorldPanel4 } from "@/${V}/ui/panel";
import { GotCard4 } from "@/${V}/ui/gotcard4";
import { useNotices4 } from "@/${V}/ui/notice";
import { Lines4 } from "@/${V}/ui/line4";
import { Sending4 } from "@/${V}/ui/sending4";
import { useLayer4, useStage4 } from "@/${V}/ui/layer4";
import { hudVars4 } from "@/${V}/hud4";
import { PurseBand4 } from "@/${V}/purse4";
import Moment4 from "@/${V}/story/Moment4";
import Tips4 from "@/${V}/story/Tips4";
import { MOMENTS } from "@/${V}/story/moments.data";
import Menu4 from "@/${V}/Menu4";
import Depart4 from "@/${V}/depart/Depart4";
import Arrive from "@/${V}/arrive/Arrive";
import { Shut4 } from "@/${V}/Shut4";
import Fallen from "@/components/fresh/Fallen";
import { Sheet } from "@/${G}/ui";

const hungry = { story: { tips: [] }, pet: { pets: [{ id: "cat", name: "ねこ", full: { room: true, low: true } }] } } as any;
const long = Array.from({ length: 24 }, (_, i) => <button key={i} type="button" className="u4-btn">品 {i + 1}</button>);
const send = async () => ({ ok: true });
const x = <button type="button" className="hp4-q" aria-label="使い方">？</button>;
function App() {
  const [s, set] = useState<any>({});
  const w = window as any;
  w.put = (p: any) => flushSync(() => set((o: any) => ({ ...o, ...p })));
  const notices = useNotices4();
  w.notices = notices;
  const { may } = useStage4();
  w.may = may;
  useLayer4(s.far ? "far" : null);
  const shut = () => set((o: any) => ({ ...o, board: null }));
  const m = useMemo(() => Object.values(MOMENTS as any)[0] as any, []);
  const purse = useMemo(() => ({ coins: 120, jewels: 1, k: 1 }), []);
  const isle = (
    <div className="gi-play p4" data-ready="1">
      <button type="button" className="play-act is-go"><span>話す</span></button>
      {may.hud ? <button type="button" className="h4-btn" style={{ position: "absolute", right: 8, top: 8, width: 56, height: 56 }}>メ</button> : null}
      <Lines4 />
      <Sending4 />
      {s.lines && may.purse ? <PurseBand4 purse={purse} /> : null}
      {s.lines ? <Tips4 view={hungry} mode="near" board={s.board === "world" ? "bag" : null} send={send as any} {...({} as any)} /> : null}
      <Menu4 watch={null} open={s.board === "menu"} setOpen={shut} view={null} jewels={null} name={null} look={null} onTile={() => {}} />
      {s.board === "full" ? <FullScreen4 title="ショート編集所" onBack={shut} help={x} id="full" but={s.late ? { moment: true } : undefined}><div>{long}</div><div className="pl4-foot" style={{ position: "fixed", left: 0, right: 0, bottom: 0, height: 80 }} /></FullScreen4> : null}
      {s.board === "world" ? <WorldPanel4 title="持ち物" onClose={shut} help={x} id="bag"><div>{long.slice(0, 3)}</div></WorldPanel4> : null}
      {s.board === "tall" ? <WorldPanel4 title="持ち物" onClose={shut} help={x} id="tall" tall><div>{long}</div></WorldPanel4> : null}
      {s.board === "signin" ? createPortal(<div className="play-sheets p4-sheets"><Sheet title="ログインすると遊べます" onClose={shut}><button type="button">ログイン</button></Sheet></div>, document.body) : null}
      {s.got ? (
        <GotCard4 label="ショートが仕上がった" got="edit" onClose={() => set((o: any) => ({ ...o, got: false }))}>
          <h3>ショートが仕上がった！</h3>
          <p>コインを受け取りました。</p>
          <button type="button" className="u4-btn" onClick={() => set((o: any) => ({ ...o, got: false }))}>コインを受け取った</button>
        </GotCard4>
      ) : null}
      {s.moment && may.moment ? <Moment4 shown={{ key: "t", m, n: 1 }} onDone={() => set((o: any) => ({ ...o, moment: false }))} box={null} /> : null}
      {s.depart ? <Depart4 to={{ city: "sofia", name: "ソフィア", ride: "bus", rideName: "バス" } as any} who={null} out={false} still onSkip={() => set((o: any) => ({ ...o, depart: false }))} /> : null}
      {s.shut ? <Shut4 name="料理店" /> : null}
      {notices.node}
    </div>
  );
  return (
    <>
      <a href="#head" className="masthead" style={{ position: "relative" }}>あやと島</a>
      <div className="gi-frame" data-view={s.far ? "far" : "near"} data-full={s.far ? undefined : "1"} data-v4="1" data-ride={s.ride ? "1" : undefined} style={{ ...hudVars4(), ["--st4-band-low" as any]: "58px" } as any}>
        <div className="gi-world" />
        <picture className="gi-poster"><img alt="" /></picture>
        <button type="button" className="gi-walk"><span className="gi-walk-cap">島を歩く</span></button>
        <button type="button" className="gi-look"><span className="gi-look-cap">島をながめる</span></button>
        <div className="gi-surface" tabIndex={0} />
        {s.ride ? <Arrive p={0.4} out={false} still={false} weak={false} hero={null} late={false} onRetry={() => {}} onBack={() => {}} /> : null}
        {s.fallen ? <Fallen walk /> : isle}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
`;

/** 入口から辿れるものを全部、名前つきの関数にして1枚の字にする */
function bundle(swap) {
  const mods = new Map();
  const css = new Set();
  const src = (f) => (f === ENTRY ? STAGE : (swap.get(f) ?? read(f)));
  const go = (f) => {
    if (mods.has(f)) return;
    mods.set(f, "");
    if (f.endsWith(".json")) return void mods.set(f, `module.exports=${src(f)};`);
    /* あとから取りにいくもの（記録を送る口・写真の束）は、来ないまま待たせる */
    const out = js(f, src(f)).replace(/Promise\.resolve\(\)\.then\(\(\) => (?:__importStar\()?require\("[^"]+"\)\)?\)/g, "new Promise(() => {})").replace(/require\("([^"]+)"\)/g, (all, id) => {
      const to = id.startsWith("@/") ? id.slice(2) : id.startsWith(".") ? relative(SITE, join(SITE, dirname(f), id)) : null;
      if (id.endsWith(".css")) return (css.add(to), "({})");
      if (to === null) return VENDOR[id] || STUB[id] ? all : stop(`${id} の置き換えが無い（${f}）`);
      const g = find(to) ?? stop(`${id} が見つからない（${f}）`);
      go(g);
      return `require(${JSON.stringify(g)})`;
    });
    mods.set(f, out);
  };
  go(ENTRY);
  for (const [k, v] of Object.entries(STUB)) mods.set(k, v);
  for (const [k, p] of Object.entries(VENDOR)) mods.set(k, readFileSync(join(SITE, "node_modules", p), "utf8"));
  const defs = [...mods].map(([k, v]) => `${JSON.stringify(k)}:function(require,module,exports,process){${v}\n}`).join(",\n");
  const sheet = ["app/css/tokens.css", "app/css/strata.css", "app/css/gameisle.css", `${G}/game.css`, `${V}/v4.css`, `${V}/isle4.css`, `${V}/story/story4.css`, `${V}/story/moment4.css`, ...css]
    .filter((f, i, a) => a.indexOf(f) === i)
    .map((f) => swap.get(f) ?? read(f))
    .join("\n");
  return {
    css: sheet.replace(/@import[^;]+;/g, "").replaceAll("</", "<\\/"),
    js: `(()=>{const D={${defs}},C={};const R=(k)=>{if(C[k])return C[k].exports;const m=C[k]={exports:{}};D[k](R,m,m.exports,{env:{NODE_ENV:"production"}});return m.exports};R(${JSON.stringify(ENTRY)})})()`.replaceAll("</script", "<\\/script"),
  };
}

/* ---------------------------------------------------------------- ブラウザの中で走る（ここから下は字のまま渡す） */

async function drive(LEGS) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  let n = 0;
  const ok = (l, c, why) => void (n++, c || bad[l].push(why));
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const seen = (el) => {
    if (!el?.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && Number(cs.opacity) > 0.5;
  };
  const W = innerWidth;
  const H = innerHeight;
  /** 見えている所のまん中を押すと、その箱の中に当たるか（送る箱の外に出ている所は数えない） */
  const hits = (el, root) => {
    let r = el.getBoundingClientRect();
    let [t, b, l, x] = [r.top, r.bottom, r.left, r.right];
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowY === "visible") continue;
      const q = p.getBoundingClientRect();
      [t, b, l, x] = [Math.max(t, q.top), Math.min(b, q.bottom), Math.max(l, q.left), Math.min(x, q.right)];
    }
    [t, b, l, x] = [Math.max(t, 0), Math.min(b, H), Math.max(l, 0), Math.min(x, W)];
    if (b - t < 8 || x - l < 8) return null;
    const at = document.elementFromPoint((l + x) / 2, (t + b) / 2);
    return root.contains(at);
  };
  const FOCUS = "a[href], button:not(:disabled), input, [tabindex]:not([tabindex='-1'])";
  const BOX = { none: null, full: ".u4-full", world: ".u4-panel:not(.m4)", tall: ".u4-panel:not(.m4)", menu: "#gm-panel", signin: ".g-sheet", got: ".st4-got", gain: ".u4-gain", moment: ".st4-mo", depart: ".dp", shut: "[data-shut]" };
  const TOPS = ["got", "gain", "moment", "depart", "shut"];
  const front = (name, box) => {
    const root = $(box);
    if (!seen(root)) return void ok("front", false, `${name}: 出ない`);
    let c = 0;
    for (const b of root.querySelectorAll("button, a[href]")) {
      if (!seen(b)) continue;
      const h = hits(b, root);
      if (h === null) continue;
      c++;
      ok("front", h, `${name}: 「${(b.getAttribute("aria-label") || b.textContent).trim().slice(0, 12)}」を押しても、ほかのものに当たる`);
    }
    ok("front", c > 0, `${name}: 押せるボタンが見えない`);
    const out = [...document.querySelectorAll(FOCUS)].filter((e) => seen(e) && !root.contains(e) && !e.closest("[inert], .u4-layer, .l4"));
    ok("inert", !out.length, `${name}: 箱の外の「${(out[0]?.getAttribute("aria-label") || out[0]?.textContent || out[0]?.className || "").trim().slice(0, 12)}」ほか ${out.length} 個に焦点が行く`);
    ok("inert", root.contains(document.activeElement), `${name}: 焦点が箱の中に入らない（${document.activeElement?.className || document.activeElement?.tagName}）`);
  };
  const gain = () => window.notices.celebrate({ quick: true, title: "島民レベル 4", rows: [{ art: "", label: "旅歩き" }] });
  const clear = async () => {
    for (let i = 0; i < 4 && $(".u4-gain"); i++) ($(".u4-gain .u4-btn").click(), await sleep(400));
    window.put({ board: null, got: false, moment: false, depart: false, shut: false, far: false, lines: false, ride: false, fallen: false, late: false });
    await sleep(60);
  };
  const show = async (k) => {
    if (k === "gain") gain();
    else window.put({ [k]: true });
    await sleep(700);
  };
  const close = async (k) => {
    if (k === "gain" || k === "moment") $(`${BOX[k]} :is(.u4-btn, .is-gold)`)?.click();
    else if (k === "got") $(".st4-got-scrim")?.click();
    else if (k === "depart") $(".dp button")?.click();
    else window.put({ shut: false });
    await sleep(600);
  };
  const bases = ["none", "full", "world", "tall", "menu", "signin"];
  await sleep(300);

  /* 板 × 上の箱 */
  for (const base of bases) {
    await clear();
    if (base !== "none") {
      window.put({ board: base });
      await sleep(400);
      front(base, BOX[base]);
    }
    for (const top of TOPS) {
      const name = `${base} の上の ${top}`;
      const waits = (top === "gain" && ["full", "menu", "signin"].includes(base)) || (top === "moment" && base !== "none");
      await show(top);
      if (waits) {
        ok("wait", !$(BOX[top]), `${name}: 待たずに出る`);
        window.put({ board: null });
        await sleep(700);
        ok("wait", seen($(BOX[top])), `${name}: 板を閉じても出ない`);
        front(`${name}（閉じたあと）`, BOX[top]);
        await close(top);
        ok("close", !$(BOX[top]), `${name}: 閉じない`);
        window.put({ board: base });
        await sleep(400);
        continue;
      }
      front(name, BOX[top]);
      await close(top);
      ok("close", !$(BOX[top]) && !$(".st4-got-scrim, .u4-gain-scrim, .st4-mo-scrim"), `${name}: 閉じない・幕が残る`);
      if ($(BOX[top])) window.put({ [top]: false });
      await sleep(60);
      if (base !== "none") front(`${name} を閉じたあとの ${base}`, BOX[base]);
      else ok("inert", !$("[inert]"), `${name}: 閉じても、島が押せないまま（${$("[inert]")?.className}）`);
    }
  }
  /* 売店の形（思い出を重ねてよい板）: 札と思い出と祝いが、同じ瞬間に来る */
  await clear();
  window.put({ board: "full", late: true });
  await sleep(300);
  gain();
  window.put({ got: true, moment: true });
  await sleep(700);
  ok("wait", seen($(".st4-got")) && !$(".st4-mo") && !$(".u4-gain"), "札・思い出・祝いが同時に来ると、札だけにならない");
  if (!$(".st4-mo") && !$(".u4-gain")) front("売店の板の上の札", ".st4-got");
  await close("got");
  if ($(".st4-got")) window.put({ got: false });
  await sleep(600);
  ok("wait", seen($(".st4-mo")) && !$(".u4-gain"), "札を閉じたあと、思い出が出ない（か、祝いと並ぶ）");
  await sleep(2600);
  await close("moment");
  window.put({ board: null });
  await sleep(600);
  ok("wait", seen($(".u4-gain")) && !$(".st4-mo"), "板を閉じたあと、待たせた祝いが出ない");
  await clear();

  /* 上の1行 */
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
  dispatchEvent(new Event("offline"));
  await sleep(60);
  /* 切れているあいだ出続ける電波の1行は、広い画面なら板の頭の空きに入り、分類や品に乗らない */
  if (W >= 640) for (const board of ["world", "tall"]) {
    await clear();
    window.put({ board });
    await sleep(500);
    const low = $(`${BOX[board]} > header`).getBoundingClientRect().bottom;
    ok("line", $(".sd4 > p").getBoundingClientRect().bottom <= low, `${board}: 頭が空いているのに、電波の1行が中身に乗る`);
  }
  for (const base of bases) for (const top of [null, "got", "gain", "moment"]) {
    /* 祝いと思い出は、出てよい板の上だけ（出ない組は、上の「待つ」で見た） */
    if ((top === "moment" && base !== "none") || (top === "gain" && !["none", "world", "tall"].includes(base))) continue;
    await clear();
    window.put({ lines: true, ...(base === "none" ? {} : { board: base }) });
    await sleep(400);
    window.notices.push({ text: "トマト +1", ms: 60000 });
    if (top === "gain") gain();
    else if (top) window.put({ [top]: true });
    await sleep(500);
    const name = `${base}${top ? `＋${top}` : ""}`;
    const all = [...document.querySelectorAll(".sd4 > p, .st4-tip, :is(.l4, .u4-notices) .u4-notice, .gm-toast-in")].filter((e) => seen(e));
    const has = (s) => all.some((e) => e.matches(s));
    ok("line", has(".sd4 > p"), `${name}: 電波の1行が出ない`);
    if (!top) {
      if (base !== "none") ok("line", has(".u4-notice"), `${name}: 知らせが出ない`);
      ok("line", has(".st4-tip") === (base === "none"), `${name}: 案内鳥の1行が${has(".st4-tip") ? "出る" : "出ない"}`);
      /* 全画面の知らせは、見出しの行の上（中身・札・決めるボタンに重ねない。「＜」と、右のコインの札は空ける） */
      if (base === "full") {
        const r = $(".u4-notice")?.getBoundingClientRect();
        const head = $(`${BOX.full} > header`).getBoundingClientRect();
        const back = $(`${BOX.full} > header .u4-x`).getBoundingClientRect();
        ok("line", r && r.top >= head.top && r.bottom <= head.bottom && r.left >= back.right, `full: 知らせが見出しの行に収まらない（${r && Math.round(r.top)}〜${r && Math.round(r.bottom)}・見出し ${Math.round(head.bottom)}）`);
      }
      if (base === "none") ok("line", has(".gm-toast-in"), "島の上に +N が出ない");
    }
    const front = $(top ? BOX[top] : (BOX[base] ?? ".gi-play"));
    const keep = top ? [...front.querySelectorAll("h2, h3, .u4-gain-title, .st4-mo-lead, button")] : [...(front?.querySelectorAll(":scope > header :is(h2, button), :scope > .h4-btn") ?? [])];
    all.forEach((e, i) => {
      const r = e.getBoundingClientRect();
      const t = `${name}: 「${e.textContent.trim().slice(0, 10)}」`;
      ok("line", r.top >= 0 && r.left >= 0 && r.right <= W && r.bottom <= H, `${t}が画面の外へ出る`);
      for (const k of [...keep, ...all.slice(i + 1)]) {
        /* 全画面の知らせだけは、題と「？」に重なる（短いあいだだけ・指は通す） */
        if (base === "full" && !top && e.matches(".u4-notice") && k.matches("h2, .hp4-q")) continue;
        /* 題は、箱ではなく字の幅で見る（箱は「×」の手前まで伸びている） */
        const t4 = document.createRange();
        t4.selectNodeContents(k);
        const q = (/^H[23]$/.test(k.tagName) ? t4 : k).getBoundingClientRect();
        const lap = Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1;
        ok("line", !lap, `${t}が「${(k.getAttribute("aria-label") || k.textContent).trim().slice(0, 10)}」に重なる`);
      }
      const kept = e.style.pointerEvents;
      e.style.pointerEvents = "auto";
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      e.style.pointerEvents = kept;
      ok("line", e.contains(at), `${t}の上に、ほかのもの（${at?.className || at?.tagName}）がある`);
    });
  }
  /* 電波 × 全景・近景 × 板 */
  for (const far of [false, true]) for (const board of [null, "signin"]) {
    await clear();
    window.put({ far, board });
    await sleep(500);
    const p = $(".sd4 > p");
    const want = !(far && !board);
    ok("net", seen(p) === want, `${far ? "全景" : "近景"}・板${board ? "あり" : "なし"}: 電波の1行が${want ? "出ない" : "出る"}`);
  }
  await clear();

  /* 着くまでの場面の途中で、島が落ちた */
  window.put({ ride: true });
  await sleep(500);
  ok("fallen", seen($(".ar")), "着くまでの場面が出ない");
  window.put({ fallen: true });
  await sleep(900);
  const f = $("[data-fallen]");
  const b = f && [...f.querySelectorAll("button, a[href]")].filter(seen);
  ok("fallen", seen(f) && b.length > 0, "「ひらきなおす」が見えない");
  for (const e of b ?? []) ok("fallen", hits(e, f) !== false, `「${e.textContent.trim().slice(0, 10)}」を押しても、ほかのものに当たる`);
  return { bad, n };
}

/* ---------------------------------------------------------------- 回す */

/** 字だけ書き出すブラウザは、こまを進めない（動きは終わりの形、`requestAnimationFrame` は時計で進める） */
const STILL = "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important}.gm-toast-in{animation:none!important}";
/** 早送りの時計では、本物の履歴の戻りが時計より遅れて届く（人が戻るを押したのと見分けられない）。履歴だけ手元の列で持つ */
const PAST = `{const st=[null];let at=0;const H=History.prototype;Object.defineProperty(H,"state",{get:()=>st[at]});H.pushState=(v)=>{st.length=++at;st[at]=v};H.replaceState=(v)=>{st[at]=v};H.go=(n)=>setTimeout(()=>{at=Math.max(0,Math.min(st.length-1,at+n));dispatchEvent(new PopStateEvent("popstate",{state:st[at]}))},0)}`;
const run1 = (args) => new Promise((done, fail) => execFile(CHROME, args, { timeout: 120000, maxBuffer: 1e8 }, (e, out) => (e ? fail(e) : done(out))));
async function run(swap, views) {
  const b = bundle(swap);
  const work = mkdtempSync(join(tmpdir(), "layers-"));
  const doc = join(work, "stage.html");
  writeFileSync(doc, `<!doctype html><html class="gi-lock"><meta charset=utf-8><meta name=viewport content="width=device-width"><style>*{box-sizing:border-box}body{margin:0;font:700 16px/1.6 sans-serif}.g-sr{position:absolute;width:1px;height:1px;overflow:hidden}\n${b.css}\n${STILL}</style><body><div id=root></div><script>${PAST};requestAnimationFrame=(f)=>setTimeout(()=>f(performance.now()),16);${b.js}</script></body></html>`);
  try {
    return await Promise.all(views.map(async ([w, h], i) => {
      const page = join(work, `run${i}.html`);
      writeFileSync(page, `<!doctype html><meta charset=utf-8><style>body{margin:0}iframe{border:0;display:block}pre{display:none}</style><iframe width=${w} height=${h} src="stage.html"></iframe><pre id=out></pre><script>const drive=${drive};onload=async()=>{const f=document.querySelector("iframe").contentWindow;try{const g=await f.eval("("+drive+")")(${JSON.stringify(LEGS)});out.textContent=JSON.stringify(g)}catch(e){out.textContent=JSON.stringify({err:String(e&&e.stack||e)})}}</script>`);
      const base = ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--disable-web-security", `--user-data-dir=${join(work, `u${i}`)}`, `--window-size=${Math.max(w, 600)},${h + 200}`, "--virtual-time-budget=240000"];
      const dom = await run1([...base, "--dump-dom", pathToFileURL(page).href]);
      if (process.env.SHOT) await run1([...base, `--screenshot=${process.env.SHOT}-${w}x${h}.png`, pathToFileURL(page).href]);
      const got = /<pre id="out">([^<]+)<\/pre>/.exec(dom);
      if (!got) stop(`ブラウザが答えを返さない（${w}×${h}）`);
      const r = JSON.parse(got[1].replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&"));
      if (r.err) stop(`舞台が動かない（${w}×${h}）: ${r.err}`);
      return { at: `${w}×${h}`, ...r };
    }));
  } catch (e) {
    return stop(`ブラウザで描けない: ${String(e?.message ?? e).split("\n")[0]}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
const swapOf = ([name, , file, from, to]) => {
  const src = read(file);
  if (src.split(from).length !== 2) stop(`対照 ${name} の外す字が1か所に無い`);
  return new Map([[file, src.replace(from, () => to)]]);
};
const redOf = (got) => LEGS.filter((l) => got.some((g) => g.bad[l].length));

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only) ?? stop(`BREAK=${only} は無い（${CONTROLS.map((x) => x[0]).join("・")}）`);
  const got = await run(swapOf(c), [c[5]]);
  for (const g of got) for (const l of LEGS) for (const w of g.bad[l].slice(0, 8)) console.log(`  NG  ${l} ${g.at} ${w}`);
  process.exit(redOf(got).length ? 1 : 0);
}
console.log("# 同時に出る組の全部で、上にあるべきものが上に来て、閉じられ、戻れる");
const got = await run(new Map(), VIEWS);
let ng = 0;
for (const l of LEGS) {
  const w = got.flatMap((g) => g.bad[l].map((x) => `${g.at} ${x}`));
  if (w.length) ng++;
  console.log(w.length ? `  NG  ${l}: ${w.length} 件\n      ${w.slice(0, 14).join("\n      ")}` : `  ok  ${l}`);
}
console.log(`  確かめ ${got.reduce((a, g) => a + g.n, 0)} 本（画面 ${VIEWS.length}）`);
if (got.some((g) => g.n < 200)) stop("見た組が少なすぎる");
/* 対照は2本ずつ（1本ずつだと、CI の上限 300 秒に近づく） */
for (let i = 0; i < CONTROLS.length; i += 2) {
  const pair = CONTROLS.slice(i, i + 2);
  const res = await Promise.all(pair.map((c) => run(swapOf(c), [c[5]])));
  pair.forEach((c, k) => {
    const red = redOf(res[k]);
    const good = red.length === 1 && red[0] === c[1];
    if (!good) ng++;
    console.log(`  [対照] BREAK=${c[0]} → ${good ? `○ ${c[1]} だけが落ちる` : `✕ 落ちた足: ${red.map((l) => `${l}（${res[k][0].bad[l][0]}）`).join("・") || "なし"}（狙いは ${c[1]}）`}`);
  });
}
process.exit(ng ? 1 : 0);
