/**
 * 島のくらし Ver.4 の数値の試算の、**対照**（`v4sim_selftest.mjs` の5）。依存なしの node だけで回す。
 *
 *     node tools/game/v4sim/v4sim_breaks_selftest.mjs
 *
 * `checks.mjs` の `BREAKS` を1つずつ当てて、狙った制約が落ち、ほかは落ちない（申告した結びつきだけは一緒に落ちてよい）ことを見る。
 * 素の値の合否・K の表・仮の範囲の端は、隣の `v4sim_selftest.mjs` が見る。
 *
 * 0＝ぜんぶ狙いどおり / 1＝ほかの制約も落とす対照がある / 2＝狙いが落ちない対照がある（測りが数えていない。§15）。
 */
import { cloneK } from "./k.mjs";
import { BREAKS, evaluate, plainCtx, runBreak } from "./checks.mjs";

/* 壊した番号を1度も読まない型の結果は、素の値と同じになるので使い回す（`checks.mjs` の `makeCtx`） */
const plain = plainCtx();
const baseFails = new Set(evaluate(cloneK(), false, plain).filter((r) => !r.ok).map((r) => r.id));
const ids = Object.keys(BREAKS);
const res = ids.map((id) => runBreak(id, baseFails, plain));
const dead = res.filter((r) => !r.targetFailed).map((r) => r.id);
const wide = res.filter((r) => r.targetFailed && !r.ok).map((r) => `${r.id}（ほかに ${r.extra.join("・")}）`);
console.log(`対照 ${res.length}: 狙いどおり ${res.filter((r) => r.ok).length}・狙いが落ちない ${dead.length}・ほかも落とす ${wide.length}`);
if (!ids.length || dead.length) {
  console.log(`\n数えるものが無い（2）: ${dead.length ? `狙いが落ちない対照: ${dead.join(" ")}` : "対照が1つも無い"}`);
  process.exitCode = 2;
} else if (wide.length) {
  console.log(`\n見つかった（1）: ほかの制約も落とす対照: ${wide.join(" ")}`);
  process.exitCode = 1;
} else console.log("\nぜんぶ通った（0）");
