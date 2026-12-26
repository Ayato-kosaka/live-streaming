import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import Cover from "@/components/isle/Cover";
import WalkHero from "@/components/isle/WalkHero";
import GameIsland from "@/components/game/GameIsland";
import GameGate from "@/components/game/GameGate";
import { gameIslandOf } from "@/components/game/islands";
import { GAME_PUBLIC } from "@/content/game";
import { HAND_MADE_CHAPTER } from "@/components/isle/handmade";
import { coverSpec } from "@/components/isle/cover";
import { NOW_CHAPTER } from "@/content/chapters";
import { RESIDENTS } from "@/content/residents";
import { LiveNumber } from "@/lib/liveStats";
import { IslandFooter } from "@/components/ui/PageShell";
import { LINKS, STATS_FALLBACK } from "@/content/site";
import { TIP_LEAD, TIP_PLACE } from "@/content/tip";
import { HERO, HOME } from "@/content/voice";
import { PLAY_LEAD, PLAY_NAME } from "@/content/play";
import { GUIDE_LABEL, GUIDE_TOWN_LABEL, guidesOf } from "@/components/isle/spec";
import { cityRow } from "@/content/cities";
import NextUp from "@/components/live/NextUp";
import Icon from "@/components/ui/Icon";
import Chapter from "@/components/home/Chapter";
import TripToday, { type TripDay } from "@/components/home/TripToday";
import Today from "@/components/today/Today";
import { DAYS, DAY_PAGES, NORDIC_HREF, cityName, dayHref, dayName } from "@/content/nordic";
import Meishi from "@/components/home/Meishi";
import Shelf from "@/components/home/Shelf";
import Latest from "@/components/home/Latest";
import Say, { SayRoom } from "@/components/ui/Say";
import { UPDATES, dayOf } from "@/content/updates";
import { hrefOf } from "@/content/kinds";
import { selfOnly } from "@/lib/share";
import { JsonLd, orgLd, websiteLd } from "@/lib/jsonld";

/* 一文・絵は器（`app/layout.tsx`）のまま。**題だけ表紙で持つ**（#332）。器の題（17字）は名前と標語だけで、
   検索結果で「何の面か」が言えていなかった（上位の面の題は 35〜53字）。器の題は 404 などにも出るので、そちらは触らない。
   頭は名前のまま（「あやと」で引かれる面）。足すのは面に在るもの（配信・街のガイド・料理）だけ */
export const metadata: Metadata = {
  ...selfOnly("/"),
  title: { absolute: "あやと島 — あやとと愉快な仲間達｜旅して毎晩配信、行った街のガイドと料理" },
};

/**
 * トップページ。
 *
 * 島のステージと、その下に続く4章。
 *
 * ## 4章に、それぞれ違う顔をさせる
 *
 * 前は4章とも「絵・題・矢印」の横並びカードを積んだだけで、
 * 章ごとに違うのは吊り看板の文字だけだった。撮って並べると、章の境目が
 * 絵として見えない。中身をそれぞれ別の形にした。
 *
 *   これから … いまここ・つぎ・日にちの決まった回（NextUp。滞在の表から引く）
 *   いま     … 名刺。顔と3行と数字と押しどころが1枚に（Meishi）
 *   これまで … 棚の格子。数を持った6マス（Shelf）と、カードへの板1枚
 *   見にいく … 画面。今夜の1本と、外へ出る口
 *
 * ## 消したもの
 *
 * 配信の型5つの帯（→ `/streams`）・国旗18（→ `/map`）・料理12品の帯（→ `/kitchen`）・
 * 行き先カード5枚。どれも**行き先のページの1画面目のコピー**で
 * （`docs/island-ux.md` 3.4）、そちらにもっと良い形で置いてある。
 * これで 5,357px（6.35画面）が半分以下になる。行ける先は1つも減っていない。
 *
 * ## 地
 *
 * 章は海の上ではなく、島の浜（砂の帯）の上に載る。理由は `Chapter.tsx` に書いた。
 */

