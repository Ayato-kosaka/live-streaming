# 写真の取り込み（Google フォト → あやと島カード）

種別: 仕様

**これは仕様である。** 旅の写真をまとめて取り込み、機械で選び、あやとが要らないものだけ
外して、残りを一括で「あやと島カード」の写真として登録する。手で1枚ずつ貼る
`/cards` の口（[`island-cards.md`](./island-cards.md)）の、まとめて版。

**入口は2つ。** 選びかた・置きかた・登録は1本で、違うのは写真の来かただけ。

| 入口 | いつ | 写真の来かた |
| --- | --- | --- |
| Takeout | 長い期間をさかのぼって埋めるとき（呼ばれたときだけ） | あやとの Google から書き出し（EC2 の Chrome） |
| **共有リンク** | **毎週1回**（2026-12-02 から。#1551） | あやとが渡す Google フォトのアルバムの共有リンク。写真と動画の両方。動画と写真は全部ショートの素材にもなる（7章） |

**登録した写真は、手で貼った写真とまったく同じ扱いになる。** 写真の日に投げ銭して
くれた人へカードが渡る（`island-cards.md` 2章の掛け算）。過去の日の写真を登録すれば、
その日の台帳（`islandTips`）にいる人へ、さかのぼってカードが渡る。

---

## 1. 流れ

```
Google フォト ──Takeout（EC2 の Chrome）──▶ EC2: zip を1つずつ落とす
   ──▶ EC2: 読む・数える（重複・質・無関係・CLIP）──▶ EC2: 選ぶ（日ごとの釣り合い）
   ──▶ 1本の tar にまとめて、私有の置き場（GCS）へ PUT（署名付き URL は Actions が出す）
   ──▶ Actions: tar を開いて候補を置き、Firestore に候補を書く
   ──▶ /cards/import（あやとだけ）: 要らないものを外す → 「残り N 枚を登録」（押したら画面は閉じてよい）
   ──▶ Cloud Tasks ──▶ Functions（裏の係 `cardImportRun`）: 3枚ずつ並べて、手で貼るのと同じ処理で登録（カードもその場で作られる）
```

| 段 | どこで | なぜそこか |
| --- | --- | --- |
| Takeout を作る・落とす | EC2 の Chrome（`~/cdp-gphotos`） | ログインが要る。Google の正規の書き出し口 |
| 読む・選ぶ | EC2（`/home/ubuntu/cardimport/`） | 写真の元を EC2 の外へ出さない。ディスクが小さいので zip は1つずつ |
| 候補を置く | 私有の置き場 `cardImport/`（ダウンロードの合言葉を付けない） | ルールが全部 deny。Admin SDK だけが読める |
| 外す・登録を始める | `/cards/import` と `/island-api/cardimport/*` | 既存の「あやとだけ」の口（`ownerUid`）に乗る |
| 登録する | 裏の係 `cardImportRun`（Cloud Tasks から起きる Functions） | 画面を閉じても進む。呼ぶ係がブラウザだと、閉じたところで止まる（[`adr/0093`](./adr/0093-card-import-register-on-server.md)） |

### 共有リンクの回

```
あやとがリンクを1行貼る ──作業箱: 受け取り口（GCS の transfer/、1日で消える）へリンクを PUT
   ──▶ Actions（card_import.yml の album）: リンクの頁の一覧を読み、写真は =d・動画は =dv で元のまま落とす
   ──▶ 写真: Takeout と同じ scan → select → pack → ingest（選びかたは4章の「共有リンクの回」・認識合わせは混ぜない）──▶ /cards/import
   ──▶ 写真と動画の全部: ショートの素材の置き場（7章）と目録
```

| 段 | どこで | なぜそこか |
| --- | --- | --- |
| リンクを渡す | 作業箱 → 受け取り口 `transfer/cardimport/<batch>.link` | **リンクは知っている人なら誰でもアルバムを見られる。** 入力・ログ・コミットに載せず、非公開の置き場に1行だけ置く。読んだら消す |
| 落とす・数える・選ぶ | Actions のランナー | ログインが要らないので EC2 が要らない。作業箱からは数える道具（CLIP）を入れる場所が無い |
| 候補を置く・外す・登録する | Takeout と同じ（上の表） | |

**落としかたで残るもの**（2026-12-02 に本物のアルバム1つで測った。`python/card_import/album.py` の頭）:

