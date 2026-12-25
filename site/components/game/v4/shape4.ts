/**
 * **Ver.4 の島の建ち具合を、描き手に渡す形にする**（1か所）。島を描く層（`Isle4.tsx`）と、表紙の止まった1枚を焼く道具
 * （`tools/sprites/gameposter.mjs`）が同じものを読む。別々に組むと、止まった1枚と描いた島で、名所の有る無しがずれる。
 */
import { PLOTS, isPlaced, plotOrder } from "@/content/game";
import { COVER_ART } from "../cover.gen";
import { plot4 } from "./host4";
import { GROUND4_PRINT, GROUND4_TILES } from "./ground4.gen";

/** Ver.4 に無い遊びの建物（決めるボタンの的にしない。撤去は #1776） */
export const DROP4 = ["farm", "errand", "vet", "coop"] as const;
/** 先に焼いた地面の板（`tools/sprites/groundbake.mjs`。決定の記録 0108） */
export const GROUND4 = { dir: "/game/ground/v4", print: GROUND4_PRINT, tiles: GROUND4_TILES };

/** 島の開きの答え（`GET /island-api/game/island`）のうち、建ち具合が読む欄 */
export type Isle4Open = { open: Record<string, number>; base?: Record<string, Record<string, number>> };
type Veils = ReadonlyMap<string, "veil" | "story">;
const NONE: Veils = new Map();

/** 表紙の止まった1枚を焼いたときの、みんなの島の建ち具合。島の開きの答えが届くまで・届かないときは、これで描く */
export const COVER_ISLE: Isle4Open = {
  open: Object.fromEntries([...COVER_ART.built, ...COVER_ART.stoves].map((id) => [id, 1])),
  base: Object.fromEntries(COVER_ART.placed.map((id) => [id, {}])),
};

/**
 * 島に描く予定地。**建った名所と、いま同時に建てている名所だけ**（K-85 の4軒。島の開きの `base` に載ったもの。ほかの予定地は
 * 何も置かない＝雪のまま。決定の記録 0126）。どこを建てているかは口が決める（見た日の順）ので、画面で数え直さない。
 * 布を外した名所は、物語の途中でも建った姿で描く（足場のままだと、布を外しても何も外れて見えない）
 * @param isle 島の開き
 * @param veils 本人の布の欄（省くと、みんなの島の姿）
 * @return 建っているか・置かれているか・布をかぶっているか・いま建てている名所（見た日の順）
 */
export function shape4(isle: Isle4Open, veils: Veils = NONE) {
  const at = (id: string) => plot4(id, isle.open, veils);
  const building = plotOrder().filter((p) => at(p.id) === "site" && isPlaced(isle, p.id)).map((p) => p.id);
  return {
    building,
    built: Object.fromEntries(PLOTS.map((p) => [p.id, ["built", "story"].includes(at(p.id))])),
    veiled: Object.fromEntries(PLOTS.map((p) => [p.id, at(p.id) === "veil"])),
    placed: Object.fromEntries(PLOTS.map((p) => [p.id, at(p.id) !== "site" || building.includes(p.id)])),
  };
}

/** 島で開いている中庭のコンロ（はじめの1台＋共同クエストで増えた台） */
export const court4 = (isle: Isle4Open): number => 1 + Object.keys(isle.open).filter((k) => k.startsWith("stove-") && k !== "stove-1").length;
