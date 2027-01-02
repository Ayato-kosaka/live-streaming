/** サイト全体の固定情報。日々変わるものは Firestore(/island-api) 側で上書きする。 */

import { say } from "./nights";
import { RECIPES } from "./recipes";

export const SITE = {
  name: "あやと島",
  tagline: "あやとと愉快な仲間達",
  /* **正の URL。** canonical・`og:url`・sitemap の `<loc>`・robots.txt・構造化データは
     全部ここから作る（`app/layout.tsx` の `metadataBase` もここを読む）。
     古い `live-streaming-d3cac.web.app` は、段 B（`python/data/hosting_stage.json` の `legacy_301`）が
     入るまで同じ面を配り、入ったあとは島の面だけを 301 でここへ送る（#1202）。
     見張り（`tools/sprites/ogmeta.mjs`・`python/seo_audit.py`）もこの欄を読む。 */
  url: "https://ayato-arigato.com",
  /* **ここに時刻を書かない。** `<meta>` は焼かれたまま出るので、画面が出てから
     差し替えられない。旅のあいだ（`content/nights.ts`）は始まる時刻が決まらないので、
     ここは**いつ読んでも本当のこと**だけにする。 */
  description:
    "世界のどこかから、毎晩 YouTube で生配信しているあやとの島。旅とごはんとアプリ作りを、愉快な仲間達と一緒に進めています。歩いた国の記録、作った料理、街の案内もここに。",
};

/**
 * 島を運営している人の名前と、連絡を受ける宛先。**特商法の表記（`/tokushoho`）と
 * プライバシーポリシー（`/privacy`）は、ここから引く。** 面に宛先を書き写さない
 * （片方だけ古くなると、法の表記と問い合わせ先が食い違う）。
 *
 * 本名を出すのはあやとが了承した（#1405 Q5）。出してよい欄は 2026-11-28 にあやとが答えた（#1469）。
 * 所在地と電話番号は持たない——請求があったときに開示する（`app/tokushoho/page.tsx`）。
 */
export const OPERATOR = {
  name: "小坂彩人",
  mail: "kosaka.ayato@gmail.com",
} as const;

/**
 * あやと本人のこと。**本人から聞いた事実だけを置く。推測で足さない。**
 *
 * 日付を3つ持っているのは、どれも別のものを数えるから。
 * 旅した日数は `leftJapan` から、毎日配信の日数は `dailySince` から、
 * 配信本数は `STATS_FALLBACK.since`（＝初回の配信日）から数える。
 * 前はこの3つを全部「初回の配信日」で数えていて、
 * 「旅した日数（日本を出てから）」が 47日ぶん足りていなかった。
 */
export const PROFILE = {
  name: "あやと",
  /** 誕生日。年齢は画面が出てから数え直す（焼き込むと1年ずれたまま止まる） */
  born: "1998-12-06",
  /** 日本を出た日。配信の初回（2024-10-28）より6週間はやい */
  leftJapan: "2024-09-11",
  /** 日本に帰らないと決めた日。**その日から毎日配信していて、1日も休んでいない** */
  dailySince: "2024-12-31",
  /**
   * 会社に勤めていた期間（本人。2026-09-06、GitHub #121）。
   * 大学で作ろうとしたアプリがうまく作れず、「社会人経験がないと無理や」と勤めに出た3年。
   * ここが無いと、旅行計画アプリを「会社に勤めていたころに作った」と言っている理由が読めない。
   */
  worked: { from: "2021-04", to: "2024-08" },
  /**
   * 大学で作っていたアプリ。**スペリーブの前身ではない。** 別のサービスで、
   * 隙間時間に英会話したい教師と生徒をつなぐもの。開発中に断念している。
   * 名前を出してよい、と本人に確認済み（GitHub #121）。
   */
  firstApp: { name: "Meetup English", what: "隙間時間に英会話したい教師と生徒をマッチングさせるサービス", ended: "開発中に断念" },
  lead: "アプリを作りたくて、日本を出た人。目標は食べログ超え。",
  body: [
    "1998年12月6日生まれ。大学からITの学科で、アプリを作るのが好きだった。在学中に作ろうとした Meetup English は、開発中に断念している。",
    "「社会人経験がないと無理や」と、2021年4月から2024年8月まで会社に勤めた。",
    say("profile"),
    "出たのは、会社に勤めていたころに作った旅行計画アプリを広めるため。3ヶ月で帰るつもりだった。",
    "いま作っているのはグルメアプリ「なに食べよ」。機能も文言も、配信のみんなと決めている。",
  ],
};

