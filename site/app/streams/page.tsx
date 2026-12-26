import { placeById } from "@/components/island/layout";
import type { Metadata } from "next";
import { share } from "@/lib/share";
import { ymd } from "@/lib/seoText";
import Link from "next/link";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import { crumbsOf } from "@/lib/pages";
import { SayRoom } from "@/components/ui/Say";
import { say } from "@/content/nights";
import { STREAM_TYPES } from "@/content/streamTypes";
import { STATS_FALLBACK } from "@/content/site";
import Walked from "@/components/atlas/Walked";
import { RECIPES } from "@/content/recipes";
import { LEGENDS } from "@/content/legends";
import { LiveNumber } from "@/lib/liveStats";
import { Panel } from "@/components/ui/Bits";
import Fold from "@/components/ui/Fold";
import Icon from "@/components/ui/Icon";
import Agenda from "@/components/home/Agenda";
import { TonightCard } from "@/components/home/Tonight";
import { scheduleEvents } from "@/lib/scheduleEvents";
import WeekRail from "@/components/streams/WeekRail";
import { Vid } from "@/components/streams/Vid";
import { H, Rec, Sheet, Zone } from "@/components/streams/Sheet";
import { ArtCam, ArtMedal, ArtStamp } from "@/components/streams/Art";

/* 題と一文に、面の頭と同じ数（何回・何日・いつから）を足す（2026-12-08。題 25字・一文 80字の線） */
export const metadata: Metadata = share({
  key: "streams",
  title: `あやとの配信の${STREAM_TYPES.length}つの型 — ${STATS_FALLBACK.streams}回の生配信から`,
  description: `クッキング、おさんぽ、アプリ作り、企画会議、月末配信。あやとの YouTube 生配信は${STREAM_TYPES.length}つの型でできています。型ごとに、まず見てほしい回つき。${ymd(STATS_FALLBACK.since)}から${STATS_FALLBACK.streams}回、${STATS_FALLBACK.streamDays}日配信した。`,
  path: "/streams",
});

/**
 * 型ごとに1つだけ出す数字。
 *
 * 「配信本数」を5回並べても何も分からないので、
 * その型をやり続けた結果として島に残っているものを数える。
 * 数えられないもの（企画会議・月末配信）には数字を付けない。
 */
const NUM: Record<string, { n: React.ReactNode; cap: string }> = {
  cooking: { n: `${RECIPES.length}品`, cap: "旅先の宿で作った料理" },
  /* **焼いた数を書かない。** 国境を越えた日の朝、行き先の `/map` だけが
     増えて、この札が前の日の数を出す（`content/walked.ts`）。 */
  walk: { n: (<><Walked />カ国</>), cap: "歩いた国" },
  making: { n: "1本", cap: "公開までいったアプリ" },
  meeting: { n: `${LEGENDS.length}個`, cap: "ここから生まれた伝説" },
};

