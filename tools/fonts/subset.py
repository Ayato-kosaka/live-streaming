#!/usr/bin/env python3
"""
島で実際に出てくる字だけの丸ゴシックを焼く。

## なぜ

Zen Maru Gothic は Google Fonts が unicode-range で 120 本前後に切り分けて配っている。
切れ目は「島で何を書くか」ではなく Google の都合で決まっているので、
1本 75 字のうち島で使うのは 5 字、ということが普通に起きる。

実測（スマホ 390px・brotli 後）では **8面中6面でいちばん重いのが書体**だった。
トップは 890KB / 72本。ところがトップが画面に出している字は **317 字**しかない。
woff2 はもう縮んでいるので brotli でも減らない。太さを削る方向でも直らない
（400/700/900 は3つとも実ファイルとして効いている。app/layout.tsx に経緯）。

そこで、**島のページごとに要る字を数えて、島の都合で切り分け直す。**

## 切り分けかた

1. 書き出した面をブラウザで1枚ずつ開いて、**どの字をどの太さで描いているか**を数える
   （`tools/sprites/fontweigh.mjs` → `tools/fonts/weights.json`）
2. 画面に出ないまま残る字（押してから出る部品の文章）は、HTML と元のソースからも拾って
   足すが、**どの面の持ち物にもしない。** 太さごとに1つ「冷たい束」を焼いて、
   出たときにだけ取りに行かせる（main() の「冷たい束」）
3. **太さごとに**「どの区画で使われるか」が同じ字どうしをまとめ、**まとめると損する
   組を最後まで残す**ように貪欲に併合して、太さ1つにつき BUCKETS 束にする
4. 束ごとに woff2 を焼き、unicode-range 付きの @font-face を書く

これで、たとえばトップは「かな・英数の束」と「島じゅうで使う漢字の束」だけを取り、
北欧の 800 字は取りにいかない。

## 太さごとに切る（#692）

2026-10-13 まで、3つの太さは**同じ切り分けを共有していた。** ところが1枚の面が
どの太さで何字描いているかは、まるで違う。`/nordic/finland` の実測:

    400 で描いている字  37
    700 で描いている字  1,057
    900 で描いている字  409

同じ切り分けを共有すると、**37字しか描かない 400 が、700 の切り分け（島じゅうの
漢字）をそのまま背負う。** 実測でこの面は書体だけで 955.7KB / 24本、うち 400 が
214KB。37字のために 214KB 払っていた（#692）。

太さごとに数えて、太さごとに束を組めば、400 は「かな・英数＋その37字」で済む。
**見た目は1画素も変わらない**（同じ字を同じ太さで出している。束の切れ目が違うだけ）。

数えるのはブラウザ。`font-weight: 600` が実ファイルの 700 に落ちる、といった
**CSS の規則どおりの丸め**を手で書き写すと、外した日に字が端末の書体へ落ちる。
丸めの対照は `tools/sprites/fontbudget_selftest.mjs`。そこは**太さごとに切るのを
やめると落ちる**ようになっていて、戻したときに赤くなる。

## 落ちる字はどうするか

掲示板と付箋は視聴者さんがその場で書くので、ここでは集められない。
そのぶんは **端末が持っている丸ゴシック**に落ちる。
`app/css/tokens.css` の font-family を

    "Maru Island", ui-rounded, -apple-system, "Hiragino Maru Gothic ProN", ...

の順にしてあるので、焼いた字は1本目で出て、無い字だけ端末のものになる。
iPhone と Mac は2本目・4本目がどちらも丸ゴシックなので、丸いまま落ちる。

以前はここに **next/font が置いていく Google の切り分け**を挟んでいた。
同じ書体なので落ちても見た目が変わらない、という置き方だったが、
**挟むだけで @font-face が 367 本増えて、最初の Layout が
203ms → 1,543ms になっていた**（390×844・交互に4往復の中央値）。
Chrome は字を並べるたびに「その字はどの1本か」を 367 本ぜんぶに当てにいく。
1秒を払う受け皿は高すぎるので外した。経緯は `site/app/layout.tsx`。

**つまり、ここでの数え方が外れても字は化けない。**外れたぶんが端末の書体で出る。
振り分け（手順2）が雑でよいのも同じ理由で、間違えても壊れない。
ただし**漏れた字は丸ゴシックでなくなる端末がある**（Android）ので、
文章を増やしたら回し直す価値は前より上がっている。

## 使い方

    pip install fonttools brotli
    tools/build.sh 3250                                     # 面を書き出す
    python3 -m http.server 4250 --directory site/.next-3250 &
    DIST=site/.next-3250 SPORT=4250 node tools/sprites/fontweigh.mjs   # 太さごとに数える
    python3 tools/fonts/subset.py --export site/.next-3250

焼いたものは `site/public/fonts/` と `site/app/css/fonts.css`（どちらも自動生成）。
回し忘れても壊れない（足した字が端末の書体で出るだけ）。**太らせたまま気づかない**ほうは
`tools/sprites/fontbudget_selftest.mjs` が見張っている。

## 焼いたものは PR に入れない（2026-11-20 から）

**PR が持つのは入力だけ**——表（`weights.json`。面を測った字）と、この道具（`SOLO` など）。
焼いたもの（`site/public/fonts/*.woff2`・`site/app/css/fonts.css`・`buckets.txt`・`absent.json`）は
**master に入ったあと `.github/workflows/fontbake.yml` が1回だけ焼いて積む。**

それまでは PR ごとに焼いてコミットしていたので、並行する PR の片方がマージされるたびに、
もう片方の woff2 と fonts.css が必ずぶつかった（バイナリと、束を組み直すと全部の行が変わる CSS）。
#1324 は4回、記事15本の担当は9回焼き直した。

- **見張りは弱めない。** PR の CI（`selftest.yml`）は、入力が焼いたものより新しければ（`--stale`）
  その場で焼いてから書体の見張り（fontstale・fontbudget・fontstrut・fontfall）を回す。
  見張りが見るのは、master に入ったあと焼かれるものと同じ束（冷たい束だけは書き出しを読まない
  ぶん小さい。どの面も先に取りに行かない束なので、見張りの数は変わらない）
- **本番に古い束を配らない。** `python/ship.py` は、焼く道具の入力に触れた PR をマージしたら
  `fontbake.yml` が積み終わるのを待ってから配る
- 焼いたものが入力に追いついているかは、`fonts.css` の頭の「焼いた元」（表とこの道具の指紋）で見る
"""

from __future__ import annotations

import argparse
import collections
import concurrent.futures
import hashlib
import itertools
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "site"
OUT_FONTS = SITE / "public" / "fonts"
OUT_CSS = SITE / "app" / "css" / "fonts.css"
# 面ひとりぶん（`SOLO`）の @font-face と当たり判定は、全面の `fonts.css` には入れない。
# その面が自分で読む1枚（`/fonts/solo/<面>.css`）に書く（下の `SOLO` の見出し）
OUT_SOLO_CSS = OUT_FONTS / "solo"
# どの面が1枚を持つかの一覧。`app/_solo/SoloFont.tsx` が読む（自動生成。手で直さない）
OUT_SOLO_TS = SITE / "app" / "_solo" / "solo-pages.ts"
REPORT = Path(__file__).resolve().parent / "buckets.txt"
# 面ごと・太さごとに「画面に出る字」。`tools/sprites/fontweigh.mjs` が書く
SEEN = Path(__file__).resolve().parent / "weights.json"
# 面が島の書体で描くのに、Zen Maru Gothic が字形を持っていない字（太さごと）。`fontbudget_selftest.mjs` が読む
ABSENT = Path(__file__).resolve().parent / "absent.json"
CACHE = Path("/tmp/zenmaru-src")

# 太さは3つ。1本ずつ抜いて撮り比べた結果がこれ（app/layout.tsx に経緯）。
WEIGHTS = {"400": "Regular", "700": "Bold", "900": "Black"}
SRC_URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/zenmarugothic/ZenMaruGothic-{}.ttf"
FAMILY = "Maru Island"

