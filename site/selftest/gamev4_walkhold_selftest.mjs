/**
 * **着せ替えで持たせた品が、種類を問わず島を歩く姿の手に出るか。**（2026-12-20 のオーナーの指摘「なぜ？不具合じゃん」）
 *
 *     node site/selftest/gamev4_walkhold_selftest.mjs
 *     BREAK=dishonly node site/selftest/gamev4_walkhold_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 起きたこと: 着せ替えで持てる品は4種類（料理 `d:`・外食 `o:`・名所 `l:`・珍品 `r:`。サーバーの `bookview.ts` の
 * `holdArt4` が手に持つ絵を `dish`・`media`・`rare` の3つの形で返す）なのに、島を歩く姿へ渡す `v4/walk4.ts` の
 * `wearOf4` が `kind === "dish"` のときだけ品を渡し、ほかを捨てていた。描き手（`components/game/scene.ts`）も
 * `wear.dish` が無いと手に何も置かなかった。アラートと着せ替えの見本は `lib/held.ts` の `carryOf` で全部描けていた。
 *
 * 足（確かめ）:
 *  1. kinds  `wearOf4` に口の4種類を当てる。料理は今までどおり `dish`（`item` は null）、珍品・外食・名所は `item` に
 *            `carryOf` と同じ絵の道（珍品は `/game/item/<鍵>.webp`、写真は写真の道と `photo: true`）。ペットは今までどおり。
 *            絵の道の崩れた写真は渡さない
 *  2. scene  描き手が `item` を手に置く: 持ち替えの見分けに `item` の道を使い、写真は白い縁の1枚（`needPhoto`。縁の幅は
 *            アラートと同じ `PHOTO_EDGE`）、ほかは絵をそのまま読み、置き方（`layoutHeld`）と姿を替えたときの見せ方が
 *            料理だけで止まらない
 *  3. wire   島の画面が口の着せ替えを `wearOf4` に通して描き手へ渡し、料理のほかの品の絵の道を `carryOf`（アラートと同じ関数）で
 *            決めさせる（`WEAR_OK.carry`）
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
  walk: join(SITE, "components", "game", "v4", "walk4.ts"),
  held: join(SITE, "lib", "held.ts"),
  box: join(SITE, "lib", "heldBox.ts"),
  scene: join(SITE, "components", "game", "scene.ts"),
  isle: join(SITE, "components", "game", "v4", "Isle4.tsx"),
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
  ["dishonly", ["kinds"], "walk", 'w.hold && w.hold.kind !== "dish" && ok.carry ? ok.carry(', "false ? ok.carry("],
  ["nodraw", ["scene"], "scene", ": w?.item ? { key: w.item.src", ": false ? { key: w.item.src"],
  ["nophoto", ["scene"], "scene", "want.photo ? needPhoto(want.src)", "false ? needPhoto(want.src)"],
  ["nopass", ["wire"], "isle", "wear: wearOf4(hold, WEAR_OK),", "wear: null,"],
  ["nocarry", ["wire"], "isle", ", carry: carryOf };", " };"],
];

/** 料理の表（`content/game.ts`）の代わり。held.ts が読むものだけ */
const GAME = {
  GAME_RECIPES: [{ slug: "banitsa" }],
  WEAR_RANGE: { x: [0, 1], y: [0, 1], s: [0.15, 0.6] },
  findPet: (id) => (id === "cat" ? { id: "cat", art: "pet-cat" } : undefined),
};

function load(src, deps) {
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  const req = (name) => {
    if (name in deps) return deps[name];
    throw new Error(`読めない import: ${name}`);
  };
  new Function("module", "exports", "require", js)(mod, mod.exports, req);
  return mod.exports;
}