- `=d` で落とすと、**元の画素と EXIF の撮った時刻・時差・機種が残る**。`=s0` や大きさ指定は EXIF を落とす（使わない）
- 動画の `=dv` は**元のファイルではなく Google が作り直したもの**（入れ物の札が Google・ビットレートは元の 1/3〜1/4）。縦横と長さは元のまま。元のファイルそのものは、ログインした画面のダウンロードか Takeout でしか来ない（2026-12-03 に測った）
- **上げてすぐの動画は `=dv` が縮小版（320×568 など）で返る。** 12/02 の週のアルバムは足して20分後に落とし、動画50本のうち44本が縮小版だった（翌日は 1080×1920）。落とした縦横が一覧の縦横の半分に届かなければ `=m37` を試し、それでも小さければ回ごと断る（`album.py` の `download`）。時間をおいて落とし直す
- **位置（GPS）はどの落としかたでも来ない**（持ち主の「リンクで共有したものの位置を隠す」が効いている）。
  カードは位置を使わない（2章で落とす）。撮った日は EXIF の時刻と時差で決まるので困らない
- 一覧は1頁（300枚ほど）まで。続きがあるアルバムは**回ごと断る**（半分だけ取り込まない）。2つに分けてもらう
- 期間はアルバムの写真の日の前後1日。`range` はそれを書く

**Actions のログ・成果物に写真を置かない。** このリポジトリは公開で、ログも成果物も
誰でも読める。Actions が受け取るのは私有の置き場の中のものだけで、ログに出すのは数だけ。

## 2. 置き場とデータの形

### 私有の置き場

| バケット | パス | 中身 | 書くのは |
| --- | --- | --- | --- |
| `live-streaming-d3cac-shorts-preview` | `transfer/cardimport/<batch>.tar` | EC2 が上げる1本（受け取り口）。開いたら消す。**開かなくても1日で消える** | EC2（署名付き PUT URL） |
| 同上 | `transfer/cardimport/<batch>.link` | 共有リンク1行（共有リンクの回）。`album` が読み終えたら消す。**読まなくても1日で消える** | 作業箱（署名付き PUT URL） |
| 同上 | `uploads/<batch>/<sha の頭16桁>.<拡張子>` | ショートの素材（共有リンクの回の写真と動画の全部・元のまま）。**30日で消える**（録画の受け取り口と同じ決まり） | Actions（`album`） |
| 同上 | `footage/albums/<鍵>.link` | 10秒以内の素材の台帳の共有アルバムの URL（7章）。**寿命の決まりの掛からない道**。URL が残るのはここだけ | Actions（`album-keep`） |
| Firebase の既定（`…firebasestorage.app`） | `cardImport/cand/<sha>.webp` | 候補の本体。長辺1600px・webp・EXIF なし（位置情報を落とす） | Functions（`POST /cardimport/put`） |
| 同上 | `cardImport/thumb/<sha>.webp` | 一覧用。長辺400px | 同上 |

**受け取り口が Firebase の置き場でないのは、Actions がそこに1つも権限を持たないから**
（`docs/island-misses.md` #61・#283。`python/admin/_owner.py` の頭）。そこへの署名付き URL を
作っても、上げると 403 になる。Actions が `roles/storage.admin` を持っているのは
ショートの下見の非公開バケット（#938。公開アクセス防止を強制）だけなので、そこの
`transfer/`（1日で消える決まりが掛かっている。`tools/shorts/preview/gcs.py`）に受ける。
**候補の本体は Functions に頼んで置く**（キャラクターの移行と同じ道）。登録と一覧の口が
Functions から読むので、置き場は Firebase の既定のものでないといけない。

`<sha>` は**元の写真ファイルの SHA-256**（64桁）。同じ写真は何度取り込んでも同じ名前になる。

**ダウンロードの合言葉（`firebaseStorageDownloadTokens`）を付けない。** 付けると URL を
知っている人に見える。画面へは `GET /island-api/cardimport/img/<sha>` が、あやとの
ID トークンを見てから中身を返す。

### tar の中身

```
manifest.json
<sha>.webp        長辺1600px
<sha>.t.webp      長辺400px
```

`manifest.json`:

```json
{
  "batch": "2026-11-14-takeout",
  "source": "takeout",
  "range": {"from": "2024-09-11", "to": "2026-09-10"},
  "missing": [{"from": "…", "to": "…", "why": "…"}],
  "counts": {"scanned": 0, "notImage": 0, "outOfRange": 0, "exactDup": 0, "broken": 0,
             "lowQuality": 0, "irrelevant": 0, "nearDup": 0, "alreadyCard": 0,
             "pool": 0, "selected": 0, "calib": 0},
  "items": [
    {"sha": "64桁", "day": "YYYY-MM-DD", "takenAt": "ISO8601",
     "w": 1600, "h": 1200, "tw": 400, "th": 300,
     "category": "food", "score": 0.73, "group": "g0012",
     "kind": "candidate", "ambiguous": false, "reasons": ["…"]}
  ]
}
```

- `source` は `takeout` か `album`（共有リンクの回）
- `kind` は `candidate`（登録予定に並ぶ）か `calib`（認識合わせ用に1回だけ聞く）
- `day` は**写真の日。撮った土地の日付**（EXIF の撮影時刻はその土地の時刻）。
  カードの `day` はここから決まる
