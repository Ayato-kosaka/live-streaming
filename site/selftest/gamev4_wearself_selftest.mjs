/**
 * **着せ替えの対象が、島を歩く姿と同じ1つの値から決まっているか。**（`docs/island-game-v4-screens.md` VU-35）
 *
 *     node site/selftest/gamev4_wearself_selftest.mjs
 *     BREAK=empty node site/selftest/gamev4_wearself_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 起きたこと:
 *  - 2026-12-19: 名簿でだけ結ばれた人が、着せ替えではあやとの姿になった（歩く姿と着せ替えで、値が2つあった）
 *  - 2026-12-23: キャラクターの書類は在るが**棚が空**の人（描き直したことの無い人）が、棚を読み終えた瞬間に
 *    「いまの姿」があやとになり、「配信での姿」の枠が消えた。名簿でだけ結ばれた人は、チャンネルが分かる前に島が開くと、あやとの姿で歩いた
 *
 * 足（確かめ）:
 *  1. table  利用者の状態の表（`self.ts` の頭と同じ行）を全部、`selfOf` → 本物の板（`WearPanel.tsx`）に通して HTML に描き、
 *            「いまの姿」と「配信での姿」の絵と字を見る。歩く姿のキャラクターが居る行で、あやとの絵が1枚でも出たら赤
 *  2. steady 読んでいるあいだ → 読めたあと、の順に描いて、配信での姿の枠が消えないか・自分の絵があやとへ替わらないか
 *  3. wire   島・`/me`・`/tip` の3つの入口が、同じ `useSelf` の答えを板へ渡しているか
 *
 * どの足にも、守りを外すと狙った足だけが赤くなる対照（`BREAK=`）がある（`docs/island-standards.md` §15）。
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const stop = (m) => {
  console.log(`確かめられません: ${m}`);
  process.exit(2);
};
const at = (...p) => join(SITE, "components", ...p);
const FILES = {
  self: at("wardrobe", "self.ts"),
  use: at("wardrobe", "useSelf.ts"),
  panel: at("wardrobe", "WearPanel.tsx"),
  game: at("wardrobe", "GameWear.tsx"),
  page: at("wardrobe", "PageWear.tsx"),
  isle: at("game", "v4", "Isle4.tsx"),
  me: at("me", "MyPage.tsx"),
};
for (const [k, p] of Object.entries(FILES)) if (!existsSync(p)) stop(`${k}（${p}）が無い`);
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(p, "utf8")]));

const req = createRequire(join(SITE, "package.json"));
let ts, React, jsx, server;
try {
  ts = req("typescript");
  React = req("react");
  jsx = req("react/jsx-runtime");
  server = req("react-dom/server");
} catch {
  stop("site/node_modules に typescript / react がありません（cd site && npm ci）");
}

/** 守りを外す写し。[名前, 落ちるはずの足, [[ファイル, 元の字, 置き換える字]...]] */
const CONTROLS = [
  /* 直す前の形: 棚が読めたら、空でも棚を対象にし、棚に絵が無ければあやと */
  ["empty", ["table", "steady"], [
    ["self", " && (shelf.w?.outfits.length ?? 0) > 0", ""],
    ["panel", "(worn && outfitPic(worn, w)) || charImg(own, w)", "(worn && outfitPic(worn, w)) || (s.st === \"ok\" ? null : charImg(own, w))"],
  ]],
  /* 直す前の形: 名簿を引かない（開き直した人は、チャンネルが分かる前に引き終えていた） */
  ["noknown", ["table"], [["self", '  if (f.known) return { st: "ok", id: f.known };\n', ""]]],
  /* 直す前の形: 読めなかった・読んでいるを「居ない」に畳む */
  ["fold", ["table"], [["self", '  if (self.st !== "ok") return self;', '  if (self.st !== "ok") return { st: "none", why: "character" };']]],
  /* 直す前の形: 配信での姿の枠を、絵の在るときだけ出す */
  ["hidemini", ["table"], [["panel", "const mini: Mini = {", "const mini: Mini | null = own === null ? null : {"]]],
  ["nopass", ["wire"], [["isle", "self={self} shelf={mock ? null : shelf} />", "self={MOCK_SELF4} shelf={null} />"]]],
  ["twovalues", ["wire"], [["isle", 'const charId = self.st === "ok" ? self.id : null;', "const [charId] = useState<string | null>(null);"]]],
];

