"""バトゥミの材料（guidebook.json）と組み立て（compose.json）の台本。

    python3 python/guide_book_build.py build georgia/batumi           # 書く
    python3 python/guide_book_build.py build georgia/batumi --check   # 台本と JSON が同じか

道具（`s` `t` `loc` `osm` `at` `maps` `photo` `store` `lm` `todo` `dish`）は `python/guide_book_build.py` が入れる。
座標は同じ置き場の `geo.json`、借りた写真の欄は `photos.json`（どちらも同じ道具の `geo` `photo` で足す）。
**JSON を手で直さない。** ここを直して build する。

バトゥミは人口が10万人を超える街（Wikipedia の2026年の値で24万6千人あまり）。数の下限は表のとおり。
日帰りの遠出（ゴニオ・植物園・マフンツェティ・ムティララ・ペトラ要塞・コブレティ）は `cities.json` の batumi の `trips` と枠で持つ。
行った箱は台本の末尾の `went`（行った担当。#1536）が足す。
店に結ぶ品は、2026年12月11日に見た Wolt の各店の品書きに載っている品だけ。店の座標は Wolt の店の頁が持つ緯度経度。
"""

import json
import sys

sys.path.insert(0, str(ROOT / "python"))
import maps_link  # noqa: E402（地図の検索リンクを組むのは maps_link 1か所）

SEEN = "2026-12-11"
SEEN2 = "2026-12-24"   # 運賃・入場料・保険・噴水を見直した日（下の NEW の出どころ）
TOWN = "batumi"
MAPS_AREA = "Batumi"
# 日帰りの町の、地図の検索語に足す名前（鍵は cities.json の trips）
TRIP_AREAS = {"gonio": "Gonio", "botanical": "Mtsvane Kontskhi", "makhuntseti": "Makhuntseti", "mtirala": "Mtirala",
              "petra": "Tsikhisdziri", "kobuleti": "Kobuleti"}
DISH_LOCAL_SRC = "gcuis"


def mq(q):
    """Google の札の名前そのままで探す（街の名前を足さない）。足すと一覧（Results）になる所だけ使う（2026-12-11 に EC2 の Chrome で開いて確かめた）"""
    return maps_link.search(q, "")

SRC = {
    "wvb": ("Wikivoyage「Batumi」", "https://en.wikivoyage.org/wiki/Batumi"),
    "wvge": ("Wikivoyage「Georgia」", "https://en.wikivoyage.org/wiki/Georgia_(country)"),
    "wvph": ("Wikivoyage「Georgian phrasebook」", "https://en.wikivoyage.org/wiki/Georgian_phrasebook"),
    "bwp": ("Wikipedia「Batumi」", "https://en.wikipedia.org/wiki/Batumi"),
    "alph": ("Wikipedia「Alphabetic Tower」", "https://en.wikipedia.org/wiki/Alphabetic_Tower"),
    "alno": ("Wikipedia「Ali and Nino (sculpture)」", "https://en.wikipedia.org/wiki/Ali_and_Nino_(sculpture)"),
    "medw": ("Wikipedia「Statue of Medea」", "https://en.wikipedia.org/wiki/Statue_of_Medea"),
    "cath": ("Wikipedia「Batumi Cathedral of the Mother of God」", "https://en.wikipedia.org/wiki/Batumi_Cathedral_of_the_Mother_of_God"),
    "mosq": ("Wikipedia「Batumi Mosque」", "https://en.wikipedia.org/wiki/Batumi_Mosque"),
    "syna": ("Wikipedia「Batumi Synagogue」", "https://en.wikipedia.org/wiki/Batumi_Synagogue"),
    "bbg": ("Wikipedia「Batumi Botanical Garden」", "https://en.wikipedia.org/wiki/Batumi_Botanical_Garden"),
    "mtir": ("Wikipedia「Mtirala National Park」", "https://en.wikipedia.org/wiki/Mtirala_National_Park"),
    "gon": ("Wikipedia「Gonio (fortress)」", "https://en.wikipedia.org/wiki/Gonio_(fortress)"),
    "kob": ("Wikipedia「Kobuleti」", "https://en.wikipedia.org/wiki/Kobuleti"),
    "tsik": ("Wikipedia「Tsikhisdziri, Kobuleti Municipality」", "https://en.wikipedia.org/wiki/Tsikhisdziri,_Kobuleti_Municipality"),
    "seap": ("Wikipedia「Batumi Seaport」", "https://en.wikipedia.org/wiki/Batumi_Seaport"),
    "vb": ("Visit Batumi「Batumi Boulevard」", "https://visitbatumi.com/en/blog/Batumi-Boulevard"),
    "glh": ("ジョージア国家観光局（georgia.travel）「Batumi lighthouse」", "https://georgia.travel/batumi-lighthouse"),
    "gcuis": ("Wikipedia「Georgian cuisine」", "https://en.wikipedia.org/wiki/Georgian_cuisine"),
    "khach": ("Wikipedia「Khachapuri」", "https://en.wikipedia.org/wiki/Khachapuri"),
    "khink": ("Wikipedia「Khinkali」", "https://en.wikipedia.org/wiki/Khinkali"),
    "tripm": ("Trip.com「5月のジョージア：バトゥミ＆トビリシ」", "https://jp.trip.com/moments/detail/batumi-20813-143629873/"),
    "fort": ("フォートラベル「バトゥミのおすすめ観光スポット クチコミ人気ランキング」", "https://4travel.jp/overseas/area/europe/georgia/batumi_ge/kankospot"),
    "wda": ("Wolt「Dzveli Ambari」（バトゥミ）", "https://wolt.com/en/geo/batumi/restaurant/dzveli-ambari"),
    "wal": ("Wolt「Alaverdi」（バトゥミ）", "https://wolt.com/en/geo/batumi/restaurant/alaverdi1"),
    "wsu": ("Wolt「Restaurant Supra」（バトゥミ）", "https://wolt.com/en/geo/batumi/restaurant/restaurant-supra"),
    "wkh": ("Wolt「Khinkali House N1」（バトゥミ）", "https://wolt.com/en/geo/batumi/restaurant/khinkali-house-n1"),
    "wsh": ("Wolt「Shumeruli Restaurant Batumi」", "https://wolt.com/en/geo/batumi/restaurant/shumeruli"),
    "wki": ("Wolt「Kiziki Batumi」", "https://wolt.com/en/geo/batumi/restaurant/kiziki-batumi"),
    "wti": ("Wolt「Restaurant Tiflis」（バトゥミ）", "https://wolt.com/en/geo/batumi/restaurant/restaurant-tiflis"),
    "whg": ("Wolt「Hot Grill Shawarma」（バトゥミ）", "https://wolt.com/en/geo/batumi/restaurant/hot-grill-shawarma"),
    "wka": ("Wolt「Kakoia's Sakababe」（バトゥミ）", "https://wolt.com/en/geo/batumi/restaurant/kakoia-s-sakababe"),
    "wgw": ("Wolt「Goodwill Batumi」（品ぞろえの分類）", "https://wolt.com/en/geo/batumi/venue/goodwill-batumi"),
    "wcf": ("Wolt「Carrefour Batumi」（品ぞろえの分類）", "https://wolt.com/en/geo/batumi/venue/carrefour-batumi"),
    "wsp": ("Wolt「SPAR Gorgiladze」（品ぞろえ）", "https://wolt.com/en/geo/batumi/venue/spar-gorgiladze"),
    "wmg": ("Wolt「Magniti Batumi Pushkini」（品ぞろえの分類）", "https://wolt.com/en/geo/batumi/venue/magniti-pushkini"),
    "mofa": ("外務省 海外安全ホームページ（ジョージア 安全対策基礎データ。2024年9月10日更新）",
             "https://www.anzen.mofa.go.jp/info/pcsafetymeasure_200.html"),
    "nbg": ("ジョージア国立銀行の為替レート（2026年12月24日）", "https://nbg.gov.ge/en/monetary-policy/currency"),
}
# 2026-12-24 に開いて確かめた出どころ
NEW = {
    "gtoday": ("Georgia Today「Tbilisi–Batumi Train Time Cut to Four Hours」（2026年8月6日）",
               "https://georgiatoday.ge/georgian-railway-ceo-abashidze-tbilisi-batumi-train-time-cut-to-four-hours/"),
    "rail": ("ジョージア鉄道「Passenger Traffic」", "https://www.railway.ge/en/passenger-traffic/"),
    "wltrain": ("Wander-Lush「Tbilisi to Batumi」（2026年8月2日更新）", "https://wander-lush.org/tbilisi-to-batumi-train-bus/"),
    "wlair": ("Wander-Lush「Batumi Airport to City Centre」（2026年10月13日更新）", "https://wander-lush.org/batumi-airport-to-city-centre/"),
    "wldo": ("Wander-Lush「Things to Do in Batumi」（2026年2月7日更新）", "https://wander-lush.org/things-to-do-in-batumi-georgia/"),
    "wlbot": ("Wander-Lush「Batumi Botanical Garden」（2026年2月7日更新）", "https://wander-lush.org/batumi-botanical-garden/"),
    "loud": ("Loudavým krokem「バトゥミ旅行ガイド」（2026年11月18日更新）", "https://loudavymkrokem.cz/ja/batumi-georgia-travel-guide/"),
    "madl": ("Madloba「Batumi public transport fares」（2026年10月2日確認）",
             "https://madloba.info/en/faq/city-transport-and-parking/batumi-public-transport-fares/"),
    "bus": ("バトゥミ国際空港「Bus」", "https://batumiairport.com/en-EN/to-from-the-airport/page/bus"),
    "vtr": ("アジャラ観光局（Visit Ajara）「Travel to Ajara」", "https://visitajara.com/en/travel-ajara"),
    "vinfo": ("アジャラ観光局（Visit Ajara）「Useful information」", "https://visitajara.com/en/useful-information"),
    "vbot": ("アジャラ観光局（Visit Ajara）「Batumi Botanical Garden」", "https://visitajara.com/en/sights/3"),
    "vgon": ("アジャラ観光局（Visit Ajara）「Gonio Apsaros Fortress」", "https://visitajara.com/en/sights/189"),
    "vpet": ("アジャラ観光局（Visit Ajara）「Petra Castle」", "https://visitajara.com/en/sights/45"),
    "valp": ("アジャラ観光局（Visit Ajara）「Alphabetic Tower」", "https://visitajara.com/en/sights/197"),
    "vfou": ("アジャラ観光局（Visit Ajara）「Dancing Fountains (Old Boulevard)」", "https://visitajara.com/en/sights/170"),
    "vard": ("アジャラ観光局（Visit Ajara）「Dancing Fountains (New Boulevard)」", "https://visitajara.com/en/sights/171"),
    "vpia": ("アジャラ観光局（Visit Ajara）「Piazza」", "https://visitajara.com/en/sights/142"),
    "vargo": ("アジャラ観光局（Visit Ajara）「Cable car Argo」", "https://visitajara.com/en/entertainments/128"),
    "argo": ("アルゴ・ケーブルカー公式「FAQ」", "https://argo-batumi.ge/en/faq"),
    "gtfou": ("ジョージア国家観光局（georgia.travel）「Dancing fountains」",
              "https://georgia.travel/family-attractions/dancing-fountains-a-landmark-of-batumi"),
    "gemfa": ("ジョージア外務省（在スロベニア大使館）「Travel insurance」", "https://slovenia.mfa.gov.ge/en/samogzauro_dazgveva"),
    "mfage": ("ジョージア外務省（在スイス大使館）「入国する旅行者の保険の義務」（2026年1月15日）",
              "https://switzerland.mfa.gov.ge/en/news/370174-saqartveloshi-mogzaurobis-msurvelta-sakuradghebod"),
    "pbs": ("PB Services「Georgia's 2027 Working Calendar」", "https://pbservices.ge/blog/georgias-2027-working-calendar/"),
}
SRC.update(NEW)

