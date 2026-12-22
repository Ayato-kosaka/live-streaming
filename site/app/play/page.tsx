import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { share } from "@/lib/share";
import PageShell from "@/components/ui/PageShell";
import Icon from "@/components/ui/Icon";
import Phrase from "@/components/ui/Phrase";
import Fold from "@/components/ui/Fold";
import { crumbsOf } from "@/lib/pages";
import { hrefOf } from "@/content/kinds";
import { GAME_PAUSED } from "@/content/game";
import { PAUSED_NOTE_PARTS, UI } from "@/content/voice";
import { PLAY_DESCRIPTION, PLAY_LEAD_PARTS, PLAY_NAME, PLAY_TITLE } from "@/content/play";
import GameRulesLink from "@/components/me/GameRulesLink";
import Notes from "@/components/live/Notes";
import {
  PLAY4_CHAPTERS,
  PLAY4_END_PARTS,
  PLAY4_HERO,
  PLAY4_HERO_TALL,
  type Art4,
  type Fig4,
  type Icon4,
  type Line4,
  type Pair4,
  type Play4Chapter,
  type Play4Part,
} from "@/components/game/v4/play4";
import { ART, COVER, COVER_TALL, FIG_PHONE, PAIR, artSrc, figSrc, hasArt, hasFig } from "./figs";
import "./play.css";

/**
 * **あやと島の遊び方（`/play`）。** 検索や配信から初めて来た人（T3）が、最初の1画面で「誰の、何の島か」が分かり、
 * 読み終えたら島に降りたくなる面（`docs/island-game.md` G-142。決定の記録 0114）。
 *
 * ## 流れ（`docs/island-game-v4-screens.md` VU-39）
 *
 * 扉の絵 → この島のこと → はじめの一歩 → 5つの趣味 → 島の過ごし方 → 旅の思い出 → ショート編集所 → みんなで育てる →
 * 島のくらしの道具 → 困ったとき。字と章と絵の置き場は `components/game/v4/play4.ts` の1か所。
 * **ゲームの中の「？」も同じ節の字を出す**（`help4.ts`）。
 *
 * **1つの章に、絵は1つと短い言葉。** 楽しさは描いた挿し絵で見せ、操作は本物の画面の写しで見せる。くわしい遊びかたと
 * 画面の写しは、たたんだ中に置く（`docs/island-design.md` 4章「長い文章は折りたたむ」。閉じているあいだは絵も読まない）。
 *
 * Ver.4 の遊び方だけを出す。版を分ける定数は置かない（VU-63）。
 *
 * ## 説明しないで、見せる
 *
 * 数（経験値・値段・確率）と仕組み（山札・段・手数料・式）は1行も書かない（`docs/island-standards.md` §6・VU-8）。
 * 宿題の言葉（連続・日課・順位・「今日だけ」）は書かない（ADR 0055 決定5）。
 *
 * ## 遊ぶ人の姿と、ログイン（ADR 0051 決定2・3）
 *
 * ここに「ログインする」のボタンを置かず、ログインすると遊んだぶんが残る、とだけ言う。
 *
 * ## 索引
 *
 * 2026-12-09 から索引に出す（0051 決定7）。表紙を前の島に戻すとき（`GAME_PUBLIC` を false）は、
 * ここに `robots: { index: false, follow: false }` を戻し、`lib/pages.ts` の `listed` も false にする。
 */
export const metadata: Metadata = share({
  /* 遊ぶのは表紙の島そのもの（G-11）なので、貼られたときの絵も表紙の島の1枚 */
  key: "home",
  title: PLAY_TITLE,
  description: PLAY_DESCRIPTION,
  path: "/play",
});

/** 歩く画面を直接起こす入口（`GameLive` が `?walk=1` を読んで外す。表紙で「島を歩く」をもう一度押させない） */
const ISLAND = `${hrefOf("/")}?walk=1`;

/** 段落の並び（1段落を1つの `p`。折ってよいのは塊のあいだだけ） */
function Lines({ lines }: { lines: readonly Line4[] }) {
  return (
    <div className="pl-text">
      {lines.map((l, j) => (
        <p key={j}>
          <Phrase parts={[...l]} />
        </p>
      ))}
    </div>
  );
}

/**
 * 画面の写し1枚（スマホの枠に入れる。押せないので平ら）。置き場に絵が無ければ出さない。
 *
 * **枠の縦横比は、ここで決め打ちする。** `width`/`height` の属性だけだと `aspect-ratio: auto 600 / 1298` になり、
 * 絵が届いた時点で**届いた絵の比に置き換わる。** 図は遅れて読むので、違う比の絵が1枚届くたびに
 * 面がその場で縮み、Tab の行き先が画面の上へ飛び戻って見えた（全ページの巡回 `reachkeys` の「じゅんばん」。
 * 絵を1画素で返すので、1枚 265px ずつ・面ぜんぶで約4,800px 縮んでいた）。面の高さを、何が届いたかで変えない
 */
