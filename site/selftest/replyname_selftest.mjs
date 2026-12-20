/**
 * **付箋の返信が、名義どおりの名前（あやと／あやと島案内鳥）で画面に出るか。**
 *
 *     node site/selftest/replyname_selftest.mjs
 *     # 0=通った / 1=壊れていた / 2=数えるものが無い・対照が外れた
 *
 * ## なぜ要るか（決定の記録 0104）
 *
 * 運営が毎日の付箋の見回りで返した返信は「あやと島案内鳥」の名で出す。口は名義を `replyAs: "guide"` で返し、
 * **欄が無ければあやと**（`functions/selftest/sticky_guide_selftest.mjs` が口の側を見る）。画面の側の壊れかたは2つ:
 *
 * | 壊れかた | 起きること |
 * | --- | --- |
 * | 名前を決める1か所（`lib/replyName.ts`）が名義を見ない | 案内鳥の返信が「あやと」の名で出る／既存の返信が案内鳥になる |
 * | 返信を出す面が名前の字を直に書く | その面だけ、案内鳥の返信が「あやと」の名で出る |
 *
 * ## 見ているもの
 *
 *  1. `replyName()` が、名義 `guide` で「あやと島案内鳥」、名義なし・知らない字で「あやと」を返す。
 *     どちらの名前にも `Claude` が入らない（視聴者さんに見せる名前。`docs/island-standards.md` §17）
 *  2. **返信を出す面**（`site/components` と `site/app` の tsx のうち、口の付箋の型 `Sticky` を読み、`.reply` を描くもの）が
 *     ぜんぶ `replyName(` を通し、返信の名札に「あやと」の字を直に書いていない。**面は歩いて集める**（名簿にしない。
 *     返信を出す面を足した日に、通し忘れがここで赤くなる）
 *
 * ## 対照
 *
 * 本物を見る前に、名義を見ない写しの `replyName` と、名札に字を直に書いた写しの面で判定を当て、
 * **それぞれの足だけが**落ちることを見る。外れたら 2 で止まる（`docs/island-standards.md` §15）。
 */
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");

/** 名前を決める1か所を読み込む */
function loadHelper(src) {
  const code = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  new Function("exports", "require", "module", code)(mod.exports, require, mod);
  return mod.exports;
}

/**
 * 1 の足。返すのは落ちた理由の配列（空なら通った）
 * @param {string} src `lib/replyName.ts` の字
 */
function judgeHelper(src) {
  const out = [];
  const { replyName } = loadHelper(src);
  if (typeof replyName !== "function") return ["replyName が取れない"];
  const cases = [
    [{ replyAs: "guide" }, "あやと島案内鳥"],
    [{}, "あやと"],
    [{ replyAs: null }, "あやと"],
    [{ replyAs: "claude" }, "あやと"],
  ];
  for (const [n, want] of cases) {
    const got = replyName(n);
    if (got !== want) out.push(`${JSON.stringify(n)} → ${got}（${want} のはず）`);
    if (/claude/i.test(String(got))) out.push(`名前に Claude が入っている: ${got}`);
  }
  return out;
}

/** 返信の名札に名前の字を直に書いた形（`<i>あやと</i>`・`<b>あやとから</b>` など） */
const LITERAL = /<(i|b|em|strong|span)[^>]*>\s*あやと(から)?\s*<\/\1>/;

/**
 * 2 の足。1枚の面を見て、落ちた理由を返す
 * @param {string} src 面の字
 */
function judgeFace(src) {
  const out = [];
  if (!/import\s*\{[^}]*\breplyName\b[^}]*\}\s*from\s*"@\/lib\/replyName"/.test(src)) out.push("replyName を読み込んでいない");
  if (!/replyName\(/.test(src)) out.push("replyName( を通していない");
  /* 見るのは**返信の塊**（`.reply &&` から先の数行）だけ。運営者が立てた付箋の札（`n.byOwner && …あやとから`）は
     返信ではなく、あやとが立てた1枚なので、あやとの名のままでよい */
  for (const m of src.matchAll(/\.reply\s*&&/g)) {
    const block = src.slice(m.index, m.index + 600);
    if (LITERAL.test(block)) out.push(`名札に字を直に書いている: ${block.match(LITERAL)[0]}`);
  }
  return out;
}

/** 返信を出す面か: 口の付箋の型を読み、`.reply` を JSX で描く */
const isFace = (src) =>
  /from\s*"@\/lib\/api"/.test(src) && /\bSticky\b/.test(src) && /\.reply\s*&&/.test(src);

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (p.endsWith(".tsx")) acc.push(p);
  }
  return acc;
}

let bad = 0;
const fail = (m) => {
  bad += 1;
  console.log(`  NG   ${m}`);
};

/* ---- 対照（本物を見る前に） ---- */
const HELPER = readFileSync(join(SITE, "lib", "replyName.ts"), "utf8");
const faces = [...walk(join(SITE, "components")), ...walk(join(SITE, "app"))]
  .map((p) => [p, readFileSync(p, "utf8")])
  .filter(([, s]) => isFace(s));
if (faces.length < 3) {
  console.error(`数えるものが無い: 返信を出す面が ${faces.length} 枚（付箋の板・じぶんの付箋・机の3枚はあるはず）`);
  process.exit(2);
}
{
  const blind = HELPER.replace(/return n\.replyAs === REPLY_AS_GUIDE \?[^;]*;/, "return REPLY_NAMES.ayato;");
  const allGuide = HELPER.replace(/return n\.replyAs === REPLY_AS_GUIDE \?[^;]*;/, "return REPLY_NAMES.guide;");
  const [p0, s0] = faces.find(([p]) => p.endsWith("Notes.tsx")) ?? [];
  const literal = s0 ? s0.replace("<i>{replyName(n)}</i>", "<i>あやと</i>") : "";
  const drills = [
    ["名義を見ない replyName（いつもあやと）は 1 で落ちる", blind !== HELPER && judgeHelper(blind).length > 0],
    ["いつも案内鳥の replyName は 1 で落ちる", allGuide !== HELPER && judgeHelper(allGuide).length > 0],
    ["名札に字を直に書いた付箋の板は 2 で落ちる", !!p0 && literal !== s0 && judgeFace(literal).some((m) => m.startsWith("名札"))],
    ["replyName を外した面は 2 で落ちる", judgeFace("const x = n.reply && <i>あやと</i>;").length >= 2],
  ];
  for (const [name, good] of drills) {
    if (!good) {
      console.error(`対照が外れた: ${name}`);
      process.exit(2);
    }
    console.log(`  ok   対照: ${name}`);
  }
}

/* ---- 1. 名前を決める1か所 ---- */
console.log("\n## 1. replyName が名義どおりの名前を返す");
{
  const why = judgeHelper(HELPER);
  if (why.length) why.forEach((w) => fail(`lib/replyName.ts: ${w}`));
  else console.log("  ok   guide → あやと島案内鳥 / 名義なし・知らない字 → あやと");
}

/* ---- 2. 返信を出す面 ---- */
console.log(`\n## 2. 返信を出す面（${faces.length} 枚）がぜんぶ replyName を通す`);
for (const [p, s] of faces) {
  const why = judgeFace(s);
  const rel = relative(SITE, p);
  if (why.length) why.forEach((w) => fail(`${rel}: ${w}`));
  else console.log(`  ok   ${rel}`);
}

if (bad) {
  console.error(`\n${bad} 件、通っていない`);
  process.exit(1);
}
console.log("\nぜんぶ通った");
