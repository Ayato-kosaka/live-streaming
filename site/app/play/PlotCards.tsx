"use client";

/**
 * **島のくらしの面の建物の一覧。** カードの状態（完成・工事中・工事まえ）を、建物図鑑（`IslandSheet.tsx` の `stageOf`）と
 * 同じ見方で、いまの島の答え（`GET /island-api/game/island`。ログインは要らない）から出す（第5周レビュー bugs 7）。
 * 前は静的な面なので全部を「工事まえ」と固定の字で出していて、完成した建物まで影絵だった。
 *
 * - 島の答えが届くまでと、届かなかったときは、状態の字を出さない（決めつけの字を出さない）。絵は影絵のまま
 * - 完成した建物だけ、色つきの絵にする。配信へのリンクは出さない（建物図鑑の思い出の役。この面は紹介だけ）
 */

import { useEffect, useState } from "react";
import { API_BASE } from "@/lib/api";

export type PlotCard = { id: string; name: string; src: string; w: number; h: number };
type Stage = "yet" | "plan" | "built";
const WORD: Record<Stage, string> = { yet: "工事まえ", plan: "工事中", built: "完成" };

type IslandLite = { open?: Record<string, number>; base?: Record<string, unknown> | null };

/** 図鑑と同じ見方（建った → 完成。島に置かれた → 工事中。置かれた時を持たない島は、絵のある建物を工事中） */
function stageOf(s: IslandLite, id: string): Stage {
  if (s.open?.[id] !== undefined) return "built";
  if (!s.base) return "plan";
  return s.base[id] !== undefined ? "plan" : "yet";
}

export default function PlotCards({ items }: { items: PlotCard[] }) {
  const [island, setIsland] = useState<IslandLite | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/game/island`, { method: "GET" })
      .then((r) => (r.ok ? (r.json() as Promise<IslandLite>) : null))
      .then((s) => {
        if (alive && s && typeof s === "object") setIsland(s);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return (
    <ul className="pl-plots">
      {items.map((it) => {
        const st = island ? stageOf(island, it.id) : null;
        return (
          <li key={it.id}>
            <div className={st === "built" ? "pl-plot" : "pl-plot is-before"} data-stage={st ?? undefined}>
              <span className="pl-plot-art">
                <img src={it.src} width={it.w} height={it.h} alt="" loading="lazy" decoding="async" />
              </span>
              <b>{it.name}</b>
              <span className="pl-plot-from">{st ? WORD[st] : " "}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
