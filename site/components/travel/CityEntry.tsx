import type { Metadata } from "next";
import Link from "next/link";

import { Figure } from "@/components/travel/article/Article";
import { jpDate } from "@/components/travel/article/scene";
import Flag from "@/components/ui/Flag";
import Icon from "@/components/ui/Icon";
import { Panel, StreamCard } from "@/components/ui/Bits";
import Fold from "@/components/ui/Fold";
import { PageHead } from "@/components/ui/PageHead";
import PageShell from "@/components/ui/PageShell";
import { travelCityCrumbs, travelCityShare, travelPage } from "@/content/travel";
import { entryOf } from "@/content/travel/entry";
import { JsonLd, abs } from "@/lib/jsonld";
import { fitTitle, lead, ym } from "@/lib/seoText";
import { streamNth } from "@/lib/streamPart";

import "@/components/travel/article/article.css";

/**
 * **入口の面（ガイドを書かず、記事だけの街の `/travel/<国>/<街>`）。** `docs/adr/0045-city-entry-page.md`。
 *
 * 面のファイル（`app/travel/<国>/<街>/page.tsx`）は、これを呼ぶ3行だけ。**字は1つも書かない**:
 * 名前・居た期間・記事の題と要約と表紙・配信は、持ち主（街の名簿・滞在の表・記事・街ごとの配信）から引く（M-20）。
 * 中身は 表紙 → 記事の札 → その街の配信 → 国の面へ。ガイドの骨組み（やりたいこと・見たいもの・料理）は持たない。
 */

/**
 * 面の `metadata`。題と一文は名前と記事の題から組む（`robots` は街の印から。`travelCityShare`）。
 * 2026-12-08: 題に記事の本数と居た月、一文の頭に「いつ・どこに居たか」（面の頭の行と同じ期間と配信の本数）を足す。
 * 記事の副題（札の2行目）は、一文が160字に収まるときだけ添える（題 25字・一文 80字の線。`lib/seoText.ts`）
 */
export function entryMetadata(country: string, slug: string): Metadata {
  const e = entryOf(country, slug);
  const first = e.spans[0]?.from ?? e.stays[0].from;
  const where = `${e.city.name}（${e.countryName}）`;
  const period = e.spans.map((s, i) => spanJa(s.from, s.to, i > 0 && e.spans[i - 1].to.slice(0, 4) === s.from.slice(0, 4))).join("・");
  const head = `${period ? `${period}、` : ""}${e.countryName}の${e.city.name}にいたときの旅の記録${e.streams.length ? `（配信${e.streams.length}本）` : ""}。`;
  const withNotes = `記事は${e.articles.map((a) => `「${a.title}」${a.note ? `（${a.note}）` : ""}`).join("・")}。`;
  const plain = `記事は${e.articles.map((a) => `「${a.title}」`).join("・")}。`;
  return travelCityShare(country, slug, {
    title: fitTitle(
      `${where}の旅の記事${e.articles.length}本【${ym(first)}】`,
      `${where}の旅の記事${e.articles.length}本【${first.slice(0, 4)}年】`,
      `${where}の旅の記事`,
    ),
    description: lead(
      head,
      [...`${head}${withNotes}`].length <= 160 ? withNotes : plain,
      e.streams.length ? `${e.city.name}から配信した${e.streams.length}本のアーカイブつき。` : "",
    ),
  });
}

/** 「2025年4月24日〜29日」。同じ日なら1日だけ、同じ月なら後ろの月を省く、月がちがえば「〜5月2日」 */
function spanJa(from: string, to: string, sameYear = false): string {
  const head = (d: string) => (sameYear ? jpDate(d).replace(/^\d+年/, "") : jpDate(d));
  if (from === to) return head(from);
  const [y1, m1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return `${head(from)}〜${y1 !== y2 ? `${y2}年` : ""}${y1 === y2 && m1 === m2 ? "" : `${m2}月`}${d2}日`;
}

/** 配信は先の数本だけ並べ、残りは畳む（多い街で面が長くならないように） */
const STREAMS_SHOWN = 6;

export default function CityEntry({ country, city }: { country: string; city: string }) {
  const e = entryOf(country, city);
  const place = travelPage(country);
  const streams = e.streams;
  /* 同じ日に同じ題の配信が2本ある回（止まって立て直した回。ルクソール 2025-05-03）は、読み上げる名前に「この日の何本目か」を足す。
     数えるのは面に出る全部（畳みをまたぐ）。ぶつかっていない配信には渡さない（`app/travel/record.tsx` と同じ形） */
  const sameDay = new Map<string, string[]>();
  for (const v of streams) {
    const key = `${v.date}\u0000${v.title}`;
    sameDay.set(key, [...(sameDay.get(key) ?? []), v.videoId]);
  }
  /* 順番は始まった時刻で（`lib/streamPart.ts`。#1398） */
  const nthOf = (v: { date: string; videoId: string; title: string }) => {
    const ids = sameDay.get(`${v.date}\u0000${v.title}`);
    if (!ids || ids.length < 2) return undefined;
    return streamNth(v.videoId) ?? ids.indexOf(v.videoId) + 1;
  };
  const period = e.spans.map((s, i) => spanJa(s.from, s.to, i > 0 && e.spans[i - 1].to.slice(0, 4) === s.from.slice(0, 4))).join("・");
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
      <PageHead mark={<Flag slug={country} size={30} />} title={e.city.name} lead={period ? `${e.countryName}。${period}（配信${streams.length}本）` : e.countryName} />

      {/* 写真の出どころのリンクの当たりは下へ25px伸びる（article.css）。下の箱に食われて48pxを割らないよう、余白を足す */}
      {e.cover && (
        <div style={{ marginBottom: "calc(var(--sp-5) + 12px)" }}>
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
              <StreamCard key={v.videoId} videoId={v.videoId} title={v.title} date={v.date} nth={nthOf(v)} nthShown={streamNth(v.videoId) !== undefined} />
            ))}
          </div>
          {streams.length > STREAMS_SHOWN && (
            <Fold title="ほかの配信" note={`${streams.length - STREAMS_SHOWN}本`}>
              <div className="scards">
                {streams.slice(STREAMS_SHOWN).map((v) => (
                  <StreamCard key={v.videoId} videoId={v.videoId} title={v.title} date={v.date} nth={nthOf(v)} nthShown={streamNth(v.videoId) !== undefined} />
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
