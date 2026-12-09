import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { share } from "@/lib/share";
import PageShell from "@/components/ui/PageShell";
import Icon from "@/components/ui/Icon";
import Flag from "@/components/ui/Flag";
import Phrase from "@/components/ui/Phrase";
import { H, Sheet, Zone } from "@/components/streams/Sheet";
import { crumbsOf } from "@/lib/pages";
import { AYATO_H_PX, AYATO_SRC, AYATO_W } from "@/lib/ayatoArt";
import { hrefOf } from "@/content/kinds";
import { countryNameBySlug } from "@/content/countries";
import { recipeBySlug } from "@/content/recipes";
import { THEMES } from "@/content/themes";
import { GAME_RECIPES, PLOTS, STARTER, materialKey, recipePrice, type MaterialId } from "@/content/game";
import { PLAY_DESCRIPTION, PLAY_LEAD_PARTS, PLAY_NAME } from "@/content/play";
import GameRulesLink from "@/components/me/GameRulesLink";
import { hasPic, pic } from "./art";
import { NAMES } from "@/components/game/words";
import { PLACE_LABEL } from "@/content/voice";
import "./play.css";

/**
 * **遊び方の面（`/play`）。** ログインしていない人に、島のくらしが何をする遊びか・始めかた・
 * 料理と建物が配信から来ていることを見せる（`docs/island-game.md` G-87・ADR 0055 決定4）。
 *
 * ## 説明しないで、見せる
 *
 * 仕組み（山札・段・手数料・時短）は1行も書かない（`docs/island-standards.md` §6・G-85）。
 * 絵（島のくらしの絵の小さい写し。`./art.ts`）と、その人がこれからすることだけを置く。
 * 宿題の言葉（連続・日課・順位・「今日だけ」）は書かない（ADR 0055 決定5）。
 * ジュエルは言わない（投げ銭・広告からの付与は止めてある。G-55・G-57）。
 *
 * ## 遊ぶ人の姿と、ログイン（ADR 0051 決定2・3）
 *
 * 遊ぶ人として立てるのは**あやとの決まった姿**だけ。キャラクターの無い人は島をこの姿で歩き、料理を手に持てない
 * （島の旅人の姿は使わない）。だから料理を持った人の絵も置かない。
 * ログインのボタンは Google の審査（#147）が通るまで遊びの中に無いので、ここも「ログインする」を手順にせず、
 * ボタンのありかも指さない。遊ぶにはログインが要る、とだけ言う。
 *
 * ## 数は `content/game.ts` から
 *
 * 料理・建物・はじめの1品は表から引く。字に数を書き写さない。
 * 「はじめの1品は、レシピも材料も持っている」は、表がそうなっていないと書き出しで止まる（下の `STARTER_DISH`）。
 *
 * ## 索引
 *
 * 2026-12-09 から索引に出す（0051 決定7）。表紙を前の島に戻すとき（`GAME_PUBLIC` を false）は、
 * ここに `robots: { index: false, follow: false }` を戻し、`lib/pages.ts` の `listed` も false にする。
 */
export const metadata: Metadata = share({
  /* 遊ぶのは表紙の島そのもの（G-11）なので、貼られたときの絵も表紙の島の1枚 */
  key: "home",
  title: `${PLAY_NAME} — 配信の料理を、島でみんなと作る遊び`,
  description: PLAY_DESCRIPTION,
  path: "/play",
});

/**
 * 遊ぶ場所は**表紙の島そのもの**（#1466。べつの入口・べつの世界は作らない）。だから行き先は表紙で、
 * 「扉」「あそぶを押す」「入る」とは書かない
 */
const ISLAND = hrefOf("/");
/** 絵の入った建物だけを並べる（建物の候補は全部 `PLOTS` に在り、絵は描けたものから入る） */
const DRAWN = PLOTS.filter((pl) => hasPic(`${pl.id}:built`));

