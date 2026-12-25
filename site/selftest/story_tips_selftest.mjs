/**
 * 島のくらし Ver.4 の「初めて起きたときの1行」（物語の仕様 VS-26。`site/components/game/v4/story/tips.ts`・台本の `TIPS`）が、
 * 取り決めどおりに「起きた」を決め、口の名前の表と合っているかの確かめ。
 *
 *     node site/selftest/story_tips_selftest.mjs
 *     BREAK=pick-step node site/selftest/story_tips_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は10本）
 *
 *  1. names   台本の1行の表 `TIPS` の名前が、口の閉じた表（`functions/src/game/v4/story.ts` の `TIP_NAMES`）と過不足なく一致する。
 *             趣味の1行は Ver.4 の趣味（口の `HOBBIES4`）ごとに1つ。拾った数を読む「初めて拾う」が導入クエスト（K-77）の最初の手順
 *  2. words   1行の字が、1行で、数（何個・何時間・確率）・絵文字・仕組みの話を持たない。趣味の1行は、その趣味の名前を言う。
 *             着せ替えの1行は、表7-1 の要旨（配信のアラートにもこの姿で出る）を言う
 *  3. pick    拾った数が 0 → 1 以上で出す。開いた直後（前の答えが無い）・もう拾っていた・まだ拾っていないでは出さない
 *  4. hobby   趣味のレベルが 1 → 2 以上で、その趣味の1行を出す（趣味ごと・同時なら趣味の並びの順）。2 → 3・開いた直後では出さない
 *  5. pet     迎えた子が、ペットの家の札が「おなかがすいた…」になるところ（`full.low`）で出す。開いた直後でも出す。
 *             前の答えでもうすかせていた子・満腹の子・迎えた子がいないでは出さない
 *  6. told    出したことのある名前（`story.tips`）は出さない。1行を覚えない口（`story.tips` が無い）・答えが無いでは何も出さない
 *  7. order   同時に起きたら 拾う → 趣味 → おなか の順で、同じ名前を2度返さない。台本に無い名前（知らない趣味）は返さない
 *  8. wear    着せ替えの板（`"wear"`）を開いて、口の答えの `card` が true なら `wearOpen` を出す（開いた直後の答えでも）。
 *             `card` が false・欠ける（古い答え）・図鑑（`"book"`）やほかの板・板が閉じている・出したことがある・1行を覚えない口・
 *             答えが無いでは出さない。前と今を比べる判断（拾う・趣味・おなか）には混ざらない。`Tips4.tsx` が開いている板と
 *             答えをこの判断に渡す
 *  9. full    全画面（島民レベル・デイリー依頼・趣味・施設）と着せ替えを開いているあいだは1行を出さない。板の開いていない島の上と、
 *             持ち物・行き方・アルバムの上には出す。どの層で出すかは `ui/layer4.ts` の表（全部の組は `gamev4_front_selftest.mjs`）。
 *             ここは、`Tips4.tsx` がその答えを読むことと、重ねてよいと名乗る板がこの3つだけなことを見る
 *             （2026-12-14 の所見: ペットのおなかの1行が全画面の見出しに8秒重なった。12-15: 着せ替えの板に吹き出しが重なった）
 *
 * 10. read    読めた（3秒出ていた・押して消した）ときだけ「出した」と送る。読む前に会話や全画面で消えたら、並びの頭に戻す
 *             （前は出した瞬間に送って消していたので、施設へ入るだけで二度と読めなかった。2026-12-22）
 *
 * `tips.ts` と台本（`script.ts`）、口の名前の表（`story.ts` と、それが読む先）を**その場で tsc に通して**読む
 * （`story_script_selftest.mjs` と同じ手。写しを置くと、本体を直したのに確かめが古いまま通る）。`Tips4.tsx` は字だけを見る。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み、狙った足だけが落ちて、ほかの足は通ることを見る。
 * `BREAK=<名前>` を渡すと、その写しだけで回して終了コード 1 を返す。**どの足にも対照がある。**
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { emitFiles } from "./tsout.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
/** 口の時刻表（`timetable.ts`）が Node の `crypto` を使うので、その型も読む */
const NODE_TYPES = join(SITE, "node_modules", "@types");
const STORY_DIR = join(SITE, "components", "game", "v4", "story");
/* `say4.ts`（頼みの文の表。台本が読む）と、それが読む `terms4.ts`（用語の表）は1つ上の置き場に在る */
const FILES = ["tips.ts", "script.ts", "../say4.ts", "../terms4.ts"];
/** 字だけを見るもの */
const TEXT = ["Tips4.tsx"];
const SRC = Object.fromEntries([...FILES, ...TEXT].map((f) => [f, readFileSync(join(STORY_DIR, f), "utf8")]));
/** 板の枠を使う画面（案内鳥の1行を重ねてよいと名乗っていないかを、字だけで見る） */
const GAME = join(SITE, "components");
const BOARDS = ["game/v4/screens/Bag4.tsx", "game/v4/screens/Route4.tsx", "game/v4/story/Album4.tsx", "game/v4/story/AlbumDoor4.tsx", "wardrobe/WearPanel.tsx"];
for (const f of BOARDS) SRC[f.split("/").at(-1)] = readFileSync(join(GAME, f), "utf8");
const V4 = join(ROOT, "functions", "src", "game", "v4");

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["names", "names", "script.ts", 'wearOpen: "着せ替えで選んだ姿', 'wearOpened: "着せ替えで選んだ姿'],
  ["digits", "words", "script.ts", "作れる料理が、これからふえていくよ", "作れる料理が、レベル2でふえるよ"],
  ["pick-step", "pick", "tips.ts", "  return 1;\n}", "  return 0;\n}"],
  ["hobby-any", "hobby", "tips.ts", "was <= 1 && typeof h.level", "was < h.level && typeof h.level"],
  ["pet-full", "pet", "tips.ts", ".filter((p) => p.full?.low === true)", ".filter((p) => !!p.full)"],
  ["pet-room", "pet", "tips.ts", "p.full?.low === true", "p.full?.room === true"],
  ["pet-again", "pet", "tips.ts", "some((id) => !before.has(id))", "some((id) => !!id)"],
  ["told", "told", "tips.ts", "&& !told.includes(name) &&", "&&"],
  ["old-mouth", "told", "tips.ts", "if (!Array.isArray(told)) return [];", "if (!Array.isArray(told)) return tipsBetween(prev, { ...next, story: { tips: [] } });"],
  ["dup", "order", "tips.ts", " && out.indexOf(name) === i", ""],
  ["wear-card", "wear", "tips.ts", " || v.card !== true) return [];", ") return [];"],
  ["wear-board", "wear", "tips.ts", "if (board !== WEAR_BOARD || !v", "if (board === null || !v"],
  ["wear-told", "wear", "tips.ts", "if (!Array.isArray(told) || told.includes(WEAR_OPEN)) return [];", "if (!Array.isArray(told)) return [];"],
  ["wear-unwired", "wear", "Tips4.tsx", "wearOpenTip(board, view)", "wearOpenTip(null, view)"],
  ["full-wear", "full", "WearPanel.tsx", 'title="着せ替え" onClose={onClose}', 'title="着せ替え" but={{ tip: true }} onClose={onClose}'],
  ["read-early", "read", "Tips4.tsx", "Math.max(0, READ_MS - had)", "0"],
  ["read-again", "read", "Tips4.tsx", "was[shown] = had + performance.now() - from;", ""],
  ["bag-tip", "full", "Bag4.tsx", 'id="bag" tall>', 'id="bag" tall but={{ tip: true }}>'],
  ["read-drop", "read", "Tips4.tsx", "if (!sent.current.has(shown)) setQueue((q) => [shown, ...q]);", ""],
  ["full-unwired", "full", "Tips4.tsx", "useStage4().may.tip && ", ""],
];

