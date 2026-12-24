"use client";

import { useEffect } from "react";
import { watchFlow } from "@/lib/flow";

/** 着いた・YouTube へ出たを数だけ数える仕組みを、**サイトで1回だけ**組む（`app/layout.tsx`。決定の記録 0125）。何も描かない */
export default function Flow(): null {
  useEffect(watchFlow, []);
  return null;
}
