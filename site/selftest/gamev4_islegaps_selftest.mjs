/**
 * **Ver.4 の島に、いまの版の島にあったものが揃っている**ことの見張り（#1713。V-X07-1「取り上げない」の画面の側。
 * 読み方は `docs/island-game-v4-migration.md` の表8-13）。
 *
 *     node site/selftest/gamev4_islegaps_selftest.mjs
 *     BREAK=samekey node site/selftest/gamev4_islegaps_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 足（6本）
 *
 *  1. walk   ほかの人の歩く姿（いまの G-102〜G-104。`v4/walk4.ts`）。印の置き場の島の名前が、いまの版の島
 *            （`GAME_ISLAND`）と違い、ルールの受ける形（英小文字 1〜20 字）。書くのは描いたキャラクターの姿だけで、
 *            手に持つのは料理だけ（ペットの欄は印に無い）。Ver.4 の島がいまの版の道具（`startWalk`・`restWalk`）を
 *            Ver.4 の名前で回し、描き手へ渡す。本人と結び付いた住人を出さない（`setSelf`）・住人の着せ替え（`setHeld`。品と子の中身は `functions/selftest/state_worn_selftest.mjs`）
 *  2. pet    連れたペット（`book.wear.pet`。V-A02-1）が、島に絵の在る子なら描き手へ渡る。料理のほかの品は手に持たせない。
 *            歩いた距離（いまの `pet.walk`）を送らない（V-C08-6）
 *  3. purse  コインとジュエルの +N（`v4/money4.ts`・`v4/purse4.tsx`）。はじめて読めたときは出さない・変わらなければ
 *            出さない・増減の向き。板と会話のあいだは貯める。並びはジュエル、コイン（G-152）
 *  4. dot    メニューの赤い点（`v4/fresh4.ts`。VU-15）。**新しく開いた趣味だけに点が出る。** レベル・図鑑・持ち物・
 *            受け取れるもの（帰った旅・終えられる1品・仕上がった編集）・終わっていないデイリー依頼・コインでは出さない。
 *            はじめて見た数では出さない。その画面を開くと消える。メニューの項目と HUD のメニューのボタンに渡る
 *  5. extra  ほかに持ってきたもの: 自動で歩く（G-128）・くらしが読めなかったときの読み直し・低い広い枠のメニューの一言
 *  6. v3     いまの版の島を変えない: いまの版の層・メニュー・道具が Ver.4 の部品を読まない。印の置き場と赤い点の覚えの
 *            置き場が、いまの版と別
 *
 * TS は**その場で JS に直して**動かす（`gamev4_island_selftest.mjs` と同じ手）。写しを置かない。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * `BREAK=<名前>` で、その写しだけで回して終了コード 1 を返す。名前なしで回すと、全部の対照が狙った足だけを
 * 赤くすることも見る。
 */

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { emitProject } from "./tsout.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");
const V4 = join(GAME, "v4");
const read = (p) => readFileSync(p, "utf8");
const SRC = {
  "fresh4.ts": read(join(V4, "fresh4.ts")),
  "money4.ts": read(join(V4, "money4.ts")),
  "walk4.ts": read(join(V4, "walk4.ts")),
  "purse4.tsx": read(join(V4, "purse4.tsx")),
  "signs4.ts": read(join(V4, "signs4.ts")),
  "game.css": read(join(GAME, "game.css")),
  "line4.tsx": read(join(V4, "ui", "line4.tsx")),
  "line4.css": read(join(V4, "ui", "line4.css")),
  "sending4.tsx": read(join(V4, "ui", "sending4.tsx")),
  "Tips4.tsx": read(join(V4, "story", "Tips4.tsx")),
  "Layer4.tsx": read(join(V4, "story", "Layer4.tsx")),
  "Isle4.tsx": read(join(V4, "Isle4.tsx")),
  "Menu4.tsx": read(join(V4, "Menu4.tsx")),
  "PlayLayer.tsx": read(join(GAME, "PlayLayer.tsx")),
  "Menu.tsx": read(join(GAME, "Menu.tsx")),
  "walkers.ts": read(join(GAME, "walkers.ts")),
  "scene.ts": read(join(GAME, "scene.ts")),
  "game.ts": read(join(SITE, "content", "game.ts")),
};
/** Ver.4 の島の部品（ほかの束へ漏れていないかを見る） */
const V4_ONLY = ["fresh4", "money4", "walk4", "purse4", "useFresh4"];

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["samekey", "walk", "walk4.ts", 'export const WALK_ISLAND4 = "balkansvfour";', 'export const WALK_ISLAND4 = "balkans";'],
  ["ayatomark", "walk", "walk4.ts", '  if (look.kind !== "char" || !look.id) return null;', '  if (!look.id) return { icon: "ayato", wear: null };'],
  ["v3key", "walk", "Isle4.tsx", "restWalk(WALK_ISLAND4, authUid, auth.token)", "restWalk(GAME_ISLAND, authUid, auth.token)"],
  ["noself", "walk", "Isle4.tsx", "    scene.current?.setSelf(charId);\n", ""],
  ["nopet", "pet", "walk4.ts", "    pet: w.pet && ok.pet(w.pet) ? w.pet : null,", "    pet: null,"],
  ["walkdist", "pet", "Isle4.tsx", "  /* ------------------------------------------------------------ 歩いた先（地区・休む場所） */", '  const walked = () => void api.act({ type: "pet.walk", d: 1 });'],
  ["firstshow", "purse", "money4.ts", "  if (!was) return null;", "  if (!was) was = { coins: 0, jewels: 0 };"],
  ["nohold", "purse", "purse4.tsx", "const hold = !useStage4().may.purse;", "const hold = false;"],
  ["coinfirst", "purse", "purse4.tsx",
    '            {purse.jewels !== 0 && <PurseDiff4 kind="jewel" n={purse.jewels} />}\n            {purse.coins !== 0 && <PurseDiff4 kind="coin" n={purse.coins} />}',
    '            {purse.coins !== 0 && <PurseDiff4 kind="coin" n={purse.coins} />}\n            {purse.jewels !== 0 && <PurseDiff4 kind="jewel" n={purse.jewels} />}'],
  /* コインの +N を、上の1行の置き場から外す（同じ段に出る案内鳥の1行の字の上に乗る。記録 #432） */
  ["overtip", "purse", "purse4.tsx", '<Line4 from="purse">', "<div>"],
  ["notiproom", "purse", "Tips4.tsx", '<Line4 from="tip">', "<div>"],
  ["sendover", "purse", "sending4.tsx", '<Line4 from="net">', "<div>"],
  ["nofirst", "dot", "fresh4.ts", "    if (v === undefined || now[id] < v) {", "    if (now[id] < (v ?? 0)) {"],
  ["lvdot", "dot", "fresh4.ts", "out[h.id] = h.open ? 1 : 0;", "out[h.id] = h.open ? 1 + h.level : 0;"],
  ["dailydot", "dot", "fresh4.ts", "out[h.id] = h.open ? 1 : 0;", "out[h.id] = (h.open ? 1 : 0) + (v.daily?.tasks ?? []).filter((t) => !t.done).length;"],
  ["coinsdot", "dot", "fresh4.ts", "out[h.id] = h.open ? 1 : 0;", "out[h.id] = (h.open ? 1 : 0) + v.coins;"],
  ["nomenudot", "dot", "Menu4.tsx", '            {dot && <i className="gm-tile-dot" aria-hidden="true" />}\n', ""],
  ["nohuddot", "dot", "Isle4.tsx", "        dot={dots.any}\n", "        dot={false}\n"],
  ["nowatch", "dot", "Isle4.tsx", "    up.current.onFresh(dots.any);", "    up.current.onFresh(false);"],
  ["noauto", "extra", "Isle4.tsx", "setRouteNow(r && { ...r, byMenu: routeByMenu.current });", ""],
  ["autoheld", "extra", "Isle4.tsx", '{route && !route.auto && mode === "near" && may.walk && !sheet', '{route && !route.auto && mode === "near" && !sheet'],
  ["retryclosed", "extra", "signs4.ts", 'export const NO_RETRY4: ReadonlySet<string> = new Set(["closed"]);', 'export const NO_RETRY4: ReadonlySet<string> = new Set<string>();'],
  ["sharedseen", "v3", "fresh4.ts", 'export const SEEN_KEY4 = "menu4-seen-2";', 'export const SEEN_KEY4 = "menu-seen-2";'],
  ["leak", "v3", "PlayLayer.tsx", 'import { realApi, type ActBody, type GameApi, type MarketBody } from "./api";', 'import { realApi, type ActBody, type GameApi, type MarketBody } from "./api";\nimport { countsOf4 } from "./v4/fresh4";'],
];
const LEGS = ["walk", "pet", "purse", "dot", "extra", "v3"];

