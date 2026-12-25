/**
 * `site/components/game/farm.ts`（島の畑の決まり。決定の記録 0066 段3〜5・G-105〜G-107）の確かめ。
 *
 *     node site/selftest/farm_selftest.mjs
 *
 * ## 何を見ているか
 *
 *  1. 育ちの段の切れ目: 待ち時間の 1/3・2/3・実る時刻の前後で、植えた → 育つ → 育つ（作物）→ 実る に替わる
 *  2. 決めるボタンの順: 実った区画と空いた区画が両方あれば「収穫する」（実った区画を全部、`FIELDS` の順に）。
 *     実ったものが無く空いた区画があれば「植える」（押した区画が空いていればその区画、無ければ門にいちばん近い空いた区画）。
 *     どちらも無ければ「畑を見る」
 *  3. 区画の見せ方: 開いた区画の次の1つだけが「次」、残りは雪の畝
 *  4. 開いた区画: ログインしている人は自分のくらしの区画、していない人は島で開いた施設（島の `open`。G-121）から。
 *     収穫の回数では開かない
 *  5. 決めるボタンの字が3つそろっている
 *
 * `farm.ts` と `content/game.ts`（import を持たない）を**その場で tsc に通して**動かす（`walkers_selftest.mjs` と同じ手）。
 * 写しを置くと、本体を直したのに確かめが古いまま通る。
 *
 * ## わざと壊すと赤くなる
 *
 * 下の `CONTROLS` が、決まりを1つずつ崩した写しを組み立てて、狙った確かめが落ちることを見る
 * （落ちなければ、その確かめは何も守っていない）。
 */

import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import { emitFiles } from "./tsout.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");

const FARM_SRC = readFileSync(join(SITE, "components", "game", "farm.ts"), "utf8");
const GAME_SRC = readFileSync(join(SITE, "content", "game.ts"), "utf8");

/** 写しを組んで読む。`mutate` は farm.ts の字を崩す（対照） */
async function build(name, mutate = (s) => s) {
  const dir = mkdtempSync(join(tmpdir(), `farm-${name}-`));
  const src = mutate(FARM_SRC).replace(/from "@\/content\/game"/, 'from "./game.js"');
  writeFileSync(join(dir, "farm.ts"), src);
  writeFileSync(join(dir, "game.ts"), GAME_SRC);
  /* 型の文句で止まるのは素の回だけ。対照は同じ写しを1か所壊しただけなので、書き出しだけをする（`tsout.mjs`） */
  if (name !== "real") emitFiles(["farm.ts", "game.ts"].map((f) => join(dir, f)));
  else execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dir, join(dir, "farm.ts"), join(dir, "game.ts")],
    {stdio: "inherit"},
  );
  return import(pathToFileURL(join(dir, "farm.js")).href);
}

