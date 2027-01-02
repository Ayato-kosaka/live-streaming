import type { Metadata } from "next";
import { share } from "@/lib/share";
import { ym } from "@/lib/seoText";
import Link from "next/link";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import { crumbsOf } from "@/lib/pages";
import { LEGENDS } from "@/content/legends";
import { courseOf } from "@/content/projects";
import Icon from "@/components/ui/Icon";
import { Fig } from "@/components/streams/Vid";
import { H, Sheet, Zone } from "@/components/streams/Sheet";
import { ArtMedal, ArtMeeting, ArtMonument } from "@/components/streams/Art";
import Ask from "@/components/live/Ask";
import { isoDay } from "@/lib/isoDay";

export const metadata: Metadata = share({
  key: "legends",
  /* 題と一文に、面の頭と同じ数（いくつ・いつからいつまで）を足す（2026-12-08。題 25字・一文 80字の線） */
  title: `伝説の企画 — 語り継がれている配信の企画${LEGENDS.length}つ`,
  /* 日数は企画の表から（`content/projects.ts`。数の持ち主は企画。M-20） */
  description: `イランまで${courseOf("iran-walk").days}日間歩いた話、GWエジプト祭り、年越し24時間配信。視聴者さんと一緒に作って、いまも語り継がれている配信の企画たち。${ym(LEGENDS.map((l) => l.date).sort()[0])}から${ym(LEGENDS.map((l) => l.date).sort().at(-1)!)}までの${LEGENDS.length}つ、どれも週のはじめの企画会議から始まった。`,
  path: "/legends",
});

