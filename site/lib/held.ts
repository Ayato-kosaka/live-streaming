/**
 * 持たせた料理を、キャラクターの絵に重ねる決まり。**重ね方はここの1か所。**
 *
 * 決まりは `docs/island-character.md` C-12〜C-14、理由は決定の記録 0057。
 * 島・図鑑・`/me`・カード・配信のアラート（Expo の `app/alertbox`）が、
 * みんなここを読む。アラートからも読むので、**`@/` の道を使わない**
 * （Expo では `@/` が別の場所を指す。`../content/*` だけを相対で読む）。
 *
 * ## 位置の決まり（C-13）
 *
 * 値は**キャラクターの絵の枠**（透明なふちも含めた、絵1枚ぶん）に対する割合。
 *
 *   - `x`・`y` … 料理の**中心**。左上が (0, 0)、右下が (1, 1)
 *   - `s`      … 料理を収める**正方形の一辺**。枠の**短いほう**の辺に対して
 *
 * 料理の絵は、その正方形の中に `contain` で置く（縦横比を変えない）。
 * 幅（128 / 256 / 640 / 縮める前）が違っても、枠の比は同じなので同じ所に乗る。
 *
 * ## 体の大きさは変えない
 *
 * 置き方（`content/characterBox.ts` の `charPlace`・`charFit`、カードの
 * `opaqueBox`）は**体だけ**で決める。料理を持ったら体が縮む、を起こさない。
 * アラートだけは字と重ねないために、体と料理を合わせた範囲で箱に収める（`heldUnion`）。
 */
import { GAME_RECIPES, WEAR_RANGE } from "../content/game";

import { heldRect, containIn, heldUnion, type Held, type Rect } from "./heldBox";
export { heldRect, containIn, heldUnion };
export type { Held, Rect };

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

const within = (v: unknown, r: readonly [number, number]): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= r[0] && v <= r[1];

/** くらしで作れる料理（`GAME_RECIPES`）の slug。料理の絵は、この料理にだけ描いてある */
const DISHES = new Set<string>();
for (const g of GAME_RECIPES) {
  DISHES.add(g.slug);
}

/**
 * 料理の絵の URL。**料理の絵を引くのはここだけ。** 無ければ null（描かない）。
 *
 * 絵は島のくらしの料理の絵（`/game/dish/<slug>.webp`。`/game/art.json` に並ぶ。#1635）。
 * くらしの板・島の上・持たせる見本と同じ1枚なので、作った皿と持っている皿が同じに見える。
 *
 * 道は `/` から始まる同じ置き場の道。島の画面もアラート（同じ置き場に出る）も、
 * そのまま読める。
 */
export function dishSrc(slug: string): string | null {
  return DISHES.has(slug) ? `/game/dish/${slug}.webp` : null;
}

/**
 * 口から来た値を、重ねてよい形に直す。**少しでもおかしければ null（重ねない）。**
 *
 * 受けるのは `{dish | slug, x, y, s}`（`/state` の `held`・アラートの名簿は `dish`、
 * 書類の `wearing.dish` は `slug`）。幅（`WEAR_RANGE`）の外・絵の無い料理は重ねない
 * ——**丸めて端に寄せると、本人が決めた位置と違う絵が出る。**
 */
export function heldOf(raw: unknown): Held | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const dish = typeof o.dish === "string" ? o.dish : typeof o.slug === "string" ? o.slug : "";
  if (!SLUG.test(dish) || !dishSrc(dish)) return null;
  if (!within(o.x, WEAR_RANGE.x) || !within(o.y, WEAR_RANGE.y) || !within(o.s, WEAR_RANGE.s)) return null;
  return { dish, x: o.x, y: o.y, s: o.s };
}
