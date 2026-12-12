"""カズベキ（ステパンツミンダ）の材料（guidebook.json）と組み立て（compose.json）の台本。

    python3 python/guide_book_build.py build georgia/kazbegi           # 書く
    python3 python/guide_book_build.py build georgia/kazbegi --check   # 台本と JSON が同じか

道具（`s` `t` `loc` `osm` `at` `maps` `photo` `store` `lm` `todo` `dish`）は `python/guide_book_build.py` が入れる。
座標は同じ置き場の `geo.json`、借りた写真の欄は `photos.json`（どちらも同じ道具の `geo` `photo` で足す）。
**JSON を手で直さない。** ここを直して build する。

カズベキは人口1,326人（2014年の国勢調査）の小さな町（docs/adr/0046）。見たいもの・店は、出どころで確かめられた全部。
日帰りの遠出（ダリアリ渓谷・ジュタ・トルソ渓谷・グダウリ）は `cities.json` の kazbegi の `trips` と枠で持つ。
行った箱は下の「行った」の段（行った担当が足した。#1536）。行く前の面だけの印（`city.pre_trip`）は外した。
企画「カズベキ遠征」（`site/content/projects.ts` の slug kazbegi）の物語はここに書かない（伝説の面が持つ）。
店に結ぶ品は、2026年に見た店の品書き（Wheree・Restaurant Guru）か HappyCow の欄に載っている品だけ。
"""

import json
import sys

sys.path.insert(0, str(ROOT / "python"))
import maps_link  # noqa: E402（地図の検索リンクを組むのは maps_link 1か所）

SEEN = "2026-12-11"
TOWN = "kazbegi"
MAPS_AREA = "Stepantsminda"
# 日帰りの町の、地図の検索語に足す名前（鍵は cities.json の trips）
TRIP_AREAS = {"dariali": "Dariali", "juta": "Juta", "truso": "Truso", "gudauri": "Gudauri"}
DISH_LOCAL_SRC = "gcuis"

SRC = {
    "wvk": ("Wikivoyage「Kazbegi」", "https://en.wikivoyage.org/wiki/Kazbegi"),
    "wvge": ("Wikivoyage「Georgia」", "https://en.wikivoyage.org/wiki/Georgia_(country)"),
    "wvgud": ("Wikivoyage「Gudauri」", "https://en.wikivoyage.org/wiki/Gudauri"),
    "wvph": ("Wikivoyage「Georgian phrasebook」", "https://en.wikivoyage.org/wiki/Georgian_phrasebook"),
    "step": ("Wikipedia「Stepantsminda」", "https://en.wikipedia.org/wiki/Stepantsminda"),
    "gerg": ("Wikipedia「Gergeti Trinity Church」", "https://en.wikipedia.org/wiki/Gergeti_Trinity_Church"),
    "kazb": ("Wikipedia「Mount Kazbek」", "https://en.wikipedia.org/wiki/Mount_Kazbek"),
    "gmr": ("Wikipedia「Georgian Military Road」", "https://en.wikipedia.org/wiki/Georgian_Military_Road"),
    "darg": ("Wikipedia「Darial Gorge」", "https://en.wikipedia.org/wiki/Dariali_Gorge"),
    "trus": ("Wikipedia「Truso Valley」", "https://en.wikipedia.org/wiki/Truso_Valley"),
    "gud": ("Wikipedia「Gudauri」", "https://en.wikipedia.org/wiki/Gudauri"),
    "knp": ("Wikipedia「Kazbegi National Park」", "https://en.wikipedia.org/wiki/Kazbegi_National_Park"),
    "jvp": ("Wikipedia「Jvari Pass」", "https://en.wikipedia.org/wiki/Jvari_Pass"),
    "gcuis": ("Wikipedia「Georgian cuisine」", "https://en.wikipedia.org/wiki/Georgian_cuisine"),
    "khink": ("Wikipedia「Khinkali」", "https://en.wikipedia.org/wiki/Khinkali"),
    "gtk": ("ジョージア国家観光局（georgia.travel）「Kazbegi」", "https://georgia.travel/kazbegi"),
    "gtc": ("ジョージア国家観光局（georgia.travel）「Gergeti Trinity Church」", "https://georgia.travel/gergeti-trinity-church"),
    "tripc": ("Trip.com「ステパンツミンダの観光スポット（2026更新）」",
              "https://jp.trip.com/travel-guide/attraction/stepantsminda-20815/tourist-attractions/type-all-of-cultural-institutions-70-53/"),
    "veltra": ("VELTRA「【プライベートツアー】山脈のふもとステッパンツミンダ 日帰りツアー＜車＋ガイド貸切／5月～10月／昼食付／トビリシ発＞」",
               "https://www.veltra.com/jp/europe/georgia/a/117225"),
    "euras": ("eurasia.travel「ステパンツミンダ」", "https://eurasia.travel/ja/georgia/stepantsminda/"),
    "mh": ("MileHacker「Best restaurants in Kazbegi」",
           "https://www.milehacker.com/travel/georgia/the-mountains/kazbegi/best-restaurants-in-kazbegi-food-dining-local-cuis/"),
    "hpm": ("HappyCow「Restaurant Maisi」", "https://www.happycow.net/reviews/restaurant-maisi-stepantsminda-299665"),
    "whe": ("Wheree「Kazbegi Good Food Menu (Updated 2026)」", "https://kazbegi-good-food.wheree.com/menu"),
    "rg": ("Restaurant Guru「Kazbegi Good Food」", "https://restaurantguru.com/Stepantsminda-Good-Food-Stepantsminda"),
    "mofa": ("外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
             "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html"),
    "mofah": ("外務省 海外安全ホームページ（ジョージア 危険情報。2025年2月10日）",
              "https://www.anzen.mofa.go.jp/info/pcinfectionspothazardinfo_200.html"),
    "nbg": ("ジョージア国立銀行の為替レート（2026年12月10日）", "https://nbg.gov.ge/en/monetary-policy/currency"),
}

# 現地の名前の出どころ（OpenStreetMap の点の名前）
_GEO = json.load(open(HERE / "geo.json", encoding="utf-8"))
for _k, _v in _GEO.items():
    SRC["o_" + _k] = (f"OpenStreetMap「{_v['name']}」", _v["osm"])


STORES = {
    "maisi": store("maisi", "マイシ（ジョージア料理のレストラン）", "Restaurant Maisi", "center", "maisi",
                   "ジョージア料理の店。ベジタリアン向けの品があり、アジャプサンダリとプハリ、サラダ、焼きたてのパンが並ぶ。品書きは日によって変わる。",
                   s("hpm")),
    "goodfood": store("goodfood", "カズベギ・グッド・フード（家庭料理の店）", "Kazbegi Good Food", "center", "goodfood",
                      "家庭的なジョージア料理の店。品書きにヒンカリ・ハチャプリ・ロビオ・プハリ、スープのハルチョ。",
                      s("whe", "rg")),
    "ministore": store("ministore", "マーケット・ミニ・ショップ（広場そばの小さな食料品店）", "Market Mini Shop", "center", "market",
                       "広場のそばの小さな食料品店。Wikivoyage は、自家製のチャチャが街角の小さな店・市場・道ばたで売られると書く。この店に置いているかは確かめていない。",
                       s("wvge", "o_market")),
}

