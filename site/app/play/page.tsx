import type { Metadata } from "next";
import Link from "next/link";
import { share } from "@/lib/share";
import PageShell from "@/components/ui/PageShell";
import Icon from "@/components/ui/Icon";
import Phrase from "@/components/ui/Phrase";
import Fold from "@/components/ui/Fold";
import { H, Sheet, Zone } from "@/components/streams/Sheet";
import { crumbsOf } from "@/lib/pages";
import { hrefOf } from "@/content/kinds";
import { GAME_PAUSED } from "@/content/game";
import { PAUSED_NOTE_PARTS, UI } from "@/content/voice";
import { PLAY_DESCRIPTION, PLAY_LEAD_PARTS, PLAY_NAME, PLAY_TITLE } from "@/content/play";
import GameRulesLink from "@/components/me/GameRulesLink";
import PausedGate from "@/components/game/PausedGate";
import Notes from "@/components/live/Notes";
import { PLAY4_CHAPTERS, PLAY4_END_PARTS, PLAY4_HERO, type Fig4, type Line4 } from "@/components/game/v4/play4";
import { FIG_HERO, FIG_PHONE, figSrc, hasFig } from "./figs";
import "./play.css";

/**
 * **あやと島の遊び方（`/play`）。** ログインしていない人に、何ができる遊びか・始めかた・料理と建物が配信から
 * 来ていることを見せる（`docs/island-game.md` G-142。G-87 の役目を引き継ぐ）。
 *
 * ## 章立て（`docs/island-game-v4-screens.md` VU-39）
 *
 * はじめかた → 歩きかた → メニュー → 5つの趣味 → 島民レベル → デイリー依頼 → 持ち物 → 着せ替え → 物語 → 島の地区。
 * 字と章と図の置き場は `components/game/v4/play4.ts` の1か所。**ゲームの中の「？」も同じ節の字を出す**（`help4.ts`）。
 * 趣味ごと・施設ごとの節は、たたんで並べる（`docs/island-design.md` 4章「長い文章は折りたたむ」）。
 *
 * Ver.4 の遊び方だけを出す。版を分ける定数は置かない（VU-63）。
 *
 * ## 図は、実際のゲームの画面の撮影
 *
 * 章と節ごとに図の置き場（`public/play/fig/<id>.webp`）を持ち、絵が在る図だけを出す（`./figs.ts`）。島の絵の写しや
 * 旧版の画面の写しを借りない（VU-39）。
 *
 * ## 説明しないで、見せる
 *
 * 数（経験値・値段・確率）と仕組み（山札・段・手数料・式）は1行も書かない（`docs/island-standards.md` §6・VU-8）。
 * 宿題の言葉（連続・日課・順位・「今日だけ」）は書かない（ADR 0055 決定5）。
 *
 * ## 遊ぶ人の姿と、ログイン（ADR 0051 決定2・3）
 *
 * ここに「ログインする」のボタンを置かず、遊ぶにはログインが要る、とだけ言う。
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
    <div className="pl-ch-text">
      {lines.map((l, j) => (
        <p key={j} className="pl-p">
          <Phrase parts={[...l]} />
        </p>
      ))}
    </div>
  );
}

/** 図1枚（ゲームの画面の写し。スマホの枠に入れる。押せないので平ら）。置き場に絵が無ければ出さない */
function Fig({ fig }: { fig: Fig4 }) {
  if (!hasFig(fig.id)) return null;
  return (
    <figure className="pl-shot">
      <img src={figSrc(fig.id)} width={FIG_PHONE.w} height={FIG_PHONE.h} alt={fig.shot} loading="lazy" decoding="async" />
    </figure>
  );
}

