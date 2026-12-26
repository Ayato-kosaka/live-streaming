/**
 * 島のくらし Ver.4 の**旅歩きの中身**（`docs/island-game-v4.md` 10章 V-C02-2〜V-C02-4、
 * `docs/island-game-v4-balance.md` の BAL-09。#1765 の残り）。
 *
 * 都市ごとに「持ち帰る食材の中身と出やすさ・その都市の地域の素材・その都市の珍品」を決める（V-C02-3）。
 * 後の都市を上位互換にしないため、**違いは中身だけで付ける**（V-C02-4）:
 * - 山札の枚数の割合（K-23）・量とコイン（K-22）・地域の素材の値打ち（K-57 の `regional`）は、どの都市も同じ
 * - どの都市にも、**そこでしか出ない素材**（`CITY_FOODS4`。山札の `regionalA` の札）と**珍品**を1つ以上置く
 * - どの都市の素材も、少なくとも1皿のレシピが使う（BAL-09。`DISH_SWAPS4`・`NEW_DISHES4`）
 *
 * 都市と品の名前は、あやとが実際に行った都市と、そこで実際に食べた・見た・買ったものから取った
 * （出どころは各行の `from`。`streams/` の議事録と `site/content/recipes.ts` の料理の記録）。
 * 視聴者さんの名前・ハンドル・チャットの字は入れない。
 *
 * 出やすさ（V-C02-6）: 1周 10枚（K-23）のうち、その都市の素材 3枚（30%）・都市をまたぐ地域の素材 2枚（20%）・
 * 拾う食材 3枚・揺する／掘る食材 2枚（各 10%）。拾う・揺する／掘るの食材は、その都市で作った料理の材料から選んだ。
 *
 * 足す料理のあとに、章が渡す中身（`CHAPTER_ITEMS4`。V-C03-7・物語の仕様 VS-15・決定の記録 0092）を置く。
 *
 * 末尾に、ペット（段9。#1770）の中身を置く: 料理ごとのご飯の印（`PET_FOOD4`。V-C08-7）と芸の並び
 * （`PET_TRICKS4`。V-C08-8）。
 *
 * 値だけを置き、何も読まない（`catalog.ts`・`travel.ts`・`cook.ts`・`pet.ts` が読む）。
 */

/* ======================================================= 都市 */

/**
 * 元になった配信（日付と動画の id。図鑑の項目ごとの出典。V-E03-5・段10。#1771）。`streams/` の議事録の
 * ファイル名（`<日付>_<時刻>_<id>.md`）に在る配信だけを書く（自己テスト BK-4 が突き合わせる）
 */
export type StreamSrc4 = {date: string; v: string};

/** 都市1つ（V-C02-3: 持ち帰る食材の中身と出やすさ・地域の素材・珍品） */
export type City4 = {
  id: string;
  name: string;
  /** 山札の「拾う」の札に入る食材（K-23 の `pick` の枚数を、並びの順に1枚ずつ配る） */
  pick: readonly string[];
  /** 山札の「揺する・掘る」の札に入る食材（K-23 の `shake`） */
  shake: readonly string[];
  /**
   * 地域の素材の2種。1つ目は**その都市でしか出ない素材**（K-23 の `regionalA` の枚数）、2つ目は都市をまたぐ
   * 地域の素材（鶏肉・ミルクとチーズ・お米のどれか。`regionalB` の枚数）
   */
  regional: readonly [string, string];
  /**
   * その都市の珍品（V-C02-3。1つか2つ。数値の試算は2つと置く）。**受け取るのは、図鑑に無いもの → 手元に無いものを
   * この並びの順に**（V-E04-1）なので、足しても、もう持っている人はその次の品をもらう
   */
  rares: readonly string[];
  /** 配信で行った日（並びの出どころ。V-C02-2） */
  from: string;
  /** その都市へ向かった、または着いた日の配信（図鑑の旅の記録の出典。V-E03-5） */
  src: StreamSrc4;
};

