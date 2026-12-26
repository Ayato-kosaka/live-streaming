/**
 * **物語の側（#1810）から島の画面の側への依頼**（2026-12-13）と、**ほかの人の画面の連れたペット**（V-A03-1）の、画面の側の見張り。
 * 口の側（第4話の「売店で売る」が `shop.sell` で進む・くらしの `card`）は `functions/selftest/game_v4_storyasks_selftest.mjs`。
 *
 *     node site/selftest/gamev4_storyasks_selftest.mjs
 *     BREAK=nodish node site/selftest/gamev4_storyasks_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 足（6本）
 *
 *  1. sell   遊ぶ人の売店の画面（`screens/place/Store4.tsx`。検証用の `ShopBench.tsx` ではない）は食材・料理・メディア素材を
 *            買い取る（V-B07-1）。行は口の `cook.foods`・`cook.dishes`・`shop.media` から組み（`sell4.ts`）、1つの格子に並べ（はじめは「すべて」。
 *            品が増えた人には、種類の札で絞れるようにする。`useKinds4`）、選んで押すとクッキングの板と同じ `shop.sell`（`{key, n}`。数を選ばなければ 1）を送る。1日の上限は3つで1つ。
 *            売ったら、品の種類（食材・料理・写真素材・動画素材）によらず知らせが出る（依頼1。第4話の手順「売店で売る」が売店で進む）
 *            珍品（めずらしい品）は `rare` の足が見る
 *  5. rare   珍品（決定の記録 0141・V-B07-1・V-E04-2）: 売店の行は口の `shop.rares` から組み、いちばん後ろに並ぶ（前の口には無いので、
 *            欄が無くても落ちない）。「ぜんぶ」に入れず、物語や案内がこちらから選んで売らせない（`askSell4`）。売る前・市場に出す前に
 *            「1つだけ・図鑑と着せ替えには残る」の1行を添える（`sellLine4`。2つ以上持っていれば「1つだけ」と言わず、買っただけで
 *            図鑑に無い品には「残る」と言わない）
 *  6. hold   買った品と手に持つ品（決定の記録 0141・V-A02-2・V-A02-3）: 着せ替えの一覧に、買って手元に在る品も並び、その印が付く
 *            （`wardrobe/model.ts` の `holdsOf`）。手に持っている、買っただけの品の最後の1つを手放す前（売る・市場に出す・食べる・
 *            編集に入れる）にだけ、外れると言う（`losesHold4`）。手に持っていなければ、着せ替えから無くなると言う（`partLine4`）。市場では、
 *            図鑑にまだ無い品にだけ、買うと持てること・図鑑には載らないことを言う（`buyLines4`）。別の端末で品を手放したあとも、選んだ子は付く
 *            （`againWear`）。前の口（`book.hand` の欄が無い）では、手放す前のことを言わず、落ちない
 *  2. host   `StoryHost4.hideAction`: 隠しているあいだは決めるボタンも決めるキーも無い。物語の操作（`story.`）の断りは、
 *            島の画面が字を出さない。ほかの操作の断りは出す（依頼2）
 *  3. route  点を行き先にした印は、点を描き手に渡したあとで引く（`setTimeout` に頼らない）。最初の印が出る・行き先が替わったら
 *            前の点を指さない・描き手ができる前の頼みも捨てない・着いたあとに点が替わっても引き直さない（依頼4。04:01）。
 *            行き方の一覧から引いた道を歩いているあいだは、物語の層が道を上書きしない（記録 #408）
 *  4. pet    ほかの人の印の `pet`（英小文字・数字・ハイフン 30 字まで）を読み、近い順の人に渡し、描き手は Ver.4 の島だけで描く。
 *            いまの版の島は1画素も変えない（印に `pet` が無ければ渡すものは前と同じ・描き手は `v4` が無ければ描かない）。
 *            書く側: Ver.4 の島の書く印に連れている子を載せ、形の合う字だけを `gameWalk` に書き（ルールが受ける形。PR #1835）、
 *            連れる子を替えたら止まっていても書き直す。いまの版の層の書く印は前と同じ（ペットを載せない）
 *
 * TS は**その場で JS に直して**動かす（`gamev4_islegaps_selftest.mjs` と同じ手）。写しを置かない。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * `BREAK=<名前>` で、その写しだけで回して終了コード 1 を返す。名前なしで回すと、全部の対照が狙った足だけを赤くすることも見る。
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { emitProject } from "./tsout.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");
const V4 = join(GAME, "v4");
const WARDROBE = join(SITE, "components", "wardrobe");
const read = (p) => readFileSync(p, "utf8");
const SRC = {
  "sell4.ts": read(join(V4, "sell4.ts")),
  "hold4.ts": read(join(V4, "hold4.ts")),
  "model.ts": read(join(WARDROBE, "model.ts")),
  "WearPanel.tsx": read(join(WARDROBE, "WearPanel.tsx")),
  "Bag4.tsx": read(join(V4, "screens", "Bag4.tsx")),
  "EditRoom4.tsx": read(join(V4, "screens", "place", "EditRoom4.tsx")),
  "host4.ts": read(join(V4, "host4.ts")),
  "walkers.ts": read(join(GAME, "walkers.ts")),
  /* 遊ぶ人の売店（2026-12-15 から。前は検証用の `ShopBench.tsx` を読んでいた） */
  "Store4.tsx": read(join(V4, "screens", "place", "Store4.tsx")),
  "MarketPlace4.tsx": read(join(V4, "screens", "place", "MarketPlace4.tsx")),
  "facility4.tsx": read(join(V4, "screens", "place", "facility4.tsx")),
  /* 売れたコインの知らせ（どの施設でも、島の画面の返事が1度だけ言う） */
  "reply4.ts": read(join(V4, "screens", "reply4.ts")),
  "slot4.ts": read(join(V4, "slot4.ts")),
  "Layer4.tsx": read(join(V4, "story", "Layer4.tsx")),
  "Isle4.tsx": read(join(V4, "Isle4.tsx")),
  "walk4.ts": read(join(V4, "walk4.ts")),
  "scene.ts": read(join(GAME, "scene.ts")),
  "PlayLayer.tsx": read(join(GAME, "PlayLayer.tsx")),
};

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["nodish", "sell", "sell4.ts", "    ...(v.cook?.dishes ?? [])\n", "    ...([] as NonNullable<NonNullable<SellIn4[\"cook\"]>[\"dishes\"]>)\n"],
  ["mediaonly", "sell", "Store4.tsx", "  const rows = sellRows4(view as View4 & SellIn4)", "  const rows = sellRows4({ shop } as View4 & SellIn4)"],
  ["onlyfood", "sell", "Store4.tsx", "    .filter((x) => !!x.look.art);", "    .filter((x) => !!x.look.art && x.r.kind === \"food\");"],
  ["nosoldline", "sell", "reply4.ts", "  if (coin > 0) notices.push({", "  if (coin > 99999) notices.push({"],
  ["twicesold", "sell", "Store4.tsx", "    if (r.got?.sold) setSold(true);", "    if (r.got?.sold) setSold(true);\n    if (r.got?.sold) notice({ text: `コイン +1` });"],
  ["daycap", "sell", "Store4.tsx", "disabled={busy} onClick={() => void sell()}", "disabled={busy || shop.sold.coins >= 300} onClick={() => void sell()}"],
  ["mutesold", "sell", "sell4.ts", '  if (key.startsWith("m:")) return { kind: "food", id: key.slice(2) };\n', ""],
  ["norare", "rare", "sell4.ts", "    ...(v.shop?.rares ?? [])", "    ...([] as NonNullable<NonNullable<SellIn4[\"shop\"]>[\"rares\"]>)"],
  ["oldserver", "rare", "sell4.ts", "    ...(v.shop?.rares ?? [])", "    ...v.shop!.rares!"],
  ["rareall", "rare", "sell4.ts", 'row.kind === "food" || row.kind === "dish";', 'row.kind !== "media";'],
  ["askrare", "rare", "sell4.ts", 'rows.filter((r) => r.kind !== "rare")', "[...rows]"],
  ["onlyone", "rare", "sell4.ts", '(have === 1 ? ["1つだけの"] : [])', '["1つだけの"]'],
  ["staysall", "rare", "sell4.ts", "rare && inBook4(v, key) === true", "rare"],
  ["noline", "rare", "Store4.tsx", "sub={line.length ? <PickLine4 lines={line} /> : null}", "sub={null}"],
  ["nolistline", "rare", "MarketPlace4.tsx", "sub={line.length ? <PickLine4 lines={line} /> : null}", "sub={null}"],
  ["nobought", "hold", "model.ts", "  walk(book?.hand, true);\n", ""],
  ["noboughtmark", "hold", "model.ts", "  walk(book?.hand, true);\n", "  walk(book?.hand);\n"],
  ["nowhile", "hold", "WearPanel.tsx", '{h.bought ? <span className="wd-while">持っている間だけ</span> : null}', "{null}"],
  ["losealways", "hold", "hold4.ts", "return n > 0 && n >= w.hand;", "return n > 0;"],
  ["loseown", "hold", "hold4.ts", 'if (!w?.item || typeof w.hand !== "number") return false;', "if (!w?.item) return false;\n  if (typeof w.hand !== \"number\") return Object.keys(out).some((k) => handKey4(k) === w.item);"],
  ["losesum", "hold", "hold4.ts", "a + (handKey4(key) === w.item ? k : 0)", "(handKey4(key) === w.item ? k : a)"],
  ["buysaysall", "hold", "hold4.ts", " && !v.book.hand.some((x) => x.key === k)", ""],
  ["buyold", "hold", "hold4.ts", "!!v.book?.hand && inBook4", "inBook4"],
  ["nolose", "hold", "sell4.ts", "const then = part.length ? part : rare", "const then = rare"],
  ["noeatline", "hold", "Bag4.tsx", "partLine4(view as HoldIn4, { [sel.it.key]: 1 }, \"食べると\")", "[]"],
  ["noeditline", "hold", "EditRoom4.tsx", "partLine4(view as HoldIn4, sel, \"入れると\")", "([] as string[])"],
  ["nobuyline", "hold", "MarketPlace4.tsx", "<PickLine4 lines={says} />", "{null}"],
  ["nobookline", "hold", "hold4.ts", '        ["図鑑には", "のらないよ"],\n', ""],
  ["halfgone", "hold", "hold4.ts", "return n > 0 && have > 0 && n >= have;", "return n > 0 && have > 0;"],
  ["onlyworn", "hold", "hold4.ts", "return leavesHold4(v, out) ?", "return false ?"],
  ["oneline", "hold", "sell4.ts", "return [what, then].filter((x) => x.length > 0);", "return [[...what, ...then]].filter((x) => x.length > 0);"],
  ["stalewear", "hold", "model.ts", 'if (why !== "not-dex" ||', 'if (why ||'],
  ["loopwear", "hold", "model.ts", " || w.item === back.item || w.pet === back.pet)", " || w.item === back.item)"],
  ["noagain", "hold", "WearPanel.tsx", "      r = await post(again);\n", ""],
  ["plainrare", "rare", "reply4.ts", ", ...soldRare4(prev, got, coin) });", " });"],
  ["fliptabs", "rare", "facility4.tsx", "  if (many && !on) setOn(true);\n", "  if (many !== on) setOn(many);\n"],
  ["gatherrare", "rare", "MarketPlace4.tsx", "      : sell.length\n", "      : false\n"],
  ["offerrare", "rare", "MarketPlace4.tsx", " ?? sell.find((x) => !isRare(x.s.key));", " ?? sell[0];"],
  ["overmenu", "route", "host4.ts", "  return !!routing?.startsWith(BY_MENU) && !asked && drawn === step;", "  return false && !!routing?.startsWith(BY_MENU) && !asked && drawn === step;"],
  ["layerover", "route", "Layer4.tsx", "    if (waits) {", "    if (waits && !a) {"],
  ["showhidden", "host", "Isle4.tsx", "  const shownAction = actionHidden || (action?.lock && route?.auto) ? null : action;", "  const shownAction = action;"],
  ["lockauto", "host", "Isle4.tsx", " || (action?.lock && route?.auto) ? null", " ? null"],
  ["swap", "host", "Isle4.tsx", "    if (performance.now() - actSeen.current.at < SWAP_MS) return;\n", ""],
  ["keyhidden", "host", "Isle4.tsx", "    shownAction.run();\n", "    action?.run();\n"],
  ["loudstory", "host", "Isle4.tsx", "        take(r, body.type as Op4, storyOp4(body.type));", "        take(r, body.type as Op4);"],
  ["mutestory", "host", "host4.ts", '  return type.startsWith("story.");', '  return type.startsWith("story") || type.startsWith("shop.");'],
  ["timeout", "route", "Isle4.tsx", "    routeWant.current = routeKeep.current = GOAL4;\n    goalAt.current = { x: to[0], y: to[1] };\n    setGoal(goalAt.current);",
    '    goalAt.current = { x: to[0], y: to[1] };\n    setGoal(goalAt.current);\n    window.setTimeout(() => scene.current?.setRoute("goal"), 0);'],
  ["order", "route", "Isle4.tsx",
    "    scene.current?.setSpots(spots);\n    /* 行き先は、点を描き手に渡したあとに引く（点を行き先にしたとき、前の点や点の無い `goal` へ引かない。#1810） */\n    routeWant.current = routeAfterSpots4(scene.current, spots, routeWant.current, !routeByMenu.current, goalAt.current);",
    "    routeWant.current = routeAfterSpots4(scene.current, spots, routeWant.current, !routeByMenu.current, goalAt.current);\n    scene.current?.setSpots(spots);"],
  ["forgetroute", "route", "Isle4.tsx", "        if (routeKeep.current) routeWant.current = routeKeep.current;\n", ""],
  ["nowait", "route", "host4.ts", "  if (want === GOAL4 && !spots.some((s) => s.id === GOAL4 && s.x === at?.x && s.y === at.y)) return want;\n", ""],
  ["oldgoal", "route", "host4.ts", " && s.x === at?.x && s.y === at.y)", ")"],
  /* 行き方で引いた点への道が着いて消えても、帯の印を引き直さない（だれが引いたかを、描き手の鍵で見分けていた。記録 #405） */
  ["samegoal", "route", "host4.ts", "  return route ? (byMenu ? BY_MENU + route.id : route.id) : null;", "  return route ? route.id : null;"],
  ["ownroute", "route", "Isle4.tsx", "    route: (to, walk) => (errandRef.current ? undefined : routeTo(to, false, walk)),", "    route: routeTo,"],
  ["v3pet", "pet", "scene.ts", "  const walkerPets = !!opts.v4;", "  const walkerPets = true;"],
  ["badpet", "pet", "walkers.ts", "    ...(r.pet && WALK_PET.test(r.pet) ? { pet: r.pet } : {}),", "    ...(r.pet ? { pet: r.pet } : {}),"],
  ["nopick", "pet", "walkers.ts", "      ...(r.pet ? { pet: r.pet } : {}),\n    }));", "    }));"],
  ["nowrite", "pet", "walkers.ts", "  if (m.pet && WALK_PET.test(m.pet)) f.pet = { stringValue: m.pet };\n", ""],
  ["badwrite", "pet", "walkers.ts", "  if (m.pet && WALK_PET.test(m.pet)) f.pet", "  if (m.pet) f.pet"],
  ["nomark", "pet", "walk4.ts", "    pet: wear?.pet ?? null,\n", "    pet: null,\n"],
  ["notick", "pet", "walkers.ts", "wear: m.wear, pet };", "wear: m.wear };"],
  ["nopetmove", "pet", "walkers.ts", " ||\n        pet !== last.pet;", ";"],
];
const LEGS = ["sell", "host", "route", "pet", "rare", "hold"];

