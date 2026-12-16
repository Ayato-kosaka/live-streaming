/**
 * 島のくらし Ver.4 の物語の台本（`site/components/game/v4/story/`）が、サーバーの章の骨組みと
 * 物語の仕様（`docs/island-game-v4-story.md`）に合っているかの確かめ。
 *
 *     node site/selftest/story_script_selftest.mjs
 *     BREAK=drop node site/selftest/story_script_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は7本）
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
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const STORY_DIR = join(SITE, "components", "game", "v4", "story");
const BENCH = join(SITE, "components", "game", "v4", "StoryBench.tsx");
/* `items.ts` は中身の物語（決定の記録 0092）の手順の引き方。台本に無い中身の物語の手順は、ここが送るだけの手順に置き換える */
const FILES = ["script.ts", "left.ts", "items.ts"];
const SRC = Object.fromEntries(FILES.map((f) => [f, readFileSync(join(STORY_DIR, f), "utf8")]));
/** 画面の部品（字の見張りだけが読む。tsc には通さない） */
const VIEW_SRC = [
  ...readdirSync(STORY_DIR).filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(join(STORY_DIR, f), "utf8")),
  readFileSync(BENCH, "utf8"),
];
/** サーバーの章の骨組みの入口。読み込む先（`./`・`../`）は、ここから辿って全部いっしょに通す */
const SERVER_ENTRY = join(ROOT, "functions", "src", "game", "v4", "story.ts");
const SPEC = readFileSync(join(ROOT, "docs", "island-game-v4-story.md"), "utf8");

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["drop", "steps", "script.ts", '"tap:lid":', '"tap:lids":'],
  ["guide", "steps", "script.ts", '"go:busstop": { kind: "go",', '"go:busstop": { kind: "guide",'],
  ["goby", "steps", "script.ts", 'c5p: { who: "bird", text: "歩き回ると', 'c5x: { who: "bird", text: "歩き回ると'],
  ["at", "memory", "script.ts", 'video: "nb2Cg9rmlM0", at: 930', 'video: "nb2Cg9rmlM0", at: 900'],
  ["quote", "memory", "script.ts", 'quotes: ["最後の1席になんとか間に合った"]', 'quotes: ["最後の1席に間に合った"]'],
  ["comments", "no-chat", "script.ts", 'video: "-XSFRIeEpSw", at: 60,', 'video: "-XSFRIeEpSw", at: 60, ...({ comments: ["いいね"] } as object),'],
  ["answer", "no-answer", "script.ts", 'hint: "ペットボトル1本で、コップ1杯と3分の1" },', 'hint: "ペットボトル1本で、コップ1杯と3分の1", ...({ answer: "375ml" } as object) },'],
  ["rename", "npc", "script.ts", 'name: "シェフおじ"', 'name: "シェフのおじさん"'],
  ["words", "words", "script.ts", 'act: "宿へ行く",', 'act: "宿へ行く（記録しました）",'],
  ["zero", "wait-left", "left.ts", "if (ms <= 0) return null;", "if (ms < 0) return null;"],
];

const LEGS = ["steps", "memory", "no-chat", "no-answer", "npc", "words", "wait-left"];

/**
 * TS の一式をその場で tsc に通して読む。
 * @param {string} tag 置き場の名前
 * @param {Record<string, string>} files ファイル名 → 中身
 * @return {Promise<object>} 書き出した JS の export を合わせたもの
 */
async function compile(tag, files) {
  const dir = mkdtempSync(join(tmpdir(), `story-${tag}-`));
  const names = Object.keys(files);
  for (const f of names) writeFileSync(join(dir, f), files[f].replace(/from "\.\/([\w.]+)"/g, 'from "./$1.js"'));
  execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dir, ...names.map((f) => join(dir, f))],
    { stdio: "inherit" },
  );
  const m = {};
  for (const f of names) Object.assign(m, await import(pathToFileURL(join(dir, f.replace(/\.ts$/, ".js"))).href));
  return m;
}

/** 台本の写しを組む。`ctl` は外す守り（null なら素のまま） */
async function build(ctl) {
  const files = {};
  for (const f of FILES) {
    let src = SRC[f];
    if (ctl && ctl[2] === f) {
      const n = src.split(ctl[3]).length - 1;
      if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
      src = src.replace(ctl[3], ctl[4]);
    }
    files[f] = src;
  }
  return { m: await compile(ctl ? ctl[0] : "clean", files), texts: [...Object.values(files), ...VIEW_SRC] };
}

