"""シワ（シワ・オアシス）の材料（guidebook.json）と組み立て（compose.json）の台本。

    python3 python/guide_book_build.py build egypt/siwa           # 書く
    python3 python/guide_book_build.py build egypt/siwa --check   # 台本と JSON が同じか

道具（`s` `t` `loc` `osm` `at` `maps` `photo` `store` `lm` `todo` `dish`）は `python/guide_book_build.py` が入れる。
座標は同じ置き場の `geo.json`、借りた写真の欄は `photos.json`（どちらも同じ道具の `geo` `photo` で足す）。
**JSON を手で直さない。** ここを直して build する。

シワは「行った」街（2025-05-09〜05-14）。この台本は骨組み（外の出どころの事実）だけで、「行った」は書かない
（配信の facts から肉付けするのは行った担当。`.claude/skills/city-guide/briefs/articles.md`）。
値段・営業・行き方・入場料は、2024年以降の出どころ（エジプト観光・考古省の入場料表 2024年11月・Siwawi の値段表 2026年10月・
地球の歩き方 特派員の記事 2026年1月・外務省 2026年9月・Restaurant Guru と Wanderlog の店の頁 2026年7〜11月・旅行記 2026年）だけで書く。
Wikivoyage の字は、日付の無い値段と営業時間を使わない（名所の成り立ちと場所だけ）。
店に結ぶ品は、その店の頁（Restaurant Guru・Wanderlog・旅行記）に品名が載っているものだけ。
"""

SEEN = "2026-12-04"
TOWN = "siwa"
MAPS_AREA = "Siwa Oasis"
DISH_LOCAL_SRC = "egcuis"

SRC = {
    "wv": ("Wikivoyage「Siwa」", "https://en.wikivoyage.org/wiki/Siwa"),
    "wvegypt": ("Wikivoyage「Egypt」", "https://en.wikivoyage.org/wiki/Egypt"),
    "wvphrase": ("Wikivoyage「Egyptian Arabic phrasebook」", "https://en.wikivoyage.org/wiki/Egyptian_Arabic_phrasebook"),
    "enwp": ("Wikipedia「Siwa Oasis」", "https://en.wikipedia.org/wiki/Siwa_Oasis"),
    "jawp": ("Wikipedia（日本語）「シワ・オアシス」", "https://ja.wikipedia.org/wiki/%E3%82%B7%E3%83%AF%E3%83%BB%E3%82%AA%E3%82%A2%E3%82%B7%E3%82%B9"),
    "frwp": ("Wikipédia「Oasis de Siwa」", "https://fr.wikipedia.org/wiki/Oasis_de_Siwa"),
    "arwp": ("Wikipedia（アラビア語）「واحة سيوة」", "https://ar.wikipedia.org/wiki/%D9%88%D8%A7%D8%AD%D8%A9_%D8%B3%D9%8A%D9%88%D8%A9"),
    "atiqwp": ("Wikipedia「Atiq Mosque (Siwa)」", "https://en.wikipedia.org/wiki/Atiq_Mosque_(Siwa)"),
    "sandwp": ("Wikipedia「Great Sand Sea」", "https://en.wikipedia.org/wiki/Great_Sand_Sea"),
    "egcuis": ("Wikipedia「Egyptian cuisine」", "https://en.wikipedia.org/wiki/Egyptian_cuisine"),
    "jaeg": ("Wikipedia（日本語）「エジプト料理」", "https://ja.wikipedia.org/wiki/%E3%82%A8%E3%82%B8%E3%83%97%E3%83%88%E6%96%99%E7%90%86"),
    "jakoshari": ("Wikipedia（日本語）「コシャリ」", "https://ja.wikipedia.org/wiki/%E3%82%B3%E3%82%B7%E3%83%A3%E3%83%AA"),
    "arukikata": ("地球の歩き方 特派員ブログ「【エジプト】秘境！塩湖に温泉、砂漠、遺跡もあるシワ・オアシスの見どころ」（2026年1月22日）",
                  "https://www.arukikata.co.jp/tokuhain/361271/"),
    "veltra": ("VELTRA「シーワ・オアシス」", "https://www.veltra.com/jp/africa/egypt/ctg/202677:Siwa_Oasis/"),
    "wild": ("Into the Wild Unknown「Siwa Oasis Travel Guide: How to Visit Independently (2026)」", "https://intothewildunknown.com/visit-siwa-oasis-independently/"),
    "swprices": ("Siwawi「Prices」（2026年10月25日更新）", "https://www.siwawi.com/en/prices"),
    "swbus": ("Siwawi「Going to Siwa by bus」（2025年4月13日更新）", "https://www.siwawi.com/en/landing/going-to-siwa-by-bus"),
    "swserv": ("Siwawi「Travel with Siwawi」（行程の例）", "https://www.siwawi.com/en/services"),
    "swfaq": ("Siwawi「Frequently Asked Questions」", "https://www.siwawi.com/en/faqs"),
    "giahs": ("FAO GIAHS「Dates production System in Siwa Oasis, Egypt」", "https://www.fao.org/giahs/giahs-around-the-world/egypt-siwa-oasis-dates-system/en"),
    "afikra": ("Daftar Afikra「The Keepers of Egyptian Recipes in the Ethereal Oasis of Siwa」", "https://www.daftar.afikra.com/articles/egyptian-recipes-from-siwa"),
    "mota": ("エジプト観光・考古省「Ticket prices for visiting Archaeological sites and Museums」（2024年11月5日版）",
             "https://www.mota.gov.eg/media/5a2ja2iu/ticket-english-5-11-2024-1.pdf"),
    "mofa": ("外務省 海外安全ホームページ（エジプトの危険情報。2026年9月11日更新）", "https://www.anzen.mofa.go.jp/info/pchazardspecificinfo_2026T082.html"),
    "mofabasic": ("外務省 海外安全ホームページ（エジプト 安全対策基礎データ。2025年8月13日更新）", "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_094.html"),
    "rgabdu": ("Restaurant Guru「Abdu Restaurant」（2026年10月22日更新）", "https://restaurantguru.com/mtam-abdh-Siwa-Oasis"),
    "rgola": ("Restaurant Guru「OLA restaurant」（2026年9月24日更新）", "https://restaurantguru.com/Ola-restaurant-Siwa-Oasis"),
    "rgtek": ("Restaurant Guru「Tekeyet Elamir Restaurant & Café」（2026年11月15日更新）", "https://restaurantguru.com/Tekyet-El-Amir-Coffe-and-Restaurant-Siwa-Oasis"),
    "rgfahmi": ("Restaurant Guru「Fahmi's Garden」（2026年11月22日更新）", "https://restaurantguru.com/amp/Fahmis-Garden-Siwa-Oasis"),
    "wander": ("Wanderlog「Siwa Restaurants, Cafés, and Shops」（2026年7月29日更新）", "https://wanderlog.com/list/geoCategory/205561"),
    "tripcom": ("Trip.com「Siwa Oasis Restaurant Travel Recommendation」（2026年）", "https://sg.trip.com/moments/type-destination-siwa-oasis-19969-restaurant-2/"),
    "wptime": ("Wikipedia「Time in Egypt」", "https://en.wikipedia.org/wiki/Time_in_Egypt"),
    "erapi": ("ExchangeRate-API（エジプトポンドの為替レート。2026年12月4日）", "https://open.er-api.com/v6/latest/EGP"),
    "ecb": ("欧州中央銀行（ユーロの参照レート。2026年12月4日）", "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml"),
}


STORES = {
    "tekeyet": store("tekeyet", "テケイェット・エラミール（塩の床のレストランとカフェ）", "Tekeyet Elamir Restaurant & Café", "siwa", "tekeyet",
                     "床が塩でできたレストラン。小さな博物館もある。朝食・タジン・ジュース・デザートが並び、本物のエスプレッソマシンがある（2026年の旅行記）。毎日9時から24時、1人200〜400ポンド（2026年11月）。",
                     s("wild", "rgtek")),
    "abdu": store("abdu", "アブドゥ・レストラン（町の中心）", "Abdu Restaurant", "siwa", "abdu",
                  "町の中心にある食堂で、毎日8時から1時まで。1人200〜400ポンド（2026年10月）。トマトのフール・ファラフェル・ミックスグリル・鶏のオリーブ煮・クスクス・ピザ・パスタが載っている（2026年7月）。",
                  s("rgabdu", "wander")),
    "ola": store("ola", "オラ・レストラン（ヤシの木ホテルの前）", "OLA restaurant", "siwa", "ola",
                 "中庭の席のあるレストランで、毎日12時から23時。1人200〜400ポンド（2026年9月）。献立には、鶏のオリーブ煮・ザクロの糖蜜の鶏・ローズマリーの鶏・スパゲッティ・朝食・ラクダ肉などが載っている（2026年7月）。",
                 s("rgola", "wander")),
    "muhra": store("muhra", "ムフラ（家族のレストラン）", "Muhra", "siwa", "muhra",
                   "家族でやっているレストラン。魚介・カレーのほか、ミントティーが載っている（2026年7月）。",
                   s("wander", "tripcom")),
    "fahmi": store("fahmi", "ファハミーズ・ガーデン（ホステルのレストラン）", "Fahmi's Garden", "siwa", "fahmi",
                   "ホステルにあるレストラン。朝食と夕食で、サラダ・オリーブのサラダ・コーヒー・紅茶が載っている。1人540〜1,300ポンド（2026年11月）。",
                   s("rgfahmi", "wander")),
    "cleoshops": store("cleoshops", "クレオパトラの泉のまわりの店", "Cleopatra's Spring shops", "siwa", "cleo",
                       "泉のまわりには店とレストランが並び、泉の前の小さな店ではスパゲッティとマンゴージュースが出る。みやげ物は、シャーリーの入口か泉のまわりがいちばん揃う（2026年の記事）。",
                       s("arukikata", "tripcom")),
    "shalimarket": store("shalimarket", "シャーリーの入口のみやげ物通り", "Shali souvenir street", "siwa", "shali",
                         "シャーリーの入口にみやげ物の通りがあり、刺繍・ランプ・バスソルト・瓶詰めのオリーブとオリーブオイルが並ぶ。夜9時ごろも開いている（2026年1月の記事）。",
                         s("arukikata")),
}