/* ---------------------------------------------------------------- 組み立て */

/** walkers.ts の `@/` の道を小さな身代わりに差し替える（`walkers_selftest.mjs` と同じ手） */
function walkersSrc(src) {
  const body = src
    .replace(/from "@\/lib\/firebase"/, 'from "./firebase"')
    .replace(/from "@\/lib\/hereKey"/, 'from "./hereKey"')
    .replace(/from "@\/content\/residents"/, 'from "./residents"')
    .replace(/^import \{ turnOf, type Held \} from "@\/lib\/held";$/m, "")
    .replace(/^import type .*$/gm, "");
  return `type Held = { dish: string; x: number; y: number; s: number };
const turnOf = (t: { r?: number; f?: boolean }) => ({ ...(t.r ? { r: t.r } : {}), ...(t.f ? { f: true } : {}) });
type Wear = { dish: string | null; x: number; y: number; s: number; pet?: string | null };
type Pose = { x: number; y: number; dir: "side" | "front" | "back"; left: boolean; walking: boolean; mode: "far" | "near" };
type WalkerIn = { key: string; icon: string; x: number; y: number; left: boolean; walking: boolean; held: Held | null; pet?: string | null };
${body}`;
}

/** walk4.ts の `@/` の型の道を、同じ形の型に差し替える */
function walk4Src(src) {
  return `type Wear = { dish: string | null; x: number; y: number; s: number; pet?: string | null };\n${src.replace(/^import type .*$/gm, "")}`;
}

