"use client";

/**
 * **島のくらしの入口**（メニューの「着せ替え」・持ち物の「手に持つ」。`slot4.ts` の `WearScreen4`）。
 *
 * 島の画面が持つくらしの答え（`view`）と口（`api`）をそのまま渡す。答えを映すのは島の画面（`Isle4.tsx` の `boardApi`）。
 * ログインしていなければ `view` は null で、板はあやとの姿と「ログインすると着せ替えができます」の1行だけになる
 * （遊びの中にはログインのボタンを置かない。ADR 0051 決定3）。**自分の姿（`self`）と棚（`shelf`）は、島の画面が歩く姿を
 * 決めたのと同じものを受け取る**（ここで読み直すと、読みの結果が2つになって食い違う。VU-35）。
 */

import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { onLocal } from "@/components/game/local";
import type { WearScreenProps4 } from "@/components/game/v4/slot4";
import { wearPetFirst } from "@/components/game/v4/story/now";
import WearPanel from "./WearPanel";

export default function GameWear({ view, item, api, close, self, shelf }: WearScreenProps4) {
  const { user, me } = useAuth();
  /* 撮影の台（`?v4mock=1`）は、ログインしていなくても島の画面が遊べる。板もそれに合わせる */
  const mock = useMemo(() => onLocal() && new URLSearchParams(window.location.search).has("v4mock"), []);
  const who = mock || user ? "in" : user === undefined ? "wait" : "out";
  return (
    <WearPanel
      who={who}
      view={view}
      game={view ? "ok" : "wait"}
      act={api.act}
      shelf={shelf}
      item={item}
      petFirst={wearPetFirst(view?.story)}
      name={me?.nickname || user?.name || null}
      onClose={close}
      signIn={false}
      self={self}
    />
  );
}
