"use client";

/**
 * **前に出ている板の印。** 板（`aria-modal` の箱）の中に `<Modal4 kind="…" />` を1つ置くと、
 *
 * - その箱の外が押せず読まれなくなる（`inert4.ts`）
 * - 開いているあいだ「いま前にある層」の列に載る（`layer4.ts`。思い出・案内鳥の1行・知らせ・祝いが、待つか出るかがこれで決まる）
 * - 開いたとき、焦点が箱の外に残っていれば箱へ移す（中で先に選んでいれば触らない）
 * - 閉じたとき、焦点の行き先が無くなっていれば、開く前の場所へ返す
 */

import { useLayoutEffect, useRef } from "react";
import { shutOthers } from "./inert4";
import { pushLayer4, type Rule4, type Stage4 } from "./layer4";

/**
 * @param kind 層の種類
 * @param but この1枚だけ、規則と違うところ（描き直しで変えない）
 */
export function Modal4({ kind, but }: { kind: Stage4; but?: Partial<Rule4> }) {
  const mark = useRef<HTMLSpanElement>(null);
  const rule = useRef(but);
  /* 開く前に焦点のあった所（中のボタンの autoFocus が先に動くので、描いているあいだに控える） */
  const from = useRef(typeof document === "undefined" ? null : document.activeElement);
  /* 描く前に載せる（1こまでも、待つはずのものを先に見せない） */
  useLayoutEffect(() => {
    const root = mark.current?.parentElement;
    if (!root) return;
    const was = from.current;
    const open = shutOthers(root);
    const off = pushLayer4({ kind, but: rule.current, box: root });
    const t = window.requestAnimationFrame(() => {
      if (!root.isConnected || root.contains(document.activeElement)) return;
      if (!root.hasAttribute("tabindex")) root.setAttribute("tabindex", "-1");
      root.focus({ preventScroll: true });
    });
    return () => {
      window.cancelAnimationFrame(t);
      off();
      open();
      if (!(was instanceof HTMLElement) || !was.isConnected || was === document.body) return;
      const now = document.activeElement;
      if (!now || now === document.body || root.contains(now)) was.focus({ preventScroll: true });
    };
  }, [kind]);
  return <span ref={mark} hidden data-modal4={kind} />;
}