# 現地の名前の出どころ（OpenStreetMap の点の名前）
_GEO = json.load(open(HERE / "geo.json", encoding="utf-8"))
for _k, _v in _GEO.items():
    SRC["o_" + _k] = (f"OpenStreetMap「{_v['name']}」", _v["osm"])

_s, _at = s, at


def s(*keys: str) -> list:
    """出どころ。12月24日に見直したものは、見た日もその日にする（道具の `s` は、どれも SEEN にする）"""
    return [{**x, "seen": SEEN2} if k in NEW or k == "o_fountain" else x for k, x in zip(keys, _s(*keys))]


def t(text: str, *keys: str) -> dict:
    return {"text": text, "src": s(*keys)}


def loc(text: str, roman: str, *keys: str) -> dict:
    return {"text": text, "roman": roman, "src": s(*keys)}


def at(k: str) -> dict:
    x = _at(k)
    return {**x, "coord_src": s("o_fountain")} if k == "fountain" else x


def info(label: str, text: str, *keys: str) -> dict:
    return {"label": label, "text": text, "src": s(*keys)}


def wstore(key, name, local, area, lat, lon, wk, why, why_src):
    """店。座標は Wolt の店の頁の緯度経度（OpenStreetMap で見つからない店）"""
    return {"key": key, "name": name, "local": local, "area": area, "lat": lat, "lon": lon, "coord_src": s(wk),
            "why": {"text": why, "src": why_src}, "went": False, "maps": maps(local)}


STORES = {
    "dzveli": wstore("dzveli", "ドヴェリ・アンバリ（ジョージア料理と串焼き）", "Dzveli Ambari", "park", 41.635572, 41.615973, "wda",
                     "ジョージア料理と串焼きの店（Tbel-Abuseridze 通り）。Wolt の品書きにアジャルリ・ハチャプリ・イメルリ・ハチャプリ・メグルリ・ハチャプリ、"
                     "ヒンカリ（牛・きのこ・じゃがいも・チーズ）、ロビオ、ロビアニ、オジャフリ、クパティ、串焼き（BBQ。鶏・豚・子牛）、ハルチョ、チヒルトマ、シュクメルリ、チヴィシタリ、"
                     "なすのくるみ添え。", s("wda")),
    "alaverdi": wstore("alaverdi", "アラヴェルディ（ジョージア料理）", "Alaverdi", "medea", 41.648718, 41.639645, "wal",
                       "ガムサフルディア通りのジョージア料理の店。Wolt の品書きにアジャルリ・メグルリ・イメルリ・ラズリのハチャプリ、クブダリ、ヒンカリ、"
                       "プハリ、なすのくるみ添え、ロビアニ、チヒルトマ、ハルチョ、子牛のチャカプリ（季節）、チヴィシタリ、ムチャディ。", s("wal")),
    "supra": wstore("supra", "スプラ（ジョージア料理）", "Restaurant Supra", "medea", 41.644957, 41.629971, "wsu",
                    "アバシゼ通りのジョージア料理の店。Wolt の品書きにアジャルリ・イメルリのハチャプリ、ヒンカリ、豚と鶏のムツヴァディ、ジョージア風とクタイシ風のカバビ、"
                    "プハリ、チヒルトマ、タルフナのレモネード、トケマリ、アジカ。", s("wsu")),
    "khinkalihouse": wstore("khinkalihouse", "ヒンカリ・ハウス N1", "Khinkali House N1", "medea", 41.649331, 41.630611, "wkh",
                            "5月26日通りのヒンカリの店。Wolt の品書きに、牛・町風・山風・チーズ・きのこのヒンカリ、イメルリとメグルリのハチャプリ、ロビアニ、ムツヴァディ、"
                            "ハルチョ、チヒルトマ、トケマリ、アジカ、カズベギのレモネード。", s("wkh")),
    "shumeruli": wstore("shumeruli", "シュメルリ（ジョージア料理）", "Shumeruli", "medea", 41.643927, 41.642059, "wsh",
                        "プーシキン通りのジョージア料理の店。Wolt の品書きにヒンカリ（牛・きのこ・町風）、ムツヴァディ（豚・鶏）、チヒルトマ、なすのくるみ添え、"
                        "ジョージアのレモネード（ザンドゥケリ）。", s("wsh")),
    "kiziki": wstore("kiziki", "キジキ（ジョージア料理）", "Kiziki Batumi", "medea", 41.644296, 41.632101, "wki",
                     "メリキシヴィリ通りのジョージア料理の店。Wolt の品書きにヒンカリ（町風・きのこ・チーズ）、サメポ・ハチャプリ、メグルリ・ハチャプリ、チャホフビリ、"
                     "チヒルトマ、ロビオ、トルマ。", s("wki")),
    "tiflis": wstore("tiflis", "ティフリス（ジョージア料理）", "Restaurant Tiflis", "medea", 41.644642, 41.629699, "wti",
                     "ガルガサリ通りのジョージア料理の店。Wolt の品書きにアジャルリ・イメルリ・メグルリ・ラズリのハチャプリ、グルリのガヴェジ（パイ）、ロビアニ、"
                     "チヴィシタリ、ヒンカリ（10個と20個）。", s("wti")),
    "hotgrill": wstore("hotgrill", "ホット・グリル・シャワルマ", "Hot Grill Shawarma", "medea", 41.644022, 41.628222, "whg",
                       "ガルガサリ通りのシャワルマの店。Wolt の品書きに鶏・韓国風・きのこ・チーズ・えびのシャワルマ、鶏と豚のシャシリク、トケマリ。", s("whg")),
    "kakoia": wstore("kakoia", "カコイアのサカバベ（カバビの店）", "Kakoia's Sakababe", "park", 41.635459, 41.615602, "wka",
                     "Tbel-Abuseridze 通りのカバビの店。Wolt の品書きに、カバビの標準コンボと大きなコンボ、きゅうりとトマトのサラダ、パン。", s("wka")),
}

STORES["goodwill"] = wstore("goodwill", "グッドウィル（スーパー）", "Goodwill Batumi", "park", 41.643317, 41.619882, "wgw",
                            "ガルギラゼ通りのスーパー。Wolt の品ぞろえの分類に「チュルチヘラとトクラピ」がある。", s("wgw"))
STORES["carrefour"] = wstore("carrefour", "カルフール（スーパー）", "Carrefour Batumi", "park", 41.637543, 41.619909, "wcf",
                             "Tbel-Abuseridze 通りのスーパー。Wolt の品ぞろえの分類に「ドライフルーツ、チュルチヘラ」がある。", s("wcf"))
STORES["spar"] = wstore("spar", "スパー（スーパー）", "SPAR Gorgiladze", "park", 41.645056, 41.625866, "wsp",
                        "ガルギラゼ通りのスーパー。Wolt に、ボルジョミの水（1リットル）と、トケマリのソースが載る。", s("wsp"))
STORES["magniti"] = wstore("magniti", "マグニティ（スーパー）", "Magniti Batumi Pushkini", "medea", 41.640036, 41.628201, "wmg",
                           "プーシキン通りのスーパー。Wolt の品ぞろえの分類に「ケチャップとトケマリ」「アジカとマスタード」がある。", s("wmg"))