/** 「ほかにも、こんなことが」の4行（名前と、何ができるかの1文） */
const MORE: readonly (readonly [string, string])[] = [
  [NAMES.farm, "野菜や小麦を植えると、しばらくして増えて返ってくる。"],
  [PLACE_LABEL.petshop, "島の猫を、コインで家族に迎えられる。"],
  [NAMES.wear, "焼いた料理を手に持ったり、迎えた子といっしょに歩いたり。"],
  ["めずらしい品", "小鳥が遠くへ出かけると、たまに持ち帰ってくる。"],
];

/** 付箋の宛先。島への「こうしてほしい」は「あやと島へ」の1つ（`content/themes.ts` の注） */
const NOTE_THEME = THEMES.find((t) => t.id === "island");
if (!NOTE_THEME) throw new Error("app/play/page.tsx: 付箋の宛先 island が content/themes.ts に無い");
const NOTE_HREF = `${hrefOf("/board")}#${NOTE_THEME.id}`;

/** はじめから持っている1品。**レシピがただで、はじめの配りもので作れる**ことを、ここで確かめる */
const STARTER_DISH = (() => {
  const g = GAME_RECIPES.find((r) => r.starter);
  const r = g && recipeBySlug(g.slug);
  if (!g || !r) throw new Error("app/play/page.tsx: はじめの1品（starter）が無い");
  if (recipePrice(g.slug) !== 0) throw new Error(`app/play/page.tsx: はじめの1品 ${g.slug} のレシピに値段が付いている`);
  for (const [id, n] of Object.entries(g.uses)) {
    if ((STARTER.bag[materialKey(id as MaterialId)] ?? 0) < (n ?? 0)) {
      throw new Error(`app/play/page.tsx: はじめの配りもので ${g.slug} が作れない（${id} が足りない）`);
    }
  }
  return { slug: g.slug, name: r.name };
})();

/**
 * 料理の名前の、折ってよい切れ目（`components/ui/Phrase.tsx`）。3列の枠は狭く、カタカナの名前が
 * 「チョコチー｜ズケーキ」と語の途中で折れていた。切れ目は語のあいだだけ。名前が変わって字が合わなくなったら、
 * 切れ目なしの1塊に戻る（料理の名前そのものは `content/recipes.ts` が正）
 */
const DISH_BREAKS: Record<string, string[]> = {
  "assassins-pasta": ["暗殺者の", "パスタ"],
  "cheese-olive-focaccia": ["チーズ", "オリーブ", "フォカッチャ"],
  "chicken-couscous": ["チキン", "クスクス"],
  "chicken-cream-stew": ["チキン", "クリーム", "シチュー"],
  "chicken-curry": ["チキン", "カレー"],
  "chicken-sukiyaki": ["鶏肉の", "すき焼き"],
  "choco-cheesecake": ["チョコ", "チーズケーキ"],
  "hottarakashi-bread": ["ほったらかし", "パン"],
  "olive-margherita": ["オリーブの", "マルゲリータ"],
  "raisin-walnut-bread": ["レーズン", "くるみパン"],
  "tavce-gravce": ["白インゲンの", "トマト", "グラタン"],
};
const dishParts = (slug: string, name: string) => {
  const parts = DISH_BREAKS[slug];
  return parts && parts.join("") === name ? parts : [name];
};

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

/**
 * 枠の中に絵を1枚立てる。`x`・`y` は足元の位置、`w` は絵の幅（どれも枠の割合）。
 * `ar` は枠の横÷縦。足元は絵の `anchor`（島と同じ決め）。
 */
function Stand({ k, x, y, w, ar, eager, z }: { k: string; x: number; y: number; w: number; ar: number; eager?: boolean; z?: number }) {
  const p = pic(k);
  const hf = w * ar * (p.h / p.w);
  const style: CSSProperties = { left: pct(x - p.ax * w), top: pct(y - p.ay * hf), width: pct(w), zIndex: z };
  return (
    <img className="pl-st" src={p.src} width={p.w} height={p.h} alt="" style={style} decoding="async" loading={eager ? undefined : "lazy"} />
  );
}

/**
 * あやとの決まった姿（遊ぶ人の姿。上の注）。`Stand` と同じ置き方で、絵は島と同じ1枚（`lib/ayatoArt.ts`）。
 * 中身で切って焼いてあるので、足元は下端の中央
 */
