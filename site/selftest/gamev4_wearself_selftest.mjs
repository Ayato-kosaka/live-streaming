/**
 * **着せ替えの対象が、島を歩く姿と同じ1つの値から決まっているか。**（`docs/island-game-v4-screens.md` VU-35。2026-12-19 の問い合わせ）
 *
 *     node site/selftest/gamev4_wearself_selftest.mjs
 *     BREAK=noself node site/selftest/gamev4_wearself_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 起きたこと: 島を自分のキャラクターで歩いている人（キャラクターの書類に `channelId` が無く、住人の名簿で名乗りから
 * 結ばれた人）が着せ替えを開くと、見本があやとの姿になり、持たせた品が自分の姿に付いて見えなかった。歩く姿は
 * 「口の棚 → 名簿」で決まり、着せ替えは棚だけを見ていた（値が2つあった）。
 *
 * 2026-12-23: 読めなかった人が「読み込んでいます…」のまま待たされ、キャラクターの居ない人には理由が出ず、確かめ終わる前に
 * あやとの姿が出ていた。「まだ」「読めなかった」「居ない」を分け、利用者の状態を全部、表に並べて見る（`docs/island-standards.md` §23.14）。
 *
 * 足（確かめ）:
 *  1. rule   `components/wardrobe/self.ts` の `wearSelfOf` を表どおりに当てる（歩く姿の id が来たら、棚で引けなくても
 *            その姿が対象。あやとの姿で歩く人はあやと。島の外の入口〈渡さない〉はいままでどおり棚だけ）
 *  2. wire   島の画面が着せ替えの2か所とも歩く姿の値（`charId`）を渡し、`GameWear` が板へ渡し、板の見本の体が
 *            `wearSelfOf` の答えから引かれている。`/me`・`/tip` も島も、自分の読みと読み直しを板へ渡している
 *  3. table  利用者の状態の表を、本物の板（`WearPanel.tsx`）に描いて、「いまの姿」と「配信での姿」の絵・字・読み直しのボタンを見る
 *  4. steady 自分の読み → 棚の読み、の順に進めて、配信での姿の枠が消えないか・決まる前にあやとの絵が出ないか
 *  5. door   `/me` の「着せ替え」の札の絵も同じ式で決まる（2026-12-23 の点検: 棚が引けないだけで、札だけあやとの姿だった）
 *
 * どの足にも、守りを1本外すと狙った足だけが赤くなる対照（`BREAK=`）がある（`docs/island-standards.md` §15）。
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
const FILES = {
  self: join(SITE, "components", "wardrobe", "self.ts"),
  panel: join(SITE, "components", "wardrobe", "WearPanel.tsx"),
  game: join(SITE, "components", "wardrobe", "GameWear.tsx"),
  page: join(SITE, "components", "wardrobe", "PageWear.tsx"),
  isle: join(SITE, "components", "game", "v4", "Isle4.tsx"),
  door: join(SITE, "components", "wardrobe", "WearDoor.tsx"),
  my: join(SITE, "components", "me", "MyPage.tsx"),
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

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["noself", ["rule", "table", "steady"], "self", "return { kind: \"char\", id: self };", "return { kind: \"ayato\" };"],
  /* 直す前: 棚で引けたが絵の無い人を、あやとの姿にする */
  ["barelost", ["rule", "table", "steady"], "self", "return shelf.pics ? { kind: \"shelf\" } : { kind: \"char\", id: shelf.who };", "return shelf.pics ? { kind: \"shelf\" } : { kind: \"ayato\" };"],
  /* 直す前: 口に届かないのを「居ない」に倒す */
  ["downisnone", ["rule"], "self", "return { id: last, wait: !last };", "return { id: null, wait: false };"],
  ["nopass", ["wire"], "isle", "close={closeSheet} self={charId} selfWait={selfChar.wait} />", "close={closeSheet} />"],
  /* 直す前: 自分の読みを板が見ない（読めない・居ない・まだ、の区別が付かない） */
  ["nome", ["wire", "table", "steady"], "panel", ": s, self, selfWait, me);", ": s, self, selfWait);"],
  /* 直す前: 配信での姿の枠を、絵の在るときだけ出す */
  ["hidemini", ["table", "steady"], "panel", "const mini: Mini = {", "const mini: Mini | null = !miniBody ? null : {"],
  /* 直す前: 読めない・理由の字を出さない */
  ["nowhy", ["table"], "panel", "target.kind === \"down\" ? \"down\" : target.kind === \"ayato\" ? target.why : undefined;", "undefined as \"down\" | undefined;"],
  /* 直す前: 自分のキャラクターは出たが、ほかの姿を読めなかったことを言わない */
  ["noother", ["table"], "panel", "{s.st === \"down\" ? <p", "{false ? <p"],
  ["noretry", ["wire"], "page", "onSelfRetry={read.again}", ""],
  ["doorayato", ["door"], "door", "t.kind === \"wait\" || t.kind === \"down\" ? null : AYATO_SRC", "AYATO_SRC"],
  ["doornopass", ["door"], "my", " self={self} />", " />"],
];

