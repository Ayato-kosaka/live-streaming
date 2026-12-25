/**
 * **手で直さない。正本は functions/src/game/v4/ の表と関数**（「ゲームの仕様」のページ `Rules4.tsx` の一覧。V-X04-1）
 *
 * `functions/tools/v4book.mjs --write`（`v4k.mjs --write` の終わりにも走る）が、サーバーの関数を呼んで写したもの。
 * ずれたら `functions/selftest/game_v4_pages_selftest.mjs` が落ちる。
 */

import type { Feature4 } from "./api4";

export type Rarity4 = "common" | "uncommon" | "rare";
/** 並びの番号は、趣味のレベル − 1（`cookStars`・`grace`・`meet`・`shots`・`editMin`・`trickNeed`）か、星 − 1（`sell`・`eat`・`edit`・`direct`・`stars`） */
export type Book4 = {
  foods: { id: string; name: string; gather: string[]; cities: string[]; buy: number | null; sell: number; dishes: number }[];
  /** `spots` は場所の数、`points` は同時に採れる数 */
  gather: { kind: string; food: string; verb: string; spots: number; points: number; name: string }[];
  /** `level`・`travel` は、レシピ屋に並ぶレベル（もらうレシピは null） */
  dishes: {
    id: string; name: string; level: number | null; uses: { id: string; name: string; n: number }[]; given: string | null; price: number | null;
    after: string | null; travel: number | null; sell: number[]; eat: number[]; pet: boolean;
  }[];
  cities: {
    id: string; name: string; level: number; given: string | null; price: number | null; only: string;
    cards: { id: string; name: string; share: number }[]; rares: { id: string; name: string; art: string | null }[];
  }[];
  /** 荷物の食材が、ちょうど `cities.cards` の割合になる個数（山札の枚数） */
  deck: number;
  rides: { id: string; name: string; level: number; min: number; items: number; coins: number }[];
  cookStars: number[][];
  tiers: { level: number; signals: number; sec: number }[];
  grace: number[];
  meals: {
    id: string; name: string; shop: string; city: string; photo: string; street: string; rarity: Rarity4; level: number;
    given: string | null; price: number | null;
  }[];
  streets: { id: string; name: string }[];
  /** 料理 → その通りの1席に出る割合（まだ出会えない料理は無い） */
  meet: Record<string, number>[];
  /** `need` は1人あたりの建てる量、`share` は全部の名所が撮れるときの出やすさ */
  landmarks: { id: string; name: string; country: string; rarity: Rarity4; level: number; need: number; share: number; likes: string[] }[];
  shots: { miss: number; stars: number[] }[];
  shotsPerTurn: number;
  /** `projects.need` の並び（島の人数） */
  people: number[];
  /** 島で遊んでいる人数に数える、直近の日数 */
  activeDays: number;
  projects: { kind: string; tier: number; count: string; need: number[] }[];
  weights: Record<string, number>;
  media: { kind: "video" | "photo"; rarity: Rarity4; edit: number[]; direct: number[] }[];
  editMin: number[];
  apps: { id: string; name: string; hobby: string; on: string; price: number; uses: number }[];
  market: { kinds: string[]; lots: number[]; buyMax: number; unclaimed: number; /** 手数料の最低額 */ feeMin: number };
  pets: { id: string; name: string; art: string; from: string }[];
  cares: { id: string; energy: number }[];
  tricks: string[];
  trickNeed: number[];
  /** 島民レベル − 1 の並び */
  staminaMax: number[];
  /** 休む場所で1戻るまで・空から満タンまでの秒（島民レベル1。何もしないときの戻りも足した速さ） */
  rest: { point: number; full: number };
  /** 料理を覚えている途中は、合図が押すまで消えないか */
  calm: boolean;
  features: { stage: string; id: Feature4 }[];
  chapters: { id: string; title: string; level: number; xp: number | null; coins: number | null }[];
  waits: { title: string; min: number }[];
  starter: { id: string; name: string } | null;
  /** `live` は、本番の設定で動いているか */
  jewel: { yen: number; days: number; live: boolean };
  ad: { waitSec: number; live: boolean };
  /** 付箋の特典が付く長さと、書いてあることの数（決定の記録 0138） */
  tip: { letters: number; parts: number };
};

