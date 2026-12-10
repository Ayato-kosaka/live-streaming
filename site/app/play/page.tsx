import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { share } from "@/lib/share";
import PageShell from "@/components/ui/PageShell";
import Icon from "@/components/ui/Icon";
import Phrase from "@/components/ui/Phrase";
import { H, Sheet, Zone } from "@/components/streams/Sheet";
import { crumbsOf } from "@/lib/pages";
import { AYATO_H_PX, AYATO_SRC, AYATO_W } from "@/lib/ayatoArt";
import { hrefOf } from "@/content/kinds";
import { recipeBySlug } from "@/content/recipes";
import { THEMES } from "@/content/themes";
import { GAME_RECIPES, STARTER, materialKey, recipePrice, type MaterialId } from "@/content/game";
import { PLAY_DESCRIPTION, PLAY_LEAD_PARTS, PLAY_NAME } from "@/content/play";
import GameRulesLink from "@/components/me/GameRulesLink";
import { HEN_NAME, HOBBY_TILE, NAMES } from "@/components/game/words";
import { STORE_LABEL } from "@/components/game/keepers";
import { pic } from "./art";
import "./play.css";

/**
 * **あやと島の遊び方（`/play`）。** ログインしていない人に、何ができる遊びか・始めかた・料理と建物が配信から
 * 来ていることを見せる（`docs/island-game.md` G-142。G-87 の役目を引き継ぐ）。
 *
 * ## 章立て（G-142 の11章）
 *
 * 島 → はじめかた → 歩く → 野鳥冒険 → 園芸 → クッキング → 習熟度 → ペット → 名所と島クエスト → 市場と売店 → 着せ替え。
 * **どの章にも絵を1枚以上**置く。絵は島のくらしの絵の小さい写し（`./art.ts`）か、画面の写し（`public/play/shot/`。
 * 見本の口 `?gamemock=` の画面を 390 幅で撮って縮めたもの）。
 *
 * ## 上から読んで、何をするかが分かる（オーナー 2026-12-10「あやと島の遊び方の文章がいけてない」）
 *
 * 1章で**目指すもの**（みんなで名所を建てる）を先に言い、2章で**最初の一周**を島の案内（`tutorial.ts`）と同じ順で
 * 「まずは → つぎは → 慣れてきたら」と言う。3章からは遊びごとに「何をすると・何が起きる」を1〜2行ずつ。
 * 字は短く、あたたかく（あつ森・ハートピアの公式の遊び方の書きぶり）。**経済の数（分・コイン・個数）と、
 * 変わりうる仕組み（時短など）は書かない**（経済の見直し #1685 で変わる）。操作は、スティックで歩く・近くで出るボタン・
 * 見わたす・行き方の「自動で歩く」・島をながめる、の5つ（押した所へ歩くのはやめた）
 *
 * ## 説明しないで、見せる
 *
 * 図鑑の中身（料理・作物・名所の一覧）と数（経験値・値段・確率）は書かない（G-142）。
 * 仕組み（山札・段・手数料・式）は1行も書かない（`docs/island-standards.md` §6・G-85）。
 * 宿題の言葉（連続・日課・順位・「今日だけ」）は書かない（ADR 0055 決定5）。ジュエルは言わない（G-55・G-57）。
 *
 * ## 遊ぶ人の姿と、ログイン（ADR 0051 決定2・3）
 *
 * 遊ぶ人として立てるのは**あやとの決まった姿**だけ。ログインのボタンは Google の審査（#147）が通るまで遊びの中に無いので、
 * ここも「ログインする」のボタンを置かず、遊ぶにはログインが要る、とだけ言う。
 *
 * ## 索引
 *
 * 2026-12-09 から索引に出す（0051 決定7）。表紙を前の島に戻すとき（`GAME_PUBLIC` を false）は、
 * ここに `robots: { index: false, follow: false }` を戻し、`lib/pages.ts` の `listed` も false にする。
 */
