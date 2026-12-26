/**
 * **頼みは、いつも対象の名前と絵で言う。**（決定の記録 0126 の検査 QA-10・QA-12。`docs/island-game-v4.md` V-G02-6・V-F01-1、
 * `docs/island-game-v4-screens.md` VU-28〜VU-31-1、物語の仕様 VS-12-1）
 *
 *     node site/selftest/gamev4_named_selftest.mjs
 *     BREAK=word node site/selftest/gamev4_named_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## なぜ要るか（オーナー 2026-12-23「デイリーのクエストの内容が、料理を作るとか名所の写真を撮るとかみたいな感じで、全部抽象的」）
 *
 * 「料理を作る」という字は、デイリー・物語の帯・遊び方・空の棚に、別々に書いてあった。1か所を直しても、ほかの画面が前の
 * 言い方のまま残る。ここは、**本物のサーバー（`serve4`）が返すくらしを、本物の画面に描かせて**、頼みの全部に名前と絵が在るかを見る。
 *
 * ## 足
 *
 *  1. gen      名前の写し（`names4.gen.ts`）がサーバーの表と同じ（`functions/tools/v4names.mjs --check`）
 *  2. names    全部の種類 × 全部の対象で、頼みの文に対象の名前が入り、絵のファイルが在る
 *  3. words    画面・物語・遊び方の字に、種類だけの頼み（「料理を作る」「名所を撮る」…）が無い。許す所は `ALLOW` の表に理由つき。
 *              使われていない行が表に残っていても落ちる
 *  4. single   対象の名前を引く所は `name4.ts` だけ（ほかの画面が、図鑑や一覧を自分で引かない）
 *  5. band     物語の遊びの手順の帯が、どれも対象の名前で言え、幅 360 の2行（28字ぶん）に入る
 *  6. screens  始めたばかり・途中・全部開いた・ペットのいない・名所の無い人の、デイリー・島クエスト・島民レベル・持ち物が、
 *              種類だけの頼みを出さず、依頼と建設中の名所に絵と名前が在る
 *  7. gap      画面とサーバーの版がずれているあいだ（別々に配る）: 前の口の答えでも、同じ画面がどれも落ちず、空にならない。
 *              前の画面が読む欄を、いまの口が返し続けている
 *  8. seen     名所の進みは、見せた値より戻らず、建つ数を超えない（`quest4.ts`）
 *  9. pick     行き先・編集の素材を選ぶ所で、効く名所と依頼の品に印が付く（`pickOf4`。達成した依頼・前の口では付かない）
 * 10. route    依頼の「行き方」が、全部の種類 × 全部の対象・全部の店の扉で、島の行き先に解ける。材料の足りない料理の依頼は、
 *              材料の所へ引き、カードと台所がその材料を言う（押せない「材料が足りません」で止めない）。引けない行き先は落とす
 * 11. choose   品を選ぶ所の全部（`CHOOSERS` の表）を本物の部品で描き、依頼の品に印が付き、その品を選んだ形で開く。依頼の種類に、
 *              選ぶ所の行か「選ぶ所が無い」理由のどちらかが必ずある
 * 12. ways     名所の板と施設の板: 効くものを全部、することの文（「アヒージョを作る」）で言える。施設は例を3つまでにして、
 *              ほかでも進むことを言う。まだ何もできない人に、1品だけを例に出さない。島民レベルから名所の板へ行ける
 * 13. figs     遊び方の図（デイリー依頼・島クエスト・島民レベル）が、いまの言い方で撮ってある（`play_figs.said.json`）
 *
 * 0=通った / 1=落ちた / 2=見張れない
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { transpile } from "./tscache.mjs";

process.removeAllListeners("warning");
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SITE, "..");
const V4 = join(SITE, "components", "game", "v4");
const FN = join(ROOT, "functions", "src", "game", "v4");
const PUBLIC = join(SITE, "public");
const req = createRequire(join(SITE, "package.json"));
const stop = (why) => {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
};
let ts, React, server, TOUR, G;
try {
  ts = req("typescript");
  React = req("react");
  server = req("react-dom/server");
  TOUR = await import("../../tools/sprites/game_tour.mjs");
  G = await TOUR.loadGame();
} catch (e) {
  stop(`読めない（${e.message}）`);
}

/* ---------------------------------------------------------------- 組み立て */

/** TS・TSX をその場で組み立てて読む（`hobby_tidy_selftest.mjs` と同じ形）。`edit` は対照の書き換え */
function world(edit = {}) {
  const cache = new Map();
  const portal = { ...req("react-dom"), createPortal: (x) => x };
  const find = (base) => ["", ".ts", ".tsx", ".js", "/index.ts", "/index.tsx"].map((e) => base + e).find((p) => existsSync(p) && /\.\w+$/.test(p));
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    if (file.endsWith(".json")) return (mod.exports = JSON.parse(readFileSync(file, "utf8")));
    const out = transpile(ts, textOf(file, edit), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
    const r = (id) => {
      if (id.endsWith(".css")) return {};
      if (id === "react-dom") return portal;
      const base = id.startsWith("@/") ? join(SITE, id.slice(2)) : id.startsWith(".") ? resolve(dirname(file), id) : null;
      if (!base) return req(id);
      const p = find(base);
      if (!p) throw new Error(`${file} が読む ${id} が見つからない`);
      return load(p);
    };
    new Function("require", "module", "exports", out)(r, mod, mod.exports);
    return mod.exports;
  };
  return load;
}
/** ファイルの字（対照の書き換えを当てたもの） */
function textOf(file, edit) {
  let src = readFileSync(file, "utf8");
  for (const [from, to] of edit[file] ?? []) {
    if (src.split(from).length !== 2) stop(`対照の当て先が1つでない（${relative(ROOT, file)}）: ${from.slice(0, 60)}`);
    src = src.replace(from, () => to);
  }
  return src;
}
globalThis.document = { body: {} };
/** 遊び方の図に写っている字の控え（`tools/sprites/play_figs.mjs`）と、名所の名前（同じ図の見出し） */
const FIGS_SAID = join(ROOT, "tools", "sprites", "play_figs.said.json");
const PLOT_NAMES = new Set(world()(join(SITE, "content", "game.ts")).PLOTS.map((p) => p.name));

/* ---------------------------------------------------------------- 種類だけの言い方 */

/** 対象の名前が無いまま、することだけを言う形（「スフラキを食べる」は当たらない） */
const BARE = [
  /(?<!の)料理を(?:\d+皿)?(?:作|食べ|ふるま)/, /名所を(?:\d+枚)?撮/, /(?<!の)写真を(?:\d+枚)?撮/, /(?<!の)動画を(?:\d+本)?(?:撮|仕上)/, /食材を(?:\d+[つこ本])?(?:拾|採|集|掘)/,
  /お店で(?:何か)?食べ/, /(?<!へ)旅に(?:出|行)/, /品を売/, /(?<!の)素材を(?:入れ|売)/, /ペット(?:のお?世話|をなで)/, /(?<!の)木を(?:揺|ゆ)/, /土を掘/,
  /(?:^|、)レシピを受け取/, /(?:^|、)材料をそろえ/, /旅の荷物を受け取/, /趣味を1回/, /名所の布/,
];
const bareIn = (t) => BARE.map((re) => re.exec(t)?.[0]).find(Boolean) ?? null;