/**
 * 旅のしるべに渡す、旅程の17行。
 *
 * **旅程は `content/nordic.ts` が正。**ここでは日付・呼び名・行き先・その日に動く
 * ところだけを抜く。あの表ごとブラウザへ渡すと、見どころ161件の JSON が付いてくる
 * （`components/nordic/TripNow.tsx` と同じ理由）。
 *
 * 行き先は、**日ごとの面がある日はその面へ、無い日は旅程表のその行へ。**
 * いまは17日ぜんぶに面があるが、旅程は一度まるごと変わったことがあるので、
 * 面の有無は `DAY_PAGES` に決めさせる（`docs/island-misses.md` #3）。
 */
const TRIP_DAYS: TripDay[] = DAYS.filter((d) => !!d.date).map((d) => {
  const legs = d.legs ?? [];
  return {
    date: d.date!,
    name: dayName(d),
    href: DAY_PAGES.includes(d) ? dayHref(d) : `${NORDIC_HREF}#${d.id}`,
    /* 動く日は「どこから どこへ」。動かない日は、その日を過ごす街ひとつ。
       街の名前を手で並べない——旅程の区間と、その日の街から引く。 */
    where: legs.length
      ? `${cityName(legs[0].from)} → ${cityName(legs[legs.length - 1].to)}`
      : cityName(d.city ?? d.stay ?? ""),
  };
});

