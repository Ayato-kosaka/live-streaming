/**
 * 島のくらし Ver.4 の物語の台本（`site/components/game/v4/story/`）が、サーバーの章の骨組みと
 * 物語の仕様（`docs/island-game-v4-story.md`）に合っているかの確かめ。
 *
 *     node site/selftest/story_script_selftest.mjs
 *     BREAK=drop node site/selftest/story_script_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は10本）
 *
 *  1. steps      台本の手順と、サーバーの章の骨組み（`functions/src/game/v4/story.ts` の `STORY`）が過不足なく一致する。
 *                画面が送る手順（`guide` 以外）が `STEP_IDS` と過不足なく一致し、手順の種類が id の頭と合う。章の題も過不足なし
 *  2. memory     思い出の場面の配信の日・動画 ID・時刻・本人の一言が、仕様の表3-1・表4-1 と一致する
 *                （**仕様の文書をその場で読む。写しを置かない**）。どの章の思い出の場面も、表のどれかの行に当たる
 *  3. no-chat    台本にチャットのコメントの欄が無い（U-S1 が未決）。視聴者さんを指す字（@ハンドル・チャンネル ID）も無い
 *  4. no-answer  3択の正解が画面の側に無い（正解はサーバーだけが持つ）。正解の欄も、サーバーの正解の字も、選択肢の写しも無い
 *  5. npc        話す人の名前が、仕様の表2-1 の NPC と過不足なく一致する
 *  6. words      画面に出す字（台詞・断りの一言・初めて起きたときの1行 `TIPS`）が、仕組みの話（サーバー・記録・送信・データ・仕様・手順）をしない
 *  7. wait-left  待つ手順の残り時間の字（分は切り上げ・過ぎたら出さない）と、次に字が変わるまでの時間
 *  8. items      中身の物語（決定の記録 0092・VS-19・VS-21）の台本が足りている。物語で増える中身の全部（`shelf.ts` の
 *                `allItemStories4`。骨組みの章に在るほったらかしパンは 1・2 が見る）の手順（歩く手順を除く）と、
 *                章が渡す中身の場面（第2話・第3話の中）のどれにも台本があり、
 *                どの物語にも題がある（**足りない台本 0**。送るだけの手順に置き換わったまま公開しない。VS-21）。思い出の場面の
 *                配信の日・動画 ID・時刻・本人の一言が、仕様の表4-3〜表4-7 と、物語ごとに並びの順で一致する（その場で読む）
 *  9. transcript 思い出の場面の本人の一言が、文字起こしの原文と一致する。画面の台本（`script.ts`）と台本（`tools/game/story/scenario.js`）の
 *                どの一言も、原文の表（`tools/game/story/quotes.tsv`）に同じ動画・時刻・字で在り、表のどの一言も、文字起こし
 *                （`streams/`。`‹h:mm:ss›` の印を外した字）の「原文の行」に字のまま在り、その行が場面の時刻の前後30秒に掛かる。
 *                どちらの台本にも当たらない行も無い（誤変換を直した字・「……」でつないだ字・別の時刻の言葉・読み上げたチャットを通さない）
 * 10. counts     回数の条件の手順（`k77:n:<趣味>:<id の数>`）のある章の台本に書いた「◯回」は、K-77 の回数（`n:<趣味>:<回数>`）と同じ。
 *                id の数は画面との取り決めの名前で、回数ではない（第4話の料理は id が 40・K-77 が 25）。字に書かないのが既定
 *                （帯はサーバーの進みを添える）。書くなら K-77 から読んだ数と同じでなければ落とす（2026-12-16 の「40回」の取り残し）
 *
 * 台本（`script.ts`・`left.ts`）とサーバーの章の骨組み（`story.ts` と、それが読む `bag`・`k.gen`・`level`・`shape`）を
 * **その場で tsc に通して**読む（`gamev4_selftest.mjs` と同じ手）。写しを置くと、本体を直したのに確かめが古いまま通る。
 * サーバーの側は書き出しを `functions/lib/` に置かない（`functions/selftest/` の見張りがそこへ書くため）。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み、狙った足だけが落ちて、ほかの足は通ることを見る。
 * `BREAK=<名前>` を渡すと、その写しだけで回して終了コード 1 を返す（手で赤を見るため）。**どの足にも対照がある。**
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import { emitFiles } from "./tsout.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
/** 口の時刻表（`timetable.ts`）が Node の `crypto` を使うので、その型も読む */
const NODE_TYPES = join(SITE, "node_modules", "@types");
const STORY_DIR = join(SITE, "components", "game", "v4", "story");
const BENCH = join(SITE, "components", "game", "v4", "StoryBench.tsx");
/* `items.ts` は中身の物語（決定の記録 0092）の手順の引き方。台本に無い中身の物語の手順は、ここが送るだけの手順に置き換える */
/* `say4.ts`（すること → 文の表）と、それが読む `terms4.ts`（用語の表）は1つ上の置き場に在る */
const FILES = ["script.ts", "left.ts", "items.ts", "../say4.ts", "../terms4.ts"];
const SRC = Object.fromEntries(FILES.map((f) => [f, readFileSync(join(STORY_DIR, f), "utf8")]));
/** 画面の部品（字の見張りだけが読む。tsc には通さない） */
const VIEW_SRC = [
  ...readdirSync(STORY_DIR).filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(join(STORY_DIR, f), "utf8")),
  readFileSync(BENCH, "utf8"),
];
/** サーバーの章の骨組みの入口。読み込む先（`./`・`../`）は、ここから辿って全部いっしょに通す */
const SERVER_ENTRY = join(ROOT, "functions", "src", "game", "v4", "story.ts");
/** 物語で増える中身の全部の入口（`allItemStories4`）。手順の並びは同じ置き場の `items.ts`（`itemSteps4`） */
const SHELF_ENTRY = join(ROOT, "functions", "src", "game", "v4", "shelf.ts");
const SPEC = readFileSync(join(ROOT, "docs", "island-game-v4-story.md"), "utf8");
/**
 * 台本の外で一言を持つもの（tsc に通さない）。原文の表と台本 `scenario.js`（思い出の場面の写しの元。VS-24）。
 * 対照はここも壊せる（`build` の `ctl[2]` がこの鍵なら、こちらを書き換える）
 */
