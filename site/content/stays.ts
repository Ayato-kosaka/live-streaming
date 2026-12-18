/**
 * 滞在の表。**いつ、どの国・街に居たか（予定を含む）を、手で書くのはここだけ**
 * （`docs/spec/model.md` の M-20。#1275）。
 *
 * 前は同じ事実を5か所に手で書いていた——`content/countries.ts` の `COUNTRIES[].stays` と
 * `AHEAD_COUNTRIES`、`content/chapters.ts` の章の `countries`、`components/isle/spec.ts` の
 * `GUIDES` と `ENTERED`。国を1つ越えるたびに最低3か所・ふつう5〜6か所を直していて（#664）、
 * 片方だけ直った日に面の上と下で国が食い違った。いまはどれもこの表から引く:
 *
 * | 引く側 | 引きかた |
 * | --- | --- |
 * | `COUNTRIES[].stays` | 国の記録（`countries.ts`）を持つ国の行 |
 * | `AHEAD_COUNTRIES` | まだ記録を持たない国の行（`name` を持つ行） |
 * | 章の `countries` | 期間が章と重なる行のうち、記録を持つ国（`content/stayChapters.ts` の `chapterCountrySlugs`） |
 * | 案内の出し分け（`GUIDES`） | `guides` を持つ行（`spec.ts` の `guidesOf`） |
 * | 国に入った日（`ENTERED`） | 行ぜんぶ |
 * | 毎晩の焼き直し | `python/stays.py`（`python/ts_read.py` の `read_stays` で読む） |
 *
 * ## 国を移った日に直すのは、この表だけ
 *
 * いまの行の `to` に出た日を入れ、つぎの国の行を足す。**ほかのファイルは触らない。**
 * 歩き終わった国に記録（見どころ・ひとことの紹介・`order`）を書くときは、`countries.ts` に
 * 国を足して、その国の行から `name` を消す（名前の持ち主が国の記録に移る）。
 * どちらかだけだと書き出しが止まる（`countries.ts` の頭の確かめ）。
 *
 * ## 行の決まり
 *
 * - **着いた順に並べる。** 読む側は並べ替えるが、人が読むのはこの順
 * - `from` は着いた日。**配信で確かめた日**（予定の日ではない）。先の日付も書ける（これから着く予定）
 * - `to` は出た日。**決まっていなければ空**（M-22。見立てで書かない）。空の行が「いまここ」で、
 *   多くて1つ（M-13）
 * - **境目の日は入った国が取る。** 国を移る日は、前の行の `to` とつぎの行の `from` が同じ日になってよい
 *   （朝は前の国、晩はつぎの国）。配信の振り分けは、つぎの国の `from` の前日で前の行を閉じる
 *   （`python/stays.py` の頭。`components/isle/spec.ts` の `staysOf` も同じ切りかた）
 * - `cities` は行った街。**まだ分からなければ空**（推測で埋めない）。空のあいだ、毎晩の焼き直しは
 *   国の名前を1つ置く（`python/stays.py` の `chapter_stays()`）。**街を入れると `cityStreams.ts` の
 *   欄の名前が変わる**（国の名前 → 街の名前）ので、入れる日に台本（`python/data/guide/<国>/…json`）の
 *   `streams.city` も揃える（`python/guidebook_bake.py` の注）
 * - `name` は**国の記録をまだ持たない国だけ**が持つ（名前の持ち主は国の記録。書き写さない）
 * - `guides` はその国の案内の面（街ごとに1本）。**面の在る街だけ**に書く（押した先が無い札を建てない）。
 *   **滞在は国ごと**（M-13）なので、1つの国で街を移るときは、行を割らず案内を足す。各案内の `from` は
 *   その滞在の中で、その案内に替わる日（無ければ滞在の `from`）。並びは `from` の順。
 *   出すのは、その滞在の期間を案内の `from` で切ったあいだだけ（`components/isle/spec.ts` の `guidesOf`）。
 *   **下書きの街（`content/cities.ts` の `draft`）の案内は、読み込んだときに落とす**（M-33。下の「開く」）
 *
 * ## 行どうしは重ねない
 *
 * 滞在は互いに重ならず、どれも本線の旅ちょうど1つの期間に収まる（M-12）。外れていれば
 * `content/stayChapters.ts` の `tripProblems` が書き出しを止める。**国でないものの行を作らない**（M-17）——
 * 前はイラン国境が国の行として居て、アルメニアの行と 04-29〜05-08 が重なり、同じ配信6本が両方の国に
 * 数えられていた（#1355）。国境まで歩いた区間は、アルメニアの中の地点（`cities` のメグリ）で、
 * 歩いたこと自体は枝の旅「イランまで歩く」（`content/chapters.ts`）が持つ。
 */

