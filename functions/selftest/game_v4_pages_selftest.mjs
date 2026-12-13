/**
 * **島のくらし Ver.4 の面の字と、板の「？」と、物語の「開く」の送り方が、仕様どおりか。**（A-3。#1810）
 *
 *     node functions/selftest/game_v4_pages_selftest.mjs
 *     BREAK=h-old node functions/selftest/game_v4_pages_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 見るのは4つの条（`docs/island-game-v4.md`）と、物語の仕様の1つの条（`docs/island-game-v4-story.md` VS-25）。
 *
 * - **V-X03-2 「？」の字**（`site/components/game/v4/help4.ts`）: V-X03-2 が挙げる板を全部持つ・いまの版の字
 *   （畑・種・肥料・病気・病院代など）が1つも無い・です・ます の2〜3文で数を書かない・内輪の言葉が無い。
 *   板の部品（`*Bench.tsx`）がその字の「？」を見出しに置いている
 * - **VS-25 「開く」の手順**（`open4.ts`）: 図鑑・島民レベル・今日のデイリー・売店のアプリの棚を開いたとき、
 *   **いまの手順がその手順のときだけ1回**送る（2回目は送らない。届かなかったときだけ送り直す）。
 *   板の部品がその板の名前で送っていて、名前が物語の骨組み（`lib/game/v4/story.js` の `STORY`）に在る
 * - **V-X03-1 遊び方の面の Ver.4 の章**（`play4.ts`・`Play4Art.tsx`）: 7つの章の並び・字にいまの版の字と数が
 *   無い・切り替えの1行（`site/content/play.ts` の `PLAY_VERSION`）がいまの版のまま・章の絵の写しが在る
 * - **V-X04-1 運営の定数のページ**（`rules4.ts`）: 写し（`k4.gen.ts`）の K を全部、1回ずつ載せる・載せた
 *   島民レベルの式が口（`lib/game/v4/level.js`）と同じ数を出す・写しが正（`tools/game/v4sim/k.mjs`）と同じ
 *
 * 画面の側の .ts は TS のまま読む（Node の型の取り除き。`game_v4_district_selftest.mjs` と同じ読み方）。
 *
 * ## 対照
 *
 * 字・表・送り方を1か所ずつ崩した写しで回し直して、狙った確かめだけが赤くなるかを見る
 * （`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {register} from "node:module";
import {tmpdir} from "node:os";
import {basename, join} from "node:path";
import {pathToFileURL} from "node:url";
import {REPO, blind, build, load, runAll} from "./game_harness.mjs";

build();

/* ================================================================ 読み込み */

