"""トビリシの材料（guidebook.json）と組み立て（compose.json）の台本。

    python3 python/guide_book_build.py build georgia/tbilisi           # 書く
    python3 python/guide_book_build.py build georgia/tbilisi --check   # 台本と JSON が同じか

道具（`s` `t` `loc` `osm` `at` `maps` `photo` `store` `lm` `todo` `dish`）は `python/guide_book_build.py` が入れる。
座標は同じ置き場の `geo.json`、借りた写真の欄は `photos.json`（どちらも同じ道具の `geo` `photo` で足す）。
**JSON を手で直さない。** ここを直して build する。

トビリシは人口130万人超の首都（Wikipedia）。数の下限は首都の表のまま（やりたいこと8・見たいもの22・食べたいもの23・買いたいもの9・店9）。
日帰りの遠出（ムツヘタ・シグナギ・ジョージアの年代記）は `cities.json` の tbilisi の `trips` と枠で持つ。
トビリシは「行った」街（2025-07〜2026-09に滞在）。骨組み（外の出どころの事実）のほかに、行った箱を配信の facts
（streams/2025-07〜2026-09）から肉付けしている（下の「行った」。`.claude/skills/city-guide/briefs/articles.md`）。
facts から品は作らず、骨組みの品のうち配信で行った所・食べたものにだけ結んだ。厚い所は記事。
店に結ぶ品は、wander-lush「The 50 Best Georgian Restaurants in Tbilisi」（2026年12月2日更新）が店ごとに挙げた品だけ。
"""

import json
import sys

sys.path.insert(0, str(ROOT / "python"))
import maps_link  # noqa: E402（地図の検索リンクを組むのは maps_link 1か所）

SEEN = "2026-12-11"
TOWN = "tbilisi"
MAPS_AREA = "Tbilisi"
# 日帰りの町の、地図の検索語に足す名前（鍵は cities.json の trips）
TRIP_AREAS = {"mtskheta": "Mtskheta", "sighnaghi": "Sighnaghi", "chronicle": "Tbilisi"}
DISH_LOCAL_SRC = "gcuis"

SRC = {
    "wvt": ("Wikivoyage「Tbilisi」", "https://en.wikivoyage.org/wiki/Tbilisi"),
    "wvge": ("Wikivoyage「Georgia」", "https://en.wikivoyage.org/wiki/Georgia_(country)"),
    "wvph": ("Wikivoyage「Georgian phrasebook」", "https://en.wikivoyage.org/wiki/Georgian_phrasebook"),
    "tbl": ("Wikipedia「Tbilisi」", "https://en.wikipedia.org/wiki/Tbilisi"),
    "nar": ("Wikipedia「Narikala」", "https://en.wikipedia.org/wiki/Narikala"),
    "aba": ("Wikipedia「Abanotubani」", "https://en.wikipedia.org/wiki/Abanotubani"),
    "pbr": ("Wikipedia「Bridge of Peace (Tbilisi)」", "https://en.wikipedia.org/wiki/Peace_Bridge_(Tbilisi)"),
    "sio": ("Wikipedia「Sioni Cathedral」", "https://en.wikipedia.org/wiki/Sioni_Cathedral"),
    "anc": ("Wikipedia「Anchiskhati Basilica」", "https://en.wikipedia.org/wiki/Anchiskhati_Basilica"),
    "met": ("Wikipedia「Metekhi Church」", "https://en.wikipedia.org/wiki/Metekhi_Church"),
    "rez": ("Wikipedia「Rezo Gabriadze」", "https://en.wikipedia.org/wiki/Rezo_Gabriadze"),
    "kde": ("Wikipedia「Mother of Georgia」", "https://en.wikipedia.org/wiki/Mother_of_Georgia"),
    "bot": ("Wikipedia「Tbilisi Botanical Garden」", "https://en.wikipedia.org/wiki/Tbilisi_Botanical_Garden"),
    "sam": ("Wikipedia「Holy Trinity Cathedral of Tbilisi」", "https://en.wikipedia.org/wiki/Holy_Trinity_Cathedral_of_Tbilisi"),
    "rus": ("Wikipedia「Rustaveli Avenue」", "https://en.wikipedia.org/wiki/Rustaveli_Avenue"),
    "fre": ("Wikipedia「Freedom Square, Tbilisi」", "https://en.wikipedia.org/wiki/Freedom_Square,_Tbilisi"),
    "opr": ("Wikipedia「Tbilisi Opera and Ballet Theatre」", "https://en.wikipedia.org/wiki/Tbilisi_Opera_and_Ballet_Theatre"),
    "gnm": ("Wikipedia「Georgian National Museum」", "https://en.wikipedia.org/wiki/Georgian_National_Museum"),
    "mtp": ("Wikipedia「Mtatsminda Park」", "https://en.wikipedia.org/wiki/Mtatsminda_Park"),
    "pan": ("Wikipedia「Mtatsminda Pantheon」", "https://en.wikipedia.org/wiki/Mtatsminda_Pantheon"),
    "tvt": ("Wikipedia「Tbilisi TV Broadcasting Tower」", "https://en.wikipedia.org/wiki/Tbilisi_TV_Broadcasting_Tower"),
    "vak": ("Wikipedia「Vake Park」", "https://en.wikipedia.org/wiki/Vake_Park"),
    "chr": ("Wikipedia「Chronicle of Georgia」", "https://en.wikipedia.org/wiki/Chronicle_of_Georgia"),
    "mtk": ("Wikipedia「Mtskheta」", "https://en.wikipedia.org/wiki/Mtskheta"),
    "jva": ("Wikipedia「Jvari Monastery」", "https://en.wikipedia.org/wiki/Jvari_Monastery"),
    "sve": ("Wikipedia「Svetitskhoveli Cathedral」", "https://en.wikipedia.org/wiki/Svetitskhoveli_Cathedral"),
    "sig": ("Wikipedia「Sighnaghi」", "https://en.wikipedia.org/wiki/Sighnaghi"),
    "gcuis": ("Wikipedia「Georgian cuisine」", "https://en.wikipedia.org/wiki/Georgian_cuisine"),
    "khink": ("Wikipedia「Khinkali」", "https://en.wikipedia.org/wiki/Khinkali"),
    "khacha": ("Wikipedia「Khachapuri」", "https://en.wikipedia.org/wiki/Khachapuri"),
    "mtsv": ("Wikipedia「Shashlik」", "https://en.wikipedia.org/wiki/Shashlik"),
    "kubd": ("Wikipedia「Kubdari」", "https://en.wikipedia.org/wiki/Kubdari"),
    "satsi": ("Wikipedia「Satsivi」", "https://en.wikipedia.org/wiki/Satsivi"),
    "shkm": ("Wikipedia「Shkmeruli」", "https://en.wikipedia.org/wiki/Shkmeruli"),
    "lobio": ("Wikipedia「Lobio」", "https://en.wikipedia.org/wiki/Lobio"),
    "pkha": ("Wikipedia「Pkhali」", "https://en.wikipedia.org/wiki/Pkhali"),
    "khar": ("Wikipedia「Kharcho」", "https://en.wikipedia.org/wiki/Kharcho"),
    "chakh": ("Wikipedia「Chakhokhbili」", "https://en.wikipedia.org/wiki/Chakhokhbili"),
    "chas": ("Wikipedia「Chashushuli」", "https://en.wikipedia.org/wiki/Chashushuli"),
    "chaka": ("Wikipedia「Chakapuli」", "https://en.wikipedia.org/wiki/Chakapuli"),
    "elar": ("Wikipedia「Elarji」", "https://en.wikipedia.org/wiki/Elarji"),
    "shoti": ("Wikipedia「Shotis puri」", "https://en.wikipedia.org/wiki/Shotis_puri"),
    "kupa": ("Wikipedia「Kupati」", "https://en.wikipedia.org/wiki/Kupati"),
    "goz": ("Wikipedia「Gozinaki」", "https://en.wikipedia.org/wiki/Gozinaki"),
    "chur": ("Wikipedia「Churchkhela」", "https://en.wikipedia.org/wiki/Churchkhela"),
    "tark": ("Wikipedia「Tarkhuna」", "https://en.wikipedia.org/wiki/Tarkhuna"),
    "lag": ("Wikipedia「Lagidze Waters」", "https://en.wikipedia.org/wiki/Lagidze_Waters"),
    "gwine": ("Wikipedia「Georgian wine」", "https://en.wikipedia.org/wiki/Georgian_wine"),
    "chacha": ("Wikipedia「Chacha」", "https://en.wikipedia.org/wiki/Chacha_(drink)"),
    "wl": ("wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）",
           "https://wander-lush.org/tbilisi-georgia-food-best-restaurants-cafes-guide/"),
    "eur": ("eurasia.travel「トビリシ」", "https://eurasia.travel/ja/georgia/tbilisi/"),
    "euro": ("eurasia.travel「旧市街（トビリシ）」", "https://eurasia.travel/ja/georgia/tbilisi/old-town/"),
    "loud": ("トビリシ(グルジア)観光:見どころ・やること25選（2026年11月16日更新）", "https://loudavymkrokem.cz/ja/tbilisi-georgia-travel-tips/"),
    "mofa": ("外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
             "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html"),
    "nbg": ("ジョージア国立銀行の為替レート（2026年12月24日）", "https://nbg.gov.ge/en/monetary-policy/currency"),
    "mfage": ("ジョージア外務省（在スイス大使館）「入国する旅行者の保険の義務」（2026年1月15日）",
              "https://switzerland.mfa.gov.ge/en/news/370174-saqartveloshi-mogzaurobis-msurvelta-sakuradghebod"),
    "gemfa": ("ジョージア外務省（在スロベニア大使館）「Travel insurance」", "https://slovenia.mfa.gov.ge/en/samogzauro_dazgveva"),
    "apt": ("トビリシ国際空港（公式）「Bus」", "https://www.tbilisiairport.com/en-EN/bus/page/bus"),
    "wltr": ("wander-lush「Tbilisi Public Transport Guide」（2026年10月21日更新）", "https://wander-lush.org/tbilisi-public-transport-guide-bus-metro/"),
    "wlday": ("wander-lush「15 Best Day Trips from Tbilisi」（2026年10月17日更新）", "https://wander-lush.org/best-day-trips-from-tbilisi-georgia/"),
    "wlsig": ("wander-lush「How to Travel From Tbilisi to Sighnaghi or Telavi in 2026」（2026年7月20日更新）", "https://wander-lush.org/tbilisi-to-sighnaghi-telavi/"),
    "wlkaz": ("wander-lush「How to Travel From Tbilisi to Kazbegi in 2026」（2026年9月26日更新）", "https://wander-lush.org/tbilisi-to-kazbegi/"),
    "wlbath": ("wander-lush「Tbilisi Sulfur Baths Guide」（2026年2月18日更新）", "https://wander-lush.org/tbilisi-georgia-gulos-thermal-spa-bath-blog-review/"),
    "skpr": ("Sakhva Travel「Tbilisi Prices 2026」（2026年9月17日更新）", "https://sakhva-travel.com/en/blog/tbilisi-prices-2026/"),
    "skcab": ("Sakhva Travel「Tbilisi Cable Car」（2026年9月17日更新）", "https://sakhva-travel.com/en/blog/tbilisi-cable-car/"),
    "skbot": ("Sakhva Travel「Tbilisi Botanical Garden 2026」（2026年9月17日更新）", "https://sakhva-travel.com/en/blog/botanical-garden-tbilisi/"),
    "mdnar": ("Madloba「Narikala Fortress」（2026年12月19日時点の案内）", "https://madloba.info/en/tbilisi/castles/narikala-fortress"),
    "tlnar": ("TripLinkHub「Narikala Fortress」", "https://www.triplinkhub.com/en/georgia/tbilisi/places/narikala-fortress"),
    "mddry": ("Madloba「The Dry Bridge flea market in Tbilisi」（2026年10月3日に確認の案内）", "https://madloba.info/en/faq/shopping-and-souvenirs/dry-bridge-flea-market/"),
    "wldry": ("wander-lush「Dry Bridge Market」（2023年1月26日更新）", "https://wander-lush.org/dry-bridge-market-tbilisi-flea-market/"),
    "mdfun": ("Madloba「Tbilisi funicular」（2026年10月3日に確認の案内）", "https://madloba.info/en/faq/sights-and-tours/tbilisi-funicular/"),
    "visas": ("VisasNews「A Long Weekend in Tbilisi」（2026年9月28日）",
              "https://visasnews.com/en/a-long-weekend-in-tbilisi-for-a-relaxed-two-or-three-day-city-break/"),
    "law": ("ジョージアの法令集「労働法典」30条（祝日）", "https://matsne.gov.ge/en/document/view/1155567"),
    "hol27": ("PB Services「Georgia’s 2027 Working Calendar」（2026年12月17日更新）", "https://pbservices.ge/blog/georgias-2027-working-calendar/"),
}
# 2026-12-24 に開き直した出どころの、見た日（ほかは SEEN のまま）
SEEN_AT = {k: "2026-12-24" for k in (
    "nbg", "mofa", "loud", "mfage", "gemfa", "apt", "wltr", "wlday", "wlsig", "wlkaz", "wlbath", "skpr", "skcab", "skbot",
    "mdnar", "tlnar", "mddry", "wldry", "mdfun", "visas", "law", "hol27")}


