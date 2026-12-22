"use client";

import { useEffect } from "react";
import { reportClient } from "@/components/clientlog/send";
import Fallen from "@/components/fresh/Fallen";

/**
 * **面を描いている途中で落ちたとき。** Next.js の既定は、白地に英語の1行（`Application error: …`）で、戻る道も無い。
 * 島の絵の上に「ひらきなおす」を出す（`components/fresh/Fallen.tsx`。決定の記録 0113）。
 */
export default function PageError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    reportClient({ kind: "render", part: "面", msg: `${error.name}: ${error.message}`, stack: error.stack });
  }, [error]);
  return <Fallen title="このページを、うまく|ひらけませんでした" />;
}
