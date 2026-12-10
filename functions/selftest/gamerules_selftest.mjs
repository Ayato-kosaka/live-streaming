/**
 * **島のくらし（ゲーム）の決まりの写し（`functions/src/game/rules.gen.ts`）が、
 * 正本（`site/content/game.ts`）とずれていないか（#1633）。**
 *
 *     node functions/selftest/gamerules_selftest.mjs
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（写す道具が無い）。
 *
 * 写すのは `functions/tools/gamerules.mjs`（1方向。`shutthemes.mjs` と同じ形）。
 * 口は写しを読むので、正本だけ直して写し忘れると、画面と口が別の数で動く。
 *
 * 1. いまの写しは正本と同じ（`--check` が 0）
 * 2. 写しの数を1つ変えると `--check` が 1 で落ち、写しには何も書かない
 * 3. 正本が `import` を持っていたら 2 で落ち、写しには何も書かない
 * 4. 正本が無ければ 2 で落ちる
 * 5. `--write` で写し直すと `--check` が 0 に戻る。頭は「手で直さない」と `eslint-disable`
 *
 * 2〜5 は、正本と写しと道具を**一時の置き場に写して**回す（本物の写しは触らない）。
 *
 * ## 対照
 *
 * 道具の守りを1本ずつ外した写しで回し直して、**狙った確かめだけが**赤くなるかを見る。
 */

import {spawnSync} from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const REPO = join(FUNCTIONS, "..");
const TOOL = join(FUNCTIONS, "tools", "gamerules.mjs");
const GAME = join(REPO, "site", "content", "game.ts");
const OUT = join(FUNCTIONS, "src", "game", "rules.gen.ts");

for (const f of [TOOL, GAME, OUT]) {
  if (!existsSync(f)) {
    console.error(`見張れません: ${f} が無い`);
    process.exit(2);
  }
}
const TOOL_SRC = readFileSync(TOOL, "utf8");
const GAME_SRC = readFileSync(GAME, "utf8");
const OUT_SRC = readFileSync(OUT, "utf8");

/**
 * 道具を回す。
 * @param {string} tool 道具の置き場
 * @param {string} flag `--check` など
 * @return {number} 終了コード
 */
function run(tool, flag) {
  const r = spawnSync(process.execPath, [tool, flag], {encoding: "utf8"});
  return r.status;
}

/**
 * 一時の置き場に、正本・写し・道具を同じ並びで置く。
 * @param {object} o `{tool, game, out}`（字。game が null なら置かない）
 * @return {object} `{dir, tool, out, done}`
 */
function sandbox({tool, game, out}) {
  const dir = mkdtempSync(join(tmpdir(), "gamerules-"));
  const put = (rel, text) => {
    const p = join(dir, rel);
    mkdirSync(dirname(p), {recursive: true});
    writeFileSync(p, text);
    return p;
  };
  if (game !== null) put("site/content/game.ts", game);
  return {
    dir,
    tool: put("functions/tools/gamerules.mjs", tool),
    out: put("functions/src/game/rules.gen.ts", out),
    done: () => rmSync(dir, {recursive: true, force: true}),
  };
}

/* 写しの数を1つ変える（`SKIP.adPerDay` の行） */
const DRIFT_FROM = "adPerDay: 4,";
if (!OUT_SRC.includes(DRIFT_FROM)) {
  console.error(`見張れません: 写しに「${DRIFT_FROM}」が無い（変える数を選び直す）`);
  process.exit(2);
}
const drifted = OUT_SRC.replace(DRIFT_FROM, "adPerDay: 5,");

