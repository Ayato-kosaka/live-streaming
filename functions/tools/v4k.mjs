/**
 * **島のくらし Ver.4 の数（K の全件）を、正本 `tools/game/v4sim/k.mjs` から写す。**
 *
 *   node functions/tools/v4k.mjs            # 写したものを出すだけ
 *   node functions/tools/v4k.mjs --write    # src/game/v4/k.gen.ts に書く
 *   node functions/tools/v4k.mjs --check    # ずれていたら 1 で落ちる
 *
 * 終了コード 0=同じ / 1=ずれている / 2=写せなかった。
 *
 * ## なぜ写すのか
 *
 * 数値の正は `tools/game/v4sim/k.mjs` の1か所（数値の仕様 `docs/island-game-v4-balance.md` 2章の表も、
 * 試算もそこを読む）。Functions は配るときに `functions/` しか上がらないので、`tools/` を `import` できない。
 * 口や移行の道具に数を書き写すと、1つ直して2つ忘れる。だから `rules.gen.ts`（`gamerules.mjs`）と同じく、
 * **機械で1方向に写す。** 写すのは値（`value`）と「何を決める値か」（`what`）だけで、決め方・根拠は写さない。
 * ずれたら `functions/selftest/game_v4_migrate_selftest.mjs` の「数の写し」の足が落ちる。
 *
 * 写しの頭の注の番号の範囲と件数は、正本の K の並びから出す（手で書くと、K を足し・外すたびに古くなる）。
 */

import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const REPO = join(FUNCTIONS, "..");
const SRC = process.env.V4K_SRC || join(REPO, "tools", "game", "v4sim", "k.mjs");
const OUT = process.env.V4K_OUT || join(FUNCTIONS, "src", "game", "v4", "k.gen.ts");

/** 写せなかった。**何も書かずに落ちる**（§15） */
function nothing(why) {
  console.error(`写せません: ${why}`);
  process.exit(2);
}

if (!existsSync(SRC)) nothing(`${SRC} が無い`);
const mod = await import(pathToFileURL(SRC).href);
if (typeof mod.cloneK !== "function") nothing("k.mjs に cloneK が無い（読む先が違う）");
const k = mod.cloneK();
const ids = Object.keys(k);
/* 番号が欠けたまま写さない（読み方が外れると「数が0件」の写しが静かに通る） */
if (ids.length < 60 || !ids.every((id) => /^K-\d\d$/.test(id))) {
  nothing(`K の番号の形が違う（${ids.length} 件）`);
}

/** 番号の範囲と件数（頭の注に書く。例「K-01〜K-78 の 78 件」） */
const span = `${ids[0]}〜${ids[ids.length - 1]} の ${ids.length} 件`;

const body = ids.map((id) => {
  const what = String(k[id].what ?? "").replace(/\*\//g, "* /");
  return `  /** ${what} */\n  ${JSON.stringify(id)}: ${JSON.stringify(k[id].value)},`;
}).join("\n");

const text = `/* eslint-disable */
/**
 * **手で直さない。正本は tools/game/v4sim/k.mjs**（島のくらし Ver.4 の数。${span}）
 *
 * \`functions/tools/v4k.mjs --write\` が、正本の値（\`value\`）だけを写したもの。
 * ずれたら \`functions/selftest/game_v4_migrate_selftest.mjs\` が落ちる。
 * 数を直すときは正本を直して、写し直す（ここを直しても次の写しで消える）。
 */

export const K = {
${body}
} as const;
`;

const cur = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
if (process.argv.includes("--check")) {
  if (cur !== text) {
    console.error(`ずれています: ${OUT} を node functions/tools/v4k.mjs --write で写し直してください`);
    process.exit(1);
  }
  console.log(`同じです（${ids.length} 件）`);
  process.exit(0);
}
if (process.argv.includes("--write")) {
  writeFileSync(OUT, text);
  console.log(`書きました: ${OUT}（${ids.length} 件）`);
  process.exit(0);
}
process.stdout.write(text);