/** 読まないファイル（理由つき）。頼みの字を持たないものだけ */
const SKIP = {
  "quizStock.ts": "クイズの問いと手がかり（配信で起きたことの文。頼みではない）",
  "rules4.ts": "ゲームの仕様のページの章立て（運営が決まりを引く表。遊ぶ人への頼みではない。V-X04-1）",
  "rulesPage4.ts": "ゲームの仕様のページの表の見出しと注（同上）",
  "story/moments.data.ts": "一歩ごとの思い出の記録（あやとが実際にしたことの文。頼みではない）",
};
/** 種類だけの言い方を許す所。[ファイル, その字, 理由]。**足すときは理由を書く。使われなくなった行は消す** */
const HOWTO = "遊び方の説明（どの対象でも同じに働く仕組みの文。1つに名指しすると嘘になる）";
/** 付箋で仕上がるのは入れてある素材の全部で、1つに名指しすると「それだけが仕上がる」と読める（V-A06-6。オーナーの言葉「先に素材を入れてね」） */
const ANY_MEDIA = "どの素材でも同じ。入れる素材は、すぐ下のボタンが、持っている分を絵と名前の並びで選んだ形にする";
const ALLOW = [
  ["play4.ts", "木を揺すると、", HOWTO],
  ["play4.ts", "右下に木を揺するボタン", "図の説明（撮った画の写っている物の名前）"],
  ["play4.ts", "お店で食べる料理が", "レシピ屋に並ぶ品の種類の名前"],
  ["play4.ts", "木を揺すったり", HOWTO],
  ["play4.ts", "土を掘ったりすると、", HOWTO],
  ["play4.ts", "料理を食べるか、", HOWTO],
  ["play4.ts", "素材を入れたら、", HOWTO],
  ["screens/place/Fusen4.tsx", "先に、素材を入れてね", ANY_MEDIA],
  ["screens/place/Fusen4.tsx", "素材を入れてからもう1枚貼ると", ANY_MEDIA],
  ["screens/place/Fusen4.tsx", "素材を入れてから貼ると", ANY_MEDIA],
  ["screens/place/RecipeShop4.tsx", "〈名〉から旅に出られるよ", "買った行き先の使い道。行き先の名前と絵は、同じ行の頭に出ている"],
  ["screens/place/Station4.tsx", "荷物が届いたら、次の旅に出られます", "旅の枠が空くのを待つあいだの状態。行き先は、上の一覧から選ぶ"],
  ["screens/place/Station4.tsx", "旅に出られます", "空いている旅の枠の状態。行き先は、下の一覧から選ぶ"],
  ["why4.ts", "受け取ってから、次の旅に出てね", "枠がいっぱいのときの断り。行き先は選んだあと"],
  ["signs4.ts", "〈名〉から旅に出る", "乗り場の札（その場所で何ができるか）。行き先は中で選ぶ"],
  ["story/items.ts", "材料をそろえる", "台本の無い物語の受け皿。台本の足りない物語は0本（`story_script_selftest.mjs` の items の足）なので、画面には出ない"],
  ["play4.ts", "写真を撮ると、", HOWTO],
  ["world/cook/Choose4.tsx", "食材を採りに行く", "足りない食材が島に出ていないとき。どれを採っても次の実りが出るので、1つに名指しすると嘘になる。足りない食材の名前と数は、すぐ上の列と1行が言う"],
  ["world/gourmet/Meal.tsx", "写真を撮る", "席に着いて、目の前の料理を撮るボタン。どの料理かは、目の前に在る"],
  ["world/photo/play.ts", "名所写真家を始めると、ここから名所を撮れます。", "塔がまだ使えないわけ（趣味の始め方）。頼みではない"],
  ["story/script.ts", "まずは近くの街まで、旅に出てごらん", "タカシおじさんの台詞。頼みは、すぐ下の帯が「ティラナへ旅に出る」と名前で言う"],
  ["story/script.ts", "まず旅に出んとな", "第9話のタカシおじさんの台詞。頼みは、すぐ下の帯が「乗り場から、ティラナへ旅に出る」と名前で言う"],
  ["story/script.ts", "ペットのお世話に慣れてきたね", "趣味の先生の祝いの台詞（すんだことを言う。頼みではない）"],
];

/** 字の並び（文字列・字の入ったテンプレート・JSX の字）を、TS の木から拾う。コメントは入らない */
function stringsOf(file, edit) {
  const out = [];
  const src = ts.createSourceFile(file, textOf(file, edit), ts.ScriptTarget.ES2022, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const line = (n) => src.getLineAndCharacterOfPosition(n.getStart()).line + 1;
  const walk = (n) => {
    /* 名前の無い言い方の、ただ1つの置き場（前の口につないだあいだだけ使う。消す条件は `say4.ts`） */
    if (ts.isVariableDeclaration(n) && n.name.getText(src) === "BARE4" && file === join(V4, "say4.ts")) return;
    if (ts.isStringLiteralLike(n) || ts.isJsxText(n)) out.push({ text: n.text.trim(), line: line(n) });
    /* 差し込みの前後は、名前の入る所を「〈名〉」にしてつなぐ（`${name}へ旅に出る` を、種類だけと読まない） */
    if (ts.isTemplateExpression(n)) out.push({ text: n.head.text + n.templateSpans.map((s) => `〈名〉${s.literal.text}`).join(""), line: line(n) });
    ts.forEachChild(n, walk);
  };
  walk(src);
  return out;
}
const filesOf = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? filesOf(p) : /\.tsx?$/.test(n) ? [p] : [];
});
const SCREENS = filesOf(V4).filter((p) => !/Bench\.tsx$|\.gen\.ts$/.test(p));

/* ---------------------------------------------------------------- 本物のくらし */

/*
 * 時計は1つの日に止める。デイリー依頼の中身は日で変わるので、止めないと、対照で落とした街（ソフィア）が
 * その日の依頼に当たった日だけ、狙っていない足まで落ちて赤になる（2026-12-27 に起きた）
 */
const DAY = Date.parse("2026-12-26T12:00:00+09:00");
Date.now = () => DAY;

const stateOf = (id) => TOUR.STATES.find((s) => s.id === id) ?? stop(`状態 ${id} が game_tour.mjs に無い`);
/** 見る人（オーナーの言う5つの状態に、通しの道具の状態を当てる） */
const PEOPLE = [
  ["始めたばかり", "q-new"], ["途中", "q-mid"], ["全部開いた", "q-all"], ["ペットのいない人", "q-nopet"], ["名所の無い人", "q-nolm"],
];
const LIVES = [];
for (const [label, id] of PEOPLE) {
  const s = await TOUR.makeServer(G, stateOf(id));
  const [code, a] = await s.answer("GET", "/game/v4/me", null);
  if (code !== 200 || !a.me) stop(`${label} のくらしが読めない（${code}）`);
  LIVES.push({ label, me: a.me });
}
const copy = (x) => JSON.parse(JSON.stringify(x));
/**
 * 食べかけの席を残した人のくらしを、本物の口で作る（店に入り、1問だけ答えて席を立つ）。`席を立つ` はその場の答え、
 * `開き直す` は読み直した答え。どちらも、席の並びにその店は出ない（空いた席だけを探して、閉まった店へ連れて行った。2026-12-25）
 */