const AUX_SRC = {
  "quotes.tsv": readFileSync(join(ROOT, "tools", "game", "story", "quotes.tsv"), "utf8"),
  "scenario.js": readFileSync(join(ROOT, "tools", "game", "story", "scenario.js"), "utf8"),
};
/** 配信の一覧（動画 ID → 文字起こしの置き場の stem） */
const STEMS = new Map(
  readFileSync(join(ROOT, "streams", "manifest.tsv"), "utf8").split("\n").slice(1).filter(Boolean).map((l) => {
    const c = l.split("\t");
    return [c[0], c[2]];
  }),
);

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["drop", "steps", "script.ts", '"tap:lid":', '"tap:lids":'],
  ["guide", "steps", "script.ts", '"go:busstop": { kind: "go",', '"go:busstop": { kind: "guide",'],
  ["goby", "steps", "script.ts", 'c5p: { who: "bird", text: "歩き回ると', 'c5x: { who: "bird", text: "歩き回ると'],
  ["at", "memory", "script.ts", 'video: "nb2Cg9rmlM0", at: 930', 'video: "nb2Cg9rmlM0", at: 900'],
  /* 表3-1 の一言を台本から落とす（落とした一言は台本 scenario.js に残るので、原文の表の足は通る） */
  ["quote", "memory", "script.ts", 'quotes: ["弟頑張れ。弟頑張れ", "食べさせてあげたいのに"]', 'quotes: ["食べさせてあげたいのに"]'],
  ["comments", "no-chat", "script.ts", 'video: "-XSFRIeEpSw", at: 60,', 'video: "-XSFRIeEpSw", at: 60, ...({ comments: ["いいね"] } as object),'],
  ["answer", "no-answer", "script.ts", 'hint: "ペットボトル1本で、コップ1杯と3分の1" },', 'hint: "ペットボトル1本で、コップ1杯と3分の1", ...({ answer: "375ml" } as object) },'],
  ["rename", "npc", "script.ts", 'name: "シェフおじ"', 'name: "シェフのおじさん"'],
  ["words", "words", "script.ts", 'act: "宿の台所へ行く" }', 'act: "宿の台所へ行く（記録しました）" }'],
  ["zero", "wait-left", "left.ts", "if (ms <= 0) return null;", "if (ms < 0) return null;"],
  /* 中身の物語の手順を1つ落とす（行き先ソフィアの受け取り）→ 足りない台本 1 */
  ["item-drop", "items", "script.ts", '"reward:trip:sofia":', '"reward:trip:sofias":'],
  /* 中身の物語の思い出の場面の時刻を、表4-4 とずらす */
  ["item-at", "items", "script.ts", 'video: "4izd3enURM8", at: 2010', 'video: "4izd3enURM8", at: 2000'],
  /* 画面の台本に、同じ配信の9分あとの言葉を「…」でつないだ一言（前の台本に在った字。原文の表に無い）を足す */
  ["tr-script", "transcript", "script.ts", 'quotes: ["最後の1席になんとか間に合った"]', 'quotes: ["最後の1席になんとか間に合った", "1900人行きました…そして出発しました"]'],
  /* 台本 scenario.js の一言を、誤変換を直した字（原文の表に無い）に戻す */
  ["tr-scenario", "transcript", "scenario.js", "「めちゃくちゃうまい。めちゃくちゃ美味しいわ」", "「外カリッカリで中ふわふわ。めちゃくちゃうまい」"],
  /* 原文の表の一言を、原文の行に無い字（言い換え）にする。台本と表を同じに直しても、文字起こしに無ければ落ちる */
  ["tr-word", "transcript", "quotes.tsv", "0:01:00\t結構好きかもしれん", "0:01:00\t結構好きかもしれない"],
  /* 原文の表の原文の行を、場面の時刻の前後30秒の外（6分あと）にする */
  ["tr-far", "transcript", "quotes.tsv", "1:51:00\t食べさせてあげたいのに", "1:57:00\t食べさせてあげたいのに"],
  /* 第4話の料理の回数を、手順の id の数（K-77 の回数ではない）で字に書く（2026-12-16 まで在った「40回」） */
  ["count", "counts", "script.ts", '{ at: "宿のみんなに、", do: "cook" }', '{ at: "宿のみんなに、40回、", do: "cook" }'],
];