# ------------------------------------------------------------------ 見たいもの
see = [
    {"key": "europe", "town": "batumi", "name": "ヨーロッパ広場", "local": loc("ევროპის მოედანი", "Evropis moedani", "o_europe"),
     "rank": 1, "what": t("街なかの広場。コルキスの王女メデアの像が建つ。", "medw", "bwp"),
     "went": False, **at("europe"), "info": [],
     "maps": maps("Europe Square"), "links": {"todo": ["fountain"]},
     "photo": photo("europe", "バトゥミのヨーロッパ広場")},
    {"key": "medea", "town": "batumi", "name": "メデア像", "local": loc("მედეას ქანდაკება", "Medeas kandakeba", "o_medea"),
     "rank": 2, "what": t("コルキスの王女メデアが黄金の羊の毛皮を掲げる像。ジョージアの建築家・彫刻家ダヴィト・フマラゼの作で、2007年7月6日に除幕された。", "medw"),
     "went": False, **at("medea"), "info": [], "maps": maps("Medea Statue"),
     "photo": photo("medea", "ヨーロッパ広場とメデア像（バトゥミ）")},
    {"key": "boulevard", "town": "batumi", "name": "バトゥミ大通り（海沿いの遊歩道）", "local": loc("ბათუმის ბულვარი", "Batumis bulvari", "o_boulevard"),
     "rank": 1, "what": t("海岸ぞいに続く長さ約7kmの遊歩道。自転車道があり、ビーチと、浜にも内陸側にもレストランとバーが並ぶ。", "vb", "wvb"),
     "went": False, **at("boulevard"),
     "info": [info("浜", "砂浜ではなく、石と小石の浜", "loud", "wldo"),
              {"label": "注意", "text": "安全な地域とされるが、スリに気をつける", "src": s("wvb")}],
     "maps": mq("Batumi Boulevard Park"), "links": {"todo": ["boulevard"]},
     "photo": photo("boulevard", "並木と遊歩道が続くバトゥミ大通り")},
    {"key": "alphabetic", "town": "batumi", "name": "アルファベットタワー", "local": loc("ანბანის კოშკი", "Anbanis k'osh'ki", "o_alphabetic"),
     "rank": 1, "what": t("高さ130mの塔。DNAの二重らせんの形に、ジョージア文字33字（1字4m、アルミ製）を2本の帯で並べた。真ん中に頂上へ上るエレベーターがあり、てっぺんに銀の大きな球がある。", "alph"),
     "went": False, **at("alphabetic"),
     "info": [info("入場", "5〜20ラリ（約310〜1,250円）", "valp", "nbg"), info("時間", "10〜24時", "valp")],
     "maps": maps("Alphabetic Tower"),
     "photo": photo("alphabetic", "ジョージア文字を並べた、らせん形のアルファベットタワー")},
    {"key": "alinino", "town": "batumi", "name": "アリとニノの像", "local": loc("ნინო და ალი", "Nino da Ali", "o_alinino"),
     "rank": 1, "what": t("海辺に立つ、タマル・クヴェシタゼの動く像（2010年設置）。毎日19時から2人の像が歩み寄り、ネオンで照らされ、すれ違って、触れ合わない。約10分。", "alno"),
     "went": False, **at("alinino"), "info": [], "maps": maps("Ali and Nino statue"), "links": {"todo": ["alinino"]},
     "photo": photo("alinino", "海辺に立つ、アリとニノの像")},
    {"key": "fountain", "town": "batumi", "name": "音楽噴水（踊る噴水）", "local": loc("მოცეკვავე შადრევანი", "Motsekvave shadrevani", "o_fountain"),
     "rank": 2, "what": t("海ぞいの古い大通りの、中央の入口にある。夜、音楽に合わせて噴水が動く。新しい大通りのアルダガニ湖にも、別の踊る噴水がある。ジョージア国家観光局の案内は、ヨーロッパ広場にも踊る噴水があると書いている。", "vfou", "vard", "gtfou", "wvb"),
     "went": False, **at("fountain"),
     "info": [info("時間", "アジャラ観光局の案内は20〜23時。ジョージア国家観光局の案内は21時〜翌2時で、1時間ごとに約30分", "vfou", "gtfou")],
     "maps": mq("Dancing Fountains Old Boulevard Batumi"), "links": {"todo": ["fountain"]},
     "photo": photo("fountain", "夜に光る、バトゥミの踊る噴水")},
    {"key": "cablecar", "town": "batumi", "name": "アルゴ・ケーブルカー", "local": loc("საბაგირო \"არგო\"", "Sabagiro \"Argo\"", "o_cablecar"),
     "rank": 2, "what": t("標高約250mの近くの丘へ、まっすぐ上るロープウェイ。丘の上にレストランがあり、夜の眺めがいいとされる。", "wvb"),
     "went": False, **at("cablecar"),
     "info": [info("運賃", "往復で大人39ラリ（約2,440円）、子ども9ラリ（約560円）", "argo", "vargo", "nbg"),
              info("時間", "公式の案内は11〜20時、アジャラ観光局の案内は10〜22時。片道は約15分", "argo", "vargo")], "maps": mq("Argo Cable Car"), "links": {"todo": ["cablecar"]},
     "photo": photo("cablecar", "丘へ上るアルゴ・ケーブルカーのゴンドラ")},
    {"key": "cathedral", "town": "batumi", "name": "聖母大聖堂", "local": loc("ღვთისმშობლის შობის სახელობის საკათედრო ტაძარი", "Ghvtismshoblis shobis sakhelobis sak'atedro t'adzari", "o_cathedral"),
     "rank": 2, "what": t("ジョージア正教の大聖堂。1898〜1903年にカトリック教会として建てた、ゴシック・リバイバルの建物。ソ連の時代は高電圧の研究室になり、1989年に正教会へ移された。", "cath"),
     "went": False, **at("cathedral"), "info": [], "maps": maps("Batumi Cathedral of the Mother of God"),
     "photo": photo("cathedral", "尖塔が空へのびるバトゥミの聖母大聖堂")},
    {"key": "mosque", "town": "batumi", "name": "バトゥミ中央モスク（オルタ・ジャメ）", "local": loc("ბათუმის ცენტრალური მეჩეთი ორთა ჯამე", "Batumis tsentraluri mecheti Orta Jame", "o_mosque"),
     "rank": 3, "what": t("1866年に、アジャラの貴族ハンシアシヴィリ家が建てさせたモスク。両側に建っていた2つのモスクはのちに壊され、「間のモスク（オルタ・ジャメ）」と呼ばれる。ソ連の時代は軍の倉庫だった。", "mosq"),
     "went": False, **at("mosque"), "info": [], "maps": maps("Batumi Central Mosque"),
     "photo": photo("mosque", "バトゥミ中央モスクの正面")},
    {"key": "armenian", "town": "batumi", "name": "アルメニア教会（救世主キリスト教会）", "local": loc("ბათუმის წმინდა ქრისტეს სომხური ეკლესია", "Batumis ts'minda k'ristes somkhuri ek'lesia", "o_armenian"),
     "rank": 3, "what": t("1885〜87年に建てた教会。鐘楼が前に立ち、旧市街の街路の向きからななめに建つ。", "wvb"),
     "went": False, **at("armenian"),
     "info": [{"label": "入場", "text": "入場は無料", "src": s("wvb")}],
     "maps": maps("Armenian Cathedral Batumi"),
     "photo": photo("armenian", "バトゥミの旧市街に建つアルメニア教会")},
    {"key": "synagogue", "town": "batumi", "name": "シナゴーグ（石のアシュケナジ・シナゴーグ）", "local": loc("ბათუმის სინაგოგა", "Batumis sinagoga", "o_synagogue"),
     "rank": 3, "what": t("1904年に建てたシナゴーグ。1923年にソ連の体育館になった。アムステルダムとハーグのシナゴーグを手本にしたとされる。", "syna"),
     "went": False, **at("synagogue"), "info": [], "maps": maps("Batumi Synagogue"),
     "photo": photo("synagogue", "バトゥミのシナゴーグ")},
    {"key": "archaeo", "town": "batumi", "name": "バトゥミ考古学博物館", "local": loc("არქეოლოგიური მუზეუმი", "Arkeologiuri muzeumi", "o_archaeo"),
     "rank": 3, "what": t("ジョージアでも古い博物館のひとつ。壺・青銅の器・ガラス・陶器・外国の硬貨などを展示し、古典期の壺のコレクションがよいとされる。", "bwp", "wvb"),
     "went": False, **at("archaeo"), "info": [], "maps": maps("Batumi Archaeological Museum"),
     "photo": photo("archaeo", "バトゥミ考古学博物館の建物")},
    {"key": "artmuseum", "town": "batumi", "name": "アジャラ美術館", "local": loc("ხელოვნების მუზეუმი", "Khelovnebis muzeumi", "o_artmuseum"),
     "rank": 3, "what": t("ジョージアと外国の画家の絵・彫刻・装飾美術を展示する国立の美術館。", "wvb"),
     "went": False, **at("artmuseum"), "info": [], "maps": mq("State Art Museum of Adjara"),
     "photo": photo("artmuseum", "アジャラ美術館の建物")},
    {"key": "park6may", "town": "batumi", "name": "5月6日公園（ヌリゲリ湖）", "local": loc("6 მაისი პარკი", "6 Maisi p'arki", "o_park6may"),
     "rank": 2, "what": t("まん中にヌリゲリ湖がある公園。北のすみに動物園のコーナーがあるが、サルなど狭い檻に入れられた動物がいて、動物好きには向かないとされる。", "wvb"),
     "went": False, **at("park6may"), "info": [], "maps": maps("6 May Park"),
     "photo": photo("park6may", "ヌリゲリ湖のある5月6日公園")},
    {"key": "dolphin", "town": "batumi", "name": "ドルフィナリウム（イルカ水族館）", "local": loc("ბათუმის დელფინარიუმი", "Batumis delpinariumi", "o_dolphin"),
     "rank": 3, "what": t("バトゥミの観光名所に数えられるイルカのショーの施設。", "bwp", "wvb"),
     "went": False, **at("dolphin"), "info": [], "maps": maps("Batumi Dolphinarium"),
     "photo": photo("dolphin", "ドルフィナリウムのイルカのショー")},
    {"key": "lighthouse", "town": "batumi", "name": "バトゥミの灯台", "local": loc("ბათუმის შუქურა", "Batumis shukura", "o_lighthouse"),
     "rank": 3, "what": t("1863年に最初の灯台が建ち、1882年にフランスの設計者が、八角形の石造りで上に小さな円い塔をのせた形に建て直した。光は14海里（約26km）とどき、航路の目印として働く。", "glh"),
     "went": False, **at("lighthouse"), "info": [], "maps": maps("Batumi Lighthouse"),
     "photo": photo("lighthouse", "バトゥミの灯台")},
    {"key": "port", "town": "batumi", "name": "バトゥミ港", "local": loc("ბათუმის საზღვაო ნავსადგური", "Batumis sazghvao navsadguri", "o_port"),
     "rank": 3, "what": t("ジョージアでいちばん大きい、コンテナ・フェリー・一般貨物の港。石油・乾貨・コンテナ・鉄道フェリー・旅客の5つのターミナルを持つ。", "seap"),
     "went": False, **at("port"), "info": [], "maps": mq("Batumi Seaport"),
     "photo": photo("port", "バトゥミ港のクレーンと船")},
    {"key": "botanical", "town": "botanical", "name": "バトゥミ植物園（緑の岬）", "local": loc("ბათუმის ბოტანიკური ბაღი", "Batumis botanikuri bagi", "o_botanical"),
     "rank": 1, "what": t("市の北9kmの黒海ぞい「緑の岬（ムツヴァネ・コンツヒ）」にある、広さ108ヘクタールの植物園。旧ソ連でも最大級で、亜熱帯の植物の研究と保存の中心。遊歩道から海が見渡せる。", "bbg", "tripm"),
     "went": False, **at("botanical"),
     "info": [info("入場", "外国人は25ラリ（約1,560円）", "vbot", "nbg"),
              info("時間", "アジャラ観光局の案内は9〜20時。2026年2月の旅行ガイドでは17時30分まで", "vbot", "wlbot"),
              info("行き方", "市バスの10番か10a番で約30分", "wlbot")], "maps": mq("Batumi Botanical Garden"), "links": {"todo": ["botanical"]},
     "photo": photo("botanical", "緑の岬の植物園の木々")},
    {"key": "gonio", "town": "gonio", "name": "ゴニオ要塞（アプサロス）", "local": loc("გონიოს ციხე", "Gonios tsikhe", "o_gonio"),
     "rank": 2, "what": t("バトゥミの南へ約12km、チョロヒ川の河口にあるローマ時代の要塞。トルコ国境から北へ4km。使徒マティアの墓がこの中にあると信じられている（確かめられてはいない）。", "gon", "vgon"),
     "went": False, **at("gonio"),
     "info": [info("入場", "外国人は15ラリ（約940円）", "vgon", "nbg"), info("時間", "10〜17時", "vgon"),
              info("行き方", "ミニバスの16番・20番・33番・88番", "vgon")], "maps": maps("Gonio Fortress", "gonio"), "links": {"todo": ["gonio"]},
     "photo": photo("gonio", "ゴニオ要塞の城壁")},
    {"key": "makhuntseti", "town": "makhuntseti", "name": "タマル女王の橋とマフンツェティの滝", "local": loc("მახუნცეთის ჩანჩქერი", "Makhuntsetis chanchkeri", "o_makhuntseti"),
     "rank": 1, "what": t("12世紀の石橋と、近くの滝。半日の遠出にいい。夏は橋から水に飛びこむ人がいる。", "wvb", "tripm"),
     "went": False, **at("makhuntseti"), "info": [], "maps": maps("Makhuntseti Waterfall", "makhuntseti"), "links": {"todo": ["makhuntseti"]},
     "photo": photo("makhuntseti", "谷をまたぐタマル女王の石橋")},
    {"key": "mtirala", "town": "mtirala", "name": "ムティララ国立公園", "local": loc("მტირალას ეროვნული პარკი", "Mtiralas erovnuli p'arki", "o_mtirala"),
     "rank": 2, "what": t("黒海とアジャラ山地のあいだの国立公園。山に囲まれた形のせいで、1年じゅう雨が多く、湿った森が残る。名前は「泣く」の意味。2021年に「コルキスの雨林と湿地」の一部として世界遺産に登録された。", "mtir"),
     "went": False, **at("mtirala"), "info": [], "maps": maps("Mtirala National Park", "mtirala"),
     "photo": photo("mtirala", "ムティララ国立公園の森")},
    {"key": "petra", "town": "petra", "name": "ペトラ要塞（ツィヒスジリ）", "local": loc("პეტრას ციხე", "P'etras tsikhe", "o_petra"),
     "rank": 2, "what": t("コブレティの南8kmの海ぞいにある、古代末期の城塞都市の遺跡。ローマが築いた城塞ペトラとされる。断崖に建ち、夕日が人気。", "tsik", "tripm"),
     "went": False, **at("petra"),
     "info": [info("入場", "外国人は15ラリ（約940円）", "vpet", "nbg"), info("時間", "10〜17時", "vpet"),
              info("行き方", "バトゥミとコブレティを結ぶミニバス。バトゥミから17km", "vpet")], "maps": maps("Petra Fortress", "petra"),
     "photo": photo("petra", "海を見下ろすペトラ要塞の城壁")},
    {"key": "kobuleti", "town": "kobuleti", "name": "コブレティ", "local": loc("ქობულეთი", "Kobuleti", "o_kobuleti"),
     "rank": 3, "what": t("バトゥミの北にある、黒海ぞいの保養地。内戦のあと2004年まで療養所が荒れていたが、そのあと観光の町になった。", "kob"),
     "went": False, **at("kobuleti"), "info": [], "maps": maps("Kobuleti", "kobuleti"),
     "photo": photo("kobuleti", "ツィヒスジリの丘から見たコブレティ")},
]