const LEFT = await (async () => {
  const s = await TOUR.makeServer(G, stateOf("q-all"));
  /* 入れる店が、その通りの代表の扉でない所に現れるまで待つ（代表の扉へ引く間違いと、答えが同じにならない） */
  const { EATS4, SHOPS4, CARTS4 } = world()(join(V4, "district.ts"));
  const front = (x) => EATS4.find((e) => e.street === x.street)?.doors[0].id === [...SHOPS4, ...CARTS4].find((p) => p.at === x.at)?.spot;
  let shop = null;
  for (let min = 0; min < 360 && !shop; min += 2) {
    s.advance(min ? 120_000 : 0);
    const { gourmet } = (await s.answer("GET", "/game/v4/me", null))[1].me;
    shop = gourmet.shops.find((x) => x.own && !x.ate && x.openAt <= s.now() && x.closeAt > s.now() && !front(x)) ?? null;
  }
  if (!shop) stop("6時間待っても、代表の扉でない所に、入れる店が現れない");
  const [, sat] = await s.answer("POST", "/game/v4/act", { type: "gourmet.enter", op: "leftseat-op-0001", street: shop.street, eat: shop.id });
  if (!sat.me?.gourmet?.play) stop(`席に着けない（${sat.why}）`);
  const [, up] = await s.answer("POST", "/game/v4/act", { type: "gourmet.answer", op: "leftseat-op-0002", i: 0, picked: [0] });
  const [, again] = await s.answer("GET", "/game/v4/me", null);
  if (!up.ok || up.me.gourmet.play?.steps.length !== 1 || !again.me.gourmet.play) stop(`食べかけの席を作れない（${up.why}）`);
  return { at: shop.at, street: shop.street, dish: shop.dish.id, views: [["席を立って遠くへ行く", up.me], ["開き直す", again.me]] };
})();
/** 前の口の答え（この変更の前に返していなかった欄を落とす） */
function oldMouth(me) {
  const v = copy(me);
  delete v.asks;
  delete v.coop?.plots;
  /* 前の依頼は種類だけ（`target` は採集の動きだけ） */
  for (const t of v.daily?.tasks ?? []) {
    delete t.on;
    delete t.verb;
    delete t.care;
  }
  return v;
}

/* ---------------------------------------------------------------- 足 */

const IDS = ["travel", "cook", "gourmet", "photo", "pet"];
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]*>/g, "\n").split("\n").map((x) => x.trim()).filter(Boolean);

