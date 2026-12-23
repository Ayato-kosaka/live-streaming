/**
 * **「いまの1つ」の答えの形。**（帯の題と補足・目的地の印・メニューの印・決めるボタン・島民レベルの「いまやること」が、同じ1つの答えを読む）
 *
 * いまは5か所が、物語の手順からそれぞれ行き先を作っている（`story/Layer4.tsx` の `aim`・`now.ts` の `hudAim` と `menuAim`・
 * `Isle4.tsx` の `doNow`）。7つの手順で「いまやること」が帯と違う所を開いた（2026-12-23 の総点検）ので、作る所を1つにする。
 *
 * **いまは形だけ。** 答えを作る関数（`leadOf4`）は、帯の答えを正として、ここに書く
 */

import type { View4 } from "../api4";
import type { PlaceId4 } from "../district";
import type { Tile4 } from "../Menu4";
import type { Board4 } from "../slot4";
import type { Here } from "./aim";
import type { Who } from "./script";

/** 島の点 */
type XY = readonly [number, number];

/** どこで */
export type LeadAt4 =
  /** 話す人の前 */
  | { kind: "npc"; who: Who; at: XY }
  /** 採集のポイント（`gather` は拾う・揺する・掘るの別。鍵は口の `gather.points` と同じ） */
  | { kind: "gather"; gather: string; spot: number; at: XY }
  /** 施設 */
  | { kind: "place"; place: PlaceId4 }
  /** 画面（メニューから開く。`tile` はメニューの中で印を付ける項目） */
  | { kind: "board"; board: Board4; tile: Tile4 }
  /** 待つ（いつまでか。分からなければ null） */
  | { kind: "wait"; until: number | null }
  /** 行き先が無い（帯は `sub` で理由を言う） */
  | { kind: "none" };

/** いまの1つ */
export type Lead4 = {
  /** 何をするか（帯の題と、その下の1行） */
  title: string;
  sub: string | null;
  at: LeadAt4;
  /** 決めるボタンの字（無ければ出さない）。押した先は `at` と同じ */
  act: string | null;
  /** 物語の手順から来たものなら、その手順 */
  story: string | null;
};

/**
 * 「いまの1つ」を作る関数の形。
 * @param view くらし
 * @param here いま居る所・出ているポイント
 * @param now 島の時計の、いま
 */
export type LeadOf4 = (view: View4, here: Here, now: number) => Lead4;
