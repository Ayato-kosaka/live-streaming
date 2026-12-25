"use client";

/**
 * **島の中の遊び: 名所写真家（塔に登る → 影を選ぶ → 撮る）。**（VU-105。仕組みは V-C06・V-C07）
 *
 * - `climb.ts` 塔の戸口のボタンから場面へ
 * - `Door4.tsx` 塔の扉の絵を押せるようにする（店・コンロの絵と同じ）
 * - `Photo4.tsx` 画面の部品（ボタン2つ・1行・名前と星）
 * - `play.ts` 段の進みかた・指・時計・口とのやりとり
 * - `draw.ts` 眺めの絵（海・霧・影・手すり・ランタン・輪・枠・掲げる1枚）
 * - `geo.ts` 置き場と、「いま」の合図の数（自己テストが見る）
 */

import { DECK4, placeOf } from "../../district";
import type { PlayProps4, WorldPlay4 } from "../plays";
import { climb4 } from "./climb";
import { Door4 } from "./Door4";
import { Photo4 } from "./Photo4";

const Layer = (p: PlayProps4) => (
  <>
    <Door4 {...p} />
    <Photo4 {...p} />
  </>
);

export const photo4: WorldPlay4 = {
  id: "photo",
  ready: true,
  spots: () => [{ id: "tower", x: DECK4[0], y: DECK4[1], focus: true }],
  act: (spot) => (spot === "tower" ? { label: `${placeOf("tower")?.name ?? "塔"}にのぼる`, run: climb4 } : null),
  Layer,
};