function Fig({ fig }: { fig: Fig4 }) {
  if (!hasFig(fig.id)) return null;
  return (
    <figure className="pl-shot">
      <img
        src={figSrc(fig.id)}
        width={FIG_PHONE.w}
        height={FIG_PHONE.h}
        style={{ aspectRatio: `${FIG_PHONE.w} / ${FIG_PHONE.h}` }}
        alt={fig.shot}
        loading="lazy"
        decoding="async"
      />
    </figure>
  );
}

/** 描いた挿し絵1枚（3:2。白いふちの1枚）。置き場に絵が無ければ出さない。縦横比は `Fig` と同じく決め打ち */
function Art({ art }: { art: Art4 }) {
  if (!hasArt(art.id)) return null;
  return (
    <figure className="pl-art">
      <img
        src={artSrc(art.id)}
        width={ART.w}
        height={ART.h}
        style={{ aspectRatio: `${ART.w} / ${ART.h}` }}
        alt={art.alt}
        loading="lazy"
        decoding="async"
      />
    </figure>
  );
}

/** 旅の写真 → 島の絵。左の写真が、右の島の絵になった */
function Pairs({ pairs }: { pairs: readonly Pair4[] }) {
  const imgOf = (id: string, alt: string) => (
    <img src={artSrc(id)} width={PAIR.w} height={PAIR.h} style={{ aspectRatio: `${PAIR.w} / ${PAIR.h}` }} alt={alt} loading="lazy" decoding="async" />
  );
  return (
    <ul className="pl-pairs">
      {pairs
        .filter((p) => hasArt(`pair-${p.id}-photo`) && hasArt(`pair-${p.id}-game`))
        .map((p) => (
          <li key={p.id} className="pl-pair">
            <span className="pl-pair-photo">{imgOf(`pair-${p.id}-photo`, p.photo)}</span>
            <Icon name="right" size={22} className="pl-pair-to" />
            <span className="pl-pair-game">{imgOf(`pair-${p.id}-game`, p.game)}</span>
            <span className="pl-pair-name">
              <b>{p.title}</b>
              <i>{p.when}</i>
            </span>
          </li>
        ))}
    </ul>
  );
}

/** 節の印（ゲームの中と同じ絵。飾り）。メニューにアイコンの無い店は、建物の絵 */
const icon4 = (icon: Icon4) => (icon === "store" || icon === "market" ? artSrc(`mark-${icon}`) : `/game/ui/menu4/${icon}-128.webp`);
function Mark({ icon }: { icon?: Icon4 }) {
  if (!icon) return null;
  return <img className="pl-mark" src={icon4(icon)} width={128} height={128} alt="" loading="lazy" decoding="async" />;
}

/** たたんだ中身: 字と、画面の写し */
function Inside({ lines, fig }: { lines: readonly Line4[]; fig?: Fig4 }) {
  return (
    <div className={fig && hasFig(fig.id) ? "pl-in has-fig" : "pl-in"}>
      <Lines lines={lines} />
      {fig ? <Fig fig={fig} /> : null}
    </div>
  );
}

/** はじめの一歩: 番号つきの4枚。狭い画面は横に送る */
function Steps({ parts }: { parts: readonly Play4Part[] }) {
  return (
    <ol className="pl-steps" tabIndex={0} aria-label="はじめの一歩の順番">
      {parts.map((p, i) => (
        <li key={p.id} id={p.id} className="pl-step">
          {p.fig ? <Fig fig={p.fig} /> : null}
          <h3>
            <span className="pl-n">{i + 1}</span>
            {p.title}
          </h3>
          <Lines lines={p.lines} />
        </li>
      ))}
    </ol>
  );
}

/** 5つの趣味: 挿し絵の大きい札。くわしくは、たたんだ中 */
function Cards({ parts }: { parts: readonly Play4Part[] }) {
  return (
    <div className="pl-cards">
      {parts.map((p) => (
        <article key={p.id} id={p.id} className="pl-card">
          {p.art ? <Art art={p.art} /> : null}
          <h3>
            <Mark icon={p.icon} />
            {p.title}
          </h3>
          {p.catch4 ? (
            <p className="pl-catch">
              <Phrase parts={[...p.catch4]} />
            </p>
          ) : null}
          <Fold title="遊びかたをのぞく">
            <Inside lines={p.lines} fig={p.fig} />
          </Fold>
        </article>
      ))}
    </div>
  );
}

/** 道具・困ったとき: 題だけ並べて、押すと開く */
function Folds({ parts }: { parts: readonly Play4Part[] }) {
  return (
    <div className="pl-folds">
      {parts.map((p) => (
        <div key={p.id} id={p.id} className="pl-fold">
          <Fold
            title={
              <span className="pl-fold-t">
                <Mark icon={p.icon} />
                {p.title}
              </span>
            }
          >
            <Inside lines={p.lines} fig={p.fig} />
          </Fold>
        </div>
      ))}
    </div>
  );
}

