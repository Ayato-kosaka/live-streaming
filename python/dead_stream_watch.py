"""**島が名指ししている配信を、押したら本当に見られるかを1本ずつ確かめる。**

    python3 python/dead_stream_watch.py                 島ぜんぶ（既定）
    python3 python/dead_stream_watch.py --no-deep       oembed だけで済ませる（速い）
    python3 python/dead_stream_watch.py --ids AAA BBB   渡した id だけ見る（対照用）
    python3 python/dead_stream_watch.py --dir 写し      別の置き場を見る
    python3 python/dead_stream_watch_selftest.py         ネットに出ない側の対照

終了コード 0=ぜんぶ見られる / 1=見られないものがあった / **2=数えるものが無い**。

**2 を出すのは「0件でした」と言えないとき。** 見られないものが1本でも見つかったら、
測れなかったぶんが混ざっていても **1**（見つかった本数は本物で、直す相手がいる）。
0件のまま測れなかったぶんが残っていたら **2**——「見つからなかった」のか
「届かなかった」のかが分けられないので、**0件とは言わない。**

## なぜ要るか

issue #339 は**サムネイルが 403/404 で返る**ことを 401本ぶん数えたもので、
**「押したら見られるか」は誰も測っていなかった。** 分母も違う（401 対 719）。
サムネイルは YouTube が 404 でも灰色の板を返すので、**絵としては描けてしまう。**
絵が出ているかどうかと、押した人がその配信を見られるかどうかは、別のこと。

実測（2026-09-17、719本。測れなかった 0本）:

| | 件数 | 戻るか |
| --- | --- | --- |
| 押せば見られる | 695 | |
| 非公開（403） | 15 | **あやとが戻せる** |
| ログインが要る（401） | 2 | 戻せる見込み |
| 消えている（404） | 4 | 戻らない |
| **oembed は 200 を返すのに、押すと見られない** | **3** | 戻らない |
| 合わせて、押しても見られない | **24** | 戻せる 17 / 戻らない 7 |

いちばん下が、この見張りを作った理由。**oembed だけでは見えない。**
`LfUJ25h2f44`（年越し24時間配信）は oembed が題まで返すのに、押すと
「このライブ ストリームの記録は、ご覧いただけません」と出る。
配信が終わったあと録画が残らなかったぶんで、**oembed から見ると生きている。**
しかもこの1本は `legends.ts`（語り継がれている企画）に出ている。

## 戻るものと、戻らないものを分ける

ここがこの見張りのいちばん大事なところ。件数をひとまとめにしない。

| 種類 | 戻るか | 島が何をすべきか |
| --- | --- | --- |
| `PRIVATE`（403） | **あやとが戻せる**（限定公開・メンバー限定） | 戻るまで待てる。隠すなら**戻したらひとりでに戻る形**で |
| `LOGIN`（401） | あやとが戻せる見込み | 同上 |
| `GONE`（404） | **戻らない。** 誰にもどうにもできない | 島から外すか、見られないと分かる形にする |
| `NO_REC` | 戻らない（録画そのものが無い） | 同上 |

**403 と 404 を同じ扱いにしない。** 同じ「灰色のカード」にすると、
あやとが公開に戻した日に、島がそれを知らないまま隠し続ける。

## どうやって測るか（2段）

1. **oembed**（`https://www.youtube.com/oembed?...`）を1本ずつ。
   200 / 401 / 403 / 404 がそのまま返る。速い（1本 0.3 秒）
2. 200 だったものだけ **`youtubei/v1/player` の `playabilityStatus`**。
   ここで初めて「録画が無い」が見える

**2段目が言ってよいのは3つだけ**——「押せる」「録画が無い」「分からない」。
「消えている」「非公開」は**1段目の仕事**で、2段目がそう言い出したら
1段目と食い違っている＝こちらが測れていない、と読む。
これを分けていなかったせいで、**1度 148本を「消えている」と報告しかけた**
（`classify_player` の頭）。

**2段目は2回作り直した。**

| | どうだったか |
| --- | --- |
| `yt-dlp` | この箱では**4割**が「ロボットではないことを確かめさせて」で返る |
| watch の頁（1.3MB） | 文面は読めるが、**719回ぶら下げると 429** で箱ごと止まる |
| **`youtubei/v1/player`（数KB）** | 頁が中で叩いている口。**同じ文面が返って、軽い** |

1つめは 20本を当てて ok=12 / bot=8。4本ずつ 719本を当てたら、途中から
生きた配信まで8回とも断られた。2つめは 429 のあと10分ほど何も返らなくなった。

3つとも答えは同じで、違うのは**どれだけ重いか**だけ。
鍵は要らない（付けても付けなくても同じ答え。**鍵は書かない**）。
**外の道具に頼らない**ぶん、YouTube が組み立てを変えたら読めなくなるが、
そのときは `OK` ではなく `BLIND`（測れなかった）に落ちる。

**軽くしても、速く当てれば締め出される。** 2本ずつ・1本 3秒
（`PLAY_WORKERS` / `PLAY_GAP`。毎秒 0.7本、719本で 18分）。
**速くしようとすると、速くなるのではなく測れなくなる。**

**429 が来たら、全員で休む**（`_cool_down`）。締め出しは1本ごとではなく
**箱ごと**にかかるので、自分だけ下がって他が当て続けたら解けない。
1度めは2分、来るたび倍にして10分で頭打ち。

**ログインしていない側から見る。** cookie も鍵も渡さない。渡すと、あやとにだけ
見えるメンバー限定が「見られる」に化ける。**測りたいのは、視聴者さんが
押したときに見えるか。**

## 対照（測る前に、両側から当てる）

本物の面を測る前に、必ず**対照を先に回す**。
`--no-control` で外せるが、外した run は印字の頭に「根拠にならない」と出る
（対照そのものを手で確かめるとき用で、ふだん使うものではない）。

- **死んだ側**: 存在しない11字の id を当てて、`GONE` として拾えること
- **生きた側**: あやとの配信の中から選んだ id を当てて、**1件も出ないこと**
- **2段目の側**: oembed が 200 を返すのに録画の無い配信（`LfUJ25h2f44`）を当てて、
  `NO_REC` として拾えること。**ここが黙ると「698本ぜんぶ見られます」になる**

**どれか1つでも外れたら、本物の数字を1つも出さずに 2 で落ちる。**
ネットに届かない箱で回すと生きた側が落ちるので、**「0件でした」とは言えない。**
「見つからなかった」と「数えられなかった」は別のもの（`docs/island-standards.md` §15）。

## 印字に入れないもの

このリポジトリは公開で、Actions のログも誰でも読める。
出すのは**配信ID・日付・件数・ファイル名**だけ。
**視聴者さんの名前・チャンネルID・コメント本文・鍵の値は1文字も出さない。**
配信の題も出さない（あやとのものだが、出しても分かることが増えないため）。
"""

from __future__ import annotations

import json
import random
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from unicodedata import east_asian_width

REPO = Path(__file__).resolve().parent.parent
CONTENT = REPO / "site" / "content"

# 焼き込みの中で配信を名指ししている鍵。**名前で分かるぶん。**
# ここは形を見ない——`videoId` と書いてあるものは配信IDだと信じてよい
VIDEO_RE = re.compile(r'"?(?:videoId|v|video)"?:\s*"([A-Za-z0-9_-]{11})"')

# **名前で分からない書きかた**（2026-09-19）。ここを見ていなかったので、
# `chapterStreams.ts` の 717本・`shorts.ts` の 83本・`streamPeaks.ts` の 267本が
# **1本も数えられていなかった。** 見張りは毎晩「9本の焼き込みを見ました」と
# 言っていて、そこに一度も出てこなかった（`docs/island-misses.md` #168）。
#
# | 書きかた | どこ |
# | --- | --- |
# | `["日付", "ID", …]` | `chapterStreams.ts` `legendDays.ts` `countryStats.ts` |
# | `"ID": { … }` | `streamPeaks.ts` |
# | `id: "ID"` | `shorts.ts` |
#
# **形を見ないと拾えない。** `"middle-east": {` も `id: "app-android"` も
# 同じ11字なので、素直に広げると分母のほうが膨らむ（実測で偽物 10 件）。
LOOSE_RE = re.compile(
    r'\[\s*"\d{4}-\d\d-\d\d",\s*"([A-Za-z0-9_-]{11})"'  # ["日付", "ID", …]
    r'|"([A-Za-z0-9_-]{11})"\s*:\s*\{'                     # "ID": {…}
    r'|\bid:\s*"([A-Za-z0-9_-]{11})"'                       # id: "ID"
)

# YouTube の id の11字目に立てる字。**16通りしかない**——64ビットを6ビットずつ
# 11字に載せるので、最後の字は4ビットぶんしか使わない。
# `dead_stream_watch_selftest.py` の `TAIL_OK` と同じ（あちらは対照の id を作るため）
TAIL_OK = frozenset("AEIMQUYcgkosw048")


def looks_like_video(v: str) -> bool:
    """名前で分からない11字が、配信IDの形をしているか。

    2つ見る。**どちらも本番の 813本ぜんぶが通ることを確かめてある**（2026-09-19）
    （`dead_stream_watch_selftest.py` の「本物がぜんぶ形の規則を通る」）。

    1. 11字目が `TAIL_OK` にある（`middle-east` の `t`、`app-android` の `d`、
       `newyear-24h` の `h`、`latvia-s167` の `7` はここで落ちる）
    2. 大文字か数字を1つ以上もつ。小文字と `-` だけの11字は slug のほう
       （`netherlands` `french-toas` `okonomiyaki` がここで落ちる。
       1 だけでは通ってしまう）

    **`VIDEO_RE` には当てない。** 名前で分かっているものを形で落とすと、
    落ちたことに誰も気づけない。ここは「名前が無いぶんを、形で補う」側だけ。
    """
    return v[10] in TAIL_OK and any(c.isupper() or c.isdigit() for c in v)


