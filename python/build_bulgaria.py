# -*- coding: utf-8 -*-
"""ブルガリア（ソフィア）の案内（`/bulgaria`）の中身を焼く。

    python3 python/build_bulgaria.py

材料は `python/data/bulgaria/`:

| | |
| --- | --- |
| `facts.json` | 調べた事実（見どころ・食べもの・基本情報・ことば・買うもの・行事）。
               **件数はここに書かない**——足した日に古くなる。焼くと最後に数が出る |
| `fill.json`  | 料理の豚／酒／肉と、見どころの入場料 |
| `taste.json` | **あやとの好み。議事録から実測したもの**（全件、本人の発言の引用つき） |
| `places.json`| 料理・土産がひもづく実在の店・市場 |

出すのは `site/content/bulgaria.ts` だけ。

## 地図はマイマップ（2026-11-13。#1193・#1194）

あやと（ソフィア滞在中）:

> 見たいもの、食べたいもの、買いたいもののところにマップを入れてほしくて、
> どこにあるのか分かるようにしてほしいです。でマップが日本語じゃなくて見にくいので、
> 日本語のマップに変えてほしいです。Googleマップが使いやすかった。
> でアルクコースのセクションはいらないです。

地図は節ごとに3枚の **Google マイマップ**（`docs/mymaps.md`）。ここが焼くのは、その id と
開いた時点の中心・縮尺（`BG_MYMAPS`）だけ。**前の形（OSM のタイルを合成した絵に、日本語の札を
重ならないように置く仕掛け）は 2026-12-12 に消した**——マイマップに替えてから1か月、戻す話が出なかったため。

**歩くコースは焼いていない。** 材料（`fill.json` の `course`）は残してある
——理由はあちらの `_course_why`。

## 好みの印は付けない。豚と酒は、アイコンで知らせる（2026-11-15。#1228）

あやと（#1228）:

> 僕の好みを書いてることが多くて、第三者から見たときノイズになる。

前は、あやとの好み（豚が苦手・酒をやめた・ローカル市場が好き）を議事録から測って、
規則1本で ◎○⚠ を付けていた。**読む人はあやとではない。** 好みで品を外したり印を
付けたりせず、**豚肉あり・アルコールありの2つだけを事実として焼く**（`pork` `alcohol`）。
選ぶのは読む人（`docs/island-misses.md` #326）。

星（`rank`。1〜3）は一般の重要度なので残す。

## 出どころも焼く

面の終わりに出どころの一覧を出す（`docs/guide-design.md` 4-4）。だから
**事実の1件ごとに `src` を連れてくる**（入場料は `feesrc`、肉の中身は `meatsrc`）。

**見た日も焼く**（`facts.json` の `seen`。道 → `YYYY-MM-DD`）。面の出どころの行に「◯月◯日に見た」と出る
（`docs/country-guide.md` 1-2。スコピエ以降の街は台本が道ごとに持っている形）。道ごとに1つなので、
`fill.json` の入場料・肉の出どころと、面の組み立てが字で持つ出どころ（気候・クリスマス市・大使館）の日もここに置く。
**書くのは、その道を開いて字の中身がまだ合っているのを確かめた日だけ**（確かめずに今日の日付を入れない）。
"""

import datetime
import json
import math
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import guide_photos as gp  # noqa: E402  借りた写真の置き場の道は1か所で引く
from maps_link import search as maps_search  # noqa: E402  Google マップの道は1か所で組む

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "python" / "data" / "bulgaria"
OUT_TS = ROOT / "site" / "content" / "bulgaria.ts"

#: Google マイマップの埋め込みの id（`docs/mymaps.md`）。
#: **面に直書きしない。** 3枚の地図は材料から焼いた CSV を取り込んで作ってあり、
#: 作り直すと id が変わる。1か所に置いて、面はここから読む
MIDS = json.loads((SRC / "mymaps" / "mids.json").read_text(encoding="utf-8"))

F = json.loads((SRC / "facts.json").read_text(encoding="utf-8"))
FILL = json.loads((SRC / "fill.json").read_text(encoding="utf-8"))

