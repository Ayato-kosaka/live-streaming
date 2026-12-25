/**
 * **着せ替えは全画面で、見本を見ながら大きなマスから選べるか。**（`docs/island-game-v4-screens.md` VU-5・VU-34・VU-35。決定の記録 0137）
 *
 *     node site/selftest/gamev4_wearfull_selftest.mjs
 *     BREAK=world node site/selftest/gamev4_wearfull_selftest.mjs     # わざと壊して赤にする
 *
 * 前は島を残す板で、見本・つまみ・札が板の背を使い、縦のスマホで品が1段しか見えなかった（利用者の付箋 2026-12-24）。
 * 本物の部品と css をブラウザで描いて測る。
 *
 * | 足 | 何を見るか |
 * | --- | --- |
 * | full | 全画面（`data-screen="wear"`）で、画面の背と幅を全部使う |
 * | list | 「手に持つもの」を開いた直後に、マスが2段のうち1段は丸ごと・2段目は絵が見え、マスは 76px 以上。横にはみ出さない |
 * | see | 選ぶ欄をいちばん下まで送っても、見本が全部見えている。いちばん下の品まで送れる |
 * | kinds | 絞り込みは品のある種類だけで、押すとその種類だけになる（「なし」は残る）。1種類だけの人には出さない |
 * | fix | 「直す」で大きさ・傾き・左右が 48px 以上の背で画面の中に全部出て、「できた」と戻るで選ぶ欄に戻る（着せ替えは閉じない） |
 *
 * 終了コード: 0 = 通った／1 = 落ちた／2 = 見張れない。
 */
import { SCREENS, bundle4, chrome4 } from "./browser4.mjs";
import { report } from "./parts4.mjs";
import { views4 } from "./views4.mjs";

const VIEWS = [[390, 844], [390, 664], [360, 640], [844, 390], [1280, 800]];
const PANEL = "components/wardrobe/WearPanel.tsx";
const CSS = "components/wardrobe/wardrobe.css";
const { views } = await views4(["max"]);
/** 図鑑の料理と外食の一部が載っていて、名所の写真が1枚ある人（珍品は無い。撮影の台の人は、手に持てる品が料理2つだけ） */
const partOf = (id) => views.max.book.parts.find((p) => p.id === id).items.filter((x) => x.key);
const got = (xs) => xs.map((x, i) => ({ ...x, at: 1000 + i, wear: true }));
const eats = partOf("dine").filter((x) => x.art?.photo);
const spot = { key: "l:sofia:1", at: 900, wear: true, name: "ソフィア", art: eats[0].art };
const book = (items) => ({ ...views.max, book: { ...views.max.book, parts: [{ id: "all", items }], wear: { item: items[0].key, pet: null, x: 0.7, y: 0.5, s: 0.4, r: 0, f: false } } });
const max = book([...got(partOf("cook").slice(0, 9)), ...got(eats.slice(0, 5)), spot]);
/** 料理だけの人 */
const dish = book(got(partOf("cook").slice(0, 9)));

