/**
 * **対象の名前（都市・都市でしか出ない食材・新しい珍品・お店の料理）を、サーバーの表から島の画面へ写す。**
 * （デイリー・島クエスト・物語の帯が、対象を名前と絵で言うため。決定の記録 0126）
 *
 *   node functions/tools/v4names.mjs            # 写したものを出すだけ
 *   node functions/tools/v4names.mjs --write    # site/components/game/v4/names4.gen.ts に書く
 *   node functions/tools/v4names.mjs --check    # ずれていたら 1 で落ちる
 *
 * 終了コード 0=同じ / 1=ずれている / 2=写せなかった。
 *
 * ## なぜ写すのか
 *
 * 名前の正は、都市と都市の食材と新しい珍品が `functions/src/game/v4/content4.ts`、お店の料理が `quiz.gen.ts`（元は
 * `tools/game/quiz/stock/`）に在る。前は、画面がその名前を要るときだけ口の答えの別々の欄（旅の一覧・持ち物・席）
 * から拾っていて、持っていない料理・まだ行けない街は名前で言えなかった。`quizStock.ts` は正しい項目も入る大きい
 * 在庫なので、島の画面では読まない。だから、**名前と写真の道だけを、機械で1方向に写す**（`v4k.mjs` と同じ形）。
 * ずれたら `site/selftest/gamev4_named_selftest.mjs` の「名前の写し」の足が落ちる。
 */

import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const V4 = join(FUNCTIONS, "src", "game", "v4");
const OUT = process.env.V4NAMES_OUT ||
  join(FUNCTIONS, "..", "site", "components", "game", "v4", "names4.gen.ts");

/** 写せなかった。**何も書かずに落ちる**（§15） */
function nothing(why) {
  console.error(`写せません: ${why}`);
  process.exit(2);
}

/**
 * 値の import を持たない表のファイルを、JS にして読む（字の並びを正規表現で拾わない）。
 * @param {string} file 読む先
 * @return {Record<string, unknown>} 書き出し
 */
function load(file) {
  if (!existsSync(file)) nothing(`${file} が無い`);
  let ts;
  try {
    ts = createRequire(join(FUNCTIONS, "package.json"))("typescript");
  } catch {
    nothing("functions/node_modules に typescript が無い（cd functions && npm ci）");
  }
  const js = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
  }).outputText;
  const mod = {exports: {}};
  new Function("exports", "module", "require", js)(mod.exports, mod, (id) => {
    throw new Error(`型でない import がある: ${id}`);
  });
  return mod.exports;
}

const {CITIES4, CITY_FOODS4, NEW_RARES4} = load(join(V4, "content4.ts"));
const {QUIZ_DISHES4} = load(join(V4, "quiz.gen.ts"));
for (const [name, rows] of Object.entries({CITIES4, CITY_FOODS4, NEW_RARES4, QUIZ_DISHES4})) {
  if (!Array.isArray(rows) || !rows.length || !rows.every((r) => r.id && r.name)) {
    nothing(`${name} が読めない（読む先が違う）`);
  }
}

const line = (id, v) => `  ${JSON.stringify(id)}: ${JSON.stringify(v)},`;
const text = `/* eslint-disable */
/**
 * **手で直さない。** 正本は \`functions/src/game/v4/content4.ts\`（都市・都市でしか出ない食材・新しい珍品）と
 * \`tools/game/quiz/stock/*.json\`（お店の料理）。
 *
 * \`functions/tools/v4names.mjs --write\` が、名前と写真の道だけを写したもの。ずれたら
 * \`site/selftest/gamev4_named_selftest.mjs\` が落ちる。読むのは \`name4.ts\` だけ（画面は \`nameOfKey4\` を呼ぶ）。
 */

/** 都市の名前 */
export const CITY_NAME4: Readonly<Record<string, string>> = {
${CITIES4.map((c) => line(c.id, c.name)).join("\n")}
};

/** 都市でしか出ない食材の名前 */
export const CITY_FOOD_NAME4: Readonly<Record<string, string>> = {
${CITY_FOODS4.map((f) => line(f.id, f.name)).join("\n")}
};

/** 新しい珍品の名前（いまの3つは \`content/game.ts\` の \`RARE_ITEMS\`） */
export const RARE_NAME4: Readonly<Record<string, string>> = {
${NEW_RARES4.map((r) => line(r.id, r.name)).join("\n")}
};

/** お店の料理の名前と写真 */
export const EAT_NAME4: Readonly<Record<string, { name: string; photo: string }>> = {
${QUIZ_DISHES4.map((d) => line(d.id, {name: d.name, photo: d.photo})).join("\n")}
};
`;

if (process.argv.includes("--write")) {
  writeFileSync(OUT, text);
  console.log(`写しました: ${OUT}`);
} else if (process.argv.includes("--check")) {
  const same = existsSync(OUT) && readFileSync(OUT, "utf8") === text;
  console.log(same ? "名前の写しは正本と同じ" : "名前の写しが正本とずれている（v4names.mjs --write を回す）");
  process.exit(same ? 0 : 1);
} else {
  process.stdout.write(text);
}
