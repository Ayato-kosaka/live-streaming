"use client";

import dynamic from "next/dynamic";
import { useOwner } from "@/lib/auth";

/* 表の束（`content/game.ts`・絵の目録・料理の名前）は、オーナーと分かってから降ろす */
const GameRules = dynamic(() => import("./GameRules"), { ssr: false });

/**
 * 島のくらしの決まりの関所。**オーナーでなければ何も出さない**（入る道も、断りの1行も出さない）。
 * 「あやとか」の答えは机（`/me/desk`）と同じ `useOwner`（口の `admin` と、端末が覚えている前の答え）。
 */
export default function GameRulesGate() {
  return useOwner() ? <GameRules /> : null;
}
