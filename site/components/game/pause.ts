/**
 * **島のくらしを止めているあいだ（`content/game.ts` の `GAME_PAUSED`）に、この人を止めるか。**
 *
 * 止めるのは、あやと以外の全員。**あやと（ログインしたオーナー。`lib/auth.tsx` の `useOwner`）だけは入れる**
 * （あやと 2026-12-13「私だけは入れるようにして欲しい」。決定の記録 0089）。手元の配り（127.0.0.1・localhost）も開く
 * （開発の確かめ。`local.ts`）。
 *
 * 画面が決めているのは「入口を出すか」だけ。あやとが入った先で何が書けるかは、サーバーの切り替えの目印
 * （`gameConfig/switch`）と Ver.4 の口の関所（運営とテスターは試しの書類だけ）が決める。
 */
import { GAME_PAUSED } from "@/content/game";
import { onLocal } from "./local";

export function pausedFor(owner: boolean): boolean {
  return GAME_PAUSED && !owner && !onLocal();
}