import type { IconName } from "@/components/ui/icons";
import { CITIES } from "./cities";
import { hrefOf } from "./kinds";

/** その国の案内の面。表紙の「この国の歩きかた」と島の札に出る */
export type StayGuide = {
  /** 札の字（「ブルガリア・ソフィア」） */
  name: string;
  /**
   * その滞在の中で、この案内に替わる日（`YYYY-MM-DD`）。**無ければ滞在の `from`**。
   * 前の案内は、この日の前日までを受け持つ（`components/isle/spec.ts` の `guidesOf`）
   */
  from?: string;
  /**
   * 行き先が街の面なら、その街（`content/cities.ts` の slug）。**無ければ国の面**。
   * 道（`href`）は表に書かない（M-6）——下の `openKeys` が、この鍵から組む
   */
  city?: string;
  /** 行き先の面。**表に書かない**（読み込んだときに `city` と国から組む。表の行の型 `StayRow` は持たない） */
  href: string;
  /** 島の下の紙に出る1行。**時制も数も書かない**（`docs/island-standards.md` 16章） */
  lead: string;
  /** 行き先の面が頭に出している印と同じ絵（その面の `PageHead`） */
  icon: IconName;
};

/** 行った街1つ。`city` は街の名簿の slug（名簿に載っている街だけ） */
export type Town = { name: string; city?: string };

export type Stay = {
  /** 国（slug）。国の記録（`content/countries.ts`）があれば、その `slug` */
  country: string;
  /** 国の名前。**国の記録をまだ持たない国だけ**（持つ国は記録の `name` が持ち主） */
  name?: string;
  /**
   * 行った街。分からなければ空。
   *
   * **街の名簿（`content/cities.ts`）に載っている街は、名前ではなく slug で書く**（M-6。#1357）。
   * 名簿に無い街（ガイドを書いていない街）は名前のまま。読み込んだときに、slug は名簿の名前に開く
   * （下の `openKeys`）ので、読む側にはどちらも名前で届く。どの街が名簿のどの街かは `towns` の `city`
   */
  cities: string[];
  /** 行った街を、名簿の鍵つきで（読み込んだときに組む。表に書かない） */
  towns?: Town[];
  /** 着いた日（`YYYY-MM-DD`、旅の土地の暦） */
  from: string;
  /** 出た日。**空＝いまここ**（決まっていない日を見立てで書かない） */
  to: string;
  /** ひとこと。表紙の「これから」などに出す1行（W2 から使う） */
  note?: string;
  /** その国の案内の面。**街ごとに1本**、`from` の順（滞在は国ごと。1つの国で街を移っても行は割らない） */
  guides?: StayGuide[];
};

/** 表に人が書く行の形。道（`guides[].href`）と鍵つきの街（`towns`）は持たない——読み込んだときに組む */
type StayRow = Omit<Stay, "guides" | "towns"> & { guides?: Omit<StayGuide, "href">[] };

