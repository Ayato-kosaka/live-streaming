/**
 * **物語の人物の顔と名前が、人物の表1つから引かれているか**の確かめ（Ver.4 の画面の仕様 `docs/island-game-v4-screens.md`
 * VU-10・VU-11・VU-40・VU-41・VU-47）。
 *
 *     node site/selftest/story_face_selftest.mjs
 *     BREAK=face-drop node site/selftest/story_face_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * 前は、台本の人物の表（`v4/story/script.ts` の `NPCS`）にタカシおじさん・シェフおじ・子猫の絵が `null` のまま残り、
 * 絵（`site/public/game/npc/npc-*.webp` と `art.json` の行）が1分後に入っても直されず、会話の顔の枠に「タ」「シ」が出ていた
 * （調査 2026-12-14）。表が2つあって、突き合わせる確かめが無かった。
 *
 * ## 何を見ているか（足は5本）
 *
 *  1. persons  台本の話す人（`NPCS`）は、みな人物の表（`site/public/game/art.json`）の鍵を持ち、表に行と絵のファイルと
 *              顔の切り出し（`face` = [左, 上, 一辺]。元の絵の px）が在り、切り出しが絵の中に収まる。
 *              **顔を待っている人物**（下の `WAITING`）だけは顔の切り出しが無くてよいが、待ちの理由を出し、顔が入ったら待ちから外させる
 *  2. table    人物の表の人物（`npc-*` の行。横向きの `-side` と、島に立つだけの姿 `ISLAND_ONLY` を除く）は、みな台本の話す人に在る
 *              （どちらかに無い人物を落とす）
 *  3. talk     会話の部品（`v4/story/Talk.tsx`）が顔を人物の表から引き（`gameSize(NPCS[who].art)` と `face`）、名前の頭文字や
 *              字で代えない。台本は絵の道を持たない（`art: null`・`/game/npc/` の道が無い）
 *  4. em       台詞の強調の語（`em`）は、どれもその台詞の字の中に在る（強調は1色で、初めて出る固有名詞と場所の名前だけ）
 *  5. had      もう持っていたレシピの一言（VU-47。移行者のほったらかしパン）が「（料理の名前）は、もう作れるね」で、
 *              画面の層（`Layer4.tsx`）が口の `had` をこの一言に替える
 *
 * 台本の TS を**その場で tsc に通して**動かす（写しを置かない）。人物の表は JSON をそのまま読む。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み、狙った足だけが落ちて、ほかの足は通ることを見る。**どの足にも対照がある。**
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { emitFiles } from "./tsout.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const PUB = join(SITE, "public");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const STORY = join(SITE, "components", "game", "v4", "story");

/**
 * **顔を待っている人物**（鍵 → 待っているもの）。ここに在る人物だけ、人物の表の行に顔の切り出し（`face`）が無くてよい（会話の顔は
 * 同じ大きさの枠だけ）。絵の行と絵のファイルは要る。顔が入ったら、この表から外す（外さないと persons の足が落ちる）
 */
const WAITING = {
  "npc-kitten": "子猫（第7話）の顔の切り出しが無い（目録 art.json の npc-kitten に face が要る。絵と行は入った）",
};
/**
 * **島に立つだけの姿**（鍵 → 何か）。人物の表（`npc-*`）に行が在るが、話す人ではない（会話の顔は別の鍵）。
 * 台本の話す人と突き合わせる table の足から除く
 */
const ISLAND_ONLY = {
  "npc-kittens": "子猫2匹の島の立ち姿（第7話の料理通りの奥の店の前。会話の顔は npc-kitten）",
};

const SRC = {
  "script.ts": readFileSync(join(STORY, "script.ts"), "utf8"),
  "Talk.tsx": readFileSync(join(STORY, "Talk.tsx"), "utf8"),
  "Layer4.tsx": readFileSync(join(STORY, "Layer4.tsx"), "utf8"),
};
const ART = JSON.parse(readFileSync(join(PUB, "game", "art.json"), "utf8"));

/**
 * 守りを1つずつ外す写し。[名前, 落ちるはずの足（1つか、いっしょに落ちるのが正しい足の並び）, 何を, 書き換え（字の置き換えか、
 * 表を直す関数）]
 */