function legs(src) {
  const out = {};
  /* 1. kinds */
  out.kinds = (() => {
    const box = load(src.box, {});
    const held = load(src.held, { "../content/game": GAME, "./heldBox": box });
    const { wearOf4 } = load(src.walk, {});
    const ok = { pet: (id) => id === "cat", dish: (slug) => slug === "banitsa", carry: held.carryOf };
    const at = { x: 0.7, y: 0.6, s: 0.3 };
    const cases = [
      ["料理 d:", { hold: { kind: "dish", recipe: "banitsa" }, pet: "cat" }, { dish: "banitsa", item: null, pet: "cat" }],
      ["絵の無い料理", { hold: { kind: "dish", recipe: "nope" } }, { dish: null, item: null, pet: null }],
      ["珍品 r:", { hold: { kind: "rare", art: "rare-amber" } }, { dish: null, item: { src: "/game/item/rare-amber.webp", photo: false }, pet: null }],
      ["外食 o:", { hold: { kind: "media", photo: "/game/dine/sofia-1.webp", card: false, v: "x", date: "2026-01-01", mark: "video" }, pet: "cat" }, { dish: null, item: { src: "/game/dine/sofia-1.webp", photo: true }, pet: "cat" }],
      ["名所 l:", { hold: { kind: "media", photo: "/cards/photo/abc.jpg", card: true, v: "y", date: "2026-01-02", mark: "camera" } }, { dish: null, item: { src: "/cards/photo/abc.jpg", photo: true }, pet: null }],
      ["外の道の写真", { hold: { kind: "media", photo: "//evil.example/a.webp" } }, { dish: null, item: null, pet: null }],
      ["迎えていない子", { hold: null, pet: "dog" }, { dish: null, item: null, pet: null }],
    ];
    for (const [what, w, want] of cases) {
      const got = wearOf4({ ...at, ...w }, ok);
      const pick = got && { dish: got.dish, item: got.item ?? null, pet: got.pet ?? null };
      if (JSON.stringify(pick) !== JSON.stringify(want)) return `${what}: ${JSON.stringify(pick)}（欲しいのは ${JSON.stringify(want)}）`;
      if (got.x !== at.x || got.y !== at.y || got.s !== at.s) return `${what}: 位置と大きさが通っていない`;
    }
    if (wearOf4(null, ok) !== null) return "着せ替えが無いのに null でない";
    return null;
  })();
  /* 2. scene */
  out.scene = (() => {
    const s = src.scene;
    if (!/wear: Wear4 \| null;/.test(s)) return "描き手の着せ替えの型が、料理のほかの品（item）を持たない";
    if (!s.includes(": w?.item ? { key: w.item.src, src: w.item.src, photo: w.item.photo }")) return "描き手が持ち替えの見分けに item を使っていない（料理のほかの品を読まない）";
    if (!s.includes("want.photo ? needPhoto(want.src) : need(want.src, 0.5)")) return "写真を白い縁の1枚にしていない";
    if (!/function needPhoto\([^)]*\)[\s\S]{0,900}PHOTO_EDGE_BOTTOM/.test(s)) return "写真の縁がアラートと同じ PHOTO_EDGE で決まっていない";
    if (!s.includes("const holding = (w: Wear4 | null | undefined) => !!(w?.dish || w?.item);")) return "手に持つ品の有無が料理だけで決まる";
    if (!s.includes("if (!wear || !holding(wear)) return;")) return "置き方（layoutHeld）が料理の無いときに止まる";
    if (!s.includes("held.visible = held.texture !== Texture.EMPTY && holding(view?.wear);")) return "姿を替えたとき、料理のほかの品を隠す";
    if (/view\?\.wear\?\.dish|!wear\?\.dish\)/.test(s)) return "描き手に、料理だけを見る分かれ目が残っている";
    return null;
  })();
  /* 3. wire */
  out.wire = (() => {
    if (!src.isle.includes("wear: wearOf4(hold, WEAR_OK),")) return "島の画面が口の着せ替えを wearOf4 に通して描き手へ渡していない";
    if (!src.isle.includes("scene.current?.setView(sceneView)")) return "島の画面が描き手に sceneView を渡していない";
    if (!/const WEAR_OK = \{[^\n]*carry: carryOf \};/.test(src.isle) || !src.isle.includes('import { carryOf } from "@/lib/held";')) return "島の画面が、料理のほかの品の絵をアラートと同じ carryOf で決めていない";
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
  console.log(`# 歩く姿の持ち物（BREAK=${only}）`);
  process.exit(print(legs(swap(c))) ? 1 : 0);
}

console.log("# 歩く姿の持ち物");
let bad = print(legs(SRC));
for (const c of CONTROLS) {
  const r = legs(swap(c));
  const red = Object.entries(r).filter(([, v]) => v).map(([k]) => k);
  const want = c[1];
  const okc = red.length === want.length && want.every((k) => red.includes(k));
  console.log(`${okc ? "OK" : "NG"} 対照 ${c[0]}: 赤 [${red.join(", ")}]（欲しいのは [${want.join(", ")}]）`);
  if (!okc) bad = true;
}
process.exit(bad ? 1 : 0);
