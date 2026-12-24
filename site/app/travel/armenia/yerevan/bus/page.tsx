import type { Metadata } from "next";

import { Before, Body, Head, NextRead, Points, SceneButton, Sec, Sources, photosOf, Streams, Toc, Writer } from "@/components/travel/article/Article";
import { jpDate } from "@/components/travel/article/scene";
import { CITY_STREAMS } from "@/content/cityStreams";
import { travelArticle, travelArticleCrumbs, travelArticleImage, travelArticleShare, travelCity, travelPage, TRAVEL, TRAVEL_LABEL } from "@/content/travel";
import { ARTICLE as A } from "@/content/travel/armenia/yerevan-bus";
import PageShell from "@/components/ui/PageShell";
import { JsonLd, articleLd } from "@/lib/jsonld";
import { articleLead } from "@/lib/seoText";

import "@/components/travel/article/article.css";

/**
 * 記事「エレバンのバスの乗り方【2026年5月】」。#1228。行った日の話を厚く書く1枚（あやと 2026-11-19「がっつり書いた行ったは、モーダルではなくページ遷移でもいい」）。
 * 街のガイドの窓には要約と「続きを読む」だけを残す。
 *
 * ## 誰が、何を調べて読むか
 *
 * - **読む人**: エレバンに数日いる個人旅行者が、市バスの切符の買いかたと、乗ってから降りるまでを調べる
 * - **狙う語**: 「エレバン バス 乗り方」「エレバン バス 切符」「テルセル 券売機」
 * - **得て帰るもの**: バスでは現金が使えない・券売機テルセルの手順・来ないバスはアプリで探す・降りる場所は手前で、を乗った日の流れで
 *
 * **字は1つもここに書かない。** 記事の字は `content/travel/armenia/yerevan-bus.ts`
 * （`python/guide_article.py` が台本 `python/data/guide/armenia/yerevan/bus.json` と facts.json から焼く）。
 * 本文はあやとの一人称の旅の記録（`docs/guide-blog.md`）。並びはマトカ渓谷の記事と同じ部品。
 */

const COUNTRY = "armenia";
const CITY = "yerevan";
const SLUG = "bus";
const PATH = travelArticle(COUNTRY, CITY, SLUG).href;

export const metadata: Metadata = travelArticleShare(COUNTRY, CITY, SLUG, {
  title: A.title,
  description: articleLead(A),
});

/** 行った日（配信の日）。行った箱の日付と同じ1日 */
const DAY = "2026-05-10";

/** 配信の一覧で、畳まずに見せる本数（場面をよく引いた回から） */
const STREAMS_OPEN = 2;

export default function YerevanBusPage() {
  const country = travelPage(COUNTRY);
  const city = travelCity(COUNTRY, CITY);
  /* アルメニアの滞在は街を6つ持つので、配信の一覧（cityStreams.ts）は題名に街の名前がある回だけを街の欄に寄せる
     （エレバンの回は「エレバン」と「セヴァン湖」の欄に分かれる）。滞在の街の分けかたが変わっても引けるように、
     国の欄をまたいで探す（ティラナのスフラキの記事と同じ。一覧に無ければ止めるのは同じ） */
  const all = Object.values(CITY_STREAMS[A.streams.country] ?? {}).flat();
  const cited = A.streams.videos.map((v) => {
    const s = all.find((x) => x.videoId === v);
    if (!s) throw new Error(`yerevan/bus/page.tsx: 場面を引いた回 ${v} が配信の一覧（cityStreams.ts）に無い`);
    return s;
  });
  const ext = [...(A.before?.ext ?? []), ...A.sections.flatMap((s) => s.keyword?.ext ?? [])];
  const n = A.sections.length + 2;

  return (
    <PageShell crumbs={travelArticleCrumbs(COUNTRY, CITY, SLUG)}>
      <JsonLd
        data={articleLd({
          path: PATH,
          headline: A.title,
          description: A.description,
          datePublished: A.published,
          dateModified: A.updated,
          image: travelArticleImage(COUNTRY, A.cover),
        })}
      />
      <article className="tg ta">
        <Head
          h1={A.h1}
          lead={A.lead}
          cover={A.cover}
          went={{ from: DAY, text: jpDate(DAY) }}
          published={A.published}
          updated={A.updated}
        />
        {A.before && <Before b={A.before} />}

        {/* 先に答え → 目次。行けるかだけ知りたい人は、答えの箱で帰れるように */}
        <Sec id={A.answer.id} n={1} icon={A.answer.icon} h={A.answer.h} answer={A.answer.text} className="ta-first">
          <Points points={A.answer.points} />
          <p className="ta-note">{A.answer.note}</p>
        </Sec>

        <Toc
          items={[
            { id: A.answer.id, label: A.answer.toc, icon: A.answer.icon },
            ...A.sections.map((s) => ({ id: s.id, label: s.toc, icon: s.icon })),
            { id: "streams", label: "この記事の配信", icon: "youtube" as const },
          ]}
        />

        {A.sections.map((s, i) => (
          <Sec key={s.id} id={s.id} n={i + 2} icon={s.icon} h={s.h} answer={s.answer}>
            <Body blocks={s.body} sizes="(min-width: 720px) 520px, 92vw" />
            {s.scene && <SceneButton at={s.scene} />}
          </Sec>
        ))}

        <Sec id="streams" n={n} icon="youtube" h="この記事の配信">
          <Streams open={cited.slice(0, STREAMS_OPEN)} rest={cited.slice(STREAMS_OPEN)} />
        </Sec>

        <NextRead
          items={[
            { href: city.href, title: `${city.name}のガイド`, note: "見どころ・食べもの・気をつけること", icon: "guide" },
            { href: country.href, title: country.name, note: "国の案内。ことば・食べもの・お金", icon: "mountain" },
            { href: TRAVEL, title: TRAVEL_LABEL, note: "あやとが歩いた国の記録", icon: "globe" },
          ]}
        />
        <Writer />
        <Sources ext={ext} photos={photosOf(A)} before={!!A.before} />
      </article>
    </PageShell>
  );
}
