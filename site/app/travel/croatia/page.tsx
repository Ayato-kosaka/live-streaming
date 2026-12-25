import type { Metadata } from "next";

import { CountryRecordPage, mustRecord, recordMetadata } from "../record";

/**
 * クロアチアの国の面（`/travel/croatia`）。**型はほかの国と同じ1つ**（`../record.tsx`）。
 *
 * 入った日（2026-12-12）に建てるはずが、出たあとの 2026-12-24 まで 404 だった。スプリトとドゥブロヴニクの
 * ガイドへ「歩いた国」から辿れず、検索の診断（#1262）で見つけて建てた。
 *
 * 国の案内（ことば・通貨）は街の面が持っている。ここに書き写さない
 * （同じ字の面が2枚になると、検索の評価が割れる。#1262）。
 *
 * 道が固定の面なのは、`./split/` と `./dubrovnik/` が同じ段に在るから。歩き終わって `COUNTRIES` へ移ったら、
 * `WALKED_FIXED` へ移す（中身は同じ型なので、見た目は変わらない）。
 */
const R = mustRecord("croatia");

export const metadata: Metadata = recordMetadata(R);

export default function CroatiaPage() {
  return <CountryRecordPage r={R} />;
}