const LEGS = ["names", "words", "pick", "hobby", "pet", "told", "order", "wear", "full", "read"];

/** 素の写しの型を、もう1度見たか（画面の外を壊す対照も同じ素の写しを組むので、2度目からは書き出しだけ） */
let typed = false;

/**
 * TS の一式をその場で tsc に通して読む。
 * @param {string} tag 置き場の名前
 * @param {Record<string, string>} files ファイル名 → 中身
 * @return {Promise<object>} 書き出した JS の export を合わせたもの
 */
async function compile(tag, files) {
  const dir = mkdtempSync(join(tmpdir(), `tips-${tag}-`));
  const names = Object.keys(files);
  for (const f of names) writeFileSync(join(dir, basename(f)), files[f].replace(/from "\.{1,2}\/([\w.]+)"/g, 'from "./$1.js"'));
  /* 型の文句で止まるのは素の回だけ。対照は同じ写しを1か所壊しただけなので、書き出しだけをする（`tsout.mjs`） */
  if (tag !== "clean" || typed) emitFiles(names.map((f) => join(dir, basename(f))));
  else execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--strict", "--outDir", dir, ...names.map((f) => join(dir, basename(f)))],
    { stdio: "inherit" },
  );
  if (tag === "clean") typed = true;
  const m = {};
  for (const f of names) Object.assign(m, await import(pathToFileURL(join(dir, basename(f, ".ts") + ".js")).href));
  return m;
}

