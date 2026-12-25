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
 * **ほかの人の画面に映る自分の姿**（#1909 の残り。印 `walkMark4` に料理のほかの品の欄が無く、ほかの人の画面では手が空だった）:
 *  4. mark   書く印（`walkMark4`）に、料理のほかの品が `item`（絵の道と写真か）で載る。料理を持つ人は今までどおり料理だけ
 *  5. others 印の行き来（`walkers.ts`）が品を書き（`item`・`photo`・置き方）、読み（形の合う道だけ。外の道・`..`・珍品でない絵は
 *            捨てて人は残す）、描き手へ渡す（`pickNear` の `item`）。料理の印・品の無い印は前と同じ形
 *  6. rules  ルール（`firestore.rules` の `gameWalk`）が `item`・`photo` を受け、道の形が読み手（`WALK_ITEM`・`walkItemOk`）と
 *            同じで、料理と一緒には受けない。いままでの欄はそのまま（足すだけ）
 *  8. turn   品の傾きと左右の反転（#1979）が、口の着せ替え → 描き手・印まで通る。向きの無い品には欄を足さない
 *  7. drawn  描き手がほかの人の `item` を手に置く（住人と同じ置き方。写真は白い縁の1枚）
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
  walkers: join(SITE, "components", "game", "walkers.ts"),
  rules: join(SITE, "..", "firestore.rules"),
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
  ["noturn", ["turn"], "walk", "    ...turn(w),\n", ""],
  ["nodraw", ["scene"], "scene", ": w?.item ? { key: w.item.src", ": false ? { key: w.item.src"],
  ["nophoto", ["scene"], "scene", "want.photo ? needPhoto(want.src)", "false ? needPhoto(want.src)"],
  ["nopass", ["wire"], "isle", "wear: wearOf4(hold, WEAR_OK),", "wear: null,"],
  ["nocarry", ["wire"], "isle", ", carry: carryOf };", " };"],
  ["marknoitem", ["mark"], "walk", "      : wear?.item\n", "      : false && wear?.item\n"],
  ["nowrite", ["others"], "walkers", "  else if (item) {", "  else if (false) {"],
  ["noread", ["others"], "walkers", ": walkItemOk(item) && placed", ": false && placed"],
  ["nopick", ["others"], "walkers", "...(!r.wear?.dish && r.wear?.item ?", "...(false && r.wear?.item ?"],
  ["norule", ["rules"], "rules", '"dish", "item", "photo", "wx"', '"dish", "wx"'],
  ["ruleshape", ["rules"], "rules", "^/[A-Za-z0-9_-][A-Za-z0-9._/-]{0,199}[.](webp|png|jpg|jpeg)$", "^/.{0,200}$"],
  ["nofolkdraw", ["drawn"], "scene", "w.held ?? (w.item ?", "w.held ?? (false ?"],
  ["nofolkphoto", ["drawn"], "scene", "void (h.photo ? needPhoto(src) : need(src, 0.5))", "void (false ? needPhoto(src) : need(src, 0.5))"],
];

