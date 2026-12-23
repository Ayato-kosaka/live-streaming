/**
 * **口が返す形と、画面が読む形が、両方向で合っているか。**（島のくらし Ver.4）
 *
 *     node site/selftest/gamev4_contract_selftest.mjs
 *     BREAK=rename node site/selftest/gamev4_contract_selftest.mjs   # 口か画面の形を1か所だけ変えた写しで回す → 1
 *
 * 起きたこと（2026-12-23 の総点検）: 画面は口の形を手で写して持っていて、型検査は2つを1度も突き合わせていなかった。口に理由や欄を
 * 足しても画面は知らないままで、画面だけに残った欄は、いつまでも「まだ来ていない」と読まれる。
 *
 *  1. types   口の型（`functions/src`）と画面の型を、下の表 `ROWS` の組ごとに枝の先まで比べる
 *             - 余り   口が返すのに、画面のどの型も知らない欄
 *             - 幻     画面が読むのに、口が返さない欄・値
 *             - 知らない値   口が返す字や数の種類で、画面の型に無いもの
 *             - 潰れ   口は決まった字しか返さないのに、画面が「どんな字でも」と受ける欄（分岐の漏れを型が見つけられない）
 *             - 欠け   口が返さないことのある欄を、画面がいつも在るものとして読む
 *  2. live    口を本当に動かした答え（始めたての人から、5つとも開いた人まで）が、画面の型に収まる。型の付いていない所（`view4` の
 *             頭の欄）は、ここで見る
 *
 * 合わなくてよいものは、理由を書いて `KNOWN` に載せる。合うようになったのに載せたままでも赤。
 *
 * 0=通った / 1=落ちた / 2=見張れない
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SITE, "..");
const ts = createRequire(join(SITE, "package.json"))("typescript");
const F = "functions/src/game/v4/";
const V = "site/components/game/v4/";
const API = `${V}api4.ts`;
const FIELDS = `${V}screens/place/fields4.ts`;
const HOBBY = `${V}screens/hobby/hobby4.ts`;
const WEAR = "site/components/wardrobe/model.ts";
const STOVES = `${V}screens/place/useStoves4.ts`;

/** [答えの欄（`me` の道。操作の答えは `got:`）, 口の型, 画面の型…]。型の名前の後ろの `()` は関数の返り値、`>` は欄を1つ下りる */
const ROWS = [
  ["bag", [`${F}bagview.ts`, "BagView4"], [API, "View4>bag"]],
  ["gather", [`${F}gather.ts`, "GatherView"], [API, "Gather4"]],
  ["travel", [`${F}travel.ts`, "TravelView"], [API, "Travel4"]],
  ["story", [`${F}story.ts`, "StoryView4"], [API, "Story4"]],
  ["shelf", [`${F}shelf.ts`, "ShelfView4"], [API, "Shelf4"]],
  ["stamina", [`${F}stamina.ts`, "staminaView()"], [API, "View4>stamina"]],
  ["levels", [`${F}level.ts`, "levelRows4()"], [API, "View4>levels"]],
  ["places", [`${F}places4.ts`, "placesView4()"], [API, "View4>places"]],
  ["gourmet", [`${F}gourmet.ts`, "GourmetView4"], [FIELDS, "Eatery4View"]],
  ["photo", [`${F}photo.ts`, "PhotoView4"], [FIELDS, "Tower4View"]],
  ["pet", [`${F}pet.ts`, "PetView4"], [FIELDS, "PetHouse4View"], [HOBBY, "PetView4"], [WEAR, "Shape>pet"]],
  ["edit", [`${F}studio.ts`, "EditView4"], [FIELDS, "EditRoom4View"]],
  ["book", [`${F}bookview.ts`, "BookView4"], [HOBBY, "BookView4"], [WEAR, "Shape>book"]],
  ["coop", [`${F}coop.ts`, "CoopView4"], [HOBBY, "HobbyView4>coop"]],
  ["hobbies[].ladder", [`${F}hobbyview.ts`, "hobbyLadder4()"], [HOBBY, "HobbyRow4>ladder"]],
  ["cook", [`${F}parts/cook.ts`, "CookView4"], [STOVES, "Cook4"], [`${V}sell4.ts`, "SellIn4>cook"]],
  ["market", [`${F}parts/market.ts`, "MarketView4"], [`${V}screens/place/MarketPlace4.tsx`, "Market4"]],
  ["shop", [`${F}shop.ts`, "ShopView4"], [`${V}screens/place/Store4.tsx`, "Shop4"], [`${V}sell4.ts`, "SellIn4>shop"]],
  ["boost", [`${F}boost.ts`, "BoostView4"], [`${V}Boost.tsx`, "Boost4"]],
  ["daily.tasks[].type", [`${F}daily.ts`, "DailyType"], [API, "View4>daily>tasks[]>type"]],
  ["got:progress", [`${F}engine.ts`, "Progress4"], [API, "Progress4"]],
  ["got:trip", [`${F}travel.ts`, "Received"], [API, "Received4"]],
  ["got:gathered", [`${F}gather.ts`, "Gathered"], [API, "Gathered4"]],
  ["got:tip", [`${F}story.ts`, "Tipped4"], [API, "Tipped4"]],
  ["got:story", [`${F}story.ts`, "Stepped4"], [API, "Stepped4"], [`${V}story/aim.ts`, "SteppedNow"]],
  ["got:cooked", [`${F}parts/cook.ts`, "Cooked4"], [STOVES, "Cooked4"]],
];
/** 頭の欄の、画面の型（`live` の足が見る） */
const HEAD = [HOBBY, "HobbyView4"];

