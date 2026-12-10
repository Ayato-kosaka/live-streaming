import type { Metadata } from "next";
import { share } from "@/lib/share";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import { crumbsOf } from "@/lib/pages";
import { GUIDE } from "@/content/voice";
import Board from "@/components/live/Board";

/* **面の名前は「やってほしいこと」。変えない。**
   「企画をだす」だったころ、面の名前と中の札1枚（企画）が同じ字だったので、
   付箋はその枝に見えていた。板の仕事は注文を受けること。
   URL（`/board`）も変えない。外から貼られたリンクが死ぬ。 */
export const metadata: Metadata = share({
  key: "board",
  /* **「企画」を名乗らない（2026-10-01）。** 前は「付箋1枚でも、1日つかう企画でも」で、
     その2つを選ばせる札がこの面にあった。札を畳んで付箋ひとつにしたので、
     ここに企画の字が残っていると、検索から来た人が無い欄を探すことになる。 */
  /* 2026-12-08: 題 25字・一文 80字の線（`lib/seoText.ts`）に届くよう、面に在る事実を足した */
  title: "あやとにやってほしいこと — 書いた付箋が配信になる板",
  description: "「これ見てきて」「これやって」を、旅先のあやとに書く板。行く街で見てほしいもの・食べてほしいもの、ひとことでいい。ログイン不要。付箋はその日のうちに読み、ハートが集まったものは週のはじめの会議に持っていく。",
  path: "/board",
});

/* 付箋の棚割りは、ここで組まなくなった。
   宛先は `content/themes.ts` が持っている（#160）。前は「どの企画に貼られたか」と
   「本文の頭の `【国名】`」の2本立てで、面の側が `PLANS` と `NORDIC_COUNTRIES` を
   読んで棚を組んでいた。宛先が正式な欄（`islandNotes.theme`）になったので、
   組み立てが要らなくなり、`content/nordic.ts` の 44KB もここから消えた。 */

export default function BoardPage() {
  return (
    <PageShell crumbs={crumbsOf("/board")}>
      <PageHead
        icon="signboard"
        title="やってほしいこと"
        /* **ここが約束。** 「むちゃでいい」と「ほんとうにやる」の2つだけを言う。
           何を書く場所かは、書く欄の「どこへ」の札が言っている
           （`Notes.tsx`。札の添え書きだった「行き先や、いまの旅へ」の役目は
           そちらへ移した）。 */
        lead="むちゃなものほど、だいたい通る。書いたことが、ほんとうに配信になる。"
        say={GUIDE.board}
      />
      <Board />
    </PageShell>
  );
}
