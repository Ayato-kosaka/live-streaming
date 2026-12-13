"use client";

/**
 * **島のくらし Ver.4 の板の「？」と、「？」を右に持つ見出し。**（V-X03-2。`docs/island-standards.md` §33.13）
 *
 * 板の見出しの右に丸い「？」を1つ置く。押すと、見出しのすぐ下に吹き出しで2〜3文（字は `help4.ts` の `HELP4`）。
 * 閉じかたは3つ: もう一度押す・吹き出しの外を押す・Esc。**Esc は吹き出しだけを閉じる**（板を包むシートまで閉じない）。
 *
 * 形と動きは、いまの版の「？」（`components/game/Help.tsx`）と同じ。いまの版の字の表（`words.ts`）と
 * パネルの CSS を Ver.4 の板に持ち込まないため、Ver.4 の板のぶんをここに分けて持つ。
 */

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { HELP4, help4Label, type Help4Id } from "./help4";
import "./help4.css";

/** 「？」と吹き出し。吹き出しは見出しの行の下に、板（いちばん近い `section`）の中身の幅で出る */
export function Help4({ id }: { id: Help4Id }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const box = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);

  /*
   * 吹き出しの幅を板の中身の幅にそろえ（見出しの行が字の幅しか無い板でも、細く折れないように）、板の中身の右端と
   * 画面の端から 8px の、近いほうを越えないように左へ寄せる。
   * そのうえで「しっぽ」を、押した「？」の真下に合わせる
   */
  const aim = useCallback(() => {
    const b = btn.current;
    const t = tip.current;
    if (!b || !t) return;
    const card = t.closest("section");
    let edge = window.innerWidth - 8;
    if (card) {
      const cs = getComputedStyle(card);
      const inner = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      t.style.width = `${Math.max(200, Math.min(400, Math.round(inner)))}px`;
      edge = Math.min(edge, card.getBoundingClientRect().right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight));
    }
    t.style.left = "0px";
    const over = t.getBoundingClientRect().right - edge;
    if (over > 0) t.style.left = `${-Math.round(over)}px`;
    const bb = b.getBoundingClientRect();
    const tb = t.getBoundingClientRect();
    const x = Math.min(tb.width - 22, Math.max(22, bb.left + bb.width / 2 - tb.left));
    t.style.setProperty("--tail", `${Math.round(x)}px`);
  }, []);

  useEffect(() => {
    if (!open) return;
    aim();
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      /* 板を包むシートまで閉じないよう、窓へ届く前に止める */
      e.stopPropagation();
      e.preventDefault();
      setOpen(false);
      btn.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key, true);
    window.addEventListener("resize", aim);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", aim);
    };
  }, [open, aim]);

  return (
    <span className="hp4" ref={box}>
      <button
        type="button"
        ref={btn}
        className={open ? "hp4-q is-on" : "hp4-q"}
        aria-expanded={open}
        aria-controls={tipId}
        aria-label={help4Label(id)}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden>？</span>
      </button>
      <span id={tipId} ref={tip} className="hp4-tip" role="note" hidden={!open}>
        {HELP4[id]}
      </span>
    </span>
  );
}

/**
 * 板の見出しと、その右の「？」。見出しの字と id・class は板がいままで使っていたものをそのまま渡す
 * （`aria-labelledby` で板の名前になる見出しに、「？」の読み上げを混ぜない）
 */
export function Head4({ id, help, className = "lv4-h", as: Tag = "h2", children }: {
  id?: string;
  help: Help4Id;
  className?: string;
  as?: "h2" | "h3";
  children: ReactNode;
}) {
  return (
    <div className="hp4-head">
      <Tag id={id} className={className}>{children}</Tag>
      <Help4 id={help} />
    </div>
  );
}
