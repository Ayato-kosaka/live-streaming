import type { Metadata } from "next";

import { Body, Head, NextRead, Points, SceneButton, Sec, Sources, photosOf, Streams, Toc, Writer } from "@/components/travel/article/Article";
import { jpRange } from "@/components/travel/article/scene";
import { CITY_STREAMS } from "@/content/cityStreams";
import { travelArticle, travelArticleCrumbs, travelArticleImage, travelArticleShare, travelCity, travelPage, TRAVEL, TRAVEL_LABEL } from "@/content/travel";
import { ARTICLE as A } from "@/content/travel/georgia/tbilisi-hill";
import PageShell from "@/components/ui/PageShell";
import { JsonLd, articleLd } from "@/lib/jsonld";
import { articleLead } from "@/lib/seoText";

import "@/components/travel/article/article.css";

/**
 * 記事「山頂の遊園地まで歩いて登ってきた【2026年9月】」。#1228。山頂の遊園地とワイン&フードフェスティバルの日（2026-09-06）を1枚に厚く書く
 * （あやと 2026-11-19「がっつり書いた行ったは、モーダルではなくページ遷移でもいい」）。街のガイドの窓には要約と「続きを読む」だけを残す。
 *
 * ## 誰が、何を調べて読むか
 *
 * - **読む人**: トビリシに数日いる個人旅行者が、前の晩に「山頂の遊園地へ歩いて登れるか」「夜景はどうか」を調べる
 * - **狙う語**: 「トビリシ 山頂 遊園地」「トビリシ 夜景」「トビリシ ワイン&フードフェスティバル」
 * - **得て帰るもの**: 頭が痛くなった急坂・道草を食いすぎた遊園地・会場を探して迷ったフェスティバル・一番きれいだと言った夜景、を1日の流れで
 *
 * **字は1つもここに書かない。** 記事の字は `content/travel/georgia/tbilisi-hill.ts`
 * （`python/guide_article.py` が台本 `python/data/guide/georgia/tbilisi/hill.json` と facts.json から焼く）。
 * 本文はあやとの一人称の旅の記録（`docs/guide-blog.md`）。並びはマトカ渓谷の記事と同じ部品。
 */

const COUNTRY = "georgia";
const CITY = "tbilisi";
const SLUG = "hill";
const PATH = travelArticle(COUNTRY, CITY, SLUG).href;

export const metadata: Metadata = travelArticleShare(COUNTRY, CITY, SLUG, {
  title: A.title,
  description: articleLead(A),
});

/** 行った日（配信の日）。最初と最後の日 */
const FROM = "2026-09-06";
const TO = "2026-09-06";

/** 配信の一覧で、畳まずに見せる本数（場面をよく引いた回から） */
const STREAMS_OPEN = 2;

export default function TbilisiHillPage() {
  const country = travelPage(COUNTRY);
  const city = travelCity(COUNTRY, CITY);
  /* 配信の一覧（cityStreams.ts）の国の欄をまたいで探す（一覧に無ければ止めるのは同じ） */
  const all = Object.values(CITY_STREAMS[A.streams.country] ?? {}).flat();
  const cited = A.streams.videos.map((v) => {
    const s = all.find((x) => x.videoId === v);
    if (!s) throw new Error(`tbilisi/hill/page.tsx: 場面を引いた回 ${v} が配信の一覧（cityStreams.ts）に無い`);
    return s;
  });
  const ext = A.sections.flatMap((s) => s.keyword?.ext ?? []);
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
          went={{ from: FROM, text: jpRange(FROM, TO) }}
          published={A.published}
          updated={A.updated}
        />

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
        <Sources ext={ext} photos={photosOf(A)} />
      </article>
    </PageShell>
  );
}