/** 章1つ。地の色を章ごとに替えた帯に、題・絵・短い言葉 */
function Chapter({ c }: { c: Play4Chapter }) {
  const wide = !!c.pairs || c.shape === "steps" || c.shape === "cards" || !c.art;
  const parts = c.parts ?? [];
  return (
    <section id={c.id} className={`pl-ch pl-ch-${c.id}`} aria-labelledby={`${c.id}-h`}>
      <div className={wide ? "pl-ch-in" : "pl-ch-in has-art"}>
        {c.art ? <Art art={c.art} /> : null}
        <div className="pl-ch-say">
          <h2 id={`${c.id}-h`}>{c.title}</h2>
          <Lines lines={c.lines} />
          {c.fig && !c.shape ? (
            <Fold title="画面をのぞく">
              <Fig fig={c.fig} />
            </Fold>
          ) : null}
          {c.shape === "folds" && c.art ? <Folds parts={parts} /> : null}
        </div>
        {c.pairs ? <Pairs pairs={c.pairs} /> : null}
        {c.shape === "steps" ? <Steps parts={parts} /> : null}
        {c.shape === "cards" ? <Cards parts={parts} /> : null}
        {c.shape === "folds" && !c.art ? <Folds parts={parts} /> : null}
      </div>
    </section>
  );
}

/**
 * 頭の大きいボタン。**同じ行き先・同じ字を、頭と終わりの2か所に置く**（読み終えた人の指の下にもう1つ）。
 * **島のくらしを止めているあいだ（`GAME_PAUSED`）は、同じ場所に告知の札を置き、島へ降りるリンクを置かない**
 * （遊び方の面から遊びを始めさせない。緊急停止 2026-12-13）
 */
function Go() {
  if (GAME_PAUSED) {
    return (
      <div className="pl-go pl-pause" role="note">
        <span className="pl-go-body">
          <b>{`${UI.pausedTop}${UI.pausedCap}`}</b>
          <i>
            <Phrase parts={[...PAUSED_NOTE_PARTS]} />
          </i>
        </span>
      </div>
    );
  }
  return (
    <Link prefetch={false} className="pl-go" href={ISLAND}>
      <img className="pl-go-pic" src={icon4("walk")} width={128} height={128} alt="" decoding="async" />
      <span className="pl-go-body">
        <b>島に降りる</b>
        <i>無料。ログインなしでも歩けます</i>
      </span>
      <Icon name="right" size={20} className="pl-go-arrow" />
    </Link>
  );
}

export default function PlayPage() {
  const cover = hasArt(PLAY4_HERO.id) && hasArt(PLAY4_HERO_TALL);
  return (
    <PageShell crumbs={crumbsOf("/play")}>
      <div className="pl">
        <header className={cover ? "pl-hero has-art" : "pl-hero"}>
          {cover ? (
            <picture className="pl-cover">
              <source
                media="(max-width: 719px)"
                srcSet={artSrc(PLAY4_HERO_TALL)}
                width={COVER_TALL.w}
                height={COVER_TALL.h}
              />
              <img src={artSrc(PLAY4_HERO.id)} width={COVER.w} height={COVER.h} alt={PLAY4_HERO.alt} fetchPriority="high" />
            </picture>
          ) : null}
          <div className="pl-hero-say">
            <h1>{PLAY_NAME}</h1>
            <p className="pl-lead">
              <Phrase parts={PLAY_LEAD_PARTS} />
            </p>
            <Go />
          </div>
        </header>

        <nav className="pl-toc" aria-label="もくじ">
          {PLAY4_CHAPTERS.map((c) => (
            <a key={c.id} href={`#${c.id}`}>
              {c.title}
            </a>
          ))}
        </nav>

        {PLAY4_CHAPTERS.map((c) => (
          <Chapter key={c.id} c={c} />
        ))}

        <div className="pl-ch pl-end">
          <p>
            <Phrase parts={PLAY4_END_PARTS} />
          </p>
          <Go />
        </div>

        {/* **付箋の欄。宛先は「あやと島ゲーム」**（`content/themes.ts` の `game`。オーナー 2026-12-11
            「遊び方ページに付箋のボードほしいです」）。遊び方を読み終えた流れで、そのまま書ける。
            掲示板のこの宛先の札もこの面を指すので、どちらから貼っても入る棚は同じ1つ */}
        <Notes theme="game" title="こうしてほしい、を付箋に" />

        <div className="tiles pl-tiles">
          <Link prefetch={false} className="tile" href={hrefOf("/updates")} style={{ ["--tile" as string]: "var(--roof-wood)" } as CSSProperties}>
            <img className="tile-icon" src="/sprites/mailbox.webp" alt="" loading="lazy" decoding="async" />
            <span className="tile-text">
              <b>島をなおしたところ</b>
              <i>どこが、いつ変わったか</i>
            </span>
            <Icon name="right" size={15} className="tile-go" />
          </Link>
          {/* 島のくらしの決まり（管理者だけ。決定の記録 0062）。オーナーでログインしているときだけ、画面が出てから足される */}
          <GameRulesLink />
        </div>
      </div>
    </PageShell>
  );
}
