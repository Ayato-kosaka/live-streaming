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
 * | hold | 見えている店は、口が置き場を替えても、離れるまで元の所に在る（歩いて行く途中で消えない） |
 * | quiet | 開いている店の並びを、歩いて見つける前に画面へ出さない（決めるボタンの的は開いた店だけ・行き先の点は12軒とも同じ形） |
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
const SRC = join(ROOT, "functions", "src", "game", "v4", "gourmet.ts");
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
/* 口の表は字で持つので、置き場の写しだけを読む（`gourmet.ts` は firebase-admin を引くので、そのままは読めない） */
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
  hold(L) {
    const { openOf4, near4 } = L(join(V4, "world/gourmet/store.ts"));
    const view = (at) => ({ gourmet: { open: true, canPay: true, sec: 20, play: null, streets: [{ id: "s1", name: "x", seats: [{ seat: 0, free: true, backAt: null, at, dish: { id: "sufllaqe", name: "x", shop: "x" } }] }] } });
    const a = openOf4(view("shop:sufllaqe"))[0];
    near4.set(a.key, a.at);
    const { CARTS4 } = L(join(V4, "district.ts"));
    need(openOf4(view(CARTS4[0].at))[0]?.at === "shop:sufllaqe", "見えている店が、読み直しで別の所へ移った");
    near4.delete(a.key);
    need(openOf4(view(CARTS4[0].at))[0]?.at === CARTS4[0].at, "離れても、元の所に残る");
  },
  quiet(L) {
    const { PLAYS4 } = L(join(V4, "world/plays.ts"));
    const g = PLAYS4.find((p) => p.id === "gourmet");
    const v = { gourmet: { open: true, canPay: true, sec: 20, play: null, streets: [{ id: "s1", name: "x", seats: [{ seat: 0, free: true, backAt: null, at: "shop:sufllaqe", dish: { id: "sufllaqe", name: "x", shop: "料理通りのスフラキの店" } }] }] } };
    const spots = g.spots(v);
    need(spots.length === 12 && spots.filter((s) => s.focus).map((s) => s.id).join() === "eat:ring", `的が ${spots.filter((s) => s.focus).map((s) => s.id).join("・")}`);
    need(g.act("eat:ring", v)?.label === "入る" && g.act("eat:byrek", v) === null, "閉まった店に、入るボタンが出る");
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
  move: ["hold", T("world/gourmet/store.ts"), "near4.get(key) ?? x.at", "x.at"],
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
