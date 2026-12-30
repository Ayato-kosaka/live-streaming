import type { Metadata } from "next";
import { crumbOf } from "@/components/island/layout";
import { cardImage, share, type ShareKey } from "@/lib/share";
import { AHEAD_COUNTRIES, COUNTRIES, type Country } from "./countries";
import { TRAVEL, travelHref } from "./travelPath";
import { CITIES } from "./cities";
import { crumbsOf } from "@/lib/pages";

export { TRAVEL, travelHref };

/**
 * **`/travel/<国>` の名簿。国の面を数える出どころは、ここ1か所。**
 *
 * ## なぜ要るか
 *
 * 国の面を1枚増やすと、前は**7か所を手で**直していた（`docs/country-guide.md` 6章）。
 * そのうち道に関わるもの——索引（`app/sitemap.ts`）・島のなか ぜんぶ（`content/directory.ts`）・
 * パンくずと名札（`BreadcrumbList`）・自分の居場所（canonical / `og:url`）・貼られたときの絵——は、
 * どれも「どの国が面を持っていて、道は何か」を自分で書き写していた。
 * 書き写すと、道を1つ動かした日に1か所だけ古い道を指す（#1201 で `/map` を動かすときに数えた）。
 * **ここから引けば、国を足すのは表に1行で済む。**
 *
 * ## 何が載るか
 *
 * - 歩き終わった国（`COUNTRIES`）。歩いた記録の面で、北欧の6か国は行く前の案内も同じ面の下に持つ
 * - いま歩いている旅の国（`GUIDE_ONLY`）。記録（街・見どころ）は歩き終わってから書く
 *
 * **面の型はどちらも1つ**（`app/travel/record.tsx`。あやと 2026-11-18「イギリスみたいに」）。
 * 歩いている最中の国は、いつ・配信の数と人数・行った街を、もう在る焼き込みから組む。
 * 国の案内（ことば・通貨・ビザ）は街の面（`/travel/bulgaria/sofia`。#1228）が兼ねていて、国の面に書き写さない
 * （同じ字の面が2枚になると、検索の評価が割れる）。
 */
export type TravelPlace = {
  slug: string;
  /** 面の名前（パンくずの最後・見出しと同じ字） */
  name: string;
  /** 面の道 */
  href: string;
  /** 歩いた記録。**行く前の案内だけの国は持たない** */
  country?: Country;
  /** 貼られたときの絵（`lib/ogCards.json` の鍵） */
  card: ShareKey;
  /**
   * 面の道が固定（`app/travel/<slug>/page.tsx`）か。**歩き終わった国でも立つことがある**（下の `WALKED_FIXED`）。
   * 立っている国は `[slug]` の面が書き出さない——同じ道の面が2枚になる
   */
  fixed?: true;
};

/**
 * いま歩いている旅の国。面は `app/travel/<slug>/page.tsx` に1枚ずつ（道が固定の面。同じ段に街の面が在るため）。
 * 名前の `GUIDE_ONLY` は、前は行く前の案内だけの面だったころのもの（見張りがこの名前で読むので残す。
 * `site/selftest/travelreg.mjs`）。
 *
 * **歩き終わって `COUNTRIES` へ移ったら、ここから消す。** 両方に居ると、
 * 同じ道の面が2枚になる（下で止める）。
 */
const GUIDE_ONLY: { slug: string; card: ShareKey }[] = [
  /* 北マケドニアとブルガリアは、歩き終わって `COUNTRIES` へ移した（2026-11-22、#664）。道と絵は下の `WALKED_FIXED` */
  /* 2026-11-21（入った日）まで `CITY_ONLY` の行く前の国だった。国の絵はまだ焼いていないので、
     歩いた記録の面と同じ地図の1枚 */
  { slug: "romania", card: "map" },
  /* 2026-12-05（画面を切り替えた日。あやとが決めた日で、着いたのは 12-06 の夜。配信 `L0B8yAUmF04` で確かめた）まで
     `CITY_ONLY` の行く前の国だった。国の絵はまだ焼いていないので、歩いた記録の面と同じ地図の1枚 */
  { slug: "serbia", card: "map" },
  /* 2026-12-24 まで `CITY_ONLY` に居残っていて、出た国（12-12〜12-22）なのに国の面が 404 だった（#1262・#664） */
  { slug: "croatia", card: "map" },
];

/** 歩いた記録の面の絵。国ごとに焼かない（区画ごとに1枚。`lib/share.ts` の頭） */
const RECORD_CARD: ShareKey = "map";

/**
 * **歩き終わった国のうち、面の道が固定のまま（`app/travel/<slug>/page.tsx`）の国。** 歩いているあいだ
 * `GUIDE_ONLY` に居て、歩き終わって `COUNTRIES` へ移した（2026-11-22、#664）。名前は見張りがこれで読む
 * （`site/selftest/travelreg.mjs` の `travelFixedRoutes`）。
 *
 * **`[slug]` の面に任せない理由は2つ。** 同じ段に街のガイド（`./skopje/` `./sofia/`）が在ること、
 * 北マケドニアの面は型の外に付箋の板を持っていること（掲示板の宛先がこの面。`content/themes.ts`）。
 * 中身の型はどちらも `app/travel/record.tsx` の1つなので、見た目は `[slug]` の面と変わらない。
 *
 * **絵も替えない。** 歩いているあいだに国の絵を焼いてあり、その国の街のガイドと記事も、貼られたときは
 * この絵を出している（下の `cityCountry`）。移した日に地図の1枚へ落とすと、もう貼られている
 * スコピエやソフィアの面の絵が、黙って別の絵に替わる
 */
