/**
 * 追う物語の切り替え・図鑑からの開始・手順の補足（`site/components/game/v4/story/follow.ts`・`hint.ts`・`aim.ts` の
 * `enteredGo`・`ownReady`。`docs/island-game-v4-screens.md` VU-66・`docs/island-standards.md` §36.19）の確かめ。
 * オーナー 2026-12-20「売店に行くとしか書いていないので、何をすればよいか分からない」「左上を押して物語を切り替えたい」
 * 「図鑑に買ったクリームシチューが見えない」から（記録 #398）。
 *
 *     node site/selftest/story_follow_selftest.mjs
 *     BREAK=band-follow node site/selftest/story_follow_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は10本）
 *
 *  1. band     追う物語を選ぶと、帯の手順がその物語のいまの手順になる。選ばない・終えた物語を選んでいるときは今までどおり
 *              （メインの章が先）
 *  2. choices  札を押して出す一覧が、メインの章と始まっている中身の物語（始めた順）で、いま帯に出しているものに印が付く
 *  3. entered  建物の板を開くと、その建物が行き先の歩く手順（帯に出ていない物語のものも）を済ませる。済ませたあとに板を閉じない
 *  4. own      要る食材が全部そろった品をそろえる手順だけを、押さなくても進める
 *  5. table    全部の物語の全部の手順で、帯の字と補足に「どこで・何を・いくつ（押す回数・品の数）」が在る。
 *              品をそろえる手順は「小麦 0/2（売店で買う・拾う）」の形。採集・満腹・名所・旅の案内に替えた帯の補足も（#1934）
 *  6. book     図鑑とレシピ屋の準備中の行に「物語を見る」が在り、押すと追う物語にして島に戻る
 *  7. wired    島の画面が追う物語を口の欄に足し、物語の層が帯を押すと一覧を出し、入った建物・そろった品で手順を送る。
 *              案内に替えた帯にも補足を出し、行き方で引いた別の道が着いて消えたら帯の印を引き直す（#1934）
 *  8. press    どこでもできる手順（思い出・受け取る…）は、帯を押せば始まり、補足もそう言う（「下のボタンから」と言わない。
 *              下のボタンは遊び場の前では遊び場の、住人のそばでは「話す」のもの。字だけの通しのプレイ 2026-12-21）。
 *              一覧の行を押しても始まる。図鑑の行は「物語を見る」から言う
 *  9. landmark 名所が1つも建っていない島で撮る手順のあいだ、帯の補足が、なぜ進まないかと進みの見どころを言う（VS-14）。
 *              布をかぶった名所は、全部の区画で、印の所に着けば「布を外す」が出る（島の開きの口が読めないあいだも。記録 #405）
 * 10. home     届いた旅の荷物（届く時刻を過ぎた旅を含む）を数え、島の知らせの1行と、乗り場の前の「荷物を受け取る」で言う
 *              （本番で、届いた荷物を受け取っていない人が遊んだ10人中6人いた。2026-12-21）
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
const ROOT = join(SITE, "..");
const GAME = join(SITE, "components", "game");
const V4 = join(GAME, "v4");

/** 字だけを見るもの（鍵 → 道） */
const TEXT = {
  "HobbyBook4.tsx": join(V4, "screens", "hobby", "HobbyBook4.tsx"),
  "Hobby4.tsx": join(V4, "screens", "hobby", "Hobby4.tsx"),
  "RecipeShop4.tsx": join(V4, "screens", "place", "RecipeShop4.tsx"),
  "facility4.tsx": join(V4, "screens", "place", "facility4.tsx"),
  "bought4.tsx": join(V4, "screens", "place", "bought4.tsx"),
  "Layer4.tsx": join(V4, "story", "Layer4.tsx"),
  "lead.ts": join(V4, "story", "lead.ts"),
  "Isle4.tsx": join(V4, "Isle4.tsx"),
};
const TEXT_SRC = Object.fromEntries(Object.entries(TEXT).map(([k, p]) => [k, readFileSync(p, "utf8")]));
const AIM = "v4/story/aim.ts";
const FOLLOW = "v4/story/follow.ts";
const HINT = "v4/story/hint.ts";
/** 帯の手順の代わりに指すもの・「いまの1つ」 */
const LEAD = "v4/story/lead.ts";
const LEAD4 = "v4/story/lead4.ts";
/** 行き先 → 入ると開く画面 */
const SIGNS = "v4/signs4.ts";
const NOWTS = "v4/story/now.ts";
const SCRIPT = "v4/story/script.ts";
const DUE = "v4/due4.ts";
const HOST4 = "v4/host4.ts";
const TS_FILES = [AIM, FOLLOW, HINT, NOWTS, SCRIPT, DUE, HOST4, LEAD, LEAD4, SIGNS];
const TS_SRC = Object.fromEntries(TS_FILES.map((f) => [f, readFileSync(join(GAME, f), "utf8")]));

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  /* 帯が追う物語を見ない */
  ["band-follow", "band", AIM, "  if (story.follow) {", "  if (false) {"],
  /* 終えた物語を選んだままでも、選びを残す */
  ["band-stale", "band", FOLLOW, "if (!follow || !story.open.some((x) => x.chapter === follow))", "if (!follow)"],
  /* 一覧が始めた順に並ばない・印が付かない */
  ["choices-order", "choices", FOLLOW, ".sort((a, b) => order(a.st.chapter) - order(b.st.chapter) || a.i - b.i)", ".reverse()"],
  /* 名所の布を2つ外したあと、同じ「名所を撮れるようにする」が2行並び、どれを進めるかを聞く */
  ["choices-same", "choices", FOLLOW, 'c.plain ? "" : c.id', "c.id"],
  ["choices-talk", "choices", FOLLOW, 'c.plain ? "" : c.id', '""'],
  ["choices-on", "choices", FOLLOW, "on: band?.chapter === st.chapter", "on: false"],
  /* 建物に入っても歩く手順を済ませない・済ませたあとに板を閉じる */
  ["entered-store", "entered", SIGNS, '  store: "store",\n  market: "market",\n  diner: "gourmet",', '  store: null,\n  market: "market",\n  diner: "gourmet",'],
  ["entered-close", "entered", NOWTS, '  if (a.step.startsWith("go:") || a.step.startsWith("wear:")) return false;\n', ""],
  /* そろっていなくても進める */
  ["own-every", "own", AIM, "st.needs.every((x) => x.have >= x.n)", "st.needs.some((x) => x.have >= x.n)"],
  /* 補足が場所・回数・数を出さない */
  ["table-talk", "table", HINT, "return w ? `${w}にいます` : null;", "return null;"],
  ["table-tap", "table", HINT, 'return s.taps > 1 ? `${at}「${s.label}」を${s.taps}回押す` : `${at}「${s.label}」を押す`;', "return null;"],
  ["table-own", "table", HINT, "`${c.name} ${c.have}/${c.n}`", "c.name"],
  ["table-market", "table", HINT, 'if (!x.at.includes("trip")) return', 'if (true) return'],
  ["table-store", "table", SCRIPT, 'act: "売店に入る"', 'act: "売店に寄る"'],
  /* 採集の案内に替えた帯の補足が、いくつ・どこでを出さない（#1934） */
  ["table-lead", "table", NOWTS, "  if (!lead.any) return `あと${n}つ。印の所で${CAN_JA[lead.verb] ?? \"拾えます\"}`;", "  if (!lead.any) return \"\";"],
  /* 図鑑に準備中の行が無い・「物語を見る」が追う物語にしない */
  ["book-row", "book", "HobbyBook4.tsx", '<BoughtList4 rows={bought} label="準備中" />', ""],
  ["book-follow", "book", "bought4.tsx", "writeFollow(b.story);\n          toIsland();", "toIsland();"],
  ["book-shop", "book", "RecipeShop4.tsx", "onClick={gotRow.go.run}", "onClick={onBack}"],
  /* 島の画面が追う物語を足さない・帯を押しても一覧を出さない・入った建物とそろった品で送らない */
  ["wired-isle", "wired", "Isle4.tsx", "const story = withNames(withLack(withFollow(view0?.story, follow), view0, now4(), seenAt), view0);", "const story = view0?.story;"],
  ["wired-band", "wired", "Layer4.tsx", 'open({ kind: "follow" })', "setRouteN((n) => n + 1)"],
  ["wired-enter", "wired", "Layer4.tsx", "const entered = story && board !== null ? enteredGo(story, board) : null;", "const entered = null as StepNow | null;"],
  /* 採集・満腹・名所・旅の案内に替えた帯に補足を出さない・行き方の別の道が着いて消えても印を引き直さない（#1934） */
  ["wired-sub", "wired", LEAD4, "sub: sub ? sub.hint : hintOf(own, opt)", "sub: sub ? (l.lead ? null : sub.hint) : hintOf(own, opt)"],
  ["wired-list", "wired", "Layer4.tsx", "    if (c.id === bandSt?.chapter) return led.sub;\n", ""],
  ["wired-reroute", "wired", "Layer4.tsx", "    setRouteN((n) => n + 1);\n  }, [routing]);", "  }, [routing]);"],
  ["wired-own", "wired", "Layer4.tsx", "const ownSt = story && near && may.story && !shown ? ownReady(story) : null;", "const ownSt = null as StepNow | null;"],
  /* どこでもできる手順を帯から始めない・補足が「下のボタンから」に戻る・一覧の行で始めない・図鑑の行も「ここを押すと」と言う */
  ["press-starts", "press", LEAD4, '    case "memory":\n    case "reward":\n      return { kind: "here" };', '    case "memory":\n    case "reward":\n      return { kind: "none" };'],
  ["press-band", "press", "Layer4.tsx", 'if (led.at.kind === "here") return begin({ kind: "step", st: led.step });', ""],
  ["press-row", "press", "Layer4.tsx", 'if (l?.step?.chapter === id && l.at.kind === "here") return begin({ kind: "step", st: l.step });', ""],
  ["press-full", "press", LEAD4, 'st.needs?.length ? { kind: "none" } : { kind: "here" }', '{ kind: "here" }'],
  ["press-hint", "press", HINT, 'export const ANYWHERE = "ここを押すと、";', 'export const ANYWHERE = "どこでも、下から";'],
  ["press-book", "press", HINT, "const anywhere = opt.book ? ANYWHERE_BOOK :", "const anywhere = false ? ANYWHERE_BOOK :"],
  /* 名所が建っていない島でも待ちを言わない（建っている島でも言う）・帯に出さない */
  ["landmark-ready", "landmark", NOWTS, "if (!story || !st || !photo || photo.ready) return false;", "if (!story || !st || !photo) return false;"],
  ["landmark-long", "landmark", NOWTS, '"名所を建てています。建つと撮れます（', '"島のみんなで名所を建てています。建つと撮れます（'],
  ["landmark-band", "landmark", LEAD, "  if (l.lmWait) return { text: landmarkBand(", "  if (l.lmWait && !l) return { text: landmarkBand("],
  /* 島の開きの口が読めないあいだ、布の欄を見ずに予定地と言う（直す前の形）・字と動きが `plot4` を見ない・案内が布の所を指さない */
  ["landmark-open", "landmark", HOST4, 'return veils.get(id) ?? (open?.[id] ? "built" : "site");', 'return open?.[id] ? (veils.get(id) ?? "built") : "site";'],
  ["landmark-act", "landmark", "Isle4.tsx", "      const at = plot4(pl.id, island?.open, veils);", '      const at = island?.open[pl.id] ? plot4(pl.id, island.open, veils) : "site";'],
  ["landmark-veil", "landmark", "Isle4.tsx", 'if (led.at.kind === "plot" && Math.hypot(pos.x - led.at.at[0], (pos.y - led.at.at[1]) * 1.4) < VEIL_NEAR) return `plot:${led.at.plot}`;', ""],
  ["landmark-aim", "landmark", LEAD, "const lmWait = landmarkWait(story, view ? towerOf(view) : null);", "const lmWait = false;"],
  /* 届く時刻を過ぎた旅を数えない・乗り場の前のボタンが替わらない・知らせを出さない */
  ["home-time", "home", DUE, "x.ready || x.endsAt <= now", "x.ready"],
  ["home-act", "home", "Isle4.tsx", 'if (got) return { label: got, run: () => (askClaim4(id, due), run()), tone: "main" };', ""],
  ["home-twice", "home", "Isle4.tsx", "(askClaim4(id, due), run())", "run()"],
  ["home-tell", "home", "Isle4.tsx", "const text = dueLine4(news, !greeted.current);", "const text = null;"],
];

