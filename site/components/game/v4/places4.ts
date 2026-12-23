/**
 * **施設が使えるかの読み方。**（答えは口の `view.places`。画面は趣味やレベルから自分で判定しない）
 *
 * 前は画面ごとに「施設 → 趣味」の表を持ち、くらしを読み終える前は全部に錠を描いていた（2026-12-23 の総点検）。
 * 「まだ分からない」を、使えない・使えるのどちらとも別の答えにして、読み終えるまで錠を描かせない。
 *
 * 場所の表（立つ所・開く板・趣味・絵）を1つにまとめるときも、このファイルに置く。
 */

import type { PlaceOpen4, View4 } from "./api4";
import type { PlaceId4 } from "./district";

/** 使える・まだ使えない（始める趣味と、それが開く島民レベルつき）・まだ分からない（くらしを読む前・前の口） */
export type Open4 = PlaceOpen4 | { open: null };

/**
 * 施設が使えるか。
 * @param view くらし（読む前は null）
 * @param place 施設
 * @return 答え
 */
export const openOf4 = (view: Pick<View4, "places"> | null | undefined, place: PlaceId4): Open4 => view?.places?.[place] ?? { open: null };
