/**
 * **足もとに出す街のガイドを、その日に1本だけ選ぶ。**（あやと 2026-11-20）
 *
 * > 行ったのにスコピエ観光ガイドとかソフィア観光ガイドが出てきてる。
 * > これ全部出す気ですか。意味がわからない
 *
 * 前は全面の足もとに、公開した街のガイドを全部並べていた（`docs/seo.md` 2章 2026-11-18）。
 * 街は行くたびに増えるので、足もとが行った街の一覧になっていく。
 * **出すのは、いまいる街か、次に行く街の1本だけ。** 行った街のガイドは、
 * 国の面と `/travel` から辿れる。
 *
 * ## ここは型しか import しない
 *
 * 選ぶのは画面が出てからもう一度やる（`components/ui/FootGuide.tsx`）。
 * 全面の足もとに付く JS なので、滞在の表（`content/stays.ts`）を連れていかない。
 * 表を渡すのは面の側（`components/ui/PageShell.tsx`）で、ブラウザへは
 * `guideStops` が組んだ小さな並びだけが行く。
 *
 * 見張りは `site/selftest/guidestop_selftest.mjs`（本物の滞在の表で、選んだ1本が
 * 表紙の［いまここ］と食い違わないか）。
 */

import type { Stay } from "@/content/stays";
import type { TravelCity } from "@/content/travel";

/** 街のガイド1本。**案内の始まる日の順**に並ぶ（1つの滞在が街を移れば、同じ滞在から2本以上出る） */
export type GuideStop = {
  /** 街のガイドの道（`content/travel.ts` の `TRAVEL_CITIES`） */
  href: string;
  /** 街の名前（ガイドの h1 と同じ字） */
  name: string;
  /**
   * 案内が受け持つ最後の日（`YYYY-MM-DD`。この日までは居る）。**まだ決まっていなければ無い。**
   *
   * 滞在の行の出た日（`to`）か、同じ滞在のつぎの案内の `from` の前日の早いほう。空のあいだ（いまここ）は無い。
   */
  until?: string;
};

/**
 * 滞在の表から、足もとに出せる街のガイドを組む。
 *
 * 街を手で書かない——滞在の案内の面（`guides[].href`）が街のガイドの道と同じ案内だけを、始まる日の順に並べる
 * （国の案内しか持たない滞在は入らない。北マケドニアは国の面 `/travel/north-macedonia`）。
 * 終わる日は滞在の出た日（`to`）と、つぎの案内の前日の早いほう。**公開前の印（`draft`）の付いた街も入れる**（`components/ui/PageShell.tsx` の注）。
 */
export function guideStops(
  stays: readonly Pick<Stay, "from" | "to" | "guides">[],
  cities: Pick<TravelCity, "href" | "name">[],
): GuideStop[] {
  const dayBefore = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) - 86400_000).toISOString().slice(0, 10);
  return stays
    .flatMap((s) =>
      (s.guides ?? []).flatMap((g, i, all) => {
        const city = cities.find((c) => c.href === g.href);
        if (!city) return [];
        const start = g.from ?? s.from;
        const next = all[i + 1];
        const until = [s.to, next ? dayBefore(next.from ?? s.from) : ""].filter(Boolean).sort()[0];
        return [{ start, stop: { href: city.href, name: city.name, ...(until ? { until } : {}) } }];
      }),
    )
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((x) => x.stop);
}

/**
 * その日（日本時間の `YYYY-MM-DD`）に出す1本。**無ければ出さない。**
 *
 * 終わっていない滞在のうち、いちばんあとに始まるもの。次の国へ移る日が決まって
 * そこにガイドがあれば次の街、無ければいまいる街。いまいる街にガイドが無ければ何も出さない
 * ——前の街のガイドは、つぎの国へ移った日に終わっている（`until`）ので選ばれない。
 */
export function guideOn(stops: GuideStop[], day: string): GuideStop | undefined {
  for (let i = stops.length - 1; i >= 0; i--) {
    const s = stops[i];
    if (!s.until || s.until >= day) return s;
  }
  return undefined;
}