/** 着せ替えの `model.ts` の `@/` の読み込みを、小さな身代わりにする（一覧の組み立てだけを見る） */
function modelSrc(src) {
  const body = src.replace(/^import .*$/gm, "");
  return `type View4 = object; type Carry = object;
const WEAR_DEFAULT = { x: 0, y: 0, s: 1 }, WEAR_RANGE = { x: [0, 1], y: [0, 1], s: [0, 1] } as Record<"x" | "y" | "s", [number, number]>, WEAR_TILT = [-45, 45] as [number, number];
const findPet = (_id: string): { name: string } | undefined => undefined;
const findRare = (id: string) => ({ id, art: id, name: id });
const recipeBySlug = (slug: string) => ({ slug, name: slug });
const carryOf = (x: { hold: { photo?: string } }): { src?: string } | null => (x.hold.photo ? { src: x.hold.photo } : null);
const dish4Src = (s: string) => "/d/" + s, petSrc = (s: string) => s, rareSrc = (s: string) => "/r/" + s;
const whyLines4 = (_t: string): Record<string, string> => ({});
${body}`;
}

/** TS のファイルを JS に直して読む（`tsout.mjs`）（型の文句は数えない。組み立てられたものだけ読む） */
function compile(files) {
  const work = mkdtempSync(join(tmpdir(), "gv4asks-"));
  const out = join(work, "out");
  mkdirSync(join(work, "src"));
  for (const [name, src] of Object.entries(files)) writeFileSync(join(work, "src", name), src);
  symlinkSync(join(SITE, "node_modules"), join(work, "node_modules"));
  writeFileSync(
    join(work, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        lib: ["dom", "ES2022"],
        module: "commonjs",
        moduleResolution: "node",
        esModuleInterop: true,
        skipLibCheck: true,
        strict: true,
        noEmitOnError: false,
        outDir: out,
        rootDir: join(work, "src"),
      },
      files: Object.keys(files).map((n) => join(work, "src", n)),
    }),
  );
  /* 型の文句はここでは数えない（tsc 2本が見る） */
  emitProject(join(work, "tsconfig.json"));
  const req = createRequire(join(work, "x.js"));
  const mods = {};
  try {
    for (const name of Object.keys(files)) mods[name] = req(join(out, name.replace(/\.tsx?$/, ".js")));
  } catch (e) {
    rmSync(work, { recursive: true, force: true });
    stop(`組み立てて読めない: ${String(e?.message ?? e).split("\n")[0]}`);
  }
  return { mods, done: () => rmSync(work, { recursive: true, force: true }) };
}

/** 字の中に、その字が在るか（在らなければ理由） */
const has = (text, needle, why) => (text.includes(needle) ? null : why);
const first = (...xs) => xs.find((x) => x !== null && x !== undefined && x !== true) ?? true;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------------------------------------------------------------- 1. sell */

/** 第4話の「売店で売る」の人（素材を持たない。食材と料理だけ）。値は口の形（`parts/cook.ts` の `cookView`・`shop.ts` の `shopView`） */
function viewAtSellShop() {
  return {
    cook: {
      foods: [
        { key: "m:egg", food: "egg", n: 2, value: 4 },
        { key: "m:flour", food: "flour", n: 0, value: 3 },
      ],
      dishes: [{ key: "d:assassins-pasta:2", dish: "assassins-pasta", star: 2, n: 1, value: 30, gain: 5 }],
    },
    shop: { media: [], rares: [], sold: { coins: 0, cap: 300 } },
  };
}

