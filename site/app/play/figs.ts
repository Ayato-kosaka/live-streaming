import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * **遊び方の面の図の置き場。**（`docs/island-game-v4-screens.md` VU-39）
 *
 * 図は実際のゲームの画面の撮影（`components/game/v4/play4.ts` の `fig`。何を撮るかは `shot`）。置き場は
 * `public/play/fig/<id>.webp`。撮り方（端末・遊ぶ人・操作）は `tools/sprites/play_figs.mjs` の1つの台本が持ち、
 * 画面を作り直したら同じ道具で撮り直す。書き出すときに1回だけ見て、**絵が無い図は面に出さない**（壊れた絵の枠を出さない。
 * `content/legends/drawn.ts` と同じ決め）。全部そろっているかは自己テストが見る。
 */

/** 図の道（`public/` の下） */
export const figSrc = (id: string) => `/play/fig/${id}.webp`;

/** 置き場に絵が在るか */
export function hasFig(id: string): boolean {
  return existsSync(join(process.cwd(), "public", "play", "fig", `${id}.webp`));
}

/** 画面の写しの寸法（390×844 の画面を 2 倍で撮り、幅 600 に縮めたもの） */
export const FIG_PHONE = { w: 600, h: 1298 } as const;
/** 頭の1枚の寸法（広い画面 1280×800 で島をながめた全景。横長） */
export const FIG_HERO = { w: 1280, h: 800 } as const;
