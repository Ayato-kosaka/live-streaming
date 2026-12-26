/**
 * 対照（`checks.mjs` の `BREAKS`）を当てて回す中身。`v4sim_breaks_selftest.mjs`（店の出現のほか全部）と
 * `v4sim_breaks_shops_selftest.mjs`（店の出現）が、同じこの1つを呼ぶ。
 *
 * **2本に分けてあるのは、1本の上限（300秒。`python/selftest_runner.py`）のため。** 店の時刻表の対照は1つで数十秒かかり、
 * 1本にまとめると、混んだ GitHub の箱で上限に当たった（2026-12-26 の #2067 と master の2回。手元では 144秒）。
 * 分け目は制約の軸（`axis`）の「店の出現」だけで、当てはまらないものは全部もう片方が回す。だから、対照を足しても漏れない。
 */
import { cloneK } from "./k.mjs";
import { BREAKS, CHECKS, evaluate, plainCtx, runBreak } from "./checks.mjs";

const SHOPS = new Set(CHECKS.filter((c) => c.axis === "店の出現").map((c) => c.id));

/**
 * @param {boolean} shops 店の出現の対照を回すか（false なら、それ以外の全部）
 * @return {number} 終了コード（0＝ぜんぶ狙いどおり / 1＝ほかの制約も落とす / 2＝狙いが落ちない）
 */
export function runBreaks(shops) {
  /* 壊した番号を1度も読まない型の結果は、素の値と同じになるので使い回す（`checks.mjs` の `makeCtx`） */
  const plain = plainCtx();
  const baseFails = new Set(evaluate(cloneK(), false, plain).filter((r) => !r.ok).map((r) => r.id));
  const ids = Object.keys(BREAKS).filter((id) => SHOPS.has(id) === shops);
  const res = ids.map((id) => runBreak(id, baseFails, plain));
  const dead = res.filter((r) => !r.targetFailed).map((r) => r.id);
  const wide = res.filter((r) => r.targetFailed && !r.ok).map((r) => `${r.id}（ほかに ${r.extra.join("・")}）`);
  console.log(`対照 ${res.length}: 狙いどおり ${res.filter((r) => r.ok).length}・狙いが落ちない ${dead.length}・ほかも落とす ${wide.length}`);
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
