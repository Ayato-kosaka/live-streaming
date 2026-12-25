/**
 * **画面の側の lint（`eslint.config.mjs`）が、漏れの形を1つずつ本当に赤にするか。いまの木が、控えを超えていないか。**
 *
 *     node site/selftest/gamev4_lint_selftest.mjs
 *     BREAK=deps node site/selftest/gamev4_lint_selftest.mjs      # 漏れを1つ書いた写しで回す → 1（名前は下の CONTROLS）
 *
 * 起きたこと（2026-12-23 の総点検）: `npm run lint` は道具も設定も無く、1度も回っていなかった。フックの依存の書き忘れ・種類を足したときの
 * 分岐の漏れ・段の表を通さない重なり・層の列に載っていない板が、遊んで見つかる不具合になっていた。
 *
 *  1. clean   ゲームと着せ替えの全部のファイルで、控え（`eslint-suppressions.json`）に無い書き方が 0。直したのに控えが残っていても赤
 *  2. rules   規則ごとに、漏れを1つ書いた写しで赤になる（書く前は赤でない）。写しは読ませるだけで、置き場には書かない
 *  3. most    控えの合計が、下の `LEFT` を超えない（控えに足して逃げる道をふさぐ。減ったら、この数も下げる）
 *
 * 0=通った / 1=落ちた / 2=見張れない
 */

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(join(SITE, "package.json"));
const DIRS = ["components/game", "components/wardrobe"];

/** いま控えに残っている件数（ファイル × 規則）と、消し忘れの印の件数。**下げるだけ。上げない** */
const LEFT = 1;
const LEFT_MARKS = 0;

/** [名前, 規則, ファイル, 元の字, 漏れを書いた字] */
const CONTROLS = [
  ["hooks", "react-hooks/rules-of-hooks", "components/game/v4/Shut4.tsx", "  const [weak, setWeak] = useState(false);", '  if (!name) return null;\n  const [weak, setWeak] = useState(false);'],
  ["deps", "react-hooks/exhaustive-deps", "components/game/GameLive.tsx", "  }, [open, paused]);", "  }, [open]);"],
  ["case", "@typescript-eslint/switch-exhaustiveness-check", "components/game/v4/sound/route.ts", '    case "busOut":\n      return [{ id: "bus.door" }, { id: "bus.go", delay: 0.5 }];\n', ""],
  ["float", "@typescript-eslint/no-floating-promises", "components/game/v4/LevelBench.tsx", "    void api.me().then((r) => {\n      if (!live) return;", "    api.me().then((r) => {\n      if (!live) return;"],
  ["z", "no-restricted-syntax", "components/game/v4/Shut4.tsx", 'zIndex: zOf4("safe")', "zIndex: 9000"],
  ["box", "island/box", "components/game/v4/Shut4.tsx", '      <Modal4 kind="sheet" />\n', ""],
  ["layer", "island/box", "components/game/v4/arrive/Arrive.tsx", ' data-layer="arrive"', ""],
  ["big", "complexity", "components/game/v4/Shut4.tsx", "export function Shut4(", `export const big = (n: number) => {\n${Array.from({ length: 90 }, (_, i) => `  if (n === ${i}) return ${i};`).join("\n")}\n  return -1;\n};\n\nexport function Shut4(`],
  ["mark", null, "components/game/v4/Shut4.tsx", "  const [weak, setWeak] = useState(false);", "  // eslint-disable-next-line complexity\n  const [weak, setWeak] = useState(false);"],
];

const bad = [];
const no = (leg, why) => bad.push([leg, why]);
const die = (why) => (console.error(`見張れない: ${why}`), process.exit(2));

const only = process.env.BREAK;
if (only && !CONTROLS.some((c) => c[0] === only)) die(`BREAK=${only} という対照は無い`);