const CONTROLS = [
  /* 台本のシェフおじの絵を、表に無い鍵に向ける */
  /* （表のシェフおじも、台本から引かれなくなるので table も落ちるのが正しい） */
  ["key-miss", ["persons", "table"], "script.ts", ['chef: { name: "シェフおじ", art: "npc-chef"', 'chef: { name: "シェフおじ", art: "npc-chef-front"']],
  /* 人物の表から、タカシおじさんの顔の切り出しを消す */
  ["face-drop", "persons", "art", (a) => delete a["npc-takashi"].face],
  /* フレッドの顔の切り出しを、絵の外へずらす */
  ["face-out", "persons", "art", (a) => (a["npc-fred"].face = [150, 0, 175])],
  /* 子猫の顔が届いたのに、待ちの表に残っている */
  ["wait-stale", "persons", "art", (a) => (a["npc-kitten"] = { ...a["npc-chef"] })],
  /* 人物の表に、台本の話す人でない人物が居る */
  ["table-extra", "table", "art", (a) => (a["npc-olga"] = { ...a["npc-chef"] })],
  /* 会話の顔を、名前の頭文字の札に戻す */
  ["talk-initial", "talk", "Talk.tsx", ['if (!f) return <span className="st4-face is-wait"', 'if (!f) return <span className="st4-face is-wait">{NPCS[who].name.slice(0, 1)}</span>; if (!f) return <span className="st4-face is-wait"']],
  /* 台本に絵の道を戻す（表の鍵でなくなるので persons、表の案内鳥が引かれなくなるので table も落ちるのが正しい） */
  ["talk-path", ["persons", "table", "talk"], "script.ts", ['bird: { name: "案内鳥", art: "npc-guide"', 'bird: { name: "案内鳥", art: "/tip/bird-s.webp"']],
  /* 強調の語が台詞に無い */
  ["em-miss", "em", "script.ts", ['em: ["ジョージア"]', 'em: ["グルジア"]']],
  /* もう持っていたレシピにも「開きました」と言う */
  ["had-layer", "had", "Layer4.tsx", ["const line = got?.had ? hadLine(got.had) : doneLine(got);", "const line = doneLine(got);"]],
];

const LEGS = ["persons", "table", "talk", "em", "had"];

/** 写しを組む（字の置き換えは1か所のはず） */
function variant(ctl) {
  const src = { ...SRC };
  const art = structuredClone(ART);
  if (ctl) {
    const [name, , what, how] = ctl;
    if (what === "art") how(art);
    else {
      const n = src[what].split(how[0]).length - 1;
      if (n !== 1) throw new Error(`対照 ${name}: 書き換える字が ${n} か所（1か所のはず）`);
      src[what] = src[what].replace(how[0], how[1]);
    }
  }
  return { src, art };
}