def s(*keys: str) -> list:  # noqa: F811（道具の `s` に、鍵ごとの見た日を足したもの）
    return [{"name": SRC[k][0], "url": SRC[k][1], "seen": SEEN_AT.get(k, SEEN)} for k in keys]


def t(text: str, *keys: str) -> dict:  # noqa: F811
    return {"text": text, "src": s(*keys)}


# 現地の名前の出どころ（OpenStreetMap の点の名前）
_GEO = json.load(open(HERE / "geo.json", encoding="utf-8"))
for _k, _v in _GEO.items():
    SRC["o_" + _k] = (f"OpenStreetMap「{_v['name']}」", _v["osm"])


STORES = {
    "asi": store("asi", "アシ・ヒンカリ（ヒンカリの店）", "Asi Khinkali", "old", "asi",
                 "ヒンカリの店。wander-lush は、店の名物にシェフのヒンカリ・ジョージア風サラダ・ハチョエルボを挙げる。",
                 s("wl")),
    "daphna": store("daphna", "カフェ・ダフナ（ヒンカリの店）", "Cafe Daphna", "rustaveli", "daphna_cafe",
                    "ヒンカリとジョージア風サラダの店。wander-lush は、ヒンカリを食べる店に挙げる。ドライブリッジのそばにも店がある。",
                    s("wl")),
    "khashkhash": store("khashkhash", "ハシュ・ハシュ（ヒンカリの店）", "Khash-Khash", "chugureti", "khashkhash",
                        "チュグレティにある店。wander-lush は、ヒンカリとシラ・プラヴィを挙げる。",
                        s("wl")),
    "kade": store("kade", "カデ（ヒンカリの店）", "Kade", "chugureti", "kade",
                  "チュグレティにある店。wander-lush は、クヴェルカルトホ・ヒンカリとハビジギナを挙げる。",
                  s("wl")),
    "salobie": store("salobie", "サロビエ・ビア（ジョージア家庭料理の店）", "Salobie Bia", "rustaveli", "salobie",
                     "ルスタヴェリ通りの店。wander-lush は、ピクルスとトウモロコシのパンを添えたロビオ・鶏のシュクメルリ・ゴミ（とうもろこしの粥）を添えたハルチョを挙げる。",
                     s("wl")),
    "mapshalia": store("mapshalia", "マプシャリア（ジョージア料理の店）", "Mapshalia", "chugureti", "mapshalia",
                       "チュグレティにある店。wander-lush は、ハルチョとエラルジ（チーズ入りのとうもろこしの粥）を挙げる。",
                       s("wl")),
    "retro": store("retro", "レトロ（ハチャプリの店）", "Retro", "saburtalo", "retro",
                   "サブルタロにある店。wander-lush は、アジャルリ・ハチャプリを挙げる。",
                   s("wl")),
    "ninia": store("ninia", "ニニアの庭（家庭料理の店）", "Ninia's Garden", "chugureti", "ninia",
                   "チュグレティにある店。wander-lush は、クブダリ（肉入りのパイ）を「スヴァネティの外ではいちばんおいしいものの一つ」と書く。",
                   s("wl")),
    "dezerter": store("dezerter", "デゼルテリ市場（野菜・果物・チーズの市場）", "Dezerter Bazaar", "chugureti", "dezerter",
                      "駅前広場とディナモ・アリーナのあいだにある市場。野菜・果物・チーズ・チュルチヘラが並ぶと書かれている。",
                      s("wvt")),
    "drybridge": store("drybridge", "ドライブリッジの蚤の市（古道具と宝石）", "Dry Bridge Market", "rustaveli", "drybridge",
                       "宝石・古道具・古い剣・楽器・電化製品が並ぶ蚤の市。値切るのがふつう。",
                       s("wvt")),
    "honore": store("honore", "オノレ（炭火焼きの店）", "Honoré", "chugureti", "honore",
                    "チュグレティにある店。wander-lush は、豚のムツヴァディ（串焼き）と炭火の鶏、ケバビを挙げる。",
                    s("wl")),
}