# ------------------------------------------------------------------ 見たいもの
see = [
    {"key": "gergeti", "town": "kazbegi", "name": "ゲルゲティ三位一体教会（ツミンダ・サメバ教会）",
     "local": loc("გერგეთის სამების ეკლესია", "Gergetis Samebis eklesia", "o_gergeti"),
     "rank": 1, "what": t("標高2,170mの丘にある14世紀の教会。濃い灰色の石を十字形に積み、鐘楼は別に建つ。昔の侵略のときは、司祭と信者が2階に隠れたと伝わる。", "gerg", "gtc"),
     "went": False, **at("gergeti"),
     "info": [{"label": "入場", "text": "入場は無料。教会の中は禁煙・撮影禁止で、きちんとした服装が求められる", "src": s("wvk")},
              {"label": "行き方", "text": "町から歩いて片道1〜2時間（400m以上を上る）。タクシーで上ることもできる", "src": s("wvk")}],
     "maps": maps("Gergeti Trinity Church"), "links": {"todo": ["gergeti", "glacier"]},
     "photo": photo("gergeti", "緑の稜線の上に立つゲルゲティ三位一体教会")},
    {"key": "kazbek", "town": "kazbegi", "name": "カズベク山", "local": loc("მყინვარწვერი", "Mqinvartsveri", "o_kazbek"),
     "rank": 1, "what": t("標高5,054mの休火山で、ジョージアで3番目に高い山。ロシアとの国境のすぐ南にあり、町のすぐ西にそびえる。民話では、神々から火を盗んだアミラニ（ギリシャのプロメテウスにあたる）が鎖でつながれた山とされる。", "kazb", "step"),
     "went": False, **at("kazbek"),
     "info": [{"label": "登る", "text": "頂上へは、案内人（ガイド）をつけて登る", "src": s("wvk")}],
     "maps": maps("Mount Kazbek"), "links": {"todo": ["glacier"]},
     "photo": photo("kazbek", "雪をかぶったカズベク山の峰と、ふもとの町")},
    {"key": "gveleti", "town": "dariali", "name": "グヴェレティの滝", "local": loc("გველეთის ჩანჩქერი", "Gveletis chanchkeri", "o_gveleti"),
     "rank": 2, "what": t("ダリアリ渓谷にある滝。同じ渓谷にハート形の湖もあり、キャンプ場に決められた所もある。", "gtk"),
     "went": False, **at("gveleti"), "info": [], "maps": maps("Gveleti Waterfall", "dariali"), "links": {"todo": ["gveleti"]},
     "photo": photo("gveleti", "岩の割れ目を落ちるグヴェレティの滝")},
    {"key": "dariali", "town": "dariali", "name": "ダリアリ渓谷", "local": loc("დარიალის ხეობა", "Darialis kheoba", "o_dariali_gorge"),
     "rank": 3, "what": t("テレク川が削った長さ約13kmの渓谷で、花崗岩の壁は高さ1,800mに達する。ロシアとの国境にあたり、ジョージア軍用道路が通る。名前は「アラン人の門」を意味するペルシャ語から来た。", "darg"),
     "went": False, **at("dariali_gorge"),
     "info": [{"label": "注意", "text": "外務省は、ロシアとの国境周辺地域に「レベル2（不要不急の渡航中止）」を出している（2025年2月10日）", "src": s("mofah")}],
     "maps": maps("Dariali Gorge", "dariali"), "links": {"todo": ["gveleti", "military"]},
     "photo": photo("dariali", "岩山と森にはさまれたダリアリ渓谷")},
    {"key": "juta", "town": "juta", "name": "ジュタの谷", "local": loc("ჯუთა", "Juta", "o_juta"),
     "rank": 2, "what": t("スノ谷の奥にあるジュタ村とその谷。景色のいい山歩きで知られる。町から約15.5km、ジープで上る道は「長くてかなり怖い」が、行く価値があるとされる。", "wvk", "tripc"),
     "went": False, **at("juta"),
     "info": [{"label": "行き方", "text": "日帰りで行くには、登山口までの車が要る。ステパンツミンダからジープで行く", "src": s("wvk")}],
     "maps": maps("Juta Valley", "juta"), "links": {"todo": ["juta"]},
     "photo": photo("juta", "茶色い山肌が続く、ジュタへの道")},
    {"key": "truso", "town": "truso", "name": "トルソ渓谷", "local": loc("თრუსოს ხეობა", "Trusos kheoba", "o_truso"),
     "rank": 3, "what": t("カズベキ国立公園の中の、高い所にある谷で、テレク川の源。ほとんどの村は無人になり、いま住むのは29人ほど（多くは季節だけ）。", "trus"),
     "went": False, **at("truso"),
     "info": [{"label": "注意", "text": "谷の入口で検問があり、書類を見せる必要がある。国境が近く、2018年にはロシアの国境警備隊が、ハイキング中のジョージアの旅行者5人を拘束した", "src": s("trus")}],
     "maps": maps("Truso Valley", "truso"),
     "photo": photo("truso", "緑の山にはさまれたトルソ渓谷")},
    {"key": "friendship", "town": "gudauri", "name": "ロシア・ジョージア友好記念碑", "local": loc("Georgia-Russia Friendship Monument", "Georgia-Russia Friendship Monument", "o_friendship"),
     "rank": 2, "what": t("ジョージア軍用道路の峠のすぐ先に建つ、コンクリートの大きな記念碑。1983年に、ゲオルギエフスク条約から200年を記念して建てた。", "gmr", "jvp"),
     "went": False, **at("friendship"),
     "info": [{"label": "入場", "text": "町から24.3km。入場は無料", "src": s("tripc")}],
     "maps": maps("Georgia-Russia Friendship Monument", "gudauri"), "links": {"todo": ["military"]},
     "photo": photo("friendship", "谷を見下ろす崖の上の友好記念碑（白黒の写真）")},
    {"key": "jvari", "town": "gudauri", "name": "ジュヴァリ峠（十字架峠）", "local": loc("ჯვრის უღელტეხილი", "Jvris ughelt'ekhili", "o_jvari"),
     "rank": 3, "what": t("ジョージア軍用道路でいちばん高い所で、標高2,379m。クレストヴィ峠とも呼ばれる。", "gmr", "jvp"),
     "went": False, **at("jvari"), "info": [], "maps": maps("Jvari Pass", "gudauri"), "links": {"todo": ["military"]},
     "photo": photo("jvari", "ジュヴァリ峠の草の斜面に立つ十字架")},
    {"key": "travertine", "town": "gudauri", "name": "ジュヴァリ峠の石灰の丘（天然記念物）", "local": loc("ჯვრის უღელტეხილის ტრავერტინის ბუნების ძეგლი", "Jvris ughelt'ekhilis travertinis bunebis dzegli", "o_travertine"),
     "rank": 3, "what": t("ジュヴァリ峠の手前、標高2,197mにある天然記念物。冷たい硫黄の泉が作った、石灰の丘。", "wvk"),
     "went": False, **at("travertine"), "info": [], "maps": maps("Jvari Pass Travertine", "gudauri"), "links": {"todo": ["military"]},
     "photo": photo("travertine", "道ぞいの、黄色とオレンジ色の石灰の丘")},
    {"key": "gudauri", "town": "gudauri", "name": "グダウリ（スキーリゾート）", "local": loc("გუდაური", "Gudauri", "o_gudauri"),
     "rank": 2, "what": t("標高約2,200mのスキーリゾート。シーズンは12月から4月で、滑走路は合わせて76km以上。パラグライダーやスピードライディングの名所でもある。", "gud"),
     "went": False, **at("gudauri"),
     "info": [{"label": "場所", "text": "トビリシの北約120km。ステパンツミンダから約25km", "src": s("gud", "tripc")}],
     "maps": maps("Gudauri", "gudauri"), "links": {"todo": ["gudauri"]},
     "photo": photo("gudauri", "雪におおわれた斜面と山の峰")},
]

