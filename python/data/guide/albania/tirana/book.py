"""ティラナの材料（guidebook.json）と組み立て（compose.json）の台本。

    python3 python/guide_book_build.py build albania/tirana           # 書く
    python3 python/guide_book_build.py build albania/tirana --check   # 台本と JSON が同じか

道具（`s` `t` `loc` `osm` `at` `maps` `photo` `store` `lm` `todo` `dish`）は `python/guide_book_build.py` が入れる。
座標は同じ置き場の `geo.json`、借りた写真の欄は `photos.json`（どちらも同じ道具の `geo` `photo` で足す）。
**JSON を手で直さない。** ここを直して build する。

ティラナは「行った」街（2026-09-28〜10-12）。骨組み（外の出どころの事実）のあとに、行った担当が配信の facts から
行った箱を肉付けしている（下の「行った」。`.claude/skills/city-guide/briefs/articles.md`）。厚い所は記事
（`python/data/guide/albania/tirana/<話>.json`）にして、窓には要約と「続きを読む」だけを残す。
店に結ぶ品は、その店のいまの品書き（Wolt の配達の品書き。2026-11-23 に見た）に載っている品だけ。
"""

SEEN = "2026-11-23"
TOWN = "tirana"
MAPS_AREA = "Tiranë"
# 日帰りの町の、地図の検索語に足す名前（鍵は cities.json の trips）。店の地区がこの町なら「Tiranë」ではなくこちらを足す
TRIP_AREAS = {"kruja": "Krujë", "durres": "Durrës", "berat": "Berat"}
DISH_LOCAL_SRC = "wval"
# 空港の公式のタクシーの額は、空港の頁が正（2026-12-24 に見た。ほかの出どころと見た日が違うので SRC に入れない）
TIA_TAXI = {"name": "ティラナ国際空港「By Taxi」", "url": "https://www.tirana-airport.com/en/transport-and-directions/13/By-Taxi", "seen": "2026-12-24"}

SRC = {
    "wv": ("Wikivoyage「Tirana」", "https://en.wikivoyage.org/wiki/Tirana"),
    "wval": ("Wikivoyage「Albania」", "https://en.wikivoyage.org/wiki/Albania"),
    "wvkruja": ("Wikivoyage「Krujë」", "https://en.wikivoyage.org/wiki/Kruj%C3%AB"),
    "wvberat": ("Wikivoyage「Berat」", "https://en.wikivoyage.org/wiki/Berat"),
    "wvtia": ("Wikivoyage「Tirana International Airport Nënë Tereza」",
              "https://en.wikivoyage.org/wiki/Tirana_International_Airport_N%C3%ABn%C3%AB_Tereza"),
    "wvphr": ("Wikivoyage「Albanian phrasebook」", "https://en.wikivoyage.org/wiki/Albanian_phrasebook"),
    "jawp": ("Wikipedia（日本語）「ティラナ」", "https://ja.wikipedia.org/wiki/%E3%83%86%E3%82%A3%E3%83%A9%E3%83%8A"),
    "enwp": ("Wikipedia「Tirana」", "https://en.wikipedia.org/wiki/Tirana"),
    "sq": ("Wikipedia「Skanderbeg Square」", "https://en.wikipedia.org/wiki/Skanderbeg_Square"),
    "skb": ("Wikipedia「Skanderbeg」", "https://en.wikipedia.org/wiki/Skanderbeg"),
    "ethem": ("Wikipedia「Et'hem Bey Mosque」", "https://en.wikipedia.org/wiki/Et%27hem_Bey_Mosque"),
    "clock": ("Wikipedia「Clock Tower of Tirana」", "https://en.wikipedia.org/wiki/Tirana_Clock_Tower"),
    "pyr": ("Wikipedia「Pyramid of Tirana」", "https://en.wikipedia.org/wiki/Pyramid_of_Tirana"),
    "mss": ("Wikipedia「Museum of Secret Surveillance」", "https://en.wikipedia.org/wiki/Museum_of_Secret_Surveillance"),
    "cath": ("Wikipedia「Resurrection Cathedral, Tirana」", "https://en.wikipedia.org/wiki/Resurrection_Cathedral,_Tirana"),
    "namaz": ("Wikipedia「Namazgah Mosque」", "https://en.wikipedia.org/wiki/Namazgah_Mosque"),
    "blloku": ("Wikipedia「Ish-Blloku」", "https://en.wikipedia.org/wiki/Ish-Blloku"),
    "park": ("Wikipedia「Grand Park of Tirana」", "https://en.wikipedia.org/wiki/Grand_Park_of_Tirana"),
    "pazar": ("Wikipedia「New Bazaar, Tirana」", "https://en.wikipedia.org/wiki/New_Bazaar,_Tirana"),
    "tann": ("Wikipedia「Tanners' Bridge」", "https://en.wikipedia.org/wiki/Tanners%27_Bridge"),
    "mosaic": ("Wikipedia「Tirana Mosaic」", "https://en.wikipedia.org/wiki/Tirana_Mosaic"),
    "petr": ("Wikipedia「Petrelë Castle」", "https://en.wikipedia.org/wiki/Petrel%C3%AB_Castle"),
    "krujac": ("Wikipedia「Fortress of Krujë」", "https://en.wikipedia.org/wiki/Fortress_of_Kruj%C3%AB"),
    "skm": ("Wikipedia「Skanderbeg Museum」", "https://en.wikipedia.org/wiki/Skanderbeg_Museum"),
    "bera": ("Wikipedia「Berat」", "https://en.wikipedia.org/wiki/Berat"),
    "amph": ("Wikipedia「Amphitheatre of Durrës」", "https://en.wikipedia.org/wiki/Amphitheatre_of_Durr%C3%ABs"),
    "bunkers": ("Wikipedia「Bunkers in Albania」", "https://en.wikipedia.org/wiki/Bunkers_in_Albania"),
    "cuis": ("Wikipedia「Albanian cuisine」", "https://en.wikipedia.org/wiki/Albanian_cuisine"),
    "borek": ("Wikipedia「Börek」", "https://en.wikipedia.org/wiki/B%C3%B6rek"),
    "tave": ("Wikipedia「Tavë kosi」", "https://en.wikipedia.org/wiki/Tav%C3%AB_kosi"),
    "ferg": ("Wikipedia「Fërgesë」", "https://en.wikipedia.org/wiki/F%C3%ABrges%C3%AB"),
    "tril": ("Wikipedia「Trileçe」", "https://en.wikipedia.org/wiki/Trile%C3%A7e"),
    "flia": ("Wikipedia「Flia」", "https://en.wikipedia.org/wiki/Flia"),
    "bakl": ("Wikipedia「Baklava」", "https://en.wikipedia.org/wiki/Baklava"),
    "birra": ("Wikipedia「Birra Korça」", "https://en.wikipedia.org/wiki/Birra_Kor%C3%A7a"),
    "qel": ("Wikipedia「Qeleshe」", "https://en.wikipedia.org/wiki/Qeleshe"),
    "raki": ("Wikipedia「Rakia」", "https://en.wikipedia.org/wiki/Rakia"),
    "tz": ("Wikipedia「Time in Albania」", "https://en.wikipedia.org/wiki/Time_in_Albania"),
    "hol": ("Wikipedia「Public holidays in Albania」", "https://en.wikipedia.org/wiki/Public_holidays_in_Albania"),
    "mofa": ("外務省 海外安全ホームページ（アルバニア 安全対策基礎データ。2025年4月9日更新）", "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_196.html"),
    "boa": ("アルバニア銀行「Official exchange rate」（2026年11月20日の公式レート）", "https://www.bankofalbania.org/Markets/Official_exchange_rate/"),
    "dajti": ("Dajti Ekspres「Tickets & Opening Times」", "https://dajtiekspres.com/rates-and-opening-hours/"),
    "dajtifaq": ("Dajti Ekspres「FAQ」", "https://dajtiekspres.com/faq/"),
    "dajtigo": ("Dajti Ekspres「Getting here」", "https://dajtiekspres.com/getting-here/"),
    "veltra": ("VELTRA「【アルバニア】首都・ティラナの魅力とは？歴史深いスポット5選&グルメ3選」（2024年4月18日）",
               "https://www.veltra.com/jp/yokka/article/things-to-do-in-albania-tirana/"),
    "veltra2": ("VELTRA「アルバニア観光の魅力！おすすめスポット17選」（2024年8月16日更新）",
                "https://www.veltra.com/jp/guide/international/spot-international/36187/"),
    "aruki": ("地球の歩き方「アルバニアのおすすめ観光スポット10選！知られざる魅力を発見する旅へ」（2024年12月27日）",
              "https://www.arukikata.co.jp/webmagazine/271570/"),
    "impress": ("トラベル Watch「『千の窓の街』や『石の街』など旧鎖国国家・アルバニアの世界遺産へ」（2018年3月10日）",
                "https://travel.watch.impress.co.jp/docs/news/tabirepo/1108609.html"),
    # 店のいまの品書き（Wolt の配達の品書き。値段は配達の値段で、店で食べる値段と違うことがある）
    "wzgara": ("Wolt「Zgara e Tirones」（配達の品書き）", "https://wolt.com/en/alb/tirana/restaurant/zgara-e-tirones"),
    "wtymi": ("Wolt「Tymi King Pils」（配達の品書き）", "https://wolt.com/en/alb/tirana/restaurant/restorant-tymi"),
    "wmrchicken": ("Wolt「Mr. Chicken」（配達の品書き）", "https://wolt.com/en/alb/tirana/restaurant/mr-chicken01"),
    "wsomeg": ("Wolt「Someg Bakery & Pastry, Don Bosko」（配達の品書き）", "https://wolt.com/en/alb/tirana/restaurant/someg-bakery-pastry-don-bosko"),
    "wartisti": ("Wolt「Artisti Pizza」（配達の品書き）", "https://wolt.com/en/alb/tirana/restaurant/artisti"),
    "wmulliri": ("Wolt「Mulliri」（配達の品書き）", "https://wolt.com/en/alb/tirana/restaurant/mulliri-vjeter"),
    "wquick": ("Wolt「Quick Bite」（配達の品書き）", "https://wolt.com/en/alb/tirana/restaurant/quick-bite2"),
}


