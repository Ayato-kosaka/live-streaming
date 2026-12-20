"use client";

/**
 * 追う物語の選び（`follow.ts`）を読む React の口。端末に保存した値を読み、選びが替わった知らせで読み直す。
 */

import { useEffect, useState } from "react";
import { FOLLOW_EVENT, FOLLOW_KEY, readFollow } from "./follow";

export function useFollow(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    setId(readFollow());
    const on = (e: Event) => setId((e as CustomEvent<string | null>).detail ?? null);
    const store = (e: StorageEvent) => {
      if (e.key === FOLLOW_KEY) setId(e.newValue);
    };
    window.addEventListener(FOLLOW_EVENT, on);
    window.addEventListener("storage", store);
    return () => {
      window.removeEventListener(FOLLOW_EVENT, on);
      window.removeEventListener("storage", store);
    };
  }, []);
  return id;
}
