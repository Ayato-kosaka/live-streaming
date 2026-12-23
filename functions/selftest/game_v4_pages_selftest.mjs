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
import {existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync} from "node:fs";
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

/* ================================================================ 物差し */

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
      if (!panel.includes("height={MINI_H - 18 - MINI_PLATE}")) return "配信での姿の絵の背が、名札の段（MINI_PLATE）を引いていない（2行の名札で足が切れる）";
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
      env.v4src["wardrobe/WearPanel.tsx"] = env.v4src["wardrobe/WearPanel.tsx"].replace("height={MINI_H - 18 - MINI_PLATE}", "height={MINI_H - 40}");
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
};
for (const [tag, b] of Object.entries(breaks)) b.patches = {tag};

await runAll({
  title: "島のくらし Ver.4 の面の字・板の「？」・物語の「開く」（A-3）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