const BENCH = "確かめ台（*Bench.tsx）だけが読む";
const NOBODY = "画面も確かめ台も読まない。口の持ち主が、使うか消すかを決める";
const LOOSE = "口は決まった字しか返さない。画面の型を口の型から引けば、分岐の漏れが型で落ちる（型の持ち主が替える）";
const CARD = "口の答えのうち、読む所が別の型で受けている";
/** 合っていなくてよいもの（道 → 理由）。合うようになったら消す。`NOBODY` は減らすもので、増やさない */
const KNOWN = {
  "cook.level 余り": BENCH, "cook.xp 余り": BENCH, "cook.cap 余り": BENCH, "cook.grace 余り": BENCH, "cook.fails 余り": BENCH, "cook.stall 余り": BENCH,
  "cook.recipes[].signals 余り": BENCH, "cook.recipes[].sec 余り": BENCH, "coop.counts 余り": BENCH,
  "edit.min 余り": BENCH, "edit.baseMin 余り": BENCH, "edit.boostMin 余り": BENCH, "edit.gourmetLv 余り": BENCH, "edit.media[].coins 余り": BENCH, "edit.media[].direct 余り": BENCH,
  "gourmet.level 余り": BENCH, "gourmet.cap 余り": BENCH, "gourmet.editMin 余り": BENCH, "photo.level 余り": BENCH, "photo.cap 余り": BENCH, "photo.dex 余り": BENCH, "pet.level 余り": BENCH,
  "book.parts[].items[].walk 余り": BENCH,
  "cook.recipes[].starter 余り": NOBODY, "edit.maxLanes 余り": NOBODY, "gourmet.play.startedAt 余り": NOBODY, "photo.play.startedAt 余り": NOBODY, "pet.line 余り": NOBODY, "pet.trickNeed 余り": NOBODY,
  "pet.shop[].story 余り": NOBODY, "book.total 余り": NOBODY, "got:cooked.hit 余り": NOBODY, "got:cooked.miss 余り": NOBODY, "got:story.item 余り": NOBODY, "got:story.foods 余り": NOBODY,
  "shop.bought.cap 余り": "開いたままの前の画面が読む（`shop.ts` の `NO_CAP4`）", "shop.sold.cap 余り": "開いたままの前の画面が読む（`shop.ts` の `NO_CAP4`）", "shop.media[].dish 余り": NOBODY,
  "book.parts[].items[].own 余り": `${CARD}（HobbyBook4.tsx の Item4）`, "book.parts[].items[].how 余り": `${CARD}（HobbyBook4.tsx の Item4）`, "book.parts[].items[].travel 余り": `${CARD}（HobbyBook4.tsx の Item4）`,
  "gourmet.dishes[].shop 余り": `${CARD}（story/whereNext.ts の WhereView4）`, "got:story.had 余り": `${CARD}（story/Layer4.tsx の done）`, "book.wear.hold 余り": `${CARD}（walk4.ts の WearIn4）`,
  "cook.dishes[].gain 余り": BENCH, "region 余り": NOBODY, "coop.card 余り": BENCH,
  "story.step.needs[].at[] 潰れ": LOOSE, "story.step.needs[].trip 潰れ": LOOSE, "story.open[].needs[].at[] 潰れ": LOOSE, "story.open[].needs[].trip 潰れ": LOOSE,
  "shelf.gourmet[].rarity 潰れ": LOOSE, "coop.rows[].by[] 潰れ": LOOSE, "shop.buffs[].app 潰れ": LOOSE, "daily.tasks[].type 潰れ": LOOSE,
  "cook.row[].play.steps[].judge 知らない値": "口の型が「どんな字でも」になっている（返すのは hit と miss だけ。`parts/cook.ts` の CookPlay4）",
  "story.follow 幻": "口は返さない。端末の選びを、島の画面が足す（story/follow.ts の withFollow）",
};