/* ---------------------------------------------------------------- 組み立て */

/** TS のファイルを JS に直して読む（`tsout.mjs`）（型の文句は数えない。組み立てられたものだけ読む） */
function compile(files) {
  const work = mkdtempSync(join(tmpdir(), "gv4gaps-"));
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

/* ---------------------------------------------------------------- 1. walk */

function walkLeg(src, { walk }) {
  const island = /export const GAME_ISLAND = "(\w+)";/.exec(src["game.ts"])?.[1];
  if (!island) return "いまの版の島の名前（GAME_ISLAND）が読めない";
  const key = walk.WALK_ISLAND4;
  if (typeof key !== "string" || !/^[a-z]{1,20}$/.test(key)) return `印の置き場の島の名前がルールの形でない（${key}）`;
  if (key === island) return `印の置き場が、いまの版の島（${island}）と同じ（いまの版の島の人に、Ver.4 の座標で人が立つ）`;
  const wear = { dish: "hottarakashi-bread", x: 0.7, y: 0.6, s: 0.3, pet: "kuro" };
  if (walk.walkMark4({ kind: "ayato" }, wear) !== null) return "あやとの姿で歩く人が印を書く（G-102: 描いたキャラクターを持つ人だけ）";
  const m = walk.walkMark4({ kind: "char", id: "c1" }, wear);
  if (!m || m.icon !== "c1") return `描いたキャラクターの人の印が無い（${JSON.stringify(m)}）`;
  if (!m.wear || m.wear.dish !== wear.dish || "pet" in m.wear) return `印の手に持つものが、料理だけでない（${JSON.stringify(m.wear)}）`;
  const bare = walk.walkMark4({ kind: "char", id: "c1" }, { dish: null, x: 0, y: 0, s: 0, pet: "kuro" });
  if (!bare || bare.wear !== null) return `料理を持たない人の印に、手に持つものが載る（${JSON.stringify(bare)}）`;
  const isle = src["Isle4.tsx"];
  return first(
    has(isle, "restWalk(WALK_ISLAND4, authUid, auth.token)", "Ver.4 の島が、Ver.4 の印の置き場で読み書きしない"),
    /restWalk\(GAME_ISLAND/.test(isle) ? "Ver.4 の島が、いまの版の島の印の置き場に書く" : null,
    has(isle, "return startWalk({", "Ver.4 の島が、ほかの人の読み書きを回さない"),
    has(isle, "scene.current?.setWalkers(list);", "読んだほかの人を描き手へ渡さない"),
    has(isle, "mark: () => markRef.current,", "書く印を walkMark4 から取らない"),
    has(isle, "markRef.current = walkMark4(look, sceneView.wear);", "書く印を walkMark4 から取らない"),
    has(isle, "scene.current?.setSelf(charId);", "本人と結び付いた住人を出さないままにしない（setSelf が無い）"),
    has(isle, "scene.current?.setHeld(worn.held, worn.pets);", "住人の着せ替え（品と子）を描き手へ渡さない"),
  );
}

/* ---------------------------------------------------------------- 2. pet */

function petLeg(src, { walk }) {
  const ok = { pet: (id) => id === "kuro", dish: (slug) => slug === "hottarakashi-bread" };
  const w = (o) => ({ x: 0.7, y: 0.6, s: 0.3, ...o });
  const cases = [
    ["着せ替えが無い", null, null],
    ["迎えた子を連れている", w({ pet: "kuro" }), { dish: null, pet: "kuro" }],
    ["島に絵の無い子", w({ pet: "nobody" }), { dish: null, pet: null }],
    ["料理を手に持つ", w({ hold: { kind: "dish", recipe: "hottarakashi-bread" } }), { dish: "hottarakashi-bread", pet: null }],
    ["料理と子を両方", w({ pet: "kuro", hold: { kind: "dish", recipe: "hottarakashi-bread" } }), { dish: "hottarakashi-bread", pet: "kuro" }],
    ["料理のほかの品（珍品）", w({ hold: { kind: "rare", recipe: "hottarakashi-bread" } }), { dish: null, pet: null }],
    ["島に絵の無い料理", w({ hold: { kind: "dish", recipe: "nothing" } }), { dish: null, pet: null }],
  ];
  for (const [label, input, want] of cases) {
    const got = walk.wearOf4(input, ok);
    if (want === null) {
      if (got !== null) return `${label}: 描き手に着せ替えを渡す（${JSON.stringify(got)}）`;
      continue;
    }
    if (!got || got.dish !== want.dish || got.pet !== want.pet) return `${label}: ${JSON.stringify(got)}（${JSON.stringify(want)} のはず）`;
  }
  const isle = src["Isle4.tsx"];
  const v4 = readdirSync(V4).filter((f) => /\.tsx?$/.test(f)).map((f) => (f === "Isle4.tsx" ? isle : read(join(V4, f))));
  return first(
    has(isle, "wear: wearOf4(hold, WEAR_OK),", "描き手の着せ替えを wearOf4 で組まない"),
    v4.some((t) => /"pet\.walk"/.test(t)) ? "Ver.4 の島が、歩いた距離（pet.walk）を送る（V-C08-6: 満腹度は時間でだけ減る）" : null,
  );
}

/* ---------------------------------------------------------------- 3. purse */

/** Ver.4 の +N の置き場の決まりが持つ、縦の位置の行 */
const toastTops = (css) =>
  css.split(".gi-frame[data-v4] .gm-toast {").slice(1).flatMap((x) => x.slice(0, x.indexOf("}")).split(";").map((l) => l.trim()).filter((l) => l.startsWith("top" + ":")));

function purseLeg(src, { money }) {
  const v = (coins, jewels) => ({ coins, ...(jewels === undefined ? {} : { boost: { jewels: { n: jewels, debt: 0, nextExpiry: null } } }) });
  const p0 = money.purseOf4(v(100, 5));
  if (p0.coins !== 100 || p0.jewels !== 5) return `財布が読めない（${JSON.stringify(p0)}）`;
  const p1 = money.purseOf4(v(100));
  if (p1.jewels !== 0) return `ジュエルの欄が無い答えを 0 と読まない（${JSON.stringify(p1)}）`;
  if (money.purseDiff4(null, p0) !== null) return "はじめて読めたときに +N を出す（増えたのではなく、知っただけ）";
  if (money.purseDiff4(p0, money.purseOf4(v(100, 5))) !== null) return "変わらないのに +N を出す";
  const up = money.purseDiff4(p0, money.purseOf4(v(112, 5)));
  if (!up || up.coins !== 12 || up.jewels !== 0) return `コイン +12 にならない（${JSON.stringify(up)}）`;
  const down = money.purseDiff4(p0, money.purseOf4(v(100, 2)));
  if (!down || down.coins !== 0 || down.jewels !== -3) return `ジュエル −3 にならない（${JSON.stringify(down)}）`;
  if (money.PURSE4_GATHER_MS !== 600 || money.PURSE4_SHOW_MS !== 1600) return "まとめる間・出す長さが、いまの版（600ms・1600ms）と違う";
  const isle = src["Isle4.tsx"];
  const band = src["purse4.tsx"];
  const j = band.indexOf('kind="jewel"');
  const c = band.indexOf('kind="coin"', band.indexOf("export function PurseBand4"));
  return first(
    has(isle, "usePurse4(view)", "Ver.4 の島が +N を数えない"),
    /* 板・会話のあいだ貯めるかは、前にある層の表（`ui/layer4.ts` の `RULE4`。確かめは `gamev4_front_selftest.mjs`）が決める */
    has(band, "const hold = !useStage4().may.purse;", "板が開いている・話しているあいだに +N を貯めない"),
    has(band, "if (holdRef.current) return;", "貯めているあいだにも +N を出す"),
    has(isle, "<PurseBand4 purse={purse} />", "Ver.4 の島が +N を描かない"),
    j < 0 || c < 0 || j > c ? "並びがジュエル、コインでない（G-152）" : null,
    has(band, 'role="status" aria-live="polite"', "+N の読み上げの場所が無い"),
    /* 上の段に出る字どうしが重ならない（記録 #432）。置き場は、案内鳥の1行・小さい写真の下 */
    toastTops(src["game.css"]).length ? "+N の高さを game.css が決まった数で決める（1行の背に合わせて下がらない）" : null,
    /* どれも「上の1行の置き場」（`ui/line4.tsx`）に上から順に積む。自分の置き場を持つと、また重なる */
    has(src["line4.tsx"], 'const ORDER = ["net", "tip", "chip", "purse", "notice"] as const;', "上の1行を積む順に、通信・案内鳥の1行・小さい写真・+N の順で並んでいない"),
    has(src["line4.css"], ".l4-in { display: flex; flex-direction: column;", "上の1行が、縦に積まれない"),
    has(band, '<Line4 from="purse">', "+N が、上の1行の置き場に積まれない（案内鳥の1行の字の上に乗る）"),
    has(src["Tips4.tsx"], '<Line4 from="tip">', "案内鳥の1行が、上の1行の置き場に積まれない"),
    has(src["Layer4.tsx"], '<Line4 from="chip">', "小さい写真が、上の1行の置き場に積まれない"),
    has(src["sending4.tsx"], '<Line4 from="net">', "通信の1行が、上の1行の置き場に積まれない"),
    has(src["line4.css"], '.l4-in[data-line="tip"]:not(:empty) ~ .l4-in[data-line="purse"] { align-items: flex-start; }', "縦持ちで案内鳥の1行の下に出る +N が、主人公の頭に掛かる"),
  );
}

/* ---------------------------------------------------------------- 4. dot */

const NOW = 1_800_000_000_000;
function baseView() {
  return {
    place: "trial",
    day: "2026-12-13",
    coins: 100,
    stamina: { v: 10, max: 20, nextAt: null },
    resident: { level: 3, xp: 30, into: 0, need: 10, nextCoins: 50 },
    next: null,
    hobbies: [
      { id: "travel", open: true, by: "level", level: 2 },
      { id: "cook", open: true, by: "level", level: 1 },
      { id: "gourmet", open: false, by: null, level: 1 },
      { id: "photo", open: false, by: null, level: 1 },
      { id: "pet", open: false, by: null, level: 1 },
    ],
    choice: [],
    intro: { done: 3, total: 19, step: null },
    daily: { day: "2026-12-13", reward: { coins: 10, xp: 5 }, tasks: [{ id: "a", type: "cook", target: null, need: 2, n: 0, done: false }] },
    gather: { points: [], spots: { pick: 0, shake: 0 }, waiting: {}, canShake: true, have: { egg: 2 } },
    travel: { level: 2, slots: 2, trips: [], cities: [], rides: [] },
    cook: { foods: [{ key: "m:egg", food: "egg", n: 2 }], dishes: [], row: [{ stove: 1, play: null }] },
    edit: { done: { n: 0, coins: 0, items: [] }, busy: [] },
    book: { total: { got: 4, of: 100 } },
    coop: { rows: [{ kind: "landmark", now: 2 }, { kind: "tripSlot", now: 1 }] },
    market: { mine: [] },
    pet: { pets: [] },
    boost: { jewels: { n: 5, debt: 0, nextExpiry: null } },
  };
}
/**
 * 赤い点の条件（VU-15: 新しく使えるようになった・まだ開いていないものだけ。数を付けない）。
 * [条件, 書き換え, 点の出る項目（出ないなら null）]
 */
const NEW = [
  ["趣味が開いた", (v) => (v.hobbies[2].open = true), "gourmet"],
  ["島民レベルが上がった", (v) => (v.resident.level = 4), null],
  ["図鑑に載った", (v) => (v.book.total.got = 5), null],
  ["趣味のレベルが上がった", (v) => (v.hobbies[0].level = 3), null],
  ["共同クエストで施設が増えた", (v) => (v.coop.rows[1].now = 2), null],
  ["持ち物の種類が増えた", (v) => v.cook.foods.push({ key: "m:flour", food: "flour", n: 1 }), null],
  ["帰った旅（受け取れる）", (v) => (v.travel.trips = [{ slot: "1", city: "c", ride: "walk", startedAt: NOW - 9e5, endsAt: NOW - 1, ready: true, old: false }]), null],
  ["終えられる1品（受け取れる）", (v) => (v.cook.row = [{ stove: 1, play: { done: true } }]), null],
  ["仕上がった編集（受け取れる）", (v) => (v.edit.done = { n: 2, coins: 40, items: [] }), null],
  ["選べる次の趣味", (v) => (v.choice = ["gourmet", "photo"]), null],
  ["終わっていないデイリー依頼", (v) => (v.daily.tasks[0].n = 1), null],
  ["終えたデイリー依頼", (v) => (v.daily.tasks = v.daily.tasks.map((t) => ({ ...t, n: t.need, done: true }))), null],
  ["市場の売り上げ", (v) => (v.market.mine = [{ id: "l1", proceeds: 300, left: 0, expired: false, status: "sold" }]), null],
  ["おなかのすいたペット（急かさない）", (v) => (v.pet.pets = [{ id: "kuro", full: { v: 10, max: 100, low: true } }]), null],
  ["コインが増えただけ", (v) => (v.coins += 500), null],
  ["ジュエルが増えただけ", (v) => (v.boost.jewels.n = 50), null],
];

function dotLeg(src, { fresh }) {
  const T = fresh.DOT_TILES4;
  const want = (label, dots, tile) => {
    const on = T.filter((t) => dots[t]);
    const exp = tile ? [tile] : [];
    return on.join(",") === exp.join(",") ? null : `${label}: 点が [${on.join(", ")}]（[${exp.join(", ")}] のはず）`;
  };
  const dotsFor = (v, seen) => {
    const counts = fresh.countsOf4(v);
    return fresh.dotsOf4(fresh.settleSeen4(seen, counts), counts);
  };
  const base = baseView();
  const seen0 = fresh.settleSeen4({}, fresh.countsOf4(base));
  /* はじめて見た数では出さない（開いている趣味が最初から在っても、点は無い） */
  const bad0 = want("はじめて見た数", dotsFor(base, {}), null) ?? want("前と同じ数", dotsFor(base, seen0), null);
  if (bad0) return bad0;
  for (const [label, edit, tile] of NEW) {
    const v = baseView();
    edit(v);
    const b = want(label, dotsFor(v, seen0), tile);
    if (b) return b;
    if (tile) {
      /* その画面を開くと消える（覚えを今の数にする） */
      const counts = fresh.countsOf4(v);
      const b2 = want(`${label}（開いたあと）`, dotsFor(v, { ...seen0, [tile]: counts[tile] }), null);
      if (b2) return b2;
    }
  }
  /* 減ったら覚えも下げる（閉じてからまた開いたときに出す） */
  {
    const v1 = baseView();
    v1.hobbies[0].open = false;
    const seen1 = fresh.settleSeen4(seen0, fresh.countsOf4(v1));
    if (seen1.travel !== 0) return `開いていた趣味が閉じても覚えを下げない（${seen1.travel}）`;
    const b = want("閉じてからまた開いた", dotsFor(baseView(), seen1), "travel");
    if (b) return b;
  }
  const menu = src["Menu4.tsx"];
  const isle = src["Isle4.tsx"];
  return first(
    has(menu, '{dot && <i className="gm-tile-dot" aria-hidden="true" />}', "メニューの項目に点を描かない"),
    has(menu, "新しいものがあります", "点を色だけに頼る（読み上げの字が無い）"),
    has(isle, "fresh={dots.fresh}", "Ver.4 の島がメニューへ点を渡さない"),
    has(isle, "dot={dots.any}", "HUD のメニューのボタンに点を渡さない"),
    has(isle, "up.current.onFresh(dots.any);", "どれかに点があることを島の枠へ渡さない"),
    has(isle, "markTile(id);", "項目を開いても、覚えを今の数にしない"),
  );
}

/* ---------------------------------------------------------------- 5. extra */

function extraLeg(src) {
  const isle = src["Isle4.tsx"];
  const menu = src["Menu4.tsx"];
  const play = src["PlayLayer.tsx"];
  const retry = /const ME_RETRY_MS = (\[[^\]]+\]);/;
  const a = retry.exec(isle)?.[1];
  const b = retry.exec(play)?.[1];
  return first(
    has(isle, "setRouteNow(r && { ...r, byMenu: routeByMenu.current });", "行き方の道を描き手から受けない（自動で歩くを出せない）"),
    has(isle, "scene.current?.walkRoute()", "自動で歩くのボタンが道を歩かない"),
    /\{route && !route\.auto && mode === "near" && may\.walk && !sheet /.test(isle)
      ? null
      : "自動で歩くを、歩いている途中・板・会話・メニュー・物語が止めているあいだにも出す",
    !a || a !== b ? `読み直す間がいまの版と違う（${a} / ${b}）` : null,
    src["signs4.ts"].includes('export const NO_RETRY4: ReadonlySet<string> = new Set(["closed"]);') ? null : "待っても替わらない断り（closed。signin は、ログインしている人の合言葉が電波のせいで取れないときなので読み直す）まで読み直す、または読み直さない断りが違う",
    has(isle, "const retry = !!why && !NO_RETRY4.has(why);", "くらしが読めなかったときに読み直さない"),
    has(isle, "extra={tagline}", "低い広い枠のメニューの一言を渡さない"),
    has(menu, '{extra && <div className="gm-today">{extra}</div>}', "メニューが一言を描かない"),
  );
}

/* ---------------------------------------------------------------- 6. v3 */

function v3Leg(src, { fresh }) {
  const old = /const SEEN_KEY = "([^"]+)";/.exec(src["Menu.tsx"])?.[1];
  if (!old) return "いまの版の赤い点の覚えの置き場が読めない";
  if (fresh.SEEN_KEY4 === old) return `赤い点の覚えの置き場が、いまの版（${old}）と同じ（いまの版の点を書き換える）`;
  for (const f of ["PlayLayer.tsx", "Menu.tsx", "walkers.ts", "scene.ts"]) {
    for (const m of V4_ONLY) {
      if (new RegExp(`from "[./]*(v4/)?${m}"`).test(src[f])) return `いまの版の ${f} が Ver.4 の部品（${m}）を読む`;
    }
  }
  if (!/restWalk\(GAME_ISLAND, uid, auth\.token\)/.test(src["PlayLayer.tsx"])) return "いまの版の層の印の置き場が、いまの版の島でない";
  return true;
}