/**
 * **都市の並び（配信で行った順。V-C02-2）。** 第1章（バルカン諸国周遊）で配信した6都市（K-25 の `cities` の数）。
 * スプリトはまだ配信していないので入れず、乗り換えで1日配信したティミショアラを入れた。
 */
export const CITIES4: readonly City4[] = [
  {id: "tirana", name: "ティラナ",
    pick: ["flour", "tomato", "spice"], shake: ["olive", "garlic"],
    regional: ["albanian-cheese", "milk"], rares: ["kutsu", "dragon-shaver"],
    from: "2026-09-28〜10-11 アルバニア",
    src: {date: "2026-09-28", v: "zjHZucyfrq8"}},
  {id: "skopje", name: "スコピエ",
    pick: ["paprika", "tomato", "spice"], shake: ["onion", "potato"],
    regional: ["white-beans", "chicken"], rares: ["gear", "donabe"],
    from: "2026-10-12〜11-11 北マケドニア",
    src: {date: "2026-10-12", v: "yk-by7R7iPA"}},
  {id: "sofia", name: "ソフィア",
    pick: ["spice", "paprika", "flour"], shake: ["onion", "carrot"],
    regional: ["bulgarian-yogurt", "rice"],
    rares: ["boza", "strawberry-yogurt"],
    from: "2026-11-12〜11-20 ブルガリア",
    src: {date: "2026-11-12", v: "4izd3enURM8"}},
  {id: "bucharest", name: "ブカレスト",
    pick: ["honey", "spice", "tomato"], shake: ["carrot", "onion"],
    regional: ["romanian-honey", "chicken"], rares: ["papanasi", "ferriswheel"],
    from: "2026-11-21〜12-05 ルーマニア",
    src: {date: "2026-11-21", v: "A_cJ9CNM0G8"}},
  {id: "timisoara", name: "ティミショアラ",
    pick: ["flour", "honey", "paprika"], shake: ["potato", "garlic"],
    regional: ["sarmale-cabbage", "milk"], rares: ["carousel"],
    from: "2026-12-06 ルーマニア（セルビアへの乗り換え）",
    src: {date: "2026-12-06", v: "j1xXGb6KfDc"}},
  {id: "belgrade", name: "ベオグラード",
    pick: ["honey", "flour", "tomato"], shake: ["garlic", "olive"],
    regional: ["danube-fish", "rice"],
    rares: ["commemorative-mic", "bananacake"],
    from: "2026-12-06〜12-12 セルビア",
    src: {date: "2026-12-07", v: "L0B8yAUmF04"}},
];

/* ======================================================= その都市でしか出ない素材 */

/** その都市でしか出ない素材（地域の素材。K-57 の買い取り値は `regional`） */
export type CityFood4 = {
  id: string; name: string; city: string; from: string;
  /** 元になった配信（`from` の日付と動画。図鑑の出典。V-E03-5） */
  src: StreamSrc4;
};

