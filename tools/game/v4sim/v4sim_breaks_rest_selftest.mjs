/**
 * 島のくらし Ver.4 の数値の試算の、**対照の後ろの半分**（`v4sim_selftest.mjs` の5）。依存なしの node だけで回す。残りの半分は `v4sim_breaks_selftest.mjs`。
 *
 *     node tools/game/v4sim/v4sim_breaks_rest_selftest.mjs
 *
 * `checks.mjs` の `BREAKS` を1つずつ当てて、狙った制約が落ち、ほかは落ちない（申告した結びつきだけは一緒に落ちてよい）ことを見る。
 * 素の値の合否・K の表・仮の範囲の端は、隣の `v4sim_selftest.mjs` が見る。回すところと、2本に分けたわけは `breaks_run.mjs`。
 *
 * 0＝ぜんぶ狙いどおり / 1＝ほかの制約も落とす対照がある / 2＝狙いが落ちない対照がある（測りが数えていない。§15）。
 */
import { runPart } from "./breaks_run.mjs";

process.exitCode = runPart(1);