export default function LegendsPage() {
  const [top, ...rest] = LEGENDS;
  /** 新しい順に並べ直す。何が最近の話なのかが先に分かるように。 */
  const wall = [...rest].sort((a, b) => (a.date < b.date ? 1 : -1));
  /**
   * 残っている配信の本数。伝説がどれだけの日数でできているかの目安。
   *
   * **押して見られるものだけ数える。** 録画の残っていない回まで足すと、
   * 「残っている」と言いながら残っていないものを数えることになる
   */
  const videos = LEGENDS.reduce((n, l) => n + l.streams.filter((s) => s.videoId).length, 0);
  const oldest = [...LEGENDS].sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  /** 「この12日間を読む」の12日。字で埋め込むと、いちばんの1つが入れ替わったとき嘘になる。 */
  const topDays = top.facts?.find((f) => f.unit?.includes("日"));

  /**
   * もう一度やれるもの。
   *
   * 「ショート動画100万再生」と「登録1000人」は、やり直せる企画ではなく
   * 通り過ぎた出来事なので、選択肢に入れない。押しても叶わないものを混ぜると、
   * 押した先に現実が無くなる。
   *
   * 「北欧ヒッチハイク」も入れない。**会いに行って、会えた旅**なので、
   * 同じものをもう一度やる先が無い（`content/nordic.ts` の `WHY`）。
   * 似た旅をやりたいという案は、下の掲示板へ送る側の話。
   *
   * 札の字は企画の表（`content/projects.ts`）から取る。ここで書き写すと、
   * 題名が変わったときにこちらだけ古い字が残る。
   */
  const ONCE_MORE = ["iran-walk", "egypt-festival", "newyear-24h", "roulette-georgia", "kazbegi", "iwashi-festival"];
  /** いちばん新しい伝説の日。「ついこのあいだ」の線をここから引く。 */
  const newest = [...LEGENDS].sort((a, b) => (a.date < b.date ? 1 : -1))[0].date;
  const awhile = new Date(new Date(newest).getTime() - 90 * 86400000).toISOString().slice(0, 10);
  const again = ONCE_MORE.map((slug) => LEGENDS.find((l) => l.slug === slug))
    .filter((l) => !!l)
    // ついこのあいだ終わったものは外す。3か月前にやったことなら「もう一度」だが、
    // 先月やったことに同じ問いを出しても、答えようがない
    .filter((l) => l.date < awhile);

  return (
    <PageShell crumbs={crumbsOf("/legends")}>
      {/* カモメは遊び方のある面だけに出す（`docs/island-ux.md` 5.2）。
          ここは読む面なので出さない。読みかた（数字だけ追えば分かる）は
          「丘に立っているもの」の1行が受け持つ。 */}
      <PageHead
        icon="hall-museum"
        title="伝説の企画"
        lead={`いまでも話に出てくる、大きい企画と大きい日が${LEGENDS.length}つ。どれも週のはじめの企画会議から始まった。`}
      />

      <Sheet>
        {/* いちばん語られている1つ。紙の上半分を丸ごと使って、数字を先に見せる */}
        <Zone>
          {/* 一覧のぶんは、指が乗ってから読む（prefetch={false}）。画面に入った時点では読まない */}
          <Link className="lg-top" href={`/legends/${top.slug}`} prefetch={false}>
            <span className="lg-top-pic">
              <picture>
                <source media="(max-width: 560px)" srcSet={`/legends/${top.slug}/cover-720.webp`} />
                <img src={`/legends/${top.slug}/cover.webp`} alt={`イラスト：${top.title}`} width={1440} height={960} fetchPriority="high" />
              </picture>
              <span className="lg-hero-tag">
                <ArtMedal size={20} />
                いちばん語られている
              </span>
            </span>
            <span className="lg-top-say">
              <b className="lg-top-t">{top.title}</b>
              <span className="lg-top-fig">
                <Fig f={top.figure} />
              </span>
              <span className="lg-top-lead">{top.lead}</span>
              {top.facts && (
                <span className="figs">
                  {top.facts.map((f) => (
                    <Fig key={f.cap} f={f} />
                  ))}
                  <span>
                    <span className="fig">
                      <b>{top.streams.filter((s) => s.videoId).length}</b>
                      <i>本</i>
                    </span>
                    <span className="fig-cap">残っている配信</span>
                  </span>
                </span>
              )}
              <span className="lg-top-go">
                {topDays ? `この${topDays.n}${topDays.unit}を読む` : "この企画を読む"}
                <Icon name="right" size={16} />
              </span>
            </span>
          </Link>
        </Zone>

        {/* 丘に来た人が最初に思うのは「これ何?」。答え（企画会議で出た一言）を
            一覧より先に置く（`docs/island-ux.md` 5.7）。いちばんの1つだけは、
            この面の主役なので上に残す。 */}
        <Zone>
          {/* スマホ幅で「う」1文字だけが2行目に落ちていた。意味を落とさずに縮める */}
          <H art={<ArtMeeting size={32} />}>どうやって伝説になったんだろう</H>
          {/* 2文目（「その場で笑って終わる日もあるし…」）は落とした。
              例の2つで、企画がどこから来るかは言えている。
              丘に立っているものより前に、読み物を3行置かない。 */}
          <p className="zk-lead">
            どれも最初は、週のはじめの企画会議で出た一言。「怖いイメージを変えたい」「イワシで3日いける」。
          </p>
        </Zone>

        {/* 読みかたの1行（「数字ひとつで…」）はここに置かない。
            マスが絵を先に出すようになったので、絵と題名を見れば分かる。
            読む前に読みかたを説明する行は、丘に立っているものより先に出る。 */}
        <Zone tight>
          <H art={<ArtMonument size={32} />} note={`配信 ${videos}本・${oldest.date.slice(0, 4)}年から`}>
            丘に立っているもの
          </H>
        </Zone>

        <Zone flush>
          <div className="lg-wall">
            {wall.map((l) => (
              <Link className="plaque" key={l.slug} href={`/legends/${l.slug}`} prefetch={false}>
                <span className="plaque-badge">
                  <img src={`/legends/${l.slug}/cover-720.webp`} alt={`イラスト：${l.title}`} width={720} height={480} loading="lazy" />
                </span>
                <span className="plaque-b">
                  <b>{l.title}</b>
                  {/* 期間（`span`）の字を出している札には付けない。`dateTime` は1つの日しか
                      言えず、頭の日を入れると見えている字と食い違う（`lib/isoDay.ts`） */}
                  <time dateTime={l.span ? undefined : isoDay(l.date)}>
                    {l.span ?? l.date.replace(/-/g, "/")}
                  </time>
                  <span className={`plaque-fig${/^[\d,.]+$/.test(l.figure.n) ? "" : " is-word"}`}>
                    <b>{l.figure.n}</b>
                    {l.figure.unit && <i>{l.figure.unit}</i>}
                    <span>{l.figure.cap}</span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </Zone>

        {/* 丘に来た人ができることが「読む」しかなかった。
            伝説は週のはじめの企画会議から生まれる、と面の上のほうに書いてあるのに、
            この面から会議へ渡せるものが1つも無かった（掲示板への送りはあるが、
            そこでは200字を書かされる）。**書かずに1つ選べる段**をここに作る
            （`docs/island-play.md` 7章の、押すと書くのあいだの断層）。

            この問いはこの面にしか置けない。丘に何が立っているかを持っているのが
            この面だけで、選択肢がそのまま丘の札になっているから。 */}
        <Zone tight>
          {/* 見出しと問いで同じことを二度読ませない。丘の札を見たあとに
              置くので、前置きは要らない */}
          <H art={<ArtMedal size={32} />}>1回きりで終わったもの</H>
          <Ask
            id="legends-again"
            q="もう一度やるなら、どれ?"
            options={again.map((l) => ({ id: l.slug, label: l.title }))}
            after={
              <>
                ここに無い案は、<Link prefetch={false} href="/board">掲示板</Link>へ。
              </>
            }
          />
        </Zone>
      </Sheet>

      <div className="tiles">
        <Link prefetch={false} className="tile" href="/streams/meeting" style={{ ["--tile" as string]: "var(--roof-gold)" }}>
          <img className="tile-icon" src="/sprites/tower-studio.webp" alt="" />
          <span className="tile-text">
            <b>企画会議を見る</b>
            <i>伝説が生まれる場所</i>
          </span>
          <Icon name="right" size={15} className="tile-go" />
        </Link>
        <Link prefetch={false} className="tile" href="/board" style={{ ["--tile" as string]: "var(--roof-mint)" }}>
          <img className="tile-icon" src="/sprites/signboard.webp" alt="" />
          <span className="tile-text">
            <b>次の伝説を出す</b>
            <i>掲示板に書くと、会議に持っていく</i>
          </span>
          <Icon name="right" size={15} className="tile-go" />
        </Link>
      </div>
    </PageShell>
  );
}