/**
 * 入口のファイルから、相対の読み込み（`./`・`../`）を辿った一式を、置き場の形のまま tsc に通して読む
 * （`story_script_selftest.mjs` と同じ。ファイルの名前を表で持たない）。
 * @param {string} tag 置き場の名前
 * @param {string} entry 入口のファイル
 * @return {Promise<object>} 入口の export
 */
async function compileTree(tag, entry) {
  const base = dirname(entry);
  const dir = mkdtempSync(join(tmpdir(), `tips-${tag}-`));
  const seen = new Map();
  const walk = (file) => {
    if (seen.has(file)) return;
    const src = readFileSync(file, "utf8");
    seen.set(file, src);
    for (const m of src.matchAll(/from "(\.{1,2}\/[\w./-]+)"/g)) {
      const next = resolve(dirname(file), `${m[1]}.ts`);
      if (!existsSync(next)) throw new Error(`読み込む先が無い: ${m[1]}（${relative(ROOT, file)}）`);
      walk(next);
    }
  };
  walk(entry);
  const top = [...seen.keys()].reduce((a, f) => {
    let d = a;
    while (!f.startsWith(d + sep)) d = dirname(d);
    return d;
  }, base);
  const out = [];
  for (const [file, src] of seen) {
    const to = join(dir, relative(top, file));
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, src.replace(/from "(\.{1,2}\/[\w./-]+)"/g, 'from "$1.js"'));
    out.push(to);
  }
  execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--types", "node", "--typeRoots", NODE_TYPES, ...out],
    { stdio: "inherit" },
  );
  return import(pathToFileURL(join(dir, relative(top, entry)).replace(/\.ts$/, ".js")).href);
}

/* 口の名前の表と、導入クエストの手順は一度だけ読む（対照は画面の側だけを壊す） */
const SERVER = await compileTree("server", join(V4, "story.ts"));
const LEVEL = await compileTree("level", join(V4, "level.ts"));
const SHAPE = await compileTree("shape", join(V4, "shape.ts"));

/**
 * 写しの字（`ctl` が狙うファイルだけ置き換える）。
 * @param {Array | null} ctl 外す守り
 * @param {string} f ファイル
 * @return {string} 字
 */
function variant(ctl, f) {
  let src = SRC[f];
  if (ctl && ctl[2] === f) {
    const n = src.split(ctl[3]).length - 1;
    if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
    src = src.replace(ctl[3], ctl[4]);
  }
  return src;
}

/** 写しを組む。`ctl` は外す守り（null なら素のまま）。字だけを見るものは `text` に入れる */
async function build(ctl) {
  const files = Object.fromEntries(FILES.map((f) => [f, variant(ctl, f)]));
  const m = await compile(ctl && FILES.includes(ctl[2]) ? ctl[0] : "clean", files);
  return { ...m, text: Object.fromEntries([...TEXT, ...BOARDS.map((f) => f.split("/").at(-1))].map((f) => [f, variant(ctl, f)])) };
}

/* ======================================================= 見本の答え */