/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["rename", "types", `${F}gather.ts`, "  canShake: boolean;", "  mayShake: boolean;"],
  ["extra", "types", `${F}photo.ts`, "export type PhotoView4 = {", "export type PhotoView4 = {\n  brandNew: number;"],
  ["word", "types", `${F}travel.ts`, "export type TravelView = {", 'export type TravelView = {\n  rides: {id: "taxi"; name: string; min: number; lv: number; open: boolean}[];\n} & {'],
  ["string", "types", API, 'kind: PointKind4; spot: number; food: string; verb: "pick" | "shake" | "dig"; cost: number', 'kind: string; spot: number; food: string; verb: "pick" | "shake" | "dig"; cost: number'],
  ["maybe", "types", `${F}travel.ts`, "export type TravelView = {\n  level: number;", "export type TravelView = {\n  level?: number;"],
  ["head", "live", API, "  choice: Hobby4[];", "  choices: Hobby4[];"],
];

const only = process.env.BREAK;
const die = (why) => (console.error(`見張れない: ${why}`), process.exit(2));

/* ================================================================ 型を読む */

const cache = new Map();
/** @param swap 字を1か所だけ替えた写し（ファイル → 字） */
function program(swap = {}, old) {
  const { options } = ts.convertCompilerOptionsFromJson(
    { strict: true, noEmit: true, skipLibCheck: true, target: "ES2022", lib: ["dom", "dom.iterable", "ES2022"], module: "esnext", moduleResolution: "bundler", jsx: "preserve", resolveJsonModule: true, esModuleInterop: true, paths: { "@/*": [`${SITE}/*`] }, types: ["node"], typeRoots: [`${SITE}/node_modules/@types`] },
    SITE,
  );
  const host = ts.createCompilerHost(options, true);
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (p, o) => {
    const rel = p.startsWith(`${ROOT}/`) ? p.slice(ROOT.length + 1) : p;
    if (swap[rel] !== undefined) return ts.createSourceFile(p, swap[rel], o, true);
    if (!cache.has(p)) cache.set(p, read(p, o));
    return cache.get(p);
  };
  const files = [...new Set([HEAD[0], ...ROWS.flatMap((r) => r.slice(1).map((x) => x[0]))])].map((f) => join(ROOT, f));
  return ts.createProgram(files, options, host, old);
}

