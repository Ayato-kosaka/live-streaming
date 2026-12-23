"use client";

/**
 * **板の中で開いた板・会話の上に重なる板の、戻ると Esc。**（VU-90）
 *
 * 品の詳しい板・受け取りの板・迎える確認・祝いのカードは、施設の画面の上にもう1枚重なる。前は段を持たず、端末の戻るや Esc で
 * 詳しい板だけ閉じるつもりが、施設ごと（会話なら島ごと）閉じていた。`<InnerBack4 onClose={…} />` を板の中に1つ置くと、
 * 戻るの段を1つ持ち（`backStack.ts`。名前は板ごとに別なので、下の板に相乗りしない）、Esc はいちばん上の板だけが受ける。
 */

import { useEffect, useId, useRef } from "react";
import { holdBack } from "../../backStack";

type Close = () => void | false;
/** 開いている板（下から）。Esc はいちばん上だけが受ける */
const open: { close: Close }[] = [];

function onKey(e: KeyboardEvent) {
  const top = open[open.length - 1];
  if (e.key !== "Escape" || e.isComposing || !top) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  top.close();
}

/**
 * 板の段を1つ持つ。
 * @param on 開いているか
 * @param close 閉じる。閉じられない（送っている途中）なら `false` を返す。段は残り、下の板も閉じない
 */
export function useInner4(on: boolean, close: Close): void {
  const id = useId();
  const live = useRef(close);
  live.current = close;
  useEffect(() => {
    if (!on) return;
    const me = { close: () => live.current() };
    open.push(me);
    if (open.length === 1) window.addEventListener("keydown", onKey, true);
    const free = holdBack(me.close, `inner:${id}`);
    return () => {
      open.splice(open.indexOf(me), 1);
      if (!open.length) window.removeEventListener("keydown", onKey, true);
      free();
    };
  }, [on, id]);
}

/** `useInner4` を、出し分ける板の中に置く形（何も描かない） */
export function InnerBack4({ onClose }: { onClose: Close }): null {
  useInner4(true, onClose);
  return null;
}
