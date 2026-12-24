"use client";

/**
 * **送れる画面の中の1つを、見える所へ持ってくる。**（選んだ形で開いた品 `Target4.tsx`・火にかけたコンロ `StoveRow4.tsx`）
 *
 * 見えていれば動かさない。**待っている人の返事が要るもの**（調理中のコンロ・合図・できた料理）が画面にあるあいだは、開いたときの
 * 送りをしない: 置く側が `data-hold4` を付ける。台所で調理中に開き直すと、下の並びの依頼の品まで送られ、押すコンロが画面の外で
 * 光って、そのままこげた（2026-12-23・記録 #437）。
 */

/** 並びの下の端の、薄く消える帯の高さ（ここに掛かるものは見えない。px） */
export const SEEN_PAD4 = 40;
/** 上の端の余白（見出しにくっつけない。px） */
const HEAD_PAD = 8;

/** 上下の位置だけの箱 */
type Span4 = { top: number; bottom: number };

/**
 * 1つが、送る箱の見える範囲に入るまでに送る量。
 * @param one 見せたいもの
 * @param box 送る箱
 * @param mode `center`＝まん中へ・`top`＝上へ（続きを一緒に見せる）
 * @return 送る量（px。見えていれば 0）
 */
export function shift4(one: Span4, box: Span4, mode: "center" | "top" = "center"): number {
  if (one.top >= box.top && one.bottom <= box.bottom - SEEN_PAD4) return 0;
  if (mode === "top") return one.top - box.top - HEAD_PAD;
  return (one.top + one.bottom) / 2 - (box.top + box.bottom) / 2;
}

/** その部品を送っている箱（無ければ null） */
export function boxOf4(el: HTMLElement): HTMLElement | null {
  let box = el.parentElement;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  return box;
}

/**
 * 見えていなければ、見える所まで送る。
 * @param el 見せたいもの
 * @param how `open`＝画面を開いたときの送り（返事を待っているものがあれば送らない）・`call`＝返事を待っているもの自身
 */
export function bring4(el: HTMLElement | null, how: "open" | "call"): void {
  const box = el && boxOf4(el);
  if (!el || !box) return;
  if (how === "open" && box.querySelector("[data-hold4]")) return;
  const one = el.getBoundingClientRect();
  const view = box.getBoundingClientRect();
  /* 施設の画面は、決めるボタンの帯が送る箱の下の端に重なっている。PC の帯は左の列に在るので、掛かるときだけ引く */
  const foot = box.querySelector(".pl4-foot")?.getBoundingClientRect();
  const over = foot && foot.left < one.right && foot.right > one.left;
  const by = shift4(one, { top: view.top, bottom: over ? Math.min(view.bottom, foot.top + SEEN_PAD4) : view.bottom }, how === "call" ? "top" : "center");
  if (by) box.scrollTop += by;
}

/** 開いたあと、絵が届いて並びの背が変わるのを見ている長さ（ミリ秒） */
const SETTLE_MS = 2500;

/**
 * 開いたときの送り。絵が届いて背が伸びると、送った先からずれるので、少しのあいだ追いかける（本人が触ったら、すぐやめる）。
 * @param el 見せたいもの
 * @return やめる口
 */
export function settle4(el: HTMLElement | null): () => void {
  bring4(el, "open");
  const box = el && boxOf4(el);
  if (!el || !box) return () => {};
  const again = () => bring4(el, "open");
  const touch = ["pointerdown", "wheel", "keydown"] as const;
  const stop = () => {
    box.removeEventListener("load", again, true);
    window.clearTimeout(id);
    touch.forEach((t) => window.removeEventListener(t, stop, true));
  };
  const id = window.setTimeout(stop, SETTLE_MS);
  /* 絵の `load` は上へ伝わらないので、下りの道で拾う */
  box.addEventListener("load", again, true);
  touch.forEach((t) => window.addEventListener(t, stop, true));
  return stop;
}
