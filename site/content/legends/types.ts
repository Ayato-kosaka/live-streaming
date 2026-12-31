import type { Fact, Item, Pic, Src } from "@/content/guidebook/types";

/**
 * **企画の面（`/legends/<企画>`）の中身の形。** 面の印の付いた企画（`content/projects.ts` の `book`。M-8）が持つ。
 *
 * 焼くのは `python/legend_book_bake.py`（材料 `python/data/legends/<企画>/book.json` から）。**手で書かない。**
 * 節の並びは企画書（#1404 本文5章）と決定の記録 0163: 表紙・目次 → なぜやるのか → 決まり → 食べた◯食 → 基本用語 → 地域ごとの料理の違い →
 * 街ごとの食べ比べ → 食べるべき100品 → 回りかた（見ておきたい5か所）→ お腹を壊さないコツ → よくある質問 → 付箋 →
 * 出どころ（いちばん下に1か所、畳んで。途中の節には出さない。`docs/guide-copy.md` 9章）。
 * 「この企画の配信」は、始まった日に足す（企画書12章）。
 *
 * 部品は街のガイドと同じもの（`components/guidebook/`）を並べる。**100品の札と窓は `Item` のまま**渡す
 * （`components/guidebook/Items.tsx` の `Tiles`）ので、品はその形に焼いてある。
 */

/** 節の id。目次と錨（`#<id>`）になる。並びは企画書5章 */
export type BookSection = "about" | "rules" | "stamps" | "words" | "regions" | "compare" | "dishes" | "route" | "sights" | "tips" | "faq";

/**
 * 基本用語1つ（ダル・マトン…）。札は絵と名前と一行、押すと窓。
 * **本文（品の窓・地域・食べ比べ）に `match` の字が出たら、その場で押すと `lead` が1行開く**（基本用語の節へ飛ばさない。
 * 札ごとに最初の1回だけ。`docs/guide-copy.md` 9章）。`dish` は絵を借りる100品（同じもののとき）。無ければ描いた絵
 */
export type BookWord = { id: string; name: string; lead: string; body: string; src: Src[]; match: string[]; dish?: string };

/** 地域1つ（北・西・東・南インドとスリランカ）。主食・油・よく食べるもの（100品の id） */
export type BookRegion = { id: string; name: string; staple: string; oil: string; dishes: string[]; body: string; src: Src[] };

/** 街ごとの食べ比べ1組。`what` は1行目の「それが何か」、`lead` は違いの一行。同じ料理が街で変わる品（100品の id）と、その違い */
export type BookCompare = { id: string; title: string; what: string; lead: string; items: { dish: string; note: string }[]; src: Src[] };

/**
 * 食べるべき100品の1品。**札と窓はガイドブックの `Item`**（`rank` 1＝必食・`line`＝街・`kinds`＝地域・`flags` は窓の中だけ）。
 * 後ろの欄は、食べ比べ・名札（`ItemList`）・絵の無いあいだの扱いが読む
 */
export type BookDish = Item & {
  region: string;
  city: string;
  /** 屋台・食堂・朝ごはん・甘いもの・飲みもの */
  kind: string;
  /** 25字前後の一行（名札の説明） */
  lead: string;
  /** 値段の字（「13〜25ルピー（約22〜43円・2026年11月23日の換算）」） */
  price: string;
  season?: string;
  facts: Fact[];
};

/** 回りかたの1つ（順番だけ。日付は持たない。企画書8章） */
export type BookStop = { city: string; region: string; lat: number; lon: number };

/** 見ておきたい所1つ */
export type BookSight = { id: string; name: string; lead: string; what: string; price: string; maps: string; src: Src[] };

export type BookTip = { id: string; title: string; body: string; src: Src[] };

export type BookFaq = { q: string; a: string; src: Src[] };

/** **告知だけの企画の面**が持つもの（決定の記録 0159）。面の名簿・`/all`・llms.txt・貼られたときの顔が読む分だけ */
export type Notice = {
  slug: string;
  /** 中身の字が変わった日（ビルドの日にしない） */
  updated: string;
  meta: { title: string; description: string; sub: string };
};

export type BookLabel =
  | "watch"
  | "ask"
  | "beforeNote"
  | "duringNote"
  | "latest"
  | "best"
  | "bestDone"
  | "ranking"
  | "rankingDone"
  | "all"
  | "older"
  | "introDone"
  | "done"
  | "review"
  | "nightTitle";

