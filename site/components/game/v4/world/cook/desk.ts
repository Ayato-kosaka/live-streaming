/**
 * **コンロの前と、決めるボタンのあいだの小さい置き場。** `act`（右下の決めるボタン）は部品の外で呼ばれるので、いまの台の段と、
 * 押されたときにすることを、ここに1つだけ置く
 */

import { useSyncExternalStore } from "react";
import type { StoveFace4 } from "./useStoves4";

export type Desk4 = {
  faces: readonly StoveFace4[];
  /** 台を押した（段に合わせて、見る・取る・片づける・選ぶ） */
  press: (no: number) => void;
  /** 中庭が画面に見えているか（見えていれば、できた・こげたは台の上の皿と泡が見せる） */
  seen: () => boolean;
};
let now: Desk4 | null = null;
let sig = "";
let rev = 0;
const ears = new Set<() => void>();
function tell(): void {
  const next = now ? now.faces.map((f) => f.kind).join() : "";
  if (next === sig) return;
  sig = next;
  rev++;
  for (const f of [...ears]) f();
}
/** 部品が書く。返す関数で、自分が書いた分だけ消す */
export function setDesk(d: Desk4): () => void {
  now = d;
  tell();
  return () => {
    if (now !== d) return;
    now = null;
    queueMicrotask(tell);
  };
}
export const deskNow = (): Desk4 | null => now;
const hear = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
/** どれかの台の段が替わるたびに増える数（島の画面が、決めるボタンの字を引き直す） */
export const useDesk4 = (): number => useSyncExternalStore(hear, () => rev, () => 0);

const LAST = "game4:last-dish";
const SEEN = "game4:stoves-seen";
const get = (k: string): string | null => {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
};
const put = (k: string, v: string): void => {
  try {
    window.localStorage.setItem(k, v);
  } catch {
    /* 置けない端末では、このページのあいだだけ覚える */
  }
};
let lastDish: string | null = null;
/** 最後に火にかけた料理（選び口がはじめに選んでおく） */
export const readLast = (): string | null => (lastDish ??= get(LAST));
export const keepLast = (dish: string): void => put(LAST, (lastDish = dish));
/** 前に見た台の数（増えていたら、布が外れるところを見せる） */
export const readSeen = (): number => Number(get(SEEN)) || 0;
export const keepSeen = (n: number): void => put(SEEN, String(n));
