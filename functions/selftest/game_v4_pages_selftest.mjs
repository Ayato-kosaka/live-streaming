/**
 * **島のくらし Ver.4 の面の字と、板の「？」と、物語の「開く」の送り方が、仕様どおりか。**（A-3。#1810）
 *
 *     node functions/selftest/game_v4_pages_selftest.mjs
 *     BREAK=h-old node functions/selftest/game_v4_pages_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 見るのは、画面の仕様（`docs/island-game-v4-screens.md`）の VU-39・VU-63、仕組みの仕様（`docs/island-game-v4.md`）の
 * V-X03-2・V-X04-1、物語の仕様（`docs/island-game-v4-story.md`）の VS-25。
 *
 * - **VU-39 遊び方の面**（`site/components/game/v4/play4.ts`・`site/app/play/page.tsx`）: 9つの章の並び・字に旧版の字と数が
 *   無い・版を分ける定数が無い（VU-63）・どの章にも絵（挿し絵・旅の写真の組・画面の写し）が在り、借りた絵を使わない・
 *   島のくらしの一時停止を解く前に、画面の写しと挿し絵の全部の置き場に絵が在る（困ったときの章だけは字だけでよい）
 * - **VU-39 「？」の字は遊び方の節から引く**（`help4.ts`）: 「？」の字が遊び方の節の字と同じ・どの「？」も遊び方の
 *   1つの節に在る・V-X03-2 の画面を全部持つ・旧版の字（畑・種・肥料・病気・病院代など）が無い・2〜3文で数を書かない・
 *   内輪の言葉が無い。どの「？」も Ver.4 の画面のどこかの見出しに置いてある（画面の作り直しで置き場が替わっても、
 *   `site/components/game/v4/` と、ゲーム・`/me`・`/tip` で同じ部品の着せ替え `site/components/wardrobe/` の全部の
 *   ファイルから探す）。遊ぶ人の画面ができた「？」（`ON_PLAYER`）は、検証用の画面（`*Bench.tsx`）の外に置いてある
 * - **「？」の説明の位置**（`Help4.tsx`・`help4.css`・`ui/panel.tsx`・`ui/ui4.css`）: 説明は押した「？」の見出しの行の
 *   すぐ下に、画面の中で出る。見出しの行（板の `.u4-head`・見出しの部品の `.hp4-head`）が吹き出しの基準で、吹き出しは
 *   その行の下に出し、幅と左右は見出しの下の中身（`.u4-body`）にそろえて画面の端から 8px の内側に収める
 *   （2026-12-14 に直した。基準が無いと吹き出しが板の下の端、390×844 で y=852 の画面の外に出ていた）
 * - **VS-25 「開く」の手順**（`open4.ts`）: 図鑑・島民レベル・今日のデイリー・売店のアプリの棚を開いたとき、
 *   **いまの手順がその手順のときだけ1回**送る（2回目は送らない。届かなかったときだけ送り直す）。
 *   画面がその名前で送っていて、名前が物語の骨組み（`lib/game/v4/story.js` の `STORY`）に在る
 * - **V-X04-1 「ゲームの仕様」のページ**（`rules4.ts`・`rulesPage4.ts`・`Rules4.tsx`・関所 `GameRulesGate.tsx`）:
 *   写し（`k4.gen.ts`）の K を全部、1回ずつ載せる・表に出していない K と欄が「まだ表にしていない数」に出る・
 *   一覧（素材・料理・行き先・珍品・店の料理・名所・ペット・アプリ）が1件も欠けない・確率の合計が 100%・
 *   料理の売値・レシピの値段・編集の時間・設備と名所の量・島民レベルの境目・デイリーの報酬が、口の関数と1件ずつ同じ・
 *   ジュエル（残りをぜんぶ終える数がそろうまで使えない・余りは消える）・広告の余り・市場の手数料・もらうレシピ・拾う食材・
 *   荷物の配りかた・ぶれた写真・ご飯・付箋の特典の決まりの文が、口の操作を実際に通した答えと同じ・
 *   採集・席・料理の星・名所・写真の星の割合が、口の関数の引く割合と1件ずつ同じ（合計が 100% でも、割りかたが違えば
 *   赤い）・乗り物と世話の数、休む場所の戻る速さが口と同じ・合図を逃したときと待ち方の文が、口のふるまいと同じ・
 *   表に出したことにした K の欄と一覧の数を1つずつ変えると、面の字も変わる（数を直書きしていない）・
 *   載せた島民レベルの式とジュエル・広告の要る数が口と同じ・表の字に K の番号・欄の英語の名前・内輪の言い方が無い・
 *   数を字に書いていない・写し2つ（K と一覧）が正と同じ・オーナーのほかには何も出さず、表の束も降ろさない
 *
 * 画面の側の .ts は TS のまま読む（Node の型の取り除き。`game_v4_district_selftest.mjs` と同じ読み方）。
 *
 * ## 対照
 *
 * 字・表・送り方を1か所ずつ崩した写しで回し直して、狙った確かめだけが赤くなるかを見る
 * （`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {execFileSync} from "node:child_process";
import {existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync} from "node:fs";
import {register} from "node:module";
import {tmpdir} from "node:os";
import {basename, join} from "node:path";
import {pathToFileURL} from "node:url";
import {codeOnly, stringsIn} from "../../tools/sprites/tsread.mjs";
import {EATS, REPO, blind, build, load, ownAll, runAll} from "./game_harness.mjs";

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
let RPAGE;
let BOOK4;
let SITE_K;
let K4;
try {
  HELP = await import(pathToFileURL(join(V4, "help4.ts")).href);
  OPEN = await import(pathToFileURL(join(V4, "open4.ts")).href);
  PLAY4 = await import(pathToFileURL(join(V4, "play4.ts")).href);
  RULES = await import(pathToFileURL(join(V4, "rules4.ts")).href);
  RPAGE = await import(pathToFileURL(join(V4, "rulesPage4.ts")).href);
  BOOK4 = (await import(pathToFileURL(join(V4, "book4.gen.ts")).href)).BOOK4;
  SITE_K = await import(pathToFileURL(join(V4, "k.ts")).href);
  K4 = (await import(pathToFileURL(join(V4, "k4.gen.ts")).href)).K4;
} catch (e) {
  blind(`画面の側の表を読めない: ${String(e?.stack ?? e).slice(0, 300)}`);
}

const holder = {};
const LEVEL = load("game/v4/level", {holder});
const STORY = load("game/v4/story", {holder}).STORY;
const K = load("game/v4/k.gen", {holder}).K;
const BOOST = load("game/v4/boost", {holder});
const GATHER = load("game/v4/gather", {holder});
const GOURMET = load("game/v4/gourmet", {holder});
const TIMETABLE = load("game/v4/timetable", {holder});
const COOK = load("game/v4/cook", {holder});
const PET = load("game/v4/pet", {holder});
const PHOTO = load("game/v4/photo", {holder});
const QUALITY = load("game/v4/quality", {holder});
const STAMINA = load("game/v4/stamina", {holder});
const TRAVEL = load("game/v4/travel", {holder});
const TREE = load("game/rules.gen", {holder});
const CATALOG = load("game/v4/catalog", {holder});
const COOP = load("game/v4/coop", {holder});
const CHAPTER = load("game/v4/chapter", {holder});
const DAILY = load("game/v4/daily", {holder});
const ITEMS = load("game/v4/items", {holder});
const MARKET = load("game/v4/market", {holder});
const ENGINE = load("game/v4/engine", {holder});
const LEDGER = load("game/ledger", {holder});
const STUDIO = load("game/v4/studio", {holder});
const TIP4 = load("game/v4/tip4", {holder});
const BAG = load("game/v4/bag", {holder});
const COOK_PART = load("game/v4/parts/cook", {holder});
const BOOST_PART = load("game/v4/parts/boost", {holder});
const C4 = load("game/v4/content4", {holder});

const read = (rel) => readFileSync(join(REPO, rel), "utf8");

/** 写しの道具の `--check` の終了コード（同じ引数の答えは覚える。対照の1本ごとに回し直すと、箱が混むと2分を超える） */
const checkSaid = new Map();
function checkOf(tool, env) {
  const key = `${tool} ${JSON.stringify(env)}`;
  if (!checkSaid.has(key)) {
    let code = 0;
    try {
      execFileSync(process.execPath, [join(REPO, "functions/tools", tool), "--check"],
        {cwd: REPO, stdio: "ignore", env: {...process.env, ...env}});
    } catch (err) {
      code = err.status ?? -1;
    }
    checkSaid.set(key, code);
  }
  return checkSaid.get(key);
}

/* ================================================================ 物差し */

/** 「ゲームの仕様」の面の、表の全部と、表の名前から行を引く道具 */
const tablesOf = (e) => e.rpage.page4(e.k4, e.book).chapters.flatMap((c) => c.tables);
const rowsOf = (e) => {
  const tables = tablesOf(e);
  return (id) => tables.find((t) => t.id === id)?.rows ?? [];
};

/** V-X03-2 が挙げる画面（5つの趣味・島民レベル・デイリー依頼・図鑑・着せ替え・売店・市場・ショート編集所・島の発展） */
const X03_2_BOARDS = [
  "travel", "cook", "gourmet", "photo", "pet", "level", "daily", "book",
  "wear", "shop", "market", "studio", "coop",
];
/**
 * 遊ぶ人の画面ができた「？」。検証用の画面（`*Bench.tsx`。VU-12 で遊ぶ人の画面から外す）に置いてあるだけでは数えない。
 * 施設の画面（飲食店・塔・ペットの家・ショート編集所）と趣味の画面の札（図鑑・島クエスト）が遊ぶ人の画面に「？」を
 * 置いたら、ここに足す（2026-12-15。着せ替えの「？」は `site/components/wardrobe/` にしか無く、見張りが検証用の
 * 図鑑の画面の「？」で通っていた）
 */
const ON_PLAYER = ["travel", "cook", "level", "daily", "wear", "shop", "market"];
/** VU-39 の章（この島のこと・はじめの一歩・5つの趣味・島の過ごし方・旅の思い出・ショート編集所・みんなで育てる・島のくらしの道具・困ったとき） */
const VU39_CHAPTERS = ["about", "start", "hobby", "day", "memory", "studio", "together", "tools", "help"];

/**
 * いまの版（Ver.3）にしか無い字。`site/components/game/words.ts` の `HELP`・`HOBBY_HELP`・`WHY` から。
 * 種は「種類」を除く。ペットの病気と病院代は Ver.4 に無い（V-C08-6）。
 * 「島クエスト」は Ver.4 の趣味の画面の札の名前（VU-20。あやと 2026-12-14）なので、ここに入れない
 */
const OLD_WORDS = [
  /畑/, /種(?!類)/, /肥料/, /豊作/, /病気/, /病院/, /野鳥/, /冒険/, /かまど/,
  /作物/, /収穫/, /園芸/, /巣箱/, /植え/, /苗/, /水やり/, /きせかえ小屋/,
  /おつかい/, /建築観察/, /工事中/,
];
/**
 * 遊ぶ人に見せない内輪の言葉（§33.12。仕組みの名前・仕様の番号・名乗り）。
 * 「習熟度」と「島クエスト」は趣味の画面の札の名前（VU-20）なので外す。ほかの「〜クエスト」は内輪
 */