function Ayato({ x, y, w, ar, eager, z }: { x: number; y: number; w: number; ar: number; eager?: boolean; z?: number }) {
  const hf = w * ar * (AYATO_H_PX / AYATO_W);
  const style: CSSProperties = { left: pct(x - 0.5 * w), top: pct(y - hf), width: pct(w), zIndex: z };
  return (
    <img className="pl-st" src={AYATO_SRC} width={AYATO_W} height={AYATO_H_PX} alt="" style={style} decoding="async" loading={eager ? undefined : "lazy"} />
  );
}

/** 頭の1枚の横÷縦（`play.css` の `.pl-hero-art` の `aspect-ratio` と同じ） */
const HERO_AR = 16 / 10;
/** 「なにをする」の4枚の横÷縦（`.pl-scene-art`） */
const SCENE_AR = 5 / 4;
/** 市場の絵の横÷縦（`.pl-market-art`） */
const MARKET_AR = 16 / 10;

/** 「なにをする」の4枚。字はその人がすることだけ */
const SCENES: { id: string; title: string; line: string[]; art: (ar: number) => ReactNode }[] = [
  {
    id: "walk",
    title: "島を歩く",
    line: ["市場も、", "レシピ屋も、", "歩いて行く"],
    art: (ar) => (
      <>
        <Stand k="tree-poplar" x={0.2} y={0.62} w={0.16} ar={ar} />
        <Stand k="lamp" x={0.78} y={0.66} w={0.1} ar={ar} />
        <Ayato x={0.5} y={0.92} w={0.29} ar={ar} />
      </>
    ),
  },
  {
    id: "errand",
    title: "小鳥のおつかい",
    line: ["材料とコインを", "持って帰ってくる"],
    art: (ar) => (
      <>
        <Stand k="errand-post" x={0.3} y={0.9} w={0.24} ar={ar} />
        <Stand k="errand-bird" x={0.72} y={0.46} w={0.22} ar={ar} />
        <Stand k="flour" x={0.58} y={0.92} w={0.14} ar={ar} />
        <Stand k="tomato" x={0.74} y={0.93} w={0.13} ar={ar} />
        <Stand k="olive" x={0.88} y={0.9} w={0.13} ar={ar} />
      </>
    ),
  },
  {
    id: "cook",
    title: "かまどで作る",
    line: ["材料を入れて、", "できあがりを待つ"],
    art: (ar) => (
      <>
        <Stand k="stove-1:open" x={0.4} y={0.9} w={0.44} ar={ar} />
        <Stand k={STARTER_DISH.slug} x={0.78} y={0.9} w={0.3} ar={ar} />
      </>
    ),
  },
  {
    id: "book",
    title: "料理図鑑をうめる",
    line: ["作るたびに、", "料理に星がふえる"],
    art: (ar) => (
      <>
        <Stand k="choco-cheesecake" x={0.27} y={0.56} w={0.34} ar={ar} />
        <Stand k="ajillo" x={0.72} y={0.56} w={0.34} ar={ar} />
        <Stand k="biryani" x={0.5} y={0.92} w={0.36} ar={ar} />
      </>
    ),
  },
];

/** 頭の大きいボタン。**同じ行き先・同じ字を、頭とはじめかたの2か所に置く**（読み終えた人の指の下にもう1つ） */
function Go() {
  return (
    <Link prefetch={false} className="pl-go" href={ISLAND}>
      <span className="pl-go-body">
        <b>あやと島へ</b>
        <i>
          <Phrase parts={["表紙の島から、", "歩いて遊ぶ"]} />
        </i>
      </span>
      <Icon name="right" size={18} className="pl-go-arrow" />
    </Link>
  );
}

