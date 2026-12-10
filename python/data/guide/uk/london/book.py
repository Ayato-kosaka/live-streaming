"""ロンドンの材料（guidebook.json）と組み立て（compose.json）の台本。

    python3 python/guide_book_build.py build uk/london           # 書く
    python3 python/guide_book_build.py build uk/london --check   # 台本と JSON が同じか

道具（`s` `t` `loc` `osm` `at` `maps` `photo` `store` `lm` `todo` `dish`）は `python/guide_book_build.py` が入れる。
座標は同じ置き場の `geo.json`、借りた写真の欄は `photos.json`（どちらも同じ道具の `geo` `photo` で足す）。
**JSON を手で直さない。** ここを直して build する。

ロンドンは過ぎた国の街（あやとは 2025-01-03〜03-03 にイギリスに居た）。この台本は骨組み（外の出どころの事実）だけを持つ。
「行った」（窓の肉付け・記事）は行った担当が配信の facts から足す（`.claude/skills/city-guide/briefs/articles.md`）。
行った印は、配信の facts を結んだ品だけに付ける（`went` の行・「行った」の段）。ほかは false。2024-09 のロンドンは配信が無いので材料にしない。
店に結ぶ品は、その店のいまのサイトの品書き・品の一覧（2026-12-05 に見た）に載っている品だけ。
"""

import urllib.parse as _up

SEEN = "2026-12-05"
TOWN = "london"
MAPS_AREA = "London"
DISH_LOCAL_SRC = "bcuis"


def _wp(title, host="en.wikipedia.org", label="Wikipedia"):
    return (f"{label}「{title}」", f"https://{host}/wiki/" + _up.quote(title.replace(" ", "_"), safe="(),_'"))


def _wv(page, label):
    return (f"Wikivoyage「{label}」", "https://en.wikivoyage.org/wiki/" + _up.quote(page.replace(" ", "_"), safe="/,_'"))


