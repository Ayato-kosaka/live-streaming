"use client";

/**
 * **島の中の遊び: 料理（宿の中庭のコンロ）。**（VU-104・決定の記録 0135）
 *
 * 台所の画面は無い。中庭の台の前で料理を選び、火にかけ、島を歩きながら火の番をして、できた皿を手に取る。中身は `Layer.tsx`、
 * 台の時計と口は `useStoves4.ts`
 */

import type { View4 } from "../../api4";
import { SPOT_ACT4 } from "../../signs4";
import type { WorldPlay4 } from "../plays";
import CookLayer from "./Layer";
import { deskNow } from "./desk";
import { spotId, spotNo, standAt } from "./spots";
import { cookOf4, type StoveFace4 } from "./useStoves4";

const opened = (v: View4) => v.hobbies.some((h) => h.id === "cook" && h.open);

/** 台ごとの、決めるボタンの字（煮えているあいだは出さない） */
const WORD: Readonly<Record<StoveFace4["kind"], string | null>> = { empty: SPOT_ACT4.kitchen, cook: null, ready: "料理を受け取る", burnt: "片づける" };

/** 点（台か、中庭のまん中）が指す台。中庭のまん中は、できた皿 → 焦げた皿 → 空いた台の順 */
function faceAt(spot: string): StoveFace4 | null {
  const faces = deskNow()?.faces ?? [];
  const no = spotNo(spot);
  if (no) return faces.find((f) => f.no === no) ?? null;
  return faces.find((f) => f.kind === "ready") ?? faces.find((f) => f.kind === "burnt") ?? faces.find((f) => f.kind === "empty") ?? null;
}

export const cook4: WorldPlay4 = {
  id: "cook",
  ready: true,
  spots: (v) => (opened(v) ? Array.from({ length: cookOf4(v)?.stoves ?? 0 }, (_, i) => ({ id: spotId(i + 1), ...standAt(i + 1), focus: true })) : []),
  act: (spot) => {
    const f = faceAt(spot);
    const label = f ? WORD[f.kind] : null;
    return f && label ? { label, run: () => deskNow()?.press(f.no) } : null;
  },
  Layer: CookLayer,
};
