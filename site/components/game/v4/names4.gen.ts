/* eslint-disable */
/**
 * **手で直さない。** 正本は `functions/src/game/v4/content4.ts`（都市・都市でしか出ない食材・新しい珍品）と
 * `tools/game/quiz/stock/*.json`（お店の料理）。
 *
 * `functions/tools/v4names.mjs --write` が、名前と写真の道だけを写したもの。ずれたら
 * `site/selftest/gamev4_named_selftest.mjs` が落ちる。読むのは `name4.ts` だけ（画面は `nameOfKey4` を呼ぶ）。
 */

/** 都市の名前 */
export const CITY_NAME4: Readonly<Record<string, string>> = {
  "tirana": "ティラナ",
  "skopje": "スコピエ",
  "sofia": "ソフィア",
  "bucharest": "ブカレスト",
  "timisoara": "ティミショアラ",
  "belgrade": "ベオグラード",
};

/** 都市でしか出ない食材の名前 */
export const CITY_FOOD_NAME4: Readonly<Record<string, string>> = {
  "albanian-cheese": "アルバニアのチーズ",
  "white-beans": "白インゲン豆",
  "bulgarian-yogurt": "ブルガリアのヨーグルト",
  "romanian-honey": "ルーマニアのはちみつ",
  "sarmale-cabbage": "サルマーレのキャベツ",
  "danube-fish": "ドナウの川魚",
};

/** 新しい珍品の名前（いまの3つは `content/game.ts` の `RARE_ITEMS`） */
export const RARE_NAME4: Readonly<Record<string, string>> = {
  "papanasi": "パパナシ",
  "carousel": "回転木馬",
  "commemorative-mic": "2000人記念のマイク",
  "boza": "ボザ",
  "kutsu": "ぼくのくつ",
  "donabe": "豆の土鍋",
  "ferriswheel": "観覧車",
  "bananacake": "バナナケーキ",
};

/** お店の料理の名前と写真 */
export const EAT_NAME4: Readonly<Record<string, { name: string; photo: string }>> = {
  "byrek": {"name":"ほうれん草のパイ（ビュレク）","photo":"/guide/albania/tirana/food-byrek-400.webp"},
  "sufllaqe": {"name":"スフラキ（ピタパンの包み）","photo":"/travel/albania/tirana/sufllaqe-480.webp"},
  "qofte": {"name":"ミートボールのスープ","photo":"/travel/albania/tirana/soup-480.webp"},
  "kebapi": {"name":"ケバピ（チェバピ）","photo":"/travel/north-macedonia/skopje/kosmos-cevapi-480.webp"},
  "tavche": {"name":"タヴチェ・グラフチェ","photo":"/travel/north-macedonia/skopje/kosmos-beans-480.webp"},
  "doner": {"name":"ドネル・ケバブ","photo":"/guide/north-macedonia/skopje/food-doner-400.webp"},
  "bakery": {"name":"パンパンのパン","photo":"/travel/north-macedonia/skopje/panpan-480.webp"},
  "leca-chorba": {"name":"レンズ豆のスープ（チョルバ）","photo":"/travel/north-macedonia/skopje/stray-cats-soup-480.webp"},
  "banitsa": {"name":"バニツァ","photo":"/travel/bulgaria/sofia/banitsa-pie-480.webp"},
  "musaka": {"name":"ムサカ","photo":"/travel/bulgaria/sofia/musaka-plate-480.webp"},
  "mekitsa": {"name":"メキツァ（揚げパン）","photo":"/travel/bulgaria/sofia/mekitsa-plate-480.webp"},
  "sarmale": {"name":"サルマーレ","photo":"/travel/romania/bucharest/sarmale-plate-480.webp"},
  "papanasi": {"name":"パパナシ（揚げドーナツ）","photo":"/guide/romania/bucharest/food-papanasi-400.webp"},
};
