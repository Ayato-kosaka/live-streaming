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
 * 足（確かめ）:
 *  1. rule   `components/wardrobe/self.ts` の `wearSelfOf` を表どおりに当てる（歩く姿の id が来たら、棚で引けなくても
 *            その姿が対象。あやとの姿で歩く人はあやと。島の外の入口〈渡さない〉はいままでどおり棚だけ）
 *  2. wire   島の画面が着せ替えの2か所とも歩く姿の値（`charId`）を渡し、`GameWear` が板へ渡し、板の見本の体が
 *            `wearSelfOf` の答えから引かれている
 *  3. door   `/me` の「着せ替え」の札の絵も同じ式で決まる（2026-12-23 の点検: 棚が引けないだけで、札だけあやとの姿だった）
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
  isle: join(SITE, "components", "game", "v4", "Isle4.tsx"),
  door: join(SITE, "components", "wardrobe", "WearDoor.tsx"),
  my: join(SITE, "components", "me", "MyPage.tsx"),
};
for (const [k, p] of Object.entries(FILES)) if (!existsSync(p)) stop(`${k}（${p}）が無い`);
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(p, "utf8")]));

let ts;
try {
  ts = createRequire(join(SITE, "package.json"))("typescript");
} catch {
  stop("site/node_modules に typescript がありません（cd site && npm ci）");
}

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["noself", ["rule"], "self", "return { kind: \"char\", id: self };", "return { kind: \"ayato\" };"],
  /* 直す前: 棚で引けたが絵の無い人を、あやとの姿にする */
  ["barelost", ["rule"], "self", "return shelf.pics ? { kind: \"shelf\" } : { kind: \"char\", id: shelf.who };", "return shelf.pics ? { kind: \"shelf\" } : { kind: \"ayato\" };"],
  /* 直す前: 口に届かないのを「居ない」に倒す */
  ["downisnone", ["rule"], "self", "return { id: last, wait: !last };", "return { id: null, wait: false };"],
  ["nopass", ["wire"], "isle", "close={closeSheet} self={charId} selfWait={selfChar.wait} />", "close={closeSheet} />"],
  ["doorayato", ["door"], "door", "t.kind === \"wait\" ? null : AYATO_SRC", "AYATO_SRC"],
  ["doornopass", ["door"], "my", " self={self} />", " />"],
];

function load(src) {
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", js)(mod, mod.exports);
  return mod.exports;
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
    if (!/wearSelfOf\(s\.st === "ok" \? \{ st: "ok", who: s\.who, pics: pics\.length \} : s, self, selfWait\)/.test(src.panel)) return "板が対象を wearSelfOf で決めていない";
    if (!/const body = target\.kind === "wait" \? null : walker \? charImg\(walker, 640\)/.test(src.panel)) return "見本の体が、歩く姿から引かれていない";
    return null;
  })();
  /* 3. door */
  out.door = (() => {
    if (!src.my.includes('<WearDoor shelf={shelf} at="me" self={self} />') || !src.my.includes("useShelfSelf(")) return "/me が、自分のキャラクターを札に渡していない";
    if (!/wearSelfOf\(/.test(src.door) || !src.door.includes('t.kind === "wait" ? null : AYATO_SRC')) return "札が、まだ分からない人をあやとの姿にする";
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
  console.log(`${hit ? "OK" : "NG"} 対照 ${c[0]}: 赤 ${red.join(",") || "なし"}（狙い ${c[1].join(",")}）`);
  if (!hit) bad = true;
}
process.exit(bad ? 1 : 0);
