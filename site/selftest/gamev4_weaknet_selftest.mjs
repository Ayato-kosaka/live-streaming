/**
 * **電波の弱い所・切れた所で、島から落ちない・押したことが無かったことにならない**の見張り（VU-91・記録 #425）。
 *
 *     node site/selftest/gamev4_weaknet_selftest.mjs
 *     BREAK=lost node site/selftest/gamev4_weaknet_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * | 足 | 見ること | 起きたこと（2026-12-23 のレビュー） |
 * | --- | --- | --- |
 * | early | 束が届く前に押した「島を歩く」を覚え、動き出したら1回だけ降りる | 押しても4〜8秒何も起きなかった |
 * | leave | 別の面へ出る前に届くかを確かめ、届かなければ島に残って言う | 「遊び方」でブラウザの誤りの画面になり、島を失った |
 * | pics | 読めない絵は四角を出さず、つながったら取り直す | 板の絵が壊れた四角になった |
 * | album | アルバムは枠を先に出し、束は扉が読む（取り損ねを覚え込まない） | 6秒何も起きず「開けませんでした」になった |
 * | back | 「トップへ戻る」で場面が消えたあと、押した札へ目当てを戻す | 目当てが行き場を失い、矢印も決めるキーも効かなかった |
 *
 * `BREAK` なしで回すと、対照が狙った足だけを赤くすることも見る。終了コード 0=通った / 1=落ちた / 2=見張れない。
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const GAME = join(SITE, "components", "game");
let ts;
try {
  ts = createRequire(join(SITE, "package.json"))("typescript");
} catch {
  console.log("✕ 見張れません: typescript が無い（cd site && npm ci）");
  process.exit(2);
}
const FILES = { early: "early.ts", net: "v4/ui/net4.tsx", isle: "v4/Isle4.tsx", door: "v4/story/AlbumDoor4.tsx", live: "GameLive.tsx", island: "GameIsland.tsx", css: "v4/ui/ui4.css" };
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, readFileSync(join(GAME, f), "utf8")]));
const LEGS = ["early", "leave", "pics", "album", "back"];

/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["lost", "early", "early", 'w.${KEY}=1;d.documentElement', "d.documentElement"],
  ["again", "early", "early", "  w[KEY] = 2;\n", ""],
  ["unread", "early", "live", "if (takeEarlyWalk() && !paused())", "if (!paused() && false)"],
  ["blind", "leave", "isle", "        up.current.setMenuOpen(false);\n        return tellRef.current(", "        up.current.setMenuOpen(false);\n        tellRef.current("],
  ["always", "leave", "net", "  } catch {\n    return false;", "  } catch {\n    return true;"],
  ["square", "pics", "net", '      img.setAttribute(OFF, "");\n', ""],
  ["noretry", "pics", "net", '    window.addEventListener("online", again);\n    return () => {\n      window.clearTimeout(timer);', '    return () => {\n      window.clearTimeout(timer);'],
  ["blank", "album", "door", "    <WorldPanel4 title", "    <div title"],
  ["stuck", "album", "door", '    window.addEventListener("online", again);', ""],
  ["dropped", "back", "live", 'frame.current?.querySelector<HTMLElement>(".gi-walk")?.focus({ preventScroll: true });\n  }, [riding]);', "}, [riding]);"],
];

const js = (src) => ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
/** 字から部品を1つ動かす（`env` は偽の画面） */
function mod(src, env, req = {}) {
  const m = { exports: {} };
  const ctx = vm.createContext({ ...env, module: m, exports: m.exports, require: (id) => req[id] ?? {}, setTimeout, clearTimeout, AbortController, Set, console });
  vm.runInContext(js(src), ctx);
  return m.exports;
}
/** 知らせを受ける偽の的 */
function target() {
  const on = {};
  return {
    on,
    addEventListener: (k, f) => (on[k] ??= []).push(f),
    removeEventListener: (k, f) => (on[k] = (on[k] ?? []).filter((x) => x !== f)),
    fire: (k, e = {}) => (on[k] ?? []).slice().forEach((f) => f(e)),
  };
}
const need = (ok, m) => {
  if (!ok) throw new Error(m);
};