# ------------------------------------------------------------------ やりたいこと
todos = [
    todo("boulevard", "黒海ぞいの大通りを歩きたい！", "約7kmの遊歩道を、海を見ながら", {
        "what": [t("海岸ぞいに続くバトゥミ大通りを歩く。", "vb", "wvb")],
        "why": [t("昼は家族連れと若者が遊び、夜は恋人たちとパーティーの人でにぎわう。", "wvb"),
                t("ヤシの木とカフェ、長く続く大通りがバトゥミの魅力に挙げられている。", "tripm")],
        "how": [t("遊歩道は約7kmで、自転車道が通る。", "vb"),
                t("ビーチと、浜にも内陸側にもレストランとバーがある。", "wvb")],
        "tips": [t("安全な地域とされるが、スリに気をつける。", "wvb")],
        "route": [t("自転車の貸し出し（BatumVelo）で、浜ぞいを走ることもできる。", "wvb")],
    }, link_see=["boulevard", "alphabetic", "lighthouse"], ph="do"),
    todo("alinino", "動くアリとニノの像を見たい！", "毎日19時、2人の像が近づいて、すれ違う", {
        "what": [t("海辺に立つ、アリとニノの動く像を見る。", "alno")],
        "why": [t("2人は小説『アリとニノ』の恋人で、結ばれないまま別れる。像は毎日ゆっくり近づいて、すれ違う。", "alno"),
                t("バトゥミの象徴のひとつ。ただし小説の舞台がバトゥミなわけではない。", "alno")],
        "how": [t("毎日19時から、2つの像が互いに向かって動き、ネオンで照らされる。", "alno")],
        "time": [t("動くのは約10分。", "alno")],
    }, link_see=["alinino", "alphabetic"], ph="do"),
    todo("fountain", "音楽に合わせて踊る噴水を見たい！", "夜に、噴水が音楽にのって動く", {
        "what": [t("海ぞいの古い大通りの入口で、夜の音楽噴水のショーを見る。", "vfou", "wvb")],
        "why": [t("夜、噴水が音楽に合わせて動く、見ごたえのある見せもの。", "wvb")],
        "how": [t("大通りの中央の入口、ニノシュヴィリ通りの側にある。新しい大通りのアルダガニ湖の噴水とは別のもの。ジョージア国家観光局の案内は、ヨーロッパ広場にも踊る噴水があると書いている。", "vfou", "vard", "gtfou")],
        "time": [t("アジャラ観光局の案内は20〜23時。ジョージア国家観光局の案内は21時〜翌2時で、1時間ごとに約30分踊る。", "vfou", "gtfou")],
        "tips": [t("海ぞいの大通りの夜は、にぎわう。スリには気をつける。", "wvb")],
    }, link_see=["fountain", "europe"], ph="do"),
    todo("cablecar", "ロープウェイで街と海を見下ろしたい！", "標高約250mの丘へ、まっすぐ上る", {
        "what": [t("アルゴ・ケーブルカーで近くの丘に上り、街と海岸線を見渡す。", "tripm", "wvb")],
        "why": [t("丘の上から、街と海岸線を一望できる。", "tripm"),
                t("夜の眺めがいいとされる。", "wvb")],
        "how": [t("標高約250mの丘まで、まっすぐ上る。片道は約15分。", "wvb", "argo")],
        "time": [t("公式の案内は11〜20時。アジャラ観光局の案内は10〜22時。", "argo", "vargo")],
        "money": [t("往復で大人39ラリ（約2,440円）、子ども9ラリ（約560円）。", "argo", "vargo", "nbg")],
        "route": [t("丘の上にレストランがある。", "wvb")],
    }, link_see=["cablecar"], ph="do"),
    todo("botanical", "植物園で黒海を見ながら歩きたい！", "旧ソ連でも最大級、緑の岬の植物園", {
        "what": [t("市の北にある緑の岬のバトゥミ植物園を歩く。", "bbg")],
        "why": [t("広さ108ヘクタールで、旧ソ連でも最大級。丘と谷が海ぞいに続き、遊歩道から海が見渡せる。", "bbg", "tripm")],
        "how": [t("バトゥミの北9kmにある。市バスの10番か10a番で約30分。", "bbg", "wlbot")],
        "time": [t("見て回るのに2〜3時間。アジャラ観光局の案内は9〜20時、2026年2月の旅行ガイドでは17時30分まで。", "vbot", "wlbot")],
        "money": [t("入場料は、外国人は25ラリ（約1,560円）。", "vbot", "nbg")],
        "tips": [t("季節ごとの展示がある。", "bbg")],
    }, link_see=["botanical"], ph="do"),
    todo("makhuntseti", "タマル女王の橋と滝へ半日で出かけたい！", "12世紀の石橋の下を、滝の水が流れる", {
        "what": [t("マフンツェティの石橋（タマル女王の橋）と滝へ出かける。", "wvb", "tripm")],
        "why": [t("12世紀の石橋と、近くの滝。半日の遠出にいい。", "wvb", "tripm"),
                t("夏は、橋から水に飛びこむ人がいる。タオルを持っていくとよい。", "wvb")],
        "how": [t("バトゥミのバスステーションから、ケダ行きのバスで行く。", "wvb")],
        "route": [t("滝の裏から上るザダ・マフンツェティ発の、4〜6時間のハイキングもある。", "wvb")],
    }, link_see=["makhuntseti", "mtirala"], ph="do"),
    todo("adjaruli", "アジャルリ・ハチャプリを食べたい！", "舟の形のチーズのパン。本場のアジャラで", {
        "what": [t("アジャラ地方の名物、舟の形のアジャルリ・ハチャプリを食べる。", "khach", "wvb")],
        "why": [t("海に面したアジャラらしく、舟と海と太陽を表すとされる。", "khach"),
                t("バトゥミの地元の名物が、アジャルリ・ハチャプリ（ヴァイキングの船に似た形）と、ロビアニ（豆のパン）。", "wvb")],
        "how": [t("2026年12月11日に見た Wolt の品書きに、ドヴェリ・アンバリ・アラヴェルディ・スプラ・ティフリスの店が載せている。", "wda", "wal", "wsu", "wti")],
        "money": [t("ドヴェリ・アンバリの品書きでは18ラリ（約1,130円）。", "wda", "nbg")],
        "tips": [t("真ん中の卵黄とバターをチーズと混ぜて、縁のパンをちぎってつけて食べる。", "khach")],
    }, link_eat=["adjaruli", "imeruli", "megruli"], ph="do"),
    todo("gonio", "ゴニオ要塞まで足をのばしたい！", "ローマ時代の城壁が、黒海のそばに残る", {
        "what": [t("バトゥミの南のゴニオ要塞へ行く。", "gon", "wvb")],
        "why": [t("ローマ時代の要塞で、最初の記録は1世紀の博物学者プリニウスの『博物誌』にある。", "gon"),
                t("海辺にあって、景色のよい廃墟とされる。", "wvb")],
        "how": [t("バトゥミから約12km。ミニバスの16番・20番・33番・88番が通る。サルピ行きのバスなら、運転手にゴニオで降りると伝える。", "vgon", "wvb")],
        "time": [t("10〜17時。", "vgon")],
        "money": [t("入場料は、外国人は15ラリ（約940円）。", "vgon", "nbg")],
        "route": [t("さらに南4kmがトルコとの国境。", "gon")],
    }, link_see=["gonio"], ph="do"),
]