- `group` は「似た写真の束」。一覧で並べて比べるのに使う
- **位置（緯度経度）・ファイル名・元のパスは入れない**

### Firestore

**`islandCardImport/{sha}`** — 候補1枚。書くのは Actions（取り込み）と Functions（外す・登録）。

| 欄 | 意味 |
| --- | --- |
| `batch` | どの取り込みか |
| `day` `takenAt` `w` `h` `tw` `th` `category` `score` `group` `reasons` | manifest のまま |
| `status` | `candidate` / `calib` / `excluded` / `registering` / `registered` / `failed` / `withdrawn` |
| `calibAnswer` | 認識合わせの答え。`yes` / `no` / 無し |
| `imageId` | 登録したあとの `islandStreamEventImage` の ID |
| `error` | 失敗の理由（短い字） |
| `updatedAt` | ms |

状態の決まり:

- 取り込み（Actions）は `registered` `registering` `excluded` を**書き換えない**
  （状態だけでなく、`batch` も含めて書類に1文字も触らない）。
  同じ batch の `candidate` `calib` `failed` で、新しい manifest から消えたものは `withdrawn`
- それ以外（無い・`candidate`・`calib`・`failed`・`withdrawn`）は manifest の中身で上書きする。
  `calibAnswer` と `imageId` は残す。`failed` は `candidate` に戻る（`error` は消える）
- `excluded` ⇄ `candidate` は画面から何度でも行き来できる。だから取り込みは、
  `excluded` の書類には触らないが、**本体と一覧用は置き直す**（戻したときに要る）
- 登録は `candidate` と、`registering` のまま**10分以上たったもの**（途中で落ちた回の続き）を拾う。
  `failed` は `retryFailed: true` のときだけ拾う（直らない1枚で画面が回り続けないように）
- 取り込みは、置き場に置けなかった1枚を候補として書かない（中身の無い1枚が並ぶので）

**`islandCardImportRuns/{batch}`** — 取り込み1回の記録。次の回の期間はここから決まる
（いちばん新しい `range.to` の翌日から今日まで）。中身は manifest の `range` `missing`
`counts` `source` と、`items`（manifest の写真の数）`createdAt` `updatedAt`（取り込みが書く）、
`registeredAt` `registered`（登録の口が書く。`registered` はその回で登録済みの数）、
`job`（いちばん新しい裏の登録1回。下の表。書くのは `POST /cardimport/start` と裏の係）。

`job` の欄:

| 欄 | 意味 |
| --- | --- |
| `id` | この回の印（16字）。新しく始めるたびに変わる。古い印の続きは何もせずに終わる |
| `state` | `running` / `done` / `stopped`（積めなかった。`error` に理由） |
| `retryFailed` | 「失敗したものだけもう一度」の回か |
| `total` | 始めたときに拾えた数 |
| `done` | この回で登録できた数（作らずに直した `already` も含む） |
| `failed` | この回で落ちた数 |
| `step` | 続きの番号。積んだ続きの番号と合わない係は何もしない（同じ続きが2本走らない） |
| `uid` | 押したあやと（写真の書類の `uid` に書く）。画面には返さない |
| `startedAt` `updatedAt` `endedAt` `wakeAt` | ms。`updatedAt` は1枚ごとに進む。`wakeAt` は10分待ちの続きを積んだときの起きる時刻 |
| `error` | `stopped` の理由（短い字） |

**`islandStreamEventImage` に `importSha` を足す。** 登録した写真がどの候補から来たか。
**二重登録の止め**はこれで引く（単一の欄なので索引は要らない）。

どちらのコレクションも `firestore.rules` に書かない（＝ブラウザからは読めない・書けない）。

## 3. 口（`/island-api/cardimport/*`、全部あやとだけ）

| 口 | 何をする |
| --- | --- |
| `GET /cardimport` | 取り込みの一覧と、いちばん新しい（`?batch=` で指定した）回の候補を返す |
| `GET /cardimport/img/<sha>?s=t` | 中身（webp）。`s=t` で一覧用、無ければ本体 |
| `POST /cardimport/decide` `{shas, exclude}` | 外す／戻す |
| `POST /cardimport/calib` `{answers:[{sha, answer}]}` | 認識合わせの答え |
| `POST /cardimport/register` `{batch, max, dryRun, retryFailed}` | `dryRun` は登録の下見（画面が押す前に出す）。`dryRun` でなければ `max` 枚まで登録して、残りの数を返す（Actions の `register` が0になるまで呼ぶ。画面は使わない） |
| `POST /cardimport/start` `{batch, retryFailed}` | 裏の登録を始めて、すぐ返す（下の「裏で登録する」） |
| `GET /cardimport/job?batch=` | その回の `job`。画面が、開いているあいだだけ読む |
| `POST /cardimport/put` `{sha, cand, thumb}` | 取り込み（Actions）が候補の本体と一覧用を置く。画面は使わない |

