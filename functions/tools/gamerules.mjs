/**
 * **島のくらし（ゲーム）の決まりの表を、`site/content/game.ts` から写す。**
 *
 *   node functions/tools/gamerules.mjs            # 写したものを出すだけ
 *   node functions/tools/gamerules.mjs --write    # src/game/rules.gen.ts に書く
 *   node functions/tools/gamerules.mjs --check    # ずれていたら 1 で落ちる
 *
 * 終了コード 0=同じ / 1=ずれている / 2=写せなかった。
 *
 * ## なぜ写すのか（`functions` から島の表をそのまま読めない）
 *
 * 数と計算の正本は `site/content/game.ts` の1つ（`docs/island-game.md` M-20・
 * 決定の記録 0055 決定7）。Functions は**配るときに `functions/` しか上がらない**ので、
 * `site/` を `import` できない。かといって口に数を書き写すと、
 * 1つ直して2つ忘れる（画面・口・試算の3か所）。
 *
 * だから**機械で写す。** 写しは1方向（島 → Functions）で、`functions/tools/shutthemes.mjs`
 * と同じ形。ずれたら `functions/selftest/gamerules_selftest.mjs` が落ちる。
 *
 * ## 1文字も変えずに写す
 *
 * `game.ts` は「import しない・消せる型だけ・乱数を持たない」を約束している（冒頭の注）。
 * だから**中身はそのまま**で、頭に「手で直さない」の注と `eslint-disable` を足すだけ。
 * 計算の規則をこちらで組み直さない——組み直すと、島の表の決まりが変わった日に
 * ここだけ古い規則で動く。
 *
 * **約束が破れていたら（`import` がある）、1文字も書かずに 2 で落ちる。**
 * 写した先で `import` が解決できず、配る前の型検査で初めて気づく形にしない。
 */

import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const REPO = join(FUNCTIONS, "..");
const SRC_FILE = join(REPO, "site", "content", "game.ts");
const OUT_FILE = join(FUNCTIONS, "src", "game", "rules.gen.ts");

/** 写せなかった。**何も書かずに落ちる**（§15）。 */
function nothing(why) {
  console.error(`写せません: ${why}`);
  process.exit(2);
}

if (!existsSync(SRC_FILE)) nothing(`${SRC_FILE} が無い`);
const src = readFileSync(SRC_FILE, "utf8");

/* **中身が空・表が無い**まま写さない。読み方が外れたときに、
   「決まりが0件」の写しが静かに通る（§15）。 */
if (!/export const GAME_RECIPES\b/.test(src) || !/export const SKIP\b/.test(src)) {
  nothing("game.ts に GAME_RECIPES / SKIP が見当たらない（読む先が違う）");
}

/* **import しない約束**（game.ts 冒頭）。行の頭の `import` / `export … from` を探す。
   注の中の字（「import しない」）には当たらないよう、行の頭だけを見る。 */
const imports = src
  .split("\n")
  .map((l, i) => [i + 1, l])
  .filter(([, l]) => /^\s*import\s/.test(l) || /^\s*export\s[^;]*\sfrom\s/.test(l));
if (imports.length) {
  nothing(
    "game.ts が import を持っている（写した先で解決できない）: " +
      imports.map(([n]) => `${n}行`).join(" "),
  );
}

const text = `/* eslint-disable */
/**
 * **手で直さない。正本は site/content/game.ts**
 *
 * \`functions/tools/gamerules.mjs --write\` が、正本を1文字も変えずに写したもの。
 * ずれたら \`functions/selftest/gamerules_selftest.mjs\` が落ちる。
 * 数や計算を直すときは正本を直して、写し直す（ここを直しても次の写しで消える）。
 */

${src}`;

const cur = existsSync(OUT_FILE) ? readFileSync(OUT_FILE, "utf8") : "";

if (process.argv.includes("--write")) {
  writeFileSync(OUT_FILE, text);
  console.log(`書いた: ${OUT_FILE}（${text.split("\n").length}行）`);
  process.exit(0);
}

if (process.argv.includes("--check")) {
  console.log(`# 写す元: site/content/game.ts（${src.split("\n").length}行）`);
  if (cur === text) {
    console.log("  ok   src/game/rules.gen.ts と同じ");
    process.exit(0);
  }
  console.error(
    "\nNG   src/game/rules.gen.ts が site/content/game.ts とずれている。" +
      "直すには: node functions/tools/gamerules.mjs --write",
  );
  /* どこがずれたかを出す。**字そのものを出す**（決まりの表に
     視聴者さんの書いたものは入っていない。入っているのは数と料理の slug だけ） */
  const a = cur.split("\n");
  const b = text.split("\n");
  let shown = 0;
  for (let i = 0; i < Math.max(a.length, b.length) && shown < 20; i++) {
    if (a[i] !== b[i]) {
      console.error(`  ${i + 1}行 いま: ${a[i]}\n       写し: ${b[i]}`);
      shown += 1;
    }
  }
  process.exit(1);
}

console.log(text);