function load(src, mods = {}) {
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  const need = (id) => (id.endsWith(".css") ? {} : (mods[id] ?? stop(`この確かめの知らない部品を読んでいる: ${id}`)));
  new Function("module", "exports", "require", js)(mod, mod.exports, need);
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
    "@/components/game/v4/ui/inner4": { InnerBack4: nothing },
    "@/components/game/v4/ui/panel": { FullScreen4: pass, Tabs4: nothing },
    "@/components/game/v4/ui/ItemCell4": { ItemCell4: nothing },
    "@/components/game/v4/Help4": { Help4: nothing },
    "@/components/game/v4/ui/SignInGo4": { SignInGo4: nothing },
    "@/components/me/Wardrobe": { outfitName: (o) => o.id, outfitPic: (o) => o.pic },
    "@/components/live/SignIn": { SignInWarn: nothing },
    "@/lib/charImg": { charImg: (id) => `char:${id}` },
    "./Dressed": { Dressed: ({ body, mode }) => el("img", { "data-mode": mode, src: body }) },
    "./self": self,
    "./model": {
      WEAR_WHY: {}, carryAt: nothing, clampWear: (_k, v) => v, holdsOf: () => [], kindsOf: () => [], kindOf: () => "d", HOLD_KINDS: {}, petsOf: () => [], sameWear: () => true,
      wearNowOf: () => ({ item: null, pet: null, x: 0, y: 0, s: 0 }),
    },
  }).default;

const bag = (who, n) => ({ st: "ok", who, w: { wearing: { outfit: `${who}-o1` }, outfits: Array.from({ length: n }, (_, i) => ({ id: `${who}-o${i + 1}`, pic: `outfit:${who}-o${i + 1}` })) } });
const [wait, down, none] = [{ st: "wait" }, { st: "down" }, { st: "none" }];
const read = (r, channel, linking = false) => ({ read: r, channel, linking });
const IN = read("ok", true);
/**
 * 利用者の状態の表。
 * [状態, ログイン, 自分の読み, 歩く姿の id, 歩く姿がまだか, 棚, いまの姿の絵（null は出さない）, 配信での姿の絵（null は字の枠、"" は枠なし）, 出る字, 読み直しのボタン]
 */
const TABLE = [
  ["ログインしていない", "out", undefined, null, false, none, null, "", "ログインすると、着せ替えができます", false],
  ["ログインを引き継いでいる", "wait", undefined, null, false, none, null, "", "読み込んでいます", false],
  ["自分を読んでいる", "in", read("wait", false), null, true, null, null, null, "読み込んで", false],
  ["自分を読んでいるうちに、歩く姿の口が「居ない」と答えた", "in", read("wait", false), null, false, null, null, null, "読み込んで", false],
  ["チャンネルを結んでいる最中", "in", read("ok", false, true), null, false, null, null, null, "読み込んで", false],
  ["キャラクターを読んでいる", "in", IN, null, true, wait, null, null, "読み込んで", false],
  ["書類が在り、棚に絵が2枚", "in", IN, "c1", false, bag("c1", 2), "outfit:c1-o1", "outfit:c1-o1", "", false],
  ["書類が在り、棚に絵が1枚", "in", IN, "c1", false, bag("c1", 1), "outfit:c1-o1", "outfit:c1-o1", "", false],
  ["書類は在るが、棚が空", "in", IN, "c1", false, bag("c1", 0), "char:c1", "char:c1", "", false],
  ["書類は在り、棚の1枚に絵の道が無い", "in", IN, "c1", false, { st: "ok", who: "c1", w: { wearing: { outfit: "x" }, outfits: [{ id: "x", pic: null }] } }, "char:c1", "char:c1", "", false],
  ["名簿でだけ結ばれている", "in", IN, "c9", false, none, "char:c9", "char:c9", "", false],
  ["名簿に居て、棚を読んでいる", "in", IN, "c9", false, wait, "char:c9", "char:c9", "", false],
  ["名簿に居て、棚が読めない・断られた", "in", IN, "c9", false, down, "char:c9", "char:c9", "ほかの姿を読めませんでした", true],
  ["名簿に居ず、棚が読めない・断られた", "in", IN, null, true, down, AYATO, null, "あなたのキャラクターを読めませんでした", true],
  ["自分を読めない（棚は読んでいない）", "in", read("down", false), null, true, null, AYATO, null, "あなたのキャラクターを読めませんでした", true],
  ["自分は読めないが、キャラクターは読めた", "in", read("down", false), "c1", false, null, "char:c1", "char:c1", "", false],
  ["チャンネルを結んでいない", "in", read("ok", false), null, false, null, AYATO, null, "YouTubeのチャンネルがつながると", false],
  ["キャラクターが居ない", "in", IN, null, false, none, AYATO, null, "あなたの絵が島に来ると", false],
];

