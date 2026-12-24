"use client";

/** 島に着くまでの場面に、本当の進みを渡す（決定の記録 0109・VU-68）。いつ出して消すかは `useRide.ts`、見た目は `Arrive.tsx` */

import { useEffect, useState, type RefObject } from "react";
import Arrive from "./Arrive";
import type { RideView } from "./useRide";

/** 進みを見直す間（ミリ秒） */
const LOOK_MS = 500;
/** 島に入るときに読む絵の数のめやす（進みの帯の割合に使うだけ。多くても少なくても、着けば満ちる） */
const ARTS = 70;

/**
 * 本当の進み（0〜1）。押した 0.05 → 描き手の束が届いて画布ができた 0.3 → 島の絵が届いた分 0.3〜0.9 → 島が描けた 1。
 * 戻らない。`GameLive` の側に置かない（進むたびに島の部品ぜんぶを描き直させると、弱い端末で島の組み立てが遅れる）
 */
function useStep(live: boolean, frame: RefObject<HTMLElement | null>): number {
  const [p, setP] = useState(0.05);
  useEffect(() => {
    if (live) {
      setP(1);
      return;
    }
    const look = () => {
      let n = 0;
      try {
        for (const e of performance.getEntriesByType("resource")) if (e.name.includes("/game/") && /\.webp$/.test(e.name) && !e.name.includes("/arrive/")) n++;
      } catch {
        /* 数えられない端末では、画布ができたかだけ */
      }
      const made = !!frame.current?.querySelector(".gi-world canvas");
      const v = (made ? 0.3 : 0.05) + Math.min(1, n / ARTS) * (made ? 0.6 : 0.25);
      setP((q) => Math.max(q, v));
    };
    look();
    const t = window.setInterval(look, LOOK_MS);
    return () => window.clearInterval(t);
  }, [live, frame]);
  return p;
}

export default function Ride({ view, live, frame, onBack }: { view: RideView; live: boolean; frame: RefObject<HTMLElement | null>; onBack: () => void }) {
  const p = useStep(live, frame);
  return <Arrive {...view} p={p} onBack={onBack} />;
}