# **太さ1つあたりの**束の数。増やすと1面あたりは軽くなるが、焼くファイルと
# @font-face が増える。3太さ共通で切っていた頃に 4〜20 で試して 10 で止めた。
#
# 太さごとに切るようになってから、**焼いて実寸で**測り直した（141面。同じ
# `weights.json` に対して、焼いたファイルの実際の大きさで数えた。道具は
# `tools/sprites/fontbudget_selftest.mjs` と同じ式）:
#
#   束/太さ  ファイル  中央      いちばん重い面  141面の合計  /nordic/finland
#      6       18本   440.7KB      788.5KB       60.88MB      666.6KB
#      8       24本   391.2KB      805.2KB       56.85MB      664.6KB
#     10       30本   361.3KB      817.2KB       53.07MB      670.4KB
#   > 12       36本   345.8KB      832.3KB       49.39MB      680.5KB  ← これ
#     14       42本   324.1KB      842.4KB       47.51MB      689.2KB
#     16       48本   305.7KB      850.7KB       45.83MB      695.6KB
#     18       54本   293.3KB      858.3KB       44.48MB      698.1KB
#
# **増やすほど中央と合計は下がり、いちばん重い面は上がる**（束ごとの表のぶんを
# 全部取りに行く面があるので）。12 にした理由は3つ:
#
#   1. 12 までは合計の下がりが大きい（60.9 → 49.4MB）。そこから先は緩い
#      （18 まで行っても 44.5MB。ファイルは 36 → 54本に増える）
#   2. **`@font-face` を増やしたときに最初の Layout が伸びるぶんを測っていない。**
#      手元にある実測は「367本で 203ms → 1,543ms」の1点だけ（`site/app/layout.tsx`）。
#      測っていないものを賭けないので、いままで（30本）に近いところで止める
#   3. #692 の面（`/nordic/finland`）は束の数でほとんど動かない（664〜698KB）。
#      **あの面のために増やす意味が無い**
#
# 2 を測ったら、16 まで上げて合計をもう 3.5MB 落とせる。
#
# `COLD_CHUNK` で冷たい束を割ると、焼けるファイルはこれより増える
# （**どの面も先には取りに行かない**ぶん）。いまは割っていない。
BUCKETS = 12

# 冷たい束（どの面も先に取りに行かない束）を、何字ずつに割るか。**0 なら割らない。**
#
# 「1本にまとめると、1字当たっただけで全部払う」（400 の冷たい束は 1,045字 /
# 201KB）ので、200字ずつに割って測った。**割る / 割らないを、同じ書き出しに
# 対して焼き比べた実測**（2026-10-13。141面のうち動いた面）:
#
#   面                   割らない    割る(200字)
#   /nordic/photos        341.6KB   →  220.6KB   当たりが1〜2字の面は**安くなる**
#   /streams/monthly      390.1KB   →  221.0KB
#   /island/caucasus      802.5KB   →  774.7KB
#   /island/europe        475.7KB   →  **720.1KB**  **全部の塊を引く面は高くなる**
#   /island/iran-walk     684.7KB   →  698.9KB
#
# **冷たい束を広く引く面では、割ると表のぶんだけ損をする。** 島の章の面
# （`/island/*`）がそれで、**DOM から数えられない 400 の字**を持っている
# （#692 のコメント参照。別の仕事として切り出し）。原因が分かるまでは、
# 当たる面が「1〜2字」なのか「ほぼ全部」なのかを決められないので、
# **割らないほうに倒してある。** 原因が分かって、当たりが数字だと分かったら 200 にする。
COLD_CHUNK = 0

# ── 行の高さのためだけに引かれる1本（strut） ─────────────────────────
#
# ブラウザは、**字を1つも描かない段でも**行の高さを決めるためにその段の書体を
# 要る。Chrome はその代表として **U+0020（空白）**を引く。つまり
#
#   「太さ 400 の段があって、そこに 400 で描く字が1つも無い」面でも、
#   U+0020 を持つ 400 の束が必ず1本引かれる。**止められない。**
#
# `/island/iran-walk` の実測（2026-10-15。絵を出した状態・141面の書き出し）が
# それで、`weights.json` 上は「400 で描く字 0」なのに `maru-400-0` を
# **26.6KB** 引いていた。引き金の字は**1字ずつ別の URL に割って**確かめて
# **U+0020 だけ**（#848）。
#
# 止められないので、**安くする。** この字だけの束を太さごとに1本焼いて、
# ほかの束からは抜く。引かれる1本が 26.6KB から 0.8KB に落ちる。
# 見た目は変わらない（同じ書体の同じ字を、別のファイルから出すだけ）。
#
# **U+2026（…）も入れる。** `text-overflow: ellipsis` の「…」も DOM に無く、
# ブラウザが**その段の代表の書体**で足す。代表がこの束になるので、ここに
# 「…」が無いと**切り詰めの三点だけ端末の書体**になる。
#
# ここを空にすると元に戻る。戻したことは
# `tools/sprites/fontstrut_selftest.mjs` が赤くする。
STRUT = {" ", "…"}

# **空白だけで焼くと、ブラウザがその woff2 を蹴る。**
#
# `.notdef` と `space` しか無い font は、どちらも輪郭を持たない＝ `glyf` が空で、
# Chrome の検査（OTS）が通さない。実測（2026-10-15）:
#
#   空白1字で焼いた maru-400-12（612B） … `document.fonts` が **status=error**。
#     `document.fonts.check("16px …", " ")` も false。空白は端末の書体に落ちて、
#     送り幅が **4.4844px → 4.4531px**（16px のとき）に変わる。わずかだが、
#     **行の折れ方が変わる**（`/kitchen/karaage` の背が 2px 縮んだ）
#   空白＋「0」で焼いたもの（692B） … status=loaded、送り幅は 4.4844px で**元と同じ**
#
# なので**焼くときだけ**詰め物を1字入れる。`unicode-range` は `STRUT` から作るので、
# ブラウザがこの束から取るのは空白と「…」だけ——詰め物は誰にも使われない（80B の重し）。
# 詰め物を抜くと、**見た目が変わったまま赤くならない。**
STRUT_FILL = {"0"}