const LEGS = ["steps", "memory", "no-chat", "no-answer", "npc", "words", "wait-left", "items", "transcript", "counts"];

/**
 * TS の一式をその場で tsc に通して読む。
 * @param {string} tag 置き場の名前
 * @param {Record<string, string>} files ファイル名 → 中身
 * @return {Promise<object>} 書き出した JS の export を合わせたもの
 */
async function compile(tag, files) {
  const dir = mkdtempSync(join(tmpdir(), `story-${tag}-`));
  const names = Object.keys(files);
  for (const f of names) writeFileSync(join(dir, basename(f)), files[f].replace(/from "\.{1,2}\/([\w.]+)"/g, 'from "./$1.js"'));
  /* 型の文句で止まるのは素の回だけ。対照は同じ写しを1か所壊しただけなので、書き出しだけをする（`tsout.mjs`） */
  if (tag !== "clean") emitFiles(names.map((f) => join(dir, basename(f))));
  else execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dir, ...names.map((f) => join(dir, basename(f)))],
    { stdio: "inherit" },
  );
  const m = {};
  for (const f of names) Object.assign(m, await import(pathToFileURL(join(dir, basename(f, ".ts") + ".js")).href));
  return m;
}

/** 台本の写しを組む。`ctl` は外す守り（null なら素のまま） */
async function build(ctl) {
  const broken = (f, src) => {
    if (!ctl || ctl[2] !== f) return src;
    const n = src.split(ctl[3]).length - 1;
    if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
    return src.replace(ctl[3], ctl[4]);
  };
  const files = {};
  for (const f of FILES) files[f] = broken(f, SRC[f]);
  const aux = Object.fromEntries(Object.entries(AUX_SRC).map(([f, src]) => [f, broken(f, src)]));
  return { m: await compile(ctl ? ctl[0] : "clean", files), texts: [...Object.values(files), ...VIEW_SRC], aux };
}

/**
 * 入口のファイルから、相対の読み込み（`./`・`../`）を辿った一式を、置き場の形のまま tsc に通して読む。
 * ファイルの名前を表で持たない。持つと、`story.ts` が読み込む先を足した日に、ここが黙って通らなくなる（#1821）。
 * @param {string} tag 置き場の名前
 * @param {string} entry 入口のファイル
 * @param {string[]} [also] 入口と同じ置き場の、ほかに export を読むファイル（`items.ts` など）
 * @return {Promise<object>} 入口と `also` の export を合わせたもの
 */
async function compileTree(tag, entry, also = []) {
  const base = dirname(entry);
  const dir = mkdtempSync(join(tmpdir(), `story-${tag}-`));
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
  /* 置き場の形を保つため、いちばん上の共通の親（`functions/src`）から写す */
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
  const js = (f) => pathToFileURL(join(dir, relative(top, f)).replace(/\.ts$/, ".js")).href;
  const out2 = {};
  for (const f of also) Object.assign(out2, await import(js(join(dirname(entry), f))));
  return { ...out2, ...(await import(js(entry))) };
}

/* サーバーの章の骨組みは一度だけ読む（対照は画面の側だけを壊す） */
const SERVER = await compileTree("server", SERVER_ENTRY, ["level.ts"]);
/* 物語で増える中身の全部と、物語ごとの手順の並び（決定の記録 0092） */
const SHELF = await compileTree("shelf", SHELF_ENTRY, ["items.ts"]);
/** 棚に並ぶ中身の物語（骨組みの章に在るほったらかしパン〈表4-1〉は、steps・memory の足が見るので除く） */
const ITEM_STORIES = SHELF.allItemStories4().filter((id) => !SERVER.STORY.some((c) => c.id === id));
/**
 * 章が渡す中身の物語の手順（第2話・第3話の中の `memory:trip:tirana.2` など。棚に並ばない中身）。スフラキは第5話（美食家）と
 * 第6話の両方が同じ手順を持つ（先に渡した章だけが見せる。決定の記録 0094）ので、手順は1つに数える
 */
const IN_CHAPTERS = [...new Set(SERVER.STORY.flatMap((c) => c.steps)
  .filter((s) => SHELF.storyOfStep4(s) === null && /(?:^|[.:])(?:recipe|trip|dish|landmark|pet):/.test(s)))];

/* ======================================================= 仕様の表を読む */

/**
 * 「**表X-Y」の下の表の行（見出しと区切りを除く）を、列の並びで返す。
 * @param {string} label 「表3-1」など
 * @return {string[][]} 行
 */
function tableOf(label) {
  const lines = SPEC.split("\n");
  const at = lines.findIndex((l) => l.startsWith(`**${label}`));
  if (at < 0) throw new Error(`仕様に ${label} が無い`);
  const rows = [];
  let i = at + 1;
  while (i < lines.length && !lines[i].startsWith("|")) i++;
  for (; i < lines.length && lines[i].startsWith("|"); i++) rows.push(lines[i].slice(1, -1).split("|").map((c) => c.trim()));
  return rows.slice(2);
}

