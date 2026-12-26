/**
 * **島のくらし Ver.4 の数値の試算を回して、表を書き出す。**
 *
 *     node tools/game/v4sim/run.mjs                 # 素の値で全部の制約と全部の対照 → results/ に書く
 *     BREAK=BAL-07 node tools/game/v4sim/run.mjs    # その対照の値で回し、表を画面に出すだけ（results/ は書かない）
 *
 * 書くもの（`results/`）:
 *   - `summary.md`   — 制約ごとの判定・型ごとの数・対照の結果（数値の仕様 3章の元）
 *   - `summary.json` — 同じものを機械向けに
 *   - `k_table.md`   — K の表（数値の仕様 2章の元。番号の範囲は k.mjs の件数から出す）
 *
 * 種は固定（`checks.mjs` の SEEDS）なので、同じ値なら同じ表になる。合否の判定と終了コードは
 * `v4sim_selftest.mjs` が持つ（この本は表を作るだけ）。
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cloneK, K_IDS } from "./k.mjs";
import { CHECKS, BREAKS, PERSONAS, SEEDS, evaluate, runBreak, makeCtx, plainCtx } from "./checks.mjs";
import { COMMUNITIES, community, daysOf, longestGap } from "./coop.mjs";
import { hobbyLevel, DAY } from "./sim.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "results");

/** K の値を表の1セルに収まる字にする */
export function fmtValue(id, value) {
  if (id === "K-77") {
    const by = {};
    for (const s of value) by[s.stage] = (by[s.stage] ?? 0) + s.xp;
    const ends = value.filter((s) => /^(lv|n):/.test(s.ev)).map((s) => `段${s.stage} ${s.ev}`).join("・");
    return `${value.length}手順。段ごとの合計 ${Object.entries(by).map(([s, x]) => `段${s} ${x}`).join("・")}。回数・レベルの条件 ${ends || "なし"}（手順は k.mjs）`;
  }
  if (id === "K-60") {
    const w = Object.entries(value.weights).map(([a, b]) => `${a} ${b}`).join("・");
    return `${value.projects.length}計画（基準 ${value.projects.map((p) => `${p.id} ${p.base}`).join("・")}）。重み ${w}`;
  }
  if (id === "K-62") return `いまの表と上限で読んだレベルと、段の中の割合をそのまま写す（旧の累計 ${value.oldCum.join("・")}・いまの上限 旅歩き ${value.oldCap.travel}・クッキング ${value.oldCap.cook}・ペット ${value.oldCap.pet}。上限で止まっている趣味は割合 ${value.capFraction}）。園芸: ${value.garden}`;
  if (id === "K-67") return `開いた畑の区画（はじめから在る区画を除く）1つにつき、旅枠の次の段を1つ開いた扱い。旅枠の段が尽きたらコンロ。同時処理枠へは回さない`;
  const s = JSON.stringify(value);
  return s.replace(/"([^"]+)":/g, "$1: ").replace(/"/g, "").replace(/,/g, ", ");
}

function kTable(k) {
  const rows = ["| 番号 | 何を決める値か | 値 | 決め方 | 仮の範囲 | 効く制約 | 根拠 |", "| --- | --- | --- | --- | --- | --- | --- |"];
  for (const id of K_IDS) {
    const e = k[id];
    rows.push(`| ${id} | ${e.what} | ${fmtValue(id, e.value).replace(/\|/g, "／")} | ${e.fixed ? `${e.fixed.keys.map((x) => `${x} ${JSON.stringify(e.value[x])}`).join("・")} は確定（決めた人: ${e.fixed.by}）。ほかの欄は${e.how}` : e.how}${e.by ? `。決めた人: ${e.by}` : ""} | ${e.range ?? "—"} | ${e.retired ? `—（${e.retired} に置き換え）` : e.bal.length ? e.bal.join("・") : e.check ?? "—"} | ${e.basis} |`);
  }
  return rows.join("\n");
}

function personaTable(k) {
  const ctx = makeCtx(k);
  const rows = ["| 型 | 何日 | 何もできない時間（最悪の回） | 続けて何もできない最長 | 1日の新しいコイン | ペットまで開いた日（はじめの日が1日目） | 終わりの趣味のレベル（旅・料理・外食・撮影・ペット） | 閉じたあと編集が上がるまで（最長） |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |"];
  for (const [name, p] of Object.entries(PERSONAS)) {
    const runs = ctx.run(name);
    let idle = 0, run = 0, coins = 0, drain = 0;
    const unlock = [];
    for (const r of runs) {
      for (const m of r.sessions) { idle = Math.max(idle, m.idle / m.len); run = Math.max(run, m.maxRun); drain = Math.max(drain, m.drainSec); }
      coins += (Object.values(r.st.ledger.in).reduce((a, b) => a + b, 0) - (r.st.ledger.in.starter ?? 0)) / p.days;
      unlock.push(r.st.unlockDay.pet === undefined ? (p.start === "allOpen" ? "最初から" : "開かない") : `${Math.floor(r.st.unlockDay.pet / DAY) + 1}日目`);
    }
    const st = runs[0].st;
    const lv = ["travel", "cook", "gourmet", "photo", "pet"].map((h) => hobbyLevel(k, st.xp[h])).join("・");
    rows.push(`| ${name} ${p.label} | ${p.days} | ${(idle * 100).toFixed(1)}% | ${run}秒 | ${Math.round(coins / runs.length)} | ${[...new Set(unlock)].join("／")} | ${lv} | ${(drain / 3600).toFixed(1)}時間 |`);
  }
  const co = ["| 共同クエスト | " + ["名所1", "旅枠2", "コンロ2", "同時処理枠3", "名所2", "名所3", "同時処理枠6"].join(" | ") + " |", "| --- |" + " --- |".repeat(7)];
  for (const [name, c] of Object.entries(COMMUNITIES)) {
    const d = daysOf(k, community(k, PERSONAS, c, { days: 42 }));
    co.push(`| ${name}（${c.n}人） | ` + ["名所1", "旅枠2", "コンロ2", "同時処理枠3", "名所2", "名所3", "同時処理枠6"].map((x) => `${d[x].toFixed(1)}日`).join(" | ") + " |");
  }
  return rows.join("\n") + "\n\n" + co.join("\n");
}

