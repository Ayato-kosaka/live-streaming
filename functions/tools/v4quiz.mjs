/**
 * **美食家のクイズの在庫（問題・正しい項目・誤りの項目・出所）を、島の画面の写し
 * `site/components/game/v4/quizStock.ts` から Functions へ写す。**（島のくらし Ver.4 の段6。#1767）
 *
 *   node functions/tools/v4quiz.mjs            # 写したものを出すだけ
 *   node functions/tools/v4quiz.mjs --write    # src/game/v4/quiz.gen.ts に書く
 *   node functions/tools/v4quiz.mjs --check    # ずれていたら 1 で落ちる
 *
 * 終了コード 0=同じ / 1=ずれている / 2=写せなかった。
 *
 * ## なぜ写すのか
 *
 * 在庫の正本は `tools/game/quiz/stock/<料理>.json`（1品1ファイル。出所の引用つき）で、
 * `tools/game/quiz/quiz_stock.py bake` が `quizStock.ts` を焼く（引用は落とし、ファイル・行・節・video_id・時刻だけ）。
 * 答えはサーバーが判定する（V-C05-11）ので、**正しい項目をサーバーが持つ**必要がある。Functions は配るときに
 * `functions/` しか上がらないので `site/` を `import` できない。かといって手で写すと、在庫を直した日に片方だけ古くなる。
 * だから `k.gen.ts`（`v4k.mjs`）・`rules.gen.ts`（`gamerules.mjs`）と同じく、**機械で1方向に写す。**
 *
 * - 写すのは `QUIZ_DISHES`（店と料理）と `QUIZ_STOCK`（問題）の値だけで、1つも組み直さない
 * - 読むときは TypeScript の変換（`typescript` の `transpileModule`）で JS にしてから値を取る。
 *   字の並びを正規表現で拾わない（焼き方が変わった日に、黙って「0件」の写しになる）
 * - ずれたら `functions/selftest/game_v4_gourmet_selftest.mjs` の「在庫の写し」の足が落ちる
 *
 * **島の画面の側の決まり**: 確かめ台（`/me/game-v4`）の部品は `quizStock.ts` を読まない（正しい項目を端末に
 * 配らない）。試作の台（`/me/game-proto`）だけが読む。
 */

import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const REPO = join(FUNCTIONS, "..");
const SRC = process.env.V4QUIZ_SRC ||
  join(REPO, "site", "components", "game", "v4", "quizStock.ts");
const OUT = process.env.V4QUIZ_OUT ||
  join(FUNCTIONS, "src", "game", "v4", "quiz.gen.ts");

/** 写せなかった。**何も書かずに落ちる**（§15） */
function nothing(why) {
  console.error(`写せません: ${why}`);
  process.exit(2);
}

/**
 * `quizStock.ts` を JS にして、値を読む。
 * @param {string} file 読む先
 * @return {Promise<{dishes: object[], stock: object[]}>} 値
 */
export async function readStock(file = SRC) {
  if (!existsSync(file)) nothing(`${file} が無い`);
  const require = createRequire(join(FUNCTIONS, "package.json"));
  let ts;
  try {
    ts = require("typescript");
  } catch {
    nothing("functions/node_modules に typescript が無い（cd functions && npm ci）");
  }
  const src = readFileSync(file, "utf8");
  /* 型だけの import しか持たない約束（焼いた頭の注）。値の import があると、写した先で解決できない */
  const valueImports = src.split("\n")
    .filter((l) => /^\s*import\s/.test(l) && !/^\s*import\s+type\s/.test(l));
  if (valueImports.length) nothing(`型でない import がある: ${valueImports[0]}`);
  const js = ts.transpileModule(src, {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
  }).outputText;
  const mod = {exports: {}};
  new Function("exports", "module", "require", js)(mod.exports, mod, () => {
    throw new Error("型でない import");
  });
  const {QUIZ_DISHES: dishes, QUIZ_STOCK: stock} = mod.exports;
  if (!Array.isArray(dishes) || !Array.isArray(stock)) {
    nothing("QUIZ_DISHES / QUIZ_STOCK が配列でない（読む先が違う）");
  }
  /* 中身が空のまま写さない（読み方が外れると「在庫が0件」の写しが静かに通る） */
  if (!dishes.length || stock.length < dishes.length) {
    nothing(`在庫が少なすぎる（料理 ${dishes.length}・問題 ${stock.length}）`);
  }
  return {dishes, stock};
}

/**
 * 写しの字を作る。
 * @param {{dishes: object[], stock: object[]}} v 値
 * @return {string} `quiz.gen.ts` の中身
 */
export function render({dishes, stock}) {
  return `/* eslint-disable */
/**
 * **手で直さない。正本は tools/game/quiz/stock/*.json**（美食家のクイズの在庫。料理 ${dishes.length} 品・問題 ${stock.length} 問）
 *
 * \`functions/tools/v4quiz.mjs --write\` が、島の画面の写し \`site/components/game/v4/quizStock.ts\`
 * （\`tools/game/quiz/quiz_stock.py bake\` が焼いたもの）の値を1つも変えずに写したもの。
 * ずれたら \`functions/selftest/game_v4_gourmet_selftest.mjs\` が落ちる。
 * 問題を直すときは正本を直して焼き直し、ここも写し直す（ここを直しても次の写しで消える）。
 *
 * **正しい項目（\`right\`）は、サーバーだけが持つ。** 画面に返すのは問いと選択肢の字だけ（\`gourmet.ts\`）。
 */

/** 出所1つ（議事録・事実・島の中身のファイルと行・節。配信の video_id と時刻） */
export type QuizSource4 = {file: string; line: number; sec: string; v?: string; t?: number};

/** 在庫の問題1つ（V-C05-6）。A は料理そのもの、B はその料理を食べた配信（V-C05-2） */
export type QuizQ4 = {
  id: string;
  dish: string;
  kind: "A" | "B";
  q: string;
  right: readonly string[];
  wrong: readonly string[];
  hint: string;
  src: readonly QuizSource4[];
};

/** 店と料理（V-C04-1。配信の日付と video_id・絵・料理の紹介・その配信の思い出の1行） */
export type QuizDish4 = {
  id: string;
  name: string;
  shop: string;
  city: string;
  date: string;
  v: string;
  photo: string;
  card: boolean;
  intro: string;
  memory: string;
};

export const QUIZ_DISHES4: readonly QuizDish4[] = ${JSON.stringify(dishes, null, 1)};

export const QUIZ_STOCK4: readonly QuizQ4[] = ${JSON.stringify(stock, null, 1)};
`;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const v = await readStock();
  const text = render(v);
  const cur = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
  if (process.argv.includes("--check")) {
    if (cur !== text) {
      console.error(`ずれています: ${OUT} を node functions/tools/v4quiz.mjs --write で写し直してください`);
      process.exit(1);
    }
    console.log(`同じです（料理 ${v.dishes.length} 品・問題 ${v.stock.length} 問）`);
    process.exit(0);
  }
  if (process.argv.includes("--write")) {
    writeFileSync(OUT, text);
    console.log(`書きました: ${OUT}（料理 ${v.dishes.length} 品・問題 ${v.stock.length} 問）`);
    process.exit(0);
  }
  process.stdout.write(text);
}