const LEGS = ["band", "choices", "entered", "own", "table", "book", "wired", "press", "landmark", "home"];

/* ======================================================= 組み立て */

function variant(src, ctl, f) {
  if (ctl && ctl[2] === f) {
    const n = src.split(ctl[3]).length - 1;
    if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
    return src.replace(ctl[3], ctl[4]);
  }
  return src;
}

/* 読み込みの口: `@/…` と拡張子の無い import を .ts に向け、`?ctl=名前` の付いた組は、その対照が狙う TS の字を置き換えて読む
   （`bought_pending_selftest.mjs` と同じ手） */
register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const ROOT = ${JSON.stringify(pathToFileURL(ROOT + "/").href)};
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

/* 島の定義（予定地の立つ点）と、歩ける所（対照で変えない） */
const DISTRICT = await import(pathToFileURL(join(GAME, "v4", "district.ts")).href);
const LAYOUT = await import(pathToFileURL(join(GAME, "layout.ts")).href);

/* サーバーの手順の並びと、品をそろえる手順の要る食材（対照で変えない） */
const server = {
  ...(await import(pathToFileURL(join(ROOT, "functions", "src", "game", "v4", "items.ts")).href)),
  ...(await import(pathToFileURL(join(ROOT, "functions", "src", "game", "v4", "story.ts")).href)),
};