const WALKED_FIXED: { slug: string; card: ShareKey }[] = [
  { slug: "north-macedonia", card: "northMacedonia" },
  { slug: "bulgaria", card: "bulgaria" },
  /* ティラナのガイドが同じ段に入った（2026-11-23）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "albania", card: "map" },
  /* イスタンブールのガイドが同じ段に入った（2026-11-23）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "turkey", card: "map" },
  /* エレバンのガイドが同じ段に入った（2026-11-23）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "armenia", card: "map" },
  /* カズベキのガイドが同じ段に入った（2026-12-11）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "georgia", card: "map" },
  /* シワのガイドが同じ段に入った（2026-12-04）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "egypt", card: "map" },
  /* ケルンが記事だけの入口の面（`app/travel/germany/cologne/`）になったので、国の道を固定にする（2026-12-05。#1537）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "germany", card: "map" },
  /* キプロスの街が記事だけの入口の面（`app/travel/cyprus/<街>/`）になったので、国の道を固定にする（2026-12-05。#1537）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "cyprus", card: "map" },
  /* フランスの街が記事だけの入口の面（`app/travel/france/<街>/`）になったので、国の道を固定にする（2026-12-05。#1537）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "france", card: "map" },
  /* ヨルダンの街が記事だけの入口の面（`app/travel/jordan/<街>/`）になったので、国の道を固定にする（2026-12-05。#1537）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "jordan", card: "map" },
  /* バクーの入口の面が同じ段に入った（2026-12-05）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "azerbaijan", card: "map" },
  /* イギリスの街が記事だけの入口の面（`app/travel/uk/<街>/`）になったので、国の道を固定にする（2026-12-05。#1535）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "uk", card: "map" },
  /* リエージュが記事だけの入口の面（`app/travel/belgium/liege/`）になったので、国の道を固定にする（2026-12-05。#1537）。絵は `[slug]` のときと同じ地図の1枚 */
  { slug: "belgium", card: "map" },
];

function build(): TravelPlace[] {
  /* 島の札（`components/island/layout.ts` の `map`）は道を字で持っている（あちらは画面の部品からも
     読まれるので、軽く置いてある）。**食い違ったまま書き出さない** */
  if (crumbOf("map").href !== TRAVEL) {
    throw new Error(`content/travel.ts: 島の札「旅した◯カ国」の道（${crumbOf("map").href}）が ${TRAVEL} と違う`);
  }
  /* 道が固定の国は、歩いた記録を持っていること（持っていなければ `GUIDE_ONLY` の側） */
  const lost = WALKED_FIXED.filter((f) => !COUNTRIES.some((c) => c.slug === f.slug)).map((f) => f.slug);
  if (lost.length) throw new Error(`content/travel.ts: WALKED_FIXED の ${lost.join(", ")} が COUNTRIES に無い`);
  const walked: TravelPlace[] = [...COUNTRIES]
    .sort((a, b) => a.order - b.order)
    .map((c) => {
      const f = WALKED_FIXED.find((x) => x.slug === c.slug);
      return {
        slug: c.slug,
        name: c.name,
        href: travelHref(c.slug),
        country: c,
        card: f?.card ?? RECORD_CARD,
        ...(f ? { fixed: true as const } : {}),
      };
    });
  const ahead = GUIDE_ONLY.map((g) => {
    /* 名前は国の表から引く。ここに書き写すと、表の名前を直した日に面だけ古い名前で残る */
    const a = AHEAD_COUNTRIES.find((x) => x.slug === g.slug);
    if (!a) throw new Error(`content/travel.ts: ${g.slug} が AHEAD_COUNTRIES に無い（行く前の案内は、入った国にだけ置く）`);
    return { slug: g.slug, name: a.name, href: travelHref(g.slug), card: g.card, fixed: true as const };
  });
  const all = [...walked, ...ahead];
  /* **黙って1つに畳まない。** 同じ国が2回並ぶのは、歩き終わって `COUNTRIES` へ移したのに
     `GUIDE_ONLY` から消し忘れたとき。書き出しを止めて、そこで気づく */
  const seen = new Set<string>();
  const twice = all.filter((p) => seen.size === seen.add(p.slug).size).map((p) => p.slug);
  if (twice.length) throw new Error(`content/travel.ts: 同じ国が2回並んでいる（${twice.join(", ")}）`);
  return all;
}

/** 国の面ぜんぶ。歩いた順、そのあとに行く前の案内だけの国 */
export const TRAVEL_PLACES: TravelPlace[] = build();

export const travelPlace = (slug: string) => TRAVEL_PLACES.find((p) => p.slug === slug);

/**
 * 名簿に**在るはずの**国。無ければ書き出しを止める。
 * 名簿に無い国の面を作ると、索引にも `/all` にも出ない——空の行き先で黙って出さない。
 */
export function travelPage(slug: string): TravelPlace {
  const p = travelPlace(slug);
  if (!p) throw new Error(`content/travel.ts: ${slug} が名簿（TRAVEL_PLACES）に無い`);
  return p;
}

/** 区画の名前（`/travel` の見出し・パンくず）。**島の札と同じ字**（`components/island/layout.ts`） */
export const TRAVEL_LABEL = crumbOf("map").label;

/** パンくず。**道の階層と同じ**（島 › 歩いた国 › <国>）。名札（`BreadcrumbList`）もここから出る */
export const travelCrumbs = (slug: string) => crumbsOf(travelHref(slug));

/**
 * **`/travel/<国>/<街>` の名簿。** 実際に行った街のガイド（`docs/guide-design.md`）。
 *
 * ## 公開前の印（`draft`）
 *
 * 最初の街（スコピエ）は、あやとが全部読んでから検索に出した（#1197 Q3。2026-11-19 に OK で印を外した）。
 * 2026-11-20 からは、印を付けて出したあと、運営が型の数と見張りを確かめて印を外す（あやと「どんどん公開していいよ。
 * あなたの裁量の範囲内」。`.claude/skills/city-guide/SKILL.md` 2-9〜2-11）。
 * **印が付いているあいだ、その面は**——
 *
 * - 検索に載せない（面の `robots` が `index: false`）
 * - 索引（`app/sitemap.ts`）と島のなか ぜんぶ（`/all`）の棚に並べない
 * - 国の面の「行った街」で、ガイドへのカードにしない（街の名前と配信だけの行のまま）
 *
 * 面そのものは書き出す（道を知っている人は読める）。**OK が出たら `draft: true` を消すだけで、
 * 4つとも出る側へ倒れる。** ほかを書き換えなくていいように、4か所ともこの印1つを見ている。
 */
export type TravelCity = {
  /** 国の slug（`TRAVEL_PLACES` に在ること） */
  country: string;
  slug: string;
  /** 面の名前（パンくずの最後・h1 と同じ字） */
  name: string;
  /** 面の道 */
  href: string;
  /** 公開前。付いているあいだ、検索・索引・`/all`・国の面のカードに出さない */
  draft?: true;
  /** 入口の面（ガイドを書かず、記事だけの街。中身は `content/travel/entry.ts` が引く。`content/cities.ts` の注） */
  entry?: true;
};

/* 街の名簿そのものは `content/cities.ts`（滞在の表が slug で指すので、何も読まない1枚に分けた。#1357） */