/**
 * 入口のファイルから、相対の読み込み（`./`・`../`）を辿った一式を、置き場の形のまま tsc に通して読む。
 * ファイルの名前を表で持たない。持つと、`story.ts` が読み込む先を足した日に、ここが黙って通らなくなる（#1821）。
 * @param {string} tag 置き場の名前
 * @param {string} entry 入口のファイル
 * @return {Promise<object>} 入口の export
 */
async function compileTree(tag, entry) {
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
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", ...out],
    { stdio: "inherit" },
  );
  return import(pathToFileURL(join(dir, relative(top, entry)).replace(/\.ts$/, ".js")).href);
}

/* サーバーの章の骨組みは一度だけ読む（対照は画面の側だけを壊す） */
const SERVER = await compileTree("server", SERVER_ENTRY);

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

const T21 = tableOf("表2-1");
const T31 = tableOf("表3-1");
const T41 = tableOf("表4-1");
if (T21.length < 5 || T31.length < 8 || T41.length < 9) {
  console.log(`仕様の表が読めない（表2-1 ${T21.length} 行・表3-1 ${T31.length} 行・表4-1 ${T41.length} 行）`);
  process.exit(2);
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

function check({ m, texts }) {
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
    const extra = [...scriptSteps].filter((s) => !serverSteps.has(s) && !itemStep(s));
    ok("steps", missing.length === 0, `台本に無い手順: ${missing.join("・")}`);
    ok("steps", extra.length === 0, `骨組みに無い手順: ${extra.join("・")}`);
    const sends = new Set(Object.keys(m.STEPS).filter((s) => m.sends(m.STEPS[s])));
    const notSent = [...STEP_IDS].filter((s) => (m.STEPS[s] || !itemStep(s) ? !sends.has(s) : !m.sends(m.stepOf(s))));
    const overSent = [...sends].filter((s) => !STEP_IDS.has(s));
    ok("steps", notSent.length === 0, `送るはずが送らない手順: ${notSent.join("・")}`);
    ok("steps", overSent.length === 0, `送ってはいけない手順を送る: ${overSent.join("・")}`);
    for (const [id, s] of Object.entries(m.STEPS)) {
      const head = kindOf(id);
      const want = head === "k77" || head === "choose" ? "guide" : head;
      ok("steps", s.kind === want, `${id} の種類が ${s.kind}（${want} のはず）`);
      if ((s.kind === "guide" || s.kind === "go") && s.by) {
        for (const ch of Object.keys(s.by)) {
          const real = Object.keys(m.STORY_ALIAS).find((k) => m.STORY_ALIAS[k] === ch) ?? ch;
          ok("steps", STORY.some((c) => c.id === real && c.steps.includes(id)), `${id} の章ごとの一言に、その手順の無い章 ${ch}`);
        }
        // 歩く手順で共通の一言（lead）が無いなら、その手順を持つ章はどれも章ごとの一言を持つ（無いと黙って何も言わない）
        if (s.kind === "go" && !s.lead) {
          for (const c of STORY.filter((c) => c.steps.includes(id))) {
            ok("steps", Object.hasOwn(s.by, m.STORY_ALIAS[c.id] ?? c.id), `${id} を歩く章 ${c.id} に、章ごとの一言が無い`);
          }
        }
      }
      if (s.kind === "talk") ok("steps", s.lines.length >= 1 && s.lines.length <= 3, `${id} の会話が ${s.lines.length} 行（1〜3行。VS-2）`);
      if (s.kind === "tap") ok("steps", Number.isInteger(s.taps) && s.taps >= 1, `${id} の押す回数 ${s.taps}`);
    }
    /* 前の版の id で書いた題（ほったらかしパンの `bread`）は、いまの id に読み替える。中身の物語の題は無くてよい（種類の呼び名） */
    const chs = new Set(STORY.map((c) => m.STORY_ALIAS[c.id] ?? c.id));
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
    ok("wait-left", L(now + 1, now) === "あと1分", "1ミリ秒でも あと1分（あと0分を出さない）");
    ok("wait-left", L(now, now) === null, `締め切りちょうどは出さない（${L(now, now)}）`);
    ok("wait-left", L(now - 1, now) === null, "過ぎたら出さない");
    ok("wait-left", L(null, now) === null, "締め切りが無ければ出さない");
    ok("wait-left", m.nextTick(now + 90_000, now) === 30_000, "次に字が変わるのは分の切れ目");
    ok("wait-left", m.nextTick(now + 120_000, now) === 60_000, "ちょうど分の切れ目なら1分後");
    ok("wait-left", m.nextTick(now, now) === null && m.nextTick(null, now) === null, "過ぎたら待たない");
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
console.log("物語の台本が、サーバーの章の骨組みと仕様の表に合っている");