async function legs(edit = {}) {
  const load = world(edit);
  const out = {};
  const leg = (name, f) => {
    try {
      out[name] = f() ?? true;
    } catch (e) {
      out[name] = `落ちた: ${String(e.message).split("\n")[0]}`;
    }
  };
  const say = load(join(V4, "say4.ts"));
  const name4 = load(join(V4, "name4.ts"));
  const { withNames } = load(join(V4, "story", "named.ts"));
  const { withLack } = load(join(V4, "story", "now.ts"));
  const { withFollow } = load(join(V4, "story", "follow.ts"));
  const { STEPS } = load(join(V4, "story", "script.ts"));
  const { bandOf, actOf } = load(join(V4, "story", "aim.ts"));
  const { leadOf4 } = load(join(V4, "story", "lead4.ts"));
  const Daily4 = load(join(V4, "screens", "Daily4.tsx")).default;
  const Level4 = load(join(V4, "screens", "Level4.tsx")).default;
  const Bag4 = load(join(V4, "screens", "Bag4.tsx")).default;
  const Hobby = load(join(V4, "screens", "hobby", "Hobby4.tsx")).default;
  const { replyOf4 } = load(join(V4, "screens", "reply4.ts"));
  const quest4 = load(join(V4, "quest4.ts"));
  const none = async () => ({ ok: true });
  const api = { me: none, act: none };
  /** くらしを、島の画面と同じ順に整える */
  const lifeOf = (me) => ({ ...me, story: withNames(withLack(withFollow(me.story, null), me, Date.now(), {}), me) });
  /** 遊ぶ人が見る画面（名前 → 描いた HTML） */
  /* 名前の折れる所に入れた幅の無い切れ目（`wrapName4`）は、字の突き合わせでは読まない */
  const el = (c, p) => server.renderToStaticMarkup(React.createElement(c, p)).replaceAll("\u200b", "");
  const draw = (me) => {
    const view = lifeOf(me);
    const now = leadOf4(view, { pos: [0, 0], district: null, points: view.gather?.points ?? [] }, Date.now()).todo;
    const got = {
      デイリー依頼: el(Daily4, { view, onBack() {}, opened: none, onRoute() {} }),
      島民レベル: el(Level4, { view, at: null, onBack() {}, onNow() {}, now, opened: none }),
      持ち物: el(Bag4, { view, jewels: 0, busy: false, onClose() {}, send: none, onHold: null }),
    };
    for (const id of IDS) for (const tab of ["mastery", id === "pet" ? "care" : "quest"]) got[`${id} の ${tab}`] = el(Hobby, { view, id, tab, busy: false, send: none, api, close() {}, open() {} });
    return { view, now, got };
  };

  leg("gen", () => {
    try {
      execFileSync(process.execPath, [join(ROOT, "functions", "tools", "v4names.mjs"), "--check"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) {
      return String(e.stdout || e.stderr || e.message).trim();
    }
  });

  leg("names", () => {
    const fn = (f) => load(join(FN, f));
    const { CITIES4, CITY_FOODS4 } = fn("content4.ts");
    const { RECIPES4 } = fn("cook.ts");
    const { QUIZ_DISHES4 } = fn("quiz.gen.ts");
    const { PLOTS, PETS } = load(join(SITE, "content", "game.ts"));
    const ids = (rows) => rows.map((r) => r.id);
    const all = {
      pick: ids(PLOTS).length ? Object.keys(say.COUNT4).map((x) => `m:${x}`) : [], go: ids(CITIES4).map((x) => `t:${x}`), trip: ids(CITIES4).map((x) => `t:${x}`), home: ids(CITIES4).map((x) => `t:${x}`),
      cook: RECIPES4.map((r) => `d:${r.id ?? r.slug}`), dish: RECIPES4.map((r) => `d:${r.id ?? r.slug}`), dine: ids(QUIZ_DISHES4).map((x) => `o:${x}`), photo: ids(PLOTS).map((x) => `l:${x}`),
      edit: [...ids(QUIZ_DISHES4).map((x) => `o:${x}`), ...ids(PLOTS).map((x) => `l:${x}`)], sell: [...ids(QUIZ_DISHES4).map((x) => `v:${x}`), ...ids(PLOTS).map((x) => `f:${x}`), ...ids(CITY_FOODS4).map((x) => `m:${x}`)],
      pet: ids(PETS).map((x) => `p:${x}`),
    };
    for (const [a, b] of [["shake", "pick"], ["dig", "pick"], ["put", "edit"], ["take", "edit"], ["eat", "cook"], ["feed", "pet"], ["bath", "pet"], ["play", "pet"], ["trick", "pet"], ["walk", "pet"]]) all[a] = all[b];
    const lost = Object.keys(say.SAY4).filter((d) => !all[d]?.length);
    if (lost.length) return `対象の並びが無い種類: ${lost.join("・")}`;
    let n = 0;
    for (const [as, keys] of Object.entries(all)) {
      for (const on of keys) {
        const name = name4.nameOfKey4(on);
        const art = name4.artOfKey4(on);
        const text = name4.askText4({ type: "", on }, { as, n: 2 });
        if (!text?.includes(name)) return `${as} × ${on} の文「${text}」に、名前「${name}」が無い`;
        if (bareIn(text)) return `${as} × ${on} の文「${text}」が、種類だけの言い方`;
        if (!art || !(art.startsWith("data:") || existsSync(join(PUBLIC, art.split("?")[0])))) return `${on} の絵が無い（${art}）`;
        n += 1;
      }
    }
    if (n < 280) return `見た組が ${n} しか無い`;
  });

  leg("words", () => {
    const used = new Set();
    const bad = [];
    for (const f of [...SCREENS, join(SITE, "app", "play", "page.tsx")]) {
      const rel = relative(V4, f);
      if (SKIP[rel]) continue;
      for (const { text, line } of stringsOf(f, edit)) {
        const hit = bareIn(text);
        if (!hit) continue;
        const at = ALLOW.findIndex(([a, t]) => a === rel && text.includes(t));
        if (at >= 0) used.add(at);
        else bad.push(`${rel}:${line}「${text.slice(0, 60)}」`);
      }
    }
    if (bad.length) return `種類だけの頼みが ${bad.length} か所: ${bad.join(" / ")}`;
    const left = ALLOW.filter((_, i) => !used.has(i));
    if (left.length) return `許す表に、もう無い字が残っている: ${left.map((x) => `${x[0]}「${x[1]}」`).join("・")}`;
  });

  leg("single", () => {
    /* 図鑑の並び（名前と絵の正）から、1件を選んで `.name` を読む・名前の写しを読む */
    const LIST = /^(PLOTS|MATERIALS|PETS|RARE_ITEMS|APPS)$/;
    const bad = [];
    for (const f of filesOf(V4)) {
      const rel = relative(V4, f);
      if (rel === "name4.ts" || rel === "names4.gen.ts") continue;
      const src = ts.createSourceFile(f, textOf(f, edit), ts.ScriptTarget.ES2022, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      const walk = (n) => {
        if (ts.isPropertyAccessExpression(n) && n.name.text === "name" && ts.isCallExpression(n.expression)) {
          const c = n.expression.expression;
          const of = ts.isPropertyAccessExpression(c) && c.name.text === "find" && ts.isIdentifier(c.expression) ? c.expression.text : ts.isIdentifier(c) ? c.text : "";
          if (LIST.test(of) || of === "recipeBySlug") bad.push(`${rel} の ${of}`);
        }
        if (ts.isImportDeclaration(n) && /names4\.gen$/.test(n.moduleSpecifier.text ?? "")) bad.push(`${rel} の names4.gen`);
        ts.forEachChild(n, walk);
      };
      walk(src);
    }
    if (bad.length) return `対象の名前を、name4.ts を通さずに引いている: ${bad.join("・")}`;
  });

  leg("band", () => {
    const em = (t) => [...t].reduce((a, c) => a + (/[\x20-\x7e]/.test(c) ? 0.6 : 1), 0);
    const asks = Object.keys(STEPS).filter((id) => STEPS[id].kind === "guide" && typeof STEPS[id].act !== "string");
    if (asks.length < 15) return `対象を言う手順が ${asks.length} しか無い`;
    /** 名指しできた手順（どれか1人で言えればよい。持ち物が空の人は、先にすることを言う） */
    const named = new Set();
    for (const { label, me } of LIVES) {
      for (const id of asks) {
        const chapter = me.story?.step?.chapter ?? "c4";
        const st = { chapter, step: id, until: null };
        const story = withNames({ ...me.story, step: st, open: [st], lack: undefined }, me);
        const text = actOf(story.step);
        if (!text) return `${label}: ${id} の帯に字が無い`;
        if (em(text) > 28) return `${label}: ${id} の帯「${text}」が ${em(text)} 字ぶん`;
        if (story.step.on && !bareIn(text)) named.add(id);
        else if (story.step.on) return `${label}: ${id} の帯「${text}」が、種類だけの言い方`;
      }
      const v = lifeOf(me);
      if (v.story?.step && !bandOf(v.story)?.text) return `${label}: いまの帯に字が無い`;
    }
    const left = asks.filter((id) => !named.has(id));
    if (left.length) return `だれのくらしでも、対象の名前で言えない手順: ${left.join("・")}`;
  });

  leg("screens", () => {
    for (const { label, me } of LIVES) {
      const { view, now, got } = draw(me);
      for (const [where, html] of Object.entries(got)) {
        for (const t of plain(html)) if (bareIn(t) && !ALLOW.some(([, w]) => t.includes(w))) return `${label}の${where}に「${t}」`;
      }
      const day = got["デイリー依頼"];
      const tasks = view.daily?.tasks ?? [];
      if (!tasks.length) return `${label}: デイリー依頼が1件も無い`;
      for (const t of tasks) {
        if (!day.includes(`data-on="${t.on}"`)) return `${label}: 依頼 ${t.on} の絵がカードに無い`;
        const name = name4.nameOfKey4(t.on).replace(/（.*$/, "");
        if (!day.replace(/<[^>]*>/g, "").includes(name)) return `${label}: 依頼のカードに「${name}」が無い`;
      }
      const plots = me.coop?.plots ?? [];
      if (!plots.length) return `${label}: 建設中の名所が1軒も無い`;
      const q = got["photo の quest"];
      for (const p of plots) if (!q.includes(`data-plot="${p.id}"`) || !q.replace(/<[^>]*>/g, "").includes(p.name.replace(/（.*$/, ""))) return `${label}: 建設中の「${p.name}」が島クエストに無い`;
      if (!now.text || bareIn(now.text)) return `${label}: 「いまやること」が「${now.text}」`;
    }
    if (!LIVES.some(({ me }) => (me.coop?.plots ?? []).length > 1)) return "同時に進む名所が1軒しか無い";
  });

  leg("gap", () => {
    for (const { label, me } of LIVES) {
      /* いまの画面 × 前の口 */
      const { now, got } = draw(oldMouth(me));
      for (const [where, html] of Object.entries(got)) if (plain(html).join("").length < 20) return `前の口: ${label}の${where}が空`;
      if (!now.text) return `前の口: ${label}の「いまやること」が空`;
      const cards = (got["デイリー依頼"].match(/dl5-what/g) ?? []).length;
      if (cards < (me.daily?.tasks ?? []).length) return `前の口: ${label}のデイリー依頼のカードが ${cards} 枚しか無い`;
      replyOf4(oldMouth(me), oldMouth(me), { coins: 4 });
      replyOf4(me, me, { quest: "x" });
      /* 前の画面 × いまの口（前の画面が必ず読む欄） */
      const row = (me.coop?.rows ?? []).find((r) => r.kind === "landmark");
      if (row?.next !== null && (!row?.plot?.id || !row.plot.name || typeof row.have !== "number" || typeof row.need !== "number")) return `前の画面: ${label}の名所の行に、1軒ぶんの欄（plot・have・need）が無い`;
      for (const t of me.daily.tasks) if (!t.id || !t.type || !("target" in t) || typeof t.n !== "number" || typeof t.need !== "number") return `前の画面: 依頼 ${t.id} の欄が足りない`;
    }
  });

  leg("seen", () => {
    const store = new Map();
    globalThis.window = { sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
    try {
      const p = (have) => [{ id: "a", name: "あ", have, need: 100, likes: [], shot: null }, { id: "b", name: "い", have: 5, need: 100, likes: [], shot: null }];
      quest4.shownPlots4(p(40));
      quest4.addQuest4(p(40), [{ id: "a", add: 25, hot: true }, { id: "b", add: 5, hot: false }]);
      const one = quest4.shownPlots4(p(40)).map((x) => x.have);
      if (one.join() !== "65,10") return `遊んだ直後の進みが ${one}（65,10 のはず）`;
      const two = quest4.shownPlots4(p(66)).map((x) => x.have);
      if (two.join() !== "66,10") return `島のまとめのあとの進みが ${two}（66,10 のはず。二重に足した）`;
      quest4.addQuest4(p(66), [{ id: "a", add: 80, hot: true }]);
      if (quest4.shownPlots4(p(66))[0].have !== 100) return "建つ数を超えて出す";
    } finally {
      delete globalThis.window;
    }
  });
  leg("pick", () => {
    const pickOf = quest4.pickOf4;
    let hits = 0;
    for (const { label, me } of LIVES) {
      for (const p of me.coop?.plots ?? []) {
        for (const key of [...p.likes, ...(p.shot ? [p.shot] : [])]) {
          if (!pickOf(me, "trip", key).plots.includes(p.id)) return `${label}: 「${p.name}」に効く ${key} に、名所の印が付かない`;
          /* 素材は、動画 `v:`・写真 `f:` と星の付いた鍵で並ぶ */
          const media = key.startsWith("o:") ? `v:${key.slice(2)}:2` : key.startsWith("l:") ? `f:${key.slice(2)}:1` : null;
          if (!media) continue;
          hits += 1;
          if (!pickOf(me, "edit", media).plots.includes(p.id)) return `${label}: 「${p.name}」に効く素材 ${media} に、名所の印が付かない`;
        }
      }
    }
    if (!hits) return "素材の効く名所が1軒も無い（見張れていない）";
    const day = { daily: { tasks: [{ type: "edit", on: "o:byrek", done: false }, { type: "trip", on: "t:tirana", done: true }] } };
    if (!pickOf(day, "edit", "v:byrek:1").asked || pickOf(day, "dine", "v:byrek:1").asked) return "依頼の素材に印が付かない（または、ほかの種類の依頼にも付く）";
    if (pickOf(day, "trip", "t:tirana").asked) return "達成した依頼の行き先に、印が残っている";
    for (const none of [{}, { coop: { plots: [null, { id: "x" }] }, daily: { tasks: [null, {}] } }]) if (pickOf(none, "trip", "t:tirana").plots.length) return "前の口・読めない名所で、印が付く";
  });

  /** 依頼1件だけの、本人のくらし（物語の名指しは外す。`mod` で手持ちや席を替える） */
  const only1 = (me, task, mod) => {
    const v = copy(me);
    v.story = null;
    v.daily.tasks = [{ id: "t", need: 1, n: 0, done: false, target: null, ...task }];
    mod?.(v);
    return v;
  };
  const full = LIVES.find((x) => x.label === "全部開いた").me;
  /** コンロの前の選び口（島の中の遊び。はじめに選んである料理の、材料の列・印・決めるボタンまで） */
  const { Choose4 } = load(join(V4, "world", "cook", "Choose4.tsx"));
  const { dishes4 } = load(join(V4, "world", "cook", "pick.ts"));
  const { PickMark4 } = load(join(V4, "ui", "Target4.tsx"));
  const { dishPic4 } = load(join(V4, "pics.ts"));
  const hob = (view) => el(Choose4, { view, list: dishes4(view, view.cook, null, (id) => !!dishPic4(id)), bought: [], sel: null, onSelect() {}, onDish() {}, onClose() {} });
  /** 扉に立った料理の、店先の1行に付く印（`world/gourmet/Layer.tsx`）。開いている店の並びは口の席から */
  const { openOf4 } = load(join(V4, "world", "gourmet", "store.ts"));
  const placeProps = { busy: false, send: none, api, notice() {}, onBack() {}, onRoute() {} };

  leg("route", () => {
    const goal4 = load(join(V4, "goal4.ts"));
    const { EATS4, PLACE_IDS4 } = { ...load(join(V4, "district.ts")), PLACE_IDS4: load(join(V4, "signs4.ts")).ROUTE_IDS4 };
    const { dailyLook4 } = load(join(V4, "screens", "table4.ts"));
    const lost = (place) => !goal4.wayOf4(place);
    for (const id of [...PLACE_IDS4, "hostel", ...EATS4.flatMap((e) => e.doors.map((d) => d.id))]) if (lost(id)) return `行き先 ${id} が引けない`;
    if (goal4.wayOf4("eat:nowhere") || goal4.wayOf4("gather:tomato")) return "無い行き先が引けたことになる";
    let n = 0;
    const go = (v) => {
      const look = dailyLook4(v.daily.tasks[0]);
      const g = goal4.askGoal4(v, look);
      if (!g) return `${v.daily.tasks[0].on} の依頼に行き先が無い`;
      for (const pos of [null, { x: 1600, y: 1300 }]) if (!goal4.goalWay4(g.goal, v, pos)) return `${v.daily.tasks[0].on} の依頼の行き先 ${JSON.stringify(g.goal)} が引けない`;
      n += 1;
      return g;
    };
    /* 食べる: 名指しされた通りの代表の扉へ。いま開いている店の扉へは案内しない（どこに現れたかは、歩いて見つける。V-C04-15） */
    const { SHOPS4, CARTS4 } = load(join(V4, "district.ts"));
    const dish = full.gourmet.dishes.find((d) => d.street === "s3");
    for (const e of EATS4) {
      for (const shop of [...SHOPS4, ...CARTS4]) {
        const v = only1(full, { type: "dine", on: `s:${e.street}` }, (x) => x.gourmet.streets.forEach((s) => (s.seats = s.id === shop.street ? [{ seat: 1, free: true, backAt: null, at: shop.at, dish: { ...dish, id: "byrek" } }] : [])));
        const g = go(v);
        if (typeof g === "string") return g;
        if (g.goal.place !== e.doors[0].id) return `${e.name}の依頼の行き方が、${g.goal.place} を指す（${shop.at} が開いている）`;
      }
    }
    /* どの通りでもよい依頼は、レシピを持っている料理の通りへ。料理を名指した前の口の依頼は、その料理の通りへ */
    const only3 = (x) => (x.gourmet.dishes = [dish]);
    for (const on of ["s:any", `o:${dish.id}`]) {
      const g = go(only1(full, { type: "dine", on }, only3));
      if (typeof g === "string") return g;
      if (g.goal.place !== EATS4.find((e) => e.street === "s3").doors[0].id) return `${on} の依頼の行き方が、${g.goal.place} を指す`;
    }
    /* 食べかけの席: 席を立って遠くへ行っても、開き直しても、依頼の道・料理通りへの道・帯の用事が、待っているその店を指す */
    const { openStreet4 } = load(join(V4, "places4.ts"));
    const { errandNow4 } = load(join(V4, "errand4.ts"));
    const seatDoor = [...SHOPS4, ...CARTS4].find((x) => x.at === LEFT.at).spot;
    for (const [how, me] of LEFT.views) {
      for (const on of [`s:${LEFT.street}`, "s:any", `o:${LEFT.dish}`]) {
        const v = only1(me, { type: "dine", on });
        const g = go(v);
        if (typeof g === "string") return g;
        if (g.goal.place !== seatDoor) return `${how}と、${on} の依頼の道が ${g.goal.place} を指す（席は ${seatDoor}）`;
        const job = errandNow4({ goal: g.goal, ask: v.daily.tasks[0].id }, v);
        if (job?.goal.place !== seatDoor || !job.mid) return `${how}と、依頼の案内が席を指し続けない（${on}）`;
      }
      if (openStreet4(me) !== seatDoor) return `${how}と、料理通りへの道が、食べかけの席でない ${openStreet4(me)} を指す`;
    }
    for (const { me } of LIVES) {
      for (const t of me.daily.tasks) if (typeof go(only1(me, t)) === "string") return go(only1(me, t));
      for (const [kind, keys] of Object.entries(me.asks?.can ?? {})) {
        const type = kind === "pick" || kind === "shake" ? "gather" : kind;
        for (const on of keys) {
          const g = go(only1(me, { type, on, ...(type === "gather" ? { verb: kind } : type === "pet" ? { care: "bath" } : {}) }));
          if (typeof g === "string") return g;
          if (type === "gather" && g.goal.foods?.[0] !== on.slice(2)) return `${on} の行き方が、その食材を指さない`;
        }
      }
    }
    /* 作る: 材料が足りなければ材料の所、旅先の食材だけなら乗り場、火にかけていれば台所 */
    let short = 0;
    for (const r of full.cook.recipes) {
      const bare = only1(full, { type: "cook", on: `d:${r.id}` }, (v) => ((v.bag.items = v.bag.items.filter((x) => !x.key.startsWith("m:"))), v.cook.recipes.forEach((x) => (x.can = 0)), v.cook.row.forEach((x) => (x.play = null))));
      const g = go(bare);
      if (typeof g === "string") return g;
      const isle = Object.keys(r.uses).filter((f) => Object.hasOwn(full.gather.have, f));
      const want = isle.length ? "gather" : "busstop";
      if (g.goal.place !== want || !g.lack || (isle.length && g.goal.foods.join() !== isle.join())) return `材料の無い ${r.id} の行き方が ${JSON.stringify(g.goal)}（${want} のはず）`;
      const name = name4.nameOfKey4(`m:${g.lack.food}`);
      const day = el(Daily4, { view: bare, onBack() {}, opened: none, onRoute() {} });
      if (!day.includes(`data-lack="${g.lack.food}"`) || !day.includes(`${name}が あと${g.lack.n}こ`)) return `依頼のカードが、足りない ${name} を言わない`;
      const kit = hob({ ...bare, cook: { ...bare.cook, recipes: [bare.cook.recipes.find((x) => x.id === r.id)] } });
      if (kit.includes("材料が足りません") || !/data-route="(gather|busstop)"/.test(kit)) return `コンロの前の選び口が、材料の無い ${r.id} で止まる（材料の所へ行くボタンが無い）`;
      if (!kit.includes(`${name} あと${g.lack.n}こ`)) return `コンロの前の選び口が、足りない ${name} の数を言わない`;
      const lit = only1(bare, { type: "cook", on: `d:${r.id}` }, (v) => (v.cook.row[0].play = { recipe: r.id }));
      if (go(lit).goal?.place !== "kitchen") return `火にかけている ${r.id} の行き方が、台所でない`;
      short += 1;
    }
    if (short < 8 || n < 60) return `見た組が少ない（料理 ${short}・行き方 ${n}）`;
    const isleTs = textOf(join(V4, "Isle4.tsx"), edit);
    if (!isleTs.includes('if (mock || process.env.NODE_ENV !== "production") throw new Error(`行き先が引けない: ${to}`);')) return "引けない行き先を、試しの島で落とさない（黙って前の道が残る）";
  });

  leg("choose", () => {
    const at = (f) => load(join(V4, "screens", "place", f)).default;
    /**
     * 品を選ぶ所。[画面, 選ぶ品の並び, 依頼の欄, くらしの直し, 選んだ形で開くか]。**選ぶ所を足したら1行足す**
     */
    const CHOOSERS = {
      cook: [["コンロの前の選び口", hob], (v) => v.cook.recipes.map((r) => `d:${r.id}`), {}, (v) => v.cook.recipes.forEach((r) => (r.can = 1)), true],
      trip: ["Station4.tsx", (v) => v.travel.cities.filter((c) => c.open).map((c) => `t:${c.id}`), {}, null, true],
      edit: ["EditRoom4.tsx", (v) => v.bag.items.filter((x) => /^[vf]:/.test(x.key)).map((x) => quest4.sourceKey4(x.key)), {}, null, "bar"],
      ...Object.fromEntries(["pet", "bath", "play", "trick", "walk", "feed"].map((care) => [care, ["PetHouse4.tsx", (v) => v.pet.pets.map((p) => `p:${p.id}`), { type: "pet", care }, null, null]])),
    };
    /* 子が2匹いる人（1匹だけだと、どの子を開いても当たる） */
    const life = copy(full);
    const [kid] = life.pet.pets;
    life.pet.pets = [kid, { ...copy(kid), ...life.pet.shop.find((x) => x.id !== kid.id) }];
    /** 選ぶ所の無い依頼と、その理由 */
    const NONE = { pick: "島の実りの前で採る", shake: "島の木の前で揺する", dig: "島の畑の前で掘る", photo: "塔から見える影に、依頼の名所が必ず入る（V-G02-5。眺めは「この中にいます」だけを言う。どの影かは言わない＝V-G02-9）", dine: "品は選ばず、開いている店を島で見つけて入る（V-C04-11。匂いと店先の印は、すぐ下で見る）" };
    const { DAILY_DO4 } = load(join(V4, "screens", "table4.ts"));
    const none1 = DAILY_DO4.filter((d) => !CHOOSERS[d] && !NONE[d]);
    if (none1.length) return `依頼の種類 ${none1.join("・")} に、選ぶ所の行も理由も無い`;
    for (const [kind, [what, keysOf, extra, mod, opens]] of Object.entries(CHOOSERS)) {
      const [file, draw1] = Array.isArray(what) ? what : [what, null];
      const C = draw1 ? null : at(file);
      const keys = [...new Set(keysOf(life))];
      if (keys.length < 2) return `${file}: 選べる品が ${keys.length} つしか無い（見張れない）`;
      for (const key of keys) {
        const v = only1(life, { type: kind, on: key, ...extra }, (x) => (mod?.(x), (x.coop.plots = x.coop.plots.slice(0, 1).map((p) => ({ ...p, likes: [key], shot: null })))));
        const html = draw1 ? draw1(v) : el(C, { view: v, ...placeProps, street: null, depart: () => ({ answer: none }) });
        const items = html.split(draw1 ? /<button\b/ : opens === "bar" ? /<div class="pl4-pick/ : /<li\b/).filter((x) => x.includes('data-asked="1"'));
        if (!html.includes('data-asked="1"')) return `${file}: 依頼の ${key} に印が付かない`;
        if (!extra.type && !items.some((x) => x.includes(`data-key="l:${v.coop.plots[0].id}"`))) return `${file}: ${key} に、効く名所の印が付かない`;
        if (opens === true && !items.some((x) => x.includes(draw1 ? 'aria-selected="true"' : 'aria-pressed="true"'))) return `${file}: 依頼の ${key} と違う品を選んだ形で開く`;
        if (extra.type && !html.includes(`>${name4.nameOfKey4(key)}</h3>`)) return `${file}: 依頼の子（${key}）でない子を開く`;
      }
    }
    /* 食べる: 依頼は通りを名指す。どの店が当たりかは言わない（店の「依頼」の印は付かない）ので、代わりに通りの看板へ札が下がる（VU-103）。
       効く名所の印は料理で付く。料理を名指した前の口の依頼だけは、その店に印が付く。レシピの無い店には、どちらの印も付けない（料理の名前を先に言わない） */
    const EATS_AT = load(join(V4, "district.ts")).SHOPS4;
    const eating = copy(life);
    const t0 = Date.now();
    const one = eating.gourmet.dishes[0];
    eating.gourmet.play = null;
    eating.gourmet.shops = eating.gourmet.streets.flatMap((st) =>
      EATS_AT.filter((x) => x.street === st.id).slice(0, 2).map((x, i) => ({
        id: `${st.id}:${i}`, street: st.id, at: x.at, face: i ? "met" : "own", own: !i, ate: false, rarity: "common", scent: "meat",
        dish: i ? null : { ...one, id: x.dishes[0], rarity: "common" }, litAt: t0 - 120_000, openAt: t0 - 30_000, closeAt: t0 + 200_000,
      })));
    const shops = openOf4(eating);
    if (shops.length < 4 || !shops.some((o) => !o.own)) return `開いている店が ${shops.length} 軒しか無い（見張れない）`;
    for (const o of shops) {
      if (!o.own) {
        if (o.dish) return `レシピの無い店（${o.at}）が、料理を名乗る`;
        continue;
      }
      const ask = (on) => only1(eating, { type: "dine", on }, (x) => (x.coop.plots = x.coop.plots.slice(0, 1).map((p) => ({ ...p, likes: [`o:${o.dish.id}`], shot: null }))));
      const v = ask(`o:${o.dish.id}`);
      const street = ask(`s:${o.street}`);
      if (!quest4.pickOf4(street, "dine", `s:${o.street}`).asked) return `${o.street} の看板に、依頼の札が下がらない`;
      for (const inline of [false, true]) for (const [x, asked] of [[v, true], [street, false]]) {
        const mark = el(PickMark4, { inline, p: quest4.pickOf4(x, "dine", `o:${o.dish.id}`) });
        if (mark.includes('data-asked="1"') !== asked) return asked ? `店先の印に、依頼の ${o.dish.id} が無い` : `通りを名指した依頼で、${o.at} に依頼の印が付く`;
        if (!mark.includes(`data-key="l:${v.coop.plots[0].id}"`)) return `店先の印に、${o.dish.id} の効く名所が無い`;
      }
    }
    const street = textOf(join(V4, "world", "gourmet", "Layer.tsx"), edit);
    for (const [what, line] of [
      ["依頼の通りの看板に、札を下げる", 'asked(pickOf4(v, "dine", `s:${e.street}`).asked || pickOf4(v, "dine", "s:any").asked)'],
      ["持っている店の上に、依頼と名所の印（レシピの無い店には出さない）", 'mark={say?.key === o.key || !o.dish ? null : <PickMark4 p={pickOf4(view, "dine", `o:${o.dish.id}`)} />}'],
      ["店先の1行に、依頼と名所の印", '{say.dish ? <PickMark4 inline p={pickOf4(view, "dine", `o:${say.dish}`)} /> : null}'],
    ]) if (!street.includes(line)) return `料理通りが「${what}」を守っていない`;
    /* 撮る: 依頼の名所が影の中に居ることを、塔に登ったところで言う */
    if (!textOf(join(V4, "world", "photo", "Photo4.tsx"), edit).includes('t.type === "photo" && !t.done && t.on') || !textOf(join(V4, "world", "photo", "play.ts"), edit).includes("this.host.wish() && !this.ui.tell) this.set({ tell: WISH })")) return "塔の上で、依頼の名所が影の中に居ることを言わない";
    /* 物語の名指しは、依頼より先 */
    const [a, b] = full.travel.cities.filter((c) => c.open).map((c) => `t:${c.id}`);
    const both = { story: { step: { step: "k77:dispatch", on: b }, open: [] }, daily: { tasks: [{ type: "trip", on: a, done: false }] } };
    if (quest4.askedFirst4(both, "trip", [a, b], (x) => x) !== b) return "いまの手順の品より、依頼の品を先に選ぶ";
  });

  leg("ways", () => {
    const { plotNeeds4, rowNeeds4, needSay4 } = load(join(V4, "screens", "hobby", "hobby4.ts"));
    const { PLOTS } = load(join(SITE, "content", "game.ts"));
    let n = 0;
    for (const p of PLOTS) {
      const keys = [...(p.likes?.food ?? []).map((x) => `m:${x}`), ...(p.likes?.city ?? []).map((x) => `t:${x}`), ...(p.likes?.dish ?? []).map((x) => `d:${x}`), ...(p.likes?.eat ?? []).map((x) => `o:${x}`)];
      const list = plotNeeds4({ id: p.id, name: p.name, have: 0, need: 1, likes: keys, shot: `l:${p.id}` }, full.asks);
      if (list.length !== keys.length + 1) return `「${p.name}」に効く ${keys.length + 1} つのうち ${list.length} つしか言えない`;
      for (const x of list) if (!x.say.includes(name4.nameOfKey4(x.key).replace(/（.*$/, "")) || bareIn(x.say) || x.say.length <= name4.nameOfKey4(x.key).replace(/（.*$/, "").length) return `「${p.name}」の ${x.key} が「${x.say}」（すること まで言う）`;
      n += list.length;
    }
    if (n < 150) return `見た組が ${n} しか無い`;
    if (!needSay4("m:olive").includes("揺する") || !needSay4("m:potato").includes("掘る") || !needSay4("m:tomato").includes("拾う")) return "食材の採りかたを取り違える";
    for (const by of [["cook"], ["trip"], ["dine", "shot"], ["edit"]]) {
      const some = rowNeeds4(by, full.asks);
      const zero = rowNeeds4(by, { can: {}, ev: {} });
      if (!some.list.length || some.list.length > 3 || !/^ほかの.+でも進みます$/.test(some.line)) return `施設の板（${by}）の例が ${some.list.length} つ・「${some.line}」`;
      if (zero.list.length || !/^どの.+でも進みます$/.test(zero.line)) return `まだ何もできない人の施設の板（${by}）に、例が ${zero.list.length} つ・「${zero.line}」`;
    }
    const board = el(Hobby, { view: full, id: "cook", tab: "quest", busy: false, send: none, api, close() {}, open() {} });
    if (board.indexOf("hb5-qmeter") < 0 || (board.includes("hb5-needs") && board.indexOf("hb5-qmeter") > board.indexOf("hb5-needs"))) return "施設の進みの帯が、例の下にある";
    const plots = el(Hobby, { view: full, id: "photo", tab: "quest", busy: false, send: none, api, close() {}, open() {} });
    const rows = plots.split(/<li data-plot=/).slice(1);
    if (rows.length !== full.coop.plots.length || rows.some((r) => !r.includes('role="progressbar"') || !r.includes("hb5-best") || !r.includes('aria-expanded="false"'))) return "名所の1段に、進みの帯・おすすめ・開くボタンのどれかが無い";
    const level = el(Level4, { view: full, at: null, onBack() {}, onNow() {}, now: { text: "x" }, opened: none, onQuest() {} });
    if (!level.includes("lv5-quest")) return "島民レベルに、建てている名所への入口が無い";
    if (!textOf(join(V4, "Isle4.tsx"), edit).includes("onQuest={openQuest}")) return "島民レベルの入口が、名所の板に繋がっていない";
    if (!textOf(join(V4, "ui", "notice.tsx"), edit).includes("(onEnd(n.id), onQuest())")) return "「+25」の知らせを押しても、名所の板が開かない";
  });
  leg("figs", () => {
    /* 遊び方の図は画なので、`play_figs.mjs` が焼くときに控えた字で見る。画面の言い方を変えたら、図も焼き直す */
    const said = JSON.parse(textOf(FIGS_SAID, edit));
    for (const id of ["daily", "coop", "level"]) {
      if (!Array.isArray(said[id]) || said[id].length < 3) return `遊び方の図 ${id} に写っている字の控えが無い`;
      const bare = said[id].map(bareIn).find(Boolean);
      if (bare) return `遊び方の図 ${id} に「${bare}」が写っている（SPORT=<番号> FIGS=${id} node tools/sprites/play_figs.mjs で焼き直す）`;
    }
    const plots = said.coop.filter((x) => PLOT_NAMES.has(x));
    if (plots.length < 3) return `遊び方の島クエストの図に、建てている名所が ${plots.length} 軒しか写っていない`;
  });
  return out;
}

const LEGS = ["gen", "names", "words", "single", "band", "screens", "gap", "seen", "pick", "route", "choose", "ways", "figs"];
const F = (...n) => join(V4, ...n);
/** [名前, 落ちるはずの足, 書き換え] */
const CONTROLS = [
  /* 画面の1か所に、種類だけの頼みを書き戻す */
  ["word", ["words", "screens"], { [F("screens", "Daily4.tsx")]: [['title="デイリー依頼"', 'title="料理を作る"']] }],
  /* 物語の手順を、種類だけの字に戻す */
  ["script", ["words"], { [F("story", "script.ts")]: [['"k77:petCare": { kind: "guide", act: { do: "pet" } },', '"k77:petCare": { kind: "guide", act: "ペットのお世話をする" },']] }],
  /* 文の形から名前を落とす */
  ["noname", ["names"], { [F("say4.ts")]: [["  walk: (f) => `${f.name}と散歩に行く`,", "  walk: () => `散歩に行く`,"]] }],
  /* 街の絵を1つ落とす */
  /* その日のデイリーに「ソフィアへ旅行する」が出ていれば、依頼のカードの絵も引けない。依頼は日ごとに替わるので、
     出ているかを見て決める（出ない日だけを想定していて、2026-12-27 に全部の PR が落ちた） */
  ["noart", LIVES.some(({ me }) => me.daily?.tasks.some((t) => t.on === "t:sofia")) ? ["names", "screens", "ways"] : ["names", "ways"], { [F("name4.ts")]: [['  sofia: "mineral-baths:built",\n', ""]] }],
  /* 画面が、自分で図鑑を引く */
  ["lookup", ["single", "route", "choose"], { [F("screens", "place", "look4.ts")]: [["export const dishName4 = (id: string): string => nameOfKey4(`d:${id}`, id);", "export const dishName4 = (id: string): string => recipeBySlug(id)?.name ?? id;"]] }],
  /* 口の名指しを読まない（帯が種類だけに戻る） */
  ["noask", ["band"], { [F("story", "named.ts")]: [["const evs = view.asks?.ev ?? {};", "const evs = {} as Record<string, Ask4>;"]] }],
  /* 名所を1軒しか並べない */
  ["oneplot", ["screens", "ways"], { [F("screens", "hobby", "Hobby4.tsx")]: [["shownPlots4(v.coop?.plots ?? [])", "shownPlots4((v.coop?.plots ?? []).slice(0, 1))"]] }],
  /* 建設中の名所の欄を必ず在るものとして読む（前の口で落ちる） */
  ["mustplots", ["gap"], { [F("screens", "hobby", "tidy4.ts")]: [["const plots = Array.isArray(c.plots)\n    ? tidyPlots4(c.plots)", "const plots = true\n    ? (c.plots as unknown as Any[]).map(plotOf).filter((p): p is Plot4 => !!p)"]] }],
  /* 自分の分を重ねない */
  ["back", ["seen"], { [F("quest4.ts")]: [["Math.max(p.have, s[p.id] ?? 0)", "p.have"]] }],
  /* 素材の鍵を、もとの料理・名所に直さない */
  ["media", ["pick"], { [F("quest4.ts")]: [['return head === "v" ?', 'return head === "never" ?']] }],
  /* 店の扉の鍵が引けない（前の「:」で切っていた形と同じ結果） */
  ["door", ["route"], { [F("goal4.ts")]: [["  if (eatOf4(place)) return { spot: place };\n", ""]] }],
  /* 食べかけの席を見ずに、空いた席だけを探す（直す前） */
  ["leftseat", ["route"], { [F("goal4.ts")]: [["  if (kept && mineAsk4(key, kept)) return kept.spot;\n", ""]] }],
  /* 名指しされた通りで、いま開いている屋台の前へ案内する（直す前。どこに現れたかを教えてしまう） */
  ["opendoor", ["route"], { [F("goal4.ts")]: [["  return EATS4.find((e) => e.street === street)?.doors[0].id", "  return CARTS4.find((c) => c.at === eateryOf(view)?.streets.find((x) => x.id === street)?.seats[0]?.at)?.spot ?? EATS4.find((e) => e.street === street)?.doors[0].id"]] }],
  /* 引けない行き先で、黙って前の道を残す */
  ["silent", ["route"], { [F("Isle4.tsx")]: [['if (mock || process.env.NODE_ENV !== "production") throw new Error(`行き先が引けない: ${to}`);', ""]] }],
  /* 材料が無くても台所へ引く */
  ["nolack", ["route"], { [F("goal4.ts")]: [["const lack = ready ? null :", "const lack = true ? null :"]] }],
  /* コンロの前だけ、材料の所へ行くボタンを出さない */
  ["stuck", ["route"], { [F("world", "cook", "Choose4.tsx")]: [["          if (!d.lack) return null;\n          if (d.lack.goal", "          if (!d.can) return null;\n          if (!d.lack) return null;\n          if (d.lack.goal"], ["return d && !d.can ? (d.lack?.goal.place ?? null) : null;", "return null;"]] }],
  /* 選び口が、足りない数を言わない */
  ["mute", ["route"], { [F("world", "cook", "Choose4.tsx")]: [['${lack > 0 ? `あと${lack}こ` : `${x.n}こ`}`}>', '`}>']] }],
  /* 選ぶ所の1つが、印を渡さない */
  ["nomark", ["choose"], { [F("world", "cook", "Choose4.tsx")]: [["mark: <PickMark4 p={pickOf4(view, \"cook\", `d:${d.id}`)} />,", ""]] }],
  /* コンロの前が、依頼の品と違う料理を選んで開く */
  ["othercook", ["choose"], { [F("world", "cook", "pick.ts")]: [['    askedFirst4(v, "cook", items, (x) => `d:${x.id}`) ||\n', ""]] }],
  /* 依頼の通りの看板に、札を下げない */
  ["noflag", ["choose"], { [F("world", "gourmet", "Layer.tsx")]: [['.asked(pickOf4(v, "dine", `s:${e.street}`).asked || pickOf4(v, "dine", "s:any").asked)', ".asked(false)"]] }],
  /* レシピの無い店が、料理を名乗る */
  ["tell", ["choose"], { [F("world", "gourmet", "store.ts")]: [["own: x.own, dish: x.dish, rarity: x.rarity", 'own: x.own, dish: x.dish ?? { id: "byrek" }, rarity: x.rarity']] }],
  /* 開いた店に、依頼の印を出さない */
  ["noshopmark", ["choose"], { [F("world", "gourmet", "Layer.tsx")]: [['mark={say?.key === o.key || !o.dish ? null : <PickMark4 p={pickOf4(view, "dine", `o:${o.dish.id}`)} />}', "mark={null}"]] }],
  /* 塔の上で、依頼の名所のことを言わない */
  ["nowish", ["choose"], { [F("world", "photo", "Photo4.tsx")]: [['t.type === "photo" && !t.done && t.on', "false"]] }],
  /* 選ぶ所の1つが、依頼の品と違う品を選んで開く */
  ["other", ["choose"], { [F("screens", "place", "Station4.tsx")]: [["askedFirst4(view, \"trip\", openCities, (c) => `t:${c.id}`) ?? ", ""]] }],
  /* 名所に効くものを、名前だけで言う */
  ["nodo", ["ways"], { [F("screens", "hobby", "hobby4.ts")]: [["askText4({ on: key }, { as, short: true })", "nameOfKey4(key)"]] }],
  /* まだ作れない人に、1品だけを例に出す */
  ["single1", ["ways"], { [F("screens", "hobby", "hobby4.ts")]: [["() => true).slice(0, NEED_MAX4);", "() => true).slice(0, NEED_MAX4).concat(needs([\"d:assassins-pasta\"], () => false));"]] }],
];

CONTROLS.push(
  /* 遊び方の図だけ、直す前の画面のまま残す */
  ["oldfig", ["figs"], { [FIGS_SAID]: [['"daily": [', '"daily": [\n  "料理を作る",']] }],
);

const print = (r) => LEGS.reduce((n, l) => (console.log(`  ${r[l] === true ? "ok" : "NG"}   ${l}${r[l] === true ? "" : `  … ${r[l]}`}`), n + (r[l] === true ? 0 : 1)), 0);
const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only) ?? stop(`知らない BREAK: ${only}`);
  process.exit(print(await legs(c[2])) ? 1 : 0);
}
console.log("# 頼みは、いつも対象の名前と絵で言う");
let bad = print(await legs());
if (process.env.QUICK) process.exit(bad ? 1 : 0);
console.log("\n# 対照: 守りを1本ずつ外すと、狙った足だけが落ちる");
for (const [name, want, edit] of CONTROLS) {
  const r = await legs(edit);
  const red = LEGS.filter((l) => r[l] !== true);
  const ok = red.join() === want.join();
  if (!ok) bad += 1;
  console.log(`  ${ok ? "ok" : "NG"}   BREAK=${name} → 落ちたのは ${red.join("・") || "なし"}${ok ? "" : `（${want.join("・")} のはず）`}  … ${String(red.map((l) => r[l])[0] ?? "").slice(0, 160)}`);
}
console.log(`\n足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
