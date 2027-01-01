---
name: monthly-review
description: 月末配信「1ヶ月ふりかえり授賞式」の画面（OBS 1枚・1080×1080）を作って出す手順。決まりは docs/spec/monthly-review.md（MR-1〜）。期間を決める → データを取る → 中身を選ぶ → 書き出す → 測る → 出す → 前日の配信ぶんを足して出し直す → 配信のあとにタップ数を取る。トリガー語:「月末配信」「月末集計」「ふりかえり授賞式」「monthly review」。
---

# 月末配信の授賞式を作る

## 役割と入出力

| | |
| --- | --- |
| 決まり（拘束力あり） | **`docs/spec/monthly-review.md`**。作る前に全部読む。この手順と食い違ったら仕様が正 |
| 出すもの | `public/<年><月>_monthly_review.html`（単一ファイル・実行時の外部依存は Firestore の SDK だけ） |
| 道具 | `tools/monthly_review/`（中身の JSON → 画面に書き出す・測る） |
| 島の側の同じ月 | `/months/<年-月>`（`python/build_monthly.py` が焼く）。数はここと同じ（MR-3） |
| 本番の道 | `https://ayato-arigato.com/<年><月>_monthly_review`（MR-28） |

手で HTML に中身を貼らない。過去の月のページを土台にしない（仕様に無い決まりが混ざる）。

## 手順

### 1. 期間を決める（MR-1）

`python/build_monthly.py` の `FINALS` に今回の月末配信の日を1行足し、PR に札 `出す`。
マージされたら `rebake.yml` を `scripts=build_monthly, dry_run=false` で回し、`site/content/months.ts` に今月を焼く。

### 2. 材料をそろえる

```bash
python3 python/stream_notes.py pending --month YYYY-MM     # 0 になるまで議事録を作る（スキル stream-notes）
python3 python/buzzwords.py --from <期間の頭> --to <期間の尻> # 流行語の候補（MR-18）
```

| 材料 | 取り方 |
| --- | --- |
| 出席・皆勤・オープニングの4つの数 | `python3 tools/monthly_review/kinkin_from_months.py YYYY-MM`（`months.ts` から。皆勤の人のひとことは `content.json` の `kinkinWords`） |
| 投げ銭 | `run_admin_script.yml` を `script=monthly_tips_run`, `args={"from":..,"to":..}` で回し、ログの JSON を `tools/monthly_review/YYYY-MM.tips.json` に置く。**`::error::` で赤く止まったら Doneru が期間の終わりの翌日まで入っていない**（MR-4a）: 「◯日までしか入っていません」なら `/doneru-cookie` で取り込みを戻し、`Fetch Doneru Donations` が通ってから回し直す。「読めません」なら同じワークフローの最後の step（`doneru_health`）を見る。下見だけ `"doneru_stale_ok": true`（`::warning::` で続く。その順位は使わない） |
| 付箋（MR-19） | Firestore `islandNotes`。`run_admin_script.yml` の読み取りで取る |
| カードの写真（MR-14・15） | Firestore `islandStreamEventImage`（`role: card`、`day` が期間内）と Cloud Storage。横 900px の JPEG にして `tools/monthly_review/YYYY-MM/cards/` に置く |
| 中身を選ぶ材料 | 目次 `streams/YYYY/MM.md` → 議事録 `streams/YYYY/MM/<stem>.md` → 必要なときだけ `*.chat.txt`・字幕 |

### 3. 中身を選ぶ

`tools/monthly_review/YYYY-MM.content.json` に書く。コーナーと数は MR-11、選びかたは MR-14〜MR-21。
選び終えたら次の2つを確かめる。
- クイズと6分割の出来事の突き合わせ（MR-13）。被りは 0 にする
- 視聴者さんの引用を1行ずつ声に出して読む（MR-17）
- 6分割とおまけの見出しだけを続けて読み、何の話か分かるかを見る（MR-10a）

**おもしろコメント大賞は、別の担当の点検を通す（MR-17a）。自分で「笑える」と付けない。**
1. 候補を20件以上集め（通るのは10件に1件ほど）、`tools/monthly_review/funny_ng.json` のコメントを全部混ぜ、並びを混ぜる。名前・部門名・どれを選んだか・どれが見本かは付けない
2. エージェントを1人起こし、候補の字と、下の依頼文だけを渡す（`/hand-off`。この会話の続きの `fork` では起こさない）

   > 月末の配信で読み上げる「おもしろコメント大賞」の候補です。その1行だけを読み、1件ずつ次の順に判定してください。
   > (1) 笑わせようと狙って書いたものか。凝った例え・大げさな持ち上げ・突飛なお願い・だじゃれなど、ボケとして作った跡が見えるものは、出来がよくても「滑っている」。入賞させると、まねをして作ったボケが増えるためです。
   > (2) 狙っていないもの（素の勘違い・聞き違い・思わず出た一言・本人は真面目な一言）のうち、1行だけで笑えるものは「笑える」、言い切れないものは「迷う」。
   > 全部落としても構いません。ほかのファイルは読まないでください。返事は、番号・判定・理由を1行ずつ。
