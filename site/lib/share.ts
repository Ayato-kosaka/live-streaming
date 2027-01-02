import type { Metadata } from "next";
import { SITE } from "@/content/site";
import CARDS_JSON from "./ogCards.json";

/**
 * **貼られたときの顔**（`og:*` / `twitter:*`）を、面ごとに1か所から出す。
 *
 * ## なぜ要るか
 *
 * 2026-10-14 に焼き出した 137面を数えたら、**`og:image` は 137面とも
 * 同じ1枚**（`/og.png` の島）で、**`og:url` は 137面とも無かった。**
 * 料理のスタンプ帳も、住人図鑑も、北欧の旅も、LINE に貼ると同じ絵が出る。
 * 貼り分けた意味が無いし、貼った人は「この島のどこか」としか伝えられない。
 *
 * 題と一文（`og:title` / `og:description`）は面ごとに在ったので、
 * **足りないのは絵と、自分の居場所（`og:url`）だけ**だった。
 *
 * ## 絵は「区画ごと」に1枚
 *
 * 面ごとに137枚焼くことはしない。料理33面はどれも台所の話なので、
 * **台所の1枚**でいい。題と一文が面ごとに違うので、貼られた相手の画面では
 * ちゃんと別の面に見える。**区画をまたぐときだけ絵を変える。**
 *
 * ## 絵に焼く字は、この面の呼び名ひとつ
 *
 * `docs/island-design.md` 8章は「字を、絵に焼かない」と決めている。
 * 理由は**旅が進んでも絵だけが止まる**から（本番の og.png に
 * 「いま ジョージア・トビリシ」が焼かれたまま1週間配られた）。
 * 呼び名は旅で動かないので焼くが、**焼いた字と `og:title` が食い違ったら
 * 赤くなる**ようにしてある（`tools/sprites/ogmeta.mjs`）。
 * 呼び名を変えた日に、絵だけ古いまま残ることはない。
 *
 * ## 使い方
 *
 *   export const metadata: Metadata = share({
 *     key: "kitchen",
 *     title: "クッキング・スタンプ帳",
 *     description: "…",
 *     path: "/kitchen",
 *   });
 *
 * **`openGraph` は Next が親と混ぜない。** 面が1つでも `openGraph` を書くと
 * 器（`app/layout.tsx`）の指定は丸ごと置き換わるので、`type` も `siteName` も
 * `locale` もここで毎回そろえて出す。
 */

type Card = { file: string; label: string; alt: string; made?: boolean };

/** `site/lib/ogCards.json` が1つの出どころ。道具（`tools/sprites/*`）も同じものを読む */
export const CARDS = CARDS_JSON.cards as Record<string, Card>;

export type ShareKey = keyof typeof CARDS_JSON.cards;

/**
 * その札の絵の道（`og:image` と同じ1枚）。写真を持たない面の `Article.image` に渡す（`lib/jsonld.tsx` の `articleLd`）——
 * 名札の絵と、貼られたときの顔を同じにしておく
 */
export const cardImage = (key: ShareKey): string => CARDS[key].file;

/** 題の後ろに付ける島の名前。`app/layout.tsx` の `title.template` と同じ形にそろえる */
const suffix = (title: string) => `${title}｜${SITE.name}`;

export function share(opts: {
  key: ShareKey;
  title: string;
  description: string;
  /** その面自身の道。`og:url` になる（`metadataBase` で絶対 URL に直る） */
  path: string;
  /** 別の面を正とするときだけ。既定は `path` */
  canonical?: string;
  /** その面だけの絵があるとき（伝説の場面絵）。1200×630。無ければ区画の札 */
  image?: { file: string; alt: string };
  robots?: Metadata["robots"];
}): Metadata {
  const card = opts.image ?? CARDS[opts.key];
  const head = suffix(opts.title);
  return {
    title: opts.title,
    description: opts.description,
    alternates: { canonical: opts.canonical ?? opts.path },
    openGraph: {
      type: "website",
      siteName: SITE.name,
      locale: "ja_JP",
      title: head,
      description: opts.description,
      url: opts.path,
      images: [{ url: card.file, width: 1200, height: 630, alt: card.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: head,
      description: opts.description,
      images: [card.file],
    },
    ...(opts.robots ? { robots: opts.robots } : {}),
  };
}

/**
 * **表紙（`/`）のぶん。足すのは「自分の居場所」（`<link rel="canonical">`）だけ。**
 *
 * 2026-11-13 に本番の 149面を数えたら、canonical は 148面に在って、
 * **表紙だけ無かった。** ほかの面は上の `share()` が出していて、
 * 表紙は `metadata` を持たずに器（`app/layout.tsx`）の指定をそのまま受けていたため。
 *
 * ## なぜ器に書かないか
 *
 * 器の `alternates` は、**自分で `alternates` を書かない面ぜんぶに引き継がれる。**
 * `share()` を通していない面（`/me` や 404）が、表紙を正の面として名乗ることになる。
 * だから表紙の面そのものに置く。
 *
 * ## なぜ `share()` を通さないか
 *
 * `share()` は題と一文と絵まで出す。表紙の題（`title.default`）と絵（`CARDS.home`）は
 * 器が持っていて、ここで出し直すと題が `%s｜あやと島` の型に入って変わる。
 * **表紙に足りなかったのは居場所だけ**なので、それだけを足す。
 * Next が親と混ぜないのは `openGraph` の中身で、鍵（`alternates`）が違えば器のぶんは残る。
 */
export const selfOnly = (path: string): Metadata => ({ alternates: { canonical: path } });
