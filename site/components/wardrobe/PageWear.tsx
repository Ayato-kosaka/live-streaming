"use client";

/**
 * **`/me`・`/tip` から開いた着せ替えの板。**（入口の札 `WearDoor.tsx` が、押されてから読み込む）
 *
 * 島の画面の外なので、くらしの答えはここで1回読む（`GET /island-api/game/v4/me`）。島のくらしを止めているあいだ
 * （`content/game.ts` の `GAME_PAUSED`。あやとと手元の配りは開く）は読みに行かず、姿の札だけを出す。
 * 端末の戻る・Esc で閉じる（島と同じ `backStack.ts` の段）。開いているあいだはページを送らない。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { holdBack } from "@/components/game/backStack";
import { pausedFor } from "@/components/game/pause";
import { realApi4, type Body4, type Res4, type View4 } from "@/components/game/v4/api4";
import type { ShelfHook } from "@/components/me/Wardrobe";
import { realApi } from "@/components/game/api";
import WearPanel, { type WearGame } from "./WearPanel";
import { useSelfChar, useSelfRead } from "./useSelfChar";

/**
 * くらしの答えを読む（開いたときに1回）。
 * @param on 読みに行ってよいか
 */
function useWearGame(on: boolean) {
  const { token, user } = useAuth();
  const uid = useRef("");
  uid.current = user?.uid ?? "";
  const api = useMemo(() => realApi4(token, () => uid.current), [token]);
  const [view, setView] = useState<View4 | null>(null);
  const [game, setGame] = useState<WearGame>(on ? "wait" : "off");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const load = useCallback(async () => {
    if (!on) return setGame("off");
    setGame("wait");
    const r = await api.me();
    if (!alive.current) return;
    if (r.me) setView(r.me);
    /* 届かなかったときだけ読み直しの札。くらしの始まっていない人・止めている口（closed など）は、姿の札だけ */
    setGame(r.ok ? "ok" : r.why === "down" ? "down" : "off");
  }, [api, on]);
  useEffect(() => {
    void load();
  }, [load]);
  const act = useCallback(
    async (body: Body4): Promise<Res4> => {
      const r = await api.act(body);
      if (alive.current && r.me) setView(r.me);
      return r;
    },
    [api],
  );
  return { view, game, act, load };
}

export default function PageWear({ shelf, onClose }: { shelf: ShelfHook | null; onClose: () => void }) {
  const { user, me, owner, token } = useAuth();
  const channelId = me?.channelId ?? user?.channelId;
  /* 自分のキャラクターは、島を歩く姿と同じ引き方（棚で引けない人も、名簿で引けた自分の姿） */
  const self = useSelfChar(user?.uid ?? null, channelId, me?.icon, () => realApi(token).character());
  const read = useSelfRead();
  const g = useWearGame(!!user && !pausedFor(owner === "yes"));
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  /* 端末の戻る・Esc で閉じる。ページを送らない */
  useEffect(() => {
    const release = holdBack(() => closeRef.current());
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) closeRef.current();
    };
    window.addEventListener("keydown", key);
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      release();
      window.removeEventListener("keydown", key);
      html.style.overflow = was;
    };
  }, []);
  return (
    <WearPanel
      who={user ? "in" : user === undefined ? "wait" : "out"}
      view={g.view}
      game={g.game}
      act={g.act}
      /* 結んだチャンネルの無い人の棚は読みに行かない（読んでいるように見せない） */
      shelf={channelId ? shelf : null}
      self={self.id}
      selfWait={self.wait}
      me={read.me}
      onSelfRetry={read.again}
      name={me?.nickname || user?.name || null}
      onClose={onClose}
      backLabel="戻る"
      onRetry={() => void g.load()}
    />
  );
}