/** Ver.4 の趣味の名前（画面に出す呼び名。仕様の表2-3） */
const HOBBY_NAME = { travel: "旅歩き", cook: "クッキング", gourmet: "美食家", photo: "名所写真家", pet: "ペット" };

/**
 * 口の答えの見本（読む欄だけ）。
 * @param {object} o `{step, n, lv, tips, pets}`。`step` は導入クエストの次の手順（null で全部済み）、`lv` は趣味 → レベル、
 *   `pets` は id → 1皿ぶんの空きがあるか。`tips` が undefined なら物語の欄に tips を持たない口
 * @return {object} 答え
 */
function V(o = {}) {
  const lv = { travel: 1, cook: 1, gourmet: 1, photo: 1, pet: 1, ...(o.lv ?? {}) };
  const step = o.step === null ? null : { ev: o.step ?? "pick", n: o.n ?? 0, need: 1, label: "", xp: 0, stage: 1, reachable: true };
  return {
    intro: { done: 0, total: 19, step },
    hobbies: Object.entries(lv).map(([id, level]) => ({ id, open: true, by: null, level })),
    story: o.tips === undefined ? { chapter: "c1", ready: true, level: null, step: null, open: [], done: [] }
      : { chapter: "c1", ready: true, level: null, step: null, open: [], done: [], tips: o.tips },
    ...(o.pets ? { pet: { pets: Object.entries(o.pets).map(([id, low]) => ({ id, full: { v: low === true ? 20 : low === "room" ? 44 : 100, max: 100, low: low === true, lowAt: null, room: !!low } })) } } : {}),
  };
}

/* ======================================================= 見る */

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");

let CHECKS = 0;