/** **その都市でしか出ない素材**（V-C02-4。並びは都市の順） */
export const CITY_FOODS4: readonly CityFood4[] = [
  {id: "albanian-cheese", name: "アルバニアのチーズ", city: "tirana",
    from: "2026-10-08 チーズケーキの買い出しで、店を変えてクリームチーズを手に入れた（0BqO781Gq2Q）",
    src: {date: "2026-10-08", v: "0BqO781Gq2Q"}},
  {id: "white-beans", name: "白インゲン豆", city: "skopje",
    from: "2026-11-09 タヴチェ・グラフチェの白インゲンを、じっくりゆでて作った（WiSPWzjqZZA）",
    src: {date: "2026-11-09", v: "WiSPWzjqZZA"}},
  {id: "bulgarian-yogurt", name: "ブルガリアのヨーグルト", city: "sofia",
    from: "2026-11-18 ビリヤニの鶏肉を、ヨーグルトとスパイスで一晩漬けた（sOvaH0tBzSg）",
    src: {date: "2026-11-18", v: "sOvaH0tBzSg"}},
  {id: "romanian-honey", name: "ルーマニアのはちみつ", city: "bucharest",
    from: "2026-12-02 すき焼きの砂糖のかわり・12-03 カレーの隠し味に使った（sM7InNg3vA0・PVvrm5ddR3M）",
    src: {date: "2026-12-02", v: "sM7InNg3vA0"}},
  {id: "sarmale-cabbage", name: "サルマーレのキャベツ", city: "timisoara",
    from: "2026-12-06 乗り換え待ちに、ルーマニアのサルマーレ（ロールキャベツ）の話をした（j1xXGb6KfDc）",
    src: {date: "2026-12-06", v: "j1xXGb6KfDc"}},
  {id: "danube-fish", name: "ドナウの川魚", city: "belgrade",
    from: "2026-12-07 旧市街の店先で、川が大きいから魚が取れると話した（L0B8yAUmF04）",
    src: {date: "2026-12-07", v: "L0B8yAUmF04"}},
];

/* ======================================================= 珍品 */

/**
 * 新しい珍品（いまの珍品の一覧 `rules.gen.ts` の `RARE_ITEMS` に無いもの）。
 * `art` は絵の鍵（`site/public/game/art.json`）で、絵がまだ無いものは null
 * （確かめ台では絵なしで出す）。いまの3つは描いた（`/game/item/rare-*.webp`）。
 */
export type NewRare4 = {
  id: string; name: string; city: string; art: string | null; from: string;
  /** 受け取りと持ち物で、品の絵に添える1行（配信であったこと。V-E04-3） */
  line: string;
  /** 元になった配信（`from` の日付と動画。図鑑の出典。V-E03-5） */
  src: StreamSrc4;
};

/**
 * **新しい珍品**。はじめの3つは、いまの珍品の無い都市（ブカレスト・ティミショアラ・ベオグラード）に置いた。
 * 後の5つは、月末配信の流行語（大賞とノミネート）と、その都市の配信で盛り上がった物から足した
 * （オーナーの依頼 2026-12-22・決定の記録 0112）。選び方: 配信で実際にあった「物」・人の名前の品は作らない・
 * 1都市2つまで。毎月の流行語から足す手順はスキル `monthly-review`
 */