export const STAYS: Stay[] = [
  // ヨーロッパ周遊
  { country: "france", cities: ["paris"], from: "2024-10-28", to: "2024-11-07" },
  { country: "netherlands", cities: ["アムステルダム"], from: "2024-11-07", to: "2024-11-12" },
  { country: "belgium", cities: ["brussels"], from: "2024-11-13", to: "2024-11-18" },
  { country: "hungary", cities: ["ブダペスト"], from: "2024-11-19", to: "2024-11-24" },
  { country: "austria", cities: ["ウィーン"], from: "2024-11-26", to: "2024-12-02" },
  { country: "slovakia", cities: ["ブラチスラバ"], from: "2024-12-02", to: "2024-12-03" },
  { country: "czech", cities: ["プラハ"], from: "2024-12-03", to: "2024-12-10" },
  { country: "germany", cities: ["berlin"], from: "2024-12-10", to: "2024-12-25" },
  {
    country: "uk",
    cities: ["london", "エディンバラ", "glasgow", "liverpool", "chester", "birmingham", "bath", "bristol"],
    from: "2025-01-03",
    to: "2025-03-03",
  },
  { country: "france", cities: ["ルーアン", "モン・サン・ミシェル", "south-france", "paris"], from: "2025-03-04", to: "2025-03-19" },
  { country: "belgium", cities: ["liege"], from: "2025-03-21", to: "2025-03-27" },
  { country: "germany", cities: ["cologne"], from: "2025-03-28", to: "2025-03-30" },
  // 中東周遊
  { country: "turkey", cities: ["istanbul"], from: "2025-03-30", to: "2025-04-13" },
  { country: "cyprus", cities: ["nicosia", "larnaca"], from: "2025-04-14", to: "2025-04-23" },
  { country: "egypt", cities: ["cairo", "luxor", "アスワン", "アブ・シンベル", "siwa"], from: "2025-04-24", to: "2025-05-21" },
  { country: "cyprus", cities: ["larnaca", "パフォス"], from: "2025-05-22", to: "2025-05-26" },
  { country: "jordan", cities: ["amman", "petra", "dead-sea"], from: "2025-05-27", to: "2025-06-25" },
  { country: "uae", cities: ["アブダビ"], from: "2025-06-26", to: "2025-06-28" },
  // コーカサス周遊
  { country: "azerbaijan", cities: ["baku"], from: "2025-06-29", to: "2025-07-18" },
  {
    country: "georgia",
    cities: ["tbilisi", "kutaisi", "zugdidi", "mestia", "kazbegi", "borjomi", "batumi"],
    from: "2025-07-19",
    to: "2026-04-18",
    guides: [
      {
        name: "ジョージア・バトゥミ",
        city: "batumi",
        /* 頭はバトゥミの面の表紙と同じキャッチ（`content/guidebook/georgia-batumi.ts` の `lead`）。後ろは面の題と同じ */
        lead: "「黒海のラスベガス」と称えられた街。観光ガイドと見どころマップ",
        icon: "sea",
      },
    ],
  },
  /* 2026-04-29〜05-08 はアルメニアの中を歩いて、イランとの国境の街メグリまで行った（枝の旅「イランまで歩く」）。
     **国境は国ではないので、行を分けない**——街の1つ（メグリ）として、この行に入っている */
  {
    country: "armenia",
    cities: ["yerevan", "セヴァン湖", "ゴリス", "タテフ", "カパン", "メグリ"],
    from: "2026-04-19",
    to: "2026-05-23",
  },
  /* **出国の日を空けたままにしない。** 空欄は「まだ、いる」と読まれる。
     `/map` の年表はここを見て「2026/05 –」（終わりの無い滞在）と出していて、
     北欧へ発ったあとも、いちばん下の行がジョージアに居座っていた。
     2026-09-11 はトビリシを出てクタイシから飛んだ日で、
     `content/chapters.ts` のコーカサスの `to` と同じ日。
     **人が手で書き入れるのを待たない**——旅の17日間、あやとは画面を直せない
     （`docs/island-misses.md` #24）。 */
  {
    country: "georgia",
    cities: ["tbilisi", "kazbegi"],
    from: "2026-05-23",
    to: "2026-09-11",
    guides: [
      {
        name: "ジョージア・トビリシ",
        city: "tbilisi",
        /* 頭はトビリシの面の表紙と同じキャッチ（`content/guidebook/georgia-tbilisi.ts` の `lead`）。後ろは面の題と同じ */
        lead: "「コーカサスの真珠」と称えられた街。観光ガイドと見どころマップ",
        icon: "oldtown",
      },
      {
        name: "ジョージア・カズベキ",
        city: "kazbegi",
        /* トビリシの案内（滞在の頭 2026-05-23 から）に続いて、カズベキに居はじめた日（配信の最初の回 2026-08-01）から替わる */
        from: "2026-08-01",
        /* 頭はカズベキの面の表紙と同じキャッチ（`content/guidebook/georgia-kazbegi.ts` の `lead`）。後ろは面の題と同じ */
        lead: "コーカサスの峰に抱かれた 山の町 カズベキ。観光ガイドと見どころマップ",
        icon: "mountain",
      },
    ],
  },
  /* 北欧周遊（2026-09-12 〜 09-27）。**旅程（`content/nordic.ts` の `ROUTE` の `enters` と `DAYS`）から
     出した値**で、`python/stays.py` が旅程から出すものと1日も違わない。境目の日は先に入った国が取る
     （タリン→ヘルシンキ→ストックホルムの 09-19 はフィンランドの1日） */
  { country: "poland", cities: ["カトヴィツェ", "ワルシャワ", "ビャウィストク"], from: "2026-09-12", to: "2026-09-13" },
  { country: "lithuania", cities: ["ヴィリニュス"], from: "2026-09-14", to: "2026-09-15" },
  { country: "latvia", cities: ["リガ"], from: "2026-09-16", to: "2026-09-17" },
  { country: "estonia", cities: ["タリン"], from: "2026-09-18", to: "2026-09-18" },
  { country: "finland", cities: ["ヘルシンキ"], from: "2026-09-19", to: "2026-09-19" },
  { country: "sweden", cities: ["ストックホルム"], from: "2026-09-20", to: "2026-09-27" },
  /* バルカン諸国周遊（2026-09-28 から）。**着いた日の配信から読んだ実際の日**（予定の日ではない）。
     出た日はつぎの国に入った前日。10-12 の朝のアルバニアのバス停からの配信は北マケドニア、
     11-12 の朝のスコピエのバス停からの配信はブルガリアに数えられる（境目の日は入った国が取る）。

     **街は1つずつ。** どの国も首都に腰を据えて、寄り道は日帰りだった（マトカ渓谷はスコピエから、
     湖は雨で取りやめ）。題名は「北マケドニアで◯◯」のように国の名前で書かれていて街の名前が
     一度も出ないので、街を2つ書くと `python/build_city_streams.py` が題名で振り分けて、
     首都の欄がほぼ空になる（街が1つなら、その期間の配信ぜんぶがその街のもの）。

     アルバニアに着いたのは 2026-09-28（配信「アルバニアつきましたー」。ストックホルムからの便で、
     空港の床で夜を明かした朝）。出たのは 10-12 の朝のバスで、その日は北マケドニアの1日。
     アルバニアに案内が無いのは、`/albania` という面が無いから */
  { country: "albania", cities: ["tirana"], from: "2026-09-28", to: "2026-10-11" },
  {
    country: "north-macedonia",
    cities: ["skopje"],
    from: "2026-10-12",
    to: "2026-11-11",
    guides: [
      {
        name: "北マケドニア",
        lead: "海に出ない、山と湖の国。首都の歩きかたと、見どころと、食べもの",
        icon: "mountain",
      },
    ],
  },
  {
    country: "bulgaria",
    cities: ["sofia"],
    from: "2026-11-12",
    to: "2026-11-20",
    guides: [
      {
        name: "ブルガリア・ソフィア",
        /* 街の面（前の `/bulgaria`。#1228）。国の案内はソフィアの面が兼ねる（国の面 `/travel/bulgaria` は
           ほかの国と同じ旅の記録で、「行った街」からここへ来る） */
        city: "sofia",
        /* 頭はソフィアの面の表紙と同じキャッチ（`content/guidebook/bulgaria-sofia.ts` の `lead`）。
           後ろは面の題と同じ「観光ガイド」 */
        lead: "二千年の歴史が足もとに眠る街。観光ガイドと見どころマップ",
        icon: "church",
      },
    ],
  },
  /* ルーマニア。あやとが 2026-11-21 に着いた。**予定の日（`content/plans.ts` の `romania`）ではなく、配信で確かめた日。**
       1. 11-20 の配信で「明日ルーマニア行きます」「現地 13 時のバス、7時間」
       2. 11-21 の「🇧🇬ブルガリア出国します」（`A_cJ9CNM0G8`）は現地 11:53〜16:28、ソフィアからバスの中
       3. 同じ日の「🇷🇴ルーマニア着きました」（`ir-qwKKlr2k`）が現地 21:24 に始まる（Studio の実際の開始時刻）
     国境を越えたのは 2 と 3 のあいだで、**現地の暦では 11-21、日本の暦では 11-22 の未明。**
     `from` は旅の土地の暦（`content/chapters.ts` の `tripDate`）なので 11-21。

     **2 の1本はルーマニアに数えられる。** 配信の日付は日本の暦（`python/stays.py` の頭）で 11-21 になり、
     境目の日は入った国が取る決まり——ブルガリアの 11-12 の1本目と同じ形で、ずれるのは1本ぶん。
     ブルガリアの行の `to`（11-20）は、この日の前日。

     **街はまだ書かない**（歩き終わってから書く。上の「行の決まり」）。 */
  {
    country: "romania",
    name: "ルーマニア",
    /* ティミショアラは入口の面（ADR 0045。記事だけの街）。12-06 の朝の乗り換えの記事があるので鍵を足した（制作 #1668） */
    cities: ["timisoara"],
    from: "2026-11-21",
    to: "2026-12-05",
    guides: [
      {
        name: "ルーマニア・ブカレスト",
        city: "bucharest",
        /* 頭はブカレストの面の表紙と同じキャッチ（`content/guidebook/romania-bucharest.ts` の `lead`）。後ろは面の題と同じ
           （ソフィアの行と同じ形）。絵は表紙の写真のアテネ音楽堂 */
        lead: "「東欧のパリ」と称えられた街。観光ガイドと見どころマップ",
        icon: "theater",
      },
    ],
  },
  /* セルビア。あやとは 2026-12-02 に「12/5からセルビアのベオグラードの導線を繋げて」「12/5にブカレストは『これから』の予定から
     終わるように」と言った。**それは画面の切り替えの日**で、付箋とテーマ（`content/themes.ts`）が 12-05 で切り替わる。

     **この表は居た日。** 12-05 には現地 17:50 から「🇷🇴ルーマニア最終日！バパナシ食べに行こか！」（`1wQXy-RaWN4`）を
     ルーマニアから配信していたので、ルーマニアの行の `to` は 12-05（2026-12-06 に直した。前は 12-04 で、12-05 の
     ルーマニアの配信2本がセルビアに数えられていた）。セルビアの `from` の 12-06 は**配信で確かめた日**（2026-12-08 に確かめた）:
       1. 12-06 の配信（`j1xXGb6KfDc`）は現地 07:20 に始まる、ティミショアラの朝（まだルーマニア）
       2. 12-07 の「🇷🇸セルビアつきました！」（`L0B8yAUmF04`）が現地 13:59 に始まり、「昨日の夜ぐらいに着きました」
          「昨日10時間もバスかかった」と言っている
     国境を越えたのは 12-06 の昼から夜のバスの中で、**現地の暦で 12-06**。境目の日は入った国が取るので `from` は 12-06。
     1 の1本は（日本の暦で 12-06 なので）セルビアに数えられる。ずれるのは1本ぶんで、ルーマニアの行の 2 と同じ形。

     **街はまだ書かない**（歩き終わってから書く。上の「行の決まり」）。 */
  {
    country: "serbia",
    name: "セルビア",
    cities: [],
    from: "2026-12-06",
    /* 12-12 の朝ベオグラード 09:00 発のバスでクロアチアへ（FlixBus。予約済み。#1618）。境目の日は入った国が取る
       ので、セルビアの最後の日は 12-12 の前日の 12-11 まで数えるが、**書くのはバスの出る日**（上の「行の決まり」） */
    to: "2026-12-12",
    guides: [
      {
        name: "セルビア・ベオグラード",
        city: "belgrade",
        /* 頭はベオグラードの面の表紙と同じキャッチ（`content/guidebook/serbia-belgrade.ts` の `lead`）。後ろは面の題と同じ */
        lead: "ドナウとサヴァに抱かれた白い町。観光ガイドと見どころマップ",
        icon: "castle",
      },
    ],
  },
  /* クロアチア。旅程は #1618 で決まった（予約済み）: 12/12 ベオグラード 09:00 → スプリト 20:35（FlixBus）、
     12/12〜12/19 スプリト、12/19 → ドゥブロヴニク（FlixBus）、12/19〜12/26 ドゥブロヴニク。
     `from` は**まだ予定の日**——クロアチアからの最初の配信で着いた日を確かめたら書き直す（セルビアの行のように）。
     **滞在は国ごと**（M-13）なので、スプリトとドゥブロヴニクを2行に割らない。街ごとの案内は `guides` の `from` で切る。
     国の記録（`content/countries.ts`）がまだ無いので `name` を持つ。街はまだ書かない（歩き終わってから）。

     案内はスプリト（`from` は無し＝滞在の初日から）とドゥブロヴニク（12/19〜）。 */
  {
    country: "croatia",
    name: "クロアチア",
    cities: [],
    from: "2026-12-12",
    /* 12/22 の朝ドゥブロヴニク 07:15 発のバスでポドゴリツァ経由、アルバニアのシュコドラへ（#1651 の旅程）。
       境目の日は入った国が取るので、クロアチアの最後の日は 12/22 の前日までを数える（上の「行の決まり」） */
    to: "2026-12-22",
    guides: [
      {
        name: "クロアチア・スプリト",
        city: "split",
        /* 頭はスプリトの面の表紙と同じキャッチ（`content/guidebook/croatia-split.ts` の `lead`）。後ろは面の題と同じ */
        lead: "「地中海の花」と称えられた街。観光ガイドと見どころマップ",
        icon: "castle",
      },
      {
        name: "クロアチア・ドゥブロヴニク",
        city: "dubrovnik",
        from: "2026-12-19",
        /* 頭はドゥブロヴニクの面の表紙と同じキャッチ（`content/guidebook/croatia-dubrovnik.ts` の `lead`）。後ろは面の題と同じ */
        lead: "「アドリア海の真珠」と称えられた街。観光ガイドと見どころマップ",
        icon: "sea",
      },
    ],
  },
  /* アルバニアの2回目の滞在（1回目は 2026-09-28〜10-11 のティラナ）。旅程は #1651 の確定: 12/22 ドゥブロヴニク 07:15 →
     ポドゴリツァ（モンテネグロ。乗り継ぎだけで、面は作らない）11:30 → シュコドラ 14:50、**シュコドラに 12/22〜12/27（5泊）**、
     12/27 11:00 シュコドラ → アテネ（夜行バス）。**滞在は国ごと**（M-13）で、1回の訪問が1行。同じ国が2行あってよい
     （1回目の行は上の 2026-09-28〜10-11）。国の記録（`content/countries.ts`）があるので `name` は持たない。
     街の slug は、案内を焼くために持つ。 */
  {
    country: "albania",
    cities: ["shkoder"],
    from: "2026-12-22",
    /* 12/27 11:00 シュコドラ発の夜行バスで、アテネに 12/28 05:30 着（#1651 の旅程）。
       境目の日は入った国が取るので、アルバニアの最後の日は 12/28 の前日までを数える（上の「行の決まり」） */
    to: "2026-12-28",
    guides: [
      {
        name: "アルバニア・シュコドラ",
        city: "shkoder",
        /* 頭はシュコドラの面の表紙と同じキャッチ（`content/guidebook/albania-shkoder.ts` の `lead`）。後ろは面の題と同じ */
        lead: "湖に抱かれた、アルバニア北部の古都。観光ガイドと見どころマップ",
        icon: "castle",
      },
    ],
  },
  /* ギリシャ。旅程は #1651 の確定: 12/28 05:30 アテネ着（シュコドラからの夜行バス）、**アテネに 12/28〜1/13（16泊）**、
     1/13 14:00 アテネ → ムンバイ（予約済み）。`from` は**まだ予定の日**——ギリシャからの最初の配信で着いた日を確かめたら書き直す。
     国の記録（`content/countries.ts`）がまだ無いので `name` を持つ。`to` は、ムンバイの行を足す日に書く。 */
  {
    country: "greece",
    name: "ギリシャ",
    cities: ["athens"],
    from: "2026-12-28",
    to: "",
    guides: [
      {
        name: "ギリシャ・アテネ",
        city: "athens",
        /* 頭はアテネの面の表紙と同じキャッチ（`content/guidebook/greece-athens.ts` の `lead`）。後ろは面の題と同じ */
        lead: "「民主主義の発祥地」と称えられた街。観光ガイドと見どころマップ",
        icon: "ruins",
      },
    ],
  },
] satisfies StayRow[] as Stay[];

