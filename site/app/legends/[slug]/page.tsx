import type { Metadata } from "next";
import { share } from "@/lib/share";
import { fitTitle, lead, ym } from "@/lib/seoText";
import HeroArt from "@/components/ui/HeroArt";
import { notFound } from "next/navigation";
import Link from "next/link";
import PageShell from "@/components/ui/PageShell";
import Fold from "@/components/ui/Fold";
import { LEGENDS, legendBySlug } from "@/content/legends";
import Icon from "@/components/ui/Icon";
import { Fig, Vid, VidGone } from "@/components/streams/Vid";
import { H, Sheet, Tape, Zone } from "@/components/streams/Sheet";
import { ArtBook, ArtCam, ArtMonument, ArtShelf } from "@/components/streams/Art";
import { legendDays } from "@/content/legendDays";
import { crumbsOf } from "@/lib/pages";
import { tagsOfProject } from "@/lib/tags";
import Tags from "@/components/ui/Tags";
import { miniSprite } from "@/lib/miniSprite";

export function generateStaticParams() {
  return LEGENDS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const l = legendBySlug(slug);
  if (!l) return {};
  /* 題と一文に「いつの企画か」を足す。#1199 の第2便 */
  return share({
    key: "legends",
    title: fitTitle(`${l.title} — ${ym(l.date)}の伝説の企画`, `${l.title}（${ym(l.date)}）`, l.title),
    /* 80字に届かない企画は、面の数の札（この期間の配信・配信のあった日・来ていた人・コメント）を足す（2026-12-08） */
    description: lead(
      `${ym(l.date)}の伝説の企画「${l.title}」。`,
      l.lead,
      legendFigures(l.slug, l.streams.length),
      legendDays(l.slug)?.msgs ? `流れたコメントは${legendDays(l.slug)!.msgs.toLocaleString("ja-JP")}件。` : "",
    ),
    path: `/legends/${slug}`,
  });
}

/** 面の数の札と同じ数（この期間の配信・配信のあった日・来ていた人）を一文に */
function legendFigures(slug: string, picked: number): string {
  const all = legendDays(slug);
  const n = all?.streams.length ?? picked;
  const days = all?.days ?? 0;
  return `この期間の配信は${n}本${days > 1 ? `、配信のあった日は${days}日` : ""}${all?.people ? `、来ていた人は${all.people}人` : ""}。`;
}