export default function PlayPage() {
  const starterArt = pic(STARTER_DISH.slug);
  return (
    <PageShell crumbs={crumbsOf("/play")}>
      <div className="pl">
        <div className="pl-hero">
          {/* 遊ぶ島の一角。かまどの広場に立つあやとと、おつかいから戻る小鳥 */}
          <div className="pl-hero-art" role="img" aria-label="かまどの広場に立つあやとと、おつかいから戻ってくる小鳥">
            <Stand k="kitchen-plaza" x={0.5} y={0.99} w={0.86} ar={HERO_AR} eager z={1} />
            <Stand k="tree-poplar" x={0.1} y={0.5} w={0.07} ar={HERO_AR} eager z={2} />
            <Stand k="recipe-shop" x={0.25} y={0.55} w={0.26} ar={HERO_AR} eager z={3} />
            <Stand k="tree-olive" x={0.86} y={0.58} w={0.17} ar={HERO_AR} eager z={3} />
            <Stand k="stove-1:open" x={0.42} y={0.78} w={0.17} ar={HERO_AR} eager z={5} />
            <Ayato x={0.63} y={0.86} w={0.16} ar={HERO_AR} eager z={6} />
            <Stand k="flower-box" x={0.85} y={0.95} w={0.11} ar={HERO_AR} eager z={7} />
            <Stand k="errand-bird" x={0.75} y={0.3} w={0.08} ar={HERO_AR} eager z={8} />
          </div>
          <div className="phead pl-head">
            <h1>{PLAY_NAME}</h1>
            <p className="phead-lead">
              <Phrase parts={PLAY_LEAD_PARTS} />
            </p>
          </div>
          <Go />
        </div>

        <Sheet>
          <Zone>
            <H>島で、なにをするんだろう</H>
            <ul className="pl-scenes">
              {SCENES.map((s) => (
                <li key={s.id} className="pl-scene">
                  <div className="pl-scene-art">{s.art(SCENE_AR)}</div>
                  <b>{s.title}</b>
                  <Phrase parts={s.line} />
                </li>
              ))}
            </ul>
          </Zone>

          {/* あとから足した遊び（畑・ペット屋・きせかえ小屋・めずらしい品）も、ここで1行ずつ知らせる（レビュー r3 requests）。
              名前は島の札・板の見出しと同じ字（words.ts の NAMES・voice.ts の PLACE_LABEL） */}
          <Zone>
            <H>ほかにも、こんなことが</H>
            <ul className="pl-more">
              {MORE.map(([name, line]) => (
                <li key={name}>
                  <b>{name}</b>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </Zone>

          <Zone>
            <H note={`${GAME_RECIPES.length}品`}>どんな料理が作れるんだろう</H>
            <p className="pl-p">どれも、あやとが旅先の配信で作った料理。</p>
            {/* 並びは全部押せる（料理の面へ）ので、1枚ずつに厚みを付けない（`docs/island-design.md` 3-3 の例外） */}
            <ul className="pl-dishes">
              {GAME_RECIPES.map((g) => {
                const r = recipeBySlug(g.slug);
                if (!r) throw new Error(`app/play/page.tsx: ${g.slug} が content/recipes.ts に無い`);
                const p = pic(g.slug);
                return (
                  <li key={g.slug}>
                    <Link prefetch={false} href={hrefOf("/kitchen/<料理>", g.slug)} className="pl-dish">
                      <img src={p.src} width={p.w} height={p.h} alt="" loading="lazy" decoding="async" />
                      <b>
                        <Phrase parts={dishParts(g.slug, r.name)} />
                      </b>
                      <span className="pl-dish-from">
                        <Flag slug={r.country} size={16} />
                        {countryNameBySlug(r.country)?.name}
                      </span>
                      {g.starter && <em className="pl-chip">はじめから</em>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Zone>

          <Zone>
            <H note={`${DRAWN.length}か所`}>島に、なにが建つんだろう</H>
            <p className="pl-p">
              <Phrase parts={["配信の街歩きで見た建物を、", "島に建てる。", "みんなで料理を作ったり、", "小鳥を冒険に出したりすると、", "少しずつ建っていく。"]} />
            </p>
            {/* 建つ前の建物は、影絵と名前だけ（配信へのリンクは建ってから。オーナーの指摘2・決定 1-2）。
                この面は島の状態を読めない静的な面なので、全部を建つ前の姿で出す。押せないので平ら */}
            <ul className="pl-plots">
              {DRAWN.map((pl) => {
                const p = pic(`${pl.id}:built`);
                return (
                  <li key={pl.id}>
                    <div className="pl-plot is-before">
                      <span className="pl-plot-art">
                        <img src={p.src} width={p.w} height={p.h} alt="" loading="lazy" decoding="async" />
                      </span>
                      <b>{pl.name}</b>
                      <span className="pl-plot-from">工事まえ</span>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="pl-stoves">
              <span className="pl-stove">
                <img {...src(pic("stove-2:closed"))} alt="" loading="lazy" decoding="async" />
              </span>
              <Icon name="right" size={20} className="pl-stoves-arrow" />
              <span className="pl-stove">
                <img {...src(pic("stove-2:open"))} alt="" loading="lazy" decoding="async" />
              </span>
              <p>
                <Phrase parts={["かまども、", "みんなで料理を", "作るほどふえる。", "ふえたかまどは、", "だれでも使える。"]} />
              </p>
            </div>
          </Zone>

          <Zone>
            <H>市場では、なにができるんだろう</H>
            <div className="pl-market">
              <div className="pl-market-art" role="img" aria-label="傘の通りに並んだ、市場の台">
                <Stand k="market-street" x={0.5} y={0.8} w={0.74} ar={MARKET_AR} z={1} />
                <Stand k="market-stall-1" x={0.2} y={0.95} w={0.17} ar={MARKET_AR} z={3} />
                <Stand k="market-stall-2" x={0.5} y={0.99} w={0.17} ar={MARKET_AR} z={4} />
                <Stand k="market-stall-3" x={0.8} y={0.95} w={0.17} ar={MARKET_AR} z={3} />
                <Stand k="coin" x={0.64} y={0.66} w={0.05} ar={MARKET_AR} z={5} />
              </div>
              <p>
                <Phrase parts={["ほかの人が売りに出した", "材料や料理を、", "コインで買える。"]} />
                <br />
                <Phrase parts={["自分の材料や料理を、", "売りに出すこともできる。"]} />
                <br />
                <Phrase parts={["売る人の名前も、", "言葉も出ない。"]} />
              </p>
              <p>
                <Phrase parts={["話さなくても、", "みんなが料理を作ったぶんだけ", "島に建物が建っていく。"]} />
              </p>
            </div>
          </Zone>

          <Zone>
            <H>どうやって始めるんだろう</H>
            <ol className="pl-steps">
              <li>
                <span>
                  <Phrase parts={["あやと島をひらいて、", "「島を歩く」を押す"]} />
                </span>
              </li>
              <li>
                <span>
                  <Phrase parts={[`${STARTER_DISH.name}を`, "焼く"]} />
                  <small className="pl-steps-sub">
                    <Phrase parts={["はじめの1品は、", "レシピも材料も、", "もう持っている"]} />
                  </small>
                </span>
                <img className="pl-steps-art" src={starterArt.src} width={starterArt.w} height={starterArt.h} alt="" loading="lazy" decoding="async" />
              </li>
            </ol>
            <p className="pl-p">
              <Phrase parts={["かまど・市場・レシピ屋・", "小鳥のおつかいで", "遊ぶには、", "ログインが必要。"]} />
            </p>
            <p className="pl-p pl-wait">
              <Phrase parts={["料理も、", "小鳥のおみやげも、", "受け取りに来るまで", "なくならない。"]} />
            </p>
            <Go />
          </Zone>
        </Sheet>

        <div className="tiles pl-tiles">
          <Link prefetch={false} className="tile" href={NOTE_HREF} style={{ ["--tile" as string]: "var(--roof-mint)" }}>
            <img className="tile-icon" src="/sprites/signboard.webp" alt="" loading="lazy" decoding="async" />
            <span className="tile-text">
              <b>こうしてほしい、を付箋に</b>
              <i>あやとと、あやと島案内鳥が読む</i>
            </span>
            <Icon name="right" size={15} className="tile-go" />
          </Link>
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

/** `<img>` の道と寸法 */
function src(p: { src: string; w: number; h: number }) {
  return { src: p.src, width: p.w, height: p.h };
}
