import type { Metadata } from "next";

import { Body, Head, Keyword, NextRead, Points, SceneButton, Sec, Shorts, Sources, photosOf, Streams, Toc, Writer, shownShorts } from "@/components/travel/article/Article";
import { jpDate } from "@/components/travel/article/scene";
import { CITY_STREAMS } from "@/content/cityStreams";
import { travelArticle, travelArticleCrumbs, travelArticleImage, travelArticleShare, travelCity, travelPage, TRAVEL, TRAVEL_LABEL } from "@/content/travel";
import { ARTICLE as A } from "@/content/travel/romania/bucharest-xmas-market";
import PageShell from "@/components/ui/PageShell";
import { JsonLd, articleLd } from "@/lib/jsonld";
import { articleLead } from "@/lib/seoText";

import "@/components/travel/article/article.css";

/**
 * 記事「ブカレストのクリスマスマーケットは入場無料で、遊園地みたいだった【2026年11月】」。F-097 のショートの行き先の1枚（あやと 2026-11-26「ショート投稿する時に、
 * あやと島の記事書いて欲しい…記事をショートと本編からリンクして、記事からショートをリンクする双方向」）。
 * 東ヨーロッパのクリスマスマーケットランキングのショート（1位がブカレスト。2026-11-29（現地の暦） の配信 AaHIlPiYMdI から。制作 #1899）。
 * 型はベオグラードのクリスマスマーケット（`../../../serbia/belgrade/xmas-market/page.tsx`）と同じ。終わりの「次に読む」で、ランキングのほかの街
 * （ソフィア・ベオグラード）のクリスマスマーケットの記事へつなぐ。
 *
 * - **読む人**: 冬のブカレストでクリスマスマーケットに行く人が「どこで・入場料は・何が食べられて・いくらか」を調べる
 * - **狙う語**: ブカレスト クリスマスマーケット／ルーマニア クリスマスマーケット／ブカレスト クリスマスマーケット 入場料
 *
 * **字は1つもここに書かない。** 記事の字は `content/travel/romania/bucharest-xmas-market.ts`（`python/guide_article.py` が台本
 * `python/data/guide/romania/bucharest/xmas-market.json` と facts.json から焼く）。本文はあやとの一人称の旅の記録（`docs/guide-blog.md`）。
 */
const COUNTRY = "romania";
const CITY = "bucharest";
const SLUG = "xmas-market";
const PATH = travelArticle(COUNTRY, CITY, SLUG).href;
/** ランキングのほかの街のクリスマスマーケットの記事（#1899。ショートで2位・3位） */
const SOFIA_XMAS = travelArticle("bulgaria", "sofia", "xmas");
const BELGRADE_XMAS = travelArticle("serbia", "belgrade", "xmas-market");

export const metadata: Metadata = travelArticleShare(COUNTRY, CITY, SLUG, {
  title: A.title,
  description: articleLead(A),
});

/** 行った日（配信の日）。行った箱の日付と同じ1日 */
const DAY = "2026-11-29";

/** 配信の一覧で、畳まずに見せる本数（場面をよく引いた回から） */
const STREAMS_OPEN = 2;

export default function BucharestXmasMarketPage() {
  const country = travelPage(COUNTRY);
  const city = travelCity(COUNTRY, CITY);
  const all = CITY_STREAMS[A.streams.country]?.[A.streams.city] ?? [];
  const cited = A.streams.videos.map((v) => {
    const s = all.find((x) => x.videoId === v);
    if (!s) throw new Error(`bucharest/xmas-market/page.tsx: 場面を引いた回 ${v} が配信の一覧（cityStreams.ts）に無い`);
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
            { href: SOFIA_XMAS.href, title: "ソフィアのクリスマスマーケット", note: "ブルガリアでいちばん大きいマーケット", icon: "market" },
            { href: BELGRADE_XMAS.href, title: "ベオグラードのクリスマスマーケット", note: "本物のモミの木のツリーとアイススケート場", icon: "tree" },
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