# ------------------------------------------------------------------ 食べたいもの
eat_items = [
    dish("khinkali", "ヒンカリ（肉汁の包み）", "ხინკალი", ["local"], False, None,
         t("ねじった生地に、肉や野菜と香辛料を包む。山の地方の古い形は、羊・牛・豚のひき肉と玉ねぎ・唐辛子・クミン。", "khink"),
         ["khinkalihouse", "shumeruli", "kiziki", "tiflis", "alaverdi", "dzveli", "supra"],
         pork_note=t("具は羊・牛・豚のどれか。豚を使わないものもある。店の品書きには牛・きのこ・じゃがいも・チーズの品がある。", "khink", "wda")),
    dish("adjaruli", "アジャルリ・ハチャプリ（舟形のチーズのパン）", "აჭარული ხაჭაპური", ["local"], False, False,
         t("アジャラ地方の、舟の形のチーズのパン。真ん中にチーズとバターと卵黄をのせる。", "khach"),
         ["dzveli", "alaverdi", "supra", "tiflis", "shumeruli", "kiziki"]),
    dish("imeruli", "イメルリ・ハチャプリ（丸いチーズのパン）", "იმერული ხაჭაპური", ["local", "quick"], False, False,
         t("イメレティ地方の丸いチーズのパンで、いちばん広く食べられる形。白いイメレティのチーズを入れる。", "khach", "gcuis"),
         ["dzveli", "alaverdi", "supra", "tiflis", "khinkalihouse", "shumeruli", "kiziki"]),
    dish("megruli", "メグルリ・ハチャプリ（チーズ多めのパン）", "მეგრული ხაჭაპური", ["local"], False, False,
         t("イメルリに似ていて、上にもチーズをのせる。西ジョージアのサメグレロの料理。", "khach", "gcuis"),
         ["dzveli", "alaverdi", "tiflis", "khinkalihouse", "shumeruli", "kiziki"]),
    dish("guruli", "グルリ・ガヴェジ（卵入りのパイ）", "გურული ღვეზელი", ["local"], False, False,
         t("ゆで卵を刻んで入れた、半月形のパイ。グリア地方では「クリスマスのパイ」と呼ばれる。", "khach"), ["tiflis"]),
    dish("borano", "ボラノ（チーズのバター炒め）", "ბორანო", ["local"], False, False,
         t("刻んだチーズをギー（バターオイル）で炒める。アジャラ地方でいちばん知られた料理のひとつ。", "gcuis")),
    dish("mtsvadi", "ムツヴァディ（串焼き）", "მწვადი", ["local"], False, None,
         t("味つけした肉を串にさして、火で焼く。", "gcuis"), ["supra", "khinkalihouse", "shumeruli", "tiflis"],
         pork_note=t("店の品書きには、豚と鶏の串がある。", "wsu", "wsh")),
    dish("kababi", "カバビ（串焼きのひき肉）", "ქაბაბი", ["local"], False, None,
         t("火で焼いた肉に、ざくろの実を添える。", "gcuis"), ["supra", "kakoia", "dzveli", "khinkalihouse"],
         pork_note=t("何の肉かは、出どころに書かれていない。", "wsu")),
    dish("kupati", "クパティ（ソーセージ）", "კუპატი", ["local"], False, True,
         t("ふつうは豚肉で作るソーセージ。", "gcuis"), ["dzveli", "alaverdi"]),
    dish("ojakhuri", "オジャフリ（肉とじゃがいもの炒め）", "ოჯახური", ["local"], False, None,
         t("揚げたじゃがいもと肉の、家庭の炒めもの。", "wda", "wsh"), ["dzveli", "shumeruli", "kiziki", "alaverdi"],
         pork_note=t("店の品書きには、豚・牛・きのこの品がある。", "wda", "wsh")),
    dish("lobio", "ロビオ（豆の煮込み）", "ლობიო", ["local"], False, None,
         t("豆をつぶして香辛料で煮る。", "gcuis"), ["dzveli", "kiziki", "alaverdi"],
         pork_note=t("ドヴェリ・アンバリの品書きには、ハム入りのロビオもある。", "wda")),
    dish("lobiani", "ロビアニ（豆のパン）", "ლობიანი", ["local", "quick"], False, None,
         t("豆を詰めたパン。バトゥミの小さなパン屋のどこででも売られている。", "wvb"), ["dzveli", "alaverdi", "khinkalihouse", "tiflis", "kiziki"],
         pork_note=t("具は豆と書く出どころが多いが、ほかの具を挙げる出どころもある。", "gcuis")),
    dish("badrijani", "バドリジャニ・ニグヴジト（なすのくるみソース）", "ბადრიჯანი ნიგვზით", ["local"], False, False,
         t("揚げたなすに、くるみのソースを添える。", "gcuis", "wda"), ["dzveli", "shumeruli", "kiziki", "alaverdi"]),
    dish("pkhali", "プハリ（野菜のペースト）", "ფხალი", ["local"], False, False,
         t("ほうれん草・ビーツ・キャベツを刻んで丸め、ざくろの実をのせる。ベジタリアンの人にも向く。", "gcuis"), ["supra", "shumeruli", "kiziki", "alaverdi"]),
    dish("kharcho", "ハルチョ（牛肉のスープ）", "ხარჩო", ["local"], False, False,
         t("牛肉と米を、すももとくるみで煮るスープ。", "gcuis"), ["dzveli", "alaverdi", "khinkalihouse", "shumeruli", "kiziki", "tiflis"]),
    dish("chikhirtma", "チヒルトマ（鶏と卵のスープ）", "ჩიხირთმა", ["local"], False, False,
         t("鶏肉と卵のスープ。もとはカヘティの料理。", "gcuis"), ["dzveli", "alaverdi", "supra", "khinkalihouse", "shumeruli", "kiziki", "tiflis"]),
    dish("chakapuli", "チャカプリ（羊や子牛の煮込み）", "ჩაქაფული", ["local"], False, False,
         t("羊か牛の肉を、タラゴンと酸っぱいすももで煮る。春に出る料理。", "gcuis"), ["alaverdi", "tiflis"]),
    dish("shkmeruli", "シュクメルリ（鶏のにんにくクリーム煮）", "შქმერული", ["local"], False, False,
         t("鶏を、にんにくとクリームのソースで煮る。ラチャの料理。", "gcuis"), ["dzveli", "alaverdi", "kiziki"]),
    dish("kubdari", "クブダリ（肉のパン）", "კუბდარი", ["local"], False, None,
         t("味つけした肉を詰めた、スヴァネティ地方のパン。", "gcuis"), ["alaverdi", "kiziki"],
         pork_note=t("具は羊・子やぎ・豚のどれか。", "gcuis")),
    dish("chvishtari", "チヴィシタリ（チーズ入りのコーンパン）", "ჭვიშტარი", ["local", "quick"], False, False,
         t("ムチャディ（コーンのパン）の中に、スルグニのチーズを入れる。", "gcuis"), ["dzveli", "alaverdi", "khinkalihouse", "kiziki", "tiflis"]),
    dish("shawarma", "シャワルマ（巻いた肉）", "შაურმა", ["quick"], False, None,
         t("巻いて焼いた肉を、薄い皮で包む軽食。バトゥミでは、鶏・チーズ・きのこ・えびなどの店の品がある。", "whg"), ["hotgrill"],
         pork_note=t("ホット・グリル・シャワルマの品書きは鶏・チーズ・きのこ・えび。ほかの店は聞いて確かめる。", "whg")),
    dish("churchkhela", "チュルチヘラ（くるみのぶどう菓子）", "ჩურჩხელა", ["sweets"], False, False,
         t("ぶどうの汁とくるみで作る菓子。カヘティの名物。", "gcuis")),
    dish("pelamushi", "ペラムシ（甘いデザート）", "ფელამუში", ["sweets"], False, False,
         t("ぶどうの汁と小麦粉で作る、甘いおかゆのようなデザート。", "gcuis")),
    dish("gozinaki", "ゴズィナキ（くるみのはちみつ菓子）", "გოზინაყი", ["sweets"], False, False,
         t("刻んだくるみとはちみつで作る菓子。おもに新年に作る。", "gcuis")),
    dish("wine", "ジョージアのワイン", "ღვინო", ["drinks"], True, False,
         t("赤のサペラヴィ、白のルカツィテリなどが知られる。", "gcuis")),
    dish("chacha", "チャチャ（ぶどうの蒸留酒）", "ჩაჩა", ["drinks"], True, False,
         t("ぶどうの搾りかすで造る蒸留酒。", "wvge")),
    dish("borjomi", "ボルジョミ（ミネラルウォーター）", "ბორჯომი", ["drinks"], False, False,
         t("ボルジョミ・ナベグラヴィ・リカニなどがよく知られたミネラルウォーター。", "gcuis")),
    dish("tarkhuna", "タルフナ（タラゴンのレモネード）", "ტარხუნა", ["drinks"], False, False,
         t("タラゴンで色づけした緑のレモネード。", "wsu"), ["supra"]),
]