export const NEW_RARES4: readonly NewRare4[] = [
  {id: "papanasi", name: "パパナシ", city: "bucharest", art: "rare-papanasi",
    line: "ルーマニアの最後の日に、お店で食べた揚げドーナツ",
    from: "2026-12-05 ルーマニアの最後の日に、パパナシの店で食べた（1wQXy-RaWN4）",
    src: {date: "2026-12-05", v: "1wQXy-RaWN4"}},
  {id: "carousel", name: "回転木馬", city: "timisoara", art: "rare-carousel",
    line: "乗り換えの待ち時間に歩いた、クリスマスマーケットの回転木馬",
    from: "2026-12-06 クリスマスマーケットで、ブルガリアで見たのと同じ回転木馬を見た（j1xXGb6KfDc）",
    src: {date: "2026-12-06", v: "j1xXGb6KfDc"}},
  {id: "commemorative-mic", name: "2000人記念のマイク", city: "belgrade",
    art: "rare-commemorative-mic",
    line: "チャンネル登録2,000人の記念に、買いに行ったマイク",
    from: "2026-12-09 チャンネル登録2,000人の記念に、マイクを買いに行った（aarhUj-otyI）",
    src: {date: "2026-12-09", v: "aarhUj-otyI"}},
  {id: "boza", name: "ボザ", city: "sofia", art: "rare-boza",
    line: "麦の飲みもの。飲んでみたら、甘酒の味がした",
    from: "2026-11-14 麦を発酵させたブルガリアの飲みもの。飲んだら、甘酒の味がした。11月の流行語大賞（zDHHuafmP1A）",
    src: {date: "2026-11-14", v: "zDHHuafmP1A"}},
  {id: "kutsu", name: "ぼくのくつ", city: "tirana", art: "rare-kutsu",
    line: "みんなと靴屋を回って決めた、セールの靴",
    from: "2026-10-01 みんなと靴屋を回って、セールの靴に決めた。10月の流行語大賞（C1dzddgQr30）",
    src: {date: "2026-10-01", v: "C1dzddgQr30"}},
  {id: "donabe", name: "豆の土鍋", city: "skopje", art: "rare-donabe",
    line: "市場を歩きまわってさがした、豆の料理の土鍋",
    from: "2026-11-07 豆の料理の器をさがして市場を歩きまわり、見つからなかった。11月の流行語（XcZ21zrUY3g）",
    src: {date: "2026-11-07", v: "XcZ21zrUY3g"}},
  {id: "ferriswheel", name: "観覧車", city: "bucharest", art: "rare-ferriswheel",
    line: "クリスマスマーケットで乗った、海外でははじめての観覧車",
    from: "2026-11-29 クリスマスマーケットで、海外でははじめて観覧車に乗った（AaHIlPiYMdI）",
    src: {date: "2026-11-29", v: "AaHIlPiYMdI"}},
  {id: "bananacake", name: "バナナケーキ", city: "belgrade",
    art: "rare-bananacake",
    line: "誕生日の配信で、みんなに祝われながら食べたケーキ",
    from: "2026-12-07 誕生日を、カフェのバナナケーキで祝ってもらった（L0B8yAUmF04）",
    src: {date: "2026-12-07", v: "L0B8yAUmF04"}},
];

/**
 * **いまの珍品の、元になった配信**（いまの珍品の一覧 `rules.gen.ts` の `RARE_ITEMS` は配信を持たないので、
 * 図鑑の出典だけをここに置く。V-E03-5・段10。#1771）。どれも、その都市の配信で実際にあったこと:
 * ドラゴンの髭剃り（ティラナで髭剃りの入ったポーチを盗まれた）・ギア（スコピエの市場で車の変速レバーに
 * 盛り上がった）・いちごヨーグルト（ソフィアの乳製品の店で、いちご味のアイランを買った）
 */
export const RARE_SRC4: Readonly<Record<string, StreamSrc4>> = {
  "dragon-shaver": {date: "2026-10-09", v: "yGEacTlskmY"},
  "gear": {date: "2026-11-07", v: "XcZ21zrUY3g"},
  "strawberry-yogurt": {date: "2026-11-13", v: "jnKVIXn4qQs"},
};

/** **いまの珍品に添える1行**（配信であったこと。V-E04-3。新しい珍品は `NEW_RARES4` の `line`） */
export const RARE_LINE4: Readonly<Record<string, string>> = {
  "dragon-shaver": "盗まれたひげそりの代わりに、市場でさがして買った1台",
  "gear": "市場で売っていた車のギアに、みんなで盛り上がった",
  "strawberry-yogurt": "乳製品のお店で買った、いちご味の飲むヨーグルト",
};

/* ======================================================= レシピ（BAL-09） */

/**
 * いまの料理の材料を、その都市の素材に替える（`instead` が null なら足す）。料理は配信で作ったときの都市の
 * 素材を使う（V-C03-7 の「配信で実際に作った料理」のまま、材料だけを都市の素材で読む）。
 */
export type DishSwap4 = {
  dish: string;
  food: string;
  n: number;
  /** 替える前の材料（その数だけ減らす）。null なら足すだけ */
  instead: string | null;
  from: string;
};

