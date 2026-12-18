/**
 * **街の名簿。街の名前と slug を書くのは、ここ1か所**（`docs/spec/model.md` M-6・M-15・M-20）。
 *
 * 載るのは、面（街のガイド `/travel/<国>/<街>`）を持つ街。道と公開前の印の扱いは `content/travel.ts` の
 * `TravelCity` の注。
 *
 * ## なぜ `travel.ts` から分けたか
 *
 * 滞在の表（`content/stays.ts`）が、行った街を**この名簿の slug で**指すため（#1357）。
 * 前は国の面の「行った街」が、滞在の街の名前とガイドの名前が**同じ字かどうか**で結んでいて（M-6 が禁じる結びかた）、
 * 片方の表記を変えた日にカードが黙って外れる形だった。`travel.ts` は国の表を読むので、滞在の表がそこを読むと
 * 輪になる。だから、何も読まないこの1枚に名簿だけを置く。
 *
 * ## 街を足すとき
 *
 * 1. ここに1行（`country` は国の slug、`slug` は道に入る名前、`name` は面の h1 と同じ字）
 * 2. 滞在の表（`content/stays.ts`）の、その街に居た行の `cities` に、**名前ではなく slug** を書く
 *    （名前のまま残すと、読み込んだときに書き出しが止まる。`stays.ts` の下の確かめ）
 * 3. 面（`app/travel/<国>/<街>/page.tsx`）
 *
 * 毎晩の焼き直し（Python）は、滞在の表の slug をこの名簿で名前に開いてから読む（`python/ts_read.py` の `read_stays`）。
 * 配信の欄（`content/cityStreams.ts`）の名前は変わらない。
 */
export type CityRow = {
  /** 国の slug */
  country: string;
  slug: string;
  /** 面の名前（パンくずの最後・h1 と同じ字） */
  name: string;
  /** 公開前（`content/travel.ts` の `TravelCity` の注） */
  draft?: true;
  /**
   * **入口の面**（ガイドを書かず、記事だけの街。B の街。`docs/adr/0045-city-entry-page.md`）。
   * 面は `components/travel/CityEntry.tsx` の3行の `page.tsx`。中身は持たず、記事・滞在の表から引く。
   * 足すときは `draft: true` も付け、**公開の記事が1本以上になってから**印を外す
   * （見張り `site/selftest/cityentry_selftest.mjs`）。ガイドを書いたら `entry` を外す（道は同じ）
   */
  entry?: true;
};