# ------------------------------------------------------------------ 見たいもの
see = [
    {"key": "shali", "town": "siwa", "name": "シャーリー（泥の城塞）", "local": loc("شالي", "Shali", "arwp"),
     "rank": 1, "what": t("13世紀の初めにできた、シワのもとの町。1920年代まで町の中心だった。ケルシェフ（塩と泥のれんが）とヤシの幹で岩山の上に建て、いまは崩れかけた壁と細い路地が残る。", "wv", "enwp"),
     "went": False, **at("shali"),
     "info": [{"label": "入場", "text": "無料。頂上まで登れて、オアシス全体を見渡せる。入口はみやげ物の通り", "src": s("arukikata", "wild")},
              {"label": "歩きかた", "text": "夕暮れどきがいい。明るいうちに登る", "src": s("wild")}],
     "maps": maps("Shali Fortress"), "links": {"todo": ["shali"]},
     "photo": photo("shali", "泥と塩のれんがの家が山のように重なるシャーリーの旧市街")},
    {"key": "aghurmi", "town": "siwa", "name": "アモン神殿（神託所）", "local": loc("أغورمي", "Aghurmi", "arwp"),
     "rank": 1, "what": t("紀元前570年ごろにアモン神のために建てた神殿で、神託を告げる場所だった。紀元前331年にアレクサンドロス大王が「自分はゼウスの子か」を尋ねに来た。1853年に見つかるまで、建物に埋もれて忘れられていた。", "wv"),
     "went": False, **at("aghurmi"),
     "info": [{"label": "行きかた", "text": "町から東へ4km、アグルミの丘の上", "src": s("wv")},
              {"label": "入場", "text": "外国人の大人120ポンド（約360円）・学生60ポンド（約180円）。9時から17時（2024年11月の料金表）", "src": s("mota")}],
     "maps": maps("Temple of the Oracle Aghurmi"), "links": {"todo": ["oracle"]},
     "photo": photo("aghurmi", "石の戸口が残るアモン神殿の遺跡")},
    {"key": "mawta", "town": "siwa", "name": "死者の山（ゲベル・エル・マウタ）", "local": loc("جبل الموتى", "Gebel al-Mawta", "arwp"),
     "rank": 1, "what": t("町の北1kmにある石灰岩の丘で、プトレマイオス朝とローマ時代の岩の墓がたくさん掘られている。北東の斜面の4つの墓が見どころで、彩色のレリーフのあるシ・アモンの墓や、黄色いワニを描いた墓がある（中は撮影禁止）。", "wv"),
     "went": False, **at("mawta"),
     "info": [{"label": "入場", "text": "外国人の大人120ポンド（約360円）・学生60ポンド（約180円）。9時から17時（2024年11月の料金表）", "src": s("mota")},
              {"label": "墓の数", "text": "洞窟の墓はおよそ3,000。壁画のよく残った墓に入れる", "src": s("arukikata")}],
     "maps": maps("Gebel al-Mawta Mountain of the Dead"),
     "photo": photo("mawta", "岩の丘の斜面に墓の入口が並ぶ死者の山")},
    {"key": "cleopatra", "town": "siwa", "name": "クレオパトラの泉", "local": loc("عين كليوباترا", "Ain Cleopatra", "arwp"),
     "rank": 1, "what": t("天然の温泉が湧く岩の池で、29℃ほど。地元の人も旅行者も泳ぐ場所で、カフェがある。クレオパトラとの結びつきは、言い伝えにすぎない。北の少し小さな池はアイン・グッバ。", "wv"),
     "went": False, **at("cleo"),
     "info": [{"label": "入場", "text": "無料。水は深さ5mほどで、にごっている。階段は藻で滑る", "src": s("arukikata")},
              {"label": "行きかた", "text": "町の中心から3km。自転車で15分、トゥクトゥクでもすぐ", "src": s("wild")},
              {"label": "コツ", "text": "10時前に着くと空いていて水がきれい。水着の上にTシャツとズボンを着て入る", "src": s("wild")}],
     "maps": maps("Cleopatra's Bath"), "links": {"todo": ["cleopatra"]},
     "photo": photo("cleo", "ヤシの林の中の丸いクレオパトラの泉を上から見たところ")},
    {"key": "fatnas", "town": "siwa", "name": "ファトナス島（ファンタジー島）", "local": loc("جزيرة فطناس", "Fatnas Island", "arwp"),
     "rank": 1, "what": t("町の西6kmにあり、シワ湖が土でうまり、岸とつながった島。温泉が湧き、緑のなかのカフェで紅茶を飲みながら、湖に沈む夕日を見られる。", "wv"),
     "went": False, **at("fatnas"),
     "info": [{"label": "行きかた", "text": "町から自転車ですぐ。トゥクトゥクの往復は250〜400ポンド（約740〜1,190円。待ち時間こみ）", "src": s("wild")},
              {"label": "島のカフェ", "text": "シワの紅茶と生ジュースを出す", "src": s("wild")},
              {"label": "注意", "text": "虫が多い。虫よけを持って行く", "src": s("wv")}],
     "maps": maps("Fatnas Island"), "links": {"todo": ["fatnas"]},
     "photo": photo("fatnas", "夕焼けの湖に向かってヤシの木と椅子が並ぶファトナス島")},
    {"key": "saltpools", "town": "siwa", "name": "塩湖（塩の池）", "local": loc("بحيرات الملح", "Buhayrat al-Milh", "arwp"),
     "rank": 1, "what": t("塩を掘った跡に地下の泉の水がたまった池で、ふちに塩の結晶が白く固まっている。ミネラルの多い水は肌によいと言われ、昔から使われてきた。エメラルドグリーンの水に浮かべる。", "wild", "arukikata"),
     "went": False, **at("saltpools"),
     "info": [{"label": "入場", "text": "無料（かかるのは行くための車賃だけ）", "src": s("wild")},
              {"label": "行きかた", "text": "シャーリーから車で10分ほど", "src": s("arukikata")},
              {"label": "入りかた", "text": "浮くだけで、飛び込まない。水は案内の人が用意した水で洗い流す。更衣室は無く、塩の山のかげで着替える。塩の結晶は鋭いので、ひものあるサンダルで", "src": s("arukikata")}],
     "maps": maps("Siwa salt pools"), "links": {"todo": ["saltpool"]},
     "photo": photo("saltpools", "岩に囲まれた青緑色の塩の池")},
    {"key": "lake", "town": "siwa", "name": "シワ湖と渡り鳥", "local": loc("بحيرة سيوة", "Buhayrat Siwa", "arwp"),
     "rank": 2, "what": t("町のまわりにある大きな塩の湖。水は塩辛くて畑には使えないが、渡り鳥が集まる。農業の排水が流れこんでできた湖だ。", "wv", "frwp"),
     "went": False, **at("lake"), "info": [], "maps": maps("Lake Siwa"),
     "photo": photo("lake", "砂丘の下に広がる湖と、岸に生えた葦")},
    {"key": "atiq", "town": "siwa", "name": "古いモスク（アティーク・モスク）", "local": loc("المسجد العتيق", "Al-Masjid al-Atiq", "atiqwp"),
     "rank": 2, "what": t("シャーリーの頂上にあるシワでいちばん古いモスクで、1106〜1107年に建った。泥で建てたものとしてはアフリカでいちばん古いとされる。ケルシェフとヤシの幹で作り、窓はオリーブの木の幹。直しが2011年と2015年に入った。", "atiqwp"),
     "went": False, **at("atiq"), "info": [], "maps": maps("Atiq Mosque Siwa"),
     "photo": photo("atiq", "シャーリーの古い家々の上に高く立つ、れんが色のミナレット")},
    {"key": "umm", "town": "siwa", "name": "ウンム・ウベイダ神殿", "local": loc("أم عبيدة", "Umm Ubayda", "arwp"),
     "rank": 2, "what": t("アモン神殿の南400mにある神殿の跡で、紀元前380年ごろにネクタネボ王が建てたとされる。1897年にオスマンの総督が、石を警察署に使おうと爆破した。いまは壁が1枚と、大きな石のかけらが残るだけ。", "wv"),
     "went": False, **at("umm"), "info": [], "maps": maps("Umm Ubayda Temple Siwa"),
     "photo": photo("umm", "ヤシの木のそばに残るウンム・ウベイダ神殿の石積み")},
    {"key": "dakrour", "town": "siwa", "name": "ダクルール山", "local": loc("جبل الدكرور", "Gebel Dakrour", "arwp"),
     "rank": 2, "what": t("町の南東4kmの石灰岩の崖で、登ると眺めがいい。熱い砂に20分うまると、リウマチによいとされる。毎年10月には、シワの人が集まる祭り（シヤーハ）が開かれる。", "wv", "enwp"),
     "went": False, **at("dakrour"), "info": [], "maps": maps("Gebel Dakrour"),
     "photo": photo("dakrour", "ヤシ畑の向こうにそびえる平らな頂の岩山")},
    {"key": "birwahed", "town": "siwa", "name": "ビル・ワヒド（砂漠の泉）", "local": loc("Biʾr Wahid", "Bir Wahid", "wv"),
     "rank": 1, "what": t("町の南西15kmの、砂丘に囲まれた湖と庭。泉が30℃の池をつくり、泳げる。含まれるミネラルで水着やタオルが染まる。近くの湖の水は冷たい。まるで絵に描いたようなオアシス。", "wv"),
     "went": False, **at("birwahed"),
     "info": [{"label": "設備", "text": "砂漠の休憩所で、無料の席・温泉（35℃ほど）・更衣室・簡単なシャワー・トイレ・軽食のカフェ・小さなみやげ物店がある", "src": s("arukikata")},
              {"label": "許可料", "text": "国立公園の許可料が要る。外国人は1人1日10ドル（約1,600円）。砂漠へは案内の人と行く", "src": s("swprices", "swfaq")}],
     "maps": maps("Bir Wahed Siwa"), "links": {"todo": ["safari"]},
     "photo": photo("birwahed", "砂丘に囲まれた丸い泉のビル・ワヒド")},
    {"key": "dunes", "town": "siwa", "name": "大砂海（砂丘）", "local": loc("بحر الرمال", "Bahr er-Raml", "arwp"),
     "rank": 1, "what": t("シワの東に広がるグレート・サンド・シーの砂丘の海。砂丘のあいだに、冷たい泉と温泉、貝の化石の出る「化石の海」が隠れている。", "swserv", "sandwp"),
     "went": False, "info": [{"label": "行きかた", "text": "町から車で10分ほどで砂漠。入るには警察の許可が要るので、ツアーか案内の人と行く。砂漠の入口で砂漠専門の運転手に代わる", "src": s("arukikata")},
                             {"label": "コツ", "text": "自分の四輪駆動で入るのはすすめられていない", "src": s("swfaq")}],
     "maps": maps("Great Sand Sea Siwa"), "links": {"todo": ["safari", "camp"]},
     "photo": photo("dunes", "なめらかな稜線の砂丘")},
    {"key": "shuruf", "town": "siwa", "name": "アブ・シュルーフ", "local": loc("أبو شروف", "Abu Shuruf", "arwp"),
     "rank": 3, "what": t("ローマ時代の泉で、真水で泳げる。砂漠のツアーでは、ここで泳いで昼ごはんを食べる行程が組まれる。", "swserv"),
     "went": False, **at("abushuruf"), "info": [], "maps": maps("Abu Shuruf Siwa"),
     "photo": photo("shuruf", "ヤシのそばに水をたたえたアブ・シュルーフの泉")},
    {"key": "zeitun", "town": "siwa", "name": "ザイトゥーン村とオリーブ搾り", "local": loc("الزيتون", "El-Zeitun", "arwp"),
     "rank": 3, "what": t("オリーブの搾油で知られる村で、近くには双子の塩湖がある。ツアーの行程の中でシャーリーへ戻る途中に寄る。", "swserv"),
     "went": False, **at("zeitunlake"), "info": [], "maps": maps("El Zeitun Siwa"),
     "photo": photo("zeitun", "古い石臼が残るザイトゥーンの搾油所")},
    {"key": "maraqi", "town": "siwa", "name": "マラキ（西の小さなオアシス）", "local": loc("المراقي", "El-Maraqi", "arwp"),
     "rank": 3, "what": t("町の西30〜35kmにある小さなオアシスで、岩の墓と神殿の跡が点々とある。畑は肥えているが、取り囲む湖の水はとても塩辛い。人類の足跡の化石も見つかっている。", "wv"),
     "went": False, "info": [{"label": "注意", "text": "リビアの国境に近く、軍に見学を止められることがある。リビア国境地帯は外務省が渡航中止勧告（レベル3）。シワのオアシスはレベル1", "src": s("wv", "mofa")},
                             {"label": "行きかた", "text": "車と案内の人（4WDは1日5,000ポンド。マラキもアブ・シュルーフも行ける）", "src": s("swprices")}],
     "maps": maps("El Maraqi Siwa"),
     "photo": photo("maraqi", "平らな頂の岩山が塩の池の向こうに立つマラキ")},
    {"key": "museum", "town": "siwa", "name": "シワの歴史の小さな博物館", 
     "rank": 3, "what": t("床が塩でできたレストラン、テケイェット・エラミールの中にある、シワの歴史の小さな博物館。", "wild"),
     "went": False, **at("tekeyet"), "info": [], "maps": maps("Tekeyet Elamir")},
    {"key": "bilad", "town": "siwa", "name": "ビラド・エル・ルーム（岩の墓と神殿の跡）", "local": loc("بلاد الروم", "Bilad er-Rum", "arwp"),
     "rank": 3, "what": t("町の西30kmにある、岩の墓がたくさんあり、ドーリア式の神殿が崩れて残る場所。アレクサンドロス大王の墓だと言われることがあるが、そうではない。", "wv"),
     "went": False, "info": [{"label": "注意", "text": "リビア国境に近く、軍に見学を止められることがある", "src": s("wv")}],
     "maps": maps("Bilad er-Rum Siwa"),
     "photo": photo("bilad", "岩山の斜面に掘られた、ビラド・エル・ルームの墓")},
    {"key": "market", "town": "siwa", "name": "シャーリー前の市場とみやげ物", "local": loc("ميدان السوق", "Midan es-Souq", "wander"),
     "rank": 2, "what": t("シャーリーの入口に、みやげ物の通りがある。刺繍・ランプ・バスソルト・瓶詰めのオリーブとオリーブオイルが並ぶ。夜9時ごろも開いている。", "arukikata"),
     "went": False, **at("shali"),
     "info": [{"label": "デーツの店", "text": "デーツ専門の店が市場の広場のまわりに集まっている", "src": s("wv")}], "maps": maps("Siwa market square"),
     "links": {"buy": ["embroidery", "lamps", "bathsalt", "oliveoil", "dates"]},
     "photo": photo("market", "塩のランプが灯る、みやげ物の店の中")},
]