STORES = {
    "zgara": store("zgara", "テク・ズガラ・エ・ティロネス 2（炭火焼きと郷土料理）", "Tek Zgara e Tironës", "west", "zgara",
                   "炭火焼きの肉と郷土料理の店。品書きにフェルゲセ（430レク）・タヴェ・ゼウ（550レク）・詰め物のピーマン・コルチャのビール。",
                   s("wv", "wzgara")),
    "tymi": store("tymi", "ティミ・キング・ピルス（郷土料理）", "Tymi King Pils", "west", "tymikp",
                  "郷土料理の店。品書きにフェルゲセ（420レク）・タヴェ・ゼウ（540レク）・白いチーズ・コフテ・コルチャのビール。",
                  s("wtymi")),
    "mrchicken": store("mrchicken", "ミスター・チキン（ブロックのファストフード）", "Mr. Chicken", "blloku", "mrchicken",
                       "ブロックの、アルバニアのファストフードの店。品書きにスフラチェ（330レク）・鶏肉のビュレク（350レク）・ジロ。",
                       s("wv", "wmrchicken")),
    "someg": store("someg", "ソメグ ドン・ボスコ通り店（菓子とパン）", "Someg Don Bosko", "west", "someg2",
                   "菓子とパンの店。品書きにバクラヴァ（150レク）・カダイフ（110レク）。",
                   s("wsomeg")),
    "artisti": store("artisti", "アルティスティ（ピザとカフェ）", "Artisti Tiranë", "east", "artisti",
                     "エルバサン通りのピザとカフェの店。品書きにトリレチェ（250レク）。",
                     s("wartisti")),
    "quickbite": store("quickbite", "クイック・バイト（食堂）", "Quick Bite Tiranë", "west", "quickbite",
                       "日替わりのスープと煮込みの食堂。品書きにタスケバプ（350レク）・家のコフテとピラフ（500レク）。",
                       s("wquick")),
    "mulliri": store("mulliri", "ムリリ・イ・ヴィエテル（コーヒーの店）", "Mulliri i Vjetër", "skanderbeg", "mulliri",
                     "アルバニアのコーヒーの店。品書きにトルココーヒーの粉（100gで140レク）と、街の名前の缶（850レク）・揚げ菓子ペトゥラ（160レク）。",
                     s("wmulliri") + osm("mulliri")),
    "panorama": store("panorama", "パノラマ（クルヤ城のそばのレストラン）", "Panorama Krujë", "kruja", "panorama",
                      "クルヤ城のそばの店。村の鶏の料理と甘い米の菓子カブニを出し、セイヨウサンシュユとブラックベリーの地元のラキも飲める。",
                      s("wvkruja")),
    "krujabazaar": store("krujabazaar", "クルヤの古いバザール", "Pazari i Krujës", "kruja", "krujabazaar",
                         "城の入口へ続く石畳の古いバザール。毎日7時から23時まで。じゅうたん・手作りのフェルトの品・民族衣装の古着・鷲の旗のみやげ。安いみやげは100レクから。",
                         s("wvkruja")),
}

# ------------------------------------------------------------------ 見たいもの
see = [
    {"key": "skanderbeg", "town": "tirana", "name": "スカンデルベグ広場", "local": loc("Sheshi Skënderbej", "Sheshi Skenderbej", "sq"),
     "rank": 1, "what": t("街のまん中の広場で、広さはおよそ4万平方メートル。国の英雄スカンデルベグの騎馬像が立つ。まわりにエトヘム・ベイ・モスク・時計塔・国立歴史博物館・オペラの建物が並ぶ。", "sq"),
     "went": False, **at("skanderbeg"), "info": [], "maps": maps("Sheshi Skënderbej"), "links": {"todo": ["bunkart"]},
     "photo": photo("skanderbeg", "スカンデルベグ広場。広い石の広場の先に騎馬像と建物")},
    {"key": "ethem", "town": "tirana", "name": "エトヘム・ベイ・モスク", "local": loc("Xhamia e Et'hem Beut", "Xhamia e Ethem Beut", "ethem"),
     "rank": 1, "what": t("木や滝や橋を描いた、柱廊の外と中のフレスコ画で知られるモスク。共産主義の時代は閉じられ、1991年に許しの無いまま1万人が集まって礼拝が戻った。1821年にできた。", "ethem", "wv"),
     "went": False, **at("ethem"),
     "info": [{"label": "見学", "text": "毎日見学できるが、礼拝の時間は入れない。奥の部屋は靴を脱ぐ", "src": s("ethem")}],
     "maps": maps("Xhamia e Et'hem Beut"), "photo": photo("ethem", "エトヘム・ベイ・モスクと隣の時計塔")},
    {"key": "clock", "town": "tirana", "name": "時計塔", "local": loc("Kulla e Sahatit", "Kulla e Sahatit", "clock"),
     "rank": 2, "what": t("エトヘム・ベイ・モスクの隣に立つ、オスマン帝国の時代の塔。1822年にできたとも、1822年に建て始めて1830年にできたとも伝わる。街の古い建物の1つ。", "clock", "wv"),
     "went": False, **at("clock"), "info": [], "maps": maps("Kulla e Sahatit"),
     "photo": photo("clock", "石を積んだ四角い時計塔")},
    {"key": "bunkart2", "town": "tirana", "name": "バンクアート2", "local": loc("Bunk'Art 2", "Bunk'Art 2", "wv"),
     "rank": 1, "what": t("旧内務省の下の、共産主義の時代のトーチカと地下道を使った博物館。20世紀のアルバニアの警察と秘密警察の役目を見せる。", "wv"),
     "went": False, **at("bunkart2"), "info": [], "maps": maps("Bunk'Art 2"), "links": {"todo": ["bunkart"]},
     "photo": photo("bunkart2", "バンクアート2の地下の展示室")},
    {"key": "bunkart1", "town": "tirana", "name": "バンクアート1", "local": loc("Bunk'Art 1", "Bunk'Art 1", "wv"),
     "rank": 2, "what": t("街の外れの、冷戦の時代の大きな核シェルターを歴史と現代美術の博物館にしたもの。1970年代に国の指導者たちのために造られ、地下の何階にもわたって約3,000平方メートルある。", "wv"),
     "went": False, **at("bunkart1"), "info": [], "maps": maps("Bunk'Art 1"), "links": {"todo": ["bunkart"]},
     "photo": photo("bunkart1", "バンクアート1の展示。第一次世界大戦の馬のガスマスク")},
    {"key": "pyramid", "town": "tirana", "name": "ティラナのピラミッド", "local": loc("Piramida e Tiranës", "Piramida e Tiranes", "pyr"),
     "rank": 1, "what": t("1988年にエンヴェル・ホッジャの記念館として開いた建物。1991年からは会議場、1999年のコソボ紛争ではNATOの拠点になった。オランダの設計事務所MVRDVが直し、2023年に若者のITの学びの場として開いた。", "pyr"),
     "went": False, **at("pyramid"), "info": [], "maps": maps("Piramida e Tiranës"), "links": {"todo": ["pyramid"]},
     "photo": photo("pyramid", "階段のついた白いティラナのピラミッド")},
    {"key": "leaves", "town": "tirana", "name": "葉の館（秘密警察の博物館）", "local": loc("Shtëpia me Gjethe", "Shtepia me Gjethe", "mss"),
     "rank": 2, "what": t("共産主義の時代に秘密警察シグリミの本部だった建物で、2017年5月23日に博物館として開いた。見張られ、捕らえられ、罰せられた人たちにささげた博物館。", "mss"),
     "went": False, **at("leaves"), "info": [], "maps": maps("Shtëpia me Gjethe"),
     "photo": photo("leaves", "つたの葉に覆われた葉の館の建物")},
    {"key": "cathedral", "town": "tirana", "name": "キリスト復活大聖堂", "local": loc("Katedralja Ngjallja e Krishtit", "Katedralja Ngjallja e Krishtit", "cath"),
     "rank": 2, "what": t("アルバニア正教会の大聖堂で、バルカンの正教会の教会でも大きな1つとされる。2012年6月24日に開いた。", "cath"),
     "went": False, **at("cathedral"), "info": [], "maps": maps("Katedralja Ngjallja e Krishtit"),
     "photo": photo("cathedral", "丸屋根と鐘楼のキリスト復活大聖堂")},
    {"key": "namazgah", "town": "tirana", "name": "ナマズガー・モスク（ティラナの大モスク）", "local": loc("Xhamia e Namazgjasë", "Xhamia e Namazgjase", "namaz"),
     "rank": 2, "what": t("1万人が祈れる、バルカンでいちばん大きいモスク。2015年に建て始め、2024年10月10日に開いた。", "namaz"),
     "went": False, **at("namazgah"), "info": [], "maps": maps("Xhamia e Namazgjasë"),
     "photo": photo("namazgah", "4本のミナレットが立つナマズガー・モスク")},
    {"key": "blloku", "town": "tirana", "name": "ブロック", "local": loc("Blloku", "Blloku", "blloku"),
     "rank": 2, "what": t("共産主義の時代は政治局の人たちだけが住み、ふつうの人は入れなかった一帯。いまはブティックやレストラン、バー、カフェが並ぶ。エンヴェル・ホッジャの家もここに残る。", "blloku", "wv"),
     "went": False, **at("blloku"), "info": [], "maps": maps("Blloku"), "links": {"todo": ["cafe"]},
     "photo": photo("blloku", "ブロックの通り。並木と建物のあいだのカフェ")},
    {"key": "lake", "town": "tirana", "name": "グランドパーク（人造湖の公園）", "local": loc("Parku i Madh", "Parku i Madh", "park"),
     "rank": 2, "what": t("街の南の、人造湖を囲む289ヘクタールの公園。聖プロコピウス教会や大統領の館もある。朝の散歩や走る人が多い。南の端に動物園と植物園。", "park"),
     "went": False, **at("lake"), "info": [], "maps": maps("Parku i Madh"),
     "photo": photo("lake", "グランドパークの人造湖と、まわりの木")},
    {"key": "dajti", "town": "tirana", "name": "ダイティ山とロープウェイ（ダイティ・エクスプレス）", "local": loc("Dajti Ekspres", "Dajti Ekspres", "dajti"),
     "rank": 1, "what": t("街の東の山へ上るロープウェイ。上の駅まで約15分。山の上にはレストランやミニゴルフ、アドベンチャーパークがある。", "dajtifaq", "dajti"),
     "went": False, **at("dajti"),
     "info": [{"label": "休み", "text": "火曜日が休み（祝日なら動く）", "src": s("dajti")},
              {"label": "行きかた", "text": "時計塔から青いポルチェラン行きのバスで終点へ。坂を少し上ると乗り場", "src": s("dajtigo")}],
     "maps": maps("Dajti Ekspres"), "links": {"todo": ["dajti"]},
     "photo": photo("dajti", "森の上を行くダイティ・エクスプレスのゴンドラ")},
    {"key": "pazari", "town": "tirana", "name": "パザリ・イ・リ（新しいバザール）", "local": loc("Pazari i Ri", "Pazari i Ri", "pazar"),
     "rank": 2, "what": t("中心の大通りの東の市場の一帯。1931年に古いバザールの跡に作られ、2017年にすっかり作り直された。古いココノジ・モスクがある。", "pazar"),
     "went": False, **at("pazari"), "info": [], "maps": maps("Pazari i Ri"),
     "photo": photo("pazari", "パザリ・イ・リの市場。屋根の下に並ぶ店")},
    {"key": "tanners", "town": "tirana", "name": "なめし革職人の橋", "local": loc("Ura e Tabakëve", "Ura e Tabakeve", "tann"),
     "rank": 3, "what": t("18世紀のオスマン帝国の時代の石の歩道橋。東の山あいから家畜と作物を運ぶ道の一部で、肉屋となめし革職人の店のそばで川を渡っていた。1990年代に歩道橋として直した。", "tann"),
     "went": False, **at("tanners"), "info": [], "maps": maps("Ura e Tabakëve"),
     "photo": photo("tanners", "石のアーチのなめし革職人の橋")},
    {"key": "postbllok", "town": "tirana", "name": "ポストブロック（共産主義の記念碑）", "local": loc("Postbllok", "Postbllok", "wv"),
     "rank": 3, "what": {"text": "ブロックの入口の角にある、共産主義の時代を思い出すための記念碑。トーチカとベルリンの壁のかけら、スパチ政治犯収容所の柱を置く。", "src": osm("postbllok") + s("wv")},
     "went": False, **at("postbllok"), "info": [], "maps": maps("Postbllok"),
     "photo": photo("postbllok", "ポストブロックに置かれたコンクリートのトーチカ")},
    {"key": "mosaic", "town": "tirana", "name": "ティラナのモザイク", "local": loc("Mozaiku i Tiranës", "Mozaiku i Tiranes", "mosaic"),
     "rank": 3, "what": t("3世紀のローマの家の跡とされ、5〜6世紀にまわりに教会が建った。鳥や魚の模様の床のモザイクが残る。市内で唯一の遺跡。", "mosaic"),
     "went": False, **at("mosaic"), "info": [], "maps": maps("Mozaiku i Tiranës"),
     "photo": photo("mosaic", "ガラスの屋根の下に見せている、ティラナのモザイクの床")},
    {"key": "teresa", "town": "tirana", "name": "マザー・テレサ広場", "local": loc("Sheshi Nënë Tereza", "Sheshi Nene Tereza", "wv"),
     "rank": 3, "what": t("大通りの南の端の広場。ティラナ大学・考古学研究所・芸術大学・国立競技場の建物が囲む。", "wv"),
     "went": False, **at("teresa"), "info": [], "maps": maps("Sheshi Nënë Tereza"),
     "photo": photo("teresa", "ティラナ大学の建物と、前に広がるマザー・テレサ広場")},
    {"key": "motheralbania", "town": "tirana", "name": "母なるアルバニア像（国の殉教者墓地）", "local": loc("Nëna Shqipëri", "Nena Shqiperi", "wv"),
     "rank": 3, "what": t("第二次世界大戦でティラナのために戦った900人のパルチザンが眠る墓地。1972年にできた高さ12メートルの母なるアルバニア像が立つ。", "wv"),
     "went": False, **at("motheralbania"), "info": [], "maps": maps("Nëna Shqipëri"),
     "photo": photo("motheralbania", "墓地の丘に立つ母なるアルバニア像")},
    {"key": "petrela", "town": "tirana", "name": "ペトレラ城", "local": loc("Kalaja e Petrelës", "Kalaja e Petreles", "petr"),
     "rank": 3, "what": t("ティラナの南の岩山に立つ城。6世紀に東ローマのユスティニアヌス1世が建てたのが始まりで、いまの建物は15世紀。スカンデルベグの時代はその妹ママイツァが守った。城の中にレストランがある。", "petr", "wv"),
     "went": False, **at("petrela"), "info": [], "maps": maps("Kalaja e Petrelës"),
     "photo": photo("petrela", "丘の上のペトレラ城の石の塔")},
    {"key": "kruja", "town": "kruja", "name": "クルヤ城", "local": loc("Kalaja e Krujës", "Kalaja e Krujes", "krujac"),
     "rank": 2, "what": t("スカンデルベグがオスマン帝国に立ち向かった拠点の城。中にベクタシュ派の修道場、スカンデルベグ博物館、モスクの跡と塔、民族学博物館、ハマム（浴場）がある。", "krujac"),
     "went": False, **at("kruja"), "info": [], "maps": maps("Kalaja e Krujës", "kruja"), "links": {"todo": ["kruja"]},
     "photo": photo("kruja", "山の斜面に立つクルヤ城の石の塔")},
    {"key": "skmuseum", "town": "kruja", "name": "スカンデルベグ博物館", "local": loc("Muzeu Kombëtar Gjergj Kastrioti Skënderbeu", "Muzeu Kombetar Gjergj Kastrioti Skenderbeu", "skm"),
     "rank": 2, "what": t("クルヤ城の中の、国の英雄スカンデルベグの博物館。1982年11月1日に開いた。昔の石の塔の家にならった形で、設計の1人はエンヴェル・ホッジャの娘プランヴェラ。", "skm"),
     "went": False, **at("skmuseum"),
     "info": [{"label": "入場料", "text": "500レク", "src": s("wvkruja")}],
     "maps": maps("Muzeu Skënderbeu Krujë", "kruja"), "links": {"todo": ["kruja"]},
     "photo": photo("skmuseum", "石の壁と塔の形のスカンデルベグ博物館")},
    {"key": "krujabazaar", "town": "kruja", "name": "クルヤの古いバザール", "local": loc("Pazari i Vjetër", "Pazari i Vjeter", "wvkruja"),
     "rank": 2, "what": t("17世紀からの古いバザールで、地元ではデレジクと呼ぶ。市役所のそばから城の門まで、かつては200ほどの店が並んだ。", "wvkruja"),
     "went": False, **at("krujabazaar"),
     "info": [{"label": "開いている時間", "text": "毎日7時〜23時", "src": s("wvkruja")}],
     "maps": maps("Pazari i Krujës", "kruja"), "links": {"todo": ["kruja"]},
     "photo": photo("krujabazaar", "クルヤの古いバザールの、みやげの並ぶ木の店")},
    {"key": "berat", "town": "berat", "name": "ベラト（千の窓の町）", "local": loc("Berat", "Berat", "wvberat"),
     "rank": 2, "what": t("白い壁にたくさんの窓が並ぶ家々から「千の窓の町」と呼ばれる。オスマン帝国と東ローマの建物が残り、2008年にユネスコの世界遺産になった。ティラナの南70km。", "wvberat", "bera"),
     "went": False, **at("mangalem"), "info": [],
     "maps": maps("Mangalem Berat", "berat"), "links": {"todo": ["berat"]},
     "photo": photo("berat", "斜面に重なる白い家と窓のマンガレム地区")},
    {"key": "durres", "town": "durres", "name": "ドゥラスの円形劇場", "local": loc("Amfiteatri i Durrësit", "Amfiteatri i Durresit", "amph"),
     "rank": 3, "what": t("2世紀にトラヤヌス帝の時代に建て始めたローマの円形劇場。バルカン半島でいちばん大きく、2万人が入れた。1966年の終わりに見つかった。", "amph"),
     "went": False, **at("durres"), "info": [],
     "maps": maps("Amfiteatri i Durrësit", "durres"),
     "photo": photo("durres", "ドゥラスの円形劇場の石のアーチと客席の跡")},
]

