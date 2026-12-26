/**
 * 買ったが、まだ使えないレシピ・行き先の「準備中」の行（`site/components/game/v4/story/bought.ts`。VU-61 の注）の確かめ。
 * 利用者の付箋（2026-12-20）「レシピや旅先を買っても反映されない。買ったものはどこに行ったのか」から。
 *
 *     node site/selftest/bought_pending_selftest.mjs
 *     BREAK=pure-done node site/selftest/bought_pending_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は5本）
 *
 *  1. pure     買って受け取る前のレシピ・行き先が、買った順に、次にすること（台本の字。話す・待つ〈残りの時間つき〉・受け取る）と
 *              出る。受け取った（終えた）ものは出ない。ほかの種類（料理・名所）は混ざらない
 *  2. same     何も買っていない人: 準備中の中身は0で、行の部品は何も描かない（板は今と同じ）
 *              札は、いつ使えるか（「お話のあとで作れる」・最後の1つだけ「つぎで作れる」。「準備中」だけでは、買ったのに作れない理由が
 *              伝わらず、「あと8つで作れる」は材料の数に読めた）。材料をそろえるところは、材料の並びを絵で出す
 *  3. shop     レシピ屋の板が、いちばん上の「買ったもの」に、準備中の行を出す。買う前の帯に、買うとお話が始まることと材料を出す
 *  4. kitchen  コンロの前の選び口（`world/cook/pick.ts`）が、作る料理の後ろに準備中のレシピを、作れない形で「お話のあとで作れる」と
 *              出す（もう持っているレシピは入れない）
 *  5. station  乗り場の板が、行き先の下に準備中の行き先を出し、その都市の影絵を押すと「レシピ屋で行き先を買うと行けます」で
 *              なく次にすることを返す
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み、狙った足だけが落ちて、ほかの足は通ることを見る。どの足にも対照がある。
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");
const PLACE = join(GAME, "v4", "screens", "place");

/** 字だけを見るもの（鍵 → 道） */
const TEXT = {
  "RecipeShop4.tsx": join(PLACE, "RecipeShop4.tsx"),
  "Station4.tsx": join(PLACE, "Station4.tsx"),
  "facility4.tsx": join(PLACE, "facility4.tsx"),
  "Layer.tsx": join(GAME, "v4", "world", "cook", "Layer.tsx"),
  "Choose4.tsx": join(GAME, "v4", "world", "cook", "Choose4.tsx"),
};
const TEXT_SRC = Object.fromEntries(Object.entries(TEXT).map(([k, p]) => [k, readFileSync(p, "utf8")]));
const BOUGHT = "v4/story/bought.ts";
const PICK = "v4/world/cook/pick.ts";
const TS_SRC = { [BOUGHT]: readFileSync(join(GAME, BOUGHT), "utf8"), [PICK]: readFileSync(join(GAME, PICK), "utf8") };

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  /* 受け取ったものも準備中に残す */
  ["pure-done", "pure", BOUGHT, " || story.done.includes(sid)) continue;", ") continue;"],
  /* 種類を見ない（料理や名所が、レシピの板に混ざる） */
  ["pure-kind", "pure", BOUGHT, "if (!sid.startsWith(head) ||", "if ("],
  /* 待つ手順に残りの時間を添えない */
  ["pure-wait", "pure", BOUGHT, "return left ? `${s.act}（${left}）`", "return left ? s.act"],
  /* 札がいつ使えるかを言わない・残りの手順の数を言う・行の部品が札を出さない・材料の並びを描かない */
  ["pure-soon", "pure", BOUGHT, "soon: soonWord(kind, st?.left, !!st?.later)", 'soon: "準備中"'],
  ["pure-count", "pure", BOUGHT, 'left === 1 ? "つぎで" : "お話のあとで"', 'left === 1 ? "つぎで" : `あと${left}つで`'],
  ["pure-needs", "pure", BOUGHT, "...(needs ? { needs } : {})", ""],
  ["same-needs", "same", "facility4.tsx", "{r.needs ? <Needs4 rows={r.needs} /> : null}", ""],
  ["same-soon", "same", "facility4.tsx", "{r.tag ?? r.soon ?? BOUGHT_WORD}", "{r.tag ?? BOUGHT_WORD}"],
  /* 買う前に、お話が始まること・材料を言わない */
  ["shop-buyline", "shop", "RecipeShop4.tsx", '["お話のあと、", whereOf(kind, street)]', "[whereOf(kind, street)]"],
  /* 行き先をまだ持っていない街の材料を、買う前に言わない・いま買った品を「買ったもの」にも重ねて出す */
  ["shop-away", "shop", "RecipeShop4.tsx", "uses: r.uses, away: r.away", "uses: r.uses"],
  ["shop-twice", "shop", "RecipeShop4.tsx", "!(gotRow && got?.kind === k && b.id === got.id)", "true"],
  /* 準備中が無くても、空の一覧を描く */
  ["same-empty", "same", "facility4.tsx", "  if (!rows.length) return null;\n", ""],
  /* レシピ屋が準備中の行を出さない */
  ["shop-unwired", "shop", "RecipeShop4.tsx", "<BoughtList4 key={s.kind} rows={boughtRows(s.kind)}", "<BoughtList4 key={s.kind} rows={[]}"],
  ["shop-trip", "shop", "RecipeShop4.tsx", 'trip: boughtRows4(view, "trip", now, onBack)', "trip: []"],
  /* コンロの前の選び口が準備中のレシピを出さない・持っているレシピも準備中に出す・いつ作れるかを言わない */
  ["kitchen-unwired", "kitchen", PICK, 'for (const b of bought) if', 'for (const b of [] as typeof bought) if'],
  ["kitchen-norows", "kitchen", "Layer.tsx", 'boughtRows4(view, "recipe", now4(), () => setPick(null))', "[]"],
  ["kitchen-dead", "kitchen", "Choose4.tsx", "if (d?.soon) bought.find((b) => b.id === id)?.go.run();", "if (d?.soon) return;"],
  ["kitchen-owned", "kitchen", PICK, " && !items.some((x) => x.id === b.id)", ""],
  ["kitchen-soon", "kitchen", PICK, "soon: b.soon });", "soon: null });"],
  /* 乗り場が準備中の行き先を出さない・影絵を押すと「レシピ屋で行き先を買うと行けます」のまま */
  ["station-unwired", "station", "Station4.tsx", '<BoughtList4 rows={bought} label="行き先（準備中）" />', ""],
  ["station-notice", "station", "Station4.tsx", "const b = boughtOfCity(c.id);", "const b = undefined as ReturnType<typeof boughtOfCity>;"],
];