# ------------------------------------------------------------------ やりたいこと
todos = [
    todo("shali", "泥の城塞シャーリーに登りたい！", "13世紀からの泥と塩のれんがの町を、頂上まで", {
        "what": [t("シワのもとの町、シャーリーの細い路地を歩いて、頂上まで登る。", "wv", "wild")],
        "why": [t("13世紀の初めにできた町で、1920年代まで町の中心だった。ケルシェフ（塩と泥のれんが）とヤシの幹で建てた家と壁が、山のように重なって残る。", "wv", "enwp"),
                t("頂上の古いモスク（アティーク・モスク）は1106〜1107年に建った。", "atiqwp")],
        "how": [t("入口はみやげ物の通り。町の中心から歩いて行ける。", "arukikata")],
        "money": [t("入場は無料。", "wild")],
        "tips": [t("夕暮れどきがいい。登るのは明るいうちに。頂上からは、ヤシの林のオアシスが見渡せる。", "wild", "arukikata")],
    }, link_see=["shali", "atiq"], ph="do"),
    todo("oracle", "アモン神殿の丘に立ちたい！", "アレクサンドロス大王が神託を受けに来た場所", {
        "what": [t("アグルミの丘の上の、アモン神殿（神託所）の遺跡を見に行く。", "wv")],
        "why": [t("紀元前570年ごろにアモン神のために建てた神殿。紀元前331年にアレクサンドロス大王が、神託を受けに来た。", "wv", "enwp"),
                t("丘の上からは、神殿とオアシスのヤシの林が一緒に見える。", "wild")],
        "how": [t("町から東へ4km。自転車かトゥクトゥクで行く。", "wv", "wild")],
        "money": [t("外国人の大人120ポンド（約360円）・学生60ポンド（約180円）。9時から17時（2024年11月の料金表）。", "mota")],
        "tips": [t("南400mのウンム・ウベイダ神殿の跡も、近い。", "wv")],
    }, link_see=["aghurmi", "umm"], ph="do"),
    todo("cleopatra", "クレオパトラの泉で泳ぎたい！", "ヤシの林の中に湧く、29℃の丸い温泉の池", {
        "what": [t("天然の温泉が湧く岩の池、クレオパトラの泉で泳ぐ。", "wv", "arukikata")],
        "why": [t("水温は29℃ほど。地元の人も旅行者も泳ぐ場所で、まわりにカフェや店が並ぶ。クレオパトラとの結びつきは言い伝え。", "wv", "arukikata")],
        "how": [t("町の中心から3km。自転車で15分、トゥクトゥクならすぐ。", "wild")],
        "money": [t("入場は無料。", "wild")],
        "tips": [t("10時前に着くと空いていて、水がきれい。地元の人が集まる場所なので、水着の上にTシャツとズボンを着て入る。", "wild"),
                 t("水の深さは5mほどで、にごっている。階段は藻で滑る。", "arukikata")],
    }, link_see=["cleopatra"], ph="do"),
    todo("fatnas", "湖に沈む夕日を見たい！", "ヤシの木のカフェで紅茶を飲みながら", {
        "what": [t("ファトナス島（ファンタジー島）のカフェで、シワ湖に沈む夕日を見る。", "wv", "wild")],
        "why": [t("シワ湖が土でうまり、岸とつながった島。温泉が湧き、緑のなかのカフェで紅茶を飲める。", "wv")],
        "how": [t("町の西6km。町から自転車ですぐ。トゥクトゥクの往復は250〜400ポンド（約750〜1,190円。待ち時間こみ）。", "wv", "wild")],
        "tips": [t("虫が多いので、虫よけを持って行く。", "wv"),
                 t("島のカフェは、シワの紅茶と生ジュースを出す。", "wild")],
    }, link_see=["fatnas", "lake"], link_eat=["siwatea", "juice"], ph="do"),
    todo("saltpool", "塩の池にぷかぷか浮かびたい！", "エメラルドグリーンの水に、体がらくに浮く", {
        "what": [t("塩を掘った跡にできた塩の池で、水に浮かぶ。", "wild", "arukikata")],
        "why": [t("池のふちには塩の結晶が白く固まっていて、水はエメラルドグリーン。ミネラルの多い水は、肌によいと言われる。", "wild", "arukikata")],
        "how": [t("シャーリーから車で10分ほど。", "arukikata")],
        "money": [t("入場は無料。かかるのは行くための車賃だけ。", "wild")],
        "tips": [t("池のふちの岩と塩の結晶はとがっているので、ひものあるサンダルで行く。更衣室は無く、塩の山のかげで着替える。", "arukikata"),
                 t("広いので、人の少ない場所をすぐ見つけられる。", "arukikata")],
    }, link_see=["saltpools"], ph="do"),
    todo("safari", "砂丘の海でサファリしたい！", "冷たい泉と温泉と、砂すべり", {
        "what": [t("四輪駆動で大砂海に入り、砂丘のあいだの泉や温泉を巡る。", "swserv", "arukikata")],
        "why": [t("シワの東には、グレート・サンド・シーの砂丘が広がる。冷たい泉と温泉、貝の化石の出る「化石の海」が隠れていて、砂丘ですべる遊びもある。", "swserv", "sandwp"),
                t("ビル・ワヒドは、砂丘に囲まれた泉。休憩所に無料の席・温泉（35℃ほど）・更衣室・簡単なシャワー・カフェがある。", "arukikata")],
        "how": [t("砂漠に入るには警察の許可が要る。ツアーか案内の人と行き、自分の四輪駆動で入るのはすすめられていない。", "arukikata", "swfaq")],
        "money": [t("車と運転手の半日（約4時間）は5,500ポンド（約16,400円）、1日は6,500ポンド（約19,400円）で、1台に4〜6人（2026年10月）。国立公園の許可料が1人1日10ドル（約1,600円）別にかかる。", "swprices")],
    }, link_see=["birwahed", "dunes"], ph="do"),
    todo("camp", "砂漠で満天の星を見たい！", "砂丘のまん中のキャンプで一晩", {
        "what": [t("砂漠のキャンプに泊まり、夕焼けと星空を見る。", "swserv", "swprices")],
        "why": [t("砂丘で夕日を見て、キャンプでその場で作った夕食を食べ、甘いシワの紅茶を飲んで、星の下で眠る。", "swserv")],
        "how": [t("ツアーに入って行く。泊まりの行程には、国立公園の許可料・砂漠のドライブ・昼食・夕食・朝食とキャンプが入っている。", "swprices")],
        "money": [t("泊まりのツアーは1〜2人で1人4,500ポンド（約13,400円）、3人で4,000ポンド（約11,900円）、4〜6人で3,200ポンド（約9,500円）（2026年10月）。", "swprices"),
                  t("天体望遠鏡の星空観察は1人30ドル（約4,800円）、1時間半から2時間。", "swprices")],
    }, link_see=["dunes"], link_eat=["siwatea"], ph="do"),
    todo("dates", "シワのデーツを味わいたい！", "ヤシの林が育てた、砂漠のおやつ", {
        "what": [t("市場のデーツの店で、シワのデーツを買って食べる。", "wv")],
        "why": [t("シワには28万本のナツメヤシがあり、1年におよそ2万5,000トンのデーツがとれる。エジプトの生産の2%ほど。", "giahs"),
                t("アーモンドやチョコレートを詰めたデーツも売られている。", "wv")],
        "how": [t("デーツの専門店は、市場の広場のまわりに集まっている。", "wv")],
        "tips": [t("オリーブの瓶詰めやオリーブオイルも、みやげ物の通りに多い。", "arukikata")],
    }, link_see=["market"], link_eat=["dates", "stuffeddates", "datecake"], ph="do"),
]

