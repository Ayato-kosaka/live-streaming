/**
 * **表紙（`/`）と章の島（`/island/<章>`）が、止まった1枚・入口の札・全景のカメラに使う島の定義。**
 *
 * 遊ぶ島は1つの章に2版ある（いまの版 `balkans.ts`・Ver.4 `../v4/island4.ts`）。描き手がどちらを描くかは切り替えの目印で決まるが、
 * 止まった1枚と札は HTML に焼くので、目印を読めない。**焼いてある版はここの1か所**（`../v4/gate4.ts` の `COVER_LAYER`）で決める。
 * 2026-12-19 に全員を Ver.4 へ替えた日、ここが無く、表紙だけ前の版の島の絵と座標のまま残った（読み込みが済むと島がまるごと替わった）。
 *
 * 版を替えたら、最初の1枚を焼き直す（`node tools/sprites/gameposter.mjs`。忘れたら `gameposter_selftest.mjs` が赤くなる）。
 *
 * `index.ts` に入れないのは、いまの版の遊ぶ層（`PlayLayer.tsx`）の束に Ver.4 の島の定義を入れないため。
 */
import { COVER_ART } from "../cover.gen";
import { ISLAND4 } from "../v4/district";
import { COVER_LAYER } from "../v4/gate4";
import { gameIslandOf } from "./index";
import type { IslandDef } from "./types";

/**
 * 章の、表紙に焼いてある島（遊びの定義が無い章は null）
 * @param chapter 章
 * @return 島の定義
 */
export function coverIslandOf(chapter: string): IslandDef | null {
  const def = gameIslandOf(chapter);
  return def && COVER_LAYER === "v4" && ISLAND4.key === def.key ? ISLAND4 : def;
}

/** 最初の1枚の絵の道。焼き直したら道の字が替わる（同じ道のままだと、端末に残った前の絵が1時間出続ける） */
export const posterSrc = (src: string): string => `${src}?v=${COVER_ART.v}`;