/** 街の slug の形。名簿の街は slug で、ほかの街は日本語の名前で書くので、字の形で見分けがつく */
const KEY = /^[a-z0-9-]+$/;

/**
 * 表の鍵を開く。**表は人が書いた字のまま残し、読む側に名前と道を渡す**（`python/ts_read.py` の `read_stays` も同じ開きかた）。
 *
 * - `cities` の slug は、街の名簿の名前に。`towns` に鍵つきで
 * - 案内の `href` は、国の道か、街の道（`/travel/<国>/<街>`。`docs/spec/routes.md` 2章の型）
 *
 * 外れていれば理由を並べて止める（M-15「名前の鍵の指す先が在る」）:
 * - slug の指す街が名簿に無い（その国に無い）
 * - **名簿に載っている街を、名前のまま書いている**（字が一致するかどうかで結ぶ形に戻さない。M-6）
 *
 * 表を引数で受けるのは、見張り（`site/selftest/tags_selftest.mjs`）が壊した表を当てるため。
 */
export function stayKeyProblems(stays: Stay[], cities = CITIES): string[] {
  const out: string[] = [];
  for (const s of stays) {
    const mine = cities.filter((c) => c.country === s.country);
    for (const t of s.cities) {
      if (KEY.test(t) && !mine.some((c) => c.slug === t)) out.push(`M-15: ${s.country}（${s.from}）の街 ${t} が街の名簿（content/cities.ts）に無い`);
      const named = mine.find((c) => c.name === t);
      if (named) out.push(`M-6: ${s.country}（${s.from}）の街「${t}」は名簿に在るので、名前ではなく slug（${named.slug}）で書く`);
    }
    for (const g of s.guides ?? []) {
      if (g.city && !mine.some((c) => c.slug === g.city)) out.push(`M-15: ${s.country}（${s.from}）の案内の街 ${g.city} が街の名簿に無い`);
    }
    const froms = (s.guides ?? []).map((g) => g.from ?? s.from);
    if (froms.some((f, i) => i > 0 && f <= froms[i - 1]))
      out.push(`${s.country}（${s.from}）の案内が from の順に並んでいない（同じ日に2本は置けない）`);
  }
  return out;
}

