/**
 * **Ver.4 の島の画面（`Isle4.tsx`）が、物語の層と目的地の印のために守る小さな決まり。**（#1810 の 2026-12-13 の依頼）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く（自己テスト `gamev4_storyasks_selftest.mjs` が tsc に通して読む）。
 * `slot4.ts` は物語の層の一式を読み込む差し込み口なので、ここに分けている。
 */

/** 点（ワールド座標）を行き先にしたときの、足した点の鍵（`Isle4.tsx` の `spots` の最後の1つ） */
export const GOAL4 = "goal";

/** 予定地の様子: 建つ前・本人がまだ布を外していない・布を外して物語の途中・建った */
export type Plot4 = "site" | "veil" | "story" | "built";

/**
 * **予定地の様子**（決めるボタンの字と、押したときの動きは、どちらもこれで決める）。本人の書類の布の欄（口の `veils`。建った
 * 名所しか返さない）を、島の開きの口（`open`）より先に見る。島の開きは別の口で、読めない・まだ古いことがある。前は
 * そのあいだ、帯が「名所の布を外しに行く」と言うのに、着いても「予定地を見る」しか出なかった（字だけの通しのプレイ 2026-12-22）
 * @param id 予定地の id
 * @param open 島の開きの口の `open`（読めていなければ null）
 * @param veils 本人の布の欄（名所の id → 様子）
 * @return 様子
 */
export function plot4(id: string, open: Readonly<Record<string, number>> | null | undefined, veils: ReadonlyMap<string, "veil" | "story">): Plot4 {
  return veils.get(id) ?? (open?.[id] ? "built" : "site");
}

/** 行き方の一覧など、物語の層の外から引いた道の印（`routing4` の頭） */
const BY_MENU = "menu:";

/**
 * **いま島に引いてある道を、物語の層に渡す字にする**（`StoryHost4.routing`）。だれが引いた道かを字に入れる。点への道は、
 * 帯の相手への道も、行き方の「採集の場所」への道も描き手の鍵が同じ（`GOAL4`）で、鍵だけでは見分けられなかった
 * @param route 描き手の行き先（無ければ null）
 * @param byMenu 物語の層の外（行き方の一覧・いまやること）から引いたか
 * @return 字（無ければ null）
 */
export function routing4(route: { id: string } | null, byMenu: boolean): string | null {
  return route ? (byMenu ? BY_MENU + route.id : route.id) : null;
}

/**
 * **帯の手順の印を引き直すか。** 物語の層の外から引いた道が着いて消えたときだけ。帯の印は、その道に上書きされて消えている。
 * 物語の層が自分で引いた道が消えたときは引き直さない（着いた。離れたら、層が引き直す）
 * @param was 前の `routing4`
 * @param now いまの `routing4`
 * @return 引き直すか
 */
export function redraws4(was: string | null, now: string | null): boolean {
  return now === null && !!was?.startsWith(BY_MENU);
}

/**
 * **物語の層が、いまの道に手を出さずに待つか**（引かない・消さない）。遊ぶ人が行き方の一覧から引いた道があるあいだは、その道が
 * 正。前は、話す相手のそばから行き方で別の所へ歩くと、相手から離れた所で層が相手への道を引き直し、歩いている道と
 * 「自動で歩く」が消えて、行きたい所へ着けなかった（記録 #408）。着いて道が消えたら `redraws4` で引き直す。
 * 帯の手順が替わったとき・帯を押したとき（`asked`）は、帯の行き先を引く
 * @param routing いまの `routing4`
 * @param drawn 前に帯の道を扱ったときの手順の鍵
 * @param step いまの帯の手順の鍵
 * @param asked 遊ぶ人が帯を押して、帯の道を頼んだか
 * @return 待つか
 */
export function yields4(routing: string | null, drawn: string, step: string, asked: boolean): boolean {
  return !!routing?.startsWith(BY_MENU) && !asked && drawn === step;
}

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
 *
 * 待つのは、**頼んだ所の点**が渡るまで。行き先を替えた回に、くらしの知らせなど別の理由で点が替わると、子（物語の層）の頼みの
 * あと・新しい点の前に effect が回り、渡るのは前の行き先の点。それで引くと、印は前の所を指し、「自動で歩く」は新しい所へ歩いて、
 * いつまでも着かなかった（旅の荷物が届いた瞬間。受入の巡回 2026-12-25）。
 * @param scene 描き手（まだ無ければ null。そのときは待つ）
 * @param spots いま描き手に渡した点
 * @param want 待っている行き先（遊び場の鍵か `goal`。無ければ null）
 * @param pin 着いたあと、行き先の印を残すか（行き方の一覧から引いた道は残さない）
 * @param at `goal` で頼んだ所（いちばん新しい頼み）
 * @return まだ待つ行き先（引いたら null）
 */
export function routeAfterSpots4(
  scene: { setRoute: (id: string | null, opt?: { pin?: boolean }) => void } | null,
  spots: readonly { id: string; x: number; y: number }[],
  want: string | null,
  pin: boolean,
  at: { x: number; y: number } | null,
): string | null {
  if (!scene || !want) return want;
  if (want === GOAL4 && !spots.some((s) => s.id === GOAL4 && s.x === at?.x && s.y === at.y)) return want;
  scene.setRoute(want, { pin });
  return null;
}
