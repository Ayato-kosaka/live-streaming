/**
 * **続けて押した指を受けない間**（VS-4-1。一歩ごとの思い出の1枚と、思い出の場面の「とじる」）。
 *
 * 売店で「1つ売る」を続けて押していると、板の上に出た1枚の金のボタンが同じ所に来て、見る前に閉じる。出てすぐの `QUIET_MS` は
 * 受けず、そのあいだに押されたら、その指が止まって `QUIET_MS` たつまで待つ。ただし出てから `CAP_MS` たてば必ず受ける
 * （押しても閉じない1枚にしない）。
 */

import { useEffect, useRef } from "react";

/** この間、押されなければ受ける */
export const QUIET_MS = 450;
/** 出てからこれだけたてば、続けて押していても受ける */
export const CAP_MS = 2500;

/**
 * 受けるかどうか（純粋な式）。受けなかった押しは `last` に残す
 * @param {{ born: number, last: number }} g 出た時刻と、受けなかった最後の押し
 * @param {number} now いま
 * @return {boolean} 受けるか
 */
export function tapPasses(g: { born: number; last: number }, now: number): boolean {
  if (now - g.born >= CAP_MS || now - Math.max(g.born, g.last) >= QUIET_MS) return true;
  g.last = now;
  return false;
}

/** 出たときから数える番。返り値を押したときに呼び、true のときだけ閉じる */
export function useTapGuard(): () => boolean {
  const g = useRef({ born: Number.POSITIVE_INFINITY, last: 0 });
  useEffect(() => {
    g.current = { born: performance.now(), last: 0 };
  }, []);
  return () => tapPasses(g.current, performance.now());
}
