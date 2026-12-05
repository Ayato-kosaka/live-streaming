import type { Metadata } from "next";

import { CountryRecordPage, mustRecord, recordMetadata } from "../record";

/**
 * イギリスの国の面（`/travel/uk`）。**型はほかの国と同じ1つ**（`../record.tsx`）。
 *
 * 前は `[slug]` の面が書き出していた。2026-12-05 にグラスゴー・リバプール・チェスター・バーミンガム・バース・ブリストルが
 * 記事だけの入口の面（`./<街>/`。#1535・ADR 0045）として同じ段に入り、`app/travel/uk/` が静的な段になったので、
 * `[slug]` はこの国の道を持てなくなった（エジプト・ヨルダンと同じ）。だから道を固定にした（`content/travel.ts` の `WALKED_FIXED`）。
 * 中身は同じ型なので、見た目は変わらない。共有の絵も `[slug]` のときと同じ地図の1枚（`map`）のまま。
 */
const R = mustRecord("uk");

export const metadata: Metadata = recordMetadata(R);

export default function UkPage() {
  return <CountryRecordPage r={R} />;
}