const compile = (src) =>
  ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
function load(src, mods = {}) {
  const mod = { exports: {} };
  const need = (id) => (id.endsWith(".css") ? {} : (mods[id] ?? stop(`板が、この確かめの知らない部品を読んでいる: ${id}`)));
  new Function("module", "exports", "require", compile(src))(mod, mod.exports, need);
  return mod.exports;
}

const AYATO = "AYATO";
const el = React.createElement;
const pass = ({ children }) => el("div", null, children);
const nothing = () => null;
/** 本物の板を、枠・くらしの口・絵の測りだけ差し替えて読む */
const panelOf = (src, self) =>
  load(src.panel, {
    react: React,
    "react/jsx-runtime": jsx,
    "@/lib/ayatoArt": { AYATO_SRC: AYATO },
    "@/lib/auth": { useAuth: () => ({}), readySignIn: async () => {} },
    "@/content/game": { WEAR_RANGE: { s: [0.1, 0.5] } },
    "@/components/game/v4/ui/panel": { WorldPanel4: pass, Tabs4: nothing },
    "@/components/game/v4/ui/ItemCell4": { ItemCell4: nothing },
    "@/components/game/v4/Help4": { Help4: nothing },
    "@/components/me/Wardrobe": { outfitName: (o) => o.id, outfitPic: (o) => o.pic },
    "@/lib/charImg": { charImg: (id) => `char:${id}` },
    "./Dressed": { Dressed: ({ body, mode }) => el("img", { "data-mode": mode, src: body }) },
    "./self": self,
    "./model": {
      WEAR_WHY: {}, carryAt: nothing, clampWear: (_k, v) => v, holdsOf: () => [], petsOf: () => [], sameWear: () => true,
      wearNowOf: () => ({ item: null, pet: null, x: 0, y: 0, s: 0 }),
    },
  }).default;

const bag = (who, n) => ({ st: "ok", who, w: { wearing: { outfit: `${who}-o1` }, outfits: Array.from({ length: n }, (_, i) => ({ id: `${who}-o${i + 1}`, pic: `outfit:${who}-o${i + 1}` })) } });
const [wait, down, none] = [{ st: "wait" }, { st: "down" }, { st: "none" }];
const IN = { user: "in", me: "ok", channelId: "ch" };
/**
 * 利用者の状態の表。[状態, `selfOf` に渡すもの, 棚, いまの姿の絵（null は読み込み中）, 配信での姿の絵（null は字の枠、"" は枠なし）, 出る字]
 */