function checkTable(res) {
  const rows = ["| 制約 | 軸 | (a)〜(k) | 何を見るか | 型 | 値 | 合格の範囲 | 判定 |", "| --- | --- | --- | --- | --- | --- | --- | --- |"];
  for (const r of res) rows.push(`| ${r.id} | ${r.axis} | ${r.letter ? `(${r.letter})` : ""} | ${r.title} | ${r.persona} | ${r.value} | ${r.pass} | ${r.ok ? "合格" : "**不合格**"} |`);
  return rows.join("\n");
}

const brk = process.env.BREAK;
if (brk) {
  const ids = brk.split(",").map((x) => x.trim());
  const k = cloneK();
  for (const id of ids) {
    if (!BREAKS[id]) { console.error(`BREAK=${id} は無い（${Object.keys(BREAKS).join(" ")}）`); process.exit(2); }
    BREAKS[id].apply(k);
    console.log(`対照 ${id}: ${BREAKS[id].note}`);
  }
  const res = evaluate(k);
  console.log(checkTable(res));
  console.log(`\n不合格: ${res.filter((r) => !r.ok).map((r) => r.id).join(" ") || "なし"}`);
} else {
  const t0 = Date.now();
  const k = cloneK();
  const res = evaluate(k);
  const baseFails = new Set(res.filter((r) => !r.ok).map((r) => r.id));
  const plain = plainCtx();
  const ctrls = Object.keys(BREAKS).map((id) => runBreak(id, baseFails, plain));
  const ms = Date.now() - t0;
  mkdirSync(OUT, { recursive: true });
  const pass = res.filter((r) => r.ok).length;
  const md = [
    "# 島のくらし Ver.4 の数値の試算の結果",
    "",
    `\`node tools/game/v4sim/run.mjs\` が書き出す。手で直さない。種 ${SEEDS.join("・")}（固定）。制約 ${res.length}、合格 ${pass}、不合格 ${res.length - pass}。対照 ${ctrls.length}、狙いどおり ${ctrls.filter((c) => c.ok).length}。`,
    "",
    "## 制約ごとの判定",
    "",
    checkTable(res),
    "",
    "## 型ごとの数（種の最悪・平均）",
    "",
    personaTable(k),
    "",
    "## 対照（BREAK=）",
    "",
    "狙った制約が落ち、ほかは落ちない（申告した結びつきだけは一緒に落ちてよい）ことを確かめる。値 = 遊びの値を壊した対照、線 = 合格線を壊した対照（測りが効いているか）。",
    "",
    "| 対照 | 種類 | 壊した値 | 狙った制約の値 | ほかに落ちた制約 | 結果 |",
    "| --- | --- | --- | --- | --- | --- |",
    ...ctrls.map((c) => `| BREAK=${c.id} | ${c.kind} | ${c.note} | ${c.value} | ${c.extra.join("・") || "なし"} | ${c.ok ? (c.extra.length ? "狙いどおり（結びつきを申告）" : "狙いどおり") : "**狙いと違う**"} |`),
    "",
  ].join("\n");
  writeFileSync(join(OUT, "summary.md"), md);
  writeFileSync(join(OUT, "summary.json"), JSON.stringify({ seeds: SEEDS, checks: res, controls: ctrls, k: Object.fromEntries(K_IDS.map((id) => [id, { value: k[id].value, how: k[id].how, bal: k[id].bal }])) }, null, 1) + "\n");
  const kIds = Object.keys(k);
  writeFileSync(join(OUT, "k_table.md"), `# ${kIds[0]}〜${kIds[kIds.length - 1]} の値（\`node tools/game/v4sim/run.mjs\` が書き出す。値の正は k.mjs）\n\n${kTable(k)}\n`);
  console.log(`制約 ${res.length}（合格 ${pass}・不合格 ${res.length - pass}: ${[...baseFails].join(" ") || "なし"}）`);
  console.log(`対照 ${ctrls.length}（狙いどおり ${ctrls.filter((c) => c.ok).length}${ctrls.some((c) => !c.ok) ? `・違う ${ctrls.filter((c) => !c.ok).map((c) => c.id).join(" ")}` : ""}）`);
  console.log(`results/summary.md・summary.json・k_table.md を書いた（${(ms / 1000).toFixed(1)}秒）`);
}

void CHECKS;