# ------------------------------------------------------------------ やりたいこと
todos = [
    todo("gergeti", "ゲルゲティ三位一体教会まで歩きたい！", "標高2,170m、カズベク山を背にした教会へ", {
        "what": [t("町から丘の上のゲルゲティ三位一体教会まで、歩いて上る。", "wvk", "gerg")],
        "why": [t("カズベク山を背に立つ14世紀の教会で、町のいちばんの名所。", "gtc", "gerg"),
                t("中世には聖ニノの十字架が隠された。いまはトビリシのシオニ教会にある。", "gtc")],
        "how": [t("道は4つ。車道は約6kmで約2時間、いちばんなだらかな小道は約1時間45分、急な道は約1時間（冬は通れない）。", "wvk")],
        "time": [t("片道1〜2時間で、400m以上を上る。一年じゅう歩ける。", "wvk")],
        "money": [t("教会は入場無料。", "wvk", "tripc")],
        "tips": [t("教会の中は禁煙・撮影禁止で、きちんとした服装が要る。", "wvk"),
                 t("教会に入るときは、女性は髪をスカーフで隠すか、腰に巻いてスカートのようにする決まりが一般的。", "mofa")],
        "route": [t("教会の裏の稜線を越えると、ゲルゲティ氷河の入口へ続く。", "wvk")],
    }, link_see=["gergeti", "kazbek"], ph="do"),
    todo("khinkali", "ヒンカリを食べたい！", "山の地方で生まれた、ねじった生地の肉汁の包み", {
        "what": [t("ねじった生地に肉と香辛料を包んで煮た、ジョージアのヒンカリを食べる。", "khink", "gcuis")],
        "why": [t("起こりは、ジョージア東部の山の地方。ペシャヴィ・ヘヴスレティ・ムティウレティの人びとが作ってきたとされる。", "khink"),
                t("ステパンツミンダでは、必ず食べたい料理に挙がる。", "gtk")],
        "how": [t("ほとんどの食堂と民宿で食べられる。", "mh")],
        "tips": [t("手でつかみ、最初のひと口で汁をすすって、破れないようにする。フォークは使わない。", "khink"),
                 t("上のねじった所は食べず、皿に残す。食べた数を数えるため。", "khink")],
    }, link_eat=["khinkali", "pkhlovana", "lobio"], ph="do"),
    todo("gveleti", "グヴェレティの滝を見に行きたい！", "ダリアリ渓谷の滝とハート形の湖", {
        "what": [t("ダリアリ渓谷にあるグヴェレティの滝へ行く。", "gtk")],
        "why": [t("渓谷には、滝のほかにハート形の湖もあり、キャンプ場に決められた所もある。", "gtk")],
        "how": [t("ステパンツミンダは、ダリアリ渓谷の約10km南にある。渓谷にはジョージア軍用道路が通る。", "step", "darg")],
        "tips": [t("ロシアとの国境周辺地域について、外務省は不要不急の渡航を止めるよう呼びかけている（2025年2月10日）。出かける前に最新の情報を見る。", "mofah")],
    }, link_see=["gveleti", "dariali"], ph="do"),
    todo("juta", "ジュタの谷を歩きたい！", "スノ谷の奥の村で、山歩き", {
        "what": [t("スノ谷の奥にあるジュタ村とその谷を歩く。", "wvk")],
        "why": [t("景色のいい山歩きで知られる。", "wvk")],
        "how": [t("日帰りでも、登山口までの車が要る。ステパンツミンダからジープで上る。道は「長くてかなり怖い」が、行く価値があるとされる。", "wvk")],
        "time": [t("町からジュタまで約15.5km。", "tripc")],
        "route": [t("手前のスノ村には、17世紀のスノ城がある。", "knp", "wvk")],
    }, link_see=["juta"], ph="do"),
    todo("gudauri", "グダウリで雪山を滑りたい！", "標高2,200mのスキーリゾート", {
        "what": [t("スキーリゾートのグダウリで滑る。", "gud")],
        "why": [t("斜面は木の生える限界より上にあり、雪崩が起きにくいとされる。", "gud"),
                t("滑走路は合わせて76km以上。", "gud")],
        "how": [t("トビリシの北約120km。トビリシのディドゥベ駅から、マルシュルートカが約1時間おきに出る。", "wvgud", "gud")],
        "time": [t("シーズンは12月から4月。リフトは10時〜16時（暖かい時期は9時〜17時）に動く。", "gud")],
        "tips": [t("パラグライダーやスピードライディングは、経験のある案内人がつく。", "gud")],
        "route": [t("ヘリスキーや、カズベク山一帯のスキーツアーもある。", "gud")],
    }, link_see=["gudauri"], ph="do"),
    todo("military", "ジョージア軍用道路を走りたい！", "トビリシからカズベキへ、古い街道を北へ", {
        "what": [t("トビリシとロシアのウラジカフカスを結ぶ全長212kmの街道の、ジョージア側を走る。", "gmr")],
        "why": [t("ロシア軍が1769年に初めて通り、いまの形の道の工事は1799年に始まった。", "gmr"),
                t("ステパンツミンダから北のダリアル渓谷を抜けると、ロシアとの国境になる。", "gmr", "darg")],
        "how": [t("途中に、アナヌリの要塞・ジュヴァリ峠（標高2,379m）・ロシア・ジョージア友好記念碑がある。", "gmr")],
        "time": [t("トビリシから車で約2時間55分。", "gtk")],
        "tips": [t("車の運転が荒く、道に穴があいている。夜や、路面が凍る冬の移動は避ける。", "mofa")],
        "route": [t("私営のタクシーで、アナヌリの教会とロシア・ジョージア友好記念碑に寄る人もいる。", "wvk")],
    }, link_see=["jvari", "friendship", "travertine"], ph="do"),
    todo("glacier", "ゲルゲティ氷河まで足をのばしたい！", "教会のうしろの稜線を越えて、氷河の入口へ", {
        "what": [t("ゲルゲティ三位一体教会の裏の稜線を越えて、標高約3,000mのゲルゲティ氷河の入口まで歩く。", "wvk")],
        "why": [t("カズベク山の氷河は合わせて約135平方km。", "kazb")],
        "tips": [t("標高が高く、季節を問わず夜は冷える。防寒着を持つ。", "gtk")],
        "route": [t("頂上を目指すなら、案内人をつけて登る。", "wvk")],
    }, link_see=["gergeti", "kazbek"], ph="do"),
    todo("guesthouse", "民宿で家庭料理の晩ごはんを食べたい！", "山の町の宿に泊まって、食卓を囲む", {
        "what": [t("ステパンツミンダは民宿が多い。泊まって、夕食を宿で食べる。", "wvk")],
        "why": [t("民宿の家庭料理の夕食は、お得で、いちばん満足しやすいとされる。", "mh"),
                t("町のレストランは数が少なく、民宿の食事のほうが手軽で安いとされる。", "wvk")],
        "how": [t("年配の宿主が、着いたマルシュルートカを迎えに来ることがある。", "wvk")],
        "tips": [t("安い民宿は、川の向こう側に多い。", "wvk")],
    }, link_eat=["khinkali", "lobio", "pkhali"], ph="do"),
]

