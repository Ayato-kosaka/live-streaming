/**
 * **施設と持ち物の画面を本物の口の答えで描いて、スマホの大きさで測る。**
 *
 *     node site/selftest/gamev4_panels_fit_selftest.mjs
 *     BREAK=fold node site/selftest/gamev4_panels_fit_selftest.mjs     # わざと壊して赤にする
 *
 * 市場の「出している物」で、売り上げと期限が並ぶ行だけ、ボタンが「取り下／げる」と2行に折れていた。押せる字がそろっている状態で
 * しか起きないので、状態（`views4.mjs`。口の本体 `serve4` の答え）ごとに画面を開き、そのまま測る。
 *
 * | 足 | 何を見るか |
 * | --- | --- |
 * | fold | ボタンの字が語の途中で折れない・画面からはみ出さない。カードの名前の行末に1字だけ残らない（360・390） |
 *
 * 終了コード: 0 = 通った／1 = 落ちた／2 = 見張れない。
 */
import { SCREENS, bundle4, chrome4 } from "./browser4.mjs";
import { report } from "./parts4.mjs";
import { views4 } from "./views4.mjs";

const { views } = await views4();
const P = "components/game/v4/screens/place";

/** [画面, 状態, 開いてから押す字] */
const SCENES = [
  ["MarketPlace4", "stall", ["出している物"]],
  ["MarketPlace4", "new", []],
  ["Station4", "stall", []],
  ["Station4", "rich", []],
  ["Station4", "bought", []],
  ["Store4", "rich", []],
  ["RecipeShop4", "bought", []],
  ["PetHouse4", "rich", []],
  ["PetHouse4", "bought", ["迎える"]],
  ["PetHouse4", "empty", []],
  ["EditRoom4", "rich", []],
  ["EditRoom4", "full", []],
  ["Bag4", "empty", ["料理"]],
];

/** ページの中で走る（字のまま渡る） */
async function drive(scenes) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const W = document.documentElement.clientWidth;
  const out = [];
  const lines = (node, from, to) => {
    const r = document.createRange();
    r.setStart(node, from);
    r.setEnd(node, to);
    return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size;
  };
  for (const [name, state, taps] of scenes) {
    window.put(name, state, {});
    await wait(60);
    for (const t of taps) {
      const el = [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === t).at(-1);
      if (!el) out.push({ at: `${name}/${state}`, leg: "fold", say: `「${t}」が押せない` });
      el?.click();
      await wait(60);
    }
    let n = 0;
    for (const b of document.querySelectorAll(".u4-btn")) {
      const box = b.getBoundingClientRect();
      if (!box.width) continue;
      n++;
      const say = b.textContent.trim();
      if (box.left < -0.5 || box.right > W + 0.5) out.push({ at: `${name}/${state}`, leg: "fold", say: `ボタン「${say}」が画面からはみ出す（${Math.round(box.left)}〜${Math.round(box.right)}／${W}）` });
      const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) for (const m of w.currentNode.data.matchAll(/[^\s、。]+/g)) if (lines(w.currentNode, m.index, m.index + m[0].length) > 1) out.push({ at: `${name}/${state}`, leg: "fold", say: `ボタンの「${m[0]}」が途中で折れる` });
      const r = document.createRange();
      r.selectNodeContents(b);
      if (r.getBoundingClientRect().width > box.width) out.push({ at: `${name}/${state}`, leg: "fold", say: `ボタン「${say}」の字が、ボタンからはみ出す` });
    }
    for (const b of document.querySelectorAll(".st4-card b")) {
      const t = b.firstChild;
      if (t?.nodeType !== 3 || t.data.length < 3) continue;
      n++;
      const all = lines(t, 0, t.data.length);
      const but = lines(t, 0, t.data.length - 1);
      if (all > but) out.push({ at: `${name}/${state}`, leg: "fold", say: `「${t.data.replace(/\u200b/g, "")}」の最後の1字だけが次の行に落ちる` });
    }
    out.push({ n });
  }
  return out;
}

const SIZES = [
  [360, 740],
  [390, 844],
];

await report({
  title: "施設と持ち物の画面を、スマホの大きさで測る",
  legs: ["fold"],
  run: async (swap) => {
    /* `word-break: auto-phrase` が効かない端末と同じにして測る（iPhone では効かず、語の途中で折れる） */
    const b = bundle4(SCREENS, { swap });
    b.css = b.css.replaceAll("auto-phrase", "normal");
    const got = await chrome4(b, SIZES, drive, { data: views, arg: SCENES });
    const bad = { fold: [] };
    let n = 0;
    got.forEach((rows, i) => rows.forEach((r) => (r.leg ? bad[r.leg].push(`${SIZES[i][0]} ${r.at}: ${r.say}`) : (n += r.n))));
    return { ...bad, n };
  },
  least: 80,
  controls: [["fold", "fold", "components/game/v4/ui/ui4.css", "  min-width: min-content;\n  word-break: keep-all;\n", "  min-width: 48px;\n"]],
});
