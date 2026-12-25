/**
 * **ゲームの画面の部品を1枚に束ねて、本物の css ごとブラウザで動かす。**（確かめどうしで使う手。これ自体は確かめではない）
 *
 *     import { bundle4, chrome4 } from "./browser4.mjs";
 *     const b = bundle4(入口の TSX の字, { swap });
 *     const [got] = await chrome4(b, [[390, 844]], drive);   // `drive` はページの中で走る関数（字のまま渡る）。返した値が戻る
 *
 * `gamev4_layers_fit_selftest.mjs` と同じ束ね方（site の依存だけ。playwright は使わない）。
 */
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { faces4, FONT4, READY4 } from "./faces4.mjs";
import { SITE, find, read, stop, toJs } from "./parts4.mjs";

const CHROME = [process.env.CHROME, "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
const VENDOR = {
  react: "react/cjs/react.production.js",
  "react/jsx-runtime": "react/cjs/react-jsx-runtime.production.js",
  "react-dom": "react-dom/cjs/react-dom.production.js",
  "react-dom/client": "react-dom/cjs/react-dom-client.production.js",
  scheduler: "scheduler/cjs/scheduler.production.js",
};
const ENTRY = "selftest/__stage__.tsx";
/** 動かさないもの（ページの移動・ログイン・島の付箋の宛先） */
const STUB = {
  "next/link": "exports.default = (p) => require('react').createElement('a', p);",
  "@/lib/auth": "exports.useAuth = () => ({ user: null, token: async () => null });",
  "@/lib/dests": "exports.useDests = () => ({ added: null, read: 'wait' });",
  "@/lib/liveStats": "exports.useLimits = () => ({ note: 400, link: 2048 });",
};
const HEAD = ["app/css/tokens.css", "app/css/strata.css", "app/css/gameisle.css", "components/game/game.css", "components/game/v4/v4.css", "components/game/v4/isle4.css", "components/game/v4/story/story4.css"];

/**
 * 入口から辿れるものを全部、名前つきの関数にして1枚の字にする。
 * @param entry 入口の TSX
 * @return { js, css }
 */
export function bundle4(entry, { swap = new Map(), stub = {} } = {}) {
  const stubs = { ...STUB, ...stub };
  const mods = new Map();
  const css = new Set();
  const src = (f) => (f === ENTRY ? entry : (swap.get(f) ?? read(f)));
  const go = (f) => {
    if (mods.has(f)) return;
    mods.set(f, "");
    if (f.endsWith(".json")) return void mods.set(f, `module.exports=${src(f)};`);
    const out = toJs(f, src(f))
      .replace(/Promise\.resolve\(\)\.then\(\(\) => (?:__importStar\()?require\("[^"]+"\)\)?\)/g, "new Promise(() => {})")
      .replace(/require\("([^"]+)"\)/g, (all, id) => {
        if (VENDOR[id] || stubs[id]) return all;
        const to = id.startsWith("@/") ? id.slice(2) : id.startsWith(".") ? relative(SITE, join(SITE, dirname(f), id)) : null;
        if (id.endsWith(".css")) return (css.add(to), "({})");
        if (to === null) return stop(`${id} の置き換えが無い（${f}）`);
        const g = find(join(SITE, to)) ?? stop(`${id} が見つからない（${f}）`);
        go(relative(SITE, g));
        return `require(${JSON.stringify(relative(SITE, g))})`;
      });
    mods.set(f, out);
  };
  go(ENTRY);
  for (const [k, v] of Object.entries(stubs)) mods.set(k, v);
  for (const [k, p] of Object.entries(VENDOR)) mods.set(k, readFileSync(join(SITE, "node_modules", p), "utf8"));
  const defs = [...mods].map(([k, v]) => `${JSON.stringify(k)}:function(require,module,exports,process){${v}\n}`).join(",\n");
  const sheet = [...HEAD, ...css].filter((f, i, a) => a.indexOf(f) === i).map((f) => swap.get(f) ?? read(f)).join("\n");
  return {
    css: sheet.replace(/@import[^;]+;/g, "").replaceAll("</", "<\\/"),
    js: `(()=>{const D={${defs}},C={};const R=(k)=>{if(C[k])return C[k].exports;const m=C[k]={exports:{}};D[k](R,m,m.exports,{env:{NODE_ENV:"production"}});return m.exports};R(${JSON.stringify(ENTRY)})})()`.replaceAll("</script", "<\\/script"),
  };
}

/** 字だけ書き出すブラウザは、こまを進めない（動きは終わりの形） */
const STILL = "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important}";
export const page4 = (b, data = {}, still = true) =>
  `<!doctype html><html lang="ja" class="gi-lock"><meta charset=utf-8><meta name=viewport content="width=device-width"><style>${faces4(b.js)}*{box-sizing:border-box}body{margin:0;font:700 16px/1.6 ${FONT4}}.g-sr{position:absolute;width:1px;height:1px;overflow:hidden}\n${b.css}\n${still ? STILL : ""}</style><body><div id=root></div><script>window.DATA=${JSON.stringify(data).replaceAll("</", "<\\/")};${still ? "requestAnimationFrame=(f)=>setTimeout(()=>f(performance.now()),16);" : ""}${b.js}</script></body></html>`;

/**
 * ブラウザで開いて、`drive(arg)` を回す。
 * @param b 束ねたもの
 * @param views 画面の大きさ
 * @param drive ページの中で走る関数
 * @param opt { data: `window.DATA` に置くもの, arg: `drive` に渡すもの }
 * @return 大きさごとの、返した値
 */
export async function chrome4(b, views, drive, { data = {}, arg = null } = {}) {
  if (!CHROME) stop("ブラウザが無い");
  const work = mkdtempSync(join(tmpdir(), "stage4-"));
  writeFileSync(join(work, "stage.html"), page4(b, data));
  try {
    return await Promise.all(
      views.map(async ([w, h], i) => {
        const page = join(work, `run${i}.html`);
        writeFileSync(page, `<!doctype html><meta charset=utf-8><style>body{margin:0}iframe{border:0;display:block}pre{display:none}</style><iframe width=${w} height=${h} src="stage.html"></iframe><pre id=out></pre><script>${READY4};const drive=${drive};onload=async()=>{const f=document.querySelector("iframe").contentWindow;try{await ready4([f.document],${JSON.stringify([...new Set(b.js)].filter((c) => c > " ").join("")).replaceAll("</", "<\\/")});out.textContent=JSON.stringify(await f.eval("("+drive+")")(${JSON.stringify(arg)}))}catch(e){out.textContent=JSON.stringify({err:String(e&&e.stack||e)})}}</script>`);
        const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--disable-web-security", `--user-data-dir=${join(work, `u${i}`)}`, `--window-size=${Math.max(w, 600)},${h + 200}`, "--virtual-time-budget=240000", "--dump-dom", pathToFileURL(page).href];
        const dom = await new Promise((done, fail) => execFile(CHROME, args, { timeout: 120_000, maxBuffer: 1e8 }, (e, o) => (e ? fail(e) : done(o))));
        const got = /<pre id="out">([^<]+)<\/pre>/.exec(dom);
        if (!got) stop(`ブラウザが答えを返さない（${w}×${h}）`);
        const r = JSON.parse(got[1].replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&"));
        if (r?.err) stop(`舞台が動かない（${w}×${h}）: ${r.err}`);
        return r;
      }),
    );
  } catch (e) {
    return stop(`ブラウザで描けない: ${String(e?.message ?? e).split("\n")[0]}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** 画面の全部を名前で出し入れする入口（`window.put(名前, 状態, 足す引数)`。送ったものは `window.SENT`、道は `window.ROUTED`） */
export const SCREENS = `
import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import Bag4 from "@/components/game/v4/screens/Bag4";
import Hobby4 from "@/components/game/v4/screens/hobby/Hobby4";
import Eatery4 from "@/components/game/v4/screens/place/Eatery4";
import { BoardView4 } from "@/components/game/v4/screens/place/buffs4";
import EditRoom4 from "@/components/game/v4/screens/place/EditRoom4";
import MarketPlace4 from "@/components/game/v4/screens/place/MarketPlace4";
import PetHouse4 from "@/components/game/v4/screens/place/PetHouse4";
import RecipeShop4 from "@/components/game/v4/screens/place/RecipeShop4";
import Station4 from "@/components/game/v4/screens/place/Station4";
import Store4 from "@/components/game/v4/screens/place/Store4";
import WearPanel from "@/components/wardrobe/WearPanel";
import { useNotices4 } from "@/components/game/v4/ui/notice";
import { hudVars4 } from "@/components/game/v4/hud4";
const ALL: any = { Bag4, Hobby4, Eatery4, EditRoom4, MarketPlace4, PetHouse4, RecipeShop4, Station4, Store4, WearPanel };
const w = window as any;
w.SENT = []; w.ROUTED = []; w.NEXT = null;
/* 本物（engine.ts）と同じく、答えは画面に映す前に hold へ渡す */
const send = async (body: any, hold?: any) => {
  w.SENT.push(body);
  const r = w.NEXT ? w.NEXT(body) : { ok: false, why: "no-item" };
  await hold?.(r);
  return r;
};
const no = () => {};
function App() {
  const [s, set] = useState<any>(null);
  const notices = useNotices4();
  w.put = (name: string, state: string, more: any = {}) => flushSync(() => set({ name, view: w.DATA[state], more, k: Math.random() }));
  w.push = (n: any) => flushSync(() => notices.push(n));
  const X = s ? ALL[s.name] : null;
  return (
    <div className="gi-frame" data-view="near" data-full="1" data-v4="1" style={hudVars4() as any}>
      <div className="gi-play p4" data-ready="1">
        <BoardView4.Provider value={s?.view ?? null}>
        {X ? <X key={s.k} view={s.view} busy={false} send={send} api={{ act: send, me: async () => ({ ok: false, why: "down" }) }} notice={notices.push} onBack={no} onClose={no} close={no} onRoute={(x: any) => w.ROUTED.push(x)} onEat={no} depart={no} jewels={3} onHold={no} {...s.more} /> : null}
        </BoardView4.Provider>
        {notices.node}
      </div>
    </div>
  );
}
/* onload までに描き終える（混んだ箱では、描く前に drive が走って止まる） */
flushSync(() => createRoot(document.getElementById("root")!).render(<App />));
`;