# ── 面ひとりぶんの書体（`SOLO`） ─────────────────────────────────────
#
# 束は「どの面で使われるか」が同じ字どうしをまとめて、**面どうしで分け合う**。
# 字の少ない面はそれで安くなるが、**字の多い面は、分け合っている束を全部引く。**
# 街のガイドの面がそれで、2026-11-19 に測り直した表で数えると:
#
#   面                                  引く束     表の見積もり   面の字（400/700/900）
#   /travel/bulgaria/sofia            36 / 39本   1,206.6KB     1,088 / 449 / 408
#   /travel/north-macedonia/skopje    38 / 39本   1,252.2KB       939 / 572 / 353
#
# 束が39本で合計 1.4MB なので、**ほぼ全部**を取りに行っていた。字そのものは
# 2,000字に届かないのに、束の残りの字（ほかの面が使う字）のぶんまで払っている。
# **切り分けを変えても直らない。** 分け合う限り、字の多い面は相手の字まで背負う。
#
# そこで、ここに並べた面は**その面が描く字だけで、太さごとに1本ずつ焼く。**
# 名前は `"Maru Island <面>"` で、その面を開いているあいだだけ `body` の書体の
# 頭に足す（下の `solo_rule()`）。焼いた字はその1本から、**無い字は次の
# `"Maru Island"`（ふつうの束）から**出る。どちらも同じ Zen Maru Gothic の同じ太さ
# なので、**見た目は1画素も変わらない。** 1本に入れ忘れた字があっても、
# 束のほうに落ちるだけで豆腐（□）にはならない。
#
# 実測（2026-11-19。同じ日の書き出し・390幅）:
#
#                                     表の見積もり            ブラウザで下まで送った実測
#   /travel/bulgaria/sofia            1,206.6 → 332.2KB      901.4KB（32本）→ 332.2KB（6本）
#   /travel/north-macedonia/skopje    1,252.2 → 312.5KB    1,206.6KB（36本）→ 312.5KB（6本）
#
# 見積もりのほうが重いのは、閉じた窓（`<dialog>`）の字も数えるから（読む人は開く）。
# 同じ面を前と後で撮り比べて、島の字は1画素も違わなかった（違ったのは埋め込みの地図だけ）。
#
# **@font-face と当たり判定は、全面の `fonts.css` に置かない（2026-12-11）。**
# 面ごとに太さ3本ぶんの @font-face が全面の CSS に入っていたので、**面を1つ足すたびに、
# 関係のない面（トップ・ふつうの面）まで CSS を払った。** 106面で 318本、足した12面で
# トップの最初の1画面が +4.9KB 伸びて上限（810KB）を越えた。1面ぶんは小さくても、
# 街と国の面はこれからも増える（#1363）ので、足すたびに越える。
#
# そこで**面ごとに1枚の CSS** を焼く（`site/public/fonts/solo/<面>.css`。3太さの @font-face と
# 当たり判定）。その面の書き出しだけが `<link rel="stylesheet">` で読む——
# `app/_solo/SoloFont.tsx` が `usePathname()` で面を知って足す。どの面が持つかの一覧
# （`app/_solo/solo-pages.ts`）もここが書く。**手で直すファイルは増やさない**。
# 部品は、面を持つ段の layout（いまは `travel/` と `legends/`）に置いてある。
# 並べた面の段に layout が無い・部品が無いと、ここで落とす。
#
# **ここに並べた面は束の切り分け（`plan()`）に入れない。** 入れると、その面の
# 字の並びが束の形を決めるのに、その面はもう束を引かない——ほかの面が
# 形の合わない束を払うだけになる。並べた面だけが描く字は冷たい束に回るので、
# 焼き忘れの受け皿は残る。
#
# **3つの太さを必ず焼く。** その面が 900 を1字も描かなくても、900 の1本を置く。
# 置かないと、ブラウザは `"Maru Island <面>"` の中でいちばん近い太さ（700）を
# 選んで、**900 の字を 700 で描く**（CSS の太さ合わせは、`unicode-range` を
# 見る前に家族の中で太さを決める）。1字も描かない太さの1本は、取りに行かれない
# ので置き場が増えるだけ。
#
# 足すのは**字の多い面だけ。** 分け合わないぶん、隣の面へ移ったときに
# キャッシュが効かない（ソフィア → スコピエでは、かなの字まで取り直す）。
# ふつうの面は束のほうが安い。足す目安は `fontbudget_selftest.mjs` の上限を
# 超えたとき——**上限を上げる前に、ここに足せないかを見る。**
#
# 面を足したら、その面の書き出しに `<link rel="canonical">` があることを確かめる
# （`solo_rule()` の当たり判定がそれを見る。`fontbudget_selftest.mjs` が書き出しで当てる）。
#
# 街のガイドから分けた「行った」の記事も、束で上限を超えたらここに並べる。ソフィアのヨーグルトの記事
# （2026-11-19）は、束で数えると 1,150.8KB（上限 980KB）だった——記事にしか出ない字（乳・専・陶・塩…）が
# どの面も先に取りに行かない冷たい束（400 で 218KB・900 で 135KB）に入っていて、それを丸ごと引いていた。
SOLO = [
    "travel/bulgaria/sofia",
    "travel/bulgaria/sofia/yogurt",
    "travel/bulgaria/sofia/xmas",
    "travel/bulgaria/sofia/banitsa",
    "travel/bulgaria/sofia/hotspring",
    "travel/bulgaria/sofia/nevsky",
    "travel/bulgaria/sofia/mekitsa",
    "travel/bulgaria/sofia/biryani",
    "travel/bulgaria/sofia/xmas-hotwine",
    "travel/bulgaria/sofia/flixbus",
    "travel/north-macedonia/skopje",
    "travel/north-macedonia/skopje/oldtown",
    "travel/north-macedonia/skopje/kosmos",
    "travel/north-macedonia/skopje/square",
    "travel/north-macedonia/skopje/panpan",
    "travel/north-macedonia/skopje/clement",
    "travel/north-macedonia/skopje/debar-maalo",
    "travel/north-macedonia/skopje/stray-cats",
    "travel/north-macedonia/skopje/cookie",
    "travel/romania/bucharest",
    "travel/romania/bucharest/couscous",
    "travel/romania/bucharest/nightlife",
    "travel/romania/bucharest/sukiyaki",
    "travel/romania/bucharest/sarmale",
    "travel/romania/bucharest/starbucks",
    "travel/romania/bucharest/curry",
    "travel/romania/bucharest/military-museum",
    "travel/romania/bucharest/papanasi",
    "travel/romania/timisoara/mcdonalds",
    "travel/serbia/belgrade",
    "travel/serbia/belgrade/ice",
    "travel/serbia/belgrade/mic",
    "travel/serbia/belgrade/fortress",
    "travel/serbia/belgrade/bus-station",
    "travel/serbia/belgrade/xmas-market",
    "travel/romania/bucharest/xmas-market",
    "travel/serbia/belgrade/saint-sava",
    "travel/croatia/dubrovnik",
    "travel/croatia/split",
    "travel/croatia/split/steak",
    "travel/georgia/batumi/cat-scratch",
    "travel/georgia/batumi/police",
    "travel/georgia/tbilisi/dinner",
    "travel/croatia/split/shrimp",
    "travel/croatia/split/shoes",
    "travel/croatia/split/palace",
    "travel/croatia/split/marjan",
    "travel/croatia/split/souvenir",
    "travel/croatia/split/christmas",
    "travel/croatia/split/bus",
    "travel/albania/shkoder/onion",
    "travel/albania/shkoder/banknote",
    "travel/albania/shkoder/atm",
    "travel/albania/shkoder/castle",
    "travel/greece/athens/bus-from-albania",
    "travel/greece/athens/christmas-street",
    "travel/greece/athens/kebab",
    "travel/albania/shkoder/fried-chicken",
    "travel/croatia/dubrovnik/pouch",
    "travel/croatia/dubrovnik/stairs",
    "travel/croatia/dubrovnik/old-town",
    "travel/croatia/dubrovnik/game-of-thrones",
    "travel/croatia/dubrovnik/border-bus",
    "travel/albania/shkoder",
    "travel/greece/athens",
    "travel/albania/tirana",
    "travel/albania/tirana/hostel",
    "travel/albania/tirana/airport",
    "travel/albania/tirana/gjelltore",
    "travel/albania/tirana/mosque",
    "travel/albania/tirana/sufllaqe",
    "travel/albania/tirana/walk",
    "travel/turkey/istanbul",
    "travel/uk/london",
    "travel/turkey/istanbul/blue",
    "travel/turkey/istanbul/galata",
    "travel/turkey/istanbul/ferry",
    "travel/turkey/istanbul/touts",
    "travel/turkey/istanbul/arrival",
    "travel/armenia/yerevan",
    "travel/georgia/kazbegi",
    "travel/georgia/tbilisi",
    "travel/georgia/batumi",
    "travel/georgia/kutaisi",
    "travel/georgia/borjomi",
    "travel/georgia/zugdidi",
    "travel/georgia/mestia",
    "travel/georgia/kutaisi/cheese-bread",
    "travel/georgia/kutaisi/walk",
    "travel/georgia/borjomi/arrival",
    "travel/georgia/borjomi/falls-hike",
    "travel/georgia/borjomi/quiet-town",
    "travel/georgia/zugdidi/walk",
    "travel/georgia/zugdidi/eat-drink",
    "travel/georgia/batumi/sunset",
    "travel/georgia/batumi/night",
    "travel/georgia/mestia/first-days",
    "travel/georgia/tbilisi/ropeway",
    "travel/georgia/tbilisi/botanical",
    "travel/georgia/tbilisi/hill",
    "travel/georgia/tbilisi/japanese-food",
    "travel/georgia/kazbegi/bus",
    "travel/georgia/kazbegi/valley",
    "travel/armenia/yerevan/sevan",
    "travel/armenia/yerevan/bus",
    "travel/armenia/yerevan/lake",
    "travel/armenia/yerevan/cascade",
    "travel/armenia/yerevan/memorial",
    "travel/armenia/yerevan/bakery",
    "travel/armenia/yerevan/market",
    "travel/egypt/siwa",
    "travel/egypt/cairo/giza",
    "travel/egypt/cairo/arrival",
    "travel/egypt/cairo/food",
    "travel/egypt/luxor/arrival",
    "travel/egypt/luxor/west-bank",
    "travel/cyprus/larnaca/airport",
    "travel/cyprus/larnaca/after-egypt",
    "travel/cyprus/nicosia/first-week",
    "travel/cyprus/nicosia/old-town",
    "travel/france/south-france/villages",
    "travel/france/south-france/baux-collioure",
    "travel/france/paris/arrival",
    "travel/france/paris/walk",
    "travel/france/paris/baguette",
    "travel/france/paris/seine-cruise",
    "travel/france/paris/first-week",
    "travel/jordan/dead-sea/beach",
    "travel/jordan/amman/food",
    "travel/jordan/amman/walk",
    "travel/jordan/amman/citadel",
    "travel/jordan/amman/arrival",
    "travel/jordan/petra/town",
    "travel/jordan/petra/dinner",
    "travel/jordan/petra/ruins",
    # 企画の面（面の印。M-8）。100品の窓と用語・地域・食べ比べの字で、街のガイドと同じく字の多い面（#1404）
    "legends/india-street-food",
    "travel/egypt/siwa/lake",
    "travel/egypt/siwa/sunset",
    "travel/azerbaijan/baku",
    "travel/azerbaijan/baku/old-town",
    "travel/azerbaijan/baku/food",
    "travel/azerbaijan/baku/border-bus",
    "travel/uk/birmingham/balti",
    "travel/uk/liverpool/dock",
    "travel/uk/chester/walls",
    "travel/uk/glasgow/walk",
    "travel/uk/bath/roman-baths",
    "travel/uk/bristol/walk",
    "travel/uk/london/guard",
    "travel/belgium/liege/waffle",
    "travel/belgium/liege/walk",
    "travel/belgium/liege/outdoors",
    "travel/belgium/brussels/choco-moules",
    "travel/belgium/brussels/saturday",
    "travel/germany/berlin",
    "travel/germany/berlin/arrival",
    "travel/germany/berlin/wall",
    "travel/germany/berlin/sweets",
    "travel/germany/cologne",
    "travel/germany/cologne/arrival",
    "travel/germany/cologne/cathedral",
    "travel/germany/cologne/airport",
]


