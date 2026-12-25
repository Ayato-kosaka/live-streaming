/**
 * **ショートの付箋の書きかけと、送っているか。**（V-A06-6。`Fusen4.tsx` の書く板だけが使う）
 *
 * 板の外（この1枚）に持つ。素材を入れに戻っても、板を閉じても、書きかけが残る。
 *
 * **送っている印も、書きかけと同じ所に持つ。** 前は印だけが板の中に在り、送っているあいだに閉じて開き直すと、同じ書きかけの
 * まま「貼る」をもう一度押せて、同じ付箋が2枚並びえた（2026-12-25 の審査）。閉じているあいだに貼れなかったときは、
 * 板の中の1行が見えないので、呼んだ側が知らせで返せるように `hidden` を渡す。
 */
import { useEffect, useSyncExternalStore } from "react";
import { NO_VALS, type ShortVals } from "@/lib/shortNote";
import type { Sticky4 } from "../../sticky4";

export type Draft4 = {
  /** 宛先（空なら、並びの1つ目） */
  to: string;
  vals: ShortVals;
  link: string;
  /** 送っている（答えを待っている） */
  sending: boolean;
  /** 板の中に出す断りの1行 */
  err: string | null;
};

let now: Draft4 = { to: "", vals: NO_VALS, link: "", sending: false, err: null };
/** 書く板がいくつ出ているか（0 なら、断りを板の中に出しても見えない） */
let shown = 0;
const subs = new Set<() => void>();

export const draft4 = (): Draft4 => now;
export function setDraft4(p: Partial<Draft4>): void {
  now = { ...now, ...p };
  subs.forEach((f) => f());
}
const watch = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

/** 書く板が出た・消えた（消えたら、断りの1行も下げる） */
export function showDraft4(): () => void {
  shown++;
  return () => {
    shown--;
    if (!shown) setDraft4({ err: null });
  };
}

/** 読む（宛先を選ぶ札など、書く欄の外から） */
export const useDraftNow4 = (): Draft4 => useSyncExternalStore(watch, draft4, draft4);
/** 書く板から読む（出ているあいだを数える） */
export function useDraft4(): Draft4 {
  useEffect(showDraft4, []);
  return useDraftNow4();
}

/**
 * 1枚送る。**答えが来るまで、次の1枚は送らない**（板を開き直しても同じ）。貼れたら書きかけを空にし、貼れなかったら残す。
 * @param send 送るもの（`sendSticky4`。投げない）
 * @return 答えと、答えが来たときに書く板が閉じていたか（送っている最中なら null。何もしていない）
 */
export async function postDraft4(send: () => Promise<Sticky4>): Promise<{ r: Sticky4; hidden: boolean } | null> {
  if (now.sending) return null;
  setDraft4({ sending: true, err: null });
  const r = await send();
  const hidden = !shown;
  setDraft4(r.ok ? { sending: false, vals: NO_VALS, link: "" } : { sending: false, err: hidden ? null : r.say });
  return { r, hidden };
}