export default function StreamsPage() {
  const s = STATS_FALLBACK;
  return (
    <PageShell crumbs={crumbsOf("/streams")}>
      {/* h1 は場所の名前にそろえる（`docs/island-world.md` 7.5）。
          「どんな配信をしてるか」は問いなので、すぐ下の1行で受ける。 */}
      <PageHead
        icon="tower-studio"
        title={placeById("streams").label}
        /* 前置きは旅かどうかで長さが変わる（ふだん28文字／旅のあいだ34文字）。
           `Say` を素で置くと焼いた HTML は空白1文字ぶんしか場所を取らず、
           画面が出た瞬間に幅390で 1→2行、幅320で 1→3行に折れて下が逃げた
           （`docs/island-misses.md` #151 #152）。器（`p.phead-lead`）は
           `PageHead` が持っていて触れないので、中を `span` の `SayRoom` にする。 */
        lead={<SayRoom as="span" t={say("streams")} />}
      />

      {/* 今夜と、これから。表紙と同じ札・同じ予定表（決定の記録 0146）。表紙の「このあとの予定も見る」はここへ来る */}
      <div className="st-sched" id="schedule" data-spot="tonight">
        <TonightCard />
        <h2 className="st-sched-h">これからの配信</h2>
        <Agenda events={scheduleEvents()} />
      </div>

      {/* 番組表と数えたものは「やぐらに貼ってある紙」。押すものではないので、
          板の見出しと板の数字カードをやめて、蛍光ペンの帯と罫のます目にする
          （`docs/ac-reference.md` 7章 / `docs/island-world.md` 2.1）。 */}
      <Sheet>
        <Zone>
          <H art={<ArtCam size={32} />}>いつ、どんな配信をしてる</H>
          <WeekRail />
        </Zone>
        <Zone tight>
          <Rec
            items={[
              {
                n: <LiveNumber statKey="streams" fallback={s.streams} />,
                unit: "回",
                label: "配信した",
                note: `${s.since.replace(/-/g, "/")} から`,
              },
              {
                n: <LiveNumber statKey="streamDays" fallback={s.streamDays} />,
                unit: "日",
                label: "配信した日数",
                note: "休んだ日のほうが少ない",
              },
              {
                n: <LiveNumber statKey="comments" fallback={s.comments} />,
                label: "流れたコメント",
                note: "月末に全部読み返す",
              },
              {
                n: <LiveNumber statKey="people" fallback={s.people} />,
                label: "のべ参加人数",
                note: "島の住人になった人も",
              },
            ]}
          />
        </Zone>
      </Sheet>

      <div className="tys">
        {STREAM_TYPES.map((t, i) => {
          const num = NUM[t.slug];
          // いちばん本数の多いクッキングだけ横幅いっぱい。
          // 5枚が均等に並ぶと、どれから見ればいいのか分からない
          return (
            <details
              className={`ty${t.slug === "cooking" ? " is-wide" : ""}`}
              key={t.slug}
              // 型の色は屋根の帯にだけ渡す（`docs/island-world.md` 3.3）。
              // カードごと染めると、中の数字もボタンも動画の縁も色を持ってしまって、
              // 「この色は何を指しているか」に答えられなくなる。
              // 5枚とも開いていると、この面だけで6画面ぶんになる。屋根（名前と曜日）は
              // 5つとも見せたまま、中身は畳む。開いておくのは1枚目だけ
              // （`docs/island-ux.md` 5.5・`docs/island-design.md` 4章）。
              open={i === 0}
            >
              <summary className="ty-roof" style={{ ["--ty" as string]: t.color }}>
                <img src={`/sprites/${t.icon}.webp`} alt="" loading="lazy" decoding="async" />
                <span className="ty-name">
                  <b>{t.name}</b>
                  <span className="ty-when">
                    <Icon name="clock" size={12} />
                    {t.when}
                  </span>
                </span>
                <Icon name="chevron" size={20} className="ty-c" />
              </summary>
              <div className="ty-in">
                <p className="ty-lead">{t.short}</p>
                <ol className="beat">
                  {t.beat.map((b, k) => (
                    <li key={b}>
                      <em>{k + 1}</em>
                      <b>{b}</b>
                    </li>
                  ))}
                </ol>
                {num && (
                  <span className="ty-num">
                    <b>{num.n}</b>
                    <i>{num.cap}</i>
                  </span>
                )}
                <Fold title="もっと詳しく" lead={t.lead} note={`${t.samples.length}本`}>
                  {t.body.map((p, k) => (
                    <p key={k}>{p}</p>
                  ))}
                  <div className="vids is-one" style={{ marginTop: "var(--sp-3)" }}>
                    {t.samples.map((v) => (
                      <Vid key={v.videoId} {...v} />
                    ))}
                  </div>
                </Fold>
                {/* 5つの型ぶんを画面に入った時点で先読みしない。指が乗ってから読む。
                    **札に型の名前を入れる。** 「この型だけ見る」だと5枚とも
                    同じ字で、読み上げでも Tab でも、どの型へ行く札か分からない
                    （`docs/island-misses.md` #265）。「この」が指している屋根は、
                    畳みを閉じれば目でも追えない。 */}
                <Link className="ty-go" href={`/streams/${t.slug}`} prefetch={false}>
                  {t.name}だけ見る
                  <Icon name="right" size={15} />
                </Link>
              </div>
            </details>
          );
        })}
      </div>

      <Panel className="paper">
        <h2>配信のあと、何が島に残るんだろう</h2>
        <p className="muted">配信した日そのものは流れていく。あとに残るのは、この2つ。</p>
        <div className="tiles" style={{ marginTop: "var(--sp-3)" }}>
          {/* 桃（--roof-coral）はクッキング配信の型の色。行き先の飾りに使うと、
              「桃＝クッキングの型」の対応が崩れる。小屋の屋根の色に置き換える。 */}
          <Link prefetch={false} className="tile" href="/kitchen" style={{ ["--tile" as string]: "var(--roof-wood)" }}>
            <ArtStamp size={44} className="tile-icon" />
            <span className="tile-text">
              <b>{placeById("kitchen").label}</b>
              <i>買い出しから作った料理のスタンプ帳</i>
            </span>
            <Icon name="right" size={15} className="tile-go" />
          </Link>
          <Link prefetch={false} className="tile" href="/legends" style={{ ["--tile" as string]: "var(--gold)" }}>
            <ArtMedal size={44} className="tile-icon" />
            <span className="tile-text">
              <b>伝説の企画</b>
              <i>いまも話に出てくる {LEGENDS.length}つ の企画</i>
            </span>
            <Icon name="right" size={15} className="tile-go" />
          </Link>
        </div>
      </Panel>
    </PageShell>
  );
}