export const BOOK4: Book4 = {
  foods: [
    {"id":"flour","name":"小麦","gather":["pick"],"cities":["ティラナ","ソフィア","ティミショアラ","ベオグラード"],"buy":16,"sell":4,"dishes":8},
    {"id":"onion","name":"玉ねぎ","gather":["dig"],"cities":["スコピエ","ソフィア","ブカレスト"],"buy":16,"sell":4,"dishes":4},
    {"id":"carrot","name":"にんじん","gather":["dig"],"cities":["ソフィア","ブカレスト"],"buy":16,"sell":4,"dishes":2},
    {"id":"potato","name":"じゃがいも","gather":["dig"],"cities":["スコピエ","ティミショアラ"],"buy":16,"sell":4,"dishes":1},
    {"id":"paprika","name":"パプリカ","gather":["pick"],"cities":["スコピエ","ソフィア","ティミショアラ"],"buy":16,"sell":4,"dishes":2},
    {"id":"spice","name":"スパイス","gather":["pick"],"cities":["ティラナ","スコピエ","ソフィア","ブカレスト"],"buy":16,"sell":4,"dishes":7},
    {"id":"garlic","name":"にんにく","gather":["dig"],"cities":["ティラナ","ティミショアラ","ベオグラード"],"buy":16,"sell":4,"dishes":1},
    {"id":"chicken","name":"鶏肉","gather":[],"cities":["スコピエ","ブカレスト"],"buy":null,"sell":15,"dishes":6},
    {"id":"olive","name":"オリーブ","gather":["shake"],"cities":["ティラナ","ベオグラード"],"buy":16,"sell":4,"dishes":6},
    {"id":"milk","name":"ミルクとチーズ","gather":[],"cities":["ティラナ","ティミショアラ"],"buy":null,"sell":15,"dishes":4},
    {"id":"tomato","name":"トマト","gather":["pick"],"cities":["ティラナ","スコピエ","ブカレスト","ベオグラード"],"buy":16,"sell":4,"dishes":5},
    {"id":"honey","name":"あまいもの","gather":["pick"],"cities":["ブカレスト","ティミショアラ","ベオグラード"],"buy":16,"sell":4,"dishes":2},
    {"id":"rice","name":"お米","gather":[],"cities":["ソフィア","ベオグラード"],"buy":null,"sell":15,"dishes":3},
    {"id":"albanian-cheese","name":"アルバニアのチーズ","gather":[],"cities":["ティラナ"],"buy":null,"sell":15,"dishes":1},
    {"id":"white-beans","name":"白インゲン豆","gather":[],"cities":["スコピエ"],"buy":null,"sell":15,"dishes":1},
    {"id":"bulgarian-yogurt","name":"ブルガリアのヨーグルト","gather":[],"cities":["ソフィア"],"buy":null,"sell":15,"dishes":1},
    {"id":"romanian-honey","name":"ルーマニアのはちみつ","gather":[],"cities":["ブカレスト"],"buy":null,"sell":15,"dishes":2},
    {"id":"sarmale-cabbage","name":"サルマーレのキャベツ","gather":[],"cities":["ティミショアラ"],"buy":null,"sell":15,"dishes":1},
    {"id":"danube-fish","name":"ドナウの川魚","gather":[],"cities":["ベオグラード"],"buy":null,"sell":15,"dishes":1},
  ],
  gather: [
    {"kind":"pick","food":"tomato","verb":"pick","spots":5,"points":4,"name":"トマト"},
    {"kind":"pick","food":"flour","verb":"pick","spots":6,"points":4,"name":"小麦"},
    {"kind":"pick","food":"paprika","verb":"pick","spots":2,"points":1,"name":"パプリカ"},
    {"kind":"pick","food":"honey","verb":"pick","spots":4,"points":3,"name":"あまいもの"},
    {"kind":"pick","food":"spice","verb":"pick","spots":3,"points":2,"name":"スパイス"},
    {"kind":"shake","food":"olive","verb":"shake","spots":4,"points":3,"name":"オリーブ"},
    {"kind":"shake","food":"potato","verb":"dig","spots":2,"points":1,"name":"じゃがいも"},
    {"kind":"shake","food":"carrot","verb":"dig","spots":2,"points":1,"name":"にんじん"},
    {"kind":"shake","food":"onion","verb":"dig","spots":1,"points":1,"name":"玉ねぎ"},
    {"kind":"shake","food":"garlic","verb":"dig","spots":1,"points":1,"name":"にんにく"},
  ],
  dishes: [
    {"id":"assassins-pasta","name":"暗殺者のパスタ","level":null,"uses":[{"id":"flour","name":"小麦","n":1},{"id":"tomato","name":"トマト","n":2},{"id":"spice","name":"スパイス","n":1},{"id":"olive","name":"オリーブ","n":1}],"given":"第3話","price":null,"after":null,"travel":null,"sell":[28,35,42,56,70],"eat":[30,33,36,40.5,45],"pet":false},
    {"id":"choco-cheesecake","name":"チョコチーズケーキ","level":4,"uses":[{"id":"milk","name":"ミルクとチーズ","n":1},{"id":"honey","name":"あまいもの","n":2},{"id":"albanian-cheese","name":"アルバニアのチーズ","n":1}],"given":null,"price":600,"after":null,"travel":1,"sell":[53,67,80,106,133],"eat":[24,26.4,28.8,32.4,36],"pet":false},
    {"id":"chicken-cream-stew","name":"チキンクリームシチュー","level":2,"uses":[{"id":"chicken","name":"鶏肉","n":1},{"id":"onion","name":"玉ねぎ","n":1},{"id":"potato","name":"じゃがいも","n":1},{"id":"milk","name":"ミルクとチーズ","n":1},{"id":"flour","name":"小麦","n":1}],"given":null,"price":300,"after":null,"travel":1,"sell":[59,74,88,118,147],"eat":[30,33,36,40.5,45],"pet":false},
    {"id":"cheese-olive-focaccia","name":"チーズオリーブフォカッチャ","level":2,"uses":[{"id":"flour","name":"小麦","n":2},{"id":"olive","name":"オリーブ","n":1},{"id":"milk","name":"ミルクとチーズ","n":1}],"given":null,"price":300,"after":null,"travel":1,"sell":[38,47,57,76,95],"eat":[24,26.4,28.8,32.4,36],"pet":true},
    {"id":"olive-margherita","name":"オリーブのマルゲリータ","level":3,"uses":[{"id":"flour","name":"小麦","n":1},{"id":"tomato","name":"トマト","n":1},{"id":"milk","name":"ミルクとチーズ","n":1},{"id":"olive","name":"オリーブ","n":1},{"id":"spice","name":"スパイス","n":1}],"given":null,"price":450,"after":null,"travel":1,"sell":[43,54,65,87,109],"eat":[30,33,36,40.5,45],"pet":false},
    {"id":"hottarakashi-bread","name":"ほったらかしパン","level":1,"uses":[{"id":"flour","name":"小麦","n":2}],"given":null,"price":150,"after":"第3話","travel":1,"sell":[11,14,17,22,28],"eat":[12,13.2,14.4,16.2,18],"pet":true},
    {"id":"ajillo","name":"アヒージョ","level":4,"uses":[{"id":"olive","name":"オリーブ","n":2},{"id":"chicken","name":"鶏肉","n":1},{"id":"garlic","name":"にんにく","n":1},{"id":"spice","name":"スパイス","n":1}],"given":null,"price":600,"after":"「ほったらかしパン」","travel":1,"sell":[43,54,65,87,109],"eat":[30,33,36,40.5,45],"pet":false},
    {"id":"raisin-walnut-bread","name":"レーズンくるみパン","level":null,"uses":[{"id":"flour","name":"小麦","n":2},{"id":"honey","name":"あまいもの","n":1}],"given":"はじめの配りもの","price":null,"after":null,"travel":null,"sell":[17,21,25,34,42],"eat":[18,19.8,21.6,24.3,27],"pet":false},
    {"id":"tavce-gravce","name":"白インゲンのトマトグラタン","level":2,"uses":[{"id":"onion","name":"玉ねぎ","n":1},{"id":"paprika","name":"パプリカ","n":1},{"id":"tomato","name":"トマト","n":1},{"id":"spice","name":"スパイス","n":2},{"id":"white-beans","name":"白インゲン豆","n":1}],"given":null,"price":300,"after":null,"travel":1,"sell":[49,61,74,98,123],"eat":[36,39.6,43.2,48.6,54],"pet":false},
    {"id":"biryani","name":"ビリヤニ","level":6,"uses":[{"id":"rice","name":"お米","n":2},{"id":"chicken","name":"鶏肉","n":1},{"id":"spice","name":"スパイス","n":2},{"id":"onion","name":"玉ねぎ","n":1},{"id":"bulgarian-yogurt","name":"ブルガリアのヨーグルト","n":1}],"given":null,"price":1000,"after":null,"travel":2,"sell":[101,126,151,202,252],"eat":[42,46.2,50.4,56.7,63],"pet":false},
    {"id":"chicken-couscous","name":"チキンクスクス","level":4,"uses":[{"id":"flour","name":"小麦","n":1},{"id":"chicken","name":"鶏肉","n":1},{"id":"carrot","name":"にんじん","n":1},{"id":"paprika","name":"パプリカ","n":1},{"id":"tomato","name":"トマト","n":1},{"id":"spice","name":"スパイス","n":1},{"id":"olive","name":"オリーブ","n":1}],"given":null,"price":600,"after":null,"travel":1,"sell":[55,68,82,109,137],"eat":[42,46.2,50.4,56.7,63],"pet":false},
    {"id":"chicken-sukiyaki","name":"鶏肉のすき焼き","level":5,"uses":[{"id":"chicken","name":"鶏肉","n":2},{"id":"onion","name":"玉ねぎ","n":2},{"id":"rice","name":"お米","n":1},{"id":"romanian-honey","name":"ルーマニアのはちみつ","n":1}],"given":null,"price":800,"after":null,"travel":3,"sell":[95,119,143,190,238],"eat":[36,39.6,43.2,48.6,54],"pet":false},
    {"id":"chicken-curry","name":"チキンカレー","level":5,"uses":[{"id":"chicken","name":"鶏肉","n":1},{"id":"carrot","name":"にんじん","n":1},{"id":"spice","name":"スパイス","n":2},{"id":"rice","name":"お米","n":1},{"id":"romanian-honey","name":"ルーマニアのはちみつ","n":1}],"given":null,"price":800,"after":null,"travel":3,"sell":[80,100,120,160,200],"eat":[36,39.6,43.2,48.6,54],"pet":false},
    {"id":"okonomiyaki","name":"ジョージア風お好み焼き","level":1,"uses":[{"id":"sarmale-cabbage","name":"サルマーレのキャベツ","n":2},{"id":"flour","name":"小麦","n":1}],"given":null,"price":150,"after":null,"travel":4,"sell":[48,59,71,95,119],"eat":[18,19.8,21.6,24.3,27],"pet":true},
    {"id":"acqua-pazza","name":"アクアパッツァ","level":2,"uses":[{"id":"danube-fish","name":"ドナウの川魚","n":2},{"id":"tomato","name":"トマト","n":1},{"id":"olive","name":"オリーブ","n":1}],"given":null,"price":300,"after":null,"travel":5,"sell":[53,67,80,106,133],"eat":[24,26.4,28.8,32.4,36],"pet":false},
  ],
  cities: [
    {"id":"tirana","name":"ティラナ","level":1,"given":"第2話","price":null,"only":"アルバニアのチーズ","cards":[{"id":"flour","name":"小麦","share":0.1},{"id":"tomato","name":"トマト","share":0.1},{"id":"spice","name":"スパイス","share":0.1},{"id":"olive","name":"オリーブ","share":0.1},{"id":"garlic","name":"にんにく","share":0.1},{"id":"albanian-cheese","name":"アルバニアのチーズ","share":0.3},{"id":"milk","name":"ミルクとチーズ","share":0.2}],"rares":[{"id":"kutsu","name":"ぼくのくつ","art":"rare-kutsu"},{"id":"dragon-shaver","name":"ドラゴンの髭剃り","art":"rare-dragon-shaver"}]},
    {"id":"skopje","name":"スコピエ","level":1,"given":null,"price":150,"only":"白インゲン豆","cards":[{"id":"paprika","name":"パプリカ","share":0.1},{"id":"tomato","name":"トマト","share":0.1},{"id":"spice","name":"スパイス","share":0.1},{"id":"onion","name":"玉ねぎ","share":0.1},{"id":"potato","name":"じゃがいも","share":0.1},{"id":"white-beans","name":"白インゲン豆","share":0.3},{"id":"chicken","name":"鶏肉","share":0.2}],"rares":[{"id":"gear","name":"ギア","art":"rare-gear"},{"id":"donabe","name":"豆の土鍋","art":"rare-donabe"}]},
    {"id":"sofia","name":"ソフィア","level":2,"given":null,"price":300,"only":"ブルガリアのヨーグルト","cards":[{"id":"spice","name":"スパイス","share":0.1},{"id":"paprika","name":"パプリカ","share":0.1},{"id":"flour","name":"小麦","share":0.1},{"id":"onion","name":"玉ねぎ","share":0.1},{"id":"carrot","name":"にんじん","share":0.1},{"id":"bulgarian-yogurt","name":"ブルガリアのヨーグルト","share":0.3},{"id":"rice","name":"お米","share":0.2}],"rares":[{"id":"boza","name":"ボザ","art":"rare-boza"},{"id":"strawberry-yogurt","name":"いちごヨーグルト","art":"rare-strawberry-yogurt"}]},
    {"id":"bucharest","name":"ブカレスト","level":3,"given":null,"price":450,"only":"ルーマニアのはちみつ","cards":[{"id":"honey","name":"あまいもの","share":0.1},{"id":"spice","name":"スパイス","share":0.1},{"id":"tomato","name":"トマト","share":0.1},{"id":"carrot","name":"にんじん","share":0.1},{"id":"onion","name":"玉ねぎ","share":0.1},{"id":"romanian-honey","name":"ルーマニアのはちみつ","share":0.3},{"id":"chicken","name":"鶏肉","share":0.2}],"rares":[{"id":"papanasi","name":"パパナシ","art":"rare-papanasi"},{"id":"ferriswheel","name":"観覧車","art":"rare-ferriswheel"}]},
    {"id":"timisoara","name":"ティミショアラ","level":4,"given":null,"price":600,"only":"サルマーレのキャベツ","cards":[{"id":"flour","name":"小麦","share":0.1},{"id":"honey","name":"あまいもの","share":0.1},{"id":"paprika","name":"パプリカ","share":0.1},{"id":"potato","name":"じゃがいも","share":0.1},{"id":"garlic","name":"にんにく","share":0.1},{"id":"sarmale-cabbage","name":"サルマーレのキャベツ","share":0.3},{"id":"milk","name":"ミルクとチーズ","share":0.2}],"rares":[{"id":"carousel","name":"回転木馬","art":"rare-carousel"}]},
    {"id":"belgrade","name":"ベオグラード","level":5,"given":null,"price":800,"only":"ドナウの川魚","cards":[{"id":"honey","name":"あまいもの","share":0.1},{"id":"flour","name":"小麦","share":0.1},{"id":"tomato","name":"トマト","share":0.1},{"id":"garlic","name":"にんにく","share":0.1},{"id":"olive","name":"オリーブ","share":0.1},{"id":"danube-fish","name":"ドナウの川魚","share":0.3},{"id":"rice","name":"お米","share":0.2}],"rares":[{"id":"commemorative-mic","name":"2000人記念のマイク","art":"rare-commemorative-mic"},{"id":"bananacake","name":"バナナケーキ","art":"rare-bananacake"}]},
  ],
  deck: 10,
  rides: [
    {"id":"walk","name":"徒歩","level":1,"min":10,"items":2,"coins":25},
    {"id":"bus","name":"市バス","level":1,"min":60,"items":5,"coins":45},
    {"id":"mini","name":"ミニバス","level":2,"min":180,"items":10,"coins":100},
    {"id":"flix","name":"FlixBus","level":4,"min":480,"items":18,"coins":220},
  ],
  cookStars: [
    [0.3,0.35,0.35,0,0],
    [0.27,0.35,0.38,0,0],
    [0.24,0.35,0.41,0,0],
    [0.21,0.35,0.25,0.19,0],
    [0.18,0.35,0.25,0.22,0],
    [0.15,0.35,0.25,0.145,0.105],
    [0.12,0.35,0.25,0.16,0.12],
    [0.09,0.35,0.25,0.175,0.135],
    [0.06,0.35,0.25,0.19,0.15],
    [0.03,0.35,0.25,0.205,0.165],
  ],
  tiers: [
    {"level":1,"signals":1,"sec":30},
    {"level":2,"signals":1,"sec":30},
    {"level":3,"signals":1,"sec":35},
    {"level":4,"signals":1,"sec":35},
    {"level":5,"signals":1,"sec":40},
    {"level":6,"signals":1,"sec":45},
  ],
  grace: [3,3.6,3.713,3.825,3.938,4.05,4.163,4.275,4.387,4.5],
  meals: [
    {"id":"sufllaqe","name":"スフラキ（ピタパンの包み）","shop":"料理通りのスフラキの店","city":"ティラナ","photo":"/travel/albania/tirana/sufllaqe-480.webp","street":"s1","rarity":"common","level":1,"given":"第5話","price":null},
    {"id":"bakery","name":"パンパンのパン","shop":"パン屋パンパン","city":"スコピエ","photo":"/travel/north-macedonia/skopje/panpan-480.webp","street":"s2","rarity":"common","level":1,"given":null,"price":100},
    {"id":"leca-chorba","name":"レンズ豆のスープ（チョルバ）","shop":"旧市街の裏通りの食堂","city":"スコピエ","photo":"/travel/north-macedonia/skopje/stray-cats-soup-480.webp","street":"s2","rarity":"common","level":1,"given":null,"price":100},
    {"id":"sarmale","name":"サルマーレ","shop":"ルーマニア料理の店","city":"ブカレスト","photo":"/travel/romania/bucharest/sarmale-plate-480.webp","street":"s3","rarity":"common","level":1,"given":null,"price":100},
    {"id":"papanasi","name":"パパナシ（揚げドーナツ）","shop":"パパナシの店","city":"ブカレスト","photo":"/guide/romania/bucharest/food-papanasi-400.webp","street":"s3","rarity":"common","level":1,"given":null,"price":100},
    {"id":"qofte","name":"ミートボールのスープ","shop":"大衆食堂ジェルトレ","city":"ティラナ","photo":"/travel/albania/tirana/soup-480.webp","street":"s1","rarity":"uncommon","level":2,"given":null,"price":200},
    {"id":"kebapi","name":"ケバピ（チェバピ）","shop":"食堂コスモス","city":"スコピエ","photo":"/travel/north-macedonia/skopje/kosmos-cevapi-480.webp","street":"s2","rarity":"uncommon","level":2,"given":null,"price":200},
    {"id":"doner","name":"ドネル・ケバブ","shop":"ハムザ・ドネル","city":"スコピエ","photo":"/guide/north-macedonia/skopje/food-doner-400.webp","street":"s2","rarity":"uncommon","level":2,"given":null,"price":200},
    {"id":"banitsa","name":"バニツァ","shop":"パン屋フレバー","city":"ソフィア","photo":"/travel/bulgaria/sofia/banitsa-pie-480.webp","street":"s3","rarity":"uncommon","level":2,"given":null,"price":200},
    {"id":"mekitsa","name":"メキツァ（揚げパン）","shop":"揚げパン専門店","city":"ソフィア","photo":"/travel/bulgaria/sofia/mekitsa-plate-480.webp","street":"s3","rarity":"uncommon","level":2,"given":null,"price":200},
    {"id":"byrek","name":"ほうれん草のパイ（ビュレク）","shop":"ティラナのパン屋","city":"ティラナ","photo":"/guide/albania/tirana/food-byrek-400.webp","street":"s1","rarity":"rare","level":4,"given":null,"price":400},
    {"id":"tavche","name":"タヴチェ・グラフチェ","shop":"食堂コスモス","city":"スコピエ","photo":"/travel/north-macedonia/skopje/kosmos-beans-480.webp","street":"s2","rarity":"rare","level":4,"given":null,"price":400},
    {"id":"musaka","name":"ムサカ","shop":"女性市場の食堂","city":"ソフィア","photo":"/travel/bulgaria/sofia/musaka-plate-480.webp","street":"s3","rarity":"rare","level":4,"given":null,"price":400},
  ],
  streets: [
    {"id":"s1","name":"ティラナの通り"},
    {"id":"s2","name":"スコピエの通り"},
    {"id":"s3","name":"ソフィアとブカレストの通り"},
  ],
  meet: [
    {"sufllaqe":1,"bakery":0.5,"leca-chorba":0.5,"sarmale":0.5,"papanasi":0.5},
    {"sufllaqe":0.5,"qofte":0.5,"kebapi":0.183333333333,"doner":0.183333333333,"bakery":0.316666666667,"leca-chorba":0.316666666667,"banitsa":0.183333333333,"mekitsa":0.183333333333,"sarmale":0.316666666667,"papanasi":0.316666666667},
    {"sufllaqe":0.5,"qofte":0.5,"kebapi":0.183333333333,"doner":0.183333333333,"bakery":0.316666666667,"leca-chorba":0.316666666667,"banitsa":0.183333333333,"mekitsa":0.183333333333,"sarmale":0.316666666667,"papanasi":0.316666666667},
    {"byrek":0.146428571429,"sufllaqe":0.461904761905,"qofte":0.391666666667,"kebapi":0.171010458839,"tavche":0.060475708502,"doner":0.171010458839,"bakery":0.29875168691,"leca-chorba":0.29875168691,"banitsa":0.171010458839,"musaka":0.060475708502,"mekitsa":0.171010458839,"sarmale":0.29875168691,"papanasi":0.29875168691},
    {"byrek":0.172290110325,"sufllaqe":0.454443509952,"qofte":0.373266379723,"kebapi":0.168289886214,"tavche":0.073860102162,"doner":0.168289886214,"bakery":0.294780062705,"leca-chorba":0.294780062705,"banitsa":0.168289886214,"musaka":0.073860102162,"mekitsa":0.168289886214,"sarmale":0.294780062705,"papanasi":0.294780062705},
    {"byrek":0.195238095238,"sufllaqe":0.447619047619,"qofte":0.357142857143,"kebapi":0.165695415695,"tavche":0.0866355866356,"doner":0.165695415695,"bakery":0.290986790987,"leca-chorba":0.290986790987,"banitsa":0.165695415695,"musaka":0.0866355866356,"mekitsa":0.165695415695,"sarmale":0.290986790987,"papanasi":0.290986790987},
    {"byrek":0.215718403285,"sufllaqe":0.441360340085,"qofte":0.34292125663,"kebapi":0.163219289055,"tavche":0.098838946808,"doner":0.163219289055,"bakery":0.287361237541,"leca-chorba":0.287361237541,"banitsa":0.163219289055,"musaka":0.098838946808,"mekitsa":0.163219289055,"sarmale":0.287361237541,"papanasi":0.287361237541},
    {"byrek":0.234090909091,"sufllaqe":0.435606060606,"qofte":0.330303030303,"kebapi":0.160854341737,"tavche":0.110504201681,"doner":0.160854341737,"bakery":0.283893557423,"leca-chorba":0.283893557423,"banitsa":0.160854341737,"musaka":0.110504201681,"mekitsa":0.160854341737,"sarmale":0.283893557423,"papanasi":0.283893557423},
    {"byrek":0.250649350649,"sufllaqe":0.430303030303,"qofte":0.319047619048,"kebapi":0.15859394864,"tavche":0.121662852784,"doner":0.15859394864,"bakery":0.280574624968,"leca-chorba":0.280574624968,"banitsa":0.15859394864,"musaka":0.121662852784,"mekitsa":0.15859394864,"sarmale":0.280574624968,"papanasi":0.280574624968},
    {"byrek":0.265635898628,"sufllaqe":0.425404944587,"qofte":0.308959156785,"kebapi":0.15643197565,"tavche":0.132344106692,"doner":0.15643197565,"bakery":0.277395971004,"leca-chorba":0.277395971004,"banitsa":0.15643197565,"musaka":0.132344106692,"mekitsa":0.15643197565,"sarmale":0.277395971004,"papanasi":0.277395971004},
  ],
  landmarks: [
    {"id":"white-stairs","name":"ピラミッドの白い大階段","country":"アルバニア","rarity":"common","level":1,"need":750,"share":0.0594059405941,"likes":["暗殺者のパスタ","チョコチーズケーキ","スフラキ（ピタパンの包み）","ほうれん草のパイ（ビュレク）","ティラナ","オリーブ","にんにく"]},
    {"id":"river-galleon","name":"川に浮かぶ木の帆船","country":"北マケドニア","rarity":"common","level":1,"need":900,"share":0.0594059405941,"likes":["レーズンくるみパン","チーズオリーブフォカッチャ","パンパンのパン","ミートボールのスープ","スコピエ","あまいもの","玉ねぎ","ピラミッドの白い大階段の写真"]},
    {"id":"queue-diner","name":"行列の食堂","country":"北マケドニア","rarity":"uncommon","level":2,"need":1300,"share":0.029702970297,"likes":["ほったらかしパン","白インゲンのトマトグラタン","タヴチェ・グラフチェ","ケバピ（チェバピ）","スコピエ","トマト","パプリカ","ピラミッドの白い大階段の写真"]},
    {"id":"statue-bridge","name":"銅像の橋","country":"北マケドニア","rarity":"common","level":2,"need":1500,"share":0.0594059405941,"likes":["暗殺者のパスタ","オリーブのマルゲリータ","ドネル・ケバブ","メキツァ（揚げパン）","ソフィア","小麦","にんじん","ピラミッドの白い大階段の写真"]},
    {"id":"city-arch","name":"凱旋門","country":"北マケドニア","rarity":"uncommon","level":3,"need":1800,"share":0.029702970297,"likes":["レーズンくるみパン","チキンクリームシチュー","レンズ豆のスープ（チョルバ）","スフラキ（ピタパンの包み）","ティラナ","オリーブ","じゃがいも","ピラミッドの白い大階段の写真"]},
    {"id":"hill-fortress","name":"丘の砦","country":"北マケドニア","rarity":"common","level":3,"need":2100,"share":0.0594059405941,"likes":["ほったらかしパン","チーズオリーブフォカッチャ","パンパンのパン","ほうれん草のパイ（ビュレク）","スコピエ","あまいもの","にんにく","川に浮かぶ木の帆船の写真"]},
    {"id":"canyon-boathouse","name":"渓谷の船着き場","country":"北マケドニア","rarity":"uncommon","level":4,"need":2400,"share":0.029702970297,"likes":["レーズンくるみパン","アクアパッツァ","ケバピ（チェバピ）","ミートボールのスープ","ベオグラード","トマト","玉ねぎ","行列の食堂の写真"]},
    {"id":"terrace-cafe","name":"並木のテラスカフェ","country":"北マケドニア","rarity":"rare","level":4,"need":2700,"share":0.00990099009901,"likes":["ほったらかしパン","アヒージョ","タヴチェ・グラフチェ","バニツァ","スコピエ","小麦","パプリカ","銅像の橋の写真"]},
    {"id":"honey-fair","name":"はちみつ祭りの屋台","country":"北マケドニア","rarity":"common","level":5,"need":2700,"share":0.0594059405941,"likes":["レーズンくるみパン","オリーブのマルゲリータ","ドネル・ケバブ","スフラキ（ピタパンの包み）","ティラナ","あまいもの","じゃがいも","凱旋門の写真"]},
    {"id":"spice-market","name":"スパイスとオリーブの大市場","country":"北マケドニア","rarity":"common","level":5,"need":2700,"share":0.0594059405941,"likes":["暗殺者のパスタ","白インゲンのトマトグラタン","レンズ豆のスープ（チョルバ）","ほうれん草のパイ（ビュレク）","スコピエ","オリーブ","スパイス","丘の砦の写真"]},
    {"id":"mountain-cookie-stand","name":"山の中腹のクッキー屋台","country":"北マケドニア","rarity":"uncommon","level":6,"need":2700,"share":0.029702970297,"likes":["ほったらかしパン","チョコチーズケーキ","パンパンのパン","ミートボールのスープ","ティラナ","小麦","にんじん","渓谷の船着き場の写真"]},
    {"id":"yogurt-shop","name":"ヨーグルトの店","country":"ブルガリア","rarity":"common","level":6,"need":2700,"share":0.0594059405941,"likes":["レーズンくるみパン","ビリヤニ","バニツァ","ケバピ（チェバピ）","ソフィア","トマト","玉ねぎ","並木のテラスカフェの写真"]},
    {"id":"xmas-market-theatre","name":"劇場前のクリスマスマーケット","country":"ブルガリア","rarity":"uncommon","level":7,"need":2700,"share":0.029702970297,"likes":["ほったらかしパン","チキンクリームシチュー","ムサカ","ドネル・ケバブ","ソフィア","あまいもの","にんにく","はちみつ祭りの屋台の写真"]},
    {"id":"mineral-baths","name":"黄色い湯の館","country":"ブルガリア","rarity":"common","level":7,"need":2700,"share":0.0594059405941,"likes":["暗殺者のパスタ","アクアパッツァ","メキツァ（揚げパン）","レンズ豆のスープ（チョルバ）","ベオグラード","オリーブ","パプリカ","スパイスとオリーブの大市場の写真"]},
    {"id":"column-theatre","name":"柱の劇場","country":"ブルガリア","rarity":"uncommon","level":8,"need":2700,"share":0.029702970297,"likes":["レーズンくるみパン","アヒージョ","バニツァ","スフラキ（ピタパンの包み）","ティラナ","小麦","じゃがいも","山の中腹のクッキー屋台の写真"]},
    {"id":"xmas-market-big","name":"スケート場のクリスマスマーケット","country":"ブルガリア","rarity":"rare","level":8,"need":2700,"share":0.00990099009901,"likes":["ほったらかしパン","ビリヤニ","ムサカ","ほうれん草のパイ（ビュレク）","ソフィア","トマト","スパイス","ヨーグルトの店の写真"]},
    {"id":"oldtown-terrace","name":"旧市街の冬のテラス食堂","country":"ルーマニア","rarity":"common","level":9,"need":2700,"share":0.0594059405941,"likes":["レーズンくるみパン","チキンクスクス","サルマーレ","ミートボールのスープ","ブカレスト","あまいもの","にんじん","劇場前のクリスマスマーケットの写真"]},
    {"id":"drip-coffee","name":"ドリップコーヒーの店","country":"ルーマニア","rarity":"common","level":9,"need":2700,"share":0.0594059405941,"likes":["暗殺者のパスタ","チキンカレー","パパナシ（揚げドーナツ）","パンパンのパン","ブカレスト","オリーブ","にんにく","黄色い湯の館の写真"]},
    {"id":"light-bookstore","name":"光の本屋","country":"ルーマニア","rarity":"uncommon","level":10,"need":2700,"share":0.029702970297,"likes":["レーズンくるみパン","チョコチーズケーキ","メキツァ（揚げパン）","ケバピ（チェバピ）","ティラナ","小麦","パプリカ","柱の劇場の写真"]},
    {"id":"ferris-wheel","name":"観覧車","country":"ルーマニア","rarity":"common","level":10,"need":2700,"share":0.0594059405941,"likes":["ほったらかしパン","鶏肉のすき焼き","ムサカ","ほうれん草のパイ（ビュレク）","ソフィア","トマト","玉ねぎ","スケート場のクリスマスマーケットの写真"]},
    {"id":"space-capsule","name":"宇宙カプセルの博物館","country":"ルーマニア","rarity":"uncommon","level":10,"need":2700,"share":0.029702970297,"likes":["暗殺者のパスタ","チキンクスクス","ドネル・ケバブ","レンズ豆のスープ（チョルバ）","ブカレスト","あまいもの","スパイス","旧市街の冬のテラス食堂の写真"]},
    {"id":"sarmale-diner","name":"サルマーレの食堂","country":"ルーマニア","rarity":"common","level":10,"need":2700,"share":0.0594059405941,"likes":["ほったらかしパン","ジョージア風お好み焼き","サルマーレ","パパナシ（揚げドーナツ）","ブカレスト","ティミショアラ","オリーブ","じゃがいも","ドリップコーヒーの店の写真"]},
    {"id":"cobble-street","name":"石畳の飲み屋通り","country":"セルビア","rarity":"uncommon","level":10,"need":2700,"share":0.029702970297,"likes":["レーズンくるみパン","アクアパッツァ","ケバピ（チェバピ）","ミートボールのスープ","ベオグラード","スコピエ","小麦","にんにく","光の本屋の写真"]},
  ],
  shots: [
    {"miss":0.39,"stars":[0.1647,0.183,0.2623,0,0]},
    {"miss":0.36,"stars":[0.16512,0.192,0.28288,0,0]},
    {"miss":0.33,"stars":[0.16482,0.201,0.30418,0,0]},
    {"miss":0.3,"stars":[0.1638,0.21,0.175,0.1512,0]},
    {"miss":0.27,"stars":[0.16206,0.219,0.1825,0.16644,0]},
    {"miss":0.24,"stars":[0.1596,0.228,0.19,0.1216,0.0608]},
    {"miss":0.21,"stars":[0.15642,0.237,0.1975,0.13114,0.06794]},
    {"miss":0.18,"stars":[0.15252,0.246,0.205,0.14104,0.07544]},
    {"miss":0.15,"stars":[0.1479,0.255,0.2125,0.1513,0.0833]},
    {"miss":0.12,"stars":[0.14256,0.264,0.22,0.16192,0.09152]},
  ],
  shotsPerTurn: 3,
  people: [1,3,5,10],
  activeDays: 7,
  projects: [
    {"kind":"editSlot","tier":3,"count":"edit","need":[39,117,195,390]},
    {"kind":"editSlot","tier":4,"count":"edit","need":[78,234,390,780]},
    {"kind":"editSlot","tier":5,"count":"edit","need":[157,471,785,1570]},
    {"kind":"editSlot","tier":6,"count":"edit","need":[313,939,1565,3130]},
    {"kind":"stove","tier":2,"count":"cook","need":[23,69,115,230]},
    {"kind":"stove","tier":3,"count":"cook","need":[54,162,270,540]},
    {"kind":"stove","tier":4,"count":"cook","need":[84,252,420,840]},
    {"kind":"tripSlot","tier":2,"count":"trip","need":[12,36,60,120]},
    {"kind":"tripSlot","tier":3,"count":"trip","need":[37,111,185,370]},
  ],
  weights: {"cook":5,"trip":5,"dine":5,"photo":5,"edit":5,"gather":1,"pet":1},
  media: [
    {"kind":"video","rarity":"common","edit":[16,20,24,32,40],"direct":[6,8,10,13,16]},
    {"kind":"video","rarity":"uncommon","edit":[21,26,31,42,52],"direct":[8,10,12,17,21]},
    {"kind":"video","rarity":"rare","edit":[27,34,41,54,68],"direct":[11,14,16,22,27]},
    {"kind":"photo","rarity":"common","edit":[16,20,24,32,40],"direct":[6,8,10,13,16]},
    {"kind":"photo","rarity":"uncommon","edit":[21,26,31,42,52],"direct":[8,10,12,17,21]},
    {"kind":"photo","rarity":"rare","edit":[27,34,41,54,68],"direct":[11,14,16,22,27]},
  ],
  editMin: [10,9.5,9,8.5,8,7.5,7,6.5,6,6],
  apps: [
    {"id":"spelieve","name":"スペリーブ","hobby":"travel","on":"trip","price":150,"uses":1},
    {"id":"nanikore","name":"なにこれオーディオガイド","hobby":"photo","on":"shot","price":200,"uses":5},
    {"id":"nanitabeyo","name":"なに食べよ","hobby":"gourmet","on":"seat","price":150,"uses":4},
  ],
  market: {"kinds":["食材","料理","動画素材","写真素材","珍品"],"lots":[1,3,5,10],"buyMax":10,"unclaimed":20,"feeMin":1},
  pets: [
    {"id":"pipo-castle","name":"城主のピポ","art":"pet-pipo-castle","from":"11月のブラン城"},
    {"id":"kuro","name":"まじょのクロ","art":"pet-kuro","from":"10月のハロウィン"},
    {"id":"kuro-bell","name":"すずのクロ","art":"pet-kuro-bell","from":"10月のおかしバケツ"},
    {"id":"pipo-xmas","name":"サンタのピポ","art":"pet-pipo-xmas","from":"12月のクリスマス"},
  ],
  cares: [
    {"id":"pet","energy":0},
    {"id":"feed","energy":0},
    {"id":"bath","energy":0},
    {"id":"play","energy":20},
    {"id":"trick","energy":25},
    {"id":"walk","energy":0},
  ],
  tricks: ["おすわり","おて","ハイタッチ","くるりん","ごろん","ジャンプ"],
  trickNeed: [12,11,10,9,8,7,6,6,6,6],
  staminaMax: [100,105,110,115,120,125,130,135,140,145,150,150,150,150,150,150,150,150,150,150],
  rest: {"point":9.375,"full":937.5},
  calm: false,
  features: [
    {"stage":"travel","id":"gather"},
    {"stage":"cook","id":"book"},
    {"stage":"cook","id":"wear"},
    {"stage":"cook","id":"store"},
    {"stage":"cook","id":"market"},
    {"stage":"cook","id":"recipe"},
    {"stage":"choice","id":"rest"},
    {"stage":"choice","id":"edit"},
    {"stage":"choice","id":"daily"},
    {"stage":"remaining","id":"buffs"},
    {"stage":"pet","id":"pet-wear"},
  ],
  chapters: [
    {"id":"c1","title":"第1話 アルバニアにつきました","level":1,"xp":null,"coins":null},
    {"id":"c2","title":"第2話 結構好きかもしれん","level":1,"xp":null,"coins":null},
    {"id":"c3","title":"第3話 暗殺者のパスタ","level":2,"xp":null,"coins":null},
    {"id":"c4","title":"第4話 ネクストレベル","level":2,"xp":null,"coins":null},
    {"id":"c5g","title":"第5話（美食家）ビッグマック基準で115点","level":3,"xp":null,"coins":null},
    {"id":"c5p","title":"第5話（名所写真家）夕日の大階段","level":3,"xp":null,"coins":null},
    {"id":"c6","title":"第6話 最後の1席","level":4,"xp":null,"coins":null},
    {"id":"c7","title":"第7話 弟頑張れ","level":5,"xp":null,"coins":null},
    {"id":"c8","title":"第8話 今まで見た夕日の中で一番","level":6,"xp":100,"coins":200},
    {"id":"c9","title":"第9話 世界は狭いなあ","level":7,"xp":100,"coins":200},
  ],
  waits: [
    {"title":"ほったらかしパン","min":480},
    {"title":"ほったらかしパン","min":120},
    {"title":"チョコチーズケーキ","min":10},
    {"title":"チーズオリーブフォカッチャ","min":180},
    {"title":"白インゲンのトマトグラタン","min":480},
    {"title":"ビリヤニ","min":480},
    {"title":"チキンクスクス","min":10},
    {"title":"ジョージア風お好み焼き","min":480},
  ],
  starter: {"id":"raisin-walnut-bread","name":"レーズンくるみパン"},
  jewel: {"yen":100,"days":180,"live":false},
  ad: {"waitSec":15,"live":false},
  tip: {"letters":30,"parts":2},
};