/** 確かめの束。落ちた行の名前を返す（空なら全部通る） */
function check(m) {
  const bad = [];
  const ok = (group, cond, what) => {
    if (!cond) bad.push(`${group}: ${what}`);
  };

  /* 1. 段の切れ目（待ち時間 3000。1/3 = 1000・2/3 = 2000・実る = 3000） */
  const job = {startedAt: 0, endsAt: 3000};
  const at = (t) => m.farmStage(job, t);
  ok("段", at(-50) === "sown", "植えた時刻より前は植えた");
  ok("段", at(999) === "sown" && at(1000) === "grow", "1/3 の前後で 植えた → 育つ");
  ok("段", at(1999) === "grow" && at(2000) === "crop", "2/3 の前後で 育つ → 育つ（作物）");
  ok("段", at(2999) === "crop" && at(3000) === "ripe", "実る時刻の前後で 育つ（作物）→ 実る");
  ok("段", at(1e9) === "ripe", "実る時刻よりずっと後も実る");
  ok("段", m.FARM_CUTS.length === 2 && Math.abs(m.FARM_CUTS[0] - 1 / 3) < 1e-9 && Math.abs(m.FARM_CUTS[1] - 2 / 3) < 1e-9, "切れ目は 1/3・2/3");

  /* 2. 決めるボタンの順（時刻 1000。実った = endsAt 500、育っている = endsAt 5000） */
  const ripe = {crop: "tomato", fert: false, startedAt: 0, endsAt: 500};
  const grow = {crop: "flour", fert: true, startedAt: 0, endsAt: 5000};
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const act = (farm, pressed) => m.farmAction(farm, pressed, 1000);
  ok("ボタン", eq(act({"field-1": ripe, "field-2": null}, null), {kind: "harvest", fields: ["field-1"]}), "実った区画と空いた区画が両方あれば収穫する");
  ok("ボタン", eq(act({"field-2": ripe, "field-1": ripe, "field-3": grow}, "field-3"), {kind: "harvest", fields: ["field-1", "field-2"]}), "収穫は実った区画を全部、FIELDS の順に");
  ok("ボタン", eq(act({"field-1": grow, "field-2": null, "field-3": null}, "field-3"), {kind: "plant", field: "field-3"}), "押した区画が空いていればその区画に植える");
  ok("ボタン", eq(act({"field-1": grow, "field-2": null, "field-3": null}, "field-1"), {kind: "plant", field: "field-2"}), "押した区画が育っていれば、門にいちばん近い空いた区画");
  ok("ボタン", eq(act({"field-1": grow, "field-2": null}, "field-5"), {kind: "plant", field: "field-2"}), "まだ使えない区画を押しても、空いた区画があれば植える");
  ok("ボタン", eq(act({"field-1": grow}, "field-1"), {kind: "look"}), "全部育っていれば畑を見る");
  ok("ボタン", eq(act({}, null), {kind: "look"}), "区画が無ければ畑を見る");

  /* 3. 見せ方 */
  const looks = m.bedLooks(["field-1", "field-2"]);
  ok("見せ方", looks["field-1"] === "open" && looks["field-2"] === "open", "開いた区画は open");
  ok("見せ方", looks["field-3"] === "next", "開いた区画の次の1つだけが next");
  ok("見せ方", ["field-4", "field-5", "field-6"].every((id) => looks[id] === "ridge"), "残りは ridge");
  const all = m.bedLooks(["field-1", "field-2", "field-3", "field-4", "field-5", "field-6"]);
  ok("見せ方", Object.values(all).every((v) => v === "open"), "全部開けば next は無い");

  /* 4. 開いた区画 */
  ok("開く", eq(m.openFields(null, {"field-2": 1, "field-3": 2}), ["field-1", "field-2", "field-3"]), "ログインしていない人は島で開いた施設から（field-2・3 が開いて3つ）");
  ok("開く", eq(m.openFields(null, {flour: 9999, tomato: 9999}), ["field-1"]), "収穫の回数では開かない（最初の1つだけ）");
  ok("開く", eq(m.openFields({"field-1": null, "field-2": grow}, {flour: 9999}), ["field-1", "field-2"]), "ログインしている人は自分のくらしの区画");

  /* 5. 字 */
  ok("字", m.FARM_ACTION_LABEL.harvest === "収穫する" && m.FARM_ACTION_LABEL.plant === "植える" && m.FARM_ACTION_LABEL.look === "畑を見る", "収穫する・植える・畑を見る");
  return bad;
}

/** 決まりを1つずつ崩した写し。`want` の群の行が落ちなければ、その確かめは何も守っていない */
const CONTROLS = [
  {
    name: "切れ目を 1/2 にした",
    want: "段",
    mutate: (s) => s.replace("export const FARM_CUTS = [1 / 3, 2 / 3] as const;", "export const FARM_CUTS = [1 / 2, 2 / 3] as const;"),
  },
  {
    name: "空いた区画があれば植えるを先にした",
    want: "ボタン",
    mutate: (s) => s.replace("if (ripe.length) return", "if (ripe.length && !open.some((id) => !farm[id])) return"),
  },
  {
    name: "押した区画を見ない",
    want: "ボタン",
    mutate: (s) => s.replace("pressed && empty.includes(pressed) ? pressed : empty[0]", "empty[0]"),
  },
  {
    name: "閉じた区画を全部「次」にした",
    want: "見せ方",
    mutate: (s) => s.replace("else if (!next) {", "else if (true) {"),
  },
  {
    name: "ログインしていない人の区画を全部開けた",
    want: "開く",
    mutate: (s) => s.replace("return FIELDS.filter((f) => isOpen(f, islandOpen)).map((f) => f.id);", "return FIELDS.map((f) => f.id);"),
  },
];

let failed = 0;
const real = await build("real");
const bad = check(real);
for (const b of bad) console.log(`NG ${b}`);
if (bad.length) failed++;
else console.log("OK 本体: 段の切れ目・決めるボタンの順・見せ方・開いた区画・字");

for (const c of CONTROLS) {
  const mutated = c.mutate(FARM_SRC);
  if (mutated === FARM_SRC) {
    console.log(`NG 対照「${c.name}」: 崩す字が本体に見つからない（本体が変わった。対照を直す）`);
    failed++;
    continue;
  }
  const m = await build(c.name.replace(/[^a-z0-9]/gi, "") || "ctl", c.mutate);
  const got = check(m).filter((b) => b.startsWith(`${c.want}:`));
  if (got.length) console.log(`OK 対照「${c.name}」で ${c.want} が落ちる（${got.length} 行）`);
  else {
    console.log(`NG 対照「${c.name}」で ${c.want} が落ちない（確かめが効いていない）`);
    failed++;
  }
}

if (failed) {
  console.log(`\n落ちた: ${failed}`);
  process.exit(1);
}
console.log("\n畑の決まりの確かめ: 全部通る");