const LEGS = ["pure", "same", "shop", "kitchen", "station"];

/* ======================================================= 組み立て */

function variant(src, ctl, f) {
  if (ctl && ctl[2] === f) {
    const n = src.split(ctl[3]).length - 1;
    if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
    return src.replace(ctl[3], ctl[4]);
  }
  return src;
}

/* 読み込みの口: `@/…` と拡張子の無い import を site/ の .ts に向け、`?ctl=名前` の付いた組は、その対照が狙う TS の字を置き換えて読む
   （`story_now_selftest.mjs` と同じ手） */
register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
let PATCH = {};
export function initialize(d) { PATCH = d.patch; }
const json = (r, ctx) => (r.url.split("?")[0].endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  const p = ctx.parentURL ?? "";
  const tag = p.includes("?ctl=") ? p.slice(p.indexOf("?ctl=")) : "";
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  if (tag && r.url.startsWith(SITE) && !r.url.includes("?")) r = { ...r, url: r.url + tag };
  return json(r, ctx);
}
export async function load(url, ctx, next) {
  const i = url.indexOf("?ctl=");
  if (i < 0 || !url.endsWith(".ts", i)) return next(url, ctx);
  const file = fileURLToPath(url.slice(0, i));
  let src = readFileSync(file, "utf8");
  for (const [f, a, b] of PATCH[url.slice(i + 5)] ?? []) if (file.endsWith(f)) src = src.replace(a, b);
  return { format: "module-typescript", source: src, shortCircuit: true };
}`),
  { data: { patch: Object.fromEntries(CONTROLS.filter((c) => c[2] in TS_SRC).map((c) => [c[0], [["/components/game/" + c[2], c[3], c[4]]]])) } },
);

const built = new Map();
async function build(ctl) {
  const tsCtl = ctl && ctl[2] in TS_SRC ? ctl : null;
  if (tsCtl) variant(TS_SRC[tsCtl[2]], tsCtl, tsCtl[2]);
  const key = tsCtl ? tsCtl[0] : "clean";
  if (built.has(key)) return built.get(key);
  const js = (f) => import(pathToFileURL(join(GAME, f)).href + (tsCtl ? `?ctl=${key}` : ""));
  const m = { ...(await js("v4/story/script.ts")), ...(await js(BOUGHT)), ...(await js(PICK)) };
  built.set(key, m);
  return m;
}

/* ======================================================= 確かめ */

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
const NOW = Date.UTC(2026, 11, 21, 3, 0, 0);

function check(m, text) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, why) => {
    if (!cond) bad[leg].push(why);
  };

  /* 1. pure: 第4話の料理の回数のあいだに、レシピ2つと行き先1つを買い、パンは受け取り済み・料理と名所も1つずつ始めた人 */
  {
    const story = {
      chapter: "c4",
      done: ["c1", "c2", "c3", "recipe:hottarakashi-bread"],
      items: ["recipe:hottarakashi-bread", "recipe:shopska-salad", "trip:skopje", "recipe:ajillo", "dish:byrek", "landmark:p1"],
      open: [
        { chapter: "c4", step: "k77:n:cook:40", until: null },
        { chapter: "recipe:shopska-salad", step: "talk:fred.recipe:shopska-salad.1", until: null, left: 3 },
        { chapter: "trip:skopje", step: "reward:trip:skopje", until: null, left: 1 },
        { chapter: "recipe:ajillo", step: "wait:ferment", until: NOW + 90 * 60_000 },
        { chapter: "dish:byrek", step: "talk:nextlevel.dish:byrek.1", until: null },
      ],
    };
    const r = m.boughtOf(story, "recipe", NOW);
    ok("pure", r.map((b) => b.id).join(",") === "shopska-salad,ajillo", `準備中のレシピが ${r.map((b) => b.id).join(",")}（買った順に shopska-salad,ajillo のはず。受け取ったパン・料理・名所は入らない）`);
    ok("pure", r[0]?.line === m.talkAct("fred"), `次にすることが「${r[0]?.line}」（「フレッドと話す」のはず）`);
    ok("pure", r[1]?.line === "生地がふくらむのを待つ（あと1時間30分）", `待つ手順の1行が「${r[1]?.line}」（残りの時間つきのはず）`);
    const late = m.boughtOf(story, "recipe", NOW + 2 * 3600_000);
    ok("pure", late[1]?.line === "生地がふくらむのを待つ（もう終わったころ）", `待ち終えた1行が「${late[1]?.line}」`);
    const t = m.boughtOf(story, "trip", NOW);
    ok("pure", t.length === 1 && t[0].id === "skopje" && /受け取る$/.test(t[0].line ?? ""), `準備中の行き先が ${JSON.stringify(t)}（skopje・「…受け取る」のはず）`);
    ok("pure", r[0]?.soon === "お話のあとで作れる" && t[0]?.soon === "つぎで行ける", `札の字が「${r[0]?.soon}」「${t[0]?.soon}」（お話のあとで作れる・つぎで行ける のはず）`);
    ok("pure", [2, 9, 15].every((n) => m.soonWord("recipe", n) === "お話のあとで作れる"), `札が、残りの手順の数を言う（「${m.soonWord("recipe", 9)}」）`);
    ok("pure", r[1]?.soon === "お話のあとで作れる", `残りを返さない古い口の札が「${r[1]?.soon}」`);
    /* 材料をそろえるところ: 並びは足りないものが先で、同じ手に入れ方は1行にまとまる。そろったものは数えない */
    const own = { chapter: "c4", done: [], items: ["recipe:tavce-gravce"], open: [{ chapter: "recipe:tavce-gravce", step: "own:recipe:tavce-gravce", until: null, left: 8, needs: [
      { food: "onion", n: 1, have: 3, at: ["shake"] },
      { food: "tomato", n: 1, have: 0, at: ["store", "pick"] },
      { food: "spice", n: 2, have: 1, at: ["store", "pick"] },
      { food: "white-beans", n: 1, have: 0, at: ["trip"], city: "skopje", trip: "shelf" },
    ] }] };
    const o = m.boughtOf(own, "recipe", NOW, { name: (f) => f, city: () => "スコピエ" })[0];
    ok("pure", o?.hint === null && JSON.stringify(o?.needs?.cells.map((c) => [c.food, c.have, c.n, c.ok])) === JSON.stringify([["tomato", 0, 1, false], ["spice", 1, 2, false], ["white-beans", 0, 1, false], ["onion", 1, 1, true]]), `材料の並びが ${JSON.stringify(o?.needs?.cells)}（文は ${o?.hint}）`);
    ok("pure", JSON.stringify(o?.needs?.how) === JSON.stringify([{ names: ["tomato", "spice"], at: "売店で買う・拾う" }, { names: ["white-beans"], at: "市場で買う・レシピ屋でスコピエの行き先を買って、旅で持ち帰る" }]), `材料の手に入れ方が ${JSON.stringify(o?.needs?.how)}`);
    /* 受け取ったら普通の行に戻る（準備中から消える） */
    const after = { ...story, done: [...story.done, "trip:skopje"], open: story.open.filter((x) => x.chapter !== "trip:skopje") };
    ok("pure", m.boughtOf(after, "trip", NOW).length === 0, "受け取った行き先が、準備中に残る");
  }

  /* 2. same: 何も買っていない人 */
  {
    const none = { chapter: "c4", done: ["c1", "c2", "c3"], items: [], open: [{ chapter: "c4", step: "k77:n:cook:40", until: null }] };
    ok("same", m.boughtOf(none, "recipe", NOW).length === 0 && m.boughtOf(none, "trip", NOW).length === 0 && m.boughtOf(null, "recipe", NOW).length === 0,
      "何も買っていない人に、準備中の中身が出る");
    const f = stripComments(text["facility4.tsx"]);
    ok("same", f.includes("{r.tag ?? r.soon ?? BOUGHT_WORD}"), "行の部品が、いつ使えるかの札を出さない");
    ok("same", f.includes("{r.needs ? <Needs4 rows={r.needs} /> : null}"), "行の部品が、材料の並びを描かない");
    ok("same", /export function Bought4\([^]*?\n  if \(!rows\.length\) return null;\n/.test(f), "準備中が無いとき、行の部品が何かを描く（板が今と変わる）");
  }

  /* 3. shop */
  {
    const s = stripComments(text["RecipeShop4.tsx"]);
    ok("shop", s.includes("<BoughtList4 key={s.kind} rows={boughtRows(s.kind)}"), "レシピ屋の「買ったもの」に、準備中の行が無い");
    ok("shop", s.includes('recipe: boughtRows4(view, "recipe", now, onBack)') && s.includes('trip: boughtRows4(view, "trip", now, onBack)'), "レシピ屋が、準備中のレシピ・行き先を読んでいない");
    ok("shop", s.includes('["お話のあと、", whereOf(kind, street)]') && s.includes('where: buyLine("recipe"), uses: r.uses'), "買う前の帯に、お話のあとで使えることか材料が無い");
    ok("shop", s.includes("uses: r.uses, away: r.away") && s.includes("away.map(([f, c]) =>"), "買う前の帯が、まだ行けない街でしか採れない材料を言わない");
    ok("shop", s.includes("bought[k].filter((b) => !(gotRow && got?.kind === k && b.id === got.id))"), "いま買った品が、下の帯と「買ったもの」の2か所に出る");
  }

  /* 4. kitchen */
  {
    const story = { chapter: "c4", done: [], items: ["recipe:ajillo", "recipe:shopska-salad"], open: [{ chapter: "recipe:shopska-salad", step: "talk:fred.recipe:shopska-salad.1", until: null, left: 3 }, { chapter: "recipe:ajillo", step: "wait:ferment", until: null }] };
    const c = { stoves: 1, row: [], shelf: [], recipes: [{ id: "ajillo", can: 1, got: 0, uses: {} }] };
    const { items } = m.dishes4({ story, bag: { items: [] }, gather: null }, c, null, () => true, m.boughtOf(story, "recipe", NOW));
    ok("kitchen", items.map((x) => x.id).join() === "ajillo,shopska-salad", `選び口の並びが ${items.map((x) => x.id).join("・")}（持っているレシピは1つだけ、買ったレシピは後ろに1つのはず）`);
    const b = items.find((x) => x.id === "shopska-salad");
    ok("kitchen", !b || (b.can === false && !!b.soon), `買って受け取る前のレシピが ${JSON.stringify(b)}`);
  }

  {
    const l = stripComments(text["Layer.tsx"] + text["Choose4.tsx"]);
    ok("kitchen", l.includes('boughtRows4(view, "recipe", now4(), () => setPick(null))') && l.includes("(id) => !!dishPic4(id), bought, ") && l.includes("<Choose4 key={pick} view={view} list={list} bought={bought} "), "コンロの前の選び口が、買って受け取っていないレシピを読んでいない");
    ok("kitchen", l.includes("if (d.soon) return bought.find((b) => b.id === id)?.go.word ?? null;") && l.includes("if (d?.soon) bought.find((b) => b.id === id)?.go.run();"), "買って受け取っていないレシピを選んでも、次にすること（物語を見る）を押せない");
  }

  /* 5. station */
  {
    const st = stripComments(text["Station4.tsx"]);
    ok("station", st.includes('<BoughtList4 rows={bought} label="行き先（準備中）" />') && st.includes('boughtRows4(view, "trip", now, onBack)'), "乗り場に、準備中の行き先の行が無い");
    ok("station", st.includes("const b = boughtOfCity(c.id);") && st.includes("は、${b.soon}\\nつぎは「${b.line}」"), "準備中の都市を押しても、次にすることを返さない");
  }
  return bad;
}

function show(bad) {
  for (const l of LEGS) for (const why of bad[l]) console.log(`✕  ${l}: ${why}`);
}

const textOf = (ctl) => Object.fromEntries(Object.keys(TEXT).map((k) => [k, variant(TEXT_SRC[k], ctl, k)]));

const BREAK = process.env.BREAK || "";
if (BREAK) {
  const ctl = CONTROLS.find((c) => c[0] === BREAK);
  if (!ctl) {
    console.log(`BREAK=${BREAK} は無い（${CONTROLS.map((c) => c[0]).join(" / ")}）`);
    process.exit(2);
  }
  const bad = check(await build(ctl), textOf(ctl));
  show(bad);
  const failed = LEGS.filter((l) => bad[l].length);
  console.log(`BREAK=${BREAK}: 落ちた足 ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`);
  process.exit(failed.length ? 1 : 0);
}

let fails = 0;
const clean = check(await build(null), textOf(null));
show(clean);
if (LEGS.some((l) => clean[l].length)) fails++;
for (const ctl of CONTROLS) {
  const bad = check(await build(ctl), textOf(ctl));
  const failed = LEGS.filter((l) => bad[l].length);
  const only = failed.length === 1 && failed[0] === ctl[1];
  console.log(`[対照] BREAK=${ctl[0]} → ${only ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
  if (!only) fails++;
}
const covered = LEGS.filter((l) => CONTROLS.some((c) => c[1] === l));
if (covered.length !== LEGS.length) {
  console.log(`対照の無い足: ${LEGS.filter((l) => !covered.includes(l)).join("・")}`);
  fails++;
}
if (fails) {
  console.log("落ちた");
  process.exit(1);
}
console.log(`足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本。買って受け取る前のレシピ・行き先が、レシピ屋・台所・乗り場に準備中と次の1行で出る`);
