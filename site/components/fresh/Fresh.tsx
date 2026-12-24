"use client";

import { useEffect } from "react";
import { UP, steadyAll, watchReturn } from "@/lib/fresh";

/* 遅れて読む束の取りにいきを、最初の `import()` より前に包む（この1枚はサイトの全部の面の最初の束に入る） */
steadyAll();

/**
 * 更新のまたぎの見張りを、**サイトで1回だけ**組む（`app/layout.tsx`。`lib/fresh.ts`・決定の記録 0113）。**何も描かない。**
 */
export default function Fresh(): null {
  useEffect(() => {
    document.documentElement.setAttribute(UP, "");
    return watchReturn();
  }, []);
  return null;
}