const built = new Map();
async function build(ctl) {
  const tsCtl = ctl && ctl[2] in TS_SRC ? ctl : null;
  if (tsCtl) variant(TS_SRC[tsCtl[2]], tsCtl, tsCtl[2]);
  const key = tsCtl ? tsCtl[0] : "clean";
  if (built.has(key)) return built.get(key);
  const js = (f) => import(pathToFileURL(join(GAME, f)).href + (tsCtl ? `?ctl=${key}` : ""));
  const m = { ...(await js(SCRIPT)), ...(await js(AIM)), ...(await js(NOWTS)), ...(await js(FOLLOW)), ...(await js(HINT)), ...(await js("v4/story/items.ts")), ...(await js(DUE)), ...(await js(HOST4)), ...(await js(LEAD4)), ...(await js(SIGNS)), ...(await js("v4/name4.ts")), ...(await js("v4/say4.ts")) };
  built.set(key, m);
  return m;
}

/* ======================================================= 確かめ */

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
const NOW = Date.UTC(2026, 11, 21, 3, 0, 0);
const FOODS = { honey: "あまいもの", flour: "小麦", tomato: "トマト", milk: "ミルクとチーズ", olive: "オリーブ", spice: "スパイス", chicken: "鶏肉" };
const name = (f) => FOODS[f] ?? f;

/** 第4話の料理の回数のあいだに、マルゲリータ（いま「売店に入る」）とクリームシチュー（いま「フレッドと話す」）を買った人 */
function midStory() {
  return {
    chapter: "c4",
    ready: true,
    level: null,
    step: { chapter: "c4", step: "k77:n:cook:40", until: null, progress: { n: 3, need: 10 } },
    done: ["c1", "c2", "c3"],
    items: ["recipe:olive-margherita", "recipe:chicken-cream-stew"],
    open: [
      { chapter: "c4", step: "k77:n:cook:40", until: null, progress: { n: 3, need: 10 } },
      { chapter: "recipe:olive-margherita", step: "go:store", until: null },
      { chapter: "recipe:chicken-cream-stew", step: "talk:fred.recipe:chicken-cream-stew.1", until: null },
    ],
  };
}

/**
 * いまの1つ（帯・印・「いまやること」が読む答え）。
 * @param {object} m 判断の TS の組
 * @param {object} story 物語の欄
 * @param {object} more くらしのほかの欄
 * @return {object} `leadOf4` の答え
 */
