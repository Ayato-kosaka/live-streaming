/**
 * **足もとに出す街のガイドを、その日に1本だけ選ぶ。いまいる街の1本。**
 *
 * > 行ったのにスコピエ観光ガイドとかソフィア観光ガイドが出てきてる。
 * > これ全部出す気ですか。意味がわからない（あやと 2026-11-20）
 *
 * > このフッタに出るのって今いる場所じゃなかったでしたっけ？今いる場所だったら今はベオグラードで、
 * > 次はスプリットで、その次がドゥブロブニク（あやと 2026-12-08）
 *
 * 前は全面の足もとに、公開した街のガイドを全部並べていた（`docs/seo.md` 2章 2026-11-18）。
 * そのあと「終わっていない案内のうち、いちばんあとに始まる1本」にした（2026-11-20）が、
 * 1つの滞在が街を移る形（クロアチアのスプリト → ドゥブロヴニク。#1625）を入れた日から、
 * 終わる日を持たない最後の街（ドゥブロヴニク）が、ベオグラードに居るあいだも出ていた。
 * **出すのは、その日にいる街の1本。いまいる街にガイドが無ければ、次に行く街の1本**
 * （[ADR 0047](../../docs/adr/0047-footer-guide-current-place.md)・`docs/spec/model.md` M-34）。
 * 行った街のガイドは、国の面と `/travel` から辿れる。
 *
 * ## ここは型と、何も import しない本しか import しない
 *
 * 選ぶのは画面が出てからもう一度やる（`components/ui/FootGuide.tsx`）。
 * 全面の足もとに付く JS なので、滞在の表（`content/stays.ts`）を連れていかない。
 * 表を渡すのは面の側（`components/ui/PageShell.tsx`）で、ブラウザへは
 * `guideStops` が組んだ小さな並びだけが行く。案内の期間の切りかたは、表紙の札と同じ
 * `lib/guideDay.ts` の `cutGuides` 1本（あちらも何も import しない）。
 *
 * 見張りは `site/selftest/guidestop_selftest.mjs`（本物の滞在の表で、1日ずつ選んだ1本が
 * その日にいる街か）。
 */

import type { Stay } from "@/content/stays";
import type { TravelCity } from "@/content/travel";
import { cutGuides } from "./guideDay";

/** 街のガイド1本。**案内の始まる日の順**に並ぶ（1つの滞在が街を移れば、同じ滞在から2本以上出る） */
export type GuideStop = {
  /** 街のガイドの道（`content/travel.ts` の `TRAVEL_CITIES`） */
  href: string;
  /** 街の名前（ガイドの h1 と同じ字） */
  name: string;
  /** 案内が受け持つ最初の日（`YYYY-MM-DD`。滞在の着いた日か、案内の `from`） */
  from: string;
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
 * 期間は `lib/guideDay.ts` の `cutGuides`（表紙の札と同じ切りかた）。**公開前の印（`draft`）の付いた街も入れる**（`components/ui/PageShell.tsx` の注）。
 */
export function guideStops(
  stays: readonly Pick<Stay, "from" | "to" | "guides">[],
  cities: Pick<TravelCity, "href" | "name">[],
): GuideStop[] {
  /* **境目の日は入った国が取る**（`content/stays.ts` の「行の決まり」）。次の滞在が着いた日に出た滞在は、その前の日で切る。
     出た日まで持たせると、入った国の案内が下書き（`draft`）で落ちている日に、前の国の街が境目の日にも残った
     （2回目のアルバニア、#1651。12/22 にドゥブロヴニクが出ていた） */
  const prevDay = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) - 86400_000).toISOString().slice(0, 10);
  const endOf = (to: string) => (stays.some((n) => n.from === to) ? prevDay(to) : to);
  return stays
    .flatMap((s) =>
      cutGuides({ from: s.from, ...(s.to ? { to: endOf(s.to) } : {}) }, s.guides ?? []).flatMap((g) => {
        const city = cities.find((c) => c.href === g.href);
        return city ? [{ href: city.href, name: city.name, from: g.from, ...(g.to ? { until: g.to } : {}) }] : [];
      }),
    )
    .sort((a, b) => a.from.localeCompare(b.from));
}

/**
 * その日（日本時間の `YYYY-MM-DD`）に出す1本。**無ければ出さない。**
 *
 * 1. **その日にいる街**（`from` ≦ その日 ≦ `until`）。国を移る日は、前の国の出た日と次の国の着いた日が
 *    重なる——入った国の街にする（あとに始まるほう。表紙の［いまここ］と同じ）
 * 2. いまいる街にガイドが無ければ（国の面しか無い国・滞在のあいだの日）、**次に行く街**（いちばん早く始まる、まだ始まっていない1本）
 * 3. どちらも無ければ出さない——行った街のガイドは、出た日の翌日から選ばれない
 */
export function guideOn(stops: GuideStop[], day: string): GuideStop | undefined {
  const here = stops.filter((s) => s.from <= day && (!s.until || day <= s.until)).pop();
  return here ?? stops.find((s) => s.from > day);
}
