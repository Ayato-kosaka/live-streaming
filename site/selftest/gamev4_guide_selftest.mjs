/**
 * **行き止まりの画面が無いか。**（何も無い・いっぱい・まだ始めていない、のときの案内。`ui/guide4.tsx`）
 *
 *     node site/selftest/gamev4_guide_selftest.mjs
 *     BREAK=shutdoor node site/selftest/gamev4_guide_selftest.mjs     # わざと壊して赤にする
 *
 * 口の本体で作った8つのくらし（始めたて・何も持っていない・コイン0・編集所がいっぱい・何でもある、など）で、施設と板の札を全部描く。
 *
 * | 足 | 何を見るか |
 * | --- | --- |
 * | dead | どの画面・どの札にも、押せるもの（品・ボタン・道）が1つはある（戻る・遊び方・札の切り替え・付箋は数えない） |
 * | shut | 道を引く先が、いま開いている施設（まだ始めていない施設へは送らず、始め方を言う） |
 * | list | 中身の無い一覧（空の `<ul>`）を描いていない |
 * | old | 1行だけの空の案内（`pl4-empty`・`u5-empty`）と、手で書いた「◯◯を始めると」が残っていない（作り替え中の画面だけ名指しで残す） |
 *
 * 終了コード: 0 = 通った／1 = 落ちた／2 = 見張れない。
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { React, SITE, ast, read, report, stage4, textOf, ts, walk } from "./parts4.mjs";
import { views4 } from "./views4.mjs";

const V4 = "components/game/v4";
const P = `${V4}/screens/place`;
const { views } = await views4(["new", "empty", "poor", "full", "rich", "mid", "max", "stall"]);
/* 図鑑とお世話は、始めていない趣味でも開ける */
const HOBBIES = ["travel", "cook", "gourmet", "photo", "pet"];