/**
 * **国の面（`/travel/<国>`）を持たず、街の面だけを持つ国。** パンくずは 島 › 歩いた国 › <街> で、国の段を飛ばす
 * （行き止まりの段を作らない）。貼られたときの絵は国の1枚（`card`）。
 *
 * いまはギリシャ（行く前）。セルビアは 2026-12-05、クロアチアは 2026-12-24 までここに居て `GUIDE_ONLY` へ移した。ブルガリアがここに居たが、国の面（街の一覧）を建てて `GUIDE_ONLY` へ移した（#1262）。
 * ルーマニアも 2026-11-19 から**行く前の国**（`before`）としてここに居て、入った日（11-21）に `GUIDE_ONLY` へ移した。
 * 国の面を建てた日に、ここから消して `GUIDE_ONLY` か `COUNTRIES` へ移す——両方に居ると書き出しを止める（下）。
 */
const CITY_ONLY: { country: string; card: ShareKey; before?: true }[] = [
  /* ギリシャ（2026-12-17）。**行く前の国**（`before`）。アテネに 2026-12-28〜2027-01-13 滞在（#1651）。国の面は入った日に建てて `GUIDE_ONLY` へ移す */
  { country: "greece", card: "map", before: true },
];

/** 街の上の国。国の面が在ればそれ、無ければ `CITY_ONLY` の行（どちらにも無ければ書き出しを止める） */
function cityCountry(country: string): { page?: TravelPlace; card: ShareKey } {
  const page = travelPlace(country);
  const only = CITY_ONLY.find((c) => c.country === country);
  if (page && only) throw new Error(`content/travel.ts: ${country} は国の面が在るのに CITY_ONLY にも居る（消し忘れ）`);
  if (page) return { page, card: page.card };
  if (!only) throw new Error(`content/travel.ts: ${country} の国の面が無い（TRAVEL_PLACES にも CITY_ONLY にも居ない）`);
  /* 行く前の国（`before`）は、まだ国の表に居なくてよい。入った日に国の表へ入っても、ここでは止めない
     （止めると、入った晩の毎晩の配りが落ちる）。国の面を建てた日に `before` ごと `GUIDE_ONLY` へ移す */
  const listed = AHEAD_COUNTRIES.some((a) => a.slug === country) || COUNTRIES.some((c) => c.slug === country);
  if (!only.before && !listed) {
    throw new Error(`content/travel.ts: ${country} が国の表（content/countries.ts）に無い`);
  }
  return { card: only.card };
}

export const TRAVEL_CITIES: TravelCity[] = CITIES.map((c) => {
  /* 上の国が決まらない街を立てない。パンくずの1つ上が行き止まりになる */
  cityCountry(c.country);
  return { ...c, href: `${travelHref(c.country)}/${c.slug}` };
});

/** 名簿に在るはずの街。無ければ書き出しを止める */
export function travelCity(country: string, slug: string): TravelCity {
  const c = TRAVEL_CITIES.find((x) => x.country === country && x.slug === slug);
  if (!c) throw new Error(`content/travel.ts: ${country}/${slug} が街の名簿（TRAVEL_CITIES）に無い`);
  return c;
}

/** 出してよい街。**公開前の印が付いた街は入らない**（索引・`/all`・国の面のカードはここから引く） */
export const publicCities = (country?: string) =>
  TRAVEL_CITIES.filter((c) => !c.draft && (!country || c.country === country));

/** 街のパンくず。島 › 歩いた国 › <国> › <街> */
export function travelCityCrumbs(country: string, slug: string) {
  /* 入口と道の上の段から（`lib/pages.ts` の `crumbsOf`。国の面を持たない国は、国の段が出ない） */
  return crumbsOf(travelCity(country, slug).href);
}

/** 街の面の、貼られたときの顔と居場所。**公開前は検索に出さない**（`robots` は印から） */
export function travelCityShare(country: string, slug: string, o: { title: string; description: string }): Metadata {
  const { card } = cityCountry(country);
  const c = travelCity(country, slug);
  return share({
    key: card,
    title: o.title,
    description: o.description,
    path: c.href,
    ...(c.draft ? { robots: { index: false, follow: true } } : {}),
  });
}

/**
 * 国の面の、貼られたときの顔と自分の居場所（canonical / `og:url`）。
 * 道と絵は名簿から引くので、面は題と一文だけを渡す。
 */
export function travelShare(slug: string, o: { title: string; description: string }): Metadata {
  const p = travelPage(slug);
  return share({ key: p.card, title: o.title, description: o.description, path: p.href });
}

/**
 * **`/travel/<国>/<街>/<話>` の記事の名簿。** 勝てる問い1つに1枚で答える面（`docs/guide-design.md` ★3）。
 *
 * 公開前の印（`draft`）の意味は街と同じ: 付いているあいだ、検索に載せない・索引と `/all` に並べない。
 * **出すときは、街と同じく印を1つ外すだけ。** 索引（`app/sitemap.ts`）と `/all`（`content/directory.ts`）は
 * `publicArticles()` を読み、面の `robots` は印から決まり（`travelArticleShare`）、索引の見張り
 * （`sitemapgap_selftest.mjs`）は面の字ではなく名簿の印を読む（`site/selftest/travelreg.mjs` の `travelArticles`）。
 */
export type TravelArticle = {
  country: string;
  /** 街の slug（`TRAVEL_CITIES` に在ること） */
  city: string;
  slug: string;
  /** パンくずの最後の字 */
  crumb: string;
  href: string;
  draft?: true;
};

