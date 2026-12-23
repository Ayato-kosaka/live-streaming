"use client";

/**
 * **前に出ている板の印。** 板のいちばん外の箱の中に `<Modal4 />` を1つ置くと、その箱の外が押せず読まれなくなる（`inert4.ts`）。
 *
 * - 開いたとき、焦点が箱の外に残っていれば箱へ移す（中で先に選んでいれば触らない）
 * - 閉じたとき、焦点の行き先が無くなっていれば、開く前の場所へ返す
 */

import { useEffect, useRef } from "react";
import { shutOthers } from "./inert4";

export function Modal4() {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = mark.current?.parentElement;
    if (!root) return;
    const was = document.activeElement;
    const open = shutOthers(root);
    const t = window.requestAnimationFrame(() => {
      if (!root.isConnected || root.contains(document.activeElement)) return;
      if (!root.hasAttribute("tabindex")) root.setAttribute("tabindex", "-1");
      root.focus({ preventScroll: true });
    });
    return () => {
      window.cancelAnimationFrame(t);
      open();
      if (!(was instanceof HTMLElement) || !was.isConnected || was === document.body) return;
      const now = document.activeElement;
      if (!now || now === document.body || root.contains(now)) was.focus({ preventScroll: true });
    };
  }, []);
  return <span ref={mark} hidden data-modal4="" />;
}
