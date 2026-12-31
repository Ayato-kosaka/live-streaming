import type { Metadata } from "next";
import Link from "next/link";

import SheetHost from "@/components/guidebook/SheetHost";
import Toc from "@/components/guidebook/Toc";
import { About, BookCover, BookSources, Compare, Dishes, Faq, Regions, Route, Rules, Stamps, Tips, Words, bookToc } from "@/components/legends/Book";
import BookLd from "@/components/legends/BookLd";
import StickyNotes from "@/components/live/Notes";
import Icon from "@/components/ui/Icon";
import PageShell from "@/components/ui/PageShell";
import { coverShare } from "@/content/guidebook/manifest";
import { mustBeDrawn, readBookDrawn } from "@/content/legends/drawn";
import { bookOf, bookShare } from "@/content/legends/index";
import { PROJECT_ROWS } from "@/content/projectDrafts";
import { crumbsOf } from "@/lib/pages";

import "@/components/guidebook/guidebook.css";
import "@/components/legends/legends.css";

/**
 * **インドで屋台飯を50食食べるまで出られません**（#1404。食べる数と題は `docs/adr/0163-india-street-food-50.md`）。
 *
 * ## 企画の面（面の印。M-8・`docs/adr/0018-upcoming-project-page.md`）
 *
 * 始まる前から、伝説の企画と同じ道（`/legends/<企画>`）に面を持つ。旅の前は予告とガイド、旅のあいだはスタンプラリー、
 * 旅のあとは伝説、と同じ URL のまま姿を変える（企画書11章）。**どの姿かは食べた記録の行数で決まる**（`bookState`）。
 *
 * ## 誰が、何を調べて読むか（企画書4章）
 *
 * 初めて来た人は、最初の1画面で「何の企画か・いつ見られるか・自分にできること」と配信への口（決定の記録 0163）。
 * 常連さんは何食目かと台紙と順位、
 * 検索から来た人は題の「インド屋台飯」と、すぐ下の基本用語と地域ごとの料理の違い。
 * 狙う語は インド 屋台飯／マトン とは／インド カレー 地域 違い（#1404 の調べもの D）。
 *
 * **字は1つもここに書かない。** 中身は `content/legends/india-street-food.ts`（`python/legend_book_bake.py` が
 * 材料 `python/data/legends/india-street-food/book.json` から焼く）、食べた記録は `content/legends/india-street-food-eaten.ts`、
 * 部品は `components/legends/`（並びは企画書5章）。描いた絵は `public/legends/india-street-food/`（無ければ `content/legends/drawn.ts`）。
 *
 * ## 下書きの印を外した（M-33。2026-11-29）
 *
 * 「これに付箋も追加して、導線繋げてください」（あやと 2026-11-29）。企画の行を `content/projects.ts` の `PROJECTS` へ移し、
 * 表紙の「これから」・便り・掲示板の棚・`/all`・サイトマップ・llms.txt から引く。付箋の宛先は `content/themes.ts` の
 * 「これからの企画」（id は企画と同じ。**Firestore に入るので変えない**）。「この企画の配信」（企画書5章の10）は始まった日に足す。
 * 旅と滞在の行は、日付が決まってから足す
 */

const SLUG = "india-street-food";
const PATH = `/legends/${SLUG}`;
const { book: B, eaten: EATEN, rank: RANK } = bookOf(SLUG);
const DRAWN = readBookDrawn(B);
/* 印を外す日に、絵の無い品が残っていれば止める（絵が無いあいだの札は下書きのあいだだけ。`drawn.ts`） */
mustBeDrawn(B, DRAWN, !!PROJECT_ROWS.find((p) => p.slug === SLUG)?.draft);

/* 貼られたときの絵は、企画の表紙の字の無い1枚（題は og:title が持つ。街のガイドと同じ `coverShare`） */
export const metadata: Metadata = coverShare(bookShare(SLUG), DRAWN, B.meta.h1);

export default function IndiaStreetFoodPage() {
  return (
    <PageShell crumbs={crumbsOf(PATH)}>
      <BookLd b={B} drawn={DRAWN} path={PATH} />
      <article className="gb">
        <BookCover b={B} eaten={EATEN} rank={RANK} drawn={DRAWN} />
        <Toc items={bookToc(B, EATEN)} />
        <About b={B} eaten={EATEN} />
        <Rules b={B} />
        <Stamps b={B} eaten={EATEN} rank={RANK} />
        <Words b={B} drawn={DRAWN} />
        <Regions b={B} drawn={DRAWN} />
        <Compare b={B} drawn={DRAWN} />
        <Dishes b={B} drawn={DRAWN} />
        <Route b={B} drawn={DRAWN} />
        <Tips b={B} />
        <Faq b={B} />
        {/* 付箋（街のガイドの面と同じ部品）。**宛先の id（`india-street-food`）は Firestore に入るので変えない**（`content/themes.ts`）。
            出どころを面のいちばん下に置くため、付箋はその上 */}
        <div id="notes" className="lb-notes">
          <StickyNotes theme="india-street-food" title={B.notes} />
        </div>
        <BookSources b={B} drawn={DRAWN} />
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
