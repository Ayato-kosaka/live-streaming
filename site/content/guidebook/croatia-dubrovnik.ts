/**
 * ドゥブロヴニクのガイドブック（`/travel/croatia/dubrovnik`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/guide/croatia/dubrovnik/guidebook.json`（骨組みと事実）・`compose.json`（組み立て）・`streams/YYYY/MM/*.facts.json`。
 * 直すならそちらを直して、`python3 python/guidebook_bake.py croatia/dubrovnik` で焼き直す。
 * 一言の字と場面の秒は facts から写している（組み立てには、どの項目の一言かしか無い）。
 */
import type { Guidebook } from "./types";

export const DUBROVNIK: Guidebook = /* BEGIN GUIDE */
{
 "country": "croatia",
 "city": "dubrovnik",
 "name": "ドゥブロヴニク",
 "kicker": "クロアチア",
 "local": {
  "text": "Dubrovnik",
  "lang": "hr",
  "roman": "Dubrovnik"
 },
 "lead": "「アドリア海の真珠」と称えられた街",
 "cover": {
  "src": "/guide/croatia/dubrovnik/photos/aerial-view-of-the-old-town-of-d-84022745-960.webp",
  "small": "/guide/croatia/dubrovnik/photos/aerial-view-of-the-old-town-of-d-84022745-500.webp",
  "w": 960,
  "h": 640,
  "alt": "海に面した城壁と赤い屋根が広がる、ドゥブロヴニクの旧市街を空から見たところ",
  "kind": "photo",
  "credit": {
   "by": "Akira Takiguchi",
   "lic": "CC BY 2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Aerial_view_of_the_Old_Town_of_Dubrovnik_-_Croatia.jpg"
  }
 },
 "title": "ドゥブロヴニク観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜クロアチア",
 "description": "クロアチアの港町ドゥブロヴニクの観光ガイド。見どころマップと、やりたいこと8つ（城壁を歩く、スルジ山のロープウェイ、ロクルム島、ダルマチアの海の幸）、黒いリゾットとロザタ。",
 "rate": {
  "unit": "ユーロ",
  "yen": 173.61,
  "date": "2026-12-03"
 },
 "about": {
  "cards": [
   {
    "id": "pearl",
    "icon": "plaza",
    "q": "なぜ「アドリア海の真珠」？",
    "a": "1979年に世界遺産になった旧市街は、「アドリア海の真珠」と謳われる。中世はラグーザ共和国。",
    "src": [
     {
      "name": "Wikipedia（日本語）「ドゥブロヴニク」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%89%E3%82%A5%E3%83%96%E3%83%AD%E3%83%B4%E3%83%8B%E3%82%AF",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "got",
    "icon": "castle",
    "q": "ゲーム・オブ・スローンズの街？",
    "a": "2010年代、ドラマ『ゲーム・オブ・スローンズ』の舞台として新しい人にも知られた。",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Trsteno Arboretum」",
      "url": "https://en.wikipedia.org/wiki/Trsteno_Arboretum",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "siege",
    "icon": "museum",
    "q": "街は何を守り抜いた？",
    "a": "1991年10月から7か月包囲されたが、旧市街は残った。石畳には、いまも砲弾の跡が見える。",
    "src": [
     {
      "name": "Wikipedia（日本語）「ドゥブロヴニク」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%89%E3%82%A5%E3%83%96%E3%83%AD%E3%83%B4%E3%83%8B%E3%82%AF",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   }
  ],
  "areas": [
   {
    "id": "pile",
    "name": "ピレ門周辺",
    "color": "#ffd98a",
    "lead": "旧市街の西の入口",
    "see": [
     "pile",
     "onofrio",
     "lovrijenac",
     "minceta",
     "srd"
    ],
    "plan": [
     2,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Lovrijenac」",
      "url": "https://en.wikipedia.org/wiki/Lovrijenac",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Vrata od Pila」",
      "url": "https://www.openstreetmap.org/way/668283215",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Lovrijenac」",
      "url": "https://www.openstreetmap.org/way/165354386",
      "seen": "2026-12-07"
     }
    ],
    "body": "ピレ門と大オノフリオの噴水、城壁の外の海に立つロヴリイェナツ要塞。",
    "local": {
     "text": "Pile",
     "lang": "hr",
     "roman": "Pile"
    }
   },
   {
    "id": "old-town",
    "name": "ストラドゥン周辺",
    "color": "#d9ccf5",
    "lead": "旧市街を東西に貫く大通りと、ルジャ広場に並ぶ鐘楼・宮殿・大聖堂",
    "see": [
     "walls",
     "stradun",
     "bell",
     "sponza",
     "rector",
     "cathedral",
     "synagogue",
     "buza"
    ],
    "plan": [
     3,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Sponza Palace」",
      "url": "https://en.wikipedia.org/wiki/Sponza_Palace",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Stradun」",
      "url": "https://www.openstreetmap.org/way/935856636",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Knežev dvor」",
      "url": "https://www.openstreetmap.org/relation/5861269",
      "seen": "2026-12-07"
     }
    ],
    "local": {
     "text": "Stradun",
     "lang": "hr",
     "roman": "Stradun"
    }
   },
   {
    "id": "harbour",
    "name": "旧港周辺",
    "color": "#ffc4d2",
    "lead": "旧市街の東の端の港と、すぐ東のバニェ・ビーチ",
    "see": [
     "oldport",
     "banje"
    ],
    "plan": [
     1,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Porporela」",
      "url": "https://www.openstreetmap.org/node/8618003627",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Banje」",
      "url": "https://www.openstreetmap.org/way/171254027",
      "seen": "2026-12-07"
     }
    ],
    "body": "ロクルム島へ渡る船が出る。",
    "local": {
     "text": "Stara luka",
     "lang": "hr",
     "roman": "Stara luka"
    }
   }
  ]
 },
 "todo": [
  {
   "id": "walls",
   "title": "城壁をぐるっと歩きたい！",
   "lead": "海と赤い屋根を見下ろす、約1,940mの石の道",
   "what": "旧市街を囲む城壁の上を、1周する。城壁は約1,940mとぎれずに続き、いちばん高い所で約25m。塔は丸いものが3つ、四角いものが14。ミンチェタ塔・ボカル要塞・聖イヴァン要塞をつないでいる。ボカル要塞は、この形の砲台としてヨーロッパで最も古く残るもの。1979年に旧市街が世界遺産になった。2019年の入場者は120万人を超えた。",
   "how": "入口は3つ。ピレ門の内側のストラドゥン、聖イヴァン要塞のそば、税関の門。切符は1回の見学ぶん。歩き終わるまで持っておく（出入りは1回きり）。",
   "time": "暑くて混むのは夏の昼。早い朝か夕方がすすめられている。冬は11月1日から3月31日。10時から15時とされる（Wikivoyage）。12月25日のクリスマスは休み（公式）。終わりの時刻が最後の入場の時刻。",
   "money": "大人は40ユーロ（約6,900円）。7〜18歳と学生は15ユーロ。ロヴリイェナツ要塞も入れる。",
   "tip": "城壁の切符で、ロヴリイェナツ要塞とラグーザ共和国の貨幣の展示にも入れる。西の外壁は12月・1月・2月は閉まっている。急な階段が多い。城壁の低い所では、手すりの壁が膝ほどの高さしかない。高い所が苦手な人は気をつける。",
   "route": "",
   "see": [
    "walls",
    "minceta",
    "lovrijenac",
    "pile"
   ],
   "src": [
    {
     "name": "Wikipedia「Walls of Dubrovnik」",
     "url": "https://en.wikipedia.org/wiki/Walls_of_Dubrovnik",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Dubrovnik」",
     "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
     "seen": "2026-12-07"
    },
    {
     "name": "City walls Dubrovnik（ドゥブロヴニクの城壁の公式サイト。2026年の頁）",
     "url": "https://www.citywallsdubrovnik.hr",
     "seen": "2026-12-07"
    },
    {
     "name": "City walls Dubrovnik 公式サイトのよくある質問",
     "url": "https://citywallsdubrovnik.hr/faq/?lang=en",
     "seen": "2026-12-07"
    },
    {
     "name": "城壁の公式チケット店（Društvo prijatelja dubrovačke starine）の城壁の頁",
     "url": "https://shop.citywallsdubrovnik.hr/en/webshop?location=7f0be387-d451-4417-9525-ac70d54fd2f9",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "srd",
   "title": "スルジ山から旧市街を見下ろしたい！",
   "lead": "ロープウェイで4分、山の上の十字架と要塞",
   "what": "旧市街の真うしろのスルジ山へ上がり、旧市街・ロクルム島・アドリア海を見渡す。標高412m。てっぺんに白い石の十字架と、1810年にフランス軍が築いたインペリアル要塞がある。要塞の中は、独立戦争（1991〜95年）の博物館。",
   "how": "ロープウェイで4分ほど。歩いて上るなら旧市街から90分ほどで、道は岩がちなので歩きやすい靴で。ロープウェイの乗り場は、旧市街の北のペトラ・クレシミラ通り4番。",
   "time": "公式の時刻表で、ロープウェイは1月から3月と12月が運休。11月は9時から17時、4月は9時から21時、夏は9時から24時。",
   "money": "往復30ユーロ（約5,200円）・片道17ユーロ（約2,950円）。4〜12歳は往復8ユーロ（公式。2026年）。",
   "tip": "12月19〜26日はロープウェイが動かない。公式サイトは、年に一度の整備で休み、3月22日に再開すると知らせている。",
   "route": "",
   "see": [
    "srd"
   ],
   "src": [
    {
     "name": "Wikipedia「Srđ」",
     "url": "https://en.wikipedia.org/wiki/Sr%C4%91",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Dubrovnik」",
     "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
     "seen": "2026-12-07"
    },
    {
     "name": "Dubrovnik Cable Car の時刻表と値段（公式サイトの頁。値段は2026年9月10日の基準）",
     "url": "https://www.dubrovnikcablecar.com/timetable-and-prices",
     "seen": "2026-12-07"
    },
    {
     "name": "Dubrovnik Cable Car（ロープウェイの公式サイト。2026年の頁）",
     "url": "https://www.dubrovnikcablecar.com",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "lokrum",
   "title": "ロクルム島へ船で渡りたい！",
   "lead": "旧港から10分、修道院と植物園の島",
   "what": "旧港から船でロクルム島へ渡り、修道院・植物園・要塞を歩く。旧市街から600mほど沖。1023年に修道院ができ、1859年にマクシミリアン大公が別荘と植物園をつくった。いちばん高い所（96m）に、フランス軍が建てた要塞がある。",
   "how": "定期の船が旧港から出る。船で10分ほど。",
   "time": "2026年11月9日からの時刻表は、旧港発が10時から15時の毎正時、島発の最後が16時。悪天候では船が出ない。12月の時刻表は、公式サイトに出ていない。",
   "money": "船と入島料こみで1人30ユーロ（約5,200円）。",
   "tip": "島には、水着を着ないで過ごす浜もある。",
   "route": "",
   "see": [
    "lokrum",
    "oldport"
   ],
   "src": [
    {
     "name": "Wikivoyage「Dubrovnik」",
     "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia「Lokrum」",
     "url": "https://en.wikipedia.org/wiki/Lokrum",
     "seen": "2026-12-07"
    },
    {
     "name": "Lokrum の船の時刻表（2026年11月9日から。公式サイトの PDF）",
     "url": "https://www.lokrum.hr/storage/useful-links/11-2026%20Lokrum%20-%20Plovidbeni%20red_1.pdf",
     "seen": "2026-12-07"
    },
    {
     "name": "Lokrum 保護区の公式サイト",
     "url": "https://www.lokrum.hr",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "stradun",
   "title": "ストラドゥン通りで旧市街を歩きたい！",
   "lead": "白い石の大通りと、広場に並ぶ宮殿",
   "what": "ピレ門から入って、ストラドゥン通りを東の端のルジャ広場まで歩く。通りの家並みは、1667年の大地震のあと同じ造りのバロック風に建て直されたもの。東の端のルジャ広場に、鐘楼・スポンザ宮殿・総督邸が並ぶ。スポンザ宮殿は、1667年の大地震でも無傷だった。総督邸は、14世紀から1808年までラグーザ共和国の元首の館で、政庁だった。",
   "how": "旧市街は車が入れない。通りの南北は、階段の細い道が続く。",
   "time": "スポンザ宮殿は毎日10時から22時。",
   "money": "スポンザ宮殿は5ユーロ。",
   "tip": "2023年の夏から、旧市街でキャリーケースを転がすと、250ユーロ以上の罰金になることがある。持ち上げて運ぶ。",
   "route": "",
   "see": [
    "stradun",
    "pile",
    "onofrio",
    "bell",
    "sponza",
    "rector",
    "cathedral"
   ],
   "src": [
    {
     "name": "Wikivoyage「Dubrovnik」",
     "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia「Sponza Palace」",
     "url": "https://en.wikipedia.org/wiki/Sponza_Palace",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia「Rector's Palace, Dubrovnik」",
     "url": "https://en.wikipedia.org/wiki/Rector%27s_Palace,_Dubrovnik",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "buza",
   "title": "崖のバーで夕日を見ながら一杯したい！",
   "lead": "城壁の下の崖にテーブルが並ぶカフェ",
   "what": "旧市街の南の崖のふちのカフェ、ブジャで、海を見ながら飲む。「冷たい飲み物」の看板に従って、壁の穴をくぐって入る。テーブルは崖の斜面に出してある。夕日が沈むころ、ロクルム島を眺められる。",
   "how": "旧市街のストラドゥン通り（ピレ門から来て右側）の階段を上って城壁まで行き、そのまま下る。",
   "time": "",
   "money": "",
   "tip": "ビールは瓶とプラスチックのコップで出る。値段は高め。悪い天気の日は開かない。岩の上で日光浴や飛びこみをする人もいるが、下の岩に注意。",
   "route": "",
   "see": [
    "buza",
    "banje"
   ],
   "src": [
    {
     "name": "Wikivoyage「Dubrovnik」",
     "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "ston",
   "title": "ストンで城壁と牡蠣を楽しみたい！",
   "lead": "半島の付け根の長い城壁と、有名な牡蠣",
   "what": "ストンの城壁を見て、牡蠣を食べる。1333年から、ドゥブロヴニクが半島を守るために、ストンと小ストンの要塞とあいだの城壁を造った。ヨーロッパでも指折りの長さ。塩田から毎年15,900ドゥカートが上がり、貝の養殖もあった。その両方を守る壁だった。",
   "how": "ドゥブロヴニクから見学の申し込みの便がある。小ストンの海辺のレストラン「ボタ・サレ」は、牡蠣で知られる（Wikivoyage の案内）。",
   "time": "ストンの城壁は、12月25日以外は毎日開いている。冬は11月1日から3月31日。",
   "money": "",
   "tip": "ストンの牡蠣は特に有名で、「ストンへ行ったら牡蠣を食べるべき」と書かれている。",
   "route": "",
   "see": [
    "ston"
   ],
   "src": [
    {
     "name": "Wikivoyage「Ston」",
     "url": "https://en.wikivoyage.org/wiki/Ston",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia「Ston」",
     "url": "https://en.wikipedia.org/wiki/Ston",
     "seen": "2026-12-07"
    },
    {
     "name": "City walls Dubrovnik 公式サイトのよくある質問",
     "url": "https://citywallsdubrovnik.hr/faq/?lang=en",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "mostar",
   "title": "国境をこえてモスタルの古い橋を見たい！",
   "lead": "ボスニア・ヘルツェゴビナへ日帰りのバス旅",
   "what": "ボスニア・ヘルツェゴビナのモスタルへ日帰りして、ネレトヴァ川の古い橋を見る。橋は1557年にスレイマン大帝が命じて造った。1993年に砲撃で壊れ、2004年に作り直して開いた。モスタルはドゥブロヴニクから約3時間、日帰りしやすい。トルコ（オスマン）の名残を感じる街。",
   "how": "ドゥブロヴニクのバスターミナルから、1日2本。約3時間で14ユーロ。ボスニア・ヘルツェゴビナはEUの外なので、国境で出入国の確認がある。",
   "time": "",
   "money": "",
   "tip": "橋の下の川岸では、地元のダイビングクラブの人が橋から飛びこむ。まねしない（川の水は12℃で、とても冷たい）。",
   "route": "",
   "see": [
    "mostar"
   ],
   "src": [
    {
     "name": "Wikivoyage「Dubrovnik」",
     "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia「Stari Most」",
     "url": "https://en.wikipedia.org/wiki/Stari_Most",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Mostar」",
     "url": "https://en.wikivoyage.org/wiki/Mostar",
     "seen": "2026-12-07"
    }
   ]
  },
  {
   "id": "rizot",
   "title": "ダルマチアの海の幸を食べたい！",
   "lead": "黒いリゾットとブロデット、タコのサラダ",
   "what": "黒いリゾット（クロアチア語でツルニ・リゾット）や、魚のブロデットなど、海辺の料理を食べる。ドゥブロヴニクの旧市街の店は、地元の海の幸の料理を出すところが多い。品は似ているけれど、新鮮でおいしいと書かれている。ブロデットは、ドゥブロヴニクとダルマチアの魚のシチュー。数種類の魚で作るのがよいとされる。",
   "how": "ドゥンド・マロイェの献立は、黒いリゾット24.90ユーロ・ストンのムール貝のブザラ19.10ユーロ・イカのグリル28.90ユーロ（2026年9月10日の値段）。プリイェコ通りのダルマチノは、タコのサラダ18.90ユーロ・黒いリゾット24.80ユーロ・イカのグリル23.80ユーロ（2026年5月の献立）。ヴィラ・ドゥブロヴニクの店ジャルディーノの昼の献立は、黒いリゾット35ユーロ・タコのサラダ30ユーロ・ブロデット46ユーロ（2024年8月）。ホテルの再開は2027年3月26日と公式サイトにあり、冬は食べられない。",
   "time": "",
   "money": "ドゥブロヴニクはクロアチアでいちばん物価の高い街で、食事は国内のほかの町の倍ほどになる。",
   "tip": "11月から3月は、高級店がほとんど閉まる。開いている店でも値段は高いままで、値引きの交渉ができることもある。12月に開いていると公式サイトで確かめられたのは、アルセナルとダルマチノ（毎日8時から23時）・タヴェルナ・アルカ（毎日17時から23時）。ロカンダ・ペスカリヤは2027年春まで閉まっている。",
   "route": "",
   "see": [],
   "src": [
    {
     "name": "Wikipedia「Croatian cuisine」",
     "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikivoyage「Dubrovnik」",
     "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
     "seen": "2026-12-07"
    },
    {
     "name": "Dundo Maroje の献立（公式の献立の頁。値段は2026年9月10日の基準）",
     "url": "https://in-dubrovnik.com/dundomaroje/menu/",
     "seen": "2026-12-07"
    },
    {
     "name": "Dalmatino の献立（2026年5月1日に作られた PDF）",
     "url": "https://dalmatino-dubrovnik.com/wp-content/uploads/2026/05/dalmatino_tabla_2026-04.pdf",
     "seen": "2026-12-07"
    },
    {
     "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
     "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
     "seen": "2026-12-07"
    },
    {
     "name": "Villa Dubrovnik の公式サイト",
     "url": "https://www.villa-dubrovnik.hr/",
     "seen": "2026-12-07"
    },
    {
     "name": "Nautika Restaurants の公式サイト（Gradska Kavana Arsenal の頁。営業時間）",
     "url": "https://www.nautikarestaurants.com/gradska-kavana-arsenal/",
     "seen": "2026-12-07"
    },
    {
     "name": "Dalmatino の公式サイト（営業時間）",
     "url": "https://dalmatino-dubrovnik.com/",
     "seen": "2026-12-07"
    },
    {
     "name": "Tavern Arka の公式サイト（営業時間）",
     "url": "https://www.tavern-arka.restaurant/",
     "seen": "2026-12-07"
    },
    {
     "name": "Lokanda Peskarija の公式サイト",
     "url": "https://www.lokandapeskarija.com/",
     "seen": "2026-12-07"
    }
   ],
   "eat": [
    "crni-rizot",
    "brudet",
    "salata-hobotnica",
    "lignje"
   ]
  }
 ],
 "see": {
  "items": [
   {
    "id": "walls",
    "name": "城壁",
    "local": {
     "text": "Gradske zidine",
     "lang": "hr",
     "roman": "Gradske zidine"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/city-walls-of-dubrovnik-01-19d7bc48-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/city-walls-of-dubrovnik-01-19d7bc48-500.webp",
     "w": 960,
     "h": 640,
     "alt": "海と屋根の上に続く、ドゥブロヴニクの城壁",
     "kind": "photo",
     "credit": {
      "by": "Bernard Gagnon",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:City_walls_of_Dubrovnik_01.jpg"
     }
    },
    "body": "旧市街をぐるりと囲む石の城壁。長さはとぎれず約1,940m、いちばん高い所で約25m。13〜17世紀につくられた。1979年に旧市街が世界遺産になった。",
    "facts": [
     {
      "label": "入口",
      "text": "入口は3つ。ピレ門の内側のストラドゥン、聖イヴァン要塞のそば、税関の門"
     },
     {
      "label": "営業",
      "text": "毎日。夏は8時から19時半、冬は10時から15時（Wikivoyage。公式の予約店は、日を選ぶ画面の中に時間と値段があり、頁の字では読めなかった）"
     },
     {
      "label": "冬の休み",
      "text": "冬は11月1日から3月31日。12月25日（クリスマス）は休み。終わりの時刻が、そのまま最後の入場の時刻"
     },
     {
      "label": "切符",
      "text": "城壁の切符で、ロヴリイェナツ要塞・ラグーザ共和国の貨幣の展示にも入れる。西の外壁は12月・1月・2月は閉まっている"
     },
     {
      "label": "ひとこと",
      "text": "歩き終わるまで切符を持っておく。出入りは1回きり（公式サイト）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dubrovnik+City+Walls",
    "todo": [
     "walls"
    ],
    "src": [
     {
      "name": "Wikipedia「Walls of Dubrovnik」",
      "url": "https://en.wikipedia.org/wiki/Walls_of_Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "City walls Dubrovnik 公式サイトのよくある質問",
      "url": "https://citywallsdubrovnik.hr/faq/?lang=en",
      "seen": "2026-12-07"
     },
     {
      "name": "城壁の公式チケット店（Društvo prijatelja dubrovačke starine）の城壁の頁",
      "url": "https://shop.citywallsdubrovnik.hr/en/webshop?location=7f0be387-d451-4417-9525-ac70d54fd2f9",
      "seen": "2026-12-07"
     },
     {
      "name": "City walls Dubrovnik（ドゥブロヴニクの城壁の公式サイト。2026年の頁）",
      "url": "https://www.citywallsdubrovnik.hr",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:City_walls_of_Dubrovnik_01.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.641729,
     "lon": 18.111624
    },
    "area": "old-town"
   },
   {
    "id": "pile",
    "name": "ピレ門",
    "local": {
     "text": "Vrata od Pila",
     "lang": "hr",
     "roman": "Vrata od Pila"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/pile-gate-dubrovnik-01-23053f6b-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/pile-gate-dubrovnik-01-23053f6b-500.webp",
     "w": 960,
     "h": 640,
     "alt": "石の橋の先に立つ、旧市街の西の入口のピレ門",
     "kind": "photo",
     "credit": {
      "by": "Bernard Gagnon",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Pile_Gate,_Dubrovnik_01.jpg"
     }
    },
    "body": "旧市街の西の入口。門を入ると、ストラドゥン通りの西の端に出る。旧市街を歩き始めるのにちょうどいい場所。",
    "facts": [
     {
      "label": "行きかた",
      "text": "市バス1A・1B・3番がピレまで来る"
     },
     {
      "label": "冬の催し",
      "text": "観光局の暦に、回転木馬「Vrtuljak Pile」が2026年11月28日から2027年1月3日と載っている。ピレの観光案内所では、12月19日と26日の9時30分に「冬の土曜の朝」の催しがある"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Vrata+od+Pila+Dubrovnik",
    "todo": [
     "walls",
     "stradun"
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "ドゥブロヴニク市観光局の催しの暦（2026年12月）",
      "url": "https://kalendar.dubrovnik.hr/dubrovnik-winter-festival-2/?lang=en",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Pile_Gate,_Dubrovnik_01.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.641729,
     "lon": 18.106838
    },
    "area": "pile"
   },
   {
    "id": "stradun",
    "name": "ストラドゥン通り",
    "local": {
     "text": "Stradun (Placa)",
     "lang": "hr",
     "roman": "Stradun (Placa)"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/stradun-dubrovnik-3aa50376-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/stradun-dubrovnik-3aa50376-500.webp",
     "w": 912,
     "h": 636,
     "alt": "白い石の道の両側に家が並ぶ、ストラドゥン通り",
     "kind": "photo",
     "credit": {
      "by": "Anica Ana Bašić",
      "lic": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:Stradun_Dubrovnik.jpg"
     }
    },
    "body": "旧市街を東西に貫く大通り。1667年の大地震のあと、同じ造りのバロック風の家並みに建て直された。いまも買い物の中心で、大きな催しの会場。",
    "facts": [
     {
      "label": "冬の催し",
      "text": "観光局の暦に、待降節の催し「Advent u Gradu」が2026年11月28日から2027年1月3日、「Advent na Vojnoviću」が2026年11月27日から12月28日と載っている。ストラドゥンでは、12月19日21時と26日21時に夜の演奏が載っている"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Stradun+Dubrovnik",
    "todo": [
     "stradun"
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "ドゥブロヴニク市観光局の催しの暦（2026年12月）",
      "url": "https://kalendar.dubrovnik.hr/dubrovnik-winter-festival-2/?lang=en",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Stradun_Dubrovnik.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.641342,
     "lon": 18.108851
    },
    "area": "old-town"
   },
   {
    "id": "onofrio",
    "name": "大オノフリオの噴水",
    "local": {
     "text": "Velika Onofrijeva česma",
     "lang": "hr",
     "roman": "Velika Onofrijeva cesma"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/onofrio-s-fountain-dubrovnik-cro-76149691-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/onofrio-s-fountain-dubrovnik-cro-76149691-500.webp",
     "w": 960,
     "h": 720,
     "alt": "ピレ門の内側にある、大オノフリオの噴水",
     "kind": "photo",
     "credit": {
      "by": "Neoneo13",
      "lic": "PD",
      "page": "https://commons.wikimedia.org/wiki/File:Onofrio%27s_Fountain,_Dubrovnik,_Croatia.JPG"
     }
    },
    "body": "ピレ門を入ってすぐの場所にある噴水。階段のまわりは地元の若い人の待ち合わせの場所で、観光客もハトも涼みにくる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Onofrio%27s+Fountain+Dubrovnik",
    "todo": [
     "stradun"
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Onofrio%27s_Fountain,_Dubrovnik,_Croatia.JPG",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.641554,
     "lon": 18.107303
    },
    "area": "pile"
   },
   {
    "id": "bell",
    "name": "鐘楼とローランドの柱（ルジャ広場）",
    "local": {
     "text": "Gradski zvonik",
     "lang": "hr",
     "roman": "Gradski zvonik"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/clock-tower-of-dubrovnik-03-c05c1524-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/clock-tower-of-dubrovnik-03-c05c1524-500.webp",
     "w": 960,
     "h": 1440,
     "alt": "ルジャ広場に立つ、ドゥブロヴニクの鐘楼",
     "kind": "photo",
     "credit": {
      "by": "Bernard Gagnon",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Clock_Tower_of_Dubrovnik_03.jpg"
     }
    },
    "body": "ストラドゥン通りの東の端、ルジャ広場の鐘楼。てっぺんの緑のブロンズ像「ゼレンツィ」が1時間ごとに鐘を打つ（いまのは複製で、本物はスポンザ宮殿の中庭）。前の柱は騎士ローランドの旗ざおで、1950年から毎年、夏の演劇祭の始まりにここへ旗を上げる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gradski+zvonik+Dubrovnik",
    "todo": [
     "stradun"
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Sponza Palace」",
      "url": "https://en.wikipedia.org/wiki/Sponza_Palace",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Clock_Tower_of_Dubrovnik_03.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.640959,
     "lon": 18.110638
    },
    "area": "old-town"
   },
   {
    "id": "sponza",
    "name": "スポンザ宮殿",
    "local": {
     "text": "Palača Sponza",
     "lang": "hr",
     "roman": "Palaca Sponza"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/sponza-palace-dubrovnik-01-60e9fbb8-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/sponza-palace-dubrovnik-01-60e9fbb8-500.webp",
     "w": 960,
     "h": 686,
     "alt": "石の柱廊のあるスポンザ宮殿の正面",
     "kind": "photo",
     "credit": {
      "by": "Bernard Gagnon",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Sponza_Palace,_Dubrovnik_01.jpg"
     }
    },
    "body": "1516〜1522年に建てた、ゴシックとルネサンスが混ざった宮殿。税関・造幣所・武器庫・銀行・学校と、いろいろに使われてきた。1667年の大地震でも無傷だった。いまは国の古文書館で、12世紀からの記録（いちばん古いのは1022年）が残る。",
    "facts": [
     {
      "label": "営業",
      "text": "毎日10時から22時。入るのは5ユーロ（Wikivoyage。冬の時間は、出どころによって10〜15時・9〜16時・8〜17時と割れていて、確かめられていない）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pala%C4%8Da+Sponza+Dubrovnik",
    "todo": [
     "stradun"
    ],
    "src": [
     {
      "name": "Wikipedia「Sponza Palace」",
      "url": "https://en.wikipedia.org/wiki/Sponza_Palace",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Sponza_Palace,_Dubrovnik_01.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.641243,
     "lon": 18.110559
    },
    "area": "old-town"
   },
   {
    "id": "rector",
    "name": "総督邸（ラグーザ共和国の政庁）",
    "local": {
     "text": "Knežev dvor",
     "lang": "hr",
     "roman": "Knezev dvor"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/rector-s-palace-dubrovnik-d9e6b76d-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/rector-s-palace-dubrovnik-d9e6b76d-500.webp",
     "w": 960,
     "h": 1280,
     "alt": "石のアーチが並ぶ、総督邸の正面",
     "kind": "photo",
     "credit": {
      "by": "László Szalai (Beyond silence)",
      "lic": "PD",
      "page": "https://commons.wikimedia.org/wiki/File:Rector%27s_Palace_Dubrovnik.jpg"
     }
    },
    "body": "14世紀から1808年まで、ラグーザ共和国の元首（レクトル）の館で、政庁でもあった。ゴシックにルネサンスとバロックが混ざる。1872年から、ドゥブロヴニク博物館の歴史部門が入っている。",
    "facts": [
     {
      "label": "営業",
      "text": "冬（11月1日から3月31日）は9時から16時で、月曜は休み（12月は21日）。12月24日は9時から12時、25日は休み"
     },
     {
      "label": "値段",
      "text": "大人15ユーロ・学生8ユーロ。10館の共通券は大人20ユーロ・学生10ユーロで、最初の見学から7日有効（2026年9月10日の値段）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kne%C5%BEev+dvor+Dubrovnik",
    "todo": [
     "stradun"
    ],
    "src": [
     {
      "name": "Wikipedia「Rector's Palace, Dubrovnik」",
      "url": "https://en.wikipedia.org/wiki/Rector%27s_Palace,_Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Dubrovnik Museums（ドゥブロヴニク博物館）の開館時間（公式サイト）",
      "url": "https://www.dumus.hr/en/opening-hours/",
      "seen": "2026-12-07"
     },
     {
      "name": "Dubrovnik Museums の入場券（公式サイト。値段は2026年9月10日の基準）",
      "url": "https://www.dumus.hr/hr/ulaznice/",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Rector%27s_Palace_Dubrovnik.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.640315,
     "lon": 18.110728
    },
    "area": "old-town"
   },
   {
    "id": "cathedral",
    "name": "大聖堂（聖母被昇天大聖堂）",
    "local": {
     "text": "Katedrala Uznesenja Blažene Djevice Marije",
     "lang": "hr",
     "roman": "Katedrala Uznesenja Blazene Djevice Marije"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/cathedral-of-the-assumption-dubr-a1b0c647-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/cathedral-of-the-assumption-dubr-a1b0c647-500.webp",
     "w": 960,
     "h": 640,
     "alt": "バロックの大聖堂の正面",
     "kind": "photo",
     "credit": {
      "by": "Bernard Gagnon",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Cathedral_of_the_Assumption,_Dubrovnik_01.jpg"
     }
    },
    "body": "1667年の大地震で壊れた教会のあとに、18世紀の初めに建てたバロックの大聖堂。中にティツィアーノなどの絵がある。下から古いビザンツ様式の聖堂の跡が出ていて、イングランド王リチャード獅子心王が難破を生きのびたお礼に建てるお金を出したという言い伝えがある。",
    "facts": [
     {
      "label": "宝物館",
      "text": "宝物館に聖遺物の入れ物が138ある（毎日9時から18時）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dubrovnik+Cathedral",
    "src": [
     {
      "name": "Wikipedia「Dubrovnik Cathedral」",
      "url": "https://en.wikipedia.org/wiki/Dubrovnik_Cathedral",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Cathedral_of_the_Assumption,_Dubrovnik_01.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.639906,
     "lon": 18.110422
    },
    "area": "old-town"
   },
   {
    "id": "synagogue",
    "name": "シナゴーグ（ユダヤ博物館）",
    "local": {
     "text": "Sinagoga",
     "lang": "hr",
     "roman": "Sinagoga"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/dubrovnik-synagogue-exterior-60fb737a-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/dubrovnik-synagogue-exterior-60fb737a-500.webp",
     "w": 960,
     "h": 720,
     "alt": "旧市街の細い道に面した、シナゴーグの外観",
     "kind": "photo",
     "credit": {
      "by": "Alaexis",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Dubrovnik_synagogue_exterior.jpg"
     }
    },
    "body": "スペインとポルトガルを追われたセファルディム（ユダヤ人）が築いた小さなシナゴーグで、いまも使われているものではヨーロッパで2番目に古いとされる。濃い青の天井に、重いビロードのカーテン。博物館にメノーラーと律法の巻物がある。",
    "facts": [
     {
      "label": "営業",
      "text": "毎日10時から15時（住所 ジュディオスカ通り5番）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dubrovnik+Synagogue",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Dubrovnik_synagogue_exterior.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.641427,
     "lon": 18.110096
    },
    "area": "old-town"
   },
   {
    "id": "oldport",
    "name": "旧港（ポルポレラの防波堤）",
    "local": {
     "text": "Stara luka",
     "lang": "hr",
     "roman": "Stara luka"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/old-harbour-dubrovnik-01-7a07d658-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/old-harbour-dubrovnik-01-7a07d658-500.webp",
     "w": 960,
     "h": 640,
     "alt": "石の岸壁と小舟が並ぶ、旧港",
     "kind": "photo",
     "credit": {
      "by": "Bernard Gagnon",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Old_harbour,_Dubrovnik_01.jpg"
     }
    },
    "body": "旧市街の東にある港。クルーズ船のお客を小舟で運んでくることもある。ロクルム島へ渡る船は、ここから約10分。",
    "facts": [
     {
      "label": "行きかた",
      "text": "旧市街の東の端、ポルチェ門の外"
     },
     {
      "label": "ロクルムの船",
      "text": "2026年11月9日からの時刻表で、旧港（ルジャ）発は10時から15時の毎正時。悪天候では出ない"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dubrovnik+Old+Port",
    "todo": [
     "lokrum"
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Lokrum」",
      "url": "https://en.wikipedia.org/wiki/Lokrum",
      "seen": "2026-12-07"
     },
     {
      "name": "Lokrum の船の時刻表（2026年11月9日から。公式サイトの PDF）",
      "url": "https://www.lokrum.hr/storage/useful-links/11-2026%20Lokrum%20-%20Plovidbeni%20red_1.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Old_harbour,_Dubrovnik_01.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.640054,
     "lon": 18.112654
    },
    "area": "harbour"
   },
   {
    "id": "lovrijenac",
    "name": "ロヴリイェナツ要塞",
    "local": {
     "text": "Lovrijenac",
     "lang": "hr",
     "roman": "Lovrijenac"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/fort-lovrijenac-dubrovnik-croati-ddb4059a-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/fort-lovrijenac-dubrovnik-croati-ddb4059a-500.webp",
     "w": 960,
     "h": 778,
     "alt": "海の岩の上に立つ、ロヴリイェナツ要塞",
     "kind": "photo",
     "credit": {
      "by": "Pufacz",
      "lic": "PD",
      "page": "https://commons.wikimedia.org/wiki/File:Fort_Lovrijenac,Dubrovnik,Croatia.jpg"
     }
    },
    "body": "城壁の西の外、37mの岩の上に立つ要塞。「ドゥブロヴニクのジブラルタル」と呼ばれる。海側の壁は厚さ12m、街に向いた壁は60cmしかない（司令官が反乱を起こさないように）。入口の上に「自由は黄金のためには売らない」と刻んである。シェイクスピアの『ハムレット』の上演が、夏の演劇祭の象徴になっている。",
    "facts": [
     {
      "label": "営業",
      "text": "毎日9時から19時。15ユーロ。城壁の切符があれば無料（2024年10月の更新）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Fort+Lovrijenac+Dubrovnik",
    "todo": [
     "walls"
    ],
    "src": [
     {
      "name": "Wikipedia「Lovrijenac」",
      "url": "https://en.wikipedia.org/wiki/Lovrijenac",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Fort_Lovrijenac,Dubrovnik,Croatia.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.640803,
     "lon": 18.104233
    },
    "area": "pile"
   },
   {
    "id": "minceta",
    "name": "ミンチェタ塔",
    "local": {
     "text": "Minčeta",
     "lang": "hr",
     "roman": "Minceta"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/croatia-01550-minceta-tower-in-t-d14643f5-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/croatia-01550-minceta-tower-in-t-d14643f5-500.webp",
     "w": 960,
     "h": 1400,
     "alt": "朝の光の中に立つ、丸いミンチェタ塔",
     "kind": "photo",
     "credit": {
      "by": "Dennis G. Jarvis",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Croatia-01550_-_Min%C4%8Deta_Tower_in_the_Morning_(10008001305).jpg"
     }
    },
    "body": "城壁の北のいちばん高い所に立つ、丸い大きな塔。ルネサンスの建築家ユライ・ダルマティナツの設計。城壁を歩くと、ここが上りのいちばんの山になる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Min%C4%8Deta+Tower+Dubrovnik",
    "todo": [
     "walls"
    ],
    "src": [
     {
      "name": "Wikipedia「Walls of Dubrovnik」",
      "url": "https://en.wikipedia.org/wiki/Walls_of_Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Croatia-01550_-_Min%C4%8Deta_Tower_in_the_Morning_(10008001305).jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.642974,
     "lon": 18.108435
    },
    "area": "pile"
   },
   {
    "id": "buza",
    "name": "崖のバー ブジャ",
    "local": {
     "text": "Buža",
     "lang": "hr",
     "roman": "Buza"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/steep-coast-near-the-city-wall-i-e342d1bd-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/steep-coast-near-the-city-wall-i-e342d1bd-500.webp",
     "w": 960,
     "h": 539,
     "alt": "城壁の下の急な崖と海",
     "kind": "photo",
     "credit": {
      "by": "dronepicr",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Steep_coast_near_the_city_wall_in_the_Old_Town_of_Dubrovnik,_Croatia_(48613191222).jpg"
     }
    },
    "body": "旧市街の南の城壁の外、崖のふちにテーブルを出したカフェ。「冷たい飲み物」の看板に従って、壁の穴をくぐって入る。夕日が沈むころ、ロクルム島を眺められる。ビールは瓶とプラスチックのコップで出る。値段は高め。悪い天気の日は開かない。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bu%C5%BEa+Bar+Dubrovnik",
    "todo": [
     "buza"
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Steep_coast_near_the_city_wall_in_the_Old_Town_of_Dubrovnik,_Croatia_(48613191222).jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.63899,
     "lon": 18.108843
    },
    "area": "old-town"
   },
   {
    "id": "srd",
    "name": "スルジ山",
    "local": {
     "text": "Srđ",
     "lang": "hr",
     "roman": "Srdj"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/dubrovnik-and-otok-lokrum-as-see-afae4a9a-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/dubrovnik-and-otok-lokrum-as-see-afae4a9a-500.webp",
     "w": 960,
     "h": 466,
     "alt": "スルジ山から見下ろす、旧市街とロクルム島",
     "kind": "photo",
     "credit": {
      "by": "Jeegfullcrum",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Dubrovnik_and_Otok_Lokrum_as_seen_from_Mount_Sr%C4%91.jpg"
     }
    },
    "body": "旧市街の真うしろにある標高412mの山。てっぺんに白い石の十字架と、1810年にフランス軍が築いたインペリアル要塞がある。旧市街・ロクルム島・アドリア海を見渡せる。要塞の中は、独立戦争（1991〜95年）の博物館。",
    "facts": [
     {
      "label": "上りかた",
      "text": "ロープウェイで4分ほど。往復30ユーロ・片道17ユーロ。4〜12歳は往復8ユーロ（公式。2026年）。歩くなら旧市街から90分ほど"
     },
     {
      "label": "営業",
      "text": "公式の時刻表で、1月から3月と12月は運休。11月は9時から17時、4月は9時から21時。公式サイトは、年に一度の整備で休み、3月22日に再開すると知らせている"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sr%C4%91+Dubrovnik",
    "todo": [
     "srd"
    ],
    "src": [
     {
      "name": "Wikipedia「Srđ」",
      "url": "https://en.wikipedia.org/wiki/Sr%C4%91",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Dubrovnik Cable Car の時刻表と値段（公式サイトの頁。値段は2026年9月10日の基準）",
      "url": "https://www.dubrovnikcablecar.com/timetable-and-prices",
      "seen": "2026-12-07"
     },
     {
      "name": "Dubrovnik Cable Car（ロープウェイの公式サイト。2026年の頁）",
      "url": "https://www.dubrovnikcablecar.com",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Dubrovnik_and_Otok_Lokrum_as_seen_from_Mount_Sr%C4%91.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.650559,
     "lon": 18.109733
    },
    "area": "pile"
   },
   {
    "id": "banje",
    "name": "バニェ・ビーチ",
    "local": {
     "text": "Plaža Banje",
     "lang": "hr",
     "roman": "Plaza Banje"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/banje-beach-0e00818d-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/banje-beach-0e00818d-500.webp",
     "w": 960,
     "h": 640,
     "alt": "旧市街の城壁を背にした、バニェ・ビーチ",
     "kind": "photo",
     "credit": {
      "by": "Chris Brown",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Banje_Beach.jpg"
     }
    },
    "body": "旧市街のすぐ東の小石の浜。お金のかかる区画と、無料で人の多い区画がある。城壁・旧市街・ロクルム島の眺めがいい。ビーチバレーやウォーターポロもできる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Banje+Beach+Dubrovnik",
    "todo": [
     "buza"
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Banje_Beach.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.641611,
     "lon": 18.116377
    },
    "area": "harbour"
   },
   {
    "id": "lapad",
    "name": "ラパド半島",
    "local": {
     "text": "Lapad",
     "lang": "hr",
     "roman": "Lapad"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/lapad-dubrovnik-july-2011-01-70dc923a-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/lapad-dubrovnik-july-2011-01-70dc923a-500.webp",
     "w": 960,
     "h": 1440,
     "alt": "ラパド半島の浜と松の緑",
     "kind": "photo",
     "credit": {
      "by": "Ardfern",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Lapad,_Dubrovnik,_July_2011_(01).jpg"
     }
    },
    "body": "旧市街から3.5kmほど北西の半島。車の入らない通りにカフェとレストランが並び、そのはずれに小石の浜が続く。浜の右手の岬の道は、チトー時代につくった小さなコンクリートの浜と、海に下りるはしごが並ぶ。",
    "facts": [
     {
      "label": "行きかた",
      "text": "バスターミナル・グルージュから市バス7番でバビン・クック方面"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lapad+Dubrovnik",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Lapad,_Dubrovnik,_July_2011_(01).jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.654003,
     "lon": 18.077169
    },
    "line": "中心から直線で約3.1km"
   },
   {
    "id": "lokrum",
    "name": "ロクルム島",
    "local": {
     "text": "Lokrum",
     "lang": "hr",
     "roman": "Lokrum"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/lokrum-island-croatia-b7e9b29c-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/lokrum-island-croatia-b7e9b29c-500.webp",
     "w": 960,
     "h": 640,
     "alt": "海に浮かぶ緑のロクルム島",
     "kind": "photo",
     "credit": {
      "by": "Bernard Gagnon",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Lokrum_Island,_Croatia.jpg"
     }
    },
    "body": "旧市街から600mほど沖の島。旧港から定期の船で渡る。1023年に修道院ができ、1859年にオーストリアのマクシミリアン大公が別荘と植物園をつくった。島のいちばん高い所（96m）に、フランス軍が建てた要塞がある。「島は呪われている」という言い伝えがある。",
    "facts": [
     {
      "label": "行きかた",
      "text": "旧港から船で10分ほど"
     },
     {
      "label": "値段",
      "text": "船と入島料こみで1人30ユーロ"
     },
     {
      "label": "冬の船",
      "text": "2026年11月9日からの時刻表は、旧港発が10時から15時の毎正時、島発が10時15分から15時15分で、最後の船は島の16時発。悪天候では出ない。12月の時刻表は、公式サイトに出ていない"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lokrum+Dubrovnik",
    "todo": [
     "lokrum"
    ],
    "src": [
     {
      "name": "Wikipedia「Lokrum」",
      "url": "https://en.wikipedia.org/wiki/Lokrum",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Lokrum 保護区の公式サイト",
      "url": "https://www.lokrum.hr",
      "seen": "2026-12-07"
     },
     {
      "name": "Lokrum の船の時刻表（2026年11月9日から。公式サイトの PDF）",
      "url": "https://www.lokrum.hr/storage/useful-links/11-2026%20Lokrum%20-%20Plovidbeni%20red_1.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Lokrum_Island,_Croatia.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.627567,
     "lon": 18.120664
    }
   },
   {
    "id": "gruz",
    "name": "グルージュ港（島と遠くへの船・バスの港）",
    "local": {
     "text": "Luka Gruž",
     "lang": "hr",
     "roman": "Luka Gruz"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/gruz-harbour-dubrovnik-july-2011-344a9fbe-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/gruz-harbour-dubrovnik-july-2011-344a9fbe-500.webp",
     "w": 960,
     "h": 640,
     "alt": "山にかこまれた、グルージュ港の入り江",
     "kind": "photo",
     "credit": {
      "by": "Ardfern",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Gruz_Harbour,_Dubrovnik,_July_2011_(01).jpg"
     }
    },
    "body": "市の北のフェリーとクルーズ船の港で、長距離バスのターミナルも近くにある。ここから出る毎日の船で、エラフィティ諸島の3つの島（コロチェプ・ロプド・シパン）へ渡れる。いちばん近いコロチェプ島はグルージュ港からすぐ。",
    "facts": [
     {
      "label": "バス",
      "text": "長距離バスはグルージュの中央バスターミナルに着く。ロクルム島の船は旧港から出る（ここではない）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Gru%C5%BE+harbour+Dubrovnik",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia「Elaphiti Islands」",
      "url": "https://en.wikipedia.org/wiki/Elaphiti_Islands",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Gruz_Harbour,_Dubrovnik,_July_2011_(01).jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.65835,
     "lon": 18.088725
    },
    "line": "中心から直線で約2.6km"
   },
   {
    "id": "cavtat",
    "name": "ツァヴタット",
    "local": {
     "text": "Cavtat",
     "lang": "hr",
     "roman": "Cavtat"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/cavtat-harbour-f3cb5229-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/cavtat-harbour-f3cb5229-500.webp",
     "w": 960,
     "h": 470,
     "alt": "港の前に家が並ぶ、ツァヴタットの町",
     "kind": "photo",
     "credit": {
      "by": "Tiia Monto",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Cavtat_-_harbour.jpg"
     }
    },
    "body": "ドゥブロヴニクの15km南の海辺の町。紀元前6世紀にギリシアの人が築いた町エピダウロスの跡で、名前は「古い町（civitas vetus）」から。港の前にレストランと店が並ぶ。画家ヴラホ・ブコヴァツの家が美術館になっている。",
    "facts": [
     {
      "label": "行きかた",
      "text": "ドゥブロヴニクとの間に船が通っている"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Cavtat",
    "src": [
     {
      "name": "Wikipedia「Cavtat」",
      "url": "https://en.wikipedia.org/wiki/Cavtat",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Cavtat_-_harbour.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.581431,
     "lon": 18.217746
    },
    "line": "中心から直線で約11km"
   },
   {
    "id": "ston",
    "name": "ストン",
    "local": {
     "text": "Ston",
     "lang": "hr",
     "roman": "Ston"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/ston-walls-288ed2e7-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/ston-walls-288ed2e7-500.webp",
     "w": 800,
     "h": 379,
     "alt": "山の斜面に続く、ストンの城壁",
     "kind": "photo",
     "credit": {
      "by": "The original uploader was Zivan56 at English Wikipedia .",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Ston-walls.jpg"
     }
    },
    "body": "ペリェシャツ半島の付け根の町。1333年に、ドゥブロヴニクが半島を守るために、ストンと小ストン（マリ・ストン）の2つの町と、その間をつなぐ長い城壁を造り始めた。ヨーロッパでも指折りの長い城壁。塩田の塩と貝の養殖を守るための壁で、ストンの牡蠣は有名。",
    "facts": [
     {
      "label": "行きかた",
      "text": "ドゥブロヴニクから見学の申し込みの便がある"
     },
     {
      "label": "冬の休み",
      "text": "ストンの城壁も、12月25日以外は毎日開いている。冬は11月1日から3月31日"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ston",
    "src": [
     {
      "name": "Wikipedia「Ston」",
      "url": "https://en.wikipedia.org/wiki/Ston",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Ston」",
      "url": "https://en.wikivoyage.org/wiki/Ston",
      "seen": "2026-12-07"
     },
     {
      "name": "City walls Dubrovnik 公式サイトのよくある質問",
      "url": "https://citywallsdubrovnik.hr/faq/?lang=en",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Ston-walls.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.838348,
     "lon": 17.69627
    },
    "line": "中心から直線で約40km"
   },
   {
    "id": "mostar",
    "name": "モスタルの古い橋（ボスニア・ヘルツェゴビナ）",
    "local": {
     "text": "Stari Most",
     "lang": "hr",
     "roman": "Stari Most"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/mostar-stari-most-bw-2024-10-01-331db2e8-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/mostar-stari-most-bw-2024-10-01-331db2e8-500.webp",
     "w": 960,
     "h": 1444,
     "alt": "ネレトヴァ川にかかる、モスタルの古い橋",
     "kind": "photo",
     "credit": {
      "by": "Berthold Werner",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Mostar_Stari_Most_BW_2024-10-01_11-58-11.jpg"
     }
    },
    "body": "ネレトヴァ川にかかる石の橋。1557年にスレイマン大帝が命じて造った（設計はミマール・ハイルディン）。長さ30m・幅4m・川から24mの高さ。1993年11月9日の砲撃で壊れ、2004年7月23日に作り直して開いた。",
    "facts": [
     {
      "label": "行きかた",
      "text": "ドゥブロヴニクのバスターミナルから1日2本、約3時間、14ユーロ。ボスニアはEUの外なのでパスポートを持って行く"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Stari+Most+Mostar",
    "src": [
     {
      "name": "Wikipedia「Stari Most」",
      "url": "https://en.wikipedia.org/wiki/Stari_Most",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Mostar_Stari_Most_BW_2024-10-01_11-58-11.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 43.337264,
     "lon": 17.815037
    },
    "line": "中心から直線で約81km"
   },
   {
    "id": "kotor",
    "name": "コトル（モンテネグロ）",
    "local": {
     "text": "Kotor",
     "lang": "hr",
     "roman": "Kotor"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/croatia/dubrovnik/photos/view-of-kotor-bay-and-old-town-28ef2205-960.webp",
     "small": "/guide/croatia/dubrovnik/photos/view-of-kotor-bay-and-old-town-28ef2205-500.webp",
     "w": 960,
     "h": 432,
     "alt": "山と湾にかこまれた、コトルの古い町",
     "kind": "photo",
     "credit": {
      "by": "Jaakko Luttinen",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:View_of_Kotor_bay_and_old_town.jpg"
     }
    },
    "body": "モンテネグロのコトル湾の奥にある、ヴェネツィア時代の城壁に囲まれた古い港町。世界遺産「コトルの自然と文化歴史地域」の一部。入り組んだ湾と、そびえる石灰岩の崖が景色をつくる。",
    "facts": [
     {
      "label": "行きかた",
      "text": "高い季節は、毎日11時にドゥブロヴニクを出てコトル・ブドヴァなどへ行くバスがある。モンテネグロもEUの外"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kotor",
    "src": [
     {
      "name": "Wikipedia「Kotor」",
      "url": "https://en.wikipedia.org/wiki/Kotor",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:View_of_Kotor_bay_and_old_town.jpg",
      "seen": "2026-12-04"
     }
    ],
    "geo": {
     "lat": 42.42492,
     "lon": 18.771333
    },
    "line": "中心から直線で約59km"
   }
  ],
  "far": [
   {
    "id": "lapad",
    "name": "ラパド半島",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Lapad+Dubrovnik",
    "km": 3.1
   },
   {
    "id": "gruz",
    "name": "グルージュ港",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Gru%C5%BE+harbour+Dubrovnik",
    "km": 2.6
   },
   {
    "id": "cavtat",
    "name": "ツァヴタット",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Cavtat",
    "km": 11
   },
   {
    "id": "ston",
    "name": "ストン",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Ston",
    "km": 40
   },
   {
    "id": "mostar",
    "name": "モスタルの古い橋",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Stari+Most+Mostar",
    "km": 81
   },
   {
    "id": "kotor",
    "name": "コトル",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kotor",
    "km": 59
   }
  ],
  "map": {
   "mid": "14OwVydAP6mRrtNY-pxFEX5amTZWr7j0",
   "title": "ドゥブロヴニク｜見たいもの",
   "ll": "42.6391,18.1124",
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
    "body": "コウイカのリゾット。クロアチア語で「黒いリゾット」。ジャルディーノの献立では、エビとスカンピの海の幸のソースがつく（35ユーロ）。",
    "facts": [
     {
      "label": "どこで",
      "text": "ジャルディーノ（ヴィラ・ドゥブロヴニクのレストラン）・エデン（旧市街の外の魚と肉の店）・タヴェルナ・アルカ（ザトン湾のレストラン）・ロカンダ・ペスカリヤ（旧港の魚料理の店）・グラツカ・カヴァナ・アルセナル（総督邸の前のカフェレストラン）・ドゥンド・マロイェ（コヴァチカ通りのレストラン）・ダルマチノ（プリイェコ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Crni+ri%C5%BEot+Dubrovnik",
    "places": [
     "giardino",
     "eden",
     "arka",
     "lokanda",
     "arsenal",
     "dundo",
     "dalmatino"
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
      "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
      "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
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
    "body": "ゆでたタコのサラダ。ジャルディーノの献立では、ミニトマト・赤玉ねぎ・オリーブ・パセリを合わせる（30ユーロ）。",
    "facts": [
     {
      "label": "どこで",
      "text": "ジャルディーノ（ヴィラ・ドゥブロヴニクのレストラン）・エデン（旧市街の外の魚と肉の店）・タヴェルナ・アルカ（ザトン湾のレストラン）・ロカンダ・ペスカリヤ（旧港の魚料理の店）・ドゥブラフカ1836（ピレ門の外のカフェレストラン）・ダルマチノ（プリイェコ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Salata+od+hobotnice+Dubrovnik",
    "places": [
     "giardino",
     "eden",
     "arka",
     "lokanda",
     "dubravka",
     "dalmatino"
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
      "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
      "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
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
    "body": "ドゥブロヴニクとダルマチアの魚のシチュー。数種類の魚（カサゴ・アナゴ・アンコウ・タラの仲間）で作るのがよいとされる。ジャルディーノでは、魚の切り身・貝・スカンピにポレンタを添える（46ユーロ）。",
    "facts": [
     {
      "label": "どこで",
      "text": "ジャルディーノ（ヴィラ・ドゥブロヴニクのレストラン）・エデン（旧市街の外の魚と肉の店）・タヴェルナ・アルカ（ザトン湾のレストラン）・ロカンダ・ペスカリヤ（旧港の魚料理の店）・ダルマチノ（プリイェコ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Brudet+Dubrovnik",
    "places": [
     "giardino",
     "eden",
     "arka",
     "lokanda",
     "dalmatino"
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
      "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
      "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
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
    "body": "イカを焼く・揚げる・詰める・煮るなどして、ポレンタと食べる。ジャルディーノでは、揚げた魚・イカ・エビにタルタルソースを添える（39ユーロ）。",
    "facts": [
     {
      "label": "どこで",
      "text": "ジャルディーノ（ヴィラ・ドゥブロヴニクのレストラン）・エデン（旧市街の外の魚と肉の店）・タヴェルナ・アルカ（ザトン湾のレストラン）・ドゥブラフカ1836（ピレ門の外のカフェレストラン）・グラツカ・カヴァナ・アルセナル（総督邸の前のカフェレストラン）・ドゥンド・マロイェ（コヴァチカ通りのレストラン）・ダルマチノ（プリイェコ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lignje+Dubrovnik",
    "places": [
     "giardino",
     "eden",
     "arka",
     "dubravka",
     "arsenal",
     "dundo",
     "dalmatino"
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
      "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
      "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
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
    "facts": [
     {
      "label": "どこで",
      "text": "エデン（旧市街の外の魚と肉の店）・タヴェルナ・アルカ（ザトン湾のレストラン）・ロカンダ・ペスカリヤ（旧港の魚料理の店）・ドゥンド・マロイェ（コヴァチカ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Buzara+Dubrovnik",
    "places": [
     "eden",
     "arka",
     "lokanda",
     "dundo"
    ],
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
    "id": "bakalar",
    "name": "バカラル・ナ・ビイェロ（塩だらの白煮）",
    "local": {
     "text": "Bakalar na bijelo",
     "lang": "hr",
     "roman": "Bakalar na bijelo"
    },
    "body": "塩だらを、オリーブ油とにんにく（じゃがいもを入れることもある）で作る。ドゥブロヴニクとダルマチアなどの料理で、クリスマスイブや聖金曜日によく食べる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bakalar+na+bijelo+Dubrovnik",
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
    "id": "zelena-menestra",
    "name": "ゼレナ・メネストラ（キャベツと肉の煮込み）",
    "local": {
     "text": "Zelena menestra",
     "lang": "hr",
     "roman": "Zelena menestra"
    },
    "body": "キャベツなどの野菜と肉の煮込み。ドゥブロヴニクとそのまわりの伝統の料理。",
    "facts": [
     {
      "label": "豚肉",
      "text": "肉の種類は確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Zelena+menestra+Dubrovnik",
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
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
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
    "body": "ダルマチアの牛肉の煮込みで、干しスモモと干しイチジクを入れる。ニョッキを添えることが多い。",
    "facts": [
     {
      "label": "どこで",
      "text": "エデン（旧市街の外の魚と肉の店）・ドゥンド・マロイェ（コヴァチカ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pa%C5%A1ticada+Dubrovnik",
    "places": [
     "eden",
     "dundo"
    ],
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
    "id": "sporki-makaruli",
    "name": "シュポルキ・マカルリ（ドゥブロヴニクの汚れたマカロニ）",
    "local": {
     "text": "Šporki makaruli",
     "lang": "hr",
     "roman": "Šporki makaruli"
    },
    "body": "ドゥブロヴニクとそのまわりの、シナモンで味をつけた肉ソースのパスタ。ジャルディーノでは、牛のラグーにトマトのコンフィとパグ島のチーズ（31ユーロ）。",
    "facts": [
     {
      "label": "どこで",
      "text": "ジャルディーノ（ヴィラ・ドゥブロヴニクのレストラン）・ドゥンド・マロイェ（コヴァチカ通りのレストラン）"
     },
     {
      "label": "豚肉",
      "text": "ジャルディーノの献立では牛のラグー。ほかの店の肉は確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%C5%A0porki+makaruli+Dubrovnik",
    "places": [
     "giardino",
     "dundo"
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
      "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
      "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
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
    "maps": "https://www.google.com/maps/search/?api=1&query=Gregada+Dubrovnik",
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
    "maps": "https://www.google.com/maps/search/?api=1&query=Pod+pekom+Dubrovnik",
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
    "body": "イストリアとダルマチアの、乾かして作る生ハム。ジャルディーノの「クロアチアの盛り合わせ」は、ダルマチアの生ハムとチーズに、玉ねぎの酢漬け・オリーブ・ミニトマト（30ユーロ）。",
    "facts": [
     {
      "label": "どこで",
      "text": "ジャルディーノ（ヴィラ・ドゥブロヴニクのレストラン）・グラツカ・カヴァナ・アルセナル（総督邸の前のカフェレストラン）・タヴェルナ・アルカ（ザトン湾のレストラン）・ドゥンド・マロイェ（コヴァチカ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pr%C5%A1ut+Dubrovnik",
    "places": [
     "giardino",
     "arsenal",
     "arka",
     "dundo"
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
      "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
      "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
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
    "body": "ピーマンにひき肉を詰めた料理（トルコ料理のドルマと同じ）。ジャルディーノでは、牛のひき肉をトマトソースで煮て、ポテトのピュレを添える（37ユーロ）。",
    "facts": [
     {
      "label": "どこで",
      "text": "ジャルディーノ（ヴィラ・ドゥブロヴニクのレストラン）"
     },
     {
      "label": "豚肉",
      "text": "ジャルディーノの献立では牛のひき肉。ほかの店の肉は確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Punjena+paprika+Dubrovnik",
    "places": [
     "giardino"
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
      "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
      "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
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
    "maps": "https://www.google.com/maps/search/?api=1&query=Sarma+Dubrovnik",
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
    "body": "ダルマチアの、スイスチャード（フダンソウ）を詰めたパイ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Soparnik+Dubrovnik",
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
    "id": "paski-sir",
    "name": "パグ島のチーズ",
    "local": {
     "text": "Paški sir",
     "lang": "hr",
     "roman": "Paški sir"
    },
    "body": "パグ島の羊の乳のチーズ。ジャルディーノのシュポルキ・マカルリにも、パグ島のチーズが入る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Pa%C5%A1ki+sir+Dubrovnik",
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
      "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
      "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "rozata",
    "name": "ロザタ（ドゥブロヴニクのプリン）",
    "local": {
     "text": "Rožata",
     "lang": "hr",
     "roman": "Rožata"
    },
    "body": "カラメルをかけたプリン（フラン）。ドゥブロヴニクを代表するデザートとして知られる。",
    "facts": [
     {
      "label": "どこで",
      "text": "タヴェルナ・アルカ（ザトン湾のレストラン）・ロカンダ・ペスカリヤ（旧港の魚料理の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ro%C5%BEata+Dubrovnik",
    "places": [
     "arka",
     "lokanda"
    ],
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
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
    "maps": "https://www.google.com/maps/search/?api=1&query=Fritule+Dubrovnik",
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
    "maps": "https://www.google.com/maps/search/?api=1&query=Kro%C5%A1tule+Dubrovnik",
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
    "maps": "https://www.google.com/maps/search/?api=1&query=Pala%C4%8Dinke+Dubrovnik",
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
    "body": "クロアチアの赤ワインの品種。ドゥブロヴニクのまわりでは、ペリェシャツ半島とコナヴレのワインがおいしい。しばしばコーラより安い。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドゥンド・マロイェ（コヴァチカ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Plavac+Mali+Dubrovnik",
    "places": [
     "dundo"
    ],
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
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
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
    "facts": [
     {
      "label": "どこで",
      "text": "ドゥンド・マロイェ（コヴァチカ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Malvazija+Dubrovnik",
    "places": [
     "dundo"
    ],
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
    "maps": "https://www.google.com/maps/search/?api=1&query=Pro%C5%A1ek+Dubrovnik",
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
    "body": "果物から作る強い蒸留酒。ぶどうのロザ（ロザにハーブを入れたトラヴァリツァ）・すもものシュリヴォヴィツァ・くるみのオラホヴィツァなど。クロアチアでいちばん人気の酒。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドゥンド・マロイェ（コヴァチカ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Rakija+Dubrovnik",
    "places": [
     "dundo"
    ],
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
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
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
    "body": "ザグレブで造るビール。名前は3月（ozujak）から。ドゥブロヴニクのあたりには、ビール工場がない。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドゥンド・マロイェ（コヴァチカ通りのレストラン）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=O%C5%BEujsko+Dubrovnik",
    "places": [
     "dundo"
    ],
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
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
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
    "maps": "https://www.google.com/maps/search/?api=1&query=Bevanda+Dubrovnik",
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
   }
  ],
  "places": [
   {
    "id": "giardino",
    "name": "ジャルディーノ（ヴィラ・ドゥブロヴニクのレストラン）",
    "what": "旧市街の東のホテル、ヴィラ・ドゥブロヴニクの昼の店。献立に黒いリゾット35ユーロ・タコのサラダ30ユーロ・ブロデット46ユーロ・揚げ魚とイカとエビ39ユーロ・肉詰めピーマン37ユーロ・シュポルキ・マカルリ31ユーロ・ダルマチアの生ハムとチーズの盛り合わせ30ユーロ（2024年8月の献立）。高めの値段。ヴィラ・ドゥブロヴニクの公式サイトは、ホテルの再開を2027年3月26日と知らせている。12月19〜26日に店が開いているかは確かめられていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Giardino+Dubrovnik",
    "src": [
     {
      "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
      "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "Villa Dubrovnik の公式サイト",
      "url": "https://www.villa-dubrovnik.hr/",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Villa Dubrovnik」",
      "url": "https://www.openstreetmap.org/node/3904052210",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Giardino",
    "went": false
   },
   {
    "id": "eden",
    "name": "エデン（旧市街の外の魚と肉の店）",
    "what": "ドゥブロヴニクのカルディナラ・ステピンツァ通り54の店。毎日12時から22時。2025年の献立に、黒いコウイカのリゾット24ユーロ・ダルマチアのブロデット34.50ユーロ・海の幸のブザラ風43.50ユーロ・タコのサラダ21.50ユーロ・イカのグリル31.50ユーロ・パシュティツァダ35ユーロ。冬の営業時間は、確かめられる頁が見つからなかった。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Eden+Dubrovnik",
    "src": [
     {
      "name": "Restaurant Eden の献立（2025年の英語版 PDF）",
      "url": "https://cdn.website.dish.co/media/fb/5f/9192810/Menu-EN.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「EDEN Kitchen & Bar」",
      "url": "https://www.openstreetmap.org/node/4833153077",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Eden",
    "km": 3.7,
    "went": false
   },
   {
    "id": "arka",
    "name": "タヴェルナ・アルカ（ザトン湾のレストラン）",
    "what": "旧市街の北、ザトン湾の店（住所はナ・ラトゥ3A）。毎日17時から23時。2026年の献立に、黒いコウイカのリゾット28ユーロ・ムール貝のブザラ18ユーロ・タコのサラダ18ユーロ・魚のブロデット38ユーロ・イカのグリル30ユーロ・ダルマチアの生ハムとチーズの盛り合わせ20ユーロ・ロザタ6ユーロ。公式サイトの営業時間は、月曜から日曜まで17時から23時（2026年12月7日に見た）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Tavern+Arka+Dubrovnik",
    "src": [
     {
      "name": "Tavern Arka の献立（公式サイトの頁。2026年の表示）",
      "url": "https://www.tavern-arka.restaurant/menus",
      "seen": "2026-12-07"
     },
     {
      "name": "Tavern Arka の公式サイト（営業時間）",
      "url": "https://www.tavern-arka.restaurant/",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Na ratu」",
      "url": "https://www.openstreetmap.org/way/288954806",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Tavern Arka",
    "km": 7.5,
    "went": false
   },
   {
    "id": "lokanda",
    "name": "ロカンダ・ペスカリヤ（旧港の魚料理の店）",
    "what": "旧港のそば（ナ・ポンティ）の魚料理の店。金属の鉢で料理を出す。2026年4月の献立に、ドゥブロヴニクの黒いコウイカのリゾット・ムール貝のブザラ・ダルマチア風のブロデット・タコのサラダ・ロザタが載る。公式サイトは「今季の営業は終わった。2027年春に再開する」と知らせている（2026年12月7日に見た）。12月19〜26日は閉まっている。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Lokanda+Peskarija+Dubrovnik",
    "src": [
     {
      "name": "Lokanda Peskarija の献立（2026年4月版の PDF）",
      "url": "https://www.lokandapeskarija.com/_files/ugd/47b4f8_4b63144739f44157a5cfcd6e35bc00f8.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "Lokanda Peskarija の公式サイト",
      "url": "https://www.lokandapeskarija.com/",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Lokanda Peskarija」",
      "url": "https://www.openstreetmap.org/way/171261361",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Lokanda Peskarija",
    "went": false
   },
   {
    "id": "arsenal",
    "name": "グラツカ・カヴァナ・アルセナル（総督邸の前のカフェレストラン）",
    "what": "総督邸の前、プレド・ドヴォロム1のカフェレストラン。2026年秋冬の献立（第103版）に、黒いリゾット21.30ユーロ・ダルマチアの生ハム17.80ユーロ・イカ20.30ユーロ（いまの値段）。公式サイトの営業時間は、毎日8時から23時（2026年12月7日に見た）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Gradska+Kavana+Arsenal+Dubrovnik",
    "src": [
     {
      "name": "Gradska Kavana Arsenal の献立（2026年秋冬・第103版の PDF）",
      "url": "https://www.nautikarestaurants.com/menu/arsenal/english.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "Nautika Restaurants の公式サイト（Gradska Kavana Arsenal の頁。営業時間）",
      "url": "https://www.nautikarestaurants.com/gradska-kavana-arsenal/",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Grad Dubrovnik」",
      "url": "https://www.openstreetmap.org/way/620727220",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Gradska Kavana Arsenal",
    "went": false
   },
   {
    "id": "dundo",
    "name": "ドゥンド・マロイェ（コヴァチカ通りのレストラン）",
    "what": "旧市街のコヴァチカ通りのレストラン。公式の献立（値段は2026年9月10日の基準）に、黒いリゾット24.90ユーロ・ストンのムール貝のブザラ19.10ユーロ・ドゥブロヴニク風パシュティツァダ31.90ユーロ・ドゥブロヴニクのシュポルキ・マカルリ24.90ユーロ・アドリア海のイカのグリル28.90ユーロ・ダルマチアの生ハムとチーズの盛り合わせ15.90ユーロ。ビールはオジュイスコの生（0.3リットル）7.50ユーロ・地元のラキヤ（0.03リットル）4.50ユーロ。ワインは、ミリャスのマルヴァジヤ・ミリノヴィチのプラヴァツ・マリを料理にすすめている。冬の営業時間は、頁に出ていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Dundo+Maroje+Dubrovnik",
    "src": [
     {
      "name": "Dundo Maroje の献立（公式の献立の頁。値段は2026年9月10日の基準）",
      "url": "https://in-dubrovnik.com/dundomaroje/menu/",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Dundo Maroje」",
      "url": "https://www.openstreetmap.org/node/4217128512",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Dundo Maroje",
    "went": false
   },
   {
    "id": "dalmatino",
    "name": "ダルマチノ（プリイェコ通りのレストラン）",
    "what": "旧市街のプリイェコ通り15のレストラン。公式サイトの営業時間は、毎日8時から23時（2026年12月7日に見た）。2026年5月の献立に、タコのサラダ18.90ユーロ・黒いリゾット24.80ユーロ・ダルマチアのイカのグリル23.80ユーロ。魚は、焼く・ポパラ風・ブロデット風から選べて、100gごとに8.80ユーロ（450gから）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Dalmatino+Dubrovnik",
    "src": [
     {
      "name": "Dalmatino の献立（2026年5月1日に作られた PDF）",
      "url": "https://dalmatino-dubrovnik.com/wp-content/uploads/2026/05/dalmatino_tabla_2026-04.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "Dalmatino の公式サイト（営業時間）",
      "url": "https://dalmatino-dubrovnik.com/",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Dalmatino」",
      "url": "https://www.openstreetmap.org/node/11061556039",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Dalmatino",
    "went": false
   },
   {
    "id": "dubravka",
    "name": "ドゥブラフカ1836（ピレ門の外のカフェレストラン）",
    "what": "ピレ門の外、ブルサリェのカフェレストラン。2026年秋の献立（第56版）に、タコのサラダ16.20ユーロ・イカのグリル19.80ユーロ（いまの値段）。公式サイトの頁は「2025年のシーズンは閉店。2026年にまたお迎えする」と書かれたままで（2026年12月7日に見た）、12月19〜26日に開いているかは確かめられていない。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Dubravka+1836+Dubrovnik",
    "src": [
     {
      "name": "Dubravka 1836 の献立（2026年秋・第56版の PDF）",
      "url": "https://www.nautikarestaurants.com/menu/dubravka/english.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "Nautika Restaurants の公式サイト（Dubravka 1836 の頁。営業時間）",
      "url": "https://www.nautikarestaurants.com/dubravka-restaurant-cafe/",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Dubravka 1836 Restaurant & Cafe」",
      "url": "https://www.openstreetmap.org/node/1871515447",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Dubravka 1836",
    "went": false
   }
  ],
  "map": {
   "mid": "1-U9dkEu-9Vq7qSe71WHJbQnNuxXZ0s4",
   "title": "ドゥブロヴニク｜食べたいもの",
   "ll": "42.6643,18.0879",
   "z": 12,
   "pins": 8
  }
 },
 "buy": {
  "items": [
   {
    "id": "rakija",
    "name": "ラキヤの瓶",
    "local": {
     "text": "Rakija",
     "lang": "hr",
     "roman": "Rakija"
    },
    "body": "果物から作る強い蒸留酒。自家製のものも多い。ロザ（ぶどう）・シュリヴォヴィツァ（すもも）・オラホヴィツァ（くるみ）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Rakija+Dubrovnik",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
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
    "id": "vino",
    "name": "地元のワイン",
    "local": {
     "text": "Vino",
     "lang": "hr",
     "roman": "Vino"
    },
    "body": "ペリェシャツ半島とコナヴレのおいしいワイン。1リットル1.5ユーロほどの安いものもあるが、免許のない売り手から買うと質が低いことがある。",
    "facts": [
     {
      "label": "どこで",
      "text": "グリゴラ・デリカテセ（食べ物とワインのお土産の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Vino+Dubrovnik",
    "places": [
     "gligora"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "olive",
    "name": "オリーブ油",
    "local": {
     "text": "Maslinovo ulje",
     "lang": "hr",
     "roman": "Maslinovo ulje"
    },
    "body": "クロアチアのオリーブ油。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Maslinovo+ulje+Dubrovnik",
    "src": [
     {
      "name": "Wikipedia「Croatian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Croatian_cuisine",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "kras",
    "name": "クラシュのチョコレート",
    "local": {
     "text": "Kraš",
     "lang": "hr",
     "roman": "Kras"
    },
    "body": "店で売っているクラシュのチョコレートが、おいしいと書かれている。",
    "facts": [
     {
      "label": "どこで",
      "text": "ボンボニエール・クラシュ（グルージュのチョコレート店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kra%C5%A1+Dubrovnik",
    "places": [
     "kras"
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "kravata",
    "name": "ネクタイ（クラヴァタ）",
    "local": {
     "text": "Kravata",
     "lang": "hr",
     "roman": "Kravata"
    },
    "body": "ネクタイはクロアチアで生まれたと言う売り手が多い。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kravata+Dubrovnik",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "linen",
    "name": "手編みのテーブルクロスと布",
    "local": {
     "text": "Stolnjak",
     "lang": "hr",
     "roman": "Stolnjak"
    },
    "body": "地元の職人が作る手編みのテーブルクロス・リネン・ナプキンが、よく買われている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Stolnjak+Dubrovnik",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "konavle",
    "name": "コナヴレの刺繍",
    "local": {
     "text": "Konavoski vez",
     "lang": "hr",
     "roman": "Konavoski vez"
    },
    "body": "ドゥブロヴニクの南のコナヴレ地方の刺繍。観光局のお土産屋の一覧に、旧市街のプリイェコ通りの店が載っている。",
    "facts": [
     {
      "label": "どこで",
      "text": "バチャン（プリイェコ通りのコナヴレ刺繍の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Konavoski+vez+Dubrovnik",
    "places": [
     "bacan"
    ],
    "src": [
     {
      "name": "ドゥブロヴニク観光局のお土産屋の一覧（2026年の頁）",
      "url": "https://experiencedubrovnik.com/lang/en/get/suveniri/1384/odjeli.html",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "cream",
    "name": "フランシスコ会薬局のハンドクリーム",
    "local": {
     "text": "Ljekarna Male braće",
     "lang": "hr",
     "roman": "Ljekarna Male brace"
    },
    "body": "フランシスコ会修道院の薬局が、昔の処方でハンドクリームなどを作っている。この薬局は、世界でも古い薬局の1つ。修道院はプラツァ通り30番にあり、博物館と回廊と古い薬局は、冬は9時から14時。11月1日から4月1日は日曜（12月は20日）が休みで、12月25日も休み。大人8ユーロ・学生4ユーロ（公式）。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Ljekarna+Male+bra%C4%87e+Dubrovnik",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "フランシスコ会修道院（Male braće）の博物館の開館時間と値段（公式サイト）",
      "url": "https://malabraca.com/radno-vrijeme-muzeja/",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "coral",
    "name": "アドリア海の珊瑚・真珠の飾り",
    "local": {
     "text": "Koraljni nakit",
     "lang": "hr",
     "roman": "Koraljni nakit"
    },
    "body": "アドリア海の珊瑚・真珠・宝石の手作りの飾り。本物の証明書がつく店がある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Koraljni+nakit+Dubrovnik",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "doll",
    "name": "民族衣装の小さな人形",
    "local": {
     "text": "Lutka u narodnoj nošnji",
     "lang": "hr",
     "roman": "Lutka u narodnoj nosnji"
    },
    "body": "地元の民族衣装を着せた小さな人形も、名物の1つ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Lutka+u+narodnoj+no%C5%A1nji+Dubrovnik",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "gligora",
    "name": "グリゴラ・デリカテセ（食べ物とワインのお土産の店）",
    "what": "ニコレ・テスレ通り10の店。観光局の一覧に、食べ物のお土産とワインと載る（2026年）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Gligora+delikatese+Dubrovnik",
    "src": [
     {
      "name": "ドゥブロヴニク観光局のお土産屋の一覧（2026年の頁）",
      "url": "https://experiencedubrovnik.com/lang/en/get/suveniri/1384/odjeli.html",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Ulica Nikole Tesle」",
      "url": "https://www.openstreetmap.org/way/36931048",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Gligora delikatese"
   },
   {
    "id": "kras",
    "name": "ボンボニエール・クラシュ（グルージュのチョコレート店）",
    "what": "グルージュ港のそばのお店。観光局の一覧に、クロアチアのチョコレート・ボンボン・リキュール・ビスケットと載る（2026年）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Bonbonni%C3%A8re+Kra%C5%A1+Dubrovnik",
    "src": [
     {
      "name": "ドゥブロヴニク観光局のお土産屋の一覧（2026年の頁）",
      "url": "https://experiencedubrovnik.com/lang/en/get/suveniri/1384/odjeli.html",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Obala Stjepana Radića」",
      "url": "https://www.openstreetmap.org/way/37135702",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Bonbonnière Kraš",
    "km": 2.7
   },
   {
    "id": "bacan",
    "name": "バチャン（プリイェコ通りのコナヴレ刺繍の店）",
    "what": "プリイェコ通り6の店。観光局の一覧に、コナヴレの刺繍と載る（2026年）。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Ba%C4%8Dan+Dubrovnik",
    "src": [
     {
      "name": "ドゥブロヴニク観光局のお土産屋の一覧（2026年の頁）",
      "url": "https://experiencedubrovnik.com/lang/en/get/suveniri/1384/odjeli.html",
      "seen": "2026-12-07"
     },
     {
      "name": "OpenStreetMap「Prijeko」",
      "url": "https://www.openstreetmap.org/way/37384489",
      "seen": "2026-12-07"
     }
    ],
    "roman": "Bačan"
   }
  ],
  "map": {
   "mid": "1nKbw57C6bMANm0apFzBq-wHnGJb4sZ4",
   "title": "ドゥブロヴニク｜買いたいもの",
   "ll": "42.6498,18.0977",
   "z": 13,
   "pins": 3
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
    "value": "5〜10月",
    "lead": "平年の最高気温が21〜28℃",
    "to": "#guide-season"
   },
   {
    "id": "safety",
    "icon": "key",
    "label": "治安",
    "value": "比較的安全",
    "lead": "夏は観光地のスリに注意",
    "to": "#guide-safety"
   },
   {
    "id": "budget",
    "icon": "wallet",
    "label": "乗り物の目安",
    "value": "1回1.73ユーロ",
    "lead": "市バスは1時間有効で1.73ユーロ",
    "to": "#budget"
   },
   {
    "id": "transit",
    "icon": "bus",
    "label": "移動",
    "value": "旧市街は歩行者専用",
    "lead": "市バスはピレ門まで",
    "to": "#guide-transit"
   }
  ],
  "guides": [
   {
    "id": "airport",
    "icon": "plane",
    "title": "空港から市内へ",
    "lead": "空港バスは片道10ユーロ",
    "parts": [
     {
      "h": "",
      "text": "空港バス（クロアチア航空の連絡バス）がある。片道10ユーロ・往復15ユーロ（2025年6月）。"
     },
     {
      "h": "",
      "text": "市内から空港へのバスは、国際線の出発の2時間前に、中央バスターミナルを出る。旧市街の上のペトラ・クレシミラ通り4番（ロープウェイの下の乗り場）からも乗れる。"
     },
     {
      "h": "",
      "text": "市バスで空港へ行くのは、本数が少なく乗り換えも要るので難しい。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "transit",
    "icon": "bus",
    "title": "市内の乗り物",
    "lead": "旧市街は車が入れない",
    "parts": [
     {
      "h": "",
      "text": "旧市街は車が入れない歩行者専用の街。"
     },
     {
      "h": "",
      "text": "市バスは、1時間有効（乗り放題）の切符が1.73ユーロ、バスの中で買う1回券は別の値段（2025年9月）。24時間券は5.31ユーロで、売店で買う。"
     },
     {
      "h": "",
      "text": "ドゥブロヴニク・パスは市バスの乗り放題がつく。城壁を歩くには、切符かパスが要る。"
     },
     {
      "h": "",
      "text": "冬（12月19〜26日）の足: スルジ山のロープウェイは、公式の時刻表で12月は運休（1〜3月も運休。11月は9時から17時）。公式サイトは、年に一度の整備で休み、3月22日に再開すると知らせている。"
     },
     {
      "h": "",
      "text": "冬（12月19〜26日）の足: ロクルム島の船は、2026年11月9日からの時刻表で、旧港発が10時から15時の毎正時、島発の最後が16時。悪天候では出ない。12月の時刻表は公式サイトに出ていない。船と入島料こみで30ユーロ。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Dubrovnik Cable Car の時刻表と値段（公式サイトの頁。値段は2026年9月10日の基準）",
      "url": "https://www.dubrovnikcablecar.com/timetable-and-prices",
      "seen": "2026-12-07"
     },
     {
      "name": "Dubrovnik Cable Car（ロープウェイの公式サイト。2026年の頁）",
      "url": "https://www.dubrovnikcablecar.com",
      "seen": "2026-12-07"
     },
     {
      "name": "Lokrum の船の時刻表（2026年11月9日から。公式サイトの PDF）",
      "url": "https://www.lokrum.hr/storage/useful-links/11-2026%20Lokrum%20-%20Plovidbeni%20red_1.pdf",
      "seen": "2026-12-07"
     },
     {
      "name": "Lokrum 保護区の公式サイト",
      "url": "https://www.lokrum.hr",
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
      "text": "観光客向けの場所にある Euronet の ATM は、カードによって余計な手数料を取ることがある。OTP 銀行の ATM は、現地通貨で払えば手数料がかからない。"
     }
    ],
    "src": [
     {
      "name": "欧州中央銀行（ユーロの参照レート。2026年12月3日）",
      "url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "sim",
    "icon": "sim",
    "title": "ネットと SIM",
    "lead": "4Gはどの会社でもつながる",
    "parts": [
     {
      "h": "",
      "text": "携帯の4Gは、クロアチアのどの会社でもつながり、海ぞいの道にも広がっている（2021年9月の記述）。"
     },
     {
      "h": "",
      "text": "Wi-Fiは、公共の場所に多い。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "id": "safety",
    "icon": "key",
    "title": "治安のコツ",
    "lead": "夏のスリと滑る石畳に注意",
    "parts": [
     {
      "h": "",
      "text": "ドゥブロヴニクやザグレブなどの人気の観光地では、日本人旅行者も、かばんやポケットから貴重品を抜き取られている。写真を撮っているあいだにリュックを開けられる被害もある。"
     },
     {
      "h": "",
      "text": "夜の旧市街の細い道は避け、街灯のある通りを歩く。石畳はすり減って、とても滑る。"
     },
     {
      "h": "",
      "text": "サッカーなどの試合の日は、酔った人の集まる場所を避ける。"
     },
     {
      "h": "水道水",
      "text": "水道水は石灰の多い硬水。山あいなど水道のない地域では、市販のミネラルウォーターがすすめられている。"
     }
    ],
    "src": [
     {
      "name": "外務省 海外安全ホームページ（クロアチア 安全対策基礎データ。2025年11月27日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_188.html",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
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
   "lead": "歩きやすいのは5〜10月",
   "parts": [
    {
     "h": "歩きやすい季節",
     "text": "平年の最高気温が21〜28℃になるのは5〜10月。12月は最高13℃・最低8℃（1971〜2000年の平年値）。"
    },
    {
     "h": "祝日",
     "text": "12月25日（金）のクリスマスと26日（土）の聖ステファノの日は国の祝日。日曜と祝日は、空港やバスターミナルの店とガソリンスタンドのほかは、店・パン屋・市場を開けない決まりで、ごく観光の強い地域に例外があることもある。食べ物や買い物は24日までにすませておくと安心。城壁は12月25日だけ休み。ドゥブロヴニク博物館は、12月24日は9時から12時、25日は休み。待降節の催し「Advent u Gradu」は、2026年11月28日から2027年1月3日と観光局の暦に載っている。同じ暦に、バレエ『くるみ割り人形』が12月19日から23日の19時（マリン・ドゥルジッチ劇場）、塩だらの料理の催し「Dani bakalara」が12月18日から24日と載っている。夏（7月10日から8月25日）はドゥブロヴニク夏祭りの季節で、ロヴリイェナツ要塞の『ハムレット』の上演が象徴になっている。"
    },
    {
     "h": "時差",
     "text": "クロアチアは中央ヨーロッパ時間（UTC+1）で、日本より8時間遅い。3月の最終日曜から10月の最終日曜までは夏時間（UTC+2）で7時間遅い。"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Dubrovnik」（気候の表は1971〜2000年の平年値）",
     "url": "https://en.wikipedia.org/wiki/Dubrovnik",
     "seen": "2026-12-07"
    },
    {
     "name": "クロアチア外務省「Croatian and U.S. holidays」（2026年12月の祝日）",
     "url": "https://mvep.gov.hr/embassy-114969/croatian-and-u-s-holidays/180285",
     "seen": "2026-12-07"
    },
    {
     "name": "ADAC「Kroatien: Geschäfte an Sonntagen und Feiertagen geschlossen」（2026年8月5日）",
     "url": "https://www.adac.de/news/kroatien-geschaefte-feiertage/",
     "seen": "2026-12-07"
    },
    {
     "name": "City walls Dubrovnik 公式サイトのよくある質問",
     "url": "https://citywallsdubrovnik.hr/faq/?lang=en",
     "seen": "2026-12-07"
    },
    {
     "name": "Dubrovnik Museums（ドゥブロヴニク博物館）の開館時間（公式サイト）",
     "url": "https://www.dumus.hr/en/opening-hours/",
     "seen": "2026-12-07"
    },
    {
     "name": "ドゥブロヴニク市観光局の催しの暦（2026年12月）",
     "url": "https://kalendar.dubrovnik.hr/dubrovnik-winter-festival-2/?lang=en",
     "seen": "2026-12-07"
    },
    {
     "name": "Wikipedia「Dubrovnik Summer Festival」",
     "url": "https://en.wikipedia.org/wiki/Dubrovnik_Summer_Festival",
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
     "label": "市バス（1時間有効）",
     "local": "1.73ユーロ",
     "yen": "300円",
     "src": [
      {
       "name": "Wikivoyage「Dubrovnik」",
       "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "市バスの24時間券",
     "local": "5.31ユーロ",
     "yen": "920円",
     "src": [
      {
       "name": "Wikivoyage「Dubrovnik」",
       "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "空港バス（片道）",
     "local": "10ユーロ",
     "yen": "1,740円",
     "src": [
      {
       "name": "Wikivoyage「Dubrovnik」",
       "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "城壁（大人・夏）",
     "local": "40ユーロ",
     "yen": "6,940円",
     "src": [
      {
       "name": "Wikivoyage「Dubrovnik」",
       "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "スルジ山のロープウェイ（往復）",
     "local": "30ユーロ",
     "yen": "5,210円",
     "src": [
      {
       "name": "Dubrovnik Cable Car の時刻表と値段（公式サイトの頁。値段は2026年9月10日の基準）",
       "url": "https://www.dubrovnikcablecar.com/timetable-and-prices",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "ロクルム島（船と入島料）",
     "local": "30ユーロ",
     "yen": "5,210円",
     "src": [
      {
       "name": "Lokrum 保護区の公式サイト",
       "url": "https://www.lokrum.hr",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "総督邸（大人）",
     "local": "15ユーロ",
     "yen": "2,600円",
     "src": [
      {
       "name": "Dubrovnik Museums の入場券（公式サイト。値段は2026年9月10日の基準）",
       "url": "https://www.dumus.hr/hr/ulaznice/",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "ドゥンド・マロイェの黒いリゾット",
     "local": "24.90ユーロ",
     "yen": "4,320円",
     "src": [
      {
       "name": "Dundo Maroje の献立（公式の献立の頁。値段は2026年9月10日の基準）",
       "url": "https://in-dubrovnik.com/dundomaroje/menu/",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "ダルマチノの黒いリゾット",
     "local": "24.80ユーロ",
     "yen": "4,310円",
     "src": [
      {
       "name": "Dalmatino の献立（2026年5月1日に作られた PDF）",
       "url": "https://dalmatino-dubrovnik.com/wp-content/uploads/2026/05/dalmatino_tabla_2026-04.pdf",
       "seen": "2026-12-07"
      }
     ]
    },
    {
     "label": "ジャルディーノの黒いリゾット",
     "local": "35ユーロ",
     "yen": "6,080円",
     "src": [
      {
       "name": "Villa Dubrovnik「Giardino」の昼の献立（2024年8月に置かれた PDF）",
       "url": "https://www.villa-dubrovnik.hr/wp-content/uploads/2024/08/Giardino_KB_EN_02.pdf",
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
    "why": "シェンゲン領域では、いつも持ち歩く。ボスニアやモンテネグロへの日帰りでも要る。",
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
    "why": "観光地の Euronet の ATM は避ける。",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "icon": "shoes",
    "label": "歩きやすい靴",
    "why": "旧市街の石畳はすり減って滑り、城壁には急な階段が多い。",
    "src": [
     {
      "name": "Wikivoyage「Dubrovnik」",
      "url": "https://en.wikivoyage.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "icon": "jacket",
    "label": "冬の上着",
    "why": "12月の平年の最低気温は8℃ほど。10月から4月はアドリア海から冷たい風（ボラ）が吹く。",
    "src": [
     {
      "name": "Wikipedia「Dubrovnik」（気候の表は1971〜2000年の平年値）",
      "url": "https://en.wikipedia.org/wiki/Dubrovnik",
      "seen": "2026-12-07"
     },
     {
      "name": "Wikipedia（日本語）「ドゥブロヴニク」",
      "url": "https://ja.wikipedia.org/wiki/%E3%83%89%E3%82%A5%E3%83%96%E3%83%AD%E3%83%B4%E3%83%8B%E3%82%AF",
      "seen": "2026-12-07"
     }
    ]
   },
   {
    "icon": "bottle",
    "label": "水のボトル",
    "why": "水道水は石灰の多い硬水。山あいではミネラルウォーターがすすめられている。",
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
     "hi": 12.3,
     "lo": 6.6,
     "mm": 98.3
    },
    {
     "hi": 12.6,
     "lo": 6.8,
     "mm": 97.9
    },
    {
     "hi": 14.4,
     "lo": 8.4,
     "mm": 93.1
    },
    {
     "hi": 16.9,
     "lo": 11.0,
     "mm": 91.4
    },
    {
     "hi": 21.5,
     "lo": 15.3,
     "mm": 70.1
    },
    {
     "hi": 25.3,
     "lo": 18.9,
     "mm": 44.0
    },
    {
     "hi": 28.2,
     "lo": 21.4,
     "mm": 28.3
    },
    {
     "hi": 28.5,
     "lo": 21.6,
     "mm": 72.5
    },
    {
     "hi": 25.1,
     "lo": 18.4,
     "mm": 86.1
    },
    {
     "hi": 21.1,
     "lo": 14.9,
     "mm": 120.1
    },
    {
     "hi": 16.6,
     "lo": 10.7,
     "mm": 142.3
    },
    {
     "hi": 13.4,
     "lo": 7.8,
     "mm": 119.8
    }
   ],
   "note": "平均最高と平均最低。ドゥブロヴニク（1971〜2000年の平年値）",
   "src": [
    {
     "name": "Wikipedia「Dubrovnik」（気候の表は1971〜2000年の平年値）",
     "url": "https://en.wikipedia.org/wiki/Dubrovnik",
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
    "note": "大使館はザグレブにあり、ドゥブロヴニクにはない。開館は平日の8時半から17時（昼休みあり）で、閉館のあいだは緊急の電話に回る。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Veleposlanstvo+Japana+Zagreb+Dubrovnik",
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
 "published": "2026-12-04",
 "updated": "2026-12-24",
 "hash": "1d1414a802e20929"
}
/* END GUIDE */;