function reader(prog) {
  const ck = prog.getTypeChecker();
  const TF = ts.TypeFlags;
  const parts = (t) => (t.isUnion() ? t.types.flatMap(parts) : [t]);
  const live = (list) => list.flatMap(parts).filter((t) => !(t.flags & (TF.Undefined | TF.Null | TF.Void)));
  const isObj = (t) => !!(t.flags & (TF.Object | TF.Intersection)) || (t.flags & TF.TypeParameter && !!t.getConstraint?.());
  const elem = (t) => (ck.isArrayType(t) || ck.isTupleType(t) ? ck.getTypeArguments(t) : null);
  const lookup = ([file, name]) => {
    const sf = prog.getSourceFile(join(ROOT, file));
    if (!sf) die(`${file} が無い`);
    const [head, ...down] = name.split(">");
    const fn = head.endsWith("()");
    const id = fn ? head.slice(0, -2) : head;
    let sym = ck.getSymbolsInScope(sf, fn ? ts.SymbolFlags.Value : ts.SymbolFlags.Type).find((s) => s.name === id && s.declarations?.some((d) => d.getSourceFile() === sf || !d.getSourceFile().isDeclarationFile));
    if (!sym) die(`${file} に ${id} が無い`);
    if (sym.flags & ts.SymbolFlags.Alias) sym = ck.getAliasedSymbol(sym);
    sym = ck.getExportSymbolOfSymbol(sym);
    let t = fn ? ck.getTypeOfSymbol(sym).getCallSignatures()[0]?.getReturnType() : ck.getDeclaredTypeOfSymbol(sym);
    for (const step of down) {
      const k = step.replace("[]", "");
      const p = live([t]).map((x) => ck.getPropertyOfType(x, k)).find(Boolean);
      if (!p) die(`${file} の ${name} に ${k} が無い`);
      t = ck.getTypeOfSymbol(p);
      if (step.endsWith("[]")) t = live([t]).flatMap((x) => elem(x) ?? [])[0] ?? die(`${file} の ${name} の ${k} が並びでない`);
    }
    return t;
  };
  /** 欄の名前 → 型の並び（どの形にも在るとは限らない欄も拾う）。`{}` は「どんな鍵でも」 */
  const fields = (list) => {
    const out = new Map();
    const objs = live(list).filter(isObj);
    for (const t of objs) {
      const any = ck.getIndexTypeOfType(t, ts.IndexKind.String);
      if (any) out.set("{}", { types: [...(out.get("{}")?.types ?? []), any], may: true });
      for (const p of ck.getPropertiesOfType(t)) {
        const ty = ck.getTypeOfSymbol(p);
        const was = out.get(p.name);
        out.set(p.name, { types: [...(was?.types ?? []), ty], may: !!was?.may || !!(p.flags & ts.SymbolFlags.Optional) || parts(ty).some((x) => x.flags & TF.Undefined), n: (was?.n ?? 0) + 1 });
      }
    }
    for (const [k, f] of out) if (k !== "{}" && f.n < objs.length) f.may = true;
    return out;
  };
  const lits = (list, flag) => new Set(live(list).filter((t) => t.flags & flag).map((t) => t.value));
  return { ck, TF, parts, live, isObj, lookup, fields, lits, elem };
}

