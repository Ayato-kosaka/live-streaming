"use client";

import { useEffect } from "react";
import { SignInNote } from "@/components/live/SignIn";
import { readySignIn, useAuth } from "@/lib/auth";

/**
 * **島のくらしの見た目の、ログインの1押し**（押す前の一言・ボタン・失敗の一言）。メニュー（`Menu4.tsx`）・遊びの場所を
 * 押したときの1枚（`Isle4.tsx`）・着せ替え（`components/wardrobe/WearPanel.tsx`）が同じものを出す（G-86・決定の記録 0121）。
 *
 * 出たときにログインの一式を先に取っておく。押してから取りに行くと、iPhone がポップアップを塞ぐ（`live/SignIn.tsx` と同じ）
 */
export function SignInGo4() {
  const { signIn, busy, error } = useAuth();
  useEffect(() => {
    void readySignIn().catch(() => {});
  }, []);
  return (
    <>
      <SignInNote />
      <button type="button" className="u4-btn m4-in-go" onClick={() => void signIn()} disabled={busy}>
        {busy ? "つないでいます…" : "YouTubeでログイン"}
      </button>
      {error ? (
        <p className="m4-in-say" role="status">
          {error}
        </p>
      ) : null}
    </>
  );
}
