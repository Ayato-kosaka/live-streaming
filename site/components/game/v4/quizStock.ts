/**
 * **美食家のクイズの、試作の問題の在庫（4品・32問）。**
 *
 * 出どころは配信の議事録（`streams/` の下の `.md`）と、島の中身のファイル（`site/content/` の街のガイドと記事）。
 * 1問ごとに根拠（ファイルと節、配信の video_id）を持ち、正しい項目は根拠に書いてあること、
 * 誤りの項目は根拠で否定できること（ほかの日・ほかの店・ほかの料理のことや、根拠と食い違うこと）だけを置く（V-C05-6・V-C05-7）。
 * 視聴者さんの素性（名前・ハンドル・チャット本文）は、問題にも選択肢にもヒントにも入れない。
 *
 * 店と料理は、あやとが配信で実際に食べたものだけ（V-C04-1）。絵は、島の街のガイドに載せている
 * あやと島カードの写真（`kind: "card"`。人を合成していない写真）を使う（V-C04-8）。
 *
 * 本番の在庫は、運営の目の確認を通したものだけを入れる（V-C05-7）。ここは試作の在庫で、機械の検査は
 * `site/selftest/gamev4_selftest.mjs` が通す。
 */

import type { Question, QuizDish } from "./quiz";

const KOSMOS = "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md";
const SKOPJE = "site/content/guidebook/north-macedonia-skopje.ts";
const BANITSA = "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md";
const SOFIA = "site/content/guidebook/bulgaria-sofia.ts";
const SOFIA_WENT = "site/content/guidebook/bulgaria-sofia-went.ts";
const MUSAKA = "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md";
const SARMALE = "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md";
const SARMALE_ARTICLE = "site/content/travel/romania/bucharest-sarmale.ts";
const BUCHAREST = "site/content/guidebook/romania-bucharest.ts";

export const QUIZ_DISHES: readonly QuizDish[] = [
  {
    id: "tavche",
    name: "タヴチェ・グラフチェ",
    shop: "食堂コスモス",
    city: "スコピエ",
    date: "2026-10-14",
    v: "UQdkUSro9Ck",
    photo: "/travel/north-macedonia/skopje/kosmos-beans-480.webp",
    card: true,
    intro: "北マケドニアの豆の料理。土鍋に入れて焼き、そのまま出てくる。",
    memory: "行列に並んで入った旧市街の食堂で、チェバピと一緒に頼んだ豆の煮込み。",
  },
  {
    id: "banitsa",
    name: "バニツァ",
    shop: "パン屋フレバー",
    city: "ソフィア",
    date: "2026-11-15",
    v: "hJ6vFAGX3rI",
    photo: "/travel/bulgaria/sofia/banitsa-pie-480.webp",
    card: true,
    intro: "薄いパイ生地に白チーズと卵を挟んで焼く、ブルガリアの朝の定番。",
    memory: "元モスクの教会に寄ってから、パン屋の2階で食べたバニツァ。",
  },
  {
    id: "musaka",
    name: "ムサカ",
    shop: "女性市場の食堂",
    city: "ソフィア",
    date: "2026-11-17",
    v: "aGOz5otlEs8",
    photo: "/travel/bulgaria/sofia/musaka-plate-480.webp",
    card: true,
    intro: "ブルガリアの家庭料理。挽き肉とじゃがいもに、ヨーグルトと卵のソースをのせて焼く。",
    memory: "スープの店をあきらめて、市場の中の食堂でありついた念願のムサカ。",
  },
  {
    id: "sarmale",
    name: "サルマーレ",
    shop: "ルーマニア料理の店",
    city: "ブカレスト",
    date: "2026-12-04",
    v: "NecEObN9ZA0",
    photo: "/travel/romania/bucharest/sarmale-plate-480.webp",
    card: true,
    intro: "ルーマニアのロールキャベツ。キャベツかぶどうの葉で、挽き肉と米を包んで煮込む。",
    memory: "登録者2000人のお祝いに、小さな新しい店で食べたサルマーレ。",
  },
];

