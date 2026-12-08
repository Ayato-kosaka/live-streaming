/**
 * 持たせた料理を、キャラクターの絵に重ねる決まり。**重ね方はここの1か所。**
 *
 * 決まりは `docs/island-character.md` C-12〜C-14、理由は決定の記録 0049。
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
import { RECIPES } from "../content/recipes";

/** 持たせている料理と位置。`dish` は料理の slug（`content/game.ts` の `GAME_RECIPES`） */
export type Held = { dish: string; x: number; y: number; s: number };

/** 枠の中の矩形（左上と幅・高さ）。単位は呼ぶ側の単位のまま */
export type Rect = { x: number; y: number; w: number; h: number };

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

const within = (v: unknown, r: readonly [number, number]): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= r[0] && v <= r[1];

/** くらしで作れる料理（`GAME_RECIPES`）の slug → 料理のスタンプ（`RECIPES` の `icon`） */
const STAMP = new Map<string, string>();
for (const g of GAME_RECIPES) {
  const icon = RECIPES.find((r) => r.slug === g.slug)?.icon;
  if (icon) STAMP.set(g.slug, icon);
}

/**
 * 料理の絵の URL。**料理の絵を引くのはここだけ。** 無ければ null（描かない）。
 *
 * いまは仮に、料理のスタンプ（`/sprites/food-*.webp`）を使う。
 * 本物の絵（`/game/dish/<slug>.webp`、`/game/art.json` に並ぶ）が届いたら
 * ここだけを切り替える（#1635。`docs/island-character.md` の現状との差）。
 *
 * 道は `/` から始まる同じ置き場の道。島の画面もアラート（同じ置き場に出る）も、
 * そのまま読める。
 */
export function dishSrc(slug: string): string | null {
  const icon = STAMP.get(slug);
  return icon ? `/sprites/${icon}.webp` : null;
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

/**
 * 枠（幅 `w`・高さ `h`。左上が原点）の中で、料理を収める正方形。
 * 枠の外へはみ出すことがある（端に寄せた料理）。切らずにそのまま返す。
 */
export function heldRect(held: Held, w: number, h: number): Rect {
  const side = held.s * Math.min(w, h);
  return { x: held.x * w - side / 2, y: held.y * h - side / 2, w: side, h: side };
}

/**
 * 正方形 `r` の中に、縦横比 `ar`（幅÷高さ）の絵を `contain` で置いた矩形。
 * 絵の比が読めないうち（`ar` が 0 や NaN）は正方形のまま返す。
 */
export function containIn(r: Rect, ar: number): Rect {
  if (!(ar > 0) || !Number.isFinite(ar)) return r;
  const w = ar >= 1 ? r.w : r.w * ar;
  const h = ar >= 1 ? r.h / ar : r.h;
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}

/**
 * 描かれた体の範囲（枠に対する割合 `[左, 上, 幅, 高さ]`）と、料理の正方形を
 * 合わせた範囲。**アラートの箱に収めるときだけ使う**（字と重ねないため。C-13）。
 *
 * 料理は正方形のまま数える。絵が届く前と後で、体の大きさが跳ねないように。
 * @param ar 絵の枠の縦横比（幅÷高さ）
 */
export function heldUnion(
  body: readonly [number, number, number, number],
  held: Held,
  ar: number,
): [number, number, number, number] {
  /* 割合のまま重ねるために、枠を「幅 ar・高さ 1」と見て正方形を出し、割合へ戻す */
  const a = ar > 0 && Number.isFinite(ar) ? ar : 1;
  const r = heldRect(held, a, 1);
  const x0 = Math.min(body[0], r.x / a);
  const y0 = Math.min(body[1], r.y);
  const x1 = Math.max(body[0] + body[2], (r.x + r.w) / a);
  const y1 = Math.max(body[1] + body[3], r.y + r.h);
  return [x0, y0, x1 - x0, y1 - y0];
}
