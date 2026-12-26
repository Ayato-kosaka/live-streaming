/**
 * 島のくらし Ver.4 の数値の試算の、**対照を回すところ**。`v4sim_breaks_selftest.mjs` と `v4sim_breaks_rest_selftest.mjs` が、
 * `checks.mjs` の `BREAKS` を分けて受け持つ。どの対照も、必ずどちらか1本が回す（前の半分に入らないものは全部、後ろの半分）。
 *
 * 2本に分けているのは、1本だと手元で88秒・CI で117〜158秒かかり、CI の機械が全体に1.7倍遅かった日に、
 * 回し役の1本の上限（300秒）を越えたため（2026-12-27。master と PR #2068 の両方）。
 */
import { cloneK } from "./k.mjs";
import { BREAKS, evaluate, plainCtx, runBreak } from "./checks.mjs";

export const PARTS = 2;
/**
 * 時間がそろうように分ける。49本で約96秒のうち、BAL-46 が34秒・BAL-48 が16秒で、残りは1本1秒ほど（2026-12-27 に手元で測った）。
 * 前の半分は BAL-46 と、残りの4本に1本。後ろの半分は、それ以外の全部。
 */
const LONGEST = "BAL-46";
const partOf = (id, i) => (id === LONGEST || i % 4 === 0 ? 0 : 1);

/** `part` 番目（0 から）の対照を回して字にし、呼んだ見張りが終了コードにする数を返す（意味は見張りの頭に書いてある） */
export function runPart(part) {
  /* 壊した番号を1度も読まない型の結果は、素の値と同じになるので使い回す（`checks.mjs` の `makeCtx`） */
  const plain = plainCtx();
  const baseFails = new Set(evaluate(cloneK(), false, plain).filter((r) => !r.ok).map((r) => r.id));
  const all = Object.keys(BREAKS);
  const ids = all.filter((id, i) => partOf(id, i) === part);
  const res = ids.map((id) => runBreak(id, baseFails, plain));
  const dead = res.filter((r) => !r.targetFailed).map((r) => r.id);
  const wide = res.filter((r) => r.targetFailed && !r.ok).map((r) => `${r.id}（ほかに ${r.extra.join("・")}）`);
  console.log(`対照 ${all.length} のうち ${res.length}（${part + 1}/${PARTS}）: 狙いどおり ${res.filter((r) => r.ok).length}・狙いが落ちない ${dead.length}・ほかも落とす ${wide.length}`);
  if (!ids.length || dead.length) {
    console.log(`\n数えるものが無い（2）: ${dead.length ? `狙いが落ちない対照: ${dead.join(" ")}` : "対照が1つも無い"}`);
    return 2;
  }
  if (wide.length) {
    console.log(`\n見つかった（1）: ほかの制約も落とす対照: ${wide.join(" ")}`);
    return 1;
  }
  console.log("\nぜんぶ通った（0）");
  return 0;
}
