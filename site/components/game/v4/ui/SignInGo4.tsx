"use client";

import { useEffect, useRef } from "react";
import { SignInHowGo, SignInNote } from "@/components/live/SignIn";
import { readySignIn, useAuth } from "@/lib/auth";

/**
 * **島のくらしの見た目の、ログインの1押し**（押す前の一言・ボタン・失敗の一言・「うまくいかない人はこちら」）。メニュー（`Menu4.tsx`）・遊びの場所を
 * 押したときの1枚（`Isle4.tsx`）・着せ替え（`components/wardrobe/WearPanel.tsx`）が同じものを出す（G-86・決定の記録 0128）。
 *
 * 出たときにログインの一式を先に取っておく。押してから取りに行くと、iPhone がポップアップを塞ぐ（`live/SignIn.tsx` と同じ）
 *
 * @param onIn ログインが済んだ（途中で切れた人の入り直し。前の人のまま入り直すと、島の側ではログインが済んだことが分からない）
 */
export function SignInGo4({ onIn }: { onIn?: () => void }) {
  const { signIn, busy, error } = useAuth();
  const was = useRef(false);
  const done = useRef(onIn);
  done.current = onIn;
  useEffect(() => {
    if (was.current && !busy && !error) done.current?.();
    was.current = busy;
  }, [busy, error]);
  useEffect(() => {
    void readySignIn().catch(() => {});
  }, []);
  return (
    <>
      <SignInNote />
      <button type="button" className="u4-btn m4-in-go" data-to="signin" onClick={() => void signIn()} disabled={busy}>
        {busy ? "つないでいます…" : "YouTubeでログイン"}
      </button>
      {error ? (
        <p className="m4-in-say" role="status">
          {error}
        </p>
      ) : null}
      <SignInHowGo />
    </>
  );
}
