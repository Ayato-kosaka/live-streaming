import type { Metadata } from "next";

import { CountryRecordPage, mustRecord, recordMetadata } from "../record";

/**
 * ベルギーの国の面（`/travel/belgium`）。**型はほかの国と同じ1つ**（`../record.tsx`）。
 *
 * リエージュが記事だけの入口の面（`app/travel/belgium/liege/`。#1537）になり、`app/travel/belgium/` が静的な段になったので、
 * `[slug]` はこの国の道を持てなくなった。だから道を固定にした（`content/travel.ts` の `WALKED_FIXED`）。
 * 中身は同じ型なので、見た目は変わらない。共有の絵も `[slug]` のときと同じ地図の1枚（`map`）のまま。
 */
const R = mustRecord("belgium");

export const metadata: Metadata = recordMetadata(R);

export default function BelgiumPage() {
  return <CountryRecordPage r={R} />;
}
