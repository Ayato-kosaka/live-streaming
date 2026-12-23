"use client";

/**
 * **島の中の遊び: 名所写真家（塔に登る → 影を選ぶ → 撮る）。**（VU-97）
 *
 * まだ中身が無い（`ready: false`）。この箱の中だけで作り、できたら `ready: true` にする。使える口は `../stage.ts`・`../plays.ts`
 */

import type { WorldPlay4 } from "../plays";

export const photo4: WorldPlay4 = {
  id: "photo",
  ready: false,
  spots: () => [],
  act: () => null,
  Layer: () => null,
};
