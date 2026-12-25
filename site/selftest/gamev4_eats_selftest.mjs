/**
 * **美食家（島の中の店）の表と、店の見つかりかた。**（VU-103・V-C04-11・V-D05-10）
 *
 *     node site/selftest/gamev4_eats_selftest.mjs
 *     BREAK=id node site/selftest/gamev4_eats_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * | 足 | 見ること |
 * | --- | --- |
 * | ids | 画面の店12軒・屋台の置き場と、口の表（`SHOP_OF4`・`CARTS4`）が、同じ id・同じ通り・同じ料理 |
 * | words | 店先のひとことが、問いの在庫の `intro`・`memory` の字のまま（言っていない言葉を作らない） |
 * | stands | どの店・屋台も、立つ所が足元の手前に在り、置き場の点が 1つずつ違う。歩いて着ける道が引ける |
 * | car | 屋台の足元（左右の車輪まで）と、その前に立つ所が、車道と石段の上に無い（道をふさがない） |
 * | arts | 在庫の料理の全部に、看板・窓・図鑑の影に使う絵が在り、どれも形が違う（どの影か見分けられる） |
 * | time | 戸を押さえる長さ・残り香の長さが、数の表（K-15）と同じ |
 * | phase | 店は「閉まる → 火を入れる → 開く（灯り3 → 2 → 1）→ 残り香 → 閉まる」の順に、切れ目なく替わる。食べ終えた店は出ない |
 * | hold | 扉の前に人が居るあいだは、店じまいの時刻を過ぎても、押さえる長さだけ開いている。離れたら閉まる |
 * | first | はじめの1軒は、近づくまで火を入れず、開いたら食べ終えるまで閉まらない |
 * | quiet | 開いている店の並びを、歩いて見つける前に画面へ出さない（決めるボタンの的は開いた店だけ・行き先の点は12軒とも同じ形）。レシピのある店は「入る」、無い店は「のぞく」 |
 * | hint | 匂わせの字（扉の前の匂い・住人のひとこと）が、料理の名前も、時間の数も言わない。住人のひとことは28字まで |
 * | reach | 開いた店と屋台は、裏・左右・正面のどこから着いても「入る」が出る。それより先に、住人やほかの点を選ばない |
 * | row | 小さな店は、通りごとに軒を寄せて並ぶ（1軒だけ離れない）。公園の通りは、小道の両わきに2軒ずつ |
 * | gone | 前の全画面の板（`Eatery4`）と、その字の作り手（`eatAct4`）が残っていない |
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { transpile } from "./tscache.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SITE, "..");
const V4 = join(SITE, "components", "game", "v4");
const SRC = join(ROOT, "functions", "src", "game", "v4", "streets.ts");
const STOCK = join(ROOT, "tools", "game", "quiz", "stock");
const req = createRequire(join(SITE, "package.json"));
const stop = (why) => {
  console.log(`見張れません: ${why}`);
  process.exit(2);
};
for (const p of [SRC, STOCK, join(V4, "world/gourmet/table.ts")]) if (!existsSync(p)) stop(`${p} が無い`);
let ts;
try {
  ts = req("typescript");
} catch {
  stop("typescript が無い（cd site && npm ci）");
}

/** TS を CommonJS に落として読む（css は読まない）。`swap` は差し替える字（ファイル → [元の字, 置き換える字]） */
function loader(swap) {
  const cache = new Map();
  const find = (base) => ["", ".tsx", ".ts", "/index.tsx", "/index.ts"].map((x) => base + x).find((p) => existsSync(p) && /\.(tsx?|json)$/.test(p));
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    let src = readFileSync(file, "utf8");
    if (swap?.[0] === file) {
      if (!src.includes(swap[1])) stop(`対照が外す字が ${file} に無い: ${swap[1].slice(0, 60)}`);
      src = src.replace(swap[1], swap[2]);
    }
    if (file.endsWith(".json")) return (mod.exports = JSON.parse(src));
    const out = transpile(ts, src, {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    });
    const r = (id) => {
      if (id.endsWith(".css")) return {};
      if (!id.startsWith("@/") && !id.startsWith(".")) return req(id);
      const f = find(id.startsWith("@/") ? join(SITE, id.slice(2)) : join(dirname(file), id.replace(/\.js$/, "")));
      if (!f) throw new Error(`${id} が見つからない（${file}）`);
      return load(f);
    };
    new Function("require", "module", "exports", out)(r, mod, mod.exports);
    return mod.exports;
  };
  return load;
}