let ESLint;
try {
  ({ ESLint } = req("eslint"));
} catch (e) {
  die(`eslint が読めない（site で npm ci）: ${e.message}`);
}
/* `CI=true` の箱では、型の規則が渡した字ではなく置き場のファイルを読む（1回きりの回だと見て、先に全部を読み込んでしまう）。
 * 写しに書いた漏れが見えず、対照 float が 0 → 0 件になった（2026-12-25 の #1998。作業箱には CI が無い）。下の `eslint` 本体には渡さない */
process.env.TSESTREE_SINGLE_RUN = "false";
const one = new ESLint({ cwd: SITE });
/** 写しの字で1枚を見る → その規則の件数 */
const seen = async (file, text, rule) => {
  const [r] = await one.lintText(text, { filePath: join(SITE, file) });
  if (r.messages.some((m) => m.fatal)) die(`${file} の写しが読めない: ${r.messages.find((m) => m.fatal).message}`);
  return r.messages.filter((m) => m.ruleId === rule).length;
};

const t0 = Date.now();
for (const [name, rule, file, from, to] of CONTROLS) {
  if (only && only !== name) continue;
  const src = readFileSync(join(SITE, file), "utf8");
  if (src.split(from).length !== 2) die(`対照 ${name}: ${file} に元の字が1つだけ無い`);
  const [was, now] = [await seen(file, src, rule), await seen(file, src.replace(from, () => to), rule)];
  if (only) {
    if (now > was) no("rules", `${file}: ${rule ?? "要らない印"} ${was} → ${now} 件`);
  } else if (now <= was) no("rules", `対照 ${name} が赤にならない（${rule ?? "要らない印"}。${was} → ${now} 件）`);
  else console.log(`  対照 ${name.padEnd(6)} ○ ${rule ?? "要らない印"} ${was} → ${now} 件`);
}
const t1 = Date.now();

if (!only) {
  const r = spawnSync(process.execPath, [join(dirname(req.resolve("eslint/package.json")), "bin/eslint.js"), ...DIRS, "-f", "json"], { cwd: SITE, encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, TSESTREE_SINGLE_RUN: "" } });
  let files;
  try {
    files = JSON.parse(r.stdout);
  } catch {
    die(`eslint が答えを返さない（終了 ${r.status}）: ${(r.stderr || r.stdout).slice(0, 400)}`);
  }
  if (files.length < 200) die(`見たファイルが ${files.length} 枚しか無い`);
  const left = files.flatMap((f) => f.messages.map((m) => ({ ...m, at: `${relative(SITE, f.filePath)}:${m.line}` })));
  for (const m of left.filter((m) => m.severity === 2)) no("clean", `${m.at} ${m.ruleId ?? "要らない印"}: ${m.message.split("\n")[0]}`);
  if (r.status && !left.some((m) => m.severity === 2)) no("clean", `直したのに控えが残っている（npm run lint -- --prune-suppressions）: ${r.stderr.trim().split("\n")[0]}`);
  const held = Object.values(JSON.parse(readFileSync(join(SITE, "eslint-suppressions.json"), "utf8"))).flatMap((f) => Object.values(f).map((x) => x.count));
  const sum = held.reduce((a, b) => a + b, 0);
  if (sum !== LEFT) no("most", `控えの合計が ${sum} 件（決めた数は ${LEFT}。${sum > LEFT ? "控えに足して逃げない" : "減ったので LEFT も下げる"}）`);
  const marks = left.filter((m) => m.severity === 1).length;
  if (marks !== LEFT_MARKS) no("most", `消し忘れの印が ${marks} 件（決めた数は ${LEFT_MARKS}）`);
  console.log(`  ${files.length} 枚・控え ${sum} 件・消し忘れの印 ${marks} 件（対照 ${((t1 - t0) / 1000).toFixed(1)}秒・全部 ${((Date.now() - t1) / 1000).toFixed(1)}秒）`);
}

for (const [leg, why] of bad) console.error(`✗ ${leg}: ${why}`);
if (bad.length) process.exit(1);
console.log("○ 画面の側の lint: 控えを超える書き方は無い");