/** 口の型の並び `S` と、画面の型ごとの並び `Cs` を比べて、`[道, 種類]` を足す */
function compare(R, S, Cs, path, hit, depth = 0, seen = new Set()) {
  /* 自分を中に持つ形（図鑑の、料理の中の料理）は1回だけ見る */
  const pair = [S, ...Cs].map((l) => l.map((t) => t.id).join()).join("|");
  if (depth > 9 || (S.some(R.isObj) && seen.has(pair))) return;
  seen = new Set([...seen, pair]);
  const { TF } = R;
  const s = R.live(S);
  const cs = Cs.map((c) => R.live(c));
  const wide = (list) => list.some((t) => t.flags & (TF.Any | TF.Unknown));
  /* 並び */
  const arr = (list) => list.map(R.elem).filter(Boolean).flat();
  if (arr(s).length || cs.some((c) => arr(c).length)) return compare(R, arr(s), cs.map(arr).filter((c) => c.length), `${path}[]`, hit, depth + 1, seen);
  /* 箱 */
  if (s.some(R.isObj) || cs.some((c) => c.some(R.isObj))) {
    const sf = R.fields(s);
    const cf = cs.filter((c) => !wide(c)).map(R.fields);
    if (cf.length < cs.length) return;
    for (const [k, f] of sf) {
      const at = path ? `${path}.${k}` : k;
      const got = cf.filter((c) => c.has(k) || c.has("{}")).map((c) => c.get(k) ?? c.get("{}"));
      if (!got.length) {
        if (k !== "{}") hit(at, "余り");
        else compare(R, f.types, cf.map((c) => [...c.values()].flatMap((x) => x.types)), at, hit, depth + 1, seen);
        continue;
      }
      if (f.may && k !== "{}" && got.some((c) => !c.may)) hit(at, "欠け");
      /* 口が null を返しうるのに、画面が null を受けない */
      if (f.types.flatMap(R.parts).some((t) => t.flags & TF.Null) && got.some((c) => !c.types.flatMap(R.parts).some((t) => t.flags & (TF.Null | TF.Unknown | TF.Any)))) hit(at, "欠け");
      compare(R, f.types, got.map((c) => c.types), at, hit, depth + 1, seen);
    }
    for (const c of cf) for (const k of c.keys()) if (k !== "{}" && !sf.has(k) && !sf.has("{}")) hit(path ? `${path}.${k}` : k, "幻");
    return;
  }
  /* 葉 */
  for (const c of cs) {
    if (wide(c)) continue;
    for (const [lit, all] of [[TF.StringLiteral, TF.String], [TF.NumberLiteral, TF.Number]]) {
      const [a, b] = [R.lits(s, lit), R.lits(c, lit)];
      const [sw, cw] = [s.some((t) => t.flags & all), c.some((t) => t.flags & all)];
      if (sw && !cw) { if (b.size || !c.some((t) => t.flags & all)) hit(path, "知らない値"); continue; }
      if (a.size && !sw && cw) { if (lit === TF.StringLiteral) hit(path, "潰れ"); continue; }
      for (const x of a) if (!cw && !b.has(x)) hit(path, `知らない値 ${x}`);
      if (!sw && (a.size || !s.some((t) => t.flags & (TF.StringLike | TF.NumberLike)))) for (const x of b) if (!a.has(x)) hit(path, `幻 ${x}`);
    }
    const bool = (list) => list.some((t) => t.flags & TF.BooleanLike);
    if (bool(s) && !bool(c)) hit(path, "知らない値");
  }
}

function typeLeg(R) {
  const found = new Set();
  for (const [name, server, ...clients] of ROWS) compare(R, [R.lookup(server)], clients.map((c) => [R.lookup(c)]), name, (p, k) => found.add(`${p} ${k}`));
  return found;
}

/** 口の本物の答え `v` が、画面の型の並びに収まるか（型の付いていない欄は、ここでしか見られない） */
function fits(R, v, types, path, hit, depth = 0) {
  const list = R.live(types);
  if (!list.length || depth > 9 || list.some((t) => t.flags & (R.TF.Any | R.TF.Unknown))) return;
  if (v === null || v === undefined) return void (types.flatMap(R.parts).some((t) => t.flags & R.TF.Null) || hit(path, "欠け"));
  if (Array.isArray(v)) {
    const el = list.map(R.elem).filter(Boolean).flat();
    if (!el.length) return hit(path, "知らない値");
    for (const x of v) fits(R, x, el, `${path}[]`, hit, depth + 1);
  } else if (typeof v === "object") {
    /* 種類の印（`kind`・`open`）で分かれる形は、値の合う形だけを見る */
    const mine = list.filter((t) => R.isObj(t) && R.ck.getPropertiesOfType(t).every((p) => { const l = R.parts(R.ck.getTypeOfSymbol(p)); return !(p.name in v) || !l.every((x) => x.flags & R.TF.Literal) || l.some((x) => (x.flags & R.TF.BooleanLiteral ? R.ck.typeToString(x) === String(v[p.name]) : x.value === v[p.name])); }));
    const f = R.fields(mine.length ? mine : list);
    for (const [k, x] of Object.entries(v)) {
      const to = f.get(k) ?? f.get("{}");
      if (to) fits(R, x, to.types, path ? `${path}.${k}` : k, hit, depth + 1);
      else hit(path ? `${path}.${k}` : k, "余り");
    }
    for (const [k, x] of f) if (k !== "{}" && !x.may && !(k in v)) hit(path ? `${path}.${k}` : k, "欠け");
  } else if (typeof v === "string") {
    const l = R.lits(list, R.TF.StringLiteral);
    if (!list.some((t) => t.flags & R.TF.String) && !l.has(v)) hit(path, `知らない値 ${v}`);
  } else if (!list.some((t) => t.flags & (typeof v === "number" ? R.TF.NumberLike : R.TF.BooleanLike))) hit(path, "知らない値");
}

