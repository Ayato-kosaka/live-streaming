import type { Metadata } from "next";
import Link from "next/link";

import { Figure } from "@/components/travel/article/Article";
import { jpRange } from "@/components/travel/article/scene";
import Flag from "@/components/ui/Flag";
import Icon from "@/components/ui/Icon";
import { Panel, StreamCard } from "@/components/ui/Bits";
import Fold from "@/components/ui/Fold";
import { PageHead } from "@/components/ui/PageHead";
import PageShell from "@/components/ui/PageShell";
import { streamsOfCity } from "@/content/cityStreams";
import { travelCityCrumbs, travelCityShare, travelPage } from "@/content/travel";
import { entryOf } from "@/content/travel/entry";
import { JsonLd, abs } from "@/lib/jsonld";

import "@/components/travel/article/article.css";

/**
 * **入口の面（ガイドを書かず、記事だけの街の `/travel/<国>/<街>`）。** `docs/adr/0045-city-entry-page.md`。
 *
 * 面のファイル（`app/travel/<国>/<街>/page.tsx`）は、これを呼ぶ3行だけ。**字は1つも書かない**:
 * 名前・居た期間・記事の題と要約と表紙・配信は、持ち主（街の名簿・滞在の表・記事・街ごとの配信）から引く（M-20）。
 * 中身は 表紙 → 記事の札 → その街の配信 → 国の面へ。ガイドの骨組み（やりたいこと・見たいもの・料理）は持たない。
 */

/** 面の `metadata`。題と一文は名前と記事の題から組む（`robots` は街の印から。`travelCityShare`） */
export function entryMetadata(country: string, slug: string): Metadata {
  const e = entryOf(country, slug);
  return travelCityShare(country, slug, {
    title: `${e.city.name}（${e.countryName}）の旅の記事`,
    description: `${e.countryName}の${e.city.name}に行ってきた記録。${e.articles.map((a) => a.title).join("・")}。`,
  });
}

/** 配信は先の数本だけ並べ、残りは畳む（多い街で面が長くならないように） */
const STREAMS_SHOWN = 6;

export default function CityEntry({ country, city }: { country: string; city: string }) {
  const e = entryOf(country, city);
  const place = travelPage(country);
  const streams = streamsOfCity(country, e.city.name);
  const period = e.stays.map((s) => (s.to ? jpRange(s.from, s.to) : `${s.from.replaceAll("-", "/")}から`)).join("・");
  return (
    <PageShell crumbs={travelCityCrumbs(country, city)}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `${e.city.name}の記事`,
          itemListElement: e.articles.map((a, i) => ({ "@type": "ListItem", position: i + 1, name: a.title, url: abs(a.href) })),
        }}
      />
      <PageHead mark={<Flag slug={country} size={30} />} title={e.city.name} lead={`${e.countryName}。${period}に居ました。`} />

      {e.cover && (
        <div style={{ marginBottom: "var(--sp-5)" }}>
          <Figure p={e.cover} sizes="(min-width: 940px) 900px, 100vw" eager className="ta-cover" />
        </div>
      )}

      <Panel>
        <h2>{e.city.name}の記事</h2>
        <div className="tiles">
          {e.articles.map((a) => (
            <Link key={a.href} prefetch={false} className="tile" href={a.href}>
              <Icon name={a.icon} size={32} className="tile-icon" />
              <span className="tile-text">
                <b>{a.title}</b>
                <i>{a.note}</i>
              </span>
              <Icon name="right" size={16} className="tile-go" />
            </Link>
          ))}
        </div>
      </Panel>

      {streams.length > 0 && (
        <Panel>
          <h2>{e.city.name}からの配信</h2>
          <div className="scards">
            {streams.slice(0, STREAMS_SHOWN).map((v) => (
              <StreamCard key={v.videoId} videoId={v.videoId} title={v.title} date={v.date} />
            ))}
          </div>
          {streams.length > STREAMS_SHOWN && (
            <Fold title="ほかの配信" note={`${streams.length - STREAMS_SHOWN}本`}>
              <div className="scards">
                {streams.slice(STREAMS_SHOWN).map((v) => (
                  <StreamCard key={v.videoId} videoId={v.videoId} title={v.title} date={v.date} />
                ))}
              </div>
            </Fold>
          )}
        </Panel>
      )}

      <Panel>
        <Link prefetch={false} className="tile" href={place.href}>
          <Flag slug={country} size={32} />
          <span className="tile-text">
            <b>{e.countryName}のページへ</b>
          </span>
          <Icon name="right" size={16} className="tile-go" />
        </Link>
      </Panel>
    </PageShell>
  );
}