const INNER_WORDS = [
  /バフ/, /(?<!島)クエスト/, /K-\d/, /V-[A-Z]/, /VS-\d/, /VU-\d/, /Claude/, /仕様/,
  /確率/, /パラメータ/, /倍率/,
];
/** 数（何個・いくら・確率・何時間）。「一度押す」は数の説明ではないので数えない */
const NUMBER = /[0-9０-９%％]|円|倍|[一二三四五六七八九十百千]+(個|回|枚|割|秒|分|時間|日|人|つ|品)/;
/** 遊び方の面の借りた絵（島の絵の写しを立てる・旧版の画面の写し・ほったらかしパン。VU-39・VU-47） */
const BORROWED = /<Stand\b|<Ayato\b|<Shot\b|\bpic\(|\/play\/shot\/|playArt|hottarakashi-bread/;

/**
 * 字の並びから、当たった物差しを返す。
 * @param {string} text 字
 * @param {RegExp[]} list 物差し
 * @return {string[]} 当たった字
 */
function hits(text, list) {
  return list.map((re) => text.match(re)?.[0]).filter(Boolean);
}

/** 章と節を平らにする（章 → 節の順） */
const sectionsOf = (play) => play.flatMap((c) => [
  {where: `章 ${c.id}`, title: c.title, lines: c.lines, tip: c.tip, fig: c.fig, art: c.art},
  ...(c.parts ?? []).map((p) => ({where: `節 ${c.id}/${p.id}`, title: p.title, lines: p.lines, tip: p.tip, fig: p.fig, art: p.art, catch4: p.catch4})),
]);
const joinLines = (lines) => lines.map((l) => l.join("")).join("");

/* ================================================================ 確かめ */

const checks = [
  {
    key: "boards",
    name: "X03-2 画面: 「？」の名前の表が、V-X03-2 の挙げる画面を全部持ち、名前と字がそろう",
    run: (e) => {
      const ids = [...e.boards];
      const miss = X03_2_BOARDS.filter((id) => !ids.includes(id));
      if (miss.length) return `表に無い画面: ${miss.join("・")}`;
      const extra = ids.filter((id) => !X03_2_BOARDS.includes(id));
      if (extra.length) return `V-X03-2 に無い画面: ${extra.join("・")}`;
      for (const id of X03_2_BOARDS) {
        if (!e.help[id]?.trim()) return `${id} の字が無い`;
        if (!e.names[id]?.trim()) return `${id} の名前が無い`;
        if (!e.place[id]?.trim()) return `${id} を置く画面が決まっていない（HELP4_PLACE）`;
      }
      return true;
    },
  },
  {
    key: "one",
    name: "VU-39 1か所: 「？」の字と名前（画面の札の名前が違うものは TIP4_NAME）は遊び方の節と同じで、どの「？」も遊び方のちょうど1つの節に在る",
    run: (e) => {
      const secs = sectionsOf(e.play).filter((x) => x.tip);
      for (const id of X03_2_BOARDS) {
        const at = secs.filter((x) => x.tip === id);
        if (at.length !== 1) return `「？」${id} が遊び方の ${at.length} か所に在る`;
        if (e.help[id] !== joinLines(at[0].lines)) return `「？」${id} の字が、遊び方の ${at[0].where} と違う（2か所で書いている）`;
        if (e.names[id] !== (e.tipName[id] ?? at[0].title)) return `「？」${id} の名前が、遊び方の ${at[0].where} の題と違う`;
      }
      return true;
    },
  },
  {
    key: "old",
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
    key: "style",
    name: "VU-39 書き方: 「？」の字は2〜3文で、数を書かない（§33.13・§6）",
    run: (e) => {
      for (const [id, text] of Object.entries(e.help)) {
        const n = text.match(NUMBER);
        if (n) return `${id} に数: ${n[0]}`;
        if (!text.endsWith("。")) return `${id} が「。」で終わらない`;
        const ss = text.split("。").filter((s) => s.trim());
        if (ss.length < 2 || ss.length > 3) return `${id} が ${ss.length} 文`;
      }
      return true;
    },
  },
  {
    key: "inner",
    name: "X03-2 内輪の言葉: 「？」の字と遊び方の章に、バフ・クエスト・仕様の番号が無い（§33.12）",
    run: (e) => {
      const all = [
        ...Object.entries(e.help).map(([id, t]) => [`？ ${id}`, t]),
        ...sectionsOf(e.play).map((x) => [x.where, `${x.title}\n${joinLines(x.lines)}`]),
      ];
      for (const [where, text] of all) {
        const got = hits(text, INNER_WORDS);
        if (got.length) return `${where} に内輪の言葉: ${got.join("・")}`;
      }
      return true;
    },
  },
  {
    key: "placed",
    name: "X03-2 画面: どの「？」も Ver.4 の画面（着せ替えの部品を含む）のどこかの見出しに置いてあり、遊ぶ人の画面ができたものは検証用の画面の外に在り、いまの版の HELP を読む画面が無い",
    run: (e) => {
      const placed = new Set();
      const player = new Set();
      for (const [file, src] of Object.entries(e.v4src)) {
        /* 見出し（`Head4`）・施設の画面の枠（`PlaceScreen4`）など、部品の `help="…"` と、`<Help4 id="…"` */
        for (const m of src.matchAll(/<[A-Z]\w*\b[^>]*\bhelp="([a-z]+)"|<Help4 id="([a-z]+)"/g)) {
          placed.add(m[1] ?? m[2]);
          if (!/Bench\.tsx$/.test(file)) player.add(m[1] ?? m[2]);
        }
        /* 趣味の画面は1枚で5つの趣味を出し、「？」もその趣味の鍵で引く */
        if (file.endsWith("Hobby4.tsx") && src.includes("help={<Help4 id={id} />}"))
          for (const id of X03_2_BOARDS.filter((x) => (e.place[x] ?? "").includes("趣味の画面の見出し"))) placed.add(id), player.add(id);
        if (/\bHELP\b[^;]*from "(?:\.\.\/)+words"/.test(src)) return `${file} が いまの版の HELP を読む`;
      }
      const miss = X03_2_BOARDS.filter((id) => !placed.has(id));
      if (miss.length) return `どの画面にも置いていない「？」: ${miss.join("・")}`;
      const benchOnly = ON_PLAYER.filter((id) => !player.has(id));
      return benchOnly.length ? `検証用の画面にしか置いていない「？」: ${benchOnly.join("・")}` : true;
    },
  },
  {
    key: "h-pos",
    name: "X03-2 位置: 「？」の説明は、見出しの行を基準にそのすぐ下へ、見出しの下の中身の幅で、画面の端から 8px の内側に出る",
    run: (e) => {
      /* CSS の1つの決まりの中身（字で探す。セレクタが行頭に在る形だけ） */
      const rule = (css, sel) => {
        const at = css.search(new RegExp(`(^|\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{`));
        return at < 0 ? null : css.slice(at, css.indexOf("}", at));
      };
      const tip = rule(e.css["help4.css"], ".hp4-tip");
      if (!tip) return "help4.css に吹き出し（.hp4-tip）の決まりが無い";
      if (!/position: absolute;/.test(tip) || !/\btop: calc\(100% \+ \d+px\);/.test(tip)) {
        return "吹き出しが、基準の行のすぐ下（top: calc(100% + …)）に出ない";
      }
      for (const [file, sel] of [["ui/ui4.css", ".u4-head"], ["help4.css", ".hp4-head"]]) {
        const r = rule(e.css[file], sel);
        if (!r || !/position: relative;/.test(r)) return `見出しの行（${sel}）が吹き出しの基準になっていない（基準が無いと、板の下の端の外に出る）`;
      }
      const panel = e.v4src["ui/panel.tsx"] ?? "";
      const heads = [...panel.matchAll(/<header className="u4-head">([\s\S]*?)<\/header>/g)].map((m) => m[1]);
      if (heads.length < 2 || !heads.every((h) => h.includes("{help}"))) return "板と全画面が、「？」を見出しの行（.u4-head）の中に置かない";
      const help = e.v4src["Help4.tsx"] ?? "";
      if (!help.includes('t.closest(".u4-head")') || !help.includes('querySelector(":scope > .u4-body")')) {
        return "吹き出しの幅と左右を、見出しの下の中身（.u4-body）にそろえない";
      }
      if (!/let start = 8;/.test(help) || !/let edge = window\.innerWidth - 8;/.test(help)) return "吹き出しを画面の端から 8px の内側に収めない";
      return true;
    },
  },
  {
    key: "u-fit",
    name: "VU-45・VU-31 共通の型: 知らせは長い字を画面の幅の中で折り返し、品のマスは縦長の絵でも正方形のまま（趣味の画面に写しを置かない）",
    run: (e) => {
      const css = e.css["ui/ui4.css"];
      const rule = (sel) => {
        const at = css.search(new RegExp(`(^|\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{`));
        return at < 0 ? "" : css.slice(at, css.indexOf("}", at));
      };
      const note = rule(".u4-notice");
      if (!note) return "ui4.css に知らせ（.u4-notice）の決まりが無い";
      if (/white-space: nowrap;/.test(note) || !/max-width: calc\(100vw - \d+px\);/.test(note)) return "知らせが1行のまま画面の幅を超えてはみ出す（折り返さない）";
      const words = rule(".u4-notice > span");
      if (!/min-width: 0;/.test(words) || !/overflow-wrap: anywhere;/.test(words)) return "知らせの字が、絵の横で縮まず・区切りの無い字で折り返さない";
      const cell = rule(".u4-cell");
      if (!/aspect-ratio: 1;/.test(cell) || !/min-height: 0;/.test(cell) || !/overflow: hidden;/.test(cell)) return "品のマスが、縦長の絵の背に引っ張られて縦に伸びる（min-height: 0 と overflow: hidden が無い）";
      if (/\.u4-cell \{[^}]*min-height: 0/.test(e.css["hobby4.css"])) return "趣味の画面（hobby4.css）に、品のマスの決まりの写しが残っている";
      return true;
    },
  },
  {
    key: "u-16",
    name: "VU-1 字: 板の札・デイリーの話し手の名札・配信での姿の名札は 16px 以上。配信での姿の名札は「…」で切らずに2行まで折り返し、絵の背はその段を引く",
    run: (e) => {
      /* 決まりの中身（セレクタが行頭に在る最初の1つ）と、その font-size の値（字を数で取り出すので正規表現にしない） */
      const body = (file, sel) => {
        const css = e.css[file];
        const at = css.indexOf(`\n${sel} {`);
        return at < 0 ? null : css.slice(at, css.indexOf("}", at));
      };
      for (const [file, sel] of [["ui/ui4.css", ".u4-tab"], ["screens4.css", ".dl5-line b"], ["wardrobe.css", ".wd-mini-plate"]]) {
        const r = body(file, sel);
        const px = r === null ? NaN : parseFloat(r.split("font-size:")[1] ?? "");
        if (!(px >= 16)) return `${sel}（${file}）の字が 16px 未満（${r === null ? "決まりが無い" : `${px}px`}）`;
      }
      const plate = body("wardrobe.css", ".wd-mini-plate");
      if (/white-space: nowrap;/.test(plate) || !/-webkit-line-clamp: 2;/.test(plate)) return "配信での姿の名札が1行で「…」に切れる（16px では1行に5字半しか入らない）";
      if (!/text-wrap: balance;/.test(plate)) return "配信での姿の名札の2行の長さがそろわない（「ためしのひ／と」のように1字だけ落ちる）";
      const panel = e.v4src["wardrobe/WearPanel.tsx"] ?? "";
      if (!panel.includes("height={miniH - 18 - MINI_PLATE}")) return "配信での姿の絵の背が、名札の段（MINI_PLATE）を引いていない（2行の名札で足が切れる）";
      return true;
    },
  },
  {
    key: "s-now",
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
    key: "s-once",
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
    key: "s-board",
    name: "VS-25 画面: 図鑑・島民レベル・デイリー・アプリの棚の画面が、その名前で送り、名前が物語の骨組みに在る",
    run: (e) => {
      const want = ["book", "level", "daily", "buffs"];
      const all = Object.values(e.v4src).join("\n");
      for (const what of want) {
        if (!new RegExp(`useOpened\\("${what}"`).test(all)) return `open:${what} を送る画面が無い`;
      }
      const steps = new Set(e.story.flatMap((c) => c.steps));
      const lost = want.filter((w) => !steps.has(`open:${w}`));
      return lost.length ? `物語の骨組みに無い手順: ${lost.map((w) => `open:${w}`).join("・")}` : true;
    },
  },
  {
    key: "chapters",
    name: "VU-39 章: 遊び方の面が VU-39 の9つの章をこの順で持ち、どの段落も「。」で終わる",
    run: (e) => {
      const ids = e.play.map((c) => c.id);
      if (ids.join() !== VU39_CHAPTERS.join()) return `章の並び: ${ids.join("・")}`;
      if (e.playIds.join() !== VU39_CHAPTERS.join()) return `章の名前の表: ${e.playIds.join("・")}`;
      for (const x of sectionsOf(e.play)) {
        if (!x.title.trim() || !x.lines.length || x.lines.some((l) => !l.length)) return `${x.where} の題か段落が空`;
        const open = x.lines.find((l) => !l[l.length - 1].endsWith("。"));
        if (open) return `${x.where} の段落が「。」で終わらない: ${open.join("")}`;
      }
      return true;
    },
  },
  {
    key: "words",
    name: "VU-39 字: 遊び方の章・節・題・一文に、いまの版の字が無く、数は「5つ」だけ",
    run: (e) => {
      const all = [
        ...sectionsOf(e.play).map((x) => [x.where, `${x.title}\n${(x.catch4 ?? []).join("")}\n${joinLines(x.lines)}`]),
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
    key: "version",
    name: "VU-63 版の定数: 遊び方の字（content/play.ts）と面に、版を分ける定数が無く、面は Ver.4 の章だけを出す",
    run: (e) => {
      for (const [file, src] of [["site/content/play.ts", e.playTs], ["site/app/play/page.tsx", e.page]]) {
        const m = src.match(/\bPLAY_VER\w*|\bVERSION\s*===?\s*[34]|=== 4\b/);
        if (m) return `${file} に版を分ける字: ${m[0]}`;
      }
      return /\bPLAY4_CHAPTERS\b/.test(e.page) ? true : "遊び方の面が Ver.4 の章（PLAY4_CHAPTERS）を出していない";
    },
  },
  {
    key: "figs",
    name: "VU-39 絵: どの章にも絵が在り、写しと挿し絵の置き場に代わりの字が在って重ならず、借りた絵を使わず、一時停止を解く前に全部の置き場に絵が在る",
    run: (e) => {
      const secs = sectionsOf(e.play);
      const ids = new Set();
      for (const f of secs.map((x) => x.fig).filter(Boolean)) {
        if (typeof f.id !== "string" || !/^[a-z0-9-]+$/.test(f.id)) return `写しの置き場の名前が無い（${f.id}）`;
        if (!f.shot?.trim()) return `写し ${f.id} に、何が写っているかが無い`;
        if (ids.has(f.id)) return `写しの置き場 ${f.id} が2つ`;
        ids.add(f.id);
      }
      const arts = new Set();
      for (const a of [e.hero, ...secs.map((x) => x.art).filter(Boolean)]) {
        if (!a?.alt?.trim()) return `挿し絵 ${a?.id} に、代わりの字が無い`;
        if (arts.has(a.id)) return `挿し絵 ${a.id} が2か所`;
        arts.add(a.id);
      }
      for (const p of e.play.flatMap((c) => c.pairs ?? [])) if (!p.photo?.trim() || !p.game?.trim()) return `旅の写真の組 ${p.id} に、代わりの字が無い`;
      /* 絵の無い章を作らない。困ったときは、答えを探しに来た人が読む章なので字だけでよい */
      const bare = e.play.filter((c) => c.id !== "help" && !c.art && !c.fig && !c.pairs?.length && !(c.parts ?? []).some((p) => p.art || p.fig));
      if (bare.length) return `絵の無い章: ${bare.map((c) => c.id).join("・")}`;
      const steps = e.play.flatMap((c) => (c.shape === "steps" || c.shape === "cards" ? c.parts.filter((p) => !p.fig).map((p) => p.id) : []));
      if (steps.length) return `画面の写しの無い手順・趣味: ${steps.join("・")}`;
      for (const [file, src] of [["page.tsx", e.page], ["play4.ts", e.play4Src]]) {
        const m = src.match(BORROWED);
        if (m) return `${file} が借りた絵を使う: ${m[0]}`;
      }
      const miss = [...[...ids].filter((id) => !e.figHave.has(id)), ...e.arts.filter((id) => !e.artHave.has(id)).map((id) => `挿し絵 ${id}`)];
      if (!e.paused && miss.length) return `一時停止を解くのに、絵の無い置き場が ${miss.length} 個: ${miss.join("・")}`;
      return true;
    },
  },
  {
    key: "r-layout",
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
    key: "r-formula",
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
    key: "r-copy",
    name: "X04-1 写し: 面が読む K の写し（k4.gen.ts）が、正（k.mjs）と同じ（v4k.mjs --check）",
    run: (e) => {
      const code = checkOf("v4k.mjs", e.v4kEnv);
      return code === 0 ? true : `v4k.mjs --check が ${code} で終わった（node functions/tools/v4k.mjs --write）`;
    },
  },
  {
    key: "r-book",
    name: "X04-1 写し: 面が読む一覧の写し（book4.gen.ts）が、口の表と関数と同じ（v4book.mjs --check）",
    run: (e) => {
      const code = checkOf("v4book.mjs", e.v4bookEnv);
      return code === 0 ? true : `v4book.mjs --check が ${code} で終わった（node functions/tools/v4book.mjs --write）`;
    },
  },
  {
    key: "r-loose",
    name: "X04-1 載せもれ: いまの K は全部の欄が表に在り、知らない K と知らない欄は「まだ表にしていない数」に出る",
    run: (e) => {
      const now = e.rules.loose4(e.k4);
      if (now.length) return `表にしていない数が ${now.length} 件: ${now.map((x) => `${x.id} ${x.key ?? ""}`).join("・")}`;
      const v = e.k4["K-02"];
      const more = {...e.k4, "K-02": {...v, value: {...v.value, newKey: 1}}, "K-999": {...v, what: "新しい K"}};
      const got = e.rpage.page4(more, e.book).loose.map((x) => `${x.id}:${x.key ?? "*"}`).sort().join();
      if (got !== "K-02:newKey,K-999:*") return `足した K-02 の newKey と K-999 のうち、出たのは「${got || "無し"}」`;
      return /loose\.map\(/.test(e.rulesTsx) ? true : "画面（Rules4.tsx）が loose を並べていない";
    },
  },
  {
    key: "r-lists",
    name: "X04-1 一覧: 素材・料理・行き先・乗り物・珍品・店の料理・名所・ペット・アプリが、表に1件も欠けずに載る",
    run: (e) => {
      const p = e.rpage.page4(e.k4, e.book);
      const cells = (id) => {
        const t = p.chapters.flatMap((c) => c.tables).find((x) => x.id === id);
        return t ? t.rows.map((row) => row[0]?.item?.t) : null;
      };
      const want = {
        foods: e.book0.foods, recipes: e.book0.dishes, "dish-price": e.book0.dishes, cities: e.book0.cities, rides: e.book0.rides,
        rares: e.book0.cities.flatMap((c) => c.rares), meals: e.book0.meals, marks: e.book0.landmarks, plots: e.book0.landmarks,
        pets: e.book0.pets, apps: e.book0.apps,
      };
      for (const [id, xs] of Object.entries(want)) {
        const got = cells(id);
        if (!got) return `表 ${id} が無い`;
        const miss = xs.filter((x) => !got.includes(x.name));
        if (!xs.length || miss.length) return `表 ${id} に無い: ${miss.map((x) => x.name).join("・") || "（写しが空）"}`;
      }
      const empty = p.chapters.filter((c) => !c.tables.length || c.tables.some((t) => !t.rows.length || t.rows.some((row) => row.length !== t.cols.length)));
      return empty.length ? `表が無い・行と欄の数が合わない章: ${empty.map((c) => c.title).join("・")}` : true;
    },
  },
  {
    key: "r-sum",
    name: "X04-1 確率: 採れる場所・荷物・珍品・席・料理の星・名所・写真の星の表が、合計 100% になる",
    run: (e) => {
      const tables = e.rpage.page4(e.k4, e.book).chapters.flatMap((c) => c.tables);
      const need = ["pick", "shake", "rare-rate", "cards", "cook-stars", "marks", "shot", "shot-best", ...e.book.streets.map((s) => `street-${s.id}`)];
      for (const id of need) if (!tables.find((t) => t.id === id)?.sum) return `表 ${id} に合計が無い`;
      for (const t of tables.filter((x) => x.sum)) {
        const got = e.rpage.sums4(t).filter((x) => x !== null);
        if (!got.length) return `表 ${t.id} の合計が1つも出ない`;
        const bad = got.find((x) => Math.abs(x - 1) > 1e-6);
        if (bad !== undefined) return `「${t.title}」の合計が ${(bad * 100).toFixed(4)}%`;
      }
      return /sums4\(/.test(e.rulesTsx) ? true : "画面（Rules4.tsx）が合計を出していない";
    },
  },
  {
    key: "r-rate",
    name: "X04-1 割合: 採集の出やすさと、通りに現れる店の割合が、口の関数（poolsOf・時刻表の eats4）の割合と1件ずつ同じ",
    run: (e) => {
      const rows = rowsOf(e);
      for (const kind of GATHER.POINT_KINDS) {
        const pools = GATHER.poolsOf(kind);
        const all = GATHER.pointCount(kind);
        if (rows(kind).length !== pools.length) return `表 ${kind} の食材が ${rows(kind).length} 件 / 口は ${pools.length} 件`;
        for (const [name, share, points] of rows(kind)) {
          const n = pools.find((p) => p.food === name.item.pic.id)?.points.length ?? 0;
          if (points.n !== n) return `${name.item.t}: 同時に採れる数が 面 ${points.n} / 口 ${n}`;
          if (Math.abs(share.p - n / all) > 1e-6) return `${name.item.t}: 出やすさが 面 ${share.p.toFixed(3)} / 口 ${(n / all).toFixed(3)}`;
        }
      }
      for (const st of GOURMET.STREETS4) {
        const got = rows(`street-${st.id}`);
        if (!got.length) return `${st.name}の表が無い`;
        const want = MEETS[st.id];
        if (got.length !== Object.keys(want).length) return `${st.name}の料理が ${got.length} 件 / 口は ${Object.keys(want).length} 件`;
        for (const row of got) {
          const p = row[1]?.p ?? 0;
          const w = want[row[0].item.pic.id] ?? 0;
          if (Math.abs(p - w) > MEET_GAP || (p === 0) !== (w === 0)) return `${st.name} ${row[0].item.t}: 面 ${p.toFixed(3)} / 口の時刻表を ${MEET_DAYS} 日ぶん数えると ${w.toFixed(3)}`;
        }
      }
      return true;
    },
  },
  {
    key: "r-odds",
    name: "X04-1 割合: 料理の星・名所の出やすさ・写真の星が、口の関数（starOfSeed・landmarkPool4・shotStar4）の引く割合と1件ずつ同じ",
    run: (e) => {
      const rows = rowsOf(e);
      for (const [id, want] of [["cook-stars", ODDS.cook], ["shot", ODDS.shot], ["shot-best", ODDS.best]]) {
        if (rows(id).length !== want.length) return `表 ${id} が ${rows(id).length} 行 / 口は ${want.length} 段`;
        for (const [i, w] of want.entries()) {
          const got = rows(id)[i].slice(1).map((c) => c.p);
          const at = w.findIndex((x, j) => !(Math.abs(got[j] - x) <= ODDS_GAP));
          if (got.length !== w.length || at >= 0) return `表 ${id} Lv${i + 1}: 面 ${got.map((x) => x?.toFixed(3)).join("・")} / 口 ${w.map((x) => x.toFixed(3)).join("・")}`;
        }
      }
      const world = {landmarks: PHOTO.landmarks4().length};
      const pool = PHOTO.landmarkPool4(world, K["K-51"].cap);
      const all = pool.reduce((a, x) => a + x.w, 0);
      if (rows("marks").length !== pool.length) return `名所が ${rows("marks").length} 件 / 口は ${pool.length} 件`;
      for (const [name, share, lv] of rows("marks")) {
        const id = name.item.pic.id;
        const w = (pool.find((x) => x.m.plot.id === id)?.w ?? 0) / all;
        if (Math.abs(share.p - w) > 1e-6) return `${name.item.t}: 出やすさが 面 ${share.p.toFixed(4)} / 口 ${w.toFixed(4)}`;
        const can = (x) => PHOTO.landmarkPool4(world, x).some((y) => y.m.plot.id === id);
        if (!can(lv.n) || can(lv.n - 1)) return `${name.item.t}: 撮れるレベルが 面 ${lv.n} で、口と違う`;
      }
      return true;
    },
  },
  {
    key: "r-same",
    name: "X04-1 数: 乗り物の時間と荷物・世話の元気と仲よし度と経験値・休む場所の戻る速さが、口（rideMs・haulSize・K-49・staminaNow）と同じ",
    run: (e) => {
      const tables = tablesOf(e);
      const rows = rowsOf(e);
      if (rows("rides").length !== TRAVEL.RIDES4.length) return "乗り物の数が違う";
      for (const [name, lv, time, items, coins, xp] of rows("rides")) {
        const id = name.item.pic.id;
        const haul = TRAVEL.haulSize(id, 0, 1);
        const got = [lv.n, time.sec, items.n, coins.n, xp.n].join();
        const want = [TRAVEL.rideLevel(id), TRAVEL.rideMs(id) / 1000, haul.items, haul.coins, K["K-26"][id]].join();
        if (got !== want) return `${name.item.t}: 面 ${got} / 口 ${want}（レベル・秒・食材・コイン・経験値）`;
      }
      /* 世話は、欄の見出しと口の欄を組で見る（2つの列を入れ替えると赤い） */
      const cares = tables.find((t) => t.id === "cares");
      const col = (t) => cares.cols.findIndex((c) => c.t === t);
      const pairs = [["使う元気", (id) => PET.energyCost(id)], ["仲よし度", (id) => K["K-49"].intimacy[id]], ["ペットの経験値", (id) => K["K-49"].xp[id]]];
      if (cares.rows.length !== PET.CARES4.length) return "世話の数が違う";
      for (const [i, id] of PET.CARES4.entries()) {
        for (const [t, of] of pairs) if (cares.rows[i][col(t)]?.n !== of(id)) return `世話 ${id} の「${t}」: 面 ${cares.rows[i][col(t)]?.n} / 口 ${of(id)}`;
      }
      /* 休む: 空から休み始めて、面の秒の手前では満タンにならず、面の秒で満タンになる */
      const fact = (t) => rows("stamina").find((row) => row[0].startsWith(t))?.[1]?.sec;
      const full = fact("休む場所で空から満タンまで");
      const point = fact("休む場所で1戻るまで");
      const empty = {residentXp: 0, stamina: {v: 0, at: 0}, rest: {at: 0}};
      const at = (sec) => STAMINA.staminaNow(empty, Math.ceil(sec * 1000));
      const max = at(1e7);
      if (!(at(full) === max && at(full - 1) < max)) return `休む場所で満タンまで: 面 ${full} 秒 / 口はそのとき ${at(full)}、1秒前に ${at(full - 1)}（上限 ${max}）`;
      if (at(600) !== Math.floor(600 / point + 1e-9)) return `休む場所の10分: 面の速さで ${Math.floor(600 / point)} / 口 ${at(600)}`;
      return true;
    },
  },
  {
    key: "r-worth",
    name: "X04-1 値: 料理の売値・レシピの値段・編集の時間・設備と名所の量・島民レベルの境目・デイリーの報酬が、口（sellPrice・recipePrice4・editMs4・goal4・gainResident・K-06）と1件ずつ同じ",
    run: (e) => {
      const tables = tablesOf(e);
      const rows = rowsOf(e);
      const gap = (what, got, want) => got.join() === want.join() ? null : `${what}: 面 ${got.join("・")} / 口 ${want.join("・")}`;
      const bad = [];
      const see = (...a) => bad.push(gap(...a));
      for (const [name, ...sell] of rows("dish-price")) {
        see(`${name.item.t}の売値`, sell.map((c) => c.n), sell.map((_, i) => COOK_PART.sellPrice(`d:${name.item.pic.id}:${i + 1}`)));
      }
      for (const [name, , cook, travel, price] of rows("recipes")) {
        const r = COOK.recipe4(name.item.pic.id);
        const free = r.starter || !!C4.CHAPTER_ITEMS4.recipe[r.id];
        see(`${name.item.t}の並ぶレベルと値段`, [cook?.n, travel?.n, price?.n], free ? [undefined, undefined, undefined] : [r.tier, COOK.recipeTravel4(r), COOK.recipePrice4(r)]);
      }
      /* 列は見出しで引く（並べ替えても、中身が見出しと合っているかを見る） */
      const pick = (id, head) => {
        const t = tables.find((x) => x.id === id);
        const at = t.cols.findIndex((c) => c.t === head);
        return t.rows.map((r) => r[at]);
      };
      see("編集1本の秒", pick("gains", "美食家").map((c) => c.sec), LVS.map((lv) => Math.round(GOURMET.editMs4(lv)) / 1000));
      const slots = tables.find((t) => t.id === "slots");
      const plans = CATALOG.projects4().filter((p) => p.kind !== "landmark").sort((a, b) => a.kind.localeCompare(b.kind) || a.tier - b.tier);
      if (slots.rows.length !== plans.length) return `設備が ${slots.rows.length} 件 / 口は ${plans.length} 件`;
      for (const [i, p] of plans.entries()) {
        for (const [j, c] of slots.cols.entries()) {
          const people = Number(c.t.match(/^(\d+)人のとき$/)?.[1]);
          if (people) see(`${slots.rows[i][0]}（${c.t}）`, [slots.rows[i][j].n], [CATALOG.goal4(p, people)]);
        }
      }
      /* 名所の量: 前の名所がぜんぶ建った1人の島で、口が次に置く1軒の量（ほかに建設中が無いので、段の量だけになる） */
      const plots = PHOTO.landmarks4().map((m) => m.plot);
      for (const [name, need] of rows("plots")) {
        const plot = plots.find((p) => p.id === name.item.pic.id);
        const isle = CHAPTER.islandOfDate4(plot.seen.date);
        const order = CHAPTER.islandPlots4(isle).map((p) => p.id);
        const open = Object.fromEntries(order.slice(0, order.indexOf(plot.id)).map((id) => [id, 1]));
        const put = COOP.step4({...COOP.bookOf4(null), open}, {counts: {...COOP.bookOf4(null).counts, gather: 1}, plays: {}, active: 1}, MEET_AT, isle).works[plot.id];
        see(`${name.item.t}の量（島クエストの画面に出る点）`, [need.n], [put.need]);
      }
      /* 島民レベル: 面の量の1つ手前では上がらず、面の量でちょうど1つ上がって、面のコインをもらう */
      const level = rows("level");
      for (const [i, [lv, need, floor]] of level.entries()) {
        if (!need) continue;
        const go = (xp) => {
          const s = {residentXp: floor.n, coins: 0};
          return [...LEVEL.gainResident(s, xp).levels, s.coins];
        };
        const next = level[i + 1]?.[3]?.n ?? LEVEL.levelCoins(lv.n + 1);
        see(`Lv${lv.n} の次のレベルまでの1つ手前`, go(need.n - 1), [0]);
        see(`Lv${lv.n} の次のレベルまで`, go(need.n), [lv.n + 1, next]);
      }
      const daily = (head) => rows("daily").find((r) => r[0].startsWith(head))?.[1]?.n;
      const n = Number(K["K-05"]);
      see("デイリー1件の経験値・コイン・件数", [daily("1件の島民経験値"), daily("1件のコイン"), daily("1日の件数")], [K["K-06"].xp, K["K-06"].coins, n]);
      see("デイリーをぜんぶ終えたとき", rows("daily").filter((r) => /ぜんぶ終えたとき/.test(r[0])).map((r) => [/経験値/.test(r[0]), r[1].n].join()), [[true, K["K-06"].xp * n].join(), [false, K["K-06"].coins * n].join()]);
      return bad.find(Boolean) ?? true;
    },
  },
  {
    key: "r-coop",
    name: "X04-1 名所と依頼: 同時に進む軒数・よく進む遊び・人が減った島の軽くなり方・依頼が名前で出て同じものだけで進むことが、口（step4・gain4・ease4・makeDaily・hitTask4）と同じ",
    run: (e) => {
      const rows = rowsOf(e);
      const said = (id, head) => rows(id).find((row) => row[0].startsWith(head))?.[1] ?? "";
      const note = (id) => tablesOf(e).find((t) => t.id === id)?.note ?? "";
      const none = COOP.bookOf4(null);
      const isle = CHAPTER.islandOfDate4(PHOTO.landmarks4()[0].plot.seen.date);
      const works = COOP.step4(none, {counts: {...none.counts, gather: 1}, plays: {}, active: 1}, MEET_AT, isle).works;
      const on = Object.keys(works).length;
      if (!note("plots").includes(`同時に${on}軒まで進み`)) return `口は同時に ${on} 軒を進めるのに、面の文が違う: 「${note("plots")}」`;
      /* 2軒目からの量は、進んでいるほかの名所の残り（いちばん多いもの）に、段の量を足したもの */
      const need = Object.values(works).map((w) => w.need);
      const step = rows("plots").map((r) => r[1].n);
      if (need.some((x, i) => x !== (i ? need[i - 1] : 0) + step[i])) return `口が置いた量 ${need.join("・")} が、面の量を順に足したものでない`;
      if (!/進んでいるほかの名所の残り（いちばん多いもの）を足した点/.test(note("plots"))) return "ほかの名所の残りを足すことが、面に無い";
      /* 遊び1回の点: 口がどの名所にも足す点（効かない遊び）と同じ。画面と単位がちがうと、見比べても合わない */
      const lone = PHOTO.landmarks4()[0].plot.id;
      const dots = rows("points").map((r) => r[1].n);
      const adds = Object.keys(e.book0.weights).map((t) => CATALOG.gain4(lone, {kind: t === "photo" ? "shot" : t}));
      if (!dots.length || dots.join() !== adds.join()) return `遊び1回の点: 面 ${dots.join("・")} / 口 ${adds.join("・")}`;
      /* 効くもの: 面に並ぶ数だけ、口でも多く入る遊びが在る（料理・お店の料理・街・食材・前の名所の写真） */
      const kinds = {d: "cook", o: "dine", t: "trip", m: "gather", l: "shot"};
      const keys = [...COOK.RECIPES4.map((x) => `d:${x.id}`), ...e.book0.meals.map((x) => `o:${x.id}`), ...C4.CITIES4.map((x) => `t:${x.id}`),
        ...e.book0.foods.map((x) => `m:${x.id}`), ...e.book0.landmarks.map((x) => `l:${x.id}`)];
      const nameOf = (key) => key[0] === "l" ? `${e.book0.landmarks.find((x) => x.id === key.slice(2)).name}の写真` :
        [...e.book0.dishes, ...e.book0.meals, ...e.book0.cities, ...e.book0.foods].find((x) => x.id === key.slice(2))?.name;
      for (const [name, , likes] of rows("plots")) {
        const id = name.item.pic.id;
        const base = (key) => K["K-85"].unit[key[0] === "l" ? "photo" : kinds[key[0]]];
        const want = keys.filter((key) => CATALOG.gain4(id, {kind: kinds[key[0]], on: key}) === base(key) * K["K-85"].like).map(nameOf).sort();
        const got = likes.items.map((x) => x.t).sort();
        if (got.join() !== want.join()) return `${name.item.t}がよく進む遊び: 面 ${got.join("・")} / 口 ${want.join("・")}`;
      }
      /* 人が減ると軽くなり、増えても重くならない */
      const w = {n: 0, need: 100};
      if (!(COOP.ease4(w, 10, 5) < 100 && COOP.ease4(w, 5, 10) === 100)) return "口では、人が減っても軽くならないか、増えると重くなる";
      if (!/減ると、残りの量が軽くなります。増えても重くなりません/.test(note("slots"))) return `人が減ったときの量が、面に無い: 「${note("slots")}」`;
      /* 依頼は、どれも対象の名前を持ち、面の表の幅に収まり、ちがう対象では進まない */
      const range = Object.fromEntries(Object.keys(K["K-07"].types).map((t, i) => [t, rows("daily-kinds")[i]]));
      for (let u = 0; u < 60; u++) {
        const s = {...ENGINE.fresh4(`u${u}`, MEET_AT), hobbies: Object.fromEntries(["travel", "cook", "gourmet", "photo", "pet"].map((h) => [h, 1])),
          recipes: COOK.RECIPES4.map((x) => x.id)};
        for (const t of DAILY.makeDaily(s, WORLD, `u${u}`, MEET_AT).tasks) {
          if (!t.on) return `口が、対象の名前の無い依頼を出す（${t.type}）`;
          const [, , lo, hi] = range[t.type];
          if (t.need < lo.n || t.need > hi.n) return `依頼 ${t.type} の回数 ${t.need} が、面の ${lo.n}〜${hi.n} の外`;
          if (DAILY.hitTask4(t, {kind: t.type === "photo" ? "shot" : t.type, on: "m:none", spot: t.target})) return `口では、ちがう対象でも依頼 ${t.type} が進む`;
        }
      }
      if (rows("daily-kinds").some((r) => !r[1] || typeof r[1] !== "string") || !/同じものだけ/.test(said("daily-rules", "進むのは"))) return "依頼が名前で出て、同じものだけで進むことが、面に無い";
      /* 頼まれた名所は、引かずにその名所になる */
      const world = {...WORLD, landmarks: 4};
      const pool = PHOTO.landmarkPool4(world, 1).map((x) => x.m.plot.id);
      const wish = pool[pool.length - 1];
      const shot = {...ENGINE.fresh4("u1", MEET_AT), hobbies: {photo: 1}, story: {done: Object.fromEntries(pool.map((x) => [ITEMS.storyId4("landmark", x), 1]))}};
      if (pool.length < 2) return "撮れる名所が1軒しか無く、頼まれた名所が選ばれるかを見られない";
      for (let seed = 1; seed <= 20; seed++) {
        const got = PHOTO.startPhoto(structuredClone(shot), world, MEET_AT, seed, "op", "u1", null, `l:${wish}`);
        if (got.why) return `口で撮影を始められない（${got.why}）`;
        if (got.play.plan.lm !== wish) return "口では、頼まれた名所にならないことがある";
      }
      return /必ずその名所/.test(said("shade", "デイリーで名前が出た名所は")) ? true : "頼まれた名所が必ず出ることが、面に無い";
    },
  },
  {
    key: "r-jewel",
    name: "X04-1 ジュエルと広告: 足りない数では使えず旅も縮まない・余りは次へ回らない・広告の余りは編集だけ次へ回ることを、口（boost.jewel・boost.ad）を通して確かめ、面の文と表が同じことを言う",
    run: (e) => {
      const rows = rowsOf(e);
      const said = (id, head) => rows(id).find((row) => row[0].startsWith(head))?.[1] ?? "";
      const tips = tablesOf(e).find((t) => t.id === "tips");
      /* 表の1行ごとに: その数で、面の時間ちょうどの旅は終えられ、1分長いだけで断られて何も動かない */
      for (const [yen, jewels, time] of tips.rows) {
        const most = trip(time.sec * 1000, jewels.n);
        if (!most.r.ok || most.left !== 0) return `¥${yen.n} の ${jewels.n} 個で、残り ${time.sec} 秒の旅を終えられない（${most.r.why}）`;
        const over = trip(time.sec * 1000 + MIN, jewels.n);
        if (over.r.ok || over.r.why !== "jewels" || over.r.puts || over.left !== time.sec * 1000 + MIN) return `¥${yen.n} の ${jewels.n} 個で、残りがそれより長い旅が動く`;
      }
      const spill = editAfter("boost.jewel");
      const adSpill = editAfter("boost.ad");
      const adTrip = trip(MIN, 0, "boost.ad");
      if (spill !== 0) return "口では、ジュエルの余りが次の編集へ回る";
      if (!(adSpill > 0) || !adTrip.r.ok || adTrip.r.got.boost.ms !== MIN) return "口では、広告の余りが編集で次へ回らないか、旅で消えない";
      const wrong = [
        [/ぜんぶ終える/.test(said("jewel", "使い方")), "残りをぜんぶ終える数を使うこと"],
        [/^使えない/.test(said("jewel", "数が足りないとき")), "足りないあいだは使えないこと"],
        [/^消える/.test(said("jewel", "余った分")), "余りが消えること"],
        [/使えません/.test(tips.note), "投げ銭の表の、足りないあいだは使えないこと"],
        [/編集では次の1本へ回る/.test(said("ads", "残り時間より長く")) && /旅では消える/.test(said("ads", "残り時間より長く")), "広告の余りの扱い"],
      ].find(([ok]) => !ok);
      if (wrong) return `面に無い決まり: ${wrong[1]}`;
      /* 途中まで早められると読める言い方を、ジュエルの行・見出しに戻さない */
      const p = e.rpage.page4(e.k4, e.book);
      const near = [...p.quick.map((q) => `${q.t} ${q.v}`), ...tips.cols.map((c) => c.t), ...rows("jewel").map((r) => `ジュエル ${r.map(e.rpage.text4).join(" ")}`)];
      const loose = near.find((t) => /ジュエル|早められる時間/.test(t) && /早まる|早められる/.test(t) && !/途中までは早められない/.test(t));
      if (loose) return `途中まで早められると読める: 「${loose}」`;
      return tips.cols[2].t === "終えられる残り時間" ? true : `投げ銭の表の見出しが「${tips.cols[2].t}」`;
    },
  },
  {
    key: "r-rule",
    name: "X04-1 こまかい決まり: 市場の手数料・もらうレシピ・覚えている途中の拾う食材・荷物の配りかた・ぶれた写真・ご飯・付箋の特典・名所の開きかたが、口の操作と同じ",
    run: (e) => {
      const rows = rowsOf(e);
      const said = (id, head) => rows(id).find((row) => row[0].startsWith(head))?.[1] ?? "";
      const note = (id) => tablesOf(e).find((t) => t.id === id)?.note ?? "";
      /* 手数料: 割合・切り捨て・最低額 */
      const fee = said("market-more", "売れたときの手数料");
      const rate = Number(K["K-58"].fee);
      const cut = Math.ceil(1.9 / rate);
      if (MARKET.marketFee4(cut) !== Math.floor(cut * rate)) return "口の手数料が、切り捨てでない";
      if (!fee.startsWith(e.rpage.pct4(rate)) || !/切り捨て/.test(fee) || !fee.includes(`最低${MARKET.marketFee4(1)}コイン`)) return `手数料の書き方が、口と違う: 「${fee}」`;
      /* もらうレシピは、クッキングのレベル1でも作り始められる */
      const op = (part, type) => part.ops.find((o) => o.type === type);
      for (const id of Object.keys(C4.CHAPTER_ITEMS4.recipe)) {
        const s = ENGINE.fresh4("u1", MEET_AT);
        s.recipes = [id];
        for (const [f, n] of Object.entries(COOK.recipe4(id).uses)) BAG.addItem4(s, WORLD.island, `m:${f}`, n, MEET_AT);
        const r = op(COOK_PART.cookPart, "cook.start").run(s, {stove: 1, recipe: id}, CTX());
        if (!r.ok) return `口では、もらった ${id} をレベル1で作れない（${r.why}）`;
      }
      if (!/もらうレシピには、レベルの決まりがありません/.test(note("recipes"))) return "もらうレシピにレベルの決まりが無いことが、面に無い";
      /* 拾う食材: ぜんぶ採った直後でも、覚えている途中は種類ごとに1か所出ている */
      const used = (done) => {
        const s = ENGINE.fresh4("u1", MEET_AT);
        if (done) s.intro = {done: Object.fromEntries(K["K-77"].map((x) => [x.ev, 1])), seen: {}};
        const all = GATHER.pointsOf(s, WORLD.island, "u1", MEET_AT);
        s.local = {[WORLD.island]: {...(s.local?.[WORLD.island] ?? {}), points: Object.fromEntries(all.map((x) => [x.id, MEET_AT]))}};
        return GATHER.pointsOf(s, WORLD.island, "u1", MEET_AT).filter((x) => x.wait === 0);
      };
      if (used(false).length !== GATHER.poolsOf("pick").length || used(false).some((x) => x.kind !== "pick") || used(true).length) return "口では、覚えている途中の拾う食材の出かたが違う";
      if (!/どの種類も、1か所はいつでも採れる/.test(said("cook-learn", "拾う食材は"))) return "覚えている途中に拾う食材を待たないことが、面に無い";
      /* 荷物: 面の個数ごとに、ちょうど面の割合になる */
      const per = Number(note("cards").match(/食材(\d+)個ごとに/)?.[1]);
      if (!per) return "荷物の配りかたが、面に無い";
      for (const [j, city] of C4.CITIES4.entries()) {
        for (const round of [0, 1]) {
          const got = Array.from({length: per}, (_, i) => TRAVEL.cardAt4(city, 77, round * per + i));
          for (const row of rows("cards")) {
            const n = got.filter((x) => x === row[0].item.pic.id).length;
            if (Math.abs((row[j + 1]?.p ?? 0) - n / per) > 1e-9) return `${city.name}の荷物 ${per} 個のうち、${row[0].item.t}が ${n} 個（面は ${row[j + 1]?.p ?? 0}）`;
          }
        }
      }
      /* 写真: 3枚ともぶれたら、何も付かず、使ったものも戻らない */
      const shot = ENGINE.fresh4("u1", MEET_AT);
      shot.play = {photo: {id: "p", plan: {lm: PHOTO.landmarks4()[0].plot.id, size: 1, lv: 1, cap: 1, w: {bands: []}}, steps: Array.from({length: PHOTO.SHOTS4}, (_, i) => ({i, judge: "0"}))}};
      BAG.localOf(shot, WORLD.island);
      const kept = JSON.stringify([shot.stamina, shot.local, shot.bag]);
      const blur = PHOTO.finishPhoto(shot, WORLD, MEET_AT, 1);
      if (blur.star !== 0 || blur.item || blur.xp || JSON.stringify([shot.stamina, shot.local, shot.bag]) !== kept) return "口では、ぜんぶぶれても何かが付くか、戻る";
      if (!note("shot-best").includes(`${PHOTO.SHOTS4}枚ともぶれると、写真も経験値も付かず、使ったスタミナ${K["K-12"].photo}`) || !/戻りません/.test(note("shot-best"))) return "ぜんぶぶれたときの決まりが、面に無い";
      /* 名所: レベルごとに開く数と、上限のレベルで開く残り */
      const by = Object.fromEntries(LVS.map((lv) => [lv, PHOTO.landmarks4().filter((m) => PHOTO.unlockLv(m.order) === lv)]));
      const cap = K["K-51"].cap;
      const step = by[1].length;
      if (LVS.slice(0, -1).some((lv) => by[lv]?.length !== step)) return "口では、レベルごとに開く名所の数がそろっていない";
      const open = said("photo-more", "レベルが1つ上がるごとに撮れるようになる名所");
      if (!open.startsWith(`${step}軒ずつ`) || (by[cap].length !== step) !== open.includes(`Lv${cap}で残りぜんぶ`)) return `名所の開きかたが、口と違う: 「${open}」`;
      const w = K["K-39"].weights;
      if (![["普通", w.common], ["やや珍しい", w.uncommon], ["珍しい", w.rare]].every(([t, x]) => note("marks").includes(`${t}${x}`))) return "名所の珍しさごとの割合が、面に無い";
      /* ご飯: 作ったことの無い料理は断る */
      const food = COOK.RECIPES4.find((r) => r.pet);
      const s = {...ENGINE.fresh4("u1", MEET_AT), pets: ["x"], dex: {}};
      if (PET.feed4(s, "x", `d:${food.id}:1`, WORLD.island, MEET_AT).why !== "not-dex") return "口では、作ったことの無い料理もご飯にできる";
      if (!/自分で作ったことのある料理だけ/.test(note("cares"))) return "ご飯にできる料理の決まりが、面に無い";
      /* 付箋: ショートの宛先なら、案でなくても付く */
      if (!["shorts-idea", "shorts-improvement-idea"].every(TIP4.isShortTheme4)) return "口では、ショートの宛先の付箋に特典が付かない";
      if (!/ショートについての付箋/.test(said("note", "もらい方"))) return "付箋の特典の条件が、口より狭い";
      /* 付箋: ひとことだけ・編集所が空のときは付かない（決定の記録 0138）。字数は口の線と同じ */
      const line = said("note", "付くだけの中身");
      if (!line.startsWith(`${TIP4.TIP_LETTERS4}字以上`) || !line.includes(`${TIP4.TIP_PARTS4}つのこと`)) return `付箋の特典が付く中身が、口と違う: 「${line}」`;
      const idle = STUDIO.postEdit4(ENGINE.fresh4("u1", MEET_AT), 2, MEET_AT);
      return idle.miss === "empty" && /付かない.*1回は残る/.test(said("note", "編集所が空のとき")) ? true : "編集所が空のときの付箋の特典が、口と違う";
    },
  },
  {
    key: "r-said",
    name: "X04-1 決まりの文: 合図を逃したとき・覚えている途中・席の料理・芸の練習・買ってから使えるまでが、口のふるまいと同じ",
    run: (e) => {
      const rows = rowsOf(e);
      const said = (id, head) => rows(id).find((row) => row[0].startsWith(head))?.[1] ?? "";
      const r = COOK.RECIPES4[0];
      const play = (made) => {
        const plan = COOK.makePlan(r, 1, made);
        const judge = COOK.judgeInput(plan, 0, {t: null});
        return {end: COOK.cookDeadline(plan, 0, 0), failed: COOK.failedOf({steps: [{i: 0, judge}]})};
      };
      if (!play(null).failed || play(null).end === null) return "口では、合図を逃しても失敗しない";
      if (!/失敗/.test(said("cook-miss", "合図が出ているあいだに")) || !/戻らない/.test(said("cook-miss", "コンロに入れた材料")) ||
        !/付かない/.test(said("cook-miss", "クッキングの経験値"))) return "合図を逃したときの決まりが、面に無い";
      const calm = play(0).end === null && !play(0).failed;
      if (calm !== /押すまで消えない/.test(said("cook-learn", "合図は"))) return `覚えている途中の合図: 口は${calm ? "押すまで消えない" : "消える"}のに、面の文が違う`;
      /* 焦げた品の材料: 覚えている途中だけ、その場で戻る。口（cook.end）を通し、面の2つの表が同じことを言うかを見る */
      const burnt = (made) => {
        const s = ENGINE.fresh4("u1", MEET_AT);
        for (const [x, n] of Object.entries(r.uses)) BAG.addItem4(s, WORLD.island, `m:${x}`, n, MEET_AT);
        const plan = COOK.makePlan(r, 1, made);
        s.play = {cook: {"1": {id: "p", seed: 1, startAt: MEET_AT, clock: 0, paid: Object.fromEntries(Object.entries(r.uses).map(([x, n]) => [`m:${x}`, n])), plan, steps: [{i: 0, judge: "miss", at: plan.at[0]}], shownAt: null}}};
        const got = COOK_PART.cookPart.ops.find((o) => o.type === "cook.end").run(s, {stove: 1}, CTX({now: MEET_AT + 9e6}));
        return got.ok && got.got.cooked.failed ? !!got.got.cooked.back : `焦げた品を片づけられない（${got.why ?? "焦げていない"}）`;
      };
      const [learnt, after] = [burnt(0), burnt(null)];
      if (typeof learnt === "string" || typeof after === "string") return [learnt, after].find((x) => typeof x === "string");
      if (after) return "口では、覚え終えたあとも焦げた品の材料が戻る";
      if (learnt !== /材料は戻る/.test(said("cook-learn", "合図を逃して失敗しても")) || learnt !== /途中は、戻る/.test(said("cook-miss", "コンロに入れた材料")))
        return `覚えている途中に焦げた品の材料: 口は${learnt ? "戻す" : "戻さない"}のに、面の文が違う`;
      /* 店は持ち物で変わらず、入れるのは、レシピを持っていて、その通りに居る人だけ。口を通して、面の決まりの表が同じことを言うかを見る */
      const [st, far] = GOURMET.STREETS4;
      const none = ENGINE.fresh4("u1", MEET_AT);
      none.hobbies = {...none.hobbies, gourmet: {at: 1, by: "level"}};
      none.intro.done = Object.fromEntries(K["K-77"].map((x) => [x.ev, 1]));
      const all = ownAll(structuredClone(none), 1);
      const list = (s) => GOURMET.shopsOf4(s, "balkans", EATS, st, MEET_AT, MEET_AT + 7_200_000);
      if (JSON.stringify(list(none)) !== JSON.stringify(list(all))) return "口では、レシピを持っているかで現れる店が変わる";
      const at = list(none).find((x) => x.openAt > MEET_AT);
      const why = (s, street) => GOURMET.enterShop(structuredClone(s), {street, eat: at.id}, "balkans", EATS, at.openAt, 1, "op-1").why ?? "ok";
      const got = [why(all, st.id), why(none, st.id), why(all, far.id)].join("・");
      if (got !== "ok・no-recipe・gone") return `口の断りかたが違う（${got}）`;
      if (!/レシピを持っていて、その店の通りに居る人/.test(said("eat-rule", "入れるのは")) || !/入れない/.test(said("eat-rule", "レシピを持っていない料理の店は"))) return "だれが入れるかが、面に無い";
      const note = tablesOf(e).find((t) => t.id === "tricks").note;
      if (!["芸の練習", "遊ぶ"].every((w) => note.includes(`「${w}」`))) return "芸を覚える世話が、面に2つとも無い";
      const buy = tablesOf(e).find((t) => t.id === "after-buy");
      if (buy?.rows.length !== 4 || !/物語/.test(buy.note)) return "買ってから使えるまでの表が無い";
      const bare = ["recipes", "cities", "meals", "adopt"].filter((id) => !/物語が始まり、終えると/.test(tablesOf(e).find((t) => t.id === id).note ?? ""));
      if (bare.length) return `買っても物語を終えるまで使えないことが無い表: ${bare.join("・")}`;
      return tablesOf(e).find((t) => t.id === "slots").note.includes(`直近${TREE.QUEST.activeDays}日`) ? true : "人数の数え方（直近の日数）が、口と違う";
    },
  },
  {
    key: "r-moves",
    name: "X04-1 直書き: 表に出した K の欄と一覧の数を1つずつ変えると、面の字も変わる",
    run: (e) => stuckOf(e.rpage),
  },
  {
    key: "r-fast",
    name: "X04-1 時間短縮: 乗り物と編集ごとのジュエルの数・円・広告の回数が、口の数えかた（boost.ts）と同じで、K を変えると付いてくる",
    run: (e) => {
      const table = (k) => e.rpage.page4(k, e.book).chapters.flatMap((c) => c.tables).find((t) => t.id === "fast");
      for (const [t, min, jewels, yen, ads] of table(e.k4).rows) {
        const ms = min.sec * 1000;
        const want = BOOST.jewelCost4(ms);
        if (jewels.n !== want) return `${t}: ジュエル ${jewels.n} 個 / 口 ${want} 個`;
        if (yen.n !== want * e.book.jewel.yen) return `${t}: ¥${yen.n} / ${want} 個ぶんは ¥${want * e.book.jewel.yen}`;
        if (ads.n !== Math.ceil(ms / BOOST.adMs4())) return `${t}: 広告 ${ads.n} 回 / 口 ${Math.ceil(ms / BOOST.adMs4())} 回`;
      }
      if (table(e.k4).rows.length !== e.book.rides.length + 2) return "乗り物の数＋編集2行になっていない";
      const k65 = e.k4["K-65"];
      const twice = table({...e.k4, "K-65": {...k65, value: {...k65.value, jewelMin: k65.value.jewelMin * 2}}});
      const long = twice.rows.length - 3;
      const now = table(e.k4).rows[long][2].n;
      return twice.rows[long][2].n === Math.ceil(now / 2) ? true : `1つで早まる時間を倍にしても、要る数が ${now} → ${twice.rows[long][2].n}`;
    },
  },
  {
    key: "r-words",
    name: "X04-1 字: 早見表・章・表に、K の番号・欄の英語の名前・版の言い方・名前の無い鍵が無く、数を字に書いていない",
    run: (e) => {
      const p = e.rpage.page4(e.k4, e.book);
      const say = [
        ...p.quick.flatMap((q) => [q.t, q.v]),
        ...p.chapters.flatMap((c) => [c.title, c.claim, ...c.states.flatMap((s) => [s.t, s.why]),
          ...c.tables.flatMap((t) => [t.title, t.note ?? "", ...t.cols.flatMap((x) => [x.t, x.u ?? ""]), ...t.rows.flatMap((row) => row.map(e.rpage.text4))])]),
      ];
      if (say.length < 500) return `読めた字が ${say.length} 個しか無い`;
      for (const s of say) {
        const m = s.match(/K-\d+|V-[A-Z]\d+|Ver\.?\s*\d|いまの版|前の版|旧版|版を|名前がまだ無い|undefined|NaN|Infinity/);
        if (m) return `「${s.slice(0, 40)}」に ${m[0]}`;
        const en = s.replace(/FlixBus|Stripe|Doneru|Lv(?=\d)/g, "").match(/[A-Za-z]{2,}/);
        if (en) return `「${s.slice(0, 40)}」に英語の字 ${en[0]}`;
      }
      /* 数を字に書いていないか（「1日」「1回」のような単位の 1 はよい。差し込みは外して見る） */
      const typed = [...stringsIn(e.rpageTs), ...e.rules.RULES4_CHAPTERS.flatMap((c) => [c.title, c.claim])].map((s) => s.replace(/\$\{[^{}]*\}/g, "")).filter((s) => /[ぁ-んァ-ヶ一-龠]/.test(s) && /[2-9０-９]|\d\d/.test(s));
      return typed.length ? `字に数を書いた: 「${typed[0].slice(0, 60)}」` : true;
    },
  },
  {
    key: "r-gate",
    name: "X04-1 関所: オーナーと分かってから表の束を降ろし、ほかの人には何も出さない。索引に出さない。出す版は1つだけ",
    run: (e) => {
      const gate = codeOnly(e.gateTsx);
      if (!/return useOwner\(\) \? <Rules4 \/> : null;/.test(gate)) return "関所が「オーナーなら表、ほかは無し」になっていない";
      const stat = e.gateTsx.split("\n").filter((l) => /^import /.test(l) && /Rules4|rulesPage4|gen"|content\//.test(l));
      if (stat.length || !/dynamic\(\(\) => import\("@\/components\/game\/v4\/Rules4"\), \{ ssr: false \}\)/.test(e.gateTsx)) return "表の束を先に読み込んでいる";
      if (/Rules4|rulesPage4/.test(codeOnly(e.rulesPageTsx))) return "面の器（page.tsx）が表を直接読み込んでいる";
      if (!codeOnly(e.rulesPageTsx).includes("robots: { index: false, follow: false }")) return "noindex が無い";
      return /tablist|VERSIONS/.test(gate) ? "版の札が残っている" : true;
    },
  },
];

/* ================================================================ 口の操作を通す道具（V-X04-1 の決まりの文の相手） */

const MIN = 60_000;
const LVS = Array.from({length: K["K-51"].cap}, (_, i) => i + 1);
const WORLD = {island: "balkans", landmarks: 1, eats: EATS};
/** 操作の文脈（広告は出せることにする） */
const CTX = (over = {}) => ({uid: "u1", now: MEET_AT, world: WORLD, seed: 7, op: "op-1", place: "live", ads: true, ...over});
const boostOp = (type) => BOOST_PART.boostPart.ops.find((o) => o.type === type);
/** ジュエル `n` 個の台帳（1件） */
const lots = (n) => (n ? [{id: "a", data: LEDGER.lotDoc({id: "a", n, source: "tip", ref: "a", now: MEET_AT - MIN, days: 180}, 0).doc}] : []);
const TICKET = "a".repeat(16);
/** 見終わった広告の券を持たせて、時間短縮の操作を1つ通す（`s` は書き換わる） */
const boost = (s, type, aim, n) => {
  s.adTicket = {id: TICKET, at: MEET_AT - BOOST.AD_WAIT_MS4 - 1, exp: MEET_AT + MIN};
  return boostOp(type).run(s, type === "boost.ad" ? {aim, ticket: TICKET} : aim, CTX({side: {[BOOST.JEWEL_READ]: lots(n)}}));
};
/** 残り `ms` の旅に、ジュエル `n` 個（か広告1回）を使う。答えと、旅の残り */
function trip(ms, n, type = "boost.jewel") {
  const s = ENGINE.fresh4("u1", MEET_AT);
  s.trips = {"trip-1": {city: "tirana", ride: "bus", startedAt: MEET_AT, endsAt: MEET_AT + ms}};
  const r = boost(s, type, {target: "trip", slot: "trip-1"}, n);
  return {r, left: s.trips["trip-1"].endsAt - MEET_AT};
}
/** 編集が1本（残り1分）と、列に1本。1本目を終えたあとの、次の1本が短くなった分（ms） */
function editAfter(type) {
  const s = ENGINE.fresh4("u1", MEET_AT);
  const key = `f:${PHOTO.landmarks4()[0].plot.id}:1`;
  s.edit = {...s.edit, queue: [{key, at: MEET_AT}, {key, at: MEET_AT}, {key, at: MEET_AT}],
    lanes: Object.fromEntries(Array.from({length: STUDIO.lanesOf(WORLD)}, (_, i) => [STUDIO.laneId(i + 1), {key, startedAt: MEET_AT, endsAt: MEET_AT + MIN * (i ? 9 : 1)}])), done: []};
  const r = boost(s, type, {target: "edit"}, 1);
  if (!r.ok) throw new Error(`編集に使えない（${r.why}）`);
  const full = GOURMET.editMs4(1);
  /* 次に入った1本は、丸ごとの時間から始まる（余りが回っていれば、仕上がった数が増えるか、短い） */
  const next = Object.values(s.edit.lanes).map((l) => l.endsAt - MEET_AT);
  return (s.edit.done.length - 1) * full + (next.includes(full) ? 0 : full - Math.max(...next));
}

/* ================================================================ 一式 */

/** ゲーム・`/me`・`/tip` で同じ部品の着せ替え（「？」の置き場はここ。`WearPanel.tsx`） */
const WARDROBE = join(SITE, "components/wardrobe");
/**
 * `site/components/game/v4/` と `site/components/wardrobe/` の全部の .ts・.tsx（深さを問わない）。画面の作り直しで
 * ファイルの名前と置き場が替わっても、「？」の置き場と「開く」の送り手をここから探す。着せ替えのものは `wardrobe/…` の名前
 */
const V4SRC = (() => {
  const out = {};
  const walk = (root, dir, tag) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(root, p, tag);
      else if (/\.tsx?$/.test(name)) out[`${tag}${p.slice(root.length + 1)}`] = readFileSync(p, "utf8");
    }
  };
  walk(V4, V4, "");
  const v4n = Object.keys(out).length;
  if (v4n < 10) blind(`Ver.4 の画面のファイルが ${v4n} 本しか無い`);
  walk(WARDROBE, WARDROBE, "wardrobe/");
  if (Object.keys(out).length === v4n) blind("着せ替えの部品（site/components/wardrobe/）のファイルが1本も無い");
  return out;
})();
const PAGE = read("site/app/play/page.tsx");
const PLAY_TS = read("site/content/play.ts");
/** 島のくらしの一時停止（`content/game.ts` の `GAME_PAUSED`）。字で読む（画面の側の表を丸ごと読まない） */
const PAUSED = (() => {
  const m = read("site/content/game.ts").match(/export const GAME_PAUSED\s*=\s*(true|false)\b/);
  if (!m) blind("content/game.ts に GAME_PAUSED の行が無い");
  return m[1] === "true";
})();
/** 図の置き場に絵が在るもの（`site/public/play/fig/<id>.webp`） */
const FIG_HAVE = new Set(PLAY4.play4Figs().map((f) => f.id)
  .filter((id) => existsSync(join(SITE, "public/play/fig", `${id}.webp`))));
/** 挿し絵の置き場に絵が在るもの（`site/public/play/art/<id>.webp`） */
const ART_HAVE = new Set(PLAY4.play4Arts().filter((id) => existsSync(join(SITE, "public/play/art", `${id}.webp`))));
console.log(`# 遊び方の挿し絵: 置き場 ${PLAY4.play4Arts().length} 個のうち、絵が在るのは ${ART_HAVE.size} 個`);
console.log(`# 遊び方の図: 置き場 ${PLAY4.play4Figs().length} 個のうち、絵が在るのは ${FIG_HAVE.size} 個` +
  `（島のくらしの一時停止 ${PAUSED ? "中。解く前に全部そろえる" : "は解いている。全部そろっていなければ赤"}）`);

/* ---------------------------------------------- 通りに現れる店を、口の時刻表で数える（V-X04-1 の割合の相手） */

/** 数える日数（ひと回りの札を配る形なので、割合はほとんどぶれない）と、許す差 */
const MEET_DAYS = 60;
const MEET_GAP = 0.005;
/** 数え始める時刻（何時でもよい） */
const MEET_AT = 2e12;
const MEETS = Object.fromEntries(GOURMET.STREETS4.map((st) => {
  const list = TIMETABLE.eats4(EATS, "balkans", st, MEET_AT, MEET_AT + MEET_DAYS * 86_400_000);
  const out = {};
  for (const x of list) out[x.dish] = (out[x.dish] ?? 0) + 1 / list.length;
  return [st.id, out];
}));

/* ---------------------------------------------- 料理の星と写真の星を、口に引かせて数える（V-X04-1 の割合の相手） */

/** 1つのレベルにつき引く回数（種を決めているので、何回回しても同じ答え）と、許す差（数えのぶれの、標準偏差のおよそ4つ分） */
const ODDS_N = 40_000;
const ODDS_GAP = 0.01;
/** 決まった並びの乱数（mulberry32） */
const dice = (seed) => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const ODDS = (() => {
  const lvs = Array.from({length: K["K-51"].cap}, (_, i) => i + 1);
  const tally = (len, draw) => {
    const n = Array(len).fill(0);
    for (let i = 0; i < ODDS_N; i++) n[draw(i)] += 1 / ODDS_N;
    return n;
  };
  const stars = Number(K["K-53"]);
  const cook = lvs.map((lv) => tally(stars, (i) => COOK.starOfSeed(lv, i + 1) - 1));
  /* 写真は、ふつうの腕前のずれ（K-79 の skillSdMs の正規分布）で押し、口の判定（幅と星の上限）に渡す。0 はぶれた */
  const shoot = (times) => lvs.map((lv) => {
    const w = PHOTO.widths4(lv);
    const r = dice(lv * 1000 + times);
    const one = () => PHOTO.shotStar4(w, QUALITY.starCap(lv), PHOTO.normInv(r()) * K["K-79"].skillSdMs);
    return tally(stars + 1, () => Math.max(...Array.from({length: times}, one)));
  });
  return {cook, shot: shoot(1), best: shoot(PHOTO.SHOTS4)};
})();

/* ---------------------------------------------- 数を1つずつ変えて、面の字が変わるかを見る */

/**
 * 面が K の写しから読まず、口が計算し終えた数（`book4.gen.ts`）で出している K の欄 → その数の在る一覧の欄。
 * 一覧の数も下で1つずつ変えて見るので、どちらを直書きしても落ちる
 */
const VIA_BOOK = {
  "K-17.play": "cares", "K-17.trick": "cares", "K-19": "apps", "K-20.audioGuideUses": "apps", "K-20.nanitabeyoUses": "apps", "K-21": "rides",
  "K-22.items": "rides", "K-22.coins": "rides", "K-23": "cities", "K-25.cities": "cities", "K-25.vehicles": "rides", "K-33.trip": "cities",
  "K-37.unlockLv": "meals", "K-40.hitBase": "shots", "K-40.hitPerLevel": "shots", "K-40.starDist": "shots",
  "K-40.highPerLevel": "shots", "K-43.need": "projects", "K-43.tiers": "projects", "K-44.baseMin": "editMin", "K-45.base": "media", "K-50": "trickNeed", "K-75": "rest",
  "K-60": "projects", "K-68": "tiers", "K-69": "grace", "K-71": "cookStars", "K-81": "waits", "K-82": "chapters",
  "K-85.unit": "weights", "K-85.step": "landmarks",
};
const viaOf = (path) => Object.keys(VIA_BOOK).find((x) => path === x || path.startsWith(`${x}.`));
/** 値の中の数の道（`["types", "trip", "0"]`） */
const leaves = (v, path = []) => typeof v === "number" ? [path] :
  v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => leaves(x, [...path, k])) : [];
/** 道の先の数だけを変えた写し */
const bump = (root, path) => {
  const more = (x) => x * 1.5 + 1;
  if (!path.length) return more(root);
  const out = Array.isArray(root) ? [...root] : {...root};
  out[path[0]] = bump(root[path[0]], path.slice(1));
  return out;
};
const stuckSaid = new Map();
/**
 * 変えても面の字が変わらない数を1つ返す（無ければ true）。見るのは面の組みかたで、データは崩していない写しを使う
 * @param {object} rpage 面の組みかた（`rulesPage4.ts`）
 * @return {string|true} 答え
 */
function stuckOf(rpage) {
  if (stuckSaid.has(rpage)) return stuckSaid.get(rpage);
  const words = (k, b) => {
    try {
      const p = rpage.page4(k, b);
      return JSON.stringify([p.quick, p.chapters.map((c) => [c.claim, c.states, c.tables.map((t) => [t.title, t.note, t.cols, t.rows.map((row) => row.map(rpage.text4))])])]);
    } catch {
      /* 段の数を変えると、一覧の写しの長さと合わずに組めない（段の数を読んでいる印） */
      return "";
    }
  };
  const base = words(K4, BOOK4);
  const look = () => {
    if (!base) return "いまの写しで面が組めない";
    let seen = 0;
    const used = new Set();
    for (const [id, s] of Object.entries(RULES.SHOWN4)) {
      if (!K4[id] || (s !== true && !Array.isArray(s))) continue;
      const v = K4[id].value;
      for (const path of leaves(v)) {
        if (s !== true && !s.includes(path[0])) continue;
        seen += 1;
        const name = [id, ...path].join(".");
        const moved = words({...K4, [id]: {...K4[id], value: bump(v, path)}}, BOOK4) !== base;
        const via = viaOf(name);
        if (!moved && !via) return `${name} を変えても、面の字が変わらない（直書きか、出していないのに名簿に載せた）`;
        if (!moved) used.add(via);
      }
    }
    const idle = Object.keys(VIA_BOOK).filter((x) => K4[x.split(".")[0]] && !used.has(x));
    if (idle.length) return `一覧から出していることにした欄が、面で直に読まれている: ${idle.join("・")}`;
    const gone = Object.values(VIA_BOOK).filter((x) => !(x in BOOK4));
    if (gone.length) return `一覧に無い欄: ${gone.join("・")}`;
    for (const path of leaves(BOOK4)) {
      seen += 1;
      if (words(K4, bump(BOOK4, path)) === base) return `一覧の ${path.join(".")} を変えても、面の字が変わらない（直書きか、面に出していない数を写している）`;
    }
    return seen > 1000 ? true : `変えた数が ${seen} 個しか無い`;
  };
  const said = look();
  stuckSaid.set(rpage, said);
  return said;
}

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

/** 一覧の写しを1か所だけ古くした置き場（v4book.mjs の V4BOOK_OUT に渡す） */
const STALE_BOOK = (() => {
  const file = join(TMP, "book4.stale.ts");
  const from = JSON.stringify(BOOK4.apps[0]);
  const src = read("site/components/game/v4/book4.gen.ts");
  if (src.split(from).length !== 2) blind(`古い一覧の写しを作れない（${from} が写しに1か所で無い）`);
  writeFileSync(file, src.replace(from, JSON.stringify({...BOOK4.apps[0], price: BOOK4.apps[0].price + 1})));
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
    place: {...HELP.HELP4_PLACE},
    v4src: {...V4SRC},
    css: {
      "ui/ui4.css": read("site/components/game/v4/ui/ui4.css"),
      "help4.css": read("site/components/game/v4/help4.css"),
      "hobby4.css": read("site/components/game/v4/screens/hobby/hobby4.css"),
      "screens4.css": read("site/components/game/v4/screens/screens4.css"),
      "wardrobe.css": read("site/components/wardrobe/wardrobe.css"),
    },
    open: OPEN,
    story: clone(STORY),
    play: clone(PLAY4.PLAY4_CHAPTERS),
    playIds: [...PLAY4.PLAY4_IDS],
    playHead: [PLAY4.PLAY4_TITLE_TAIL, ...PLAY4.PLAY4_LEAD_PARTS, PLAY4.PLAY4_DESCRIPTION, ...PLAY4.PLAY4_END_PARTS],
    hero: clone(PLAY4.PLAY4_HERO),
    playTs: PLAY_TS,
    page: PAGE,
    play4Src: V4SRC["play4.ts"],
    paused: PAUSED,
    figHave: new Set(FIG_HAVE),
    arts: PLAY4.play4Arts(),
    artHave: new Set(ART_HAVE),
    tipName: {...PLAY4.TIP4_NAME},
    rules: RULES,
    k4: K4,
    k: K,
    chapters: clone(RULES.RULES4_CHAPTERS),
    level: LEVEL,
    starCap: clone(SITE_K.STAR_CAP),
    v4kEnv: {},
    v4bookEnv: {},
    rpage: RPAGE,
    book: clone(BOOK4),
    /* 一覧が欠けていないかは、崩していない写しと比べる */
    book0: BOOK4,
    rpageTs: V4SRC["rulesPage4.ts"],
    rulesTsx: V4SRC["Rules4.tsx"],
    gateTsx: read("site/components/me/GameRulesGate.tsx"),
    rulesPageTsx: read("site/app/me/game-rules/page.tsx"),
  };
  const viaPatch = async (file, pairs) => {
    if (!patched.has(patches.tag)) patched.set(patches.tag, await importPatched(file, pairs));
    return patched.get(patches.tag);
  };
  const chapter = (id) => env.play.find((c) => c.id === id);
  const part = (cid, pid) => chapter(cid).parts.find((p) => p.id === pid);
  /* 置き場の名前が替わっても当たるよう、字で探して崩す。当たらなければ対照を当てられないので投げる */
  const swap = (re, to) => {
    let n = 0;
    for (const k of Object.keys(env.v4src)) {
      const next = env.v4src[k].replace(re, (...a) => {
        n += 1;
        return typeof to === "function" ? to(...a) : to;
      });
      env.v4src[k] = next;
    }
    if (!n) throw new Error(`細工が当たらない: ${re}`);
  };
  switch (patches.tag) {
    case "h-board": env.boards = env.boards.filter((id) => id !== "market"); delete env.help.market; break;
    case "h-place": delete env.place.studio; break;
    case "t-two": env.help.cook = env.help.cook.replace("見に行きましょう。", "見に行こう。"); break;
    case "t-dup": {
      const p = part("hobby", "cook");
      chapter("memory").parts = [{...p, id: "cook2", art: undefined, fig: {...p.fig, id: "cook2"}}];
      /* 足した節の図にも絵が在ることにする（一時停止を解いたあとも、狙いの「1か所」だけを赤くする） */
      env.figHave = new Set([...env.figHave, "cook2"]);
      break;
    }
    case "h-old": env.help.pet = env.help.pet.replace("いっしょに島を歩きます。", "いっしょに島を歩き、病気のときは病院へ。"); break;
    case "h-old-farm": env.help.shop = env.help.shop.replace("売店では食材を買えて", "売店では畑の食材を買えて"); break;
    case "h-count": env.help.cook = env.help.cook.replace("コンロの上に", "1品につき2回、コンロの上に"); break;
    case "h-long": env.help.level += "島のみんなで見せ合える。"; break;
    case "h-inner": env.help.shop = env.help.shop.replace("アプリの棚には", "アプリのバフには"); break;
    case "w-board":
      swap(/(<[A-Z]\w*\b[^>]*\bhelp=)"market"|<Help4 id="market"/g, (m, head) => (head ? `${head}"shop"` : '<Help4 id="shop"'));
      break;
    case "w-wear": {
      /* 着せ替えの部品の「？」を外す（検証用の図鑑の画面の「？」だけが残る） */
      const f = Object.keys(env.v4src).find((k) => k.startsWith("wardrobe/") && /<Help4 id="wear"/.test(env.v4src[k]));
      if (!f) throw new Error("細工が当たらない: 着せ替えの部品に <Help4 id=\"wear\" が無い");
      env.v4src[f] = env.v4src[f].replace(/<Help4 id="wear" \/>/g, "null");
      break;
    }
    case "w-old": {
      const f = Object.keys(env.v4src).find((k) => !/Bench\.tsx$/.test(k) && k.endsWith(".tsx"));
      env.v4src[f] = `import { HELP } from "../words";\n${env.v4src[f]}`;
      break;
    }
    case "w-anchor": env.css["ui/ui4.css"] = env.css["ui/ui4.css"].replace(/(\n\.u4-head \{\n)  position: relative;\n/, "$1"); break;
    case "w-below": env.css["help4.css"] = env.css["help4.css"].replace("top: calc(100% + 8px);", "bottom: -8px;"); break;
    case "f-nowrap": env.css["ui/ui4.css"] = env.css["ui/ui4.css"].replace(/(\n\.u4-notice \{\n)/, "$1  white-space: nowrap;\n"); break;
    case "f-grow": env.css["ui/ui4.css"] = env.css["ui/ui4.css"].replace(/(\n\.u4-cell \{[^}]*?)  min-height: 0;\n/, "$1"); break;
    case "f-copy": env.css["hobby4.css"] += "\n.hb5-cell .u4-cell { min-height: 0; overflow: hidden; }\n"; break;
    case "g-tab": env.css["ui/ui4.css"] = env.css["ui/ui4.css"].replace(/(\n\.u4-tab \{[^}]*?font-size: )16px/, "$115px"); break;
    case "g-name": env.css["screens4.css"] = env.css["screens4.css"].replace(/(\n\.dl5-line b \{[^}]*?font-size: )16px/, "$113px"); break;
    case "g-plate": env.css["wardrobe.css"] = env.css["wardrobe.css"].replace("-webkit-line-clamp: 2;", "white-space: nowrap;"); break;
    case "g-orphan": env.css["wardrobe.css"] = env.css["wardrobe.css"].replace("text-wrap: balance;", ""); break;
    case "g-feet":
      env.v4src["wardrobe/WearPanel.tsx"] = env.v4src["wardrobe/WearPanel.tsx"].replace("height={miniH - 18 - MINI_PLATE}", "height={miniH - 40}");
      break;
    case "w-width":
      env.v4src["Help4.tsx"] = env.v4src["Help4.tsx"].replace('querySelector(":scope > .u4-body")', 'querySelector(":scope")');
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
    case "o-board": swap(/useOpened\("buffs"/g, 'useOpened("shop"'); break;
    case "o-story":
      env.story = env.story.map((c) => ({...c, steps: c.steps.filter((s) => s !== "open:level")}));
      break;
    case "p-order": [env.play[1], env.play[2]] = [env.play[2], env.play[1]]; break;
    case "p-dot": {
      const c = chapter("memory");
      c.lines = [[...c.lines[0].slice(0, -1), "思い出が見られる"], ...c.lines.slice(1)];
      break;
    }
    case "p-old": part("start", "gather").lines = [...part("start", "gather").lines, ["畑でも採れる。"]]; break;
    case "p-count": part("tools", "bag").lines = [...part("tools", "bag").lines, ["1日に10回まで売れる。"]]; break;
    case "p-switch": env.playTs += "\nexport const PLAY_VER" + "SION = 4 as 3 | 4;\n"; break;
    case "p-fig": part("start", "land").fig = undefined; break;
    case "p-art": chapter("memory").art = undefined; break;
    case "p-miss": env.paused = false; env.artHave.delete("cover"); break;
    case "p-borrow":
      if (!env.page.includes("<Fig fig={fig} />")) throw new Error("細工が当たらない: <Fig fig={fig} />");
      env.page = env.page.replace("<Fig fig={fig} />", '<Stand k="kitchen-plaza" x={0.5} y={0.9} w={0.8} ar={1.6} />');
      break;
    case "p-open": env.paused = false; env.figHave.delete("start"); break;
    case "r-twice": env.chapters[1] = {...env.chapters[1], ks: [...env.chapters[1].ks, "K-02"]}; break;
    case "r-ghost": env.chapters[0] = {...env.chapters[0], ks: [...env.chapters[0].ks, "K-01"]}; break;
    case "r-need":
      env.rules = await viaPatch(join(V4, "rules4.ts"),
        [["need[need.length - 1] + growAfter *", "need[need.length - 1] + (growAfter + 1) *"]]);
      break;
    case "r-star": env.starCap[0][1] += 1; break;
    case "r-copy": env.v4kEnv = {V4K_SITE_OUT: STALE}; break;
    case "r-book": env.v4bookEnv = {V4BOOK_OUT: STALE_BOOK}; break;
    case "r-loose":
      env.rules = await viaPatch(join(V4, "rules4.ts"), [['"K-65": ["adMin", "jewelMin", "adPerDay"]', '"K-65": ["adMin", "jewelMin"]']]);
      break;
    case "r-blind": env.rulesTsx = env.rulesTsx.replace("loose.map(", "[].map("); break;
    case "r-lists": env.book.dishes.pop(); break;
    case "r-sum": env.book.cookStars[4][0] += 0.01; break;
    case "r-nosum": env.rulesTsx = env.rulesTsx.replaceAll("sums4(", "nosum("); break;
    case "r-fast":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["Math.ceil(min / skip.jewelMin)", "Math.floor(min / skip.jewelMin)"]]);
      break;
    case "r-spots":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["{ p: g.points / all }", "{ p: g.spots / places }"]]);
      break;
    case "r-meet":
      /* 珍しさを数えず、その通りの料理を同じ割合で出す */
      env.book.meet = Object.fromEntries(GOURMET.STREETS4.flatMap((st) => GOURMET.castOf4(st).map((d, _, all) => [d.id, 1 / all.length])));
      break;
    /* 値段・量・レベル・デイリーの写し違い（2026-12-24 の点検で、7つとも緑のまま通った） */
    case "r-sell-up": env.book.dishes = env.book.dishes.map((d) => ({...d, sell: d.sell.map((_, i, all) => all[Math.min(i + 1, all.length - 1)])})); break;
    case "r-edit-up": env.book.editMin = env.book.editMin.map((_, i, all) => all[Math.min(i + 1, all.length - 1)]); break;
    case "r-price-up":
      env.book.dishes = env.book.dishes.map((d) => ({...d, price: d.price === null ? null : K["K-33"].byTier[Math.min(d.level, K["K-33"].byTier.length - 1)]}));
      break;
    case "r-slot-more": {
      const plan = (p) => CATALOG.projects4().find((x) => x.kind === p.kind && x.tier === p.tier);
      env.book.projects = env.book.projects.map((p) => ({...p, need: env.book.people.map((n) => CATALOG.goal4(plan(p), n + 1))}));
      break;
    }
    case "r-plot-two": env.book.landmarks = env.book.landmarks.map((m) => ({...m, need: m.need * 2})); break;
    case "r-plot-unit": {
      const one = K["K-85"].unit.cook;
      env.book.landmarks = env.book.landmarks.map((m) => ({...m, need: m.need / one}));
      env.book.weights = Object.fromEntries(Object.entries(env.book.weights).map(([t, x]) => [t, x / one]));
      break;
    }
    case "r-plot-like": env.book.landmarks[5].likes.pop(); break;
    case "r-coop-fix":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["途中で人が減ると、残りの量が軽くなります。増えても重くなりません。", "途中で人が増えても減っても変わりません。"]]);
      break;
    case "r-coop-one":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["同時に${num(side.parallel)}軒まで進み、1軒が建つと次の1軒が始まります。", "前の名所が建つと、次が始まります。"]]);
      break;
    case "r-ask-any":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["頼まれた品や場所と、同じものだけ", "頼まれた種類の遊びなら、どれでも"]]);
      break;
    case "r-need-shift":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["{ n: needAt4(at, k) }", "{ n: needAt4(at + 1, k) }"]]);
      break;
    case "r-daily-coins":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [['["1件の島民経験値", { n: pay.xp }]', '["1件の島民経験値", { n: pay.coins }]']]);
      break;
    case "r-jewel-part":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [['R("終えられる残り時間", "まで")', 'R("早められる時間")']]);
      break;
    case "r-jewel-short":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [['      ["数が足りないとき", "使えない（残り時間が減って、数が足りると使える）"],\n', ""]]);
      break;
    case "r-jewel-more":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["{ sec: Math.floor(y / b.jewel.yen) * skip.jewelMin * 60 }", "{ sec: (Math.floor(y / b.jewel.yen) + 1) * skip.jewelMin * 60 }"]]);
      break;
    case "r-fee":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["（端数は切り捨て。最低${num(b.market.feeMin)}コイン）", ""]]);
      break;
    case "r-deck": env.book.deck += 1; break;
    case "r-tip-bank":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["付かない。その日の1回は残る", "次に入れるときまで取っておける"]]);
      break;
    case "r-tip-line":
      env.book.tip.letters -= 10;
      break;
    case "r-tip-idea":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["ショートについての付箋を貼る", "ショートの案の付箋を貼る"]]);
      break;
    case "r-ride2": env.book.rides = env.book.rides.map((x) => ({...x, min: x.min * 2})); break;
    case "r-star-up": env.book.cookStars = env.book.cookStars.map((_, i, all) => all[Math.min(i + 1, all.length - 1)]); break;
    case "r-nocap":
      env.book.shots = env.book.shots.map((_, i) => ({miss: 1 - PHOTO.hitRate(i + 1), stars: PHOTO.starDist4(i + 1).map((p) => p * PHOTO.hitRate(i + 1))}));
      break;
    case "r-mark8": {
      const pool = PHOTO.landmarkPool4({landmarks: env.book.landmarks.length}, 8);
      const sum = pool.reduce((a, x) => a + x.w, 0);
      env.book.landmarks = env.book.landmarks.map((m) => ({...m, share: (pool.find((x) => x.m.plot.id === m.id)?.w ?? 0) / sum}));
      break;
    }
    case "r-best2":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["いちばんよい1枚の星の確率`, b.shotsPerTurn,", "いちばんよい1枚の星の確率`, 2,"]]);
      break;
    case "r-care-swap":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["{ n: care.intimacy[c.id] }, { n: care.xp[c.id] }", "{ n: care.xp[c.id] }, { n: care.intimacy[c.id] }"]]);
      break;
    case "r-rest": {
      const sec = K["K-75"].secPerPoint;
      env.book.rest = {point: sec, full: sec * env.book.staminaMax[0]};
      break;
    }
    case "r-nomiss":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [['["コンロに入れた材料", b.calm ? "戻らない" : "戻らない（料理を覚えている途中は、戻る）"]', '["コンロに入れた材料", "戻る"]']]);
      break;
    case "r-calm": env.book.calm = !env.book.calm; break;
    case "r-days": env.book.activeDays += 1; break;
    case "r-hard":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["{ n: belly.moodLine,", "{ n: 45,"]]);
      break;
    case "r-hard-book":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [["{ n: c.energy }", "{ n: 8 }"]]);
      break;
    case "r-key": env.book.cares[0].id = "brush"; break;
    case "r-ver":
      env.rpage = await viaPatch(join(V4, "rulesPage4.ts"), [['title: "趣味のレベルの表"', 'title: "趣味のレベルの表（Ver.4）"']]);
      break;
    case "r-typed": env.rpageTs += '\nconst extra = "ジュエルは180日で消える";\n'; break;
    case "r-gate": env.gateTsx = env.gateTsx.replace("useOwner() ? <Rules4 /> : null", "<Rules4 />"); break;
    case "r-eager": env.gateTsx = `import Rules from "@/components/game/v4/Rules4";\n${env.gateTsx}`; break;
    case "r-index": env.rulesPageTsx = env.rulesPageTsx.replace("index: false", "index: true"); break;
    default: break;
  }
  return env;
}

