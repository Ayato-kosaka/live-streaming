/**
 * **断りの1行。**（どの操作が、なぜ断られたかを、遊ぶ人の言葉で言う）
 *
 * 操作の名前は必ず渡す。「もう無い」は、市場では売り切れ、受け取りでは受け取り済みの話になる。前は名前を渡さずに呼べたので、
 * 受け取りの断りが「その品は、もう売り切れました。」と出た（2026-12-23 の総点検）。
 *
 * 操作の名前と理由の綴りは口の表（`functions/src/game/v4/why4.ts`）が正で、ここは型だけを読む。
 * **いまは受け口だけ。** 言い方は `screens/reply4.ts` の表をそのまま引く。施設・物語・着せ替えに散った表を、ここの操作ごとの表に
 * 集めるときも、呼ぶ側はこの形のまま変えなくてよい
 */

import type { Op4 } from "../../../../functions/src/game/v4/why4";
import type { Why4 } from "./api4";
import { why4 as sayWhy4 } from "./screens/reply4";

export type { Op4 };

/**
 * 断りの1行。
 * @param op 断られた操作
 * @param why 断りの理由（開いたままの前の画面が、まだ知らない理由を受け取ることもある。そのときも、いつもの1行を返す）
 * @return 遊ぶ人に出す1行
 */
export const why4 = (op: Op4, why: Why4): string => sayWhy4(why, op);