# ------------------------------------------------------------------ やりたいこと
todos = [
    todo("bunkart", "核シェルターの博物館に潜りたい！", "冷戦の時代に掘った地下の部屋を歩く", {
        "what": [t("共産主義の時代の地下のシェルターを使った博物館、バンクアートを歩く。", "wv")],
        "why": [t("エンヴェル・ホッジャの政権は、1960〜80年代に国じゅうで17万を超えるトーチカを造った。", "bunkers"),
                t("バンクアート1は1970年代に国の指導者たちのために造った核シェルターで、地下の何階にもわたって約3,000平方メートルある。", "wv"),
                t("バンクアート2は旧内務省の下のシェルターと地下道で、警察と秘密警察の歴史を見せる。", "wv")],
        "how": [t("バンクアート2はスカンデルベグ広場のすぐ東。", "wv"),
                {"text": "バンクアート1は、ダイティ山のロープウェイの乗り場のすぐ北にある。", "src": osm("bunkart1") + osm("dajti")}],
        "route": [{"text": "バンクアート1とダイティ・エクスプレスは近いので、同じ日に回せる。", "src": osm("bunkart1") + osm("dajti")}],
    }, link_see=["bunkart2", "bunkart1"], ph="do"),
    todo("pyramid", "ピラミッドの上に登りたい！", "独裁者の記念館が若者の学びの場に", {
        "what": [t("大通りに立つティラナのピラミッドの、外の階段を上る。", "pyr", "wv")],
        "why": [t("1988年にエンヴェル・ホッジャの記念館として開いた。設計にはホッジャの娘が加わった。", "pyr", "wv"),
                t("1991年からは会議場、1999年のコソボ紛争ではNATOの拠点になった。", "pyr"),
                t("オランダの設計事務所MVRDVが、もとのコンクリートの形を残して直し、段々の階段と明かり窓を足した。2023年に開いた。", "pyr")],
        "how": [t("殉教者大通り沿い。スカンデルベグ広場から南へ歩ける。", "pyr", "wv")],
        "time": [t("上れるのは明るいあいだ。", "wv")],
    }, link_see=["pyramid"], ph="do"),
    todo("dajti", "ロープウェイでダイティ山へ行きたい！", "15分の空中散歩で街を見下ろす", {
        "what": [t("ロープウェイのダイティ・エクスプレスで、街の東のダイティ山へ上る。", "dajtifaq")],
        "why": [t("国でいちばん行きやすい山で、街の人は羊の丸焼きの昼ごはんに上る。", "wv")],
        "how": [t("時計塔から出る青いポルチェラン行きのバスが、いちばん速くて乗り換えも無い。終点から坂を少し上ると乗り場。", "dajtigo"),
                t("バスは5時半から24時まで、5〜20分おき。", "dajtigo")],
        "time": [t("上の駅まで約15分。火曜日が休み（祝日なら動く）。", "dajtifaq", "dajti")],
        "money": [t("店と決めたタクシーの「メル・タクシー」なら、中心から乗り場まで片道750レク。", "dajtigo")],
        "tips": [t("切符は下の駅でだけ買える。祝日などは並ぶので、9時から11時に着くのがよい。", "dajti"),
                 t("切符は買った日だけ使える。", "dajti")],
    }, link_see=["dajti"], ph="do"),
    todo("byrek", "焼きたてのビュレクを食べたい！", "ほうれん草やチーズを薄い生地で包むパイ", {
        "what": [t("アルバニアのパイ、ビュレクを食べる。", "borek", "wval")],
        "why": [t("手でのばした薄い生地を何枚も重ねて焼く。屋台の店「ビュレクトレ」は小さな三角に包んで売る。", "borek"),
                t("ティラナのあたりは、肉・ほうれん草・チーズの詰め物が多い。", "wval")],
        "how": [t("ブロックのミスター・チキンの品書きに、鶏肉のビュレクがある。", "wmrchicken")],
        "money": [t("ミスター・チキンの鶏肉のビュレクは350レク（Wolt の配達の品書き）。", "wmrchicken")],
        "tips": [t("詰め物は、塩気のある凝乳のチーズ（ギゼ）、ひき肉と玉ねぎ、ほうれん草と卵がよくある。", "borek")],
    }, link_eat=["byrek"], ph="do"),
    todo("fergese", "名物のフェルゲセを食べたい！", "ピーマンとチーズの、ティラナ生まれの焼きもの", {
        "what": [t("ティラナ生まれの郷土料理、フェルゲセを食べる。", "wval")],
        "why": [t("ピーマン・トマト・玉ねぎ・にんにくと塩気のある凝乳のチーズ（ギゼ）を、オリーブオイルで煮てから焼く。", "ferg"),
                t("チーズの代わりにレバーを入れる作りは「フェルゲセ・ティラネ」と呼ぶ。", "ferg")],
        "how": [t("テク・ズガラ・エ・ティロネスとティミ・キング・ピルスの品書きにある。", "wzgara", "wtymi")],
        "money": [t("テク・ズガラ・エ・ティロネスで430レク、ティミ・キング・ピルスで420レク（Wolt の配達の品書き）。", "wzgara", "wtymi")],
        "tips": [t("レバーを足したものはタヴェ・ゼウと呼ぶ。同じ2軒の品書きにある（550レク・540レク）。", "wval", "wzgara", "wtymi")],
    }, link_eat=["fergese", "tave-dheu"], ph="do"),
    todo("cafe", "ブロックのカフェでくつろぎたい！", "カフェの数は人口あたり世界一とされる国", {
        "what": [t("ブロックのテラスのカフェで、エスプレッソやマキアートを飲む。", "blloku", "cuis")],
        "why": [t("2016年に、人口あたりのカフェの数でスペインを抜いて世界一になった。10万人あたり654軒。", "cuis"),
                t("ブロックは共産主義の時代、政治局の人たちだけが住み、ふつうの人は入れなかった。", "blloku")],
        "how": [t("ブロックはイスマイル・チェマリ通りとそのまわりの通り。", "wv")],
        "tips": [t("アルバニアではエスプレッソ・カプチーノ・マキアート・トルココーヒーがよく飲まれる。", "cuis"),
                 t("チップの習慣は無い。都会の店なら端数を切り上げる程度。", "wval")],
    }, link_see=["blloku"], link_eat=["kafe"], ph="do"),
    todo("kruja", "英雄の城クルヤへ日帰りしたい！", "スカンデルベグが戦った山の上の城とバザール", {
        "what": [t("スカンデルベグの城があるクルヤへ日帰りで行き、城と博物館とバザールを歩く。", "wvkruja", "krujac")],
        "why": [t("クルヤ城は、15世紀にスカンデルベグがオスマン帝国に立ち向かった拠点。", "krujac", "skb"),
                t("城へ続く古いバザールは17世紀から。じゅうたんや手作りのフェルトの品、民族衣装の古着を売る。", "wvkruja")],
        "how": [t("ティラナの北バスターミナルから、7時から18時までバスかミニバスが1時間おき。約45分。", "wvkruja")],
        "money": [t("スカンデルベグ博物館は500レク。バザールの安いみやげは100レクから。", "wvkruja")],
        "time": [t("バザールは毎日7時から23時まで。", "wvkruja")],
    }, link_see=["kruja", "skmuseum", "krujabazaar"], ph="do", town="kruja"),
    todo("berat", "千の窓の町ベラトへ日帰りしたい！", "白い壁に窓が重なる世界遺産の町", {
        "what": [t("「千の窓の町」と呼ばれるベラトへ、日帰りで行く。", "wvberat")],
        "why": [t("白い壁にたくさんの窓が並ぶ家々が、丘の斜面に重なって見える。", "wvberat"),
                t("2008年にユネスコの世界遺産になった。オスマン帝国と東ローマの建物が残る。", "bera", "wvberat"),
                t("川の東の丘の上に城があり、城の中も人の住む町。", "wvberat")],
        "how": [t("ティラナの南70km。", "wvberat")],
        "route": [t("イスラム教徒の多かったマンガレム地区と、キリスト教徒の多かったゴリツァ地区が、川をはさんで向き合う。", "wvberat")],
    }, link_see=["berat"], ph="do", town="berat"),
]

