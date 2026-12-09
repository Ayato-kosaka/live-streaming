import type { Metadata } from "next";
import { share } from "@/lib/share";
import { fitTitle, lead, span } from "@/lib/seoText";
import { countryNameBySlug } from "@/content/countries";
import { CHAPTER_STATS } from "@/content/chapterStats";
import Link from "next/link";

import { Crumbs, IslandFooter } from "@/components/ui/PageShell";
import Icon from "@/components/ui/Icon";
import IsleReview from "@/components/isle/IsleReview";
import IsleSpan from "@/components/isle/IsleSpan";
import GameGate from "@/components/game/GameGate";
import GameIsland from "@/components/game/GameIsland";
import WalkHero from "@/components/isle/WalkHero";
import { gameIslandOf } from "@/components/game/islands";
import { GAME_PUBLIC } from "@/content/game";
import { isleLead } from "@/components/isle/span";
import { chapterIsle, type Neighbour } from "@/components/isle/spec";
import { chapterHref, ISLE_CHAPTERS } from "@/components/chain/route";
import { ISLAND_PATH, chapterNeighbours, type Chapter } from "@/content/chapters";
import { crumbsOf } from "@/lib/pages";
import { chapterCountrySlugs } from "@/content/stayChapters";
import NordicTrip from "./nordic";

/**
 * 章の島の紙の頭に、**その旅そのもの**を並べる章。
 *
 * 北欧は旅の面（旅程・地図・理由・応援）を持っていて、前は `/nordic` に別の1枚で立っていた。
 * 章の島と同じ17日を2枚が別々に語っていたので、章の島の紙へ寄せた（#1201。理由は `./nordic.tsx` の頭）。
 * 旅の面を持つ章が増えたら、ここに1行足す。
 */
const TRIP_PAPER: Record<string, () => React.ReactNode> = {
  nordic: NordicTrip,
};

/**
 * 過去の島と、次の島。**歩ける。**
 *
 * ## なぜ絵ではなく、歩けるのか
 *
 * あやとの言葉:「今だとヨーロッパ周遊島を行くと、なんかその島の絵が出てくるだけ
 * なんですけど、そうじゃなくてその中で動けて、その中のやぐらみたいな感じで、
 * この島で歩いた国とか、この島で起きたこととか、この島の代表的な企画とかが見れて。
 * **クオリティもそれぞれの島、全部同じくコーカサス周遊と同じぐらいのクオリティに。**」
 *
 * `docs/island-atlas.md` 10章に「過去の島を、歩ける島にするかどうか」と
 * 書いてあったのが、これで **"する" に決まった。**
 *
 * ## 島に建つものは、章から決まる
 *
 * 手で並べていない（`components/isle/spec.ts`）。**その章に中身のあるものだけが
 * 建つ。** 歩いた国が0なら道しるべは立たないし、伝説の企画が無い章に館は建たない。
 * だから `content/chapters.ts` に章を1行足すと、ここを触らずに島が1つ増える。
 *
 * ## 板と紙
 *
 * 島は**板**、その下は**紙**（`docs/island-world.md` 1.5）。
 * トップと同じ形で、島がまず画面いっぱいに出て、下に紙が続く。
 */

