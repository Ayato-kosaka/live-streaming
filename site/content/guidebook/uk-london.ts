/**
 * ロンドンのガイドブック（`/travel/uk/london`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/guide/uk/london/guidebook.json`（骨組みと事実）・`compose.json`（組み立て）・`streams/YYYY/MM/*.facts.json`。
 * 直すならそちらを直して、`python3 python/guidebook_bake.py uk/london` で焼き直す。
 * 一言の字と場面の秒は facts から写している（組み立てには、どの項目の一言かしか無い）。
 */
import type { Guidebook } from "./types";

export const LONDON: Guidebook = /* BEGIN GUIDE */
{
 "country": "uk",
 "city": "london",
 "name": "ロンドン",
 "kicker": "イギリス",
 "local": {
  "text": "London",
  "lang": "en",
  "roman": "London"
 },
 "lead": "「世界一革新的な都市」と称えられた街",
 "cover": {
  "src": "/guide/uk/london/photos/tower-bridge-at-dawn-59519638-960.webp",
  "small": "/guide/uk/london/photos/tower-bridge-at-dawn-59519638-500.webp",
  "w": 960,
  "h": 640,
  "alt": "ロンドン塔のそばでテムズ川をまたぐタワーブリッジ",
  "kind": "photo",
  "credit": {
   "by": "Fuzzypiggy",
   "lic": "CC BY-SA 3.0",
   "page": "https://commons.wikimedia.org/wiki/File:Tower_Bridge_at_Dawn.jpg"
  }
 },
 "title": "ロンドン観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜イギリス",
 "description": "イギリスの首都ロンドンの観光ガイド。見どころマップと、やりたいこと8つ（テムズ川のクルーズ、衛兵交代式、フィッシュ＆チップス、大英博物館）、パイ＆マッシュとスティッキー・トフィー・プディング。",
 "rate": {
  "unit": "ポンド",
  "yen": 208.54,
  "date": "2026-12-04"
 },
 "about": {
  "cards": [
   {
    "id": "bigben",
    "icon": "tower",
    "q": "ビッグ・ベンって、塔？鐘？",
    "a": "「ビッグ・ベン」は時計塔の大時鐘の愛称で、塔全体も指す。塔の正式な名前はエリザベス・タワー。",
    "src": [
     {
      "name": "Wikipedia「Big Ben」",
      "url": "https://en.wikipedia.org/wiki/Big_Ben",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「ビッグ・ベン」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%93%E3%83%83%E3%82%B0%E3%83%BB%E3%83%99%E3%83%B3",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "royal",
    "icon": "crown",
    "q": "王室の街って、どこが？",
    "a": "バッキンガム宮殿は君主のロンドンの住まい。ウェストミンスター寺院は、40人の君主が戴冠式をあげた教会。",
    "src": [
     {
      "name": "Wikipedia「Buckingham Palace」",
      "url": "https://en.wikipedia.org/wiki/Buckingham_Palace",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「Westminster Abbey」",
      "url": "https://en.wikipedia.org/wiki/Westminster_Abbey",
      "seen": "2026-12-05"
     },
     {
      "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
      "url": "https://www.arukikata.co.jp/city/LON/",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "meridian",
    "icon": "hourglass",
    "q": "なぜ世界の時間の基準？",
    "a": "グリニッジ天文台を本初子午線（経度0度）が通り、グリニッジ標準時の名前のもとになった。",
    "src": [
     {
      "name": "Wikipedia「Royal Observatory, Greenwich」",
      "url": "https://en.wikipedia.org/wiki/Royal_Observatory,_Greenwich",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「グリニッジ天文台」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B0%E3%83%AA%E3%83%8B%E3%83%83%E3%82%B8%E5%A4%A9%E6%96%87%E5%8F%B0",
      "seen": "2026-12-05"
     }
    ]
   }
  ],
  "areas": [
   {
    "id": "westminster",
    "name": "ウェストミンスター周辺",
    "color": "#ffd98a",
    "lead": "ウェストミンスター寺院・国会議事堂とビッグ・ベンが並び、テムズ川の対岸にロンドン・アイが回る一帯",
    "see": [
     "bigben",
     "parliament",
     "westabbey",
     "buckingham",
     "eye"
    ],
    "plan": [
     1,
     2,
     2
    ],
    "src": [
     {
      "name": "Wikivoyage「London/Westminster」",
      "url": "https://en.wikivoyage.org/wiki/London/Westminster",
      "seen": "2026-12-05"
     },
     {
      "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
      "url": "https://www.arukikata.co.jp/city/LON/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「ロンドン」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%AD%E3%83%B3%E3%83%89%E3%83%B3",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Elizabeth Tower」",
      "url": "https://www.openstreetmap.org/way/123557148",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Westminster Abbey」",
      "url": "https://www.openstreetmap.org/way/364313092",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Palatul Buckingham」",
      "url": "https://www.openstreetmap.org/relation/5208404",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「London Eye」",
      "url": "https://www.openstreetmap.org/way/204068874",
      "seen": "2026-12-05"
     }
    ],
    "body": "西にバッキンガム宮殿。",
    "local": {
     "text": "Westminster",
     "lang": "en",
     "roman": "Westminster"
    }
   },
   {
    "id": "westend",
    "name": "ウェスト・エンド",
    "color": "#d9ccf5",
    "lead": "トラファルガー広場・ピカデリー・サーカス・コヴェント・ガーデンが集まる、劇場と買いものの一帯",
    "see": [
     "bm",
     "ng",
     "covent",
     "trafalgar",
     "piccadilly"
    ],
    "plan": [
     1,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikipedia（日本語）「ロンドン」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%AD%E3%83%B3%E3%83%89%E3%83%B3",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/West End」",
      "url": "https://en.wikivoyage.org/wiki/London/West_End",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Trafalgar Square」",
      "url": "https://www.openstreetmap.org/relation/3962877",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Piccadilly Circus」",
      "url": "https://www.openstreetmap.org/relation/8250949",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Covent Garden Market」",
      "url": "https://www.openstreetmap.org/way/633369346",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Muzeul Britanic」",
      "url": "https://www.openstreetmap.org/relation/177044",
      "seen": "2026-12-05"
     }
    ],
    "body": "北に大英博物館。",
    "local": {
     "text": "West End",
     "lang": "en",
     "roman": "West End"
    }
   },
   {
    "id": "city",
    "name": "シティ周辺",
    "color": "#ffc4d2",
    "lead": "セント・ポール大聖堂からロンドン塔・タワーブリッジまで、歴史の建物が集まる一帯",
    "see": [
     "tower",
     "towerbridge",
     "stpauls",
     "tate",
     "shard",
     "borough",
     "belfast",
     "globe"
    ],
    "plan": [
     3,
     2,
     1
    ],
    "src": [
     {
      "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
      "url": "https://www.arukikata.co.jp/city/LON/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/City of London」",
      "url": "https://en.wikivoyage.org/wiki/London/City_of_London",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「ロンドン」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%AD%E3%83%B3%E3%83%89%E3%83%B3",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「St Paul's Cathedral」",
      "url": "https://www.openstreetmap.org/way/369161987",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Tower of London」",
      "url": "https://www.openstreetmap.org/way/370870741",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「The Shard」",
      "url": "https://www.openstreetmap.org/way/31110737",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Borough Market」",
      "url": "https://www.openstreetmap.org/way/24282400",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Tate Modern」",
      "url": "https://www.openstreetmap.org/way/24642569",
      "seen": "2026-12-05"
     }
    ],
    "body": "川の南にテート・モダンとバラ・マーケット。",
    "local": {
     "text": "The City",
     "lang": "en",
     "roman": "The City"
    }
   }
  ]
 },
 "todo": [
  {
   "id": "river",
   "title": "テムズ川をクルーズしたい！",
   "lead": "ロンドン塔の桟橋から、ビッグ・ベンを水上で眺める",
   "what": "ロンドン塔の近くのタワー・ミレニアム・ピアから出る、観光向けのリバー・ボートに乗る。ビッグ・ベンやタワーブリッジを水の上から眺める。王宮・寺院・橋が、テムズ川ぞいに並ぶ。川の北岸にはロンドン塔、南岸にロンドン・アイやテート・モダンがある。",
   "how": "通勤の船（TfL のフェリー）と観光用のクルーズが、テムズ川を走る。オイスターカードで乗れる船もあるが、特別な運賃になる。グリニッジの桟橋まで行く通勤の船もある。グリニッジの中心から主な名所に歩いて行ける。",
   "time": "クルーズは昼も夜もある。",
   "money": "",
   "tip": "昼は船の上から写真を撮り、夜はライトアップした町並みを見る。",
   "route": "",
   "see": [
    "bigben",
    "parliament",
    "towerbridge",
    "tower",
    "eye"
   ],
   "src": [
    {
     "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
     "url": "https://www.arukikata.co.jp/city/LON/",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia「Tower of London」",
     "url": "https://en.wikipedia.org/wiki/Tower_of_London",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia「London Eye」",
     "url": "https://en.wikipedia.org/wiki/London_Eye",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia「Tate Modern」",
     "url": "https://en.wikipedia.org/wiki/Tate_Modern",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikivoyage「London」",
     "url": "https://en.wikivoyage.org/wiki/London",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikivoyage「London/Greenwich」",
     "url": "https://en.wikivoyage.org/wiki/London/Greenwich",
     "seen": "2026-12-05"
    }
   ]
  },
  {
   "id": "guard",
   "title": "衛兵交代式を見たい！",
   "lead": "バッキンガム宮殿の柵の前で、無料",
   "what": "バッキンガム宮殿の前で、衛兵が交代する式を見る。ロンドンらしさを感じるなら、衛兵交代式は見逃せない。宮殿はイギリスの君主のロンドンの公式の住まい。",
   "how": "地下鉄のグリーン・パーク駅かセント・ジェームズ・パーク駅から。入場の切符はなく、宮殿の前の柵に立って見る。",
   "time": "",
   "money": "",
   "tip": "その日にあるかどうかは、朝に宮殿の前に出る板で分かる。いい場所に立つには、早めに着く。",
   "route": "",
   "see": [
    "buckingham"
   ],
   "src": [
    {
     "name": "Wikivoyage「London」",
     "url": "https://en.wikivoyage.org/wiki/London",
     "seen": "2026-12-05"
    },
    {
     "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
     "url": "https://www.arukikata.co.jp/city/LON/",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia「Buckingham Palace」",
     "url": "https://en.wikipedia.org/wiki/Buckingham_Palace",
     "seen": "2026-12-05"
    }
   ],
   "went": {
    "date": "2025-01-03",
    "scene": {
     "v": "CgW9Nzqvix4",
     "t": 2130,
     "date": "2025-01-03"
    },
    "story": [
     "式まであと25分で場所取りを始めたら、門前はもう人で占領されていて、間に合いませんでした。自信がない人は、2時間前から並んだほうがいいです。"
    ],
    "more": {
     "href": "/travel/uk/london/guard",
     "title": "バッキンガム宮殿の衛兵交代式を見てきた【2025年1月】"
    }
   }
  },
  {
   "id": "tea",
   "title": "アフタヌーンティーを楽しみたい！",
   "lead": "紅茶とスコーン、午後のひととき",
   "what": "紅茶・スコーン・クロテッド・クリーム・ジャムをそろえた、午後のお茶。フォートナム＆メイソンは1707年から、ピカデリー181番に店を構える高級な食料品の百貨店。",
   "how": "メゾン・ベルトーはソーホーのグリーク・ストリートの菓子店で、スコーンはクロテッド・クリームとジャムつき。",
   "time": "",
   "money": "",
   "tip": "フォートナム＆メイソンは「お茶を買って、お茶を飲める」店と紹介されている。",
   "route": "",
   "see": [],
   "src": [
    {
     "name": "Wikipedia「Cream tea」",
     "url": "https://en.wikipedia.org/wiki/Cream_tea",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia「Fortnum & Mason」",
     "url": "https://en.wikipedia.org/wiki/Fortnum_%26_Mason",
     "seen": "2026-12-05"
    },
    {
     "name": "Maison Bertaux「Menu」（店のサイトの品書き）",
     "url": "https://www.maisonbertaux.com/menu",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikivoyage「London/Westminster」",
     "url": "https://en.wikivoyage.org/wiki/London/Westminster",
     "seen": "2026-12-05"
    }
   ],
   "eat": [
    "cream-tea",
    "afternoon-tea"
   ]
  },
  {
   "id": "fishchips",
   "title": "本場のフィッシュ＆チップスを食べたい！",
   "lead": "1871年創業の店で、魚の種類を選ぶ",
   "what": "コヴェント・ガーデンのロック＆ソール・プレイスで、フィッシュ＆チップスを食べる。魚はタラ・ハドック・プレイス・レモンソールなどから選ぶ。フィッシュ＆チップスはイギリスの国民食とも言われる。この店は1871年に始まった、ロンドンでいちばん古いというフィッシュ＆チップスのレストラン。",
   "how": "店はコヴェント・ガーデンの中心にある。中とテラスに席がある。",
   "time": "",
   "money": "タラのフィッシュ＆チップスはレギュラー23ポンド（約4,800円）、ハドックは22ポンド（約4,590円）。ラージは4ポンド（約830円）増し。マッシー・ピーズは3.5ポンド（約730円）。",
   "tip": "ロックとスケートは骨つきで出る。売り切れのことがあるので、あるか聞く。ロンドン風の付け合わせに、ピクルスの玉ねぎやゆで卵の酢漬けがある。",
   "route": "",
   "see": [
    "covent"
   ],
   "src": [
    {
     "name": "Rock & Sole Plaice「Menu」（店のサイトの品書き）",
     "url": "https://www.rockandsoleplaice.com/menu",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia「Fish and chips」",
     "url": "https://en.wikipedia.org/wiki/Fish_and_chips",
     "seen": "2026-12-05"
    },
    {
     "name": "Rock & Sole Plaice（店のサイト）",
     "url": "https://www.rockandsoleplaice.com/",
     "seen": "2026-12-05"
    }
   ],
   "eat": [
    "fish-chips"
   ]
  },
  {
   "id": "museum",
   "title": "大英博物館を見学したい！",
   "lead": "ロゼッタ・ストーンを見に行く",
   "what": "世界で最初の国立の公立博物館、大英博物館を見て回る。収蔵品は800万点で、世界でいちばん多いと言われる。ロゼッタ・ストーンやエルギン・マーブルが知られる。",
   "how": "ブルームズベリーにある。地下鉄のトテナム・コート・ロード駅から。",
   "time": "",
   "money": "",
   "tip": "2025年の来館者は約644万人で、イギリスで2番目に人気がある。人が多い。",
   "route": "",
   "see": [
    "bm"
   ],
   "src": [
    {
     "name": "Wikipedia「British Museum」",
     "url": "https://en.wikipedia.org/wiki/British_Museum",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia（日本語）「大英博物館」",
     "url": "https://ja.wikipedia.org/wiki/%E5%A4%A7%E8%8B%B1%E5%8D%9A%E7%89%A9%E9%A4%A8",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikivoyage「London/Bloomsbury」",
     "url": "https://en.wikivoyage.org/wiki/London/Bloomsbury",
     "seen": "2026-12-05"
    }
   ]
  },
  {
   "id": "pub",
   "title": "パブでリアルエールを飲みたい！",
   "lead": "1750年築のパブで、樽出しのエール",
   "what": "ケンジントンのチャーチル・アームズで、リアルエールを飲む。1750年に建ったパブで、花とがらくたで飾った外見で知られる。リアルエールと、タイ料理の店としても有名。",
   "how": "ケンジントン・チャーチ・ストリートにある。",
   "time": "12月は「ロンドンでいちばんクリスマスらしいパブ」として、クリスマスの飾りで光る。",
   "money": "",
   "tip": "クリスマスのあいだは、バーの席は先着順で、レストランは予約を取らない（飛び込みだけ）。",
   "route": "",
   "see": [],
   "src": [
    {
     "name": "The Churchill Arms（店のサイト）",
     "url": "https://www.churchillarmskensington.co.uk/",
     "seen": "2026-12-05"
    }
   ],
   "eat": [
    "real-ale"
   ]
  },
  {
   "id": "market",
   "title": "マーケットをはしごしたい！",
   "lead": "食べ歩き、雑貨、アンティークの3つの市場",
   "what": "バラ・マーケットで食べ歩き、カムデン・マーケットで雑貨と屋台、土曜のポートベロー・ロード・マーケットで古着とアンティーク。バラ・マーケットはロンドンで一番古い食べもの市場のひとつ。カムデンは週に約25万人が訪れる。",
   "how": "バラ・マーケットは地下鉄のロンドン・ブリッジ駅から。カムデン・マーケットはカムデン・タウンの運河ぞい。ポートベローはノッティング・ヒル。",
   "time": "ポートベロー・ロード・マーケットは土曜日。",
   "money": "",
   "tip": "",
   "route": "",
   "see": [
    "borough",
    "camden",
    "portobello"
   ],
   "src": [
    {
     "name": "Wikipedia「Borough Market」",
     "url": "https://en.wikipedia.org/wiki/Borough_Market",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia「Camden Market」",
     "url": "https://en.wikipedia.org/wiki/Camden_Market",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia「Portobello Road Market」",
     "url": "https://en.wikipedia.org/wiki/Portobello_Road_Market",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikivoyage「London/Southwark」",
     "url": "https://en.wikivoyage.org/wiki/London/Southwark",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikivoyage「London/Camden」",
     "url": "https://en.wikivoyage.org/wiki/London/Camden",
     "seen": "2026-12-05"
    }
   ]
  },
  {
   "id": "meridian",
   "title": "グリニッジで経度0度に立ちたい！",
   "lead": "本初子午線の通る丘の天文台",
   "what": "グリニッジ・パークの丘の王立天文台で、本初子午線（経度0度）の線をまたぐ。天文台は1675年にチャールズ2世が建てた。グリニッジ標準時の名前のもとで、新しい1日・1年を数え始める基準の場所とされる。",
   "how": "グリニッジの中心へはDLR・ナショナル・レイル・船が便利。グリニッジ駅とカティ・サーク駅は別の駅で、歩いて10分ほど離れている。",
   "time": "",
   "money": "",
   "tip": "グリニッジ・パークの丘からは、テムズ川の向こうのドックランズとシティが見える。",
   "route": "",
   "see": [
    "greenwich"
   ],
   "src": [
    {
     "name": "Wikipedia「Royal Observatory, Greenwich」",
     "url": "https://en.wikipedia.org/wiki/Royal_Observatory,_Greenwich",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikivoyage「London/Greenwich」",
     "url": "https://en.wikivoyage.org/wiki/London/Greenwich",
     "seen": "2026-12-05"
    }
   ]
  }
 ],
 "see": {
  "items": [
   {
    "id": "bigben",
    "name": "ビッグ・ベン（エリザベス・タワー）",
    "local": {
     "text": "Elizabeth Tower",
     "lang": "en",
     "roman": "Elizabeth Tower"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/elizabeth-tower-and-the-north-fr-05d381a7-960.webp",
     "small": "/guide/uk/london/photos/elizabeth-tower-and-the-north-fr-05d381a7-500.webp",
     "w": 960,
     "h": 1707,
     "alt": "テムズ川ごしに見るウェストミンスター宮殿の時計塔",
     "kind": "photo",
     "credit": {
      "by": "Christian David",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Elizabeth_Tower_and_the_north_front_of_the_Palace_of_Westminster,_London.jpg"
     }
    },
    "body": "ウェストミンスター宮殿の北の端に立つ時計塔。「ビッグ・ベン」は大時鐘の愛称で、塔全体を指して使うことも多い。ゴシック様式で1859年に完成し、2012年にエリザベス女王の在位60年を記念して「エリザベス・タワー」に名前が変わった。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のウェストミンスター駅（サークル線・ディストリクト線・ジュビリー線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Elizabeth+Tower+London",
    "todo": [
     "river"
    ],
    "src": [
     {
      "name": "Wikipedia「Big Ben」",
      "url": "https://en.wikipedia.org/wiki/Big_Ben",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「ビッグ・ベン」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%93%E3%83%83%E3%82%B0%E3%83%BB%E3%83%99%E3%83%B3",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Westminster」",
      "url": "https://en.wikivoyage.org/wiki/London/Westminster",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Elizabeth_Tower_and_the_north_front_of_the_Palace_of_Westminster,_London.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.500694,
     "lon": -0.124575
    },
    "area": "westminster"
   },
   {
    "id": "parliament",
    "name": "ウェストミンスター宮殿（国会議事堂）",
    "local": {
     "text": "Palace of Westminster",
     "lang": "en",
     "roman": "Palace of Westminster"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/palace-of-westminster-as-seen-fr-dbd78cab-960.webp",
     "small": "/guide/uk/london/photos/palace-of-westminster-as-seen-fr-dbd78cab-500.webp",
     "w": 960,
     "h": 720,
     "alt": "ウェストミンスター橋から見る国会議事堂",
     "kind": "photo",
     "credit": {
      "by": "ThatsTheBoss",
      "lic": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:Palace_of_Westminster_as_seen_from_Westminster_Bridge.jpg"
     }
    },
    "body": "イギリス議会の議場がある建物で、「国会議事堂」の名でも呼ばれる。11世紀に王宮として建て、1512年の火事まで国王の住まいだった。1970年から第一級の指定建造物で、1987年からウェストミンスター寺院などとともに世界遺産。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のウェストミンスター駅（サークル線・ディストリクト線・ジュビリー線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Palace+of+Westminster+London",
    "todo": [
     "river"
    ],
    "src": [
     {
      "name": "Wikipedia「Palace of Westminster」",
      "url": "https://en.wikipedia.org/wiki/Palace_of_Westminster",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Westminster」",
      "url": "https://en.wikivoyage.org/wiki/London/Westminster",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Palace_of_Westminster_as_seen_from_Westminster_Bridge.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.499387,
     "lon": -0.124481
    },
    "area": "westminster"
   },
   {
    "id": "westabbey",
    "name": "ウェストミンスター寺院",
    "local": {
     "text": "Westminster Abbey",
     "lang": "en",
     "roman": "Westminster Abbey"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/westminster-abbey-westminster-47a3fc3a-960.webp",
     "small": "/guide/uk/london/photos/westminster-abbey-westminster-47a3fc3a-500.webp",
     "w": 960,
     "h": 1930,
     "alt": "ウェストミンスター寺院の外観",
     "kind": "photo",
     "credit": {
      "by": "Antiquary",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Westminster_Abbey,_Westminster.jpg"
     }
    },
    "body": "1066年から、40人の英国の君主が戴冠式をあげた教会。18人の君主が葬られ、1100年から少なくとも16回の王室の結婚式もここで開かれた。いまの教会は1245年にヘンリー3世の命で建て始めた。1987年から世界遺産。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のウェストミンスター駅（サークル線・ディストリクト線・ジュビリー線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Westminster+Abbey+London",
    "src": [
     {
      "name": "Wikipedia「Westminster Abbey」",
      "url": "https://en.wikipedia.org/wiki/Westminster_Abbey",
      "seen": "2026-12-05"
     },
     {
      "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
      "url": "https://www.arukikata.co.jp/city/LON/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Westminster」",
      "url": "https://en.wikivoyage.org/wiki/London/Westminster",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Westminster_Abbey,_Westminster.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.499399,
     "lon": -0.127391
    },
    "area": "westminster"
   },
   {
    "id": "tower",
    "name": "ロンドン塔",
    "local": {
     "text": "Tower of London",
     "lang": "en",
     "roman": "Tower of London"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/tower-of-london-from-the-shard-8-ec8d0888-960.webp",
     "small": "/guide/uk/london/photos/tower-of-london-from-the-shard-8-ec8d0888-500.webp",
     "w": 960,
     "h": 623,
     "alt": "テムズ川の北岸に立つロンドン塔",
     "kind": "photo",
     "credit": {
      "by": "[Duncan] from Nottingham, UK",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tower_of_London_from_the_Shard_(8515883950).jpg"
     }
    },
    "body": "1066年のノルマン・コンクエストの終わりごろに築いた城塞。名前のもとの白い塔（ホワイト・タワー）はウィリアム1世が建てた。二重の城壁と堀に囲まれ、武器庫・宝物庫・動物園などにも使われた。世界最大級のカット・ダイヤモンド「カリナン」が、大英帝国王冠とともにここで保管されている。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のタワー・ヒル駅（サークル線・ディストリクト線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tower+of+London",
    "todo": [
     "river"
    ],
    "src": [
     {
      "name": "Wikipedia「Tower of London」",
      "url": "https://en.wikipedia.org/wiki/Tower_of_London",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「ロンドン塔」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%AD%E3%83%B3%E3%83%89%E3%83%B3%E5%A1%94",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/City of London」",
      "url": "https://en.wikivoyage.org/wiki/London/City_of_London",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tower_of_London_from_the_Shard_(8515883950).jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.508217,
     "lon": -0.076188
    },
    "line": "中心から3.5km",
    "area": "city"
   },
   {
    "id": "towerbridge",
    "name": "タワーブリッジ",
    "local": {
     "text": "Tower Bridge",
     "lang": "en",
     "roman": "Tower Bridge"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/tower-bridge-at-dawn-59519638-960.webp",
     "small": "/guide/uk/london/photos/tower-bridge-at-dawn-59519638-500.webp",
     "w": 960,
     "h": 640,
     "alt": "ロンドン塔のそばでテムズ川をまたぐタワーブリッジ",
     "kind": "photo",
     "credit": {
      "by": "Fuzzypiggy",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tower_Bridge_at_Dawn.jpg"
     }
    },
    "body": "1886〜1894年に建てた、テムズ川に架かる跳開橋。高さ65メートルの2つの塔を、上の歩道がつなぐ。真ん中の橋げたが開いて、船を通す。名前はすぐそばのロンドン塔のもので、少し上流のロンドン橋とよく間違えられる。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のタワー・ヒル駅（サークル線・ディストリクト線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tower+Bridge+London",
    "todo": [
     "river"
    ],
    "src": [
     {
      "name": "Wikipedia「Tower Bridge」",
      "url": "https://en.wikipedia.org/wiki/Tower_Bridge",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「タワーブリッジ」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%BF%E3%83%AF%E3%83%BC%E3%83%96%E3%83%AA%E3%83%83%E3%82%B8",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/City of London」",
      "url": "https://en.wikivoyage.org/wiki/London/City_of_London",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tower_Bridge_at_Dawn.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.505516,
     "lon": -0.075367
    },
    "line": "中心から3.4km",
    "area": "city"
   },
   {
    "id": "bm",
    "name": "大英博物館",
    "local": {
     "text": "British Museum",
     "lang": "en",
     "roman": "British Museum"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/british-museum-from-ne-2-3a737ecb-960.webp",
     "small": "/guide/uk/london/photos/british-museum-from-ne-2-3a737ecb-500.webp",
     "w": 960,
     "h": 688,
     "alt": "大英博物館の外観",
     "kind": "photo",
     "credit": {
      "by": "Ham",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:British_Museum_from_NE_2.JPG"
     }
    },
    "body": "ブルームズベリーにある、世界で最初の国立の公立博物館。1753年に設立し、1759年に公開した。収蔵品は800万点で、ロゼッタ・ストーンやエルギン・マーブルが知られる。2025年の来館者は約644万人で、イギリスで2番目に人気がある。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のトテナム・コート・ロード駅（セントラル線・ノーザン線・エリザベス線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=British+Museum+London",
    "todo": [
     "museum"
    ],
    "src": [
     {
      "name": "Wikipedia「British Museum」",
      "url": "https://en.wikipedia.org/wiki/British_Museum",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「大英博物館」",
      "url": "https://ja.wikipedia.org/wiki/%E5%A4%A7%E8%8B%B1%E5%8D%9A%E7%89%A9%E9%A4%A8",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Bloomsbury」",
      "url": "https://en.wikivoyage.org/wiki/London/Bloomsbury",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:British_Museum_from_NE_2.JPG",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.519312,
     "lon": -0.126705
    },
    "area": "westend"
   },
   {
    "id": "buckingham",
    "name": "バッキンガム宮殿",
    "local": {
     "text": "Buckingham Palace",
     "lang": "en",
     "roman": "Buckingham Palace"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/buckingham-palace-london-morning-8d2e421b-960.webp",
     "small": "/guide/uk/london/photos/buckingham-palace-london-morning-8d2e421b-500.webp",
     "w": 960,
     "h": 575,
     "alt": "バッキンガム宮殿の正面",
     "kind": "photo",
     "credit": {
      "by": "Julian Herzog ( Website )",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Buckingham_Palace_London_Morning_2020_01_(cropped).jpg"
     }
    },
    "body": "イギリスの君主のロンドンの公式の住まいで、事務の本部。1703年にバッキンガム公の大邸宅として建て、1761年にジョージ3世が買った。1837年にヴィクトリア女王が即位してから、代々の君主のロンドンの住まいになった。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のセント・ジェームズ・パーク駅・グリーン・パーク駅・ヴィクトリア駅のどれか"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Buckingham+Palace+London",
    "todo": [
     "guard"
    ],
    "src": [
     {
      "name": "Wikipedia「Buckingham Palace」",
      "url": "https://en.wikipedia.org/wiki/Buckingham_Palace",
      "seen": "2026-12-05"
     },
     {
      "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
      "url": "https://www.arukikata.co.jp/city/LON/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Westminster」",
      "url": "https://en.wikivoyage.org/wiki/London/Westminster",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Buckingham_Palace_London_Morning_2020_01_(cropped).jpg",
      "seen": "2026-12-05"
     }
    ],
    "went": {
     "date": "2025-01-03",
     "scene": {
      "v": "CgW9Nzqvix4",
      "t": 1650,
      "date": "2025-01-03"
     },
     "story": [
      "門が見えて、金色の像が現れたとき、涙が出てきました。ずっと鳥だと思っていた像は、ビクトリア像でした。"
     ],
     "more": {
      "href": "/travel/uk/london/guard",
      "title": "バッキンガム宮殿の衛兵交代式を見てきた【2025年1月】"
     }
    },
    "geo": {
     "lat": 51.500835,
     "lon": -0.143005
    },
    "area": "westminster"
   },
   {
    "id": "stpauls",
    "name": "セント・ポール大聖堂",
    "local": {
     "text": "St Paul's Cathedral",
     "lang": "en",
     "roman": "St Paul's Cathedral"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/st-pauls-aerial-cropped-cb0a19d2-960.webp",
     "small": "/guide/uk/london/photos/st-pauls-aerial-cropped-cb0a19d2-500.webp",
     "w": 960,
     "h": 659,
     "alt": "ドームがそびえるセント・ポール大聖堂",
     "kind": "photo",
     "credit": {
      "by": "Mark Fosh",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:St_Pauls_aerial_(cropped).jpg"
     }
    },
    "body": "シティでいちばん高い丘、ラドゲート・ヒルに立つ英国国教会の大聖堂。604年に最初の大聖堂を建て、いまの高いドームの建物は1710年に完成した。第一級の指定建造物。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のセント・ポールズ駅（セントラル線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=St+Paul%27s+Cathedral+London",
    "src": [
     {
      "name": "Wikipedia「St Paul's Cathedral」",
      "url": "https://en.wikipedia.org/wiki/St_Paul's_Cathedral",
      "seen": "2026-12-05"
     },
     {
      "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
      "url": "https://www.arukikata.co.jp/city/LON/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/City of London」",
      "url": "https://en.wikivoyage.org/wiki/London/City_of_London",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:St_Pauls_aerial_(cropped).jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.513787,
     "lon": -0.098451
    },
    "area": "city"
   },
   {
    "id": "eye",
    "name": "ロンドン・アイ",
    "local": {
     "text": "London Eye",
     "lang": "en",
     "roman": "London Eye"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/london-eye-2009-d64d5e1b-960.webp",
     "small": "/guide/uk/london/photos/london-eye-2009-d64d5e1b-500.webp",
     "w": 960,
     "h": 640,
     "alt": "テムズ川のほとりで回るロンドン・アイ",
     "kind": "photo",
     "credit": {
      "by": "Khamtran",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:London-Eye-2009.JPG"
     }
    },
    "body": "テムズ川の南岸に立つ観覧車。高さ135メートル、輪の直径は120メートルで、片側のAフレームだけで支える片持ちの観覧車としては世界でいちばん高い。2000年に開業し、年に300万人以上が乗る、イギリスでいちばん人気の有料の観光施設。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のウェストミンスター駅かウォータールー駅"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=London+Eye",
    "todo": [
     "river"
    ],
    "src": [
     {
      "name": "Wikipedia「London Eye」",
      "url": "https://en.wikipedia.org/wiki/London_Eye",
      "seen": "2026-12-05"
     },
     {
      "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
      "url": "https://www.arukikata.co.jp/city/LON/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London」",
      "url": "https://en.wikivoyage.org/wiki/London",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:London-Eye-2009.JPG",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.503342,
     "lon": -0.119677
    },
    "area": "westminster"
   },
   {
    "id": "tate",
    "name": "テート・モダン",
    "local": {
     "text": "Tate Modern",
     "lang": "en",
     "roman": "Tate Modern"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/tate-modern-bankside-power-stati-002b3bb8-960.webp",
     "small": "/guide/uk/london/photos/tate-modern-bankside-power-stati-002b3bb8-500.webp",
     "w": 960,
     "h": 720,
     "alt": "旧発電所の建物を使ったテート・モダン",
     "kind": "photo",
     "credit": {
      "by": "Acabashi",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tate_Modern_-_Bankside_Power_Station.jpg"
     }
    },
    "body": "旧バンクサイド発電所を使った美術館。1900年以降の、世界の近現代の美術を集めたイギリスの国のコレクションが入る。常設の展示は入場無料で、特別展だけ切符がいる。2025年の来館者は約451万人で、イギリスでいちばん人気の美術館。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のサザーク駅（ジュビリー線）かブラックフライアーズ駅"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tate+Modern+London",
    "src": [
     {
      "name": "Wikipedia「Tate Modern」",
      "url": "https://en.wikipedia.org/wiki/Tate_Modern",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Bankside」",
      "url": "https://en.wikivoyage.org/wiki/London/Bankside",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tate_Modern_-_Bankside_Power_Station.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.507429,
     "lon": -0.099342
    },
    "area": "city"
   },
   {
    "id": "ng",
    "name": "ナショナル・ギャラリー",
    "local": {
     "text": "National Gallery",
     "lang": "en",
     "roman": "National Gallery"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/galeria-nacional-londres-inglate-f6f3726c-960.webp",
     "small": "/guide/uk/london/photos/galeria-nacional-londres-inglate-f6f3726c-500.webp",
     "w": 960,
     "h": 509,
     "alt": "トラファルガー広場に面するナショナル・ギャラリー",
     "kind": "photo",
     "credit": {
      "by": "Diego Delso (1974–)",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Galer%C3%ADa_Nacional,_Londres,_Inglaterra,_2014-08-07,_DD_036.JPG"
     }
    },
    "body": "トラファルガー広場に面した美術館。1824年にでき、13世紀なかばから1900年までの絵画を2,300点あまり持つ。コレクションの入場は無料。",
    "facts": [
     {
      "label": "場所",
      "text": "トラファルガー広場に面している"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=National+Gallery+London",
    "src": [
     {
      "name": "Wikipedia「National Gallery, London」",
      "url": "https://en.wikipedia.org/wiki/National_Gallery,_London",
      "seen": "2026-12-05"
     },
     {
      "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
      "url": "https://www.arukikata.co.jp/city/LON/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Galer%C3%ADa_Nacional,_Londres,_Inglaterra,_2014-08-07,_DD_036.JPG",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.508881,
     "lon": -0.128383
    },
    "area": "westend"
   },
   {
    "id": "nhm",
    "name": "自然史博物館",
    "local": {
     "text": "Natural History Museum",
     "lang": "en",
     "roman": "Natural History Museum"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/natural-history-museum-london-fr-30b9caac-960.webp",
     "small": "/guide/uk/london/photos/natural-history-museum-london-fr-30b9caac-500.webp",
     "w": 960,
     "h": 972,
     "alt": "クロムウェル・ロードに面した自然史博物館の建物",
     "kind": "photo",
     "credit": {
      "by": "Daniel Lu ( User:dllu )",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Natural_History_Museum_London_front_facade_2025_dllu.jpg"
     }
    },
    "body": "エキシビション・ロードに並ぶ3つの大きな博物館のひとつ。約8,000万点の標本を持ち、ダーウィンが集めた標本もある。恐竜の骨格と、「自然の大聖堂」と呼ばれる建物で知られる。",
    "facts": [
     {
      "label": "場所",
      "text": "エキシビション・ロード沿い（正面はクロムウェル・ロード）。となりにV&Aと科学博物館"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Natural+History+Museum+London",
    "src": [
     {
      "name": "Wikipedia「Natural History Museum, London」",
      "url": "https://en.wikipedia.org/wiki/Natural_History_Museum,_London",
      "seen": "2026-12-05"
     },
     {
      "name": "地球の歩き方「ロンドン 旅行・観光の基本情報」",
      "url": "https://www.arukikata.co.jp/city/LON/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Natural_History_Museum_London_front_facade_2025_dllu.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.496511,
     "lon": -0.176002
    },
    "line": "中心から3.6km"
   },
   {
    "id": "vam",
    "name": "V＆A（ヴィクトリア＆アルバート博物館）",
    "local": {
     "text": "Victoria and Albert Museum",
     "lang": "en",
     "roman": "Victoria and Albert Museum"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/uk/london/photos/entrance-to-the-victoria-and-alb-8e1a2620-960.webp",
     "small": "/guide/uk/london/photos/entrance-to-the-victoria-and-alb-8e1a2620-500.webp",
     "w": 640,
     "h": 480,
     "alt": "V&A サウス・ケンジントンの建物",
     "kind": "photo",
     "credit": {
      "by": "Robin Sones",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Entrance_to_the_Victoria_and_Albert_Museum,_Cromwell_Road_-_geograph.org.uk_-_6574409.jpg"
     }
    },
    "body": "世界でいちばん大きな、応用美術・装飾美術・デザインの博物館。収蔵品は280万点を超える。サウス・ケンジントンの本館は5.1ヘクタールに145以上の展示室がある。",
    "facts": [
     {
      "label": "場所",
      "text": "サウス・ケンジントン。エキシビション・ロードで自然史博物館のとなり"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Victoria+and+Albert+Museum+London",
    "src": [
     {
      "name": "Wikipedia「Victoria and Albert Museum」",
      "url": "https://en.wikipedia.org/wiki/Victoria_and_Albert_Museum",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「Natural History Museum, London」",
      "url": "https://en.wikipedia.org/wiki/Natural_History_Museum,_London",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Entrance_to_the_Victoria_and_Albert_Museum,_Cromwell_Road_-_geograph.org.uk_-_6574409.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.496884,
     "lon": -0.171637
    },
    "line": "中心から3.3km"
   },
   {
    "id": "shard",
    "name": "ザ・シャード（展望台ザ・ヴュー）",
    "local": {
     "text": "The Shard",
     "lang": "en",
     "roman": "The Shard"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/the-shard-at-sunset-2017-cropped-9a2c7b9b-960.webp",
     "small": "/guide/uk/london/photos/the-shard-at-sunset-2017-cropped-9a2c7b9b-500.webp",
     "w": 960,
     "h": 1773,
     "alt": "夕日に染まるザ・シャード",
     "kind": "photo",
     "credit": {
      "by": "Colin",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:The_Shard_at_sunset_2017_(cropped).jpg"
     }
    },
    "body": "95階建て、高さ309.6メートルのピラミッド形の超高層ビル。レンゾ・ピアノの設計で、イギリスと西ヨーロッパでいちばん高い。展望台「ザ・ヴュー・フロム・ザ・シャード」は高さ245メートル。",
    "facts": [
     {
      "label": "行きかた",
      "text": "ロンドン・ブリッジ駅（ジュビリー線・ノーザン線）のとなり"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=The+Shard+London",
    "src": [
     {
      "name": "Wikipedia「The Shard」",
      "url": "https://en.wikipedia.org/wiki/The_Shard",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「London Eye」",
      "url": "https://en.wikipedia.org/wiki/London_Eye",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Southwark」",
      "url": "https://en.wikivoyage.org/wiki/London/Southwark",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:The_Shard_at_sunset_2017_(cropped).jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.504365,
     "lon": -0.086474
    },
    "line": "中心から2.7km",
    "area": "city"
   },
   {
    "id": "borough",
    "name": "バラ・マーケット",
    "local": {
     "text": "Borough Market",
     "lang": "en",
     "roman": "Borough Market"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/london-2018-march-img-0663-2d4c2b28-960.webp",
     "small": "/guide/uk/london/photos/london-2018-march-img-0663-2d4c2b28-500.webp",
     "w": 960,
     "h": 640,
     "alt": "バラ・マーケットの市場の中",
     "kind": "photo",
     "credit": {
      "by": "Øyvind Holmstad",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:London_2018_March_IMG_0663.jpg"
     }
    },
    "body": "サザークにある食べものの市場。12世紀にはもう市が立っていたというロンドンで一番古い市場のひとつで、いまの建物は1850年代のもの。専門の食材を一般の人にも売る。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のロンドン・ブリッジ駅（ジュビリー線・ノーザン線）。サザーク大聖堂のとなり"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Borough+Market+London",
    "todo": [
     "market"
    ],
    "src": [
     {
      "name": "Wikipedia「Borough Market」",
      "url": "https://en.wikipedia.org/wiki/Borough_Market",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Southwark」",
      "url": "https://en.wikivoyage.org/wiki/London/Southwark",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:London_2018_March_IMG_0663.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.505581,
     "lon": -0.090198
    },
    "area": "city"
   },
   {
    "id": "covent",
    "name": "コヴェント・ガーデン",
    "local": {
     "text": "Covent Garden",
     "lang": "en",
     "roman": "Covent Garden"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/covent-garden-interior-may-2006-424e9b80-960.webp",
     "small": "/guide/uk/london/photos/covent-garden-interior-may-2006-424e9b80-500.webp",
     "w": 960,
     "h": 745,
     "alt": "コヴェント・ガーデンのマーケットの建物の中",
     "kind": "photo",
     "credit": {
      "by": "Covent_Garden_Interior_May_2006.jpg : Diliff derivative work: SilkTork ( talk )",
      "lic": "CC BY 2.5",
      "page": "https://commons.wikimedia.org/wiki/File:Covent_Garden_Interior_May_2006_crop.jpg"
     }
    },
    "body": "かつての青果市場がある中央の広場と、ロイヤル・オペラ・ハウスで知られる一帯。広場は大道芸人で人が集まる。ロング・エーカーの北はニールズ・ヤードとセブン・ダイアルズを中心に、個人の店が並ぶ。",
    "facts": [
     {
      "label": "場所",
      "text": "ウェスト・エンドの東のはずれ。セント・マーティンズ・レーンとドルーリー・レーンのあいだ"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Covent+Garden+London",
    "src": [
     {
      "name": "Wikipedia「Covent Garden」",
      "url": "https://en.wikipedia.org/wiki/Covent_Garden",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Covent_Garden_Interior_May_2006_crop.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.511979,
     "lon": -0.122741
    },
    "area": "westend"
   },
   {
    "id": "trafalgar",
    "name": "トラファルガー広場",
    "local": {
     "text": "Trafalgar Square",
     "lang": "en",
     "roman": "Trafalgar Square"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/trafalgar-square-london-2-jun-20-a698a287-960.webp",
     "small": "/guide/uk/london/photos/trafalgar-square-london-2-jun-20-a698a287-500.webp",
     "w": 960,
     "h": 635,
     "alt": "ネルソン記念柱が立つトラファルガー広場",
     "kind": "photo",
     "credit": {
      "by": "Diliff",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Trafalgar_Square,_London_2_-_Jun_2009.jpg"
     }
    },
    "body": "1805年10月21日のトラファルガーの海戦の勝利を記念した広場。1844年に開いた。真ん中に高さ52メートルのネルソン記念柱が立ち、ナショナル・ギャラリーとセント・マーティン・イン・ザ・フィールズ教会に面する。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のチャリング・クロス駅（ベーカールー線・ノーザン線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Trafalgar+Square+London",
    "src": [
     {
      "name": "Wikipedia「Trafalgar Square」",
      "url": "https://en.wikipedia.org/wiki/Trafalgar_Square",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Westminster」",
      "url": "https://en.wikivoyage.org/wiki/London/Westminster",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Trafalgar_Square,_London_2_-_Jun_2009.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.50845,
     "lon": -0.12845
    },
    "area": "westend"
   },
   {
    "id": "hyde",
    "name": "ハイド・パーク",
    "local": {
     "text": "Hyde Park",
     "lang": "en",
     "roman": "Hyde Park"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/uk/london/photos/hyde-park-london-from-the-air-f30e81a7-960.webp",
     "small": "/guide/uk/london/photos/hyde-park-london-from-the-air-f30e81a7-500.webp",
     "w": 960,
     "h": 640,
     "alt": "上から見るハイド・パークの緑と湖",
     "kind": "photo",
     "credit": {
      "by": "@LondonNPC #NationalParkCity",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Hyde_Park_London_from_the_air.jpg"
     }
    },
    "body": "140ヘクタール（350エーカー）の王立公園。1536年にヘンリー8世が、ウェストミンスター寺院の土地を取り上げて狩り場にした。1637年から市民に開き、1851年の万国博覧会ではクリスタル・パレスが建った。サーペンタイン湖が公園を分ける。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のハイド・パーク・コーナー駅（ピカデリー線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Hyde+Park+London",
    "src": [
     {
      "name": "Wikipedia「Hyde Park, London」",
      "url": "https://en.wikipedia.org/wiki/Hyde_Park,_London",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Westminster」",
      "url": "https://en.wikivoyage.org/wiki/London/Westminster",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Hyde_Park_London_from_the_air.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.507489,
     "lon": -0.162207
    },
    "line": "中心から2.7km"
   },
   {
    "id": "kensington",
    "name": "ケンジントン宮殿",
    "local": {
     "text": "Kensington Palace",
     "lang": "en",
     "roman": "Kensington Palace"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/uk/london/photos/kensington-palace-the-south-fron-80647f05-960.webp",
     "small": "/guide/uk/london/photos/kensington-palace-the-south-fron-80647f05-500.webp",
     "w": 640,
     "h": 480,
     "alt": "ケンジントン宮殿の南の面",
     "kind": "photo",
     "credit": {
      "by": "Colin Smith",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Kensington_Palace,_the_South_Front_-_geograph.org.uk_-_287402.jpg"
     }
    },
    "body": "ケンジントン・ガーデンズの中にある王室の住まい。17世紀から王室が暮らし、いまもウェールズ公夫妻などが住む。国の間（ステート・ルーム）は一般に公開され、ヒストリック・ロイヤル・パレスィズが運営する。",
    "facts": [
     {
      "label": "場所",
      "text": "ケンジントン・ガーデンズの中"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kensington+Palace+London",
    "src": [
     {
      "name": "Wikipedia「Kensington Palace」",
      "url": "https://en.wikipedia.org/wiki/Kensington_Palace",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Kensington_Palace,_the_South_Front_-_geograph.org.uk_-_287402.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.505086,
     "lon": -0.187628
    },
    "line": "中心から4.4km"
   },
   {
    "id": "portobello",
    "name": "ポートベロー・ロード・マーケット",
    "local": {
     "text": "Portobello Road Market",
     "lang": "en",
     "roman": "Portobello Road Market"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/uk/london/photos/portobello-road-market-stall-200-20785000-960.webp",
     "small": "/guide/uk/london/photos/portobello-road-market-stall-200-20785000-500.webp",
     "w": 960,
     "h": 640,
     "alt": "ノッティング・ヒルのポートベロー・ロードの標識",
     "kind": "photo",
     "credit": {
      "by": "Richard Barrett-Small",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Portobello_Road_Market_Stall_2009-01-31.jpg"
     }
    },
    "body": "ノッティング・ヒルを南北に走るポートベロー・ロードで、土曜日に開く市場。古着・パン菓子・アンティークで知られる。",
    "facts": [
     {
      "label": "場所",
      "text": "ウェスト・ロンドンのノッティング・ヒル"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Portobello+Road+Market+London",
    "src": [
     {
      "name": "Wikipedia「Portobello Road Market」",
      "url": "https://en.wikipedia.org/wiki/Portobello_Road_Market",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Portobello_Road_Market_Stall_2009-01-31.jpg",
      "seen": "2026-12-05"
     }
    ],
    "went": {
     "date": "2025-01-05",
     "scene": {
      "v": "fqk0KVAqMps",
      "t": 4410,
      "date": "2025-01-05"
     },
     "story": [
      "屋台には、パティなど各国の料理が並んでいました。行きたかった店は、土曜しか開いておらず、撮影も禁止でした。"
     ],
     "more": {
      "href": "/travel/uk/london/notting-hill",
      "title": "ノッティングヒルとポートベローを雨の中で歩いてきた【2025年1月】"
     }
    },
    "geo": {
     "lat": 51.516086,
     "lon": -0.205117
    },
    "line": "中心から5.8km"
   },
   {
    "id": "camden",
    "name": "カムデン・マーケット",
    "local": {
     "text": "Camden Market",
     "lang": "en",
     "roman": "Camden Market"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/uk/london/photos/camden-markets-entrance-2b934a8c-960.webp",
     "small": "/guide/uk/london/photos/camden-markets-entrance-2b934a8c-500.webp",
     "w": 960,
     "h": 720,
     "alt": "カムデン・マーケットの入口",
     "kind": "photo",
     "credit": {
      "by": "en:User:Grim23",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Camden_markets_entrance.JPG"
     }
    },
    "body": "カムデン・タウンの運河ぞい、カムデン・ロックのそばに並ぶ市場の集まり。手芸品・服・本・古道具・屋台の食べものが並ぶ。1974年3月30日に、日曜の小さな工芸の市から大きな市場の集まりになった。週に約25万人が訪れ、ロンドンで4番目に人気の観光地。",
    "facts": [
     {
      "label": "場所",
      "text": "カムデン・タウン。リージェンツ運河のカムデン・ロックの北"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Camden+Market+London",
    "src": [
     {
      "name": "Wikipedia「Camden Market」",
      "url": "https://en.wikipedia.org/wiki/Camden_Market",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Camden」",
      "url": "https://en.wikivoyage.org/wiki/London/Camden",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Camden_markets_entrance.JPG",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.541263,
     "lon": -0.146192
    },
    "line": "中心から4.8km"
   },
   {
    "id": "greenwich",
    "name": "グリニッジ天文台",
    "local": {
     "text": "Royal Observatory, Greenwich",
     "lang": "en",
     "roman": "Royal Observatory, Greenwich"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/uk/london/photos/flamsteed-house-greenwich-2023-0-f9c7c349-960.webp",
     "small": "/guide/uk/london/photos/flamsteed-house-greenwich-2023-0-f9c7c349-500.webp",
     "w": 960,
     "h": 621,
     "alt": "グリニッジ・パークの丘に立つ王立天文台",
     "kind": "photo",
     "credit": {
      "by": "Julian Herzog ( Website )",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Flamsteed_House_Greenwich_2023_01.jpg"
     }
    },
    "body": "グリニッジ・パークの丘に立つ天文台。1675年にチャールズ2世の命で建てた。本初子午線（経度0度）が通り、グリニッジ標準時の名前のもとになった。グリニッジは世界遺産。",
    "facts": [
     {
      "label": "場所",
      "text": "グリニッジ・パークの中の丘"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Royal+Observatory%2C+Greenwich+London",
    "todo": [
     "meridian"
    ],
    "src": [
     {
      "name": "Wikipedia「Royal Observatory, Greenwich」",
      "url": "https://en.wikipedia.org/wiki/Royal_Observatory,_Greenwich",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「グリニッジ天文台」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B0%E3%83%AA%E3%83%8B%E3%83%83%E3%82%B8%E5%A4%A9%E6%96%87%E5%8F%B0",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「ロンドン」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%AD%E3%83%B3%E3%83%89%E3%83%B3",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Greenwich」",
      "url": "https://en.wikivoyage.org/wiki/London/Greenwich",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Flamsteed_House_Greenwich_2023_01.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.47685,
     "lon": -0.000532
    },
    "line": "中心から9km"
   },
   {
    "id": "kew",
    "name": "キュー・ガーデンズ",
    "local": {
     "text": "Kew Gardens",
     "lang": "en",
     "roman": "Kew Gardens"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/uk/london/photos/kew-gardens-palm-house-london-ju-d1ec25f4-960.webp",
     "small": "/guide/uk/london/photos/kew-gardens-palm-house-london-ju-d1ec25f4-500.webp",
     "w": 960,
     "h": 543,
     "alt": "キュー・ガーデンズのパーム・ハウス",
     "kind": "photo",
     "credit": {
      "by": "Diliff",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Kew_Gardens_Palm_House,_London_-_July_2009.jpg"
     }
    },
    "body": "ロンドン南西にある、1759年にできた植物園。世界でいちばん大きく多彩な、植物と菌類の収集を持つ。標本は850万点を超え、世界遺産。",
    "facts": [
     {
      "label": "場所",
      "text": "ロンドンの南西"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kew+Gardens+London",
    "src": [
     {
      "name": "Wikipedia「Kew Gardens」",
      "url": "https://en.wikipedia.org/wiki/Kew_Gardens",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「ロンドン」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%AD%E3%83%B3%E3%83%89%E3%83%B3",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Kew_Gardens_Palm_House,_London_-_July_2009.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.483291,
     "lon": -0.293095
    },
    "line": "中心から12km"
   },
   {
    "id": "piccadilly",
    "name": "ピカデリー・サーカス",
    "local": {
     "text": "Piccadilly Circus",
     "lang": "en",
     "roman": "Piccadilly Circus"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/uk/london/photos/open-happiness-piccadilly-circus-f9febdfb-960.webp",
     "small": "/guide/uk/london/photos/open-happiness-piccadilly-circus-f9febdfb-500.webp",
     "w": 960,
     "h": 638,
     "alt": "広告の看板が光るピカデリー・サーカス",
     "kind": "photo",
     "credit": {
      "by": "Jimmy Baikovicius",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Open_Happiness_Piccadilly_Circus_Blue-Pink_Hour_120917-1126-jikatu.jpg"
     }
    },
    "body": "1819年にリージェント・ストリートとピカデリーをつなぐために造った円形の交差点。北側の建物の動画の広告とネオンの看板で知られる。シャフツベリー記念噴水のアンテロスの像は、よく「エロス」と間違われる。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のピカデリー・サーカス駅（ベーカールー線・ピカデリー線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Piccadilly+Circus+London",
    "src": [
     {
      "name": "Wikipedia「Piccadilly Circus」",
      "url": "https://en.wikipedia.org/wiki/Piccadilly_Circus",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/West End」",
      "url": "https://en.wikivoyage.org/wiki/London/West_End",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Open_Happiness_Piccadilly_Circus_Blue-Pink_Hour_120917-1126-jikatu.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.510138,
     "lon": -0.133936
    },
    "area": "westend"
   },
   {
    "id": "belfast",
    "name": "軽巡洋艦ベルファスト",
    "local": {
     "text": "HMS Belfast",
     "lang": "en",
     "roman": "HMS Belfast"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/uk/london/photos/london-november-2013-14a-2f24fcb3-960.webp",
     "small": "/guide/uk/london/photos/london-november-2013-14a-2f24fcb3-500.webp",
     "w": 960,
     "h": 581,
     "alt": "テムズ川に浮かぶ軽巡洋艦ベルファスト",
     "kind": "photo",
     "credit": {
      "by": "Alvesgaspar",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:London_November_2013-14a.jpg"
     }
    },
    "body": "テムズ川に係留した博物館船で、帝国戦争博物館が運営する。1938年3月17日に進水したタウン級の軽巡洋艦。1943年12月の北ケープ沖海戦では、ドイツの戦艦シャルンホルストの撃沈に加わった。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のロンドン・ブリッジ駅（ジュビリー線・ノーザン線）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=HMS+Belfast+London",
    "src": [
     {
      "name": "Wikipedia「HMS Belfast」",
      "url": "https://en.wikipedia.org/wiki/HMS_Belfast",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Southwark」",
      "url": "https://en.wikivoyage.org/wiki/London/Southwark",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:London_November_2013-14a.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.506078,
     "lon": -0.081447
    },
    "line": "中心から3km",
    "area": "city"
   },
   {
    "id": "globe",
    "name": "シェイクスピア・グローブ座",
    "local": {
     "text": "Shakespeare's Globe",
     "lang": "en",
     "roman": "Shakespeare's Globe"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/uk/london/photos/the-globe-theatre-in-london-in-2-69c5a99c-960.webp",
     "small": "/guide/uk/london/photos/the-globe-theatre-in-london-in-2-69c5a99c-500.webp",
     "w": 960,
     "h": 720,
     "alt": "テムズ川南岸のシェイクスピア・グローブ座",
     "kind": "photo",
     "credit": {
      "by": "Amy Truter",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:The_Globe_Theatre,_in_London,_in_2011.jpg"
     }
    },
    "body": "シェイクスピアが戯曲を書いた、1599年に建てた劇場の復元。1997年に完成し、テムズ川の南岸のサザークにある。夏の上演が中心で、屋内のサム・ワナメイカー・プレイハウスもある。",
    "facts": [
     {
      "label": "行きかた",
      "text": "地下鉄のブラックフライアーズ駅かサザーク駅"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shakespeare%27s+Globe+London",
    "src": [
     {
      "name": "Wikipedia「Shakespeare's Globe」",
      "url": "https://en.wikipedia.org/wiki/Shakespeare's_Globe",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Bankside」",
      "url": "https://en.wikivoyage.org/wiki/London/Bankside",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:The_Globe_Theatre,_in_London,_in_2011.jpg",
      "seen": "2026-12-05"
     }
    ],
    "geo": {
     "lat": 51.508121,
     "lon": -0.097186
    },
    "area": "city"
   }
  ],
  "far": [
   {
    "id": "tower",
    "name": "ロンドン塔",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Tower+of+London",
    "km": 3.5
   },
   {
    "id": "towerbridge",
    "name": "タワーブリッジ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Tower+Bridge+London",
    "km": 3.4
   },
   {
    "id": "nhm",
    "name": "自然史博物館",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Natural+History+Museum+London",
    "km": 3.6
   },
   {
    "id": "vam",
    "name": "V＆A",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Victoria+and+Albert+Museum+London",
    "km": 3.3
   },
   {
    "id": "shard",
    "name": "ザ・シャード",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=The+Shard+London",
    "km": 2.7
   },
   {
    "id": "hyde",
    "name": "ハイド・パーク",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Hyde+Park+London",
    "km": 2.7
   },
   {
    "id": "kensington",
    "name": "ケンジントン宮殿",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kensington+Palace+London",
    "km": 4.4
   },
   {
    "id": "portobello",
    "name": "ポートベロー・ロード・マーケット",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Portobello+Road+Market+London",
    "km": 5.8
   },
   {
    "id": "camden",
    "name": "カムデン・マーケット",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Camden+Market+London",
    "km": 4.8
   },
   {
    "id": "greenwich",
    "name": "グリニッジ天文台",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Royal+Observatory%2C+Greenwich+London",
    "km": 9.0
   },
   {
    "id": "kew",
    "name": "キュー・ガーデンズ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kew+Gardens+London",
    "km": 12
   },
   {
    "id": "belfast",
    "name": "軽巡洋艦ベルファスト",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=HMS+Belfast+London",
    "km": 3.0
   }
  ],
  "map": {
   "mid": "1JkvqjSUU-DORw4vhJu4aeFz1w3erz-s",
   "title": "ロンドン｜見たいもの",
   "ll": "51.5093,-0.1166",
   "z": 12,
   "pins": 26
  }
 },
 "eat": {
  "kinds": [
   {
    "id": "local",
    "label": "イギリスの料理"
   },
   {
    "id": "quick",
    "label": "安く手早く"
   },
   {
    "id": "sweets",
    "label": "甘いもの"
   },
   {
    "id": "drinks",
    "label": "飲み物"
   }
  ],
  "items": [
   {
    "id": "fish-chips",
    "name": "フィッシュ＆チップス",
    "local": {
     "text": "Fish and chips",
     "lang": "en",
     "roman": "Fish and chips"
    },
    "body": "衣をつけて揚げた魚に、太く切って揚げたいも（チップス）を添えた料理。19世紀にイングランドで生まれ、イギリスの国民食とも言われる。ロック＆ソール・プレイスの品書きは、タラ・ハドック・カレイなどの魚を選べる。",
    "facts": [
     {
      "label": "どこで",
      "text": "ロック＆ソール・プレイス（コヴェント・ガーデンのフィッシュ＆チップスの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Fish+and+chips+London",
    "places": [
     "rock"
    ],
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Fish and chips」",
      "url": "https://en.wikipedia.org/wiki/Fish_and_chips",
      "seen": "2026-12-05"
     },
     {
      "name": "Rock & Sole Plaice「Menu」（店のサイトの品書き）",
      "url": "https://www.rockandsoleplaice.com/menu",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "full-breakfast",
    "name": "フル・ブレックファスト（イングランドの朝ごはん）",
    "local": {
     "text": "Full breakfast",
     "lang": "en",
     "roman": "Full breakfast"
    },
    "body": "焼いた肉などをたっぷりのせた、イギリスとアイルランドの朝ごはん。「フル・イングリッシュ」「フライアップ」とも呼ぶ。シンプソンズ・タバーンの朝の品書きは、卵・カンバーランド・ソーセージ・ベーコン・ブラック・プディング・マッシュルーム。",
    "facts": [
     {
      "label": "どこで",
      "text": "シンプソンズ・タバーン（シティのチョップハウス）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Full+breakfast+London",
    "places": [
     "simpsons"
    ],
    "kinds": [
     "local"
    ],
    "flags": {
     "pork": true
    },
    "src": [
     {
      "name": "Wikipedia「Full breakfast」",
      "url": "https://en.wikipedia.org/wiki/Full_breakfast",
      "seen": "2026-12-05"
     },
     {
      "name": "Simpson's Tavern「Breakfast」（店のサイトの品書き）",
      "url": "https://simpsonstavern.co.uk/menu/breakfast/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "sunday-roast",
    "name": "サンデー・ロースト",
    "local": {
     "text": "Sunday roast",
     "lang": "en",
     "roman": "Sunday roast"
    },
    "body": "日曜に食べる、イギリスの伝統の料理。焼いた肉・焼いたか潰したじゃがいも・ヨークシャー・プディングやグレイヴィー、詰めものなどの付け合わせがつく。",
    "facts": [
     {
      "label": "豚肉",
      "text": "焼く肉の種類は店で違う。品書きで確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sunday+roast+London",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Sunday roast」",
      "url": "https://en.wikipedia.org/wiki/Sunday_roast",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "pie-mash",
    "name": "パイ＆マッシュ",
    "local": {
     "text": "Pie and mash",
     "lang": "en",
     "roman": "Pie and mash"
    },
    "body": "ロンドンの港で生まれた、労働者の食べもの。ひき肉の牛肉のパイに、マッシュポテトと、リカーと呼ぶパセリのソースを添える。「コックニーの定番」と言われる。M. マンゼの品は、パイ・マッシュ・グリーン・リカー・ウナギ。",
    "facts": [
     {
      "label": "どこで",
      "text": "M. マンゼ（タワーブリッジ・ロードのパイ＆マッシュの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pie+and+mash+London",
    "places": [
     "manze"
    ],
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Pie and mash」",
      "url": "https://en.wikipedia.org/wiki/Pie_and_mash",
      "seen": "2026-12-05"
     },
     {
      "name": "M. Manze（店のサイト）",
      "url": "https://manze.co.uk/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "jellied-eels",
    "name": "ゼリー寄せのウナギ",
    "local": {
     "text": "Jellied eels",
     "lang": "en",
     "roman": "Jellied eels"
    },
    "body": "ウナギのぶつ切りをスパイス入りのだしで煮て、冷やして固めた料理。18世紀に、おもにロンドンのイースト・エンドで生まれた。ふつう冷たいまま食べる。M. マンゼの品書きにもウナギがある。",
    "facts": [
     {
      "label": "どこで",
      "text": "M. マンゼ（タワーブリッジ・ロードのパイ＆マッシュの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Jellied+eels+London",
    "places": [
     "manze"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Jellied eels」",
      "url": "https://en.wikipedia.org/wiki/Jellied_eels",
      "seen": "2026-12-05"
     },
     {
      "name": "M. Manze（店のサイト）",
      "url": "https://manze.co.uk/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "steak-kidney-pie",
    "name": "ステーキ＆キドニー・パイ",
    "local": {
     "text": "Steak and kidney pie",
     "lang": "en",
     "roman": "Steak and kidney pie"
    },
    "body": "牛肉の角切りと腎臓（キドニー）・玉ねぎを詰めたパイ。シンプソンズ・タバーンとルールズの品書きにある。",
    "facts": [
     {
      "label": "どこで",
      "text": "シンプソンズ・タバーン（シティのチョップハウス）・ルールズ（コヴェント・ガーデンのレストラン）"
     },
     {
      "label": "豚肉",
      "text": "腎臓は牛・羊・子牛・豚のどれかで、店で違う。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Steak+and+kidney+pie+London",
    "places": [
     "simpsons",
     "rules"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Steak and kidney pie」",
      "url": "https://en.wikipedia.org/wiki/Steak_and_kidney_pie",
      "seen": "2026-12-05"
     },
     {
      "name": "Simpson's Tavern「A la carte」（店のサイトの品書き）",
      "url": "https://simpsonstavern.co.uk/menu/a-la-carte/",
      "seen": "2026-12-05"
     },
     {
      "name": "Rules「Our Menus」（店のサイトの品書き）",
      "url": "https://rules.co.uk/our-menus/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "welsh-rarebit",
    "name": "ウェルシュ・ラビット（チーズのトースト）",
    "local": {
     "text": "Welsh rarebit",
     "lang": "en",
     "roman": "Welsh rarebit"
    },
    "body": "温かいチーズのソースをトーストにのせた料理。ソースにエールやマスタード、ウスターソースを入れることがある。名前に「ラビット（うさぎ）」とあるが、うさぎは入らない。ルールズの品書きにある。",
    "facts": [
     {
      "label": "どこで",
      "text": "ルールズ（コヴェント・ガーデンのレストラン）"
     },
     {
      "label": "アルコール",
      "text": "ソースにエールを入れる作りと入れない作りがある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Welsh+rarebit+London",
    "places": [
     "rules"
    ],
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Welsh rarebit」",
      "url": "https://en.wikipedia.org/wiki/Welsh_rarebit",
      "seen": "2026-12-05"
     },
     {
      "name": "Rules「Our Menus」（店のサイトの品書き）",
      "url": "https://rules.co.uk/our-menus/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "bangers-mash",
    "name": "バンガーズ＆マッシュ（ソーセージとマッシュポテト）",
    "local": {
     "text": "Bangers and mash",
     "lang": "en",
     "roman": "Bangers and mash"
    },
    "body": "ソーセージにマッシュポテトを添えた料理。玉ねぎのグレイヴィーをかけ、玉ねぎのいためものやグリーンピースがつくこともある。パブの定番の食事。",
    "facts": [
     {
      "label": "豚肉",
      "text": "ソーセージ・ひき肉の肉の種類は店で違う。品書きで確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bangers+and+mash+London",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Bangers and mash」",
      "url": "https://en.wikipedia.org/wiki/Bangers_and_mash",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "scotch-egg",
    "name": "スコッチ・エッグ",
    "local": {
     "text": "Scotch egg",
     "lang": "en",
     "roman": "Scotch egg"
    },
    "body": "ゆで卵をソーセージの肉で包み、パン粉をつけて焼くか揚げた食べもの。",
    "facts": [
     {
      "label": "豚肉",
      "text": "ソーセージ・ひき肉の肉の種類は店で違う。品書きで確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Scotch+egg+London",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Scotch egg」",
      "url": "https://en.wikipedia.org/wiki/Scotch_egg",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「Bangers and mash」",
      "url": "https://en.wikipedia.org/wiki/Bangers_and_mash",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "cornish-pasty",
    "name": "コーニッシュ・パスティ",
    "local": {
     "text": "Cornish pasty",
     "lang": "en",
     "roman": "Cornish pasty"
    },
    "body": "肉と野菜などの具を、折りたたんだ円い生地で包んで焼いたパイ。コーンウォールとデヴォンが名高いが、イギリス中に広がった。",
    "facts": [
     {
      "label": "豚肉",
      "text": "具は肉と野菜で、肉の種類は店で違う。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Cornish+pasty+London",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Cornish pasty」",
      "url": "https://en.wikipedia.org/wiki/Cornish_pasty",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "shepherds-pie",
    "name": "シェパーズ・パイ／コテージ・パイ",
    "local": {
     "text": "Shepherd's pie",
     "lang": "en",
     "roman": "Shepherd's pie"
    },
    "body": "ひき肉をマッシュポテトで覆って焼いた料理。「シェパーズ・パイ」と「コテージ・パイ」の名前は、同じ意味で使われる。",
    "facts": [
     {
      "label": "豚肉",
      "text": "ひき肉の種類は店で違う。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shepherd%27s+pie+London",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Shepherd's pie」",
      "url": "https://en.wikipedia.org/wiki/Shepherd's_pie",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "beef-wellington",
    "name": "ビーフ・ウェリントン",
    "local": {
     "text": "Beef Wellington",
     "lang": "en",
     "roman": "Beef Wellington"
    },
    "body": "牛のヒレ肉とデュクセル（きのこのペースト）をパイ生地で包んで焼いた料理。生ハムで包む作りもある。",
    "facts": [
     {
      "label": "豚肉",
      "text": "生ハム（豚）で包む作りと、包まない作りがある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Beef+Wellington+London",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Beef Wellington」",
      "url": "https://en.wikipedia.org/wiki/Beef_Wellington",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "yorkshire-pudding",
    "name": "ヨークシャー・プディング",
    "local": {
     "text": "Yorkshire pudding",
     "lang": "en",
     "roman": "Yorkshire pudding"
    },
    "body": "卵・小麦粉・牛乳か水の生地を焼いた、イギリスの付け合わせ。前菜ならオニオン・グレイヴィーで、主菜なら肉と一緒に食べるなど、いろいろな出しかたがある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Yorkshire+pudding+London",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Yorkshire pudding」",
      "url": "https://en.wikipedia.org/wiki/Yorkshire_pudding",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "toad-in-the-hole",
    "name": "トード・イン・ザ・ホール（ソーセージのヨークシャー・プディング焼き）",
    "local": {
     "text": "Toad in the hole",
     "lang": "en",
     "roman": "Toad in the hole"
    },
    "body": "ソーセージをヨークシャー・プディングの生地に入れて焼いた料理。オニオン・グレイヴィー、マッシュポテト、野菜を添える。",
    "facts": [
     {
      "label": "豚肉",
      "text": "ソーセージの肉の種類は店で違う。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Toad+in+the+hole+London",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Toad in the hole」",
      "url": "https://en.wikipedia.org/wiki/Toad_in_the_hole",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "ploughmans",
    "name": "プラウマンズ・ランチ",
    "local": {
     "text": "Ploughman's lunch",
     "lang": "en",
     "roman": "Ploughman's lunch"
    },
    "body": "パン・チーズ・玉ねぎ（生か酢漬け）が主役の、冷たい昼ごはん。ハム・サラダ・ゆで卵・りんごを足すことがあり、バターとブランストンなどの甘いピクルスを添える。",
    "facts": [
     {
      "label": "豚肉",
      "text": "ハムを足す店と足さない店がある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ploughman%27s+lunch+London",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Ploughman's lunch」",
      "url": "https://en.wikipedia.org/wiki/Ploughman's_lunch",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "black-pudding",
    "name": "ブラック・プディング（血のソーセージ）",
    "local": {
     "text": "Black pudding",
     "lang": "en",
     "roman": "Black pudding"
    },
    "body": "血を使ったソーセージ。豚（まれに牛）の血に、豚の脂か牛の脂、燕麦や大麦などの穀物を混ぜる。シンプソンズ・タバーンの朝の品書きにある。",
    "facts": [
     {
      "label": "どこで",
      "text": "シンプソンズ・タバーン（シティのチョップハウス）"
     },
     {
      "label": "豚肉",
      "text": "豚の血と脂で作るのがふつうだが、牛の血と脂のこともある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Black+pudding+London",
    "places": [
     "simpsons"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Black pudding」",
      "url": "https://en.wikipedia.org/wiki/Black_pudding",
      "seen": "2026-12-05"
     },
     {
      "name": "Simpson's Tavern「Breakfast」（店のサイトの品書き）",
      "url": "https://simpsonstavern.co.uk/menu/breakfast/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "bubble-squeak",
    "name": "バブル・アンド・スクィーク（じゃがいもとキャベツの炒め）",
    "local": {
     "text": "Bubble and squeak",
     "lang": "en",
     "roman": "Bubble and squeak"
    },
    "body": "火を通したじゃがいもとキャベツを混ぜて焼いた、イギリスの料理。18世紀から知られている。シンプソンズ・タバーンの品書きに、付け合わせとしてある。",
    "facts": [
     {
      "label": "どこで",
      "text": "シンプソンズ・タバーン（シティのチョップハウス）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bubble+and+squeak+London",
    "places": [
     "simpsons"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Bubble and squeak」",
      "url": "https://en.wikipedia.org/wiki/Bubble_and_squeak",
      "seen": "2026-12-05"
     },
     {
      "name": "Simpson's Tavern「A la carte」（店のサイトの品書き）",
      "url": "https://simpsonstavern.co.uk/menu/a-la-carte/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "sausage-roll",
    "name": "ソーセージ・ロール",
    "local": {
     "text": "Sausage roll",
     "lang": "en",
     "roman": "Sausage roll"
    },
    "body": "ソーセージの肉をパイ生地で巻いて焼いた食べもの。イギリス料理を代表するものとされる。",
    "facts": [
     {
      "label": "豚肉",
      "text": "ソーセージ・ひき肉の肉の種類は店で違う。品書きで確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sausage+roll+London",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Sausage roll」",
      "url": "https://en.wikipedia.org/wiki/Sausage_roll",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「Bangers and mash」",
      "url": "https://en.wikipedia.org/wiki/Bangers_and_mash",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "tikka-masala",
    "name": "チキン・ティッカ・マサラ",
    "local": {
     "text": "Chicken tikka masala",
     "lang": "en",
     "roman": "Chicken tikka masala"
    },
    "body": "焼いた鶏肉（チキン・ティッカ）を、クリームのスパイスのソース（マサラ）で煮込んだカレー。イギリスで生まれたとされ、世界中の店にある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Chicken+tikka+masala+London",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Chicken tikka masala」",
      "url": "https://en.wikipedia.org/wiki/Chicken_tikka_masala",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "sticky-toffee",
    "name": "スティッキー・トフィー・プディング",
    "local": {
     "text": "Sticky toffee pudding",
     "lang": "en",
     "roman": "Sticky toffee pudding"
    },
    "body": "しっとりしたスポンジに、トフィーのソースをかけた、イギリスのデザート。バニラのカスタードかアイスを添える。ロック＆ソール・プレイスとルールズの品書きにある。",
    "facts": [
     {
      "label": "どこで",
      "text": "ロック＆ソール・プレイス（コヴェント・ガーデンのフィッシュ＆チップスの店）・ルールズ（コヴェント・ガーデンのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sticky+toffee+pudding+London",
    "places": [
     "rock",
     "rules"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Sticky toffee pudding」",
      "url": "https://en.wikipedia.org/wiki/Sticky_toffee_pudding",
      "seen": "2026-12-05"
     },
     {
      "name": "Rock & Sole Plaice「Menu」（店のサイトの品書き）",
      "url": "https://www.rockandsoleplaice.com/menu",
      "seen": "2026-12-05"
     },
     {
      "name": "Rules「Our Menus」（店のサイトの品書き）",
      "url": "https://rules.co.uk/our-menus/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "eton-mess",
    "name": "イートン・メス",
    "local": {
     "text": "Eton mess",
     "lang": "en",
     "roman": "Eton mess"
    },
    "body": "いちごなどのベリーに、メレンゲとホイップクリームを混ぜたイギリスのデザート。1893年に初めて文字になり、イートン校が発祥と言われる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Eton+mess+London",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Eton mess」",
      "url": "https://en.wikipedia.org/wiki/Eton_mess",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "bakewell-tart",
    "name": "ベイクウェル・タルト",
    "local": {
     "text": "Bakewell tart",
     "lang": "en",
     "roman": "Bakewell tart"
    },
    "body": "ダービシャーのベイクウェルの町から生まれた伝統の菓子。サクサクのタルト生地に、ラズベリーのジャムとアーモンドの生地（フランジパーヌ）を重ね、スライスアーモンドをのせる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bakewell+tart+London",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Bakewell tart」",
      "url": "https://en.wikipedia.org/wiki/Bakewell_tart",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "treacle-tart",
    "name": "トリークル・タルト",
    "local": {
     "text": "Treacle tart",
     "lang": "en",
     "roman": "Treacle tart"
    },
    "body": "ゴールデン・シロップ（糖蜜の一種）を詰めたイギリスのタルト。19世紀後半のレシピの本が、いちばん古い記録とされる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Treacle+tart+London",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Treacle tart」",
      "url": "https://en.wikipedia.org/wiki/Treacle_tart",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "banoffee",
    "name": "バノフィー・パイ",
    "local": {
     "text": "Banoffee pie",
     "lang": "en",
     "roman": "Banoffee pie"
    },
    "body": "バナナ・ホイップクリーム・濃いキャラメルを、タルトか砕いたビスケットの土台に重ねたイギリスのデザート。名前は「バナナ」と「トフィー」を合わせた言葉。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Banoffee+pie+London",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Banoffee pie」",
      "url": "https://en.wikipedia.org/wiki/Banoffee_pie",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "cream-tea",
    "name": "クリーム・ティー（スコーンとクロテッド・クリーム）",
    "local": {
     "text": "Cream tea",
     "lang": "en",
     "roman": "Cream tea"
    },
    "body": "紅茶・スコーン・クロテッド・クリーム・ジャム（バターもつくことがある）をそろえた、午後のお茶。デヴォンとコーンウォールが名高い。メゾン・ベルトーのスコーンは、クロテッド・クリームとジャムつき。",
    "facts": [
     {
      "label": "どこで",
      "text": "メゾン・ベルトー（ソーホーのパティスリー）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Cream+tea+London",
    "places": [
     "bertaux"
    ],
    "kinds": [
     "sweets",
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Cream tea」",
      "url": "https://en.wikipedia.org/wiki/Cream_tea",
      "seen": "2026-12-05"
     },
     {
      "name": "Maison Bertaux「Menu」（店のサイトの品書き）",
      "url": "https://www.maisonbertaux.com/menu",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "crumpet",
    "name": "クランペット",
    "local": {
     "text": "Crumpet",
     "lang": "en",
     "roman": "Crumpet"
    },
    "body": "水か牛乳・小麦粉・イーストの生地を、鉄板で焼いた小さなパン。甘くない。イギリスで生まれた。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Crumpet+London",
    "kinds": [
     "sweets",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Crumpet」",
      "url": "https://en.wikipedia.org/wiki/Crumpet",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "real-ale",
    "name": "リアルエール（パブの樽のビール）",
    "local": {
     "text": "Real ale",
     "lang": "en",
     "roman": "Real ale"
    },
    "body": "樽の中で2度めの発酵をさせて熟成し、炭酸ガスを使わずに注ぐ、昔ながらの作りのエール。チャーチル・アームズはリアルエールで知られる。",
    "facts": [
     {
      "label": "どこで",
      "text": "チャーチル・アームズ（ケンジントンのパブ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Real+ale+London",
    "places": [
     "churchill"
    ],
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Real ale」",
      "url": "https://en.wikipedia.org/wiki/Real_ale",
      "seen": "2026-12-05"
     },
     {
      "name": "The Churchill Arms（店のサイト）",
      "url": "https://www.churchillarmskensington.co.uk/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "cider",
    "name": "サイダー（りんごの発泡酒）",
    "local": {
     "text": "Cider",
     "lang": "en",
     "roman": "Cider"
    },
    "body": "りんごの汁を発酵させた酒。イギリスの「サイダー」は、日本のサイダーとは違い、お酒。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Cider+London",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Cider」",
      "url": "https://en.wikipedia.org/wiki/Cider",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "pimms",
    "name": "ピムズ",
    "local": {
     "text": "Pimm's",
     "lang": "en",
     "roman": "Pimm's"
    },
    "body": "ジンをもとにした、フルーツ入りのイギリスの酒。1823年にジェームズ・ピムが作り始めた。ピムズ・ナンバー1・カップのカクテルが定番。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pimm%27s+London",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Pimm's」",
      "url": "https://en.wikipedia.org/wiki/Pimm's",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "afternoon-tea",
    "name": "アフタヌーン・ティー",
    "local": {
     "text": "Afternoon tea",
     "lang": "en",
     "roman": "Afternoon tea"
    },
    "body": "紅茶と軽い食べものをそろえた、午後のお茶。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Afternoon+tea+London",
    "kinds": [
     "sweets",
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Afternoon tea」",
      "url": "https://en.wikipedia.org/wiki/Afternoon_tea",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「British cuisine」",
      "url": "https://en.wikipedia.org/wiki/British_cuisine",
      "seen": "2026-12-05"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "rock",
    "name": "ロック＆ソール・プレイス（コヴェント・ガーデンのフィッシュ＆チップスの店）",
    "what": "1871年に始めた、ロンドンでいちばん古いというフィッシュ＆チップスの店。品書きにタラ（コッド）・ハドック・カレイのフィッシュ＆チップス、ステーキ＆エールのパイ、ロンドン・サヴェロイ（燻して蒸した牛のソーセージ）、スティッキー・トフィー・プディング。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Rock+%26+Sole+Plaice+London",
    "src": [
     {
      "name": "Rock & Sole Plaice「Menu」（店のサイトの品書き）",
      "url": "https://www.rockandsoleplaice.com/menu",
      "seen": "2026-12-05"
     },
     {
      "name": "Rock & Sole Plaice（店のサイト）",
      "url": "https://www.rockandsoleplaice.com/",
      "seen": "2026-12-05"
     }
    ],
    "roman": "Rock & Sole Plaice",
    "went": false
   },
   {
    "id": "simpsons",
    "name": "シンプソンズ・タバーン（シティのチョップハウス）",
    "what": "1757年からの店。昔ながらのイギリス料理の店で、ステュード・チーズ（チーズを煮た料理）とポーク・ベリーのクラックリングで知られる。品書きにステーキ＆キドニー・パイ、付け合わせのバブル・アンド・スクィーク、朝の品書きにソーセージ・ベーコン・ブラック・プディング。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Simpson%27s+Tavern+London",
    "src": [
     {
      "name": "Simpson's Tavern（店のサイト）",
      "url": "https://simpsonstavern.co.uk/",
      "seen": "2026-12-05"
     },
     {
      "name": "Simpson's Tavern「A la carte」（店のサイトの品書き）",
      "url": "https://simpsonstavern.co.uk/menu/a-la-carte/",
      "seen": "2026-12-05"
     },
     {
      "name": "Simpson's Tavern「Breakfast」（店のサイトの品書き）",
      "url": "https://simpsonstavern.co.uk/menu/breakfast/",
      "seen": "2026-12-05"
     }
    ],
    "roman": "Simpson's Tavern",
    "km": 3.0,
    "went": false
   },
   {
    "id": "manze",
    "name": "M. マンゼ（タワーブリッジ・ロードのパイ＆マッシュの店）",
    "what": "1902年からのパイ＆マッシュの店。品はパイ・マッシュ・グリーン・リカー（パセリのソース）・ウナギ。",
    "maps": "https://www.google.com/maps/search/?api=1&query=M.+Manze+London",
    "src": [
     {
      "name": "M. Manze（店のサイト）",
      "url": "https://manze.co.uk/",
      "seen": "2026-12-05"
     }
    ],
    "roman": "M. Manze",
    "km": 2.9,
    "went": false
   },
   {
    "id": "rules",
    "name": "ルールズ（コヴェント・ガーデンのレストラン）",
    "what": "1798年にトマス・ルールが始めた、ロンドンでいちばん古いというレストラン。品書きにステーキ＆キドニーのパイとプディング、ウェルシュ・ラビット、スティッキー・トフィー・プディング、ゴールデン・シロップ・スポンジ。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Rules+London",
    "src": [
     {
      "name": "Rules「Our Menus」（店のサイトの品書き）",
      "url": "https://rules.co.uk/our-menus/",
      "seen": "2026-12-05"
     }
    ],
    "roman": "Rules",
    "went": false
   },
   {
    "id": "bertaux",
    "name": "メゾン・ベルトー（ソーホーのパティスリー）",
    "what": "1871年からソーホーにある菓子の店。品書きのスコーンは、クロテッド・クリームとジャムつき。エクレア・タルトなどの菓子も焼く。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Maison+Bertaux+London",
    "src": [
     {
      "name": "Maison Bertaux「Menu」（店のサイトの品書き）",
      "url": "https://www.maisonbertaux.com/menu",
      "seen": "2026-12-05"
     }
    ],
    "roman": "Maison Bertaux"
   },
   {
    "id": "churchill",
    "name": "チャーチル・アームズ（ケンジントンのパブ）",
    "what": "1750年に建ったパブ。リアルエール（樽の中で熟成させるビール）と、タイ料理で知られる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=The+Churchill+Arms+London",
    "src": [
     {
      "name": "The Churchill Arms（店のサイト）",
      "url": "https://www.churchillarmskensington.co.uk/",
      "seen": "2026-12-05"
     }
    ],
    "roman": "The Churchill Arms",
    "km": 4.9
   }
  ],
  "map": {
   "mid": "13fDaw_x9hMvFBc9IiDvgwTcnLii0QZk",
   "title": "ロンドン｜食べたいもの",
   "ll": "51.5056,-0.1388",
   "z": 12,
   "pins": 6
  }
 },
 "buy": {
  "items": [
   {
    "id": "earlgrey",
    "name": "アールグレイの紅茶",
    "local": {
     "text": "Earl Grey tea",
     "lang": "en",
     "roman": "Earl Grey tea"
    },
    "body": "ベルガモットの皮の油で香りをつけた紅茶。トワイニングは、世界でいちばん古くから使い続けられている会社のロゴを持つ紅茶の会社。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Earl+Grey+tea+London",
    "src": [
     {
      "name": "Wikipedia「Earl Grey tea」",
      "url": "https://en.wikipedia.org/wiki/Earl_Grey_tea",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「Twinings」",
      "url": "https://en.wikipedia.org/wiki/Twinings",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "fortnum",
    "name": "フォートナム＆メイソンの紅茶とお菓子",
    "local": {
     "text": "Fortnum & Mason",
     "lang": "en",
     "roman": "Fortnum & Mason"
    },
    "body": "ピカデリー181番の、1707年にできた高級な食料品の百貨店。「お茶を買って、お茶を飲める」と紹介されている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Fortnum+%26+Mason+London",
    "src": [
     {
      "name": "Wikipedia「Fortnum & Mason」",
      "url": "https://en.wikipedia.org/wiki/Fortnum_%26_Mason",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London/Westminster」",
      "url": "https://en.wikivoyage.org/wiki/London/Westminster",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "shortbread",
    "name": "ショートブレッド",
    "local": {
     "text": "Shortbread",
     "lang": "en",
     "roman": "Shortbread"
    },
    "body": "バター・白砂糖・小麦粉で作る、スコットランドの昔ながらのビスケット。クリスマスや年越しの行事と結びつく。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shortbread+London",
    "src": [
     {
      "name": "Wikipedia「Shortbread」",
      "url": "https://en.wikipedia.org/wiki/Shortbread",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "marmite",
    "name": "マーマイト",
    "local": {
     "text": "Marmite",
     "lang": "en",
     "roman": "Marmite"
    },
    "body": "1902年にできた、イギリスの酵母エキスのペースト。ビールを造るときの残りから作る。バターを塗ったトーストに塗って食べる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Marmite+London",
    "src": [
     {
      "name": "Wikipedia「Marmite」",
      "url": "https://en.wikipedia.org/wiki/Marmite",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "umbrella",
    "name": "傘",
    "local": {
     "text": "Umbrella",
     "lang": "en",
     "roman": "Umbrella"
    },
    "body": "1830年から続くジェームズ・スミス＆サンズの傘。男性用・女性用・折りたたみの傘と、杖がある。",
    "facts": [
     {
      "label": "どこで",
      "text": "ジェームズ・スミス＆サンズ（傘の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Umbrella+London",
    "places": [
     "james"
    ],
    "src": [
     {
      "name": "James Smith & Sons（店のサイト）",
      "url": "https://www.james-smith.co.uk/",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "coffee",
    "name": "コーヒー豆",
    "local": {
     "text": "Coffee beans",
     "lang": "en",
     "roman": "Coffee beans"
    },
    "body": "モンマス・コーヒーは、単一の農園・組合から豆を仕入れて煎る。ネットでも豆を買える。",
    "facts": [
     {
      "label": "どこで",
      "text": "モンマス・コーヒー（コヴェント・ガーデンのコーヒー豆の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Coffee+beans+London",
    "places": [
     "monmouth"
    ],
    "src": [
     {
      "name": "Monmouth Coffee Company（店のサイト）",
      "url": "https://www.monmouthcoffee.co.uk/",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "liberty",
    "name": "リバティの生地",
    "local": {
     "text": "Liberty Tana Lawn",
     "lang": "en",
     "roman": "Liberty Tana Lawn"
    },
    "body": "リバティの生地の売り場には、コットンの「タナ・ローン」とシルクが並ぶ。",
    "facts": [
     {
      "label": "どこで",
      "text": "リバティ（グレート・マールボロ・ストリートの百貨店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Liberty+Tana+Lawn+London",
    "places": [
     "liberty"
    ],
    "src": [
     {
      "name": "Liberty（店のサイト）",
      "url": "https://www.libertylondon.com/",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「Liberty (department store)」",
      "url": "https://en.wikipedia.org/wiki/Liberty_(department_store)",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "toy",
    "name": "ハムリーズのおもちゃ",
    "local": {
     "text": "Hamleys",
     "lang": "en",
     "roman": "Hamleys"
    },
    "body": "1760年に始まった、世界でいちばん古いと言われるおもちゃ屋。いまの旗艦店はリージェント・ストリートにある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Hamleys+London",
    "src": [
     {
      "name": "Wikipedia「Hamleys」",
      "url": "https://en.wikipedia.org/wiki/Hamleys",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "antiques",
    "name": "ポートベローのアンティーク",
    "local": {
     "text": "Portobello Road Market",
     "lang": "en",
     "roman": "Portobello Road Market"
    },
    "body": "ポートベロー・ロードの土曜の市は、古着・パン菓子・アンティークで知られる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Portobello+Road+Market+London",
    "src": [
     {
      "name": "Wikipedia「Portobello Road Market」",
      "url": "https://en.wikipedia.org/wiki/Portobello_Road_Market",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "pimms",
    "name": "ピムズの瓶",
    "local": {
     "text": "Pimm's",
     "lang": "en",
     "roman": "Pimm's"
    },
    "body": "1823年にジェームズ・ピムが作り始めた、ジンをもとにしたフルーツ入りの酒。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pimm%27s+London",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Pimm's」",
      "url": "https://en.wikipedia.org/wiki/Pimm's",
      "seen": "2026-12-05"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "james",
    "name": "ジェームズ・スミス＆サンズ（傘の店）",
    "what": "1830年から続く傘の店。品の一覧に、男性・女性用の傘、折りたたみ傘、杖。修理の窓口もある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=James+Smith+%26+Sons+London",
    "src": [
     {
      "name": "James Smith & Sons（店のサイト）",
      "url": "https://www.james-smith.co.uk/",
      "seen": "2026-12-05"
     }
    ],
    "roman": "James Smith & Sons"
   },
   {
    "id": "monmouth",
    "name": "モンマス・コーヒー（コヴェント・ガーデンのコーヒー豆の店）",
    "what": "単一の農園・組合から豆を仕入れ、煎って売る店。ネットでも豆を買える。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Monmouth+Coffee+Company+London",
    "src": [
     {
      "name": "Monmouth Coffee Company（店のサイト）",
      "url": "https://www.monmouthcoffee.co.uk/",
      "seen": "2026-12-05"
     }
    ],
    "roman": "Monmouth Coffee Company"
   },
   {
    "id": "liberty",
    "name": "リバティ（グレート・マールボロ・ストリートの百貨店）",
    "what": "グレート・マールボロ・ストリートに建つ百貨店。生地の売り場に、コットンの「タナ・ローン」とシルクがある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Liberty+London",
    "src": [
     {
      "name": "Wikipedia「Liberty (department store)」",
      "url": "https://en.wikipedia.org/wiki/Liberty_(department_store)",
      "seen": "2026-12-05"
     },
     {
      "name": "Liberty（店のサイト）",
      "url": "https://www.libertylondon.com/",
      "seen": "2026-12-05"
     }
    ],
    "roman": "Liberty"
   }
  ],
  "map": {
   "mid": "1g9GOPgVxR52lBq9J3NriQKPhPVXVrCw",
   "title": "ロンドン｜買いたいもの",
   "ll": "51.5153,-0.1334",
   "z": 14,
   "pins": 3
  }
 },
 "videos": {
  "streams": {
   "country": "uk",
   "city": "ロンドン"
  },
  "shorts": []
 },
 "basics": {
  "summary": [
   {
    "id": "season",
    "icon": "sun",
    "label": "旬の季節",
    "value": "5〜10月",
    "lead": "平年の最高気温が16〜24℃",
    "to": "#guide-season"
   },
   {
    "id": "safety",
    "icon": "key",
    "label": "治安",
    "value": "スリ・ひったくりに注意",
    "lead": "地下鉄・観光名所・スマホ",
    "to": "#guide-safety"
   },
   {
    "id": "budget",
    "icon": "wallet",
    "label": "乗り物の目安",
    "value": "タッチで乗る",
    "lead": "地下鉄・バス・鉄道",
    "to": "#budget"
   },
   {
    "id": "transit",
    "icon": "train",
    "label": "移動",
    "value": "地下鉄11路線",
    "lead": "世界最古の地下鉄",
    "to": "#guide-transit"
   }
  ],
  "guides": [
   {
    "id": "airport",
    "icon": "plane",
    "title": "空港から市内へ",
    "lead": "空港は6つ。電車か地下鉄か、コーチで",
    "parts": [
     {
      "h": "",
      "text": "ロンドンには6つの空港がある（ヒースロー・ガトウィック・スタンステッド・ルートン・ロンドン・シティ・サウスエンド）。ヒースローが主な空港。"
     },
     {
      "h": "",
      "text": "どの空港も市内と公共の乗り物でつながる。いちばん早いのは、電車か地下鉄かコーチ。"
     },
     {
      "h": "",
      "text": "ルートン空港は市内から約30マイル。電車でルートン・エアポート・パークウェイからセント・パンクラスへ、またはバスでヴィクトリアへ。"
     },
     {
      "h": "",
      "text": "ロンドン・シティ空港は、カナリー・ワーフから5.6km。ドックランズ・ライト・レイルウェイか、バス・タクシーで。"
     },
     {
      "h": "",
      "text": "パリ・ブリュッセルなどからのユーロスターは、セント・パンクラス・インターナショナル駅に着く（パリ北駅から約2時間15分）。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「London」",
      "url": "https://en.wikivoyage.org/wiki/London",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "transit",
    "icon": "train",
    "title": "市内の乗り物",
    "lead": "オイスターカードか決済カードをタッチ",
    "parts": [
     {
      "h": "",
      "text": "地下鉄（チューブ）は世界最古で、1863年に開業した。中心部とその北に11路線ある。"
     },
     {
      "h": "",
      "text": "オイスターカードか非接触の決済カードで、黄色い読み取り機に、乗るときと出るときにタッチする。バリアが開いていても必ずタッチする。"
     },
     {
      "h": "",
      "text": "バスは赤い二階建て。観光客にはいちばん安く、たいていいちばんいい足と紹介されている。"
     },
     {
      "h": "",
      "text": "切符か決済カードのタッチがないと、ペナルティ運賃を取られる。乗る前に買う。"
     },
     {
      "h": "",
      "text": "クリスマス・イブは公共の乗り物が早く終わり、クリスマスの当日は一日止まる。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「London」",
      "url": "https://en.wikivoyage.org/wiki/London",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia（日本語）「ロンドン地下鉄」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%AD%E3%83%B3%E3%83%89%E3%83%B3%E5%9C%B0%E4%B8%8B%E9%89%84",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikipedia「Oyster card」",
      "url": "https://en.wikipedia.org/wiki/Oyster_card",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "pay",
    "icon": "currency",
    "title": "払いかたとチップ",
    "lead": "通貨はポンド。ETAを先に",
    "parts": [
     {
      "h": "",
      "text": "通貨はポンド（GBP）。1ポンドは約209円（2026年12月4日の欧州中央銀行の参照レートで直した）。"
     },
     {
      "h": "",
      "text": "電子渡航認証（ETA）が、日本のパスポートでイギリスに入る人は必要。申請料は20ポンド（約4,170円。2026年4月8日時点）、有効は2年。"
     },
     {
      "h": "",
      "text": "ATMで現金を引き出している最中に、後ろから声をかけて、振り向いた隙にカードや現金を取る手口がある。"
     }
    ],
    "src": [
     {
      "name": "欧州中央銀行（ユーロの参照レート）",
      "url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
      "seen": "2026-12-05"
     },
     {
      "name": "外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html",
      "seen": "2026-12-05"
     },
     {
      "name": "英国政府「Electronic Travel Authorisation（ETA）」",
      "url": "https://www.gov.uk/eta",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "sim",
    "icon": "sim",
    "title": "ネットと SIM",
    "lead": "無料の Wi-Fi は多くない",
    "parts": [
     {
      "h": "",
      "text": "ロンドンは、無料の公共 Wi-Fi が多い街ではない。ただし、増えている。"
     },
     {
      "h": "",
      "text": "リバー・フェスティバル・ホールは登録なしで、大英図書館は登録して、館内で無料のネットが使える。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「London」",
      "url": "https://en.wikivoyage.org/wiki/London",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "safety",
    "icon": "key",
    "title": "治安のコツ",
    "lead": "スリ・ひったくり・偽警察官",
    "parts": [
     {
      "h": "",
      "text": "地下鉄やバスの中で、犯人の集団が、わざと体に触れたり取り囲んだりして、旅行者の財布を抜く。"
     },
     {
      "h": "",
      "text": "観光名所で、旅行者に話しかけて路線図で視界をさえぎり、その隙に仲間が鞄から財布を抜く。"
     },
     {
      "h": "",
      "text": "駅の出入口などの人通りの多い所から後をつけ、人のいない通りで鞄やスマートフォンを奪う（ひったくり）。スマートフォンのひったくりは、バイクで来ることが多い。"
     },
     {
      "h": "",
      "text": "旅行者を装った仲間が写真や道をたのみ、そこへ私服の警察官を名乗る人が来て、財布やカードの暗証番号を出させる偽警察官に注意する。"
     },
     {
      "h": "水道水",
      "text": "水道水は、石灰分が多いが先進国の水質基準を満たしていて、ふつうはそのまま飲んでも問題ない。"
     }
    ],
    "src": [
     {
      "name": "外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html",
      "seen": "2026-12-05"
     },
     {
      "name": "Wikivoyage「London」",
      "url": "https://en.wikivoyage.org/wiki/London",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "id": "phrases",
    "icon": "phrase",
    "title": "英語のひとこと",
    "lead": "Hello（ハロー）＝こんにちは",
    "parts": [],
    "src": [
     {
      "name": "Wikivoyage「English phrasebook」",
      "url": "https://en.wikivoyage.org/wiki/English_phrasebook",
      "seen": "2026-12-05"
     }
    ],
    "words": [
     {
      "local": {
       "text": "Hello",
       "lang": "en",
       "roman": "hello",
       "kana": "ハロー"
      },
      "jp": "こんにちは"
     },
     {
      "local": {
       "text": "Thank you",
       "lang": "en",
       "roman": "thank you",
       "kana": "サンキュー"
      },
      "jp": "ありがとう"
     },
     {
      "local": {
       "text": "Cheers",
       "lang": "en",
       "roman": "cheers",
       "kana": "チアーズ"
      },
      "jp": "ありがとう・乾杯"
     },
     {
      "local": {
       "text": "Sorry",
       "lang": "en",
       "roman": "sorry",
       "kana": "ソーリー"
      },
      "jp": "すみません（ぶつかったとき）"
     },
     {
      "local": {
       "text": "Excuse me",
       "lang": "en",
       "roman": "excuse me",
       "kana": "エクスキューズ・ミー"
      },
      "jp": "すみません（声をかけるとき）"
     },
     {
      "local": {
       "text": "Please",
       "lang": "en",
       "roman": "please",
       "kana": "プリーズ"
      },
      "jp": "お願いします"
     },
     {
      "local": {
       "text": "How much is this?",
       "lang": "en",
       "roman": "how much is this",
       "kana": "ハウ・マッチ・イズ・ディス？"
      },
      "jp": "これはいくらですか？"
     },
     {
      "local": {
       "text": "Could I have the bill, please?",
       "lang": "en",
       "roman": "could i have the bill please",
       "kana": "クッダイ・ハヴ・ザ・ビル・プリーズ？"
      },
      "jp": "お勘定をお願いします"
     },
     {
      "local": {
       "text": "Where is the toilet?",
       "lang": "en",
       "roman": "where is the toilet",
       "kana": "ウェア・イズ・ザ・トイレット？"
      },
      "jp": "トイレはどこですか？"
     },
     {
      "local": {
       "text": "Mind the gap",
       "lang": "en",
       "roman": "mind the gap",
       "kana": "マインド・ザ・ギャップ"
      },
      "jp": "電車とホームのすき間に注意"
     }
    ]
   }
  ],
  "season": {
   "id": "season",
   "icon": "sun",
   "title": "季節と行事",
   "lead": "歩きやすいのは5〜10月",
   "parts": [
    {
     "h": "歩きやすい季節",
     "text": "平年の最高気温が16〜24℃になるのは5〜10月。雨は一年じゅう降り、月に45〜79mm。"
    },
    {
     "h": "祝日",
     "text": "クリスマス・イブは公共の乗り物が早く終わり、クリスマスの当日は一日止まる。"
    },
    {
     "h": "時差",
     "text": "イギリスは冬はUTC+0で日本より9時間遅く、夏時間（3月の最後の日曜から10月の最後の日曜まで）はUTC+1で8時間遅い。"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Climate of London」",
     "url": "https://en.wikipedia.org/wiki/Climate_of_London",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikivoyage「London」",
     "url": "https://en.wikivoyage.org/wiki/London",
     "seen": "2026-12-05"
    },
    {
     "name": "Wikipedia「Time in the United Kingdom」",
     "url": "https://en.wikipedia.org/wiki/Time_in_the_United_Kingdom",
     "seen": "2026-12-05"
    }
   ]
  },
  "budget": {
   "rows": [],
   "tips": [],
   "days": [],
   "extras": [
    {
     "label": "電子渡航認証（ETA）",
     "local": "20ポンド",
     "yen": "4,170円",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html",
       "seen": "2026-12-05"
      },
      {
       "name": "英国政府「Electronic Travel Authorisation（ETA）」",
       "url": "https://www.gov.uk/eta",
       "seen": "2026-12-05"
      }
     ]
    },
    {
     "label": "フィッシュ＆チップス（タラ・レギュラー）",
     "local": "23ポンド",
     "yen": "4,800円",
     "src": [
      {
       "name": "Rock & Sole Plaice「Menu」（店のサイトの品書き）",
       "url": "https://www.rockandsoleplaice.com/menu",
       "seen": "2026-12-05"
      }
     ]
    },
    {
     "label": "ステーキ＆キドニー・パイ（シンプソンズ・タバーン）",
     "local": "14.85ポンド",
     "yen": "3,100円",
     "src": [
      {
       "name": "Simpson's Tavern「A la carte」（店のサイトの品書き）",
       "url": "https://simpsonstavern.co.uk/menu/a-la-carte/",
       "seen": "2026-12-05"
      }
     ]
    },
    {
     "label": "ステーキ＆キドニー・パイ（ルールズ）",
     "local": "26.95ポンド",
     "yen": "5,620円",
     "src": [
      {
       "name": "Rules「Our Menus」（店のサイトの品書き）",
       "url": "https://rules.co.uk/our-menus/",
       "seen": "2026-12-05"
      }
     ]
    },
    {
     "label": "スティッキー・トフィー・プディング（ルールズ）",
     "local": "11.50ポンド",
     "yen": "2,400円",
     "src": [
      {
       "name": "Rules「Our Menus」（店のサイトの品書き）",
       "url": "https://rules.co.uk/our-menus/",
       "seen": "2026-12-05"
      }
     ]
    }
   ],
   "rate": "1ポンドは約209円。ポンド（GBP）は変動相場で、円は1ユーロ＝0.83413ポンド・173.95円（2026年12月4日の欧州中央銀行の参照レート）で直した。",
   "rateSrc": [
    {
     "name": "欧州中央銀行（ユーロの参照レート）",
     "url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
     "seen": "2026-12-05"
    }
   ]
  },
  "pack": [
   {
    "icon": "passport",
    "label": "パスポートと、事前に取る電子渡航認証（ETA）",
    "why": "ETAがないと飛行機に乗せてもらえない。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html",
      "seen": "2026-12-05"
     },
     {
      "name": "英国政府「Electronic Travel Authorisation（ETA）」",
      "url": "https://www.gov.uk/eta",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "icon": "coin",
    "label": "海外で使える決済カード",
    "why": "地下鉄とバスはタッチで乗れる。",
    "src": [
     {
      "name": "Wikivoyage「London」",
      "url": "https://en.wikivoyage.org/wiki/London",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "icon": "umbrella",
    "label": "折りたたみ傘",
    "why": "雨は一年じゅう降り、月に45〜79mm。",
    "src": [
     {
      "name": "Wikipedia「Climate of London」",
      "url": "https://en.wikipedia.org/wiki/Climate_of_London",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "icon": "jacket",
    "label": "冬は上着",
    "why": "12〜2月の最高気温は9℃前後、最低は5℃前後。",
    "src": [
     {
      "name": "Wikipedia「Climate of London」",
      "url": "https://en.wikipedia.org/wiki/Climate_of_London",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "icon": "bottle",
    "label": "水のボトル",
    "why": "水道水はそのまま飲めるが、石灰分が多い。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html",
      "seen": "2026-12-05"
     }
    ]
   },
   {
    "icon": "firstaid",
    "label": "海外旅行の保険",
    "why": "公立病院は NHS で、私立は高額。緊急の移送を含む保険を勧められている。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html",
      "seen": "2026-12-05"
     }
    ]
   }
  ],
  "climate": {
   "months": [
    {
     "hi": 8.5,
     "lo": 5.0,
     "mm": 78
    },
    {
     "hi": 8.9,
     "lo": 4.7,
     "mm": 51
    },
    {
     "hi": 11.7,
     "lo": 5.8,
     "mm": 61
    },
    {
     "hi": 15.7,
     "lo": 8.2,
     "mm": 54
    },
    {
     "hi": 18.5,
     "lo": 10.9,
     "mm": 55
    },
    {
     "hi": 22.4,
     "lo": 14.1,
     "mm": 57
    },
    {
     "hi": 23.6,
     "lo": 15.5,
     "mm": 45
    },
    {
     "hi": 23.2,
     "lo": 15.5,
     "mm": 56
    },
    {
     "hi": 20.8,
     "lo": 13.7,
     "mm": 68
    },
    {
     "hi": 16.1,
     "lo": 10.9,
     "mm": 73
    },
    {
     "hi": 11.9,
     "lo": 8.0,
     "mm": 77
    },
    {
     "hi": 8.6,
     "lo": 5.4,
     "mm": 79
    }
   ],
   "note": "平均最高と平均最低。ロンドン（ウェザーセンター。2001〜2009年の平年値）",
   "src": [
    {
     "name": "Wikipedia「Climate of London」",
     "url": "https://en.wikipedia.org/wiki/Climate_of_London",
     "seen": "2026-12-05"
    }
   ]
  },
  "help": {
   "calls": [
    {
     "num": "999",
     "label": "警察・救急車・消防の共通",
     "note": "公衆電話から無料）。つながると「Which service do you require?」と聞かれる",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html",
       "seen": "2026-12-05"
      }
     ]
    },
    {
     "num": "020-7465-6500",
     "label": "在英国日本国大使館",
     "note": "領事班は 020-7465-6565",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html",
       "seen": "2026-12-05"
      }
     ]
    }
   ],
   "embassy": {
    "name": "在英国日本国大使館",
    "address": "101-104 Piccadilly, London W1J 7JT",
    "tel": "020-7465-6500（国外からは +44 20 7465-6500）",
    "note": "ピカデリーに日本の大使館がある（エディンバラに総領事館）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Embassy+of+Japan%2C+101-104+Piccadilly+London",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html",
      "seen": "2026-12-05"
     },
     {
      "name": "OpenStreetMap「Embassy of Japan」",
      "url": "https://www.openstreetmap.org/way/631183250",
      "seen": "2026-12-05"
     }
    ]
   }
  }
 },
 "published": "2026-12-05",
 "updated": "2026-12-11",
 "hash": "278c30b720b98d7e"
}
/* END GUIDE */;
