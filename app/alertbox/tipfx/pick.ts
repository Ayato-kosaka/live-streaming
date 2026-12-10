/**
 * 通知1件に、どの配信エフェクトを重ねるか（決定の記録 0036・0038）。**決めるのはここ1本。**
 *
 * - **島の応援（`isIslandTip`。通知の `id` の頭が `island-`）にだけ出す。** スパチャと Doneru には何も出さない
 * - 出すのは、応援した人が選んだ演出（支払い → 台帳 → アラートの1枚で運ばれてきた `effect`）。
 *   選ばなかった・知らない id なら、その額の段の演出（`defaultEffect`）。200 円より下の段には演出が無い（決定の記録 0039）
 *
 * 選んだ演出がその額で選べるかは、口（支払いを作る）と台帳を書く1本（Stripe が知らせてきた額）が確かめてある。
 * ここで額ともう一度突き合わせない: 机の「もう一度出す」は台帳に残った演出をそのまま出す（選べる形があとで変わっても、
 * その人が選んだものを出す）。ここで見るのは「知っている id か」だけ
 * - 「なし」（`TIP_FX_NONE`。決定の記録 0050）を選んだ1件には何も重ねない（名前・額・メッセージのアラートは出る）
 */
import { defaultEffect, isTipEffect, TIP_FX_NONE, type TipEffectId } from "@/site/content/tip";
import { isIslandTip } from "../connectors/sources";
import type { NotificationData } from "../types";

export function tipFxOf(n: NotificationData): TipEffectId | null {
  if (n.type !== "donation" || !isIslandTip(n)) return null;
  if (n.effect === TIP_FX_NONE) return null;
  return isTipEffect(n.effect) ? n.effect : defaultEffect(n.amount);
}
