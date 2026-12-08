/**
 * **遊びの定義の表。** 章の slug → その島の遊びの定義（`docs/island-game.md` G-10）。
 * ここに無い章は、いまと同じく歩くだけの島（G-12）。
 */

import { BALKANS } from "./balkans";
import type { IslandDef } from "./types";

export const GAME_ISLANDS: Readonly<Record<string, IslandDef>> = {
  balkans: BALKANS,
};

/** その章に遊びの定義があれば返す */
export const gameIslandOf = (chapter: string): IslandDef | null => GAME_ISLANDS[chapter] ?? null;