const checks = [
  {
    name: "1 いまの写しは正本と同じ",
    /* 本物の置き場。対照では道具だけを細工した写しにして、本物の正本と写しを読む */
    run: (tool) => {
      const s = sandbox({tool, game: GAME_SRC, out: OUT_SRC});
      try {
        return run(s.tool, "--check") === 0 || "--check が 0 でない";
      } finally {
        s.done();
      }
    },
  },
  {
    name: "2 写しの数を1つ変えると 1 で落ち、写しには何も書かない",
    run: (tool) => {
      const s = sandbox({tool, game: GAME_SRC, out: drifted});
      try {
        const code = run(s.tool, "--check");
        if (readFileSync(s.out, "utf8") !== drifted) return "--check が写しを書き換えた";
        return code === 1 || `終了コード ${code}`;
      } finally {
        s.done();
      }
    },
  },
  {
    name: "3 正本が import を持っていたら 2 で落ち、写しには何も書かない",
    run: (tool) => {
      const s = sandbox({tool, game: `import {x} from "./y";\n${GAME_SRC}`, out: OUT_SRC});
      try {
        const code = run(s.tool, "--write");
        if (readFileSync(s.out, "utf8") !== OUT_SRC) return "import のある正本を写した";
        return code === 2 || `終了コード ${code}`;
      } finally {
        s.done();
      }
    },
  },
  {
    name: "4 正本が無ければ 2 で落ちる",
    run: (tool) => {
      const s = sandbox({tool, game: null, out: OUT_SRC});
      try {
        const code = run(s.tool, "--check");
        return code === 2 || `終了コード ${code}`;
      } finally {
        s.done();
      }
    },
  },
  {
    name: "5 --write で写し直すと 0 に戻る。頭は「手で直さない」と eslint-disable",
    run: (tool) => {
      const s = sandbox({tool, game: GAME_SRC, out: drifted});
      try {
        const w = run(s.tool, "--write");
        const c = run(s.tool, "--check");
        const text = readFileSync(s.out, "utf8");
        if (w !== 0 || c !== 0) return `--write ${w} / --check ${c}`;
        if (!text.startsWith("/* eslint-disable */\n")) return "頭に eslint-disable が無い";
        if (!text.includes("手で直さない。正本は site/content/game.ts")) return "頭に「手で直さない」が無い";
        return text.endsWith(GAME_SRC) || "正本を1文字も変えずに写していない";
      } finally {
        s.done();
      }
    },
  },
];

/** 道具の守りを1本ずつ外す（外す字, 入れる字, 赤くなるはずの確かめ） */
const breaks = {
  same: {
    why: "ずれていても同じと答える",
    from: "if (cur === text) {",
    to: "if (true) {",
    red: [checks[1].name],
  },
  imports: {
    why: "正本の import を見ない",
    from: "if (imports.length) {",
    to: "if (false) {",
    red: [checks[2].name],
  },
  missing: {
    why: "正本が無くても空で写す",
    from: "if (!existsSync(SRC_FILE)) nothing(`${SRC_FILE} が無い`);\nconst src = readFileSync(SRC_FILE, \"utf8\");",
    to: "const src = existsSync(SRC_FILE) ? readFileSync(SRC_FILE, \"utf8\") : \"export const GAME_RECIPES = []; export const SKIP = {};\";",
    red: [checks[3].name],
  },
};

/**
 * 確かめを全部回す。
 * @param {string} tool 道具の字
 * @param {boolean} loud 1本ずつ出すか
 * @return {string[]} 落ちた確かめ
 */
function runChecks(tool, loud) {
  const failed = [];
  for (const c of checks) {
    let r;
    try {
      r = c.run(tool);
    } catch (e) {
      r = `投げた: ${String(e).slice(0, 200)}`;
    }
    if (r !== true) failed.push(c.name);
    if (loud) console.log(`  ${r === true ? "ok" : "NG"}   ${c.name}${r === true ? "" : ` — ${r}`}`);
  }
  return failed;
}

console.log("# 島のくらしの決まりの写し");
/* 本物の置き場でも1回（一時の置き場に写す前に、いまの写しがずれていないか） */
const real = run(TOOL, "--check");
console.log(`  ${real === 0 ? "ok" : "NG"}   本物の置き場で --check が 0（いま ${real}）`);
let bad = real === 0 ? 0 : 1;
bad += runChecks(TOOL_SRC, true).length;

console.log("\n# 対照: 守りを1本ずつ外すと、狙った確かめだけが赤くなる");
for (const [tag, b] of Object.entries(breaks)) {
  if (!TOOL_SRC.includes(b.from)) {
    console.error(`見張れません: 細工が当たらない（${tag}）`);
    process.exit(2);
  }
  const red = runChecks(TOOL_SRC.split(b.from).join(b.to), false);
  const good = [...red].sort().join(" / ") === [...b.red].sort().join(" / ");
  if (!good) bad += 1;
  console.log(`  ${good ? "ok" : "NG"}   BREAK=${tag}（${b.why}）→ ` +
    (good ? `赤いのは狙った ${red.length} 本だけ` : `赤: [${red.join(" / ")}] 狙い: [${b.red.join(" / ")}]`));
}
console.log(`\n確かめ ${checks.length + 1} 本・対照 ${Object.keys(breaks).length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
