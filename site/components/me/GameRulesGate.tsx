"use client";

import dynamic from "next/dynamic";
import { useOwner } from "@/lib/auth";

/* 表の束（定数の写し・一覧の写し・絵の目録）は、オーナーと分かってから降ろす */
const Rules4 = dynamic(() => import("@/components/game/v4/Rules4"), { ssr: false });

/**
 * 島のくらしの決まりの関所。**オーナーでなければ何も出さない**（入る道も、断りの1行も出さない）。
 * 「あやとか」の答えは机（`/me/desk`）と同じ `useOwner`（口の `admin` と、端末が覚えている前の答え）。
 * 出すのは、いま公開しているゲームの表1つだけ（V-X04-1。決定の記録 0132）。
 */
export default function GameRulesGate() {
  return useOwner() ? <Rules4 /> : null;
}