DATE_RE = re.compile(r"\d{4}-\d{2}-\d{2}")
# 配信IDの形。**`-` や `_` で始まるものもある**
ID_RE = re.compile(r"[A-Za-z0-9_-]{11}")

# 同じ塊の中にある日付を拾う窓（文字数）。
# 日付は「その配信の日」で、あやとがどれを戻すかを決めるときの手がかりになる
# （issue #339 は13本が8日間に固まっていることで、まとめて片付くと分かった）
DATE_WINDOW = 240

# --- 見られない種類。**戻るものと戻らないものを混ぜない** ---
OK = "OK"  # 押せば見られる
PRIVATE = "PRIVATE"  # 403。非公開・限定公開・メンバー限定。**あやとが戻せる**
LOGIN = "LOGIN"  # 401。ログインが要る。**あやとが戻せる見込み**
GONE = "GONE"  # 404。消えている。**戻らない**
NO_REC = "NO_REC"  # oembed は 200 だが、録画が無い。**戻らない**
OTHER = "OTHER"  # 上のどれでもない返り（新しい形が来たら、黙って OK に畳まない）
BLIND = "BLIND"  # 測れなかった（届かない・判断がつかない）。**0件と言わない**

# 戻せる見込みのあるもの（あやとの操作で公開に戻る）
CURABLE = (PRIVATE, LOGIN)
# 誰にもどうにもできないもの
FOREVER = (GONE, NO_REC)

LABEL = {
    OK: "押せば見られる",
    PRIVATE: "非公開（403。あやとが戻せる）",
    LOGIN: "ログインが要る（401。あやとが戻せる見込み）",
    GONE: "消えている（404。戻らない）",
    NO_REC: "録画が無い（押すと見られない。戻らない）",
    OTHER: "見たことのない返り",
    BLIND: "測れなかった",
}

