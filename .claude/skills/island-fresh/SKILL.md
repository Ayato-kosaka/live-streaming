---
name: island-fresh
description: 島の焼き込み（site/content/*.ts）のうち、人の判断が要るものを新しくする手順。どこまで焼けているかを BigQuery と突き合わせ、料理・引用・声・国を足して、焼き直して出す。トリガー語:「スタンプ帳が古い」「料理を足して」「焼き直して」「最新化」「島のデータが止まってる」「island-fresh」。
---

# 焼き込みを新しくする（人の判断が要るぶん）

島の数字と言葉は `site/content/*.ts` に**焼き込んである。配り直しても動かない。**
新しくする＝焼き直して commit する。

**機械だけで決まる9本（`chapterStats` / `chapterStreams` `residents` `streamPeaks`
`onThisDay` `cityStreams` `countryStats` `shorts` `site.ts` の `STATS_FALLBACK`
`nordicSun`）は毎晩ひとりでに焼ける**（`.github/workflows/rebake.yml`。
下流の `characterBox` が名簿にぶら下がって10本目）。**走るのは取り込みの完了に
繋いだとき**（`workflow_run`）で、cron の 01:00 UTC は保険。
**ここでやるのは、機械に決めさせると嘘になるぶん。**
仕分けの全体は `docs/island-fresh.md`。

**この箱に BigQuery の ADC は無い。** `bigquery.Client` を作るスクリプト
（`build_residents` `build_stream_peaks` `build_on_this_day` `build_chapter_stats`
`build_city_streams` `build_country_stats`）は**ここでは走らない。Actions で回す。**
SQL は MCP から流す（`mcp__Google_Cloud_BigQuery__execute_sql_readonly`、
project `live-streaming-d3cac`、dataset `youtube_chat`）。
**`--sql` で SQL を出して MCP で流し、返った行を `--rows <file>` に渡せば、
この箱でも焼ける**（`build_country_stats` `build_on_this_day` `build_city_streams`）。
取り置きの JSON から焼くもの（`build_voices` `build_shorts`
`build_legend_days`）は**ここで走る。**

---

## 1. いまどこまで焼けているか

**2つ並べて、差を見る。** 片方だけ見ても遅れは分からない。

### 焼き込みの側

```bash
cd /home/user/live-streaming
python3 - <<'PY'
import re, pathlib
C = pathlib.Path("site/content")
def t(n): return (C / (n + ".ts")).read_text(encoding="utf-8")
def one(pat, n):
    m = re.search(pat, t(n)); return m.group(1) if m else "—"
def last(n):
    ds = sorted(set(re.findall(r"20\d\d-\d\d-\d\d", t(n)))); return ds[-1] if ds else "—"
def num(pat, n): return len(re.findall(pat, t(n), re.M))

rows = [
    ("chapterStats.ts",   one(r"数えた日: ([\d-]+)", "chapterStats"), ""),
    ("chapterStreams.ts", one(r"数えた日: ([\d-]+)", "chapterStreams"), str(num(r'^    \["', "chapterStreams")) + "本"),
    ("onThisDay.ts",      one(r'LATEST_DAY = "([^"]+)"', "onThisDay"), str(num(r'"v":', "onThisDay")) + "本"),
    ("streamPeaks.ts",    "—", str(num(r'"k":', "streamPeaks")) + "本"),
    ("residents.ts",      "—", "常連 " + one(r"ACTIVE_FRIENDS = (\d+)", "residents") + "人 / 分母 " + one(r"STREAM_DAYS = (\d+)", "residents") + "日"),
    ("recipes.ts",        last("recipes"), str(num(r"^    slug:", "recipes")) + "品"),
    ("kitchenTalk.ts",    "—", str(num(r'^  "', "kitchenTalk")) + "品ぶん"),
    ("countries.ts",      last("countries"), ""),
    ("cityStreams.ts",    last("cityStreams"), ""),
    ("projects.ts",       last("projects"), ""),  # 企画の表（伝説はその印。`legends.ts` は面の形に組むだけ）
    ("legendDays.ts",     last("legendDays"), ""),
    ("voices.ts",         last("voices"), ""),
    ("shorts.ts",         last("shorts"), ""),
]
for a, b, c in rows: print("%-20s %-12s %s" % (a, b, c))
PY
```

**`git log` の日付では見ない。** 別の理由で触られた日が付くだけで、中身は古いままのことがある。

### BigQuery の側

```
mcp__Google_Cloud_BigQuery__execute_sql_readonly
  projectId=live-streaming-d3cac
  query=SELECT COUNT(*) AS videos, COUNTIF(status='SUCCEEDED') AS chat_ok, FORMAT_TIMESTAMP('%Y-%m-%d', MAX(actual_start_time), 'Asia/Tokyo') AS latest FROM `live-streaming-d3cac.youtube_chat.videos`
```

2026-09-10 の実測は **762本 / チャット取り込み済み 671本 / 最新 2026-09-09**。
これに対して `recipes.ts` は 8/21、`cityStreams.ts` は 8/17 で止まっていた。

**`status` を必ず見る。** `SUCCEEDED` でない配信は**チャットが1行も無い。**
引用も人数も出せないので、料理を足しても `kitchenTalk` が空のまま焼ける。
その配信は**取り込めるまで待つ**（`/nightly-check`）。

---

## 2. 料理を1品足す（いちばん使う）

### 2-1. 遅れているクッキング配信を見つける

```
mcp__Google_Cloud_BigQuery__execute_sql_readonly
  projectId=live-streaming-d3cac
  query=SELECT FORMAT_TIMESTAMP('%Y-%m-%d', actual_start_time, 'Asia/Tokyo') AS d, video_id, title, status FROM `live-streaming-d3cac.youtube_chat.videos` WHERE actual_start_time >= '2026-08-20' AND REGEXP_CONTAINS(title, r'クッキング|作ろ|つくろ|料理|作りま|ごはん|ご飯') ORDER BY d
```

`>= '2026-08-20'` は **`recipes.ts` の最終日**（1章で出したもの）に置き換える。

返ってきた `video_id` のうち、まだ入っていないものだけを残す:

```bash
cd /home/user/live-streaming
for v in YjiWI5reVCo 5-1bHix5X1s TGO_a-3ZwHM l5ODV6hfCLQ; do
  grep -q "$v" site/content/recipes.ts && echo "$v 済" || echo "$v **未**"
done
```

**題名から料理名は決まらない。** 「北欧旅まであと２日！トトロクッキング！」で
何を作ったかは、配信を見ないと分からない。**推測で埋めない。**
分からなければ、そこで止めてあやとに聞く（`docs/island-standards.md` 3）。

### 2-2. その料理の絵を描く（1品に1枚。決定の記録 0168）

前は出来合いの `food-*` から近い絵を選んでいた。**いまは、その回に作った品の絵を描く。** 画風は
ゲームの図鑑の料理（`site/public/game/dish/`）と同じ1つだけ。

- **ゲームの図鑑に同じ品が在れば描かない。** `world.json` の `from_game` に slug を足すだけ
- 無ければ、配信で実際に作った姿（器・具・色・盛りかた）を英語で1〜2文にして、`world.json` に
  シートを1枚足す（`"style": "dish"`、`"grid": [2, 2]`。1品だけなら `[1, 1]`）。鍵は `dish-<slug>`
- **配信の映像や写真は ChatGPT に渡さない。言葉だけで描かせる。** 分からない具を足さない。布・敷物・
  英語の字を描かせない（「AI が作った感じ」と言われた元）
- 別の料理に見える絵は置かない。図鑑は**何を作ったかの記録**なので、違う品に見えたら嘘になる（#178）

```bash
A=.claude/skills/chatgpt-image/sprite_art.py; W=<スクラッチ>/world-art
python3 $A kick --work $W --only <シート>     # EC2 の上で描かせて手を離す
python3 $A take --work $W --wait             # 裏で待って持ち帰る
python3 $A sheet --work $W --only <シート>    # 切り分けの見え方を1枚に。**焼く前に必ず見る**
python3 $A bake --work $W --only <シート>     # 島の置き場へ（hero/ と寸法表まで）
node tools/sprites/heroicon_selftest.mjs      # 0=実体がそろっている / 1=足りない
```

### 2-3. `recipes.ts` に足す

**いちばん下の `];` の直前**に足す（並びは作った順）。

```ts
  {
    slug: "takikomi-gohan",         // URL になる。英小文字とハイフンだけ
    name: "炊き込みご飯",
    emoji: "🍚",
    icon: "dish-takikomi-gohan",    // 2-2 で描いた絵。`dish-<slug>`
    country: "georgia",             // countries.ts の slug
    kind: "rice",                   // KINDS の7種から。rice/flour/meat/fish/soup/side/sweet
    date: "2026-08-28",             // 完成した日（JST）
    note: "…",                      // 1〜2文。その日そこで何があったか
    streams: [
      { label: "調理", date: "2026-08-28", videoId: "YjiWI5reVCo", title: "ジョージアで炊き込みご飯、茶碗蒸し、ポトフ作ります" },
    ],
  },
```

- `label` は `企画会議` / `買い出し` / `調理` / `リベンジ` / `配信` の5つだけ
- `title` は**YouTube の題名をそのまま**。引用なので書き換えない
- **`recipeNo`（図鑑の番号）は `date` の順で自動。** 手で番号を振らない
- 1本の配信で3品作った日は、**品ごとに1件**。`streams` に同じ `videoId` が3回出てよい

### 2-4. その日の台所（`kitchenTalk.ts`）を焼く

**数字・住人・アイコン・チャットの来ない配信は、毎晩の焼き直し（`rebake.yml`）が
BigQuery から取り直す**（`build_kitchen_talk.py --refresh`。1回の SQL は 1GB まで）。
**人がやるのは、品を `recipes.ts` に足すことと、引用を選ぶことだけ。**
SQL を流して JSON に書き写さない。次の晩に数字が入る。

| 取り置き（機械が書く。**手で直さない**） | 中身 |
| --- | --- |
| `python/data/kitchen_video_stats.json` | 動画ごとの msgs / people / paid / mins |
| `python/data/kitchen_residents.json` | 動画ごとの、住人の絵の id（チャンネルIDは書かない。決定の記録 0149） |
| `python/data/kitchen_icons.json` | 引用した人のアイコン（引用の名前から引く） |
| `python/data/kitchen_no_chat.json` | **チャットがもう来ない配信**（`NO_CHAT_FILE`）。ここに在る品だけ、数字が空のまま行が残ってよい |

**赤になったら:** 「チャットが来る配信なのに人数が 0 の品」と名指しで出る
（`python/stale_content_watch.py` と、焼く道具の終了コード 5）。
作った日の配信が**未取り込み**なので、`/nightly-check` で取り込みを見る。
BigQuery に届かなかった晩は取り置きが前のままで、焼き直しの他の本は巻き込まない
（Actions の要約に「台所の数字を BigQuery から取れませんでした」と出る）。

**すぐ要るとき**は Actions の「島の数字を焼き直す」を `scripts: build_kitchen_talk` /
`dry_run: false` / `deploy: true` で押す。**この箱では引けない**（資格情報が無い）。

引用は `python/kitchen_talk_picks.json` の `picks` に、**slug をキーにして**足す:

```json
"takikomi-gohan": [
  { "v": "YjiWI5reVCo", "name": "@reim改", "t": "炊き込みご飯好きやな。今はビリヤニが流行ってんで" }
]
```

**引用は手で選ぶ。機械に選ばせない。** 同じ配信を長さで機械的に切ると、実際にこうなる:

```
@ビスケット-t2f  こんばんは:cookie:
@ゆずたつ-q3n    こんばんはクッキング楽しもうぜ
@清志郎-n1s      こんばんわ:carrot::onion::garlic:
```

採るのは**料理の話として、初めて読む人にも意味の通るもの**だけ。
**本文は1文字も直さない**（誤字も全角カンマもそのまま。直した瞬間に引用ではなくなる）。
候補はこれで読む:

```
mcp__Google_Cloud_BigQuery__execute_sql_readonly
  projectId=live-streaming-d3cac
  query=SELECT author_name, message_text FROM `live-streaming-d3cac.youtube_chat.chat_messages` WHERE video_id = 'YjiWI5reVCo' AND event_type = 'TEXT' AND author_name != '@あやとグルメアプリ' AND CHAR_LENGTH(message_text) BETWEEN 12 AND 80 ORDER BY published_at LIMIT 200
```

足したら、あとは次の晩を待つ（すぐなら上の Actions）。手元で焼くだけなら
`python python/build_kitchen_talk.py --build`（取り置きのまま。数字は動かない）。

### 2-5. 確かめる

```bash
cd /home/user/live-streaming/site && npx tsc --noEmit ; echo "tsc=$?"
git --no-pager diff --stat site/content/recipes.ts site/content/kitchenTalk.ts
```

**焼いたものを撮って、自分の目で見る。** スタンプ帳は絵が並ぶ面なので、
数字が通っただけでは出せない（`docs/island-standards.md` 1）。

```bash
cd /home/user/live-streaming/site && NEXT_DIST_DIR=.next-verify npx next build
python3 -m http.server 4321 --directory .next-verify &
cd ../tools/sprites && node crawl.mjs        # 全ページの 絵・h1・JSエラー・横あふれ・リンク切れ（0=通った/1=見つかった/2=数えるものが無い）
```

見るのは3つ。**足した絵が他と重なっていないか。番号が飛んでいないか。
その日の台所が空になっていないか**（空なら作った日の配信が未取り込み。2-4 の赤を見る）。

終わったら開発サーバーは落とす（`lsof -ti:4321 | xargs -r kill -9`）。

### 2-6. レアアイテムを足す（毎月、流行語大賞が決まったら）

月末配信の流行語の大賞とノミネートから、「もの」を1〜2品足す（決定の記録 0112・`docs/island-game-v4.md` V-C02-3）。

1. 議事録（`streams/`）で、その言葉が出た日・都市・何があったかを確かめる。人の名前の品は作らない
2. `functions/src/game/v4/content4.ts` の `NEW_RARES4` に1行（`line` は配信であったことを1文で。視聴者さんの名前を書かない）、`CITIES4` のその都市の `rares` に id を足す。大賞の品は先頭に置く
3. 絵は `/chatgpt-image` の8章で、いまの `site/public/game/item/rare-*.webp` を参照に渡して描く（鍵は `rare-<id>`）。**絵ができるまで表に足さない**（絵の無い品を見せない）
4. `node functions/selftest/game_v4_travel_selftest.mjs`・`game_v4_book_selftest.mjs`・`game_v4_screens_selftest.mjs` を通す

---

## 3. `voices.ts` / `shorts.ts` / `countries.ts`

どれも**選ぶのは人**。焼くのは機械。

### `voices.ts`（他己紹介）

```bash
cd /home/user/live-streaming
python python/build_voices.py --sql --since 2026-08-20    # 候補を引く SQL
# → MCP で流して、返った行を /tmp/voices_rows.json に置く
python python/build_voices.py --dump /tmp/voices_cand.json --rows /tmp/voices_rows.json
```

**MCP が無い箱**（2026-11-17 はそうだった）は、読むのを手元でやって、
選んだ行だけを Actions に引かせる。`chat.txt` は同じ `chat_messages` の本文なので、
読んで選ぶのはこれで足りる。足りないのは名前・アイコン・イベントIDだけ:

```bash
python python/build_voices.py --chat --since 2026-11-15   # 候補に指紋を付けて出す（載っている声は「済」）
python3 python/sealed_run.py voices_sealed \
  '{"since":"2026-11-15","pick":["<指紋>", …]}' --out /tmp/voices_rows.json   # 選んだ行だけ、封をして返る
```

`--since` は `voices.ts` のいちばん新しい日。指紋で指すのは、ARGS が公開のログに出るから
（本文も名前も渡さない）。返った `rows` の `h` は指紋なので置かない。

読んで選び、`python/voices_picks.json` の `picks` に**行をそのまま**足す
（`d` `v` `e` `a` `i` `m`）。**`a`（名前）と `i`（アイコン）は手で書かない。**
並び順がそのまま画面に出る順で、**頭の4件だけが開いて出る**（`/about` の `VOICE_OPEN`）。
**同じ人ばかりにならないように見る**（いま20件で最多4件）。

**`:sparkles:` のような字の絵文字が入った声は選ばない。** YouTube の絵文字は
`chat_messages` に名前のまま入っていて、吹き出しにもそのまま字で出る。
本文は直せないので、入っていない声から選ぶ。名前が本名に見える人・
住まいや勤めが読める声（「夜勤中なので」）も選ばない。

```bash
python python/build_voices.py --build
```

### `shorts.ts`（ショート）

**BigQuery にショートは1本も入っていない。** 出どころは `python/data/shorts.json` だけで、
そこはあやとが本人のチャンネルから書き出した表。**増やせるのはあやとだけ。**

```bash
cd /home/user/live-streaming
python python/build_shorts.py --dates    # 足したぶんの公開日を YouTube から埋める
python python/build_shorts.py --build
```

`chapter` は `chapters.ts` の slug（`before-stream` だけは章ではなく、配信を始める前の6週間）。

### `stays.ts`（滞在の表）と `countries.ts`（歩いた国の記録）

**本人しか知らない。**「どの街にいつからいつまでいたか」を機械は当てられない。
いつどの国・街に居たかは `site/content/stays.ts` の行に書く（`countries.ts` には書かない。#1275）。
書いたら**必ず4章へ**（下流が3つある）。

いま滞在中の国は `to: ""` で開けておく（いまの行がそう）。

---

## 4. `stays.ts` を触ったら、下流も焼き直す

**上流だけ直して終わらない。** 滞在の表（`python/stays.py` 経由）を読んでいるのは3本ある。

| 焼き直すもの | 走らせ方 | ここで走るか |
| --- | --- | --- |
| `cityStreams.ts` | `python python/build_city_streams.py` | **走らない**（BigQuery を引く。Actions か `--rows`） |
| `countryStats.ts` | `python python/build_country_stats.py` | **走らない**（同上） |
| `onThisDay.ts` | `python python/build_on_this_day.py` | **走らない**（同上） |

**この3本はもう `countries.ts` を自分で読まない。** 滞在は `python/stays.py` が
1か所で持っていて、**滞在の表（`stays.ts`）と、いま歩いている旅
（`nordic.ts` の旅程）を足して**答える。だから旅のあいだも止まらない。

どれも `--sql` で SQL を出し、MCP で流した行を `--rows <file>` に渡せば
この箱でも焼ける。`python/data/country_stats.json` は**引いた結果の写し**なので、
手で取り直す必要はもう無い（焼くと一緒に置き直される）。

**3本とも毎晩ひとりでに焼ける**（`rebake.yml`）。`countries.ts` を触ったあと
自分で押さなくても、翌朝には入っている。急ぐなら Actions から
`dry_run: false` で押す。

---

## 5. 出す

**ここから先は `/island-ship` に渡す。** 手順を二重に書かない。

渡す前に、この2つだけ足しておく:

- **焼いた `site/content/*.ts` を名指しで `git add`。** `git add -A` を使わない
  （取り置きの `python/data/*.json` と `*_picks.json` も、足したなら一緒に）
- **`rebake.yml` が毎晩焼く4本は、こちらで commit しない。**
  `chapterStats.ts` `chapterStreams.ts` `residents.ts` `streamPeaks.ts` `onThisDay.ts`
  に差分が出ていたら、それは自分の変更ではない。`git checkout --` で戻す

Hosting を配って初めて画面に出る（焼き込みは配り直さないと入れ替わらない）。