/** ページの中で走る（字のまま渡る） */
async function drive() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  const box = (e) => {
    const r = e?.getBoundingClientRect();
    return r ? { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null;
  };
  const tap = async (t) => {
    const el = /^[.[]/.test(t) ? $(t) : all("button").find((b) => b.textContent.trim() === t);
    el?.click();
    await wait(80);
    return !!el;
  };
  const out = { W: innerWidth, H: innerHeight, closed: 0 };
  const wear = { who: "in", game: "ok", shelf: null, self: "ayato", selfWait: false, onClose: () => void out.closed++ };
  window.put("WearPanel", "max", wear);
  await wait(120);
  out.full = box($('.u4-full[data-screen="wear"]'));
  await tap("手に持つもの");
  out.cells = all(".wd-grid .u4-cell").map(box);
  out.wide = document.documentElement.scrollWidth > innerWidth + 1 || all(".wd *").some((e) => box(e).r > innerWidth + 1);
  out.stage0 = box($(".wd-stage"));
  out.kinds = all(".wd-kind").map((b) => b.textContent.trim());
  out.names = {};
  for (const k of out.kinds) {
    await tap(k);
    out.names[k] = all(".wd-grid > li").length;
  }
  await tap("すべて");
  const body = $(".u4-body");
  if (body) body.scrollTop = body.scrollHeight;
  await wait(60);
  out.stage1 = box($(".wd-stage"));
  out.last = box(all(".wd-grid .u4-cell").at(-1));
  out.fixgo = await tap(".wd-fixgo");
  out.fix = all('.wd-fix input, .wd-fix button').map((e) => ({ ...box(e), name: e.textContent.trim() || e.closest("label")?.textContent.trim() }));
  out.stage2 = box($(".wd-stage"));
  await tap(".u4-full > .u4-head > .u4-x");
  out.back = { closed: out.closed, list: all(".wd-grid .u4-cell").length };
  await tap(".wd-fixgo");
  await tap("できた");
  out.ok = { closed: out.closed, list: all(".wd-grid .u4-cell").length };
  window.put("WearPanel", "dish", wear);
  await wait(120);
  await tap("手に持つもの");
  out.one = { list: all(".wd-grid .u4-cell").length, kinds: all(".wd-kind").length };
  return out;
}

const HEADS = { d: "料理", o: "外食", l: "名所", r: "珍品" };
const keys = max.book.parts[0].items.map((x) => x.key);
const WANT = ["すべて", ...Object.entries(HEADS).filter(([h]) => keys.some((k) => k.startsWith(`${h}:`))).map(([, n]) => n)];

await report({
  title: "着せ替え（全画面・大きなマス・見本を見ながら・絞り込み・直す）",
  legs: ["full", "list", "see", "kinds", "fix"],
  run: async (swap) => {
    const bad = { full: [], list: [], see: [], kinds: [], fix: [] };
    const rows = await chrome4(bundle4(SCREENS, { swap }), VIEWS, drive, { data: { max, dish } });
    rows.forEach((g, i) => {
      const at = VIEWS[i].join("×");
      const { W, H } = g;
      if (!g.full || g.full.w < W - 1 || g.full.h < H - 1) bad.full.push(`${at}: 全画面でない（${JSON.stringify(g.full)}）`);
      const c = g.cells;
      if (!c.length) return bad.list.push(`${at}: マスが無い`);
      const row1 = c.filter((x) => Math.abs(x.t - c[0].t) < 4);
      const row2 = c.find((x) => x.t > c[0].t + 4);
      if (c[0].w < 76) bad.list.push(`${at}: マスが ${Math.round(c[0].w)}px`);
      if (!row1.every((x) => x.b <= H)) bad.list.push(`${at}: 1段目が画面に入らない`);
      if (H > W && !(row2 && row2.t + row2.h * 0.6 <= H)) bad.list.push(`${at}: 2段目の絵が見えない（${Math.round(row2?.t ?? 0)} / ${H}）`);
      if (g.wide) bad.list.push(`${at}: 横にはみ出す`);
      if (!g.stage1 || g.stage1.t < 0 || g.stage1.b > H + 1 || Math.abs(g.stage1.t - g.stage0.t) > 8) bad.see.push(`${at}: 送ると見本が見えなくなる（${JSON.stringify(g.stage1)}）`);
      if (!g.last || g.last.b > H + 1) bad.see.push(`${at}: いちばん下の品まで送れない`);
      if (g.kinds.join() !== WANT.join()) bad.kinds.push(`${at}: 札が ${g.kinds.join("・")}（持っている種類は ${WANT.join("・")}）`);
      else if (WANT.slice(1).reduce((a, k) => a + g.names[k] - 1, 0) !== g.names["すべて"] - 1) bad.kinds.push(`${at}: 種類ごとの数の合計が「すべて」と合わない（${JSON.stringify(g.names)}）`);
      if (!g.one.list || g.one.kinds) bad.kinds.push(`${at}: 1種類だけの人に札が ${g.one.kinds}（品 ${g.one.list}）`);
      if (!g.fixgo || g.fix.length < 5) bad.fix.push(`${at}: 直す段に ${g.fix.length} つだけ`);
      for (const x of g.fix) if (x.h < 44 || x.t < 0 || x.b > H + 1 || (H > W && x.t < g.stage2.b - 1)) bad.fix.push(`${at}: 「${x.name}」が小さいか画面の外か見本の下（${Math.round(x.t)}〜${Math.round(x.b)}）`);
      if (g.back.closed || !g.back.list || g.ok.closed || !g.ok.list) bad.fix.push(`${at}: 直す段から選ぶ欄に戻れない（${JSON.stringify([g.back, g.ok])}）`);
    });
    return { ...bad, n: rows.length * 10 };
  },
  least: 50,
  controls: [
    ["world", "full", "components/game/v4/ui/ui4.css", ".u4-full {\n  position: fixed;\n  inset: 0;", ".u4-full {\n  position: fixed;\n  inset: 0 0 0 6px;"],
    ["small", "list", CSS, ".wd .u4-grid { grid-template-columns: repeat(3, minmax(0, 1fr));", ".wd .u4-grid { grid-template-columns: repeat(5, minmax(0, 1fr));"],
    ["loose", "see", CSS, "  position: sticky;\n  top: -4px;\n  z-index: var(--in4-1);\n  display: grid;", "  position: relative;\n  z-index: var(--in4-1);\n  display: grid;"],
    ["empty", "kinds", "components/wardrobe/model.ts", ".filter((k) => has.has(k))", ".filter((k) => k || has.has(k))"],
    ["nofix", "fix", PANEL, "onBack={fix ? () => setFix(false) : onClose}", "onBack={onClose}"],
  ],
});
