/**
 * **画面の1つの表。** 画面 × 状態の検査（`gamev4_screens_matrix_selftest.mjs`）と、ブラウザの検査（`tools/sprites/v4look.mjs`）の
 * 両方が、ここから画面を引く。別々に並べると、片方だけに在る画面が漏れる。（これ自体は確かめではない）
 *
 * - `is`: 覆っている種類（`wanted()` が、島の画面 `Isle4.tsx` のシート・`slot4.ts` の板・`ui/layer4.ts` の層から引く母数）。
 *   **行の無い種類が1つでもあれば赤**。ログインの1行のように、板の名前を持たないシートも母数に入る
 * - `el(R, S)`: 部品の描き方。`S` はその人の画面の受け手（`me`・`send`・`notice` ほか。`stage()`）
 * - `all`: 1つの部品で中身が何通りも在るもの（会話・思い出）。中身の名前の一覧を返し、`el` の3つ目に渡る
 * - `none`: 単独では描けない・字も押す所も無いもの。理由を書く（ブラウザの側が見る）
 * - `look`: ブラウザでの開き方（`v4look.mjs`）。`pick` は選ぶ品が並ぶ画面（札の名前か true）。`state` は状態の名前、`do` は `game_tour.mjs` の手順と同じ言葉
 * - `tabbed`: いちばん上の札は、札ごとに行が在る（押して替えない）
 * - `see`: ブラウザで、開いたとみる目印（板でない、島の中の遊びの層）
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { h, mount } from "./tiny.mjs";
import { ROOT } from "./mat.mjs";

const G = "site/components/game/";
const V = `${G}v4/`;
/** この検査では追わない合図（本物では、場面が閉じる・絵が替わる） */
const no = () => {};
const HOBBY = ["travel", "cook", "gourmet", "photo", "pet"];

const place = (id, file, name, more = {}) => ({
  id, is: [`board:${id}`, "stage:full"], file: `${V}screens/place/${file}.tsx`, name, facility: true,
  el: (C, S, _k, R) => h(R.board.BoardView4.Provider, { value: S.me }, h(C.default, { ...S.place(), ...more.props?.(S) })), look: { state: "life", do: [["board", id]], ...(more.pick ? { pick: more.pick } : {}) }, ...more,
});
/** 島の中の遊び1つ。まだ始めていない人には、決めるボタンが錠と始め方の1行を出す（`Isle4.tsx` の `spotAction`） */
const play = (id, stages, file, name, look, el) => ({
  id, is: [`board:${id}`, ...stages], file: `${V}world/${file}.tsx`, name, facility: true, ...(look ? { look } : {}),
  el: (C, S, _k, R) => (S.me.hobbies.find((x) => x.id === id)?.open ? el(C, S, R) : h("button", { type: "button", onClick: () => S.notice({ text: R.world.lockLine4(S.me, id) }) }, R.world.lockLine4(S.me, id))),
});
/** 店の前・塔の上に重ねる2つ（効いているアプリの印と、スタミナが足りないときの選び口） */
const over = (C, S, R, at) => [h(R.board.Buffs4, { key: "b", place: at, view: S.me }), h(C.Weary4, { key: "w", view: S.me, cost: 999, eat: () => S.open("bag"), route: S.route, onClose: S.open })];
const steps = (R, kind) => Object.entries(R.script.STEPS).filter(([, s]) => s.kind === kind).map(([k]) => k);
const step = (id, name, el) => ({ id: `step-${id}`, is: ["stage:step"], file: `${V}story/Steps.tsx`, person: false, all: (R) => steps(R, id), el: (C, S, k, R) => h(C[name], { s: R.script.STEPS[k], busy: false, onDone: no, ...el }) });

