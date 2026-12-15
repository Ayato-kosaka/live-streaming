"use client";

/**
 * **島のくらしを止めているあいだ（`content/game.ts` の `GAME_PAUSED`）、運営の試しの面の中身を出さない。**（緊急停止 2026-12-13）
 *
 * 試しの面（`/me/game-proto` のミニゲーム・`/me/game-v4` の確かめ台）は索引に載せずリンクもしないが、URL を打てば誰でも開ける。
 * 遊び方の面（`/play`）の新しい版の説明と図も、受入の前は運営にだけ見せる（§36.1。`fallback` に頭と告知だけを渡す）。
 * 止めているあいだは、本番の面では告知だけを出し、中身（遊べる部品）を描かない。**あやと（ログインしたオーナー）と手元の配り
 * （127.0.0.1・localhost）だけは開く**（`pause.ts`。決定の記録 0089）。焼いた HTML は告知のまま（開く人だけ、画面が出てから中身に替わる）。
 */

import { useEffect, useState, type ReactNode } from "react";
import Phrase from "@/components/ui/Phrase";
import { GAME_PAUSED } from "@/content/game";
import { PAUSED_NOTE_PARTS, UI } from "@/content/voice";
import { useOwner } from "@/lib/auth";
import { pausedFor } from "./pause";

/**
 * @param children 開く人にだけ描く中身
 * @param fallback 開かない人に、告知の札の代わりに描くもの（遊び方の面は、頭と告知を自分で持つ）
 */
export default function PausedGate({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const owner = useOwner();
  const [open, setOpen] = useState(!GAME_PAUSED);
  useEffect(() => setOpen(!pausedFor(owner)), [owner]);
  if (open) return <>{children}</>;
  if (fallback !== undefined) return <>{fallback}</>;
  return (
    <div
      role="note"
      style={{
        padding: "var(--sp-3) var(--sp-4)",
        borderRadius: "var(--r-2)",
        background: "linear-gradient(180deg, #fffbea 0%, #fff1c7 100%)",
        boxShadow: "inset 0 0 0 3px #e6b23a",
        color: "var(--ink)",
      }}
    >
      <b style={{ display: "block", fontSize: 19, fontWeight: 900, lineHeight: 1.3 }}>{`${UI.pausedTop}${UI.pausedCap}`}</b>
      <span style={{ display: "block", marginTop: 2, fontWeight: 700, lineHeight: 1.6, color: "var(--ink-2)" }}>
        <Phrase parts={[...PAUSED_NOTE_PARTS]} />
      </span>
    </div>
  );
}
