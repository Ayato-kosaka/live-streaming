"use client";

import { useEffect, type RefObject } from "react";

/**
 * **スマホの文字の板（ソフトキーボード）が出ても、金額と「内容を確認する」を隠さない。**
 *
 * 金額とメッセージの紙は、いちばん下に金額と押しどころの帯（`.tip-bar`）を持ち、帯は画面の下に貼り付く
 * （`position: sticky; bottom: var(--tip-kb)`）。貼り付く先は**レイアウトの画面**の下で、iPhone の Safari と
 * いまの Android の Chrome は、板が出ても**見えている範囲（visualViewport）だけ**が縮む。そのままだと帯は板の裏に入る。
 *
 * だから、見えている範囲の下ふちとレイアウトの画面の下ふちの差（＝板の背）を `--tip-kb` に入れて、帯を持ち上げる。
 * 板が出た瞬間（見えている範囲が縮んだとき）に、打っている欄が帯の裏に入っていたら、欄が帯の上に出るまで送る。
 * **送るのは縮んだときだけ。** 人が送っているあいだに引き戻さない（`docs/island-standards.md` 33.11）。
 *
 * 見えている範囲が縮まない端末（レイアウトごと縮む Android の一部）は、差が 0 のままで帯は縮んだ画面の下に付く。
 * `visualViewport` の無い古い端末も 0 のまま（帯は画面の下。板の裏に入ることがある）。
 *
 * @param box 帯を持つ紙。`--tip-kb` はここに置く（紙の外へ漏らさない）
 * @param bar 帯
 */
export function useKeyboardGap(box: RefObject<HTMLElement | null>, bar: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const vv = typeof window === "undefined" ? null : window.visualViewport;
    const el = box.current;
    if (!vv || !el) return;
    let raf = 0;
    let lastH = vv.height;
    const put = () => {
      raf = 0;
      const gap = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      el.style.setProperty("--tip-kb", `${gap}px`);
      const shrank = vv.height < lastH - 1;
      lastH = vv.height;
      if (!shrank) return;
      /* 板が出た。打っている欄が帯の裏に入っていたら、帯の上に出す */
      const f = document.activeElement;
      const b = bar.current;
      if (!(f instanceof HTMLElement) || !b || !el.contains(f) || !/^(INPUT|TEXTAREA)$/.test(f.tagName)) return;
      const top = b.getBoundingClientRect().top;
      const r = f.getBoundingClientRect();
      const over = Math.min(r.bottom, r.top + 120) - (top - 12);
      if (over > 0) window.scrollBy(0, over);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(put);
    };
    put();
    vv.addEventListener("resize", on);
    vv.addEventListener("scroll", on);
    return () => {
      vv.removeEventListener("resize", on);
      vv.removeEventListener("scroll", on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [box, bar]);
}

/** 動きを減らす設定か。**描いたあとに読む**（書き出しの面では分からないので、初めは「減らさない」と同じ絵で出す） */
export function quiet(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}