/** 「いまやること」の1つ（島の画面 `Isle4.tsx` と同じ組み立て。帯と同じ `leadOf4` の答え） */
const nowOf = (R, me) => {
  const { lead, now, follow, named } = R.lead;
  const story = named.withNames(now.withLack(follow.withFollow(me?.story, null), me, Date.now()), me);
  return lead.leadOf4(me && { ...me, story }, { pos: null, district: null, points: me?.gather?.points ?? [] }, Date.now()).todo;
};

export const SCREENS = [
  place("store", "Store4", "売店", { pick: true }),
  place("market", "MarketPlace4", "市場", { pick: "売りに出す" }),
  place("recipe", "RecipeShop4", "レシピ屋"),
  place("travel", "Station4", "乗り場", { pick: true, props: () => ({ depart: () => ({ answer: async () => {}, land: no }) }) }),
  place("pet", "PetHouse4", "ペットの家", { pick: true }),
  /* 島の中の遊び（決定の記録 0133）。板は無く、板の名前で開くとその場所への道が出る。ここは、島の上に重ねる部品を描く */
  play("cook", ["stage:pick"], "cook/Choose4", "コンロの前の選び口", { state: "life", do: [["near", "kitchen"], ["press", "料理"]], see: ".w4-pick" }, (C, S, R) => {
    const list = R.world.dishes4(S.me, S.me.cook, null, (id) => !!R.world.dishPic4(id), S.bought(R));
    return list.items.length ? h(C.Choose4, { view: S.me, list, bought: S.bought(R), sel: null, onSelect: no, onClose: S.open, onDish: (d) => (d.can ? S.send({ type: "cook.start", stove: 1, recipe: d.id }) : S.route(d.lack?.goal)) }) : h("p", null, "レシピ屋で、レシピを買ってみよう");
  }),
  play("gourmet", [], "Weary4", "料理通り（店先の1行の印と、スタミナが足りないとき）", null, (C, S, R) => over(C, S, R, "diner")),
  play("photo", [], "Weary4", "塔の上（効いているアプリの印と、スタミナが足りないとき）", { state: "life", do: [["near", "tower"], ["press", "のぼる"]], see: ".ph4-top" }, (C, S, R) => over(C, S, R, "tower")),
  { id: "scene", is: ["stage:play"], name: "席・塔の場面", none: "島の描き手（キャンバス）が主役の場面。字とボタンは `gamev4_presses_selftest.mjs`・`gamev4_photo_selftest.mjs`・`gamev4_eats_selftest.mjs` が見る" },
  { id: "showing", is: ["stage:show"], name: "皿を掲げる・画が戻るまで", none: "島の描き手（キャンバス）だけの短い見せ場" },
  place("edit", "EditRoom4", "ショート編集所", { look: { state: "life", do: [["near", "seedShed"], ["press", "ショート編集所"]], pick: true } }),
  ...HOBBY.flatMap((id) => ["mastery", "book", id === "pet" ? "care" : "quest"].map((tab) => ({
    id: `hobby-${id}-${tab}`, is: [`board:hobby:${id}`, `board:hobby:${id}:${tab}`, "stage:full"], file: `${V}screens/hobby/Hobby4.tsx`, name: `${id} の ${tab}`, tabbed: true,
    el: (C, S) => h(C.default, { view: S.me, id, tab, busy: false, send: S.send, api: S.api, close: S.open, open: S.open, onRoute: S.route }), look: { state: "life", do: [["board", `hobby:${id}:${tab}`]] },
  }))),
  { id: "level", is: ["board:level", "stage:full"], file: `${V}screens/Level4.tsx`, name: "島民レベル", el: (C, S, _k, R) => h(C.default, { view: S.me, at: null, onBack: S.open, onNow: S.open, now: nowOf(R, S.me), opened: S.send, choose: (hobby) => S.send({ type: "choose", hobby }) }), look: { state: "life", do: [["board", "level"]] } },
  { id: "daily", is: ["board:daily", "stage:full"], file: `${V}screens/Daily4.tsx`, name: "デイリー依頼", el: (C, S) => h(C.default, { view: S.me, onBack: S.open, opened: S.send, onRoute: S.route }), look: { state: "life", do: [["board", "daily"]] } },
  { id: "bag", is: ["board:bag", "stage:world"], file: `${V}screens/Bag4.tsx`, name: "持ち物", el: (C, S) => h(C.default, { view: S.me, jewels: 3, busy: false, onClose: S.open, send: S.send, onHold: S.open, onRoute: S.route, tab: null }), look: { state: "life", do: [["board", "bag"]], pick: true } },
  { id: "route", is: ["board:route", "stage:world"], file: `${V}screens/Route4.tsx`, name: "行き方", el: (C, S) => h(C.default, { view: S.me, onClose: S.open, onGo: S.route }), look: { state: "life", do: [["board", "route"]] } },
  { id: "album", is: ["board:album", "stage:world"], file: `${V}story/Album4.tsx`, name: "アルバム", el: (C, S) => h(C.default, { view: S.me }), look: { state: "after7", do: [["board", "album"]] } },
  { id: "wear", is: ["board:wear", "stage:world"], file: "site/components/wardrobe/WearPanel.tsx", name: "着せ替え", el: (C, S) => h(C.default, { who: "in", view: S.me, game: "ok", act: S.send, shelf: null, onClose: S.open, signIn: false, self: null }), look: { state: "life", do: [["board", "wear"]] } },
  { id: "menu", is: ["stage:menu"], file: `${V}Menu4.tsx`, name: "メニュー", el: (C, S) => h(C.default, { watch: null, open: true, setOpen: S.open, view: S.me, jewels: 3, name: "", look: null, fresh: {}, onTile: S.open, extra: null, signedOut: !S.me }), look: { state: "life", do: [["menu"]] } },
  { id: "hud", is: [], file: `${V}screens/Hud4.tsx`, name: "島の上の帯", el: (C, S) => h(C.default, { view: S.me, hidden: false, near: true, dot: false, menuOpen: false, onButton: S.open, onStamina: S.open }), look: { state: "life", do: [] } },
  { id: "signin", is: ["sheet:signin", "stage:sheet"], name: "ログインの1行", none: "島の画面（Isle4.tsx）の中に直に書いてあり、部品として呼べない", look: { state: "guest", do: [["near", "kitchen"], ["press", "台所"]] } },
  { id: "landmark", is: ["sheet:landmark", "stage:sheet"], file: `${G}IslandSheet.tsx`, name: "名所の板", person: false, all: (R) => R.plots, el: (C, S, id) => h(C.LandmarkSheet, { id, close: no, leave: no }) },
  { id: "talk", is: ["stage:talk"], file: `${V}story/Talk.tsx`, name: "物語の会話", person: false, all: (R) => steps(R, "talk"), el: (C, S, k, R) => R.script.STEPS[k].lines.map((line, i) => h(C.TalkPage, { key: i, line, busy: false, onNext: no, onSkip: no })), look: { state: "life", do: [["peek", "npc:takashi"], ["press", "話す"]] } },
  { id: "chat", is: ["stage:chat"], file: `${G}Talk.tsx`, name: "住人との立ち話", person: false, el: (C) => h(C.default, { t: { icon: "npc-takashi", name: "タカシおじさん", lines: ["やあ"], i: 0 }, onNext: no, onClose: no }) },
  step("tap", "TapStep"),
  step("quiz", "Quiz3", { choices: ["あ", "い", "う"], wrong: true, onPick: no }),
  step("wait", "WaitStep", { until: null }),
  step("open", "OpenStep"),
  step("wear", "WearStep"),
  { id: "follow", is: ["stage:step"], name: "追う物語の一覧", none: "物語の層（Layer4.tsx）の中に直に書いてあり、部品として呼べない（中身は `story_follow_selftest.mjs`）", look: { state: "bought-dish", do: [["band"]] } },
  { id: "memory", is: ["stage:memory"], file: `${V}story/MemoryCard.tsx`, name: "思い出の場面", person: false, all: (R) => steps(R, "memory"), el: (C, S, k, R) => h(C.default, { m: R.script.STEPS[k].memory, busy: false, onDone: no }) },
  { id: "moment", is: ["stage:moment"], file: `${V}story/Moment4.tsx`, name: "思い出の1枚", person: false, all: (R) => Object.keys(R.moments.MOMENTS), el: (C, S, k, R) => h(C.default, { shown: { key: k, m: R.moments.MOMENTS[k], n: 1 }, onDone: no, box: { current: null } }) },
  { id: "got", is: ["stage:got"], file: `${V}ui/gotcard4.tsx`, name: "受け取りの札", person: false, el: (C) => h(C.GotCard4, { label: "旅の荷物", onClose: no }, h("button", { type: "button", onClick: no }, "とじる")) },
  { id: "gain", is: ["stage:gain"], file: `${V}ui/notice.tsx`, name: "祝いの札", person: false, fx: true, el: (C, S) => h(function Gain() { const n = C.useNotices4(); S.once(() => n.celebrate({ title: "レベルが上がったよ", rows: [{ art: "/tip/bird-s.webp", label: "デイリー依頼" }], quick: true })); return n.node; }) },
  { id: "arrive", is: ["stage:arrive"], file: `${V}arrive/Arrive.tsx`, name: "島に着くまで", person: false, el: (C) => h(C.default, { p: 0.4, out: false, still: true, weak: false, hero: null, late: true, onRetry: no, onBack: no }) },
  { id: "depart", is: ["stage:depart"], file: `${V}depart/Depart4.tsx`, name: "旅に出る場面", person: false, el: (C) => h(C.default, { to: { city: "tirana", name: "ティラナ", ride: "bus", rideName: "バス" }, who: null, out: 0, still: true, onSkip: no }) },
  { id: "opening", is: ["stage:opening"], name: "板を開いている途中", none: "まだ何も描かれていない" },
  { id: "flying", is: ["stage:flying"], name: "案内鳥が飛んで来る", none: "島の描き手（キャンバス）だけの場面" },
  { id: "unveil", is: ["stage:unveil"], name: "布が落ちる", none: "島の描き手（キャンバス）だけの場面", look: { state: "veil", do: [["near", "plot:white-stairs"], ["press", "布"]] } },
  { id: "far", is: ["stage:far"], name: "全景", none: "島の描き手（キャンバス）と枠のボタンだけ", look: { state: "life", do: [["far"]] } },
];

