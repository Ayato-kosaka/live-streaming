/**
 * **Ver.4 の島の画面（`Isle4.tsx`）が、物語の層と目的地の印のために守る小さな決まり。**（#1810 の 2026-12-13 の依頼）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く（自己テスト `gamev4_storyasks_selftest.mjs` が tsc に通して読む）。
 * `slot4.ts` は物語の層の一式を読み込む差し込み口なので、ここに分けている。
 */

/** 点（ワールド座標）を行き先にしたときの、足した点の鍵（`Isle4.tsx` の `spots` の最後の1つ） */
export const GOAL4 = "goal";

/**
 * 物語の操作か（`story.step`・`story.tip`）。物語の操作が断られたときは、島の画面は断りの字を出さない
 * （物語の層が、物語の言い方で自分の字を出す。#1810 の依頼2）。
 * @param type 送った操作の `type`
 * @return 物語の操作なら true
 */
export function storyOp4(type: string): boolean {
  return type.startsWith("story.");
}

/**
 * **足した点を描き手に渡したあとで、待っている行き先を引く。**（#1810 の 2026-12-13 04:01 の依頼）
 *
 * 点を行き先にするとき（`goal`）は、その点が描き手に渡っていなければ引かずに待つ。前は `setTimeout` で引いていたので、
 * 点が渡る前に引くと、描き手は前の点か、点の無い `goal` へ行き方を作り、最初の印と矢印が出なかった。
 * `Isle4.tsx` は、点を渡す effect の中で `setSpots(spots)` のすぐあとにこれを呼ぶ。
 * @param scene 描き手（まだ無ければ null。そのときは待つ）
 * @param spots いま描き手に渡した点
 * @param want 待っている行き先（遊び場の鍵か `goal`。無ければ null）
 * @return まだ待つ行き先（引いたら null）
 */
export function routeAfterSpots4(
  scene: { setRoute: (id: string | null) => void } | null,
  spots: readonly { id: string }[],
  want: string | null,
): string | null {
  if (!scene || !want) return want;
  if (want === GOAL4 && !spots.some((s) => s.id === GOAL4)) return want;
  scene.setRoute(want);
  return null;
}