const ARTICLES: Omit<TravelArticle, "href">[] = [
  /* 街の面と同じ日に印を外した（2026-11-19。あやと「スコピエのところにリンクを入れてほしい」） */
  { country: "north-macedonia", city: "skopje", slug: "prices", crumb: "物価" },
  /* ブルガリアの物価（#1262。首都ソフィアの値段）。配信で言った額だけで組むので、公開前の印は付けない */
  { country: "bulgaria", city: "sofia", slug: "prices", crumb: "物価" },
  /* マトカ渓谷に行ってきた【2026年10月】スコピエからの行き方・ボート・帰りのバス（#1228。あやと 2026-11-19「がっつり書いた行ったは、ページ遷移でもいい」）。
     配信の facts だけで書いた一人称の旅の記録なので、公開前の印は付けない。街のガイドの窓から「続きを読む」で繋ぐ */
  { country: "north-macedonia", city: "skopje", slug: "matka", crumb: "マトカ渓谷" },
  /* スコピエ城塞に行ってきた【2026年10月】（#1228。マトカ渓谷と同じ型） */
  { country: "north-macedonia", city: "skopje", slug: "kale", crumb: "スコピエ城塞" },
  /* ヴォドノ山に登ってきた【2026年11月】（#1228。マトカ渓谷と同じ型） */
  { country: "north-macedonia", city: "skopje", slug: "vodno", crumb: "ヴォドノ山" },
  /* スコピエの旧市街を歩いてきた【2026年10月】（#1228。マトカ渓谷と同じ型） */
  { country: "north-macedonia", city: "skopje", slug: "oldtown", crumb: "旧市街" },
  /* スコピエの食堂コスモスでタヴチェ・グラフチェを食べてきた【2026年10月】（#1228。マトカ渓谷と同じ型） */
  { country: "north-macedonia", city: "skopje", slug: "kosmos", crumb: "食堂コスモス" },
  /* スコピエのマケドニア広場で銅像めぐりをしてきた【2026年10月】（#1228。マトカ渓谷と同じ型） */
  { country: "north-macedonia", city: "skopje", slug: "square", crumb: "マケドニア広場" },
  /* スコピエでバゲットを探して、パン屋パンパンへ行ってきた【2026年10月】（#1228。マトカ渓谷と同じ型） */
  { country: "north-macedonia", city: "skopje", slug: "panpan", crumb: "パンパン" },
  /* スコピエの聖クリメント・オフリド大聖堂に行ってきた【2026年10月】（#1228。マトカ渓谷と同じ型） */
  { country: "north-macedonia", city: "skopje", slug: "clement", crumb: "聖クリメント大聖堂" },
  /* スコピエのおしゃれ地区デバル・マーロを歩いてきた【2026年10月】（#1228。マトカ渓谷と同じ型） */
  { country: "north-macedonia", city: "skopje", slug: "debar-maalo", crumb: "デバル・マーロ" },
  /* ソフィアで本場のヨーグルトを探してきた【2026年11月】（#1228。マトカ渓谷と同じ型） */
  { country: "bulgaria", city: "sofia", slug: "yogurt", crumb: "ヨーグルト" },
  /* ソフィアのクリスマスマーケットに行ってきた【2026年11月】（#1228。マトカ渓谷と同じ型） */
  { country: "bulgaria", city: "sofia", slug: "xmas", crumb: "クリスマスマーケット" },
  /* ソフィアのパン屋でバニツァを食べてきた【2026年11月】（#1228。マトカ渓谷と同じ型） */
  { country: "bulgaria", city: "sofia", slug: "banitsa", crumb: "バニツァ" },
  /* ソフィアの温泉水を蛇口で飲んできた【2026年11月】（#1228。マトカ渓谷と同じ型） */
  { country: "bulgaria", city: "sofia", slug: "hotspring", crumb: "温泉の蛇口" },
  /* ソフィアのアレクサンドル・ネフスキー大聖堂に行ってきた【2026年11月】（#1228。マトカ渓谷と同じ型） */
  { country: "bulgaria", city: "sofia", slug: "nevsky", crumb: "ネフスキー大聖堂" },
  /* ソフィアで揚げパンのメキツァを食べてきた【2026年11月】（#1453。③揚げパンのショートの行き先。マトカ渓谷と同じ型） */
  { country: "bulgaria", city: "sofia", slug: "mekitsa", crumb: "メキツァ" },
  /* ソフィアの宿の共同キッチンでビリヤニを作ってきた【2026年11月】（#1453。②ビリヤニのショートの行き先。マトカ渓谷と同じ型） */
  { country: "bulgaria", city: "sofia", slug: "biryani", crumb: "ビリヤニ" },
  /* ソフィアで、ブルガリア最大のクリスマスマーケットに行ってきた【2026年11月】（#1453。④ホットワインのショートの行き先。11-14 の xmas とは別の会場・別の記事。マトカ渓谷と同じ型） */
  { country: "bulgaria", city: "sofia", slug: "xmas-hotwine", crumb: "ホットワイン" },
  /* ソフィアからブカレストへフリックスバスで移動してきた【2026年11月】（F-097。バス移動のショートの行き先。マトカ渓谷と同じ型）。
     材料の配信の facts がソフィアに寄っているので、ブカレストでなくソフィアの下に置く */
  { country: "bulgaria", city: "sofia", slug: "flixbus", crumb: "フリックスバス" },
  /* ブカレストのホステルのキッチンでクスクスを作ってきた【2026年11月】（F-097。クスクスのショートの行き先。マトカ渓谷と同じ型）。
     街の面はもう公開なので、公開前の印は付けない */
  { country: "romania", city: "bucharest", slug: "couscous", crumb: "クスクス" },
  { country: "romania", city: "bucharest", slug: "nightlife", crumb: "ナイトライフ" },
  /* ブカレストの友達の家ですき焼きを作ってきた【2026年12月】（F-097。すき焼きのショートの行き先。制作 #1664。クスクスと同じ型） */
  { country: "romania", city: "bucharest", slug: "sukiyaki", crumb: "すき焼き" },
  /* ブカレストのルーマニア料理店でサルマーレを食べてきた【2026年12月】（F-097。登録者2,000人記念のショートの行き先。制作 #1666。クスクスと同じ型） */
  { country: "romania", city: "bucharest", slug: "sarmale", crumb: "サルマーレ" },
  /* ブカレストのスタバでカフェラテを頼んできた【2026年11月】（F-097。スタバのショートの行き先。#1662。クスクスと同じ型）。街の面はもう公開 */
  { country: "romania", city: "bucharest", slug: "starbucks", crumb: "スタバ" },
  /* ブカレストで友達に日本のカレーを作ってきた【2026年12月】（F-097。カレーのショートの行き先。制作 #1665。クスクスと同じ型）。街の面はもう公開 */
  { country: "romania", city: "bucharest", slug: "curry", crumb: "カレー" },
  /* ティミショアラで乗り換えの4時間、誕生日の朝ごはんはマクドだった【2026年12月】（F-097。夜行バス明けの誕生日のショートの行き先。制作 #1668。パパナシと同じ型）。街は入口の面（ADR 0045） */
  { country: "romania", city: "timisoara", slug: "mcdonalds", crumb: "マクド" },
  /* ブカレストの軍事博物館に行ってきた【2026年12月】（F-097。軍事博物館のショートの行き先。#1663）。街の面はもう公開 */
  { country: "romania", city: "bucharest", slug: "military-museum", crumb: "軍事博物館" },
  /* 冬のベオグラードに着いたら道が凍っていた【2026年12月】（F-097。セルビアに着いた次の日のショートの行き先。制作 #1669。すき焼きと同じ型）。街の面はもう公開 */
  { country: "serbia", city: "belgrade", slug: "ice", crumb: "凍った道" },
  /* ベオグラードでマイクを探したら「どの店にも売ってない」と言われた【2026年12月】（F-097。マイクのショートの行き先。制作 #1864。凍った道と同じ型）。街の面はもう公開 */
  { country: "serbia", city: "belgrade", slug: "mic", crumb: "マイク" },
  /* ベオグラード要塞の入場料は無料【2026年12月】戦車の先に恐竜がいた（F-097。要塞のショートの行き先。制作 #1857。凍った道と同じ型に Keyword）。街の面はもう公開 */
  { country: "serbia", city: "belgrade", slug: "fortress", crumb: "要塞" },
  /* ベオグラードのバスターミナルは入場料300ディナール【2026年12月】QRが読めず窓口へ（F-097。バス乗り場のショートの行き先。制作 #1862。要塞と同じ型）。街の面はもう公開 */
  { country: "serbia", city: "belgrade", slug: "bus-station", crumb: "バスターミナル" },
  /* ベオグラードのクリスマスマーケットで現金を使い切ろうとしたら、ケチが出た【2026年12月】（F-097。クリスマスマーケットのショートの行き先。制作 #1861。要塞と同じ型）。街の面はもう公開 */
  { country: "serbia", city: "belgrade", slug: "xmas-market", crumb: "クリスマスマーケット" },
  /* ベオグラードの聖サヴァ大聖堂に入ったら、壁から天井まで金ピカだった【2026年12月】（F-097。大聖堂のショートの行き先。制作 #1865。要塞と同じ型）。街の面はもう公開 */
  { country: "serbia", city: "belgrade", slug: "saint-sava", crumb: "聖サヴァ大聖堂" },
  /* スプリトでAIにステーキ屋を探してもらったら「幸せですわ」【2026年12月】（F-097。ステーキのショートの行き先。制作 #1863。要塞と同じ型）。街の面はもう公開 */
  { country: "croatia", city: "split", slug: "steak", crumb: "ステーキ" },
  /* バトゥミで野良猫に引っかかれて、病院でワクチンを5回打った【2025年10月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "georgia", city: "batumi", slug: "cat-scratch", crumb: "野良猫とワクチン" },
  /* バトゥミの海辺で深夜に職務質問されて、出てきたのはnanacoだった【2026年1月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "georgia", city: "batumi", slug: "police", crumb: "深夜の職務質問" },
  /* トビリシのホステルで、名前も知らないおじさんが晩ご飯をくれた【2026年3月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "georgia", city: "tbilisi", slug: "dinner", crumb: "おじさんの晩ご飯" },
  /* スプリトの魚市場でエビを買ってリゾットを作ったら、宿の猫に狙われ続けた【2026年12月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "croatia", city: "split", slug: "shrimp", crumb: "魚市場のエビと猫" },
  /* スプリトで靴の臭いに困って、ティーバッグを詰めてみた【2026年12月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "croatia", city: "split", slug: "shoes", crumb: "靴とティーバッグ" },
  /* スプリトの宮殿に行ったら、城じゃなくて人が暮らす街だった【2026年12月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "croatia", city: "split", slug: "palace", crumb: "ディオクレティアヌス宮殿" },
  /* スプリトのマリアンの丘に登って、海に沈む夕日を1時間待った【2026年12月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "croatia", city: "split", slug: "marjan", crumb: "マリアンの丘と夕日" },
  /* スプリトのお土産を探して旧市街の店を回ったら、ポーチが一つも買えなかった【2026年12月】（F-097。2026-12-17 の配信のショートの行き先。魚市場と同じ型）。街の面はもう公開 */
  { country: "croatia", city: "split", slug: "souvenir", crumb: "お土産とポーチ探し" },
  /* スプリトのクリスマスマーケットに行ったら、何も食べずに終わった【2026年12月】（F-097。2026-12-18 の配信のショートの行き先。お土産と同じ型）。街の面はもう公開 */
  { country: "croatia", city: "split", slug: "christmas", crumb: "クリスマスマーケット" },
  /* スプリトからドゥブロヴニクへバスで移動した【2026年12月】（F-097。2026-12-19 の配信のショートの行き先。お土産と同じ型）。街の面はもう公開 */
  { country: "croatia", city: "split", slug: "bus", crumb: "ドゥブロヴニク行きのバス" },
  /* シュコドラで玉ねぎを探して歩き回った【2026年12月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "albania", city: "shkoder", slug: "onion", crumb: "玉ねぎ探し" },
  /* シュコドラの宿で「20ユーロ」を出したら、セルビアのお札だった【2026年12月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "albania", city: "shkoder", slug: "banknote", crumb: "宿代と別の国のお札" },
  /* アルバニア・シュコドラのATMで手数料1200円【2026年12月】（F-097。2026-12-24 の配信のショートの行き先。玉ねぎと同じ型）。街の面はもう公開 */
  { country: "albania", city: "shkoder", slug: "atm", crumb: "ATMの手数料" },
  /* シュコドラのロザファ城へ歩いて行った【2026年12月】（F-097。2026-12-26 の配信のショートの行き先。シュコドラの ATM と同じ型）。街の面はもう公開 */
  { country: "albania", city: "shkoder", slug: "castle", crumb: "お城と閉館時間" },
  /* アルバニアからアテネまで18時間半のバスに乗った【2026年12月】（F-097。2026-12-27 と 12-28 の配信のショートの行き先。シュコドラの ATM と同じ型）。街の面はもう公開 */
  { country: "greece", city: "athens", slug: "bus-from-albania", crumb: "アルバニアからのバス" },
  /* アテネで、クリスマスの飾りだらけの通りを見つけた【2026年12月】（F-097。2026-12-28 の配信のショートの行き先。シュコドラの ATM と同じ型）。街の面はもう公開 */
  { country: "greece", city: "athens", slug: "christmas-street", crumb: "クリスマスの通り" },
  /* アテネの3ユーロのケバブを食べた【2026年12月】（F-097。2026-12-28 の配信のショートの行き先。シュコドラの ATM と同じ型）。街の面はもう公開 */
  { country: "greece", city: "athens", slug: "kebab", crumb: "3ユーロのケバブ" },
  /* アルバニア・シュコドラのスーパーで買い出し2500円【2026年12月】（F-097。2026-12-25 の配信のショートの行き先。ATMと同じ型）。街の面はもう公開 */
  { country: "albania", city: "shkoder", slug: "fried-chicken", crumb: "買い出しとフライドチキン" },
  /* ドゥブロヴニクで髭剃りのケースを探して、コルクのポーチを買った【2026年12月】（F-097。2026年第52週のショート の行き先。ステーキと同じ型）。街の面はもう公開 */
  { country: "croatia", city: "dubrovnik", slug: "pouch", crumb: "コルクのポーチ" },
  /* ドゥブロヴニクの高台から旧市街まで歩いた【2026年12月】（F-097。2026-12-20 の配信のショートの行き先。スプリトのバスと同じ型）。街の面はもう公開 */
  { country: "croatia", city: "dubrovnik", slug: "stairs", crumb: "旧市街までの階段" },
  /* ドゥブロヴニク旧市街の歩き方【2026年12月】（F-097。2026-12-20 の配信のショートの行き先。階段と同じ型）。街の面はもう公開 */
  { country: "croatia", city: "dubrovnik", slug: "old-town", crumb: "冬の旧市街と猫" },
  /* ドゥブロヴニクのゲーム・オブ・スローンズのロケ地を歩いた【2026年12月】（F-097。2026-12-20・21 の配信のショートの行き先。階段と同じ型）。街の面はもう公開 */
  { country: "croatia", city: "dubrovnik", slug: "game-of-thrones", crumb: "ドラマのロケ地" },
  /* ドゥブロヴニクからアルバニアへバスで向かった【2026年12月】（F-097。2026-12-22 の配信のショートの行き先。スプリトのバスと同じ型）。街の面はもう公開 */
  { country: "croatia", city: "dubrovnik", slug: "border-bus", crumb: "アルバニア行きのバス" },
  /* ブカレストで名物の揚げパンケーキ、パパナシを食べてきた【2026年12月】（F-097。パパナシのショートの行き先。制作 #1667。クスクスと同じ型）。街の面はもう公開 */
  { country: "romania", city: "bucharest", slug: "papanasi", crumb: "パパナシ" },
  /* ブカレストのクリスマスマーケットは入場無料で、遊園地みたいだった【2026年11月】（F-097。東ヨーロッパのクリスマスマーケットランキングのショートの行き先。制作 #1899。ベオグラードのクリスマスマーケットと同じ型）。街の面はもう公開 */
  { country: "romania", city: "bucharest", slug: "xmas-market", crumb: "クリスマスマーケット" },
  /* スコピエで野良猫に餌付けしてきた【2026年11月】（F-097。野良猫のショートの行き先。マトカ渓谷と同じ型）。街の面はもう公開 */
  { country: "north-macedonia", city: "skopje", slug: "stray-cats", crumb: "野良猫" },
  /* 北マケドニアのクッキーにハマった【2026年10月】（F-097。クッキーのショートの行き先。マトカ渓谷と同じ型）。街の面はもう公開 */
  { country: "north-macedonia", city: "skopje", slug: "cookie", crumb: "クッキー" },
  /* ティラナの中心を歩いて回ってきた（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "albania", city: "tirana", slug: "walk", crumb: "中心を歩いた日" },
  /* ティラナでスフラキとケバブを食べ比べてきた（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "albania", city: "tirana", slug: "sufllaqe", crumb: "スフラキ" },
  /* ティラナの大きなモスクに入ってきた（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "albania", city: "tirana", slug: "mosque", crumb: "大きなモスク" },
  /* ティラナの大衆食堂でミートボールのスープを食べてきた（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "albania", city: "tirana", slug: "gjelltore", crumb: "大衆食堂ジェルトレ" },
  /* ティラナ空港から市内へバスで出てきた（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "albania", city: "tirana", slug: "airport", crumb: "空港から市街へ" },
  /* ティラナのホステルで2回盗まれた（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "albania", city: "tirana", slug: "hostel", crumb: "ホステルの盗難" },
  /* ブルーモスクに入ってきた（#1228。マトカ渓谷と同じ型）。2026-12-05 に街の面と一緒に公開前の印を外した（運営が本番の390幅と確かめ表で見て） */
  { country: "turkey", city: "istanbul", slug: "blue", crumb: "ブルーモスク" },
  /* 新市街のガラタ塔まで歩いてきた（#1228。マトカ渓谷と同じ型）。2026-12-05 に街の面と一緒に公開前の印を外した（運営が本番の390幅と確かめ表で見て） */
  { country: "turkey", city: "istanbul", slug: "galata", crumb: "ガラタ塔" },
  /* フェリーでアジア側へ渡ってきた（#1228。マトカ渓谷と同じ型）。2026-12-05 に街の面と一緒に公開前の印を外した（運営が本番の390幅と確かめ表で見て） */
  { country: "turkey", city: "istanbul", slug: "ferry", crumb: "フェリーでアジア側へ" },
  /* イスタンブールで声をかけてきたおじさんについて行った（#1228。マトカ渓谷と同じ型）。2026-12-05 に街の面と一緒に公開前の印を外した（運営が本番の390幅と確かめ表で見て） */
  { country: "turkey", city: "istanbul", slug: "touts", crumb: "声をかけてきた人" },
  /* イスタンブールに着いた日（#1228。マトカ渓谷と同じ型）。2026-12-05 に街の面と一緒に公開前の印を外した（運営が本番の390幅と確かめ表で見て） */
  { country: "turkey", city: "istanbul", slug: "arrival", crumb: "着いた日" },
  /* セヴァン湖に行ってきた【2026年5月】（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "armenia", city: "yerevan", slug: "sevan", crumb: "セヴァン湖" },
  /* エレバンのバスの乗り方【2026年5月】（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "armenia", city: "yerevan", slug: "bus", crumb: "市バス" },
  /* エレバン湖まで歩いてきた【2026年5月】（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "armenia", city: "yerevan", slug: "lake", crumb: "エレバン湖" },
  /* カスケードの大階段を上ってきた【2026年4〜5月】（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "armenia", city: "yerevan", slug: "cascade", crumb: "カスケード" },
  /* ジェノサイド記念碑まで歩いてきた【2026年5月】（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "armenia", city: "yerevan", slug: "memorial", crumb: "ジェノサイド記念碑" },
  /* エレバンのパン屋でガタを食べてきた【2026年4〜5月】（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "armenia", city: "yerevan", slug: "bakery", crumb: "パン屋とガタ" },
  /* エレバンの市場を歩いてきた【2026年4〜5月】（#1228。マトカ渓谷と同じ型）。2026-11-23 に街の面と一緒に公開前の印を外した */
  { country: "armenia", city: "yerevan", slug: "market", crumb: "市場" },
  /* シワオアシスの塩湖に入ってきた【2025年5月】（#1534。マトカ渓谷と同じ型）。2026-12-05 に街の面と一緒に公開前の印を外した */
  { country: "egypt", city: "siwa", slug: "lake", crumb: "塩湖" },
  /* シワのオアシスで夕日を待った【2025年5月】（#1534。マトカ渓谷と同じ型）。2026-12-05 に街の面と一緒に公開前の印を外した */
  { country: "egypt", city: "siwa", slug: "sunset", crumb: "オアシスの夕日" },
  /* カイロ・ルクソールの記事（#1534。ガイドを書かず記事だけの街。入口の面は `content/cities.ts` の `entry`）。
     2026-12-05 に街の面と一緒に公開前の印を外した */
  { country: "egypt", city: "cairo", slug: "giza", crumb: "ギザのピラミッド" },
  { country: "egypt", city: "cairo", slug: "arrival", crumb: "着いた日と街の動き" },
  { country: "egypt", city: "cairo", slug: "food", crumb: "コシャリと屋台の寿司" },
  { country: "egypt", city: "luxor", slug: "arrival", crumb: "バスで着いた日" },
  { country: "egypt", city: "luxor", slug: "west-bank", crumb: "墓と葬祭殿" },
  /* キプロスの記事（#1537。ガイドを書かず記事だけの街。入口の面は `content/cities.ts` の `entry`）。公開前の印を付けておき、運営が出すときに外す */
  { country: "cyprus", city: "nicosia", slug: "old-town", crumb: "旧市街" },
  { country: "cyprus", city: "nicosia", slug: "first-week", crumb: "着いた週" },
  { country: "cyprus", city: "larnaca", slug: "after-egypt", crumb: "エジプトのあと" },
  { country: "cyprus", city: "larnaca", slug: "airport", crumb: "バスと空港" },
  /* フランスの記事（#1537。ガイドを書かず記事だけの街。入口の面は `content/cities.ts` の `entry`）。公開前の印を付けておき、運営が出すときに外す */
  { country: "france", city: "south-france", slug: "villages", crumb: "車で回った前半" },
  { country: "france", city: "south-france", slug: "baux-collioure", crumb: "車で回った後半" },
  { country: "france", city: "paris", slug: "arrival", crumb: "戻って歩いた日" },
  { country: "france", city: "paris", slug: "walk", crumb: "歩き尽くした日" },
  { country: "france", city: "paris", slug: "baguette", crumb: "バゲットとホステル" },
  { country: "france", city: "paris", slug: "seine-cruise", crumb: "夜のセーヌ川クルーズ" },
  { country: "france", city: "paris", slug: "first-week", crumb: "着いて1週間弱" },
  { country: "jordan", city: "dead-sea", slug: "beach", crumb: "ホテルのビーチ" },
  { country: "jordan", city: "amman", slug: "food", crumb: "食べ歩き" },
  { country: "jordan", city: "amman", slug: "walk", crumb: "街歩き" },
  { country: "jordan", city: "amman", slug: "citadel", crumb: "城塞とローマ劇場" },
  { country: "jordan", city: "amman", slug: "arrival", crumb: "着いた日" },
  /* ヨルダンの記事（#1537。ガイドを書かず記事だけの街。入口の面は `content/cities.ts` の `entry`）。公開前の印を付けておき、運営が出すときに外す */
  /* ペトラの入口のカードの絵は、公開日が同じ記事のうち名簿で先の1本の表紙（`content/travel/entry.ts`）。宝物殿の写真が軽く（国の面の最初の1画面が 810KB を超えた。#1605）、ペトラらしいので遺跡の記事を先に置く */
  { country: "jordan", city: "petra", slug: "ruins", crumb: "ペトラ遺跡" },
  { country: "jordan", city: "petra", slug: "town", crumb: "お菓子の食べ歩き" },
  { country: "jordan", city: "petra", slug: "dinner", crumb: "家でマンサフ" },
  /* バクーの記事（#1537。ガイドを書かず記事だけの街。入口の面は `content/cities.ts` の `entry`）。
     街の面が公開前なので、記事も印を付けておき、街と一緒に外す */
  { country: "azerbaijan", city: "baku", slug: "old-town", crumb: "旧市街とカスピ海沿い" },
  { country: "azerbaijan", city: "baku", slug: "food", crumb: "ケバブとピラフ" },
  { country: "azerbaijan", city: "baku", slug: "border-bus", crumb: "ジョージアへのバス" },
  /* イギリスの記事（#1535。ガイドを書かず記事だけの街。入口の面は `content/cities.ts` の `entry`）。公開前の印は 2026-12-10 に外した */
  { country: "uk", city: "birmingham", slug: "balti", crumb: "バルティカレー" },
  { country: "uk", city: "liverpool", slug: "dock", crumb: "港" },
  { country: "uk", city: "chester", slug: "walls", crumb: "城壁と時計台" },
  { country: "uk", city: "glasgow", slug: "walk", crumb: "雪の日と夜中の街歩き" },
  { country: "uk", city: "bath", slug: "roman-baths", crumb: "ローマン・バス" },
  { country: "uk", city: "bristol", slug: "walk", crumb: "マーケットと港" },
  /* ロンドンの記事（街の面 `/travel/uk/london` から窓の「続きを読む」で繋ぐ）。公開前の印は 2026-12-11 に外した */
  { country: "uk", city: "london", slug: "guard", crumb: "衛兵交代式" },
  /* ベルギーの記事（#1537。ガイドを書かず記事だけの街。入口の面は `content/cities.ts` の `entry`）。公開前の印を付けておき、運営が出すときに外す */
  /* ブリュッセルの記事（#1537。2024-11 のヨーロッパ周遊1回目。入口の面は `content/cities.ts` の `entry`）。公開前の印を付けておき、運営が出すときに外す */
  { country: "belgium", city: "brussels", slug: "choco-moules", crumb: "チョコとムール貝" },
  { country: "belgium", city: "brussels", slug: "saturday", crumb: "土曜日の街歩き" },
  { country: "belgium", city: "liege", slug: "waffle", crumb: "ワッフルの食べ比べ" },
  { country: "belgium", city: "liege", slug: "walk", crumb: "階段と旧市街" },
  { country: "belgium", city: "liege", slug: "outdoors", crumb: "公園と川べり" },
  /* ベルリンの記事（#1537。ガイドを書かず記事だけの街。入口の面は `content/cities.ts` の `entry`）。公開前の印を付けておき、運営が出すときに外す */
  { country: "germany", city: "berlin", slug: "arrival", crumb: "着いた日とホステル" },
  { country: "germany", city: "berlin", slug: "wall", crumb: "ベルリンの壁" },
  { country: "germany", city: "berlin", slug: "sweets", crumb: "ケーキとチョコ" },
  /* ケルンの記事（#1537。ガイドを書かず記事だけの街。入口の面は `content/cities.ts` の `entry`）。公開前の印を付けておき、運営が出すときに外す */
  { country: "germany", city: "cologne", slug: "arrival", crumb: "着いた日" },
  { country: "germany", city: "cologne", slug: "cathedral", crumb: "ケルン大聖堂" },
  { country: "germany", city: "cologne", slug: "airport", crumb: "空港と出国" },
  /* ジョージアの記事だけの4街（#1536。ガイドを書かず記事だけ。入口の面は `content/cities.ts` の `entry`）。公開前の印を付けておき、街と一緒に外す */
  { country: "georgia", city: "kutaisi", slug: "cheese-bread", crumb: "チーズパン探し" },
  { country: "georgia", city: "kutaisi", slug: "walk", crumb: "街歩きとバス" },
  { country: "georgia", city: "borjomi", slug: "arrival", crumb: "着いた日とホステル" },
  { country: "georgia", city: "borjomi", slug: "falls-hike", crumb: "滝と温水プール" },
  { country: "georgia", city: "borjomi", slug: "quiet-town", crumb: "外国人のいない街の暮らし" },
  { country: "georgia", city: "zugdidi", slug: "walk", crumb: "市場と宮殿の庭" },
  { country: "georgia", city: "zugdidi", slug: "eat-drink", crumb: "ワインとピザ" },
  { country: "georgia", city: "mestia", slug: "first-days", crumb: "乗り合い車と石の塔" },
  /* トビリシの記事（街の面は公開済み。#1536） */
  { country: "georgia", city: "tbilisi", slug: "ropeway", crumb: "ロープウェイで上まで" },
  { country: "georgia", city: "tbilisi", slug: "botanical", crumb: "国立植物園" },
  { country: "georgia", city: "tbilisi", slug: "hill", crumb: "山頂の遊園地と夜景" },
  /* トビリシの日本食スーパーの値段【2026年9月】（F-097。2026-09-01 の配信のショートの行き先。シュコドラのATMと同じ型） */
  { country: "georgia", city: "tbilisi", slug: "japanese-food", crumb: "日本食スーパーの値段" },
  /* バトゥミの行った記事（#1536） */
  { country: "georgia", city: "batumi", slug: "sunset", crumb: "黒海の夕日" },
  { country: "georgia", city: "batumi", slug: "night", crumb: "夜の広場と噴水" },
  /* カズベキの記事（#1228。マトカ渓谷と同じ型。街の面は公開済み。企画「カズベキ遠征」の伝説の面と重ならない2本。公開済み） */
  { country: "georgia", city: "kazbegi", slug: "bus", crumb: "雨のバス停" },
  { country: "georgia", city: "kazbegi", slug: "valley", crumb: "谷までの道" },
];