/**
 * 思い出の場面の欄（`2026-09-28・\`HjSLfg57t7E\` 0:06:30「…」`）を読む。無ければ null。
 * @param {string} cell 欄
 * @return {{date: string, video: string, at: number, quote: string} | null} 場面
 */
function memoryOf(cell) {
  const m = /(\d{4}-\d{2}-\d{2})・`([\w-]+)` (\d+):(\d{2}):(\d{2})「([^」]+)」/.exec(cell);
  return m ? { date: m[1], video: m[2], at: +m[3] * 3600 + +m[4] * 60 + +m[5], quote: m[6] } : null;
}

/**
 * 中身の物語の表（表4-3〜表4-7）の思い出の場面を、物語ごとに並びの順で読む。欄の一言が2つ以上なら全部。
 * 物語の欄が空の行は、上の行の物語の続き。場面の欄が「—」や別の表を指す行は数えない
 * @return {Map<string, {date: string, video: string, at: number, quotes: string[]}[]>} 物語の id → 場面
 */
function itemTables() {
  const out = new Map();
  for (const label of ["表4-3", "表4-4", "表4-5", "表4-6", "表4-7"]) {
    let story = null;
    for (const row of tableOf(label)) {
      const id = /`((?:recipe|trip|dish|landmark|pet):[a-z0-9-]+)`/.exec(row[0])?.[1];
      if (id) story = id;
      const mem = memoryOf(row[3] ?? "");
      if (!story || !mem) continue;
      const quotes = [...row[3].matchAll(/「([^」]+)」/g)].map((x) => x[1]);
      out.set(story, [...(out.get(story) ?? []), { ...mem, quotes }]);
    }
  }
  return out;
}

const T21 = tableOf("表2-1");
/* 第8話から先は表3-1-2（VS-27。思い出の場面の列は4つ目）。同じ見かたをするので、表3-1 の行の形にそろえてつなぐ */
const T312 = tableOf("表3-1-2");
const T31 = [...tableOf("表3-1"), ...T312.map((r) => [r[0], r[1], r[2], "", r[3]])];
/** 第8話から先の台本の写し（表3-1-3。手順・話す人か種類・字） */
const T313 = tableOf("表3-1-3");
const T41 = tableOf("表4-1");
const T_ITEMS = itemTables();
if (T21.length < 5 || T312.length < 1 || T313.length < 5 || T31.length < 9 || T41.length < 9 || T_ITEMS.size < 50) {
  console.log(`仕様の表が読めない（表2-1 ${T21.length} 行・表3-1 ${T31.length} 行・表4-1 ${T41.length} 行・表4-3〜4-7 ${T_ITEMS.size} 物語）`);
  process.exit(2);
}

/* ======================================================= 文字起こしと原文の表を読む */

/** 秒 → `h:mm:ss` */
const hms = (sec) => `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

/** `h:mm:ss` → 秒（読めなければ NaN） */
function secOf(t) {
  const m = /^(\d+):(\d{2}):(\d{2})$/.exec(t ?? "");
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : NaN;
}

/** 文字起こしは対照で変えないので、動画ごとに一度だけ読む */
const TRANSCRIPTS = new Map();

/**
 * 動画の文字起こしの行（`streams/YYYY/MM/<stem>.transcript.txt`）。行の頭の秒（30秒の窓の頭）と、言った秒の印
 * `‹h:mm:ss›` を外した字（`python/stream_text.py` の `unmark` と同じ）。文字起こしが無ければ null
 * @param {string} video 動画 ID
 * @return {{at: number, text: string}[] | null} 行
 */
function transcriptOf(video) {
  if (TRANSCRIPTS.has(video)) return TRANSCRIPTS.get(video);
  const stem = STEMS.get(video);
  const file = stem ? join(ROOT, "streams", `${stem}.transcript.txt`) : null;
  let lines = null;
  if (file && existsSync(file)) {
    lines = [];
    for (const l of readFileSync(file, "utf8").split("\n")) {
      const m = /^\[(\d+:\d{2}:\d{2})\] (.*)$/.exec(l);
      if (m) lines.push({ at: secOf(m[1]), text: m[2].replace(/‹\d+:\d{2}:\d{2}›/g, "") });
    }
  }
  TRANSCRIPTS.set(video, lines);
  return lines;
}

/**
 * 原文の表（`tools/game/story/quotes.tsv`。`#` の行と見出しを除く）
 * @param {string} tsv 表の字
 * @return {{scene: string, video: string, line: string, quote: string}[]} 行
 */
function quoteRows(tsv) {
  return tsv
    .split("\n")
    .filter((l) => l && !l.startsWith("#"))
    .slice(1)
    .map((l) => {
      const [scene, video, line, quote] = l.split("\t");
      return { scene, video, line, quote: quote ?? "" };
    });
}

/**
 * 台本 `scenario.js`（ブラウザで `window.SCENARIO` に入れる字）の思い出の場面の一言。動画と時刻は「配信のこの場面を見る」のリンクから
 * @param {string} src 台本の字
 * @return {{where: string, video: string, at: number, quote: string}[]} 一言
 */
