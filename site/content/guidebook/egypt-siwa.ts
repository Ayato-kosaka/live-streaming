/**
 * シワ・オアシスのガイドブック（`/travel/egypt/siwa`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/guide/egypt/siwa/guidebook.json`（骨組みと事実）・`compose.json`（組み立て）・`streams/YYYY/MM/*.facts.json`。
 * 直すならそちらを直して、`python3 python/guidebook_bake.py egypt/siwa` で焼き直す。
 * 一言の字と場面の秒は facts から写している（組み立てには、どの項目の一言かしか無い）。
 */
import type { Guidebook } from "./types";

export const SIWA: Guidebook = /* BEGIN GUIDE */
{
 "country": "egypt",
 "city": "siwa",
 "name": "シワ・オアシス",
 "kicker": "エジプト",
 "local": {
  "text": "سيوة",
  "lang": "ar",
  "roman": "Siwa"
 },
 "lead": "ヤシの木に抱かれた 砂漠のオアシス",
 "cover": {
  "src": "/guide/egypt/siwa/photos/shali-historic-center-of-siwa-02-07b5153c-960.webp",
  "small": "/guide/egypt/siwa/photos/shali-historic-center-of-siwa-02-07b5153c-500.webp",
  "w": 960,
  "h": 639,
  "alt": "泥と塩のれんがの家が山のように重なるシャーリーの旧市街",
  "kind": "photo",
  "credit": {
   "by": "Michael Hermann",
   "lic": "CC BY-SA 4.0",
   "page": "https://commons.wikimedia.org/wiki/File:Shali_(Historic_Center_of_Siwa)_02.JPG"
  }
 },
 "title": "シワ・オアシス観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜エジプト",
 "description": "エジプトの砂漠のオアシス、シワの観光ガイド。見どころマップと、やりたいこと8つ（泥の城塞シャーリー、クレオパトラの泉、塩の池、砂丘のサファリと砂漠の星空）、シワのデーツとオリーブ。",
 "rate": {
  "unit": "ポンド",
  "yen": 2.98,
  "date": "2026-12-04"
 },
 "about": {
  "cards": [
   {
    "id": "water",
    "icon": "mountain",
    "q": "なぜ砂漠のまん中に水が？",
    "a": "海面より低いくぼ地で、4万年前の雨が地下にためた「化石の水」が湧く。水はこの、減る一方の地下水から。",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "oracle",
    "icon": "ruins",
    "q": "大王が神託を受けに来たの？",
    "a": "紀元前331年、アレクサンドロス大王がアモン神殿へ神託を受けに来た。神殿は紀元前570年ごろの建物。",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（日本語）「シワ・オアシス」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B7%E3%83%AF%E3%83%BB%E3%82%AA%E3%82%A2%E3%82%B7%E3%82%B9",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "palms",
    "icon": "sun",
    "q": "ヤシとオリーブの畑はすごいの？",
    "a": "28万本のナツメヤシとオリーブの畑。この畑の仕組みは、2016年に世界農業遺産になった。",
    "src": [
     {
      "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
      "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（日本語）「シワ・オアシス」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B7%E3%83%AF%E3%83%BB%E3%82%AA%E3%82%A2%E3%82%B7%E3%82%B9",
      "seen": "2026-12-04"
     }
    ]
   }
  ],
  "areas": [
   {
    "id": "shali",
    "name": "シャーリー周辺",
    "color": "#ffd98a",
    "lead": "泥の城塞シャーリーのまわりに、古いモスクと食堂、みやげ物の通りが集まる、町の中心",
    "see": [
     "shali",
     "mawta",
     "atiq",
     "museum",
     "market"
    ],
    "plan": [
     2,
     1,
     2
    ],
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "OpenStreetMap「قلعة شالى」",
      "url": "https://www.openstreetmap.org/way/179115007",
      "seen": "2026-12-04"
     },
     {
      "name": "OpenStreetMap「جبل الموتى」",
      "url": "https://www.openstreetmap.org/node/768750512",
      "seen": "2026-12-04"
     }
    ],
    "local": {
     "text": "شالي",
     "lang": "ar",
     "roman": "Shali"
    }
   },
   {
    "id": "cleo",
    "name": "クレオパトラの泉周辺",
    "color": "#bfe3f5",
    "lead": "泉のまわりに店とレストランが並ぶ、にぎやかな一帯",
    "see": [
     "aghurmi",
     "cleopatra",
     "umm",
     "dakrour"
    ],
    "plan": [
     1,
     2,
     2
    ],
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "OpenStreetMap「عين كليوباترا」",
      "url": "https://www.openstreetmap.org/node/1894542597",
      "seen": "2026-12-04"
     },
     {
      "name": "OpenStreetMap「معبد آمون」",
      "url": "https://www.openstreetmap.org/way/179115001",
      "seen": "2026-12-04"
     }
    ],
    "body": "東にアモン神殿の丘が、南にダクルール山がある。",
    "local": {
     "text": "عين كليوباترا",
     "lang": "ar",
     "roman": "Ain Cleopatra"
    }
   }
  ]
 },
 "todo": [
  {
   "id": "shali",
   "title": "泥の城塞シャーリーに登りたい！",
   "lead": "13世紀からの泥と塩のれんがの町を、頂上まで",
   "what": "シワのもとの町、シャーリーの細い路地を歩いて、頂上まで登る。13世紀の初めにできた町で、1920年代まで町の中心だった。ケルシェフ（塩と泥のれんが）とヤシの幹で建てた家と壁が、山のように重なって残る。頂上の古いモスク（アティーク・モスク）は1106〜1107年に建った。",
   "how": "入口はみやげ物の通り。町の中心から歩いて行ける。",
   "time": "",
   "money": "入場は無料。",
   "tip": "夕暮れどきがいい。登るのは明るいうちに。頂上からは、ヤシの林のオアシスが見渡せる。",
   "route": "",
   "see": [
    "shali",
    "atiq"
   ],
   "src": [
    {
     "name": "Wikivoyage「Siwa」",
     "url": "https://en.wikivoyage.org/wiki/Siwa",
     "seen": "2026-12-04"
    },
    {
     "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
     "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
     "seen": "2026-12-04"
    },
    {
     "name": "Wikipedia「Siwa Oasis」",
     "url": "https://en.wikipedia.org/wiki/Siwa_Oasis",
     "seen": "2026-12-04"
    },
    {
     "name": "Wikipedia「Atiq Mosque (Siwa)」",
     "url": "https://en.wikipedia.org/wiki/Atiq_Mosque_(Siwa)",
     "seen": "2026-12-04"
    },
    {
     "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
     "url": "https://www.arukikata.co.jp/tokuhain/361271/",
     "seen": "2026-12-04"
    }
   ]
  },
  {
   "id": "oracle",
   "title": "アモン神殿の丘に立ちたい！",
   "lead": "アレクサンドロス大王が神託を受けに来た場所",
   "what": "アグルミの丘の上の、アモン神殿（神託所）の遺跡を見に行く。紀元前570年ごろにアモン神のために建てた神殿。紀元前331年にアレクサンドロス大王が、神託を受けに来た。丘の上からは、神殿とオアシスのヤシの林が一緒に見える。",
   "how": "町から東へ4km。自転車かトゥクトゥクで行く。",
   "time": "",
   "money": "外国人の大人120ポンド（約360円）・学生60ポンド（約180円）。9時から17時（2024年11月の料金表）。",
   "tip": "南400mのウンム・ウベイダ神殿の跡も、近い。",
   "route": "",
   "see": [
    "aghurmi",
    "umm"
   ],
   "src": [
    {
     "name": "Wikivoyage「Siwa」",
     "url": "https://en.wikivoyage.org/wiki/Siwa",
     "seen": "2026-12-04"
    },
    {
     "name": "Wikipedia「Siwa Oasis」",
     "url": "https://en.wikipedia.org/wiki/Siwa_Oasis",
     "seen": "2026-12-04"
    },
    {
     "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
     "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
     "seen": "2026-12-04"
    },
    {
     "name": "エジプト観光・考古省「Ticket prices for visiting Archaeological sites and Museums」（2024年11月5日版）",
     "url": "https://www.mota.gov.eg/media/5a2ja2iu/ticket-english-5-11-2024-1.pdf",
     "seen": "2026-12-04"
    }
   ],
   "went": {
    "date": "2025-05-10",
    "scene": {
     "v": "b0j3eqiK4jY",
     "t": 965,
     "date": "2025-05-10"
    },
    "story": [
     "アモン神殿は、入れませんでした。ただ、そこから神殿もオアシスも見えて、綺麗でした。"
    ]
   }
  },
  {
   "id": "cleopatra",
   "title": "クレオパトラの泉で泳ぎたい！",
   "lead": "ヤシの林の中に湧く、29℃の丸い温泉の池",
   "what": "天然の温泉が湧く岩の池、クレオパトラの泉で泳ぐ。水温は29℃ほど。地元の人も旅行者も泳ぐ場所で、まわりにカフェや店が並ぶ。クレオパトラとの結びつきは言い伝え。",
   "how": "町の中心から3km。自転車で15分、トゥクトゥクならすぐ。",
   "time": "",
   "money": "入場は無料。",
   "tip": "10時前に着くと空いていて、水がきれい。地元の人が集まる場所なので、水着の上にTシャツとズボンを着て入る。水の深さは5mほどで、にごっている。階段は藻で滑る。",
   "route": "",
   "see": [
    "cleopatra"
   ],
   "src": [
    {
     "name": "Wikivoyage「Siwa」",
     "url": "https://en.wikivoyage.org/wiki/Siwa",
     "seen": "2026-12-04"
    },
    {
     "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
     "url": "https://www.arukikata.co.jp/tokuhain/361271/",
     "seen": "2026-12-04"
    },
    {
     "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
     "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
     "seen": "2026-12-04"
    }
   ],
   "went": {
    "date": "2025-05-09",
    "scene": {
     "v": "jX6NIopOoLY",
     "t": 2340,
     "date": "2025-05-09"
    },
    "story": [
     "クレオパトラの泉は、見に行ったけれど入りませんでした。電波が悪くて何も見られず、とんぼ帰りした日もあります。着いたのに、入るのをやめた日もありました。"
    ]
   }
  },
  {
   "id": "fatnas",
   "title": "湖に沈む夕日を見たい！",
   "lead": "ヤシの木のカフェで紅茶を飲みながら",
   "what": "ファトナス島（ファンタジー島）のカフェで、シワ湖に沈む夕日を見る。シワ湖が土でうまり、岸とつながった島。温泉が湧き、緑のなかのカフェで紅茶を飲める。",
   "how": "町の西6km。町から自転車ですぐ。トゥクトゥクの往復は250〜400ポンド（約750〜1,190円。待ち時間こみ）。",
   "time": "",
   "money": "",
   "tip": "虫が多いので、虫よけを持って行く。島のカフェは、シワの紅茶と生ジュースを出す。",
   "route": "",
   "see": [
    "fatnas",
    "lake"
   ],
   "src": [
    {
     "name": "Wikivoyage「Siwa」",
     "url": "https://en.wikivoyage.org/wiki/Siwa",
     "seen": "2026-12-04"
    },
    {
     "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
     "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
     "seen": "2026-12-04"
    }
   ],
   "eat": [
    "siwatea",
    "juice"
   ],
   "went": {
    "date": "2025-05-10",
    "scene": {
     "v": "x6s9FF_lNlI",
     "t": 1690,
     "date": "2025-05-10"
    },
    "story": [
     "夕日の席は、水辺に決めました。川は少し臭かったけれど、この場所がとても気に入りました。"
    ],
    "say": "ちょ、感動してきた。"
   }
  },
  {
   "id": "saltpool",
   "title": "塩の池にぷかぷか浮かびたい！",
   "lead": "エメラルドグリーンの水に、体がらくに浮く",
   "what": "塩を掘った跡にできた塩の池で、水に浮かぶ。池のふちには塩の結晶が白く固まっていて、水はエメラルドグリーン。ミネラルの多い水は、肌によいと言われる。",
   "how": "シャーリーから車で10分ほど。",
   "time": "",
   "money": "入場は無料。かかるのは行くための車賃だけ。",
   "tip": "池のふちの岩と塩の結晶はとがっているので、ひものあるサンダルで行く。更衣室は無く、塩の山のかげで着替える。広いので、人の少ない場所をすぐ見つけられる。",
   "route": "",
   "see": [
    "saltpools"
   ],
   "src": [
    {
     "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
     "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
     "seen": "2026-12-04"
    },
    {
     "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
     "url": "https://www.arukikata.co.jp/tokuhain/361271/",
     "seen": "2026-12-04"
    }
   ],
   "went": {
    "date": "2025-05-10",
    "scene": {
     "v": "dRodwhG8esg",
     "t": 455,
     "date": "2025-05-10"
    },
    "story": [
     "道の両側が塩で、雪のように真っ白でした。入ってみると、めちゃくちゃ浮きます。ただ、はしごが無くて出入りは難しく、湖の中では電波が消えました。"
    ],
    "more": {
     "href": "/travel/egypt/siwa/lake",
     "title": "シワの塩湖に入ってきた【2025年5月】"
    }
   }
  },
  {
   "id": "safari",
   "title": "砂丘の海でサファリしたい！",
   "lead": "冷たい泉と温泉と、砂すべり",
   "what": "四輪駆動で大砂海に入り、砂丘のあいだの泉や温泉を巡る。シワの東には、グレート・サンド・シーの砂丘が広がる。冷たい泉と温泉、貝の化石の出る「化石の海」が隠れていて、砂丘ですべる遊びもある。ビル・ワヒドは、砂丘に囲まれた泉。休憩所に無料の席・温泉（35℃ほど）・更衣室・簡単なシャワー・カフェがある。",
   "how": "砂漠に入るには警察の許可が要る。ツアーか案内の人と行き、自分の四輪駆動で入るのはすすめられていない。",
   "time": "",
   "money": "車と運転手の半日（約4時間）は5,500ポンド（約16,400円）、1日は6,500ポンド（約19,400円）で、1台に4〜6人（2026年10月）。国立公園の許可料が1人1日10ドル（約1,600円）別にかかる。",
   "tip": "",
   "route": "",
   "see": [
    "birwahed"
   ],
   "src": [
    {
     "name": "Siwawi「Travel with Siwawi」（行程の例）",
     "url": "https://www.siwawi.com/en/services",
     "seen": "2026-12-04"
    },
    {
     "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
     "url": "https://www.arukikata.co.jp/tokuhain/361271/",
     "seen": "2026-12-04"
    },
    {
     "name": "Wikipedia「Great Sand Sea」",
     "url": "https://en.wikipedia.org/wiki/Great_Sand_Sea",
     "seen": "2026-12-04"
    },
    {
     "name": "Siwawi「Frequently Asked Questions」",
     "url": "https://www.siwawi.com/en/faqs",
     "seen": "2026-12-04"
    },
    {
     "name": "Siwawi「Prices」（2026年10月25日更新）",
     "url": "https://www.siwawi.com/en/prices",
     "seen": "2026-12-04"
    }
   ]
  },
  {
   "id": "camp",
   "title": "砂漠で満天の星を見たい！",
   "lead": "砂丘のまん中のキャンプで一晩",
   "what": "砂漠のキャンプに泊まり、夕焼けと星空を見る。砂丘で夕日を見て、キャンプでその場で作った夕食を食べ、甘いシワの紅茶を飲んで、星の下で眠る。",
   "how": "ツアーに入って行く。泊まりの行程には、国立公園の許可料・砂漠のドライブ・昼食・夕食・朝食とキャンプが入っている。",
   "time": "",
   "money": "泊まりのツアーは1〜2人で1人4,500ポンド（約13,400円）、3人で4,000ポンド（約11,900円）、4〜6人で3,200ポンド（約9,500円）（2026年10月）。天体望遠鏡の星空観察は1人30ドル（約4,800円）、1時間半から2時間。",
   "tip": "",
   "route": "",
   "see": [
    "birwahed"
   ],
   "src": [
    {
     "name": "Siwawi「Travel with Siwawi」（行程の例）",
     "url": "https://www.siwawi.com/en/services",
     "seen": "2026-12-04"
    },
    {
     "name": "Siwawi「Prices」（2026年10月25日更新）",
     "url": "https://www.siwawi.com/en/prices",
     "seen": "2026-12-04"
    }
   ],
   "eat": [
    "siwatea"
   ],
   "went": {
    "date": "2025-05-11",
    "scene": {
     "v": "cisSYeOGDUE",
     "t": 700,
     "date": "2025-05-11"
    },
    "story": [
     "砂漠の星は見えましたが、思っていた教科書のような星空ではなく、月が明るかったです。"
    ]
   }
  },
  {
   "id": "dates",
   "title": "シワのデーツを味わいたい！",
   "lead": "ヤシの林が育てた、砂漠のおやつ",
   "what": "市場のデーツの店で、シワのデーツを買って食べる。シワには28万本のナツメヤシがあり、1年におよそ2万5,000トンのデーツがとれる。エジプトの生産の2%ほど。アーモンドやチョコレートを詰めたデーツも売られている。",
   "how": "デーツの専門店は、市場の広場のまわりに集まっている。",
   "time": "",
   "money": "",
   "tip": "オリーブの瓶詰めやオリーブオイルも、みやげ物の通りに多い。",
   "route": "",
   "see": [
    "market"
   ],
   "src": [
    {
     "name": "Wikivoyage「Siwa」",
     "url": "https://en.wikivoyage.org/wiki/Siwa",
     "seen": "2026-12-04"
    },
    {
     "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
     "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
     "seen": "2026-12-04"
    },
    {
     "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
     "url": "https://www.arukikata.co.jp/tokuhain/361271/",
     "seen": "2026-12-04"
    }
   ],
   "eat": [
    "dates",
    "stuffeddates",
    "datecake"
   ],
   "went": {
    "date": "2025-05-11",
    "scene": {
     "v": "DldXnHtl2RI",
     "t": 95,
     "date": "2025-05-13"
    },
    "story": [
     "生のデーツを初めて見ました。ツヤツヤに光っていて、めちゃくちゃ甘かったです。店先のデーツは、全部ゴリゴリ洗ってから食べました。"
    ]
   }
  }
 ],
 "see": {
  "items": [
   {
    "id": "shali",
    "name": "シャーリー（泥の城塞）",
    "local": {
     "text": "شالي",
     "lang": "ar",
     "roman": "Shali"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/egypt/siwa/photos/shali-historic-center-of-siwa-02-07b5153c-960.webp",
     "small": "/guide/egypt/siwa/photos/shali-historic-center-of-siwa-02-07b5153c-500.webp",
     "w": 960,
     "h": 639,
     "alt": "泥と塩のれんがの家が山のように重なるシャーリーの旧市街",
     "kind": "photo",
     "credit": {
      "by": "Michael Hermann",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Shali_(Historic_Center_of_Siwa)_02.JPG"
     }
    },
    "body": "13世紀の初めにできた、シワのもとの町。1920年代まで町の中心だった。ケルシェフ（塩と泥のれんが）とヤシの幹で岩山の上に建て、いまは崩れかけた壁と細い路地が残る。",
    "facts": [
     {
      "label": "入場",
      "text": "無料。頂上まで登れて、オアシス全体を見渡せる。入口はみやげ物の通り"
     },
     {
      "label": "歩きかた",
      "text": "夕暮れどきがいい。明るいうちに登る"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shali+Fortress+Siwa+Oasis&hl=ja",
    "todo": [
     "shali"
    ],
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Siwa Oasis」",
      "url": "https://en.wikipedia.org/wiki/Siwa_Oasis",
      "seen": "2026-12-04"
     },
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Shali_(Historic_Center_of_Siwa)_02.JPG",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.201074,
     "lon": 25.518377
    },
    "area": "shali"
   },
   {
    "id": "aghurmi",
    "name": "アモン神殿（神託所）",
    "local": {
     "text": "أغورمي",
     "lang": "ar",
     "roman": "Aghurmi"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwaaghurmitemple-585015db-960.webp",
     "small": "/guide/egypt/siwa/photos/siwaaghurmitemple-585015db-500.webp",
     "w": 800,
     "h": 530,
     "alt": "石の戸口が残るアモン神殿の遺跡",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaAghurmiTemple.jpg"
     }
    },
    "body": "紀元前570年ごろにアモン神のために建てた神殿で、神託を告げる場所だった。紀元前331年にアレクサンドロス大王が「自分はゼウスの子か」を尋ねに来た。1853年に見つかるまで、建物に埋もれて忘れられていた。",
    "facts": [
     {
      "label": "行きかた",
      "text": "町から東へ4km、アグルミの丘の上"
     },
     {
      "label": "入場",
      "text": "外国人の大人120ポンド（約360円）・学生60ポンド（約180円）。9時から17時（2024年11月の料金表）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Temple+of+the+Oracle+Aghurmi+Siwa+Oasis&hl=ja",
    "todo": [
     "oracle"
    ],
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "エジプト観光・考古省「Ticket prices for visiting Archaeological sites and Museums」（2024年11月5日版）",
      "url": "https://www.mota.gov.eg/media/5a2ja2iu/ticket-english-5-11-2024-1.pdf",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaAghurmiTemple.jpg",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-10",
     "scene": {
      "v": "b0j3eqiK4jY",
      "t": 965,
      "date": "2025-05-10"
     },
     "story": [
      "アモン神殿は、入れませんでした。ただ、そこから神殿もオアシスも見えて、綺麗でした。"
     ]
    },
    "geo": {
     "lat": 29.205136,
     "lon": 25.543406
    },
    "area": "cleo"
   },
   {
    "id": "mawta",
    "name": "死者の山（ゲベル・エル・マウタ）",
    "local": {
     "text": "جبل الموتى",
     "lang": "ar",
     "roman": "Gebel al-Mawta"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwamautawestside-2190dbac-960.webp",
     "small": "/guide/egypt/siwa/photos/siwamautawestside-2190dbac-500.webp",
     "w": 800,
     "h": 530,
     "alt": "岩の丘の斜面に墓の入口が並ぶ死者の山",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaMautaWestSide.jpg"
     }
    },
    "body": "町の北1kmにある石灰岩の丘で、プトレマイオス朝とローマ時代の岩の墓がたくさん掘られている。北東の斜面の4つの墓が見どころで、彩色のレリーフのあるシ・アモンの墓や、黄色いワニを描いた墓がある（中は撮影禁止）。",
    "facts": [
     {
      "label": "入場",
      "text": "外国人の大人120ポンド（約360円）・学生60ポンド（約180円）。9時から17時（2024年11月の料金表）"
     },
     {
      "label": "墓の数",
      "text": "洞窟の墓はおよそ3,000。壁画のよく残った墓に入れる"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gebel+al-Mawta+Mountain+of+the+Dead+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "エジプト観光・考古省「Ticket prices for visiting Archaeological sites and Museums」（2024年11月5日版）",
      "url": "https://www.mota.gov.eg/media/5a2ja2iu/ticket-english-5-11-2024-1.pdf",
      "seen": "2026-12-04"
     },
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaMautaWestSide.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.211441,
     "lon": 25.525135
    },
    "area": "shali"
   },
   {
    "id": "cleopatra",
    "name": "クレオパトラの泉",
    "local": {
     "text": "عين كليوباترا",
     "lang": "ar",
     "roman": "Ain Cleopatra"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/egypt/siwa/photos/cleopatra-s-pool-spring-of-juba-39d6a3df-960.webp",
     "small": "/guide/egypt/siwa/photos/cleopatra-s-pool-spring-of-juba-39d6a3df-500.webp",
     "w": 960,
     "h": 720,
     "alt": "ヤシの林の中の丸いクレオパトラの泉を上から見たところ",
     "kind": "photo",
     "credit": {
      "by": "Ahmed Emad Hamdy",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Cleopatra%27s_Pool_-_Spring_of_Juba.jpg"
     }
    },
    "body": "天然の温泉が湧く岩の池で、29℃ほど。地元の人も旅行者も泳ぐ場所で、カフェがある。クレオパトラとの結びつきは、言い伝えにすぎない。北の少し小さな池はアイン・グッバ。",
    "facts": [
     {
      "label": "入場",
      "text": "無料。水は深さ5mほどで、にごっている。階段は藻で滑る"
     },
     {
      "label": "行きかた",
      "text": "町の中心から3km。自転車で15分、トゥクトゥクでもすぐ"
     },
     {
      "label": "コツ",
      "text": "10時前に着くと空いていて水がきれい。水着の上にTシャツとズボンを着て入る"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Cleopatra%27s+Bath+Siwa+Oasis&hl=ja",
    "todo": [
     "cleopatra"
    ],
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Cleopatra%27s_Pool_-_Spring_of_Juba.jpg",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-09",
     "scene": {
      "v": "jX6NIopOoLY",
      "t": 2340,
      "date": "2025-05-09"
     },
     "story": [
      "クレオパトラの泉は、見に行ったけれど入りませんでした。電波が悪くて何も見られず、とんぼ帰りした日もあります。着いたのに、入るのをやめた日もありました。"
     ]
    },
    "geo": {
     "lat": 29.196957,
     "lon": 25.550101
    },
    "line": "中心から3.1km",
    "area": "cleo"
   },
   {
    "id": "fatnas",
    "name": "ファトナス島（ファンタジー島）",
    "local": {
     "text": "جزيرة فطناس",
     "lang": "ar",
     "roman": "Fatnas Island"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/egypt/siwa/photos/fatnas-island-2025-12654-6c611ee8-960.webp",
     "small": "/guide/egypt/siwa/photos/fatnas-island-2025-12654-6c611ee8-500.webp",
     "w": 960,
     "h": 720,
     "alt": "夕焼けの湖に向かってヤシの木と椅子が並ぶファトナス島",
     "kind": "photo",
     "credit": {
      "by": "Amr F.Nagy",
      "lic": "PD",
      "page": "https://commons.wikimedia.org/wiki/File:Fatnas_Island_2025_(12654).jpg"
     }
    },
    "body": "町の西6kmにあり、シワ湖が土でうまり、岸とつながった島。温泉が湧き、緑のなかのカフェで紅茶を飲みながら、湖に沈む夕日を見られる。",
    "facts": [
     {
      "label": "行きかた",
      "text": "町から自転車ですぐ。トゥクトゥクの往復は250〜400ポンド（約740〜1,190円。待ち時間こみ）"
     },
     {
      "label": "島のカフェ",
      "text": "シワの紅茶と生ジュースを出す"
     },
     {
      "label": "注意",
      "text": "虫が多い。虫よけを持って行く"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Fatnas+Island+Siwa+Oasis&hl=ja",
    "todo": [
     "fatnas"
    ],
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Fatnas_Island_2025_(12654).jpg",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-10",
     "scene": {
      "v": "cisSYeOGDUE",
      "t": 390,
      "date": "2025-05-11"
     },
     "story": [
      "ファントムアイランドは、座る場所や飲み物が多くて、マンゴーの飲み物も美味しかったです。夕日の席は、水辺に決めました。"
     ]
    },
    "geo": {
     "lat": 29.192554,
     "lon": 25.479378
    },
    "line": "中心から3.9km"
   },
   {
    "id": "saltpools",
    "name": "塩湖（塩の池）",
    "local": {
     "text": "بحيرات الملح",
     "lang": "ar",
     "roman": "Buhayrat al-Milh"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwa-salt-pools-18-20aa87c9-960.webp",
     "small": "/guide/egypt/siwa/photos/siwa-salt-pools-18-20aa87c9-500.webp",
     "w": 960,
     "h": 720,
     "alt": "岩に囲まれた青緑色の塩の池",
     "kind": "photo",
     "credit": {
      "by": "Marsupium",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Siwa_salt_pools_18.jpg"
     }
    },
    "body": "塩を掘った跡に地下の泉の水がたまった池で、ふちに塩の結晶が白く固まっている。ミネラルの多い水は肌によいと言われ、昔から使われてきた。エメラルドグリーンの水に浮かべる。",
    "facts": [
     {
      "label": "入場",
      "text": "無料（かかるのは行くための車賃だけ）"
     },
     {
      "label": "行きかた",
      "text": "シャーリーから車で10分ほど"
     },
     {
      "label": "入りかた",
      "text": "浮くだけで、飛び込まない。水は案内の人が用意した水で洗い流す。更衣室は無く、塩の山のかげで着替える。塩の結晶は鋭いので、ひものあるサンダルで"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Siwa+salt+pools+Siwa+Oasis&hl=ja",
    "todo": [
     "saltpool"
    ],
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Siwa_salt_pools_18.jpg",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-10",
     "scene": {
      "v": "dRodwhG8esg",
      "t": 455,
      "date": "2025-05-10"
     },
     "story": [
      "道の両側が塩で、雪のように真っ白でした。入ってみると、めちゃくちゃ浮きます。ただ、はしごが無くて出入りは難しく、湖の中では電波が消えました。"
     ],
     "more": {
      "href": "/travel/egypt/siwa/lake",
      "title": "シワの塩湖に入ってきた【2025年5月】"
     },
     "say": "はしごないプール。入ったが最後登るの超大変"
    },
    "geo": {
     "lat": 29.203957,
     "lon": 25.614722
    },
    "line": "中心から9.4km"
   },
   {
    "id": "lake",
    "name": "シワ湖と渡り鳥",
    "local": {
     "text": "بحيرة سيوة",
     "lang": "ar",
     "roman": "Buhayrat Siwa"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/egypt/siwa/photos/lake-in-siwa-f823bb70-960.webp",
     "small": "/guide/egypt/siwa/photos/lake-in-siwa-f823bb70-500.webp",
     "w": 960,
     "h": 618,
     "alt": "砂丘の下に広がる湖と、岸に生えた葦",
     "kind": "photo",
     "credit": {
      "by": "Mohamed.ibr.abdelraouf",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Lake_in_siwa.jpg"
     }
    },
    "body": "町のまわりにある大きな塩の湖。水は塩辛くて畑には使えないが、渡り鳥が集まる。農業の排水が流れこんでできた湖だ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lake+Siwa+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipédia「Oasis de Siwa」",
      "url": "https://fr.wikipedia.org/wiki/Oasis_de_Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Lake_in_siwa.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.215498,
     "lon": 25.468973
    },
    "line": "中心から5.1km"
   },
   {
    "id": "atiq",
    "name": "古いモスク（アティーク・モスク）",
    "local": {
     "text": "المسجد العتيق",
     "lang": "ar",
     "roman": "Al-Masjid al-Atiq"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwashalimosque-f10df482-960.webp",
     "small": "/guide/egypt/siwa/photos/siwashalimosque-f10df482-500.webp",
     "w": 533,
     "h": 800,
     "alt": "シャーリーの古い家々の上に高く立つ、れんが色のミナレット",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaShaliMosque.jpg"
     }
    },
    "body": "シャーリーの頂上にあるシワでいちばん古いモスクで、1106〜1107年に建った。泥で建てたものとしてはアフリカでいちばん古いとされる。ケルシェフとヤシの幹で作り、窓はオリーブの木の幹。直しが2011年と2015年に入った。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Atiq+Mosque+Siwa+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Wikipedia「Atiq Mosque (Siwa)」",
      "url": "https://en.wikipedia.org/wiki/Atiq_Mosque_(Siwa)",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaShaliMosque.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.201657,
     "lon": 25.519115
    },
    "area": "shali"
   },
   {
    "id": "umm",
    "name": "ウンム・ウベイダ神殿",
    "local": {
     "text": "أم عبيدة",
     "lang": "ar",
     "roman": "Umm Ubayda"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwaubeidawithpalmtree-668b526b-960.webp",
     "small": "/guide/egypt/siwa/photos/siwaubeidawithpalmtree-668b526b-500.webp",
     "w": 530,
     "h": 800,
     "alt": "ヤシの木のそばに残るウンム・ウベイダ神殿の石積み",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaUbeidaWithPalmTree.jpg"
     }
    },
    "body": "アモン神殿の南400mにある神殿の跡で、紀元前380年ごろにネクタネボ王が建てたとされる。1897年にオスマンの総督が、石を警察署に使おうと爆破した。いまは壁が1枚と、大きな石のかけらが残るだけ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Umm+Ubayda+Temple+Siwa+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaUbeidaWithPalmTree.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.201719,
     "lon": 25.544791
    },
    "line": "中心から2.6km",
    "area": "cleo"
   },
   {
    "id": "dakrour",
    "name": "ダクルール山",
    "local": {
     "text": "جبل الدكرور",
     "lang": "ar",
     "roman": "Gebel Dakrour"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwadakrurgebel2-1dcfbddc-960.webp",
     "small": "/guide/egypt/siwa/photos/siwadakrurgebel2-1dcfbddc-500.webp",
     "w": 800,
     "h": 533,
     "alt": "ヤシ畑の向こうにそびえる平らな頂の岩山",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaDakrurGebel2.jpg"
     }
    },
    "body": "町の南東4kmの石灰岩の崖で、登ると眺めがいい。熱い砂に20分うまると、リウマチによいとされる。毎年10月には、シワの人が集まる祭り（シヤーハ）が開かれる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gebel+Dakrour+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Siwa Oasis」",
      "url": "https://en.wikipedia.org/wiki/Siwa_Oasis",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaDakrurGebel2.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.187676,
     "lon": 25.553346
    },
    "line": "中心から3.7km",
    "area": "cleo"
   },
   {
    "id": "birwahed",
    "name": "ビル・ワヒド（砂漠の泉）",
    "local": {
     "text": "Biʾr Wahid",
     "lang": "ar",
     "roman": "Bir Wahid"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwabirwahid-0220f8d1-960.webp",
     "small": "/guide/egypt/siwa/photos/siwabirwahid-0220f8d1-500.webp",
     "w": 800,
     "h": 530,
     "alt": "砂丘に囲まれた丸い泉のビル・ワヒド",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaBirWahid.jpg"
     }
    },
    "body": "町の南西15kmの、砂丘に囲まれた湖と庭。泉が30℃の池をつくり、泳げる。含まれるミネラルで水着やタオルが染まる。近くの湖の水は冷たい。まるで絵に描いたようなオアシス。",
    "facts": [
     {
      "label": "設備",
      "text": "砂漠の休憩所で、無料の席・温泉（35℃ほど）・更衣室・簡単なシャワー・トイレ・軽食のカフェ・小さなみやげ物店がある"
     },
     {
      "label": "許可料",
      "text": "国立公園の許可料が要る。外国人は1人1日10ドル（約1,600円）。砂漠へは案内の人と行く"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bir+Wahed+Siwa+Siwa+Oasis&hl=ja",
    "todo": [
     "safari"
    ],
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Siwawi「Prices」（2026年10月25日更新）",
      "url": "https://www.siwawi.com/en/prices",
      "seen": "2026-12-04"
     },
     {
      "name": "Siwawi「Frequently Asked Questions」",
      "url": "https://www.siwawi.com/en/faqs",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaBirWahid.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.127362,
     "lon": 25.439312
    },
    "line": "中心から11km"
   },
   {
    "id": "shuruf",
    "name": "アブ・シュルーフ",
    "local": {
     "text": "أبو شروف",
     "lang": "ar",
     "roman": "Abu Shuruf"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwashurufwell-b9d5358b-960.webp",
     "small": "/guide/egypt/siwa/photos/siwashurufwell-b9d5358b-500.webp",
     "w": 800,
     "h": 530,
     "alt": "ヤシのそばに水をたたえたアブ・シュルーフの泉",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaShurufWell.jpg"
     }
    },
    "body": "ローマ時代の泉で、真水で泳げる。砂漠のツアーでは、ここで泳いで昼ごはんを食べる行程が組まれる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Abu+Shuruf+Siwa+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Siwawi「Travel with Siwawi」（行程の例）",
      "url": "https://www.siwawi.com/en/services",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaShurufWell.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.182889,
     "lon": 25.743379
    },
    "line": "中心から22km"
   },
   {
    "id": "zeitun",
    "name": "ザイトゥーン村とオリーブ搾り",
    "local": {
     "text": "الزيتون",
     "lang": "ar",
     "roman": "El-Zeitun"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwazeitunoilpress-11cb0546-960.webp",
     "small": "/guide/egypt/siwa/photos/siwazeitunoilpress-11cb0546-500.webp",
     "w": 800,
     "h": 530,
     "alt": "古い石臼が残るザイトゥーンの搾油所",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaZeitunOilPress.jpg"
     }
    },
    "body": "オリーブの搾油で知られる村で、近くには双子の塩湖がある。ツアーの行程の中でシャーリーへ戻る途中に寄る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=El+Zeitun+Siwa+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Siwawi「Travel with Siwawi」（行程の例）",
      "url": "https://www.siwawi.com/en/services",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaZeitunOilPress.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.176042,
     "lon": 25.733301
    },
    "line": "中心から21km"
   },
   {
    "id": "maraqi",
    "name": "マラキ（西の小さなオアシス）",
    "local": {
     "text": "المراقي",
     "lang": "ar",
     "roman": "El-Maraqi"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwamaraqibutte-b5a13d39-960.webp",
     "small": "/guide/egypt/siwa/photos/siwamaraqibutte-b5a13d39-500.webp",
     "w": 800,
     "h": 530,
     "alt": "平らな頂の岩山が塩の池の向こうに立つマラキ",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaMaraqiButte.jpg"
     }
    },
    "body": "町の西30〜35kmにある小さなオアシスで、岩の墓と神殿の跡が点々とある。畑は肥えているが、取り囲む湖の水はとても塩辛い。人類の足跡の化石も見つかっている。",
    "facts": [
     {
      "label": "注意",
      "text": "リビアの国境に近く、軍に見学を止められることがある。リビア国境地帯は外務省が渡航中止勧告（レベル3）。シワのオアシスはレベル1"
     },
     {
      "label": "行きかた",
      "text": "車と案内の人（4WDは1日5,000ポンド。マラキもアブ・シュルーフも行ける）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=El+Maraqi+Siwa+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "外務省 海外安全ホームページ（エジプトの危険情報。2026年9月11日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pchazardspecificinfo_2026T082.html",
      "seen": "2026-12-04"
     },
     {
      "name": "Siwawi「Prices」（2026年10月25日更新）",
      "url": "https://www.siwawi.com/en/prices",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaMaraqiButte.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.238,
     "lon": 25.325
    },
    "line": "中心から19km"
   },
   {
    "id": "bilad",
    "name": "ビラド・エル・ルーム（岩の墓と神殿の跡）",
    "local": {
     "text": "بلاد الروم",
     "lang": "ar",
     "roman": "Bilad er-Rum"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwabiladtombs-4265d36b-960.webp",
     "small": "/guide/egypt/siwa/photos/siwabiladtombs-4265d36b-500.webp",
     "w": 800,
     "h": 530,
     "alt": "岩山の斜面に掘られた、ビラド・エル・ルームの墓",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaBiladTombs.jpg"
     }
    },
    "body": "町の西30kmにある、岩の墓がたくさんあり、ドーリア式の神殿が崩れて残る場所。アレクサンドロス大王の墓だと言われることがあるが、そうではない。",
    "facts": [
     {
      "label": "注意",
      "text": "リビア国境に近く、軍に見学を止められることがある"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bilad+er-Rum+Siwa+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（アラビア語）「واحة سيوة」",
      "url": "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaBiladTombs.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.2284,
     "lon": 25.407
    },
    "line": "中心から11km"
   },
   {
    "id": "duheiba",
    "name": "アイン・ドゥヘイバ（西の村の墓）",
    "rank": 3,
    "pic": {
     "src": "/guide/egypt/siwa/photos/siwaduheibaviewsouthwest-15d2b7da-960.webp",
     "small": "/guide/egypt/siwa/photos/siwaduheibaviewsouthwest-15d2b7da-500.webp",
     "w": 960,
     "h": 640,
     "alt": "岩山の上から見渡すドゥヘイバの眺め",
     "kind": "photo",
     "credit": {
      "by": "Roland Unger",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:SiwaDuheibaViewSouthWest.jpg"
     }
    },
    "body": "町の西25kmの村で、ギリシャ・ローマ時代の墓がある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ain+Duheiba+Siwa+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:SiwaDuheibaViewSouthWest.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.2336,
     "lon": 25.4384
    },
    "line": "中心から8.6km"
   },
   {
    "id": "museum",
    "name": "シワの歴史の小さな博物館",
    "rank": 3,
    "body": "床が塩でできたレストラン、テケイェット・エラミールの中にある、シワの歴史の小さな博物館。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tekeyet+Elamir+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.204297,
     "lon": 25.519767
    },
    "area": "shali"
   },
   {
    "id": "market",
    "name": "シャーリー前の市場とみやげ物",
    "local": {
     "text": "ميدان السوق",
     "lang": "ar",
     "roman": "Midan es-Souq"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/egypt/siwa/photos/salt-lanterns-c875586f-960.webp",
     "small": "/guide/egypt/siwa/photos/salt-lanterns-c875586f-500.webp",
     "w": 960,
     "h": 1083,
     "alt": "塩のランプが灯る、みやげ物の店の中",
     "kind": "photo",
     "credit": {
      "by": "Sara Nabih",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Salt_lanterns.jpg"
     }
    },
    "body": "シャーリーの入口に、みやげ物の通りがある。刺繍・ランプ・バスソルト・瓶詰めのオリーブとオリーブオイルが並ぶ。夜9時ごろも開いている。",
    "facts": [
     {
      "label": "デーツの店",
      "text": "デーツ専門の店が市場の広場のまわりに集まっている"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Siwa+market+square+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wanderlog「Siwa Restaurants, Cafés, and Shops」（2026年7月29日更新）",
      "url": "https://wanderlog.com/list/geoCategory/205561",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Salt_lanterns.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 29.201074,
     "lon": 25.518377
    },
    "area": "shali"
   }
  ],
  "far": [
   {
    "id": "cleopatra",
    "name": "クレオパトラの泉",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Cleopatra%27s+Bath+Siwa+Oasis&hl=ja",
    "km": 3.1
   },
   {
    "id": "fatnas",
    "name": "ファトナス島",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Fatnas+Island+Siwa+Oasis&hl=ja",
    "km": 3.9
   },
   {
    "id": "saltpools",
    "name": "塩湖",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Siwa+salt+pools+Siwa+Oasis&hl=ja",
    "km": 9.4
   },
   {
    "id": "lake",
    "name": "シワ湖と渡り鳥",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Lake+Siwa+Siwa+Oasis&hl=ja",
    "km": 5.1
   },
   {
    "id": "umm",
    "name": "ウンム・ウベイダ神殿",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Umm+Ubayda+Temple+Siwa+Siwa+Oasis&hl=ja",
    "km": 2.6
   },
   {
    "id": "dakrour",
    "name": "ダクルール山",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Gebel+Dakrour+Siwa+Oasis&hl=ja",
    "km": 3.7
   },
   {
    "id": "birwahed",
    "name": "ビル・ワヒド",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Bir+Wahed+Siwa+Siwa+Oasis&hl=ja",
    "km": 11
   },
   {
    "id": "shuruf",
    "name": "アブ・シュルーフ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Abu+Shuruf+Siwa+Siwa+Oasis&hl=ja",
    "km": 22
   },
   {
    "id": "zeitun",
    "name": "ザイトゥーン村とオリーブ搾り",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=El+Zeitun+Siwa+Siwa+Oasis&hl=ja",
    "km": 21
   },
   {
    "id": "maraqi",
    "name": "マラキ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=El+Maraqi+Siwa+Siwa+Oasis&hl=ja",
    "km": 19
   },
   {
    "id": "bilad",
    "name": "ビラド・エル・ルーム",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Bilad+er-Rum+Siwa+Siwa+Oasis&hl=ja",
    "km": 11
   },
   {
    "id": "duheiba",
    "name": "アイン・ドゥヘイバ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Ain+Duheiba+Siwa+Siwa+Oasis&hl=ja",
    "km": 8.6
   }
  ],
  "map": {
   "mid": "1n3y_iko5y210opY8A87hrx_Dzaf8HxY",
   "title": "シワ・オアシス｜見たいもの",
   "ll": "29.2063,25.5309",
   "z": 14,
   "pins": 15
  }
 },
 "eat": {
  "kinds": [
   {
    "id": "local",
    "label": "エジプトの料理"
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
    "id": "koshary",
    "name": "コシャリ（豆と米とパスタの混ぜごはん）",
    "local": {
     "text": "Koshary",
     "lang": "ar",
     "roman": "Koshary"
    },
    "body": "レンズ豆・米・マカロニなどを混ぜた料理で、国民食と考える人もいる。フライドオニオンをのせる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Koshary+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia（日本語）「コシャリ」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B3%E3%82%B7%E3%83%A3%E3%83%AA",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "ful",
    "name": "フール・ミダンメス（そら豆の煮込み）",
    "local": {
     "text": "Ful medames",
     "lang": "ar",
     "roman": "Ful medames"
    },
    "body": "そら豆をつぶして煮た、エジプトでいちばん人気の料理の1つ。パン（エイシュ・バラディ）にのせて食べる。",
    "facts": [
     {
      "label": "どこで",
      "text": "アブドゥ・レストラン（町の中心）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ful+medames+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "abdu"
    ],
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "taameya",
    "name": "ターメイヤ（そら豆のコロッケ）",
    "local": {
     "text": "Ta'ameya",
     "lang": "ar",
     "roman": "Ta'ameya"
    },
    "body": "そら豆で作るエジプトのファラフェル。生のトマト・ゴマのペースト（タヒーナ）・ルッコラを添える。",
    "facts": [
     {
      "label": "どこで",
      "text": "アブドゥ・レストラン（町の中心）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ta%27ameya+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "abdu"
    ],
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "molokhiya",
    "name": "モロヘイヤのスープ",
    "local": {
     "text": "Molokhiya",
     "lang": "ar",
     "roman": "Molokhiya"
    },
    "body": "刻んだモロヘイヤ（ジュートの葉）を、にんにくとコリアンダーを炒めたものと煮る緑のスープ。鶏やうさぎを合わせることもある。モロヘイヤはシワの畑でも育てられている。",
    "facts": [
     {
      "label": "豚肉",
      "text": "鶏やうさぎを合わせる作りが書かれている。豚は書かれていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Molokhiya+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     },
     {
      "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
      "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "feteer",
    "name": "フェティール・メシャルテト（層のパイ）",
    "local": {
     "text": "Feteer meshaltet",
     "lang": "ar",
     "roman": "Feteer meshaltet"
    },
    "body": "薄く伸ばした生地を何層にも重ねて焼く、パイのようなパン。肉や野菜を挟んだおかず系と、甘い作りがある。",
    "facts": [
     {
      "label": "豚肉",
      "text": "肉の種類は出どころに書かれていない。店で確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Feteer+meshaltet+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-13",
     "scene": {
      "v": "DldXnHtl2RI",
      "t": 1410,
      "date": "2025-05-13"
     },
     "story": [
      "大好きなパン「フェターメシャレット」を買いました。パイ生地をぎゅっと練り込み、油たっぷりで窯で焼く、甘くないおかずパンです。"
     ]
    }
   },
   {
    "id": "eish",
    "name": "エイシュ・バラディ（ふくらむ丸いパン）",
    "local": {
     "text": "Eish baladi",
     "lang": "ar",
     "roman": "Eish baladi"
    },
    "body": "厚めで、中が空洞になるピタ。どの食事にも添えて、料理をすくったり、ケバブやファラフェルを包んだりする。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Eish+baladi+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "kofta",
    "name": "コフタとケバブ（炭火の串焼き）",
    "local": {
     "text": "Kofta & Kabab",
     "lang": "ar",
     "roman": "Kofta & Kabab"
    },
    "body": "羊や牛を炭で焼いた料理で、ムシュウィヤートと呼ばれる。",
    "facts": [
     {
      "label": "豚肉",
      "text": "羊と牛が多いと書かれている。店で確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kofta+%26+Kabab+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "pigeon",
    "name": "ハマーム・マフシー（鳩の詰め物）",
    "local": {
     "text": "Hamam mahshi",
     "lang": "ar",
     "roman": "Hamam mahshi"
    },
    "body": "鳩・鶏・鴨は、エジプトでよく食べる肉。シワのレストランの献立にも、詰め物をした鳩が載る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Hamam+mahshi+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "mahshi",
    "name": "マフシー（米を詰めた野菜）",
    "local": {
     "text": "Mahshi",
     "lang": "ar",
     "roman": "Mahshi"
    },
    "body": "米を詰めた野菜やぶどうの葉の料理。エジプト料理の代表の1つ。",
    "facts": [
     {
      "label": "豚肉",
      "text": "米と野菜の詰め物。肉が入る作りは出どころに書かれていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Mahshi+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "couscous",
    "name": "クスクス",
    "local": {
     "text": "Couscous",
     "lang": "ar",
     "roman": "Couscous"
    },
    "body": "シワの食堂の献立に、野菜の煮込み・肉・サラダと並んで載る。",
    "facts": [
     {
      "label": "どこで",
      "text": "アブドゥ・レストラン（町の中心）"
     },
     {
      "label": "豚肉",
      "text": "肉の種類は出どころに書かれていない。店で確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Couscous+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "abdu"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wanderlog「Siwa Restaurants, Cafés, and Shops」（2026年7月29日更新）",
      "url": "https://wanderlog.com/list/geoCategory/205561",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "hummus",
    "name": "フムスとサラダ（前菜）",
    "local": {
     "text": "Hummus",
     "lang": "ar",
     "roman": "Hummus"
    },
    "body": "エジプトの食事は、パンと一緒に、サラダ・フムス・チーズなどの前菜から始まる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Hummus+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "domiati",
    "name": "ドゥミヤーティ（白いチーズ）",
    "local": {
     "text": "Domiati",
     "lang": "ar",
     "roman": "Domiati"
    },
    "body": "エジプトでいちばん食べられている白いチーズ。エジプトのチーズ作りは第1王朝の時代までさかのぼる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Domiati+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "shawarma",
    "name": "シャワルマ（肉のそぎ切りを巻いたもの）",
    "local": {
     "text": "Shawarma",
     "lang": "ar",
     "roman": "Shawarma"
    },
    "body": "エジプトの屋台や食堂でよく見る、肉のそぎ切りを巻いた軽食。",
    "facts": [
     {
      "label": "豚肉",
      "text": "肉の種類は出どころに書かれていない。店で確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shawarma+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "dates",
    "name": "シワのデーツ",
    "local": {
     "text": "Dates",
     "lang": "ar",
     "roman": "Dates"
    },
    "body": "シワのナツメヤシの実。エジプトの生産のおよそ2%がシワでとれる。デーツ専門の店が、市場の広場のまわりにある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dates+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "sweets",
     "quick"
    ],
    "src": [
     {
      "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
      "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-11",
     "scene": {
      "v": "DldXnHtl2RI",
      "t": 95,
      "date": "2025-05-13"
     },
     "story": [
      "生のデーツを初めて見ました。ツヤツヤに光っていて、めちゃくちゃ甘かったです。1kgで75円ほど、500gなら50円ほどでした。"
     ]
    }
   },
   {
    "id": "stuffeddates",
    "name": "アーモンドやチョコを詰めたデーツ",
    "local": {
     "text": "Dates",
     "lang": "ar",
     "roman": "Dates"
    },
    "body": "普通のデーツのほかに、アーモンドやチョコレートを詰めたものも売られている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dates+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "sweets",
     "quick"
    ],
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "datecake",
    "name": "デーツとチョコレートのケーキ",
    "local": {
     "text": "Date chocolate cake",
     "lang": "ar",
     "roman": "Date chocolate cake"
    },
    "body": "シャーリーの入口の食堂のデザートとして、コナファとともに挙げられている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Date+chocolate+cake+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "olives",
    "name": "シワのオリーブ",
    "local": {
     "text": "Olives",
     "lang": "ar",
     "roman": "Olives"
    },
    "body": "シワはオリーブの産地で、1年の収穫は2万7,500トン。瓶詰めのオリーブも店に多い。",
    "facts": [
     {
      "label": "どこで",
      "text": "オラ・レストラン（ヤシの木ホテルの前）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Olives+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "ola"
    ],
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
      "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
      "seen": "2026-12-04"
     },
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-11",
     "scene": {
      "v": "cisSYeOGDUE",
      "t": 840,
      "date": "2025-05-11"
     },
     "story": [
      "瓶入りのオリーブは、あまり美味しくなくて、トルコのほうが美味しいと感じました。蓋が壊れていて、傾けると中の液体が全部出てきます。"
     ]
    }
   },
   {
    "id": "konafa",
    "name": "コナファ（細い麺の菓子）",
    "local": {
     "text": "Kunafa",
     "lang": "ar",
     "roman": "Kunafa"
    },
    "body": "細い麺状の生地にナッツやクリームを詰めた菓子。ラマダンの季節の定番でもある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kunafa+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "basbousa",
    "name": "バスブーサ（セモリナのケーキ）",
    "local": {
     "text": "Basbousa",
     "lang": "ar",
     "roman": "Basbousa"
    },
    "body": "セモリナ・砂糖・バター・ナッツで作る、エジプトの定番の菓子。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Basbousa+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "qatayef",
    "name": "カターイフ（ラマダンの菓子）",
    "local": {
     "text": "Qatayef",
     "lang": "ar",
     "roman": "Qatayef"
    },
    "body": "ラマダンに、日没の食事の席に出る菓子。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Qatayef+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "baklava",
    "name": "バクラワ（ナッツのパイ）",
    "local": {
     "text": "Baqlawa",
     "lang": "ar",
     "roman": "Baqlawa"
    },
    "body": "エジプトの人気の菓子。菓子の材料には、デーツ・はちみつ・アーモンドもよく使う。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Baqlawa+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "siwatea",
    "name": "シワの紅茶（赤いお茶）",
    "local": {
     "text": "Siwan tea",
     "lang": "ar",
     "roman": "Siwan tea"
    },
    "body": "砂漠のサファリでよく出る赤いお茶で、たいていのレストランにある。畑ではシワのスペアミントも育てられている。",
    "facts": [
     {
      "label": "どこで",
      "text": "ムフラ（家族のレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Siwan+tea+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "muhra"
    ],
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
      "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "tea",
    "name": "ミント入りの紅茶",
    "local": {
     "text": "Shai",
     "lang": "ar",
     "roman": "Shai"
    },
    "body": "紅茶はエジプトの国民的な飲み物で、ミントを足すのが人気。グラスに入れて出す。",
    "facts": [
     {
      "label": "どこで",
      "text": "ムフラ（家族のレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shai+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "muhra"
    ],
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "karkadeh",
    "name": "カルカデ（ハイビスカスのお茶）",
    "local": {
     "text": "Karkadeh",
     "lang": "ar",
     "roman": "Karkadeh"
    },
    "body": "ハイビスカスの萼のお茶。とても甘くして冷やして飲むことが多い。シワでもハイビスカスが育てられている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Karkadeh+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     },
     {
      "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
      "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "coffee",
    "name": "エジプトのコーヒー",
    "local": {
     "text": "Ahwa",
     "lang": "ar",
     "roman": "Ahwa"
    },
    "body": "小さなポットで煮出すトルコ風のコーヒー。砂糖の量を頼んで出してもらう。",
    "facts": [
     {
      "label": "どこで",
      "text": "テケイェット・エラミール（塩の床のレストランとカフェ）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ahwa+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "tekeyet"
    ],
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "juice",
    "name": "フレッシュジュース",
    "local": {
     "text": "Asir",
     "lang": "ar",
     "roman": "Asir"
    },
    "body": "カフェでは、果物の生ジュースを出す。さとうきびのジュース（アシール・アサブ）も人気。",
    "facts": [
     {
      "label": "どこで",
      "text": "クレオパトラの泉のまわりの店・テケイェット・エラミール（塩の床のレストランとカフェ）・アブドゥ・レストラン（町の中心）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Asir+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "cleoshops",
     "tekeyet",
     "abdu"
    ],
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-10",
     "scene": {
      "v": "x6s9FF_lNlI",
      "t": 1805,
      "date": "2025-05-10"
     },
     "story": [
      "デーツの生搾りジュースと、マンゴージュースを飲みました。マンゴージュースには、砂糖を入れてもらいました。"
     ]
    }
   },
   {
    "id": "sahlab",
    "name": "サハラブ（温かい甘い飲み物）",
    "local": {
     "text": "Sahlab",
     "lang": "ar",
     "roman": "Sahlab"
    },
    "body": "ミント・シナモン・しょうがなどのハーブティーと並んで、よく飲まれる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sahlab+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "tamrhindi",
    "name": "タムル・ヒンディ（タマリンドの冷たい飲み物）",
    "local": {
     "text": "Tamr hindi",
     "lang": "ar",
     "roman": "Tamr hindi"
    },
    "body": "夏によく飲む、酸っぱい冷たい飲み物。アラビア語の名前は「インドのデーツ」。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tamr+hindi+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "abdu",
    "name": "アブドゥ・レストラン（町の中心）",
    "what": "町の中心にある食堂で、毎日8時から1時まで。1人200〜400ポンド（2026年10月）。トマトのフール・ファラフェル・ミックスグリル・鶏のオリーブ煮・クスクス・ピザ・パスタが載っている（2026年7月）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Abdu+Restaurant+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Restaurant Guru「Abdu Restaurant」（2026年10月22日更新）",
      "url": "https://restaurantguru.com/mtam-abdh-Siwa-Oasis",
      "seen": "2026-12-04"
     },
     {
      "name": "Wanderlog「Siwa Restaurants, Cafés, and Shops」（2026年7月29日更新）",
      "url": "https://wanderlog.com/list/geoCategory/205561",
      "seen": "2026-12-04"
     }
    ],
    "roman": "Abdu Restaurant",
    "went": false
   },
   {
    "id": "ola",
    "name": "オラ・レストラン（ヤシの木ホテルの前）",
    "what": "中庭の席のあるレストランで、毎日12時から23時。1人200〜400ポンド（2026年9月）。献立には、鶏のオリーブ煮・ザクロの糖蜜の鶏・ローズマリーの鶏・スパゲッティ・朝食・ラクダ肉などが載っている（2026年7月）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=OLA+restaurant+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Restaurant Guru「OLA restaurant」（2026年9月24日更新）",
      "url": "https://restaurantguru.com/Ola-restaurant-Siwa-Oasis",
      "seen": "2026-12-04"
     },
     {
      "name": "Wanderlog「Siwa Restaurants, Cafés, and Shops」（2026年7月29日更新）",
      "url": "https://wanderlog.com/list/geoCategory/205561",
      "seen": "2026-12-04"
     }
    ],
    "roman": "OLA restaurant"
   },
   {
    "id": "muhra",
    "name": "ムフラ（家族のレストラン）",
    "what": "家族でやっているレストラン。魚介・カレーのほか、ミントティーが載っている（2026年7月）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Muhra+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Wanderlog「Siwa Restaurants, Cafés, and Shops」（2026年7月29日更新）",
      "url": "https://wanderlog.com/list/geoCategory/205561",
      "seen": "2026-12-04"
     },
     {
      "name": "Trip.com「Siwa Oasis Restaurant Travel Recommendation」（2026年）",
      "url": "https://sg.trip.com/moments/type-destination-siwa-oasis-19969-restaurant-2/",
      "seen": "2026-12-04"
     }
    ],
    "roman": "Muhra",
    "went": false
   },
   {
    "id": "tekeyet",
    "name": "テケイェット・エラミール（塩の床のレストランとカフェ）",
    "what": "床が塩でできたレストラン。小さな博物館もある。朝食・タジン・ジュース・デザートが並び、本物のエスプレッソマシンがある（2026年の旅行記）。毎日9時から24時、1人200〜400ポンド（2026年11月）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Tekeyet+Elamir+Restaurant+%26+Caf%C3%A9+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "Restaurant Guru「Tekeyet Elamir Restaurant & Café」（2026年11月15日更新）",
      "url": "https://restaurantguru.com/Tekyet-El-Amir-Coffe-and-Restaurant-Siwa-Oasis",
      "seen": "2026-12-04"
     }
    ],
    "roman": "Tekeyet Elamir Restaurant & Café",
    "went": false
   },
   {
    "id": "cleoshops",
    "name": "クレオパトラの泉のまわりの店",
    "what": "泉のまわりには店とレストランが並び、泉の前の小さな店ではスパゲッティとマンゴージュースが出る。みやげ物は、シャーリーの入口か泉のまわりがいちばん揃う（2026年の記事）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Cleopatra%27s+Spring+shops+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Trip.com「Siwa Oasis Restaurant Travel Recommendation」（2026年）",
      "url": "https://sg.trip.com/moments/type-destination-siwa-oasis-19969-restaurant-2/",
      "seen": "2026-12-04"
     }
    ],
    "roman": "Cleopatra's Spring shops",
    "km": 3.1
   }
  ],
  "map": {
   "mid": "1l7ZqqCOlznLj0-9AItgsCODZbr2iucw",
   "title": "シワ・オアシス｜食べたいもの",
   "ll": "29.2006,25.5347",
   "z": 13,
   "pins": 5
  }
 },
 "buy": {
  "items": [
   {
    "id": "dates",
    "name": "デーツ",
    "local": {
     "text": "Dates",
     "lang": "ar",
     "roman": "Dates"
    },
    "body": "シワのナツメヤシの実。デーツ専門の店が、市場の広場のまわりにある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dates+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
      "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-11",
     "scene": {
      "v": "cisSYeOGDUE",
      "t": 555,
      "date": "2025-05-11"
     },
     "story": [
      "デーツは、1kgで75円ほど。500gなら50円ほどでした。"
     ]
    }
   },
   {
    "id": "stuffeddates",
    "name": "詰め物のデーツ",
    "local": {
     "text": "Dates",
     "lang": "ar",
     "roman": "Dates"
    },
    "body": "アーモンドやチョコレートを詰めたデーツ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dates+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "olives",
    "name": "オリーブの瓶詰め",
    "local": {
     "text": "Olives",
     "lang": "ar",
     "roman": "Olives"
    },
    "body": "「シワ・オリーブ」と書かれた瓶詰めのオリーブの実が、みやげ物の通りに多く並ぶ。",
    "facts": [
     {
      "label": "どこで",
      "text": "シャーリーの入口のみやげ物通り・クレオパトラの泉のまわりの店"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Olives+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "shalimarket",
     "cleoshops"
    ],
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-11",
     "scene": {
      "v": "cisSYeOGDUE",
      "t": 640,
      "date": "2025-05-11"
     },
     "story": [
      "瓶入りのオリーブは、300円ほどで買いました。100粒ほど入っていて、3日では食べきれません。蓋が壊れていて、傾けると中の液体が全部出てきます。"
     ]
    }
   },
   {
    "id": "oliveoil",
    "name": "オリーブオイル",
    "local": {
     "text": "Olive oil",
     "lang": "ar",
     "roman": "Olive oil"
    },
    "body": "シワはオリーブの産地で、瓶入りのオイルも多く売られている。",
    "facts": [
     {
      "label": "どこで",
      "text": "シャーリーの入口のみやげ物通り・クレオパトラの泉のまわりの店"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Olive+oil+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "shalimarket",
     "cleoshops"
    ],
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
      "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "bathsalt",
    "name": "バスソルト",
    "local": {
     "text": "Bath salt",
     "lang": "ar",
     "roman": "Bath salt"
    },
    "body": "塩の池のあるシワらしく、バスソルトもたくさん売られている。",
    "facts": [
     {
      "label": "どこで",
      "text": "シャーリーの入口のみやげ物通り"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bath+salt+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "shalimarket"
    ],
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "embroidery",
    "name": "刺繍のもの",
    "local": {
     "text": "Embroidery",
     "lang": "ar",
     "roman": "Embroidery"
    },
    "body": "エジプトらしい刺繍のアイテム。シワの伝統の婚礼衣装は、赤・オレンジ・緑・黒の刺繍に、貝やビーズを飾る。",
    "facts": [
     {
      "label": "どこで",
      "text": "シャーリーの入口のみやげ物通り・クレオパトラの泉のまわりの店"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Embroidery+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "shalimarket",
     "cleoshops"
    ],
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "lamps",
    "name": "ランプ",
    "local": {
     "text": "Lamps",
     "lang": "ar",
     "roman": "Lamps"
    },
    "body": "ランプの店が、シャーリーの入口のみやげ物の通りに並ぶ。",
    "facts": [
     {
      "label": "どこで",
      "text": "シャーリーの入口のみやげ物通り"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lamps+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "places": [
     "shalimarket"
    ],
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "baskets",
    "name": "ヤシの葉のかご",
    "local": {
     "text": "Palm baskets",
     "lang": "ar",
     "roman": "Palm baskets"
    },
    "body": "ヤシの葉で編んだかごは、シワのみやげの定番。昔から、ヤシの葉の細工に飾りを施して織ってきた。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Palm+baskets+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "FAO GIAHS「Dates production System in Siwa Oasis, Egypt」",
      "url": "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "jewelry",
    "name": "ジュエリー",
    "local": {
     "text": "Jewelry",
     "lang": "ar",
     "roman": "Jewelry"
    },
    "body": "地元の工芸品やジュエリーが、人気のみやげ物に挙げられている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Jewelry+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "tealeaves",
    "name": "シワの茶葉",
    "local": {
     "text": "Siwan tea",
     "lang": "ar",
     "roman": "Siwan tea"
    },
    "body": "赤い茶葉と緑の茶葉が、デーツとオリーブの店で売られている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Siwan+tea+%D8%B3%D9%8A%D9%88%D8%A9&hl=ja",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikipedia「Egyptian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Egyptian_cuisine",
      "seen": "2026-12-04"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "shalimarket",
    "name": "シャーリーの入口のみやげ物通り",
    "what": "シャーリーの入口にみやげ物の通りがあり、刺繍・ランプ・バスソルト・瓶詰めのオリーブとオリーブオイルが並ぶ。夜9時ごろも開いている（2026年1月の記事）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Shali+souvenir+street+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     }
    ],
    "roman": "Shali souvenir street",
    "went": false
   },
   {
    "id": "cleoshops",
    "name": "クレオパトラの泉のまわりの店",
    "what": "泉のまわりには店とレストランが並び、泉の前の小さな店ではスパゲッティとマンゴージュースが出る。みやげ物は、シャーリーの入口か泉のまわりがいちばん揃う（2026年の記事）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Cleopatra%27s+Spring+shops+Siwa+Oasis&hl=ja",
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Trip.com「Siwa Oasis Restaurant Travel Recommendation」（2026年）",
      "url": "https://sg.trip.com/moments/type-destination-siwa-oasis-19969-restaurant-2/",
      "seen": "2026-12-04"
     }
    ],
    "roman": "Cleopatra's Spring shops",
    "km": 3.1,
    "went": false
   }
  ],
  "map": {
   "mid": "13Blz1qXGnIh8bE4gVdI-ccE8ARWpg2Q",
   "title": "シワ・オアシス｜買いたいもの",
   "ll": "29.1990,25.5342",
   "z": 13,
   "pins": 2
  }
 },
 "videos": {
  "streams": {
   "country": "egypt",
   "city": "シワ・オアシス"
  },
  "shorts": []
 },
 "basics": {
  "summary": [
   {
    "id": "season",
    "icon": "sun",
    "label": "旬の季節",
    "value": "11〜3月",
    "lead": "平年の最高気温が20〜26℃台",
    "to": "#guide-season"
   },
   {
    "id": "safety",
    "icon": "key",
    "label": "治安",
    "value": "レベル1",
    "lead": "外務省の危険情報（十分注意）",
    "to": "#guide-safety"
   },
   {
    "id": "budget",
    "icon": "wallet",
    "label": "1日の目安",
    "value": "食事50〜90ポンド",
    "lead": "自転車は1日60〜100ポンド",
    "to": "#budget"
   },
   {
    "id": "transit",
    "icon": "bus",
    "label": "移動",
    "value": "歩き・自転車",
    "lead": "砂漠は案内の人と行く",
    "to": "#guide-transit"
   }
  ],
  "guides": [
   {
    "id": "airport",
    "icon": "bus",
    "title": "シワへの行きかた",
    "lead": "カイロから夜行バスで約10時間",
    "parts": [
     {
      "h": "",
      "text": "カイロからもアレクサンドリアからも、西デルタ社のバスで行く。カイロのトゥルゴマン駅発は夜に出て、朝8時ごろ着き、550ポンド（約1,640円）ほど。"
     },
     {
      "h": "",
      "text": "アレクサンドリアのモハッラム・ベク駅からは、10時ごろ発で18時ごろ着。1日3便ほどで、夜10時発もある。320〜550ポンド（約950〜1,640円）。"
     },
     {
      "h": "",
      "text": "切符は、24〜48時間前に駅の窓口で買う。ネットの代行サイトは、窓口の2倍以上の値段のことがある。"
     },
     {
      "h": "",
      "text": "マルサ・マトルーフで乗り継ぐ方法もある。カイロやアレクサンドリアからマルサ・マトルーフまで約225ポンド（約670円）、マルサ・マトルーフからシワのミニバスは約120ポンド（約360円）で、満席になりしだい出る。"
     },
     {
      "h": "",
      "text": "マルサ・マトルーフを過ぎると警察の検問が多い。パスポートはすぐ出せるところに入れておく。"
     }
    ],
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "Siwawi「Prices」（2026年10月25日更新）",
      "url": "https://www.siwawi.com/en/prices",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-09",
     "scene": {
      "v": "jX6NIopOoLY",
      "t": 270,
      "date": "2025-05-09"
     },
     "story": [
      "カイロから深夜にバスに乗って、朝に着く予定が遅延を重ねて、約12時間かかりました。夜行バスは地元の人で満席で、首が取れそうになりながら寝たり起きたりでした。"
     ]
    }
   },
   {
    "id": "transit",
    "icon": "bike",
    "title": "町のなかの動きかた",
    "lead": "歩き・自転車・トゥクトゥク",
    "parts": [
     {
      "h": "",
      "text": "町はせまく、見どころの多くは歩き・自転車・トゥクトゥクで行ける。"
     },
     {
      "h": "",
      "text": "自転車は1日60〜100ポンド（約180〜300円）。宿か近くの店で借りる。"
     },
     {
      "h": "",
      "text": "トゥクトゥクは1台の値段で、塩湖やファトナス島への往復が250〜400ポンド（約750〜1,190円。待ち時間こみ）。乗る前に値段を決めておく。"
     },
     {
      "h": "",
      "text": "砂漠に入るには警察の許可が要る。町から車で10分ほどで砂漠に入り、入口で砂漠専門の運転手に代わる。自分の四輪駆動で入るのは、すすめられていない。"
     },
     {
      "h": "",
      "text": "四輪駆動の車は1日5,000ポンド（約14,900円）で、シワの町・マラキ・アブ・シュルーフのあたりまで行ける。シワの人の案内は1日1,500ポンド（約4,470円）。"
     }
    ],
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     },
     {
      "name": "Siwawi「Frequently Asked Questions」",
      "url": "https://www.siwawi.com/en/faqs",
      "seen": "2026-12-04"
     },
     {
      "name": "Siwawi「Prices」（2026年10月25日更新）",
      "url": "https://www.siwawi.com/en/prices",
      "seen": "2026-12-04"
     }
    ],
    "went": {
     "date": "2025-05-11",
     "scene": {
      "v": "cisSYeOGDUE",
      "t": 195,
      "date": "2025-05-11"
     },
     "story": [
      "車を持つ人は珍しいらしく、移動はバイクかトゥクトゥクの人が多いです。宿から大きなオアシスまでは、徒歩1時間ぐらい。夜に歩いて行くと、帰りに犬が鳴き出して怖かったです。"
     ]
    }
   },
   {
    "id": "pay",
    "icon": "currency",
    "title": "お金のこと",
    "lead": "通貨はポンド。ATM は2台だけ",
    "parts": [
     {
      "h": "",
      "text": "通貨はエジプトポンド（EGP）。1ポンドは約3.0円（2026年12月4日）。"
     },
     {
      "h": "",
      "text": "現金を持って行く。ATM は町に2台しかなく、よく止まる。"
     },
     {
      "h": "",
      "text": "ビル・ワヒドなど、国立公園の許可料が要る砂漠の場所がある。外国人は1人1日10ドル（約1,600円）。"
     },
     {
      "h": "",
      "text": "ホテルは1泊600〜900ポンド（約1,790〜2,680円）の安宿から、ふつうの宿は2人部屋1,600ポンドほど（約4,770円）。"
     }
    ],
    "src": [
     {
      "name": "ExchangeRate-API（エジプトポンドの為替レート。2026年12月4日）",
      "url": "https://open.er-api.com/v6/latest/EGP",
      "seen": "2026-12-04"
     },
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "Siwawi「Prices」（2026年10月25日更新）",
      "url": "https://www.siwawi.com/en/prices",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "sim",
    "icon": "sim",
    "title": "ネットと携帯",
    "lead": "宿の Wi-Fi は遅い。eSIM が安心",
    "parts": [
     {
      "h": "",
      "text": "シワのネットはあてにならない。ほとんどの宿の Wi-Fi は遅く、砂漠の風の日には切れる。"
     },
     {
      "h": "",
      "text": "町の中心とシャーリーの近くは、4G が思ったより安定している。自転車で塩湖のまわりを走るときの地図のために、自分の eSIM を用意しておくと安心。"
     }
    ],
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "safety",
    "icon": "firstaid",
    "title": "気をつけること",
    "lead": "服装と、病院の遠さに注意",
    "parts": [
     {
      "h": "",
      "text": "地元の人の多い町なので、肩と鎖骨の隠れる服と、ゆったりしたズボンで歩く。クレオパトラの泉では、水着の上にTシャツとズボンを着て入る。"
     },
     {
      "h": "",
      "text": "病院は小さい。大きな病気やけがは、カイロやアレクサンドリアまで10〜12時間かかる。保険に入っておく。"
     },
     {
      "h": "",
      "text": "エジプトでは、スリ・ひったくり・偽の警官などの詐欺が多く起きている。"
     },
     {
      "h": "",
      "text": "リビア国境に近いので、マラキなどでは軍に見学を止められることがある。リビア国境地帯は外務省がレベル3（渡航中止）にしている。"
     },
     {
      "h": "",
      "text": "軍や警察の施設の写真は、撮ってはいけない。人を撮るときは先に聞く。"
     }
    ],
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     },
     {
      "name": "外務省 海外安全ホームページ（エジプト 安全対策基礎データ。2025年8月13日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_094.html",
      "seen": "2026-12-04"
     },
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     },
     {
      "name": "外務省 海外安全ホームページ（エジプトの危険情報。2026年9月11日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pchazardspecificinfo_2026T082.html",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "id": "phrases",
    "icon": "phrase",
    "title": "アラビア語のひとこと",
    "lead": "ahlan（アハラン）＝こんにちは",
    "parts": [],
    "src": [
     {
      "name": "Wikivoyage「Egyptian Arabic phrasebook」",
      "url": "https://en.wikivoyage.org/wiki/Egyptian_Arabic_phrasebook",
      "seen": "2026-12-04"
     }
    ],
    "words": [
     {
      "local": {
       "text": "ahlan",
       "lang": "ar",
       "roman": "ahlan",
       "kana": "アハラン"
      },
      "jp": "こんにちは"
     },
     {
      "local": {
       "text": "es-salāmu `alēku",
       "lang": "ar",
       "roman": "es-salamu aleku",
       "kana": "アッサラーム・アレイコ"
      },
      "jp": "こんにちは（あらたまって）"
     },
     {
      "local": {
       "text": "SàbâH el khēr",
       "lang": "ar",
       "roman": "sabah el kher",
       "kana": "サバーフ・エル・ヘイル"
      },
      "jp": "おはようございます"
     },
     {
      "local": {
       "text": "shokràn",
       "lang": "ar",
       "roman": "shokran",
       "kana": "ショクラン"
      },
      "jp": "ありがとう"
     },
     {
      "local": {
       "text": "el `afw",
       "lang": "ar",
       "roman": "el afw",
       "kana": "エル・アフウ"
      },
      "jp": "どういたしまして"
     },
     {
      "local": {
       "text": "aywa",
       "lang": "ar",
       "roman": "aywa",
       "kana": "アイワ"
      },
      "jp": "はい"
     },
     {
      "local": {
       "text": "la",
       "lang": "ar",
       "roman": "la",
       "kana": "ラ"
      },
      "jp": "いいえ"
     },
     {
      "local": {
       "text": "men fàDlàk",
       "lang": "ar",
       "roman": "men fadlak",
       "kana": "ミン・ファドラク"
      },
      "jp": "お願いします（男性に）"
     },
     {
      "local": {
       "text": "ba`de eznak",
       "lang": "ar",
       "roman": "bade eznak",
       "kana": "バアデ・エズナク"
      },
      "jp": "すみません（男性に）"
     },
     {
      "local": {
       "text": "ma`as-salāma",
       "lang": "ar",
       "roman": "maa salama",
       "kana": "マアッサラーマ"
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
   "lead": "歩きやすいのは11〜3月",
   "parts": [
    {
     "h": "歩きやすい季節",
     "text": "平年の最高気温が20〜26℃台になるのは11〜3月。7〜8月は40℃を超える。"
    },
    {
     "h": "祝日",
     "text": "ラマダンの1か月は、シワの人の多くが店を閉めて家で過ごす。10月には、ダクルール山の麓にシワの人が集まるシヤーハ祭りがある。"
    },
    {
     "h": "時差",
     "text": "エジプトは東ヨーロッパ時間（UTC+2）で、日本より7時間遅い。4月の最終金曜から10月の最終木曜までは夏時間（UTC+3）で6時間遅い。"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Siwa Oasis」",
     "url": "https://en.wikipedia.org/wiki/Siwa_Oasis",
     "seen": "2026-12-04"
    },
    {
     "name": "Wikipedia「Time in Egypt」",
     "url": "https://en.wikipedia.org/wiki/Time_in_Egypt",
     "seen": "2026-12-04"
    }
   ]
  },
  "budget": {
   "rows": [],
   "tips": [],
   "days": [],
   "extras": [
    {
     "label": "自転車を借りる（1日）",
     "local": "60〜100ポンド",
     "yen": "180〜300円",
     "src": [
      {
       "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
       "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
       "seen": "2026-12-04"
      }
     ]
    },
    {
     "label": "トゥクトゥクの往復（塩湖・ファトナス島）",
     "local": "250〜400ポンド",
     "yen": "750〜1,190円",
     "src": [
      {
       "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
       "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
       "seen": "2026-12-04"
      }
     ]
    },
    {
     "label": "アモン神殿・死者の山の入場（外国人の大人）",
     "local": "120ポンド",
     "yen": "360円",
     "src": [
      {
       "name": "エジプト観光・考古省「Ticket prices for visiting Archaeological sites and Museums」（2024年11月5日版）",
       "url": "https://www.mota.gov.eg/media/5a2ja2iu/ticket-english-5-11-2024-1.pdf",
       "seen": "2026-12-04"
      }
     ]
    },
    {
     "label": "コシャリなどの食事",
     "local": "50〜90ポンド",
     "yen": "150〜270円",
     "src": [
      {
       "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
       "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
       "seen": "2026-12-04"
      }
     ]
    },
    {
     "label": "レストランの夕食",
     "local": "250〜400ポンド",
     "yen": "750〜1,190円",
     "src": [
      {
       "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
       "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
       "seen": "2026-12-04"
      }
     ]
    },
    {
     "label": "安宿の1泊",
     "local": "600〜900ポンド",
     "yen": "1,790〜2,680円",
     "src": [
      {
       "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
       "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
       "seen": "2026-12-04"
      }
     ]
    },
    {
     "label": "砂漠の泊まりのツアー（1〜2人で、1人あたり）",
     "local": "4,500ポンド",
     "yen": "13,400円",
     "src": [
      {
       "name": "Siwawi「Prices」（2026年10月25日更新）",
       "url": "https://www.siwawi.com/en/prices",
       "seen": "2026-12-04"
      }
     ]
    }
   ],
   "rate": "1ポンドは約3.0円。エジプトポンド（EGP）は変動相場で、円は1ユーロ＝58.33ポンド（2026年12月4日の ExchangeRate-API）と、1ユーロ＝173.95円（同じ日の欧州中央銀行の参照レート）で直した。",
   "rateSrc": [
    {
     "name": "ExchangeRate-API（エジプトポンドの為替レート。2026年12月4日）",
     "url": "https://open.er-api.com/v6/latest/EGP",
     "seen": "2026-12-04"
    },
    {
     "name": "欧州中央銀行（ユーロの参照レート。2026年12月4日）",
     "url": "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml",
     "seen": "2026-12-04"
    }
   ]
  },
  "pack": [
   {
    "icon": "coin",
    "label": "ポンドの現金をたっぷり",
    "why": "ATM は町に2台だけで、よく止まる。",
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "icon": "towel",
    "label": "水着と、上に着るTシャツとズボン",
    "why": "泉でも塩の池でも使う。",
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "icon": "shoes",
    "label": "ひものあるサンダル",
    "why": "塩の池のふちは結晶がとがっている。",
    "src": [
     {
      "name": "地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
      "url": "https://www.arukikata.co.jp/tokuhain/361271/",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "icon": "bottle",
    "label": "虫よけ",
    "why": "ファトナス島は虫が多い。",
    "src": [
     {
      "name": "Wikivoyage「Siwa」",
      "url": "https://en.wikivoyage.org/wiki/Siwa",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "icon": "passport",
    "label": "パスポート",
    "why": "マルサ・マトルーフを過ぎると、検問で見せる。",
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     }
    ]
   },
   {
    "icon": "firstaid",
    "label": "海外旅行の保険",
    "why": "大きな病院は、カイロかアレクサンドリアまで10〜12時間かかる。",
    "src": [
     {
      "name": "Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」",
      "url": "https://intothewildunknown.com/visit-siwa-oasis-independently/",
      "seen": "2026-12-04"
     }
    ]
   }
  ],
  "climate": {
   "months": [
    {
     "hi": 19.8,
     "lo": 6.1,
     "mm": 2.5
    },
    {
     "hi": 22.1,
     "lo": 7.3,
     "mm": 3.5
    },
    {
     "hi": 26.2,
     "lo": 10.9,
     "mm": 1.8
    },
    {
     "hi": 31.6,
     "lo": 14.8,
     "mm": 0.5
    },
    {
     "hi": 36.1,
     "lo": 19.3,
     "mm": 0.1
    },
    {
     "hi": 39.7,
     "lo": 22.6,
     "mm": 0.0
    },
    {
     "hi": 40.2,
     "lo": 24.3,
     "mm": 0.0
    },
    {
     "hi": 40.4,
     "lo": 24.6,
     "mm": 0.0
    },
    {
     "hi": 37.3,
     "lo": 21.8,
     "mm": 0.1
    },
    {
     "hi": 32.8,
     "lo": 17.2,
     "mm": 0.6
    },
    {
     "hi": 26.3,
     "lo": 12.1,
     "mm": 1.3
    },
    {
     "hi": 21.2,
     "lo": 7.8,
     "mm": 1.5
    }
   ],
   "note": "平均最高と平均最低。シワ（1961〜1990年の平年値。NOAA）",
   "src": [
    {
     "name": "Wikipedia「Siwa Oasis」",
     "url": "https://en.wikipedia.org/wiki/Siwa_Oasis",
     "seen": "2026-12-04"
    }
   ]
  },
  "help": {
   "calls": [
    {
     "num": "122",
     "label": "警察",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（エジプト 安全対策基礎データ。2025年8月13日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_094.html",
       "seen": "2026-12-04"
      }
     ]
    },
    {
     "num": "126",
     "label": "観光警察",
     "note": "観光地・ホテルでの被害",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（エジプト 安全対策基礎データ。2025年8月13日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_094.html",
       "seen": "2026-12-04"
      }
     ]
    },
    {
     "num": "123",
     "label": "救急",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（エジプト 安全対策基礎データ。2025年8月13日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_094.html",
       "seen": "2026-12-04"
      }
     ]
    },
    {
     "num": "180",
     "label": "消防",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（エジプト 安全対策基礎データ。2025年8月13日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_094.html",
       "seen": "2026-12-04"
      }
     ]
    }
   ],
   "embassy": {
    "name": "在エジプト日本国大使館（カイロ）",
    "address": "81 Corniche El Nil Street, Maadi, Cairo",
    "tel": "（市外局番02）2528-5910",
    "note": "日本の大使館はカイロにあり、シワからはとても遠い。パスポートをなくしたら、警察に届けてから大使館に連絡する。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Embassy+of+Japan+Cairo&hl=ja",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（エジプト 安全対策基礎データ。2025年8月13日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_094.html",
      "seen": "2026-12-04"
     }
    ]
   }
  }
 },
 "published": "2026-12-04",
 "updated": "2026-12-05",
 "hash": "ff986e2fddfeec65"
}
/* END GUIDE */;