# ------------------------------------------------------------------ 見たいもの
see = [
    {"key": "narikala", "town": "tbilisi", "name": "ナリカラ要塞", "local": loc("ნარიყალა", "Narikala", "o_narikala"),
     "rank": 1, "what": t("旧市街とクラ川を見下ろす丘の上の要塞。4世紀に砦が築かれ、いまの城壁の多くは16〜17世紀のもの。下の庭に、1996〜97年に建て直した聖ニコライ教会がある。", "nar"),
     "went": False, **at("narikala"),
     "info": [{"label": "行き方", "text": "リケ公園から、2012年に開いたロープウェイで上れる。1台に8人まで乗れる", "src": s("tbl")},
              {"label": "中に入れる？", "text": "修復工事が続き、2026年12月19日時点の案内では一時閉鎖。城壁には登れない。一部だけ入れないと書く案内もあるので、行く前に確かめる", "src": s("mdnar", "tlnar")},
              {"label": "景色", "text": "上りのゴンドラから、旧市街の瓦屋根・クラ川・平和橋・メテヒ教会が見下ろせる", "src": s("skcab")}],
     "maps": maps("Narikala Fortress"), "links": {"todo": ["cable", "oldtown"]},
     "photo": photo("narikala", "丘の上に残るナリカラ要塞の城壁と旧市街")},
    {"key": "baths", "town": "tbilisi", "name": "硫黄温泉（アバノトゥバニ）", "local": loc("აბანოთუბანი", "Abanotubani", "o_baths"),
     "rank": 1, "what": t("「トビリシ」の名は「暖かい場所」の意味で、硫黄の温泉が多いことに由来する。温泉街アバノトゥバニは、ナリカラ要塞のふもとに在る。", "tbl", "aba"),
     "went": False, **at("baths"),
     "info": [{"label": "いわれ", "text": "王のハヤブサが落ちた所に温泉がわき、そこに新しい都を築いた、という伝説がある", "src": s("aba")},
              {"label": "ひとこと", "text": "詩人プーシキンも、この湯を気に入っていた", "src": s("euro")}],
     "maps": maps("Chreli Abano"), "links": {"todo": ["baths"]},
     "photo": photo("baths", "硫黄温泉の丸い屋根が並ぶアバノトゥバニ")},
    {"key": "peace", "town": "tbilisi", "name": "平和橋", "local": loc("მშვიდობის ხიდი", "Mshvidobis khidi", "o_peace"),
     "rank": 1, "what": t("リケ公園と旧市街を結ぶ、弓なりの歩行者の橋。鉄とガラスでできていて、たくさんの LED で光る。長さ150mで、2010年5月6日に開いた。", "pbr"),
     "went": False, **at("peace"),
     "info": [{"label": "景色", "text": "橋の上から、メテヒ教会・ヴァフタング・ゴルガサリ王の像・ナリカラ要塞が見える", "src": s("pbr")}],
     "maps": maps("Bridge of Peace"), "links": {"todo": ["oldtown"]},
     "photo": photo("peace", "クラ川にかかる平和橋とリケ公園")},
    {"key": "sioni", "town": "tbilisi", "name": "シオニ大聖堂", "local": loc("სიონის ღვთისმშობლის მიძინების ტაძარი", "Sionis ghvtismshoblis mizhinebis tadzari", "o_sioni"),
     "rank": 2, "what": t("旧市街のシオニ通りに建つ大聖堂。6〜7世紀に建ち、何度も壊されては建て直された。いまの形は13世紀のものがもとで、17〜19世紀に手が入った。2004年に至聖三者大聖堂ができるまで、ジョージア正教会の総本山だった。", "sio"),
     "went": False, **at("sioni"),
     "info": [{"label": "見もの", "text": "ジョージアにキリスト教をもたらした聖ニノの十字架が安置されている", "src": s("euro")}],
     "maps": maps("Sioni Cathedral"), "links": {"todo": ["oldtown"]},
     "photo": photo("sioni", "旧市街に建つシオニ大聖堂")},
    {"key": "anchiskhati", "town": "tbilisi", "name": "アンチスハティ教会", "local": loc("ანჩისხატი", "Anchiskhati", "o_anchiskhati"),
     "rank": 3, "what": t("トビリシに残る教会でいちばん古い。6世紀の建物で、1675年に、クラルジェティのアンチャ修道院から救世主のイコンが移されてから、この名になった。", "anc"),
     "went": False, **at("anchiskhati"), "info": [], "maps": maps("Anchiskhati Basilica"), "links": {"todo": ["oldtown"]},
     "photo": photo("anchiskhati", "れんがの鐘楼が立つアンチスハティ教会")},
    {"key": "metekhi", "town": "tbilisi", "name": "メテヒ教会", "local": loc("მეტეხის ეკლესია", "Metekhis ekleisa", "o_metekhi"),
     "rank": 2, "what": t("クラ川の左岸の崖の上に建つ教会。いまの建物は、1278〜1289年にデメトレ2世の時代に建てられた。旧市街から川ごしに見える。", "met"),
     "went": False, **at("metekhi"), "info": [], "maps": maps("Metekhi Church"), "links": {"todo": ["oldtown"]},
     "photo": photo("metekhi", "崖の上に建つメテヒ教会")},
    {"key": "clock", "town": "tbilisi", "name": "ガブリアゼ人形劇場の時計塔", "local": loc("რეზო გაბრიაძის მარიონეტების თეატრი", "Rezo Gabriadzis marionetebis teatri", "o_clock"),
     "rank": 3, "what": t("旧市街のシャヴテリ通りにある、レゾ・ガブリアゼ（1936〜2021）の人形劇場。脚本家・演出家・画家・彫刻家でもあった人で、劇場の横に立つ時計塔が目印。", "rez", "wvt"),
     "went": False, **at("clock"), "info": [], "maps": maps("Rezo Gabriadze Marionette Theatre"), "links": {"todo": ["oldtown"]},
     "photo": photo("clock", "人形劇場の傾いた時計塔")},
    {"key": "kartlis", "town": "tbilisi", "name": "カルトリの母の像", "local": loc("ქართვლის დედა", "Kartlis Deda", "o_kartlis"),
     "rank": 2, "what": t("ソロラキの丘の上に建つ、高さ20mのアルミの像。民族衣装の女の人が、左手にワインの鉢（仲間をむかえる）、右手に剣（敵をむかえる）を持つ。1958年、トビリシ1500年の年に建った。", "kde"),
     "went": False, **at("kartlis"), "info": [], "maps": maps("Kartlis Deda"), "links": {"todo": ["cable"]},
     "photo": photo("kartlis", "丘の上に立つカルトリの母の像")},
    {"key": "botanical", "town": "tbilisi", "name": "国立植物園", "local": loc("ეროვნული ბოტანიკური ბაღი", "Erovnuli botanikuri bagi", "o_botanical"),
     "rank": 3, "what": t("ナリカラ要塞のふもとの谷に広がる、161haの植物園。4,500をこえる分類群の植物を集めている。正門はナリカラ要塞の麓にある。", "bot"),
     "went": False, **at("botanical"),
     "info": [{"label": "入場料", "text": "大人4ラリ（約250円）", "src": s("skbot")}], "maps": maps("National Botanical Garden of Georgia"), "links": {"todo": ["cable"]},
     "photo": photo("botanical", "谷あいに広がる国立植物園")},
    {"key": "rike", "town": "tbilisi", "name": "リケ公園", "local": loc("რიყის პარკი", "Rikis park", "o_rike"),
     "rank": 3, "what": t("クラ川の左岸の公園。平和橋で旧市街とつながり、2012年からここのロープウェイ乗り場とナリカラ要塞のあいだを、ゴンドラが結んでいる。", "pbr", "tbl"),
     "went": False, **at("rike"), "info": [], "maps": maps("Rike Park"), "links": {"todo": ["cable"]},
     "photo": photo("rike", "リケ公園の遊歩道")},
    {"key": "sameba", "town": "tbilisi", "name": "至聖三者大聖堂（サメバ）", "local": loc("წმინდა სამების საკათედრო ტაძარი", "Tsminda samebis sakatedro tadzari", "o_sameba"),
     "rank": 2, "what": t("ジョージア正教会の中心の大聖堂。1995〜2004年に建ち、十字架の先までの高さは86.1m。東方正教会の大聖堂で世界で3番目に高い。", "sam"),
     "went": False, **at("sameba"), "info": [], "maps": maps("Holy Trinity Cathedral of Tbilisi"), "links": {"todo": ["oldtown"]},
     "photo": photo("sameba", "夕暮れの至聖三者大聖堂の中庭")},
    {"key": "rustaveli", "town": "tbilisi", "name": "ルスタヴェリ通り", "local": loc("შოთა რუსთაველის გამზირი", "Shota Rustavelis gamziri", "o_rustaveli_ave"),
     "rank": 1, "what": t("自由広場から約1.5km続く、トビリシのいちばんの大通り。国会議事堂・オペラ劇場・ルスタヴェリ劇場・国立博物館などが並ぶ。", "rus"),
     "went": False, **at("rustaveli_ave"), "info": [], "maps": maps("Shota Rustaveli Avenue"), "links": {"todo": ["rustaveli"]},
     "photo": photo("rustaveli_ave", "並木のつづくルスタヴェリ通り")},
    {"key": "freedom", "town": "tbilisi", "name": "自由広場", "local": loc("თავისუფლების მოედანი", "Tavisuplebis moedani", "o_freedom"),
     "rank": 2, "what": t("ルスタヴェリ通りの東の端の広場。ソ連の時代にはレーニン像が立ち、1991年8月に倒された。2006年11月23日に、竜を退治する聖ゲオルギオスの自由記念碑が建った。", "fre"),
     "went": False, **at("freedom"), "info": [], "maps": maps("Freedom Square"), "links": {"todo": ["rustaveli"]},
     "photo": photo("freedom", "自由広場の聖ゲオルギオスの記念碑")},
    {"key": "museum", "town": "tbilisi", "name": "ジョージア国立博物館", "local": loc("საქართველოს ეროვნული მუზეუმი", "Sakartvelos erovnuli muzeumi", "o_museum"),
     "rank": 2, "what": t("トビリシの十数の博物館などをたばねる組織の名前で、ルスタヴェリ通りの本館が代表の見学先。同じ建物の4階に、ソ連の占領をあつかう展示がある。", "gnm", "wvt"),
     "went": False, **at("museum"), "info": [], "maps": maps("Georgian National Museum"), "links": {"todo": ["rustaveli"]},
     "photo": photo("museum", "ルスタヴェリ通りの国立博物館の建物")},
    {"key": "drybridge", "town": "tbilisi", "name": "ドライブリッジの蚤の市", "local": loc("მშრალი ხიდი", "Mshrali khidi", "o_drybridge"),
     "rank": 1, "what": t("クラ川ぞいの「乾いた橋」とそのまわりにひらく蚤の市。宝石・古道具・古い剣・楽器・電化製品が並び、値切るのがふつう。旅行者に人気で、値段は高めと書かれている。", "wvt"),
     "went": False, **at("drybridge"),
     "info": [{"label": "ひらく日", "text": "毎日。店がいちばん多いのは週末", "src": s("mddry")},
              {"label": "時間", "text": "10〜17時ごろ。2023年の案内なので、目安に", "src": s("wldry")},
              {"label": "払いかた", "text": "現金のラリ。カードが使える店は少ない", "src": s("mddry")}], "maps": maps("Dry Bridge Market"), "links": {"todo": ["rustaveli"]},
     "photo": photo("drybridge", "古道具が並ぶドライブリッジの蚤の市")},
    {"key": "kashveti", "town": "tbilisi", "name": "カシュヴェティ教会", "local": loc("ქაშვეთის წმინდა გიორგის სახელობის ტაძარი", "Kashvetis tsminda giorgis sakhelobis tadzari", "o_kashveti"),
     "rank": 3, "what": t("ルスタヴェリ通り9番の教会。11世紀のサムタヴィシ教会を手本に、1904〜1910年に建てた。", "wvt"),
     "went": False, **at("kashveti"), "info": [], "maps": maps("Kashveti Church"), "links": {"todo": ["rustaveli"]},
     "photo": photo("kashveti", "ルスタヴェリ通りに建つカシュヴェティ教会")},
    {"key": "opera", "town": "tbilisi", "name": "オペラ・バレエ劇場", "local": loc("თბილისის ოპერისა და ბალეტის თეატრი", "Tbilisis operisa da baletis teatri", "o_opera"),
     "rank": 2, "what": t("1851年に始まった、ジョージアのおもなオペラ劇場。1896年から、ムーア風の建物をつかっている。", "opr"),
     "went": False, **at("opera"), "info": [], "maps": maps("Tbilisi Opera and Ballet Theatre"), "links": {"todo": ["rustaveli"]},
     "photo": photo("opera", "ムーア風のオペラ・バレエ劇場の外観")},
    {"key": "mtatsminda", "town": "tbilisi", "name": "ムタツミンダ公園", "local": loc("მთაწმინდის პარკი", "Mtatsmindis parki", "o_mtatsminda"),
     "rank": 1, "what": t("ムタツミンダ山の上の公園。標高770mの、トビリシでいちばん高い所にあり、観覧車・ジェットコースター・回転ブランコなどがある。町から、1905年に作られたケーブルカーで上れる。", "mtp"),
     "went": False, **at("mtatsminda"),
     "info": [{"label": "行き方", "text": "ルスタヴェリ通りの科学アカデミーの裏からロープウェイで4分あまり。チョンカゼ通りからはケーブルカー", "src": s("wltr", "mdfun")},
              {"label": "運賃", "text": "どちらも片道12ラリ（約750円）。ほかに公園のカードが2ラリ（約130円）", "src": s("wltr")}],
     "maps": maps("Mtatsminda Park"), "links": {"todo": ["mtatsminda"]},
     "photo": photo("mtatsminda", "ムタツミンダ公園から見下ろす街")},
    {"key": "pantheon", "town": "tbilisi", "name": "ムタツミンダ霊園", "local": loc("მთაწმინდის პანთეონი", "Mtatsmindis panteoni", "o_pantheon"),
     "rank": 3, "what": t("ムタツミンダ山の斜面の、マモダヴィティ教会のまわりにある墓地。作家・芸術家・学者・国民的な英雄が眠り、1929年に正式にできた。", "pan"),
     "went": False, **at("pantheon"), "info": [], "maps": maps("Mtatsminda Pantheon"), "links": {"todo": ["mtatsminda"]},
     "photo": photo("pantheon", "斜面に建つマモダヴィティ教会")},
    {"key": "tvtower", "town": "tbilisi", "name": "トビリシ・テレビ塔", "local": loc("თბილისის ტელეანძა", "Tbilisis teleandza", "o_tvtower"),
     "rank": 3, "what": t("1972年に建った、高さ274.5mの電波塔。標高719.2mの山の上に立つ。", "tvt"),
     "went": False, **at("tvtower"), "info": [], "maps": maps("Tbilisi TV Broadcasting Tower"), "links": {"todo": ["mtatsminda"]},
     "photo": photo("tvtower", "山の上に立つトビリシ・テレビ塔")},
    {"key": "dezerter", "town": "tbilisi", "name": "デゼルテリ市場", "local": loc("დეზერტირების ბაზრობა", "Dezertirebis bazroba", "o_dezerter"),
     "rank": 2, "what": t("駅前広場とディナモ・アリーナのあいだにある、トビリシのおもな野菜・果物の市場。チーズとチュルチヘラも並ぶ。旅行者にも地元の人にも知られている。", "wvt"),
     "went": False, **at("dezerter"), "info": [], "maps": maps("Dezerter Bazaar"), "links": {"todo": ["food"]},
     "photo": photo("dezerter", "市場で売られるトクラピの束")},
    {"key": "fabrika", "town": "tbilisi", "name": "ファブリカ", "local": loc("Fabrika", "Fabrika", "o_fabrika"),
     "rank": 3, "what": t("エグナテ・ニノシヴィリ通り8番の、バーとカフェが集まる大きな中庭。夜は地元の人と旅行者でにぎわうと書かれている。", "wvt"),
     "went": False, **at("fabrika"), "info": [], "maps": maps("Fabrika Tbilisi"),
     "photo": photo("fabrika", "カフェが並ぶファブリカの中庭")},
    {"key": "turtle", "town": "tbilisi", "name": "タートルレイク", "local": loc("კუს ტბა", "Kus tba", "o_turtle"),
     "rank": 3, "what": t("トビリシの丘の上の湖。週末の行楽地で、足こぎボートや水遊びができる。湖のまわりに軽食の店やレストランがあり、湖と街、遠くの山が見える。", "wvt"),
     "went": False, **at("turtle"), "info": [], "maps": maps("Turtle Lake"),
     "photo": photo("turtle", "丘の上のタートルレイク")},
    {"key": "vake", "town": "tbilisi", "name": "ヴァケ公園", "local": loc("ვაკის პარკი", "Vakis parki", "o_vake"),
     "rank": 3, "what": t("ヴァケ地区の公園で、1946年に開いた。広い階段と、噴水が段になって続くカスケードが公園の真ん中を通り、丘の上に第二次世界大戦の記念碑がある。", "vak"),
     "went": False, **at("vake"), "info": [], "maps": maps("Vake Park"),
     "photo": photo("vake", "ヴァケ公園の木立と広場")},
    {"key": "chronicle", "town": "chronicle", "name": "ジョージアの年代記", "local": loc("საქართველოს მატიანე", "Sakartvelos matiane", "o_chronicle"),
     "rank": 2, "what": t("トビリシ湖のそば、ケニの丘に建つ記念碑。高さ30〜35mの柱が16本並び、上半分に王・王妃・英雄、下半分にキリストの生涯が刻まれる。ズラブ・ツェレテリが1985年につくり、未完成のまま。", "chr", "wvt"),
     "went": False, **at("chronicle"), "info": [], "maps": maps("Chronicle of Georgia", "chronicle"),
     "photo": photo("chronicle", "丘の上に立ち並ぶジョージアの年代記の柱")},
    {"key": "jvari", "town": "mtskheta", "name": "ジュヴァリ修道院", "local": loc("ჯვრის მონასტერი", "Jvris monasteri", "o_jvari"),
     "rank": 1, "what": t("ムツヘタを見下ろす標高656mの岩山に建つ、6世紀の修道院。クラ川とアラグヴィ川が出会う所にあり、ほとんど建てた当時のまま残る。1994年に世界遺産になった。", "jva"),
     "went": False, **at("jvari"),
     "info": [{"label": "行き方", "text": "ムツヘタの町からタクシーで往復約40ラリ（約2,500円）。上で待つ時間も込み", "src": s("wlday")}], "maps": maps("Jvari Monastery", "mtskheta"), "links": {"todo": ["mtskheta"]},
     "photo": photo("jvari", "山の上に建つジュヴァリ修道院")},
    {"key": "svetitskhoveli", "town": "mtskheta", "name": "スヴェティツホヴェリ大聖堂", "local": loc("სვეტიცხოვლის საკათედრო ტაძარი", "Svetitskhovlis sakatedro tadzari", "o_svetitskhoveli"),
     "rank": 1, "what": t("ムツヘタの大聖堂で、いまの建物は1010〜1029年に完成した。ジョージアで、至聖三者大聖堂に次ぐ2番目に大きい教会。キリストの衣が埋まっていると伝わり、歴代の王が葬られた。世界遺産。", "sve"),
     "went": False, **at("svetitskhoveli"),
     "info": [{"label": "行き方", "text": "トビリシのディドゥベ駅から乗合バンで45〜60分、2ラリ（約130円）。大聖堂の近くで降りる", "src": s("wlday")}], "maps": maps("Svetitskhoveli Cathedral", "mtskheta"), "links": {"todo": ["mtskheta"]},
     "photo": photo("svetitskhoveli", "ムツヘタのスヴェティツホヴェリ大聖堂")},
    {"key": "sighnaghi", "town": "sighnaghi", "name": "シグナギ", "local": loc("სიღნაღი", "Sighnaghi", "o_sighnaghi"),
     "rank": 2, "what": t("東のカヘティ地方の、ジョージアでいちばん小さい町のひとつ。ワインの産地のまん中にあり、パステルの家と石畳の細い道がならぶ。急な丘の上からアラザニの谷が見わたせる。", "sig"),
     "went": False, **at("sighnaghi"),
     "info": [{"label": "行き方", "text": "サムゴリ駅の隣のナヴトルギのバスターミナルから、乗合バンで約2〜2.5時間、15ラリ（約940円）", "src": s("wlsig")}], "maps": maps("Sighnaghi", "sighnaghi"), "links": {"todo": ["wine"]},
     "photo": photo("sighnaghi", "丘の上から見下ろすシグナギの町")},
]