const CHECK = {
  early(s) {
    const attrs = new Map();
    const root = { setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k) };
    const document = Object.assign(target(), { documentElement: root });
    const window = {};
    const m = mod(s.early, { window, document });
    need(m.takeEarlyWalk() === false && attrs.size === 0, "押していないのに押したことになる");
    window.__giEarly = 0;
    vm.runInContext(m.EARLY_WALK, vm.createContext({ window, document }));
    const press = (hit) => document.fire("click", { target: { closest: (q) => (q === "button.gi-walk" && hit ? {} : null) } });
    press(false);
    need(!attrs.size, "ほかの所を押して「じゅんび中」になる");
    press(true);
    need(attrs.size === 1, "押しても「じゅんび中」の姿にならない");
    need(m.takeEarlyWalk() === true, "押したことを覚えていない");
    need(!attrs.size, "動き出しても「じゅんび中」の姿が残る");
    press(true);
    need(!attrs.size && m.takeEarlyWalk() === false, "動き出したあとの押下まで覚える（2回降りる）");
    need(s.island.includes("__html: EARLY_WALK"), "HTML に受けが入っていない");
    need(/if \(takeEarlyWalk\(\) && !paused\(\)\) walkBtn\.current\?\.click\(\)/.test(s.live), "動き出したときに読んでいない");
  },
  async leave(s) {
    const run = (navigator, fetch) => mod(s.net, { navigator, fetch, window: target(), document: target() }).reach4("/play");
    need((await run({ onLine: false }, () => Promise.resolve({}))) === false, "切れている端末で、届くことになる");
    need((await run({ onLine: true }, () => Promise.reject(new Error("net")))) === false, "読めない面を、届くことにする");
    need((await run({ onLine: true }, () => Promise.resolve({ ok: true }))) === true, "読める面へ出られない");
    const body = s.isle.slice(s.isle.indexOf("  const leave = useCallback("), s.isle.indexOf("    [router],"));
    const a = body.indexOf("await reach4(href)"), b = body.indexOf("return tellRef.current("), c = body.indexOf("router.push(href)");
    need(a > 0 && b > a && c > b, "確かめる前に、島から出ている");
    need((s.isle.match(/router\.push\(/g) ?? []).length === 1, "確かめずに出る道が、ほかに在る");
  },
  pics(s) {
    class Img {
      constructor() {
        this.dataset = {};
        this.at = new Map([["src", "/a.webp"]]);
        this.asked = 0;
      }
      getAttribute(k) {
        return this.at.get(k) ?? null;
      }
      setAttribute(k, v) {
        this.at.set(k, v);
      }
      removeAttribute(k) {
        this.at.delete(k);
      }
      set src(v) {
        this.asked++;
        this.at.set("src", v);
      }
    }
    const img = new Img();
    const document = Object.assign(target(), { querySelectorAll: () => (img.at.has("data-off") ? [img] : []) });
    const window = Object.assign(target(), { setTimeout: () => 1, clearTimeout() {} });
    mod(s.net, { window, document, HTMLImageElement: Img, navigator: {} }, { react: { useEffect: (f) => f(), useSyncExternalStore() {} } }).usePics4();
    document.fire("error", { target: img });
    need(img.at.has("data-off"), "読めない絵に印が付かない");
    window.fire("online");
    need(img.asked === 1, "つながっても取り直さない");
    document.fire("load", { target: img });
    need(!img.at.has("data-off"), "読めたのに印が残る");
    need(/img\[data-off\] \{[^}]*content: url\("data:image/.test(s.css), "壊れた絵の四角を隠していない");
  },
  album(s) {
    need(!/import\("\.\/story\/Album4"\)/.test(s.isle) && s.isle.includes("<AlbumDoor4 "), "アルバムの束を、扉を通さずに読んでいる");
    need(s.door.includes("<WorldPanel4 title"), "読めるまで枠が出ない");
    need(/\(\) => live && setOff\(true\)/.test(s.door) && /if \(!off\) return;[\s\S]*addEventListener\("online", again\)/.test(s.door), "取り損ねたあと、つながっても読み直さない");
  },
  back(s) {
    need(/if \(riding \|\| !rideBack\.current\) return;[\s\S]{0,60}rideBack\.current = false;\s*frame\.current\?\.querySelector<HTMLElement>\("\.gi-walk"\)\?\.focus/.test(s.live), "場面が消えたあとに、押した札へ目当てを戻していない");
    need(/rideBack\.current = true/.test(s.live), "「トップへ戻る」が、戻す印を付けていない");
  },
};

async function run(src) {
  const bad = {};
  for (const l of LEGS) {
    try {
      await CHECK[l](src);
    } catch (e) {
      bad[l] = String(e.message ?? e);
    }
  }
  return bad;
}
const broken = ([name, , file, from, to]) => {
  if (SRC[file].split(from).length !== 2) {
    console.log(`✕ 見張れません: 対照 ${name} の外す字が1か所に無い`);
    process.exit(2);
  }
  return { ...SRC, [file]: SRC[file].replace(from, () => to) };
};

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only);
  if (!c) process.exit(2);
  const bad = await run(broken(c));
  for (const [l, m] of Object.entries(bad)) console.log(`  NG   ${l}: ${m}`);
  process.exit(Object.keys(bad).length ? 1 : 0);
}
let ng = 0;
console.log("# 電波の弱い所でも、島から落ちず、押したことが残る");
const got = await run(SRC);
for (const l of LEGS) {
  if (got[l]) ng++;
  console.log(`  ${got[l] ? "NG  " : "ok  "} ${l}${got[l] ? `: ${got[l]}` : ""}`);
}
console.log("\n# 対照: 守りを1つ外すと、その足だけが赤くなる");
for (const c of CONTROLS) {
  const r = Object.keys(await run(broken(c)));
  const ok = r.length === 1 && r[0] === c[1];
  if (!ok) ng++;
  console.log(`  ${ok ? "ok  " : "NG  "} BREAK=${c[0]} → 落ちた足: ${r.join("・") || "なし"}`);
}
process.exit(ng ? 1 : 0);
