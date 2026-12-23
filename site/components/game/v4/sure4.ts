/**
 * **返事だけが消えた操作の結果を、受け取り直す。**（VU-91）
 *
 * 口は受け取りを済ませたのに返事が途中で消えると、画面は「届きませんでした。もう一度」と言ったあと、読み直したくらしだけを映した。
 * 旅の荷物・できあがった料理・食事の結果は、中身を1度も見せないまま片づき、同じ所に出た次のボタン（「出発」）を押させていた。
 *
 * 口は同じ操作の番号に、前と同じ結果を返す（`functions/src/game/v4/engine.ts` の `ops`）。電波が戻ったのを読み出しで確かめてから、
 * **同じ番号で1回だけ**送り直す。届いていなかった操作は、このとき初めて行われる（押した人は待っているあいだで、2回分にはならない）。
 */

import type { Api4, Body4, Res4 } from "./api4";

/** 自分で送り直す・すぐ次を送る操作（鍋の合図・問いの答え・シャッター・着せ替え・休む・物語の手順）は、ここでは待たせない */
const OWN = /^(?:story|rest|wear|trial)\.|^(?:cook\.(?:show|step)|gourmet\.answer|photo\.shoot)$/;

/**
 * 操作を1つ送る。返事が消えたら、結果を受け取り直す
 * @param api 口
 * @param body 送る中身
 * @param op 操作の番号（この1回の押下で同じ）
 * @return 答え
 */
export async function sure4(api: Api4, body: Body4, op: string): Promise<Res4> {
  const r = await api.act(body, op);
  if (r.ok || r.why !== "down" || OWN.test(body.type)) return r;
  if (!(await api.me()).ok) return r;
  return api.act(body, op);
}
