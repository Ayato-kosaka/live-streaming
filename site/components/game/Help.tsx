"use client";

/**
 * **「？」と、「？」を見出しに持つパネル。**
 *
 * 施設のパネル（かまど・市場・レシピ屋・おつかい・持ち物・料理図鑑・建設クエスト・きせかえ小屋）は、
 * 見出しの右に丸い「？」を1つ持つ（decisions2 1-1）。押すと、その場に小さな吹き出しで
 * 「何ができるか・どうすると何が起きるか」を2〜3文（字は `words.ts` の `HELP`）。
 *
 * 閉じかたは3つ: もう一度押す・吹き出しの外を押す・Esc。**Esc は吹き出しだけを閉じる**
 * （パネルまで閉じない。パネルの Esc は遊ぶ層 `PlayLayer.tsx` が窓で聞いているので、その前で止める）。
 *
 * `Panel` は `ui.tsx` の `Sheet` と同じ形（同じ class・同じフォーカスの置きかた）に、見出しの「？」を足したもの。
 * 統合で `Sheet` が `help` を受け取れるようになったら、`Panel` はそちらへ寄せて消してよい。
 */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/ui/IconCore";
import { helpLabel } from "./words";
import "@/app/css/gamepanel.css";

export function Help({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);

  /* 吹き出しの「しっぽ」を、押した「？」の真下に合わせる（吹き出しはパネルの幅で出す） */
  const aim = useCallback(() => {
    const b = btn.current;
    const t = tip.current;
    if (!b || !t) return;
    const bb = b.getBoundingClientRect();
    /* 巻く板（メニュー）の中では、吹き出しを画面に貼って出す（板の枠で切られないように）。
       位置は押した「？」の真下・右をそろえ、画面の端から 8px は空ける */
    if (getComputedStyle(t).position === "fixed") {
      const top = Math.round(bb.bottom + 8);
      const right = Math.round(Math.max(8, window.innerWidth - bb.right - 4));
      t.style.top = `${top}px`;
      t.style.right = `${right}px`;
      /* 祖先に transform などがあると、fixed はその箱が基準になる。置けた位置との差を足し戻す */
      const got = t.getBoundingClientRect();
      const dy = got.top - top;
      const dx = window.innerWidth - got.right - right;
      if (Math.abs(dy) > 0.5) t.style.top = `${Math.round(top - dy)}px`;
      if (Math.abs(dx) > 0.5) t.style.right = `${Math.round(right - dx)}px`;
    }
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
      /* パネルまで閉じないよう、窓（遊ぶ層）へ届く前に止める */
      e.stopPropagation();
      e.preventDefault();
      setOpen(false);
      btn.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key, true);
    window.addEventListener("resize", aim);
    /* 板を巻いたら、画面に貼った吹き出しも「？」について行く */
    window.addEventListener("scroll", aim, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", aim);
      window.removeEventListener("scroll", aim, true);
    };
  }, [open, aim]);

  return (
    <span className="gp-help" ref={box}>
      <button
        type="button"
        ref={btn}
        className={open ? "gp-q is-on" : "gp-q"}
        aria-expanded={open}
        aria-controls={id}
        aria-label={helpLabel(name)}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden>？</span>
      </button>
      <span id={id} ref={tip} className="gp-tip" role="note" hidden={!open}>
        {children}
      </span>
    </span>
  );
}

/**
 * 施設のパネル（下から出る紙。広い画面は右下に浮いた紙）。見出しの右に「？」（`help` を渡したとき）
 */
export function Panel({
  title,
  help,
  helpName,
  onClose,
  children,
  wide,
  className,
  holdHeight,
}: {
  title: string;
  /** 「？」の吹き出しの字。渡さなければ「？」を置かない */
  help?: string;
  /** 「？」の読み上げに使う施設の名前（見出しが品の名前のとき。省けば見出し） */
  helpName?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  className?: string;
  /** 開いたときの高さで止める（タブを替えるたびに紙が伸び縮みして、タブの並びが上下しないように。中身は中で巻く） */
  holdHeight?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  const hold = useRef(holdHeight);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!hold.current || !el) return;
    el.style.height = `${Math.ceil(el.getBoundingClientRect().height)}px`;
  }, []);
  const cls = ["g-sheet", "gp-panel", wide ? "is-wide" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <>
      <div className="g-scrim" onClick={onClose} aria-hidden />
      <section className={cls} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <header className="g-sheet-head gp-head">
          <div className="gp-title">
            <h2>{title}</h2>
            {help && <Help name={helpName ?? title}>{help}</Help>}
          </div>
          <button className="g-close" onClick={onClose} aria-label="とじる">
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className="g-sheet-body">{children}</div>
      </section>
    </>
  );
}
