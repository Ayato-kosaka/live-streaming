"use client";

/**
 * **板の中から開く1枚の札**（受け取った・確かめる）。幕・置き場・戻る・外を押せなくする、をまとめて持つ。
 *
 * `body` の直下に出す。前は施設ごとに同じ形を板の中へ手で書いていて（乗り場・編集所・付箋・ペットの家）、板の中では重なりの段が
 * 効かず、あとから出た思い出の1枚の下に隠れた。
 *
 * @param label 読み上げの名前
 * @param onClose 閉じる（幕を押す・戻る・Esc）。送っている途中で閉じられないなら `false` を返す
 * @param got 撮影と確かめの目印（`data-got`）
 */

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { InnerBack4 } from "./inner4";
import { Modal4 } from "./modal4";
import "./ui4.css";

export function GotCard4({ label, onClose, className, got, rare, children }: { label: string; onClose: () => void | false; className?: string; got?: string; rare?: boolean; children: ReactNode }) {
  return createPortal(
    <>
      <div className="st4-got-scrim" onClick={() => void onClose()} aria-hidden="true" />
      <div className={className ? `st4-got ${className}` : "st4-got"} role="dialog" aria-modal="true" aria-label={label} data-got={got} data-rare={rare ? "1" : undefined}>
        <Modal4 kind="got" />
        <InnerBack4 onClose={onClose} />
        {children}
      </div>
    </>,
    document.body,
  );
}
