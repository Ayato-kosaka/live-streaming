/**
 * **島のくらし Ver.4 の確かめ台が出す、品の絵の場所。**（`/me/game-v4` だけが使う）
 *
 * いまの版の表に無い品（旅歩きの中身が足した料理・都市の地域の素材・新しい珍品。`functions/src/game/v4/content4.ts`）も、
 * 絵の目録（`site/public/game/art.json`）に届いていればその絵を返す。鍵は、料理と素材がその id、
 * 新しい珍品が `rare-<id>`（いまの珍品の絵の鍵 `rare-gear` と同じ形。content4 の `art` も同じ鍵）。
 */

import { MATERIALS, type MaterialId } from "@/content/game";
import { dishSrc } from "@/lib/held";
import { gameSize, materialArt } from "../art";

/**
 * 料理の絵。いまの料理は料理の記録の絵（`dishSrc`）、Ver.4 で足した料理は目録の絵。
 * @param id 料理の id（料理の記録の slug）
 * @return 絵の場所（無ければ null）
 */
export const dishPic4 = (id: string): string | null => dishSrc(id) ?? gameSize(id)?.src ?? null;

/**
 * 素材の絵（いまの13種は素材の絵 `materialArt`、都市の地域の素材は目録の絵）。
 * @param id 素材の id
 * @return 絵の場所（無ければ null）
 */
export const foodPic4 = (id: string): string | null =>
  MATERIALS.some((m) => m.id === id) ? materialArt(id as MaterialId) : gameSize(id)?.src ?? null;

/**
 * 新しい珍品の絵（いまの珍品は `findRare(id).art` の鍵で引く）。
 * @param id 珍品の id
 * @return 絵の場所（無ければ null）
 */
export const rarePic4 = (id: string): string | null => gameSize(`rare-${id}`)?.src ?? null;