const KEY_PROBLEMS = stayKeyProblems(STAYS);
if (KEY_PROBLEMS.length) throw new Error(`content/stays.ts: 滞在の鍵が外れている\n${KEY_PROBLEMS.join("\n")}`);

/* 開く。**1度だけ**（2回目は名前を slug と読まない。名前は日本語なので `KEY` に当たらない） */
for (const s of STAYS) {
  s.towns = s.cities.map((t) => {
    const c = KEY.test(t) ? CITIES.find((x) => x.country === s.country && x.slug === t) : undefined;
    return c ? { name: c.name, city: c.slug } : { name: t };
  });
  s.cities = s.towns.map((t) => t.name);
  if (s.guides) {
    /* **下書きの街（`draft`）の案内は、どこからも引かない**（M-33）。落とすのはここ1か所——表紙・島の札・足もと・今日の便り・
       カードの行き先は、どれも開いたあとの `guides` を読む。印を外す日（`cities.ts` の `draft` を消す日）に出る側へ倒れる */
    s.guides = s.guides.filter((g) => !(g.city && CITIES.find((c) => c.country === s.country && c.slug === g.city)?.draft));
    for (const g of s.guides) g.href = g.city ? hrefOf("/travel/<国>/<街>", s.country, g.city) : hrefOf("/travel/<国>", s.country);
  }
}