export function generateStaticParams() {
  return ISLE_CHAPTERS.map((c) => ({ chapter: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ chapter: string }>;
}): Promise<Metadata> {
  const { chapter } = await params;
  const c = ISLE_CHAPTERS.find((x) => x.slug === chapter);
  if (!c) return {};
  return share({
    key: "atlas",
    /* 題に期間、一文の頭に「いつ・どの国を」。#1199 の第2便 */
    /* 2026-12-08: 題が25字に届かない島は「何カ国」を、一文が80字に届かない島は表紙の札（配信した・来てくれた）を足す */
    title: c.from
      ? fitTitle(
          `${c.name}の旅と配信（${span(c.from, c.to || undefined)}）`,
          `${c.name}の旅と配信（${span(c.from, c.to || undefined)}、${chapterCountrySlugs(c).length}カ国）`,
          `${c.name}の旅と配信`,
        )
      : c.name,
    description: c.from
      ? lead(
          `${span(c.from, c.to || undefined)}、${chapterCountrySlugs(c).map((s) => countryNameBySlug(s)?.name ?? s).join("・")}をまわった${c.name}の記録。`,
          /* 島の一言は句点で終わらないことがある（表紙の札の字）。後ろに文を足すので、ここで閉じる */
          /[。！？]$/.test(c.note) ? c.note : `${c.note}。`,
          CHAPTER_STATS[c.slug] ? `この島で配信した${CHAPTER_STATS[c.slug].streams}本に、来てくれた人は${CHAPTER_STATS[c.slug].people.toLocaleString()}人。` : "",
        )
      : c.note,
    /* **いまいる章でも、自分が正。** 前はいまいる章のときだけ canonical が `/` で、
       この面は sitemap に載っているのに「正はトップ」と名乗っていた（#1201）。
       道の字は `chapterHref` 1か所が持つ（`site/selftest/chapterkey_selftest.mjs` が数えている） */
    path: chapterHref(c),
  });
}

const near = (c?: Chapter): Neighbour | undefined =>
  c && { name: c.name, href: chapterHref(c) };

export default async function ChapterIsland({
  params,
}: {
  params: Promise<{ chapter: string }>;
}) {
  const { chapter } = await params;
  const c = ISLE_CHAPTERS.find((x) => x.slug === chapter)!;
  /* **となりの島は本線でたどる**（`content/chapters.ts` の `chapterNeighbours`）。
     前はここが連なりの並び（`CHAIN`）から前後を取っていて、あれは枝を親の
     すぐ後ろに差し込んだ**航路の絵の並び**なので、本線の島の「ひとつ前」に
     枝が割り込んでいた（北欧の島のひとつ前が、4ヶ月前に終わった
     「イランまで歩く」になっていた）。 */
  const { prev: back, next: on } = chapterNeighbours(c);
  const prev = near(back);
  const next = near(on);
  /* **`nordicSpec` は「まだ始まっていない章」の spec ではなく、北欧旅の spec。**
     中の板は旅の節（`/island/nordic#trip`）を指し、「なぜ北欧まで行くのか」と書いてある。
     `c.from` の有無だけで振り分けていたので、アルバニアの島に北欧の板が5枚建ち、
     「これから歩く国 6カ国、0日」まで出ていた（島ぜんぶが別の旅のもの）。

     **振り分けは「日付が入っているか」ではなく「建てるものがあるか」で決める。**
     `!c.from` で見ていたころ、旅から帰って章の表に `from` を書き入れた瞬間に
     `isleSpec` へ落ちる作りだった。北欧の6カ国は歩いてから `countries.ts` に
     足す決まりなので（#140）、その日は歩いた国0・配信0・伝説0で、
     **桟橋しか建っていない島**になる。日付を1つ入れると島が消える地雷を、
     ここに置いたままにしない。

     素材が1つも無い島は、旅の spec を持っていればそちらで建てる。
     日どりの決まっていない島（アルバニア）は旅の spec を持たないので、
     いままでどおり素材のあるぶんだけ建って、船着き場は残る。 */
  /* **建つものの多いほうで建てる。**

     ここは長いあいだ「素材の spec が桟橋1つしか建てられなければ旅の spec」
     （`isle.places.length <= 1`）だった。桟橋は素材が無くても建つので、
     1つなら「何も建っていない島」という読み方そのものは正しい。
     **しきい値が低すぎた。**

     2026-09-17、`python/build_shorts.py` が北欧の章にショートを3本焼いた。
     その瞬間に素材の spec が2つ（ショート＋桟橋）になって「何も建っていない」を
     外れ、`/island/nordic` は**ショート1軒だけの痩せた島**に落ちた。
     旅の spec が建てていた5軒（この旅のこと・旅の6カ国・旅のしおり・
     この旅の掲示板・桟橋）が、機械が焼いた1本のせいで黙って消えている。
     **赤くならない。島が薄くなるだけ**なので、5日のあいだ誰も気づかなかった。
     しかも `/now` の札は「この旅のこと・旅の6カ国・旅のしおり」と
     約束したままここを指していた（`lib/stay.ts`）ので、**札の約束が
     5日間、嘘になっていた。**

     数を1つ上げても同じことが起きる（次は伝説が1つ焼かれた日）。
     **数えるのをやめて、両方組み立てて多いほうを採る。**
     旅から帰って素材（配信・歩いた国・伝説）が焼かれれば、素材の spec が
     自然に追い越す。`c.from` を書き入れた日に島が消える地雷
     （下のコメント）も、これなら踏まない。 */
  /* **旅の島は、章ごとに建てるものが違う。** ここは長いあいだ
     `c.opensAt ? nordicSpec(...)` で、**「日どりが入っている章 = 北欧」**
     という前提に寄りかかっていた。アルバニアに日どりが入った瞬間に
     その前提が崩れる（上の注の事故がそのまま戻る）。
     振り分けの表は `components/isle/spec.ts` の `TRIP_SPEC` 1枚。 */
  /* **となりの島は両方渡す。** `balkansSpec` は中で `isleSpec` を建ててから
     板と案内を足す作りなので、ここで `next` を落とすと、その島だけ「つぎの島」への
     渡し板が桟橋から消える（いまのバルカンは最後の章なので目には見えないが、
     次の章を1行足した日に消える）。 */
  const spec = chapterIsle(c, prev, next);
  const Trip = TRIP_PAPER[c.slug];

  return (
    <>
      {/* 歩く島と遊ぶ島は、**その章で出すほうの束だけを配る**（`app/page.tsx` と同じ）。
          遊ぶ島の定義がある章（`components/game/islands/`）は遊ぶ島、ほかの章は歩く島のまま */}
      {GAME_PUBLIC && gameIslandOf(c.slug) ? (
        <GameIsland island={c.slug} folk={spec.folk} sign={{ name: spec.name, note: spec.note }} />
      ) : (
        <GameGate island={gameIslandOf(c.slug)?.key ?? null} folk={spec.folk} sign={{ name: spec.name, note: spec.note }}>
          <WalkHero spec={spec} />
        </GameGate>
      )}

      <main className="page isle-page">
        <div className="wayrow">
          <Crumbs items={crumbsOf(chapterHref(c))} />
        </div>

        {/* **「〜いままで」を焼かない。** ここは `c.to` を直に見ていたので、
            北欧へ出発したあとも、コーカサスが「2025年6月からいままでいた島。」と
            言い続けていた。閉じ方は `chapterSpan()` が1か所で持っている
            （`components/isle/span.ts`）。画面が出てから引き直す。 */}
        <p className="isle-lead">
          <IsleSpan chapter={c} kind="lead" baked={isleLead(c)} />
        </p>

        {/* その旅そのもの（旅程・地図・理由・応援）。旅の面を持つ章だけ */}
        {Trip && <Trip />}

        {/* その章を、その島の中で振り返る紙（`components/isle/IsleReview.tsx`）。
            島に建っている建物の板は「島から出ずに見る1枚」で、こちらは
            **腰を据えて読むほう。** 段は中身のあるものだけ出る。
            旅の節がショートを旅程表のすぐ下に出している章では、ここで2回出さない */}
        <IsleReview chapter={c} shorts={!Trip} />

        {/* 島から島へ。船着き場からも渡れるが、紙の上にも渡し板を置いておく */}
        <nav className="chap-sail" aria-label="となりの島">
          {prev && (
            <Link className="chap-sail-go" href={prev.href} prefetch={false}>
              <Icon name="left" size={15} />
              <span>
                <i>ひとつ前の島</i>
                <b>{prev.name}</b>
              </span>
            </Link>
          )}
          {next && (
            <Link className="chap-sail-go is-next" href={next.href} prefetch={false}>
              <span>
                <i>つぎの島</i>
                <b>{next.name}</b>
              </span>
              <Icon name="right" size={15} />
            </Link>
          )}
        </nav>

        <p className="chain-foot">
          <Link href={ISLAND_PATH} prefetch={false}>
            島の地図にもどる
          </Link>
        </p>
      </main>

      <IslandFooter />
    </>
  );
}