**あやとでなければ、どの口も最初に 403。** 形の検め（sha・本文）はそのあと。
どの口も `Cache-Control: no-store`（中身だけ `private, max-age=86400`）。

入出力（中身を返す口のほかは JSON）:

| 口 | 受けるもの | 返すもの |
| --- | --- | --- |
| `GET /cardimport` | `?batch=`（無ければいちばん新しい回） | `{runs:[{batch, range, missing, counts, items, createdAt, registeredAt, registered}], batch, job, status:{状態: 数}, items:[…], more}`。`job` は `GET /cardimport/job` と同じ形。`items` の1枚は `{sha, batch, status, day, takenAt, w, h, tw, th, category, score, group, ambiguous, reasons, calibAnswer, imageId, error, updatedAt}`。`withdrawn` は `status` に数えるだけで並べない。`runs` は新しい順に30回まで |
| `GET /cardimport/img/<sha>` | `<sha>` は16進64桁（小文字）だけ。違えば 400 | webp。無ければ 404 |
| `POST /cardimport/decide` | `shas`（16進64桁を1〜400個。1つでも形が違えば 400）・`exclude`（true / false） | `{changed, skipped}`。動くのは candidate ⇄ excluded だけ |
| `POST /cardimport/calib` | `answers`（1〜400個）。`answer` は `"yes"` `"no"` か `null`（消す） | `{saved, skipped}`。書くのは `status: calib` の書類だけ |
| `POST /cardimport/register` | `batch`・`max`（1〜20、既定10）・`dryRun`・`retryFailed` | 登録: `{batch, registered, failed:[{sha, error}], remaining, results:[{sha, status, error}], already, moved, failedTotal}`。`registered` はこの呼び出しで registered になった数（同じ `importSha` の写真がもう在ったので作らずに直した `already` も含む）、`failed` はこの呼び出しで落ちた写真、`remaining` は残り（**failed は入れない**）、`moved` は拾ったあと状態が動いていて触らなかった数、`failedTotal` はその回で failed のままの数。下見（`dryRun: true`）: `{dryRun, batch, total, days:[{day, count, people}], people}`。**1バイトも書かない**。日ごとの `people` はその日の写真に当たる人数（`tipsForImage` で、同じ人は1人）、上の `people` はその和（延べ）。名前も ID も返さない |
| `POST /cardimport/start` | `batch`（取り込みの記録が無ければ 404）・`retryFailed` | `{started, job}`。`started: false` は、もう動いている `job` があったので積まなかった（`job` はその動いているもの）。積めなかったら 503 で、`job.state` は `stopped` |
| `GET /cardimport/job` | `?batch=`（形が違えば 400） | `{batch, job}`。`job` は `{id, state, retryFailed, total, done, failed, startedAt, updatedAt, endedAt, stalled}` か、まだ1回も始めていなければ `null`。`stalled` は `running` のまま15分動いていない（`wakeAt` までは数えない） |
| `POST /cardimport/put` | `sha`・`cand`（base64 の webp、1KB〜4MB）・`thumb`（base64 の webp、600KB まで） | `{ok, bytes}`。ダウンロードの合言葉は付けない |

登録は**手で貼る `POST /nordic/photos` と同じ `saveEventImage` を通す**（`role: "card"`・
写真の日・その場でカードを作る）。違うのは2つだけ:

- 1日120枚の枠（`nphoto`）を使わない。数百枚を一度に登録するため
- `importSha` を書き、先に同じ `importSha` の写真が無いかを見る。
  あれば作らずに `registered` に直す（途中で落ちて再開したときの二重登録の止め）

手で貼る口は何も渡さないので、前と1バイトも変わらない（枠を使い、`importSha` の欄を作らない）。
写真の企画は手で貼るのと同じく、その日のいちばん古い企画に付く。

### 裏で登録する（`POST /cardimport/start` と係 `cardImportRun`。[`adr/0093`](./adr/0093-card-import-register-on-server.md)）

**押したら、画面は数秒で戻り、閉じてよい。** 登録は Cloud Tasks から起きる係が回す。

1. 口は、動いている `job` が無ければ（無い・`done`・`stopped`・15分動いていない）新しい `job` を書き、
   係に1件積んで返す。動いている `job` があれば積まずにそれを返す（二重に押しても1本）
2. 係は `job` の `id` と `step` が合うときだけ働く。**3枚ずつ並べて**、1枚ずつ上の登録と同じ `registerOne` を通す
   （拾うときの取引の札と `importSha` で、同じ写真を2回登録しない）