export default async function LegendPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = legendBySlug(slug);
  if (!l) notFound();
  const i = LEGENDS.findIndex((x) => x.slug === l.slug);
  const prev = LEGENDS[i - 1];
  const next = LEGENDS[i + 1];
  const streams = [...l.streams].sort((a, b) => (a.date < b.date ? -1 : 1));
  /**
   * その期間の配信ぜんぶ（`content/legendDays.ts`）。
   *
   * `l.streams` は見どころの抜き書きで、期間の配信ぜんぶではない。
   * イランの12日間は抜き書き6本／実物15本で、面には「6本」と出ていた。
   * **伝説だと言っている企画を、実物より小さく見せていた。**
   */
  const all = legendDays(l.slug);
  /** 何日にまたがっているか。数えたほうがあれば、そちらが正しい。 */
  const days = all?.days ?? new Set(streams.map((s) => s.date)).size;
  /** 見どころに選んである配信。全部の並びの中で印を付けるのに使う。 */
  const picked = new Set(streams.map((s) => s.videoId).filter(Boolean));
  const tags = tagsOfProject(l.slug);

  return (
    <PageShell
      crumbs={crumbsOf(`/legends/${l.slug}`)}
    >
      <Sheet>
        {/* 図鑑の1枚。この面の主役は絵1つで、数字はその次
            （`docs/ac-reference.md` 7章4）。

            前はここだけ `is-dex` を付けていなかったので、絵が 166x168 =
            1画面の 8.5% しかなく、**縦の2割**で止まっていた。同じ紙の型を
            使っている料理の詳細（`/kitchen/[品]`）と、絵の扱いだけが違う
            理由が無い。 */}
        <Zone>
          <div className="zk-hero is-dex">
            <span className="zk-hero-no">{l.span ?? l.date.replace(/-/g, "/")}</span>
            <h1 className="zk-tape-h">
              <Tape>{l.title}</Tape>
            </h1>
            <div className="zk-hero-art">
              {/* 主役の絵は、焼き直したほう（`sprites/hero/`）を直に指す。
                  1x/2x で配ると、等倍の画面がここだけ小さいほうを選ぶ */}
              <HeroArt icon={l.icon} alt={`イラスト：${l.title}の記念碑`} />
            </div>
            <div className="lg-hero-fig">
              <Fig f={l.figure} />
            </div>
            <p className="zk-hero-note">{l.lead}</p>
          </div>
        </Zone>

        <Zone tight>
          <div className="figs">
            {(l.facts ?? []).map((f) => (
              <Fig key={f.cap} f={f} />
            ))}
            <div>
              <span className="fig">
                <b>{all?.streams.length ?? l.streams.length}</b>
                <i>本</i>
              </span>
              <span className="fig-cap">この期間の配信</span>
            </div>
            {days > 1 && (
              <div>
                <span className="fig">
                  <b>{days}</b>
                  <i>日</i>
                </span>
                <span className="fig-cap">配信のあった日</span>
              </div>
            )}
            {/* のべではなく、何人が来ていたか。同じ人を何日ぶんも数えない
                （`.claude/skills/monthly-review/SKILL.md` 3章の数えかた）。
                個人別のコメント数は出さない。出すのは全体の数だけ。 */}
            {!!all?.people && (
              <div>
                <span className="fig">
                  <b>{all.people.toLocaleString("ja-JP")}</b>
                  <i>人</i>
                </span>
                <span className="fig-cap">居合わせた人</span>
              </div>
            )}
            {!!all?.msgs && (
              <div>
                <span className="fig">
                  <b>{all.msgs.toLocaleString("ja-JP")}</b>
                </span>
                <span className="fig-cap">飛んだコメント</span>
              </div>
            )}
          </div>
        </Zone>

        <Zone>
          <H art={<ArtBook size={32} />}>何があったか</H>
          <p className="zk-lead">{l.body[0]}</p>
          {/* 畳んだときに見える1行が、開いたあと同じ場所にもう一度出ていた。
              見出しの下に見せる段落は中に入れず、その続きだけを畳む。 */}
          {l.body.length === 2 && <p className="zk-lead">{l.body[1]}</p>}
          {l.body.length > 2 && (
            <div className="folds" style={{ marginTop: "var(--sp-3)" }}>
              <Fold title="この先に、まだ続きがある" lead={l.body[1]} note={`あと${l.body.length - 2}つ`}>
                {l.body.slice(2).map((p, k) => (
                  <p key={k}>{p}</p>
                ))}
              </Fold>
            </div>
          )}
        </Zone>

        {/* **その企画のために作った面。** 配信（下）は「その日に何があったか」で、
            こちらは「いまも読めるもの」。先に置くのは、読みに行ける相手だから
            ——下の配信は見るのに時間が要るが、こちらは押せばすぐ読める。
            無い企画では欄ごと出さない（「ありません」とは書かない）。 */}
        {l.pages && l.pages.length > 0 && (
          <Zone>
            <H art={<ArtShelf size={32} />}>この企画で作ったページ</H>
            {/* **下の「あった配信ぜんぶ」と同じ並びの型**（`.lgd`）。同じ面の中で
                同じ仕事（1行ずつ押して出る）の見た目を2通りにしない。
                一面ぜんぶ押せるので1行ずつに厚みは付けない。 */}
            <ol className="lgd" style={{ marginTop: "var(--sp-3)" }}>
              {l.pages.map((pg) => (
                <li key={pg.href}>
                  <Link
                    className="lgd-row"
                    href={pg.href}
                    /* **先読みしない。** 伝説の面に来ただけの人に、企画の面まで
                       取らせない（下の前後送りと同じ決まり）。 */
                    prefetch={false}
                  >
                    {/* **説明を `<em>` に入れない。** あちらは「いちばん人が
                        集まった日」のような短い札で、`.lgd-t em` が丸い地を
                        敷く。長い字を入れると札の中で折り返して、押せる札に
                        見える（借りた型の前提まで借りた形。#237）。 */}
                    <span className="lgd-t">
                      {pg.title}
                      <small>{pg.note}</small>
                    </span>
                    <Icon name="right" size={16} />
                  </Link>
                </li>
              ))}
            </ol>
          </Zone>
        )}

        <Zone>
          <H art={<ArtCam size={32} />} note={`${streams.length}本`}>
            まず、この{streams.length}本
          </H>
          <p className="zk-lead">古い順。上から下へ読むと、その日にどこまで進んだかが分かる。</p>
          <ul className="days" style={{ marginTop: "var(--sp-3)" }}>
            {streams.map((s, k) => (
              /* 録画の残っていない回は、押せない札にする。並びからは抜かない
                 （`content/legends.ts` の `streams` の注） */
              <li key={s.videoId ?? s.date + s.title}>
                <span className="days-n">
                  {s.date.slice(5, 7).replace(/^0/, "")}/{s.date.slice(8, 10).replace(/^0/, "")}
                </span>
                <span className="vids is-one" style={{ flex: 1, minWidth: 0 }}>
                  {s.videoId ? (
                    <Vid videoId={s.videoId} title={s.title} tag={`${k + 1}本目`} />
                  ) : (
                    <VidGone title={s.title} tag={`${k + 1}本目`} />
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Zone>
        {all && all.streams.length > streams.length && (
          <Zone>
            <H art={<ArtMonument size={32} />} note={`${all.streams.length}本`}>
              この{days}日に、あった配信ぜんぶ
            </H>
            <p className="zk-lead">その日その日に立った枠を、古い順に全部。</p>
            {/* 一面ぜんぶ押せる並びなので、1行ずつに厚みを付けない。
                押せないものを1行も混ぜない（`docs/island-world.md` 3.5）。 */}
            <ol className="lgd">
              {all.streams.map(([d, v, t, people]) => (
                <li key={v}>
                  <a
                    className="lgd-row"
                    href={`https://www.youtube.com/watch?v=${v}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="lgd-d">
                      {d.slice(5, 7).replace(/^0/, "")}/{d.slice(8, 10).replace(/^0/, "")}
                    </span>
                    <span className="lgd-t">
                      {/* 実在する題名の引用（`tools/sprites/noemoji.mjs` の印）。
                          **すぐ下の `<em>` はこちらが書いた札**なので、箱ごとでは
                          なく題名だけを包む。親に付けると自分たちの字まで免除になる。 */}
                      <span data-quote="title">{t}</span>
                      {v === all.top && <em>いちばん人が集まった日</em>}
                      {picked.has(v) && <em>上に出ている回</em>}
                    </span>
                    <span className="lgd-n">{people}人</span>
                  </a>
                </li>
              ))}
            </ol>
          </Zone>
        )}

        {/* どの旅の中で・通った国と街・関係する料理。札は `lib/tags.ts` から（0件の段は来ない） */}
        {tags.length > 0 && (
          <Zone>
            <H art={<ArtShelf size={32} />}>この企画とつながっているもの</H>
            <Tags rows={tags} />
          </Zone>
        )}
      </Sheet>

      {/* 前へ／次へも、指が乗ってから読む。画面に入っただけで両隣を先読みしない */}
      <nav className="pager">
        {prev ? (
          <Link href={`/legends/${prev.slug}`} prefetch={false}>
            <Icon name="right" size={13} className="is-flip" />
            <img className="mini-icon" src={miniSprite(prev.icon)} alt="" />
            {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/legends/${next.slug}`} prefetch={false}>
            <img className="mini-icon" src={miniSprite(next.icon)} alt="" />
            {next.title}
            <Icon name="right" size={13} />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </PageShell>
  );
}
