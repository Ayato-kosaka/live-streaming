"use client";

import { useEffect, useState } from "react";
import Phrase from "@/components/ui/Phrase";
import { loadState } from "@/lib/liveStats";
import { TIP_USE_HEAD, TIP_USE_LEAD, tipGoalLine } from "@/content/tip";

/**
 * 使いみちの札（決定の記録 0050）。応援所の絵と題のすぐ下に、小さく出す。字は**あやとが書いた文面のまま**（#1469 の受け入れ 2回目）。
 *
 * 題と1行目は決まった字（`TIP_USE_HEAD`・`TIP_USE_LEAD`）。2行目は**いまの貯金箱の目標の名前**（`tipGoalLine`）、
 * 3行目は**その使いみち**。どちらも `GET /state` の `fundGoal`（貯金箱の目標の行。机で書く）から受け、**名前を面に写さない**
 * （目標が替われば、ここも替わる）。
 *
 * | `/state` の目標 | 出すもの |
 * | --- | --- |
 * | 名前と使いみちがある | 題・1行目・2行目・3行目 |
 * | 使いみちが無い | 題・1行目・2行目 |
 * | 目標が無い・読めない | 題・1行目 |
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
      if (label) setGoal({ label, use });
    });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <section className="tip-use" aria-labelledby="tip-use-h">
      <h2 id="tip-use-h" className="tip-use-head">
        {TIP_USE_HEAD}
      </h2>
      <p className="tip-use-lead">
        <Phrase parts={[...TIP_USE_LEAD]} />
      </p>
      {goal ? (
        <p className="tip-use-goal">
          <b>{tipGoalLine(goal.label)}</b>
          {goal.use ? <span>{goal.use}</span> : null}
        </p>
      ) : null}
    </section>
  );
}