buy_items = [
    {"key": "churchkhela", "name": "チュルチヘラ", "local": loc("ჩურჩხელა", "Churchkhela", "gcuis"),
     "what": t("ぶどうの汁・小麦粉・くるみで作る菓子。食べ物の土産に向くとされる。", "gcuis", "wvge"),
     "alcohol": False, "stores": [STORES["goodwill"], STORES["carrefour"]], "went": False},
    {"key": "tklapi", "name": "トクラピ", "local": loc("ტყლაპი", "Tklapi", "gcuis"),
     "what": t("チュルチヘラと並んで、食べ物の土産に向くとされる。", "wvge"),
     "alcohol": False, "stores": [STORES["goodwill"]], "went": False},
    {"key": "wine", "name": "ジョージアのワイン", "local": loc("ღვინო", "Ghvino", "gcuis"),
     "what": t("赤のサペラヴィやムクザニ、白のツィナンダリやルカツィテリが知られる。家で瓶に詰めたワインは、国から持ち出せない。", "wvge"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "chacha", "name": "チャチャ", "local": loc("ჩაჩა", "Chacha", "gcuis"),
     "what": t("ぶどうの搾りかすで造る蒸留酒。市場や道ばたの店には自家製も並ぶ。買ったらすぐ味を見るとよい。酸っぱくなっていることがある。", "wvge"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "cognac", "name": "ジョージアのコニャック（ブランデー）", "local": loc("კონიაკი", "Koniak", "wvge"),
     "what": t("土産の定番の1つ。「サラジシヴィリ」の「ティビリシ」がすすめられている。", "wvge"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "beer", "name": "カズベギ（ビール）", "local": loc("ყაზბეგი", "Kazbegi", "wvge"),
     "what": t("ジョージアで最初の、いちばん人気のビールの銘柄。", "wvge"),
     "alcohol": True, "stores": [], "went": False},
    {"key": "borjomi", "name": "ボルジョミ（ミネラルウォーター）", "local": loc("ბორჯომი", "Borjomi", "wvge"),
     "what": t("ボルジョミ・リカニ・ナベグラヴィがよく知られたミネラルウォーター。", "wvge"),
     "alcohol": False, "stores": [STORES["spar"]], "went": False},
    {"key": "tkemali", "name": "トケマリ（すもものソース）", "local": loc("ტყემალი", "Tkemali", "gcuis"),
     "what": t("すももの一種で作る酸っぱいソース。肉料理に添える。", "gcuis"),
     "alcohol": False, "stores": [STORES["spar"], STORES["magniti"]], "went": False},
    {"key": "adjika", "name": "アジカ（唐辛子のペースト）", "local": loc("აჯიკა", "Adjika", "gcuis"),
     "what": t("辛い唐辛子で作るペースト。", "gcuis"),
     "alcohol": False, "stores": [STORES["magniti"]], "went": False},
]

# ------------------------------------------------------------------ どんな街・地区
P = {
    "medea": [[41.6535, 41.6325], [41.6535, 41.6450], [41.6445, 41.6450], [41.6440, 41.6335]],
    "boulevard": [[41.6600, 41.6370], [41.6600, 41.6465], [41.6538, 41.6465], [41.6538, 41.6370]],
    "park": [[41.6502, 41.6205], [41.6502, 41.6312], [41.6443, 41.6312], [41.6443, 41.6205]],
}

areas = [
    {"key": "medea", "name": "メデア女王像周辺", "local": loc("ევროპის მოედანი", "Evropis moedani", "o_europe"),
     "tone": t("ヨーロッパ広場のメデア像のまわりに、聖母大聖堂・アルメニア教会・モスク・美術館が集まる旧市街。", "medw", "bwp"),
     "center": at("europe"),
     "range": {"polygon": P["medea"], "how": "ヨーロッパ広場のまわりに、聖母大聖堂・アルメニア教会・モスク・アジャラ美術館を囲んだおおよその範囲",
               "src": osm("europe") + osm("cathedral") + osm("armenian") + osm("mosque") + osm("artmuseum")},
     "landmarks": [lm("europe", "ヨーロッパ広場", "Europe Square"), lm("armenian", "アルメニア教会", "Armenian Church")],
     "went": False,
     "name_src": [{"name": SRC["fort"][0], "url": SRC["fort"][1], "seen": SEEN, "words": "メデア女王像"}]},
    {"key": "boulevard", "name": "バトゥミ大通り周辺", "local": loc("ბათუმის ბულვარი", "Batumis bulvari", "o_boulevard"),
     "tone": t("海ぞいの大通りに、アルファベットタワー・アリとニノの像・灯台が並ぶ海岸。", "vb", "alph"),
     "center": at("boulevard"),
     "range": {"polygon": P["boulevard"], "how": "バトゥミ大通りのまわりに、アルファベットタワー・アリとニノの像・灯台を囲んだおおよその範囲",
               "src": osm("boulevard") + osm("alphabetic") + osm("alinino") + osm("lighthouse")},
     "landmarks": [lm("alphabetic", "アルファベットタワー", "Alphabetic Tower"), lm("alinino", "アリとニノの像", "Ali and Nino")],
     "went": False,
     "name_src": [{"name": SRC["tripm"][0], "url": SRC["tripm"][1], "seen": SEEN, "words": "バトゥミ大通り"}]},
    {"key": "park", "name": "5月6日公園周辺", "local": loc("6 მაისი პარკი", "6 Maisi p'arki", "o_park6may"),
     "tone": t("ヌリゲリ湖のある公園のまわりに、動物園のコーナーとイルカのショーの施設がある街の西側。", "wvb"),
     "center": at("park6may"),
     "range": {"polygon": P["park"], "how": "5月6日公園とドルフィナリウムを囲んだおおよその範囲",
               "src": osm("park6may") + osm("dolphin")},
     "landmarks": [lm("park6may", "5月6日公園", "6 May Park"), lm("dolphin", "ドルフィナリウム", "Batumi Dolphinarium")],
     "went": False,
     "name_src": [{"name": SRC["wvb"][0], "url": SRC["wvb"][1], "seen": SEEN, "words": "6 May Park（バトゥミの公園）"}]},
]

about = {
    "cards": [
        {"key": "vegas", "title": "なぜ「黒海のラスベガス」？",
         "text": "経済は観光と賭け事が大きく、「黒海のラスベガス」と呼ばれる。2010年から高層ビルが次々に建った。",
         "src": s("bwp", "tripm")},
        {"key": "alinino", "title": "なぜ像が動く？",
         "text": "アリとニノの像は、毎日19時に2人が近づいて、すれ違い、触れ合わない。小説の恋人が結ばれない運命を表す。",
         "src": s("alno")},
        {"key": "medea", "title": "なぜメデアの像？",
         "text": "メデアは、いまの西ジョージアにあたる古代のコルキスの王女。黄金の羊の毛皮を探すアルゴ船の物語に出てくる。",
         "src": s("medw")},
    ],
    "why_src": [
        {"name": SRC["tripm"][0], "url": SRC["tripm"][1], "seen": SEEN, "words": "「黒海のラスベガス、バトゥーミで過ごす1日Citywalk」（関連記事の題）"},
        {"name": SRC["tripm"][0], "url": SRC["tripm"][1], "seen": SEEN, "words": "アリとニノの動く彫像"},
        {"name": SRC["fort"][0], "url": SRC["fort"][1], "seen": SEEN, "words": "メデア女王像"},
    ],
    "areas": areas,
}

catch = [
    {"text": "「黒海のラスベガス」と称えられた街", "type": "型3（「愛称」と称えられた＋呼び名。手本「『東欧のパリ』と称えられた街」ブカレスト）。愛称は Wikipedia の英語版と、Trip.com の関連記事の題",
     "src": s("tripm", "bwp")},
    {"text": "海と山が出会う街、バトゥミへ", "type": "型5（呼びかけ。手本「光の国、スウェーデンへ」）。「海と山が出会う街」は Trip.com の本文", "src": s("tripm")},
    {"text": "ヤシの木が並ぶ 黒海の港町 バトゥミ", "type": "型2（決まった動詞＋呼び名。手本「アルプスに抱かれた 中世の街 ザルツブルク」）", "src": s("tripm", "seap")},
]

# ------------------------------------------------------------------ 基本情報
# 保険の字は、ジョージアの3つの街（トビリシ・バトゥミ・カズベキ）で同じ
INSURANCE = {"key": "insurance", "text": "海外旅行の保険の証書。2026年1月1日から、旅行者は健康・傷害の保険に入ることが義務になった。補償は30,000ラリ以上で、滞在の全期間をカバーすること。"
                                         "証書は英語かジョージア語、紙か電子で見せる。医療機器は十分でなく、英語が通じる病院はほとんどない。", "src": s("gemfa", "mfage", "mofa")}

basics = {
    "summary": [
        {"key": "access", "title": "行き方", "text": "トビリシから鉄道で約4時間。2等は35ラリが目安。", "src": s("gtoday", "wltrain")},
        {"key": "days", "title": "何日いる？", "text": "街と海辺で2日、半日の遠出を足して3日、日帰りまで入れて4日。", "src": s("loud", "wldo")},
        {"key": "budget", "title": "お金", "text": "ケーブルカーは往復39ラリ（約2,440円）、植物園は25ラリ（約1,560円）。", "src": s("argo", "vbot", "nbg")},
        {"key": "safety", "title": "治安", "text": "おおむね安全。旧市街のスリと、野犬に気をつける。", "src": s("wvb", "mofa", "wldo")},
    ],
    "season": {"text": "海で過ごすなら夏。平年の最高気温は7月31.1℃・8月30.9℃。雨は9〜11月に多く、月に300mmを超える。", "src": s("bwp")},
    "guide": [
        {"key": "airport", "title": "バトゥミへの行きかた", "points": [
            {"h": "鉄道", **t("トビリシから約4時間。2026年8月に、5時間30分から短くなった。1日2便以上ある。", "gtoday", "wltrain")},
            t("運賃の目安は、2等35ラリ（約2,190円）・1等75ラリ（約4,690円）・ビジネス125ラリ（約7,820円）。2026年8月の旅行ガイドの額。", "wltrain", "nbg"),
            t("切符は20日前から、窓口・ネット・アプリで買える。夏の週末は海をめざす地元の人で混むので、早めに予約する。", "rail", "wvb"),
            t("バトゥミ中央駅は、街の中心から約3km。市バスの3番・8番・10番・10a番が中心へ行く。", "vtr"),
            {"h": "バス", **t("トビリシから6〜7時間で、40〜50ラリ（約2,500〜3,130円）が目安。ミニバン（マルシュルートカ）は5〜7時間で、35ラリ（約2,190円）を現金で払う。", "wltrain", "nbg")},
            {"h": "空港から", **t("バトゥミ国際空港（BUS）は、中心から約7km。イスタンブール・バクー・テルアビブ・トビリシなどから飛ぶ。", "vtr", "wvb")},
            t("ターミナルの前から出る市バスの10番などで、市内まで20〜30分。空港を出る最後のバスは21時55分（2026年10月の旅行ガイド）。", "bus", "vtr", "wlair"),
            t("配車アプリの Bolt なら、中心まで約12ラリ（約750円）、中央駅まで約15ラリ（約940円）が目安。", "wlair", "nbg"),
            {"h": "入国に要るもの", **t("2026年1月1日から、旅行者は入国のときに健康・傷害の保険の証書が要る。日本の人は、1年までの滞在なら査証が要らない。", "gemfa", "mfage", "mofa")},
            {"text": "2025年9月19日は、バスでバトゥミに来ました。前に乗ったときは、15分前に着いたら満席で、持ち込みの椅子に座ることに。この日は1時間15分前に行って、肘掛けの付いた席を取りました。",
             "facts": ["XyPrrtjDKnE@680#caution", "XyPrrtjDKnE@700#move"]}]},
        {"key": "days", "title": "何日いる？", "points": [
            {"h": "1日目", **t("旧市街のヨーロッパ広場から、海ぞいの大通りへ。夜は、アリとニノの像と踊る噴水。", "wvb", "alno", "vfou")},
            {"h": "2日目", **t("北の植物園を2〜3時間歩いて、戻ったらケーブルカーで街と海を見下ろす。", "vbot", "argo")},
            {"h": "3日目", **t("南のゴニオ要塞か、山のほうのタマル女王の橋と滝へ、半日の遠出。", "vgon", "wvb")},
            {"h": "4日目", **t("もう1日あれば、北の海ぞいのペトラ要塞とコブレティへ日帰り。", "vpet", "kob")}]},
        {"key": "transit", "title": "街の中の足", "points": [
            t("中心は歩ける。大通り（ブルヴァル）の海ぞいを歩くのが気持ちいい。", "wvb"),
            t("泊まるなら、旧市街とそのまわりの中心部が、初めての人に向くとされる。", "loud", "wldo"),
            t("市バスは現金では乗れず、カードをかざす。1回0.70ラリで、海外のクレジットカードは約1ラリ（2026年10月の案内）。空港とアジャラ観光局の頁には、0.30ラリと載っている。", "wlair", "madl", "bus", "vtr"),
            t("バス路線は batbus.app や Yandex Maps で調べられる。", "wvb"),
            t("自転車は、貸し出しの BatumVelo で、浜ぞいを走れる。", "wvb"),
            t("ジョージアのタクシーの多くはメーターが無い。乗る前に値段を決める。降りるときに数倍の料金を言われるトラブルがある。配車アプリの Bolt も使える。", "mofa", "wlair"),
            {"text": "2025年10月28日は、市バスで空港のほうへ。乗り方が分からないと話したら、ホステルの同居人が一緒に来てくれました。調べたときは30分だったのに、1時間かかりました。掲示がジョージア語だけで、英語が無いのが難しかったです。",
             "facts": ["xxQ4XafROrQ@1200#move", "xxQ4XafROrQ@1260#caution"]}]},
        {"key": "pay", "title": "払いかたとチップ", "points": [
            t("通貨はラリ（GEL）。1ラリは約62.6円（2026年12月24日のジョージア国立銀行のレート）。", "nbg"),
            t("紙幣は1・2・5・10・20・50・100ラリで、200ラリはあまり使われない。大きな札は使いにくいので、小さな札を持つ。", "wvge"),
            t("大きな町のレストランは、10%のサービス料を付けることが多い。品書きに書いていないこともあるので、聞いて確かめる。", "wvge"),
            t("30,000ラリ相当額以上の現金は、出入国のときに申告する。", "mofa")]},
        {"key": "sim", "title": "ネットと SIM", "points": [
            t("トビリシの空港に、携帯の会社の窓口がある。", "wvge"),
            t("マグティが電波のつながりがいちばんよいと言われる。出発前に、アプリで eSIM を設定することもできる。", "wvge"),
            t("宿・運転手・レストランとの連絡は、WhatsApp が多い。", "wvge")]},
        {"key": "safety", "title": "治安のコツ", "points": [
            {"h": "街のようす", **t("バトゥミはおおむね安全で、運転はトビリシより慎重とされる。", "wvb")},
            {"h": "スリ", **t("物乞いは、トビリシより積極的に近づくとされる。旧市街の広場「ピアッツァ」の南の一帯は、子どものスリがいる。", "wvb", "vpia")},
            {"h": "野犬と車", **t("野犬が多い。毎年、日本人の旅行者がかまれている。近づかず、触らない。", "mofa")},
            t("運転は荒く、信号を守らない車も多い。歩くときも、車に気をつける。", "mofa"),
            {"text": "2025年10月、野良猫に引っかかれて急いで病院へ行き、狂犬病のワクチンを5回打ちました。治療に1ヶ月ほどかかりました。",
             "facts": ["JhnGIj_w3Is@330#caution", "YN4VwIWRwlc@120#caution", "zsp-1njzvXI@1680#caution"]},
            {"text": "夜も賑わっていて、散歩しやすい街です。ただ、夜中に散歩していると、タバコを1本くれと声をかけられることが多いです。2月5日は、小さい子どもに、お腹が空いたとお金をせがまれました。",
             "facts": ["_jMP9UYl2i4@2400#fact", "L_NXNNvLvqM@3120#caution", "9w9q3qqMEGI@840#caution"]}]},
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
        {"kind": "access", "label": "トビリシからの鉄道（2等。2026年8月の目安）", "local": "35", "yen": "2,190", "src": s("wltrain", "nbg")},
        {"kind": "access", "label": "トビリシからのバス（2026年8月の目安）", "local": "40〜50", "yen": "2,500〜3,130", "src": s("wltrain", "nbg")},
        {"kind": "move", "label": "空港から中心まで（配車アプリの Bolt。2026年10月の目安）", "local": "12", "yen": "750", "src": s("wlair", "nbg")},
        {"kind": "move", "label": "市バス1回（海外のクレジットカード。2026年10月の目安）", "local": "1", "yen": "60", "src": s("wlair", "madl", "nbg")},
        {"kind": "fee", "label": "アルゴ・ケーブルカー（往復）", "local": "39", "yen": "2,440", "src": s("argo", "vargo", "nbg")},
        {"kind": "fee", "label": "バトゥミ植物園", "local": "25", "yen": "1,560", "src": s("vbot", "nbg")},
        {"kind": "fee", "label": "ゴニオ要塞", "local": "15", "yen": "940", "src": s("vgon", "nbg")},
        {"kind": "fee", "label": "ペトラ要塞", "local": "15", "yen": "940", "src": s("vpet", "nbg")},
        {"kind": "fee", "label": "アルファベットタワー", "local": "5〜20", "yen": "310〜1,250", "src": s("valp", "nbg")},
        {"kind": "food", "label": "アジャルリ・ハチャプリ（ドヴェリ・アンバリ。Wolt の品書き）", "local": "18", "yen": "1,130", "src": s("wda", "nbg")},
        {"kind": "food", "label": "牛のヒンカリ10個（ドヴェリ・アンバリ。Wolt の品書き）", "local": "25", "yen": "1,560", "src": s("wda", "nbg")}],
        "note": {"text": "2025年の9月に着いたときのホステルは1泊1,000円で、11月は月2万5,000円。海から歩いて5分ほどの街の真ん中なので、めちゃ安いです。食費は1日1,500円ほどでした。"
                         "パン屋の豆のパンは100円ほど。チーズパンは、300円の店も150円の店もありました。散歩のたびに使う公衆トイレは、1ラリ（50円ぐらい）。"
                         "ケーブルカーとクルージングは結構高くて、11月29日は出かけるのをやめました。",
                 "facts": ["XyPrrtjDKnE@2230#price", "HRXGhbTT1ug@1680#stay", "HRXGhbTT1ug@1680#quote", "FsPovxAL3oY@3420#stay", "FsPovxAL3oY@3820#price",
                           "TzjlXrz1jMY@1330#price", "edjPErVtO9c@2880#price", "edjPErVtO9c@3870#price", "2ekSjK7YSew@2790#price",
                           "ddWO4S7Eb9Y@120#price"]}},
    "packing": [
        INSURANCE,
        {"key": "passport", "text": "パスポート。日本の人は、1年までの滞在なら査証が要らない。", "src": s("mofa")},
        {"key": "rain", "text": "雨具。バトゥミはジョージアでもコーカサスでも、いちばん雨の多い街。年に約2,500mm降る。", "src": s("bwp")},
        {"key": "sun", "text": "夏は日差しの備え。7月の平年の最高気温は31.1℃。", "src": s("bwp")},
        {"key": "bottle", "text": "水のボトル。水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。", "src": s("mofa")}],
    "climate": {"where": "バトゥミ（Wikipedia の気候表の平年値）", "src": s("bwp"), "months": [
        {"month": f"{i + 1}月", "high": h, "low": lo, "rain_mm": mm} for i, (h, lo, mm) in enumerate([
            (6.6, 4.3, 235), (7.6, 4.0, 183), (12.3, 5.5, 157), (18.6, 9.1, 90), (22.8, 12.9, 93), (27.7, 17.0, 141),
            (31.1, 19.9, 165), (30.9, 20.3, 221), (26.1, 17.1, 330), (19.4, 13.5, 322), (12.4, 9.2, 306), (7.6, 6.1, 278)])]},
    "emergency": {
        "numbers": [{"no": "112", "what": "警察・救急・消防", "src": s("mofa")}],
        "embassy": {"name": "在ジョージア日本国大使館", "exists": True, "address": "64b Ilia Chavchavadze Avenue, Tbilisi 0162（9階）",
                    "tel": "（国番号995）32-275-2111", "url": "https://www.ge.emb-japan.go.jp/itprtop_ja/index.html",
                    "text": "大使館はトビリシにある。",
                    "src": s("mofa"), "maps": maps_link.search("Embassy of Japan in Georgia", "Tbilisi")},
        "water": t("水道の水は、飲むには安全といえない。ボトル入りのミネラルウォーターがすすめられている。", "mofa")},
    "holidays": t("1月1・2日（新年）、1月7日（クリスマス）、1月19日（洗礼祭）、3月3日（母の日）、3月8日（女性の日）、4月9日（国民統合の日）、"
                  "復活祭の4日間（春。日は年で変わる）、5月9日（戦勝記念日）、5月12日（聖アンデレの日）、5月17日（家族の日）、5月26日（独立記念日）、"
                  "8月28日（聖母の日）、10月14日（ムツヘタの日）、11月23日（聖ゲオルギの日）。", "vinfo", "pbs"),
    "time": {"text": "ジョージアは UTC+4 で、日本より5時間遅い。", "src": s("bwp")},
}

unknown = [
    {"what": "アジャラ美術館・考古学博物館の入場料と開館時間", "why": "Wikivoyage の値段と時間に日付が無い。見て確かめられる2024年以降の出どころが無かった"},
    {"what": "植物園・ケーブルカーの、季節ごとの閉まる時間", "why": "案内どうしで食い違う（植物園は20時と17時30分、ケーブルカーは20時と22時）。面には両方を出した"},
    {"what": "ドルフィナリウムのショーの時間と値段", "why": "Wikivoyage の欄は2018年7月の書き込み。いまもあることは Wikipedia の観光名所の一覧で確かめた"},
    {"what": "ヨーロッパ広場のそばのパノラマ観覧車・奇跡の公園（ミラクル・パーク）", "why": "OpenStreetMap で点が見つからず、座標が確かめられなかったので、見たいものに入れていない"},
    {"what": "音楽噴水のショーの、季節ごとの時間", "why": "アジャラ観光局は20〜23時、ジョージア国家観光局は21時〜翌2時。2025年11月11日の配信では、それより早い時間に始まっている"},
    {"what": "Wolt の品書きにある値段が、店で食べる値段と同じか", "why": "Wolt は配達用の品書きで、店内の値段と違うことがある。面に出した値段は、見た日（2026年12月11日）の Wolt の値"},
    {"what": "Wolt に載るジョージア料理の店のいまの営業時間", "why": "Wolt の頁の営業時間は配達の受付の時間。店の開いている時間とは限らない"},
    {"what": "鉄道とバスの運賃と時刻の、公式の値", "why": "ジョージア鉄道の公式の頁に運賃の表が無い。面の値は2026年8月2日更新の旅行ガイド（目安と書いた）。Loudavým krokem は鉄道を約5時間・1日2本と書く（2026年8月の短縮の前の値とみられる）"},
    {"what": "市バスの運賃の、公式の値", "why": "空港とアジャラ観光局の頁は0.30ラリのまま。2026年1月30日の市議会の決議で0.70ラリになったという案内があるが、決議の本文は見ていない。面には両方を出した"},
    {"what": "ノーベル兄弟のバトゥミ技術博物館がいま開いているか", "why": "Wikivoyage の欄は2018年7月の書き込み。OpenStreetMap の点と所番地が合わず、見たいものに入れていない"},
    {"what": "魚市場（フィッシュ・マーケット）がいまもあるか", "why": "Wikivoyage の欄は2022年5月の書き込み。2024年以降の出どころが見つからず、見たいものに入れていない"},
    {"what": "ムティララ国立公園への行きかたと、マフンツェティ（ケダ行き）のバスの番号", "why": "Wikivoyage に行きかたの記述が無い、またはあっても日付が無い"},
    {"what": "ワイン・チャチャ・コニャックを、バトゥミで買える店の名前", "why": "Wolt の品ぞろえの分類で確かめられたのは、チュルチヘラ・トクラピ・ボルジョミ・トケマリ・アジカの店だけ。ワイン・チャチャ・コニャックを置く店は、2024年以降の出どころが見つからなかった"},
    {"what": "バトゥミのリゾートホテル・カジノの数と、賭け事の年齢の決まり", "why": "Wikivoyage は「21歳以上」と書くだけで日付が無い"},
    {"what": "5月6日公園の動物園のコーナーが、いまも開いているか", "why": "Wikivoyage の欄は日付が無い。2025年11月14日の配信では、暗い時間に動物を見ている"},
]

# ------------------------------------------------------------------ 行った（配信の facts。行った担当が足す）
# バトゥミに居たのは 2025-09-19〜2026-02-17 ごろ。facts は `streams/<年>/<月>/<stem>.facts.json`（`python/guide_facts.py`）。
# **ガイドの品にだけ肉付けする**（facts から品を作らない）。骨組みの字（出どころつき）には混ぜず、行った箱に入る字だけを持つ。
# 結んだ品: 黒海ぞいの大通り（海岸の夕日の話）・ヨーロッパ広場・音楽噴水・5月6日公園・ヒンカリ。結ばなかったもの: 観覧車・日本庭園（品が無い）・
# ケーブルカー・植物園・ゴニオ要塞ほか（行った話の facts がまだ無い）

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


SEA = ["hJHBl9gsvfw@4080#fact", "DsQR_ARegqc@1800#place", "xxQ4XafROrQ@930#quote", "jEUDlyRvDWA@1200#fact"]
SQ = ["B-HpGmWTtgA@2460#move", "B-HpGmWTtgA@2520#place", "B-HpGmWTtgA@2550#quote"]
FT = ["B-HpGmWTtgA@2790#fact", "B-HpGmWTtgA@3060#fact", "B-HpGmWTtgA@2610#fact"]
SEA_STORY = {"text": "海沿いの石浜で、晴れそうな日は毎日、夕日を見ていました。海に沈む夕日を見られる場所は、珍しいと思います。",
             "facts": ["hJHBl9gsvfw@4080#fact", "DsQR_ARegqc@1800#place"]}
FT_STORY = {"text": "夜は、噴水が音楽に合わせて踊ります。最初はジャズのような心地いい音楽で、そのあと噴水が激しくなって、水しぶきが飛んできました。",
            "facts": ["B-HpGmWTtgA@2790#fact", "B-HpGmWTtgA@3060#fact"]}
went(todos, "boulevard", SEA, SEA[0])
went(see, "boulevard", SEA, SEA[0])
went(see, "europe", SQ, SQ[2])
went(todos, "fountain", FT, FT[0])
went(see, "fountain", FT, FT[0])
ZOO = ["Q7WR1notveY@2250#place", "Gr4RW4u9IFs@640#price"]
went(see, "park6may", ZOO, ZOO[0])
# 実用ガイドと、お金の目安の、本人の話の行（上では id だけを書いてある）
for _x in [p for g in basics["guide"] for p in g.get("points") or []] + [basics["budget"]["note"]]:
    if "facts" in _x:
        _x["facts"] = [fx(i) for i in _x["facts"]]
went(eat_items, "khinkali", ["lbrLNb6ERmY@3750#food"], "lbrLNb6ERmY@3750#food")

book = {
    "_meta": {
        "何か": "バトゥミを「ガイドブック型の街の面」（/travel/georgia/batumi）にするための材料。人口は Wikipedia の2026年の値で24万6千人あまり（10万人以上）。焼くのは python/guidebook_bake.py",
        "見張り": "python3 python/guide_book_check.py georgia/batumi（出どころの無い事実・座標の無い店・枠の外の座標）。マイマップの CSV も同じ道具が書く（--mymaps）",
        "出どころ": "事実を持つ欄には src（https と見た日）。座標は OpenStreetMap（Nominatim）。店の座標は Wolt の店の頁の緯度経度。値段と「いまも」は2024年以降の出どころ（Wikivoyage の日付の無い値段は unknown へ）。確かめきれないものは unknown へ",
        "行った": "バトゥミは2025年9月から2026年2月ごろまで長く滞在した街。行った箱は台本の末尾（went）が足す。行った担当の仕事（#1536）",
        "店": "店に結ぶ品は、2026年12月11日に見た Wolt の各店の品書きに載っている品だけ。値段は書かない（店内の値段と違うことがある。unknown）。Wikivoyage の店の欄（2018〜2022年の書き込み）は使っていない",
        "円": "円は 100円＝1.5976ラリ・1ユーロ＝2.7608ラリ（2026年12月24日のジョージア国立銀行のレート。1ラリ＝約62.6円）で直し、10円で丸めた",
        "地図": "多角形（range.polygon）は、その地区に入っている目印の座標を囲んで外へ広げた、おおよその範囲。区の境ではない。植物園・ゴニオ・マフンツェティ・ムティララ・ペトラ要塞・コブレティは見どころマップの外（矢印）",
        "rank": "見たいものの rank は、初めての人に向けた見どころの大きさ（1 が定番）",
        "選んだ問い": "どんな街の問いは、日本語の頁がバトゥミを語る3つ。Trip.com の記事の関連記事の題「黒海のラスベガス」、同じ記事の「アリとニノの動く彫像」、フォートラベルのスポット一覧の「メデア女王像」（about.why_src）",
        "キャッチの手本": "型3の愛称「黒海のラスベガス」は、Wikipedia の英語版が書くあだ名で、Trip.com の関連記事の題にもある。手本の文言は「『東欧のパリ』と称えられた街」（ブカレスト）",
        "同行": "同時に動くトビリシの担当と、共有の行（cities.json・travel.ts・stays.ts・seo_targets.json・SOLO・guidebook/index.ts）がぶつかったら、master を取り込んで両方の行を残す",
    },
    "city": {"key": "georgia/batumi", "name": "バトゥミ", "town": "batumi",
             "local": {"text": "ბათუმი", "lang": "ka", "roman": "Batumi", "src": s("o_town")}},
    "rate": {"text": "1ラリは約62.6円。ジョージアのラリ（GEL）は変動相場で、円は100円＝1.5976ラリ・1ユーロ＝2.7608ラリ（2026年12月24日のジョージア国立銀行のレート）で直した。",
             "src": s("nbg"), "unit": "ラリ", "eur_local": 2.7608, "eur_jpy": 172.81, "date": "2026-12-24"},
    "cover": {"catch": catch, "photo": photo("europe", "バトゥミのヨーロッパ広場")},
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
        "何か": "バトゥミのガイドブックの面（/travel/georgia/batumi）の組み立て。材料（guidebook.json）にあるのは事実で、ここにあるのは選びかたと並べかただけ。焼くのは python/guidebook_bake.py",
        "行った": "行った箱は、黒海ぞいの大通り・ヨーロッパ広場・音楽噴水・5月6日公園・ヒンカリと、実用ガイドの行きかた・街の中の足・治安、お金の目安。厚い話は記事（sunset・night）へ繋ぐ",
        "どんな街": "問いは日本語の頁がバトゥミを語る3つ（材料の about.why_src）。前の街の問いを写していない",
        "題": "「バトゥミ観光ガイド」が頭（docs/island-misses.md #332・#333）",
    },
    "title": "バトゥミ観光ガイド【2026年】見どころマップ・やりたいこと・グルメ｜ジョージア",
    "description": {"text": "ジョージアの黒海の港町バトゥミの観光ガイド。トビリシから鉄道で約4時間、ケーブルカーは往復39ラリ、植物園は25ラリ。見どころマップと、何日いるか、アジャルリ・ハチャプリの店まで。",
                    "facts": []},
    "persona": [
        "コーカサスを周る20〜30代の個人旅行者。トビリシから西へ移動してきて、バトゥミに何日いて何をするか決めかねている（いちばん大事な読み手）",
        "黒海の海辺とヤシ並木を歩きながら、夜の噴水とアリとニノの像を見たい人",
        "植物園・ゴニオ要塞・タマル女王の橋など、バトゥミからの日帰りの行き先を探している人",
    ],
    "terms": ["バトゥミ 観光", "バトゥミ 見どころ", "バトゥミ 地図", "バトゥミ グルメ", "バトゥミ トビリシ 移動"],
    "published": "2026-12-11",
    "cover": {"catch": 0},
    "cards": {},
    "say": {"see": "europe"},
    "items": {
        "todo/boulevard": {"story": SEA_STORY, "article": "sunset"},
        "see/boulevard": {"story": SEA_STORY, "article": "sunset"},
        "see/europe": {"story": {"text": "夜、ライトアップを見に出かけました。ジョージアで一番好きな場所です。9月に見た建物は、チェコ・ドイツ・フランスを混ぜたようでした。",
                                 "facts": ["B-HpGmWTtgA@2460#move", "B-HpGmWTtgA@2520#place", "SEG85OZzU0I@1750#place"]}, "article": "night"},
        "todo/fountain": {"story": FT_STORY, "article": "night"},
        "see/fountain": {"story": FT_STORY, "article": "night"},
        "see/park6may": {"story": {"text": "バトゥミに来て3日目ぐらいに、湖のある公園に入って、中の動物園を一周しました。入るのは無料でした。",
                                    "facts": ZOO}},
        "eat/khinkali": {"story": {"text": "豚が好きではないので、チキンのヒンカリを食べました。好みの味ではありませんでしたが、小籠包に近い料理でした。",
                                   "facts": ["lbrLNb6ERmY@3750#food"]}},
    },
    "about": {"vegas": {"q": "なぜ「黒海のラスベガス」？", "icon": "night"}, "alinino": {"q": "なぜ像が動く？", "icon": "statue"},
              "medea": {"q": "なぜメデアの像？", "icon": "crown"}},
    "areas": {"medea": {"color": "#ffd98a", "plan": [2, 1, 2]}, "boulevard": {"color": "#bfe3d0", "plan": [1, 2, 2]},
              "park": {"color": "#d9ccf5", "plan": [2, 2, 1]}},
    "summary": {
        "access": {"icon": "train", "value": "鉄道で約4時間", "lead": "トビリシから。2等35ラリ"},
        "days": {"icon": "suitcase", "value": "2〜4日", "lead": "街2日、日帰りこみ4日"},
        "budget": {"icon": "wallet", "value": "往復 39ラリ", "lead": "ケーブルカー。約2,440円"},
        "safety": {"icon": "key", "value": "おおむね安全", "lead": "スリと野犬に気をつける"},
    },
    "guides": {
        "airport": {"icon": "train", "lead": "トビリシから鉄道で約4時間"},
        "days": {"icon": "suitcase", "lead": "街と海辺で2日、日帰りまで入れて4日"},
        "transit": {"icon": "bus", "lead": "中心は歩ける。タクシーは乗る前に値段を決める"},
        "pay": {"icon": "currency", "lead": "通貨はラリ。小さな札を持つ"},
        "sim": {"icon": "sim", "lead": "電波はマグティ、連絡は WhatsApp"},
        "safety": {"icon": "key", "lead": "スリと、野犬と、荒い運転に気をつける"},
        "phrases": {"icon": "phrase"},
    },
    "season": {"lead": "海に入るなら夏。雨は秋に多い"},
    "pack": {"passport": "passport", "rain": "umbrella", "sun": "sunglasses", "bottle": "bottle", "insurance": "firstaid"},
}
