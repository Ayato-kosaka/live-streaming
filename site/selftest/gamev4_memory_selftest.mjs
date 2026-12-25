/**
 * 物語の**思い出の場面の画の出所**（物語の仕様 `docs/island-game-v4-story.md` VS-4・`docs/island-misses.md` #384 ⑦
 * 「思い出の場面の動画の画が出ていない」）の確かめ。台本（`site/components/game/v4/story/script.ts` の `memory:` の手順）・
 * 画の並び（`memoryArt.ts` の `memoryArts`）・画面（`MemoryCard.tsx`）が、どの場面でも画を出せる形に揃っているかを見る。
 *
 *     node site/selftest/gamev4_memory_selftest.mjs
 *     BREAK=bad-video node site/selftest/gamev4_memory_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は3本）
 *
 *  1. every  思い出の場面の全部（台本の `memory:` の手順。数は台本から数え、ここに書かない）で、画の並びの最初が
 *            本物の画（島のカードの写真・配信の画面の1枚 `photo` か、その配信の YouTube の画 `i.ytimg.com/vi/<id>/hqdefault.jpg`）
 *            で、最後がいつも題の絵。YouTube の画は、動画の id が 11字の形で、台本の `video` と同じ動画を指す
 *  2. title  題の絵に要る字（配信の題・日付）が、どの場面にもある（画が読めないときに枠が空にならない）
 *  3. card   画面が並びを前から試す: `memoryArts` を読み、読めない画（`onError`）と、画の無い動画の小さな印の画
 *            （横が `THUMB_MIN_W` 未満）を次へ送り、題の絵で `m.title` を描く
 *
 * 台本と画の並びは**その場で tsc に通して**読む（`story_photo_selftest.mjs` と同じ手。写しを置かない）。画面は字だけを見る。
 * 画が本当に YouTube から読めるかは、この箱から確かめられない（撮った画面の画で目で見る）。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * `CONTROLS` は守りを1つずつ外した写しで回し、狙った足だけが落ちてほかの足は通ることを見る。`BREAK=<名前>` を渡すと、
 * その写しだけで回して終了コード 1 を返す。**どの足にも対照がある。**
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const STORY_DIR = join(SITE, "components", "game", "v4", "story");
const LEGS = ["every", "title", "card"];

/* ======================================================= 読む */

/**
 * 台本と画の並びを、その場で tsc に通して読む（`memoryArt.ts` は台本の型だけを読む）。
 * @param {(src: string) => string} edit 画の並びの字を書き換える（対照）
 * @return {Promise<{script: object, art: object}>} export
 */
async function compile(edit = (x) => x) {
  const dir = mkdtempSync(join(tmpdir(), "story-memory-"));
  writeFileSync(join(dir, "script.ts"), readFileSync(join(STORY_DIR, "script.ts"), "utf8").replace('from "../say4"', 'from "./say4.js"'));
  /* 台本が読むのは、頼みの文の表（`say4.ts`）と、それが読む用語の表（`terms4.ts`） */
  writeFileSync(join(dir, "say4.ts"), readFileSync(join(STORY_DIR, "..", "say4.ts"), "utf8").replace('from "./terms4"', 'from "./terms4.js"'));
  writeFileSync(join(dir, "terms4.ts"), readFileSync(join(STORY_DIR, "..", "terms4.ts"), "utf8"));
  writeFileSync(join(dir, "memoryArt.ts"), edit(readFileSync(join(STORY_DIR, "memoryArt.ts"), "utf8")));
  execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dir, join(dir, "say4.ts"), join(dir, "script.ts"), join(dir, "memoryArt.ts")],
    { stdio: "inherit" },
  );
  return {
    script: await import(pathToFileURL(join(dir, "script.js")).href),
    art: await import(pathToFileURL(join(dir, "memoryArt.js")).href),
  };
}

const REAL = await compile();
const CARD = readFileSync(join(STORY_DIR, "MemoryCard.tsx"), "utf8");

/* ======================================================= 足 */

/**
 * 足を全部回す。
 * @param {{steps: object, art: object, card: string}} w 写し
 * @return {Record<string, string[]>} 足ごとの落ちた理由
 */