function liveLeg(R, views) {
  const found = new Set();
  const say = (p, k) => found.add(`${p.replace(/(items\[\]\.)+items\[\]/, "items[]")} ${k}`);
  const own = new Map(ROWS.filter((r) => /^\w+$/.test(r[0])).map((r) => [r[0], r.slice(2).map(R.lookup)]));
  const head = R.fields([R.lookup(HEAD)]);
  for (const me of views) {
    for (const [k, v] of Object.entries(me)) {
      const to = own.get(k) ?? head.get(k)?.types;
      if (to) fits(R, v, to, k, say);
      else say(k, "余り");
    }
    for (const [k, f] of head) if (!f.may && !(k in me)) say(k, "欠け");
  }
  return found;
}

/* ================================================================ 回す */

const t0 = performance.now();
const sources = Object.fromEntries(CONTROLS.map((c) => [c[2], readFileSync(join(ROOT, c[2]), "utf8")]));
const swapOf = ([name, , file, from, to]) => (sources[file].split(from).length === 2 ? { [file]: sources[file].replace(from, () => to) } : die(`対照 ${name}: ${file} に元の字が1つだけ無い`));
const wanted = only ? CONTROLS.find((c) => c[0] === only) ?? die(`BREAK=${only} という対照は無い`) : null;

const { open4 } = await import("./_render4/mat.mjs");
const G = await open4();
const views = [];
for (const id of ["new", "existing", "reset", "gourmet", "rich", "life", "coop", "trip-more", "bought", "bought-dish", "bought-pet", "veil", "nolm", "empty", "buffed", "max"]) views.push((await G.view(id)).me);

function judge(swap, old) {
  const prog = program(swap, old);
  const R = reader(prog);
  const [types, live] = [typeLeg(R), liveLeg(R, views)];
  const out = [];
  for (const x of types) if (!KNOWN[x]) out.push(["types", x]);
  for (const x of live) if (!KNOWN[x] && !types.has(x)) out.push(["live", x]);
  for (const x of Object.keys(KNOWN)) if (!types.has(x) && !live.has(x)) out.push(["types", `${x}: もう合っているのに KNOWN に残っている`]);
  return { out, prog };
}
const { out, prog } = judge(wanted ? swapOf(wanted) : {});
for (const [leg, x] of out) console.error(`✗ ${leg}: ${x}`);
let bad = out.length > 0;
if (bad && !wanted) console.error("  （このままでは対照を見られない）");
if (!wanted && !bad) {
  for (const c of CONTROLS) {
    const legs = new Set(judge(swapOf(c), prog).out.map((x) => x[0]));
    const ok = legs.has(c[1]);
    if (!ok) bad = true;
    console.log(`  対照 ${c[0].padEnd(7)}${ok ? "○" : "✗"} ${[...legs].join("・") || "赤にならない"}`);
  }
  const loose = Object.values(KNOWN).filter((x) => x === LOOSE).length;
  const nobody = Object.values(KNOWN).filter((x) => x === NOBODY).length;
  console.log(`  組 ${ROWS.length}・口の答え ${views.length} 人ぶん・わけあって合わない ${Object.keys(KNOWN).length}（うち、誰も読まない ${nobody}・潰れ ${loose}）・${((performance.now() - t0) / 1000).toFixed(1)}秒`);
}
if (bad) process.exit(1);
console.log("○ 口が返す形と、画面が読む形が合っている");
