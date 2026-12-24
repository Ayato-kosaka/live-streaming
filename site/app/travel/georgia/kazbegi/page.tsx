import type { Metadata } from "next";
import Link from "next/link";

import About from "@/components/guidebook/About";
import Basics from "@/components/guidebook/Basics";
import Cover from "@/components/guidebook/Cover";
import HeadSum from "@/components/guidebook/HeadSum";
import { Buy, Eat, See } from "@/components/guidebook/Items";
import SheetHost from "@/components/guidebook/SheetHost";
import Sources from "@/components/guidebook/Sources";
import SpotsLd from "@/components/guidebook/SpotsLd";
import Toc, { tocOf } from "@/components/guidebook/Toc";
import Todo from "@/components/guidebook/Todo";
import Videos, { VideoLds } from "@/components/guidebook/Videos";
import Writer from "@/components/travel/article/Writer";
import Icon from "@/components/ui/Icon";
import PageShell from "@/components/ui/PageShell";
import { GUIDE_BY, firstWent } from "@/content/guidebook/heading";
import { coverShare, dress, readDrawn } from "@/content/guidebook/manifest";
import { KAZBEGI } from "@/content/guidebook/georgia-kazbegi";
import { travelCity, travelCityCrumbs, travelCityShare } from "@/content/travel";
import { JsonLd, articleLd } from "@/lib/jsonld";

import "@/components/guidebook/guidebook.css";

/**
 * カズベキ（ステパンツミンダ。ジョージア）のガイドブック。#1536
 *
 * ## 小さな町
 *
 * 人口1,326人（2014年の国勢調査）の山の町。見たいもの・店は、出どころで確かめられた全部（`docs/adr/0046-small-town-bounds.md`）。
 * 日帰りの遠出（ダリアリ渓谷・ジュタ・トルソ渓谷・グダウリ）は材料の `see` に入れ、見どころマップの外（矢印）に置く。
 *
 * ## 行った箱は、まだ無い
 *
 * あやとは 2025-08 と 2026-08 にカズベキに居た。骨組み（どんな街 → やりたいこと → 見たい → 食べたい → 買いたい → 基本情報）は
 * 外の出どころの事実で、行った印・カード・話・一言は、行った担当が配信の facts から焼く（`docs/guide-design.md` ★1・★4-2。
 * そのとき材料の `city.pre_trip` を外す）。企画「カズベキ遠征」の物語は伝説の面が持つので、ここに書かない。
 *
 * ## 誰が、何を調べて読むか
 *
 * 読む人と狙う語は組み立て（`python/data/guide/georgia/kazbegi/compose.json` の `persona` `terms`）。
 * いちばん大事なのは、トビリシから日帰りか1泊で、カズベキに何日いて何をするか決めかねている、
 * コーカサスを安く回る個人旅行者。狙う語は カズベキ 観光／カズベキ 見どころ／カズベキ 地図／ステパンツミンダ 観光。
 *
 * **字は1つもここに書かない。** 中身は `content/guidebook/georgia-kazbegi.ts`
 * （`python/guidebook_bake.py` が材料 `guidebook.json`・組み立て `compose.json` から焼く）、部品は `components/guidebook/`。
 * 描いた絵（表紙・見どころマップ・やりたいこと・料理・土産）は `public/guide/georgia/kazbegi/manifest.json` から読み、
 * 無ければ借りた写真か色の札に落ちる。
 *
 * ## 付箋を置かない理由
 *
 * もうジョージアを出た街なので、「〈街〉でこれやって」の窓は置かない（行く前・居るあいだの街だけ。`content/themes.ts`）。
 */
const G = KAZBEGI;
const CITY = travelCity(G.country, G.city);

/* 貼られたときの絵は、字の無い表紙（#332 の決めごと3。題を焼いた絵は面の表紙と画像検索に） */
const DRAWN = readDrawn(G.country, G.city);
export const metadata: Metadata = coverShare(
  travelCityShare(G.country, G.city, { title: G.title, description: G.description }),
  DRAWN,
  DRAWN.cover?.alt ?? G.title,
);

export default function KazbegiPage() {
  const drawn = DRAWN;
  /* 札の絵は、描いた絵（料理・土産）→ 借りた写真の順。見たいもの（実在の場所）には描いた絵を当てない
     （#1228 Q1 の A）。決めかたは `dress`（ソフィア・スコピエ・ブカレストと同じ） */
  const dressed = dress(G, drawn);
  /* 借りた写真が置き場に揃っていない見たいものは並べない（実在の場所に描いた絵は当てない・字1つの空の札も置かない）。
     写真が揃えば、ひとりでに並ぶ */
  const g = { ...dressed, see: { ...dressed.see, items: dressed.see.items.filter((it) => it.pic) } };
  const went = firstWent(g);
  const usedDrawn = !!(drawn.cover || drawn.areamap || [drawn.do, drawn.food, drawn.buy].some((d) => Object.keys(d).length));
  const toc = tocOf(g);
  return (
    <PageShell crumbs={travelCityCrumbs(G.country, G.city)}>
      <JsonLd
        data={articleLd({
          path: CITY.href,
          headline: G.title,
          description: G.description,
          datePublished: G.published,
          dateModified: G.updated,
          /* 記事の絵は字の無い表紙の 16:9・4:3・1:1（Google の Article の手引き。#332）。切っていなければ表紙の1枚 */
          image: drawn.ld.length ? drawn.ld.map((x) => x.src) : (drawn.cover ?? G.cover).src,
        })}
      />
      <VideoLds g={g} />
      <SpotsLd g={g} path={CITY.href} />
      <article className="gb">
        <Cover g={g} drawn={drawn} />
        <Toc items={toc} />
        <HeadSum g={g} />
        <About g={g} drawn={drawn} n={1} />
        <Todo g={g} n={2} />
        <See g={g} n={3} />
        <Eat g={g} n={4} />
        <Buy g={g} n={5} />
        <Basics g={g} n={6} />
        <Videos g={g} n={7} />
        <Writer by={went ? GUIDE_BY.after : GUIDE_BY.before} went={went ? { city: G.name, from: went } : undefined} />
        <Sources g={g} drawn={usedDrawn} />
      </article>

      <p className="gb-back">
        <Link prefetch={false} href="/">
          <Icon name="left" size={15} />
          島へ戻る
        </Link>
      </p>
      <SheetHost />
    </PageShell>
  );
}
