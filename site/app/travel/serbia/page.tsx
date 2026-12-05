import type { Metadata } from "next";

import { CountryRecordPage, mustRecord, recordMetadata } from "../record";

/**
 * セルビアの国の面（`/travel/serbia`）。**型はほかの国と同じ1つ**（`../record.tsx`）。
 *
 * 移る日（2026-12-05。**予定の日**で、配信で着いた日を確かめたら直す）に建てた。それまではベオグラードの面だけで、
 * パンくずは 島 › 歩いた国 › ベオグラード（`content/travel.ts` の `CITY_ONLY` の `before`）。
 * ブルガリアは入ってから6日、国の面が無く `/travel/bulgaria` が 404 だった（#1262）ので、こちらは移る日に建てる。
 *
 * 国の案内（ことば・通貨）はベオグラードの面が持っている。ここに書き写さない
 * （同じ字の面が2枚になると、検索の評価が割れる。#1262）。
 *
 * 道が固定の面なのは、`./belgrade/` が同じ段に在るから。歩き終わって `COUNTRIES` へ移ったら、
 * `WALKED_FIXED` へ移す（中身は同じ型なので、見た目は変わらない）。
 */
const R = mustRecord("serbia");

export const metadata: Metadata = recordMetadata(R);

export default function SerbiaPage() {
  return <CountryRecordPage r={R} />;
}