# ------------------------------------------------------------------ やりたいこと
todos = [
    todo("cable", "ロープウェイでナリカラの丘へ上りたい！", "リケ公園から、ゴンドラで丘の上へ", {
        "what": [t("リケ公園の乗り場から、ロープウェイでナリカラ要塞の丘へ上る。", "tbl")],
        "why": [t("ゴンドラから、旧市街の瓦屋根とクラ川、崖の上のメテヒ教会が見下ろせる。", "skcab"),
                t("丘の下に植物園、反対側に硫黄温泉があり、上り下りで両方に寄れる。", "nar")],
        "how": [t("平和橋でクラ川をわたって、リケ公園へ。2012年から、公園と要塞のあいだをゴンドラが結んでいる。1台に8人まで乗れる。", "tbl", "pbr"),
                t("急な坂を歩いて上ることもできる。ロープウェイのほうが楽とされる。", "wvt")],
        "time": [t("乗っているのは1.5〜2分。", "skcab")],
        "money": [t("片道2.5ラリ（約160円）。", "wltr", "skcab"),
                  t("交通カードのメトロマネー（2ラリ・約130円）を買っておけば確実。リケ公園の乗り場でも買える。", "wltr", "skcab")],
        "tips": [t("要塞は修復工事が続き、2026年12月19日時点の案内では一時閉鎖。城壁には登れないので、街はゴンドラと丘の上から眺める。", "mdnar", "tlnar")],
        "route": [t("上の駅から尾根を5分ほど歩くと、カルトリの母の像が立つ。", "skcab"),
                  t("像のある丘の上には、植物園の入口もある。", "wvt")],
    }, link_see=["narikala", "rike", "kartlis", "botanical"], ph="do", marks=[{"kind": "price", "text": "片道 2.5ラリ", "src": s("wltr")}]),
    todo("baths", "硫黄温泉に入りたい！", "名前の由来になった湯がわく、旧市街の温泉街", {
        "what": [t("温泉街アバノトゥバニの硫黄の湯に入る。", "aba")],
        "why": [t("「トビリシ」は「暖かい場所」の意味で、硫黄の温泉が多いことが名前のもとになった。", "tbl"),
                t("13世紀の終わりには、65の浴場があったと記録されている。", "aba"),
                t("詩人のプーシキンも、この湯が気に入っていた。", "euro")],
        "how": [t("アバノトゥバニは旧市街の側、ナリカラ要塞のふもとにある。", "aba", "euro"),
                t("5番浴場の大衆浴場は予約がいらない。個室は、電話かサイトで先に予約する店が多い。", "wlbath")],
        "money": [t("大衆浴場は、5番浴場で男性10ラリ（約630円）・女性6ラリ（約380円）。", "wlbath"),
                  t("個室は1室1時間の貸し切り。安い部屋で、5番浴場が120ラリ（約7,500円）、チュレリ・アバノが130ラリ（約8,100円）、グロズ・サーマル・スパが150ラリ（約9,400円）から。70〜90ラリ（約4,400〜5,600円）からの店もある。", "wlbath"),
                  t("あかすり（キサ）は10〜30ラリ（約630〜1,880円）で、係の人に現金で払う。", "wlbath")],
        "tips": [t("水着・タオル・スリッパ・飲み水を持っていく。大衆浴場は男女別で、裸がふつう。", "wlbath"),
                 t("クイーンズ・バスは、2026年2月18日の案内では改装のため休業だった。", "wlbath")],
        "route": [t("温泉のあとは、そのまま旧市街の教会めぐりへ歩ける。", "euro")],
    }, link_see=["baths"], ph="do", marks=[{"kind": "price", "text": "大衆浴場 6ラリ〜", "src": s("wlbath")}]),
    todo("oldtown", "旧市街を歩きたい！", "橋と教会と人形劇場がひしめく路地", {
        "what": [t("平和橋をわたって旧市街へ入り、教会・橋・人形劇場をたどる。", "pbr", "wvt")],
        "why": [t("今日でも、メテヒ教会・アンチスハティ大聖堂・硫黄温泉・シオニ大聖堂などを訪ねられる。", "euro"),
                t("トビリシの最初の土台は、この地区にさかのぼる。", "euro")],
        "how": [t("平和橋の上から、メテヒ教会・ヴァフタング・ゴルガサリ王の像・ナリカラ要塞が見える。", "pbr")],
        "tips": [t("旧市街は1970〜80年代に建て直された。コテ・アフハジ通りのまわりの店は、観光客向けで値が高いと書かれている。", "tbl", "wvt")],
        "route": [t("シオニ大聖堂に、ジョージアにキリスト教をもたらした聖ニノの十字架が安置されている。", "euro"),
                  t("川の東の丘に、至聖三者大聖堂（サメバ）が建つ。", "sam")],
    }, link_see=["peace", "sioni", "anchiskhati", "metekhi", "clock", "sameba"], ph="do"),
    todo("mtatsminda", "ムタツミンダでケーブルカーに乗りたい！", "標高770mの公園で、観覧車と街の景色", {
        "what": [t("ケーブルカーでムタツミンダ山の公園へ上る。", "mtp")],
        "why": [t("公園は標高770m、トビリシでいちばん高い所にある。観覧車・ジェットコースター・回転ブランコなどが並ぶ。", "mtp")],
        "how": [t("上がり方は2つ。ケーブルカーは、ルスタヴェリ通りの上のチョンカゼ通り22番から。", "mdfun"),
                t("ロープウェイは、ルスタヴェリ通りの科学アカデミーの裏から。34年止まっていて、2024年10月18日に再開した。", "wltr")],
        "time": [t("夏は11〜23時、冬は12〜22時。ロープウェイは4分あまり。", "wltr")],
        "money": [t("ケーブルカーもロープウェイも片道12ラリ（約750円）。ほかに公園のカードが2ラリ（約130円）。", "wltr"),
                  t("ケーブルカーを10〜12ラリと書く案内（2026年10月3日に確認）もある。", "mdfun")],
        "tips": [t("交通カードのメトロマネーと銀行のカードは、改札で使えない。公園のカードを乗り場の窓口で買う。", "wltr")],
        "route": [t("山の斜面に、作家や学者が眠る霊園と、マモダヴィティ教会がある。", "pan"),
                  t("丘の上に、1972年に建った高さ274.5mのテレビ塔が立つ。", "tvt")],
    }, link_see=["mtatsminda", "pantheon", "tvtower"], ph="do", marks=[{"kind": "price", "text": "片道 12ラリ", "src": s("wltr")}]),
    todo("rustaveli", "ルスタヴェリ通りを歩きたい！", "自由広場から、オペラ劇場と蚤の市まで", {
        "what": [t("自由広場から、ルスタヴェリ通りを歩く。", "rus")],
        "why": [t("約1.5km続く、トビリシのいちばんの大通り。国会・オペラ劇場・劇場・博物館などがまわりに集まる。", "rus"),
                t("自由広場には、2006年に竜を退治する聖ゲオルギオスの記念碑が建った。", "fre")],
        "how": [t("空港からの337番バスが、自由広場とルスタヴェリ通りを通る。", "apt")],
        "tips": [t("ドライブリッジの蚤の市は毎日ひらき、店がいちばん多いのは週末。現金のラリを持っていく。", "mddry"),
                 t("値切るのがふつう。", "wvt")],
        "route": [t("通りの途中に、ムーア風のオペラ・バレエ劇場と、11世紀の教会を手本にしたカシュヴェティ教会が建つ。", "opr", "wvt"),
                  t("国立博物館の本館の4階に、ソ連の占領をあつかう展示がある。", "wvt")],
    }, link_see=["rustaveli", "freedom", "museum", "kashveti", "opera", "drybridge"], ph="do"),
    todo("food", "ヒンカリとハチャプリを食べ歩きたい！", "ねじった包みと、チーズのパン", {
        "what": [t("ジョージアの定番、ヒンカリ（肉汁の包み）とハチャプリ（チーズのパン）を食べ比べる。", "khink", "khacha")],
        "why": [t("ハチャプリは、レストランでも屋台でも人気の定番。", "khacha"),
                t("トビリシには、ヒンカリの店と家庭料理の店がたくさんある。", "wl")],
        "how": [t("安く手早くすませたいときは、街に並ぶ屋台の軽食で。", "wvt"),
                t("チュグレティ地区には、ヒンカリ・ハルチョ・クブダリ・ムツヴァディの店が集まる。", "wl")],
        "tips": [t("ヒンカリは手でつかみ、最初のひと口で汁をすする。上のねじった所は食べずに皿に残す。食べた数を数えるため。", "khink")],
        "route": [t("市場では、野菜・果物・チーズ・チュルチヘラが並ぶ。", "wvt")],
    }, link_see=["dezerter"], link_eat=["khinkali", "imeruli", "adjaruli", "lobio", "kharcho", "kubdari"], ph="do"),
    todo("mtskheta", "ムツヘタへ世界遺産を見に行きたい！", "トビリシの北約20kmの、昔の都", {
        "what": [t("トビリシの北約20kmのムツヘタへ日帰りで行き、2つの教会を見る。", "mtk")],
        "why": [t("5世紀までの約1000年、イベリア王国の中心だった。ムツヘタの歴史的建造物は、1994年に世界遺産になった。", "mtk"),
                t("ジュヴァリ修道院は6世紀の建物で、ほとんど建てた当時のまま残る。", "jva")],
        "how": [t("ディドゥベ駅から乗合バンで。約20分おきに出て、大聖堂の近くに着く。", "wlday"),
                t("山の上のジュヴァリ修道院へは、ムツヘタの町からタクシーで。", "wlday")],
        "time": [t("乗合バンで45〜60分。半日でも行ける。", "wlday")],
        "money": [t("乗合バンは2ラリ（約130円）。修道院へのタクシーは往復約40ラリ（約2,500円）で、上で待つ時間も込み。", "wlday")],
        "tips": [t("夏の帰りの最終は、20時30分ごろ。", "wlday")],
        "route": [t("山の上のジュヴァリ修道院から、ムツヘタの町と、スヴェティツホヴェリ大聖堂が見下ろせる。", "jva")],
    }, link_see=["jvari", "svetitskhoveli"], ph="do",
       marks=[{"kind": "price", "text": "片道 2ラリ", "src": s("wlday")}]),
    todo("wine", "シグナギでワインの産地を歩きたい！", "パステルの町と、クヴェヴリのワイン", {
        "what": [t("東のカヘティ地方の町シグナギへ行き、ジョージアのワインを味わう。", "sig", "gwine")],
        "why": [t("カヘティは、ジョージアでいちばん知られたワインの産地。クヴェヴリ（土の甕）で造る昔ながらの方法は、2013年にユネスコの無形文化遺産に入った。", "gwine"),
                t("白ワインのツィナンダリは、カヘティのテラヴィとクヴァレリで作られるルカツィテリとムツヴァネのブレンド。", "gwine")],
        "how": [t("地下鉄サムゴリ駅の隣のナヴトルギのバスターミナルから、乗合バンで。1日6本。", "wlsig")],
        "time": [t("片道約2〜2.5時間。帰りの最終は18時。", "wlsig")],
        "money": [t("15ラリ（約940円）。運転手に現金で払う。", "wlsig")],
        "tips": [t("席が埋まると早く出るので、30分前に着く。ツノリ（Tsnori）止まりの車もあるので、行き先を聞いてから乗る。", "wlsig")],
        "route": [t("町は急な丘の上にあり、アラザニの谷が見わたせる。", "sig")],
    }, link_see=["sighnaghi"], link_eat=["wine"], ph="do", marks=[{"kind": "price", "text": "片道 15ラリ", "src": s("wlsig")}]),
]