# ------------------------------------------------------------------ 食べたいもの
eat_items = [
    dish("koshary", "コシャリ（豆と米とパスタの混ぜごはん）", "Koshary", ["local", "quick"], False, False,
         t("レンズ豆・米・マカロニなどを混ぜた料理で、国民食と考える人もいる。フライドオニオンをのせる。", "egcuis", "jakoshari")),
    dish("ful", "フール・ミダンメス（そら豆の煮込み）", "Ful medames", ["local", "quick"], False, False,
         t("そら豆をつぶして煮た、エジプトでいちばん人気の料理の1つ。パン（エイシュ・バラディ）にのせて食べる。", "egcuis"), ["abdu"]),
    dish("taameya", "ターメイヤ（そら豆のコロッケ）", "Ta'ameya", ["local", "quick"], False, False,
         t("そら豆で作るエジプトのファラフェル。生のトマト・ゴマのペースト（タヒーナ）・ルッコラを添える。", "egcuis"), ["abdu"]),
    dish("molokhiya", "モロヘイヤのスープ", "Molokhiya", ["local"], False, None,
         t("刻んだモロヘイヤ（ジュートの葉）を、にんにくとコリアンダーを炒めたものと煮る緑のスープ。鶏やうさぎを合わせることもある。モロヘイヤはシワの畑でも育てられている。", "egcuis", "giahs"),
         pork_note=t("鶏やうさぎを合わせる作りが書かれている。豚は書かれていない。", "egcuis")),
    dish("feteer", "フェティール・メシャルテト（層のパイ）", "Feteer meshaltet", ["local", "quick"], False, None,
         t("薄く伸ばした生地を何層にも重ねて焼く、パイのようなパン。肉や野菜を挟んだおかず系と、甘い作りがある。", "egcuis", "wv"),
         pork_note=t("肉の種類は出どころに書かれていない。店で確かめる。", "wv")),
    dish("eish", "エイシュ・バラディ（ふくらむ丸いパン）", "Eish baladi", ["local", "quick"], False, False,
         t("厚めで、中が空洞になるピタ。どの食事にも添えて、料理をすくったり、ケバブやファラフェルを包んだりする。", "egcuis")),
    dish("kofta", "コフタとケバブ（炭火の串焼き）", "Kofta & Kabab", ["local"], False, None,
         t("羊や牛を炭で焼いた料理で、ムシュウィヤートと呼ばれる。", "egcuis", "wv"),
         pork_note=t("羊と牛が多いと書かれている。店で確かめる。", "egcuis")),
    dish("pigeon", "ハマーム・マフシー（鳩の詰め物）", "Hamam mahshi", ["local"], False, False,
         t("鳩・鶏・鴨は、エジプトでよく食べる肉。シワのレストランの献立にも、詰め物をした鳩が載る。", "egcuis", "wv")),
    dish("mahshi", "マフシー（米を詰めた野菜）", "Mahshi", ["local"], False, None,
         t("米を詰めた野菜やぶどうの葉の料理。エジプト料理の代表の1つ。", "egcuis"),
         pork_note=t("米と野菜の詰め物。肉が入る作りは出どころに書かれていない。", "egcuis")),
    dish("couscous", "クスクス", "Couscous", ["local"], False, None,
         t("シワの食堂の献立に、野菜の煮込み・肉・サラダと並んで載る。", "wv", "wander"), ["abdu"],
         pork_note=t("肉の種類は出どころに書かれていない。店で確かめる。", "wv")),
    dish("hummus", "フムスとサラダ（前菜）", "Hummus", ["local"], False, False,
         t("エジプトの食事は、パンと一緒に、サラダ・フムス・チーズなどの前菜から始まる。", "egcuis")),
    dish("domiati", "ドゥミヤーティ（白いチーズ）", "Domiati", ["local"], False, False,
         t("エジプトでいちばん食べられている白いチーズ。エジプトのチーズ作りは第1王朝の時代までさかのぼる。", "egcuis")),
    dish("shawarma", "シャワルマ（肉のそぎ切りを巻いたもの）", "Shawarma", ["quick"], False, None,
         t("エジプトの屋台や食堂でよく見る、肉のそぎ切りを巻いた軽食。", "egcuis"),
         pork_note=t("肉の種類は出どころに書かれていない。店で確かめる。", "egcuis")),
    dish("dates", "シワのデーツ", "Dates", ["sweets", "quick"], False, False,
         t("シワのナツメヤシの実。エジプトの生産のおよそ2%がシワでとれる。デーツ専門の店が、市場の広場のまわりにある。", "giahs", "wv")),
    dish("stuffeddates", "アーモンドやチョコを詰めたデーツ", "Dates", ["sweets", "quick"], False, False,
         t("普通のデーツのほかに、アーモンドやチョコレートを詰めたものも売られている。", "wv")),
    dish("datecake", "デーツとチョコレートのケーキ", "Date chocolate cake", ["sweets"], False, False,
         t("シャーリーの入口の食堂のデザートとして、コナファとともに挙げられている。", "wv")),
    dish("olives", "シワのオリーブ", "Olives", ["local", "quick"], False, False,
         t("シワはオリーブの産地で、1年の収穫は2万7,500トン。瓶詰めのオリーブも店に多い。", "giahs", "arukikata"), ["ola"]),
    dish("konafa", "コナファ（細い麺の菓子）", "Kunafa", ["sweets"], False, False,
         t("細い麺状の生地にナッツやクリームを詰めた菓子。ラマダンの季節の定番でもある。", "egcuis", "wv")),
    dish("basbousa", "バスブーサ（セモリナのケーキ）", "Basbousa", ["sweets"], False, False,
         t("セモリナ・砂糖・バター・ナッツで作る、エジプトの定番の菓子。", "egcuis")),
    dish("qatayef", "カターイフ（ラマダンの菓子）", "Qatayef", ["sweets"], False, False,
         t("ラマダンに、日没の食事の席に出る菓子。", "egcuis")),
    dish("baklava", "バクラワ（ナッツのパイ）", "Baqlawa", ["sweets"], False, False,
         t("エジプトの人気の菓子。菓子の材料には、デーツ・はちみつ・アーモンドもよく使う。", "egcuis")),
    dish("siwatea", "シワの紅茶（赤いお茶）", "Siwan tea", ["drinks"], False, False,
         t("砂漠のサファリでよく出る赤いお茶で、たいていのレストランにある。畑ではシワのスペアミントも育てられている。", "wv", "giahs"), ["muhra"]),
    dish("tea", "ミント入りの紅茶", "Shai", ["drinks"], False, False,
         t("紅茶はエジプトの国民的な飲み物で、ミントを足すのが人気。グラスに入れて出す。", "egcuis"), ["muhra"]),
    dish("karkadeh", "カルカデ（ハイビスカスのお茶）", "Karkadeh", ["drinks"], False, False,
         t("ハイビスカスの萼のお茶。とても甘くして冷やして飲むことが多い。シワでもハイビスカスが育てられている。", "egcuis", "giahs")),
    dish("coffee", "エジプトのコーヒー", "Ahwa", ["drinks"], False, False,
         t("小さなポットで煮出すトルコ風のコーヒー。砂糖の量を頼んで出してもらう。", "egcuis"), ["tekeyet"]),
    dish("juice", "フレッシュジュース", "Asir", ["drinks"], False, False,
         t("カフェでは、果物の生ジュースを出す。さとうきびのジュース（アシール・アサブ）も人気。", "wild", "egcuis"), ["cleoshops", "tekeyet", "abdu"]),
    dish("sahlab", "サハラブ（温かい甘い飲み物）", "Sahlab", ["drinks"], False, False,
         t("ミント・シナモン・しょうがなどのハーブティーと並んで、よく飲まれる。", "egcuis")),
    dish("tamrhindi", "タムル・ヒンディ（タマリンドの冷たい飲み物）", "Tamr hindi", ["drinks"], False, False,
         t("夏によく飲む、酸っぱい冷たい飲み物。アラビア語の名前は「インドのデーツ」。", "egcuis")),
]