# 焼き込み1本ずつの「どの面に出るか」。**重さが違う。**
# `projects.ts`（企画の表。伝説の見どころの配信）に出ている1本と `onThisDay.ts` にしか出ていない1本は、
# 同じ1件でも島の見え方がまるで違う。件数だけ出すと、そこが消える。
# **面の名前は人が書く。** 取り込み元から導けるのは「どのファイルに在るか」までで、
# それがどの画面のどこに出るかは import の網からは決まらない（1本が何面からも読まれる）
PAGES: dict[str, str] = {
    "projects.ts": "企画の表。伝説の見どころの配信（/legends, /streams, 島の棚）",
    "countries.ts": "歩いた国（/map/<国>）と、その話の出てくる配信",
    "recipes.ts": "台所の品（/kitchen/<品>）",
    "apps.ts": "作ったアプリ（/apps/<名前>）",
    "voices.ts": "島の声（/about）",
    "streamTypes.ts": "配信の種類（/streams, /kitchen, /about）",
    "cityStreams.ts": "街ごとの配信一覧（/map/<国>）",
    "onThisDay.ts": "1年前の今日（島のトップ）",
    "kitchenTalk.ts": "料理のときのコメント（/kitchen/<品>。40本、どれも他の面にも出る）",
    # 島のくらし（ゲーム。#1466）。数の正本で、建物の予定地が「見た配信」を持つ
    "game.ts": "島のくらしの建物の予定地（表紙の島の遊ぶ層の、見た配信へのリンク）",
    # ここから下は、名前で分からない書きかたで名指ししていた面（2026-09-19）
    "countryStats.ts": "国ごとの「いちばん人が集まった配信」（/map/<国>）",
    "nordic.ts": "北欧の旅の、その日の配信（/nordic/day/<n>, /nordic/<国>）",
    "chapterStreams.ts": "過去の島の配信一覧（/island/<章>/streams）",
    "legendDays.ts": "語り継がれている企画の、日ごとの配信（/legends/<名前>）",
    "shorts.ts": "ショート動画の棚（/map, 島の棚）",
    "streamPeaks.ts": "コメントがいちばん重なった秒（配信カードの押しどころ）",
    "months.ts": "月ごとのふりかえりの、その月の配信ぜんぶ（/months/<年-月>）",
    # 街のガイドブック（`content/guidebook/<国>-<街>.ts`。焼くのは `python/guidebook_bake.py`。#1228）
    "georgia-tbilisi.ts": "トビリシのガイドブック（/travel/georgia/tbilisi）の、行った所の場面・一言のリンク",
    "georgia-batumi.ts": "バトゥミのガイドブック（/travel/georgia/batumi）の、行った所の場面・一言のリンク",
    "georgia-kazbegi.ts": "カズベキのガイドブック（/travel/georgia/kazbegi）の、行った所の場面・一言のリンク",
    "north-macedonia-skopje.ts": "スコピエのガイドブック（/travel/north-macedonia/skopje）の、行った所の場面・一言・あやとの1日の額のリンク",
    "albania-tirana.ts": "ティラナのガイドブック（/travel/albania/tirana）の、行った所の場面・一言のリンク",
    "turkey-istanbul.ts": "イスタンブールのガイドブック（/travel/turkey/istanbul）の、行った所の場面・一言のリンク",
    "armenia-yerevan.ts": "エレバンのガイドブック（/travel/armenia/yerevan）の、行った所の場面・一言のリンク",
    "egypt-siwa.ts": "シワのガイドブック（/travel/egypt/siwa）の、行った所の場面・一言のリンク",
    "uk-london.ts": "ロンドンのガイドブック（/travel/uk/london）の、行った所の場面・一言のリンク",
    # 手で組んだ街のガイドブックの「行った」だけ（焼くのは `python/guidebook_went.py`）
    "bulgaria-sofia.ts": "ソフィアのガイドブック（/travel/bulgaria/sofia）の、実用ガイドとお金の「行った」の場面のリンク（この5つだけ手で持つ）",
    "bulgaria-sofia-went.ts": "ソフィアのガイドブック（/travel/bulgaria/sofia）の、行った所の場面・一言のリンク",
    # 旅のガイドの記事（`content/travel/<国>/<街>-<話>.ts`。焼くのは `python/guide_article.py`）
    "skopje-prices.ts": "スコピエの物価の記事（/travel/north-macedonia/skopje/prices）の、値段の表と一言の場面のリンク",
    "sofia-prices.ts": "ブルガリアの物価の記事（/travel/bulgaria/sofia/prices）の、値段の表と一言の場面のリンク",
    "skopje-matka.ts": "マトカ渓谷に行ってきた記事（/travel/north-macedonia/skopje/matka）の、一言と場面のリンク",
    "sofia-banitsa.ts": "ソフィアのパン屋でバニツァを食べてきたの記事（/travel/bulgaria/sofia/banitsa）の、一言と場面のリンク",
    "sofia-xmas.ts": "ソフィアのクリスマスマーケットに行ってきたの記事（/travel/bulgaria/sofia/xmas）の、一言と場面のリンク",
    "sofia-hotspring.ts": "ソフィアの温泉水を蛇口で飲んできたの記事（/travel/bulgaria/sofia/hotspring）の、一言と場面のリンク",
    "sofia-nevsky.ts": "ソフィアのアレクサンドル・ネフスキー大聖堂に行ってきたの記事（/travel/bulgaria/sofia/nevsky）の、一言と場面のリンク",
    "sofia-mekitsa.ts": "ソフィアで揚げパンのメキツァを食べてきたの記事（/travel/bulgaria/sofia/mekitsa）の、一言と場面のリンク",
    "sofia-biryani.ts": "ソフィアの宿の共同キッチンでビリヤニを作ってきたの記事（/travel/bulgaria/sofia/biryani）の、一言と場面のリンク",
    "sofia-xmas-hotwine.ts": "ソフィアで、ブルガリア最大のクリスマスマーケットに行ってきたの記事（/travel/bulgaria/sofia/xmas-hotwine）の、一言と場面のリンク",
    "sofia-flixbus.ts": "ソフィアからブカレストへフリックスバスで移動してきたの記事（/travel/bulgaria/sofia/flixbus）の、一言と場面のリンク",
    "bucharest-couscous.ts": "ブカレストのホステルのキッチンでクスクスを作ってきたの記事（/travel/romania/bucharest/couscous）の、一言と場面のリンク",
    "bucharest-nightlife.ts": "ブカレストで知り合った友達とナイトライフに行ってきたの記事（/travel/romania/bucharest/nightlife）の、一言と場面のリンク",
    "bucharest-starbucks.ts": "ブカレストのスタバでカフェラテを頼んできたの記事（/travel/romania/bucharest/starbucks）の、一言と場面のリンク",
    "bucharest-curry.ts": "ブカレストで友達に日本のカレーを作ってきたの記事（/travel/romania/bucharest/curry）の、場面のリンク",
    "bucharest-sukiyaki.ts": "ブカレストの友達の家ですき焼きを作ってきたの記事（/travel/romania/bucharest/sukiyaki）の、一言と場面のリンク",
    "belgrade-ice.ts": "冬のベオグラードに着いたら道が凍っていたの記事（/travel/serbia/belgrade/ice）の、一言と場面のリンク",
    "belgrade-mic.ts": "ベオグラードでマイクを探したら「どの店にも売ってない」と言われたの記事（/travel/serbia/belgrade/mic）の、一言と場面のリンク",
    "belgrade-fortress.ts": "ベオグラード要塞の入場料は無料の記事（/travel/serbia/belgrade/fortress）の、一言と場面のリンク",
    "belgrade-bus-station.ts": "ベオグラードのバスターミナルは入場料300ディナールの記事（/travel/serbia/belgrade/bus-station）の、一言と場面のリンク",
    "belgrade-xmas-market.ts": "ベオグラードのクリスマスマーケットで現金を使い切ろうとしたらケチが出たの記事（/travel/serbia/belgrade/xmas-market）の、一言と場面のリンク",
    "belgrade-saint-sava.ts": "ベオグラードの聖サヴァ大聖堂に入ったら金ピカだったの記事（/travel/serbia/belgrade/saint-sava）の、一言と場面のリンク",
    "bucharest-xmas-market.ts": "ブカレストのクリスマスマーケットは入場無料で遊園地みたいだったの記事（/travel/romania/bucharest/xmas-market）の、一言と場面のリンク",
    "split-steak.ts": "スプリトでAIにステーキ屋を探してもらったの記事（/travel/croatia/split/steak）の、一言と場面のリンク",
    "batumi-cat-scratch.ts": "バトゥミで野良猫に引っかかれて、病院でワクチンを5回打ったの記事（/travel/georgia/batumi/cat-scratch）の、一言と場面のリンク",
    "batumi-police.ts": "バトゥミの海辺で深夜に職務質問されて、出てきたのはnanacoだったの記事（/travel/georgia/batumi/police）の、一言と場面のリンク",
    "tbilisi-dinner.ts": "トビリシのホステルで、名前も知らないおじさんが晩ご飯をくれたの記事（/travel/georgia/tbilisi/dinner）の、一言と場面のリンク",
    "split-shrimp.ts": "スプリトの魚市場でエビを買ってリゾットを作ったら、宿の猫に狙われ続けたの記事（/travel/croatia/split/shrimp）の、一言と場面のリンク",
    "split-shoes.ts": "スプリトで靴の臭いに困って、ティーバッグを詰めてみたの記事（/travel/croatia/split/shoes）の、一言と場面のリンク",
    "split-palace.ts": "スプリトの宮殿に行ったら、城じゃなくて人が暮らす街だったの記事（/travel/croatia/split/palace）の、一言と場面のリンク",
    "split-marjan.ts": "スプリトのマリアンの丘に登って、海に沈む夕日を1時間待ったの記事（/travel/croatia/split/marjan）の、一言と場面のリンク",
    "split-souvenir.ts": "スプリトのお土産を探して旧市街の店を回ったら、ポーチが一つも買えなかったの記事（/travel/croatia/split/souvenir）の、一言と場面のリンク",
    "split-christmas.ts": "スプリトのクリスマスマーケットに行ったら、何も食べずに終わったの記事（/travel/croatia/split/christmas）の、一言と場面のリンク",
    "split-bus.ts": "スプリトからドゥブロヴニクへバスで移動したの記事（/travel/croatia/split/bus）の、一言と場面のリンク",
    "shkoder-onion.ts": "シュコドラで玉ねぎを探して歩き回ったの記事（/travel/albania/shkoder/onion）の、一言と場面のリンク",
    "shkoder-banknote.ts": "シュコドラの宿で「20ユーロ」を出したら、セルビアのお札だったの記事（/travel/albania/shkoder/banknote）の、一言と場面のリンク",
    "shkoder-atm.ts": "アルバニア・シュコドラのATMで手数料1200円の記事（/travel/albania/shkoder/atm）の、一言と場面のリンク",
    "shkoder-castle.ts": "シュコドラのロザファ城へ歩いて行ったの記事（/travel/albania/shkoder/castle）の、一言と場面のリンク",
    "athens-bus-from-albania.ts": "アルバニアからアテネまで18時間半のバスに乗ったの記事（/travel/greece/athens/bus-from-albania）の、一言と場面のリンク",
    "athens-christmas-street.ts": "アテネで、クリスマスの飾りだらけの通りを見つけたの記事（/travel/greece/athens/christmas-street）の、一言と場面のリンク",
    "athens-kebab.ts": "アテネの3ユーロのケバブを食べたの記事（/travel/greece/athens/kebab）の、一言と場面のリンク",
    "shkoder-fried-chicken.ts": "アルバニア・シュコドラのスーパーで買い出し2500円の記事（/travel/albania/shkoder/fried-chicken）の、一言と場面のリンク",
    "dubrovnik-pouch.ts": "ドゥブロヴニクで髭剃りのケースを探して、コルクのポーチを買ったの記事（/travel/croatia/dubrovnik/pouch）の、一言と場面のリンク",
    "dubrovnik-stairs.ts": "ドゥブロヴニクの高台から旧市街まで歩いたの記事（/travel/croatia/dubrovnik/stairs）の、一言と場面のリンク",
    "dubrovnik-old-town.ts": "ドゥブロヴニク旧市街の歩き方の記事（/travel/croatia/dubrovnik/old-town）の、一言と場面のリンク",
    "dubrovnik-game-of-thrones.ts": "ドゥブロヴニクのゲーム・オブ・スローンズのロケ地を歩いたの記事（/travel/croatia/dubrovnik/game-of-thrones）の、一言と場面のリンク",
    "dubrovnik-border-bus.ts": "ドゥブロヴニクからアルバニアへバスで向かったの記事（/travel/croatia/dubrovnik/border-bus）の、一言と場面のリンク",
    "bucharest-military-museum.ts": "ブカレストの軍事博物館に行ってきたの記事（/travel/romania/bucharest/military-museum）の、一言と場面のリンク",
    "bucharest-sarmale.ts": "ブカレストのルーマニア料理店でサルマーレを食べてきたの記事（/travel/romania/bucharest/sarmale）の、一言と場面のリンク",
    "bucharest-papanasi.ts": "ブカレストで名物の揚げパンケーキ、パパナシを食べてきたの記事（/travel/romania/bucharest/papanasi）の、一言と場面のリンク",
    "timisoara-mcdonalds.ts": "ティミショアラで乗り換えの4時間、誕生日の朝ごはんはマクドだったの記事（/travel/romania/timisoara/mcdonalds）の、一言と場面のリンク",
    "skopje-stray-cats.ts": "スコピエで野良猫に餌付けしてきたの記事（/travel/north-macedonia/skopje/stray-cats）の、一言と場面のリンク",
    "skopje-cookie.ts": "北マケドニアのクッキーにハマったの記事（/travel/north-macedonia/skopje/cookie）の、一言と場面のリンク",
    "skopje-panpan.ts": "スコピエでバゲットを探して、パン屋パンパンへ行ってきたの記事（/travel/north-macedonia/skopje/panpan）の、一言と場面のリンク",
    "skopje-debar-maalo.ts": "スコピエのおしゃれ地区デバル・マーロを歩いてきたの記事（/travel/north-macedonia/skopje/debar-maalo）の、一言と場面のリンク",
    "skopje-clement.ts": "スコピエの聖クリメント・オフリド大聖堂に行ってきたの記事（/travel/north-macedonia/skopje/clement）の、一言と場面のリンク",
    "skopje-kosmos.ts": "スコピエの食堂コスモスでタヴチェ・グラフチェを食べてきたの記事（/travel/north-macedonia/skopje/kosmos）の、一言と場面のリンク",
    "skopje-square.ts": "スコピエのマケドニア広場で銅像めぐりをしてきたの記事（/travel/north-macedonia/skopje/square）の、一言と場面のリンク",
    "skopje-oldtown.ts": "スコピエの旧市街を歩いてきたの記事（/travel/north-macedonia/skopje/oldtown）の、一言と場面のリンク",
    "skopje-kale.ts": "スコピエ城塞に行ってきたの記事（/travel/north-macedonia/skopje/kale）の、一言と場面のリンク",
    "skopje-vodno.ts": "ヴォドノ山に登ってきたの記事（/travel/north-macedonia/skopje/vodno）の、一言と場面のリンク",
    "tirana-walk.ts": "ティラナの中心を歩いて回ってきたの記事（/travel/albania/tirana/walk）の、一言と場面のリンク",
    "tirana-sufllaqe.ts": "ティラナでスフラキとケバブを食べ比べてきたの記事（/travel/albania/tirana/sufllaqe）の、一言と場面のリンク",
    "tirana-mosque.ts": "ティラナの大きなモスクに入ってきたの記事（/travel/albania/tirana/mosque）の、一言と場面のリンク",
    "tirana-gjelltore.ts": "ティラナの大衆食堂でミートボールのスープを食べてきたの記事（/travel/albania/tirana/gjelltore）の、一言と場面のリンク",
    "tirana-airport.ts": "ティラナ空港から市内へバスで出てきたの記事（/travel/albania/tirana/airport）の、一言と場面のリンク",
    "tirana-hostel.ts": "ティラナのホステルで2回盗まれたの記事（/travel/albania/tirana/hostel）の、一言と場面のリンク",
    "istanbul-blue.ts": "ブルーモスクに入ってきたの記事（/travel/turkey/istanbul/blue）の、一言と場面のリンク",
    "istanbul-galata.ts": "新市街のガラタ塔まで歩いてきたの記事（/travel/turkey/istanbul/galata）の、一言と場面のリンク",
    "istanbul-ferry.ts": "フェリーでアジア側へ渡ってきたの記事（/travel/turkey/istanbul/ferry）の、一言と場面のリンク",
    "istanbul-touts.ts": "イスタンブールで声をかけてきたおじさんについて行ったの記事（/travel/turkey/istanbul/touts）の、一言と場面のリンク",
    "istanbul-arrival.ts": "イスタンブールに着いた日の記事（/travel/turkey/istanbul/arrival）の、一言と場面のリンク",
    "yerevan-sevan.ts": "セヴァン湖に行ってきたの記事（/travel/armenia/yerevan/sevan）の、一言と場面のリンク",
    "yerevan-bus.ts": "エレバンのバスの乗り方の記事（/travel/armenia/yerevan/bus）の、一言と場面のリンク",
    "yerevan-lake.ts": "エレバン湖まで歩いてきたの記事（/travel/armenia/yerevan/lake）の、一言と場面のリンク",
    "yerevan-cascade.ts": "カスケードの大階段を上ってきたの記事（/travel/armenia/yerevan/cascade）の、一言と場面のリンク",
    "yerevan-memorial.ts": "ジェノサイド記念碑まで歩いてきたの記事（/travel/armenia/yerevan/memorial）の、一言と場面のリンク",
    "yerevan-bakery.ts": "エレバンのパン屋でガタを食べてきたの記事（/travel/armenia/yerevan/bakery）の、一言と場面のリンク",
    "yerevan-market.ts": "エレバンの市場を歩いてきたの記事（/travel/armenia/yerevan/market）の、一言と場面のリンク",
    "siwa-lake.ts": "シワオアシスの塩湖に入ってきたの記事（/travel/egypt/siwa/lake）の、一言と場面のリンク",
    "siwa-sunset.ts": "シワのオアシスで夕日を待ったの記事（/travel/egypt/siwa/sunset）の、一言と場面のリンク",
    "sofia-yogurt.ts": "ソフィアで本場のヨーグルトを探してきたの記事（/travel/bulgaria/sofia/yogurt）の、一言と場面のリンク",
    "cairo-giza.ts": "ギザのピラミッドに行ってきたの記事（/travel/egypt/cairo/giza）の、一言と場面のリンク",
    "cairo-arrival.ts": "カイロに着いた日と街の動きかたの記事（/travel/egypt/cairo/arrival）の、一言と場面のリンク",
    "cairo-food.ts": "カイロで食べてきたものの記事（/travel/egypt/cairo/food）の、一言と場面のリンク",
    "luxor-arrival.ts": "ルクソールにバスで着いたの記事（/travel/egypt/luxor/arrival）の、一言と場面のリンク",
    "luxor-west-bank.ts": "ルクソールの墓と葬祭殿に行ってきたの記事（/travel/egypt/luxor/west-bank）の、一言と場面のリンク",
    "larnaca-airport.ts": "ラルナカのバスと空港の記事（/travel/cyprus/larnaca/airport）の、一言と場面のリンク",
    "larnaca-after-egypt.ts": "エジプトのあとのラルナカの記事（/travel/cyprus/larnaca/after-egypt）の、一言と場面のリンク",
    "nicosia-first-week.ts": "ニコシアに着いた週の記事（/travel/cyprus/nicosia/first-week）の、一言と場面のリンク",
    "nicosia-old-town.ts": "ニコシアの旧市街を歩いた日の記事（/travel/cyprus/nicosia/old-town）の、一言と場面のリンク",
    "south-france-villages.ts": "南フランスを車で回った前半の記事（/travel/france/south-france/villages）の、一言と場面のリンク",
    "south-france-baux-collioure.ts": "南フランスを車で回った後半の記事（/travel/france/south-france/baux-collioure）の、一言と場面のリンク",
    "paris-arrival.ts": "パリに戻って街を歩いた記事（/travel/france/paris/arrival）の、一言と場面のリンク",
    "paris-walk.ts": "パリを歩き尽くした日の記事（/travel/france/paris/walk）の、一言と場面のリンク",
    "paris-baguette.ts": "パリで暮らすように過ごした数日の記事（/travel/france/paris/baguette）の、一言と場面のリンク",
    "paris-seine-cruise.ts": "セーヌ川の夜のクルーズの記事（/travel/france/paris/seine-cruise）の、一言と場面のリンク",
    "paris-first-week.ts": "パリに着いて1週間弱の記事（/travel/france/paris/first-week）の、一言と場面のリンク",
    "dead-sea-beach.ts": "死海のホテルのビーチに行ってきたの記事（/travel/jordan/dead-sea/beach）の、一言と場面のリンク",
    "amman-food.ts": "アンマンで食べ歩いたの記事（/travel/jordan/amman/food）の、一言と場面のリンク",
    "amman-walk.ts": "アンマンの街を歩いたの記事（/travel/jordan/amman/walk）の、一言と場面のリンク",
    "amman-citadel.ts": "アンマン城塞とローマ劇場に行ってきたの記事（/travel/jordan/amman/citadel）の、一言と場面のリンク",
    "amman-arrival.ts": "アンマンに着いた日の記事（/travel/jordan/amman/arrival）の、一言と場面のリンク",
    "petra-town.ts": "ペトラの町でお菓子を食べ歩いたの記事（/travel/jordan/petra/town）の、一言と場面のリンク",
    "petra-dinner.ts": "ペトラの家でマンサフをご馳走になったの記事（/travel/jordan/petra/dinner）の、一言と場面のリンク",
    "petra-ruins.ts": "ペトラ遺跡に行ってきたの記事（/travel/jordan/petra/ruins）の、一言と場面のリンク",
    "kutaisi-cheese-bread.ts": "クタイシでチーズパンを探し続けたの記事（/travel/georgia/kutaisi/cheese-bread）の、一言と場面のリンク",
    "kutaisi-walk.ts": "クタイシの街を歩いて回ったの記事（/travel/georgia/kutaisi/walk）の、一言と場面のリンク",
    "borjomi-arrival.ts": "ボルジョミに着いたの記事（/travel/georgia/borjomi/arrival）の、一言と場面のリンク",
    "borjomi-falls-hike.ts": "ボルジョミの滝から、温水プールまで歩いたの記事（/travel/georgia/borjomi/falls-hike）の、一言と場面のリンク",
    "borjomi-quiet-town.ts": "外国人のいないボルジョミで過ごしたの記事（/travel/georgia/borjomi/quiet-town）の、一言と場面のリンク",
    "zugdidi-walk.ts": "ズグディディの街を歩いたの記事（/travel/georgia/zugdidi/walk）の、一言と場面のリンク",
    "zugdidi-eat-drink.ts": "ズグディディで食べて飲んだものの記事（/travel/georgia/zugdidi/eat-drink）の、一言と場面のリンク",
    "mestia-first-days.ts": "メスティアに着いて、塔を見て、山に登ったの記事（/travel/georgia/mestia/first-days）の、一言と場面のリンク",
    "tbilisi-ropeway.ts": "トビリシのロープウェイの料金と乗り方の記事（/travel/georgia/tbilisi/ropeway）の、一言と場面のリンク",
    "tbilisi-botanical.ts": "トビリシの植物園の入場料と回り方の記事（/travel/georgia/tbilisi/botanical）の、一言と場面のリンク",
    "tbilisi-hill.ts": "山頂の遊園地まで歩いて登ってきたの記事（/travel/georgia/tbilisi/hill）の、一言と場面のリンク",
    "tbilisi-japanese-food.ts": "トビリシの日本食スーパーの値段の記事（/travel/georgia/tbilisi/japanese-food）の、一言と場面のリンク",
    "batumi-sunset.ts": "バトゥミの黒海の夕日を見に通ったの記事（/travel/georgia/batumi/sunset）の、一言と場面のリンク",
    "batumi-night.ts": "ヨーロッパ広場の噴水と、観覧車の夜の記事（/travel/georgia/batumi/night）の、一言と場面のリンク",
    "kazbegi-bus.ts": "カズベキのバス停で待った日の記事（/travel/georgia/kazbegi/bus）の、一言と場面のリンク",
    "kazbegi-valley.ts": "カズベキの谷まで行った日の記事（/travel/georgia/kazbegi/valley）の、一言と場面のリンク",
    "baku-old-town.ts": "バクーの旧市街とカスピ海沿いを歩いてきたの記事（/travel/azerbaijan/baku/old-town）の、一言と場面のリンク",
    "baku-food.ts": "バクーで食べてきたものの記事（/travel/azerbaijan/baku/food）の、一言と場面のリンク",
    "baku-border-bus.ts": "バクーからジョージア国境までバスで行ったの記事（/travel/azerbaijan/baku/border-bus）の、一言と場面のリンク",
    "birmingham-balti.ts": "バーミンガムでバルティカレーを食べてきたの記事（/travel/uk/birmingham/balti）の、一言と場面のリンク",
    "liverpool-dock.ts": "リバプールの港を歩いてきたの記事（/travel/uk/liverpool/dock）の、一言と場面のリンク",
    "chester-walls.ts": "チェスターの城壁を歩いてきたの記事（/travel/uk/chester/walls）の、一言と場面のリンク",
    "glasgow-walk.ts": "グラスゴーを歩いてきたの記事（/travel/uk/glasgow/walk）の、一言と場面のリンク",
    "bath-roman-baths.ts": "バースのローマン・バスに行ってきたの記事（/travel/uk/bath/roman-baths）の、一言と場面のリンク",
    "bristol-walk.ts": "ブリストルのマーケットと港を歩いてきたの記事（/travel/uk/bristol/walk）の、一言と場面のリンク",
    "london-guard.ts": "ロンドンのバッキンガム宮殿の衛兵交代式を見てきたの記事（/travel/uk/london/guard）の、一言と場面のリンク",
    "liege-waffle.ts": "リエージュでワッフルを食べ比べたの記事（/travel/belgium/liege/waffle）の、一言と場面のリンク",
    "liege-walk.ts": "リエージュの階段374段を登ってきたの記事（/travel/belgium/liege/walk）の、一言と場面のリンク",
    "liege-outdoors.ts": "リエージュの公園と川べりを歩いたの記事（/travel/belgium/liege/outdoors）の、一言と場面のリンク",
    "brussels-choco-moules.ts": "ブリュッセルでチョコとムール貝を食べた日の記事（/travel/belgium/brussels/choco-moules）の、一言と場面のリンク",
    "brussels-saturday.ts": "ブリュッセルの土曜日の記事（/travel/belgium/brussels/saturday）の、一言と場面のリンク",
    "berlin-arrival.ts": "ベルリンに着いた日とホステルの記事（/travel/germany/berlin/arrival）の、一言と場面のリンク",
    "berlin-wall.ts": "ベルリンの壁に沿って歩いたの記事（/travel/germany/berlin/wall）の、一言と場面のリンク",
    "berlin-sweets.ts": "ベルリンのケーキとチョコを食べ歩いたの記事（/travel/germany/berlin/sweets）の、一言と場面のリンク",
    "cologne-arrival.ts": "ケルンに着いた日の記事（/travel/germany/cologne/arrival）の、一言と場面のリンク",
    "cologne-cathedral.ts": "ケルン大聖堂まで歩いたの記事（/travel/germany/cologne/cathedral）の、一言と場面のリンク",
    "cologne-airport.ts": "ケルン・ボン空港から出国したの記事（/travel/germany/cologne/airport）の、一言と場面のリンク",
    # 国の面の「この国であったこと」に添える1〜2行（焼くのは `python/stream_digest.py`）
    "streamDigest.ts": "配信1本の1〜2行（/travel/<国> の「この国であったこと」）",
}