/** **都市の素材を使う、いまの料理**（BAL-09） */
export const DISH_SWAPS4: readonly DishSwap4[] = [
  {dish: "choco-cheesecake", food: "albanian-cheese", n: 1, instead: "milk",
    from: "クリームチーズはティラナの店で買った"},
  {dish: "tavce-gravce", food: "white-beans", n: 1, instead: null,
    from: "白インゲンの料理（いまの表は豆を持たない）"},
  {dish: "biryani", food: "bulgarian-yogurt", n: 1, instead: "milk",
    from: "ヨーグルトで漬けた鶏肉"},
  {dish: "chicken-sukiyaki", food: "romanian-honey", n: 1, instead: "honey",
    from: "砂糖のかわりの蜂蜜"},
  {dish: "chicken-curry", food: "romanian-honey", n: 1, instead: "honey",
    from: "隠し味の蜂蜜"},
];

/**
 * 都市の素材を使う料理が、いまの料理の表に無い都市のために足す1皿（配信で実際に作った料理だけ。V-C03-7）。
 * `id` は料理の記録（`site/content/recipes.ts`）の slug。`tier` は難しさの段（K-33 の段）。
 * 章が渡すかどうかは、ここでは書かない（`CHAPTER_ITEMS4`）。
 */
export type NewDish4 = {
  id: string;
  tier: number;
  uses: Readonly<Record<string, number>>;
  from: string;
};

/** **足す料理**（ティミショアラのキャベツ・ベオグラードの川魚を使う皿） */
export const NEW_DISHES4: readonly NewDish4[] = [
  {id: "okonomiyaki", tier: 1, uses: {"sarmale-cabbage": 2, "flour": 1},
    from: "2026-06-12 ジョージア。キャベツと小麦粉で、ソースから自作したお好み焼き（7msFTwtmLrE）"},
  {id: "acqua-pazza", tier: 2,
    uses: {"danube-fish": 2, "tomato": 1, "olive": 1},
    from: "2026-08-07 ジョージア・カズベキ。白身魚をトマトとオリーブオイルで煮た（dkmw3DHDMX4）"},
];

/* ======================================================= 章が渡す中身 */

/**
 * 章が渡す中身1つ（V-C03-7・物語の仕様 VS-15・VS-16）。`chapter` は渡す章（物語の骨組み `story.ts` の
 * `STORY` の
 * 章の id）、`from` はその場面（物語の仕様 表3-1）。
 */
export type ChapterItem4 = {chapter: string; from: string};

/**
 * **章が渡す中身**（決定の記録 0092。0083 の 9 と 8 の一部を改めた）。趣味の中身はどれも物語で増え、レシピ屋で
 * 買う → 物語が進む → 増える（物語の仕様 VS-19 表4-0。登録は `items.ts`）。ここに載った中身だけは、
 * **渡す章が物語を兼ね**、レシピ屋に並べず、コインでも買えない（V-C03-7）。
 * - レシピ: 第3話の暗殺者のパスタ（シェフおじが渡す。VS-15）。はじめの配りもののレシピは K-66 が名指す
 *   （`cook.ts` の `starterRecipe`。VS-16）
 * - 行き先: はじめの行き先（都市の並びの頭。第2話のはじめての旅は、レシピ屋が出てくる第4話より前なので、
 *   第2話が物語を兼ねる。V-C02-2 の運営の読み）
 * - 料理: スフラキ（美食家の章の始まりにネクストレベルニキが渡す。第5話で美食家を選んだ人は第5話、名所写真家を
 *   選んだ人は美食家が開く第6話。`chapter` は第5話の美食家の枝を書き、第6話の分は骨組みが同じ手順を持つ。
 *   美食家を開いた時点で持っている料理が0だと、飲食店街の席が全部「準備中」のまま最初の食事に進めない。
 *   V-D06-5・決定の記録 0094）
 *
 * ほったらかしパンは、ここに載せない（第3話のあとレシピ屋に並び、買うと物語が始まる。VS-20・表4-1）。
 */