export const metadata: Metadata = share({
  /* 遊ぶのは表紙の島そのもの（G-11）なので、貼られたときの絵も表紙の島の1枚 */
  key: "home",
  title: `${PLAY_NAME} — 配信の旅から生まれた島で、冒険・畑・料理・ペット`,
  description: PLAY_DESCRIPTION,
  path: "/play",
});

/** 歩く画面を直接起こす入口（`GameLive` が `?walk=1` を読んで外す。表紙で「島を歩く」をもう一度押させない） */
const ISLAND = `${hrefOf("/")}?walk=1`;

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

/** あやとの決まった姿（遊ぶ人の姿）。`Stand` と同じ置き方で、絵は島と同じ1枚（`lib/ayatoArt.ts`） */
function Ayato({ x, y, w, ar, eager, z }: { x: number; y: number; w: number; ar: number; eager?: boolean; z?: number }) {
  const hf = w * ar * (AYATO_H_PX / AYATO_W);
  const style: CSSProperties = { left: pct(x - 0.5 * w), top: pct(y - hf), width: pct(w), zIndex: z };
  return (
    <img className="pl-st" src={AYATO_SRC} width={AYATO_W} height={AYATO_H_PX} alt="" style={style} decoding="async" loading={eager ? undefined : "lazy"} />
  );
}

/** 頭の1枚の横÷縦（`play.css` の `.pl-hero-art` の `aspect-ratio` と同じ） */
const HERO_AR = 16 / 10;
/** 章の中の描いた絵の横÷縦（`.pl-art`） */
const ART_AR = 16 / 10;

/** 画面の写しの寸法（`public/play/shot/*.webp`。390×844 の画面を 2 倍で撮り、幅 600 に縮めたもの） */
const SHOT = { w: 600, h: 1298 } as const;
type ShotId = "start" | "walk" | "menu" | "errand" | "farm" | "cook" | "level" | "pet" | "build" | "store" | "wear";

/** 画面の写し1枚（スマホの枠に入れる。押せないので平ら） */
function Shot({ id, alt }: { id: ShotId; alt: string }) {
  return (
    <figure className="pl-shot">
      <img src={`/play/shot/${id}.webp`} width={SHOT.w} height={SHOT.h} alt={alt} loading="lazy" decoding="async" />
    </figure>
  );
}

/** 章1つ。番号つきの見出し・短い字・絵（どの章にも1枚以上。G-142） */
type Chapter = { id: string; title: string; lines: string[][]; art: ReactNode };