# ------------------------------------------------------------------ 食べたいもの
eat_items = [
    dish("khinkali", "ヒンカリ（肉汁の包み）", "ხინკალი", ["local"], False, None,
         t("ねじった生地に、肉・魚・野菜と香辛料を包んで煮る。肉だねに水かだしを足して、汁が多くなるようにする。", "khink"), ["asi", "daphna", "khashkhash", "kade"],
         pork_note=t("具は肉・魚・野菜と書かれている。豚を使うかは、出どころに書かれていない。", "khink")),
    dish("imeruli", "イメルリ・ハチャプリ（丸いチーズのパン）", "იმერული ხაჭაპური", ["local", "quick"], False, False,
         t("発酵させた生地に、イメレティ地方の塩けのある白いチーズを詰めたパン。ハチャプリのなかで、いちばんよく食べられる形とされる。", "khacha")),
    dish("adjaruli", "アジャルリ・ハチャプリ（舟形のチーズのパン）", "აჭარული ხაჭაპური", ["local"], False, False,
         t("アジャリア地方の、舟の形のハチャプリ。真ん中にチーズとバターと卵黄を入れる。海と舟と太陽を表すと言われる。", "khacha"), ["retro"]),
    dish("mtsvadi", "ムツヴァディ（串焼き）", "მწვადი", ["local"], False, None,
         t("ひと口大の肉を串にさして焼く料理。コーカサスでは、いろいろな名前で呼ばれる。", "mtsv"), ["honore"],
         pork_note=t("オノレの品は、豚のムツヴァディと書かれている。ほかの店の肉は、店による。", "wl")),
    dish("lobio", "ロビオ（豆の煮込み）", "ლობიო", ["local"], False, False,
         t("いろいろな豆を煮て、コリアンダー・くるみ・にんにく・玉ねぎを加える。熱いものも冷たいものもある。", "lobio"), ["salobie"]),
    dish("shkmeruli", "シュクメルリ（鶏のにんにくソース）", "შქმერული", ["local"], False, False,
         t("鶏を揚げ、にんにくのソースで20〜25分とろ火で煮る。パンといっしょに食べる。名前は、ラチャ地方のシュクメリ村に由来する。", "shkm"), ["salobie"]),
    dish("kharcho", "ハルチョ（牛肉のスープ）", "ხარჩო", ["local"], False, False,
         t("牛肉・米・チェリープラムのピューレ・刻んだくるみを煮たスープ。ふつうは脂のある牛肉を使う。", "khar"), ["salobie", "mapshalia"]),
    dish("elarji", "エラルジ（チーズ入りのとうもろこしの粥）", "ელარჯი", ["local"], False, False,
         t("スルグニ・チーズを、とうもろこしの粉の厚い粥（ゴミ）にたっぷり練りこむ。よく伸びる。メグレリ（サメグレロ地方）の定番。", "elar"), ["mapshalia"]),
    dish("kubdari", "クブダリ（肉入りのパイ）", "კუბდარი", ["local"], False, None,
         t("発酵させた生地に、肉のかたまりと香辛料と玉ねぎを詰めたパン。スヴァネティ地方の名物で、2015年にジョージアの無形文化遺産に入った。", "kubd"), ["ninia"],
         pork_note=t("具は、羊・子ヤギ・豚のどれかと書かれている。", "kubd")),
    dish("satsivi", "サツィヴィ（鶏のくるみソース）", "საცივი", ["local"], False, False,
         t("七面鳥や鶏を、冷たいくるみのソースにひたす。ソースは、くるみ・にんにく・香草・酢でつくる。", "satsi")),
    dish("chakhokhbili", "チャホフビリ（鶏とトマトの煮込み）", "ჩახოხბილი", ["local"], False, False,
         t("鶏とトマト、生の香草の煮込み。鶏を、油を使わずに炒めるのが特徴。名前は「キジ」から来た。", "chakh")),
    dish("chashushuli", "チャシュシュリ（肉のトマト煮）", "ჩაშუშული", ["local"], False, None,
         t("肉を炒めてから、トマトで煮こむ。ジョージア料理の主な肉料理の1つ。", "chas"),
         pork_note=t("元の作りかたは子牛。ほかの肉でも作るかは、確かめていない。", "chas")),
    dish("chakapuli", "チャカプリ（羊のハーブ煮）", "ჩაქაფული", ["local"], False, False,
         t("羊や子牛の肉を、タラゴン・チェリープラム（またはトケマリ）・白ワイン・香草で煮る。いちばん人気のあるジョージア料理の1つ。", "chaka")),
    dish("pkhali", "プハリ（野菜のペースト）", "ფხალი", ["local"], False, False,
         t("キャベツ・なす・ほうれん草・豆・ビーツなどを刻んで、くるみのソースであえる。レストランでは、丸めて出すことが多い。", "pkha")),
    dish("kupati", "クパティ（ソーセージ）", "კუპატი", ["local"], False, True,
         t("豚のひき肉と玉ねぎ、こしょうで作る、ジョージアのソーセージ。コーカサスで広く食べられる。", "kupa")),
    dish("shoti", "ショティ（舟形のパン）", "შოთი", ["quick"], False, False,
         t("白い小麦粉で作る、カヌーの形の伝統のパン。トネという窯で焼く。ふつうのパンと同じように食卓に出る。", "shoti")),
    dish("churchkhela", "チュルチヘラ（くるみのぶどう菓子）", "ჩურჩხელა", ["sweets"], False, False,
         t("ぶどうの濃縮汁・ナッツ・小麦粉で作る、ろうそくの形のお菓子。くるみが多い。カヘティ地方の作りかたは、2015年にジョージアの無形文化遺産に入った。", "chur"),
         ),
    dish("gozinaki", "ゴジナキ（くるみのはちみつ菓子）", "გოზინაყი", ["sweets"], False, False,
         t("カラメルにしたくるみなどを、はちみつで固めた菓子。", "goz")),
    dish("tklapi", "トクラピ（果物の干した板）", "ტყლაპი", ["sweets"], False, False,
         t("果物のピューレを薄くのばして乾かした板。ハルチョの酸味のもとにもなる。", "khar")),
    dish("wine", "ジョージアのワイン", "ღვინო", ["drinks"], True, False,
         t("クヴェヴリ（土の甕）で造る昔ながらの方法は、2013年にユネスコの無形文化遺産に入った。白のツィナンダリは、ルカツィテリとムツヴァネのブレンド。", "gwine", "wvt")),
    dish("chacha", "チャチャ（ぶどうの蒸留酒）", "ჩაჩა", ["drinks"], True, False,
         t("グラッパのような、ぶどうの蒸留酒。スーパーにも、市場の自家製にも並ぶ。", "wvt")),
    dish("borjomi", "ボルジョミ（ミネラルウォーター）", "ბორჯომი", ["drinks"], False, False,
         t("ボルジョミ・ナベグラヴィ・リカニ・サイルメが、よく知られたジョージアのミネラルウォーター。炭酸の強いものは、金属のような味がする。", "gcuis", "wvt")),
    dish("lagidze", "ラギゼ・ウォーター（シロップのソーダ）", "ლაღიძის წყალი", ["drinks"], False, False,
         t("炭酸水に、果物や香草の天然のシロップをまぜる飲み物。名前は、1887年に作りはじめた薬剤師の見習いミトロファン・ラギゼから。ジョージアの無形文化遺産。", "lag", "wvt")),
    dish("tarkhuna", "タルフナ（タラゴンのソーダ）", "ტარხუნა", ["drinks"], False, False,
         t("タラゴン（エストラゴン）の香りの緑の炭酸飲料。1887年に、クタイシでラギゼが作った。", "tark")),
]