const built = new Map();
/** 台本の写しを tsc に通して読む */
async function script(src) {
  if (built.has(src)) return built.get(src);
  const dir = mkdtempSync(join(tmpdir(), "sface-"));
  writeFileSync(join(dir, "script.ts"), src.replace('from "../say4"', 'from "./say4.js"'));
  /* 台本が読むのは、頼みの文の表（`say4.ts`）と、それが読む用語の表（`terms4.ts`） */
  writeFileSync(join(dir, "say4.ts"), readFileSync(join(STORY, "..", "say4.ts"), "utf8").replace('from "./terms4"', 'from "./terms4.js"'));
  writeFileSync(join(dir, "terms4.ts"), readFileSync(join(STORY, "..", "terms4.ts"), "utf8"));
  const files = [join(dir, "terms4.ts"), join(dir, "say4.ts"), join(dir, "script.ts")];
  /* 型の文句で止まるのは素の回だけ。対照は同じ写しを1か所壊しただけなので、書き出しだけをする（`tsout.mjs`） */
  if (built.size) emitFiles(files);
  else execFileSync(TSC, ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--strict", "--outDir", dir, ...files], { stdio: "inherit" });
  const m = await import(pathToFileURL(join(dir, "script.js")).href);
  built.set(src, m);
  return m;
}

/** 字からコメントを除く */
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");

/** 台本の台詞をみな集める（手順の会話・一言・思い出の場面の前の一言・あいさつ） */
function allLines(m) {
  const out = [];
  for (const [id, s] of Object.entries(m.STEPS)) {
    if (s.kind === "talk") for (const l of s.lines) out.push([id, l]);
    if (s.lead) out.push([id, s.lead]);
    if (s.by) for (const l of Object.values(s.by)) if (l && typeof l === "object") out.push([id, l]);
    if (s.kind === "memory" && s.memory.lead) out.push([id, s.memory.lead]);
  }
  for (const l of m.GREET) out.push(["GREET", l]);
  return out;
}

async function check({ src, art }) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  let n = 0;
  const ok = (leg, cond, what) => {
    n++;
    if (!cond) bad[leg].push(what);
  };
  const m = await script(src["script.ts"]);
  const keys = new Set();

  /* 1. persons */
  for (const [who, p] of Object.entries(m.NPCS)) {
    keys.add(p.art);
    ok("persons", typeof p.art === "string" && /^npc-[a-z]+$/.test(p.art), `${who} の鍵が人物の表の鍵でない（${p.art}）`);
    const row = art[p.art];
    ok("persons", !!row, `${who}（${p.art}）が人物の表に無い`);
    if (!row) continue;
    ok("persons", !!row.src && existsSync(join(PUB, row.src.replace(/^\//, ""))), `${p.art} の絵のファイルが無い（${row.src}）`);
    if (Object.hasOwn(WAITING, p.art)) {
      ok("persons", !row.face, `${p.art} の顔の切り出しが人物の表に入った。待ちの表（WAITING）から外す`);
      continue;
    }
    const f = row.face;
    ok("persons", Array.isArray(f) && f.length === 3 && f.every(Number.isFinite) && f[2] > 0, `${p.art} に顔の切り出し（face）が無い`);
    if (!Array.isArray(f) || f.length !== 3) continue;
    const [x, y, s] = f;
    const inside = x >= -0.05 * row.w && y >= -0.05 * row.h && x + s <= 1.05 * row.w && y + s <= row.h && s >= 0.3 * Math.min(row.w, row.h);
    ok("persons", inside, `${p.art} の顔の切り出し [${f}] が絵（${row.w}×${row.h}）の中に収まらない`);
  }

  /* 2. table */
  const people = Object.keys(art).filter((k) => /^npc-[a-z]+$/.test(k) && !Object.hasOwn(ISLAND_ONLY, k));
  for (const k of Object.keys(ISLAND_ONLY)) ok("table", !!art[k]?.src && !keys.has(k), `島に立つだけの姿 ${k} が人物の表に無いか、話す人の鍵になった（ISLAND_ONLY から外す）`);
  for (const k of people) ok("table", keys.has(k), `人物の表の ${k} が、台本の話す人に居ない`);
  ok("table", people.length > 0, "人物の表に人物が1人も居ない");

  /* 3. talk */
  {
    const t = strip(src["Talk.tsx"]);
    ok("talk", /gameSize\(NPCS\[who\]\.art\)/.test(t) && /\.face\b/.test(t), "会話の顔を人物の表から引いていない");
    ok("talk", !/name\.slice\(0,\s*1\)|name\[0\]|name\.charAt\(0\)/.test(t), "会話の顔を名前の頭文字で代えている");
    const sc = strip(src["script.ts"]);
    ok("talk", !/art:\s*null/.test(sc) && !/["']\/(game\/npc|tip)\//.test(sc.slice(sc.indexOf("export const NPCS"), sc.indexOf("export type ChapterScript"))),
      "台本の人物の表に、絵の道か null が残っている（顔は人物の表1つから引く）");
  }

  /* 4. em */
  for (const [id, l] of allLines(m)) {
    for (const w of l.em ?? []) ok("em", typeof w === "string" && w.length > 0 && l.text.includes(w), `${id} の強調の語「${w}」が台詞に無い`);
    ok("em", (l.em ?? []).length <= 3, `${id} の強調が多すぎる（${(l.em ?? []).join("・")}）`);
  }

  /* 5. had */
  {
    ok("had", m.hadLine("hottarakashi-bread") === "ほったらかしパンは、もう作れるね", `パンの一言が「${m.hadLine("hottarakashi-bread")}」`);
    ok("had", m.hadLine("assassins-pasta") === "暗殺者のパスタは、もう作れるね", "パスタの一言が違う");
    const l = strip(src["Layer4.tsx"]);
    ok("had", /got\?\.had \? hadLine\(got\.had\) : doneLine\(got\)/.test(l), "画面の層が、口の had を「もう作れるね」に替えていない");
  }
  return { bad, n };
}

function show(bad) {
  for (const leg of LEGS) {
    if (!bad[leg].length) console.log(`ok  ${leg}`);
    else for (const w of bad[leg]) console.log(`✕  ${leg}: ${w}`);
  }
}

const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only);
  if (!ctl) throw new Error(`対照 ${only} が無い`);
  const { bad } = await check(variant(ctl));
  show(bad);
  process.exit(LEGS.some((l) => bad[l].length) ? 1 : 0);
}

const clean = await check(variant(null));
console.log("# 物語の人物の顔と名前（人物の表1つ。VU-10・VU-11・VU-40・VU-41・VU-47）");
show(clean.bad);
for (const [k, why] of Object.entries(WAITING)) console.log(`待ち ${k}: ${why}`);
let fail = LEGS.some((l) => clean.bad[l].length);
console.log(`\n確かめ ${clean.n} 件`);
for (const ctl of CONTROLS) {
  const { bad } = await check(variant(ctl));
  const red = LEGS.filter((l) => bad[l].length);
  const want = [ctl[1]].flat();
  const hit = red.length === want.length && want.every((l) => red.includes(l));
  console.log(`${hit ? "ok " : "✕ "} BREAK=${ctl[0]} → 赤 ${red.join("・") || "なし"}（狙い ${want.join("・")}）`);
  if (!hit) fail = true;
}
const legsWithControl = new Set(CONTROLS.filter((c) => !Array.isArray(c[1])).map((c) => c[1]));
for (const l of LEGS) {
  if (!legsWithControl.has(l)) {
    console.log(`✕  対照の無い足: ${l}`);
    fail = true;
  }
}
console.log(fail ? "\n落ちた" : `\n通った（足 ${LEGS.length}・対照 ${CONTROLS.length}）`);
process.exit(fail ? 1 : 0);