# **島が1件ずつ選んで押し出している面。ここの死にリンクは重い。**
# 分け目は「一覧に流し込んでいるか、1件を選んで送り出しているか」。
# 語り継がれている企画・国の見どころ・料理・アプリ・他己紹介は、
# **その1件の行き先がその配信しかない。** 押して見られなければ、
# その品・そのアプリ・その言葉が、行き止まりになる。
# 一覧（`SIDE`）は「並んでいるうちの1枚」で、隣に生きた配信がある
# `countryStats.ts` と `nordic.ts` は**1件を選んで押し出す側**。
# 国の代表配信も、旅のその日の配信も、行き先はその1本しかない
# 街のガイドも押し出す側。一言も額も「押せば、その場面で本人がそう言っている」が証拠で、
# 行き先はその1本しかない
FRONT = ("projects.ts", "countries.ts", "recipes.ts", "apps.ts", "voices.ts",
         "countryStats.ts", "nordic.ts", "north-macedonia-skopje.ts", "georgia-kazbegi.ts", "georgia-batumi.ts", "georgia-tbilisi.ts", "albania-tirana.ts", "armenia-yerevan.ts", "egypt-siwa.ts", "uk-london.ts", "bulgaria-sofia.ts", "bulgaria-sofia-went.ts",
         "skopje-prices.ts", "sofia-prices.ts", "skopje-matka.ts", "skopje-vodno.ts", "skopje-kale.ts", "sofia-yogurt.ts",
         "sofia-xmas.ts", "sofia-banitsa.ts", "sofia-hotspring.ts", "sofia-nevsky.ts", "sofia-mekitsa.ts", "sofia-biryani.ts", "sofia-xmas-hotwine.ts", "sofia-flixbus.ts",
         "bucharest-couscous.ts", "bucharest-nightlife.ts", "bucharest-starbucks.ts", "bucharest-curry.ts", "bucharest-sukiyaki.ts", "bucharest-military-museum.ts", "bucharest-sarmale.ts", "bucharest-papanasi.ts", "bucharest-xmas-market.ts", "timisoara-mcdonalds.ts", "belgrade-ice.ts", "belgrade-mic.ts", "belgrade-fortress.ts", "belgrade-bus-station.ts", "belgrade-xmas-market.ts", "belgrade-saint-sava.ts", "split-steak.ts", "batumi-cat-scratch.ts", "batumi-police.ts", "tbilisi-dinner.ts", "split-shrimp.ts", "split-shoes.ts", "split-palace.ts", "split-marjan.ts", "split-souvenir.ts", "split-christmas.ts", "split-bus.ts", "shkoder-onion.ts", "shkoder-banknote.ts", "shkoder-atm.ts", "shkoder-castle.ts", "athens-bus-from-albania.ts", "athens-christmas-street.ts", "athens-kebab.ts", "dubrovnik-pouch.ts", "dubrovnik-stairs.ts", "dubrovnik-border-bus.ts", "skopje-stray-cats.ts", "skopje-cookie.ts", "shkoder-fried-chicken.ts", "dubrovnik-old-town.ts", "dubrovnik-game-of-thrones.ts",
         "skopje-oldtown.ts", "skopje-kosmos.ts", "skopje-square.ts", "skopje-panpan.ts", "skopje-clement.ts", "skopje-debar-maalo.ts", "tirana-walk.ts", "tirana-sufllaqe.ts", "tirana-mosque.ts", "tirana-gjelltore.ts", "tirana-airport.ts", "tirana-hostel.ts", "yerevan-sevan.ts", "yerevan-bus.ts", "yerevan-lake.ts",
         "yerevan-cascade.ts", "yerevan-memorial.ts", "yerevan-bakery.ts", "yerevan-market.ts",
         "turkey-istanbul.ts", "istanbul-blue.ts", "istanbul-galata.ts", "istanbul-ferry.ts", "istanbul-touts.ts", "istanbul-arrival.ts",
                  "cairo-giza.ts", "cairo-arrival.ts", "cairo-food.ts", "luxor-arrival.ts", "luxor-west-bank.ts",
                  "kutaisi-cheese-bread.ts", "kutaisi-walk.ts", "borjomi-arrival.ts", "borjomi-falls-hike.ts", "borjomi-quiet-town.ts", "zugdidi-walk.ts", "zugdidi-eat-drink.ts", "mestia-first-days.ts", "kazbegi-bus.ts", "kazbegi-valley.ts", "batumi-sunset.ts", "batumi-night.ts", "tbilisi-ropeway.ts", "tbilisi-botanical.ts", "tbilisi-hill.ts", "tbilisi-japanese-food.ts",
                  "baku-old-town.ts", "baku-food.ts", "baku-border-bus.ts", "liege-waffle.ts", "liege-walk.ts", "liege-outdoors.ts", "brussels-choco-moules.ts", "brussels-saturday.ts",
                  "berlin-arrival.ts", "berlin-wall.ts", "berlin-sweets.ts",
                  "cologne-arrival.ts", "cologne-cathedral.ts", "cologne-airport.ts",
                  "birmingham-balti.ts", "liverpool-dock.ts", "chester-walls.ts", "glasgow-walk.ts", "bath-roman-baths.ts", "bristol-walk.ts", "london-guard.ts", 
         "siwa-lake.ts", "siwa-sunset.ts", "dead-sea-beach.ts", "amman-food.ts", "amman-walk.ts", "amman-citadel.ts", "amman-arrival.ts", "petra-town.ts", "petra-dinner.ts", "petra-ruins.ts",
         "larnaca-airport.ts", "larnaca-after-egypt.ts", "nicosia-first-week.ts", "nicosia-old-town.ts",
         "south-france-villages.ts", "south-france-baux-collioure.ts", "paris-arrival.ts", "paris-walk.ts", "paris-baguette.ts", "paris-seine-cruise.ts", "paris-first-week.ts",
         # 島のくらしの建物の予定地も押し出す側。「この建物は配信で見た」の証拠は、その1本しかない
         "game.ts")