function scenarioQuotes(src) {
  const window = {};
  runInNewContext(src, { window });
  const out = [];
  for (const c of window.SCENARIO.chapters) {
    for (const s of c.steps) {
      if (s.t !== "memory" || !s.card) continue;
      const url = (s.card.links ?? []).map((l) => /youtube\.com\/watch\?v=([\w-]+)&t=(\d+)s/.exec(l.url)).find(Boolean);
      for (const q of (s.card.quote ?? "").matchAll(/「([^」]*)」/g)) out.push({ where: c.id, video: url?.[1] ?? "", at: url ? +url[2] : NaN, quote: q[1] });
    }
  }
  return out;
}

/* ======================================================= 見る */

/** 台本の値を全部たどる（鍵と字） */
function walk(v, onKey, onStr) {
  if (typeof v === "string") onStr(v);
  else if (Array.isArray(v)) for (const x of v) walk(x, onKey, onStr);
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      onKey(k);
      walk(x, onKey, onStr);
    }
  }
}

/** 字からコメント（`/* … *\/`・`// …`）を除く（字の見張りは画面に出る字だけを見る） */
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");

let CHECKS = 0;
/** 素のままの台本で数えた、足りない台本の数（出す1行のため） */
let MISSING = null;

function check({ m, texts, aux }) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, what) => {
    CHECKS++;
    if (!cond) bad[leg].push(what);
  };
  const { STORY, STEP_IDS, STORY_QUIZ, kindOf } = SERVER;
  const data = { STEPS: m.STEPS, NPCS: m.NPCS, CHAPTERS: m.CHAPTERS, STORY_WHY: m.STORY_WHY, TIPS: m.TIPS };

  /* 1. steps */
  {
    const serverSteps = new Set(STORY.flatMap((ch) => ch.steps));
    const scriptSteps = new Set(Object.keys(m.STEPS));
    /* 中身の物語の手順（`<種類>:<中身の id>` を含む手順。決定の記録 0092）は、台本担当が物語ごとに書き足す。
       足りない数は `story_items_selftest.mjs` が数える（落とさない）。ここは章の手順だけを突き合わせる */
    const itemStep = (s) => m.storyOfStep(s) !== null;
    const missing = [...serverSteps].filter((s) => !scriptSteps.has(s) && !itemStep(s));
    /* 章に無くても、中身の物語が歩く手順（`go:busstop`・`go:kitchen`）は在ってよい */
    const shelfSteps = new Set(SHELF.allItemStories4().flatMap((id) => SHELF.itemSteps4(id) ?? []));
    const extra = [...scriptSteps].filter((s) => !serverSteps.has(s) && !shelfSteps.has(s) && !itemStep(s));
    ok("steps", missing.length === 0, `台本に無い手順: ${missing.join("・")}`);
    ok("steps", extra.length === 0, `骨組みに無い手順: ${extra.join("・")}`);
    const sends = new Set(Object.keys(m.STEPS).filter((s) => m.sends(m.STEPS[s])));
    const notSent = [...STEP_IDS].filter((s) => (m.STEPS[s] || !itemStep(s) ? !sends.has(s) : !m.sends(m.stepOf(s))));
    /* 中身の物語の手順は、サーバーがその物語の手順の並びに在るものだけを受ける（`items.ts` の `storyOfStep4`） */
    const overSent = [...sends].filter((s) => !STEP_IDS.has(s) && !shelfSteps.has(s) && SHELF.storyOfStep4(s) === null);
    ok("steps", notSent.length === 0, `送るはずが送らない手順: ${notSent.join("・")}`);
    ok("steps", overSent.length === 0, `送ってはいけない手順を送る: ${overSent.join("・")}`);
    for (const [id, s] of Object.entries(m.STEPS)) {
      const head = kindOf(id);
      const want = head === "k77" || head === "play" || head === "choose" ? "guide" : head;
      ok("steps", s.kind === want, `${id} の種類が ${s.kind}（${want} のはず）`);
      if (s.kind === "go" && s.by) {
        for (const ch of Object.keys(s.by)) {
          ok("steps", STORY.some((c) => c.id === ch && c.steps.includes(id)), `${id} の章ごとの一言に、その手順の無い章 ${ch}`);
        }
        // 歩く手順で共通の一言（lead）が無いなら、その手順を持つ章はどれも章ごとの一言を持つ（無いと黙って何も言わない）
        if (!s.lead) {
          for (const c of STORY.filter((c) => c.steps.includes(id))) {
            ok("steps", Object.hasOwn(s.by, c.id), `${id} を歩く章 ${c.id} に、章ごとの一言が無い`);
          }
        }
      }
      if (s.kind === "talk") ok("steps", s.lines.length >= 1 && s.lines.length <= 3, `${id} の会話が ${s.lines.length} 行（1〜3行。VS-2）`);
      if (s.kind === "tap") ok("steps", Number.isInteger(s.taps) && s.taps >= 1, `${id} の押す回数 ${s.taps}`);
    }
    /* 第8話から先の台本は、仕様の表3-1-3 に全文の写しがある。手順の並びも字も、台本と一字違わず同じ（VS-27） */
    {
      const rows = STORY.filter((c) => c.need === "level").flatMap((c) => c.steps).flatMap((id) => {
        const s = m.STEPS[id];
        if (!s) return [];
        if (s.kind === "talk") return s.lines.map((l) => [id, m.NPCS[l.who].name, l.text]);
        return [[id, s.kind === "memory" ? "思い出" : s.kind === "go" ? "歩く" : "趣味を1回", s.kind === "memory" ? s.memory.title : s.kind === "guide" ? m.guideAct(s, s.act.do === "go" ? "〈対象〉へ旅に出る" : "〈対象〉を撮る") : s.act]];
      });
      const spec = T313.map((r) => [r[0].replace(/`/g, ""), r[1], r[2]]);
      for (let i = 0; i < Math.max(rows.length, spec.length); i++) {
        ok("steps", JSON.stringify(rows[i]) === JSON.stringify(spec[i]), `表3-1-3 の ${i + 1} 行目が台本と違う（仕様 ${spec[i]?.join("／")}・台本 ${rows[i]?.join("／")}）`);
      }
    }
    /* 章の題は骨組みの章の id のまま（ほったらかしパンも物語の id）。棚に並ぶ中身の物語の題は、items の足が見る */
    const chs = new Set(STORY.map((c) => c.id));
    const titles = new Set(Object.keys(m.CHAPTERS));
    ok("steps", [...chs].every((c) => titles.has(c)) && [...titles].every((c) => chs.has(c) || m.isItemStory(c)), `章の題が骨組みの章と合わない（${[...titles].join("・")} / ${[...chs].join("・")}）`);
  }

  /* 2. memory */
  {
    const same = (id, row, where) => {
      const s = m.STEPS[id];
      if (!s || s.kind !== "memory") {
        ok("memory", false, `${where}: ${id} が思い出の場面でない`);
        return;
      }
      const mm = s.memory;
      ok("memory", mm.date === row.date, `${where}: ${id} の日 ${mm.date}（仕様 ${row.date}）`);
      ok("memory", mm.video === row.video, `${where}: ${id} の動画 ${mm.video}（仕様 ${row.video}）`);
      ok("memory", mm.at === row.at, `${where}: ${id} の時刻 ${mm.at} 秒（仕様 ${row.at} 秒）`);
      ok("memory", mm.quotes.includes(row.quote), `${where}: ${id} に本人の一言「${row.quote}」が無い（言い換えない。VS-24）`);
    };
    const seen = new Set();
    for (const row of T31) {
      const mem = memoryOf(row[4]);
      ok("memory", mem !== null, `表3-1「${row[0]}」の思い出の場面が読めない`);
      const ch = Object.keys(m.CHAPTERS).find((id) => m.chapterLabel(id) === row[0]);
      ok("memory", !!ch, `表3-1「${row[0]}」に当たる章が台本に無い`);
      if (!mem || !ch) continue;
      seen.add(ch);
      /* 章が渡す中身の物語の場面（`memory:trip:tirana.2` など。決定の記録 0092）は、章の思い出の場面に数えない */
      const steps = (STORY.find((c) => c.id === ch)?.steps ?? []).filter((s) => s.startsWith("memory:") && !m.storyOfStep(s));
      ok("memory", steps.length === 1, `${ch} の思い出の場面が ${steps.length} 個（1つのはず。VS-4）`);
      if (steps.length === 1) same(steps[0], mem, `表3-1「${row[0]}」`);
    }
    for (const c of STORY.filter((c) => c.kind === "main")) ok("memory", seen.has(c.id), `${c.id} が表3-1 のどの行にも当たらない`);
    const rows = T41.map((r) => memoryOf(r[2])).filter(Boolean);
    for (const c of STORY.filter((c) => c.kind === "item")) {
      const steps = c.steps.filter((s) => s.startsWith("memory:"));
      ok("memory", steps.length === rows.length, `${c.id} の思い出の場面が ${steps.length} 個（表4-1 は ${rows.length} 個）`);
      steps.forEach((id, i) => rows[i] && same(id, rows[i], `表4-1 の ${i + 1} つ目`));
    }
    const all = Object.entries(m.STEPS).filter(([id, s]) => s.kind === "memory" && !m.storyOfStep(id));
    ok("memory", all.length === T31.length + rows.length, `台本の思い出の場面が ${all.length} 個（表3-1・表4-1 で ${T31.length + rows.length} 個）`);
  }

  /* 3. no-chat */
  {
    const keys = [];
    const strs = [];
    walk(data, (k) => keys.push(k), (s) => strs.push(s));
    const chat = keys.filter((k) => /comment|chat/i.test(k));
    ok("no-chat", chat.length === 0, `チャットのコメントの欄がある: ${chat.join("・")}`);
    const who = strs.filter((s) => /@|UC[\w-]{20,}/.test(s));
    ok("no-chat", who.length === 0, `視聴者さんを指す字がある: ${who.join(" / ")}`);
    ok("no-chat", texts.slice(FILES.length).every((t) => !/\bcomments?\b/.test(t)), "画面の部品がコメントの欄を読んでいる");
  }

  /* 4. no-answer */
  {
    const keys = [];
    walk(data, (k) => keys.push(k), () => {});
    const ans = keys.filter((k) => /answer|correct/i.test(k));
    ok("no-answer", ans.length === 0, `正解の欄がある: ${ans.join("・")}`);
    for (const [id, q] of Object.entries(STORY_QUIZ)) {
      const leak = texts.filter((t) => t.includes(q.answer)).length;
      ok("no-answer", leak === 0, `quiz:${id} の正解「${q.answer}」の字が画面の側に ${leak} か所ある`);
      const s = m.STEPS[`quiz:${id}`];
      ok("no-answer", !!s && s.kind === "quiz" && !("choices" in s), `quiz:${id} の台本が選択肢を写している（選択肢はサーバーが返す）`);
    }
  }

  /* 5. npc */
  {
    const spec = new Set(T21.map((r) => r[0].replace(/（[^）]*）$/, "").trim()));
    const names = new Set(Object.values(m.NPCS).map((n) => n.name));
    const missing = [...spec].filter((n) => !names.has(n));
    const extra = [...names].filter((n) => !spec.has(n));
    ok("npc", missing.length === 0, `表2-1 の NPC が台本に無い: ${missing.join("・")}`);
    ok("npc", extra.length === 0, `表2-1 に無い名前で話している: ${extra.join("・")}`);
    for (const [id, s] of Object.entries(m.STEPS)) {
      const whos = s.kind === "talk" ? [s.who, ...s.lines.map((l) => l.who)] : s.kind === "quiz" ? [s.who] : [];
      for (const w of whos) ok("npc", !!m.NPCS[w], `${id} の話す人 ${w} が NPC に無い`);
    }
  }

  /* 6. words */
  {
    const BAN = /サーバー|記録|送信|データ|仕様|手順|エラー/;
    const strs = [];
    walk(data, () => {}, (s) => strs.push(s));
    const said = strs.filter((s) => BAN.test(s));
    ok("words", said.length === 0, `仕組みの話をしている: ${said.join(" / ")}`);
    const shown = texts.slice(FILES.length).map(stripComments).filter((t) => BAN.test(t));
    ok("words", shown.length === 0, "画面の部品の字が仕組みの話をしている");
  }

  /* 7. wait-left */
  {
    const H = 3_600_000;
    const now = 1_800_000_000_000;
    const L = m.waitLeft;
    ok("wait-left", L(now + 8 * H, now) === "あと8時間", `8時間ちょうど → ${L(now + 8 * H, now)}`);
    ok("wait-left", L(now + 8 * H - 30_000, now) === "あと8時間", "7時間59分30秒は切り上げて あと8時間");
    ok("wait-left", L(now + 2 * H + 10 * 60_000, now) === "あと2時間10分", `2時間10分 → ${L(now + 2 * H + 10 * 60_000, now)}`);
    ok("wait-left", L(now + 3 * 60_000 + 1500, now) === "あと3分", `3分の旅に出た直後（時計が1.5秒ずれている）→ ${L(now + 3 * 60_000 + 1500, now)}`);
    ok("wait-left", L(now + 3 * 60_000 + 10_000, now) === "あと4分", "3分10秒は切り上げて あと4分");
    ok("wait-left", L(now + 1, now) === "あと1分", "1ミリ秒でも あと1分（あと0分を出さない）");
    ok("wait-left", L(now, now) === null, `締め切りちょうどは出さない（${L(now, now)}）`);
    ok("wait-left", L(now - 1, now) === null, "過ぎたら出さない");
    ok("wait-left", L(null, now) === null, "締め切りが無ければ出さない");
    ok("wait-left", m.nextTick(now + 90_000, now) === 30_000, "次に字が変わるのは分の切れ目");
    ok("wait-left", m.nextTick(now + 120_000, now) === 60_000, "ちょうど分の切れ目なら1分後");
    ok("wait-left", m.nextTick(now, now) === null && m.nextTick(null, now) === null, "過ぎたら待たない");
  }

  /* 8. items */
  {
    const missing = [];
    for (const id of ITEM_STORIES) {
      for (const st of SHELF.itemSteps4(id)) if (!st.startsWith("go:") && !Object.hasOwn(m.STEPS, st)) missing.push(st);
      ok("items", Object.hasOwn(m.CHAPTERS, id), `${id} の題（CHAPTERS）が無い`);
    }
    for (const st of IN_CHAPTERS) if (!Object.hasOwn(m.STEPS, st)) missing.push(st);
    ok("items", missing.length === 0, `足りない台本 ${missing.length}（${missing.slice(0, 6).join("・")}${missing.length > 6 ? " ほか" : ""}）`);
    MISSING ??= missing.length;
    /* 思い出の場面（表4-3〜表4-7）。ほったらかしパン（表4-1）は memory の足が見る */
    const stories = new Set([...ITEM_STORIES, ...IN_CHAPTERS.map((s) => m.storyOfStep(s))]);
    for (const id of stories) {
      const steps = (ITEM_STORIES.includes(id) ? SHELF.itemSteps4(id) : IN_CHAPTERS)
        .filter((s) => s.startsWith("memory:") && m.storyOfStep(s) === id);
      const rows = T_ITEMS.get(id) ?? [];
      ok("items", steps.length === rows.length, `${id} の思い出の場面が ${steps.length} 個（表は ${rows.length} 個）`);
      steps.forEach((st, i) => {
        const s = m.STEPS[st];
        const row = rows[i];
        if (!s || !row) return;
        if (s.kind !== "memory") {
          ok("items", false, `${st} が思い出の場面でない`);
          return;
        }
        const mm = s.memory;
        ok("items", mm.date === row.date && mm.video === row.video && mm.at === row.at, `${st} の場面 ${mm.date}・${mm.video}・${mm.at} 秒（表 ${row.date}・${row.video}・${row.at} 秒）`);
        for (const q of row.quotes) ok("items", mm.quotes.includes(q), `${st} に本人の一言「${q}」が無い（言い換えない。VS-24）`);
      });
    }
  }

  /* 9. transcript */
  {
    const rows = quoteRows(aux["quotes.tsv"]);
    /* 表は動画と字で引く（場面の時刻は台本のものを使う。表に時刻を写すと、台本を直したのに表が古いまま通る） */
    const key = (video, quote) => `${video}\t${quote}`;
    const table = new Map(rows.map((r) => [key(r.video, r.quote), r]));
    ok("transcript", table.size === rows.length, `原文の表に、同じ動画の同じ一言が2行ある`);
    const used = new Set();
    const want = (where, video, at, quote) => {
      const r = table.get(key(video, quote));
      ok("transcript", !!r, `${where}: 一言「${quote}」（${video} ${hms(at)}）が原文の表に無い（文字起こしの字のまま、場面の時刻の前後30秒の原文を置く）`);
      if (!r) return;
      used.add(r);
      /* 行の窓は [t, t+30)。場面の時刻の前後30秒 [at-30, at+30] に掛かる行だけ */
      const t = secOf(r.line);
      ok("transcript", t <= at + 30 && t + 30 >= at - 30, `${where}: 一言「${quote}」の原文の行 ${r.line} が、場面の時刻 ${hms(at)} の前後30秒に掛からない`);
    };
    for (const [id, s] of Object.entries(m.STEPS)) {
      if (s.kind === "memory") for (const q of s.memory.quotes) want(id, s.memory.video, s.memory.at, q);
    }
    const chapters = new Set();
    for (const x of scenarioQuotes(aux["scenario.js"])) {
      chapters.add(x.where);
      want(`scenario.js ${x.where}`, x.video, x.at, x.quote);
    }
    for (const r of rows) {
      const where = `原文の表 ${r.scene}「${r.quote}」`;
      ok("transcript", used.has(r), `${where} が、どちらの台本の一言にも当たらない`);
      const sc = /^scenario:(.+)$/.exec(r.scene)?.[1];
      ok("transcript", sc ? chapters.has(sc) : m.STEPS[r.scene]?.kind === "memory", `${where} の場面が、どちらの台本の思い出の場面にも無い`);
      const lines = transcriptOf(r.video);
      if (!lines) {
        ok("transcript", false, `${where}: ${r.video} の文字起こしが streams/ に無い`);
        continue;
      }
      const i = lines.findIndex((l) => l.at === secOf(r.line));
      ok("transcript", i >= 0, `${where}: 文字起こしに原文の行 ${r.line} が無い`);
      if (i < 0) continue;
      /* 行をまたぐ一言は、この行で言い始めて次の行へ続くものだけ */
      const here = lines[i].text;
      const j = (here + (lines[i + 1]?.text ?? "")).indexOf(r.quote);
      ok("transcript", r.quote.length > 0 && j >= 0 && j < here.length, `${where}: 原文の行 ${r.line} の字に無い（言い換え・誤変換の直し・「……」のつなぎを置かない）`);
    }
  }

  /* 10. counts */
  {
    const rows = SERVER.introSteps();
    const want = [];
    for (const ch of STORY) {
      for (const st of ch.steps) {
        const mm = /^k77:n:([a-z]+):\d+$/.exec(st);
        if (!mm) continue;
        const row = rows.find((r) => r.ev.startsWith(`n:${mm[1]}:`));
        ok("counts", !!row, `${ch.id} の ${st}: K-77 に「n:${mm[1]}:<回数>」の行が無い`);
        if (row) want.push({ ch, st, need: Number(row.ev.split(":")[2]) });
      }
    }
    ok("counts", want.length > 0, "骨組みに回数の条件の手順が1つも無い（見張る先が無い）");
    for (const { ch, st, need } of want) {
      for (const id of ch.steps) {
        walk(m.STEPS[id] ?? {}, () => {}, (text) => {
          for (const x of text.matchAll(/(\d+)\s*回/g)) {
            ok("counts", Number(x[1]) === need, `${ch.id} の ${id}「${text}」の ${x[0]} が、${st} の K-77 の回数 ${need} と違う`);
          }
        });
      }
    }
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

console.log(`中身の物語: 棚に並ぶ物語 ${ITEM_STORIES.length} 本と章の中の手順 ${IN_CHAPTERS.length} 個。足りない台本 ${MISSING}`);
console.log(`確かめ ${cleanChecks} 本・足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本（狙いどおり落ちた ${held} 本）`);
if (fails) {
  console.log("落ちた");
  process.exit(1);
}
console.log("物語の台本が、サーバーの章の骨組みと仕様の表に合っている");
