/**
 * スプリトのガイドブック（`/travel/croatia/split`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/guide/croatia/split/guidebook.json`（骨組みと事実）・`compose.json`（組み立て）・`streams/YYYY/MM/*.facts.json`。
 * 直すならそちらを直して、`python3 python/guidebook_bake.py croatia/split` で焼き直す。
 * 一言の字と場面の秒は facts から写している（組み立てには、どの項目の一言かしか無い）。
 */
import type { Guidebook } from "./types";

export const SPLIT: Guidebook = /* BEGIN GUIDE */
{
 "country": "croatia",
 "city": "split",
 "name": "スプリト",
 "kicker": "クロアチア",
 "local": {
  "text": "Split",
  "lang": "hr",
  "roman": "Split"
 },
 "lead": "「地中海の花」と称えられた街",
 "cover": {
  "src": "/guide/croatia/split/photos/aerial-view-of-split-in-croatia-143973f4-960.webp",
  "small": "/guide/croatia/split/photos/aerial-view-of-split-in-croatia-143973f4-500.webp",
  "w": 960,
  "h": 640,
  "alt": "海と赤い屋根の旧市街と、遠くの山が広がるスプリトを空から見たところ",
  "kind": "photo",
  "credit": {
   "by": "dronepicr",
   "lic": "CC BY 2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Aerial_view_of_Split_in_Croatia_(48608603871).jpg"
  }
 },
 "title": "スプリト観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜クロアチア",
 "description": "クロアチアの港町スプリトの観光ガイド。見どころマップと、やりたいこと8つ（皇帝の宮殿を歩く、鐘楼とマリヤン丘の眺め、冬のアドベント、サロナ遺跡とクルカの滝）、ブロデットと黒いリゾット。",
 "rate": {
  "unit": "ユーロ",
  "yen": 173.61,
  "date": "2026-12-03"
 },
 "about": {
  "cards": [
   {
    "id": "palace",
    "icon": "castle",
    "q": "なぜ宮殿の中に街がある？",
    "a": "皇帝が305年ごろまでに建てた宮殿に、いまも3,000人が暮らす。7世紀に逃れてきた人びとが住みついたのが街の始まり。",
    "src": [
     {
      "name": "Wikipedia「Diocletian's Palace」",
      "url": "https://en.wikipedia.org/wiki/Diocletian%27s_Palace",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia（日本語）「スプリト」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B9%E3%83%97%E3%83%AA%E3%83%88",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "flower",
    "icon": "plaza",
    "q": "なぜ「地中海の花」？",
    "a": "日が当たる時間が年に約2,800時間もあり、地元の人は街を「地中海の花」「世界でいちばん美しい街」と呼ぶ。",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "sport",
    "icon": "museum",
    "q": "スポーツの街って本当？",
    "a": "有名なスポーツ選手を何人も生んだ街。サッカーのハイドゥクが誇りで、サポーター団体トルツィダは欧州最古（1950年）。",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   }
  ],
  "areas": [
   {
    "id": "palace",
    "name": "宮殿周辺",
    "color": "#ffd98a",
    "lead": "ペリスチルと大聖堂、鐘楼、地下の広間",
    "see": [
     "palace",
     "peristil",
     "cathedral",
     "bell",
     "jupiter",
     "cellars",
     "gregory",
     "pjaca",
     "riva",
     "bacvice"
    ],
    "plan": [
     2,
     2,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Diocletian's Palace」",
      "url": "https://en.wikipedia.org/wiki/Diocletian%27s_Palace",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Peristil」",
      "url": "https://www.openstreetmap.org/way/29704912",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Podrumi Dioklecijanove palače」",
      "url": "https://www.openstreetmap.org/node/8857605118",
      "seen": "2026-12-07"
     }
    ],
    "body": "宮殿の壁の中の道は、店と食堂でにぎわう。",
    "local": {
     "text": "Dioklecijanova palača",
     "lang": "hr",
     "roman": "Dioklecijanova palaca"
    }
   },
   {
    "id": "varos",
    "name": "ヴァロシュ周辺",
    "color": "#d9ccf5",
    "lead": "宮殿の西の古い地区",
    "see": [
     "varos",
     "museum",
     "peskarija",
     "poljud"
    ],
    "plan": [
     1,
     2,
     1
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Gradski kotar Varoš」",
      "url": "https://www.openstreetmap.org/relation/11384047",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Ribarnica」",
      "url": "https://www.openstreetmap.org/way/122773766",
      "seen": "2026-12-07"
     }
    ],
    "body": "農民と漁師の町で、魚市場とリヴァの西の端がある。",
    "local": {
     "text": "Varoš",
     "lang": "hr",
     "roman": "Varos"
    }
   },
   {
    "id": "marjan",
    "name": "マリヤン丘周辺",
    "color": "#ffc4d2",
    "lead": "街の西の松の丘と、南の浜",
    "see": [
     "marjan",
     "mestrovic"
    ],
    "plan": [
     1,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Marjan, Split」",
      "url": "https://en.wikipedia.org/wiki/Marjan,_Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Park-šuma Marjan」",
      "url": "https://www.openstreetmap.org/relation/9342886",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Galerija Meštrović」",
      "url": "https://www.openstreetmap.org/way/84629308",
      "seen": "2026-12-07"
     }
    ],
    "body": "メシュトロヴィッチ美術館とスシュティパン公園がある。",
    "local": {
     "text": "Marjan",
     "lang": "hr",
     "roman": "Marjan"
    }
   }
  ]
 },
 "todo": [
  {
   "id": "palace",
   "title": "宮殿の中を歩いて街の始まりに触れたい！",
   "lead": "ローマ皇帝の宮殿が、そのまま街になった",
   "what": "ディオクレティアヌス宮殿の中を歩き、ペリスチル・大聖堂・ユピテル神殿・地下を見る。紀元305年ごろまでに建てた、皇帝の隠居の宮殿。ほとんどの部分が残り、ローマの宮殿としては世界でも最もよく残るとされる。7世紀にサロナがアヴァール人とスラヴ人に攻められ、逃げた人びとが宮殿に住みついたのが、街の始まりだった。いまも宮殿の中に3,000人が暮らし、店や食堂が入っている。",
   "how": "宮殿の中は歩いて回る。西の門を出るとピャツァ、南の海側にリヴァがある。",
   "time": "地下の広間は、案内人を頼むのがすすめられている。",
   "money": "地下の入場は10ユーロ（約1,740円。2026年9月の更新）。",
   "tip": "旧市街で水着や上半身はだかで歩くのは禁止。市の係員がその場で150ユーロの罰金を出す。",
   "route": "",
   "see": [
    "palace",
    "peristil",
    "cathedral",
    "jupiter",
    "cellars",
    "gregory"
   ],
   "src": [
    {
     "name": "Wikipedia「Diocletian's Palace」",
     "url": "https://en.wikipedia.org/wiki/Diocletian%27s_Palace",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Split」",
     "url": "https://en.wikivoyage.org/wiki/Split",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia（日本語）「スプリト」",
     "url": "https://ja.wikipedia.org/wiki/%E3%82%B9%E3%83%97%E3%83%AA%E3%83%88",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia「Cathedral of Saint Domnius」",
     "url": "https://en.wikipedia.org/wiki/Cathedral_of_Saint_Domnius",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "bell",
   "title": "鐘楼の上から、屋根と海を見渡したい！",
   "lead": "聖ドゥイエの鐘楼からスプリトの全景",
   "what": "大聖堂の鐘楼に登って、スプリトの街と島、マリヤン丘を見渡す。鐘楼は12世紀のもので、大聖堂の守護聖人の名がついている。",
   "how": "",
   "time": "",
   "money": "",
   "tip": "登りは高い所が苦手な人にはきつい。上の眺めはすばらしいと書かれている。",
   "route": "",
   "see": [
    "bell",
    "cathedral"
   ],
   "src": [
    {
     "name": "Wikivoyage「Split」",
     "url": "https://en.wikivoyage.org/wiki/Split",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia「Cathedral of Saint Domnius」",
     "url": "https://en.wikipedia.org/wiki/Cathedral_of_Saint_Domnius",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "marjan",
   "title": "マリヤン丘で街を見下ろしたい！",
   "lead": "街のすぐ西の、松の森の丘",
   "what": "マリヤン丘を歩き、てっぺんのテレグリンから、スプリトの街と島を見る。高さ178m。松の森に覆われ、街と海に囲まれた不思議な丘。3世紀から市民の公園だった。",
   "how": "リヴァの西の端から丘へ歩いて上がれる。麓の北の入口に自転車の貸し出しがある（Wikivoyage。値段は2012年のものなので書かない）。",
   "time": "",
   "money": "",
   "tip": "丘の東に聖ニコラ教会（13世紀の初め）、南の道を2.5km行くと聖ヨハネ（聖イェロニム）教会（15世紀）がある。",
   "route": "",
   "see": [
    "marjan",
    "varos",
    "mestrovic"
   ],
   "src": [
    {
     "name": "Wikipedia「Marjan, Split」",
     "url": "https://en.wikipedia.org/wiki/Marjan,_Split",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Split」",
     "url": "https://en.wikivoyage.org/wiki/Split",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "advent",
   "title": "アドベントのリヴァで冬の街を楽しみたい！",
   "lead": "会期は11月27日〜1月6日。海ぞいと広場が会場",
   "what": "クリスマスの前の「アドベント」の催しを、リヴァとプロクラティヴェで楽しむ。2026年の会期は、2026年11月27日〜2027年1月6日。主な会場はリヴァとプロクラティヴェで、ジャルディンにスケートリンクが戻ってくる。プロクラティヴェの前に、球形のドームの中のキリスト降誕の飾りがある。新しく大観覧車とメリーゴーラウンドもできる。",
   "how": "土曜日に、子ども向けの「アドベントのろうそく」の点灯がある（11月28日から）。ピャツァでは12月24日にネノ・ベランのコンサート、ペシュカリヤ（魚市場）では同じ日に塩だらの仕込みの催し。",
   "time": "12月30日にリヴァでディノ・メルリンのコンサート、大みそかは昼の催しと夜の海ぞいのコンサート。",
   "money": "",
   "tip": "各日の時刻と、12月12〜19日の催しの中身は、出どころの記事に載っていない。着いたら観光案内所（TIC リヴァ）で確かめる。",
   "route": "",
   "see": [
    "riva",
    "pjaca",
    "peskarija"
   ],
   "src": [
    {
     "name": "Croatia Week「Split Christmas market 2026」（2026年10月28日の記事）",
     "url": "https://www.croatiaweek.com/split-christmas-market-2026/",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Split」",
     "url": "https://en.wikivoyage.org/wiki/Split",
     "seen": "2026-12-07"
    }
   ],
   "eat": [
    "bakalar"
   ]
  },
  {
   "id": "salona",
   "title": "サロナ遺跡で古代の街を歩きたい！",
   "lead": "バスで10〜20分の、巨大な遺跡公園",
   "what": "ソリンのサロナ遺跡で、円形闘技場や聖堂の跡を歩く。ダルマチア属州の首都で、後期ローマ帝国でも指折りの大きな都市（約6万人）。皇帝ディオクレティアヌスの生まれ故郷とされる。",
   "how": "スプリトからバスで10〜20分。出土品は、スプリトの考古学博物館にも多い。",
   "time": "",
   "money": "",
   "tip": "冬の開く時間と入場料は、出どころでは確かめられなかった。行く前に確かめる。",
   "route": "",
   "see": [
    "salona",
    "museum"
   ],
   "src": [
    {
     "name": "Wikipedia「Salona」",
     "url": "https://en.wikipedia.org/wiki/Salona",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Split」",
     "url": "https://en.wikivoyage.org/wiki/Split",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "klis",
   "title": "クリス要塞から、街と海を見渡したい！",
   "lead": "岩の上の要塞。冬も毎日開いている",
   "what": "スプリトの北東のクリス要塞に登り、スプリト・サロナ・島々を見渡す。9世紀の中ごろにクロアチアの公が居城にして以来、何人もの王の城になった。16世紀には、ペタル・クルジッチがオスマン帝国の攻めを四半世紀以上防いだ。",
   "how": "スプリトの北東、パスの上の標高360mの岩の上。",
   "time": "毎日9時から17時（要塞の公式サイト、2026年11月16日の頁）。冬だけの別の時間は載っていない。",
   "money": "大人12ユーロ（約2,080円）、15歳までの子どもは4ユーロ。",
   "tip": "",
   "route": "",
   "see": [
    "klis"
   ],
   "src": [
    {
     "name": "Wikipedia「Klis Fortress」",
     "url": "https://en.wikipedia.org/wiki/Klis_Fortress",
     "seen": "2026-12-07"
    },
    {
     "name": "Tvrđava Klis（要塞の公式サイト「Posjetite nas」。2026年11月16日の頁）",
     "url": "https://www.tvrdavaklis.com/posjetite-nas/",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "krka",
   "title": "冬のクルカの滝を見たい！",
   "lead": "11〜3月は入場料が安い",
   "what": "クルカ国立公園のスクラディンスキ・ブクの滝を見る。長さ400m・幅100mの中に17の滝が続く。",
   "how": "スクラディン村から滝へ渡る船は4〜10月（天気しだいで3〜11月）の運航なので、冬は船が無い。冬に行く人は、ほかの入口から歩くことになる。",
   "time": "",
   "money": "1・2・3・11・12月は、大人7ユーロ（約1,220円）、子ども4ユーロ（2026年の入場料の表）。",
   "tip": "10月1日から5月31日は、滝のそばで泳げない。スプリトからの行きかたと冬の入口の時間は、確かめられなかった。",
   "route": "",
   "see": [
    "krka"
   ],
   "src": [
    {
     "name": "Wikipedia「Krka National Park」",
     "url": "https://en.wikipedia.org/wiki/Krka_National_Park",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Krka National Park」",
     "url": "https://en.wikivoyage.org/wiki/Krka_National_Park",
     "seen": "2026-12-07"
    },
    {
     "name": "NP Krka の入場料の表（2026年・英語版 PDF）",
     "url": "https://www.npkrka.hr/wp-content/uploads/CJENIK-2026-ENG.pdf",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "seafood",
   "title": "魚のシチューと黒いリゾットを食べたい！",
   "lead": "ブロデットとコウイカのリゾット",
   "what": "ダルマチアの魚のシチュー（ブロデット）や、黒いリゾット、小イワシの素揚げなどを食べる。イタリアの影響が強いクロアチアの海ぞいでは、白いスカンピや黒いイカのリゾットが、クロアチア人みんなに愛される料理と書かれている。ブロデットは、ドゥブロヴニクとダルマチアの魚のシチュー。数種類の魚で作るのがよいとされる。",
   "how": "2024年の案内に、イクラ（ブロデットとコウイカのリゾット）・ゾイ（魚介のブロデット）・フェラル（小イワシの素揚げ）が載る。",
   "time": "",
   "money": "",
   "tip": "案内は、夜の8時を過ぎて食べるなら予約するようすすめている。値段は載っていない。",
   "route": "",
   "see": [],
   "src": [
    {
     "name": "Wikipedia「Croatian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
     "seen": "2026-12-07"
    },
    {
     "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
     "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Split」",
     "url": "https://en.wikivoyage.org/wiki/Split",
     "seen": "2026-12-07"
    }
   ],
   "eat": [
    "brudet",
    "crni-rizot",
    "gavuni",
    "lignje"
   ]
  }
 ],
 "see": {
  "items": [
   {
    "id": "palace",
    "name": "ディオクレティアヌス宮殿",
    "local": {
     "text": "Dioklecijanova palača",
     "lang": "hr",
     "roman": "Dioklecijanova palaca"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/luftbild-vom-diokletianpalast-in-8ece62ce-960.webp",
     "small": "/guide/croatia/split/photos/luftbild-vom-diokletianpalast-in-8ece62ce-500.webp",
     "w": 960,
     "h": 640,
     "alt": "海ぞいの旧市街の中に残る、ディオクレティアヌス宮殿を空から見たところ",
     "kind": "photo",
     "credit": {
      "by": "dronepicr",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Luftbild_vom_Diokletianpalast_in_Split,_Kroatien_(48608754492).jpg"
     }
    },
    "body": "ローマ皇帝ディオクレティアヌスが、引退して住むために3世紀の終わりに建てた宮殿と要塞。広さの半分は皇帝の住まい、残りは軍の宿舎だった。いまは旧市街の半分ほどを占め、3,000人が暮らし、店・カフェ・バー・レストランが入っている。1979年に世界遺産になった。",
    "facts": [
     {
      "label": "ひとこと",
      "text": "歩くだけなら無料。地下は有料で、入る人は多くない（地下の項を見る）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Diocletian%27s+Palace+Split",
    "todo": [
     "palace"
    ],
    "src": [
     {
      "name": "Wikipedia「Diocletian's Palace」",
      "url": "https://en.wikipedia.org/wiki/Diocletian%27s_Palace",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Luftbild_vom_Diokletianpalast_in_Split,_Kroatien_(48608754492).jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.508505,
     "lon": 16.440249
    },
    "area": "palace"
   },
   {
    "id": "peristil",
    "name": "ペリスチル（宮殿の中央広場）",
    "local": {
     "text": "Peristil",
     "lang": "hr",
     "roman": "Peristil"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/peristyle-of-diocletian-s-palace-0f1adbc8-960.webp",
     "small": "/guide/croatia/split/photos/peristyle-of-diocletian-s-palace-0f1adbc8-500.webp",
     "w": 960,
     "h": 540,
     "alt": "石の柱が並ぶ、宮殿の中央広場のペリスチル",
     "kind": "photo",
     "credit": {
      "by": "TimeTravelRome",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Peristyle_of_Diocletian%27s_Palace_-_Split_-_51387487617.jpg"
     }
    },
    "body": "ディオクレティアヌス宮殿の中央の広場。ローマ時代の建物がよく残っている。エジプトから運ばれたスフィンクスの1体がここにある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Peristil+Split",
    "todo": [
     "palace"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Peristyle_of_Diocletian%27s_Palace_-_Split_-_51387487617.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.508239,
     "lon": 16.440169
    },
    "area": "palace"
   },
   {
    "id": "cathedral",
    "name": "大聖堂（聖ドゥイエ大聖堂）",
    "local": {
     "text": "Katedrala svetog Duje",
     "lang": "hr",
     "roman": "Katedrala svetog Duje"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/split-bw-2024-10-02-13-14-50-cro-72a814ce-960.webp",
     "small": "/guide/croatia/split/photos/split-bw-2024-10-02-13-14-50-cro-72a814ce-500.webp",
     "w": 960,
     "h": 1483,
     "alt": "八角形の大聖堂の外観",
     "kind": "photo",
     "credit": {
      "by": "Berthold Werner",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Split_BW_2024-10-02_13-14-50_(cropped).jpg"
     }
    },
    "body": "紀元305年に皇帝ディオクレティアヌスの霊廟として建てた八角形の建物が、7世紀にキリスト教の大聖堂になった。もとの形のまま使われている大聖堂としては世界で最も古いとされる。",
    "facts": [
     {
      "label": "ひとこと",
      "text": "聖ドゥイエ（ドムニウス）は、街の守護聖人。サロナの初代の司教で、304年に首をはねられた"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Cathedral+of+Saint+Domnius+Split",
    "todo": [
     "palace",
     "bell"
    ],
    "src": [
     {
      "name": "Wikipedia「Cathedral of Saint Domnius」",
      "url": "https://en.wikipedia.org/wiki/Cathedral_of_Saint_Domnius",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Split_BW_2024-10-02_13-14-50_(cropped).jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.508047,
     "lon": 16.440428
    },
    "area": "palace"
   },
   {
    "id": "bell",
    "name": "聖ドゥイエの鐘楼",
    "local": {
     "text": "Zvonik svetog Duje",
     "lang": "hr",
     "roman": "Zvonik svetog Duje"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/bell-tower-saint-dominus-split-16ce6165-960.webp",
     "small": "/guide/croatia/split/photos/bell-tower-saint-dominus-split-16ce6165-500.webp",
     "w": 960,
     "h": 1707,
     "alt": "宮殿の上にそびえる、聖ドゥイエの鐘楼",
     "kind": "photo",
     "credit": {
      "by": "Shawabunga",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Bell_tower_Saint_Dominus_-_Split.jpg"
     }
    },
    "body": "大聖堂に付いた12世紀の鐘楼。上からスプリトの街・近くの島・マリヤン丘が見渡せる。高い所が苦手な人にはきつい。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Zvonik+svetog+Duje+Split",
    "todo": [
     "bell"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Cathedral of Saint Domnius」",
      "url": "https://en.wikipedia.org/wiki/Cathedral_of_Saint_Domnius",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Bell_tower_Saint_Dominus_-_Split.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.508094,
     "lon": 16.440268
    },
    "area": "palace"
   },
   {
    "id": "jupiter",
    "name": "ユピテル神殿（洗礼堂）",
    "local": {
     "text": "Jupiterov hram",
     "lang": "hr",
     "roman": "Jupiterov hram"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/split/photos/croatia-01189-temple-of-jupiter-ae2cc30d-960.webp",
     "small": "/guide/croatia/split/photos/croatia-01189-temple-of-jupiter-ae2cc30d-500.webp",
     "w": 960,
     "h": 1440,
     "alt": "宮殿の中に残る、ローマ時代のユピテル神殿",
     "kind": "photo",
     "credit": {
      "by": "Dennis G. Jarvis",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Croatia-01189_-_Temple_of_Jupiter_(9548525017).jpg"
     }
    },
    "body": "宮殿の中のローマ時代の神殿。のちに聖ヨハネの洗礼堂になった。前にスフィンクスがもう1体ある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Jupiterov+hram+Split",
    "todo": [
     "palace"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Croatia-01189_-_Temple_of_Jupiter_(9548525017).jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.508315,
     "lon": 16.439588
    },
    "area": "palace"
   },
   {
    "id": "cellars",
    "name": "宮殿の地下（地下大広間）",
    "local": {
     "text": "Podrumi Dioklecijanove palače",
     "lang": "hr",
     "roman": "Podrumi Dioklecijanove palace"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/split/photos/basement-hall-of-diocletian-s-pa-2d758f63-960.webp",
     "small": "/guide/croatia/split/photos/basement-hall-of-diocletian-s-pa-2d758f63-500.webp",
     "w": 960,
     "h": 640,
     "alt": "石のアーチが並ぶ、宮殿の地下の広間",
     "kind": "photo",
     "credit": {
      "by": "dronepicr",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Basement_hall_of_Diocletian%27s_Palace_in_Split,_Croatia_(48693346843).jpg"
     }
    },
    "body": "宮殿の土台にあたる地下の広間。とても状態よく残っていて、いまは博物館として入れる。ドラマ『ゲーム・オブ・スローンズ』の撮影地の1つ。案内人を頼むのがすすめられている（案内がないと、ほとんど空っぽの広間を歩くだけ）。",
    "facts": [
     {
      "label": "入場",
      "text": "10ユーロ（約1,740円。2026年9月の更新）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Podrumi+Dioklecijanove+pala%C4%8De+Split",
    "todo": [
     "palace"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Basement_hall_of_Diocletian%27s_Palace_in_Split,_Croatia_(48693346843).jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.507579,
     "lon": 16.439785
    },
    "area": "palace"
   },
   {
    "id": "gregory",
    "name": "グルグ・ニンスキの像",
    "local": {
     "text": "Grgur Ninski",
     "lang": "hr",
     "roman": "Grgur Ninski"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/split/photos/gregory-of-nin-statue-in-split-c-768e3747-960.webp",
     "small": "/guide/croatia/split/photos/gregory-of-nin-statue-in-split-c-768e3747-500.webp",
     "w": 960,
     "h": 1440,
     "alt": "宮殿の外に立つ、グルグ・ニンスキの大きな像",
     "kind": "photo",
     "credit": {
      "by": "dronepicr",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Gregory_of_Nin_statue_in_Split,_Croatia_(48693918937).jpg"
     }
    },
    "body": "高さ8.5mの司教の像。彫刻家イヴァン・メシュトロヴィッチの作品。足の親指をなでると願いがかなうと言われ、親指だけがすり減ってぴかぴかになっている。1929年にペリスチルに建て、いまは金の門の外にある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Grgur+Ninski+Split",
    "todo": [
     "palace"
    ],
    "src": [
     {
      "name": "Wikipedia「Gregory of Nin」",
      "url": "https://en.wikipedia.org/wiki/Gregory_of_Nin",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Gregory_of_Nin_statue_in_Split,_Croatia_(48693918937).jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.509432,
     "lon": 16.440794
    },
    "area": "palace"
   },
   {
    "id": "pjaca",
    "name": "ピャツァ（人民広場）",
    "local": {
     "text": "Narodni trg (Pjaca)",
     "lang": "hr",
     "roman": "Narodni trg (Pjaca)"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/split/photos/narodni-trg-pjaca-split-ede06d6a-960.webp",
     "small": "/guide/croatia/split/photos/narodni-trg-pjaca-split-ede06d6a-500.webp",
     "w": 960,
     "h": 640,
     "alt": "建物に囲まれた、宮殿の西の広場のピャツァ",
     "kind": "photo",
     "credit": {
      "by": "Liilia Moroz",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Narodni_Trg_(Pjaca)_Split.jpg"
     }
    },
    "body": "宮殿の西の門を出てすぐの広場で、地元では「ピャツァ」と呼ぶ。まわりにカフェが並ぶ。2026年のアドベントでは、クリスマスイブにここでコンサートがある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Narodni+trg+Split",
    "todo": [
     "advent"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Croatia Week「Split Christmas market 2026」（2026年10月28日の記事）",
      "url": "https://www.croatiaweek.com/split-christmas-market-2026/",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Narodni_Trg_(Pjaca)_Split.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.508915,
     "lon": 16.438766
    },
    "area": "palace"
   },
   {
    "id": "riva",
    "name": "リヴァ（海ぞいの遊歩道）",
    "local": {
     "text": "Riva",
     "lang": "hr",
     "roman": "Riva"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/promenade-split-p1080864-c00a92e5-960.webp",
     "small": "/guide/croatia/split/photos/promenade-split-p1080864-c00a92e5-500.webp",
     "w": 960,
     "h": 720,
     "alt": "海ぞいの石の遊歩道、リヴァ",
     "kind": "photo",
     "credit": {
      "by": "Matti Blume",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Promenade,_Split_(P1080864).jpg"
     }
    },
    "body": "スプリトのいちばんの遊歩道。外のカフェが並ぶ。2007年に新しい姿になった。2026年のアドベントは、ここが主な会場のひとつ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Riva+Split",
    "todo": [
     "advent"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Croatia Week「Split Christmas market 2026」（2026年10月28日の記事）",
      "url": "https://www.croatiaweek.com/split-christmas-market-2026/",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Promenade,_Split_(P1080864).jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.507797,
     "lon": 16.438172
    },
    "area": "palace"
   },
   {
    "id": "marjan",
    "name": "マリヤン丘",
    "local": {
     "text": "Marjan",
     "lang": "hr",
     "roman": "Marjan"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/marjana-telegrin-hill-in-split-c-82e2bf8c-960.webp",
     "small": "/guide/croatia/split/photos/marjana-telegrin-hill-in-split-c-82e2bf8c-500.webp",
     "w": 960,
     "h": 640,
     "alt": "松の森の丘、マリヤンのテレグリンからの眺め",
     "kind": "photo",
     "credit": {
      "by": "dronepicr",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Marjana-Telegrin_hill_in_Split,_Croatia_(48693913857).jpg"
     }
    },
    "body": "街の西の丘。高さ178mで、松の森に覆われ、まわりを街と海に囲まれている。街・島・遠くの山が見渡せる。3世紀から市民の公園で、散歩・ジョギング・自転車・浜辺の場所になっている。",
    "facts": [
     {
      "label": "ひとこと",
      "text": "リヴァの西の噴水から、観光列車が頂上のテレグリンまで上がる（運行の日と時刻は確かめていない）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Marjan+Park+Split",
    "todo": [
     "marjan"
    ],
    "src": [
     {
      "name": "Wikipedia「Marjan, Split」",
      "url": "https://en.wikipedia.org/wiki/Marjan,_Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Marjana-Telegrin_hill_in_Split,_Croatia_(48693913857).jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.508556,
     "lon": 16.409304
    },
    "area": "marjan"
   },
   {
    "id": "varos",
    "name": "ヴァロシュ",
    "local": {
     "text": "Varoš",
     "lang": "hr",
     "roman": "Varos"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/split/photos/sv-kriz-varos-split-f28a6829-960.webp",
     "small": "/guide/croatia/split/photos/sv-kriz-varos-split-f28a6829-500.webp",
     "w": 960,
     "h": 1280,
     "alt": "細い道に面した、ヴァロシュの教会",
     "kind": "photo",
     "credit": {
      "by": "Argo Navis",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Sv._Kri%C5%BE,_Varo%C5%A1,_Split.jpg"
     }
    },
    "body": "街でいちばん古い地区のひとつ。昔は農民と漁師が暮らした。かわいい家と細い道が続く。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Varo%C5%A1+Split",
    "todo": [
     "marjan"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Sv._Kri%C5%BE,_Varo%C5%A1,_Split.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.509686,
     "lon": 16.433803
    },
    "area": "varos"
   },
   {
    "id": "bacvice",
    "name": "バチヴィツェ海岸",
    "local": {
     "text": "Bačvice",
     "lang": "hr",
     "roman": "Bacvice"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/split/photos/bacvice-beach-in-split-croatia-4-a0e654af-960.webp",
     "small": "/guide/croatia/split/photos/bacvice-beach-in-split-croatia-4-a0e654af-500.webp",
     "w": 960,
     "h": 640,
     "alt": "バチヴィツェの浜と、まわりの建物",
     "kind": "photo",
     "credit": {
      "by": "dronepicr",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Bacvice_Beach_in_Split,_Croatia_(48608741537).jpg"
     }
    },
    "body": "細かい砂の浅い浜。夏は地元の人でいっぱいになる。小さなボールを落とさないように打ち合う伝統の遊び「ピチギン」の本場。",
    "facts": [
     {
      "label": "行きかた",
      "text": "バスターミナルから南へ歩き、線路をわたる道を行く（バス12番も来る）"
     },
     {
      "label": "冬",
      "text": "冬の水温と、海辺の店が開いているかは確かめていない"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ba%C4%8Dvice+beach+Split",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Bacvice_Beach_in_Split,_Croatia_(48608741537).jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.501937,
     "lon": 16.445978
    },
    "area": "palace"
   },
   {
    "id": "mestrovic",
    "name": "メシュトロヴィッチ美術館",
    "local": {
     "text": "Galerija Meštrović",
     "lang": "hr",
     "roman": "Galerija Mestrovic"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/croatia/split/photos/split-mestrovic-galerie-01-c252c7ec-960.webp",
     "small": "/guide/croatia/split/photos/split-mestrovic-galerie-01-c252c7ec-500.webp",
     "w": 960,
     "h": 640,
     "alt": "メシュトロヴィッチ美術館の外観",
     "kind": "photo",
     "credit": {
      "by": "SchiDD",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Split-Mestrovic-Galerie-01.jpg"
     }
    },
    "body": "マリヤン丘の南の、彫刻家イヴァン・メシュトロヴィッチの家だった美術館。作品が展示されている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Galerija+Me%C5%A1trovi%C4%87+Split",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Marjan, Split」",
      "url": "https://en.wikipedia.org/wiki/Marjan,_Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Split-Mestrovic-Galerie-01.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.504917,
     "lon": 16.41794
    },
    "area": "marjan"
   },
   {
    "id": "museum",
    "name": "考古学博物館",
    "local": {
     "text": "Arheološki muzej",
     "lang": "hr",
     "roman": "Arheoloski muzej"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/croatia/split/photos/split-archaeological-museum-02-7cac566d-960.webp",
     "small": "/guide/croatia/split/photos/split-archaeological-museum-02-7cac566d-500.webp",
     "w": 960,
     "h": 1344,
     "alt": "考古学博物館の中庭の展示",
     "kind": "photo",
     "credit": {
      "by": "Bernard Gagnon",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Split_Archaeological_Museum_02.jpg"
     }
    },
    "body": "1820年に開いた、クロアチアでいちばん古い博物館。ローマの植民地サロナとナロナの出土品が多い。説明の多くはクロアチア語だけなので、翻訳アプリがあるとよい。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Arheolo%C5%A1ki+muzej+Split",
    "todo": [
     "salona"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Split_Archaeological_Museum_02.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.515904,
     "lon": 16.434582
    },
    "area": "varos"
   },
   {
    "id": "peskarija",
    "name": "魚市場（ペシュカリヤ）",
    "local": {
     "text": "Peškarija (Ribarnica)",
     "lang": "hr",
     "roman": "Peskarija (Ribarnica)"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/croatia/split/photos/fish-market-in-split-20250329-01-1459bc25-960.webp",
     "small": "/guide/croatia/split/photos/fish-market-in-split-20250329-01-1459bc25-500.webp",
     "w": 960,
     "h": 960,
     "alt": "魚を売る台が並ぶ、スプリトの魚市場",
     "kind": "photo",
     "credit": {
      "by": "Argo Navis",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Fish_market_in_Split_20250329_01.jpg"
     }
    },
    "body": "宮殿の西の魚市場（オブロヴァ通り2番）。新鮮な魚が並ぶ。2026年のアドベントでは、クリスマスイブにここで塩だら（バカラル）の仕込みの催しがある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ribarnica+Split",
    "todo": [
     "advent"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Croatia Week「Split Christmas market 2026」（2026年10月28日の記事）",
      "url": "https://www.croatiaweek.com/split-christmas-market-2026/",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Fish_market_in_Split_20250329_01.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.509113,
     "lon": 16.437403
    },
    "area": "varos"
   },
   {
    "id": "poljud",
    "name": "ポリュド競技場（ハイドゥクの本拠地）",
    "local": {
     "text": "Stadion Poljud",
     "lang": "hr",
     "roman": "Stadion Poljud"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/croatia/split/photos/croatia-dreaming-poljud-d5b89f81-960.webp",
     "small": "/guide/croatia/split/photos/croatia-dreaming-poljud-d5b89f81-500.webp",
     "w": 960,
     "h": 1284,
     "alt": "ポリュド競技場の客席",
     "kind": "photo",
     "credit": {
      "by": "Frane Kapić",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Croatia_dreaming_Poljud.jpg"
     }
    },
    "body": "サッカーのクラブ、ハイドゥク・スプリトの本拠地。収容は3万4千人で、バスターミナルから北へ1km。ハイドゥクは国の1部リーグから落ちたことがない。街のあちこちが、クラブの色とマークで塗られている。",
    "facts": [
     {
      "label": "ひとこと",
      "text": "いちばん安い席の北側は、熱心なサポーター団体トルツィダの席。試合の日程は確かめていない"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Stadion+Poljud+Split",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Croatia_dreaming_Poljud.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.519541,
     "lon": 16.431919
    },
    "area": "varos"
   },
   {
    "id": "salona",
    "name": "サロナ遺跡（ソリン）",
    "local": {
     "text": "Salona",
     "lang": "hr",
     "roman": "Salona"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/salona-amphitheatre-panorama-6ff3fac2-960.webp",
     "small": "/guide/croatia/split/photos/salona-amphitheatre-panorama-6ff3fac2-500.webp",
     "w": 960,
     "h": 345,
     "alt": "草の中に円形に残る、サロナの円形闘技場",
     "kind": "photo",
     "credit": {
      "by": "Pudelek (Marcin Szala)",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Salona_-_amphitheatre_-_panorama.jpg"
     }
    },
    "body": "ローマ時代のダルマチア属州の首都で、スプリトから6kmのソリンにある遺跡。クロアチアでいちばん大きな遺跡公園。人口は6万人（最近の発掘では8万人以上かもしれない）。円形闘技場・劇場・浴場・水道橋・初期キリスト教の聖堂が残る。",
    "facts": [
     {
      "label": "行きかた",
      "text": "スプリトからバスで10〜20分"
     },
     {
      "label": "冬",
      "text": "冬の開く時間と入場料は確かめていない"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Salona+archaeological+site+Solin",
    "todo": [
     "salona"
    ],
    "src": [
     {
      "name": "Wikipedia「Salona」",
      "url": "https://en.wikipedia.org/wiki/Salona",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Salona_-_amphitheatre_-_panorama.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.549226,
     "lon": 16.478544
    },
    "line": "中心から直線で約5.5km"
   },
   {
    "id": "klis",
    "name": "クリス要塞",
    "local": {
     "text": "Tvrđava Klis",
     "lang": "hr",
     "roman": "Tvrdava Klis"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/fortress-of-klis-06-1157f015-960.webp",
     "small": "/guide/croatia/split/photos/fortress-of-klis-06-1157f015-500.webp",
     "w": 960,
     "h": 640,
     "alt": "岩の上に立つ、クリス要塞",
     "kind": "photo",
     "credit": {
      "by": "Bernard Gagnon",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Fortress_of_Klis_06.jpg"
     }
    },
    "body": "スプリトの北東、標高360mの岩の上に立つ要塞。2,000年の歴史があり、クロアチアの王の居城だった。16世紀にオスマン帝国と四半世紀以上戦った砦として知られる。スプリトとサロナ、島々が見渡せる。",
    "facts": [
     {
      "label": "営業",
      "text": "毎日9時から17時（冬だけの別の時間は載っていない）"
     },
     {
      "label": "入場",
      "text": "大人12ユーロ（約2,080円）、15歳までは4ユーロ"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Klis+Fortress",
    "todo": [
     "klis"
    ],
    "src": [
     {
      "name": "Wikipedia「Klis Fortress」",
      "url": "https://en.wikipedia.org/wiki/Klis_Fortress",
      "seen": "2026-12-07"
     },
     {
      "name": "Tvrđava Klis（要塞の公式サイト「Posjetite nas」。2026年11月16日の頁）",
      "url": "https://www.tvrdavaklis.com/posjetite-nas/",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Fortress_of_Klis_06.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.560034,
     "lon": 16.524327
    },
    "line": "中心から直線で約8.9km"
   },
   {
    "id": "trogir",
    "name": "トロギル旧市街",
    "local": {
     "text": "Trogir",
     "lang": "hr",
     "roman": "Trogir"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/trogir-old-town-croatia-d987f788-960.webp",
     "small": "/guide/croatia/split/photos/trogir-old-town-croatia-d987f788-500.webp",
     "w": 960,
     "h": 720,
     "alt": "海ぞいに旧市街が広がる、トロギル",
     "kind": "photo",
     "credit": {
      "by": "Marija19th11",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Trogir_Old_Town_(Croatia).jpg"
     }
    },
    "body": "スプリトの西、島にできた古い街。ロマネスクとゴシックの街並みが、アドリア海でも中央ヨーロッパでも最もよく残っているとされる。1997年から世界遺産。聖ロヴロ大聖堂が中心の建物。",
    "facts": [
     {
      "label": "行きかた",
      "text": "空港のバス37番で、スプリトから50分ほど（トロギルから空港は10分）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Trogir+old+town",
    "src": [
     {
      "name": "Wikipedia「Trogir」",
      "url": "https://en.wikipedia.org/wiki/Trogir",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Trogir」",
      "url": "https://en.wikivoyage.org/wiki/Trogir",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Trogir_Old_Town_(Croatia).jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.516414,
     "lon": 16.249716
    },
    "line": "中心から直線で約15km"
   },
   {
    "id": "krka",
    "name": "クルカ国立公園（スクラディンスキ・ブク）",
    "local": {
     "text": "Nacionalni park Krka",
     "lang": "hr",
     "roman": "Nacionalni park Krka"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/split/photos/skradinski-buk-waterfall-np-krka-72b77357-960.webp",
     "small": "/guide/croatia/split/photos/skradinski-buk-waterfall-np-krka-72b77357-500.webp",
     "w": 960,
     "h": 640,
     "alt": "水がいくつも落ちる、スクラディンスキ・ブクの滝",
     "kind": "photo",
     "credit": {
      "by": "Skot",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Skradinski_buk_waterfall_%E2%80%93_NP_Krka_%E2%80%93_2016.jpg"
     }
    },
    "body": "1985年にできた国立公園。スクラディンスキ・ブクは、長さ400m・幅100mの中に17の滝が続く、公園でも指折りの見どころ。",
    "facts": [
     {
      "label": "冬の入場",
      "text": "1・2・3・11・12月は大人7ユーロ（約1,220円）、子どもは4ユーロ（2026年の入場料の表）"
     },
     {
      "label": "冬のひとこと",
      "text": "スクラディン村から滝へ渡る船は4〜10月の運航（天気しだいで3〜11月）で、冬は無い。10月1日から5月31日は泳げない"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Skradinski+buk+Krka+National+Park",
    "todo": [
     "krka"
    ],
    "src": [
     {
      "name": "Wikipedia「Krka National Park」",
      "url": "https://en.wikipedia.org/wiki/Krka_National_Park",
      "seen": "2026-12-07"
     },
     {
      "name": "NP Krka の入場料の表（2026年・英語版 PDF）",
      "url": "https://www.npkrka.hr/wp-content/uploads/CJENIK-2026-ENG.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Krka National Park」",
      "url": "https://en.wikivoyage.org/wiki/Krka_National_Park",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Skradinski_buk_waterfall_%E2%80%93_NP_Krka_%E2%80%93_2016.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.805149,
     "lon": 15.963996
    },
    "line": "中心から直線で約51km"
   },
   {
    "id": "hvar",
    "name": "フヴァル島（フヴァル町）",
    "local": {
     "text": "Hvar",
     "lang": "hr",
     "roman": "Hvar"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/split/photos/hvar-harbour-panorama-1-a941890d-960.webp",
     "small": "/guide/croatia/split/photos/hvar-harbour-panorama-1-a941890d-500.webp",
     "w": 960,
     "h": 720,
     "alt": "港に石の町が広がる、フヴァル",
     "kind": "photo",
     "credit": {
      "by": "User: Stop_The_Lies",
      "lic": "PD",
      "page": "https://commons.wikimedia.org/wiki/File:Hvar-harbour-panorama-1.jpg"
     }
    },
    "body": "石の城壁・広場・ルネサンスの劇場・聖ステファン大聖堂のある、アドリア海でいちばん人気の町のひとつ。スプリトから船で渡る。",
    "facts": [
     {
      "label": "行きかた",
      "text": "ヤドロリニヤの高速船641番（スプリト〜フヴァル）。2026年の時刻表と値段表が公式サイトにあるが、冬の便の時刻は確かめていない"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Hvar+town",
    "src": [
     {
      "name": "Wikivoyage「Hvar」",
      "url": "https://en.wikivoyage.org/wiki/Hvar",
      "seen": "2026-12-07"
     },
     {
      "name": "Jadrolinija「Split - Hvar」（高速船641便の頁。2026年の時刻表と値段表の案内）",
      "url": "https://www.jadrolinija.hr/en/travel/split-hvar",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Hvar」",
      "url": "https://en.wikipedia.org/wiki/Hvar",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Hvar-harbour-panorama-1.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.172324,
     "lon": 16.442175
    },
    "line": "中心から直線で約37km"
   },
   {
    "id": "brac",
    "name": "ブラチ島（ボルの黄金の角）",
    "local": {
     "text": "Zlatni rat",
     "lang": "hr",
     "roman": "Zlatni rat"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/croatia/split/photos/zlatni-rat-beach-twist-bol-brac-8660341e-960.webp",
     "small": "/guide/croatia/split/photos/zlatni-rat-beach-twist-bol-brac-8660341e-500.webp",
     "w": 960,
     "h": 539,
     "alt": "海に突き出す細い浜、ズラトニ・ラット",
     "kind": "photo",
     "credit": {
      "by": "Marin0110",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Zlatni_rat_beach_twist_-_Bol_Brac_Croatia.jpg"
     }
    },
    "body": "ダルマチアでいちばん大きな島。ボルの町のそばに、海へ細く突き出す有名な浜「ズラトニ・ラット」がある。島のワインでは「ボルスキ・プラヴァツ」が最も知られる。",
    "facts": [
     {
      "label": "行きかた",
      "text": "スプリトからブラチ島のスペタルまで船で50分"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Zlatni+rat+Bol",
    "src": [
     {
      "name": "Wikivoyage「Brač」",
      "url": "https://en.wikivoyage.org/wiki/Bra%C4%8D",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Zlatni_rat_beach_twist_-_Bol_Brac_Croatia.jpg",
      "seen": "2026-12-07"
     }
    ],
    "geo": {
     "lat": 43.25709,
     "lon": 16.634647
    },
    "line": "中心から直線で約32km"
   }
  ],
  "far": [
   {
    "id": "salona",
    "name": "サロナ遺跡",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Salona+archaeological+site+Solin",
    "km": 5.5
   },
   {
    "id": "klis",
    "name": "クリス要塞",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Klis+Fortress",
    "km": 8.9
   },
   {
    "id": "trogir",
    "name": "トロギル旧市街",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Trogir+old+town",
    "km": 15
   },
   {
    "id": "krka",
    "name": "クルカ国立公園",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Skradinski+buk+Krka+National+Park",
    "km": 51
   },
   {
    "id": "hvar",
    "name": "フヴァル島",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Hvar+town",
    "km": 37
   },
   {
    "id": "brac",
    "name": "ブラチ島",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Zlatni+rat+Bol",
    "km": 32
   }
  ],
  "map": {
   "mid": "1vnQczenfHG6hYxRq3nBsgjCjJnBHdL4",
   "title": "スプリト｜見たいもの",
   "ll": "43.5107,16.4276",
   "z": 13,
   "pins": 22
  }
 },
 "eat": {
  "kinds": [
   {
    "id": "local",
    "label": "ダルマチアの料理"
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
    "id": "crni-rizot",
    "name": "黒いリゾット（コウイカのリゾット）",
    "local": {
     "text": "Crni rižot",
     "lang": "hr",
     "roman": "Crni rižot"
    },
    "body": "コウイカのリゾット。クロアチア語で「黒いリゾット」。イクラの2024年の案内に、コウイカのリゾットが載る。",
    "facts": [
     {
      "label": "どこで",
      "text": "イクラ（魚とワインの小さな店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Crni+ri%C5%BEot+Split",
    "places": [
     "ikra"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "rizot-hobotnica",
    "name": "タコのリゾット",
    "local": {
     "text": "Rižot s hobotnicom",
     "lang": "hr",
     "roman": "Rižot s hobotnicom"
    },
    "body": "ポルトフィーノの2024年の案内に、タコのリゾットが「驚くほどおいしい」とある。",
    "facts": [
     {
      "label": "どこで",
      "text": "ポルトフィーノ（ペリスチルのそばの中庭の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ri%C5%BEot+s+hobotnicom+Split",
    "places": [
     "portofino"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "salata-hobotnica",
    "name": "タコのサラダ",
    "local": {
     "text": "Salata od hobotnice",
     "lang": "hr",
     "roman": "Salata od hobotnice"
    },
    "body": "ゆでたタコのサラダ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Salata+od+hobotnice+Split",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "brudet",
    "name": "ブロデット（魚のシチュー）",
    "local": {
     "text": "Brudet",
     "lang": "hr",
     "roman": "Brudet"
    },
    "body": "ダルマチアの魚のシチュー。数種類の魚で作るのがよいとされる。イクラはスープ状で香りのよいもの、ゾイはアドリア海の天然の魚介のブロデット（2024年の案内）。",
    "facts": [
     {
      "label": "どこで",
      "text": "イクラ（魚とワインの小さな店）・ゾイ（宮殿の壁の中のレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Brudet+Split",
    "places": [
     "ikra",
     "zoi"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "lignje",
    "name": "イカ料理（グリル・揚げ物）",
    "local": {
     "text": "Lignje",
     "lang": "hr",
     "roman": "Lignje"
    },
    "body": "イカを焼く・揚げる・詰める・煮るなどして食べる。フェラルの2024年の案内に、イカのグリルが載る。",
    "facts": [
     {
      "label": "どこで",
      "text": "コノバ・ピッツェリア・フェラル（家族の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lignje+Split",
    "places": [
     "feral"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "gavuni",
    "name": "ガヴニ（小イワシの素揚げ）",
    "local": {
     "text": "Gavuni",
     "lang": "hr",
     "roman": "Gavuni"
    },
    "body": "小さなイワシを軽く揚げて、そのまま丸ごと食べる大皿。フェラルの名物として、2024年の案内にある。",
    "facts": [
     {
      "label": "どこで",
      "text": "コノバ・ピッツェリア・フェラル（家族の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gavuni+Split",
    "places": [
     "feral"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "buzara",
    "name": "ブザラ（貝の白ワイン蒸し）",
    "local": {
     "text": "Buzara",
     "lang": "hr",
     "roman": "Buzara"
    },
    "body": "貝やエビを、にんにく・オリーブ油・パセリ・白ワインで炒め煮にする。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Buzara+Split",
    "kinds": [
     "local"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "kamenice",
    "name": "ストンの牡蠣",
    "local": {
     "text": "Kamenice",
     "lang": "hr",
     "roman": "Kamenice"
    },
    "body": "ボタ・シャレは、ストンで自分たちで牡蠣を養殖している。宮殿の中の店で、牡蠣と寿司が食べられる（2024年の案内）。",
    "facts": [
     {
      "label": "どこで",
      "text": "ボタ・シャレ（ストンの牡蠣のお店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kamenice+Split",
    "places": [
     "bota"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "bakalar",
    "name": "バカラル・ナ・ビイェロ（塩だらの白煮）",
    "local": {
     "text": "Bakalar na bijelo",
     "lang": "hr",
     "roman": "Bakalar na bijelo"
    },
    "body": "塩だらを、オリーブ油とにんにく（じゃがいもを入れることもある）で作る。クリスマスイブや聖金曜日によく食べる。2026年のアドベントでは、クリスマスイブにペシュカリヤ（魚市場）で仕込みの催しがある。",
    "facts": [
     {
      "label": "どこで",
      "text": "ペシュカリヤ（魚市場）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bakalar+na+bijelo+Split",
    "places": [
     "peskarija"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "Croatia Week「Split Christmas market 2026」（2026年10月28日の記事）",
      "url": "https://www.croatiaweek.com/split-christmas-market-2026/",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "pasticada",
    "name": "パシュティツァダ（牛肉の煮込み）",
    "local": {
     "text": "Pašticada",
     "lang": "hr",
     "roman": "Pašticada"
    },
    "body": "ダルマチアの牛肉の煮込みで、干しスモモと干しイチジクを入れる。ニョッキを添えることが多い。Wikivoyage は「食べ逃すな」と書いている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pa%C5%A1ticada+Split",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "gregada",
    "name": "グレガダ（魚介のシチュー）",
    "local": {
     "text": "Gregada",
     "lang": "hr",
     "roman": "Gregada"
    },
    "body": "ダルマチアの魚介のシチュー。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gregada+Split",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "pod-pekom",
    "name": "ペカ（蓋の下で焼く料理）",
    "local": {
     "text": "Pod pekom",
     "lang": "hr",
     "roman": "Pod pekom"
    },
    "body": "石のかまどで金属の蓋をかぶせ、蓋の上に熱い炭をのせて、肉汁でゆっくり焼く。子羊・子牛・タコが定番。",
    "facts": [
     {
      "label": "豚肉",
      "text": "定番は子羊・子牛・タコ。ほかの肉の作りは確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pod+pekom+Split",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "prsut",
    "name": "プルシュット（ダルマチアの生ハム）",
    "local": {
     "text": "Pršut",
     "lang": "hr",
     "roman": "Pršut"
    },
    "body": "イストリアとダルマチアの、乾かして作る生ハム。アドリアティクの2024年の案内に、クロアチアのチーズと生ハムの2人前の盛り合わせが載る。",
    "facts": [
     {
      "label": "どこで",
      "text": "レストラン・アドリアティク（スシュティパン公園のそば）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pr%C5%A1ut+Split",
    "places": [
     "adriatic"
    ],
    "kinds": [
     "local"
    ],
    "flags": {
     "pork": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "paski-sir",
    "name": "パグ島のチーズ",
    "local": {
     "text": "Paški sir",
     "lang": "hr",
     "roman": "Paški sir"
    },
    "body": "パグ島の羊の乳のチーズ。Wikivoyage が、試す価値があるものとして挙げる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pa%C5%A1ki+sir+Split",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "punjena-paprika",
    "name": "プニェナ・パプリカ（ピーマンの肉詰め）",
    "local": {
     "text": "Punjena paprika",
     "lang": "hr",
     "roman": "Punjena paprika"
    },
    "body": "ピーマンにひき肉を詰めた料理（トルコ料理のドルマと同じ）。",
    "facts": [
     {
      "label": "豚肉",
      "text": "肉の種類は確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Punjena+paprika+Split",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "sarma",
    "name": "サルマ（ロールキャベツ）",
    "local": {
     "text": "Sarma",
     "lang": "hr",
     "roman": "Sarma"
    },
    "body": "酢漬けのキャベツで、豚のひき肉と米を包んだ料理。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sarma+Split",
    "kinds": [
     "local"
    ],
    "flags": {
     "pork": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "soparnik",
    "name": "ソパルニク（スイスチャードのパイ）",
    "local": {
     "text": "Soparnik",
     "lang": "hr",
     "roman": "Soparnik"
    },
    "body": "ダルマチアの、スイスチャード（フダンソウ）を詰めたパイ。Wikivoyage は、冬に食べられるもので、たいてい動物性の食材を使わないと書いている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Soparnik+Split",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "cevapi",
    "name": "チェヴァピ（牛・豚・羊のひき肉の串なし焼き）",
    "local": {
     "text": "Ćevapi",
     "lang": "hr",
     "roman": "Ćevapi"
    },
    "body": "ボスニア発祥の、ひき肉を小さな棒の形にして焼いたもの。玉ねぎ・カイマク（クリームのようなもの）・アイヴァル（ピーマンのペースト）を添える。スプリトもバルカン風の食事の街。",
    "facts": [
     {
      "label": "豚肉",
      "text": "牛・豚・羊のどれか、または混ぜたもの。店ごとに違うので確かめる。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%C4%86evapi+Split",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "fritule",
    "name": "フリトゥレ（小さな揚げ菓子）",
    "local": {
     "text": "Fritule",
     "lang": "hr",
     "roman": "Fritule"
    },
    "body": "生地を揚げたお祭りの菓子で、とくにクリスマスに食べる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Fritule+Split",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "krostule",
    "name": "クロシュトゥレ（さくさくの揚げ菓子）",
    "local": {
     "text": "Kroštule",
     "lang": "hr",
     "roman": "Kroštule"
    },
    "body": "さくさくの揚げ菓子。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kro%C5%A1tule+Split",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "palacinke",
    "name": "パラチンケ（クレープ）",
    "local": {
     "text": "Palačinke",
     "lang": "hr",
     "roman": "Palačinke"
    },
    "body": "甘い詰めものを巻いた、クレープ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pala%C4%8Dinke+Split",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "plavac-mali",
    "name": "プラヴァツ・マリ（赤ワイン）",
    "local": {
     "text": "Plavac Mali",
     "lang": "hr",
     "roman": "Plavac Mali"
    },
    "body": "クロアチアの赤ワインの品種。ブラチ島の「ボルスキ・プラヴァツ」が最も知られる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Plavac+Mali+Split",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Brač」",
      "url": "https://en.wikivoyage.org/wiki/Bra%C4%8D",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "malvazija",
    "name": "マルヴァジヤ（白ワイン）",
    "local": {
     "text": "Malvazija",
     "lang": "hr",
     "roman": "Malvazija"
    },
    "body": "クロアチアの白ワイン（甘口のデザートワインもある）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Malvazija+Split",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "prosek",
    "name": "プロシェク（甘口のデザートワイン）",
    "local": {
     "text": "Prošek",
     "lang": "hr",
     "roman": "Prošek"
    },
    "body": "クロアチアの甘口のデザートワイン。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pro%C5%A1ek+Split",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "rakija",
    "name": "ラキヤ（果物の蒸留酒）",
    "local": {
     "text": "Rakija",
     "lang": "hr",
     "roman": "Rakija"
    },
    "body": "果物から作る強い蒸留酒。クロアチアでいちばん人気の酒。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Rakija+Split",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "ozujsko",
    "name": "オジュイスコ（クロアチアのビール）",
    "local": {
     "text": "Ožujsko",
     "lang": "hr",
     "roman": "Ožujsko"
    },
    "body": "ザグレブで造るビール。名前は3月（ožujak）から。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=O%C5%BEujsko+Split",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "bevanda",
    "name": "ベヴァンダ（ワインの水割り）",
    "local": {
     "text": "Bevanda",
     "lang": "hr",
     "roman": "Bevanda"
    },
    "body": "ワインを水で割った飲み物。ダルマチアでよく飲まれる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bevanda+Split",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "pipi-orela",
    "name": "ピピとオレラ（地元の炭酸飲料）",
    "local": {
     "text": "Pipi i Orela",
     "lang": "hr",
     "roman": "Pipi i Orela"
    },
    "body": "スプリトの飲料会社ダルマツィヤヴィノが作る炭酸飲料。Wikivoyage が「スプリトでは必ず試す」と書いている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pipi+i+Orela+Split",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "ikra",
    "name": "イクラ（魚とワインの小さな店）",
    "what": "宮殿の北のドマルドヴァ通り2番の店。毎日11時から23時。2024年の案内に、ブロデット（魚のシチュー）とコウイカのリゾットが載る。値段は載っていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Ikra+Fish+%26+Wine+Split",
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Domaldova」",
      "url": "https://www.openstreetmap.org/way/119932012",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Ikra Fish & Wine",
    "went": false
   },
   {
    "id": "portofino",
    "name": "ポルトフィーノ（ペリスチルのそばの中庭の店）",
    "what": "ペリスチル広場のすぐそば、グルグ・ニンスキ広場7番の店。毎日12時から24時。2024年の案内に、タコのリゾットが載る。値段は載っていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Portofino+Split",
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Portofino」",
      "url": "https://www.openstreetmap.org/node/6659004385",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Portofino"
   },
   {
    "id": "zoi",
    "name": "ゾイ（宮殿の壁の中のレストラン）",
    "what": "リヴァ沿いの建物の上階（16A）の店。夕食は18時から24時。2024年の案内に、アドリア海の天然の魚介のブロデットが載る。値段は載っていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=ZOI+Split",
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「ZOI」",
      "url": "https://www.openstreetmap.org/node/12344892428",
      "seen": "2026-12-07"
     }
    ],
    "roman": "ZOI"
   },
   {
    "id": "feral",
    "name": "コノバ・ピッツェリア・フェラル（家族の店）",
    "what": "リヴァの西の端、センスカ通り2番の店。毎日11時から23時。2024年の案内に、小イワシの素揚げ（ガヴニ）とイカのグリルが載る。値段は載っていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Konoba+Pizzeria+Feral+Split",
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Konoba - Pizzeria Feral」",
      "url": "https://www.openstreetmap.org/node/9041450445",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Konoba Pizzeria Feral",
    "went": false
   },
   {
    "id": "bota",
    "name": "ボタ・シャレ（ストンの牡蠣のお店）",
    "what": "宮殿の中、アダモヴァ通り3番の店。毎日11時から23時（月曜は休み）。2024年の案内に、ストンで自分たちで養殖した牡蠣と寿司が載る。値段は載っていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Bota+%C5%A0are+Split",
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Bota Šare Split」",
      "url": "https://www.openstreetmap.org/node/12168375293",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Bota Šare"
   },
   {
    "id": "peskarija",
    "name": "ペシュカリヤ（魚市場）",
    "what": "オブロヴァ通り2番の魚市場。2026年のアドベントでは、クリスマスイブにここで塩だら（バカラル）の仕込みの催しがある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Pe%C5%A1karija+%28Ribarnica%29+Split",
    "src": [
     {
      "name": "Croatia Week「Split Christmas market 2026」（2026年10月28日の記事）",
      "url": "https://www.croatiaweek.com/split-christmas-market-2026/",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Ribarnica」",
      "url": "https://www.openstreetmap.org/way/122773766",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Peškarija (Ribarnica)"
   },
   {
    "id": "adriatic",
    "name": "レストラン・アドリアティク（スシュティパン公園のそば）",
    "what": "リヴァの西の端、スシュティパン公園の隣（スシュティパンスキ・プト2番）の店。毎日12時から24時。2024年の案内に、クロアチアのチーズと生ハムの盛り合わせ（2人前）が載る。値段は載っていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Restaurant+Adriatic+Split",
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Restaurant Adriatic」",
      "url": "https://www.openstreetmap.org/node/1573855777",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Restaurant Adriatic"
   }
  ],
  "map": {
   "mid": "1L-lE9CBHpYDSdTN8rPeEYXrBNcyb2Jo",
   "title": "スプリト｜食べたいもの",
   "ll": "43.5052,16.4346",
   "z": 14,
   "pins": 7
  }
 },
 "buy": {
  "items": [
   {
    "id": "olive",
    "name": "オリーブ油",
    "local": {
     "text": "Maslinovo ulje",
     "lang": "hr",
     "roman": "Maslinovo ulje"
    },
    "body": "ウイェ・オイルバーは、パンをつけて味わうオリーブ油の試食と、クロアチアの物産の売店を持つ（2024年の案内）。シュルタ島はオリーブとはちみつとワインで知られる（Wikivoyage）。",
    "facts": [
     {
      "label": "どこで",
      "text": "ウイェ・オイルバー（オリーブ油の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Maslinovo+ulje+Split",
    "places": [
     "uje"
    ],
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "rakija",
    "name": "ラキヤの瓶",
    "local": {
     "text": "Rakija",
     "lang": "hr",
     "roman": "Rakija"
    },
    "body": "果物から作る強い蒸留酒。ブラチ島には、ぶどうの蒸留酒にハーブを入れたものもある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Rakija+Split",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Brač」",
      "url": "https://en.wikivoyage.org/wiki/Bra%C4%8D",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "vino",
    "name": "地元のワイン",
    "local": {
     "text": "Vino",
     "lang": "hr",
     "roman": "Vino"
    },
    "body": "ダルマチアは、世界に通じるワインの産地だと書かれている。ブラチ島のボルスキ・プラヴァツがとくに有名。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Vino+Split",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Brač」",
      "url": "https://en.wikivoyage.org/wiki/Bra%C4%8D",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "honey",
    "name": "島のはちみつ",
    "local": {
     "text": "Med",
     "lang": "hr",
     "roman": "Med"
    },
    "body": "シュルタ島は、はちみつ・ワイン・オリーブで知られる。スプリトから船で1時間以内。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Med+Split",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "lavender",
    "name": "ラベンダーとラベンダー油",
    "local": {
     "text": "Lavanda",
     "lang": "hr",
     "roman": "Lavanda"
    },
    "body": "フヴァル島はラベンダーで知られる。絵つきのガラス瓶に入ったラベンダー油や、ラベンダーの束がおみやげにすすめられている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lavanda+Split",
    "src": [
     {
      "name": "Wikivoyage「Hvar」",
      "url": "https://en.wikivoyage.org/wiki/Hvar",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "prsut",
    "name": "ダルマチアの生ハム",
    "local": {
     "text": "Dalmatinski pršut",
     "lang": "hr",
     "roman": "Dalmatinski prsut"
    },
    "body": "パルマやスペックに並べられるダルマチアの生ハム。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dalmatinski+pr%C5%A1ut+Split",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "paski-sir",
    "name": "パグ島のチーズ",
    "local": {
     "text": "Paški sir",
     "lang": "hr",
     "roman": "Paski sir"
    },
    "body": "パグ島の羊のチーズ。生ハムとあわせて、試す価値のあるものとして挙げられている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pa%C5%A1ki+sir+Split",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "pazar",
    "name": "市場の果物と野菜",
    "local": {
     "text": "Pazar",
     "lang": "hr",
     "roman": "Pazar"
    },
    "body": "宮殿の東の市場に、すぐに食べられる果物と野菜がそろう。土曜か日曜の朝がよい。",
    "facts": [
     {
      "label": "どこで",
      "text": "ストゥーリ・パザール（青空市場）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pazar+Split",
    "places": [
     "pazar"
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "soda",
    "name": "ピピ・オレラの炭酸飲料",
    "local": {
     "text": "Pipi i Orela",
     "lang": "hr",
     "roman": "Pipi i Orela"
    },
    "body": "スプリトの飲料会社が作る、地元の炭酸飲料。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pipi+i+Orela+Split",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "uje",
    "name": "ウイェ・オイルバー（オリーブ油の店）",
    "what": "ドミニソヴァ通り3番の店。毎日正午から24時。オリーブ油・ワイン・料理の試食があり（予約が要る）、クロアチアの物産を売る売店がある（2024年の案内）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Uje+Oil+Bar+Split",
    "src": [
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Uje Oil Bar」",
      "url": "https://www.openstreetmap.org/node/4283022189",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Uje Oil Bar"
   },
   {
    "id": "pazar",
    "name": "ストゥーリ・パザール（青空市場）",
    "what": "宮殿の東の市場（スタリ・パザール2番）。果物と野菜などを売る。行くなら土曜か日曜の朝がよいと書かれている（Wikivoyage）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Stari+pazar+Split",
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Stari pazar」",
      "url": "https://www.openstreetmap.org/way/125506928",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Stari pazar"
   }
  ],
  "map": {
   "mid": "17hOpfKcXqR0YsELaLaMd7icBPYD567o",
   "title": "スプリト｜買いたいもの",
   "ll": "43.5085,16.4408",
   "z": 17,
   "pins": 2
  }
 },
 "videos": {
  "streams": {
   "country": "croatia",
   "city": "クロアチア"
  },
  "shorts": []
 },
 "basics": {
  "summary": [
   {
    "id": "season",
    "icon": "sun",
    "label": "旬の季節",
    "value": "5〜9月",
    "lead": "最高気温が23〜31℃",
    "to": "#guide-season"
   },
   {
    "id": "safety",
    "icon": "key",
    "label": "治安",
    "value": "比較的安全",
    "lead": "観光地のスリに注意",
    "to": "#guide-safety"
   },
   {
    "id": "budget",
    "icon": "wallet",
    "label": "冬の入場料の目安",
    "value": "クルカ7ユーロ",
    "lead": "冬のクルカ国立公園は大人7ユーロ",
    "to": "#budget"
   },
   {
    "id": "transit",
    "icon": "bus",
    "label": "移動",
    "value": "歩いて回れる",
    "lead": "遠くへはバスと船",
    "to": "#guide-transit"
   }
  ],
  "guides": [
   {
    "id": "airport",
    "icon": "plane",
    "title": "空港から市内へ",
    "lead": "空港バスは約30分",
    "parts": [
     {
      "h": "",
      "text": "空港は市の25km西、トロギルの5km東。空港バスが空港と長距離バスターミナルを、少なくとも1時間に1本、約30分で結ぶ。"
     },
     {
      "h": "",
      "text": "バス37番は、トロギル・空港・スプリトの市内バスターミナル（スコイシャン）を結ぶ。長距離バスターミナルには行かない。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "transit",
    "icon": "bus",
    "title": "市内の乗り物",
    "lead": "中心は歩いて回れる",
    "parts": [
     {
      "h": "",
      "text": "中心はコンパクトで、見どころの多くは歩いて回れる。"
     },
     {
      "h": "",
      "text": "市バスはプロメットが走らせる。切符は運転手・キオスク・スマホのアプリで買える。"
     },
     {
      "h": "",
      "text": "遠くの見どころ行きは、バス（ソリン・トロギル・オミシュ）と船（フヴァル・ブラチ・シュルタ・ヴィス）。港・バスターミナル・駅は同じ場所に並ぶ。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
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
      "text": "クロアチアは2023年にユーロになった。1ユーロは約173.61円（2026年12月3日の参照レート）。"
     },
     {
      "h": "",
      "text": "宮殿の中のレストランでも、ほとんどの店でカードが使える（2024年の案内で、現金のみの店は載っていない）。"
     }
    ],
    "src": [
     {
      "name": "欧州中央銀行（ユーロの参照レート。2026年12月3日）",
      "url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
      "seen": "2026-12-07"
     },
     {
      "name": "DiscoverSplit's Restaurant Guide（2024年版。スプリト観光局が後援する店の案内の PDF）",
      "url": "https://visitsplit.com/clients/1/downloads/63wa1vbhb7bw1bz.pdf?lang=hr",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "sim",
    "icon": "sim",
    "title": "ネットと SIM",
    "lead": "4Gと5Gが速い",
    "parts": [
     {
      "h": "",
      "text": "スプリトは4Gと5Gが速く、テレマッハ・A1・T-モバイルが使える。"
     },
     {
      "h": "",
      "text": "Wi-Fiは、中心の公共の場所とカフェに多い。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "safety",
    "icon": "key",
    "title": "治安のコツ",
    "lead": "観光地のスリに注意",
    "parts": [
     {
      "h": "",
      "text": "人気の観光地では、日本人旅行者も、かばんやポケットから貴重品を抜き取られている。"
     },
     {
      "h": "",
      "text": "ストリップバーは観光客向けの罠だと書かれている。"
     },
     {
      "h": "",
      "text": "旧市街を水着や上半身はだかで歩くのは禁止で、その場で150ユーロの罰金。2026年には市長が、夜9時から朝6時の酒の販売を禁じる方針を示した。"
     },
     {
      "h": "水道水",
      "text": "山あいなど水道のない地域では、市販のミネラルウォーターがすすめられている。"
     }
    ],
    "src": [
     {
      "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Split」",
      "url": "https://en.wikivoyage.org/wiki/Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia（日本語）「スプリト」",
      "url": "https://ja.wikipedia.org/wiki/%E3%82%B9%E3%83%97%E3%83%AA%E3%83%88",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "phrases",
    "icon": "phrase",
    "title": "クロアチア語のひとこと",
    "lead": "Dobar dan（ドバル・ダン）＝こんにちは",
    "parts": [],
    "src": [
     {
      "name": "Wikivoyage「Croatian phrasebook」",
      "url": "https://en.wikivoyage.org/wiki/Croatian_phrasebook",
      "seen": "2026-12-07"
     }
    ],
    "words": [
     {
      "local": {
       "text": "Dobar dan",
       "lang": "hr",
       "roman": "dobar dan",
       "kana": "ドバル・ダン"
      },
      "jp": "こんにちは"
     },
     {
      "local": {
       "text": "Dobro jutro",
       "lang": "hr",
       "roman": "dobro jutro",
       "kana": "ドブロ・ユトロ"
      },
      "jp": "おはようございます"
     },
     {
      "local": {
       "text": "Hvala",
       "lang": "hr",
       "roman": "hvala",
       "kana": "フヴァラ"
      },
      "jp": "ありがとう"
     },
     {
      "local": {
       "text": "Hvala lijepa",
       "lang": "hr",
       "roman": "hvala lijepa",
       "kana": "フヴァラ・リイェパ"
      },
      "jp": "どうもありがとうございます"
     },
     {
      "local": {
       "text": "Da",
       "lang": "hr",
       "roman": "da",
       "kana": "ダ"
      },
      "jp": "はい"
     },
     {
      "local": {
       "text": "Ne",
       "lang": "hr",
       "roman": "ne",
       "kana": "ネ"
      },
      "jp": "いいえ"
     },
     {
      "local": {
       "text": "Oprostite",
       "lang": "hr",
       "roman": "oprostite",
       "kana": "オプロスティテ"
      },
      "jp": "すみません（呼びかけ）"
     },
     {
      "local": {
       "text": "Molim",
       "lang": "hr",
       "roman": "molim",
       "kana": "モリム"
      },
      "jp": "どうぞ・お願いします"
     },
     {
      "local": {
       "text": "Do viđenja",
       "lang": "hr",
       "roman": "do vidjenja",
       "kana": "ド・ヴィジェニャ"
      },
      "jp": "さようなら"
     },
     {
      "local": {
       "text": "Hitno je",
       "lang": "hr",
       "roman": "hitno je",
       "kana": "ヒトノ・イェ"
      },
      "jp": "緊急です"
     }
    ]
   }
  ],
  "season": {
   "id": "season",
   "icon": "sun",
   "title": "季節と行事",
   "lead": "歩きやすいのは5〜9月",
   "parts": [
    {
     "h": "歩きやすい季節",
     "text": "最高気温が23〜31℃になるのは5〜9月。12月は最高11.8℃・最低7.2℃・雨98.7mm（1991〜2020年の平年値）。"
    },
    {
     "h": "祝日",
     "text": "2026年のアドベントの会期は、11月27日〜2027年1月6日。リヴァとプロクラティヴェが主な会場。"
    },
    {
     "h": "時差",
     "text": "クロアチアは中央ヨーロッパ時間（UTC+1）で、日本より8時間遅い。3月の最終日曜から10月の最終日曜までは夏時間（UTC+2）で7時間遅い。"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Split, Croatia」（気候の表は1991〜2020年の平年値）",
     "url": "https://en.wikipedia.org/wiki/Split,_Croatia",
     "seen": "2026-12-07"
    },
    {
     "name": "Croatia Week「Split Christmas market 2026」（2026年10月28日の記事）",
     "url": "https://www.croatiaweek.com/split-christmas-market-2026/",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia「Time in Croatia」",
     "url": "https://en.wikipedia.org/wiki/Time_in_Croatia",
     "seen": "2026-12-07"
    }
   ]
  },
  "budget": {
   "rows": [],
   "tips": [],
   "days": [],
   "extras": [
    {
     "label": "宮殿の地下（入場）",
     "local": "10ユーロ",
     "yen": "1,740円",
     "src": [
      {
       "name": "Wikivoyage「Split」",
       "url": "https://en.wikivoyage.org/wiki/Split",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "クリス要塞（大人）",
     "local": "12ユーロ",
     "yen": "2,080円",
     "src": [
      {
       "name": "Tvrđava Klis（要塞の公式サイト「Posjetite nas」。2026年11月16日の頁）",
       "url": "https://www.tvrdavaklis.com/posjetite-nas/",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "クルカ国立公園（冬・大人）",
     "local": "7ユーロ",
     "yen": "1,220円",
     "src": [
      {
       "name": "NP Krka の入場料の表（2026年・英語版 PDF）",
       "url": "https://www.npkrka.hr/wp-content/uploads/CJENIK-2026-ENG.pdf",
       "seen": "2026-12-07"
      }
     ]
    }
   ],
   "rate": "クロアチアは2023年1月1日からユーロ。円は 1ユーロ＝173.61円（2026年12月3日の欧州中央銀行の参照レート）で直した。",
   "rateSrc": [
    {
     "name": "欧州中央銀行（ユーロの参照レート。2026年12月3日）",
     "url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
     "seen": "2026-12-07"
    }
   ]
  },
  "pack": [
   {
    "icon": "passport",
    "label": "パスポート",
    "why": "シェンゲン領域では、いつも持ち歩く。ボスニアへの日帰りでも要る。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "icon": "coin",
    "label": "ユーロの現金とカード",
    "why": "",
    "src": [
     {
      "name": "欧州中央銀行（ユーロの参照レート。2026年12月3日）",
      "url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "icon": "shoes",
    "label": "歩きやすい靴",
    "why": "マリヤン丘と宮殿の石畳を歩く。",
    "src": [
     {
      "name": "Wikipedia「Marjan, Split」",
      "url": "https://en.wikipedia.org/wiki/Marjan,_Split",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Diocletian's Palace」",
      "url": "https://en.wikipedia.org/wiki/Diocletian%27s_Palace",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "icon": "jacket",
    "label": "冬の上着と雨具",
    "why": "12月は最高11.8℃・最低7.2℃で、雨が年でいちばん多い11月に次いで多い。",
    "src": [
     {
      "name": "Wikipedia「Split, Croatia」（気候の表は1991〜2020年の平年値）",
      "url": "https://en.wikipedia.org/wiki/Split,_Croatia",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "icon": "bottle",
    "label": "水のボトル",
    "why": "山あいでは市販のミネラルウォーターがすすめられている。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "icon": "firstaid",
    "label": "海外旅行の保険",
    "why": "救急は医師が同行し、病院の支払いは日本より高額になりやすい。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
      "seen": "2026-12-07"
     }
    ]
   }
  ],
  "climate": {
   "months": [
    {
     "hi": 10.7,
     "lo": 5.9,
     "mm": 72.7
    },
    {
     "hi": 11.5,
     "lo": 6.0,
     "mm": 63.8
    },
    {
     "hi": 14.5,
     "lo": 8.5,
     "mm": 58.4
    },
    {
     "hi": 18.4,
     "lo": 11.8,
     "mm": 62.0
    },
    {
     "hi": 23.4,
     "lo": 16.1,
     "mm": 57.8
    },
    {
     "hi": 28.1,
     "lo": 20.2,
     "mm": 49.2
    },
    {
     "hi": 31.0,
     "lo": 22.8,
     "mm": 24.6
    },
    {
     "hi": 30.9,
     "lo": 22.9,
     "mm": 31.7
    },
    {
     "hi": 25.4,
     "lo": 18.4,
     "mm": 82.3
    },
    {
     "hi": 20.5,
     "lo": 14.7,
     "mm": 79.6
    },
    {
     "hi": 15.6,
     "lo": 10.8,
     "mm": 119.8
    },
    {
     "hi": 11.8,
     "lo": 7.2,
     "mm": 98.7
    }
   ],
   "note": "平均最高と平均最低。スプリト・マリヤン丘（1991〜2020年の平年値）",
   "src": [
    {
     "name": "Wikipedia「Split, Croatia」（気候の表は1991〜2020年の平年値）",
     "url": "https://en.wikipedia.org/wiki/Split,_Croatia",
     "seen": "2026-12-07"
    }
   ]
  },
  "help": {
   "calls": [
    {
     "num": "112",
     "label": "警察・救急・消防の共通",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "num": "192",
     "label": "警察",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "num": "193",
     "label": "消防",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "num": "194",
     "label": "救急",
     "note": "",
     "src": [
      {
       "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
       "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
       "seen": "2026-12-07"
      }
     ]
    }
   ],
   "embassy": {
    "name": "在クロアチア日本国大使館",
    "address": "Boskoviceva 2, 10000 Zagreb",
    "tel": "（01）4870-650（国外から +385-1-4870-650）",
    "note": "大使館はザグレブにあり、スプリトにはない。開館は平日の8時半から17時（昼休みあり）で、閉館のあいだは緊急の電話に回る。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Veleposlanstvo+Japana+Zagreb+Split",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
      "seen": "2026-12-07"
     }
    ]
   }
  }
 },
 "published": "2026-12-07",
 "updated": "2026-12-24",
 "hash": "f115f3a5e1f70fef"
}
/* END GUIDE */;
