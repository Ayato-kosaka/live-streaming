/* eslint-disable */
/**
 * **手で直さない。正本は tools/game/quiz/stock/*.json**（美食家のクイズの在庫。料理 13 品・問題 156 問）
 *
 * `functions/tools/v4quiz.mjs --write` が、島の画面の写し `site/components/game/v4/quizStock.ts`
 * （`tools/game/quiz/quiz_stock.py bake` が焼いたもの）の値を1つも変えずに写したもの。
 * ずれたら `functions/selftest/game_v4_gourmet_selftest.mjs` が落ちる。
 * 問題を直すときは正本を直して焼き直し、ここも写し直す（ここを直しても次の写しで消える）。
 *
 * **正しい項目（`right`）は、サーバーだけが持つ。** 画面に返すのは問いと選択肢の字だけ（`gourmet.ts`）。
 */

/** 出所1つ（議事録・事実・島の中身のファイルと行・節。配信の video_id と時刻） */
export type QuizSource4 = {file: string; line: number; sec: string; v?: string; t?: number};

/** 在庫の問題1つ（V-C05-6）。A は料理そのもの、B はその料理を食べた配信（V-C05-2） */
export type QuizQ4 = {
  id: string;
  dish: string;
  kind: "A" | "B";
  q: string;
  right: readonly string[];
  wrong: readonly string[];
  hint: string;
  src: readonly QuizSource4[];
};

/** 店と料理（V-C04-1。配信の日付と video_id・絵・料理の紹介・その配信の思い出の1行） */
export type QuizDish4 = {
  id: string;
  name: string;
  shop: string;
  city: string;
  date: string;
  v: string;
  photo: string;
  card: boolean;
  intro: string;
  memory: string;
};

export const QUIZ_DISHES4: readonly QuizDish4[] = [
 {
  "id": "byrek",
  "name": "ほうれん草のパイ（ビュレク）",
  "shop": "ティラナのパン屋",
  "city": "ティラナ",
  "date": "2026-09-28",
  "v": "zjHZucyfrq8",
  "photo": "/guide/albania/tirana/food-byrek-400.webp",
  "card": false,
  "intro": "アルバニアのビュレクは、手でのばした薄い生地を重ねて焼くパイ。ティラナのあたりは肉・ほうれん草・チーズの詰め物が多い。",
  "memory": "アルバニアに着いた初日、パン屋で買って公園で食べたほうれん草のパイ。"
 },
 {
  "id": "sufllaqe",
  "name": "スフラキ（ピタパンの包み）",
  "shop": "料理通りのスフラキの店",
  "city": "ティラナ",
  "date": "2026-09-30",
  "v": "cpOZCgtD4GI",
  "photo": "/travel/albania/tirana/sufllaqe-480.webp",
  "card": true,
  "intro": "街の小さな店や屋台で、ドネルやジロと並んで売っている包みもの。ティラナのものは、どれもポテト入りで大きい。",
  "memory": "料理通りの店で食べて、ビッグマックを100点とすると115点と採点したスフラキ。"
 },
 {
  "id": "qofte",
  "name": "ミートボールのスープ",
  "shop": "大衆食堂ジェルトレ",
  "city": "ティラナ",
  "date": "2026-10-07",
  "v": "3zGkoi8FuwM",
  "photo": "/travel/albania/tirana/soup-480.webp",
  "card": true,
  "intro": "アルバニアのコフテは、ひき肉と香草とスパイスの肉団子。大衆食堂では、牛肉のミートボールのスープで食べた。",
  "memory": "企画会議の日に、歩いて1分の大衆食堂に飛び込んで食べたスープ。"
 },
 {
  "id": "kebapi",
  "name": "ケバピ（チェバピ）",
  "shop": "食堂コスモス",
  "city": "スコピエ",
  "date": "2026-10-14",
  "v": "UQdkUSro9Ck",
  "photo": "/travel/north-macedonia/skopje/kosmos-cevapi-480.webp",
  "card": true,
  "intro": "ひき肉を指ほどの棒にして、炭火で焼いた料理。刻んだ玉ねぎを添えて出す。",
  "memory": "旧市街の食堂コスモスで、豆の煮込みと一緒に頼んだ5本。バーベキューのソーセージのようだった。"
 },
 {
  "id": "tavche",
  "name": "タヴチェ・グラフチェ",
  "shop": "食堂コスモス",
  "city": "スコピエ",
  "date": "2026-10-14",
  "v": "UQdkUSro9Ck",
  "photo": "/travel/north-macedonia/skopje/kosmos-beans-480.webp",
  "card": true,
  "intro": "北マケドニアの豆の料理。土鍋に入れて焼き、そのまま出てくる。",
  "memory": "行列に並んで入った旧市街の食堂で、チェバピと一緒に頼んだ豆の煮込み。"
 },
 {
  "id": "doner",
  "name": "ドネル・ケバブ",
  "shop": "ハムザ・ドネル",
  "city": "スコピエ",
  "date": "2026-10-18",
  "v": "TDArug_te90",
  "photo": "/guide/north-macedonia/skopje/food-doner-400.webp",
  "card": false,
  "intro": "縦に回る串に重ねた肉を焼き、外側から薄くそいで出すトルコの料理。",
  "memory": "城塞で夕日を待った帰り、旧市街でいちばん安いと言われる店で食べた激辛のケバブ。"
 },
 {
  "id": "bakery",
  "name": "パンパンのパン",
  "shop": "パン屋パンパン",
  "city": "スコピエ",
  "date": "2026-10-23",
  "v": "vZ2O8pabk1g",
  "photo": "/travel/north-macedonia/skopje/panpan-480.webp",
  "card": true,
  "intro": "スコピエの街のあちこちにある小さなベーカリー。パン屋パンパンでは、小麦のおいしいパンが買えた。",
  "memory": "宿を急に出ることになった日、祝日でも開いていたパン屋で買ったレーズン入りのパン。"
 },
 {
  "id": "leca-chorba",
  "name": "レンズ豆のスープ（チョルバ）",
  "shop": "旧市街の裏通りの食堂",
  "city": "スコピエ",
  "date": "2026-11-05",
  "v": "rrGvgfbFNIc",
  "photo": "/travel/north-macedonia/skopje/stray-cats-soup-480.webp",
  "card": true,
  "intro": "レンズ豆を主役に煮たスープ。煮ると豆が崩れてとろみが出る。",
  "memory": "旧市街の超裏通りの奥の食堂で飲んだ、パン込みで300円のスープ。"
 },
 {
  "id": "banitsa",
  "name": "バニツァ",
  "shop": "パン屋フレバー",
  "city": "ソフィア",
  "date": "2026-11-15",
  "v": "hJ6vFAGX3rI",
  "photo": "/travel/bulgaria/sofia/banitsa-pie-480.webp",
  "card": true,
  "intro": "薄いパイ生地に白チーズと卵を挟んで焼く、ブルガリアの朝の定番。",
  "memory": "元モスクの教会に寄ってから、パン屋の2階で食べたバニツァ。"
 },
 {
  "id": "musaka",
  "name": "ムサカ",
  "shop": "女性市場の食堂",
  "city": "ソフィア",
  "date": "2026-11-17",
  "v": "aGOz5otlEs8",
  "photo": "/travel/bulgaria/sofia/musaka-plate-480.webp",
  "card": true,
  "intro": "ブルガリアの家庭料理。挽き肉とじゃがいもに、ヨーグルトと卵のソースをのせて焼く。",
  "memory": "スープの店をあきらめて、市場の中の食堂でありついた念願のムサカ。"
 },
 {
  "id": "mekitsa",
  "name": "メキツァ（揚げパン）",
  "shop": "揚げパン専門店",
  "city": "ソフィア",
  "date": "2026-11-19",
  "v": "KjB_aBsTIf0",
  "photo": "/travel/bulgaria/sofia/mekitsa-plate-480.webp",
  "card": true,
  "intro": "ヨーグルト入りの生地を揚げた、膨らんだ揚げパン。ブルガリアの朝のおやつ。",
  "memory": "LINEスタンプの発売を発表した日に、目の前で揚げてもらった蜂蜜ナッツの揚げパン。"
 },
 {
  "id": "sarmale",
  "name": "サルマーレ",
  "shop": "ルーマニア料理の店",
  "city": "ブカレスト",
  "date": "2026-12-04",
  "v": "NecEObN9ZA0",
  "photo": "/travel/romania/bucharest/sarmale-plate-480.webp",
  "card": true,
  "intro": "ルーマニアのロールキャベツ。キャベツかぶどうの葉で、挽き肉と米を包んで煮込む。",
  "memory": "登録者2000人のお祝いに、小さな新しい店で食べたサルマーレ。"
 },
 {
  "id": "papanasi",
  "name": "パパナシ（揚げドーナツ）",
  "shop": "パパナシの店",
  "city": "ブカレスト",
  "date": "2026-12-05",
  "v": "1wQXy-RaWN4",
  "photo": "/guide/romania/bucharest/food-papanasi-400.webp",
  "card": false,
  "intro": "ルーマニアの揚げドーナツ。甘いチーズと卵とセモリナの生地を揚げて、ジャムとサワークリームをかける。",
  "memory": "ルーマニア最終日、雪の街を歩いて食べに行った、黒いジャムのパパナシ2個。"
 }
];