/** 1つの状態を板に描いて、出ているものを読む */
function draw(Panel, [, who, me, self, selfWait, s]) {
  const shelf = s && { s, busy: null, say: "", wear: nothing, reload: nothing };
  const html = server.renderToStaticMarkup(
    el(Panel, { who, view: null, game: "wait", act: nothing, self, selfWait, me, onSelfRetry: nothing, shelf, name: "ためし", onClose: nothing }),
  );
  const fig = /<figure class="wd-mini">[\s\S]*?<\/figure>/.exec(html)?.[0] ?? null;
  const looks = /<ul class="wd-looks"[\s\S]*?<\/ul>/.exec(html)?.[0] ?? "";
  return {
    html,
    now: /is-on[\s\S]*?<img src="([^"]+)"/.exec(looks)?.[1] ?? null,
    mini: fig === null ? "" : (/<img[^>]* src="([^"]+)"/.exec(fig)?.[1] ?? null),
    /* 絵の無い枠には、字が要る（空の枠を出さない） */
    note: fig ? fig.replace(/<figcaption>.*?<\/figcaption>/, "").replace(/<[^>]+>/g, "").trim() : "",
    text: html.replace(/<[^>]+>/g, ""),
  };
}

function legs(src) {
  const out = {};
  /* 1. rule */
  out.rule = (() => {
    const { wearSelfOf, selfCharOf } = load(src.self);
    const ok = { st: "ok", who: "c1", pics: 2 };
    const bare = { st: "ok", who: "c1", pics: 0 };
    const cases = [
      [{ st: "none" }, "c9", { kind: "char", id: "c9" }, "棚で引けない人が自分のキャラクターで歩いている"],
      [{ st: "down" }, "c9", { kind: "char", id: "c9" }, "棚が読めなかったが、自分のキャラクターで歩いている"],
      [{ st: "wait" }, "c9", { kind: "char", id: "c9" }, "棚を読んでいるあいだも、歩く姿"],
      [ok, "c1", { kind: "shelf" }, "棚と歩く姿が同じ"],
      [ok, "c2", { kind: "char", id: "c2" }, "棚と歩く姿が違えば、歩く姿"],
      [ok, null, { kind: "shelf" }, "歩く姿はまだ引けていないが、棚で自分のキャラクターが引けた"],
      [bare, "c1", { kind: "char", id: "c1" }, "棚で引けたが、絵が1枚も無い（前はあやとの姿に変わり「配信での姿」ごと消えた）"],
      [bare, null, { kind: "char", id: "c1" }, "棚で引けたが絵が無く、歩く姿もまだ"],
      [bare, undefined, { kind: "char", id: "c1" }, "島の外の入口（棚で引けたが絵が無い）"],
      [{ st: "wait" }, null, { kind: "wait" }, "まだ決まらない（あやとの姿を先に見せない）", true],
      [{ st: "down" }, null, { kind: "wait" }, "棚も歩く姿も、まだ届いていない", true],
      [{ st: "none" }, null, { kind: "ayato" }, "キャラクターの無い人"],
      [ok, undefined, { kind: "shelf" }, "島の外の入口（棚で引けた）"],
      [{ st: "none" }, undefined, { kind: "ayato" }, "島の外の入口（棚で引けない）"],
    ];
    for (const [shelf, self, want, what, wait] of cases) {
      const got = wearSelfOf(shelf, self, !!wait);
      if (JSON.stringify(got) !== JSON.stringify(want)) return `${what}: ${JSON.stringify(got)}（欲しいのは ${JSON.stringify(want)}）`;
    }
    const who = [
      ["c1", null, null, { id: "c1", wait: false }, "口が答えた"],
      [undefined, "c1", null, { id: "c1", wait: false }, "口はまだだが、名簿で引けた"],
      [null, "c1", null, { id: "c1", wait: false }, "口は居ないと言うが、名簿で引けた"],
      [undefined, null, "c1", { id: "c1", wait: false }, "口に届かないが、この端末で前に引けた"],
      [undefined, null, null, { id: null, wait: true }, "まだ分からない（居ないと言わない）"],
      [null, null, "c1", { id: null, wait: false }, "居ないと答えた（前の答えより新しい）"],
    ];
    for (const [answer, known, last, want, what] of who) {
      const got = selfCharOf(answer, known, last);
      if (JSON.stringify(got) !== JSON.stringify(want)) return `${what}: ${JSON.stringify(got)}（欲しいのは ${JSON.stringify(want)}）`;
    }
    return null;
  })();
  /* 2. wire */
  out.wire = (() => {
    const passes = src.isle.split("<WearScreen4 ").length - 1;
    const withSelf = src.isle.split("<WearScreen4 ").slice(1).filter((t) => t.split("/>")[0].includes("self={charId} selfWait={selfChar.wait}")).length;
    if (!passes || withSelf !== passes) return `島の画面の着せ替え ${passes} か所のうち、歩く姿を渡しているのが ${withSelf} か所`;
    if (!/self=\{self \?\? null\}/.test(src.game)) return "GameWear が歩く姿を板へ渡していない";
    if (!/wearSelfOf\(s\.st === "ok" \? \{ st: "ok", who: s\.who, pics: pics\.length \} : s, self, selfWait, me\)/.test(src.panel)) return "板が対象を wearSelfOf で決めていない";
    if (!/const body = target\.kind === "wait" \? null : walker \? charImg\(walker, 640\)/.test(src.panel)) return "見本の体が、歩く姿から引かれていない";
    for (const k of ["game", "page"]) {
      if (!src[k].includes("me={read.me}") || !src[k].includes("onSelfRetry={read.again}")) return `${k === "game" ? "GameWear" : "PageWear"} が、自分の読みと読み直しを板へ渡していない`;
    }
    return null;
  })();
  const Panel = panelOf(src, load(src.self));
  /* 3. table */
  out.table = (() => {
    for (const row of TABLE) {
      const [what, who, , self, , , now, mini, say, retry] = row;
      const got = draw(Panel, row);
      if (got.now !== now) return `${what}: いまの姿が ${got.now}（欲しいのは ${now}）`;
      if (got.mini !== mini) return `${what}: 配信での姿が ${JSON.stringify(got.mini)}（欲しいのは ${JSON.stringify(mini)}）`;
      if (mini === null && !got.note) return `${what}: 配信での姿の枠が空`;
      if (say && !got.text.includes(say)) return `${what}: 「${say}」が出ていない`;
      if (got.text.includes("もう一度よみこむ") !== retry) return `${what}: 読み直しのボタンが${retry ? "無い" : "出ている"}`;
      if (who !== "out" && (self || now === null) && got.html.includes(AYATO)) return `${what}: 板にあやとの絵が出た`;
    }
    return null;
  })();
  /* 4. steady */
  out.steady = (() => {
    const flow = [
      ["キャラクターを持つ人", [[read("wait", false), null, true, null], [IN, null, true, wait], [IN, "c1", false, wait], [IN, "c1", false, bag("c1", 0)]]],
      ["ログインのあとからチャンネルが結ばれる人", [[read("wait", false), null, false, null], [read("ok", false, true), null, false, null], [IN, null, true, wait], [IN, "c1", false, bag("c1", 1)]]],
    ];
    for (const [what, steps] of flow) {
      for (const [i, st] of steps.entries()) {
        const got = draw(Panel, [what, "in", ...st]);
        if (got.html.includes(AYATO)) return `${what}: ${i + 1}段目で、あやとの絵が出た`;
        if (got.mini === "") return `${what}: ${i + 1}段目で、配信での姿の枠が消えた`;
      }
    }
    return null;
  })();
  /* 5. door */
  out.door = (() => {
    if (!src.my.includes('<WearDoor shelf={shelf} at="me" self={self} />') || !src.my.includes("useShelfSelf(")) return "/me が、自分のキャラクターを札に渡していない";
    if (!/wearSelfOf\(/.test(src.door) || !src.door.includes('t.kind === "wait" || t.kind === "down" ? null : AYATO_SRC')) return "札が、まだ分からない人をあやとの姿にする";
    if (/\?\? AYATO_SRC/.test(src.door)) return "札が、引けなかった人をあやとの姿にする";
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

function swap(c) {
  const [, , file, from, to] = c;
  if (!SRC[file].includes(from)) stop(`対照 ${c[0]} の元の字が ${file} に無い`);
  return { ...SRC, [file]: SRC[file].split(from).join(to) };
}

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only) ?? stop(`知らない BREAK: ${only}`);
  console.log(`# 着せ替えの対象（BREAK=${only}）`);
  process.exit(print(legs(swap(c))) ? 1 : 0);
}

console.log("# 着せ替えの対象");
let bad = print(legs(SRC));
for (const c of CONTROLS) {
  const r = legs(swap(c));
  const red = Object.keys(r).filter((k) => r[k]);
  const hit = JSON.stringify(red) === JSON.stringify(c[1]);
  console.log(`${hit ? "OK" : "NG"} 対照 ${c[0]}: 赤 ${red.map((k) => `${k}（${r[k]}）`).join("・") || "なし"}（狙い ${c[1].join(",")}）`);
  if (!hit) bad = true;
}
process.exit(bad ? 1 : 0);
