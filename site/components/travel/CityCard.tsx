import Link from "next/link";

import Icon from "@/components/ui/Icon";
import { guidebookOf } from "@/content/guidebook";
import { guideCardLabel } from "@/content/guidebook/heading";
import type { Guidebook } from "@/content/guidebook/types";
import type { TravelCity } from "@/content/travel";
import { entryOf } from "@/content/travel/entry";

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
export default function CityCard({ city }: { city: TravelCity }) {
  if (city.entry) return <EntryCard city={city} />;
  /* 街の中身はガイドブック（`content/guidebook/`）。**名簿に在るのに中身が無い街は書き出しを止める** */
  const g = guidebookOf(city.country, city.slug);
  if (!g) throw new Error(`components/travel/CityCard.tsx: ${city.country}/${city.slug} の中身が content/guidebook/ に無い`);
  return (
    <Link href={city.href} prefetch={false} className="tg-city">
      <span className="tg-city-ph">
        <img
          src={g.cover.src}
          srcSet={g.cover.small ? `${g.cover.small} 480w, ${g.cover.src} 960w` : undefined}
          sizes="(min-width: 720px) 420px, 92vw"
          width={g.cover.w}
          height={g.cover.h}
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
  return (
    <Link href={city.href} prefetch={false} className="tg-city">
      {e.cover && (
        <span className="tg-city-ph">
          <img
            src={e.cover.src}
            srcSet={e.cover.srcSet}
            sizes="(min-width: 720px) 420px, 92vw"
            width={e.cover.w}
            height={e.cover.h}
            alt={e.cover.alt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            style={e.cover.pos ? { objectPosition: e.cover.pos } : undefined}
          />
        </span>
      )}
      <span className="tg-city-b">
        <b>{city.name}</b>
        <span>{e.articles.slice(0, 3).map((a) => a.title).join("・")}</span>
        <em>
          {e.articles.length}本の記事
          <Icon name="right" size={14} />
        </em>
      </span>
    </Link>
  );
}
