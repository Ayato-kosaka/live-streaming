/**
 * **施設が使えるかの読み方。**（答えは口の `view.places`。画面は趣味やレベルから自分で判定しない）
 *
 * 前は画面ごとに「施設 → 趣味」の表を持ち、くらしを読み終える前は全部に錠を描いていた（2026-12-23 の総点検）。
 * 「まだ分からない」を、使えない・使えるのどちらとも別の答えにして、読み終えるまで錠を描かせない。
 */

import type { Hobby4, PlaceOpen4, View4 } from "./api4";
import { CARTS4, EATS4, SHOPS4, type PlaceId4 } from "./district";
import { eateryOf } from "./screens/place/fields4";

/** 使える・まだ使えない（始める趣味と、それが開く島民レベルつき）・まだ分からない（くらしを読む前・前の口） */
export type Open4 = PlaceOpen4 | { open: null };

/**
 * 施設が使えるか。
 * @param view くらし（読む前は null）
 * @param place 施設
 * @return 答え
 */
export const openOf4 = (view: Pick<View4, "places"> | null | undefined, place: PlaceId4): Open4 => view?.places?.[place] ?? { open: null };

/**
 * 施設と、使うのに始めておく趣味（どれか1つ。空なら、いつでも使える）。並びの先頭が、行き方で出す趣味の絵。
 * 口の表（`functions/src/game/v4/places4.ts` の `PLACE_USE4`）と同じ中身で、`site/selftest/gamev4_places_selftest.mjs` が突き合わせる。
 * **使えるかは、ここから決めない**（`openOf4`）。施設を足したら、ここに書くまで型検査が通らない
 */
export const PLACE_HOBBY4: Readonly<Record<PlaceId4, readonly Hobby4[]>> = {
  busstop: ["travel"],
  hostel: [],
  kitchen: ["cook"],
  store: [],
  market: [],
  diner: ["gourmet"],
  tower: ["photo"],
  recipe: ["cook", "travel", "gourmet"],
  edit: ["gourmet", "photo"],
  petshop: ["pet"],
  gather: [],
};

/**
 * 施設に添える趣味の絵と、錠を描くか。使えないときは始めれば使える趣味、使えるときはもう始めた趣味（名所写真家だけを始めた人の
 * 編集所に、始めていない美食家の絵を出さない）。くらしを読む前は、錠を描かない。
 * @param view くらし（読む前は null）
 * @param place 施設
 * @return 趣味と錠（趣味の要らない施設は null）
 */
export function placeHobby4(view: Pick<View4, "places" | "hobbies"> | null | undefined, place: PlaceId4): { hobby: Hobby4; locked: boolean } | null {
  const use = PLACE_HOBBY4[place];
  if (!use.length) return null;
  const o = openOf4(view, place);
  if (o.open === false) return { hobby: o.hobby, locked: true };
  return { hobby: use.find((h) => view?.hobbies?.find((x) => x.id === h)?.open) ?? use[0], locked: false };
}

/** 店か屋台の置き場の字（席の `at`）→ その扉の鍵 */
export const doorAt4 = (at: string | null | undefined): string | null => (at ? ([...SHOPS4, ...CARTS4].find((x) => x.at === at)?.spot ?? null) : null);

/**
 * **食べかけの席。** 食べている途中で席を立つと、口はその店を開けたまま待つ（席の並びには出ない）。始めていない・途中でないなら null。
 * 道を引く所は、どれもここを先に見る（空いた席だけを探して、閉まった店へ連れて行った）
 * @param view くらし
 * @return 店の扉の鍵と、料理
 */
export function keptSeat4(view: View4 | null | undefined): { spot: string; dish: string } | null {
  const g = view ? eateryOf(view) : undefined;
  const spot = g?.open ? doorAt4(g.play?.at) : null;
  return spot && g?.play ? { spot, dish: g.play.dish.id } : null;
}

/**
 * **料理通りへの道の行き先。** 食べかけの席があれば、その店の前。無ければ、レシピを持っている料理の通り（無ければ、物語の料理通り）。
 * いま店が開いている通りを選んで案内しない（どこに現れたかは、歩いて見つける。V-C04-15・決定の記録 0147）。
 * @param view くらし
 * @return 行き方の行き先
 */
export function openStreet4(view: View4 | null | undefined): string {
  const e = view ? eateryOf(view) : undefined;
  const street = e?.open ? e.dishes?.[0]?.street : undefined;
  return keptSeat4(view)?.spot ?? EATS4.find((x) => x.street === street)?.doors[0].id ?? "diner";
}