const ledOf = (m, story, more = {}) =>
  m.leadOf4({ story, resident: { level: 5 }, levels: [], hobbies: [], bag: { items: [] }, stamina: { v: 10, max: 30 }, gather: { have: {}, points: [], canShake: true }, ...more }, { pos: null, district: null, points: more.gather?.points ?? [] }, NOW);

function check(m, text) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, why) => {
    if (!cond) bad[leg].push(why);
  };

  /* 1. band */
  {
    const s = midStory();
    ok("band", m.bandStep(m.withFollow(s, null)).step === "k77:n:cook:40", "選んでいないのに、帯がメインの章の手順でない");
    const f = m.withFollow(s, "recipe:chicken-cream-stew");
    ok("band", m.bandStep(f).chapter === "recipe:chicken-cream-stew", `クリームシチューを選んだのに、帯が ${m.bandStep(f).chapter}`);
    const gone = m.withFollow(s, "recipe:hottarakashi-bread");
    ok("band", m.bandStep(gone).step === "k77:n:cook:40" && !gone.follow, "終えた（始まっていない）物語を選んだまま、帯が今までどおりに戻らない");
    /* 選んだ物語の手順が、決めるボタンの借り先にもなる（帯・印・ボタンが同じ1つ） */
    const here = { near: () => false, focus: null, pos: [0, 0], district: null, points: [] };
    const fm = m.withFollow(s, "recipe:olive-margherita");
    ok("band", m.aimOf(m.bandStep(fm), here, fm.done)?.route === "store", "マルゲリータを選んだのに、印が売店を指さない");
  }

  /* 2. choices */
  {
    const s = m.withFollow(midStory(), "recipe:olive-margherita");
    const c = m.followChoices(s, s.open[1]);
    ok("choices", c.map((x) => x.id).join(",") === "c4,recipe:olive-margherita,recipe:chicken-cream-stew", `一覧が ${c.map((x) => x.id).join(",")}（メインの章、買った順のはず）`);
    ok("choices", c.filter((x) => x.on).map((x) => x.id).join(",") === "recipe:olive-margherita", "いま帯に出している物語に印が付かない");
    const row = (id, act, on = false, plain = true) => ({ id, label: id, act, on, plain });
    const same = m.mergeSame4([row("a", "名所を撮れるようにする"), row("b", "名所を撮れるようにする", true), row("c", "名所を撮れるようにする"), row("d", "別の事")], (x) => (x.id === "c" ? "別の補足" : null));
    ok("choices", same.map((x) => x.id).join(",") === "b,c,d", `同じ用事（字も補足も同じ）を1行にまとめない・いま帯に出している行を残さない（${same.map((x) => x.id).join(",")}）`);
    const talks = m.mergeSame4([row("a", "ニキと話す", true, false), row("b", "ニキと話す", false, false)], () => "宿にいます");
    ok("choices", talks.length === 2, "話す手順を1行にまとめて、買った2つの料理のどちらを進めるかを選べない");
    ok("choices", c[1]?.label === "レシピの物語 オリーブのマルゲリータ" && c[1]?.act === m.actOf({ chapter: "recipe:olive-margherita", step: "go:store", until: null }), `一覧の行が ${JSON.stringify(c[1])}`);
  }

  /* 3. entered */
  {
    const s = midStory();
    ok("entered", m.enteredGo(s, "store")?.chapter === "recipe:olive-margherita", "売店に入っても、マルゲリータの「売店に入る」を済ませない（帯はメインの章）");
    ok("entered", m.enteredGo(s, "market") === null && m.enteredGo(s, null) === null, "行き先でない建物・板が無いのに、歩く手順を済ませる");
    const prev = m.withFollow(s, "recipe:olive-margherita");
    const next = { ...s, open: s.open.map((x) => (x.step === "go:store" ? { ...x, step: "memory:recipe:olive-margherita.6" } : x)) };
    ok("entered", m.closeAfter(prev, next) === false, "売店に入って済ませたあとに、売店の板を閉じる（買い物ができない）");
  }

  /* 4. own */
  {
    const s = midStory();
    const mk = (flour, tomato) => ({ ...s, open: [...s.open.slice(0, 1), { chapter: "recipe:olive-margherita", step: "own:recipe:olive-margherita", until: null, needs: [{ food: "flour", n: 2, have: flour, at: ["store", "pick"] }, { food: "tomato", n: 1, have: tomato, at: ["store", "pick"] }] }] });
    ok("own", m.ownReady(mk(2, 1))?.step === "own:recipe:olive-margherita", "材料が全部そろったのに、進めない");
    ok("own", m.ownReady(mk(2, 0)) === null, "トマトがまだ無いのに、進める");
    ok("own", m.ownReady(s) === null, "品をそろえる手順が無いのに、何かを進める");
  }

  /* 5. table: 全部の物語の全部の手順 */
  {
    const stories = { ...m.CHAPTER_STEPS };
    for (const id of Object.keys(m.CHAPTERS)) if (!stories[id]) stories[id] = server.itemSteps4(id);
    const PLACE = /広場|乗り場|宿|台所|売店|市場|料理通り|展望|レシピ屋|編集所|ペットの家|採集|印のところ|印の所|島で|どこでも|ここを押す|メニュー|休む場所|コンロ|旅で持ち帰る/;
    const em = (t) => Math.round([...t].reduce((x, c) => x + (/[\x20-\x7e]/.test(c) ? 0.6 : 1), 0) * 10) / 10;
    let n = 0;
    for (const [ch, steps] of Object.entries(stories)) {
      for (const step of steps) {
        n += 1;
        const st = { chapter: ch, step, until: NOW + 60_000 };
        if (step.startsWith("own:")) st.needs = server.needsOf4({ bag: { "m:flour": 1 } }, step) ?? undefined;
        const s = m.stepOf(step);
        const act = s ? m.actOf(st) ?? "" : "";
        const hint = s ? m.hintOf(st, { name, now: NOW, done: ["c5g"] }) ?? "" : "";
        if (!act) {
          ok("table", false, `${ch} ${step}: 帯の字が無い`);
          continue;
        }
        ok("table", PLACE.test(`${act} ${hint}`), `${ch} ${step}: どこでするかが無い（${act}／${hint}）`);
        /* 品をそろえる（数と手に入れ方の並び）と、店の決めるボタンの名前をそのまま言う手順は、押すと全文を出す */
        if (s.kind !== "own" && !/の店に入る」/.test(hint)) ok("table", em(hint) <= m.HINT_EM, `${ch} ${step}: 補足が長く、幅 360 の1行に入らない（${em(hint)}字ぶん・${hint}）`);
        if (s.kind === "tap") ok("table", /回押す|を押す$/.test(hint), `${ch} ${step}: 押す回数が無い（${hint}）`);
        if (s.kind === "own") ok("table", /\d+\/\d+（/.test(hint), `${ch} ${step}: 品の数と手に入れ方が無い（${hint}）`);
      }
    }
    ok("table", n > 300, `数えた手順が ${n}（全部の物語の手順のはず）`);
    const bread = m.hintOf({ chapter: "recipe:hottarakashi-bread", step: "own:flour:2", until: null, needs: [{ food: "flour", n: 2, have: 0, at: ["store", "pick"] }] }, { name, now: NOW });
    ok("table", bread === "小麦 0/2（売店で買う・拾う）", `パンの小麦の補足が「${bread}」`);
    /* 旅でしか採れない食材は市場も添え、まだ行けない街なら市場を先に、行けるようになるレベルを言う */
    const ownHint = (need) => m.hintOf({ chapter: "recipe:okonomiyaki", step: "own:recipe:okonomiyaki", until: null, needs: [{ food: "cabbage", n: 2, have: 0, at: ["trip"], city: "timisoara", ...need }] }, { name: () => "キャベツ", now: NOW, city: () => "ティミショアラ" });
    ok("table", ownHint({ level: 4 }) === "キャベツ 0/2（市場で買う・旅歩きのレベル4で行けるティミショアラへの旅で持ち帰る）", `まだ行けない街の食材の補足が「${ownHint({ level: 4 })}」`);
    ok("table", ownHint({ trip: "shelf" }) === "キャベツ 0/2（市場で買う・レシピ屋でティミショアラの行き先を買って、旅で持ち帰る）", `行き先をまだ買っていない街の食材の補足が「${ownHint({ trip: "shelf" })}」`);
    ok("table", ownHint({}) === "キャベツ 0/2（ティミショアラへの旅で持ち帰る・市場で買う）", `行ける街の食材の補足が「${ownHint({})}」`);
    /* 同じ手に入れ方は1つにまとめ、そろったものは言わない（足りないものが、並んだ字に埋もれた） */
    const many = m.hintOf({ chapter: "recipe:x", step: "own:recipe:x", until: null, needs: [{ food: "onion", n: 1, have: 1, at: ["shake"] }, { food: "tomato", n: 1, have: 0, at: ["store", "pick"] }, { food: "spice", n: 2, have: 1, at: ["store", "pick"] }] }, { name: (f) => f, now: NOW });
    ok("table", many === "tomato 0/1・spice 1/2（売店で買う・拾う）", `足りない材料の補足が「${many}」`);
    ok("table", m.actOf({ chapter: "c7", step: "go:store", until: null }) === "売店に入る", "「売店に寄る」のまま（着いたあと何をするかが読めない）");
    /* 帯を採集・満腹・名所・旅の案内に替えたときの補足（#1934。第4話の料理の課題の「あまいものを拾う 2/10」に補足が無かった） */
    const lh = m.leadHint({ food: "honey", verb: "pick", need: "honey", any: false }, { short: [["honey", 1]] }, name);
    ok("table", /印の所/.test(lh) && /あと1つ/.test(lh) && /拾/.test(lh), `採集の案内の帯の補足が「${lh}」（どこで・いくつが無い）`);
    const la = m.leadHint({ food: "tomato", verb: "pick", need: "honey", any: true }, { short: [["flour", 1], ["honey", 2]] }, name);
    ok("table", /あまいものあと2つ/.test(la) && /印/.test(la), `別の実りを指す帯の補足が「${la}」`);
    ok("table", lh.length <= 14 && la.length <= 18, `採集の案内の帯の補足が長く、スマホ縦の1行で切れる（${lh.length}字・${la.length}字）`);
    ok("table", PLACE.test(m.FULL_HINT) && PLACE.test(`${m.TRIP_BAND} ${m.TRIP_HINT}`) && [m.FULL_HINT, m.TRIP_HINT, m.VEIL_HINT].every((x) => em(x) <= m.HINT_EM) && /「布を外す」を押す/.test(m.VEIL_HINT), "満腹・旅・名所の案内の帯の補足に、どこでが無い");
  }

  /* 6. book */
  {
    const b = stripComments(text["HobbyBook4.tsx"]);
    ok("book", b.includes('<BoughtList4 rows={bought} label="準備中" />') && b.includes("const bought = boughtRows4(v, BOUGHT_OF4[h], now4(), onIsland);"), "図鑑に、買って受け取る前の中身の行が無い");
    const h = stripComments(text["Hobby4.tsx"]);
    ok("book", h.includes("onIsland={close}") && /run: \(\) => \{\s*writeFollow\(b\.story\);\s*toIsland\(\);/.test(stripComments(text["bought4.tsx"])), "図鑑の「物語を見る」が、追う物語にして島に戻らない");
    const r = stripComments(text["RecipeShop4.tsx"]);
    ok("book", r.includes("<BoughtList4 key={s.kind} rows={boughtRows(s.kind)} label={`${s.title}（準備中）`} />") && ["recipe", "trip", "dish"].every((k) => r.includes(`${k}: boughtRows4(view, "${k}", now, onBack)`)) && r.includes("onClick={gotRow.go.run}"), "レシピ屋の準備中の行に「物語を見る」が無い");
    const f = stripComments(text["facility4.tsx"]);
    ok("book", /onStory && r\.story \?[^]*?onClick=\{\(\) => onStory\(r\.story!\)\}>\s*物語を見る/.test(f), "準備中の行の部品が「物語を見る」を描かない");
  }

  /* 7. wired */
  {
    const i = stripComments(text["Isle4.tsx"]);
    ok("wired", i.includes("const story = withNames(withLack(withFollow(view0?.story, follow), view0, now4(), seenAt), view0);") && i.includes("const follow = useFollow();"), "島の画面が、追う物語を口の欄に足さない");
    const l = stripComments(text["Layer4.tsx"]);
    const ld = stripComments(text["lead.ts"]);
    ok("wired", l.includes('if (choices.length > 1) return open({ kind: "follow" })'), "帯を押しても、追う物語の一覧が出ない");
    ok("wired", l.includes("const entered = story && board !== null ? enteredGo(story, board) : null;"), "建物に入っても、歩く手順を送らない");
    ok("wired", l.includes("const ownSt = story && near && may.story && !shown ? ownReady(story) : null;"), "品がそろっても、品をそろえる手順を送らない");
    ok("wired", l.includes('{band.sub ? <small className="st4-band-h">{bandOpen !== bandKeyNow && band.sub === LANDMARK_WAIT ? LANDMARK_WAIT.split("（")[0] : band.sub}</small> : null}'), "帯に補足が出ない");
    const honey = ledOf(m, midStory(), { gather: { have: { honey: 0 }, points: [{ kind: "shake", spot: 0, food: "honey", verb: "shake" }], canShake: true }, cook: { stoves: 1, row: [{ play: null }], recipes: [{ id: "x", can: 0, got: 0, uses: { honey: 1 } }] } });
    ok("wired", honey.at.kind === "gather" && honey.sub !== null, `採集の案内に替えた帯に、補足が出ない（${JSON.stringify(honey)}）`);
    ok("wired", l.includes("followChoices(story, bandSt).map((c) => (c.id === bandSt.chapter ? { ...c, act: led.title } : c))") && l.includes("if (c.id === bandSt?.chapter) return led.sub;"), "帯を案内に替えたのに、一覧の行が台本の字・補足のまま（帯と食い違う）");
    ok("wired", /if \(!redraws4\(was, routing\) \|\| !routed\.current \|\| !aimRef\.current\) return;\s*setRouteN\(\(n\) => n \+ 1\);/.test(l) && i.includes(": routing4(route, !!route?.byMenu),"), "行き方で引いた別の道が着いて消えても、帯の印を引き直さない");
  }

  /* 8. press */
  {
    const l = stripComments(text["Layer4.tsx"]);
    const ld = stripComments(text["lead.ts"]);
    ok("press", !m.ANYWHERE.includes("下のボタン") && m.ANYWHERE.includes("ここを押す"), `どこでもできる手順の補足が「${m.ANYWHERE}」（帯を押せば始まることを言うはず）`);
    const stories = { ...m.CHAPTER_STEPS };
    for (const id of Object.keys(m.CHAPTERS)) if (!stories[id]) stories[id] = server.itemSteps4(id);
    const reward = Object.entries(stories).flatMap(([ch, ss]) => ss.filter((x) => m.stepOf(x)?.kind === "reward").map((step) => ({ chapter: ch, step, until: null })))[0];
    const memory = Object.entries(stories).flatMap(([ch, ss]) => ss.filter((x) => m.stepOf(x)?.kind === "memory").map((step) => ({ chapter: ch, step, until: null })))[0];
    const talk = Object.entries(stories).flatMap(([ch, ss]) => ss.filter((x) => m.stepOf(x)?.kind === "talk").map((step) => ({ chapter: ch, step, until: null })))[0];
    const wait = Object.entries(stories).flatMap(([ch, ss]) => ss.filter((x) => m.stepOf(x)?.kind === "wait").map((step) => ({ chapter: ch, step })))[0];
    ok("press", m.hintOf(reward, { name, now: NOW }) === `${m.ANYWHERE}受け取れます` && m.hintOf(memory, { name, now: NOW }) === `${m.ANYWHERE}思い出がひらきます`, `受け取る手順の補足が「${m.hintOf(reward, { name, now: NOW })}」`);
    ok("press", m.hintOf(reward, { name, now: NOW, book: true }) === m.ANYWHERE_BOOK, "図鑑の準備中の行で、受け取る手順の補足が「ここを押すと」のまま（図鑑の行は押しても始まらない）");
    const starts = (st, now = NOW) => ledOf({ leadOf4: (v, h) => m.leadOf4(v, h, now) }, { chapter: "c9", ready: false, level: null, step: null, done: [], items: [], open: [st] }).at.kind === "here";
    ok("press", starts(reward, NOW) && starts(memory, NOW), "受け取る・思い出の手順を、帯を押して始められない");
    ok("press", !starts(talk, NOW) && !starts({ chapter: "c3", step: "open:book", until: null }, NOW), "話す・画面を開く手順を、帯を押して始める（話すは相手のそば、開くは補足の全文を出すはず）");
    ok("press", wait && !starts({ ...wait, until: NOW + 60_000 }, NOW) && starts({ ...wait, until: NOW - 1 }, NOW), "待つ手順を、待ち終える前に帯から始める・待ち終えても始められない");
    ok("press", l.includes('if (led.at.kind === "here") return begin({ kind: "step", st: led.step });'), "帯を押しても、どこでもできる手順が始まらない");
    ok("press", l.includes('if (l?.step?.chapter === id && l.at.kind === "here") return begin({ kind: "step", st: l.step });'), "一覧の行を押しても、どこでもできる手順が始まらない");
    /* 補足が「ここを押すと」と言わない手順（品の数を言う品をそろえる・画面を開く）は、押すと補足の全文を出す（帯の補足が切れても読める） */
    const own = { chapter: "recipe:hottarakashi-bread", step: "own:flour:2", until: null };
    ok("press", !starts({ ...own, needs: [{ food: "flour", n: 2, have: 0, at: ["store", "pick"] }] }) && starts(own), "補足が品の数を言う手順でも帯を押すと始まり、切れた補足の全文が読めない");
  }

  /* 9. landmark */
  {
    const l = stripComments(text["Layer4.tsx"]);
    const ld = stripComments(text["lead.ts"]);
    const c5p = { chapter: "c5p", ready: true, level: null, step: { chapter: "c5p", step: "k77:media1", until: null }, done: ["c1", "c2", "c3", "c4"], items: [], open: [{ chapter: "c5p", step: "k77:media1", until: null }] };
    ok("landmark", m.landmarkWait(c5p, { ready: false, pool: 0, veils: [] }) === true, "名所が建っていない島で撮る手順なのに、待ちを言わない");
    ok("landmark", m.landmarkWait(c5p, { ready: true, pool: 1, veils: [] }) === false, "名所が建っている島で、待ちを言う");
    ok("landmark", m.landmarkWait(midStory(), { ready: false }) === false, "撮る手順でないのに、名所の待ちを言う");
    ok("landmark", /名所を建てています/.test(m.LANDMARK_WAIT) && /建つと撮れます/.test(m.LANDMARK_WAIT) && /島クエスト/.test(m.LANDMARK_WAIT), `待ちの補足が「${m.LANDMARK_WAIT}」（なぜ進まないか・どこで進みを見るか）`);
    ok("landmark", [...m.LANDMARK_WAIT.split("（")[0]].length <= 19, `待ちの補足の頭「${m.LANDMARK_WAIT.split("（")[0]}」が、帯の1行に入らない`);
    const lm = ledOf(m, c5p, { photo: { ready: false, pool: 0, veils: [] } });
    ok("landmark", lm.title === m.LANDMARK_WAIT_BAND && lm.sub === m.LANDMARK_WAIT, `名所の待ちを、帯の字と補足に出さない（「${lm.title}」「${lm.sub}」）`);
    /* 建てている名所があれば、進みの割合がいちばん大きいものの名前で言う（V-G02-6） */
    const lm2 = ledOf(m, c5p, { photo: { ready: false, pool: 0, veils: [] }, coop: { plots: [null, { id: "bad" }, { id: "canyon-boathouse", name: "あ", have: 1, need: 9, likes: [], shot: null }, { id: "white-stairs", name: "い", have: 2, need: 3, likes: [], shot: null }] } });
    ok("landmark", m.landmarkBand("行列の食堂") === "行列の食堂の完成を待つ" && m.landmarkBand(null) === m.LANDMARK_WAIT_BAND && lm2.title === m.landmarkBand(m.shortName4(m.nameOfKey4("l:white-stairs"))), `名所の待ちを、建てている名所の名前で言わない（「${lm2.title}」）`);
    ok("landmark", lm.at.kind === "wait" && m.leadWay4(lm.at) === null && m.goOf4(lm.at) === null && l.includes("led.step ? leadWay4(led.at) : null"), "名所の待ちのあいだも、印・「いまやること」が展望台を指す（行っても撮れない）");
    /* 布をかぶった名所の立つ点に着いたら、隣の予定地を向いていても「布を外す」が決めるボタンに出る（第5話〈名所写真家〉。2026-12-22） */
    ok("landmark", stripComments(text["Isle4.tsx"]).includes("if (led.at.kind === \"plot\" && Math.hypot(pos.x - led.at.at[0], (pos.y - led.at.at[1]) * 1.4) < VEIL_NEAR) return `plot:${led.at.plot}`;"), "布をかぶった名所の前に着いても、隣の予定地の「予定地を見る」が決めるボタンを取る");
    /* **全部の区画で**、印の所に着けば「布を外す」が出る: 帯・印の先（`veilLead`）がその区画の立つ点で、立つ点が歩ける所に在り、
       足あとの止まる近さ（48）が「着いた」とみる近さ（64 × 1.4）の内で、島の開きの口がどの様子でも（読めない・古い・新しい）布と読む */
    const geo = LAYOUT.makeGeo(DISTRICT.ISLAND4);
    const sites = DISTRICT.ISLAND4.plotSites;
    ok("landmark", sites.length >= 23, `予定地が ${sites.length} 区画しか無い`);
    for (const p of sites) {
      const lead = m.veilLead(c5p, { ready: true, pool: 0, veils: [{ id: p.id, state: "veil" }] });
      ok("landmark", lead?.kind === "veil" && lead.id === p.id && lead.at[0] === p.stand[0] && lead.at[1] === p.stand[1], `布をかぶった ${p.id} を、帯・印が指さない`);
      geo.setOpen({ [p.id]: true });
      let near = Infinity;
      for (let dx = -48; dx <= 48; dx += 4) for (let dy = -36; dy <= 36; dy += 4) if (geo.walkable(p.stand[0] + dx, p.stand[1] + dy)) near = Math.min(near, Math.hypot(dx, dy * 1.4));
      ok("landmark", near < 48, `${p.id} の立つ点のそばに、足あとの止まる近さまで歩ける所が無い`);
      const veils = new Map([[p.id, "veil"]]);
      for (const open of [null, {}, { "stove-2": 1 }, { [p.id]: 1 }]) ok("landmark", m.plot4(p.id, open, veils) === "veil", `${p.id} の布を、島の開きが ${JSON.stringify(open)} のとき「${m.plot4(p.id, open, veils)}」と読む（「布を外す」が出ない）`);
      ok("landmark", m.plot4(p.id, null, new Map()) === "site" && m.plot4(p.id, { [p.id]: 1 }, new Map()) === "built" && m.plot4(p.id, null, new Map([[p.id, "story"]])) === "story", `${p.id} の予定地・建った名所・物語の途中を取り違える`);
    }
    const isle = stripComments(text["Isle4.tsx"]);
    const near = (at, n = "ツリー") => [m.PLOT_DO4[at].near.act(n), m.PLOT_DO4[at].near.then].join("→");
    ok("landmark", near("site") === "ツリーの工事を見る→quest" && near("site", "あ".repeat(12)) === `${"あ".repeat(12)}を見る→quest` && near("veil") === "布を外す→unveil" && near("built") === "ツリーを見る→landmark" && isle.includes("      const at = plot4(pl.id, island?.open, veils);\n      const name = shortName4(nameOfKey4(`l:${pl.id}`));\n      return { label: PLOT_DO4[at].near.act(name), run,"), "決めるボタンの字が、予定地の様子（`plot4`）を見ない");
    ok("landmark", isle.includes("const to = PLOT_DO4[plot4(plot, island?.open, veils)][zoom];") && isle.includes("landmark.unveil"), "「布を外す」を押したときの動きが、字と別の決まりを見る");
    ok("landmark", /待つ/.test(m.LANDMARK_WAIT_BAND) && !/撮る/.test(m.LANDMARK_WAIT_BAND), `待ちの帯が「${m.LANDMARK_WAIT_BAND}」`);
  }

  /* 10. home */
  {
    const i = stripComments(text["Isle4.tsx"]);
    const trips = [{ ready: false, endsAt: NOW - 1 }, { ready: true, endsAt: NOW + 60_000 }, { ready: false, endsAt: NOW + 60_000 }];
    ok("home", m.dueCount4({ travel: { trips } }, NOW).trip === 2, `届いた旅の荷物を ${m.dueCount4({ travel: { trips } }, NOW).trip} と数える（届く時刻を過ぎた旅と ready の旅の2つのはず）`);
    ok("home", /受け取/.test(m.DUE4.trip.act) && /乗り場/.test(m.DUE4.trip.act) && /荷物が届/.test(m.DUE4.trip.line) && /乗り場で受け取れます/.test(m.DUE4.trip.line), "届いた荷物の字が、どこで何をするかを言わない");
    ok("home", i.includes('const got = dueAct4(id, due);\n    if (got) return { label: got, run: () => (askClaim4(id, due), run()), tone: "main" };'), "届いた荷物があっても、乗り場の前のボタンが「旅に出る」のまま");
    ok("home", i.includes("const text = dueLine4(news, !greeted.current);"), "荷物が届いても、島で知らせない");
  }
  return bad;
}

