/**
 * 企画の面（`/legends/india-street-food`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/legends/india-street-food/book.json`（材料担当）。直すならそちらを直して、
 * `python3 python/legend_book_bake.py india-street-food` で焼き直す。節の名前と★の言葉は企画書（#1404 本文5章）の字で、焼く道具が持つ。
 */
import type { LegendBook } from "./types";

export const INDIA_STREET_FOOD: LegendBook = /* 焼いた中身 */
{
 "slug": "india-street-food",
 "updated": "2026-11-29",
 "meta": {
  "title": "インド屋台飯100食、食べるまで出られません【インド・スリランカ2027】",
  "description": "2027年1月15日ごろムンバイから入り、インドとスリランカで100食を食べ終わるまで出られない旅の企画。ビリヤニやチャイが街でどう変わるかを毎晩の配信で食べ比べる。食べるべき100品の値段と店も載せた。",
  "h1": "インド屋台飯100食、食べるまで出られません",
  "sub": "100食目はどこで食べる？",
  "start": "2027-01-15",
  "from": "ムンバイ"
 },
 "start": "2027年1月15日ごろ ムンバイから",
 "goal": {
  "n": 100,
  "unit": "食"
 },
 "sections": {
  "rules": "決まり",
  "stamps": "食べた100食",
  "words": "インド料理の基本用語",
  "regions": "地域ごとの料理の違い",
  "compare": "街ごとの食べ比べ",
  "dishes": "食べるべき100品",
  "route": "回りかた（検討中）",
  "sights": "見ておきたい5か所",
  "tips": "屋台でお腹を壊さないコツ",
  "faq": "よくある質問"
 },
 "stars": [
  "",
  "必食",
  "行けたら",
  "余裕があれば"
 ],
 "regionLabels": {
  "staple": "主食",
  "oil": "油",
  "dishes": "よく食べるもの"
 },
 "rules": [
  "2027年1月15日ごろムンバイから入る",
  "屋台でも食堂でも1回の食事を1食と数える",
  "ターリーやミールスの定食もまとめて1食",
  "100食目を食べるまでインドとスリランカから出ない",
  "ガイドの100品は全部食べなくてよい"
 ],
 "empty": "旅が始まったら、食べた順にここへ足していきます。",
 "notes": "インドでこれやって",
 "words": [
  {
   "id": "dal",
   "name": "ダル",
   "lead": "ご飯にもロティにも付く挽き割り豆の煮もの",
   "body": "ダルは挽き割りの豆と、それを煮た汁の両方を指す。主な豆はキマメ（トゥール）、赤レンズ豆（マスール）、黒いウラド豆、緑豆（ムング）、ひよこ豆（チャナ）。インドは世界でいちばん豆を作る国で、南インドではパルップと呼ぶ。",
   "src": [
    {
     "name": "Wikipedia「Dal」",
     "url": "https://en.wikipedia.org/wiki/Dal"
    },
    {
     "name": "Wikipedia「Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Indian_cuisine"
    }
   ],
   "match": [
    "ダル"
   ],
   "dish": "dal-makhani-kesar"
  },
  {
   "id": "biryani",
   "name": "ビリヤニ",
   "lead": "漬けた肉と長い米を重ねて鍋ごと蒸す",
   "body": "ヨーグルトに漬けた肉と香辛料、長粒米を鍋に重ねて蒸す炊き込みご飯。ムガルの宮廷の台所で生まれたと考えられているが、南インドにもっと前からあったという説もある。生の肉から蒸すカッチーと、火を通してから重ねるパッキーの2つの作りかたがある。インドの宅配でいちばん頼まれる料理。",
   "src": [
    {
     "name": "Wikipedia「Biryani」",
     "url": "https://en.wikipedia.org/wiki/Biryani"
    }
   ],
   "match": [
    "ビリヤニ"
   ],
   "dish": "hyderabadi-biryani"
  },
  {
   "id": "mutton",
   "name": "マトン",
   "lead": "インドではたいていヤギの肉",
   "body": "英語のマトンは成長した羊の肉のことだが、南アジアではマトンといえばヤギの肉を指すことが多い。マトンのカレーもビリヤニもケバブも、たいていヤギ。ヒンドゥー教徒の多くは牛を、ムスリムは豚を食べないので、インドの肉の主役は鶏とヤギになる。",
   "src": [
    {
     "name": "Wikipedia「Lamb and mutton」",
     "url": "https://en.wikipedia.org/wiki/Lamb_and_mutton"
    },
    {
     "name": "Wikipedia「Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Indian_cuisine"
    }
   ],
   "match": [
    "マトン"
   ]
  },
  {
   "id": "masala",
   "name": "マサラ",
   "lead": "香辛料を混ぜ合わせたもののこと",
   "body": "マサラは香辛料を混ぜたもの。料理の名前に付くと、香辛料で味を付けたという意味になる。マサラ・チャイは香辛料入りのチャイ、マサラ・ドーサはじゃがいもの香辛料炒めを包んだドーサ。北のガラムマサラや屋台のチャート・マサラのように、混ぜかたに名前の付いたものも多い。",
   "src": [
    {
     "name": "Wikipedia「Masala chai」",
     "url": "https://en.wikipedia.org/wiki/Masala_chai"
    },
    {
     "name": "Wikipedia「Udupi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Udupi_cuisine"
    },
    {
     "name": "Wikipedia「Garam masala」",
     "url": "https://en.wikipedia.org/wiki/Garam_masala"
    },
    {
     "name": "Wikipedia「Chaat」",
     "url": "https://en.wikipedia.org/wiki/Chaat"
    }
   ],
   "match": [
    "マサラ"
   ]
  },
  {
   "id": "thali",
   "name": "ターリー",
   "lead": "丸い盆の縁に小鉢を並べる定食",
   "body": "ターリーは皿や盆のこと。丸い盆の縁にカトーリーという小鉢を並べた定食もこう呼ぶ。中身は地方で違い、グジャラートのターリーは甘いものまで一度に並ぶ。南インドで同じように米を中心にした定食はミールスと呼ぶ。",
   "src": [
    {
     "name": "Wikipedia「Thali」",
     "url": "https://en.wikipedia.org/wiki/Thali"
    },
    {
     "name": "Wikipedia「Gujarati cuisine」",
     "url": "https://en.wikipedia.org/wiki/Gujarati_cuisine"
    },
    {
     "name": "Wikipedia「South Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/South_Indian_cuisine"
    }
   ],
   "match": [
    "ターリー"
   ],
   "dish": "gujarati-thali"
  },
  {
   "id": "roti-naan",
   "name": "ロティとナン",
   "lead": "北インドの毎日のパンはナンではなくロティ",
   "body": "ロティは丸い平焼きパンの総称で、北インドの昼ごはんの主役。代表のチャパティは全粒粉を発酵させずに鉄板で焼く。ナンは発酵させた生地を窯（タンドール）で焼くふわふわのパンで、日本のインド料理店では主役だが、北インドの毎日の主食はロティのほう。",
   "src": [
    {
     "name": "Wikipedia「Roti」",
     "url": "https://en.wikipedia.org/wiki/Roti"
    },
    {
     "name": "Wikipedia「Chapati」",
     "url": "https://en.wikipedia.org/wiki/Chapati"
    },
    {
     "name": "Wikipedia「Naan」",
     "url": "https://en.wikipedia.org/wiki/Naan"
    },
    {
     "name": "Wikipedia「Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Indian_cuisine"
    }
   ],
   "match": [
    "ロティ",
    "ナン"
   ]
  },
  {
   "id": "dosa",
   "name": "ドーサ",
   "lead": "米と豆の発酵生地を薄く焼く大きなクレープ",
   "body": "米とウラド豆を挽いて発酵させた生地を、鉄板で薄くパリッと焼く。じゃがいもの香辛料炒めを包むとマサラ・ドーサ。チャツネとサンバルを付けて食べる。発祥はウドゥピという説とチェンナイという説がある。",
   "src": [
    {
     "name": "Wikipedia「Dosa (food)」",
     "url": "https://en.wikipedia.org/wiki/Dosa_(food)"
    },
    {
     "name": "Wikipedia「Udupi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Udupi_cuisine"
    },
    {
     "name": "Wikipedia「Tamil cuisine」",
     "url": "https://en.wikipedia.org/wiki/Tamil_cuisine"
    }
   ],
   "match": [
    "ドーサ"
   ],
   "dish": "benne-masala-dosa"
  },
  {
   "id": "sambar",
   "name": "サンバル",
   "lead": "朝はイドリに昼はご飯にかける豆の汁",
   "body": "キマメ（トゥール豆）とタマリンドの汁で野菜を煮た、南インドの毎日の汁もの。朝はイドリやドーサに付け、昼はご飯にかける。",
   "src": [
    {
     "name": "Wikipedia「Sambar (dish)」",
     "url": "https://en.wikipedia.org/wiki/Sambar_(dish)"
    },
    {
     "name": "Wikipedia「Tamil cuisine」",
     "url": "https://en.wikipedia.org/wiki/Tamil_cuisine"
    }
   ],
   "match": [
    "サンバル"
   ]
  },
  {
   "id": "paneer",
   "name": "パニール",
   "lead": "牛乳をレモン汁で固めた熟成させないチーズ",
   "body": "牛乳か水牛の乳を、レモン汁などの酸で固めた熟成させないチーズ。北インドの菜食の料理によく入る（ほうれん草のパーラク・パニールなど）。東インドでは同じように固めたチェナから、ロショゴッラやションデシュを作る。",
   "src": [
    {
     "name": "Wikipedia「Paneer」",
     "url": "https://en.wikipedia.org/wiki/Paneer"
    },
    {
     "name": "Wikipedia「Punjabi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Punjabi_cuisine"
    },
    {
     "name": "Wikipedia「Bengali cuisine」",
     "url": "https://en.wikipedia.org/wiki/Bengali_cuisine"
    }
   ],
   "match": [
    "パニール"
   ]
  },
  {
   "id": "ghee",
   "name": "ギー",
   "lead": "バターを煮て澄ませた焦げにくい油",
   "body": "牛か水牛のバターを煮て、水分と乳の固まりを取り除いた油。ナッツのような香りで焦げにくい。料理にも宗教の儀式にも使い、北インドの宮廷の料理でたっぷり使う。",
   "src": [
    {
     "name": "Wikipedia「Ghee」",
     "url": "https://en.wikipedia.org/wiki/Ghee"
    },
    {
     "name": "Wikipedia「Rajasthani cuisine」",
     "url": "https://en.wikipedia.org/wiki/Rajasthani_cuisine"
    }
   ],
   "match": [
    "ギー"
   ]
  },
  {
   "id": "chai",
   "name": "チャイ",
   "lead": "紅茶を牛乳で煮出して砂糖で甘くする",
   "body": "紅茶の葉を牛乳と水で煮出し、砂糖で甘くする。カルダモン、生姜、シナモンなどを入れるとマサラ・チャイ。道ばたの茶売り（チャイワーラー）は夜通し開けていることも多い。南インドではコーヒー、スリランカでは香辛料を入れない紅茶がよく飲まれる。",
   "src": [
    {
     "name": "Wikipedia「Masala chai」",
     "url": "https://en.wikipedia.org/wiki/Masala_chai"
    },
    {
     "name": "Wikipedia「Tamil cuisine」",
     "url": "https://en.wikipedia.org/wiki/Tamil_cuisine"
    },
    {
     "name": "hungrylankan.com",
     "url": "https://www.hungrylankan.com/recipes/sri-lankan-milk-tea/"
    }
   ],
   "match": [
    "チャイ"
   ],
   "dish": "bhaar-chai"
  },
  {
   "id": "lassi",
   "name": "ラッシー",
   "lead": "ヨーグルトで作るとろりとした飲みもの",
   "body": "ヨーグルトを混ぜて作る、とろりとした飲みもの。乳製品の多いパンジャーブの名物で、アムリトサルでは大きなコップに白いバターの塊をのせて出す。マンゴーを混ぜたマンゴー・ラッシーもある。",
   "src": [
    {
     "name": "Wikipedia「Lassi」",
     "url": "https://en.wikipedia.org/wiki/Lassi"
    },
    {
     "name": "Wikipedia「Punjabi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Punjabi_cuisine"
    },
    {
     "name": "timeout.com",
     "url": "https://www.timeout.com/india/restaurants/amritsar-food-guide"
    }
   ],
   "match": [
    "ラッシー"
   ],
   "dish": "lassi-amritsar"
  },
  {
   "id": "pav",
   "name": "パオ",
   "lead": "ポルトガル人が伝えた柔らかい小さなパン",
   "body": "パオはムンバイの屋台で揚げものや煮込みを挟む、柔らかい小さなパン。16世紀にゴアへ来たポルトガル人が伝えたとされ、名前はポルトガル語のパン（pão）から来ている。いくつかがくっついた形で焼き、ちぎって使う。",
   "src": [
    {
     "name": "Wikipedia「Pav」",
     "url": "https://en.wikipedia.org/wiki/Pav"
    }
   ],
   "match": [
    "パオ"
   ]
  },
  {
   "id": "chutney",
   "name": "チャツネ",
   "lead": "料理の横に添える緑や茶色のたれ",
   "body": "チャツネは香草・果物・豆・ココナッツなどをすりつぶしたり煮詰めたりした添えもの。屋台ではミントとコリアンダーの緑のチャツネと、タマリンドの甘酸っぱい茶色のチャツネが多い。南インドのドーサやイドリには、ココナッツのチャツネが付く。",
   "src": [
    {
     "name": "Wikipedia「Chutney」",
     "url": "https://en.wikipedia.org/wiki/Chutney"
    }
   ],
   "match": [
    "チャツネ"
   ]
  },
  {
   "id": "tamarind",
   "name": "タマリンド",
   "lead": "甘酸っぱい果肉を汁やたれに使う豆の実",
   "body": "タマリンドはマメ科の木の実で、さやの中の茶色い果肉が甘酸っぱい。インドでは果肉を水に溶いて、サンバルやラッサムの酸味、パニプリの水、茶色いチャツネに使う。",
   "src": [
    {
     "name": "Wikipedia「Tamarind」",
     "url": "https://en.wikipedia.org/wiki/Tamarind"
    }
   ],
   "match": [
    "タマリンド"
   ]
  },
  {
   "id": "paratha",
   "name": "パラータとパロッタ",
   "lead": "油を塗って重ねて焼く平たいパン",
   "body": "パラータは全粒粉の生地に油やギーを塗って折りたたみ、鉄板で焼く北インドのパン。じゃがいもなどを詰めることもある。パロッタはケーララとタミル・ナードゥで食べるパンで、精製した小麦粉の生地を薄くのばして渦に巻き、層にして焼く。",
   "src": [
    {
     "name": "Wikipedia「Paratha」",
     "url": "https://en.wikipedia.org/wiki/Paratha"
    },
    {
     "name": "Wikipedia「Parotta」",
     "url": "https://en.wikipedia.org/wiki/Parotta"
    }
   ],
   "match": [
    "パラータ",
    "パロッタ"
   ],
   "dish": "paratha-old-delhi"
  },
  {
   "id": "idli",
   "name": "イドリ",
   "lead": "米と豆の発酵生地を型で蒸した白い円盤",
   "body": "イドリは米と黒いウラド豆を水に漬けてすりつぶし、一晩おいて発酵させた生地を、丸いくぼみの型で蒸したもの。南インドの朝ごはんで、サンバルやココナッツのチャツネを付けて食べる。",
   "src": [
    {
     "name": "Wikipedia「Idli」",
     "url": "https://en.wikipedia.org/wiki/Idli"
    }
   ],
   "match": [
    "イドリ"
   ],
   "dish": "murugan-idli"
  },
  {
   "id": "tandoor",
   "name": "タンドール",
   "lead": "炭火で熱する粘土の筒の形の窯",
   "body": "タンドールは粘土で作った筒の形の窯で、底で炭や薪を燃やす。ナンやクルチャは生地を内側の壁に貼り付けて焼き、肉は串に刺して中に吊るして焼く。パンジャーブで使われてきた窯で、1947年の分離のあとデリーに広まった。",
   "src": [
    {
     "name": "Wikipedia「Tandoor」",
     "url": "https://en.wikipedia.org/wiki/Tandoor"
    }
   ],
   "match": [
    "タンドール"
   ]
  },
  {
   "id": "basmati",
   "name": "バスマティ",
   "lead": "炊くと粒が長くのびる香りのよい米",
   "body": "バスマティはインドとパキスタンで作る細長い米。炊くと粒がさらに長くのび、くっつかずにぱらりとする。北インドのビリヤニやプラオに使う。南インドには小粒の米で炊くビリヤニもある。",
   "src": [
    {
     "name": "Wikipedia「Basmati」",
     "url": "https://en.wikipedia.org/wiki/Basmati"
    }
   ],
   "match": [
    "バスマティ"
   ]
  },
  {
   "id": "curry-leaf",
   "name": "カレーリーフ",
   "lead": "南インドの料理に入る香りの強い木の葉",
   "body": "カレーリーフはミカン科の木（オオバゲッキツ）の葉。油で熱して香りを出し、南インドとスリランカのサンバル、ラッサム、ココナッツの料理に入れる。カレー粉とは別のもの。",
   "src": [
    {
     "name": "Wikipedia「Curry tree」",
     "url": "https://en.wikipedia.org/wiki/Curry_tree"
    }
   ],
   "match": [
    "カレーリーフ"
   ]
  },
  {
   "id": "sev",
   "name": "セヴ",
   "lead": "ひよこ豆の粉で作る細くてカリカリの揚げ麺",
   "body": "セヴはひよこ豆の粉の生地を、穴の空いた型から油に押し出して揚げた細い麺。カリカリしていて、ベルプリやチャートの上に山盛りにかける。",
   "src": [
    {
     "name": "Wikipedia「Sev (food)」",
     "url": "https://en.wikipedia.org/wiki/Sev_(food)"
    }
   ],
   "match": [
    "セヴ"
   ]
  },
  {
   "id": "rasam",
   "name": "ラッサム",
   "lead": "タマリンドと胡椒で煮た酸っぱくて辛い汁",
   "body": "ラッサムはタマリンドの汁にトマト・黒胡椒・クミンなどを入れて煮た、さらりとした汁。南インドではご飯にかけて食べ、ミールスやサディヤではサンバルの次に出る。",
   "src": [
    {
     "name": "Wikipedia「Rasam」",
     "url": "https://en.wikipedia.org/wiki/Rasam"
    }
   ],
   "match": [
    "ラッサム"
   ]
  }
 ],
 "regions": [
  {
   "id": "north",
   "name": "北インド",
   "staple": "小麦（ナン・ロティ。タンドールという窯で焼く）",
   "oil": "ギー（バターを煮詰めた油）",
   "dishes": [
    "butter-chicken-moti-mahal",
    "dal-makhani-kesar",
    "lucknow-biryani",
    "chole-bhature",
    "galouti-kebab",
    "dal-baati-churma"
   ],
   "body": "パンジャーブ、デリー、ラクナウ、ラージャスターンの料理。タンドールの窯はパンジャーブの道具で、1947年の分離のあとデリーに広まった。ラクナウは鍋に封をして弱火で蒸すダムの料理で知られる。ラージャスターンはインドでいちばん菜食の人が多い州（74.9%）。",
   "src": [
    {
     "name": "Wikipedia「Punjabi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Punjabi_cuisine"
    },
    {
     "name": "Wikipedia「Awadhi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Awadhi_cuisine"
    },
    {
     "name": "Wikipedia「Rajasthani cuisine」",
     "url": "https://en.wikipedia.org/wiki/Rajasthani_cuisine"
    }
   ]
  },
  {
   "id": "west",
   "name": "西インド",
   "staple": "小麦のチャパティ。ムンバイは丸いパンのパオ",
   "oil": "落花生油。ゴアはココナッツ油",
   "dishes": [
    "vada-pav",
    "pav-bhaji",
    "misal-pav",
    "goan-fish-thali",
    "pork-vindaloo"
   ],
   "body": "ムンバイの屋台は揚げものとパオが中心。パオはポルトガルが持ち込んだパンで、ゴアから広まった。グジャラートは菜食の人が多く、ダルにも砂糖を入れる。ゴアのカトリックの料理はヤシの酢で酸っぱくし、豚も使う。",
   "src": [
    {
     "name": "Wikipedia「Maharashtrian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Maharashtrian_cuisine"
    },
    {
     "name": "Wikipedia「Goan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Goan_cuisine"
    },
    {
     "name": "Wikipedia「Gujarati cuisine」",
     "url": "https://en.wikipedia.org/wiki/Gujarati_cuisine"
    },
    {
     "name": "Wikipedia「Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Indian_cuisine"
    }
   ]
  },
  {
   "id": "east",
   "name": "東インド",
   "staple": "米",
   "oil": "からし油（マスタードオイル）",
   "dishes": [
    "kathi-roll",
    "puchka",
    "shorshe-maach",
    "pice-hotel-thali",
    "rosogolla",
    "kolkata-biryani"
   ],
   "body": "コルカタの料理は米と川魚とからし。からしは油にも、種のままにも、辛いペーストにも使う。牛乳を固めたチェナの甘いものが多い。2014年の政府の調査では、西ベンガルの98.55%が肉か魚を食べる。",
   "src": [
    {
     "name": "Wikipedia「Bengali cuisine」",
     "url": "https://en.wikipedia.org/wiki/Bengali_cuisine"
    },
    {
     "name": "Wikipedia「Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Indian_cuisine"
    },
    {
     "name": "millenniumpost.in",
     "url": "https://www.millenniumpost.in/kolkata/over-95-bengal-residents-steer-clear-of-veg-food-survey-299739"
    }
   ]
  },
  {
   "id": "south",
   "name": "南インド",
   "staple": "米。朝はドーサ・イドリ",
   "oil": "ココナッツ油",
   "dishes": [
    "banana-leaf-meals",
    "benne-masala-dosa",
    "hyderabadi-biryani",
    "appam-stew",
    "murugan-idli"
   ],
   "body": "米を炊くだけでなく、発酵させて蒸したり焼いたりする（イドリ・ドーサ）。ココナッツとカレーリーフ、タマリンドの酸味をよく使う。寺の菜食の料理がある一方で、タミル・ナードゥの97.65%、ケーララの97%が肉か魚を食べる（2014年の政府の調査）。ハイデラバードはビリヤニで知られる街。",
   "src": [
    {
     "name": "Wikipedia「South Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/South_Indian_cuisine"
    },
    {
     "name": "Wikipedia「Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Indian_cuisine"
    },
    {
     "name": "Wikipedia「Hyderabadi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Hyderabadi_cuisine"
    },
    {
     "name": "thenewsminute.com",
     "url": "https://www.thenewsminute.com/news/food-thought-south-indians-love-their-meat-over-veggies-44751"
    }
   ]
  },
  {
   "id": "srilanka",
   "name": "スリランカ",
   "staple": "米",
   "oil": "ココナッツ油",
   "dishes": [
    "rice-and-curry",
    "kottu-roti",
    "egg-hopper",
    "string-hoppers",
    "lamprais"
   ],
   "body": "ご飯に魚か肉のカレーと、野菜や豆の小さなカレーを何品も添えるライス・アンド・カリーが中心。カレー粉を焙煎し、鰹節に似た干し魚（モルディブフィッシュ）でうま味を出すところが南インドと違う。オランダ系とマレー系の料理も残る。",
   "src": [
    {
     "name": "Wikipedia「Sri Lankan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Sri_Lankan_cuisine"
    },
    {
     "name": "sbs.com.au",
     "url": "https://www.sbs.com.au/food/recipe/sinhalese-curry-powder-thuna-paha/f6qwyafq4"
    },
    {
     "name": "Wikipedia「モルディブフィッシュ」",
     "url": "https://ja.wikipedia.org/wiki/%E3%83%A2%E3%83%AB%E3%83%87%E3%82%A3%E3%83%96%E3%83%95%E3%82%A3%E3%83%83%E3%82%B7%E3%83%A5"
    }
   ]
  }
 ],
 "compare": [
  {
   "id": "biryani",
   "title": "ビリヤニ6都市食べ比べ",
   "what": "ビリヤニは、香辛料に漬けた肉と米を重ねて鍋ごと蒸す米の料理。",
   "lead": "米の粒と蒸しかたが街ごとに違う",
   "items": [
    {
     "dish": "thalassery-biryani",
     "note": "バスマティではなく小粒のカイマ米。鶏が基本"
    },
    {
     "dish": "ambur-biryani",
     "note": "小粒のシーラガ・サンバ米で炊く"
    },
    {
     "dish": "hyderabadi-biryani",
     "note": "生の肉と米を重ねて蒸すカッチー。辛くて香りが強い"
    },
    {
     "dish": "kolkata-biryani",
     "note": "大きなじゃがいもとゆで卵が入る"
    },
    {
     "dish": "lucknow-biryani",
     "note": "米と肉を別に炊いてから重ねるパッキー。辛さは控えめ"
    },
    {
     "dish": "srilanka-biryani",
     "note": "ムスリムの祝いの料理。ローズウォーターの香り"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Biryani」",
     "url": "https://en.wikipedia.org/wiki/Biryani"
    },
    {
     "name": "Wikipedia「Hyderabadi biryani」",
     "url": "https://en.wikipedia.org/wiki/Hyderabadi_biryani"
    },
    {
     "name": "Wikipedia「Awadhi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Awadhi_cuisine"
    },
    {
     "name": "Wikipedia「Kolkata biryani」",
     "url": "https://en.wikipedia.org/wiki/Kolkata_biryani"
    },
    {
     "name": "Wikipedia「Thalassery cuisine」",
     "url": "https://en.wikipedia.org/wiki/Thalassery_cuisine"
    },
    {
     "name": "Wikipedia「Tamil cuisine」",
     "url": "https://en.wikipedia.org/wiki/Tamil_cuisine"
    },
    {
     "name": "sailanmuslim.com",
     "url": "https://sailanmuslim.com/?p=8136"
    }
   ]
  },
  {
   "id": "panipuri",
   "title": "ゴルガッパとプチュカとパニプリ",
   "what": "ゴルガッパ・プチュカ・パニプリは、同じ揚げ玉の土地ごとの呼び名。空洞の玉に穴を開け、具と酸っぱい水を入れて一口で食べる。",
   "lead": "同じ一口でも皮と具と水が街で違う",
   "items": [
    {
     "dish": "pani-puri-mumbai",
     "note": "白えんどう豆の煮込みを詰める。タマリンドとミントの水"
    },
    {
     "dish": "puchka",
     "note": "全粒粉の薄い皮。ゴンドラージ・レモンの香る酸っぱい水"
    },
    {
     "dish": "golgappa",
     "note": "厚くてカリカリの皮。ミントとコリアンダーの緑の水"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Panipuri」",
     "url": "https://en.wikipedia.org/wiki/Panipuri"
    }
   ]
  },
  {
   "id": "winter-foam",
   "title": "冬だけの牛乳の泡のお菓子めぐり",
   "what": "マライヨ・マッカン・マライ・ダウラット・キ・チャートは、冬の夜に牛乳を露に当てて泡立てる同じ菓子の、街ごとの呼び名。",
   "lead": "器と香りとのせるものが街で違う",
   "items": [
    {
     "dish": "malaiyo",
     "note": "バラナシの呼び名。素焼きの器で"
    },
    {
     "dish": "makhan-malai",
     "note": "ラクナウの呼び名。サフランとカルダモン"
    },
    {
     "dish": "daulat-ki-chaat",
     "note": "デリーの呼び名。銀箔をのせて葉の器で"
    }
   ],
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://www.outlooktraveller.com/explore/food-and-drink/the-snack-of-wealth"
    },
    {
     "name": "Wikipedia「Makhan malai」",
     "url": "https://en.wikipedia.org/wiki/Makhan_malai"
    },
    {
     "name": "inkl.com",
     "url": "https://www.inkl.com/news/tis-the-season-for-malaiyo-the-cloud-like-sweet-that-melts-in-the-mouth"
    }
   ]
  },
  {
   "id": "chai-coffee-tea",
   "title": "チャイとコーヒーと紅茶を飲み比べ",
   "what": "チャイは紅茶を牛乳で煮出して砂糖で甘くした飲みもの。タミル・ナードゥではコーヒー、スリランカでは香辛料を入れない紅茶をよく飲む。",
   "lead": "器と淹れかたに街が出る毎日の一杯",
   "items": [
    {
     "dish": "bun-maska-irani-chai",
     "note": "イラニ・カフェの煮詰めた甘いチャイ"
    },
    {
     "dish": "filter-coffee",
     "note": "タミルはコーヒー。タンブラーと受け皿で冷ます"
    },
    {
     "dish": "irani-chai-osmania",
     "note": "チャイにオスマニア・ビスケットを浸す"
    },
    {
     "dish": "bhaar-chai",
     "note": "素焼きのカップで飲んで捨てる"
    },
    {
     "dish": "ceylon-tea",
     "note": "香辛料を入れない紅茶。ミルクティーは粉ミルクで"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Masala chai」",
     "url": "https://en.wikipedia.org/wiki/Masala_chai"
    },
    {
     "name": "Wikipedia「Irani café」",
     "url": "https://en.wikipedia.org/wiki/Irani_caf%C3%A9"
    },
    {
     "name": "Wikipedia「Tamil cuisine」",
     "url": "https://en.wikipedia.org/wiki/Tamil_cuisine"
    },
    {
     "name": "Wikipedia「Kulhar」",
     "url": "https://en.wikipedia.org/wiki/Kulhar"
    },
    {
     "name": "hungrylankan.com",
     "url": "https://www.hungrylankan.com/recipes/sri-lankan-milk-tea/"
    }
   ]
  },
  {
   "id": "appam-hopper",
   "title": "アッパムとホッパーを味わおう",
   "what": "アッパムとホッパーは、米粉とココナッツミルクの発酵生地を丸い鍋で焼く同じ料理の、ケーララとスリランカでの呼び名。",
   "lead": "かけるものとのせるものが違う",
   "items": [
    {
     "dish": "appam-stew",
     "note": "ケーララではアッパム。シチューをかける"
    },
    {
     "dish": "egg-hopper",
     "note": "スリランカではホッパー。卵を落としてルヌ・ミリスで"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Appam」",
     "url": "https://en.wikipedia.org/wiki/Appam"
    },
    {
     "name": "Wikipedia「Sri Lankan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Sri_Lankan_cuisine"
    },
    {
     "name": "keralatourism.org",
     "url": "https://keralatourism.org/photo-gallery/appam-breakfast-dish/2887"
    }
   ]
  }
 ],
 "dishes": [
  {
   "id": "vada-pav",
   "name": "ヴァダパオ",
   "local": {
    "text": "Vada pav / वडा पाव",
    "lang": "en"
   },
   "rank": 1,
   "line": "ムンバイ",
   "body": "香辛料で和えたじゃがいもの団子にひよこ豆の粉の衣を付けて揚げ、柔らかい丸パン（パオ）に挟む。緑のチャツネとにんにくの粉、揚げた青唐辛子を添える。立ったまま数口で食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ダーダル駅の近くの Ashok Vada Pav（Kirti College の前。1966年から。日曜休みとする案内がある）。駅の屋台は1個₹13、Ashok は₹25。"
    },
    {
     "label": "値段",
     "text": "13〜25ルピー（約22〜43円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Vada+pav+%2F+%E0%A4%B5%E0%A4%A1%E0%A4%BE+%E0%A4%AA%E0%A4%BE%E0%A4%B5+%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "hostelworld.com",
     "url": "https://www.hostelworld.com/blog/?p=1328746"
    },
    {
     "name": "Wikipedia「Vada pav」",
     "url": "https://en.wikipedia.org/wiki/Vada_pav"
    }
   ],
   "region": "west",
   "city": "ムンバイ",
   "kind": "屋台",
   "lead": "まずは駅の屋台の揚げたてから",
   "price": "13〜25ルピー（約22〜43円・2026年11月23日の換算）"
  },
  {
   "id": "pav-bhaji",
   "name": "パオバジ",
   "local": {
    "text": "Pav bhaji / पाव भाजी",
    "lang": "en"
   },
   "rank": 1,
   "line": "ムンバイ",
   "body": "じゃがいもとトマトと野菜を、大きな鉄板の上でへらで潰しながら煮詰め、バターをたっぷりのせる。バターで焼いたパオをちぎって浸けて食べる。生の玉ねぎとレモンが付く。",
   "facts": [
    {
     "label": "どこで",
     "text": "タルデオの Sardar Refreshments（50年を超える老舗）、ジュフ・ビーチの Shri Krishna。Sardar は₹140〜200とする2024年5月の案内がある。"
    },
    {
     "label": "値段",
     "text": "140〜200ルピー（約239〜342円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Pav+bhaji+%2F+%E0%A4%AA%E0%A4%BE%E0%A4%B5+%E0%A4%AD%E0%A4%BE%E0%A4%9C%E0%A5%80+%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "livetheworld.com",
     "url": "https://www.livetheworld.com/activities/india/sardar-refreshments-tardeo-mumbai"
    },
    {
     "name": "Wikipedia「Pav bhaji」",
     "url": "https://en.wikipedia.org/wiki/Pav_bhaji"
    }
   ],
   "region": "west",
   "city": "ムンバイ",
   "kind": "食堂",
   "lead": "大きな鉄板の上でへらで潰しながら煮詰める",
   "price": "140〜200ルピー（約239〜342円・2026年11月23日の換算）"
  },
  {
   "id": "misal-pav",
   "name": "ミサル・パオ",
   "local": {
    "text": "Misal pav / मिसळ पाव",
    "lang": "en"
   },
   "rank": 1,
   "line": "ムンバイ",
   "body": "芽を出させた豆（マトキ）のカレーに赤くて辛い汁（タリ）をかけ、揚げ菓子のファルサンと生の玉ねぎをのせる。パオを浸して食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ダーダル西のガドカリ・チョウクの Aaswad（1986年から）。2015年にロンドンの Foodie Hub Awards で、この店のミサルが世界でいちばんおいしい菜食料理に選ばれた。ミサル（Chef Special）は₹98、壺で出すタンドリー・ミサルは₹105。"
    },
    {
     "label": "値段",
     "text": "98〜105ルピー（約168〜180円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Misal+pav+%2F+%E0%A4%AE%E0%A4%BF%E0%A4%B8%E0%A4%B3+%E0%A4%AA%E0%A4%BE%E0%A4%B5+%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "curlytales.com",
     "url": "https://curlytales.com/this-misal-from-mumbai-was-declared-the-worlds-tastiest-vegetarian-dish/amp/"
    },
    {
     "name": "magicpin.in",
     "url": "https://magicpin.in/Mumbai/Nakshatra-Mall/Restaurant/Aaswad/store/594aca"
    },
    {
     "name": "Wikipedia「Misal pav」",
     "url": "https://en.wikipedia.org/wiki/Misal_pav"
    }
   ],
   "region": "west",
   "city": "ムンバイ",
   "kind": "朝ごはん",
   "lead": "2015年にロンドンの料理の賞を取ったダーダルの店",
   "price": "98〜105ルピー（約168〜180円・2026年11月23日の換算）"
  },
  {
   "id": "gujarati-thali",
   "name": "グジャラート・ターリー",
   "local": {
    "text": "Gujarati thali",
    "lang": "en"
   },
   "rank": 1,
   "line": "ムンバイ",
   "body": "銀の大皿の縁に小鉢を並べ、甘めのダル、ヨーグルトの汁（カディ）、野菜のおかず、蒸しパンのドクラ、揚げもの、ロティ、ご飯、甘いものまで一度に出す。グジャラートのダルには砂糖かジャガリーが入る。",
   "facts": [
    {
     "label": "どこで",
     "text": "カルバデヴィのダディシェト・アギャリ通りの Shree Thaker Bhojanalay（1945年から。11:30〜15:30・19:00〜22:30）。2人で約₹1,300とする案内と、1人₹500とする古い案内がある。"
    },
    {
     "label": "値段",
     "text": "500〜650ルピー（約855〜1,112円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Gujarati+thali+%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "oteats.outlooktraveller.com",
     "url": "https://oteats.outlooktraveller.com/features/guides/where-to-find-the-best-gujarati-food-in-mumbai"
    },
    {
     "name": "district.in",
     "url": "https://www.district.in/dining/mumbai/shree-thaker-bhojanalay-kalbadevi"
    },
    {
     "name": "lbb.in",
     "url": "https://lbb.in/mumbai/shree-thaker-bhojanalay-mumbai"
    },
    {
     "name": "Wikipedia「Gujarati cuisine」",
     "url": "https://en.wikipedia.org/wiki/Gujarati_cuisine"
    }
   ],
   "region": "west",
   "city": "ムンバイ",
   "kind": "食堂",
   "lead": "銀の大皿にずらりと並ぶおかわり自由の定食",
   "price": "500〜650ルピー（約855〜1,112円・2026年11月23日の換算）"
  },
  {
   "id": "berry-pulao",
   "name": "ベリー・プラオ",
   "local": {
    "text": "Berry pulao (Britannia & Co.)",
    "lang": "en"
   },
   "rank": 1,
   "line": "ムンバイ",
   "body": "サフランで色を付けた米に、イランから取り寄せる酸っぱいバーベリー、揚げた玉ねぎ、カシューナッツを重ね、下に鶏か羊のカレーを敷く。パールシー（ゾロアスター教徒）の食堂の名物。",
   "facts": [
    {
     "label": "どこで",
     "text": "バラード・エステートの Britannia & Co.（月〜土の11:30〜16:00。日曜休み。現金だけ）。₹550と₹600の皿の写真がある。1人₹500〜800とする案内もある。"
    },
    {
     "label": "値段",
     "text": "550〜600ルピー（約940〜1,026円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Berry+pulao+%28Britannia+%26+Co.%29+%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "migrationology.com",
     "url": "https://migrationology.com/britannia-co-parsi-restaurant-mumbai/"
    },
    {
     "name": "Wikipedia「Parsi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Parsi_cuisine"
    }
   ],
   "region": "west",
   "city": "ムンバイ",
   "kind": "食堂",
   "lead": "イランから取り寄せる酸っぱいベリーをのせる",
   "price": "550〜600ルピー（約940〜1,026円・2026年11月23日の換算）"
  },
  {
   "id": "bhel-puri",
   "name": "ベルプリ",
   "local": {
    "text": "Bhel puri / भेळपुरी",
    "lang": "en"
   },
   "rank": 2,
   "line": "ムンバイ",
   "body": "ポン菓子（ムルムル）に細い揚げ麺のセヴ、刻んだ玉ねぎとトマト、甘いタマリンドと緑のチャツネを和える。湿る前に食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ジュフ・ビーチの Om Sai Sagar Chaat Centre、ギルガウム・チョウパティの屋台。浜の屋台で₹30〜50とする2025年7月の記事と、₹40〜80とする案内がある。"
    },
    {
     "label": "値段",
     "text": "30〜80ルピー（約51〜137円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Bhel+puri+%2F+%E0%A4%AD%E0%A5%87%E0%A4%B3%E0%A4%AA%E0%A5%81%E0%A4%B0%E0%A5%80+%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "migrationology.com",
     "url": "https://migrationology.com/mumbai-street-food"
    },
    {
     "name": "newsbytesapp.com",
     "url": "https://www.newsbytesapp.com/news/lifestyle/must-try-street-snacks-of-mumbai/story"
    },
    {
     "name": "ibis.accor.com",
     "url": "https://ibis.accor.com/en/ibis-magazine/affordable-comfort/mumbai-street-food.html"
    },
    {
     "name": "Wikipedia「Bhelpuri」",
     "url": "https://en.wikipedia.org/wiki/Bhelpuri"
    }
   ],
   "region": "west",
   "city": "ムンバイ",
   "kind": "屋台",
   "lead": "浜の屋台で紙の皿に盛ってもらう",
   "price": "30〜80ルピー（約51〜137円・2026年11月23日の換算）"
  },
  {
   "id": "pani-puri-mumbai",
   "name": "パニプリ",
   "local": {
    "text": "Pani puri / पाणीपुरी",
    "lang": "en"
   },
   "rank": 2,
   "line": "ムンバイ",
   "body": "薄い揚げ玉に指で穴をあけ、白えんどう豆の煮込み（ラグダ）を詰めて、タマリンドとミントの冷たい水を注ぐ。屋台の人が1個ずつ手渡し、受け取ったらすぐ口に入れる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ギルガウム・チョウパティの Badshah Pani Puri。ムンバイは10個で₹50〜70（2025年9月の記事）。"
    },
    {
     "label": "値段",
     "text": "50〜70ルピー（約86〜120円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Pani+puri+%2F+%E0%A4%AA%E0%A4%BE%E0%A4%A3%E0%A5%80%E0%A4%AA%E0%A5%81%E0%A4%B0%E0%A5%80+%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "migrationology.com",
     "url": "https://migrationology.com/mumbai-street-food"
    },
    {
     "name": "thedailyjagran.com",
     "url": "https://www.thedailyjagran.com/trending/from-delhi-golgappa-to-kolkata-puchka-state-wise-prices-in-india-10268413"
    },
    {
     "name": "Wikipedia「Panipuri」",
     "url": "https://en.wikipedia.org/wiki/Panipuri"
    }
   ],
   "region": "west",
   "city": "ムンバイ",
   "kind": "屋台",
   "lead": "10個で50〜70ルピーが相場",
   "price": "50〜70ルピー（約86〜120円・2026年11月23日の換算）"
  },
  {
   "id": "bun-maska-irani-chai",
   "name": "ブンマスカとイラニ・チャイ",
   "local": {
    "text": "Bun maska & Irani chai",
    "lang": "en"
   },
   "rank": 2,
   "line": "ムンバイ",
   "body": "ふわふわの丸パンに厚くバターを挟んだブンマスカを、煮詰めた甘いミルクティーに浸して食べる。イランから来たゾロアスター教徒が開いたイラニ・カフェの朝の定番。",
   "facts": [
    {
     "label": "どこで",
     "text": "マリン・ラインズの Kyani & Co、フォートの Yazdani Restaurant & Bakery（1925年から）。Kyani のチャイは₹15とする案内、Yazdani は2人で約₹100。"
    },
    {
     "label": "値段",
     "text": "15〜50ルピー（約26〜86円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Bun+maska+%26+Irani+chai+%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "thebetterindia.com",
     "url": "https://www.thebetterindia.com/321953/list-of-eight-iconic-irani-cafes-in-mumbai-britannia-kyani-yazdani-ideal-corner/"
    },
    {
     "name": "Wikipedia「Irani café」",
     "url": "https://en.wikipedia.org/wiki/Irani_caf%C3%A9"
    }
   ],
   "region": "west",
   "city": "ムンバイ",
   "kind": "朝ごはん",
   "lead": "1925年から焼き続けるフォートのパン屋",
   "price": "15〜50ルピー（約26〜86円・2026年11月23日の換算）"
  },
  {
   "id": "keema-pav",
   "name": "キーマパオ",
   "local": {
    "text": "Kheema pav / खीमा पाव",
    "lang": "en"
   },
   "rank": 2,
   "line": "ムンバイ",
   "body": "羊のひき肉を玉ねぎと香辛料で炒め煮にしたキーマを、バターで焼いたパオで食べる。目玉焼きをのせる店もある。",
   "facts": [
    {
     "label": "どこで",
     "text": "マリン・ラインズの Kyani & Co（1904年から。ムンバイでいちばん古いイラニ・カフェとされる）、Cafe Military。Kyani は₹75とする記事がある。"
    },
    {
     "label": "値段",
     "text": "75ルピー（約128円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kheema+pav+%2F+%E0%A4%96%E0%A5%80%E0%A4%AE%E0%A4%BE+%E0%A4%AA%E0%A4%BE%E0%A4%B5+%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "curlytales.com",
     "url": "https://curlytales.com/mumbais-oldest-parsi-cafe-kyani-co"
    },
    {
     "name": "Wikipedia「Keema」",
     "url": "https://en.wikipedia.org/wiki/Keema"
    }
   ],
   "region": "west",
   "city": "ムンバイ",
   "kind": "食堂",
   "lead": "大理石のテーブルで食べる1904年創業の店",
   "price": "75ルピー（約128円・2026年11月23日の換算）"
  },
  {
   "id": "goan-fish-thali",
   "name": "フィッシュ・ターリー",
   "local": {
    "text": "Goan fish thali",
    "lang": "en"
   },
   "rank": 1,
   "line": "ゴア",
   "body": "サバ（バングダ）かキングフィッシュに細かいセモリナ（ラヴァ）をまぶして揚げ、ココナッツとコクムの酸っぱい魚カレー、赤い米、コクムのココナッツミルク（ソルカディ）と並べる。海辺の食堂の昼の定食。",
   "facts": [
    {
     "label": "どこで",
     "text": "カラスワダの Tukaram（サバの定食）ほか。昼だけで売り切れが早い。2人で₹550〜1,000（Time Out の各店）。"
    },
    {
     "label": "値段",
     "text": "275〜500ルピー（約470〜855円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Goan+fish+thali+%E3%82%B4%E3%82%A2&hl=ja",
   "src": [
    {
     "name": "timeout.com",
     "url": "https://www.timeout.com/india/goa/best-seafood-thalis-goa"
    },
    {
     "name": "Wikipedia「Goan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Goan_cuisine"
    }
   ],
   "region": "west",
   "city": "ゴア",
   "kind": "食堂",
   "lead": "サバのラヴァ揚げと赤い米の昼ごはん",
   "price": "275〜500ルピー（約470〜855円・2026年11月23日の換算）"
  },
  {
   "id": "pork-vindaloo",
   "name": "ポーク・ヴィンダルー",
   "local": {
    "text": "Pork vindaloo",
    "lang": "en"
   },
   "rank": 2,
   "line": "ゴア",
   "body": "豚肉をヤシの樹液の酢とにんにく、赤唐辛子に漬けてから煮込む。酸っぱくて辛い。ゴアのカトリックの家の料理で、ゴアの元の作りかたは豚しか使わない。英国のカレー店で同じ名前の鶏や羊の辛いカレーは別もの。",
   "facts": [
    {
     "label": "どこで",
     "text": "パナジのパット・プラザの Ritz Classic。2人で₹500〜800（EazyDiner の2つの頁で₹600と₹800、旅行の案内で₹500）。"
    },
    {
     "label": "値段",
     "text": "250〜400ルピー（約428〜684円・2026年11月23日の換算）"
    }
   ],
   "flags": {
    "pork": true
   },
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Pork+vindaloo+%E3%82%B4%E3%82%A2&hl=ja",
   "src": [
    {
     "name": "eazydiner.com",
     "url": "https://www.eazydiner.com/goa/ritz-classic-panaji-north-goa-639922"
    },
    {
     "name": "aliyaleekong.com",
     "url": "https://aliyaleekong.com/blog/ritz-classic"
    },
    {
     "name": "Wikipedia「Goan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Goan_cuisine"
    },
    {
     "name": "Wikipedia「Vindaloo」",
     "url": "https://en.wikipedia.org/wiki/Vindaloo"
    }
   ],
   "region": "west",
   "city": "ゴア",
   "kind": "食堂",
   "lead": "ヤシの酢と赤唐辛子で煮る豚のカレー",
   "price": "250〜400ルピー（約428〜684円・2026年11月23日の換算）"
  },
  {
   "id": "choris-pao",
   "name": "チョリス・パオ",
   "local": {
    "text": "Choris pão",
    "lang": "en"
   },
   "rank": 2,
   "line": "ゴア",
   "body": "酢と香辛料に漬けた豚の腸詰め（チョリス）をほぐして玉ねぎと炒め、ゴアの丸いパンに挟む。ポルトガルが残した腸詰めとパンの組み合わせ。",
   "facts": [
    {
     "label": "どこで",
     "text": "アガシャイムの St Lawrence ベーカリーの近くの屋台（18時から。₹60〜180）、カヴェロシムの教会の前の Ludo's Meals On Wheels（₹60）、パナジの Pinto's。"
    },
    {
     "label": "値段",
     "text": "60〜180ルピー（約103〜308円・2026年11月23日の換算）"
    }
   ],
   "flags": {
    "pork": true
   },
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Choris+p%C3%A3o+%E3%82%B4%E3%82%A2&hl=ja",
   "src": [
    {
     "name": "gomantaktimes.com",
     "url": "https://www.gomantaktimes.com/best-of-goa/food-drinks/4-must-try-street-foods-while-in-goa"
    },
    {
     "name": "slurrp.com",
     "url": "https://slurrp.com/article/chorizo-trail-the-best-places-for-the-indo-portuguese-sausage-in-goa-1654615024779"
    },
    {
     "name": "Wikipedia「Goan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Goan_cuisine"
    }
   ],
   "region": "west",
   "city": "ゴア",
   "kind": "屋台",
   "lead": "夕方6時から開く道ばたの屋台",
   "price": "60〜180ルピー（約103〜308円・2026年11月23日の換算）"
  },
  {
   "id": "ros-omelette",
   "name": "ロス・オムレツ",
   "local": {
    "text": "Ros omelette",
    "lang": "en"
   },
   "rank": 2,
   "line": "ゴア",
   "body": "ふんわり焼いたオムレツに、鶏のシャクティ（ココナッツの濃いカレー）をかけ、ゴアのパン（ポイ）でぬぐって食べる。マルガオの夕方の屋台の名物。",
   "facts": [
    {
     "label": "どこで",
     "text": "マルガオの Gopal Ros Omelette（16〜23時。売り切れで終わり）、Omkar Tea House。屋台の相場は₹40〜80、Gopal は2人で₹250。"
    },
    {
     "label": "値段",
     "text": "40〜125ルピー（約68〜214円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Ros+omelette+%E3%82%B4%E3%82%A2&hl=ja",
   "src": [
    {
     "name": "slurrp.com",
     "url": "https://slurrp.com/article/top-ros-omelette-places-in-goa-according-to-city-foodies-1688537186078"
    },
    {
     "name": "Wikipedia「Goan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Goan_cuisine"
    }
   ],
   "region": "west",
   "city": "ゴア",
   "kind": "屋台",
   "lead": "オムレツに鶏のカレーをたっぷりかける",
   "price": "40〜125ルピー（約68〜214円・2026年11月23日の換算）"
  },
  {
   "id": "chicken-xacuti",
   "name": "チキン・シャクティ",
   "local": {
    "text": "Chicken xacuti",
    "lang": "en"
   },
   "rank": 2,
   "line": "ゴア",
   "body": "ココナッツとケシの実、20種近い香辛料を炒ってから挽き、鶏を煮込む。焦げ茶色で香ばしい。ゴアのパン（ポイ）かご飯で食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "マルガオの Longuinhos（₹240）。北ゴアの店では₹351〜400（Swiggy）。"
    },
    {
     "label": "値段",
     "text": "240〜400ルピー（約410〜684円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Chicken+xacuti+%E3%82%B4%E3%82%A2&hl=ja",
   "src": [
    {
     "name": "magicpin.in",
     "url": "https://magicpin.in/Goa/Margao/Restaurant/Longuinhos/store/123208/menu"
    },
    {
     "name": "lbb.in",
     "url": "https://lbb.in/goa/must-visit-restaurants-in-goa"
    },
    {
     "name": "Wikipedia「Xacuti」",
     "url": "https://en.wikipedia.org/wiki/Xacuti"
    }
   ],
   "region": "west",
   "city": "ゴア",
   "kind": "食堂",
   "lead": "ココナッツとケシの実を炒ってから挽く",
   "price": "240〜400ルピー（約410〜684円・2026年11月23日の換算）"
  },
  {
   "id": "bebinca",
   "name": "ベビンカ",
   "local": {
    "text": "Bebinca",
    "lang": "en"
   },
   "rank": 2,
   "line": "ゴア",
   "body": "卵黄、ココナッツミルク、砂糖、ギーの生地を、上から1層ずつ焼いては重ねる。もっちりして濃い。ゴアのクリスマスの菓子で、年末年始は店に多く並ぶ。",
   "facts": [
    {
     "label": "どこで",
     "text": "ポルヴォリムの Simonia's（ひと塊₹150）。量り売りは1kg₹400とする記事もある。"
    },
    {
     "label": "値段",
     "text": "150ルピー（約256円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "west"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Bebinca+%E3%82%B4%E3%82%A2&hl=ja",
   "src": [
    {
     "name": "incredibleindia.gov.in",
     "url": "https://www.incredibleindia.gov.in/en/goa/goa/12-food-souvenirs-to-bring-back-from-panaji-goa"
    },
    {
     "name": "afar.com",
     "url": "https://www.afar.com/magazine/5-things-you-must-eat-in-goa-india"
    },
    {
     "name": "Wikipedia「Bebinca」",
     "url": "https://en.wikipedia.org/wiki/Bebinca"
    }
   ],
   "region": "west",
   "city": "ゴア",
   "kind": "甘いもの",
   "lead": "卵黄の生地を1層ずつ焼き重ねる菓子",
   "price": "150ルピー（約256円・2026年11月23日の換算）"
  },
  {
   "id": "appam-stew",
   "name": "アッパムとシチュー",
   "local": {
    "text": "Appam & stew / അപ്പം",
    "lang": "en"
   },
   "rank": 1,
   "line": "コーチ",
   "body": "米とココナッツの発酵生地を丸い鍋で焼く。縁は薄くてパリパリ、真ん中は厚くてふわふわ。ココナッツミルクで煮た鶏か野菜のシチューをかける。ケーララのキリスト教徒の朝ごはん。",
   "facts": [
    {
     "label": "どこで",
     "text": "フォート・コーチの Kashi Art Café・Dhe Puttu、Fort House。Fort House は2人で約₹1,000。"
    },
    {
     "label": "値段",
     "text": "500ルピー（約855円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Appam+%26+stew+%2F+%E0%B4%85%E0%B4%AA%E0%B5%8D%E0%B4%AA%E0%B4%82+%E3%82%B3%E3%83%BC%E3%83%81&hl=ja",
   "src": [
    {
     "name": "akbartravels.com",
     "url": "https://www.akbartravels.com/in/blogs/what-to-eat-in-kochi-a-culinary-guide-to-keralas-flavourful-coast/"
    },
    {
     "name": "Wikipedia「Appam」",
     "url": "https://en.wikipedia.org/wiki/Appam"
    }
   ],
   "region": "south",
   "city": "コーチ",
   "kind": "朝ごはん",
   "lead": "ココナッツの発酵生地を丸い鍋で焼く",
   "price": "500ルピー（約855円・2026年11月23日の換算）"
  },
  {
   "id": "karimeen-pollichathu",
   "name": "カリミーン・ポリチャトゥ",
   "local": {
    "text": "Karimeen pollichathu / കരിമീൻ പൊള്ളിച്ചത്",
    "lang": "en"
   },
   "rank": 1,
   "line": "コーチ",
   "body": "ケーララの州の魚カリミーン（パールスポット）に香辛料を塗って焼き、玉ねぎとトマトのマサラごとバナナの葉で包んで蒸し焼きにする。葉を開いて食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "フォート・コーチの Fort House・Kalan、Oceanos。州の観光局の家庭料理の店で1尾₹250、宅配の Chef Pillai で₹895と、店の格で大きく割れる。"
    },
    {
     "label": "値段",
     "text": "250〜895ルピー（約428〜1,530円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Karimeen+pollichathu+%2F+%E0%B4%95%E0%B4%B0%E0%B4%BF%E0%B4%AE%E0%B5%80%E0%B5%BB+%E0%B4%AA%E0%B5%8A%E0%B4%B3%E0%B5%8D%E0%B4%B3%E0%B4%BF%E0%B4%9A%E0%B5%8D%E0%B4%9A%E0%B4%A4%E0%B5%8D+%E3%82%B3%E3%83%BC%E3%83%81&hl=ja",
   "src": [
    {
     "name": "akbartravels.com",
     "url": "https://www.akbartravels.com/in/blogs/what-to-eat-in-kochi-a-culinary-guide-to-keralas-flavourful-coast/"
    },
    {
     "name": "Wikipedia「Karimeen」",
     "url": "https://en.wikipedia.org/wiki/Karimeen"
    }
   ],
   "region": "south",
   "city": "コーチ",
   "kind": "食堂",
   "lead": "バナナの葉を開くと湯気の立つ州の魚",
   "price": "250〜895ルピー（約428〜1,530円・2026年11月23日の換算）"
  },
  {
   "id": "beef-fry-parotta",
   "name": "ビーフ・フライとパロッタ",
   "local": {
    "text": "Beef ularthiyathu & Kerala parotta",
    "lang": "en"
   },
   "rank": 1,
   "line": "コーチ",
   "body": "牛肉を薄切りのココナッツ、カレーリーフ、黒胡椒と一緒に、黒っぽくなるまで炒り上げる。層になったケーララ・パロッタをちぎって包んで食べる。牛肉の炒め煮はケーララのキリスト教徒の料理として知られる。",
   "facts": [
    {
     "label": "どこで",
     "text": "マッタンチェリーの Hotel Rahmath と Kayees Rahmathulla Cafe で、パロッタと牛肉のカレー。Kayees のパラッリムックの店は2人で₹300。"
    },
    {
     "label": "値段",
     "text": "150ルピー（約256円・2026年11月23日の換算）"
    }
   ],
   "flags": {
    "beef": true
   },
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Beef+ularthiyathu+%26+Kerala+parotta+%E3%82%B3%E3%83%BC%E3%83%81&hl=ja",
   "src": [
    {
     "name": "akbartravels.com",
     "url": "https://www.akbartravels.com/in/blogs/what-to-eat-in-kochi-a-culinary-guide-to-keralas-flavourful-coast/"
    },
    {
     "name": "district.in",
     "url": "https://www.district.in/dining/kochi/kayees-hotel-pallimukku"
    },
    {
     "name": "Wikipedia「Kerala cuisine」",
     "url": "https://en.wikipedia.org/wiki/Kerala_cuisine"
    }
   ],
   "region": "south",
   "city": "コーチ",
   "kind": "食堂",
   "lead": "牛肉を黒っぽくなるまで炒り上げる",
   "price": "150ルピー（約256円・2026年11月23日の換算）"
  },
  {
   "id": "thalassery-biryani",
   "name": "タラッセリーのビリヤニ",
   "local": {
    "text": "Thalassery biryani",
    "lang": "en"
   },
   "rank": 2,
   "line": "コーチ",
   "body": "ケーララ北部の海沿いの町タラッセリーの作りかた。バスマティではなく、小粒で香りの強いカイマ米を使う。ココナッツ油で揚げた玉ねぎとカシューナッツ、レーズンをのせ、鍋に封をして蒸す。鶏が基本。",
   "facts": [
    {
     "label": "どこで",
     "text": "コーチではマッタンチェリーのグジャラーティ通りの Kayees Rahmathulla Cafe がカイマ米のビリヤニを出す（11〜15時。羊は売り切れが早い）。どのビリヤニも₹200未満、鶏は₹180とする客の報告がある。"
    },
    {
     "label": "値段",
     "text": "180〜200ルピー（約308〜342円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Thalassery+biryani+%E3%82%B3%E3%83%BC%E3%83%81&hl=ja",
   "src": [
    {
     "name": "yappe.in",
     "url": "https://yappe.in/kerala/kochi/kayees-rahmathulla-cafe/829379"
    },
    {
     "name": "Wikipedia「Thalassery cuisine」",
     "url": "https://en.wikipedia.org/wiki/Thalassery_cuisine"
    },
    {
     "name": "Wikipedia「Thalassery biryani」",
     "url": "https://en.wikipedia.org/wiki/Thalassery_biryani"
    }
   ],
   "region": "south",
   "city": "コーチ",
   "kind": "食堂",
   "lead": "揚げ玉ねぎとレーズンをのせる鶏のビリヤニ",
   "price": "180〜200ルピー（約308〜342円・2026年11月23日の換算）"
  },
  {
   "id": "puttu-kadala",
   "name": "プットゥとカダラ・カレー",
   "local": {
    "text": "Puttu & kadala curry / പുട്ട്",
    "lang": "en"
   },
   "rank": 2,
   "line": "コーチ",
   "body": "米粉とココナッツを交互に筒に詰めて蒸した円柱（プットゥ）を、黒いひよこ豆のカレーで崩して食べる。バナナや豆の粉の薄いせんべいを混ぜる人もいる。",
   "facts": [
    {
     "label": "どこで",
     "text": "エダッパリの Dhe Puttu（プットゥの専門店）、街角の屋台。Dhe Puttu は2人で約₹1,000、3人でほとんど全部頼んで₹750とする2024年2月の記事がある。"
    },
    {
     "label": "値段",
     "text": "250〜500ルピー（約428〜855円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Puttu+%26+kadala+curry+%2F+%E0%B4%AA%E0%B5%81%E0%B4%9F%E0%B5%8D%E0%B4%9F%E0%B5%8D+%E3%82%B3%E3%83%BC%E3%83%81&hl=ja",
   "src": [
    {
     "name": "eazydiner.com",
     "url": "https://www.eazydiner.com/kochi/dhe-puttu-edappally-kochi-693732"
    },
    {
     "name": "socialmaharaj.com",
     "url": "https://socialmaharaj.com/2024/02/17/dhe-puttu-kochi-review"
    },
    {
     "name": "Wikipedia「Puttu」",
     "url": "https://en.wikipedia.org/wiki/Puttu"
    }
   ],
   "region": "south",
   "city": "コーチ",
   "kind": "朝ごはん",
   "lead": "筒で蒸した米粉を豆のカレーで崩す",
   "price": "250〜500ルピー（約428〜855円・2026年11月23日の換算）"
  },
  {
   "id": "kerala-sadya",
   "name": "サディヤ",
   "local": {
    "text": "Kerala sadya / സദ്യ",
    "lang": "en"
   },
   "rank": 2,
   "line": "コーチ",
   "body": "バナナの葉に、アヴィヤル、トーラン、サンバル、ラッサム、漬けもの、バナナチップス、甘い粥のパヤサムまで、20品以上を決まった場所に盛る。結婚式とオーナム祭の菜食のごちそう。",
   "facts": [
    {
     "label": "どこで",
     "text": "Dhe Puttu、エルナクラムの Grand Pavilion。ティルヴァナンタプラムの店で1人₹200〜350とする案内がある。"
    },
    {
     "label": "値段",
     "text": "200〜350ルピー（約342〜598円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kerala+sadya+%2F+%E0%B4%B8%E0%B4%A6%E0%B5%8D%E0%B4%AF+%E3%82%B3%E3%83%BC%E3%83%81&hl=ja",
   "src": [
    {
     "name": "akbartravels.com",
     "url": "https://www.akbartravels.com/in/blogs/what-to-eat-in-kochi-a-culinary-guide-to-keralas-flavourful-coast/"
    },
    {
     "name": "Wikipedia「Kerala cuisine」",
     "url": "https://en.wikipedia.org/wiki/Kerala_cuisine"
    },
    {
     "name": "Wikipedia「Sadhya」",
     "url": "https://en.wikipedia.org/wiki/Sadhya"
    }
   ],
   "region": "south",
   "city": "コーチ",
   "kind": "食堂",
   "lead": "バナナの葉に20品以上を決まった場所に盛る",
   "price": "200〜350ルピー（約342〜598円・2026年11月23日の換算）"
  },
  {
   "id": "kappa-meen-curry",
   "name": "カッパとミーン・カレー",
   "local": {
    "text": "Kappa & meen curry",
    "lang": "en"
   },
   "rank": 2,
   "line": "コーチ",
   "body": "ゆでて潰したキャッサバ（カッパ）に、酸っぱい実のコダンプリと唐辛子で煮た赤い魚のカレーをかける。道ばたの食堂（タットゥカダ）の定番。",
   "facts": [
    {
     "label": "どこで",
     "text": "パラリヴァットム、MG ロード、ブロードウェイ・マーケットの屋台。エダッパリの Kappa Kaapi で₹160（Swiggy）。"
    },
    {
     "label": "値段",
     "text": "160ルピー（約274円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kappa+%26+meen+curry+%E3%82%B3%E3%83%BC%E3%83%81&hl=ja",
   "src": [
    {
     "name": "akbartravels.com",
     "url": "https://www.akbartravels.com/in/blogs/what-to-eat-in-kochi-a-culinary-guide-to-keralas-flavourful-coast/"
    },
    {
     "name": "swiggy.com",
     "url": "https://www.swiggy.com/city/kochi/kappa-kaapi-edapally-kakkanad-rest1247486"
    },
    {
     "name": "Wikipedia「Cassava」",
     "url": "https://en.wikipedia.org/wiki/Cassava"
    }
   ],
   "region": "south",
   "city": "コーチ",
   "kind": "食堂",
   "lead": "道ばたの食堂タットゥカダの定番",
   "price": "160ルピー（約274円・2026年11月23日の換算）"
  },
  {
   "id": "pazham-pori",
   "name": "パザム・ポリ",
   "local": {
    "text": "Pazham pori / പഴംപൊരി",
    "lang": "en"
   },
   "rank": 2,
   "line": "コーチ",
   "body": "大きな料理用バナナ（ネンドラン）を縦に切り、甘い衣を付けてココナッツ油で揚げる。午後に甘いチャイと食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "街の茶屋とパン屋。1個₹15から。"
    },
    {
     "label": "値段",
     "text": "15ルピー（約26円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Pazham+pori+%2F+%E0%B4%AA%E0%B4%B4%E0%B4%82%E0%B4%AA%E0%B5%8A%E0%B4%B0%E0%B4%BF+%E3%82%B3%E3%83%BC%E3%83%81&hl=ja",
   "src": [
    {
     "name": "keralakaumudi.com",
     "url": "https://www.keralakaumudi.com/en/news/more-froth-less-filling-is-golden-era-of-%E2%82%B910-chaya--pazhampori-fading-1741255"
    },
    {
     "name": "Wikipedia「Pazham pori」",
     "url": "https://en.wikipedia.org/wiki/Pazham_pori"
    }
   ],
   "region": "south",
   "city": "コーチ",
   "kind": "屋台",
   "lead": "茶屋のガラスの棚に並ぶバナナの揚げもの",
   "price": "15ルピー（約26円・2026年11月23日の換算）"
  },
  {
   "id": "kari-dosai",
   "name": "カリ・ドーサイ",
   "local": {
    "text": "Kari dosai / கறி தோசை",
    "lang": "en"
   },
   "rank": 1,
   "line": "マドゥライ",
   "body": "ドーサの生地に卵と羊のひき肉のカレーを重ね、厚く焼き固める。外はカリッと中はしっとり。マドゥライの夜の名物。",
   "facts": [
    {
     "label": "どこで",
     "text": "シンマッカルの Konar Mess（12:30〜15:30・18:30〜23:30）。1枚₹215（2019年のブログ）、2人で₹200〜400。"
    },
    {
     "label": "値段",
     "text": "215ルピー（約368円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kari+dosai+%2F+%E0%AE%95%E0%AE%B1%E0%AE%BF+%E0%AE%A4%E0%AF%8B%E0%AE%9A%E0%AF%88+%E3%83%9E%E3%83%89%E3%82%A5%E3%83%A9%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/from-bun-parotta-to-kari-dosa-five-foods-to-try-when-youre-in-madurai-1651848688626"
    },
    {
     "name": "Wikipedia「Dosa (food)」",
     "url": "https://en.wikipedia.org/wiki/Dosa_(food)"
    }
   ],
   "region": "south",
   "city": "マドゥライ",
   "kind": "食堂",
   "lead": "ドーサの生地に卵と羊のひき肉を重ねて焼く",
   "price": "215ルピー（約368円・2026年11月23日の換算）"
  },
  {
   "id": "bun-parotta",
   "name": "ブン・パロッタ",
   "local": {
    "text": "Bun parotta / பன் பரோட்டா",
    "lang": "en"
   },
   "rank": 2,
   "line": "マドゥライ",
   "body": "層になった生地を丸く高く焼いたパロッタを手で叩いてほぐし、鶏か羊の汁（サルナ）をかけて食べる。マドゥライの夜の屋台の名物。",
   "facts": [
    {
     "label": "どこで",
     "text": "アーヴィン交差点の近くの Madurai Bun Parotta Kadai、Sulthan Hotel。2人で₹200とする日付のない記事がある。"
    },
    {
     "label": "値段",
     "text": "100ルピー（約171円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Bun+parotta+%2F+%E0%AE%AA%E0%AE%A9%E0%AF%8D+%E0%AE%AA%E0%AE%B0%E0%AF%8B%E0%AE%9F%E0%AF%8D%E0%AE%9F%E0%AE%BE+%E3%83%9E%E3%83%89%E3%82%A5%E3%83%A9%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/from-bun-parotta-to-kari-dosa-five-foods-to-try-when-youre-in-madurai-1651848688626"
    },
    {
     "name": "Wikipedia「Parotta」",
     "url": "https://en.wikipedia.org/wiki/Parotta"
    }
   ],
   "region": "south",
   "city": "マドゥライ",
   "kind": "屋台",
   "lead": "手で叩いてほぐす丸く高いパロッタ",
   "price": "100ルピー（約171円・2026年11月23日の換算）"
  },
  {
   "id": "kothu-parotta",
   "name": "コットゥ・パロッタ",
   "local": {
    "text": "Kothu parotta / கொத்து பரோட்டா",
    "lang": "en"
   },
   "rank": 2,
   "line": "マドゥライ",
   "body": "パロッタを鉄板の上で卵と玉ねぎ、サルナと一緒に、2本の金属のへらで細かく刻みながら炒める。スリランカのコットゥ・ロティと同じ作り。",
   "facts": [
    {
     "label": "どこで",
     "text": "Madurai Kumar Mess、Thambi Vilas（どちらもチェンナイにも店がある）。チェンナイの店で2人₹350。"
    },
    {
     "label": "値段",
     "text": "175ルピー（約299円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kothu+parotta+%2F+%E0%AE%95%E0%AF%8A%E0%AE%A4%E0%AF%8D%E0%AE%A4%E0%AF%81+%E0%AE%AA%E0%AE%B0%E0%AF%8B%E0%AE%9F%E0%AF%8D%E0%AE%9F%E0%AE%BE+%E3%83%9E%E3%83%89%E3%82%A5%E3%83%A9%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "holidify.com",
     "url": "https://www.holidify.com/pages/street-food-in-chennai-150.html"
    },
    {
     "name": "Wikipedia「Kottu」",
     "url": "https://en.wikipedia.org/wiki/Kottu"
    },
    {
     "name": "Wikipedia「Kothu parotta」",
     "url": "https://en.wikipedia.org/wiki/Kothu_parotta"
    }
   ],
   "region": "south",
   "city": "マドゥライ",
   "kind": "屋台",
   "lead": "2本の金属のへらで刻むカンカンという音",
   "price": "175ルピー（約299円・2026年11月23日の換算）"
  },
  {
   "id": "jigarthanda",
   "name": "ジガルタンダ",
   "local": {
    "text": "Jigarthanda / ஜிகர்தண்டா",
    "lang": "en"
   },
   "rank": 1,
   "line": "マドゥライ",
   "body": "煮詰めた牛乳、根のシロップ（ナンナーリ）、海藻のゼリー（アーモンドガム）を混ぜ、上にアイスクリームをのせる冷たい飲みもの。",
   "facts": [
    {
     "label": "どこで",
     "text": "イースト・マーレット通りの Famous Jigarthanda（1977年から）。ふつうの1杯₹30、アイスと乳の膜を増やした特製₹60。"
    },
    {
     "label": "値段",
     "text": "30〜60ルピー（約51〜103円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Jigarthanda+%2F+%E0%AE%9C%E0%AE%BF%E0%AE%95%E0%AE%B0%E0%AF%8D%E0%AE%A4%E0%AE%A3%E0%AF%8D%E0%AE%9F%E0%AE%BE+%E3%83%9E%E3%83%89%E3%82%A5%E3%83%A9%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "thebetterindia.com",
     "url": "https://www.thebetterindia.com/256197/sheik-meeran-madurai-famous-jigarthanda-summer-drink-iconic-eatery-food-history-gop94/"
    },
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/from-bun-parotta-to-kari-dosa-five-foods-to-try-when-youre-in-madurai-1651848688626"
    },
    {
     "name": "Wikipedia「Jigarthanda (drink)」",
     "url": "https://en.wikipedia.org/wiki/Jigarthanda_(drink)"
    }
   ],
   "region": "south",
   "city": "マドゥライ",
   "kind": "飲みもの",
   "lead": "牛乳とアイスを重ねるマドゥライの冷たい一杯",
   "price": "30〜60ルピー（約51〜103円・2026年11月23日の換算）"
  },
  {
   "id": "murugan-idli",
   "name": "イドリ",
   "local": {
    "text": "Idli (Murugan Idli Shop)",
    "lang": "en"
   },
   "rank": 2,
   "line": "マドゥライ",
   "body": "柔らかい白いイドリに、ココナッツ、トマト、ミント、豆の4色のチャツネと、ごま油で溶く粉の薬味（ポディ）を何度でも足してくれる。道ばたの店から始まり、ほかの街にも支店を出した。",
   "facts": [
    {
     "label": "どこで",
     "text": "ウェスト・マシ通りの Murugan Idli Shop の本店（チェンナイにも支店）。2人で₹100。"
    },
    {
     "label": "値段",
     "text": "50ルピー（約86円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Idli+%28Murugan+Idli+Shop%29+%E3%83%9E%E3%83%89%E3%82%A5%E3%83%A9%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/from-bun-parotta-to-kari-dosa-five-foods-to-try-when-youre-in-madurai-1651848688626"
    },
    {
     "name": "holidify.com",
     "url": "https://www.holidify.com/pages/street-food-in-chennai-150.html"
    },
    {
     "name": "Wikipedia「Idli」",
     "url": "https://en.wikipedia.org/wiki/Idli"
    }
   ],
   "region": "south",
   "city": "マドゥライ",
   "kind": "朝ごはん",
   "lead": "4色のチャツネを何度でも注いでもらう",
   "price": "50ルピー（約86円・2026年11月23日の換算）"
  },
  {
   "id": "banana-leaf-meals",
   "name": "ミールス",
   "local": {
    "text": "South Indian meals / சாப்பாடு",
    "lang": "en"
   },
   "rank": 1,
   "line": "チェンナイ",
   "body": "バナナの葉にご飯を盛り、サンバル、ラッサム、野菜のおかず3〜4品、ヨーグルト、豆の粉の薄いせんべい、漬けもの、甘いパヤサムを順に足してもらう。右手で混ぜて食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "マイラポールの食堂（メス）。Mylai Karpagambal Mess は1食₹70で、ヨーグルトとギーは別料金。トリプリケーンの Nair Mess は₹82〜100。"
    },
    {
     "label": "値段",
     "text": "70〜100ルピー（約120〜171円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=South+Indian+meals+%2F+%E0%AE%9A%E0%AE%BE%E0%AE%AA%E0%AF%8D%E0%AE%AA%E0%AE%BE%E0%AE%9F%E0%AF%81+%E3%83%81%E3%82%A7%E3%83%B3%E3%83%8A%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "wanderlog.com",
     "url": "https://wanderlog.com/place/details/1183928/mylai-karpagambal-mess"
    },
    {
     "name": "lbb.in",
     "url": "https://lbb.in/delhi/nair-mess-south-indian-meals-chepauk-chennai"
    },
    {
     "name": "Wikipedia「South Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/South_Indian_cuisine"
    }
   ],
   "region": "south",
   "city": "チェンナイ",
   "kind": "食堂",
   "lead": "マイラポールの食堂でバナナの葉の昼ごはん",
   "price": "70〜100ルピー（約120〜171円・2026年11月23日の換算）"
  },
  {
   "id": "idli-sambar-chennai",
   "name": "サンバル・イドリ",
   "local": {
    "text": "Sambar idli / இட்லி சாம்பார்",
    "lang": "en"
   },
   "rank": 2,
   "line": "チェンナイ",
   "body": "米と豆の発酵生地を蒸した白いイドリを、豆と野菜の汁（サンバル）にどっぷり浸けて出す。ココナッツのチャツネも付く。",
   "facts": [
    {
     "label": "どこで",
     "text": "トリプリケーンの Ratna Cafe（1948年から）。2人で₹300〜350。"
    },
    {
     "label": "値段",
     "text": "150〜175ルピー（約256〜299円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Sambar+idli+%2F+%E0%AE%87%E0%AE%9F%E0%AF%8D%E0%AE%B2%E0%AE%BF+%E0%AE%9A%E0%AE%BE%E0%AE%AE%E0%AF%8D%E0%AE%AA%E0%AE%BE%E0%AE%B0%E0%AF%8D+%E3%83%81%E3%82%A7%E3%83%B3%E3%83%8A%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "district.in",
     "url": "https://www.district.in/dining/chennai/ratna-cafe-triplicane"
    },
    {
     "name": "Wikipedia「Idli」",
     "url": "https://en.wikipedia.org/wiki/Idli"
    }
   ],
   "region": "south",
   "city": "チェンナイ",
   "kind": "朝ごはん",
   "lead": "白いイドリが沈むほどのサンバル",
   "price": "150〜175ルピー（約256〜299円・2026年11月23日の換算）"
  },
  {
   "id": "filter-coffee",
   "name": "フィルター・コーヒー",
   "local": {
    "text": "Filter kaapi / ஃபில்டர் காபி",
    "lang": "en"
   },
   "rank": 2,
   "line": "チェンナイ",
   "body": "金属のフィルターで落とした濃いコーヒー液に、煮立てた牛乳と砂糖を足す。金属のコップ（タンブラー）と受け皿（ダバラ）のあいだで何度も注ぎ替えて泡を立て、冷ましながら飲む。",
   "facts": [
    {
     "label": "どこで",
     "text": "トリプリケーンの Ratna Cafe（特製₹75。Swiggy）、Madras Coffee House。"
    },
    {
     "label": "値段",
     "text": "75ルピー（約128円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Filter+kaapi+%2F+%E0%AE%83%E0%AE%AA%E0%AE%BF%E0%AE%B2%E0%AF%8D%E0%AE%9F%E0%AE%B0%E0%AF%8D+%E0%AE%95%E0%AE%BE%E0%AE%AA%E0%AE%BF+%E3%83%81%E3%82%A7%E3%83%B3%E3%83%8A%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "swiggy.com",
     "url": "https://www.swiggy.com/restaurants/ratna-cafe-estd-1948-triplicane-royapettah-chennai-12615"
    },
    {
     "name": "lonelyplanet.com",
     "url": "https://www.lonelyplanet.com/articles/what-to-eat-and-drink-chennai"
    },
    {
     "name": "Wikipedia「Indian filter coffee」",
     "url": "https://en.wikipedia.org/wiki/Indian_filter_coffee"
    }
   ],
   "region": "south",
   "city": "チェンナイ",
   "kind": "飲みもの",
   "lead": "金属のコップと受け皿を行き来させて冷ます",
   "price": "75ルピー（約128円・2026年11月23日の換算）"
  },
  {
   "id": "chicken-65",
   "name": "チキン65",
   "local": {
    "text": "Chicken 65",
    "lang": "en"
   },
   "rank": 2,
   "line": "チェンナイ",
   "body": "鶏をヨーグルト、赤唐辛子、カレーリーフに漬けて揚げる。赤くて辛い。名前の由来は諸説あり、Buhari Hotel が1965年に作ったという説が知られる。",
   "facts": [
    {
     "label": "どこで",
     "text": "アンナー・サライの Buhari Hotel（1951年から）。ビリヤニ4分の1とチキン65（2個）の組で₹440（Swiggy）。"
    },
    {
     "label": "値段",
     "text": "440ルピー（約752円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Chicken+65+%E3%83%81%E3%82%A7%E3%83%B3%E3%83%8A%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "thebetterindia.com",
     "url": "https://thebetterindia.com/409990/chicken-65-starter-india-chennai-buhari-hotel"
    },
    {
     "name": "Wikipedia「Chicken 65」",
     "url": "https://en.wikipedia.org/wiki/Chicken_65"
    }
   ],
   "region": "south",
   "city": "チェンナイ",
   "kind": "食堂",
   "lead": "ブハリ・ホテル生まれとされる赤い揚げ鶏",
   "price": "440ルピー（約752円・2026年11月23日の換算）"
  },
  {
   "id": "atho",
   "name": "アト",
   "local": {
    "text": "Atho / அத்தோ",
    "lang": "en"
   },
   "rank": 2,
   "line": "チェンナイ",
   "body": "冷たい麺にキャベツ、玉ねぎ、揚げにんにく、タマリンド、唐辛子を手でもみ混ぜる。バナナの茎のスープ（ベジョ）と一緒に飲む。ビルマから戻ったタミルの人たちが持ち込んだ屋台の味。",
   "facts": [
    {
     "label": "どこで",
     "text": "ビルマ・バザールとビーチ通りの屋台（Atho Man、Atho Corner）。2人で₹200。"
    },
    {
     "label": "値段",
     "text": "100ルピー（約171円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Atho+%2F+%E0%AE%85%E0%AE%A4%E0%AF%8D%E0%AE%A4%E0%AF%8B+%E3%83%81%E3%82%A7%E3%83%B3%E3%83%8A%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "holidify.com",
     "url": "https://www.holidify.com/pages/street-food-in-chennai-150.html"
    },
    {
     "name": "Wikipedia「Atho」",
     "url": "https://en.wikipedia.org/wiki/Atho"
    }
   ],
   "region": "south",
   "city": "チェンナイ",
   "kind": "屋台",
   "lead": "ビルマ・バザールの屋台で手でもむ冷たい麺",
   "price": "100ルピー（約171円・2026年11月23日の換算）"
  },
  {
   "id": "chettinad-chicken",
   "name": "チェティナード・チキン",
   "local": {
    "text": "Chettinad chicken / செட்டிநாடு கோழி",
    "lang": "en"
   },
   "rank": 2,
   "line": "チェンナイ",
   "body": "八角、地衣類のカルパシ、タマリンド、唐辛子、フェンネル、シナモンなどを挽きたてで使い、鶏を濃く煮る。南タミルのチェッティヤールの商人の家の料理。",
   "facts": [
    {
     "label": "どこで",
     "text": "Kaaraikudi（エクスプレス・アベニューの店は2人で約₹700）。"
    },
    {
     "label": "値段",
     "text": "350ルピー（約598円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Chettinad+chicken+%2F+%E0%AE%9A%E0%AF%86%E0%AE%9F%E0%AF%8D%E0%AE%9F%E0%AE%BF%E0%AE%A8%E0%AE%BE%E0%AE%9F%E0%AF%81+%E0%AE%95%E0%AF%8B%E0%AE%B4%E0%AE%BF+%E3%83%81%E3%82%A7%E3%83%B3%E3%83%8A%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "eazydiner.com",
     "url": "https://www.eazydiner.com/chennai/karaikudi-express-avenue-mall-royapettah-688622"
    },
    {
     "name": "Wikipedia「Chettinad cuisine」",
     "url": "https://en.wikipedia.org/wiki/Chettinad_cuisine"
    }
   ],
   "region": "south",
   "city": "チェンナイ",
   "kind": "食堂",
   "lead": "地衣類と黒胡椒を炒って挽く南タミルの味",
   "price": "350ルピー（約598円・2026年11月23日の換算）"
  },
  {
   "id": "ambur-biryani",
   "name": "アンブールのビリヤニ",
   "local": {
    "text": "Ambur biryani",
    "lang": "en"
   },
   "rank": 2,
   "line": "チェンナイ",
   "body": "タミル・ナードゥ北部の町アンブールの作りかた。小粒で香りのよいシーラガ・サンバ米で炊き、羊（ヤギ）か鶏を合わせる。玉ねぎのヨーグルト和えや、なすの辛い煮もの（トック）を添える店がある。",
   "facts": [
    {
     "label": "どこで",
     "text": "Ambur Star Biryani、Rahamaniya Biryani Hotel、T ナガルの Thanjai Veeraswamy。チェンナイの店の一覧で₹200〜950（1皿か2人分かは書かれていない）。"
    },
    {
     "label": "値段",
     "text": "200〜550ルピー（約342〜940円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Ambur+biryani+%E3%83%81%E3%82%A7%E3%83%B3%E3%83%8A%E3%82%A4&hl=ja",
   "src": [
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/10-best-places-to-have-ambur-biryani-in-chennai-recommend-by-city-foodies-1700224268008"
    },
    {
     "name": "Wikipedia「Tamil cuisine」",
     "url": "https://en.wikipedia.org/wiki/Tamil_cuisine"
    },
    {
     "name": "Wikipedia「Biryani」",
     "url": "https://en.wikipedia.org/wiki/Biryani"
    }
   ],
   "region": "south",
   "city": "チェンナイ",
   "kind": "食堂",
   "lead": "小粒のシーラガ・サンバ米で炊くタミルの作り",
   "price": "200〜550ルピー（約342〜940円・2026年11月23日の換算）"
  },
  {
   "id": "hyderabadi-biryani",
   "name": "ハイデラバードのビリヤニ",
   "local": {
    "text": "Hyderabadi biryani",
    "lang": "en"
   },
   "rank": 1,
   "line": "ハイデラバード",
   "body": "一晩漬けた生のヤギ肉を鍋底に敷き、半分ゆでたバスマティ米を重ね、ふたを生地で封じて蒸す（カッチ）。辛くて香りが強い。青唐辛子の煮もの（ミルチ・カ・サーラン）とヨーグルトの和えものを添える。",
   "facts": [
    {
     "label": "どこで",
     "text": "マディナ・サークルの Hotel Shadab（1皿で2人分。1人₹150〜300。2021年の記事）、セカンデラバードの Paradise（₹300〜500）、Choice Hotel。"
    },
    {
     "label": "値段",
     "text": "150〜500ルピー（約256〜855円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Hyderabadi+biryani+%E3%83%8F%E3%82%A4%E3%83%87%E3%83%A9%E3%83%90%E3%83%BC%E3%83%89&hl=ja",
   "src": [
    {
     "name": "lostwithpurpose.com",
     "url": "https://www.lostwithpurpose.com/what-to-eat-hyderabad/"
    },
    {
     "name": "Wikipedia「Hyderabadi biryani」",
     "url": "https://en.wikipedia.org/wiki/Hyderabadi_biryani"
    }
   ],
   "region": "south",
   "city": "ハイデラバード",
   "kind": "食堂",
   "lead": "1皿で2人分の量を出す旧市街の店",
   "price": "150〜500ルピー（約256〜855円・2026年11月23日の換算）"
  },
  {
   "id": "haleem",
   "name": "ハリーム",
   "local": {
    "text": "Haleem / حلیم",
    "lang": "en"
   },
   "rank": 3,
   "line": "ハイデラバード",
   "body": "小麦、羊肉、豆、ギーを何時間も木の棒で叩きながら煮て、糸を引くほどねっとりさせる。揚げた玉ねぎ、レモン、ミントをのせる。アラブのハリースがもとで、ラマダンの断食明けの料理。地理的表示を持つ。",
   "facts": [
    {
     "label": "どこで",
     "text": "トリチョウキほかの Shah Ghouse（ラマダンに₹250）、Pista House、Hotel Nayaab。ラマダンのほかは出す店が少なく、Paradise で₹300。"
    },
    {
     "label": "値段",
     "text": "250〜300ルピー（約428〜513円・2026年11月23日の換算）"
    },
    {
     "label": "時期",
     "text": "ラマダンのあいだ"
    }
   ],
   "marks": [
    {
     "kind": "season",
     "text": "ラマダンのあいだ"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Haleem+%2F+%D8%AD%D9%84%DB%8C%D9%85+%E3%83%8F%E3%82%A4%E3%83%87%E3%83%A9%E3%83%90%E3%83%BC%E3%83%89&hl=ja",
   "src": [
    {
     "name": "siasat.com",
     "url": "https://www.siasat.com/top-8-spots-to-have-off-season-haleem-in-hyderabad-in-2026-3470911/"
    },
    {
     "name": "Wikipedia「Hyderabadi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Hyderabadi_cuisine"
    },
    {
     "name": "Wikipedia「Hyderabadi haleem」",
     "url": "https://en.wikipedia.org/wiki/Hyderabadi_haleem"
    }
   ],
   "region": "south",
   "city": "ハイデラバード",
   "kind": "食堂",
   "lead": "断食明けの夕方に食べる煮込み",
   "price": "250〜300ルピー（約428〜513円・2026年11月23日の換算）",
   "season": "ラマダンのあいだ"
  },
  {
   "id": "irani-chai-osmania",
   "name": "イラニ・チャイとオスマニア・ビスケット",
   "local": {
    "text": "Irani chai & Osmania biscuit",
    "lang": "en"
   },
   "rank": 1,
   "line": "ハイデラバード",
   "body": "濃く煮詰めた甘いミルクティーに、少し塩気のあるバタークッキー（オスマニア・ビスケット）を浸して食べる。イランから来た人たちが開いたイラニ・カフェの定番。",
   "facts": [
    {
     "label": "どこで",
     "text": "ガンシ・バザールの Nimrah Cafe & Bakery（チャールミナールの隣）。1人₹20〜50（2021年の記事）。"
    },
    {
     "label": "値段",
     "text": "20〜50ルピー（約34〜86円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Irani+chai+%26+Osmania+biscuit+%E3%83%8F%E3%82%A4%E3%83%87%E3%83%A9%E3%83%90%E3%83%BC%E3%83%89&hl=ja",
   "src": [
    {
     "name": "lostwithpurpose.com",
     "url": "https://www.lostwithpurpose.com/what-to-eat-hyderabad/"
    },
    {
     "name": "Wikipedia「Irani café」",
     "url": "https://en.wikipedia.org/wiki/Irani_caf%C3%A9"
    }
   ],
   "region": "south",
   "city": "ハイデラバード",
   "kind": "飲みもの",
   "lead": "チャールミナールの隣でチャイにビスケットを浸す",
   "price": "20〜50ルピー（約34〜86円・2026年11月23日の換算）"
  },
  {
   "id": "nihari-paya-hyderabad",
   "name": "マライ・パヤ",
   "local": {
    "text": "Malai paaya",
    "lang": "en"
   },
   "rank": 2,
   "line": "ハイデラバード",
   "body": "羊の足を一晩煮込んだとろとろのスープ（パヤ）にクリームを加える。焼きたてのナンを浸して食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ガンシ・バザールの Hotel Nayaab（朝4時から）。2人で₹400〜500。"
    },
    {
     "label": "値段",
     "text": "200〜250ルピー（約342〜428円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Malai+paaya+%E3%83%8F%E3%82%A4%E3%83%87%E3%83%A9%E3%83%90%E3%83%BC%E3%83%89&hl=ja",
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://www.outlooktraveller.com/experiences/food-and-drink/signature-hyderabadi-dishes-you-must-try"
    },
    {
     "name": "thefederal.com",
     "url": "https://thefederal.com/category/states/south/telangana/hotel-nayaab-hyderabad-4-am-nonveg-breakfast-255787"
    },
    {
     "name": "eazydiner.com",
     "url": "https://www.eazydiner.com/hyderabad/hotel-nayaab-ghansi-bazaar-hyderabad-648949"
    },
    {
     "name": "Wikipedia「Paya (food)」",
     "url": "https://en.wikipedia.org/wiki/Paya_(food)"
    }
   ],
   "region": "south",
   "city": "ハイデラバード",
   "kind": "朝ごはん",
   "lead": "朝4時に開く店の羊の足のスープ",
   "price": "200〜250ルピー（約342〜428円・2026年11月23日の換算）"
  },
  {
   "id": "benne-masala-dosa",
   "name": "ベンネ・マサラ・ドーサ",
   "local": {
    "text": "Benne masala dose / ಬೆಣ್ಣೆ ಮಸಾಲೆ ದೋಸೆ",
    "lang": "en"
   },
   "rank": 1,
   "line": "ベンガルール",
   "body": "白いバター（ベンネ）をたっぷり使って厚めに焼いたドーサ。外はカリッと中はふわっとして、じゃがいもの香辛料炒めを包む。ココナッツのチャツネで食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "マレシュワラムの CTR（シュリ・サーガル）、バサヴァナグディの Vidyarthi Bhavan（1943年から）。どちらも2人で₹100〜150。"
    },
    {
     "label": "値段",
     "text": "50〜75ルピー（約86〜128円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "south"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Benne+masala+dose+%2F+%E0%B2%AC%E0%B3%86%E0%B2%A3%E0%B3%8D%E0%B2%A3%E0%B3%86+%E0%B2%AE%E0%B2%B8%E0%B2%BE%E0%B2%B2%E0%B3%86+%E0%B2%A6%E0%B3%8B%E0%B2%B8%E0%B3%86+%E3%83%99%E3%83%B3%E3%82%AC%E3%83%AB%E3%83%BC%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "holidify.com",
     "url": "https://www.holidify.com/pages/breakfast-places-in-bangalore-3011.html"
    },
    {
     "name": "Wikipedia「Masala dosa」",
     "url": "https://en.wikipedia.org/wiki/Masala_dosa"
    }
   ],
   "region": "south",
   "city": "ベンガルール",
   "kind": "朝ごはん",
   "lead": "白いバターで焼く厚めのドーサ",
   "price": "50〜75ルピー（約86〜128円・2026年11月23日の換算）"
  },
  {
   "id": "kathi-roll",
   "name": "カティ・ロール",
   "local": {
    "text": "Kathi roll / কাঠি রোল",
    "lang": "en"
   },
   "rank": 1,
   "line": "コルカタ",
   "body": "パラータを鉄板で焼いて卵を1枚くっつけ、串焼きの鶏か羊と、玉ねぎ、青唐辛子、レモンを巻く。紙で包んで歩きながら食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ニュー・マーケットのホッグ・マーケットの Nizam's（1932年から。11:30〜23時）、パーク・ストリートの Kusum Rolls。Nizam's は2人で₹300、ロールは₹70〜110とする客の話がある。"
    },
    {
     "label": "値段",
     "text": "70〜110ルピー（約120〜188円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kathi+roll+%2F+%E0%A6%95%E0%A6%BE%E0%A6%A0%E0%A6%BF+%E0%A6%B0%E0%A7%8B%E0%A6%B2+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "oteats.outlooktraveller.com",
     "url": "https://oteats.outlooktraveller.com/features/guides/kolkatas-5-most-iconic-dishes-and-where-to-find-them"
    },
    {
     "name": "district.in",
     "url": "https://www.district.in/dining/kolkata/nizams-since-1932-taltala"
    },
    {
     "name": "Wikipedia「Kati roll」",
     "url": "https://en.wikipedia.org/wiki/Kati_roll"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "屋台",
   "lead": "1932年創業のニザムズが元祖とされる",
   "price": "70〜110ルピー（約120〜188円・2026年11月23日の換算）"
  },
  {
   "id": "puchka",
   "name": "プチュカ",
   "local": {
    "text": "Phuchka / ফুচকা",
    "lang": "en"
   },
   "rank": 1,
   "line": "コルカタ",
   "body": "全粒粉の薄い揚げ玉に、青唐辛子入りのじゃがいもを詰め、ゴンドラージ・レモンの香る酸っぱいタマリンドの水にくぐらせる。甘くない。名前は食べるときの音から来たとされる。",
   "facts": [
    {
     "label": "どこで",
     "text": "サザン・アベニューの Maharaja Chaat Centre、ヴィヴェーカーナンダ公園の屋台。道ばたで6個₹20〜60（2025年9月の記事）。"
    },
    {
     "label": "値段",
     "text": "20〜60ルピー（約34〜103円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Phuchka+%2F+%E0%A6%AB%E0%A7%81%E0%A6%9A%E0%A6%95%E0%A6%BE+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "holidify.com",
     "url": "https://www.holidify.com/blog/street-food-in-kolkata"
    },
    {
     "name": "thedailyjagran.com",
     "url": "https://www.thedailyjagran.com/trending/from-delhi-golgappa-to-kolkata-puchka-state-wise-prices-in-india-10268413"
    },
    {
     "name": "Wikipedia「Panipuri」",
     "url": "https://en.wikipedia.org/wiki/Panipuri"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "屋台",
   "lead": "6個で20〜60ルピーの道ばたの一口",
   "price": "20〜60ルピー（約34〜103円・2026年11月23日の換算）"
  },
  {
   "id": "jhalmuri",
   "name": "ジャルムリ",
   "local": {
    "text": "Jhalmuri / ঝালমুড়ি",
    "lang": "en"
   },
   "rank": 2,
   "line": "コルカタ",
   "body": "ポン菓子に、刻んだ玉ねぎ、きゅうり、青唐辛子、ピーナッツ、豆を混ぜ、生のからし油をたらして缶の中で振る。",
   "facts": [
    {
     "label": "どこで",
     "text": "ダルハウジー広場の裏のデッカーズ・レーン、駅や電車の中の売り子。1袋₹10〜30。"
    },
    {
     "label": "値段",
     "text": "10〜30ルピー（約17〜51円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Jhalmuri+%2F+%E0%A6%9D%E0%A6%BE%E0%A6%B2%E0%A6%AE%E0%A7%81%E0%A6%A1%E0%A6%BC%E0%A6%BF+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "holidify.com",
     "url": "https://www.holidify.com/blog/street-food-in-kolkata"
    },
    {
     "name": "orangewayfarer.com",
     "url": "https://www.orangewayfarer.com/jhalmuri-and-more-eat-cheap-in-kolkata/"
    },
    {
     "name": "Wikipedia「Jhal muri」",
     "url": "https://en.wikipedia.org/wiki/Jhal_muri"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "屋台",
   "lead": "三角に折った紙の袋で受け取る",
   "price": "10〜30ルピー（約17〜51円・2026年11月23日の換算）"
  },
  {
   "id": "kochuri-alur-torkari",
   "name": "コチュリとアルール・トルカリ",
   "local": {
    "text": "Kochuri & alur torkari",
    "lang": "en"
   },
   "rank": 2,
   "line": "コルカタ",
   "body": "豆を詰めた揚げパン（コチュリ）を、じゃがいもの甘辛いカレーで食べる。生地にヒング（アギ）を練り込んだヒング・コチュリも朝の定番。",
   "facts": [
    {
     "label": "どこで",
     "text": "シャムバザールの Adi Haridas Modak。ヒング・コチュリは1個₹9〜12（Maharani Tea & Tiffin ₹12、Biswa Bandhu ₹9）。"
    },
    {
     "label": "値段",
     "text": "9〜12ルピー（約15〜21円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kochuri+%26+alur+torkari+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://outlooktraveller.com/explore/food-and-drink/what-to-eat-in-kolkata"
    },
    {
     "name": "obeta.ttef.in",
     "url": "https://obeta.ttef.in/my-kolkata/food/from-south-kolkata-to-north-kolkata-heres-where-to-find-the-best-kochuris-in-the-city/cid/1999149"
    },
    {
     "name": "Wikipedia「Kachori」",
     "url": "https://en.wikipedia.org/wiki/Kachori"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "朝ごはん",
   "lead": "ヒングの香る揚げパンは1個9〜12ルピー",
   "price": "9〜12ルピー（約15〜21円・2026年11月23日の換算）"
  },
  {
   "id": "kolkata-biryani",
   "name": "コルカタのビリヤニ",
   "local": {
    "text": "Kolkata biryani / কলকাতা বিরিয়ানি",
    "lang": "en"
   },
   "rank": 1,
   "line": "コルカタ",
   "body": "ラクナウの流れをくむ香りの軽いビリヤニに、大きなじゃがいもとゆで卵が入る。1856年に英国に退位させられたアワドの太守ワージド・アリー・シャーが移り住んだ台所から広まったとされ、じゃがいもを入れた理由は説が割れている。",
   "facts": [
    {
     "label": "どこで",
     "text": "Aminia（1929年から）、パーク・サーカスの Arsalan、パーク・ストリートの Shiraz Golden。Aminia の羊のビリヤニ（2切れ）は₹650（Swiggy）。"
    },
    {
     "label": "値段",
     "text": "250〜650ルピー（約428〜1,112円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kolkata+biryani+%2F+%E0%A6%95%E0%A6%B2%E0%A6%95%E0%A6%BE%E0%A6%A4%E0%A6%BE+%E0%A6%AC%E0%A6%BF%E0%A6%B0%E0%A6%BF%E0%A6%AF%E0%A6%BC%E0%A6%BE%E0%A6%A8%E0%A6%BF+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "eazydiner.com",
     "url": "https://eazydiner.com/food-trends/top-5-must-try-dishes-from-the-aminia-menu"
    },
    {
     "name": "livehistoryindia.com",
     "url": "https://www.livehistoryindia.com/story/living-culture/who-put-the-potato-in-the-kolkata-biryani"
    },
    {
     "name": "Wikipedia「Kolkata biryani」",
     "url": "https://en.wikipedia.org/wiki/Kolkata_biryani"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "食堂",
   "lead": "大きなじゃがいもとゆで卵が入る",
   "price": "250〜650ルピー（約428〜1,112円・2026年11月23日の換算）"
  },
  {
   "id": "mutton-chaap",
   "name": "マトン・チャープ",
   "local": {
    "text": "Mutton chaap / মাটন চাঁপ",
    "lang": "en"
   },
   "rank": 2,
   "line": "コルカタ",
   "body": "羊のあばら肉を、ヨーグルト、ナッツ、ケウラ水の甘く濃いソースでじっくり煮る。油がたっぷり浮く。",
   "facts": [
    {
     "label": "どこで",
     "text": "Aminia で₹375（Swiggy）、Shiraz Golden。"
    },
    {
     "label": "値段",
     "text": "375ルピー（約641円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Mutton+chaap+%2F+%E0%A6%AE%E0%A6%BE%E0%A6%9F%E0%A6%A8+%E0%A6%9A%E0%A6%BE%E0%A6%81%E0%A6%AA+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "eazydiner.com",
     "url": "https://eazydiner.com/food-trends/top-5-must-try-dishes-from-the-aminia-menu"
    },
    {
     "name": "Wikipedia「Mughlai cuisine」",
     "url": "https://en.wikipedia.org/wiki/Mughlai_cuisine"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "食堂",
   "lead": "ビリヤニと一緒に頼む羊のあばら肉",
   "price": "375ルピー（約641円・2026年11月23日の換算）"
  },
  {
   "id": "kosha-mangsho",
   "name": "コシャ・マンショ",
   "local": {
    "text": "Kosha mangsho / কষা মাংস",
    "lang": "en"
   },
   "rank": 1,
   "line": "コルカタ",
   "body": "ヤギ肉を、からし油と玉ねぎ、香辛料で、汁気がほとんど無くなるまで鍋で炒り続ける。黒っぽくて濃い。揚げパンのルチか薄いパラータで食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "シャムバザールの Golbari（もとの名は New Punjabi Restaurant）。2人で₹350。"
    },
    {
     "label": "値段",
     "text": "175ルピー（約299円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kosha+mangsho+%2F+%E0%A6%95%E0%A6%B7%E0%A6%BE+%E0%A6%AE%E0%A6%BE%E0%A6%82%E0%A6%B8+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://outlooktraveller.com/explore/food-and-drink/what-to-eat-in-kolkata"
    },
    {
     "name": "district.in",
     "url": "https://www.district.in/dining/kolkata/golbari-shyam-bazar"
    },
    {
     "name": "thenewsminute.com",
     "url": "https://www.thenewsminute.com/article/savour-kosha-mangsho-kolkatas-92-year-old-golbari-eatery-26692"
    },
    {
     "name": "Wikipedia「Kosha mangsho」",
     "url": "https://en.wikipedia.org/wiki/Kosha_mangsho"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "食堂",
   "lead": "ヤギ肉を汁気が無くなるまで炒り続ける",
   "price": "175ルピー（約299円・2026年11月23日の換算）"
  },
  {
   "id": "pice-hotel-thali",
   "name": "パイス・ホテルの魚定食",
   "local": {
    "text": "Pice hotel maach-bhaat",
    "lang": "en"
   },
   "rank": 1,
   "line": "コルカタ",
   "body": "100年ほど前からある大衆食堂（パイス・ホテル）で、ご飯、ダル、野菜の揚げもの、その日の川魚のカレー（ルイ・カトラ・パブダ）を1品ずつ頼む。葉や金属の皿で、手で食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "カレッジ・ストリートの Swadhin Bharat Hindu Hotel（創業は1912年と1927年で割れる）。2人で₹300とする案内と₹800とする案内がある。"
    },
    {
     "label": "値段",
     "text": "150〜400ルピー（約256〜684円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Pice+hotel+maach-bhaat+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://outlooktraveller.com/experiences/food-and-drink/kolkatas-pice-hotels-where-history-meets-authentic-bengali-food"
    },
    {
     "name": "Wikipedia「Bengali cuisine」",
     "url": "https://en.wikipedia.org/wiki/Bengali_cuisine"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "食堂",
   "lead": "米とダルと川魚を1品ずつ頼む大衆食堂",
   "price": "150〜400ルピー（約256〜684円・2026年11月23日の換算）"
  },
  {
   "id": "shorshe-maach",
   "name": "ショルシェ・マーチ",
   "local": {
    "text": "Shorshe maach / সর্ষে মাছ",
    "lang": "en"
   },
   "rank": 2,
   "line": "コルカタ",
   "body": "魚を、挽きたてのからし（マスタード）と青唐辛子、からし油で蒸し煮にする。雨季はイリシュ（ヒルサ）が旬で、冬はベトキやパブダで作る店が多い。",
   "facts": [
    {
     "label": "どこで",
     "text": "バリガンジの Kasturi、6 Ballygunge Place。Kasturi は店ごとに2人で₹500〜950。"
    },
    {
     "label": "値段",
     "text": "250〜475ルピー（約428〜812円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Shorshe+maach+%2F+%E0%A6%B8%E0%A6%B0%E0%A7%8D%E0%A6%B7%E0%A7%87+%E0%A6%AE%E0%A6%BE%E0%A6%9B+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "oteats.outlooktraveller.com",
     "url": "https://oteats.outlooktraveller.com/features/guides/kolkatas-5-most-iconic-dishes-and-where-to-find-them"
    },
    {
     "name": "eazydiner.com",
     "url": "https://www.eazydiner.com/kolkata/kasturi-restaurant-ballygunge-kolkata-618258"
    },
    {
     "name": "magicpin.in",
     "url": "https://magicpin.in/Kolkata/Wellesley/Restaurant/Kasturi-Restaurant/store/19c2a9/menu"
    },
    {
     "name": "Wikipedia「Shorshe ilish」",
     "url": "https://en.wikipedia.org/wiki/Shorshe_ilish"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "食堂",
   "lead": "からしと青唐辛子で魚を蒸し煮にする",
   "price": "250〜475ルピー（約428〜812円・2026年11月23日の換算）"
  },
  {
   "id": "rosogolla",
   "name": "ロショゴッラ",
   "local": {
    "text": "Rosogolla / রসগোল্লা",
    "lang": "en"
   },
   "rank": 1,
   "line": "コルカタ",
   "body": "牛乳を酸で固めたチーズ（チェナ）を丸めてシロップで煮る。冬はナツメヤシの糖（ノレン・グル）で煮た茶色い版も出る。元祖は西ベンガルかオディシャかで争われ、地理的表示は両方に出た。",
   "facts": [
    {
     "label": "どこで",
     "text": "エスプラネードの K.C. Das、Balaram Mullick & Radharaman Mullick。K.C. Das の缶詰は20個₹259、ノレン・グルの版は₹27。"
    },
    {
     "label": "値段",
     "text": "13〜27ルピー（約22〜46円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Rosogolla+%2F+%E0%A6%B0%E0%A6%B8%E0%A6%97%E0%A7%8B%E0%A6%B2%E0%A7%8D%E0%A6%B2%E0%A6%BE+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/5-must-visit-shops-in-kolkata-for-authentic-nolen-gur-desserts-1763021418256"
    },
    {
     "name": "bigbasket.com",
     "url": "https://bigbasket.com/pd/40329728/k-c-das-rossogolla-900-g"
    },
    {
     "name": "threebestrated.in",
     "url": "https://threebestrated.in/kc-das-sweet-shops-kolkata-wb-Gfjsw"
    },
    {
     "name": "Wikipedia「Rasgulla」",
     "url": "https://en.wikipedia.org/wiki/Rasgulla"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "甘いもの",
   "lead": "噛むとシロップがにじむ白い玉",
   "price": "13〜27ルピー（約22〜46円・2026年11月23日の換算）"
  },
  {
   "id": "nolen-gur-sandesh",
   "name": "ノレン・グルのションデシュ",
   "local": {
    "text": "Nolen gurer sandesh / নলেন গুড়ের সন্দেশ",
    "lang": "en"
   },
   "rank": 1,
   "line": "コルカタ",
   "body": "冬だけ採れるナツメヤシの樹液の糖（ノレン・グル）を、牛乳のチーズ（チェナ）に練り込んだしっとりした菓子。中に溶けた糖を詰めたジョルボラもある。",
   "facts": [
    {
     "label": "どこで",
     "text": "Balaram Mullick & Radharaman Mullick、K.C. Das、ヘドゥアの Girish Chandra Dey & Nakur Chandra Nandy。Tewari Brothers で2個₹74（Swiggy）。"
    },
    {
     "label": "値段",
     "text": "37ルピー（約63円・2026年11月23日の換算）"
    },
    {
     "label": "時期",
     "text": "冬だけ"
    }
   ],
   "marks": [
    {
     "kind": "season",
     "text": "冬だけ"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Nolen+gurer+sandesh+%2F+%E0%A6%A8%E0%A6%B2%E0%A7%87%E0%A6%A8+%E0%A6%97%E0%A7%81%E0%A6%A1%E0%A6%BC%E0%A7%87%E0%A6%B0+%E0%A6%B8%E0%A6%A8%E0%A7%8D%E0%A6%A6%E0%A7%87%E0%A6%B6+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/5-must-visit-shops-in-kolkata-for-authentic-nolen-gur-desserts-1763021418256"
    },
    {
     "name": "Wikipedia「Sandesh (confectionery)」",
     "url": "https://en.wikipedia.org/wiki/Sandesh_(confectionery)"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "甘いもの",
   "lead": "冬だけ採れるナツメヤシの糖を練り込む",
   "price": "37ルピー（約63円・2026年11月23日の換算）",
   "season": "冬だけ"
  },
  {
   "id": "mishti-doi",
   "name": "ミシュティ・ドイ",
   "local": {
    "text": "Mishti doi / মিষ্টি দই",
    "lang": "en"
   },
   "rank": 2,
   "line": "コルカタ",
   "body": "牛乳か水牛の乳を砂糖と一緒にゆっくり煮詰めてから発酵させる、甘くてキャラメル色のヨーグルト。素焼きの壺が水気を吸って、ねっとりする。",
   "facts": [
    {
     "label": "どこで",
     "text": "Balaram Mullick（水牛の乳を約10時間煮る）。コルカタの菓子店の宅配で₹42、市販の100gで₹25。"
    },
    {
     "label": "値段",
     "text": "25〜42ルピー（約43〜72円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Mishti+doi+%2F+%E0%A6%AE%E0%A6%BF%E0%A6%B7%E0%A7%8D%E0%A6%9F%E0%A6%BF+%E0%A6%A6%E0%A6%87+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/5-must-visit-shops-in-kolkata-for-authentic-nolen-gur-desserts-1763021418256"
    },
    {
     "name": "swiggy.com",
     "url": "https://www.swiggy.com/city/kolkata/raksha-kali-mistanna-bhander-tn-chatterjee-street-baranagar-rest288495"
    },
    {
     "name": "bigbasket.com",
     "url": "https://bigbasket.com/pd/40277014/saboro-misti-doi-indian-dessert-bengali-classic-100-g"
    },
    {
     "name": "Wikipedia「Mishti doi」",
     "url": "https://en.wikipedia.org/wiki/Mishti_doi"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "甘いもの",
   "lead": "素焼きの壺が水気を吸う甘いヨーグルト",
   "price": "25〜42ルピー（約43〜72円・2026年11月23日の換算）"
  },
  {
   "id": "tiretta-chinese-breakfast",
   "name": "チャイナタウンの朝ごはん",
   "local": {
    "text": "Tiretta Bazaar Chinese breakfast",
    "lang": "en"
   },
   "rank": 2,
   "line": "コルカタ",
   "body": "コルカタの古い中華街の路上で、夜明けから8時ごろまで、魚団子のスープ、エビの餃子、魚のシュウマイ、蒸しパンを売る。華人の家族が代々続けている。豚の品が多いので、魚とエビを選ぶ。",
   "facts": [
    {
     "label": "どこで",
     "text": "ボウ・バザールの近くのティレッタ・バザール（6〜8時）。1品₹70前後とする案内と、1人分₹160とする古いブログがある。"
    },
    {
     "label": "値段",
     "text": "70〜160ルピー（約120〜274円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Tiretta+Bazaar+Chinese+breakfast+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "migrationology.com",
     "url": "https://migrationology.com/terreti-market-bazar-chinese-street-food-breakfast-in-kolkata/"
    },
    {
     "name": "Wikipedia「Tiretta Bazaar」",
     "url": "https://en.wikipedia.org/wiki/Tiretta_Bazaar"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "朝ごはん",
   "lead": "夜明けから8時ごろまでだけ開く路上",
   "price": "70〜160ルピー（約120〜274円・2026年11月23日の換算）"
  },
  {
   "id": "chilli-chicken-tangra",
   "name": "チリチキン",
   "local": {
    "text": "Chilli chicken (Indian Chinese)",
    "lang": "en"
   },
   "rank": 2,
   "line": "コルカタ",
   "body": "揚げた鶏を、醤油、青唐辛子、ピーマン、玉ねぎと炒め合わせる。インドで生まれた中華料理の定番で、ハッカ麺と一緒に頼む。",
   "facts": [
    {
     "label": "どこで",
     "text": "タングラの Kim Fa（2人で₹950）、Ah Leung（2人で₹200）、Kafulok（2人で₹1,700）。"
    },
    {
     "label": "値段",
     "text": "100〜850ルピー（約171〜1,454円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Chilli+chicken+%28Indian+Chinese%29+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "district.in",
     "url": "https://www.district.in/blog/chinese-restaurants-kolkata"
    },
    {
     "name": "oteats.outlooktraveller.com",
     "url": "https://oteats.outlooktraveller.com/features/guides/kolkatas-5-most-iconic-dishes-and-where-to-find-them"
    },
    {
     "name": "Wikipedia「Chilli chicken」",
     "url": "https://en.wikipedia.org/wiki/Chilli_chicken"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "食堂",
   "lead": "客家の人たちの街タングラで食べるインドの中華",
   "price": "100〜850ルピー（約171〜1,454円・2026年11月23日の換算）"
  },
  {
   "id": "bhaar-chai",
   "name": "素焼きのカップのチャイ",
   "local": {
    "text": "Bhaar chai / ভাঁড়ের চা",
    "lang": "en"
   },
   "rank": 3,
   "line": "コルカタ",
   "body": "うわぐすりの無い素焼きのカップ（バール）に、煮出したミルクティーを注ぐ。お茶が少し土にしみて、土の香りが付く。使ったカップは捨てる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ダルハウジー広場の裏のデッカーズ・レーンの Shyam Sundar Tea Stall ほか、街角の茶屋。1杯₹8とする古めの記事がある。"
    },
    {
     "label": "値段",
     "text": "8ルピー（約14円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "east"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Bhaar+chai+%2F+%E0%A6%AD%E0%A6%BE%E0%A6%81%E0%A6%A1%E0%A6%BC%E0%A7%87%E0%A6%B0+%E0%A6%9A%E0%A6%BE+%E3%82%B3%E3%83%AB%E3%82%AB%E3%82%BF&hl=ja",
   "src": [
    {
     "name": "migrationology.com",
     "url": "https://migrationology.com/kolkata-clay-cup-chai"
    },
    {
     "name": "Wikipedia「Kulhar」",
     "url": "https://en.wikipedia.org/wiki/Kulhar"
    },
    {
     "name": "aljazeera.com",
     "url": "https://www.aljazeera.com/gallery/2016/10/26/kolkatas-age-old-tradition-of-bhar-clay-cups-of-tea/"
    }
   ],
   "region": "east",
   "city": "コルカタ",
   "kind": "飲みもの",
   "lead": "飲み終えたら捨てる土のカップ",
   "price": "8ルピー（約14円・2026年11月23日の換算）"
  },
  {
   "id": "tamatar-chaat",
   "name": "タマタル・チャート",
   "local": {
    "text": "Tamatar chaat / टमाटर चाट",
    "lang": "en"
   },
   "rank": 1,
   "line": "バラナシ",
   "body": "トマトとじゃがいもを香辛料と煮崩して素焼きの器に入れ、甘いシロップと揚げ菓子のくずをのせる。熱くて甘くて辛い。",
   "facts": [
    {
     "label": "どこで",
     "text": "ゴドウリアの Kashi Chat Bhandar（70年を超える店）、Deena Chaat Bhandar。₹30、₹40（2020年の記事）、たいていのチャートは₹50と割れる。"
    },
    {
     "label": "値段",
     "text": "30〜50ルピー（約51〜86円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Tamatar+chaat+%2F+%E0%A4%9F%E0%A4%AE%E0%A4%BE%E0%A4%9F%E0%A4%B0+%E0%A4%9A%E0%A4%BE%E0%A4%9F+%E3%83%90%E3%83%A9%E3%83%8A%E3%82%B7&hl=ja",
   "src": [
    {
     "name": "taleof2backpackers.com",
     "url": "https://taleof2backpackers.com/best-street-food-in-varanasi/"
    },
    {
     "name": "localsamosa.com",
     "url": "https://localsamosa.com/2020/08/14/all-you-need-to-know-about-banarasi-tamatar-chaat"
    },
    {
     "name": "Wikipedia「Chaat」",
     "url": "https://en.wikipedia.org/wiki/Chaat"
    }
   ],
   "region": "north",
   "city": "バラナシ",
   "kind": "屋台",
   "lead": "ほかの街で見ないトマトのチャート",
   "price": "30〜50ルピー（約51〜86円・2026年11月23日の換算）"
  },
  {
   "id": "kachori-sabzi-varanasi",
   "name": "カチョリ・サブジとジャレビ",
   "local": {
    "text": "Kachori sabzi & jalebi",
    "lang": "en"
   },
   "rank": 2,
   "line": "バラナシ",
   "body": "豆を詰めた小さな揚げパン（カチョリ）を、かぼちゃやじゃがいもの辛いカレーで食べる。締めは熱いジャレビ（揚げてシロップに浸した菓子）。",
   "facts": [
    {
     "label": "どこで",
     "text": "タテリ・バザールの Ram Bhandar（チョウクとする記事もある）。1皿₹30〜60。"
    },
    {
     "label": "値段",
     "text": "30〜60ルピー（約51〜103円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kachori+sabzi+%26+jalebi+%E3%83%90%E3%83%A9%E3%83%8A%E3%82%B7&hl=ja",
   "src": [
    {
     "name": "taleof2backpackers.com",
     "url": "https://taleof2backpackers.com/best-street-food-in-varanasi/"
    },
    {
     "name": "Wikipedia「Kachori」",
     "url": "https://en.wikipedia.org/wiki/Kachori"
    }
   ],
   "region": "north",
   "city": "バラナシ",
   "kind": "朝ごはん",
   "lead": "沐浴帰りの人で混む朝の店",
   "price": "30〜60ルピー（約51〜103円・2026年11月23日の換算）"
  },
  {
   "id": "malaiyo",
   "name": "マライヨ",
   "local": {
    "text": "Malaiyo / मलइयो",
    "lang": "en"
   },
   "rank": 2,
   "line": "バラナシ",
   "body": "冬の夜に牛乳を外の露に当てて泡立てる。サフランで黄色くしてピスタチオをのせ、素焼きの器で出す。気温が上がると溶けるので朝のうちに食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ヴィシュワナート寺院の路地の近くの朝の屋台。1杯₹30〜60、Shreeji Sweets で₹60。"
    },
    {
     "label": "値段",
     "text": "30〜60ルピー（約51〜103円・2026年11月23日の換算）"
    },
    {
     "label": "時期",
     "text": "冬だけ"
    }
   ],
   "marks": [
    {
     "kind": "season",
     "text": "冬だけ"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Malaiyo+%2F+%E0%A4%AE%E0%A4%B2%E0%A4%87%E0%A4%AF%E0%A5%8B+%E3%83%90%E3%83%A9%E3%83%8A%E3%82%B7&hl=ja",
   "src": [
    {
     "name": "taleof2backpackers.com",
     "url": "https://taleof2backpackers.com/best-street-food-in-varanasi/"
    },
    {
     "name": "trivenicabs.in",
     "url": "https://www.trivenicabs.in/varanasi-food-tour"
    },
    {
     "name": "wanderlog.com",
     "url": "https://wanderlog.com/place/details/2128118/shreeji-sweets--milk"
    },
    {
     "name": "Wikipedia「Makhan malai」",
     "url": "https://en.wikipedia.org/wiki/Makhan_malai"
    }
   ],
   "region": "north",
   "city": "バラナシ",
   "kind": "甘いもの",
   "lead": "朝11時ごろには消える冬の泡",
   "price": "30〜60ルピー（約51〜103円・2026年11月23日の換算）",
   "season": "冬だけ"
  },
  {
   "id": "banarasi-paan",
   "name": "バナラシ・パーン",
   "local": {
    "text": "Meetha paan / बनारसी पान",
    "lang": "en"
   },
   "rank": 2,
   "line": "バラナシ",
   "body": "キンマの葉で、ココナッツ、バラの花びらの砂糖漬け（ガルカンド）、フェンネルなどを三角に包む。口に入れて噛む食後のもの。たばこ入りもあるので甘い版を頼む。",
   "facts": [
    {
     "label": "どこで",
     "text": "旧市街のゴドウリアのパーン屋、ランカの Keshav Paan Bhandar（2人で₹60）。"
    },
    {
     "label": "値段",
     "text": "30ルピー（約51円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Meetha+paan+%2F+%E0%A4%AC%E0%A4%A8%E0%A4%BE%E0%A4%B0%E0%A4%B8%E0%A5%80+%E0%A4%AA%E0%A4%BE%E0%A4%A8+%E3%83%90%E3%83%A9%E3%83%8A%E3%82%B7&hl=ja",
   "src": [
    {
     "name": "lonelyplanet.com",
     "url": "https://www.lonelyplanet.com/articles/what-to-eat-and-drink-in-varanasi-india"
    },
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/top-10-spots-to-have-banarasi-paan-in-varanasi-as-recommended-by-city-foodies-1704446333123"
    },
    {
     "name": "Wikipedia「Paan」",
     "url": "https://en.wikipedia.org/wiki/Paan"
    }
   ],
   "region": "north",
   "city": "バラナシ",
   "kind": "甘いもの",
   "lead": "甘い版はミーター・パーンと頼む",
   "price": "30ルピー（約51円・2026年11月23日の換算）"
  },
  {
   "id": "blue-lassi",
   "name": "ブルー・ラッシー",
   "local": {
    "text": "Blue Lassi Shop",
    "lang": "en"
   },
   "rank": 2,
   "line": "バラナシ",
   "body": "素焼きの器のラッシーに、乳の膜（マライ）を厚くのせる。バナナ、ザクロ、マンゴーなどを混ぜた味があり、ピスタチオを散らす。",
   "facts": [
    {
     "label": "どこで",
     "text": "マニカルニカー・ガートの近く、カチャウリ・ガリの Blue Lassi Shop。1杯₹50〜120。"
    },
    {
     "label": "値段",
     "text": "50〜120ルピー（約86〜205円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Blue+Lassi+Shop+%E3%83%90%E3%83%A9%E3%83%8A%E3%82%B7&hl=ja",
   "src": [
    {
     "name": "taleof2backpackers.com",
     "url": "https://taleof2backpackers.com/best-street-food-in-varanasi/"
    },
    {
     "name": "Wikipedia「Lassi」",
     "url": "https://en.wikipedia.org/wiki/Lassi"
    }
   ],
   "region": "north",
   "city": "バラナシ",
   "kind": "飲みもの",
   "lead": "壁一面に旅人の写真が貼られた路地の店",
   "price": "50〜120ルピー（約86〜205円・2026年11月23日の換算）"
  },
  {
   "id": "galouti-kebab",
   "name": "ガラウティ・カバブ",
   "local": {
    "text": "Galouti kebab (Tunday Kababi)",
    "lang": "en"
   },
   "rank": 1,
   "line": "ラクナウ",
   "body": "細かく挽いた肉を青いパパイヤで柔らかくし、たくさんの香辛料と練って鉄板で焼く。口の中でほどける。小さなパラータにのせて食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "Tunday Kababi（1905年から）。チョウクの本店は水牛だけで、羊はアミナバードの店にある。2人で₹300。"
    },
    {
     "label": "値段",
     "text": "150ルピー（約256円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Galouti+kebab+%28Tunday+Kababi%29+%E3%83%A9%E3%82%AF%E3%83%8A%E3%82%A6&hl=ja",
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://outlooktraveller.com/experiences/food-and-drink/planning-a-lucknow-trip-heres-where-to-enjoy-amazing-food"
    },
    {
     "name": "Wikipedia「Galouti kebab」",
     "url": "https://en.wikipedia.org/wiki/Galouti_kebab"
    }
   ],
   "region": "north",
   "city": "ラクナウ",
   "kind": "食堂",
   "lead": "口の中でほどける1905年創業の店のカバブ",
   "price": "150ルピー（約256円・2026年11月23日の換算）"
  },
  {
   "id": "lucknow-biryani",
   "name": "ラクナウのビリヤニ",
   "local": {
    "text": "Awadhi biryani",
    "lang": "en"
   },
   "rank": 2,
   "line": "ラクナウ",
   "body": "米をギーと香辛料で炊いてから、肉のカレーと重ねて鍋に封をし、弱火で仕上げる（パッキー）。香りが繊細で、辛さは控えめ。",
   "facts": [
    {
     "label": "どこで",
     "text": "チョウクの Idrees Biryani（1皿₹150〜200。2人で₹300）、アミナバードの Wahid Biryani。"
    },
    {
     "label": "値段",
     "text": "150〜200ルピー（約256〜342円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Awadhi+biryani+%E3%83%A9%E3%82%AF%E3%83%8A%E3%82%A6&hl=ja",
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://outlooktraveller.com/experiences/food-and-drink/planning-a-lucknow-trip-heres-where-to-enjoy-amazing-food"
    },
    {
     "name": "wanderlog.com",
     "url": "https://wanderlog.com/place/details/1521994/idrees-biryani"
    },
    {
     "name": "district.in",
     "url": "https://www.district.in/dining/lucknow/idrees-biryani-1-chowk"
    },
    {
     "name": "Wikipedia「Awadhi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Awadhi_cuisine"
    },
    {
     "name": "Wikipedia「Biryani」",
     "url": "https://en.wikipedia.org/wiki/Biryani"
    }
   ],
   "region": "north",
   "city": "ラクナウ",
   "kind": "食堂",
   "lead": "米と肉を別々に炊いてから重ねて蒸す",
   "price": "150〜200ルピー（約256〜342円・2026年11月23日の換算）"
  },
  {
   "id": "nihari-kulcha-lucknow",
   "name": "ニハリとクルチャ",
   "local": {
    "text": "Nihari kulcha (Raheem's)",
    "lang": "en"
   },
   "rank": 2,
   "line": "ラクナウ",
   "body": "肉をひと晩かけて煮込んだとろとろのニハリに、ふかふかで少し甘いパン（クルチャ）を浸して食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "チョウクのアクバリ門の Raheem's（1890年から）。半皿₹50から、2人で₹200。水牛の版もあるので羊を頼む。"
    },
    {
     "label": "値段",
     "text": "50〜100ルピー（約86〜171円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Nihari+kulcha+%28Raheem%27s%29+%E3%83%A9%E3%82%AF%E3%83%8A%E3%82%A6&hl=ja",
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://outlooktraveller.com/experiences/food-and-drink/planning-a-lucknow-trip-heres-where-to-enjoy-amazing-food"
    },
    {
     "name": "slurrp.com",
     "url": "https://slurrp.com/article/city-foodies-recommend-7-best-places-to-have-kulcha-nihari-in-lucknow-1709736744014"
    },
    {
     "name": "Wikipedia「Nihari」",
     "url": "https://en.wikipedia.org/wiki/Nihari"
    }
   ],
   "region": "north",
   "city": "ラクナウ",
   "kind": "朝ごはん",
   "lead": "とろとろの煮込みに甘めのパンを浸す朝",
   "price": "50〜100ルピー（約86〜171円・2026年11月23日の換算）"
  },
  {
   "id": "makhan-malai",
   "name": "マッカン・マライ",
   "local": {
    "text": "Makhan malai / मक्खन मलाई",
    "lang": "en"
   },
   "rank": 1,
   "line": "ラクナウ",
   "body": "冬の夜の露で泡立てた牛乳の泡に、サフランとカルダモン、砂糖、ピスタチオを合わせる。口に入れると消える。",
   "facts": [
    {
     "label": "どこで",
     "text": "チョウクのゴール・ダルワザ（朝5時ごろから）。Jagdish Malai Makkhan（7〜15:30）で₹150。"
    },
    {
     "label": "値段",
     "text": "150ルピー（約256円・2026年11月23日の換算）"
    },
    {
     "label": "時期",
     "text": "冬だけ"
    }
   ],
   "marks": [
    {
     "kind": "season",
     "text": "冬だけ"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Makhan+malai+%2F+%E0%A4%AE%E0%A4%95%E0%A5%8D%E0%A4%96%E0%A4%A8+%E0%A4%AE%E0%A4%B2%E0%A4%BE%E0%A4%88+%E3%83%A9%E3%82%AF%E3%83%8A%E3%82%A6&hl=ja",
   "src": [
    {
     "name": "curlytales.com",
     "url": "https://curlytales.com/lucknows-jagdish-malai-makkan-is-a-70-yo-shop-serving-thick-creamy-yummy-malai-makhan-go-try"
    },
    {
     "name": "Wikipedia「Makhan malai」",
     "url": "https://en.wikipedia.org/wiki/Makhan_malai"
    }
   ],
   "region": "north",
   "city": "ラクナウ",
   "kind": "甘いもの",
   "lead": "牛乳の泡は口に入れると消える",
   "price": "150ルピー（約256円・2026年11月23日の換算）",
   "season": "冬だけ"
  },
  {
   "id": "basket-chaat",
   "name": "バスケット・チャート",
   "local": {
    "text": "Basket chaat (Royal Cafe)",
    "lang": "en"
   },
   "rank": 2,
   "line": "ラクナウ",
   "body": "細切りのじゃがいもを揚げて作った籠に、じゃがいものコロッケ（アルー・ティッキ）、豆、ヨーグルト、チャツネ、ザクロ、セヴを山盛りにする。",
   "facts": [
    {
     "label": "どこで",
     "text": "ハズラトガンジの Royal Cafe。₹250、₹260、₹295（Swiggy）と割れる。"
    },
    {
     "label": "値段",
     "text": "250〜295ルピー（約428〜504円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Basket+chaat+%28Royal+Cafe%29+%E3%83%A9%E3%82%AF%E3%83%8A%E3%82%A6&hl=ja",
   "src": [
    {
     "name": "curlytales.com",
     "url": "https://curlytales.com/iconic-food-joint-created-lucknow-famous-basket-chaat-it-is-the-best-thing-youll-eat"
    },
    {
     "name": "swiggy.com",
     "url": "https://www.swiggy.com/restaurants/royal-cafe-mg-marg-hazratganj-lucknow-59950"
    },
    {
     "name": "Wikipedia「Chaat」",
     "url": "https://en.wikipedia.org/wiki/Chaat"
    }
   ],
   "region": "north",
   "city": "ラクナウ",
   "kind": "屋台",
   "lead": "揚げたじゃがいもで編んだ食べられる籠",
   "price": "250〜295ルピー（約428〜504円・2026年11月23日の換算）"
  },
  {
   "id": "bedai-jalebi",
   "name": "ベダイとジャレビ",
   "local": {
    "text": "Bedai & jalebi / बेड़ई",
    "lang": "en"
   },
   "rank": 2,
   "line": "アーグラ",
   "body": "豆の粉入りでふくらむ揚げパン（ベダイ）を、辛いじゃがいものカレーで食べる。仕上げに熱いジャレビ。",
   "facts": [
    {
     "label": "どこで",
     "text": "プラタプ・プラの Deviram Sweets（ベダイは9〜14時）。セットで₹40〜100。"
    },
    {
     "label": "値段",
     "text": "40〜100ルピー（約68〜171円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Bedai+%26+jalebi+%2F+%E0%A4%AC%E0%A5%87%E0%A4%A1%E0%A4%BC%E0%A4%88+%E3%82%A2%E3%83%BC%E3%82%B0%E3%83%A9&hl=ja",
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://www.outlooktraveller.com/experiences/food-and-drink/foodies-delight-a-guide-to-eating-through-agra"
    },
    {
     "name": "Wikipedia「Puri (food)」",
     "url": "https://en.wikipedia.org/wiki/Puri_(food)"
    }
   ],
   "region": "north",
   "city": "アーグラ",
   "kind": "朝ごはん",
   "lead": "タージ・マハルの街の人が朝に食べる",
   "price": "40〜100ルピー（約68〜171円・2026年11月23日の換算）"
  },
  {
   "id": "agra-petha",
   "name": "ペタ",
   "local": {
    "text": "Petha / पेठा",
    "lang": "en"
   },
   "rank": 2,
   "line": "アーグラ",
   "body": "冬瓜を石灰水に浸けてから砂糖で煮た、しゃりっとした半透明の菓子。プレーン、サフラン、パーンの味、ココナッツ入りなどがある。",
   "facts": [
    {
     "label": "どこで",
     "text": "Panchhi Petha（創業は1926年説と1857年説で割れる。市内に本物を名乗る店が多い）。量り売りで1kg₹300〜600。"
    },
    {
     "label": "値段",
     "text": "300〜600ルピー（約513〜1,026円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Petha+%2F+%E0%A4%AA%E0%A5%87%E0%A4%A0%E0%A4%BE+%E3%82%A2%E3%83%BC%E3%82%B0%E3%83%A9&hl=ja",
   "src": [
    {
     "name": "thebetterindia.com",
     "url": "https://thebetterindia.com/357477/agra-list-of-iconic-eateries-to-try-chole-bhature-petha-bedhai-jaleebi-dosa-chaat-house"
    },
    {
     "name": "Wikipedia「Petha」",
     "url": "https://en.wikipedia.org/wiki/Petha"
    }
   ],
   "region": "north",
   "city": "アーグラ",
   "kind": "甘いもの",
   "lead": "冬瓜を砂糖で煮た半透明のおみやげ",
   "price": "300〜600ルピー（約513〜1,026円・2026年11月23日の換算）"
  },
  {
   "id": "chole-bhature",
   "name": "チョレ・バトゥレ",
   "local": {
    "text": "Chole bhature / छोले भटूरे",
    "lang": "en"
   },
   "rank": 1,
   "line": "デリー",
   "body": "揚げると風船のようにふくらむ大きなパン（バトゥレ）を、黒っぽく煮込んだ辛いひよこ豆のカレーにちぎって浸す。玉ねぎの酢漬けと青唐辛子が付く。",
   "facts": [
    {
     "label": "どこで",
     "text": "パハールガンジの Sita Ram Diwan Chand（1947年から。昼すぎに売り切れる）。パン2枚の1皿₹90、宅配では₹149。"
    },
    {
     "label": "値段",
     "text": "90〜149ルピー（約154〜255円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Chole+bhature+%2F+%E0%A4%9B%E0%A5%8B%E0%A4%B2%E0%A5%87+%E0%A4%AD%E0%A4%9F%E0%A5%82%E0%A4%B0%E0%A5%87+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "migrationology.com",
     "url": "https://www.migrationology.com/sita-ram-chole-bhature-channa-bhatura/"
    },
    {
     "name": "Wikipedia「Chole bhature」",
     "url": "https://en.wikipedia.org/wiki/Chole_bhature"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "朝ごはん",
   "lead": "1947年から朝に行列ができる店",
   "price": "90〜149ルピー（約154〜255円・2026年11月23日の換算）"
  },
  {
   "id": "paratha-old-delhi",
   "name": "パラータ",
   "local": {
    "text": "Paratha (Paranthe Wali Gali)",
    "lang": "en"
   },
   "rank": 2,
   "line": "デリー",
   "body": "じゃがいも、カリフラワー、パニール、バナナ、ゴーヤなど20種以上の具を詰めたパラータを、ギーで揚げ焼きにする。3種のカレーとチャツネが付く。",
   "facts": [
    {
     "label": "どこで",
     "text": "チャンドニー・チョークのパラーンテー・ワーリー・ガリー（Pt. Kanhaiyalal & Durga Prasad Dixit は9〜23時）。屋台で1皿₹40とする記事と、老舗で2人₹400とする記事がある。"
    },
    {
     "label": "値段",
     "text": "40〜200ルピー（約68〜342円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Paratha+%28Paranthe+Wali+Gali%29+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "magicpin.in",
     "url": "https://www.magicpin.in/blog/india/delhi/food-and-beverage/old-delhi-snacks"
    },
    {
     "name": "Wikipedia「Delhi」",
     "url": "https://en.wikipedia.org/wiki/Delhi#Cuisine"
    },
    {
     "name": "Wikipedia「Paratha」",
     "url": "https://en.wikipedia.org/wiki/Paratha"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "屋台",
   "lead": "1870年代から店が並ぶパラータの路地",
   "price": "40〜200ルピー（約68〜342円・2026年11月23日の換算）"
  },
  {
   "id": "golgappa",
   "name": "ゴルガッパ",
   "local": {
    "text": "Golgappa / गोलगप्पे",
    "lang": "en"
   },
   "rank": 2,
   "line": "デリー",
   "body": "厚くてカリカリの揚げ玉に、じゃがいもと黒いひよこ豆を詰め、ミントとコリアンダーの緑の水を注ぐ。デリーではパニプリをこの名で呼ぶ。",
   "facts": [
    {
     "label": "どこで",
     "text": "シャージャハーン通りの Prabhu Chaat Bhandar（正午〜19時）。デリーは1皿5〜10個で₹50〜80（2025年9月の記事）。"
    },
    {
     "label": "値段",
     "text": "50〜80ルピー（約86〜137円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Golgappa+%2F+%E0%A4%97%E0%A5%8B%E0%A4%B2%E0%A4%97%E0%A4%AA%E0%A5%8D%E0%A4%AA%E0%A5%87+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "lbb.in",
     "url": "https://lbb.in/delhi/the-best-chat-wala-on-mother-earth-on-shahjahan-road-delhi-next-to-upsc-d87a7c/"
    },
    {
     "name": "slurrp.com",
     "url": "https://www.slurrp.com/article/the-best-golguppa-vendors-in-delhi-1645781723926"
    },
    {
     "name": "thedailyjagran.com",
     "url": "https://www.thedailyjagran.com/trending/from-delhi-golgappa-to-kolkata-puchka-state-wise-prices-in-india-10268413"
    },
    {
     "name": "Wikipedia「Panipuri」",
     "url": "https://en.wikipedia.org/wiki/Panipuri"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "屋台",
   "lead": "ミントとコリアンダーの緑の水を注ぐ",
   "price": "50〜80ルピー（約86〜137円・2026年11月23日の換算）"
  },
  {
   "id": "dahi-bhalla",
   "name": "ダヒ・バッラ",
   "local": {
    "text": "Dahi bhalla (Natraj)",
    "lang": "en"
   },
   "rank": 2,
   "line": "デリー",
   "body": "豆の生地を揚げて水に浸したふわふわの団子に、冷たい甘いヨーグルト、タマリンドとミントのチャツネ、クミンをかける。",
   "facts": [
    {
     "label": "どこで",
     "text": "チャンドニー・チョークの Central Bank の前の Natraj Dahi Bhalla Corner（1940年から）。₹50とする記事と₹60〜160とする記事がある。"
    },
    {
     "label": "値段",
     "text": "50〜160ルピー（約86〜274円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Dahi+bhalla+%28Natraj%29+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "chalbanjare.com",
     "url": "https://chalbanjare.com/delhi/things-to-do/best-street-food-in-chandni-chowk"
    },
    {
     "name": "Wikipedia「Dahi vada」",
     "url": "https://en.wikipedia.org/wiki/Dahi_vada"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "屋台",
   "lead": "1940年から続く屋台の冷たいヨーグルトの団子",
   "price": "50〜160ルピー（約86〜274円・2026年11月23日の換算）"
  },
  {
   "id": "daulat-ki-chaat",
   "name": "ダウラット・キ・チャート",
   "local": {
    "text": "Daulat ki chaat / दौलत की चाट",
    "lang": "en"
   },
   "rank": 1,
   "line": "デリー",
   "body": "牛乳とクリームを夜通し泡立て、冬の朝の空気で冷やした泡に、サフランと砂糖、ナッツ、銀箔をのせて葉の器で出す。",
   "facts": [
    {
     "label": "どこで",
     "text": "チャンドニー・チョーク一帯の手押し車（ダリーバ・カランの Babu Ram ほか）。₹35、₹40、₹50からと割れる。"
    },
    {
     "label": "値段",
     "text": "35〜50ルピー（約60〜86円・2026年11月23日の換算）"
    },
    {
     "label": "時期",
     "text": "冬だけ"
    }
   ],
   "marks": [
    {
     "kind": "season",
     "text": "冬だけ"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Daulat+ki+chaat+%2F+%E0%A4%A6%E0%A5%8C%E0%A4%B2%E0%A4%A4+%E0%A4%95%E0%A5%80+%E0%A4%9A%E0%A4%BE%E0%A4%9F+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "thenationalnews.com",
     "url": "https://thenationalnews.com/news/asia/2025/01/10/postcard-from-delhi-the-snack-of-wealth-keeping-a-city-warm-in-winter"
    },
    {
     "name": "Wikipedia「Daulat ki chaat」",
     "url": "https://en.wikipedia.org/wiki/Daulat_ki_chaat"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "甘いもの",
   "lead": "日が昇ると溶けるので朝のうちに",
   "price": "35〜50ルピー（約60〜86円・2026年11月23日の換算）",
   "season": "冬だけ"
  },
  {
   "id": "nagori-halwa-bedmi",
   "name": "ナゴリ・ハルワとベドミ・プーリー",
   "local": {
    "text": "Nagori halwa & bedmi puri",
    "lang": "en"
   },
   "rank": 2,
   "line": "デリー",
   "body": "サクサクの小さな揚げ皿（ナゴリ）に熱いセモリナのハルワを詰める。豆入りの揚げパン（ベドミ・プーリー）は辛いじゃがいものカレーで食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "チャウリ・バザールの Shyam Sweets（8〜21:30）、シタラム・バザールの Ram Swaroop Halwai。1皿₹50〜150。"
    },
    {
     "label": "値段",
     "text": "50〜150ルピー（約86〜256円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Nagori+halwa+%26+bedmi+puri+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "oteats.outlooktraveller.com",
     "url": "https://oteats.outlooktraveller.com/features/guides/check-out-these-6-top-breakfast-places-in-old-delhi"
    },
    {
     "name": "chalbanjare.com",
     "url": "https://chalbanjare.com/delhi/things-to-do/best-street-food-in-chandni-chowk"
    },
    {
     "name": "Wikipedia「Halwa」",
     "url": "https://en.wikipedia.org/wiki/Halwa"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "朝ごはん",
   "lead": "チャウリ・バザールの路地で食べる朝の揚げ皿",
   "price": "50〜150ルピー（約86〜256円・2026年11月23日の換算）"
  },
  {
   "id": "kulfi-kuremal",
   "name": "クルフィ",
   "local": {
    "text": "Kulfi (Kuremal Mohan Lal)",
    "lang": "en"
   },
   "rank": 2,
   "line": "デリー",
   "body": "煮詰めた牛乳のアイス（クルフィ）を、くり抜いたマンゴー、オレンジ、ザクロなどに詰めて凍らせ、輪切りで出す。ジャムンやタマリンドの味もある。",
   "facts": [
    {
     "label": "どこで",
     "text": "チャウリ・バザールの Kuremal Mohan Lal Kulfi Wale（100年を超える店）。味によって₹70〜200。"
    },
    {
     "label": "値段",
     "text": "70〜200ルピー（約120〜342円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kulfi+%28Kuremal+Mohan+Lal%29+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "chalbanjare.com",
     "url": "https://chalbanjare.com/delhi/things-to-do/best-street-food-in-chandni-chowk"
    },
    {
     "name": "Wikipedia「Kulfi」",
     "url": "https://en.wikipedia.org/wiki/Kulfi"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "甘いもの",
   "lead": "くり抜いたマンゴーに詰めて凍らせる",
   "price": "70〜200ルピー（約120〜342円・2026年11月23日の換算）"
  },
  {
   "id": "mutton-korma-karims",
   "name": "マトン・コルマ",
   "local": {
    "text": "Mutton korma (Karim's)",
    "lang": "en"
   },
   "rank": 1,
   "line": "デリー",
   "body": "羊（ヤギ）を、ヨーグルトと揚げた玉ねぎ、香辛料で煮込んだ濃い茶色のカレー。油がたっぷり浮く。焼きたてのナンか薄いルマリ・ロティで食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ジャマー・マスジドのゲート1の路地の Karim's（1913年から。ムガルの宮廷の料理人の子孫が開いたとされる）。2人で₹900とする案内と₹1,600とする案内がある。"
    },
    {
     "label": "値段",
     "text": "450〜800ルピー（約770〜1,368円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Mutton+korma+%28Karim%27s%29+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "district.in",
     "url": "https://www.district.in/dining/ncr/karims-jama-masjid-jama-masjid-new-delhi"
    },
    {
     "name": "Wikipedia「Karim's」",
     "url": "https://en.wikipedia.org/wiki/Karim%27s"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "食堂",
   "lead": "ジャマー・マスジドの門の前の路地で",
   "price": "450〜800ルピー（約770〜1,368円・2026年11月23日の換算）"
  },
  {
   "id": "butter-chicken-moti-mahal",
   "name": "バターチキン",
   "local": {
    "text": "Butter chicken (Moti Mahal)",
    "lang": "en"
   },
   "rank": 1,
   "line": "デリー",
   "body": "タンドールで焼いた鶏を、トマトとバターとクリームの甘いソースで煮る。1950年代にモティ・マハルの厨房で生まれたとされるが、元祖を名乗る店はほかにもあり割れている。",
   "facts": [
    {
     "label": "どこで",
     "text": "ダリヤガンジの Moti Mahal。半皿₹370・1皿₹580とする記事と、半皿₹390・1皿₹600とする記事がある。"
    },
    {
     "label": "値段",
     "text": "370〜600ルピー（約633〜1,026円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Butter+chicken+%28Moti+Mahal%29+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "dfordelhi.in",
     "url": "https://www.dfordelhi.in/7-best-places-in-town-to-have-butter-chicken/"
    },
    {
     "name": "Wikipedia「Butter chicken」",
     "url": "https://en.wikipedia.org/wiki/Butter_chicken"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "食堂",
   "lead": "焼いた鶏をトマトとバターのソースで煮る",
   "price": "370〜600ルピー（約633〜1,026円・2026年11月23日の換算）"
  },
  {
   "id": "gajar-halwa",
   "name": "ガジャル・カ・ハルワ",
   "local": {
    "text": "Gajar ka halwa / गाजर का हलवा",
    "lang": "en"
   },
   "rank": 2,
   "line": "デリー",
   "body": "冬に出回る赤いにんじんをすりおろし、牛乳とギーと砂糖で何時間も煮詰める温かい甘いもの。上に乾かした乳（コヤ）とナッツをのせる。",
   "facts": [
    {
     "label": "どこで",
     "text": "チャウリ・バザールの Shyam Sweets、ファテープリの Meghraj Halwai。チトリ・カバルの Shereen Bhawan は白いにんじんの版を出し、100gで₹60（2022年の記事）。"
    },
    {
     "label": "値段",
     "text": "60ルピー（約103円・2026年11月23日の換算）"
    },
    {
     "label": "時期",
     "text": "冬だけ"
    }
   ],
   "marks": [
    {
     "kind": "season",
     "text": "冬だけ"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Gajar+ka+halwa+%2F+%E0%A4%97%E0%A4%BE%E0%A4%9C%E0%A4%B0+%E0%A4%95%E0%A4%BE+%E0%A4%B9%E0%A4%B2%E0%A4%B5%E0%A4%BE+%E3%83%87%E3%83%AA%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "oteats.outlooktraveller.com",
     "url": "https://oteats.outlooktraveller.com/features/guides/these-are-old-delhis-best-spots-for-some-piping-hot-halwa-this-winter"
    },
    {
     "name": "thedelhiwalla.blog",
     "url": "https://thedelhiwalla.blog/2022/01/20/city-food-white-carrot-halwa-sheeren-bhawan/"
    },
    {
     "name": "Wikipedia「Gajar ka halwa」",
     "url": "https://en.wikipedia.org/wiki/Gajar_ka_halwa"
    }
   ],
   "region": "north",
   "city": "デリー",
   "kind": "甘いもの",
   "lead": "冬の赤いにんじんを何時間も煮詰める",
   "price": "60ルピー（約103円・2026年11月23日の換算）",
   "season": "冬だけ"
  },
  {
   "id": "pyaaz-kachori",
   "name": "ピャーズ・カチョリ",
   "local": {
    "text": "Pyaaz kachori / प्याज़ कचौरी",
    "lang": "en"
   },
   "rank": 1,
   "line": "ジャイプル",
   "body": "香辛料で炒めた玉ねぎを詰め、低い温度でじっくり揚げたサクサクの丸い揚げもの。甘いタマリンドのチャツネをかける。",
   "facts": [
    {
     "label": "どこで",
     "text": "駅前通りの Rawat Mishthan Bhandar（青唐辛子の天ぷらのミルチ・バダも）。1個₹25。"
    },
    {
     "label": "値段",
     "text": "25ルピー（約43円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Pyaaz+kachori+%2F+%E0%A4%AA%E0%A5%8D%E0%A4%AF%E0%A4%BE%E0%A4%9C%E0%A4%BC+%E0%A4%95%E0%A4%9A%E0%A5%8C%E0%A4%B0%E0%A5%80+%E3%82%B8%E3%83%A3%E3%82%A4%E3%83%97%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "holidify.com",
     "url": "https://www.holidify.com/blog/street-food-in-jaipur"
    },
    {
     "name": "Wikipedia「Kachori」",
     "url": "https://en.wikipedia.org/wiki/Kachori"
    }
   ],
   "region": "north",
   "city": "ジャイプル",
   "kind": "朝ごはん",
   "lead": "1個25ルピーの玉ねぎ入りの揚げもの",
   "price": "25ルピー（約43円・2026年11月23日の換算）"
  },
  {
   "id": "dal-baati-churma",
   "name": "ダール・バーティ・チュルマ",
   "local": {
    "text": "Dal baati churma / दाल बाटी चूरमा",
    "lang": "en"
   },
   "rank": 1,
   "line": "ジャイプル",
   "body": "固く焼いた小麦の玉（バーティ）を割ってギーに浸し、5種の豆のダルと、砕いて砂糖とギーで和えた甘いチュルマを交互に食べる。ラージャスターンの料理。",
   "facts": [
    {
     "label": "どこで",
     "text": "ジョハリ・バザールの LMB（Laxmi Mishthan Bhandar）、Rawat の定食。₹150〜300とする個人のブログがある。"
    },
    {
     "label": "値段",
     "text": "150〜300ルピー（約256〜513円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Dal+baati+churma+%2F+%E0%A4%A6%E0%A4%BE%E0%A4%B2+%E0%A4%AC%E0%A4%BE%E0%A4%9F%E0%A5%80+%E0%A4%9A%E0%A5%82%E0%A4%B0%E0%A4%AE%E0%A4%BE+%E3%82%B8%E3%83%A3%E3%82%A4%E3%83%97%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "eazydiner.com",
     "url": "https://www.eazydiner.com/food-trends/famous-foods-to-eat-in-jaipur-and-where-to-find-them"
    },
    {
     "name": "Wikipedia「Rajasthani cuisine」",
     "url": "https://en.wikipedia.org/wiki/Rajasthani_cuisine"
    },
    {
     "name": "Wikipedia「Dal baati」",
     "url": "https://en.wikipedia.org/wiki/Dal_baati"
    }
   ],
   "region": "north",
   "city": "ジャイプル",
   "kind": "食堂",
   "lead": "固い小麦の玉を割ってギーに浸す",
   "price": "150〜300ルピー（約256〜513円・2026年11月23日の換算）"
  },
  {
   "id": "amritsari-kulcha",
   "name": "アムリトサリ・クルチャ",
   "local": {
    "text": "Amritsari kulcha / ਅੰਮ੍ਰਿਤਸਰੀ ਕੁਲਚਾ",
    "lang": "en"
   },
   "rank": 1,
   "line": "アムリトサル",
   "body": "じゃがいもや玉ねぎを詰めた平たいパンを、土窯（タンドール）の壁に張りつけて焼き、上でバターを溶かす。外はパリッとして中はほくほく。ひよこ豆のカレーと食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ランジット・アベニューの Kulcha Land（9〜17時）、Bhai Kulwant Singh。Kulcha Land は2人で約₹200。"
    },
    {
     "label": "値段",
     "text": "100ルピー（約171円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Amritsari+kulcha+%2F+%E0%A8%85%E0%A9%B0%E0%A8%AE%E0%A9%8D%E0%A8%B0%E0%A8%BF%E0%A8%A4%E0%A8%B8%E0%A8%B0%E0%A9%80+%E0%A8%95%E0%A9%81%E0%A8%B2%E0%A8%9A%E0%A8%BE+%E3%82%A2%E3%83%A0%E3%83%AA%E3%83%88%E3%82%B5%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "timeout.com",
     "url": "https://www.timeout.com/india/restaurants/amritsar-food-guide"
    },
    {
     "name": "Wikipedia「Kulcha」",
     "url": "https://en.wikipedia.org/wiki/Kulcha"
    }
   ],
   "region": "north",
   "city": "アムリトサル",
   "kind": "朝ごはん",
   "lead": "土窯の壁に張りつけて焼くじゃがいも入りのパン",
   "price": "100ルピー（約171円・2026年11月23日の換算）"
  },
  {
   "id": "golden-temple-langar",
   "name": "黄金寺院のランガル",
   "local": {
    "text": "Langar, Harmandir Sahib",
    "lang": "en"
   },
   "rank": 1,
   "line": "アムリトサル",
   "body": "床に並んで座ると、奉仕の人がロティ、ダル、野菜のカレー、甘いご飯を配る。宗教も国籍も問わず誰でも無料。皿洗いや野菜切りの奉仕にも加われる。頭を布で覆って入る。",
   "facts": [
    {
     "label": "どこで",
     "text": "黄金寺院（ハルマンディル・サーヒブ）のグル・カ・ランガル。24時間。1日5万〜10万食で、数は出どころで割れる。"
    },
    {
     "label": "値段",
     "text": "無料"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Langar%2C+Harmandir+Sahib+%E3%82%A2%E3%83%A0%E3%83%AA%E3%83%88%E3%82%B5%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "lonelyplanet.com",
     "url": "https://www.lonelyplanet.com/points-of-interest/guru-ka-langar/477922"
    },
    {
     "name": "sbs.com.au",
     "url": "https://www.sbs.com.au/food/article/the-24-7-kitchen-that-feeds-100-000-people-every-day/cyv65mxgd"
    },
    {
     "name": "Wikipedia「Langar (Sikhism)」",
     "url": "https://en.wikipedia.org/wiki/Langar_(Sikhism)"
    }
   ],
   "region": "north",
   "city": "アムリトサル",
   "kind": "食堂",
   "lead": "1日5万〜10万食を無料で出す寺の食堂",
   "price": "無料"
  },
  {
   "id": "amritsari-fish",
   "name": "アムリトサリ・フィッシュ",
   "local": {
    "text": "Amritsari fish",
    "lang": "en"
   },
   "rank": 2,
   "line": "アムリトサル",
   "body": "川魚（シンガラ）に、ひよこ豆の粉と香りの種アジョワンの衣を付けて二度揚げする。チャート・マサラとレモンを振る。寒い季節が旬とされる。",
   "facts": [
    {
     "label": "どこで",
     "text": "マジタ通りの Makhan Fish and Chicken Corner（1962年から）。1人₹250から。"
    },
    {
     "label": "値段",
     "text": "250ルピー（約428円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Amritsari+fish+%E3%82%A2%E3%83%A0%E3%83%AA%E3%83%88%E3%82%B5%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "timeout.com",
     "url": "https://www.timeout.com/india/restaurants/amritsar-food-guide"
    },
    {
     "name": "Wikipedia「Punjabi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Punjabi_cuisine"
    }
   ],
   "region": "north",
   "city": "アムリトサル",
   "kind": "屋台",
   "lead": "ひよこ豆の粉の衣で二度揚げする川魚",
   "price": "250ルピー（約428円・2026年11月23日の換算）"
  },
  {
   "id": "lassi-amritsar",
   "name": "ラッシー",
   "local": {
    "text": "Lassi (Ahuja Milk Bhandar)",
    "lang": "en"
   },
   "rank": 2,
   "line": "アムリトサル",
   "body": "大きな金属のコップになみなみ注いだラッシーに、白いバター（マッカン）の塊をのせる。サフラン入りもある。",
   "facts": [
    {
     "label": "どこで",
     "text": "ハティ・ゲートの Ahuja Milk Bhandar。2人で約₹100。"
    },
    {
     "label": "値段",
     "text": "50ルピー（約86円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Lassi+%28Ahuja+Milk+Bhandar%29+%E3%82%A2%E3%83%A0%E3%83%AA%E3%83%88%E3%82%B5%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "timeout.com",
     "url": "https://www.timeout.com/india/restaurants/amritsar-food-guide"
    },
    {
     "name": "Wikipedia「Punjabi cuisine」",
     "url": "https://en.wikipedia.org/wiki/Punjabi_cuisine"
    },
    {
     "name": "Wikipedia「Lassi」",
     "url": "https://en.wikipedia.org/wiki/Lassi"
    }
   ],
   "region": "north",
   "city": "アムリトサル",
   "kind": "飲みもの",
   "lead": "白いバターの塊が浮かぶ大きな一杯",
   "price": "50ルピー（約86円・2026年11月23日の換算）"
  },
  {
   "id": "dal-makhani-kesar",
   "name": "ダル・マカニ",
   "local": {
    "text": "Dal makhani (Kesar Da Dhaba)",
    "lang": "en"
   },
   "rank": 2,
   "line": "アムリトサル",
   "body": "黒いウラド豆とキドニー豆を長く煮込み、バターとクリームで仕上げる。ギーたっぷりのパラータと、素焼きの器のフィルニ（米のプリン）で締める。",
   "facts": [
    {
     "label": "どこで",
     "text": "チョーク・パシアンの Kesar Da Dhaba（旧市街の路地）。2人で₹450とする案内と₹500とする案内がある。"
    },
    {
     "label": "値段",
     "text": "225〜250ルピー（約385〜428円・2026年11月23日の換算）"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Dal+makhani+%28Kesar+Da+Dhaba%29+%E3%82%A2%E3%83%A0%E3%83%AA%E3%83%88%E3%82%B5%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "outlooktraveller.com",
     "url": "https://www.outlooktraveller.com/destinations/india/ot-travel-itinerary-a-2-day-foodie-itinerary-to-amritsar"
    },
    {
     "name": "Wikipedia「Dal makhani」",
     "url": "https://en.wikipedia.org/wiki/Dal_makhani"
    }
   ],
   "region": "north",
   "city": "アムリトサル",
   "kind": "食堂",
   "lead": "黄金寺院から歩いて15分の旧市街の路地で",
   "price": "225〜250ルピー（約385〜428円・2026年11月23日の換算）"
  },
  {
   "id": "sarson-saag-makki-roti",
   "name": "サルソン・ダ・サーグとマッキ・ディ・ロティ",
   "local": {
    "text": "Sarson da saag & makki di roti",
    "lang": "en"
   },
   "rank": 2,
   "line": "アムリトサル",
   "body": "からし菜を何時間も煮て潰した緑のサーグに白いバターをのせ、とうもろこしの粉の黄色いロティで食べる。パンジャーブの冬の家の味。",
   "facts": [
    {
     "label": "どこで",
     "text": "黄金寺院のすぐそばの Bharawan Da Dhaba（1912年から）、Kesar Da Dhaba。Bharawan は2人で₹500〜600。"
    },
    {
     "label": "値段",
     "text": "250〜300ルピー（約428〜513円・2026年11月23日の換算）"
    },
    {
     "label": "時期",
     "text": "冬だけ"
    }
   ],
   "marks": [
    {
     "kind": "season",
     "text": "冬だけ"
    }
   ],
   "kinds": [
    "north"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Sarson+da+saag+%26+makki+di+roti+%E3%82%A2%E3%83%A0%E3%83%AA%E3%83%88%E3%82%B5%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "deccanherald.com",
     "url": "https://www.deccanherald.com/lifestyle/food-and-drink/amritsar-on-a-plate-a-vegetarian-odyssey-from-sarson-da-saag-to-golden-temple-langar-3672086"
    },
    {
     "name": "curlytales.com",
     "url": "https://curlytales.com/from-sarson-ka-saag-to-kulcha-best-winter-food-trails-in-amritsar"
    },
    {
     "name": "district.in",
     "url": "https://www.district.in/dining/amritsar/bharawan-da-dhaba-town-hall"
    },
    {
     "name": "Wikipedia「Sarson da saag」",
     "url": "https://en.wikipedia.org/wiki/Sarson_da_saag"
    }
   ],
   "region": "north",
   "city": "アムリトサル",
   "kind": "食堂",
   "lead": "からし菜の煮込みに白いバターをのせる",
   "price": "250〜300ルピー（約428〜513円・2026年11月23日の換算）",
   "season": "冬だけ"
  },
  {
   "id": "kottu-roti",
   "name": "コットゥ・ロティ",
   "local": {
    "text": "Kottu roti / කොත්තු රොටි",
    "lang": "en"
   },
   "rank": 1,
   "line": "コロンボ",
   "body": "薄焼きのパン（ゴダンバ・ロティ）を、卵と野菜、鶏のカレーと一緒に、鉄板の上で2枚の鉄のへらで細かく刻みながら炒める。チーズ入りもある。",
   "facts": [
    {
     "label": "どこで",
     "text": "ゴール通りの Hotel de Pilawoos（深夜まで）、アルト・カデの夜の屋台。LKR 700〜1,200（2026年5月の記事）、900〜1,800（2025年9月の記事）。"
    },
    {
     "label": "値段",
     "text": "700〜1,800スリランカ・ルピー（約332〜855円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Kottu+roti+%2F+%E0%B6%9A%E0%B7%9C%E0%B6%AD%E0%B7%8A%E0%B6%AD%E0%B7%94+%E0%B6%BB%E0%B7%9C%E0%B6%A7%E0%B7%92+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "travelwithhello.com",
     "url": "https://www.travelwithhello.com/blog/sri-lanka-food-dining-guide"
    },
    {
     "name": "elanka.com.au",
     "url": "https://www.elanka.com.au/sri-lankan-street-food-guide-25-must-try-dishes-where-to-find-them-in-colombo-kandy-galle/"
    },
    {
     "name": "Wikipedia「Kottu」",
     "url": "https://en.wikipedia.org/wiki/Kottu"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "屋台",
   "lead": "鉄板を叩く音が夜の通りに響く",
   "price": "700〜1,800スリランカ・ルピー（約332〜855円・2026年11月9日の換算）"
  },
  {
   "id": "egg-hopper",
   "name": "エッグ・ホッパー",
   "local": {
    "text": "Biththara appa / බිත්තර ආප්ප",
    "lang": "en"
   },
   "rank": 1,
   "line": "コロンボ",
   "body": "米粉とココナッツミルクの発酵生地を小さな丸い鍋で回して焼き、真ん中に卵を落とす。唐辛子と玉ねぎの辛い薬味（ルヌ・ミリス）をのせて食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "コロンボ、キャンディ、ゴールの夕方のホッパーの屋台。1枚 LKR 50〜150（2026年5月の記事）。"
    },
    {
     "label": "値段",
     "text": "50〜150スリランカ・ルピー（約24〜71円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Biththara+appa+%2F+%E0%B6%B6%E0%B7%92%E0%B6%AD%E0%B7%8A%E0%B6%AD%E0%B6%BB+%E0%B6%86%E0%B6%B4%E0%B7%8A%E0%B6%B4+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "travelwithhello.com",
     "url": "https://www.travelwithhello.com/blog/sri-lanka-food-dining-guide"
    },
    {
     "name": "Wikipedia「Sri Lankan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Sri_Lankan_cuisine"
    },
    {
     "name": "Wikipedia「Appam」",
     "url": "https://en.wikipedia.org/wiki/Appam"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "屋台",
   "lead": "真ん中に卵を1個落とした夕方の一枚",
   "price": "50〜150スリランカ・ルピー（約24〜71円・2026年11月9日の換算）"
  },
  {
   "id": "string-hoppers",
   "name": "ストリング・ホッパー",
   "local": {
    "text": "Indiappa / ඉඳිආප්ප",
    "lang": "en"
   },
   "rank": 2,
   "line": "コロンボ",
   "body": "米粉の生地を細く押し出して小さな鳥の巣の形に蒸す。ココナッツミルクの汁（キリ・ホディ）と、ココナッツの辛い和えもの（ポル・サンボル）で食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "市場の近くの朝の屋台、宿の朝ごはん。軽食は LKR 200〜800（2025年9月の記事）。"
    },
    {
     "label": "値段",
     "text": "200〜800スリランカ・ルピー（約95〜380円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Indiappa+%2F+%E0%B6%89%E0%B6%B3%E0%B7%92%E0%B6%86%E0%B6%B4%E0%B7%8A%E0%B6%B4+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "elanka.com.au",
     "url": "https://www.elanka.com.au/sri-lankan-street-food-guide-25-must-try-dishes-where-to-find-them-in-colombo-kandy-galle/"
    },
    {
     "name": "Wikipedia「Sri Lankan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Sri_Lankan_cuisine"
    },
    {
     "name": "Wikipedia「Idiyappam」",
     "url": "https://en.wikipedia.org/wiki/Idiyappam"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "朝ごはん",
   "lead": "米粉の細い麺を小さな巣の形に蒸す",
   "price": "200〜800スリランカ・ルピー（約95〜380円・2026年11月9日の換算）"
  },
  {
   "id": "rice-and-curry",
   "name": "ライス・アンド・カリー",
   "local": {
    "text": "Bath saha curry / බත් සහ කරි",
    "lang": "en"
   },
   "rank": 1,
   "line": "コロンボ",
   "body": "ご飯を真ん中に、魚のカレー、豆のカレー（パリップ）、青菜の和えもの（マッルン）、なす、カシューナッツなど小さなおかずを何品も並べる。手で混ぜて食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "街の食堂（ホテルと呼ばれる）の昼。LKR 300〜600（2026年5月の記事）。"
    },
    {
     "label": "値段",
     "text": "300〜600スリランカ・ルピー（約142〜285円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Bath+saha+curry+%2F+%E0%B6%B6%E0%B6%AD%E0%B7%8A+%E0%B7%83%E0%B7%84+%E0%B6%9A%E0%B6%BB%E0%B7%92+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "travelwithhello.com",
     "url": "https://www.travelwithhello.com/blog/sri-lanka-food-dining-guide"
    },
    {
     "name": "srilanka.travel",
     "url": "https://srilanka.travel/culinary-tourism/"
    },
    {
     "name": "Wikipedia「Rice and curry」",
     "url": "https://en.wikipedia.org/wiki/Rice_and_curry"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "食堂",
   "lead": "1皿300〜600ルピーの昼の食堂",
   "price": "300〜600スリランカ・ルピー（約142〜285円・2026年11月9日の換算）"
  },
  {
   "id": "isso-wade",
   "name": "イッソ・ワデー",
   "local": {
    "text": "Isso wade / ඉස්සෝ වඩේ",
    "lang": "en"
   },
   "rank": 2,
   "line": "コロンボ",
   "body": "レンズ豆の生地に丸ごとのエビを2〜3尾のせて揚げる。屋台の人が半分に割り、玉ねぎと唐辛子のソースをかけてくれる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ゴール・フェイス・グリーンの屋台。1個 LKR 100〜150、100〜200、50〜100と記事で割れる。"
    },
    {
     "label": "値段",
     "text": "50〜200スリランカ・ルピー（約24〜95円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Isso+wade+%2F+%E0%B6%89%E0%B7%83%E0%B7%8A%E0%B7%83%E0%B7%9D+%E0%B7%80%E0%B6%A9%E0%B7%9A+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "lonelyplanet.com",
     "url": "https://www.lonelyplanet.com/articles/what-to-eat-and-drink-in-sri-lanka"
    },
    {
     "name": "elanka.com.au",
     "url": "https://www.elanka.com.au/sri-lankan-street-food-guide-25-must-try-dishes-where-to-find-them-in-colombo-kandy-galle/"
    },
    {
     "name": "Wikipedia「Vada (food)」",
     "url": "https://en.wikipedia.org/wiki/Vada_(food)"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "屋台",
   "lead": "夕暮れのゴール・フェイスで揚げたてを",
   "price": "50〜200スリランカ・ルピー（約24〜95円・2026年11月9日の換算）"
  },
  {
   "id": "short-eats",
   "name": "ショート・イーツ",
   "local": {
    "text": "Short eats (fish bun, patties, rolls)",
    "lang": "en"
   },
   "rank": 2,
   "line": "コロンボ",
   "body": "魚のカレーを詰めた三角のパン（フィッシュ・バン）、パン粉で揚げたロール、パティ、カトレットなどを皿に盛って出し、食べた分だけ払う。",
   "facts": [
    {
     "label": "どこで",
     "text": "ペター地区の軽食のカウンター、駅やバス停の近くのパン屋。1個 LKR 80〜250（2026年5月の記事）。"
    },
    {
     "label": "値段",
     "text": "80〜250スリランカ・ルピー（約38〜119円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Short+eats+%28fish+bun%2C+patties%2C+rolls%29+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "travelwithhello.com",
     "url": "https://www.travelwithhello.com/blog/sri-lanka-food-dining-guide"
    },
    {
     "name": "Wikipedia「Short eat」",
     "url": "https://en.wikipedia.org/wiki/Short_eat"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "屋台",
   "lead": "食べた分だけ払う皿盛りの軽食",
   "price": "80〜250スリランカ・ルピー（約38〜119円・2026年11月9日の換算）"
  },
  {
   "id": "lamprais",
   "name": "ランプライス",
   "local": {
    "text": "Lamprais",
    "lang": "en"
   },
   "rank": 2,
   "line": "コロンボ",
   "body": "肉の出汁で炊いたご飯、肉のカレー、ゆで卵、魚のカツ（フリカデル）、なすの甘い煮もの、エビのペーストをバナナの葉で包んで焼く。伝統の版は豚と牛が入るので、鶏だけの版を頼む。",
   "facts": [
    {
     "label": "どこで",
     "text": "Dutch Burgher Union の VOC Café（鶏だけの版と混ぜた肉の版がある）。食事で LKR 2,000未満とする案内と、鶏の版の宅配で LKR 600 とする記事がある。"
    },
    {
     "label": "値段",
     "text": "600〜2,000スリランカ・ルピー（約285〜950円・2026年11月9日の換算）"
    }
   ],
   "flags": {
    "beef": true,
    "pork": true
   },
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Lamprais+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "yamu.lk",
     "url": "https://www.yamu.lk/blog/yamus-favourite-lamprais-in-colombo"
    },
    {
     "name": "Wikipedia「Lamprais」",
     "url": "https://en.wikipedia.org/wiki/Lamprais"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "食堂",
   "lead": "バナナの葉で包んで焼くオランダ系の料理",
   "price": "600〜2,000スリランカ・ルピー（約285〜950円・2026年11月9日の換算）"
  },
  {
   "id": "pol-roti",
   "name": "ポル・ロティ",
   "local": {
    "text": "Pol roti / පොල් රොටි",
    "lang": "en"
   },
   "rank": 2,
   "line": "コロンボ",
   "body": "小麦粉に削ったココナッツと青唐辛子、玉ねぎを混ぜて鉄板で焼く。赤唐辛子と玉ねぎとライムをすりつぶした辛い薬味（ルヌ・ミリス）をのせる。",
   "facts": [
    {
     "label": "どこで",
     "text": "道ばたの鉄板の屋台。軽食は LKR 200〜800（2025年9月の記事）。"
    },
    {
     "label": "値段",
     "text": "200〜800スリランカ・ルピー（約95〜380円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Pol+roti+%2F+%E0%B6%B4%E0%B7%9C%E0%B6%BD%E0%B7%8A+%E0%B6%BB%E0%B7%9C%E0%B6%A7%E0%B7%92+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "elanka.com.au",
     "url": "https://www.elanka.com.au/sri-lankan-street-food-guide-25-must-try-dishes-where-to-find-them-in-colombo-kandy-galle/"
    },
    {
     "name": "Wikipedia「Sri Lankan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Sri_Lankan_cuisine"
    },
    {
     "name": "Wikipedia「Roti」",
     "url": "https://en.wikipedia.org/wiki/Roti"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "朝ごはん",
   "lead": "道ばたの鉄板で焼くココナッツ入りの平焼き",
   "price": "200〜800スリランカ・ルピー（約95〜380円・2026年11月9日の換算）"
  },
  {
   "id": "srilanka-biryani",
   "name": "スリランカのビリヤニ",
   "local": {
    "text": "Buriyani",
    "lang": "en"
   },
   "rank": 2,
   "line": "コロンボ",
   "body": "バスマティ米をギーで炊き、肉とじゃがいも、ゆで卵を合わせて、ローズウォーターで香りを付ける。肉は牛か鶏が多い。スリランカのムスリム（ムーア人）の料理で、結婚式や祭りに出る。",
   "facts": [
    {
     "label": "どこで",
     "text": "コロンボ10のパンチクァッテ通りの Hotel De Buhari、コロンボ6の Chana's。コットゥやビリヤニの1皿は LKR 900〜1,800（2025年9月の記事）。"
    },
    {
     "label": "値段",
     "text": "900〜1,800スリランカ・ルピー（約428〜855円・2026年11月9日の換算）"
    }
   ],
   "flags": {
    "beef": true
   },
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Buriyani+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "sailanmuslim.com",
     "url": "https://sailanmuslim.com/?p=8136"
    },
    {
     "name": "yamu.lk",
     "url": "https://www.yamu.lk/trending/culinary-communities/"
    },
    {
     "name": "yamu.lk",
     "url": "https://www.yamu.lk/blog/yamus-top-5-biriyanis"
    },
    {
     "name": "elanka.com.au",
     "url": "https://www.elanka.com.au/sri-lankan-street-food-guide-25-must-try-dishes-where-to-find-them-in-colombo-kandy-galle/"
    },
    {
     "name": "Wikipedia「Biryani」",
     "url": "https://en.wikipedia.org/wiki/Biryani"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "食堂",
   "lead": "ムスリムの祝いの席に出るローズウォーターの香り",
   "price": "900〜1,800スリランカ・ルピー（約428〜855円・2026年11月9日の換算）"
  },
  {
   "id": "watalappan",
   "name": "ワタラッパン",
   "local": {
    "text": "Watalappan / වටලප්පන්",
    "lang": "en"
   },
   "rank": 2,
   "line": "コロンボ",
   "body": "ココナッツミルク、卵、キトゥル椰子の黒糖、カルダモン、ナツメグを合わせて蒸したプリン。カシューナッツをのせる。マレー系の人が持ち込み、ムスリムのイードの菓子になった。",
   "facts": [
    {
     "label": "どこで",
     "text": "甘いものの屋台、小さなデザートのカウンター。軽食は LKR 200〜800（2025年9月の記事）。"
    },
    {
     "label": "値段",
     "text": "200〜800スリランカ・ルピー（約95〜380円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Watalappan+%2F+%E0%B7%80%E0%B6%A7%E0%B6%BD%E0%B6%B4%E0%B7%8A%E0%B6%B4%E0%B6%B1%E0%B7%8A+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "elanka.com.au",
     "url": "https://www.elanka.com.au/sri-lankan-street-food-guide-25-must-try-dishes-where-to-find-them-in-colombo-kandy-galle/"
    },
    {
     "name": "Wikipedia「Watalappam」",
     "url": "https://en.wikipedia.org/wiki/Watalappam"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "甘いもの",
   "lead": "キトゥルの黒糖で蒸す黒いプリン",
   "price": "200〜800スリランカ・ルピー（約95〜380円・2026年11月9日の換算）"
  },
  {
   "id": "ministry-of-crab",
   "name": "マッドクラブ",
   "local": {
    "text": "Mud crab (Ministry of Crab)",
    "lang": "en"
   },
   "rank": 1,
   "line": "コロンボ",
   "body": "スリランカのラグーンで獲れる大きなマッドクラブを、ガーリック・チリや黒胡椒などの味で丸ごと料理する。蟹は重さで選ぶ。",
   "facts": [
    {
     "label": "どこで",
     "text": "旧オランダ病院の建物の Ministry of Crab（満月の祝日は休み。予約が要る。昼の営業は12月と1月だけとする案内がある）。夕食 LKR 4,500からとする古い案内と、1人約60米ドルとする案内がある。"
    },
    {
     "label": "値段",
     "text": "4,500〜18,000スリランカ・ルピー（約2,138〜8,550円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Mud+crab+%28Ministry+of+Crab%29+%E3%82%B3%E3%83%AD%E3%83%B3%E3%83%9C&hl=ja",
   "src": [
    {
     "name": "timeout.com",
     "url": "https://www.timeout.com/sri-lanka/restaurants-and-cafes/ministry-of-crab"
    },
    {
     "name": "Wikipedia「Dharshan Munidasa」",
     "url": "https://en.wikipedia.org/wiki/Dharshan_Munidasa"
    }
   ],
   "region": "srilanka",
   "city": "コロンボ",
   "kind": "食堂",
   "lead": "重さで選ぶ旧オランダ病院の店の蟹",
   "price": "4,500〜18,000スリランカ・ルピー（約2,138〜8,550円・2026年11月9日の換算）"
  },
  {
   "id": "ceylon-tea",
   "name": "セイロン・ティー",
   "local": {
    "text": "Ceylon tea / තේ",
    "lang": "en"
   },
   "rank": 2,
   "line": "キャンディ",
   "body": "キャンディのまわりの丘の紅茶工場を見学して、その場で淹れた紅茶を飲む。街では粉ミルクで作るミルクティー（キリ・テー）と、砂糖をたっぷり入れたプレーン・ティーが毎日の一杯。",
   "facts": [
    {
     "label": "どこで",
     "text": "キャンディのまわりの紅茶工場と街の茶屋。茶屋のミルクティーは1杯 LKR 100。"
    },
    {
     "label": "値段",
     "text": "100スリランカ・ルピー（約48円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Ceylon+tea+%2F+%E0%B6%AD%E0%B7%9A+%E3%82%AD%E3%83%A3%E3%83%B3%E3%83%87%E3%82%A3&hl=ja",
   "src": [
    {
     "name": "reddottours.com",
     "url": "https://www.reddottours.com/sri-lanka-activities/food-and-drink-in-kandy"
    },
    {
     "name": "adaderana.lk",
     "url": "https://adaderana.lk/news/81313/price-of-cup-of-milk-tea-hits-rs-100"
    },
    {
     "name": "hungrylankan.com",
     "url": "https://www.hungrylankan.com/recipes/sri-lankan-milk-tea/"
    },
    {
     "name": "Wikipedia「Sri Lankan tea」",
     "url": "https://en.wikipedia.org/wiki/Sri_Lankan_tea"
    }
   ],
   "region": "srilanka",
   "city": "キャンディ",
   "kind": "飲みもの",
   "lead": "丘の上の紅茶工場で淹れたての一杯",
   "price": "100スリランカ・ルピー（約48円・2026年11月9日の換算）"
  },
  {
   "id": "ambul-thiyal",
   "name": "アンブル・ティヤル",
   "local": {
    "text": "Ambul thiyal / ඇඹුල් තියල්",
    "lang": "en"
   },
   "rank": 1,
   "line": "ゴール",
   "body": "マグロを、黒くて酸っぱい果実ゴラカと黒胡椒で、水気が無くなるまで煮詰める。日持ちするように作る南部の料理。",
   "facts": [
    {
     "label": "どこで",
     "text": "ゴールとミリッサの海辺の食堂。魚とエビのカレーは中くらいの店で LKR 1,500〜3,000（2026年5月の記事）。"
    },
    {
     "label": "値段",
     "text": "1,500〜3,000スリランカ・ルピー（約712〜1,425円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Ambul+thiyal+%2F+%E0%B6%87%E0%B6%B9%E0%B7%94%E0%B6%BD%E0%B7%8A+%E0%B6%AD%E0%B7%92%E0%B6%BA%E0%B6%BD%E0%B7%8A+%E3%82%B4%E3%83%BC%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "roughguides.com",
     "url": "https://www.roughguides.com/sri-lanka/best-food/"
    },
    {
     "name": "travelwithhello.com",
     "url": "https://www.travelwithhello.com/blog/sri-lanka-food-dining-guide"
    },
    {
     "name": "Wikipedia「Sri Lankan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Sri_Lankan_cuisine"
    }
   ],
   "region": "srilanka",
   "city": "ゴール",
   "kind": "食堂",
   "lead": "ゴラカの酸味で煮詰めるマグロ",
   "price": "1,500〜3,000スリランカ・ルピー（約712〜1,425円・2026年11月9日の換算）"
  },
  {
   "id": "jaffna-crab-curry",
   "name": "ジャフナ・クラブ・カレー",
   "local": {
    "text": "Jaffna nandu kari / நண்டுக் கறி",
    "lang": "en"
   },
   "rank": 1,
   "line": "ジャフナ",
   "body": "ラグーンの蟹を、焙煎したジャフナのカレー粉とモリンガの葉、タマリンドで煮る。真っ赤で辛い。殻ごと手で食べる。",
   "facts": [
    {
     "label": "どこで",
     "text": "ジャフナの Green Grass Hotel、Cosy Restaurant。値段は蟹の大きさで変わり、コロンボの店で LKR 2,900から。"
    },
    {
     "label": "値段",
     "text": "2,900スリランカ・ルピー（約1,378円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Jaffna+nandu+kari+%2F+%E0%AE%A8%E0%AE%A3%E0%AF%8D%E0%AE%9F%E0%AF%81%E0%AE%95%E0%AF%8D+%E0%AE%95%E0%AE%B1%E0%AE%BF+%E3%82%B8%E3%83%A3%E3%83%95%E3%83%8A&hl=ja",
   "src": [
    {
     "name": "nationalgeographic.com",
     "url": "https://www.nationalgeographic.com/travel/article/eat-in-jaffna-sri-lankas-crab-curry-capital-tamil-food"
    },
    {
     "name": "yamu.lk",
     "url": "https://www.yamu.lk/trending/feasting-the-crawler-6-places-to-satisfy-your-crab-craving/"
    },
    {
     "name": "Wikipedia「Jaffna crab curry」",
     "url": "https://en.wikipedia.org/wiki/Jaffna_crab_curry"
    }
   ],
   "region": "srilanka",
   "city": "ジャフナ",
   "kind": "食堂",
   "lead": "焙煎したジャフナのカレー粉で煮る真っ赤な蟹",
   "price": "2,900スリランカ・ルピー（約1,378円・2026年11月9日の換算）"
  },
  {
   "id": "rio-ice-cream",
   "name": "リオ・アイスクリーム",
   "local": {
    "text": "Rio Ice Cream (Jaffna)",
    "lang": "en"
   },
   "rank": 2,
   "line": "ジャフナ",
   "body": "ウッドアップル、パルミラ、マンゴーなどの味のアイスを、ゼリーや果物と背の高いグラスに重ねる。とても甘い。",
   "facts": [
    {
     "label": "どこで",
     "text": "ナルール・カンダスワミ寺院の近くのスタンリー通りの Rio Ice Cream。並びに Lingan もある。ヘーゼルナッツの1杯で LKR 350 とする旅行記がある。"
    },
    {
     "label": "値段",
     "text": "350スリランカ・ルピー（約166円・2026年11月9日の換算）"
    }
   ],
   "kinds": [
    "srilanka"
   ],
   "maps": "https://www.google.com/maps/search/?api=1&query=Rio+Ice+Cream+%28Jaffna%29+%E3%82%B8%E3%83%A3%E3%83%95%E3%83%8A&hl=ja",
   "src": [
    {
     "name": "traveltriangle.com",
     "url": "https://traveltriangle.com/blog/restaurants-in-jaffna"
    },
    {
     "name": "Wikipedia「Jaffna」",
     "url": "https://en.wikipedia.org/wiki/Jaffna"
    }
   ],
   "region": "srilanka",
   "city": "ジャフナ",
   "kind": "甘いもの",
   "lead": "ナルール寺院の近くの店の背の高いサンデー",
   "price": "350スリランカ・ルピー（約166円・2026年11月9日の換算）"
  }
 ],
 "route": [
  {
   "city": "ムンバイ",
   "region": "west",
   "lat": 19.054999,
   "lon": 72.869203
  },
  {
   "city": "ゴア",
   "region": "west",
   "lat": 15.498995,
   "lon": 73.828214
  },
  {
   "city": "コーチ",
   "region": "south",
   "lat": 9.967903,
   "lon": 76.244438
  },
  {
   "city": "マドゥライ",
   "region": "south",
   "lat": 9.926115,
   "lon": 78.114098
  },
  {
   "city": "チェンナイ",
   "region": "south",
   "lat": 13.080091,
   "lon": 80.280798
  },
  {
   "city": "ハイデラバード",
   "region": "south",
   "lat": 17.360589,
   "lon": 78.474061
  },
  {
   "city": "コルカタ",
   "region": "east",
   "lat": 22.572646,
   "lon": 88.363895
  },
  {
   "city": "バラナシ",
   "region": "north",
   "lat": 25.335649,
   "lon": 83.007629
  },
  {
   "city": "ラクナウ",
   "region": "north",
   "lat": 26.8381,
   "lon": 80.9346
  },
  {
   "city": "アーグラ",
   "region": "north",
   "lat": 27.175255,
   "lon": 78.009816
  },
  {
   "city": "デリー",
   "region": "north",
   "lat": 28.613895,
   "lon": 77.209006
  },
  {
   "city": "アムリトサル",
   "region": "north",
   "lat": 31.635666,
   "lon": 74.87875
  },
  {
   "city": "コロンボ",
   "region": "srilanka",
   "lat": 6.938861,
   "lon": 79.854201
  }
 ],
 "routeDraft": true,
 "sights": [
  {
   "id": "dabbawala",
   "name": "ムンバイのダッバーワーラー",
   "lead": "1日20万個の弁当を運ぶ人たち",
   "what": "約5,000人で、家で作った弁当を1日20万個、職場へ運ぶ。チャーチゲート駅の前の歩道で仕分けが慌ただしくなるのは、平日の11時から正午ごろ。",
   "price": "見るだけなら無料。ツアーは平日の昼だけで、公認の協会を通す",
   "maps": "https://www.google.com/maps/search/?api=1&query=%E3%83%A0%E3%83%B3%E3%83%90%E3%82%A4%E3%81%AE%E3%83%80%E3%83%83%E3%83%90%E3%83%BC%E3%83%AF%E3%83%BC%E3%83%A9%E3%83%BC&hl=ja",
   "src": [
    {
     "name": "atlasobscura.com",
     "url": "https://atlasobscura.com/articles/how-mumbais-dabbawalas-deliver-200000-meals"
    },
    {
     "name": "Wikipedia「Dabbawala」",
     "url": "https://en.wikipedia.org/wiki/Dabbawala"
    },
    {
     "name": "openstreetmap.org",
     "url": "https://www.openstreetmap.org/node/4260136290"
    }
   ]
  },
  {
   "id": "varanasi-ghats",
   "name": "バラナシのガート",
   "lead": "夕方のダシャーシュワメード・ガートの火の儀式",
   "what": "ガンジス川の岸に石段（ガート）が並ぶ。朝はボートから沐浴の人を見て、夕方はダシャーシュワメード・ガートの火の儀式（アールティ）を見る。裏の路地にチャイとラッシーの小さな店が並ぶ。",
   "price": "アールティは無料。ボートは交渉で1人1時間₹50前後とする古い記述がある",
   "maps": "https://www.google.com/maps/search/?api=1&query=%E3%83%90%E3%83%A9%E3%83%8A%E3%82%B7%E3%81%AE%E3%82%AC%E3%83%BC%E3%83%88&hl=ja",
   "src": [
    {
     "name": "en.wikivoyage.org",
     "url": "https://en.wikivoyage.org/wiki/Varanasi"
    },
    {
     "name": "openstreetmap.org",
     "url": "https://www.openstreetmap.org/node/1538127118"
    }
   ]
  },
  {
   "id": "taj-mahal",
   "name": "タージ・マハル",
   "lead": "日の出の30分前に門が開く",
   "what": "ムガルの皇帝が妃のために建てた白い大理石の霊廟。日の出の30分前に開き、朝いちばんは人が少ない。西門がいちばん混み、東門と南門はすく。金曜は休み。",
   "price": "外国人₹1,100（約1,900円）。霊廟の中に入るなら₹200を足す。金曜休み",
   "maps": "https://www.google.com/maps/search/?api=1&query=%E3%82%BF%E3%83%BC%E3%82%B8%E3%83%BB%E3%83%9E%E3%83%8F%E3%83%AB&hl=ja",
   "src": [
    {
     "name": "tajmahal.gov.in",
     "url": "https://tajmahal.gov.in/visiting-hours.aspx"
    },
    {
     "name": "en.wikivoyage.org",
     "url": "https://en.wikivoyage.org/wiki/Agra/Taj_Mahal"
    },
    {
     "name": "Wikipedia「Taj Mahal」",
     "url": "https://en.wikipedia.org/wiki/Taj_Mahal"
    }
   ]
  },
  {
   "id": "golden-temple",
   "name": "黄金寺院",
   "lead": "24時間開いている無料の食堂",
   "what": "シク教の聖地。境内のランガル（無料の食堂）は24時間開いていて、1日5万〜10万食を出す。チャパティを丸める奉仕や皿洗いに加われる。夜は金色の寺が明かりに照らされる。",
   "price": "無料（寄付は任意）",
   "maps": "https://www.google.com/maps/search/?api=1&query=%E9%BB%84%E9%87%91%E5%AF%BA%E9%99%A2&hl=ja",
   "src": [
    {
     "name": "en.wikivoyage.org",
     "url": "https://en.wikivoyage.org/wiki/Amritsar"
    },
    {
     "name": "sbs.com.au",
     "url": "https://www.sbs.com.au/food/article/the-24-7-kitchen-that-feeds-100-000-people-every-day/cyv65mxgd"
    },
    {
     "name": "Wikipedia「Golden Temple」",
     "url": "https://en.wikipedia.org/wiki/Golden_Temple"
    }
   ]
  },
  {
   "id": "sigiriya",
   "name": "シーギリヤ",
   "lead": "平地から突き出た岩の上の王宮の跡",
   "what": "平地から突き出た大きな岩の上に残る、5世紀の王宮の跡。窓口は7時から17時。隣のピドゥランガラ岩から眺める人もいる。",
   "price": "外国人36米ドル（約5,700円）とする案内が多く、30ドル・35ドルとする案内もあり割れる",
   "maps": "https://www.google.com/maps/search/?api=1&query=%E3%82%B7%E3%83%BC%E3%82%AE%E3%83%AA%E3%83%A4&hl=ja",
   "src": [
    {
     "name": "travelcostcalculator.org",
     "url": "https://travelcostcalculator.org/unesco/ancient-city-of-sigiriya"
    },
    {
     "name": "ccf.gov.lk",
     "url": "https://ccf.gov.lk/vsl/tickets"
    },
    {
     "name": "wheretarawent.com",
     "url": "https://wheretarawent.com/blog/sigiriya-or-pidurangala-hike-sri-lanka"
    },
    {
     "name": "Wikipedia「Sigiriya」",
     "url": "https://en.wikipedia.org/wiki/Sigiriya"
    }
   ]
  }
 ],
 "tips": [
  {
   "id": "hot",
   "title": "目の前で揚げたものを熱いうちに",
   "body": "目の前で火を通して、熱いまま出てくるものがいちばん安全とされる。作り置きで冷めた揚げものや菓子は後回しにする。",
   "src": [
    {
     "name": "cdc.gov",
     "url": "https://cdc.gov/yellow-book/hcp/preparing-international-travelers/food-and-water-precautions-for-travelers.html"
    },
    {
     "name": "travelhealthpro.org.uk",
     "url": "https://travelhealthpro.org.uk/factsheets/food-and-water-hygiene"
    },
    {
     "name": "en.wikivoyage.org",
     "url": "https://en.wikivoyage.org/wiki/India"
    }
   ]
  },
  {
   "id": "water-ice",
   "title": "水と氷は封の切れていない瓶で",
   "body": "インドの水道の水は飲む水に向かない。氷も、安全な水で作ったと分からなければ避ける。ボトルは封が切れていないかを見る。駅では鉄道の Rail Neer を買う。",
   "src": [
    {
     "name": "forth.go.jp",
     "url": "https://www.forth.go.jp/destinations/country/india.html"
    },
    {
     "name": "cdc.gov",
     "url": "https://cdc.gov/yellow-book/hcp/preparing-international-travelers/food-and-water-precautions-for-travelers.html"
    },
    {
     "name": "en.wikivoyage.org",
     "url": "https://en.wikivoyage.org/wiki/India"
    }
   ]
  },
  {
   "id": "fruit",
   "title": "切った果物と生のジュースは避けよう",
   "body": "自分で洗ってむいた果物は安全とされる。屋台で切ってある果物や、火を通していないジュースは避ける。",
   "src": [
    {
     "name": "cdc.gov",
     "url": "https://cdc.gov/yellow-book/hcp/preparing-international-travelers/food-and-water-precautions-for-travelers.html"
    },
    {
     "name": "forth.go.jp",
     "url": "https://www.forth.go.jp/destinations/country/india.html"
    }
   ]
  },
  {
   "id": "panipuri-water",
   "title": "パニプリの水は火を通していない水",
   "body": "パニプリの中の水は火を通していない。2022年にテランガーナ州の保健の責任者は、腸チフスの広がりを受けて屋台に安全な水を使うよう求めた。旅行者向けの案内には、数日慣れてから食べるよう書いたものがある。",
   "src": [
    {
     "name": "weather.com",
     "url": "https://weather.com/en-IN/india/health/news/2022-07-13-pani-puri-blamed-for-typhoid-outbreak-in-telangana"
    },
    {
     "name": "hostelworld.com",
     "url": "https://www.hostelworld.com/blog/?p=1328746"
    }
   ]
  },
  {
   "id": "dairy",
   "title": "火を通していない乳の菓子は少しずつ",
   "body": "殺菌していない乳でできたものは傷みやすい。冬だけの牛乳の泡のお菓子は、火を通さない牛乳とクリームを泡立てて作る。",
   "src": [
    {
     "name": "cdc.gov",
     "url": "https://cdc.gov/yellow-book/hcp/preparing-international-travelers/food-and-water-precautions-for-travelers.html"
    },
    {
     "name": "Wikipedia「Daulat ki chaat」",
     "url": "https://en.wikipedia.org/wiki/Daulat_ki_chaat"
    }
   ]
  },
  {
   "id": "hands",
   "title": "食べる前に手を洗う",
   "body": "石けんが無ければ、アルコール60%以上の消毒液を使う。体調のことは厚生労働省検疫所（FORTH）のインドの頁を見る。",
   "src": [
    {
     "name": "wwwnc.cdc.gov",
     "url": "https://wwwnc.cdc.gov/travel/destinations/traveler/none/india"
    },
    {
     "name": "forth.go.jp",
     "url": "https://www.forth.go.jp/destinations/country/india.html"
    }
   ]
  }
 ],
 "faq": [
  {
   "q": "マトンとは何の肉？",
   "a": "インドでマトンと書いてあれば、たいていヤギの肉。英語では成長した羊の肉のことだが、南アジアではヤギを指すことが多い。",
   "src": [
    {
     "name": "Wikipedia「Lamb and mutton」",
     "url": "https://en.wikipedia.org/wiki/Lamb_and_mutton"
    }
   ]
  },
  {
   "q": "インドのカレーは地域でどう違う？",
   "a": "北は小麦のロティとギー、西は落花生油とパオ、東は米とからし油、南は米とココナッツ油。スリランカは焙煎したカレー粉と干し魚でうま味を出す。",
   "src": [
    {
     "name": "Wikipedia「Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Indian_cuisine"
    },
    {
     "name": "Wikipedia「Sri Lankan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Sri_Lankan_cuisine"
    }
   ]
  },
  {
   "q": "ナンはインドで毎日食べる？",
   "a": "北インドの毎日の主食は全粒粉のロティ。ナンは発酵させた生地を窯（タンドール）で焼くパン。南インドと東インドは米が主食。",
   "src": [
    {
     "name": "Wikipedia「Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Indian_cuisine"
    },
    {
     "name": "Wikipedia「Naan」",
     "url": "https://en.wikipedia.org/wiki/Naan"
    }
   ]
  },
  {
   "q": "インドで豚肉や牛肉は食べられる？",
   "a": "ヒンドゥー教徒の多くは牛を、ムスリムは豚を食べないので、インドの肉の主役は鶏とヤギ。ゴアのカトリックの料理には豚のヴィンダルーがあり、ケーララには牛肉の炒め煮がある。スリランカでは豚も牛も食べる。",
   "src": [
    {
     "name": "Wikipedia「Indian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Indian_cuisine"
    },
    {
     "name": "Wikipedia「Goan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Goan_cuisine"
    },
    {
     "name": "Wikipedia「Kerala cuisine」",
     "url": "https://en.wikipedia.org/wiki/Kerala_cuisine"
    },
    {
     "name": "Wikipedia「Sri Lankan cuisine」",
     "url": "https://en.wikipedia.org/wiki/Sri_Lankan_cuisine"
    }
   ]
  },
  {
   "q": "ビリヤニとは？",
   "a": "ヨーグルトに漬けた肉と長粒米を重ねて蒸す炊き込みご飯。街ごとに米の粒や作りかたが違い、ハイデラバード、ラクナウ、コルカタなど街の名前で呼ばれる。",
   "src": [
    {
     "name": "Wikipedia「Biryani」",
     "url": "https://en.wikipedia.org/wiki/Biryani"
    }
   ]
  }
 ],
 "hash": "06106dd9ff77"
}
/* ここまで */;
