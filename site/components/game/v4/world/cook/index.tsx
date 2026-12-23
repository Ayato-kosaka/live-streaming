"use client";

/**
 * **島の中の遊び: 料理（宿の中庭のコンロ）。**（VU-96）
 *
 * まだ中身が無い（`ready: false`）。この箱の中だけで作り、できたら `ready: true` にする。使える口は `../stage.ts`・`../plays.ts`
 */

import type { WorldPlay4 } from "../plays";

export const cook4: WorldPlay4 = {
  id: "cook",
  ready: false,
  spots: () => [],
  act: () => null,
  Layer: () => null,
};