function show(bad) {
  for (const l of LEGS) for (const why of bad[l]) console.log(`✕  ${l}: ${why}`);
}

const clean = check(await build(null), TEXT_SRC);
const want = process.env.BREAK;
if (want) {
  const ctl = CONTROLS.find((c) => c[0] === want);
  if (!ctl) throw new Error(`対照 ${want} が無い`);
  const text = Object.fromEntries(Object.entries(TEXT_SRC).map(([k, v]) => [k, variant(v, ctl, k)]));
  const b = check(await build(ctl), text);
  show(b);
  process.exit(LEGS.some((l) => b[l].length) ? 1 : 0);
}
show(clean);
let bad = LEGS.filter((l) => clean[l].length).length;
for (const ctl of CONTROLS) {
  const text = Object.fromEntries(Object.entries(TEXT_SRC).map(([k, v]) => [k, variant(v, ctl, k)]));
  const b = check(await build(ctl), text);
  const fell = LEGS.filter((l) => b[l].length);
  const good = fell.length === 1 && fell[0] === ctl[1];
  console.log(`[対照] BREAK=${ctl[0]} → ${good ? "○" : "✕"} ${good ? `${ctl[1]} だけが落ちる` : `落ちた足: ${fell.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
  if (!good) bad += 1;
}
console.log(`足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${bad}`);
console.log("追う物語は、左上の札と図鑑から選べ、どの手順も帯の字と補足で、どこで・何を・いくつが読める。どこでもできる手順は帯を押せば始まる");
process.exit(bad ? 1 : 0);
