/**
 * カズベキのガイドブック（`/travel/georgia/kazbegi`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/guide/georgia/kazbegi/guidebook.json`（骨組みと事実）・`compose.json`（組み立て）・`streams/YYYY/MM/*.facts.json`。
 * 直すならそちらを直して、`python3 python/guidebook_bake.py georgia/kazbegi` で焼き直す。
 * 一言の字と場面の秒は facts から写している（組み立てには、どの項目の一言かしか無い）。
 */
import type { Guidebook } from "./types";

export const KAZBEGI: Guidebook = /* BEGIN GUIDE */
{
 "country": "georgia",
 "city": "kazbegi",
 "name": "カズベキ",
 "kicker": "ジョージア",
 "local": {
  "text": "სტეფანწმინდა",
  "lang": "ka",
  "roman": "Stepantsminda"
 },
 "lead": "コーカサスの峰に抱かれた 山の町 カズベキ",
 "cover": {
  "src": "/guide/georgia/kazbegi/photos/gergeti-trinity-church-kazbegi-483e5fe9-960.webp",
  "small": "/guide/georgia/kazbegi/photos/gergeti-trinity-church-kazbegi-483e5fe9-500.webp",
  "w": 960,
  "h": 640,
  "alt": "緑の稜線の上に立つゲルゲティ三位一体教会",
  "kind": "photo",
  "credit": {
   "by": "Stefan Wisselink",
   "lic": "CC BY 2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Gergeti_Trinity_Church,_Kazbegi.jpg"
  }
 },
 "title": "カズベキ観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜ジョージア",
 "description": "ジョージアの山の町カズベキ（カズベギ）の観光ガイド。トビリシから20ラリ・約3〜4時間、ゲルゲティ三位一体教会へは歩いて片道1〜2時間。見どころマップとやりたいこと8つ、1泊2日の回り方、予算と治安。",
 "rate": {
  "unit": "ラリ",
  "yen": 62.59,
  "date": "2026-12-24"
 },
 "about": {
  "cards": [
   {
    "id": "name",
    "icon": "signpost",
    "q": "なぜ名前が違う？",
    "a": "町の名は、修道士ステパンにちなむステパンツミンダ。1925年にカズベギ（カズベキ）と改められ、2006年に戻った。",
    "src": [
     {
      "name": "Wikipedia「Stepantsminda」",
      "url": "https://en.wikipedia.org/wiki/Stepantsminda",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "kazbek",
    "icon": "mountain",
    "q": "カズベク山って？",
    "a": "標高5,054mの休火山。神々から火を盗んだアミラニが鎖でつながれた山と、民話は語る。",
    "src": [
     {
      "name": "Wikipedia「Mount Kazbek」",
      "url": "https://en.wikipedia.org/wiki/Mount_Kazbek",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "church",
    "icon": "church",
    "q": "なぜ山の上に教会？",
    "a": "ゲルゲティ三位一体教会は、侵略のときに宝物庫になった。中世には聖ニノの十字架が隠された。",
    "src": [
     {
      "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
      "url": "https://georgia.travel/kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国家観光局（georgia.travel）「Gergeti Trinity Church」",
      "url": "https://georgia.travel/gergeti-trinity-church",
      "seen": "2026-12-11"
     }
    ]
   }
  ],
  "areas": [
   {
    "id": "town",
    "name": "ステパンツミンダ",
    "color": "#ffd98a",
    "lead": "広場のまわりに、食堂と民宿が集まる山の町",
    "see": [],
    "plan": [
     2,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Stepantsminda」",
      "url": "https://en.wikipedia.org/wiki/Stepantsminda",
      "seen": "2026-12-11"
     },
     {
      "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
      "url": "https://georgia.travel/kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "Madloba「Stepantsminda Historical Museum」（2026年12月24日更新）",
      "url": "https://madloba.info/en/region-mtskheta-mtianeti/museums/history-museum-in-stepantsminda",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「სტეფანწმინდა」",
      "url": "https://www.openstreetmap.org/relation/15904860",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ალექსანდრე ყაზბეგის მოედანი」",
      "url": "https://www.openstreetmap.org/node/12367474156",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「სტეფანწმინდის ისტორიული მუზეუმი. ალექსანდრე ყაზბეგის სახლ-მუზეუმი」",
      "url": "https://www.openstreetmap.org/way/293945171",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ყაზბეგი გუდ ფუდ」",
      "url": "https://www.openstreetmap.org/node/1207165689",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「Maisi」",
      "url": "https://www.openstreetmap.org/way/1206948263",
      "seen": "2026-12-11"
     }
    ],
    "body": "カズベク山とゲルゲティ三位一体教会はここから見える。郷土史の博物館は休館中（2026年12月）。",
    "local": {
     "text": "სტეფანწმინდა",
     "lang": "ka",
     "roman": "Stepantsminda"
    }
   },
   {
    "id": "gergeti",
    "name": "ゲルゲティ三位一体教会周辺",
    "color": "#d9ccf5",
    "lead": "町の上の丘に、標高2,170mのゲルゲティ三位一体教会が建つ",
    "see": [
     "gergeti"
    ],
    "plan": [
     1,
     2,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Gergeti Trinity Church」",
      "url": "https://en.wikipedia.org/wiki/Gergeti_Trinity_Church",
      "seen": "2026-12-11"
     },
     {
      "name": "ジョージア国家観光局（georgia.travel）「Gergeti Trinity Church」",
      "url": "https://georgia.travel/gergeti-trinity-church",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「გერგეთის სამების ეკლესია」",
      "url": "https://www.openstreetmap.org/way/122024199",
      "seen": "2026-12-11"
     }
    ],
    "body": "うしろにカズベク山がそびえる。",
    "local": {
     "text": "გერგეთის სამების ეკლესია",
     "lang": "ka",
     "roman": "Gergetis Samebis eklesia"
    }
   },
   {
    "id": "dariali",
    "name": "ダリアリ渓谷周辺",
    "color": "#bfe3d0",
    "lead": "町の北、ロシアとの国境へ向かう軍用道路ぞいの渓谷",
    "see": [],
    "plan": [
     2,
     2,
     1
    ],
    "src": [
     {
      "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
      "url": "https://georgia.travel/kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "Wikipedia「Darial Gorge」",
      "url": "https://en.wikipedia.org/wiki/Dariali_Gorge",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「დარიალის ხეობა」",
      "url": "https://www.openstreetmap.org/node/2705926994",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「გველეთის ჩანჩქერი」",
      "url": "https://www.openstreetmap.org/node/10311278620",
      "seen": "2026-12-11"
     }
    ],
    "body": "グヴェレティの滝がある。",
    "local": {
     "text": "დარიალის ხეობა",
     "lang": "ka",
     "roman": "Darialis kheoba"
    }
   }
  ]
 },
 "todo": [
  {
   "id": "gergeti",
   "title": "ゲルゲティ三位一体教会まで歩きたい！",
   "lead": "標高2,170m、カズベク山を背にした教会へ",
   "what": "町から丘の上のゲルゲティ三位一体教会まで、歩いて上る。カズベク山を背に立つ14世紀の教会で、町のいちばんの名所。中世には聖ニノの十字架が隠された。いまはトビリシのシオニ教会にある。",
   "how": "道は4つ。車道は約6kmで約2時間、比較的楽な小道は約1時間45分、急な道は約1時間（冬は通れない）。4つめは川ぞいの道で、はじめは平らなまま、山を回り込みながら少しずつ上る。歩かないなら、広場から4WDのタクシーで10〜15分。",
   "time": "片道1〜2時間で、400m以上を上る。一年じゅう歩けるが、冬は雪が積もる。カズベク山の頂上がすっきり見えるのは、たいてい午前10時ごろまで。",
   "money": "教会は入場無料。町からのタクシーは往復で、1台50〜100ラリ（約3,130〜6,260円）、1人なら15〜25ラリ（約940〜1,560円）が目安。案内によって額に幅があるので、待ち時間も入れた額を、乗る前に決める。",
   "tip": "教会の中は禁煙・撮影禁止。男性は長ズボン。女性は肩とひざ、髪をおおう。入口にスカーフが用意されている。女性は、布を腰に巻いてスカートのようにする決まりも多い。",
   "route": "教会の裏の稜線を越えると、ゲルゲティ氷河の入口へ続く。",
   "see": [
    "gergeti",
    "kazbek"
   ],
   "src": [
    {
     "name": "Wikivoyage「Kazbegi」",
     "url": "https://en.wikivoyage.org/wiki/Kazbegi",
     "seen": "2026-12-24"
    },
    {
     "name": "Wikipedia「Gergeti Trinity Church」",
     "url": "https://en.wikipedia.org/wiki/Gergeti_Trinity_Church",
     "seen": "2026-12-11"
    },
    {
     "name": "ジョージア国家観光局（georgia.travel）「Gergeti Trinity Church」",
     "url": "https://georgia.travel/gergeti-trinity-church",
     "seen": "2026-12-11"
    },
    {
     "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
     "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
     "seen": "2026-12-24"
    },
    {
     "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
     "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
     "seen": "2026-12-24"
    },
    {
     "name": "Trip.com「ステパンツミンダの観光スポット（2026更新）」",
     "url": "https://jp.trip.com/travel-guide/attraction/stepantsminda-20815/tourist-attractions/type-all-of-cultural-institutions-70-53/",
     "seen": "2026-12-11"
    },
    {
     "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
     "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
     "seen": "2026-12-24"
    },
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-24"
    },
    {
     "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
     "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
     "seen": "2026-12-24"
    }
   ],
   "went": {
    "date": "2026-08-09",
    "scene": {
     "v": "o3QVUx15mg4",
     "t": 7710,
     "date": "2026-08-09"
    },
    "story": [
     "前の年は入り方が分からなくて入れなかった教会の中に、2026年8月9日は入れました！入口には服装の決まりがあって、帽子と短パンはだめ。女性は長ズボンもだめで、ロングスカートなら入れます。教会の近くには、トイレもありました。",
     "下りで失敗。来た道と違う方へ進んで、急斜面を体育座りで下りて、体力を8割使いました。朝の雨で地面が濡れていて、馬も滑るほど。地元の人に道を教わって、下りられました。"
    ],
    "say": "今日は楽勝な山登りかと思ってた"
   }
  },
  {
   "id": "khinkali",
   "title": "ヒンカリを食べたい！",
   "lead": "山の地方で生まれた、ねじった生地の肉汁の包み",
   "what": "ねじった生地に肉と香辛料を包んで煮た、ジョージアのヒンカリを食べる。起こりは、ジョージア東部の山の地方。ペシャヴィ・ヘヴスレティ・ムティウレティの人びとが作ってきたとされる。ステパンツミンダでは、必ず食べたい料理に挙がる。",
   "how": "ほとんどの食堂と民宿で食べられる。",
   "time": "",
   "money": "1個1.5ラリ（約90円）が目安。",
   "tip": "手でつかみ、最初のひと口で汁をすすって、破れないようにする。フォークは使わない。上のねじった所は食べず、皿に残す。食べた数を数えるため。",
   "route": "",
   "see": [],
   "src": [
    {
     "name": "Wikipedia「Khinkali」",
     "url": "https://en.wikipedia.org/wiki/Khinkali",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Georgian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
     "seen": "2026-12-11"
    },
    {
     "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
     "url": "https://georgia.travel/kazbegi",
     "seen": "2026-12-24"
    },
    {
     "name": "MileHacker「Best restaurants in Kazbegi」",
     "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
     "seen": "2026-12-11"
    },
    {
     "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
     "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
     "seen": "2026-12-24"
    },
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-24"
    }
   ],
   "eat": [
    "khinkali",
    "pkhlovana",
    "lobio"
   ]
  },
  {
   "id": "gveleti",
   "title": "グヴェレティの滝を見に行きたい！",
   "lead": "ダリアリ渓谷の滝とハート形の湖",
   "what": "ダリアリ渓谷にあるグヴェレティの滝へ行く。渓谷には、滝のほかにハート形の湖もあり、キャンプ場に決められた所もある。",
   "how": "ステパンツミンダは、ダリアリ渓谷の約10km南にある。渓谷にはジョージア軍用道路が通る。",
   "time": "滝までは往復で約4km、約1時間。",
   "money": "",
   "tip": "ロシアとの国境周辺地域について、外務省は「レベル2（不要不急の渡航中止）」を出している（2025年2月10日）。出かける前に最新の情報を見る。",
   "route": "",
   "see": [
    "gveleti",
    "dariali"
   ],
   "src": [
    {
     "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
     "url": "https://georgia.travel/kazbegi",
     "seen": "2026-12-24"
    },
    {
     "name": "Wikipedia「Stepantsminda」",
     "url": "https://en.wikipedia.org/wiki/Stepantsminda",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Darial Gorge」",
     "url": "https://en.wikipedia.org/wiki/Dariali_Gorge",
     "seen": "2026-12-11"
    },
    {
     "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
     "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
     "seen": "2026-12-24"
    },
    {
     "name": "外務省 海外安全ホームページ（ジョージア 危険情報。2025年2月10日）",
     "url": "https://www.anzen.mofa.go.jp/info/pcinfectionspothazardinfo_200.html",
     "seen": "2026-12-24"
    }
   ]
  },
  {
   "id": "juta",
   "title": "ジュタの谷を歩きたい！",
   "lead": "スノ谷の奥の村で、山歩き",
   "what": "スノ谷の奥にあるジュタ村とその谷を歩く。景色のいい山歩きで知られる。",
   "how": "日帰りでも、登山口までの車が要る。ステパンツミンダからジープで上る。道は「長くてかなり怖い」が、行く価値があるとされる。2026年は、村の手前2.6kmで道が閉じている。工事は2026年いっぱいの予定。閉じた所からは歩くか、地元の車に乗る。",
   "time": "町からジュタまで約15.5km。閉じた所から谷を歩くと、往復約13kmで4.5〜5時間。歩ける季節は6〜10月。",
   "money": "閉じた所から村までの地元の車は40ラリ（約2,500円）。",
   "tip": "",
   "route": "手前のスノ村には、17世紀のスノ城がある。",
   "see": [
    "juta"
   ],
   "src": [
    {
     "name": "Wikivoyage「Kazbegi」",
     "url": "https://en.wikivoyage.org/wiki/Kazbegi",
     "seen": "2026-12-24"
    },
    {
     "name": "wander-lush「Juta, Georgia Hike」（2026年6月11日更新）",
     "url": "https://wander-lush.org/juta-georgia-hike/",
     "seen": "2026-12-24"
    },
    {
     "name": "Trip.com「ステパンツミンダの観光スポット（2026更新）」",
     "url": "https://jp.trip.com/travel-guide/attraction/stepantsminda-20815/tourist-attractions/type-all-of-cultural-institutions-70-53/",
     "seen": "2026-12-11"
    },
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-24"
    },
    {
     "name": "Wikipedia「Kazbegi National Park」",
     "url": "https://en.wikipedia.org/wiki/Kazbegi_National_Park",
     "seen": "2026-12-11"
    }
   ]
  },
  {
   "id": "gudauri",
   "title": "グダウリで雪山を滑りたい！",
   "lead": "標高2,200mのスキーリゾート",
   "what": "スキーリゾートのグダウリで滑る。斜面は木の生える限界より上にあり、雪崩が起きにくいとされる。滑走路は合わせて76km以上。",
   "how": "トビリシの北約120km。トビリシのディドゥベ駅から、マルシュルートカが約1時間おきに出る。",
   "time": "シーズンは12月から4月。リフトは10時〜16時（暖かい時期は9時〜17時）に動く。",
   "money": "",
   "tip": "パラグライダーやスピードライディングは、経験のある案内人がつく。カズベキから行くときは、途中のジュヴァリ峠が11〜2月に雪崩の危険で閉まることがある。",
   "route": "ヘリスキーや、カズベク山一帯のスキーツアーもある。",
   "see": [
    "gudauri"
   ],
   "src": [
    {
     "name": "Wikipedia「Gudauri」",
     "url": "https://en.wikipedia.org/wiki/Gudauri",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Gudauri」",
     "url": "https://en.wikivoyage.org/wiki/Gudauri",
     "seen": "2026-12-11"
    },
    {
     "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
     "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
     "seen": "2026-12-24"
    }
   ]
  },
  {
   "id": "military",
   "title": "ジョージア軍用道路を走りたい！",
   "lead": "トビリシからカズベキへ、古い街道を北へ",
   "what": "トビリシとロシアのウラジカフカスを結ぶ全長212kmの街道の、ジョージア側を走る。ロシア軍が1769年に初めて通り、いまの形の道の工事は1799年に始まった。ステパンツミンダから北のダリアル渓谷を抜けると、ロシアとの国境になる。",
   "how": "途中に、アナヌリの要塞・ジュヴァリ峠（標高2,379m）・ロシア・ジョージア友好記念碑がある。",
   "time": "トビリシから車で約2時間55分。",
   "money": "",
   "tip": "車の運転が荒く、道に穴があいている。夜や、路面が凍る冬の移動は避ける。ジュヴァリ峠は11〜2月、雪崩の危険で数時間、ときには1〜3日閉まる。冬は日程に余裕を持つ。",
   "route": "私営のタクシーで、アナヌリの教会とロシア・ジョージア友好記念碑に寄る人もいる。",
   "see": [
    "jvari",
    "friendship",
    "travertine"
   ],
   "src": [
    {
     "name": "Wikipedia「Georgian Military Road」",
     "url": "https://en.wikipedia.org/wiki/Georgian_Military_Road",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Darial Gorge」",
     "url": "https://en.wikipedia.org/wiki/Dariali_Gorge",
     "seen": "2026-12-11"
    },
    {
     "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
     "url": "https://georgia.travel/kazbegi",
     "seen": "2026-12-24"
    },
    {
     "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
     "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
     "seen": "2026-12-24"
    },
    {
     "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
     "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
     "seen": "2026-12-24"
    },
    {
     "name": "Wikivoyage「Kazbegi」",
     "url": "https://en.wikivoyage.org/wiki/Kazbegi",
     "seen": "2026-12-24"
    }
   ]
  },
  {
   "id": "glacier",
   "title": "ゲルゲティ氷河まで足をのばしたい！",
   "lead": "教会のうしろの稜線を越えて、氷河の入口へ",
   "what": "ゲルゲティ三位一体教会の裏の稜線を越えて、標高約3,000mのゲルゲティ氷河の入口まで歩く。カズベク山の氷河は合わせて約135平方km。",
   "how": "",
   "time": "",
   "money": "",
   "tip": "標高が高く、季節を問わず夜は冷える。防寒着を持つ。",
   "route": "頂上を目指すなら、案内人をつけて登る。",
   "see": [
    "gergeti",
    "kazbek"
   ],
   "src": [
    {
     "name": "Wikivoyage「Kazbegi」",
     "url": "https://en.wikivoyage.org/wiki/Kazbegi",
     "seen": "2026-12-24"
    },
    {
     "name": "Wikipedia「Mount Kazbek」",
     "url": "https://en.wikipedia.org/wiki/Mount_Kazbek",
     "seen": "2026-12-11"
    },
    {
     "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
     "url": "https://georgia.travel/kazbegi",
     "seen": "2026-12-24"
    }
   ]
  },
  {
   "id": "guesthouse",
   "title": "民宿で家庭料理の晩ごはんを食べたい！",
   "lead": "山の町の宿に泊まって、食卓を囲む",
   "what": "ステパンツミンダは民宿が多い。泊まって、夕食を宿で食べる。民宿の家庭料理の夕食は、お得で、いちばん満足しやすいとされる。町のレストランは数が少なく、民宿の食事のほうが手軽で安いとされる。",
   "how": "年配の宿主が、着いたマルシュルートカを迎えに来ることがある。",
   "time": "",
   "money": "民宿は1泊19〜30ドル（約3,070〜4,850円）が目安。",
   "tip": "安い民宿は、川の向こう側に多い。",
   "route": "",
   "see": [],
   "src": [
    {
     "name": "Wikivoyage「Kazbegi」",
     "url": "https://en.wikivoyage.org/wiki/Kazbegi",
     "seen": "2026-12-24"
    },
    {
     "name": "MileHacker「Best restaurants in Kazbegi」",
     "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
     "seen": "2026-12-11"
    },
    {
     "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
     "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
     "seen": "2026-12-24"
    },
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-24"
    }
   ],
   "eat": [
    "khinkali",
    "lobio",
    "pkhali"
   ]
  }
 ],
 "see": {
  "items": [
   {
    "id": "gergeti",
    "name": "ゲルゲティ三位一体教会（ツミンダ・サメバ教会）",
    "local": {
     "text": "გერგეთის სამების ეკლესია",
     "lang": "ka",
     "roman": "Gergetis Samebis eklesia"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/gergeti-trinity-church-kazbegi-483e5fe9-960.webp",
     "small": "/guide/georgia/kazbegi/photos/gergeti-trinity-church-kazbegi-483e5fe9-500.webp",
     "w": 960,
     "h": 640,
     "alt": "緑の稜線の上に立つゲルゲティ三位一体教会",
     "kind": "photo",
     "credit": {
      "by": "Stefan Wisselink",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Gergeti_Trinity_Church,_Kazbegi.jpg"
     }
    },
    "body": "標高2,170mの丘にある14世紀の教会。濃い灰色の石を十字形に積み、鐘楼は別に建つ。昔の侵略のときは、司祭と信者が2階に隠れたと伝わる。",
    "facts": [
     {
      "label": "入場",
      "text": "入場は無料。教会の中は禁煙・撮影禁止で、きちんとした服装が求められる"
     },
     {
      "label": "行き方",
      "text": "町から歩いて片道1〜2時間（400m以上を上る）。広場からの車なら10〜15分で、往復は1台50〜100ラリ（約3,130〜6,260円）が目安"
     },
     {
      "label": "服装",
      "text": "男性は長ズボン。女性は肩とひざ、髪をおおう。入口にスカーフが用意されている"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gergeti+Trinity+Church+Stepantsminda",
    "todo": [
     "gergeti",
     "glacier"
    ],
    "src": [
     {
      "name": "Wikipedia「Gergeti Trinity Church」",
      "url": "https://en.wikipedia.org/wiki/Gergeti_Trinity_Church",
      "seen": "2026-12-11"
     },
     {
      "name": "ジョージア国家観光局（georgia.travel）「Gergeti Trinity Church」",
      "url": "https://georgia.travel/gergeti-trinity-church",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Kazbegi」",
      "url": "https://en.wikivoyage.org/wiki/Kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
      "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
      "seen": "2026-12-24"
     },
     {
      "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
      "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-24"
     },
     {
      "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
      "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「გერგეთის სამების ეკლესია」",
      "url": "https://www.openstreetmap.org/way/122024199",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Gergeti_Trinity_Church,_Kazbegi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.662386,
     "lon": 44.62048
    },
    "area": "gergeti"
   },
   {
    "id": "kazbek",
    "name": "カズベク山",
    "local": {
     "text": "მყინვარწვერი",
     "lang": "ka",
     "roman": "Mqinvartsveri"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/snowcapped-mount-kazbek-mqinvart-87d7bcb3-960.webp",
     "small": "/guide/georgia/kazbegi/photos/snowcapped-mount-kazbek-mqinvart-87d7bcb3-500.webp",
     "w": 960,
     "h": 638,
     "alt": "雪をかぶったカズベク山の峰と、ふもとの町",
     "kind": "photo",
     "credit": {
      "by": "Vyacheslav Argenberg",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Snowcapped_Mount_Kazbek_(Mqinvartsveri)_under_setting_sun.jpg"
     }
    },
    "body": "標高5,054mの休火山で、ジョージアで3番目に高い山。ロシアとの国境のすぐ南にあり、町のすぐ西にそびえる。民話では、神々から火を盗んだアミラニ（ギリシャのプロメテウスにあたる）が鎖でつながれた山とされる。",
    "facts": [
     {
      "label": "登る",
      "text": "頂上へは、案内人（ガイド）をつけて登る"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Mount+Kazbek+Stepantsminda",
    "todo": [
     "glacier"
    ],
    "src": [
     {
      "name": "Wikipedia「Mount Kazbek」",
      "url": "https://en.wikipedia.org/wiki/Mount_Kazbek",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Stepantsminda」",
      "url": "https://en.wikipedia.org/wiki/Stepantsminda",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Kazbegi」",
      "url": "https://en.wikivoyage.org/wiki/Kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「მყინვარწვერი - Казбек」",
      "url": "https://www.openstreetmap.org/node/427975406",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Snowcapped_Mount_Kazbek_(Mqinvartsveri)_under_setting_sun.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.696941,
     "lon": 44.518111
    },
    "line": "中心から直線で約9.2km"
   },
   {
    "id": "gveleti",
    "name": "グヴェレティの滝",
    "local": {
     "text": "გველეთის ჩანჩქერი",
     "lang": "ka",
     "roman": "Gveletis chanchkeri"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/gveleti-waterfall-a2331cb5-960.webp",
     "small": "/guide/georgia/kazbegi/photos/gveleti-waterfall-a2331cb5-500.webp",
     "w": 960,
     "h": 640,
     "alt": "岩の割れ目を落ちるグヴェレティの滝",
     "kind": "photo",
     "credit": {
      "by": "UG-GE",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Gveleti_waterfall.jpg"
     }
    },
    "body": "ダリアリ渓谷にある滝。同じ渓谷にハート形の湖もあり、キャンプ場に決められた所もある。",
    "facts": [
     {
      "label": "歩く",
      "text": "往復で約4km、約1時間"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gveleti+Waterfall+Dariali",
    "todo": [
     "gveleti"
    ],
    "src": [
     {
      "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
      "url": "https://georgia.travel/kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
      "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「გველეთის ჩანჩქერი」",
      "url": "https://www.openstreetmap.org/node/10311278620",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Gveleti_waterfall.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.704829,
     "lon": 44.61758
    },
    "line": "中心から直線で約4.7km"
   },
   {
    "id": "dariali",
    "name": "ダリアリ渓谷",
    "local": {
     "text": "დარიალის ხეობა",
     "lang": "ka",
     "roman": "Darialis kheoba"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/dariali-gorge-georgia-2013-67c36cab-960.webp",
     "small": "/guide/georgia/kazbegi/photos/dariali-gorge-georgia-2013-67c36cab-500.webp",
     "w": 960,
     "h": 720,
     "alt": "岩山と森にはさまれたダリアリ渓谷",
     "kind": "photo",
     "credit": {
      "by": "Kober",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Dariali_Gorge,_Georgia._2013.jpg"
     }
    },
    "body": "テレク川が削った長さ約13kmの渓谷で、花崗岩の壁は高さ1,800mに達する。ロシアとの国境にあたり、ジョージア軍用道路が通る。名前は「アラン人の門」を意味するペルシャ語から来た。",
    "facts": [
     {
      "label": "注意",
      "text": "外務省は、ロシアとの国境周辺地域に「レベル2（不要不急の渡航中止）」を出している（2025年2月10日）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dariali+Gorge",
    "todo": [
     "gveleti",
     "military"
    ],
    "src": [
     {
      "name": "Wikipedia「Darial Gorge」",
      "url": "https://en.wikipedia.org/wiki/Dariali_Gorge",
      "seen": "2026-12-11"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 危険情報。2025年2月10日）",
      "url": "https://www.anzen.mofa.go.jp/info/pcinfectionspothazardinfo_200.html",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「დარიალის ხეობა」",
      "url": "https://www.openstreetmap.org/node/2705926994",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Dariali_Gorge,_Georgia._2013.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.736217,
     "lon": 44.636671
    },
    "line": "中心から直線で約8.3km"
   },
   {
    "id": "juta",
    "name": "ジュタの谷",
    "local": {
     "text": "ჯუთა",
     "lang": "ka",
     "roman": "Juta"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/sadzele-pass-hiking-trail-to-jut-e02aefe4-960.webp",
     "small": "/guide/georgia/kazbegi/photos/sadzele-pass-hiking-trail-to-jut-e02aefe4-500.webp",
     "w": 960,
     "h": 643,
     "alt": "茶色い山肌が続く、ジュタへの道",
     "kind": "photo",
     "credit": {
      "by": "Jelger Groeneveld",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Sadzele_Pass_hiking_trail_to_Juta_(Kazbegi)_and_Mt_Roshkakhorkhi.jpg"
     }
    },
    "body": "スノ谷の奥にあるジュタ村とその谷。景色のいい山歩きで知られる。町から約15.5km、ジープで上る道は「長くてかなり怖い」が、行く価値があるとされる。",
    "facts": [
     {
      "label": "行き方",
      "text": "日帰りで行くには、登山口までの車が要る。ステパンツミンダからジープで行く"
     },
     {
      "label": "通行止め",
      "text": "2026年は、村の手前2.6kmで道が閉じている。工事は2026年いっぱいの予定で、地元の車が村まで40ラリ（約2,500円）で運ぶ"
     },
     {
      "label": "歩く",
      "text": "閉じた所から往復約13kmで、4.5〜5時間。歩ける季節は6〜10月"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Juta+Valley",
    "todo": [
     "juta"
    ],
    "src": [
     {
      "name": "Wikivoyage「Kazbegi」",
      "url": "https://en.wikivoyage.org/wiki/Kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "Trip.com「ステパンツミンダの観光スポット（2026更新）」",
      "url": "https://jp.trip.com/travel-guide/attraction/stepantsminda-20815/tourist-attractions/type-all-of-cultural-institutions-70-53/",
      "seen": "2026-12-11"
     },
     {
      "name": "wander-lush「Juta, Georgia Hike」（2026年6月11日更新）",
      "url": "https://wander-lush.org/juta-georgia-hike/",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「ჯუთა」",
      "url": "https://www.openstreetmap.org/way/1412220164",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Sadzele_Pass_hiking_trail_to_Juta_(Kazbegi)_and_Mt_Roshkakhorkhi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.578289,
     "lon": 44.742106
    },
    "line": "中心から直線で約14km"
   },
   {
    "id": "truso",
    "name": "トルソ渓谷",
    "local": {
     "text": "თრუსოს ხეობა",
     "lang": "ka",
     "roman": "Trusos kheoba"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/2024-08-03-truso-valley-2-25c42640-960.webp",
     "small": "/guide/georgia/kazbegi/photos/2024-08-03-truso-valley-2-25c42640-500.webp",
     "w": 960,
     "h": 640,
     "alt": "緑の山にはさまれたトルソ渓谷",
     "kind": "photo",
     "credit": {
      "by": "Alexkom000",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:2024-08-03_Truso_Valley_2.jpg"
     }
    },
    "body": "カズベキ国立公園の中の、高い所にある谷で、テレク川の源。ほとんどの村は無人になり、住む人は29人ほど（多くは季節だけ）とされる。",
    "facts": [
     {
      "label": "歩く",
      "text": "奥まで行くと約21km。途中で登録があるので、パスポートを持っていく"
     },
     {
      "label": "注意",
      "text": "谷の入口で検問があり、書類を見せる必要がある。国境が近く、2018年にはロシアの国境警備隊が、ハイキング中のジョージアの旅行者5人を拘束した"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Truso+Valley",
    "src": [
     {
      "name": "Wikipedia「Truso Valley」",
      "url": "https://en.wikipedia.org/wiki/Truso_Valley",
      "seen": "2026-12-24"
     },
     {
      "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
      "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「თრუსოს ხეობა」",
      "url": "https://www.openstreetmap.org/way/1313553559",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:2024-08-03_Truso_Valley_2.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.619413,
     "lon": 44.349948
    },
    "line": "中心から直線で約23km"
   },
   {
    "id": "friendship",
    "name": "ロシア・ジョージア友好記念碑",
    "local": {
     "text": "Georgia-Russia Friendship Monument",
     "lang": "ka",
     "roman": "Georgia-Russia Friendship Monument"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/1983-monument-near-jvari-pass-ge-73efa695-960.webp",
     "small": "/guide/georgia/kazbegi/photos/1983-monument-near-jvari-pass-ge-73efa695-500.webp",
     "w": 960,
     "h": 640,
     "alt": "谷を見下ろす崖の上の友好記念碑（白黒の写真）",
     "kind": "photo",
     "credit": {
      "by": "Hendrik Wieduwilt",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:1983_monument_near_Jvari_Pass,_Georgia.jpg"
     }
    },
    "body": "ジョージア軍用道路の峠のすぐ先に建つ、コンクリートの大きな記念碑。1983年に、ゲオルギエフスク条約から200年を記念して建てた。",
    "facts": [
     {
      "label": "入場",
      "text": "町から24.3km。入場は無料"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Georgia-Russia+Friendship+Monument+Gudauri",
    "todo": [
     "military"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian Military Road」",
      "url": "https://en.wikipedia.org/wiki/Georgian_Military_Road",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Jvari Pass」",
      "url": "https://en.wikipedia.org/wiki/Jvari_Pass",
      "seen": "2026-12-11"
     },
     {
      "name": "Trip.com「ステパンツミンダの観光スポット（2026更新）」",
      "url": "https://jp.trip.com/travel-guide/attraction/stepantsminda-20815/tourist-attractions/type-all-of-cultural-institutions-70-53/",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「Georgia-Russia Friendship Monument」",
      "url": "https://www.openstreetmap.org/relation/8379643",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:1983_monument_near_Jvari_Pass,_Georgia.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.492275,
     "lon": 44.452905
    },
    "line": "中心から直線で約23km"
   },
   {
    "id": "jvari",
    "name": "ジュヴァリ峠（十字架峠）",
    "local": {
     "text": "ჯვრის უღელტეხილი",
     "lang": "ka",
     "roman": "Jvris ughelt'ekhili"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/georgia-jvari-pass-2395-m-56aa5d0e-960.webp",
     "small": "/guide/georgia/kazbegi/photos/georgia-jvari-pass-2395-m-56aa5d0e-500.webp",
     "w": 960,
     "h": 637,
     "alt": "ジュヴァリ峠の草の斜面に立つ十字架",
     "kind": "photo",
     "credit": {
      "by": "Mursten",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Georgia_-_Jvari_pass,_2395_m.jpg"
     }
    },
    "body": "ジョージア軍用道路でいちばん高い所で、標高2,379m。クレストヴィ峠とも呼ばれる。",
    "facts": [
     {
      "label": "冬",
      "text": "11〜2月は、雪崩の危険で数時間、ときには1〜3日閉まる"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Jvari+Pass+Gudauri",
    "todo": [
     "military"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian Military Road」",
      "url": "https://en.wikipedia.org/wiki/Georgian_Military_Road",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Jvari Pass」",
      "url": "https://en.wikipedia.org/wiki/Jvari_Pass",
      "seen": "2026-12-11"
     },
     {
      "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
      "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「ჯვრის უღელტეხილი」",
      "url": "https://www.openstreetmap.org/node/308521444",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Georgia_-_Jvari_pass,_2395_m.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.504463,
     "lon": 44.453732
    },
    "line": "中心から直線で約22km"
   },
   {
    "id": "travertine",
    "name": "ジュヴァリ峠の石灰の丘（天然記念物）",
    "local": {
     "text": "ჯვრის უღელტეხილის ტრავერტინის ბუნების ძეგლი",
     "lang": "ka",
     "roman": "Jvris ughelt'ekhilis travertinis bunebis dzegli"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/jvari-overpass-travertine-gruzia-3cf8b3b6-960.webp",
     "small": "/guide/georgia/kazbegi/photos/jvari-overpass-travertine-gruzia-3cf8b3b6-500.webp",
     "w": 960,
     "h": 680,
     "alt": "道ぞいの、黄色とオレンジ色の石灰の丘",
     "kind": "photo",
     "credit": {
      "by": "Karelj",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Jvari_Overpass_Travertine_Gruzia_2019_1.jpg"
     }
    },
    "body": "ジュヴァリ峠の手前、標高2,197mにある天然記念物。冷たい硫黄の泉が作った、石灰の丘。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Jvari+Pass+Travertine+Gudauri",
    "todo": [
     "military"
    ],
    "src": [
     {
      "name": "Wikivoyage「Kazbegi」",
      "url": "https://en.wikivoyage.org/wiki/Kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "OpenStreetMap「ჯვრის უღელტეხილის ტრავერტინის ბუნების ძეგლი」",
      "url": "https://www.openstreetmap.org/relation/21661506",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Jvari_Overpass_Travertine_Gruzia_2019_1.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.531887,
     "lon": 44.471268
    },
    "line": "中心から直線で約19km"
   },
   {
    "id": "gudauri",
    "name": "グダウリ（スキーリゾート）",
    "local": {
     "text": "გუდაური",
     "lang": "ka",
     "roman": "Gudauri"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/kazbegi/photos/gudauri-ski-resort-gudauri-georg-ed73257f-960.webp",
     "small": "/guide/georgia/kazbegi/photos/gudauri-ski-resort-gudauri-georg-ed73257f-500.webp",
     "w": 960,
     "h": 493,
     "alt": "雪におおわれた斜面と山の峰",
     "kind": "photo",
     "credit": {
      "by": "Alexey Okhrimenko alexeyok",
      "lic": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:Gudauri_Ski_Resort,_Gudauri,_Georgia_(Unsplash).jpg"
     }
    },
    "body": "標高約2,200mのスキーリゾート。シーズンは12月から4月で、滑走路は合わせて76km以上。パラグライダーやスピードライディングの名所でもある。",
    "facts": [
     {
      "label": "場所",
      "text": "トビリシの北約120km。ステパンツミンダから約25km"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gudauri",
    "todo": [
     "gudauri"
    ],
    "src": [
     {
      "name": "Wikipedia「Gudauri」",
      "url": "https://en.wikipedia.org/wiki/Gudauri",
      "seen": "2026-12-11"
     },
     {
      "name": "Trip.com「ステパンツミンダの観光スポット（2026更新）」",
      "url": "https://jp.trip.com/travel-guide/attraction/stepantsminda-20815/tourist-attractions/type-all-of-cultural-institutions-70-53/",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「გუდაური」",
      "url": "https://www.openstreetmap.org/way/537488614",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Gudauri_Ski_Resort,_Gudauri,_Georgia_(Unsplash).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 42.476558,
     "lon": 44.477029
    },
    "line": "中心から直線で約24km"
   }
  ],
  "far": [
   {
    "id": "kazbek",
    "name": "カズベク山",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Mount+Kazbek+Stepantsminda",
    "km": 9.2
   },
   {
    "id": "gveleti",
    "name": "グヴェレティの滝",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Gveleti+Waterfall+Dariali",
    "km": 4.7
   },
   {
    "id": "dariali",
    "name": "ダリアリ渓谷",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Dariali+Gorge",
    "km": 8.3
   },
   {
    "id": "juta",
    "name": "ジュタの谷",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Juta+Valley",
    "km": 14
   },
   {
    "id": "truso",
    "name": "トルソ渓谷",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Truso+Valley",
    "km": 23
   },
   {
    "id": "friendship",
    "name": "ロシア・ジョージア友好記念碑",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Georgia-Russia+Friendship+Monument+Gudauri",
    "km": 23
   },
   {
    "id": "jvari",
    "name": "ジュヴァリ峠",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Jvari+Pass+Gudauri",
    "km": 22
   },
   {
    "id": "travertine",
    "name": "ジュヴァリ峠の石灰の丘",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Jvari+Pass+Travertine+Gudauri",
    "km": 19
   },
   {
    "id": "gudauri",
    "name": "グダウリ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Gudauri",
    "km": 24
   }
  ],
  "map": {
   "mid": "1WBBh-CWrlWuN1vLVuuOE83RfjllqoO4",
   "title": "カズベキ｜見たいもの",
   "ll": "42.6624,44.6205",
   "z": 17,
   "pins": 10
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
      "text": "カズベギ・グッド・フード（家庭料理の店）"
     },
     {
      "label": "豚肉",
      "text": "具は羊・牛・豚のどれか。豚を使わないものもある。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%AE%E1%83%98%E1%83%9C%E1%83%99%E1%83%90%E1%83%9A%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "places": [
     "goodfood"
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
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "pkhlovana",
    "name": "プフロヴァナ（ほうれん草入りのハチャプリ）",
    "local": {
     "text": "ფხლოვანა",
     "lang": "ka",
     "roman": "ფხლოვანა"
    },
    "body": "カズベキのあるヘヴィの地方の、チーズとほうれん草のハチャプリ。野菜の具は、ベジタリアンの人にも向く。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A4%E1%83%AE%E1%83%9A%E1%83%9D%E1%83%95%E1%83%90%E1%83%9C%E1%83%90+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     },
     {
      "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
      "url": "https://georgia.travel/kazbegi",
      "seen": "2026-12-24"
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
    "body": "丸いチーズのパンで、ハチャプリのなかでもいちばんよく見るものとされる。パン屋と食堂で食べられる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%98%E1%83%9B%E1%83%94%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%AE%E1%83%90%E1%83%AD%E1%83%90%E1%83%9E%E1%83%A3%E1%83%A0%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     },
     {
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "adjaruli",
    "name": "アジャルリ・ハチャプリ（舟形のチーズのパン）",
    "local": {
     "text": "აჭარული ხაჭაპური",
     "lang": "ka",
     "roman": "აჭარული ხაჭაპური"
    },
    "body": "生地を舟の形にして、熱いうちに卵黄とバターをのせる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%90%E1%83%AD%E1%83%90%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%AE%E1%83%90%E1%83%AD%E1%83%90%E1%83%9E%E1%83%A3%E1%83%A0%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
    "body": "味つけした肉を串にさして、火で焼く。多くのレストランにある。",
    "facts": [
     {
      "label": "豚肉",
      "text": "何の肉かは、出どころに書かれていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9B%E1%83%AC%E1%83%95%E1%83%90%E1%83%93%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "chakapuli",
    "name": "チャカプリ（春の羊の煮込み）",
    "local": {
     "text": "ჩაქაფული",
     "lang": "ka",
     "roman": "ჩაქაფული"
    },
    "body": "羊か牛の肉を、タラゴンと酸っぱいすももで煮る。春に出る料理。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A5%E1%83%90%E1%83%A4%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
    "body": "揚げたじゃがいもと肉、玉ねぎを炒める家庭の料理。",
    "facts": [
     {
      "label": "豚肉",
      "text": "肉は豚が多いと書かれている。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9D%E1%83%AF%E1%83%90%E1%83%AE%E1%83%A3%E1%83%A0%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
      "text": "カズベギ・グッド・フード（家庭料理の店）"
     },
     {
      "label": "豚肉",
      "text": "肉を加えるかは、出どころに書かれていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9A%E1%83%9D%E1%83%91%E1%83%98%E1%83%9D+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "places": [
     "goodfood"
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
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
    "body": "豆を詰めたパン。町の広場の近くのパン屋で、焼きたてを売る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9A%E1%83%9D%E1%83%91%E1%83%98%E1%83%90%E1%83%9C%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "kinds": [
     "local",
     "quick"
    ],
    "src": [
     {
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%91%E1%83%90%E1%83%93%E1%83%A0%E1%83%98%E1%83%AF%E1%83%90%E1%83%9C%E1%83%98+%E1%83%9C%E1%83%98%E1%83%92%E1%83%95%E1%83%96%E1%83%98%E1%83%97+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
      "text": "カズベギ・グッド・フード（家庭料理の店）・マイシ（ジョージア料理のレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A4%E1%83%AE%E1%83%90%E1%83%9A%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "places": [
     "goodfood",
     "maisi"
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
    "id": "ajapsandali",
    "name": "アジャプサンダリ（野菜の煮込み）",
    "local": {
     "text": "აჯაფსანდალი",
     "lang": "ka",
     "roman": "აჯაფსანდალი"
    },
    "body": "なす・じゃがいも・トマト・玉ねぎと香草の煮込み。",
    "facts": [
     {
      "label": "どこで",
      "text": "マイシ（ジョージア料理のレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%90%E1%83%AF%E1%83%90%E1%83%A4%E1%83%A1%E1%83%90%E1%83%9C%E1%83%93%E1%83%90%E1%83%9A%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "places": [
     "maisi"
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
      "text": "カズベギ・グッド・フード（家庭料理の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%AE%E1%83%90%E1%83%A0%E1%83%A9%E1%83%9D+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "places": [
     "goodfood"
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
    "id": "kupati",
    "name": "クパティ（ソーセージ）",
    "local": {
     "text": "კუპატი",
     "lang": "ka",
     "roman": "კუპატი"
    },
    "body": "ふつうは豚肉で作るソーセージ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%99%E1%83%A3%E1%83%9E%E1%83%90%E1%83%A2%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "id": "sulguni",
    "name": "スルグニ（チーズ）",
    "local": {
     "text": "სულგუნი",
     "lang": "ka",
     "roman": "სულგუნი"
    },
    "body": "牛か水牛の乳で作るチーズ。ハチャプリの具にもなる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A1%E1%83%A3%E1%83%9A%E1%83%92%E1%83%A3%E1%83%9C%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
    "body": "ぶどうの汁と小麦粉とくるみで作る菓子。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%A3%E1%83%A0%E1%83%A9%E1%83%AE%E1%83%94%E1%83%9A%E1%83%90+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     },
     {
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "tklapi",
    "name": "トクラピ（果物の干した板）",
    "local": {
     "text": "ტყლაპი",
     "lang": "ka",
     "roman": "ტყლაპი"
    },
    "body": "ジョージアの土産の食べ物として、チュルチヘラと並んで挙がる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%A7%E1%83%9A%E1%83%90%E1%83%9E%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
    "id": "pelamushi",
    "name": "ペラムシ（甘いデザート）",
    "local": {
     "text": "ფელამუში",
     "lang": "ka",
     "roman": "ფელამუში"
    },
    "body": "レストランのマイシの写真の説明に、メニューの1品として出てくる。",
    "facts": [
     {
      "label": "どこで",
      "text": "マイシ（ジョージア料理のレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A4%E1%83%94%E1%83%9A%E1%83%90%E1%83%9B%E1%83%A3%E1%83%A8%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "places": [
     "maisi"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "HappyCow「Restaurant Maisi」",
      "url": "https://www.happycow.net/reviews/restaurant-maisi-stepantsminda-299665",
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
     "roman": "ღვინო"
    },
    "body": "ジョージアは「ワインのゆりかご」と呼ばれる。赤はサペラヴィ・ムクザニ、白はツィナンダリ・ルカツィテリが知られる。クヴェヴリ（甕）の造りはユネスコの無形文化遺産。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A6%E1%83%95%E1%83%98%E1%83%9C%E1%83%9D+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "id": "chacha",
    "name": "チャチャ（ぶどうの蒸留酒）",
    "local": {
     "text": "ჩაჩა",
     "lang": "ka",
     "roman": "ჩაჩა"
    },
    "body": "ぶどうの搾りかすで造る蒸留酒。店で売るものはアルコール40%ほどで、自家製は強い。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A9%E1%83%90+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
    "body": "ジョージアでよく知られるミネラルウォーター。フッ素が多く、味に慣れが要る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%91%E1%83%9D%E1%83%A0%E1%83%AF%E1%83%9D%E1%83%9B%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "MileHacker「Best restaurants in Kazbegi」",
      "url": "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/",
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
    "id": "kazbegibeer",
    "name": "カズベギ（ビール）",
    "local": {
     "text": "ყაზბეგი",
     "lang": "ka",
     "roman": "ყაზბეგი"
    },
    "body": "独立後に造りが復活したビールで、ジョージアで最初の、いちばん人気の銘柄。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A7%E1%83%90%E1%83%96%E1%83%91%E1%83%94%E1%83%92%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "id": "tarkhuna",
    "name": "タルフナ（タラゴンのレモネード）",
    "local": {
     "text": "ტარხუნა",
     "lang": "ka",
     "roman": "ტარხუნა"
    },
    "body": "ラギゼの清涼飲料のなかで、いちばん人気の味の1つ。タラゴン（エストラゴン）の味。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%90%E1%83%A0%E1%83%AE%E1%83%A3%E1%83%9C%E1%83%90+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "kinds": [
     "drinks"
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
   }
  ],
  "places": [
   {
    "id": "goodfood",
    "name": "カズベギ・グッド・フード（家庭料理の店）",
    "what": "家庭的なジョージア料理の店。品書きにヒンカリ・ハチャプリ・ロビオ・プハリ、スープのハルチョ。開いているかは、行く前に地図で確かめる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kazbegi+Good+Food+Stepantsminda",
    "src": [
     {
      "name": "Wheree「Kazbegi Good Food Menu (Updated 2026)」",
      "url": "https://kazbegi-good-food.wheree.com/menu",
      "seen": "2026-12-11"
     },
     {
      "name": "Restaurant Guru「Kazbegi Good Food」",
      "url": "https://restaurantguru.com/Stepantsminda-Good-Food-Stepantsminda",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Kazbegi Good Food",
    "went": false
   },
   {
    "id": "maisi",
    "name": "マイシ（ジョージア料理のレストラン）",
    "what": "ジョージア料理の店。ベジタリアン向けの品があり、アジャプサンダリとプハリ、サラダ、焼きたてのパンが並ぶ。品書きは日によって変わる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Restaurant+Maisi+Stepantsminda",
    "src": [
     {
      "name": "HappyCow「Restaurant Maisi」",
      "url": "https://www.happycow.net/reviews/restaurant-maisi-stepantsminda-299665",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Restaurant Maisi",
    "went": false
   }
  ],
  "map": {
   "mid": "1Km4FMjOagoL9HyZ2p4mief15EdoM4xk",
   "title": "カズベキ｜食べたいもの",
   "ll": "42.6626,44.6347",
   "z": 15,
   "pins": 2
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
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%A3%E1%83%A0%E1%83%A9%E1%83%AE%E1%83%94%E1%83%9A%E1%83%90+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%A7%E1%83%9A%E1%83%90%E1%83%9E%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A6%E1%83%95%E1%83%98%E1%83%9C%E1%83%9D+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "facts": [
     {
      "label": "どこで",
      "text": "マーケット・ミニ・ショップ（広場そばの小さな食料品店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A9%E1%83%90+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
    "places": [
     "ministore"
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
    "id": "cognac",
    "name": "ジョージアのコニャック（ブランデー）",
    "local": {
     "text": "კონიაკი",
     "lang": "ka",
     "roman": "Koniak"
    },
    "body": "土産の定番の1つ。「サラジシヴィリ」の「ティビリシ」がすすめられている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%99%E1%83%9D%E1%83%9C%E1%83%98%E1%83%90%E1%83%99%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A7%E1%83%90%E1%83%96%E1%83%91%E1%83%94%E1%83%92%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%91%E1%83%9D%E1%83%A0%E1%83%AF%E1%83%9D%E1%83%9B%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%A7%E1%83%94%E1%83%9B%E1%83%90%E1%83%9A%E1%83%98+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%90%E1%83%AF%E1%83%98%E1%83%99%E1%83%90+%E1%83%A1%E1%83%A2%E1%83%94%E1%83%A4%E1%83%90%E1%83%9C%E1%83%AC%E1%83%9B%E1%83%98%E1%83%9C%E1%83%93%E1%83%90",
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
    "id": "ministore",
    "name": "マーケット・ミニ・ショップ（広場そばの小さな食料品店）",
    "what": "広場のそばの小さな食料品店。Wikivoyage は、自家製のチャチャが街角の小さな店・市場・道ばたで売られると書く。この店に置いているかは確かめていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Market+Mini+Shop+Stepantsminda",
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「Market Mini Shop」",
      "url": "https://www.openstreetmap.org/node/1207165762",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Market Mini Shop"
   }
  ],
  "map": {
   "mid": "1XkBT08b_IN6kZCj6gQvrfSOFUFWI5cw",
   "title": "カズベキ｜買いたいもの",
   "ll": "42.6592,44.6421",
   "z": 17,
   "pins": 1
  }
 },
 "videos": {
  "streams": {
   "country": "georgia",
   "city": "カズベキ"
  },
  "shorts": []
 },
 "basics": {
  "summary": [
   {
    "id": "access",
    "icon": "bus",
    "label": "行き方",
    "value": "乗合バン 20ラリ",
    "lead": "トビリシから3〜4時間",
    "to": "#guide-airport"
   },
   {
    "id": "days",
    "icon": "suitcase",
    "label": "何日いる？",
    "value": "1泊2日",
    "lead": "日帰りは教会と道の途中",
    "to": "#guide-days"
   },
   {
    "id": "budget",
    "icon": "wallet",
    "label": "お金",
    "value": "車で50ラリ〜",
    "lead": "教会まで1台の往復。歩けば無料",
    "to": "#budget"
   },
   {
    "id": "safety",
    "icon": "border",
    "label": "治安",
    "value": "国境はレベル2",
    "lead": "トビリシなどはレベル1",
    "to": "#guide-safety"
   }
  ],
  "guides": [
   {
    "id": "airport",
    "icon": "bus",
    "title": "トビリシからの行き帰り",
    "lead": "マルシュルートカで約3〜4時間、20ラリ",
    "parts": [
     {
      "h": "マルシュルートカ（乗合バン）",
      "text": "トビリシのディドゥベ駅の乗り場から、約3〜4時間。1人20ラリ（約1,250円）で、現金だけ（2026年9月26日更新の案内）。15ラリ（約940円）と書く案内もある（2026年3月26日）。"
     },
     {
      "h": "ディドゥベを出る時間",
      "text": "8〜13時は1時間おき、そのあとは14時30分・15時30分・17時・18時・19時が目安。席が埋まりしだい出るので、30〜45分前に着いておく。終わりの数便は、人が少ないと出ないことがある。"
     },
     {
      "h": "大きな荷物",
      "text": "別に5ラリ（約310円）かかることがある。"
     },
     {
      "h": "タクシーと貸切の車",
      "text": "乗り合いのタクシーは1席30〜60ラリ（約1,880〜3,760円）。貸切の車は、GoTrip で190ラリ（約11,890円）から。ディドゥベ駅で頼む車は1台150〜200ラリ（約9,390〜12,520円）と書く案内もある。"
     },
     {
      "h": "",
      "text": "車だけなら約2時間55分。クタイシからは約5時間30分、バトゥミからは約7時間40分。"
     },
     {
      "h": "冬の峠",
      "text": "11〜2月は、途中のジュヴァリ峠が雪崩の危険で数時間、ときには1〜3日閉まる。冬は遅くとも14時30分の便に乗る。"
     },
     {
      "h": "トビリシへ帰る",
      "text": "町の中心のバス停から、ディドゥベ駅まで約2.5〜3時間。20ラリ（約1,250円）で、現金だけ。7〜12時は1時間おき、そのあとは13時30分・14時・15時30分・17時・18時が目安で、夏のほかは終わりの便が減る（2026年5月11日更新の案内）。"
     },
     {
      "h": "帰りの席",
      "text": "席は約15人ぶん。前の日に切符は買えないが、宿から運転手に電話して、席を頼んでもらう手がある。30〜45分前に着いておく。冬は14時までに出る。"
     },
     {
      "h": "入国に要るもの",
      "text": "2026年1月1日から、旅行者は健康・傷害保険の証書が要る。日本の人は、1年以内ならビザがいらない。"
     }
    ],
    "src": [
     {
      "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
      "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
      "seen": "2026-12-24"
     },
     {
      "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
      "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
      "url": "https://georgia.travel/kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "wander-lush「Kazbegi to Tbilisi」（2026年5月11日更新）",
      "url": "https://wander-lush.org/kazbegi-to-tbilisi/",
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
      "seen": "2026-12-24"
     }
    ],
    "went": {
     "date": "2026-08-02",
     "scene": {
      "v": "v1PRwv1CWO0",
      "t": 5220,
      "date": "2026-08-02"
     },
     "story": [
      "2026年8月2日の行きは、ディドゥベを11時に出るバスでした。長いバスはトイレが心配なので、水分はなるべく取らずに乗ります。満席の車内は暑くて、休憩所にも止まらず、2時間半ほどで町に着きました。8月16日は、雨の日のカズベキのバス停で待ちました。時刻表が無くて、1時間に1回出発とだけ言われました。1本目は満席で乗れず、待ったすえ、誰かが席を譲ってくれて乗れました。"
     ],
     "more": {
      "href": "/travel/georgia/kazbegi/bus",
      "title": "カズベキのバス停で待った日【2026年8月】"
     }
    }
   },
   {
    "id": "days",
    "icon": "suitcase",
    "title": "何日いる？",
    "lead": "1泊で教会と朝の山、2〜3泊で滝や谷も",
    "parts": [
     {
      "h": "1日目",
      "text": "トビリシから約3〜4時間で町へ。広場のまわりを歩いて、丘の上の教会とカズベク山を見上げる。"
     },
     {
      "h": "2日目",
      "text": "朝のうちにゲルゲティ三位一体教会へ。歩いて片道1〜2時間。山の頂上がすっきり見えるのは、たいてい午前10時ごろまで。1泊なら、下りてから昼すぎの便で帰る。"
     },
     {
      "h": "3日目",
      "text": "もう1泊するなら、グヴェレティの滝（往復約4km・約1時間）か、ジュタの谷かトルソ渓谷の山歩き。"
     },
     {
      "h": "泊まる数",
      "text": "1泊でも教会までは行ける。滝や谷も歩くなら2泊。案内は、1〜2泊か2〜3泊をすすめている。"
     },
     {
      "h": "日帰りなら",
      "text": "車の中だけで6〜7時間かかる。行けるのは、教会と道の途中の見どころくらい。"
     }
    ],
    "src": [
     {
      "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
      "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
      "url": "https://georgia.travel/kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "Wikivoyage「Kazbegi」",
      "url": "https://en.wikivoyage.org/wiki/Kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
      "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
      "seen": "2026-12-24"
     },
     {
      "name": "wander-lush「Kazbegi to Tbilisi」（2026年5月11日更新）",
      "url": "https://wander-lush.org/kazbegi-to-tbilisi/",
      "seen": "2026-12-24"
     },
     {
      "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
      "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
      "seen": "2026-12-24"
     }
    ]
   },
   {
    "id": "transit",
    "icon": "taxi",
    "title": "町の中の足",
    "lead": "町は歩ける。タクシーは乗る前に値段を決める",
    "parts": [
     {
      "h": "歩く",
      "text": "町は歩けるが、傾いた斜面で、舗装されていない所もある。宿が上のほうなら、重い荷物はタクシーで。"
     },
     {
      "h": "教会までのタクシー",
      "text": "広場から10〜15分。往復で1台50〜100ラリ（約3,130〜6,260円）、1人なら15〜25ラリ（約940〜1,560円）が目安（2026年の3つの案内の幅）。"
     },
     {
      "h": "配車アプリ",
      "text": "Bolt が町で使える。"
     },
     {
      "h": "値段の決めかた",
      "text": "ジョージアのタクシーの多くはメーターが無い。乗る前に値段を決める。降りるときに数倍の料金を言われるトラブルが起きている。"
     },
     {
      "h": "夜と冬",
      "text": "マルシュルートカは整備の悪い車や荒い運転の人もいる。夜と、路面が凍る冬の移動は避ける。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Kazbegi」",
      "url": "https://en.wikivoyage.org/wiki/Kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
      "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
      "seen": "2026-12-24"
     },
     {
      "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
      "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
      "seen": "2026-12-24"
     },
     {
      "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
      "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-24"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-24"
     }
    ]
   },
   {
    "id": "pay",
    "icon": "currency",
    "title": "払いかたとチップ",
    "lead": "バスは現金だけ。トビリシで下ろしておく",
    "parts": [
     {
      "h": "",
      "text": "トビリシとのマルシュルートカは、現金だけ。町の ATM は少ないとされるので、往復の運賃とタクシーの代金は、トビリシで下ろしておく。"
     },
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
      "text": "大きな町のレストランは、10%のサービス料を付けることが多い。品書きに書いていないこともあるので、聞いて確かめる。伝統的な店では、チップはほぼ要らない。"
     },
     {
      "h": "",
      "text": "30,000ラリ相当額以上の現金は、出入国のときに申告する。"
     }
    ],
    "src": [
     {
      "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
      "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
      "seen": "2026-12-24"
     },
     {
      "name": "wander-lush「Kazbegi to Tbilisi」（2026年5月11日更新）",
      "url": "https://wander-lush.org/kazbegi-to-tbilisi/",
      "seen": "2026-12-24"
     },
     {
      "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
      "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-24"
     },
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-24"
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
     },
     {
      "h": "",
      "text": "ステパンツミンダの Wi-Fi は、おおむねよくつながる。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Georgia」",
      "url": "https://en.wikivoyage.org/wiki/Georgia_(country)",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Kazbegi」",
      "url": "https://en.wikivoyage.org/wiki/Kazbegi",
      "seen": "2026-12-24"
     }
    ],
    "went": {
     "date": "2025-08-08",
     "scene": {
      "v": "PaxO-Ywl2C4",
      "t": 965,
      "date": "2025-08-08"
     },
     "story": [
      "教会へ上る山道は、2025年8月8日は電波が悪くて、頂上で戻りました。2026年8月9日も、山道では電波が悪かったです。"
     ]
    }
   },
   {
    "id": "safety",
    "icon": "key",
    "title": "治安と山のコツ",
    "lead": "国境の近さと、野犬と、荒い運転に気をつける",
    "parts": [
     {
      "h": "危険情報",
      "text": "外務省は、ロシアとの国境周辺地域に「レベル2（不要不急の渡航中止）」、南オセチアとアブハジアのまわりに「レベル3（渡航中止勧告）」、トビリシなどほかの地域に「レベル1（十分注意）」を出している（2025年2月10日）。"
     },
     {
      "h": "",
      "text": "危険情報の文に、カズベキの名前は無い。町は国境の約10km南なので、出かける前に、外務省の地図と最新の情報を見る。"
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
      "h": "夜の寒さ",
      "text": "標高が高く、季節を問わず夜は冷える。防寒着を持つ。"
     },
     {
      "h": "水道水",
      "text": "水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。"
     }
    ],
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ジョージア 危険情報。2025年2月10日）",
      "url": "https://www.anzen.mofa.go.jp/info/pcinfectionspothazardinfo_200.html",
      "seen": "2026-12-24"
     },
     {
      "name": "Wikivoyage「Kazbegi」",
      "url": "https://en.wikivoyage.org/wiki/Kazbegi",
      "seen": "2026-12-24"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-24"
     },
     {
      "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
      "url": "https://georgia.travel/kazbegi",
      "seen": "2026-12-24"
     }
    ],
    "went": {
     "date": "2025-08-10",
     "scene": {
      "v": "d8DnZ_S586s",
      "t": 1620,
      "date": "2025-08-10"
     },
     "story": [
      "2025年8月10日に谷まで歩いた日は、歩道の無い車道を大型トラックがたくさん走っていて、急斜面の下には転落事故の跡もありました。谷では、トンネルを爆破するというので、警備員の車で離れました。2026年8月4日は、沼にはまって、靴もズボンも泥まみれ。そのあと、Googleマップの通りに進んだのに行き止まりでした。8月15日の夜の散歩は、真っ暗で怖かったです。"
     ],
     "more": {
      "href": "/travel/georgia/kazbegi/valley",
      "title": "カズベキの谷まで行った日【2025年8月】"
     }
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
   "lead": "歩きやすいのは5月下旬〜9月",
   "parts": [
    {
     "h": "歩きやすい季節",
     "text": "歩きやすいのは5月下旬〜9月。平年の最高気温は5月14.2℃・6月17.5℃・7月と8月20.2℃・9月16.4℃。山が見えやすいのは、早朝から午前10時ごろ。冬は氷点下で、雪が4月に残ることもある。11〜2月は、トビリシとの間のジュヴァリ峠が、雪崩の危険で数時間、ときには1〜3日閉まる。"
    },
    {
     "h": "祝日",
     "text": "ステパンツミンダには、アテンゲノバ・カズベゴバ・ゲルゲトバの祭りがある。旅行者も多く、バーやカフェもにぎわう。ゲルゲトバは7月16日で、トビリシのシオニ教会から聖母のイコンを運ぶ。"
    },
    {
     "h": "時差",
     "text": "ジョージアは UTC+4 で、日本より5時間遅い。"
    }
   ],
   "src": [
    {
     "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
     "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
     "seen": "2026-12-24"
    },
    {
     "name": "Wikipedia「Stepantsminda」",
     "url": "https://en.wikipedia.org/wiki/Stepantsminda",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Kazbegi」",
     "url": "https://en.wikivoyage.org/wiki/Kazbegi",
     "seen": "2026-12-24"
    },
    {
     "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
     "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
     "seen": "2026-12-24"
    },
    {
     "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
     "url": "https://georgia.travel/kazbegi",
     "seen": "2026-12-24"
    },
    {
     "name": "ジョージア国家観光局（georgia.travel）「Gergeti Trinity Church」",
     "url": "https://georgia.travel/gergeti-trinity-church",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Gudauri」",
     "url": "https://en.wikipedia.org/wiki/Gudauri",
     "seen": "2026-12-11"
    }
   ],
   "went": {
    "date": "2025-08-07",
    "scene": {
     "v": "bTsb_jKV5Yo",
     "t": 400,
     "date": "2025-08-07"
    },
    "story": [
     "真夏なのに寒い町です。2025年8月7日は夕方が20度ぐらい、夜は14度ぐらい。次の日に上った教会は、11度ほどでした。2026年8月5日は16度で、結構寒かったです。冬服は全部、日本に送ったあとでした。8月16日の雨の日は、持っている服を全部着てバスを待ちました。"
    ]
   }
  },
  "budget": {
   "rows": [],
   "tips": [],
   "days": [],
   "extras": [
    {
     "label": "トビリシとの乗合バン（マルシュルートカ・片道）",
     "local": "20ラリ",
     "yen": "1,250円",
     "src": [
      {
       "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
       "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
       "seen": "2026-12-24"
      },
      {
       "name": "wander-lush「Kazbegi to Tbilisi」（2026年5月11日更新）",
       "url": "https://wander-lush.org/kazbegi-to-tbilisi/",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-24"
      }
     ]
    },
    {
     "label": "乗合バンの大きな荷物（かかることがある）",
     "local": "5ラリ",
     "yen": "310円",
     "src": [
      {
       "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
       "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
       "seen": "2026-12-24"
      },
      {
       "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
       "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-24"
      }
     ]
    },
    {
     "label": "トビリシからの乗り合いタクシー（1席）",
     "local": "30〜60ラリ",
     "yen": "1,880〜3,760円",
     "src": [
      {
       "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
       "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
       "seen": "2026-12-24"
      },
      {
       "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
       "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-24"
      }
     ]
    },
    {
     "label": "トビリシからの貸切の車（GoTrip。1台の最低の額）",
     "local": "190ラリ",
     "yen": "11,890円",
     "src": [
      {
       "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
       "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
       "seen": "2026-12-24"
      },
      {
       "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
       "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-24"
      }
     ]
    },
    {
     "label": "教会までのタクシー（1台の往復）",
     "local": "50〜100ラリ",
     "yen": "3,130〜6,260円",
     "src": [
      {
       "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
       "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
       "seen": "2026-12-24"
      },
      {
       "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
       "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
       "seen": "2026-12-24"
      },
      {
       "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
       "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-24"
      }
     ]
    },
    {
     "label": "教会までのタクシー（1人の往復）",
     "local": "15〜25ラリ",
     "yen": "940〜1,560円",
     "src": [
      {
       "name": "wander-lush「Tbilisi to Kazbegi」（2026年9月26日更新）",
       "url": "https://wander-lush.org/tbilisi-to-kazbegi/",
       "seen": "2026-12-24"
      },
      {
       "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
       "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-24"
      }
     ]
    },
    {
     "label": "食堂のメイン1皿",
     "local": "15〜30ラリ",
     "yen": "940〜1,880円",
     "src": [
      {
       "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
       "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-24"
      }
     ]
    },
    {
     "label": "ヒンカリ1個",
     "local": "1.5ラリ",
     "yen": "90円",
     "src": [
      {
       "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
       "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-24"
      }
     ]
    },
    {
     "label": "民宿1泊",
     "local": "19〜30ドル",
     "yen": "3,070〜4,850円",
     "src": [
      {
       "name": "TripLinkHub「Stepantsminda (Kazbegi)」（2026年3月26日）",
       "url": "https://www.triplinkhub.com/en/blog/stepantsminda-kazbegi-how-to-get-there-what-to-do",
       "seen": "2026-12-24"
      },
      {
       "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
       "url": "https://nbg.gov.ge/en/monetary-policy/currency",
       "seen": "2026-12-24"
      }
     ]
    }
   ],
   "rate": "1ラリは約62.6円、1ドルは約161.8円。ジョージアのラリ（GEL）は変動相場で、円は100円＝1.5976ラリ・1ドル＝2.5843ラリ・1ユーロ＝2.7608ラリ（2026年12月24日のジョージア国立銀行のレート）で直した。",
   "rateSrc": [
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月24日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-24"
    }
   ],
   "note": {
    "date": "2026-08-03",
    "scene": {
     "v": "BOIgBzOpCjg",
     "t": 1650,
     "date": "2026-08-03"
    },
    "story": [
     "2026年8月3日にパン屋で買った温かいプレーンのパンは、1.3ラリで約80円でした。8月10日のスーパーは、卵が10個で240円、牛乳は450円ぐらい。この街は高めだと思いました。"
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
      "seen": "2026-12-24"
     }
    ]
   },
   {
    "icon": "passport",
    "label": "パスポート",
    "why": "日本の人は、ビザなしで1年まで滞在できる。トルソ渓谷を歩く日も要る。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-24"
     },
     {
      "name": "Loudavým krokem「カズベギとゲルゲティ教会の見どころ18選」（2026年11月18日更新）",
      "url": "https://loudavymkrokem.cz/ja/kazbegi-gergeti-church-georgia/",
      "seen": "2026-12-24"
     }
    ]
   },
   {
    "icon": "jacket",
    "label": "防寒着",
    "why": "標高が高く、季節を問わず夜は冷える。",
    "src": [
     {
      "name": "ジョージア国家観光局（georgia.travel）「Kazbegi」",
      "url": "https://georgia.travel/kazbegi",
      "seen": "2026-12-24"
     }
    ]
   },
   {
    "icon": "shoes",
    "label": "歩きやすい靴",
    "why": "町は傾いた斜面で、舗装されていない道もある。教会へは400m以上を上る。",
    "src": [
     {
      "name": "Wikivoyage「Kazbegi」",
      "url": "https://en.wikivoyage.org/wiki/Kazbegi",
      "seen": "2026-12-24"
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
      "seen": "2026-12-24"
     }
    ]
   }
  ],
  "climate": {
   "months": [
    {
     "hi": -1.9,
     "lo": -11.1,
     "mm": 34
    },
    {
     "hi": -1.5,
     "lo": -10.7,
     "mm": 38
    },
    {
     "hi": 2.7,
     "lo": -6.6,
     "mm": 66
    },
    {
     "hi": 8.8,
     "lo": -2.7,
     "mm": 103
    },
    {
     "hi": 14.2,
     "lo": 2.5,
     "mm": 145
    },
    {
     "hi": 17.5,
     "lo": 5.2,
     "mm": 132
    },
    {
     "hi": 20.2,
     "lo": 7.7,
     "mm": 126
    },
    {
     "hi": 20.2,
     "lo": 7.7,
     "mm": 149
    },
    {
     "hi": 16.4,
     "lo": 3.5,
     "mm": 82
    },
    {
     "hi": 11.4,
     "lo": 0.0,
     "mm": 69
    },
    {
     "hi": 4.4,
     "lo": -4.3,
     "mm": 62
    },
    {
     "hi": 0.0,
     "lo": -8.5,
     "mm": 37
    }
   ],
   "note": "平均最高と平均最低。ステパンツミンダ（Climate-Data.org の値）",
   "src": [
    {
     "name": "Wikipedia「Stepantsminda」",
     "url": "https://en.wikipedia.org/wiki/Stepantsminda",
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
       "seen": "2026-12-24"
      }
     ]
    }
   ],
   "embassy": {
    "name": "在ジョージア日本国大使館",
    "address": "64b Ilia Chavchavadze Avenue, Tbilisi 0162（9階）",
    "tel": "（国番号995）32-275-2111",
    "note": "大使館はトビリシにある。ステパンツミンダに窓口は無い。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Embassy+of+Japan+in+Georgia+Tbilisi",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-24"
     }
    ]
   }
  }
 },
 "published": "2026-12-11",
 "updated": "2026-12-24",
 "hash": "dcda3cff64a345b7"
}
/* END GUIDE */;
