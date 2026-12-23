import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * **遊び方の面の絵の置き場。**（`docs/island-game-v4-screens.md` VU-39。決定の記録 0114）
 *
 * - `fig`（画面の写し）: 実際のゲームの画面の撮影。`public/play/fig/<id>.webp`。撮り方（端末・遊ぶ人・操作）は
 *   `tools/sprites/play_figs.mjs` の1つの台本が持ち、画面を作り直したら同じ道具で撮り直す
 * - `art`（挿し絵）: この面のために描いた絵。`public/play/art/<id>.webp`。頼み書きは
 *   `.claude/skills/chatgpt-image/game/play.json`、焼くのは `tools/game/play_art.py`（寸法もそこ）
 *
 * 書き出すときに1回だけ見て、**絵が無い置き場は面に出さない**（壊れた絵の枠を出さない）。全部そろっているかは
 * 自己テスト（`functions/selftest/game_v4_pages_selftest.mjs`）が見る。
 */

const has = (dir: string, id: string) => existsSync(join(process.cwd(), "public", "play", dir, `${id}.webp`));

/** 画面の写しの道（`public/` の下） */
export const figSrc = (id: string) => `/play/fig/${id}.webp`;
export const hasFig = (id: string) => has("fig", id);

/** 挿し絵の道（`public/` の下） */
export const artSrc = (id: string) => `/play/art/${id}.webp`;
export const hasArt = (id: string) => has("art", id);

/** 画面の写しの寸法（390×844 の画面を 2 倍で撮り、幅 600 に縮めたもの） */
export const FIG_PHONE = { w: 600, h: 1298 } as const;
/** 挿し絵の寸法（3:2） */
export const ART = { w: 864, h: 576 } as const;
/** 扉の絵（横長）と、スマホの縦長 */
export const COVER = { w: 1440, h: 960 } as const;
export const COVER_TALL = { w: 900, h: 1037 } as const;
/** 旅の写真と島の絵の組（どちらも 4:3） */
export const PAIR = { w: 480, h: 360 } as const;