/** 珍品（決定の記録 0141）。`shop.rares` の形は `functions/src/game/v4/shop.ts` の `ShopView4` */
function rareLeg(src, { sell }) {
  const all = viewAtSellShop();
  /* 食材だけ（料理の行は `sell` の足が見る）。前の口なので、珍品の欄は無い */
  const v = { cook: { foods: all.cook.foods, dishes: [] }, shop: { media: [], sold: all.shop.sold } };
  const rares = [
    { key: "r:gear", id: "gear", name: "歯車", art: "gear", n: 1, value: 280 },
    { key: "r:boza", id: "boza", name: "ボザ", art: "boza", n: 0, value: 280 },
  ];
  const media = [{ key: "f:white-stairs:3", kind: "photo", dish: "white-stairs", name: "白い階段", star: 3, n: 1, value: 50 }];
  /* 前の口（`rares` の欄が無い）でも、食材の行はそのまま */
  let old = null;
  try {
    old = sell.sellRows4(v);
  } catch (e) {
    return `前の口（珍品の欄が無い）で、売る行を組めない（${e.message}）`;
  }
  if (old.some((r) => r.kind === "rare") || old.length !== 1) return "珍品の欄が無い口で、行が変わった";
  const rows = sell.sellRows4({ ...v, shop: { ...v.shop, media, rares } });
  if (!same(rows.map((r) => r.key), ["m:egg", "f:white-stairs:3", "r:gear"])) return `珍品の行がいちばん後ろに無い・手元に無い珍品が並ぶ（${rows.map((r) => r.key)}）`;
  const rare = rows[2];
  if (rare.kind !== "rare" || rare.value !== 280 || rare.n !== 1 || rare.name !== "歯車") return `珍品の行の中身が口の答えと違う（${JSON.stringify(rare)}）`;
  if (!same(sell.sellBody4(rare), { type: "shop.sell", key: "r:gear", n: 1 })) return "珍品を売るときに送る中身が違う";
  if (!same(rows.map((r) => sell.sellAll4(r)), [true, false, false])) return "「ぜんぶ」に、素材か珍品が入る";
  if (sell.askSell4(rows).some((r) => r.kind === "rare") || sell.askSell4(rows).length !== 2) return "こちらから売らせる品に、珍品が入る";
  if (sell.soldOf4("r:gear")?.kind !== "rare" || sell.soldOf4("r:gear")?.id !== "gear") return "売った珍品の種類が読めない";
  const book = { parts: [{ items: [{ key: "t:x", at: null, items: [{ key: "r:gear", at: 5 }, { key: "r:boza", at: null }] }] }], hand: [], wear: { item: null } };
  const line = (key, have) => sell.sellLine4({ book }, key, have, 1, "売ると").flat().join("");
  const one = line("r:gear", 1);
  const two = line("r:gear", 2);
  if (!/1つだけ/.test(one) || /1つだけ/.test(two)) return `持っている数と、添える1行が合わない（${one}／${two}）`;
  if (![one, two].every((t) => t.includes("図鑑") && t.includes("着せ替え") && t.includes("のこる"))) return `売っても残ると言わない（${one}）`;
  const bought = line("r:boza", 1);
  if (!/1つだけのめずらしい品だよ$/.test(bought)) return `買っただけの珍品に、残ると言う・珍しい品と言わない（${bought}）`;
  if (line("m:egg", 1) || line("d:assassins-pasta:2", 1)) return "ほかの品にも1行を出す";
  return first(
    has(src["Store4.tsx"], "sub={line.length ? <PickLine4 lines={line} /> : null}", "売店で珍品を売る前に、1行を添えない"),
    has(src["MarketPlace4.tsx"], "sub={line.length ? <PickLine4 lines={line} /> : null}", "市場に珍品を出す前に、1行を添えない"),
    has(src["MarketPlace4.tsx"], " ?? sell.find((x) => !isRare(x.s.key));", "市場が、はじめから珍品を選んで開く"),
    has(src["MarketPlace4.tsx"], "      : sell.length\n        ? { why: \"empty\", line: \"いまは、売りに出ている物がないよ。めずらしい品も、並べられるよ\", go: { word: \"売りに出す物を選ぶ\", run: () => turn(\"sell\") } }", "珍品だけの人を、空の市場から採集へ送る"),
    has(src["facility4.tsx"], "  if (many && !on) setOn(true);", "売って品が減ると、種類の札が消える"),
    has(src["reply4.ts"], "tone: \"done\", ...soldRare4(prev, got, coin) });", "珍品が売れた知らせに、品の絵と名前が付かない"),
  );
}