/* 街の面が無い記事を立てない（`travelCity` が止める）。パンくずの1つ上が行き止まりになる */
export const TRAVEL_ARTICLES: TravelArticle[] = ARTICLES.map((a) => ({
  ...a,
  href: `${travelCity(a.country, a.city).href}/${a.slug}`,
}));

/** 名簿に在るはずの記事。無ければ書き出しを止める */
export function travelArticle(country: string, city: string, slug: string): TravelArticle {
  const a = TRAVEL_ARTICLES.find((x) => x.country === country && x.city === city && x.slug === slug);
  if (!a) throw new Error(`content/travel.ts: ${country}/${city}/${slug} が記事の名簿（TRAVEL_ARTICLES）に無い`);
  return a;
}

/** 出してよい記事。**公開前の印が付いた記事は入らない** */
export const publicArticles = (country?: string) =>
  TRAVEL_ARTICLES.filter((a) => !a.draft && (!country || a.country === country));

/** 記事のパンくず。島 › 歩いた国 › <国> › <街> › <記事> */
export function travelArticleCrumbs(country: string, city: string, slug: string) {
  return crumbsOf(travelArticle(country, city, slug).href);
}

/**
 * 記事の、貼られたときの顔と居場所。**`robots` は公開前の印から決める**（街の `travelCityShare` と同じ）。
 * 面が `robots` を字で渡していたら、印と合っているかだけを見る（食い違ったら書き出しを止める）
 */
export function travelArticleShare(
  country: string,
  city: string,
  slug: string,
  o: { title: string; description: string; robots?: { index: false; follow: boolean } },
): Metadata {
  /* 国の面を持たない国（`CITY_ONLY`。クロアチア）の記事もあるので、絵は街の上の国から引く（国の面が在ればその札） */
  const { card } = cityCountry(country);
  const a = travelArticle(country, city, slug);
  if (o.robots && !a.draft) {
    throw new Error(`content/travel.ts: ${a.href} は公開前の印が無いのに、面が robots（index: false）を渡している`);
  }
  const robots = a.draft ? (o.robots ?? { index: false as const, follow: true }) : undefined;
  return share({ key: card, title: o.title, description: o.description, path: a.href, ...(robots ? { robots } : {}) });
}

/**
 * 記事の名札の絵（`Article.image`）。表紙の写真が在ればそれ、無ければ**貼られたときの顔と同じ1枚**
 * （`travelArticleShare` と同じ国の札）。空港・宿・物価のような写真の無い記事でも、名札から絵が欠けない（2026-12-08）
 */
export function travelArticleImage(country: string, cover: { src: string } | null | undefined): string {
  return cover?.src ?? cardImage(cityCountry(country).card);
}