3. **5分働いたら、`step` を1つ進めて自分の続きを積み、終わる**
4. 拾えるものが無くなったら終わり（`done`。回の `registered` `registeredAt` を書き直す）。ただし
   **10分たっていない `registering` が残っていれば**、それが10分になるころに続きを積む（途中で落ちた1枚を拾い直すため）

この回で拾うもの:

| 状態 | 拾うか |
| --- | --- |
| `candidate` | 拾う |
| `registering` | 10分たったものだけ（上と同じ） |
| `failed` | `retryFailed` の回で、**その `job` を始める前に落ちていた**ものだけ。同じ回の中で落ちた1枚は拾い直さない |
| `excluded` `calib` `registered` `withdrawn` | 拾わない（始めたあとに外したものも、拾う前なら拾わない） |

**失敗したとき:**

| 何が | どうなる |
| --- | --- |
| 1枚が登録できない（置き場に無い・日が無い・保存で落ちた） | その1枚は `failed`（`error` に理由）。`job.failed` が1つ増え、残りを続ける。画面は終わったあとに、その写真と「失敗したものだけもう一度」を出す |
| 係が途中で落ちた・時間切れ | Cloud Tasks が同じ続きをやり直す（5回まで。間隔30秒から）。`registering` のまま残った1枚は10分たってから拾い直す |
| やり直しも尽きた | `job` は `running` のまま動かなくなる。15分たつと `stalled`。画面は「止まっています」と「つづきから」（新しい `job` を始める） |
| 係に積めなかった | 口は 503。`job.state` は `stopped`。画面は「始められませんでした」ともう一度押す道 |

係の決まり: us-central1・512MiB・1本の時間の上限 600秒・キューは同時に2本まで・やり直し5回。
係を呼べるのは島の口と同じサービスアカウント（既定の Compute のサービスアカウント）だけ。

**本番で見届ける**のは `run_admin_script.yml` の `card_import_start`（あやとの札で同じ口を叩く。既定は下見で何も書かない）。
いちばん危なくないのは、もう全部登録した回に `{"batch": "<回>", "expect": 0, "apply": true}`（0枚の空打ち）。
下見の数が `expect` と合わなければ始めないので、外すのを待っている回を間違えて登録しない。

### Actions 側（`.github/workflows/card_import.yml`、workflow_dispatch だけ）

本体は `python/card_import_actions.py`。**ログ・summary・成果物に写真も URL も出さない**（数と sha と日付の範囲だけ）。

| mode | 何をする |
| --- | --- |
| `url` | 受け取り口への署名付き PUT URL（1時間）を1本作り、依頼の公開鍵で包んで作業枝 `shorts/.work/cardimport/<nonce>/` に置く（`tools/shorts/ingest/seal.py` の形） |
| `url-link` | 同じことを、共有リンク1行の受け取り口（`<batch>.link`）に |
| `album` | 受け取り口のリンクを読み（`::add-mask::` で伏せる）、写真と動画を落とす。写真は `scan` → `select`（認識合わせなし）→ `pack` → `ingest` と同じ検めと状態の決まりで候補にする。全部を素材の置き場に置き、目録（7章）を作業枝に平文で、一覧画を封をして置く。リンクを消す |
| `footage` | `album` から候補づくりを抜いたもの。落として、全部を素材の置き場に置き、目録と一覧画を `album` と同じ形で返す。**`/cards/import` には1枚も書かない**（7章の「素材だけの回」） |
| `footage-take` | `footage` の目録の素材を、撮影の素材の ID に載せる（音なしの作業用を `footage/<sha256>` へ・台帳の行を作業枝の `shorts/footage/<回>.take.json` へ。名指した素材だけ音を残した窓も。7章） |
| `album-keep` | 受け取り口の「鍵 URL」の行を読み（URL は `::add-mask::` で伏せる）、1冊ずつ頁を開いて数え、`footage/albums/<鍵>.link` に覚える。返すのは鍵ごとの本数だけ（7章の「素材の台帳」） |
| `footage-need` | 素材の台帳の、使うと決めた1本だけを、覚えたアルバムから落として `footage/<sha256>` に載せる。行は `footage-take` と同じ形で返す。取れなかったものは理由つきで返し、ほかは止めない（7章の「素材の台帳」） |
| `ingest` | tar を開いて検める（ふつうのファイルだけ・名前は `manifest.json` `<sha>.webp` `<sha>.t.webp` だけ・中身が webp・大きさ・day が日付・kind・位置や名前の欄が無い・manifest と tar の写真が一致）。1つでも外れたら回ごと断って何も書かない。通れば本体と一覧用を Functions に置かせ、状態の決まりに沿って Firestore に書き、tar を消す。置けなかった1枚があれば tar を残して赤く終わる |
| `labels` | `{sha: "yes"\|"no"\|"excluded"}` を job summary に出す（`batch` を空にすれば全部の回） |
| `status` | 回ごとの範囲・選んだ数・状態の内訳を job summary に表で出す |