const CHAPTERS: Chapter[] = [
  {
    id: "island",
    title: "あやと島ってなに",
    lines: [
      ["あやとの旅の配信から", "生まれた島。"],
      ["配信で作った料理を", "島のかまどで作って、", "街歩きで見た建物を", "島のみんなで建てていく。"],
      ["目指すのは、", "名所の完成。", "できあがると、", "その街の思い出と", "配信が見られる。"],
    ],
    art: (
      <div className="pl-art" role="img" aria-label="島に建った名所と、配信で作った料理">
        <Stand k="xmas-market-big:built" x={0.27} y={0.8} w={0.42} ar={ART_AR} z={1} />
        <Stand k="city-arch:built" x={0.73} y={0.76} w={0.36} ar={ART_AR} z={1} />
        <Stand k="tree-fir-snow" x={0.52} y={0.62} w={0.1} ar={ART_AR} z={0} />
        <Stand k={STARTER_DISH.slug} x={0.52} y={0.97} w={0.2} ar={ART_AR} z={3} />
      </div>
    ),
  },
  {
    id: "start",
    title: "はじめかた",
    lines: [
      ["あやと島をひらいて、", "「島を歩く」を押そう。", "遊ぶには、", "ログインが必要。"],
      ["まずは、", "画面の上の案内のとおりに。", `かまどで${STARTER_DISH.name}を焼いて、`, "焼けたら受け取ろう。", "はじめの料理は、", "レシピも材料も", "もう持っている。"],
      ["つぎは、", `${NAMES.coop}の${HEN_NAME}に、`, "冒険をたのもう。", "料理の材料を", "持ち帰ってくれる。"],
      ["慣れてきたら、", "好きな遊びから。", "どの遊びも、", "名所を建てる力になる。"],
    ],
    art: <Shot id="start" alt="島に降りたところ。画面の上に案内の一言" />,
  },
  {
    id: "walk",
    title: "島を歩く",
    lines: [
      ["左下のスティックを倒すと、", "その向きに歩く。"],
      ["建物や住人のそばに行くと、", "右下にボタンが出る。", "押すと、", "中に入ったり", "話しかけたりできる。"],
      ["右上の「見わたす」で、", "まわりを広く見られる。", "スティックで", "見る場所を動かそう。"],
      [`行き先に迷ったら「${NAMES.route}」。`, "足あとが道を教えてくれて、", "「自動で歩く」を押すと", "そこまで歩いてくれる。"],
      ["左上の「島をながめる」で、", "島ぜんたいを", "眺められる。"],
    ],
    art: (
      <div className="pl-shots">
        <Shot id="walk" alt="島を歩いているところ" />
        <Shot id="menu" alt="時計のメニュー" />
      </div>
    ),
  },
  {
    id: "errand",
    title: HOBBY_TILE.errand,
    lines: [
      [`${NAMES.coop}の${HEN_NAME}に`, "冒険をたのむと、", "しばらくして", "素材やコインを", "持ち帰ってくる。"],
      ["遠い冒険ほど", "帰りは遅いけれど、", "おみやげも多い。", "ときどき、", "めずらしい品も。"],
      ["帰ってきたら、", "受け取りに行こう。"],
    ],
    art: <Shot id="errand" alt={`${HEN_NAME}に冒険をたのむところ`} />,
  },
  {
    id: "farm",
    title: "園芸",
    lines: [
      ["畑に種をまいて、", "実ったら収穫しよう。"],
      [`${NAMES.seed}で種の袋を買うと、`, "育てられる作物が", "ふえていく。"],
      ["とれた作物は、", "料理の材料になる。"],
    ],
    art: <Shot id="farm" alt="畑に作物を植えるところ" />,
  },
  {
    id: "cook",
    title: HOBBY_TILE.cook,
    lines: [
      ["かまどに材料を入れて、", "焼きあがりを待とう。"],
      [`${NAMES.recipe}でレシピを買うと、`, "作れる料理がふえる。"],
      ["作った料理は図鑑に載って、", "あやとが配信で", "作った回も見られる。"],
    ],
    art: <Shot id="cook" alt="かまどで料理を作るところ" />,
  },
  {
    id: "level",
    title: "習熟度",
    lines: [
      [`${HOBBY_TILE.errand}・園芸・`, `${HOBBY_TILE.cook}・${HOBBY_TILE.pet}には、`, "それぞれレベルがある。"],
      ["遊ぶほどレベルが上がって、", "行ける冒険や", "育てられる作物、", "作れる料理、", "迎えられる子が", "ふえていく。"],
      ["図鑑に新しく載ったときも、", "レベルが上がる。"],
    ],
    art: <Shot id="level" alt="習熟度。レベルと、次のレベルで増えるもの" />,
  },
  {
    id: "pet",
    title: HOBBY_TILE.pet,
    lines: [
      [`${NAMES.petshop}で迎えた子は、`, `${NAMES.wear}で選ぶと`, "いっしょに歩く。"],
      ["歩くとおなかがすくので、", "作った料理を", "あげよう。"],
      ["元気がないときは、", `${NAMES.vet}へ。`],
    ],
    art: <Shot id="pet" alt="いっしょに歩いている子に、ご飯をあげるところ" />,
  },
  {
    id: "build",
    title: "名所と島クエスト",
    lines: [
      ["配信の街歩きで見た建物が、", "工事中の名所として", "島に建っている。"],
      ["島のみんなが", "料理・冒険・収穫をするほど", "工事が進む。", "完成すると、", "その街の思い出と", "配信が見られる。"],
      ["かまど・畑・", `${HEN_NAME}も、`, "みんなの力で", "ふえていく。"],
      [`メニューの「${NAMES.quest}」で、`, "工事の進みを見られる。"],
    ],
    art: <Shot id="build" alt={`${NAMES.quest}。名所の工事の進み`} />,
  },
  {
    id: "market",
    title: `市場と${STORE_LABEL}`,
    lines: [
      ["市場では、", "ほかの人が出した", "素材や料理を買えて、", "自分の品も", "売りに出せる。"],
      [`${STORE_LABEL}では、`, "素材を買えて、", "持ち物を", "買い取ってもらえる。"],
    ],
    art: (
      <div className="pl-shots is-art">
        <div className="pl-art" role="img" aria-label="傘の通りに並んだ、市場の台">
          <Stand k="market-street" x={0.5} y={0.8} w={0.74} ar={ART_AR} z={1} />
          <Stand k="market-stall-1" x={0.2} y={0.95} w={0.17} ar={ART_AR} z={3} />
          <Stand k="market-stall-2" x={0.5} y={0.99} w={0.17} ar={ART_AR} z={4} />
          <Stand k="market-stall-3" x={0.8} y={0.95} w={0.17} ar={ART_AR} z={3} />
          <Stand k="coin" x={0.64} y={0.66} w={0.05} ar={ART_AR} z={5} />
        </div>
        <Shot id="store" alt={`${STORE_LABEL}で売るところ`} />
      </div>
    ),
  },
  {
    id: "wear",
    title: "着せ替え",
    lines: [
      [`${NAMES.wear}で、`, "作った料理や", "めずらしい品を", "手に持ったり、", "迎えた子と", "いっしょに歩いたりできる。"],
    ],
    art: <Shot id="wear" alt="着せ替え。手に持つものと、いっしょに歩く子を選ぶところ" />,
  },
];