/** 画面の母数（型の並びから引く。種類を1つ足すと、行を書くまで赤） */
export function wanted(edit = (f, t) => t) {
  const ts = createRequire(join(ROOT, "site/package.json"))("typescript");
  const typeOf = (file, name) => {
    const text = edit(file, readFileSync(join(ROOT, file), "utf8"));
    let hit = null;
    const go = (n) => (ts.isTypeAliasDeclaration(n) && n.name.text === name ? (hit = n.type) : ts.forEachChild(n, go));
    go(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    if (!hit) throw new Error(`${file} に型 ${name} が無い`);
    return ts.isUnionTypeNode(hit) ? [...hit.types] : [hit];
  };
  const lit = (t) => (ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal) ? t.literal.text : null);
  const boards = typeOf(`${V}slot4.ts`, "Board4").map(lit).filter(Boolean);
  const tabs = typeOf(`${V}slot4.ts`, "HobbyTab4").map(lit);
  const sheets = typeOf(`${V}Isle4.tsx`, "Sheet4").map((t) => t.members.find((m) => m.name.getText() === "kind")).map((m) => lit(m.type));
  const stages = typeOf(`${V}ui/layer4.ts`, "Stage4").map(lit);
  if (boards.length < 10 || sheets.length < 3 || stages.length < 10 || [...tabs, ...sheets, ...stages].includes(null)) throw new Error("画面の母数を読み取れない");
  return [
    ...boards.map((b) => `board:${b}`), ...sheets.filter((k) => k !== "board").map((k) => `sheet:${k}`), ...stages.map((k) => `stage:${k}`),
    ...HOBBY.flatMap((id) => tabs.filter((t) => (id === "pet" ? t !== "quest" : t !== "care")).map((t) => `board:hobby:${id}:${t}`)),
  ];
}