共有リンクの回は1コマンド（受け取り口にリンクを上げる → `album` を起こす → 封を開く）:

```bash
python3 python/card_import_album.py --batch 2026-12-02-album --link-file <スクラッチパッド>/link.txt --out <スクラッチパッド>/album
```

作業箱から URL をもらうのは1コマンド（Actions を起こす → 待つ → 開く → 作業枝の暗号文を下ろす）。
標準出力には URL だけが出る:

```bash
curl --fail -T batch.tar "$(python3 python/card_import_url.py --batch 2026-11-14-takeout)"
```

秘密鍵はリポジトリの外の一時の場所にだけ作り、終わったら消す。結果を置く枝は
`claude/card-import-inbox`（無ければ Actions が作る）。見張りは
`python/card_import_actions_selftest.py`・`python/card_import_album_selftest.py`（共有リンク）と
`functions/selftest/card_import_selftest.mjs`。

## 4. 選びかた

設定は `python/card_import/config.json`。閾値を変えるときは、ここだけを触る。

1. **機械で落とす**: 読めない・小さすぎる・期間の外・完全重複（SHA-256）・
   スクリーンショット／書類／レシート／画面の写真・ひどいブレ／暗さ／白飛び
2. **似た写真をまとめる**: pHash と CLIP の近さで束ね、束の中で質のいちばん良いものを残す。
   **構図や中身が違えば、同じ場所でも残す**
3. **すでにカードになっている写真を落とす**: 公開の `GET /nordic/photos` の写真と比べる
4. **日ごとに配る**: 1日に出す枚数は、その日の良い写真の数で緩やかに増やす（上限あり）。
   同じ日の中では、種類（食事・街並み・自然・宿…）と見た目がばらけるように選ぶ。
   **固定の総数は決めない**
5. **あいまいなものだけ、まとめて見る**: 点が境目にあるものだけ番号付きの一覧画にして
   1回で見る（全部を1枚ずつ見ない）
6. **認識合わせ（最初の1回）**: 採りそう・迷う・落としそうを混ぜた24枚を、
   `/cards/import` で「入れる／入れない」で答えてもらう。答えは `islandCardImport` に
   残り、次の回からも選びかたに効く（似た写真の答えに寄せる）

人の写った写真は落とさない（旅の写真の大事な一部）。ただし**書類・画面・番号の写った
もの**は落とす。迷ったら候補に残す——最後に外せるから。

### 共有リンクの回（B。2026-12-02 から）

**全部登録する。見直さない。** 共有のアルバムは、あやとが選んで入れたものなので、運営が一覧画を見て確かめる段も、あやとが外す段も置かない
（あやと 2026-12-30「渡してる素材の中の画像の分を全部入れるだけで大丈夫」。決定の記録 0157。それまでは「要らないものは自分で外す」。2026-12-02・#1551）。
機械が落とすのは次の表だけで、トークンは使わない。登録は `card_import.yml` の `register-dry` → `register`（枚数が候補の数と合うときだけ）。

| 落とすもの | 決め |
| --- | --- |
| 壊れた写真 | 1 と同じ |
| 撮った時刻が無い・期間の外 | 1 と同じ（期間はアルバムの日の前後1日） |
| 画面の画（スクショ・書類・レシート・画面の写真・カメラの機種が無い画） | 1 と同じ |
| まったく同じ写真 | 同じバイトは1枚。中身が同じで書き出しだけ違うもの（pHash が同じ・CLIP 0.995 以上）も1枚。**迷う近さは残す** |
| もうカードになっている写真 | pHash 2 以内か CLIP 0.99 以上だけ（同じ写真の縮めたものだけを当てる） |

**落とさないもの**: ブレ・暗さ・白飛び・小ささ（質）、似ているが別の写真、1日の枚数（上限を置かない）。
候補は全部 `candidate` で書き、そのまま登録する。登録のあとに要らないと言われた写真は、カードの側で1枚ずつ引っ込める。
あやとが前に外した写真（`excluded`）は、同じ写真なら出し直しても外したまま（2章の状態の決まり）。
値は `config.json` の `album`（`album` のときだけ重ねる）。Takeout の回は今のまま（上の1〜6）。

## 5. 消しかた

- **Google フォトの元は、どの段でも消さない**
- EC2 に落とした Takeout の zip は、読み終わったら消す（ディスクが 29GB しかない）
- Takeout は**ドライブ届け**にする（メールのリンク届けは、落とすたびにパスワードを聞き直される）。
  ドライブに置かれた zip は、登録が済んだら消す（あやとのドライブを 約36GB 使うため）
