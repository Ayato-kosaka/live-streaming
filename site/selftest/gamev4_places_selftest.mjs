/**
 * **画面が、施設の使える・使えないと行き先を、口の答えだけから言うか。**（RU-4。2026-12-23 の総点検 B3・O3・O4・O5・O11）
 *
 *     node site/selftest/gamev4_places_selftest.mjs
 *     BREAK=early node site/selftest/gamev4_places_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 口の側（どの欄も同じに言うか）は `functions/selftest/game_v4_places_selftest.mjs`。
 *
 *  1. table   施設と趣味の表が、口の表（`functions/src/game/v4/places4.ts`）と同じ
 *  2. lock    行き方の錠: 読み終える前は描かない・使えない施設だけに描く・名所写真家だけの人の編集所に錠を描かない
 *  3. street  料理通りへの道は、いま食べられる席のある通りへ。無ければ物語の料理通り
 *  4. how     口の返す手に入れ方の全部に、図鑑の字と線の絵がある（字は使い回さない）
 *  5. kitten  島民レベルの画面の子猫のいる所が、物語で会う所と同じ
 *  6. sole    施設が使えるかを、趣味やレベルから自分で決める所が画面に無い
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { world } from "../../tools/game/sound/load.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const F4 = join(SITE, "..", "functions", "src", "game", "v4");
const stop = (m) => {
  console.log(`確かめられません: ${m}`);
  process.exit(2);
};
let ts;
try {
  ts = createRequire(join(SITE, "package.json"))("typescript");
} catch {
  stop("typescript が無い（cd site && npm ci）");
}
const PLACES = join(V4, "places4.ts");
const ROUTE = join(V4, "screens/Route4.tsx");
const TABLE = join(V4, "screens/table4.ts");
const BOOK = join(V4, "screens/hobby/HobbyBook4.tsx");
const json = (x) => JSON.stringify(x);

/** 字の並び（型の `"a" | "b"`）を読む */
function union(src, name) {
  const f = ts.createSourceFile("x.ts", src, ts.ScriptTarget.ES2022, true);
  const out = [];
  f.forEachChild((n) => {
    if (ts.isTypeAliasDeclaration(n) && n.name.text === name && ts.isUnionTypeNode(n.type)) n.type.types.forEach((t) => out.push(t.literal?.text));
  });
  return out.length ? out : stop(`${name} の型が読めない`);
}
/** 表（`const 名前 = { … }`）の中身を、鍵 → 式の字で */
function table(src, name) {
  const f = ts.createSourceFile("x.tsx", src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  let out = null;
  const walk = (n) => {
    if (ts.isVariableDeclaration(n) && n.name.getText() === name && n.initializer) {
      let o = n.initializer;
      while (o.expression && !ts.isObjectLiteralExpression(o)) o = o.expression;
      if (ts.isObjectLiteralExpression(o)) out = Object.fromEntries(o.properties.map((p) => [p.name.getText(), p.initializer.getText()]));
    }
    ts.forEachChild(n, walk);
  };
  walk(f);
  return out ?? stop(`${name} の表が読めない`);
}

const LEGS = {
  table(e) {
    const mine = Object.fromEntries(Object.entries(table(e(PLACES), "PLACE_HOBBY4")).map(([k, v]) => [k, JSON.parse(v)]));
    const theirs = Object.fromEntries(Object.entries(table(e(join(F4, "places4.ts")), "PLACE_USE4")).map(([k, v]) => [k, JSON.parse(v)]));
    if (json(mine) !== json(theirs)) return `画面の表と口の表が違う（${Object.keys({ ...mine, ...theirs }).filter((k) => json(mine[k]) !== json(theirs[k]))}）`;
  },
  lock(e, m) {
    const { placeHobby4, PLACE_HOBBY4 } = m(PLACES);
    const ids = Object.keys(PLACE_HOBBY4);
    if (ids.some((p) => placeHobby4(null, p)?.locked)) return "くらしを読む前に、錠を描く";
    if (ids.some((p) => placeHobby4({ hobbies: [] }, p)?.locked)) return "使えるかを返さない前の口で、錠を描く";
    const open = Object.fromEntries(ids.map((p) => [p, { open: true }]));
    const photo = { hobbies: [{ id: "photo", open: true }, { id: "gourmet", open: false }], places: { ...open, diner: { open: false, hobby: "gourmet", level: 4 } } };
    const edit = placeHobby4(photo, "edit");
    if (edit?.locked !== false || edit.hobby !== "photo") return `名所写真家だけを始めた人の編集所が ${json(edit)}`;
    const diner = placeHobby4(photo, "diner");
    if (diner?.locked !== true || diner.hobby !== "gourmet") return `使えない料理通りが ${json(diner)}`;
    if (placeHobby4(photo, "store") !== null) return "趣味の要らない売店に、趣味の絵を出す";
  },
  street(e, m) {
    const { openStreet4 } = m(PLACES);
    const { EATS4 } = m(join(V4, "district.ts"));
    /* どの通りに何が開いていても（`seats`）、道は、レシピを持っている料理の通りへ引く。いま開いている通りを教えない（V-C04-15） */
    const v = (own, on, open = true) => ({ gourmet: { open, dishes: own ? [{ id: "x", street: own }] : [], streets: EATS4.map((x) => ({ id: x.street, seats: x.street === on ? [{ seat: 0, free: true, backAt: null, dish: { id: "x" } }] : [] })) } });
    for (const x of EATS4) for (const y of [null, ...EATS4]) if (openStreet4(v(x.street, y?.street)) !== x.doors[0].id) return `${x.name}の料理を持つ人を、${openStreet4(v(x.street, y?.street))} へ案内する（${y?.name ?? "どこも"}開いている）`;
    if (openStreet4(v(null, EATS4[2].street)) !== "diner" || openStreet4(null) !== "diner" || openStreet4(v(EATS4[2].street, null, false)) !== "diner") return "レシピの無い・始めていないときに、物語の料理通りでない";
    /* 食べかけの席があれば、いつもその店の前（屋台も）。席の並びには出ないので、空いた席だけを見ると別の通りへ連れて行く */
    const { SHOPS4, CARTS4 } = m(join(V4, "district.ts"));
    for (const x of [...SHOPS4, ...CARTS4]) {
      const mid = { gourmet: { ...v(EATS4[0].street, null).gourmet, play: { id: "p", at: x.at, dish: { id: "byrek" } } } };
      if (openStreet4(mid) !== x.spot) return `${x.at} に食べかけの席があるのに、${openStreet4(mid)} へ案内する`;
    }
    const isle = e(join(V4, "Isle4.tsx"));
    if (!/goal: goal\.place === "diner" \? \{ \.\.\.goal, place: openStreet4\(viewRef\.current\) \} : goal/.test(isle)) return "島の画面の道案内が、料理通りの通りを選ばない";
  },
  how(e) {
    const hows = union(e(join(F4, "bookview.ts")), "BookHow4");
    const line = table(e(BOOK), "HOW_LINE4");
    const art = table(e(BOOK), "UNKNOWN");
    const lost = hows.filter((h) => !line[h] || !art[h]);
    if (lost.length) return `字か絵の無い手に入れ方: ${lost}`;
    const same = Object.values(line).filter((x, i, all) => all.indexOf(x) !== i);
    if (same.length) return `違う手に入れ方が、同じ字: ${same}`;
  },
  kitten(e) {
    const line = table(e(TABLE), "HOBBY_LINE4").pet;
    if (!/料理通りの奥/.test(line)) return `子猫のいる所が、物語（料理通りの奥の店）と違う: ${line}`;
  },
  sole(e) {
    const over = [];
    const dirs = [V4];
    while (dirs.length) {
      const d = dirs.pop();
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) dirs.push(p);
        else if (/\.tsx?$/.test(f) && !/Bench\.tsx$/.test(f) && p !== PLACES) {
          const src = e(p);
          /* 施設 → 趣味1つの表を、ほかに持たない（趣味 → 施設の表は、行き先を引くだけなので見ない） */
          const f2 = ts.createSourceFile(p, src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
          const walk = (n) => {
            if (ts.isObjectLiteralExpression(n)) {
              const hit = n.properties.filter((x) => ts.isPropertyAssignment(x) && /^(kitchen|petshop|tower|busstop|edit|recipe)$/.test(x.name.getText()) && /^\[?"(cook|pet|photo|travel|gourmet)"/.test(x.initializer.getText()));
              const board = n.properties.some((x) => ts.isPropertyAssignment(x) && /^"(store|market)"$/.test(x.initializer.getText()));
              if (hit.length > 1 && !board) over.push(p.slice(V4.length + 1));
            }
            ts.forEachChild(n, walk);
          };
          walk(f2);
        }
      }
    }
    if (over.length) return `施設 → 趣味の表を自分で持つ: ${over}`;
    if (/hobbies/.test(e(ROUTE))) return "行き方の画面が、趣味から錠を決める";
  },
};
const BREAKS = {
  editgourmet: ["編集所を、美食家だけの施設にする（直す前）", ["table", "lock"], PLACES, 'edit: ["gourmet", "photo"]', 'edit: ["gourmet"]'],
  early: ["読み終える前から、錠を描く（直す前）", ["lock"], PLACES, "?? { open: null }", '?? { open: false, hobby: "cook", level: 2 }'],
  fixedstreet: ["料理通りを、いつも同じ通りにする（直す前）", ["street"], PLACES, "x.street === street)", "false)"],
  openstreet: ["いま店が開いている通りへ案内する（直す前）", ["street"], PLACES, "e.dishes?.[0]?.street", "(e.streets.find((x) => x.seats.length)?.id ?? e.dishes?.[0]?.street)"],
  leftseat: ["食べかけの席を見ない（直す前）", ["street"], PLACES, "return keptSeat4(view)?.spot ?? EATS4", "return EATS4"],
  nogo: ["持ち物からの道だけ、決まった通りへ案内する（直す前）", ["street"], join(V4, "Isle4.tsx"), 'goal.place === "diner" ? { ...goal, place: openStreet4(viewRef.current) } : goal', "goal"],
  noline: ["口の新しい手に入れ方に、字を書き忘れる", ["how"], BOOK, '  veil: "布を外すと撮れる",\n', ""],
  frontdoor: ["子猫が、ペットの家の前にいると言う（直す前）", ["kitten"], TABLE, "料理通りの奥で、小さな", "ペットの家の前で、小さな"],
  owntable: ["島の画面が、施設 → 趣味の表を自分で持つ（直す前）", ["sole"], join(V4, "Isle4.tsx"), "/** 描き手の遊び場の鍵 → 行き先", 'const HOBBY_SPOT = { kitchen: "cook", petshop: "pet", tower: "photo" };\n/** 描き手の遊び場の鍵 → 行き先'],
};
function run(edit) {
  const e = (p) => edit(p, readFileSync(p, "utf8"));
  const load = world({ edit });
  const red = [];
  for (const [k, f] of Object.entries(LEGS)) {
    let why;
    try {
      why = f(e, load);
    } catch (x) {
      why = `投げた: ${x.message}`;
    }
    if (why) red.push([k, why]);
  }
  return red;
}
const broken = ([, , file, a, b]) => (p, src) => (p !== file ? src : src.split(a).length === 2 ? src.replace(a, () => b) : stop(`対照の当て先が1つでない: ${a}`));
const one = process.env.BREAK;
if (one) {
  if (!BREAKS[one]) stop(`BREAK=${one} は無い（${Object.keys(BREAKS).join("・")}）`);
  const red = run(broken(BREAKS[one]));
  for (const [k, m] of red) console.log(`落ちた ${k}: ${m}`);
  process.exit(red.length ? 1 : 0);
}
let bad = 0;
const red = run((_p, src) => src);
for (const k of Object.keys(LEGS)) {
  const m = red.find((x) => x[0] === k)?.[1];
  console.log(m ? `落ちた ${k}: ${m}` : `ok     ${k}`);
  if (m) bad++;
}
for (const [k, b] of Object.entries(BREAKS)) {
  const got = run(broken(b)).map((x) => x[0]);
  const ok = got.join() === b[1].join();
  console.log(`${ok ? "ok    " : "落ちた"} 対照 ${k}（${b[0]}）→ 赤 ${got.join("・") || "なし"}`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
