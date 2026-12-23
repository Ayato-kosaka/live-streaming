"use client";

/**
 * **島のくらしの入口**（メニューの「着せ替え」・持ち物の「手に持つ」。`slot4.ts` の `WearScreen4`）。
 *
 * 島の画面が持つくらしの答え（`view`）と口（`api`）をそのまま渡す。答えを映すのは島の画面（`Isle4.tsx` の `boardApi`）。
 * ログインしていなければ `view` は null で、板はあやとの姿と1行だけになる
 * （島の中のログインのボタンはメニューの1か所だけ。決定の記録 0101・VU-35）。キャラクターの棚は、チャンネルを結んだ人だけ読みに行く。
 */

import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { onLocal } from "@/components/game/local";
import { useMyShelf } from "@/components/me/Wardrobe";
import type { WearScreenProps4 } from "@/components/game/v4/slot4";
import { wearPetFirst } from "@/components/game/v4/story/now";
import WearPanel from "./WearPanel";
import { useSelfRead } from "./useSelfChar";

export default function GameWear({ view, item, suggest, api, close, self, selfWait }: WearScreenProps4) {
  const { user, me } = useAuth();
  /* 撮影の台（`?v4mock=1`）は、ログインしていなくても島の画面が遊べる。板もそれに合わせる（ログインしていない人の台 `guest` は、本物と同じに出す） */
  const mock = useMemo(() => onLocal() && ![null, "guest"].includes(new URLSearchParams(window.location.search).get("v4mock")), []);
  const read = useSelfRead();
  const shelfOn = !!read.me?.channel;
  const shelf = useMyShelf(shelfOn);
  const who = mock || user ? "in" : user === undefined ? "wait" : "out";
  return (
    <WearPanel
      who={who}
      view={view}
      game={view ? "ok" : "wait"}
      act={api.act}
      shelf={shelfOn ? shelf : null}
      item={item}
      suggest={suggest}
      petFirst={wearPetFirst(view?.story)}
      name={me?.nickname || user?.name || null}
      onClose={close}
      signIn={false}
      self={self ?? null}
      selfWait={!!selfWait}
      me={read.me}
      onSelfRetry={read.again}
    />
  );
}
