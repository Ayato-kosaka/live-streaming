/**
 * **案内鳥の1行・小さい写真が、上の段で取っている背**（あいだの 8 を含む）を `:root` の `--p4-tip-room` に渡す（記録 #432）。
 * 下に出すもの（コインの +N・板の上の知らせ）はこの分だけ下がり、字に重ならない（`isle4.css`・`ui4.css`）。
 * 1行の背は字の折れ方で替わるので、決まった数で空けない。同時に出るのは1つだけ（`story/Tips4.tsx` の `quiet`）
 */

import { useEffect, useState } from "react";

/** 1行と、その下に出すもののあいだ（px） */
const GAP = 8;

/**
 * @return 1行の箱に付ける ref
 */
export function useTipRoom4(): (el: HTMLElement | null) => void {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!el) return;
    const root = document.documentElement;
    /* 出入りの動き（transform）の途中でも、落ち着いた大きさを読む */
    const put = () => root.style.setProperty("--p4-tip-room", `${el.offsetHeight + GAP}px`);
    put();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(put);
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      root.style.removeProperty("--p4-tip-room");
    };
  }, [el]);
  return setEl;
}
