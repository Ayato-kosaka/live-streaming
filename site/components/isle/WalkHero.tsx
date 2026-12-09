"use client";

/**
 * **歩くだけの島（いまの表紙の島）を、出す日にだけ配る入れ物。**
 *
 * 章から組んだ島（`IsleStage`）と、手で作った島（`components/island/IslandStage`）。
 * どちらもここで `next/dynamic` で読むので、**描いた島の束だけ**がブラウザへ行く。
 *
 * ## なぜ面（`app/page.tsx`）から直に読まないのか
 *
 * 面はサーバーの部品なので、そこから読んだブラウザの部品は、描かなくても**面の最初の束に全部入る**
 * （`next/dynamic` で包んでも同じ。実測: 遊ぶ島が表紙の日に、`IsleStage` の 70KB が
 * 遊ぶ島と同じ塊に入って配られていた）。ブラウザの部品の中の `next/dynamic` だけが、本当に後回しになる。
 *
 * `ssr: false` にはしない。サーバー側で焼いておけば、島が HTML に入ってすぐ出る
 * （画面が出てから組むと、スマホで 1.6秒ぶん遅れる。実測）。
 */

import dynamic from "next/dynamic";
import type { IsleSpec } from "./spec";
import type { Resident } from "@/components/island/IslandStage";

const IsleStage = dynamic(() => import("./IsleStage"));
const IslandStage = dynamic(() => import("@/components/island/IslandStage"));

export default function WalkHero({
  spec,
  cover,
  residents,
}: {
  /** 章から組んだ島。無ければ手で作った島 */
  spec: IsleSpec | null;
  cover?: boolean;
  /** 手で作った島の住人 */
  residents?: Resident[];
}) {
  return spec ? <IsleStage spec={spec} cover={cover} /> : <IslandStage residents={residents} />;
}