/* ================================================================ 対照 */

const C = Object.fromEntries(checks.map((c) => [c.key, c.name]));
const breaks = {
  "h-board": {why: "「？」の名前の表から市場を外した", red: [C.boards, C.one]},
  "h-place": {why: "ショート編集所の「？」を置く画面を決めていない", red: [C.boards]},
  "t-two": {why: "クッキングの「？」の字を、遊び方と別に書いた", red: [C.one]},
  "t-dup": {why: "クッキングの節を、遊び方の別の章にもう1つ置いた", red: [C.one]},
  "h-old": {why: "ペットの「？」に病気と病院を足した", red: [C.one, C.old]},
  "h-old-farm": {why: "売店の「？」に畑を足した", red: [C.one, C.old]},
  "h-count": {why: "クッキングの「？」に回数を書いた", red: [C.one, C.style]},
  "h-long": {why: "島民レベルの「？」を4文にした", red: [C.one, C.style]},
  "h-inner": {why: "アプリの棚を「アプリのバフ」と書いた", red: [C.one, C.inner]},
  "w-board": {why: "市場の「？」を売店の字にした（市場の「？」がどこにも無い）", red: [C.placed]},
  "w-old": {why: "Ver.4 の画面が いまの版の HELP を読む", red: [C.placed]},
  "w-anchor": {why: "板の見出しの行（.u4-head）から、吹き出しの基準（position: relative）を外した（12/14 の直しを戻す）", red: [C["h-pos"]]},
  "w-below": {why: "吹き出しを基準の行の下ではなく、下の端に出す", red: [C["h-pos"]]},
  "w-width": {why: "吹き出しの幅を、見出しの下の中身にそろえない", red: [C["h-pos"]]},
  "w-wear": {why: "着せ替えの部品（components/wardrobe/）から「？」を外した（検証用の図鑑の画面にだけ残る）", red: [C.placed]},
  "f-nowrap": {why: "知らせを1行に戻した（white-space: nowrap。12/14 の所見で長い字が右へはみ出した）", red: [C["u-fit"]]},
  "f-grow": {why: "品のマスから min-height: 0 を外した（縦長の絵でマスが縦に伸びる）", red: [C["u-fit"]]},
  "f-copy": {why: "趣味の画面に、品のマスの決まりの写しを戻した", red: [C["u-fit"]]},
  "g-tab": {why: "板の札の字を 15px に戻した（12/14 の所見）", red: [C["u-16"]]},
  "g-name": {why: "デイリーの話し手の名札を 13px に戻した（12/14 の所見）", red: [C["u-16"]]},
  "g-plate": {why: "配信での姿の名札を1行（「…」で切る）に戻した", red: [C["u-16"]]},
  "g-orphan": {why: "配信での姿の名札の2行をそろえない（1字だけ次の行に落ちる）", red: [C["u-16"]]},
  "g-feet": {why: "配信での姿の絵の背を、名札の段を見ない前の式に戻した", red: [C["u-16"]]},
  "o-now": {why: "いまの手順かどうかを見ずに送る", red: [C["s-now"]]},
  "o-once": {why: "送った覚えを見ない（2回目も送る）", red: [C["s-once"]]},
  "o-retry": {why: "not-now で断られても忘れて送り直す", red: [C["s-once"]]},
  "o-board": {why: "売店の画面が open:shop（物語に無い名前）を送る", red: [C["s-board"]]},
  "o-story": {why: "物語の骨組みから open:level を外した", red: [C["s-board"]]},
  "p-order": {why: "はじめの一歩の章と5つの趣味の章を入れ替えた", red: [C.chapters]},
  "p-dot": {why: "旅の思い出の章の段落を「。」で終えない", red: [C.chapters]},
  "p-old": {why: "はじめの一歩の「拾ってみる」に畑を足した", red: [C.words]},
  "p-count": {why: "持ち物の節に回数を書いた", red: [C.words]},
  "p-switch": {why: "遊び方の字に版を分ける定数を戻した", red: [C.version]},
  "p-fig": {why: "「島に降りる」の手順の写しの置き場を外した", red: [C.figs]},
  "p-art": {why: "旅の思い出の章から絵を外した", red: [C.figs]},
  "p-miss": {why: "一時停止を解いたのに、扉の絵が無い", red: [C.figs]},
  "p-borrow": {why: "遊び方の面の図を、島の絵の写し（建物）に戻した", red: [C.figs]},
  "p-open": {why: "一時停止を解いたのに、島に降りた直後の写しの絵が無い", red: [C.figs]},
  "r-twice": {why: "K-02 を2つの章に載せた", red: [C["r-layout"]]},
  "r-ghost": {why: "写しに無い K-01（外した K）を章に載せた", red: [C["r-layout"]]},
  "r-need": {why: "表の先の伸びを1つ多くした", red: [C["r-formula"]]},
  "r-star": {why: "画面の星の上限の1段目を1つ上げた", red: [C["r-formula"]]},
  "r-copy": {why: "K-02 の base だけ古い写しを --check に渡した", red: [C["r-copy"]]},
  "r-book": {why: "アプリの値段を1つだけ古くした一覧の写しを --check に渡した", red: [C["r-book"]]},
  "r-loose": {why: "広告の1日の回数を、表に出した欄の名簿から外した", red: [C["r-loose"]]},
  "r-blind": {why: "画面が「まだ表にしていない数」を並べない", red: [C["r-loose"]]},
  "r-lists": {why: "料理を1品、一覧から落とした", red: [C["r-lists"]]},
  "r-sum": {why: "クッキングのレベル5の星1の確率を 1% 増やした", red: [C["r-sum"], C["r-odds"]]},
  "r-nosum": {why: "画面が合計を足さない", red: [C["r-sum"]]},
  "r-spots": {why: "採集の出やすさを、場所の数で割る形に戻した（合計は 100% のまま）", red: [C["r-rate"]]},
  "r-meet": {why: "店の現れる割合を、珍しさを数えずに等しく分けた（合計は 100% のまま）", red: [C["r-rate"]]},
  "r-sell-up": {why: "料理の売値を、1つ上の星で写した", red: [C["r-worth"]]},
  "r-edit-up": {why: "編集の時間を、1つ上のレベルで写した", red: [C["r-worth"]]},
  "r-price-up": {why: "レシピの値段を、1段上で写した", red: [C["r-worth"]]},
  "r-slot-more": {why: "設備の量を、1人多い人数で写した", red: [C["r-worth"]]},
  "r-plot-unit": {why: "名所の点を、料理1回を1点とした別の単位で出した（ゲームの画面の5分の1）", red: [C["r-worth"], C["r-coop"]]},
  "r-plot-two": {why: "名所の量を、2人ぶんで写した", red: [C["r-worth"], C["r-coop"]]},
  "r-plot-like": {why: "名所1軒の「よく進む遊び」から、前の名所の写真を落とした", red: [C["r-coop"]]},
  "r-coop-fix": {why: "人が減っても量が変わらないと書いた（軽くする前の字）", red: [C["r-coop"]]},
  "r-coop-one": {why: "名所が1軒ずつ始まると書いた（4軒同時にする前の字）", red: [C["r-coop"]]},
  "r-ask-any": {why: "依頼が、種類だけ合えば進むと書いた（名前で頼む前の字）", red: [C["r-coop"]]},
  "r-need-shift": {why: "島民レベルの「次のレベルまで」を、1段ずらした", red: [C["r-worth"]]},
  "r-daily-coins": {why: "デイリー1件の経験値に、コインの数を出した", red: [C["r-worth"]]},
  "r-jewel-part": {why: "投げ銭の表の見出しを、途中まで早められると読める「早められる時間」に戻した", red: [C["r-jewel"]]},
  "r-jewel-short": {why: "ジュエルが足りないあいだは使えないことを、面から落とした", red: [C["r-jewel"]]},
  "r-jewel-more": {why: "投げ銭で付くジュエルで終えられる時間を、1個ぶん多く出した", red: [C["r-jewel"]]},
  "r-fee": {why: "市場の手数料の、切り捨てと最低額を面から落とした", red: [C["r-rule"], C["r-moves"]]},
  "r-deck": {why: "荷物の割合がそろう個数を、1つ多く写した", red: [C["r-rule"]]},
  "r-tip-bank": {why: "編集所が空のときの1回を、取っておけると書いた（決定の記録 0138 の前の字）", red: [C["r-rule"]]},
  "r-tip-line": {why: "付箋の特典が付く字数を、口より短く書いた", red: [C["r-rule"]]},
  "r-tip-idea": {why: "付箋の特典を、ショートの案だけと書いた", red: [C["r-rule"]]},
  "r-ride2": {why: "旅の時間を、2倍にして写した", red: [C["r-same"]]},
  "r-star-up": {why: "料理の星を、1つ上のレベルの確率で写した（合計は 100% のまま）", red: [C["r-odds"]]},
  "r-nocap": {why: "写真の星を、レベルの上限を見ないで写した（合計は 100% のまま）", red: [C["r-odds"]]},
  "r-mark8": {why: "名所の出やすさを、レベル8で撮れる名所だけで数えた（合計は 100% のまま）", red: [C["r-odds"]]},
  "r-best2": {why: "いちばんよい1枚を、2枚で数えた（合計は 100% のまま）", red: [C["r-odds"]]},
  "r-care-swap": {why: "世話の「仲よし度」と「ペットの経験値」の列を入れ替えた", red: [C["r-same"]]},
  "r-rest": {why: "休む場所の速さを、何もしないときの戻りを足さずに出した", red: [C["r-same"]]},
  "r-nomiss": {why: "合図を逃しても材料が戻ると書いた", red: [C["r-said"]]},
  "r-calm": {why: "覚えている途中の合図が消えるか・焦げた材料が戻るかを、口と逆に書いた", red: [C["r-said"]]},
  "r-days": {why: "人数を数える日数を1日多くした", red: [C["r-said"]]},
  "r-hard": {why: "ペットの機嫌の線を、数で直書きした", red: [C["r-moves"]]},
  "r-hard-book": {why: "世話で使う元気を、数で直書きした", red: [C["r-moves"], C["r-same"]]},
  "r-fast": {why: "ジュエルの数を切り捨てで数えた", red: [C["r-fast"]]},
  "r-key": {why: "世話に、名前の無い鍵（brush）が増えた", red: [C["r-words"], C["r-same"]]},
  "r-ver": {why: "表の見出しに「Ver.4」と書いた", red: [C["r-words"]]},
  "r-typed": {why: "ジュエルの日数を字に書いた", red: [C["r-words"]]},
  "r-gate": {why: "オーナーでなくても表を出す", red: [C["r-gate"]]},
  "r-eager": {why: "関所が表の束を先に読み込む", red: [C["r-gate"]]},
  "r-index": {why: "面を索引に出す", red: [C["r-gate"]]},
};
for (const [tag, b] of Object.entries(breaks)) b.patches = {tag};

await runAll({
  title: "島のくらし Ver.4 の面の字・板の「？」・物語の「開く」（A-3）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