# `fonts.css` の頭に焼く「焼いた元」の行。`--stale` はこれだけを読む（fonttools も書き出しも要らない）
STAMP_RE = re.compile(r"焼いた元[:：] ?([0-9a-f]{16})")


def fingerprint(table: Path = SEEN, tool: Path = Path(__file__)) -> str:
    """焼いた結果を決める入力の指紋（表とこの道具）。元の書体の版と、冷たい束に回る字（書き出しと元の文章）は
    入れない——入れると文章を1字足すたびに「古い」になり、PR が毎回焼き直す（束の形は表で決まる）。"""
    h = hashlib.sha256()
    for f in (table, tool):
        h.update(Path(f).read_bytes())
        h.update(b"\0")
    return h.hexdigest()[:16]


def stale(css: Path = OUT_CSS, table: Path = SEEN, tool: Path = Path(__file__)) -> str | None:
    """焼いたものが入力に追いついていなければ、その理由。追いついていれば None。"""
    if not css.exists():
        return f"{css.name} が無い"
    m = STAMP_RE.search(css.read_text(encoding="utf8")[:4000])
    want = fingerprint(table, tool)
    if not m:
        return f"{css.name} に「焼いた元」が無い（入力の指紋 {want}）"
    if m.group(1) != want:
        return f"焼いた元 {m.group(1)} ≠ いまの入力 {want}（表か subset.py が変わった）"
    return None


def solo_family(page: str) -> str:
    return f"{FAMILY} {page}"


def solo_slug(page: str) -> str:
    return page.replace("/", "_")


def solo_css_href(page: str) -> str:
    """面ひとりぶんの @font-face と当たり判定を持つ1枚の置き場（`app/_solo/SoloFont.tsx` が同じ綴りで引く）"""
    return f"/fonts/solo/{solo_slug(page)}.css"


def solo_file(page: str, weight: str) -> str:
    return f"maru-{page.replace('/', '_')}-{weight}.woff2"


def solo_rule(page: str) -> str:
    """その面を開いているあいだだけ、`body` の書体の頭に1本を足す。

    **面の側に印を置かない。** どの面にも `<link rel="canonical">` が焼かれている
    （`lib/share.ts`）ので、それを `:has()` で見る。面に印を書かせると、新しく
    並べた面で書き忘れたときに**黙って束のほうへ戻る**（重いまま緑）。

    `--font-body` は `app/css/tokens.css` の `body` が持つ、ふだんの並び。
    無い日（名前が変わった日）は控えの `"Maru Island", sans-serif` で出る。
    `:has()` を読めないブラウザでは、この宣言ごと無かったことになって、
    ふだんの束で出る（見た目は同じ。重いだけ）。
    """
    return (
        f':root:has(link[rel="canonical"][href$="/{page}"]) body {{\n'
        f'  font-family: "{solo_family(page)}", var(--font-body, "{FAMILY}", sans-serif);\n'
        f"}}"
    )


# データの置き場所が1枚のページに対応するもの。読み込む側（[slug] のページ）からは
# 「7か国ぶん全部」に見えてしまうので、ここだけは置き場所で1枚に結びつける。
PER_PAGE = {"site/content/nordic": "nordic", "site/content/atlas/c": "travel"}

SOURCE_EXTS = (".ts", ".tsx", ".json")
CSS_DIR = "site/app/css"
# 書き出した HTML のほかに、ソースから字を足す置き場所。
#
# **部品は足す。データは足さない。**
#   部品 … 掲示板や住人の壁のように、開いてから組み立てる画面の文字。HTML に無い。
#          全部で数百字しかないので、持っても安い（実測 /board の落ち 461→40KB）
#   データ … 今日は何の日（365件）、おしゃべり、7か国の紹介文。**1回に1件しか出ない**
#          のに字だけ全件ぶんあるので、持つと全ページが太る（実測 主要8面 2641→4043KB）。
#          出なかった字は Google の切り分けに落ちる。落ちたぶんも数えたうえで、
#          足さないほうが半分近く安い
EXTRA_DIRS = ["site/components"]

# どの区画にも属さない字の下敷き。
# 日付・人数・単位は画面が出てから組み立てるので、元の文章には並びとして出てこない。
# かなと英数は数百字で1本 16KB ほどにしかならないので、全部持って全面に配る。
CORE_RANGES = [
    (0x0020, 0x007E),  # 英数と記号
    (0x2010, 0x201F),  # ダッシュと引用符
    (0x3000, 0x303F),  # 、。「」【】〜 など
    (0x3041, 0x309F),  # ひらがな
    (0x30A0, 0x30FF),  # カタカナ
]
CORE_EXTRA = "○●△▲□■◇◆☆★♪♡←↑→↓⇒※℃±×÷…‥"
# 北欧の地名で要る字。全面に配ると無駄なので、区画を絞って束に混ぜる。
LATIN_EXT = [(0x00A0, 0x00FF), (0x0100, 0x017F)]
# 北欧の旅は 2026-11-13 に章の島（`/island/nordic`。日ごとの面・しおりもその下）へ寄せた（#1201）
LATIN_FAMS = ["island/nordic", "travel", "index", "about"]

RE_LINE_COMMENT = re.compile(r"(?<!:)//[^\n]*")
RE_BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
RE_TAG = re.compile(r"<script.*?</script>|<style.*?</style>|<[^>]+>", re.S)
RE_ENTITY = re.compile(r"&#x([0-9a-fA-F]+);|&#(\d+);")


def ranges(pairs) -> set[str]:
    out: set[str] = set()
    for lo, hi in pairs:
        out |= {chr(c) for c in range(lo, hi + 1)}
    return out


