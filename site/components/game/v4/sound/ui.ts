/**
 * **押す音。** 聞き手を document に1つだけ置き、全部のボタンに付ける（ボタンを1つずつ直さない）。
 *
 * - 型は4つ: 押す・決める・閉じる・断る。`data-snd="press|decide|close|deny|none"` を付ければ、それが勝つ
 * - 指が 8px より動いたら、なぞっただけなので鳴らさない。キーボードの Enter・Space は click で受ける
 * - 島の「決めるボタン」（`.play-act`）は、ここでは鳴らさない。合図が鳴らす（ふだんは `press`、採集は体が届いた瞬間の `shake1` ほか）
 */
import type { CueId } from "./cues";
import { ONE_MS, SLIP_PX } from "./mix";

export type UiKind = "press" | "decide" | "close" | "deny";
export const UI_CUE: Readonly<Record<UiKind, CueId>> = { press: "ui.press", decide: "ui.decide", close: "ui.close", deny: "deny" };

const HIT = "button,a[href],summary,label,select,[role=button],[role=tab],[role=switch],[data-snd],.u4-scrim";
const SHUT = new Set(["とじる", "閉じる", "もどる", "戻る", "やめる"]);

/** 音の型を決めるのに読む所だけ（自己テストは同じ形の物を渡す） */
export type Hit = Pick<Element, "matches" | "getAttribute" | "textContent"> & { disabled?: boolean };

/**
 * 押された物の型
 * @param el 押された物
 * @return 型（鳴らさないなら null）
 */
export function kindOf(el: Hit): UiKind | null {
  const want = el.getAttribute("data-snd");
  if (want) return want in UI_CUE ? (want as UiKind) : null;
  if (el.disabled || el.matches(".play-act")) return null;
  if (el.getAttribute("aria-disabled") === "true") return "deny";
  if (el.matches(".u4-x,.u4-scrim")) return "close";
  const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim();
  if (SHUT.has(name)) return "close";
  if (el.matches(".is-sub,[role=tab]")) return "press";
  return el.matches(".u4-btn,.is-gold,.lv4-btn") ? "decide" : "press";
}

/**
 * 聞き手を置く
 * @param doc 置く所
 * @param play 鳴らす
 * @return 外す関数
 */
export function hands(doc: Document, play: (k: UiKind) => void): () => void {
  let from: { x: number; y: number; el: Element } | null = null;
  let last = -1e9;
  const hit = (e: Event): Element | null => (e.target as Element | null)?.closest?.(HIT) ?? null;
  const go = (el: Element) => {
    const k = kindOf(el as Element & { disabled?: boolean });
    last = performance.now();
    if (k) play(k);
  };
  const down = (e: PointerEvent) => {
    const el = hit(e);
    from = el && e.button === 0 ? { x: e.clientX, y: e.clientY, el } : null;
  };
  const up = (e: PointerEvent) => {
    const f = from;
    from = null;
    if (f && hit(e) === f.el && Math.hypot(e.clientX - f.x, e.clientY - f.y) <= SLIP_PX) go(f.el);
  };
  const drop = () => {
    from = null;
  };
  /* 指で押した click は、直前の pointerup でもう鳴らした。ここはキーボードの分だけ（detail が 0） */
  const click = (e: MouseEvent) => {
    const el = e.detail === 0 && performance.now() - last > ONE_MS ? hit(e) : null;
    if (el) go(el);
  };
  const o = { capture: true, passive: true } as const;
  doc.addEventListener("pointerdown", down, o);
  doc.addEventListener("pointerup", up, o);
  doc.addEventListener("pointercancel", drop, o);
  doc.addEventListener("click", click, o);
  return () => {
    doc.removeEventListener("pointerdown", down, o);
    doc.removeEventListener("pointerup", up, o);
    doc.removeEventListener("pointercancel", drop, o);
    doc.removeEventListener("click", click, o);
  };
}