#: 写真（Wikimedia Commons）。**無くても焼ける**ようにしてある——
#: 写真を集める仕事と面を作る仕事が別なので、片方を待って止まらないため。
#: ただし**1枚も無いまま出さない**。足りない件数は最後に数えて出す
_PH = SRC / "photos.json"
PHOTOS = json.loads(_PH.read_text(encoding="utf-8")) if _PH.exists() else {}

#: 中心部の枠（緯度経度）。**この中に入る見どころ・店だけに記号を振り、外は「中心から◯km」で出す。**
#: 前の街の地図（OSM のタイルを合成した絵。2026-12-12 に消した）が写していた範囲をそのまま持つ——
#: 枠を変えると、一覧の記号（A・B・C…）と「中心から◯km」の出る件が動くため
CENTER_BOX = {"west": 23.308625, "east": 23.334115, "south": 42.69026, "north": 42.703139}

#: 料理・土産がひもづく実在の店・市場
PLACES = json.loads((SRC / "places.json").read_text(encoding="utf-8"))

#: Google マップの検索に足す街の名前（現地の字）と、足さない見どころ（街の外にあるもの）
CITY = PLACES["city"]
NO_CITY = set(PLACES.get("no_city") or [])


def first_name(cyr: str, roman: str = "") -> str:
    """検索に使う名前。**「A / B」と2つ並べた名前は前の1つ**——並べたまま探すと、
    両方の字を持つ所にしか当たらない。現地の字が無ければローマ字で探す。"""
    return ((cyr or roman or "").split(" / ")[0]).strip()


def spot_maps(s: dict) -> str:
    """見どころの Google マップ。**座標ではなく、現地の字の名前 ＋ 街で検索して開く。**

    あやと（2026-11-15）:「座標に飛ばされてよく分かりにくい。店が分かるように、
    Google マップで検索をかけた状態で渡してほしい」。座標だと名前の無い点が1つ
    立つだけで、何の建物か・開いているかが出ない（`python/maps_link.py`）。
    """
    name = first_name(s.get("cyr", ""), s.get("roman", ""))
    return maps_search(name) if s["name"] in NO_CITY else maps_search(name, CITY)


def place_maps(p: dict) -> str:
    """店・市場の Google マップ。**見どころと同じ場所（`from_spot`）は、見どころと同じ字で探す**
    （同じ場所を2通りの字で探すと、片方だけ別の所に当たる）。店は `q`（名前と通り）＋ 街。"""
    if p.get("from_spot"):
        src = next((s for s in F["spots"] if s["name"] == p["from_spot"]), None)
        if not src:
            raise SystemExit("見どころに無い場所: %s" % p["from_spot"])
        return spot_maps(src)
    if not p.get("q"):
        raise SystemExit("検索の字（q）が無い店: %s" % p["key"])
    return maps_search(p["q"], CITY)


def near_maps(d: dict) -> str:
    """料理・土産の「近くで探す」。**品の現地の名前 ＋ 街**で、出している店の一覧を開く。

    **1軒を「ここ」と言わない**決まり（`places.json` の頭）には触れない——
    検索は店を並べるだけで、どれかを選んで渡してはいない。
    """
    return maps_search(first_name(d.get("cyr", ""), d.get("roman", "")), CITY)


#: 写真の欄。**出どころ（`cm`）と撮った人（`by`）とライセンス（`lic`）を必ず連れてくる。**
#: どれか1つでも欠けたら、その写真は使わない——出どころの書けない絵を島に置かない
#:
#: `img`（960）と `thumb`（500）は**島の置き場の道**（`python/guide_photos.py` が Commons から落とした絵）。
#: 面が Wikimedia から直に読むと、混んだ日に 429 で断られて写真が白く抜けた（2026-11-15）。
#: 1920 の `big` は焼かない（置くのは 960 まで。大きい表紙は描いた絵のほう）
PHOTO_KEYS = ("img", "thumb", "cm", "by", "lic", "alt")
PHOTO_KEY = "bulgaria/sofia"


def lent(p: dict) -> dict:
    """借りた写真の1枚を、置き場の道に直す。**置いていなければ焼かずに止める**"""
    img = gp.local(PHOTO_KEY, p["img"], 960, ROOT)
    thumb = gp.local(PHOTO_KEY, p.get("thumb") or p["img"], 500, ROOT)
    if not img or not thumb:
        raise SystemExit("借りた写真が置き場に無い: %s（先に python3 python/guide_photos.py %s）" % (p["cm"], PHOTO_KEY))
    return {**{k: p.get(k, "") for k in PHOTO_KEYS}, "img": img, "thumb": thumb}


