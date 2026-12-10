/**
 * **転売だけを続けたときの、1日の最大の利益**（依頼 3章「単純な転売」への備え。提案書 8-2 の数の元）。
 *
 *   node --no-warnings tools/game/econ_v3/resale.mjs        # 推奨の案（B）
 *   node --no-warnings tools/game/econ_v3/resale.mjs A
 *   node --no-warnings tools/game/econ_v3/resale.mjs B 1.2   # 調理の出来（★）で売値を最大 1.2 倍にしたとき（提案書 Q9 b）
 *
 * 材料を売店で全部買い（価値の 1.0 倍）、作ってすぐ売店に売る、だけを1日続ける。全レシピを持ち、かまどは1つと5つで見る。
 * 同じ料理の値下げ（sim.mjs の dishPrice と同じ式）で、利益が出なくなった皿で止める。料理が別の料理の材料に
 * なることは無いので、多段の加工は起きない。
 */
import { loadContent } from "./content.mjs";
import { makeModels } from "./models.mjs";

const content = loadContent();
const M = makeModels(content)[process.argv[2] ?? "B"];
const starMul = Number(process.argv[3] ?? 1);
const d = M.stall.decay;
const priceAt = (sell, sold) => (d ? Math.max(1, Math.round(sell * Math.max(d.floor, 1 - d.perUnit * Math.max(0, sold - (d.free ?? 0))))) : sell);

let profit = 0;
let plates = 0;
const secBy = { 1: 0, 5: 0 };
for (const r of content.recipes) {
  const R = M.recipes[r.slug];
  const cost = r.input;
  for (let sold = 0; sold < 500; sold++) {
    const g = priceAt(Math.round(R.sell * starMul), sold) - cost;
    if (g <= 0) break;
    profit += g;
    plates++;
    for (const s of [1, 5]) secBy[s] += Math.max(R.wallSec / s, R.attnSec);
  }
}
console.log(`転売だけの1日の最大の利益: ${profit} コイン（${plates} 皿）`);
console.log(`かかる操作の時間: かまど1つ ${(secBy[1] / 3600).toFixed(1)} 時間・かまど5つ ${(secBy[5] / 3600).toFixed(1)} 時間（1時間あたり ${Math.round(profit / (secBy[5] / 3600))} コイン）`);
