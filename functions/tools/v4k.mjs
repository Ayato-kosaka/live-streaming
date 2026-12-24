/**
 * **島のくらし Ver.4 の数（K の全件）を、正本 `tools/game/v4sim/k.mjs` から写す。**
 *
 *   node functions/tools/v4k.mjs            # 写したものを出すだけ
 *   node functions/tools/v4k.mjs --write    # src/game/v4/k.gen.ts と site の写しに書く
 *   node functions/tools/v4k.mjs --check    # どちらかがずれていたら 1 で落ちる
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
 *
 * ## 「ゲームの仕様」のページの写し（V-X04-1）
 *
 * 「ゲームの仕様」のページ（`/me/game-rules`。`site/components/game/v4/Rules4.tsx`）も、数を書き写さずに
 * K をその場で読んで組む。サイトも `tools/` を書き出しに入れないので、同じ1方向で `site/components/game/v4/k4.gen.ts` に写す。
 * こちらは面に出す欄（何を決める値か・値・決め方・決めた人・仮の範囲・効く制約・確かめる先・置き換え先）まで写し、
 * 根拠（`basis`）と試算の端（`edges`）は写さない（根拠は数値の仕様の2章の表で読む）。
 *
 * 素材・料理・行き先などの一覧と、式で計算した数は `v4book.mjs` が写す。**`--write` の終わりにそれも走らせる**ので、
 * 数を直したときはこの1回で両方が新しくなる。
 */

import {spawnSync} from "node:child_process";
import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const REPO = join(FUNCTIONS, "..");
const SRC = process.env.V4K_SRC || join(REPO, "tools", "game", "v4sim", "k.mjs");
const OUT = process.env.V4K_OUT || join(FUNCTIONS, "src", "game", "v4", "k.gen.ts");
const SITE_OUT = process.env.V4K_SITE_OUT || join(REPO, "site", "components", "game", "v4", "k4.gen.ts");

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

/** 「ゲームの仕様」のページに写す欄（並びもこの順。無い欄は写さない） */
const SITE_FIELDS = ["what", "value", "how", "by", "fixed", "range", "bal", "check", "retired"];

const siteBody = ids.map((id) => {
  const row = Object.fromEntries(SITE_FIELDS.filter((f) => k[id][f] !== undefined).map((f) => [f, k[id][f]]));
  return `  ${JSON.stringify(id)}: ${JSON.stringify(row)},`;
}).join("\n");

const siteText = `/* eslint-disable */
/**
 * **手で直さない。正本は tools/game/v4sim/k.mjs**（島のくらし Ver.4 の数。${span}）
 *
 * \`functions/tools/v4k.mjs --write\` が、正本の値と、「ゲームの仕様」のページ（\`Rules4.tsx\`。V-X04-1）に出す欄を写したもの。
 * ずれたら \`node functions/tools/v4k.mjs --check\` と \`functions/selftest/game_v4_pages_selftest.mjs\` が落ちる。
 * 数を直すときは正本を直して、写し直す（ここを直しても次の写しで消える）。
 */

/** 値の形（数・字・真偽・null と、その並びと組） */
export type K4Json = number | string | boolean | null | readonly K4Json[] | { readonly [key: string]: K4Json };

/** K の1件 */
export type K4Row = {
  /** 何を決める値か */
  what: string;
  value: K4Json;
  /** 決め方の札（試算で確定・試作で確定） */
  how: string;
  /** 値を決めた人 */
  by?: string;
  /** オーナーが試作を遊んで確定した欄 */
  fixed?: { keys: readonly string[]; by: string };
  /** 試作で確定の値の仮の範囲 */
  range?: string;
  /** 効く制約（BAL-番号） */
  bal: readonly string[];
  /** 試算の制約で測らない K の、確かめる先 */
  check?: string;
  /** 置き換え先の番号（廃止予定） */
  retired?: string;
};

export const K4: Readonly<Record<string, K4Row>> = {
${siteBody}
};
`;

/** 写す先ごとの、いまの中身と、写した中身 */
const OUTS = [[OUT, text], [SITE_OUT, siteText]];

if (process.argv.includes("--check")) {
  const off = OUTS.filter(([path, want]) => (existsSync(path) ? readFileSync(path, "utf8") : "") !== want);
  for (const [path] of off) {
    console.error(`ずれています: ${path} を node functions/tools/v4k.mjs --write で写し直してください`);
  }
  if (off.length) process.exit(1);
  console.log(`同じです（${ids.length} 件・${OUTS.length} か所）`);
  process.exit(0);
}
if (process.argv.includes("--write")) {
  for (const [path, want] of OUTS) {
    writeFileSync(path, want);
    console.log(`書きました: ${path}（${ids.length} 件）`);
  }
  /* 数が変わると、サーバーの関数が計算する一覧（売値・確率・時間）も変わる。試しの置き場へ書くときは走らせない */
  if (process.env.V4K_SRC || process.env.V4K_OUT || process.env.V4K_SITE_OUT) process.exit(0);
  const r = spawnSync(process.execPath, [join(HERE, "v4book.mjs"), "--write"], {stdio: "inherit"});
  process.exit(r.status ?? 2);
}
process.stdout.write(text);