def photo_of(kind: str, key: str) -> dict:
    """その1件の写真。**欠けていたら空の欄を返す**（面の側で分岐を書かないため）。"""
    p = (PHOTOS.get(kind) or {}).get(key) or {}
    if not all(p.get(k) for k in ("img", "cm", "lic")):
        return {k: "" for k in PHOTO_KEYS}
    return lent(p)


def esc(s) -> str:
    """TypeScript の文字列に入れる形。**改行とバッククォートを殺す**"""
    return (str(s or "").replace("\\", "\\\\").replace('"', '\\"')
            .replace("\n", " ").strip())


def main() -> None:
    fill_food = {x["jp"]: x for x in FILL["food"]}
    fill_spot = {x["name"]: x for x in FILL["spots"]}

    # ---- 突き合わせ。**名前が1つでも合わなければ焼かない**
    miss = [x["jp"] for x in F["food"] if x["jp"] not in fill_food]
    miss += [x["name"] for x in F["spots"] if x["name"] not in fill_spot]
    if miss:
        raise SystemExit("材料の名前が合いません: %s" % miss[:5])

    bad_nc = NO_CITY - {s["name"] for s in F["spots"]}
    if bad_nc:
        raise SystemExit("places.json の no_city が見どころに無い: %s" % sorted(bad_nc))

    spots, food, buy = [], [], []
    for s in F["spots"]:
        g = fill_spot[s["name"]]
        # **Google マップの道は、名前から1か所で作る**（`spot_maps`）。
        # 材料のほうに書いた字を持ち回ると、`hl=ja` のような直しが片側にだけ残る
        spots.append({**s, "fee": g.get("fee", ""), "feesrc": g.get("src", ""),
                      "maps": spot_maps(s),
                      **photo_of("spots", s["name"])})
    # 距離は下でまとめて出す（同じ計算を2回書かない）
    for d in F["food"]:
        g = fill_food[d["jp"]]
        # **豚と酒は事実として持つ**（好みの印にしない。#1228）
        food.append({**d, **{k: g[k] for k in ("pork", "alcohol", "meat", "note")},
                     "meatsrc": g.get("src", ""), "near": near_maps(d),
                     **photo_of("food", d["jp"])})
    alcohol = set(FILL["buy_alcohol"])
    miss_a = alcohol - {x["what"] for x in F["buy"]}
    if miss_a:
        raise SystemExit("土産の名前が合いません: %s" % sorted(miss_a))
    for x in F["buy"]:
        buy.append({**x, "alcohol": x["what"] in alcohol, "near": near_maps(x),
                    **photo_of("buy", x["what"])})

    # ---- 中心からの距離と、中心部の枠。**緯度経度から距離を出すのはここだけ。**
    # 面の側で出し直さない（`python/build_world_route.py` の国の寄りの地図と同じ決まり）
    c = F["center"]
    # 1.5km 四方の狭い範囲なので、経度を cos(緯度) で縮めれば十分に合う
    k = math.cos(math.radians(c["lat"]))

    def km(s):
        """中心からの距離（km）。緯度1度=111km、経度は cos で縮める"""
        return math.hypot((s["lat"] - c["lat"]) * 111.0,
                          (s["lon"] - c["lon"]) * 111.0 * k)

    def in_center(s) -> bool:
        """中心部の枠（`CENTER_BOX`）の中に入っているか。**外のものには記号を振らない**"""
        b = CENTER_BOX
        return b["west"] <= s["lon"] <= b["east"] and b["south"] <= s["lat"] <= b["north"]

    # ---- 見どころ。**中心から1km の中だけ**に記号を振る。
    # 外へ広げるほど中心の印が潰れる——リラ修道院（62km）まで入れた最初の版は
    # 1000x10359 の紙になった。**1.0 は恣意的な線ではない**: 距離を並べると
    # 0.95km（ネフスキー大聖堂）と 1.34km（NDK）のあいだに切れ目がある
    WALK_KM = 1.0
    near = [s for s in spots if km(s) <= WALK_KM and in_center(s)]
    # **近い順。** 地図の下に出す1行が「近いものから」で読めるようにする
    # **同着は名前で切る。** 並びが入力の順に左右されると、同じ材料から
    # 違う焼き上がりが出て、凍りの見張りが字面の差を「新しくなった」と読む
    far = sorted(({**s, "km": round(km(s), 1)} for s in spots
                  if km(s) > WALK_KM or not in_center(s)),
                 key=lambda s: (s["km"], s["name"]))

    # ---- 記号（A・B・C…）。**一覧と地図が同じ字で対応する**のが、るるぶの要。
    # 一覧は星（必見→余裕があれば）の順に並ぶので、**記号もその順**に振る。
    # 番号ではなく英字なのは、星（1〜3）と混ざらないようにするため
    near.sort(key=lambda s: (s["rank"], km(s), s["name"]))
    for i, s in enumerate(near):
        s["letter"] = chr(ord("A") + i) if i < 26 else ""

    # ---- 店・市場。**`where` に名前の出てくるものだけ**をピンにする。
    # 「どのレストランにもある」を1軒に落とすと、現地で探して見つからない
    by_spot = {s["name"]: s for s in spots}
    places = []
    for i, p in enumerate(PLACES["places"]):
        if p.get("from_spot"):
            # **座標を二重に持たない。** 見どころと同じ場所は見どころから引く
            src = by_spot.get(p["from_spot"])
            if not src:
                raise SystemExit("見どころに無い場所: %s" % p["from_spot"])
            lat, lon = src["lat"], src["lon"]
        else:
            lat, lon = p["lat"], p["lon"]
        places.append({"key": p["key"], "n": i + 1, "label": p["label"],
                       "roman": p.get("roman", ""), "what": p["what"],
                       "lat": lat, "lon": lon, "maps": place_maps(p),
                       "km": round(km({"lat": lat, "lon": lon}), 1),
                       "on": in_center({"lat": lat, "lon": lon})})
    by_key = {p["key"]: p for p in places}

    def tie(table: dict, rows: list, key: str):
        """料理・土産に、場所の番号をひもづける。**名前が1つでも合わなければ焼かない**"""
        bad = [k for k in table if k not in {r[key] for r in rows}]
        if bad:
            raise SystemExit("places.json の名前が合いません: %s" % bad[:5])
        used = []
        for r in rows:
            ks = table.get(r[key], [])
            miss_k = [x for x in ks if x not in by_key]
            if miss_k:
                raise SystemExit("places.json に無い場所: %s" % miss_k[:5])
            r["pins"] = [by_key[x]["n"] for x in ks]
            used += ks
        return used

    used_eat = tie(PLACES["food"], food, "jp")

    used_buy = tie(PLACES["buy"], buy, "what")

    ts = ['/** ソフィアの調べた事実（`/travel/bulgaria/sofia` の材料）。',
          ' *',
          ' * **手で直さない。** `python3 python/build_bulgaria.py` が焼く。',
          ' * 中身を直すなら `python/data/bulgaria/*.json` のほうを直す。',
          ' *',
          ' * 面の組み立て（やりたいこと・エリア・基本情報の並び）は `content/guidebook/bulgaria-sofia.ts`。',
          ' */',
          "",
          'export const BG_RATE = "%s";' % esc(F["rate_note"]),
          'export const BG_LEAD = "%s";' % esc(F["lead"]),
          ""]

    def cell(k, v):
        """欄ひとつ。**数・真偽・並びはそのまま、それ以外は字**にする"""
        if isinstance(v, (int, float, bool)) or isinstance(v, list):
            return "%s: %s" % (k, json.dumps(v, ensure_ascii=False))
        return '%s: "%s"' % (k, esc(v))

    def arr(name, rows, keys):
        ts.append("export const %s = [" % name)
        for r in rows:
            ts.append("  { " + ", ".join(cell(k, r.get(k)) for k in keys) + " },")
        ts.append("] as const;")
        ts.append("")

    # **地図はマイマップ**（あやと 2026-11-13「Googleマップが使いやすかった。
    # 今のやつはGoogleマップと違って見慣れてなくて見にくい」）。
    # `which` は面の節と1対1。足りない節があれば焼かずに落ちる——
    # 地図の無い節が黙って出るより、焼けないほうがいい
    want = {"see", "eat", "buy"}
    got = {m["which"] for m in MIDS["maps"]}
    if want - got:
        raise SystemExit("マイマップの id が足りません: %s" % sorted(want - got))

    # 開いた時点の中心と縮尺。**手で決めない。**
    #
    # 渡さないとマイマップは「全部のピンが入る縮尺」で開く。リラ修道院が62km 先に
    # あるので、見たいものの地図が県ごと写って中心部が点の塊になった。
    # そこで手で 15 と書いたら、今度は食べたいものの市場2つが画面の外に出た。
    # **どちらも、ピンの広がりを見ていないから起きる。** ピンから出す。
    #
    # 見たいものだけは**近いものだけで枠を出す**。遠いものを入れると、
    # 62km に合わせた縮尺に戻ってしまう——遠いものは地図の下に名前と距離で出る。
    def view(pts):
        """ピンの群れが収まる中心と縮尺。

        横 4:3 の枠（スマホで幅いっぱい・およそ 400x300）に、広がりの 1.35倍が
        入る縮尺を選ぶ。1.35 は余白——ピンの絵は点ではなく、下が尖った雫なので、
        端のピンがちょうど枠線に乗ると頭が切れる。
        """
        la = [q["lat"] for q in pts]
        lo = [q["lon"] for q in pts]
        clat, clon = (min(la) + max(la)) / 2, (min(lo) + max(lo)) / 2
        # 経度の幅は緯度で縮む。緯度の幅は「縦のほうが狭い」ぶんを横に直して比べる
        dlon = max(max(lo) - min(lo), 1e-4) * 1.35
        dlat = max(max(la) - min(la), 1e-4) * 1.35 * (400 / 300)
        span = max(dlon, dlat / math.cos(math.radians(clat)))
        # 幅 400px の画面に `span` 度が入る縮尺（256px のタイルが 2^z 枚で1周）
        z = math.floor(math.log2(360.0 / span * (400 / 256)))
        return "%.4f,%.4f" % (clat, clon), max(12, min(17, z))

    pin_src = {
        # **歩ける範囲のものだけ。** 遠いものは下の一覧が名前と距離で持つ。
        # 入れると62km のリラ修道院に合わせた縮尺に戻って、中心部が潰れる
        "see": [s for s in spots if km(s) <= WALK_KM],
        # `used_eat` / `used_buy` は `tie()` が返した、実際にひもづいた場所の名前
        "eat": [by_key[k] for k in dict.fromkeys(used_eat)],
        "buy": [by_key[k] for k in dict.fromkeys(used_buy)],
    }
    mymaps = []
    for m in MIDS["maps"]:
        pts = pin_src[m["which"]]
        if not pts:
            raise SystemExit("%s のピンが0件です" % m["which"])
        ll, z = view(pts)
        mymaps.append({**m, "ll": ll, "z": z})
    arr("BG_MYMAPS", mymaps, ["which", "mid", "title", "pins", "ll", "z"])

    arr("BG_FACTS", F["facts"], ["n", "unit", "cap"])
    arr("BG_IMAGE", F["image"], ["title", "body", "src"])
    arr("BG_HISTORY", F["history"], ["title", "body", "src"])
    arr("BG_BASICS", F["basics"], ["title", "body", "src"])
    # **記号と「中心から◯km」を、一覧の側にも入れる。** 地図とつき合わせるのに要る
    letters = {s["name"]: s["letter"] for s in near}
    kms = {s["name"]: s["km"] for s in far}
    for s in spots:
        s["letter"] = letters.get(s["name"], "")
        s["far"] = kms.get(s["name"], 0)
    # 緯度経度も一覧に入れる。前はガイドブックの見どころマップが写真のピンを置くのに使っていた（#1228）。
    # 2026-11-16 にピンをやめて、いまは面のどこも読んでいない（マイマップの CSV は `bulgaria_mymaps.py` が材料の JSON から直に読む）
    arr("BG_SPOTS", spots,
        ["letter", "far", "name", "cyr", "roman", "kana", "rank", "lat", "lon",
         "what", "how", "walk", "stay", "fee", "advice", "maps", "src", "feesrc", *PHOTO_KEYS])
    # 表紙の1枚。**入れ子でも素でも読む**——集めるほうの形に、焼くほうを縛られない
    _h = PHOTOS.get("hero") or {}
    _h = _h.get("hero") if isinstance(_h.get("hero"), dict) else _h
    hero = {k: (_h or {}).get(k, "") for k in PHOTO_KEYS}
    hero = lent(hero) if all(hero.get(k) for k in ("img", "cm", "lic")) else {k: "" for k in PHOTO_KEYS}
    ts.append("/** 面のいちばん上に敷く1枚。**無ければ空**で、面の側が字だけの頭に落とす */")
    ts.append("export const BG_HERO = { " + ", ".join(
        '%s: "%s"' % (k, esc(hero.get(k))) for k in PHOTO_KEYS) + " } as const;")
    ts.append("")
    # **店・市場の一覧。** 料理と土産は `pins` に番号だけを持っていて、
    # 名前・説明・Google マップの道はここから引く（同じ字を何度も焼かない）
    arr("BG_PLACES", places, ["n", "key", "label", "roman", "what", "maps", "km", "on"])
    arr("BG_FOOD", food,
        ["jp", "cyr", "roman", "kana", "rank", "pork", "alcohol", "what", "where",
         "price", "meat", "note", "pins", "near", "src", "meatsrc", *PHOTO_KEYS])
    # **「ここでしたいこと」はもう焼かない**（#1228）。あやとの好みから組んだ結論だったので、
    # 初めての人向けの「やりたいこと」は `content/guidebook/bulgaria-sofia.ts` が見どころの事実から組む
    arr("BG_BUY", buy,
        ["what", "cyr", "alcohol", "why", "where", "price", "pins", "near", "src", *PHOTO_KEYS])
    arr("BG_EVENTS", F["events"], ["what", "when", "body", "src"])
    arr("BG_WORDS", F["words"], ["cyr", "roman", "kana", "jp"])

    # 見た日は道ごと。崩れた日付と、まだ来ていない日は焼かずに落ちる（確かめていない日を出さない）
    seen = F.get("seen", {})
    today = datetime.date.today().isoformat()
    bad = sorted(u for u, d in seen.items() if not re.fullmatch(r"20\d\d-\d\d-\d\d", d) or d > today)
    if bad:
        raise SystemExit("facts.json の seen の日付が崩れているか、まだ来ていない: %s" % bad[:5])
    ts.append("/** 出どころを見た日（道 → `YYYY-MM-DD`）。面の出どころの行に「◯月◯日に見た」と出す */")
    ts.append("export const BG_SEEN: Readonly<Record<string, string>> = {")
    ts.extend('  "%s": "%s",' % (esc(u), seen[u]) for u in sorted(seen))
    ts.append("};")
    ts.append("")

    OUT_TS.write_text("\n".join(ts), encoding="utf-8")
    cited = {x.get(k) for x in spots + food + buy + F["events"] + F["basics"] + F["history"] + F["image"] + F["facts"]
             for k in ("src", "feesrc", "meatsrc") if x.get(k)}
    unseen = sorted(cited - set(seen))
    print("出どころ %d本・見た日あり %d本" % (len(cited), len(cited) - len(unseen))
          + ("" if not unseen else "  **見た日の無い道: %s**" % "、".join(unseen[:4])))
    shots = sum(1 for x in spots + food + buy if x.get("img")) + (1 if hero.get("img") else 0)
    want = len(spots) + len(food) + len(buy) + 1
    print("写真 %d/%d 枚" % (shots, want)
          + ("" if shots == want else "  **足りない: "
             + "、".join([x.get("name") or x.get("jp") or x.get("what")
                         for x in spots + food + buy if not x.get("img")][:6]) + "**"))
    print("焼いた %s（見どころ %d・食べもの %d／豚あり %d・酒 %d）"
          % (OUT_TS.name, len(spots), len(food),
             sum(1 for x in food if x["pork"]), sum(1 for x in food if x["alcohol"])))


if __name__ == "__main__":
    main()
