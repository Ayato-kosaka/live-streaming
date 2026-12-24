/*
 * 物語の台本（島民レベルの物語 第1話〜第9話・すべての中身の物語〈VS-19 表4-0〉）。
 * 決まりは docs/island-game-v4-story.md（VS- の番号）。本番はここから台詞と思い出の場面を写し、
 * 品名と場所の名前だけを本番のものに合わせる（VS-24）。島民経験値・島民レベル・待ち時間の値は
 * 試作の仮の値で、本番は数値の仕様（K-77・K-78）と VS-20 に従う。
 * 試作で使った思い出の場面のチャットのコメントの例は、未決（VS 8章 U-S1）のため外してある。
 *
 * 中身の物語（2026-12-16 に足したもの。VS-21 の作る順）: chapters の kind と id は
 *   recipe（`recipe:<レシピの slug>`。15品。表4-1・表4-3）・trip（`trip:<行き先の id>`。表4-4）・
 *   pet（`pet:<ペットの id>`。表4-5）・landmark（`landmark:<名所の予定地の id>`。表4-6）・
 *   dish（`dish:<料理の id>`。表4-7）。思い出の場面の配信・時刻・本人の一言は、仕様の表が正（ここは写し）。
 * 足した物語の place は本番の場所の ID（`site/components/game/v4/district.ts` の `PLACE_IDS4`）、
 * 品は本番の id（料理の slug・素材の id）で書く。`have` は「品をそろえる」（その料理の材料を本番のレシピの表のまま）、
 * `unveil` は名所の布を外す、`fact` は配信での事実の控え（画面に出さない）。
 * 思い出の場面の写真（photo）は、まだ撮っていない。撮る場面の一覧は photos.tsv。
 * 中身の物語は本番の台本（`site/components/game/v4/story/script.ts` の STEPS・CHAPTERS）に写した（2026-12-16。手順の id は
 * サーバーの `functions/src/game/v4/itemsteps.ts`。章が渡すレーズンくるみパンは、渡すところが物語の手順でないため写していない）。
 * 写すときに足した字: 渡す手順（give）の受け取る人の台詞 `lines`（本番では渡す相手と話す手順になるため）・待つ手順の
 * 待ち終えの一言 `ready`・コンロの手順の押す字と回数 `label`・`taps`。材料の品名の区切りに読点を2か所足した
 * （「アルバニアのチーズと、ミルクとチーズ」「鶏肉と、ミルクとチーズ」）。本人の一言は変えていない。
 * 2026-12-16: 思い出の場面の本人の一言を、文字起こし（`streams/`）の原文と1つずつ突き合わせ直した。どの一言も、場面の時刻の
 * 前後30秒の原文の字のまま（誤変換を直した字・つなぎの「……」を置かない）。原文の表は同じ置き場の `quotes.tsv`。
 * 受け取る人の台詞は、相手の感想を作らない（配信の文字起こしに反応が在る鶏肉のすき焼きのフレッドだけ、それに沿わせた）。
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
    { id: "busstop", name: "乗り場", sprite: "img/errand-coach.webp", x: 980, y: 1720, w: 280, foot: [260, 60], stand: [110, -70], act: "乗り場で旅に出る" },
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
          quote: "「体中が冷え切ってる」\n「奇跡的にバスに乗れました」",
          links: [
            { label: "配信のこの場面を見る", url: YT("HjSLfg57t7E", 390) },
            { label: "記事「ティラナ空港から市内へバスで」", url: `${SITE}/travel/albania/tirana/airport` },
          ],
        } },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "まずは宿の台所へ行こう。この大通りをまっすぐ北の、窓の多い建物だよ" },
        ] },
        { t: "goto", place: "hostel", obj: "宿の台所へ行く" },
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
          obj: "乗り場から、歩きの旅に出る" },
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
          quote: "「強烈うまい」\n「すごい刺激が強いです。美味しいですね」",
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
          quote: "「その友達のあの口癖がネクストレベル」",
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
          quote: "「うわ、綺麗な綺麗な色。何これ?すげえ」\n「白い階段似合うな」",
          links: [
            { label: "配信のこの場面を見る", url: YT("hK0SwIeAxg0", 10980) },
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
          quote: "「最後の1席になんとか間に合った」",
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
          quote: "「弟頑張れ。弟頑張れ」\n「食べさせてあげたいのに」",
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

    /* ───────── 第8話（開くレベルと報酬の正は数値の表 K-82。ここの gate は試作の数） ───────── */
    {
      id: "c8", kind: "main", no: 8, title: "今まで見た夕日の中で一番", gate: 13, xp: 100, coins: 200,
      steps: [
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "あやとがスコピエにいた日の話、してもいい？" },
          { who: "bird", text: "配信を終えて、ひと息ついてたら、空が真っ赤になってきたんだって" },
          { who: "bird", text: "ぼくたちも、広場の展望台へ行ってみよう。遠くまでよく見えるよ" },
        ] },
        { t: "photo", place: "tower", target: "stairs", obj: "展望台から、島の名所を1枚撮る" },
        { t: "talk", npc: "nextlevel", obj: "ネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "おっ、撮ってきたんだ。見せて見せて。……これは、ネクストレベル！" },
          { who: "nextlevel", text: "きれいなものって、だれかに見せたくなるよね" },
          { who: "nextlevel", text: "あやともあの日、急いで配信をつけたんだよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/sunset-skopje.webp", date: "2026年10月16日", place: "北マケドニア・スコピエ",
          title: "配信を終えたあとの、6分だけの緊急配信",
          quote: "「今まで見た夕日の中で一番すごいよ」\n「18時か。こんなにすごいのか」",
          links: [ { label: "配信のこの場面を見る", url: YT("WJ8KEi1V-no", 0) } ],
        } },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "あの夕日は、5分くらいで沈んじゃったんだって。見られてよかったね" },
          { who: "bird", text: "また夕日を見に行こうって、あやとも言ってたよ" },
        ] },
      ],
    },

    /* ───────── 第9話（開くレベルと報酬の正は数値の表 K-82。ここの gate は試作の数） ───────── */
    {
      id: "c9", kind: "main", no: 9, title: "世界は狭いなあ", gate: 15, xp: 100, coins: 200,
      steps: [
        { t: "talk", npc: "takashi", obj: "乗り場のタカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、覚えてるか。世界は狭いぞ、と言ったのを" },
          { who: "takashi", text: "スコピエで会うかもしれん、とも言ったな。……会ったんだよ、あやとに" },
          { who: "takashi", text: "ばったり会うには、まず旅に出んとな。タカシも、ひとつ出かけてこい" },
        ] },
        { t: "trip", place: "busstop", dest: "スコピエ", tier: "徒歩", seconds: 180,
          returns: [ { item: "tomato", n: 3 }, { item: "garlic", n: 1 }, { item: "olive", n: 1 } ],
          obj: "乗り場から、旅に出る" },
        { t: "talk", npc: "nextlevel", obj: "ネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "おかえり！ 旅先で、だれか知ってる顔に会えた？" },
          { who: "nextlevel", text: "あやとはね、スコピエの宿でパソコンを打ってたら、『タカシ！』って呼ばれたんだって" },
          { who: "nextlevel", text: "あやとをそう呼ぶ人、ぼくはひとりしか知らないよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/reunion-skopje.webp", date: "2026年10月27日", place: "北マケドニア・スコピエ",
          title: "ジョージアで別れたおじさんと、同じ宿でばったり",
          quote: "「世界は狭いわ。世界は狭いなあ」\n「ちょっとね安心するわ」",
          links: [ { label: "配信のこの場面を見る", url: YT("_XzkJJIvpOE", 2100) } ],
        } },
        { t: "talk", npc: "takashi", obj: "タカシおじさんと話す", lines: [
          { who: "takashi", text: "日本の人はみんなタカシと呼んでるが、あの宿にいたのは、あのタカシだった" },
          { who: "takashi", text: "ちがう国の、同じ宿だ。な、世界は狭いだろう？" },
          { who: "takashi", text: "だから別れるときは、『またな』でいい。……またな、タカシ" },
        ] },
      ],
    },

    /* ───────── 第10話〜（予告だけ。試作では遊べない） ───────── */
    /* 第10話から先は筋だけ。配信の日付の順（11/12 → 11/29） */
    { id: "c10", kind: "main", no: 10, title: "乗客2人のミニバス（スコピエからソフィアへ）", gate: 17, preview: true, steps: [] },
    { id: "c11", kind: "main", no: 11, title: "一番絵本の世界や（ブカレストでフレッドと出会う）", gate: 19, preview: true, steps: [] },

    /* ───────── レシピの物語: ほったらかしパン ───────── */
    {
      id: "recipe:hottarakashi-bread", kind: "recipe", no: 6, title: "ほったらかしパン", dish: "hottarakashi-bread", gate: 3, after: "c3", cond: "クッキングを始めたあと（本番はクッキングの習熟度）", xp: 80, coins: 0,
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "いらっしゃい。あやとがスコピエの宿で焼いたパンの話、聞いた？" },
          { who: "fred", text: "こねて、あとは一晩ほったらかすだけなんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/bread-urwD3EmjTxs.webp", date: "2026年10月29日", place: "北マケドニア・スコピエ",
          title: "はかりの無いホステルで",
          quote: "「生地こねてほったらかすだけやから」",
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
          quote: "「発酵してる感出てるよ」\n「めっちゃでかくなってる」",
          links: [ { label: "配信のこの場面を見る", url: YT("nb2Cg9rmlM0", 930) } ],
        } },
        { t: "wait", seconds: 7200, label: "二次発酵", obj: "もう一度ふくらむのを待つ（2時間）" },
        { t: "stove", place: "stove1", dish: "bread", seconds: 30, signals: 3, obj: "コンロでパンを焼く" },
        { t: "memory", card: {
          photo: "mem/bread-28Tcc0c5sNE.webp", date: "2026年10月30日", place: "北マケドニア・スコピエ",
          title: "焼き上がり",
          quote: "「マジでパン屋さんすぎる」\n「ガチで嬉しいねんけど」",
          links: [
            { label: "配信のこの場面を見る", url: YT("28Tcc0c5sNE", 3330) },
            { label: "料理のページ「ほったらかしパン」", url: `${SITE}/kitchen/hottarakashi-bread` },
            { label: "ショート「海外ホステルでの、はかり無しの量り方」", url: "https://www.youtube.com/shorts/y2b07xe2-nk" },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "ほったらかしパン（2回目からは、待たずにコンロで焼けます）", icon: "img/hottarakashi-bread.webp" },
      ],
    },

    /* ───────── レシピの物語（ほったらかしパンのほか14品。#1810 の下書きから写した。VS-19〜VS-21・表4-3） ─────────
       並びは下書きの番号（ほったらかしパンは6番で、上の章）。思い出の場面は表4-3（暗殺者のパスタの3つ目は表3-1）と同じ。
       材料をそろえる手順（have）は、その料理の材料を本番のレシピの表（V4 の RECIPES4。都市の素材の入れ替え後）のまま読む。
       待つ手順の長さは書かない（数値の表 K で決める。表4-0 の注）。fact は配信での事実で、画面には出さない。 */
    {
      id: "recipe:assassins-pasta", kind: "recipe", no: 1, title: "暗殺者のパスタ", dish: "assassins-pasta",
      start: "第3話の中で開く（VS-15）", in: "c3",
      note: "第3話の手順（表3-1）に重ねる。第3話の思い出の場面は1つ（VS-4）のため、1つ目と2つ目の場面を第3話に置くかは決まっていない（表4-3 の注）",
      steps: [
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "chef", obj: "シェフおじと話す", lines: [
          { who: "chef", text: "おっ、新入りか。きょうはトマトが切れててな……それ、トマトか？" },
        ] },
        { t: "give", npc: "chef", item: "tomato", n: 1, obj: "シェフおじにトマトを1つ渡す" },
        { t: "talk", npc: "chef", obj: "シェフおじと話す", lines: [
          { who: "chef", text: "助かった。お礼に、フライパン1つで麺を焼くパスタを教えよう" },
          { who: "chef", text: "まずは、にんにくを弱火にかけて、油に香りを移すんだ" },
          { who: "chef", text: "あやともティラナの台所で、この一手間に気づいたそうだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-assassins-pasta-1.webp", date: "2026年10月6日", place: "アルバニア・ティラナ",
          title: "にんにくの香りを、油に移す",
          quote: "「いっつもトマトパスタまずいんよ。これこの作業が必要なのね」",
          links: [ { label: "配信のこの場面を見る", url: YT("GRd0d7d7Ngg", 1560) } ],
        } },
        { t: "have", dish: "assassins-pasta", obj: "残りの材料をそろえる（小麦・スパイスは拾う、オリーブは揺する）" },
        { t: "stove", place: "stove1", dish: "assassins-pasta", label: "麺を返す", taps: 3, obj: "コンロで暗殺者のパスタを作る（合図で麺を返す）" },
        { t: "memory", card: {
          photo: "mem/recipe-assassins-pasta-2.webp", date: "2026年10月6日", place: "アルバニア・ティラナ",
          title: "麺がフライパンに入りきらない",
          quote: "「え、これどうすればいいの?」",
          links: [ { label: "配信のこの場面を見る", url: YT("GRd0d7d7Ngg", 1890) } ],
        } },
        { t: "give", npc: "nextlevel", item: "assassins-pasta", n: 1, obj: "ネクストレベルニキに一皿持っていく" },
        { t: "eat", item: "assassins-pasta", obj: "自分の分を食べる" },
        { t: "memory", same: "c3", note: "第3話の思い出の場面（表3-1。2026-10-06・GRd0d7d7Ngg 1:02:30）をそのまま使う" },
        { t: "unlock", title: "レシピが開きました", body: "暗殺者のパスタ", icon: "img/assassins-pasta.webp" },
      ],
    },
    {
      id: "recipe:choco-cheesecake", kind: "recipe", no: 2, title: "チョコチーズケーキ", dish: "choco-cheesecake",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "チーズケーキだね。あやとがティラナの宿で焼いたやつだ" },
          { who: "fred", text: "はかりもオーブンも無い台所で、どうやって作ったと思う？" },
        ] },
        { t: "goto", place: "market", obj: "市場まで歩いて、クリームチーズを探す" },
        { t: "have", dish: "choco-cheesecake", obj: "材料をそろえる（あまいものは拾う。アルバニアのチーズと、ミルクとチーズは旅で持ち帰る）" },
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "chef", obj: "シェフおじと話す", lines: [
          { who: "chef", text: "泡立て器？ そんなものは、この台所には無い" },
          { who: "chef", text: "コップがあるだろう。あやとも、コップで混ぜると言い張ったそうだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-choco-cheesecake-1.webp", date: "2026年10月9日", place: "アルバニア・ティラナ",
          title: "泡立て器の無い台所で",
          quote: "「コップとかでチーズの上の部分作る」",
          links: [ { label: "配信のこの場面を見る", url: YT("yGEacTlskmY", 1770) } ],
        } },
        { t: "tap", place: "kitchen", label: "砕く", taps: 6, obj: "土台のコーンフレークを砕く" },
        { t: "stove", place: "stove1", dish: "choco-cheesecake", label: "焼く", taps: 3, obj: "コンロで焼く" },
        { t: "memory", card: {
          photo: "mem/recipe-choco-cheesecake-2.webp", date: "2026年10月9日", place: "アルバニア・ティラナ",
          title: "電子レンジで焼き上がり",
          quote: "「完全にプルプル感なくなりました」",
          links: [ { label: "配信のこの場面を見る", url: YT("yGEacTlskmY", 4980) } ],
        } },
        { t: "wait", label: "冷やす", ready: "そろそろ、冷えたころです。", fact: "配信では冷凍庫で10分", obj: "ケーキが冷えるのを待つ" },
        { t: "give", npc: "nextlevel", item: "choco-cheesecake", n: 1, obj: "ネクストレベルニキに一切れ持っていく", lines: [
          { who: "nextlevel", text: "ありがとう。ひと切れ、いただきます" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-choco-cheesecake-3.webp", date: "2026年10月9日", place: "アルバニア・ティラナ",
          title: "コーヒーと一切れ",
          quote: "「想像の500倍うまいです」",
          links: [
            { label: "配信のこの場面を見る", url: YT("yGEacTlskmY", 6870) },
            { label: "料理のページ「チョコチーズケーキ」", url: `${SITE}/kitchen/choco-cheesecake` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "チョコチーズケーキ", icon: "img/choco-cheesecake.webp" },
      ],
    },
    {
      id: "recipe:chicken-cream-stew", kind: "recipe", no: 3, title: "チキンクリームシチュー", dish: "chicken-cream-stew",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "これは、くじで決まった料理なんだ。最初はクラムチャウダーだった" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-cream-stew-1.webp", date: "2026年10月15日", place: "北マケドニア・スコピエ",
          title: "くじで決まった料理",
          quote: "「クラムチャウダーに決まりました」",
          links: [ { label: "配信のこの場面を見る", url: YT("CKJvprUMOgA", 4830) } ],
        } },
        { t: "goto", place: "market", obj: "市場まで歩く（あさりは高くて、鶏肉で作ることにする）" },
        { t: "have", dish: "chicken-cream-stew", obj: "材料をそろえる（玉ねぎ・じゃがいもは掘る、小麦は拾う。鶏肉と、ミルクとチーズは旅で持ち帰る）" },
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "chef", obj: "シェフおじと話す", lines: [
          { who: "chef", text: "クリームシチューか。ルーは、バターと粉から作るんだ" },
        ] },
        { t: "tap", place: "kitchen", label: "混ぜる", taps: 6, obj: "ルーを混ぜる" },
        { t: "stove", place: "stove1", dish: "chicken-cream-stew", label: "煮込む", taps: 3, obj: "コンロで煮込む" },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-cream-stew-2.webp", date: "2026年10月16日", place: "北マケドニア・スコピエ",
          title: "コンソメのつもりが、カップ麺",
          quote: "「これパスタ入ってんねんけど。これカップラーメンやん」",
          links: [ { label: "配信のこの場面を見る", url: YT("E2oGYjnVQSA", 3840) } ],
        } },
        { t: "talk", npc: "chef", obj: "シェフおじに味見してもらう", lines: [
          { who: "chef", text: "……うん。どこかの店で出てきても、おかしくない味だ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-cream-stew-3.webp", date: "2026年10月16日", place: "北マケドニア・スコピエ",
          title: "できあがりの味見",
          quote: "「あのお店の味です。完全に。」",
          links: [
            { label: "配信のこの場面を見る", url: YT("E2oGYjnVQSA", 6750) },
            { label: "料理のページ「チキンクリームシチュー」", url: `${SITE}/kitchen/chicken-cream-stew` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "チキンクリームシチュー", icon: "img/chicken-cream-stew.webp" },
      ],
    },
    {
      id: "recipe:cheese-olive-focaccia", kind: "recipe", no: 4, title: "チーズオリーブフォカッチャ", dish: "cheese-olive-focaccia",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "フライパン1つで焼くパンだよ。あやとはスコピエで作ったんだ" },
          { who: "fred", text: "市場でチーズを選んでいるうちに、オリーブも入れたくなったんだって" },
        ] },
        { t: "goto", place: "market", obj: "市場まで歩く（チーズを選ぶ。オリーブも入れることにする）" },
        { t: "memory", card: {
          photo: "mem/recipe-cheese-olive-focaccia-1.webp", date: "2026年10月21日", place: "北マケドニア・スコピエ",
          title: "市場で、オリーブも入れることに",
          quote: "「オリーブチーズか。めっちゃいいね」",
          links: [ { label: "配信のこの場面を見る", url: YT("0upPnKMc5po", 6000) } ],
        } },
        { t: "have", dish: "cheese-olive-focaccia", obj: "材料をそろえる（小麦は拾う、オリーブは揺する。ミルクとチーズは旅で持ち帰る）" },
        { t: "tap", place: "kitchen", label: "こねる", taps: 8, obj: "宿の台所で生地をこねる" },
        { t: "wait", label: "発酵", ready: "そろそろ、ふくらんだころです。", fact: "配信では何度もやり直し、3時間かかった", obj: "生地がふくらむのを待つ" },
        { t: "tap", place: "kitchen", label: "穴を開ける", taps: 5, obj: "生地に指で穴を開け、オリーブを埋める" },
        { t: "stove", place: "stove1", dish: "cheese-olive-focaccia", label: "裏返す", taps: 3, obj: "コンロで焼く（合図で裏返す）" },
        { t: "memory", card: {
          photo: "mem/recipe-cheese-olive-focaccia-2.webp", date: "2026年10月22日", place: "北マケドニア・スコピエ",
          title: "フライパンの上で、チーズがあふれる",
          quote: "「チーズがドローンと出てきた」",
          links: [ { label: "配信のこの場面を見る", url: YT("VusdZVyjgjQ", 9000) } ],
        } },
        { t: "talk", npc: "chef", obj: "宿の台所のシェフおじに見せる", lines: [
          { who: "chef", text: "形は気にするな。焼けた粉の匂いがすれば、それはパンだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-cheese-olive-focaccia-3.webp", date: "2026年10月22日", place: "北マケドニア・スコピエ",
          title: "夜更けの焼き上がり",
          quote: "「マジで見た目はハンバーグ。中身はヨーロッパライ麦パン。」",
          links: [
            { label: "配信のこの場面を見る", url: YT("VusdZVyjgjQ", 13410) },
            { label: "料理のページ「チーズオリーブフォカッチャ」", url: `${SITE}/kitchen/cheese-olive-focaccia` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "チーズオリーブフォカッチャ", icon: "img/cheese-olive-focaccia.webp" },
      ],
    },
    {
      id: "recipe:olive-margherita", kind: "recipe", no: 5, title: "オリーブのマルゲリータ", dish: "olive-margherita",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "ピザだよ。生地は、半分焼いてある冷凍のを使ったんだって" },
        ] },
        { t: "goto", place: "store", obj: "売店に寄って、冷凍の生地の棚を見る" },
        { t: "have", dish: "olive-margherita", obj: "材料をそろえる（小麦・トマト・スパイスは拾う、オリーブは揺する。ミルクとチーズは旅で持ち帰る）" },
        { t: "tap", place: "kitchen", label: "煮つめる", taps: 6, obj: "宿の台所で、にんにくを炒めてトマトのソースを煮つめる" },
        { t: "stove", place: "stove1", dish: "olive-margherita", label: "窯に入れる", taps: 1, obj: "コンロで焼く（窯に入れるときに1回押す）" },
        { t: "memory", card: {
          photo: "mem/recipe-olive-margherita-1.webp", date: "2026年10月26日", place: "北マケドニア・スコピエ",
          title: "ピザ職人の掛け声をまねて",
          quote: "「バーイ。バーイしました。バーイ。バーイできました」",
          links: [ { label: "配信のこの場面を見る", url: YT("814E2V_257A", 4590) } ],
        } },
        { t: "talk", npc: "chef", obj: "宿の台所のシェフおじに見せる", lines: [
          { who: "chef", text: "ほう。店の窯から出てきたみたいだな" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-olive-margherita-2.webp", date: "2026年10月26日", place: "北マケドニア・スコピエ",
          title: "焼き上がり",
          quote: "「お店みたいでしょ?これ見て。めちゃくちゃうまそう。」",
          links: [ { label: "配信のこの場面を見る", url: YT("814E2V_257A", 5430) } ],
        } },
        { t: "eat", item: "olive-margherita", obj: "自分の分を食べる" },
        { t: "memory", card: {
          photo: "mem/recipe-olive-margherita-3.webp", date: "2026年10月26日", place: "北マケドニア・スコピエ",
          title: "ひと口目",
          quote: "「パスタ茹でるより楽なぐらいやからさ、なんか毎日メニューに追加したいぐらいや」",
          links: [
            { label: "配信のこの場面を見る", url: YT("814E2V_257A", 5850) },
            { label: "料理のページ「オリーブのマルゲリータ」", url: `${SITE}/kitchen/olive-margherita` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "オリーブのマルゲリータ", icon: "img/olive-margherita.webp" },
      ],
    },
    {
      id: "recipe:ajillo", kind: "recipe", no: 7, title: "アヒージョ", dish: "ajillo",
      start: "レシピ屋で買う（ほったらかしパンの物語を終えたあとに並ぶ。表4-0 の注）", after: "recipe:hottarakashi-bread",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "ほったらかしパン、焼けたんだね。それなら、これを合わせなきゃ" },
          { who: "fred", text: "あやとはパンが焼けるのを待つあいだに、アヒージョを作ったんだ" },
        ] },
        { t: "goto", place: "market", obj: "市場まで歩いて、具を選ぶ" },
        { t: "memory", card: {
          photo: "mem/recipe-ajillo-1.webp", date: "2026年10月29日", place: "北マケドニア・スコピエ",
          title: "市場で具を選ぶ",
          quote: "「マッシュルーム買うわ」\n「チキンも入れようぜ」",
          links: [ { label: "配信のこの場面を見る", url: YT("urwD3EmjTxs", 1230) } ],
        } },
        { t: "have", dish: "ajillo", obj: "材料をそろえる（オリーブは揺する、にんにくは掘る、スパイスは拾う。鶏肉は旅で持ち帰る。ほったらかしパンを1つ）" },
        { t: "stove", place: "stove1", dish: "hottarakashi-bread", label: "焼く", taps: 3, obj: "コンロでほったらかしパンを焼く" },
        { t: "talk", npc: "chef", obj: "宿の台所のシェフおじと話す", lines: [
          { who: "chef", text: "パンを焼くあいだに、隣のコンロでにんにくを弱火にかけろ" },
          { who: "chef", text: "油がふつふつしてきたら、具を入れるんだ" },
        ] },
        { t: "stove", place: "stove2", dish: "ajillo", label: "作る", taps: 3, obj: "コンロでアヒージョを作る" },
        { t: "memory", card: {
          photo: "mem/recipe-ajillo-2.webp", date: "2026年10月30日", place: "北マケドニア・スコピエ",
          title: "パンを焼くあいだに、味見",
          quote: "「一言で言うならやばい」",
          links: [ { label: "配信のこの場面を見る", url: YT("28Tcc0c5sNE", 5370) } ],
        } },
        { t: "eat", item: "ajillo", obj: "焼きたてのパンにつけて食べる" },
        { t: "memory", card: {
          photo: "mem/recipe-ajillo-3.webp", date: "2026年10月30日", place: "北マケドニア・スコピエ",
          title: "焼きたてのパンにつけて",
          quote: "「小麦の甘味がふわってって、めちゃくちゃ幸せな気分です」",
          links: [
            { label: "配信のこの場面を見る", url: YT("28Tcc0c5sNE", 5910) },
            { label: "料理のページ「アヒージョ」", url: `${SITE}/kitchen/ajillo` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "アヒージョ", icon: "img/ajillo.webp" },
      ],
    },
    {
      id: "recipe:raisin-walnut-bread", kind: "recipe", no: 8, title: "レーズンくるみパン", dish: "raisin-walnut-bread",
      start: "はじめの配りもの（VS-16）", in: null,
      note: "渡す章と手順は表3-1 に無い。渡す人をシェフおじにしたのは下書きの案。渡す章が決まったら、そこに重ねる（表4-3 の注）",
      steps: [
        { t: "talk", npc: "chef", obj: "宿の台所のシェフおじと話す", lines: [
          { who: "chef", text: "ようこそ。これは、この宿に来た人に渡しているパンのレシピだ" },
          { who: "chef", text: "あやとはスコピエで、パンの話を始めたら止まらなくなったらしい" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-raisin-walnut-bread-1.webp", date: "2026年11月1日", place: "北マケドニア・スコピエ",
          title: "パンの話が止まらない夜",
          quote: "「えぐい趣味見つかったわ」",
          links: [ { label: "配信のこの場面を見る", url: YT("EKTCLeoiQMA", 7230) } ],
        } },
        { t: "have", dish: "raisin-walnut-bread", obj: "宿の近くで、小麦を2つと、あまいもの（レーズン・くるみ）を1つ拾う" },
        { t: "tap", place: "kitchen", label: "ローストする", taps: 4, obj: "宿の台所で、くるみをローストする" },
        { t: "memory", card: {
          photo: "mem/recipe-raisin-walnut-bread-2.webp", date: "2026年11月2日", place: "北マケドニア・スコピエ",
          title: "生まれて初めてのロースト",
          quote: "「ローストしちゃいました。ロースト。もうローストが何かようわかってへんけど」",
          links: [ { label: "配信のこの場面を見る", url: YT("nRsDFgZmBqQ", 510) } ],
        } },
        { t: "tap", place: "kitchen", label: "こねる", taps: 8, obj: "生地をこねる" },
        { t: "wait", label: "ねかせる", ready: "そろそろ、ねかせ終わったころです。", fact: "配信では前の夜から丸一日ねかせた", obj: "生地をねかせる" },
        { t: "stove", place: "stove1", dish: "raisin-walnut-bread", label: "焼く", taps: 3, obj: "コンロで焼く" },
        { t: "memory", card: {
          photo: "mem/recipe-raisin-walnut-bread-3.webp", date: "2026年11月2日", place: "北マケドニア・スコピエ",
          title: "外はカリカリの焼き上がり",
          quote: "「めちゃくちゃうまい。めちゃくちゃ美味しいわ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("nRsDFgZmBqQ", 4980) },
            { label: "料理のページ「レーズンくるみパン」", url: `${SITE}/kitchen/raisin-walnut-bread` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "レーズンくるみパン", icon: "img/raisin-walnut-bread.webp" },
      ],
    },
    {
      id: "recipe:tavce-gravce", kind: "recipe", no: 9, title: "白インゲンのトマトグラタン", dish: "tavce-gravce",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "くじで当たったのは、あやとが前に店で食べた、北マケドニアの家庭料理なんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-tavce-gravce-1.webp", date: "2026年11月6日", place: "北マケドニア・スコピエ",
          title: "くじで当たった家庭料理",
          quote: "「難しそうやで、これ」",
          links: [ { label: "配信のこの場面を見る", url: YT("O2rMcC78ADg", 5490) } ],
        } },
        { t: "goto", place: "diner", obj: "料理通りまで歩く（前にこの料理を食べた店の前）" },
        { t: "have", dish: "tavce-gravce", obj: "材料をそろえる（玉ねぎは掘る、パプリカ・トマト・スパイスは拾う。白インゲン豆はスコピエへの旅で持ち帰る）" },
        { t: "wait", label: "豆を浸す", ready: "そろそろ、豆がふくらんだころです。", fact: "配信では8時間以上浸した", obj: "豆を水に浸す" },
        { t: "talk", npc: "chef", obj: "宿の台所のシェフおじと話す", lines: [
          { who: "chef", text: "豆はゆでたか。どれ、ひと粒味見してみろ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-tavce-gravce-2.webp", date: "2026年11月9日", place: "北マケドニア・スコピエ",
          title: "ゆでた豆の味見",
          quote: "「じゃがいもみたいな味する」",
          links: [ { label: "配信のこの場面を見る", url: YT("WiSPWzjqZZA", 1230) } ],
        } },
        { t: "stove", place: "stove1", dish: "tavce-gravce", label: "焼く", taps: 3, obj: "コンロで鍋ごと焼く" },
        { t: "eat", item: "tavce-gravce", obj: "自分の分を食べる" },
        { t: "memory", card: {
          photo: "mem/recipe-tavce-gravce-3.webp", date: "2026年11月9日", place: "北マケドニア・スコピエ",
          title: "できあがりの一口",
          quote: "「めちゃくちゃパプリカパウダーの味がする」",
          links: [
            { label: "配信のこの場面を見る", url: YT("WiSPWzjqZZA", 5610) },
            { label: "料理のページ「白インゲンのトマトグラタン」", url: `${SITE}/kitchen/tavce-gravce` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "白インゲンのトマトグラタン", icon: "img/tavce-gravce.webp" },
      ],
    },
    {
      id: "recipe:biryani", kind: "recipe", no: 10, title: "ビリヤニ", dish: "biryani",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "ビリヤニは、あやとが一度ひとりで作って、うまくいかなかった料理なんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-biryani-1.webp", date: "2026年11月16日", place: "ブルガリア・ソフィア",
          title: "前の日の失敗",
          quote: "「1人でやっても昨日みたいにめっちゃまずくなっちゃうよ」",
          links: [ { label: "配信のこの場面を見る", url: YT("2EKBYEnv850", 2550) } ],
        } },
        { t: "have", dish: "biryani", obj: "材料をそろえる（スパイスは拾う、玉ねぎは掘る。お米とブルガリアのヨーグルトはソフィアへの旅、鶏肉は旅で持ち帰る）" },
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "chef", obj: "シェフおじと話す", lines: [
          { who: "chef", text: "ビリヤニか。わしも昔、店で毎日炊いていた" },
          { who: "chef", text: "どっちがうまく炊けるか、勝負といこう" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-biryani-2.webp", date: "2026年11月18日", place: "ブルガリア・ソフィア",
          title: "元シェフのいる台所で",
          quote: "「シェフ対決しようか?さすがに負けられへんな」",
          links: [ { label: "配信のこの場面を見る", url: YT("sOvaH0tBzSg", 180) } ],
        } },
        { t: "tap", place: "kitchen", label: "漬ける", taps: 4, obj: "鶏肉をヨーグルトとスパイスに漬ける" },
        { t: "wait", label: "漬ける", ready: "そろそろ、味がしみたころです。", fact: "配信では前の日から一晩漬けた", obj: "一晩漬ける" },
        { t: "stove", place: "stove1", dish: "biryani", label: "炊く", taps: 3, obj: "コンロで炊く" },
        { t: "talk", npc: "chef", obj: "シェフおじに食べてもらう", lines: [
          { who: "chef", text: "……米が立ってる。これは、店で出せる" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-biryani-3.webp", date: "2026年11月18日", place: "ブルガリア・ソフィア",
          title: "リベンジの炊き上がり",
          quote: "「お店の味や」\n「米の硬さ完璧」",
          links: [
            { label: "配信のこの場面を見る", url: YT("sOvaH0tBzSg", 6270) },
            { label: "料理のページ「ビリヤニ」", url: `${SITE}/kitchen/biryani` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "ビリヤニ", icon: "img/biryani.webp" },
      ],
    },
    {
      id: "recipe:chicken-couscous", kind: "recipe", no: 11, title: "チキンクスクス", dish: "chicken-couscous",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "クスクスは、雨で買い出しに行けなかった日に、品目だけ決めた料理なんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-couscous-1.webp", date: "2026年11月26日", place: "ルーマニア・ブカレスト",
          title: "雨の日の作戦会議",
          quote: "「もう買い物行く時間ないからさ。品もんだけ決めようよ」",
          links: [ { label: "配信のこの場面を見る", url: YT("oMPiUcccEJs", 6750) } ],
        } },
        { t: "goto", place: "market", obj: "市場まで歩いて、クスクスと鶏肉を探す" },
        { t: "have", dish: "chicken-couscous", obj: "材料をそろえる（小麦・パプリカ・トマト・スパイスは拾う、にんじんは掘る、オリーブは揺する。鶏肉は旅で持ち帰る）" },
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "chef", obj: "シェフおじと話す", lines: [
          { who: "chef", text: "クミンは、先に油で炒めて香りを移すんだ" },
        ] },
        { t: "stove", place: "stove1", dish: "chicken-couscous", label: "煮込む", taps: 3, obj: "コンロでスープを煮込む" },
        { t: "wait", label: "蒸らす", ready: "そろそろ、蒸らし終わったころです。", fact: "配信では10分", obj: "クスクスを蒸らす" },
        { t: "tap", place: "kitchen", label: "ふたを開ける", taps: 1, obj: "ふたを開ける" },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-couscous-2.webp", date: "2026年11月27日", place: "ルーマニア・ブカレスト",
          title: "ふたを開けたら",
          quote: "「大失敗じゃね?」",
          links: [ { label: "配信のこの場面を見る", url: YT("9znUNPkikBQ", 6570) } ],
        } },
        { t: "eat", item: "chicken-couscous", obj: "スープと一緒に食べる" },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-couscous-3.webp", date: "2026年11月27日", place: "ルーマニア・ブカレスト",
          title: "スープと一緒に",
          quote: "「お店の味はめちゃくちゃうまい」",
          links: [
            { label: "配信のこの場面を見る", url: YT("9znUNPkikBQ", 7560) },
            { label: "料理のページ「チキンクスクス」", url: `${SITE}/kitchen/chicken-couscous` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "チキンクスクス", icon: "img/chicken-couscous.webp" },
      ],
    },
    {
      id: "recipe:chicken-sukiyaki", kind: "recipe", no: 12, title: "鶏肉のすき焼き", dish: "chicken-sukiyaki",
      start: "レシピ屋で買う", fredInKitchen: true,
      note: "フレッドと出会い、一緒に作る（あやとの指定。表4-2）。物語のあいだだけフレッドを宿の台所に立たせる（表4-0 の注）",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "すき焼きは、ぼくとあやとの料理なんだ" },
          { who: "fred", text: "ブカレストのクリスマスマーケットで、ぼくが日本語で話しかけたのが始まり" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-sukiyaki-1.webp", date: "2026年11月29日", place: "ルーマニア・ブカレスト",
          title: "クリスマスマーケットで",
          quote: "「なんかルーマニアのお兄さんが話しかけてくれました」",
          links: [ { label: "配信のこの場面を見る", url: YT("AaHIlPiYMdI", 7140) } ],
        } },
        { t: "goto", place: "market", obj: "市場まで歩いて、アジアの食材の棚で醤油とみりんを見る" },
        { t: "have", dish: "chicken-sukiyaki", obj: "材料をそろえる（玉ねぎは掘る。鶏肉・お米は旅、ルーマニアのはちみつはブカレストへの旅で持ち帰る）" },
        { t: "talk", npc: "fred", obj: "フレッドと話す", lines: [
          { who: "fred", text: "ぼく、砂糖が苦手なんだ。だから甘みは蜂蜜にしてもらった" },
          { who: "fred", text: "あやとも、すき焼きを作るのは初めてだったんだよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-sukiyaki-2.webp", date: "2026年12月2日", place: "ルーマニア・ブカレスト",
          title: "フレッドの家の台所で",
          quote: "「正直言って、あの、すき焼き作ったことないんです」",
          links: [ { label: "配信のこの場面を見る", url: YT("sM7InNg3vA0", 180) } ],
        } },
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "fred", obj: "台所のフレッドと話す", lines: [
          { who: "fred", text: "さあ、一緒に作ろう。蜂蜜は、合図が来たら足してね" },
        ] },
        { t: "stove", place: "stove1", dish: "chicken-sukiyaki", label: "蜂蜜を足す", taps: 3, obj: "コンロで煮る（合図で蜂蜜を足す）" },
        { t: "give", npc: "fred", item: "chicken-sukiyaki", n: 1, obj: "台所でフレッドに食べてもらう", lines: [
          { who: "fred", text: "ありがとう。いただきます" },
          { who: "fred", text: "……感動してる。甘いのとしょっぱいのが、同時にくるね" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-sukiyaki-3.webp", date: "2026年12月2日", place: "ルーマニア・ブカレスト",
          title: "ひと口目",
          quote: "「はっきり言って、正直言ってめっちゃ美味しいです」",
          links: [
            { label: "配信のこの場面を見る", url: YT("sM7InNg3vA0", 6750) },
            { label: "料理のページ「鶏肉のすき焼き」", url: `${SITE}/kitchen/chicken-sukiyaki` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "鶏肉のすき焼き", icon: "img/chicken-sukiyaki.webp" },
      ],
    },
    {
      id: "recipe:chicken-curry", kind: "recipe", no: 13, title: "チキンカレー", dish: "chicken-curry",
      start: "レシピ屋で買う", fredInKitchen: true,
      note: "思い出の場面は2つ。調理の回（2026-12-03・PVvrm5ddR3M）の文字起こしに本人の日本語が無く、3つ目は置いていない（表4-3 の注）",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "日本の料理でいちばん好きなのは、カレーなんだ" },
          { who: "fred", text: "すき焼きの次の日、あやとにそう言ったら、張り切ってくれてね" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-curry-1.webp", date: "2026年12月2日", place: "ルーマニア・ブカレスト",
          title: "いちばん好きな日本の料理",
          quote: "「あ、じゃあ一番張り切れるやん」",
          links: [ { label: "配信のこの場面を見る", url: YT("sM7InNg3vA0", 7170) } ],
        } },
        { t: "goto", place: "market", obj: "市場まで歩いて、カレーのルーの棚を見る" },
        { t: "memory", card: {
          photo: "mem/recipe-chicken-curry-2.webp", date: "2026年12月1日", place: "ルーマニア・ブカレスト",
          title: "買い出しの日",
          quote: "「カレーやったらみんな作ったことあるよね。カレー作った人手あげて」",
          links: [ { label: "配信のこの場面を見る", url: YT("MozFyJWAoBs", 4950) } ],
        } },
        { t: "have", dish: "chicken-curry", obj: "材料をそろえる（スパイスは拾う、にんじんは掘る。鶏肉・お米・ルーマニアのはちみつは旅で持ち帰る）" },
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "fred", obj: "台所のフレッドと話す", lines: [
          { who: "fred", text: "隠し味は蜂蜜。合図が来たら入れてね" },
        ] },
        { t: "stove", place: "stove1", dish: "chicken-curry", label: "蜂蜜を足す", taps: 3, obj: "コンロでカレーを煮る（合図で蜂蜜を足す）" },
        { t: "give", npc: "fred", item: "chicken-curry", n: 1, obj: "台所でフレッドに食べてもらう", lines: [
          { who: "fred", text: "ありがとう。いただきます" },
        ] },
        { t: "unlock", title: "レシピが開きました", body: "チキンカレー", icon: "img/chicken-curry.webp" },
      ],
    },
    {
      id: "recipe:okonomiyaki", kind: "recipe", no: 14, title: "ジョージア風お好み焼き", dish: "okonomiyaki",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "お好み焼きの話なら、乗り場のタカシおじさんに聞いてごらん" },
        ] },
        { t: "goto", place: "busstop", obj: "乗り場へ行く" },
        { t: "talk", npc: "takashi", obj: "タカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、お好み焼きか。あやとはジョージアで作ったんだってな" },
          { who: "takashi", text: "日本の店には頼らず、ソースから手作りしたそうだ" },
        ] },
        { t: "have", dish: "okonomiyaki", obj: "材料をそろえる（小麦は拾う。サルマーレのキャベツはティミショアラへの旅で持ち帰る）" },
        { t: "tap", place: "kitchen", label: "混ぜる", taps: 6, obj: "宿の台所でソースを混ぜる" },
        { t: "memory", card: {
          photo: "mem/recipe-okonomiyaki-1.webp", date: "2026年6月11日", place: "ジョージア",
          title: "前の日のソース作り",
          quote: "「すごい甘みと酸っぱさが今匠の手によりまとまり始めました」",
          links: [ { label: "配信のこの場面を見る", url: YT("SuG4RSzvQ0U", 4950) } ],
        } },
        { t: "wait", label: "ねかせる", ready: "そろそろ、ソースがなじんだころです。", fact: "配信では前の日にソースを作った", obj: "ソースをねかせる" },
        { t: "tap", place: "kitchen", label: "刻む", taps: 8, obj: "キャベツを刻む" },
        { t: "memory", card: {
          photo: "mem/recipe-okonomiyaki-2.webp", date: "2026年6月12日", place: "ジョージア・トビリシ",
          title: "初めてのキャベツ切り",
          quote: "「僕キャベツの切り方知らんのよな」",
          links: [ { label: "配信のこの場面を見る", url: YT("7msFTwtmLrE", 4560) } ],
        } },
        { t: "stove", place: "stove1", dish: "okonomiyaki", label: "返す", taps: 3, obj: "コンロで焼く（合図で返す）" },
        { t: "give", npc: "takashi", item: "okonomiyaki", n: 1, obj: "乗り場のタカシおじさんに食べてもらう", lines: [
          { who: "takashi", text: "ありがとう、タカシ。いただくよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-okonomiyaki-3.webp", date: "2026年6月12日", place: "ジョージア・トビリシ",
          title: "焼き上がりの一口",
          quote: "「想像以上にお好み焼き」",
          links: [
            { label: "配信のこの場面を見る", url: YT("7msFTwtmLrE", 8850) },
            { label: "料理のページ「ジョージア風お好み焼き」", url: `${SITE}/kitchen/okonomiyaki` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "ジョージア風お好み焼き", icon: "img/okonomiyaki.webp" },
      ],
    },
    {
      id: "recipe:acqua-pazza", kind: "recipe", no: 15, title: "アクアパッツァ", dish: "acqua-pazza",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "fred", obj: "レシピ屋のフレッドと話す", lines: [
          { who: "fred", text: "魚の料理だよ。大きな川の魚のことなら、乗り場のタカシおじさんが詳しい" },
        ] },
        { t: "goto", place: "busstop", obj: "乗り場へ行く" },
        { t: "talk", npc: "takashi", obj: "タカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、ベオグラードの川は大きいからな。魚がよくとれるんだ" },
        ] },
        { t: "have", dish: "acqua-pazza", obj: "材料をそろえる（トマトは拾う、オリーブは揺する。ドナウの川魚はベオグラードへの旅で持ち帰る）" },
        { t: "memory", card: {
          photo: "mem/recipe-acqua-pazza-1.webp", date: "2026年8月6日", place: "ジョージア・カズベキ",
          title: "山の町の店で、魚を選ぶ",
          quote: "「どれが1番合うの?」",
          links: [ { label: "配信のこの場面を見る", url: YT("jwh1FeaQwzE", 1800) } ],
        } },
        { t: "goto", place: "kitchen", obj: "宿の台所へ行く" },
        { t: "talk", npc: "chef", obj: "シェフおじと話す", lines: [
          { who: "chef", text: "魚をさばくのは初めてか。骨に沿って、包丁をすべらせるんだ" },
        ] },
        { t: "tap", place: "kitchen", label: "さばく", taps: 6, obj: "魚をさばく" },
        { t: "memory", card: {
          photo: "mem/recipe-acqua-pazza-2.webp", date: "2026年8月7日", place: "ジョージア・カズベキ",
          title: "初めてさばく魚",
          quote: "「ほぼほぼ骨じゃね、これ」",
          links: [ { label: "配信のこの場面を見る", url: YT("dkmw3DHDMX4", 720) } ],
        } },
        { t: "stove", place: "stove1", dish: "acqua-pazza", label: "魚を返す", taps: 3, obj: "コンロで煮る（合図で魚を返す）" },
        { t: "talk", npc: "chef", obj: "シェフおじに味見してもらう", lines: [
          { who: "chef", text: "身は崩れたが、汁がうまい。魚の料理は、これでいいんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/recipe-acqua-pazza-3.webp", date: "2026年8月7日", place: "ジョージア・カズベキ",
          title: "味見",
          quote: "「化け物みたいにうまい」",
          links: [
            { label: "配信のこの場面を見る", url: YT("dkmw3DHDMX4", 3690) },
            { label: "料理のページ「アクアパッツァ」", url: `${SITE}/kitchen/acqua-pazza` },
          ],
        } },
        { t: "unlock", title: "レシピが開きました", body: "アクアパッツァ", icon: "img/acqua-pazza.webp" },
      ],
    },

    /* ───────── 旅歩きの行き先の物語（6都市。VS-19 表4-0・表4-4） ─────────
       始まりはレシピ屋で買う（V-C02-2）。乗り場のタカシおじさんと話す → 思い出の場面（その街に着いた回）→ 行き先が増える。
       都市は functions/src/game/v4/content4.ts の CITIES4 の6つ（並びも同じ）。trip:matka は表4-2 の例で、本番の行き先の表に無い。 */
    {
      id: "trip:tirana", kind: "trip", no: 1, title: "ティラナ", city: "tirana",
      start: "はじめから開く行き先（第2話で初めて旅に出る）", in: "c2",
      note: "いまの行き先の表（K-25）では、ティラナとスコピエははじめから開く。第2話の思い出の場面は1つ（VS-4）のため、この物語を第2話に重ねるかは決まっていない（表4-4 の注）",
      steps: [
        { t: "talk", npc: "takashi", obj: "乗り場のタカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、旅に出るなら、まずはティラナだ" },
          { who: "takashi", text: "あやとは北欧から着いて、空港の床で朝を待ったんだと" },
          { who: "takashi", text: "朝焼けの街を見て、日本の田舎みたいだと言っていたそうだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/trip-tirana.webp", date: "2026年9月28日", place: "アルバニア・ティラナ",
          title: "朝焼けの首都",
          quote: "「日本の田舎って言われても分からへんねん」",
          links: [
            { label: "配信のこの場面を見る", url: YT("HjSLfg57t7E", 1620) },
            { label: "街の案内「ティラナ」", url: `${SITE}/travel/albania/tirana` },
          ],
        } },
        { t: "unlock", title: "旅歩きの行き先が増えました", body: "ティラナ（アルバニア）", icon: "img/errand-coach.webp" },
      ],
    },
    {
      id: "trip:skopje", kind: "trip", no: 2, title: "スコピエ", city: "skopje",
      start: "レシピ屋で買う",
      note: "いまの行き先の表（K-25）でははじめから開く。試作の第6話は、スコピエ行きの最後の1席の場面のあとに行き先を開いていた（表4-4 の注）",
      steps: [
        { t: "talk", npc: "takashi", obj: "乗り場のタカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、スコピエはいいぞ。わしとあやとが、もう一度会った街だ" },
          { who: "takashi", text: "あやとはティラナからバスで7時間かかって、夕方に着いたそうだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/trip-skopje.webp", date: "2026年10月12日", place: "北マケドニア・スコピエ",
          title: "バスで7時間、着いた街",
          quote: "「なんかいい街です。平和です」",
          links: [
            { label: "配信のこの場面を見る", url: YT("NY9pzYrA-5o", 900) },
            { label: "街の案内「スコピエ」", url: `${SITE}/travel/north-macedonia/skopje` },
          ],
        } },
        { t: "unlock", title: "旅歩きの行き先が増えました", body: "スコピエ（北マケドニア）", icon: "img/errand-coach.webp" },
      ],
    },
    {
      id: "trip:sofia", kind: "trip", no: 3, title: "ソフィア", city: "sofia",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "takashi", obj: "乗り場のタカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、次はソフィアだ。ブルガリアの首都だよ" },
          { who: "takashi", text: "あやとは朝7時のバスで、スコピエから向かったんだと" },
        ] },
        { t: "memory", card: {
          photo: "mem/trip-sofia.webp", date: "2026年11月12日", place: "北マケドニア・スコピエ → ブルガリア・ソフィア",
          title: "ソフィア行きのバスで",
          quote: "「次はブルガリアのソフィアです」",
          links: [
            { label: "配信のこの場面を見る", url: YT("4izd3enURM8", 2010) },
            { label: "街の案内「ソフィア」", url: `${SITE}/travel/bulgaria/sofia` },
          ],
        } },
        { t: "unlock", title: "旅歩きの行き先が増えました", body: "ソフィア（ブルガリア）", icon: "img/errand-coach.webp" },
      ],
    },
    {
      id: "trip:bucharest", kind: "trip", no: 4, title: "ブカレスト", city: "bucharest",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "takashi", obj: "乗り場のタカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、ブカレストは大きいぞ。人は200万人を超える" },
          { who: "takashi", text: "あやとはブルガリアから長いバスに揺られて、夜に着いたそうだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/trip-bucharest.webp", date: "2026年11月22日", place: "ルーマニア・ブカレスト",
          title: "着いた夜の第一印象",
          quote: "「この街でかい。めちゃくちゃでかい。めっちゃ都会」",
          links: [
            { label: "配信のこの場面を見る", url: YT("ir-qwKKlr2k", 330) },
            { label: "街の案内「ブカレスト」", url: `${SITE}/travel/romania/bucharest` },
          ],
        } },
        { t: "unlock", title: "旅歩きの行き先が増えました", body: "ブカレスト（ルーマニア）", icon: "img/errand-coach.webp" },
      ],
    },
    {
      id: "trip:timisoara", kind: "trip", no: 5, title: "ティミショアラ", city: "timisoara",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "takashi", obj: "乗り場のタカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、ティミショアラは乗り換えの街だ" },
          { who: "takashi", text: "あやとは誕生日の朝、次のバスまでの4時間で街を歩いたんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/trip-timisoara.webp", date: "2026年12月6日", place: "ルーマニア・ティミショアラ",
          title: "乗り換えの朝、クリスマスマーケットの電飾",
          quote: "「かわいらしい街なんかちょっとドイツっぽい感じがするね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("j1xXGb6KfDc", 1260) },
            { label: "街の案内「ティミショアラ」", url: `${SITE}/travel/romania/timisoara` },
          ],
        } },
        { t: "unlock", title: "旅歩きの行き先が増えました", body: "ティミショアラ（ルーマニア）", icon: "img/errand-coach.webp" },
      ],
    },
    {
      id: "trip:belgrade", kind: "trip", no: 6, title: "ベオグラード", city: "belgrade",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "takashi", obj: "乗り場のタカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、ベオグラードはセルビアの首都だ" },
          { who: "takashi", text: "あやとが着いた日は、道という道が凍っていたそうだ。足もとに気をつけてな" },
        ] },
        { t: "memory", card: {
          photo: "mem/trip-belgrade.webp", date: "2026年12月7日", place: "セルビア・ベオグラード",
          title: "凍った街に着いた日",
          quote: "「もう全ての道路が凍結してて」",
          links: [
            { label: "配信のこの場面を見る", url: YT("L0B8yAUmF04", 180) },
            { label: "街の案内「ベオグラード」", url: `${SITE}/travel/serbia/belgrade` },
          ],
        } },
        { t: "unlock", title: "旅歩きの行き先が増えました", body: "ベオグラード（セルビア）", icon: "img/errand-coach.webp" },
      ],
    },
    {
      id: "trip:matka", kind: "trip", no: 7, title: "マトカ渓谷", city: null, proposed: true,
      start: "レシピ屋で買う",
      note: "表4-2 の例（2026-10-24・eHBAnQF56-E 1:01:00）。本番の行き先の表（CITIES4）に無いため、足すかは中身の表の担当が決める（表4-4 の注）",
      steps: [
        { t: "talk", npc: "takashi", obj: "乗り場のタカシおじさんと話す", lines: [
          { who: "takashi", text: "タカシ、スコピエからバスで行ける渓谷がある。マトカ渓谷だ" },
          { who: "takashi", text: "あやとは紅葉の山道を、30分歩いたそうだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/trip-matka.webp", date: "2026年10月24日", place: "北マケドニア・マトカ渓谷",
          title: "山の入り口から、紅葉の道へ",
          quote: "「空気の味が全然違う。美味しい」",
          links: [ { label: "配信のこの場面を見る", url: YT("eHBAnQF56-E", 3660) } ],
        } },
        { t: "unlock", title: "旅歩きの行き先が増えました", body: "マトカ渓谷（北マケドニア）", icon: "img/errand-coach.webp" },
      ],
    },

    /* ───────── ペットの物語（4匹。VS-19 表4-0・V-C09-1・表4-5） ─────────
       迎えたとき（コイン）に始まる。ペットの家で案内鳥と話す → 思い出の場面（その子と出会った回）→ 連れて帰る。
       ペットは site/content/game.ts の PETS の4匹（並びも同じ）。どの子も配信の投げ銭の貯金箱の猫（季節の姿）なので、
       「出会った回」は、その姿の貯金箱を配信で初めて見せた回にした。pet:fortress-dog は表4-2 の例で、本番の表に無い。 */
    {
      id: "pet:pipo-castle", kind: "pet", no: 1, title: "城主のピポ", pet: "pipo-castle",
      start: "ペットを迎えたとき",
      steps: [
        { t: "talk", npc: "bird", obj: "ペットの家で案内鳥と話す", lines: [
          { who: "bird", text: "この子はピポ。あやとの配信の、貯金箱にいる猫なんだ" },
          { who: "bird", text: "11月は、ルーマニアのドラキュラ城の城主の姿だったんだよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/pet-pipo-castle.webp", date: "2026年11月2日", place: "北マケドニア・スコピエ",
          title: "11月の貯金箱、はじめてのお披露目",
          quote: "「ルーマニアのドラキュラ城をテーマにして」",
          links: [ { label: "配信のこの場面を見る", url: YT("nRsDFgZmBqQ", 3870) } ],
        } },
        { t: "unlock", title: "ペットを迎えました", body: "城主のピポ", icon: "img/pet-pipo-castle.webp" },
      ],
    },
    {
      id: "pet:kuro", kind: "pet", no: 2, title: "まじょのクロ", pet: "kuro",
      start: "ペットを迎えたとき",
      steps: [
        { t: "talk", npc: "bird", obj: "ペットの家で案内鳥と話す", lines: [
          { who: "bird", text: "この子はクロ。ハロウィンの配信で、魔女の仮装のあやとと一緒にいた黒猫だよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/pet-kuro.webp", date: "2026年10月25日", place: "北マケドニア・スコピエ",
          title: "ハロウィンの演出、魔女の仮装",
          quote: "「今のは魔女の仮装です」",
          links: [ { label: "配信のこの場面を見る", url: YT("KNgGbR0zdIc", 5550) } ],
        } },
        { t: "unlock", title: "ペットを迎えました", body: "まじょのクロ", icon: "img/pet-kuro.webp" },
      ],
    },
    {
      id: "pet:kuro-bell", kind: "pet", no: 3, title: "すずのクロ", pet: "kuro-bell",
      start: "ペットを迎えたとき",
      steps: [
        { t: "talk", npc: "bird", obj: "ペットの家で案内鳥と話す", lines: [
          { who: "bird", text: "この子もクロ。ハロウィンの貯金箱で、お菓子のバケツのまわりを歩き回っていたんだ" },
          { who: "bird", text: "応援が集まるほど、バケツからお菓子があふれていったんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/pet-kuro-bell.webp", date: "2026年10月24日", place: "北マケドニア・スコピエ → マトカ渓谷",
          title: "お菓子があふれるハロウィンの貯金箱",
          quote: "「猫ちゃんちょろちょろして可愛いでしょ」",
          links: [ { label: "配信のこの場面を見る", url: YT("eHBAnQF56-E", 930) } ],
        } },
        { t: "unlock", title: "ペットを迎えました", body: "すずのクロ", icon: "img/pet-kuro-bell.webp" },
      ],
    },
    {
      id: "pet:pipo-xmas", kind: "pet", no: 4, title: "サンタのピポ", pet: "pipo-xmas",
      start: "ペットを迎えたとき",
      steps: [
        { t: "talk", npc: "bird", obj: "ペットの家で案内鳥と話す", lines: [
          { who: "bird", text: "サンタの姿のピポだ。12月の貯金箱から来たんだよ" },
          { who: "bird", text: "あやとはブカレストで、できたばかりの貯金箱を見せてくれたんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/pet-pipo-xmas.webp", date: "2026年12月2日", place: "ルーマニア・ブカレスト",
          title: "12月の貯金箱",
          quote: "「12月貯金箱作りました。可愛いでしょ」",
          links: [ { label: "配信のこの場面を見る", url: YT("sM7InNg3vA0", 570) } ],
        } },
        { t: "unlock", title: "ペットを迎えました", body: "サンタのピポ", icon: "img/pet-pipo-xmas.webp" },
      ],
    },
    {
      id: "pet:fortress-dog", kind: "pet", no: 5, title: "城塞の野良犬", pet: null, proposed: true,
      start: "ペットを迎えたとき",
      note: "表4-2 の例（2026-10-18・TDArug_te90 2:58:00）。本番のペットの表（PETS）に無いため、足すかは中身の表の担当が決める（表4-5 の注）",
      steps: [
        { t: "talk", npc: "bird", obj: "ペットの家で案内鳥と話す", lines: [
          { who: "bird", text: "スコピエの城塞にいた野良犬だよ。あやとはポチって呼んでいた" },
          { who: "bird", text: "城壁で夕日を待っていたら、ずいぶん近くまで寄ってきたんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/pet-fortress-dog.webp", date: "2026年10月18日", place: "北マケドニア・スコピエ",
          title: "城塞で夕日を待っていたら",
          quote: "「ポチ。さすがに近すぎるよ」",
          links: [ { label: "配信のこの場面を見る", url: YT("TDArug_te90", 10680) } ],
        } },
        { t: "unlock", title: "ペットを迎えました", body: "城塞の野良犬", icon: "img/kuro.webp" },
      ],
    },

    /* ───────── 名所写真家の名所の物語（バルカンの23。VS-19 表4-0・V-F01-1・表4-6） ─────────
       共同クエストで建った名所は布をかぶって立つ。布を外す → 案内鳥と話す → 思い出の場面（その名所を訪ねた回）→ 撮れるようになる。
       名所は site/content/game.ts の PLOTS のうち、建った姿の絵のある予定地（PLOTS_DRAWN の23。並びは PLOTS の順＝見た日の順）。 */
    {
      id: "landmark:white-stairs", kind: "landmark", no: 1, title: "ピラミッドの白い大階段", landmark: "white-stairs",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "white-stairs", obj: "ピラミッドの白い大階段の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ティラナのピラミッドだよ。あやとは白い大階段をてっぺんまで登って、夕日を待ったんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-white-stairs.webp", date: "2026年10月3日", place: "アルバニア・ティラナ",
          title: "てっぺんで夕日を待つ",
          quote: "「なんかこれが今ベストな綺麗さな気もする」",
          links: [
            { label: "配信のこの場面を見る", url: YT("hK0SwIeAxg0", 11820) },
            { label: "旅の記事", url: `${SITE}/travel/albania/tirana/walk` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "ピラミッドの白い大階段", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:river-galleon", kind: "landmark", no: 2, title: "川に浮かぶ木の帆船", landmark: "river-galleon",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "river-galleon", obj: "川に浮かぶ木の帆船の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "スコピエの川には、木の帆船が浮かんでいるんだ。あやとは着いた日に見つけたんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-river-galleon.webp", date: "2026年10月12日", place: "北マケドニア・スコピエ",
          title: "川に浮かぶ木の帆船",
          quote: "「かっこいい船あるやん」",
          links: [
            { label: "配信のこの場面を見る", url: YT("NY9pzYrA-5o", 2910) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "川に浮かぶ木の帆船", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:queue-diner", kind: "landmark", no: 3, title: "行列の食堂", landmark: "queue-diner",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "queue-diner", obj: "行列の食堂の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "スコピエの旧市街の、いつも行列のできる食堂だよ。あやとも並んで入ったんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-queue-diner.webp", date: "2026年10月14日", place: "北マケドニア・スコピエ",
          title: "行列の食堂に並ぶ",
          quote: "「噂のコスモスにやってきました。でもめっちゃ並んでるね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("UQdkUSro9Ck", 3390) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/kosmos` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "行列の食堂", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:statue-bridge", kind: "landmark", no: 4, title: "銅像の橋", landmark: "statue-bridge",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "statue-bridge", obj: "銅像の橋の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "スコピエの川のまわりは、銅像だらけなんだ。橋の欄干にも、ずらりと並んでいるよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-statue-bridge.webp", date: "2026年10月15日", place: "北マケドニア・スコピエ",
          title: "銅像だらけの広場",
          quote: "「今まで見た広場の中でいっちゃん銅像多い」",
          links: [
            { label: "配信のこの場面を見る", url: YT("CKJvprUMOgA", 1320) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/square` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "銅像の橋", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:city-arch", kind: "landmark", no: 5, title: "凱旋門", landmark: "city-arch",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "city-arch", obj: "凱旋門の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "スコピエの広場の、白い石の大きな門だよ。ちょうど紅葉の季節だったんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-city-arch.webp", date: "2026年10月17日", place: "北マケドニア・スコピエ",
          title: "白い石の門と紅葉",
          quote: "「このマジこの広場綺麗やな」",
          links: [
            { label: "配信のこの場面を見る", url: YT("hk39U7ZEKCQ", 4890) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/square` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "凱旋門", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:hill-fortress", kind: "landmark", no: 6, title: "丘の砦", landmark: "hill-fortress",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "hill-fortress", obj: "丘の砦の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "スコピエの丘の上の砦だよ。あやとは城壁をぐるっと一周歩いたんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-hill-fortress.webp", date: "2026年10月18日", place: "北マケドニア・スコピエ",
          title: "城塞の頂上から",
          quote: "「すごい景色だね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("TDArug_te90", 2400) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/kale` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "丘の砦", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:canyon-boathouse", kind: "landmark", no: 7, title: "渓谷の船着き場", landmark: "canyon-boathouse",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "canyon-boathouse", obj: "渓谷の船着き場の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "マトカ渓谷の船着き場だよ。岩山と紅葉に囲まれて、緑の水がたまっているんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-canyon-boathouse.webp", date: "2026年10月24日", place: "北マケドニア・マトカ渓谷",
          title: "ダムの上から見た渓谷",
          quote: "「これがダムになっててやばい」",
          links: [
            { label: "配信のこの場面を見る", url: YT("eHBAnQF56-E", 9210) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/matka` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "渓谷の船着き場", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:terrace-cafe", kind: "landmark", no: 8, title: "並木のテラスカフェ", landmark: "terrace-cafe",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "terrace-cafe", obj: "並木のテラスカフェの布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "スコピエの紅葉の並木道にある、テラスのカフェだよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-terrace-cafe.webp", date: "2026年10月27日", place: "北マケドニア・スコピエ",
          title: "並木道のおしゃれ地区",
          quote: "「おしゃれ地区に着きました」",
          links: [
            { label: "配信のこの場面を見る", url: YT("_XzkJJIvpOE", 2490) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/debar-maalo` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "並木のテラスカフェ", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:honey-fair", kind: "landmark", no: 9, title: "はちみつ祭りの屋台", landmark: "honey-fair",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "honey-fair", obj: "はちみつ祭りの屋台の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "スコピエの広場に、はちみつだけの屋台がずらりと並んだお祭りがあったんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-honey-fair.webp", date: "2026年11月6日", place: "北マケドニア・スコピエ",
          title: "はちみつ祭り",
          quote: "「なんかお祭りやってるよ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("O2rMcC78ADg", 4200) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "はちみつ祭りの屋台", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:spice-market", kind: "landmark", no: 10, title: "スパイスとオリーブの大市場", landmark: "spice-market",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "spice-market", obj: "スパイスとオリーブの大市場の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "スコピエの大きな市場だよ。オリーブとスパイスが山のように積まれていたんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-spice-market.webp", date: "2026年11月7日", place: "北マケドニア・スコピエ",
          title: "土曜の大市場",
          quote: "「マーケットすごいことになってるよ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("XcZ21zrUY3g", 2610) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "スパイスとオリーブの大市場", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:mountain-cookie-stand", kind: "landmark", no: 11, title: "山の中腹のクッキー屋台", landmark: "mountain-cookie-stand",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "mountain-cookie-stand", obj: "山の中腹のクッキー屋台の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ヴォドノ山の中腹にある屋台だよ。あやとは山を登る途中で、ここでひと休みしたんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-mountain-cookie-stand.webp", date: "2026年11月8日", place: "北マケドニア・スコピエ（ヴォドノ山）",
          title: "山の中腹で、ひと休み",
          quote: "「山ん中のちっちゃいコンビニで休憩楽しいね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("qAXRe3qQyvo", 4980) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/vodno` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "山の中腹のクッキー屋台", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:yogurt-shop", kind: "landmark", no: 12, title: "ヨーグルトの店", landmark: "yogurt-shop",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "yogurt-shop", obj: "ヨーグルトの店の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ソフィアのヨーグルトの店だよ。飲むヨーグルトが何種類も並んでいたんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-yogurt-shop.webp", date: "2026年11月13日", place: "ブルガリア・ソフィア",
          title: "飲むヨーグルトの店",
          quote: "「めっちゃいっぱいヨーグルトあるよ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("jnKVIXn4qQs", 5370) },
            { label: "旅の記事", url: `${SITE}/travel/bulgaria/sofia/yogurt` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "ヨーグルトの店", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:xmas-market-theatre", kind: "landmark", no: 13, title: "劇場前のクリスマスマーケット", landmark: "xmas-market-theatre",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "xmas-market-theatre", obj: "劇場前のクリスマスマーケットの布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ソフィアの劇場の前に立った、クリスマスマーケットだよ。あやとがはじめて歩いたマーケットなんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-xmas-market-theatre.webp", date: "2026年11月14日", place: "ブルガリア・ソフィア",
          title: "劇場前のクリスマスマーケット",
          quote: "「多分着きました。クリスマスマーケット」",
          links: [
            { label: "配信のこの場面を見る", url: YT("zDHHuafmP1A", 9390) },
            { label: "旅の記事", url: `${SITE}/travel/bulgaria/sofia/xmas` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "劇場前のクリスマスマーケット", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:mineral-baths", kind: "landmark", no: 14, title: "黄色い湯の館", landmark: "mineral-baths",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "mineral-baths", obj: "黄色い湯の館の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ソフィアの街の下には、温泉がわいているんだ。あやとは、建物の外の蛇口から出るお湯を見つけたんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-mineral-baths.webp", date: "2026年11月16日", place: "ブルガリア・ソフィア",
          title: "街の下にわく温泉",
          quote: "「あったかいよ。めっちゃめっちゃあったかい」",
          links: [
            { label: "配信のこの場面を見る", url: YT("2EKBYEnv850", 1110) },
            { label: "旅の記事", url: `${SITE}/travel/bulgaria/sofia/hotspring` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "黄色い湯の館", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:column-theatre", kind: "landmark", no: 15, title: "柱の劇場", landmark: "column-theatre",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "column-theatre", obj: "柱の劇場の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ソフィアの国立劇場だよ。赤い壁と白い柱が目印なんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-column-theatre.webp", date: "2026年11月17日", place: "ブルガリア・ソフィア",
          title: "赤い壁と白い柱の劇場",
          quote: "「この劇場めっちゃかっこよくね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("aGOz5otlEs8", 870) },
            { label: "旅の記事", url: `${SITE}/travel/bulgaria/sofia` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "柱の劇場", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:xmas-market-big", kind: "landmark", no: 16, title: "スケート場のクリスマスマーケット", landmark: "xmas-market-big",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "xmas-market-big", obj: "スケート場のクリスマスマーケットの布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ソフィアでいちばん大きなクリスマスマーケットだよ。スケート場の向こうに、大きなツリーが立っていたんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-xmas-market-big.webp", date: "2026年11月20日", place: "ブルガリア・ソフィア",
          title: "スケート場越しのツリー",
          quote: "「すごいもんが見えてきてるやんか」",
          links: [
            { label: "配信のこの場面を見る", url: YT("tr_YBmyLGUc", 5070) },
            { label: "旅の記事", url: `${SITE}/travel/bulgaria/sofia/xmas-hotwine` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "スケート場のクリスマスマーケット", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:oldtown-terrace", kind: "landmark", no: 17, title: "旧市街の冬のテラス食堂", landmark: "oldtown-terrace",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "oldtown-terrace", obj: "旧市街の冬のテラス食堂の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ブカレストの旧市街の食堂は、冬でも外で食べられるように、テラス席を囲っているんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-oldtown-terrace.webp", date: "2026年11月23日", place: "ルーマニア・ブカレスト",
          title: "囲いのあるテラス席",
          quote: "「冬でもあの外でご飯食べれる」",
          links: [
            { label: "配信のこの場面を見る", url: YT("43BT1vLo_ZA", 1890) },
            { label: "旅の記事", url: `${SITE}/travel/romania/bucharest` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "旧市街の冬のテラス食堂", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:drip-coffee", kind: "landmark", no: 18, title: "ドリップコーヒーの店", landmark: "drip-coffee",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "drip-coffee", obj: "ドリップコーヒーの店の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ブカレストの小さなドリップコーヒーの店だよ。あやとは風邪の日に、ここであったまったんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-drip-coffee.webp", date: "2026年11月24日", place: "ルーマニア・ブカレスト",
          title: "風邪の日のドリップコーヒー",
          quote: "「いいやんか。いい匂いしてるよ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("vXYYLJy1Uyc", 3840) },
            { label: "旅の記事", url: `${SITE}/travel/romania/bucharest` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "ドリップコーヒーの店", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:light-bookstore", kind: "landmark", no: 19, title: "光の本屋", landmark: "light-bookstore",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "light-bookstore", obj: "光の本屋の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ブカレストの、光があふれる本屋だよ。あやとはここで1時間ほど過ごしたんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-light-bookstore.webp", date: "2026年11月25日", place: "ルーマニア・ブカレスト",
          title: "光の本屋",
          quote: "「あ、これやん。本屋さんあったよ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("YLda-SgcF6k", 2100) },
            { label: "旅の記事", url: `${SITE}/travel/romania/bucharest` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "光の本屋", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:ferris-wheel", kind: "landmark", no: 20, title: "観覧車", landmark: "ferris-wheel",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "ferris-wheel", obj: "観覧車の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "国民の館の前のクリスマスマーケットの観覧車だよ。フレッドと出会った夜に、あやとが乗ったんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-ferris-wheel.webp", date: "2026年11月29日", place: "ルーマニア・ブカレスト",
          title: "観覧車に乗る",
          quote: "「今から登っていきますね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("AaHIlPiYMdI", 8610) },
            { label: "旅の記事", url: `${SITE}/travel/romania/bucharest/nightlife` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "観覧車", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:space-capsule", kind: "landmark", no: 21, title: "宇宙カプセルの博物館", landmark: "space-capsule",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "space-capsule", obj: "宇宙カプセルの博物館の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ブカレストの博物館にある、宇宙船のカプセルだよ。ルーマニアの人も宇宙へ行ったんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-space-capsule.webp", date: "2026年12月1日", place: "ルーマニア・ブカレスト",
          title: "宇宙船のカプセル",
          quote: "「ドラゴンボールの宇宙移動するやつみたいだね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("MozFyJWAoBs", 600) },
            { label: "旅の記事", url: `${SITE}/travel/romania/bucharest` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "宇宙カプセルの博物館", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:sarmale-diner", kind: "landmark", no: 22, title: "サルマーレの食堂", landmark: "sarmale-diner",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "sarmale-diner", obj: "サルマーレの食堂の布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ブカレストの、サルマーレの食堂だよ。チャンネル登録2000人のお祝いに、あやとが食べに来たんだ" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-sarmale-diner.webp", date: "2026年12月4日", place: "ルーマニア・ブカレスト",
          title: "登録2000人のお祝いの店",
          quote: "「これです。ルーマニア料理店」",
          links: [
            { label: "配信のこの場面を見る", url: YT("NecEObN9ZA0", 3390) },
            { label: "旅の記事", url: `${SITE}/travel/romania/bucharest` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "サルマーレの食堂", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "landmark:cobble-street", kind: "landmark", no: 23, title: "石畳の飲み屋通り", landmark: "cobble-street",
      start: "共同クエストで建ち、布を外したとき",
      steps: [
        { t: "unveil", landmark: "cobble-street", obj: "石畳の飲み屋通りの布を外す" },
        { t: "talk", npc: "bird", obj: "案内鳥と話す", lines: [
          { who: "bird", text: "ベオグラードの石畳の坂道だよ。食堂とカフェが並んでいて、クリスマスの飾りもかわいかったんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/landmark-cobble-street.webp", date: "2026年12月7日", place: "セルビア・ベオグラード",
          title: "石畳の坂道",
          quote: "「ちょっと石畳みになってるやん」",
          links: [
            { label: "配信のこの場面を見る", url: YT("L0B8yAUmF04", 1980) },
            { label: "旅の記事", url: `${SITE}/travel/serbia/belgrade` },
          ],
        } },
        { t: "unlock", title: "名所が撮れるようになりました", body: "石畳の飲み屋通り", icon: "img/streams-clock-tower.webp" },
      ],
    },
    {
      id: "dish:byrek", kind: "dish", no: 1, title: "ほうれん草のパイ（ビュレク）", dish: "byrek",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "ティラナに着いた日、あやとはパン屋でほうれん草のパイを買って、公園で食べたんだって" },
          { who: "nextlevel", text: "中身はほうれん草じゃなくて、長ねぎみたいな野菜だったらしいよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-byrek.webp", date: "2026年9月28日", place: "アルバニア・ティラナ",
          title: "公園で食べたほうれん草のパイ",
          quote: "「うまい。見かけ通りの味」",
          links: [
            { label: "配信のこの場面を見る", url: YT("zjHZucyfrq8", 2700) },
            { label: "街の案内「ティラナ」", url: `${SITE}/travel/albania/tirana` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "ほうれん草のパイ（ビュレク）", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:sufllaqe", kind: "dish", no: 2, title: "スフラキ（ピタパンの包み）", dish: "sufllaqe",
      start: "レシピ屋で買う",
      note: "第5話（美食家）で、料理通りのスフラキの店で初めて食べる料理。第5話の思い出の場面（0:35:00）とは別の時刻を取った。第5話を終えたときにこの料理を開くかは決まっていない（表4-7 の注）",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "スフラキは、ケバブにポテトをたっぷり入れて包んだ料理だよ" },
          { who: "nextlevel", text: "あやとは、ビッグマックより上の115点をつけてたね" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-sufllaqe.webp", date: "2026年9月30日", place: "アルバニア・ティラナ",
          title: "肉いっぱいのスフラキ",
          quote: "「うわ、めっちゃ肉いっぱい入ってるわ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("cpOZCgtD4GI", 1680) },
            { label: "旅の記事", url: `${SITE}/travel/albania/tirana/sufllaqe` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "スフラキ（ピタパンの包み）", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:qofte", kind: "dish", no: 3, title: "ミートボールのスープ", dish: "qofte",
      start: "レシピ屋で買う",
      note: "表4-2 の例の場面。第6話の名所写真家の枝で食べる料理と同じ（表4-7 の注）",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "ティラナの大衆食堂ジェルトレで、あやとはミートボールのスープを頼んだんだ" },
          { who: "nextlevel", text: "スウェーデンに行ってから、ミートボールって言葉にあこがれてたんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-qofte.webp", date: "2026年10月7日", place: "アルバニア・ティラナ",
          title: "大衆食堂のミートボールのスープ",
          quote: "「ミートボールっていう言葉にやられてこのスープにしましたね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("3zGkoi8FuwM", 3870) },
            { label: "旅の記事", url: `${SITE}/travel/albania/tirana/gjelltore` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "ミートボールのスープ", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:kebapi", kind: "dish", no: 4, title: "ケバピ（チェバピ）", dish: "kebapi",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "スコピエの食堂コスモスは、行列のできる人気の店なんだ" },
          { who: "nextlevel", text: "あやとはそこで、ケバピ5本と豆の煮込みのセットを頼んだんだよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-kebapi.webp", date: "2026年10月14日", place: "北マケドニア・スコピエ",
          title: "行列の食堂のケバピ",
          quote: "「あのソーセージみたいな感じで肉汁がわって広がる感じ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("UQdkUSro9Ck", 4290) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/kosmos` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "ケバピ（チェバピ）", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:tavche", kind: "dish", no: 5, title: "タヴチェ・グラフチェ", dish: "tavche",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "タヴチェ・グラフチェは、北マケドニアの豆の煮込みだよ" },
          { who: "nextlevel", text: "あやとは昔、豆が苦手だったのに、これはクリーミーで甘いって気に入ったんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-tavche.webp", date: "2026年10月14日", place: "北マケドニア・スコピエ",
          title: "豆の良さが分かった日",
          quote: "「これ当たり。すごい当たり」",
          links: [
            { label: "配信のこの場面を見る", url: YT("UQdkUSro9Ck", 4470) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/kosmos` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "タヴチェ・グラフチェ", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:doner", kind: "dish", no: 6, title: "ドネル・ケバブ", dish: "doner",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "スコピエの旧市街で、あやとはチキンのドネルを買って、城塞で夕日を待ちながら食べたんだ" },
          { who: "nextlevel", text: "スパイシーかって聞かれて、イエスって答えたら、激辛になったんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-doner.webp", date: "2026年10月18日", place: "北マケドニア・スコピエ",
          title: "うっかり激辛のドネル",
          quote: "「激辛。でもめっちゃうまい」",
          links: [
            { label: "配信のこの場面を見る", url: YT("TDArug_te90", 10260) },
            { label: "街の案内「スコピエ」", url: `${SITE}/travel/north-macedonia/skopje` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "ドネル・ケバブ", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:bakery", kind: "dish", no: 7, title: "パンパンのパン", dish: "bakery",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "宿が急に閉まって引っ越した日、祝日で店が閉まるなか、パン屋のパンパンは開いてたんだ" },
          { who: "nextlevel", text: "前の日に自分で焼いたパンとそっくりな、レーズン入りのパンを見つけたんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-bakery.webp", date: "2026年10月23日", place: "北マケドニア・スコピエ",
          title: "自分で焼いたパンとくらべて",
          quote: "「ちょっとばかし負けてるかもしれん。少しね」",
          links: [
            { label: "配信のこの場面を見る", url: YT("vZ2O8pabk1g", 10740) },
            { label: "旅の記事", url: `${SITE}/travel/north-macedonia/skopje/panpan` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "パンパンのパン", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:leca-chorba", kind: "dish", no: 8, title: "レンズ豆のスープ（チョルバ）", dish: "leca-chorba",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "スコピエの旧市街の裏通りに、口コミがほとんど星5の食堂があったんだ" },
          { who: "nextlevel", text: "あやとはそこで、300円のレンズ豆のスープを食べたんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-leca-chorba.webp", date: "2026年11月5日", place: "北マケドニア・スコピエ",
          title: "星5ばかりの隠れた食堂",
          quote: "「あ、こんな味なんや。なるほどね。僕が作ったやつと全然違うわ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("rrGvgfbFNIc", 3330) },
            { label: "街の案内「スコピエ」", url: `${SITE}/travel/north-macedonia/skopje` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "レンズ豆のスープ（チョルバ）", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:banitsa", kind: "dish", no: 9, title: "バニツァ", dish: "banitsa",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "バニツァは、ブルガリアのチーズのパイだよ" },
          { who: "nextlevel", text: "あやとはソフィアのパン屋フレバーで、卵とチーズのバニツァを選んだんだ。638円で、物価の高さに驚いてた" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-banitsa.webp", date: "2026年11月15日", place: "ブルガリア・ソフィア",
          title: "パン屋のバニツァ",
          quote: "「ゴロゴロチーズが美味しいです。びっくり」",
          links: [
            { label: "配信のこの場面を見る", url: YT("hJ6vFAGX3rI", 2550) },
            { label: "旅の記事", url: `${SITE}/travel/bulgaria/sofia/banitsa` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "バニツァ", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:musaka", kind: "dish", no: 10, title: "ムサカ", dish: "musaka",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "ソフィアの女性市場の食堂は、料理を100gずつ量って売ってくれるんだ" },
          { who: "nextlevel", text: "あやとはそこで、念願のムサカにありつけたんだって。肉じゃがのオムレツみたいだったらしいよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-musaka.webp", date: "2026年11月17日", place: "ブルガリア・ソフィア",
          title: "念願のムサカ",
          quote: "「多分これ作れるよ。これ多分ね、家でも作れると思う」",
          links: [
            { label: "配信のこの場面を見る", url: YT("aGOz5otlEs8", 6570) },
            { label: "街の案内「ソフィア」", url: `${SITE}/travel/bulgaria/sofia` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "ムサカ", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:mekitsa", kind: "dish", no: 11, title: "メキツァ（揚げパン）", dish: "mekitsa",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "メキツァは、ブルガリアの揚げパンだよ" },
          { who: "nextlevel", text: "あやとは蜂蜜とナッツをかけてもらって、コーヒーと一緒に食べたんだ。給食の揚げパンを思い出したんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-mekitsa.webp", date: "2026年11月19日", place: "ブルガリア・ソフィア",
          title: "給食の揚げパンの味",
          quote: "「日本の揚げパンってよく似てるわ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("KjB_aBsTIf0", 2730) },
            { label: "旅の記事", url: `${SITE}/travel/bulgaria/sofia/mekitsa` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "メキツァ（揚げパン）", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:sarmale", kind: "dish", no: 12, title: "サルマーレ", dish: "sarmale",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "チャンネル登録2000人のお祝いに、あやとはブカレストでサルマーレを食べたんだ。フレッドも一緒だったんだって" },
          { who: "nextlevel", text: "サルマーレは、キャベツの漬け物でお肉を巻いた、ロールキャベツみたいな料理だよ" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-sarmale.webp", date: "2026年12月4日", place: "ルーマニア・ブカレスト",
          title: "2000人のお祝いのサルマーレ",
          quote: "「ロールキャベツをもうちょっと獣っぽくした感じの味かもしれん」",
          links: [
            { label: "配信のこの場面を見る", url: YT("NecEObN9ZA0", 4560) },
            { label: "旅の記事", url: `${SITE}/travel/romania/bucharest/sarmale` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "サルマーレ", icon: "img/sarmale-diner-built.webp" },
      ],
    },
    {
      id: "dish:papanasi", kind: "dish", no: 13, title: "パパナシ（揚げドーナツ）", dish: "papanasi",
      start: "レシピ屋で買う",
      steps: [
        { t: "talk", npc: "nextlevel", obj: "宿の前のネクストレベルニキと話す", lines: [
          { who: "nextlevel", text: "ルーマニアの最後の日、あやとは雪のブカレストを歩いて、パパナシを食べに行ったんだ" },
          { who: "nextlevel", text: "揚げたドーナツに、ヨーグルトとジャムをかけて食べるんだって" },
        ] },
        { t: "memory", card: {
          photo: "mem/dish-papanasi.webp", date: "2026年12月5日", place: "ルーマニア・ブカレスト",
          title: "ルーマニアの最後の日のパパナシ",
          quote: "「普段やってこなかった組み合わせで、あの、美味しいですね。うわ、うまいわ」",
          links: [
            { label: "配信のこの場面を見る", url: YT("1wQXy-RaWN4", 3480) },
            { label: "旅の記事", url: `${SITE}/travel/romania/bucharest/papanasi` },
          ],
        } },
        { t: "unlock", title: "飲食店街に出るようになりました", body: "パパナシ（揚げドーナツ）", icon: "img/sarmale-diner-built.webp" },
      ],
    },
  ],
};
