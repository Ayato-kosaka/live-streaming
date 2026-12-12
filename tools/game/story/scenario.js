/*
 * 物語の試作の台本（島民レベルの物語 第1話〜第7話・レシピの物語「ほったらかしパン」）。
 * 決まりは docs/island-game-v4-story.md（VS- の番号）。本番はここから台詞と思い出の場面を写し、
 * 品名と場所の名前だけを本番のものに合わせる（VS-24）。島民経験値・島民レベル・待ち時間の値は
 * 試作の仮の値で、本番は数値の仕様（K-77・K-78）と VS-20 に従う。
 * 試作で使った思い出の場面のチャットのコメントの例は、未決（VS 7章 U-S1）のため外してある。
 */
/* あやと島 — 島民レベルの物語（メインストーリー）とレシピの物語の試作の台本
 * 作成: あやと島運営（2026-12-12）。配信の発言は文字起こしで時刻を確かめたものだけを、思い出の場面（memory）に置く。
 * NPC の台詞は運営の創作（配信の事実に沿う範囲）。視聴者さんの名前・チャットの本文は使わない。コメントは例。
 */
const YT = (id, s) => `https://www.youtube.com/watch?v=${id}&t=${s}s`;
const SITE = "https://ayato-arigato.com";

window.SCENARIO = {
  meta: {
    title: "島民レベルの物語（試作）— バルカンの島",
    note: "絵は実際のゲームの絵。タカシおじさん・シェフおじは絵が無いため仮の姿。コメントは例（本番は当時の実際のコメントとアカウントの画像）",
  },

  /* ── 島の地図（南が手前。乗り場で始まり、北の広場から大階段が見える） ── */
  world: { w: 2200, h: 1800, start: [1100, 1500] },

  places: [
    { id: "busstop", name: "乗り場", sprite: "img/errand-coach.webp", x: 980, y: 1720, w: 280, foot: [260, 60], stand: [110, -70], act: "乗り場で旅に出す" },
    { id: "minibus", name: "乗り場", sprite: "img/errand-minibus.webp", x: 1265, y: 1730, w: 190, foot: [170, 50], stand: [0, -50], act: null },
    { id: "hostel", name: "宿", sprite: "img/residents-ohrid-house.webp", x: 900, y: 1130, w: 230, foot: [210, 80], stand: [0, 70], act: "宿へ入る" },
    { id: "store", name: "売店", sprite: "img/discount-store.webp", x: 1310, y: 1130, w: 230, foot: [210, 60], stand: [0, 70], act: "売店で売り買いする" },
    { id: "kitchen", name: "宿の台所", sprite: "img/kitchen-plaza.webp", x: 650, y: 1440, w: 330, foot: [0, 0], stand: [0, -20], act: "台所で料理する" },
    { id: "stove1", name: "コンロ", sprite: "img/stove-1-open.webp", x: 570, y: 1380, w: 80, foot: [70, 30], stand: [0, 50], act: "コンロで料理する" },
    { id: "stove2", name: "コンロ", sprite: "img/stove-2-open.webp", x: 660, y: 1370, w: 80, foot: [70, 30], stand: [0, 50], act: null },
    { id: "stove3", name: "コンロ", sprite: "img/stove-1-open.webp", x: 750, y: 1380, w: 80, foot: [70, 30], stand: [0, 50], act: null },
    { id: "market", name: "青空マーケット", sprite: "img/market-canopy.webp", x: 1640, y: 1330, w: 340, foot: [320, 50], stand: [0, 70], act: "マーケットで買う" },
    { id: "stall-veg", name: "八百屋の屋台", sprite: "img/market-stall-veg.webp", x: 1520, y: 1500, w: 140, foot: [120, 40], stand: [0, 50], act: null },
    { id: "stall-bakery", name: "パンの屋台", sprite: "img/market-stall-bakery.webp", x: 1660, y: 1510, w: 140, foot: [120, 40], stand: [0, 50], act: null },
    { id: "stall-dairy", name: "乳製品の屋台", sprite: "img/market-stall-dairy-honey.webp", x: 1800, y: 1500, w: 140, foot: [120, 40], stand: [0, 50], act: null },
    { id: "sufllaqe", name: "スフラキの店", sprite: "img/market-stall-1.webp", x: 1420, y: 590, w: 150, foot: [130, 50], stand: [0, 70], act: "スフラキの店に入る" },
    { id: "gjelltore", name: "大衆食堂", sprite: "img/sarmale-diner-built.webp", x: 1665, y: 590, w: 250, foot: [230, 70], stand: [0, 70], act: "大衆食堂に入る" },
    { id: "cafe", name: "テラスのカフェ", sprite: "img/terrace-cafe-built.webp", x: 1905, y: 595, w: 220, foot: [200, 60], stand: [0, 60], act: null },
    { id: "tower", name: "広場の展望台", sprite: "img/streams-clock-tower.webp", x: 1100, y: 560, w: 120, foot: [100, 40], stand: [0, 60], act: "展望台にのぼる" },
    { id: "stairs", name: "白い大階段", sprite: "img/white-stairs-built.webp", x: 1100, y: 400, w: 360, foot: [340, 110], stand: [0, 0], act: null },
    { id: "recipe", name: "レシピ屋", sprite: "img/recipe-shop.webp", x: 640, y: 590, w: 190, foot: [170, 60], stand: [0, 70], act: "レシピ屋に入る" },
    { id: "petshop", name: "ペットの家", sprite: "img/pet-shop.webp", x: 470, y: 1130, w: 200, foot: [180, 70], stand: [0, 70], act: "ペットの家に入る" },
  ],

  npcs: [
    { id: "bird", name: "案内鳥", color: "#4a90c8", sprite: "img/bird-s.webp", x: 1020, y: 1440, w: 60 },
    { id: "nextlevel", name: "ネクストレベルニキ", color: "#3f8a4f", sprite: "img/npc-nextlevel.webp", x: 1195, y: 1160, w: 62 },
    { id: "takashi", name: "タカシおじさん", color: "#2f8f83", sprite: null, initial: "タ", x: 1205, y: 1600, w: 62 },
    { id: "chef", name: "シェフおじ", color: "#d9822b", sprite: null, initial: "シ", x: 500, y: 1430, w: 62 },
    { id: "fred", name: "フレッド", color: "#b5483b", sprite: "img/npc-fred.webp", x: 770, y: 615, w: 60 },
    { id: "kitten", name: "子猫", color: "#555", sprite: "img/kuro.webp", x: 1780, y: 720, w: 56, hidden: true },
  ],

  props: [
    /* 北の広場 */
    { sprite: "img/xmas-tree-plaza.webp", x: 975, y: 705, w: 120 },
    { sprite: "img/lamp.webp", x: 1225, y: 720, w: 38 },
    /* 大通りの街灯 */
    { sprite: "img/lamp.webp", x: 1035, y: 930, w: 38 },
    { sprite: "img/lamp.webp", x: 1165, y: 930, w: 38 },
    { sprite: "img/lamp.webp", x: 1035, y: 1370, w: 38 },
    { sprite: "img/lamp.webp", x: 1165, y: 1370, w: 38 },
    { sprite: "img/flower-box.webp", x: 1040, y: 1140, w: 60 },
    /* りんごの落ちている木（宿の西に2本、乗り場の東に1本） */
    { sprite: "img/tree-linden.webp", x: 690, y: 985, w: 110 },
    { sprite: "img/tree-linden.webp", x: 545, y: 950, w: 110 },
    { sprite: "img/tree-linden.webp", x: 1420, y: 1600, w: 110 },
    /* 島のふちの木 */
    { sprite: "img/tree-poplar.webp", x: 1290, y: 900, w: 80 },
    { sprite: "img/tree-poplar.webp", x: 1500, y: 930, w: 80 },
    { sprite: "img/tree-fir-snow.webp", x: 330, y: 820, w: 110 },
    { sprite: "img/tree-fir-snow.webp", x: 1980, y: 980, w: 110 },
    { sprite: "img/tree-fir-snow.webp", x: 330, y: 1500, w: 100 },
    { sprite: "img/tree-fir-snow.webp", x: 1960, y: 1660, w: 100 },
    { sprite: "img/tree-olive.webp", x: 800, y: 1690, w: 110 },
    { sprite: "img/tree-olive.webp", x: 1980, y: 1300, w: 110 },
  ],

  /* 道と広場（自動の道は使わない）。乗り場の広場から北へ大通り、宿の前に東西の通り、北の広場から東に料理通り・西にレシピ屋 */
  ground: {
    roads: [
      { pts: [[1100, 1660], [1100, 640]], w: 110 },
      { pts: [[430, 1200], [1880, 1200]], w: 100 },
      { pts: [[1100, 640], [560, 640]], w: 90 },
      { pts: [[1100, 640], [1960, 640]], w: 90 },
      { pts: [[1640, 1200], [1640, 1400]], w: 90 },
      { pts: [[650, 1200], [650, 1290]], w: 80 },
    ],
    plazas: [
      { x: 1100, y: 1500, r: 140, kind: "ring" },
      { x: 1100, y: 640, r: 165, kind: "ring" },
    ],
  },

  /* 基本採集。pick＝拾う（りんご）／dig＝掘る（じゃがいも）。宿の西と、乗り場のまわり */
  gather: [
    /* りんごは「拾う」（木の下に落ちている実。V-D01-2） */
    { id: "g-apple-1", kind: "pick", sprite: "img/food-apple.webp", x: 712, y: 1010, w: 40, item: "apple" },
    { id: "g-apple-2", kind: "pick", sprite: "img/food-apple.webp", x: 567, y: 975, w: 40, item: "apple" },
    { id: "g-apple-3", kind: "pick", sprite: "img/food-apple.webp", x: 1442, y: 1625, w: 40, item: "apple" },
    /* じゃがいもは「掘る」（土の盛り上がり。V-D01-2） */
    { id: "g-potato-1", kind: "dig", sprite: "img/crop-potato.webp", x: 860, y: 1600, w: 56, item: "potato" },
    { id: "g-potato-2", kind: "dig", sprite: "img/crop-potato.webp", x: 1330, y: 1660, w: 56, item: "potato" },
  ],

  items: {
    apple: { name: "りんご", icon: "img/food-apple.webp" },
    potato: { name: "じゃがいも", icon: "img/potato.webp" },
    tomato: { name: "トマト", icon: "img/tomato.webp" },
    garlic: { name: "にんにく", icon: "img/garlic.webp" },
    olive: { name: "オリーブ", icon: "img/olive.webp" },
    pasta: { name: "パスタ", icon: "img/flour.webp" },
    flour: { name: "強力粉", icon: "img/flour.webp" },
    salt: { name: "塩", icon: "img/spice.webp" },
    dough: { name: "パンの生地", icon: "img/flour.webp" },
    "assassins-pasta": { name: "暗殺者のパスタ", icon: "img/assassins-pasta.webp" },
    bread: { name: "ほったらかしパン", icon: "img/hottarakashi-bread.webp" },
    churu: { name: "猫のおやつ", icon: "img/treat-s.webp" },
    kitten: { name: "子猫", icon: "img/kuro.webp" },
    "photo-stairs": { name: "写真「夕日の大階段」", icon: "img/white-stairs-built.webp" },
    "video-sufllaqe": { name: "動画素材「スフラキ」", icon: "img/market-stall-1.webp" },
  },

  hobbies: [
    { id: "travel", name: "旅歩き", icon: "img/errand-coach.webp" },
    { id: "cook", name: "クッキング", icon: "img/stove-1-open.webp" },
    { id: "gourmet", name: "美食家", icon: "img/sarmale-diner-built.webp" },
    { id: "photo", name: "名所写真家", icon: "img/streams-clock-tower.webp" },
    { id: "pet", name: "ペット", icon: "img/kuro.webp" },
  ],

  /* 島民レベル。need は累計の島民経験値（試作の仮の値。本番の値は数値の段で決める）。
     Lv5 は第4話の選択（hobby3）で開く趣味が決まり、Lv8 で残りの1つ、Lv11 でペット（ハートピアの Lv5・8・11・12 の形）。
     デイリー 160／日で、Lv8 が7日目・Lv11 が12日目に届く値（#1713 J-2 のご回答「4つ目7日目ごろ、5つ目12日目ごろ」） */
  levels: [
    { lv: 1, need: 0 },
    { lv: 2, need: 100, unlock: "travel" },
    { lv: 3, need: 220, unlock: "cook" },
    { lv: 4, need: 360 },
    { lv: 5, need: 520, unlock: { flag: "hobby3" } },
    { lv: 6, need: 700 },
    { lv: 7, need: 1100 },
    { lv: 8, need: 1600, unlock: { flagOther: "hobby3", of: ["gourmet", "photo"] } },
    { lv: 9, need: 1900 },
    { lv: 10, need: 2250 },
    { lv: 11, need: 2600, unlock: "pet" },
    { lv: 12, need: 3000 },
    { lv: 13, need: 3400 },
    { lv: 14, need: 3800 },
    { lv: 15, need: 4200 },
    { lv: 16, need: 4600 },
    { lv: 17, need: 5000 },
    { lv: 18, need: 5400 },
    { lv: 19, need: 5800 },
  ],

  /* デイリーの島民経験値（試作の「1日すすめる」で足す量） */
  dailyXp: 160,

  chapters: [
    /* ───────── 第1話 ───────── */
    {
      id: "c1", kind: "main", no: 1, title: "アルバニアにつきました", gate: 1, xp: 100, coins: 100,
      steps: [
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "おはよう。ここはあやと島。いまは、バルカンの島なんだ" },
          { who: "bird", text: "ぼくは案内鳥。あやとが旅した街のものが、少しずつこの島に集まってくるよ" },
          { who: "bird", text: "あやとも、この朝にバルカンへ着いたんだ。ちょっと見てみる？" },
        ] },
        { t: "memory", card: {
          photo: "mem/arrive.webp", date: "2026年9月28日", place: "アルバニア・ティラナ",
          title: "空港の床で一晩、そして朝のバス",
          quote: "「奇跡的にバスに乗れました」\n「今日はいい日になりそうだね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("HjSLfg57t7E", 390) },
            { label: "記事「ティラナ空港からバスで市街へ」", url: `${SITE}/travel/albania/tirana/airport` },
          ],
        } },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "まずは宿へ行こう。この大通りをまっすぐ北の、窓の多い建物だよ" },
        ] },
        { t: "goto", place: "hostel", obj: "宿へ行く" },
        { t: "talk", npc: "nextlevel", obj: "宿の前の人と話す", lines: [
          { who: "nextlevel", text: "やあ、新しい人だね。この宿へようこそ" },
          { who: "nextlevel", text: "朝ごはん、まだでしょ。宿の西の木の下に、りんごが落ちてるよ" },
        ] },
        { t: "gather", kind: "pick", count: 2, obj: "宿の西の木の下で、りんごを2つ拾う" },
        { t: "talk", npc: "nextlevel", obj: "ネクストレベルニキに見せる", lines: [
          { who: "nextlevel", text: "いいね。乗り場のまわりの土からは、じゃがいもも掘れるよ" },
        ] },
        { t: "gather", kind: "dig", count: 1, obj: "乗り場のまわりで、じゃがいもを1つ掘る" },
        { t: "eat", item: "apple", obj: "りんごを1つ食べて、ひと休み" },
        { t: "talk", npc: "nextlevel", obj: "ネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "いいね、その調子" },
          { who: "nextlevel", text: "ここで暮らすなら、乗り場にも顔を出しておくといいよ。みんなをタカシって呼ぶおじさんがいるんだ" },
        ] },
      ],
    },

    /* ───────── 第2話 ───────── */
    {
      id: "c2", kind: "main", no: 2, title: "結構好きかもしれん", gate: 2, xp: 120, coins: 100,
      steps: [
        { t: "goto", place: "busstop", obj: "乗り場へ行く" },
        { t: "talk", npc: "takashi", obj: "乗り場のおじさんと話す", lines: [
          { who: "takashi", text: "やあ、タカシ！ ……ん？ 日本の人は、みんなタカシだろう？" },
          { who: "takashi", text: "わしはジョージアから、いろんな国を回ってきた。旅はいいぞ" },
          { who: "takashi", text: "まずは歩きで、ティラナの青空マーケットまで。何を持ち帰るかは、帰ってのお楽しみだ" },
        ] },
        { t: "trip", place: "busstop", dest: "ティラナ", tier: "徒歩", seconds: 180,
          returns: [ { item: "tomato", n: 3 }, { item: "garlic", n: 1 }, { item: "olive", n: 1 } ],
          obj: "乗り場から、歩きの旅に出す" },
        { t: "memory", card: {
          photo: "mem/market.webp", date: "2026年9月29日", place: "アルバニア・ティラナ",
          title: "「史上最悪のホステル」の翌朝",
          quote: "「結構好きかもしれん」",
          links: [ { label: "配信のこの場面を見る", url: YT("-XSFRIeEpSw", 60) } ],
        } },
        { t: "talk", npc: "takashi", obj: "タカシおじさんに報告する", lines: [
          { who: "takashi", text: "おかえり、タカシ。トマトか、いいじゃないか" },
          { who: "takashi", text: "宿の台所に、料理の好きなおやじがいる。持っていってやれ" },
        ] },
      ],
    },

    /* ───────── 第3話 ───────── */
    {
      id: "c3", kind: "main", no: 3, title: "暗殺者のパスタ", gate: 3, xp: 140, coins: 120,
      steps: [
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "chef", obj: "台所のおじさんと話す", lines: [
          { who: "chef", text: "おっ、新入りか。この台所は、わしの城みたいなもんだ" },
          { who: "chef", text: "毎日十人前は作るんだが、きょうはトマトが切れててな……それ、トマトか？" },
        ] },
        { t: "give", npc: "chef", item: "tomato", n: 1, obj: "シェフおじにトマトを1つ渡す" },
        { t: "talk", npc: "chef", obj: "シェフおじと話す", lines: [
          { who: "chef", text: "助かった！ お礼に、あやとがティラナで作ってたパスタを教えよう。フライパン1つで、麺を揚げて作るんだ" },
          { who: "chef", text: "パスタは売店にある。買ってこい" },
        ] },
        { t: "buy", place: "store", item: "pasta", price: 20, count: 1, obj: "売店でパスタを買う" },
        { t: "stove", place: "stove1", dish: "assassins-pasta", seconds: 30, signals: 2, obj: "コンロで暗殺者のパスタを作る" },
        { t: "talk", npc: "chef", obj: "シェフおじに見せる", lines: [
          { who: "chef", text: "焦げ目がうまいんだ、これは。……で、だれと食べる？" },
          { who: "chef", text: "作ったものは、人と一緒に食べるもんだ" },
        ] },
        { t: "give", npc: "nextlevel", item: "assassins-pasta", n: 1, obj: "ネクストレベルニキに一皿持っていく" },
        { t: "memory", card: {
          photo: "mem/pasta.webp", date: "2026年10月6日", place: "アルバニア・ティラナ",
          title: "火力の弱いコンロで、約1か月ぶりのクッキング",
          quote: "「今まで食べたトマトパスタの中で一番うまい」\n「人と一緒に食べなさいっていう教えなんよ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("GRd0d7d7Ngg", 3750) },
            { label: "料理のページ「暗殺者のパスタ」", url: `${SITE}/kitchen/assassins-pasta` },
          ],
        } },
        { t: "eat", item: "assassins-pasta", obj: "自分の分を食べる" },
      ],
    },

    /* ───────── 第4話 ───────── */
    {
      id: "c4", kind: "main", no: 4, title: "ネクストレベル", gate: 4, xp: 160, coins: 150,
      steps: [
        { t: "talk", npc: "nextlevel", obj: "ネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "パスタ、ごちそうさま！ でも台所、お皿がたまってるね" },
          { who: "nextlevel", text: "いっしょに洗っちゃおう" },
        ] },
        { t: "tap", place: "kitchen", label: "お皿を洗う", taps: 6, obj: "台所でお皿を洗う" },
        { t: "talk", npc: "nextlevel", obj: "ネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "ピカピカだ。これは……ネクストレベル！" },
        ] },
        { t: "memory", card: {
          photo: "mem/nextlevel.webp", date: "2026年9月30日", place: "アルバニア・ティラナ",
          title: "同じ宿の、同年代の友達",
          quote: "「その友達の口癖がネクストレベル」",
          links: [ { label: "配信のこの場面を見る", url: YT("cpOZCgtD4GI", 4620) } ],
        } },
        { t: "sell", place: "store", item: "olive", n: 1, price: 30, obj: "あまったオリーブを売店で売る" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "すっかり宿の一員だね。あしたからは、島の人の依頼も届くよ。できる分だけでいいからね" },
          { who: "bird", text: "そうだ、つぎに覚えることを決めよう。ネクストレベルニキは料理通りへ、ぼくは展望台へ案内できるよ" },
        ] },
        { t: "choice", who: "bird", set: "hobby3", prompt: "つぎは、どっちをやってみる？", options: [
          { label: "料理通りで食べる（美食家）", value: "gourmet" },
          { label: "展望台で撮る（名所写真家）", value: "photo" },
        ] },
      ],
    },

    /* ───────── 第5話（美食家を選んだとき） ───────── */
    {
      id: "c5g", kind: "main", no: 5, title: "ビッグマック基準で115点", gate: 5, if: { set: "hobby3", value: "gourmet" }, xp: 180, coins: 150,
      steps: [
        { t: "talk", npc: "nextlevel", obj: "ネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "料理通りに、うまいスフラキの店があるんだ。行こう" },
        ] },
        { t: "goto", place: "sufllaqe", obj: "料理通りのスフラキの店へ行く" },
        { t: "restaurant", place: "sufllaqe", dish: "スフラキ", obj: "空いている席で食べる", quiz: {
          q: "あやとは、アルバニアのスフラキを、何と比べて点をつけた？",
          choices: [ "ビッグマック", "牛丼", "カップラーメン" ],
          answer: 0,
          hint: "世界のどこで食べても同じ味の、あのハンバーガー",
        } },
        { t: "memory", card: {
          photo: "mem/sufllaqe.webp", date: "2026年9月30日", place: "アルバニア・ティラナ",
          title: "チキンとポテトが入ったスフラキ",
          quote: "「115点ぐらいだと思います」（ビッグマックを100点として）",
          links: [
            { label: "配信のこの場面を見る", url: YT("cpOZCgtD4GI", 2100) },
            { label: "記事「ティラナのスフラキ」", url: `${SITE}/travel/albania/tirana/sufllaqe` },
          ],
        } },
        { t: "talk", npc: "nextlevel", obj: "ネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "いい顔で食べるね。次は、ミートボールのスープの食堂も行ってみなよ" },
        ] },
      ],
    },

    /* ───────── 第5話（名所写真家を選んだとき） ───────── */
    {
      id: "c5p", kind: "main", no: 5, title: "夕日の大階段", gate: 5, if: { set: "hobby3", value: "photo" }, xp: 180, coins: 150,
      steps: [
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "広場の展望台から、白い大階段が見えるんだ。いまなら夕日の時間だよ" },
        ] },
        { t: "goto", place: "tower", obj: "広場の展望台へ行く" },
        { t: "photo", place: "tower", target: "stairs", obj: "展望台から大階段を撮る" },
        { t: "memory", card: {
          photo: "mem/stairs.webp", date: "2026年10月3日", place: "アルバニア・ティラナ",
          title: "ピラミッドの白い大階段",
          quote: "「階段が白くて……その上に青い空」\n「アルバニアめっちゃええわ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("hK0SwIeAxg0", 10920) },
            { label: "記事「ティラナの中心を歩いて回ってきた」", url: `${SITE}/travel/albania/tirana/walk` },
          ],
        } },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "いい一枚。あやとは、ここで夕日が沈むまで見ていたんだって" },
        ] },
      ],
    },

    /* ───────── 第6話（島民レベル8。残りの趣味と、ティラナを出る朝） ───────── */
    {
      id: "c6", kind: "main", no: 6, title: "最後の1席", gate: 8, xp: 220, coins: 200,
      steps: [
        { t: "talk", npc: "nextlevel", if: { set: "hobby3", value: "photo" }, obj: "ネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "そうだ、前に言ってた食堂、行ってみようよ。ミートボールのスープがあるんだ" },
        ] },
        { t: "restaurant", place: "gjelltore", dish: "ミートボールのスープ", if: { set: "hobby3", value: "photo" }, obj: "大衆食堂で食べる", quiz: {
          q: "あやとがこの食堂に入った決め手は、メニューのどの言葉？",
          choices: [ "ミートボール", "おすすめ", "大盛り" ],
          answer: 0,
          hint: "スープの名前に入っていた、丸いお肉の言葉",
        } },
        { t: "talk", npc: "bird", if: { set: "hobby3", value: "gourmet" }, obj: "案内鳥と話す", lines: [
          { who: "bird", text: "展望台にも行ってみよう。白い大階段が見えるんだ" },
        ] },
        { t: "photo", place: "tower", target: "stairs", if: { set: "hobby3", value: "gourmet" }, obj: "展望台から大階段を撮る" },
        { t: "talk", npc: "takashi", obj: "タカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、聞いたか。あやとがティラナを出て、北マケドニアへ向かう朝の話だ" },
          { who: "takashi", text: "黄色い2番の市バスでターミナルまで行って、スコピエ行きの、最後の1席に乗れたんだと" },
        ] },
        { t: "memory", card: {
          photo: "mem/bus.webp", date: "2026年10月12日", place: "アルバニア・ティラナ → 北マケドニア・スコピエ",
          title: "スコピエ行きの最後の1席",
          quote: "「最後の1席になんとか間に合った」\n「1900人行きました…そして出発しました」",
          links: [ { label: "配信のこの場面を見る", url: YT("yk-by7R7iPA", 4200) } ],
        } },
        { t: "unlock", title: "旅歩きの行き先が増えました", body: "スコピエ（北マケドニア）", icon: "img/errand-coach.webp" },
        { t: "talk", npc: "takashi", obj: "タカシおじさんと話す", lines: [
          { who: "takashi", text: "世界は狭いぞ、タカシ。わしもいつか、スコピエで会うかもしれん" },
        ] },
      ],
    },

    /* ───────── 第7話（島民レベル11。ペット） ───────── */
    {
      id: "c7", kind: "main", no: 7, title: "弟頑張れ", gate: 11, xp: 240, coins: 200,
      steps: [
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "料理通りの奥の店先に、子猫の兄弟がいるんだって" },
          { who: "bird", text: "あやとはスコピエで、店先の子猫におやつをあげたんだ。売店で買っていこう" },
        ] },
        { t: "buy", place: "store", item: "churu", price: 10, count: 1, obj: "売店で猫のおやつを買う" },
        { t: "show", npc: "kitten", at: [1780, 720] },
        { t: "goto", place: "gjelltore", obj: "料理通りの奥の店へ行く" },
        { t: "give", npc: "kitten", item: "churu", n: 1, obj: "子猫におやつをあげる" },
        { t: "memory", card: {
          photo: "mem/cats.webp", date: "2026年11月5日", place: "北マケドニア・スコピエ",
          title: "旧市街の裏通り、スープの店の前の兄弟",
          quote: "「弟頑張れ。弟頑張れ」\n「欲しいな。欲しいな。猫」",
          links: [
            { label: "配信のこの場面を見る", url: YT("rrGvgfbFNIc", 6630) },
            { label: "記事「スコピエで野良猫に餌付けしてきた」", url: `${SITE}/travel/north-macedonia/skopje/stray-cats` },
            { label: "ショート「動物嫌いの僕が、海外の野良猫に餌付けしてみた！」", url: "https://www.youtube.com/shorts/Xw88ceuDHUc" },
          ],
        } },
        { t: "tap", npc: "kitten", label: "なでようとする", taps: 1, obj: "子猫をなでてみる" },
        { t: "hide", npc: "kitten" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "あ、逃げちゃった。あやとのときも、なでさせてもらえなかったんだって" },
          { who: "bird", text: "ペットの家に行ってみよう。あの子に、また会えるかもしれないよ" },
        ] },
        { t: "goto", place: "petshop", obj: "ペットの家へ行く" },
        { t: "buy", place: "petshop", item: "kitten", price: 300, count: 1, obj: "ペットの家で子猫を迎える" },
        { t: "show", npc: "kitten", at: [560, 1250] },
        { t: "pet", npc: "kitten", taps: 3, obj: "子猫をなでる" },
      ],
    },

    /* ───────── 第8話〜（予告だけ。試作では遊べない） ───────── */
    /* 第8話から先は筋だけ。配信の日付の順（10/16 → 10/27 → 11/12 → 11/29） */
    { id: "c8", kind: "main", no: 8, title: "今まで見た夕日の中で一番（スコピエ・6分だけの緊急配信）", gate: 13, preview: true, steps: [] },
    { id: "c9", kind: "main", no: 9, title: "世界は狭いなあ（スコピエでタカシおじさんと再会）", gate: 15, preview: true, steps: [] },
    { id: "c10", kind: "main", no: 10, title: "乗客2人のミニバス（スコピエからソフィアへ）", gate: 17, preview: true, steps: [] },
    { id: "c11", kind: "main", no: 11, title: "一番絵本の世界や（ブカレストでフレッドと出会う）", gate: 19, preview: true, steps: [] },

    /* ───────── レシピの物語: ほったらかしパン ───────── */
    {
      id: "r-bread", kind: "recipe", no: 1, title: "ほったらかしパン", gate: 3, after: "c3", cond: "クッキングを始めたあと（本番はクッキングの習熟度）", xp: 80, coins: 0,
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "いらっしゃい。あやとがスコピエの宿で焼いたパンの話、聞いた？" },
          { who: "fred", text: "こねて、あとは一晩ほったらかすだけなんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/bread-urwD3EmjTxs.webp", date: "2026年10月29日", place: "北マケドニア・スコピエ",
          title: "はかりの無いホステルで",
          quote: "「放置してたら勝手に生地の発酵とかが出来上がってる」",
          links: [ { label: "配信のこの場面を見る", url: YT("urwD3EmjTxs", 510) } ],
        } },
        { t: "buy", place: "market", item: "flour", price: 15, count: 1, obj: "青空マーケットで強力粉を買う" },
        { t: "buy", place: "market", item: "salt", price: 5, count: 1, obj: "青空マーケットで塩を買う" },
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "chef", obj: "シェフおじと話す", lines: [
          { who: "chef", text: "パンか。……はかりは、無いな。あるのはペットボトルとコップだけだ" },
        ] },
        { t: "quiz", who: "chef", obj: "コップの量をはかる",
          q: "500mlのペットボトルの水を移すと、コップ1杯と、もう少し。このコップは何ml？",
          choices: [ "250ml", "375ml", "500ml" ], answer: 1,
          hint: "ペットボトル1本で、コップ1杯と3分の1" },
        { t: "tap", place: "kitchen", label: "こねる", taps: 8, obj: "生地をこねる" },
        { t: "wait", seconds: 28800, label: "一次発酵", obj: "生地がふくらむのを待つ（8時間）" },
        { t: "tap", place: "kitchen", label: "ふたを開ける", taps: 1, obj: "台所で、生地のふたを開ける" },
        { t: "memory", card: {
          photo: "mem/bread-nb2Cg9rmlM0.webp", date: "2026年10月30日", place: "北マケドニア・スコピエ",
          title: "深夜、12時間後の生地",
          quote: "「ガスまみれになってるよ」\n「めっちゃでかくなってる」",
          links: [ { label: "配信のこの場面を見る", url: YT("nb2Cg9rmlM0", 930) } ],
        } },
        { t: "wait", seconds: 7200, label: "二次発酵", obj: "もう一度ふくらむのを待つ（2時間）" },
        { t: "stove", place: "stove1", dish: "bread", seconds: 30, signals: 3, obj: "コンロでパンを焼く" },
        { t: "memory", card: {
          photo: "mem/bread-28Tcc0c5sNE.webp", date: "2026年10月30日", place: "北マケドニア・スコピエ",
          title: "焼き上がり",
          quote: "「マジでパン屋さんすぎる」\n「外はサクサク、中はふんわり」",
          links: [
            { label: "配信のこの場面を見る", url: YT("28Tcc0c5sNE", 3330) },
            { label: "料理のページ「ほったらかしパン」", url: `${SITE}/kitchen/hottarakashi-bread` },
            { label: "ショート「海外ホステルでの、はかり無しの量り方」", url: "https://www.youtube.com/shorts/y2b07xe2-nk" },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "ほったらかしパン（2回目からは、待たずにコンロで焼けます）", icon: "img/hottarakashi-bread.webp" },
      ],
    },
  ],
};