function check(m) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, what) => {
    CHECKS++;
    if (!cond) bad[leg].push(what);
  };
  const T = (prev, next) => m.tipsBetween(prev, next);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const told = { tips: [] };

  /* 1. names */
  {
    const want = [...SERVER.TIP_NAMES];
    const have = Object.keys(m.TIPS);
    const missing = want.filter((n) => !have.includes(n));
    const extra = have.filter((n) => !want.includes(n));
    ok("names", missing.length === 0, `台本に無い名前: ${missing.join("・")}`);
    ok("names", extra.length === 0, `口の表に無い名前: ${extra.join("・")}`);
    for (const h of SHAPE.HOBBIES4) ok("names", Object.hasOwn(m.TIPS, `hobby:${h}`), `趣味 ${h} の1行が無い`);
    ok("names", ["pick", "petHungry", "wearOpen"].every((n) => want.includes(n)), `口の表に取り決めの名前が無い: ${want.join("・")}`);
    ok("names", LEVEL.introSteps()[0]?.ev === "pick", `導入クエストの最初の手順が「初めて拾う」でない（${LEVEL.introSteps()[0]?.ev}）。拾った数の読み方を直す`);
  }

  /* 2. words */
  {
    const BAN = /サーバー|記録|送信|データ|仕様|手順|エラー|ボタン|タップ/;
    const NUM = /[0-9０-９]|[一二三四五六七八九十百千万]+(個|回|時間|分|秒|倍|割|%|％)|確率|パーセント|%|％/;
    for (const [name, text] of Object.entries(m.TIPS)) {
      ok("words", typeof text === "string" && text.length > 0 && text.length <= 40, `${name} の字の長さ ${text?.length}（1〜40字）`);
      ok("words", !/\n/.test(text), `${name} が1行でない`);
      ok("words", !NUM.test(text), `${name} が数を書いている: ${text}`);
      ok("words", !/\p{Extended_Pictographic}/u.test(text), `${name} に絵文字がある: ${text}`);
      ok("words", !BAN.test(text), `${name} が仕組みの話をしている: ${text}`);
      const h = /^hobby:(\w+)$/.exec(name);
      if (h) ok("words", text.includes(HOBBY_NAME[h[1]] ?? "\u0000"), `${name} が趣味の名前（${HOBBY_NAME[h[1]]}）を言わない: ${text}`);
    }
    /* 着せ替えの1行は、表7-1 の要旨（配信のアラートにもこの姿で出る）を言う（名前が無いのは names の足が見る） */
    if (Object.hasOwn(m.TIPS, "wearOpen")) {
      const w = m.TIPS.wearOpen;
      ok("words", /配信/.test(w) && /アラート/.test(w) && /姿/.test(w), `wearOpen が表7-1 の要旨（配信のアラートにもこの姿で出る）を言わない: ${w}`);
    }
  }

  /* 3. pick */
  {
    ok("pick", eq(T(V({ step: "pick", n: 0, ...told }), V({ step: "shake", ...told })), ["pick"]), "初めて拾った（次の手順に替わった）のに出ない");
    ok("pick", eq(T(V({ step: "pick", n: 0, ...told }), V({ step: "pick", n: 1, ...told })), ["pick"]), "初めて拾った（進みが 0 → 1）のに出ない");
    ok("pick", eq(T(V({ step: "pick", n: 0, ...told }), V({ step: null, ...told })), ["pick"]), "初めて拾って導入クエストを全部済ませたのに出ない");
    ok("pick", eq(T(null, V({ step: "shake", ...told })), []), "開いた直後（前の答えが無い）に、拾ったと出した");
    ok("pick", eq(T(V({ step: "shake", ...told }), V({ step: "dispatch", ...told })), []), "もう拾っていたのに出した");
    ok("pick", eq(T(V({ step: "pick", n: 0, ...told }), V({ step: "pick", n: 0, ...told })), []), "まだ拾っていないのに出した");
    ok("pick", eq(T(V({ step: "shake", ...told }), V({ step: "shake", ...told })), []), "何も起きていないのに出した");
  }

  /* 4. hobby */
  {
    ok("hobby", eq(T(V({ step: "shake", ...told }), V({ step: "shake", lv: { cook: 2 }, ...told })), ["hobby:cook"]), "クッキングが 1 → 2 で出ない");
    ok("hobby", eq(T(V({ step: "shake", ...told }), V({ step: "shake", lv: { travel: 3 }, ...told })), ["hobby:travel"]), "旅歩きが 1 → 3 で出ない");
    ok("hobby", eq(T(V({ step: "shake", lv: { pet: 1 }, ...told }), V({ step: "shake", lv: { pet: 2 }, ...told })), ["hobby:pet"]), "ペットが 1 → 2 で出ない");
    ok("hobby", eq(T(V({ step: "shake", lv: { cook: 2 }, ...told }), V({ step: "shake", lv: { cook: 3 }, ...told })), []), "2 → 3 で出した（初めてでない）");
    ok("hobby", eq(T(V({ step: "shake", lv: { cook: 2 }, ...told }), V({ step: "shake", lv: { cook: 2 }, ...told })), []), "上がっていないのに出した");
    ok("hobby", eq(T(null, V({ step: "shake", lv: { cook: 2 }, ...told })), []), "開いた直後（前の答えが無い）に出した");
    ok("hobby", eq(T(V({ step: "shake", lv: { cook: 2 }, ...told }), V({ step: "shake", lv: { cook: 2, photo: 2 }, ...told })), ["hobby:photo"]), "趣味ごとに出ない（ほかの趣味が上がっていると出ない）");
  }

  /* 5. pet */
  {
    const S = { step: null, ...told };
    ok("pet", eq(T(V({ ...S, pets: { cat: false } }), V({ ...S, pets: { cat: true } })), ["petHungry"]), "おなかをすかせたのに出ない");
    ok("pet", eq(T(null, V({ ...S, pets: { cat: true } })), ["petHungry"]), "開いた直後（離れているあいだにすかせた）に出ない");
    ok("pet", eq(T(V({ ...S, pets: { cat: true } }), V({ ...S, pets: { cat: true, dog: true } })), ["petHungry"]), "新しく迎えた子がすかせたのに出ない");
    ok("pet", eq(T(V({ ...S, pets: { cat: true } }), V({ ...S, pets: { cat: true } })), []), "前の答えでもうすかせていたのに、もう一度出した");
    ok("pet", eq(T(V({ ...S, pets: { cat: false } }), V({ ...S, pets: { cat: false } })), []), "満腹なのに出した");
    ok("pet", eq(T(null, V({ ...S, pets: { cat: "room" } })), []), "1皿ぶん空いただけ（札は「ごきげん」）で、おなかがすいたと言う");
    ok("pet", eq(T(null, V({ ...S, pets: { cat: false } })), []), "開いた直後に、満腹の子で出した");
    ok("pet", eq(T(V(S), V(S)), []) && eq(T(null, V(S)), []), "迎えた子がいないのに出した");
  }

  /* 6. told */
  {
    ok("told", eq(T(V({ step: "pick", n: 0, tips: ["pick"] }), V({ step: "shake", tips: ["pick"] })), []), "出したことのある「拾う」を出した");
    ok("told", eq(T(V({ step: "shake", tips: ["hobby:cook"] }), V({ step: "shake", lv: { cook: 2, gourmet: 2 }, tips: ["hobby:cook"] })), ["hobby:gourmet"]),
      "出したことのある趣味の1行を出した・出していない趣味まで止めた");
    ok("told", eq(T(null, V({ step: null, pets: { cat: true }, tips: ["petHungry"] })), []), "出したことのある「おなか」を出した");
    ok("told", eq(T(V({ step: "pick", n: 0 }), V({ step: "shake", lv: { cook: 2 }, pets: { cat: true } })), []), "1行を覚えない口で出した（毎回出てしまう）");
    ok("told", eq(T(V({ step: "pick", n: 0, ...told }), null), []), "答えが無いのに出した");
  }

  /* 7. order */
  {
    const both = T(V({ step: "pick", n: 0, ...told }), V({ step: "pick", n: 1, lv: { photo: 2, travel: 2 }, pets: { cat: true }, ...told }));
    ok("order", eq(both, ["pick", "hobby:travel", "hobby:photo", "petHungry"]), `同時に起きたときの並びが違う: ${both.join("・")}`);
    const prev = V({ step: "shake", ...told });
    const next = V({ step: "shake", lv: { cook: 2 }, ...told });
    next.hobbies.push({ id: "cook", open: true, by: null, level: 2 });
    ok("order", eq(T(prev, next), ["hobby:cook"]), `同じ名前を2度返した: ${T(prev, next).join("・")}`);
    const odd = V({ step: "shake", ...told });
    odd.hobbies.push({ id: "fishing", open: true, by: null, level: 1 });
    const odd2 = structuredClone(odd);
    odd2.hobbies.find((h) => h.id === "fishing").level = 2;
    ok("order", eq(T(odd, odd2), []), `台本に無い名前を返した: ${T(odd, odd2).join("・")}`);
  }

  /* 8. wear */
  {
    const W = (board, v) => m.wearOpenTip(board, v);
    const card = (o) => ({ ...V({ step: null, ...o }), card: true });
    ok("wear", eq(W("wear", card(told)), ["wearOpen"]), "キャラクターを持つ人が着せ替えを開いたのに出ない");
    ok("wear", eq(W("wear", card({ tips: ["pick", "petHungry"] })), ["wearOpen"]), "ほかの1行を出したことがあると、着せ替えの1行が出ない");
    ok("wear", eq(W("wear", { ...V({ step: null, ...told }), card: false }), []), "キャラクターを持たない人（card が false）に出した");
    ok("wear", eq(W("wear", V({ step: null, ...told })), []), "古い答え（card が欠ける）に出した");
    ok("wear", eq(W("wear", { ...V({ step: null, ...told }), card: "true" }), []), "card が真偽でないのに出した");
    for (const b of ["book", "bag", "store", "level", null]) {
      ok("wear", eq(W(b, card(told)), []), `着せ替えでない板（${b}）で出した`);
    }
    ok("wear", eq(W("wear", card({ tips: ["wearOpen"] })), []), "出したことのある「着せ替え」を出した");
    ok("wear", eq(W("wear", { ...V({ step: null }), card: true }), []), "1行を覚えない口で出した（毎回出てしまう）");
    ok("wear", eq(W("wear", null), []), "答えが無いのに出した");
    /* 開いた直後の答えでも出す（前の答えと比べない）。拾う・趣味・おなかの判断には混ざらない */
    ok("wear", eq(T(null, card(told)), []) && eq(T(card(told), card(told)), []), "着せ替えの1行が、前と今を比べる判断に混ざった");
    const tsx = stripComments(m.text["Tips4.tsx"]);
    ok("wear", /wearOpenTip\(board, view\)/.test(tsx), "Tips4.tsx が、開いている板と答えを着せ替えの判断に渡していない");
    ok("wear", /\}, \[board, view\]\);/.test(tsx), "Tips4.tsx が、板を開いた・答えが替わったときに着せ替えの判断を回していない");
  }

  /* 9. full */
  {
    const tsx = stripComments(m.text["Tips4.tsx"]);
    ok("full", /const can = useStage4\(\)\.may\.tip && mode === "near";/.test(tsx), "Tips4.tsx が、前に出ている層を出せるかの判断に入れていない");
    for (const f of BOARDS.map((x) => x.split("/").at(-1))) {
      const says = /but=\{\{ tip: true \}\}/.test(stripComments(m.text[f]));
      ok("full", !says, `${f} が、案内鳥の1行を板に重ねてよいと名乗っている`);
    }
  }

  /* 10. read */
  {
    const tsx = stripComments(m.text["Tips4.tsx"]);
    ok("read", tsx.split('type: "story.tip"').length - 1 === 1, "Tips4.tsx が、読めたとき（read）のほかでも story.tip を送る");
    ok("read", /const READ_MS = 3000;/.test(tsx) && /setTimeout\(\(\) => read\(shown\), Math\.max\(0, READ_MS - had\)\)/.test(tsx), "Tips4.tsx が、3秒出てから読めたことにしていない");
    ok("read", tsx.includes("was[shown] = had + performance.now() - from;"), "Tips4.tsx が、出ていた時間を足していない（施設を回るあいだ、同じ1行が出続ける）");
    ok("read", /onClick=\{\(\) => \{\s*read\(shown\);\s*setShown\(null\);/.test(tsx), "Tips4.tsx が、押して消した1行を読めたことにしていない");
    ok("read", tsx.includes("if (!sent.current.has(shown)) setQueue((q) => [shown, ...q]);"), "Tips4.tsx が、読む前に消えた1行を並びの頭に戻していない");
  }

  return bad;
}

function show(bad) {
  for (const leg of LEGS) {
    if (!bad[leg].length) console.log(`ok  ${leg}`);
    else for (const w of bad[leg]) console.log(`✕  ${leg}: ${w}`);
  }
}

const BREAK = process.env.BREAK || "";
if (BREAK) {
  const ctl = CONTROLS.find((c) => c[0] === BREAK);
  if (!ctl) {
    console.log(`BREAK=${BREAK} は無い（${CONTROLS.map((c) => c[0]).join(" / ")}）`);
    process.exit(2);
  }
  const bad = check(await build(ctl));
  show(bad);
  const failed = LEGS.filter((l) => bad[l].length);
  console.log(`BREAK=${BREAK}: 落ちた足 ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`);
  process.exit(failed.length ? 1 : 0);
}

let fails = 0;
const clean = check(await build(null));
const cleanChecks = CHECKS;
show(clean);
if (LEGS.some((l) => clean[l].length)) fails++;

const covered = new Set(CONTROLS.map((c) => c[1]));
for (const leg of LEGS) {
  if (!covered.has(leg)) {
    console.log(`✕ 足 ${leg} に対照が無い`);
    fails++;
  }
}

let held = 0;
for (const ctl of CONTROLS) {
  const bad = check(await build(ctl));
  const failed = LEGS.filter((l) => bad[l].length);
  const only = failed.length === 1 && failed[0] === ctl[1];
  console.log(`[対照] BREAK=${ctl[0]} → ${only ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
  if (only) held++;
  else fails++;
}

console.log(`確かめ ${cleanChecks} 本・足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本（狙いどおり落ちた ${held} 本）`);
if (fails) {
  console.log("落ちた");
  process.exit(1);
}
console.log("初めて起きたときの1行が、取り決めどおりに起きたかを決め、口の名前の表と合っている");
