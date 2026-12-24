import type { Metadata } from "next";

import { Body, Head, Keyword, NextRead, Points, SceneButton, Sec, Shorts, Sources, photosOf, Streams, Toc, Writer, shownShorts } from "@/components/travel/article/Article";
import { jpDate } from "@/components/travel/article/scene";
import { CITY_STREAMS } from "@/content/cityStreams";
import { travelArticle, travelArticleCrumbs, travelArticleImage, travelArticleShare, travelCity, TRAVEL, TRAVEL_LABEL } from "@/content/travel";
import { ARTICLE as A } from "@/content/travel/albania/shkoder-banknote";
import PageShell from "@/components/ui/PageShell";
import { JsonLd, articleLd } from "@/lib/jsonld";
import { articleLead } from "@/lib/seoText";

import "@/components/travel/article/article.css";

/**
 * 記事「シュコドラの宿で「20ユーロ」を出したら、セルビアのお札だった【2026年12月】」。F-097 のショートの行き先の1枚（あやと 2026-11-26「ショート投稿する時に、
 * あやと島の記事書いて欲しい…記事をショートと本編からリンクして、記事からショートをリンクする双方向」）。
 * 2026年第52週のショート（`shorts/videos/w52-60yen`）。型はスプリトのステーキ（`croatia/split/steak/page.tsx`）と同じ。
 *
 * - **読む人**: シュコドラのホステルに泊まる旅行者が「宿代はいくら・現金は要るか」を調べる。バルカンの国を続けて回る人が、使い残したお札の扱いを知りたい
 * - **狙う語**: シュコドラ ホステル／アルバニア 現金／セルビア ディナール 余り
 *
 * **字は1つもここに書かない。** 記事の字は `content/travel/albania/shkoder-banknote.ts`（`python/guide_article.py` が台本
 * `python/data/guide/albania/shkoder/banknote.json` と facts.json から焼く）。本文はあやとの一人称の旅の記録（`docs/guide-blog.md`）。
 */
const COUNTRY = "albania";
const CITY = "shkoder";
const SLUG = "banknote";
const PATH = travelArticle(COUNTRY, CITY, SLUG).href;

export const metadata: Metadata = travelArticleShare(COUNTRY, CITY, SLUG, {
  title: A.title,
  description: articleLead(A),
});

/** 行った日（配信の日）。行った箱の日付と同じ1日 */
const DAY = "2026-12-23";

/** 配信の一覧で、畳まずに見せる本数（場面をよく引いた回から） */
const STREAMS_OPEN = 2;

export default function ShkoderBanknotePage() {
  const city = travelCity(COUNTRY, CITY);
  const all = CITY_STREAMS[A.streams.country]?.[A.streams.city] ?? [];
  const cited = A.streams.videos.map((v) => {
    const s = all.find((x) => x.videoId === v);
    if (!s) throw new Error(`shkoder/banknote/page.tsx: 場面を引いた回 ${v} が配信の一覧（cityStreams.ts）に無い`);
    return s;
  });
  const ext = A.sections.flatMap((s) => s.keyword?.ext ?? []);
  const n = A.sections.length + 2;
  /** この記事のショート（#1453）。名簿に在る（公開された）ものだけ。空の間は欄も目次の行も出さない */
  const shorts = shownShorts(A.shorts ?? []);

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

        {/* 先に答え → 目次。行けるかだけ知りたい人は、答えの箱で帰れるように */}
        <Sec id={A.answer.id} n={1} icon={A.answer.icon} h={A.answer.h} answer={A.answer.text} className="ta-first">
          <Points points={A.answer.points} />
          <p className="ta-note">{A.answer.note}</p>
        </Sec>

        <Toc
          items={[
            { id: A.answer.id, label: A.answer.toc, icon: A.answer.icon },
            ...A.sections.map((s) => ({ id: s.id, label: s.toc, icon: s.icon })),
            ...(shorts.length ? [{ id: "shorts", label: "この記事のショート", icon: "film" as const }] : []),
            { id: "streams", label: "この記事の配信", icon: "youtube" as const },
          ]}
        />

        {A.sections.map((s, i) => (
          <Sec key={s.id} id={s.id} n={i + 2} icon={s.icon} h={s.h} answer={s.answer}>
            <Body blocks={s.body} sizes="(min-width: 720px) 520px, 92vw" />
            {s.scene && <SceneButton at={s.scene} />}
            {s.keyword && <Keyword k={s.keyword} />}
          </Sec>
        ))}

        {shorts.length > 0 && (
          <Sec id="shorts" n={n} icon="film" h="この記事のショート">
            <Shorts shorts={shorts} />
          </Sec>
        )}

        <Sec id="streams" n={shorts.length ? n + 1 : n} icon="youtube" h="この記事の配信">
          <Streams open={cited.slice(0, STREAMS_OPEN)} rest={cited.slice(STREAMS_OPEN)} />
        </Sec>

        <NextRead
          items={[
            { href: city.href, title: `${city.name}のガイド`, note: "見どころ・食べもの・気をつけること", icon: "guide" },
            { href: TRAVEL, title: TRAVEL_LABEL, note: "あやとが歩いた国の記録", icon: "globe" },
          ]}
        />
        <Writer />
        <Sources ext={ext} photos={photosOf(A)} />
      </article>
    </PageShell>
  );
}
