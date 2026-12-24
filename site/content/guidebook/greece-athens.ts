/**
 * アテネのガイドブック（`/travel/greece/athens`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/guide/greece/athens/guidebook.json`（骨組みと事実）・`compose.json`（組み立て）・`streams/YYYY/MM/*.facts.json`。
 * 直すならそちらを直して、`python3 python/guidebook_bake.py greece/athens` で焼き直す。
 * 一言の字と場面の秒は facts から写している（組み立てには、どの項目の一言かしか無い）。
 */
import type { Guidebook } from "./types";

export const ATHENS: Guidebook = /* BEGIN GUIDE */
{
 "country": "greece",
 "city": "athens",
 "name": "アテネ",
 "kicker": "ギリシャ",
 "local": {
  "text": "Αθήνα",
  "lang": "el",
  "roman": "Athina"
 },
 "lead": "「民主主義の発祥地」と称えられた街",
 "cover": {
  "src": "/guide/greece/athens/photos/athen-akropolis-18512008726-ee9b18f7-960.webp",
  "small": "/guide/greece/athens/photos/athen-akropolis-18512008726-ee9b18f7-500.webp",
  "w": 960,
  "h": 720,
  "alt": "夕空の下のアクロポリスを、空から見たところ",
  "kind": "photo",
  "credit": {
   "by": "dronepicr",
   "lic": "CC BY 2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Athen_Akropolis_(18512008726).jpg"
  }
 },
 "title": "アテネ観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜ギリシャ",
 "description": "ギリシャの首都アテネの観光ガイド。見どころマップと、やりたいこと8つ（アクロポリス、古代アゴラ、プラカの散歩、リカヴィトスの丘）、スブラキとムサカとメゼの料理も紹介。",
 "rate": {
  "unit": "ユーロ",
  "yen": 172.65,
  "date": "2026-12-17"
 },
 "about": {
  "cards": [
   {
    "id": "democracy",
    "icon": "plaza",
    "q": "なぜ「民主主義の発祥地」？",
    "a": "古代アテナイは強い都市国家で、西洋文明の揺籃、民主主義の発祥地とされる。",
    "src": [
     {
      "name": "Wikipedia（日本語）「アテネ」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%A2%E3%83%86%E3%83%8D",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "acropolis",
    "icon": "castle",
    "q": "丘の上の神殿は何だった？",
    "a": "パルテノンはペルシャ軍に勝った感謝で建てられ、1687年の砲撃までほぼ残った。",
    "src": [
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Acropolis of Athens」",
      "url": "https://en.wikipedia.org/wiki/Acropolis_of_Athens",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "capital",
    "icon": "museum",
    "q": "いつから首都？",
    "a": "アテネは、1830年代に首都に選ばれた時は小さな地方都市だった。その後、新古典様式の建物が並ぶ首都になった。",
    "src": [
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia（日本語）「アテネ」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%A2%E3%83%86%E3%83%8D",
      "seen": "2026-12-17"
     }
    ]
   }
  ],
  "areas": [
   {
    "id": "syntagma",
    "name": "シンタグマ広場周辺",
    "color": "#ffd98a",
    "lead": "国会議事堂の前の広場と、うしろの国立庭園",
    "see": [
     "panathenaic",
     "syntagma",
     "national-garden"
    ],
    "plan": [
     2,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Syntagma Square」",
      "url": "https://en.wikipedia.org/wiki/Syntagma_Square",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「National Garden, Athens」",
      "url": "https://en.wikipedia.org/wiki/National_Garden,_Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "All About「アテネのエリアガイド」（2014年12月10日更新。見出しの名前を読むために使った）",
      "url": "https://allabout.co.jp/gm/gc/449803/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Πλατεία Συντάγματος」",
      "url": "https://www.openstreetmap.org/relation/16363966",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Εθνικός Κήπος」",
      "url": "https://www.openstreetmap.org/relation/11505137",
      "seen": "2026-12-17"
     }
    ],
    "body": "アテネの観光の拠点。",
    "local": {
     "text": "Σύνταγμα",
     "lang": "el",
     "roman": "Syntagma"
    }
   },
   {
    "id": "acropolis",
    "name": "アクロポリス周辺",
    "color": "#d9ccf5",
    "lead": "丘の上のパルテノン神殿と、ふもとの博物館・古代アゴラ・ゼウス神殿",
    "see": [
     "acropolis",
     "acropolis-museum",
     "ancient-agora",
     "roman-agora",
     "olympian-zeus",
     "kerameikos",
     "monastiraki",
     "philopappos",
     "areopagus",
     "hadrians-library"
    ],
    "plan": [
     3,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Acropolis of Athens」",
      "url": "https://en.wikipedia.org/wiki/Acropolis_of_Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Ancient Agora of Athens」",
      "url": "https://en.wikipedia.org/wiki/Ancient_Agora_of_Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Temple of Olympian Zeus, Athens」",
      "url": "https://en.wikipedia.org/wiki/Temple_of_Olympian_Zeus,_Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Ακρόπολη」",
      "url": "https://www.openstreetmap.org/relation/4423249",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Αρχαία Αγορά」",
      "url": "https://www.openstreetmap.org/relation/13139942",
      "seen": "2026-12-17"
     }
    ],
    "local": {
     "text": "Ακρόπολη",
     "lang": "el",
     "roman": "Akropoli"
    }
   },
   {
    "id": "plaka",
    "name": "プラカ地区",
    "color": "#ffc4d2",
    "lead": "アクロポリスの北と東の斜面",
    "see": [
     "plaka",
     "anafiotika"
    ],
    "plan": [
     1,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Plaka」",
      "url": "https://en.wikipedia.org/wiki/Plaka",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Πλάκα」",
      "url": "https://www.openstreetmap.org/node/952120095",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Αναφιώτικα」",
      "url": "https://www.openstreetmap.org/node/3828340298",
      "seen": "2026-12-17"
     }
    ],
    "body": "新古典様式の家と細い道、タヴェルナが並ぶ。",
    "local": {
     "text": "Πλάκα",
     "lang": "el",
     "roman": "Plaka"
    }
   },
   {
    "id": "kolonaki",
    "name": "コロナキ地区",
    "color": "#bfe8c9",
    "lead": "リカヴィトスの丘の南のふもと",
    "see": [
     "lycabettus",
     "benaki",
     "cycladic"
    ],
    "plan": [
     2,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Mount Lycabettus」",
      "url": "https://en.wikipedia.org/wiki/Mount_Lycabettus",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "All About「アテネのエリアガイド」（2014年12月10日更新。見出しの名前を読むために使った）",
      "url": "https://allabout.co.jp/gm/gc/449803/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Λυκαβηττός」",
      "url": "https://www.openstreetmap.org/node/835178426",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Μουσείο Μπενάκη」",
      "url": "https://www.openstreetmap.org/way/23183030",
      "seen": "2026-12-17"
     }
    ],
    "body": "ベナキ美術館とキクラデス美術館がある。",
    "local": {
     "text": "Κολωνάκι",
     "lang": "el",
     "roman": "Kolonaki"
    }
   }
  ]
 },
 "todo": [
  {
   "id": "acropolis",
   "title": "アクロポリスでパルテノン神殿に会いたい！",
   "lead": "丘の上の神殿群と、ふもとのガラスの博物館",
   "what": "アクロポリスの丘に上がり、パルテノン神殿とプロピュライアを見る。ふもとのアクロポリス博物館にも入る。アクロポリスは古代アテネの城塞で、1687年の砲撃までパルテノンはほぼ無傷だった。アクロポリス博物館は2009年に開館し、4,250点を超える品を14,000平方メートルに展示している。",
   "how": "入口は西と南の2つ。メインの入口は丘の西の端。アクロポリス駅から、ディオニシウ・アレオパギトゥ通りを西へ歩き、最初の右のテオリアス通りに入る。時間を決めた入場券が必須（2024年4月に始まった決まり）。公式のオンライン販売で先に買うのがすすめられている。",
   "time": "2026年11月1日から2027年3月31日は毎日8時から17時で、最後の入場は16時30分。2027年3月1日から18時までになる。12月25日と26日、1月1日は休み。",
   "money": "大人30ユーロ（約5,180円）、割引15ユーロ。毎月の最初と3番目の日曜は無料とする記事がある（12月20日・1月3日・1月17日）。",
   "tip": "アクロポリス博物館の入場券はアクロポリスとは別。同じ日に両方なら、時間を考えて券を取る。遺跡では、ヒールの靴は大理石を傷めるので禁止の所がある。歩きやすい靴で。",
   "route": "",
   "see": [
    "acropolis",
    "acropolis-museum",
    "olympian-zeus",
    "philopappos"
   ],
   "src": [
    {
     "name": "Wikipedia「Acropolis of Athens」",
     "url": "https://en.wikipedia.org/wiki/Acropolis_of_Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Acropolis Museum」",
     "url": "https://en.wikipedia.org/wiki/Acropolis_Museum",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
     "url": "https://en.wikivoyage.org/wiki/Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "grandpl「Acropolis in Winter: When Is It Open and How Much Are Tickets?」（2026-27年の冬の案内。公式でない記事）",
     "url": "https://grandpl.com/en/greece/article/acropolis-in-winter-when-is-it-open-and-how-much-are-tickets/",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "agora",
   "title": "古代アゴラで民主主義の跡を歩きたい！",
   "lead": "ヘファイストス神殿と、神々の町の跡",
   "what": "古代アゴラとローマン・アゴラ、ケラメイコスを回って、古代アテネの町の跡を歩く。古代アゴラは古代アテネの広場で、市場・集会・住まいに使われた。ヘファイストス神殿は、ほぼそのまま残っている。ローマン・アゴラの風の塔は、八角形で、面ごとに違う風の神が彫られている。",
   "how": "古代アゴラはプラテイア・ジャクリーヌ・ド・ロミリー広場の西の入口からだけ入れる。アクロポリスの券（総合券）の範囲は、公式で確かめる。",
   "time": "古代アゴラは火曜から日曜が8時30分から15時30分、月曜は10時から15時30分。ローマン・アゴラとケラメイコスは8時30分から16時。",
   "money": "",
   "tip": "ケラメイコスには、20匹を超えるリクガメがいる。足もとに気をつける。遺跡では、建物にさわらない・専用の歩道以外に入らない・石を持ち出さない（外務省）。",
   "route": "",
   "see": [
    "ancient-agora",
    "roman-agora",
    "kerameikos",
    "areopagus"
   ],
   "src": [
    {
     "name": "Wikipedia「Ancient Agora of Athens」",
     "url": "https://en.wikipedia.org/wiki/Ancient_Agora_of_Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Roman Agora」",
     "url": "https://en.wikipedia.org/wiki/Roman_Agora",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Kerameikos」",
     "url": "https://en.wikipedia.org/wiki/Kerameikos",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Temple of Hephaestus」",
     "url": "https://en.wikipedia.org/wiki/Temple_of_Hephaestus",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Tower of the Winds」",
     "url": "https://en.wikipedia.org/wiki/Tower_of_the_Winds",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
     "url": "https://en.wikivoyage.org/wiki/Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
     "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "plaka",
   "title": "プラカの迷路をさんぽしたい！",
   "lead": "新古典様式の家と、アクロポリスの影の路地",
   "what": "シンタグマ広場からプラカの細い道を抜けて、アナフィオティカ・モナスティラキまで歩く。プラカはアクロポリスの北と東の斜面にあるアテネでいちばん古い住宅街で、「神々の近所」と呼ばれる。モナスティラキ広場は、アテネの買い物の中心。地下鉄の1号線と3号線が通る。",
   "how": "アテネの地下鉄は、1号線（ピレウス〜キフィシア）・2号線・3号線。シンタグマ駅・ラリサ駅・アクロポリス駅が大きな駅。",
   "time": "地下鉄は5時30分から0時30分。金曜と土曜の夜と祝日の前の夜は2時ごろまで。",
   "money": "市バス・地下鉄・路面電車は、1回券（1.20ユーロ＝約210円）が90分有効で、乗り換え自由。タッチ決済は1日4.10ユーロ（約710円）が上限。",
   "tip": "日本人の被害は、バス・地下鉄とシンタグマ広場とアクロポリスなどの観光地に集まる。リュックは前にかける。",
   "route": "",
   "see": [
    "plaka",
    "anafiotika",
    "monastiraki",
    "hadrians-library"
   ],
   "src": [
    {
     "name": "Wikipedia「Plaka」",
     "url": "https://en.wikipedia.org/wiki/Plaka",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Anafiotika」",
     "url": "https://en.wikipedia.org/wiki/Anafiotika",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Monastiraki」",
     "url": "https://en.wikipedia.org/wiki/Monastiraki",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
     "url": "https://en.wikivoyage.org/wiki/Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
     "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "lycabettus",
   "title": "リカヴィトスの丘から街を見渡したい！",
   "lead": "ケーブルカーで上がる、アテネでいちばん高い丘",
   "what": "リカヴィトスの丘の頂上に上がり、アクロポリスと街、海を見渡す。標高277メートルで、アテネの中心でいちばん高い。頂上に聖ゲオルギオス礼拝堂と展望のレストランがある。",
   "how": "ケーブルカーの下の駅は、コロナキのアリスティプ通り。歩くなら、エヴァンゲリスモス駅から15分で道の入口、そこから30分。",
   "time": "ケーブルカーの冬の運行時間は確かめられていない（公式を確かめる）。",
   "money": "ケーブルカーは片道10ユーロ（約1,730円）、往復13ユーロ。",
   "tip": "アテネの冬は、最高13〜14℃。上は風が冷たいので上着を持つ。",
   "route": "",
   "see": [
    "lycabettus",
    "national-garden",
    "benaki"
   ],
   "src": [
    {
     "name": "Wikipedia「Mount Lycabettus」",
     "url": "https://en.wikipedia.org/wiki/Mount_Lycabettus",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
     "url": "https://en.wikivoyage.org/wiki/Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Athens」（気候の表は1991〜2020年の平年値）",
     "url": "https://en.wikipedia.org/wiki/Athens",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "museums",
   "title": "博物館で古代の宝物を見たい！",
   "lead": "ミケーネの黄金から、キクラデスの白い像まで",
   "what": "国立考古学博物館を中心に、キクラデス美術館・ベナキ美術館を見る。国立考古学博物館は、ギリシャ古代の品の世界最大の収蔵とされる。キクラデス美術館は、キクラデス諸島の先史時代の美術を3,000点を超えて収蔵している。",
   "how": "国立考古学博物館の入口はパティシオン通り。",
   "time": "国立考古学博物館は、冬は水曜から月曜が8時30分から15時30分、火曜は13時から20時（日付の無い記述）。キクラデス美術館は月・水〜日が10時から17時、木曜は20時まで。ベナキ美術館は木曜の夜が無料。",
   "money": "",
   "tip": "博物館の中は、場所によって撮影が許可制。フラッシュは使えないことが多い（外務省）。",
   "route": "",
   "see": [
    "nam",
    "cycladic",
    "benaki",
    "acropolis-museum"
   ],
   "src": [
    {
     "name": "Wikipedia「National Archaeological Museum, Athens」",
     "url": "https://en.wikipedia.org/wiki/National_Archaeological_Museum,_Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Goulandris Museum of Cycladic Art」",
     "url": "https://en.wikipedia.org/wiki/Goulandris_Museum_of_Cycladic_Art",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Benaki Museum」",
     "url": "https://en.wikipedia.org/wiki/Benaki_Museum",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
     "url": "https://en.wikivoyage.org/wiki/Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
     "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "taverna",
   "title": "タヴェルナでメゼを囲みたい！",
   "lead": "ツァジキ、ファバ、サガナキをテーブルいっぱいに",
   "what": "モナスティラキやプラカのタヴェルナで、ツァジキ・ファバ・サガナキなどの前菜（メゼ）を何皿か頼む。ギリシャの食卓は、小皿の前菜を分け合う形が中心。バイラクタリスの献立は、ツァジキ5.20ユーロ・サガナキ5.90ユーロ・ズッキーニのコロッケ4.90ユーロ。",
   "how": "モナスティラキ駅のすぐそばに、スブラキで有名なタナシス・サヴァス・バイラクタリスの3軒が並ぶ。アドリアヌ通りは、タヴェルナが並ぶが、観光客向けで高めの店もある。地元の客が入る店を選ぶ。",
   "time": "プサラスは月曜から金曜が11時30分から0時30分、土曜は1時まで。",
   "money": "プサラスの献立は、ツァジキ7ユーロ・ファバ9.50ユーロ・グリークサラダ13.50ユーロ・ムサカ17ユーロ（2026年12月17日）。バイラクタリスは、ムサカ12.50ユーロ。",
   "tip": "12月25日・26日・1月1日・6日は、店の営業が確かめられていない。",
   "route": "",
   "see": [
    "monastiraki",
    "plaka"
   ],
   "src": [
    {
     "name": "Wikipedia「Greek cuisine」",
     "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
     "url": "https://en.wikivoyage.org/wiki/Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
     "url": "https://www.bairaktaris.gr/our-menu/",
     "seen": "2026-12-17"
    },
    {
     "name": "Psarras の公式サイト（営業時間・住所）",
     "url": "https://www.psaras-taverna.gr/",
     "seen": "2026-12-17"
    },
    {
     "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
     "url": "https://psaras-taverna.gr/menu/",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Public holidays in Greece」",
     "url": "https://en.wikipedia.org/wiki/Public_holidays_in_Greece",
     "seen": "2026-12-17"
    }
   ],
   "eat": [
    "souvlaki",
    "gyros",
    "moussaka",
    "tzatziki",
    "saganaki",
    "horiatiki"
   ]
  },
  {
   "id": "sounion",
   "title": "スニオン岬で夕日のポセイドン神殿へ！",
   "lead": "アテネから日帰りの、岬の先の神殿",
   "what": "アテネから日帰りで、スニオン岬の岬の先のポセイドン神殿へ行く。アッティカ半島の南の端で、夕日を見に来る日帰りの定番とされる。",
   "how": "アテネからKTELのバス。ヴィクトリア駅の近くのアレオス公園の南東の角のターミナルから、ほぼ1時間おき。スニオンのバスターミナルは神殿の真下にある。",
   "time": "帰りの最後のバスは、スニオンを21時に出る（日付の無い記述）。冬の時刻と、神殿の冬の開く時間は確かめられていない。",
   "money": "バスは片道5ユーロより少し高い。",
   "tip": "神殿のすぐ下のタヴェルナは、高めで、あまりよくないとされる。",
   "route": "",
   "see": [
    "sounion"
   ],
   "src": [
    {
     "name": "Wikipedia「Temple of Poseidon, Sounion」",
     "url": "https://en.wikipedia.org/wiki/Temple_of_Poseidon,_Sounion",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Sounio」",
     "url": "https://en.wikivoyage.org/wiki/Sounio",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Cape Sounion」",
     "url": "https://en.wikipedia.org/wiki/Cape_Sounion",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "aegina",
   "title": "船でエギナ島へ日帰りしたい！",
   "lead": "アテネから水中翼船で、島の港とアファイア神殿",
   "what": "ピレウス港から水中翼船で、アテネにいちばん近い島、エギナへ日帰りする。エギナは船でわずか1時間ほどで、旧港と、アファイア神殿が見どころ。名産はエギナのピスタチオ。",
   "how": "ピレウス港でE8ゲートを探す。水中翼船は40分で、片道14ユーロ。ふだんは7時から17時に1時間おき。2025年12月の時点で、ヘレニック・シーウェイズとブルースター・フェリーは水中翼船だけを出している。",
   "time": "アファイア神殿は毎日10時から17時。島のバスは本数が少なく、日帰りはタクシーのほうがよい。",
   "money": "水中翼船は片道14ユーロ（約2,420円）、島のバスは1回2ユーロ。",
   "tip": "冬の船の時刻は確かめられていない。港で当日の表を見る。",
   "route": "",
   "see": [
    "aegina"
   ],
   "src": [
    {
     "name": "Wikivoyage「Aegina」（2025年12月の記述を含む）",
     "url": "https://en.wikivoyage.org/wiki/Aegina",
     "seen": "2026-12-17"
    }
   ]
  }
 ],
 "see": {
  "items": [
   {
    "id": "acropolis",
    "name": "アクロポリス（パルテノン神殿）",
    "local": {
     "text": "Ακρόπολη",
     "lang": "el",
     "roman": "Akropoli"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/1029-acropolis-of-athens-in-gree-2c937289-960.webp",
     "small": "/guide/greece/athens/photos/1029-acropolis-of-athens-in-gree-2c937289-500.webp",
     "w": 960,
     "h": 640,
     "alt": "夜に照らされた丘の上の、アクロポリスの神殿群",
     "kind": "photo",
     "credit": {
      "by": "Giles Laurent",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:1029_Acropolis_of_Athens_in_Greece_at_night_Photo_by_Giles_Laurent.jpg"
     }
    },
    "body": "アテネの街を見下ろす丘の上の古代の城塞。パルテノン神殿・プロピュライア・エレクテイオン・アテナ・ニケ神殿が建ち、1687年のヴェネツィア軍の砲撃で、火薬庫にされていたパルテノンが爆発した。",
    "facts": [
     {
      "label": "入場",
      "text": "時間を決めた入場券が必須（2024年4月に始まった決まり）。公式のオンライン販売で先に買うのがすすめられている"
     },
     {
      "label": "冬の時間",
      "text": "2026年11月1日から2027年3月31日は毎日8時から17時、最後の入場は16時30分（公式でない記事。公式の頁は403で読めなかった）"
     },
     {
      "label": "値段",
      "text": "大人30ユーロ、割引15ユーロ（Wikivoyage。2025年12月の更新）。毎月の最初と3番目の日曜（12月20日・1月3日・1月17日）は無料とする記事がある"
     },
     {
      "label": "休み",
      "text": "12月25日・12月26日・1月1日は休み"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Acropolis+of+Athens",
    "todo": [
     "acropolis"
    ],
    "src": [
     {
      "name": "Wikipedia「Acropolis of Athens」",
      "url": "https://en.wikipedia.org/wiki/Acropolis_of_Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "grandpl「Acropolis in Winter: When Is It Open and How Much Are Tickets?」（2026-27年の冬の案内。公式でない記事）",
      "url": "https://grandpl.com/en/greece/article/acropolis-in-winter-when-is-it-open-and-how-much-are-tickets/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:1029_Acropolis_of_Athens_in_Greece_at_night_Photo_by_Giles_Laurent.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.971689,
     "lon": 23.72632
    },
    "area": "acropolis"
   },
   {
    "id": "acropolis-museum",
    "name": "アクロポリス博物館",
    "local": {
     "text": "Μουσείο Ακρόπολης",
     "lang": "el",
     "roman": "Mouseio Akropolis"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/acropolis-and-acropolis-museum-a40ff422-960.webp",
     "small": "/guide/greece/athens/photos/acropolis-and-acropolis-museum-a40ff422-500.webp",
     "w": 960,
     "h": 720,
     "alt": "丘のふもとに建つガラスのアクロポリス博物館と、上のアクロポリス",
     "kind": "photo",
     "credit": {
      "by": "Martin451",
      "lic": "CC BY 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Acropolis_and_Acropolis_Museum.jpg"
     }
    },
    "body": "アクロポリスの出土品を集めた博物館。2009年6月20日に開館し、4,250点を超える品が14,000平方メートルの展示室に並ぶ。建物の下にローマ時代とビザンティン時代の街の跡がある。",
    "facts": [
     {
      "label": "入場",
      "text": "アクロポリスの囲いの外にあり、入場券はアクロポリスとは別。時間を決めた券で、公式のオンライン販売がすすめられている"
     },
     {
      "label": "時間",
      "text": "週末は9時から20時ごろ（最後の入場は閉館の30分前）とする記事がある。平日は短いことがある。公式の頁は403で読めなかった"
     },
     {
      "label": "休み",
      "text": "12月25日・26日と1月1日は休みになりやすい。12月24日と31日は早く閉まることがある"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Acropolis+Museum+Athens",
    "todo": [
     "acropolis",
     "museums"
    ],
    "src": [
     {
      "name": "Wikipedia「Acropolis Museum」",
      "url": "https://en.wikipedia.org/wiki/Acropolis_Museum",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "thetraveler.org「Acropolis Museum opening hours & closures guide 2026」（2026年8月1日。公式でない記事）",
      "url": "https://www.thetraveler.org/acropolis-museum-opening-hours-closures-guide-2026/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Acropolis_and_Acropolis_Museum.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.968533,
     "lon": 23.728471
    },
    "area": "acropolis"
   },
   {
    "id": "ancient-agora",
    "name": "古代アゴラ（ヘファイストス神殿）",
    "local": {
     "text": "Αρχαία Αγορά",
     "lang": "el",
     "roman": "Archaia Agora"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/agora-athenes-gra1-2022-03-26-97-b894a723-960.webp",
     "small": "/guide/greece/athens/photos/agora-athenes-gra1-2022-03-26-97-b894a723-500.webp",
     "w": 960,
     "h": 720,
     "alt": "緑の丘の上に立つ、古代アゴラのヘファイストス神殿",
     "kind": "photo",
     "credit": {
      "by": "Chabe01",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Agora_-_Ath%C3%A8nes_(GRA1)_-_2022-03-26_-_97.jpg"
     }
    },
    "body": "アクロポリスの北西、古代アテネの広場。市場・集会・住まいに使われた。いちばん保存のよい古代ギリシャの神殿とされるヘファイストス神殿が丘の上に立つ。",
    "facts": [
     {
      "label": "時間",
      "text": "火曜から日曜が8時30分から15時30分、月曜は10時から15時30分（Wikivoyage。日付の無い記述）"
     },
     {
      "label": "入口",
      "text": "いまはプラテイア・ジャクリーヌ・ド・ロミリー広場の西の入口だけから入れる。北の入口は工事で2026年まで閉まっているとされた"
     },
     {
      "label": "ヘファイストス神殿",
      "text": "7世紀から1834年まで、ギリシャ正教の聖ゲオルギオス・アカマテス教会として使われ、そのおかげでほぼそのまま残った"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ancient+Agora+of+Athens",
    "todo": [
     "agora"
    ],
    "src": [
     {
      "name": "Wikipedia「Ancient Agora of Athens」",
      "url": "https://en.wikipedia.org/wiki/Ancient_Agora_of_Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Temple of Hephaestus」",
      "url": "https://en.wikipedia.org/wiki/Temple_of_Hephaestus",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Agora_-_Ath%C3%A8nes_(GRA1)_-_2022-03-26_-_97.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.97471,
     "lon": 23.722493
    },
    "area": "acropolis"
   },
   {
    "id": "roman-agora",
    "name": "ローマン・アゴラと風の塔",
    "local": {
     "text": "Ρωμαϊκή Αγορά",
     "lang": "el",
     "roman": "Romaiki Agora"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/tower-of-the-winds-panoramio-rob-138387e5-960.webp",
     "small": "/guide/greece/athens/photos/tower-of-the-winds-panoramio-rob-138387e5-500.webp",
     "w": 960,
     "h": 720,
     "alt": "八角形の風の塔",
     "kind": "photo",
     "credit": {
      "by": "Robert Freeman",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tower_of_the_Winds_-_panoramio_-_Robert_Freeman_(1).jpg"
     }
    },
    "body": "古代アゴラの東に、紀元前27年から17年のあいだに作られたローマ時代の広場。八角形の風の塔が残り、面ごとに違う風の神が彫られている。",
    "facts": [
     {
      "label": "時間",
      "text": "8時30分から16時（Wikivoyage。日付の無い記述）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Roman+Agora+Athens",
    "todo": [
     "agora",
     "plaka"
    ],
    "src": [
     {
      "name": "Wikipedia「Roman Agora」",
      "url": "https://en.wikipedia.org/wiki/Roman_Agora",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Tower of the Winds」",
      "url": "https://en.wikipedia.org/wiki/Tower_of_the_Winds",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tower_of_the_Winds_-_panoramio_-_Robert_Freeman_(1).jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.974303,
     "lon": 23.726331
    },
    "area": "acropolis"
   },
   {
    "id": "olympian-zeus",
    "name": "オリンピア・ゼウス神殿とハドリアヌスの門",
    "local": {
     "text": "Ναός του Ολυμπίου Διός",
     "lang": "el",
     "roman": "Naos tou Olympiou Dios"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/l-olympieion-athenes-30776483926-93dd5021-960.webp",
     "small": "/guide/greece/athens/photos/l-olympieion-athenes-30776483926-93dd5021-500.webp",
     "w": 960,
     "h": 640,
     "alt": "青い空の下に立つ、オリンピア・ゼウス神殿の柱",
     "kind": "photo",
     "credit": {
      "by": "Jean-Pierre Dalbéra from Paris, France",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:L%27Olympieion_(Ath%C3%A8nes)_(30776483926).jpg"
     }
    },
    "body": "紀元前6世紀に建て始め、2世紀のローマ皇帝ハドリアヌスの代にできた巨大な神殿。104本の円柱があったが、いまは廃墟で、ごく一部の柱が立つ。となりにハドリアヌスの門がある。",
    "facts": [
     {
      "label": "値段",
      "text": "神殿は大人10ユーロ、割引5ユーロ。ハドリアヌスの門は無料（Wikivoyage。2025年12月の更新）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Temple+of+Olympian+Zeus+Athens",
    "todo": [
     "acropolis"
    ],
    "src": [
     {
      "name": "Wikipedia「Temple of Olympian Zeus, Athens」",
      "url": "https://en.wikipedia.org/wiki/Temple_of_Olympian_Zeus,_Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:L%27Olympieion_(Ath%C3%A8nes)_(30776483926).jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.969437,
     "lon": 23.733096
    },
    "area": "acropolis"
   },
   {
    "id": "kerameikos",
    "name": "ケラメイコス",
    "local": {
     "text": "Κεραμεικός",
     "lang": "el",
     "roman": "Kerameikos"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/kerameikos-cemetery-on-july-28-2-3918d68a-960.webp",
     "small": "/guide/greece/athens/photos/kerameikos-cemetery-on-july-28-2-3918d68a-500.webp",
     "w": 960,
     "h": 640,
     "alt": "古代の墓碑が並ぶケラメイコスの墓地",
     "kind": "photo",
     "credit": {
      "by": "George E. Koronaios",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Kerameikos_Cemetery_on_July_28,_2019.jpg"
     }
    },
    "body": "アクロポリスの北西にある、古代アテネの陶工の町と墓地。陶器を意味する英語の ceramic の語源になった。聖なる道の両側に墓碑が建った。",
    "facts": [
     {
      "label": "時間",
      "text": "8時30分から16時（Wikivoyage。日付の無い記述）。敷地に20匹を超えるリクガメがいる"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kerameikos+Athens",
    "todo": [
     "agora"
    ],
    "src": [
     {
      "name": "Wikipedia「Kerameikos」",
      "url": "https://en.wikipedia.org/wiki/Kerameikos",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Kerameikos_Cemetery_on_July_28,_2019.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.978634,
     "lon": 23.718221
    },
    "area": "acropolis"
   },
   {
    "id": "panathenaic",
    "name": "パナシナイコ競技場（カリマルマロ）",
    "local": {
     "text": "Παναθηναϊκό Στάδιο",
     "lang": "el",
     "roman": "Panathinaiko Stadio"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/panathenaic-stadium-panoramio-1-985aa521-960.webp",
     "small": "/guide/greece/athens/photos/panathenaic-stadium-panoramio-1-985aa521-500.webp",
     "w": 960,
     "h": 539,
     "alt": "馬蹄の形に大理石の席が並ぶパナシナイコ競技場",
     "kind": "photo",
     "credit": {
      "by": "Mister No",
      "lic": "CC BY 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Panathenaic_Stadium_-_panoramio_(1).jpg"
     }
    },
    "body": "世界で唯一、全部が大理石でできた競技場。1896年の第1回近代オリンピックの会場になった。2世紀に大理石で建て直され、50,000席あった。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Panathenaic+Stadium+Athens",
    "todo": [
     "acropolis"
    ],
    "src": [
     {
      "name": "Wikipedia「Panathenaic Stadium」",
      "url": "https://en.wikipedia.org/wiki/Panathenaic_Stadium",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Panathenaic_Stadium_-_panoramio_(1).jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.968436,
     "lon": 23.740945
    },
    "area": "syntagma"
   },
   {
    "id": "syntagma",
    "name": "シンタグマ広場と国会議事堂",
    "local": {
     "text": "Πλατεία Συντάγματος",
     "lang": "el",
     "roman": "Plateia Syntagmatos"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/6386-fd87aa51-960.webp",
     "small": "/guide/greece/athens/photos/6386-fd87aa51-500.webp",
     "w": 960,
     "h": 718,
     "alt": "国会議事堂の前の、シンタグマ広場",
     "kind": "photo",
     "credit": {
      "by": "C messier",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:%CE%A0%CE%BB%CE%B1%CF%84%CE%B5%CE%AF%CE%B1_%CE%A3%CF%85%CE%BD%CF%84%CE%AC%CE%B3%CE%BC%CE%B1%CF%84%CE%BF%CF%82_6386.jpg"
     }
    },
    "body": "アテネの中心の広場。1843年9月3日に国王に憲法（シンタグマ）を認めさせたことが名前の由来。広場の東の旧王宮に、1934年から国会がある。",
    "facts": [
     {
      "label": "衛兵の交代",
      "text": "国会の前の無名戦士の墓で、衛兵の交代が毎時0分にある。ひだのあるスカートとポンポンの靴の衛兵"
     },
     {
      "label": "気をつける",
      "text": "日本人の被害がいちばん多い所。液体をかけたり声をかけて気をそらし、荷物を盗む手口が多い"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Syntagma+Square+Athens",
    "todo": [
     "plaka"
    ],
    "src": [
     {
      "name": "Wikipedia「Syntagma Square」",
      "url": "https://en.wikipedia.org/wiki/Syntagma_Square",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Hellenic Parliament」",
      "url": "https://en.wikipedia.org/wiki/Hellenic_Parliament",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:%CE%A0%CE%BB%CE%B1%CF%84%CE%B5%CE%AF%CE%B1_%CE%A3%CF%85%CE%BD%CF%84%CE%AC%CE%B3%CE%BC%CE%B1%CF%84%CE%BF%CF%82_6386.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.975516,
     "lon": 23.73495
    },
    "area": "syntagma"
   },
   {
    "id": "national-garden",
    "name": "国立庭園とザッペイオン",
    "local": {
     "text": "Εθνικός Κήπος",
     "lang": "el",
     "roman": "Ethnikos Kipos"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/zappeion-athenes-gra1-2022-03-27-29a7d8d6-960.webp",
     "small": "/guide/greece/athens/photos/zappeion-athenes-gra1-2022-03-27-29a7d8d6-500.webp",
     "w": 960,
     "h": 200,
     "alt": "木立の向こうに立つザッペイオン",
     "kind": "photo",
     "credit": {
      "by": "Chabe01",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Zapp%C3%A9ion_-_Ath%C3%A8nes_(GRA1)_-_2022-03-27_-_6.jpg"
     }
    },
    "body": "国会議事堂のうしろに広がる15.5ヘクタールの公園。1838年にアマリア王妃が作らせ、1840年までにできた。南のはずれにザッペイオン（展示館）が建つ。",
    "facts": [
     {
      "label": "時間",
      "text": "夜明けから日暮れまで"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=National+Garden+Athens",
    "todo": [
     "plaka"
    ],
    "src": [
     {
      "name": "Wikipedia「National Garden, Athens」",
      "url": "https://en.wikipedia.org/wiki/National_Garden,_Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Zappeion」",
      "url": "https://en.wikipedia.org/wiki/Zappeion",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Zapp%C3%A9ion_-_Ath%C3%A8nes_(GRA1)_-_2022-03-27_-_6.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.973582,
     "lon": 23.737793
    },
    "area": "syntagma"
   },
   {
    "id": "lycabettus",
    "name": "リカヴィトスの丘",
    "local": {
     "text": "Λυκαβηττός",
     "lang": "el",
     "roman": "Lykavittos"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/mount-lycabettus-6de1d1aa-960.webp",
     "small": "/guide/greece/athens/photos/mount-lycabettus-6de1d1aa-500.webp",
     "w": 960,
     "h": 720,
     "alt": "松に覆われた、リカヴィトスの丘",
     "kind": "photo",
     "credit": {
      "by": "Apaleutos25",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:%CE%9B%CF%85%CE%BA%CE%B1%CE%B2%CE%B7%CF%84%CF%84%CF%8C%CF%82_-_Mount_Lycabettus.jpg"
     }
    },
    "body": "標高277メートル、アテネの中心でいちばん高い石灰岩の丘。ふもとは松に覆われ、頂上に聖ゲオルギオス礼拝堂と展望のレストランがある。コロナキのアリスティプ通りから、ケーブルカー（フニクラ）で上がれる。",
    "facts": [
     {
      "label": "のぼりかた",
      "text": "ケーブルカーは片道10ユーロ、往復13ユーロ（Wikivoyage。日付の無い記述）。歩いて上がるなら、エヴァンゲリスモス駅から15分で道の入口、そこから30分。舗装されたゆるい道"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Mount+Lycabettus+Athens",
    "todo": [
     "lycabettus"
    ],
    "src": [
     {
      "name": "Wikipedia「Mount Lycabettus」",
      "url": "https://en.wikipedia.org/wiki/Mount_Lycabettus",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:%CE%9B%CF%85%CE%BA%CE%B1%CE%B2%CE%B7%CF%84%CF%84%CF%8C%CF%82_-_Mount_Lycabettus.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.98187,
     "lon": 23.743239
    },
    "area": "kolonaki"
   },
   {
    "id": "plaka",
    "name": "プラカ地区",
    "local": {
     "text": "Πλάκα",
     "lang": "el",
     "roman": "Plaka"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/carrer-del-barri-de-plaka-atenes-a4e1552c-960.webp",
     "small": "/guide/greece/athens/photos/carrer-del-barri-de-plaka-atenes-a4e1552c-500.webp",
     "w": 960,
     "h": 720,
     "alt": "新古典様式の家が並ぶ、プラカの細い道",
     "kind": "photo",
     "credit": {
      "by": "Joanbanjo",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Carrer_del_barri_de_Plaka,_Atenes.JPG"
     }
    },
    "body": "アクロポリスの北と東の斜面に広がる、アテネでいちばん古い住宅街。新古典様式の家と迷路のような細い道が残り、「神々の近所」と呼ばれる。",
    "facts": [
     {
      "label": "気をつける",
      "text": "地下鉄やバスのほか、プラカの人混みでもスリがいる"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Plaka+Athens",
    "todo": [
     "plaka",
     "taverna"
    ],
    "src": [
     {
      "name": "Wikipedia「Plaka」",
      "url": "https://en.wikipedia.org/wiki/Plaka",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Carrer_del_barri_de_Plaka,_Atenes.JPG",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.97285,
     "lon": 23.730056
    },
    "area": "plaka"
   },
   {
    "id": "anafiotika",
    "name": "アナフィオティカ",
    "local": {
     "text": "Αναφιώτικα",
     "lang": "el",
     "roman": "Anafiotika"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/anafiotika-6a7e73e4-960.webp",
     "small": "/guide/greece/athens/photos/anafiotika-6a7e73e4-500.webp",
     "w": 640,
     "h": 480,
     "alt": "白い壁の家が寄り添うアナフィオティカ",
     "kind": "photo",
     "credit": {
      "by": "Antonio Fajardo i López",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Anafiotika.JPG"
     }
    },
    "body": "プラカの一角、アクロポリスの北東の斜面にある小さな住宅街。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Anafiotika+Athens",
    "todo": [
     "plaka"
    ],
    "src": [
     {
      "name": "Wikipedia「Anafiotika」",
      "url": "https://en.wikipedia.org/wiki/Anafiotika",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Anafiotika.JPG",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.972407,
     "lon": 23.728133
    },
    "area": "plaka"
   },
   {
    "id": "monastiraki",
    "name": "モナスティラキ広場と蚤の市",
    "local": {
     "text": "Μοναστηράκι",
     "lang": "el",
     "roman": "Monastiraki"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/monastiraki-square-on-june-6-202-0307b75f-960.webp",
     "small": "/guide/greece/athens/photos/monastiraki-square-on-june-6-202-0307b75f-500.webp",
     "w": 960,
     "h": 637,
     "alt": "教会の前に開けたモナスティラキ広場",
     "kind": "photo",
     "credit": {
      "by": "George E. Koronaios",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Monastiraki_Square_on_June_6,_2020.jpg"
     }
    },
    "body": "名前は「小さな修道院」の意味で、広場のパンタナッサ教会に由来する。服・土産・専門店が並ぶアテネの買い物の中心で、メインの通りはパンドロス通りとアドリアヌ通り。地下鉄の1号線と3号線が通る。",
    "facts": [
     {
      "label": "ひとこと",
      "text": "ヘファイストゥ通りの頭に「アテネの蚤の市」の看板がある。古着と中古の店が並ぶ"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Monastiraki+Square+Athens",
    "todo": [
     "plaka",
     "taverna"
    ],
    "src": [
     {
      "name": "Wikipedia「Monastiraki」",
      "url": "https://en.wikipedia.org/wiki/Monastiraki",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Monastiraki_Square_on_June_6,_2020.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.976361,
     "lon": 23.725947
    },
    "area": "acropolis"
   },
   {
    "id": "philopappos",
    "name": "フィロパポスの丘",
    "local": {
     "text": "Μνημείο Φιλοπάππου",
     "lang": "el",
     "roman": "Mnimeio Filopappou"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/philopappos-monument-75656d80-960.webp",
     "small": "/guide/greece/athens/photos/philopappos-monument-75656d80-500.webp",
     "w": 960,
     "h": 1248,
     "alt": "丘の上に立つフィロパポスの墓碑",
     "kind": "photo",
     "credit": {
      "by": "Calidius",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Philopappos_monument.jpg"
     }
    },
    "body": "アクロポリスの南西、ムーサの丘に立つ古代ローマの墓碑。116年に亡くなったコンマゲネ王国の王子フィロパポスをしのんで建てた。",
    "facts": [
     {
      "label": "気をつける",
      "text": "フィロパポスの丘のあたりは、夜は避ける"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Philopappos+Monument+Athens",
    "todo": [
     "acropolis"
    ],
    "src": [
     {
      "name": "Wikipedia「Philopappos Monument」",
      "url": "https://en.wikipedia.org/wiki/Philopappos_Monument",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Philopappos_monument.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.967363,
     "lon": 23.721368
    },
    "area": "acropolis"
   },
   {
    "id": "areopagus",
    "name": "アレオパゴスの丘",
    "local": {
     "text": "Άρειος Πάγος",
     "lang": "el",
     "roman": "Areios Pagos"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/areopagus-hill-0da7e100-960.webp",
     "small": "/guide/greece/athens/photos/areopagus-hill-0da7e100-500.webp",
     "w": 800,
     "h": 600,
     "alt": "岩の丘、アレオパゴス",
     "kind": "photo",
     "credit": {
      "by": "O.Mustafin",
      "lic": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:Areopagus_hill.jpg"
     }
    },
    "body": "アクロポリスの北西の岩の丘。「アレスの丘」の意味で、古代アテネの評議会が開かれ、のちに殺人などを裁く法廷になった。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Areopagus+Athens",
    "todo": [
     "agora"
    ],
    "src": [
     {
      "name": "Wikipedia「Areopagus」",
      "url": "https://en.wikipedia.org/wiki/Areopagus",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Areopagus_hill.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.972409,
     "lon": 23.723096
    },
    "area": "acropolis"
   },
   {
    "id": "nam",
    "name": "国立考古学博物館",
    "local": {
     "text": "Εθνικό Αρχαιολογικό Μουσείο",
     "lang": "el",
     "roman": "Ethniko Archaiologiko Mouseio"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/archaologisches-nationalmuseum-a-e07e1844-960.webp",
     "small": "/guide/greece/athens/photos/archaologisches-nationalmuseum-a-e07e1844-500.webp",
     "w": 960,
     "h": 508,
     "alt": "新古典様式の国立考古学博物館の正面",
     "kind": "photo",
     "credit": {
      "by": "Thomas Wolf , www.foto-tw.de",
      "lic": "CC BY-SA 3.0 de",
      "page": "https://commons.wikimedia.org/wiki/File:Arch%C3%A4ologisches_Nationalmuseum_Athen.jpg"
     }
    },
    "body": "先史時代から古代末までの出土品を集めた、ギリシャ古代の品の世界最大の収蔵。世界屈指の博物館とされる。入口はパティシオン通り。",
    "facts": [
     {
      "label": "時間",
      "text": "冬は水曜から月曜が8時30分から15時30分、火曜は13時から20時（Wikivoyage。日付の無い記述）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=National+Archaeological+Museum+Athens",
    "todo": [
     "museums"
    ],
    "src": [
     {
      "name": "Wikipedia「National Archaeological Museum, Athens」",
      "url": "https://en.wikipedia.org/wiki/National_Archaeological_Museum,_Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Arch%C3%A4ologisches_Nationalmuseum_Athen.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.989012,
     "lon": 23.732958
    }
   },
   {
    "id": "benaki",
    "name": "ベナキ美術館（ギリシャ文化）",
    "local": {
     "text": "Μουσείο Μπενάκη",
     "lang": "el",
     "roman": "Mouseio Benaki"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/benaki-museum-athens-df5b373d-960.webp",
     "small": "/guide/greece/athens/photos/benaki-museum-athens-df5b373d-500.webp",
     "w": 960,
     "h": 639,
     "alt": "新古典様式のベナキ美術館",
     "kind": "photo",
     "credit": {
      "by": "Dimboukas",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Benaki_Museum_Athens.JPG"
     }
    },
    "body": "新古典様式の建物に、古代から、ビザンティン、近代のギリシャ国家までのギリシャの美術と暮らしの品を集めた美術館。",
    "facts": [
     {
      "label": "時間",
      "text": "水・金が10時から18時、木・土が10時から0時、日が10時から16時（Wikivoyage。日付の無い記述）。木曜の夜は無料"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Benaki+Museum+Athens",
    "todo": [
     "museums"
    ],
    "src": [
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Benaki Museum」",
      "url": "https://en.wikipedia.org/wiki/Benaki_Museum",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Benaki_Museum_Athens.JPG",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.976031,
     "lon": 23.740345
    },
    "area": "kolonaki"
   },
   {
    "id": "cycladic",
    "name": "キクラデス美術館",
    "local": {
     "text": "Μουσείο Κυκλαδικής τέχνης",
     "lang": "el",
     "roman": "Mouseio Kykladikis technis"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/museum-of-cycladic-art-female-fi-69247edc-960.webp",
     "small": "/guide/greece/athens/photos/museum-of-cycladic-art-female-fi-69247edc-500.webp",
     "w": 710,
     "h": 2027,
     "alt": "キクラデスの白い大理石の女の像",
     "kind": "photo",
     "credit": {
      "by": "attributed to the \"Steiner Master\"",
      "lic": "PD",
      "page": "https://commons.wikimedia.org/wiki/File:Museum_of_Cycladic_Art_-_Female_Figurine2.jpg"
     }
    },
    "body": "キクラデス諸島の先史時代の美術を集めた美術館。1986年に開館し、3,000点を超える収蔵がある。新古典様式のスタサトス邸が別館。",
    "facts": [
     {
      "label": "時間",
      "text": "月曜と水曜から日曜が10時から17時、木曜は20時まで（Wikivoyage。日付の無い記述）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Museum+of+Cycladic+Art+Athens",
    "todo": [
     "museums"
    ],
    "src": [
     {
      "name": "Wikipedia「Goulandris Museum of Cycladic Art」",
      "url": "https://en.wikipedia.org/wiki/Goulandris_Museum_of_Cycladic_Art",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Museum_of_Cycladic_Art_-_Female_Figurine2.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.975697,
     "lon": 23.742307
    },
    "area": "kolonaki"
   },
   {
    "id": "hadrians-library",
    "name": "ハドリアヌスの図書館",
    "local": {
     "text": "Βιβλιοθήκη του Αδριανού",
     "lang": "el",
     "roman": "Vivliothiki tou Adrianou"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/the-west-facade-in-pentelic-marb-26cdf7a6-960.webp",
     "small": "/guide/greece/athens/photos/the-west-facade-in-pentelic-marb-26cdf7a6-500.webp",
     "w": 960,
     "h": 636,
     "alt": "大理石の円柱が並ぶハドリアヌスの図書館の西の壁面",
     "kind": "photo",
     "credit": {
      "by": "Carole Raddato from FRANKFURT, Germany",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:The_west_facade_in_Pentelic_marble_with_columns_of_Karystos_marble_of_the_Library_of_Hadrian,_Athens_(14023204344).jpg"
     }
    },
    "body": "モナスティラキ広場のそばにある、ローマ皇帝ハドリアヌスが建てた図書館の跡。ペンテリコン山の大理石の西の壁面が残る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Library+of+Hadrian+Athens",
    "todo": [
     "plaka"
    ],
    "src": [
     {
      "name": "Wikipedia「Library of Hadrian」",
      "url": "https://en.wikipedia.org/wiki/Library_of_Hadrian",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:The_west_facade_in_Pentelic_marble_with_columns_of_Karystos_marble_of_the_Library_of_Hadrian,_Athens_(14023204344).jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.97558,
     "lon": 23.725769
    },
    "area": "acropolis"
   },
   {
    "id": "snfcc",
    "name": "スタブロス・ニアルコス文化センター",
    "local": {
     "text": "Κέντρο Πολιτισμού Ίδρυμα Σταύρος Νιάρχος",
     "lang": "el",
     "roman": "Kentro Politismou Idryma Stavros Niarchos"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/899b26ba-960.webp",
     "small": "/guide/greece/athens/photos/899b26ba-500.webp",
     "w": 750,
     "h": 606,
     "alt": "海ぞいに広がる文化センター",
     "kind": "photo",
     "credit": {
      "by": "Ktrepas",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:%CE%9A%CE%95%CE%9D%CE%A4%CE%A1%CE%9F_%CE%A0%CE%9F%CE%9B%CE%99%CE%A4%CE%99%CE%A3%CE%9C%CE%9F%CE%A5_%CE%99%CE%94%CE%A1%CE%A5%CE%9C%CE%91_%CE%A3%CE%A4%CE%91%CE%A5%CE%A1%CE%9F%CE%A3_%CE%9D%CE%99%CE%91%CE%A1%CE%A7%CE%9F%CE%A3.jpg"
     }
    },
    "body": "海ぞいのカリテア地区の文化センター。上からの眺めがよく、公園と国立図書館が入る。地下鉄ではなく路面電車か市バスで行く。",
    "facts": [
     {
      "label": "時間",
      "text": "6時から20時（庭は夏は22時まで、国立図書館は0時まで）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Stavros+Niarchos+Foundation+Cultural+Center+Athens",
    "todo": [
     "lycabettus"
    ],
    "src": [
     {
      "name": "Wikipedia「Stavros Niarchos Foundation Cultural Center」",
      "url": "https://en.wikipedia.org/wiki/Stavros_Niarchos_Foundation_Cultural_Center",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:%CE%9A%CE%95%CE%9D%CE%A4%CE%A1%CE%9F_%CE%A0%CE%9F%CE%9B%CE%99%CE%A4%CE%99%CE%A3%CE%9C%CE%9F%CE%A5_%CE%99%CE%94%CE%A1%CE%A5%CE%9C%CE%91_%CE%A3%CE%A4%CE%91%CE%A5%CE%A1%CE%9F%CE%A3_%CE%9D%CE%99%CE%91%CE%A1%CE%A7%CE%9F%CE%A3.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.941042,
     "lon": 23.693306
    },
    "line": "中心から直線で約4.5km"
   },
   {
    "id": "sounion",
    "name": "スニオン岬（ポセイドン神殿）",
    "local": {
     "text": "Σούνιο",
     "lang": "el",
     "roman": "Sounio"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/greece-cape-sounion-bw-2017-10-0-452c9d42-960.webp",
     "small": "/guide/greece/athens/photos/greece-cape-sounion-bw-2017-10-0-452c9d42-500.webp",
     "w": 960,
     "h": 683,
     "alt": "岬の先に立つ、スニオンのポセイドン神殿",
     "kind": "photo",
     "credit": {
      "by": "Berthold Werner",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Greece_Cape_Sounion_BW_2017-10-09_10-12-43.jpg"
     }
    },
    "body": "アテネから南東へ、バスと車で1時間から2時間の岬の先に立つポセイドン神殿。アッティカ半島の南の端で、夕日で知られる日帰りの定番。",
    "facts": [
     {
      "label": "行きかた",
      "text": "アテネからKTELのバスが、ヴィクトリア駅の近くのアレオス公園の南東の角から出る。バスの値段は5ユーロより少し高い。帰りの最後のバスはスニオンを21時に出る（日付の無い記述）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Temple+of+Poseidon+Sounion",
    "todo": [
     "sounion"
    ],
    "src": [
     {
      "name": "Wikivoyage「Sounio」",
      "url": "https://en.wikivoyage.org/wiki/Sounio",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Temple of Poseidon, Sounion」",
      "url": "https://en.wikipedia.org/wiki/Temple_of_Poseidon,_Sounion",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Cape Sounion」",
      "url": "https://en.wikipedia.org/wiki/Cape_Sounion",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Greece_Cape_Sounion_BW_2017-10-09_10-12-43.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.650316,
     "lon": 24.024585
    },
    "line": "中心から直線で約44km"
   },
   {
    "id": "delphi",
    "name": "デルフィ（古代の聖域）",
    "local": {
     "text": "Δελφοί",
     "lang": "el",
     "roman": "Delphoi"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/greece/athens/photos/delphi-greece-panoramio-d5657b08-960.webp",
     "small": "/guide/greece/athens/photos/delphi-greece-panoramio-d5657b08-500.webp",
     "w": 960,
     "h": 540,
     "alt": "山の斜面に広がるデルフィの遺跡",
     "kind": "photo",
     "credit": {
      "by": "tamara semina",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Delphi,_Greece_-_panoramio.jpg"
     }
    },
    "body": "パルナッソス山のふもとにある、古代ギリシャの神託の聖域。長距離バスで約3時間かかるので、日帰りは朝早く出る。",
    "facts": [
     {
      "label": "行きかた",
      "text": "アテネのリオシオン通りの長距離バスのターミナルBから、片道15.10ユーロ、約3時間。出発は7時30分・9時30分・10時30分・13時・15時30分・17時30分（2024年末の記述）。前の日に切符を買うのがすすめられている"
     },
     {
      "label": "時間",
      "text": "博物館は8時から15時（夏は20時）。聖域は夏だけ20時まで開く（日付の無い記述）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Archaeological+Site+of+Delphi",
    "src": [
     {
      "name": "Wikipedia「Delphi」",
      "url": "https://en.wikipedia.org/wiki/Delphi",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Delphi」（2024年末の記述を含む）",
      "url": "https://en.wikivoyage.org/wiki/Delphi",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Delphi,_Greece_-_panoramio.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 38.481154,
     "lon": 22.500549
    },
    "line": "中心から直線で約121km"
   },
   {
    "id": "aegina",
    "name": "エギナ島",
    "local": {
     "text": "Αίγινα",
     "lang": "el",
     "roman": "Aigina"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/greece/athens/photos/agina-hafenblick-72608198-960.webp",
     "small": "/guide/greece/athens/photos/agina-hafenblick-72608198-500.webp",
     "w": 960,
     "h": 720,
     "alt": "漁船が並ぶエギナの港",
     "kind": "photo",
     "credit": {
      "by": "-- Xocolatl 20:16, 10 April 2008 (UTC)",
      "lic": "PD",
      "page": "https://commons.wikimedia.org/wiki/File:%C3%84gina_Hafenblick.jpg"
     }
    },
    "body": "アテネにいちばん近い島。船でわずか1時間ほどで、港町エギナの旧港とアファイア神殿が見どころ。人口は2011年に13,056人。",
    "facts": [
     {
      "label": "行きかた",
      "text": "ピレウス港のE8ゲートから。水中翼船は40分で片道14ユーロ。ふだんは7時から17時に1時間おき。2025年12月の時点で、ヘレニック・シーウェイズとブルースター・フェリーは水中翼船だけを出している"
     },
     {
      "label": "アファイア神殿",
      "text": "毎日10時から17時（島の東13キロ）。バスは本数が少なく、日帰りはタクシーのほうがよい"
     },
     {
      "label": "名産",
      "text": "エギナのピスタチオは保護原産地呼称（PDO）。塩とレモン汁で食べる"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Aegina+town",
    "todo": [
     "aegina"
    ],
    "src": [
     {
      "name": "Wikivoyage「Aegina」（2025年12月の記述を含む）",
      "url": "https://en.wikivoyage.org/wiki/Aegina",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Aegina」",
      "url": "https://en.wikipedia.org/wiki/Aegina",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:%C3%84gina_Hafenblick.jpg",
      "seen": "2026-12-17"
     }
    ],
    "geo": {
     "lat": 37.746703,
     "lon": 23.430625
    },
    "line": "中心から直線で約36km"
   }
  ],
  "far": [
   {
    "id": "snfcc",
    "name": "スタブロス・ニアルコス文化センター",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Stavros+Niarchos+Foundation+Cultural+Center+Athens",
    "km": 4.5
   },
   {
    "id": "sounion",
    "name": "スニオン岬",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Temple+of+Poseidon+Sounion",
    "km": 44
   },
   {
    "id": "delphi",
    "name": "デルフィ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Archaeological+Site+of+Delphi",
    "km": 121
   },
   {
    "id": "aegina",
    "name": "エギナ島",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Aegina+town",
    "km": 36
   }
  ],
  "map": {
   "mid": "1gl0NMGoOvhn5F8f8Gw3HJ-NLtZP3wrk",
   "title": "アテネ｜見たいもの",
   "ll": "37.9782,23.7307",
   "z": 13,
   "pins": 23
  }
 },
 "eat": {
  "kinds": [
   {
    "id": "local",
    "label": "ギリシャの料理"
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
    "id": "souvlaki",
    "name": "スブラキ（串焼き）",
    "local": {
     "text": "Souvlaki",
     "lang": "el",
     "roman": "Souvlaki"
    },
    "body": "小さく切った肉を串で焼いた料理。ギリシャとキプロスでは、ふつう豚肉。ピタに巻いて、トマトと玉ねぎとツァジキを合わせる。バイラクタリスの献立では、豚の串焼き4本が14.90ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Souvlaki+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris"
    ],
    "kinds": [
     "local"
    ],
    "flags": {
     "pork": true
    },
    "src": [
     {
      "name": "Wikipedia「Souvlaki」",
      "url": "https://en.wikipedia.org/wiki/Souvlaki",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "gyros",
    "name": "ギロス",
    "local": {
     "text": "Gyros",
     "lang": "el",
     "roman": "Gyros"
    },
    "body": "縦に回す焼き台で焼いた肉をそぎ、ピタに巻いた料理。ギリシャでは、ふつう豚肉で、鶏肉も使う。バイラクタリスでは、豚のギロス13.90ユーロ・鶏のギロス13.90ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gyros+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris"
    ],
    "kinds": [
     "local"
    ],
    "flags": {
     "pork": true
    },
    "src": [
     {
      "name": "Wikipedia「Gyros」",
      "url": "https://en.wikipedia.org/wiki/Gyros",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "horiatiki",
    "name": "ホリアティキ（グリークサラダ）",
    "local": {
     "text": "Horiatiki",
     "lang": "el",
     "roman": "Horiatiki"
    },
    "body": "トマト・きゅうり・玉ねぎ・フェタチーズ・オリーブ（ふつうカラマタ）を合わせたサラダ。バイラクタリスでは9.20ユーロ、プサラスでは13.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）・アシナイコン（ミトロポレオス通りの1932年創業のレストラン）・アシナイコン（テミストクレウス通りのメゼの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Horiatiki+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras",
     "athinaikon",
     "athinaikon-them"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Greek salad」",
      "url": "https://en.wikipedia.org/wiki/Greek_salad",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "dakos",
    "name": "ダコス",
    "local": {
     "text": "Dakos",
     "lang": "el",
     "roman": "Dakos"
    },
    "body": "クレタ島のサラダ。湿らせたパクシマディ（固いパン）に、トマトとフェタかミジスラのチーズをのせ、オレガノで味をつける。バイラクタリスは9.20ユーロ、プサラスは13ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dakos+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Dakos」",
      "url": "https://en.wikipedia.org/wiki/Dakos",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "moussaka",
    "name": "ムサカ",
    "local": {
     "text": "Moussaka",
     "lang": "el",
     "roman": "Moussaka"
    },
    "body": "なすとじゃがいもにひき肉を重ね、ベシャメルソースで焼いた料理。バイラクタリスは12.50ユーロ、プサラスは土鍋焼きで17ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Moussaka+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Moussaka」",
      "url": "https://en.wikipedia.org/wiki/Moussaka",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "pastitsio",
    "name": "パスティツィオ",
    "local": {
     "text": "Pastitsio",
     "lang": "el",
     "roman": "Pastitsio"
    },
    "body": "マカロニにひき肉とベシャメルソースを重ねて焼いた料理。バイラクタリスでは12.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pastitsio+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Pastitsio」",
      "url": "https://en.wikipedia.org/wiki/Pastitsio",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "gemista",
    "name": "ゲミスタ（トマトの詰め物）",
    "local": {
     "text": "Gemista",
     "lang": "el",
     "roman": "Gemista"
    },
    "body": "トマトに米とひき肉を詰めた料理。バイラクタリスでは、焼いたじゃがいも付きで10.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gemista+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Dolma」（スタッフドトマトのゲミスタを含む）",
      "url": "https://en.wikipedia.org/wiki/Dolma",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "arni",
    "name": "子羊のレモン焼き",
    "local": {
     "text": "Arni lemonato",
     "lang": "el",
     "roman": "Arni lemonato"
    },
    "body": "子羊をレモンとじゃがいもと焼いた料理。バイラクタリスでは13.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Arni+lemonato+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "dolmades",
    "name": "ドルマデス（ぶどうの葉の詰め物）",
    "local": {
     "text": "Dolmades",
     "lang": "el",
     "roman": "Dolmades"
    },
    "body": "ぶどうの葉に米やひき肉を巻いた料理。プサラスでは、仔牛のひき肉と卵レモンのソースで15.50ユーロ。バイラクタリスは5個10.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "プサラス（プラカのタヴェルナ）・バイラクタリス（モナスティラキのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dolmades+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "psarras",
     "bairaktaris"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Dolma」（スタッフドトマトのゲミスタを含む）",
      "url": "https://en.wikipedia.org/wiki/Dolma",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "tzatziki",
    "name": "ツァジキ",
    "local": {
     "text": "Tzatziki",
     "lang": "el",
     "roman": "Tzatziki"
    },
    "body": "ヨーグルトに、きゅうりとにんにくを混ぜたディップ。バイラクタリスは5.20ユーロ、プサラスは7ユーロ、アシナイコンは4.90ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）・アシナイコン（ミトロポレオス通りの1932年創業のレストラン）・アシナイコン（テミストクレウス通りのメゼの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tzatziki+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras",
     "athinaikon",
     "athinaikon-them"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Tzatziki」",
      "url": "https://en.wikipedia.org/wiki/Tzatziki",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Αθηναϊκόν（Athinaikon）ミトロポレオス店の献立（公式サイトのギリシャ語の頁。2026年12月17日に見た）",
      "url": "https://athinaikon.gr/mitropoleos-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "taramosalata",
    "name": "タラモサラタ",
    "local": {
     "text": "Taramosalata",
     "lang": "el",
     "roman": "Taramosalata"
    },
    "body": "塩づけの魚の卵を、オリーブ油とレモン汁、パンかじゃがいもで混ぜたディップ。プサラスでは自家製で9.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "プサラス（プラカのタヴェルナ）・アシナイコン（ミトロポレオス通りの1932年創業のレストラン）・アシナイコン（テミストクレウス通りのメゼの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Taramosalata+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "psarras",
     "athinaikon",
     "athinaikon-them"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Taramasalata」",
      "url": "https://en.wikipedia.org/wiki/Taramasalata",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "fava",
    "name": "ファバ（豆のペースト）",
    "local": {
     "text": "Fava",
     "lang": "el",
     "roman": "Fava"
    },
    "body": "黄色いスプリットピーを、玉ねぎとレモンと油で練ったペースト。プサラスでは、キャラメルにした玉ねぎ付きで9.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "プサラス（プラカのタヴェルナ）・アシナイコン（ミトロポレオス通りの1932年創業のレストラン）・アシナイコン（テミストクレウス通りのメゼの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Fava+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "psarras",
     "athinaikon",
     "athinaikon-them"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Fava (Greek dish)」",
      "url": "https://en.wikipedia.org/wiki/Fava_(Greek_dish)",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "melitzanosalata",
    "name": "メリツァノサラタ（なすのペースト）",
    "local": {
     "text": "Melitzanosalata",
     "lang": "el",
     "roman": "Melitzanosalata"
    },
    "body": "焼きなすのペースト。バイラクタリスは5.20ユーロ、プサラスは10.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）・アシナイコン（ミトロポレオス通りの1932年創業のレストラン）・アシナイコン（テミストクレウス通りのメゼの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Melitzanosalata+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras",
     "athinaikon",
     "athinaikon-them"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "saganaki",
    "name": "サガナキ（揚げチーズ）",
    "local": {
     "text": "Saganaki",
     "lang": "el",
     "roman": "Saganaki"
    },
    "body": "小さな両手の鍋（サガニ）で焼くチーズの前菜。バイラクタリスは5.90ユーロ、プサラスは12ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Saganaki+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Saganaki」",
      "url": "https://en.wikipedia.org/wiki/Saganaki",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "kolokithokeftedes",
    "name": "ズッキーニのコロッケ",
    "local": {
     "text": "Kolokithokeftedes",
     "lang": "el",
     "roman": "Kolokithokeftedes"
    },
    "body": "ズッキーニの小さな揚げ団子。バイラクタリスは5個4.90ユーロ、プサラスは12.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kolokithokeftedes+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "tiropita",
    "name": "ティロピタ（チーズのパイ）",
    "local": {
     "text": "Tyropita",
     "lang": "el",
     "roman": "Tyropita"
    },
    "body": "バターを塗ったフィロ生地の層に、チーズと卵を詰めた菓子パン。バイラクタリスでは、4個4.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tyropita+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Tyropita」",
      "url": "https://en.wikipedia.org/wiki/Tyropita",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "kalamari",
    "name": "揚げイカ（カラマリ）",
    "local": {
     "text": "Kalamari",
     "lang": "el",
     "roman": "Kalamari"
    },
    "body": "イカのフライ。プサラスでは18ユーロ（冷凍の海の幸の印つき）。",
    "facts": [
     {
      "label": "どこで",
      "text": "プサラス（プラカのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kalamari+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "psarras"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "pastourma",
    "name": "パストゥルマ",
    "local": {
     "text": "Pastourma",
     "lang": "el",
     "roman": "Pastourma"
    },
    "body": "強く香りをつけて乾かした牛肉などの保存肉。バルカン半島と地中海の国でよく食べる。カラマンリディカでは、カッパドキアの手づくりのパストゥルマを売る。",
    "facts": [
     {
      "label": "どこで",
      "text": "カラマンリディカ・トゥ・ファニ（エヴリピドゥ通りのパストゥルマの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pastourma+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "karamanlidika"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Pastirma」",
      "url": "https://en.wikipedia.org/wiki/Pastirma",
      "seen": "2026-12-17"
     },
     {
      "name": "Τα Καραμανλίδικα του Φάνη の公式サイト（2026年12月17日に見た）",
      "url": "https://www.karamanlidika.gr/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "baklava",
    "name": "バクラヴァ",
    "local": {
     "text": "Baklava",
     "lang": "el",
     "roman": "Baklava"
    },
    "body": "フィロ生地の層に、刻んだ木の実を挟み、シロップか蜂蜜をかけた菓子。バイラクタリスは4.90ユーロ、プサラスはアイス付きで11.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Baklava+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Baklava」",
      "url": "https://en.wikipedia.org/wiki/Baklava",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "yogurt-honey",
    "name": "蜂蜜がけのヨーグルト",
    "local": {
     "text": "Yaourti me meli",
     "lang": "el",
     "roman": "Yaourti me meli"
    },
    "body": "ギリシャヨーグルトに蜂蜜をかけたデザート。バイラクタリスは3.90ユーロ、プサラスは蜂蜜とクルミ付きで8.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Yaourti+me+meli+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "loukoumades",
    "name": "ルクマデス（揚げ菓子）",
    "local": {
     "text": "Λουκουμάδες",
     "lang": "el",
     "roman": "Λουκουμάδες"
    },
    "body": "酵母の生地を丸く揚げて、シロップか蜂蜜に浸した菓子。名前は13世紀のアラブの菓子「ルクマト・アルカーディー」に由来するとされる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%9B%CE%BF%CF%85%CE%BA%CE%BF%CF%85%CE%BC%CE%AC%CE%B4%CE%B5%CF%82+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Loukoumades」",
      "url": "https://en.wikipedia.org/wiki/Loukoumades",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "ouzo",
    "name": "ウゾ",
    "local": {
     "text": "Ouzo",
     "lang": "el",
     "roman": "Ouzo"
    },
    "body": "アニスの香りをつけた、辛口の食前酒。ギリシャとキプロスでよく飲まれる。プサラスの公式の頁が「ウゾを試して」とすすめている。",
    "facts": [
     {
      "label": "どこで",
      "text": "プサラス（プラカのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ouzo+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "psarras"
    ],
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Ouzo」",
      "url": "https://en.wikipedia.org/wiki/Ouzo",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras の公式サイト（営業時間・住所）",
      "url": "https://www.psaras-taverna.gr/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "greek-coffee",
    "name": "ギリシャコーヒー",
    "local": {
     "text": "Ellinikos kafes",
     "lang": "el",
     "roman": "Ellinikos kafes"
    },
    "body": "細かい粉を、小さな鍋（ブリキ）で煮て入れるコーヒー。バイラクタリスは2.50ユーロ、プサラスは3ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）・プサラス（プラカのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ellinikos+kafes+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris",
     "psarras"
    ],
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Greek coffee」",
      "url": "https://en.wikipedia.org/wiki/Greek_coffee",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "frappe",
    "name": "フラッペ（冷たいコーヒー）",
    "local": {
     "text": "Frappe",
     "lang": "el",
     "roman": "Frappe"
    },
    "body": "インスタントコーヒー・水・砂糖・氷・牛乳を泡立てた冷たいコーヒー。1957年にテッサロニキで生まれた。バイラクタリスは3.50ユーロ。",
    "facts": [
     {
      "label": "どこで",
      "text": "バイラクタリス（モナスティラキのタヴェルナ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Frappe+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "bairaktaris"
    ],
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Frappé coffee」",
      "url": "https://en.wikipedia.org/wiki/Frapp%C3%A9_coffee",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Greek cuisine」",
      "url": "https://en.wikipedia.org/wiki/Greek_cuisine",
      "seen": "2026-12-17"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "bairaktaris",
    "name": "バイラクタリス（モナスティラキのタヴェルナ）",
    "what": "モナスティラキ駅のそば、スブラキの老舗3軒のひとつ（Wikivoyage）。公式サイトの英語の献立（2026年12月17日に見た。日付の無い頁）に、サガナキ5.90ユーロ・ツァジキ5.20ユーロ・グリークサラダ9.20ユーロ・ムサカ12.50ユーロ・パスティツィオ12.50ユーロ・豚のギロス13.90ユーロ・豚の串焼き14.90ユーロ・ブドウの葉の詰め物10.50ユーロ・チーズのパイ4.50ユーロ・ギリシャコーヒー2.50ユーロ・フラッペ3.50ユーロ・バクラヴァ4.90ユーロが載る。公式サイトによれば、モナスティラキ・シンタグマ広場・駅の3店がある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%9C%CF%80%CE%B1%CF%8A%CF%81%CE%B1%CE%BA%CF%84%CE%AC%CF%81%CE%B7%CF%82+%28Bairaktaris%29+Athens",
    "src": [
     {
      "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
      "url": "https://www.bairaktaris.gr/our-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Bairaktaris の公式サイト（モナスティラキ・シンタグマ広場・駅の3店）",
      "url": "https://www.bairaktaris.gr/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Μπαϊρακτάρης」",
      "url": "https://www.openstreetmap.org/node/6864850185",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Μπαϊρακτάρης (Bairaktaris)",
    "went": false
   },
   {
    "id": "psarras",
    "name": "プサラス（プラカのタヴェルナ）",
    "what": "アクロポリスの影、エロトクリトゥ通りとエレクテオス通りの角にある1898年創業のタヴェルナ。営業は月曜から金曜が11時30分から0時30分、土曜が11時30分から1時、日曜が11時30分から0時30分（公式サイト。2026年12月17日に見た）。英語の献立に、ツァジキ7ユーロ・タラモサラタ9.50ユーロ・ファバ9.50ユーロ・グリークサラダ13.50ユーロ・ダコス13ユーロ・サガナキ12ユーロ・ドルマデス15.50ユーロ・揚げイカ18ユーロ・ムサカ17ユーロ・ヨーグルトの蜂蜜がけ8.50ユーロ・バクラヴァ8.50ユーロ・ギリシャコーヒー3ユーロ。公式サイトの頁に「ウゾを試して」とある。高めの値段。",
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%A8%CE%B1%CF%81%CF%81%CE%AC%CF%82+%28Psarras%29+Athens",
    "src": [
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras の公式サイト（営業時間・住所）",
      "url": "https://www.psaras-taverna.gr/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Η Παλιά Ταβέρνα του Ψαρρά」",
      "url": "https://www.openstreetmap.org/node/9139550818",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Ψαρράς (Psarras)",
    "went": false
   },
   {
    "id": "athinaikon",
    "name": "アシナイコン（ミトロポレオス通りの1932年創業のレストラン）",
    "what": "ミトロポレオス通り34番の店（公式サイトの頁の頭に「1932年から」とある）。ギリシャ語の献立に、ツァジキ（4.90ユーロ）・ファバ・メリツァノサラタ・タラモサラタ・揚げズッキーニ・ギガンデス（白いんげん）のオーブン焼き・ホリアティキ（グリークサラダ）・フェタとパストゥルマを使った料理が載る（2026年12月17日に見た）。値段の字が崩れて読めない品が多い。",
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%91%CE%B8%CE%B7%CE%BD%CE%B1%CF%8A%CE%BA%CF%8C%CE%BD+%28Athinaikon%29+Athens",
    "src": [
     {
      "name": "Αθηναϊκόν（Athinaikon）ミトロポレオス店の献立（公式サイトのギリシャ語の頁。2026年12月17日に見た）",
      "url": "https://athinaikon.gr/mitropoleos-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Αθηναϊκόν」",
      "url": "https://www.openstreetmap.org/node/2475212228",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Αθηναϊκόν (Athinaikon)",
    "went": false
   },
   {
    "id": "athinaikon-them",
    "name": "アシナイコン（テミストクレウス通りのメゼの店）",
    "what": "テミストクレウス通り2番のメゼの店（OpenStreetMap）。公式サイトのギリシャ語の献立（2026年12月17日に見た）に、ツァジキ4.90ユーロ・メリツァノサラタ4.20ユーロ・タラモサラタ・ファバ・ホリアティキ・ギガンデスのオーブン焼き・揚げズッキーニが載る。",
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%91%CE%B8%CE%B7%CE%BD%CE%B1%CF%8A%CE%BA%CF%8C%CE%BD+%CE%98%CE%B5%CE%BC%CE%B9%CF%83%CF%84%CE%BF%CE%BA%CE%BB%CE%AD%CE%BF%CF%85%CF%82+Athens",
    "src": [
     {
      "name": "Αθηναϊκόν（Athinaikon）ミトロポレオス店の献立（公式サイトのギリシャ語の頁。2026年12月17日に見た）",
      "url": "https://athinaikon.gr/mitropoleos-menu/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Το Αθηναϊκόν」",
      "url": "https://www.openstreetmap.org/node/3803531167",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Αθηναϊκόν Θεμιστοκλέους",
    "went": false
   },
   {
    "id": "karamanlidika",
    "name": "カラマンリディカ・トゥ・ファニ（エヴリピドゥ通りのパストゥルマの店）",
    "what": "ソクラトゥス通り1番のメゼ店と、エヴリピドゥ通り41番のパストゥルマ店（公式サイト。2026年12月17日に見た）。カッパドキアの手づくりパストゥルマ・腸詰め・小さな生産者のチーズ・スパイスと香草のオンラインショップもある。献立の頁はPDF（2026年6月置かれたもの）で、字を読めなかったので、料理の値段は載せない。パストゥルマとスジュクを使った料理が、公式サイトの頁に書かれている。",
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%A4%CE%B1+%CE%9A%CE%B1%CF%81%CE%B1%CE%BC%CE%B1%CE%BD%CE%BB%CE%AF%CE%B4%CE%B9%CE%BA%CE%B1+%CF%84%CE%BF%CF%85+%CE%A6%CE%AC%CE%BD%CE%B7+Athens",
    "src": [
     {
      "name": "Τα Καραμανλίδικα του Φάνη の公式サイト（2026年12月17日に見た）",
      "url": "https://www.karamanlidika.gr/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Τα Καραμανλίδικα του Φάνη」",
      "url": "https://www.openstreetmap.org/node/3684553557",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Τα Καραμανλίδικα του Φάνη"
   }
  ],
  "map": {
   "mid": "1SnFpWrHZzgQLrP3v5Wn0SQLB6XDrNd4",
   "title": "アテネ｜食べたいもの",
   "ll": "37.9785,23.7286",
   "z": 14,
   "pins": 5
  }
 },
 "buy": {
  "items": [
   {
    "id": "mastiha",
    "name": "マスティハ（キオス島の樹脂）",
    "local": {
     "text": "Μαστίχα",
     "lang": "el",
     "roman": "Mastiha"
    },
    "body": "キオス島で作られる、乳香樹の樹脂の粒（「キオスの涙」）。2,500年にわたって薬に使われた。マスティハ・ショップは、粒・粉・リキュール・化粧品を扱う。",
    "facts": [
     {
      "label": "どこで",
      "text": "マスティハ・ショップ（キオス島のマスティハの専門店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%9C%CE%B1%CF%83%CF%84%CE%AF%CF%87%CE%B1+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "mastiha"
    ],
    "src": [
     {
      "name": "Wikipedia「Mastic (plant resin)」",
      "url": "https://en.wikipedia.org/wiki/Mastic_(plant_resin)",
      "seen": "2026-12-17"
     },
     {
      "name": "Mastiha Shop の公式オンラインショップ（品目の一覧。2026年12月17日に見た）",
      "url": "https://www.mastihashop.com/en/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "mastiha-liqueur",
    "name": "マスティハのリキュール",
    "local": {
     "text": "Λικέρ μαστίχα",
     "lang": "el",
     "roman": "Liker mastiha"
    },
    "body": "マスティハの香りをつけたお酒。マスティハ・ショップの品目に、リキュールとスピリッツがある。",
    "facts": [
     {
      "label": "どこで",
      "text": "マスティハ・ショップ（キオス島のマスティハの専門店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%9B%CE%B9%CE%BA%CE%AD%CF%81+%CE%BC%CE%B1%CF%83%CF%84%CE%AF%CF%87%CE%B1+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "mastiha"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Mastiha Shop の公式オンラインショップ（品目の一覧。2026年12月17日に見た）",
      "url": "https://www.mastihashop.com/en/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "olive-oil",
    "name": "オリーブ油",
    "local": {
     "text": "Ελαιόλαδο",
     "lang": "el",
     "roman": "Elaiolado"
    },
    "body": "ギリシャの食卓の基本の油。マスティハ・ショップのオンラインショップの品目に、オリーブ油がある。プサラスの献立にメッセニアのエクストラバージン50ミリリットル3ユーロとある。",
    "facts": [
     {
      "label": "どこで",
      "text": "マスティハ・ショップ（キオス島のマスティハの専門店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%95%CE%BB%CE%B1%CE%B9%CF%8C%CE%BB%CE%B1%CE%B4%CE%BF+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "mastiha"
    ],
    "src": [
     {
      "name": "Mastiha Shop の公式オンラインショップ（品目の一覧。2026年12月17日に見た）",
      "url": "https://www.mastihashop.com/en/",
      "seen": "2026-12-17"
     },
     {
      "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
      "url": "https://psaras-taverna.gr/menu/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "loukoumi",
    "name": "ルクミ（ギリシャの砂糖菓子）",
    "local": {
     "text": "Λουκούμι",
     "lang": "el",
     "roman": "Loukoumi"
    },
    "body": "やわらかい砂糖菓子。マスティハ・ショップの品目に、ルクミ（Loukoums）がある。",
    "facts": [
     {
      "label": "どこで",
      "text": "マスティハ・ショップ（キオス島のマスティハの専門店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%9B%CE%BF%CF%85%CE%BA%CE%BF%CF%8D%CE%BC%CE%B9+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "mastiha"
    ],
    "src": [
     {
      "name": "Mastiha Shop の公式オンラインショップ（品目の一覧。2026年12月17日に見た）",
      "url": "https://www.mastihashop.com/en/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "sandals",
    "name": "革のサンダル",
    "local": {
     "text": "Σανδάλια",
     "lang": "el",
     "roman": "Sandalia"
    },
    "body": "古代ギリシャの型にもとづく、手づくりの革のサンダル。メリシノス・アートは、足に合わせて作る。",
    "facts": [
     {
      "label": "どこで",
      "text": "メリシノス・アート（手づくりサンダルの工房）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%A3%CE%B1%CE%BD%CE%B4%CE%AC%CE%BB%CE%B9%CE%B1+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "melissinos"
    ],
    "src": [
     {
      "name": "Melissinos Art の公式サイト（2026年12月17日に見た）",
      "url": "https://melissinos-art.com/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "chocolate",
    "name": "手づくりチョコレート",
    "local": {
     "text": "Σοκολατάκια",
     "lang": "el",
     "roman": "Sokolatakia"
    },
    "body": "1928年からの店のチョコレート。伝統の赤い箱・ギフトの箱・12月のカレンダーがオンラインショップに並ぶ。",
    "facts": [
     {
      "label": "どこで",
      "text": "アリストクラティコン（1928年創業のチョコレート店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%A3%CE%BF%CE%BA%CE%BF%CE%BB%CE%B1%CF%84%CE%AC%CE%BA%CE%B9%CE%B1+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "aristokratikon"
    ],
    "src": [
     {
      "name": "Αριστοκρατικόν（Aristokratikon）の公式サイト（2026年12月17日に見た）",
      "url": "https://www.aristokratikon.com/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "pastourma-cheese",
    "name": "チーズと腸詰め・パストゥルマ",
    "local": {
     "text": "Τυριά και αλλαντικά",
     "lang": "el",
     "roman": "Tyria kai allantika"
    },
    "body": "小さな生産者のチーズ、腸詰め、カッパドキアの手づくりのパストゥルマ。カラマンリディカがオンラインショップも持つ。",
    "facts": [
     {
      "label": "どこで",
      "text": "カラマンリディカ・トゥ・ファニ（エヴリピドゥ通りのパストゥルマの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%A4%CF%85%CF%81%CE%B9%CE%AC+%CE%BA%CE%B1%CE%B9+%CE%B1%CE%BB%CE%BB%CE%B1%CE%BD%CF%84%CE%B9%CE%BA%CE%AC+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "karamanlidika"
    ],
    "src": [
     {
      "name": "Τα Καραμανλίδικα του Φάνη の公式サイト（2026年12月17日に見た）",
      "url": "https://www.karamanlidika.gr/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "spices",
    "name": "スパイスと香草",
    "local": {
     "text": "Μπαχαρικά και βότανα",
     "lang": "el",
     "roman": "Bacharika kai votana"
    },
    "body": "カラマンリディカの公式サイトの項目に、スパイス・香草・香辛料の頁がある。",
    "facts": [
     {
      "label": "どこで",
      "text": "カラマンリディカ・トゥ・ファニ（エヴリピドゥ通りのパストゥルマの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%9C%CF%80%CE%B1%CF%87%CE%B1%CF%81%CE%B9%CE%BA%CE%AC+%CE%BA%CE%B1%CE%B9+%CE%B2%CF%8C%CF%84%CE%B1%CE%BD%CE%B1+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "karamanlidika"
    ],
    "src": [
     {
      "name": "Τα Καραμανλίδικα του Φάνη の公式サイト（2026年12月17日に見た）",
      "url": "https://www.karamanlidika.gr/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "cosmetics",
    "name": "ギリシャの自然化粧品",
    "local": {
     "text": "Φυσικά καλλυντικά",
     "lang": "el",
     "roman": "Fysika kallyntika"
    },
    "body": "ギリシャ発のコレスの化粧品。エルムー通りの店で買える。",
    "facts": [
     {
      "label": "どこで",
      "text": "コレス（ギリシャの自然化粧品の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%A6%CF%85%CF%83%CE%B9%CE%BA%CE%AC+%CE%BA%CE%B1%CE%BB%CE%BB%CF%85%CE%BD%CF%84%CE%B9%CE%BA%CE%AC+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "places": [
     "korres"
    ],
    "src": [
     {
      "name": "Korres の公式サイト（2026年12月17日に見た）",
      "url": "https://www.korres.com/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "pistachio",
    "name": "エギナのピスタチオ",
    "local": {
     "text": "Φιστίκια Αίγινας",
     "lang": "el",
     "roman": "Fistikia Aiginas"
    },
    "body": "エギナ島のピスタチオは、保護原産地呼称（PDO）。殻の色がうすく、実は赤みがかった緑で、強い甘みがある。島の売店で買える。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%A6%CE%B9%CF%83%CF%84%CE%AF%CE%BA%CE%B9%CE%B1+%CE%91%CE%AF%CE%B3%CE%B9%CE%BD%CE%B1%CF%82+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "src": [
     {
      "name": "Wikivoyage「Aegina」（2025年12月の記述を含む）",
      "url": "https://en.wikivoyage.org/wiki/Aegina",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "komboloi",
    "name": "コンボロイ（ストレスをほぐす数珠）",
    "local": {
     "text": "Κομπολόι",
     "lang": "el",
     "roman": "Kompoloi"
    },
    "body": "手で持って時間をつぶす、ひも通しの珠。宗教や儀式のための数珠とは違う。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%9A%CE%BF%CE%BC%CF%80%CE%BF%CE%BB%CF%8C%CE%B9+%CE%91%CE%B8%CE%AE%CE%BD%CE%B1",
    "src": [
     {
      "name": "Wikipedia「Komboloi」",
      "url": "https://en.wikipedia.org/wiki/Komboloi",
      "seen": "2026-12-17"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "mastiha",
    "name": "マスティハ・ショップ（キオス島のマスティハの専門店）",
    "what": "パネピスティミウ通り6番の店（OpenStreetMap）。公式のオンラインショップの品目に、キオス島のマスティハの粒と粉・マスティハのリキュールとスピリッツ・オリーブ油・ルクミ（ロウクミ）・ジャムとスプレッド・お茶・コーヒー・化粧品が並ぶ（2026年12月17日に見た）。値段は店で確かめる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Mastiha+Shop+Athens",
    "src": [
     {
      "name": "Mastiha Shop の公式オンラインショップ（品目の一覧。2026年12月17日に見た）",
      "url": "https://www.mastihashop.com/en/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「mastihashop」",
      "url": "https://www.openstreetmap.org/node/4040305744",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Mastiha Shop",
    "went": false
   },
   {
    "id": "melissinos",
    "name": "メリシノス・アート（手づくりサンダルの工房）",
    "what": "詩人サンダル職人と名乗る、1920年から3代目のパンテリス・メリシノスの店。公式サイトに「ティレオン通り16番（マクリヤンニ・アクロポリス）へ移転した」とある（2026年12月17日に見た）。古代ギリシャの型にもとづく手づくりの革のサンダルを、足に合わせて作る。値段は公式サイトの頁に読めなかった。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Melissinos+Art+Athens",
    "src": [
     {
      "name": "Melissinos Art の公式サイト（2026年12月17日に見た）",
      "url": "https://melissinos-art.com/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Melissinos-art」",
      "url": "https://www.openstreetmap.org/node/9568878693",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Melissinos Art"
   },
   {
    "id": "aristokratikon",
    "name": "アリストクラティコン（1928年創業のチョコレート店）",
    "what": "公式サイトに「1928年から」とある手づくりチョコレートの店。伝統の赤い箱・ギフトの箱・12月のカレンダーが公式のオンラインショップに並ぶ（2026年12月17日に見た。クリスマスのギフトの箱は40ユーロ）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%91%CF%81%CE%B9%CF%83%CF%84%CE%BF%CE%BA%CF%81%CE%B1%CF%84%CE%B9%CE%BA%CF%8C%CE%BD+%28Aristokratikon%29+Athens",
    "src": [
     {
      "name": "Αριστοκρατικόν（Aristokratikon）の公式サイト（2026年12月17日に見た）",
      "url": "https://www.aristokratikon.com/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Αριστοκρατικόν」",
      "url": "https://www.openstreetmap.org/node/4040067109",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Αριστοκρατικόν (Aristokratikon)"
   },
   {
    "id": "karamanlidika",
    "name": "カラマンリディカ・トゥ・ファニ（エヴリピドゥ通りのパストゥルマの店）",
    "what": "ソクラトゥス通り1番のメゼ店と、エヴリピドゥ通り41番のパストゥルマ店（公式サイト。2026年12月17日に見た）。カッパドキアの手づくりパストゥルマ・腸詰め・小さな生産者のチーズ・スパイスと香草のオンラインショップもある。献立の頁はPDF（2026年6月置かれたもの）で、字を読めなかったので、料理の値段は載せない。パストゥルマとスジュクを使った料理が、公式サイトの頁に書かれている。",
    "maps": "https://www.google.com/maps/search/?api=1&query=%CE%A4%CE%B1+%CE%9A%CE%B1%CF%81%CE%B1%CE%BC%CE%B1%CE%BD%CE%BB%CE%AF%CE%B4%CE%B9%CE%BA%CE%B1+%CF%84%CE%BF%CF%85+%CE%A6%CE%AC%CE%BD%CE%B7+Athens",
    "src": [
     {
      "name": "Τα Καραμανλίδικα του Φάνη の公式サイト（2026年12月17日に見た）",
      "url": "https://www.karamanlidika.gr/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Τα Καραμανλίδικα του Φάνη」",
      "url": "https://www.openstreetmap.org/node/3684553557",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Τα Καραμανλίδικα του Φάνη",
    "went": false
   },
   {
    "id": "korres",
    "name": "コレス（ギリシャの自然化粧品の店）",
    "what": "エルムー通りの店（OpenStreetMap）。ギリシャ発の自然化粧品の公式サイトがある（2026年12月17日に見た）。品目と値段は店と公式サイトで確かめる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Korres+Athens",
    "src": [
     {
      "name": "Korres の公式サイト（2026年12月17日に見た）",
      "url": "https://www.korres.com/",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Korres」",
      "url": "https://www.openstreetmap.org/node/3987829293",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Korres"
   }
  ],
  "map": {
   "mid": "1jVi2yEG9qnSSF8u4ySG4TkueaE3KRvM",
   "title": "アテネ｜買いたいもの",
   "ll": "37.9743,23.7309",
   "z": 14,
   "pins": 5
  }
 },
 "videos": {
  "streams": {
   "country": "greece",
   "city": "ギリシャ"
  },
  "shorts": []
 },
 "basics": {
  "summary": [
   {
    "id": "season",
    "icon": "sun",
    "label": "旬の季節",
    "value": "春と晩秋",
    "lead": "冬は観光の客が少ない低い季節",
    "to": "#guide-season"
   },
   {
    "id": "safety",
    "icon": "key",
    "label": "治安",
    "value": "スリに注意",
    "lead": "地下鉄とシンタグマ広場が多い",
    "to": "#guide-safety"
   },
   {
    "id": "budget",
    "icon": "wallet",
    "label": "乗り物の目安",
    "value": "1回1.20ユーロ",
    "lead": "90分有効で乗り換え自由",
    "to": "#budget"
   },
   {
    "id": "transit",
    "icon": "bus",
    "label": "移動",
    "value": "地下鉄は3路線",
    "lead": "5時30分から0時30分",
    "to": "#guide-transit"
   }
  ],
  "guides": [
   {
    "id": "airport",
    "icon": "plane",
    "title": "空港・バスターミナルから市内へ",
    "lead": "空港から市内まで片道9ユーロ",
    "parts": [
     {
      "h": "",
      "text": "エレフテリオス・ヴェニゼロス空港は、市の中心から27キロ東。地下鉄3号線と近郊鉄道が同じホームに入る。運賃は片道9ユーロ（2025年12月）。"
     },
     {
      "h": "",
      "text": "空港から市の中心へのタクシーは、昼40ユーロ、夜中（0時から5時）は55ユーロの定額（2026年1月）。メーターが作動しているか、レシートを受け取る。"
     },
     {
      "h": "",
      "text": "長距離バスのターミナルは2つ。リオシオン通り（アギオス・ニコラオス駅の近く）とキフィソス通り。キフィソスからは、空港行きX93と市の中心行きのバスが出る。エレオナスに1つにまとめるターミナルを建設中で、2026年の開業が見込まれている。"
     },
     {
      "h": "",
      "text": "アルバニアからのバスは、ティラナからアテネまで30ユーロほど（2025年12月）。深夜や早朝の到着は、ホテルを前もって決めて、スーツケースを持ったまま歩き回らない。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "transit",
    "icon": "bus",
    "title": "市内の乗り物",
    "lead": "90分有効の1回券",
    "parts": [
     {
      "h": "",
      "text": "バス・地下鉄・路面電車は同じ切符で、90分のあいだ乗り換え自由。1回券は1.20ユーロ。"
     },
     {
      "h": "",
      "text": "タッチ決済（Visa・Mastercard・スマホ）で乗れる。1日の上限は4.10ユーロ。"
     },
     {
      "h": "",
      "text": "地下鉄は3路線。5時30分から0時30分、金曜・土曜の夜と祝日の前の夜は2時ごろまで。"
     },
     {
      "h": "",
      "text": "バスとトラムは、乗るとき車内の読み取り機に切符をかざす。検札で切符が無い・時間切れだと高い罰金（外務省）。"
     },
     {
      "h": "",
      "text": "タクシーとバス・地下鉄は、ストライキがよくある。現地のニュースで確かめる。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     },
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "pay",
    "icon": "currency",
    "title": "払いかたとチップ",
    "lead": "通貨はユーロ",
    "parts": [
     {
      "h": "",
      "text": "ギリシャの通貨はユーロ。1ユーロは172.65円（2026年12月17日の参照レート）。"
     },
     {
      "h": "",
      "text": "10,000ユーロ相当以上の現金の持ち込み・持ち出しは申告が必要（外務省）。"
     }
    ],
    "src": [
     {
      "name": "欧州中央銀行（ユーロの参照レート。2026年12月17日）",
      "url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
      "seen": "2026-12-17"
     },
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "sim",
    "icon": "sim",
    "title": "ネットと SIM",
    "lead": "5Gが使える",
    "parts": [
     {
      "h": "",
      "text": "2026年2月の時点で、アテネは Cosmote・Vodafone・Nova の5Gが使える。"
     },
     {
      "h": "",
      "text": "Wi-Fiは、公共の場所に多い。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "safety",
    "icon": "key",
    "title": "治安のコツ",
    "lead": "地下鉄とシンタグマ広場のスリに注意",
    "parts": [
     {
      "h": "",
      "text": "日本人の被害は、シンタグマ広場のあたりがいちばん多い。バス・地下鉄・駅の構内、アクロポリスなどの観光地も。混み合っていなくても被害がある。"
     },
     {
      "h": "",
      "text": "手口は、バスや地下鉄で数人で囲んで財布を抜く・服に液体をかけて気をそらす・花売りが花を押しつける間に盗む・「日本人の友人に電話して」と近づいて金を借りる。"
     },
     {
      "h": "",
      "text": "デモとストライキが頻繁にある。デモには近づかず、写真も撮らない。"
     },
     {
      "h": "",
      "text": "オモニア広場のあたりは、夜は避ける。フィロパポスの丘も、夜は避ける。"
     },
     {
      "h": "",
      "text": "空港・港・軍事施設の撮影は禁止。遺跡では、建物にさわらず、石を持ち出さない。"
     },
     {
      "h": "水道水",
      "text": "医療事情は、アテネなど主要都市の周辺で衛生状態は良好で、主な私立の医療機関は信頼できる水準（外務省）。"
     }
    ],
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "phrases",
    "icon": "phrase",
    "title": "ギリシャ語のひとこと",
    "lead": "Γεια σας（ヤ・サス）＝こんにちは",
    "parts": [],
    "src": [
     {
      "name": "Wikivoyage「Greek phrasebook」",
      "url": "https://en.wikivoyage.org/wiki/Greek_phrasebook",
      "seen": "2026-12-17"
     }
    ],
    "words": [
     {
      "local": {
       "text": "Γεια σας",
       "lang": "el",
       "roman": "ya sas",
       "kana": "ヤ・サス"
      },
      "jp": "こんにちは"
     },
     {
      "local": {
       "text": "Καλημέρα",
       "lang": "el",
       "roman": "kalimera",
       "kana": "カリメラ"
      },
      "jp": "おはようございます"
     },
     {
      "local": {
       "text": "Καλησπέρα",
       "lang": "el",
       "roman": "kalispera",
       "kana": "カリスペラ"
      },
      "jp": "こんばんは"
     },
     {
      "local": {
       "text": "Ευχαριστώ",
       "lang": "el",
       "roman": "efcharisto",
       "kana": "エフハリスト"
      },
      "jp": "ありがとう"
     },
     {
      "local": {
       "text": "Παρακαλώ",
       "lang": "el",
       "roman": "parakalo",
       "kana": "パラカロ"
      },
      "jp": "どうぞ・お願いします"
     },
     {
      "local": {
       "text": "Ναι",
       "lang": "el",
       "roman": "ne",
       "kana": "ネ"
      },
      "jp": "はい"
     },
     {
      "local": {
       "text": "Όχι",
       "lang": "el",
       "roman": "ochi",
       "kana": "オヒ"
      },
      "jp": "いいえ"
     },
     {
      "local": {
       "text": "Συγγνώμη",
       "lang": "el",
       "roman": "signomi",
       "kana": "シグノミ"
      },
      "jp": "すみません（呼びかけ）"
     },
     {
      "local": {
       "text": "Αντίο",
       "lang": "el",
       "roman": "adio",
       "kana": "アディオ"
      },
      "jp": "さようなら"
     },
     {
      "local": {
       "text": "Δεν καταλαβαίνω",
       "lang": "el",
       "roman": "den katalaveno",
       "kana": "デン・カタラヴェノ"
      },
      "jp": "わかりません"
     }
    ]
   }
  ],
  "season": {
   "id": "season",
   "icon": "sun",
   "title": "季節と行事",
   "lead": "歩きやすいのは春と晩秋",
   "parts": [
    {
     "h": "歩きやすい季節",
     "text": "春と晩秋がよい。冬は観光の客が少ない低い季節で、雨や雪の日もある。12月は最高14.4℃・最低8.7℃、雨は76.3ミリ（1991〜2020年の平年値）。"
    },
    {
     "h": "祝日",
     "text": "12月25日と26日と1月1日は、アクロポリスなど国の遺跡が休み（公式でない記事）。1月1日と6日（公現祭）は国の祝日。スーパーマーケットは日曜は閉まる店が多い（Wikivoyage）。店と食堂の祝日の営業は、確かめられていない。"
    },
    {
     "h": "時差",
     "text": "ギリシャは東ヨーロッパ時間（UTC+2）で、日本より7時間遅い。3月の最終日曜から10月の最終日曜までは夏時間（UTC+3）で6時間遅い。"
    }
   ],
   "src": [
    {
     "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
     "url": "https://en.wikivoyage.org/wiki/Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Athens」（気候の表は1991〜2020年の平年値）",
     "url": "https://en.wikipedia.org/wiki/Athens",
     "seen": "2026-12-17"
    },
    {
     "name": "grandpl「Acropolis in Winter: When Is It Open and How Much Are Tickets?」（2026-27年の冬の案内。公式でない記事）",
     "url": "https://grandpl.com/en/greece/article/acropolis-in-winter-when-is-it-open-and-how-much-are-tickets/",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Public holidays in Greece」",
     "url": "https://en.wikipedia.org/wiki/Public_holidays_in_Greece",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Time in Greece」",
     "url": "https://en.wikipedia.org/wiki/Time_in_Greece",
     "seen": "2026-12-17"
    }
   ]
  },
  "budget": {
   "rows": [],
   "tips": [],
   "days": [],
   "extras": [
    {
     "label": "市バス・地下鉄の1回券（90分）",
     "local": "1.20ユーロ",
     "yen": "210円",
     "src": [
      {
       "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
       "url": "https://en.wikivoyage.org/wiki/Athens",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "タッチ決済の1日の上限",
     "local": "4.10ユーロ",
     "yen": "710円",
     "src": [
      {
       "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
       "url": "https://en.wikivoyage.org/wiki/Athens",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "空港との往復（片道）",
     "local": "9ユーロ",
     "yen": "1,550円",
     "src": [
      {
       "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
       "url": "https://en.wikivoyage.org/wiki/Athens",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "アクロポリス（大人）",
     "local": "30ユーロ",
     "yen": "5,180円",
     "src": [
      {
       "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
       "url": "https://en.wikivoyage.org/wiki/Athens",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "ゼウス神殿（大人）",
     "local": "10ユーロ",
     "yen": "1,730円",
     "src": [
      {
       "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
       "url": "https://en.wikivoyage.org/wiki/Athens",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "リカヴィトスのケーブルカー（片道）",
     "local": "10ユーロ",
     "yen": "1,730円",
     "src": [
      {
       "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
       "url": "https://en.wikivoyage.org/wiki/Athens",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "エギナ島の水中翼船（片道）",
     "local": "14ユーロ",
     "yen": "2,420円",
     "src": [
      {
       "name": "Wikivoyage「Aegina」（2025年12月の記述を含む）",
       "url": "https://en.wikivoyage.org/wiki/Aegina",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "デルフィ行きのバス（片道）",
     "local": "15.10ユーロ",
     "yen": "2,610円",
     "src": [
      {
       "name": "Wikivoyage「Delphi」（2024年末の記述を含む）",
       "url": "https://en.wikivoyage.org/wiki/Delphi",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "バイラクタリスのムサカ",
     "local": "12.50ユーロ",
     "yen": "2,160円",
     "src": [
      {
       "name": "Bairaktaris の献立（公式サイトの英語の頁。値段は2026年12月17日に見たもの。日付の無い頁）",
       "url": "https://www.bairaktaris.gr/our-menu/",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "プサラスのムサカ",
     "local": "17ユーロ",
     "yen": "2,930円",
     "src": [
      {
       "name": "Psarras（Η Παλιά Ταβέρνα του Ψαρρά）の献立（公式サイトの英語の頁。2026年12月17日に見た）",
       "url": "https://psaras-taverna.gr/menu/",
       "seen": "2026-12-17"
      }
     ]
    }
   ],
   "rate": "ギリシャは2001年からユーロ。円は 1ユーロ＝172.65円（2026年12月17日の欧州中央銀行の参照レート）で直した。",
   "rateSrc": [
    {
     "name": "欧州中央銀行（ユーロの参照レート。2026年12月17日）",
     "url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
     "seen": "2026-12-17"
    }
   ]
  },
  "pack": [
   {
    "icon": "passport",
    "label": "パスポート",
    "why": "シェンゲン領域では、いつも持ち歩く。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "coin",
    "label": "ユーロの少しの現金とカード",
    "why": "多額の現金は持ち歩かない。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "shoes",
    "label": "歩きやすく、滑りにくい靴",
    "why": "遺跡の大理石は滑りやすい。ヒールは禁止の所がある。",
    "src": [
     {
      "name": "Wikivoyage「Athens」（2025年12月・2026年2月の更新を含む）",
      "url": "https://en.wikivoyage.org/wiki/Athens",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "jacket",
    "label": "冬の上着",
    "why": "12月の最低気温は8〜9℃ほど。",
    "src": [
     {
      "name": "Wikipedia「Athens」（気候の表は1991〜2020年の平年値）",
      "url": "https://en.wikipedia.org/wiki/Athens",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "bottle",
    "label": "前にかけられるかばん",
    "why": "リュックは前にかける。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "firstaid",
    "label": "海外旅行の保険",
    "why": "病気やケガの治療・緊急移送の費用が大きい。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     }
    ]
   }
  ],
  "climate": {
   "months": [
    {
     "hi": 13.3,
     "lo": 7.1,
     "mm": 55.6
    },
    {
     "hi": 14.2,
     "lo": 7.3,
     "mm": 44.4
    },
    {
     "hi": 17.0,
     "lo": 9.2,
     "mm": 45.6
    },
    {
     "hi": 21.1,
     "lo": 12.3,
     "mm": 27.6
    },
    {
     "hi": 26.5,
     "lo": 17.0,
     "mm": 20.7
    },
    {
     "hi": 31.6,
     "lo": 21.6,
     "mm": 11.6
    },
    {
     "hi": 34.3,
     "lo": 24.2,
     "mm": 10.7
    },
    {
     "hi": 34.3,
     "lo": 24.4,
     "mm": 5.4
    },
    {
     "hi": 29.6,
     "lo": 20.4,
     "mm": 25.8
    },
    {
     "hi": 24.4,
     "lo": 16.2,
     "mm": 38.6
    },
    {
     "hi": 18.9,
     "lo": 12.2,
     "mm": 70.8
    },
    {
     "hi": 14.4,
     "lo": 8.7,
     "mm": 76.3
    }
   ],
   "note": "平均最高と平均最低。アテネの中心（1991〜2020年の平年値）",
   "src": [
    {
     "name": "Wikipedia「Athens」（気候の表は1991〜2020年の平年値）",
     "url": "https://en.wikipedia.org/wiki/Athens",
     "seen": "2026-12-17"
    }
   ]
  },
  "help": {
   "calls": [
    {
     "num": "112",
     "label": "警察・消防・救急の共通",
     "note": "英語",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "num": "100",
     "label": "警察",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "num": "1571",
     "label": "観光警察",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "num": "166",
     "label": "救急車",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "num": "199",
     "label": "消防",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
       "seen": "2026-12-17"
      }
     ]
    }
   ],
   "embassy": {
    "name": "在ギリシャ日本国大使館",
    "address": "46, Ethnikis Antistasseos Str., 152 31 Halandri, Athens",
    "tel": "（210）670-9900（国外から +30-210-670-9900）。領事部は 670-9910・9911",
    "note": "大使館はアテネ北部のハランドリにある。外務省の頁に、在ギリシャ日本国大使館が作った「アテネ安全マップ」の案内がある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Embassy+of+Japan+Athens+Halandri",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ギリシャ 安全対策基礎データ。2026年3月30日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_158.html",
      "seen": "2026-12-17"
     }
    ]
   }
  }
 },
 "published": "2026-12-17",
 "updated": "2026-12-24",
 "hash": "9a961d213edd09a7"
}
/* END GUIDE */;