/** 部品と、台本の表を読む（`ids` を渡すと、その画面の部品だけ） */
export async function load(R, ids = null) {
  R.script = await R.imp(`${V}story/script.ts`);
  R.moments = await R.imp(`${V}story/moments.data.ts`);
  R.plots = (await R.imp("functions/src/game/v4/photo.ts")).landmarks4().map((m) => m.plot.id);
  const [C, X, Q, GM, A, B] = await Promise.all(["functions/src/game/v4/cook.ts", "functions/src/game/v4/content4.ts", "functions/src/game/v4/quiz.gen.ts", "site/content/game.ts", "site/content/apps.ts", "site/content/recipes.ts"].map(R.imp));
  const T4 = { recipe: C.RECIPES4, trip: X.CITIES4, dish: Q.QUIZ_DISHES4, pet: GM.PETS };
  const [pick, pics, menu, bought] = await Promise.all([`${V}world/cook/pick.ts`, `${V}pics.ts`, `${V}Menu4.tsx`, `${V}screens/place/bought4.tsx`].map(R.imp));
  R.world = { dishes4: pick.dishes4, dishPic4: pics.dishPic4, lockLine4: menu.lockLine4, boughtRows4: bought.boughtRows4 };
  R.names = { item: (kind, id) => (kind === "recipe" ? B.recipeBySlug(id) : T4[kind].find((x) => x.id === id)).name, app: (id) => A.appBySlug(id).name };
  /* 施設の頭の「効いているアプリ」は、開いている板のくらしから読む（本物は `Isle4.tsx` が渡す） */
  R.board = await R.imp(`${V}screens/place/buffs4.tsx`);
  const [lead, now, follow, named] = await Promise.all(["lead4", "now", "follow", "named"].map((f) => R.imp(`${V}story/${f}.ts`)));
  R.lead = { lead, now, follow, named };
  R.comp = {};
  for (const s of SCREENS) if (s.file && (!ids || ids.includes(s.id))) R.comp[s.file] ??= await R.imp(s.file);
  return R;
}

