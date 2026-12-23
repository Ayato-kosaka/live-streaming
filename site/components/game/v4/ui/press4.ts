"use client";

/**
 * **島の上のボタンの押し方。**（VU-90）歩きながら、もう片方の親指でも押せるようにする。
 *
 * ブラウザは、1本目の指が触れているあいだ、2本目の指に click を出さない。スティックで歩きながら「トマトを拾う」を押すと、
 * 押した指には pointerdown と pointerup だけが届き、click だけを待つボタンは何もしなかった。
 *
 * - 指・ペン: 押した指がボタンの中で離れたら、その場で実行する。すぐあとの click は、2回目として捨てる
 * - マウス: いままでどおり click
 * - キーボード・読み上げ（`detail` が 0 の click）: いつでも実行する
 * - 押しているあいだ `data-down` を付ける（2本目の指では `:active` が立たないので、押した見た目はこれで描く。`sending4.css`）
 */

import { useRef, type MouseEvent, type PointerEvent } from "react";

/** ボタンのふちから、これだけ外で離しても押したことにする（px） */
const SLOP = 8;
/** 指で実行したあと、同じ押下から来る click を捨てる長さ */
const GHOST_MS = 700;

/** 指で押した分の click と、焦点が移るのを止める（ボタンが消えたあとの click が、下の板に当たらない） */
const eat = (e: Event) => {
  if (e.cancelable) e.preventDefault();
};

/**
 * @param run 押したときにすること
 * @param after 指かマウスで押したあとにすること（島へ焦点を返すなど。キーボードで押したときは呼ばない）
 * @return ボタンに付ける受け手
 */
export function usePress4(run: () => void, after?: () => void) {
  const live = useRef({ run, after });
  live.current = { run, after };
  const down = useRef<number | null>(null);
  const did = useRef(-Infinity);
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === "mouse" || e.currentTarget.disabled) return;
      down.current = e.pointerId;
      e.currentTarget.setAttribute("data-down", "");
      e.currentTarget.addEventListener("touchend", eat, { once: true, passive: false });
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      if (down.current !== e.pointerId) return;
      down.current = null;
      e.currentTarget.removeAttribute("data-down");
      const r = e.currentTarget.getBoundingClientRect();
      if (e.clientX < r.left - SLOP || e.clientX > r.right + SLOP || e.clientY < r.top - SLOP || e.clientY > r.bottom + SLOP) return;
      did.current = performance.now();
      live.current.run();
      live.current.after?.();
    },
    onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => {
      if (down.current !== e.pointerId) return;
      down.current = null;
      e.currentTarget.removeAttribute("data-down");
    },
    onClick: (e: MouseEvent<HTMLButtonElement>) => {
      if (e.detail !== 0 && performance.now() - did.current < GHOST_MS) return;
      live.current.run();
      if (e.detail !== 0) live.current.after?.();
    },
  };
}