- `cardImport/inbox/` の tar は開いたら消す
- `cardImport/cand` `thumb` は、登録しなかった回の候補を次の回の取り込みで片づける
  （登録したものは `nordic/photos/` に別に置かれる）
- 共有リンク（`transfer/cardimport/<batch>.link`）は `album` が読み終えたら消す。共有リンクそのもの
  （アルバム）は、あやとのもの。こちらからは消さない・共有を止めない
- ショートの素材（`uploads/<batch>/`）は30日で消える。目録は作業枝に残る（中身が無くなったら「消えた」と読む）

## 6. 回しかた

`/import-ayatojima-cards`（`.claude/skills/import-ayatojima-cards/SKILL.md`）。毎週の共有リンクの回は `python/card_week.py` の3つ（`start`・`finish`・`report`）で回し、
長くさかのぼる Takeout の回だけ `references/takeout.md` を開く。見張りは `python/card_week_selftest.py`。

## 7. ショートの素材（共有リンクの回）

共有リンクで来た**写真と動画の全部**は、ショートの素材にしてよい（あやと 2026-12-02。#1551）。
カードの候補になったかどうかに関わらず置く。

- **中身は非公開の置き場だけ**（2章の `uploads/<batch>/`、30日）。リポジトリ・issue・ログに写真も動画も置かない
- **目録は作業枝 `claude/card-import-inbox` の `shorts/footage/<batch>.md`（と `.json`）に平文で置く。**
  ショートの担当は**目録だけを読んで**使う素材を選ぶ。中身はランナーの中で `gs://` の道から読む
- 一覧画（番号つき。顔が写る）は封をして作業箱に返す。目録の番号と同じ

目録の1行（`python/card_import/footage.py`。欄は次のものだけ）:

| 欄 | 中身 |
| --- | --- |
| `n` | アルバムの中の並び（一覧画の番号と同じ） |
| `kind` | `photo` / `video` |
| `sha` | 元のファイルの SHA-256 |
| `takenAt` | 撮った時刻（その土地の時刻と時差） |
| `duration` | 動画の長さ（秒） |
| `w` `h` | 縦横（動画は回転を反映） |
| `what` | 何が写っているか1行。CLIP の文の当て（料理・クリスマスマーケット・猫・街並み・夜の街…）の上位を `・` でつなぐ。**人を名前で書かない**。場所の名前は書かない（位置が来ないので。どの街かは日付で旅程から引く） |
| `object` | 置き場の道（`uploads/<batch>/…`） |
| `card` | カードの候補になった写真に `候補` |

**位置・元のファイル名・URL・リンクは入れない。**

### 素材だけの回（ショートの原稿に貼られたリンク）

ショートの原稿の issue にあやとが貼った共有リンク（場面ごとの素材。古い旅の写真が多い）は、
**素材だけ**にする（mode `footage`）。カードの候補にすると、古い旅の写真が `/cards/import` の週の流れに混ざるため（[`adr/0041`](./adr/0041-footage-only-share-links.md)）。
回の名前は `<日付>-<企画>[-<場面>]`（例 `2026-12-02-nightlife-club`）。目録と一覧画は `album` と同じ形・同じ置き場:

```bash
python3 python/card_import_album.py --footage-only --batch 2026-12-02-zekkei \
    --link-file <スクラッチパッド>/zekkei.link --out <スクラッチパッド>/zekkei
```

書き出しで使うときは、目録の素材を**撮影の素材の ID に載せる**（mode `footage-take`。`python3 tools/shorts/footage/footage.py take --batch <回> [--audio <置き場の頭16字>]`）。Actions が1本ずつ落として音なしの作業用（`footage.py` の pull と同じ組）を私有の置き場 `footage/<sha256>` に置き、台帳（`shorts/footage/index.json`）の行を返す。作業箱には何も落とさない。音を残すのは名指した素材だけで、音つきの窓（`index.json` つき mp4）として渡す。（[`adr/0042`](./adr/0042-footage-take.md)）

### 素材の台帳（10秒以内の動画。`shorts/footage/library/`）

Google フォトの2024年9月以降の**10秒以内（10.5秒まで）の動画**に、国・街・関係する配信・写っている物のタグを付けた台帳
（あやと 2026-12-24。#1985。[`adr/0133`](./adr/0133-footage-library.md)）。ショートの素材は、まずここから引く。