export const CHAPTER_ITEMS4: Readonly<{
  recipe: Readonly<Record<string, ChapterItem4>>;
  trip: Readonly<Record<string, ChapterItem4>>;
  dish: Readonly<Record<string, ChapterItem4>>;
}> = {
  recipe: {
    "assassins-pasta": {chapter: "c3",
      from: "第3話 暗殺者のパスタ。宿の台所のシェフおじが渡す（VS-15）"},
  },
  trip: {
    "tirana": {chapter: "c2",
      from: "第2話 結構好きかもしれん。乗り場のタカシおじさんと、はじめて旅に出る（表3-1）"},
  },
  dish: {
    "sufllaqe": {chapter: "c5g",
      from:
        "第5話（美食家）ビッグマック基準で115点。宿の前のネクストレベルニキが渡す（第6話で美食家が開く人は第6話。決定の記録 0094）"},
  },
};

/* ======================================================= ペット（段9。#1770） */

/**
 * 料理ごとの「ペットのご飯にできるか」の印（V-C08-7）。レシピの表（`cook.ts` の `RECIPES4`）が、
 * 料理ごとにこの印を持つ。**ここに無い料理は、ご飯にできない**（毎週足される料理は、印を付けるまで
 * 安全な側に倒す）。現実に猫や犬に与えてはいけない食材（玉ねぎ・長ねぎ・にんにく・チョコレート・
 * レーズン・唐辛子）を主に使う料理は `false`。`why` は、そう決めた材料（配信の作りかたと料理の記録
 * `site/content/recipes.ts` から取った）。
 */
export type PetFood4 = {ok: boolean; why: string};

/** **料理ごとの、ペットのご飯の印** */
export const PET_FOOD4: Readonly<Record<string, PetFood4>> = {
  "hottarakashi-bread": {ok: true, why: "小麦だけのパン"},
  "cheese-olive-focaccia": {ok: true, why: "小麦・オリーブ・チーズのパン"},
  "okonomiyaki": {ok: true, why: "キャベツ・小麦・卵・チーズ（玉ねぎ・にんにくなし）"},
  "acqua-pazza": {ok: false, why: "にんにくをオリーブオイルで炒め、唐辛子も入れた"},
  "assassins-pasta": {ok: false, why: "唐辛子で辛く焼くパスタ"},
  "choco-cheesecake": {ok: false, why: "チョコレート"},
  "chicken-cream-stew": {ok: false, why: "玉ねぎを煮込む"},
  "olive-margherita": {ok: false, why: "にんにくを炒めたソース"},
  "ajillo": {ok: false, why: "にんにくを主に使う"},
  "raisin-walnut-bread": {ok: false, why: "レーズン"},
  "tavce-gravce": {ok: false, why: "玉ねぎとスパイス"},
  "biryani": {ok: false, why: "玉ねぎとスパイス"},
  "chicken-couscous": {ok: false, why: "玉ねぎとスパイスのスープ"},
  "chicken-sukiyaki": {ok: false, why: "長ねぎと玉ねぎ"},
  "chicken-curry": {ok: false, why: "玉ねぎとスパイスのカレー"},
};

/**
 * ペットの芸（V-C08-8）。遊ぶ・芸の練習を K-50 の回数重ねると、上から順に1つずつ覚える。
 * 覚えた芸は、図鑑の「ペット」の部に `k:<ペット>.<芸>` で載る（表1-5）。
 */
export type PetTrick4 = {id: string; name: string};

/** **芸の並び**（覚える順） */
export const PET_TRICKS4: readonly PetTrick4[] = [
  {id: "sit", name: "おすわり"},
  {id: "paw", name: "おて"},
  {id: "highfive", name: "ハイタッチ"},
  {id: "spin", name: "くるりん"},
  {id: "roll", name: "ごろん"},
  {id: "jump", name: "ジャンプ"},
];