3. 返事をそのまま `tools/monthly_review/<年-月>.funny_review.json` に写す（形は `tools/monthly_review/rules.mjs` の頭）。「笑える」だけを入賞させ、足りなければ候補を足して点検し直す。数は3つに満たなくてよい
4. 見本を「滑っている」とできなかった点検は捨て、別の担当でやり直す。**点検の字を、通るように書き換えない**

流行語が決まったら、大賞とノミネートのうち「もの」を1〜2品、島のゲームのレアアイテムに足す（人の名前の品は作らない。決定の記録 0112。足し方は `/island-fresh` の 2-6）。

### 4. 書き出して測る

```bash
node tools/monthly_review/build_<年><月>.mjs     # JSON と画像 → public/<年><月>_monthly_review.html
node tools/monthly_review/check.mjs public/<年><月>_monthly_review.html   # MR-22〜27a を全面・全ステップで測る
```

書き出す道具は、数・難しさの順・見出し・おもしろの点検の控えが決まりに合わないと止まる（`rules.mjs`）。止まったら中身を直す。検査は外さない。

撮った絵を横 540px に縮め、1面ずつ目で見る（MR-26）。

### 5. 出す

1. 進行の書類を作って初期化する。`run_admin_script.yml` で `script=firestore_write`、`args={"collection":"monthlyReview","doc":"<docId>","data":{"scene":0,"step":0,"ts":1,"confetti":0}}` を回す
2. PR に札 `出す` を付ける（スキル `island-ship`）
3. 本番の道が 200 で、中身が master のファイルと同じことを確かめる
4. あやとに次の3つの道を渡す: `https://ayato-arigato.com/<年><月>_monthly_review`（OBS は `?role=view`、操作は `?role=ctrl`）
5. 一緒に、**配信アプリでの確かめを1つ頼む**（MR-27a）: ブラウザの画面を幅 1080・高さ 1080 で足し、操作のスマホで最後の面まで進めて、全員集合の絵が端まで映っているかを見てもらう。欠けていたら、画面の大きさを縮めて枠に収める。見たら最初の面に戻す

### 6. 前日の配信ぶんを足す（MR-30）

前日の配信が取り込まれたら（`streams/` に入り、`months.ts` の分母が増えたら）、次をやり直して出し直す。
- 2章の材料（出席・投げ銭・流行語）
- 3章の中身のうち、その日に関わるもの（6分割の最後のコマ・手紙の最後の段落）

### 7. 配信のあと: タップ数を取る

```bash
python3 .claude/skills/ec2-chrome/ec2.py queue     # EC2 の Chrome（使い終えたら stop）
python3 tools/youtube_taps.py --missing            # python/data/monthly_taps.json へ
```

台帳を PR で出したら、マージのあとに Actions の `rebake.yml` を `scripts=build_monthly`・`dry_run=false`・`deploy=true` で回して
/months に焼き直す。`build_monthly.py --build` は BigQuery を読むので、この作業箱では回らない（2026-12-01、11月のタップ数で）。
`python/data/monthly_taps.json` は道具が書き直すと並びが変わるので、足した月の1行だけを今までの並びで入れる。

台帳に仮の数を置かない。取れないときは `yt_taps.py` の読みどころを直す。画面の `6.0万` のような略した数も仮の数で、道具は「略した数しか無い」で止まる（#1526）。手で入れない。

- 月のページ（`/months/<年-月>`）の投げ銭の順位は、2章で置いた `tools/monthly_review/<年-月>.tips.json` を `build_monthly.py` が月末配信の次の日の 0:00（JST）から読んで焼く（毎晩の `rebake.yml` も同じ道）。`python/data/monthly_tips/` に置き直す手は要らない
- 配信が済んだ月の授賞式ページを直すときは、そのページを作ったコミットの道具で回す（雛形と絵は次の月に合わせて動くので、master の `build_<年月>.mjs` では元のページにならない）

## 道具の決まり

- BigQuery はこの作業箱から読めない。読むのは Actions（`run_admin_script.yml`・`rebake.yml`）
- `site/content/*.ts` を正規表現で読まない。`python/ts_read.py` を通す（`ts_readers_selftest`）
- Firestore の書きは apiKey では通らない。書類の作成・初期化は `run_admin_script.yml` から
- 撮るときは Playwright（`require('playwright')`）と `python3 -m http.server`。`window.__jump(面, 99)` で、その面を最後まで出した状態にする
- 次の月は `202612.template.html` と `build_202612.mjs` を写して月を替える。`checkRules` の行は消さない（`rules_selftest.mjs` が見張る）
- 決まりの数や検査を変えるときは `rules.mjs` を直し、`node tools/monthly_review/rules_selftest.mjs` を回す
