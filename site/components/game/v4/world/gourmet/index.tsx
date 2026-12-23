"use client";

/**
 * **島の中の遊び: 美食家（通りの匂い → 店を見つける → 席に着く）。**（VU-95）
 *
 * まだ中身が無い（`ready: false`）。この箱の中だけで作り、できたら `ready: true` にする。使える口は `../stage.ts`・`../plays.ts`
 */

import type { WorldPlay4 } from "../plays";

export const gourmet4: WorldPlay4 = {
  id: "gourmet",
  ready: false,
  spots: () => [],
  act: () => null,
  Layer: () => null,
};