/** 字と図（図が在れば、広い画面で横に並べる） */
function Body({ lines, fig }: { lines: readonly Line4[]; fig: Fig4 }) {
  const art = hasFig(fig.id);
  return (
    <div className={art ? "pl-ch-body has-art" : "pl-ch-body"}>
      <Lines lines={lines} />
      {art ? (
        <div className="pl-ch-art">
          <Fig fig={fig} />
        </div>
      ) : null}
    </div>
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
      <span className="pl-go-body">
        <b>あやと島へ</b>
        <i>
          <Phrase parts={["島に降りて、", "歩いて遊ぶ"]} />
        </i>
      </span>
      <Icon name="right" size={18} className="pl-go-arrow" />
    </Link>
  );
}

/**
 * 島のくらしを止めているあいだ、運営でない人に見せる頭（名前・一言・告知の札）。新しい版の説明と図は、
 * あやとの受入の前は運営にだけ見せる（§36.1・決定の記録 0091 の改め 2026-12-15）
 */
function PausedHead() {
  return (
    <div className="pl-hero">
      <div className="phead pl-head">
        <h1>{PLAY_NAME}</h1>
        <p className="phead-lead">
          <Phrase parts={PLAY_LEAD_PARTS} />
        </p>
      </div>
      <Go />
    </div>
  );
}

export default function PlayPage() {
  const hero = hasFig(PLAY4_HERO.id);
  const guide = (
    <>
      <div className={hero ? "pl-hero has-art" : "pl-hero"}>
        {hero ? (
          <figure className="pl-hero-art">
            <img src={figSrc(PLAY4_HERO.id)} width={FIG_HERO.w} height={FIG_HERO.h} alt={PLAY4_HERO.shot} decoding="async" />
          </figure>
        ) : null}
        <div className="phead pl-head">
          <h1>{PLAY_NAME}</h1>
          <p className="phead-lead">
            <Phrase parts={PLAY_LEAD_PARTS} />
          </p>
        </div>
        <Go />
      </div>

      <Sheet>
        {/* 目次。章を番号つきで（体系的に。G-142・VU-39） */}
        <Zone>
          <H>もくじ</H>
          <ol className="pl-toc">
            {PLAY4_CHAPTERS.map((c) => (
              <li key={c.id}>
                <a href={`#${c.id}`}>{c.title}</a>
              </li>
            ))}
          </ol>
        </Zone>

        {PLAY4_CHAPTERS.map((c, i) => (
          <Zone key={c.id}>
            <div className="pl-ch" id={c.id}>
              <H>
                <span className="pl-ch-n">{i + 1}</span>
                {c.title}
              </H>
              <Body lines={c.lines} fig={c.fig} />
              {c.parts?.length ? (
                <div className="pl-parts">
                  {c.parts.map((p) => (
                    <div key={p.id} id={p.id} className="pl-part">
                      <Fold title={p.title}>
                        <Body lines={p.lines} fig={p.fig} />
                      </Fold>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </Zone>
        ))}

        <Zone>
          <div className="pl-end">
            <p className="pl-p">
              <Phrase parts={PLAY4_END_PARTS} />
            </p>
            <Go />
          </div>
        </Zone>
      </Sheet>
    </>
  );
  return (
    <PageShell crumbs={crumbsOf("/play")}>
      <div className="pl">
        {GAME_PAUSED ? <PausedGate fallback={<PausedHead />}>{guide}</PausedGate> : guide}

        {/* **付箋の欄。宛先は「あやと島ゲーム」**（`content/themes.ts` の `game`。オーナー 2026-12-11
            「遊び方ページに付箋のボードほしいです」）。遊び方を読み終えた流れで、そのまま書ける。
            掲示板のこの宛先の札もこの面を指すので、どちらから貼っても入る棚は同じ1つ。
            紙（`Sheet`）の中に板を混ぜないので、紙の外に置く */}
        <Notes theme="game" title="こうしてほしい、を付箋に" />

        <div className="tiles pl-tiles">
          <Link prefetch={false} className="tile" href={hrefOf("/updates")} style={{ ["--tile" as string]: "var(--roof-wood)" }}>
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