/** 料理の表（`content/game.ts`）の代わり。held.ts が読むものだけ */
const GAME = {
  GAME_RECIPES: [{ slug: "banitsa" }],
  WEAR_RANGE: { x: [0, 1], y: [0, 1], s: [0.15, 0.6] },
  WEAR_TILT: [-180, 180],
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

async function legs(src) {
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
  /* 8. turn */
  out.turn = (() => {
    const { wearOf4, walkMark4 } = load(src.walk, {});
    const { turnCss, turnGrow } = load(src.box, {});
    const ok = { pet: () => false, dish: () => true };
    const w = { x: 0.7, y: 0.6, s: 0.3, hold: { kind: "dish", recipe: "banitsa" } };
    const got = wearOf4({ ...w, r: -45, f: true }, ok);
    if (got?.r !== -45 || got?.f !== true) return `口の向きが描き手へ渡らない: ${JSON.stringify(got)}`;
    const mark = walkMark4({ kind: "char", id: "c1" }, got)?.wear;
    if (mark?.r !== -45 || mark?.f !== true) return `向きが印に載らない: ${JSON.stringify(mark)}`;
    const plain = wearOf4(w, ok);
    if ("r" in plain || "f" in plain) return "向きの無い品に欄を足している";
    if (turnCss(plain) !== undefined || turnCss({ r: -45, f: true }) !== "rotate(-45deg) scaleX(-1)") return "CSS の向きの字が違う";
    if (turnGrow(0) !== 1 || Math.abs(turnGrow(45) - Math.SQRT2) > 1e-9 || Math.abs(turnGrow(180) - 1) > 1e-9) return "傾けた正方形を囲む範囲が違う";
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
  /* 4. mark */
  out.mark = (() => {
    const { walkMark4 } = load(src.walk, {});
    const at = { x: 0.7, y: 0.6, s: 0.3, pet: "cat" };
    const me = { kind: "char", id: "c1" };
    const rare = walkMark4(me, { ...at, dish: null, item: { src: "/game/item/rare-gear.webp", photo: false } });
    if (JSON.stringify(rare?.wear) !== JSON.stringify({ dish: null, item: { src: "/game/item/rare-gear.webp", photo: false }, x: 0.7, y: 0.6, s: 0.3 }))
      return `珍品を持つ人の印に品が載らない（${JSON.stringify(rare?.wear)}）`;
    const photo = walkMark4(me, { ...at, dish: null, item: { src: "/travel/a/b-480.webp", photo: true } });
    if (photo?.wear?.item?.photo !== true) return "写真を持つ人の印に、写真の印が載らない";
    const dish = walkMark4(me, { ...at, dish: "banitsa", item: null });
    if (JSON.stringify(dish?.wear) !== JSON.stringify({ dish: "banitsa", x: 0.7, y: 0.6, s: 0.3 })) return `料理の印の形が前と違う（${JSON.stringify(dish?.wear)}）`;
    if (walkMark4(me, { ...at, dish: null, item: null })?.wear !== null) return "品を持たない人の印に、手に持つものが載る";
    if (walkMark4({ kind: "ayato" }, { ...at, dish: null, item: { src: "/game/item/rare-gear.webp", photo: false } }) !== null) return "あやとの姿で歩く人が印を書く";
    return null;
  })();
  /* 5. others */
  out.others = await (async () => {
    const W = load(src.walkers, {
      "@/lib/firebase": { FIREBASE: { projectId: "p", apiKey: "k" } },
      "@/lib/hereKey": { hereKey: async (u) => `k-${u}` },
      "@/lib/held": load(src.held, { "../content/game": GAME, "./heldBox": load(src.box, {}) }),
      "@/content/residents": { RESIDENTS: [] },
    });
    const sent = [];
    const keep = globalThis.fetch;
    globalThis.fetch = async (_u, init) => {
      sent.push(JSON.parse(init.body).writes[0].update.fields);
      return { ok: true };
    };
    try {
      const link = W.restWalk("balkansvfour", "u1", async () => "tok");
      const base = { icon: "c1", x: 10, y: 20, dir: "front", left: false, walking: false };
      await link.put({ ...base, wear: { dish: null, item: { src: "/game/item/rare-gear.webp", photo: false }, x: 0.7, y: 0.6, s: 0.3 } });
      await link.put({ ...base, wear: { dish: "banitsa", x: 0.7, y: 0.6, s: 0.3 } });
      await link.put({ ...base, wear: { dish: null, item: { src: "//evil.example/a.webp", photo: true }, x: 0.7, y: 0.6, s: 0.3 } });
      await link.put({ ...base, wear: null });
    } finally {
      globalThis.fetch = keep;
    }
    const [a, b, c, d] = sent;
    if (a?.item?.stringValue !== "/game/item/rare-gear.webp" || a?.photo?.booleanValue !== false || a?.ws?.doubleValue !== 0.3 || "dish" in a)
      return `珍品を持つ人の印に、品と置き方が書かれない（${JSON.stringify(a)}）`;
    if (b?.dish?.stringValue !== "banitsa" || "item" in b || "photo" in b) return `料理の印の形が前と違う（${JSON.stringify(b)}）`;
    if (!c || "item" in c || "wx" in c) return `形の違う道を印に書く（${JSON.stringify(c)}）`;
    if (!d || "item" in d || "dish" in d || "wx" in d) return `品の無い印に手のものが書かれる（${JSON.stringify(d)}）`;
    const row = { icon: "c1", x: 1, y: 2, dir: "side", left: false, walking: true, gone: false, dish: null, wx: 0.7, wy: 0.6, ws: 0.3, at: 5 };
    const r1 = W.rowOf("k", { ...row, item: "/travel/a/b-480.webp", photo: true });
    if (JSON.stringify(r1?.wear) !== JSON.stringify({ dish: null, item: { src: "/travel/a/b-480.webp", photo: true }, x: 0.7, y: 0.6, s: 0.3 }))
      return `写真を持つ人の印を読めない（${JSON.stringify(r1?.wear)}）`;
    for (const [what, item, photo] of [["外の道", "//evil.example/a.webp", true], ["..", "/a/../b.webp", true], ["珍品でない絵", "/game/dish/x.webp", false], ["写真か欠け", "/game/item/rare-gear.webp", null]]) {
      const r = W.rowOf("k", { ...row, item, photo });
      if (!r) return `${what}の品の印で、人ごと捨てる`;
      if (r.wear !== null) return `${what}の品を読む（${JSON.stringify(r.wear)}）`;
    }
    const near = W.pickNear([{ ...W.rowOf("k", { ...row, item: "/game/item/rare-gear.webp", photo: false }), key: "k" }], { x: 0, y: 0 });
    if (JSON.stringify(near[0]?.item) !== JSON.stringify({ src: "/game/item/rare-gear.webp", photo: false, x: 0.7, y: 0.6, s: 0.3 }) || near[0]?.held !== null)
      return `描き手へ品が渡らない（${JSON.stringify(near[0])}）`;
    const dishNear = W.pickNear([{ ...W.rowOf("k", { ...row, dish: "banitsa" }), key: "k" }], { x: 0, y: 0 });
    if ("item" in dishNear[0] || dishNear[0].held?.dish !== "banitsa") return "料理の人の渡し方が前と違う";
    return null;
  })();
  /* 6. rules */
  out.rules = (() => {
    const r = src.rules;
    const m = /match \/gameWalk\/\{island\}\/walkers\/\{uid\} \{([\s\S]*?)\n    \}/.exec(r);
    if (!m) return "ルールに gameWalk の印が無い";
    const body = m[1];
    const only = /hasOnly\(\[([^\]]*)\]\)/.exec(body)?.[1].replace(/\s+/g, " ") ?? "";
    for (const k of ["icon", "x", "y", "dir", "left", "walking", "gone", "dish", "wx", "wy", "ws", "wr", "wf", "pet", "seenAt", "item", "photo"])
      if (!only.includes(`"${k}"`)) return `ルールが欄 ${k} を受けない（足すだけのはずが、欄が欠けた）`;
    const re = /d\.item\.matches\("([^"]+)"\)/.exec(body)?.[1];
    if (!re) return "ルールが item の道の形を見ていない";
    if (!body.includes('!d.item.matches(".*[.][.].*")')) return "ルールが道の .. を断らない";
    if (!/"item" in d\)[\s\S]{0,400}!\("dish" in d\)[\s\S]{0,80}d\.photo is bool/.test(body)) return "ルールが料理と一緒の品・写真かの欠けを断らない";
    const W = load(src.walkers, { "@/lib/firebase": { FIREBASE: {} }, "@/lib/hereKey": { hereKey: async () => null }, "@/lib/held": {}, "@/content/residents": { RESIDENTS: [] } });
    const rule = new RegExp(re);
    const samples = ["/game/item/rare-gear.webp", "/travel/north-macedonia/skopje/kosmos-cevapi-480.webp", "/game/lo/plot/x-built.webp", "/cards/a.JPG", "/a.jpeg", "//evil.example/a.webp", "/a/b.gif", "/.hidden.webp", `/${"a".repeat(205)}.webp`, "/a b.webp", "/a?x=1.webp"];
    for (const x of samples) {
      const client = W.WALK_ITEM.test(x);
      if (client !== rule.test(x)) return `道の形が、ルール（${rule.test(x)}）と読み手（${client}）で食い違う: ${x}`;
    }
    return null;
  })();
  /* 7. drawn */
  out.drawn = (() => {
    const s = src.scene;
    if (!s.includes("item?: ({ src: string; photo: boolean; x: number; y: number; s: number } & Turn) | null;")) return "描き手がほかの人の品（item）を受けない";
    if (!s.includes("w.held ?? (w.item ? { dish: \"\", x: w.item.x, y: w.item.y, s: w.item.s, src: w.item.src, photo: w.item.photo, ...turnOf(w.item) } : null)"))
      return "描き手がほかの人の品を手に置かない";
    if (!s.includes("if (!sameHeld(h, o))") || !s.includes("a.s === b.s && a.r === b.r && a.f === b.f")) return "ほかの人の品の向きの変わり目を見分けない";
    if (!s.includes("a.src === b.src")) return "ほかの人の持ち替えを見分けない";
    if (!s.includes("const src = h.src ?? sceneDish(h.dish);") || !s.includes("void (h.photo ? needPhoto(src) : need(src, 0.5))"))
      return "ほかの人の写真を白い縁の1枚にしない";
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
  process.exit(print(await legs(swap(c))) ? 1 : 0);
}

console.log("# 歩く姿の持ち物");
let bad = print(await legs(SRC));
for (const c of CONTROLS) {
  const r = await legs(swap(c));
  const red = Object.entries(r).filter(([, v]) => v).map(([k]) => k);
  const want = c[1];
  const okc = red.length === want.length && want.every((k) => red.includes(k));
  console.log(`${okc ? "OK" : "NG"} 対照 ${c[0]}: 赤 [${red.join(", ")}]（欲しいのは [${want.join(", ")}]）`);
  if (!okc) bad = true;
}
process.exit(bad ? 1 : 0);
