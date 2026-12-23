"use client";

/**
 * **段が替わった直後の押しを読まない守り。**
 *
 * 施設の画面は、一番の操作のボタンをいつも同じ所に出し、段ごとに働きを替える（「こたえる」→「つぎの問題」→「けっかを見る」→
 * 「通りにもどる」→「この店に入る」）。返事が来た瞬間にボタンが替わるので、続けて押した指が次の働きまで押し、答え合わせも次の問いも
 * 読まないうちに、何も選ばずに3問とも答え終わっていた（2026-12-23）。
 */

import { useCallback, useEffect, useRef } from "react";

/** 段が替わってから、押しを読み始めるまで（ミリ秒）。続けて押しているあいだは延びる */
export const TAP_MS = 400;
/** 延びる上限（ミリ秒）。続けて押していても、段が替わってからこれだけたてば必ず読む（延ばし続けると、いつまでも次へ進めない） */
export const TAP_CAP_MS = 1800;

/**
 * 段が落ち着いているか。
 * @param turn いまの段の鍵（替わると、そこから数え直す）
 * @return 押したときに聞く口（読んでよければ true。読まない押しは、待ちを `TAP_CAP_MS` まで延ばす）
 */
export function useSteady4(turn: string): () => boolean {
  const from = useRef(0);
  const born = useRef(0);
  useEffect(() => {
    from.current = born.current = performance.now();
  }, [turn]);
  return useCallback(() => {
    const t = performance.now();
    if (t - born.current >= TAP_CAP_MS) return true;
    if (t - from.current >= TAP_MS) return true;
    from.current = t;
    return false;
  }, []);
}