function check(w) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, why) => {
    if (!cond) bad[leg].push(why);
  };
  const scenes = Object.entries(w.steps).filter(([id, s]) => id.startsWith("memory:") && s.kind === "memory");
  ok("every", scenes.length > 0, "台本に思い出の場面が1つも無い");

  /* 1. every */
  for (const [id, s] of scenes) {
    const m = s.memory;
    const arts = w.art.memoryArts(m);
    const first = arts[0];
    const thumb = `https://i.ytimg.com/vi/${m.video}/hqdefault.jpg`;
    const real = first && ((first.kind === "photo" && typeof m.photo === "string" && first.src === m.photo) ||
      (first.kind === "thumb" && first.src === thumb && /^[A-Za-z0-9_-]{11}$/.test(m.video)));
    ok("every", real, `${id}: 画の並びの最初が本物の画でない（${JSON.stringify(first)}）`);
    ok("every", arts.at(-1)?.kind === "title", `${id}: 画の並びの最後が題の絵でない`);
    const t = arts.find((a) => a.kind === "thumb");
    ok("every", !t || t.src === thumb, `${id}: YouTube の画が台本の動画を指さない（${t?.src}）`);
  }

  /* 2. title */
  for (const [id, s] of scenes) {
    const m = s.memory;
    ok("title", typeof m.title === "string" && m.title.trim().length > 0, `${id}: 題の絵に描く配信の題が無い`);
    ok("title", /^\d{4}-\d{2}-\d{2}$/.test(m.date ?? ""), `${id}: 題の絵に描く日付が無い`);
  }

  /* 3. card */
  ok("card", /import \{[^}]*\bmemoryArts\b[^}]*\} from "\.\/memoryArt"/.test(w.card), "画面が画の並び（memoryArts）を読まない");
  ok("card", (w.card.match(/onError=\{next\}/g) ?? []).length >= 2, "読めない画を次の画へ送らない（onError）");
  ok("card", /naturalWidth\s*<\s*THUMB_MIN_W/.test(w.card), "画の無い動画の小さな印の画を、読めなかったと見なさない");
  ok("card", /art\.kind === "thumb"/.test(w.card) && /\{m\.title\}/.test(w.card), "YouTube の画か、題の絵（m.title）を描かない");
  return bad;
}

/* ======================================================= 対照 */

const clone = (o) => JSON.parse(JSON.stringify(o));
const swap = (text, from, to, name) => {
  if (!text.includes(from)) throw new Error(`対照 ${name} の置き換え元が無い（見張りが古い）`);
  return text.split(from).join(to);
};

/** [名前, 狙う足, 写しを作る] */
const CONTROLS = [
  /* 第2話の動画の id を壊す（写真も無い場面は、題の絵しか出せない） */
  ["bad-video", "every", async () => {
    const steps = clone(REAL.script.STEPS);
    steps["memory:c2"].memory.video = "x";
    delete steps["memory:c2"].memory.photo;
    return { steps, art: REAL.art, card: CARD };
  }],
  /* 画の並びから題の絵を外す（YouTube の画が読めないと枠が空になる） */
  ["no-title", "every", async () => {
    const c = await compile((src) => swap(src, "  out.push({ kind: \"title\" });\n", "", "no-title"));
    return { steps: REAL.script.STEPS, art: c.art, card: CARD };
  }],
  /* 第5話の題を空にする */
  ["empty-title", "title", async () => {
    const steps = clone(REAL.script.STEPS);
    steps["memory:c5g"].memory.title = "";
    return { steps, art: REAL.art, card: CARD };
  }],
  /* 読めない YouTube の画を次へ送らない */
  ["no-fallback", "card", async () => ({ steps: REAL.script.STEPS, art: REAL.art, card: swap(CARD, "                  onError={next}\n", "", "no-fallback") })],
];

/* ======================================================= 回す */

const fails = (bad) => LEGS.filter((l) => bad[l].length);

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find(([n]) => n === only);
  if (!c) {
    console.error(`知らない BREAK: ${only}`);
    process.exit(2);
  }
  const bad = check(await c[2]());
  for (const l of LEGS) for (const why of bad[l]) console.log(`NG ${l}: ${why}`);
  process.exit(fails(bad).length ? 1 : 0);
}

let failed = 0;
const base = check({ steps: REAL.script.STEPS, art: REAL.art, card: CARD });
for (const l of LEGS) {
  if (base[l].length) {
    failed++;
    for (const why of base[l]) console.log(`NG ${l}: ${why}`);
  } else console.log(`ok ${l}`);
}
const n = Object.keys(REAL.script.STEPS).filter((k) => k.startsWith("memory:")).length;
console.log(`   思い出の場面 ${n} 場面（写真 ${Object.values(REAL.script.STEPS).filter((s) => s.kind === "memory" && s.memory.photo).length}・YouTube の画で始まる ${Object.values(REAL.script.STEPS).filter((s) => s.kind === "memory" && !s.memory.photo).length}）`);

for (const [name, leg, make] of CONTROLS) {
  const got = fails(check(await make()));
  const good = got.length === 1 && got[0] === leg;
  if (!good) failed++;
  console.log(`${good ? "ok" : "NG"} 対照 ${name}: 落ちた足 ${got.join("・") || "なし"}（狙い ${leg}）`);
}
const covered = LEGS.filter((l) => CONTROLS.some(([, leg]) => leg === l));
if (covered.length !== LEGS.length) {
  failed++;
  console.log(`NG 対照の無い足: ${LEGS.filter((l) => !covered.includes(l)).join("・")}`);
}
console.log(failed ? `\n落ちた ${failed}` : "\nぜんぶ通った（0）");
process.exit(failed ? 1 : 0);
