"use client";

/** 自分の姿（`self.ts` の `selfOf`）を、ログインと棚と住人の名簿から読む。島を歩く姿と着せ替えの入口が同じこれを使う */

import { useMemo } from "react";
import { RESIDENTS } from "@/content/residents";
import { useAuth } from "@/lib/auth";
import type { ShelfHook } from "@/components/me/Wardrobe";
import { selfOf, type SelfRead } from "./self";

/**
 * @param shelf 口の棚（`useMyShelf`）
 */
export function useSelf(shelf: ShelfHook): SelfRead {
  const { user, me, meRead, linking } = useAuth();
  const channelId = me?.channelId ?? user?.channelId;
  const signed = user === undefined ? "wait" : user ? "in" : "out";
  const read = me ? "ok" : meRead;
  const { on, s } = shelf;
  const who = s.st === "ok" ? s.who : undefined;
  return useMemo(
    () =>
      selfOf({
        user: signed,
        me: read,
        channelId,
        linking,
        shelf: { on, st: s.st, who },
        known: channelId ? RESIDENTS.find((r) => r.channel === channelId)?.icon : undefined,
      }),
    [signed, read, channelId, linking, on, s.st, who],
  );
}