export type LegendBook = {
  slug: string;
  /** 下書きをやめて出した日。構造化データの `datePublished` */
  published: string;
  /** 材料の日付（中身の字が変わった日。ビルドの日にしない） */
  updated: string;
  /** 焼いた中身の指紋（面には出さない） */
  hash: string;
  /** `<title>`・説明・h1・見出しの下の一行。`start` は始まる日（`YYYY-MM-DD`）、`at` は1回目の配信の時刻（日本時間）、`from` は入る街 */
  meta: { title: string; description: string; h1: string; sub: string; start: string; at: string; from: string };
  /** 始まる日時と入る街の字（「2027年1月14日（木）22時（日本時間）ムンバイから」。入る便を取るまでは「1月14日ごろ」）。**あと◯日は言わない**（企画書14章） */
  start: string;
  /** 食べる数と単位（50・食）。おすすめの品の数（`dishes`）とは別 */
  goal: { n: number; unit: string };
  /** 表紙の説明。初めて来た人が、何の企画かをここだけで分かる長さ */
  intro: string;
  /** なぜやるのか（段落ごと） */
  why: string[];
  /** 毎晩の配信の流れ。1食を食べたあとは、いつもの配信に戻る */
  night: { title: string; note: string }[];
  /** 節の名前（企画書5章の字） */
  sections: Record<BookSection, string>;
  /** ★の言葉（`rank` の順。0 は空。企画書5章の6「必食／行けたら／余裕があれば」） */
  stars: string[];
  /** 表紙と台紙の、始まる前・食べているあいだ・食べ終えたあと の字 */
  labels: Record<BookLabel, string>;
  /** 地域のカードの欄の名前（企画書6章の表の頭） */
  regionLabels: { staple: string; oil: string; dishes: string };
  rules: string[];
  /** 0食のあいだ、台紙の上で案内鳥が言う一言 */
  empty: string;
  /** 付箋（お題は `content/themes.ts` の同じ id）の見出し */
  notes: string;
  /** 回りかたがまだ決まっていない。節の名前に（検討中）が付き、点と線の図と街の並びは押すまで畳む */
  routeDraft: boolean;
  words: BookWord[];
  regions: BookRegion[];
  compare: BookCompare[];
  dishes: BookDish[];
  route: BookStop[];
  sights: BookSight[];
  tips: BookTip[];
  faq: BookFaq[];
};

/**
 * **食べた1食（スタンプラリーの丸1つ）。** 企画の記録で、ガイドの100品とは別の表（企画書11章・Q3）。
 * 旅のあいだに、配信の議事録から1行ずつ足す（`/island-daily`）。**旅の前は0行。**
 *
 * 写真は配信の画面から切ったもの（あやと島カードに同じ日の写真があれば、そちら）。額は本人がその場で言ったものだけ
 * （`docs/guide-design.md` 5-4。言っていなければ持たない——空欄にしない）
 */
export type Eaten = {
  /** 何食目（1から、食べた順。抜けを作らない） */
  n: number;
  /** 食べた日（現地の暦日 `YYYY-MM-DD`） */
  date: string;
  city: string;
  /** 料理の名前（配信で言った名前） */
  name: string;
  /** 食べるべき100品のどれか（`BookDish.id`）。100品に無い料理は持たない */
  dish?: string;
  /** 払った額（円。本人がその場で円に直して言った額） */
  yen?: number;
  /** 食べたあとの一言（本人が配信で言ったこと。言い換えない・作らない。言っていなければ持たない） */
  say?: string;
  /** その1食の場面（配信の id と、頭からの秒） */
  scene?: { v: string; t: number };
  pic?: Pic;
};

/**
 * 企画の状態。**記録の行数だけで決まる**（時計で切り替えない）——始まる日を過ぎても1食目の行が入るまでは「始まる前」のまま、
 * 食べる数にそろったら「食べ終えた」。延期になっても、面が先に嘘を言わない
 */
export type BookState = "before" | "during" | "done";
export const bookState = (b: LegendBook, eaten: Eaten[]): BookState =>
  eaten.length === 0 ? "before" : eaten.length < b.goal.n ? "during" : "done";