# `months.ts` は一覧の側。その月の配信を**ぜんぶ**並べる面なので、1本が
# 見られなくなっても隣に生きた配信が並んでいる（`chapterStreams.ts` と同じ形）。
# ただし「いちばん集まった日」の1枚だけは1件を選んで押し出しているので、
# そこが死んだら面の上の絵が1つ消える——件数の重みは一覧として数えつつ、
# 死んだときに見るのはその1枚かどうか
SIDE = ("streamTypes.ts", "cityStreams.ts", "onThisDay.ts", "kitchenTalk.ts",
        "chapterStreams.ts", "legendDays.ts", "shorts.ts", "streamPeaks.ts",
        "months.ts", "streamDigest.ts")

# 対照の生きた側。**あやとの配信から選んだ、いまのところ公開のもの。**
# 3本並べてあるのは、1本が非公開になった日に見張りごと止まらないため。
# **3本とも落ちたら、それは「ネットに届いていない」と読んで 2 で止まる**
# （3本が同じ晩に非公開になる目はあるが、そのときは島も大事になっているので
# 止まって困らない）
LIVE_CONTROL = ("K6OnRFxE6xg", "0yjsa9Rd7sY", "G9xQx9sDi8Q")

# 対照の死んだ側。**存在しない11字。** YouTube の id の形は満たすので、
# 「形が違うから落とした」ではなく「当てに行って 404 だった」ことが見える。
# **11字目は限られた字しか取れない**（`A E I M Q U Y c g k o s w 0 4 8`）。
# ここを外すと oembed が 404 ではなく **400** を返して、対照が「拾えなかった」に化ける
# （`XxXxWwW1111` で実際にそうなった）
DEAD_CONTROL = ("ZzZzQqQ000A", "dEaDdEaD00A")