const need = (ok, why) => {
  if (!ok) throw new Error(why);
};
const stock = Object.fromEntries(readdirSync(STOCK).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(STOCK, f), "utf8")).dish).map((d) => [d.id, d]));
/* 口の表は字で持つので、置き場の写しだけを読む（`streets.ts`） */
const serverTables = () => {
  const sf = ts.createSourceFile(SRC, readFileSync(SRC, "utf8"), ts.ScriptTarget.ES2022, true);
  const got = {};
  const val = (n) =>
    ts.isAsExpression(n) || ts.isSatisfiesExpression?.(n) ? val(n.expression)
      : ts.isStringLiteralLike(n) ? n.text
        : n.kind === ts.SyntaxKind.TrueKeyword ? true
          : ts.isNumericLiteral(n) ? Number(n.text)
            : ts.isArrayLiteralExpression(n) ? n.elements.map(val)
              : ts.isObjectLiteralExpression(n) ? Object.fromEntries(n.properties.map((p) => [p.name.text, val(p.initializer)]))
                : undefined;
  const walk = (n) => {
    if (ts.isVariableDeclaration(n) && ["SHOP_OF4", "CARTS4"].includes(n.name.text)) got[n.name.text] = val(n.initializer);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  need(got.SHOP_OF4 && got.CARTS4?.length, "口の表 SHOP_OF4・CARTS4 が読めない");
  return got;
};
const SERVER = serverTables();

/** 通り1つに、頼んだ店の開いているくらし */
const view = (rows) => {
  const now = Date.now();
  const shops = rows.map((r) => ({ id: "s1:1", street: "s1", at: "shop:sufllaqe", face: "own", dish: { id: "sufllaqe", name: "x", shop: "x", rarity: "common" }, rarity: "common", scent: "meat", litAt: 0, openAt: 0, closeAt: now + 600_000, own: true, ate: false, ...r }));
  return { gourmet: { open: true, canPay: true, sec: 20, play: null, streets: [{ id: "s1", name: "x", signs: [], seats: [] }], shops } };
};

const LEGS = {
  ids(L) {
    const { SHOPS4, CARTS4, EATS4 } = L(join(V4, "district.ts"));
    need(SHOPS4.length === 12, `店が ${SHOPS4.length} 軒`);
    const mine = Object.fromEntries(SHOPS4.flatMap((s) => s.dishes.map((d) => [d, s.id])));
    const a = Object.entries(mine).sort().join(" ");
    const b = Object.entries(SERVER.SHOP_OF4).sort().join(" ");
    need(a === b, `料理 → 店 が口と違う: ${a} ／ ${b}`);
    need(SHOPS4.every((s) => EATS4.some((e) => e.street === s.street && e.doors.some((d) => d.id === s.spot))), "通りの扉に無い店が在る");
    const row = (c) => `${c.id}:${c.street}:${c.back ? 1 : 0}`;
    need(CARTS4.map(row).sort().join() === SERVER.CARTS4.map(row).sort().join(), "屋台の置き場が口と違う");
  },
  words(L) {
    const { DISH4 } = L(join(V4, "world/gourmet/table.ts"));
    const flat = (s) => s.replace(/[。、\s]/g, "");
    const lost = Object.values(stock).filter((d) => !DISH4[d.id]).map((d) => d.id);
    need(!lost.length, `ひとことの無い料理: ${lost.join("・")}`);
    const bad = Object.entries(DISH4).flatMap(([id, x]) => [x.call, x.more].filter((w) => !w || !flat(`${stock[id]?.intro}／${stock[id]?.memory}`).includes(flat(w))).map((w) => `${id}「${w}」`));
    need(!bad.length, `在庫に無いひとこと: ${bad.join("・")}`);
    /* 同じ料理の、次の席では言葉が替わる。同じ席では替わらない */
    const { callOf4 } = L(join(V4, "world/gourmet/table.ts"));
    const [a, b, again] = [callOf4("byrek", "s1:0:byrek"), callOf4("byrek", "s1:3:byrek"), callOf4("byrek", "s1:0:byrek")];
    need(a !== b && a === again, `同じ料理の2軒目が、同じひとこと（${a}／${b}／${again}）`);
  },
  stands(L) {
    const { SHOPS4, CARTS4 } = L(join(V4, "district.ts"));
    const { roadTo4 } = L(join(V4, "world/gourmet/road.ts"));
    const { placeOf } = L(join(V4, "district.ts"));
    const from = placeOf("busstop").at;
    const all = [...SHOPS4, ...CARTS4];
    for (const s of all) {
      need(s.stand[1] - s.foot[1] >= 20 && s.stand[1] - s.foot[1] <= 60, `${s.id} の立つ所が足元の手前でない（${s.stand}／${s.foot}）`);
      const r = roadTo4(s.at, s.stand, { x: from[0], y: from[1] });
      need(r.pts.length > 2 && r.far < 5000, `${s.id} まで、道が引けない`);
    }
    need(new Set(all.map((s) => s.spot)).size === all.length, "点の id が重なる");
    const near = all.flatMap((a, i) => all.slice(i + 1).filter((b) => Math.hypot(a.stand[0] - b.stand[0], a.stand[1] - b.stand[1]) < 76).map((b) => `${a.id}と${b.id}`));
    need(!near.length, `立つ所が近すぎる: ${near.join("・")}`);
  },
  car(L) {
    const { CARTS4, ISLAND4 } = L(join(V4, "district.ts"));
    const roads = ISLAND4.paths.filter((p) => p.surface === "asphalt" || p.surface === "steps");
    need(roads.length >= 10, `車道と石段が ${roads.length} 本`);
    const gap = (x, y) =>
      Math.min(
        ...roads.flatMap((p) =>
          p.pts.slice(1).map(([bx, by], i) => {
            const [ax, ay] = p.pts[i];
            const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
            return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) - p.w / 2;
          }),
        ),
      );
    const bad = CARTS4.filter((c) => [c.foot, c.stand, [c.foot[0] - 30, c.foot[1]], [c.foot[0] + 30, c.foot[1]]].some(([x, y]) => gap(x, y) < 0));
    need(!bad.length, `車道か石段に掛かる屋台: ${bad.map((c) => c.id).join("・")}`);
  },
  arts(L) {
    const { DISH_ART4, dishUrl4 } = L(join(V4, "dishArt4.ts"));
    const lost = Object.keys(stock).filter((id) => !DISH_ART4[id]?.length);
    need(!lost.length, `絵の無い料理: ${lost.join("・")}`);
    const shades = Object.keys(stock).map((id) => dishUrl4(id, "#000"));
    need(new Set([...shades, dishUrl4(null, "#000")]).size === shades.length + 1, "同じ影の料理が在る");
  },
  time(L) {
    const { TIME4 } = L(join(V4, "world/gourmet/table.ts"));
    const k = L(join(ROOT, "functions/src/game/v4/k.gen.ts")).K["K-15"];
    need(TIME4.hold === k.holdSec && TIME4.scent === k.scentSec, `押さえる ${TIME4.hold}・残り香 ${TIME4.scent} が、K-15 の ${k.holdSec}・${k.scentSec} と違う`);
  },
  phase(L) {
    const { phaseOf4 } = L(join(V4, "world/gourmet/store.ts"));
    const x = { litAt: 100_000, openAt: 190_000, closeAt: 430_000, ate: false };
    const seen = [];
    for (let t = 90_000; t < 500_000; t += 1000) {
      const p = phaseOf4(x, t);
      const k = p ? (p.phase === "open" ? `open${p.lamps}` : p.phase) : "shut";
      if (seen.at(-1)?.[0] !== k) seen.push([k, t]);
    }
    need(seen.map((r) => r[0]).join() === "shut,lit,open3,open2,open1,ember,shut", `順が違う: ${seen.map((r) => r[0]).join()}`);
    const at = Object.fromEntries(seen);
    need(Math.abs(at.open2 - at.open3 - (at.open1 - at.open2)) <= 1000, "灯りの落ちる間が、等しくない");
    need(phaseOf4({ ...x, ate: true }, 200_000) === null, "食べ終えた店が、まだ開いている");
  },
  hold(L) {
    const { shopsOf4, held4 } = L(join(V4, "world/gourmet/store.ts"));
    const { TIME4 } = L(join(V4, "world/gourmet/table.ts"));
    const v = view([{ closeAt: 1_000_000 }]);
    const at = (t) => shopsOf4(v, t)[0]?.phase;
    need(at(999_000) === "open" && at(1_001_000) === "ember", "時刻どおりに閉まらない");
    held4.add("s1:1");
    need(at(1_001_000) === "open" && at(1_000_000 + TIME4.hold * 1000 - 1000) === "open", "扉の前に居るのに、閉まった");
    need(at(1_000_000 + TIME4.hold * 1000 + 1000) === "ember", "いつまでも閉まらない");
    held4.delete("s1:1");
    need(at(1_020_000) === "ember", "離れても、開いたまま");
  },
  first(L) {
    const { shopsOf4, waiting4, rise4 } = L(join(V4, "world/gourmet/store.ts"));
    const v = view([{ id: "first", first: true, litAt: 0, openAt: 0, closeAt: null }]);
    const now = Date.now();
    need(!shopsOf4(v, now).length && waiting4(v)?.key === "first", "近づく前から、火が入っている");
    rise4("first");
    need(shopsOf4(v, Date.now() + 500)[0]?.phase === "lit" && !waiting4(v), "近づいても、火が入らない");
    need(shopsOf4(v, now + 9 * 3_600_000)[0]?.phase === "open", "食べる前に閉まった");
    need(!shopsOf4(view([{ id: "first", first: true, litAt: 0, openAt: 0, closeAt: null, ate: true }]), now + 60_000).length, "食べ終えても、残っている");
  },
  quiet(L) {
    const { PLAYS4 } = L(join(V4, "world/plays.ts"));
    const g = PLAYS4.find((p) => p.id === "gourmet");
    const now = Date.now();
    const soon = { litAt: now - 9000, openAt: now + 60_000, closeAt: now + 300_000 };
    const v = view([{ own: true }, { id: "s1:2", at: "shop:byrek", own: false }, { id: "s1:3", at: "shop:gjelltore", ...soon }]);
    const spots = g.spots(v);
    const on = spots.filter((s) => s.focus).map((s) => s.id).sort().join();
    need(spots.length === 12 && on === "eat:byrek,eat:ring", `的が ${on}`);
    need(g.act("eat:ring", v)?.label === "入る" && g.act("eat:byrek", v)?.label === "のぞく", "レシピのある店・無い店の、決めるボタンの字が違う");
    need(g.act("eat:gjelltore", v) === null && g.act("eat:doner", v) === null, "開いていない店に、ボタンが出る");
  },
  hint(L) {
    const { SMELL4, HUSH4, LATE4 } = L(join(V4, "world/gourmet/table.ts"));
    const names = Object.values(stock).flatMap((d) => [d.name, d.id]);
    const all = [...Object.values(SMELL4).flatMap((x) => [x.door, x.soon]), HUSH4, LATE4];
    const bad = all.filter((w) => names.some((n) => w.includes(n)) || /[0-9０-９]|分|秒/.test(w) || w.length > 28);
    need(!bad.length, `言いすぎの匂わせ: ${bad.join("・")}`);
  },
  reach(L) {
    const { SHOPS4, CARTS4 } = L(join(V4, "district.ts"));
    const { footOf4 } = L(join(V4, "world/gourmet/table.ts"));
    const { shopReach4 } = L(join(V4, "world/gourmet/reach.ts"));
    const bad = [];
    for (const s of [...SHOPS4, ...CARTS4]) {
      const f = footOf4(s.at, s.foot);
      /* 歩いて着ける、いちばん近い所: 正面・左右の壁ぎわ・裏の壁ぎわ */
      const at = { 正面: s.stand, 左: [f.at[0] - f.w / 2 - 20, f.at[1]], 右: [f.at[0] + f.w / 2 + 20, f.at[1]], 裏: [f.at[0], f.at[1] - f.d - 18] };
      for (const [k, [x, y]] of Object.entries(at)) if (!(shopReach4(f, s.stand, { x, y }) < 1)) bad.push(`${s.id}の${k}`);
      if (shopReach4(f, s.stand, { x: s.stand[0] + 260, y: s.stand[1] }) < 1) bad.push(`${s.id}から遠いのに出る`);
    }
    need(!bad.length, `「入る」が出ない: ${bad.join("・")}`);
    const { isleOrder } = L(join(V4, "story/aim.ts"));
    need(typeof isleOrder === "function", "決めるボタンの順が無い");
  },
  row(L) {
    const { EAT_SHOPS_SMALL } = L(join(V4, "island4.ts"));
    const by = {};
    for (const r of EAT_SHOPS_SMALL) (by[r.street] ??= []).push(r);
    for (const [k, v] of Object.entries(by)) {
      need(v.length >= 2, `${k} に店が1軒だけ離れている`);
      const xs = v.map((r) => r.x).sort((a, b) => a - b);
      need(xs.slice(1).every((x, i) => x - xs[i] <= 190), `${k} の店が離れすぎる（${xs.join("・")}）`);
    }
    const park = by["eats-park"].map((r) => r.x);
    need(park.filter((x) => x < 2120).length === 2 && park.filter((x) => x > 2120).length === 2, `公園の通りが、小道の両わきに2軒ずつでない（${park.join("・")}）`);
  },
  gone() {
    need(!existsSync(join(V4, "screens/place/Eatery4.tsx")) && !existsSync(join(V4, "screens/place/eatery4.css")), "前の板が残っている");
    const isle = L0["Isle4.tsx"] ?? readFileSync(join(V4, "Isle4.tsx"), "utf8");
    need(!/Eatery4|eatAct4|eatStreet/.test(isle), "島の画面が、前の板を呼ぶ");
  },
};
const L0 = {};
const T = (f) => join(V4, f);
/** [名前, 赤くなるはずの足, ファイル, 元の字, 置き換える字] */
const BREAKS = {
  id: ["ids", T("district.ts"), 'shop4("doner", "eat-doner", "eat:doner", ["doner"])', 'shop4("doner", "eat-doner", "eat:doner", ["donner"])'],
  word: ["words", T("world/gourmet/table.ts"), "念願のムサカ", "世界一のムサカ"],
  far: ["stands", T("district.ts"), "stand: [c.at[0], c.at[1] + EAT_STAND]", "stand: [c.at[0], c.at[1] - EAT_STAND]"],
  road: ["car", T("island4.ts"), "at: [3420, 2320]", "at: [3420, 2420]"],
  same: ["arts", T("dishArt4.ts"), "DISH_ART4[id ?? \"?\"]", "DISH_ART4[id && id === \"doner\" ? \"byrek\" : id ?? \"?\"]"],
  short: ["time", T("world/gourmet/table.ts"), "scent: 45", "scent: 20"],
  dark: ["phase", T("world/gourmet/store.ts"), "Math.ceil((3 *", "Math.ceil((2 *"],
  slam: ["hold", T("world/gourmet/store.ts"), "held && now <", "false && now <"],
  early: ["first", T("world/gourmet/store.ts"), "if (at === undefined) continue;", ""],
  name: ["hint", T("world/gourmet/table.ts"), "お肉の焼ける匂いがする", "ムサカの焼ける匂いがする"],
  all: ["quiet", T("world/gourmet/index.tsx"), "focus: open || shut,", "focus: true,"],
  narrow: ["reach", T("world/gourmet/reach.ts"), "SHOP_REACH4 = 78", "SHOP_REACH4 = 14"],
  lone: ["row", T("island4.ts"), 'x: 1935, door: -28, y: 2632', 'x: 1765, door: -28, y: 2632'],
  board: ["gone", null, "", ""],
};

const run = (tag) => {
  const b = BREAKS[tag];
  const red = [];
  L0["Isle4.tsx"] = tag === "board" ? 'import Eatery4 from "./screens/place/Eatery4";' : undefined;
  for (const [leg, f] of Object.entries(LEGS)) {
    try {
      f(loader(b?.[1] ? b.slice(1) : null));
      if (!tag) console.log(`ok     ${leg}`);
    } catch (e) {
      red.push(leg);
      if (!tag) console.log(`落ちた ${leg}: ${e.message}`);
    }
  }
  return red;
};
const only = process.env.BREAK;
if (only) {
  if (!BREAKS[only]) stop(`対照 ${only} が無い（${Object.keys(BREAKS).join("・")}）`);
  const red = run(only);
  console.log(`BREAK=${only} → 赤 ${red.join("・") || "なし"}`);
  process.exit(red.length ? 1 : 0);
}
let bad = run("").length;
for (const [tag, [leg]] of Object.entries(BREAKS)) {
  const red = run(tag);
  const ok = red.join("・") === leg;
  if (!ok) bad += 1;
  console.log(`${ok ? "ok    " : "落ちた"} 対照 ${tag} → 赤 ${red.join("・") || "なし"}`);
}
process.exit(bad ? 1 : 0);
