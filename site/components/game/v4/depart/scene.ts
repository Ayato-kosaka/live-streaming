/**
 * **「出発」を押したあとの、旅に発つ短い場面の決まりと寸法。**（決定の記録 0122・`docs/island-game-v4-screens.md` VU-93）
 *
 * 旅に行くのは自分。乗り物に乗って街へ行き、すぐ島に帰ってくる。時間がかかるのは、買ったものが荷物で届くまで。
 * 場面は画面いっぱいに出すので、そのあいだ島に自分の姿は見えない（島の自分と、旅先の自分が同時に在ることにならない）。
 *
 * - 押した瞬間に始め、そのあいだに口の答えを待つ（場面の分だけ待たせない）。画面が白くなったところで島に戻し、答えを映す
 * - 押せばすぐ飛ばせる。動きを減らす設定・前に落ちた端末では、動かない1枚を短く見せる
 *
 * React も `@/` も読まない（自己テスト `site/selftest/depart_selftest.mjs` がその場で読む）
 */

import type { Ride4 } from "../api4";

/** 押してから、画面が白くなり始めるまで（ミリ秒。`depart.css` の動きの長さと組） */
export const GO_MS = 2300;
/** 動かない1枚を見せる長さ */
export const STILL_MS = 1300;
/** 白くなり始めてから、島へ戻す（答えを映して板を閉じる）まで */
export const WHITE_MS = 200;
/** 白い光が薄れて、場面が消えるまで（`depart.css` の `dp-gone` と組） */
export const OUT_MS = 360;
/** 島の支度（板が閉じる）を、白い光の下で待つ上限 */
export const HOLD_MS = 1800;
/** 「出発」の2度押しで飛ばさないように、出てすぐは押しても飛ばさない長さ */
export const GUARD_MS = 350;

/** 乗り物の絵の寸法（絵の横・縦に対する割合 %。実測） */
export type Car = {
  /** 絵の縦 ÷ 横 */
  tall: number;
  /** 場面の物差し（`--u`）に対する絵の横幅 */
  wide: number;
  /** 顔が見える窓: まん中の横・窓の下のふちの縦・窓の幅・窓の縦 ÷ 幅 */
  seat: { x: number; sill: number; w: number; up: number };
  /** 絵の下から切る割合（止まっている絵の、タイヤの下の雪の山。走っているあいだも付いてきて見えた。タイヤと影は場面が描く） */
  under: number;
  /** 車輪のまん中（横）と、縦・直径（絵の横に対する割合） */
  wheels: { x: readonly number[]; y: number; d: number };
};

/** 乗り物 → 寸法（徒歩は歩く姿なので持たない）。絵は `screens/place/look4.ts` の `rideArt4` */
export const CARS: Readonly<Partial<Record<Ride4, Car>>> = {
  bus: { tall: 571 / 1119, wide: 1.04, seat: { x: 53.5, sill: 59.4, w: 8.6, up: 1.28 }, under: 12.5, wheels: { x: [15.1, 74.9], y: 83.2, d: 11.4 } },
  mini: { tall: 498 / 707, wide: 0.9, seat: { x: 40.7, sill: 58.8, w: 10, up: 1.16 }, under: 10, wheels: { x: [21.6, 76], y: 86.7, d: 16 } },
  flix: { tall: 626 / 1559, wide: 1.08, seat: { x: 52.4, sill: 50.4, w: 12, up: 0.76 }, under: 10.5, wheels: { x: [16.7, 28.7, 75.1], y: 83, d: 10.8 } },
};

/**
 * 島に戻ったときの1行（「ただいま。ティラナの荷物が届くまで、あと3分」）。
 * @param city 行ってきた街
 * @param left 届くまでの残り（`story/left.ts` の `waitLeft`。もう届いていれば null）
 * @return 字
 */
export const homeLine = (city: string, left: string | null): string =>
  left ? `ただいま。${city}の荷物が届くまで、${left}` : `ただいま。${city}の荷物が届きました`;