/* ---------------------------------------------------------------- 回す */

function swap(text, ctl) {
  const n = text.split(ctl[3]).length - 1;
  if (n !== 1) stop(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
  return text.replace(ctl[3], ctl[4]);
}

function runLegs(ctl) {
  const src = { ...SRC };
  if (ctl) src[ctl[2]] = swap(src[ctl[2]], ctl);
  const c = compile({ "fresh4.ts": src["fresh4.ts"], "money4.ts": src["money4.ts"], "walk4.ts": src["walk4.ts"] });
  try {
    const mods = { fresh: c.mods["fresh4.ts"], money: c.mods["money4.ts"], walk: c.mods["walk4.ts"] };
    return {
      walk: walkLeg(src, mods),
      pet: petLeg(src, mods),
      purse: purseLeg(src, mods),
      dot: dotLeg(src, mods),
      extra: extraLeg(src),
      v3: v3Leg(src, mods),
    };
  } finally {
    c.done();
  }
}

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
  console.log(`# Ver.4 の島に、いまの版の島にあったものが揃っている（BREAK=${only}）`);
  process.exit(show(runLegs(ctl)) ? 1 : 0);
}

console.log("# Ver.4 の島に、いまの版の島にあったものが揃っている");
let bad = show(runLegs(null));
console.log(`  （赤い点の条件: ${NEW.length} 行）`);
console.log("\n# 対照: 守りを1本ずつ外すと、狙った足だけが落ちる");
for (const ctl of CONTROLS) {
  const got = runLegs(ctl);
  const red = LEGS.filter((l) => got[l] !== true);
  const good = red.length === 1 && red[0] === ctl[1];
  if (!good) bad++;
  console.log(`  ${good ? "ok" : "NG"}   BREAK=${ctl[0]} → ${good ? `落ちたのは ${ctl[1]} だけ` : `落ちた: [${red.join(", ")}] 狙い: [${ctl[1]}]`}`);
}
console.log(`\n足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