def from_export(exp: Path) -> dict[str, set[str]]:
    """書き出した HTML から、ページごとに画面に出る字を拾う。"""
    fam: dict[str, set[str]] = collections.defaultdict(set)
    n = 0
    for p in sorted(exp.rglob("*.html")):
        # ページ1枚ごとに数える。/nordic と /nordic/sweden をまとめると、
        # 短い一覧のほうが長い国のページぶんまで背負ってしまう（実測 849→1086KB）。
        key = str(p.relative_to(exp))[: -len(".html")]
        body = RE_TAG.sub(" ", p.read_text(encoding="utf8", errors="ignore"))
        body = RE_ENTITY.sub(
            lambda m: chr(int(m.group(1), 16)) if m.group(1) else chr(int(m.group(2))), body
        )
        fam[key] |= {c for c in body if c.isprintable()}
        n += 1
    print(f"書き出し {n} 面")
    return fam


# 焼く前に値段を見積もるための目安。かなと英数は 47B/字、漢字は 175B/字（実測）。
def guess(chars: set[str]) -> int:
    kana = sum(1 for c in chars if ord(c) < 0x3100 or 0xFF01 <= ord(c) <= 0xFF5E)
    return 2500 + 47 * kana + 175 * (len(chars) - kana)


RE_IMPORT = re.compile(r"""(?:from|import)\s+["']([^"']+)["']""")


def resolve(spec: str, here: Path) -> Path | None:
    """import の行き先を実ファイルにする。@/ は site/ の下。"""
    if spec.startswith("@/"):
        base = SITE / spec[2:]
    elif spec.startswith("."):
        base = (here.parent / spec).resolve()
    else:
        return None  # node_modules は島の文章を持っていない
    for cand in (base, *(base.with_suffix(e) for e in SOURCE_EXTS), *(base / f"index{e}" for e in SOURCE_EXTS)):
        if cand.is_file() and cand.suffix in SOURCE_EXTS:
            return cand
    return None


def text_of(p: Path) -> set[str]:
    """そのファイルが持っている字。コメントは落とす。

    コメントを落としそこねても、拾いすぎても字は化けない（上の「落ちる字はどうするか」）。
    実測では IslandStage.tsx の漢字 354 字が 17 字まで落ちる。
    """
    t = p.read_text(encoding="utf8", errors="ignore")
    if p.suffix != ".json":
        t = RE_BLOCK_COMMENT.sub(" ", t)
        t = RE_LINE_COMMENT.sub(" ", t)
    return {c for c in t if c.isprintable() and ord(c) > 0x1F}


def reachable(entry: Path, cache: dict[Path, set[Path]]) -> set[Path]:
    """entry から import でたどり着く .ts/.tsx/.json を全部集める。"""
    if entry in cache:
        return cache[entry]
    cache[entry] = seen = {entry}
    stack = [entry]
    while stack:
        cur = stack.pop()
        for spec in RE_IMPORT.findall(cur.read_text(encoding="utf8", errors="ignore")):
            got = resolve(spec, cur)
            if got and got not in seen:
                seen.add(got)
                stack.append(got)
    return seen


def route_of(page_tsx: Path) -> str:
    """app/nordic/page.tsx -> nordic、app/page.tsx -> index、[slug] は * にする。"""
    rel = page_tsx.parent.relative_to(SITE / "app").as_posix()
    if rel == ".":
        return "index"
    return "/".join("*" if s.startswith("[") else s for s in rel.split("/"))


def from_source(pages: list[str]) -> dict[str, set[str]]:
    """
    ページごとに、そのページが読み込んでいるファイルの字を集める。

    **どのページに何が出るかは、読み込みの流れがいちばん正しい。**
    手で「この部品はこのページ」と書いた表は、部品が使い回されたとたんに嘘になる
    （実測: 掲示板の部品を島のものと数えていて、/board が 386KB ぶん落ちる字を持てずにいた）。
    """
    cache: dict[Path, set[Path]] = {}
    fams: dict[str, set[str]] = collections.defaultdict(set)
    # layout.tsx はその下のページ全部に効く
    layouts = sorted((SITE / "app").rglob("layout.tsx"))
    for page in sorted((SITE / "app").rglob("page.tsx")):
        route = route_of(page)
        hit = [p for p in pages if p == route or ("*" in route and _match(route, p))]
        if not hit:
            hit = [route.replace("/*", "")]
        files = reachable(page, cache)
        for lay in layouts:
            if page.is_relative_to(lay.parent):
                files |= reachable(lay, cache)
        for f in files:
            rel = f.relative_to(ROOT).as_posix()
            if not any(rel.startswith(d + "/") for d in EXTRA_DIRS):
                continue
            # 国ごとのデータは、それを出す1枚だけのもの
            per = next((f"{r}/{f.stem}" for d, r in PER_PAGE.items() if rel.startswith(d + "/")), None)
            here = [p for p in hit if per is None or p == per] if per is None else [p for p in pages if p == per]
            for p in here or hit:
                fams[p] |= text_of(f)
    # CSS の content: "…" も画面に出る。どのページに出るか分からないので全面に配る。
    for css in sorted((ROOT / CSS_DIR).glob("*.css")):
        for p in pages:
            fams[p] |= {c for c in RE_BLOCK_COMMENT.sub(" ", css.read_text(encoding="utf8")) if c.isprintable() and ord(c) > 0x1F}
    print(f"読み込みの流れから {len(fams)} 枚ぶん")
    return fams


def _match(route: str, page: str) -> bool:
    r = route.split("/")
    q = page.split("/")
    return len(r) == len(q) and all(a == "*" or a == b for a, b in zip(r, q))


