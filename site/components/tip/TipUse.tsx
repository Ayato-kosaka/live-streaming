"use client";

import { useEffect, useState } from "react";
import Phrase from "@/components/ui/Phrase";
import { loadState } from "@/lib/liveStats";
import { TIP_USE_LEAD } from "@/content/tip";

/**
 * 使いみちの札（決定の記録 0049）。応援所の絵と題のすぐ下に、小さく出す。
 *
 * 1行目は決まった字（`TIP_USE_LEAD`）。2行目からは**いまの貯金箱の目標の名前と、その使いみち**。
 * どちらも `GET /state` の `fundGoal`（貯金箱の目標の行。机で書く）から受け、**名前を面に写さない**
 * （目標が替われば、ここも替わる）。使いみちが書かれていない・読めないときは1行目だけ。
 *
 * `/state` は島じゅうで1回だけ引く（`loadState`。応援所の幅も同じ1回を借りている）。
 */
export default function TipUse() {
  const [goal, setGoal] = useState<{ label: string; use: string } | null>(null);
  useEffect(() => {
    let alive = true;
    loadState().then((s) => {
      const g = s?.fundGoal;
      if (!alive || !g) return;
      const label = typeof g.label === "string" ? g.label.trim() : "";
      const use = typeof g.use === "string" ? g.use.trim() : "";
      if (label && use) setGoal({ label, use });
    });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className="tip-use">
      <p className="tip-use-lead">
        <Phrase parts={[...TIP_USE_LEAD]} />
      </p>
      {goal ? (
        <p className="tip-use-goal">
          <b>いまの目標「{goal.label}」</b>
          <span>{goal.use}</span>
        </p>
      ) : null}
    </div>
  );
}