const SITE = join(REPO, "site");
const V4 = join(SITE, "components/game/v4");
/* `@/…` と拡張子の無い import を site/ の .ts に向ける（district の自己テストと同じ） */
register("data:text/javascript," + encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json")
  ? {...r, importAttributes: {...(ctx.importAttributes || {}), type: "json"}} : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) {
      try { return json(await next(spec + ext, ctx), ctx); } catch {}
    }
    throw e;
  }
}`));
process.removeAllListeners("warning");

const TMP = mkdtempSync(join(tmpdir(), "gv4-pages-"));
let tmpN = 0;
/**
 * 画面の側の .ts を、字を差し替えた写しで読む（対照で、関数の中身を崩すため）。
 * 隣の .ts への import は元のファイルへ向け直す。
 * @param {string} file 元のファイル
 * @param {[string, string][]} pairs `[外す字, 入れる字]`
 * @return {Promise<object>} exports
 */
async function importPatched(file, pairs) {
  let src = readFileSync(file, "utf8");
  for (const [from, to] of pairs) {
    if (!src.includes(from)) throw new Error(`細工が当たらない（${basename(file)}）: ${from}`);
    src = src.split(from).join(to);
  }
  src = src.replace(/from "\.\/([^"]+)"/g, (_, rel) =>
    `from ${JSON.stringify(pathToFileURL(join(V4, `${rel}.ts`)).href)}`);
  tmpN += 1;
  const out = join(TMP, `${tmpN}-${basename(file)}`);
  writeFileSync(out, src);
  return import(pathToFileURL(out).href);
}

let HELP;
let OPEN;
let PLAY4;
let RULES;
let SITE_K;
let K4;
try {
  HELP = await import(pathToFileURL(join(V4, "help4.ts")).href);
  OPEN = await import(pathToFileURL(join(V4, "open4.ts")).href);
  PLAY4 = await import(pathToFileURL(join(V4, "play4.ts")).href);
  RULES = await import(pathToFileURL(join(V4, "rules4.ts")).href);
  SITE_K = await import(pathToFileURL(join(V4, "k.ts")).href);
  K4 = (await import(pathToFileURL(join(V4, "k4.gen.ts")).href)).K4;
} catch (e) {
  blind(`画面の側の表を読めない: ${String(e?.stack ?? e).slice(0, 300)}`);
}

const holder = {};
const LEVEL = load("game/v4/level", {holder});
const STORY = load("game/v4/story", {holder}).STORY;
const K = load("game/v4/k.gen", {holder}).K;

const read = (rel) => readFileSync(join(REPO, rel), "utf8");
/** 絵の目録と、遊び方の面の写しの表（`app/play/art.ts` の `pic` が両方を引く） */
const ART = JSON.parse(read("site/public/game/art.json"));
const PLAY_LONG = JSON.parse(read("site/content/playArt.json")).long;

/* ================================================================ 物差し */

/** V-X03-2 が挙げる板（5つの趣味・島民レベルとデイリー・図鑑・着せ替え・売店・市場・ショート編集所・島の発展） */
const X03_2_BOARDS = [
  "travel", "cook", "gourmet", "photo", "pet", "level", "daily", "book",
  "wear", "shop", "market", "studio", "coop",
];
/** V-X03-1 の章（島民レベルとデイリー・5つの趣味と趣味のレベル・基本採集とスタミナ・品質と図鑑・着せ替えとペット・経済・共同クエスト） */
const X03_1_CHAPTERS = ["level", "hobby", "gather", "book", "wear", "economy", "coop"];

/**
 * いまの版（Ver.3）にしか無い字。`site/components/game/words.ts` の `HELP`・`HOBBY_HELP`・`WHY` から。
 * 種は「種類」を除く。ペットの病気と病院代は Ver.4 に無い（V-C08-6）
 */
const OLD_WORDS = [
  /畑/, /種(?!類)/, /肥料/, /豊作/, /病気/, /病院/, /野鳥/, /冒険/, /かまど/,
  /作物/, /収穫/, /園芸/, /巣箱/, /植え/, /苗/, /水やり/, /きせかえ小屋/,
  /おつかい/, /建築観察/, /島クエスト/, /工事中/,
];
/** 遊ぶ人に見せない内輪の言葉（§33.12。仕組みの名前・仕様の番号・名乗り） */
const INNER_WORDS = [
  /バフ/, /習熟度/, /クエスト/, /K-\d/, /V-[A-Z]/, /VS-\d/, /Claude/, /仕様/,
  /確率/, /パラメータ/, /倍率/,
];
/** 数（何個・いくら・確率・何時間）。「一度押す」は数の説明ではないので数えない */
const NUMBER = /[0-9０-９%％]|円|倍|[一二三四五六七八九十百千]+(個|回|枚|割|秒|分|時間|日|人|つ|品)/;

/**
 * 字の並びから、当たった物差しを返す。
 * @param {string} text 字
 * @param {RegExp[]} list 物差し
 * @return {string[]} 当たった字
 */
function hits(text, list) {
  return list.map((re) => text.match(re)?.[0]).filter(Boolean);
}

/* ================================================================ 確かめ */

const checks = [
  {
    name: "X03-2 板: 「？」の字の表が、V-X03-2 の挙げる板を全部持ち、名前と字がそろう",
    run: (e) => {
      const ids = [...e.boards];
      const miss = X03_2_BOARDS.filter((id) => !ids.includes(id));
      if (miss.length) return `表に無い板: ${miss.join("・")}`;
      const extra = ids.filter((id) => !X03_2_BOARDS.includes(id));
      if (extra.length) return `V-X03-2 に無い板: ${extra.join("・")}`;
      for (const id of X03_2_BOARDS) {
        if (!e.help[id]?.trim()) return `${id} の字が無い`;
        if (!e.names[id]?.trim()) return `${id} の名前が無い`;
      }
      return true;
    },
  },
  {
    name: "X03-2 いまの版の字: 「？」の字と名前に、畑・種・肥料・病気・病院代などが1つも無い",
    run: (e) => {
      for (const id of Object.keys(e.help)) {
        const got = hits(`${e.names[id] ?? ""}\n${e.help[id]}`, OLD_WORDS);
        if (got.length) return `${id} に いまの版の字: ${got.join("・")}`;
      }
      return true;
    },
  },
  {
    name: "X03-2 書き方: です・ます の2〜3文で、数を書かない（§6）",
    run: (e) => {
      for (const [id, text] of Object.entries(e.help)) {
        const n = text.match(NUMBER);
        if (n) return `${id} に数: ${n[0]}`;
        const ss = text.split("。").filter((s) => s.trim());
        if (!text.endsWith("。")) return `${id} が「。」で終わらない`;
        if (ss.length < 2 || ss.length > 3) return `${id} が ${ss.length} 文`;
        const bad = ss.find((s) => !/(です|ます|ません|ください)$/.test(s));
        if (bad) return `${id} の文が です・ます で終わらない: ${bad}`;
      }
      return true;
    },
  },
  {
    name: "X03-2 内輪の言葉: 「？」の字と遊び方の章に、バフ・習熟度・クエスト・仕様の番号が無い（§33.12）",
    run: (e) => {
      const all = [
        ...Object.entries(e.help).map(([id, t]) => [`？ ${id}`, t]),
        ...e.play.map((c) => [`章 ${c.id}`, `${c.title}\n${c.lines.flat().join("")}`]),
      ];
      for (const [where, text] of all) {
        const got = hits(text, INNER_WORDS);
        if (got.length) return `${where} に内輪の言葉: ${got.join("・")}`;
      }
      return true;
    },
  },
  {
    name: "X03-2 板の部品: 板ごとに、その板の字の「？」を見出しに置き、いまの版の HELP を読まない",
    run: (e) => {
      const has = (src, id) =>
        new RegExp(`<Head4[^>]*\\bhelp="${id}"`).test(src) ||
        new RegExp(`<Help4 id="${id}"`).test(src);
      for (const [file, ids] of Object.entries(e.wiring)) {
        const src = e.src[file];
        for (const id of ids) if (!has(src, id)) return `${file} に「？」(${id}) が無い`;
        if (/\bHELP\b[^;]*from "\.\.\/words"/.test(src)) return `${file} が いまの版の HELP を読む`;
      }
      const placed = Object.values(e.wiring).flat();
      const miss = X03_2_BOARDS.filter((id) => !placed.includes(id));
      return miss.length ? `「？」を置く板の無い字: ${miss.join("・")}` : true;
    },
  },
  {
    name: "VS-25 送る時: いまの手順がその板の「開く」のときだけ送り、物語を読む前と別の手順のときは送らない",
    run: async (e) => {
      const story = (...steps) => ({open: steps.map((step) => ({step}))});
      const sent = [];
      const send = (body) => {
        sent.push(body.step);
        return Promise.resolve({ok: true});
      };
      const o = e.open;
      o.sendOpen("book", undefined, send, new Set());
      o.sendOpen("book", null, send, new Set());
      if (sent.length) return `物語を読む前に送った: ${sent.join("・")}`;
      o.sendOpen("level", story("open:book"), send, new Set());
      o.sendOpen("buffs", story("talk:chef.c3", "open:daily"), send, new Set());
      if (sent.length) return `いまの手順でない「開く」を送った: ${sent.join("・")}`;
      const ok = o.sendOpen("daily", story("talk:chef.c3", "open:daily"), send, new Set());
      if (!ok || sent.join() !== "open:daily") {
        return `パンの章のいまの手順が open:daily なのに送らない（${sent.join("・") || "無し"}）`;
      }
      return true;
    },
  },
  {
    name: "VS-25 1回だけ: 2回目は送らず、断られても送り直さず、届かなかったときだけ次に開いたとき送り直す",
    run: async (e) => {
      const story = {open: [{step: "open:book"}]};
      const flush = () => new Promise((r) => setTimeout(r, 0));
      const o = e.open;
      const run = async (reply) => {
        const box = new Set();
        let n = 0;
        const send = () => {
          n += 1;
          return reply(n);
        };
        o.sendOpen("book", story, send, box);
        await flush();
        o.sendOpen("book", story, send, box);
        await flush();
        return n;
      };
      const twice = await run(() => Promise.resolve({ok: true}));
      if (twice !== 1) return `届いたのに ${twice} 回送った`;
      const notNow = await run(() => Promise.resolve({ok: false, why: "not-now"}));
      if (notNow !== 1) return `not-now で断られたのに ${notNow} 回送った`;
      const down = await run((n) => Promise.resolve(n === 1 ? {ok: false, why: "down"} : {ok: true}));
      if (down !== 2) return `down（届かない）のあと送り直さない（${down} 回）`;
      const threw = await run((n) => (n === 1 ? Promise.reject(new Error("x")) : Promise.resolve({ok: true})));
      if (threw !== 2) return `投げたあと送り直さない（${threw} 回）`;
      return true;
    },
  },
  {
    name: "VS-25 板: 図鑑・島民レベル・デイリー・アプリの棚の板が、その名前で送り、名前が物語の骨組みに在る",
    run: (e) => {
      const want = {"BookBench.tsx": ["book"], "LevelBench.tsx": ["level", "daily"], "ShopBench.tsx": ["buffs"]};
      for (const [file, list] of Object.entries(want)) {
        for (const what of list) {
          if (!new RegExp(`useOpened\\("${what}"`).test(e.src[file])) return `${file} が open:${what} を送らない`;
        }
      }
      const steps = new Set(e.story.flatMap((c) => c.steps));
      const lost = Object.values(want).flat().filter((w) => !steps.has(`open:${w}`));
      return lost.length ? `物語の骨組みに無い手順: ${lost.map((w) => `open:${w}`).join("・")}` : true;
    },
  },
  {
    name: "X03-1 章: 遊び方の面の Ver.4 の章が、V-X03-1 の7つの章をこの順で持つ",
    run: (e) => {
      const ids = e.play.map((c) => c.id);
      if (ids.join() !== X03_1_CHAPTERS.join()) return `章の並び: ${ids.join("・")}`;
      if (e.playIds.join() !== X03_1_CHAPTERS.join()) return `章の名前の表: ${e.playIds.join("・")}`;
      const thin = e.play.find((c) => !c.title.trim() || !c.lines.length || c.lines.some((l) => !l.length));
      return thin ? `${thin.id} の題か段落が空` : true;
    },
  },
  {
    name: "X03-1 字: Ver.4 の章・題・一文に、いまの版の字が無く、数は「5つ」だけ",
    run: (e) => {
      const all = [
        ...e.play.map((c) => [`章 ${c.id}`, `${c.title}\n${c.lines.flat().join("")}`]),
        ["題", e.playHead.join("\n")],
      ];
      for (const [where, text] of all) {
        const old = hits(text, OLD_WORDS);
        if (old.length) return `${where} に いまの版の字: ${old.join("・")}`;
        const n = text.replace(/5つ/g, "").match(NUMBER);
        if (n) return `${where} に数: ${n[0]}`;
      }
      return true;
    },
  },
  {
    name: "X03-1 切り替え: 版の1行（content/play.ts の PLAY_VERSION）は1か所で、いまの版（3）のまま",
    run: (e) => {
      const lines = e.playTs.split("\n").filter((l) => /export const PLAY_VERSION\b/.test(l));
      if (lines.length !== 1) return `PLAY_VERSION の行が ${lines.length} 本`;
      if (!/= 3 as 3 \| 4;/.test(lines[0])) return `いまの版でない: ${lines[0].trim()}`;
      const page = e.src["page.tsx"].match(/PLAY_VERSION === 4/g)?.length ?? 0;
      return page === 1 ? true : `遊び方の面が版を ${page} か所で見る（1か所で選ぶ）`;
    },
  },
  {
    name: "X03-1 絵: Ver.4 の章の絵の鍵が、絵の目録と遊び方の写しの表の両方に在る",
    run: (e) => {
      const keys = [...e.src["Play4Art.tsx"].matchAll(/\bk="([^"]+)"/g)].map((m) => m[1]);
      if (keys.length < X03_1_CHAPTERS.length) return `絵の鍵が ${keys.length} 個`;
      const lost = keys.filter((k) => !e.art[k] || !e.long[k]);
      return lost.length ? `写しの無い絵: ${[...new Set(lost)].join("・")}` : true;
    },
  },
  {
    name: "X04-1 章立て: 写しの K を全部、1回ずつ載せ、外した K を章に残していない",
    run: (e) => {
      const lay = e.rules.layout4(e.k4, e.chapters);
      if (lay.ghosts.length) return `写しに無い K を章に載せた: ${lay.ghosts.join("・")}`;
      if (lay.twice.length) return `2つの章に載せた: ${lay.twice.join("・")}`;
      const shown = [...lay.chapters.flatMap((c) => c.rows), ...lay.rest].map(([id]) => id);
      const miss = Object.keys(e.k4).filter((id) => !shown.includes(id));
      if (miss.length) return `載らない K: ${miss.join("・")}`;
      const src = Object.keys(e.k).sort().join();
      return Object.keys(e.k4).sort().join() === src ? true : "写しの K の番号が口の K とずれる";
    },
  },
  {
    name: "X04-1 式: 載せた島民レベルの式（要る量・頭の累計・上がったときのコイン）が、口と同じ数を出す（Lv1〜60）",
    run: (e) => {
      for (let lv = 1; lv <= 60; lv++) {
        const pairs = [
          ["要る量", e.rules.needAt4(lv), e.level.needAt(lv)],
          ["頭の累計", e.rules.levelFloor4(lv), e.level.levelFloor(lv)],
          ["コイン", e.rules.levelCoins4(lv), e.level.levelCoins(lv)],
        ];
        for (const [what, a, b] of pairs) if (a !== b) return `Lv${lv} の${what}: 面 ${a} / 口 ${b}`;
      }
      const star = JSON.stringify(e.starCap);
      const k52 = JSON.stringify(e.k4["K-52"]?.value?.capByLevel);
      return star === k52 ? true : `画面の星の上限（k.ts）${star} が K-52 ${k52} とずれる`;
    },
  },
  {
    name: "X04-1 写し: 面が読む K の写し（k4.gen.ts）が、正（k.mjs）と同じ（v4k.mjs --check）",
    run: (e) => {
      try {
        execFileSync(process.execPath, [join(REPO, "functions/tools/v4k.mjs"), "--check"],
          {cwd: REPO, stdio: "ignore", env: {...process.env, ...e.v4kEnv}});
        return true;
      } catch (err) {
        return `v4k.mjs --check が ${err.status ?? "?"} で終わった`;
      }
    },
  },
];

/* ================================================================ 一式 */

const BENCH = {
  "TravelBench.tsx": ["travel"],
  "CookBench.tsx": ["cook"],
  "GourmetBench.tsx": ["gourmet"],
  "PhotoBench.tsx": ["photo"],
  "PetBench.tsx": ["pet"],
  "LevelBench.tsx": ["level", "daily"],
  "BookBench.tsx": ["book", "wear"],
  "ShopBench.tsx": ["shop"],
  "MarketBench.tsx": ["market"],
  "StudioBench.tsx": ["studio"],
  "CoopBench.tsx": ["coop"],
};
const SRC = {
  ...Object.fromEntries(Object.keys(BENCH).map((f) => [f, read(`site/components/game/v4/${f}`)])),
  "Play4Art.tsx": read("site/components/game/v4/Play4Art.tsx"),
  "page.tsx": read("site/app/play/page.tsx"),
};
const PLAY_TS = read("site/content/play.ts");

/** 写しの K を1つだけ古くした置き場（v4k.mjs の V4K_SITE_OUT に渡す） */
const STALE = (() => {
  const file = join(TMP, "k4.stale.ts");
  const src = read("site/components/game/v4/k4.gen.ts");
  /* 写しは値を JSON の1行で書く（v4k.mjs）。読んだ値から同じ字を作って1か所だけ差し替える（TS を正規表現で読まない） */
  const v = K4["K-02"].value;
  const from = JSON.stringify(v);
  if (src.split(from).length !== 2) blind(`古い写しを作れない（K-02 の値 ${from} が写しに1か所で無い）`);
  const out = src.replace(from, JSON.stringify({...v, base: v.base + 1}));
  writeFileSync(file, out);
  return file;
})();

const clone = (v) => structuredClone(v);
const patched = new Map();
/**
 * 確かめに渡す一式（表は写し。対照はこの写しを崩す）。
 * @param {object} patches `{tag}`
 * @return {Promise<object>} 一式
 */
async function envOf(patches) {
  const env = {
    boards: [...HELP.HELP4_BOARDS],
    help: {...HELP.HELP4},
    names: {...HELP.HELP4_NAME},
    wiring: clone(BENCH),
    src: {...SRC},
    open: OPEN,
    story: clone(STORY),
    play: clone(PLAY4.PLAY4_CHAPTERS),
    playIds: [...PLAY4.PLAY4_IDS],
    playHead: [PLAY4.PLAY4_TITLE_TAIL, ...PLAY4.PLAY4_LEAD_PARTS, PLAY4.PLAY4_DESCRIPTION, ...PLAY4.PLAY4_END_PARTS],
    playTs: PLAY_TS,
    art: ART,
    long: PLAY_LONG,
    rules: RULES,
    k4: K4,
    k: K,
    chapters: clone(RULES.RULES4_CHAPTERS),
    level: LEVEL,
    starCap: clone(SITE_K.STAR_CAP),
    v4kEnv: {},
  };
  const viaPatch = async (file, pairs) => {
    if (!patched.has(patches.tag)) patched.set(patches.tag, await importPatched(file, pairs));
    return patched.get(patches.tag);
  };
  switch (patches.tag) {
    case "h-board": env.boards = env.boards.filter((id) => id !== "market"); delete env.help.market; break;
    case "h-old": env.help.pet += "病気になったら病院へ連れていきます。"; break;
    case "h-old-farm": env.help.shop = env.help.shop.replace("食材を買えるお店です。", "畑の食材を買えるお店です。"); break;
    case "h-count": env.help.cook = env.help.cook.replace("ときどき", "1品につき2回"); break;
    case "h-long":
      env.help.level += "島民レベルの上がりかたは、島の掲示板で見られます。島のみんなで見せ合えます。";
      break;
    case "h-inner": env.help.shop = env.help.shop.replace("アプリの棚には", "アプリのバフには"); break;
    case "w-board":
      env.src["MarketBench.tsx"] = env.src["MarketBench.tsx"].replace('help="market"', 'help="shop"');
      break;
    case "w-old":
      env.src["PetBench.tsx"] = env.src["PetBench.tsx"].replace("import { PET_ASK }", "import { HELP, PET_ASK }");
      break;
    case "o-now":
      env.open = await viaPatch(join(V4, "open4.ts"),
        [["story.open.some((s) => s.step === step) ? step : null", "step"]]);
      break;
    case "o-once":
      env.open = await viaPatch(join(V4, "open4.ts"), [["if (!story || sent.has(step))", "if (!story)"]]);
      break;
    case "o-retry":
      env.open = await viaPatch(join(V4, "open4.ts"), [['if (!r.ok && r.why === "down")', "if (!r.ok)"]]);
      break;
    case "o-board":
      env.src["ShopBench.tsx"] = env.src["ShopBench.tsx"].replace('useOpened("buffs"', 'useOpened("shop"');
      break;
    case "o-story":
      env.story = env.story.map((c) => ({...c, steps: c.steps.filter((s) => s !== "open:level")}));
      break;
    case "p-order": [env.play[1], env.play[2]] = [env.play[2], env.play[1]]; break;
    case "p-old": env.play[2].lines[0].push("畑でも採れる。"); break;
    case "p-count": env.play[5].lines[0].push("1日に10回まで売れる。"); break;
    case "p-switch": env.playTs = env.playTs.replace("PLAY_VERSION = 3 as", "PLAY_VERSION = 4 as"); break;
    case "p-art": env.src["Play4Art.tsx"] = env.src["Play4Art.tsx"].replace('k="tree-olive"', 'k="no-such-art"'); break;
    case "r-twice": env.chapters[1] = {...env.chapters[1], ks: [...env.chapters[1].ks, "K-02"]}; break;
    case "r-ghost": env.chapters[0] = {...env.chapters[0], ks: [...env.chapters[0].ks, "K-01"]}; break;
    case "r-need":
      env.rules = await viaPatch(join(V4, "rules4.ts"),
        [["need[need.length - 1] + growAfter *", "need[need.length - 1] + (growAfter + 1) *"]]);
      break;
    case "r-star": env.starCap[0][1] += 1; break;
    case "r-copy": env.v4kEnv = {V4K_SITE_OUT: STALE}; break;
    default: break;
  }
  return env;
}

/* ================================================================ 対照 */

const breaks = {
  "h-board": {why: "「？」の字の表から市場を外した", red: [checks[0].name]},
  "h-old": {why: "ペットの「？」に病気と病院の文を足した（3文→4文にもなる）", red: [checks[1].name, checks[2].name]},
  "h-old-farm": {why: "売店の「？」に畑を足した", red: [checks[1].name]},
  "h-count": {why: "クッキングの「？」に回数を書いた", red: [checks[2].name]},
  "h-long": {why: "島民レベルの「？」を4文にした", red: [checks[2].name]},
  "h-inner": {why: "アプリの棚を「アプリのバフ」と書いた", red: [checks[3].name]},
  "w-board": {why: "市場の板の「？」を売店の字にした", red: [checks[4].name]},
  "w-old": {why: "ペットの板が いまの版の HELP を読む", red: [checks[4].name]},
  "o-now": {why: "いまの手順かどうかを見ずに送る", red: [checks[5].name]},
  "o-once": {why: "送った覚えを見ない（2回目も送る）", red: [checks[6].name]},
  "o-retry": {why: "not-now で断られても忘れて送り直す", red: [checks[6].name]},
  "o-board": {why: "売店の板が open:shop（物語に無い名前）を送る", red: [checks[7].name]},
  "o-story": {why: "物語の骨組みから open:level を外した", red: [checks[7].name]},
  "p-order": {why: "趣味の章と採集の章を入れ替えた", red: [checks[8].name]},
  "p-old": {why: "採集の章に畑を足した", red: [checks[9].name]},
  "p-count": {why: "経済の章に回数を書いた", red: [checks[9].name]},
  "p-switch": {why: "版の1行を 4 にした", red: [checks[10].name]},
  "p-art": {why: "採集の章の絵を写しの無い鍵にした", red: [checks[11].name]},
  "r-twice": {why: "K-02 を2つの章に載せた", red: [checks[12].name]},
  "r-ghost": {why: "写しに無い K-01（外した K）を章に載せた", red: [checks[12].name]},
  "r-need": {why: "表の先の伸びを1つ多くした", red: [checks[13].name]},
  "r-star": {why: "画面の星の上限の1段目を1つ上げた", red: [checks[13].name]},
  "r-copy": {why: "K-02 の base だけ古い写しを --check に渡した", red: [checks[14].name]},
};
for (const [tag, b] of Object.entries(breaks)) b.patches = {tag};

await runAll({
  title: "島のくらし Ver.4 の面の字・板の「？」・物語の「開く」（A-3）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