export const CITIES: CityRow[] = [
  /* あやとが読んで OK（2026-11-19「いい感じ。結構綺麗」）。公開前の印を外した */
  { country: "north-macedonia", slug: "skopje", name: "スコピエ" },
  { country: "bulgaria", slug: "sofia", name: "ソフィア" },
  /* あやとは 2026-11-21 に着いた（`content/countries.ts` の `AHEAD_COUNTRIES`）。国の面は着いた日に建てた（`GUIDE_ONLY`）。
     あやと 2026-11-20「割といい感じ」「どんどん公開していいよ。あなたの裁量の範囲内」で公開前の印を外した */
  { country: "romania", slug: "bucharest", name: "ブカレスト" },
  /* ティミショアラ。ガイドを書かない街（入口の面。ADR 0045）。乗り換えの朝の記事（制作 #1668 のショートの行き先）が公開で出るので、下書きの印は付けない */
  { country: "romania", slug: "timisoara", name: "ティミショアラ", entry: true },
  /* 行く前の街（移る日は未定）。国の面はまだ無い（`CITY_ONLY`）。
     2026-11-23 に、運営が本番の390幅・型の数・見張りを見て公開前の印を外した */
  { country: "serbia", slug: "belgrade", name: "ベオグラード" },
  /* 行った街（2026-09-28〜10-11）。2026-11-23 に、運営が本番の390幅・型の数・記事を見て公開前の印を外した */
  { country: "albania", slug: "tirana", name: "ティラナ" },
  /* 行った街（2025-03-30〜04-13）。過ぎた国なので付箋と島の板は無い。2026-12-05 に運営が本番の390幅と確かめ表（`.claude/skills/city-guide/review.md`）で見て公開前の印を外した */
  { country: "turkey", slug: "istanbul", name: "イスタンブール" },
  /* 過ぎた国の街（2025-01-03〜03-03）。付箋と島の板は無い。2026-12-10 に運営が本番の390幅と確かめ表（`.claude/skills/city-guide/review.md`）で見て公開前の印を外した */
  { country: "uk", slug: "london", name: "ロンドン" },
  /* 行った街（2026-04-19〜04-28・05-10〜05-23）。運営が本番の390幅と確かめ表（`.claude/skills/city-guide/review.md`）で見て、2026-11-23 に公開前の印を外した */
  { country: "armenia", slug: "yerevan", name: "エレバン" },
  /* 行った街（2025-05-09〜05-14）。運営が本番の390幅と確かめ表（`.claude/skills/city-guide/review.md`）で見て公開した（2026-12-05 に公開前の印を外した） */
  { country: "egypt", slug: "siwa", name: "シワ・オアシス" },
  /* 行く前の街（移る日は未定）。国の面はまだ無い（`travel.ts` の `CITY_ONLY`）。2026-12-05 に公開前の印を外した（運営が本番の390幅・型の数・見張りを見て） */
  { country: "croatia", slug: "dubrovnik", name: "ドゥブロヴニク" },
  /* 行く前の街（2026-12-28〜2027-01-13 に滞在。#1651）。国の面はまだ無い（`travel.ts` の `CITY_ONLY`）。公開前の印は公開の枝で外す（運営が確かめてから出す） */
  { country: "greece", slug: "athens", name: "アテネ", draft: true },
  /* 行く前の街（2026-12-12〜12-19 に滞在。#1618）。国の面はまだ無い（`travel.ts` の `CITY_ONLY`）。公開前の印は公開の枝で外した（運営が確かめてから出す） */
  { country: "croatia", slug: "split", name: "スプリト" },
  /* 行く前の街（2026-12-22〜12-27 に滞在。#1651）。アルバニアの2回目の滞在。国の面（ティラナ）は在る。小さな町（人口61,633人。ADR 0046）。
     公開前の印は公開の枝で外す（運営が確かめてから出す） */
  { country: "albania", slug: "shkoder", name: "シュコドラ", draft: true },
  /* 行った街（2025-08・2026-08 に滞在）。小さな町（人口1,326人。ADR 0046）。公開前の印は公開の枝で外す（運営が確かめてから出す。#1536） */
  { country: "georgia", slug: "kazbegi", name: "カズベキ" },
  /* 行く前の街として材料を組んだ首都（2026年に滞在。「行った」の箱は行った担当が足す）。公開前の印は公開の枝で外す（運営が確かめてから出す。#1536） */
  { country: "georgia", slug: "tbilisi", name: "トビリシ" },
  /* 行った街（2025-09〜2026-02 に長く滞在）。人口24万人あまりの港町。公開前の印は公開の枝で外す（運営が確かめてから出す。#1536） */
  { country: "georgia", slug: "batumi", name: "バトゥミ" },
  /* 行った街（2025-08〜09 に滞在）。ガイドは書かず記事だけ（入口の面。#1536・ADR 0045）。公開前の印は公開の枝で外す（運営が確かめてから出す） */
  { country: "georgia", slug: "kutaisi", name: "クタイシ", entry: true },
  { country: "georgia", slug: "borjomi", name: "ボルジョミ", entry: true },
  { country: "georgia", slug: "zugdidi", name: "ズグディディ", entry: true },
  { country: "georgia", slug: "mestia", name: "メスティア", entry: true },
  /* 行った街（2025-04-24〜05-21 のうちカイロ・ルクソール）。ガイドは書かず記事だけ（入口の面。#1534・ADR 0045）。
     2026-12-05 に公開前の印を外した（運営が本番の390幅・記事を見て） */
  { country: "egypt", slug: "cairo", name: "カイロ", entry: true },
  { country: "egypt", slug: "luxor", name: "ルクソール", entry: true },
  /* 行った街（2025-04-14〜04-23・05-22〜05-26 のうちニコシア・ラルナカ）。ガイドは書かず記事だけ（入口の面。#1537・ADR 0045）。
     パフォスは記事に届く厚さが無く、街の面を作らない。公開前の印を付けておき、運営が出すときに外す */
  { country: "cyprus", slug: "nicosia", name: "ニコシア", entry: true },
  { country: "cyprus", slug: "larnaca", name: "ラルナカ", entry: true },
  /* 行った街（2025-05-27〜06-25）のうちペトラ。ガイドは書かず記事だけ（入口の面。#1537・ADR 0045）。公開前の印を付けておき、運営が出すときに外す */
  /* 行った街（2025-03-04〜03-19 のうち南フランスとパリ）。ガイドは書かず記事だけ（入口の面。#1537・ADR 0045）。
     ルーアンとモン・サン・ミシェルは記事に届く厚さが無く、街の面を作らない。南フランスは街ごとでは800字に届かず、ニースからコリウールまでを1つにまとめた。2026-12-10 に公開した */
  { country: "france", slug: "south-france", name: "南フランス", entry: true },
  { country: "france", slug: "paris", name: "パリ", entry: true },
  { country: "jordan", slug: "amman", name: "アンマン", entry: true },
  { country: "jordan", slug: "petra", name: "ペトラ", entry: true },
  { country: "jordan", slug: "dead-sea", name: "死海", entry: true },
  /* 行った街（2025-06-29〜07-18 のうちバクー）。ガイドは書かず記事だけ（入口の面。#1537・ADR 0045）。
     公開の記事が1本以上になってから、運営が本番を見て印を外す */
  { country: "azerbaijan", slug: "baku", name: "バクー", entry: true },
  /* 行った街（2025-01-03〜03-03 のうちグラスゴー・リバプール・チェスター・バーミンガム・バース・ブリストル）。ガイドは書かず記事だけ（入口の面。#1535・ADR 0045）。
     公開前の印は 2026-12-10 に外した（運営が本番を見て） */
  { country: "uk", slug: "birmingham", name: "バーミンガム", entry: true },
  { country: "uk", slug: "liverpool", name: "リバプール", entry: true },
  { country: "uk", slug: "chester", name: "チェスター", entry: true },
  { country: "uk", slug: "glasgow", name: "グラスゴー", entry: true },
  { country: "uk", slug: "bath", name: "バース", entry: true },
  { country: "uk", slug: "bristol", name: "ブリストル", entry: true },
  /* 行った街（2025-03-21〜03-27）。ガイドは書かず記事だけ（入口の面。#1537・ADR 0045）。公開前の印を付けておき、運営が出すときに外す */
  /* 行った街（2024-11-13〜11-18。ヨーロッパ周遊の1回目）。ガイドは書かず記事だけ（入口の面。#1537・ADR 0045）。公開前の印を付けておき、運営が出すときに外す */
  { country: "belgium", slug: "brussels", name: "ブリュッセル", entry: true },
  { country: "belgium", slug: "liege", name: "リエージュ", entry: true },
  /* 行った街（2025-03-28〜03-30 のうちケルン）。ガイドは書かず記事だけ（入口の面。#1537・ADR 0045）。
     2026-12-10 に公開した（#1615）。ベルリン（2024-12）は別の行 */
  { country: "germany", slug: "cologne", name: "ケルン", entry: true },
  /* 行った街（2024-12-10〜12-25 のうちベルリン）。ガイドは書かず記事だけ（入口の面。#1537・ADR 0045）。2026-12-10 に公開した */
  { country: "germany", slug: "berlin", name: "ベルリン", entry: true },
];

/** 名簿の街。無ければ `undefined` */
export const cityRow = (country: string, slug: string) => CITIES.find((c) => c.country === country && c.slug === slug);