/** 買った品と手に持つ品（決定の記録 0141）。`book.hand`・`book.wear.hand` の形は `functions/src/game/v4/bookview.ts` */
function holdLeg(src, { sell, hold, model }) {
  const pic = (id) => ({ photo: `/cards/${id}.webp` });
  const view = {
    bag: { items: [{ key: "r:gear", n: 1 }, { key: "d:bought:3", n: 2 }, { key: "f:stairs:2", n: 1 }, { key: "f:stairs:3", n: 1 }, { key: "d:own:3", n: 1 }, { key: "m:egg", n: 9 }] },
    book: {
      parts: [{ items: [{ key: "d:own", at: 5, wear: true }, { key: "d:shadow", at: null }] }],
      hand: [
        { key: "r:gear", at: 9, name: "歯車", wear: true },
        { key: "d:bought", at: 3, wear: true },
        { key: "l:stairs", at: 2, name: "白い階段", art: pic("stairs"), wear: true },
      ],
      wear: { item: "d:bought", hand: 2 },
    },
  };
  /* 着せ替えの一覧: 載せた品と買った品が1つの並びで、買った品にだけ印 */
  const list = model.holdsOf(view);
  if (!same(list.map((h) => [h.key, h.bought]), [["r:gear", true], ["d:own", false], ["d:bought", true], ["l:stairs", true]])) return `着せ替えの一覧の並びか印が違う（${JSON.stringify(list.map((h) => [h.key, h.bought]))}）`;
  const old = { book: { parts: view.book.parts, wear: { item: "d:own" } } };
  if (!same(model.holdsOf(old).map((h) => h.key), ["d:own"])) return "前の口（`hand` の欄が無い）で、着せ替えの一覧が変わった";
  /* 外れると言うのは、買っただけの品の最後の1つを手放すときだけ（星のちがう同じ品は合わせる） */
  const lose = (v, out) => hold.losesHold4(v, out);
  if (lose(view, { "d:bought:3": 1 })) return "まだ1つ残るのに、外れると言う";
  if (!lose(view, { "d:bought:3": 2 }) || !lose(view, { "d:bought:3": 1, "d:bought:1": 1 })) return "最後の1つを手放すのに、外れると言わない";
  if (lose(view, { "r:gear": 1, "m:egg": 9 })) return "手に持っていない品で、外れると言う";
  const own = { book: { ...view.book, wear: { item: "d:own" } } };
  if (lose(own, { "d:own:3": 9 }) || lose(old, { "d:own:3": 9 }) || lose({}, { "d:own:3": 1 })) return "図鑑に載っている品で、外れると言う";
  const line = sell.sellLine4(view, "d:bought:3", 2, 2, "出すと").flat().join("");
  if (line !== "出すと、手に持っている品が外れるよ") return `手放す前の1行が違う（${line}）`;
  if (sell.sellLine4(view, "d:bought:3", 2, 1, "出すと").length) return "まだ1つ残るのに、1行を出す";
  const rare = { ...view, book: { ...view.book, wear: { item: "r:gear", hand: 1 } } };
  const texts = (v, ...a) => sell.sellLine4(v, ...a).map((x) => x.join(""));
  if (!same(texts(rare, "r:gear", 1, 1, "売ると"), ["1つだけのめずらしい品だよ。", "売ると、手に持っている品が外れるよ"])) return "買っただけの珍品を手に持っているときの文が違う・文ごとに分かれない";
  /* 手に持っていない買っただけの品も、最後の1つなら着せ替えから無くなると言う（種類を問わない。図鑑に載っている品・前の口では言わない） */
  if (!same(texts(view, "r:gear", 1, 1, "売ると"), ["1つだけのめずらしい品だよ。", "売ると、着せ替えからもなくなるよ"])) return "手に持っていない買っただけの珍品を売る前に、着せ替えから無くなると言わない";
  const both = (n) => hold.partLine4(view, { "f:stairs:2": 1, "f:stairs:3": n }, "入れると").join("");
  if (both(1) !== "入れると、着せ替えからもなくなるよ") return "手に持っていない買っただけの素材で、着せ替えから無くなると言わない";
  if (both(0) || texts(view, "f:stairs:2", 1, 1, "出すと").length) return "星のちがう同じ品が残るのに、着せ替えから無くなると言う";
  if (texts(view, "d:own:3", 1, 1, "売ると").length || texts(old, "d:x:3", 1, 1, "売ると").length || texts(view, "m:egg", 1, 1, "売ると").length) return "残る品・分からない品で、着せ替えから無くなると言う";
  /* 買う前: まだ手に持てない、手に持つ絵のある種類だけ */
  const says = ["d:own:3", "d:bought:1", "d:new:3", "v:new:2", "f:new:1", "r:gear", "r:boza", "m:egg", "b:spelieve"].filter((k) => hold.newHold4(view, k));
  if (!same(says, ["d:new:3", "v:new:2", "f:new:1", "r:boza"])) return `買うと手に持てると言う品が違う（${says}）`;
  if (hold.newHold4(old, "d:new:3")) return "買っても持てない前の口で、持てると言う";
  const buys = (k) => hold.buyLines4(view, k).map((x) => x.join(""));
  if (!same(buys("r:boza"), ["買うと、手に持って歩けるよ。", "図鑑にはのらないよ"])) return `図鑑にまだ無い品を買う前の文が違う（${buys("r:boza")}）`;
  if (!same(buys("r:gear"), ["買っても、図鑑にはのらないよ"])) return `買っただけの品をまた買う前の文が違う（${buys("r:gear")}）`;
  if (buys("d:own:3").length || buys("m:egg").length || hold.buyLines4({}, "r:boza").length) return "図鑑に載っている品・食材・分からないときに、図鑑のことを言う";
  /* 着せ替えを開いたまま、付けていた品が別の端末で無くなった: 選んだ子だけを、品を外した形で送り直す。子が同じなら送り直さない */
  const w = { item: "d:gone", pet: null, x: 0.7, y: 0.5, s: 0.4, r: 0, f: false };
  const back = { ...w, item: null };
  const cat = { ...w, pet: "cat" };
  if (!same(model.againWear("not-dex", cat, w, back), { ...back, pet: "cat" })) return "別の端末で品を手放したあと、選んだ子が付かない";
  if (model.againWear("not-dex", w, w, back) || model.againWear("no-pet", cat, w, back) || model.againWear("not-dex", cat, w, w) || model.againWear("not-dex", { ...cat, item: "d:other" }, w, back)) return "送り直してはいけない断りで、送り直す";
  return first(
    has(src["WearPanel.tsx"], '{h.bought ? <span className="wd-while">持っている間だけ</span> : null}', "買っただけの品に、短い字が付かない"),
    has(src["Bag4.tsx"], "partLine4(view as HoldIn4, { [sel.it.key]: 1 }, \"食べると\")", "食べる前に、外れると言わない"),
    has(src["EditRoom4.tsx"], "partLine4(view as HoldIn4, sel, \"入れると\")", "編集に入れる前に、外れると言わない"),
    has(src["MarketPlace4.tsx"], "<PickLine4 lines={says} />", "買う前に、手に持てることも図鑑に載らないことも言わない"),
    has(src["WearPanel.tsx"], "      r = await post(again);", "品が無くなっていて断られたあと、選んだ子を送り直さない"),
  );
}

function sellLeg(src, { sell }) {
  const v = viewAtSellShop();
  const rows = sell.sellRows4(v);
  const keys = rows.map((r) => r.key);
  if (!same(keys, ["m:egg", "d:assassins-pasta:2"])) return `第4話の人の売る行が [${keys.join(", ")}]（食材と料理の2行のはず。持っていない品は並べない）`;
  if (rows[0].kind !== "food" || rows[0].value !== 4 || rows[1].kind !== "dish" || rows[1].star !== 2 || rows[1].value !== 30) {
    return `売る行の値が口の答えと違う（${JSON.stringify(rows)}）`;
  }
  for (const r of rows) {
    const b = sell.sellBody4(r);
    if (!same(b, { type: "shop.sell", key: r.key, n: 1 })) return `押すと送る中身がクッキングの板と違う（${JSON.stringify(b)}）`;
  }
  const media = sell.sellRows4({ ...v, shop: { ...v.shop, media: [{ key: "f:white-stairs:3", kind: "photo", dish: "white-stairs", name: "白い階段", star: 3, n: 1, value: 50 }] } });
  if (!same(media.map((r) => r.kind), ["food", "dish", "media"])) return `素材の行が食材と料理のあとに並ばない（${media.map((r) => r.kind)}）`;
  const kinds = ["m:egg", "d:assassins-pasta:2", "v:shopska:1", "f:white-stairs:3"].map((k) => sell.soldOf4(k)?.kind);
  if (!same(kinds, ["food", "dish", "video", "photo"])) return `売った1行の種類が読めない（${kinds}）`;
  const shop = src["Store4.tsx"];
  /* 売る行を組むところ（`const rows = …;`）。種類で絞ると、食材か料理の欄が消える */
  const rowsAt = shop.indexOf("const rows = sellRows4(");
  const rowsDef = rowsAt < 0 ? "" : shop.slice(rowsAt, shop.indexOf(";", rowsAt));
  return first(
    has(shop, "  const rows = sellRows4(view as View4 & SellIn4)", "売店の画面が、口の答え全体（クッキングの欄を含む）から売る行を組まない"),
    /\bkind\b/.test(rowsDef) ? "売店の画面が、売る行を品の種類で絞る（食材・料理・素材のどれかが並ばない）" : null,
    has(shop, '<ul className="u4-grid" aria-label="売る">', "売店の画面に売る品の格子が無い"),
    has(shop, "const kinds = useKinds4(rows, (x) => x.r.key);", "売店の画面が、売る行の全部を格子に渡さない"),
    has(shop, "{kinds.shown.map(({ r, look }) => (", "売店の画面が、売る行を格子に並べない"),
    has(shop, "await act(sellBody4(x.r, n))", "売店の画面が、選んだ品と数を shop.sell で送らない"),
    has(shop, "disabled={busy} onClick={() => void sell()}", "売店の画面が、選んだ品を押して shop.sell を送らない・1日の数で押せなくする（上限は無い。V-X08-7）"),
    /今日はおしまい|今日の分/.test(shop) ? "売店の画面に、1日の終わりを言う字が残っている" : null,
    has(src["reply4.ts"], "  if (coin > 0) notices.push({ text: `コイン +${jp(coin)}`", "売ったときの知らせが、品の種類によらず出ない"),
    /コイン \+/.test(shop) ? "売店の画面が、売れたコインを自分でも言う（島の画面の返事と足し合わさって2倍になる）" : null,
  );
}