export const QUIZ_STOCK: readonly Question[] = [
  /* ---- タヴチェ・グラフチェ（食堂コスモス・スコピエ・2026-10-14） ---- */
  {
    id: "tavche-a1",
    dish: "tavche",
    kind: "A",
    q: "コスモスの豆の煮込みの、味の決め手になっていたものは？",
    right: ["トマト", "チーズ", "大きい豆"],
    wrong: ["しょうゆ", "ココナッツミルク", "えび", "りんご", "チョコレート"],
    hint: "トマトとチーズでクリーミーになった、大きい豆の煮込みだった。",
    src: [{ file: KOSMOS, sec: "[0:56:00] 食堂「コスモス」", v: "UQdkUSro9Ck", t: 4260 }],
  },
  {
    id: "tavche-a2",
    dish: "tavche",
    kind: "A",
    q: "あやとは、コスモスの豆の煮込みを何にたとえた？",
    right: ["トマトパスタとクリームパスタを合わせた味", "豆のグラタン"],
    wrong: ["カレーライス", "みそ汁", "ラーメン", "肉じゃが", "おでん"],
    hint: "パスタ2つを合わせたような味で、グラタンの豆版だと言っていた。",
    src: [
      { file: KOSMOS, sec: "[0:56:00] 食堂「コスモス」", v: "UQdkUSro9Ck", t: 4260 },
      { file: SKOPJE, sec: "items: tavche（went.story）", v: "UQdkUSro9Ck", t: 4470 },
    ],
  },
  {
    id: "tavche-a3",
    dish: "tavche",
    kind: "A",
    q: "タヴチェ・グラフチェは、どんな料理？",
    right: ["豆の料理", "土鍋に入れて焼く", "北マケドニアの国民食とされる"],
    wrong: ["生の魚をのせる", "油で揚げる", "冷やして食べるデザート", "パイ生地で包む", "炭火の串焼き"],
    hint: "名前は「土鍋に入った豆」という意味。焼いた土鍋のまま出てくる。",
    src: [{ file: SKOPJE, sec: "items: tavche（body）" }],
  },
  {
    id: "tavche-b1",
    dish: "tavche",
    kind: "B",
    q: "食堂コスモスに入るまでのことで、正しいものは？",
    right: ["前の日に目を付けていた", "行列に並んで待った"],
    wrong: ["予約して入った", "空いている席にすぐ座れた", "閉まっていて次の日に出直した", "店の前に誰も並んでいなかった"],
    hint: "前の日に見つけた店。着いたら先に2組が並んでいて、しばらく待った。",
    src: [{ file: KOSMOS, sec: "[0:56:00] 食堂「コスモス」", v: "UQdkUSro9Ck", t: 3360 }],
  },
  {
    id: "tavche-b2",
    dish: "tavche",
    kind: "B",
    q: "コスモスで、あやとのテーブルに出てきたものは？",
    right: ["チェバピ5本", "豆の煮込み", "無料のパン"],
    wrong: ["梨ジュース", "白いご飯", "パプリカのグリル", "スープ"],
    hint: "頼んだのは肉の料理と豆の料理の2つ。飲みものは高くて見送り、白いご飯は相席の人のもの。",
    src: [{ file: KOSMOS, sec: "[0:56:00] 食堂「コスモス」", v: "UQdkUSro9Ck", t: 3360 }],
  },
  {
    id: "tavche-b3",
    dish: "tavche",
    kind: "B",
    q: "コスモスの料理について、あやとが言ったことは？",
    right: ["出てくるのが「吉野家より早い」", "チェバピは「バーベキューのソーセージ」", "豆の煮込みは「すごい当たり」"],
    wrong: ["料理が出るまで30分かかった", "豆が硬くて食べにくかった", "量が少なくて足りなかった", "チェバピは魚のような味"],
    hint: "注文してすぐに料理が来て、どちらもおいしく、おなかいっぱいになった。",
    src: [
      { file: KOSMOS, sec: "[0:56:00] 食堂「コスモス」", v: "UQdkUSro9Ck", t: 4260 },
      { file: KOSMOS, sec: "[1:34:00] 今週の予定", v: "UQdkUSro9Ck" },
    ],
  },
  {
    id: "tavche-b4",
    dish: "tavche",
    kind: "B",
    q: "この配信の日、コスモスへ行く前にあったことは？",
    right: ["砂ぼこりのような霧を浴びて、服がドロドロになった", "審査に出したLINEスタンプを少し見せた"],
    wrong: ["雨で旧市街を歩けなかった", "お城の中を見学した", "クッキングで料理を作った", "バスで別の国へ移動した"],
    hint: "雨のあとの晴れた旧市街を歩いた日。高台で何かを浴びて、そのあとグッズの話もした。",
    src: [
      { file: KOSMOS, sec: "ひとことで", v: "UQdkUSro9Ck" },
      { file: KOSMOS, sec: "[0:13:00] 高台と砂ぼこりの霧", v: "UQdkUSro9Ck", t: 780 },
      { file: KOSMOS, sec: "[0:38:00] LINEスタンプちら見せ", v: "UQdkUSro9Ck", t: 2280 },
    ],
  },
  {
    id: "tavche-b5",
    dish: "tavche",
    kind: "B",
    q: "食堂コスモスについて、配信で分かったことは？",
    right: ["支払いは現金だけ", "スコピエの旧市街にある", "お客さんがどんどん来る"],
    wrong: ["カードしか使えない", "ホテルの中のレストラン", "海辺の町にある", "お客さんがほとんど来ない"],
    hint: "旧市街の人気の食堂。食べているあいだも次々と人が入ってきた。お金は現金で。",
    src: [
      { file: KOSMOS, sec: "[0:56:00] 食堂「コスモス」", v: "UQdkUSro9Ck", t: 3360 },
      { file: SKOPJE, sec: "items: tavche（facts どこで）" },
    ],
  },

  /* ---- バニツァ（パン屋フレバー・ソフィア・2026-11-15） ---- */
  {
    id: "banitsa-a1",
    dish: "banitsa",
    kind: "A",
    q: "あやとが選んだバニツァに入っていたものは？",
    right: ["チーズ", "卵"],
    wrong: ["アップルシナモン", "くるみ", "ポテト", "ほうれん草", "挽き肉"],
    hint: "いろいろ並んでいた中から、定番らしいものを選んだ。",
    src: [{ file: BANITSA, sec: "[0:30:30] パン屋「フレバー」でバニツァ選び", v: "hJ6vFAGX3rI", t: 1830 }],
  },
  {
    id: "banitsa-a2",
    dish: "banitsa",
    kind: "A",
    q: "このバニツァの食べごたえで、あやとが言ったことは？",
    right: ["外はパリパリ", "中はねっとり", "チーズが濃くてしょっぱい"],
    wrong: ["中までサクサクで軽い", "甘くてデザートのよう", "熱々で湯気が立っていた", "チーズが少なめ"],
    hint: "パイ生地の外と中で食感が違い、チーズがごろごろ。熱々でなかったのは少し残念だった。",
    src: [
      { file: BANITSA, sec: "[0:39:00] 値段と実食", v: "hJ6vFAGX3rI", t: 2460 },
      { file: SOFIA_WENT, sec: "eat/banitsa（went.story）", v: "hJ6vFAGX3rI", t: 2370 },
    ],
  },
  {
    id: "banitsa-a3",
    dish: "banitsa",
    kind: "A",
    q: "バニツァは、どんな食べもの？",
    right: ["薄いパイ生地で作る", "ブルガリアの朝の定番"],
    wrong: ["お米を炊いて作る", "生地を油で揚げたドーナツ", "冷たいデザート", "串に刺して焼く"],
    hint: "パン屋で買える、朝ごはんの定番の焼きもの。",
    src: [{ file: SOFIA, sec: "やりたいこと: 朝はパン屋で焼きたてのバニツァを食べたい！（what）" }],
  },
  {
    id: "banitsa-b1",
    dish: "banitsa",
    kind: "B",
    q: "バニツァの値段について、正しいものは？",
    right: ["3.6ユーロだった", "日本円で約638円"],
    wrong: ["1ユーロもしなかった", "無料でもらえた", "日本円で約150円", "観光客だけ高い値段だった"],
    hint: "物価の高さに驚いた。値札があり、地元の人と同じ値段だった。",
    src: [{ file: BANITSA, sec: "[0:39:00] 値段と実食", v: "hJ6vFAGX3rI", t: 2340 }],
  },
  {
    id: "banitsa-b2",
    dish: "banitsa",
    kind: "B",
    q: "パン屋に入ってからのことで、正しいものは？",
    right: ["丸いものを想像していたが、形も中身もいろいろあった", "2階のイートインスペースで食べた"],
    wrong: ["店の前のベンチで食べた", "持ち帰って宿で食べた", "1種類しか売っていなかった", "店が閉まっていた"],
    hint: "並んでいたバニツァは想像と違っていた。選んだあと、暖かい上の階へ。",
    src: [{ file: BANITSA, sec: "[0:30:30] パン屋「フレバー」でバニツァ選び", v: "hJ6vFAGX3rI", t: 1830 }],
  },
  {
    id: "banitsa-b3",
    dish: "banitsa",
    kind: "B",
    q: "このバニツァに似ている、とあやとが言ったものは？",
    right: ["ジョージアのチーズパイ", "北マケドニアやアルバニアのチーズ"],
    wrong: ["日本のメロンパン", "イタリアのピザ", "フランスのクロワッサン", "トルコのケバブ"],
    hint: "前に旅した国の、チーズの食べものを思い出していた。",
    src: [{ file: BANITSA, sec: "[0:39:00] 値段と実食", v: "hJ6vFAGX3rI", t: 2460 }],
  },
  {
    id: "banitsa-b4",
    dish: "banitsa",
    kind: "B",
    q: "この配信で、パン屋の前に寄ったところは？",
    right: ["元モスクの正教会（七聖人教会）", "お菓子の家のような店", "クリスマスマーケット近くの通り"],
    wrong: ["アレクサンドル・ネフスキー大聖堂の中", "女性市場の食堂", "ボザの店", "山の上の展望台"],
    hint: "通りを歩いて、かわいい店と、もとはモスクだった教会に寄った。大聖堂は次の日の予定。",
    src: [
      { file: BANITSA, sec: "場所", v: "hJ6vFAGX3rI" },
      { file: BANITSA, sec: "[1:56:00] 締め（明日は大聖堂）", v: "hJ6vFAGX3rI" },
    ],
  },
  {
    id: "banitsa-b5",
    dish: "banitsa",
    kind: "B",
    q: "バニツァを食べたあとに、あやとが話したことは？",
    right: ["世界一周キッチンカーの構想は難しい", "あやと島を旅ブログのようにする計画", "明日は大聖堂へ行く"],
    wrong: ["明日はビリヤニを作る", "パン屋で働くことにした", "次はセルビアへ移動する", "明日は海で泳ぐ"],
    hint: "食後は旅の夢と、島のページの作り直しの話。次の行き先はルーマニア。",
    src: [
      { file: BANITSA, sec: "ひとことで", v: "hJ6vFAGX3rI" },
      { file: BANITSA, sec: "[1:56:00] 締め（来週土曜のルーマニア移動）", v: "hJ6vFAGX3rI" },
    ],
  },

  /* ---- ムサカ（女性市場の食堂・ソフィア・2026-11-17） ---- */
  {
    id: "musaka-a1",
    dish: "musaka",
    kind: "A",
    q: "このムサカに入っていたものは？",
    right: ["挽き肉", "じゃがいも", "にんじん"],
    wrong: ["お米", "えび", "りんご", "豆腐", "チョコレート"],
    hint: "パプリカの風味の肉と、根の野菜が2つ。",
    src: [{ file: MUSAKA, sec: "[1:37:00] 女性市場の食堂", v: "aGOz5otlEs8", t: 6120 }],
  },
  {
    id: "musaka-a2",
    dish: "musaka",
    kind: "A",
    q: "ムサカの上にのせて焼いていたソースの材料は？",
    right: ["ヨーグルト", "卵"],
    wrong: ["トマトケチャップ", "しょうゆ", "カレー粉", "はちみつ", "マヨネーズ"],
    hint: "ブルガリアらしい乳製品と、オムレツのようになるもの。",
    src: [
      { file: MUSAKA, sec: "[1:37:00] 女性市場の食堂", v: "aGOz5otlEs8", t: 6120 },
      { file: SOFIA_WENT, sec: "eat/musaka（went.story）", v: "aGOz5otlEs8", t: 6370 },
    ],
  },
  {
    id: "musaka-a3",
    dish: "musaka",
    kind: "A",
    q: "ブルガリアのムサカは、どんな料理？",
    right: ["家庭料理", "焼いて作る"],
    wrong: ["生で食べる", "油で揚げる", "冷やして食べるデザート", "串に刺して焼く"],
    hint: "おうちでも作れる、ソースをのせて焼く料理。",
    src: [{ file: MUSAKA, sec: "[1:37:00] 女性市場の食堂", v: "aGOz5otlEs8", t: 6120 }],
  },
  {
    id: "musaka-b1",
    dish: "musaka",
    kind: "B",
    q: "ムサカにありつくまでのことで、正しいものは？",
    right: ["はじめはスープの店を探していた", "目当ての店が昼休みで閉まっていた"],
    wrong: ["予約していた店に入った", "ムサカはもともとこの日の予定だった", "宿のキッチンで自分で作った", "スープの店でムサカを食べた"],
    hint: "スープをやめてブルガリア料理の店へ向かったが、地図に出ていない中休みだった。ムサカは別の日の予定だった。",
    src: [
      { file: MUSAKA, sec: "[1:01:00] スープ探し", v: "aGOz5otlEs8", t: 3660 },
      { file: MUSAKA, sec: "[1:34:00] 休憩で閉店", v: "aGOz5otlEs8", t: 5640 },
    ],
  },
  {
    id: "musaka-b2",
    dish: "musaka",
    kind: "B",
    q: "ムサカを食べた食堂について、正しいものは？",
    right: ["女性市場の中にある", "100g単位の量り売り"],
    wrong: ["駅の中にある", "1皿20ユーロの高級店", "日本料理の店", "ホテルの最上階にある"],
    hint: "市場の中の、ブルガリア料理の速い店。料理は量って売っている。",
    src: [
      { file: MUSAKA, sec: "[1:37:00] 女性市場の食堂", v: "aGOz5otlEs8", t: 5820 },
      { file: SOFIA_WENT, sec: "eat/musaka（went.story）", v: "aGOz5otlEs8", t: 6370 },
    ],
  },
  {
    id: "musaka-b3",
    dish: "musaka",
    kind: "B",
    q: "ムサカの値段について、正しいものは？",
    right: ["約4ユーロのおまかせを頼んだ", "ムサカは3ユーロほど"],
    wrong: ["30ユーロほど", "無料だった", "10ユーロほど", "1ユーロもしなかった"],
    hint: "おまかせで頼んだら、そのうちのムサカは数ユーロだった。",
    src: [
      { file: MUSAKA, sec: "[1:37:00] 女性市場の食堂", v: "aGOz5otlEs8", t: 6120 },
      { file: SOFIA_WENT, sec: "eat/musaka（went.story）", v: "aGOz5otlEs8", t: 6370 },
    ],
  },
  {
    id: "musaka-b4",
    dish: "musaka",
    kind: "B",
    q: "ムサカを食べた日の配信で、ほかにあったことは？",
    right: ["金色のドームの大聖堂の中を見て回った", "昼のクリスマスマーケットを歩いた", "明日はビリヤニを作ると予告した"],
    wrong: ["雪の中を歩いた", "夜のバスで別の国へ向かった", "パン屋でバニツァを食べた", "LINEスタンプを見せた"],
    hint: "晴れたソフィアで、公園・マーケット・大きな教会を回った日。次の日は料理の配信。",
    src: [{ file: MUSAKA, sec: "ひとことで", v: "aGOz5otlEs8" }],
  },
  {
    id: "musaka-b5",
    dish: "musaka",
    kind: "B",
    q: "ムサカを食べたあやとの感想は？",
    right: ["肉じゃがのオムレツのよう", "家でも作れる", "美味しい"],
    wrong: ["辛すぎて食べられない", "甘いケーキのよう", "魚の味がする", "おいしくない"],
    hint: "日本の家庭料理に似ていて、自分でも作れそうだと思った。",
    src: [
      { file: MUSAKA, sec: "[1:37:00] 女性市場の食堂", v: "aGOz5otlEs8", t: 6120 },
      { file: SOFIA_WENT, sec: "eat/musaka（went.story）", v: "aGOz5otlEs8", t: 6370 },
    ],
  },

  /* ---- サルマーレ（ルーマニア料理の店・ブカレスト・2026-12-04） ---- */
  {
    id: "sarmale-a1",
    dish: "sarmale",
    kind: "A",
    q: "このサルマーレを割ったら、中に入っていたものは？",
    right: ["お米", "挽き肉"],
    wrong: ["チーズ", "ゆで卵", "えび", "あんこ", "じゃがいも"],
    hint: "ロールキャベツのように、中身を葉で包んである。日本のロールキャベツとの違いはお米。",
    src: [
      { file: SARMALE, sec: "[1:08:00] 2000人のお祝いごはん", v: "NecEObN9ZA0", t: 4380 },
      { file: SARMALE_ARTICLE, sec: "answer（中身）" },
    ],
  },
  {
    id: "sarmale-a2",
    dish: "sarmale",
    kind: "A",
    q: "サルマーレと一緒にお皿にのっていたもの・かけたものは？",
    right: ["ママリガ（トウモロコシのご飯）", "サワークリーム"],
    wrong: ["フライドポテト", "白いご飯", "ケチャップ", "マヨネーズ"],
    hint: "メインに付いてくる黄色い主食と、白くて酸っぱいもの。",
    src: [
      { file: SARMALE, sec: "[0:56:30] ルーマニア料理店でサルマーレ", v: "NecEObN9ZA0", t: 3390 },
      { file: SARMALE_ARTICLE, sec: "cover（alt）" },
    ],
  },
  {
    id: "sarmale-a3",
    dish: "sarmale",
    kind: "A",
    q: "サルマーレは、どんな料理？",
    right: ["ルーマニアのロールキャベツ", "キャベツかぶどうの葉で包む", "鍋で煮込む"],
    wrong: ["生の魚をのせる", "パイ生地で包んで焼く", "油で揚げる", "冷たいデザート"],
    hint: "葉で包んで、鍋で何時間も煮る料理。",
    src: [{ file: BUCHAREST, sec: "やりたいこと: 本場のサルマーレを食べたい！（what）" }],
  },
  {
    id: "sarmale-b1",
    dish: "sarmale",
    kind: "B",
    q: "サルマーレを食べた日の配信について、正しいものは？",
    right: ["登録者2000人のお祝いだった", "1000人のときはジョージア料理を食べた"],
    wrong: ["登録者1万人のお祝いだった", "誕生日のお祝いだった", "1000人のときもサルマーレを食べた", "クッキングの配信だった"],
    hint: "チャンネルの節目のお祝いごはん。前の節目では別の国の料理を食べた。",
    src: [
      { file: SARMALE, sec: "[0:00:00] 散歩しながら2000人パーティーの宣言", v: "NecEObN9ZA0", t: 180 },
      { file: SARMALE_ARTICLE, sec: "sections: shop" },
    ],
  },
  {
    id: "sarmale-b2",
    dish: "sarmale",
    kind: "B",
    q: "サルマーレを食べたお店について、正しいものは？",
    right: ["小さくて新しい店", "相場の半分以下の安い店"],
    wrong: ["観光客向けの高い店", "ホテルの中のレストラン", "屋台", "昔からある老舗"],
    hint: "中心地は観光客向けで高い店が多いが、この店は違った。",
    src: [
      { file: SARMALE, sec: "[0:56:30] ルーマニア料理店でサルマーレ", v: "NecEObN9ZA0", t: 3390 },
      { file: SARMALE_ARTICLE, sec: "sections: shop" },
    ],
  },
  {
    id: "sarmale-b3",
    dish: "sarmale",
    kind: "B",
    q: "サルマーレでお祝いしたときのことで、正しいものは？",
    right: ["登録者が一瞬1999人に下がった", "スクショを撮ってから乾杯した"],
    wrong: ["登録者が3000人になった", "お店の人がケーキを出してくれた", "乾杯をやめた", "お祝いは次の日にのばした"],
    hint: "乾杯の直前に数が1つ減ったが、画面を残してお祝いした。",
    src: [{ file: SARMALE, sec: "[1:08:00] 2000人のお祝いごはん", v: "NecEObN9ZA0", t: 4290 }],
  },
  {
    id: "sarmale-b4",
    dish: "sarmale",
    kind: "B",
    q: "サルマーレの味を、あやとは何と言った？",
    right: ["日本のロールキャベツを、もうちょっと獣っぽくした味", "漬け物の匂いがする"],
    wrong: ["甘いお菓子の味", "カレーの味", "魚の味", "味がしない"],
    hint: "日本の料理にたとえて、野性っぽさを足した味だと言った。酸っぱい匂いもした。",
    src: [
      { file: SARMALE, sec: "[1:08:00] 2000人のお祝いごはん", v: "NecEObN9ZA0", t: 4080 },
      { file: SARMALE_ARTICLE, sec: "answer" },
    ],
  },
  {
    id: "sarmale-b5",
    dish: "sarmale",
    kind: "B",
    q: "サルマーレの日の配信で、ほかにあったことは？",
    right: ["パリのような街並みを歩いた", "クリスマスマーケットを歩いた", "最後にデザートを頼んで、友達と分けた"],
    wrong: ["雪の中でパパナシを食べた", "その夜のバスでセルビアへ向かった", "宿のキッチンで料理した", "凱旋門の上にのぼった"],
    hint: "教会と街並みとマーケットを歩いてから店へ。揚げパンの名物・凱旋門・夜のバスは、次の日の予定。",
    src: [
      { file: SARMALE, sec: "場所・ひとことで", v: "NecEObN9ZA0" },
      { file: SARMALE, sec: "[1:51:30] 投げ銭と会計", v: "NecEObN9ZA0", t: 6750 },
    ],
  },
];
