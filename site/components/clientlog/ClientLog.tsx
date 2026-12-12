"use client";

import { useEffect } from "react";
import { uidNow, useAuth } from "@/lib/auth";
import { onRaise } from "@/components/game/guard";
import { reportClient, setClientLogToken, watchWindow } from "./send";

/**
 * 画面で起きた出来事を運営の記録へ送る仕組みを、**サイトで1回だけ**組む（`app/layout.tsx`。決定の記録 0086）。
 *
 * - `window` の `error`・`unhandledrejection`（送るのは島の道にいるときだけ。`send.ts` の `onIslandPath`）
 * - 歩く画面の段上げ（`components/game/guard.ts` の `onRaise`。`lite`・`gl-lost`）
 * - ログインしていれば合言葉を付ける（口が uid を読む）。入っていない人には、ログインの道具を読み込ませない
 *
 * Ver.4 の板の受け止め（`components/game/v4/Guard.tsx`）は、投げたときに自分で `send.ts` を読んで送る。
 * **画面には何も描かない。**
 */
export default function ClientLog(): null {
  const { token } = useAuth();
  useEffect(() => {
    setClientLogToken(() => (uidNow() ? token() : null));
  }, [token]);
  useEffect(() => watchWindow(window), []);
  useEffect(() => onRaise((kind, lv) => reportClient({ kind, lite: lv })), []);
  return null;
}