# ------------------------------------------------------------------ 食べたいもの
eat_items = [
    dish("khinkali", "ヒンカリ（肉汁の包み）", "ხინკალი", ["local"], False, None,
         t("ねじった生地に、肉や野菜と香辛料を包む。山の地方の古い形は、羊・牛・豚のひき肉と玉ねぎ・唐辛子・クミン。", "khink"), ["goodfood"],
         pork_note=t("具は羊・牛・豚のどれか。豚を使わないものもある。", "khink")),
    dish("pkhlovana", "プフロヴァナ（ほうれん草入りのハチャプリ）", "ფხლოვანა", ["local", "quick"], False, False,
         t("カズベキのあるヘヴィの地方の、チーズとほうれん草のハチャプリ。野菜の具は、ベジタリアンの人にも向く。", "gcuis", "gtk")),
    dish("imeruli", "イメルリ・ハチャプリ（丸いチーズのパン）", "იმერული ხაჭაპური", ["local", "quick"], False, False,
         t("丸いチーズのパンで、ハチャプリのなかでもいちばんよく見るものとされる。パン屋と食堂で食べられる。", "gcuis", "mh")),
    dish("adjaruli", "アジャルリ・ハチャプリ（舟形のチーズのパン）", "აჭარული ხაჭაპური", ["local"], False, False,
         t("生地を舟の形にして、熱いうちに卵黄とバターをのせる。", "gcuis", "mh")),
    dish("mtsvadi", "ムツヴァディ（串焼き）", "მწვადი", ["local"], False, None,
         t("味つけした肉を串にさして、火で焼く。多くのレストランにある。", "gcuis", "mh"),
         pork_note=t("何の肉かは、出どころに書かれていない。", "mh")),
    dish("chakapuli", "チャカプリ（春の羊の煮込み）", "ჩაქაფული", ["local"], False, False,
         t("羊か牛の肉を、タラゴンと酸っぱいすももで煮る。春に出る料理。", "gcuis", "mh")),
    dish("ojakhuri", "オジャフリ（肉とじゃがいもの炒め）", "ოჯახური", ["local"], False, None,
         t("揚げたじゃがいもと肉、玉ねぎを炒める家庭の料理。", "mh"),
         pork_note=t("肉は豚が多いと書かれている。", "mh")),
    dish("lobio", "ロビオ（豆の煮込み）", "ლობიო", ["local"], False, None,
         t("豆をつぶして香辛料で煮る。", "gcuis", "mh"), ["goodfood"],
         pork_note=t("肉を加えるかは、出どころに書かれていない。", "gcuis")),
    dish("lobiani", "ロビアニ（豆のパン）", "ლობიანი", ["local", "quick"], False, False,
         t("豆を詰めたパン。町の広場の近くのパン屋で、焼きたてを売る。", "mh")),
    dish("badrijani", "バドリジャニ・ニグヴジト（なすのくるみソース）", "ბადრიჯანი ნიგვზით", ["local"], False, False,
         t("揚げたなすに、くるみのソースを添える。", "gcuis", "mh")),
    dish("pkhali", "プハリ（野菜のペースト）", "ფხალი", ["local"], False, False,
         t("ほうれん草・ビーツ・キャベツを刻んで丸め、ざくろの実をのせる。ベジタリアンの人にも向く。", "gcuis"), ["goodfood", "maisi"]),
    dish("ajapsandali", "アジャプサンダリ（野菜の煮込み）", "აჯაფსანდალი", ["local"], False, False,
         t("なす・じゃがいも・トマト・玉ねぎと香草の煮込み。", "gcuis"), ["maisi"]),
    dish("kharcho", "ハルチョ（牛肉のスープ）", "ხარჩო", ["local"], False, False,
         t("牛肉と米を、すももとくるみで煮るスープ。", "gcuis"), ["goodfood"]),
    dish("kupati", "クパティ（ソーセージ）", "კუპატი", ["local"], False, True,
         t("ふつうは豚肉で作るソーセージ。", "gcuis")),
    dish("sulguni", "スルグニ（チーズ）", "სულგუნი", ["local"], False, False,
         t("牛か水牛の乳で作るチーズ。ハチャプリの具にもなる。", "gcuis", "mh")),
    dish("churchkhela", "チュルチヘラ（くるみのぶどう菓子）", "ჩურჩხელა", ["sweets"], False, False,
         t("ぶどうの汁と小麦粉とくるみで作る菓子。", "gcuis", "mh")),
    dish("tklapi", "トクラピ（果物の干した板）", "ტყლაპი", ["sweets"], False, False,
         t("ジョージアの土産の食べ物として、チュルチヘラと並んで挙がる。", "wvge", "mh")),
    dish("pelamushi", "ペラムシ（甘いデザート）", "ფელამუში", ["sweets"], False, False,
         t("レストランのマイシの写真の説明に、メニューの1品として出てくる。", "hpm"), ["maisi"]),
    dish("wine", "ジョージアのワイン", "ღვინო", ["drinks"], True, False,
         t("ジョージアは「ワインのゆりかご」と呼ばれる。赤はサペラヴィ・ムクザニ、白はツィナンダリ・ルカツィテリが知られる。クヴェヴリ（甕）の造りはユネスコの無形文化遺産。", "wvge", "gcuis")),
    dish("chacha", "チャチャ（ぶどうの蒸留酒）", "ჩაჩა", ["drinks"], True, False,
         t("ぶどうの搾りかすで造る蒸留酒。店で売るものはアルコール40%ほどで、自家製は強い。", "wvge", "mh")),
    dish("borjomi", "ボルジョミ（ミネラルウォーター）", "ბორჯომი", ["drinks"], False, False,
         t("ジョージアでよく知られるミネラルウォーター。フッ素が多く、味に慣れが要る。", "wvge", "mh")),
    dish("kazbegibeer", "カズベギ（ビール）", "ყაზბეგი", ["drinks"], True, False,
         t("独立後に造りが復活したビールで、ジョージアで最初の、いちばん人気の銘柄。", "wvge")),
    dish("tarkhuna", "タルフナ（タラゴンのレモネード）", "ტარხუნა", ["drinks"], False, False,
         t("ラギゼの清涼飲料のなかで、いちばん人気の味の1つ。タラゴン（エストラゴン）の味。", "wvge")),
]