def plan(
    fams: dict[str, set[str]],
    n_buckets: int = BUCKETS,
    cold: set[str] | None = None,
) -> list[tuple[set[str], set[str]]]:
    """
    「どのページで使われるか」が同じ字をまとめ、そこから貪欲に併合して n_buckets 束にする。

    併合の値段は「その束を取りにいくページの数 × 束の大きさ」の増えぶんで測る。
    北欧の国のページにしか出ない 600 字を全面に配る束へ混ぜると、この値段が跳ね上がるので
    最後まで残る。逆に、どのページでも使う漢字は早いうちに1つへまとまる。

    `cold` は**どの面も最初は取りに行かない字**（下の「冷たい束」）。1束にまとめて
    最後に足す。誰の mask にも入らないので、出たときだけ取りに行く。

    面の組はビットで持つ。文字列の集合で持っていると、併合の値踏み（毎回 C(k,2) 通り）
    で集合の和を取り直すのに時間がかかって、太さ3本ぶん回すと十数分かかる。

    ## **この貪欲法は、入力が1字変わると答えが大きく動く**（2026-10-13 の実測）

    同じ書き出しに対しては1バイトも違わない（上の「並べてから回す」）。
    ところが**書き出しを取り直すと、入っている字が1字変わるだけで**併合の順番が
    変わり、束の中身がまるごと入れ替わる。実測で、画面に出す字が1字も変わって
    いないのに面ごとの払う量がこれだけ動いた:

        /island/caucasus    475.1KB → 802.5KB
        /island/middle-east 455.0KB → 564.2KB
        /island/iran-walk   665.1KB → 684.7KB

    書き出しに日付が焼き込まれている（`output: "export"`）ので、**ビルドし直すと
    字が変わりうる**。つまり「焼き直したら別の面が太る」が普通に起きる。

    **焼き直したら、出す前に `tools/sprites/fontbudget_selftest.mjs` を見ること。**
    合計と、いちばん重い面を数えてある。ここが赤くなければ、入れ替わっても害は無い。
    """
    names = sorted(fams)
    bit = {f: 1 << i for i, f in enumerate(names)}
    sig: dict[int, set[str]] = collections.defaultdict(set)
    # **集合のまま回さない。** Python の set は字の並びが走るたびに変わる
    # （文字列のハッシュに種がある）ので、同じ入力で焼いても束の中身が入れ替わって、
    # **毎回 woff2 の差分が出る。** 並べてから回す
    for c in sorted(set().union(*fams.values())):
        m = 0
        for f in names:
            if c in fams[f]:
                m |= bit[f]
        sig[m].add(c)
    size = lambda n: 3000 + 175 * n  # 実測 175B/字 + テーブルぶん
    # 全ページを同じ重さで数えると、料理20枚・国18枚のほうが多数決で勝ってしまい、
    # 入口のトップが重くなる。人が最初に踏む面を重く見る。
    W = {"index": 20}
    for f in ("island/nordic", "travel", "kitchen", "streams", "next", "board", "friends", "about", "now"):
        W[f] = 5
    wt = [W.get(f, 1) for f in names]
    seen_w: dict[int, int] = {0: 0}

    def weight(m: int) -> int:
        v = seen_w.get(m)
        if v is None:
            v = 0
            mm = m
            while mm:
                low = mm & -mm
                v += wt[low.bit_length() - 1]
                mm ^= low
            seen_w[m] = v
        return v

    room = n_buckets - (1 if cold else 0)
    buckets = [[m, cs] for m, cs in sorted(sig.items())]
    # ページ1枚ごとに数えると組み合わせが数百通りになり、総当たりの併合が終わらない。
    # 字数の少ない組は、先に「重なりのいちばん多い大きな組」へ寄せてから総当たりに入る。
    # 並べ替えの鍵に mask も入れる。字数が同じ組の前後が走るたびに変わると、
    # そこから先の併合が全部ずれる
    buckets.sort(key=lambda b: (-len(b[1]), b[0]))
    print(f"  切り分けの種類 {len(buckets)}")
    if len(buckets) > 200:
        keep, rest = buckets[:200], buckets[200:]
        for mask, cs in rest:
            # ここも総当たりと同じ物差しで寄せる。重なりの多さで寄せると、
            # 北欧だけの大きな組にトップの数字が吸い込まれて全面が重くなる（実測 655→1076KB）
            near = min(
                keep,
                key=lambda g: (
                    weight(g[0] | mask) * (size(len(g[1])) + size(len(cs)))
                    - weight(g[0]) * size(len(g[1])),
                    g[0],  # 同点のときの前後も決めておく（走るたびに変わらないように）
                ),
            )
            near[0] |= mask
            near[1] |= cs
        buckets = keep
    while len(buckets) > room:
        best = None
        for i, j in itertools.combinations(range(len(buckets)), 2):
            mi, ci = buckets[i]
            mj, cj = buckets[j]
            before = weight(mi) * size(len(ci)) + weight(mj) * size(len(cj))
            after = weight(mi | mj) * (size(len(ci)) + size(len(cj)))
            if best is None or after - before < best[0]:
                best = (after - before, i, j)
        _, i, j = best
        buckets[i][0] |= buckets[j][0]
        buckets[i][1] |= buckets[j][1]
        buckets.pop(j)
    buckets.sort(key=lambda b: (-len(b[1]), b[0]))
    out = [({names[k] for k in range(len(names)) if m >> k & 1}, cs) for m, cs in buckets]
    if cold:
        # 冷たい束は `COLD_CHUNK` 字ずつに割る（0 なら1本のまま。上の表）。
        # 並べてから切るので、焼き直しても同じところで切れる。
        rest = sorted(cold, key=ord)
        step = COLD_CHUNK or len(rest)
        for i in range(0, len(rest), step):
            out.append((set(), set(rest[i : i + step])))
    # 行の高さのための1本を、いちばん後ろに切り出す（上の `STRUT`）。
    # **併合が終わってから抜く。** 先に抜くと貪欲法の入力が1字変わって、
    # 束の中身がまるごと入れ替わる（この関数の見出しの実測）。
    if STRUT:
        for mask, cs in out:
            cs -= STRUT
        # 空になった束は焼かない（fontTools が落ちる）
        out = [(mask, cs) for mask, cs in out if cs]
        out.append((set(fams), set(STRUT)))
    return out


def unicode_range(chars: set[str]) -> str:
    cps = sorted(ord(c) for c in chars)
    out, i = [], 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1:
            j += 1
        out.append(f"U+{cps[i]:X}" if i == j else f"U+{cps[i]:X}-{cps[j]:X}")
        i = j + 1
    return ",".join(out)


def fetch(style: str) -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    dst = CACHE / f"ZenMaruGothic-{style}.ttf"
    if not dst.exists():
        print(f"落とす: {dst.name}")
        download(SRC_URL.format(style), dst)
    return dst


def download(url: str, dst: Path, waits: tuple[int, ...] = (5, 15, 30, 60)) -> None:
    """元の書体を取り寄せる。配布元が混んでいるとき（5xx・429・繋がらない）だけ、間を置いてやり直す。

    2026-12-25 に、配布元の 503 で検査が2回、始まる前に落ちた。無い（404）ものはやり直さずにそのまま落とす。
    途中で切れた字を残さないように、別の名で受けてから置き換える。
    """
    part = dst.with_suffix(".part")
    for wait in (*waits, None):
        try:
            urllib.request.urlretrieve(url, part)
            part.replace(dst)
            return
        except urllib.error.URLError as e:
            code = getattr(e, "code", None)
            if wait is None or (code is not None and code < 500 and code != 429):
                raise
            print(f"取り寄せられない（{code or e.reason}）。{wait}秒おいてやり直す", flush=True)
            time.sleep(wait)


def glyphs(weight: str) -> set[str]:
    """その太さの元の書体が、字形を持っている字。

    ## 字形の無い字を `unicode-range` に入れない（2026-11-19）

    `unicode-range` は「この1本はこの字を持っている」という申告で、ブラウザはそれを信じて
    **取りに行ってから**字形が無いことを知る。無ければ次の1本、それも無ければ端末の書体へ進む。
    ソフィアの面は動画の題の 🇧🇬（太さ 700）のために、字形を1つも持たない束を
    **2本・90KB 取りに行っていた**（束を1字ずつ別の URL に割って確かめた）。
    表の字のうち書体に無いものは 400 で11字・700 で51字・900 で117字あり（絵文字・旗・
    キリルやラテンの一部）、900 は63面に出ている。

    焼いたファイルには元から入っていない（fontTools が落とす）ので、**外しても見た目は変わらない。**
    はじめから端末の書体で出ていた字が、取りに行く回り道なしに端末の書体で出るだけ。
    """
    from fontTools.ttLib import TTFont

    cmap = TTFont(fetch(WEIGHTS[weight]), lazy=True).getBestCmap()
    return {chr(cp) for cp in cmap}


def bake(weight: str, index: int | str, chars: set[str]) -> int:
    """束1つ・太さ1つを焼いて、焼けた大きさを返す。`index` が字なら面ひとりぶんの1本（`SOLO`）。"""
    name = solo_file(index, weight) if isinstance(index, str) else f"maru-{weight}-{index}.woff2"
    txt = CACHE / f"chars-{name}.txt"
    txt.write_text("".join(sorted(chars)), encoding="utf8")
    dst = OUT_FONTS / name
    subprocess.run(
        [
            sys.executable, "-m", "fontTools.subset", str(fetch(WEIGHTS[weight])),
            f"--text-file={txt}",
            "--flavor=woff2",
            f"--output-file={dst}",
            # ヒントは Windows の小さい字を整えるためのもので、CJK ではファイルの
            # 1〜2割を食う。丸ゴシックは線が太いので落としても崩れない。
            "--no-hinting",
            "--desubroutinize",
            # 縦書きはしないので縦組み用の字形も要らない
            "--layout-features-=vert,vrt2,vkna",
        ],
        check=True,
    )
    return dst.stat().st_size


def side_by_side(jobs: list[tuple[str, int | str, set[str]]], dry: bool) -> list[int]:
    """`bake()` を CPU の数だけ並べて回し、頼んだ順に大きさを返す。

    1本ずつ順に回すと約450本で3〜5分かかり、表を変える PR の selftest が毎回それを先に払って、
    遅い実行機では job の上限（30分）に当たって取り消された（2026-12-23）。1本は別のプロセスで、
    書く先も字の控えも1本ごとに違うので、並べても焼けるものは1バイトも変わらない。
    """
    if dry:
        return [guess(chars) for _, _, chars in jobs]
    for w in WEIGHTS:
        fetch(WEIGHTS[w])  # 元の書体を、並んで同時に落とさない
    with concurrent.futures.ThreadPoolExecutor(max_workers=os.cpu_count() or 1) as pool:
        return list(pool.map(lambda job: bake(*job), jobs))