# ------------------------------------------------------------------ 買いたいもの
buy_items = [
    {"key": "dates", "name": "デーツ", "local": loc("Dates", "Dates", "egcuis"),
     "what": t("シワのナツメヤシの実。デーツ専門の店が、市場の広場のまわりにある。", "wv", "giahs"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "stuffeddates", "name": "詰め物のデーツ", "local": loc("Dates", "Dates", "egcuis"),
     "what": t("アーモンドやチョコレートを詰めたデーツ。", "wv"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "olives", "name": "オリーブの瓶詰め", "local": loc("Olives", "Olives", "egcuis"),
     "what": t("「シワ・オリーブ」と書かれた瓶詰めのオリーブの実が、みやげ物の通りに多く並ぶ。", "arukikata"),
     "alcohol": False, "stores": [STORES["shalimarket"], STORES["cleoshops"]], "went": False},
    {"key": "oliveoil", "name": "オリーブオイル", "local": loc("Olive oil", "Olive oil", "egcuis"),
     "what": t("シワはオリーブの産地で、瓶入りのオイルも多く売られている。", "arukikata", "giahs"),
     "alcohol": False, "stores": [STORES["shalimarket"], STORES["cleoshops"]], "went": False},
    {"key": "bathsalt", "name": "バスソルト", "local": loc("Bath salt", "Bath salt", "egcuis"),
     "what": t("塩の池のあるシワらしく、バスソルトもたくさん売られている。", "arukikata"),
     "alcohol": False, "stores": [STORES["shalimarket"]], "went": False},
    {"key": "embroidery", "name": "刺繍のもの", "local": loc("Embroidery", "Embroidery", "egcuis"),
     "what": t("エジプトらしい刺繍のアイテム。シワの伝統の婚礼衣装は、赤・オレンジ・緑・黒の刺繍に、貝やビーズを飾る。", "arukikata", "wv"),
     "alcohol": False, "stores": [STORES["shalimarket"], STORES["cleoshops"]], "went": False},
    {"key": "lamps", "name": "ランプ", "local": loc("Lamps", "Lamps", "egcuis"),
     "what": t("ランプの店が、シャーリーの入口のみやげ物の通りに並ぶ。", "arukikata"),
     "alcohol": False, "stores": [STORES["shalimarket"]], "went": False},
    {"key": "baskets", "name": "ヤシの葉のかご", "local": loc("Palm baskets", "Palm baskets", "egcuis"),
     "what": t("ヤシの葉で編んだかごは、シワのみやげの定番。昔から、ヤシの葉の細工に飾りを施して織ってきた。", "wv", "giahs"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "jewelry", "name": "ジュエリー", "local": loc("Jewelry", "Jewelry", "egcuis"),
     "what": t("地元の工芸品やジュエリーが、人気のみやげ物に挙げられている。", "wv"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "tealeaves", "name": "シワの茶葉", "local": loc("Siwan tea", "Siwan tea", "egcuis"),
     "what": t("赤い茶葉と緑の茶葉が、デーツとオリーブの店で売られている。", "wv"),
     "alcohol": False, "stores": [], "went": False},
]

# ------------------------------------------------------------------ どんな街
P = {
    "shali": [[29.2125, 25.5135], [29.2125, 25.5295], [29.2085, 25.5305], [29.1985, 25.5295], [29.1975, 25.5195], [29.2035, 25.5135]],
    "cleo": [[29.2085, 25.5385], [29.2085, 25.5575], [29.1965, 25.5585], [29.1845, 25.5565], [29.1845, 25.5425], [29.1955, 25.5385]],
}

areas = [
    {"key": "shali", "name": "シャーリー周辺", "local": loc("شالي", "Shali", "arwp"),
     "tone": t("泥の城塞シャーリーのまわりに、古いモスクと食堂、みやげ物の通りが集まる、町の中心。", "arukikata", "wv"),
     "center": at("shali"),
     "range": {"polygon": P["shali"], "how": "シャーリー・アティーク・モスク・死者の山・町の食堂が並ぶ通りを囲んだおおよその範囲", "src": osm("shali") + osm("mawta")},
     "landmarks": [lm("shali", "シャーリー", "Shali"), lm("atiq", "古いモスク", "Al-Masjid al-Atiq")],
     "went": False,
     "name_src": [{"name": SRC["arukikata"][0], "url": SRC["arukikata"][1], "seen": SEEN, "words": "シャーリーの入り口周辺（目印＋周辺。docs/guide-copy.md 5章の2）"}]},
    {"key": "cleo", "name": "クレオパトラの泉周辺", "local": loc("عين كليوباترا", "Ain Cleopatra", "arwp"),
     "tone": t("泉のまわりに店とレストランが並ぶ、にぎやかな一帯。東にアモン神殿の丘が、南にダクルール山がある。", "arukikata", "wv"),
     "center": at("cleo"),
     "range": {"polygon": P["cleo"], "how": "クレオパトラの泉・アモン神殿・ウンム・ウベイダ神殿・ダクルール山を囲んだおおよその範囲", "src": osm("cleo") + osm("aghurmi")},
     "landmarks": [lm("cleo", "クレオパトラの泉", "Ain Cleopatra"), lm("aghurmi", "アモン神殿", "Aghurmi")],
     "went": False,
     "name_src": [{"name": SRC["arukikata"][0], "url": SRC["arukikata"][1], "seen": SEEN, "words": "クレオパトラの温泉周辺（目印＋周辺）"}]},
]

about = {
    "cards": [
        {"key": "water", "title": "化石の水", "text": "海面より低いくぼ地で、4万年前の雨が地下にためた「化石の水」が湧く。水はこの、減る一方の地下水から。",
         "src": s("wv")},
        {"key": "oracle", "title": "大王の神託", "text": "紀元前331年、アレクサンドロス大王がアモン神殿へ神託を受けに来た。神殿は紀元前570年ごろの建物。",
         "src": s("wv", "jawp")},
        {"key": "palms", "title": "ヤシとオリーブの畑", "text": "28万本のナツメヤシとオリーブの畑。この畑の仕組みは、2016年に世界農業遺産になった。",
         "src": s("giahs", "jawp")},
    ],
    "why_src": [
        {"name": SRC["arukikata"][0], "url": SRC["arukikata"][1], "seen": SEEN, "words": "「秘境」「温泉があちこち」「遺跡」「塩湖」"},
        {"name": SRC["veltra"][0], "url": SRC["veltra"][1], "seen": SEEN, "words": "「ヤシの木々に囲まれた美しい泉や、塩湖」「アモン神殿」「泥レンガの街並み」"},
        {"name": SRC["jawp"][0], "url": SRC["jawp"][1], "seen": SEEN, "words": "アレクサンドロス大王の神託・2016年の世界農業遺産"},
    ],
    "areas": areas,
}

catch = [
    {"text": "ヤシの木に抱かれた 砂漠のオアシス", "type": "型2（決まった動詞＋呼び名。手本「アルプスに抱かれた 中世の街 ザルツブルク」。日本の頁にシワの愛称が見つからないので型3は使えない）", "src": s("veltra", "arukikata")},
    {"text": "神託の歴史を語る 砂漠のオアシス", "type": "型2（決まった動詞＋呼び名。手本「歴史を語る王都」）", "src": s("veltra", "jawp")},
    {"text": "砂漠に抱かれた 秘境のオアシス", "type": "型2（決まった動詞＋呼び名）", "src": s("arukikata")},
]

# ------------------------------------------------------------------ 基本情報
basics = {
    "summary": [
        {"key": "season", "title": "旬の季節", "text": "平年の最高気温が20〜26℃台になるのは11〜3月。7〜8月は40℃を超える。", "src": s("enwp")},
        {"key": "safety", "title": "治安", "text": "外務省の危険情報で、シワ・オアシスはレベル1（十分注意）。リビア国境地帯はレベル3（渡航中止）。", "src": s("mofa")},
        {"key": "budget", "title": "予算", "text": "自転車の貸し出しは1日60〜100ポンド（約180〜300円）、コシャリなどの食事は50〜90ポンド（約150〜270円）。", "src": s("wild")},
        {"key": "transit", "title": "移動", "text": "町のなかは歩き・自転車・トゥクトゥク。砂漠へは案内の人と行く。", "src": s("wild", "swfaq")},
    ],
    "guide": [
        {"key": "airport", "title": "シワへの行きかた", "points": [
            t("カイロからもアレクサンドリアからも、西デルタ社のバスで行く。カイロのトゥルゴマン駅発は夜に出て、朝8時ごろ着き、550ポンド（約1,640円）ほど。", "wild", "swprices"),
            t("アレクサンドリアのモハッラム・ベク駅からは、10時ごろ発で18時ごろ着。1日3便ほどで、夜10時発もある。320〜550ポンド（約950〜1,640円）。", "wild"),
            t("切符は、24〜48時間前に駅の窓口で買う。ネットの代行サイトは、窓口の2倍以上の値段のことがある。", "wild"),
            t("マルサ・マトルーフで乗り継ぐ方法もある。カイロやアレクサンドリアからマルサ・マトルーフまで約225ポンド（約670円）、マルサ・マトルーフからシワのミニバスは約120ポンド（約360円）で、満席になりしだい出る。", "wild"),
            t("マルサ・マトルーフを過ぎると警察の検問が多い。パスポートはすぐ出せるところに入れておく。", "wild")]},
        {"key": "transit", "title": "町のなかの動きかた", "points": [
            t("町はせまく、見どころの多くは歩き・自転車・トゥクトゥクで行ける。", "wild"),
            t("自転車は1日60〜100ポンド（約180〜300円）。宿か近くの店で借りる。", "wild"),
            t("トゥクトゥクは1台の値段で、塩湖やファトナス島への往復が250〜400ポンド（約750〜1,190円。待ち時間こみ）。乗る前に値段を決めておく。", "wild"),
            t("砂漠に入るには警察の許可が要る。町から車で10分ほどで砂漠に入り、入口で砂漠専門の運転手に代わる。自分の四輪駆動で入るのは、すすめられていない。", "arukikata", "swfaq"),
            t("四輪駆動の車は1日5,000ポンド（約14,900円）で、シワの町・マラキ・アブ・シュルーフのあたりまで行ける。シワの人の案内は1日1,500ポンド（約4,470円）。", "swprices")]},
        {"key": "pay", "title": "お金のこと", "points": [
            t("通貨はエジプトポンド（EGP）。1ポンドは約3.0円（2026年12月4日）。", "erapi"),
            t("現金を持って行く。ATM は町に2台しかなく、よく止まる。", "wild"),
            t("ビル・ワヒドなど、国立公園の許可料が要る砂漠の場所がある。外国人は1人1日10ドル（約1,600円）。", "swprices"),
            t("ホテルは1泊600〜900ポンド（約1,790〜2,680円）の安宿から、ふつうの宿は2人部屋1,600ポンドほど（約4,770円）。", "wild", "swprices")]},
        {"key": "sim", "title": "ネットと携帯", "points": [
            t("シワのネットはあてにならない。ほとんどの宿の Wi-Fi は遅く、砂漠の風の日には切れる。", "wild"),
            t("町の中心とシャーリーの近くは、4G が思ったより安定している。自転車で塩湖のまわりを走るときの地図のために、自分の eSIM を用意しておくと安心。", "wild")]},
        {"key": "safety", "title": "気をつけること", "points": [
            t("地元の人の多い町なので、肩と鎖骨の隠れる服と、ゆったりしたズボンで歩く。クレオパトラの泉では、水着の上にTシャツとズボンを着て入る。", "wild"),
            t("病院は小さい。大きな病気やけがは、カイロやアレクサンドリアまで10〜12時間かかる。保険に入っておく。", "wild"),
            t("エジプトでは、スリ・ひったくり・偽の警官などの詐欺が多く起きている。", "mofabasic"),
            t("リビア国境に近いので、マラキなどでは軍に見学を止められることがある。リビア国境地帯は外務省がレベル3（渡航中止）にしている。", "wv", "mofa"),
            t("軍や警察の施設の写真は、撮ってはいけない。人を撮るときは先に聞く。", "mofabasic")]},
        {"key": "phrases", "title": "アラビア語のひとこと", "phrases": [
            {"local": "ahlan", "roman": "ahlan", "kana": "アハラン", "ja": "こんにちは"},
            {"local": "es-salāmu `alēku", "roman": "es-salamu aleku", "kana": "アッサラーム・アレイコ", "ja": "こんにちは（あらたまって）"},
            {"local": "SàbâH el khēr", "roman": "sabah el kher", "kana": "サバーフ・エル・ヘイル", "ja": "おはようございます"},
            {"local": "shokràn", "roman": "shokran", "kana": "ショクラン", "ja": "ありがとう"},
            {"local": "el `afw", "roman": "el afw", "kana": "エル・アフウ", "ja": "どういたしまして"},
            {"local": "aywa", "roman": "aywa", "kana": "アイワ", "ja": "はい"},
            {"local": "la", "roman": "la", "kana": "ラ", "ja": "いいえ"},
            {"local": "men fàDlàk", "roman": "men fadlak", "kana": "ミン・ファドラク", "ja": "お願いします（男性に）"},
            {"local": "ba`de eznak", "roman": "bade eznak", "kana": "バアデ・エズナク", "ja": "すみません（男性に）"},
            {"local": "ma`as-salāma", "roman": "maa salama", "kana": "マアッサラーマ", "ja": "さようなら"}],
         "phrases_src": s("wvphrase")},
    ],
    "budget": {"days": [], "extras": [
        {"label": "自転車を借りる（1日）", "local": "60〜100", "yen": "180〜300", "src": s("wild")},
        {"label": "トゥクトゥクの往復（塩湖・ファトナス島）", "local": "250〜400", "yen": "750〜1,190", "src": s("wild")},
        {"label": "アモン神殿・死者の山の入場（外国人の大人）", "local": "120", "yen": "360", "src": s("mota")},
        {"label": "コシャリなどの食事", "local": "50〜90", "yen": "150〜270", "src": s("wild")},
        {"label": "レストランの夕食", "local": "250〜400", "yen": "750〜1,190", "src": s("wild")},
        {"label": "安宿の1泊", "local": "600〜900", "yen": "1,790〜2,680", "src": s("wild")},
        {"label": "砂漠の泊まりのツアー（1〜2人で、1人あたり）", "local": "4,500", "yen": "13,400", "src": s("swprices")}]},
    "packing": [
        {"key": "cash", "text": "ポンドの現金をたっぷり。ATM は町に2台だけで、よく止まる。", "src": s("wild")},
        {"key": "swim", "text": "水着と、上に着るTシャツとズボン。泉でも塩の池でも使う。", "src": s("wild")},
        {"key": "sandals", "text": "ひものあるサンダル。塩の池のふちは結晶がとがっている。", "src": s("arukikata")},
        {"key": "bug", "text": "虫よけ。ファトナス島は虫が多い。", "src": s("wv")},
        {"key": "passport", "text": "パスポート。マルサ・マトルーフを過ぎると、検問で見せる。", "src": s("wild")},
        {"key": "insurance", "text": "海外旅行の保険。大きな病院は、カイロかアレクサンドリアまで10〜12時間かかる。", "src": s("wild")}],
    "climate": {"where": "シワ（1961〜1990年の平年値。NOAA）", "src": s("enwp"), "months": [
        {"month": f"{i + 1}月", "high": h, "low": lo, "rain_mm": mm} for i, (h, lo, mm) in enumerate([
            (19.8, 6.1, 2.5), (22.1, 7.3, 3.5), (26.2, 10.9, 1.8), (31.6, 14.8, 0.5), (36.1, 19.3, 0.1), (39.7, 22.6, 0.0),
            (40.2, 24.3, 0.0), (40.4, 24.6, 0.0), (37.3, 21.8, 0.1), (32.8, 17.2, 0.6), (26.3, 12.1, 1.3), (21.2, 7.8, 1.5)])]},
    "emergency": {
        "numbers": [{"no": "122", "what": "警察", "src": s("mofabasic")},
                    {"no": "126", "what": "観光警察（観光地・ホテルでの被害）", "src": s("mofabasic")},
                    {"no": "123", "what": "救急", "src": s("mofabasic")},
                    {"no": "180", "what": "消防", "src": s("mofabasic")}],
        "embassy": {"name": "在エジプト日本国大使館（カイロ）", "exists": True, "address": "81 Corniche El Nil Street, Maadi, Cairo",
                    "tel": "（市外局番02）2528-5910", "url": "https://www.eg.emb-japan.go.jp/itprtop_ja/index.html",
                    "text": "日本の大使館はカイロにあり、シワからはとても遠い。パスポートをなくしたら、警察に届けてから大使館に連絡する。",
                    "src": s("mofabasic"),
                    "maps": "https://www.google.com/maps/search/?api=1&query=Embassy+of+Japan+Cairo&hl=ja"}},
    "holidays": {"text": "ラマダンの1か月は、シワの人の多くが店を閉めて家で過ごす。10月には、ダクルール山の麓にシワの人が集まるシヤーハ祭りがある。", "src": s("enwp")},
    "time": {"text": "エジプトは東ヨーロッパ時間（UTC+2）で、日本より7時間遅い。4月の最終金曜から10月の最終木曜までは夏時間（UTC+3）で6時間遅い。",
             "src": s("wptime")},
}

unknown = [
    {"what": "アモン神殿・死者の山の、金曜と閉まる時刻", "why": "エジプト観光・考古省の2024年11月の表は9時から17時。Wikivoyage は死者の山を9時から15時（金曜は正午まで）と書くが、日付が古い"},
    {"what": "シャーリーの頂上までの登れる範囲と、古いモスクの中に入れるか", "why": "登れることは2026年の記事にあるが、モスクに入れるかを書いた出どころが見つからない"},
    {"what": "ビル・ワヒドの許可料の払いかた（どこで・いつ）", "why": "金額（外国人1人1日10ドル）は2026年10月の表にあるが、払う場所を書いた頁が見つからない"},
    {"what": "カイロ発のバスの夜の出発時刻", "why": "Siwawi（2025年）は21時30分、2026年の旅行記は22時と書き、食い違う"},
    {"what": "大砂海の日帰りと泊まりツアーの、1人旅の値段", "why": "2026年10月の表は、車1台か数人ぶんの値段。1人旅は問い合わせて決めると書かれている"},
    {"what": "渡り鳥が集まる季節", "why": "シワ湖に渡り鳥が集まることは書かれているが、いつ行けば見られるかの2024年以降の出どころが見つからない"},
    {"what": "ヤシの葉のかご・ジュエリー・茶葉を買える店", "why": "売られていることは Wikivoyage にあるが、店の名前と、いまも売っていることを書いた2024年以降の出どころが見つからない"},
    {"what": "ウンム・ウベイダ神殿・ダクルール山・ザイトゥーン村の入場料と開く時間", "why": "エジプト観光・考古省の2024年11月の表に、この3か所の行が見つからない"},
    {"what": "ファトナス島のカフェのいまの値段", "why": "紅茶と生ジュースがあることは2026年の記事にあるが、値段は書かれていない"},
    {"what": "町の中心のレストランの献立と値段（オラ・アブドゥ・テケイェットなど）", "why": "店の頁の「1人200〜400ポンド」の目安だけ。品ごとの値段が書かれた2024年以降の献立が見つからない"},
]

# ------------------------------------------------------------------ 行った箱（配信の facts の行。2025-05-09〜05-14）
# 行った箱は、ガイドの品にだけ肉付けする（facts から品を作らない）。この街の日のあやと島カードは使っていない。
# 厚い所は記事にした: 塩湖（lake。05-10 の4本）・夕日の席と暑さと星（sunset。05-10 の夜と 05-11）。
# **ファトナス島の品に結んだ根拠**: 05-11 の配信が「ファントムアイランドに行き、座る場所や飲み物が多く、マンゴーの飲み物も美味しかった」と
# 言い、05-10 の夕方の配信に「島に近づくほど電波が良い」「足こぎボート」「水辺の席」「マンゴージュース」が在る（島の名前は 05-10 の行に無い）。
# 使わなかった行: 確かめが要る行（verify）・チャットが出どころの行（via）・どの品にも結べない行（食べ物の屋台・宿・ツアーの値段など）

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


# 配信（日付順）。05-10 は6本
BUS = "jX6NIopOoLY"    # 05-09 夜行バスで着いた日
CAR = "h8mxqPKtVoo"    # 05-10 ツアーの車で出発
RD = "TI2MBw1UTEQ"     # 05-10 塩の道と湖に着いた回
SW = "dRodwhG8esg"     # 05-10 湖で浮いた回
SL = "b0j3eqiK4jY"     # 05-10 塩湖・ヤシの森・泉・神殿
FOOD = "8jKvOuhS-Wc"   # 05-10 ドライバーさん推薦のレストラン
HEAT = "QmUl3HrOOC4"   # 05-10 39度の暑さ・泉・オアシスへ
SUN = "x6s9FF_lNlI"    # 05-10 夕日の席（水辺）
NEXT = "cisSYeOGDUE"   # 05-11 前日のふりかえり・デーツとオリーブ・星
DATE = "DldXnHtl2RI"   # 05-13 生のデーツ・フェターメシャレット
WALK = "AVJG-lUAZ8A"   # 05-14 最後の街歩き

LAKE = [f"{RD}@130#fact", f"{SW}@545#fact", f"{SW}@490#caution", f"{SW}@35#caution", f"{SL}@215#place", f"{SW}@455#quote"]
CLEO = [f"{BUS}@2340#place", f"{SL}@905#place", f"{HEAT}@2500#fact"]
ORACLE = [f"{SL}@965#place", f"{SL}@1140#fact"]
FATNAS = [f"{NEXT}@390#place", f"{SUN}@1630#move", f"{SUN}@1935#fact", f"{SUN}@1690#quote"]
STARS = [f"{NEXT}@700#fact", f"{NEXT}@760#quote"]
DATES = [f"{DATE}@95#food", f"{NEXT}@555#price", f"{NEXT}@580#price", f"{NEXT}@1280#caution"]
OLIVES = [f"{NEXT}@640#price", f"{NEXT}@650#caution", f"{NEXT}@840#food", f"{NEXT}@1180#fact"]

went(see, "saltpools", LAKE, f"{SW}@455#quote")
went(see, "aghurmi", ORACLE, f"{SL}@965#place")
went(see, "cleopatra", CLEO, f"{BUS}@2340#place")
went(see, "fatnas", FATNAS[:3], f"{NEXT}@390#place")

went(todos, "saltpool", LAKE, f"{SW}@455#quote")
went(todos, "oracle", ORACLE, f"{SL}@965#place")
went(todos, "cleopatra", CLEO, f"{BUS}@2340#place")
went(todos, "fatnas", FATNAS, f"{SUN}@1690#quote")
went(todos, "camp", STARS, f"{NEXT}@700#fact")
went(todos, "dates", DATES, f"{DATE}@95#food")

went(eat_items, "dates", DATES, f"{DATE}@95#food")
went(eat_items, "olives", OLIVES, f"{NEXT}@840#food")
went(eat_items, "juice", [f"{FOOD}@1490#food", f"{SUN}@1805#food", f"{SUN}@1930#food"], f"{SUN}@1805#food")
went(eat_items, "feteer", [f"{DATE}@1410#food"], f"{DATE}@1410#food")

went(buy_items, "dates", [f"{NEXT}@555#price", f"{NEXT}@580#price"], f"{NEXT}@555#price")
went(buy_items, "olives", [f"{NEXT}@640#price", f"{NEXT}@650#caution", f"{NEXT}@1180#fact"], f"{NEXT}@640#price")


def own(key: str, text: str, ids: list) -> None:
    """基本情報の札に、行った人の話を1つ足す（出どころの無い、facts だけを持つ字。行った箱に入る）"""
    g = next(g for g in basics["guide"] if g["key"] == key)
    g["points"].append({"text": text, "facts": [fx(i) for i in ids]})


own("airport", "カイロから深夜にバスに乗って、朝に着く予定が遅延を重ねて、約12時間かかりました。夜行バスは地元の人で満席で、"
               "首が取れそうになりながら寝たり起きたりでした。",
    [f"{BUS}@270#move", f"{BUS}@300#caution"])
own("transit", "車を持つ人は珍しいらしく、移動はバイクかトゥクトゥクの人が多いです。宿から大きなオアシスまでは、徒歩1時間ぐらい。"
               "夜に歩いて行くと、帰りに犬が鳴き出して怖かったです。",
    [f"{NEXT}@195#move", f"{WALK}@1920#move", f"{WALK}@1930#caution"])


book = {
    "_meta": {
        "何か": "シワ（シワ・オアシス）を「ガイドブック型の街の面」（/travel/egypt/siwa）にするための材料。行った街（2025-05-09〜05-14）。焼くのは python/guidebook_bake.py",
        "見張り": "python3 python/guide_book_check.py egypt/siwa（出どころの無い事実・座標の無い店・枠の外の座標）。マイマップの CSV も同じ道具が書く（--mymaps）",
        "出どころ": "事実を持つ欄には src（https と見た日）。座標は OpenStreetMap（Nominatim）。値段・営業・入場料・行きかたは2024年以降の出どころだけ（Wikivoyage の日付の無い値段と営業時間は使わない）。確かめきれないものは unknown へ",
        "行った": "行った街（2025-05-09〜05-14）。went は配信の facts の行だけを持つ（台本の「行った」の段。ファトナス島に結んだ理由はそこ）。骨組みの字には混ぜない",
        "円": "円は 1ユーロ＝58.33ポンド・173.95円（ポンドは2026年12月4日の ExchangeRate-API、円は同じ日の欧州中央銀行の参照レート）で直し、10円で丸めた",
        "地図": "多角形（range.polygon）は、その地区に入っている目印の座標を囲んで外へ広げた、おおよその範囲。区の境ではない。塩湖・ファトナス島・ビル・ワヒド・アブ・シュルーフなど遠い所は見どころマップの外（矢印）",
        "rank": "見たいものの rank は、初めての人に向けた見どころの大きさ（1 が定番）",
        "選んだ問い": "どんな街の問いは、日本語の頁がシワを語る「砂漠のまん中の水」「大王の神託」「ヤシとオリーブの畑」の3つ（about.why_src）",
        "足りない数": "見たいものが22に届かない分は、出どころの確かめられる名所を水増ししない（PR の本文）",
    },
    "city": {"key": "egypt/siwa", "name": "シワ・オアシス", "town": "siwa",
             "local": {"text": "سيوة", "lang": "ar", "roman": "Siwa", "src": s("arwp")}},
    "rate": {"text": "1ポンドは約3.0円。エジプトポンド（EGP）は変動相場で、円は1ユーロ＝58.33ポンド（2026年12月4日の ExchangeRate-API）と、1ユーロ＝173.95円（同じ日の欧州中央銀行の参照レート）で直した。",
             "src": s("erapi", "ecb"), "unit": "ポンド", "eur_local": 58.33, "eur_jpy": 173.95, "date": "2026-12-04"},
    "cover": {"catch": catch, "photo": photo("shali", "泥と塩のれんがの家が山のように重なるシャーリーの旧市街")},
    "about": about,
    "todo": todos,
    "see": see,
    "eat": {"kinds": [{"key": "local", "name": "エジプトの料理"}, {"key": "quick", "name": "安く手早く"},
                      {"key": "sweets", "name": "甘いもの"}, {"key": "drinks", "name": "飲み物"}], "items": eat_items},
    "buy": {"items": buy_items},
    "basics": basics,
    "unknown": unknown,
    "shorts": {"src": [{"name": "site/content/shorts.ts の章（チャンネルのショートのタブから焼いたもの）",
                        "url": "https://www.youtube.com/channel/UCCwutAH6ieHNvdyJAfSld7w/shorts", "seen": SEEN}], "items": []},
}

compose = {
    "_meta": {
        "何か": "シワのガイドブックの面（/travel/egypt/siwa）の組み立て。材料（guidebook.json）にあるのは事実で、ここにあるのは選びかたと並べかただけ。焼くのは python/guidebook_bake.py",
        "行った": "行った街。この街の日のあやと島カードは使っていないので、行った箱は話と場面だけ。話（story）は facts の行をつないだあやとの一人称（docs/guide-blog.md）で、記事のある品は要約だけ（article）。一言は節に1つ",
        "どんな街": "問いは日本語の頁がシワを語る3つ（材料の about.why_src）。前の街の問いを写していない",
        "題": "「シワ・オアシス観光ガイド」が頭（docs/island-misses.md #332・#333）",
    },
    "title": "シワ・オアシス観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜エジプト",
    "description": {"text": "エジプトの砂漠のオアシス、シワの観光ガイド。見どころマップと、やりたいこと{todo}つ（泥の城塞シャーリー、クレオパトラの泉、塩の池、砂丘のサファリと砂漠の星空）、シワのデーツとオリーブ。",
                    "facts": []},
    "persona": [
        "エジプトを周る20〜30代の個人旅行者。カイロから夜行バスで行くか、遠いので行くのをやめるか決めかねている（いちばん大事な読み手）",
        "塩の池・温泉・砂丘のサファリと、砂漠の星空を体験したい人",
        "アレクサンドロス大王の神託で知られるアモン神殿を見たい人",
    ],
    "terms": ["シワオアシス 観光", "シワ・オアシス 見どころ", "シワオアシス 行き方", "シワオアシス 地図", "シワ 砂漠 ツアー"],
    "published": "2026-12-04",
    "cover": {"catch": 0},
    "cards": {},
    "say": {"see": "saltpools", "todo": "fatnas"},
    "items": {
        "see/saltpools": {"story": {"text": "道の両側が塩で、雪のように真っ白でした。入ってみると、めちゃくちゃ浮きます。ただ、はしごが無くて出入りは難しく、湖の中では電波が消えました。",
                                    "facts": [f"{RD}@130#fact", f"{SW}@545#fact", f"{SW}@490#caution", f"{SW}@35#caution"]},
                          "article": "lake"},
        "todo/saltpool": {"story": {"text": "道の両側が塩で、雪のように真っ白でした。入ってみると、めちゃくちゃ浮きます。ただ、はしごが無くて出入りは難しく、湖の中では電波が消えました。",
                                    "facts": [f"{RD}@130#fact", f"{SW}@545#fact", f"{SW}@490#caution", f"{SW}@35#caution"]},
                          "article": "lake"},
        "see/aghurmi": {"story": {"text": "アモン神殿は、入れませんでした。ただ、そこから神殿もオアシスも見えて、綺麗でした。", "facts": ORACLE}},
        "todo/oracle": {"story": {"text": "アモン神殿は、入れませんでした。ただ、そこから神殿もオアシスも見えて、綺麗でした。", "facts": ORACLE}},
        "see/cleopatra": {"story": {"text": "クレオパトラの泉は、見に行ったけれど入りませんでした。電波が悪くて何も見られず、とんぼ帰りした日もあります。着いたのに、入るのをやめた日もありました。",
                                    "facts": CLEO}},
        "todo/cleopatra": {"story": {"text": "クレオパトラの泉は、見に行ったけれど入りませんでした。電波が悪くて何も見られず、とんぼ帰りした日もあります。着いたのに、入るのをやめた日もありました。",
                                     "facts": CLEO}},
        "see/fatnas": {"story": {"text": "ファントムアイランドは、座る場所や飲み物が多くて、マンゴーの飲み物も美味しかったです。夕日の席は、水辺に決めました。",
                                 "facts": [f"{NEXT}@390#place", f"{SUN}@1630#move"]},
                       "article": "sunset"},
        "todo/fatnas": {"story": {"text": "夕日の席は、水辺に決めました。川は少し臭かったけれど、この場所がとても気に入りました。",
                                  "facts": [f"{SUN}@1630#move", f"{SUN}@1935#fact"]},
                        "article": "sunset"},
        "todo/camp": {"story": {"text": "砂漠の星は見えましたが、思っていた教科書のような星空ではなく、月が明るかったです。", "facts": [f"{NEXT}@700#fact"]}},
        "todo/dates": {"story": {"text": "生のデーツを初めて見ました。ツヤツヤに光っていて、めちゃくちゃ甘かったです。店先のデーツは、全部ゴリゴリ洗ってから食べました。",
                                 "facts": [f"{DATE}@95#food", f"{NEXT}@1280#caution"]}},
        "eat/dates": {"story": {"text": "生のデーツを初めて見ました。ツヤツヤに光っていて、めちゃくちゃ甘かったです。1kgで75円ほど、500gなら50円ほどでした。",
                                "facts": [f"{DATE}@95#food", f"{NEXT}@555#price", f"{NEXT}@580#price"]}},
        "eat/olives": {"story": {"text": "瓶入りのオリーブは、あまり美味しくなくて、トルコのほうが美味しいと感じました。蓋が壊れていて、傾けると中の液体が全部出てきます。",
                                 "facts": [f"{NEXT}@840#food", f"{NEXT}@650#caution"]}},
        "eat/juice": {"story": {"text": "デーツの生搾りジュースと、マンゴージュースを飲みました。マンゴージュースには、砂糖を入れてもらいました。",
                                "facts": [f"{FOOD}@1490#food", f"{SUN}@1805#food", f"{SUN}@1930#food"]}},
        "eat/feteer": {"story": {"text": "大好きなパン「フェターメシャレット」を買いました。パイ生地をぎゅっと練り込み、油たっぷりで窯で焼く、甘くないおかずパンです。",
                                 "facts": [f"{DATE}@1410#food"]}},
        "buy/dates": {"story": {"text": "デーツは、1kgで75円ほど。500gなら50円ほどでした。", "facts": [f"{NEXT}@555#price", f"{NEXT}@580#price"]}},
        "buy/olives": {"story": {"text": "瓶入りのオリーブは、300円ほどで買いました。100粒ほど入っていて、3日では食べきれません。蓋が壊れていて、傾けると中の液体が全部出てきます。",
                                 "facts": [f"{NEXT}@640#price", f"{NEXT}@1180#fact", f"{NEXT}@650#caution"]}},
    },
    "about": {"water": {"q": "なぜ砂漠のまん中に水が？", "icon": "mountain"}, "oracle": {"q": "大王が神託を受けに来たの？", "icon": "ruins"},
              "palms": {"q": "ヤシとオリーブの畑はすごいの？", "icon": "sun"}},
    "areas": {"shali": {"color": "#ffd98a", "plan": [2, 1, 2]}, "cleo": {"color": "#bfe3f5", "plan": [1, 2, 2]}},
    "summary": {
        "season": {"icon": "sun", "value": "11〜3月", "lead": "平年の最高気温が20〜26℃台", "to": "#guide-season"},
        "safety": {"icon": "key", "value": "レベル1", "lead": "外務省の危険情報（十分注意）", "to": "#guide-safety"},
        "budget": {"icon": "wallet", "label": "1日の目安", "value": "食事50〜90ポンド", "lead": "自転車は1日60〜100ポンド", "to": "#budget"},
        "transit": {"icon": "bus", "value": "歩き・自転車", "lead": "砂漠は案内の人と行く", "to": "#guide-transit"},
    },
    "guides": {
        "airport": {"icon": "bus", "lead": "カイロから夜行バスで約10時間"},
        "transit": {"icon": "bike", "lead": "歩き・自転車・トゥクトゥク"},
        "pay": {"icon": "currency", "lead": "通貨はポンド。ATM は2台だけ"},
        "sim": {"icon": "sim", "lead": "宿の Wi-Fi は遅い。eSIM が安心"},
        "safety": {"icon": "firstaid", "lead": "服装と、病院の遠さに注意"},
        "phrases": {"icon": "phrase"},
    },
    "season": {"lead": "歩きやすいのは11〜3月"},
    "pack": {"cash": "coin", "swim": "towel", "sandals": "shoes", "bug": "bottle", "passport": "passport", "insurance": "firstaid"},
}
