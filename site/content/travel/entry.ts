import { streamsOfCity, type CityStream } from "@/content/cityStreams";
import { countryNameBySlug } from "@/content/countries";
import { STAYS } from "@/content/stays";
import { TRAVEL_ARTICLES, travelCity, type TravelCity } from "@/content/travel";
import { articleOf } from "@/content/travel/articles";
import type { IconName } from "@/components/ui/Icon";
import type { Photo } from "@/components/travel/article/types";

/**
 * **入口の面（ガイドを書かず、記事だけの街。`docs/adr/0045-city-entry-page.md`）の中身。** 字は持たず、持ち主から引く:
 * 名前は街の名簿（`content/cities.ts`）、街の期間はその街の配信の最初と最後の日（国の滞在の期間は街の期間ではない。滞在の表は鍵だけ）、記事の題・要約・表紙は
 * 記事の中身（`content/travel/articles.ts`）。面（`components/travel/CityEntry.tsx`）・国の面のカード（`CityCard`）・
 * 索引（`lib/pages.ts`）はここから読む。
 */
export type EntryArticle = { href: string; title: string; note: string; icon: IconName; cover: Photo | null; updated: string; published: string };

export type EntryFacts = {
  city: TravelCity;
  /** 国の名前（国の記録か、滞在の表の `name`） */
  countryName: string;
  /** その街に居た滞在（鍵で結んだ行。着いた順）。`to` が空なら、いまここ */
  stays: { from: string; to: string }[];
  /** その街の配信（`content/cityStreams.ts`。日付の古い順）と、その最初・最後の日。配信が無ければ `span` は null */
  streams: CityStream[];
  spans: { from: string; to: string }[];
  /** 札にする記事。街が下書きのあいだは下書きの記事も（あやとが読むときに辿れる。スコピエと同じ）。新しい順 */
  articles: EntryArticle[];
  /** 表紙の絵。記事の表紙のうち、いちばん新しい記事のもの（無ければ null） */
  cover: Photo | null;
  /** 面に見える最後の更新日 */
  updated: string;
};

/** 配信の日（古い順）を、7日以上あいた所で切った範囲に。街を出て戻ってきた街が、ひと続きに見えないように */
function spansOf(dates: string[]): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  for (const d of dates) {
    const last = out.at(-1);
    const gap = last ? (Date.parse(`${d}T00:00:00Z`) - Date.parse(`${last.to}T00:00:00Z`)) / 86_400_000 : 0;
    if (last && gap < 7) last.to = d;
    else out.push({ from: d, to: d });
  }
  return out;
}

export function entryOf(country: string, slug: string): EntryFacts {
  const city = travelCity(country, slug);
  if (!city.entry) throw new Error(`content/travel/entry.ts: ${country}/${slug} は入口の面ではない（content/cities.ts に entry: true が無い）`);
  const countryName = countryNameBySlug(country)?.name ?? STAYS.find((s) => s.country === country)?.name;
  if (!countryName) throw new Error(`content/travel/entry.ts: ${country} の名前が国の記録にも滞在の表にも無い`);
  /* 鍵で結ぶ（名前の字の一致では結ばない。M-6）。結べなければ止める——期間を黙って空にしない */
  const stays = STAYS.filter((s) => s.country === country && (s.towns ?? []).some((t) => t.city === slug))
    .sort((a, b) => a.from.localeCompare(b.from))
    .map((s) => ({ from: s.from, to: s.to }));
  if (!stays.length) throw new Error(`content/travel/entry.ts: ${country}/${slug} に居た滞在が無い（content/stays.ts の ${country} の行の cities に "${slug}" を書く）`);
  const articles: EntryArticle[] = TRAVEL_ARTICLES.filter((a) => a.country === country && a.city === slug && (!a.draft || city.draft))
    .map((a) => {
      const x = articleOf(a.country, a.city, a.slug);
      return { href: a.href, title: x.h1[0].replace(/【[^】]*】/g, "").trim(), note: x.h1.slice(1).join(""), icon: x.answer.icon, cover: x.cover, updated: x.updated, published: x.published };
    })
    .sort((a, b) => b.published.localeCompare(a.published));
  const streams = [...streamsOfCity(country, city.name)].sort((a, b) => a.date.localeCompare(b.date));
  return {
    city,
    countryName,
    stays,
    streams,
    spans: spansOf(streams.map((s) => s.date)),
    articles,
    cover: articles.find((a) => a.cover)?.cover ?? null,
    updated: articles.map((a) => a.updated).sort().at(-1) ?? stays.at(-1)!.from,
  };
}