/**
 * その人が見ている画面。送った操作は口まで届き、返ってきた答えで描き直す。
 * @param s 画面（`SCREENS` の1行。`fx` は、効果が走って初めて出る画面の印）
 * @param who `R.view()` の答え（人に関わらない画面は null）
 */
export function stage(R, s, who, item = null) {
  const S = {
    me: who?.me ?? null, sent: [], said: [], went: [], seen: false,
    once: (f) => S.seen || ((S.seen = true), f()),
    open: (x) => void S.went.push(x), route: (x) => void S.went.push(x), notice: (n) => void S.said.push(n),
    send: async (body, before) => {
      /* 見るだけの人（`call` が無い）には、答えが返らない（送った中身だけ控える） */
      if (who && !who.call) return S.sent.push({ body }), new Promise(() => {});
      S.M.wait++;
      const r = JSON.parse(JSON.stringify(await who.call(body).finally(() => S.M.wait--)));
      S.sent.push({ body, r });
      await before?.(r);
      if (r.me) S.me = r.me;
      return r;
    },
    bought: (R1) => R1.world.boughtRows4(S.me, "recipe", R1.now, S.open),
    place: () => ({ view: S.me, busy: false, send: S.send, api: S.api, notice: S.notice, onBack: S.open, onRoute: S.route, onEat: S.open }),
  };
  S.api = { act: S.send, me: async () => ({ ok: true, me: S.me }) };
  S.M = mount(h(function Host() { return s.el(R.comp[s.file], S, item, R); }), { effects: !!s.fx });
  return S;
}