/* ---------------------------------------------------------------- 2. host */

function hostLeg(src, { host }) {
  for (const [type, want] of [["story.step", true], ["story.tip", true], ["shop.sell", false], ["gather", false], ["storybook.open", false]]) {
    if (host.storyOp4(type) !== want) return `${type} を物語の操作と${want ? "読まない" : "読む"}（断りの字を${want ? "島の画面が重ねて出す" : "出さない"}）`;
  }
  const slot = src["slot4.ts"];
  const isle = src["Isle4.tsx"];
  const takeAt = isle.indexOf("const take = useCallback(");
  const take = isle.slice(takeAt, isle.indexOf("const send = useCallback(", takeAt));
  return first(
    has(slot, "  hideAction: (on: boolean) => void;", "物語の層に渡すものに hideAction が無い"),
    has(isle, "    hideAction: setActionHidden,", "島の画面が物語の層に hideAction を渡さない"),
    has(isle, "  const shownAction = actionHidden || (action?.lock && route?.auto) ? null : action;", "隠しているあいだ・自動で歩いているあいだのまだ入れない所でも、決めるボタンを出す"),
    has(isle, "    if (performance.now() - actSeen.current.at < SWAP_MS) return;", "歩いているあいだに替わったばかりのボタンを、前の字を見て押した指で押してしまう"),
    /runAction\.current = \(\) => \{\n    if \(!shownAction \|\| sheetRef\.current \|\| talkingRef\.current \|\| waiting\) return;\n(?:(?!action\.run|action\?\.run)[\s\S])*?\n    shownAction\.run\(\);\n  \};/.test(isle) ? null : "隠しているあいだも決めるキーで決めるボタンが走る",
    /\{action && !sheet/.test(isle) ? "隠したボタンとは別に、決めるボタンを描く所がある" : null,
    has(isle, '{shownAction && may.walk && !sheet && zoomBtn.zoom === "big" && (', "決めるボタンが、隠すかどうかを見ない"),
    has(isle, "        take(r, body.type as Op4, storyOp4(body.type));", "物語の操作の断りに、島の画面が字を出す"),
    /\} else \{\n\s+if \(quiet \|\| r\.why === "signin"\) return;\n\s+line = why4\(op, r\.why\);/.test(take) ? null : "静かにする印で、断りの字だけを止めていない",
  );
}

/* ---------------------------------------------------------------- 3. route */

/**
 * 描き手の身代わり。行き方は、最後に渡された点から引く（`scene.ts` の `setRoute` と同じく、点が無ければ消える）
 * @return 身代わり
 */
function fakeScene() {
  const s = {
    spots: [],
    route: null,
    calls: [],
    setSpots(list) {
      s.spots = list;
      s.calls.push("spots");
    },
    setRoute(id) {
      const p = id ? s.spots.find((x) => x.id === id) : null;
      s.route = p ? { id, x: p.x, y: p.y } : null;
      s.calls.push(`route:${id}`);
    },
  };
  return s;
}

function routeLeg(src, { host }) {
  const G = host.GOAL4;
  const base = [{ id: "busstop", x: 10, y: 10 }];
  const spotsOf = (goal, extra = []) => [...base, ...extra, ...(goal ? [{ id: G, x: goal.x, y: goal.y }] : [])];
  /* 点を描き手に渡す effect（`Isle4.tsx`）: 点を渡してから、待っている行き先を引く */
  const effect = (scene, spots, want, at = spots.find((s) => s.id === G) ?? null) => {
    scene?.setSpots(spots);
    return host.routeAfterSpots4(scene, spots, want, true, at);
  };
  const sc = fakeScene();
  /* 1回目の点（最初の印） */
  let want = effect(sc, spotsOf({ x: 100, y: 200 }), G);
  if (!sc.route || sc.route.x !== 100 || sc.route.y !== 200) return `点を行き先にしたのに、最初の印が出ない（${JSON.stringify(sc.route)}）`;
  if (want !== null) return "引いたあとも、行き先を待ち続ける";
  /* 行き先が替わる */
  want = effect(sc, spotsOf({ x: 300, y: 400 }), G);
  if (!sc.route || sc.route.x !== 300) return `行き先を替えたのに、前の点を指す（${JSON.stringify(sc.route)}）`;
  /* 行き先を替えた回に、ほかの理由で点が替わった（旅の荷物が届いた）: 渡ったのは前の行き先の点。引かずに待つ */
  want = effect(sc, spotsOf({ x: 300, y: 400 }, [{ id: "g:p9", x: 1, y: 1 }]), G, { x: 500, y: 600 });
  if (want !== G) return "頼んだ所の点が渡る前に、前の行き先の点で道を引く（印は前の所、歩く先は新しい所になり、着かない）";
  want = effect(sc, spotsOf({ x: 500, y: 600 }), want);
  if (want !== null || sc.route?.x !== 500) return `頼んだ所の点が渡ったのに、道を引かない（${JSON.stringify(sc.route)}）`;
  /* 点がまだ渡っていない回（ほかの理由で effect が先に回った）は、引かずに待つ */
  const s2 = fakeScene();
  want = effect(s2, spotsOf(null), G);
  if (want !== G || s2.calls.some((c) => c.startsWith("route:"))) return "点が渡る前に、点の無い行き先を引く（印が出ない）";
  want = effect(s2, spotsOf({ x: 5, y: 6 }), want);
  if (!s2.route || s2.route.x !== 5) return "点が渡ったあとに、待っていた行き先を引かない";
  /* 描き手ができる前の頼みは捨てない */
  want = effect(null, spotsOf({ x: 7, y: 8 }), G);
  if (want !== G) return "描き手ができる前の頼みを捨てる";
  const s3 = fakeScene();
  want = effect(s3, spotsOf({ x: 7, y: 8 }), want);
  if (!s3.route || s3.route.x !== 7) return "描き手ができたあとに、待っていた行き先を引かない";
  /* 着いて消えたあと、採集の点が替わっても引き直さない */
  s3.route = null;
  want = effect(s3, spotsOf({ x: 7, y: 8 }, [{ id: "g:p1", x: 1, y: 1 }]), want);
  if (s3.route) return "着いたあとに点が替わると、また印を出す";
  /* 遊び場の鍵は、点を待たずに引く */
  const s4 = fakeScene();
  s4.setSpots([{ id: "kitchen", x: 50, y: 60 }]);
  if (host.routeAfterSpots4(s4, s4.spots, "kitchen", true, null) !== null || s4.route?.id !== "kitchen") return "遊び場の鍵の行き先を引かない";
  /* 帯の相手への道（点）を、行き方の「採集の場所」（点）・台所（遊び場の鍵）が上書きし、着いて消えた。描き手の鍵は点どうしで同じ */
  for (const id of [G, "kitchen"]) {
    if (!host.redraws4(host.routing4({ id }, true), host.routing4(null, true))) return `行き方で引いた道（${id}）が着いて消えても、帯の印を引き直さない（「自動で歩く」が戻らない）`;
    if (host.redraws4(host.routing4({ id }, false), null)) return `物語の層が引いた道（${id}）が着いて消えたのに引き直す（着いた所でまた印を出す）`;
    if (host.redraws4(host.routing4({ id }, true), host.routing4({ id }, true))) return "行き方の道を歩いている途中で、帯の印を引き直す";
  }
  if (host.redraws4(null, null)) return "道が無いままなのに引き直す";
  /* 相手のそばから行き方で別の所へ歩く途中: 物語の層は道に手を出さない。手順が替わった・帯を押したら帯の道を引く（記録 #408） */
  for (const id of [G, "kitchen"]) {
    if (!host.yields4(host.routing4({ id }, true), "c2:talk", "c2:talk", false)) return `行き方の道（${id}）を歩いている途中で、帯の相手への道に上書きする（行きたい所へ着けない）`;
    if (host.yields4(host.routing4({ id }, true), "c2:talk", "c2:go", false)) return "手順が替わっても、帯の道を引かない";
    if (host.yields4(host.routing4({ id }, true), "c2:talk", "c2:talk", true)) return "帯を押しても、帯の道を引かない";
    if (host.yields4(host.routing4({ id }, false), "c2:talk", "c2:talk", false)) return "物語の層が引いた道なのに、次の道を引かない";
  }
  if (host.yields4(null, "c2:talk", "c2:talk", false)) return "道が無いのに、帯の道を引かない";
  const layer = src["Layer4.tsx"];
  const isle = src["Isle4.tsx"];
  const r0 = isle.indexOf("const routeTo = useCallback(");
  const routeTo = isle.slice(r0, isle.indexOf("const nearTo = useCallback(", r0));
  return first(
    has(isle, "    scene.current?.setSpots(spots);\n    /* 行き先は、点を描き手に渡したあとに引く（点を行き先にしたとき、前の点や点の無い `goal` へ引かない。#1810） */\n    routeWant.current = routeAfterSpots4(scene.current, spots, routeWant.current, !routeByMenu.current, goalAt.current);\n    walkIfAsked();\n  }, [spots, tick, walkIfAsked]);",
      "点を渡す effect の中で、点を渡したあとに行き先を引かない"),
    has(layer, "    if (waits) {\n      routed.current = !!routeKey && !!a;\n      return;\n    }", "行き方の道を歩いているあいだも、物語の層が道を引く・消す"),
    has(routeTo, "    routeWant.current = routeKeep.current = GOAL4;\n    goalAt.current = { x: to[0], y: to[1] };\n    setGoal(goalAt.current);", "点を行き先にするとき、点を足して待つ形になっていない"),
    has(isle, "        if (routeKeep.current) routeWant.current = routeKeep.current;\n", "描き手を作り直したとき、行き方の道を引き直していない"),
    /setTimeout/.test(routeTo) ? "行き先を setTimeout で引く（点が渡る前に引くことがある）" : null,
    has(isle, "    route: (to, walk) => (errandRef.current ? undefined : routeTo(to, false, walk)),\n    walking: !!route?.auto,\n    routing: errand ? routing4({ id: \"errand\" }, true) : routing4(route, !!route?.byMenu),", "物語の層の引いた道を、行き方の道と見分けて渡していない"),
    has(isle, "setRouteNow(r && { ...r, byMenu: routeByMenu.current });", "描き手の道に、だれが引いたかを付けていない"),
    has(isle, "if (goal) out.push({ id: GOAL4, x: goal.x, y: goal.y, focus: false });", "足す点の鍵が、待つ行き先の鍵（GOAL4）と違う"),
  );
}

/* ---------------------------------------------------------------- 4. pet */

/** walkers.ts の字 → 書き手の足の答え（落ちた理由。通れば null） */
const wrote = new Map();

/**
 * 歩く姿の書き手を、本物の時計で動かす
 * @param W 組み立てた walkers.ts
 * @return 落ちた理由（通れば null）
 */
async function writerLeg(W) {
  /* 歩く姿の書き手: 印のペットを送り、連れる子を替えたら、止まっていてもすぐ書き直す */
  globalThis.window = { setInterval: (f, ms) => setInterval(f, ms), clearInterval: (id) => clearInterval(id), addEventListener() {}, removeEventListener() {} };
  globalThis.document = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
  const puts = [];
  let mark = { icon: "c1", wear: null, pet: "kuro" };
  const link = { self: async () => "me", put: async (m) => (puts.push(m), true), gone() {}, read: async () => [] };
  const stopWalk = W.startWalk({
    link,
    pose: () => ({ x: 10, y: 10, dir: "front", left: false, walking: false, mode: "near" }),
    mark: () => mark,
    show: () => {},
    now: () => Date.now(),
    host: {},
  });
  const waitFor = async (cond, ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (cond()) return true;
      await new Promise((r) => setTimeout(r, 50));
    }
    return cond();
  };
  try {
    if (!(await waitFor(() => puts.length >= 1, 3000))) return "歩く姿の書き手が、印を書かない（身代わりが壊れている）";
    if (puts[0].pet !== "kuro") return `歩く姿の書き手が、連れているペットを印に載せない（${JSON.stringify(puts[0])}）`;
    await new Promise((r) => setTimeout(r, W.WALK.writeMs + 100));
    mark = { ...mark, pet: null };
    if (!(await waitFor(() => puts.length >= 2, 2500))) return "連れる子を外しても、止まっているあいだ印を書き直さない（ほかの人の画面に前の子が残る）";
    if (puts[1].pet !== null) return `外したペットを印に載せ続ける（${JSON.stringify(puts[1])}）`;
  } finally {
    stopWalk();
  }
  return null;
}

