import type { Metadata } from "next";
import { share } from "@/lib/share";
import { lead, span } from "@/lib/seoText";
import { CHAPTER_STATS } from "@/content/chapterStats";
import Link from "next/link";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import { crumbsOf } from "@/lib/pages";
import Isles from "@/components/chain/Isles";
import { atlasIsles } from "@/components/chain/isles";
import { CHAPTERS, ISLAND_PATH, ISLAND_LABEL } from "@/content/chapters";

/** いまいる島の一言（表紙の札と同じ数）。日どりの入った、終わっていない章 */
function nowIsle(): string {
  const c = CHAPTERS.find((x) => x.from && !x.to);
  const st = c && CHAPTER_STATS[c.slug];
  return c && st ? `いまいる島は${c.name}（${span(c.from)}）で、配信${st.streams}本、来てくれた人は${st.people.toLocaleString()}人。` : "";
}

export const metadata: Metadata = share({
  key: "atlas",
  /* 題に章の数、一文にいまいる島の札（いつから・配信・来てくれた人）を足す（2026-12-08。題 25字・一文 80字の線） */
  title: `${ISLAND_LABEL} — これまで渡ってきた旅の章${CHAPTERS.length}つ`,
  /* **章の名前を手で並べない。** ここは「ヨーロッパ、中東、コーカサス、そして北欧。」と
     書いてあった。そのあいだに章が2つ増えていて（イランまで歩く・バルカン諸国周遊）、
     **いま立っている島がこの1文に入っていなかった。**
     `CHAPTERS` が章の唯一の出どころなので、そこから作る
     （`docs/island-misses.md` の決めごと3 / `docs/island-standards.md` §8）。 */
  description: lead(`${CHAPTERS.map((c) => c.name).join("、")}。`, "これまで渡ってきた島、ぜんぶ。", nowIsle()),
  /* 前は `/atlas`。旅の記録（章の島）の区画の入口へ移した（#1201。前の道は 301） */
  path: ISLAND_PATH,
});

/**
 * 島の地図。**旅そのものを見せる、たった1枚の画面**（`docs/island-atlas.md`）。
 *
 * ## なぜトップにしないか
 *
 * 毎日来る人に、島へ入るための1タップを増やさない、とオーナーが決めている
 * （同 7章）。`/` はいままでどおり「いまの島」に降り立つ。
 * ここへは島の右上の「島の地図」から来る。
 *
 * ## 一列に並べるのをやめた
 *
 * あやとの言葉:「島のマップを押すと、今の島が3Dモデル風に出てきて、
 * 左右上矢印が出てきて、押すとその島が出てきて、その島を押すとその島に
 * 移動できるUXがどう森っぽいと思うけどどうだろう？」
 *
 * 縦に5つ並べると一覧としては読めるが、**島が模型に見えない。**
 * いま出るのは1つだけ。左右にとなりの島、上に枝の島がはみ出していて、
 * 押すとそれがまん中に来る。まん中の島を押すと、その島へ渡る。
 *
 * ## 建てるものは、ここ（サーバ）で決める
 *
 * 模型に建っているのは、渡った先の島に本当に建っているもの
 * （`components/isle/world.ts` が決めた並びをそのまま縮めてある）。
 * あの計算は配信240本や企画の表を読むので、**ブラウザには絵と位置だけを渡す**
 * （`components/chain/isles.ts`）。
 */
export default function IslandIndexPage() {
  return (
    <PageShell crumbs={crumbsOf("/island")}>
      <PageHead
        icon="signpost-flags"
        title={ISLAND_LABEL}
        lead="これまで渡ってきた島、ぜんぶ。"
        /* **島の名前を焼き込まない。** 「いまいるのはコーカサスの島」と書いてあると、
           北欧へ出発した日から嘘になる（いまいる島は日付で決まる）。
           かわりに、ここでしか言えないこと——**この画面の遊びかた**——を言う。 */
        say="矢印でとなりの島へ。島を押すと、その島に渡れるよ。"
      />

      <Isles isles={atlasIsles()} />

      {/* 何が建っているかの決めごとは書かない（`docs/island-standards.md` 6章）。
          ここに要るのは、帰り道の1本だけ。 */}
      <p className="chain-foot">
        <Link href="/" prefetch={false}>
          いまの島にもどる
        </Link>
      </p>
    </PageShell>
  );
}