/** 描く画面: [名前, 部品, 足す引数, 札の初めの値（コードの初めの値 → 開く札）] */
const SCENES = [
  ...["buy", "sell", "mine"].map((t) => [`市場（${t}）`, `${P}/MarketPlace4.tsx`, {}, ["buy", t]]),
  ...["buy", "sell"].map((t) => [`売店（${t}）`, `${P}/Store4.tsx`, {}, ["buy", t]]),
  ["レシピ屋", `${P}/RecipeShop4.tsx`, {}],
  ["ペットの家", `${P}/PetHouse4.tsx`, {}],
  ["乗り場", `${P}/Station4.tsx`, {}],
  ["編集所", `${P}/EditRoom4.tsx`, {}],
  ["デイリー依頼", `${V4}/screens/Daily4.tsx`, { opened: () => {} }],
  ...["all", "food", "dish", "media", "rare", "tool"].map((t) => [`持ち物（${t}）`, `${V4}/screens/Bag4.tsx`, { tab: t, jewels: 0 }]),
  ...HOBBIES.map((id) => [`図鑑（${id}）`, `${V4}/screens/hobby/Hobby4.tsx`, { id, tab: "book" }]),
  ...["mastery", "quest"].flatMap((tab) => HOBBIES.map((id) => [`${tab}（${id}）`, `${V4}/screens/hobby/Hobby4.tsx`, { id, tab }])),
  ["お世話", `${V4}/screens/hobby/Hobby4.tsx`, { id: "pet", tab: "care" }],
];
/** 古い案内が残っていてよい所（島の中の遊びへの作り替えと一緒に消える。`facility4` は作り替え中の画面が使う `Soon4`） */
const OLD = new Map([
  ["screens/place/Eatery4.tsx", 3],
  ["screens/place/Kitchen4.tsx", 1],
  ["screens/place/facility4.tsx", 1],
]);
/** 押せても「次にすること」ではないもの（戻る・閉じる・遊び方・札・付箋） */
const CHROME = /class="(?:hp4-q|u4-x|u4-back)[" ]|role="tab"|aria-label="[^"]*(?:戻る|とじる|閉じる)"|class="[^"]*\bfs4-/;

const FILES = readdirSync(join(SITE, V4), { recursive: true })
  .map((f) => String(f).replaceAll("\\", "/"))
  .filter((f) => /\.tsx$/.test(f) && !/Bench/.test(f))
  .sort();
const seen = new Map();
/** 古い案内の数 */
function olds(rel, src) {
  const key = `${rel}\0${src}`;
  if (!seen.has(key)) {
    let n = 0;
    if (/[pu][l5][4]?-empty|ea4-none|を始めると/.test(src))
      walk(ast(rel, src), (x) => {
        const t = ts.isStringLiteralLike(x) || ts.isJsxText(x) ? x.text : ts.isTemplateExpression(x) ? [x.head.text, ...x.templateSpans.map((s) => s.literal.text)].join("◯") : "";
        if (/(?:^|\s)(?:pl4-empty|u5-empty|pl4-full|ea4-none)(?:\s|$)/.test(t) || /^[^。]{0,8}を始めると(?:使え|入れ|始め)/.test(t.trim())) n++;
      });
    seen.set(key, n);
  }
  return seen.get(key);
}

function run(swap) {
  const bad = { dead: [], shut: [], list: [], old: [] };
  let n = 0;
  const no = () => {};
  const auth = { "@/lib/auth": { useAuth: () => ({ user: null, token: async () => null }) } };
  const stages = new Map();
  /* 札は中の状態なので、`useState` の初めの値を差し替えて開いた札で描く */
  const at = (tab) => {
    const key = tab?.join() ?? "";
    if (!stages.has(key)) stages.set(key, stage4({ swap, stub: { ...auth, ...(tab ? { react: { ...React, useState: (v) => React.useState(v === tab[0] ? tab[1] : v) } } : {}) } }));
    return stages.get(key);
  };
  for (const [name, file, more, tab] of SCENES) {
    const S = at(tab);
    const { openOf4 } = S.load(`${V4}/places4.ts`);
    const C = S.load(file).default;
    for (const [who, view] of Object.entries(views)) {
      const html = S.html(S.h(C, { view, busy: false, send: no, api: { me: no, act: no }, notice: no, onBack: no, onClose: no, close: no, open: no, onRoute: no, onHold: no, depart: no, ...more }));
      const where = `${name}・${who}`;
      const press = [...html.matchAll(/<(button|a)\b[^>]*>/g)].map((m) => m[0]).filter((t) => !/ disabled=""/.test(t) && !CHROME.test(t));
      n += 3;
      if (!press.length) bad.dead.push(`${where}: 押せるものが無い（${textOf(html).slice(-40)}）`);
      for (const m of html.matchAll(/data-route="([^"]+)"/g)) {
        n++;
        const o = openOf4(view, m[1]);
        if (o.open === false) bad.shut.push(`${where}: まだ始めていない ${m[1]} へ送る`);
      }
      if (/<ul\b[^>]*><\/ul>/.test(html)) bad.list.push(`${where}: 中身の無い一覧 ${/<ul\b[^>]*><\/ul>/.exec(html)[0]}`);
      if (process.env.SHOW) console.log(where, press.length, press.length < 4 ? press.join() : '', [...html.matchAll(/data-guide="([^"]+)"/g)].map((m) => m[1]).join());
    }
  }
  for (const f of FILES) {
    const rel = `${V4}/${f}`;
    const k = olds(rel, swap.get(rel) ?? read(rel));
    const may = OLD.get(f) ?? 0;
    n++;
    if (k !== may) bad.old.push(`${f}: 古い案内が ${k}（決めた数は ${may}。空の案内は GuideTo4 を使う。減ったらこの表も減らす）`);
  }
  return { ...bad, n };
}

await report({
  title: "行き止まりの画面が無いか",
  legs: ["dead", "shut", "list", "old"],
  run,
  least: 400,
  controls: [
    ["line", "dead", `${V4}/ui/guide4.tsx`, "open.map((x, i) =>", "open.slice(9).map((x, i) =>"],
    ["shutdoor", "shut", `${V4}/ui/guide4.tsx`, "return o?.open === false ? o.hobby : null;", "return null;"],
    ["emptylist", "list", `${V4}/screens/hobby/Hobby4.tsx`, "{x.tricks.learned.length ? (", "{x ? ("],
    ["oneline", "old", `${P}/MarketPlace4.tsx`, "<GuideTo4 g={bare} {...road} />", '<><p className="pl4-empty">拾った物や料理を並べられるよ</p><GuideTo4 g={bare} {...road} /></>'],
  ],
});
