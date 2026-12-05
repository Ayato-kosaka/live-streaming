import type { Metadata } from "next";

import { CountryRecordPage, mustRecord, recordMetadata } from "../record";

/**
 * アゼルバイジャンの国の面（`/travel/azerbaijan`）。**型はほかの国と同じ1つ**（`../record.tsx`）。
 *
 * 前は `[slug]` の面が書き出していた。バクーの入口の面（`./baku/`）が同じ段に入り、`app/travel/azerbaijan/` が
 * 静的な段になったので、`[slug]` はこの国の道を持てなくなった（エジプトと同じ）。だから道を固定にした
 * （`content/travel.ts` の `WALKED_FIXED`）。中身は同じ型。共有の絵も `[slug]` のときと同じ地図の1枚（`map`）。
 */
const R = mustRecord("azerbaijan");

export const metadata: Metadata = recordMetadata(R);

export default function AzerbaijanPage() {
  return <CountryRecordPage r={R} />;
}
