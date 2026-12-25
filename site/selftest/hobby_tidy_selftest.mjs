/**
 * **サーバーが画面の知らない種類・欠けた欄を返しても、趣味の画面が落ちない。**（決定の記録 0113・`docs/island-game-v4.md` V-X08-8）
 *
 *     node site/selftest/hobby_tidy_selftest.mjs
 *     BREAK=notidy node site/selftest/hobby_tidy_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## なぜ要るか（2026-12-22 の端末の記録）
 *
 * 前の日から開いていた画面で、趣味の画面が2度落ちていた（`reading 'stars'`・`reading 'what'`）。口は先に新しくなり、
 * 「増えるもの」の新しい種類（料理 `dish`）を返したのに、古い画面はそれを知らなかった。種類を足すたびに同じことが起きる。
 *
 * ## 足（6本。本物の部品をその場で組み立て、画面ごと描く）
 *
 *  1. plain    ふつうの答えで、5つの趣味 × 全部の札が描ける（梯子・図鑑・島クエスト・お世話の中身が出る）
 *  2. kinds    知らない種類（増えるもの・能力・島クエストの行・図鑑の項目・料理の在りか）が混ざっても描ける。知っているものは出たまま
 *  3. holes    欄が欠けた・null・型の違う答えでも描ける
 *  4. gone     趣味の行そのものが無い答えでも、空の画面にせず、戻れる1枚を出す
 *  5. notice   レベルが上がったときの祝いの行（`hobbyGainRows4`）も、知らない種類で落ちない
 *  6. where    届いた段でも、まだ買っていない行き先・レシピ、建っていない名所があれば「済み」と言わず「開いた」と、どうすると手に入るかを
 *              出す。全部手にあれば「済み」。祝いの行は、レベルが届いてもまだ並ばないものを増えたと言わない（2026-12-22 の点検。
 *              レベルだけで「済み」と出て、乗り場では鍵つきだった）
 *
 * 0=通った / 1=落ちた / 2=見張れない
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { transpile } from "./tscache.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const HOBBY = join(SITE, "components", "game", "v4", "screens", "hobby");
const req = createRequire(join(SITE, "package.json"));
const stop = (why) => {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
};
let ts, React, server;
try {
  ts = req("typescript");
  React = req("react");
  server = req("react-dom/server");
} catch (e) {
  stop(`site の依存が無い（${e.message}）`);
}

/** TS・TSX をその場で組み立てて読む。`@/` と拡張子の無い道を解き、CSS は空にする。`edit` は対照の書き換え */
function world(edit = {}) {
  const cache = new Map();
  const portal = { ...req("react-dom"), createPortal: (x) => x };
  const find = (base) => ["", ".ts", ".tsx", ".js", "/index.ts", "/index.tsx"].map((e) => base + e).find((p) => existsSync(p) && /\.\w+$/.test(p));
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    if (file.endsWith(".json")) return (mod.exports = JSON.parse(readFileSync(file, "utf8")));
    let src = readFileSync(file, "utf8");
    for (const [from, to] of edit[file] ?? []) {
      if (!src.includes(from)) stop(`対照の元の字が ${file} に無い: ${from.slice(0, 50)}`);
      src = src.replace(from, to);
    }
    const out = transpile(ts, src, { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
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

/* 板は `document.body` へ出す。描く先は見ないので、名前だけ置く */
globalThis.document = { body: {} };

const IDS = ["travel", "cook", "gourmet", "photo", "pet"];
const tabsOf = (id) => ["mastery", "book", id === "pet" ? "care" : "quest"];
const row = (id, gains) => ({ id, open: true, by: null, level: 2, xp: 40, into: 10, need: 30, ladder: [{ level: 1, gains: [] }, { level: 2, gains: [{ kind: "star", n: 2 }] }, { level: 3, gains }] });
const PARTS = { cook: "cook", gourmet: "dine", photo: "sight", travel: "trip", pet: "pet" };
const KIND = { travel: "tripSlot", cook: "stove", gourmet: "editSlot", photo: "landmark" };

/** 建設中の名所（同時に4軒。V-F02-4） */
const PLOTS4 = [
  { id: "white-stairs", name: "ピラミッドの白い大階段", have: 60, need: 200, likes: ["d:assassins-pasta"], shot: null },
  { id: "queue-diner", name: "行列の食堂", have: 20, need: 200, likes: ["m:tomato"], shot: null },
  { id: "cobble-street", name: "石だたみの通り", have: 0, need: 200, likes: [], shot: "l:white-stairs" },
  { id: "statue-bridge", name: "像の橋", have: 199, need: 200, likes: ["o:souvlaki"], shot: null },
];

/** ふつうの答え */
const good = () => ({
  resident: { level: 5 },
  story: { open: [], done: [], items: [] },
  levels: [],
  hobbies: IDS.map((id) => row(id, [{ kind: "skill", id: "carry" }, { kind: "pets", n: 3 }, { kind: "city", id: "sofia", name: "ソフィア", food: "tomato" }])),
  book: { parts: IDS.map((id) => ({ id: PARTS[id], got: 1, of: 2, items: [{ key: "r:rose", at: 1, name: "バラ", n: 2, src: { date: "2026-12-01", v: "abcdefghijk" }, items: [{ key: "m:tomato", at: 1, name: "トマト" }] }, { key: null, at: null }] })) },
  coop: { rows: Object.entries(KIND).map(([hobby, kind]) => ({ kind, hobby, now: 1, next: 2, max: 4, ratio: 0.5, have: 3, need: 9, by: ["cook"], plot: null })), plots: PLOTS4 },
  asks: { can: { cook: ["d:assassins-pasta", "d:tomato-soup"], dine: ["o:souvlaki"], pick: ["m:tomato"] }, ev: {} },
  pet: { cap: 3, have: 1, pets: [{ id: "kuro", name: "クロ", art: "pet-kuro", bond: 3, energy: { v: 1, max: 5 }, full: { v: 2, max: 5, low: false }, tricks: { learned: ["sit"], next: { id: "paw", n: 1, need: 3 } } }], trickNames: [{ id: "sit", name: "おすわり" }, { id: "paw", name: "おて" }] },
});

const props = (view, id, tab) => ({ view, id, tab, busy: false, send: async () => ({}), api: { me: async () => ({}), act: async () => ({}) }, close() {}, open() {} });

function legs(edit) {
  const load = world(edit);
  const Screen = load(join(HOBBY, "Hobby4.tsx")).default;
  const lib = load(join(HOBBY, "hobby4.ts"));
  const draw = (view, id, tab) => server.renderToStaticMarkup(React.createElement(Screen, props(view, id, tab)));
  /** 全部の趣味 × 札を描く。落ちた所を返す */
  const sweep = (view, need = () => null) => {
    for (const id of IDS) {
      for (const tab of tabsOf(id)) {
        let html;
        try {
          html = draw(view, id, tab);
        } catch (e) {
          return `${id} の ${tab} で落ちた: ${String(e.message).split("\n")[0]}`;
        }
        if (html.length < 200) return `${id} の ${tab} が空（${html.length} 字）`;
        const bad = need(html, id, tab);
        if (bad) return `${id} の ${tab}: ${bad}`;
      }
    }
    return true;
  };
  const has = (html, words) => words.find((w) => !html.includes(w));
  const see = (html, id, tab) => {
    const miss = has(html, tab === "mastery" ? ["ソフィア", "3匹"] : tab === "book" ? ["バラ"] : tab === "care" ? ["クロ", "おすわり", "おて"] : id === "photo" ? ["島のみんなで建てています", ...["white-stairs", "queue-diner", "cobble-street", "statue-bridge"].map((x) => `data-plot="${x}"`)] : ["次に増えるもの"]);
    return miss ? `「${miss}」が出ていない` : null;
  };
  const out = {};
  out.plain = sweep(good(), see);

  const odd = good();
  for (const h of odd.hobbies) {
    h.ladder[2].gains.push({ kind: "balloon", id: "x" }, { kind: "skill", id: "fly" }, { kind: "dish", id: null, name: null, photo: null, where: "moon" }, { kind: "star" }, { kind: "recipe", id: "no-such-dish" });
    h.ladder[1].gains.push({ kind: "balloon" });
  }
  for (const p of odd.book.parts) p.items.push({ key: "z:unknown", at: 1 }, { key: "d:no-such-dish", at: 1, n: 3 }, { key: null, at: null, how: "gift" });
  odd.coop.rows.unshift({ kind: "tower", hobby: "travel", now: 1, next: 2, ratio: 0, by: ["fly"] });
  odd.coop.rows[1].by.push("fly");
  odd.coop.plots = [...odd.coop.plots.map((p) => ({ ...p, likes: [...p.likes, "z:unknown", "d:no-such-dish"] })), null, { id: "moon" }];
  odd.asks = { can: { cook: ["d:no-such-dish"], fly: ["z:x"], dine: null }, ev: null };
  odd.pet.pets[0].tricks.learned.push("fly");
  out.kinds = sweep(odd, see);

  out.holes = (() => {
    const cases = {
      "図鑑・島クエスト・ペットの欄が無い": (v) => (delete v.book, delete v.coop, delete v.pet, delete v.story),
      "梯子が無い": (v) => v.hobbies.forEach((h) => delete h.ladder),
      "段の中身が無い": (v) => v.hobbies.forEach((h) => (h.ladder = [{ level: 1 }, null, { level: 3, gains: [null, {}, "x"] }])),
      "項目の並びが無い": (v) => (v.book.parts = v.book.parts.map(({ id }) => ({ id }))),
      "項目が欠けている": (v) => v.book.parts.forEach((p) => (p.items = [null, {}, { key: "r:rose", src: {}, art: {} }, { key: "d:x", items: null }])),
      "島クエストの行が欠けている": (v) => (v.coop.rows = v.coop.rows.map(({ kind }) => ({ kind }))),
      "建設中の名所と名指しを返さない前の口": (v) => (delete v.coop.plots, delete v.asks),
      "建設中の名所の並びが並びでない": (v) => ((v.coop.plots = {}), (v.asks = [])),
      "ペットの欄が欠けている": (v) => (v.pet = { pets: [{ id: "kuro" }, null] }),
      "物語の欄が欠けている": (v) => (v.story = { items: ["recipe:no-such"] }),
      "並びが並びでない": (v) => ((v.book = { parts: {} }), (v.coop = { rows: 3 }), (v.pet = [])),
    };
    for (const [name, cut] of Object.entries(cases)) {
      const v = good();
      cut(v);
      const r = sweep(v);
      if (r !== true) return `${name}: ${r}`;
    }
    return true;
  })();

  out.gone = (() => {
    for (const v of [{}, { hobbies: null }, { ...good(), hobbies: [] }]) {
      const r = sweep(v, (html) => (html.replace(/<[^>]+>/g, "").includes("開き直してください") ? null : "戻れる1枚が出ていない"));
      if (r !== true) return r;
    }
    return true;
  })();

  out.notice = (() => {
    try {
      const rows = lib.hobbyGainRows4({ id: "cook", open: true, by: null, level: 3, ladder: [{ level: 2 }, { level: 3, gains: [{ kind: "balloon" }, null, { kind: "pets", n: 2 }] }] }, 1);
      return rows.length === 2 && rows.every((x) => x.art && x.label) ? true : `行が ${JSON.stringify(rows)}`;
    } catch (e) {
      return `落ちた: ${e.message}`;
    }
  })();
  out.where = (() => {
    const step = (id, gains) => {
      const v = good();
      v.hobbies = v.hobbies.map((h) => (h.id === id ? { ...h, ladder: [{ level: 1, gains }, { level: 3, gains: [] }] } : h));
      const html = draw(v, id, "mastery");
      /* 見える字だけを読む（札の title 属性にも同じ言葉が入るので、消えていても合格になった） */
      return html.slice(html.indexOf('data-state="done"'), html.indexOf('data-state="next"')).replace(/<[^>]*>/g, " ");
    };
    const city = (id, name, where) => ({ kind: "city", id, name, food: "tomato", ...(where ? { where } : {}) });
    const cases = [
      ["travel", [city("tirana", "ティラナ", "done"), city("skopje", "スコピエ", "shelf")], ["開いた", "レシピ屋で買える", "行ける"], ["済み"]],
      ["travel", [city("tirana", "ティラナ", "done"), { kind: "ride", id: "bus", name: "市バス" }], ["済み"], ["開いた"]],
      ["cook", [{ kind: "recipe", id: "biryani", where: "shelf" }], ["開いた", "レシピ屋で買える"], ["済み"]],
      ["cook", [{ kind: "recipe", id: "okonomiyaki", where: "wait", travel: 4 }], ["開いた", "旅歩きのレベル4で並ぶ"], ["済み"]],
      ["photo", [{ kind: "landmark", name: null, photo: null, where: "build" }], ["開いた", "島に建つと撮れる"], ["済み"]],
      ["photo", [{ kind: "landmark", name: "塔", photo: "/x.webp", where: "shot" }], ["済み", "撮った"], ["開いた"]],
      /* 在りかを返さない古い口: 落とさず、レベルの届いた段は前と同じ「済み」 */
      ["travel", [city("skopje", "スコピエ")], ["済み"], ["開いた"]],
    ];
    try {
      for (const [id, gains, yes, no] of cases) {
        const html = step(id, gains);
        const miss = yes.find((w) => !html.includes(w));
        const more = no.find((w) => html.includes(w));
        if (miss || more) return `${id} ${JSON.stringify(gains.map((g) => g.where ?? null))}: ${miss ? `「${miss}」が出ない` : `「${more}」が出る`}`;
      }
      const rows = lib.hobbyGainRows4({ id: "cook", open: true, by: null, level: 2, ladder: [{ level: 2, gains: [{ kind: "recipe", id: "biryani", where: "shelf" }, { kind: "recipe", id: "acqua-pazza", where: "wait", travel: 5 }] }] }, 1);
      if (rows.length !== 1 || !String(rows[0].note).includes("レシピ屋で買えるレシピ")) return `祝いの行が ${JSON.stringify(rows)}`;
      return true;
    } catch (e) {
      return `落ちた: ${e.message}`;
    }
  })();
  return out;
}

const LEGS = ["plain", "kinds", "holes", "gone", "notice", "where"];
const F = (n) => join(HOBBY, n);
/** [名前, 落ちるはずの足, 書き換え] */
const CONTROLS = [
  /* 直す前の形（2026-12-21 の画面）: 知らない種類に、何も返さない */
  ["noelse", ["kinds", "notice"], { [F("hobby4.ts")]: [['  return { art: icon, label: "？？？", what: "増えるもの", shade: true };\n}', "  return undefined as never;\n}"]] }],
  ["notidy", ["kinds", "holes", "gone"], { [F("Hobby4.tsx")]: [["useMemo<HobbyView4>(() => tidyHobby4(view, Object.keys(QUEST4)), [view])", "view as unknown as HobbyView4"]] }],
  ["blank", ["gone"], { [F("Hobby4.tsx")]: [["  if (!row) {\n", "  if (!row) return null;\n  if (!row) {\n"]] }],
  /* 直す前の形: レベルだけで「済み」と言う・どこで手に入るかを添えない・まだ並ばないものも増えたと言う */
  ["alldone", ["where"], { [F("hobby4.ts")]: [["const got = s.gains.every(gainGot4);", "const got = true;"]] }],
  ["noshort", ["where"], { [F("Hobby4.tsx")]: [["const where = gainShort4(g);", 'const where = "";']] }],
  ["waitgain", ["where"], { [F("hobby4.ts")]: [[' && g.where === "wait"));', " && false));"]] }],
  ["rawnotice", ["notice"], { [F("hobby4.ts")]: [["const row = tidyRow4(raw);", "const row = raw;"]] }],
];

const print = (r) => LEGS.reduce((n, l) => (console.log(`  ${r[l] === true ? "ok" : "NG"}   ${l}${r[l] === true ? "" : `  … ${r[l]}`}`), n + (r[l] === true ? 0 : 1)), 0);
const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only) ?? stop(`知らない BREAK: ${only}`);
  process.exit(print(legs(c[2])) ? 1 : 0);
}
console.log("# 趣味の画面（知らない種類・欠けた欄）");
let bad = print(legs());
console.log("\n# 対照: 守りを1本ずつ外すと、狙った足だけが落ちる");
for (const [name, want, edit] of CONTROLS) {
  const r = legs(edit);
  const red = LEGS.filter((l) => r[l] !== true);
  const ok = red.join() === want.join();
  if (!ok) bad++;
  console.log(`  ${ok ? "ok" : "NG"}   BREAK=${name} → 落ちたのは ${red.join("・") || "なし"}${ok ? "" : `（${want.join("・")} のはず）`}${ok ? `  … ${r[red[0]]}` : ""}`);
}
process.exit(bad ? 1 : 0);
