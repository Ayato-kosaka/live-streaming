/**
 * トビリシのガイドブック（`/travel/georgia/tbilisi`）の中身。**自動生成。手で直さない。**
 *
 * 元は `python/data/guide/georgia/tbilisi/guidebook.json`（骨組みと事実）・`compose.json`（組み立て）・`streams/YYYY/MM/*.facts.json`。
 * 直すならそちらを直して、`python3 python/guidebook_bake.py georgia/tbilisi` で焼き直す。
 * 一言の字と場面の秒は facts から写している（組み立てには、どの項目の一言かしか無い）。
 */
import type { Guidebook } from "./types";

export const TBILISI: Guidebook = /* BEGIN GUIDE */
{
 "country": "georgia",
 "city": "tbilisi",
 "name": "トビリシ",
 "kicker": "ジョージア",
 "local": {
  "text": "თბილისი",
  "lang": "ka",
  "roman": "Tbilisi"
 },
 "lead": "「コーカサスの真珠」と称えられた街",
 "cover": {
  "src": "/guide/georgia/tbilisi/photos/tbilisi-img-8846-1920-45b31b9c-960.webp",
  "small": "/guide/georgia/tbilisi/photos/tbilisi-img-8846-1920-45b31b9c-500.webp",
  "w": 960,
  "h": 539,
  "alt": "丘の上に残るナリカラ要塞の城壁と旧市街",
  "kind": "photo",
  "credit": {
   "by": "Alexxx1979",
   "lic": "CC BY-SA 4.0",
   "page": "https://commons.wikimedia.org/wiki/File:Tbilisi_IMG_8846_1920.jpg"
  }
 },
 "title": "トビリシ観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜ジョージア",
 "description": "ジョージアの首都トビリシの観光ガイド。見どころマップと、やりたいこと8つ（ロープウェイでナリカラ要塞へ、硫黄温泉、旧市街、ムタツミンダ、ムツヘタへ日帰り）、ヒンカリとハチャプリ。",
 "rate": {
  "unit": "ラリ",
  "yen": 62.32,
  "date": "2026-12-10"
 },
 "about": {
  "cards": [
   {
    "id": "name",
    "icon": "hotspring",
    "q": "なぜ「暖かい場所」？",
    "a": "「トビリシ」は「暖かい場所」の意味。硫黄の温泉が多いことが名前のもとになった。",
    "src": [
     {
      "name": "Wikipedia「Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "falcon",
    "icon": "bird",
    "q": "ハヤブサが都を決めた？",
    "a": "5世紀、王のハヤブサが落ちた所に温泉がわき、そこに新しい都を築いたと伝わる。",
    "src": [
     {
      "name": "Wikipedia「Abanotubani」",
      "url": "https://en.wikipedia.org/wiki/Abanotubani",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "mother",
    "icon": "statue",
    "q": "カルトリの母が持つものは？",
    "a": "左手にワインの鉢（仲間を迎える）、右手に剣（敵を迎える）を持つ。",
    "src": [
     {
      "name": "Wikipedia「Mother of Georgia」",
      "url": "https://en.wikipedia.org/wiki/Mother_of_Georgia",
      "seen": "2026-12-11"
     }
    ]
   }
  ],
  "areas": [
   {
    "id": "old",
    "name": "旧市街",
    "color": "#ffd98a",
    "lead": "クラ川の西、ナリカラ要塞のふもとに、教会・温泉・橋・人形劇場が集まる",
    "see": [
     "narikala",
     "baths",
     "peace",
     "sioni",
     "anchiskhati",
     "metekhi",
     "clock",
     "kartlis",
     "botanical",
     "rike",
     "sameba"
    ],
    "plan": [
     2,
     3,
     2
    ],
    "src": [
     {
      "name": "eurasia.travel「旧市街（トビリシ）」",
      "url": "https://eurasia.travel/ja/georgia/tbilisi/old-town/",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Holy Trinity Cathedral of Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Holy_Trinity_Cathedral_of_Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ნარიყალა」",
      "url": "https://www.openstreetmap.org/relation/9820020",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ჭრელი აბანო」",
      "url": "https://www.openstreetmap.org/way/503326365",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მშვიდობის ხიდი」",
      "url": "https://www.openstreetmap.org/way/1207561125",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「სიონის ღვთისმშობლის მიძინების ტაძარი」",
      "url": "https://www.openstreetmap.org/way/77895547",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მეტეხის ეკლესია」",
      "url": "https://www.openstreetmap.org/way/1064270003",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「წმინდა სამების საკათედრო ტაძარი」",
      "url": "https://www.openstreetmap.org/way/585352693",
      "seen": "2026-12-11"
     }
    ],
    "body": "川の東の丘には、至聖三者大聖堂が建つ。",
    "local": {
     "text": "ძველი თბილისი",
     "lang": "ka",
     "roman": "Dzveli Tbilisi"
    }
   },
   {
    "id": "rustaveli",
    "name": "ルスタヴェリ通り周辺",
    "color": "#ffc4d2",
    "lead": "自由広場から続く大通りのまわりに、国立博物館・オペラ劇場・教会が並ぶ",
    "see": [
     "rustaveli",
     "freedom",
     "museum",
     "drybridge",
     "kashveti",
     "opera"
    ],
    "plan": [
     2,
     2,
     2
    ],
    "src": [
     {
      "name": "Wikipedia「Rustaveli Avenue」",
      "url": "https://en.wikipedia.org/wiki/Rustaveli_Avenue",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「შოთა რუსთაველის გამზირი」",
      "url": "https://www.openstreetmap.org/way/523254379",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「თავისუფლების მოედანი」",
      "url": "https://www.openstreetmap.org/way/1485695671",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「საქართველოს ეროვნული მუზეუმის ადმინისტრაცია」",
      "url": "https://www.openstreetmap.org/node/13261802201",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「თბილისის ოპერისა და ბალეტის თეატრი」",
      "url": "https://www.openstreetmap.org/way/59151604",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მშრალი ხიდი」",
      "url": "https://www.openstreetmap.org/way/1150481713",
      "seen": "2026-12-11"
     }
    ],
    "body": "ドライブリッジの蚤の市もすぐそば。",
    "local": {
     "text": "შოთა რუსთაველის გამზირი",
     "lang": "ka",
     "roman": "Shota Rustavelis gamziri"
    }
   },
   {
    "id": "mtatsminda",
    "name": "ムタツミンダ",
    "color": "#d9ccf5",
    "lead": "街を見下ろす山の上に、遊園地の公園とテレビ塔",
    "see": [
     "mtatsminda",
     "pantheon",
     "tvtower"
    ],
    "plan": [
     1,
     2,
     1
    ],
    "src": [
     {
      "name": "Wikipedia「Mtatsminda Park」",
      "url": "https://en.wikipedia.org/wiki/Mtatsminda_Park",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Mtatsminda Pantheon」",
      "url": "https://en.wikipedia.org/wiki/Mtatsminda_Pantheon",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Tbilisi TV Broadcasting Tower」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi_TV_Broadcasting_Tower",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მთაწმინდის პარკი」",
      "url": "https://www.openstreetmap.org/relation/13443464",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ფუნიკულიორის კომპლექსი」",
      "url": "https://www.openstreetmap.org/way/25699467",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მთაწმინდის პანთეონი」",
      "url": "https://www.openstreetmap.org/relation/9841336",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「თბილისის ტელეანძა」",
      "url": "https://www.openstreetmap.org/way/437940450",
      "seen": "2026-12-11"
     }
    ],
    "body": "斜面に霊園がある。",
    "local": {
     "text": "მთაწმინდა",
     "lang": "ka",
     "roman": "Mtatsminda"
    }
   },
   {
    "id": "chugureti",
    "name": "チュグレティ",
    "color": "#bfe3d0",
    "lead": "バーとカフェが集まるファブリカの中庭と、野菜とチーズの大きな市場がある",
    "see": [
     "dezerter",
     "fabrika"
    ],
    "plan": [
     2,
     1,
     2
    ],
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「Fabrika」",
      "url": "https://www.openstreetmap.org/way/548795814",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「დეზერტირების ბაზრობა」",
      "url": "https://www.openstreetmap.org/way/236526369",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ყადე」",
      "url": "https://www.openstreetmap.org/node/14407337608",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ნინიას ბაღი」",
      "url": "https://www.openstreetmap.org/node/9549814382",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ონორე」",
      "url": "https://www.openstreetmap.org/node/10079034718",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მაფშალია」",
      "url": "https://www.openstreetmap.org/node/9645753697",
      "seen": "2026-12-11"
     }
    ],
    "body": "ヒンカリや家庭料理の店も多い。",
    "local": {
     "text": "ჭუღურეთი",
     "lang": "ka",
     "roman": "Chughureti"
    }
   },
   {
    "id": "turtle",
    "name": "タートルレイク周辺",
    "color": "#bcd9f2",
    "lead": "街の西の丘の上に、湖とヴァケ公園がある",
    "see": [
     "turtle",
     "vake"
    ],
    "plan": [
     1,
     1,
     1
    ],
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Vake Park」",
      "url": "https://en.wikipedia.org/wiki/Vake_Park",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「კუს ტბა」",
      "url": "https://www.openstreetmap.org/way/28043570",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ვაკის პარკი」",
      "url": "https://www.openstreetmap.org/relation/17233994",
      "seen": "2026-12-11"
     }
    ],
    "body": "週末の行楽地。",
    "local": {
     "text": "კუს ტბა",
     "lang": "ka",
     "roman": "Kus tba"
    }
   }
  ]
 },
 "todo": [
  {
   "id": "cable",
   "title": "ロープウェイでナリカラ要塞へ上りたい！",
   "lead": "リケ公園から、ゴンドラで丘の上へ",
   "what": "リケ公園の乗り場から、ロープウェイでナリカラ要塞の丘へ上る。要塞の城壁の上から、街を360度見わたせる。丘の下に植物園、反対側に硫黄温泉があり、上り下りで両方に寄れる。",
   "how": "平和橋でクラ川をわたって、リケ公園へ。2012年から、公園と要塞のあいだをゴンドラが結んでいる。1台に8人まで乗れる。急な坂を歩いて上ることもできる。ロープウェイのほうが楽とされる。",
   "time": "",
   "money": "",
   "tip": "要塞の下の庭に、1996〜97年に建て直した聖ニコライ教会がある。",
   "route": "丘の上にカルトリの母の像が立つ。要塞から植物園へ、谷を下りる道もある。",
   "see": [
    "narikala",
    "rike",
    "kartlis",
    "botanical"
   ],
   "src": [
    {
     "name": "Wikipedia「Tbilisi」",
     "url": "https://en.wikipedia.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    },
    {
     "name": "eurasia.travel「旧市街（トビリシ）」",
     "url": "https://eurasia.travel/ja/georgia/tbilisi/old-town/",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Narikala」",
     "url": "https://en.wikipedia.org/wiki/Narikala",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Bridge of Peace (Tbilisi)」",
     "url": "https://en.wikipedia.org/wiki/Peace_Bridge_(Tbilisi)",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Tbilisi」",
     "url": "https://en.wikivoyage.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Mother of Georgia」",
     "url": "https://en.wikipedia.org/wiki/Mother_of_Georgia",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Tbilisi Botanical Garden」",
     "url": "https://en.wikipedia.org/wiki/Tbilisi_Botanical_Garden",
     "seen": "2026-12-11"
    }
   ],
   "went": {
    "date": "2026-06-16",
    "scene": {
     "v": "B-q2T09qPig",
     "t": 4650,
     "date": "2026-06-16"
    },
    "story": [
     "ロープウェイ乗り場は、45人ぐらい並んでいて、ディズニーランド並みの混みようでした。払ったのは350円。150円ぐらいと思っていたのに、謎のカードも買わされました。極度の高所恐怖症なのでゴンドラは結構怖かったのですが、上からは赤い屋根の街が真下に見えました。"
    ],
    "more": {
     "href": "/travel/georgia/tbilisi/ropeway",
     "title": "トビリシのロープウェイの料金と乗り方【2026年6月】"
    }
   }
  },
  {
   "id": "baths",
   "title": "硫黄温泉に入りたい！",
   "lead": "名前の由来になった湯が、いまも湧く",
   "what": "温泉街アバノトゥバニの硫黄の湯に入る。「トビリシ」は「暖かい場所」の意味で、硫黄の温泉が多いことが名前のもとになった。13世紀の終わりには、65の浴場があったと記録されている。詩人のプーシキンも、この湯が気に入っていた。",
   "how": "アバノトゥバニは、ナリカラ要塞のふもと、クラ川の東岸にある。",
   "time": "",
   "money": "",
   "tip": "沐浴の中心は、硫黄をたっぷりふくんだ天然の蒸気。",
   "route": "温泉のあとは、そのまま旧市街の教会めぐりへ歩ける。",
   "see": [
    "baths"
   ],
   "src": [
    {
     "name": "Wikipedia「Abanotubani」",
     "url": "https://en.wikipedia.org/wiki/Abanotubani",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Tbilisi」",
     "url": "https://en.wikipedia.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    },
    {
     "name": "eurasia.travel「旧市街（トビリシ）」",
     "url": "https://eurasia.travel/ja/georgia/tbilisi/old-town/",
     "seen": "2026-12-11"
    }
   ]
  },
  {
   "id": "oldtown",
   "title": "旧市街を歩きたい！",
   "lead": "橋と教会と人形劇場がひしめく路地",
   "what": "平和橋をわたって旧市街へ入り、教会・橋・人形劇場をたどる。今日でも、メテヒ教会・アンチスハティ大聖堂・硫黄温泉・シオニ大聖堂などを訪ねられる。トビリシの最初の土台は、この地区にさかのぼる。",
   "how": "平和橋の上から、メテヒ教会・ヴァフタング・ゴルガサリ王の像・ナリカラ要塞が見える。",
   "time": "",
   "money": "",
   "tip": "旧市街は1970〜80年代に建て直された。コテ・アフハジ通りのまわりの店は、観光客向けで値が高いと書かれている。",
   "route": "シオニ大聖堂に、ジョージアにキリスト教をもたらした聖ニノの十字架が安置されている。川の東の丘に、至聖三者大聖堂（サメバ）が建つ。",
   "see": [
    "peace",
    "sioni",
    "anchiskhati",
    "metekhi",
    "clock",
    "sameba"
   ],
   "src": [
    {
     "name": "Wikipedia「Bridge of Peace (Tbilisi)」",
     "url": "https://en.wikipedia.org/wiki/Peace_Bridge_(Tbilisi)",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Tbilisi」",
     "url": "https://en.wikivoyage.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    },
    {
     "name": "eurasia.travel「旧市街（トビリシ）」",
     "url": "https://eurasia.travel/ja/georgia/tbilisi/old-town/",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Tbilisi」",
     "url": "https://en.wikipedia.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Holy Trinity Cathedral of Tbilisi」",
     "url": "https://en.wikipedia.org/wiki/Holy_Trinity_Cathedral_of_Tbilisi",
     "seen": "2026-12-11"
    }
   ],
   "went": {
    "date": "2026-03-28",
    "scene": {
     "v": "anL82TSPG4c",
     "t": 10800,
     "date": "2026-06-28"
    },
    "story": [
     "旧市街は、建物がかなり古く、店はお土産屋とジョージア料理屋が多めでした。テラス街は高めで、キャッチも多いです。夜は客引きがいなくなって、雰囲気だけが残るので、夜に行くのが好きです。寿司のような店より、ジョージア料理のほうがおいしいと思います。"
    ]
   }
  },
  {
   "id": "mtatsminda",
   "title": "ムタツミンダでケーブルカーに乗りたい！",
   "lead": "標高770mの公園で、観覧車と街の景色",
   "what": "ケーブルカーでムタツミンダ山の公園へ上る。公園は標高770m、トビリシでいちばん高い所にある。観覧車・ジェットコースター・回転ブランコなどが並ぶ。",
   "how": "ケーブルカーは1905年に作られた。チョンカゼ通りから公園まで、長さは501m、傾きは28〜33度。",
   "time": "上り下りの高さは約300m。",
   "money": "",
   "tip": "",
   "route": "山の斜面に、作家や学者が眠る霊園と、マモダヴィティ教会がある。丘の上に、1972年に建った高さ274.5mのテレビ塔が立つ。",
   "see": [
    "mtatsminda",
    "pantheon",
    "tvtower"
   ],
   "src": [
    {
     "name": "Wikipedia「Mtatsminda Park」",
     "url": "https://en.wikipedia.org/wiki/Mtatsminda_Park",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Tbilisi」",
     "url": "https://en.wikipedia.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Mtatsminda Pantheon」",
     "url": "https://en.wikipedia.org/wiki/Mtatsminda_Pantheon",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Tbilisi TV Broadcasting Tower」",
     "url": "https://en.wikipedia.org/wiki/Tbilisi_TV_Broadcasting_Tower",
     "seen": "2026-12-11"
    }
   ],
   "went": {
    "date": "2026-09-06",
    "scene": {
     "v": "q30MlzefQ8c",
     "t": 6120,
     "date": "2026-09-06"
    },
    "story": [
     "展望デッキを見つけて、深夜3時の花火はここから見ると決めました。ところが、遊園地で道草を食いすぎて、時間がなくなって焦りました。"
    ],
    "more": {
     "href": "/travel/georgia/tbilisi/hill",
     "title": "山頂の遊園地まで歩いて登ってきた【2026年9月】"
    }
   }
  },
  {
   "id": "rustaveli",
   "title": "ルスタヴェリ通りを歩きたい！",
   "lead": "自由広場から、オペラ劇場と蚤の市まで",
   "what": "自由広場から、ルスタヴェリ通りを歩く。約1.5km続く、トビリシのいちばんの大通り。国会・オペラ劇場・劇場・博物館などがまわりに集まる。自由広場には、2006年に竜を退治する聖ゲオルギオスの記念碑が建った。",
   "how": "通りの途中に、ムーア風のオペラ・バレエ劇場と、11世紀の教会を手本にしたカシュヴェティ教会が建つ。",
   "time": "",
   "money": "",
   "tip": "ドライブリッジの蚤の市は、毎週土曜と書かれているが、近ごろは日没まで毎日ひらいているらしい。値切るのがふつう。",
   "route": "国立博物館の本館の4階に、ソ連の占領をあつかう展示がある。",
   "see": [
    "rustaveli",
    "freedom",
    "museum",
    "kashveti",
    "opera",
    "drybridge"
   ],
   "src": [
    {
     "name": "Wikipedia「Rustaveli Avenue」",
     "url": "https://en.wikipedia.org/wiki/Rustaveli_Avenue",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Freedom Square, Tbilisi」",
     "url": "https://en.wikipedia.org/wiki/Freedom_Square,_Tbilisi",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Tbilisi Opera and Ballet Theatre」",
     "url": "https://en.wikipedia.org/wiki/Tbilisi_Opera_and_Ballet_Theatre",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Tbilisi」",
     "url": "https://en.wikivoyage.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    }
   ]
  },
  {
   "id": "food",
   "title": "ヒンカリとハチャプリを食べ歩きたい！",
   "lead": "ねじった包みと、チーズのパン",
   "what": "ジョージアの定番、ヒンカリ（肉汁の包み）とハチャプリ（チーズのパン）を食べ比べる。ハチャプリは、レストランでも屋台でも人気の定番。トビリシには、ヒンカリの店と家庭料理の店がたくさんある。",
   "how": "安く手早くすませたいときは、街に並ぶ屋台の軽食で。チュグレティ地区には、ヒンカリ・ハルチョ・クブダリ・ムツヴァディの店が集まる。",
   "time": "",
   "money": "",
   "tip": "ヒンカリは手でつかみ、最初のひと口で汁をすする。上のねじった所は食べずに皿に残す。食べた数を数えるため。",
   "route": "市場では、野菜・果物・チーズ・チュルチヘラが並ぶ。",
   "see": [
    "dezerter"
   ],
   "src": [
    {
     "name": "Wikipedia「Khinkali」",
     "url": "https://en.wikipedia.org/wiki/Khinkali",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Khachapuri」",
     "url": "https://en.wikipedia.org/wiki/Khachapuri",
     "seen": "2026-12-11"
    },
    {
     "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
     "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Tbilisi」",
     "url": "https://en.wikivoyage.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    }
   ],
   "eat": [
    "khinkali",
    "imeruli",
    "adjaruli",
    "lobio",
    "kharcho",
    "kubdari"
   ],
   "went": {
    "date": "2025-07-26",
    "scene": {
     "v": "F7iiCj2EXXg",
     "t": 9480,
     "date": "2026-08-29"
    },
    "story": [
     "ハチャプリは、店によって800円、1,100円もしました。別の店のメニューでも700円ぐらいで、高いと思いました。8月29日に食べた焼きたてのチーズのハチャプリは、顔ぐらいの大きさがありました。"
    ],
    "say": "僕の顔ぐらいでかい。でかいよね。"
   }
  },
  {
   "id": "mtskheta",
   "title": "ムツヘタへ世界遺産を見に行きたい！",
   "lead": "トビリシの北約20kmの、昔の都",
   "what": "トビリシの北約20kmのムツヘタへ日帰りで行き、2つの教会を見る。5世紀までの約1000年、イベリア王国の中心だった。ムツヘタの歴史的建造物は、1994年に世界遺産になった。ジュヴァリ修道院は6世紀の建物で、ほとんど建てた当時のまま残る。",
   "how": "ムツヘタは、クラ川とアラグヴィ川が出会う所にある。",
   "time": "",
   "money": "",
   "tip": "",
   "route": "山の上のジュヴァリ修道院から、ムツヘタの町と、スヴェティツホヴェリ大聖堂が見下ろせる。",
   "see": [
    "jvari",
    "svetitskhoveli"
   ],
   "src": [
    {
     "name": "Wikipedia「Mtskheta」",
     "url": "https://en.wikipedia.org/wiki/Mtskheta",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Jvari Monastery」",
     "url": "https://en.wikipedia.org/wiki/Jvari_Monastery",
     "seen": "2026-12-11"
    }
   ]
  },
  {
   "id": "wine",
   "title": "シグナギでワインの産地を歩きたい！",
   "lead": "パステルの町と、クヴェヴリのワイン",
   "what": "東のカヘティ地方の町シグナギへ行き、ジョージアのワインを味わう。カヘティは、ジョージアでいちばん知られたワインの産地。クヴェヴリ（土の甕）で造る昔ながらの方法は、2013年にユネスコの無形文化遺産に入った。白ワインのツィナンダリは、カヘティのテラヴィとクヴァレリで作られるルカツィテリとムツヴァネのブレンド。",
   "how": "シグナギは急な丘の上にあり、アラザニの谷が見わたせる。",
   "time": "",
   "money": "",
   "tip": "ジョージアは「ワインのゆりかご」と呼ばれる。",
   "route": "",
   "see": [
    "sighnaghi"
   ],
   "src": [
    {
     "name": "Wikipedia「Sighnaghi」",
     "url": "https://en.wikipedia.org/wiki/Sighnaghi",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikipedia「Georgian wine」",
     "url": "https://en.wikipedia.org/wiki/Georgian_wine",
     "seen": "2026-12-11"
    },
    {
     "name": "Wikivoyage「Tbilisi」",
     "url": "https://en.wikivoyage.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    }
   ],
   "eat": [
    "wine"
   ]
  }
 ],
 "see": {
  "items": [
   {
    "id": "narikala",
    "name": "ナリカラ要塞",
    "local": {
     "text": "ნარიყალა",
     "lang": "ka",
     "roman": "Narikala"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/tbilisi-img-8846-1920-45b31b9c-960.webp",
     "small": "/guide/georgia/tbilisi/photos/tbilisi-img-8846-1920-45b31b9c-500.webp",
     "w": 960,
     "h": 539,
     "alt": "丘の上に残るナリカラ要塞の城壁と旧市街",
     "kind": "photo",
     "credit": {
      "by": "Alexxx1979",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tbilisi_IMG_8846_1920.jpg"
     }
    },
    "body": "旧市街とクラ川を見下ろす丘の上の要塞。4世紀に砦が築かれ、いまの城壁の多くは16〜17世紀のもの。下の庭に、1996〜97年に建て直した聖ニコライ教会がある。",
    "facts": [
     {
      "label": "行き方",
      "text": "リケ公園から、2012年に開いたロープウェイで上れる。1台に8人まで乗れる"
     },
     {
      "label": "景色",
      "text": "城壁の上から、街を360度見わたせる"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Narikala+Fortress+Tbilisi",
    "todo": [
     "cable",
     "oldtown"
    ],
    "src": [
     {
      "name": "Wikipedia「Narikala」",
      "url": "https://en.wikipedia.org/wiki/Narikala",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "eurasia.travel「旧市街（トビリシ）」",
      "url": "https://eurasia.travel/ja/georgia/tbilisi/old-town/",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ნარიყალა」",
      "url": "https://www.openstreetmap.org/relation/9820020",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tbilisi_IMG_8846_1920.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.687729,
     "lon": 44.809111
    },
    "area": "old"
   },
   {
    "id": "baths",
    "name": "硫黄温泉（アバノトゥバニ）",
    "local": {
     "text": "აბანოთუბანი",
     "lang": "ka",
     "roman": "Abanotubani"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/2014-tbilisi-aznie-siarkowe-w-ab-e765c05c-960.webp",
     "small": "/guide/georgia/tbilisi/photos/2014-tbilisi-aznie-siarkowe-w-ab-e765c05c-500.webp",
     "w": 960,
     "h": 640,
     "alt": "硫黄温泉の丸い屋根が並ぶアバノトゥバニ",
     "kind": "photo",
     "credit": {
      "by": "Marcin Konsek",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:2014_Tbilisi,_%C5%81a%C5%BAnie_siarkowe_w_Abanotubani_(04).jpg"
     }
    },
    "body": "「トビリシ」の名は「暖かい場所」の意味で、硫黄の温泉が多いことに由来する。温泉街アバノトゥバニは、ナリカラ要塞のふもとに在る。",
    "facts": [
     {
      "label": "いわれ",
      "text": "王のハヤブサが落ちた所に温泉がわき、そこに新しい都を築いた、という伝説がある"
     },
     {
      "label": "ひとこと",
      "text": "詩人プーシキンも、この湯を気に入っていた"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Chreli+Abano+Tbilisi",
    "todo": [
     "baths"
    ],
    "src": [
     {
      "name": "Wikipedia「Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Abanotubani」",
      "url": "https://en.wikipedia.org/wiki/Abanotubani",
      "seen": "2026-12-11"
     },
     {
      "name": "eurasia.travel「旧市街（トビリシ）」",
      "url": "https://eurasia.travel/ja/georgia/tbilisi/old-town/",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ჭრელი აბანო」",
      "url": "https://www.openstreetmap.org/way/503326365",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:2014_Tbilisi,_%C5%81a%C5%BAnie_siarkowe_w_Abanotubani_(04).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.687454,
     "lon": 44.810772
    },
    "area": "old"
   },
   {
    "id": "peace",
    "name": "平和橋",
    "local": {
     "text": "მშვიდობის ხიდი",
     "lang": "ka",
     "roman": "Mshvidobis khidi"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/tbilisi-peace-bridge-and-rike-pa-52ad9ccd-960.webp",
     "small": "/guide/georgia/tbilisi/photos/tbilisi-peace-bridge-and-rike-pa-52ad9ccd-500.webp",
     "w": 960,
     "h": 640,
     "alt": "クラ川にかかる平和橋とリケ公園",
     "kind": "photo",
     "credit": {
      "by": "falco",
      "lic": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:Tbilisi_Peace_Bridge_and_Rike_Park.jpg"
     }
    },
    "body": "リケ公園と旧市街を結ぶ、弓なりの歩行者の橋。鉄とガラスでできていて、たくさんの LED で光る。長さ150mで、2010年5月6日に開いた。",
    "facts": [
     {
      "label": "景色",
      "text": "橋の上から、メテヒ教会・ヴァフタング・ゴルガサリ王の像・ナリカラ要塞が見える"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Bridge+of+Peace+Tbilisi",
    "todo": [
     "oldtown"
    ],
    "src": [
     {
      "name": "Wikipedia「Bridge of Peace (Tbilisi)」",
      "url": "https://en.wikipedia.org/wiki/Peace_Bridge_(Tbilisi)",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მშვიდობის ხიდი」",
      "url": "https://www.openstreetmap.org/way/1207561125",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tbilisi_Peace_Bridge_and_Rike_Park.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2026-06-28",
     "scene": {
      "v": "anL82TSPG4c",
      "t": 9520,
      "date": "2026-06-28"
     },
     "story": [
      "平和橋は、毎日の散歩ルートです。夜はオレンジのライトアップに、白い光がほんのり混じっていて、きれいでした。橋の中は涼しく風も吹いて、新大阪駅のガラス張りの天井に似ています。"
     ],
     "say": "こういうのって意外と遠くで見た方が綺麗やね"
    },
    "geo": {
     "lat": 41.692977,
     "lon": 44.808057
    },
    "area": "old"
   },
   {
    "id": "sioni",
    "name": "シオニ大聖堂",
    "local": {
     "text": "სიონის ღვთისმშობლის მიძინების ტაძარი",
     "lang": "ka",
     "roman": "Sionis ghvtismshoblis mizhinebis tadzari"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/tbilisi-sioni-cathedral-09-23-ce2d587e-960.webp",
     "small": "/guide/georgia/tbilisi/photos/tbilisi-sioni-cathedral-09-23-ce2d587e-500.webp",
     "w": 960,
     "h": 768,
     "alt": "旧市街に建つシオニ大聖堂",
     "kind": "photo",
     "credit": {
      "by": "This Photo was taken by Supanut Arunoprayote .",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tbilisi_Sioni_Cathedral_09.23.jpg"
     }
    },
    "body": "旧市街のシオニ通りに建つ大聖堂。6〜7世紀に建ち、何度も壊されては建て直された。いまの形は13世紀のものがもとで、17〜19世紀に手が入った。2004年に至聖三者大聖堂ができるまで、ジョージア正教会の総本山だった。",
    "facts": [
     {
      "label": "見もの",
      "text": "ジョージアにキリスト教をもたらした聖ニノの十字架が安置されている"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sioni+Cathedral+Tbilisi",
    "todo": [
     "oldtown"
    ],
    "src": [
     {
      "name": "Wikipedia「Sioni Cathedral」",
      "url": "https://en.wikipedia.org/wiki/Sioni_Cathedral",
      "seen": "2026-12-11"
     },
     {
      "name": "eurasia.travel「旧市街（トビリシ）」",
      "url": "https://eurasia.travel/ja/georgia/tbilisi/old-town/",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「სიონის ღვთისმშობლის მიძინების ტაძარი」",
      "url": "https://www.openstreetmap.org/way/77895547",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tbilisi_Sioni_Cathedral_09.23.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.691314,
     "lon": 44.807525
    },
    "area": "old"
   },
   {
    "id": "anchiskhati",
    "name": "アンチスハティ教会",
    "local": {
     "text": "ანჩისხატი",
     "lang": "ka",
     "roman": "Anchiskhati"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/tbilisi-86-anchiskhati-basilica-bd6ac6de-960.webp",
     "small": "/guide/georgia/tbilisi/photos/tbilisi-86-anchiskhati-basilica-bd6ac6de-500.webp",
     "w": 960,
     "h": 1359,
     "alt": "れんがの鐘楼が立つアンチスハティ教会",
     "kind": "photo",
     "credit": {
      "by": "Gerd Eichmann",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tbilisi-86-Anchiskhati_Basilica-2019-gje.jpg"
     }
    },
    "body": "トビリシに残る教会でいちばん古い。6世紀の建物で、1675年に、クラルジェティのアンチャ修道院から救世主のイコンが移されてから、この名になった。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Anchiskhati+Basilica+Tbilisi",
    "todo": [
     "oldtown"
    ],
    "src": [
     {
      "name": "Wikipedia「Anchiskhati Basilica」",
      "url": "https://en.wikipedia.org/wiki/Anchiskhati_Basilica",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ანჩისხატის ღვთისმშობლის ტაძრადმიყვანების ეკლესია」",
      "url": "https://www.openstreetmap.org/way/337365208",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tbilisi-86-Anchiskhati_Basilica-2019-gje.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.695502,
     "lon": 44.806873
    },
    "area": "old"
   },
   {
    "id": "metekhi",
    "name": "メテヒ教会",
    "local": {
     "text": "მეტეხის ეკლესია",
     "lang": "ka",
     "roman": "Metekhis ekleisa"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/tbilisi-the-metekhi-church-of-as-6e7f66ec-960.webp",
     "small": "/guide/georgia/tbilisi/photos/tbilisi-the-metekhi-church-of-as-6e7f66ec-500.webp",
     "w": 960,
     "h": 663,
     "alt": "崖の上に建つメテヒ教会",
     "kind": "photo",
     "credit": {
      "by": "Alexxx1979",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tbilisi_The_Metekhi_Church_of_Assumption_IMG_8842_1920.jpg"
     }
    },
    "body": "クラ川の左岸の崖の上に建つ教会。いまの建物は、1278〜1289年にデメトレ2世の時代に建てられた。旧市街から川ごしに見える。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Metekhi+Church+Tbilisi",
    "todo": [
     "oldtown"
    ],
    "src": [
     {
      "name": "Wikipedia「Metekhi Church」",
      "url": "https://en.wikipedia.org/wiki/Metekhi_Church",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მეტეხის ეკლესია」",
      "url": "https://www.openstreetmap.org/way/1064270003",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tbilisi_The_Metekhi_Church_of_Assumption_IMG_8842_1920.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2026-06-28",
     "scene": {
      "v": "anL82TSPG4c",
      "t": 13300,
      "date": "2026-06-28"
     },
     "story": [
      "坂を登れば着くと思って、坂を登って向かいました。教会の前からは、ロープウェイとマザー・オブ・ジョージアが見えます。中は撮影禁止で撮れませんでしたが、景色はよかったです。"
     ]
    },
    "geo": {
     "lat": 41.690152,
     "lon": 44.811248
    },
    "area": "old"
   },
   {
    "id": "clock",
    "name": "ガブリアゼ人形劇場の時計塔",
    "local": {
     "text": "რეზო გაბრიაძის მარიონეტების თეატრი",
     "lang": "ka",
     "roman": "Rezo Gabriadzis marionetebis teatri"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/rezo-gabriadze-marionette-theate-92026d1d-960.webp",
     "small": "/guide/georgia/tbilisi/photos/rezo-gabriadze-marionette-theate-92026d1d-500.webp",
     "w": 960,
     "h": 718,
     "alt": "人形劇場の傾いた時計塔",
     "kind": "photo",
     "credit": {
      "by": "Benreis",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Rezo_Gabriadze_Marionette_Theater_Clock_Tower_(3).jpg"
     }
    },
    "body": "旧市街のシャヴテリ通りにある、レゾ・ガブリアゼ（1936〜2021）の人形劇場。脚本家・演出家・画家・彫刻家でもあった人で、劇場の横に立つ時計塔が目印。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Rezo+Gabriadze+Marionette+Theatre+Tbilisi",
    "todo": [
     "oldtown"
    ],
    "src": [
     {
      "name": "Wikipedia「Rezo Gabriadze」",
      "url": "https://en.wikipedia.org/wiki/Rezo_Gabriadze",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「რეზო გაბრიაძის მარიონეტების თეატრი」",
      "url": "https://www.openstreetmap.org/node/1567308849",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Rezo_Gabriadze_Marionette_Theater_Clock_Tower_(3).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.695838,
     "lon": 44.80657
    },
    "area": "old"
   },
   {
    "id": "kartlis",
    "name": "カルトリの母の像",
    "local": {
     "text": "ქართვლის დედა",
     "lang": "ka",
     "roman": "Kartlis Deda"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/kartlis-deda-statue-tbilisi-aa7377c7-960.webp",
     "small": "/guide/georgia/tbilisi/photos/kartlis-deda-statue-tbilisi-aa7377c7-500.webp",
     "w": 800,
     "h": 541,
     "alt": "丘の上に立つカルトリの母の像",
     "kind": "photo",
     "credit": {
      "by": "Kober",
      "lic": "PD",
      "page": "https://commons.wikimedia.org/wiki/File:Kartlis_Deda_statue,_Tbilisi.jpg"
     }
    },
    "body": "ソロラキの丘の上に建つ、高さ20mのアルミの像。民族衣装の女の人が、左手にワインの鉢（仲間をむかえる）、右手に剣（敵をむかえる）を持つ。1958年、トビリシ1500年の年に建った。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kartlis+Deda+Tbilisi",
    "todo": [
     "cable"
    ],
    "src": [
     {
      "name": "Wikipedia「Mother of Georgia」",
      "url": "https://en.wikipedia.org/wiki/Mother_of_Georgia",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ქართვლის დედა」",
      "url": "https://www.openstreetmap.org/way/1063062536",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Kartlis_Deda_statue,_Tbilisi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2026-06-16",
     "scene": {
      "v": "B-q2T09qPig",
      "t": 5530,
      "date": "2026-06-16"
     },
     "story": [
      "自由の女神像のような、マザー・オブ・ジョージア。大きいのですが、見えるのは後ろ姿だけで、正面を見るにはドローン撮影が必要みたいです。像の奥の教会まで行ってみると、行き止まりでした。"
     ],
     "more": {
      "href": "/travel/georgia/tbilisi/ropeway",
      "title": "トビリシのロープウェイの料金と乗り方【2026年6月】"
     }
    },
    "geo": {
     "lat": 41.68812,
     "lon": 44.804603
    },
    "area": "old"
   },
   {
    "id": "botanical",
    "name": "国立植物園",
    "local": {
     "text": "ეროვნული ბოტანიკური ბაღი",
     "lang": "ka",
     "roman": "Erovnuli botanikuri bagi"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/botanic-garden-tbilisi-0bde72d9-960.webp",
     "small": "/guide/georgia/tbilisi/photos/botanic-garden-tbilisi-0bde72d9-500.webp",
     "w": 960,
     "h": 720,
     "alt": "谷あいに広がる国立植物園",
     "kind": "photo",
     "credit": {
      "by": "dare",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Botanic_Garden,_Tbilisi.jpg"
     }
    },
    "body": "ナリカラ要塞のふもとの谷に広がる、161haの植物園。4,500をこえる分類群の植物を集めている。正門はナリカラ要塞の麓にある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=National+Botanical+Garden+of+Georgia+Tbilisi",
    "todo": [
     "cable"
    ],
    "src": [
     {
      "name": "Wikipedia「Tbilisi Botanical Garden」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi_Botanical_Garden",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ეროვნული ბოტანიკური ბაღი」",
      "url": "https://www.openstreetmap.org/relation/19630635",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Botanic_Garden,_Tbilisi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2026-06-05",
     "scene": {
      "v": "tAzhhh0cZMg",
      "t": 7810,
      "date": "2026-06-05"
     },
     "story": [
      "入場は200円。200円なら満喫しようと思い、地図の番号を見て、滝（5番）と日本庭園（26番）を回ることにしました。日本庭園は、めっちゃ日本っぽかったです。"
     ],
     "more": {
      "href": "/travel/georgia/tbilisi/botanical",
      "title": "トビリシの植物園の入場料と回り方【2026年6月】"
     }
    },
    "geo": {
     "lat": 41.685066,
     "lon": 44.802658
    },
    "area": "old"
   },
   {
    "id": "rike",
    "name": "リケ公園",
    "local": {
     "text": "რიყის პარკი",
     "lang": "ka",
     "roman": "Rikis park"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/2014-tbilisi-park-rike-02-2c5ce169-960.webp",
     "small": "/guide/georgia/tbilisi/photos/2014-tbilisi-park-rike-02-2c5ce169-500.webp",
     "w": 960,
     "h": 640,
     "alt": "リケ公園の遊歩道",
     "kind": "photo",
     "credit": {
      "by": "Marcin Konsek",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:2014_Tbilisi,_Park_Rike_(02).jpg"
     }
    },
    "body": "クラ川の左岸の公園。平和橋で旧市街とつながり、2012年からここのロープウェイ乗り場とナリカラ要塞のあいだを、ゴンドラが結んでいる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Rike+Park+Tbilisi",
    "todo": [
     "cable"
    ],
    "src": [
     {
      "name": "Wikipedia「Bridge of Peace (Tbilisi)」",
      "url": "https://en.wikipedia.org/wiki/Peace_Bridge_(Tbilisi)",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「რიყის პარკი」",
      "url": "https://www.openstreetmap.org/relation/9868102",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:2014_Tbilisi,_Park_Rike_(02).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.693199,
     "lon": 44.809987
    },
    "area": "old"
   },
   {
    "id": "sameba",
    "name": "至聖三者大聖堂（サメバ）",
    "local": {
     "text": "წმინდა სამების საკათედრო ტაძარი",
     "lang": "ka",
     "roman": "Tsminda samebis sakatedro tadzari"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/sameba-cathedral-courtyard-sunse-6062268a-960.webp",
     "small": "/guide/georgia/tbilisi/photos/sameba-cathedral-courtyard-sunse-6062268a-500.webp",
     "w": 960,
     "h": 638,
     "alt": "夕暮れの至聖三者大聖堂の中庭",
     "kind": "photo",
     "credit": {
      "by": "Vyacheslav Argenberg",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Sameba_Cathedral,_Courtyard,_Sunset,_Dusk,_Tbilisi,_Georgia.jpg"
     }
    },
    "body": "ジョージア正教会の中心の大聖堂。1995〜2004年に建ち、十字架の先までの高さは86.1m。東方正教会の大聖堂で世界で3番目に高い。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Holy+Trinity+Cathedral+of+Tbilisi",
    "todo": [
     "oldtown"
    ],
    "src": [
     {
      "name": "Wikipedia「Holy Trinity Cathedral of Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Holy_Trinity_Cathedral_of_Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「წმინდა სამების საკათედრო ტაძარი」",
      "url": "https://www.openstreetmap.org/way/585352693",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Sameba_Cathedral,_Courtyard,_Sunset,_Dusk,_Tbilisi,_Georgia.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.697547,
     "lon": 44.816522
    },
    "area": "old"
   },
   {
    "id": "rustaveli",
    "name": "ルスタヴェリ通り",
    "local": {
     "text": "შოთა რუსთაველის გამზირი",
     "lang": "ka",
     "roman": "Shota Rustavelis gamziri"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/rustaveli-avenue-tbilisi-2970701-70871dd2-960.webp",
     "small": "/guide/georgia/tbilisi/photos/rustaveli-avenue-tbilisi-2970701-70871dd2-500.webp",
     "w": 960,
     "h": 640,
     "alt": "並木のつづくルスタヴェリ通り",
     "kind": "photo",
     "credit": {
      "by": "shankar s. from Poona (pune), India, India",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Rustaveli_Avenue,_Tbilisi_(29707019601).jpg"
     }
    },
    "body": "自由広場から約1.5km続く、トビリシのいちばんの大通り。国会議事堂・オペラ劇場・ルスタヴェリ劇場・国立博物館などが並ぶ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Shota+Rustaveli+Avenue+Tbilisi",
    "todo": [
     "rustaveli"
    ],
    "src": [
     {
      "name": "Wikipedia「Rustaveli Avenue」",
      "url": "https://en.wikipedia.org/wiki/Rustaveli_Avenue",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「შოთა რუსთაველის გამზირი」",
      "url": "https://www.openstreetmap.org/way/523254379",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Rustaveli_Avenue,_Tbilisi_(29707019601).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.695203,
     "lon": 44.800361
    },
    "area": "rustaveli"
   },
   {
    "id": "freedom",
    "name": "自由広場",
    "local": {
     "text": "თავისუფლების მოედანი",
     "lang": "ka",
     "roman": "Tavisuplebis moedani"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/freedom-square-tbilisi-georgia-aa6915fa-960.webp",
     "small": "/guide/georgia/tbilisi/photos/freedom-square-tbilisi-georgia-aa6915fa-500.webp",
     "w": 960,
     "h": 720,
     "alt": "自由広場の聖ゲオルギオスの記念碑",
     "kind": "photo",
     "credit": {
      "by": "LeontinaVarlamonva",
      "lic": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:Freedom_Square,_Tbilisi,_Georgia.jpg"
     }
    },
    "body": "ルスタヴェリ通りの東の端の広場。ソ連の時代にはレーニン像が立ち、1991年8月に倒された。2006年11月23日に、竜を退治する聖ゲオルギオスの自由記念碑が建った。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Freedom+Square+Tbilisi",
    "todo": [
     "rustaveli"
    ],
    "src": [
     {
      "name": "Wikipedia「Freedom Square, Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Freedom_Square,_Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「თავისუფლების მოედანი」",
      "url": "https://www.openstreetmap.org/way/1485695671",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Freedom_Square,_Tbilisi,_Georgia.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.693652,
     "lon": 44.80115
    },
    "area": "rustaveli"
   },
   {
    "id": "museum",
    "name": "ジョージア国立博物館",
    "local": {
     "text": "საქართველოს ეროვნული მუზეუმი",
     "lang": "ka",
     "roman": "Sakartvelos erovnuli muzeumi"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/museum-of-the-soviet-occupation-a725f9e0-960.webp",
     "small": "/guide/georgia/tbilisi/photos/museum-of-the-soviet-occupation-a725f9e0-500.webp",
     "w": 960,
     "h": 720,
     "alt": "ルスタヴェリ通りの国立博物館の建物",
     "kind": "photo",
     "credit": {
      "by": "Jeremy Teigen from USA",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Museum_of_the_Soviet_Occupation_in_Tbilisi.jpg"
     }
    },
    "body": "トビリシの十数の博物館などをたばねる組織の名前で、ルスタヴェリ通りの本館が代表の見学先。同じ建物の4階に、ソ連の占領をあつかう展示がある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Georgian+National+Museum+Tbilisi",
    "todo": [
     "rustaveli"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian National Museum」",
      "url": "https://en.wikipedia.org/wiki/Georgian_National_Museum",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「საქართველოს ეროვნული მუზეუმის ადმინისტრაცია」",
      "url": "https://www.openstreetmap.org/node/13261802201",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Museum_of_the_Soviet_Occupation_in_Tbilisi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.696607,
     "lon": 44.800298
    },
    "area": "rustaveli"
   },
   {
    "id": "drybridge",
    "name": "ドライブリッジの蚤の市",
    "local": {
     "text": "მშრალი ხიდი",
     "lang": "ka",
     "roman": "Mshrali khidi"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/2025-03-30-dry-bridge-market-tbi-c68aadab-960.webp",
     "small": "/guide/georgia/tbilisi/photos/2025-03-30-dry-bridge-market-tbi-c68aadab-500.webp",
     "w": 960,
     "h": 640,
     "alt": "古道具が並ぶドライブリッジの蚤の市",
     "kind": "photo",
     "credit": {
      "by": "Alexkom000",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:2025-03-30_Dry_Bridge_Market,_Tbilisi_5.jpg"
     }
    },
    "body": "クラ川ぞいの「乾いた橋」とそのまわりにひらく蚤の市。宝石・古道具・古い剣・楽器・電化製品が並び、値切るのがふつう。旅行者に人気で、値段は高めと書かれている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dry+Bridge+Market+Tbilisi",
    "todo": [
     "rustaveli"
    ],
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მშრალი ხიდი」",
      "url": "https://www.openstreetmap.org/way/1150481713",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:2025-03-30_Dry_Bridge_Market,_Tbilisi_5.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-07-30",
     "scene": {
      "v": "woTaKTXvVSk",
      "t": 1270,
      "date": "2025-07-30"
     },
     "story": [
      "絵の蚤の市で、ザクロの絵を見て感動しました。観光地では、ChatGPTで描いたような絵が高く売られているのをよく見ますが、ここの絵はちゃんと描いてあって、心に刺さります。どの絵も欲しいのに、飾る家がありません。パリのモンマルトルの丘より感動しました。"
     ]
    },
    "geo": {
     "lat": 41.700505,
     "lon": 44.802592
    },
    "area": "rustaveli"
   },
   {
    "id": "kashveti",
    "name": "カシュヴェティ教会",
    "local": {
     "text": "ქაშვეთის წმინდა გიორგის სახელობის ტაძარი",
     "lang": "ka",
     "roman": "Kashvetis tsminda giorgis sakhelobis tadzari"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/kashveti1-2-5059f98e-960.webp",
     "small": "/guide/georgia/tbilisi/photos/kashveti1-2-5059f98e-500.webp",
     "w": 741,
     "h": 616,
     "alt": "ルスタヴェリ通りに建つカシュヴェティ教会",
     "kind": "photo",
     "credit": {
      "by": "Kashveti1.jpg : Paata Vardanashvili derivative work: Rabanus Flavus ( talk )",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Kashveti1-2.jpg"
     }
    },
    "body": "ルスタヴェリ通り9番の教会。11世紀のサムタヴィシ教会を手本に、1904〜1910年に建てた。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Kashveti+Church+Tbilisi",
    "todo": [
     "rustaveli"
    ],
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ქაშვეთის წმინდა გიორგის სახელობის ტაძარი」",
      "url": "https://www.openstreetmap.org/way/65299828",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Kashveti1-2.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.697989,
     "lon": 44.799315
    },
    "area": "rustaveli"
   },
   {
    "id": "opera",
    "name": "オペラ・バレエ劇場",
    "local": {
     "text": "თბილისის ოპერისა და ბალეტის თეატრი",
     "lang": "ka",
     "roman": "Tbilisis operisa da baletis teatri"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/national-opera-house-tbilisi-geo-1ffb4b75-960.webp",
     "small": "/guide/georgia/tbilisi/photos/national-opera-house-tbilisi-geo-1ffb4b75-500.webp",
     "w": 960,
     "h": 654,
     "alt": "ムーア風のオペラ・バレエ劇場の外観",
     "kind": "photo",
     "credit": {
      "by": "Francisco Anzola",
      "lic": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:National_Opera_House._Tbilisi,_Georgia.jpg"
     }
    },
    "body": "1851年に始まった、ジョージアのおもなオペラ劇場。1896年から、ムーア風の建物をつかっている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tbilisi+Opera+and+Ballet+Theatre",
    "todo": [
     "rustaveli"
    ],
    "src": [
     {
      "name": "Wikipedia「Tbilisi Opera and Ballet Theatre」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi_Opera_and_Ballet_Theatre",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「თბილისის ოპერისა და ბალეტის თეატრი」",
      "url": "https://www.openstreetmap.org/way/59151604",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:National_Opera_House._Tbilisi,_Georgia.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.701107,
     "lon": 44.796309
    },
    "area": "rustaveli"
   },
   {
    "id": "mtatsminda",
    "name": "ムタツミンダ公園",
    "local": {
     "text": "მთაწმინდის პარკი",
     "lang": "ka",
     "roman": "Mtatsmindis parki"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/mtatsminda-park-january-2013-11-f54dc57d-960.webp",
     "small": "/guide/georgia/tbilisi/photos/mtatsminda-park-january-2013-11-f54dc57d-500.webp",
     "w": 960,
     "h": 640,
     "alt": "ムタツミンダ公園から見下ろす街",
     "kind": "photo",
     "credit": {
      "by": "Jonathan Cardy",
      "lic": "CC BY-SA 3.0",
      "page": "https://commons.wikimedia.org/wiki/File:Mtatsminda_park_January_2013_11.jpg"
     }
    },
    "body": "ムタツミンダ山の上の公園。標高770mの、トビリシでいちばん高い所にあり、観覧車・ジェットコースター・回転ブランコなどがある。町から、1905年に作られたケーブルカーで上れる。",
    "facts": [
     {
      "label": "行き方",
      "text": "ケーブルカーは、チョンカゼ通りと公園を結ぶ。上り下りの高さは約300m"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=Mtatsminda+Park+Tbilisi",
    "todo": [
     "mtatsminda"
    ],
    "src": [
     {
      "name": "Wikipedia「Mtatsminda Park」",
      "url": "https://en.wikipedia.org/wiki/Mtatsminda_Park",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მთაწმინდის პარკი」",
      "url": "https://www.openstreetmap.org/relation/13443464",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Mtatsminda_park_January_2013_11.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2026-09-06",
     "scene": {
      "v": "q30MlzefQ8c",
      "t": 6300,
      "date": "2026-09-06"
     },
     "story": [
      "山頂までは、急坂を歩いて登ることにしました。頭が痛くなって、休憩しながらでした。上の遊園地には、バケツから水が落ちるプールとペンギンがありました。"
     ],
     "more": {
      "href": "/travel/georgia/tbilisi/hill",
      "title": "山頂の遊園地まで歩いて登ってきた【2026年9月】"
     }
    },
    "geo": {
     "lat": 41.69304,
     "lon": 44.779477
    },
    "line": "中心から2.5km",
    "area": "mtatsminda"
   },
   {
    "id": "pantheon",
    "name": "ムタツミンダ霊園",
    "local": {
     "text": "მთაწმინდის პანთეონი",
     "lang": "ka",
     "roman": "Mtatsmindis panteoni"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/tbilisi-church-of-saint-david-ma-b2064b1c-960.webp",
     "small": "/guide/georgia/tbilisi/photos/tbilisi-church-of-saint-david-ma-b2064b1c-500.webp",
     "w": 960,
     "h": 669,
     "alt": "斜面に建つマモダヴィティ教会",
     "kind": "photo",
     "credit": {
      "by": "Alexxx1979",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Tbilisi_Church_of_Saint_David_Mamadaviti_IMG_8859_1920.jpg"
     }
    },
    "body": "ムタツミンダ山の斜面の、マモダヴィティ教会のまわりにある墓地。作家・芸術家・学者・国民的な英雄が眠り、1929年に正式にできた。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Mtatsminda+Pantheon+Tbilisi",
    "todo": [
     "mtatsminda"
    ],
    "src": [
     {
      "name": "Wikipedia「Mtatsminda Pantheon」",
      "url": "https://en.wikipedia.org/wiki/Mtatsminda_Pantheon",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「მთაწმინდის პანთეონი」",
      "url": "https://www.openstreetmap.org/relation/9841336",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Tbilisi_Church_of_Saint_David_Mamadaviti_IMG_8859_1920.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.695887,
     "lon": 44.789002
    },
    "area": "mtatsminda"
   },
   {
    "id": "tvtower",
    "name": "トビリシ・テレビ塔",
    "local": {
     "text": "თბილისის ტელეანძა",
     "lang": "ka",
     "roman": "Tbilisis teleandza"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/teleandza-tbilisi-e1ce137e-960.webp",
     "small": "/guide/georgia/tbilisi/photos/teleandza-tbilisi-e1ce137e-500.webp",
     "w": 960,
     "h": 2133,
     "alt": "山の上に立つトビリシ・テレビ塔",
     "kind": "photo",
     "credit": {
      "by": "Ninuc10",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Teleandza.Tbilisi.jpg"
     }
    },
    "body": "1972年に建った、高さ274.5mの電波塔。標高719.2mの山の上に立つ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Tbilisi+TV+Broadcasting+Tower",
    "todo": [
     "mtatsminda"
    ],
    "src": [
     {
      "name": "Wikipedia「Tbilisi TV Broadcasting Tower」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi_TV_Broadcasting_Tower",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「თბილისის ტელეანძა」",
      "url": "https://www.openstreetmap.org/way/437940450",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Teleandza.Tbilisi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-07-20",
     "scene": {
      "v": "q30MlzefQ8c",
      "t": 6330,
      "date": "2026-09-06"
     },
     "story": [
      "テレビ塔は、配信ではジョージアで一番の観光名所として、東京タワーだと紹介しました。遊園地の中に立っていて、下から見たのは、9月6日が初めてでした。"
     ]
    },
    "geo": {
     "lat": 41.695812,
     "lon": 44.785003
    },
    "area": "mtatsminda"
   },
   {
    "id": "dezerter",
    "name": "デゼルテリ市場",
    "local": {
     "text": "დეზერტირების ბაზრობა",
     "lang": "ka",
     "roman": "Dezertirebis bazroba"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/various-flavors-of-tklapi-from-d-2d760d36-960.webp",
     "small": "/guide/georgia/tbilisi/photos/various-flavors-of-tklapi-from-d-2d760d36-500.webp",
     "w": 960,
     "h": 723,
     "alt": "市場で売られるトクラピの束",
     "kind": "photo",
     "credit": {
      "by": "Xuthoria",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Various_flavors_of_Tklapi_from_Dezerter_Bazaar_(Tbilisi,_Georgia).jpg"
     }
    },
    "body": "駅前広場とディナモ・アリーナのあいだにある、トビリシのおもな野菜・果物の市場。チーズとチュルチヘラも並ぶ。旅行者にも地元の人にも知られている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Dezerter+Bazaar+Tbilisi",
    "todo": [
     "food"
    ],
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「დეზერტირების ბაზრობა」",
      "url": "https://www.openstreetmap.org/way/236526369",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Various_flavors_of_Tklapi_from_Dezerter_Bazaar_(Tbilisi,_Georgia).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.721198,
     "lon": 44.794198
    },
    "line": "中心から3.9km",
    "area": "chugureti"
   },
   {
    "id": "fabrika",
    "name": "ファブリカ",
    "local": {
     "text": "Fabrika",
     "lang": "ka",
     "roman": "Fabrika"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/courtyard-view-of-fabrika-tbilis-6f0f5dac-960.webp",
     "small": "/guide/georgia/tbilisi/photos/courtyard-view-of-fabrika-tbilis-6f0f5dac-500.webp",
     "w": 960,
     "h": 720,
     "alt": "カフェが並ぶファブリカの中庭",
     "kind": "photo",
     "credit": {
      "by": "Tabeabenlakehal",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Courtyard_view_of_Fabrika_Tbilisi.jpg"
     }
    },
    "body": "エグナテ・ニノシヴィリ通り8番の、バーとカフェが集まる大きな中庭。夜は地元の人と旅行者でにぎわうと書かれている。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Fabrika+Tbilisi",
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「Fabrika」",
      "url": "https://www.openstreetmap.org/way/548795814",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Courtyard_view_of_Fabrika_Tbilisi.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.709559,
     "lon": 44.802776
    },
    "area": "chugureti"
   },
   {
    "id": "turtle",
    "name": "タートルレイク",
    "local": {
     "text": "კუს ტბა",
     "lang": "ka",
     "roman": "Kus tba"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/turtle-lake-in-tbilisi-georgia-e24cd755-960.webp",
     "small": "/guide/georgia/tbilisi/photos/turtle-lake-in-tbilisi-georgia-e24cd755-500.webp",
     "w": 960,
     "h": 1275,
     "alt": "丘の上のタートルレイク",
     "kind": "photo",
     "credit": {
      "by": "FingerWiki",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Turtle_Lake_in_Tbilisi,_Georgia.jpg"
     }
    },
    "body": "トビリシの丘の上の湖。週末の行楽地で、足こぎボートや水遊びができる。湖のまわりに軽食の店やレストランがあり、湖と街、遠くの山が見える。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Turtle+Lake+Tbilisi",
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「კუს ტბა」",
      "url": "https://www.openstreetmap.org/way/28043570",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Turtle_Lake_in_Tbilisi,_Georgia.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.700391,
     "lon": 44.754455
    },
    "line": "中心から4.8km",
    "area": "turtle"
   },
   {
    "id": "vake",
    "name": "ヴァケ公園",
    "local": {
     "text": "ვაკის პარკი",
     "lang": "ka",
     "roman": "Vakis parki"
    },
    "rank": 3,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/vake-park-in-tbilisi-2022-croppe-e2d1e086-960.webp",
     "small": "/guide/georgia/tbilisi/photos/vake-park-in-tbilisi-2022-croppe-e2d1e086-500.webp",
     "w": 960,
     "h": 1280,
     "alt": "ヴァケ公園の木立と広場",
     "kind": "photo",
     "credit": {
      "by": "Alf Altendorf",
      "lic": "CC BY-SA 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Vake_Park_in_Tbilisi,_2022_(cropped).jpg"
     }
    },
    "body": "ヴァケ地区の公園で、1946年に開いた。広い階段と、噴水が段になって続くカスケードが公園の真ん中を通り、丘の上に第二次世界大戦の記念碑がある。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Vake+Park+Tbilisi",
    "src": [
     {
      "name": "Wikipedia「Vake Park」",
      "url": "https://en.wikipedia.org/wiki/Vake_Park",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ვაკის პარკი」",
      "url": "https://www.openstreetmap.org/relation/17233994",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Vake_Park_in_Tbilisi,_2022_(cropped).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.708538,
     "lon": 44.747792
    },
    "line": "中心から5.6km",
    "area": "turtle"
   },
   {
    "id": "chronicle",
    "name": "ジョージアの年代記",
    "local": {
     "text": "საქართველოს მატიანე",
     "lang": "ka",
     "roman": "Sakartvelos matiane"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/photos-taken-during-hgn-workshop-63457f8b-960.webp",
     "small": "/guide/georgia/tbilisi/photos/photos-taken-during-hgn-workshop-63457f8b-500.webp",
     "w": 960,
     "h": 1280,
     "alt": "丘の上に立ち並ぶジョージアの年代記の柱",
     "kind": "photo",
     "credit": {
      "by": "Eric Luth (WMSE)",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Photos_taken_during_HGN_workshop_in_Tbilisi_in_May_2024_5.jpg"
     }
    },
    "body": "トビリシ湖のそば、ケニの丘に建つ記念碑。高さ30〜35mの柱が16本並び、上半分に王・王妃・英雄、下半分にキリストの生涯が刻まれる。ズラブ・ツェレテリが1985年につくり、未完成のまま。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Chronicle+of+Georgia+Tbilisi",
    "src": [
     {
      "name": "Wikipedia「Chronicle of Georgia」",
      "url": "https://en.wikipedia.org/wiki/Chronicle_of_Georgia",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「საქართველოს მატიანე」",
      "url": "https://www.openstreetmap.org/way/707446533",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Photos_taken_during_HGN_workshop_in_Tbilisi_in_May_2024_5.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.770666,
     "lon": 44.810398
    },
    "line": "中心から9.2km"
   },
   {
    "id": "jvari",
    "name": "ジュヴァリ修道院",
    "local": {
     "text": "ჯვრის მონასტერი",
     "lang": "ka",
     "roman": "Jvris monasteri"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/georgia-jvari-monastery-img-9345-479472b4-960.webp",
     "small": "/guide/georgia/tbilisi/photos/georgia-jvari-monastery-img-9345-479472b4-500.webp",
     "w": 960,
     "h": 640,
     "alt": "山の上に建つジュヴァリ修道院",
     "kind": "photo",
     "credit": {
      "by": "Alexxx1979",
      "lic": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Georgia_Jvari_monastery_IMG_9345_2070.jpg"
     }
    },
    "body": "ムツヘタを見下ろす標高656mの岩山に建つ、6世紀の修道院。クラ川とアラグヴィ川が出会う所にあり、ほとんど建てた当時のまま残る。1994年に世界遺産になった。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Jvari+Monastery+Mtskheta",
    "todo": [
     "mtskheta"
    ],
    "src": [
     {
      "name": "Wikipedia「Jvari Monastery」",
      "url": "https://en.wikipedia.org/wiki/Jvari_Monastery",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「ჯვრის მონასტერი」",
      "url": "https://www.openstreetmap.org/relation/21668876",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Georgia_Jvari_monastery_IMG_9345_2070.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.838341,
     "lon": 44.733527
    },
    "line": "中心から18km"
   },
   {
    "id": "svetitskhoveli",
    "name": "スヴェティツホヴェリ大聖堂",
    "local": {
     "text": "სვეტიცხოვლის საკათედრო ტაძარი",
     "lang": "ka",
     "roman": "Svetitskhovlis sakatedro tadzari"
    },
    "rank": 1,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/svetitskhoveli-cathedral-09-23-3-bd0c90c1-960.webp",
     "small": "/guide/georgia/tbilisi/photos/svetitskhoveli-cathedral-09-23-3-bd0c90c1-500.webp",
     "w": 960,
     "h": 640,
     "alt": "ムツヘタのスヴェティツホヴェリ大聖堂",
     "kind": "photo",
     "credit": {
      "by": "This Photo was taken by Supanut Arunoprayote .",
      "lic": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Svetitskhoveli_Cathedral_09.23_(3).jpg"
     }
    },
    "body": "ムツヘタの大聖堂で、いまの建物は1010〜1029年に完成した。ジョージアで、至聖三者大聖堂に次ぐ2番目に大きい教会。キリストの衣が埋まっていると伝わり、歴代の王が葬られた。世界遺産。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Svetitskhoveli+Cathedral+Mtskheta",
    "todo": [
     "mtskheta"
    ],
    "src": [
     {
      "name": "Wikipedia「Svetitskhoveli Cathedral」",
      "url": "https://en.wikipedia.org/wiki/Svetitskhoveli_Cathedral",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「სვეტიცხოვლის საკათდრო ტაძარი」",
      "url": "https://www.openstreetmap.org/way/20593299",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Svetitskhoveli_Cathedral_09.23_(3).jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.842273,
     "lon": 44.720986
    },
    "line": "中心から19km"
   },
   {
    "id": "sighnaghi",
    "name": "シグナギ",
    "local": {
     "text": "სიღნაღი",
     "lang": "ka",
     "roman": "Sighnaghi"
    },
    "rank": 2,
    "pic": {
     "src": "/guide/georgia/tbilisi/photos/sighnagi-2009-61c412d3-960.webp",
     "small": "/guide/georgia/tbilisi/photos/sighnagi-2009-61c412d3-500.webp",
     "w": 960,
     "h": 619,
     "alt": "丘の上から見下ろすシグナギの町",
     "kind": "photo",
     "credit": {
      "by": "George Nikoladze",
      "lic": "PD",
      "page": "https://commons.wikimedia.org/wiki/File:Sighnagi_2009.jpg"
     }
    },
    "body": "東のカヘティ地方の、ジョージアでいちばん小さい町のひとつ。ワインの産地のまん中にあり、パステルの家と石畳の細い道がならぶ。急な丘の上からアラザニの谷が見わたせる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=Sighnaghi",
    "todo": [
     "wine"
    ],
    "src": [
     {
      "name": "Wikipedia「Sighnaghi」",
      "url": "https://en.wikipedia.org/wiki/Sighnaghi",
      "seen": "2026-12-11"
     },
     {
      "name": "OpenStreetMap「სიღნაღი」",
      "url": "https://www.openstreetmap.org/relation/16768135",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikimedia Commons（ファイルのページ）",
      "url": "https://commons.wikimedia.org/wiki/File:Sighnagi_2009.jpg",
      "seen": "2026-12-11"
     }
    ],
    "geo": {
     "lat": 41.618993,
     "lon": 45.922812
    },
    "line": "中心から93km"
   }
  ],
  "far": [
   {
    "id": "mtatsminda",
    "name": "ムタツミンダ公園",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Mtatsminda+Park+Tbilisi",
    "km": 2.5
   },
   {
    "id": "dezerter",
    "name": "デゼルテリ市場",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Dezerter+Bazaar+Tbilisi",
    "km": 3.9
   },
   {
    "id": "turtle",
    "name": "タートルレイク",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Turtle+Lake+Tbilisi",
    "km": 4.8
   },
   {
    "id": "vake",
    "name": "ヴァケ公園",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Vake+Park+Tbilisi",
    "km": 5.6
   },
   {
    "id": "chronicle",
    "name": "ジョージアの年代記",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Chronicle+of+Georgia+Tbilisi",
    "km": 9.2
   },
   {
    "id": "jvari",
    "name": "ジュヴァリ修道院",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Jvari+Monastery+Mtskheta",
    "km": 18
   },
   {
    "id": "svetitskhoveli",
    "name": "スヴェティツホヴェリ大聖堂",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Svetitskhoveli+Cathedral+Mtskheta",
    "km": 19
   },
   {
    "id": "sighnaghi",
    "name": "シグナギ",
    "what": "",
    "maps": "https://www.google.com/maps/search/?api=1&query=Sighnaghi",
    "km": 93
   }
  ],
  "map": {
   "mid": "1BUutJ7KbsYCJAoIWluIZ70QWAqM3q6k",
   "title": "トビリシ｜見たいもの",
   "ll": "41.6973,44.8008",
   "z": 13,
   "pins": 28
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
    "body": "ねじった生地に、肉・魚・野菜と香辛料を包んで煮る。肉だねに水かだしを足して、汁が多くなるようにする。",
    "facts": [
     {
      "label": "どこで",
      "text": "アシ・ヒンカリ（ヒンカリの店）・カフェ・ダフナ（ヒンカリの店）・ハシュ・ハシュ（ヒンカリの店）・カデ（ヒンカリの店）"
     },
     {
      "label": "豚肉",
      "text": "具は肉・魚・野菜と書かれている。豚を使うかは、出どころに書かれていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%AE%E1%83%98%E1%83%9C%E1%83%99%E1%83%90%E1%83%9A%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "asi",
     "daphna",
     "khashkhash",
     "kade"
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
    ],
    "went": {
     "date": "2026-06-07",
     "scene": {
      "v": "8FwBXXD97Ik",
      "t": 4860,
      "date": "2026-07-19"
     },
     "story": [
      "ヒンカリ屋の前を通ると、おばちゃんが生地をこねているのが見えました。専門店はポスターに描かれている店でした。ただ、食べたことのあるヒンカリは、肉があまりおいしくないと感じました。"
     ]
    }
   },
   {
    "id": "imeruli",
    "name": "イメルリ・ハチャプリ（丸いチーズのパン）",
    "local": {
     "text": "იმერული ხაჭაპური",
     "lang": "ka",
     "roman": "იმერული ხაჭაპური"
    },
    "body": "発酵させた生地に、イメレティ地方の塩けのある白いチーズを詰めたパン。ハチャプリのなかで、いちばんよく食べられる形とされる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%98%E1%83%9B%E1%83%94%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%AE%E1%83%90%E1%83%AD%E1%83%90%E1%83%9E%E1%83%A3%E1%83%A0%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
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
    "id": "adjaruli",
    "name": "アジャルリ・ハチャプリ（舟形のチーズのパン）",
    "local": {
     "text": "აჭარული ხაჭაპური",
     "lang": "ka",
     "roman": "აჭარული ხაჭაპური"
    },
    "body": "アジャリア地方の、舟の形のハチャプリ。真ん中にチーズとバターと卵黄を入れる。海と舟と太陽を表すと言われる。",
    "facts": [
     {
      "label": "どこで",
      "text": "レトロ（ハチャプリの店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%90%E1%83%AD%E1%83%90%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%AE%E1%83%90%E1%83%AD%E1%83%90%E1%83%9E%E1%83%A3%E1%83%A0%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "retro"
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
    "id": "mtsvadi",
    "name": "ムツヴァディ（串焼き）",
    "local": {
     "text": "მწვადი",
     "lang": "ka",
     "roman": "მწვადი"
    },
    "body": "ひと口大の肉を串にさして焼く料理。コーカサスでは、いろいろな名前で呼ばれる。",
    "facts": [
     {
      "label": "どこで",
      "text": "オノレ（炭火焼きの店）"
     },
     {
      "label": "豚肉",
      "text": "オノレの品は、豚のムツヴァディと書かれている。ほかの店の肉は、店による。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9B%E1%83%AC%E1%83%95%E1%83%90%E1%83%93%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "honore"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Shashlik」",
      "url": "https://en.wikipedia.org/wiki/Shashlik",
      "seen": "2026-12-11"
     },
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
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
    "body": "いろいろな豆を煮て、コリアンダー・くるみ・にんにく・玉ねぎを加える。熱いものも冷たいものもある。",
    "facts": [
     {
      "label": "どこで",
      "text": "サロビエ・ビア（ジョージア家庭料理の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9A%E1%83%9D%E1%83%91%E1%83%98%E1%83%9D+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "salobie"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Lobio」",
      "url": "https://en.wikipedia.org/wiki/Lobio",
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
    "id": "shkmeruli",
    "name": "シュクメルリ（鶏のにんにくソース）",
    "local": {
     "text": "შქმერული",
     "lang": "ka",
     "roman": "შქმერული"
    },
    "body": "鶏を揚げ、にんにくのソースで20〜25分とろ火で煮る。パンといっしょに食べる。名前は、ラチャ地方のシュクメリ村に由来する。",
    "facts": [
     {
      "label": "どこで",
      "text": "サロビエ・ビア（ジョージア家庭料理の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A8%E1%83%A5%E1%83%9B%E1%83%94%E1%83%A0%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "salobie"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Shkmeruli」",
      "url": "https://en.wikipedia.org/wiki/Shkmeruli",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2026-06-28",
     "scene": {
      "v": "anL82TSPG4c",
      "t": 6180,
      "date": "2026-06-28"
     },
     "story": [
      "ハチャプリは700円ぐらいで高いので、私ならシュクメルリにします。"
     ]
    }
   },
   {
    "id": "kharcho",
    "name": "ハルチョ（牛肉のスープ）",
    "local": {
     "text": "ხარჩო",
     "lang": "ka",
     "roman": "ხარჩო"
    },
    "body": "牛肉・米・チェリープラムのピューレ・刻んだくるみを煮たスープ。ふつうは脂のある牛肉を使う。",
    "facts": [
     {
      "label": "どこで",
      "text": "サロビエ・ビア（ジョージア家庭料理の店）・マプシャリア（ジョージア料理の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%AE%E1%83%90%E1%83%A0%E1%83%A9%E1%83%9D+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "salobie",
     "mapshalia"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Kharcho」",
      "url": "https://en.wikipedia.org/wiki/Kharcho",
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
    "id": "elarji",
    "name": "エラルジ（チーズ入りのとうもろこしの粥）",
    "local": {
     "text": "ელარჯი",
     "lang": "ka",
     "roman": "ელარჯი"
    },
    "body": "スルグニ・チーズを、とうもろこしの粉の厚い粥（ゴミ）にたっぷり練りこむ。よく伸びる。メグレリ（サメグレロ地方）の定番。",
    "facts": [
     {
      "label": "どこで",
      "text": "マプシャリア（ジョージア料理の店）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%94%E1%83%9A%E1%83%90%E1%83%A0%E1%83%AF%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "mapshalia"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Elarji」",
      "url": "https://en.wikipedia.org/wiki/Elarji",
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
    "id": "kubdari",
    "name": "クブダリ（肉入りのパイ）",
    "local": {
     "text": "კუბდარი",
     "lang": "ka",
     "roman": "კუბდარი"
    },
    "body": "発酵させた生地に、肉のかたまりと香辛料と玉ねぎを詰めたパン。スヴァネティ地方の名物で、2015年にジョージアの無形文化遺産に入った。",
    "facts": [
     {
      "label": "どこで",
      "text": "ニニアの庭（家庭料理の店）"
     },
     {
      "label": "豚肉",
      "text": "具は、羊・子ヤギ・豚のどれかと書かれている。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%99%E1%83%A3%E1%83%91%E1%83%93%E1%83%90%E1%83%A0%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "ninia"
    ],
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Kubdari」",
      "url": "https://en.wikipedia.org/wiki/Kubdari",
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
    "id": "satsivi",
    "name": "サツィヴィ（鶏のくるみソース）",
    "local": {
     "text": "საცივი",
     "lang": "ka",
     "roman": "საცივი"
    },
    "body": "七面鳥や鶏を、冷たいくるみのソースにひたす。ソースは、くるみ・にんにく・香草・酢でつくる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A1%E1%83%90%E1%83%AA%E1%83%98%E1%83%95%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Satsivi」",
      "url": "https://en.wikipedia.org/wiki/Satsivi",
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
    "id": "chakhokhbili",
    "name": "チャホフビリ（鶏とトマトの煮込み）",
    "local": {
     "text": "ჩახოხბილი",
     "lang": "ka",
     "roman": "ჩახოხბილი"
    },
    "body": "鶏とトマト、生の香草の煮込み。鶏を、油を使わずに炒めるのが特徴。名前は「キジ」から来た。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%AE%E1%83%9D%E1%83%AE%E1%83%91%E1%83%98%E1%83%9A%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Chakhokhbili」",
      "url": "https://en.wikipedia.org/wiki/Chakhokhbili",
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
    "id": "chashushuli",
    "name": "チャシュシュリ（肉のトマト煮）",
    "local": {
     "text": "ჩაშუშული",
     "lang": "ka",
     "roman": "ჩაშუშული"
    },
    "body": "肉を炒めてから、トマトで煮こむ。ジョージア料理の主な肉料理の1つ。",
    "facts": [
     {
      "label": "豚肉",
      "text": "元の作りかたは子牛。ほかの肉でも作るかは、確かめていない。"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A8%E1%83%A3%E1%83%A8%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Chashushuli」",
      "url": "https://en.wikipedia.org/wiki/Chashushuli",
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
    "id": "chakapuli",
    "name": "チャカプリ（羊のハーブ煮）",
    "local": {
     "text": "ჩაქაფული",
     "lang": "ka",
     "roman": "ჩაქაფული"
    },
    "body": "羊や子牛の肉を、タラゴン・チェリープラム（またはトケマリ）・白ワイン・香草で煮る。いちばん人気のあるジョージア料理の1つ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A5%E1%83%90%E1%83%A4%E1%83%A3%E1%83%9A%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Chakapuli」",
      "url": "https://en.wikipedia.org/wiki/Chakapuli",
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
    "id": "pkhali",
    "name": "プハリ（野菜のペースト）",
    "local": {
     "text": "ფხალი",
     "lang": "ka",
     "roman": "ფხალი"
    },
    "body": "キャベツ・なす・ほうれん草・豆・ビーツなどを刻んで、くるみのソースであえる。レストランでは、丸めて出すことが多い。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A4%E1%83%AE%E1%83%90%E1%83%9A%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "local"
    ],
    "src": [
     {
      "name": "Wikipedia「Pkhali」",
      "url": "https://en.wikipedia.org/wiki/Pkhali",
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
    "id": "kupati",
    "name": "クパティ（ソーセージ）",
    "local": {
     "text": "კუპატი",
     "lang": "ka",
     "roman": "კუპატი"
    },
    "body": "豚のひき肉と玉ねぎ、こしょうで作る、ジョージアのソーセージ。コーカサスで広く食べられる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%99%E1%83%A3%E1%83%9E%E1%83%90%E1%83%A2%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "local"
    ],
    "flags": {
     "pork": true
    },
    "src": [
     {
      "name": "Wikipedia「Kupati」",
      "url": "https://en.wikipedia.org/wiki/Kupati",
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
    "id": "shoti",
    "name": "ショティ（舟形のパン）",
    "local": {
     "text": "შოთი",
     "lang": "ka",
     "roman": "შოთი"
    },
    "body": "白い小麦粉で作る、カヌーの形の伝統のパン。トネという窯で焼く。ふつうのパンと同じように食卓に出る。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A8%E1%83%9D%E1%83%97%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "quick"
    ],
    "src": [
     {
      "name": "Wikipedia「Shotis puri」",
      "url": "https://en.wikipedia.org/wiki/Shotis_puri",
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
    "body": "ぶどうの濃縮汁・ナッツ・小麦粉で作る、ろうそくの形のお菓子。くるみが多い。カヘティ地方の作りかたは、2015年にジョージアの無形文化遺産に入った。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%A3%E1%83%A0%E1%83%A9%E1%83%AE%E1%83%94%E1%83%9A%E1%83%90+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Churchkhela」",
      "url": "https://en.wikipedia.org/wiki/Churchkhela",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2026-09-08",
     "scene": {
      "v": "P42mKwqpTLM",
      "t": 3840,
      "date": "2026-09-08"
     },
     "story": [
      "ナッツの入ったグミを、糸で吊るしたもの。値段が高く、現地の人が食べるのも見たことがなくて、観光用の菓子だと思っていました。ジョージアに1年住んでいて、1回も食べていませんでした。"
     ]
    }
   },
   {
    "id": "gozinaki",
    "name": "ゴジナキ（くるみのはちみつ菓子）",
    "local": {
     "text": "გოზინაყი",
     "lang": "ka",
     "roman": "გოზინაყი"
    },
    "body": "カラメルにしたくるみなどを、はちみつで固めた菓子。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%92%E1%83%9D%E1%83%96%E1%83%98%E1%83%9C%E1%83%90%E1%83%A7%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Gozinaki」",
      "url": "https://en.wikipedia.org/wiki/Gozinaki",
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
    "id": "tklapi",
    "name": "トクラピ（果物の干した板）",
    "local": {
     "text": "ტყლაპი",
     "lang": "ka",
     "roman": "ტყლაპი"
    },
    "body": "果物のピューレを薄くのばして乾かした板。ハルチョの酸味のもとにもなる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%A7%E1%83%9A%E1%83%90%E1%83%9E%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "sweets"
    ],
    "src": [
     {
      "name": "Wikipedia「Kharcho」",
      "url": "https://en.wikipedia.org/wiki/Kharcho",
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
    "body": "クヴェヴリ（土の甕）で造る昔ながらの方法は、2013年にユネスコの無形文化遺産に入った。白のツィナンダリは、ルカツィテリとムツヴァネのブレンド。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A6%E1%83%95%E1%83%98%E1%83%9C%E1%83%9D+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikipedia「Georgian wine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_wine",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    "body": "グラッパのような、ぶどうの蒸留酒。スーパーにも、市場の自家製にも並ぶ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A9%E1%83%90+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "drinks"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    "body": "ボルジョミ・ナベグラヴィ・リカニ・サイルメが、よく知られたジョージアのミネラルウォーター。炭酸の強いものは、金属のような味がする。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%91%E1%83%9D%E1%83%A0%E1%83%AF%E1%83%9D%E1%83%9B%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "lagidze",
    "name": "ラギゼ・ウォーター（シロップのソーダ）",
    "local": {
     "text": "ლაღიძის წყალი",
     "lang": "ka",
     "roman": "ლაღიძის წყალი"
    },
    "body": "炭酸水に、果物や香草の天然のシロップをまぜる飲み物。名前は、1887年に作りはじめた薬剤師の見習いミトロファン・ラギゼから。ジョージアの無形文化遺産。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%9A%E1%83%90%E1%83%A6%E1%83%98%E1%83%AB%E1%83%98%E1%83%A1+%E1%83%AC%E1%83%A7%E1%83%90%E1%83%9A%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Lagidze Waters」",
      "url": "https://en.wikipedia.org/wiki/Lagidze_Waters",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    "name": "タルフナ（タラゴンのソーダ）",
    "local": {
     "text": "ტარხუნა",
     "lang": "ka",
     "roman": "ტარხუნა"
    },
    "body": "タラゴン（エストラゴン）の香りの緑の炭酸飲料。1887年に、クタイシでラギゼが作った。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%90%E1%83%A0%E1%83%AE%E1%83%A3%E1%83%9C%E1%83%90+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "kinds": [
     "drinks"
    ],
    "src": [
     {
      "name": "Wikipedia「Tarkhuna」",
      "url": "https://en.wikipedia.org/wiki/Tarkhuna",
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
    "id": "asi",
    "name": "アシ・ヒンカリ（ヒンカリの店）",
    "what": "ヒンカリの店。wander-lush は、店の名物にシェフのヒンカリ・ジョージア風サラダ・ハチョエルボを挙げる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Asi+Khinkali+Tbilisi",
    "src": [
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Asi Khinkali"
   },
   {
    "id": "daphna",
    "name": "カフェ・ダフナ（ヒンカリの店）",
    "what": "ヒンカリとジョージア風サラダの店。wander-lush は、ヒンカリを食べる店に挙げる。ドライブリッジのそばにも店がある。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Cafe+Daphna+Tbilisi",
    "src": [
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Cafe Daphna"
   },
   {
    "id": "khashkhash",
    "name": "ハシュ・ハシュ（ヒンカリの店）",
    "what": "チュグレティにある店。wander-lush は、ヒンカリとシラ・プラヴィを挙げる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Khash-Khash+Tbilisi",
    "src": [
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Khash-Khash"
   },
   {
    "id": "kade",
    "name": "カデ（ヒンカリの店）",
    "what": "チュグレティにある店。wander-lush は、クヴェルカルトホ・ヒンカリとハビジギナを挙げる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Kade+Tbilisi",
    "src": [
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Kade",
    "km": 2.8
   },
   {
    "id": "retro",
    "name": "レトロ（ハチャプリの店）",
    "what": "サブルタロにある店。wander-lush は、アジャルリ・ハチャプリを挙げる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Retro+Tbilisi",
    "src": [
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Retro",
    "km": 4.9
   },
   {
    "id": "honore",
    "name": "オノレ（炭火焼きの店）",
    "what": "チュグレティにある店。wander-lush は、豚のムツヴァディ（串焼き）と炭火の鶏、ケバビを挙げる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Honor%C3%A9+Tbilisi",
    "src": [
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Honoré",
    "km": 3.4
   },
   {
    "id": "salobie",
    "name": "サロビエ・ビア（ジョージア家庭料理の店）",
    "what": "ルスタヴェリ通りの店。wander-lush は、ピクルスとトウモロコシのパンを添えたロビオ・鶏のシュクメルリ・ゴミ（とうもろこしの粥）を添えたハルチョを挙げる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Salobie+Bia+Tbilisi",
    "src": [
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Salobie Bia",
    "went": false
   },
   {
    "id": "mapshalia",
    "name": "マプシャリア（ジョージア料理の店）",
    "what": "チュグレティにある店。wander-lush は、ハルチョとエラルジ（チーズ入りのとうもろこしの粥）を挙げる。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Mapshalia+Tbilisi",
    "src": [
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Mapshalia",
    "km": 3.4,
    "went": false
   },
   {
    "id": "ninia",
    "name": "ニニアの庭（家庭料理の店）",
    "what": "チュグレティにある店。wander-lush は、クブダリ（肉入りのパイ）を「スヴァネティの外ではいちばんおいしいものの一つ」と書く。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Ninia%27s+Garden+Tbilisi",
    "src": [
     {
      "name": "wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
      "url": "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Ninia's Garden",
    "km": 3.0
   }
  ],
  "map": {
   "mid": "11dmSwnumJUebfif12J1Bfh6y5-AvY-s",
   "title": "トビリシ｜食べたいもの",
   "ll": "41.7058,44.7883",
   "z": 12,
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
    "body": "「ジョージアのスニッカーズ」とも呼ばれる、くるみのぶどう菓子。必ず試すべきものとして挙げられている。",
    "facts": [
     {
      "label": "どこで",
      "text": "デゼルテリ市場（野菜・果物・チーズの市場）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%A3%E1%83%A0%E1%83%A9%E1%83%AE%E1%83%94%E1%83%9A%E1%83%90+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "dezerter"
    ],
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Churchkhela」",
      "url": "https://en.wikipedia.org/wiki/Churchkhela",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Georgian cuisine」",
      "url": "https://en.wikipedia.org/wiki/Georgian_cuisine",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2026-09-08",
     "scene": {
      "v": "P42mKwqpTLM",
      "t": 3360,
      "date": "2026-09-08"
     },
     "story": [
      "いちばん黒いチュルチヘラを、試しに買いました。びっくりするおいしさはなく、ナッツにブドウゼリーをまとわせたような、材料どおりの味です。買って10分で折れましたが、紐でつながっているので落ちはしません。"
     ]
    }
   },
   {
    "id": "tklapi",
    "name": "トクラピ",
    "local": {
     "text": "ტყლაპი",
     "lang": "ka",
     "roman": "Tklapi"
    },
    "body": "果物のピューレを薄くのばして乾かした板。市場で、いろいろな味が売られている。",
    "facts": [
     {
      "label": "どこで",
      "text": "デゼルテリ市場（野菜・果物・チーズの市場）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%A7%E1%83%9A%E1%83%90%E1%83%9E%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "dezerter"
    ],
    "src": [
     {
      "name": "Wikipedia「Kharcho」",
      "url": "https://en.wikipedia.org/wiki/Kharcho",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    "body": "ジョージアは「ワインのゆりかご」と呼ばれ、ぶどうの品種は521ある。ワインを試せる店も多い。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A6%E1%83%95%E1%83%98%E1%83%9C%E1%83%9D+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    "body": "ぶどうの蒸留酒で、グラッパのようなお酒。スーパーのほか、市場の自家製も安い。桃のチャチャは、手に入りにくいが飲みやすい。",
    "facts": [
     {
      "label": "どこで",
      "text": "デゼルテリ市場（野菜・果物・チーズの市場）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%A9%E1%83%90+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "dezerter"
    ],
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    "body": "ジョージアのワインから作る、ブランデー。現地では「コニャック」と呼ぶ。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%99%E1%83%9D%E1%83%9C%E1%83%98%E1%83%90%E1%83%99%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "flags": {
     "alcohol": true
    },
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "id": "tea",
    "name": "ジョージアの紅茶",
    "local": {
     "text": "ჩაი",
     "lang": "ka",
     "roman": "Chai"
    },
    "body": "グリアとサメグレロ地方で、少しだけ茶が作られている。ワインより荷物にしやすい土産とされる。ガラクティオン・タビゼ通りの「ティー・ミュージアム」（実際は店）で教えてもらえる。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A9%E1%83%90%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    "body": "ボルジョミ・サイルメ・ナベグラヴィが、ジョージアの保養地のミネラルウォーター。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%91%E1%83%9D%E1%83%A0%E1%83%AF%E1%83%9D%E1%83%9B%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    "id": "tkemali",
    "name": "トケマリ（すもものソース）",
    "local": {
     "text": "ტყემალი",
     "lang": "ka",
     "roman": "Tkemali"
    },
    "body": "チェリープラム（すももの一種）のソース。チャカプリなどの煮込みにも使う。",
    "facts": [],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%A2%E1%83%A7%E1%83%94%E1%83%9B%E1%83%90%E1%83%9A%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "src": [
     {
      "name": "Wikipedia「Chakapuli」",
      "url": "https://en.wikipedia.org/wiki/Chakapuli",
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
    "id": "antiques",
    "name": "古道具と宝石",
    "local": {
     "text": "ანტიკვარიატი",
     "lang": "ka",
     "roman": "Antikvariati"
    },
    "body": "ジョージア・中東・ロシア・ヨーロッパの古い品が見つかる。宝石を目当てに来る外国人も多い。ドライブリッジの蚤の市では、値切るのがふつう。",
    "facts": [
     {
      "label": "どこで",
      "text": "ドライブリッジの蚤の市（古道具と宝石）"
     }
    ],
    "maps": "https://www.google.com/maps/search/?api=1&query=%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%E1%83%99%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%A2%E1%83%98+%E1%83%97%E1%83%91%E1%83%98%E1%83%9A%E1%83%98%E1%83%A1%E1%83%98",
    "places": [
     "drybridge"
    ],
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     }
    ]
   }
  ],
  "places": [
   {
    "id": "dezerter",
    "name": "デゼルテリ市場（野菜・果物・チーズの市場）",
    "what": "駅前広場とディナモ・アリーナのあいだにある市場。野菜・果物・チーズ・チュルチヘラが並ぶと書かれている。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Dezerter+Bazaar+Tbilisi",
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Dezerter Bazaar",
    "km": 3.9,
    "went": false
   },
   {
    "id": "drybridge",
    "name": "ドライブリッジの蚤の市（古道具と宝石）",
    "what": "宝石・古道具・古い剣・楽器・電化製品が並ぶ蚤の市。値切るのがふつう。",
    "maps": "https://www.google.com/maps/search/?api=1&query=Dry+Bridge+Market+Tbilisi",
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     }
    ],
    "roman": "Dry Bridge Market"
   }
  ],
  "map": {
   "mid": "1onWZSEJLt05aB7pIMvUJMFiJv36gEUE",
   "title": "トビリシ｜買いたいもの",
   "ll": "41.7109,44.7984",
   "z": 13,
   "pins": 2
  }
 },
 "videos": {
  "streams": {
   "country": "georgia",
   "city": "トビリシ"
  },
  "shorts": []
 },
 "basics": {
  "summary": [
   {
    "id": "season",
    "icon": "sun",
    "label": "旬の季節",
    "value": "5〜6月・9〜10月",
    "lead": "平年の最高気温が20.0〜28.5℃",
    "to": "#guide-season"
   },
   {
    "id": "safety",
    "icon": "key",
    "label": "治安",
    "value": "タクシーに注意",
    "lead": "料金トラブルと野犬と荒い運転",
    "to": "#guide-safety"
   },
   {
    "id": "budget",
    "icon": "currency",
    "label": "通貨のめやす",
    "value": "1ラリ＝約62円",
    "lead": "2026年12月10日のレート",
    "to": "#budget"
   },
   {
    "id": "transit",
    "icon": "cablecar",
    "label": "移動",
    "value": "ロープウェイあり",
    "lead": "地下鉄・バスにケーブルカーも",
    "to": "#guide-transit"
   }
  ],
  "guides": [
   {
    "id": "airport",
    "icon": "plane",
    "title": "空港から街へ",
    "lead": "空港は街の東17km。配車アプリで",
    "parts": [
     {
      "h": "",
      "text": "ショタ・ルスタヴェリ・トビリシ国際空港（TBS）は、街の中心から東へ17km。"
     },
     {
      "h": "",
      "text": "空港では、客引きのタクシーが数倍の料金を言うトラブルが書かれている。配車アプリを使うほうが安い。"
     },
     {
      "h": "",
      "text": "ジョージアのタクシーの多くはメーターが無い。乗る前に値段を決める。降りるときに数倍の料金を言われるトラブルが多い。"
     }
    ],
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    "id": "transit",
    "icon": "tram",
    "title": "街の中の足",
    "lead": "地下鉄・バス・ロープウェイ。乗合バンは夜を避ける",
    "parts": [
     {
      "h": "",
      "text": "トビリシには、地下鉄・市バス・乗合バン・タクシー・ロープウェイ・ケーブルカーがある。"
     },
     {
      "h": "",
      "text": "ロープウェイは、リケ公園とナリカラ要塞を結ぶ。ケーブルカーは、チョンカゼ通りとムタツミンダ公園を結ぶ。"
     },
     {
      "h": "",
      "text": "歩道は荒れた所が多い。横断歩道でも、車は歩行者に道をゆずらない。"
     },
     {
      "h": "",
      "text": "乗合バンは整備の悪い車や荒い運転の人もいる。夜は避ける。"
     }
    ],
    "src": [
     {
      "name": "Wikipedia「Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikipedia「Mtatsminda Park」",
      "url": "https://en.wikipedia.org/wiki/Mtatsminda_Park",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     },
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2025-07-26",
     "scene": {
      "v": "Pnbi01M0t0I",
      "t": 1740,
      "date": "2026-07-11"
     },
     "story": [
      "バスは1回60円ぐらいでした。5から始まるバスは乗り方が難しく、現金払い。手を上げて乗ったバスは、クレジットカードで払えました。22番は降ろしてくれないので、乗らないほうがいいです。"
     ]
    }
   },
   {
    "id": "pay",
    "icon": "currency",
    "title": "払いかたとチップ",
    "lead": "通貨はラリ。両替の差は小さい",
    "parts": [
     {
      "h": "",
      "text": "通貨はラリ（GEL）。1ラリは約62円（2026年12月10日のジョージア国立銀行のレート）。"
     },
     {
      "h": "",
      "text": "両替所の売値と買値の差は、主な通貨で1%未満。"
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
      "name": "ジョージア国立銀行の為替レート（2026年12月10日）",
      "url": "https://nbg.gov.ge/en/monetary-policy/currency",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
    ],
    "went": {
     "date": "2026-09-08",
     "scene": {
      "v": "P42mKwqpTLM",
      "t": 2700,
      "date": "2026-09-08"
     },
     "story": [
      "財布を忘れた日も、クレジットカードで払えました。"
     ]
    }
   },
   {
    "id": "sim",
    "icon": "sim",
    "title": "ネットと SIM",
    "lead": "eSIM を出発前に。連絡は WhatsApp",
    "parts": [
     {
      "h": "",
      "text": "トビリシの空港に、携帯の会社の窓口がある。"
     },
     {
      "h": "",
      "text": "出発前に、アプリで eSIM を設定することもできる。"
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
    ],
    "went": {
     "date": "2026-05-26",
     "scene": {
      "v": "Ub1u-839v48",
      "t": 3600,
      "date": "2026-05-26"
     },
     "story": [
      "SIMは物理SIMで、月1,000円で使い放題です。5月26日の配信では、毎日のようにSIMが切れていました。"
     ]
    }
   },
   {
    "id": "safety",
    "icon": "key",
    "title": "治安のコツ",
    "lead": "野犬と運転とタクシーに気をつける",
    "parts": [
     {
      "h": "",
      "text": "野犬が多い。毎年、日本人の旅行者がかまれている。近づかず、触らない。"
     },
     {
      "h": "",
      "text": "運転は荒く、信号を守らない車も多い。歩くときも、車に気をつける。"
     },
     {
      "h": "",
      "text": "コテ・アフハジ通りのまわりの店は、観光客向けで、ほかの2倍以上の値と書かれている。"
     },
     {
      "h": "",
      "text": "水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。"
     },
     {
      "h": "水道水",
      "text": "水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。"
     }
    ],
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     },
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     }
    ],
    "went": {
     "date": "2026-04-18",
     "scene": {
      "v": "tAzhhh0cZMg",
      "t": 2140,
      "date": "2026-06-05"
     },
     "story": [
      "トビリシは事故が多く、毎日のように事故現場を見ました。人も多く明るく、犬も少ない道が、いちばん安心して散歩できるコースです。"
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
   "lead": "歩きやすいのは5〜6月と9〜10月",
   "parts": [
    {
     "h": "歩きやすい季節",
     "text": "歩きやすいのは5〜6月と9〜10月。平年の最高気温は5月23.7℃・6月28.5℃・9月26.2℃・10月20.0℃。7〜8月は31℃台で、1月は最高6.9℃・最低−0.6℃。"
    },
    {
     "h": "祝日",
     "text": "1980年に、ソ連で初めて公認のロック・フェスティバルがトビリシで開かれた。祭りの日は現地で確かめる。"
    },
    {
     "h": "時差",
     "text": "ジョージアは UTC+4 で、日本より5時間遅い。"
    }
   ],
   "src": [
    {
     "name": "Wikipedia「Tbilisi」",
     "url": "https://en.wikipedia.org/wiki/Tbilisi",
     "seen": "2026-12-11"
    }
   ]
  },
  "budget": {
   "rows": [],
   "tips": [],
   "days": [],
   "extras": [],
   "rate": "1ラリは約62円。ジョージアのラリ（GEL）は変動相場で、円は100円＝1.6047ラリ・1ユーロ＝2.8128ラリ（2026年12月10日のジョージア国立銀行のレート）で直した。",
   "rateSrc": [
    {
     "name": "ジョージア国立銀行の為替レート（2026年12月10日）",
     "url": "https://nbg.gov.ge/en/monetary-policy/currency",
     "seen": "2026-12-11"
    }
   ]
  },
  "pack": [
   {
    "icon": "passport",
    "label": "パスポートを持っていく",
    "why": "日本の人は、ビザなしで1年まで滞在できる。",
    "src": [
     {
      "name": "外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
      "url": "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "icon": "jacket",
    "label": "冬の上着",
    "why": "1月の平年の最高気温は6.9℃、最低は−0.6℃。",
    "src": [
     {
      "name": "Wikipedia「Tbilisi」",
      "url": "https://en.wikipedia.org/wiki/Tbilisi",
      "seen": "2026-12-11"
     }
    ]
   },
   {
    "icon": "shoes",
    "label": "歩きやすい靴",
    "why": "旧市街とナリカラ要塞は坂が多く、歩道は荒れた所もある。",
    "src": [
     {
      "name": "Wikivoyage「Tbilisi」",
      "url": "https://en.wikivoyage.org/wiki/Tbilisi",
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
   },
   {
    "icon": "firstaid",
    "label": "海外旅行の保険",
    "why": "医療機器は十分でなく、英語が通じる病院はほとんどない。",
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
     "hi": 6.9,
     "lo": -0.6,
     "mm": 16.4
    },
    {
     "hi": 8.4,
     "lo": 0.2,
     "mm": 18.2
    },
    {
     "hi": 13.2,
     "lo": 4.0,
     "mm": 29.1
    },
    {
     "hi": 18.6,
     "lo": 8.4,
     "mm": 63.8
    },
    {
     "hi": 23.7,
     "lo": 13.2,
     "mm": 82.9
    },
    {
     "hi": 28.5,
     "lo": 17.3,
     "mm": 84.0
    },
    {
     "hi": 31.5,
     "lo": 20.4,
     "mm": 41.6
    },
    {
     "hi": 31.9,
     "lo": 20.3,
     "mm": 39.4
    },
    {
     "hi": 26.2,
     "lo": 15.9,
     "mm": 34.8
    },
    {
     "hi": 20.0,
     "lo": 11.0,
     "mm": 46.3
    },
    {
     "hi": 12.6,
     "lo": 4.7,
     "mm": 34.2
    },
    {
     "hi": 8.1,
     "lo": 1.2,
     "mm": 20.8
    }
   ],
   "note": "平均最高と平均最低。トビリシ（1991〜2020年の平年値）",
   "src": [
    {
     "name": "Wikipedia「Tbilisi」",
     "url": "https://en.wikipedia.org/wiki/Tbilisi",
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
    "note": "大使館は、トビリシにある。",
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
 "hash": "8c53781ccba52003"
}
/* END GUIDE */;