export const QUIZ_STOCK4: readonly QuizQ4[] = [
 {
  "id": "byrek-a1",
  "dish": "byrek",
  "kind": "A",
  "q": "アルバニアのビュレクは、どんな食べもの？",
  "right": [
   "手でのばした薄い生地を重ねて焼くパイ",
   "ティラナのあたりは肉・ほうれん草・チーズの詰め物が多い"
  ],
  "wrong": [
   "お米を炊いて作る",
   "生地を油で揚げたドーナツ",
   "冷やして食べるデザート",
   "串に刺して焼く"
  ],
  "hint": "パン屋や屋台で買える焼きもの。生地は薄く、中に詰め物がある。",
  "src": [
   {
    "file": "site/content/guidebook/albania-tirana.ts",
    "line": 2212,
    "sec": "id: byrek"
   }
  ]
 },
 {
  "id": "byrek-a2",
  "dish": "byrek",
  "kind": "A",
  "q": "あやとがパン屋で買ったパイについて、正しいものは？",
  "right": [
   "ほうれん草のパイ",
   "長ねぎのような野菜がぎっしり詰まっていた"
  ],
  "wrong": [
   "りんごのパイ",
   "チョコレートのパイ",
   "中身は空っぽだった",
   "えびがぎっしり詰まっていた"
  ],
  "hint": "緑の野菜のパイ。割ると、日本の鍋に入っていそうな野菜がたくさん。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.facts.json",
    "line": 155,
    "sec": "facts: [0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 2040
   },
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.facts.json",
    "line": 200,
    "sec": "facts: [0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 2670
   }
  ]
 },
 {
  "id": "byrek-a3",
  "dish": "byrek",
  "kind": "A",
  "q": "公園で食べたパイの味を、あやとはどう言った？",
  "right": [
   "鍋の残りのネギのような味",
   "見かけ通りの味"
  ],
  "wrong": [
   "甘いケーキのような味",
   "見た目と全然違う味",
   "魚の味",
   "味がしない"
  ],
  "hint": "日本の冬の食卓にたとえた。見た目から思ったとおりの味で、うまかった。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.md",
    "line": 25,
    "sec": "[0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 2490
   },
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.facts.json",
    "line": 221,
    "sec": "facts: [0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 2700
   }
  ]
 },
 {
  "id": "byrek-a4",
  "dish": "byrek",
  "kind": "A",
  "q": "ビュレクの詰め物として、ティラナのガイドに書いてあるものは？",
  "right": [
   "塩気のある凝乳のチーズ（ギゼ）",
   "ひき肉と玉ねぎ",
   "ほうれん草と卵"
  ],
  "wrong": [
   "あんこ",
   "生の魚",
   "バナナとチョコレート",
   "納豆"
  ],
  "hint": "チーズ・肉・野菜の3つの組み合わせがよくある。",
  "src": [
   {
    "file": "site/content/guidebook/albania-tirana.ts",
    "line": 370,
    "sec": "id: byrek"
   }
  ]
 },
 {
  "id": "byrek-b1",
  "dish": "byrek",
  "kind": "B",
  "q": "ほうれん草のパイの値段について、正しいものは？",
  "right": [
   "200円と言われた",
   "払ったのは157円だった"
  ],
  "wrong": [
   "1000円だった",
   "無料でもらえた",
   "157円と言われて200円払った",
   "観光客だけ高い値段だった"
  ],
  "hint": "言われた額より、実際の額のほうが安かった。ぼったくられなかった。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.facts.json",
    "line": 155,
    "sec": "facts: [0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 2040
   },
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.md",
    "line": 23,
    "sec": "[0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 1740
   }
  ]
 },
 {
  "id": "byrek-b2",
  "dish": "byrek",
  "kind": "B",
  "q": "ほうれん草のパイを買ったパン屋にあったものは？",
  "right": [
   "ピザ",
   "チキンパイ",
   "バクラバ"
  ],
  "wrong": [
   "お寿司",
   "ラーメン",
   "たこ焼き",
   "カレーライス"
  ],
  "hint": "イタリアの料理・肉のパイ・中東のお菓子が並んでいた。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.md",
    "line": 23,
    "sec": "[0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 1740
   }
  ]
 },
 {
  "id": "byrek-b3",
  "dish": "byrek",
  "kind": "B",
  "q": "ほうれん草のパイを食べたのは、どんな日？",
  "right": [
   "アルバニアに着いた初日",
   "スウェーデンから来た日"
  ],
  "wrong": [
   "アルバニアを出る最後の日",
   "日本から直行で来た日",
   "クッキングの配信の日",
   "北マケドニアから戻った日"
  ],
  "hint": "北欧の旅が終わって、新しい国に入った日。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "zjHZucyfrq8"
   }
  ]
 },
 {
  "id": "byrek-b4",
  "dish": "byrek",
  "kind": "B",
  "q": "パイを食べた日に紹介した、最初のホステルについて正しいものは？",
  "right": [
   "屋上の屋外ベッドで受付のおじさんが寝ていた",
   "冷蔵庫もキッチンも外にあった"
  ],
  "wrong": [
   "受付に24時間ずっと人がいた",
   "部屋の中にキッチンが付いていた",
   "1泊1万円の高級ホテルだった",
   "最初に取った7泊を全部泊まった"
  ],
  "hint": "本人いわく「史上最悪のホステル」。着いたとき、受付に人がいなかった。泊まるのは3泊に変えた。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.md",
    "line": 13,
    "sec": "[0:00:00] アルバニア到着・屋外ベッド",
    "v": "zjHZucyfrq8",
    "t": 240
   },
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.md",
    "line": 17,
    "sec": "[0:12:00] 屋外キッチン",
    "v": "zjHZucyfrq8",
    "t": 720
   },
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.md",
    "line": 14,
    "sec": "[0:00:00] アルバニア到着・屋外ベッド",
    "v": "zjHZucyfrq8",
    "t": 480
   }
  ]
 },
 {
  "id": "byrek-b5",
  "dish": "byrek",
  "kind": "B",
  "q": "パイを食べた日の配信で、あやとが決めたことは？",
  "right": [
   "アルバニアは2週間で出る",
   "下見したホステルへ引っ越す"
  ],
  "wrong": [
   "アルバニアに1年住む",
   "明日すぐ日本に帰る",
   "今の宿にずっと泊まる",
   "ホステルをやめてテントで寝る"
  ],
  "hint": "長くはいない国に決めた。宿も、同じ値段でずっとましな所を見つけた。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.facts.json",
    "line": 104,
    "sec": "facts: [0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 1500
   },
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.md",
    "line": 60,
    "sec": "持ち越し・決まったこと",
    "v": "zjHZucyfrq8"
   }
  ]
 },
 {
  "id": "byrek-b6",
  "dish": "byrek",
  "kind": "B",
  "q": "パイを食べた日の配信の最後に発表した、タップタップの結果は？",
  "right": [
   "8万4,893タップ",
   "5万タップを突破した"
  ],
  "wrong": [
   "1万タップ",
   "100万タップ",
   "5万タップに届かなかった",
   "タップタップは中止になった"
  ],
  "hint": "月末の配信1本で5万タップを目指す企画。今回は大成功だった。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.md",
    "line": 43,
    "sec": "[1:44:30] タップタップ結果発表",
    "v": "zjHZucyfrq8",
    "t": 6870
   }
  ]
 },
 {
  "id": "byrek-b7",
  "dish": "byrek",
  "kind": "B",
  "q": "パイを食べた日にティラナで見た値段で、正しいものは？",
  "right": [
   "ケバブは700円ぐらい",
   "マーケットのトマトは1kg160円"
  ],
  "wrong": [
   "ケバブは70円",
   "トマトは1kg5000円",
   "ケバブは無料",
   "トマトは1個1000円"
  ],
  "hint": "街の食べものと、市場の野菜の値段。どちらも日本と比べて安め。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.facts.json",
    "line": 181,
    "sec": "facts: [0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 2200
   },
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.facts.json",
    "line": 298,
    "sec": "facts: [1:12:00] パン屋・肉屋・マーケット",
    "v": "zjHZucyfrq8",
    "t": 5130
   }
  ]
 },
 {
  "id": "byrek-b8",
  "dish": "byrek",
  "kind": "B",
  "q": "パイを食べた日に、アルバニアの水道水について言ったことは？",
  "right": [
   "味見したらかなりまずかった",
   "飲まない方がいいかもと感じた"
  ],
  "wrong": [
   "日本の水よりおいしい",
   "温泉の味がした",
   "甘くて驚いた",
   "毎日たくさん飲んでいる"
  ],
  "hint": "宿で少しだけ味見した。ペットボトルの水は2Lで70円ぐらいらしい。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.facts.json",
    "line": 54,
    "sec": "facts: [0:12:00] 屋外キッチン",
    "v": "zjHZucyfrq8",
    "t": 1050
   },
   {
    "file": "streams/2026/09/2026-09-28_2152_zjHZucyfrq8.facts.json",
    "line": 65,
    "sec": "facts: [0:22:00] 散策・2週間で出ると決めた",
    "v": "zjHZucyfrq8",
    "t": 1620
   }
  ]
 },
 {
  "id": "sufllaqe-a1",
  "dish": "sufllaqe",
  "kind": "A",
  "q": "料理通りの店のスフラキに入っていたものは？",
  "right": [
   "フライドポテト",
   "レタス",
   "チキン"
  ],
  "wrong": [
   "ご飯",
   "あんこ",
   "えび",
   "パイナップル",
   "生の魚"
  ],
  "hint": "特製ソースがかかった、大きな包み。肉は豚かチキンかを選べた。",
  "src": [
   {
    "file": "site/content/travel/albania/tirana-sufllaqe.ts",
    "line": 77,
    "sec": "h: 料理通りのスフラキはどうだった？"
   }
  ]
 },
 {
  "id": "sufllaqe-a2",
  "dish": "sufllaqe",
  "kind": "A",
  "q": "料理通りの店のスフラキのソースは、何のソースだった？",
  "right": [
   "ヨーグルト",
   "チーズ"
  ],
  "wrong": [
   "しょうゆ",
   "カレー",
   "チョコレート",
   "わさび"
  ],
  "hint": "白っぽい乳のソースがたっぷり。スパイスはパプリカかも、と言っていた。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 20,
    "sec": "[0:13:30] 料理通りでスフラキを頼む",
    "v": "cpOZCgtD4GI",
    "t": 1650
   },
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 22,
    "sec": "[0:13:30] 料理通りでスフラキを頼む",
    "v": "cpOZCgtD4GI",
    "t": 1980
   }
  ]
 },
 {
  "id": "sufllaqe-a3",
  "dish": "sufllaqe",
  "kind": "A",
  "q": "スフラキとギロスについて、あやとが調べて分かったことは？",
  "right": [
   "ギロスは回転させて削ぐ肉",
   "スフラキは串焼き",
   "食べたのはギロスに近いもの"
  ],
  "wrong": [
   "ギロスは生の魚",
   "スフラキは揚げたお菓子",
   "食べたのは串焼きそのもの",
   "2つはまったく同じもの"
  ],
  "hint": "肉の焼きかたの違い。店には、回る肉の塔があった。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 27,
    "sec": "[0:33:30] ビッグマック100点だと何点",
    "v": "cpOZCgtD4GI",
    "t": 2370
   },
   {
    "file": "site/content/travel/albania/tirana-sufllaqe.ts",
    "line": 57,
    "sec": "h: ティラナのスフラキはどうだった？"
   }
  ]
 },
 {
  "id": "sufllaqe-a4",
  "dish": "sufllaqe",
  "kind": "A",
  "q": "スフラキのことを、あやとはどうたとえた？",
  "right": [
   "ケバブにマクドナルドのポテトを入れたもの",
   "口の右半分にビッグマック、左半分にポテト"
  ],
  "wrong": [
   "カレーライスにそっくり",
   "おにぎりのよう",
   "甘いクレープのよう",
   "お寿司のよう"
  ],
  "hint": "ハンバーガーの店の名前が出てくるたとえ。ポテトが入っているのがポイント。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 20,
    "sec": "[0:13:30] 料理通りでスフラキを頼む",
    "v": "cpOZCgtD4GI",
    "t": 1650
   },
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 21,
    "sec": "[0:13:30] 料理通りでスフラキを頼む",
    "v": "cpOZCgtD4GI",
    "t": 1710
   }
  ]
 },
 {
  "id": "sufllaqe-a5",
  "dish": "sufllaqe",
  "kind": "A",
  "q": "ティラナのスフラキ（ピタパンの包み）について、ガイドに書いてあることは？",
  "right": [
   "街の小さな店や屋台で売っている",
   "ドネルやジロと並んで売っている"
  ],
  "wrong": [
   "高級レストランでしか食べられない",
   "お祭りの日だけ売っている",
   "冷凍でしか売っていない",
   "教会の中だけで売っている"
  ],
  "hint": "気軽に買える包みもの。似た仲間の料理と一緒に並んでいる。",
  "src": [
   {
    "file": "site/content/guidebook/albania-tirana.ts",
    "line": 2263,
    "sec": "id: sufllaqe"
   }
  ]
 },
 {
  "id": "sufllaqe-b1",
  "dish": "sufllaqe",
  "kind": "B",
  "q": "あやとのハンバーガーの物差しで、正しいものは？",
  "right": [
   "ビッグマックを100点とすると、スフラキは115点",
   "ワッパーは150点"
  ],
  "wrong": [
   "スフラキは50点",
   "スフラキは200点",
   "ワッパーは10点",
   "ビッグマックは0点"
  ],
  "hint": "ビッグマックより上、でも別のハンバーガーには負ける点数。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "cpOZCgtD4GI"
   },
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 25,
    "sec": "[0:33:30] ビッグマック100点だと何点",
    "v": "cpOZCgtD4GI",
    "t": 2010
   }
  ]
 },
 {
  "id": "sufllaqe-b2",
  "dish": "sufllaqe",
  "kind": "B",
  "q": "料理通りの店でスフラキを注文したときのことで、正しいものは？",
  "right": [
   "英語で注文した",
   "豚かチキンかと聞かれて、チキンにした"
  ],
  "wrong": [
   "アルバニア語だけで注文した",
   "肉は豚にした",
   "店の人が日本語で話しかけてきた",
   "注文せずに帰った"
  ],
  "hint": "言葉は世界でよく通じるもの。肉は2つから選んだ。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 18,
    "sec": "[0:13:30] 料理通りでスフラキを頼む",
    "v": "cpOZCgtD4GI",
    "t": 1050
   }
  ]
 },
 {
  "id": "sufllaqe-b3",
  "dish": "sufllaqe",
  "kind": "B",
  "q": "料理通りの店のスフラキについて、配信で分かったことは？",
  "right": [
   "値段は540円ぐらい",
   "店の客の6割が同じものを頼んでいた"
  ],
  "wrong": [
   "値段は5400円ぐらい",
   "無料で食べられた",
   "客は誰も頼んでいなかった",
   "値段は50円ぐらい"
  ],
  "hint": "日本のファストフードぐらいの値段。店の人気の品だった。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 21,
    "sec": "[0:13:30] 料理通りでスフラキを頼む",
    "v": "cpOZCgtD4GI",
    "t": 1920
   },
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 27,
    "sec": "[0:33:30] ビッグマック100点だと何点",
    "v": "cpOZCgtD4GI",
    "t": 2370
   }
  ]
 },
 {
  "id": "sufllaqe-b4",
  "dish": "sufllaqe",
  "kind": "B",
  "q": "スフラキを食べた日の予定について、正しいものは？",
  "right": [
   "前の日の終わりに「明日はピザ」と言っていた",
   "ピザは後回しにして、まずスフラキにした"
  ],
  "wrong": [
   "この日はピザを3枚食べた",
   "前の日からスフラキに決めていた",
   "ピザはもう食べないと言った",
   "この日はクッキングの配信だった"
  ],
  "hint": "前の日に言った料理は「面白くない」ので、先にこちらを食べた。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 13,
    "sec": "[0:00:00] スフラキを食べに出発",
    "v": "cpOZCgtD4GI",
    "t": 480
   }
  ]
 },
 {
  "id": "sufllaqe-b5",
  "dish": "sufllaqe",
  "kind": "B",
  "q": "スフラキの日に、ホステルについて話したことは？",
  "right": [
   "汚くて出ると言っていたホステルに残る",
   "今のホステルが好きになった"
  ],
  "wrong": [
   "ホテルに移った",
   "ホステルを追い出された",
   "ホステルが閉まった",
   "ホステルの屋上に引っ越した"
  ],
  "hint": "入れ替える予定だった宿。気が変わったのには、理由があった。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.facts.json",
    "line": 12,
    "sec": "facts: [0:00:00] スフラキを食べに出発",
    "v": "cpOZCgtD4GI",
    "t": 690
   },
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 44,
    "sec": "[1:11:30] ホステルに残る理由とネクストレベルニキ",
    "v": "cpOZCgtD4GI",
    "t": 4290
   }
  ]
 },
 {
  "id": "sufllaqe-b6",
  "dish": "sufllaqe",
  "kind": "B",
  "q": "スフラキの日に話した、ホステルでできた友達について正しいものは？",
  "right": [
   "タジキスタン人の25歳",
   "口ぐせは「ネクストレベル」"
  ],
  "wrong": [
   "日本人の60歳",
   "口ぐせは「ありがとう」",
   "英語がまったく話せない",
   "宿の受付の人"
  ],
  "hint": "同年代の、英語が得意な人。あやとの皿洗いをほめるときにも、口ぐせが出た。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 45,
    "sec": "[1:11:30] ホステルに残る理由とネクストレベルニキ",
    "v": "cpOZCgtD4GI",
    "t": 4590
   },
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 45,
    "sec": "[1:11:30] ホステルに残る理由とネクストレベルニキ",
    "v": "cpOZCgtD4GI",
    "t": 4590
   }
  ]
 },
 {
  "id": "sufllaqe-b7",
  "dish": "sufllaqe",
  "kind": "B",
  "q": "スフラキの日の配信で決めた、明日と金曜の予定は？",
  "right": [
   "明日はスニーカー選び",
   "金曜は暗殺者のパスタ"
  ],
  "wrong": [
   "明日は湖へ行く",
   "金曜はピザを焼く",
   "明日は北マケドニアへ移る",
   "金曜は配信を休む"
  ],
  "hint": "買いものの配信と、クッキングの配信。パスタは麺を焦がす作りかた。",
  "src": [
   {
    "file": "streams/2026/09/2026-09-30_2157_cpOZCgtD4GI.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "cpOZCgtD4GI"
   }
  ]
 },
 {
  "id": "qofte-a1",
  "dish": "qofte",
  "kind": "A",
  "q": "ジェルトレのミートボールのスープは、どんなスープだった？",
  "right": [
   "ハーブがたくさん入っている",
   "ドロドロしている",
   "カレーを優しくしたような味"
  ],
  "wrong": [
   "さらさらで水のよう",
   "味がとても薄い",
   "甘いデザートのよう",
   "辛くて食べられない",
   "透きとおったコンソメ"
  ],
  "hint": "香りの強い、とろみのあるスープ。本人は「薄味じゃない、しっかり味」と言っていた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 178,
    "sec": "facts: [0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 3810
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 49,
    "sec": "[0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 3930
   }
  ]
 },
 {
  "id": "qofte-a2",
  "dish": "qofte",
  "kind": "A",
  "q": "スープに入っていたミートボールについて、正しいものは？",
  "right": [
   "一口の大きさ",
   "ハンバーグのような味",
   "牛肉"
  ],
  "wrong": [
   "鶏肉",
   "こぶしほどの大きさ",
   "魚のすり身",
   "臭みが強い",
   "豆でできている"
  ],
  "hint": "日本の洋食にたとえていた。肉なのに、臭みはあまりなかった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 196,
    "sec": "facts: [0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 4200
   }
  ]
 },
 {
  "id": "qofte-a3",
  "dish": "qofte",
  "kind": "A",
  "q": "アルバニアのコフテ（肉団子）は、どんな料理？",
  "right": [
   "ひき肉と香草とスパイスの肉団子",
   "サラダやパン、ご飯を添えて食べる"
  ],
  "wrong": [
   "甘いあんこの団子",
   "生の魚を丸めたもの",
   "米の粉だけで作る団子",
   "冷やして食べるデザート"
  ],
  "hint": "肉と香りのものを丸めた料理。昼か夜に、添えものと一緒に食べる。",
  "src": [
   {
    "file": "site/content/guidebook/albania-tirana.ts",
    "line": 2026,
    "sec": "id: qofte"
   }
  ]
 },
 {
  "id": "qofte-a4",
  "dish": "qofte",
  "kind": "A",
  "q": "ジェルトレのスープの味について、あやとが言ったことは？",
  "right": [
   "薄味ではなく、しっかり味がある",
   "スパイスがいっぱい入っていそう"
  ],
  "wrong": [
   "酸っぱくて飲みきれない",
   "塩を足さないと味がしない",
   "デザートのように甘い",
   "魚のにおいが強い"
  ],
  "hint": "やさしい味だけれど、薄くはなかった。香りのもとが、たくさん入っていそうだと話していた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.transcript.txt",
    "line": 142,
    "sec": "字幕",
    "v": "3zGkoi8FuwM",
    "t": 4080
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.transcript.txt",
    "line": 140,
    "sec": "字幕",
    "v": "3zGkoi8FuwM",
    "t": 4020
   }
  ]
 },
 {
  "id": "qofte-b1",
  "dish": "qofte",
  "kind": "B",
  "q": "あやとがミートボールのスープを選んだ理由は？",
  "right": [
   "スープなら国の味を体験できそうだと思った",
   "ミートボールという言葉に引かれた"
  ],
  "wrong": [
   "いちばん安かったから",
   "日本で毎日食べていたから",
   "ほかの料理が全部売り切れだったから",
   "辛いものが食べたかったから"
  ],
  "hint": "その国らしさを味わいたかった。それと、ある言葉への憧れ。売り切れていたのはラザニアだけ。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 161,
    "sec": "facts: [0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 3780
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 330,
    "sec": "facts: [0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 3845
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 214,
    "sec": "facts: [0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 4320
   }
  ]
 },
 {
  "id": "qofte-b2",
  "dish": "qofte",
  "kind": "B",
  "q": "ジェルトレの値段について、正しいものは？",
  "right": [
   "スープだけなら460円ぐらい",
   "定食にすると900円"
  ],
  "wrong": [
   "スープだけで3000円",
   "定食にすると100円",
   "スープは無料",
   "スープだけで50円"
  ],
  "hint": "スープだけにした。ライスかパスタとヨーグルトを付けると、倍ぐらいになる。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 249,
    "sec": "facts: [0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 4530
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 282,
    "sec": "facts: [0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 4500
   }
  ]
 },
 {
  "id": "qofte-b3",
  "dish": "qofte",
  "kind": "B",
  "q": "ジェルトレについて、配信で分かったことは？",
  "right": [
   "歩いて1分の所にあった",
   "ラザニアは売り切れだった",
   "スープが4種類ぐらいあった"
  ],
  "wrong": [
   "電車で1時間かかった",
   "ラザニアをおかわりした",
   "スープは1種類だけだった",
   "予約がいっぱいで入れなかった"
  ],
  "hint": "目の前にあった店。品書きのうち1つは食べられなかった。スープは食べ比べしたくなるほどあった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 31,
    "sec": "facts: [0:45:30] 湖と大衆食堂の提案",
    "v": "3zGkoi8FuwM",
    "t": 3100
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 231,
    "sec": "facts: [0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 4410
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.facts.json",
    "line": 214,
    "sec": "facts: [0:52:30] ジェルトレでミートボールスープ",
    "v": "3zGkoi8FuwM",
    "t": 4320
   }
  ]
 },
 {
  "id": "qofte-b4",
  "dish": "qofte",
  "kind": "B",
  "q": "ジェルトレに行った日の配信で発表した、これからの予定は？",
  "right": [
   "土曜日に湖へ行く",
   "来週の月曜日に北マケドニアへ引っ越す"
  ],
  "wrong": [
   "土曜日にトルコへ飛ぶ",
   "来週はずっと日本に帰る",
   "明日ブルガリアへ引っ越す",
   "土曜日に雪山に登る"
  ],
  "hint": "決まっていたのは2つ。週末の行き先と、次の国への引っ越し。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 31,
    "sec": "[0:25:00] 今週の予定",
    "v": "3zGkoi8FuwM",
    "t": 1500
   }
  ]
 },
 {
  "id": "qofte-b5",
  "dish": "qofte",
  "kind": "B",
  "q": "大衆食堂でスープを食べたあと、あやとが言ったことは？",
  "right": [
   "大衆食堂に行ってみるのは結構いい企画",
   "謎の食べ物に出会える"
  ],
  "wrong": [
   "大衆食堂にはもう二度と行かない",
   "高すぎて企画にならない",
   "日本料理しか無かった",
   "遠すぎて毎日は行けない"
  ],
  "hint": "この日の配信は企画会議。スープを食べて、新しい企画を思いついた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 54,
    "sec": "[1:18:00] 「大衆食堂巡り」が企画に",
    "v": "3zGkoi8FuwM",
    "t": 4680
   }
  ]
 },
 {
  "id": "qofte-b6",
  "dish": "qofte",
  "kind": "B",
  "q": "ジェルトレに行った日に決めた、今週のクッキングの料理は？",
  "right": [
   "下の層は砕いたコーンフレーク",
   "上の層はチーズケーキ"
  ],
  "wrong": [
   "下の層はスポンジケーキ",
   "上の層はアイスクリーム",
   "スウェーデンのミートボール",
   "チョコクランチ"
  ],
  "hint": "朝ごはんに食べていたものを土台にしたケーキ。チョコクランチは「想像がつきすぎて感動しない」とやめた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 64,
    "sec": "[1:30:30] 今週のクッキング",
    "v": "3zGkoi8FuwM",
    "t": 6330
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 63,
    "sec": "[1:30:30] 今週のクッキング",
    "v": "3zGkoi8FuwM",
    "t": 5430
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 80,
    "sec": "持ち越し・決まったこと",
    "v": "3zGkoi8FuwM"
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 15,
    "sec": "[0:00:00] シャワー上がりで開始",
    "v": "3zGkoi8FuwM",
    "t": 270
   }
  ]
 },
 {
  "id": "qofte-b7",
  "dish": "qofte",
  "kind": "B",
  "q": "ジェルトレに行った日の配信のはじめに、あやとが話したことは？",
  "right": [
   "シャワーを浴びていて遅くなった",
   "配信の20分前まで昼寝していた"
  ],
  "wrong": [
   "バスに乗り遅れて遅くなった",
   "朝から山に登っていた",
   "停電で配信が遅れた",
   "朝ごはんを食べ忘れた"
  ],
  "hint": "始まりが遅れた理由と、仕事のあとの過ごしかた。朝はコーンフレークを食べていた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 12,
    "sec": "[0:00:00] シャワー上がりで開始",
    "v": "3zGkoi8FuwM",
    "t": 0
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 15,
    "sec": "[0:00:00] シャワー上がりで開始",
    "v": "3zGkoi8FuwM",
    "t": 270
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 15,
    "sec": "[0:00:00] シャワー上がりで開始",
    "v": "3zGkoi8FuwM",
    "t": 270
   }
  ]
 },
 {
  "id": "qofte-b8",
  "dish": "qofte",
  "kind": "B",
  "q": "ジェルトレに行った日に、グッズについて話したことは？",
  "right": [
   "愛用のトートバッグと缶バッジはグッズで買える",
   "トートのおすすめはブラック"
  ],
  "wrong": [
   "グッズは全部売り切れた",
   "トートのいちばんのおすすめはライム",
   "缶バッジは売っていない",
   "グッズは日本の店でしか買えない"
  ],
  "hint": "いつも使っている鞄と、付けているもの。色はライムを「気持ち悪い色」と言っていた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 37,
    "sec": "[0:34:30] グッズの話",
    "v": "3zGkoi8FuwM",
    "t": 2070
   },
   {
    "file": "streams/2026/10/2026-10-07_2202_3zGkoi8FuwM.md",
    "line": 37,
    "sec": "[0:34:30] グッズの話",
    "v": "3zGkoi8FuwM",
    "t": 2070
   }
  ]
 },
 {
  "id": "kebapi-a1",
  "dish": "kebapi",
  "kind": "A",
  "q": "ケバピ（チェバピ）は、どうやって作る料理？",
  "right": [
   "ひき肉を指ほどの棒にする",
   "炭火で焼く"
  ],
  "wrong": [
   "魚のすり身を油で揚げる",
   "豆を土鍋で焼く",
   "生地で包んで蒸す",
   "甘いシロップをかける"
  ],
  "hint": "肉の料理。バーベキューのような香りがつく焼きかた。",
  "src": [
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2152,
    "sec": "id: kebapi"
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 43,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3360
   }
  ]
 },
 {
  "id": "kebapi-a2",
  "dish": "kebapi",
  "kind": "A",
  "q": "コスモスのチェバピの味について、あやとが言ったことは？",
  "right": [
   "バーベキューのソーセージのよう",
   "炭の香りがする",
   "肉汁が広がる"
  ],
  "wrong": [
   "魚のような味",
   "甘いお菓子のよう",
   "パサパサで肉汁が無い",
   "冷たくて固い"
  ],
  "hint": "かむと口の中にじゅわっと広がるものがあった。外で焼いた肉を思い出す味。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 45,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4260
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 104,
    "sec": "facts: [0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4290
   }
  ]
 },
 {
  "id": "kebapi-a3",
  "dish": "kebapi",
  "kind": "A",
  "q": "ガイドに書いてある、ケバピの出しかたは？",
  "right": [
   "5〜10本をまとめて出す",
   "皿かパンにのせる",
   "刻んだ玉ねぎを添える"
  ],
  "wrong": [
   "1本だけを串に刺して出す",
   "スープに沈めて出す",
   "生クリームをかける",
   "凍らせて出す"
  ],
  "hint": "何本かをまとめて、野菜を添えて出てくる。",
  "src": [
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2152,
    "sec": "id: kebapi"
   }
  ]
 },
 {
  "id": "kebapi-a4",
  "dish": "kebapi",
  "kind": "A",
  "q": "北マケドニアのケバピの肉について、ガイドに書いてあることは？",
  "right": [
   "豚と牛を混ぜることが多い",
   "店によって作りが違う"
  ],
  "wrong": [
   "鶏肉だけで作るのが決まり",
   "魚のすり身で作る",
   "肉を使わず豆で作る",
   "羊の肉しか使ってはいけない"
  ],
  "hint": "旧ユーゴスラビアの国々で広く食べられ、国や店で肉の組み合わせが変わる。",
  "src": [
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2160,
    "sec": "id: kebapi"
   },
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2152,
    "sec": "id: kebapi"
   }
  ]
 },
 {
  "id": "kebapi-b1",
  "dish": "kebapi",
  "kind": "B",
  "q": "コスモスで席を待つあいだのことで、正しいものは？",
  "right": [
   "Gemini に名物を聞いた",
   "「5分ぐらい」と言われて待った"
  ],
  "wrong": [
   "店員さんに日本語で話しかけられた",
   "待たずにすぐ座れた",
   "予約の名前を伝えた",
   "雨宿りをしながら待った"
  ],
  "hint": "AI に聞いて、名物がチェバピだと分かった。5分と言われても、海外では長めに見ておく。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 43,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3360
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 63,
    "sec": "facts: [0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3390
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 68,
    "sec": "facts: [0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3390
   }
  ]
 },
 {
  "id": "kebapi-b2",
  "dish": "kebapi",
  "kind": "B",
  "q": "コスモスで、値段について言っていたことは？",
  "right": [
   "チェバピ5本は約500円",
   "梨ジュースは高くて見送った"
  ],
  "wrong": [
   "チェバピ5本で3,000円",
   "パンは1枚200円",
   "梨ジュースを2杯頼んだ",
   "全部で100円だった"
  ],
  "hint": "肉の皿はワンコインぐらい。飲みものは頼まなかった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 44,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3360
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 72,
    "sec": "facts: [0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3780
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 129,
    "sec": "facts: [0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 5520
   }
  ]
 },
 {
  "id": "kebapi-b3",
  "dish": "kebapi",
  "kind": "B",
  "q": "この配信で話した、宿のことは？",
  "right": [
   "ホステルを10日延ばした",
   "1泊1,800円ぐらいから1,400円ぐらいに下がった"
  ],
  "wrong": [
   "高級ホテルに移った",
   "1泊1万円に上がった",
   "次の日に宿を出た",
   "宿にはキッチンが無い"
  ],
  "hint": "長く泊まると言ったら安くなった。ベランダと広いキッチンが気に入っている宿。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 52,
    "sec": "[1:34:00] 今週の予定",
    "v": "UQdkUSro9Ck",
    "t": 5910
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 52,
    "sec": "[1:34:00] 今週の予定",
    "v": "UQdkUSro9Ck",
    "t": 5910
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 137,
    "sec": "facts: [1:34:00] 今週の予定",
    "v": "UQdkUSro9Ck",
    "t": 5910
   }
  ]
 },
 {
  "id": "kebapi-b4",
  "dish": "kebapi",
  "kind": "B",
  "q": "旧市街で見た看板の5文字について、正しいものは？",
  "right": [
   "はじめは「寿司」と読んだ",
   "近づくと「Bushi」だった"
  ],
  "wrong": [
   "日本料理の店の看板だった",
   "漢字で書いてあった",
   "「Sushi」と書いてあった",
   "最後まで読めなかった"
  ],
  "hint": "遠くからは日本の食べものに見えた。近くで見るとリゾート&スパの名前。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 15,
    "sec": "[0:00:00] 寝ぼけ頭で旧市街へ",
    "v": "UQdkUSro9Ck",
    "t": 420
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 15,
    "sec": "[0:00:00] 寝ぼけ頭で旧市街へ",
    "v": "UQdkUSro9Ck",
    "t": 420
   }
  ]
 },
 {
  "id": "kebapi-b5",
  "dish": "kebapi",
  "kind": "B",
  "q": "旧市街で見つけたトルコのお菓子について、あやとが言ったことは？",
  "right": [
   "「ハイチューをでかくしたような味」",
   "中東のお菓子は苦手"
  ],
  "wrong": [
   "毎日でも食べたい",
   "お土産に買い込んだ",
   "ナッツが大好き",
   "生まれて初めて見た"
  ],
  "hint": "トルコで食べて口に合わなかったお菓子。ナッツもそれほど好きではない。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 25,
    "sec": "[0:20:00] 晴れの旧市街",
    "v": "UQdkUSro9Ck",
    "t": 1440
   }
  ]
 },
 {
  "id": "kebapi-b6",
  "dish": "kebapi",
  "kind": "B",
  "q": "この配信でちら見せしたLINEスタンプについて、正しいものは？",
  "right": [
   "あやと16個とみんなの24個で計40個",
   "審査は3日ほどかかる"
  ],
  "wrong": [
   "全部で8個",
   "もう売り出していた",
   "審査は1年かかる",
   "紙に描いて郵便で送った"
  ],
  "hint": "前の日に審査に出したばかり。あやとのぶんと、みんなのぶんがある。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 31,
    "sec": "[0:38:00] LINEスタンプちら見せ",
    "v": "UQdkUSro9Ck",
    "t": 2280
   }
  ]
 },
 {
  "id": "kebapi-b7",
  "dish": "kebapi",
  "kind": "B",
  "q": "旧市街で、あやとが「高い」と言ったものは？",
  "right": [
   "砂で淹れるトルココーヒー（1,000円）",
   "ハンバーガー（1,000円）"
  ],
  "wrong": [
   "コスモスの無料のパン",
   "1杯100円の紅茶",
   "50円の揚げパン",
   "10円のガム"
  ],
  "hint": "どちらも同じくらいの値段。飲みものと、パンにはさんだ肉の料理。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 27,
    "sec": "[0:20:00] 晴れの旧市街",
    "v": "UQdkUSro9Ck",
    "t": 1860
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 50,
    "sec": "facts: [0:20:00] 晴れの旧市街",
    "v": "UQdkUSro9Ck",
    "t": 1920
   }
  ]
 },
 {
  "id": "kebapi-b8",
  "dish": "kebapi",
  "kind": "B",
  "q": "コスモスで食べたあとの話で、正しいものは？",
  "right": [
   "お腹いっぱいになった",
   "晩ご飯はクッキーだけにした"
  ],
  "wrong": [
   "もう一軒ハシゴした",
   "夜にもう一度コスモスへ行った",
   "夜中にラーメンを作った",
   "お腹が空いて屋台で買い食いした"
  ],
  "hint": "パン2枚とソーセージ5本と豆の煮込みで、けっこうボリュームがあった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 53,
    "sec": "[1:34:00] 今週の予定",
    "v": "UQdkUSro9Ck",
    "t": 6150
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 129,
    "sec": "facts: [0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 5520
   }
  ]
 },
 {
  "id": "tavche-a1",
  "dish": "tavche",
  "kind": "A",
  "q": "コスモスの豆の煮込みの、味の決め手になっていたものは？",
  "right": [
   "トマト",
   "チーズ",
   "大きい豆"
  ],
  "wrong": [
   "しょうゆ",
   "ココナッツミルク",
   "えび",
   "りんご",
   "チョコレート"
  ],
  "hint": "トマトとチーズでクリーミーになった、大きい豆の煮込みだった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 45,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4260
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 112,
    "sec": "facts: [0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4470
   }
  ]
 },
 {
  "id": "tavche-a2",
  "dish": "tavche",
  "kind": "A",
  "q": "あやとは、コスモスの豆の煮込みを何にたとえた？",
  "right": [
   "トマトパスタとクリームパスタを合わせた味",
   "豆のグラタン"
  ],
  "wrong": [
   "カレーライス",
   "みそ汁",
   "ラーメン",
   "肉じゃが",
   "おでん"
  ],
  "hint": "パスタ2つを合わせたような味で、グラタンの豆版だと言っていた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 45,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4260
   },
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2135,
    "sec": "id: tavche"
   }
  ]
 },
 {
  "id": "tavche-a3",
  "dish": "tavche",
  "kind": "A",
  "q": "タヴチェ・グラフチェは、どんな料理？",
  "right": [
   "豆の料理",
   "土鍋に入れて焼く",
   "北マケドニアの国民食とされる"
  ],
  "wrong": [
   "生の魚をのせる",
   "油で揚げる",
   "冷やして食べるデザート",
   "パイ生地で包む",
   "炭火の串焼き"
  ],
  "hint": "名前は「土鍋に入った豆」という意味。焼いた土鍋のまま出てくる。",
  "src": [
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2086,
    "sec": "id: tavche"
   }
  ]
 },
 {
  "id": "tavche-a4",
  "dish": "tavche",
  "kind": "A",
  "q": "タヴチェ・グラフチェについて、ガイドに書いてあることは？",
  "right": [
   "名前は「タヴァに入った豆」という意味",
   "テトヴォ風が人気",
   "燻製の豚肉などを足す作りもある"
  ],
  "wrong": [
   "名前は「王様のスープ」という意味",
   "名前は「鉄板で焼いた肉」という意味",
   "米を炊いて作る料理",
   "油で揚げて作る料理"
  ],
  "hint": "タヴァは素焼きの土鍋のこと。豆の料理だが、干し肉を足す作りもある。",
  "src": [
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2086,
    "sec": "id: tavche"
   },
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2094,
    "sec": "id: tavche"
   }
  ]
 },
 {
  "id": "tavche-a5",
  "dish": "tavche",
  "kind": "A",
  "q": "あやとが自分でタヴチェ・グラフチェを作ったとき、白インゲン豆はどうした？",
  "right": [
   "8時間ぐらい水で戻した",
   "1時間ぐらい煮た"
  ],
  "wrong": [
   "缶詰の豆をそのまま使った",
   "戻さずにすぐ煮た",
   "電子レンジで5分温めた",
   "油で揚げてから入れた"
  ],
  "hint": "前の晩、寝る前に豆を水につけておいた。煮る時間も長め。",
  "src": [
   {
    "file": "site/content/travel/north-macedonia/skopje-kosmos.ts",
    "line": 160,
    "sec": "h: 自分でも作れた？"
   },
   {
    "file": "site/content/travel/north-macedonia/skopje-kosmos.ts",
    "line": 157,
    "sec": "h: 自分でも作れた？"
   }
  ]
 },
 {
  "id": "tavche-b1",
  "dish": "tavche",
  "kind": "B",
  "q": "食堂コスモスに入るまでのことで、正しいものは？",
  "right": [
   "前の日に目を付けていた",
   "行列に並んで待った"
  ],
  "wrong": [
   "予約して入った",
   "空いている席にすぐ座れた",
   "閉まっていて次の日に出直した",
   "店の前に誰も並んでいなかった"
  ],
  "hint": "前の日に見つけた店。着いたら先に2組が並んでいて、しばらく待った。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 43,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3360
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 63,
    "sec": "facts: [0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3390
   }
  ]
 },
 {
  "id": "tavche-b2",
  "dish": "tavche",
  "kind": "B",
  "q": "コスモスで、あやとのテーブルに出てきたものは？",
  "right": [
   "チェバピ5本",
   "豆の煮込み",
   "無料のパン"
  ],
  "wrong": [
   "梨ジュース",
   "白いご飯",
   "パプリカのグリル",
   "スープ"
  ],
  "hint": "頼んだのは肉の料理と豆の料理の2つ。飲みものは高くて見送り、白いご飯は相席の人のもの。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 44,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3360
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 46,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4800
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.facts.json",
    "line": 129,
    "sec": "facts: [0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 5520
   }
  ]
 },
 {
  "id": "tavche-b3",
  "dish": "tavche",
  "kind": "B",
  "q": "コスモスの料理について、あやとが言ったことは？",
  "right": [
   "出てくるのが「吉野家より早い」",
   "チェバピは「バーベキューのソーセージ」",
   "豆の煮込みは「すごい当たり」"
  ],
  "wrong": [
   "料理が出るまで30分かかった",
   "豆が硬くて食べにくかった",
   "量が少なくて足りなかった",
   "チェバピは魚のような味"
  ],
  "hint": "注文してすぐに料理が来て、どちらもおいしく、おなかいっぱいになった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 44,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 3360
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 45,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4260
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 45,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4260
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 53,
    "sec": "[1:34:00] 今週の予定",
    "v": "UQdkUSro9Ck",
    "t": 6150
   }
  ]
 },
 {
  "id": "tavche-b4",
  "dish": "tavche",
  "kind": "B",
  "q": "この配信の日、コスモスへ行く前にあったことは？",
  "right": [
   "砂ぼこりのような霧を浴びて、服がドロドロになった",
   "審査に出したLINEスタンプを少し見せた"
  ],
  "wrong": [
   "雨で旧市街を歩けなかった",
   "お城の中を見学した",
   "クッキングで料理を作った",
   "バスで別の国へ移動した"
  ],
  "hint": "雨のあとの晴れた旧市街を歩いた日。高台で何かを浴びて、そのあとグッズの話もした。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "UQdkUSro9Ck"
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "UQdkUSro9Ck"
   }
  ]
 },
 {
  "id": "tavche-b5",
  "dish": "tavche",
  "kind": "B",
  "q": "食堂コスモスについて、配信で分かったことは？",
  "right": [
   "スコピエの旧市街にある",
   "お客さんがどんどん来る"
  ],
  "wrong": [
   "ホテルの中のレストラン",
   "郊外の大きなモールの中にある",
   "海辺の町にある",
   "お客さんがほとんど来ない"
  ],
  "hint": "旧市街の人気の食堂。食べているあいだも次々と人が入ってきた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 3,
    "sec": "場所",
    "v": "UQdkUSro9Ck"
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 46,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4800
   },
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2090,
    "sec": "id: tavche"
   }
  ]
 },
 {
  "id": "tavche-b6",
  "dish": "tavche",
  "kind": "B",
  "q": "この日、豆についてあやとが言ったことは？",
  "right": [
   "白インゲン豆をポトフに入れてみたい",
   "大人になって豆の良さが分かってきた"
  ],
  "wrong": [
   "豆は子どものころから大好物だった",
   "豆はもう食べたくない",
   "豆は日本から送ってもらう",
   "豆は甘く煮たものしか食べない"
  ],
  "hint": "豆の煮込みが大当たりで、次のポトフにも使ってみたくなった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 45,
    "sec": "[0:56:00] 食堂「コスモス」",
    "v": "UQdkUSro9Ck",
    "t": 4260
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 65,
    "sec": "持ち越し・決まったこと",
    "v": "UQdkUSro9Ck"
   }
  ]
 },
 {
  "id": "tavche-b7",
  "dish": "tavche",
  "kind": "B",
  "q": "この配信で決まった、そのあとの予定は？",
  "right": [
   "次の日は企画会議",
   "土曜はお城へ街歩き",
   "日曜はクッキング"
  ],
  "wrong": [
   "次の日に別の国へ移る",
   "土曜は一日じゅう宿で休む",
   "日曜は日本へ帰る",
   "週末は湖へ泳ぎに行く"
  ],
  "hint": "土日は晴れの予報。週末は街歩きと料理の2本立て。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 62,
    "sec": "持ち越し・決まったこと",
    "v": "UQdkUSro9Ck"
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 63,
    "sec": "持ち越し・決まったこと",
    "v": "UQdkUSro9Ck"
   },
   {
    "file": "streams/2026/10/2026-10-14_2200_UQdkUSro9Ck.md",
    "line": 50,
    "sec": "[1:34:00] 今週の予定",
    "v": "UQdkUSro9Ck",
    "t": 5640
   }
  ]
 },
 {
  "id": "doner-a1",
  "dish": "doner",
  "kind": "A",
  "q": "ドネル・ケバブは、どうやって作る料理？",
  "right": [
   "縦に回る串に肉を重ねて焼く",
   "外側から薄くそいで出す"
  ],
  "wrong": [
   "ひき肉を丸めてゆでる",
   "豆を土鍋で焼く",
   "魚を丸ごと揚げる",
   "生地で包んで蒸す"
  ],
  "hint": "回りながら焼ける大きな肉のかたまりを、ナイフでそいでいく。",
  "src": [
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2505,
    "sec": "id: doner"
   }
  ]
 },
 {
  "id": "doner-a2",
  "dish": "doner",
  "kind": "A",
  "q": "ガイドに書いてある、ドネルの回る串の生まれは？",
  "right": [
   "オスマン帝国で生まれた",
   "19世紀に生まれた"
  ],
  "wrong": [
   "古代ローマで生まれた",
   "日本で生まれた",
   "21世紀に生まれた",
   "アメリカで生まれた"
  ],
  "hint": "いまのトルコにつながる、昔の大きな帝国の時代。",
  "src": [
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2505,
    "sec": "id: doner"
   }
  ]
 },
 {
  "id": "doner-a3",
  "dish": "doner",
  "kind": "A",
  "q": "ハムザのケバブは、どんな味だった？",
  "right": [
   "激辛",
   "唐辛子が口の中でシャリシャリ言う",
   "「めっちゃうまい」"
  ],
  "wrong": [
   "甘くてデザートのよう",
   "味がほとんどしない",
   "冷たくて固い",
   "魚の味がした"
  ],
  "hint": "「激辛すぎる。うん。で、めっちゃうまい」と言いながら食べた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.md",
    "line": 66,
    "sec": "[2:47:30] ハムザのケバブ",
    "v": "TDArug_te90",
    "t": 10050
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 255,
    "sec": "facts: [2:47:30] ハムザのケバブ",
    "v": "TDArug_te90",
    "t": 10260
   }
  ]
 },
 {
  "id": "doner-a4",
  "dish": "doner",
  "kind": "A",
  "q": "ハムザのケバブが激辛になったのは、どうして？",
  "right": [
   "スパイシーかと聞かれて、適当にイエスと答えた",
   "ギトギトの赤いソースがかかった"
  ],
  "wrong": [
   "自分で唐辛子を足した",
   "激辛しか売っていなかった",
   "辛さを競う大会に出た",
   "日本から持ってきたからしを入れた"
  ],
  "hint": "店で何か聞かれて、よく分からないまま返事をした。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 208,
    "sec": "facts: [2:47:30] ハムザのケバブ",
    "v": "TDArug_te90",
    "t": 10140
   }
  ]
 },
 {
  "id": "doner-b1",
  "dish": "doner",
  "kind": "B",
  "q": "ハムザに決めるまでに、見送った店は？",
  "right": [
   "1個1,500円の店",
   "800円ぐらいのチェーン"
  ],
  "wrong": [
   "1個100円の屋台",
   "無料で配っていた店",
   "3,000円のコース料理の店",
   "魚料理の店"
  ],
  "hint": "旧市街のケバブは、思ったより高い店が多かった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.md",
    "line": 60,
    "sec": "[2:13:00] ケバブ探し",
    "v": "TDArug_te90",
    "t": 9000
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 96,
    "sec": "facts: [2:13:00] ケバブ探し",
    "v": "TDArug_te90",
    "t": 9000
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 119,
    "sec": "facts: [2:13:00] ケバブ探し",
    "v": "TDArug_te90",
    "t": 9120
   }
  ]
 },
 {
  "id": "doner-b2",
  "dish": "doner",
  "kind": "B",
  "q": "ハムザは、どうやって選んだ店？",
  "right": [
   "ChatGPT に聞いた",
   "旧市街でいちばん安いと言われる店"
  ],
  "wrong": [
   "地元の人に連れて行かれた",
   "行列がいちばん長かった",
   "ガイドブックで星3つだった",
   "前から知っていた行きつけ"
  ],
  "hint": "AI に聞いて、値段の安さで選んだ。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.md",
    "line": 66,
    "sec": "[2:47:30] ハムザのケバブ",
    "v": "TDArug_te90",
    "t": 10050
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 190,
    "sec": "facts: [2:47:30] ハムザのケバブ",
    "v": "TDArug_te90",
    "t": 10050
   }
  ]
 },
 {
  "id": "doner-b3",
  "dish": "doner",
  "kind": "B",
  "q": "ケバブを食べていたときに起きたことは？",
  "right": [
   "野良犬にケバブを狙われた",
   "地元の人が石を投げて助けてくれた",
   "犬は落ちたキュウリを食べた"
  ],
  "wrong": [
   "鳥にパンを取られた",
   "猫がひざに乗ってきた",
   "雨でケバブがぬれた",
   "店の人がおかわりをくれた"
  ],
  "hint": "持っていかれそうになったが、ケバブは無事。犬は別のものを食べた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.md",
    "line": 69,
    "sec": "[2:57:30] 野良犬ポチ",
    "v": "TDArug_te90",
    "t": 10650
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 282,
    "sec": "facts: [2:57:30] 野良犬ポチ",
    "v": "TDArug_te90",
    "t": 10710
   }
  ]
 },
 {
  "id": "doner-b4",
  "dish": "doner",
  "kind": "B",
  "q": "持ち帰りのケバブで、困ったことは？",
  "right": [
   "ソースで皮が持っていかれて食べにくい",
   "早歩きで運んでべちゃべちゃになった"
  ],
  "wrong": [
   "冷めて固くなった",
   "袋が破れて落とした",
   "店に財布を忘れた",
   "量が少なすぎた"
  ],
  "hint": "夕日に間に合わせようと急いだせいもあった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 259,
    "sec": "facts: [2:47:30] ハムザのケバブ",
    "v": "TDArug_te90",
    "t": 10350
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 208,
    "sec": "facts: [2:47:30] ハムザのケバブ",
    "v": "TDArug_te90",
    "t": 10140
   }
  ]
 },
 {
  "id": "doner-b5",
  "dish": "doner",
  "kind": "B",
  "q": "この日、城塞で見ようとした夕日はどうなった？",
  "right": [
   "門が閉まっていて、隣の駐車場から見た",
   "地平線に雲があって、少しだけ焼けた"
  ],
  "wrong": [
   "城塞のてっぺんで真っ赤な夕日を見た",
   "雨で何も見えなかった",
   "寝坊して見逃した",
   "船の上から見た"
  ],
  "hint": "間に合うように歩いたが、入口で中に入れないと教えてもらった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.md",
    "line": 63,
    "sec": "[2:36:30] 閉門・駐車場から夕日",
    "v": "TDArug_te90",
    "t": 9930
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 146,
    "sec": "facts: [2:36:30] 閉門・駐車場から夕日",
    "v": "TDArug_te90",
    "t": 9690
   }
  ]
 },
 {
  "id": "doner-b6",
  "dish": "doner",
  "kind": "B",
  "q": "スコピエ城塞について、正しいものは？",
  "right": [
   "入場は無料だった",
   "壊れかけに見えた堀の橋は渡らなかった"
  ],
  "wrong": [
   "入場料が3,000円だった",
   "堀の橋を走って渡った",
   "ロープウェイで登った",
   "夜中まで開いている"
  ],
  "hint": "入口で料金はかからなかった。橋は、落ちたら絶壁の堀。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 80,
    "sec": "facts: [0:36:30] 城塞の頂上",
    "v": "TDArug_te90",
    "t": 2220
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.facts.json",
    "line": 54,
    "sec": "facts: [0:33:00] 壊れかけの橋",
    "v": "TDArug_te90",
    "t": 2010
   }
  ]
 },
 {
  "id": "doner-b7",
  "dish": "doner",
  "kind": "B",
  "q": "この配信のはじめに、モールでしたことは？",
  "right": [
   "SIMを1週間用から1ヶ月用に更新した",
   "ジンバルを探した"
  ],
  "wrong": [
   "新しいスマホを買った",
   "映画を見た",
   "髪を切った",
   "靴を買った"
  ],
  "hint": "あと1ヶ月ほど滞在する予定。手ぶれを止める道具も欲しかった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.md",
    "line": 12,
    "sec": "[0:00:00] モールでSIMとジンバル",
    "v": "TDArug_te90",
    "t": 0
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.md",
    "line": 12,
    "sec": "[0:00:00] モールでSIMとジンバル",
    "v": "TDArug_te90",
    "t": 0
   }
  ]
 },
 {
  "id": "doner-b8",
  "dish": "doner",
  "kind": "B",
  "q": "この配信で決まったことは？",
  "right": [
   "旅行コンサルを恒例の企画にする",
   "次の日は1900人のお祝い会"
  ],
  "wrong": [
   "次の日に日本へ帰る",
   "配信を1か月休む",
   "LINEスタンプを出すのをやめる",
   "毎日城塞へ夕日を見に通う"
  ],
  "hint": "旅の相談に乗るのが楽しくて、続けることにした。次の日はお祝いの回。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.md",
    "line": 52,
    "sec": "[1:29:00] 旅行コンサル（通話）",
    "v": "TDArug_te90",
    "t": 6510
   },
   {
    "file": "streams/2026/10/2026-10-18_2202_TDArug_te90.md",
    "line": 81,
    "sec": "持ち越し・決まったこと",
    "v": "TDArug_te90"
   }
  ]
 },
 {
  "id": "bakery-a1",
  "dish": "bakery",
  "kind": "A",
  "q": "スコピエのパン屋について、あやとが言ったことは？",
  "right": [
   "バゲット文化があまり無い",
   "中東系のごまパンばかり"
  ],
  "wrong": [
   "どの店にもバゲットが山のようにある",
   "ごまパンは一つも無い",
   "パン屋はどこも24時間開いている",
   "日本のパン屋のチェーンばかり"
  ],
  "hint": "探していたのは、ごまの付いていない細長いパン。おしゃれな店でも見つからなかった。",
  "src": [
   {
    "file": "site/content/travel/north-macedonia/skopje-panpan.ts",
    "line": 77,
    "sec": "h: スコピエのパン屋はどんなパン？"
   },
   {
    "file": "streams/2026/10/2026-10-17_2200_hk39U7ZEKCQ.facts.json",
    "line": 299,
    "sec": "facts: [1:48:00] 最後の砦のパン屋",
    "v": "hk39U7ZEKCQ",
    "t": 6600
   },
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2311,
    "sec": "id: bakery"
   }
  ]
 },
 {
  "id": "bakery-a2",
  "dish": "bakery",
  "kind": "A",
  "q": "ごまの付いたパンについて、あやとが言ったことは？",
  "right": [
   "周りにごまの付いたパンは苦手",
   "「巻き寿司とキンパぐらい違う」"
  ],
  "wrong": [
   "ごまパンがいちばん好き",
   "ごまは体にいいので毎日食べる",
   "ごまパンを自分で焼いた",
   "ごまパンとバゲットは同じ味"
  ],
  "hint": "ごまの有る無しで、まったく別の食べものになるという、のり巻きのたとえ。",
  "src": [
   {
    "file": "site/content/travel/north-macedonia/skopje-panpan.ts",
    "line": 71,
    "sec": "h: スコピエのパン屋はどんなパン？"
   },
   {
    "file": "streams/2026/10/2026-10-17_2200_hk39U7ZEKCQ.md",
    "line": 27,
    "sec": "[0:49:00] 銅像と、ごまのパン",
    "v": "hk39U7ZEKCQ",
    "t": 2940
   }
  ]
 },
 {
  "id": "bakery-a3",
  "dish": "bakery",
  "kind": "A",
  "q": "パンパンで、あやとが選んだパンは？",
  "right": [
   "レーズンとくるみが入っていそうなパン",
   "前の日に自分で作ったパンにそっくり"
  ],
  "wrong": [
   "ごまだらけの丸いパン",
   "チョコレートのパン",
   "カレーパン",
   "食パン1斤"
  ],
  "hint": "見つけたとき「昨日の僕のパンみたいでしょ?」と笑っていた。",
  "src": [
   {
    "file": "site/content/travel/north-macedonia/skopje-panpan.ts",
    "line": 137,
    "sec": "h: パンパンのパンはどんな味？"
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.facts.json",
    "line": 218,
    "sec": "facts: [2:41:00] パンパン",
    "v": "vZ2O8pabk1g",
    "t": 10200
   }
  ]
 },
 {
  "id": "bakery-a4",
  "dish": "bakery",
  "kind": "A",
  "q": "パンパンのパンを食べて、あやとが言ったことは？",
  "right": [
   "小麦がおいしい",
   "「ちょっとばかし負けたかもしれん」"
  ],
  "wrong": [
   "固すぎて食べられない",
   "小麦の味がしない",
   "ごまがたっぷりでうれしい",
   "甘すぎて食べきれない"
  ],
  "hint": "前の日に自分で焼いたパンと比べながら食べた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.facts.json",
    "line": 310,
    "sec": "facts: [2:41:00] パンパン",
    "v": "vZ2O8pabk1g",
    "t": 10710
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 43,
    "sec": "[2:41:00] パンパン",
    "v": "vZ2O8pabk1g",
    "t": 9926
   }
  ]
 },
 {
  "id": "bakery-b1",
  "dish": "bakery",
  "kind": "B",
  "q": "パンパンでパンを買った日、泊まっていたホステルで何が起きた？",
  "right": [
   "宿が突然閉まった",
   "30分で出ていくように言われた"
  ],
  "wrong": [
   "宿代が半額になった",
   "広い部屋に移れた",
   "宿の人に誕生日を祝われた",
   "停電で一晩真っ暗だった"
  ],
  "hint": "予定に無かった緊急の配信。昼寝から起きたら、知らないおじさんが2人上がってきた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "vZ2O8pabk1g"
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.facts.json",
    "line": 12,
    "sec": "facts: [0:00:00] 30分で出ていけ",
    "v": "vZ2O8pabk1g",
    "t": 150
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 12,
    "sec": "[0:00:00] 30分で出ていけ",
    "v": "vZ2O8pabk1g",
    "t": 0
   }
  ]
 },
 {
  "id": "bakery-b2",
  "dish": "bakery",
  "kind": "B",
  "q": "閉まった宿に前払いしていた宿代は、どうなった？",
  "right": [
   "3日分（約5,000円）を現金で前払いしていた",
   "返ってこないものとあきらめた"
  ],
  "wrong": [
   "全額返ってきた",
   "倍になって返ってきた",
   "次の宿でそのまま使えた",
   "まだ払っていなかった"
  ],
  "hint": "レシートは無く、スタッフがメモしただけ。何時間も戦うより働いたほうが早い、と決めた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 13,
    "sec": "[0:00:00] 30分で出ていけ",
    "v": "vZ2O8pabk1g",
    "t": 180
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 63,
    "sec": "持ち越し・決まったこと",
    "v": "vZ2O8pabk1g"
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 28,
    "sec": "[1:04:30] オーナーへWhatsApp、返事はボット",
    "v": "vZ2O8pabk1g",
    "t": 5130
   }
  ]
 },
 {
  "id": "bakery-b3",
  "dish": "bakery",
  "kind": "B",
  "q": "重い荷物を軽くするために、あやとが捨てたものは？",
  "right": [
   "砂糖1kg",
   "小麦粉1kg"
  ],
  "wrong": [
   "パソコン",
   "パスポート",
   "冬のコート",
   "カメラ"
  ],
  "hint": "食料だけで5kgあった。新しい宿のキッチンに同じものがあって「捨てて正解やった」。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 23,
    "sec": "[0:32:00] 荷物を減らす・何か食べる",
    "v": "vZ2O8pabk1g",
    "t": 1920
   }
  ]
 },
 {
  "id": "bakery-b4",
  "dish": "bakery",
  "kind": "B",
  "q": "新しいホステルのキッチンにあったものは？",
  "right": [
   "オーブン",
   "電子レンジ",
   "砂糖"
  ],
  "wrong": [
   "炊飯器",
   "たこ焼き器",
   "食洗機",
   "冷凍のピザ"
  ],
  "hint": "「毎日オーブンクッキングしたいぐらい」と気に入ったキッチン。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 34,
    "sec": "[1:54:30] 新しいホステル",
    "v": "vZ2O8pabk1g",
    "t": 6870
   }
  ]
 },
 {
  "id": "bakery-b5",
  "dish": "bakery",
  "kind": "B",
  "q": "パンパンへ行く前に寄った郵便局は、どうだった？",
  "right": [
   "北マケドニアの祝日で閉まっていた",
   "「下には下があるわ」と言った"
  ],
  "wrong": [
   "列に3時間並んだ",
   "日本の切手を買った",
   "パソコンをその場で受け取れた",
   "夜中まで開いていた"
  ],
  "hint": "マケドニア語の依頼文を用意して向かったが、警備の人に聞くと、この日は特別な日だった。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 37,
    "sec": "[2:19:00] 郵便局は祝日で閉まっていた",
    "v": "vZ2O8pabk1g",
    "t": 8340
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.facts.json",
    "line": 169,
    "sec": "facts: [2:19:00] 郵便局は祝日で閉まっていた",
    "v": "vZ2O8pabk1g",
    "t": 8700
   }
  ]
 },
 {
  "id": "bakery-b6",
  "dish": "bakery",
  "kind": "B",
  "q": "パンパンで、値段について言っていたことは？",
  "right": [
   "買ったパンは220デナール（約660円）",
   "バゲットは約360円"
  ],
  "wrong": [
   "パンは全部無料だった",
   "バゲットは1本10円",
   "買ったパンは1万円",
   "値札が1つも無かった"
  ],
  "hint": "スーパーで買うより少し高め。北マケドニアはスーパーのパンも高めだと言っていた。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 43,
    "sec": "[2:41:00] パンパン",
    "v": "vZ2O8pabk1g",
    "t": 9660
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.facts.json",
    "line": 222,
    "sec": "facts: [2:41:00] パンパン",
    "v": "vZ2O8pabk1g",
    "t": 10260
   }
  ]
 },
 {
  "id": "bakery-b7",
  "dish": "bakery",
  "kind": "B",
  "q": "はじめてパンパンを見つけた日（10月19日）のことで、正しいものは？",
  "right": [
   "ロゴがいい店だった",
   "パンが2種類しか残っていなかった"
  ],
  "wrong": [
   "朝6時に着いて一番乗りだった",
   "行列で2時間待った",
   "全種類を1つずつ買った",
   "店は見つからずじまいだった"
  ],
  "hint": "17時に閉まるらしく、着いたのは閉店まぎわ。この日は買わずに別のカフェへ。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-19_2202_misSMBhPlkc.md",
    "line": 31,
    "sec": "[0:35:30] パンパンは閉店間際、JOYへ",
    "v": "misSMBhPlkc",
    "t": 2130
   },
   {
    "file": "streams/2026/10/2026-10-19_2202_misSMBhPlkc.facts.json",
    "line": 62,
    "sec": "facts: [0:35:30] パンパンは閉店間際、JOYへ",
    "v": "misSMBhPlkc",
    "t": 2370
   }
  ]
 },
 {
  "id": "bakery-b8",
  "dish": "bakery",
  "kind": "B",
  "q": "パンパンの店の絵を見て、あやとが思いついたことは？",
  "right": [
   "配信にも月ごとのテーマが欲しい",
   "豚のマスコットを月替わりにする"
  ],
  "wrong": [
   "パン屋を開く",
   "絵の教室に通う",
   "店の絵を買い取る",
   "配信をお休みする"
  ],
  "hint": "店の絵が月替わりらしいのを見て。10月ならかぼちゃとコウモリ。",
  "src": [
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 46,
    "sec": "[3:04:30] 月ごとのテーマを付けたい",
    "v": "vZ2O8pabk1g",
    "t": 11070
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 65,
    "sec": "持ち越し・決まったこと",
    "v": "vZ2O8pabk1g"
   },
   {
    "file": "streams/2026/10/2026-10-23_1859_vZ2O8pabk1g.md",
    "line": 65,
    "sec": "持ち越し・決まったこと",
    "v": "vZ2O8pabk1g"
   }
  ]
 },
 {
  "id": "leca-chorba-a1",
  "dish": "leca-chorba",
  "kind": "A",
  "q": "レンズ豆のスープ（チョルバ）は、どんな料理？",
  "right": [
   "レンズ豆を主役に煮たスープ",
   "煮ると豆が崩れてとろみが出る"
  ],
  "wrong": [
   "冷やして飲むデザート",
   "魚の骨でとったスープ",
   "豆を揚げたおやつ",
   "米を炊いたおかゆ"
  ],
  "hint": "皮をむいた黄色や赤の小さな豆を煮て作る。",
  "src": [
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2604,
    "sec": "id: leca-chorba"
   }
  ]
 },
 {
  "id": "leca-chorba-a2",
  "dish": "leca-chorba",
  "kind": "A",
  "q": "旧市街の食堂のレンズ豆のスープは、どんな味だった？",
  "right": [
   "ハーブの香りが強い",
   "豆の甘みが深い",
   "「本場の味」"
  ],
  "wrong": [
   "味がほとんどしない",
   "とても辛い",
   "甘すぎてデザートのよう",
   "冷たくてかたい"
  ],
  "hint": "「これが本場の味なんや」と言いながら飲んだ。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 48,
    "sec": "[0:53:00] レンズ豆スープを食べる",
    "v": "rrGvgfbFNIc",
    "t": 3180
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 176,
    "sec": "facts: [0:53:00] レンズ豆スープを食べる",
    "v": "rrGvgfbFNIc",
    "t": 3330
   }
  ]
 },
 {
  "id": "leca-chorba-a3",
  "dish": "leca-chorba",
  "kind": "A",
  "q": "レンズ豆のスープを飲んだときのことで、正しいものは？",
  "right": [
   "熱々だった",
   "レモンを搾ると爽やかになった"
  ],
  "wrong": [
   "冷めていた",
   "砂糖を入れて甘くした",
   "しょうゆをかけた",
   "半分残した"
  ],
  "hint": "温かい料理がよくて選んだスープ。途中で味を変えた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 48,
    "sec": "[0:53:00] レンズ豆スープを食べる",
    "v": "rrGvgfbFNIc",
    "t": 3180
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 48,
    "sec": "[0:53:00] レンズ豆スープを食べる",
    "v": "rrGvgfbFNIc",
    "t": 3180
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 40,
    "sec": "[0:40:30] 注文",
    "v": "rrGvgfbFNIc",
    "t": 2430
   }
  ]
 },
 {
  "id": "leca-chorba-a4",
  "dish": "leca-chorba",
  "kind": "A",
  "q": "旧市街の食堂のレンズ豆のスープの値段は？",
  "right": [
   "スープは300円",
   "パンも込みで会計は300円"
  ],
  "wrong": [
   "スープは3,000円",
   "パン代が別に1,000円",
   "会計は1万円",
   "スープは無料"
  ],
  "hint": "「他の店で食ったら倍してんで」と驚くほど安かった。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 40,
    "sec": "[0:40:30] 注文",
    "v": "rrGvgfbFNIc",
    "t": 2430
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 59,
    "sec": "[1:23:30] 会計300円",
    "v": "rrGvgfbFNIc",
    "t": 5010
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 237,
    "sec": "facts: [1:23:30] 会計300円",
    "v": "rrGvgfbFNIc",
    "t": 5100
   }
  ]
 },
 {
  "id": "leca-chorba-a5",
  "dish": "leca-chorba",
  "kind": "A",
  "q": "レンズ豆について、あやとが話したことは？",
  "right": [
   "ふだんポトフにレンズ豆を入れている",
   "帰ってから自分でもスープを作った"
  ],
  "wrong": [
   "レンズ豆は生まれて初めて食べた",
   "豆は大の苦手",
   "レンズ豆は日本から持ってきた",
   "レンズ豆はケーキにしか使わない"
  ],
  "hint": "自分の料理にもよく使う豆。おいしかったので、まねしてみた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 48,
    "sec": "[0:53:00] レンズ豆スープを食べる",
    "v": "rrGvgfbFNIc",
    "t": 3180
   },
   {
    "file": "site/content/guidebook/north-macedonia-skopje.ts",
    "line": 2630,
    "sec": "id: leca-chorba"
   }
  ]
 },
 {
  "id": "leca-chorba-b1",
  "dish": "leca-chorba",
  "kind": "B",
  "q": "食堂を探したときのことで、正しいものは？",
  "right": [
   "日本語で「大衆食堂」と検索すると日本地図が出た",
   "出てくるのはおしゃれな店ばかりだった"
  ],
  "wrong": [
   "すぐ目の前で見つかった",
   "地元の人に案内してもらった",
   "予約サイトで予約した",
   "屋台しか見つからなかった"
  ],
  "hint": "久しぶりの外食で、ローカルな食堂を探した。検索のしかたに苦労した。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 12,
    "sec": "facts: [0:13:30] 大衆食堂を探す",
    "v": "rrGvgfbFNIc",
    "t": 905
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 23,
    "sec": "facts: [0:13:30] 大衆食堂を探す",
    "v": "rrGvgfbFNIc",
    "t": 1080
   }
  ]
 },
 {
  "id": "leca-chorba-b2",
  "dish": "leca-chorba",
  "kind": "B",
  "q": "レンズ豆のスープを飲んだ店は、どんな店？",
  "right": [
   "Googleマップの星5が125件",
   "旧市街の超裏通りの奥にある"
  ],
  "wrong": [
   "星1ばかりの店",
   "駅前の大きなレストラン",
   "ホステルの中の食堂",
   "テレビで紹介された有名店"
  ],
  "hint": "口コミの評判がやけにいい隠れ店。入口が分かりにくく、路地をうろついた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "rrGvgfbFNIc"
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 71,
    "sec": "facts: [0:35:30] 旧市街の路地で店探し",
    "v": "rrGvgfbFNIc",
    "t": 2280
   }
  ]
 },
 {
  "id": "leca-chorba-b3",
  "dish": "leca-chorba",
  "kind": "B",
  "q": "店を探す途中で、あやとが見つけたものは？",
  "right": [
   "ストリートビューを撮りながら歩く人",
   "その人について歩いて手を振った"
  ],
  "wrong": [
   "有名人のロケ",
   "道に落ちていたお金",
   "野生のクマ",
   "日本の友だち"
  ],
  "hint": "「北マケドニアのGoogleマップに僕映ります」と喜んでいた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 33,
    "sec": "[0:27:30] ワンピースとストリートビュー",
    "v": "rrGvgfbFNIc",
    "t": 1950
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 33,
    "sec": "[0:27:30] ワンピースとストリートビュー",
    "v": "rrGvgfbFNIc",
    "t": 1950
   }
  ]
 },
 {
  "id": "leca-chorba-b4",
  "dish": "leca-chorba",
  "kind": "B",
  "q": "店先にいた子猫について、正しいものは？",
  "right": [
   "白黒の子猫が2匹いた",
   "たぶんお兄ちゃんと弟",
   "弟はビビりでなかなか食べられなかった"
  ],
  "wrong": [
   "子犬が3匹いた",
   "店の中で飼われていた",
   "2匹ともすぐ抱っこさせてくれた",
   "生まれたばかりで目が開いていなかった"
  ],
  "hint": "取り合いになると、強いほうばかり食べていた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 37,
    "sec": "[0:35:30] 旧市街の路地で店探し",
    "v": "rrGvgfbFNIc",
    "t": 2340
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 337,
    "sec": "facts: [1:26:30] 子猫2匹にチュール",
    "v": "rrGvgfbFNIc",
    "t": 6210
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 362,
    "sec": "facts: [1:26:30] 子猫2匹にチュール",
    "v": "rrGvgfbFNIc",
    "t": 6750
   }
  ]
 },
 {
  "id": "leca-chorba-b5",
  "dish": "leca-chorba",
  "kind": "B",
  "q": "子猫にチュールをあげたときのことで、正しいものは？",
  "right": [
   "噛まれないように手袋をした",
   "食べ切ると見向きもされず「食い逃げ」",
   "最後は撫でさせてもらえなかった"
  ],
  "wrong": [
   "素手で撫でながらあげた",
   "猫がチュールを残した",
   "最後はひざに乗ってきた",
   "店の中であげた"
  ],
  "hint": "1缶まるごとあげたのに「完全に嫌われました」。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 278,
    "sec": "facts: [1:26:30] 子猫2匹にチュール",
    "v": "rrGvgfbFNIc",
    "t": 5310
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 66,
    "sec": "[1:26:30] 子猫2匹にチュール",
    "v": "rrGvgfbFNIc",
    "t": 6780
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 68,
    "sec": "[1:26:30] 子猫2匹にチュール",
    "v": "rrGvgfbFNIc",
    "t": 7110
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 289,
    "sec": "facts: [1:26:30] 子猫2匹にチュール",
    "v": "rrGvgfbFNIc",
    "t": 5340
   }
  ]
 },
 {
  "id": "leca-chorba-b6",
  "dish": "leca-chorba",
  "kind": "B",
  "q": "この配信の題の「企画会議」は、どうなった？",
  "right": [
   "明日の料理決めを忘れていた",
   "外食と猫で時間が過ぎた"
  ],
  "wrong": [
   "3時間かけて全部決めた",
   "料理の材料をぜんぶ買った",
   "会議の場所に遅刻した",
   "次の国の行き先を決めた"
  ],
  "hint": "最後に気づいて「やらかしました」。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 71,
    "sec": "[2:01:30] 企画会議を忘れていた",
    "v": "rrGvgfbFNIc",
    "t": 7290
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.facts.json",
    "line": 438,
    "sec": "facts: [2:01:30] 企画会議を忘れていた",
    "v": "rrGvgfbFNIc",
    "t": 7320
   }
  ]
 },
 {
  "id": "leca-chorba-b7",
  "dish": "leca-chorba",
  "kind": "B",
  "q": "この配信で話した、これからのことは？",
  "right": [
   "来年1月にトルコへ行く",
   "登録者2000人まであと56人"
  ],
  "wrong": [
   "来月日本へ帰る",
   "登録者が1万人を超えた",
   "インドには行かない",
   "配信をやめる"
  ],
  "hint": "インドへの飛行機が出る国に寄る。登録者の節目も近い。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 49,
    "sec": "[0:53:00] レンズ豆スープを食べる",
    "v": "rrGvgfbFNIc",
    "t": 3720
   },
   {
    "file": "streams/2026/11/2026-11-05_2159_rrGvgfbFNIc.md",
    "line": 74,
    "sec": "[2:03:30] 登録者数と締め",
    "v": "rrGvgfbFNIc",
    "t": 7410
   }
  ]
 },
 {
  "id": "banitsa-a1",
  "dish": "banitsa",
  "kind": "A",
  "q": "あやとが選んだバニツァに入っていたものは？",
  "right": [
   "チーズ",
   "卵"
  ],
  "wrong": [
   "アップルシナモン",
   "くるみ",
   "ポテト",
   "ほうれん草",
   "挽き肉"
  ],
  "hint": "いろいろ並んでいた中から、定番らしいものを選んだ。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 35,
    "sec": "[0:30:30] パン屋「フレバー」でバニツァ選び",
    "v": "hJ6vFAGX3rI",
    "t": 1830
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 34,
    "sec": "[0:30:30] パン屋「フレバー」でバニツァ選び",
    "v": "hJ6vFAGX3rI",
    "t": 1830
   }
  ]
 },
 {
  "id": "banitsa-a2",
  "dish": "banitsa",
  "kind": "A",
  "q": "このバニツァの食べごたえで、あやとが言ったことは？",
  "right": [
   "外はパリパリ",
   "中はねっとり",
   "チーズが濃くてしょっぱい"
  ],
  "wrong": [
   "中までサクサクで軽い",
   "甘くてデザートのよう",
   "熱々で湯気が立っていた",
   "チーズが少なめ"
  ],
  "hint": "パイ生地の外と中で食感が違い、チーズがごろごろ。熱々でなかったのは少し残念だった。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 41,
    "sec": "[0:39:00] 値段と実食",
    "v": "hJ6vFAGX3rI",
    "t": 2460
   },
   {
    "file": "site/content/guidebook/bulgaria-sofia-went.ts",
    "line": 278,
    "sec": "278行目"
   }
  ]
 },
 {
  "id": "banitsa-a3",
  "dish": "banitsa",
  "kind": "A",
  "q": "バニツァは、どんな食べもの？",
  "right": [
   "薄いパイ生地で作る",
   "ブルガリアの朝の定番"
  ],
  "wrong": [
   "お米を炊いて作る",
   "生地を油で揚げたドーナツ",
   "冷たいデザート",
   "串に刺して焼く"
  ],
  "hint": "パン屋で買える、朝ごはんの定番の焼きもの。",
  "src": [
   {
    "file": "site/content/guidebook/bulgaria-sofia.ts",
    "line": 417,
    "sec": "id: banitsa"
   }
  ]
 },
 {
  "id": "banitsa-a4",
  "dish": "banitsa",
  "kind": "A",
  "q": "パン屋フレバーに並んでいたバニツァの種類は？",
  "right": [
   "アップルシナモンとくるみ",
   "ビーガン（ポテト入り）",
   "ほうれん草とチーズと卵"
  ],
  "wrong": [
   "チョコバナナ",
   "えびとアボカド",
   "納豆",
   "照り焼きチキン"
  ],
  "hint": "丸いものを想像していたが、形も中身もさまざま。甘いものから野菜のものまであった。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 34,
    "sec": "[0:30:30] パン屋「フレバー」でバニツァ選び",
    "v": "hJ6vFAGX3rI",
    "t": 1830
   },
   {
    "file": "site/content/guidebook/bulgaria-sofia-went.ts",
    "line": 68,
    "sec": "68行目"
   }
  ]
 },
 {
  "id": "banitsa-b1",
  "dish": "banitsa",
  "kind": "B",
  "q": "バニツァの値段について、正しいものは？",
  "right": [
   "3.6ユーロだった",
   "日本円で約638円"
  ],
  "wrong": [
   "1ユーロもしなかった",
   "無料でもらえた",
   "日本円で約150円",
   "観光客だけ高い値段だった"
  ],
  "hint": "物価の高さに驚いた。値札があり、地元の人と同じ値段だった。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 40,
    "sec": "[0:39:00] 値段と実食",
    "v": "hJ6vFAGX3rI",
    "t": 2340
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 41,
    "sec": "[0:39:00] 値段と実食",
    "v": "hJ6vFAGX3rI",
    "t": 2460
   }
  ]
 },
 {
  "id": "banitsa-b2",
  "dish": "banitsa",
  "kind": "B",
  "q": "パン屋に入ってからのことで、正しいものは？",
  "right": [
   "丸いものを想像していたが、形も中身もいろいろあった",
   "2階のイートインスペースで食べた"
  ],
  "wrong": [
   "店の前のベンチで食べた",
   "持ち帰って宿で食べた",
   "1種類しか売っていなかった",
   "店が閉まっていた"
  ],
  "hint": "並んでいたバニツァは想像と違っていた。選んだあと、暖かい上の階へ。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 33,
    "sec": "[0:30:30] パン屋「フレバー」でバニツァ選び",
    "v": "hJ6vFAGX3rI",
    "t": 1830
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 36,
    "sec": "[0:30:30] パン屋「フレバー」でバニツァ選び",
    "v": "hJ6vFAGX3rI",
    "t": 2160
   }
  ]
 },
 {
  "id": "banitsa-b3",
  "dish": "banitsa",
  "kind": "B",
  "q": "このバニツァについて、あやとが「似ている」「近い」と言ったものは？",
  "right": [
   "ジョージアのチーズパイ",
   "北マケドニアやアルバニアのチーズ"
  ],
  "wrong": [
   "日本のメロンパン",
   "イタリアのピザ",
   "フランスのクロワッサン",
   "トルコのケバブ"
  ],
  "hint": "前に旅した国の、チーズの食べものを思い出していた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 41,
    "sec": "[0:39:00] 値段と実食",
    "v": "hJ6vFAGX3rI",
    "t": 2460
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 42,
    "sec": "[0:39:00] 値段と実食",
    "v": "hJ6vFAGX3rI",
    "t": 2340
   }
  ]
 },
 {
  "id": "banitsa-b4",
  "dish": "banitsa",
  "kind": "B",
  "q": "この配信で、パン屋の前に寄ったところは？",
  "right": [
   "元モスクの正教会（七聖人教会）",
   "お菓子の家のような店",
   "クリスマスマーケット近くの通り"
  ],
  "wrong": [
   "ソフィアの大聖堂の中",
   "女性市場の食堂",
   "ヨーグルトの工場",
   "山の上の展望台"
  ],
  "hint": "通りを歩いて、かわいい店と、もとはモスクだった教会に寄った。大聖堂は次の日の予定。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 3,
    "sec": "場所",
    "v": "hJ6vFAGX3rI"
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 75,
    "sec": "[1:41:30] 大聖堂は明日に",
    "v": "hJ6vFAGX3rI",
    "t": 6090
   }
  ]
 },
 {
  "id": "banitsa-b5",
  "dish": "banitsa",
  "kind": "B",
  "q": "バニツァを食べたあとに、あやとが話したことは？",
  "right": [
   "世界一周キッチンカーの構想は難しい",
   "あやと島を旅ブログのようにする計画",
   "明日は大聖堂へ行く"
  ],
  "wrong": [
   "明日はビリヤニを作る",
   "パン屋で働くことにした",
   "次はセルビアへ移動する",
   "明日は海で泳ぐ"
  ],
  "hint": "食後は旅の夢と、島のページの作り直しの話。次の行き先はルーマニア。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "hJ6vFAGX3rI"
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 94,
    "sec": "持ち越し・決まったこと",
    "v": "hJ6vFAGX3rI"
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 96,
    "sec": "持ち越し・決まったこと",
    "v": "hJ6vFAGX3rI"
   }
  ]
 },
 {
  "id": "banitsa-b6",
  "dish": "banitsa",
  "kind": "B",
  "q": "元モスクの七聖人教会について、調べて分かったことは？",
  "right": [
   "1547年にモスクとして建てられた",
   "1901年に壊さず教会に改築された",
   "倉庫や刑務所だった時代もある"
  ],
  "wrong": [
   "去年建てられたばかり",
   "もとは日本のお寺だった",
   "今もモスクとして使われている",
   "一度も使われたことがない"
  ],
  "hint": "オスマン帝国の時代に建ち、黒い石から「黒いモスク」と呼ばれた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 25,
    "sec": "[0:19:00] 元モスクの七聖人教会",
    "v": "hJ6vFAGX3rI",
    "t": 1230
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.facts.json",
    "line": 75,
    "sec": "facts: [0:19:00] 元モスクの七聖人教会",
    "v": "hJ6vFAGX3rI",
    "t": 1290
   }
  ]
 },
 {
  "id": "banitsa-b7",
  "dish": "banitsa",
  "kind": "B",
  "q": "世界一周キッチンカーの構想で、あやとが言ったことは？",
  "right": [
   "実現の確率は10％ほど",
   "大きなキッチンカーは600万〜1500万円ほど",
   "ビザや保健所の許可が大きな課題"
  ],
  "wrong": [
   "もう車を買った",
   "来月から出店する",
   "1日で1億円もうかる",
   "許可はどこの国でもいらない"
  ],
  "hint": "老後の夢と世界一周を合わせた妄想。試算すると赤字になりそうで「ロマン以外に何もない」。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 53,
    "sec": "[0:53:30] 世界一周キッチンカー構想",
    "v": "hJ6vFAGX3rI",
    "t": 3210
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 54,
    "sec": "[0:53:30] 世界一周キッチンカー構想",
    "v": "hJ6vFAGX3rI",
    "t": 3630
   },
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 58,
    "sec": "[0:53:30] 世界一周キッチンカー構想",
    "v": "hJ6vFAGX3rI",
    "t": 4440
   }
  ]
 },
 {
  "id": "banitsa-b8",
  "dish": "banitsa",
  "kind": "B",
  "q": "この配信で話した、ボザのことは？",
  "right": [
   "ブルガリアの甘酒のような飲みもの",
   "1Lで約100円",
   "濃厚でなかなか減らない"
  ],
  "wrong": [
   "炭酸のジュース",
   "1杯3,000円",
   "冷たいアイスクリーム",
   "苦くて一口でやめた"
  ],
  "hint": "前の日に買った飲みもの。麦芽の甘みがあっておいしいが、量が多い。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-15_2158_hJ6vFAGX3rI.md",
    "line": 82,
    "sec": "[1:48:30] ボザと晩ごはん",
    "v": "hJ6vFAGX3rI",
    "t": 6510
   }
  ]
 },
 {
  "id": "musaka-a1",
  "dish": "musaka",
  "kind": "A",
  "q": "このムサカに入っていたものは？",
  "right": [
   "挽き肉",
   "じゃがいも",
   "にんじん"
  ],
  "wrong": [
   "お米",
   "えび",
   "りんご",
   "豆腐",
   "チョコレート"
  ],
  "hint": "パプリカの風味の肉と、根の野菜が2つ。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 67,
    "sec": "[1:37:00] 女性市場の食堂",
    "v": "aGOz5otlEs8",
    "t": 6120
   }
  ]
 },
 {
  "id": "musaka-a2",
  "dish": "musaka",
  "kind": "A",
  "q": "ムサカの上にのせて焼いていたソースの材料は？",
  "right": [
   "ヨーグルト",
   "卵"
  ],
  "wrong": [
   "トマトケチャップ",
   "しょうゆ",
   "カレー粉",
   "はちみつ",
   "マヨネーズ"
  ],
  "hint": "ブルガリアらしい乳製品と、オムレツのようになるもの。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 67,
    "sec": "[1:37:00] 女性市場の食堂",
    "v": "aGOz5otlEs8",
    "t": 6120
   },
   {
    "file": "site/content/travel/bulgaria/sofia-nevsky.ts",
    "line": 150,
    "sec": "h: ムサカはどんな味だった？"
   }
  ]
 },
 {
  "id": "musaka-a3",
  "dish": "musaka",
  "kind": "A",
  "q": "ブルガリアのムサカは、どんな料理？",
  "right": [
   "家庭料理",
   "焼いて作る"
  ],
  "wrong": [
   "生で食べる",
   "油で揚げる",
   "冷やして食べるデザート",
   "串に刺して焼く"
  ],
  "hint": "おうちでも作れる、ソースをのせて焼く料理。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 67,
    "sec": "[1:37:00] 女性市場の食堂",
    "v": "aGOz5otlEs8",
    "t": 6120
   }
  ]
 },
 {
  "id": "musaka-a4",
  "dish": "musaka",
  "kind": "A",
  "q": "ガイドに書いてある、ブルガリアのムサカのことは？",
  "right": [
   "豚と牛の合いびきで作る",
   "上にヨーグルト（と卵）をかけてオーブンで焼くのが基本",
   "じゃがいもを使わない白いムサカもある"
  ],
  "wrong": [
   "必ず羊の肉で作る",
   "お米が主役",
   "鍋で煮て汁ごと飲む",
   "ブルガリアではほとんど食べない"
  ],
  "hint": "ギリシャのものと上がけが違う。ロドピ地方には変わった作りもある。",
  "src": [
   {
    "file": "site/content/bulgaria.ts",
    "line": 115,
    "sec": "115行目"
   },
   {
    "file": "site/content/bulgaria.ts",
    "line": 115,
    "sec": "115行目"
   },
   {
    "file": "site/content/bulgaria.ts",
    "line": 115,
    "sec": "115行目"
   }
  ]
 },
 {
  "id": "musaka-a5",
  "dish": "musaka",
  "kind": "A",
  "q": "ムサカが食べられる場所として、ガイドに書いてあるのは？",
  "right": [
   "食堂",
   "メハナ",
   "テイクアウトの惣菜店"
  ],
  "wrong": [
   "自動販売機",
   "映画館",
   "郵便局",
   "本屋"
  ],
  "hint": "店で座って食べるところと、持ち帰りのところ。",
  "src": [
   {
    "file": "site/content/bulgaria.ts",
    "line": 115,
    "sec": "115行目"
   }
  ]
 },
 {
  "id": "musaka-b1",
  "dish": "musaka",
  "kind": "B",
  "q": "ムサカにありつくまでのことで、正しいものは？",
  "right": [
   "はじめはスープの店を探していた",
   "目当ての店が昼休みで閉まっていた"
  ],
  "wrong": [
   "予約していた店に入った",
   "ムサカはもともとこの日の予定だった",
   "宿のキッチンで自分で作った",
   "スープの店でムサカを食べた"
  ],
  "hint": "スープをやめてブルガリア料理の店へ向かったが、地図に出ていない中休みだった。ムサカは別の日の予定だった。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 53,
    "sec": "[1:01:00] スープ探し",
    "v": "aGOz5otlEs8",
    "t": 3660
   },
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 53,
    "sec": "[1:01:00] スープ探し",
    "v": "aGOz5otlEs8",
    "t": 3660
   },
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 56,
    "sec": "[1:01:00] スープ探し",
    "v": "aGOz5otlEs8",
    "t": 4650
   },
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 63,
    "sec": "[1:34:00] 休憩で閉店",
    "v": "aGOz5otlEs8",
    "t": 5640
   },
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 63,
    "sec": "[1:34:00] 休憩で閉店",
    "v": "aGOz5otlEs8",
    "t": 5640
   }
  ]
 },
 {
  "id": "musaka-b2",
  "dish": "musaka",
  "kind": "B",
  "q": "ムサカを食べた食堂について、正しいものは？",
  "right": [
   "女性市場の中にある",
   "100g単位の量り売り"
  ],
  "wrong": [
   "駅の中にある",
   "1皿20ユーロの高級店",
   "日本料理の店",
   "ホテルの最上階にある"
  ],
  "hint": "市場の中の、ブルガリア料理の速い店。料理は量って売っている。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 66,
    "sec": "[1:37:00] 女性市場の食堂",
    "v": "aGOz5otlEs8",
    "t": 5820
   },
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 67,
    "sec": "[1:37:00] 女性市場の食堂",
    "v": "aGOz5otlEs8",
    "t": 6090
   }
  ]
 },
 {
  "id": "musaka-b3",
  "dish": "musaka",
  "kind": "B",
  "q": "ムサカの値段について、正しいものは？",
  "right": [
   "約4ユーロのおまかせを頼んだ",
   "ムサカは3ユーロほど"
  ],
  "wrong": [
   "30ユーロほど",
   "無料だった",
   "10ユーロほど",
   "1ユーロもしなかった"
  ],
  "hint": "おまかせで頼んだら、そのうちのムサカは数ユーロだった。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 67,
    "sec": "[1:37:00] 女性市場の食堂",
    "v": "aGOz5otlEs8",
    "t": 6120
   },
   {
    "file": "site/content/guidebook/bulgaria-sofia-went.ts",
    "line": 295,
    "sec": "295行目"
   }
  ]
 },
 {
  "id": "musaka-b4",
  "dish": "musaka",
  "kind": "B",
  "q": "ムサカを食べた日の配信で、ほかにあったことは？",
  "right": [
   "金色のドームの大聖堂の中を見て回った",
   "昼のクリスマスマーケットを歩いた",
   "明日はビリヤニを作ると予告した"
  ],
  "wrong": [
   "雪の中を歩いた",
   "夜のバスで別の国へ向かった",
   "パン屋でバニツァを食べた",
   "LINEスタンプを見せた"
  ],
  "hint": "晴れたソフィアで、公園・マーケット・大きな教会を回った日。次の日は料理の配信。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "aGOz5otlEs8"
   },
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "aGOz5otlEs8"
   }
  ]
 },
 {
  "id": "musaka-b5",
  "dish": "musaka",
  "kind": "B",
  "q": "ムサカを食べたあやとの感想は？",
  "right": [
   "肉じゃがのオムレツのよう",
   "家でも作れる",
   "美味しい"
  ],
  "wrong": [
   "辛すぎて食べられない",
   "甘いケーキのよう",
   "魚の味がする",
   "おいしくない"
  ],
  "hint": "日本の家庭料理に似ていて、自分でも作れそうだと思った。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 67,
    "sec": "[1:37:00] 女性市場の食堂",
    "v": "aGOz5otlEs8",
    "t": 6120
   },
   {
    "file": "site/content/guidebook/bulgaria-sofia-went.ts",
    "line": 295,
    "sec": "295行目"
   }
  ]
 },
 {
  "id": "musaka-b6",
  "dish": "musaka",
  "kind": "B",
  "q": "はじめに入ったスープの店で、あやとが迷った理由は？",
  "right": [
   "トマトクリームやブロッコリーなど、伝統的でないメニューばかり",
   "ヨーグルトスープは週末だけの店があるらしい"
  ],
  "wrong": [
   "店が満席だった",
   "日本語のメニューしかなかった",
   "1杯50ユーロだった",
   "店員さんに追い出された"
  ],
  "hint": "食べたかったのはブルガリアの伝統の味。チェーンのスープでは「しょうもない」。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 54,
    "sec": "[1:01:00] スープ探し",
    "v": "aGOz5otlEs8",
    "t": 4110
   },
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 55,
    "sec": "[1:01:00] スープ探し",
    "v": "aGOz5otlEs8",
    "t": 4399
   },
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 56,
    "sec": "[1:01:00] スープ探し",
    "v": "aGOz5otlEs8",
    "t": 4650
   }
  ]
 },
 {
  "id": "musaka-b7",
  "dish": "musaka",
  "kind": "B",
  "q": "大聖堂について、ジェミニで予習して分かったことは？",
  "right": [
   "露土戦争で戦ったロシア兵を悼んで建てられた",
   "正式名称はアレクサンドル・ネフスキー大聖堂",
   "ドームは金色"
  ],
  "wrong": [
   "去年完成したばかり",
   "日本の建築家が建てた",
   "地下鉄の駅の中にある",
   "ドームは真っ黒"
  ],
  "hint": "オスマン帝国からの解放にかかわる大聖堂。名前は聖人にちなむ。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-17_2201_aGOz5otlEs8.md",
    "line": 33,
    "sec": "[0:32:30] 外観と予習",
    "v": "aGOz5otlEs8",
    "t": 2040
   }
  ]
 },
 {
  "id": "mekitsa-a1",
  "dish": "mekitsa",
  "kind": "A",
  "q": "メキツァは、どんな食べもの？",
  "right": [
   "ヨーグルト入りの生地を揚げる",
   "膨らんだ揚げパン"
  ],
  "wrong": [
   "薄いパイ生地を焼く",
   "米を炊いて丸める",
   "生地を蒸したまんじゅう",
   "冷やして固めたゼリー"
  ],
  "hint": "日本の給食にも、よく似た食べものがある。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.facts.json",
    "line": 34,
    "sec": "facts: [0:20:00] 揚げパン（メキツァ）を食べに行く",
    "v": "KjB_aBsTIf0",
    "t": 1260
   },
   {
    "file": "site/content/travel/bulgaria/sofia-mekitsa.ts",
    "line": 72,
    "sec": "h: メキツァってどんな揚げパン？"
   }
  ]
 },
 {
  "id": "mekitsa-a2",
  "dish": "mekitsa",
  "kind": "A",
  "q": "メキツァに、ふつうのせるものは？",
  "right": [
   "粉砂糖",
   "ジャム",
   "白チーズ"
  ],
  "wrong": [
   "しょうゆ",
   "生の魚",
   "カレー",
   "納豆"
  ],
  "hint": "朝のおやつ。甘いものと、ブルガリアらしい乳製品。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.facts.json",
    "line": 34,
    "sec": "facts: [0:20:00] 揚げパン（メキツァ）を食べに行く",
    "v": "KjB_aBsTIf0",
    "t": 1260
   }
  ]
 },
 {
  "id": "mekitsa-a3",
  "dish": "mekitsa",
  "kind": "A",
  "q": "メキツァを注文したときのことで、正しいものは？",
  "right": [
   "蜂蜜ナッツを選んだ",
   "ヌテラは全部ヌテラ味になるのでやめた"
  ],
  "wrong": [
   "ヌテラを2つ頼んだ",
   "白チーズを選んだ",
   "何ものせずに頼んだ",
   "売り切れで買えなかった"
  ],
  "hint": "もう1つの候補は、かけると全部その味になってしまうのでやめた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 39,
    "sec": "[0:33:30] 注文して食べる",
    "v": "KjB_aBsTIf0",
    "t": 2010
   },
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.facts.json",
    "line": 84,
    "sec": "facts: [0:33:30] 注文して食べる",
    "v": "KjB_aBsTIf0",
    "t": 2220
   }
  ]
 },
 {
  "id": "mekitsa-a4",
  "dish": "mekitsa",
  "kind": "A",
  "q": "蜂蜜ナッツのメキツァは、どんな味だった？",
  "right": [
   "めちゃくちゃ甘い",
   "給食の揚げパンを思い出す",
   "コーヒーに合う"
  ],
  "wrong": [
   "しょっぱくて辛い",
   "味がほとんどしない",
   "苦くて食べられない",
   "魚の味がする"
  ],
  "hint": "外はサクサク。蜂蜜の甘さが広がって、最後に昔なつかしい香りが抜けていく。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 40,
    "sec": "[0:33:30] 注文して食べる",
    "v": "KjB_aBsTIf0",
    "t": 2490
   },
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.facts.json",
    "line": 271,
    "sec": "facts: [0:33:30] 注文して食べる",
    "v": "KjB_aBsTIf0",
    "t": 2850
   }
  ]
 },
 {
  "id": "mekitsa-a5",
  "dish": "mekitsa",
  "kind": "A",
  "q": "メキツァを受け取ったときのことで、正しいものは？",
  "right": [
   "おばちゃんが目の前で揚げてくれた",
   "揚げたてがすぐ出てきた",
   "蜂蜜がデロンデロンでこぼした"
  ],
  "wrong": [
   "1時間待たされた",
   "冷めたものを温め直してくれた",
   "箱に入れて持ち帰った",
   "蜂蜜がかかっていなかった"
  ],
  "hint": "「早いですね。これ早くていいね。」持ち上げたら、さっそく大変なことに。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.facts.json",
    "line": 102,
    "sec": "facts: [0:33:30] 注文して食べる",
    "v": "KjB_aBsTIf0",
    "t": 2280
   },
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.facts.json",
    "line": 118,
    "sec": "facts: [0:33:30] 注文して食べる",
    "v": "KjB_aBsTIf0",
    "t": 2280
   },
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.facts.json",
    "line": 177,
    "sec": "facts: [0:33:30] 注文して食べる",
    "v": "KjB_aBsTIf0",
    "t": 2640
   }
  ]
 },
 {
  "id": "mekitsa-b1",
  "dish": "mekitsa",
  "kind": "B",
  "q": "メキツァの店は、どうやって見つけた？",
  "right": [
   "あやと島の「近くの店を探す」機能で",
   "口コミ2,300件ほどの人気店"
  ],
  "wrong": [
   "地元の人に連れて行ってもらった",
   "テレビで見た",
   "宿の受付で教わった",
   "看板に引き寄せられた"
  ],
  "hint": "島の新しい機能を、ブルガリアに来る人に使ってほしいと宣伝していた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 32,
    "sec": "[0:20:00] 揚げパン（メキツァ）を食べに行く",
    "v": "KjB_aBsTIf0",
    "t": 1200
   }
  ]
 },
 {
  "id": "mekitsa-b2",
  "dish": "mekitsa",
  "kind": "B",
  "q": "店に入ってからのことで、正しいものは？",
  "right": [
   "客はあやとだけだった",
   "2階席で食べた",
   "ケーキやパイもいっぱい並んでいた"
  ],
  "wrong": [
   "行列で1時間待った",
   "満席で外で食べた",
   "店員さんが日本語を話した",
   "パンが1種類しかなかった"
  ],
  "hint": "空いていて、上の階へ。腰が痛くて座るのに苦労した。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 39,
    "sec": "[0:33:30] 注文して食べる",
    "v": "KjB_aBsTIf0",
    "t": 2310
   },
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.facts.json",
    "line": 65,
    "sec": "facts: [0:33:30] 注文して食べる",
    "v": "KjB_aBsTIf0",
    "t": 2010
   }
  ]
 },
 {
  "id": "mekitsa-b3",
  "dish": "mekitsa",
  "kind": "B",
  "q": "この配信の「重大発表」は？",
  "right": [
   "LINEスタンプの発売",
   "申請から5週間かかった"
  ],
  "wrong": [
   "日本へ帰る",
   "引っ越しをする",
   "配信をやめる",
   "新しいチャンネルを作る"
  ],
  "hint": "最初から「今日は重大発表がある」と焦らしていた。待ちに待ったもの。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 47,
    "sec": "[0:52:30] LINEスタンプ発売発表",
    "v": "KjB_aBsTIf0",
    "t": 3150
   },
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 13,
    "sec": "[0:00:00] 雑談・ブルガリアはあと2日",
    "v": "KjB_aBsTIf0",
    "t": 180
   }
  ]
 },
 {
  "id": "mekitsa-b4",
  "dish": "mekitsa",
  "kind": "B",
  "q": "発売したLINEスタンプについて、正しいものは？",
  "right": [
   "70コイン（約190円）",
   "全部で40種類",
   "「あやと島」で検索すると出る"
  ],
  "wrong": [
   "無料で配っている",
   "全部で3種類",
   "1セット1万円",
   "日本では買えない"
  ],
  "hint": "あやとの口癖と、みんなのキャラのスタンプ。順に使うと会話になる並び。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 48,
    "sec": "[0:52:30] LINEスタンプ発売発表",
    "v": "KjB_aBsTIf0",
    "t": 3210
   },
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 50,
    "sec": "[0:52:30] LINEスタンプ発売発表",
    "v": "KjB_aBsTIf0",
    "t": 3750
   }
  ]
 },
 {
  "id": "mekitsa-b5",
  "dish": "mekitsa",
  "kind": "B",
  "q": "この配信で話した、ノマドキッチンカー計画のことは？",
  "right": [
   "成功確率が1%ほどから10%ほどに上がった",
   "最大の壁は就労ビザと保健所の許可"
  ],
  "wrong": [
   "100%決まった",
   "あきらめて0%になった",
   "もうキッチンカーを買った",
   "壁は特に無い"
  ],
  "hint": "昔からの友達の社長と話して、道が少し開けた。まだ決まってはいない。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 62,
    "sec": "[1:29:00] キッチンカー成功確率が1%→10%に",
    "v": "KjB_aBsTIf0",
    "t": 5340
   },
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 63,
    "sec": "[1:29:00] キッチンカー成功確率が1%→10%に",
    "v": "KjB_aBsTIf0",
    "t": 5460
   }
  ]
 },
 {
  "id": "mekitsa-b6",
  "dish": "mekitsa",
  "kind": "B",
  "q": "ルーマニアへの移動について、この配信で話したことは？",
  "right": [
   "土曜にルーマニアへ移る",
   "バスは20時発"
  ],
  "wrong": [
   "飛行機で移る",
   "来月に移る",
   "船で移る",
   "歩いて国境を越える"
  ],
  "hint": "ブルガリアはあと2日。夜のうちに着く便。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 12,
    "sec": "[0:00:00] 雑談・ブルガリアはあと2日",
    "v": "KjB_aBsTIf0",
    "t": 0
   },
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 86,
    "sec": "持ち越し・決まったこと",
    "v": "KjB_aBsTIf0"
   }
  ]
 },
 {
  "id": "mekitsa-b7",
  "dish": "mekitsa",
  "kind": "B",
  "q": "揚げパンとコーヒーの会計について、正しいものは？",
  "right": [
   "約900円",
   "ジョージアなら約400円"
  ],
  "wrong": [
   "無料だった",
   "約5,000円",
   "約90円",
   "ジョージアなら約2,000円"
  ],
  "hint": "ヨーロッパの物価を感じる値段。前に旅した国と比べていた。",
  "src": [
   {
    "file": "streams/2026/11/2026-11-19_2200_KjB_aBsTIf0.md",
    "line": 73,
    "sec": "[1:47:30] ルーマニア・明日の予定",
    "v": "KjB_aBsTIf0",
    "t": 6690
   },
   {
    "file": "site/content/travel/bulgaria/sofia-mekitsa.ts",
    "line": 189,
    "sec": "h: 食べる前に知っておくことは？"
   }
  ]
 },
 {
  "id": "sarmale-a1",
  "dish": "sarmale",
  "kind": "A",
  "q": "このサルマーレを割ったら、中に入っていたものは？",
  "right": [
   "お米",
   "挽き肉"
  ],
  "wrong": [
   "チーズ",
   "ゆで卵",
   "えび",
   "あんこ",
   "じゃがいも"
  ],
  "hint": "ロールキャベツのように、中身を葉で包んである。日本のロールキャベツとの違いはお米。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 56,
    "sec": "[1:08:00] 2000人のお祝いごはん",
    "v": "NecEObN9ZA0",
    "t": 4380
   },
   {
    "file": "site/content/travel/romania/bucharest-sarmale.ts",
    "line": 51,
    "sec": "h: ルーマニア料理のサルマーレはどうだった？"
   }
  ]
 },
 {
  "id": "sarmale-a2",
  "dish": "sarmale",
  "kind": "A",
  "q": "サルマーレと一緒にお皿にのっていたもの・かけたものは？",
  "right": [
   "ママリガ（トウモロコシのご飯）",
   "サワークリーム"
  ],
  "wrong": [
   "フライドポテト",
   "白いご飯",
   "ケチャップ",
   "マヨネーズ"
  ],
  "hint": "メインに付いてくる黄色い主食と、白くて酸っぱいもの。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 54,
    "sec": "[1:08:00] 2000人のお祝いごはん",
    "v": "NecEObN9ZA0",
    "t": 4080
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 14,
    "sec": "[0:00:00] 散歩しながら2000人パーティーの宣言",
    "v": "NecEObN9ZA0",
    "t": 270
   },
   {
    "file": "site/content/travel/romania/bucharest-sarmale.ts",
    "line": 25,
    "sec": "slug: sarmale"
   }
  ]
 },
 {
  "id": "sarmale-a3",
  "dish": "sarmale",
  "kind": "A",
  "q": "サルマーレは、どんな料理？",
  "right": [
   "ルーマニアのロールキャベツ",
   "キャベツかぶどうの葉で包む",
   "鍋で煮込む"
  ],
  "wrong": [
   "生の魚をのせる",
   "パイ生地で包んで焼く",
   "油で揚げる",
   "冷たいデザート"
  ],
  "hint": "葉で包んで、鍋で何時間も煮る料理。",
  "src": [
   {
    "file": "site/content/guidebook/romania-bucharest.ts",
    "line": 319,
    "sec": "id: sarmale"
   }
  ]
 },
 {
  "id": "sarmale-a4",
  "dish": "sarmale",
  "kind": "A",
  "q": "ガイドに書いてある、サルマーレの中身のことは？",
  "right": [
   "米と香草だけで包んだ、肉の入らない作りもある",
   "ラ・ママのものは豚と牛のひき肉・玉ねぎ・トマトペースト・米"
  ],
  "wrong": [
   "必ず魚を包む",
   "中身はあんこ",
   "米は絶対に入れない",
   "チョコレートを包むのが本場"
  ],
  "hint": "店によって中身が違う。肉を食べない人向けの作りもある。",
  "src": [
   {
    "file": "site/content/guidebook/romania-bucharest.ts",
    "line": 323,
    "sec": "id: sarmale"
   }
  ]
 },
 {
  "id": "sarmale-a5",
  "dish": "sarmale",
  "kind": "A",
  "q": "サルマーレの値段について、正しいものは？",
  "right": [
   "この日の店では1000円ぐらい",
   "カル・ク・ベレでは87レイ（2026年9月の献立）"
  ],
  "wrong": [
   "この日の店では無料だった",
   "1皿1万円が相場",
   "どの店でも1レイ",
   "値段を書いた店は1軒も無い"
  ],
  "hint": "この日の店は相場より安い店。有名なビアホールの献立にも値段が載っている。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.facts.json",
    "line": 278,
    "sec": "facts: [1:08:00] 2000人のお祝いごはん",
    "v": "NecEObN9ZA0",
    "t": 4140
   },
   {
    "file": "site/content/guidebook/romania-bucharest.ts",
    "line": 320,
    "sec": "id: sarmale"
   }
  ]
 },
 {
  "id": "sarmale-b1",
  "dish": "sarmale",
  "kind": "B",
  "q": "サルマーレを食べた日の配信について、正しいものは？",
  "right": [
   "登録者2000人のお祝いだった",
   "1000人のときはジョージア料理を食べた"
  ],
  "wrong": [
   "登録者1万人のお祝いだった",
   "誕生日のお祝いだった",
   "1000人のときもサルマーレを食べた",
   "クッキングの配信だった"
  ],
  "hint": "チャンネルの節目のお祝いごはん。前の節目では別の国の料理を食べた。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 13,
    "sec": "[0:00:00] 散歩しながら2000人パーティーの宣言",
    "v": "NecEObN9ZA0",
    "t": 180
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 14,
    "sec": "[0:00:00] 散歩しながら2000人パーティーの宣言",
    "v": "NecEObN9ZA0",
    "t": 270
   },
   {
    "file": "site/content/travel/romania/bucharest-sarmale.ts",
    "line": 69,
    "sec": "h: どんな店に入った？"
   }
  ]
 },
 {
  "id": "sarmale-b2",
  "dish": "sarmale",
  "kind": "B",
  "q": "サルマーレを食べたお店について、正しいものは？",
  "right": [
   "小さくて新しい店",
   "相場の半分以下の安い店"
  ],
  "wrong": [
   "観光客向けの高い店",
   "ホテルの中のレストラン",
   "屋台",
   "昔からある老舗"
  ],
  "hint": "中心地は観光客向けで高い店が多いが、この店は違った。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 47,
    "sec": "[0:56:30] ルーマニア料理店でサルマーレ",
    "v": "NecEObN9ZA0",
    "t": 3390
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 51,
    "sec": "[0:56:30] ルーマニア料理店でサルマーレ",
    "v": "NecEObN9ZA0",
    "t": 4020
   }
  ]
 },
 {
  "id": "sarmale-b3",
  "dish": "sarmale",
  "kind": "B",
  "q": "サルマーレでお祝いしたときのことで、正しいものは？",
  "right": [
   "登録者が一瞬1999人に下がった",
   "スクショを撮ってから乾杯した"
  ],
  "wrong": [
   "登録者が3000人になった",
   "お店の人がケーキを出してくれた",
   "乾杯をやめた",
   "お祝いは次の日にのばした"
  ],
  "hint": "乾杯の直前に数が1つ減ったが、画面を残してお祝いした。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 55,
    "sec": "[1:08:00] 2000人のお祝いごはん",
    "v": "NecEObN9ZA0",
    "t": 4290
   }
  ]
 },
 {
  "id": "sarmale-b4",
  "dish": "sarmale",
  "kind": "B",
  "q": "サルマーレの味を、あやとは何と言った？",
  "right": [
   "日本のロールキャベツを、もうちょっと獣っぽくした味",
   "漬け物の匂いがする"
  ],
  "wrong": [
   "甘いお菓子の味",
   "カレーの味",
   "魚の味",
   "味がしない"
  ],
  "hint": "日本の料理にたとえて、野性っぽさを足した味だと言った。酸っぱい匂いもした。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 54,
    "sec": "[1:08:00] 2000人のお祝いごはん",
    "v": "NecEObN9ZA0",
    "t": 4080
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 56,
    "sec": "[1:08:00] 2000人のお祝いごはん",
    "v": "NecEObN9ZA0",
    "t": 4380
   },
   {
    "file": "site/content/travel/romania/bucharest-sarmale.ts",
    "line": 158,
    "sec": "h: サルマーレはどんな味？"
   }
  ]
 },
 {
  "id": "sarmale-b5",
  "dish": "sarmale",
  "kind": "B",
  "q": "サルマーレの日の配信で、ほかにあったことは？",
  "right": [
   "パリのような街並みを歩いた",
   "クリスマスマーケットを歩いた",
   "雪が積もった教会の庭を見た"
  ],
  "wrong": [
   "雪の中でパパナシを食べた",
   "その夜のバスでセルビアへ向かった",
   "動物園へ行った",
   "凱旋門の上にのぼった"
  ],
  "hint": "教会と街並みとマーケットを歩いてから店へ。凱旋門と夜のバスは、次の日の予定。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 3,
    "sec": "場所",
    "v": "NecEObN9ZA0"
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 17,
    "sec": "[0:07:00] 教会と聖バルバラの日",
    "v": "NecEObN9ZA0",
    "t": 420
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 8,
    "sec": "ひとことで",
    "v": "NecEObN9ZA0"
   }
  ]
 },
 {
  "id": "sarmale-b6",
  "dish": "sarmale",
  "kind": "B",
  "q": "店へ行く前に、クリスマスマーケットで買ったものは？",
  "right": [
   "甘いパン「コズナック」",
   "プルーン",
   "デーツ"
  ],
  "wrong": [
   "民族衣装のシャツ",
   "焼き魚",
   "マイク",
   "スキー板"
  ],
  "hint": "ルーマニアを出るので、ガイドに書いた甘いパンをここで買っておいた。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 30,
    "sec": "[0:21:30] クリスマスマーケットとコズナック",
    "v": "NecEObN9ZA0",
    "t": 1470
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 32,
    "sec": "[0:21:30] クリスマスマーケットとコズナック",
    "v": "NecEObN9ZA0",
    "t": 1680
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 100,
    "sec": "持ち越し・決まったこと",
    "v": "NecEObN9ZA0"
   }
  ]
 },
 {
  "id": "sarmale-b7",
  "dish": "sarmale",
  "kind": "B",
  "q": "この配信で話した、このあとの旅の予定は？",
  "right": [
   "明日は凱旋門へ行く",
   "明日の夜はバスでセルビアへ",
   "そのあとインドでカレー100種類の企画"
  ],
  "wrong": [
   "明日は日本へ帰る",
   "飛行機でアメリカへ",
   "ルーマニアにあと1年いる",
   "次はアフリカに住む"
  ],
  "hint": "バルカンの国々を回ってから、飛行機で別の大陸へ。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 97,
    "sec": "持ち越し・決まったこと",
    "v": "NecEObN9ZA0"
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 98,
    "sec": "持ち越し・決まったこと",
    "v": "NecEObN9ZA0"
   },
   {
    "file": "streams/2026/12/2026-12-04_2200_NecEObN9ZA0.md",
    "line": 99,
    "sec": "持ち越し・決まったこと",
    "v": "NecEObN9ZA0"
   }
  ]
 },
 {
  "id": "papanasi-a1",
  "dish": "papanasi",
  "kind": "A",
  "q": "パパナシは、どんな食べもの？",
  "right": [
   "ルーマニアの揚げドーナツ",
   "甘いチーズと卵とセモリナの生地で作る"
  ],
  "wrong": [
   "お米を炊いて作る",
   "魚のすり身を焼く",
   "冷たいゼリー",
   "豆を土鍋で焼く"
  ],
  "hint": "生地をゆでるか揚げて作る、甘いもの。",
  "src": [
   {
    "file": "site/content/guidebook/romania-bucharest.ts",
    "line": 352,
    "sec": "id: papanasi"
   }
  ]
 },
 {
  "id": "papanasi-a2",
  "dish": "papanasi",
  "kind": "A",
  "q": "パパナシに、ふつうかけるものは？",
  "right": [
   "果物のジャムかシロップ",
   "サワークリーム"
  ],
  "wrong": [
   "しょうゆ",
   "カレー",
   "生卵",
   "塩こしょう"
  ],
  "hint": "甘いものと、白くて酸っぱいもの。",
  "src": [
   {
    "file": "site/content/guidebook/romania-bucharest.ts",
    "line": 2200,
    "sec": "id: papanasi"
   }
  ]
 },
 {
  "id": "papanasi-a3",
  "dish": "papanasi",
  "kind": "A",
  "q": "この日のパパナシについて、正しいものは？",
  "right": [
   "黒いジャムがかかったものが2個届いた",
   "ジャムはブルーベリーだった"
  ],
  "wrong": [
   "1個だけ届いた",
   "チョコレートがかかっていた",
   "冷凍のまま出てきた",
   "ジャムはイチゴだった"
  ],
  "hint": "大きいのが届いて「誰か食べる?先着」と冗談を言った。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 45,
    "sec": "[0:51:00] 出発までの時間とパパナシ実食",
    "v": "1wQXy-RaWN4",
    "t": 3300
   },
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.facts.json",
    "line": 211,
    "sec": "facts: [0:51:00] 出発までの時間とパパナシ実食",
    "v": "1wQXy-RaWN4",
    "t": 3785
   }
  ]
 },
 {
  "id": "papanasi-a4",
  "dish": "papanasi",
  "kind": "A",
  "q": "パパナシを食べたあやとの感想は？",
  "right": [
   "「うわ、うまいわ」",
   "甘すぎず、ちょうどいい美味しさ",
   "日本でも再現できる味"
  ],
  "wrong": [
   "甘すぎて食べられない",
   "しょっぱすぎる",
   "固くてかめない",
   "日本では絶対に作れない"
  ],
  "hint": "ジャムは甘いが、ドーナツの部分が多い。食べながらよだれが止まらなかった。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 46,
    "sec": "[0:51:00] 出発までの時間とパパナシ実食",
    "v": "1wQXy-RaWN4",
    "t": 3480
   },
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.facts.json",
    "line": 173,
    "sec": "facts: [0:51:00] 出発までの時間とパパナシ実食",
    "v": "1wQXy-RaWN4",
    "t": 3570
   },
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.facts.json",
    "line": 194,
    "sec": "facts: [0:51:00] 出発までの時間とパパナシ実食",
    "v": "1wQXy-RaWN4",
    "t": 3598
   }
  ]
 },
 {
  "id": "papanasi-b1",
  "dish": "papanasi",
  "kind": "B",
  "q": "パパナシを注文したときのことで、正しいものは？",
  "right": [
   "ジャムはベリーかフォレストフルーツか聞かれた",
   "フォレストフルーツが分からずベリーにした"
  ],
  "wrong": [
   "店員さんにおまかせした",
   "日本語のメニューで選んだ",
   "ジャムなしにした",
   "3個頼んだ"
  ],
  "hint": "あとで調べると、どちらを選んでも同じようなものだった。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 41,
    "sec": "[0:23:30] パパナシの店に到着",
    "v": "1wQXy-RaWN4",
    "t": 1980
   }
  ]
 },
 {
  "id": "papanasi-b2",
  "dish": "papanasi",
  "kind": "B",
  "q": "パパナシの店について、正しいものは？",
  "right": [
   "入口が分からず裏口を回った",
   "神聖な雰囲気の店内だった"
  ],
  "wrong": [
   "屋台だった",
   "行列で2時間待った",
   "店は閉まっていた",
   "ホテルの最上階にあった"
  ],
  "hint": "店は開いていたが、中の雰囲気に「大丈夫かな?」と少し不安になった。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 38,
    "sec": "[0:23:30] パパナシの店に到着",
    "v": "1wQXy-RaWN4",
    "t": 1410
   }
  ]
 },
 {
  "id": "papanasi-b3",
  "dish": "papanasi",
  "kind": "B",
  "q": "パパナシを食べた日のブカレストの様子は？",
  "right": [
   "道に雪が積もっていた",
   "気温は0℃ぐらい",
   "川が雪で白かった"
  ],
  "wrong": [
   "30℃の真夏日",
   "大雨で洪水",
   "桜が満開",
   "砂ぼこりで前が見えない"
  ],
  "hint": "吐く息が白いほどの寒さ。「止まったら負け」と歩きながら配信を始めた。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 15,
    "sec": "[0:00:00] 雪と寒さの中で出発",
    "v": "1wQXy-RaWN4",
    "t": 270
   },
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 24,
    "sec": "[0:10:00] 土曜の街とルーマニアの思い出",
    "v": "1wQXy-RaWN4",
    "t": 600
   },
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 12,
    "sec": "[0:00:00] 雪と寒さの中で出発",
    "v": "1wQXy-RaWN4",
    "t": 0
   }
  ]
 },
 {
  "id": "papanasi-b4",
  "dish": "papanasi",
  "kind": "B",
  "q": "この配信のあと、どうやってセルビアへ向かった？",
  "right": [
   "夜21時発のバス",
   "16時間かかる"
  ],
  "wrong": [
   "飛行機で1時間",
   "電車で3日",
   "船で川を下る",
   "歩いて国境を越える"
  ],
  "hint": "直行だと約20時間かかるので、1回区切る。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 19,
    "sec": "[0:05:00] 次はセルビア、夜21時発の16時間バス",
    "v": "1wQXy-RaWN4",
    "t": 300
   }
  ]
 },
 {
  "id": "papanasi-b5",
  "dish": "papanasi",
  "kind": "B",
  "q": "この配信で明かした、やらかしは？",
  "right": [
   "調味料の袋をホステルに全部置いてきた",
   "セルビアで買い直すことにした"
  ],
  "wrong": [
   "パスポートをなくした",
   "財布を店に忘れた",
   "カメラを川に落とした",
   "スマホを凍らせた"
  ],
  "hint": "塩コショウやカレー粉など、料理に使うもの。もう4日ほど経っている。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 50,
    "sec": "[1:05:00] 調味料を置き忘れた",
    "v": "1wQXy-RaWN4",
    "t": 3900
   },
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 50,
    "sec": "[1:05:00] 調味料を置き忘れた",
    "v": "1wQXy-RaWN4",
    "t": 3900
   }
  ]
 },
 {
  "id": "papanasi-b6",
  "dish": "papanasi",
  "kind": "B",
  "q": "あやとが挙げた、ルーマニアの思い出は？",
  "right": [
   "すき焼き作り",
   "クリスマスマーケット"
  ],
  "wrong": [
   "スキー",
   "温泉めぐり",
   "海水浴",
   "山登り"
  ],
  "hint": "料理を作った回と、観覧車やホットワインで遊び尽くした場所。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 27,
    "sec": "[0:10:00] 土曜の街とルーマニアの思い出",
    "v": "1wQXy-RaWN4",
    "t": 600
   },
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 28,
    "sec": "[0:10:00] 土曜の街とルーマニアの思い出",
    "v": "1wQXy-RaWN4",
    "t": 600
   }
  ]
 },
 {
  "id": "papanasi-b7",
  "dish": "papanasi",
  "kind": "B",
  "q": "パパナシの店へ行く途中で見つけたものは？",
  "right": [
   "雪の積もった木造の教会",
   "「かっこよ」と見入った"
  ],
  "wrong": [
   "スキー場",
   "クマの銅像",
   "凍った噴水でスケートする人",
   "動物園"
  ],
  "hint": "雪の街で、木でできた建物に目がとまった。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 34,
    "sec": "[0:17:30] ショート動画と教会",
    "v": "1wQXy-RaWN4",
    "t": 1110
   }
  ]
 },
 {
  "id": "papanasi-b8",
  "dish": "papanasi",
  "kind": "B",
  "q": "バスに乗る前に、スーパーで買うことにしたものは？",
  "right": [
   "ドーナツ",
   "おにぎり",
   "デーツ"
  ],
  "wrong": [
   "寿司",
   "ステーキ",
   "ホールケーキ",
   "カップ麺"
  ],
  "hint": "16時間のバスのための弁当。甘いものと、日本らしいもの。",
  "src": [
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 68,
    "sec": "[1:41:00] バス弁当の買い出し",
    "v": "1wQXy-RaWN4",
    "t": 6150
   },
   {
    "file": "streams/2026/12/2026-12-05_2159_1wQXy-RaWN4.md",
    "line": 68,
    "sec": "[1:41:00] バス弁当の買い出し",
    "v": "1wQXy-RaWN4",
    "t": 6150
   }
  ]
 }
];