async function petLeg(src, { walkers, walk4 }) {
  const W = walkers;
  const base = { icon: "c1", x: 0, y: 0, dir: "side", left: false, walking: true, gone: false, dish: null, wx: NaN, wy: NaN, ws: NaN, at: 1 };
  const r1 = W.rowOf("k1", { ...base, pet: "kuro-bell" });
  if (r1?.pet !== "kuro-bell") return `印のペットを読まない（${JSON.stringify(r1)}）`;
  for (const bad of ["Kuro", "kuro bell", "x".repeat(31), "../a"]) {
    const r = W.rowOf("k2", { ...base, pet: bad });
    if (!r) return `形の違うペットの字（${bad}）で、人まで捨てる`;
    if ("pet" in r) return `形の違うペットの字（${bad}）を通す`;
  }
  if (!W.WALK_PET.test("x".repeat(30)) || W.WALK_PET.test("x".repeat(31))) return "ペットの字の長さが30字までになっていない";
  const near = W.pickNear([{ ...W.rowOf("a", { ...base, pet: "kuro" }), key: "a" }, W.rowOf("b", base)], { x: 0, y: 0 });
  const byKey = Object.fromEntries(near.map((w) => [w.key, w]));
  if (byKey.a?.pet !== "kuro") return "読んだペットを描き手へ渡さない";
  if ("pet" in (byKey.b ?? {})) return "ペットの無い印に、ペットの欄を足して渡す（いまの版の島に渡すものが変わる）";
  /* 見本の歩く人: `pets` を渡したときだけ連れる */
  const withPets = await W.mockWalk("mock:me", { bots: 3, at: () => ({ x: 0, y: 0 }), pets: ["kuro", "kuro-bell"] }).read(0);
  const pets = withPets.filter((r) => r.key.startsWith("mock:bot:")).map((r) => r.pet ?? null);
  if (!same(pets, ["kuro", "kuro-bell", null])) return `見本の歩く人のペットが [${pets}]`;
  const none = await W.mockWalk("mock:me", { bots: 3, at: () => ({ x: 0, y: 0 }) }).read(0);
  if (none.some((r) => "pet" in r)) return "pets を渡さない見本（いまの版の島）の人がペットを連れる";
  /* 書く側（ルールの `gameWalk` が `pet` を受けるようになった。運営 2026-12-13、PR #1835）: 形の合う字だけを書く */
  const bodies = [];
  globalThis.fetch = async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return { ok: true, json: async () => ({}) };
  };
  const fieldsOf = async (pet) => {
    bodies.length = 0;
    const m = { icon: "c1", x: 1, y: 2, dir: "side", left: false, walking: true, wear: null, ...(pet === undefined ? {} : { pet }) };
    await W.restWalk("balkansvfour", "u1", async () => "t").put(m);
    return bodies[0]?.writes?.[0]?.update?.fields ?? null;
  };
  const fk = await fieldsOf("kuro-bell");
  if (!fk?.icon) return "印の書き込みを読めない（身代わりが壊れている）";
  if (fk.pet?.stringValue !== "kuro-bell") return `連れているペットを印に書かない（${JSON.stringify(fk.pet)}）`;
  for (const bad of ["Kuro", "x".repeat(31), null, undefined]) {
    const f = await fieldsOf(bad);
    if (f && "pet" in f) return `形の違うペットの字・無いペット（${bad}）を印に書く（ルールが書類ごと断り、歩く姿が止まる）`;
  }
  /* 書く印に、自分の連れているペットを載せる（Ver.4 の島。島に絵の在る子だけが着せ替えに入っている） */
  const wear = { dish: null, x: 0.7, y: 0.6, s: 0.3, pet: "kuro" };
  if (walk4.walkMark4({ kind: "char", id: "c1" }, wear)?.pet !== "kuro") return "Ver.4 の島の書く印に、連れているペットが載らない";
  if (walk4.walkMark4({ kind: "char", id: "c1" }, { ...wear, pet: null })?.pet !== null) return "ペットを連れていない人の書く印に、ペットが載る";
  /* 書き手の足は本物の秒で待つ（1回1.7秒）。読むのは walkers.ts だけなので、同じ字なら同じ答えを使う */
  if (!wrote.has(src["walkers.ts"])) wrote.set(src["walkers.ts"], await writerLeg(W));
  const w = wrote.get(src["walkers.ts"]);
  if (w) return w;
  const scene = src["scene.ts"];
  const isle = src["Isle4.tsx"];
  return first(
    has(scene, "  const walkerPets = !!opts.v4;", "描き手が、ほかの人のペットを Ver.4 の島のほかでも描く"),
    has(scene, "      const pet = walkerPets ? (w.pet ?? null) : null;", "描き手が、ほかの人のペットを描くかを Ver.4 の島で分けない"),
    has(scene, "      if (v.pet) stepWalkerPet(v, v.pet, dt, moving || v.walking);", "ほかの人のペットが、その人について歩かない"),
    has(scene, "    v.pet?.box.destroy({ children: true });", "ほかの人を片づけても、ペットが残る"),
    has(isle, "pets: MOCK_PETS4 });", "Ver.4 の島の撮影の台で、見本の歩く人がペットを連れない"),
    /pets:/.test(src["PlayLayer.tsx"]) ? "いまの版の層が、見本の歩く人にペットを連れさせる" : null,
    has(src["PlayLayer.tsx"], "{ icon: look.id, wear: view.wear }", "いまの版の層の書く印が、前と違う（ペットを載せていないかを見られない）"),
  );
}

