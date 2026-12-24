/**
 * シュコドラのガイドブック（`/travel/albania/shkoder`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/guide/albania/shkoder/guidebook.json`（骨組みと事実）・`compose.json`（組み立て）・`streams/YYYY/MM/*.facts.json`。
 * 直すならそちらを直して、`python3 python/guidebook_bake.py albania/shkoder` で焼き直す。
 * 一言の字と場面の秒は facts から写している（組み立てには、どの項目の一言かしか無い）。
 */
import type { Guidebook } from "./types";

export const SHKODER: Guidebook = /* BEGIN GUIDE */
{
 "country": "albania",
 "city": "shkoder",
 "name": "シュコドラ",
 "kicker": "アルバニア",
 "local": {
  "text": "Shkodër",
  "lang": "sq",
  "roman": "Shkoder"
 },
 "lead": "湖に抱かれた、アルバニア北部の古都",
 "cover": {
  "src": "/guide/albania/shkoder/photos/lake-shkoder-behind-rozafa-castl-84b45251-960.webp",
  "small": "/guide/albania/shkoder/photos/lake-shkoder-behind-rozafa-castl-84b45251-500.webp",
  "w": 960,
  "h": 640,
  "alt": "湖と山を背に、岩の丘の上にロザファ城が立つシュコドラの眺め",
  "kind": "photo",
  "credit": {
   "by": "DGA05",
   "lic": "CC BY-SA 4.0",
   "page": "https://commons.wikimedia.org/wiki/File:Lake_Shkod%C3%ABr_Behind_Rozafa_Castle.jpg"
  }
 },
 "title": "シュコドラ観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜アルバニア",
 "description": "アルバニア北部の街シュコドラの観光ガイド。見どころマップと、やりたいこと8つ（ロザファ城の伝説、マルビの古い写真、湖まで自転車、シュコドラの甘いもの）、シェケルパレとコイ料理。",
 "rate": {
  "unit": "レク",
  "yen": 1.94,
  "date": "2026-12-17"
 },
 "about": {
  "cards": [
   {
    "id": "old",
    "icon": "museum",
    "q": "どれくらい古い街？",
    "a": "青銅器時代の初めから人が住み、紀元前4世紀ごろにイリュリア人がスコドラを築いた。",
    "src": [
     {
      "name": "Wikipedia（日本語）「シュコドラ」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B7%E3%83%A5%E3%82%B3%E3%83%89%E3%83%A9",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Shkodër」（気候の表は1991〜2020年の平年値。人口は2023年の国勢調査）",
      "url": "https://en.wikipedia.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "legend",
    "icon": "castle",
    "q": "ロザファ城の伝説とは？",
    "a": "兄弟の城の壁が毎晩くずれ、妻ロザファが壁に入ったと伝わる。城はいまも丘に立つ。",
    "src": [
     {
      "name": "Wikipedia「Rozafa Castle」",
      "url": "https://en.wikipedia.org/wiki/Rozafa_Castle",
      "seen": "2026-12-17"
     },
     {
      "name": "Nomads Travel Guide「Rozafa Castle, Shkodër」（2026年の頁。ロザファ城の時間と値段）",
      "url": "https://www.nomads-travel-guide.com/places/rozafa-fortress/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia（日本語）「シュコドラ」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B7%E3%83%A5%E3%82%B3%E3%83%89%E3%83%A9",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "lake",
    "icon": "plaza",
    "q": "バルカンでいちばん大きい湖？",
    "a": "シュコドラ湖は南ヨーロッパで最大。広さは季節で370〜530km²。",
    "src": [
     {
      "name": "Wikipedia「Lake Skadar」",
      "url": "https://en.wikipedia.org/wiki/Lake_Skadar",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia（日本語）「シュコドラ」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B7%E3%83%A5%E3%82%B3%E3%83%89%E3%83%A9",
      "seen": "2026-12-17"
     }
    ]
   }
  ],
  "areas": [
   {
    "id": "idromeno",
    "name": "コレ・イドロメノ通り周辺",
    "color": "#d9ccf5",
    "lead": "中心の歩行者の通りと、その近くの広場・大聖堂・モスク・博物館",
    "see": [
     "marubi",
     "idromeno",
     "cathedral",
     "ebubeker",
     "histmuseum",
     "kulla"
    ],
    "plan": [
     3,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Rruga Kolë Idromeno」",
      "url": "https://www.openstreetmap.org/way/374074584",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Fototeka Kombëtare e Fotografisë - Marubi」",
      "url": "https://www.openstreetmap.org/way/324463983",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Katedralja e Shkodrës」",
      "url": "https://www.openstreetmap.org/way/48522585",
      "seen": "2026-12-17"
     }
    ],
    "local": {
     "text": "Rruga Kolë Idromeno",
     "lang": "sq",
     "roman": "Rruga Kole Idromeno"
    }
   },
   {
    "id": "rozafa",
    "name": "ロザファ城周辺",
    "color": "#ffd98a",
    "lead": "街の南西の岩の丘",
    "see": [
     "rozafa",
     "leadmosque",
     "molo"
    ],
    "plan": [
     2,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Rozafa Castle」",
      "url": "https://en.wikipedia.org/wiki/Rozafa_Castle",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Kalaja e Rozafës」",
      "url": "https://www.openstreetmap.org/way/319889243",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Xhamia e Plumbit」",
      "url": "https://www.openstreetmap.org/way/247885461",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Ura e Bunës」",
      "url": "https://www.openstreetmap.org/way/25219078",
      "seen": "2026-12-17"
     }
    ],
    "body": "ロザファ城と、ふもとのモスク、ブナ川の旧橋。",
    "local": {
     "text": "Kalaja e Rozafës",
     "lang": "sq",
     "roman": "Kalaja e Rozafes"
    }
   }
  ]
 },
 "todo": [
  {
   "id": "rozafa",
   "title": "ロザファ城の伝説を歩きたい！",
   "lead": "壁に閉じこめられた妻の伝説の城",
   "what": "岩の丘の上のロザファ城を歩いて、城のうえから街と川と湖を見下ろす。三人の兄弟が築く城の壁が、毎晩くずれた。老人は、嫁の1人を壁に塗り込めるよう言った。末の弟の妻ロザファは、赤ちゃんに乳をあげるための穴を残すことを条件に、壁に入った（伝説）。いちばん古い壁は、紀元前4〜3世紀のイリュリア人の町の砦。見える壁の大半はヴェネツィアの時代。13世紀の教会は、オスマンの時代にモスクに替わった。城の中の博物館に、ロザファの等身大の像がある。",
   "how": "中心から歩いて50分ほど、タクシーなら6ユーロほど。帰りのタクシーは見つけにくい。",
   "time": "冬（11月1日から5月14日）は、火曜から土曜が9時から16時、日曜が9時から14時。月曜は閉まる。見て回るのは60〜90分。",
   "money": "入場は400レク（約780円）。博物館は別に200レクと読めるが、季節で変わる。現金（レクかユーロ）を持つ。",
   "tip": "最後は急な登り。歩きやすい靴で。",
   "route": "",
   "see": [
    "rozafa",
    "leadmosque",
    "molo"
   ],
   "src": [
    {
     "name": "Wikipedia「Rozafa Castle」",
     "url": "https://en.wikipedia.org/wiki/Rozafa_Castle",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Shkodër」",
     "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    },
    {
     "name": "Nomads Travel Guide「Rozafa Castle, Shkodër」（2026年の頁。ロザファ城の時間と値段）",
     "url": "https://www.nomads-travel-guide.com/places/rozafa-fortress/",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "marubi",
   "title": "古い写真の街に出会いたい！",
   "lead": "1850年からの写真が残る博物館",
   "what": "マルビ国立写真博物館で、シュコドラの街と人を写した古い写真を見る。1856年に、イタリアから来た画家で写真家のピエトロ・マルビがスタジオを開いた。3代にわたって続いた。ガラス板のネガなど、約40万枚の写真が残る。アルバニアで最初の写真（1858年）や、第一次・第二次の世界大戦の兵士や指揮官の肖像もある。博物館は2016年5月9日に開き、2017年にヨーロッパ博物館賞の候補になった。",
   "how": "コレ・イドロメノ通り32番。",
   "time": "観光の案内サイトは、火曜から日曜の9時から17時（月曜休み）。Wikivoyage は毎日9〜14時と16〜19時で、割れている。",
   "money": "入場料は公式サイトの字では読めなかった。Wikivoyage の700レク（約1,360円）は日付が無い。",
   "tip": "",
   "route": "",
   "see": [
    "marubi",
    "idromeno"
   ],
   "src": [
    {
     "name": "Wikipedia「Marubi National Museum of Photography」",
     "url": "https://en.wikipedia.org/wiki/Marubi_National_Museum_of_Photography",
     "seen": "2026-12-17"
    },
    {
     "name": "Visit Shkodër「Marubi National Museum of Photography」",
     "url": "https://www.visitshkoder.org/marubi-national-museum-of-photography/",
     "seen": "2026-12-17"
    },
    {
     "name": "Marubi 国立写真博物館の公式サイト（2026年の頁）",
     "url": "https://marubi.gov.al/",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Shkodër」",
     "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "bike",
   "title": "自転車で湖まで走りたい！",
   "lead": "平らな街から、湖岸の村まで",
   "what": "自転車を借りて、旧橋を渡り、シュコドラ湖のほとりの村シロカまで走る。シュコドラは平らで自転車道が多く、アルバニアの「自転車の街」と言われる。2026年に、旧橋から湖岸まで、夜は明かりのつく自転車道と歩道が新しくできた。",
   "how": "貸し自転車は、半日300レク（約580円）・1日500レク（約970円）ほど。「Bike Rental by Rita」は、9時から22時、1日5ユーロ（2026年7月）。",
   "time": "湖岸のシロカまで、タクシー・自転車・バスで行ける。",
   "money": "",
   "tip": "12月は、平年の最高気温が11.3℃・最低が3.7℃。月の雨が188mmと多い。雨具を持つ。",
   "route": "",
   "see": [
    "molo",
    "shiroka"
   ],
   "src": [
    {
     "name": "Wikivoyage「Shkodër」",
     "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Shkodër」（気候の表は1991〜2020年の平年値。人口は2023年の国勢調査）",
     "url": "https://en.wikipedia.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "pastry",
   "title": "シュコドラの甘いもので一休みしたい！",
   "lead": "シェケルパレとハジマクレを、100レク前後で",
   "what": "菓子の店とカフェで、シュコドラの伝統の甘いものを味わう。シュコドラは菓子の店で知られ、甘いものを目当てに来る人もいる。ハジマクレは、北のアルバニア、とくにシュコドラの伝統の甘いものとされる。シェケルパレは、焼いたクッキーに砂糖のシロップをしみこませた菓子。家にお客さんが来たときに出す。",
   "how": "Wolt の品書き（2026年12月17日。配達の値段）に、ハジマクレがオラルディ70レク・エニシ80レク・テ・シェンギス170レク、シェケルパレがホイザ120レクで載る。",
   "time": "",
   "money": "エニシのカダイフ（くるみ入り）は100レク（約190円）、バクラヴァ（手で巻いたもの）は100レク。",
   "tip": "12月25日（金）は国の祝日。12月24日と31日は、銀行が任意で休む日。店の営業は、行って確かめる。",
   "route": "",
   "see": [
    "idromeno"
   ],
   "src": [
    {
     "name": "Wikivoyage「Shkodër」",
     "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    },
    {
     "name": "Jídlo na cestách「Haxhimakulle: Traditional Albanian Sweet From the City of Shkodër」",
     "url": "https://www.jidlonacestach.cz/en/haxhimakulle/",
     "seen": "2026-12-17"
    },
    {
     "name": "Foreign Fork「Sheqerpare」",
     "url": "https://foreignfork.com/sheqerpare/",
     "seen": "2026-12-17"
    },
    {
     "name": "Pastiçeri Oraldi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
     "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-oraldi",
     "seen": "2026-12-17"
    },
    {
     "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
     "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
     "seen": "2026-12-17"
    },
    {
     "name": "Te Xhengis の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
     "url": "https://wolt.com/en/alb/shkoder/restaurant/te-xhengis",
     "seen": "2026-12-17"
    },
    {
     "name": "Hojza の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
     "url": "https://wolt.com/en/alb/shkoder/restaurant/hojza",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Public holidays in Albania」",
     "url": "https://en.wikipedia.org/wiki/Public_holidays_in_Albania",
     "seen": "2026-12-17"
    }
   ],
   "eat": [
    "sheqerpare",
    "haxhimakulle",
    "trilece",
    "baklava",
    "kadaif"
   ]
  },
  {
   "id": "faiths",
   "title": "モスクと教会を歩き比べたい！",
   "lead": "ひとつの街に、3つの信仰の建物",
   "what": "カトリックの大聖堂と、2つのモスクを、歩いて回る。シュコドラは、アルバニアのカトリックの中心とされる。モスクと教会が、街の建築をつくっている。カトリックの大聖堂は、1967年にスポーツの宮殿に替えられ、1990年にまた開いた。ロザファ城のふもとのリードモスクは、1773年の建物。",
   "how": "エブ・ベケル・モスクは中心の歩行者の通りのそば。リードモスクはロザファ城の下。",
   "time": "",
   "money": "",
   "tip": "リードモスクは、2023年6月の時点で閉まっていた（Wikivoyage）。",
   "route": "",
   "see": [
    "cathedral",
    "ebubeker",
    "leadmosque"
   ],
   "src": [
    {
     "name": "Wikivoyage「Shkodër」",
     "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia（日本語）「シュコドラ」",
     "url": "https://ja.wikipedia.org/wiki/%E3%82%B7%E3%83%A5%E3%82%B3%E3%83%89%E3%83%A9",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Shkodër」（気候の表は1991〜2020年の平年値。人口は2023年の国勢調査）",
     "url": "https://en.wikipedia.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Shkodër Cathedral」",
     "url": "https://en.wikipedia.org/wiki/Shkod%C3%ABr_Cathedral",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "mes",
   "title": "石の古い橋と廃墟の城へ日帰りしたい！",
   "lead": "メシ橋とドリシュト城",
   "what": "シュコドラの北東の、石の橋と廃墟の城を見に行く。メシ橋は1770年ごろに造られた、長さ108m・13のアーチの橋。ドリシュト城は、ローマの町の跡で、10世紀から13・14世紀、15世紀と手が入った廃墟。",
   "how": "メシ橋へは、シュコドラからミニバスが7時から16時まで毎時間ほど出る。席が埋まると出る。ドリシュトはメシ橋の先の約14km。",
   "time": "",
   "money": "",
   "tip": "ドリシュトでは、村のモスクで案内人（有料）が見つかる。",
   "route": "",
   "see": [
    "mes",
    "drisht"
   ],
   "src": [
    {
     "name": "Wikipedia「Mesi Bridge」",
     "url": "https://en.wikipedia.org/wiki/Mesi_Bridge",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Drisht Castle」",
     "url": "https://en.wikipedia.org/wiki/Drisht_Castle",
     "seen": "2026-12-17"
    },
    {
     "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
     "url": "https://www.visitshkoder.org/",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Shkodër」",
     "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    }
   ]
  },
  {
   "id": "carp",
   "title": "湖の村でコイ料理を食べたい！",
   "lead": "タヴェ・クラピは、4〜6時間かけて作る",
   "what": "シュコドラ湖のほとりの村で、コイの料理を食べる。シュコドラ湖の魚に、コイがいる。シロカ村の名物がコイ。ゾガイ村の店「テ・ナイリ」は、コイのタヴェ・クラピで知られる。作るのに4〜6時間かかり、前の日に頼むほうがいい（2023年5月の記述）。",
   "how": "シロカ・ゾガイ行きのバスは、100レク（約190円。2026年7月）。",
   "time": "",
   "money": "近くのザス村の農園レストランの Wolt の品書きに、タヴェ・クラピが1,200レク（約2,320円）で載る（2026年12月17日。配達の値段）。",
   "tip": "前の日に店へ連絡して、12月も開いているかと、タヴェ・クラピを頼めるかを聞いておく。Wikivoyage の書き込みは2023年5月。",
   "route": "",
   "see": [
    "shiroka"
   ],
   "src": [
    {
     "name": "Wikivoyage「Shkodër」",
     "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Lake Skadar」",
     "url": "https://en.wikipedia.org/wiki/Lake_Skadar",
     "seen": "2026-12-17"
    },
    {
     "name": "Agroturizëm Faqedol の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
     "url": "https://wolt.com/en/alb/shkoder/restaurant/agroturizem-faqedol",
     "seen": "2026-12-17"
    }
   ],
   "eat": [
    "tave-krapi"
   ]
  },
  {
   "id": "lezhe",
   "title": "スカンデルベグの町へ日帰りしたい！",
   "lead": "丘の上のレジャ城とスカンデルベグの廟",
   "what": "レジャへバスで行って、丘の上の城と、スカンデルベグの記念の廟を見る。レジャは、シュコドラの南の歴史の町。アルバニアの英雄スカンデルベグの廟がある。城は標高322mの丘の上に立つ。",
   "how": "シュコドラからレジャ行きのバスが、6時から16時まで毎時間。300レク（約580円）で約1時間。",
   "time": "",
   "money": "",
   "tip": "レジャの城の時間（10時から16時）と100レクは、日付の無い書き込み。確かめて行く。",
   "route": "",
   "see": [
    "lezhe"
   ],
   "src": [
    {
     "name": "Wikivoyage「Shkodër」",
     "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    },
    {
     "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
     "url": "https://www.visitshkoder.org/",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Lezhë」",
     "url": "https://en.wikivoyage.org/wiki/Lezh%C3%AB",
     "seen": "2026-12-17"
    }
   ]
  }
 ],
 "see": {
  "items": [
   {
    "id": "rozafa",
    "name": "ロザファ城",
    "local": {
     "text": "Kalaja e Rozafës",
     "lang": "sq",
     "roman": "Kalaja e Rozafes"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/albania/shkoder/photos/castillo-de-rozafa-shkodra-alban-bdde305e-960.webp",
     "small": "/guide/albania/shkoder/photos/castillo-de-rozafa-shkodra-alban-bdde305e-500.webp",
     "w": 960,
     "h": 234,
     "alt": "岩の丘の上に城壁が続く、ロザファ城",
     "kind": "photo",
     "credit": {
      "by": "Diego Delso (1974–)",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Castillo_de_Rozafa,_Shkodra,_Albania,_2014-04-18,_DD_01.JPG"
     }
    },
    "body": "シュコドラの南西、海抜130mの岩の丘に立つ城。ブナ川とドリン川に囲まれる。いちばん古い壁は、紀元前4〜3世紀のイリュリア人の町スコドラの砦。見える壁の大半はヴェネツィアの時代のもの。城の中には13世紀のカトリック教会の跡があり、オスマンの時代にモスクに替えられた。博物館があり、ロザファの等身大の像が立つ。",
    "facts": [
     {
      "label": "行きかた",
      "text": "中心から歩いて50分ほど、タクシーなら6ユーロほど。帰りのタクシーは見つけにくい"
     },
     {
      "label": "値段",
      "text": "入場は400レク（約780円）。博物館は別に200レク（約390円）と読めるが、季節で変わる"
     },
     {
      "label": "冬の時間",
      "text": "11月1日から5月14日は、火曜から土曜が9時から16時、日曜が9時から14時。月曜は閉まる"
     },
     {
      "label": "ひとこと",
      "text": "見て回るのは60〜90分。上の最も高い所からの見晴らしがいい"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Rozafa+Castle+Shkod%C3%ABr",
    "todo": [
     "rozafa"
    ],
    "src": [
     {
      "name": "Wikipedia「Rozafa Castle」",
      "url": "https://en.wikipedia.org/wiki/Rozafa_Castle",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Nomads Travel Guide「Rozafa Castle, Shkodër」（2026年の頁。ロザファ城の時間と値段）",
      "url": "https://www.nomads-travel-guide.com/places/rozafa-fortress/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Castillo_de_Rozafa,_Shkodra,_Albania,_2014-04-18,_DD_01.JPG",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.04653,
     "lon": 19.493911
    },
    "area": "rozafa"
   },
   {
    "id": "marubi",
    "name": "マルビ国立写真博物館",
    "local": {
     "text": "Muzeu Kombëtar i Fotografisë Marubi",
     "lang": "sq",
     "roman": "Muzeu Kombetar i Fotografise Marubi"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/albania/shkoder/photos/marubi-museum-photography-in-shk-d2382160-960.webp",
     "small": "/guide/albania/shkoder/photos/marubi-museum-photography-in-shk-d2382160-500.webp",
     "w": 960,
     "h": 1280,
     "alt": "写真博物館のあるコレ・イドロメノ通りの建物",
     "kind": "photo",
     "credit": {
      "by": "Artemiss.B",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Marubi_Museum_Photography_in_Shkod%C3%ABr_Albania.jpg"
     }
    },
    "body": "1856年にイタリアから来た画家で写真家のピエトロ・マルビが開いた写真スタジオの記録を収める博物館。3代にわたってスタジオが続いた。ガラス板のネガなど、1850年から現在までの約40万枚の写真が残る。アルバニアで最初の写真（1858年）もある。博物館は2016年5月9日に開いた。",
    "facts": [
     {
      "label": "場所",
      "text": "コレ・イドロメノ通り32番"
     },
     {
      "label": "時間",
      "text": "観光の案内サイトは、火曜から日曜の9時から17時（月曜休み）。Wikivoyage は毎日9〜14時と16〜19時で、日付が無い"
     },
     {
      "label": "問い合わせ",
      "text": "電話 +355 22 400 500・メール info@marubi.gov.al（公式サイト）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Marubi+National+Museum+of+Photography+Shkod%C3%ABr",
    "todo": [
     "marubi"
    ],
    "src": [
     {
      "name": "Wikipedia「Marubi National Museum of Photography」",
      "url": "https://en.wikipedia.org/wiki/Marubi_National_Museum_of_Photography",
      "seen": "2026-12-17"
     },
     {
      "name": "Visit Shkodër「Marubi National Museum of Photography」",
      "url": "https://www.visitshkoder.org/marubi-national-museum-of-photography/",
      "seen": "2026-12-17"
     },
     {
      "name": "Marubi 国立写真博物館の公式サイト（2026年の頁）",
      "url": "https://marubi.gov.al/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Marubi_Museum_Photography_in_Shkod%C3%ABr_Albania.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.068581,
     "lon": 19.515571
    },
    "line": "中心から直線で約3km",
    "area": "idromeno"
   },
   {
    "id": "idromeno",
    "name": "コレ・イドロメノ通り",
    "local": {
     "text": "Rruga Kolë Idromeno",
     "lang": "sq",
     "roman": "Rruga Kole Idromeno"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/albania/shkoder/photos/kole-idromeno-st-shkodra-121c3bda-960.webp",
     "small": "/guide/albania/shkoder/photos/kole-idromeno-st-shkodra-121c3bda-500.webp",
     "w": 960,
     "h": 720,
     "alt": "カフェが並ぶ、コレ・イドロメノ通り",
     "kind": "photo",
     "credit": {
      "by": "Arianit",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Kol%C3%AB_Idromeno_St._Shkodra.jpg"
     }
    },
    "body": "中心を通る歩行者の通り。カフェが並び、夕方は散歩の人でにぎわう。通りの名は、シュコドラ生まれの画家で建築家のコレ・イドロメノ（1860〜1939年）から。市内の約50の建物の設計をしたと伝わる。",
    "facts": [
     {
      "label": "ひとこと",
      "text": "道の名前は新しく付け替えられていて、古い名前のままの地図が多い。看板を見て確かめる"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Rruga+Kol%C3%AB+Idromeno+Shkod%C3%ABr",
    "todo": [
     "pastry"
    ],
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Kolë Idromeno」",
      "url": "https://en.wikipedia.org/wiki/Kol%C3%AB_Idromeno",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Kol%C3%AB_Idromeno_St._Shkodra.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.067494,
     "lon": 19.514127
    },
    "line": "中心から直線で約2.9km",
    "area": "idromeno"
   },
   {
    "id": "cathedral",
    "name": "シュコドラ大聖堂（聖ステファノ）",
    "local": {
     "text": "Katedralja e Shkodrës",
     "lang": "sq",
     "roman": "Katedralja e Shkodres"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/albania/shkoder/photos/shkoder-catholic-cathedral-6e6cea71-960.webp",
     "small": "/guide/albania/shkoder/photos/shkoder-catholic-cathedral-6e6cea71-500.webp",
     "w": 960,
     "h": 720,
     "alt": "高い塔のある、シュコドラの大聖堂",
     "kind": "photo",
     "credit": {
      "by": "Arianit",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Shkoder_Catholic_Cathedral.jpg"
     }
    },
    "body": "シュコドラの最初の守護聖人、聖ステファノの名を持つカトリックの大聖堂。1858年4月7日に建て始め、1867年に最初の段が終わった。長さ74m・幅50m・高さ23.5m。当時はバルカンでも指折りの大きさの聖堂だった。1967年にスポーツの宮殿に替えられ、塔は壊されたが、1990年にまた開いた。1993年に教皇ヨハネ・パウロ2世が訪れた。天井の絵は、1909年にコレ・イドロメノが描いた。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shkod%C3%ABr+Cathedral",
    "todo": [
     "faiths"
    ],
    "src": [
     {
      "name": "Wikipedia「Shkodër Cathedral」",
      "url": "https://en.wikipedia.org/wiki/Shkod%C3%ABr_Cathedral",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Shkoder_Catholic_Cathedral.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.06542,
     "lon": 19.51992
    },
    "line": "中心から直線で約3km",
    "area": "idromeno"
   },
   {
    "id": "leadmosque",
    "name": "リードモスク（鉛のモスク）",
    "local": {
     "text": "Xhamia e Plumbit",
     "lang": "sq",
     "roman": "Xhamia e Plumbit"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/albania/shkoder/photos/2025-06-11-xhamia-e-plumbit-shko-6ccd4145-960.webp",
     "small": "/guide/albania/shkoder/photos/2025-06-11-xhamia-e-plumbit-shko-6ccd4145-500.webp",
     "w": 960,
     "h": 643,
     "alt": "ロザファ城のふもとの、リードモスク",
     "kind": "photo",
     "credit": {
      "by": "SimchaAzad",
      "lic": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:2025-06-11_Xhamia_e_Plumbit_Shkoder_DSC_2858.jpg"
     }
    },
    "body": "ロザファ城のふもとにある、1773年に建てられたモスク。",
    "facts": [
     {
      "label": "中に入れるか",
      "text": "Wikivoyage は2023年6月の時点で閉まっていたと書く。いまのことは確かめられていない"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lead+Mosque+Shkod%C3%ABr",
    "todo": [
     "faiths",
     "rozafa"
    ],
    "src": [
     {
      "name": "Wikipedia（日本語）「シュコドラ」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B7%E3%83%A5%E3%82%B3%E3%83%89%E3%83%A9",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:2025-06-11_Xhamia_e_Plumbit_Shkoder_DSC_2858.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.046481,
     "lon": 19.499435
    },
    "area": "rozafa"
   },
   {
    "id": "ebubeker",
    "name": "エブ・ベケル・モスク",
    "local": {
     "text": "Xhamia Ebu Beker",
     "lang": "sq",
     "roman": "Xhamia Ebu Beker"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/albania/shkoder/photos/ebu-beker-mosque-shkoder-albania-8ad145f4-960.webp",
     "small": "/guide/albania/shkoder/photos/ebu-beker-mosque-shkoder-albania-8ad145f4-500.webp",
     "w": 960,
     "h": 720,
     "alt": "細い尖塔が立つ、エブ・ベケル・モスク",
     "kind": "photo",
     "credit": {
      "by": "Ravi Dwivedi",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Ebu_Beker_Mosque,_Shkod%C3%ABr,_Albania.jpg"
     }
    },
    "body": "Wikivoyage が、シュコドラの宗教の建物として挙げるモスクのひとつ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ebu+Beker+Mosque+Shkod%C3%ABr",
    "todo": [
     "faiths"
    ],
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Ebu_Beker_Mosque,_Shkod%C3%ABr,_Albania.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.067742,
     "lon": 19.514022
    },
    "line": "中心から直線で約2.9km",
    "area": "idromeno"
   },
   {
    "id": "molo",
    "name": "ブナ川の旧橋とモロの遊歩道",
    "local": {
     "text": "Ura e Bunës",
     "lang": "sq",
     "roman": "Ura e Bunes"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/albania/shkoder/photos/buna-bridge-in-shkoder-albania-1cf993fb-960.webp",
     "small": "/guide/albania/shkoder/photos/buna-bridge-in-shkoder-albania-1cf993fb-500.webp",
     "w": 960,
     "h": 720,
     "alt": "ブナ川にかかる旧橋",
     "kind": "photo",
     "credit": {
      "by": "Leeturtle",
      "lic": "CC BY 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Buna_bridge_in_Shkod%C3%ABr,_Albania.jpg"
     }
    },
    "body": "ブナ川にかかる旧橋のそばの、川ぞいの散歩道（モロ）。整備し直されている。2026年には、この旧橋を通って湖岸のシロカへ行く、夜は明かりのつく自転車道と歩道ができた。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ura+e+Bun%C3%ABs+Shkod%C3%ABr",
    "todo": [
     "bike",
     "rozafa"
    ],
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Buna_bridge_in_Shkod%C3%ABr,_Albania.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.05084,
     "lon": 19.491216
    },
    "area": "rozafa"
   },
   {
    "id": "histmuseum",
    "name": "シュコドラ歴史博物館",
    "local": {
     "text": "Muzeu Historik i Shkodrës",
     "lang": "sq",
     "roman": "Muzeu Historik i Shkodres"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/albania/shkoder/photos/historical-museum-of-shkoder-1b88b21b-960.webp",
     "small": "/guide/albania/shkoder/photos/historical-museum-of-shkoder-1b88b21b-500.webp",
     "w": 960,
     "h": 960,
     "alt": "シュコドラ歴史博物館の建物",
     "kind": "photo",
     "credit": {
      "by": "Edukatori",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Historical_Museum_of_Shkod%C3%ABr.jpg"
     }
    },
    "body": "シュコドラの歴史を展示する博物館。Wikivoyage の「見どころ」の最初の博物館。",
    "facts": [
     {
      "label": "場所",
      "text": "オソ・クカ通り12番"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Muzeu+Historik+Shkod%C3%ABr",
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Historical_Museum_of_Shkod%C3%ABr.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.069291,
     "lon": 19.509253
    },
    "line": "中心から直線で約2.8km",
    "area": "idromeno"
   },
   {
    "id": "kulla",
    "name": "イギリス人の時計塔",
    "local": {
     "text": "Kulla e Inglizit",
     "lang": "sq",
     "roman": "Kulla e Inglizit"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/albania/shkoder/photos/kullaeinglizit-7ecda0f3-960.webp",
     "small": "/guide/albania/shkoder/photos/kullaeinglizit-7ecda0f3-500.webp",
     "w": 960,
     "h": 1280,
     "alt": "石積みの、イギリス人の時計塔",
     "kind": "photo",
     "credit": {
      "by": "Antonela.Marku",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Kullaeinglizit.jpg"
     }
    },
    "body": "Visit Shkodër の文化の一覧に、歴史の建物として載る塔（「イギリス人の時計塔」）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kulla+e+Inglizit+Shkod%C3%ABr",
    "src": [
     {
      "name": "Visit Shkodër の「Culture」の一覧",
      "url": "https://www.visitshkoder.org/category/culture/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Kullaeinglizit.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.068066,
     "lon": 19.513008
    },
    "line": "中心から直線で約2.9km",
    "area": "idromeno"
   },
   {
    "id": "shiroka",
    "name": "シュコドラ湖とシロカ（コイの村）",
    "local": {
     "text": "Liqeni i Shkodrës / Shirokë",
     "lang": "sq",
     "roman": "Liqeni i Shkodres / Shirokë"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/albania/shkoder/photos/shiroke-albania-liqeni-i-shkodre-7f18490a-960.webp",
     "small": "/guide/albania/shkoder/photos/shiroke-albania-liqeni-i-shkodre-7f18490a-500.webp",
     "w": 960,
     "h": 636,
     "alt": "山を背に広がる、シュコドラ湖の湖面",
     "kind": "photo",
     "credit": {
      "by": "Pasztilla aka Attila Terbócs",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Shirok%C3%AB,_Albania_%E2%80%93_Liqeni_i_Shkodr%C3%ABs_2016_01.jpg"
     }
    },
    "body": "シュコドラの西、湖のほとりの漁村。シュコドラ湖（スカダル湖）は、南ヨーロッパでいちばん大きく、バルカン半島でも最大の湖。広さは季節で370〜530km²に変わり、約35%がアルバニア、約65%がモンテネグロにある。野鳥は約270種で、ヨーロッパに残るペリカンもいる。シロカはコイ料理で知られる。",
    "facts": [
     {
      "label": "行きかた",
      "text": "タクシー・自転車・バス。ロザファ・ホテルから出るバスが100レク（約190円。2026年7月）。平日の便は7時30分・12時・16時（Wikivoyage）、観光の案内サイトは7時30分・12時・14時30分で割れる"
     },
     {
      "label": "自転車で",
      "text": "旧橋を渡り、新しくできた夜に明かりのつく自転車道と歩道で行ける（2026年）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shirok%C3%AB",
    "todo": [
     "bike",
     "carp"
    ],
    "src": [
     {
      "name": "Wikipedia「Lake Skadar」",
      "url": "https://en.wikipedia.org/wiki/Lake_Skadar",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
      "url": "https://www.visitshkoder.org/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Shirok%C3%AB,_Albania_%E2%80%93_Liqeni_i_Shkodr%C3%ABs_2016_01.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.059002,
     "lon": 19.457538
    },
    "line": "中心から直線で約3.3km"
   },
   {
    "id": "mes",
    "name": "メシ橋",
    "local": {
     "text": "Ura e Mesit",
     "lang": "sq",
     "roman": "Ura e Mesit"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/albania/shkoder/photos/mesi-bridge-ura-e-mesit-896a0579-960.webp",
     "small": "/guide/albania/shkoder/photos/mesi-bridge-ura-e-mesit-896a0579-500.webp",
     "w": 960,
     "h": 640,
     "alt": "13のアーチが続く、メシ橋",
     "kind": "photo",
     "credit": {
      "by": "Pudelek",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Mesi_Bridge_(Ura_e_Mesit).jpg"
     }
    },
    "body": "シュコドラの北東約5kmのメシ村の、キル川にかかる石の橋。1770年ごろ、地元のオスマンの総督カラ・マフムード・ブシャティが造った（1768年に始まり、1770年に延ばした）。長さ108m・幅3.4m・高さ12.5mで、13のアーチを持つ。シュコドラとドリシュトをつなぎ、キル川の谷を通ってプリシュティナへ向かう道の一部だった。",
    "facts": [
     {
      "label": "行きかた",
      "text": "シュコドラからメシ行きのミニバスが、7時から16時まで毎時間ほど出る。席が埋まるまで待ち、運転手に払う"
     },
     {
      "label": "ひとこと",
      "text": "洪水で右側のアーチが削られ、ひびが入っている"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ura+e+Mesit",
    "todo": [
     "mes"
    ],
    "src": [
     {
      "name": "Wikipedia「Mesi Bridge」",
      "url": "https://en.wikipedia.org/wiki/Mesi_Bridge",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
      "url": "https://www.visitshkoder.org/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Mesi_Bridge_(Ura_e_Mesit).jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.114486,
     "lon": 19.575149
    },
    "line": "中心から直線で約10km"
   },
   {
    "id": "drisht",
    "name": "ドリシュト城",
    "local": {
     "text": "Kalaja e Drishtit",
     "lang": "sq",
     "roman": "Kalaja e Drishtit"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/albania/shkoder/photos/kalaja-e-drishtit-2e85e998-960.webp",
     "small": "/guide/albania/shkoder/photos/kalaja-e-drishtit-2e85e998-500.webp",
     "w": 960,
     "h": 1206,
     "alt": "丘の上に石壁が残る、ドリシュト城",
     "kind": "photo",
     "credit": {
      "by": "Albinfo",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Kalaja_e_Drishtit.jpg"
     }
    },
    "body": "ドリシュト村の上の丘に残る廃墟の城。ローマの町ドリヴァストゥムの跡で、10世紀の終わりには司教の座だった。1396年からヴェネツィア、1476年にオスマンの領地になった。城壁の中に11軒の家の跡があり、近くに教会の跡がある。",
    "facts": [
     {
      "label": "行きかた",
      "text": "シュコドラの約14km北東で、メシ橋の先。村のモスクで、案内人（有料）が見つかる"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kalaja+e+Drishtit",
    "todo": [
     "mes"
    ],
    "src": [
     {
      "name": "Wikipedia「Drisht Castle」",
      "url": "https://en.wikipedia.org/wiki/Drisht_Castle",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Kalaja_e_Drishtit.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 42.126722,
     "lon": 19.612136
    },
    "line": "中心から直線で約13km"
   },
   {
    "id": "lezhe",
    "name": "レジャ（スカンデルベグの町）",
    "local": {
     "text": "Lezhë",
     "lang": "sq",
     "roman": "Lezhe"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/albania/shkoder/photos/lezha-castle-01-6cd078c8-960.webp",
     "small": "/guide/albania/shkoder/photos/lezha-castle-01-6cd078c8-500.webp",
     "w": 960,
     "h": 720,
     "alt": "丘の上に城壁が見える、レジャの町",
     "kind": "photo",
     "credit": {
      "by": "Arianit Dobroshi",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Lezha_Castle_01.jpg"
     }
    },
    "body": "シュコドラの約47km南にある歴史の町。アルバニアの英雄スカンデルベグの記念の廟があり、標高322mの丘の上に城（レジャ城）が立つ。",
    "facts": [
     {
      "label": "行きかた",
      "text": "シュコドラからレジャ行きのバスが、6時から16時まで毎時間。300レク（約580円）。約1時間"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kalaja+e+Lezh%C3%ABs",
    "todo": [
     "lezhe"
    ],
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
      "url": "https://www.visitshkoder.org/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Lezhë」",
      "url": "https://en.wikivoyage.org/wiki/Lezh%C3%AB",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Lezha_Castle_01.jpg",
      "seen": "2026-12-18"
     }
    ],
    "geo": {
     "lat": 41.783692,
     "lon": 19.649916
    },
    "line": "中心から直線で約32km"
   }
  ],
  "far": [
   {
    "id": "marubi",
    "name": "マルビ国立写真博物館",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Marubi+National+Museum+of+Photography+Shkod%C3%ABr",
    "km": 3.0
   },
   {
    "id": "idromeno",
    "name": "コレ・イドロメノ通り",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Rruga+Kol%C3%AB+Idromeno+Shkod%C3%ABr",
    "km": 2.9
   },
   {
    "id": "cathedral",
    "name": "シュコドラ大聖堂",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Shkod%C3%ABr+Cathedral",
    "km": 3.0
   },
   {
    "id": "ebubeker",
    "name": "エブ・ベケル・モスク",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Ebu+Beker+Mosque+Shkod%C3%ABr",
    "km": 2.9
   },
   {
    "id": "histmuseum",
    "name": "シュコドラ歴史博物館",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Muzeu+Historik+Shkod%C3%ABr",
    "km": 2.8
   },
   {
    "id": "kulla",
    "name": "イギリス人の時計塔",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kulla+e+Inglizit+Shkod%C3%ABr",
    "km": 2.9
   },
   {
    "id": "shiroka",
    "name": "シュコドラ湖とシロカ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Shirok%C3%AB",
    "km": 3.3
   },
   {
    "id": "mes",
    "name": "メシ橋",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Ura+e+Mesit",
    "km": 10
   },
   {
    "id": "drisht",
    "name": "ドリシュト城",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kalaja+e+Drishtit",
    "km": 13
   },
   {
    "id": "lezhe",
    "name": "レジャ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kalaja+e+Lezh%C3%ABs",
    "km": 32
   }
  ],
  "map": {
   "mid": "1PaLJTtMVO-_tst1TrSQTBULd1QES1wI",
   "title": "シュコドラ｜見たいもの",
   "ll": "42.0487,19.4953",
   "z": 15,
   "pins": 13
  }
 },
 "eat": {
  "kinds": [
   {
    "id": "local",
    "label": "アルバニアの料理"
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
    "id": "tave-kosi",
    "name": "タヴェ・コシ（羊肉と米のヨーグルト焼き）",
    "local": {
     "text": "Tavë kosi",
     "lang": "sq",
     "roman": "Tavë kosi"
    },
    "body": "アルバニアの国民料理とされる。焼いた羊肉と米に、味つけしたヨーグルトのソースをかける。クジンの品書きには、鶏のもも肉のタヴェ・コシが650レク（約1,260円）で載る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tav%C3%AB+kosi+Shkod%C3%ABr",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Kuzin の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/kuzin1",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "ferges",
    "name": "フェルゲセ（ピーマンとチーズの煮込み）",
    "local": {
     "text": "Fërgesë",
     "lang": "sq",
     "roman": "Fërgesë"
    },
    "body": "ピーマン・トマト・玉ねぎと、ジゲル（フレッシュチーズ）を煮た濃いソース。レバーや牛肉が入ることもある。ティラナと中央アルバニアの名物。フィシの品書きは340レク（約660円）、クジンの品書きは400レク（約780円）。",
    "facts": [
     {
      "label": "どこで",
      "text": "フィシ（伝統料理のレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=F%C3%ABrges%C3%AB+Shkod%C3%ABr",
    "places": [
     "fisi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Fisi Restaurant の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/fisi01",
      "seen": "2026-12-17"
     },
     {
      "name": "Kuzin の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/kuzin1",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "qofte",
    "name": "クヨフテ（ミートボール）",
    "local": {
     "text": "Qofte",
     "lang": "sq",
     "roman": "Qofte"
    },
    "body": "ひき肉とハーブを揚げたミートボール。トマトソースで野菜や豆と煮ることもある。テ・ランディの品書きは100レク（約190円）、テ・ギュシの「家のクヨフテ」は110レク。",
    "facts": [
     {
      "label": "どこで",
      "text": "テ・ランディ（朝食と家庭料理の店）"
     },
     {
      "label": "豚肉",
      "text": "肉の種類は確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Qofte+Shkod%C3%ABr",
    "places": [
     "telandi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Landi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-landi",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Gysi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-gysi",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "qebapa",
    "name": "ケバパ（小さな焼きソーセージ）",
    "local": {
     "text": "Qebapa",
     "lang": "sq",
     "roman": "Qebapa"
    },
    "body": "羊と牛のひき肉の、皮なしの小さな焼きソーセージ。玉ねぎ・サワークリーム・パンを添える。テ・ランディの品書きは50レク（約100円）、テ・ギュシは45レク。",
    "facts": [
     {
      "label": "どこで",
      "text": "テ・ランディ（朝食と家庭料理の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Qebapa+Shkod%C3%ABr",
    "places": [
     "telandi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Landi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-landi",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Gysi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-gysi",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "byrek",
    "name": "ブレク（層のパイ）",
    "local": {
     "text": "Byrek",
     "lang": "sq",
     "roman": "Byrek"
    },
    "body": "薄い生地を重ねた塩味のパイ。肉・ほうれん草・チーズ・じゃがいもなど。エラの品書きは、チーズ（コス）60レク・肉70レク・ほうれん草70レク（約120〜140円）。",
    "facts": [
     {
      "label": "豚肉",
      "text": "肉のパイの肉の種類は確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Byrek+Shkod%C3%ABr",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Furre Buke & Pasticeri ERA の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/furre-buke-pasticeri-era",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "tave-krapi",
    "name": "タヴェ・クラピ（コイの料理）",
    "local": {
     "text": "Tavë krapi",
     "lang": "sq",
     "roman": "Tavë krapi"
    },
    "body": "シュコドラ湖のコイの料理。シロカ村の名物で、ゾガイ村の店では作るのに4〜6時間かかる。ザス村の農園レストランの品書きでは1,200レク（約2,320円）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tav%C3%AB+krapi+Shkod%C3%ABr",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Agroturizëm Faqedol の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/agroturizem-faqedol",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "pace",
    "name": "パチェ（頭肉の煮込み）",
    "local": {
     "text": "Paçe",
     "lang": "sq",
     "roman": "Paçe"
    },
    "body": "羊・豚・牛の頭の肉を、にんにく・玉ねぎ・こしょう・酢で煮込んだスープ。テ・ランディの品書きに「頭の肉の煮込み」が280レク（約540円）、テ・ギュシに「パチェ」が280レク。",
    "facts": [
     {
      "label": "どこで",
      "text": "テ・ランディ（朝食と家庭料理の店）"
     },
     {
      "label": "豚肉",
      "text": "羊・豚・牛のどれかを使うとされる。店の肉は確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pa%C3%A7e+Shkod%C3%ABr",
    "places": [
     "telandi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Landi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-landi",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Gysi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-gysi",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "fli",
    "name": "フリ（層のパイ）",
    "local": {
     "text": "Flia",
     "lang": "sq",
     "roman": "Flia"
    },
    "body": "薄い生地を重ねて焼く、お祝いの席のパイ。熱いうちに、酢漬けの野菜・はちみつ・ヨーグルト・ジャムと食べる。フィシの品書きは550レク（約1,070円）。",
    "facts": [
     {
      "label": "どこで",
      "text": "フィシ（伝統料理のレストラン）"
     },
     {
      "label": "豚肉",
      "text": "中身は確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Flia+Shkod%C3%ABr",
    "places": [
     "fisi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Fisi Restaurant の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/fisi01",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "fasule",
    "name": "ファスレ（白いんげん豆の煮込み）",
    "local": {
     "text": "Fasulle",
     "lang": "sq",
     "roman": "Fasulle"
    },
    "body": "大きな白いんげん豆を、トマト・玉ねぎ・ミント・オレガノ・ローリエと土鍋で焼いた料理。テ・ランディの品書きに「豆」が190レク（約370円）。",
    "facts": [
     {
      "label": "どこで",
      "text": "テ・ランディ（朝食と家庭料理の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Fasulle+Shkod%C3%ABr",
    "places": [
     "telandi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Landi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-landi",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "gullash",
    "name": "グラシュ（パプリカの肉の煮込み）",
    "local": {
     "text": "Gullash",
     "lang": "sq",
     "roman": "Gullash"
    },
    "body": "パプリカで味をつけた肉の煮込み。山のあたりでよく食べる。フィシの品書きは600レク（約1,160円）。",
    "facts": [
     {
      "label": "どこで",
      "text": "フィシ（伝統料理のレストラン）"
     },
     {
      "label": "豚肉",
      "text": "肉の種類は確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gullash+Shkod%C3%ABr",
    "places": [
     "fisi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Fisi Restaurant の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/fisi01",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "japrak",
    "name": "ヤプラク（ぶどうの葉の詰めもの）",
    "local": {
     "text": "Japrak",
     "lang": "sq",
     "roman": "Japrak"
    },
    "body": "ぶどうの葉で、米・牛のひき肉・玉ねぎを包んだ冷たい料理。パンとタラトルを添える。テ・ナナの品書きに「ヤプラク」が650レク（約1,260円）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Japrak+Shkod%C3%ABr",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "taratoll",
    "name": "タラトル（ヨーグルトときゅうり）",
    "local": {
     "text": "Tarator",
     "lang": "sq",
     "roman": "Tarator"
    },
    "body": "ヨーグルト・きゅうり・にんにく・オリーブ油・塩の、冷たい付け合わせ。テ・ランディの品書きに「卵ときゅうりのタラトル」が170レク（約330円）。",
    "facts": [
     {
      "label": "どこで",
      "text": "テ・ランディ（朝食と家庭料理の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tarator+Shkod%C3%ABr",
    "places": [
     "telandi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Landi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-landi",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "lakra",
    "name": "ラクラ・トゥルシ（キャベツの酢漬け）",
    "local": {
     "text": "Lakra turshi",
     "lang": "sq",
     "roman": "Lakra turshi"
    },
    "body": "シュコドラの名物として Wikivoyage が挙げる、キャベツの酢漬け。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lakra+turshi+Shkod%C3%ABr",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "sheqerpare",
    "name": "シェケルパレ（シロップ漬けのクッキー）",
    "local": {
     "text": "Sheqerpare",
     "lang": "sq",
     "roman": "Sheqerpare"
    },
    "body": "焼いたクッキーに、砂糖と水のシロップをしみこませた菓子。トルコから来て、アルバニアの伝統の菓子になったと言われる。家にお客さんが来ると出す。ホイザの品書きは120レク（約230円）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sheqerpare+Shkod%C3%ABr",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Foreign Fork「Sheqerpare」",
      "url": "https://foreignfork.com/sheqerpare/",
      "seen": "2026-12-17"
     },
     {
      "name": "Hojza の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/hojza",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "haxhimakulle",
    "name": "ハジマクレ（シュコドラの伝統の菓子）",
    "local": {
     "text": "Haxhimakulle",
     "lang": "sq",
     "roman": "Haxhimakulle"
    },
    "body": "北のアルバニア、とくにシュコドラの伝統の菓子とされる。オラルディの品書きは70レク（約140円）、エニシは80レク、テ・シェンギスは170レク。",
    "facts": [
     {
      "label": "どこで",
      "text": "オラルディ（菓子の店）・エニシ（伝統の菓子の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Haxhimakulle+Shkod%C3%ABr",
    "places": [
     "oraldi",
     "enisi"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Jídlo na cestách「Haxhimakulle: Traditional Albanian Sweet From the City of Shkodër」",
      "url": "https://www.jidlonacestach.cz/en/haxhimakulle/",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Oraldi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-oraldi",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Xhengis の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-xhengis",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "trilece",
    "name": "トリレチェ（3種のミルクのケーキ）",
    "local": {
     "text": "Trileçe",
     "lang": "sq",
     "roman": "Trileçe"
    },
    "body": "3種のミルクをしみこませたスポンジケーキ。メキシコのトレス・レチェから来た。オラルディの品書きに180レクと720レク、エニシは100レク、フィシは280レク、エラは140レク。",
    "facts": [
     {
      "label": "どこで",
      "text": "オラルディ（菓子の店）・エニシ（伝統の菓子の店）・フィシ（伝統料理のレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Trile%C3%A7e+Shkod%C3%ABr",
    "places": [
     "oraldi",
     "enisi",
     "fisi"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Oraldi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-oraldi",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
      "seen": "2026-12-17"
     },
     {
      "name": "Fisi Restaurant の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/fisi01",
      "seen": "2026-12-17"
     },
     {
      "name": "Furre Buke & Pasticeri ERA の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/furre-buke-pasticeri-era",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "baklava",
    "name": "バクラヴァ（ナッツのシロップ菓子）",
    "local": {
     "text": "Bakllava",
     "lang": "sq",
     "roman": "Bakllava"
    },
    "body": "ナッツを詰めた層のパイに、シロップをかけた菓子。宗教のお祭りのころに作る。Wikivoyage は、大みそかにいつも作ると書く。エニシの手で巻いたくるみ入りは100レク（約190円）、フィシは280レク。",
    "facts": [
     {
      "label": "どこで",
      "text": "エニシ（伝統の菓子の店）・フィシ（伝統料理のレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bakllava+Shkod%C3%ABr",
    "places": [
     "enisi",
     "fisi"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Albania」",
      "url": "https://en.wikivoyage.org/wiki/Albania",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
      "seen": "2026-12-17"
     },
     {
      "name": "Fisi Restaurant の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/fisi01",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "kadaif",
    "name": "カダイフ（細い生地の菓子）",
    "local": {
     "text": "Kadaif",
     "lang": "sq",
     "roman": "Kadaif"
    },
    "body": "細くほぐした生地に、くるみやピスタチオを入れて、シロップをしみこませた菓子。オラルディにカイマク（クリーム）入りが180レク、エニシにくるみ入りが100レク。",
    "facts": [
     {
      "label": "どこで",
      "text": "オラルディ（菓子の店）・エニシ（伝統の菓子の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kadaif+Shkod%C3%ABr",
    "places": [
     "oraldi",
     "enisi"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Oraldi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-oraldi",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "ashure",
    "name": "アシュレ（穀物とドライフルーツの甘い粥）",
    "local": {
     "text": "Ashure",
     "lang": "sq",
     "roman": "Ashure"
    },
    "body": "穀物・ナッツ・ドライフルーツの粥。ベクタシュの祝日に出す。エラの品書きは80レク（約150円）、テ・シェンギスは110レク。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ashure+Shkod%C3%ABr",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Furre Buke & Pasticeri ERA の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/furre-buke-pasticeri-era",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Xhengis の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-xhengis",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "tulumba",
    "name": "トゥルンバ（揚げ菓子のシロップ漬け）",
    "local": {
     "text": "Tollumba",
     "lang": "sq",
     "roman": "Tollumba"
    },
    "body": "揚げた生地を、レモンの香りのシロップにひたした菓子。テ・シェンギスの品書きに「トゥルンバ」が70レク（約140円）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tollumba+Shkod%C3%ABr",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Xhengis の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-xhengis",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "zupa",
    "name": "ズパ（クリームを挟んだケーキ）",
    "local": {
     "text": "Zupa",
     "lang": "sq",
     "roman": "Zupa"
    },
    "body": "スポンジやクッキーと、カスタードクリームを重ねた菓子。オラルディ180レク・エニシ80レク。",
    "facts": [
     {
      "label": "どこで",
      "text": "オラルディ（菓子の店）・エニシ（伝統の菓子の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Zupa+Shkod%C3%ABr",
    "places": [
     "oraldi",
     "enisi"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Oraldi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-oraldi",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "raki",
    "name": "ラキ（果物の蒸留酒）",
    "local": {
     "text": "Raki",
     "lang": "sq",
     "roman": "Raki"
    },
    "body": "アルバニアの国の酒。ぶどう・すもも・ブラックベリーなどから作る。蜂蜜や砂糖を入れて温めて飲むこともある。ファケドルの農園レストランの品書きに、ブルーベリー・りんご・くるみと蜂蜜のラキが各1,000レク（約1,940円）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Raki+Shkod%C3%ABr",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Agroturizëm Faqedol の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/agroturizem-faqedol",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "vere",
    "name": "ヴェレ（ワイン）",
    "local": {
     "text": "Verë",
     "lang": "sq",
     "roman": "Verë"
    },
    "body": "アルバニアは古くからワインを造る国で、食事といっしょに飲む。レジャの近くのカルメト地方のワインを、Wikivoyage が挙げる。ファケドルの品書きに自家のワイン1,400レク。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ver%C3%AB+Shkod%C3%ABr",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Lezhë」",
      "url": "https://en.wikivoyage.org/wiki/Lezh%C3%AB",
      "seen": "2026-12-17"
     },
     {
      "name": "Agroturizëm Faqedol の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/agroturizem-faqedol",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "kafe-turke",
    "name": "トルコ式コーヒー（カフェ・トゥルケ）",
    "local": {
     "text": "Kafe turke",
     "lang": "sq",
     "roman": "Kafe turke"
    },
    "body": "オスマンの影響で広く飲まれる、トルコ式のコーヒー。スクタリ・ガーデンの品書きに「トルコのコーヒー」が130レク（約250円）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kafe+turke+Shkod%C3%ABr",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Scutari Garden の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/scutari-garden1",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "dhalle",
    "name": "ダッレ（ヨーグルトの飲み物）",
    "local": {
     "text": "Dhallë",
     "lang": "sq",
     "roman": "Dhallë"
    },
    "body": "水かミルクで割った、スパイス入りのヨーグルトの飲み物。エラの品書きは70レク（約140円）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dhall%C3%AB+Shkod%C3%ABr",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Furre Buke & Pasticeri ERA の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/furre-buke-pasticeri-era",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "caj-mali",
    "name": "山のお茶（チャイ・マリ）",
    "local": {
     "text": "Çaj mali",
     "lang": "sq",
     "roman": "Çaj mali"
    },
    "body": "アルバニアでいちばん飲まれる地元のお茶（シデリティス）。カフェインは無い。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%C3%87aj+mali+Shkod%C3%ABr",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Albania」",
      "url": "https://en.wikivoyage.org/wiki/Albania",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "birra",
    "name": "コルチャとペヤのビール",
    "local": {
     "text": "Birra Korça / Peja",
     "lang": "sq",
     "roman": "Birra Korça / Peja"
    },
    "body": "Wikivoyage は、コルチャとティラナの地ビールを挙げる。シュコドラのレストランの品書きに、ペヤ170レク（テ・ギュシ）やコルチャ350レク（クジン）が載る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Birra+Kor%C3%A7a+%2F+Peja+Shkod%C3%ABr",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Te Gysi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-gysi",
      "seen": "2026-12-17"
     },
     {
      "name": "Kuzin の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/kuzin1",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "fisi",
    "name": "フィシ（伝統料理のレストラン）",
    "what": "コレ・イドロメノ通りの南東の店。Wolt の品書きに、フェルゲセ340レク・フリ550レク・グラシュ600レク・ソーセージ入りのいんげん豆の煮込み500レク・バクラヴァ280レク・トリレチェ280レクが載る（2026年12月17日。配達の値段）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Fisi+Restaurant+Shkod%C3%ABr",
    "src": [
     {
      "name": "Fisi Restaurant の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/fisi01",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Fisi Restaurant」",
      "url": "https://www.openstreetmap.org/node/11148119305",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Fisi Restaurant",
    "km": 2.8,
    "went": false
   },
   {
    "id": "telandi",
    "name": "テ・ランディ（朝食と家庭料理の店）",
    "what": "OpenStreetMap で「メンジェゾレ（朝食の店）」と呼ばれる店。Wolt の品書きに、頭肉の煮込み280レク・臓物の煮込み280レク・ミートボール100レク・ケバブ50レク・豆の煮込み190レク・タラトル（卵ときゅうり）170レクが載る（2026年12月17日。配達の値段）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Te+Landi+Shkod%C3%ABr",
    "src": [
     {
      "name": "Te Landi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/te-landi",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Mengjezore - Te Landi」",
      "url": "https://www.openstreetmap.org/way/611819297",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Te Landi",
    "went": false
   },
   {
    "id": "oraldi",
    "name": "オラルディ（菓子の店）",
    "what": "歩行者通りに近い菓子の店。Wolt の品書きに、ハジマクレ70レク・カダイフ（カイマク入り）180レク・ズパ180レク・トリレチェ180レクと720レクが載る（2026年12月17日。配達の値段）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Pasti%C3%A7eri+Oraldi+Shkod%C3%ABr",
    "src": [
     {
      "name": "Pastiçeri Oraldi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-oraldi",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Pastiçeri ORALDI」",
      "url": "https://www.openstreetmap.org/node/4244021686",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Pastiçeri Oraldi",
    "went": false
   },
   {
    "id": "enisi",
    "name": "エニシ（伝統の菓子の店）",
    "what": "Wolt の品書きに、ハジマクレ80レク・カダイフ（くるみ入り）100レク・トリレチェ100レク・手で巻いた伝統のバクラヴァ（くるみ入り）100レク・ズパ80レクが載る（2026年12月17日。配達の値段）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Pasti%C3%A7eri+Enisi+Shkod%C3%ABr",
    "src": [
     {
      "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Pastiçeri ENISI」",
      "url": "https://www.openstreetmap.org/node/4244021685",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Pastiçeri Enisi",
    "km": 2.9,
    "went": false
   }
  ],
  "map": {
   "mid": "12qSkwvM8lZxuzIS0_IC5n2e2VeQbv1A",
   "title": "シュコドラ｜食べたいもの",
   "ll": "42.0637,19.5086",
   "z": 14,
   "pins": 4
  }
 },
 "buy": {
  "items": [
   {
    "id": "filigran",
    "name": "銀の透かし細工",
    "local": {
     "text": "Filigran",
     "lang": "sq",
     "roman": "Filigran"
    },
    "body": "アルバニアでいちばん強いとされる、シュコドラの銀の細工。耳飾りが1,500〜3,000レク（約2,900〜5,800円）、腕輪が3,000〜8,000レク、凝ったものは8,000〜25,000レク。刻印を見て、重さを確かめる。工房は、旧市街の時計塔のあたりに集まる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Filigran+Shkod%C3%ABr",
    "src": [
     {
      "name": "Albania Spirit「Shopping & souvenirs in Albania」（日付の無い頁。著作権の表示は2026年）",
      "url": "https://www.albania-spirit.com/guides/shopping-souvenirs-albania/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "raki",
    "name": "ラキの瓶",
    "local": {
     "text": "Raki",
     "lang": "sq",
     "roman": "Raki"
    },
    "body": "果物から作る強い蒸留酒。500mlの普通の瓶が600〜1,200レク（約1,160〜2,320円）。農家や宿の自家製は、安くておいしいことが多い。割れないように、預ける荷物に入れる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Raki+Shkod%C3%ABr",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "Albania Spirit「Shopping & souvenirs in Albania」（日付の無い頁。著作権の表示は2026年）",
      "url": "https://www.albania-spirit.com/guides/shopping-souvenirs-albania/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "vino",
    "name": "地元のワイン",
    "local": {
     "text": "Verë",
     "lang": "sq",
     "roman": "Vere"
    },
    "body": "アルバニアの地元のワイン。ケルメントの手作りの品を売るシュコドラの店で、ワインが買える。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ver%C3%AB+Shkod%C3%ABr",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     },
     {
      "name": "In Your Pocket「Prohime të Kelmendit」（シュコドラの店。日付の無い頁）",
      "url": "https://inyourpocket.com/albania/shkodra/venues/prohime-te-kelmendit",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "cognac",
    "name": "スカンデルベグのコニャック",
    "local": {
     "text": "Skënderbeu",
     "lang": "sq",
     "roman": "Skenderbeu"
    },
    "body": "Wikivoyage が、シュコドラのみやげとして挙げるコニャック。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sk%C3%ABnderbeu+Shkod%C3%ABr",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "mjalte",
    "name": "山のはちみつ",
    "local": {
     "text": "Mjaltë",
     "lang": "sq",
     "roman": "Mjalte"
    },
    "body": "北のアルバニアの山のはちみつが、市場や農家の店で、1瓶600〜1,500レク（約1,160〜2,900円）。シュコドラの店「プロヒメ・テ・ケルメンディト」にも、濃いはちみつがある（ケルメント地方の手作りの品。高めだが質がいい）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Mjalt%C3%AB+Shkod%C3%ABr",
    "src": [
     {
      "name": "Albania Spirit「Shopping & souvenirs in Albania」（日付の無い頁。著作権の表示は2026年）",
      "url": "https://www.albania-spirit.com/guides/shopping-souvenirs-albania/",
      "seen": "2026-12-17"
     },
     {
      "name": "In Your Pocket「Prohime të Kelmendit」（シュコドラの店。日付の無い頁）",
      "url": "https://inyourpocket.com/albania/shkodra/venues/prohime-te-kelmendit",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "reccel",
    "name": "ざくろのシロップとジャム",
    "local": {
     "text": "Shurup shege / Reçel",
     "lang": "sq",
     "roman": "Shurup shege / Recel"
    },
    "body": "ケルメント地方の手作りの、ざくろのシロップ・いちじくのジャム・すもものジャム。シュコドラのブランコ・カディア通りの店で売る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shurup+shege+%2F+Re%C3%A7el+Shkod%C3%ABr",
    "src": [
     {
      "name": "In Your Pocket「Prohime të Kelmendit」（シュコドラの店。日付の無い頁）",
      "url": "https://inyourpocket.com/albania/shkodra/venues/prohime-te-kelmendit",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "caj",
    "name": "山のお茶とハーブ",
    "local": {
     "text": "Çaj mali",
     "lang": "sq",
     "roman": "Caj mali"
    },
    "body": "山のセージ・オレガノ・野生のタイムなどが、1袋100〜400レク（約190〜780円）。市場やハーブの店で売る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%C3%87aj+mali+Shkod%C3%ABr",
    "src": [
     {
      "name": "Albania Spirit「Shopping & souvenirs in Albania」（日付の無い頁。著作権の表示は2026年）",
      "url": "https://www.albania-spirit.com/guides/shopping-souvenirs-albania/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikipedia「Albanian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Albanian_cuisine",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "oliveoil",
    "name": "オリーブ油",
    "local": {
     "text": "Vaj ulliri",
     "lang": "sq",
     "roman": "Vaj ulliri"
    },
    "body": "1リットルが400〜900レク（約780〜1,740円）。生産者から旅の終わりに買い、預ける荷物に入れる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Vaj+ulliri+Shkod%C3%ABr",
    "src": [
     {
      "name": "Albania Spirit「Shopping & souvenirs in Albania」（日付の無い頁。著作権の表示は2026年）",
      "url": "https://www.albania-spirit.com/guides/shopping-souvenirs-albania/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "sweets",
    "name": "シュコドラの菓子の詰め合わせ",
    "local": {
     "text": "Ëmbëlsira",
     "lang": "sq",
     "roman": "Embelsira"
    },
    "body": "ハジマクレやバクラヴァ、トリレチェなどの伝統の菓子を、菓子の店で買って持ち帰る。エニシのハジマクレは80レク、バクラヴァは100レク。",
    "facts": [
     {
      "label": "どこで",
      "text": "オラルディ（菓子の店）・エニシ（伝統の菓子の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%C3%8Bmb%C3%ABlsira+Shkod%C3%ABr",
    "places": [
     "oraldi",
     "enisi"
    ],
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "rugs",
    "name": "じゅうたんと工芸品",
    "local": {
     "text": "Qilim",
     "lang": "sq",
     "roman": "Qilim"
    },
    "body": "Wikivoyage が、みやげと敷物の店として挙げる、ゾガイ村と、街の入口の工芸市場（パザリ・イ・アルティザナティト）。小さなキリム（50×80cm）が2,000〜6,000レク（約3,900〜11,600円）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Qilim+Shkod%C3%ABr",
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Albania Spirit「Shopping & souvenirs in Albania」（日付の無い頁。著作権の表示は2026年）",
      "url": "https://www.albania-spirit.com/guides/shopping-souvenirs-albania/",
      "seen": "2026-12-17"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "oraldi",
    "name": "オラルディ（菓子の店）",
    "what": "歩行者通りに近い菓子の店。Wolt の品書きに、ハジマクレ70レク・カダイフ（カイマク入り）180レク・ズパ180レク・トリレチェ180レクと720レクが載る（2026年12月17日。配達の値段）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Pasti%C3%A7eri+Oraldi+Shkod%C3%ABr",
    "src": [
     {
      "name": "Pastiçeri Oraldi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-oraldi",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Pastiçeri ORALDI」",
      "url": "https://www.openstreetmap.org/node/4244021686",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Pastiçeri Oraldi"
   },
   {
    "id": "enisi",
    "name": "エニシ（伝統の菓子の店）",
    "what": "Wolt の品書きに、ハジマクレ80レク・カダイフ（くるみ入り）100レク・トリレチェ100レク・手で巻いた伝統のバクラヴァ（くるみ入り）100レク・ズパ80レクが載る（2026年12月17日。配達の値段）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Pasti%C3%A7eri+Enisi+Shkod%C3%ABr",
    "src": [
     {
      "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
      "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
      "seen": "2026-12-17"
     },
     {
      "name": "OpenStreetMap「Pastiçeri ENISI」",
      "url": "https://www.openstreetmap.org/node/4244021685",
      "seen": "2026-12-17"
     }
    ],
    "roman": "Pastiçeri Enisi",
    "km": 2.9
   }
  ],
  "map": {
   "mid": "1NlD1DZ5L19TxboYL8z_Zd7hOOtpWq5g",
   "title": "シュコドラ｜買いたいもの",
   "ll": "42.0669,19.5087",
   "z": 15,
   "pins": 2
  }
 },
 "videos": {
  "streams": {
   "country": "albania",
   "city": "シュコドラ"
  },
  "shorts": []
 },
 "basics": {
  "summary": [
   {
    "id": "season",
    "icon": "sun",
    "label": "旬の季節",
    "value": "5〜8月",
    "lead": "最高気温24〜34℃・雨が少ない",
    "to": "#guide-season"
   },
   {
    "id": "safety",
    "icon": "key",
    "label": "治安",
    "value": "夜は控えめに",
    "lead": "日本人がねらわれた情報は無い",
    "to": "#guide-safety"
   },
   {
    "id": "budget",
    "icon": "wallet",
    "label": "乗り物の目安",
    "value": "1回40レク",
    "lead": "市バス1回は約80円",
    "to": "#budget"
   },
   {
    "id": "transit",
    "icon": "bus",
    "label": "移動",
    "value": "平らで歩ける街",
    "lead": "貸し自転車は1日500レクほど",
    "to": "#guide-transit"
   }
  ],
  "guides": [
   {
    "id": "airport",
    "icon": "plane",
    "title": "シュコドラへの行きかた",
    "lead": "ティラナからバスで約2時間",
    "parts": [
     {
      "h": "",
      "text": "ティラナからは、バスやミニバスが毎時間、デモクラシア広場に着く。約2時間（116km）で、500レク（約970円）か6ユーロ（2025年10月）。"
     },
     {
      "h": "",
      "text": "ティラナ空港からは、シュコドラ行きが7時30分・11時・14時・16時ごろ（観光の案内サイトの表）。1,000レク（約1,940円）。"
     },
     {
      "h": "",
      "text": "モンテネグロのポドゴリツァからは、2026年1月の時点で毎日6本（8時・10時・11時30分・13時・14時30分・16時）。"
     },
     {
      "h": "",
      "text": "ウルツィニからは、12時30分と16時30分のバスがある。バスが無いときは、国境のムリカンまでタクシー（10ユーロ）で行く。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     },
     {
      "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
      "url": "https://www.visitshkoder.org/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "transit",
    "icon": "bus",
    "title": "市内の乗り物",
    "lead": "バスの発着場は行き先ごと",
    "parts": [
     {
      "h": "",
      "text": "市バスは、1・2番が1回40レク（約80円）、6時30分から22時まで。"
     },
     {
      "h": "",
      "text": "バスの発着場は1か所にまとまっていない。ティラナ・ドゥラス行きはデモクラシア広場、ヴェリポヤ行きはミグジェニ劇場のそば、テトやコマンへは別の場所から出る。"
     },
     {
      "h": "",
      "text": "自転車は、半日300レク・1日500レクほど。シュコドラは平らで、自転車道が多い。"
     }
    ],
    "src": [
     {
      "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
      "url": "https://www.visitshkoder.org/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "pay",
    "icon": "currency",
    "title": "払いかたとチップ",
    "lead": "通貨はレク。ユーロも通じる",
    "parts": [
     {
      "h": "",
      "text": "通貨はレク（ALL）。1レクは約1.94円（2026年12月17日のアルバニア銀行の公式レート）。ユーロも広く通じる。"
     },
     {
      "h": "",
      "text": "ATM は外国のカードで引き出すと、1回500〜800レクの手数料がかかる（2025年11月）。現地の通貨に替えるかの問いは断る。"
     },
     {
      "h": "",
      "text": "スーパーはカードが使えるが、小さな店や一部のカフェは現金だけ。"
     },
     {
      "h": "",
      "text": "チップの習慣は無い。都会のレストランなら端数を切り上げる程度。"
     }
    ],
    "src": [
     {
      "name": "アルバニア銀行「Official exchange rate」（2026年12月17日の公式レート）",
      "url": "https://www.bankofalbania.org/Markets/Official_exchange_rate/",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Albania」",
      "url": "https://en.wikivoyage.org/wiki/Albania",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "sim",
    "icon": "sim",
    "title": "ネットと SIM",
    "lead": "旅行者は Vodafone か One",
    "parts": [
     {
      "h": "",
      "text": "旅行者はふつう Vodafone か One。2025年10月の時点で、Vodafone の旅行者向けのいちばん安い組み合わせは40GBで2,400レク（約4,650円）。"
     },
     {
      "h": "",
      "text": "SIM を買うにはパスポートが要る。バーやレストランの多くに Wi-Fi がある。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Albania」",
      "url": "https://en.wikivoyage.org/wiki/Albania",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "safety",
    "icon": "key",
    "title": "治安のコツ",
    "lead": "夜の行動は控える",
    "parts": [
     {
      "h": "",
      "text": "麻薬の取引や犯罪組織があると言われるが、日本人がねらわれているという情報は無い。"
     },
     {
      "h": "",
      "text": "夜の行動は控え、携帯電話などの連絡の手段を持つ。知らない人から近づかれても相手にしない。"
     },
     {
      "h": "",
      "text": "車の運転は荒く、道を渡るときは気をつける。"
     },
     {
      "h": "",
      "text": "メニューや値段の無いレストランは避ける。流しのタクシーは、乗る前に料金を決める。"
     },
     {
      "h": "水道水",
      "text": "沸かしていない水道の水は避け、ミネラルウォーターを使う。"
     }
    ],
    "src": [
     {
      "name": "外務省 海外安全ホームページ（アルバニア 安全対策基礎データ。2025年4月9日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_196.html",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Albania」",
      "url": "https://en.wikivoyage.org/wiki/Albania",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "id": "phrases",
    "icon": "phrase",
    "title": "アルバニア語のひとこと",
    "lead": "Përshëndetje（パルシェンデティエ）＝こんにちは",
    "parts": [],
    "src": [
     {
      "name": "Wikivoyage「Albanian phrasebook」",
      "url": "https://en.wikivoyage.org/wiki/Albanian_phrasebook",
      "seen": "2026-12-17"
     }
    ],
    "words": [
     {
      "local": {
       "text": "Përshëndetje",
       "lang": "sq",
       "roman": "pershendetje",
       "kana": "パルシェンデティエ"
      },
      "jp": "こんにちは"
     },
     {
      "local": {
       "text": "Mirëdita",
       "lang": "sq",
       "roman": "mirdita",
       "kana": "ミルディタ"
      },
      "jp": "こんにちは（日中）"
     },
     {
      "local": {
       "text": "Mirëmëngjes",
       "lang": "sq",
       "roman": "mirmengjes",
       "kana": "ミルメンジェス"
      },
      "jp": "おはようございます"
     },
     {
      "local": {
       "text": "Faleminderit",
       "lang": "sq",
       "roman": "faleminderit",
       "kana": "ファレミンデリト"
      },
      "jp": "ありがとう"
     },
     {
      "local": {
       "text": "Po",
       "lang": "sq",
       "roman": "po",
       "kana": "ポ"
      },
      "jp": "はい"
     },
     {
      "local": {
       "text": "Jo",
       "lang": "sq",
       "roman": "jo",
       "kana": "ヨ"
      },
      "jp": "いいえ"
     },
     {
      "local": {
       "text": "Më falni",
       "lang": "sq",
       "roman": "me falni",
       "kana": "マ・ファルニ"
      },
      "jp": "すみません"
     },
     {
      "local": {
       "text": "Ju lutem",
       "lang": "sq",
       "roman": "ju lutem",
       "kana": "ユ・ルテム"
      },
      "jp": "お願いします"
     },
     {
      "local": {
       "text": "Sa është kjo?",
       "lang": "sq",
       "roman": "sa eshte kjo",
       "kana": "サ・アシュタ・キョ？"
      },
      "jp": "これはいくらですか？"
     },
     {
      "local": {
       "text": "Mirupafshim",
       "lang": "sq",
       "roman": "mirupafshim",
       "kana": "ミルパフシム"
      },
      "jp": "さようなら"
     }
    ]
   }
  ],
  "season": {
   "id": "season",
   "icon": "sun",
   "title": "季節と行事",
   "lead": "歩きやすいのは5〜8月",
   "parts": [
    {
     "h": "歩きやすい季節",
     "text": "5〜8月は、平年の最高気温が24〜34℃で、月の雨が36〜83mmと少ない。12月は最高11.3℃・最低3.7℃で、雨が188mmと多い（1991〜2020年の平年値）。"
    },
    {
     "h": "祝日",
     "text": "12月25日（金）のクリスマスは国の祝日。12月24日と31日は、銀行が任意で休む日。1月1日と2日は新年の祝日。店の営業は、休みの前後に確かめる。大みそかには、バクラヴァを作る習慣がある。"
    },
    {
     "h": "時差",
     "text": "アルバニアは中央ヨーロッパ時間（UTC+1）で、日本より8時間遅い。3月の最終日曜から10月の最終日曜までは夏時間（UTC+2）で7時間遅い。"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Shkodër」（気候の表は1991〜2020年の平年値。人口は2023年の国勢調査）",
     "url": "https://en.wikipedia.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Public holidays in Albania」",
     "url": "https://en.wikipedia.org/wiki/Public_holidays_in_Albania",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikivoyage「Albania」",
     "url": "https://en.wikivoyage.org/wiki/Albania",
     "seen": "2026-12-17"
    },
    {
     "name": "Wikipedia「Time in Albania」",
     "url": "https://en.wikipedia.org/wiki/Time_in_Albania",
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
     "label": "市バス（1・2番）",
     "local": "40レク",
     "yen": "80円",
     "src": [
      {
       "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
       "url": "https://www.visitshkoder.org/",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "ティラナへのバス",
     "local": "500レク",
     "yen": "970円",
     "src": [
      {
       "name": "Wikivoyage「Shkodër」",
       "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
       "seen": "2026-12-17"
      },
      {
       "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
       "url": "https://www.visitshkoder.org/",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "シロカ・ゾガイ行きのバス",
     "local": "100レク",
     "yen": "190円",
     "src": [
      {
       "name": "Wikivoyage「Shkodër」",
       "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "レジャ行きのバス",
     "local": "300レク",
     "yen": "580円",
     "src": [
      {
       "name": "Visit Shkodër（観光の案内サイト。2026年の頁）",
       "url": "https://www.visitshkoder.org/",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "貸し自転車（1日）",
     "local": "500レク",
     "yen": "970円",
     "src": [
      {
       "name": "Wikivoyage「Shkodër」",
       "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "ロザファ城の入場",
     "local": "400レク",
     "yen": "780円",
     "src": [
      {
       "name": "Nomads Travel Guide「Rozafa Castle, Shkodër」（2026年の頁。ロザファ城の時間と値段）",
       "url": "https://www.nomads-travel-guide.com/places/rozafa-fortress/",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "ハジマクレ（エニシ）",
     "local": "80レク",
     "yen": "150円",
     "src": [
      {
       "name": "Pastiçeri Enisi の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
       "url": "https://wolt.com/en/alb/shkoder/restaurant/pasticeri-enisi",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "フェルゲセ（フィシ）",
     "local": "340レク",
     "yen": "660円",
     "src": [
      {
       "name": "Fisi Restaurant の品書き（Wolt の配達の品書き。2026年12月17日に見た）",
       "url": "https://wolt.com/en/alb/shkoder/restaurant/fisi01",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "label": "SIM（Vodafone の旅行者向け 40GB）",
     "local": "2,400レク",
     "yen": "4,650円",
     "src": [
      {
       "name": "Wikivoyage「Albania」",
       "url": "https://en.wikivoyage.org/wiki/Albania",
       "seen": "2026-12-17"
      }
     ]
    }
   ],
   "rate": "1レクは約1.94円。アルバニアのレク（ALL）は変動相場で、円は1ユーロ＝89.44レク・100円＝51.62レク（2026年12月17日のアルバニア銀行の公式レート）で直した。",
   "rateSrc": [
    {
     "name": "アルバニア銀行「Official exchange rate」（2026年12月17日の公式レート）",
     "url": "https://www.bankofalbania.org/Markets/Official_exchange_rate/",
     "seen": "2026-12-17"
    }
   ]
  },
  "pack": [
   {
    "icon": "passport",
    "label": "パスポート",
    "why": "日本の人は90日までの滞在なら査証が要らない。モンテネグロからの国境でも見せる。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（アルバニア 安全対策基礎データ。2025年4月9日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_196.html",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "coin",
    "label": "レクとユーロの現金",
    "why": "ロザファ城などの入場は現金。ATM の手数料が1回500〜800レクかかる。",
    "src": [
     {
      "name": "Wikivoyage「Albania」",
      "url": "https://en.wikivoyage.org/wiki/Albania",
      "seen": "2026-12-17"
     },
     {
      "name": "Nomads Travel Guide「Rozafa Castle, Shkodër」（2026年の頁。ロザファ城の時間と値段）",
      "url": "https://www.nomads-travel-guide.com/places/rozafa-fortress/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "umbrella",
    "label": "雨具",
    "why": "12月は平年の雨が188mm、11月は212mm。",
    "src": [
     {
      "name": "Wikipedia「Shkodër」（気候の表は1991〜2020年の平年値。人口は2023年の国勢調査）",
      "url": "https://en.wikipedia.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "shoes",
    "label": "歩きやすい靴",
    "why": "ロザファ城の最後は急な登り。",
    "src": [
     {
      "name": "Nomads Travel Guide「Rozafa Castle, Shkodër」（2026年の頁。ロザファ城の時間と値段）",
      "url": "https://www.nomads-travel-guide.com/places/rozafa-fortress/",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "bottle",
    "label": "水のボトル",
    "why": "沸かしていない水道の水は避ける。",
    "src": [
     {
      "name": "Wikivoyage「Albania」",
      "url": "https://en.wikivoyage.org/wiki/Albania",
      "seen": "2026-12-17"
     }
    ]
   },
   {
    "icon": "battery",
    "label": "モバイルバッテリーと明かり",
    "why": "停電は、ティラナの外ではよく起きる。",
    "src": [
     {
      "name": "Wikivoyage「Albania」",
      "url": "https://en.wikivoyage.org/wiki/Albania",
      "seen": "2026-12-17"
     }
    ]
   }
  ],
  "climate": {
   "months": [
    {
     "hi": 10.3,
     "lo": 1.8,
     "mm": 130.3
    },
    {
     "hi": 12.4,
     "lo": 3.3,
     "mm": 138.3
    },
    {
     "hi": 15.8,
     "lo": 6.1,
     "mm": 140.1
    },
    {
     "hi": 19.5,
     "lo": 9.4,
     "mm": 127.2
    },
    {
     "hi": 24.4,
     "lo": 13.4,
     "mm": 82.9
    },
    {
     "hi": 29.3,
     "lo": 17.2,
     "mm": 35.8
    },
    {
     "hi": 32.9,
     "lo": 19.1,
     "mm": 42.7
    },
    {
     "hi": 33.6,
     "lo": 20.2,
     "mm": 37.5
    },
    {
     "hi": 27.7,
     "lo": 16.0,
     "mm": 161.8
    },
    {
     "hi": 22.1,
     "lo": 11.7,
     "mm": 167.7
    },
    {
     "hi": 16.1,
     "lo": 7.6,
     "mm": 212.5
    },
    {
     "hi": 11.3,
     "lo": 3.7,
     "mm": 188.0
    }
   ],
   "note": "平均最高と平均最低。シュコドラ（1991〜2020年の平年値）",
   "src": [
    {
     "name": "Wikipedia「Shkodër」（気候の表は1991〜2020年の平年値。人口は2023年の国勢調査）",
     "url": "https://en.wikipedia.org/wiki/Shkod%C3%ABr",
     "seen": "2026-12-17"
    }
   ]
  },
  "help": {
   "calls": [
    {
     "num": "129",
     "label": "警察",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（アルバニア 安全対策基礎データ。2025年4月9日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_196.html",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "num": "127",
     "label": "救急車",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（アルバニア 安全対策基礎データ。2025年4月9日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_196.html",
       "seen": "2026-12-17"
      }
     ]
    },
    {
     "num": "128",
     "label": "消防",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（アルバニア 安全対策基礎データ。2025年4月9日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_196.html",
       "seen": "2026-12-17"
      }
     ]
    }
   ],
   "embassy": {
    "name": "在アルバニア日本国大使館",
    "address": "Rruga e Kavajës, Nd 50, H1, 1023 Tirana",
    "tel": "+355-4-454-7930",
    "note": "大使館はティラナにあり、シュコドラにはない。ティラナへはバスで約2時間。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Ambasada+e+Japonis%C3%AB+Tiran%C3%AB+Shkod%C3%ABr",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（アルバニア 安全対策基礎データ。2025年4月9日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_196.html",
      "seen": "2026-12-17"
     },
     {
      "name": "Wikivoyage「Shkodër」",
      "url": "https://en.wikivoyage.org/wiki/Shkod%C3%ABr",
      "seen": "2026-12-17"
     }
    ]
   }
  }
 },
 "published": "2026-12-17",
 "updated": "2026-12-24",
 "hash": "55a09c22d1b29bd7"
}
/* END GUIDE */;