const TABLE = [
  ["ログインしていない", { user: "out", me: "ok" }, wait, AYATO, "", "ログインすると、着せ替えができます"],
  ["ログインを引き継いでいる", { user: "wait", me: "wait" }, wait, null, "", "読み込んでいます"],
  ["自分を読んでいる", { user: "in", me: "wait" }, wait, null, null, "読み込んで"],
  ["自分を読んでいるうちに、棚が「居ない」と答えた", { user: "in", me: "wait" }, none, null, null, "読み込んで"],
  ["チャンネルを結んでいる最中", { user: "in", me: "ok", linking: true }, none, null, null, "読み込んで"],
  ["キャラクターを読んでいる", IN, wait, null, null, "読み込んで"],
  ["書類が在り、棚に絵が2枚", IN, bag("c1", 2), "outfit:c1-o1", "outfit:c1-o1", ""],
  ["書類が在り、棚に絵が1枚", IN, bag("c1", 1), "outfit:c1-o1", "outfit:c1-o1", ""],
  ["書類は在るが、棚が空", IN, bag("c1", 0), "char:c1", "char:c1", ""],
  ["書類は在り、棚の1枚に絵の道が無い", IN, { st: "ok", who: "c1", w: { wearing: { outfit: "x" }, outfits: [{ id: "x", pic: null }] } }, null, "char:c1", ""],
  ["名簿でだけ結ばれている", { ...IN, known: "c9" }, none, "char:c9", "char:c9", ""],
  ["名簿に居て、棚を読んでいる", { ...IN, known: "c9" }, wait, "char:c9", "char:c9", ""],
  ["名簿に居て、棚が読めない・断られた", { ...IN, known: "c9" }, down, "char:c9", "char:c9", "ほかの姿を読めませんでした"],
  ["名簿に居ず、棚が読めない・断られた", IN, down, AYATO, null, "あなたのキャラクターを読めませんでした"],
  ["自分を読めない（棚は読んでいない）", { user: "in", me: "down", off: true }, wait, AYATO, null, "あなたのキャラクターを読めませんでした"],
  ["自分は読めないが、棚は読めた", { user: "in", me: "down" }, bag("c1", 0), "char:c1", "char:c1", ""],
  ["チャンネルを結んでいない", { user: "in", me: "ok" }, none, AYATO, null, "YouTubeのチャンネルがつながると"],
  ["キャラクターが居ない", IN, none, AYATO, null, "あなたの絵が島に来ると"],
];

/** 1つの状態を板に描いて、出ているものを読む */
function draw(m, Panel, [, from, shelf]) {
  const { off, ...f } = from;
  const self = m.selfOf({ ...f, shelf: { on: !off, st: shelf.st, who: shelf.who } });
  const html = server.renderToStaticMarkup(
    el(Panel, {
      who: f.user, view: null, game: "wait", act: nothing, self, signIn: false, name: "ためし", onClose: nothing,
      shelf: { on: !off, s: shelf, busy: null, say: "", wear: nothing, reload: nothing },
    }),
  );
  const looks = /<ul class="wd-looks"[\s\S]*?<\/ul>/.exec(html)?.[0] ?? null;
  const fig = /<figure class="wd-mini">[\s\S]*?<\/figure>/.exec(html)?.[0] ?? null;
  return {
    walk: self.st === "ok" ? self.id : null,
    now: looks ? (/is-on[\s\S]*?<img src="([^"]+)"/.exec(looks)?.[1] ?? null) : null,
    mini: fig === null ? "" : (/<img[^>]* src="([^"]+)"/.exec(fig)?.[1] ?? null),
    /* 絵の無い枠には、字が要る（空の枠を出さない） */
    note: fig ? fig.replace(/<figcaption>.*?<\/figcaption>/, "").replace(/<[^>]+>/g, "").trim() : "",
    text: html.replace(/<[^>]+>/g, ""),
    html,
  };
}