# **2段目の対照。** oembed は 200 を返すのに、押すと見られない配信。
# この見張りが在る理由そのもので、`NO_REC` で返らなければ2段目が死んでいる。
# **戻ることは無い**（録画が残らなかった配信なので、公開に戻すという話がない）ので、
# 対照として据え置ける。島の `onThisDay.ts` に実際に出ている本物
PLAY_CONTROL = ("LfUJ25h2f44",)

# 2段目で当て直す回数。**締め出し（429）は待てば解ける**ので、1本ずつ下がりながら
# 当て直す。**失敗したときしか当て直さないので、回数を増やしても待ち時間は増えない。**
# ここで諦めたぶんは `BLIND`＝測れなかったに積む。**`OK` に畳まない**
PLAY_TRIES = 8

# 2段目を何本ずつ当てるか。**多くすると、そのぶん断られる。**
# 4本ずつ間を置かずに 719本を回したら、途中から**生きた配信まで8回とも断られる**
# ところまで締められた（そのとき対照が落ちて、数字を出さずに 2 で止まった＝
# 作りは効いていた）。**ここを上げると、速くなるのではなく測れなくなる**
PLAY_WORKERS = 2

# 2段目の1本と1本のあいだ（秒）。**締め出しは「どれだけ速く当てたか」で決まる。**
# 間を置かずに当てたら **429 Too Many Requests** になり、そのあと10分ほど
# 何も返ってこなくなった。1.2秒おきに順番に当てても、たまに 429 が出る。
# 2本 × 3秒＝毎秒 0.7本。719本で 18分
PLAY_GAP = 3.0

# 429（Too Many Requests）が返ってきたときに、**全員で**休む秒数。
# 締め出しは1本ごとではなく**箱ごと**にかかる。自分だけ休んで他の担当が
# 当て続けたら、休んだ意味が無い。実測では 10分ほどで解けたので、
# 1度めは2分、来るたび倍にして 10分で頭打ちにする
COOL_FIRST = 120.0
COOL_MAX = 600.0

# いつまで全員で休むか。**測る側の共有の状態はここだけ**
_cool_until = 0.0
_cool_span = COOL_FIRST
_cool_lock = threading.Lock()


def _cool_down() -> float:
    """429 を受けた。**全員で**休む刻限を先に延ばして、休む秒数を返す。"""
    global _cool_until, _cool_span
    with _cool_lock:
        _cool_until = max(_cool_until, time.monotonic() + _cool_span)
        _cool_span = min(COOL_MAX, _cool_span * 2)
        return _cool_until - time.monotonic()


def _wait_cool() -> None:
    """休む刻限が来ていたら、そこまで待つ。当てに行く前に必ず通る。"""
    while True:
        with _cool_lock:
            left = _cool_until - time.monotonic()
        if left <= 0:
            return
        time.sleep(min(left, 5.0))


def _cool_left() -> float:
    """全員で休む刻限まで、あと何秒か。休んでいなければ 0。"""
    with _cool_lock:
        return max(0.0, _cool_until - time.monotonic())


# **測る側ぜんたいの締め切り**（`time.monotonic()` の刻限。0 なら締め切り無し）。
#
# 1本ずつの口には上限がある（oembed 20秒・2段目 30秒）。**上限が無かったのは
# 全体のほう**だった。締め出し（429 / UNPLAYABLE）を受けるたびに全員で休む秒数を
# 倍にしていくので、締め出しが解けない晩は**1本あたり 8回 × 最大10分**を
# 2本ずつ回すことになり、2026-11-21〜26 の4晩は 155分、11-28 は 45分たっても
# 返らず、うしろの焼き直し（`build_shorts` ほか）がぜんぶ待たされた（#1464）。
#
# **締め切りを過ぎたら、当てに行かずに `BLIND`（測れなかった）を返す。**
# `OK` にも `GONE` にも畳まないので、取り置きも覚えも書き換わらず、
# 呼ぶ側は「測れませんでした」（終了コード 2）で終わる。
_deadline = 0.0
# 締め切りで諦めた1本があったか。**休み明けを先読みして諦めた晩は、
# 時計の上ではまだ締め切り前**なので、刻限だけ見ても書き分けられない
_cut = False


def set_deadline(seconds: float) -> None:
    """今から `seconds` 秒で締め切る。0 以下なら締め切りを外す。"""
    global _deadline, _cut
    _deadline = time.monotonic() + seconds if seconds > 0 else 0.0
    _cut = False


def _late(wait: float = 0.0) -> bool:
    """いま（または `wait` 秒待ったあと）締め切りを過ぎているか。"""
    return bool(_deadline) and time.monotonic() + wait >= _deadline


def timed_out() -> bool:
    """締め切りで諦めた1本があったか。要約に「時間切れ」と書き分けるため。"""
    return _cut or _late()


LATE = "締め切りを過ぎたので当てていない"


def _give_up(vid: str, last: str) -> Probe:
    """締め切りで諦める。**`OK` にも `GONE` にも畳まない。**"""
    global _cut
    _cut = True
    return Probe(vid, BLIND, f"{last} / {LATE}" if last else LATE)


OEMBED = "https://www.youtube.com/oembed?url=https%3A//www.youtube.com/watch%3Fv%3D{}&format=json"


@dataclass
class Sighting:
    """1本の配信が、どの焼き込みのどこに出ているか。"""

    files: set[str] = field(default_factory=set)
    dates: set[str] = field(default_factory=set)


@dataclass
class Probe:
    """1本ぶんの見立て。`why` は人が読む1行（機械の判定には使わない）。"""

    vid: str
    kind: str
    why: str = ""


@dataclass
class Verdict:
    seen: dict[str, Sighting] = field(default_factory=dict)
    probes: dict[str, Probe] = field(default_factory=dict)
    files: list[str] = field(default_factory=list)
    blind: list[str] = field(default_factory=list)  # 止める理由。空でなければ 2


def _pad(text: str, width: int) -> str:
    """表の桁をそろえる。**`:<34` では揃わない。**

    Python の書式は「字の数」で埋めるが、端末では全角が2つぶんの幅を取る。
    日本語の見出しを並べると桁がぐしゃぐしゃになって、読む人が数字を拾えない
    """
    w = sum(2 if east_asian_width(c) in "WFA" else 1 for c in text)
    return text + " " * max(0, width - w)


def _near_date(text: str, at: int) -> str:
    """配信IDのそばにある日付。塊の中に無ければ空。

    1本ぶんの塊（`{ "videoId": ..., "date": ... }`）は 240字に収まるので、
    前後をその幅だけ見て、いちばん近いものを取る。**当てずっぽうなので、
    印字では「近くにある日付」と断る。** 無理に埋めて嘘の日を出すより、
    空のほうがまし
    """
    lo = max(0, at - DATE_WINDOW)
    hits = [(abs(m.start() - at), m.group(0)) for m in DATE_RE.finditer(text, lo, at + DATE_WINDOW)]
    return min(hits)[1] if hits else ""


def scan_dir(d: Path) -> tuple[dict[str, Sighting], list[str]]:
    """焼き込みから配信IDを集める。返すのは「ID → どこに出ているか」と、見たファイル。"""
    seen: dict[str, Sighting] = {}
    files: list[str] = []
    for p in sorted(d.rglob("*.ts")):
        text = p.read_text(encoding="utf8", errors="replace")
        rel = p.name
        found = False
        for rx in (VIDEO_RE, LOOSE_RE):
            for m in rx.finditer(text):
                vid = next(g for g in m.groups() if g)
                # 名前で分からない書きかたは、**形まで見てから**拾う
                if rx is LOOSE_RE and not looks_like_video(vid):
                    continue
                found = True
                s = seen.setdefault(vid, Sighting())
                s.files.add(rel)
                got = _near_date(text, m.start())
                if got:
                    s.dates.add(got)
        if found:
            files.append(rel)
    return seen, files


