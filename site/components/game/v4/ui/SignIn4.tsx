"use client";

/**
 * **ログインの1押し。**（VU-35・VU-42。島のくらしの Ver.4 で、ログインしていない人に出す）
 *
 * 使い方: 「ログインすると遊べます」の板の中に `<SignIn4 />` を1つ置く。押すと YouTube でログインする。
 *
 * - ボタンが画面に出たときに、ログインの一式を先に取っておく（押してから取りに行くと、iPhone がポップアップを塞ぐ。
 *   `components/live/SignIn.tsx`・着せ替えの `WearPanel.tsx` と同じ）
 * - 押せる大きさは板の型のボタン（`u4-btn`。48px 以上）。つないでいるあいだは押せない
 * - 断られたときは、その理由の1行をボタンの下に出す（`useAuth` の `error`）
 */

import { useEffect } from "react";
import { readySignIn, useAuth } from "@/lib/auth";
import "./ui4.css";

export function SignIn4() {
  const { signIn, busy, error } = useAuth();
  useEffect(() => {
    void readySignIn().catch(() => {});
  }, []);
  return (
    <div className="u4-signin">
      <button type="button" className="u4-btn" onClick={() => void signIn()} disabled={busy}>
        {busy ? "つないでいます…" : "YouTubeでログイン"}
      </button>
      {error ? (
        <p className="u4-signin-why" role="status">
          {error}
        </p>
      ) : null}
    </div>
  );
}
