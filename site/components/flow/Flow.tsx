"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { watchFlow } from "@/lib/flow";
import { tallyPage, tallySigned, watchTally } from "@/lib/tally";

/**
 * 人数だけを数える仕組みを、**サイトで1回だけ**組む（`app/layout.tsx`）。何も描かない。
 * - `lib/flow.ts` … 着いた・YouTube へ出た（決定の記録 0125）
 * - `lib/tally.ts` … どの入口が見えて押されたか・来た人とゲームとログインの段（決定の記録 0143）
 */
export default function Flow(): null {
  const path = usePathname();
  const { user } = useAuth();
  /* 来かたを決めるのは watchFlow。先に組む */
  useEffect(watchFlow, []);
  useEffect(watchTally, []);
  useEffect(() => tallyPage(path), [path]);
  useEffect(() => tallySigned(user), [user]);
  return null;
}