export default function Home() {
  const s = STATS_FALLBACK;
  /* ビルドしたときの島。**手で作った島が描いている章のあいだは、あちらを焼く。**
     章が進んでいれば、常設の入口ぜんぶが建つ表紙の島を焼く
     （`components/isle/cover.ts`）。日付をまたいだ直後だけは、焼いた島と
     今日が食い違うので、画面が出てから入れ替わる（`Cover.tsx`）。 */
  const baked = NOW_CHAPTER;
  const cover = baked.slug === HAND_MADE_CHAPTER ? null : coverSpec(baked);
  /* **いまの章に遊ぶ島の定義があれば、表紙の島は遊ぶ島**（`components/game/islands/`。G-10・G-80）。
     公開の前（`GAME_PUBLIC` が false）は、いまの島を焼いたまま、運営と `?play=1` にだけ
     画面が出てから入れ替える（`GameGate.tsx`）。公開をやめるときも、旗1本でここへ戻る */
  const game = cover ? gameIslandOf(baked.slug) : null;
  const folk = cover?.folk ?? [];

  return (
    <main>
      <section className="hero" data-spot="home-isle">
        {/* 降り立つ島は、**いま何章か**で変わる（あやと「北欧ヒッチハイクの
            期間に入れば、あやと島の表紙は初期表示が北欧周遊の島のものに変わる」）。
            静的書き出しに焼くと出発の日をまたいでも変わらないので、
            入れ替えは画面が出てから（`components/isle/Cover.tsx`）。 */}
        {/* 入れ替わったあとの島にも、常設の入口はぜんぶ建つ
            （`components/isle/cover.ts`）。となりの島は渡さない——表紙に
            なっているあいだ、ひとつ前の島は連なりの上ではまだ `/` なので、
            押した先が自分自身になる。船着き場からは島の地図へ出る。 */}
        {GAME_PUBLIC && game ? (
          <Cover baked={baked.slug} now={<GameIsland island={game.key} folk={folk} cover />} />
        ) : (
          <GameGate island={game?.key ?? null} folk={folk} cover>
            <Cover
              baked={baked.slug}
              now={<WalkHero spec={cover} cover residents={cover ? undefined : RESIDENTS} />}
            />
          </GameGate>
        )}
        <div className="hero-ui">
          {/* 島の上に文字を重ねると絵が死ぬので、看板ロゴ1枚だけ置く。
              引き（島ぜんぶ）は上部中央にフル、寄り（あやとを追う）は右上に小さく。
              置き場所の出し分けは .stage[data-view] からの兄弟セレクタでCSS側が決める。 */}
          <div className="hero-copy">
            <h1 className="hero-logo">
              {/* 引きは看板まるごと。寄りは下がった札を落としたバッジだけ（小さいと読めないので）。
                  看板は `loading="lazy"`。**スマホの既定は寄りなので、ここは隠れている**
                  （`hero.css`）。隠れているあいだは1バイトも取りにいかず、
                  「島ぜんぶ」を押して出てきたときに取る。前は焼いた HTML が引きを
                  名乗っていたので、スマホでも 92KB の看板を取って描いてから捨てていた
                  （実測でそれが LCP・4,756ms）。PC は最初から見えているので
                  lazy でもすぐ取る（画面の中にある絵は後回しにされない）。 */}
              {/* **帯から下は切って出す**（`width`/`height` が切ったあとの寸法）。
                  **絵のファイルも切ってある**（900x706 → 900x440。94KB → 37KB。下の辺は `tools/sprites/logo_foot.py` が閉じる）。CSS で見えない下の帯まで運んでいた。
                  焼いてある帯（旅して、…）と吊り板（毎晩22時、…）は、
                  268px で 9px と 13px にしかならない。読ませたい字は絵に焼かず、
                  下の板に本文として置く（`.hero-say`）。 */}
              <img
                className="hero-logo-full"
                src="/logos/ayato-island.webp"
                alt=""
                aria-hidden
                width={900}
                height={440}
                loading="lazy"
              />
              {/* 寄りの印はスマホの1画面目に出るので、こちらは先に取る。
                  こちらも帯から下は切る（`height` が切ったあとの寸法）。
                  124px の絵に22文字＝約5px で、dpr2 でも読めなかった。
                  **元の絵は 520px で 33.9KB あった。** 枠は 124px なので
                  dpr3 でも 372px あれば足りる。390px に焼き直して 18.1KB。
                  ここはスマホの1画面目に必ず乗るので、15.8KB は全員が払う */}
              <img
                className="hero-logo-mark"
                src="/logos/ayato-island-mark.webp"
                alt=""
                aria-hidden
                width={520}
                height={240}
                fetchPriority="high"
              />
              {/* 見出しは絵なので、読み上げと検索のために字も置いておく。
                  一言のほうは絵ではなく本文なので、ここには入れない。
                  焼かれたまま出る字なので、時刻も書かない（`content/nights.ts`） */}
              <span className="sr-only">あやと島</span>
            </h1>
            {/* 看板の言葉を、**絵ではなく字で**置く。
                焼いてある帯と吊り板は、寄りで 5px、引きでも 7〜13px にしかならず、
                dpr2 でも読めなかった。島に降りた人が最初に読む1文がそこにあるのに
                読めない、というのは `docs/island-play.md` 6章の 0:06 が
                埋まっていないのと同じ。**絵は帯の手前で切って**（上の img）、
                言葉はここが持つ。

                **時刻はここに字で書かない。** `content/voice.ts` の `HERO.eyebrow`
                1か所から取る。ここに書くと、旅に出た日から17日ぶん「毎晩22時」と
                焼かれたまま出る（`docs/island-misses.md` #53）。 */}
            <p className="hero-say">
              <b><Say t={HERO.eyebrow} /></b>
              {/* 句の切れ目（「、」のあと）でだけ折る。「グルメア／プリ」と語の途中で折らない（レビュー第1周） */}
              <i className="hero-phrase">
                {HERO.tagline.split("、").map((s, n, a) => (
                  <Fragment key={n}>
                    {s}
                    {n < a.length - 1 && (
                      <>
                        、<wbr />
                      </>
                    )}
                  </Fragment>
                ))}
              </i>
            </p>
          </div>
        </div>
        <div className="scroll-cue" aria-hidden>
          <span>{HERO.scroll}</span>
          <i>
            <Icon name="chevron" size={15} />
          </i>
        </div>
      </section>

      {/* 島のすぐ下。**背の伸びる板は、島の上に浮かせずにここへ出す。**
          ---------------------------------------------------------
          島は「押せる建物が12軒建っている絵」なので、その上に板を重ねると
          重ねたぶんだけ入口が消える。実測（390px）で、旅の板が引きの
          「伝説の企画」を1軒まるごと押せなくしていて、「今日の島」を開くと
          寄りで7軒・引きで8軒の入口が板の下に入った。
          **板を島の外へ出せば、避ける工夫が要らなくなる。**

          ここに出るのは2つ。
            ・「今日の島」の開いた中身（島の下ふちの札から `#today-drawer` へ）
            ・旅のしるべ（`TripToday`）
          どちらも島の下ふちの札とつながって見えるように、島に接して置く
          （`app/css/today.css` の `.isle-under`）。 */}
      <div className="isle-under">
        {/* 「今日の島」を開いたときの行き先。札は島の下ふちに残る
            （`components/today/Today.tsx` が中身だけをここへ送る） */}
        <div id="today-drawer" />
        {/* 旅のとちゅうだけ出る、いまいる日の札。
            ここが無かったあいだ、島が公開された翌日の1画面目で日付を持つ字は
            「1年前の今日はジョージアにいました」だけで、いま旅が始まって
            いることも、今日どこにいるかも、2.8画面ぶん送らないと出てこなかった。

            **旅が終われば、この板ごと消える**（`TripToday`）。 */}
        <TripToday slug="nordic" days={TRIP_DAYS} />
      </div>

      <div className="page home">
        <Chapter
          id="next"
          kicker="これから"
          title={HOME.next}
        >
          {/* 案内の面は、島の札と同じ表（`components/isle/spec.ts` の `guidesOf`）から引いて渡す。
              **国の名前をここに書かない**——書き写すと、国を越えた日に紙だけが前の国を指す
              （`docs/island-standards.md` 8章）。どの行かは、画面が出てから今日で選ぶ（`NextUp`）。

              前は「いま」の章にも同じ案内の板（`GuideLink`）を置いていた。［いまここ］の札が
              その面へ行くので、同じ行き先の板が1画面のうちに2枚並ぶ。こちらに寄せた（#1276） */}
          {/* 行き先のボタンの字は、島の札と同じ「この国の歩きかた」（`spec.ts` の `GUIDE_LABEL`）。
              国の名前は札の題が言っているので、ボタンでくり返さない */}
          <NextUp
            guideLabel={GUIDE_LABEL}
            townLabel={GUIDE_TOWN_LABEL}
            guides={guidesOf(baked.slug).map((g) => ({
              href: g.href,
              name: g.name,
              /* 行の見出しは街の名前（名簿の名前。国の案内なら札の字） */
              town: (g.city ? cityRow(g.slug, g.city)?.name : undefined) ?? g.name,
              country: g.slug,
              stay: g.stay,
              lead: g.lead,
              from: g.from,
              to: g.to,
              /* 絵はここ（サーバ）で描く。なぜ部品の中で描かないかは `NextUp` の `GuideItem` の注 */
              art: <Icon name={g.icon} size={20} className="nextup-art" />,
            }))}
          />
          {/* 掲示板への誘いは、絵と3行と大きいボタンの箱を積んでいた（290px）。
              ここで言いたいのは「行き先は自分でも出せる」の一言だけなので、
              押せる板1枚に畳んだ。読ませる文は掲示板の面が持っている。 */}
          <Link prefetch={false} className="hjoin" href="/board">
            <img className="hjoin-art" src="/sprites/signboard.webp" alt="" loading="lazy" />
            <span className="hjoin-body">
              <b>{HOME.board}</b>
              <i>
                行き先も、作る料理も、配信で相談しながら決めています。のべ
                <LiveNumber statKey="people" fallback={s.people} />
                人が来てくれました
              </i>
            </span>
            <Icon name="right" size={16} className="hjoin-go" />
          </Link>
          {/* 表紙の「島を歩く」を押す前に、何の遊びかを読みたい人の道。前は、遊び方の面へ行く道が島の中のメニューにしか無かった */}
          <Link prefetch={false} className="hjoin" href={hrefOf("/play")}>
            <img className="hjoin-art" src="/sprites/hut-home.webp" alt="" loading="lazy" />
            <span className="hjoin-body">
              <b>{PLAY_NAME}</b>
              <i>{PLAY_LEAD}</i>
            </span>
            <Icon name="right" size={16} className="hjoin-go" />
          </Link>
        </Chapter>

        <Chapter id="now" kicker="いま" title={HOME.about} note={HOME.aboutNote}>
          <Meishi />
        </Chapter>

        <Chapter
          id="past"
          kicker="これまで"
          title={HOME.past}
        >
          <Shelf />
          {/* あやと島カードへの、島からの1本（#448 の続き）。
              ------------------------------------------------
              **もらいかたを出しても、島から行く道が1本も無かった。**
              実測（2026-09-16、本番）で `/` に `href="/cards"` が0件で、
              カードに気づけるのは `/all` の索引か、`/about`・`/friends`・`/me` を
              経由した人だけだった。あやとの「視聴者さん向けに、島の画面へ置く」は
              ここのこと。

              **なぜ「これまで」に置いたか。** カードの面に並んでいるのは
              配信のあった日の写真で、行き先の中身はこの章の問い
              （どこへ行って何を作ったんだろう）の答えそのもの。
              「見にいく」は外へ出る口が並ぶ帯なので、島の中の行き先を
              混ぜると出ていく列に内側の行き先が1つ挟まる。

              **なぜ棚の7マス目にしなかったか。** 棚は2列の格子で、
              7マス目は必ず片側が空く。棚が数えているのは「何がどれだけあるか」で、
              カードは数ではない。だから棚の外に、押せる板1枚で出す
              （`docs/island-design.md` 4章・掲示板の誘いと同じ形）。

              **島の建物は増やしていない。** 島の上の入口は6つのまま
              （`docs/island-design.md` 6章）。

              字は面のリード（`app/cards/page.tsx`）と `CardStrip` と同じ1文を使う。
              **同じものを2通りに言わない。** もらいかたは面の側が持っているので、
              ここでは条件を1つも書かない（書けば守れない約束になる。
              `docs/island-misses.md` #103）。 */}
          <Link prefetch={false} className="hjoin" href="/cards">
            {/* 写真は焼いたスプライトに無い。**大きく出す物はスプライト**だが、
                カードは建物でも場所でもないので、ここは 64 枠の絵のほう
                （`components/ui/Icon.tsx`「主役なら 48〜64」）。
                寸法は `.hjoin-art` の 72px に合わせて渡す——CSS 側の幅と
                食い違う数を書くと、片方を変えたときに黙ってずれる（#102）。 */}
            <Icon name="photo" size={72} className="hjoin-art" />
            <span className="hjoin-body">
              <b>あやと島カード</b>
              <i>その日の写真に、キャラクターを1人だけ入れて持って帰れます</i>
            </span>
            <Icon name="right" size={16} className="hjoin-go" />
          </Link>
          {/* グッズへの1本（2026-10-08）。
              ------------------------------------------------
              **島から行く道が無いと、面を作っても届かない。** カードで
              同じことを一度やっている（#448。本番の `/` に `href="/cards"`
              が0件だった）ので、面と同じ日に引く。

              **なぜ「これまで」に置いたか。** ここはカードの板がいる段で、
              カードはグッズの6つのうちの1つ。持って帰れるものは同じ段に
              あるほうが、探す人の手が1か所で済む。
              「これから」は日にちの決まった企画の段なので、
              日にちを持たないグッズを混ぜると、企画が1つ増えたように見える。

              **数も時制も書かない。** 「3つは無料」「2つはこれから決める」は、
              品が1つ増えた日から嘘になるし、決まった日からも嘘になる
              （`docs/island-standards.md` 16章）。板で言うのは、
              **いつ読んでも本当のこと**だけ——落とせることと、書けること。 */}
          <Link prefetch={false} className="hjoin" href="/goods">
            {/* 寸法は `.hjoin-art` の 72px に合わせる（カードの板と同じ理由） */}
            <Icon name="gift" size={72} className="hjoin-art" />
            <span className="hjoin-body">
              <b>あやとグッズ</b>
              <i>ステッカーは、押せばその場で落とせます。ほしい形も書けます</i>
            </span>
            <Icon name="right" size={16} className="hjoin-go" />
          </Link>
          {/* 今日の島（「1年前の今日はジョージアにいました」の札。2026-12-09）。
              ------------------------------------------------
              島のくらしの表紙（下の帯・左の列）と、歩く画面のメニューに出していた。
              オーナー:「一年前の今日はジョージアに居ましたは、これまでセクションの下部に移動してください。
              寄せた時のメニューには要らない」（`docs/island-misses.md` #362）。
              **なぜ「これまで」か。** 札の中身の多くは、1年前の今日・歩いた国・作った料理という
              「ここまでの旅」の話で、この章の問いの答えと同じ向きを向いている。 */}
          <Today place="page" />
        </Chapter>

        <Chapter
          id="watch"
          kicker="見にいく"
          /* 章の見出しと、その下の1行。**旅かどうかで長さが変わる。**
             見出しは「今夜も22時から」（7文字）と「旅のあいだも配信してます」（12文字）で、
             24px の字だと幅320で 1行→2行に折れ、章の頭が 31.67px 下がっていた
             （`docs/island-misses.md` #152）。器（`<h2>` と `<p>`）は `Chapter` が
             持っていて触れないので、中を `span` の `SayRoom` にして1マスに重ねる。 */
          title={<SayRoom as="span" t={HOME.tonight} />}
          note={<SayRoom as="span" t={HOME.tonightNote} />}
        >
          {/* **直近の2本。手で選んだ見本ではない。**
              ここは「クッキング配信の代表」として選んだ見本の先頭2本を出していて、
              旅に出る前日の本番で 3週間前と2ヶ月前の回が「今夜も22時から」の下に
              並んでいた。直近は `/island-api/state` に毎晩入っていて、この面が
              もう読んでいる（`components/home/Latest.tsx`）。 */}
          <Latest />
          <div className="houts">
            {LINKS.map((l) => (
              <a key={l.id} className="hout" href={l.href} target="_blank" rel="noopener noreferrer">
                {l.logo ? (
                  <img className="hout-logo" src={l.logo} alt="" loading="lazy" />
                ) : (
                  <img className="hout-icon" src={`/sprites/${l.icon}.webp`} alt="" loading="lazy" />
                )}
                <span className="hout-text">
                  <b>{l.label}</b>
                  <i><Say t={l.note} /></i>
                </span>
                <Icon name="external" size={14} className="hout-go" />
              </a>
            ))}
          </div>
          {/* 応援所（島の投げ銭）。**すぐ上の並びのいちばん下が Doneru なので、その隣に置く**（2026-12-24。決定の記録 0035）。
              島の中の行き先なので、外へ出る口（水色の `.hout`）には混ぜず、金のふちの板にする。字は面の頭と同じ1文 */}
          <Link prefetch={false} className="hjoin" href={hrefOf("/tip")}>
            <img className="hjoin-art" src="/tip/bird-deliver.webp" alt="" loading="lazy" />
            <span className="hjoin-body">
              <b>{TIP_PLACE}</b>
              <i>{TIP_LEAD.join("")}</i>
            </span>
            <Icon name="right" size={16} className="hjoin-go" />
          </Link>
          {/* 島をなおしたところへの1本（あやと 2026-12-11「トップページの見に行くの下にも導線欲しい」）。
              ------------------------------------------------
              **さりげなく。** 2026-10-13 の「気にしてる人少ないのでさりげなく」は残す——絵も一言も付けず、
              押せる1行と、いちばん新しい日付だけ。外へ出る口（水色の `.hout`）の下に置くので、
              色は島の中の行き先の金のふちにして、外へ出る口と取り違えさせない。
              日付は焼いた時点の表のいちばん上。行は配るたびにしか増えないので、焼いたままで本当のことを言う。
              字は面の題と同じ（`kinds.ts` の種類の名前・`app/updates/page.tsx` の h1） */}
          <Link prefetch={false} className="hupd" href={hrefOf("/updates")}>
            <Icon name="mailbox" size={22} className="hupd-art" />
            <b>島をなおしたところ</b>
            <time dateTime={UPDATES[0].on}>{dayOf(UPDATES[0].on)}</time>
            <Icon name="right" size={14} className="hupd-go" />
          </Link>
        </Chapter>
      </div>
      <IslandFooter />
      {/* 「ここは、あやと島という島」の名札。画面には出ない（`lib/jsonld.tsx`）。
          **いちばん後ろに置く。** 頭や章のあいだに入れると、並びを数える CSS
          （`:first-child` や隣どうしの指定）の数えが1つずれる。 */}
      <JsonLd data={websiteLd()} />
      <JsonLd data={orgLd()} />
    </main>
  );
}