# ------------------------------------------------------------------ 買いたいもの
buy_items = [
    {"key": "churchkhela", "name": "チュルチヘラ", "local": loc("ჩურჩხელა", "Churchkhela", "gcuis"),
     "what": t("「ジョージアのスニッカーズ」とも呼ばれる、くるみのぶどう菓子。必ず試すべきものとして挙げられている。", "wvt", "chur"),
     "alcohol": False, "stores": [STORES["dezerter"]], "went": False},
    {"key": "tklapi", "name": "トクラピ", "local": loc("ტყლაპი", "Tklapi", "gcuis"),
     "what": t("果物のピューレを薄くのばして乾かした板。市場で、いろいろな味が売られている。", "khar", "wvt"),
     "alcohol": False, "stores": [STORES["dezerter"]], "went": False},
    {"key": "wine", "name": "ジョージアのワイン", "local": loc("ღვინო", "Ghvino", "gcuis"),
     "what": t("ジョージアは「ワインのゆりかご」と呼ばれ、ぶどうの品種は521ある。ワインを試せる店も多い。", "wvt"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "chacha", "name": "チャチャ", "local": loc("ჩაჩა", "Chacha", "gcuis"),
     "what": t("ぶどうの蒸留酒で、グラッパのようなお酒。スーパーのほか、市場の自家製も安い。桃のチャチャは、手に入りにくいが飲みやすい。", "wvt"),
     "alcohol": True, "stores": [STORES["dezerter"]], "went": False},
    {"key": "cognac", "name": "ジョージアのコニャック（ブランデー）", "local": loc("კონიაკი", "Koniak", "wvt"),
     "what": t("ジョージアのワインから作る、ブランデー。現地では「コニャック」と呼ぶ。", "wvt"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "tea", "name": "ジョージアの紅茶", "local": loc("ჩაი", "Chai", "wvt"),
     "what": t("グリアとサメグレロ地方で、少しだけ茶が作られている。ワインより荷物にしやすい土産とされる。ガラクティオン・タビゼ通りの「ティー・ミュージアム」（実際は店）で教えてもらえる。", "wvt"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "borjomi", "name": "ボルジョミ（ミネラルウォーター）", "local": loc("ბორჯომი", "Borjomi", "gcuis"),
     "what": t("ボルジョミ・サイルメ・ナベグラヴィが、ジョージアの保養地のミネラルウォーター。", "wvt"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "tkemali", "name": "トケマリ（すもものソース）", "local": loc("ტყემალი", "Tkemali", "gcuis"),
     "what": t("チェリープラム（すももの一種）のソース。チャカプリなどの煮込みにも使う。", "chaka"),
     "alcohol": False, "stores": [], "went": False},
    {"key": "antiques", "name": "古道具と宝石", "local": loc("ანტიკვარიატი", "Antikvariati", "wvt"),
     "what": t("ジョージア・中東・ロシア・ヨーロッパの古い品が見つかる。宝石を目当てに来る外国人も多い。ドライブリッジの蚤の市では、値切るのがふつう。", "wvt"),
     "alcohol": False, "stores": [STORES["drybridge"]], "went": False},
]

# ------------------------------------------------------------------ どんな街・地区
P = {
    "old": [[41.683, 44.800], [41.683, 44.813], [41.690, 44.821], [41.700, 44.821], [41.698, 44.804], [41.692, 44.800]],
    "rustaveli": [[41.692, 44.794], [41.692, 44.806], [41.703, 44.806], [41.703, 44.794]],
    "mtatsminda": [[41.688, 44.774], [41.688, 44.792], [41.700, 44.792], [41.700, 44.774]],
    "chugureti": [[41.705, 44.789], [41.705, 44.807], [41.725, 44.807], [41.725, 44.789]],
    "turtle": [[41.695, 44.742], [41.695, 44.762], [41.713, 44.762], [41.713, 44.742]],
}


def _name_src(key, words):
    return {"name": SRC[key][0], "url": SRC[key][1], "seen": SEEN, "words": words}


areas = [
    {"key": "old", "name": "旧市街", "local": loc("ძველი თბილისი", "Dzveli Tbilisi", "wvt"),
     "tone": t("クラ川の西、ナリカラ要塞のふもとに、教会・温泉・橋・人形劇場が集まる。川の東の丘には、至聖三者大聖堂が建つ。", "euro", "sam"),
     "center": at("sioni"),
     "range": {"polygon": P["old"], "how": "旧市街のまわりに、ナリカラ要塞・硫黄温泉・平和橋・シオニ大聖堂・メテヒ教会・至聖三者大聖堂を囲んだおおよその範囲",
               "src": osm("narikala") + osm("baths") + osm("peace") + osm("sioni") + osm("metekhi") + osm("sameba")},
     "landmarks": [lm("narikala", "ナリカラ要塞", "Narikala Fortress"), lm("sioni", "シオニ大聖堂", "Sioni Cathedral")],
     "went": False,
     "name_src": [_name_src("eur", "旧市街"), _name_src("euro", "旧トビリシ／旧市街")]},
    {"key": "rustaveli", "name": "ルスタヴェリ通り周辺", "local": loc("შოთა რუსთაველის გამზირი", "Shota Rustavelis gamziri", "o_rustaveli_ave"),
     "tone": t("自由広場から続く大通りのまわりに、国立博物館・オペラ劇場・教会が並ぶ。ドライブリッジの蚤の市もすぐそば。", "rus", "wvt"),
     "center": at("freedom"),
     "range": {"polygon": P["rustaveli"], "how": "自由広場のまわりに、ルスタヴェリ通り・国立博物館・オペラ劇場・ドライブリッジを囲んだおおよその範囲",
               "src": osm("freedom") + osm("rustaveli_ave") + osm("museum") + osm("opera") + osm("drybridge")},
     "landmarks": [lm("freedom", "自由広場", "Freedom Square"), lm("opera", "オペラ・バレエ劇場", "Tbilisi Opera and Ballet Theatre")],
     "went": False,
     "name_src": [_name_src("eur", "ルスタヴェリ通り"), _name_src("loud", "ルスタヴェリ通りとその周辺")]},
    {"key": "mtatsminda", "name": "ムタツミンダ", "local": loc("მთაწმინდა", "Mtatsminda", "o_mtatsminda"),
     "tone": t("街を見下ろす山の上に、遊園地の公園とテレビ塔。斜面に霊園がある。", "mtp", "pan", "tvt"),
     "center": at("mtatsminda"),
     "range": {"polygon": P["mtatsminda"], "how": "ムタツミンダ公園のまわりに、ケーブルカー・霊園・テレビ塔を囲んだおおよその範囲",
               "src": osm("mtatsminda") + osm("funicular") + osm("pantheon") + osm("tvtower")},
     "landmarks": [lm("mtatsminda", "ムタツミンダ公園", "Mtatsminda Park"), lm("pantheon", "ムタツミンダ霊園", "Mtatsminda Pantheon")],
     "went": False,
     "name_src": [_name_src("eur", "ムタツミンダ山"), _name_src("loud", "展望スポット、ロープウェイ、遊園地")]},
    {"key": "chugureti", "name": "チュグレティ", "local": loc("ჭუღურეთი", "Chughureti", "wl"),
     "tone": t("バーとカフェが集まるファブリカの中庭と、野菜とチーズの大きな市場がある。ヒンカリや家庭料理の店も多い。", "wvt", "wl"),
     "center": at("fabrika"),
     "range": {"polygon": P["chugureti"], "how": "ファブリカのまわりに、デゼルテリ市場とヒンカリ・家庭料理の店を囲んだおおよその範囲",
               "src": osm("fabrika") + osm("dezerter") + osm("kade") + osm("ninia") + osm("honore") + osm("mapshalia")},
     "landmarks": [lm("fabrika", "ファブリカ", "Fabrika Tbilisi"), lm("dezerter", "デゼルテリ市場", "Dezerter Bazaar")],
     "went": False,
     "name_src": [_name_src("eur", "チュグレティ")]},
    {"key": "turtle", "name": "タートルレイク周辺", "local": loc("კუს ტბა", "Kus tba", "o_turtle"),
     "tone": t("街の西の丘の上に、湖とヴァケ公園がある。週末の行楽地。", "wvt", "vak"),
     "center": at("turtle"),
     "range": {"polygon": P["turtle"], "how": "タートルレイクのまわりに、ヴァケ公園を囲んだおおよその範囲",
               "src": osm("turtle") + osm("vake")},
     "landmarks": [lm("turtle", "タートルレイク", "Turtle Lake"), lm("vake", "ヴァケ公園", "Vake Park")],
     "went": False,
     "name_src": [_name_src("eur", "タートルレイク")]},
]

about = {
    "cards": [
        {"key": "name", "title": "名前の意味は？",
         "text": "「トビリシ」は「暖かい場所」の意味。硫黄の温泉が多いことが名前のもとになった。",
         "src": s("tbl")},
        {"key": "falcon", "title": "温泉が都の始まり？",
         "text": "5世紀、王のハヤブサが落ちた所に温泉がわき、そこに新しい都を築いたと伝わる。",
         "src": s("aba")},
        {"key": "mother", "title": "カルトリの母が持つものは？",
         "text": "左手にワインの鉢（仲間を迎える）、右手に剣（敵を迎える）を持つ。",
         "src": s("kde")},
    ],
    "why_src": [
        {"name": SRC["eur"][0], "url": SRC["eur"][1], "seen": SEEN, "words": "硫黄温泉"},
        {"name": SRC["eur"][0], "url": SRC["eur"][1], "seen": SEEN, "words": "カルトリの母の記念碑"},
        {"name": SRC["loud"][0], "url": SRC["loud"][1], "seen": SEEN, "words": "伝統的な硫黄温泉での入浴"},
        {"name": SRC["loud"][0], "url": SRC["loud"][1], "seen": SEEN, "words": "母なるグルジア像（カルトリス・デダ）"},
    ],
    "areas": areas,
}

catch = [
    {"text": "「コーカサスの真珠」と称えられた街", "type": "型3（「愛称」と称えられた＋呼び名。手本「『東欧のパリ』と称えられた街」ブカレスト）。愛称は日本語の頁（「見どころ・やること25選」）の「『コーカサスの真珠』とも呼ばれる街です」",
     "src": s("loud")},
    {"text": "「暖かい場所」の名をもつ街、トビリシへ", "type": "型5（呼びかけ。手本「光の国、スウェーデンへ」）。「暖かい場所」は名前の意味（Wikipedia）", "src": s("tbl")},
    {"text": "硫黄の湯がわく丘の街 トビリシ", "type": "型2（決まった動詞＋呼び名。手本「アルプスに抱かれた 中世の街 ザルツブルク」）", "src": s("tbl", "eur")},
]

# ------------------------------------------------------------------ 基本情報
basics = {
    "summary": [
        {"key": "access", "title": "行き方", "text": "空港から市内へは337番の市バスで1ラリ（約60円）。バスの無い深夜は配車アプリで。", "src": s("apt", "wltr", "nbg")},
        {"key": "days", "title": "何日いる？", "text": "街だけなら2日。ムツヘタなどの日帰りを足すなら3〜4日。", "src": s("visas", "loud", "wlday")},
        {"key": "budget", "title": "お金", "text": "1日の目安は、節約して80ラリ（約5,000円）、ふつうで200ラリ（約12,500円）。飛行機と日帰りの代金は別。", "src": s("skpr", "nbg")},
        {"key": "safety", "title": "治安", "text": "外務省は、ルスタヴェリ通りや旧市街のスリとひったくり、タクシーの料金トラブル、野犬に注意するよう呼びかけている。", "src": s("mofa")},
    ],
    "season": {"text": "歩きやすいのは5〜6月と9〜10月。平年の最高気温は5月23.7℃・6月28.5℃・9月26.2℃・10月20.0℃。7〜8月は31℃台で、1月は最高6.9℃・最低−0.6℃。", "src": s("tbl")},
    "guide": [
        {"key": "airport", "title": "トビリシへの行きかた", "points": [
            {"h": "空港から市バス", **t("到着ホールの前から337番。1ラリ（約60円）で、自由広場とルスタヴェリ通りを通って中央駅へ。銀行のカードをかざすと1.5ラリ（約90円）と書く案内もある。", "apt", "wltr")},
            {"h": "バスの時間", **t("空港発は7〜23時ごろ、市内発は6〜22時ごろ。深夜に着く日はバスが無い。", "apt", "wltr")},
            {"h": "空港から配車アプリ", **t("ショタ・ルスタヴェリ・トビリシ国際空港（TBS）は、街の中心から東へ17km。Bolt で25〜35ラリ（約1,560〜2,190円）が目安。", "wvt", "skpr")},
            {"h": "客引きのタクシー", **t("空港では、降りるときに数倍の料金を言われるトラブルが多い。外務省も、配車アプリなら防げると案内している。", "mofa")},
            {"h": "入国に要るもの", **t("2026年1月1日から、旅行者は入国のときに健康・傷害の保険の証書が要る。日本の人は、1年以内ならビザがいらない。", "gemfa", "mfage", "mofa")}]},
        {"key": "days", "title": "何日いる？", "points": [
            {"h": "1日目", **t("自由広場から旧市街を歩き、アバノトゥバニの硫黄温泉へ。夜は川ぞいの散歩か、中心部で夕食。", "visas")},
            {"h": "2日目", **t("リケ公園からゴンドラでナリカラの丘へ。街の中心に戻って、ムタツミンダ公園へ上る。", "visas")},
            {"h": "3日目", **t("ムツヘタへ半日。乗合バンで45〜60分、2ラリ（約130円）。戻ったら、ドライブリッジの蚤の市とルスタヴェリ通り。", "wlday", "visas")},
            {"h": "4日目", **t("遠出をもう1つ。ワインの町シグナギは15ラリ（約940円）で約2〜2.5時間、山のカズベキは20ラリ（約1,250円）で約3〜4時間。", "wlsig", "wlkaz")}]},
        {"key": "transit", "title": "街の中の足", "points": [
            {"h": "地下鉄と市バス", **t("1回1ラリ（約60円）。地下鉄は毎日6〜24時、市バスは7〜24時。", "wltr")},
            {"h": "払いかた", **t("交通カード「メトロマネー」は2ラリ（約130円）で、90分以内の乗り継ぎは無料。銀行のカードやスマホをかざしても乗れて、1回約1.5ラリ（約90円）。1日券は3ラリ（約190円。1日20回までと書く案内がある）で、別の「トラベルカード」（2ラリ）に入れる。", "wltr", "apt")},
            {"h": "番号が4・5で始まるバス", **t("小型のバス。1ラリで、運転席の向かいの機械に、交通カードか銀行のカードをかざす。", "wltr")},
            {"h": "ロープウェイとケーブルカー", **t("リケ公園からナリカラの丘へは片道2.5ラリ（約160円）。ムタツミンダ公園へは、ルスタヴェリ通りからのロープウェイとチョンカゼ通りからのケーブルカーがあり、どちらも片道12ラリ（約750円）。", "wltr", "mdfun")},
            {"h": "歩くとき", **t("歩道は荒れた所が多い。横断歩道でも、車は歩行者に道をゆずらない。", "wvt")},
            {"h": "乗合バン", **t("整備の悪い車や荒い運転の人もいる。夜は避ける。", "mofa")}]},
        {"key": "pay", "title": "払いかたとチップ", "points": [
            t("通貨はラリ（GEL）。1ラリは約62.6円（2026年12月24日のジョージア国立銀行のレート）。", "nbg"),
            t("1日の予算の目安は、節約して80ラリ（約5,000円）、ふつうで200ラリ（約12,500円）。旅行会社の案内（2026年9月17日更新）の額で、飛行機と日帰りの代金は別。", "skpr"),
            t("両替所の売値と買値の差は、主な通貨で1%未満。", "wvt"),
            t("大きな町のレストランは、10%のサービス料を付けることが多い。品書きに書いていないこともあるので、聞いて確かめる。", "wvge"),
            t("30,000ラリ相当額以上の現金は、出入国のときに申告する。", "mofa")]},
        {"key": "sim", "title": "ネットと SIM", "points": [
            t("トビリシの空港に、携帯の会社の窓口がある。", "wvge"),
            t("出発前に、アプリで eSIM を設定することもできる。", "wvge"),
            t("宿・運転手・レストランとの連絡は、WhatsApp が多い。", "wvge")]},
        {"key": "safety", "title": "治安のコツ", "points": [
            {"h": "スリとひったくり", **t("スリは、子どもの物乞いが何人かで声をかけ、気を取られた隙に財布を抜き取る手口。ルスタヴェリ通り、シオニ大聖堂やメイダン広場の近くで起きている。声をかけられても、立ち止まらずに離れる。", "mofa")},
            t("ひったくりと路上強盗は、人けの少ない路地と夜に多い。かばんは前に抱え、明るく人の多い道を選ぶ。", "mofa"),
            {"h": "誘いと宿", **t("話しかけてきた人に誘われた店で、高額を請求される被害がある。ルスタヴェリ駅とアヴラバリ駅のまわりに多い。知らない店へは、誘われても行かない。", "mofa")},
            t("安いホステルでは、同じ部屋の客などに現金やパソコンを盗まれた例がある。貴重品を部屋に残さない。", "mofa"),
            {"h": "野犬と車", **t("野犬が多い。毎年、日本人の旅行者がかまれている。近づかず、触らない。", "mofa")},
            t("運転は荒く、信号を守らない車も多い。歩くときも、車に気をつける。", "mofa"),
            {"h": "観光客向けの店", **t("コテ・アフハジ通りのまわりの店は、観光客向けで、ほかの2倍以上の値と書かれている。", "wvt")}]},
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
        {"kind": "day", "label": "1日の目安（節約）", "local": "80", "yen": "5,000", "src": s("skpr", "nbg")},
        {"kind": "day", "label": "1日の目安（ふつう）", "local": "200", "yen": "12,500", "src": s("skpr", "nbg")},
        {"kind": "access", "label": "空港から市内への337番バス", "local": "1", "yen": "60", "src": s("apt", "nbg")},
        {"kind": "access", "label": "空港から市内への配車アプリ（Bolt）", "local": "25〜35", "yen": "1,560〜2,190", "src": s("skpr", "nbg")},
        {"kind": "move", "label": "地下鉄・市バス1回", "local": "1", "yen": "60", "src": s("wltr", "nbg")},
        {"kind": "move", "label": "地下鉄・市バスの1日券", "local": "3", "yen": "190", "src": s("wltr", "nbg")},
        {"kind": "move", "label": "リケ公園〜ナリカラの丘のゴンドラ（片道）", "local": "2.5", "yen": "160", "src": s("wltr", "nbg")},
        {"kind": "move", "label": "ムタツミンダ公園へ上る（片道）", "local": "12", "yen": "750", "src": s("wltr", "nbg")},
        {"kind": "move", "label": "ムツヘタへの乗合バン（片道）", "local": "2", "yen": "130", "src": s("wlday", "nbg")},
        {"kind": "move", "label": "シグナギへの乗合バン（片道）", "local": "15", "yen": "940", "src": s("wlsig", "nbg")},
        {"kind": "fee", "label": "国立植物園（大人）", "local": "4", "yen": "250", "src": s("skbot", "nbg")},
        {"kind": "fee", "label": "硫黄温泉の大衆浴場（5番浴場）", "local": "6〜10", "yen": "380〜630", "src": s("wlbath", "nbg")},
        {"kind": "fee", "label": "硫黄温泉の個室（5番浴場の安い部屋。1室1時間）", "local": "120", "yen": "7,500", "src": s("wlbath", "nbg")},
        {"kind": "food", "label": "ヒンカリ1個", "local": "1〜1.5", "yen": "60〜90", "src": s("skpr", "nbg")},
        {"kind": "food", "label": "アジャルリ・ハチャプリ（舟形）", "local": "10〜14", "yen": "630〜880", "src": s("skpr", "nbg")},
        {"kind": "food", "label": "カフェの昼ごはん", "local": "15〜25", "yen": "940〜1,560", "src": s("skpr", "nbg")},
        {"kind": "stay", "label": "ホステルのベッド1泊", "local": "25〜40", "yen": "1,560〜2,500", "src": s("skpr", "nbg")},
        {"kind": "stay", "label": "3つ星のホテル1泊", "local": "120〜200", "yen": "7,500〜12,500", "src": s("skpr", "nbg")}]},
    "packing": [
        # 保険の字は、ジョージアの3つの街（トビリシ・バトゥミ・カズベキ）で同じ
        {"key": "insurance", "text": "海外旅行の保険の証書。2026年1月1日から、旅行者は健康・傷害の保険に入ることが義務になった。補償は30,000ラリ以上で、滞在の全期間をカバーすること。"
                                     "証書は英語かジョージア語、紙か電子で見せる。医療機器は十分でなく、英語が通じる病院はほとんどない。", "src": s("gemfa", "mfage", "mofa")},
        {"key": "passport", "text": "パスポートを持っていく。日本の人は、ビザなしで1年まで滞在できる。", "src": s("mofa")},
        {"key": "coat", "text": "冬の上着。1月の平年の最高気温は6.9℃、最低は−0.6℃。", "src": s("tbl")},
        {"key": "boots", "text": "歩きやすい靴。旧市街とナリカラ要塞は坂が多く、歩道は荒れた所もある。", "src": s("wvt")},
        {"key": "bottle", "text": "水のボトル。水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。", "src": s("mofa")}],
    "climate": {"where": "トビリシ（1991〜2020年の平年値）", "src": s("tbl"), "months": [
        {"month": f"{i + 1}月", "high": h, "low": lo, "rain_mm": mm} for i, (h, lo, mm) in enumerate([
            (6.9, -0.6, 16.4), (8.4, 0.2, 18.2), (13.2, 4.0, 29.1), (18.6, 8.4, 63.8), (23.7, 13.2, 82.9), (28.5, 17.3, 84.0),
            (31.5, 20.4, 41.6), (31.9, 20.3, 39.4), (26.2, 15.9, 34.8), (20.0, 11.0, 46.3), (12.6, 4.7, 34.2), (8.1, 1.2, 20.8)])]},
    "emergency": {
        "numbers": [{"no": "112", "what": "警察・救急・消防", "src": s("mofa")}],
        "embassy": {"name": "在ジョージア日本国大使館", "exists": True, "address": "64b Ilia Chavchavadze Avenue, Tbilisi 0162（9階）",
                    "tel": "（国番号995）32-275-2111", "url": "https://www.ge.emb-japan.go.jp/itprtop_ja/index.html",
                    "text": "大使館は、トビリシにある。", "src": s("mofa"), "maps": maps_link.search("Embassy of Japan in Georgia", "Tbilisi")},
        "water": t("水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。", "mofa")},
    "holidays": t("祝日は1月1・2・7・19日、3月3・8日、4月9日、5月9・12・17・26日、8月28日、10月14日、11月23日と、復活祭の金曜から月曜（2027年は4月30日〜5月3日）。", "law", "hol27"),
    "time": {"text": "ジョージアは UTC+4 で、日本より5時間遅い。", "src": s("tbl")},
}

unknown = [
    {"what": "ドライブリッジの蚤の市がひらく時間", "why": "10〜17時と書くのは2023年1月26日更新の案内。2026年に確かめた案内（10月3日）は、毎日ひらくことだけを書いて時間が無い"},
    {"what": "ナリカラ要塞がいつ、どこまで開くか", "why": "2026年12月19日時点の案内（Madloba）は「一時閉鎖」と「一部が閉じていることがある」を並べて書く。TripLinkHub は日付なしで「上の要塞は閉鎖」。市の発表は、2023年11月の記事の「2025年6月に終わる予定」までしか見つからなかった"},
    {"what": "ムタツミンダ公園の公式の運賃", "why": "公式のサイト（park.ge）が開けなかった。12ラリは wander-lush（2026年10月21日更新）、10〜12ラリは Madloba（10月3日）"},
    {"what": "硫黄温泉の大衆浴場の女性の料金", "why": "wander-lush（2026年2月18日更新）は5番浴場を男性10・女性6ラリと書き、読んだ人の2023年の書き込みは男女とも10ラリ"},
    {"what": "ジョージア国立博物館の入館料と開館日", "why": "Wikivoyage の値段は2018年10月の更新。2024年以降の出どころが見つからなかった"},
    {"what": "店の品書きの値段", "why": "wander-lush は店ごとの品の名前だけを挙げ、値段を書いていない。店は品の名前だけを載せた（品書きの全部ではない）"},
    {"what": "店の営業時間といまも開いているか", "why": "wander-lush は2026年12月2日の更新だが、店の営業時間は載っていない。カフェ・ダフナは2か所の店がある（旧市街とドライブリッジのそば）。座標はドライブリッジのそばの店の点"},
    {"what": "アシ・ヒンカリの旧市街の店の座標", "why": "OpenStreetMap の点は「アシ・ヒンカリ」だが、住所がエルサレム広場かは、出どころで確かめていない。旧市街の店として載せた"},
    {"what": "カルチュラリウム・ハシェリア・ギオルゴビストヴェ・ゴビの座標", "why": "wander-lush は店の名前を挙げるが、OpenStreetMap で点が見つからず、店に入れていない。ほかの9軒は点が見つかった"},
    {"what": "デゼルテリ市場の営業時間", "why": "Wikivoyage の更新は2019年10月。営業時間の出どころが見つからなかった"},
    {"what": "ファブリカがいま開いているか", "why": "Wikivoyage の更新は2022年10月。2024年以降の出どころが見つからなかった"},
    {"what": "ガブリアゼ人形劇場の時計塔の仕組みと見られる時刻", "why": "出どころが、劇場の名前と住所（シャヴテリ通り13番）だけで、時計塔の説明を書いていない。見たいものの文は、劇場の紹介だけにした"},
    {"what": "ジョージアの年代記への行き方", "why": "Wikivoyage は景色と作りだけを書き、行き方が無い。トビリシ湖のそばの丘とだけ書いた"},
]

# ---------------------------------------------------------------- 行った（配信の facts から肉付け。品は骨組みのまま）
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


ROPE = "B-q2T09qPig"    # 06-16 ロープウェイで上まで行き、マザー・オブ・ジョージアを見た回
GARDEN = "tAzhhh0cZMg"  # 06-05 国立植物園と日本庭園を回った回
PEACE = "anL82TSPG4c"   # 06-28 平和橋・旧市街・メテヒ教会を歩いた回
HILL = "q30MlzefQ8c"    # 09-06 山頂の遊園地まで急坂を歩いて登った回
CHURCH = "P42mKwqpTLM"  # 09-08 チュルチヘラを初めて買った回
HACHA = "F7iiCj2EXXg"   # 08-29 焼きたてのハチャプリを食べた回

went(see, "botanical", [f"{GARDEN}@4360#price", f"{GARDEN}@4770#place", f"{GARDEN}@5140#fact", f"{GARDEN}@7650#place",
                        f"{GARDEN}@7810#quote", f"{GARDEN}@8150#place", f"{ROPE}@4840#fact"], f"{GARDEN}@7810#quote")
went(see, "kartlis", [f"{ROPE}@3700#place", f"{ROPE}@5530#place", f"{ROPE}@5620#fact"], f"{ROPE}@5530#place")
went(see, "metekhi", [f"{PEACE}@13000#place", f"{PEACE}@13300#place", f"{PEACE}@13420#move", f"{PEACE}@13780#place"],
     f"{PEACE}@13300#place")
went(see, "peace", [f"{PEACE}@9430#place", f"{PEACE}@9520#quote", f"{PEACE}@10320#fact"], f"{PEACE}@9520#quote")
went(see, "mtatsminda", [f"{HILL}@4350#move", f"{HILL}@4590#caution", f"{HILL}@6120#place", f"{HILL}@6300#place"], f"{HILL}@6300#place")
went(see, "tvtower", [f"{HILL}@6330#place"], f"{HILL}@6330#place")
went(see, "drybridge", ["woTaKTXvVSk@1185#fact", "woTaKTXvVSk@1270#fact", "woTaKTXvVSk@1400#fact", "woTaKTXvVSk@1450#fact"],
     "woTaKTXvVSk@1270#fact")

went(todos, "cable", [f"{ROPE}@3760#place", f"{ROPE}@3900#price", f"{ROPE}@4560#caution", f"{ROPE}@4650#place", f"{ROPE}@4780#move"],
     f"{ROPE}@4650#place")
went(todos, "oldtown", ["fSYAepSlDLI@4650#fact", "fSYAepSlDLI@4710#fact", f"{PEACE}@10770#caution", f"{PEACE}@10800#fact",
                        f"{PEACE}@10830#food"], "fSYAepSlDLI@4710#fact")
went(todos, "mtatsminda", [f"{HILL}@4350#move", f"{HILL}@4590#caution", f"{HILL}@6120#place", f"{HILL}@6480#caution"],
     f"{HILL}@6120#place")
went(todos, "food", [f"{HACHA}@9480#quote", f"{HACHA}@9510#food", f"{HACHA}@9570#quote"],
     f"{HACHA}@9480#quote")

went(eat_items, "khinkali", ["XvM9McCVK48@1810#place", "8FwBXXD97Ik@4740#place", "8FwBXXD97Ik@4860#food"], "XvM9McCVK48@1810#place")
went(eat_items, "shkmeruli", [f"{PEACE}@6040#price", f"{PEACE}@6180#food"], f"{PEACE}@6180#food")
went(eat_items, "churchkhela", [f"{CHURCH}@1770#fact", f"{CHURCH}@3720#fact", f"{CHURCH}@3840#food"], f"{CHURCH}@3840#food")

went(buy_items, "churchkhela", [f"{CHURCH}@2910#food", f"{CHURCH}@3360#food", f"{CHURCH}@4740#caution"], f"{CHURCH}@3360#food")


def own(key: str, text: str, ids: list) -> None:
    """基本情報の札に、行った人の話を1つ足す（出どころの無い、facts だけを持つ字。行った箱に入る）"""
    g = next(g for g in basics["guide"] if g["key"] == key)
    g["points"].append({"text": text, "facts": [fx(i) for i in ids]})


# 話は日付の順に置く（行った箱の頭の日付と場面は、いちばん上の話の日）
own("transit", "2025年7月26日に乗った22番のバスは、15分ほど遅れて来て、Googleマップとは違うルートを走りました。降車ボタンを押しても止まらず、見かねた人が運転手に声をかけてくれて、赤信号で降りました。",
    ["DEtaZ7dq2j4@220#move", "DEtaZ7dq2j4@270#caution"])
own("transit", "アルメニア行きのバスは、2026年4月8日に、アルメニアの旗があるオフィスで予約しました。2,500円ちょっとで、朝から夕方まで何便も出ています。"
               "国境をバスごと越えて、5時間ぐらいかかるらしいです。駅のまわりで乗り場を聞くと、人によって逆の方向を指されました。",
    ["Jlw1LU4mc10@4120#price", "Jlw1LU4mc10@3400#place", "Jlw1LU4mc10@3500#move", "Jlw1LU4mc10@3550#move", "Jlw1LU4mc10@3975#move",
     "Jlw1LU4mc10@2820#caution"])
own("transit", "バスは1回60円ぐらいでした。5から始まるバスは現金払いだと話していたのに、2026年9月1日に待っていた551番は、手を上げて乗って、クレジットカードで払えました。"
               "車内はめっちゃ狭くて結構揺れます。ドアは勝手に開かず、自分で開けました。",
    ["IGZMcJAIkyE@780#move", "Pnbi01M0t0I@1740#price", "IGZMcJAIkyE@280#caution", "IGZMcJAIkyE@480#move", "IGZMcJAIkyE@810#caution", "IGZMcJAIkyE@870#caution"])
own("pay", "財布を忘れた日も、クレジットカードで払えました。",
    ["P42mKwqpTLM@2700#caution"])
own("sim", "SIMは物理SIMで、月1,000円で使い放題です。5月26日の配信では、毎日のようにSIMが切れていました。",
    ["Ub1u-839v48@3600#fact", "Ub1u-839v48@3900#price", "Ub1u-839v48@3930#caution"])
own("safety", "2026年4月に野良犬に襲われて、本当に怖かったです。7月には、大きな野良犬がソーセージの匂いにつられて寄ってきました。"
              "夜は街灯の多い街中を歩いて、人通りの少ない所にはなるべく行かないようにしていました。",
    ["Jlw1LU4mc10@700#caution", "d8UwWnFhjwY@13200#caution", "Jlw1LU4mc10@650#caution"])
own("safety", "トビリシは事故が多く、毎日のように事故現場を見ました。人も多く明るく、犬も少ない道が、いちばん安心して散歩できるコースです。",
    ["tAzhhh0cZMg@2140#caution", "tAzhhh0cZMg@2380#caution", "yab3DX7lsRM@4140#move"])

# 払った額・見た額の話（お金の目安の表の下の箱）
basics["budget"]["note"] = {
    "text": "2026年4月に泊まっていたホステルは1泊500円で、2ヶ月住んでいました。同じ年の夏、マーケットのトマトは1kgで90円、りんごは1個30円ぐらいでした。"
            "店のハチャプリは6月に700円ぐらいで、高いと思いました。",
    "facts": [fx(i) for i in ("Jlw1LU4mc10@4850#stay", "K3Ox6Yf0LWc@4200#stay", "anL82TSPG4c@6040#price", "Pnbi01M0t0I@3090#price", "B-q2T09qPig@2480#price")]}


book = {
    "_meta": {
        "何か": "トビリシを「ガイドブック型の街の面」（/travel/georgia/tbilisi）にするための材料。首都（人口130万人超。Wikipedia）なので、数の下限は首都の表のまま。焼くのは python/guidebook_bake.py",
        "見張り": "python3 python/guide_book_check.py georgia/tbilisi（出どころの無い事実・座標の無い店・枠の外の座標）。マイマップの CSV も同じ道具が書く（--mymaps）",
        "出どころ": "事実を持つ欄には src（https と見た日）。座標は OpenStreetMap（Nominatim）。値段と「いまも」は2024年以降の出どころ（Wikivoyage の2023年以前の値段は unknown へ）。確かめきれないものは unknown へ",
        "行った": "行った街（2025-07〜2026-09）。行った箱は配信の facts から肉付けした（上の「行った」。品は骨組みのまま、facts から品を作らない）",
        "店": "店に結ぶ品は、wander-lush「The 50 Best Georgian Restaurants in Tbilisi Right Now」（2026年12月2日更新）が店ごとに挙げた品だけ。店のいまの品書きそのものではない（unknown に書いた）",
        "円": "円は100円＝1.5976ラリ・1ユーロ＝2.7608ラリ（2026年12月24日のジョージア国立銀行のレート。1ラリ＝約62.6円）で直し、10円で丸めた",
        "地図": "多角形（range.polygon）は、その地区に入っている目印の座標を囲んで外へ広げた、おおよその範囲。区の境ではない。ムツヘタ・シグナギ・ジョージアの年代記は見どころマップの外（矢印）",
        "rank": "見たいものの rank は、初めての人に向けた見どころの大きさ（1 が定番）",
        "選んだ問い": "どんな街の問いは、日本語の頁がトビリシを語る3つ。「硫黄温泉」（eurasia.travel・ほか）・「カルトリの母の記念碑」（eurasia.travel・ほか「母なるグルジア像」）。あわせて、名前の意味（Wikipedia）",
        "キャッチの手本": "型3の愛称「コーカサスの真珠」は、日本語の頁（見どころ・やること25選。2026年11月16日更新）の字。手本は「『東欧のパリ』と称えられた街」（ブカレスト）",
        "地区の名前": "日本語の頁（eurasia.travel・ほか）で一帯をそう呼んでいる名前だけ（旧市街・ルスタヴェリ通り・ムタツミンダ・チュグレティ・タートルレイク）。サメバ（アヴラバリ）は旧市街の範囲に入れた",
    },
    "city": {"key": "georgia/tbilisi", "name": "トビリシ", "town": "tbilisi",
             "local": {"text": "თბილისი", "lang": "ka", "roman": "Tbilisi", "src": s("o_town")}},
    "rate": {"text": "1ラリは約62.6円。ジョージアのラリ（GEL）は変動相場で、円は100円＝1.5976ラリ・1ユーロ＝2.7608ラリ（2026年12月24日のジョージア国立銀行のレート）で直した。",
             "src": s("nbg"), "unit": "ラリ", "eur_local": 2.7608, "eur_jpy": 172.81, "date": "2026-12-24"},
    "cover": {"catch": catch, "photo": photo("narikala", "丘の上に残るナリカラ要塞の城壁と旧市街")},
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
        "何か": "トビリシのガイドブックの面（/travel/georgia/tbilisi）の組み立て。材料（guidebook.json）にあるのは事実で、ここにあるのは選びかたと並べかただけ。焼くのは python/guidebook_bake.py",
        "行った": "行った街。話（story）は facts の行をつないだあやとの一人称（docs/guide-blog.md）で、記事のある品は要約だけ（article）。カードはその日のあやと島カードが無いので付けていない。一言は節に1つ",
        "どんな街": "問いは日本語の頁がトビリシを語る3つ（材料の about.why_src）。前の街の問いを写していない",
        "題": "「トビリシ観光ガイド」が頭（docs/island-misses.md #332・#333）",
    },
    "title": "トビリシ観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜ジョージア",
    "description": {"text": "ジョージアの首都トビリシの観光ガイド。空港から市内はバスで1ラリ（約60円）、世界遺産のムツヘタへは乗合バンで45〜60分。何日いるか、1日の予算、硫黄温泉の値段、治安、食べたいものまで。",
                    "facts": []},
    "persona": [
        "コーカサスを周る20〜30代の個人旅行者。トビリシに何日いて何を見るか、日帰りでどこへ行くか決めかねている（いちばん大事な読み手）",
        "ナリカラ要塞・旧市街・硫黄温泉を、安く効率よく回りたい人",
        "ジョージア料理（ヒンカリ・ハチャプリ）の店を探している人",
    ],
    "terms": ["トビリシ 観光", "トビリシ 見どころ", "トビリシ 地図", "トビリシ グルメ", "トビリシ ムツヘタ 日帰り"],
    "published": "2026-12-11",
    "cover": {"catch": 0},
    "cards": {},
    "say": {"see": "peace", "todo": "food"},
    "items": {
        "todo/cable": {"story": {"text": "ロープウェイ乗り場は、45人ぐらい並んでいて、ディズニーランド並みの混みようでした。払ったのは350円。150円ぐらいと思っていたのに、謎のカードも買わされました。"
                                         "極度の高所恐怖症なのでゴンドラは結構怖かったのですが、上からは赤い屋根の街が真下に見えました。",
                                 "facts": ["B-q2T09qPig@3760#place", "B-q2T09qPig@3900#price", "B-q2T09qPig@4270#price", "B-q2T09qPig@4560#caution", "B-q2T09qPig@4650#place"]},
                       "article": "ropeway"},
        "see/kartlis": {"story": {"text": "自由の女神像のような、マザー・オブ・ジョージア。大きいのですが、見えるのは後ろ姿だけで、正面を見るにはドローン撮影が必要みたいです。"
                                          "像の奥の教会まで行ってみると、行き止まりでした。",
                                  "facts": ["B-q2T09qPig@3700#place", "B-q2T09qPig@5530#place", "B-q2T09qPig@5620#fact"]},
                        "article": "ropeway"},
        "see/botanical": {"story": {"text": "入場は200円。200円なら満喫しようと思い、地図の番号を見て、滝（5番）と日本庭園（26番）を回ることにしました。"
                                            "日本庭園は、めっちゃ日本っぽかったです。",
                                    "facts": ["tAzhhh0cZMg@4360#price", "tAzhhh0cZMg@4770#place", "tAzhhh0cZMg@7650#place", "tAzhhh0cZMg@7810#quote"]},
                          "article": "botanical"},
        "see/metekhi": {"story": {"text": "坂を登れば着くと思って、坂を登って向かいました。教会の前からは、ロープウェイとマザー・オブ・ジョージアが見えます。"
                                          "中は撮影禁止で撮れませんでしたが、景色はよかったです。",
                                  "facts": ["anL82TSPG4c@13420#move", "anL82TSPG4c@13300#place", "anL82TSPG4c@13780#place"]}},
        "see/peace": {"story": {"text": "平和橋は、毎日の散歩ルートです。夜はオレンジのライトアップに、白い光がほんのり混じっていて、きれいでした。"
                                        "橋の中は涼しく風も吹いて、新大阪駅のガラス張りの天井に似ています。",
                                "facts": ["anL82TSPG4c@9430#place", "anL82TSPG4c@10320#fact"]}},
        "see/mtatsminda": {"story": {"text": "山頂までは、急坂を歩いて登ることにしました。頭が痛くなって、休憩しながらでした。"
                                             "上の遊園地には、バケツから水が落ちるプールとペンギンがありました。",
                                     "facts": ["q30MlzefQ8c@4350#move", "q30MlzefQ8c@4590#caution", "q30MlzefQ8c@6300#place"]},
                           "article": "hill"},
        "see/tvtower": {"story": {"text": "配信ではジョージアで一番の観光名所として、東京タワーだと紹介してきた塔です。"
                                          "遊園地の中に立っていて、下から見たのは、この日が初めてでした。",
                                  "facts": ["NCb2zLT5s2A@1560#place", "q30MlzefQ8c@6330#place"]}},
        "see/drybridge": {"story": {"text": "絵の蚤の市で、ザクロの絵を見て感動しました。観光地では、ChatGPTで描いたような絵が高く売られているのをよく見ますが、"
                                            "ここの絵はちゃんと描いてあって、心に刺さります。どの絵も欲しいのに、飾る家がありません。パリのモンマルトルの丘より感動しました。",
                                    "facts": ["woTaKTXvVSk@1185#fact", "woTaKTXvVSk@1270#fact", "woTaKTXvVSk@1400#fact", "woTaKTXvVSk@1450#fact"]}},
        "todo/oldtown": {"story": {"text": "旧市街は、建物がかなり古く、店はお土産屋とジョージア料理屋が多めでした。6月28日に歩いたテラス街は高めで、キャッチも多め。"
                                           "夜は客引きがいなくなって、雰囲気だけが残るので、夜に行くのが好きです。寿司のような店より、ジョージア料理のほうがおいしいと思います。",
                                   "facts": ["fSYAepSlDLI@4650#fact", "fSYAepSlDLI@4710#fact", "anL82TSPG4c@10770#caution", "anL82TSPG4c@10800#fact", "anL82TSPG4c@10830#food"]}},
        "todo/mtatsminda": {"story": {"text": "展望デッキを見つけて、深夜3時の花火はここから見ると決めました。ところが、遊園地で道草を食いすぎて、時間がなくなって焦りました。",
                                      "facts": ["q30MlzefQ8c@6120#place", "q30MlzefQ8c@6480#caution"]},
                            "article": "hill"},
        "todo/food": {"story": {"text": "焼きたてのチーズのハチャプリは、顔ぐらいの大きさ。チーズがトロトロに溶けていました。"
                                        "ほかの店のハチャプリは、2025年7月に800円や1,100円、2026年6月に700円ぐらいで、高いと思いました。",
                                "facts": ["F7iiCj2EXXg@9480#quote", "F7iiCj2EXXg@9510#food", "F7iiCj2EXXg@9570#quote", "DEtaZ7dq2j4@2670#price", "DEtaZ7dq2j4@3240#price", "anL82TSPG4c@6040#price"]}},
        "eat/khinkali": {"story": {"text": "ヒンカリ屋の前を通ると、おばちゃんが生地をこねているのが見えました。7月19日に見つけた専門店は、ポスターに描かれている店でした。"
                                           "ただ、食べたことのあるヒンカリは、肉があまりおいしくないと感じました。",
                                   "facts": ["XvM9McCVK48@1810#place", "8FwBXXD97Ik@4740#place", "8FwBXXD97Ik@4860#food"]}},
        "eat/shkmeruli": {"story": {"text": "ハチャプリは700円ぐらいで高いので、私ならシュクメルリにします。",
                                    "facts": ["anL82TSPG4c@6040#price", "anL82TSPG4c@6180#food"]}},
        "eat/churchkhela": {"story": {"text": "ナッツの入ったグミを、糸で吊るしたもの。値段が高く、現地の人が食べるのも見たことがなくて、観光用の菓子だと思っていました。"
                                              "ジョージアに1年住んでいて、1回も食べていませんでした。",
                                      "facts": ["P42mKwqpTLM@3840#food", "P42mKwqpTLM@1770#fact", "P42mKwqpTLM@3720#fact"]}},
        "buy/churchkhela": {"story": {"text": "いちばん黒いチュルチヘラを、試しに買いました。びっくりするおいしさはなく、ナッツにブドウゼリーをまとわせたような、材料どおりの味です。"
                                              "買って10分で折れましたが、紐でつながっているので落ちはしません。",
                                      "facts": ["P42mKwqpTLM@2910#food", "P42mKwqpTLM@3360#food", "P42mKwqpTLM@4740#caution"]}},
    },
    "about": {"name": {"q": "なぜ「暖かい場所」？", "icon": "hotspring"}, "falcon": {"q": "ハヤブサが都を決めた？", "icon": "bird"},
              "mother": {"q": "カルトリの母が持つものは？", "icon": "statue"}},
    "areas": {"old": {"color": "#ffd98a", "plan": [2, 3, 2]}, "rustaveli": {"color": "#ffc4d2", "plan": [2, 2, 2]},
              "mtatsminda": {"color": "#d9ccf5", "plan": [1, 2, 1]}, "chugureti": {"color": "#bfe3d0", "plan": [2, 1, 2]},
              "turtle": {"color": "#bcd9f2", "plan": [1, 1, 1]}},
    "summary": {
        "access": {"icon": "bus", "value": "市バスで1ラリ", "lead": "空港から337番。約60円"},
        "days": {"icon": "suitcase", "value": "2〜4日", "lead": "街だけなら2日"},
        "budget": {"icon": "wallet", "value": "1日 80ラリ〜", "lead": "約5,000円。飛行機は別"},
        "safety": {"icon": "key", "value": "スリに注意", "lead": "旧市街とルスタヴェリ通り"},
    },
    "guides": {
        "airport": {"icon": "plane", "lead": "空港から市バス1ラリ、配車アプリ25〜35ラリ"},
        "days": {"icon": "suitcase", "lead": "街で2日、日帰りを足して4日"},
        "transit": {"icon": "tram", "lead": "地下鉄もバスも1ラリ。銀行のカードでも乗れる"},
        "pay": {"icon": "currency", "lead": "通貨はラリ。両替の差は小さい"},
        "sim": {"icon": "sim", "lead": "eSIM を出発前に。連絡は WhatsApp"},
        "safety": {"icon": "key", "lead": "スリと料金トラブルと野犬に気をつける"},
        "phrases": {"icon": "phrase"},
    },
    "season": {"lead": "歩きやすいのは5〜6月と9〜10月"},
    "pack": {"passport": "passport", "coat": "jacket", "boots": "shoes", "bottle": "bottle", "insurance": "firstaid"},
}