- **リポジトリに置くのは台帳だけ。動画は Google フォトの共有アルバムに在るまま**にし、使うと決めた1本だけを `footage-need` で私有の置き場に写す
- 台帳は撮った月ごとの `shorts/footage/library/<YYYY-MM>.json`。1行1本。**公開してよい欄だけ**（下の表）
- **個人的な動画は行を作らない。** 月ごとの件数（`private`。回の名前 → 件数）だけを残す。何を個人的とするかの表は `tools/shorts/footage/tag_prompt.md`。迷ったら個人的に倒し、あやとが見て戻す
- Google の写真の鍵・URL・元のファイル名・位置・視聴者さんの名前は書かない（`library.py check` が落とす）
- タグの語の表は `tools/shorts/footage/vocab.json` の1か所。1本に統制語を1つ以上、固有の名前（料理・名所）は自由語で足す
- 同じ ID の行は、流し直しても上書きしない。直すときは台帳の行を直す

| 欄 | 中身 |
| --- | --- |
| `id` | Google の写真の鍵の sha256 の頭9桁に `f`。毎週の回の素材は `footage-take` の ID と同じ（中身の sha256 から） |
| `taken` `sec` `w` `h` | 撮った時刻（その土地の時刻と時差）・長さ・縦横 |
| `country` `city` | 国と街。根拠は配信の場所・滞在の表・画に写る字。街は分かるときだけ |
| `stream` | 配信の最中なら `video` と `at`（何分目）、外なら前後36時間の配信 `prev` `next` |
| `tags` `desc` `shot` | タグ・1行（60字まで。人の名前を書かない）・撮りかた |
| `quality` `hook` | 画の質（1〜5）・出だし3秒に置ける強さ（0〜3） |
| `album` | 共有アルバムの鍵（`gp-<月>-<何冊目>`）か、毎週の回の名前。**URL ではない** |

**同じ動画でも、共有アルバムの中の鍵はライブラリの鍵と違う**（2026-12-24 に `index.json` の78本で測って、ID の一致は0本・撮った秒と長さは78本とも一致）。
だから台帳とアルバムは ID ではなく、**撮った時刻（秒）と長さ（±0.15秒）**で結ぶ。
同じ秒に2本在るとき（一覧に25組）は、長さが 0.15秒より違えば別の動画として両方載せ、取り込むときは長さのいちばん近いほうを取る。
0.15秒以内なら同じ動画（2回上げたもの・切り直した写し）とみて縦横の大きいほうの1本だけを載せ、どちらかが個人的なら両方載せない。

アルバムは1冊290本まで（頁に埋まるのは300ほど。それより多いと回ごと断る）。割りは `library.py albums` が決め、個人的な動画は入らない。
共有リンクは `library.py album-put` が受け取り口 → `album-keep` の順で私有の置き場に覚えさせる。リポジトリ・ログ・issue には出さない。

毎週の共有リンクの回は、目録の10秒以内の動画に同じ形でタグを付けて足す（`/import-ayatojima-cards` の W章）。使いかたは `tools/shorts/footage/README.md`。

### カードの写真の台帳（`site/content/cardPhotos/`）

あやと島カードの写真に、何が写っているか・何に使えるかのタグを付けた台帳（あやと 2026-12-25「ゲームとかで使うときでも、
タグ付けされてたら引用しやすい」。[`adr/0134`](./adr/0134-card-photo-tags.md)）。ゲーム・記事・ショートで写真が要るときは、まずここから引く。

- **写真の持ち主は Firestore（`islandStreamEventImage`）のまま。** 台帳は写真の id で指し、画像も URL も持たない
- 撮った月ごとの `site/content/cardPhotos/<YYYY-MM>.json`。1行1枚。公開してよい欄だけ（下の表）
- 語の表は動画の台帳と同じ `tools/shorts/footage/vocab.json`（写真だけの欄は `photo`）。1枚に統制語を1つ以上
- 視聴者さんの名前・カードの持ち主・番号・URL は書かない（`card_photos.py check` が落とす）
- 同じ写真の行は、流し直しても上書きしない。直すときは台帳の行を直す

| 欄 | 中身 |
| --- | --- |
| `id` `day` `w` `h` | 写真の id（`islandStreamEventImage` の書類の id）・撮った日・縦横 |
| `country` `city` `place` | 国・街・名所や店の名前。確かなときだけ |
| `dish` | 料理・飲みもの・菓子の名前 |
| `tags` `desc` `shot` | タグ・1行（60字まで）・撮りかた |
| `quality` | 画の質（1〜5） |
| `time` `color` `mood` | 時間帯・目に残る色・雰囲気 |
| `people` | 人の写りかた（なし・本人・本人と人・人が主役・通りすがり） |
| `use` | 使いどころ（名所・料理・動物・乗り物・品・店・催し・背景・表紙・思い出） |
| `check` | `true` なら、使う前に人が見る（ほかの人の顔・番号が読めるなど）。理由は書かない |

道具は `tools/shorts/footage/card_photos.py`（`find` で引く・`todo` でまだの枚数・`sheets` → `build` で足す）。使いかたは `tools/shorts/footage/README.md`。