function legs(src) {
  const out = {};
  const m = load(src.self);
  const Panel = panelOf(src, m);
  out.table = (() => {
    for (const row of TABLE) {
      const [what, , , now, mini, say] = row;
      const got = draw(m, Panel, row);
      /* 棚の1枚に絵の道が無い人は、棚の札ではなく見本で見る */
      if (now !== null || !got.walk) {
        const shown = got.now ?? (got.html.includes(AYATO) ? AYATO : null);
        if (now !== null && got.now !== null && got.now !== now) return `${what}: いまの姿が ${got.now}（欲しいのは ${now}）`;
        if (got.now === null && now !== null && now !== AYATO) return `${what}: いまの姿が出ていない`;
        if (now === null && shown !== null) return `${what}: 読んでいるあいだに ${shown} が出た`;
      }
      if (got.mini !== mini) return `${what}: 配信での姿が ${JSON.stringify(got.mini)}（欲しいのは ${JSON.stringify(mini)}）`;
      if (mini === null && !got.note) return `${what}: 配信での姿の枠が空`;
      if (say && !got.text.includes(say)) return `${what}: 「${say}」が出ていない`;
      if (got.walk && got.html.includes(AYATO)) return `${what}: 自分のキャラクターで歩くのに、板にあやとの絵が出た`;
      if (!got.walk && /char:|outfit:/.test(got.html)) return `${what}: あやとの姿で歩くのに、板にキャラクターの絵が出た`;
    }
    return null;
  })();
  out.steady = (() => {
    for (const row of TABLE.filter((r) => r[1].user === "in" && r[2].st !== "wait")) {
      const [what, from, shelf] = row;
      const known = draw(m, Panel, [what, { ...from, known: from.known ?? shelf.who }, wait]);
      const after = draw(m, Panel, row);
      if (known.mini && !after.mini && known.walk && after.walk) return `${what}: 出ていた配信での姿の絵が、読み終えたら消えた`;
      if (known.walk && after.walk && known.walk !== after.walk) return `${what}: 歩く姿が途中で替わった`;
    }
    return null;
  })();
  out.wire = (() => {
    const passes = src.isle.split("<WearScreen4 ").length - 1;
    const same = src.isle.split("self={self} shelf={mock ? null : shelf} />").length - 1;
    if (!passes || same !== passes) return `島の画面の着せ替え ${passes} か所のうち、歩く姿と棚を渡しているのが ${same} か所`;
    if (!src.isle.includes("const selfRead = useSelf(shelf);") || !src.isle.includes('const charId = self.st === "ok" ? self.id : null;')) return "島を歩く姿が useSelf の答えから決まっていない";
    if (!/self=\{self\}/.test(src.game) || /useMyShelf\(/.test(src.game)) return "GameWear が、島の画面の値をそのまま渡していない";
    if (!src.page.includes("const self = useSelf(shelf);") || !/self=\{self\}/.test(src.page)) return "/me・/tip の板が useSelf の答えを渡していない";
    if (!src.me.includes("const self = useSelf(shelf);") || !src.me.includes("self={self}")) return "/me の入口の札が useSelf の答えを使っていない";
    if (!src.use.includes("[signed, read, channelId, linking, on, s.st, who]")) return "useSelf が、チャンネルや棚が替わったときに決め直していない";
    return null;
  })();
  return out;
}

const print = (r) => {
  let bad = false;
  for (const [k, v] of Object.entries(r)) {
    console.log(`${v ? "NG" : "OK"} ${k}${v ? `: ${v}` : ""}`);
    if (v) bad = true;
  }
  return bad;
};

function swap([name, , subs]) {
  const out = { ...SRC };
  for (const [file, from, to] of subs) {
    if (!out[file].includes(from)) stop(`対照 ${name} の元の字が ${file} に無い`);
    out[file] = out[file].split(from).join(to);
  }
  return out;
}

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only) ?? stop(`知らない BREAK: ${only}`);
  console.log(`# 着せ替えの対象（BREAK=${only}）`);
  process.exit(print(legs(swap(c))) ? 1 : 0);
}

console.log(`# 着せ替えの対象（状態 ${TABLE.length} 行）`);
let bad = print(legs(SRC));
for (const c of CONTROLS) {
  const r = legs(swap(c));
  const red = Object.keys(r).filter((k) => r[k]);
  const hit = JSON.stringify(red) === JSON.stringify(c[1]);
  console.log(`${hit ? "OK" : "NG"} 対照 ${c[0]}: 赤 ${red.map((k) => `${k}（${r[k]}）`).join("・") || "なし"}（狙い ${c[1].join(",")}）`);
  if (!hit) bad = true;
}
process.exit(bad ? 1 : 0);
