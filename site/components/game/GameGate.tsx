"use client";

/**
 * **公開の前（`GAME_PUBLIC` が false）の表紙の島の切り替え。**
 *
 * 焼いた HTML はいまの表紙の島（`children`）のまま。運営（ログインしたオーナー・管理者）と
 * `?play=1` で開いた人にだけ、画面が出てから遊ぶ島（`GameIsland.tsx`）に入れ替える。
 * ほかの人には、遊ぶ島の束を1バイトも配らない。
 *
 * **公開したら通らない道。** `GAME_PUBLIC` を true にすると、表紙は遊ぶ島をそのまま焼く（`app/page.tsx`）。
 * ここは「公開をやめて、いまの島に戻す」ときの切り替えとして残してある。
 */

import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { useOwner } from "@/lib/auth";

const GameIsland = dynamic(() => import("./GameIsland"), { ssr: false });

type Folk = { icon: string; days: number; score?: number };

export default function GameGate({
  island,
  folk,
  cover,
  sign,
  children,
}: {
  /** 遊ぶ島の定義の鍵。いまの章に定義が無ければ null（入れ替えない） */
  island: string | null;
  folk: Folk[];
  cover?: boolean;
  sign?: { name: string; note: string };
  children: ReactNode;
}) {
  const owner = useOwner();
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    setAsked(new URLSearchParams(window.location.search).get("play") === "1");
  }, []);
  if (!island || !(owner || asked)) return <>{children}</>;
  return <GameIsland island={island} folk={folk} cover={cover} sign={sign} />;
}