/* ---------------------------------------------------------------- 回す */

function swap(text, ctl) {
  const n = text.split(ctl[3]).length - 1;
  if (n !== 1) stop(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
  return text.replace(ctl[3], ctl[4]);
}

async function runLegs(ctl) {
  const src = { ...SRC };
  if (ctl) src[ctl[2]] = swap(src[ctl[2]], ctl);
  const c = compile({
    "sell4.ts": src["sell4.ts"],
    "hold4.ts": src["hold4.ts"],
    "model.ts": modelSrc(src["model.ts"]),
    "host4.ts": src["host4.ts"],
    "walkers.ts": walkersSrc(src["walkers.ts"]),
    "walk4.ts": walk4Src(src["walk4.ts"]),
    "firebase.ts": 'export const FIREBASE = { projectId: "p", apiKey: "k" };\n',
    "hereKey.ts": "export async function hereKey(uid: string): Promise<string | null> { return `k-${uid}`; }\n",
    /* 見本の歩く人の絵を選ぶ名簿の身代わり（`walkers.ts` の `mockBotIcons`） */
    "residents.ts": 'export const RESIDENTS: { icon?: string; days: number; score: number }[] = [{ icon: "r1", days: 3, score: 0.9 }, { days: 1, score: 0 }, { icon: "r2", days: 2, score: 0.4 }, { icon: "r3", days: 1, score: 0.6 }];\n',
  });
  try {
    const mods = { sell: c.mods["sell4.ts"], hold: c.mods["hold4.ts"], model: c.mods["model.ts"], host: c.mods["host4.ts"], walkers: c.mods["walkers.ts"], walk4: c.mods["walk4.ts"] };
    const guard = async (f) => {
      try {
        return await f();
      } catch (e) {
        return `投げた: ${String(e?.message ?? e).split("\n")[0]}`;
      }
    };
    return {
      sell: await guard(() => sellLeg(src, mods)),
      rare: await guard(() => rareLeg(src, mods)),
      hold: await guard(() => holdLeg(src, mods)),
      host: await guard(() => hostLeg(src, mods)),
      route: await guard(() => routeLeg(src, mods)),
      pet: await guard(() => petLeg(src, mods)),
    };
  } finally {
    c.done();
  }
}

/* 見本の行き来（localStorage）とタイマーの身代わり */
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

function show(r) {
  let bad = 0;
  for (const leg of LEGS) {
    const good = r[leg] === true;
    if (!good) bad++;
    console.log(`  ${good ? "ok" : "NG"}   ${leg}${good ? "" : `  … ${r[leg]}`}`);
  }
  return bad;
}

const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only) ?? stop(`知らない BREAK: ${only}`);
  console.log(`# 物語の側からの依頼と、ほかの人のペット（画面の側。BREAK=${only}）`);
  process.exit(show(await runLegs(ctl)) ? 1 : 0);
}

console.log("# 物語の側からの依頼と、ほかの人のペット（画面の側）");
let bad = show(await runLegs(null));
console.log("\n# 対照: 守りを1本ずつ外すと、狙った足だけが落ちる");
for (const ctl of CONTROLS) {
  store.clear();
  const got = await runLegs(ctl);
  const red = LEGS.filter((l) => got[l] !== true);
  const good = red.length === 1 && red[0] === ctl[1];
  if (!good) bad++;
  console.log(`  ${good ? "ok" : "NG"}   BREAK=${ctl[0]} → ${good ? `落ちたのは ${ctl[1]} だけ` : `落ちた: [${red.join(", ")}] 狙い: [${ctl[1]}]`}`);
}
console.log(`\n足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
