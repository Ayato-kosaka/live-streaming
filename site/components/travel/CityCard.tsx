import Link from "next/link";

import Icon from "@/components/ui/Icon";
import { guidebookOf } from "@/content/guidebook";
import { guideCardLabel } from "@/content/guidebook/heading";
import type { Guidebook } from "@/content/guidebook/types";
import type { TravelCity } from "@/content/travel";
import { entryOf } from "@/content/travel/entry";
import CROPS from "@/content/travel/cardCrops.json";

import "./cities.css";

/**
 * 街のガイドへのカード1枚。国の面の「行った街」で、ガイドを持つ街だけがこの形になる
 * （ガイドの無い街は、その街からの配信を畳んだ行。`app/travel/record.tsx`）。
 *
 * **公開前の印（`draft`）が付いた街は、呼ぶ側で渡さない**（`content/travel.ts` の `publicCities`）。
 * 印を外した日に、国の面の行がひとりでにこのカードへ替わる。
 *
 * ## `/travel` には置かない
 *
 * 前は `/travel` にも「街のガイド」の節があって、ソフィアが国の一覧の中に混ざっていた。
 * 国の一覧に街を並べると粒度が揃わない（あやと 2026-11-18）。街へは 国 → 行った街 → ガイド、の1本で入る。
 *
 * ## 押すところの字は、その面に在るものの名前
 *
 * 押す先に何が在るか（観光ガイド・見どころマップ）を言うと、読む人には押した先が分かり、
 * 検索の読み手にはリンクの字が面の中身の名前になる（#1262 の3手の3）。字は街の面の題と同じ所から引く
 * （`content/guidebook/heading.ts`。前は「やりたいこと8選と見どころマップ」で、面の題を「観光ガイド」に
 * 直した日に、ここだけ古い字が残った。#1228・`docs/island-misses.md` #333）。
 */
/**
 * カードの絵は 16:9 の枠に `object-fit: cover` で出る（`cities.css`）。縦長・3:2 の絵を丸ごと運ぶと、
 * 枠の外に見えない所まで運ぶ（ルクソールの道は 960×1280）。**枠と同じ 16:9 に切った版**があれば、そちらを出す。
 * 切る位置は CSS と同じ（`python/card_crop.py`。表は `cardCrops.json`）。載っていない絵は元のまま。
 */
type CardArt = { src: string; srcSet?: string; w?: number; h?: number };
function cardArt(src: string, srcSet: string | undefined, w?: number, h?: number): CardArt & { cut: boolean } {
  const c = (CROPS as Record<string, { src: string; small: string }>)[src];
  if (!c) return { src, srcSet, w, h, cut: false };
  return { src: c.src, srcSet: `${c.small} 480w, ${c.src} 960w`, w: 960, h: 540, cut: true };
}

export default function CityCard({ city }: { city: TravelCity }) {
  if (city.entry) return <EntryCard city={city} />;
  /* 街の中身はガイドブック（`content/guidebook/`）。**名簿に在るのに中身が無い街は書き出しを止める** */
  const g = guidebookOf(city.country, city.slug);
  if (!g) throw new Error(`components/travel/CityCard.tsx: ${city.country}/${city.slug} の中身が content/guidebook/ に無い`);
  const art = cardArt(g.cover.src, g.cover.small ? `${g.cover.small} 480w, ${g.cover.src} 960w` : undefined, g.cover.w, g.cover.h);
  return (
    <Link href={city.href} prefetch={false} className="tg-city">
      <span className="tg-city-ph">
        <img
          src={art.src}
          srcSet={art.srcSet}
          sizes="(min-width: 720px) 420px, 92vw"
          width={art.w}
          height={art.h}
          alt={g.cover.alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
        />
      </span>
      <span className="tg-city-b">
        <b>{city.name}</b>
        <span>{g.lead}</span>
        <em>
          {holds(g)}
          <Icon name="right" size={14} />
        </em>
      </span>
    </Link>
  );
}

/** 押す先に在るもの（「観光ガイド・見どころマップ」）。字は街の面の h1 と同じ所（`guideCardLabel`） */
function holds(g: Guidebook) {
  return guideCardLabel(g);
}

/** 入口の面（ガイドを書かない街）へのカード。絵は記事の表紙、字は記事の題（`content/travel/entry.ts`。写さない） */
function EntryCard({ city }: { city: TravelCity }) {
  const e = entryOf(city.country, city.slug);
  const art = e.cover ? cardArt(e.cover.src, e.cover.srcSet, e.cover.w, e.cover.h) : null;
  return (
    <Link href={city.href} prefetch={false} className="tg-city">
      {e.cover && art && (
        <span className="tg-city-ph">
          <img
            src={art.src}
            srcSet={art.srcSet}
            sizes="(min-width: 720px) 420px, 92vw"
            width={art.w}
            height={art.h}
            alt={e.cover.alt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            style={!art.cut && e.cover.pos ? { objectPosition: e.cover.pos } : undefined}
          />
        </span>
      )}
      <span className="tg-city-b">
        <b>{city.name}</b>
        <span>{e.articles[0]?.note}</span>
        <em>
          {e.articles.length}本の記事
          <Icon name="right" size={14} />
        </em>
      </span>
    </Link>
  );
}
