"use client";

/**
 * **いま何が画面の前に出ているか。**（知らせ `notice.tsx` の置き場と、待つかどうかを決める。VU-45）
 *
 * | 口 | 使う人 |
 * | --- | --- |
 * | `useBoard4("full" | "world")` | 板の2つの型（`panel.tsx`）。開いているあいだ数える。知らせは押す所と選んだ品にかからない上の端へ移る |
 * | `useReading4()`・`<Reading4 />` | **読ませている板**（会話・思い出・受け取り・確かめ）。開いているあいだ、知らせを待たせる |
 * | `notify4(知らせ)` | 知らせの口を渡されていない画面（持ち物・島民レベル）が、断りの1行を出す |
 *
 * 描く側（`useNotices4`）は1つだけなので、ここは React の外に数を1つ持つ。
 */

import { useEffect, useSyncExternalStore } from "react";
import type { Notice4 } from "./notice";

export type Board4Kind = "full" | "world";

const boards: Board4Kind[] = [];
let readers = 0;
const subs = new Set<() => void>();
const pushers = new Set<(n: Notice4) => void>();

/** いまの形（`世の板:読ませている板`。字にするのは、同じなら描き直さないため） */
type Front = `${Board4Kind | "none"}:${"read" | "free"}`;
let front: Front = "none:free";
const settle = () => {
  const next: Front = `${boards[boards.length - 1] ?? "none"}:${readers > 0 ? "read" : "free"}`;
  if (next === front) return;
  front = next;
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

/**
 * 板が開いていることを数える（板の型が呼ぶ）。
 * @param kind 全画面か、世界を残す板か（閉じているあいだは null）
 */
export function useBoard4(kind: Board4Kind | null): void {
  useEffect(() => {
    if (!kind) return;
    boards.push(kind);
    settle();
    return () => {
      boards.splice(boards.lastIndexOf(kind), 1);
      settle();
    };
  }, [kind]);
}

/**
 * 読ませている板が開いていることを数える（そのあいだ、知らせは待つ）。
 * @param on 開いているか（部品の中で出し分けるとき）
 */
export function useReading4(on = true): void {
  useEffect(() => {
    if (!on) return;
    readers += 1;
    settle();
    return () => {
      readers -= 1;
      settle();
    };
  }, [on]);
}

/** `useReading4` を、出し分ける板の中に置く形（受け取りの板など。何も描かない） */
export function Reading4(): null {
  useReading4();
  return null;
}

/** いま前に出ているもの（描く側が読む） */
export function useFront4(): { board: Board4Kind | null; reading: boolean } {
  const f = useSyncExternalStore(
    subscribe,
    () => front,
    () => "none:free" as Front,
  );
  const [board, read] = f.split(":");
  return { board: board === "none" ? null : (board as Board4Kind), reading: read === "read" };
}

/**
 * 知らせを1つ出す（知らせの口を渡されていない画面から）。同じ字が出ているあいだは、重ねずに1枚のまま。
 * @param n 知らせ
 */
export const notify4 = (n: Notice4): void => pushers.forEach((f) => f(n));

/** 知らせを受ける口を置く（`useNotices4` だけが呼ぶ） */
export function onNotify4(f: (n: Notice4) => void): () => void {
  pushers.add(f);
  return () => void pushers.delete(f);
}