def probe_oembed(vid: str, timeout: float = 20.0, tries: int = 3) -> Probe:
    """oembed を当てる。**届かなかったら `BLIND`。`GONE` に畳まない。**

    届かないことを「消えている」と読むと、電波の弱い日に島から配信が
    ごっそり消えることになる（`docs/island-standards.md` §10）。
    """
    last = ""
    for _ in range(tries):
        if _late():
            return _give_up(vid, last)
        try:
            req = urllib.request.Request(OEMBED.format(vid), headers={"User-Agent": "island-watch"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                if r.status == 200:
                    return Probe(vid, OK, "oembed 200")
                return Probe(vid, OTHER, f"oembed {r.status}")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return Probe(vid, GONE, "oembed 404")
            if e.code == 403:
                return Probe(vid, PRIVATE, "oembed 403")
            if e.code == 401:
                return Probe(vid, LOGIN, "oembed 401")
            if e.code in (429, 500, 502, 503, 504):
                last = f"oembed {e.code}"
                continue  # 混んでいるだけ。もう一度当てる
            return Probe(vid, OTHER, f"oembed {e.code}")
        except (urllib.error.URLError, OSError, TimeoutError) as e:
            last = f"届かない: {type(e).__name__}"
            time.sleep(1.0)  # 立て続けに当て直しても、混んでいるものは混んでいる
    return Probe(vid, BLIND, last or "届かない")


# --- 2段目の読みかた ---------------------------------------------------------
#
# **2段目が言ってよいのは3つだけ。** 「押せる」「録画が無い」「分からない」。
# 1段目（oembed）が 200 と言った配信にしか当てないので、ここで
# 「消えている」「非公開」と言い出したら、それは**1段目と食い違っている**——
# つまり YouTube がこちらを機械と見て、別の答えを返しているということ。
#
# **これで1度、148本を「消えている」と報告しかけた。**
# `youtubei/v1/player` は、締め出しているあいだ生きている配信にも
# `UNPLAYABLE / Video unavailable` を返す。本当に消えた配信の
# `ERROR / Video unavailable` と**文面が同じで、status だけ違う。**
# 文面から先に読んでいたので、4日前の配信まで「消えている」に入った。
# 1段目は同じ配信に 200 を返していた（`docs/island-standards.md` §13）。
#
# 実測（2026-09-17）:
#
# | 何の配信か | status | reason |
# | --- | --- | --- |
# | 生きている | `LOGIN_REQUIRED` | `Sign in to confirm you're not a bot` |
# | 生きているが、締め出されている | **`UNPLAYABLE`** | `Video unavailable` |
# | 録画が無い | `UNPLAYABLE` | `This live stream recording is not available.` |
# | 始まらなかった | `LIVE_STREAM_OFFLINE` | `This live event will begin in a few moments.` |
# | 消えている（1段目で捕まるので、ここには来ない） | `ERROR` | `Video unavailable` |

# 「録画が無い」。**戻らない。** ここだけが、1段目には見えない本物の発見
PLAYER_NO_REC = (
    "live stream recording is not available",
    "ライブ ストリームの記録",
    "live event will begin",  # 予告だけして始まらなかった配信
)

# 「実体を機械に渡さないだけ」＝**押せる。** 配信そのものには文句が無い
PLAYER_PASS = ("not a bot", "ロボットではない")


def is_throttled(status: str, reason: str) -> bool:
    """**締め出されている返り。** 島の不具合ではないので、休んで当て直す。

    `UNPLAYABLE / Video unavailable` は、本当に消えた配信の
    `ERROR / Video unavailable` と**文面が同じ。** status で分ける。
    """
    return status == "UNPLAYABLE" and "ideo unavailable" in reason


def classify_player(status: str, reason: str) -> str:
    """2段目の答え。**`OK` か `NO_REC` か `BLIND` のどれか。**

    「消えている」「非公開」は返さない。**それは1段目の仕事**で、
    ここでそう言い出したら1段目と食い違っている＝こちらが測れていない。
    知らない返りも `BLIND`。**黙って `OK` に畳まない。**
    """
    if not status:
        return BLIND  # 答えは来たが、見かたが分からない
    if status == "OK":
        return OK
    if any(sign in reason for sign in PLAYER_NO_REC):
        return NO_REC
    if status == "LOGIN_REQUIRED" and any(sign in reason for sign in PLAYER_PASS):
        return OK
    return BLIND


# 2段目に叩く口。**watch の頁（1.3MB）ではなく、頁が中で叩いている口**（数KB）。
# 頁を 719回ぶら下げると **429** を食らって箱ごと10分止まるが、こちらは軽い。
# 鍵は要らない（付けても付けなくても同じ答えが返る。**鍵を書かない**）
PLAYER_URL = "https://www.youtube.com/youtubei/v1/player?prettyPrint=false"
PLAYER_CLIENT = {
    "clientName": "WEB",
    "clientVersion": "2.20240726.00.00",
    # 断りの文面を英語で受け取る。**日本語で受けると、YouTube の言い回しが
    # 変わるたびに読めなくなる**（英語の文面のほうが長く変わらない）
    "hl": "en",
    "gl": "US",
}
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0"


def _text(v) -> str:
    """`reason` は字のときと、`simpleText` / `runs` の入れ物のときがある。"""
    if isinstance(v, str):
        return v
    if isinstance(v, dict):
        if isinstance(v.get("simpleText"), str):
            return v["simpleText"]
        return "".join(x.get("text", "") for x in v.get("runs", []) if isinstance(x, dict))
    return ""


def _fetch_status(vid: str, timeout: float) -> tuple[str, str]:
    """`playabilityStatus` の status と、断りの文面。読めなければ空。

    **空を `OK` に読み替えない。** 呼ぶ側が `BLIND`（測れなかった）に積む。
    """
    body = json.dumps({"videoId": vid, "context": {"client": PLAYER_CLIENT}}).encode("utf8")
    req = urllib.request.Request(
        PLAYER_URL, data=body,
        headers={"Content-Type": "application/json", "User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        got = json.loads(r.read().decode("utf8", "replace"))
    ps = got.get("playabilityStatus")
    if not isinstance(ps, dict):
        return "", ""
    reason = _text(ps.get("reason"))
    if not reason:
        # 理由が本文ではなく、下の画面のほうに入っていることがある
        screen = ps.get("errorScreen") or {}
        for box in screen.values():
            if isinstance(box, dict):
                reason = _text(box.get("reason")) or _text(box.get("subreason"))
                if reason:
                    break
    return str(ps.get("status") or ""), reason


def probe_play(vid: str, timeout: float = 30.0, tries: int = PLAY_TRIES) -> Probe:
    """**押したら見られるか。** oembed が 200 と言ったものだけに当てる。

    **ログインしていない側から見る。** cookie も鍵も渡さない。あやとの手元で
    だけ見えるメンバー限定を「見られる」と数えたら、測っている意味が無い。

    はじめは `yt-dlp` で見ていた。同じ答えは出るが、**この箱では4割が
    「ロボットではないことを確かめさせて」で返り**、719本を当てると途中から
    生きた配信まで8回とも断られ、しまいに **429** で10分止まった。
    watch ページなら1本1回で、しかも**断りの文面そのもの**が読める。
    """
    last = ""
    for i in range(tries):
        # **休み明けが締め切りより後なら、休まずに諦める。** 休んでから気づくと、
        # 最大10分ぶん締め切りを踏み越える
        if _late(_cool_left() + PLAY_GAP * 2):
            return _give_up(vid, last)
        _wait_cool()  # 箱ごと締め出されているあいだは、誰も当てに行かない
        time.sleep(PLAY_GAP * random.random() * 2)  # 同時に出発したぶんをばらす
        try:
            status, reason = _fetch_status(vid, timeout)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                # **箱ごと締め出された。** 自分だけ下がっても、他の担当が
                # 当て続けたら解けない。全員で休む
                last = "429（箱ごと締め出された）"
                _cool_down()
                continue
            if e.code in (500, 502, 503, 504):
                last = f"player {e.code}"
                time.sleep(min(60.0, PLAY_GAP * 2 ** (i + 2)) * (0.5 + random.random()))
                continue
            return Probe(vid, GONE if e.code == 404 else OTHER, f"player {e.code}")
        except (urllib.error.URLError, OSError, TimeoutError) as e:
            last = f"届かない: {type(e).__name__}"
            time.sleep(min(30.0, PLAY_GAP * 2 ** i))
            continue
        if is_throttled(status, reason):
            # **島の不具合ではない。** 生きている配信にもこれが返る。
            # 429 と同じで箱ごとかかるので、全員で休んでから当て直す
            last = "締め出されている（UNPLAYABLE / Video unavailable）"
            _cool_down()
            continue
        kind = classify_player(status, reason)
        if kind != BLIND:
            return Probe(vid, kind, f"{status} / {reason[:80]}")
        last = f"読めない返り（{status} / {reason[:60]}）"
    return Probe(vid, BLIND, last or "playabilityStatus が読めなかった")


def _tick(label: str, done: int, total: int, quiet: bool) -> None:
    """どこまで進んだかを**標準エラー**へ。2段目は10分かかるので、黙っていると
    「止まったのか、まだ数えているのか」が分からない。**数字は出さない**——
    途中の数を読まれると、測り終える前に結論を書く相手が出る"""
    if quiet or done % 50 or not done:
        return
    print(f"  ...{label} {done}/{total}", file=sys.stderr, flush=True)


def probe_all(vids: list[str], deep: bool, workers: int = 8,
              quiet: bool = True, deep_pick=None) -> dict[str, Probe]:
    """1本ずつ当てる。oembed が 200 のものだけ、2段目へ送る。

    `deep_pick` は「1段目が 200 と言った一覧から、**今夜2段目に当てるぶん**を
    選ぶ」呼び出し先。毎晩回すときは島の名指しぜんぶ（2026-09-19 で 813本）に
    2段目を当てると何十分もかかって YouTube に締め出されるので、増えたぶんだけに絞る
    （選びかたは `python/build_dead_streams.py` が持つ。**ここは選ばない**）。

    渡さなければ今までどおり 200 のものぜんぶに当てる。

    **選んだ結果が、渡した一覧の中に収まっていることを確かめる。**
    選ぶ側が別の id を混ぜたら、1段目を通していないものに2段目を当てることに
    なる（#139 の決めごと7「渡したものと測ったものの数を、道具に言わせる」）。
    """
    got: dict[str, Probe] = {}
    with ThreadPoolExecutor(max_workers=workers) as ex:
        for p in ex.map(probe_oembed, vids):
            got[p.vid] = p
            _tick("oembed", len(got), len(vids), quiet)
    if not deep:
        return got
    live = [v for v, p in got.items() if p.kind == OK]
    if deep_pick is not None:
        picked = list(deep_pick(list(live)))
        odd = sorted(set(picked) - set(live))
        if odd:
            raise ValueError(
                f"2段目に、1段目を通っていない配信が混ざっています: {' '.join(odd[:5])}")
        live = [v for v in live if v in set(picked)]
    if live:
        done = 0
        with ThreadPoolExecutor(max_workers=PLAY_WORKERS) as ex:
            for p in ex.map(probe_play, live):
                got[p.vid] = p
                done += 1
                _tick("押せるか", done, len(live), quiet)
    return got


def run_control(deep: bool) -> tuple[bool, list[str]]:
    """**本物を測る前に、両側から当てる。**

    生きた側が1本も通らないなら、それは「島が壊れた」ではなく
    「こちらが測れていない」。数字を出さずに止める。
    """
    lines: list[str] = []
    dead = probe_all(list(DEAD_CONTROL), deep=False)
    caught = [v for v in DEAD_CONTROL if dead[v].kind == GONE]
    lines.append(f"  死んだ側 {len(DEAD_CONTROL)}本中 {len(caught)}本を拾えた")
    live = probe_all(list(LIVE_CONTROL), deep=deep)
    passed = [v for v in LIVE_CONTROL if live[v].kind == OK]
    lines.append(f"  生きた側 {len(LIVE_CONTROL)}本中 {len(passed)}本が「見られる」で通った")
    for v in LIVE_CONTROL:
        if live[v].kind != OK:
            lines.append(f"    {v}: {LABEL.get(live[v].kind, live[v].kind)}（{live[v].why}）")
    ok = len(caught) == len(DEAD_CONTROL) and len(passed) > 0

    # **2段目は、1段目では見えないものを見るためにある。**
    # ここが黙ると「698本ぜんぶ見られます」という、いちばん言ってはいけない嘘になる。
    # 1段目（oembed）が 200 を返す配信で試すので、**2段目が効いていなければ落ちる**
    if deep:
        rec = probe_all(list(PLAY_CONTROL), deep=True)
        got = [v for v in PLAY_CONTROL if rec[v].kind == NO_REC]
        lines.append(f"  押すと見られない側 {len(PLAY_CONTROL)}本中 {len(got)}本を拾えた"
                     "（oembed は 200 を返す配信）")
        for v in PLAY_CONTROL:
            if rec[v].kind != NO_REC:
                lines.append(f"    {v}: {LABEL.get(rec[v].kind, rec[v].kind)}（{rec[v].why}）")
        ok = ok and len(got) == len(PLAY_CONTROL)
    else:
        lines.append("  押すと見られない側: --no-deep なので当てていない")
    return ok, lines


def judge(seen: dict[str, Sighting], probes: dict[str, Probe], files: list[str]) -> Verdict:
    """**口もファイルも持たない。** 仕込んだ値だけで両側から確かめられるように。"""
    v = Verdict(seen=seen, probes=probes, files=files)
    if not seen:
        v.blind.append("配信IDが1本も見つかりません")
        return v
    missing = [x for x in seen if x not in probes]
    if missing:
        v.blind.append(f"当てていない配信が {len(missing)}本あります")
    blind = [x for x, p in probes.items() if p.kind == BLIND]
    if blind:
        v.blind.append(f"測れなかった配信が {len(blind)}本あります（{', '.join(sorted(blind)[:5])}）")
    return v


def _counts(v: Verdict) -> dict[str, int]:
    n: dict[str, int] = {k: 0 for k in LABEL}
    for vid in v.seen:
        p = v.probes.get(vid)
        n[p.kind if p else BLIND] += 1
    return n


def decide(v: Verdict) -> int:
    """終了コード。**口もファイルも持たない**ので、仕込んだ値で確かめられる。

    **見つかったものがあるなら 1。** 測れなかったぶんが混ざっていても、
    見つかった21本は本物で、直す相手がいる。そこを 2 に畳むと
    「数えられなかった」と読まれて、**本物の21本が誰にも届かない。**

    **2 を出すのは「見つからなかった」と言えないとき**——0件のまま
    測れなかったぶんが残っているときだけ（`docs/island-standards.md` §15）。
    """
    if any(p.kind not in (OK, BLIND) for p in v.probes.values()):
        return 1
    return 2 if v.blind else 0


def report(v: Verdict) -> None:
    total = len(v.seen)
    n = _counts(v)
    bad = {vid for vid in v.seen if v.probes.get(vid) and v.probes[vid].kind not in (OK, BLIND)}
    print(f"島が名指ししている配信 {total}本を見ました"
          f"（焼き込み {len(v.files)}本から集めた: {', '.join(v.files)}）")
    print()
    for kind in (OK, PRIVATE, LOGIN, GONE, NO_REC, OTHER, BLIND):
        print(f"  {_pad(LABEL[kind], 44)} {n[kind]:>4}本 / {total}本")
    print()
    print(f"  押しても見られない: {total}本中 {len(bad)}本")
    curable = sum(n[k] for k in CURABLE)
    forever = sum(n[k] for k in FOREVER)
    print(f"    うち あやとが戻せる見込み {curable}本 / 誰にも戻せない {forever}本")
    print()

    if bad:
        print("見られない配信（配信ID / 種類 / 近くにある日付 / 出ている焼き込み）")
        for vid in sorted(bad, key=lambda x: (v.probes[x].kind, x)):
            s = v.seen[vid]
            day = ",".join(sorted(s.dates)) or "-"
            print(f"  {vid}  {_pad(LABEL[v.probes[vid].kind], 44)}"
                  f" {day:<12} {','.join(sorted(s.files))}")
        print()

    print(f"面ごとの内訳（1本が何面にも出るので、足しても {total} にはならない）")
    for rel in v.files:
        here = [x for x, s in v.seen.items() if rel in s.files]
        hurt = [x for x in here if x in bad]
        # **戻るぶんと戻らないぶんを、面ごとにも分ける。**
        # 「この面は5本」だけでは、あやとに頼めば片付くのか、
        # 島が引き受けるしかないのかが決められない
        back = len([x for x in hurt if v.probes[x].kind in CURABLE])
        never = len([x for x in hurt if v.probes[x].kind in FOREVER])
        mark = "★" if rel in FRONT and hurt else " "
        print(f" {mark}{_pad(rel, 18)} {len(here):>4}本中 {len(hurt):>3}本が見られない"
              f"（戻せる {back} / 戻らない {never}）  {PAGES.get(rel, '(面の説明がまだ無い)')}")
    if any(rel in FRONT for rel in v.files):
        print("  ★ = 島がすすんで見せている面。ここの1本は、一覧の1本より重い")


def main() -> int:
    argv = sys.argv[1:]
    d = CONTENT
    deep = "--no-deep" not in argv
    control = "--no-control" not in argv
    if "--dir" in argv:
        at = argv.index("--dir") + 1
        if at >= len(argv):
            print("--dir のあとに置き場を渡してください", file=sys.stderr)
            return 2
        d = Path(argv[at])

    if "--ids" in argv:
        # 対照を手で回すための入口。**本物の面と同じ判定器を通す**
        # （別の判定器で対照を回したら、対照になっていない）。
        # **`-` で始まるものを旗と見なして捨てない。** 配信IDは `-` で始まりうる
        # （`-BsqaHWdUpI` が実際にそれ）。黙って捨てると、**渡した本数より
        # 少ない本数を測って、それを分母として出す**
        rest = argv[argv.index("--ids") + 1:]
        vids = [x for x in rest if ID_RE.fullmatch(x)]
        odd = [x for x in rest if not ID_RE.fullmatch(x)]
        if odd:
            print(f"配信IDの形（11字）でないものが混ざっています: {' '.join(odd)}",
                  file=sys.stderr)
            return 2
        if not vids:
            print("--ids のあとに配信IDを並べてください", file=sys.stderr)
            return 2
        seen = {x: Sighting(files={"--ids"}) for x in vids}
        files = ["--ids"]
    else:
        if not d.is_dir():
            print(f"置き場がありません: {d}", file=sys.stderr)
            return 2
        seen, files = scan_dir(d)
        if not seen:
            print(f"数えるものがありません（{d} の *.ts に配信IDが1本もない）", file=sys.stderr)
            return 2

    if control:
        ok, lines = run_control(deep)
        print("対照（本物を測る前に、両側から当てる）")
        for line in lines:
            print(line)
        print()
        if not ok:
            print("::error::対照が外れました。本物の数字は出しません"
                  "（届いていないのか、見つからなかったのかが分けられない）", file=sys.stderr)
            return 2
    else:
        print("※ --no-control。対照を回していないので、この数字は根拠になりません")
        print()

    probes = probe_all(sorted(seen), deep=deep, quiet=False)
    v = judge(seen, probes, files)
    report(v)
    if not deep:
        print()
        print("※ --no-deep。oembed が 200 と言っただけで、**押して見られるかは見ていない**")
    if v.blind:
        print()
        for line in v.blind:
            print(f"::error::{line}", file=sys.stderr)
    return decide(v)


if __name__ == "__main__":
    sys.exit(main())