buy_items = [
    {"key": "churchkhela", "name": "チュルチヘラ", "local": loc("ჩურჩხელა", "Churchkhela", "gcuis"),
     "what": t("ぶどうの汁・小麦粉・くるみで作る菓子。食べ物の土産に向くとされる。", "gcuis", "wvge"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "tklapi", "name": "トクラピ", "local": loc("ტყლაპი", "Tklapi", "gcuis"),
     "what": t("チュルチヘラと並んで、食べ物の土産に向くとされる。", "wvge"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "wine", "name": "ジョージアのワイン", "local": loc("ღვინო", "Ghvino", "gcuis"),
     "what": t("赤のサペラヴィやムクザニ、白のツィナンダリやルカツィテリが知られる。家で瓶に詰めたワインは、国から持ち出せない。", "wvge"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "chacha", "name": "チャチャ", "local": loc("ჩაჩა", "Chacha", "gcuis"),
     "what": t("ぶどうの搾りかすで造る蒸留酒。市場や道ばたの店には自家製も並ぶ。買ったらすぐ味を見るとよい。酸っぱくなっていることがある。", "wvge"),
     "alcohol": True, "stores": [STORES["ministore"]], "went": False},
    {"key": "cognac", "name": "ジョージアのコニャック（ブランデー）", "local": loc("კონიაკი", "Koniak", "wvge"),
     "what": t("土産の定番の1つ。「サラジシヴィリ」の「ティビリシ」がすすめられている。", "wvge"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "beer", "name": "カズベギ（ビール）", "local": loc("ყაზბეგი", "Kazbegi", "wvge"),
     "what": t("ジョージアで最初の、いちばん人気のビールの銘柄。", "wvge"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "borjomi", "name": "ボルジョミ（ミネラルウォーター）", "local": loc("ბორჯომი", "Borjomi", "wvge"),
     "what": t("ボルジョミ・リカニ・ナベグラヴィがよく知られたミネラルウォーター。", "wvge"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "tkemali", "name": "トケマリ（すもものソース）", "local": loc("ტყემალი", "Tkemali", "gcuis"),
     "what": t("すももの一種で作る酸っぱいソース。肉料理に添える。", "gcuis"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "adjika", "name": "アジカ（唐辛子のペースト）", "local": loc("აჯიკა", "Adjika", "gcuis"),
     "what": t("辛い唐辛子で作るペースト。", "gcuis"),
     "alcohol": False, "stores": [], "went": False},
]

# ------------------------------------------------------------------ どんな街・地区
P = {
    "town": [[42.668, 44.626], [42.668, 44.648], [42.656, 44.651], [42.652, 44.641], [42.655, 44.628]],
    "gergeti": [[42.668, 44.611], [42.668, 44.624], [42.657, 44.624], [42.657, 44.611]],
    "dariali": [[42.745, 44.605], [42.745, 44.645], [42.695, 44.645], [42.695, 44.605]],
}

areas = [
    {"key": "town", "name": "ステパンツミンダ", "local": loc("სტეფანწმინდა", "Stepantsminda", "o_town"),
     "tone": t("広場のまわりに、郷土史の博物館と食堂、民宿が集まる山の町。カズベク山とゲルゲティ三位一体教会はここから見える。", "step", "gtk"),
     "center": at("town"),
     "range": {"polygon": P["town"], "how": "町の広場のまわりに、博物館・広場・食堂を囲んだおおよその範囲",
               "src": osm("square") + osm("museum") + osm("goodfood") + osm("maisi")},
     "landmarks": [lm("square", "アレクサンドル・カズベギ広場", "Alexander Kazbegi Square"),
                   lm("museum", "ステパンツミンダ郷土史博物館", "Stepantsminda Historical Museum")],
     "went": False,
     "name_src": [{"name": SRC["veltra"][0], "url": SRC["veltra"][1], "seen": SEEN, "words": "ステッパンツミンダ（カズベギ）"},
                  {"name": SRC["tripc"][0], "url": SRC["tripc"][1], "seen": SEEN, "words": "ステパンツミンダの観光スポット"}]},
    {"key": "gergeti", "name": "ゲルゲティ三位一体教会周辺", "local": loc("გერგეთის სამების ეკლესია", "Gergetis Samebis eklesia", "o_gergeti"),
     "tone": t("町の上の丘に、標高2,170mのゲルゲティ三位一体教会が建つ。うしろにカズベク山がそびえる。", "gerg", "gtc"),
     "center": at("gergeti"),
     "range": {"polygon": P["gergeti"], "how": "ゲルゲティ三位一体教会のまわりの丘を囲んだおおよその範囲",
               "src": osm("gergeti")},
     "landmarks": [lm("gergeti", "ゲルゲティ三位一体教会", "Gergeti Trinity Church")],
     "went": False,
     "name_src": [{"name": SRC["tripc"][0], "url": SRC["tripc"][1], "seen": SEEN, "words": "ゲルゲティ・ツミンダ・サメバ教会"},
                  {"name": SRC["veltra"][0], "url": SRC["veltra"][1], "seen": SEEN, "words": "ツミンダサメバ教会（ゲルゲティ三位一体教会）"}]},
    {"key": "dariali", "name": "ダリアリ渓谷周辺", "local": loc("დარიალის ხეობა", "Darialis kheoba", "o_dariali_gorge"),
     "tone": t("町の北、ロシアとの国境へ向かう軍用道路ぞいの渓谷。グヴェレティの滝がある。", "gtk", "darg"),
     "center": at("dariali_gorge"),
     "range": {"polygon": P["dariali"], "how": "ダリアリ渓谷とグヴェレティの滝を囲んだおおよその範囲",
               "src": osm("dariali_gorge") + osm("gveleti")},
     "landmarks": [lm("gveleti", "グヴェレティの滝", "Gveleti Waterfall"),
                   lm("dariali_gorge", "ダリアリ渓谷", "Dariali Gorge")],
     "went": False,
     "name_src": [{"name": SRC["euras"][0], "url": SRC["euras"][1], "seen": SEEN, "words": "ダリアリ渓谷（ジョージア軍用道路沿い）"}]},
]

about = {
    "cards": [
        {"key": "name", "title": "名前が2つあるのは？",
         "text": "町の名は、修道士ステパンにちなむステパンツミンダ。1925年にカズベギ（カズベキ）と改められ、2006年に戻った。",
         "src": s("step")},
        {"key": "kazbek", "title": "カズベク山って？",
         "text": "標高5,054mの休火山。神々から火を盗んだアミラニが鎖でつながれた山と、民話は語る。",
         "src": s("kazb")},
        {"key": "church", "title": "山の上に教会があるのは？",
         "text": "ゲルゲティ三位一体教会は、侵略のときに宝物庫になった。中世には聖ニノの十字架が隠された。",
         "src": s("gtk", "gtc")},
    ],
    "why_src": [
        {"name": SRC["veltra"][0], "url": SRC["veltra"][1], "seen": SEEN, "words": "標高2170m！ツミンダサメバ教会を目指し、頼れるガイドとハイキング"},
        {"name": SRC["tripc"][0], "url": SRC["tripc"][1], "seen": SEEN, "words": "カズベック山ステパンツミンダ教会探訪"},
        {"name": SRC["veltra"][0], "url": SRC["veltra"][1], "seen": SEEN, "words": "ステッパンツミンダ（カズベギ）"},
    ],
    "areas": areas,
}

catch = [
    {"text": "コーカサスの峰に抱かれた 山の町 カズベキ", "type": "型2（決まった動詞＋呼び名。手本「アルプスに抱かれた 中世の街 ザルツブルク」）。型3は、日本語の頁にカズベキの愛称が見つからなかったので当てていない",
     "src": s("veltra", "tripc")},
    {"text": "雪の峰のふもと、カズベキへ", "type": "型5（呼びかけ。手本「光の国、スウェーデンへ」）", "src": s("kazb", "veltra")},
    {"text": "コーカサスの山の町カズベキ", "type": "型1（呼び名。手本「世界一美しい町チェスキー・クルムロフ」）", "src": s("veltra")},
]

# ------------------------------------------------------------------ 基本情報
basics = {
    "summary": [
        {"key": "season", "title": "旬の季節", "text": "山が緑になるのは5月。平年の最高気温は6月17.5℃・7月と8月20.2℃・9月16.4℃。冬は氷点下で、雪は4月まで残ることがある。", "src": s("step", "wvk")},
        {"key": "safety", "title": "治安", "text": "外務省は、ロシアとの国境周辺地域に「レベル2（不要不急の渡航中止）」を出している。野犬と、荒い運転にも注意。", "src": s("mofah", "mofa")},
        {"key": "budget", "title": "予算", "text": "ステパンツミンダからトビリシへのマルシュルートカは15ラリ（約930円）で、大きな荷物は別に5ラリ（約310円）。", "src": s("wvk", "nbg")},
        {"key": "transit", "title": "移動", "text": "町は歩ける。トビリシとの行き来は、広場から出るマルシュルートカ。朝は1時間おき、最終は18時（2025年4月）。", "src": s("wvk")},
    ],
    "guide": [
        {"key": "airport", "title": "トビリシから行く", "points": [
            t("トビリシから車で約2時間55分、クタイシから約5時間30分、バトゥミから約7時間40分。", "gtk"),
            t("トビリシのディドゥベ駅から、マルシュルートカ（乗合バン）がほぼ1時間おきに出る。ほとんどは16時前。約2時間45分で、途中で10〜15分休む。", "wvk"),
            t("ステパンツミンダからトビリシへは、広場から出る。朝は7時から12時まで1時間おき、午後は13時30分・15時30分・18時（最終）。15ラリ（約930円）で、大きな荷物は別に5ラリ（約310円）。1年じゅうは走らないと注意書きがある（2025年4月）。", "wvk", "nbg")]},
        {"key": "transit", "title": "町の中の足", "points": [
            t("町は歩けるが、傾いた斜面で、舗装されていない所もある。宿が上のほうなら、重い荷物はタクシーで。", "wvk"),
            t("配車アプリの Bolt が町で使える。", "wvk"),
            t("ジョージアのタクシーの多くはメーターが無い。乗る前に値段を決める。多くの場合、降りるときに数倍の料金を言われるトラブルが起きている。", "mofa"),
            t("マルシュルートカは整備の悪い車や荒い運転の人もいる。夜と、路面が凍る冬の移動は避ける。", "mofa")]},
        {"key": "pay", "title": "払いかたとチップ", "points": [
            t("通貨はラリ（GEL）。1ラリは約62円（2026年12月10日のジョージア国立銀行のレート）。", "nbg"),
            t("紙幣は1・2・5・10・20・50・100ラリで、200ラリはあまり使われない。大きな札は使いにくいので、小さな札を持つ。", "wvge"),
            t("大きな町のレストランは、10%のサービス料を付けることが多い。品書きに書いていないこともあるので、聞いて確かめる。伝統的な店では、チップはほぼ要らない。", "wvge"),
            t("30,000ラリ相当額以上の現金は、出入国のときに申告する。", "mofa")]},
        {"key": "sim", "title": "ネットと SIM", "points": [
            t("トビリシの空港に、携帯の会社の窓口がある。", "wvge"),
            t("マグティが電波のつながりがいちばんよいと言われる。出発前に、アプリで eSIM を設定することもできる。", "wvge"),
            t("宿・運転手・レストランとの連絡は、WhatsApp が多い。", "wvge"),
            t("ステパンツミンダの Wi-Fi は、おおむねよくつながる。", "wvk")]},
        {"key": "safety", "title": "治安と山のコツ", "points": [
            t("ロシアとの国境周辺地域は、外務省が「レベル2（不要不急の渡航中止）」を出している（2025年2月10日）。出かける前に、最新の情報を見る。", "mofah"),
            t("野犬が多い。毎年、日本人の旅行者がかまれている。近づかず、触らない。", "mofa"),
            t("運転は荒く、信号を守らない車も多い。歩くときも、車に気をつける。", "mofa"),
            t("標高が高く、季節を問わず夜は冷える。防寒着を持つ。", "gtk")]},
        {"key": "phrases", "title": "ジョージア語のひとこと", "phrases": [
            {"local": "გამარჯობა", "roman": "gamarjoba", "kana": "ガマルジョバ", "ja": "こんにちは"},
            {"local": "დილა მშვიდობისა", "roman": "dila mshvidobisa", "kana": "ディラ・ムシュヴィドビサ", "ja": "おはようございます"},
            {"local": "საღამო მშვიდობისა", "roman": "saghamo mshvidobisa", "kana": "サガモ・ムシュヴィドビサ", "ja": "こんばんは"},
            {"local": "გმადლობთ", "roman": "gmadlobt", "kana": "グマドロブト", "ja": "ありがとう"},
            {"local": "დიახ", "roman": "diakh", "kana": "ディアフ", "ja": "はい"},
            {"local": "არა", "roman": "ara", "kana": "アラ", "ja": "いいえ"},
            {"local": "უკაცრავად", "roman": "ukatsravad", "kana": "ウカツラヴァド", "ja": "すみません（呼びかけ）"},
            {"local": "თუ შეიძლება", "roman": "tu sheidzleba", "kana": "トゥ・シェイズレバ", "ja": "お願いします"},
            {"local": "რა ღირს?", "roman": "ra ghirs", "kana": "ラ・ギルス？", "ja": "これはいくらですか？"},
            {"local": "ნახვამდის", "roman": "nakhvamdis", "kana": "ナフヴァムディス", "ja": "さようなら"}],
         "phrases_src": s("wvph")},
    ],
    "budget": {"days": [], "extras": [
        {"label": "トビリシへのマルシュルートカ（ステパンツミンダの広場から）", "local": "15", "yen": "930", "src": s("wvk", "nbg")},
        {"label": "大きな荷物1つ（マルシュルートカ）", "local": "5", "yen": "310", "src": s("wvk", "nbg")}]},
    "packing": [
        {"key": "passport", "text": "パスポート。日本の人は、査証なしで1年まで滞在できる。", "src": s("mofa")},
        {"key": "coat", "text": "防寒着。標高が高く、季節を問わず夜は冷える。", "src": s("gtk")},
        {"key": "boots", "text": "歩きやすい靴。町は傾いた斜面で、舗装されていない道もある。教会へは400m以上を上る。", "src": s("wvk")},
        {"key": "bottle", "text": "水のボトル。水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。", "src": s("mofa")},
        {"key": "insurance", "text": "海外旅行の保険。医療機器は十分でなく、英語が通じる病院はほとんどない。", "src": s("mofa")}],
    "climate": {"where": "ステパンツミンダ（Climate-Data.org の値）", "src": s("step"), "months": [
        {"month": f"{i + 1}月", "high": h, "low": lo, "rain_mm": mm} for i, (h, lo, mm) in enumerate([
            (-1.9, -11.1, 34), (-1.5, -10.7, 38), (2.7, -6.6, 66), (8.8, -2.7, 103), (14.2, 2.5, 145), (17.5, 5.2, 132),
            (20.2, 7.7, 126), (20.2, 7.7, 149), (16.4, 3.5, 82), (11.4, 0.0, 69), (4.4, -4.3, 62), (0.0, -8.5, 37)])]},
    "emergency": {
        "numbers": [{"no": "112", "what": "警察・救急・消防", "src": s("mofa")}],
        "embassy": {"name": "在ジョージア日本国大使館", "exists": True, "address": "64b Ilia Chavchavadze Avenue, Tbilisi 0162（9階）",
                    "tel": "（国番号995）32-275-2111", "url": "https://www.ge.emb-japan.go.jp/itprtop_ja/index.html",
                    "text": "大使館はトビリシにある。ステパンツミンダに窓口は無い。",
                    "src": s("mofa"), "maps": maps_link.search("Embassy of Japan in Georgia", "Tbilisi")},
        "water": t("水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。", "mofa")},
    "holidays": t("ステパンツミンダには、アテンゲノバ・カズベゴバ・ゲルゲトバの祭りがある。旅行者も多く、バーやカフェもにぎわう。ゲルゲトバは7月16日で、トビリシのシオニ教会から聖母のイコンを運ぶ。", "gtk", "gtc"),
    "time": {"text": "ジョージアは UTC+4 で、日本より5時間遅い。", "src": s("gud")},
}

unknown = [
    {"what": "トビリシ（ディドゥベ駅）からステパンツミンダへのマルシュルートカの運賃", "why": "Wikivoyage の10ラリに日付が無い。帰り（ステパンツミンダ→トビリシ）の15ラリだけが2025年4月の更新"},
    {"what": "ゲルゲティ三位一体教会への広場からのタクシー（往復）の値段", "why": "Wikivoyage の値段に日付が無く、ほかの頁と合わない"},
    {"what": "ステパンツミンダ郷土史博物館（アレクサンドル・カズベギの家）がいま開いているか", "why": "Wikivoyage は「2026年7月に閉まっている」と書く。ジョージア国家観光局は展示を紹介するだけで、開館の情報が無い。そのため見たいものには入れていない"},
    {"what": "カズベキの町が、外務省の危険情報「ロシアとの国境周辺地域（レベル2）」に入るか", "why": "危険情報は地域の名前を挙げていない。町と、ダリアリ渓谷・トルソ渓谷がどこまで含まれるかは、出どころに書かれていない"},
    {"what": "ゲルゲティ教会へ町から歩く時間", "why": "出どころが食い違う。Wikivoyage は片道1〜2時間、ジョージア国家観光局は30〜40分、VELTRA は往復約3時間半と書く。面は Wikivoyage の字にした"},
    {"what": "グダウリのリフトの1日券の値段", "why": "Wikivoyage の値段は2022年の書き込み"},
    {"what": "ジュタの宿・スノ谷への車の値段", "why": "Wikivoyage の値段は2023年7月の書き込み"},
    {"what": "マイシ（レストラン）の品書きと営業時間", "why": "HappyCow の欄は2022年8月の更新。2026年10月の口コミはある。品書きは日によって変わる"},
    {"what": "カズベギ・グッド・フードがいま開いているか", "why": "Wheree は2026年の品書きを載せるが、Wanderlog は一時休業と書く。品書きの品は写真だけで、値段が読めなかった"},
    {"what": "ハルチョ・クパティを出す店の品書き", "why": "Restaurant Guru の欄と、検索で見た品書きの PDF の名前だけ。PDF はこの箱から開けなかった（403）"},
    {"what": "チュルチヘラ・トクラピ・ワイン・チャチャ・コニャックを、町で買える店の名前", "why": "Wikivoyage は「広場のそばに小さな店がいくつか」とだけ書く。店の名前と、いまも置いていることを書いた出どころが見つからない"},
    {"what": "ダリアリ修道院・パンシェティのミネラルプール・コビ村", "why": "OpenStreetMap の点が見つからず、座標が確かめられなかったので、見たいものに入れていない"},
    {"what": "ジュタ・スノ谷・トルソ渓谷の入口までの道の状態と、いつから通れるか", "why": "出どころは「道は長くて怖い」と書くだけで、季節ごとの通行は書かれていない"},
    {"what": "マーケット・ミニ・ショップにチャチャが置いてあるか", "why": "Wikivoyage は街角の小さな店で自家製のチャチャが売られると国全体について書くだけ。この店の品ぞろえを書いた出どころが見つからない。OpenStreetMap の「コンビニ」の点だけ確かめた"},
    {"what": "スノ城", "why": "借りられる写真が Commons に見つからず、見たいものに入れていない。ジュタの谷のやりたいことの中の道すじにだけ載せた"},
    {"what": "アナヌリの要塞", "why": "座標を確かめられず（OpenStreetMap で引けたのは村の点だけ）、見たいものに入れていない。道の途中の寄り道としてだけ載せた"},
]

# ------------------------------------------------------------------ 行った（配信の facts。行った担当が足す）
# カズベキに居たのは 2025-08-07〜08-12 と 2026-08-02〜08-16。facts は `streams/YYYY/MM/<stem>.facts.json`（`python/guide_facts.py`）。
# **ガイドの品にだけ肉付けする**（facts から品を作らない）。骨組みの字（出どころつき）には混ぜず、行った箱に入る字だけを持つ。
# 企画「カズベキ遠征」（教会・滝・湖・料理）の話は伝説の面が持つので、ここでは重ならない2つ（バス停の待ちと、谷までの道）だけ。
# 結んだ理由:
#   - バス（2026-08-16）→ 「トビリシから行く」の札: 町から出る乗り合いのバスの話。行き先は配信の行に無いので、窓の字にも書かない
#   - 谷（2025-08-10）→ 「治安と山のコツ」の札: 歩道の無い車道・大型トラック・転落事故の跡・トンネルの爆破。谷の名前は配信で言っていないので、品（見たいもの）には結ばない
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


def own(key: str, text: str, ids: list) -> None:
    """基本情報の札に、行った人の話を1つ足す（出どころの無い、facts だけを持つ字。行った箱に入る）"""
    g = next(g for g in basics["guide"] if g["key"] == key)
    g["points"].append({"text": text, "facts": [fx(i) for i in ids]})


BUS = "X9_x5stfZ7s"  # 2026-08-16 カズベキのバス停で待った回
VALLEY = "d8DnZ_S586s"  # 2025-08-10 パン屋から谷まで歩いた回
WENT_BUS = ("雨の日のバス停には時刻表が無くて、1時間に1回出発とだけ言われました。1本目は満席で乗れず、待ったすえ、誰かが席を譲ってくれて乗れました。",
            [f"{BUS}@150#move", f"{BUS}@690#move", f"{BUS}@5370#move"])
WENT_VALLEY = ("谷まで歩いた日は、歩道の無い車道を大型トラックがたくさん走っていて、急斜面の下には転落事故の跡もありました。"
               "谷に着くと、トンネルを爆破するというので、警備員の車で離れました。",
               [f"{VALLEY}@1620#caution", f"{VALLEY}@1770#fact", f"{VALLEY}@2370#caution"])
own("airport", *WENT_BUS)
own("safety", *WENT_VALLEY)

book = {
    "_meta": {
        "何か": "カズベキ（ステパンツミンダ）を「ガイドブック型の街の面」（/travel/georgia/kazbegi）にするための材料。小さな町（人口1,326人）で、見たいもの・店は出どころで確かめられた全部。焼くのは python/guidebook_bake.py",
        "見張り": "python3 python/guide_book_check.py georgia/kazbegi（出どころの無い事実・座標の無い店・枠の外の座標）。マイマップの CSV も同じ道具が書く（--mymaps）",
        "出どころ": "事実を持つ欄には src（https と見た日）。座標は OpenStreetMap（Nominatim）。値段と「いまも」は2024年以降の出どころ（Wikivoyage の2023年以前の書き込みの値段は unknown へ）。確かめきれないものは unknown へ",
        "行った": "カズベキは2025年8月と2026年8月に滞在した街。行った箱は「行った」の段（配信の facts の行だけを持つ。骨組みの字には混ぜない）。企画「カズベキ遠征」の物語はここに書かない（伝説の面が持つ）",
        "店": "店に結ぶ品は、Wheree（2026年）・Restaurant Guru の品書きと、HappyCow の欄に載っている品だけ。Wikivoyage の店の欄（Cozy Corner・Lunch at Maia・Shorena's）は2023年7月の書き込みなので使っていない",
        "円": "円は 100円＝1.6047ラリ・1ユーロ＝2.8128ラリ（2026年12月10日のジョージア国立銀行のレート。1ラリ＝約62.3円）で直し、10円で丸めた",
        "地図": "多角形（range.polygon）は、その地区に入っている目印の座標を囲んで外へ広げた、おおよその範囲。区の境ではない。ジュタ・トルソ渓谷・グダウリの3つは見どころマップの外（矢印）",
        "rank": "見たいものの rank は、初めての人に向けた見どころの大きさ（1 が定番）",
        "選んだ問い": "どんな街の問いは、日本語の頁がカズベキを語る3つ。VELTRA の「標高2170m！ツミンダサメバ教会」「ステッパンツミンダ（カズベギ）」と、Trip.com の「カズベック山ステパンツミンダ教会探訪」（about.why_src）",
        "キャッチの手本": "型3の愛称は日本語の頁に見つからなかったので、型2（手本「アルプスに抱かれた 中世の街 ザルツブルク」）を先頭にした。『コーカサス山脈の絶景』は VELTRA の字",
        "小さな町": "人口は cities.json の kazbegi の pop（Wikipedia の2014年の国勢調査 1,326人。2026-12-11 に見た）。見たいもの・店の下限は求めない（docs/adr/0046-small-town-bounds.md）",
    },
    "city": {"key": "georgia/kazbegi", "name": "カズベキ", "town": "kazbegi", "local": {"text": "სტეფანწმინდა", "lang": "ka", "roman": "Stepantsminda", "src": s("o_town")}},
    "rate": {"text": "1ラリは約62円。ジョージアのラリ（GEL）は変動相場で、円は100円＝1.6047ラリ・1ユーロ＝2.8128ラリ（2026年12月10日のジョージア国立銀行のレート）で直した。",
             "src": s("nbg"), "unit": "ラリ", "eur_local": 2.8128, "eur_jpy": 175.28, "date": "2026-12-10"},
    "cover": {"catch": catch, "photo": photo("gergeti", "緑の稜線の上に立つゲルゲティ三位一体教会")},
    "about": about,
    "todo": todos,
    "see": see,
    "eat": {"kinds": [{"key": "local", "name": "ジョージアの料理"}, {"key": "quick", "name": "安く手早く"},
                      {"key": "sweets", "name": "甘いもの"}, {"key": "drinks", "name": "飲み物"}], "items": eat_items},
    "buy": {"items": buy_items},
    "basics": basics,
    "unknown": unknown,
    "shorts": {"src": [{"name": "site/content/shorts.ts の章（チャンネルのショートのタブから焼いたもの）",
                        "url": "https://www.youtube.com/channel/UCCwutAH6ieHNvdyJAfSld7w/shorts", "seen": SEEN}], "items": []},
}

compose = {
    "_meta": {
        "何か": "カズベキのガイドブックの面（/travel/georgia/kazbegi）の組み立て。材料（guidebook.json）にあるのは事実で、ここにあるのは選びかたと並べかただけ。焼くのは python/guidebook_bake.py",
        "行った": "行った箱は記事への要約だけ（バスの待ちと、谷までの道。カードと一言は付けていない）。企画「カズベキ遠征」の物語は伝説の面が持つので、ここに書かない",
        "どんな街": "問いは日本語の頁がカズベキを語る3つ（材料の about.why_src）。前の街の問いを写していない",
        "題": "「カズベキ観光ガイド」が頭（docs/island-misses.md #332・#333）。ステパンツミンダは日本語の頁でも「ステパンツミンダ（カズベキ）」と併記される",
    },
    "title": "カズベキ観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜ジョージア",
    "description": {"text": "ジョージアの山の町カズベキ（ステパンツミンダ）の観光ガイド。見どころマップと、やりたいこと{todo}つ（ゲルゲティ三位一体教会まで歩く、ジュタの谷、グダウリ、ジョージア軍用道路）、ヒンカリとハチャプリ。",
                    "facts": []},
    "persona": [
        "コーカサスを周る20〜30代の個人旅行者。トビリシから日帰りか1泊で、カズベキに何日いて何をするか決めかねている（いちばん大事な読み手）",
        "ゲルゲティ三位一体教会とカズベク山の景色を見たい人",
        "トビリシからマルシュルートカで行く行きかたを探している人",
    ],
    "terms": ["カズベキ 観光", "カズベキ 見どころ", "カズベキ 地図", "ステパンツミンダ 観光", "カズベキ トビリシ 日帰り"],
    "published": "2026-12-11",
    "cover": {"catch": 0},
    "cards": {},
    "say": {},
    "items": {
        "guide/airport": {"story": {"text": WENT_BUS[0], "facts": WENT_BUS[1]}, "article": "bus"},
        "guide/safety": {"story": {"text": WENT_VALLEY[0], "facts": WENT_VALLEY[1]}, "article": "valley"},
    },
    "about": {"name": {"q": "なぜ名前が違う？", "icon": "signpost"}, "kazbek": {"q": "カズベク山って？", "icon": "mountain"},
              "church": {"q": "なぜ山の上に教会？", "icon": "church"}},
    "areas": {"town": {"color": "#ffd98a", "plan": [2, 1, 2]}, "gergeti": {"color": "#d9ccf5", "plan": [1, 2, 2]},
              "dariali": {"color": "#bfe3d0", "plan": [2, 2, 1]}},
    "summary": {
        "season": {"icon": "sun", "value": "6〜9月", "lead": "平年の最高気温が16.4〜20.2℃", "to": "#guide-season"},
        "safety": {"icon": "border", "value": "国境が近い", "lead": "外務省はレベル2を出している", "to": "#guide-safety"},
        "budget": {"icon": "wallet", "label": "乗り物の目安", "value": "トビリシへ15ラリ", "lead": "広場からマルシュルートカで", "to": "#budget"},
        "transit": {"icon": "bus", "value": "マルシュルートカ", "lead": "朝は1時間おき、最終は18時", "to": "#guide-transit"},
    },
    "guides": {
        "airport": {"icon": "bus", "lead": "トビリシのディドゥベ駅からマルシュルートカで"},
        "transit": {"icon": "taxi", "lead": "町は歩ける。タクシーは乗る前に値段を決める"},
        "pay": {"icon": "currency", "lead": "通貨はラリ。小さな札を持つ"},
        "sim": {"icon": "sim", "lead": "電波はマグティ、連絡は WhatsApp"},
        "safety": {"icon": "key", "lead": "国境の近さと、野犬と、荒い運転に気をつける"},
        "phrases": {"icon": "phrase"},
    },
    "season": {"lead": "歩きやすいのは6〜9月"},
    "pack": {"passport": "passport", "coat": "jacket", "boots": "shoes", "bottle": "bottle", "insurance": "firstaid"},
}
