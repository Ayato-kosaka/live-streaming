// 机の「もう一度出す」（`POST /fund/replay` → `GET /alertbox/{合言葉}/replay`）で拾った1件を、アラートの通知に組む（#1516）

import type { AlertboxReplay } from "../api.utils";
import type { DonationNotification, SuperChatNotification } from "../types";
import { toIslandNotification } from "./IslandTipConnector";
import { ISLAND_ID_PREFIX } from "./sources";

/**
 * もう一度出す1件 → アラートの通知。**ふつうに届いたときと同じ形で組む**（出どころで額の後ろの字が分かれるため。決定の記録 0033）:
 *
 * - `island`（島の投げ銭）: つなぎ口と同じ `toIslandNotification` で組み、`id` の頭を `island-` にする（`isIslandTip` が島と見る。
 *   額は呼び名で出る）。`island-replay-<印>` にして、つなぎ口の `island-<seq>` と混ざらないようにする
 * - `donation`（Doneru）: Doneru が送ってくる形（額は円）
 * - `superchat`: `YouTubeConnector.ts` の JPY のときの形（通貨の字は「円」）。台帳の額は円なので、通貨の字も円にする
 *
 * **どれも `test: true`。** 立てないと `handleNotification` が台帳へもう1件書き込み（`postAlertboxSuperchat`）、
 * もう一度出すたびに貯金箱が伸びる（`index.tsx` の説明）
 * @param {number} seq 口が付けた印（サーバーの時刻）
 * @param {NonNullable<AlertboxReplay["show"]>} show 口が台帳から組んだ名前・額・本文
 * @return {DonationNotification | SuperChatNotification} 列に積む通知（`id` を持つ2つのどちらか）
 */
export function toReplayNotification(
  seq: number,
  show: NonNullable<AlertboxReplay["show"]>
): DonationNotification | SuperChatNotification {
  if (show.kind === "island")
    return {
      /* 台帳に残った演出もそのまま（同じ演出で出す。決定の記録 0038） */
      ...toIslandNotification({ seq, who: show.who, yen: show.yen, text: show.text, at: 0, effect: show.effect }),
      id: `${ISLAND_ID_PREFIX}replay-${seq}`,
      test: true,
    };
  if (show.kind === "donation")
    return {
      id: `replay-${seq}`,
      type: "donation",
      amount: show.yen,
      assetID: null,
      message: show.text,
      messageType: 1,
      nickname: show.who,
      test: true,
    };
  return {
    id: `replay-${seq}`,
    type: "superchat",
    amount: show.yen,
    currency: "円",
    jpy: show.yen,
    message: show.text,
    nickname: show.who,
    test: true,
  };
}