def seen_by_weight(path: Path) -> dict[str, dict[str, set[str]]]:
    """`weights.json` を読む。{太さ: {面: 字}}。"""
    raw = json.loads(path.read_text(encoding="utf8"))
    out: dict[str, dict[str, set[str]]] = {w: {} for w in WEIGHTS}
    for page, rec in raw.items():
        for w in WEIGHTS:
            out[w][page] = set(rec.get(w, ""))
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--export", default=str(SITE / ".next"), help="書き出した HTML の場所")
    ap.add_argument("--weights", default=str(SEEN), help="太さごとの字（fontweigh.mjs が書く）")
    ap.add_argument("--buckets", type=int, default=BUCKETS, help="太さ1つあたりの束の数")
    ap.add_argument("--stale", action="store_true",
                    help="焼かずに、焼いたものが入力（表とこの道具）に追いついているかだけ見る。0=追いついている / 1=古い")
    ap.add_argument("--dry", action="store_true",
                    help="焼かずに見積もりだけ出す（束の数を決めるとき。実寸ではなく guess()）")
    args = ap.parse_args()

    if args.stale:
        why = stale()
        print(f"焼き直しが要る: {why}" if why else f"焼いたものは入力に追いついている（{fingerprint()}）")
        sys.exit(1 if why else 0)

    seen_path = Path(args.weights)
    if not seen_path.is_absolute():
        seen_path = ROOT / seen_path
    if not seen_path.exists():
        # **黙って古い切り方に落ちない。** 落ちると「焼き直したのに太ったまま」に
        # なって、理由が誰にも分からない
        print(
            f"✕ {seen_path} が無い。太さごとの字が分からないので焼かない。\n"
            "  tools/build.sh 3250\n"
            "  python3 -m http.server 4250 --directory site/.next-3250 &\n"
            "  DIST=site/.next-3250 SPORT=4250 node tools/sprites/fontweigh.mjs",
            file=sys.stderr,
        )
        sys.exit(2)

    per = seen_by_weight(seen_path)
    # 画面に出る字そのもの（下敷きを足す前）。見積もりのときに使う。
    # ブラウザは**実際に描く字**でしか取りに行かないので、400 を1字も描かない面は
    # 400 の束を1本も取らない（141面のうち93面がそれ）
    shown = {w: {p: set(cs) for p, cs in per[w].items()} for w in WEIGHTS}
    pages = sorted(per["400"])
    print(f"数えた面 {len(pages)} 枚")
    # **表に無い面を、ひとりぶんで焼かない。** 黙って飛ばすと、その面は束のほうで
    # 重いまま出て、並べた人は軽くなったつもりでいる
    # 1枚を読ませる部品（`app/_solo/SoloFont.tsx`）は、その段の layout に置いてある。置いていない段の面は、
    # 書体の宣言を1つも持たないまま出る（字は端末の書体に落ちる。赤くならない）
    bare = sorted({p.split("/")[0] for p in SOLO
                   if "SoloFont" not in (SITE / "app" / p.split("/")[0] / "layout.tsx").read_text(encoding="utf8")
                   if (SITE / "app" / p.split("/")[0] / "layout.tsx").exists()} |
                  {p.split("/")[0] for p in SOLO if not (SITE / "app" / p.split("/")[0] / "layout.tsx").exists()})
    if bare:
        print(f"✕ SOLO の面を持つ段 {', '.join(bare)} の layout に SoloFont が無い（app/_solo/SoloFont.tsx を置く）", file=sys.stderr)
        sys.exit(2)
    if len(set(SOLO)) != len(SOLO):
        print("✕ SOLO に同じ面が2回ある", file=sys.stderr)
        sys.exit(2)
    unknown = [p for p in SOLO if p not in per["400"]]
    if unknown:
        print(f"✕ SOLO に並べた面が表に無い: {', '.join(unknown)}（先に fontweigh.mjs で数える）", file=sys.stderr)
        sys.exit(2)

    # ── 冷たい束（押してから出る字） ──────────────────────────────
    #
    # 部品の中には、開いた直後の画面に出ないまま残る文章がある（押して開く札・
    # 差し替わる見出し）。ブラウザでは拾えないので、元のソースと HTML から足す。
    #
    # **ただし「その面が最初に取りに行く字」には入れない。** `unicode-range` は
    # 後出しが効く——あとからその字が画面に出れば、ブラウザはそのとき取りに行く
    # （`font-display: swap` なので、その一瞬だけ端末の書体）。先に全部持たせると、
    # 押されなかったぶんまで毎回払うことになる。3太さに配ると 1,500KB 太った。
    #
    # なので「焼いてはあるが、どの面の mask にも入っていない束」を太さごとに1つ置く。
    # 誰も先には取りに行かず、その字が出た面だけが取りに行く。
    rest: dict[str, set[str]] = collections.defaultdict(set)
    exp = Path(args.export)
    if not exp.is_absolute():
        exp = ROOT / exp
    if exp.exists():
        for k, v in from_export(exp).items():
            rest[k] |= v
    for k, v in from_source(pages).items():
        rest[k] |= v
    everything = set().union(*rest.values()) if rest else set()
    everything = {c for c in everything if c.isprintable() and ord(c) > 0x1F}

    # 下敷きは全区画に。北欧の綴りは使う区画だけに。
    core = ranges(CORE_RANGES) | set(CORE_EXTRA)
    latin = ranges(LATIN_EXT)
    # 字形の無い字（`glyphs()`）。束にも、ひとりぶんの1本にも、冷たい束にも入れない
    have = {w: glyphs(w) for w in WEIGHTS}
    absent = {w: sorted({c for cs in shown[w].values() for c in cs if c.isprintable() and ord(c) > 0x1F} - have[w])
              for w in WEIGHTS}
    print("  書体に字形が無い字 " + "  ".join(f"{w}:{len(absent[w])}" for w in WEIGHTS))
    for w in WEIGHTS:
        for f in per[w]:
            per[w][f] |= core
            if any(f == x or f.startswith(x + "/") for x in LATIN_FAMS):
                per[w][f] |= latin
            per[w][f] = {c for c in per[w][f] if c.isprintable() and ord(c) > 0x1F and c in have[w]}
    # 面ひとりぶんの1本（`SOLO`）。その面が描く字と下敷き（かな・英数）だけで、北欧の綴りの
    # 区画は足さない（描く綴りは表に載っている）。束の切り分けからは外す（上の `SOLO` の見出し）。
    # 空白と「…」は入れない——行の高さの代表は、いままでどおり `STRUT` の小さな1本から出る
    # （`fontstrut_selftest.mjs` が「空白を持つのは太さごとに1本」を見ている）
    solo: dict[str, dict[str, set[str]]] = {w: {} for w in WEIGHTS}
    for w in WEIGHTS:
        for p in SOLO:
            per[w].pop(p)
            solo[w][p] = {c for c in shown[w][p] | core if c.isprintable() and ord(c) > 0x1F and c in have[w]} - STRUT
    cold = {w: (everything & have[w]) - set().union(*per[w].values()) for w in WEIGHTS}
    print(f"  冷たい束に回した字 400:{len(cold['400'])} 700:{len(cold['700'])} 900:{len(cold['900'])}")

    OUT_FONTS.mkdir(parents=True, exist_ok=True)
    CACHE.mkdir(parents=True, exist_ok=True)
    if not args.dry:
        for old in OUT_FONTS.glob("maru-*.woff2"):
            old.unlink()
        if OUT_SOLO_CSS.exists():
            for old in OUT_SOLO_CSS.glob("*.css"):
                old.unlink()

    faces, report, total = [], [], 0
    # 面ごとの合計を出すための控え。{太さ: [(使う面, 字, 大きさ)]}
    baked: dict[str, list[tuple[set[str], set[str], int]]] = {}
    # 切り分けは太さどうしで何も分け合わないので、太さごとに別のプロセスで解く
    with concurrent.futures.ProcessPoolExecutor(max_workers=min(len(WEIGHTS), os.cpu_count() or 1)) as pool:
        plans = dict(zip(WEIGHTS, pool.map(plan, [per[w] for w in WEIGHTS], [args.buckets] * len(WEIGHTS),
                                           [cold[w] for w in WEIGHTS])))
    for w in WEIGHTS:
        print(f"● 太さ {w}（{len(set().union(*per[w].values()))} 字）")
        buckets = plans[w]
        baked[w] = []
        # 行の高さのための束だけ、**焼くときに**詰め物を足す（上の `STRUT_FILL`）。
        # `unicode-range` は下で `chars` から作るので、詰め物は表に出ない
        sizes = side_by_side(
            [(w, i, chars | STRUT_FILL if STRUT and chars == STRUT else chars) for i, (_, chars) in enumerate(buckets)],
            args.dry)
        for i, ((mask, chars), size) in enumerate(zip(buckets, sizes)):
            baked[w].append((mask, chars, size))
            total += size
            print(f"  束{i}  {len(chars):5}字  {size // 1024:4}KB  <- {len(mask)}面"
                  + ("（冷たい束。出たときだけ取りに行く）" if not mask else ""))
            report.append(f"{w}\t束{i}\t{len(chars)}字\t{size // 1024}KB\t{','.join(sorted(mask))}")
            faces.append(
                f'@font-face {{\n'
                f'  font-family: "{FAMILY}";\n'
                f'  font-style: normal;\n'
                f'  font-weight: {w};\n'
                f'  font-display: swap;\n'
                f'  src: url("/fonts/maru-{w}-{i}.woff2") format("woff2");\n'
                f'  unicode-range: {unicode_range(chars)};\n'
                f'}}'
            )

    # 面ひとりぶんの1本。束のあとに並べる（家族が違うので、並びは引く順に効かない）
    solo_baked: dict[str, dict[str, int]] = {p: {} for p in SOLO}
    solo_faces: dict[str, list[str]] = {p: [] for p in SOLO}
    solo_jobs = [(w, p, solo[w][p]) for p in SOLO for w in WEIGHTS]
    solo_size = {(p, w): size for (w, p, _), size in zip(solo_jobs, side_by_side(solo_jobs, args.dry))}
    for p in SOLO:
        for w in WEIGHTS:
            chars = solo[w][p]
            size = solo_size[p, w]
            solo_baked[p][w] = size
            total += size
            print(f"  {p} {w}  {len(chars):5}字  {size // 1024:4}KB"
                  + ("" if shown[w][p] else "（この太さは1字も描かない。太さ合わせのためだけに置く）"))
            report.append(f"{w}\t{p}\t{len(chars)}字\t{size // 1024}KB\t{p}")
            solo_faces[p].append(
                f'@font-face {{\n'
                f'  font-family: "{solo_family(p)}";\n'
                f'  font-style: normal;\n'
                f'  font-weight: {w};\n'
                f'  font-display: swap;\n'
                f'  src: url("/fonts/{solo_file(p, w)}") format("woff2");\n'
                f'  unicode-range: {unicode_range(chars)};\n'
                f'}}'
            )
    # 面ごとに1枚。全面の `fonts.css`（`faces`）には入れない
    solo_css = {p: "\n".join(solo_faces[p] + [solo_rule(p)]) + "\n" for p in SOLO}

    def paid(f: str) -> int:
        """その面が払う量の見積もり。ひとりぶんの面は、描く太さの1本ずつ"""
        if f in solo_baked:
            return sum(solo_baked[f][w] for w in WEIGHTS if shown[w].get(f))
        return sum(sz for w in WEIGHTS for mask, chars, sz in baked[w]
                   if shown[w].get(f) and (shown[w][f] | core) & chars)

    if args.dry:
        cost = {f: paid(f) for f in pages}
        v = sorted(cost.values())
        top = sorted(cost, key=cost.get, reverse=True)[:3]
        print(f"[見積もり] 束{args.buckets}  中央 {v[len(v)//2]//1024}KB  "
              f"最大 {v[-1]//1024}KB  合計 {sum(v)//1024//1024}MB  焼く量 {total//1024}KB  "
              f"finland {cost.get('travel/finland', 0)//1024}KB  index {cost['index']//1024}KB  "
              f"board {cost['board']//1024}KB  重い順 {[(t, cost[t]//1024) for t in top]}  "
              f"ひとりぶん {[(p, cost[p]//1024) for p in SOLO]}")
        return
    OUT_CSS.write_text(
        "/*\n"
        " * 島で使う字だけを焼いた丸ゴシック。**自動生成。手で直さない。**\n"
        f" * 焼いた元: {fingerprint(seen_path)}（tools/fonts/weights.json と subset.py の指紋。`subset.py --stale` が読む）\n"
        " * PR には入れない。master に入ったあと .github/workflows/fontbake.yml が焼いて積む\n"
        " *   DIST=site/.next-3250 SPORT=4250 node tools/sprites/fontweigh.mjs\n"
        " *   python3 tools/fonts/subset.py --export site/.next-3250\n"
        " *\n"
        " * 束の切り分けは**太さごとに**「どのページで使われるか」で決めている\n"
        " *（tools/fonts/buckets.txt）。400 で37字しか描かない面が、700 の\n"
        " * 切り分け（島じゅうの漢字）を背負っていたのを切り離してある（#692）。\n"
        " *\n"
        " * 字の多い面（subset.py の SOLO）は、その面の字だけを焼いた1本を太さごとに持ち、\n"
        " * その面の1枚（public/fonts/solo/<面>.css）に置き、その面だけが読む\n"
        " * （app/_solo/SoloFont.tsx）。**ここには入れない**——入れると、面を足すたびに全面が太る。\n"
        " *\n"
        " * ここに無い字（掲示板や付箋に視聴者さんが書いた字）は、tokens.css の\n"
        " * font-family の次 — 端末の丸ゴシック（iPhone・Mac は Hiragino Maru\n"
        " * Gothic ProN）— に落ちる。Google の切り分けを2本目に置くのはやめた。\n"
        " * @font-face が 367 本増えて、最初の Layout が 203ms → 1,543ms になっていた。\n"
        " */\n" + "\n".join(faces) + "\n",
        encoding="utf8",
    )
    OUT_SOLO_CSS.mkdir(parents=True, exist_ok=True)
    for p in SOLO:
        (OUT_SOLO_CSS / f"{solo_slug(p)}.css").write_text(solo_css[p], encoding="utf8")
    OUT_SOLO_TS.write_text(
        "/*\n"
        " * 面ひとりぶんの書体（`tools/fonts/subset.py` の `SOLO`）を持つ面の一覧。**自動生成。手で直さない。**\n"
        " *   python3 tools/fonts/subset.py --export site/.next-3250\n"
        " * 置き場の綴り（`/fonts/solo/<面の / を _ にしたもの>.css`）は `subset.py` の `solo_css_href()` と同じ。\n"
        " */\n"
        "export const SOLO_PAGES: ReadonlySet<string> = new Set([\n"
        + "".join(f'  "{p}",\n' for p in SOLO)
        + "]);\n",
        encoding="utf8",
    )
    REPORT.write_text("\n".join(report) + "\n", encoding="utf8")
    ABSENT.write_text(json.dumps({w: "".join(absent[w]) for w in WEIGHTS}, ensure_ascii=False, indent=1) + "\n",
                      encoding="utf8")
    print("■ 面ごとに落ちる書体（焼いた実寸。ここに無い字は端末の書体に落ちる）")
    big = ["index", "island/nordic", "travel", "kitchen", "streams", "next", "board", "friends", "travel/finland"]
    for f in big + [x for x in pages if x not in big]:
        if f not in shown["400"]:
            continue
        print(f"  {f:16} {paid(f) // 1024:5}KB" + ("（ひとりぶん）" if f in solo_baked else ""))
    print(f"全部で {total // 1024}KB / {sum(len(v) for v in baked.values()) + len(SOLO) * len(WEIGHTS)} 本"
          f"（うち冷たい束 {sum(1 for v in baked.values() for mask, _, _ in v if not mask)} 本。先には取りに行かれない。"
          f"ひとりぶん {len(SOLO) * len(WEIGHTS)} 本）")
    print(f"面ごとの1枚 {len(SOLO)} 枚: {OUT_SOLO_CSS.relative_to(ROOT)}/, {OUT_SOLO_TS.relative_to(ROOT)}")
    print(f"書いた: {OUT_CSS.relative_to(ROOT)}, {REPORT.relative_to(ROOT)}, {ABSENT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