/** 頭の大きいボタン。**同じ行き先・同じ字を、頭とはじめかたの2か所に置く**（読み終えた人の指の下にもう1つ） */
function Go() {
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

export default function PlayPage() {
  return (
    <PageShell crumbs={crumbsOf("/play")}>
      <div className="pl">
        <div className="pl-hero">
          {/* 島の一角。かまどの広場に立つあやとと、冒険から戻る鳥 */}
          <div className="pl-hero-art" role="img" aria-label="かまどの広場に立つあやとと、冒険から戻ってくる鳥">
            <Stand k="kitchen-plaza" x={0.5} y={0.99} w={0.86} ar={HERO_AR} eager z={1} />
            <Stand k="tree-fir-snow" x={0.1} y={0.5} w={0.09} ar={HERO_AR} eager z={2} />
            <Stand k="recipe-shop" x={0.25} y={0.55} w={0.26} ar={HERO_AR} eager z={3} />
            <Stand k="xmas-tree-plaza" x={0.87} y={0.6} w={0.13} ar={HERO_AR} eager z={3} />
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
          {/* 目次。11章を番号つきで（体系的に。G-142） */}
          <Zone>
            <H>もくじ</H>
            <ol className="pl-toc">
              {CHAPTERS.map((c) => (
                <li key={c.id}>
                  <a href={`#${c.id}`}>{c.title}</a>
                </li>
              ))}
            </ol>
          </Zone>

          {CHAPTERS.map((c, i) => (
            <Zone key={c.id}>
              <div className="pl-ch" id={c.id}>
                <H>
                  <span className="pl-ch-n">{i + 1}</span>
                  {c.title}
                </H>
                <div className="pl-ch-body">
                  <div className="pl-ch-text">
                    {c.lines.map((l, j) => (
                      <p key={j} className="pl-p">
                        <Phrase parts={l} />
                      </p>
                    ))}
                  </div>
                  <div className="pl-ch-art">{c.art}</div>
                </div>
              </div>
            </Zone>
          ))}

          <Zone>
            <div className="pl-end">
              <p className="pl-p">
                <Phrase parts={["料理も、", "冒険のおみやげも、", "受け取りに来るまで", "なくならない。"]} />
              </p>
              <Go />
            </div>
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
