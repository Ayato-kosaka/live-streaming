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

/**
 * 美食家の料理の写真（口が返す配信の写真の道）→ 料理がまん中に来るように正方形に切りそろえた写し
 * （`tools/game/dine_thumb.py` が焼く。縦長の写真を小さいマスに入れると、料理が端に寄って何か読めなかった）
 */
const DINE_THUMB4: Readonly<Record<string, string>> = {
  "/guide/albania/tirana/food-byrek-400.webp": "byrek",
  "/travel/albania/tirana/sufllaqe-480.webp": "sufllaqe",
  "/travel/albania/tirana/soup-480.webp": "qofte",
  "/travel/north-macedonia/skopje/kosmos-cevapi-480.webp": "kebapi",
  "/travel/north-macedonia/skopje/kosmos-beans-480.webp": "tavche",
  "/guide/north-macedonia/skopje/food-doner-400.webp": "doner",
  "/travel/north-macedonia/skopje/panpan-480.webp": "bakery",
  "/travel/north-macedonia/skopje/stray-cats-soup-480.webp": "leca-chorba",
  "/travel/bulgaria/sofia/banitsa-pie-480.webp": "banitsa",
  "/travel/bulgaria/sofia/musaka-plate-480.webp": "musaka",
  "/travel/bulgaria/sofia/mekitsa-plate-480.webp": "mekitsa",
  "/travel/romania/bucharest/sarmale-plate-480.webp": "sarmale",
  "/guide/romania/bucharest/food-papanasi-400.webp": "papanasi",
};
/**
 * 品のマスに出す写真（美食家の料理は切りそろえた写し、ほかの写真はそのまま）。
 * @param photo 口が返す写真の道
 * @return 絵の場所（写真が無ければ null）
 */
export const mediaPic4 = (photo: string | null | undefined): string | null =>
  photo ? (Object.hasOwn(DINE_THUMB4, photo) ? `/game/dine/${DINE_THUMB4[photo]}.webp` : photo) : null;
