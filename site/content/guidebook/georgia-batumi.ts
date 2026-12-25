/**
 * バトゥミのガイドブック（`/travel/georgia/batumi`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/guide/georgia/batumi/guidebook.json`（骨組みと事実）・`compose.json`（組み立て）・`streams/YYYY/MM/*.facts.json`。
 * 直すならそちらを直して、`python3 python/guidebook_bake.py georgia/batumi` で焼き直す。
 * 一言の字と場面の秒は facts から写している（組み立てには、どの項目の一言かしか無い）。
 */
import type { Guidebook } from "./types";

export const BATUMI: Guidebook = /* BEGIN GUIDE */
{
 "country": "georgia",
 "city": "batumi",
 "name": "バトゥミ",
 "kicker": "ジョージア",
 "local": {
  "text": "ბათუმი",
  "lang": "ka",
  "roman": "Batumi"
 },
 "lead": "「黒海のラスベガス」と称えられた街",
 "cover": {
  "src": "/guide/georgia/batumi/photos/europe-square-batumi-147f3314-960.webp",
  "small": "/guide/georgia/batumi/photos/europe-square-batumi-147f3314-500.webp",
  "w": 960,
  "h": 640,
  "alt": "バトゥミのヨーロッパ広場",
  "kind": "photo",
  "credit": {
   "by": "Andrew Milligan sumo",
   "lic": "CC BY 2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Europe_Square,_Batumi.jpg"
  }
 },
 "title": "バトゥミ観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜ジョージア",
 "description": "ジョージアの黒海の港町バトゥミの観光ガイド。トビリシから鉄道で約4時間、ケーブルカーは往復39ラリ、植物園は25ラリ。見どころマップと、何日いるか、アジャルリ・ハチャプリの店まで。",
 "rate": {
  "unit": "ラリ",
  "yen": 62.59,
  "date": "2026-12-24"
 },
 "about": {
  "cards": [
   {
    "id": "vegas",
    "icon": "night",
    "q": "なぜ「黒海のラスベガス」？",
    "a": "経済は観光と賭け事が大きく、「黒海のラスベガス」と呼ばれる。2010年から高層ビルが次々に建った。",
    "src": [
     {
      "name": "Wikipedia「Batumi」",
      "url": "https://en.wikipedia.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "Trip.com「5月のジョージア：バトゥミ＆トビリシ」",
      "url": "https://jp.trip.com/moments/detail/batumi-20813-143629873/",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "alinino",
    "icon": "statue",
    "q": "なぜ像が動く？",
    "a": "アリとニノの像は、毎日19時に2人が近づいて、すれ違い、触れ合わない。小説の恋人が結ばれない運命を表す。",
    "src": [
     {
      "name": "Wikipedia「Ali and Nino (sculpture)」",
      "url": "https://en.wikipedia.org/wiki/Ali_and_Nino_(sculpture)",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "medea",
    "icon": "crown",
    "q": "なぜメデアの像？",
    "a": "メデアは、いまの西ジョージアにあたる古代のコルキスの王女。黄金の羊の毛皮を探すアルゴ船の物語に出てくる。",
    "src": [
     {
      "name": "Wikipedia「Statue of Medea」",
      "url": "https://en.wikipedia.org/wiki/Statue_of_Medea",
      "seen": "2026-12-11"
     }
    ]
   }
  ],
  "areas": [
   {
    "id": "medea",
    "name": "メデア女王像周辺",
    "color": "#ffd98a",
    "lead": "ヨーロッパ広場のメデア像のまわりに、聖母大聖堂・アルメニア教会・モスク・美術館が集まる旧市街",
    "see": [
     "europe",
     "medea",
     "cathedral",
     "mosque",
     "armenian",
     "synagogue",
     "artmuseum"
    ],
    "plan": [
     2,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Statue of Medea」",
      "url": "https://en.wikipedia.org/wiki/Statue_of_Medea",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Batumi」",
      "url": "https://en.wikipedia.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ევროპის მოედანი」",
      "url": "https://www.openstreetmap.org/way/96052551",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ღვთისმშობლის შობის სახელობის საკათედრო ტაძარი」",
      "url": "https://www.openstreetmap.org/way/96042368",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის წმინდა ქრისტეს სომხური ეკლესია」",
      "url": "https://www.openstreetmap.org/way/323039114",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის ცენტრალური მეჩეთი ორთა ჯამე」",
      "url": "https://www.openstreetmap.org/way/322848695",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ხელოვნების მუზეუმი」",
      "url": "https://www.openstreetmap.org/way/96037255",
      "seen": "2026-12-11"
     }
    ],
    "local": {
     "text": "ევროპის მოედანი",
     "lang": "ka",
     "roman": "Evropis moedani"
    }
   },
   {
    "id": "boulevard",
    "name": "バトゥミ大通り周辺",
    "color": "#bfe3d0",
    "lead": "海ぞいの大通りに、アルファベットタワー・アリとニノの像・灯台が並ぶ海岸",
    "see": [
     "boulevard",
     "alphabetic",
     "alinino",
     "fountain",
     "lighthouse"
    ],
    "plan": [
     1,
     2,
     2
    ],
    "src": [
     {
      "name": "Visit Batumi「Batumi Boulevard」",
      "url": "https://visitbatumi.com/en/blog/Batumi-Boulevard",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Alphabetic Tower」",
      "url": "https://en.wikipedia.org/wiki/Alphabetic_Tower",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის ბულვარი」",
      "url": "https://www.openstreetmap.org/node/11034197892",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ანბანის კოშკი」",
      "url": "https://www.openstreetmap.org/way/405852444",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ნინო და ალი」",
      "url": "https://www.openstreetmap.org/node/3583075496",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის შუქურა」",
      "url": "https://www.openstreetmap.org/way/1306367386",
      "seen": "2026-12-11"
     }
    ],
    "local": {
     "text": "ბათუმის ბულვარი",
     "lang": "ka",
     "roman": "Batumis bulvari"
    }
   },
   {
    "id": "park",
    "name": "5月6日公園周辺",
    "color": "#d9ccf5",
    "lead": "ヌリゲリ湖のある公園のまわりに、動物園のコーナーとイルカのショーの施設がある街の西側",
    "see": [
     "archaeo",
     "park6may",
     "dolphin"
    ],
    "plan": [
     2,
     2,
     1
    ],
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「6 მაისი პარკი」",
      "url": "https://www.openstreetmap.org/relation/3164797",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის დელფინარიუმი」",
      "url": "https://www.openstreetmap.org/way/96046853",
      "seen": "2026-12-11"
     }
    ],
    "local": {
     "text": "6 მაისი პარკი",
     "lang": "ka",
     "roman": "6 Maisi p'arki"
    }
   }
  ]
 },
 "todo": [
  {
   "id": "boulevard",
   "title": "黒海ぞいの大通りを歩きたい！",
   "lead": "約7kmの遊歩道を、海を見ながら",
   "what": "海岸ぞいに続くバトゥミ大通りを歩く。昼は家族連れと若者が遊び、夜は恋人たちとパーティーの人でにぎわう。ヤシの木とカフェ、長く続く大通りがバトゥミの魅力に挙げられている。",
   "how": "遊歩道は約7kmで、自転車道が通る。ビーチと、浜にも内陸側にもレストランとバーがある。",
   "time": "",
   "money": "",
   "tip": "安全な地域とされるが、スリに気をつける。",
   "route": "自転車の貸し出し（BatumVelo）で、浜ぞいを走ることもできる。",
   "see": [
    "boulevard",
    "alphabetic",
    "lighthouse"
   ],
   "src": [
    {
     "name": "Visit Batumi「Batumi Boulevard」",
     "url": "https://visitbatumi.com/en/blog/Batumi-Boulevard",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Batumi」",
     "url": "https://en.wikivoyage.org/wiki/Batumi",
     "seen": "2026-12-11"
    },
    {
     "name": "Trip.com「5月のジョージア：バトゥミ＆トビリシ」",
     "url": "https://jp.trip.com/moments/detail/batumi-20813-143629873/",
     "seen": "2026-12-11"
    }
   ],
   "went": {
    "date": "2025-10-17",
    "scene": {
     "v": "hJHBl9gsvfw",
     "t": 4080,
     "date": "2025-10-17"
    },
    "story": [
     "海沿いの石浜で、晴れそうな日は毎日、夕日を見ていました。海に沈む夕日を見られる場所は、珍しいと思います。"
    ],
    "more": {
     "href": "/travel/georgia/batumi/sunset",
     "title": "バトゥミの黒海の夕日を見に通った【2025年10月】"
    }
   }
  },
  {
   "id": "alinino",
   "title": "動くアリとニノの像を見たい！",
   "lead": "毎日19時、2人の像が近づいて、すれ違う",
   "what": "海辺に立つ、アリとニノの動く像を見る。2人は小説『アリとニノ』の恋人で、結ばれないまま別れる。像は毎日ゆっくり近づいて、すれ違う。バトゥミの象徴のひとつ。ただし小説の舞台がバトゥミなわけではない。",
   "how": "毎日19時から、2つの像が互いに向かって動き、ネオンで照らされる。",
   "time": "動くのは約10分。",
   "money": "",
   "tip": "",
   "route": "",
   "see": [
    "alinino",
    "alphabetic"
   ],
   "src": [
    {
     "name": "Wikipedia「Ali and Nino (sculpture)」",
     "url": "https://en.wikipedia.org/wiki/Ali_and_Nino_(sculpture)",
     "seen": "2026-12-11"
    }
   ]
  },
  {
   "id": "fountain",
   "title": "音楽に合わせて踊る噴水を見たい！",
   "lead": "夜に、噴水が音楽にのって動く",
   "what": "海ぞいの古い大通りの入口で、夜の音楽噴水のショーを見る。夜、噴水が音楽に合わせて動く、見ごたえのある見せもの。",
   "how": "大通りの中央の入口、ニノシュヴィリ通りの側にある。新しい大通りのアルダガニ湖の噴水とは別のもの。ジョージア国家観光局の案内は、ヨーロッパ広場にも踊る噴水があると書いている。",
   "time": "アジャラ観光局の案内は20〜23時。ジョージア国家観光局の案内は21時〜翌2時で、1時間ごとに約30分踊る。",
   "money": "",
   "tip": "海ぞいの大通りの夜は、にぎわう。スリには気をつける。",
   "route": "",
   "see": [
    "fountain",
    "europe"
   ],
   "src": [
    {
     "name": "アジャラ観光局（Visit Ajara）「Dancing Fountains (Old Boulevard)」",
     "url": "https://visitajara.com/en/sights/170",
     "seen": "2026-12-24"
    },
    {
     "name": "Wikivoyage「Batumi」",
     "url": "https://en.wikivoyage.org/wiki/Batumi",
     "seen": "2026-12-11"
    },
    {
     "name": "アジャラ観光局（Visit Ajara）「Dancing Fountains (New Boulevard)」",
     "url": "https://visitajara.com/en/sights/171",
     "seen": "2026-12-24"
    },
    {
     "name": "ジョージア国家観光局（georgia.travel）「Dancing fountains」",
     "url": "https://georgia.travel/family-attractions/dancing-fountains-a-landmark-of-batumi",
     "seen": "2026-12-24"
    }
   ],
   "went": {
    "date": "2025-11-11",
    "scene": {
     "v": "B-HpGmWTtgA",
     "t": 2790,
     "date": "2025-11-11"
    },
    "story": [
     "夜は、噴水が音楽に合わせて踊ります。最初はジャズのような心地いい音楽で、そのあと噴水が激しくなって、水しぶきが飛んできました。"
    ],
    "more": {
     "href": "/travel/georgia/batumi/night",
     "title": "ヨーロッパ広場と、噴水ショーと観覧車の夜【2025年11月】"
    }
   }
  },
  {
   "id": "cablecar",
   "title": "ロープウェイで街と海を見下ろしたい！",
   "lead": "標高約250mの丘へ、まっすぐ上る",
   "what": "アルゴ・ケーブルカーで近くの丘に上り、街と海岸線を見渡す。丘の上から、街と海岸線を一望できる。夜の眺めがいいとされる。",
   "how": "標高約250mの丘まで、まっすぐ上る。片道は約15分。",
   "time": "公式の案内は11〜20時。アジャラ観光局の案内は10〜22時。",
   "money": "往復で大人39ラリ（約2,440円）、子ども9ラリ（約560円）。",
   "tip": "",
   "route": "丘の上にレストランがある。",
   "see": [
    "cablecar"
   ],
   "src": [
    {
     "name": "Trip.com「5月のジョージア：バトゥミ＆トビリシ」",
     "url": "https://jp.trip.com/moments/detail/batumi-20813-143629873/",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Batumi」",
     "url": "https://en.wikivoyage.org/wiki/Batumi",
     "seen": "2026-12-11"
    },
    {
     "name": "アルゴ・ケーブルカー公式「FAQ」",
     "url": "https://argo-batumi.ge/en/faq",
     "seen": "2026-12-24"
    },
    {
     "name": "アジャラ観光局（Visit Ajara）「Cable car Argo」",
     "url": "https://visitajara.com/en/entertainments/128",
     "seen": "2026-12-24"
    },
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-11"
    }
   ]
  },
  {
   "id": "botanical",
   "title": "植物園で黒海を見ながら歩きたい！",
   "lead": "旧ソ連でも最大級、緑の岬の植物園",
   "what": "市の北にある緑の岬のバトゥミ植物園を歩く。広さ108ヘクタールで、旧ソ連でも最大級。丘と谷が海ぞいに続き、遊歩道から海が見渡せる。",
   "how": "バトゥミの北9kmにある。市バスの10番か10a番で約30分。",
   "time": "見て回るのに2〜3時間。アジャラ観光局の案内は9〜20時、2026年2月の旅行ガイドでは17時30分まで。",
   "money": "入場料は、外国人は25ラリ（約1,560円）。",
   "tip": "季節ごとの展示がある。",
   "route": "",
   "see": [
    "botanical"
   ],
   "src": [
    {
     "name": "Wikipedia「Batumi Botanical Garden」",
     "url": "https://en.wikipedia.org/wiki/Batumi_Botanical_Garden",
     "seen": "2026-12-11"
    },
    {
     "name": "Trip.com「5月のジョージア：バトゥミ＆トビリシ」",
     "url": "https://jp.trip.com/moments/detail/batumi-20813-143629873/",
     "seen": "2026-12-11"
    },
    {
     "name": "Wander-Lush「Batumi Botanical Garden」（2026年2月7日更新）",
     "url": "https://wander-lush.org/batumi-botanical-garden/",
     "seen": "2026-12-24"
    },
    {
     "name": "アジャラ観光局（Visit Ajara）「Batumi Botanical Garden」",
     "url": "https://visitajara.com/en/sights/3",
     "seen": "2026-12-24"
    },
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-11"
    }
   ]
  },
  {
   "id": "makhuntseti",
   "title": "タマル女王の橋と滝へ半日で出かけたい！",
   "lead": "12世紀の石橋の下を、滝の水が流れる",
   "what": "マフンツェティの石橋（タマル女王の橋）と滝へ出かける。12世紀の石橋と、近くの滝。半日の遠出にいい。夏は、橋から水に飛びこむ人がいる。タオルを持っていくとよい。",
   "how": "バトゥミのバスステーションから、ケダ行きのバスで行く。",
   "time": "",
   "money": "",
   "tip": "",
   "route": "滝の裏から上るザダ・マフンツェティ発の、4〜6時間のハイキングもある。",
   "see": [
    "makhuntseti",
    "mtirala"
   ],
   "src": [
    {
     "name": "Wikivoyage「Batumi」",
     "url": "https://en.wikivoyage.org/wiki/Batumi",
     "seen": "2026-12-11"
    },
    {
     "name": "Trip.com「5月のジョージア：バトゥミ＆トビリシ」",
     "url": "https://jp.trip.com/moments/detail/batumi-20813-143629873/",
     "seen": "2026-12-11"
    }
   ]
  },
  {
   "id": "adjaruli",
   "title": "アジャルリ・ハチャプリを食べたい！",
   "lead": "舟の形のチーズのパン。本場のアジャラで",
   "what": "アジャラ地方の名物、舟の形のアジャルリ・ハチャプリを食べる。海に面したアジャラらしく、舟と海と太陽を表すとされる。バトゥミの地元の名物が、アジャルリ・ハチャプリ（ヴァイキングの船に似た形）と、ロビアニ（豆のパン）。",
   "how": "2026年12月11日に見た Wolt の品書きに、ドヴェリ・アンバリ・アラヴェルディ・スプラ・ティフリスの店が載せている。",
   "time": "",
   "money": "ドヴェリ・アンバリの品書きでは18ラリ（約1,130円）。",
   "tip": "真ん中の卵黄とバターをチーズと混ぜて、縁のパンをちぎってつけて食べる。",
   "route": "",
   "see": [],
   "src": [
    {
     "name": "Wikipedia「Khachapuri」",
     "url": "https://en.wikipedia.org/wiki/Khachapuri",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Batumi」",
     "url": "https://en.wikivoyage.org/wiki/Batumi",
     "seen": "2026-12-11"
    },
    {
     "name": "Wolt「Dzveli Ambari」（バトゥミ）",
     "url": "https://wolt.com/en/geo/batumi/restaurant/dzveli-ambari",
     "seen": "2026-12-11"
    },
    {
     "name": "Wolt「Alaverdi」（バトゥミ）",
     "url": "https://wolt.com/en/geo/batumi/restaurant/alaverdi1",
     "seen": "2026-12-11"
    },
    {
     "name": "Wolt「Restaurant Supra」（バトゥミ）",
     "url": "https://wolt.com/en/geo/batumi/restaurant/restaurant-supra",
     "seen": "2026-12-11"
    },
    {
     "name": "Wolt「Restaurant Tiflis」（バトゥミ）",
     "url": "https://wolt.com/en/geo/batumi/restaurant/restaurant-tiflis",
     "seen": "2026-12-11"
    },
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-11"
    }
   ],
   "eat": [
    "adjaruli",
    "imeruli",
    "megruli"
   ]
  },
  {
   "id": "gonio",
   "title": "ゴニオ要塞まで足をのばしたい！",
   "lead": "ローマ時代の城壁が、黒海のそばに残る",
   "what": "バトゥミの南のゴニオ要塞へ行く。ローマ時代の要塞で、最初の記録は1世紀の博物学者プリニウスの『博物誌』にある。海辺にあって、景色のよい廃墟とされる。",
   "how": "バトゥミから約12km。ミニバスの16番・20番・33番・88番が通る。サルピ行きのバスなら、運転手にゴニオで降りると伝える。",
   "time": "10〜17時。",
   "money": "入場料は、外国人は15ラリ（約940円）。",
   "tip": "",
   "route": "さらに南4kmがトルコとの国境。",
   "see": [
    "gonio"
   ],
   "src": [
    {
     "name": "Wikipedia「Gonio (fortress)」",
     "url": "https://en.wikipedia.org/wiki/Gonio_(fortress)",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Batumi」",
     "url": "https://en.wikivoyage.org/wiki/Batumi",
     "seen": "2026-12-11"
    },
    {
     "name": "アジャラ観光局（Visit Ajara）「Gonio Apsaros Fortress」",
     "url": "https://visitajara.com/en/sights/189",
     "seen": "2026-12-24"
    },
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-11"
    }
   ]
  }
 ],
 "see": {
  "items": [
   {
    "id": "europe",
    "name": "ヨーロッパ広場",
    "local": {
     "text": "ევროპის მოედანი",
     "lang": "ka",
     "roman": "Evropis moedani"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/batumi/photos/europe-square-batumi-147f3314-960.webp",
     "small": "/guide/georgia/batumi/photos/europe-square-batumi-147f3314-500.webp",
     "w": 960,
     "h": 640,
     "alt": "バトゥミのヨーロッパ広場",
     "kind": "photo",
     "credit": {
      "by": "Andrew Milligan sumo",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Europe_Square,_Batumi.jpg"
     }
    },
    "body": "街なかの広場。コルキスの王女メデアの像が建つ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Europe+Square+Batumi",
    "todo": [
     "fountain"
    ],
    "src": [
     {
      "name": "Wikipedia「Statue of Medea」",
      "url": "https://en.wikipedia.org/wiki/Statue_of_Medea",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Batumi」",
      "url": "https://en.wikipedia.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ევროპის მოედანი」",
      "url": "https://www.openstreetmap.org/way/96052551",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Europe_Square,_Batumi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-11-11",
     "scene": {
      "v": "B-HpGmWTtgA",
      "t": 2550,
      "date": "2025-11-11"
     },
     "story": [
      "夜、ライトアップを見に出かけました。ジョージアで一番好きな場所です。9月に見た建物は、チェコ・ドイツ・フランスを混ぜたようでした。"
     ],
     "more": {
      "href": "/travel/georgia/batumi/night",
      "title": "ヨーロッパ広場と、噴水ショーと観覧車の夜【2025年11月】"
     },
     "say": "やっぱヨーロッパって名前つくだけでかっこいいな。"
    },
    "geo": {
     "lat": 41.650992,
     "lon": 41.636074
    },
    "area": "medea"
   },
   {
    "id": "medea",
    "name": "メデア像",
    "local": {
     "text": "მედეას ქანდაკება",
     "lang": "ka",
     "roman": "Medeas kandakeba"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/batumi/photos/1071-kaukasus-2014-georgien-batu-b90e28f5-960.webp",
     "small": "/guide/georgia/batumi/photos/1071-kaukasus-2014-georgien-batu-b90e28f5-500.webp",
     "w": 960,
     "h": 316,
     "alt": "ヨーロッパ広場とメデア像（バトゥミ）",
     "kind": "photo",
     "credit": {
      "by": "Uwe Brodrecht",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:1071_-_Kaukasus_2014_-_Georgien_-_Batumi_(16728246174).jpg"
     }
    },
    "body": "コルキスの王女メデアが黄金の羊の毛皮を掲げる像。ジョージアの建築家・彫刻家ダヴィト・フマラゼの作で、2007年7月6日に除幕された。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Medea+Statue+Batumi",
    "src": [
     {
      "name": "Wikipedia「Statue of Medea」",
      "url": "https://en.wikipedia.org/wiki/Statue_of_Medea",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მედეას ქანდაკება」",
      "url": "https://www.openstreetmap.org/node/960164372",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:1071_-_Kaukasus_2014_-_Georgien_-_Batumi_(16728246174).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.651222,
     "lon": 41.636482
    },
    "area": "medea"
   },
   {
    "id": "boulevard",
    "name": "バトゥミ大通り（海沿いの遊歩道）",
    "local": {
     "text": "ბათუმის ბულვარი",
     "lang": "ka",
     "roman": "Batumis bulvari"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/batumi/photos/batumi-boulevard-alley-a401d370-960.webp",
     "small": "/guide/georgia/batumi/photos/batumi-boulevard-alley-a401d370-500.webp",
     "w": 960,
     "h": 640,
     "alt": "並木と遊歩道が続くバトゥミ大通り",
     "kind": "photo",
     "credit": {
      "by": "Sosotedrd",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Batumi_Boulevard_Alley.jpg"
     }
    },
    "body": "海岸ぞいに続く長さ約7kmの遊歩道。自転車道があり、ビーチと、浜にも内陸側にもレストランとバーが並ぶ。",
    "facts": [
     {
      "label": "浜",
      "text": "砂浜ではなく、石と小石の浜"
     },
     {
      "label": "注意",
      "text": "安全な地域とされるが、スリに気をつける"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Boulevard+Park",
    "todo": [
     "boulevard"
    ],
    "src": [
     {
      "name": "Visit Batumi「Batumi Boulevard」",
      "url": "https://visitbatumi.com/en/blog/Batumi-Boulevard",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "Loudavým krokem「バトゥミ旅行ガイド」（2026年11月18日更新）",
      "url": "https://loudavymkrokem.cz/ja/batumi-georgia-travel-guide/",
      "seen": "2026-12-24"
     },
     {
      "name": "Wander-Lush「Things to Do in Batumi」（2026年2月7日更新）",
      "url": "https://wander-lush.org/things-to-do-in-batumi-georgia/",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「ბათუმის ბულვარი」",
      "url": "https://www.openstreetmap.org/node/11034197892",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Batumi_Boulevard_Alley.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-10-17",
     "scene": {
      "v": "hJHBl9gsvfw",
      "t": 4080,
      "date": "2025-10-17"
     },
     "story": [
      "海沿いの石浜で、晴れそうな日は毎日、夕日を見ていました。海に沈む夕日を見られる場所は、珍しいと思います。"
     ],
     "more": {
      "href": "/travel/georgia/batumi/sunset",
      "title": "バトゥミの黒海の夕日を見に通った【2025年10月】"
     }
    },
    "geo": {
     "lat": 41.653612,
     "lon": 41.634536
    },
    "area": "boulevard"
   },
   {
    "id": "alphabetic",
    "name": "アルファベットタワー",
    "local": {
     "text": "ანბანის კოშკი",
     "lang": "ka",
     "roman": "Anbanis k'osh'ki"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/batumi/photos/alphabet-tower-batumi-95e12c69-960.webp",
     "small": "/guide/georgia/batumi/photos/alphabet-tower-batumi-95e12c69-500.webp",
     "w": 960,
     "h": 640,
     "alt": "ジョージア文字を並べた、らせん形のアルファベットタワー",
     "kind": "photo",
     "credit": {
      "by": "Andrew Milligan sumo",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Alphabet_Tower,_Batumi.jpg"
     }
    },
    "body": "高さ130mの塔。DNAの二重らせんの形に、ジョージア文字33字（1字4m、アルミ製）を2本の帯で並べた。真ん中に頂上へ上るエレベーターがあり、てっぺんに銀の大きな球がある。",
    "facts": [
     {
      "label": "入場",
      "text": "5〜20ラリ（約310〜1,250円）"
     },
     {
      "label": "時間",
      "text": "10〜24時"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Alphabetic+Tower+Batumi",
    "src": [
     {
      "name": "Wikipedia「Alphabetic Tower」",
      "url": "https://en.wikipedia.org/wiki/Alphabetic_Tower",
      "seen": "2026-12-11"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Alphabetic Tower」",
      "url": "https://visitajara.com/en/sights/197",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ანბანის კოშკი」",
      "url": "https://www.openstreetmap.org/way/405852444",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Alphabet_Tower,_Batumi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.655963,
     "lon": 41.63935
    },
    "area": "boulevard"
   },
   {
    "id": "alinino",
    "name": "アリとニノの像",
    "local": {
     "text": "ნინო და ალი",
     "lang": "ka",
     "roman": "Nino da Ali"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/batumi/photos/ali-and-nino-1-603b15a5-960.webp",
     "small": "/guide/georgia/batumi/photos/ali-and-nino-1-603b15a5-500.webp",
     "w": 960,
     "h": 640,
     "alt": "海辺に立つ、アリとニノの像",
     "kind": "photo",
     "credit": {
      "by": "ElxanQəniyev",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Ali_and_Nino_(1).jpg"
     }
    },
    "body": "海辺に立つ、タマル・クヴェシタゼの動く像（2010年設置）。毎日19時から2人の像が歩み寄り、ネオンで照らされ、すれ違って、触れ合わない。約10分。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ali+and+Nino+statue+Batumi",
    "todo": [
     "alinino"
    ],
    "src": [
     {
      "name": "Wikipedia「Ali and Nino (sculpture)」",
      "url": "https://en.wikipedia.org/wiki/Ali_and_Nino_(sculpture)",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ნინო და ალი」",
      "url": "https://www.openstreetmap.org/node/3583075496",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Ali_and_Nino_(1).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.655576,
     "lon": 41.643066
    },
    "area": "boulevard"
   },
   {
    "id": "fountain",
    "name": "音楽噴水（踊る噴水）",
    "local": {
     "text": "მოცეკვავე შადრევანი",
     "lang": "ka",
     "roman": "Motsekvave shadrevani"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/batumi/photos/dancing-fountain-batumi-20f4d2b5-960.webp",
     "small": "/guide/georgia/batumi/photos/dancing-fountain-batumi-20f4d2b5-500.webp",
     "w": 960,
     "h": 640,
     "alt": "夜に光る、バトゥミの踊る噴水",
     "kind": "photo",
     "credit": {
      "by": "Daniel-tbs",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Dancing_Fountain,_Batumi.jpg"
     }
    },
    "body": "海ぞいの古い大通りの、中央の入口にある。夜、音楽に合わせて噴水が動く。新しい大通りのアルダガニ湖にも、別の踊る噴水がある。ジョージア国家観光局の案内は、ヨーロッパ広場にも踊る噴水があると書いている。",
    "facts": [
     {
      "label": "時間",
      "text": "アジャラ観光局の案内は20〜23時。ジョージア国家観光局の案内は21時〜翌2時で、1時間ごとに約30分"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dancing+Fountains+Old+Boulevard+Batumi",
    "todo": [
     "fountain"
    ],
    "src": [
     {
      "name": "アジャラ観光局（Visit Ajara）「Dancing Fountains (Old Boulevard)」",
      "url": "https://visitajara.com/en/sights/170",
      "seen": "2026-12-24"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Dancing Fountains (New Boulevard)」",
      "url": "https://visitajara.com/en/sights/171",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国家観光局（georgia.travel）「Dancing fountains」",
      "url": "https://georgia.travel/family-attractions/dancing-fountains-a-landmark-of-batumi",
      "seen": "2026-12-24"
     },
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მოცეკვავე შადრევანი」",
      "url": "https://www.openstreetmap.org/way/82490627",
      "seen": "2026-12-24"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Dancing_Fountain,_Batumi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-11-11",
     "scene": {
      "v": "B-HpGmWTtgA",
      "t": 2790,
      "date": "2025-11-11"
     },
     "story": [
      "夜は、噴水が音楽に合わせて踊ります。最初はジャズのような心地いい音楽で、そのあと噴水が激しくなって、水しぶきが飛んできました。"
     ],
     "more": {
      "href": "/travel/georgia/batumi/night",
      "title": "ヨーロッパ広場と、噴水ショーと観覧車の夜【2025年11月】"
     }
    },
    "geo": {
     "lat": 41.654082,
     "lon": 41.63528
    },
    "area": "boulevard"
   },
   {
    "id": "cablecar",
    "name": "アルゴ・ケーブルカー",
    "local": {
     "text": "საბაგირო \"არგო\"",
     "lang": "ka",
     "roman": "Sabagiro \"Argo\""
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/batumi/photos/argo-cable-car-batumi-5115478835-c156240f-960.webp",
     "small": "/guide/georgia/batumi/photos/argo-cable-car-batumi-5115478835-c156240f-500.webp",
     "w": 960,
     "h": 640,
     "alt": "丘へ上るアルゴ・ケーブルカーのゴンドラ",
     "kind": "photo",
     "credit": {
      "by": "Andrew Milligan sumo",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Argo_Cable_Car,_Batumi_(51154788359).jpg"
     }
    },
    "body": "標高約250mの近くの丘へ、まっすぐ上るロープウェイ。丘の上にレストランがあり、夜の眺めがいいとされる。",
    "facts": [
     {
      "label": "運賃",
      "text": "往復で大人39ラリ（約2,440円）、子ども9ラリ（約560円）"
     },
     {
      "label": "時間",
      "text": "公式の案内は11〜20時、アジャラ観光局の案内は10〜22時。片道は約15分"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Argo+Cable+Car",
    "todo": [
     "cablecar"
    ],
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "アルゴ・ケーブルカー公式「FAQ」",
      "url": "https://argo-batumi.ge/en/faq",
      "seen": "2026-12-24"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Cable car Argo」",
      "url": "https://visitajara.com/en/entertainments/128",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「საბაგირო \"არგო\"」",
      "url": "https://www.openstreetmap.org/way/247589783",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Argo_Cable_Car,_Batumi_(51154788359).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.636619,
     "lon": 41.650879
    }
   },
   {
    "id": "cathedral",
    "name": "聖母大聖堂",
    "local": {
     "text": "ღვთისმშობლის შობის სახელობის საკათედრო ტაძარი",
     "lang": "ka",
     "roman": "Ghvtismshoblis shobis sakhelobis sak'atedro t'adzari"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/batumi/photos/batumi-cathedral-of-the-mother-o-0695ea66-960.webp",
     "small": "/guide/georgia/batumi/photos/batumi-cathedral-of-the-mother-o-0695ea66-500.webp",
     "w": 960,
     "h": 638,
     "alt": "尖塔が空へのびるバトゥミの聖母大聖堂",
     "kind": "photo",
     "credit": {
      "by": "Andrzej Wójtowicz from Poznań, Poland",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Batumi_-_Cathedral_of_the_Mother_of_God_(9461088340).jpg"
     }
    },
    "body": "ジョージア正教の大聖堂。1898〜1903年にカトリック教会として建てた、ゴシック・リバイバルの建物。ソ連の時代は高電圧の研究室になり、1989年に正教会へ移された。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Cathedral+of+the+Mother+of+God",
    "src": [
     {
      "name": "Wikipedia「Batumi Cathedral of the Mother of God」",
      "url": "https://en.wikipedia.org/wiki/Batumi_Cathedral_of_the_Mother_of_God",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ღვთისმშობლის შობის სახელობის საკათედრო ტაძარი」",
      "url": "https://www.openstreetmap.org/way/96042368",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Batumi_-_Cathedral_of_the_Mother_of_God_(9461088340).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.646285,
     "lon": 41.638567
    },
    "area": "medea"
   },
   {
    "id": "mosque",
    "name": "バトゥミ中央モスク（オルタ・ジャメ）",
    "local": {
     "text": "ბათუმის ცენტრალური მეჩეთი ორთა ჯამე",
     "lang": "ka",
     "roman": "Batumis tsentraluri mecheti Orta Jame"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/batumi/photos/batumi-central-mosque-georgia-51-0399bbbf-960.webp",
     "small": "/guide/georgia/batumi/photos/batumi-central-mosque-georgia-51-0399bbbf-500.webp",
     "w": 960,
     "h": 640,
     "alt": "バトゥミ中央モスクの正面",
     "kind": "photo",
     "credit": {
      "by": "Andrew Milligan sumo",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Batumi_Central_Mosque,_Georgia_(51312186964).jpg"
     }
    },
    "body": "1866年に、アジャラの貴族ハンシアシヴィリ家が建てさせたモスク。両側に建っていた2つのモスクはのちに壊され、「間のモスク（オルタ・ジャメ）」と呼ばれる。ソ連の時代は軍の倉庫だった。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Central+Mosque",
    "src": [
     {
      "name": "Wikipedia「Batumi Mosque」",
      "url": "https://en.wikipedia.org/wiki/Batumi_Mosque",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის ცენტრალური მეჩეთი ორთა ჯამე」",
      "url": "https://www.openstreetmap.org/way/322848695",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Batumi_Central_Mosque,_Georgia_(51312186964).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.648685,
     "lon": 41.643775
    },
    "area": "medea"
   },
   {
    "id": "armenian",
    "name": "アルメニア教会（救世主キリスト教会）",
    "local": {
     "text": "ბათუმის წმინდა ქრისტეს სომხური ეკლესია",
     "lang": "ka",
     "roman": "Batumis ts'minda k'ristes somkhuri ek'lesia"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/batumi/photos/batumi-armenian-church-3-d0ff2b1d-960.webp",
     "small": "/guide/georgia/batumi/photos/batumi-armenian-church-3-d0ff2b1d-500.webp",
     "w": 960,
     "h": 721,
     "alt": "バトゥミの旧市街に建つアルメニア教会",
     "kind": "photo",
     "credit": {
      "by": "Soghomon Matevosyan",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Batumi_Armenian_church_(3).jpg"
     }
    },
    "body": "1885〜87年に建てた教会。鐘楼が前に立ち、旧市街の街路の向きからななめに建つ。",
    "facts": [
     {
      "label": "入場",
      "text": "入場は無料"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Armenian+Cathedral+Batumi",
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის წმინდა ქრისტეს სომხური ეკლესია」",
      "url": "https://www.openstreetmap.org/way/323039114",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Batumi_Armenian_church_(3).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.649617,
     "lon": 41.639295
    },
    "area": "medea"
   },
   {
    "id": "synagogue",
    "name": "シナゴーグ（石のアシュケナジ・シナゴーグ）",
    "local": {
     "text": "ბათუმის სინაგოგა",
     "lang": "ka",
     "roman": "Batumis sinagoga"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/batumi/photos/batumi-synagogue-58aef601-960.webp",
     "small": "/guide/georgia/batumi/photos/batumi-synagogue-58aef601-500.webp",
     "w": 960,
     "h": 686,
     "alt": "バトゥミのシナゴーグ",
     "kind": "photo",
     "credit": {
      "by": "Dor Shabashewitz",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Batumi_synagogue.jpg"
     }
    },
    "body": "1904年に建てたシナゴーグ。1923年にソ連の体育館になった。アムステルダムとハーグのシナゴーグを手本にしたとされる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Synagogue",
    "src": [
     {
      "name": "Wikipedia「Batumi Synagogue」",
      "url": "https://en.wikipedia.org/wiki/Batumi_Synagogue",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის სინაგოგა」",
      "url": "https://www.openstreetmap.org/way/323269574",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Batumi_synagogue.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.647359,
     "lon": 41.634442
    },
    "area": "medea"
   },
   {
    "id": "archaeo",
    "name": "バトゥミ考古学博物館",
    "local": {
     "text": "არქეოლოგიური მუზეუმი",
     "lang": "ka",
     "roman": "Arkeologiuri muzeumi"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/batumi/photos/batumi-archeological-museum-74b7f927-960.webp",
     "small": "/guide/georgia/batumi/photos/batumi-archeological-museum-74b7f927-500.webp",
     "w": 960,
     "h": 720,
     "alt": "バトゥミ考古学博物館の建物",
     "kind": "photo",
     "credit": {
      "by": "Jaba1977",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Batumi_Archeological_Museum.jpg"
     }
    },
    "body": "ジョージアでも古い博物館のひとつ。壺・青銅の器・ガラス・陶器・外国の硬貨などを展示し、古典期の壺のコレクションがよいとされる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Archaeological+Museum",
    "src": [
     {
      "name": "Wikipedia「Batumi」",
      "url": "https://en.wikipedia.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「არქეოლოგიური მუზეუმი」",
      "url": "https://www.openstreetmap.org/way/159655038",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Batumi_Archeological_Museum.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.643151,
     "lon": 41.632142
    },
    "area": "park"
   },
   {
    "id": "artmuseum",
    "name": "アジャラ美術館",
    "local": {
     "text": "ხელოვნების მუზეუმი",
     "lang": "ka",
     "roman": "Khelovnebis muzeumi"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/batumi/photos/state-art-museum-of-adjara-c48985f7-960.webp",
     "small": "/guide/georgia/batumi/photos/state-art-museum-of-adjara-c48985f7-500.webp",
     "w": 960,
     "h": 640,
     "alt": "アジャラ美術館の建物",
     "kind": "photo",
     "credit": {
      "by": "Yasuhiro Kojima",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:State_Art_Museum_of_Adjara.jpg"
     }
    },
    "body": "ジョージアと外国の画家の絵・彫刻・装飾美術を展示する国立の美術館。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=State+Art+Museum+of+Adjara",
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ხელოვნების მუზეუმი」",
      "url": "https://www.openstreetmap.org/way/96037255",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:State_Art_Museum_of_Adjara.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.648622,
     "lon": 41.633863
    },
    "area": "medea"
   },
   {
    "id": "park6may",
    "name": "5月6日公園（ヌリゲリ湖）",
    "local": {
     "text": "6 მაისი პარკი",
     "lang": "ka",
     "roman": "6 Maisi p'arki"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/batumi/photos/nuri-lake-1-batumi-f4dfa3e4-960.webp",
     "small": "/guide/georgia/batumi/photos/nuri-lake-1-batumi-f4dfa3e4-500.webp",
     "w": 960,
     "h": 640,
     "alt": "ヌリゲリ湖のある5月6日公園",
     "kind": "photo",
     "credit": {
      "by": "Yasuhiro Kojima",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Nuri_Lake_1,_Batumi.jpg"
     }
    },
    "body": "まん中にヌリゲリ湖がある公園。北のすみに動物園のコーナーがあるが、サルなど狭い檻に入れられた動物がいて、動物好きには向かないとされる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=6+May+Park+Batumi",
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「6 მაისი პარკი」",
      "url": "https://www.openstreetmap.org/relation/3164797",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Nuri_Lake_1,_Batumi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-09-27",
     "scene": {
      "v": "Q7WR1notveY",
      "t": 2250,
      "date": "2025-09-27"
     },
     "story": [
      "バトゥミに来て3日目ぐらいに、湖のある公園に入って、中の動物園を一周しました。入るのは無料でした。"
     ]
    },
    "geo": {
     "lat": 41.647743,
     "lon": 41.629189
    },
    "area": "park"
   },
   {
    "id": "dolphin",
    "name": "ドルフィナリウム（イルカ水族館）",
    "local": {
     "text": "ბათუმის დელფინარიუმი",
     "lang": "ka",
     "roman": "Batumis delpinariumi"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/batumi/photos/batumi-dolphinarium-3-88904dca-960.webp",
     "small": "/guide/georgia/batumi/photos/batumi-dolphinarium-3-88904dca-500.webp",
     "w": 960,
     "h": 541,
     "alt": "ドルフィナリウムのイルカのショー",
     "kind": "photo",
     "credit": {
      "by": "Kharkil",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Batumi_Dolphinarium_3.jpg"
     }
    },
    "body": "バトゥミの観光名所に数えられるイルカのショーの施設。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Dolphinarium",
    "src": [
     {
      "name": "Wikipedia「Batumi」",
      "url": "https://en.wikipedia.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის დელფინარიუმი」",
      "url": "https://www.openstreetmap.org/way/96046853",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Batumi_Dolphinarium_3.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.647718,
     "lon": 41.623528
    },
    "area": "park"
   },
   {
    "id": "lighthouse",
    "name": "バトゥミの灯台",
    "local": {
     "text": "ბათუმის შუქურა",
     "lang": "ka",
     "roman": "Batumis shukura"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/batumi/photos/lighthouse-in-batumi-georgia-f559201d-960.webp",
     "small": "/guide/georgia/batumi/photos/lighthouse-in-batumi-georgia-f559201d-500.webp",
     "w": 960,
     "h": 480,
     "alt": "バトゥミの灯台",
     "kind": "photo",
     "credit": {
      "by": "Dima",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Lighthouse_in_Batumi,_Georgia.jpg"
     }
    },
    "body": "1863年に最初の灯台が建ち、1882年にフランスの設計者が、八角形の石造りで上に小さな円い塔をのせた形に建て直した。光は14海里（約26km）とどき、航路の目印として働く。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Lighthouse",
    "src": [
     {
      "name": "ジョージア国家観光局（georgia.travel）「Batumi lighthouse」",
      "url": "https://georgia.travel/batumi-lighthouse",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის შუქურა」",
      "url": "https://www.openstreetmap.org/way/1306367386",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Lighthouse_in_Batumi,_Georgia.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.655899,
     "lon": 41.641072
    },
    "area": "boulevard"
   },
   {
    "id": "port",
    "name": "バトゥミ港",
    "local": {
     "text": "ბათუმის საზღვაო ნავსადგური",
     "lang": "ka",
     "roman": "Batumis sazghvao navsadguri"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/batumi/photos/batumi-sea-port-georgia-51304468-4560af7f-960.webp",
     "small": "/guide/georgia/batumi/photos/batumi-sea-port-georgia-51304468-4560af7f-500.webp",
     "w": 960,
     "h": 640,
     "alt": "バトゥミ港のクレーンと船",
     "kind": "photo",
     "credit": {
      "by": "Andrew Milligan sumo",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Batumi_Sea_Port,_Georgia_(51304468923).jpg"
     }
    },
    "body": "ジョージアでいちばん大きい、コンテナ・フェリー・一般貨物の港。石油・乾貨・コンテナ・鉄道フェリー・旅客の5つのターミナルを持つ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Seaport",
    "src": [
     {
      "name": "Wikipedia「Batumi Seaport」",
      "url": "https://en.wikipedia.org/wiki/Batumi_Seaport",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ბათუმის საზღვაო ნავსადგური」",
      "url": "https://www.openstreetmap.org/way/96035137",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Batumi_Sea_Port,_Georgia_(51304468923).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.649406,
     "lon": 41.65941
    }
   },
   {
    "id": "botanical",
    "name": "バトゥミ植物園（緑の岬）",
    "local": {
     "text": "ბათუმის ბოტანიკური ბაღი",
     "lang": "ka",
     "roman": "Batumis botanikuri bagi"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/batumi/photos/mtsvane-kontskhi-batumi-botanica-1445899b-960.webp",
     "small": "/guide/georgia/batumi/photos/mtsvane-kontskhi-batumi-botanica-1445899b-500.webp",
     "w": 960,
     "h": 720,
     "alt": "緑の岬の植物園の木々",
     "kind": "photo",
     "credit": {
      "by": "Jaba1977",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Mtsvane_Kontskhi,_Batumi_botanical_garden_08.jpg"
     }
    },
    "body": "市の北9kmの黒海ぞい「緑の岬（ムツヴァネ・コンツヒ）」にある、広さ108ヘクタールの植物園。旧ソ連でも最大級で、亜熱帯の植物の研究と保存の中心。遊歩道から海が見渡せる。",
    "facts": [
     {
      "label": "入場",
      "text": "外国人は25ラリ（約1,560円）"
     },
     {
      "label": "時間",
      "text": "アジャラ観光局の案内は9〜20時。2026年2月の旅行ガイドでは17時30分まで"
     },
     {
      "label": "行き方",
      "text": "市バスの10番か10a番で約30分"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Botanical+Garden",
    "todo": [
     "botanical"
    ],
    "src": [
     {
      "name": "Wikipedia「Batumi Botanical Garden」",
      "url": "https://en.wikipedia.org/wiki/Batumi_Botanical_Garden",
      "seen": "2026-12-11"
     },
     {
      "name": "Trip.com「5月のジョージア：バトゥミ＆トビリシ」",
      "url": "https://jp.trip.com/moments/detail/batumi-20813-143629873/",
      "seen": "2026-12-11"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Batumi Botanical Garden」",
      "url": "https://visitajara.com/en/sights/3",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-11"
     },
     {
      "name": "Wander-Lush「Batumi Botanical Garden」（2026年2月7日更新）",
      "url": "https://wander-lush.org/batumi-botanical-garden/",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「ბათუმის ბოტანიკური ბაღი」",
      "url": "https://www.openstreetmap.org/relation/3338326",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Mtsvane_Kontskhi,_Batumi_botanical_garden_08.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.701387,
     "lon": 41.719877
    },
    "line": "中心から直線で約8.9km"
   },
   {
    "id": "gonio",
    "name": "ゴニオ要塞（アプサロス）",
    "local": {
     "text": "გონიოს ციხე",
     "lang": "ka",
     "roman": "Gonios tsikhe"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/batumi/photos/gonio-fortress-2-60e1fdc0-960.webp",
     "small": "/guide/georgia/batumi/photos/gonio-fortress-2-60e1fdc0-500.webp",
     "w": 960,
     "h": 540,
     "alt": "ゴニオ要塞の城壁",
     "kind": "photo",
     "credit": {
      "by": "Gaga.vaa",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Gonio_Fortress_2.jpg"
     }
    },
    "body": "バトゥミの南へ約12km、チョロヒ川の河口にあるローマ時代の要塞。トルコ国境から北へ4km。使徒マティアの墓がこの中にあると信じられている（確かめられてはいない）。",
    "facts": [
     {
      "label": "入場",
      "text": "外国人は15ラリ（約940円）"
     },
     {
      "label": "時間",
      "text": "10〜17時"
     },
     {
      "label": "行き方",
      "text": "ミニバスの16番・20番・33番・88番"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gonio+Fortress",
    "todo": [
     "gonio"
    ],
    "src": [
     {
      "name": "Wikipedia「Gonio (fortress)」",
      "url": "https://en.wikipedia.org/wiki/Gonio_(fortress)",
      "seen": "2026-12-11"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Gonio Apsaros Fortress」",
      "url": "https://visitajara.com/en/sights/189",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「გონიოს ციხე」",
      "url": "https://www.openstreetmap.org/way/89927781",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Gonio_Fortress_2.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.573264,
     "lon": 41.573816
    },
    "line": "中心から直線で約10km"
   },
   {
    "id": "makhuntseti",
    "name": "タマル女王の橋とマフンツェティの滝",
    "local": {
     "text": "მახუნცეთის ჩანჩქერი",
     "lang": "ka",
     "roman": "Makhuntsetis chanchkeri"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/batumi/photos/tamari-bridge-in-makhuntseti-vil-81683c8b-960.webp",
     "small": "/guide/georgia/batumi/photos/tamari-bridge-in-makhuntseti-vil-81683c8b-500.webp",
     "w": 960,
     "h": 540,
     "alt": "谷をまたぐタマル女王の石橋",
     "kind": "photo",
     "credit": {
      "by": "Gaga.vaa",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tamari_Bridge_in_Makhuntseti_Village.jpg"
     }
    },
    "body": "12世紀の石橋と、近くの滝。半日の遠出にいい。夏は橋から水に飛びこむ人がいる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Makhuntseti+Waterfall",
    "todo": [
     "makhuntseti"
    ],
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "Trip.com「5月のジョージア：バトゥミ＆トビリシ」",
      "url": "https://jp.trip.com/moments/detail/batumi-20813-143629873/",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მახუნცეთის ჩანჩქერი」",
      "url": "https://www.openstreetmap.org/node/2310298744",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tamari_Bridge_in_Makhuntseti_Village.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.574938,
     "lon": 41.858308
    },
    "line": "中心から直線で約20km"
   },
   {
    "id": "mtirala",
    "name": "ムティララ国立公園",
    "local": {
     "text": "მტირალას ეროვნული პარკი",
     "lang": "ka",
     "roman": "Mtiralas erovnuli p'arki"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/batumi/photos/mtirala-national-park-adjara-geo-0e9246ab-960.webp",
     "small": "/guide/georgia/batumi/photos/mtirala-national-park-adjara-geo-0e9246ab-500.webp",
     "w": 960,
     "h": 540,
     "alt": "ムティララ国立公園の森",
     "kind": "photo",
     "credit": {
      "by": "Kober",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Mtirala_National_Park,_Adjara,_Georgia.jpg"
     }
    },
    "body": "黒海とアジャラ山地のあいだの国立公園。山に囲まれた形のせいで、1年じゅう雨が多く、湿った森が残る。名前は「泣く」の意味。2021年に「コルキスの雨林と湿地」の一部として世界遺産に登録された。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Mtirala+National+Park",
    "src": [
     {
      "name": "Wikipedia「Mtirala National Park」",
      "url": "https://en.wikipedia.org/wiki/Mtirala_National_Park",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მტირალას ეროვნული პარკი」",
      "url": "https://www.openstreetmap.org/relation/7621483",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Mtirala_National_Park,_Adjara,_Georgia.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.659939,
     "lon": 41.852101
    },
    "line": "中心から直線で約18km"
   },
   {
    "id": "petra",
    "name": "ペトラ要塞（ツィヒスジリ）",
    "local": {
     "text": "პეტრას ციხე",
     "lang": "ka",
     "roman": "P'etras tsikhe"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/batumi/photos/petra-fortress-tsikhisdziri-geor-01399230-960.webp",
     "small": "/guide/georgia/batumi/photos/petra-fortress-tsikhisdziri-geor-01399230-500.webp",
     "w": 960,
     "h": 540,
     "alt": "海を見下ろすペトラ要塞の城壁",
     "kind": "photo",
     "credit": {
      "by": "Kober",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Petra_Fortress,_Tsikhisdziri,_Georgia.jpg"
     }
    },
    "body": "コブレティの南8kmの海ぞいにある、古代末期の城塞都市の遺跡。ローマが築いた城塞ペトラとされる。断崖に建ち、夕日が人気。",
    "facts": [
     {
      "label": "入場",
      "text": "外国人は15ラリ（約940円）"
     },
     {
      "label": "時間",
      "text": "10〜17時"
     },
     {
      "label": "行き方",
      "text": "バトゥミとコブレティを結ぶミニバス。バトゥミから17km"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Petra+Fortress+Tsikhisdziri",
    "src": [
     {
      "name": "Wikipedia「Tsikhisdziri, Kobuleti Municipality」",
      "url": "https://en.wikipedia.org/wiki/Tsikhisdziri,_Kobuleti_Municipality",
      "seen": "2026-12-11"
     },
     {
      "name": "Trip.com「5月のジョージア：バトゥミ＆トビリシ」",
      "url": "https://jp.trip.com/moments/detail/batumi-20813-143629873/",
      "seen": "2026-12-11"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Petra Castle」",
      "url": "https://visitajara.com/en/sights/45",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「პეტრას ციხე」",
      "url": "https://www.openstreetmap.org/relation/14482579",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Petra_Fortress,_Tsikhisdziri,_Georgia.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.768285,
     "lon": 41.753672
    },
    "line": "中心から直線で約16km"
   },
   {
    "id": "kobuleti",
    "name": "コブレティ",
    "local": {
     "text": "ქობულეთი",
     "lang": "ka",
     "roman": "Kobuleti"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/batumi/photos/kobuleti-viewed-from-tsikhisdzir-189d3dd1-960.webp",
     "small": "/guide/georgia/batumi/photos/kobuleti-viewed-from-tsikhisdzir-189d3dd1-500.webp",
     "w": 960,
     "h": 720,
     "alt": "ツィヒスジリの丘から見たコブレティ",
     "kind": "photo",
     "credit": {
      "by": "AlexandreAssatiani",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Kobuleti_viewed_from_Tsikhisdziri.jpg"
     }
    },
    "body": "バトゥミの北にある、黒海ぞいの保養地。内戦のあと2004年まで療養所が荒れていたが、そのあと観光の町になった。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kobuleti",
    "src": [
     {
      "name": "Wikipedia「Kobuleti」",
      "url": "https://en.wikipedia.org/wiki/Kobuleti",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「Kobuleti」",
      "url": "https://www.openstreetmap.org/relation/13593738",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Kobuleti_viewed_from_Tsikhisdziri.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.81136,
     "lon": 41.77932
    },
    "line": "中心から直線で約21km"
   }
  ],
  "far": [
   {
    "id": "botanical",
    "name": "バトゥミ植物園",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Batumi+Botanical+Garden",
    "km": 8.9
   },
   {
    "id": "gonio",
    "name": "ゴニオ要塞",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Gonio+Fortress",
    "km": 10
   },
   {
    "id": "makhuntseti",
    "name": "タマル女王の橋とマフンツェティの滝",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Makhuntseti+Waterfall",
    "km": 20
   },
   {
    "id": "mtirala",
    "name": "ムティララ国立公園",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Mtirala+National+Park",
    "km": 18
   },
   {
    "id": "petra",
    "name": "ペトラ要塞",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Petra+Fortress+Tsikhisdziri",
    "km": 16
   },
   {
    "id": "kobuleti",
    "name": "コブレティ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kobuleti",
    "km": 21
   }
  ],
  "map": {
   "mid": "1-lQTVaAUXkJ_k2ZjhVung7yfXdyVpwE",
   "title": "バトゥミ｜見たいもの",
   "ll": "41.6463,41.6415",
   "z": 13,
   "pins": 23
  }
 },
 "eat": {
  "kinds": [
   {
    "id": "local",
    "label": "ジョージアの料理"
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
    "id": "khinkali",
    "name": "ヒンカリ（肉汁の包み）",
    "local": {
     "text": "ხინკალი",
     "lang": "ka",
     "roman": "ხინკალი"
    },
    "body": "ねじった生地に、肉や野菜と香辛料を包む。山の地方の古い形は、羊・牛・豚のひき肉と玉ねぎ・唐辛子・クミン。",
    "facts": [
     {
      "label": "どこで",
      "text": "ヒンカリ・ハウス N1・シュメルリ（ジョージア料理）・キジキ（ジョージア料理）・ティフリス（ジョージア料理）・アラヴェルディ（ジョージア料理）・ドヴェリ・アンバリ（ジョージア料理と串焼き）・スプラ（ジョージア料理）"
     },
     {
      "label": "豚肉",
      "text": "具は羊・牛・豚のどれか。豚を使わないものもある。店の品書きには牛・きのこ・じゃがいも・チーズの品がある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%AE%E1%83%98%E1%83%9C%E1%83%99%E1%83%90%E1%83%9A%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "khinkalihouse",
     "shumeruli",
     "kiziki",
     "tiflis",
     "alaverdi",
     "dzveli",
     "supra"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Khinkali」",
      "url": "https://en.wikipedia.org/wiki/Khinkali",
      "seen": "2026-12-11"
     },
     {
      "name": "Wolt「Dzveli Ambari」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/dzveli-ambari",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-10-09",
     "scene": {
      "v": "lbrLNb6ERmY",
      "t": 3750,
      "date": "2025-10-09"
     },
     "story": [
      "豚が好きではないので、チキンのヒンカリを食べました。好みの味ではありませんでしたが、小籠包に近い料理でした。"
     ]
    }
   },
   {
    "id": "adjaruli",
    "name": "アジャルリ・ハチャプリ（舟形のチーズのパン）",
    "local": {
     "text": "აჭარული ხაჭაპური",
     "lang": "ka",
     "roman": "აჭარული ხაჭაპური"
    },
    "body": "アジャラ地方の、舟の形のチーズのパン。真ん中にチーズとバターと卵黄をのせる。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・アラヴェルディ（ジョージア料理）・スプラ（ジョージア料理）・ティフリス（ジョージア料理）・シュメルリ（ジョージア料理）・キジキ（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%90%E1%83%AD%E1%83%90%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%AE%E1%83%90%E1%83%AD%E1%83%90%E1%83%9E%E1%83%A3%E1%83%A0%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "alaverdi",
     "supra",
     "tiflis",
     "shumeruli",
     "kiziki"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Khachapuri」",
      "url": "https://en.wikipedia.org/wiki/Khachapuri",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "imeruli",
    "name": "イメルリ・ハチャプリ（丸いチーズのパン）",
    "local": {
     "text": "იმერული ხაჭაპური",
     "lang": "ka",
     "roman": "იმერული ხაჭაპური"
    },
    "body": "イメレティ地方の丸いチーズのパンで、いちばん広く食べられる形。白いイメレティのチーズを入れる。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・アラヴェルディ（ジョージア料理）・スプラ（ジョージア料理）・ティフリス（ジョージア料理）・ヒンカリ・ハウス N1・シュメルリ（ジョージア料理）・キジキ（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%98%E1%83%9B%E1%83%94%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%AE%E1%83%90%E1%83%AD%E1%83%90%E1%83%9E%E1%83%A3%E1%83%A0%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "alaverdi",
     "supra",
     "tiflis",
     "khinkalihouse",
     "shumeruli",
     "kiziki"
    ],
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Khachapuri」",
      "url": "https://en.wikipedia.org/wiki/Khachapuri",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "megruli",
    "name": "メグルリ・ハチャプリ（チーズ多めのパン）",
    "local": {
     "text": "მეგრული ხაჭაპური",
     "lang": "ka",
     "roman": "მეგრული ხაჭაპური"
    },
    "body": "イメルリに似ていて、上にもチーズをのせる。西ジョージアのサメグレロの料理。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・アラヴェルディ（ジョージア料理）・ティフリス（ジョージア料理）・ヒンカリ・ハウス N1・シュメルリ（ジョージア料理）・キジキ（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9B%E1%83%94%E1%83%92%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%AE%E1%83%90%E1%83%AD%E1%83%90%E1%83%9E%E1%83%A3%E1%83%A0%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "alaverdi",
     "tiflis",
     "khinkalihouse",
     "shumeruli",
     "kiziki"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Khachapuri」",
      "url": "https://en.wikipedia.org/wiki/Khachapuri",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "guruli",
    "name": "グルリ・ガヴェジ（卵入りのパイ）",
    "local": {
     "text": "გურული ღვეზელი",
     "lang": "ka",
     "roman": "გურული ღვეზელი"
    },
    "body": "ゆで卵を刻んで入れた、半月形のパイ。グリア地方では「クリスマスのパイ」と呼ばれる。",
    "facts": [
     {
      "label": "どこで",
      "text": "ティフリス（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%92%E1%83%A3%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%A6%E1%83%95%E1%83%94%E1%83%96%E1%83%94%E1%83%9A%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "tiflis"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Khachapuri」",
      "url": "https://en.wikipedia.org/wiki/Khachapuri",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "borano",
    "name": "ボラノ（チーズのバター炒め）",
    "local": {
     "text": "ბორანო",
     "lang": "ka",
     "roman": "ბორანო"
    },
    "body": "刻んだチーズをギー（バターオイル）で炒める。アジャラ地方でいちばん知られた料理のひとつ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%91%E1%83%9D%E1%83%A0%E1%83%90%E1%83%9C%E1%83%9D+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "mtsvadi",
    "name": "ムツヴァディ（串焼き）",
    "local": {
     "text": "მწვადი",
     "lang": "ka",
     "roman": "მწვადი"
    },
    "body": "味つけした肉を串にさして、火で焼く。",
    "facts": [
     {
      "label": "どこで",
      "text": "スプラ（ジョージア料理）・ヒンカリ・ハウス N1・シュメルリ（ジョージア料理）・ティフリス（ジョージア料理）"
     },
     {
      "label": "豚肉",
      "text": "店の品書きには、豚と鶏の串がある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9B%E1%83%AC%E1%83%95%E1%83%90%E1%83%93%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "supra",
     "khinkalihouse",
     "shumeruli",
     "tiflis"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     },
     {
      "name": "Wolt「Restaurant Supra」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/restaurant-supra",
      "seen": "2026-12-11"
     },
     {
      "name": "Wolt「Shumeruli Restaurant Batumi」",
      "url": "https://wolt.com/en/geo/batumi/restaurant/shumeruli",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "kababi",
    "name": "カバビ（串焼きのひき肉）",
    "local": {
     "text": "ქაბაბი",
     "lang": "ka",
     "roman": "ქაბაბი"
    },
    "body": "火で焼いた肉に、ざくろの実を添える。",
    "facts": [
     {
      "label": "どこで",
      "text": "スプラ（ジョージア料理）・カコイアのサカバベ（カバビの店）・ドヴェリ・アンバリ（ジョージア料理と串焼き）・ヒンカリ・ハウス N1"
     },
     {
      "label": "豚肉",
      "text": "何の肉かは、出どころに書かれていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A5%E1%83%90%E1%83%91%E1%83%90%E1%83%91%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "supra",
     "kakoia",
     "dzveli",
     "khinkalihouse"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     },
     {
      "name": "Wolt「Restaurant Supra」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/restaurant-supra",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "kupati",
    "name": "クパティ（ソーセージ）",
    "local": {
     "text": "კუპატი",
     "lang": "ka",
     "roman": "კუპატი"
    },
    "body": "ふつうは豚肉で作るソーセージ。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・アラヴェルディ（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%99%E1%83%A3%E1%83%9E%E1%83%90%E1%83%A2%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "alaverdi"
    ],
    "kinds": [
     "local"
    ],
    "flags": {
     "pork": true
    },
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "ojakhuri",
    "name": "オジャフリ（肉とじゃがいもの炒め）",
    "local": {
     "text": "ოჯახური",
     "lang": "ka",
     "roman": "ოჯახური"
    },
    "body": "揚げたじゃがいもと肉の、家庭の炒めもの。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・シュメルリ（ジョージア料理）・キジキ（ジョージア料理）・アラヴェルディ（ジョージア料理）"
     },
     {
      "label": "豚肉",
      "text": "店の品書きには、豚・牛・きのこの品がある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9D%E1%83%AF%E1%83%90%E1%83%AE%E1%83%A3%E1%83%A0%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "shumeruli",
     "kiziki",
     "alaverdi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wolt「Dzveli Ambari」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/dzveli-ambari",
      "seen": "2026-12-11"
     },
     {
      "name": "Wolt「Shumeruli Restaurant Batumi」",
      "url": "https://wolt.com/en/geo/batumi/restaurant/shumeruli",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "lobio",
    "name": "ロビオ（豆の煮込み）",
    "local": {
     "text": "ლობიო",
     "lang": "ka",
     "roman": "ლობიო"
    },
    "body": "豆をつぶして香辛料で煮る。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・キジキ（ジョージア料理）・アラヴェルディ（ジョージア料理）"
     },
     {
      "label": "豚肉",
      "text": "ドヴェリ・アンバリの品書きには、ハム入りのロビオもある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9A%E1%83%9D%E1%83%91%E1%83%98%E1%83%9D+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "kiziki",
     "alaverdi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     },
     {
      "name": "Wolt「Dzveli Ambari」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/dzveli-ambari",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "lobiani",
    "name": "ロビアニ（豆のパン）",
    "local": {
     "text": "ლობიანი",
     "lang": "ka",
     "roman": "ლობიანი"
    },
    "body": "豆を詰めたパン。バトゥミの小さなパン屋のどこででも売られている。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・アラヴェルディ（ジョージア料理）・ヒンカリ・ハウス N1・ティフリス（ジョージア料理）・キジキ（ジョージア料理）"
     },
     {
      "label": "豚肉",
      "text": "具は豆と書く出どころが多いが、ほかの具を挙げる出どころもある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9A%E1%83%9D%E1%83%91%E1%83%98%E1%83%90%E1%83%9C%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "alaverdi",
     "khinkalihouse",
     "tiflis",
     "kiziki"
    ],
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "badrijani",
    "name": "バドリジャニ・ニグヴジト（なすのくるみソース）",
    "local": {
     "text": "ბადრიჯანი ნიგვზით",
     "lang": "ka",
     "roman": "ბადრიჯანი ნიგვზით"
    },
    "body": "揚げたなすに、くるみのソースを添える。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・シュメルリ（ジョージア料理）・キジキ（ジョージア料理）・アラヴェルディ（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%91%E1%83%90%E1%83%93%E1%83%A0%E1%83%98%E1%83%AF%E1%83%90%E1%83%9C%E1%83%98+%E1%83%9C%E1%83%98%E1%83%92%E1%83%95%E1%83%96%E1%83%98%E1%83%97+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "shumeruli",
     "kiziki",
     "alaverdi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     },
     {
      "name": "Wolt「Dzveli Ambari」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/dzveli-ambari",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "pkhali",
    "name": "プハリ（野菜のペースト）",
    "local": {
     "text": "ფხალი",
     "lang": "ka",
     "roman": "ფხალი"
    },
    "body": "ほうれん草・ビーツ・キャベツを刻んで丸め、ざくろの実をのせる。ベジタリアンの人にも向く。",
    "facts": [
     {
      "label": "どこで",
      "text": "スプラ（ジョージア料理）・シュメルリ（ジョージア料理）・キジキ（ジョージア料理）・アラヴェルディ（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A4%E1%83%AE%E1%83%90%E1%83%9A%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "supra",
     "shumeruli",
     "kiziki",
     "alaverdi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "kharcho",
    "name": "ハルチョ（牛肉のスープ）",
    "local": {
     "text": "ხარჩო",
     "lang": "ka",
     "roman": "ხარჩო"
    },
    "body": "牛肉と米を、すももとくるみで煮るスープ。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・アラヴェルディ（ジョージア料理）・ヒンカリ・ハウス N1・シュメルリ（ジョージア料理）・キジキ（ジョージア料理）・ティフリス（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%AE%E1%83%90%E1%83%A0%E1%83%A9%E1%83%9D+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "alaverdi",
     "khinkalihouse",
     "shumeruli",
     "kiziki",
     "tiflis"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "chikhirtma",
    "name": "チヒルトマ（鶏と卵のスープ）",
    "local": {
     "text": "ჩიხირთმა",
     "lang": "ka",
     "roman": "ჩიხირთმა"
    },
    "body": "鶏肉と卵のスープ。もとはカヘティの料理。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・アラヴェルディ（ジョージア料理）・スプラ（ジョージア料理）・ヒンカリ・ハウス N1・シュメルリ（ジョージア料理）・キジキ（ジョージア料理）・ティフリス（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%98%E1%83%AE%E1%83%98%E1%83%A0%E1%83%97%E1%83%9B%E1%83%90+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "alaverdi",
     "supra",
     "khinkalihouse",
     "shumeruli",
     "kiziki",
     "tiflis"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "chakapuli",
    "name": "チャカプリ（羊や子牛の煮込み）",
    "local": {
     "text": "ჩაქაფული",
     "lang": "ka",
     "roman": "ჩაქაფული"
    },
    "body": "羊か牛の肉を、タラゴンと酸っぱいすももで煮る。春に出る料理。",
    "facts": [
     {
      "label": "どこで",
      "text": "アラヴェルディ（ジョージア料理）・ティフリス（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A5%E1%83%90%E1%83%A4%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "alaverdi",
     "tiflis"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "shkmeruli",
    "name": "シュクメルリ（鶏のにんにくクリーム煮）",
    "local": {
     "text": "შქმერული",
     "lang": "ka",
     "roman": "შქმერული"
    },
    "body": "鶏を、にんにくとクリームのソースで煮る。ラチャの料理。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・アラヴェルディ（ジョージア料理）・キジキ（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A8%E1%83%A5%E1%83%9B%E1%83%94%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "alaverdi",
     "kiziki"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "kubdari",
    "name": "クブダリ（肉のパン）",
    "local": {
     "text": "კუბდარი",
     "lang": "ka",
     "roman": "კუბდარი"
    },
    "body": "味つけした肉を詰めた、スヴァネティ地方のパン。",
    "facts": [
     {
      "label": "どこで",
      "text": "アラヴェルディ（ジョージア料理）・キジキ（ジョージア料理）"
     },
     {
      "label": "豚肉",
      "text": "具は羊・子やぎ・豚のどれか。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%99%E1%83%A3%E1%83%91%E1%83%93%E1%83%90%E1%83%A0%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "alaverdi",
     "kiziki"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "chvishtari",
    "name": "チヴィシタリ（チーズ入りのコーンパン）",
    "local": {
     "text": "ჭვიშტარი",
     "lang": "ka",
     "roman": "ჭვიშტარი"
    },
    "body": "ムチャディ（コーンのパン）の中に、スルグニのチーズを入れる。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドヴェリ・アンバリ（ジョージア料理と串焼き）・アラヴェルディ（ジョージア料理）・ヒンカリ・ハウス N1・キジキ（ジョージア料理）・ティフリス（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%AD%E1%83%95%E1%83%98%E1%83%A8%E1%83%A2%E1%83%90%E1%83%A0%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "dzveli",
     "alaverdi",
     "khinkalihouse",
     "kiziki",
     "tiflis"
    ],
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "shawarma",
    "name": "シャワルマ（巻いた肉）",
    "local": {
     "text": "შაურმა",
     "lang": "ka",
     "roman": "შაურმა"
    },
    "body": "巻いて焼いた肉を、薄い皮で包む軽食。バトゥミでは、鶏・チーズ・きのこ・えびなどの店の品がある。",
    "facts": [
     {
      "label": "どこで",
      "text": "ホット・グリル・シャワルマ"
     },
     {
      "label": "豚肉",
      "text": "ホット・グリル・シャワルマの品書きは鶏・チーズ・きのこ・えび。ほかの店は聞いて確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A8%E1%83%90%E1%83%A3%E1%83%A0%E1%83%9B%E1%83%90+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "hotgrill"
    ],
    "kinds": [
     "quick"
    ],
    "src": [
     {
      "name": "Wolt「Hot Grill Shawarma」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/hot-grill-shawarma",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "churchkhela",
    "name": "チュルチヘラ（くるみのぶどう菓子）",
    "local": {
     "text": "ჩურჩხელა",
     "lang": "ka",
     "roman": "ჩურჩხელა"
    },
    "body": "ぶどうの汁とくるみで作る菓子。カヘティの名物。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%A3%E1%83%A0%E1%83%A9%E1%83%AE%E1%83%94%E1%83%9A%E1%83%90+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "pelamushi",
    "name": "ペラムシ（甘いデザート）",
    "local": {
     "text": "ფელამუში",
     "lang": "ka",
     "roman": "ფელამუში"
    },
    "body": "ぶどうの汁と小麦粉で作る、甘いおかゆのようなデザート。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A4%E1%83%94%E1%83%9A%E1%83%90%E1%83%9B%E1%83%A3%E1%83%A8%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "gozinaki",
    "name": "ゴズィナキ（くるみのはちみつ菓子）",
    "local": {
     "text": "გოზინაყი",
     "lang": "ka",
     "roman": "გოზინაყი"
    },
    "body": "刻んだくるみとはちみつで作る菓子。おもに新年に作る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%92%E1%83%9D%E1%83%96%E1%83%98%E1%83%9C%E1%83%90%E1%83%A7%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "wine",
    "name": "ジョージアのワイン",
    "local": {
     "text": "ღვინო",
     "lang": "ka",
     "roman": "ღვინო"
    },
    "body": "赤のサペラヴィ、白のルカツィテリなどが知られる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A6%E1%83%95%E1%83%98%E1%83%9C%E1%83%9D+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "chacha",
    "name": "チャチャ（ぶどうの蒸留酒）",
    "local": {
     "text": "ჩაჩა",
     "lang": "ka",
     "roman": "ჩაჩა"
    },
    "body": "ぶどうの搾りかすで造る蒸留酒。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A9%E1%83%90+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "borjomi",
    "name": "ボルジョミ（ミネラルウォーター）",
    "local": {
     "text": "ბორჯომი",
     "lang": "ka",
     "roman": "ბორჯომი"
    },
    "body": "ボルジョミ・ナベグラヴィ・リカニなどがよく知られたミネラルウォーター。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%91%E1%83%9D%E1%83%A0%E1%83%AF%E1%83%9D%E1%83%9B%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "tarkhuna",
    "name": "タルフナ（タラゴンのレモネード）",
    "local": {
     "text": "ტარხუნა",
     "lang": "ka",
     "roman": "ტარხუნა"
    },
    "body": "タラゴンで色づけした緑のレモネード。",
    "facts": [
     {
      "label": "どこで",
      "text": "スプラ（ジョージア料理）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%90%E1%83%A0%E1%83%AE%E1%83%A3%E1%83%9C%E1%83%90+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "supra"
    ],
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wolt「Restaurant Supra」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/restaurant-supra",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "khinkalihouse",
    "name": "ヒンカリ・ハウス N1",
    "what": "5月26日通りのヒンカリの店。Wolt の品書きに、牛・町風・山風・チーズ・きのこのヒンカリ、イメルリとメグルリのハチャプリ、ロビアニ、ムツヴァディ、ハルチョ、チヒルトマ、トケマリ、アジカ、カズベギのレモネード。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Khinkali+House+N1+Batumi",
    "src": [
     {
      "name": "Wolt「Khinkali House N1」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/khinkali-house-n1",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Khinkali House N1",
    "went": false
   },
   {
    "id": "shumeruli",
    "name": "シュメルリ（ジョージア料理）",
    "what": "プーシキン通りのジョージア料理の店。Wolt の品書きにヒンカリ（牛・きのこ・町風）、ムツヴァディ（豚・鶏）、チヒルトマ、なすのくるみ添え、ジョージアのレモネード（ザンドゥケリ）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Shumeruli+Batumi",
    "src": [
     {
      "name": "Wolt「Shumeruli Restaurant Batumi」",
      "url": "https://wolt.com/en/geo/batumi/restaurant/shumeruli",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Shumeruli",
    "went": false
   },
   {
    "id": "kiziki",
    "name": "キジキ（ジョージア料理）",
    "what": "メリキシヴィリ通りのジョージア料理の店。Wolt の品書きにヒンカリ（町風・きのこ・チーズ）、サメポ・ハチャプリ、メグルリ・ハチャプリ、チャホフビリ、チヒルトマ、ロビオ、トルマ。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kiziki+Batumi",
    "src": [
     {
      "name": "Wolt「Kiziki Batumi」",
      "url": "https://wolt.com/en/geo/batumi/restaurant/kiziki-batumi",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Kiziki Batumi",
    "went": false
   },
   {
    "id": "tiflis",
    "name": "ティフリス（ジョージア料理）",
    "what": "ガルガサリ通りのジョージア料理の店。Wolt の品書きにアジャルリ・イメルリ・メグルリ・ラズリのハチャプリ、グルリのガヴェジ（パイ）、ロビアニ、チヴィシタリ、ヒンカリ（10個と20個）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Restaurant+Tiflis+Batumi",
    "src": [
     {
      "name": "Wolt「Restaurant Tiflis」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/restaurant-tiflis",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Restaurant Tiflis",
    "went": false
   },
   {
    "id": "alaverdi",
    "name": "アラヴェルディ（ジョージア料理）",
    "what": "ガムサフルディア通りのジョージア料理の店。Wolt の品書きにアジャルリ・メグルリ・イメルリ・ラズリのハチャプリ、クブダリ、ヒンカリ、プハリ、なすのくるみ添え、ロビアニ、チヒルトマ、ハルチョ、子牛のチャカプリ（季節）、チヴィシタリ、ムチャディ。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Alaverdi+Batumi",
    "src": [
     {
      "name": "Wolt「Alaverdi」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/alaverdi1",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Alaverdi",
    "went": false
   },
   {
    "id": "dzveli",
    "name": "ドヴェリ・アンバリ（ジョージア料理と串焼き）",
    "what": "ジョージア料理と串焼きの店（Tbel-Abuseridze 通り）。Wolt の品書きにアジャルリ・ハチャプリ・イメルリ・ハチャプリ・メグルリ・ハチャプリ、ヒンカリ（牛・きのこ・じゃがいも・チーズ）、ロビオ、ロビアニ、オジャフリ、クパティ、串焼き（BBQ。鶏・豚・子牛）、ハルチョ、チヒルトマ、シュクメルリ、チヴィシタリ、なすのくるみ添え。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Dzveli+Ambari+Batumi",
    "src": [
     {
      "name": "Wolt「Dzveli Ambari」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/dzveli-ambari",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Dzveli Ambari",
    "went": false
   },
   {
    "id": "supra",
    "name": "スプラ（ジョージア料理）",
    "what": "アバシゼ通りのジョージア料理の店。Wolt の品書きにアジャルリ・イメルリのハチャプリ、ヒンカリ、豚と鶏のムツヴァディ、ジョージア風とクタイシ風のカバビ、プハリ、チヒルトマ、タルフナのレモネード、トケマリ、アジカ。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Restaurant+Supra+Batumi",
    "src": [
     {
      "name": "Wolt「Restaurant Supra」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/restaurant-supra",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Restaurant Supra",
    "went": false
   },
   {
    "id": "kakoia",
    "name": "カコイアのサカバベ（カバビの店）",
    "what": "Tbel-Abuseridze 通りのカバビの店。Wolt の品書きに、カバビの標準コンボと大きなコンボ、きゅうりとトマトのサラダ、パン。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kakoia%27s+Sakababe+Batumi",
    "src": [
     {
      "name": "Wolt「Kakoia's Sakababe」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/kakoia-s-sakababe",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Kakoia's Sakababe"
   },
   {
    "id": "hotgrill",
    "name": "ホット・グリル・シャワルマ",
    "what": "ガルガサリ通りのシャワルマの店。Wolt の品書きに鶏・韓国風・きのこ・チーズ・えびのシャワルマ、鶏と豚のシャシリク、トケマリ。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Hot+Grill+Shawarma+Batumi",
    "src": [
     {
      "name": "Wolt「Hot Grill Shawarma」（バトゥミ）",
      "url": "https://wolt.com/en/geo/batumi/restaurant/hot-grill-shawarma",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Hot Grill Shawarma"
   }
  ],
  "map": {
   "mid": "1ix1cF7awYir5gKpO9yfhZYxbABj_4CY",
   "title": "バトゥミ｜食べたいもの",
   "ll": "41.6424,41.6288",
   "z": 13,
   "pins": 9
  }
 },
 "buy": {
  "items": [
   {
    "id": "churchkhela",
    "name": "チュルチヘラ",
    "local": {
     "text": "ჩურჩხელა",
     "lang": "ka",
     "roman": "Churchkhela"
    },
    "body": "ぶどうの汁・小麦粉・くるみで作る菓子。食べ物の土産に向くとされる。",
    "facts": [
     {
      "label": "どこで",
      "text": "グッドウィル（スーパー）・カルフール（スーパー）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%A3%E1%83%A0%E1%83%A9%E1%83%AE%E1%83%94%E1%83%9A%E1%83%90+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "goodwill",
     "carrefour"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "tklapi",
    "name": "トクラピ",
    "local": {
     "text": "ტყლაპი",
     "lang": "ka",
     "roman": "Tklapi"
    },
    "body": "チュルチヘラと並んで、食べ物の土産に向くとされる。",
    "facts": [
     {
      "label": "どこで",
      "text": "グッドウィル（スーパー）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%A7%E1%83%9A%E1%83%90%E1%83%9E%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "goodwill"
    ],
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "wine",
    "name": "ジョージアのワイン",
    "local": {
     "text": "ღვინო",
     "lang": "ka",
     "roman": "Ghvino"
    },
    "body": "赤のサペラヴィやムクザニ、白のツィナンダリやルカツィテリが知られる。家で瓶に詰めたワインは、国から持ち出せない。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A6%E1%83%95%E1%83%98%E1%83%9C%E1%83%9D+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "chacha",
    "name": "チャチャ",
    "local": {
     "text": "ჩაჩა",
     "lang": "ka",
     "roman": "Chacha"
    },
    "body": "ぶどうの搾りかすで造る蒸留酒。市場や道ばたの店には自家製も並ぶ。買ったらすぐ味を見るとよい。酸っぱくなっていることがある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A9%E1%83%90+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "cognac",
    "name": "ジョージアのコニャック（ブランデー）",
    "local": {
     "text": "კონიაკი",
     "lang": "ka",
     "roman": "Koniak"
    },
    "body": "土産の定番の1つ。「サラジシヴィリ」の「ティビリシ」がすすめられている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%99%E1%83%9D%E1%83%9C%E1%83%98%E1%83%90%E1%83%99%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "beer",
    "name": "カズベギ（ビール）",
    "local": {
     "text": "ყაზბეგი",
     "lang": "ka",
     "roman": "Kazbegi"
    },
    "body": "ジョージアで最初の、いちばん人気のビールの銘柄。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A7%E1%83%90%E1%83%96%E1%83%91%E1%83%94%E1%83%92%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "borjomi",
    "name": "ボルジョミ（ミネラルウォーター）",
    "local": {
     "text": "ბორჯომი",
     "lang": "ka",
     "roman": "Borjomi"
    },
    "body": "ボルジョミ・リカニ・ナベグラヴィがよく知られたミネラルウォーター。",
    "facts": [
     {
      "label": "どこで",
      "text": "スパー（スーパー）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%91%E1%83%9D%E1%83%A0%E1%83%AF%E1%83%9D%E1%83%9B%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "spar"
    ],
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "tkemali",
    "name": "トケマリ（すもものソース）",
    "local": {
     "text": "ტყემალი",
     "lang": "ka",
     "roman": "Tkemali"
    },
    "body": "すももの一種で作る酸っぱいソース。肉料理に添える。",
    "facts": [
     {
      "label": "どこで",
      "text": "スパー（スーパー）・マグニティ（スーパー）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%A7%E1%83%94%E1%83%9B%E1%83%90%E1%83%9A%E1%83%98+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "spar",
     "magniti"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "adjika",
    "name": "アジカ（唐辛子のペースト）",
    "local": {
     "text": "აჯიკა",
     "lang": "ka",
     "roman": "Adjika"
    },
    "body": "辛い唐辛子で作るペースト。",
    "facts": [
     {
      "label": "どこで",
      "text": "マグニティ（スーパー）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%90%E1%83%AF%E1%83%98%E1%83%99%E1%83%90+%E1%83%91%E1%83%90%E1%83%97%E1%83%A3%E1%83%9B%E1%83%98",
    "places": [
     "magniti"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "goodwill",
    "name": "グッドウィル（スーパー）",
    "what": "ガルギラゼ通りのスーパー。Wolt の品ぞろえの分類に「チュルチヘラとトクラピ」がある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Goodwill+Batumi",
    "src": [
     {
      "name": "Wolt「Goodwill Batumi」（品ぞろえの分類）",
      "url": "https://wolt.com/en/geo/batumi/venue/goodwill-batumi",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Goodwill Batumi",
    "went": false
   },
   {
    "id": "carrefour",
    "name": "カルフール（スーパー）",
    "what": "Tbel-Abuseridze 通りのスーパー。Wolt の品ぞろえの分類に「ドライフルーツ、チュルチヘラ」がある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Carrefour+Batumi",
    "src": [
     {
      "name": "Wolt「Carrefour Batumi」（品ぞろえの分類）",
      "url": "https://wolt.com/en/geo/batumi/venue/carrefour-batumi",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Carrefour Batumi"
   },
   {
    "id": "spar",
    "name": "スパー（スーパー）",
    "what": "ガルギラゼ通りのスーパー。Wolt に、ボルジョミの水（1リットル）と、トケマリのソースが載る。",
    "maps": "https://www.google.com/maps/search/?api=1&query=SPAR+Gorgiladze+Batumi",
    "src": [
     {
      "name": "Wolt「SPAR Gorgiladze」（品ぞろえ）",
      "url": "https://wolt.com/en/geo/batumi/venue/spar-gorgiladze",
      "seen": "2026-12-11"
     }
    ],
    "roman": "SPAR Gorgiladze",
    "went": false
   },
   {
    "id": "magniti",
    "name": "マグニティ（スーパー）",
    "what": "プーシキン通りのスーパー。Wolt の品ぞろえの分類に「ケチャップとトケマリ」「アジカとマスタード」がある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Magniti+Batumi+Pushkini",
    "src": [
     {
      "name": "Wolt「Magniti Batumi Pushkini」（品ぞろえの分類）",
      "url": "https://wolt.com/en/geo/batumi/venue/magniti-pushkini",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Magniti Batumi Pushkini",
    "went": false
   }
  ],
  "map": {
   "mid": "1X4zSrUf0jgDhwpMcCU-PPM-s4ygY_20",
   "title": "バトゥミ｜買いたいもの",
   "ll": "41.6413,41.6240",
   "z": 14,
   "pins": 4
  }
 },
 "videos": {
  "streams": {
   "country": "georgia",
   "city": "バトゥミ"
  },
  "shorts": []
 },
 "basics": {
  "summary": [
   {
    "id": "access",
    "icon": "train",
    "label": "行き方",
    "value": "鉄道で約4時間",
    "lead": "トビリシから。2等35ラリ",
    "to": "#guide-airport"
   },
   {
    "id": "days",
    "icon": "suitcase",
    "label": "何日いる？",
    "value": "2〜4日",
    "lead": "街2日、日帰りこみ4日",
    "to": "#guide-days"
   },
   {
    "id": "budget",
    "icon": "wallet",
    "label": "お金",
    "value": "往復 39ラリ",
    "lead": "ケーブルカー。約2,440円",
    "to": "#budget"
   },
   {
    "id": "safety",
    "icon": "key",
    "label": "治安",
    "value": "おおむね安全",
    "lead": "スリと野犬に気をつける",
    "to": "#guide-safety"
   }
  ],
  "guides": [
   {
    "id": "airport",
    "icon": "train",
    "title": "バトゥミへの行きかた",
    "lead": "トビリシから鉄道で約4時間",
    "parts": [
     {
      "h": "鉄道",
      "text": "トビリシから約4時間。2026年8月に、5時間30分から短くなった。1日2便以上ある。"
     },
     {
      "h": "",
      "text": "運賃の目安は、2等35ラリ（約2,190円）・1等75ラリ（約4,690円）・ビジネス125ラリ（約7,820円）。2026年8月の旅行ガイドの額。"
     },
     {
      "h": "",
      "text": "切符は20日前から、窓口・ネット・アプリで買える。夏の週末は海をめざす地元の人で混むので、早めに予約する。"
     },
     {
      "h": "",
      "text": "バトゥミ中央駅は、街の中心から約3km。市バスの3番・8番・10番・10a番が中心へ行く。"
     },
     {
      "h": "バス",
      "text": "トビリシから6〜7時間で、40〜50ラリ（約2,500〜3,130円）が目安。ミニバン（マルシュルートカ）は5〜7時間で、35ラリ（約2,190円）を現金で払う。"
     },
     {
      "h": "空港から",
      "text": "バトゥミ国際空港（BUS）は、中心から約7km。イスタンブール・バクー・テルアビブ・トビリシなどから飛ぶ。"
     },
     {
      "h": "",
      "text": "ターミナルの前から出る市バスの10番などで、市内まで20〜30分。空港を出る最後のバスは21時55分（2026年10月の旅行ガイド）。"
     },
     {
      "h": "",
      "text": "配車アプリの Bolt なら、中心まで約12ラリ（約750円）、中央駅まで約15ラリ（約940円）が目安。"
     },
     {
      "h": "入国に要るもの",
      "text": "2026年1月1日から、旅行者は入国のときに健康・傷害の保険の証書が要る。日本の人は、1年までの滞在なら査証が要らない。"
     }
    ],
    "src": [
     {
      "name": "Georgia Today「Tbilisi–Batumi Train Time Cut to Four Hours」（2026年8月6日）",
      "url": "https://georgiatoday.ge/georgian-railway-ceo-abashidze-tbilisi-batumi-train-time-cut-to-four-hours/",
      "seen": "2026-12-24"
     },
     {
      "name": "Wander-Lush「Tbilisi to Batumi」（2026年8月2日更新）",
      "url": "https://wander-lush.org/tbilisi-to-batumi-train-bus/",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-11"
     },
     {
      "name": "ジョージア鉄道「Passenger Traffic」",
      "url": "https://www.railway.ge/en/passenger-traffic/",
      "seen": "2026-12-24"
     },
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Travel to Ajara」",
      "url": "https://visitajara.com/en/travel-ajara",
      "seen": "2026-12-24"
     },
     {
      "name": "バトゥミ国際空港「Bus」",
      "url": "https://batumiairport.com/en-EN/to-from-the-airport/page/bus",
      "seen": "2026-12-24"
     },
     {
      "name": "Wander-Lush「Batumi Airport to City Centre」（2026年10月13日更新）",
      "url": "https://wander-lush.org/batumi-airport-to-city-centre/",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア外務省（在スロベニア大使館）「Travel insurance」",
      "url": "https://slovenia.mfa.gov.ge/en/samogzauro_dazgveva",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア外務省（在スイス大使館）「入国する旅行者の保険の義務」（2026年1月15日）",
      "url": "https://switzerland.mfa.gov.ge/en/news/370174-saqartveloshi-mogzaurobis-msurvelta-sakuradghebod",
      "seen": "2026-12-24"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-09-19",
     "scene": {
      "v": "XyPrrtjDKnE",
      "t": 680,
      "date": "2025-09-19"
     },
     "story": [
      "2025年9月19日は、バスでバトゥミに来ました。前に乗ったときは、15分前に着いたら満席で、持ち込みの椅子に座ることに。この日は1時間15分前に行って、肘掛けの付いた席を取りました。"
     ]
    }
   },
   {
    "id": "days",
    "icon": "suitcase",
    "title": "何日いる？",
    "lead": "街と海辺で2日、日帰りまで入れて4日",
    "parts": [
     {
      "h": "1日目",
      "text": "旧市街のヨーロッパ広場から、海ぞいの大通りへ。夜は、アリとニノの像と踊る噴水。"
     },
     {
      "h": "2日目",
      "text": "北の植物園を2〜3時間歩いて、戻ったらケーブルカーで街と海を見下ろす。"
     },
     {
      "h": "3日目",
      "text": "南のゴニオ要塞か、山のほうのタマル女王の橋と滝へ、半日の遠出。"
     },
     {
      "h": "4日目",
      "text": "もう1日あれば、北の海ぞいのペトラ要塞とコブレティへ日帰り。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Ali and Nino (sculpture)」",
      "url": "https://en.wikipedia.org/wiki/Ali_and_Nino_(sculpture)",
      "seen": "2026-12-11"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Dancing Fountains (Old Boulevard)」",
      "url": "https://visitajara.com/en/sights/170",
      "seen": "2026-12-24"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Batumi Botanical Garden」",
      "url": "https://visitajara.com/en/sights/3",
      "seen": "2026-12-24"
     },
     {
      "name": "アルゴ・ケーブルカー公式「FAQ」",
      "url": "https://argo-batumi.ge/en/faq",
      "seen": "2026-12-24"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Gonio Apsaros Fortress」",
      "url": "https://visitajara.com/en/sights/189",
      "seen": "2026-12-24"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Petra Castle」",
      "url": "https://visitajara.com/en/sights/45",
      "seen": "2026-12-24"
     },
     {
      "name": "Wikipedia「Kobuleti」",
      "url": "https://en.wikipedia.org/wiki/Kobuleti",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "transit",
    "icon": "bus",
    "title": "街の中の足",
    "lead": "中心は歩ける。タクシーは乗る前に値段を決める",
    "parts": [
     {
      "h": "",
      "text": "中心は歩ける。大通り（ブルヴァル）の海ぞいを歩くのが気持ちいい。"
     },
     {
      "h": "",
      "text": "泊まるなら、旧市街とそのまわりの中心部が、初めての人に向くとされる。"
     },
     {
      "h": "",
      "text": "市バスは現金では乗れず、カードをかざす。1回0.70ラリで、海外のクレジットカードは約1ラリ（2026年10月の案内）。空港とアジャラ観光局の頁には、0.30ラリと載っている。"
     },
     {
      "h": "",
      "text": "バス路線は batbus.app や Yandex Maps で調べられる。"
     },
     {
      "h": "",
      "text": "自転車は、貸し出しの BatumVelo で、浜ぞいを走れる。"
     },
     {
      "h": "",
      "text": "ジョージアのタクシーの多くはメーターが無い。乗る前に値段を決める。降りるときに数倍の料金を言われるトラブルがある。配車アプリの Bolt も使える。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "Loudavým krokem「バトゥミ旅行ガイド」（2026年11月18日更新）",
      "url": "https://loudavymkrokem.cz/ja/batumi-georgia-travel-guide/",
      "seen": "2026-12-24"
     },
     {
      "name": "Wander-Lush「Things to Do in Batumi」（2026年2月7日更新）",
      "url": "https://wander-lush.org/things-to-do-in-batumi-georgia/",
      "seen": "2026-12-24"
     },
     {
      "name": "Wander-Lush「Batumi Airport to City Centre」（2026年10月13日更新）",
      "url": "https://wander-lush.org/batumi-airport-to-city-centre/",
      "seen": "2026-12-24"
     },
     {
      "name": "Madloba「Batumi public transport fares」（2026年10月2日確認）",
      "url": "https://madloba.info/en/faq/city-transport-and-parking/batumi-public-transport-fares/",
      "seen": "2026-12-24"
     },
     {
      "name": "バトゥミ国際空港「Bus」",
      "url": "https://batumiairport.com/en-EN/to-from-the-airport/page/bus",
      "seen": "2026-12-24"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Travel to Ajara」",
      "url": "https://visitajara.com/en/travel-ajara",
      "seen": "2026-12-24"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-10-28",
     "scene": {
      "v": "xxQ4XafROrQ",
      "t": 1200,
      "date": "2025-10-28"
     },
     "story": [
      "2025年10月28日は、市バスで空港のほうへ。乗り方が分からないと話したら、ホステルの同居人が一緒に来てくれました。調べたときは30分だったのに、1時間かかりました。掲示がジョージア語だけで、英語が無いのが難しかったです。"
     ]
    }
   },
   {
    "id": "pay",
    "icon": "currency",
    "title": "払いかたとチップ",
    "lead": "通貨はラリ。小さな札を持つ",
    "parts": [
     {
      "h": "",
      "text": "通貨はラリ（GEL）。1ラリは約62.6円（2026年12月24日のジョージア国立銀行のレート）。"
     },
     {
      "h": "",
      "text": "紙幣は1・2・5・10・20・50・100ラリで、200ラリはあまり使われない。大きな札は使いにくいので、小さな札を持つ。"
     },
     {
      "h": "",
      "text": "大きな町のレストランは、10%のサービス料を付けることが多い。品書きに書いていないこともあるので、聞いて確かめる。"
     },
     {
      "h": "",
      "text": "30,000ラリ相当額以上の現金は、出入国のときに申告する。"
     }
    ],
    "src": [
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "sim",
    "icon": "sim",
    "title": "ネットと SIM",
    "lead": "電波はマグティ、連絡は WhatsApp",
    "parts": [
     {
      "h": "",
      "text": "トビリシの空港に、携帯の会社の窓口がある。"
     },
     {
      "h": "",
      "text": "マグティが電波のつながりがいちばんよいと言われる。出発前に、アプリで eSIM を設定することもできる。"
     },
     {
      "h": "",
      "text": "宿・運転手・レストランとの連絡は、WhatsApp が多い。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "safety",
    "icon": "key",
    "title": "治安のコツ",
    "lead": "スリと、野犬と、荒い運転に気をつける",
    "parts": [
     {
      "h": "街のようす",
      "text": "バトゥミはおおむね安全で、運転はトビリシより慎重とされる。"
     },
     {
      "h": "スリ",
      "text": "物乞いは、トビリシより積極的に近づくとされる。旧市街の広場「ピアッツァ」の南の一帯は、子どものスリがいる。"
     },
     {
      "h": "野犬と車",
      "text": "野犬が多い。毎年、日本人の旅行者がかまれている。近づかず、触らない。"
     },
     {
      "h": "",
      "text": "運転は荒く、信号を守らない車も多い。歩くときも、車に気をつける。"
     },
     {
      "h": "水道水",
      "text": "水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Batumi」",
      "url": "https://en.wikivoyage.org/wiki/Batumi",
      "seen": "2026-12-11"
     },
     {
      "name": "アジャラ観光局（Visit Ajara）「Piazza」",
      "url": "https://visitajara.com/en/sights/142",
      "seen": "2026-12-24"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-10-12",
     "scene": {
      "v": "JhnGIj_w3Is",
      "t": 330,
      "date": "2025-10-12"
     },
     "story": [
      "2025年10月、野良猫に引っかかれて急いで病院へ行き、狂犬病のワクチンを5回打ちました。治療に1ヶ月ほどかかりました。",
      "夜も賑わっていて、散歩しやすい街です。ただ、夜中に散歩していると、タバコを1本くれと声をかけられることが多いです。2月5日は、小さい子どもに、お腹が空いたとお金をせがまれました。"
     ]
    }
   },
   {
    "id": "phrases",
    "icon": "phrase",
    "title": "ジョージア語のひとこと",
    "lead": "გამარჯობა（ガマルジョバ）＝こんにちは",
    "parts": [],
    "src": [
     {
      "name": "Wikivoyage「Georgian phrasebook」",
      "url": "https://en.wikivoyage.org/wiki/Georgian_phrasebook",
      "seen": "2026-12-11"
     }
    ],
    "words": [
     {
      "local": {
       "text": "გამარჯობა",
       "lang": "ka",
       "roman": "gamarjoba",
       "kana": "ガマルジョバ"
      },
      "jp": "こんにちは"
     },
     {
      "local": {
       "text": "დილა მშვიდობისა",
       "lang": "ka",
       "roman": "dila mshvidobisa",
       "kana": "ディラ・ムシュヴィドビサ"
      },
      "jp": "おはようございます"
     },
     {
      "local": {
       "text": "საღამო მშვიდობისა",
       "lang": "ka",
       "roman": "saghamo mshvidobisa",
       "kana": "サガモ・ムシュヴィドビサ"
      },
      "jp": "こんばんは"
     },
     {
      "local": {
       "text": "გმადლობთ",
       "lang": "ka",
       "roman": "gmadlobt",
       "kana": "グマドロブト"
      },
      "jp": "ありがとう"
     },
     {
      "local": {
       "text": "დიახ",
       "lang": "ka",
       "roman": "diakh",
       "kana": "ディアフ"
      },
      "jp": "はい"
     },
     {
      "local": {
       "text": "არა",
       "lang": "ka",
       "roman": "ara",
       "kana": "アラ"
      },
      "jp": "いいえ"
     },
     {
      "local": {
       "text": "უკაცრავად",
       "lang": "ka",
       "roman": "ukatsravad",
       "kana": "ウカツラヴァド"
      },
      "jp": "すみません（呼びかけ）"
     },
     {
      "local": {
       "text": "თუ შეიძლება",
       "lang": "ka",
       "roman": "tu sheidzleba",
       "kana": "トゥ・シェイズレバ"
      },
      "jp": "お願いします"
     },
     {
      "local": {
       "text": "რა ღირს?",
       "lang": "ka",
       "roman": "ra ghirs",
       "kana": "ラ・ギルス？"
      },
      "jp": "これはいくらですか？"
     },
     {
      "local": {
       "text": "ნახვამდის",
       "lang": "ka",
       "roman": "nakhvamdis",
       "kana": "ナフヴァムディス"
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
   "lead": "海に入るなら夏。雨は秋に多い",
   "parts": [
    {
     "h": "歩きやすい季節",
     "text": "海で過ごすなら夏。平年の最高気温は7月31.1℃・8月30.9℃。雨は9〜11月に多く、月に300mmを超える。"
    },
    {
     "h": "祝日",
     "text": "1月1・2日（新年）、1月7日（クリスマス）、1月19日（洗礼祭）、3月3日（母の日）、3月8日（女性の日）、4月9日（国民統合の日）、復活祭の4日間（春。日は年で変わる）、5月9日（戦勝記念日）、5月12日（聖アンデレの日）、5月17日（家族の日）、5月26日（独立記念日）、8月28日（聖母の日）、10月14日（ムツヘタの日）、11月23日（聖ゲオルギの日）。"
    },
    {
     "h": "時差",
     "text": "ジョージアは UTC+4 で、日本より5時間遅い。"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Batumi」",
     "url": "https://en.wikipedia.org/wiki/Batumi",
     "seen": "2026-12-11"
    },
    {
     "name": "アジャラ観光局（Visit Ajara）「Useful information」",
     "url": "https://visitajara.com/en/useful-information",
     "seen": "2026-12-24"
    },
    {
     "name": "PB Services「Georgia's 2027 Working Calendar」",
     "url": "https://pbservices.ge/blog/georgias-2027-working-calendar/",
     "seen": "2026-12-24"
    }
   ]
  },
  "budget": {
   "rows": [],
   "tips": [],
   "days": [],
   "extras": [
    {
     "label": "トビリシからの鉄道（2等。2026年8月の目安）",
     "local": "35ラリ",
     "yen": "2,190円",
     "src": [
      {
       "name": "Wander-Lush「Tbilisi to Batumi」（2026年8月2日更新）",
       "url": "https://wander-lush.org/tbilisi-to-batumi-train-bus/",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "トビリシからのバス（2026年8月の目安）",
     "local": "40〜50ラリ",
     "yen": "2,500〜3,130円",
     "src": [
      {
       "name": "Wander-Lush「Tbilisi to Batumi」（2026年8月2日更新）",
       "url": "https://wander-lush.org/tbilisi-to-batumi-train-bus/",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "空港から中心まで（配車アプリの Bolt。2026年10月の目安）",
     "local": "12ラリ",
     "yen": "750円",
     "src": [
      {
       "name": "Wander-Lush「Batumi Airport to City Centre」（2026年10月13日更新）",
       "url": "https://wander-lush.org/batumi-airport-to-city-centre/",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "市バス1回（海外のクレジットカード。2026年10月の目安）",
     "local": "1ラリ",
     "yen": "60円",
     "src": [
      {
       "name": "Wander-Lush「Batumi Airport to City Centre」（2026年10月13日更新）",
       "url": "https://wander-lush.org/batumi-airport-to-city-centre/",
       "seen": "2026-12-24"
      },
      {
       "name": "Madloba「Batumi public transport fares」（2026年10月2日確認）",
       "url": "https://madloba.info/en/faq/city-transport-and-parking/batumi-public-transport-fares/",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "アルゴ・ケーブルカー（往復）",
     "local": "39ラリ",
     "yen": "2,440円",
     "src": [
      {
       "name": "アルゴ・ケーブルカー公式「FAQ」",
       "url": "https://argo-batumi.ge/en/faq",
       "seen": "2026-12-24"
      },
      {
       "name": "アジャラ観光局（Visit Ajara）「Cable car Argo」",
       "url": "https://visitajara.com/en/entertainments/128",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "バトゥミ植物園",
     "local": "25ラリ",
     "yen": "1,560円",
     "src": [
      {
       "name": "アジャラ観光局（Visit Ajara）「Batumi Botanical Garden」",
       "url": "https://visitajara.com/en/sights/3",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "ゴニオ要塞",
     "local": "15ラリ",
     "yen": "940円",
     "src": [
      {
       "name": "アジャラ観光局（Visit Ajara）「Gonio Apsaros Fortress」",
       "url": "https://visitajara.com/en/sights/189",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "ペトラ要塞",
     "local": "15ラリ",
     "yen": "940円",
     "src": [
      {
       "name": "アジャラ観光局（Visit Ajara）「Petra Castle」",
       "url": "https://visitajara.com/en/sights/45",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "アルファベットタワー",
     "local": "5〜20ラリ",
     "yen": "310〜1,250円",
     "src": [
      {
       "name": "アジャラ観光局（Visit Ajara）「Alphabetic Tower」",
       "url": "https://visitajara.com/en/sights/197",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "アジャルリ・ハチャプリ（ドヴェリ・アンバリ。Wolt の品書き）",
     "local": "18ラリ",
     "yen": "1,130円",
     "src": [
      {
       "name": "Wolt「Dzveli Ambari」（バトゥミ）",
       "url": "https://wolt.com/en/geo/batumi/restaurant/dzveli-ambari",
       "seen": "2026-12-11"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    },
    {
     "label": "牛のヒンカリ10個（ドヴェリ・アンバリ。Wolt の品書き）",
     "local": "25ラリ",
     "yen": "1,560円",
     "src": [
      {
       "name": "Wolt「Dzveli Ambari」（バトゥミ）",
       "url": "https://wolt.com/en/geo/batumi/restaurant/dzveli-ambari",
       "seen": "2026-12-11"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-11"
      }
     ]
    }
   ],
   "rate": "1ラリは約62.6円。ジョージアのラリ（GEL）は変動相場で、円は100円＝1.5976ラリ・1ユーロ＝2.7608ラリ（2026年12月24日のジョージア国立銀行のレート）で直した。",
   "rateSrc": [
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-11"
    }
   ],
   "note": {
    "date": "2025-09-19",
    "scene": {
     "v": "XyPrrtjDKnE",
     "t": 2230,
     "date": "2025-09-19"
    },
    "story": [
     "2025年の9月に着いたときのホステルは1泊1,000円で、11月は月2万5,000円。海から歩いて5分ほどの街の真ん中なので、めちゃ安いです。食費は1日1,500円ほどでした。パン屋の豆のパンは100円ほど。チーズパンは、300円の店も150円の店もありました。散歩のたびに使う公衆トイレは、1ラリ（50円ぐらい）。ケーブルカーとクルージングは結構高くて、11月29日は出かけるのをやめました。"
    ]
   }
  },
  "pack": [
   {
    "icon": "firstaid",
    "label": "海外旅行の保険の証書",
    "why": "2026年1月1日から、旅行者は健康・傷害の保険に入ることが義務になった。補償は30,000ラリ以上で、滞在の全期間をカバーすること。証書は英語かジョージア語、紙か電子で見せる。医療機器は十分でなく、英語が通じる病院はほとんどない。",
    "src": [
     {
      "name": "ジョージア外務省（在スロベニア大使館）「Travel insurance」",
      "url": "https://slovenia.mfa.gov.ge/en/samogzauro_dazgveva",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア外務省（在スイス大使館）「入国する旅行者の保険の義務」（2026年1月15日）",
      "url": "https://switzerland.mfa.gov.ge/en/news/370174-saqartveloshi-mogzaurobis-msurvelta-sakuradghebod",
      "seen": "2026-12-24"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "icon": "passport",
    "label": "パスポート",
    "why": "日本の人は、1年までの滞在なら査証が要らない。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "icon": "umbrella",
    "label": "雨具",
    "why": "バトゥミはジョージアでもコーカサスでも、いちばん雨の多い街。年に約2,500mm降る。",
    "src": [
     {
      "name": "Wikipedia「Batumi」",
      "url": "https://en.wikipedia.org/wiki/Batumi",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "icon": "sunglasses",
    "label": "夏は日差しの備え",
    "why": "7月の平年の最高気温は31.1℃。",
    "src": [
     {
      "name": "Wikipedia「Batumi」",
      "url": "https://en.wikipedia.org/wiki/Batumi",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "icon": "bottle",
    "label": "水のボトル",
    "why": "水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ]
   }
  ],
  "climate": {
   "months": [
    {
     "hi": 6.6,
     "lo": 4.3,
     "mm": 235
    },
    {
     "hi": 7.6,
     "lo": 4.0,
     "mm": 183
    },
    {
     "hi": 12.3,
     "lo": 5.5,
     "mm": 157
    },
    {
     "hi": 18.6,
     "lo": 9.1,
     "mm": 90
    },
    {
     "hi": 22.8,
     "lo": 12.9,
     "mm": 93
    },
    {
     "hi": 27.7,
     "lo": 17.0,
     "mm": 141
    },
    {
     "hi": 31.1,
     "lo": 19.9,
     "mm": 165
    },
    {
     "hi": 30.9,
     "lo": 20.3,
     "mm": 221
    },
    {
     "hi": 26.1,
     "lo": 17.1,
     "mm": 330
    },
    {
     "hi": 19.4,
     "lo": 13.5,
     "mm": 322
    },
    {
     "hi": 12.4,
     "lo": 9.2,
     "mm": 306
    },
    {
     "hi": 7.6,
     "lo": 6.1,
     "mm": 278
    }
   ],
   "note": "平均最高と平均最低。バトゥミ（Wikipedia の気候表の平年値）",
   "src": [
    {
     "name": "Wikipedia「Batumi」",
     "url": "https://en.wikipedia.org/wiki/Batumi",
     "seen": "2026-12-11"
    }
   ]
  },
  "help": {
   "calls": [
    {
     "num": "112",
     "label": "警察・救急・消防",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
       "seen": "2026-12-11"
      }
     ]
    }
   ],
   "embassy": {
    "name": "在ジョージア日本国大使館",
    "address": "64b Ilia Chavchavadze Avenue, Tbilisi 0162（9階）",
    "tel": "（国番号995）32-275-2111",
    "note": "大使館はトビリシにある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Embassy+of+Japan+in+Georgia+Tbilisi",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ]
   }
  }
 },
 "published": "2026-12-11",
 "updated": "2026-12-24",
 "hash": "6dc417c5e4a7f0ac"
}
/* END GUIDE */;