SRC = {
    # 旅のガイド・日本語の頁
    "wv": _wv("London", "London"),
    "wvw": _wv("London/Westminster", "London/Westminster"),
    "wvc": _wv("London/City of London", "London/City of London"),
    "wvs": _wv("London/Southwark", "London/Southwark"),
    "wvb": _wv("London/Bankside", "London/Bankside"),
    "wvwe": _wv("London/West End", "London/West End"),
    "wvbl": _wv("London/Bloomsbury", "London/Bloomsbury"),
    "wvcam": _wv("London/Camden", "London/Camden"),
    "wvg": _wv("London/Greenwich", "London/Greenwich"),
    "jawp": _wp("ロンドン", "ja.wikipedia.org", "Wikipedia（日本語）"),
    "jabb": _wp("ビッグ・ベン", "ja.wikipedia.org", "Wikipedia（日本語）"),
    "jatb": _wp("タワーブリッジ", "ja.wikipedia.org", "Wikipedia（日本語）"),
    "jatol": _wp("ロンドン塔", "ja.wikipedia.org", "Wikipedia（日本語）"),
    "jabm": _wp("大英博物館", "ja.wikipedia.org", "Wikipedia（日本語）"),
    "jarog": _wp("グリニッジ天文台", "ja.wikipedia.org", "Wikipedia（日本語）"),
    "jatube": _wp("ロンドン地下鉄", "ja.wikipedia.org", "Wikipedia（日本語）"),
    "aru": ("地球の歩き方「ロンドン 旅行・観光の基本情報」", "https://www.arukikata.co.jp/city/LON/"),
    "mofa": ("外務省 海外安全ホームページ（英国 安全対策基礎データ。2026年8月19日更新）", "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_154.html"),
    "ecb": ("欧州中央銀行（ユーロの参照レート）", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"),
    "clim": _wp("Climate of London"),
    "lonwp": _wp("London"),
    # 見たいもの
    "bb": _wp("Big Ben"),
    "pow": _wp("Palace of Westminster"),
    "wa": _wp("Westminster Abbey"),
    "tol": _wp("Tower of London"),
    "tb": _wp("Tower Bridge"),
    "bmwp": _wp("British Museum"),
    "bp": _wp("Buckingham Palace"),
    "cog": _wp("Changing of the Guard, Buckingham Palace"),
    "sp": _wp("St Paul's Cathedral"),
    "leye": _wp("London Eye"),
    "tm": _wp("Tate Modern"),
    "ngwp": _wp("National Gallery, London"),
    "nhmwp": _wp("Natural History Museum, London"),
    "vamwp": _wp("Victoria and Albert Museum"),
    "shardwp": _wp("The Shard"),
    "bmkt": _wp("Borough Market"),
    "cgwp": _wp("Covent Garden"),
    "tsq": _wp("Trafalgar Square"),
    "hydewp": _wp("Hyde Park, London"),
    "kpwp": _wp("Kensington Palace"),
    "pbm": _wp("Portobello Road Market"),
    "camwp": _wp("Camden Market"),
    "rog": _wp("Royal Observatory, Greenwich"),
    "gmt": _wp("Greenwich Mean Time"),
    "kewwp": _wp("Kew Gardens"),
    "pcirc": _wp("Piccadilly Circus"),
    "belfwp": _wp("HMS Belfast"),
    "globewp": _wp("Shakespeare's Globe"),
    "hcp": _wp("Hampton Court Palace"),
    "thames": _wp("River Thames"),
    # 料理・飲み物・土産
    "fc": _wp("Fish and chips"),
    "fb": _wp("Full breakfast"),
    "sr": _wp("Sunday roast"),
    "pm": _wp("Pie and mash"),
    "at": _wp("Afternoon tea"),
    "cp": _wp("Cornish pasty"),
    "se": _wp("Scotch egg"),
    "bm_": _wp("Bangers and mash"),
    "je": _wp("Jellied eels"),
    "shp": _wp("Shepherd's pie"),
    "bw": _wp("Beef Wellington"),
    "yp": _wp("Yorkshire pudding"),
    "stp": _wp("Sticky toffee pudding"),
    "em": _wp("Eton mess"),
    "sc": _wp("Scone"),
    "tr": _wp("Trifle"),
    "ctm": _wp("Chicken tikka masala"),
    "pl": _wp("Ploughman's lunch"),
    "bpud": _wp("Black pudding"),
    "wr": _wp("Welsh rarebit"),
    "cr": _wp("Crumpet"),
    "bk": _wp("Bakewell tart"),
    "ct": _wp("Cream tea"),
    "tith": _wp("Toad in the hole"),
    "skp": _wp("Steak and kidney pie"),
    "tt": _wp("Treacle tart"),
    "bnf": _wp("Banoffee pie"),
    "bs": _wp("Bubble and squeak"),
    "sro": _wp("Sausage roll"),
    "pimms": _wp("Pimm's"),
    "cider": _wp("Cider"),
    "ra": _wp("Real ale"),
    "sb": _wp("Salt beef"),
    "marm": _wp("Marmite"),
    "shb": _wp("Shortbread"),
    "eg": _wp("Earl Grey tea"),
    "fm": _wp("Fortnum & Mason"),
    "ham": _wp("Hamleys"),
    "twin": _wp("Twinings"),
    "tubemap": _wp("Tube map"),
    "oyster": _wp("Oyster card"),
    "libwp": _wp("Liberty (department store)"),
    "cab": _wp("Black cab"),
    # 店（2026-12-05）。店に結ぶ品は、その店のいまのサイトの品書き・品の一覧に載っているものだけ
    "bcuis": _wp("British cuisine"),
    "wvphr": _wv("English phrasebook", "English phrasebook"),
    "time": _wp("Time in the United Kingdom"),
    "mofa_eta": ("英国政府「Electronic Travel Authorisation（ETA）」", "https://www.gov.uk/eta"),
    "rock": ("Rock & Sole Plaice「Menu」（店のサイトの品書き）", "https://www.rockandsoleplaice.com/menu"),
    "rockhome": ("Rock & Sole Plaice（店のサイト）", "https://www.rockandsoleplaice.com/"),
    "poppies": ("Poppies Fish & Chips「Menu」（店のサイトの品書き）", "https://poppiesfishandchips.co.uk/menu/"),
    "manze": ("M. Manze（店のサイト）", "https://manze.co.uk/"),
    "simpalc": ("Simpson's Tavern「A la carte」（店のサイトの品書き）", "https://simpsonstavern.co.uk/menu/a-la-carte/"),
    "simpbrk": ("Simpson's Tavern「Breakfast」（店のサイトの品書き）", "https://simpsonstavern.co.uk/menu/breakfast/"),
    "simphome": ("Simpson's Tavern（店のサイト）", "https://simpsonstavern.co.uk/"),
    "bertaux": ("Maison Bertaux「Menu」（店のサイトの品書き）", "https://www.maisonbertaux.com/menu"),
    "churchill": ("The Churchill Arms（店のサイト）", "https://www.churchillarmskensington.co.uk/"),
    "monmouth": ("Monmouth Coffee Company（店のサイト）", "https://www.monmouthcoffee.co.uk/"),
    "james": ("James Smith & Sons（店のサイト）", "https://www.james-smith.co.uk/"),
    "rules": ("Rules「Our Menus」（店のサイトの品書き）", "https://rules.co.uk/our-menus/"),
    "libsite": ("Liberty（店のサイト）", "https://www.libertylondon.com/"),
}


STORES = {
    "rock": store("rock", "ロック＆ソール・プレイス（コヴェント・ガーデンのフィッシュ＆チップスの店）", "Rock & Sole Plaice", "westend", "rock",
                  "1871年に始めた、ロンドンでいちばん古いというフィッシュ＆チップスの店。品書きにタラ（コッド）・ハドック・カレイのフィッシュ＆チップス、ステーキ＆エールのパイ、ロンドン・サヴェロイ（燻して蒸した牛のソーセージ）、スティッキー・トフィー・プディング。",
                  s("rock", "rockhome")),
    "manze": store("manze", "M. マンゼ（タワーブリッジ・ロードのパイ＆マッシュの店）", "M. Manze", "city", "manze",
                   "1902年からのパイ＆マッシュの店。品はパイ・マッシュ・グリーン・リカー（パセリのソース）・ウナギ。",
                   s("manze")),
    "simpsons": store("simpsons", "シンプソンズ・タバーン（シティのチョップハウス）", "Simpson's Tavern", "city", "simpsons",
                      "1757年からの店。昔ながらのイギリス料理の店で、ステュード・チーズ（チーズを煮た料理）とポーク・ベリーのクラックリングで知られる。品書きにステーキ＆キドニー・パイ、付け合わせのバブル・アンド・スクィーク、朝の品書きにソーセージ・ベーコン・ブラック・プディング。",
                      s("simphome", "simpalc", "simpbrk")),
    "bertaux": store("bertaux", "メゾン・ベルトー（ソーホーのパティスリー）", "Maison Bertaux", "westend", "bertaux",
                     "1871年からソーホーにある菓子の店。品書きのスコーンは、クロテッド・クリームとジャムつき。エクレア・タルトなどの菓子も焼く。",
                     s("bertaux")),
    "churchill": store("churchill", "チャーチル・アームズ（ケンジントンのパブ）", "The Churchill Arms", "kensington", "churchill",
                       "1750年に建ったパブ。リアルエール（樽の中で熟成させるビール）と、タイ料理で知られる。",
                       s("churchill")),
    "monmouth": store("monmouth", "モンマス・コーヒー（コヴェント・ガーデンのコーヒー豆の店）", "Monmouth Coffee Company", "westend", "monmouth",
                      "単一の農園・組合から豆を仕入れ、煎って売る店。ネットでも豆を買える。",
                      s("monmouth")),
    "james": store("james", "ジェームズ・スミス＆サンズ（傘の店）", "James Smith & Sons", "westend", "james",
                   "1830年から続く傘の店。品の一覧に、男性・女性用の傘、折りたたみ傘、杖。修理の窓口もある。",
                   s("james")),
    "rules": store("rules", "ルールズ（コヴェント・ガーデンのレストラン）", "Rules", "westend", "rules",
                   "1798年にトマス・ルールが始めた、ロンドンでいちばん古いというレストラン。品書きにステーキ＆キドニーのパイとプディング、ウェルシュ・ラビット、スティッキー・トフィー・プディング、ゴールデン・シロップ・スポンジ。",
                   s("rules")),
    "liberty": store("liberty", "リバティ（グレート・マールボロ・ストリートの百貨店）", "Liberty", "westend", "liberty",
                     "グレート・マールボロ・ストリートに建つ百貨店。生地の売り場に、コットンの「タナ・ローン」とシルクがある。",
                     s("libwp", "libsite")),
}


def sight(key, name, en, wk, rank, what, wks, info, alt, q=None, links=None):
    """見たいもの1件。`info` は (ラベル, 字, 出どころの鍵…) の並び"""
    x = {"key": key, "town": TOWN, "name": name, "local": loc(en, en, *wk), "rank": rank, "what": t(what, *wks),
         "went": False, **at(key),
         "info": [{"label": a[0], "text": a[1], "src": s(*a[2:])} for a in info],
         "maps": maps(q or en)}
    if links:
        x["links"] = links
    x["photo"] = photo(key, alt)
    return x


# ------------------------------------------------------------------ 見たいもの
see = [
    sight("bigben", "ビッグ・ベン（エリザベス・タワー）", "Elizabeth Tower", ("bb",), 1,
          "ウェストミンスター宮殿の北の端に立つ時計塔。「ビッグ・ベン」は大時鐘の愛称で、塔全体を指して使うことも多い。ゴシック様式で1859年に完成し、2012年にエリザベス女王の在位60年を記念して「エリザベス・タワー」に名前が変わった。",
          ("bb", "jabb"), [("行きかた", "地下鉄のウェストミンスター駅（サークル線・ディストリクト線・ジュビリー線）", "wvw")],
          "テムズ川ごしに見るウェストミンスター宮殿の時計塔", links={"todo": ["river"]}),
    sight("parliament", "ウェストミンスター宮殿（国会議事堂）", "Palace of Westminster", ("pow",), 1,
          "イギリス議会の議場がある建物で、「国会議事堂」の名でも呼ばれる。11世紀に王宮として建て、1512年の火事まで国王の住まいだった。1970年から第一級の指定建造物で、1987年からウェストミンスター寺院などとともに世界遺産。",
          ("pow",), [("行きかた", "地下鉄のウェストミンスター駅（サークル線・ディストリクト線・ジュビリー線）", "wvw")],
          "ウェストミンスター橋から見る国会議事堂", links={"todo": ["river"]}),
    sight("westabbey", "ウェストミンスター寺院", "Westminster Abbey", ("wa",), 1,
          "1066年から、40人の英国の君主が戴冠式をあげた教会。18人の君主が葬られ、1100年から少なくとも16回の王室の結婚式もここで開かれた。いまの教会は1245年にヘンリー3世の命で建て始めた。1987年から世界遺産。",
          ("wa", "aru"), [("行きかた", "地下鉄のウェストミンスター駅（サークル線・ディストリクト線・ジュビリー線）", "wvw")],
          "ウェストミンスター寺院の外観"),
    sight("tower", "ロンドン塔", "Tower of London", ("tol", "jatol"), 1,
          "1066年のノルマン・コンクエストの終わりごろに築いた城塞。名前のもとの白い塔（ホワイト・タワー）はウィリアム1世が建てた。二重の城壁と堀に囲まれ、武器庫・宝物庫・動物園などにも使われた。世界最大級のカット・ダイヤモンド「カリナン」が、大英帝国王冠とともにここで保管されている。",
          ("tol", "jatol"), [("行きかた", "地下鉄のタワー・ヒル駅（サークル線・ディストリクト線）", "wvc")],
          "テムズ川の北岸に立つロンドン塔", links={"todo": ["river"]}),
    sight("towerbridge", "タワーブリッジ", "Tower Bridge", ("tb", "jatb"), 1,
          "1886〜1894年に建てた、テムズ川に架かる跳開橋。高さ65メートルの2つの塔を、上の歩道がつなぐ。真ん中の橋げたが開いて、船を通す。名前はすぐそばのロンドン塔のもので、少し上流のロンドン橋とよく間違えられる。",
          ("tb", "jatb"), [("行きかた", "地下鉄のタワー・ヒル駅（サークル線・ディストリクト線）", "wvc")],
          "ロンドン塔のそばでテムズ川をまたぐタワーブリッジ", links={"todo": ["river"]}),
    sight("bm", "大英博物館", "British Museum", ("bmwp", "jabm"), 1,
          "ブルームズベリーにある、世界で最初の国立の公立博物館。1753年に設立し、1759年に公開した。収蔵品は800万点で、ロゼッタ・ストーンやエルギン・マーブルが知られる。2025年の来館者は約644万人で、イギリスで2番目に人気がある。",
          ("bmwp", "jabm"), [("行きかた", "地下鉄のトテナム・コート・ロード駅（セントラル線・ノーザン線・エリザベス線）", "wvbl")],
          "大英博物館の外観", links={"todo": ["museum"]}),
    sight("buckingham", "バッキンガム宮殿", "Buckingham Palace", ("bp",), 1,
          "イギリスの君主のロンドンの公式の住まいで、事務の本部。1703年にバッキンガム公の大邸宅として建て、1761年にジョージ3世が買った。1837年にヴィクトリア女王が即位してから、代々の君主のロンドンの住まいになった。",
          ("bp", "aru"), [("行きかた", "地下鉄のセント・ジェームズ・パーク駅・グリーン・パーク駅・ヴィクトリア駅のどれか", "wvw")],
          "バッキンガム宮殿の正面", links={"todo": ["guard"]}),
    sight("stpauls", "セント・ポール大聖堂", "St Paul's Cathedral", ("sp",), 1,
          "シティでいちばん高い丘、ラドゲート・ヒルに立つ英国国教会の大聖堂。604年に最初の大聖堂を建て、いまの高いドームの建物は1710年に完成した。第一級の指定建造物。",
          ("sp", "aru"), [("行きかた", "地下鉄のセント・ポールズ駅（セントラル線）", "wvc")],
          "ドームがそびえるセント・ポール大聖堂"),
    sight("eye", "ロンドン・アイ", "London Eye", ("leye",), 1,
          "テムズ川の南岸に立つ観覧車。高さ135メートル、輪の直径は120メートルで、片側のAフレームだけで支える片持ちの観覧車としては世界でいちばん高い。2000年に開業し、年に300万人以上が乗る、イギリスでいちばん人気の有料の観光施設。",
          ("leye", "aru"), [("行きかた", "地下鉄のウェストミンスター駅かウォータールー駅", "wv")],
          "テムズ川のほとりで回るロンドン・アイ", links={"todo": ["river"]}),
    sight("tate", "テート・モダン", "Tate Modern", ("tm",), 1,
          "旧バンクサイド発電所を使った美術館。1900年以降の、世界の近現代の美術を集めたイギリスの国のコレクションが入る。常設の展示は入場無料で、特別展だけ切符がいる。2025年の来館者は約451万人で、イギリスでいちばん人気の美術館。",
          ("tm",), [("行きかた", "地下鉄のサザーク駅（ジュビリー線）かブラックフライアーズ駅", "wvb")],
          "旧発電所の建物を使ったテート・モダン"),
    sight("ng", "ナショナル・ギャラリー", "National Gallery", ("ngwp", "aru"), 1,
          "トラファルガー広場に面した美術館。1824年にでき、13世紀なかばから1900年までの絵画を2,300点あまり持つ。コレクションの入場は無料。",
          ("ngwp", "aru"), [("場所", "トラファルガー広場に面している", "ngwp")],
          "トラファルガー広場に面するナショナル・ギャラリー"),
    sight("nhm", "自然史博物館", "Natural History Museum", ("nhmwp",), 1,
          "エキシビション・ロードに並ぶ3つの大きな博物館のひとつ。約8,000万点の標本を持ち、ダーウィンが集めた標本もある。恐竜の骨格と、「自然の大聖堂」と呼ばれる建物で知られる。",
          ("nhmwp", "aru"), [("場所", "エキシビション・ロード沿い（正面はクロムウェル・ロード）。となりにV&Aと科学博物館", "nhmwp")],
          "クロムウェル・ロードに面した自然史博物館の建物"),
    sight("vam", "V＆A（ヴィクトリア＆アルバート博物館）", "Victoria and Albert Museum", ("vamwp",), 2,
          "世界でいちばん大きな、応用美術・装飾美術・デザインの博物館。収蔵品は280万点を超える。サウス・ケンジントンの本館は5.1ヘクタールに145以上の展示室がある。",
          ("vamwp",), [("場所", "サウス・ケンジントン。エキシビション・ロードで自然史博物館のとなり", "vamwp", "nhmwp")],
          "V&A サウス・ケンジントンの建物"),
    sight("shard", "ザ・シャード（展望台ザ・ヴュー）", "The Shard", ("shardwp",), 1,
          "95階建て、高さ309.6メートルのピラミッド形の超高層ビル。レンゾ・ピアノの設計で、イギリスと西ヨーロッパでいちばん高い。展望台「ザ・ヴュー・フロム・ザ・シャード」は高さ245メートル。",
          ("shardwp", "leye"), [("行きかた", "ロンドン・ブリッジ駅（ジュビリー線・ノーザン線）のとなり", "wvs")],
          "夕日に染まるザ・シャード"),
    sight("borough", "バラ・マーケット", "Borough Market", ("bmkt",), 1,
          "サザークにある食べものの市場。12世紀にはもう市が立っていたというロンドンで一番古い市場のひとつで、いまの建物は1850年代のもの。専門の食材を一般の人にも売る。",
          ("bmkt",), [("行きかた", "地下鉄のロンドン・ブリッジ駅（ジュビリー線・ノーザン線）。サザーク大聖堂のとなり", "wvs")],
          "バラ・マーケットの市場の中", links={"todo": ["market"]}),
    sight("covent", "コヴェント・ガーデン", "Covent Garden", ("cgwp",), 1,
          "かつての青果市場がある中央の広場と、ロイヤル・オペラ・ハウスで知られる一帯。広場は大道芸人で人が集まる。ロング・エーカーの北はニールズ・ヤードとセブン・ダイアルズを中心に、個人の店が並ぶ。",
          ("cgwp",), [("場所", "ウェスト・エンドの東のはずれ。セント・マーティンズ・レーンとドルーリー・レーンのあいだ", "cgwp")],
          "コヴェント・ガーデンのマーケットの建物の中"),
    sight("trafalgar", "トラファルガー広場", "Trafalgar Square", ("tsq",), 1,
          "1805年10月21日のトラファルガーの海戦の勝利を記念した広場。1844年に開いた。真ん中に高さ52メートルのネルソン記念柱が立ち、ナショナル・ギャラリーとセント・マーティン・イン・ザ・フィールズ教会に面する。",
          ("tsq",), [("行きかた", "地下鉄のチャリング・クロス駅（ベーカールー線・ノーザン線）", "wvw")],
          "ネルソン記念柱が立つトラファルガー広場"),
    sight("hyde", "ハイド・パーク", "Hyde Park", ("hydewp",), 2,
          "140ヘクタール（350エーカー）の王立公園。1536年にヘンリー8世が、ウェストミンスター寺院の土地を取り上げて狩り場にした。1637年から市民に開き、1851年の万国博覧会ではクリスタル・パレスが建った。サーペンタイン湖が公園を分ける。",
          ("hydewp",), [("行きかた", "地下鉄のハイド・パーク・コーナー駅（ピカデリー線）", "wvw")],
          "上から見るハイド・パークの緑と湖"),
    sight("kensington", "ケンジントン宮殿", "Kensington Palace", ("kpwp",), 2,
          "ケンジントン・ガーデンズの中にある王室の住まい。17世紀から王室が暮らし、いまもウェールズ公夫妻などが住む。国の間（ステート・ルーム）は一般に公開され、ヒストリック・ロイヤル・パレスィズが運営する。",
          ("kpwp",), [("場所", "ケンジントン・ガーデンズの中", "kpwp")],
          "ケンジントン宮殿の南の面"),
    sight("portobello", "ポートベロー・ロード・マーケット", "Portobello Road Market", ("pbm",), 2,
          "ノッティング・ヒルを南北に走るポートベロー・ロードで、土曜日に開く市場。古着・パン菓子・アンティークで知られる。",
          ("pbm",), [("場所", "ウェスト・ロンドンのノッティング・ヒル", "pbm")],
          "ノッティング・ヒルのポートベロー・ロードの標識"),
    sight("camden", "カムデン・マーケット", "Camden Market", ("camwp",), 2,
          "カムデン・タウンの運河ぞい、カムデン・ロックのそばに並ぶ市場の集まり。手芸品・服・本・古道具・屋台の食べものが並ぶ。1974年3月30日に、日曜の小さな工芸の市から大きな市場の集まりになった。週に約25万人が訪れ、ロンドンで4番目に人気の観光地。",
          ("camwp",), [("場所", "カムデン・タウン。リージェンツ運河のカムデン・ロックの北", "camwp", "wvcam")],
          "カムデン・マーケットの入口"),
    sight("greenwich", "グリニッジ天文台", "Royal Observatory, Greenwich", ("rog", "jarog"), 1,
          "グリニッジ・パークの丘に立つ天文台。1675年にチャールズ2世の命で建てた。本初子午線（経度0度）が通り、グリニッジ標準時の名前のもとになった。グリニッジは世界遺産。",
          ("rog", "jarog", "jawp"), [("場所", "グリニッジ・パークの中の丘", "wvg")],
          "グリニッジ・パークの丘に立つ王立天文台", links={"todo": ["meridian"]}),
    sight("kew", "キュー・ガーデンズ", "Kew Gardens", ("kewwp",), 2,
          "ロンドン南西にある、1759年にできた植物園。世界でいちばん大きく多彩な、植物と菌類の収集を持つ。標本は850万点を超え、世界遺産。",
          ("kewwp", "jawp"), [("場所", "ロンドンの南西", "kewwp")],
          "キュー・ガーデンズのパーム・ハウス"),
    sight("piccadilly", "ピカデリー・サーカス", "Piccadilly Circus", ("pcirc",), 2,
          "1819年にリージェント・ストリートとピカデリーをつなぐために造った円形の交差点。北側の建物の動画の広告とネオンの看板で知られる。シャフツベリー記念噴水のアンテロスの像は、よく「エロス」と間違われる。",
          ("pcirc",), [("行きかた", "地下鉄のピカデリー・サーカス駅（ベーカールー線・ピカデリー線）", "wvwe")],
          "広告の看板が光るピカデリー・サーカス"),
    sight("belfast", "軽巡洋艦ベルファスト", "HMS Belfast", ("belfwp",), 2,
          "テムズ川に係留した博物館船で、帝国戦争博物館が運営する。1938年3月17日に進水したタウン級の軽巡洋艦。1943年12月の北ケープ沖海戦では、ドイツの戦艦シャルンホルストの撃沈に加わった。",
          ("belfwp",), [("行きかた", "地下鉄のロンドン・ブリッジ駅（ジュビリー線・ノーザン線）", "wvs")],
          "テムズ川に浮かぶ軽巡洋艦ベルファスト"),
    sight("globe", "シェイクスピア・グローブ座", "Shakespeare's Globe", ("globewp",), 2,
          "シェイクスピアが戯曲を書いた、1599年に建てた劇場の復元。1997年に完成し、テムズ川の南岸のサザークにある。夏の上演が中心で、屋内のサム・ワナメイカー・プレイハウスもある。",
          ("globewp",), [("行きかた", "地下鉄のブラックフライアーズ駅かサザーク駅", "wvb")],
          "テムズ川南岸のシェイクスピア・グローブ座"),
]

# ------------------------------------------------------------------ 食べたいもの
# 豚肉・お酒の印は、その料理の頁・店の品書きに在る字だけで決める。店や作りで違うものは null と理由
SAUSAGE = t("ソーセージ・ひき肉の肉の種類は店で違う。品書きで確かめる。", "bm_")
eat_items = [
    dish("fish-chips", "フィッシュ＆チップス", "Fish and chips", ["local", "quick"], False, False,
         t("衣をつけて揚げた魚に、太く切って揚げたいも（チップス）を添えた料理。19世紀にイングランドで生まれ、イギリスの国民食とも言われる。ロック＆ソール・プレイスの品書きは、タラ・ハドック・カレイなどの魚を選べる。", "fc", "rock"),
         ["rock"]),
    dish("full-breakfast", "フル・ブレックファスト（イングランドの朝ごはん）", "Full breakfast", ["local"], False, True,
         t("焼いた肉などをたっぷりのせた、イギリスとアイルランドの朝ごはん。「フル・イングリッシュ」「フライアップ」とも呼ぶ。シンプソンズ・タバーンの朝の品書きは、卵・カンバーランド・ソーセージ・ベーコン・ブラック・プディング・マッシュルーム。", "fb", "simpbrk"),
         ["simpsons"]),
    dish("sunday-roast", "サンデー・ロースト", "Sunday roast", ["local"], False, None,
         t("日曜に食べる、イギリスの伝統の料理。焼いた肉・焼いたか潰したじゃがいも・ヨークシャー・プディングやグレイヴィー、詰めものなどの付け合わせがつく。", "sr"),
         pork_note=t("焼く肉の種類は店で違う。品書きで確かめる。", "sr")),
    dish("pie-mash", "パイ＆マッシュ", "Pie and mash", ["local", "quick"], False, False,
         t("ロンドンの港で生まれた、労働者の食べもの。ひき肉の牛肉のパイに、マッシュポテトと、リカーと呼ぶパセリのソースを添える。「コックニーの定番」と言われる。M. マンゼの品は、パイ・マッシュ・グリーン・リカー・ウナギ。", "pm", "manze"),
         ["manze"]),
    dish("jellied-eels", "ゼリー寄せのウナギ", "Jellied eels", ["local"], False, False,
         t("ウナギのぶつ切りをスパイス入りのだしで煮て、冷やして固めた料理。18世紀に、おもにロンドンのイースト・エンドで生まれた。ふつう冷たいまま食べる。M. マンゼの品書きにもウナギがある。", "je", "manze"),
         ["manze"]),
    dish("steak-kidney-pie", "ステーキ＆キドニー・パイ", "Steak and kidney pie", ["local"], False, None,
         t("牛肉の角切りと腎臓（キドニー）・玉ねぎを詰めたパイ。シンプソンズ・タバーンとルールズの品書きにある。", "skp", "simpalc", "rules"),
         ["simpsons", "rules"], pork_note=t("腎臓は牛・羊・子牛・豚のどれかで、店で違う。", "skp")),
    dish("welsh-rarebit", "ウェルシュ・ラビット（チーズのトースト）", "Welsh rarebit", ["local", "quick"], None, False,
         t("温かいチーズのソースをトーストにのせた料理。ソースにエールやマスタード、ウスターソースを入れることがある。名前に「ラビット（うさぎ）」とあるが、うさぎは入らない。ルールズの品書きにある。", "wr", "rules"),
         ["rules"], alcohol_note=t("ソースにエールを入れる作りと入れない作りがある。", "wr")),
    dish("bangers-mash", "バンガーズ＆マッシュ（ソーセージとマッシュポテト）", "Bangers and mash", ["local"], False, None,
         t("ソーセージにマッシュポテトを添えた料理。玉ねぎのグレイヴィーをかけ、玉ねぎのいためものやグリーンピースがつくこともある。パブの定番の食事。", "bm_"),
         pork_note=SAUSAGE),
    dish("scotch-egg", "スコッチ・エッグ", "Scotch egg", ["local", "quick"], False, None,
         t("ゆで卵をソーセージの肉で包み、パン粉をつけて焼くか揚げた食べもの。", "se"),
         pork_note=SAUSAGE),
    dish("cornish-pasty", "コーニッシュ・パスティ", "Cornish pasty", ["local", "quick"], False, None,
         t("肉と野菜などの具を、折りたたんだ円い生地で包んで焼いたパイ。コーンウォールとデヴォンが名高いが、イギリス中に広がった。", "cp"),
         pork_note=t("具は肉と野菜で、肉の種類は店で違う。", "cp")),
    dish("shepherds-pie", "シェパーズ・パイ／コテージ・パイ", "Shepherd's pie", ["local"], False, None,
         t("ひき肉をマッシュポテトで覆って焼いた料理。「シェパーズ・パイ」と「コテージ・パイ」の名前は、同じ意味で使われる。", "shp"),
         pork_note=t("ひき肉の種類は店で違う。", "shp")),
    dish("beef-wellington", "ビーフ・ウェリントン", "Beef Wellington", ["local"], False, None,
         t("牛のヒレ肉とデュクセル（きのこのペースト）をパイ生地で包んで焼いた料理。生ハムで包む作りもある。", "bw"),
         pork_note=t("生ハム（豚）で包む作りと、包まない作りがある。", "bw")),
    dish("yorkshire-pudding", "ヨークシャー・プディング", "Yorkshire pudding", ["local"], False, False,
         t("卵・小麦粉・牛乳か水の生地を焼いた、イギリスの付け合わせ。前菜ならオニオン・グレイヴィーで、主菜なら肉と一緒に食べるなど、いろいろな出しかたがある。", "yp")),
    dish("toad-in-the-hole", "トード・イン・ザ・ホール（ソーセージのヨークシャー・プディング焼き）", "Toad in the hole", ["local"], False, None,
         t("ソーセージをヨークシャー・プディングの生地に入れて焼いた料理。オニオン・グレイヴィー、マッシュポテト、野菜を添える。", "tith"),
         pork_note=t("ソーセージの肉の種類は店で違う。", "tith")),
    dish("ploughmans", "プラウマンズ・ランチ", "Ploughman's lunch", ["local", "quick"], False, None,
         t("パン・チーズ・玉ねぎ（生か酢漬け）が主役の、冷たい昼ごはん。ハム・サラダ・ゆで卵・りんごを足すことがあり、バターとブランストンなどの甘いピクルスを添える。", "pl"),
         pork_note=t("ハムを足す店と足さない店がある。", "pl")),
    dish("black-pudding", "ブラック・プディング（血のソーセージ）", "Black pudding", ["local"], False, None,
         t("血を使ったソーセージ。豚（まれに牛）の血に、豚の脂か牛の脂、燕麦や大麦などの穀物を混ぜる。シンプソンズ・タバーンの朝の品書きにある。", "bpud", "simpbrk"),
         ["simpsons"], pork_note=t("豚の血と脂で作るのがふつうだが、牛の血と脂のこともある。", "bpud")),
    dish("bubble-squeak", "バブル・アンド・スクィーク（じゃがいもとキャベツの炒め）", "Bubble and squeak", ["local"], False, False,
         t("火を通したじゃがいもとキャベツを混ぜて焼いた、イギリスの料理。18世紀から知られている。シンプソンズ・タバーンの品書きに、付け合わせとしてある。", "bs", "simpalc"),
         ["simpsons"]),
    dish("sausage-roll", "ソーセージ・ロール", "Sausage roll", ["local", "quick"], False, None,
         t("ソーセージの肉をパイ生地で巻いて焼いた食べもの。イギリス料理を代表するものとされる。", "sro"),
         pork_note=SAUSAGE),
    dish("tikka-masala", "チキン・ティッカ・マサラ", "Chicken tikka masala", ["local"], False, False,
         t("焼いた鶏肉（チキン・ティッカ）を、クリームのスパイスのソース（マサラ）で煮込んだカレー。イギリスで生まれたとされ、世界中の店にある。", "ctm")),
    dish("sticky-toffee", "スティッキー・トフィー・プディング", "Sticky toffee pudding", ["sweets"], False, False,
         t("しっとりしたスポンジに、トフィーのソースをかけた、イギリスのデザート。バニラのカスタードかアイスを添える。ロック＆ソール・プレイスとルールズの品書きにある。", "stp", "rock", "rules"),
         ["rock", "rules"]),
    dish("eton-mess", "イートン・メス", "Eton mess", ["sweets"], False, False,
         t("いちごなどのベリーに、メレンゲとホイップクリームを混ぜたイギリスのデザート。1893年に初めて文字になり、イートン校が発祥と言われる。", "em")),
    dish("bakewell-tart", "ベイクウェル・タルト", "Bakewell tart", ["sweets"], False, False,
         t("ダービシャーのベイクウェルの町から生まれた伝統の菓子。サクサクのタルト生地に、ラズベリーのジャムとアーモンドの生地（フランジパーヌ）を重ね、スライスアーモンドをのせる。", "bk")),
    dish("treacle-tart", "トリークル・タルト", "Treacle tart", ["sweets"], False, False,
         t("ゴールデン・シロップ（糖蜜の一種）を詰めたイギリスのタルト。19世紀後半のレシピの本が、いちばん古い記録とされる。", "tt")),
    dish("banoffee", "バノフィー・パイ", "Banoffee pie", ["sweets"], False, False,
         t("バナナ・ホイップクリーム・濃いキャラメルを、タルトか砕いたビスケットの土台に重ねたイギリスのデザート。名前は「バナナ」と「トフィー」を合わせた言葉。", "bnf")),
    dish("cream-tea", "クリーム・ティー（スコーンとクロテッド・クリーム）", "Cream tea", ["sweets", "drinks"], False, False,
         t("紅茶・スコーン・クロテッド・クリーム・ジャム（バターもつくことがある）をそろえた、午後のお茶。デヴォンとコーンウォールが名高い。メゾン・ベルトーのスコーンは、クロテッド・クリームとジャムつき。", "ct", "bertaux"),
         ["bertaux"]),
    dish("crumpet", "クランペット", "Crumpet", ["sweets", "quick"], False, False,
         t("水か牛乳・小麦粉・イーストの生地を、鉄板で焼いた小さなパン。甘くない。イギリスで生まれた。", "cr")),
    dish("real-ale", "リアルエール（パブの樽のビール）", "Real ale", ["drinks"], True, False,
         t("樽の中で2度めの発酵をさせて熟成し、炭酸ガスを使わずに注ぐ、昔ながらの作りのエール。チャーチル・アームズはリアルエールで知られる。", "ra", "churchill"),
         ["churchill"]),
    dish("cider", "サイダー（りんごの発泡酒）", "Cider", ["drinks"], True, False,
         t("りんごの汁を発酵させた酒。イギリスの「サイダー」は、日本のサイダーとは違い、お酒。", "cider")),
    dish("pimms", "ピムズ", "Pimm's", ["drinks"], True, False,
         t("ジンをもとにした、フルーツ入りのイギリスの酒。1823年にジェームズ・ピムが作り始めた。ピムズ・ナンバー1・カップのカクテルが定番。", "pimms")),
    dish("afternoon-tea", "アフタヌーン・ティー", "Afternoon tea", ["sweets", "drinks"], False, False,
         t("紅茶と軽い食べものをそろえた、午後のお茶。", "at")),
]

# ------------------------------------------------------------------ やりたいこと
todos = [
    todo("river", "テムズ川をクルーズしたい！", "ロンドン塔の桟橋から、ビッグ・ベンを水上で眺める", {
        "what": [t("ロンドン塔の近くのタワー・ミレニアム・ピアから出る、観光向けのリバー・ボートに乗る。ビッグ・ベンやタワーブリッジを水の上から眺める。", "aru")],
        "why": [t("王宮・寺院・橋が、テムズ川ぞいに並ぶ。川の北岸にはロンドン塔、南岸にロンドン・アイやテート・モダンがある。", "tol", "leye", "tm")],
        "how": [t("通勤の船（TfL のフェリー）と観光用のクルーズが、テムズ川を走る。オイスターカードで乗れる船もあるが、特別な運賃になる。", "wv"),
                t("グリニッジの桟橋まで行く通勤の船もある。グリニッジの中心から主な名所に歩いて行ける。", "wvg")],
        "time": [t("クルーズは昼も夜もある。", "aru")],
        "tips": [t("昼は船の上から写真を撮り、夜はライトアップした町並みを見る。", "aru")],
    }, link_see=["bigben", "parliament", "towerbridge", "tower", "eye"], ph="do"),
    todo("guard", "衛兵交代式を見たい！", "バッキンガム宮殿の柵の前で、無料", {
        "what": [t("バッキンガム宮殿の前で、衛兵が交代する式を見る。", "wv")],
        "why": [t("ロンドンらしさを感じるなら、衛兵交代式は見逃せない。宮殿はイギリスの君主のロンドンの公式の住まい。", "aru", "bp")],
        "how": [t("地下鉄のグリーン・パーク駅かセント・ジェームズ・パーク駅から。入場の切符はなく、宮殿の前の柵に立って見る。", "wv")],
        "tips": [t("その日にあるかどうかは、朝に宮殿の前に出る板で分かる。いい場所に立つには、早めに着く。", "wv")],
    }, link_see=["buckingham"], ph="do"),
    todo("tea", "アフタヌーンティーを楽しみたい！", "紅茶とスコーン、午後のひととき", {
        "what": [t("紅茶・スコーン・クロテッド・クリーム・ジャムをそろえた、午後のお茶。", "ct")],
        "why": [t("フォートナム＆メイソンは1707年から、ピカデリー181番に店を構える高級な食料品の百貨店。", "fm")],
        "how": [t("メゾン・ベルトーはソーホーのグリーク・ストリートの菓子店で、スコーンはクロテッド・クリームとジャムつき。", "bertaux")],
        "tips": [t("フォートナム＆メイソンは「お茶を買って、お茶を飲める」店と紹介されている。", "wvw")],
    }, link_eat=["cream-tea", "afternoon-tea"], ph="do"),
    todo("fishchips", "本場のフィッシュ＆チップスを食べたい！", "1871年創業の店で、魚の種類を選ぶ", {
        "what": [t("コヴェント・ガーデンのロック＆ソール・プレイスで、フィッシュ＆チップスを食べる。魚はタラ・ハドック・プレイス・レモンソールなどから選ぶ。", "rock")],
        "why": [t("フィッシュ＆チップスはイギリスの国民食とも言われる。この店は1871年に始まった、ロンドンでいちばん古いというフィッシュ＆チップスのレストラン。", "fc", "rockhome")],
        "how": [t("店はコヴェント・ガーデンの中心にある。中とテラスに席がある。", "rockhome")],
        "money": [t("タラのフィッシュ＆チップスはレギュラー23ポンド（約4,800円）、ハドックは22ポンド（約4,590円）。ラージは4ポンド（約830円）増し。マッシー・ピーズは3.5ポンド（約730円）。", "rock")],
        "tips": [t("ロックとスケートは骨つきで出る。売り切れのことがあるので、あるか聞く。ロンドン風の付け合わせに、ピクルスの玉ねぎやゆで卵の酢漬けがある。", "rock")],
    }, link_see=["covent"], link_eat=["fish-chips"], ph="do"),
    todo("museum", "大英博物館を見学したい！", "ロゼッタ・ストーンを見に行く", {
        "what": [t("世界で最初の国立の公立博物館、大英博物館を見て回る。", "bmwp", "jabm")],
        "why": [t("収蔵品は800万点で、世界でいちばん多いと言われる。ロゼッタ・ストーンやエルギン・マーブルが知られる。", "bmwp")],
        "how": [t("ブルームズベリーにある。地下鉄のトテナム・コート・ロード駅から。", "bmwp", "wvbl")],
        "tips": [t("2025年の来館者は約644万人で、イギリスで2番目に人気がある。人が多い。", "bmwp")],
    }, link_see=["bm"], ph="do"),
    todo("pub", "パブでリアルエールを飲みたい！", "1750年築のパブで、樽出しのエール", {
        "what": [t("ケンジントンのチャーチル・アームズで、リアルエールを飲む。", "churchill")],
        "why": [t("1750年に建ったパブで、花とがらくたで飾った外見で知られる。リアルエールと、タイ料理の店としても有名。", "churchill")],
        "how": [t("ケンジントン・チャーチ・ストリートにある。", "churchill")],
        "time": [t("12月は「ロンドンでいちばんクリスマスらしいパブ」として、クリスマスの飾りで光る。", "churchill")],
        "tips": [t("クリスマスのあいだは、バーの席は先着順で、レストランは予約を取らない（飛び込みだけ）。", "churchill")],
    }, link_eat=["real-ale"], ph="do"),
    todo("market", "マーケットをはしごしたい！", "食べ歩き、雑貨、アンティークの3つの市場", {
        "what": [t("バラ・マーケットで食べ歩き、カムデン・マーケットで雑貨と屋台、土曜のポートベロー・ロード・マーケットで古着とアンティーク。", "bmkt", "camwp", "pbm")],
        "why": [t("バラ・マーケットはロンドンで一番古い食べもの市場のひとつ。カムデンは週に約25万人が訪れる。", "bmkt", "camwp")],
        "how": [t("バラ・マーケットは地下鉄のロンドン・ブリッジ駅から。カムデン・マーケットはカムデン・タウンの運河ぞい。ポートベローはノッティング・ヒル。", "wvs", "wvcam", "pbm")],
        "time": [t("ポートベロー・ロード・マーケットは土曜日。", "pbm")],
    }, link_see=["borough", "camden", "portobello"], ph="do"),
    todo("meridian", "グリニッジで経度0度に立ちたい！", "本初子午線の通る丘の天文台", {
        "what": [t("グリニッジ・パークの丘の王立天文台で、本初子午線（経度0度）の線をまたぐ。", "rog", "wvg")],
        "why": [t("天文台は1675年にチャールズ2世が建てた。グリニッジ標準時の名前のもとで、新しい1日・1年を数え始める基準の場所とされる。", "rog", "wvg")],
        "how": [t("グリニッジの中心へはDLR・ナショナル・レイル・船が便利。グリニッジ駅とカティ・サーク駅は別の駅で、歩いて10分ほど離れている。", "wvg")],
        "tips": [t("グリニッジ・パークの丘からは、テムズ川の向こうのドックランズとシティが見える。", "wvg")],
    }, link_see=["greenwich"], ph="do"),
]

# ------------------------------------------------------------------ 買いたいもの
buy_items = [
    {"key": "earlgrey", "name": "アールグレイの紅茶", "local": loc("Earl Grey tea", "Earl Grey tea", "eg"),
     "what": t("ベルガモットの皮の油で香りをつけた紅茶。トワイニングは、世界でいちばん古くから使い続けられている会社のロゴを持つ紅茶の会社。", "eg", "twin"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "fortnum", "name": "フォートナム＆メイソンの紅茶とお菓子", "local": loc("Fortnum & Mason", "Fortnum & Mason", "fm"),
     "what": t("ピカデリー181番の、1707年にできた高級な食料品の百貨店。「お茶を買って、お茶を飲める」と紹介されている。", "fm", "wvw"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "shortbread", "name": "ショートブレッド", "local": loc("Shortbread", "Shortbread", "shb"),
     "what": t("バター・白砂糖・小麦粉で作る、スコットランドの昔ながらのビスケット。クリスマスや年越しの行事と結びつく。", "shb"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "marmite", "name": "マーマイト", "local": loc("Marmite", "Marmite", "marm"),
     "what": t("1902年にできた、イギリスの酵母エキスのペースト。ビールを造るときの残りから作る。バターを塗ったトーストに塗って食べる。", "marm"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "umbrella", "name": "傘", "local": loc("Umbrella", "Umbrella", "james"),
     "what": t("1830年から続くジェームズ・スミス＆サンズの傘。男性用・女性用・折りたたみの傘と、杖がある。", "james"),
     "alcohol": False, "stores": [STORES["james"]], "went": False},
    {"key": "coffee", "name": "コーヒー豆", "local": loc("Coffee beans", "Coffee beans", "monmouth"),
     "what": t("モンマス・コーヒーは、単一の農園・組合から豆を仕入れて煎る。ネットでも豆を買える。", "monmouth"),
     "alcohol": False, "stores": [STORES["monmouth"]], "went": False},
    {"key": "liberty", "name": "リバティの生地", "local": loc("Liberty Tana Lawn", "Liberty Tana Lawn", "libsite"),
     "what": t("リバティの生地の売り場には、コットンの「タナ・ローン」とシルクが並ぶ。", "libsite", "libwp"),
     "alcohol": False, "stores": [STORES["liberty"]], "went": False},
    {"key": "toy", "name": "ハムリーズのおもちゃ", "local": loc("Hamleys", "Hamleys", "ham"),
     "what": t("1760年に始まった、世界でいちばん古いと言われるおもちゃ屋。いまの旗艦店はリージェント・ストリートにある。", "ham"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "antiques", "name": "ポートベローのアンティーク", "local": loc("Portobello Road Market", "Portobello Road Market", "pbm"),
     "what": t("ポートベロー・ロードの土曜の市は、古着・パン菓子・アンティークで知られる。", "pbm"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "pimms", "name": "ピムズの瓶", "local": loc("Pimm's", "Pimm's", "pimms"),
     "what": t("1823年にジェームズ・ピムが作り始めた、ジンをもとにしたフルーツ入りの酒。", "pimms"),
     "alcohol": True, "stores": [], "went": False},
]

# ------------------------------------------------------------------ どんな街・地区
P = {
    "westminster": [[51.5062, -0.1490], [51.5062, -0.1170], [51.4985, -0.1160], [51.4965, -0.1280], [51.4975, -0.1470]],
    "westend": [[51.5215, -0.1450], [51.5215, -0.1180], [51.5072, -0.1170], [51.5072, -0.1450]],
    "city": [[51.5165, -0.1050], [51.5165, -0.0720], [51.5030, -0.0720], [51.5000, -0.0850], [51.5040, -0.1030]],
}

areas = [
    {"key": "westminster", "name": "ウェストミンスター周辺", "local": loc("Westminster", "Westminster", "jawp"),
     "tone": t("ウェストミンスター寺院・国会議事堂とビッグ・ベンが並び、テムズ川の対岸にロンドン・アイが回る一帯。西にバッキンガム宮殿。", "wvw", "aru"),
     "center": at("bigben"),
     "range": {"polygon": P["westminster"], "how": "ビッグ・ベン・ウェストミンスター寺院・バッキンガム宮殿・ロンドン・アイを囲んだおおよその範囲", "src": osm("bigben") + osm("westabbey") + osm("buckingham") + osm("eye")},
     "landmarks": [lm("bigben", "ビッグ・ベン", "Elizabeth Tower"), lm("westabbey", "ウェストミンスター寺院", "Westminster Abbey")],
     "went": False,
     "name_src": [{"name": SRC["aru"][0], "url": SRC["aru"][1], "seen": SEEN, "words": "ウェストミンスター寺院やバッキンガム宮殿を訪ねて、イギリス王室の壮大な歴史に触れてみよう"},
                  {"name": SRC["jawp"][0], "url": SRC["jawp"][1], "seen": SEEN, "words": "ウェストミンスター（シティ・オブ・ウェストミンスター）"}]},
    {"key": "westend", "name": "ウェスト・エンド", "local": loc("West End", "West End", "jawp"),
     "tone": t("トラファルガー広場・ピカデリー・サーカス・コヴェント・ガーデンが集まる、劇場と買いものの一帯。北に大英博物館。", "jawp", "wvwe"),
     "center": at("trafalgar"),
     "range": {"polygon": P["westend"], "how": "トラファルガー広場・ピカデリー・サーカス・コヴェント・ガーデン・大英博物館を囲んだおおよその範囲", "src": osm("trafalgar") + osm("piccadilly") + osm("covent") + osm("bm")},
     "landmarks": [lm("piccadilly", "ピカデリー・サーカス", "Piccadilly Circus"), lm("trafalgar", "トラファルガー広場", "Trafalgar Square")],
     "went": False,
     "name_src": [{"name": SRC["jawp"][0], "url": SRC["jawp"][1], "seen": SEEN, "words": "ウェスト・エンドはロンドンのエンターテイメントやショッピングの中心地区で観光客を惹き付けている"}]},
    {"key": "city", "name": "シティ周辺", "local": loc("The City", "The City", "jawp"),
     "tone": t("セント・ポール大聖堂からロンドン塔・タワーブリッジまで、歴史の建物が集まる一帯。川の南にテート・モダンとバラ・マーケット。", "aru", "wvc"),
     "center": at("stpauls"),
     "range": {"polygon": P["city"], "how": "セント・ポール大聖堂・ロンドン塔・タワーブリッジ・ザ・シャード・バラ・マーケット・テート・モダンを囲んだおおよその範囲", "src": osm("stpauls") + osm("tower") + osm("shard") + osm("borough") + osm("tate")},
     "landmarks": [lm("stpauls", "セント・ポール大聖堂", "St Paul's Cathedral"), lm("tower", "ロンドン塔", "Tower of London")],
     "went": False,
     "name_src": [{"name": SRC["aru"][0], "url": SRC["aru"][1], "seen": SEEN, "words": "シティ周辺の歴史探訪 歴史的な建造物が集まるロンドンのシティ周辺では、セント・ポール大聖堂やロンドン塔も見どころ"},
                  {"name": SRC["jawp"][0], "url": SRC["jawp"][1], "seen": SEEN, "words": "シティ・オブ・ロンドン（シティ）"}]},
]

about = {
    "cards": [
        {"key": "bigben", "title": "ビッグ・ベンって、塔？鐘？", "text": "「ビッグ・ベン」は時計塔の大時鐘の愛称で、塔全体も指す。塔の正式な名前はエリザベス・タワー。",
         "src": s("bb", "jabb")},
        {"key": "royal", "title": "王室の街って、どこが？", "text": "バッキンガム宮殿は君主のロンドンの住まい。ウェストミンスター寺院は、40人の君主が戴冠式をあげた教会。",
         "src": s("bp", "wa", "aru")},
        {"key": "meridian", "title": "なぜ世界の時間の基準？", "text": "グリニッジ天文台を本初子午線（経度0度）が通り、グリニッジ標準時の名前のもとになった。",
         "src": s("rog", "jarog")},
    ],
    "why_src": [
        {"name": SRC["jabb"][0], "url": SRC["jabb"][1], "seen": SEEN, "words": "ビッグ・ベンは、ウェストミンスター宮殿の時計塔内の大時鐘の愛称。塔全体や大時計そのものを指して使われることが多い"},
        {"name": SRC["aru"][0], "url": SRC["aru"][1], "seen": SEEN, "words": "王室の伝統息づくバッキンガム宮殿、歴史あるウェストミンスター寺院"},
        {"name": SRC["jarog"][0], "url": SRC["jarog"][1], "seen": SEEN, "words": "グリニッジ旧王立天文台。本初子午線（経度0度）とグリニッジ標準時"},
    ],
    "areas": areas,
}

# ------------------------------------------------------------------ 行った（行った担当。配信の facts の行だけを結ぶ）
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
    """品（鍵）に行った行と場面を付ける。場面は結んだ行のどれか"""
    x = next((x for x in xs if x["key"] == key), None)
    if x is None or scene not in ids:
        raise BookError(f"行った: 品「{key}」が無いか、場面「{scene}」が結んだ行に無い")
    x["went"] = {"facts": [fx(i) for i in ids]}
    sc = fx(scene)
    x["scene"] = {"id": sc["id"], "video": sc["video"], "t": sc["t"], "url": sc["url"]}


GUARD = "CgW9Nzqvix4"  # 2025-01-03 バッキンガム宮殿の前で式を待った回
CRAWL = "fqk0KVAqMps"  # 2025-01-05 ノッティングヒルとポートベローを歩いた回
went(todos, "guard", [f"{GUARD}@900#place", f"{GUARD}@900#caution", f"{GUARD}@1770#fact", f"{GUARD}@2010#caution",
                      f"{GUARD}@2130#place", f"{GUARD}@2550#caution", f"{GUARD}@3180#fact"], f"{GUARD}@2130#place")
went(see, "buckingham", [f"{GUARD}@1650#place", f"{GUARD}@1680#quote", f"{GUARD}@2100#quote", f"{GUARD}@2550#caution",
                         f"{GUARD}@3180#fact"], f"{GUARD}@1650#place")
went(see, "portobello", [f"{CRAWL}@4410#place", f"{CRAWL}@4500#fact", f"{CRAWL}@5640#caution"], f"{CRAWL}@4410#place")


catch = [
    {"text": "「世界一革新的な都市」と称えられた街", "type": "型3（「愛称」と称えられる＋呼び名。手本「『ドナウの真珠』と称えられる歴史都市ブダペスト」。ブカレストの「『東欧のパリ』と称えられた街」と同じ形）", "src": s("jawp")},
    {"text": "王室の伝統が息づく街", "type": "型2（決まった動詞＋呼び名。手本「伝統と職人技が息づく古都フェズ」。地球の歩き方の「王室の伝統息づく」から）", "src": s("aru")},
    {"text": "歴史と最先端を感じる街", "type": "型2（決まった動詞＋呼び名。地球の歩き方の「歴史だけでなく最先端を感じられる場所」から）", "src": s("aru")},
]

# ------------------------------------------------------------------ 基本情報
EUR_GBP = 0.83413
EUR_JPY = 173.95
YEN = EUR_JPY / EUR_GBP  # 1ポンド＝約208.5円（2026-12-04）

basics = {
    "summary": [
        {"key": "season", "title": "旬の季節", "text": "平年の最高気温が16〜24℃になるのは5〜10月。雨は一年じゅう降り、月に45〜79mm。", "src": s("clim")},
        {"key": "safety", "title": "治安", "text": "地下鉄・バス・観光名所のスリ、駅の出入口からのひったくり、偽の警察官に注意。", "src": s("mofa")},
        {"key": "budget", "title": "予算", "text": "地下鉄・バス・鉄道は、オイスターカードか非接触の決済カードをタッチして乗る。", "src": s("wv")},
        {"key": "transit", "title": "移動", "text": "地下鉄（チューブ）は世界最古で11路線。赤い二階建てのバスは観光客にいちばん安い足。", "src": s("wv", "jatube")},
    ],
    "guide": [
        {"key": "airport", "title": "空港から市内へ", "points": [
            t("ロンドンには6つの空港がある（ヒースロー・ガトウィック・スタンステッド・ルートン・ロンドン・シティ・サウスエンド）。ヒースローが主な空港。", "wv"),
            t("どの空港も市内と公共の乗り物でつながる。いちばん早いのは、電車か地下鉄かコーチ。", "wv"),
            t("ルートン空港は市内から約30マイル。電車でルートン・エアポート・パークウェイからセント・パンクラスへ、またはバスでヴィクトリアへ。", "wv"),
            t("ロンドン・シティ空港は、カナリー・ワーフから5.6km。ドックランズ・ライト・レイルウェイか、バス・タクシーで。", "wv"),
            t("パリ・ブリュッセルなどからのユーロスターは、セント・パンクラス・インターナショナル駅に着く（パリ北駅から約2時間15分）。", "wv")]},
        {"key": "transit", "title": "市内の乗り物", "points": [
            t("地下鉄（チューブ）は世界最古で、1863年に開業した。中心部とその北に11路線ある。", "wv", "jatube"),
            t("オイスターカードか非接触の決済カードで、黄色い読み取り機に、乗るときと出るときにタッチする。バリアが開いていても必ずタッチする。", "wv", "oyster"),
            t("バスは赤い二階建て。観光客にはいちばん安く、たいていいちばんいい足と紹介されている。", "wv"),
            t("切符か決済カードのタッチがないと、ペナルティ運賃を取られる。乗る前に買う。", "wv"),
            t("クリスマス・イブは公共の乗り物が早く終わり、クリスマスの当日は一日止まる。", "wv")]},
        {"key": "pay", "title": "払いかたとチップ", "points": [
            t(f"通貨はポンド（GBP）。1ポンドは約{round(YEN):.0f}円（2026年12月4日の欧州中央銀行の参照レートで直した）。", "ecb"),
            t("電子渡航認証（ETA）が、日本のパスポートでイギリスに入る人は必要。申請料は20ポンド（約4,170円。2026年4月8日時点）、有効は2年。", "mofa", "mofa_eta"),
            t("ATMで現金を引き出している最中に、後ろから声をかけて、振り向いた隙にカードや現金を取る手口がある。", "mofa")]},
        {"key": "sim", "title": "ネットと SIM", "points": [
            t("ロンドンは、無料の公共 Wi-Fi が多い街ではない。ただし、増えている。", "wv"),
            t("リバー・フェスティバル・ホールは登録なしで、大英図書館は登録して、館内で無料のネットが使える。", "wv")]},
        {"key": "safety", "title": "治安のコツ", "points": [
            t("地下鉄やバスの中で、犯人の集団が、わざと体に触れたり取り囲んだりして、旅行者の財布を抜く。", "mofa"),
            t("観光名所で、旅行者に話しかけて路線図で視界をさえぎり、その隙に仲間が鞄から財布を抜く。", "mofa"),
            t("駅の出入口などの人通りの多い所から後をつけ、人のいない通りで鞄やスマートフォンを奪う（ひったくり）。スマートフォンのひったくりは、バイクで来ることが多い。", "mofa", "wv"),
            t("旅行者を装った仲間が写真や道をたのみ、そこへ私服の警察官を名乗る人が来て、財布やカードの暗証番号を出させる偽警察官に注意する。", "mofa")]},
        {"key": "phrases", "title": "英語のひとこと", "phrases": [
            {"local": "Hello", "roman": "hello", "kana": "ハロー", "ja": "こんにちは"},
            {"local": "Thank you", "roman": "thank you", "kana": "サンキュー", "ja": "ありがとう"},
            {"local": "Cheers", "roman": "cheers", "kana": "チアーズ", "ja": "ありがとう・乾杯"},
            {"local": "Sorry", "roman": "sorry", "kana": "ソーリー", "ja": "すみません（ぶつかったとき）"},
            {"local": "Excuse me", "roman": "excuse me", "kana": "エクスキューズ・ミー", "ja": "すみません（声をかけるとき）"},
            {"local": "Please", "roman": "please", "kana": "プリーズ", "ja": "お願いします"},
            {"local": "How much is this?", "roman": "how much is this", "kana": "ハウ・マッチ・イズ・ディス？", "ja": "これはいくらですか？"},
            {"local": "Could I have the bill, please?", "roman": "could i have the bill please", "kana": "クッダイ・ハヴ・ザ・ビル・プリーズ？", "ja": "お勘定をお願いします"},
            {"local": "Where is the toilet?", "roman": "where is the toilet", "kana": "ウェア・イズ・ザ・トイレット？", "ja": "トイレはどこですか？"},
            {"local": "Mind the gap", "roman": "mind the gap", "kana": "マインド・ザ・ギャップ", "ja": "電車とホームのすき間に注意"}],
         "phrases_src": s("wvphr")},
    ],
    "budget": {"days": [], "extras": [
        {"label": "電子渡航認証（ETA）", "local": "20", "yen": f"{round(20 * YEN, -1):,.0f}", "src": s("mofa", "mofa_eta")},
        {"label": "フィッシュ＆チップス（タラ・レギュラー）", "local": "23", "yen": f"{round(23 * YEN, -1):,.0f}", "src": s("rock")},
        {"label": "ステーキ＆キドニー・パイ（シンプソンズ・タバーン）", "local": "14.85", "yen": f"{round(14.85 * YEN, -1):,.0f}", "src": s("simpalc")},
        {"label": "ステーキ＆キドニー・パイ（ルールズ）", "local": "26.95", "yen": f"{round(26.95 * YEN, -1):,.0f}", "src": s("rules")},
        {"label": "スティッキー・トフィー・プディング（ルールズ）", "local": "11.50", "yen": f"{round(11.5 * YEN, -1):,.0f}", "src": s("rules")}]},
    "packing": [
        {"key": "passport", "text": "パスポートと、事前に取る電子渡航認証（ETA）。ETAがないと飛行機に乗せてもらえない。", "src": s("mofa", "mofa_eta")},
        {"key": "cash", "text": "海外で使える決済カード。地下鉄とバスはタッチで乗れる。", "src": s("wv")},
        {"key": "umbrella", "text": "折りたたみ傘。雨は一年じゅう降り、月に45〜79mm。", "src": s("clim")},
        {"key": "warm", "text": "冬は上着。12〜2月の最高気温は9℃前後、最低は5℃前後。", "src": s("clim")},
        {"key": "bottle", "text": "水のボトル。水道水はそのまま飲めるが、石灰分が多い。", "src": s("mofa")},
        {"key": "insurance", "text": "海外旅行の保険。公立病院は NHS で、私立は高額。緊急の移送を含む保険を勧められている。", "src": s("mofa")}],
    "climate": {"where": "ロンドン（ウェザーセンター。2001〜2009年の平年値）", "src": s("clim"), "months": [
        {"month": f"{i + 1}月", "high": h, "low": lo, "rain_mm": mm} for i, (h, lo, mm) in enumerate([
            (8.5, 5.0, 78), (8.9, 4.7, 51), (11.7, 5.8, 61), (15.7, 8.2, 54), (18.5, 10.9, 55), (22.4, 14.1, 57),
            (23.6, 15.5, 45), (23.2, 15.5, 56), (20.8, 13.7, 68), (16.1, 10.9, 73), (11.9, 8.0, 77), (8.6, 5.4, 79)])]},
    "emergency": {
        "numbers": [{"no": "999", "what": "警察・救急車・消防の共通（公衆電話から無料）。つながると「Which service do you require?」と聞かれる", "src": s("mofa")},
                    {"no": "020-7465-6500", "what": "在英国日本国大使館（領事班は 020-7465-6565）", "src": s("mofa")}],
        "embassy": {"name": "在英国日本国大使館", "exists": True, "address": "101-104 Piccadilly, London W1J 7JT",
                    "tel": "020-7465-6500（国外からは +44 20 7465-6500）", "url": "https://www.uk.emb-japan.go.jp/itprtop_ja/index.html",
                    "text": "ピカデリーに日本の大使館がある（エディンバラに総領事館）。", "src": s("mofa") + osm("embassy"),
                    **at("embassy"), "maps": maps("Embassy of Japan, 101-104 Piccadilly")},
        "water": t("水道水は、石灰分が多いが先進国の水質基準を満たしていて、ふつうはそのまま飲んでも問題ない。", "mofa")},
    "holidays": t("クリスマス・イブは公共の乗り物が早く終わり、クリスマスの当日は一日止まる。", "wv"),
    "time": {"text": "イギリスは冬はUTC+0で日本より9時間遅く、夏時間（3月の最後の日曜から10月の最後の日曜まで）はUTC+1で8時間遅い。", "src": s("time")},
}

unknown = [
    {"what": "ロンドン塔・大英博物館・セント・ポール大聖堂・ウェストミンスター寺院・ロンドン・アイ・ザ・シャード・キュー・ガーデンズの、いまの入場料と開く時間", "why": "公式のサイトは作業箱から開けなかった（403・404）。Wikivoyage の値段と時間は日付が無く、古いとみられる"},
    {"what": "衛兵交代式のいまの時刻", "why": "Wikivoyage の「5〜7月は毎日11時30分、ほかは1日おき」は日付が無い。当日に宮殿の前に出る板で決まる"},
    {"what": "大英博物館・ナショナル・ギャラリー・自然史博物館・V&A の、いまの入場無料の範囲", "why": "ナショナル・ギャラリー（コレクション）とテート・モダン（常設）の無料は Wikipedia に書かれているが、特別展は有料。ほかの館は確かめていない"},
    {"what": "地下鉄・バスの運賃の額と、ペナルティ運賃の額", "why": "TfL の公式の運賃表（403）は読めなかった。Wikivoyage の額は日付が無い"},
    {"what": "テムズ川のクルーズ・通勤の船の、いまの値段と時刻", "why": "Wikivoyage の額（約4.55ポンド・6〜8ポンド）は日付が無い。船の会社の公式の頁を確かめていない"},
    {"what": "アフタヌーンティーの店と値段", "why": "Wikivoyage のリッツ（54〜90ポンド）は2020年の記載。フォートナム＆メイソンのサイトは作業箱から読めなかった"},
    {"what": "ポピーズ・フィッシュ＆チップスの店", "why": "OpenStreetMap に点が無く、座標を引けなかった。載せていない"},
    {"what": "店の座標", "why": "店の座標は OpenStreetMap の点（ベルトーとモンマスの支店・シンプソンズ・タバーンの点の名前は番地のもの）。支店の住所を店のサイトで確かめていない"},
    {"what": "フォートナム＆メイソン・トワイニング・ハムリーズ・リバティのいまの品", "why": "店のサイトは作業箱から読めない（403・JavaScript）ため、店に結ばず Wikipedia の字だけを置いた"},
]

book = {
    "_meta": {
        "何か": "ロンドンを「ガイドブック型の街の面」（/travel/uk/london）にするための材料。過ぎた国（イギリス。2025-01-03〜03-03）の街だが、骨組みは外の出どころの事実だけ。焼くのは python/guidebook_bake.py",
        "見張り": "python3 python/guide_book_check.py uk/london（出どころの無い事実・座標の無い店・枠の外の座標）。マイマップの CSV も同じ道具が書く（--mymaps）",
        "出どころ": "事実を持つ欄には src（https と見た日）。座標は OpenStreetMap（Nominatim）。値段と「いまも」は2024年以降の出どころ。確かめきれないものは unknown へ",
        "行った": "行った（窓の肉付け・記事）は行った担当が配信の facts から足す。ここでは went は全部 false、行った印・話・一言・カードは置かない（#324）。city.pre_trip: true は「行った箱がまだ無い」の印",
        "店": "店に結ぶ品は、その店のいまのサイトの品書き・品の一覧（2026-12-05 に見た）に載っている品だけ。サイトが読めない店（Fortnum・Twinings・Hamleys など）には結ばない",
        "円": "円は 1ユーロ＝0.83413ポンド・173.95円（2026年12月4日の欧州中央銀行の参照レート。1ポンド＝約208.5円）で直し、10円で丸めた",
        "地図": "多角形（range.polygon）は、その地区に入っている目印の座標を囲んで外へ広げた、おおよその範囲。区の境ではない。ハイド・パーク・ケンジントン・ノッティング・ヒル・カムデン・グリニッジ・キューは見どころマップの外（矢印）",
        "rank": "見たいものの rank は、初めての人に向けた見どころの大きさ（1 が定番）",
        "選んだ問い": "どんな街の問いは、日本語のガイドがロンドンを語る、ビッグ・ベン・王室（バッキンガム宮殿とウェストミンスター寺院）・グリニッジの時間の3つ（about.why_src。地球の歩き方のロンドンの頁は王室と、シティ・ウェストミンスターの歴史を軸にしている）",
        "キャッチの手本": "型3の手本は「『ドナウの真珠』と称えられる歴史都市ブダペスト」（docs/guide-copy.md 8章）。「世界一革新的な都市」は日本語 Wikipedia のロンドンの頁にある呼び名（「世界一革新的な都市」と呼ばれることもある）。「霧の都」は日本語 Wikipedia が過去のものとして書いているので使わない",
        "写真": "借りた写真は Commons のファイルの頁から（photos.json）。落とすのは Actions の写真（guide_photos.py）。参考写真は置かない",
    },
    "city": {"key": "uk/london", "name": "ロンドン", "town": "london", "pre_trip": True,
             "local": {"text": "London", "lang": "en", "roman": "London", "src": s("jawp")}},
    "rate": {"text": f"1ポンドは約{round(YEN):.0f}円。ポンド（GBP）は変動相場で、円は1ユーロ＝0.83413ポンド・173.95円（2026年12月4日の欧州中央銀行の参照レート）で直した。",
             "src": s("ecb"), "unit": "ポンド", "eur_local": EUR_GBP, "eur_jpy": EUR_JPY, "date": "2026-12-04"},
    "cover": {"catch": catch, "photo": photo("towerbridge", "ロンドン塔のそばでテムズ川をまたぐタワーブリッジ")},
    "about": about,
    "todo": todos,
    "see": see,
    "eat": {"kinds": [{"key": "local", "name": "イギリスの料理"}, {"key": "quick", "name": "安く手早く"},
                      {"key": "sweets", "name": "甘いもの"}, {"key": "drinks", "name": "飲み物"}], "items": eat_items},
    "buy": {"items": buy_items},
    "basics": basics,
    "unknown": unknown,
    "shorts": {"src": [{"name": "site/content/shorts.ts の章（チャンネルのショートのタブから焼いたもの）",
                        "url": "https://www.youtube.com/channel/UCCwutAH6ieHNvdyJAfSld7w/shorts", "seen": SEEN}], "items": []},
}

compose = {
    "_meta": {
        "何か": "ロンドンのガイドブックの面（/travel/uk/london）の組み立て。材料（guidebook.json）にあるのは事実で、ここにあるのは選びかたと並べかただけ。焼くのは python/guidebook_bake.py",
        "行った": "行った（窓の肉付け・話・記事）は配信の facts の行だけを結ぶ（went・items の story と article。記事の台本は同じ置き場の guard.json・notting-hill.json）。骨組みの字には混ぜない",
        "どんな街": "問いは日本語のガイドがロンドンを語る3つ（材料の about.why_src）。前の街の問いを写していない",
        "題": "「ロンドン観光ガイド」が頭（docs/island-misses.md #332・#333）",
    },
    "title": "ロンドン観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜イギリス",
    "description": {"text": "イギリスの首都ロンドンの観光ガイド。見どころマップと、やりたいこと{todo}つ（テムズ川のクルーズ、衛兵交代式、フィッシュ＆チップス、大英博物館）、パイ＆マッシュとスティッキー・トフィー・プディング。", "facts": []},
    "persona": [
        "ヨーロッパを安く回る20〜30代の個人旅行者。ロンドンに何日いて、どこを回って何を食べるか決めかねている（いちばん大事な読み手）",
        "ビッグ・ベン・バッキンガム宮殿・大英博物館など、定番をまとめて回りたい人",
        "物価が高いと聞いて、無料の博物館と安く済ませるコツを知りたい人",
    ],
    "terms": ["ロンドン 観光", "ロンドン 見どころ", "ロンドン 地図", "ロンドン 観光 モデルコース", "ロンドン グルメ"],
    "published": "2026-12-05",
    "cover": {"catch": 0},
    "cards": {},
    "say": {},
    "items": {
        "todo/guard": {"story": {"text": "式まであと25分で場所取りを始めたら、門前はもう人で占領されていて、間に合いませんでした。自信がない人は、2時間前から並んだほうがいいです。",
                                 "facts": [f"{GUARD}@2130#place", f"{GUARD}@2010#caution", f"{GUARD}@900#caution"]},
                       "article": "guard"},
        "see/buckingham": {"story": {"text": "門が見えて、金色の像が現れたとき、涙が出てきました。ずっと鳥だと思っていた像は、ビクトリア像でした。",
                                     "facts": [f"{GUARD}@1680#quote", f"{GUARD}@2100#quote"], "first": True},
                           "article": "guard"},
        "see/portobello": {"story": {"text": "屋台には、パティなど各国の料理が並んでいました。行きたかった店は、土曜しか開いておらず、撮影も禁止でした。",
                                     "facts": [f"{CRAWL}@4500#fact", f"{CRAWL}@5640#caution"]},
                           "article": "notting-hill"},
    },
    "about": {"bigben": {"q": "ビッグ・ベンって、塔？鐘？", "icon": "tower"}, "royal": {"q": "王室の街って、どこが？", "icon": "crown"},
              "meridian": {"q": "なぜ世界の時間の基準？", "icon": "hourglass"}},
    "areas": {"westminster": {"color": "#ffd98a", "plan": [1, 2, 2]}, "westend": {"color": "#d9ccf5", "plan": [1, 1, 2]},
              "city": {"color": "#ffc4d2", "plan": [3, 2, 1]}},
    "summary": {
        "season": {"icon": "sun", "value": "5〜10月", "lead": "平年の最高気温が16〜24℃", "to": "#guide-season"},
        "safety": {"icon": "key", "value": "スリ・ひったくりに注意", "lead": "地下鉄・観光名所・スマホ", "to": "#guide-safety"},
        "budget": {"icon": "wallet", "label": "乗り物の目安", "value": "タッチで乗る", "lead": "地下鉄・バス・鉄道", "to": "#budget"},
        "transit": {"icon": "train", "value": "地下鉄11路線", "lead": "世界最古の地下鉄", "to": "#guide-transit"},
    },
    "guides": {
        "airport": {"icon": "plane", "lead": "空港は6つ。電車か地下鉄か、コーチで"},
        "transit": {"icon": "train", "lead": "オイスターカードか決済カードをタッチ"},
        "pay": {"icon": "currency", "lead": "通貨はポンド。ETAを先に"},
        "sim": {"icon": "sim", "lead": "無料の Wi-Fi は多くない"},
        "safety": {"icon": "key", "lead": "スリ・ひったくり・偽警察官"},
        "phrases": {"icon": "phrase"},
    },
    "season": {"lead": "歩きやすいのは5〜10月"},
    "pack": {"passport": "passport", "cash": "coin", "umbrella": "umbrella", "warm": "jacket", "bottle": "bottle", "insurance": "firstaid"},
}