# ------------------------------------------------------------------ 食べたいもの
eat_items = [
    dish("fergese", "フェルゲセ（ピーマンとチーズの焼きもの）", "Fërgesë", ["local"], False, False,
         t("焼いたチーズ・野菜・卵の料理で、ティラナ生まれ。ピーマン・トマト・玉ねぎと塩気のある凝乳のチーズを煮てから焼く。", "wval", "ferg"), ["zgara", "tymi"]),
    dish("tave-dheu", "タヴェ・ゼウ（レバー入りのフェルゲセ）", "Tavë dheu", ["local"], False, None,
         t("フェルゲセにレバーを足したもの。フェルゲセ・メ・メルチとも呼ぶ。", "wval"), ["zgara", "tymi"],
         pork_note=t("足すレバーが何の肉のものかは、品書きに書かれていない。", "wzgara", "wtymi")),
    dish("tave-kosi", "タヴェ・コシ（羊肉のヨーグルト焼き）", "Tavë kosi", ["local"], False, False,
         t("羊肉と米に、ヨーグルト・卵・バター・小麦粉を合わせてかけ、窯で焼く。エルバサン生まれとされ、国の料理の1つ。", "tave", "wval")),
    dish("tasqebap", "タスケバプ（羊肉の煮込み）", "Tasqebap", ["local"], False, False,
         t("羊肉とトマトと玉ねぎの煮込み。夕食にはこうした煮込みがよく付く。", "wval"), ["quickbite"]),
    dish("qofte", "コフテ（肉団子）", "Qofte", ["local", "quick"], False, None,
         t("ひき肉と香草とスパイスの肉団子。サラダやパン、ご飯を添えて昼か夜に食べる。「家の（シュテピエ）」と書いた作りもある。", "wval", "cuis"), ["quickbite", "tymi"],
         pork_note=t("ひき肉の種類は品書きで違う。ティミ・キング・ピルスの品書きには、パンチェッタを合わせた鶏のコフテもある。", "wtymi")),
    dish("speca", "スペツァ・テ・ムブシュラ（詰め物のピーマン）", "Speca të mbushura", ["local"], False, False,
         t("ピーマンにチーズを詰めて焼く。", "wval"), ["zgara"]),
    dish("japrak", "ヤプラク（ぶどうの葉の包み）", "Japrak", ["local"], False, False,
         t("ぶどうの葉で、ひき肉と米と香草を包んで煮る。羊肉を入れない作りもある。", "wval", "cuis")),
    dish("flija", "フリア（重ねたクレープ）", "Flija", ["local"], False, False,
         t("クレープのような生地を何層も重ね、クリームを塗りながら焼く。北の地方とコソボの料理で、太陽の形に焼く。", "flia", "wval")),
    dish("djathe", "ジャテ・イ・バルデ（白いチーズ）", "Djathë i bardhë", ["local"], False, False,
         t("白くてやわらかい、フェタに似た若いチーズ。焼いても出す。", "wval"), ["tymi", "zgara"]),
    dish("byrek", "ビュレク（薄い生地のパイ）", "Byrek", ["local", "quick"], False, None,
         t("手でのばした薄い生地を重ねて焼くパイ。ティラナのあたりは肉・ほうれん草・チーズの詰め物が多い。", "borek", "wval"), ["mrchicken"],
         pork_note=t("詰め物は、チーズ・ひき肉と玉ねぎ・ほうれん草と卵など、作りで違う。", "borek")),
    dish("sufllaqe", "スフラチェ（ピタパンの包み）", "Sufllaqe", ["quick"], False, None,
         t("街の小さな店や屋台で、ドネルやジロと並んで売っている包みもの。", "wv"), ["mrchicken"],
         pork_note=t("肉の種類を書かない品書きがある。ミスター・チキンの品書きには鶏肉のジロ（ジロ・プレ）がある。", "wmrchicken")),
    dish("petulla", "ペトゥラ（揚げパン）", "Petulla", ["quick", "sweets"], False, False,
         t("小麦粉かそば粉の生地を揚げたもの。いちじくのジャムや蜂蜜、フェタを付けて、家の朝ごはんに食べる。", "wval", "cuis"), ["mulliri"]),
    dish("bakllava", "バクラヴァ（ナッツの層の菓子）", "Bakllava", ["sweets"], False, False,
         t("人気の菓子で、大みそかには必ず作る。", "wval", "bakl"), ["someg"]),
    dish("kadaif", "カダイフ（細い麺の菓子）", "Kadaif", ["sweets"], False, False,
         t("細い麺のような生地にくるみかピスタチオを包み、シロップで甘くする。バクラヴァと並べて出すこともある。", "cuis"), ["someg"]),
    dish("trilece", "トリレチェ（3種のミルクのケーキ）", "Trileçe", ["sweets"], False, False,
         t("軽いスポンジに3種類のミルクをしみこませたケーキ。上にキャラメルをのせることが多い。", "tril"), ["artisti"]),
    dish("kabuni", "カブニ（甘い米の菓子）", "Kabuni", ["sweets"], False, False,
         t("米を揚げて、干しぶどう・クローブ・シナモンで甘くした菓子。冷やして出す。", "wval", "cuis"), ["panorama"]),
    dish("ballokume", "バロクメ（エルバサンのクッキー）", "Ballokume", ["sweets"], False, False,
         t("中世のエルバサンで生まれたクッキー。毎年3月の祝日「夏の日」に作る。", "cuis")),
    dish("kafe", "アルバニアのコーヒー（エスプレッソ・マキアート）", "Kafe", ["drinks"], False, False,
         t("エスプレッソ・カプチーノ・マキアートのほか、トルココーヒーもよく飲む。2016年に人口あたりのカフェの数が世界一になった。", "cuis")),
    dish("caj-mali", "チャイ・マリ（山のお茶）", "Çaj mali", ["drinks"], False, False,
         t("山に生えるシデリティスの花と茎のお茶。蜂蜜とレモンを入れて飲むことが多い。", "wval", "cuis")),
    dish("dhalle", "ザッレ（ヨーグルトの飲み物）", "Dhallë", ["drinks"], False, False,
         t("ヨーグルトを水か牛乳でのばした飲み物。夏によく飲み、塩を入れることもある。", "cuis")),
    dish("boza", "ボザ（とうもろこしの甘い飲み物）", "Boza", ["drinks"], False, False,
         t("とうもろこしと小麦の、甘い麦芽の飲み物。お菓子と一緒によく飲む。", "wval", "cuis")),
    dish("raki", "ラキ（果実の蒸留酒）", "Raki", ["drinks"], True, False,
         t("アルバニアでいちばん飲まれる蒸留酒。ぶどう・すもも・ブラックベリーのものが多い。町や家で作る。", "cuis", "wval"),
         # パノラマの札には結ばない: 札の品が「カブニ」「ラキ」の短い2つだけになり、ラキの 50px に広げた押しどころが
         # カブニに食い込む（reachwatch 2026-11-23）。どこで飲めるかは下の note が言う。ラキはどこでも飲めるので、
         # 20km 先の1軒を「どこで」にするより、カブニ（そこで出す菓子）だけを札にするほうが読み手にも合う
         note=t("クルヤのパノラマでは、セイヨウサンシュユとブラックベリーの地元のラキが飲める。", "wvkruja")),
    dish("birra", "コルチャのビール", "Birra Korça", ["drinks"], True, False,
         t("1928年に南東の町コルチャで始まったビールの会社。国で3番目に大きい。", "birra"), ["zgara", "tymi"]),
    dish("vere", "アルバニアワイン", "Verë", ["drinks"], True, False,
         t("ワインを飲む伝統の国で、食事の席で少しずつ飲む。土地のぶどうの、甘めのワインが知られる。", "cuis")),
]

