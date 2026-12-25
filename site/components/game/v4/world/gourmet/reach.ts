/**
 * **店・屋台に「届いた」と言える近さ。**（VU-103）立つ点からでも、店の足元の広さからでも、近いほうで測る。4方向のどこから
 * 着いても入れる（前は立つ点からだけ測り、屋台の裏に着いた人は「拾う」しか押せなかった）。
 *
 * 描き手（`scene.ts`）と層（`Layer.tsx`）が同じこれを読む。画面を知らない関数だけを置く
 */

/** 足元の広さのふちから、届く長さ（島の単位。縦は 1.4 倍に数える） */
export const SHOP_REACH4 = 78;

/**
 * 届く長さに対する、いまの遠さの割合。
 * @param s 店の足元のまん中と広さ
 * @param stand 立つ点
 * @param me 主人公
 * @return 1 未満なら届いている
 */
export function shopReach4(s: { at: readonly [number, number]; w: number; d: number }, stand: readonly [number, number], me: { x: number; y: number }): number {
  const edge = Math.hypot(Math.max(0, Math.abs(me.x - s.at[0]) - s.w / 2), Math.max(0, Math.abs(me.y - (s.at[1] - s.d / 2)) - s.d / 2) * 1.4);
  const door = Math.hypot(me.x - stand[0], (me.y - stand[1]) * 1.4);
  return Math.min(edge, door) / SHOP_REACH4;
}