/** サイトから外へ出るリンク。logo があれば公式のアイコンを出す。 */
export type LinkItem = {
  id: string;
  label: string;
  note: string;
  href: string;
  emoji: string;
  icon: string;
  logo?: string;
};

export const LINKS: LinkItem[] = [
  {
    id: "youtube",
    icon: "tower-studio",
    label: "YouTube チャンネル",
    note: say("link"),
    href: "https://youtube.com/channel/UCCwutAH6ieHNvdyJAfSld7w",
    emoji: "▶️",
  },
  {
    id: "app",
    icon: "dish-chicken-curry",
    logo: "/logos/nanitabeyo.png",
    label: "なに食べよ（App Store）",
    note: "iPhone / iPad",
    href: "https://apps.apple.com/jp/app/id6751139648",
    emoji: "🍽️",
  },
  {
    id: "app-android",
    icon: "dish-chicken-curry",
    logo: "/logos/nanitabeyo.png",
    label: "なに食べよ（Google Play）",
    note: "Android",
    href: "https://play.google.com/store/apps/details?id=com.nanitabeyo",
    emoji: "🤖",
  },
  {
    id: "doneru",
    icon: "stall",
    logo: "/logos/doneru.png",
    label: "投げ銭（Doneru）",
    note: "100円から。キャラクターも作れます",
    href: "https://doneru.jp/ayato_arigato",
    emoji: "🐷",
  },
];

/* 「いま」の初期値（`NOW_FALLBACK`。Firestore `island/state.current` の受け皿）は外した（#1278）。
   居場所は滞在の表（`content/stays.ts`）から引き、画面は `current` を1つも読まない。 */

/* 「これから」の予定は content/plans.ts に移した（写真や埋め込みを持たせるため）。 */

/** サイトに出す数字の初期値。/island-api/state の stats で上書きされる。 */
export const STATS_FALLBACK = {
  streams: 898,
  streamDays: 736,
  comments: 184695,
  people: 2569,
  /* **歩いた国の数はここに置かない。**「焼き込みから数える」まで来ていたが、
     焼き込みでも足りなかった。この数は**日付で変わる**（旅程を今日で切って
     数える）のに、静的書き出しは焼いた日の数を固める。国境を越えた日の 00:00 から
     その晩の焼き直しが配られるまで、ここは1つ少ない数を配る。

     置いておくと、**読む側は「焼いた数でよい」と思って使ってしまう。**
     実際、表紙の名刺の帯だけ `<Walked />` に替えて、棚（`components/home/Shelf.tsx`）
     と今日の板（`lib/todayNews.ts`）がここを読み続け、**同じ表紙で 23 と 22 が
     並んだ**（`docs/island-misses.md` #165）。だから欄ごと消す。

     出どころは `content/walked.ts` の `countriesWalked(now)` ひとつ。
     画面に出すなら `components/atlas/Walked.tsx`（焼いた時刻で1度描いてから
     数え直す。水あわせが崩れないように）。 */
  /* **手で書かない。スタンプ帳から数える**（`docs/island-standards.md` 8章）。
     32 と書いてあって、同じ表紙の棚（`components/home/Shelf.tsx`）は
     `RECIPES.length` の 37 を出していた。**1つの面の中で数が2つあった。**
     どちらを押しても行き先は `/kitchen` で、あちらも 37。
     料理が増えるたびに同じことが起きるので、出どころを1つにする。 */
  recipes: RECIPES.length,
  since: "2024-10-28",
  updatedAt: "2027-01-02",
};