buy_items = [
    {"key": "felt", "name": "手作りのフェルトの品（帽子チェレシェ・室内ばき）", "local": loc("Qeleshe", "Qeleshe", "qel"),
     "what": t("アルバニアの人がかぶってきた、白くてつばの無いフェルトの帽子チェレシェ。クルヤでは羊の毛を弓のような道具でたたいて固めて作る。クルヤのバザールはフェルトの室内ばきも売る。", "qel", "wvkruja"),
     "alcohol": False, "stores": [STORES["krujabazaar"]], "went": False},
    {"key": "carpet", "name": "手織りのじゅうたん", "local": loc("Qilim", "Qilim", "wvkruja"),
     "what": t("クルヤの古いバザールで売る手作りのじゅうたん。安いみやげより値が張る。", "wvkruja"),
     "alcohol": False, "stores": [STORES["krujabazaar"]], "went": False},
    {"key": "eagle", "name": "双頭の鷲のみやげ", "local": loc("Shqiponja", "Shqiponja", "wvkruja"),
     "what": t("赤い地に鷲を描いた「アルバニア」のみやげ。クルヤのバザールにたくさん並ぶ。", "wvkruja"),
     "alcohol": False, "stores": [STORES["krujabazaar"]], "went": False},
    {"key": "costume", "name": "民族衣装と古道具", "local": loc("Antikitete", "Antikitete", "wvkruja"),
     "what": t("クルヤの古いバザールには、いろいろな民族衣装を含む本物の古道具がある。楽器はティラナで買うより高い。", "wvkruja"),
     "alcohol": False, "stores": [STORES["krujabazaar"]], "went": False},
    {"key": "coffee", "name": "トルココーヒーの缶", "local": loc("Kafe turke", "Kafe turke", "wmulliri"),
     "what": t("トルココーヒーはアルバニアでもよく飲まれる。コーヒーの店ムリリは、ティラナ・ドゥラス・ヴロラ・シュコドラの名前の缶（850レク）と、100gの粉（140レク）を売る。", "cuis", "wmulliri"),
     "alcohol": False, "stores": [STORES["mulliri"]], "went": False},
    {"key": "bunker", "name": "トーチカの形の灰皿", "local": loc("Bunker", "Bunker", "wval"),
     "what": t("アラバスター（雪花石膏）で作ったトーチカの形の灰皿は、ラキと並ぶアルバニアのみやげ。国じゅうに造られたトーチカの形。", "wval", "bunkers"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "caj-mali", "name": "山のお茶（チャイ・マリ）の乾いた葉", "local": loc("Çaj mali", "Caj mali", "wval"),
     "what": t("シデリティスの花と茎を干したもので、たいていの市場で買える。アルバニアの人がいちばん飲むお茶。", "wval", "cuis"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "olive", "name": "アルバニアのオリーブオイル", "local": loc("Vaj ulliri", "Vaj ulliri", "cuis"),
     "what": t("アルバニアの料理でいちばん古く、いちばん使われる油。古代から作られている。", "cuis"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "raki", "name": "ラキの瓶", "local": loc("Raki", "Raki", "wval"),
     "what": t("アルバニアのみやげの定番。いちばん飲まれる蒸留酒で、ぶどう・すもも・ブラックベリーのものが多い。", "wval", "cuis"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "wine", "name": "アルバニアワインの瓶", "local": loc("Verë", "Vere", "cuis"),
     "what": t("6,000年前までさかのぼるとされるワインの国。土地のぶどうの甘めのワインが知られる。", "cuis"),
     "alcohol": True, "stores": [], "went": False},
]

# ------------------------------------------------------------------ どんな街・地区
P = {
    "skanderbeg": [[41.3300, 19.8140], [41.3300, 19.8222], [41.3280, 19.8232], [41.3272, 19.8275], [41.3245, 19.8275],
                   [41.3245, 19.8150], [41.3270, 19.8130]],
    "pazari": [[41.3328, 19.8228], [41.3328, 19.8275], [41.3305, 19.8290], [41.3286, 19.8268], [41.3290, 19.8236]],
    "blloku": [[41.3240, 19.8120], [41.3240, 19.8228], [41.3215, 19.8232], [41.3175, 19.8225], [41.3170, 19.8150], [41.3195, 19.8115]],
}

areas = [
    {"key": "skanderbeg", "name": "スカンデルベグ広場周辺", "local": loc("Sheshi Skënderbej", "Sheshi Skenderbej", "sq"),
     "tone": t("英雄の騎馬像の立つ広場のまわりに、モスクと時計塔、オペラの建物、博物館が集まる街のまん中。", "sq"),
     "center": at("skanderbeg"),
     "range": {"polygon": P["skanderbeg"], "how": "スカンデルベグ広場のまわりに、エトヘム・ベイ・モスク・バンクアート2・葉の館・キリスト復活大聖堂・なめし革職人の橋を囲んだおおよその範囲",
               "src": osm("skanderbeg") + osm("leaves") + osm("tanners")},
     "landmarks": [lm("ethem", "エトヘム・ベイ・モスク", "Xhamia e Et'hem Beut"), lm("bunkart2", "バンクアート2", "Bunk'Art 2")],
     "went": False,
     "name_src": [{"name": SRC["veltra"][0], "url": SRC["veltra"][1], "seen": SEEN, "words": "スカンデルベグ広場（目印＋周辺。docs/guide-copy.md 5章の2）"},
                  {"name": SRC["veltra2"][0], "url": SRC["veltra2"][1], "seen": SEEN, "words": "広場は市内の中心に位置しているため、ここを基点にティラナ市…"}]},
    {"key": "pazari", "name": "パザリ・イ・リ", "local": loc("Pazari i Ri", "Pazari i Ri", "pazar"),
     "tone": t("1931年に古いバザールの跡に作られた市場の一帯。2017年に作り直され、古いココノジ・モスクが残る。", "pazar"),
     "center": at("pazari"),
     "range": {"polygon": P["pazari"], "how": "パザリ・イ・リ（市場）の点のまわりの、おおよその範囲", "src": osm("pazari")},
     "landmarks": [lm("pazari", "パザリ・イ・リの市場", "Pazari i Ri")],
     "went": False,
     "name_src": [{"name": SRC["pazar"][0], "url": SRC["pazar"][1], "seen": SEEN, "words": "New Bazaar（Pazari i Ri）。地名そのもの（docs/guide-copy.md 5章の1。スコピエのデバル・マーロと同じ形）"}]},
    {"key": "blloku", "name": "ブロック", "local": loc("Blloku", "Blloku", "blloku"),
     "tone": t("共産主義の時代は入れなかった幹部の住む一帯。いまはカフェとレストラン、バーが並ぶ。", "blloku"),
     "center": at("blloku"),
     "range": {"polygon": P["blloku"], "how": "ブロック（Blloku）の点のまわりに、ポストブロック・ピラミッド・マザー・テレサ広場を囲んだおおよその範囲",
               "src": osm("blloku") + osm("pyramid") + osm("postbllok") + osm("teresa")},
     "landmarks": [lm("pyramid", "ピラミッド", "Piramida e Tiranës"), lm("postbllok", "ポストブロック", "Postbllok")],
     "went": False,
     "name_src": [{"name": SRC["blloku"][0], "url": SRC["blloku"][1], "seen": SEEN, "words": "Ish-Blloku, commonly Blloku。地名そのもの（docs/guide-copy.md 5章の1）"},
                  {"name": SRC["wv"][0], "url": SRC["wv"][1], "seen": SEEN, "words": "Blloku or Ish-Blloku（The Block）"}]},
]

about = {
    "cards": [
        {"key": "hero", "title": "スカンデルベグ", "text": "15世紀にオスマン帝国と戦った国の英雄。街のまん中の広場に騎馬像が立ち、広場の名前にもなっている。",
         "src": s("skb", "sq")},
        {"key": "isolation", "title": "共産主義の時代", "text": "ホッジャの政権は国を自ら閉ざし、1960〜80年代に国じゅうで17万を超えるトーチカを造った。",
         "src": s("enwp", "bunkers")},
    ],
    "why_src": [
        {"name": SRC["veltra"][0], "url": SRC["veltra"][1], "seen": SEEN, "words": "見出しの1つ目が「スカンデルベグ広場」"},
        {"name": SRC["aruki"][0], "url": SRC["aruki"][1], "seen": SEEN, "words": "ティラナの見どころに「葉の館」（社会主義の時代の秘密警察の建物）"},
        {"name": SRC["impress"][0], "url": SRC["impress"][1], "seen": SEEN, "words": "「旧鎖国国家・アルバニア」"},
    ],
    "areas": areas,
}

catch = [
    {"text": "「ヨーロッパの隠れた宝石」と称えられる国の首都", "type": "型3（「愛称」と称えられる＋呼び名。ティラナそのものの愛称は日本語の頁に見つからず、国の愛称を当てた。手本「『ドナウの真珠』と称えられる歴史都市ブダペスト」）",
     "src": s("veltra2")},
    {"text": "英雄の像が見守る首都", "type": "型2（決まった動詞＋呼び名。手本「アルプスに抱かれた 中世の街 ザルツブルク」）", "src": s("sq", "veltra")},
    {"text": "ヨーロッパの秘境、アルバニアの首都へ", "type": "型5（呼びかけ。手本「光の国、スウェーデンへ」）", "src": s("veltra2")},
]

# ------------------------------------------------------------------ 基本情報
basics = {
    "summary": [
        {"key": "season", "title": "旬の季節", "text": "平年の最高気温は4月19.0℃・5月23.8℃・9月27.3℃・10月21.8℃。7〜8月は30.7℃、11月は雨が172mmといちばん多い。", "src": s("jawp")},
        {"key": "safety", "title": "治安", "text": "日本人が犯罪に巻き込まれたという情報は無い。夜の行動は控え、知らない人の誘いには乗らない。", "src": s("mofa")},
        {"key": "budget", "title": "予算", "text": "空港から広場へのバスは400レク（約780円）で30〜40分。ダイティ山の乗り場へのタクシーは片道750レク（約1,460円）。", "src": s("wvtia", "dajtigo")},
        {"key": "transit", "title": "移動", "text": "地下鉄は無く、歩くか市バスかタクシー。2024年4月から市バスの路線と時刻はGoogleマップで出る。", "src": s("wv")},
    ],
    "guide": [
        {"key": "airport", "title": "空港から市内へ", "points": [
            t("ティラナ国際空港（TIA）は街の中心から17km。", "wv"),
            t("市の空港バス（LU-NA）がスカンデルベグ広場まで、24時間・毎正時に出る。400レク（約780円）で30〜40分。現金・カード・サイトで払える。", "wvtia"),
            {"text": "空港の公式のタクシーは中心まで約2,200レク（約4,270円）で、20〜25分。電話やアプリで呼ぶ電気自動車のタクシーは1,100〜1,300レク（約2,140〜2,520円。2025年7月）。", "src": [TIA_TAXI] + s("wvtia")}]},
        {"key": "transit", "title": "市内の乗り物", "points": [
            t("地下鉄は無い。中心は歩いて回れる広さ。", "wv"),
            t("2024年4月から、市バスの路線と時刻がGoogleマップで引ける。", "wv"),
            t("ダイティ山へは、時計塔から出る青いポルチェラン行きのバス。5時半から24時まで、5〜20分おき。", "dajtigo")]},
        {"key": "pay", "title": "払いかたとチップ", "points": [
            t("通貨はレク（ALL）。1レクは約1.94円（2026年11月20日のアルバニア銀行の公式レート）。", "boa"),
            t("外国のカードでATMから引き出すと、1回500〜800レクの手数料がかかる（2026年。OTP 500・Credins 600・Raiffeisen 800レク）。", "wv"),
            t("チップの習慣は無い。都会の店なら端数を切り上げる程度。", "wval"),
            t("レクを国の外へ持ち出すことは禁じられている。", "mofa")]},
        {"key": "sim", "title": "ネットと SIM", "points": [
            t("旅行者はふつう Vodafone か One。2025年10月の時点で、Vodafone の旅行者向けのいちばん安い組み合わせは40GBで2,400レク（約4,660円）。", "wval"),
            t("空港の中の Vodafone と One の売り場は、高い組み合わせしか置いていない。", "wvtia")]},
        {"key": "safety", "title": "治安のコツ", "points": [
            t("麻薬の取引や犯罪組織があると言われるが、日本人がねらわれているという情報は無い。", "mofa"),
            t("夜の行動は控え、携帯電話などの連絡の手段を持つ。知らない人から近づかれても相手にしない。", "mofa"),
            t("車の運転は荒く、青信号でも安全とは限らない。道を渡るときは地元の人と一緒に。", "wv"),
            t("軍の施設の写真は撮れない。", "mofa")]},
        {"key": "phrases", "title": "アルバニア語のひとこと", "phrases": [
            {"local": "Përshëndetje", "roman": "pershendetje", "kana": "パルシェンデティエ", "ja": "こんにちは"},
            {"local": "Mirëdita", "roman": "mirdita", "kana": "ミルディタ", "ja": "こんにちは（日中）"},
            {"local": "Mirëmëngjes", "roman": "mirmengjes", "kana": "ミルメンジェス", "ja": "おはようございます"},
            {"local": "Faleminderit", "roman": "faleminderit", "kana": "ファレミンデリト", "ja": "ありがとう"},
            {"local": "Po", "roman": "po", "kana": "ポ", "ja": "はい"},
            {"local": "Jo", "roman": "jo", "kana": "ヨ", "ja": "いいえ"},
            {"local": "Më falni", "roman": "me falni", "kana": "マ・ファルニ", "ja": "すみません"},
            {"local": "Ju lutem", "roman": "ju lutem", "kana": "ユ・ルテム", "ja": "お願いします"},
            {"local": "Sa është kjo?", "roman": "sa eshte kjo", "kana": "サ・アシュタ・キョ？", "ja": "これはいくらですか？"},
            {"local": "Mirupafshim", "roman": "mirupafshim", "kana": "ミルパフシム", "ja": "さようなら"}],
         "phrases_src": s("wvphr")},
    ],
    "budget": {"days": [], "extras": [
        {"label": "空港バス（広場まで）", "local": "400", "yen": "780", "src": s("wvtia")},
        {"label": "空港から中心まで公式のタクシー", "local": "2,200", "yen": "4,270", "src": [TIA_TAXI]},
        {"label": "空港から中心まで電気自動車のタクシー", "local": "1,100〜1,300", "yen": "2,140〜2,520", "src": s("wvtia")},
        {"label": "中心からダイティ・エクスプレスまでタクシー", "local": "750", "yen": "1,460", "src": s("dajtigo")},
        {"label": "スカンデルベグ博物館（クルヤ）", "local": "500", "yen": "970", "src": s("wvkruja")},
        {"label": "SIM（Vodafone の旅行者向け 40GB）", "local": "2,400", "yen": "4,660", "src": s("wval")}]},
    "packing": [
        {"key": "passport", "text": "パスポート。日本の人は90日までの滞在なら査証が要らない。", "src": s("mofa")},
        {"key": "cash", "text": "少しのユーロかレクの現金。ATMの手数料が1回500〜800レクかかるので、引き出す回数は少なく。", "src": s("wv")},
        {"key": "umbrella", "text": "雨具。11月は平年172mm、12月は148mm、1月は143mmと冬に雨が多い。", "src": s("jawp")},
        {"key": "bottle", "text": "水のボトル。水道の水は避け、ミネラルウォーターがすすめられている。", "src": s("mofa")},
        {"key": "insurance", "text": "海外旅行の保険。医療の水準は低く、高い程度の治療は国の外で受けることになる。", "src": s("mofa")},
        {"key": "battery", "text": "モバイルバッテリーと明かり。電気の供給が安定せず、停電がよく起きる。", "src": s("mofa")}],
    "climate": {"where": "ティラナ（平年値）", "src": s("jawp"), "months": [
        {"month": f"{i + 1}月", "high": h, "low": lo, "rain_mm": mm} for i, (h, lo, mm) in enumerate([
            (11.6, 1.8, 143), (12.9, 2.6, 132), (15.6, 4.5, 115), (19.0, 7.9, 104), (23.8, 12.1, 103), (27.7, 15.6, 68),
            (30.7, 17.2, 42), (30.7, 16.9, 46), (27.3, 14.1, 78), (21.8, 10.1, 114), (17.1, 6.3, 172), (13.0, 3.2, 148)])]},
    "emergency": {
        "numbers": [{"no": "129", "what": "警察", "src": s("mofa")},
                    {"no": "127", "what": "救急車", "src": s("mofa")},
                    {"no": "128", "what": "消防", "src": s("mofa")}],
        "embassy": {"name": "在アルバニア日本国大使館", "exists": True, "address": "Rruga e Kavajës, Nd 50, H1, 1023 Tirana",
                    "tel": "+355-4-454-7930", "url": "https://www.al.emb-japan.go.jp/",
                    "text": "ティラナに日本の大使館がある。",
                    "src": s("mofa") + osm("embassy"), **at("embassy"), "maps": maps("Ambasada e Japonisë")},
        "water": t("水道の水は避け、ミネラルウォーターを使うのがすすめられている。", "mofa")},
    "holidays": t("11月28日は独立記念日で国の祝日。", "hol"),
    "time": {"text": "アルバニアは中央ヨーロッパ時間（UTC+1）で、日本より8時間遅い。3月の最終日曜から10月の最終日曜までは夏時間（UTC+2）で7時間遅い。",
             "src": s("tz")},
}

unknown = [
    {"what": "バンクアート1・2の入場料と、開いている曜日・時間", "why": "Wikivoyage の値段（700レク）と時間は2017年・2023年の書き込みで、公式の頁（bunkart.al）は 2026-11-23 に開けなかった"},
    {"what": "ダイティ・エクスプレスの運賃", "why": "公式の頁は「下の駅で聞いてほしい」とだけ書く。Wikivoyage の片道700・往復1,400レクは2023年8月の書き込み"},
    {"what": "市バスの運賃", "why": "Wikivoyage の1回40レクは「2023年の時点」の書き込み"},
    {"what": "クルヤ行きのバスの運賃", "why": "Wikivoyage の「約200レク」に日付が無い"},
    {"what": "ベラト行きのバスの運賃と所要時間", "why": "Wikivoyage の500レクは2022年10月の書き込み"},
    {"what": "ピラミッドの上に上れる時間と、中に入れるところ", "why": "Wikivoyage は「明るいあいだ」とだけ書く"},
    {"what": "葉の館・時計塔の入場料と時間", "why": "Wikivoyage の値段と時間に2024年以降の日付が無い"},
    {"what": "国立歴史博物館がいつまた開くか", "why": "Wikivoyage は2028年3月まで改修で閉館と書く。面の見たいものからは外した"},
    {"what": "タヴェ・コシ・ヤプラク・フリア・バロクメを出す店", "why": "見た店の品書き（Wolt）に載っていなかった"},
    {"what": "ラキ・オリーブオイル・山のお茶・ワインを買える店", "why": "店の名前と、いまも置いていることを書いた2024年以降の出どころが見つからない"},
    {"what": "店の値段（Wolt の品書き）が店で食べる値段と同じか", "why": "載せた値段は Wolt の配達の品書きの値段"},
    {"what": "テク・ズガラ・エ・ティロネス 2 とティミ・キング・ピルスの場所", "why": "OpenStreetMap の点と Wolt の店の点が200〜300mずれている"},
    {"what": "ムリリ・イ・ヴィエテルの店で、缶と粉を売っているか", "why": "品書きは Wolt の「Mulliri」（大通りの店）のもので、座標は広場の北の店"},
    {"what": "クルヤのパノラマのレストラン", "why": "Wikivoyage の店の点と OpenStreetMap のホテル「Panorama」の点が約200mずれている"},
]

# ------------------------------------------------------------------ 行った（配信の facts。行った担当が足す）
# ティラナに居たのは 2026-09-28〜10-12 の17本。facts は `streams/2026/<月>/<stem>.facts.json`（`python/guide_facts.py`）。
# **ガイドの品にだけ肉付けする**（facts から品を作らない）。骨組みの字（出どころつき）には混ぜず、行った箱に入る字だけを持つ。
# 配信で名前を言っていない所を品に結んだものは、何で結んだかを書いておく:
#   - 大きなモスク（09-29）→ ナマズガー・モスク: その日のカードの外観（高い塔と丸屋根）
#   - 正教会（10-03）→ キリスト復活大聖堂: その日のカード（白い壁に青いアーチの入口）
#   - シェルター（10-03）→ バンクアート2: 10-02 に「地下シェルター…バンクアート2」と言って翌日の行き先に入れ、中は有料だった
#   - 大階段（10-03）→ ピラミッド: 10-02 に「ピラミッドがさっき見てたやつも」と大階段の候補をピラミッドと結び、その日のカードが白い階段
# 結ばなかったもの: 市場（10-04。どの市場かを言っていない）・人造湖（雨で行かなかった）・旧市街（城の中。品が無い）

import json as _json


def _days() -> dict:
    """動画の id → 配信の日（MM-DD）。facts.json の date_local（見張りの ref と同じ物差し）"""
    out = {}
    for p in sorted((ROOT / "streams").glob("*/*/*.facts.json")):
        d = _json.loads(p.read_text(encoding="utf-8"))
        out[d["video_id"]] = d["date_local"][5:]
    return out


_DAY = _days()


def fx(fid: str) -> dict:
    """facts の行の結び（`<動画>@<秒>#<種類>`）を、材料の形（ref・url つき）にする"""
    v, rest = fid.split("@")
    t, kind = rest.split("#")
    t = int(t)
    if v not in _DAY:
        raise BookError(f"facts の行「{fid}」の配信が streams に無い")
    return {"id": fid, "ref": f"{_DAY[v]} {t // 3600}:{t % 3600 // 60:02d}:{t % 60:02d}", "video": v, "t": t, "kind": kind,
            "url": f"https://www.youtube.com/watch?v={v}&t={t}s"}


def went(xs: list, key: str, ids: list, scene: str) -> None:
    """品（鍵）に行った行と場面を付ける。場面は結んだ行のどれか（一言に選ぶ品は、一言の行）"""
    x = next((x for x in xs if x["key"] == key), None)
    if x is None or scene not in ids:
        raise BookError(f"行った: 品「{key}」が無いか、場面「{scene}」が結んだ行に無い")
    x["went"] = {"facts": [fx(i) for i in ids]}
    sc = fx(scene)
    x["scene"] = {"id": sc["id"], "video": sc["video"], "t": sc["t"], "url": sc["url"]}


WALK = "hK0SwIeAxg0"  # 10-03 広場・正教会・シェルター・旧市街・大階段を歩いた回
went(see, "skanderbeg", [f"{WALK}@1230#place", f"{WALK}@1470#fact", f"{WALK}@1620#quote", f"{WALK}@1680#caution"],
     f"{WALK}@1230#place")
went(see, "cathedral", [f"{WALK}@1920#move", f"{WALK}@3300#place", f"{WALK}@3450#fact", f"{WALK}@3690#fact"], f"{WALK}@3300#place")
went(see, "bunkart2", [f"{WALK}@1950#move", f"{WALK}@5310#fact"], f"{WALK}@5310#fact")
went(see, "pyramid", [f"{WALK}@10950#place", f"{WALK}@11070#fact", f"{WALK}@11220#quote", f"{WALK}@11400#fact", f"{WALK}@11460#fact"],
     f"{WALK}@11220#quote")
went(see, "namazgah", ["-XSFRIeEpSw@8160#place", "-XSFRIeEpSw@8250#fact", "-XSFRIeEpSw@8400#fact"], "-XSFRIeEpSw@8160#place")

went(todos, "bunkart", [f"{WALK}@1950#move", f"{WALK}@5310#fact"], f"{WALK}@5310#fact")
went(todos, "pyramid", [f"{WALK}@10950#place", f"{WALK}@11400#fact", f"{WALK}@11460#fact"], f"{WALK}@10950#place")
went(todos, "byrek", ["zjHZucyfrq8@2040#food", "zjHZucyfrq8@2670#food", "zjHZucyfrq8@2700#quote", "-XSFRIeEpSw@3240#fact"],
     "zjHZucyfrq8@2700#quote")

went(eat_items, "sufllaqe", ["zjHZucyfrq8@4710#food", "cpOZCgtD4GI@1050#place", "cpOZCgtD4GI@1320#food", "cpOZCgtD4GI@1380#food",
                             "cpOZCgtD4GI@1920#price", "cpOZCgtD4GI@2070#food", "cpOZCgtD4GI@2370#fact", "xNWJQCt3SLc@2910#food",
                             "xNWJQCt3SLc@3930#food", "xNWJQCt3SLc@4170#food", "yk-by7R7iPA@2880#price", "yk-by7R7iPA@3605#food"],
     "cpOZCgtD4GI@1380#food")
went(eat_items, "qofte", ["3zGkoi8FuwM@3780#food", "3zGkoi8FuwM@3810#food", "3zGkoi8FuwM@3845#quote", "3zGkoi8FuwM@4200#food",
                          "3zGkoi8FuwM@4530#price"], "3zGkoi8FuwM@3845#quote")
went(eat_items, "byrek", ["zjHZucyfrq8@2040#food", "zjHZucyfrq8@2670#food"], "zjHZucyfrq8@2670#food")
went(eat_items, "kafe", ["HjSLfg57t7E@1860#food", "da7K3qD5NmI@3900#caution", "da7K3qD5NmI@4200#price", "da7K3qD5NmI@4230#food"],
     "HjSLfg57t7E@1860#food")


def own(key: str, text: str, ids: list) -> None:
    """基本情報の札に、行った人の話を1つ足す（出どころの無い、facts だけを持つ字。行った箱に入る）"""
    g = next(g for g in basics["guide"] if g["key"] == key)
    g["points"].append({"text": text, "facts": [fx(i) for i in ids]})


own("airport", "着いた夜は、宿代を浮かせようと空港の床で寝ました。寒くてほとんど眠れず、どれがバスか分からないまま、"
               "なんとか市街へ向かうバスに乗れました。運賃は400レク、約800円でした。",
    ["HjSLfg57t7E@540#caution", "HjSLfg57t7E@360#move", "HjSLfg57t7E@690#price"])
own("transit", "中心の見どころは全部近くにあって、バスを使わずに歩いて回れました。市バスに乗った日は、人に聞いて教わったイエローバスの2番へ。"
               "車内で兄さんがお金を受け取って、切符をくれました。",
    [f"{WALK}@6060#move", "yk-by7R7iPA@965#move"])
own("pay", "支払いは現金ばかりの国だと感じました。カフェで最初は現金のみと言われましたが、粘るとカードリーダーが出てきて、カードで払えました。",
    ["-XSFRIeEpSw@5520#fact", "HjSLfg57t7E@2490#caution"])
own("sim", "事前に買ったヨーロッパ用のSIMにはアルバニアが入っていなくて、使えませんでした。SIMを買うのは現金でした。",
    ["HjSLfg57t7E@4320#caution", "zjHZucyfrq8@1680#fact"])
own("safety", "泊まったホステルで、カバンを椅子に置いたまま料理をしていたら、カバンの中の携帯を盗まれました。寝ている間にポーチも盗まれて、"
              "1週間で2回目。歩道の信号が青でも、車が突っ込んでくることがあります。",
    ["XKpFeM0mQ2I@480#caution", "xNWJQCt3SLc@660#caution", "yGEacTlskmY@600#caution", "2zJMCF5TfJ8@1775#caution"])
basics["autumn"] = {"text": "9月の終わりから10月の初めは、朝から晩までずっと晴れていました。気温は26度ぐらいで、半袖で過ごせる暑さ。"
                            "雨が降り出したのは、10月8日でした。",
                    "facts": [fx(i) for i in ["-XSFRIeEpSw@150#fact", "cpOZCgtD4GI@660#fact", "2zJMCF5TfJ8@1925#fact",
                                              "0BqO781Gq2Q@4140#fact"]]}

book = {
    "_meta": {
        "何か": "ティラナを「ガイドブック型の街の面」（/travel/albania/tirana）にするための材料。行った街（2026-09-28〜10-11）。焼くのは python/guidebook_bake.py",
        "見張り": "python3 python/guide_book_check.py albania/tirana（出どころの無い事実・座標の無い店・枠の外の座標）。マイマップの CSV も同じ道具が書く（--mymaps）",
        "出どころ": "事実を持つ欄には src（https と見た日）。座標は OpenStreetMap（Nominatim）。値段と「いまも」は2024年以降の出どころ。確かめきれないものは unknown へ",
        "行った": "行った街（2026-09-28〜10-12）。went は配信の facts の行だけを持つ（台本の「行った」の段。名前を言っていない所を品に結んだ理由もそこ）。骨組みの字には混ぜない",
        "店": "店に結ぶ品は、その店のいまの品書き（Wolt の配達の品書き。2026-11-23 に見た）に載っている品だけ。値段は配達の値段",
        "円": "円は 1ユーロ＝89.78レク・100円＝51.52レク（2026年11月20日のアルバニア銀行の公式レート。1レク＝約1.941円）で直し、10円で丸めた",
        "地図": "多角形（range.polygon）は、その地区に入っている目印の座標を囲んで外へ広げた、おおよその範囲。区の境ではない。グランドパーク・ダイティ山・クルヤ・ベラト・ドゥラスは見どころマップの外（矢印）",
        "rank": "見たいものの rank は、初めての人に向けた見どころの大きさ（1 が定番）",
        "選んだ問い": "どんな街の問いは、日本語の頁がティラナを語る英雄スカンデルベグ（広場）と、共産主義の時代（葉の館・旧鎖国国家）の2つ（about.why_src）",
        "キャッチの手本": "型3の手本は「『ドナウの真珠』と称えられる歴史都市ブダペスト」（docs/guide-copy.md 8章）。ティラナそのものの愛称は日本語の頁に見つからなかったので、VELTRA の「ヨーロッパの隠れた宝石、アルバニア」を国の愛称として当てた",
    },
    "city": {"key": "albania/tirana", "name": "ティラナ", "town": "tirana",
             "local": {"text": "Tirana", "lang": "sq", "roman": "Tirana", "src": s("jawp")}},
    "rate": {"text": "1レクは約1.94円。アルバニアのレク（ALL）は変動相場で、円は1ユーロ＝89.78レク・100円＝51.52レク（2026年11月20日のアルバニア銀行の公式レート）で直した。",
             "src": s("boa"), "unit": "レク", "eur_local": 89.78, "eur_jpy": 174.26, "date": "2026-11-20"},
    "cover": {"catch": catch, "photo": photo("skanderbeg", "スカンデルベグ広場。広い石の広場の先に騎馬像と建物")},
    "about": about,
    "todo": todos,
    "see": see,
    "eat": {"kinds": [{"key": "local", "name": "アルバニアの料理"}, {"key": "quick", "name": "安く手早く"},
                      {"key": "sweets", "name": "甘いもの"}, {"key": "drinks", "name": "飲み物"}], "items": eat_items},
    "buy": {"items": buy_items},
    "basics": basics,
    "unknown": unknown,
    "shorts": {"src": [{"name": "site/content/shorts.ts の balkans の章（チャンネルのショートのタブから焼いたもの）",
                        "url": "https://www.youtube.com/channel/UCCwutAH6ieHNvdyJAfSld7w/shorts", "seen": SEEN}], "items": []},
}

compose = {
    "_meta": {
        "何か": "ティラナのガイドブックの面（/travel/albania/tirana）の組み立て。材料（guidebook.json）にあるのは事実で、ここにあるのは選びかたと並べかただけ。焼くのは python/guidebook_bake.py",
        "行った": "行った街。カードはその日のあやと島カード（札の絵には使わず、窓の中の行った箱に）。話（story）は facts の行をつないだあやとの一人称（docs/guide-blog.md）で、記事のある品は要約だけ（article）。一言は節に1つ",
        "どんな街": "問いは日本語の頁がティラナを語る2つ（材料の about.why_src）。前の街の問いを写していない",
        "題": "「ティラナ観光ガイド」が頭（docs/island-misses.md #332・#333）",
    },
    "title": "ティラナ観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜アルバニア",
    "description": {"text": "アルバニアの首都ティラナの観光ガイド。見どころマップと、やりたいこと{todo}つ（核シェルターの博物館、ピラミッド、ダイティ山のロープウェイ、クルヤ城への日帰り）、フェルゲセとビュレク。",
                    "facts": []},
    "persona": [
        "バルカンを周る20〜30代の個人旅行者。スコピエやコソボからバスで入り、ティラナに何日いて何をするか決めかねている（いちばん大事な読み手）",
        "クルヤやベラトへの日帰りの拠点を探している人",
        "共産主義の時代の跡（バンカー・ピラミッド・葉の館）を見たい人",
    ],
    "terms": ["ティラナ 観光", "ティラナ 見どころ", "ティラナ 地図", "アルバニア ティラナ 観光", "ティラナ 日帰り"],
    "published": "2026-11-23",
    "cover": {"catch": 0},
    "cards": {
        "stairs": {"id": "9kuxxZoz0kenWevKYRbQ", "day": "2026-10-03", "alt": "大階段。白い階段を上る人と、青い空（2026年10月3日）"},
        "sunset": {"id": "cpzoBQPQ3wATVmpRWq7b", "day": "2026-10-03", "alt": "大階段の上から見た、日の沈むころの街と公園（2026年10月3日）"},
        "church": {"id": "nxoZwmgveKoNLSaYAND8", "day": "2026-10-03", "alt": "正教会の入口。白い壁に青いアーチと十字架（2026年10月3日）"},
        "shelter": {"id": "iC0oDrfDx4NCxXFjzXaH", "day": "2026-10-03", "alt": "シェルター。丸い屋根のコンクリートの入口（2026年10月3日）"},
        "mosque": {"id": "I02gybuSviif0Zc69Usq", "day": "2026-09-29", "alt": "大きなモスクの外。高い塔と丸屋根（2026年9月29日）"},
        "sufllaqe": {"id": "USzbtXe3VuMreeA5OF6T", "day": "2026-09-30", "alt": "料理通りの店のスフラキ。紙に包まれて、ポテトがのぞく（2026年9月30日）"},
        "soup": {"id": "rqVwTLuYBsiuJfztIdZk", "day": "2026-10-07", "alt": "ジェルトレのミートボールのスープ（2026年10月7日）"},
    },
    "say": {"see": "pyramid", "todo": "byrek", "eat": "qofte"},
    "items": {
        "see/skanderbeg": {"story": {"text": "広場には赤い旗と、顔のように見えるビル。15世紀の統治者をたたえる像と見比べても、全然似ていませんでした。",
                                     "facts": ["hK0SwIeAxg0@1230#place", "hK0SwIeAxg0@1470#fact", "hK0SwIeAxg0@1620#quote"]},
                           "article": "walk"},
        "see/cathedral": {"card": "church",
                          "story": {"text": "広場から歩いて3分。思っていた以上に立派で、見たことのない形の教会でした。",
                                    "facts": ["hK0SwIeAxg0@1920#move", "hK0SwIeAxg0@3300#place"]},
                          "article": "walk"},
        "see/bunkart2": {"card": "shelter",
                         "story": {"text": "教会から歩いて4分ほど。中は有料だったので、入らずに帰りました。",
                                   "facts": ["hK0SwIeAxg0@1950#move", "hK0SwIeAxg0@5310#fact"]},
                         "article": "walk"},
        "see/pyramid": {"card": "sunset",
                        "story": {"text": "白い大階段の上からは、この日に見た教会やモスクが見えました。日が奥の山に隠れたあと、空が赤く染まりました。",
                                  "facts": ["hK0SwIeAxg0@10950#place", "hK0SwIeAxg0@11070#fact", "hK0SwIeAxg0@11460#fact"]},
                        "article": "walk"},
        "see/namazgah": {"card": "mosque",
                         "story": {"text": "大きなモスクの中に入って、お祈りをしてみました。カーペットがきれいでした。入り口は女性用と男性用で別です。",
                                   "facts": ["-XSFRIeEpSw@8160#place", "-XSFRIeEpSw@8250#fact", "-XSFRIeEpSw@8400#fact"]},
                         "article": "mosque"},
        "todo/bunkart": {"card": "shelter",
                         "story": {"text": "シェルターまで行きましたが、中は有料だったので、入らずに帰りました。",
                                   "facts": ["hK0SwIeAxg0@5310#fact"]},
                         "article": "walk"},
        "todo/pyramid": {"card": "stairs",
                         "story": {"text": "白い階段と青い空。上まで登ると、飛行機雲が6本も見えました。",
                                   "facts": ["hK0SwIeAxg0@10950#place", "hK0SwIeAxg0@11400#fact"]},
                         "article": "walk"},
        "todo/byrek": {"story": {"text": "ジェラート屋とパン屋がやたらと多い街です。公園で食べたパイは、長ねぎのような野菜がぎっしり詰まっていました。",
                                 "facts": ["-XSFRIeEpSw@3240#fact", "zjHZucyfrq8@2670#food"]}},
        "eat/sufllaqe": {"card": "sufllaqe",
                         "story": {"text": "料理通りの店のスフラキは、かなり大きくて540円ぐらい。ビッグマックを100点とすると、115点ぐらいです。",
                                   "facts": ["cpOZCgtD4GI@1380#food", "cpOZCgtD4GI@1920#price", "cpOZCgtD4GI@2070#food"]},
                         "article": "sufllaqe"},
        "eat/qofte": {"card": "soup",
                      "story": {"text": "大衆食堂ジェルトレで、牛肉のミートボールのスープを食べました。ミートボールは一口の大きさで、ハンバーグのような味です。",
                                "facts": ["3zGkoi8FuwM@3780#food", "3zGkoi8FuwM@4200#food"]},
                      "article": "gjelltore"},
        "eat/byrek": {"story": {"text": "パン屋でほうれん草のパイを買うと、200円と言われたのに157円でした。公園で食べたパイは、長ねぎのような野菜がぎっしりで、うまかったです。",
                                "facts": ["zjHZucyfrq8@2040#food", "zjHZucyfrq8@2670#food"]}},
        "eat/kafe": {"story": {"text": "カフェでマキアートを頼むと、大きなカップのカフェラテではなく、エスプレッソのようなものが出てきて苦かったです。地元のコーヒー屋では、コーヒーと水で140円でした。",
                               "facts": ["HjSLfg57t7E@1860#food", "da7K3qD5NmI@4200#price"]}},
        "guide/airport": {"story": {"text": "着いた夜は空港の床で寝ましたが、寒くてほとんど眠れませんでした。市街へ向かうバスは400レク、約800円で、調べた額と同じでした。",
                                    "facts": ["HjSLfg57t7E@540#caution", "HjSLfg57t7E@690#price"]},
                          "article": "airport"},
        "guide/safety": {"story": {"text": "泊まったホステルで、1週間に2回、物を盗まれました。料理中に椅子に置いたカバンの携帯と、寝ている間のポーチです。"
                                           "街では、歩道の信号が青でも車が突っ込んでくることがあります。",
                                   "facts": ["yGEacTlskmY@600#caution", "XKpFeM0mQ2I@480#caution", "xNWJQCt3SLc@660#caution",
                                             "2zJMCF5TfJ8@1775#caution"]},
                         "article": "hostel"},
    },
    "about": {"hero": {"q": "スカンデルベグって誰？", "icon": "statue"}, "isolation": {"q": "共産主義の時代は？", "icon": "tunnel"}},
    "areas": {"skanderbeg": {"color": "#ffd98a", "plan": [2, 1, 2]}, "pazari": {"color": "#d9ccf5", "plan": [3, 1, 1]},
              "blloku": {"color": "#ffc4d2", "plan": [1, 2, 2]}},
    "summary": {
        "season": {"icon": "sun", "value": "4〜5月・9〜10月", "lead": "平年の最高気温が19.0〜27.3℃", "to": "#guide-season"},
        "safety": {"icon": "key", "value": "夜の行動は控えめに", "lead": "日本人の被害の情報は無い", "to": "#guide-safety"},
        "budget": {"icon": "wallet", "label": "乗り物の目安", "value": "空港バス400レク", "lead": "広場まで30〜40分", "to": "#budget"},
        "transit": {"icon": "bus", "value": "地下鉄は無い", "lead": "歩きと市バスで回る", "to": "#guide-transit"},
    },
    "guides": {
        "airport": {"icon": "plane", "lead": "空港バスでスカンデルベグ広場へ"},
        "transit": {"icon": "bus", "lead": "中心は歩ける。市バスはGoogleマップで"},
        "pay": {"icon": "currency", "lead": "通貨はレク。チップは要らない"},
        "sim": {"icon": "sim", "lead": "Vodafone か One。空港の売り場は高い"},
        "safety": {"icon": "key", "lead": "夜の行動と、荒い車に気をつける"},
        "phrases": {"icon": "phrase"},
    },
    "season": {"lead": "歩きやすいのは4〜5月と9〜10月"},
    "pack": {"passport": "passport", "cash": "coin", "umbrella": "umbrella", "bottle": "bottle", "insurance": "firstaid", "battery": "powerbank"},
}
