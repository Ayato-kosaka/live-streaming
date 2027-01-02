# あやと島 — データ設計

種別: 台帳

**この文書は「いま、本番がどうなっているか」だけを書く。**
なぜそう決めたか・何に躓いたかは [`island-db-notes.md`](./island-db-notes.md)、
口（API）の一覧は [`island-api.md`](./island-api.md) にある。

置き場は4つ。**BigQuery**（配信とコメントの原本）、**Firestore**（島の状態と、
みんなが書いたもの）、**Git**（人が書いたコンテンツと、機械が焼いたもの）、
**Cloud Storage**（旅の写真の実体）。

読む順は上から。急ぐなら **1章の絵**と **3章の表**だけで全体像になる。

---

## 1. 全体像

### 1.1 島ぜんぶ（粗く）

```mermaid
erDiagram
    videos                 ||--o{ chat_messages          : "video_id"
    videos                 ||--o{ islandTips             : "videoId"
    chat_messages          ||--o| islandTips             : "スパチャ1件が台帳1行に"
    doneru_donations       ||--o| islandTips             : "寄付1件が台帳1行に"

    islandChannels         ||--o{ chat_messages          : "author_channel_id"
    islandChannels         ||--o{ islandTips             : "channelId"
    islandChannels         ||--o{ islandCards            : "channelId"
    islandChannels         |o--o| islandUsers            : "channelId"
    islandDonors           ||--o{ doneru_donations       : "viewer_pk"
    islandDonors           |o--o| islandChannels         : "どねIDをチャンネルに結ぶ"

    islandStreamEvent      |o--o{ islandStreamEventImage : "streamEventId（空でよい）"
    islandStreamEvent      |o--o| plans_ts               : "planId"
    islandStreamEventImage ||--o{ islandCards            : "streamEventImageId"
    islandTips             ||--o{ islandCards            : "誰に配るかを決める（IDは残らない）"
    islandStreamEventImage ||--|| storage_photos         : "storagePath"

    themes_ts              ||--o{ islandNotes            : "theme"
    islandNotes            ||--o{ islandHearts           : "note"
    islandNotes            ||--o| storage_photos         : "pic（2枚。開くほうと板に並ぶほう）"

    islandPolls            ||--o{ islandPollVotes        : "pollId"
```

読み方: **左が「1」、右が「多」。** 名前で置き場が分かる。
**`snake_case` は BigQuery**（`videos` `chat_messages` `doneru_donations`）、
**`islandXxx` は Firestore**、`plans_ts` `themes_ts` は Git
（`site/content/projects.ts` / `themes.ts`）、`storage_photos` は Cloud Storage。

**カードは、写真と投げ銭の掛け算でできる。** 1枚の写真に対して、**その写真の日**に
投げ銭した人ぶんカードができる。だから `islandCards` に矢印が2本入っている。
**その日の出来事は軸ではない**（1.3）ので、`islandStreamEvent` からは矢印が来ていない。

**台帳からの矢印は、鍵ではない。** カードは台帳のIDを1つも持たない——残るのは
`earnedAt` と `nameSnapshot` だけで、元の投げ銭には戻れない。だから台帳の行を
消してもカードは消えない（消す道は、画像を付け替えるか消したときの作り直しだけ）。
矢印は「誰に配るかを、そのとき台帳が決めた」という意味。

### 1.2 配信とコメント（BigQuery）

```mermaid
erDiagram
    videos {
        STRING video_id PK "YouTube の動画ID"
        STRING status "PENDING WAITING SUCCEEDED FAILED SKIPPED"
        TIMESTAMP first_seen_at "見つけた時刻。7日の起点"
        TIMESTAMP actual_start_time "配信が始まった時刻。NULL がある"
        STRING title "NULL がある"
    }
    chat_messages {
        STRING video_id PK "どの配信か"
        STRING event_id PK "video_id と合わせて一意"
        STRING event_type "TEXT PAID MEMBERSHIP SYSTEM"
        TIMESTAMP published_at "書き込まれた時刻。日付でパーティション"
        STRING author_channel_id "人の同一性はこれ。NULL がある"
        STRING message_text "本文"
    }
    doneru_donations {
        STRING donation_id PK "Doneru 側のID"
        TIMESTAMP donated_at "出された時刻"
        NUMERIC amount "視聴者が払った額"
        NUMERIC settlement_amount "手数料を引いた額"
        STRING viewer_pk "人の同一性はこれ"
        STRING status "振込完了 振込待ち"
    }
    doneru_ingest_runs {
        STRING run_id PK "いつの実行か"
        TIMESTAMP ran_at "走った時刻"
        STRING outcome "ok session_expired error"
        INT64 donations "入れた件数"
    }
    videos ||--o{ chat_messages : "video_id"
```

`doneru_donations` と `doneru_ingest_runs` は**互いに親子ではない。**
片方は寄付、もう片方は「取りに行った記録」で、寄付が0件の実行も残る。

### 1.3 その日の出来事・写真・カード

```mermaid
erDiagram
    islandStreamEvent {
        string id PK "決め打ちのIDと自動IDが混在"
        string title "題"
        string date "YYYY-MM-DD"
        string planId "Git 側の企画の slug。結ぶと1対1"
        string source "種入れの出どころ"
        string_array videoIds "この出来事のものだと決めた配信"
    }
    islandStreamEventImage {
        string id PK "書類IDは移行の前後で変えない"
        string streamEventId FK "空でよい。企画の無い日にも貼れる"
        string role "card gallery cover"
        string storagePath "Cloud Storage の道"
        string day "YYYY-MM-DD。カードの軸はここ"
        string_array videoIds "この写真はこの配信のもの。0時またぎ"
    }
    islandCards {
        string id PK "画像のID__チャンネルID"
        string channelId FK "もらった人"
        string streamEventImageId FK "どの画像か"
        string streamEventId FK "どの企画か。空のこともある"
        string day "写真の日。1枚の写真から出たぶんは全部同じ"
        number earnedAt "もらった時刻（投げ銭の時刻）"
        number x "0..1。置き方"
        number y "0..1。足元の高さ"
    }
    islandTips {
        string id PK "sourceEventId の SHA-1 の頭32文字"
        string sourceEventId "yt:videoId:eventId か doneru:donationId"
        string source "youtube_superchat doneru"
        string channelId FK "紐付いていなければ null"
        string day "投げた瞬間の日本時間。生の日"
        number videoStartedAt "配信が始まった時刻。配信日はこれで決まる"
        number amount "外に出さない"
    }
    islandStreamEvent      |o--o{ islandStreamEventImage : "streamEventId（空でよい）"
    islandStreamEventImage ||--o{ islandCards            : "streamEventImageId"
    islandTips             ||--o{ islandCards            : "その写真の日に出した人ぶん"
```

**カードの軸は写真の日**（2026-10-01・[`island-card-rfc.md`](./island-card-rfc.md) 7章）。
出来事は「その写真はこの日のこの出来事のもの」という札で、**付いていなくてもカードはできる。**
前は企画（いまの出来事）が軸で、企画の立っていない日は写真を貼ってもカードが0枚だった
（本番で11日間そうなっていた）。

日付は2本あって、別々に決まる。

| | 上から順に、決まったところで止まる |
| --- | --- |
| 写真の日 | `islandStreamEventImage.day` →（付いている出来事の `date`）→ 貼った時刻 |
| 投げ銭の日 | `islandTips.videoStartedAt` → `islandTips.day` → 投げた時刻 |

当たり方は2つあって、**両方を足す**（片方で打ち切らない）。

1. 写真の日と、投げ銭の日が同じ
2. 投げ銭の `videoId` が、**写真の** `videoIds`（空なら、その写真が付いている
   出来事の `videoIds`）に入っている

**出来事と配信は N:N。** 1本の配信に出来事が何本も乗る（9月11日は「北欧旅の出発日」
「海外出発二周年」「ジョージアバイバイ」の3本）。だから
「`videoId` → その配信の出来事」を**1本に決めない。** ただし**カードの枚数には
効かない**——枚数を決めるのはその日の写真の枚数。

仕様の正本は [`island-cards.md`](./island-cards.md) 2章。**当たり方の決めは
あちらに1か所だけ書く。**

---

## 2. 用語 — 読み違えると事故になるもの

### 2.1 人を指すもの が4つある

| 名前 | 何 | どこで使う | 混ぜるとどうなるか |
| --- | --- | --- | --- |
| `channelId` / `author_channel_id` | YouTube のチャンネルID（`UC…`） | `chat_messages` `islandChannels` `islandTips` `islandCards` | **人の同一性はこれ。** 表示名で数えると同じ人が増える |
| `uid` | Firebase のログインID | `islandUsers` `islandHere` `islandHearts` | ログインした人にしか無い |
| `cid` | 端末ID（`crypto.randomUUID()`・36文字） | `islandNotes` `islandRate` `islandHearts`（`islandStreamEvent` には、採らなかった提案の古い行にだけ残る） | 連投と1人1回を数える印。画面に返してはいけない |
| `viewer_pk` / `viewerPk` | どねID（Doneru の中の人の識別子） | `doneru_donations` `islandDonors` `islandTips` | Doneru 側でしか通じない。`islandDonors` で `channelId` に結ぶ |

**`cid` には強さが2段ある。** 鍵として使うときは長さで縛る（`isStrongCid`）。
8文字でも通る `isCid` は連投を数えるためのもので、**そのままでは鍵に使わない。**

### 2.2 `video_id` と `videoId` は同じものだが、綴りが場所で違う

| 綴り | どこ |
| --- | --- |
| `video_id` | BigQuery の全部。**`island/state.stats.latest[]` も**（BigQuery の struct をそのまま焼いているため） |
| `videoId` | Firestore の `islandTips` `streamChatMessages` `streamChatRuns`、`islandStreamEvent.videoIds[]` |

`stats.latest[]` を `videoId` で読むと `undefined` になる。
（`site/lib/api.ts` の `IslandStats` に、この経緯ごと注記がある）

### 2.3 「1日」の切り方が3つある

| 切り方 | 境目 | どこで |
| --- | --- | --- |
| **日本時間の0時** | JST 00:00 | 投げ銭を切る生の日（`islandTips.day` / `islandChannels.days` / `island/state.stats`） |
| **UTC**（＝JST 朝9時） | JST 09:00 | 出席の数え方（`python/build_residents.py`）と、口の1日の上限（`islandRate`・`today()`） |
| **配信の一晩** | **配信が始まった日**（`islandTips.videoStartedAt`）。足りないぶんは人が決める | カードの当たり（`tipDay` / `tip_day`）。配信が2本に割れた晩は、後半の動画IDを**写真**の `videoIds`（空なら企画の `videoIds`）に足す |

**カードが見るのは3つめ。** 生の `day`（1つめ）ではない——22時に始まった配信に
0時すぎに投げてくれた人が、同じ配信なのに翌日へ落ちるため
（[`island-cards.md`](./island-cards.md) 2章）。

**UTC で切るのは、22時開始の枠と0時をまたいだ続きを1日にまとめるため。**
JST で切ると夜中に1日が割れて、連投制限も訪問者数も半分になる。
**JST 0時で切るのは、投げ銭を「その日の配信のもの」として人が読むため。**
どちらも正しく、**用途が違う。混ぜない。**

### 2.4 `photo` と キャラクター は別物

| | 何 | どこが正 |
| --- | --- | --- |
| キャラクター | カードや島に乗る絵（ひめひめさんのハリネズミ） | **Firestore の `islandCharacter`**（元はあやとのスプレッドシート。`site/content/residents.ts` に焼いてある） |
| プロフィール写真 | YouTube のアイコン | `islandChannels.photo` / `islandUsers.photo` |

キャラクターの割り当てはあやとが決めたもので、**YouTube を更新しても
変わらないのが正しい。** `photo` はマイページのアイコンが古くならないようにするもの。
**本人にキャラクターを選ばせる口は無い**（他人の絵を自分のものにできてしまう）。

#### 誰の絵かは、`channelId` で引く（#429 の A・2026-09-16）

**引く順は1つに決まっている。** 引くところは `functions/src/cards.ts` の
`pickIcon`（カードと `/nordic/photos`）と `python/build_residents.py` の
`link`（島を歩く人）で、**どちらも同じ順**。

| 順 | 何で引くか | 誰に効くか |
| --- | --- | --- |
| 1 | `islandCharacter.channelId` ＝ カードの `channelId` | 102人中 **84人**（2026-09-17。`character_days_probe`。かぶり0件） |
| 2 | `islandCards.nameSnapshot`（投げたときの名乗り）→ `islandCharacter.lookupKeys` | 1で当たらなかった人の**受け皿** |

**名乗りを先に見ない。** 名前は変わるが `channelId` は変わらないので、
名乗りを先に見ると**本人が YouTube や Doneru で打った字で絵が決まる**——
「選ばせる口は無い」と書いてあるその口が、そこに開く。実際、名前を変えた日と
Doneru の表示名にタイポがあった日に、カードから絵が消えていた。

**同じ `channelId` が2人のキャラクターに付いていたら、どちらも当てない。**
名乗りへも落とさない（落とすと、結局2人のうち片方の絵が乗る）。
`lookupKeys` の鍵が2人に付いているときと同じ決め方。

#### 名乗りで引くほうは、**YouTube の「しっぽ」**で外れる（#135・2026-09-17）

図鑑の `channelName` は**ハンドル**（`@…`）で入っていて、引き当ては
**完全一致**（`islandCharacter.ts` の `findBy`、`cards.ts` の `iconsOf`、
`app/alertbox/matching.utils.ts`）。ところが**人が打つのはハンドルの
人の部分だけ**で、YouTube が付けたしっぽ（`-r9z` `1234`）までは打たない。

**打っても当たらない。** 当たらないと、配信の画面に絵が出ないし、
カードにも乗らない。

しっぽの形は BigQuery の `chat_messages.author_name`（**ぜんぶハンドル。
2,335通り**）を数えて決めた。落とすのは**この3つだけ**で、規則は
`python/name_tail.py` にある。

| 形 | 2,335通り中 | 何か |
| --- | --- | --- |
| `-` ＋ 3字（英小文字と数字が**両方**混じる） | 638 | YouTube が付けた |
| `-` ＋ 5字（同上） | 132 | YouTube が付けた |
| 数字ちょうど4桁（西暦に見えるものを除く） | 301 | YouTube が付けた |
| `-` ＋ **英字だけ**（`-chan` のような呼び方） | 14 | **本人の字。落とさない** |

**落としたあとが4字未満のものは作らない。** 実測で、しっぽ付き 1,069件の
うち 285件がそうなる（151件は2字未満）。「あお」のような字は別の誰かの
名乗りと普通にかぶるので、**引ける字を増やしたぶんだけ人違いが増える。**

落とした形を足すのは `python/admin/tail_alias.py`（既定は下見）。
**足すのは `aliases` だけで、`channelKeys` には触らない**——あちらは
スパチャの取り違えを減らすためにわざと狭くしてある。
口が `lookupKeys` を焼き直し、OBS は生の `aliases` を見るので、
**同じ1回で口と配信の両方が直る。**

#### ドネルが送ってくるのは、しっぽを落とした形ではなく**チャンネル名**（#147・2026-09-18）

上のしっぽ落とし（`tail_alias.py`）では当たらない人がいた。
**ドネルは投げ銭の名乗りに、その人の「表示名」を初期値として入れてくる。**
ハンドルでもなければ、ハンドルからしっぽを落とした形でもない。

    ドネル → findBy("lookupKeys", …)      array-contains ＝ **完全一致**
    normKey は空白を残す（/\s+/g → " "）  「◯◯ v」≠「◯◯v」

空白を無視する突き合わせは **OBS（`app/alertbox/matching.utils.ts`）にしか無い。**
だから**チャンネル名そのもの**を `aliases` に足す（`python/admin/channel_alias.py`）。
図鑑の `channelId` から YouTube を引いて字を取る——**鍵は使わない。**
名乗らない側から feed（668バイト）を引き、駄目なときだけ頁（807KB）へ落ちる。

足すのは `aliases` だけで、`channelKeys` には触らない。
**ぶつかったら、どちらにも足さない**（足した鍵が他の人のもの／2人が同じ字に
なる／ハンドルと同じ字）。`normKey` は広げない——広げると全員の鍵が変わって、
取り違えが増える。

**これは毎晩ひとりでに走る。** `.github/workflows/channel_alias_nightly.yml`
（`Fetch Doneru Donations` の完了に繋いである。cron `45 1 * * *` は保険）。
1回押して終わりにすると、**図鑑に新しく入る人**（`channelName` はハンドル）と
**チャンネル名を変えた人**が、翌日からドネルで引けなくなる。
しかも**赤くならない**——配信の画面にその人の絵が出ないだけ。

繋ぎとその既定（毎晩ぶんは下見にしない）を見張るのは
`python/channel_alias_nightly_selftest.py`。**繋ぎ先のワークフロー名は
字で突き合わせている**ので、あちらの `name:` を変えると PR の時点で赤くなる。

**足したあとは、同じ run の中で `python/admin/name_clash.py` が数える。**
上のぶつかり検査は `normKey`（空白も記号も**残す**）だけで、配信に映る OBS は
Collator に落ちて**空白・記号・かな・濁点・小書きかな**まで潰す。つまり
**`normKey` では別物、OBS では同じ字**という呼び名を、毎晩の仕組みが
いつか足しえる——そうなると**投げ銭した人と違う人の絵が配信に出る。**
終了コード **1（見つかった）も 2（数えられていない）も赤**にしてある。
誰も見ていない時間に走るので、赤以外に気づく道が無い。
**下見（`dry_run: true`）の回でも回る**（1バイトも書かない回でも、
いまの図鑑がぶつかっているかは知りたい）。

毎晩ぶんは `{"attribute": false}` で回している。**今日ぶんの切り分けは
YouTube を100人ぶん引き直す**ので、すぐ前の `channel_alias` に続けてもう1周すると
締め出し（`BLIND`）が増える。切り分けまで見たいときは `run_admin_script` から
`name_clash` を `{}` で押す。

**名前を出す条件は、これとは別。** 絵が乗っても名前は出ない。
名前が出るのは「**投げたときの名乗りで身元が分かって**、かつ本人が島に名前を
出してよいと言った」ときだけで、そこは `channelId` で引くようになっても
1人も増えていない。

> **`channelId` で引くと、Doneru に別名で投げた人の絵も公開の面に出る。**
> どねID がチャンネルに結んである人は、別名で投げても `channelId` が入るため。
> 2026-09-15 の「みんなが見える場所では匿名性を守りたい」を受けて絵を名乗り
> だけで決めていたのが前の版で、#429 の A はそれを「絵は動かないほうがよい」で
> 上書きしている。**同じ1つの欄の裏表で、両方は立たない。**

#### 新しく作る人には、**作った瞬間に入る**（#155・2026-09-18）

上の毎晩の繋ぎは「あとで追いつく」であって「作ったら入る」ではない。
**画面から作った人は、その日のあいだドネルから引けない。**
しかも繋ぎは `channelId` から引くので、**画面から作ると `channelId` が
入らない**（本番で103人中19人が空。#441）人は、翌日になっても対象に
入らない——**永久に入らない。** 穴は2段だった。

だから口（`POST /island-api/characters/{id}`）が、**書く前に引く。**

| 打たれた字 | どこを引くか | 何が入るか |
| --- | --- | --- |
| ハンドル（`@…`） | `https://www.youtube.com/@…` の頁 | `og:title` → `aliases` ／ `rel="canonical"` → `channelId` |
| チャンネルID（`UC…`） | `feeds/videos.xml?channel_id=…`（668バイト） | `<title>` → `aliases` ／ 打たれた字 → `channelId` |
| ふつうの表示名 | **引かない**（もう入っている） | — |

決めごとは `channel_alias.py` と同じで、**足すのは `aliases` だけ。
`channelKeys` には触らない。** `channelId` は**空のときだけ**入れ、
すでに入っている書類にも、**すでに誰かに付いているIDにも触らない**
（`characters_link.py` と同じ。同じIDが2人に付くと、カードの絵が入れ替わる）。

**引けなくても、作成は通す。** 人が作れなくなるほうが困る。ただし
黙って通さない——返事に理由が入り、画面に「表示名は入れられませんでした」
が出る（`docs/island-api.md` の `named`）。

ハンドルの頁は本番で 1.69MB あるが、表示名もIDも **757KB 目まで**に
居るので、**そろったところで受け取りをやめる**（実測 350ms）。
`channelTitleFor`（どの `channelName` で引けたか）を書類に残して、
同じ字で2度引かない——画面は絵を1枚ずつ送ってくるので、1回の保存で
口を2回も3回も叩く。**引けなかった回は印を付けない**ので、次の保存で
引き直す。

見張りは `functions/selftest/character_alias_selftest.mjs`。偽の引き先を
立てて、**本物の `fetch` と本物の拾い方**を通す。足を9通りに壊して、
そのたび赤くなるところまで見ている。

---

## 3. 責務 — 何が正で、誰が書いて、誰が読むか

**置き場（BigQuery / Firestore / Git）は「どこにあるか」の話で、責務の話ではない。**
責務はこの表で見る。

### 3.1 正本（ここが壊れたら作り直せない）

| データ | 正はどこか | 書く人／仕組み | 読む先 | 消えたらどうなるか |
| --- | --- | --- | --- | --- |
| 配信の一覧と取り込み状態 | BigQuery `videos` | `python/discover_videos.py`（毎晩） | 取り込み・全部の集計 | YouTube から引き直せる。**取り込み履歴だけ失う** |
| コメント | BigQuery `chat_messages` | `python/fetch_chat_data.py`（毎晩） | 島の数字・住人・切り抜き・月末表彰 | **アーカイブが消えていれば戻らない** |
| Doneru の寄付 | BigQuery `doneru_donations` | `python/fetch_doneru_donations.py`（毎晩） | 投げ銭台帳・足代 | Doneru に残っていれば1回流せば戻る |
| 旅の写真の実体 | Cloud Storage | あやと（写真を貼る口から） | 出来事のページ・カード | **戻らない。** 手元にしか原本が無い |
| 人が書いた付箋 | Firestore `islandNotes` | 視聴者さん（口経由） | 掲示板・国のページ | **戻らない。** 人の字 |
| その日の出来事 | Firestore `islandStreamEvent` | あやと（種入れ・動画を結ぶ口） | 机の「配信」・写真を貼る先・カード | 種は Git の企画から入れ直せる。**結んだ動画は戻らない**。採らなかった視聴者さんの提案が `hidden` のまま3件入っている（人の字） |
| 島の見え方の設定 | Firestore `islandUsers` | 本人（島での見え方を保存する口） | 島の状態が返す `residents` | 本人が入れ直せる |
| どねID とチャンネルの対応 | Firestore `islandDonors` | 毎朝の種＋あやとが手で結ぶ | 投げ銭台帳の `channelId` | **手で結んだぶんは戻らない** |
| 島で受けた投げ銭 | Firestore `islandSiteTips`（決定の記録 0017・#1405） | `functions/src/tip.ts` の `recordPaid` 1本（呼ぶのは Stripe の知らせ・`GET /tip/status`・1時間ごとの照合。決定の記録 0023）と、返金・払い戻し請求の知らせ（`status` だけ） | 投げ銭台帳・アラートの1枚・貯金箱・机の履歴と内訳（`GET /fund/feed`・`/fund/desk`）・キャラクターの洗い出しの今日のぶん（`python/admin/characters_gap.py`） | 額と時刻は Stripe に残る。**メッセージは Stripe の `metadata` にも写すので戻る** |
| 画面で起きた出来事（描画のエラー・未処理の例外・描く置き場の喪失・歩く画面の段上げ） | Cloud Logging の既定の置き場（`clientlog` の印の行。30日。決定の記録 0086） | 口 `POST /clientlog`（`docs/island-api.md` 16章）。サイトの送る側は島の道だけ | 運営が `python/admin/clientlog_read.py`（Actions。字と uid は暗号化して受け取る） | **戻らない。** 30日で消える。困りごとの調べにだけ使う |
| 手で書くコンテンツ | Git `site/content/*.ts` | 人（レビューあり） | 島の全ページ | Git に履歴がある |
| 島のくらし（コイン・袋・レシピ・用事・趣味の経験値・図鑑・種の袋・ペット・着せ替え・山札・操作の控え） | Firestore `gamePlayers/{島}_{uid}`（#1633・4.2 の h） | 口の取引だけ（`POST /game/act`・`/game/market`。`functions/src/game/store.ts`）。はじめては `GET /game/me` が `STARTER` で作る | `GET /game/me`（画面・着せ替え・アラート） | **戻らない。** 遊んだ進みは誰も控えていない |
| ジュエル（1件ずつ） | Firestore `gamePlayers/{id}/jewels/{grantId}` | 付ける: 島の投げ銭を書く取引（`tip.ts` の `recordPaid`。`GAME_JEWEL_TIPS` が "1" のときだけ）・あやとの `POST /game/jewels`。減らす: 時短（`POST /game/act`・`POST /game/v4/act`）。取り消す: 返金・払い戻し請求の知らせ | `GET /game/me` の `jewels`・`GET /game/v4/me` の `boost.jewels` | 投げ銭のぶんは `islandSiteTips` と Stripe から数え直せる。**テスト・運営のぶんと、使った数は戻らない** |
| 市場の出品（残り・売り上げ） | Firestore `gameListings/{id}` | 市場の取引だけ（`POST /game/market`） | `GET /game/market`（名前を出さずに段ごとにまとめる）・出した本人の `GET /game/me` | **戻らない。** 出品に預けた品と、受け取っていない売り上げが消える |
| 受け取った料理・冒険と、収穫した作物の数え | Firestore `gameIsland/{島}/shards/{0..}` | 調理と冒険の受け取り・収穫の取引（`increment`） | `GET /game/island` のまとめ | **島の料理・冒険・作物の数が、次の1分のまとめで0に戻る**（まとめは数え札だけから作る）。開いた施設・建った名所は下の写しに残る（開いたものは閉じない）。始まったときの数（`base`）も残るので、まだ開いていない島クエストと名所は、数がそれを超えるまで進まない |
| 島のくらし Ver.4 の試しの書類（切り替えの前に、運営とテスターが Ver.4 の口を本物の取引で試す。形は人ごとの書類と同じで `v` が 4） | Firestore `gameTrial/{接頭辞}_{uid}`（#1763・`docs/island-game-v4-migration.md` 表1-2・VM-38） | Ver.4 の口の取引だけ（`GET /game/v4/me`・`POST /game/v4/act`。`functions/src/game/v4/http4.ts`）。切り替えの目印が立つまで、あやとと `GAME_TESTERS` の分だけ | Ver.4 の口・確かめ台 `/me/game-v4` | 困らない（試しの書類。始めからやり直せ、移行の道具も読まない。退避しない: `python/backup/plan.py`） |
| **スタンプに乗せることば** | Firestore `islandStampLine.lines` | 本人（`POST /stampline/mine`）だった。**2026-10-14 に口を閉じた**（#860）。いまは管理の道具（`python/admin/stamp_line_*.py`）だけ | LINE スタンプを作るとき（2026-10-13 に申請済み。公開の面には出さない） | **戻らない。** 人の字。**閉じたあとも記録として残す** |
| ~~いまいる場所・書き置き~~ | ~~Firestore `island/state.current`~~ | — | — | **読む面も書く口も無い**（#1278・#1281）。居場所は滞在の表（`site/content/stays.ts`）。書類には古い字が残っている。書く道も #1389 で無くなる |

### 3.2 写し（正から作り直せる。壊れても焼き直せばよい）

| データ | 写し先 | 元 | 作り直すもの |
| --- | --- | --- | --- |
| 島の数字 | Firestore `island/state.stats` `island/state.fund` | BigQuery | `python/island_daily_stats.py` |
| 投げ銭台帳 | Firestore `islandTips` | BigQuery（スパチャ＋Doneru）＋ Firestore `islandSiteTips`（島の投げ銭） | `python/island_tips.py` |
| アラートが購読する1枚 | Firestore `islandAlertFeed` | `islandSiteTips` | Stripe の知らせを受ける口（書くたびに直近ぶんで組み直す） |
| カード | Firestore `islandCards` | **その日の写真 × その日の台帳**（軸は `islandStreamEventImage.day`） | `python/island_cards.py` / `functions/src/streamEvents.ts` |
| チャンネル名・日数 | Firestore `islandChannels`（`name` `lastAt` `days`） | BigQuery | `python/island_channels.py` |
| チャンネル写真 | Firestore `islandChannels.photo` | YouTube API | `python/island_channel_photos.py` |
| 焼き込み | Git `site/content/*`（自動生成ぶん） | BigQuery ほか | `.github/workflows/rebake.yml`（5.2） |
| 島の開き（料理と冒険の数のまとめ・開いた時刻・予定地の置かれたときの数） | Firestore `gameIsland/{島}` | `gameIsland/{島}/shards/*` | `GET /game/island`（前のまとめから1分たっていれば、その場でまとめ直す）。**開いた時刻と置かれたときの数は一度書いたら動かさない** |
| ~~旧・北欧の写真~~ | ~~Firestore `nordicPhotos`~~ | — | **写しをやめた**（2026-10-13）。読みも書きも新へ寄せたので、写しが1つも無い。残っている117件は消すときだけ道連れにする |

### 3.3 同じ事実が2か所にあるもの — **どちらが正か**

| 事実 | 正 | 写し | 食い違ったら |
| --- | --- | --- | --- |
| **配信の予定**（今夜あるか・何時からか） | 配信中・予約枠は YouTube（控え `island/onAir`）、休みと当日の時刻は `island/streamPlans`、前もって決まっている回は `site/content/streamPlans.ts` | — | **予約枠 → 机 → 焼き込み → いつもの時刻**の順に強い（`site/lib/schedule.ts` の1か所。`spec/model.md` M-36） |
| **いつ、どの国・街に居たか**（予定を含む） | `site/content/stays.ts`（滞在の表） | —（島の便り `island/state.current` は畳んだ。3.5） | **滞在の表が正**（2026-11-22。#1275）。`COUNTRIES[].stays`・`AHEAD_COUNTRIES`・章の国・案内の出し分け・足もとの街のガイド・カードの「居た所」・`python/stays.py` はここから引く。告知の札の表の移動の行は #1277 で消した。便りは #1278・#1281 で畳んだ |
| 住人（誰が島にいるか） | `islandUsers` ＋ `islandChannels`（本番） | `site/content/residents.ts`（焼き込み） | **本番が正。** 焼き込みは、島の状態の口が読めなかったときの受け皿 |
| 常連の数 | `island/state.stats.activeFriends` | `residents.ts` の `ACTIVE_FRIENDS` | **本番が正**（画面に出るのはこちら） |
| 企画と出来事 | `site/content/projects.ts` の `PROJECTS`（伝説はその印） | `islandStreamEvent`（その日の出来事。写真・動画・カードを結ぶ） | `planId` で結ぶ。**Git 側1つに結ぶ行は1つだけ**。企画の話と数字は Git 側だけが持つ（`spec/model.md` M-20） |
| ~~企画に付く写真~~ | `islandStreamEventImage` | — | **2か所ではなくなった**（2026-10-13）。読み（`GET /nordic/photos`）も書き（`POST /nordic/photos`）も新だけ。**宣言は 10-01 から「新が正」だったのに、公開の面に出ていたのは旧のほうだった** |
| ~~「その日いた人」~~ | `islandTips`（台帳） | — | **2か所ではなくなった**（2026-10-13）。`nordicDays` は読まれていなかったが、**毎晩2本が書き続けていた**。止めた |
| キャラクターの割り当て | Firestore `islandCharacter` | `site/content/residents.ts` | **本番が正**（2026-09-16 に確かめ直した。前の版は「あやとのスプレッドシート」と書いていたが、Viewers 表はもう誰も読んでいない。`build_residents.py` は図鑑を読む）。焼き直しで反映する。**誰のものかは 3.4** |
| **キャラクターが手に持つ品・連れて歩く子**（島のくらし Ver.4） | Ver.4 の人ごとの書類の `wear.item`・`wear.pet`（くらしの口の取引だけが書く） | `islandCharacter.wearing.item`（`{key, hold, x, y, s, r?, f?, at, by}`）・`wearing.pet`（ペットの id か null）。写すのは `functions/src/game/v4/alert4.ts` の `planCard4` が決めた欄を、キャラクターを持つ人にだけ書く口（着せ替えのあとの `syncCard4` と、買っただけの品が手元から無くなって外れた取引の `cardPut4`。決定の記録 0141）。読む側に返すのは名簿（`GET /alertbox/:id/characters` ほか、`shapeFull`）と `GET /me/wardrobe` の `wearing.wear4` と `GET /state` の `wear4`（品か子のある人だけ。島に立つ住人が見る。`wornOf`・決定の記録 0139）。どれも `functions/src/islandCharacter.ts` の `wear4Of` 1つで形をそろえ、**写した人（`by`）と品の鍵（`key`）は返さない** | **くらしが正**（2026-12-15）。Ver.4 がまだ写していない人（どちらの欄も無い）は `wear4` が null で、読む側は前の `wearing.dish`（R55）に落ちる。写したあとは、品も子も無い人でも `{item: null, pet: null}`（外した人を古い料理に戻さない）。`wearing.dish` は、アラートが `wear4` を読むようになるまで消さない（`docs/island-game-v4-screens.md` VU-36） |
| 「このカードは誰の絵か」 | `islandCharacter.channelId` | `islandCards.nameSnapshot` で引く受け皿 | **`channelId` が正**（2.4）。持っていない人だけ名乗りに落ちる |
| **「このカードは何日のものか」** | `islandStreamEventImage.day`（写真が自分で持つ） | 付いている出来事の `date` | **写真が正**（2026-10-01）。出来事は空のことがあるので軸にしない。出来事の日付に落ちるのは、`day` を持たない古い画像だけ |
| **「この投げ銭はどの日の配信か」** | `islandTips.videoStartedAt`（配信の始まり） | `islandTips.day`（投げた瞬間の日本時間） | **`videoStartedAt` が正**（2.3）。0時をまたいだ晩に、生の `day` だけが翌日へずれる |
| **「この写真はどの配信のものか」**（0時またぎ） | `islandStreamEventImage.videoIds` | `islandStreamEvent.videoIds` | **写真が先、空なら出来事に落ちる。** 本番で持っているのは出来事の1件だけなので、移さずに落ちる形にした（2026-11-23 時点も1件） |
| 豚の貯金箱の**額** | Firestore `islandFundSuperChats` → `island/state.fund.box` | GAS の `SuperChats` 表（もう誰も読み書きしない） | **台帳が正**（2026-09-23。#305）。OBS が `POST /island-api/alertbox/{合言葉}/superchat` で台帳へ書き足すようになったので、**伸びるのは台帳だけ。** サイトも OBS も焼き直し（`fund.box`）を読む |
| 豚の貯金箱の**Doneru の鍵** | Firestore `islandFundConfig/doneru` の `goalKey` | 環境変数 `DONERU_GOAL_KEY`（Functions の逃げ道） | **Firestore が正**（2026-09-24。#639）。**島にひとつ。目標ごとではない**——鍵は Doneru 側の目標ウィジェット1つを指していて、貯金箱の合計はその累計を丸ごと足している。目標に紐づけると、次の目標を1件足しただけで Doneru のぶんが落ちる |
| 豚の貯金箱の**バーの高さ** | Firestore `islandFundGoals` のいま走っている1件 → `island/state.fund.box.goal.yen` | — | **落ち先を持たない**（2026-09-24。#639）。前は `islandGoal` の `targetAmount` へ落ちていたが、あちらは GAS の表を写した凍った数字で、人が直せる場所ではない。台帳の目標が空なら「目標は無い」（0）が正しい答え |
| 誰かのアイコン | YouTube | `islandChannels.photo` / `islandUsers.photo` | YouTube が正。1日500人ずつ追いかける |

### 3.3b 字の長さが、画面とサーバーの2か所に在る（2026-10-13）

**正はサーバー**（`functions/src/islandApi.ts` の `MAX_*`）。
画面が同じ数字を持っていたところが **15か所**あり、**8か所は
「サーバー側の◯◯と同じ」とコメントに書いてあった**——人は気づいていて、
**ずれたら赤くなるものだけが無かった。**

止め金を15本足すのではなく、**2か所であることをやめる。**
`GET /state` に `limits` を足して、画面はそこから受ける
（先例は `/stampline/mine`（2026-10-14 に閉じた）。**15か所のうち、正しい形はそこ1つだけだった**）。

**一度に全部は動かさない。** 動かしたのは3か所:

| 動かした | 画面 | サーバー |
| --- | --- | --- |
| ○ | `live/Notes.tsx` 付箋の本文 | `MAX_NOTE_LEN`（2,000。2026-11-04 に 120 から上げた） |
| ○ | `live/Notes.tsx` 付箋のリンク | `MAX_LINK_LEN`（2048） |
| ○ | `live/Notes.tsx`・`me/OwnerCare.tsx` 付箋への返信 | `MAX_REPLY_LEN`（10,000。2026-12-08 に 300 から外した。字数では切らず、超えたら断る安全柵。机の欄（`OwnerCare.tsx`）が 300 を自分で持っていて、サーバーを上げても机だけ 300 で止まる形だったので、同じ日に口から受ける側へ移した） |

**残っているのは 30か所**（`grep -rn 'maxLength=' site/components site/app`）。
口は `name` と `planTitle` も返しているので、次の波はそこから:

| 残り | 画面 | サーバー |
| --- | --- | --- |
| | `live/Notes.tsx:776` / `live/IslandMe.tsx:113` （20） | `MAX_NAME_LEN` |
| | `live/NextPlanEditor.tsx:481`（60） | `MAX_PLAN_TITLE` |
| | `me/FundDesk.tsx` 3か所（31 / 60 / 40） | `WHO_MAX` / `TITLE_MAX` / `LABEL_MAX`（`fundDesk.ts`） |
| | `me/TripTools.tsx` 3か所・`me/DonorLinks.tsx` 3・`me/AlertBoxBox.tsx` 2・`me/RouletteBox.tsx` 2・`me/Characters.tsx` 1・`me/PlanVideos.tsx` 1・`nordic/PhotoPost.tsx` 1・`live/NextPlanEditor.tsx` 6 | **サーバー側が裸の数字**（`clean(…, 60)` のような行が66か所。名前の付いた定数は39か所） |

**下の段は、口に乗せる前にサーバー側で名前を付けるのが先。**
名前の無い数字を口から配っても、`limits.nanika` のような名無しの欄が増えるだけで、
どこが正かは読めるようにならない。

---

### 3.4 キャラクターは誰のものか — **結ぶ材料がどこにあるか**

**正は `islandCharacter.channelId`。** 人の同一性はチャンネルID（2.1）なので、
ここが入っていない人は**名前でしか引けず、相手が改名した翌日に消える。**
2026-09-16 の実測で、102人中 **24人が空**。そのうち機械で決まる6人は
`characters_link` が埋めたので、**2026-09-17 の実測では 18人**
（`python/admin/character_days_probe.py`。かぶりは0件で、
焼き込みの `residents.ts` が結んでいる84人と1件の食い違いもない）。

**作った時点の対応は、どこにも残っていなかった。** 図鑑の元になった
Viewers 表の列は `name` / `Emoji` / `Icon` / `videoUrl` の4つで、
**チャンネルIDの列が無い**（`docs/island-character.md` 1章）。
移行（`characters_migrate`）が落としたのではなく、運ぶものが無かった。
残っているのは表の `name` のうち `@` で始まるもの——**ハンドル**で、
いま `channelName` と `channelKeys` に入っている。

結ぶ材料は5か所にある。**上の2つが人の手、下の3つが機械**
（`python/admin/characters_link.py` がこの順で当てる）。

| どこ | 何で結ぶか | 人の手か | 2026-09-16 の実測 |
| --- | --- | --- | --- |
| `islandDonors` | `handle` `channelName` `label` | あやとが手で結んだ | 30行中24行が結んである。鍵36通り。空いている24人には0人 |
| `islandUsers` | `handle` `name` | **本人**がログインした | 2行。鍵4通り。0人 |
| YouTube `channels.list(forHandle)` | **ハンドル** | 機械（YouTube が1人1つを保証） | ハンドルを持つ9人に訊いて**6人**。**いま効くのはここだけ** |
| `islandChannels` | いま名乗っている表示名 | 機械 | 2,282行・鍵4,564通り。2人に当たるが決め手にならず |
| BigQuery `chat_messages` | 過去ぜんぶの表示名 | 機械 | 表示名2,335通り・鍵4,670通り。3人に当たるが決め手にならず |

**対応は図鑑の `channelId` だけが持つ**（決定の記録 0149）。図鑑が飛んだときは、毎晩の退避から戻す（`docs/island-backup.md`）。

**見に行って、材料の無かったところ**（「無かった」も結果なので残す）:

| どこ | 何が入っていたか |
| --- | --- |
| `islandCharacter` の書類そのもの | 欄は17個。人を指すのは `channelId` と名前の系統だけ。移行の跡（`migratedFrom` `drivePlainId` `driveSceneId` `source`）はドライブの画像IDとハッシュとバイト数で、**チャンネルIDは1つも無い** |
| `islandTips` | `channelId` は持つが、出どころが `islandDonors` か BigQuery。**新しい材料にならない** |
| Viewers 表（GAS） | 上のとおり列が無い。**もう誰も読んでいない**（`docs/island-character.md`） |

24人の内訳は **6人が決まる / 16人はどこにも当たらない / 2人は同じ相手を指した**。

**決まらない18人は、機械では埋まらない。** ハンドルを持っているのは
24人中9人だけで、残り15人は Viewers 表の時点で `@` 付きの名前が無かった人
（`docs/island-character.md` 4章「@ 付きの名前が無い20人」）。
ハンドルを持つ9人のうち3人は、**そのハンドルを YouTube が知らない**
（手放したか、打ち間違い）。

**あやとが `/me` の図鑑から結ぶしかない。** 手がかりとして、道具は
決まらなかった人を**書類IDの指紋と絵文字**で1人ずつ並べる（名前は出さない）。
同じ相手を指した2人は**キャラクターが2つある人かもしれない**ので、
どちらが本物かは道具では決めずに、指紋で並べるだけにしてある。

---

### 3.5 ~~島の便り（`island/state.current`）~~ — **畳んだ**

あやとが旅先から打っていた「いまどこ・ひとこと・今週やること・島の景色」の箱。
**読む面（`/now`。#1278）も、書く口（`POST /island-api/current`。#1281）も無い。**
居場所は滞在の表（`site/content/stays.ts`）が持つ（`spec/model.md` M-20・M-30）。
`GET /island-api/state` も `current` を返さない。

書類には古い字が残っている。最後の書き手だった北欧の出発のボタン
（`nordic_depart.yml` の1段と `python/island_set_current.py`）も、#1389（#1281 のワークフロー分の PR）
で外す。**それが入れば、`current` を書く道は無くなる。**

## 4. 置き場ごとの詳細

**型は本番のスキーマそのもの**（4.1 は BigQuery の `get_table_info`、
4.2 は本番の書類に実際に入っている欄）。確かめかたは8章。

### 4.1 BigQuery — `live-streaming-d3cac.youtube_chat`

BigQuery は `INT64` を `INTEGER`、`BOOL` を `BOOLEAN` と返す。ここでは
SQL で書く名前（`INT64` / `BOOL`）で書いてある。

#### `videos` — 配信1本＝1行（本番 763行）

テーブルの説明は「YouTube 動画の処理進捗管理テーブル（リトライ制御、ステータス管理）」。
**配信の一覧であると同時に、取り込みの進捗表でもある。**

| 列 | 型 | NULL | 中身 |
| --- | --- | --- | --- |
| `video_id` | STRING | 不可 | YouTube の動画ID（主キー） |
| `status` | STRING | 不可 | `PENDING` / `WAITING` / `SUCCEEDED` / `FAILED` / `SKIPPED` |
| `first_seen_at` | TIMESTAMP | 不可 | 初めて処理対象になった時刻（**7日で諦める起点**） |
| `next_retry_at` | TIMESTAMP | 可 | 次に試す時刻（`WAITING` の制御用） |
| `attempt_count` | INT64 | 不可 | 試した回数 |
| `last_attempt_at` | TIMESTAMP | 可 | 最後に試した時刻 |
| `last_error_code` | STRING | 可 | `YTDLP_FAILED` / `NO_CHAT_FILE` / `PARSE_FAILED` など |
| `last_error_detail` | STRING | 可 | 例外メッセージ |
| `succeeded_at` | TIMESTAMP | 可 | 取り込めた時刻 |
| `yt_dlp_version` | STRING | 可 | 取り込みに使った版 |
| `title` | STRING | 可 | タイトル（YouTube API から） |
| `actual_start_time` | TIMESTAMP | 可 | 実際に始まった時刻（`liveStreamingDetails.actualStartTime`） |

状態の落ち方: `PENDING` → 取れれば `SUCCEEDED`。取れなければ

- **チャットがまだ出ていないだけ**（ファイルが無い／0件）→ 7日のあいだ `WAITING`。
  7日を過ぎたら `SKIPPED`（`python/fetch_chat_data.py` の `handle_no_chat_file`）
- **本物のエラー**（yt-dlp・パース・BigQuery）→ `FAILED`。
  7日を過ぎたら `SKIPPED`（同 `handle_failure`）

「24時間を過ぎたら `FAILED`」は 2026-09-10 にやめた。日に1回しか走らない
ジョブでは、その窓が1回しか通らないため（`python/utils/time.py` の冒頭）。

##### 拾い直す枠は2つある（2026-09-17）

`python/bq/queries.py` の `QUERY_SELECT_TARGET_VIDEOS` は、
**窓（7日）の内側と、窓からこぼれたぶんを別々に拾う。**

| 枠 | status | `first_seen_at` | 1回の上限 |
| --- | --- | --- | --- |
| 窓の内側 | `PENDING` / `WAITING` / `FAILED` | 7日以内 | `MAX_VIDEOS_PER_RUN`（500） |
| 窓の外側 | `PENDING` / `WAITING` | 7日より古い、または NULL | `LATE_LANE_MAX_VIDEOS`（20） |

窓の外側から拾った行は `first_seen_at` が必ず7日より古いので、
**その1回で `SUCCEEDED` か `SKIPPED` のどちらかになる。`WAITING` には戻らない。**
だから平常時この枠は空で、毎晩の取り込みは1本も重くならない。

⚠ **もとは窓が1つしか無く、こぼれた `WAITING` は永久に残っていた。**
2026-09-17 に数えて `WAITING` 28本のうち26本が `attempt_count = 1`（＝1回試した
きり）で、いちばん古いのは 2026-02-06。**「7日を過ぎたら `SKIPPED`」の判定は
選ばれた動画にしか走らない**ので、窓から出た行は拾われも落ちもしなかった。
元を辿ると、2026-09-04 より前は取り込みが**ひと月おきの追いつき処理**で、
次に走るのが10〜31日後＝必ず窓の外、というのが効いている。
詳しくは [`island-misses.md` #123](./island-misses.md)。

**`WAITING` に移っても `last_error_code` / `last_error_detail` は消えない**
（2026-09-18 に直した。`mark_video_waiting`）。2026-09-17 まではここに None を
入れていて、**あとから「なぜ取れなかったのか」を読む手がかりが1行も残らなかった。**
26本の原因を切り分けられなかったのはこれが理由。いまは
`handle_no_chat_file` がその晩の理由を渡して書き残す。
理由を渡さずに呼んだときは、**前に分かっていたぶんをそのまま残す**（空で潰さない）。

⚠ **2026-09-18 より前に `WAITING` になった行は、この列が NULL のまま。**
直したのは書くところだけで、消えたものは戻らない。

**最初の `SKIPPED` は 2026-09-17 の晩にできた。** 窓の外の枠が初めて回って、
その1晩で16本（`NO_CHAT_FILE` 13 / `YTDLP_FAILED` 3）。
それまで `SKIPPED` は0本で、**7日ルールは一度も終端まで走っていなかった。**

##### `FAILED` の出口（2026-09-18）

拾い直す枠に入るのは `PENDING` / `WAITING` だけ（窓の内側は `FAILED` も見るが
7日で切れる）。つまり **7日を過ぎた `FAILED` には、拾い直しも終端も無い。**

63本の理由は全部あててあり、**再取得で直るものは0本**だった。
戻らないと分かっている26本（`NO_CHAT_FILE` 20 / 録画なし 3 / 配信前 2 /
削除ずみ 1）を `SKIPPED` に落とすのが `python/admin/failed_terminate.py`
（`run_admin_script.yml` から `script = failed_terminate`。**既定は下見**で、
`{"apply": true}` で書く）。落としても `last_error_code` /
`last_error_detail` はそのまま残るので、「なぜ終わったか」は読める。

⚠ **非公開の37本は落とさない。** あやとが公開に戻せるので、終端にすると
戻した日に島が知らないまま隠し続けることになる。

##### 公開に戻ったものを受ける道（2026-09-18。#532）

その37本の受け口が `python/admin/failed_reentry.py`
（**毎晩ひとりでに走る**——`.github/workflows/failed_reentry_nightly.yml` が
`Fetch Doneru Donations` の完了に繋いである。手で押すなら
`run_admin_script.yml` から `script = failed_reentry` で、**そちらの既定は下見**）。
**枠（`QUERY_SELECT_TARGET_VIDEOS`）は1行も変えていない。**
状態を `WAITING` に戻すだけで、拾い直しは既存の窓の外の枠に任せる。

| | どうやっているか |
| --- | --- |
| 公開に戻ったと気づく | `python/dead_stream_watch.py` の `probe_all` を**そのまま呼ぶ**（oembed →`youtubei/v1/player`）。判定器は増やさない。ただし毎晩の `build_dead_streams.py` が見ているのは**島が名指ししている配信**（2026-09-19 に数えて **813本** / 焼き込み15ファイル）で、**37本のうち島に出ているのは0本**。だから**候補はここで自分で列挙して自分で測る**。<br>0本なのは、#160 で非公開の15本を `cityStreams.ts` から落としたから（落とす前の版で数えると15本ある）。**「島に出ているぶんは毎晩の測りに乗るから、ここは残りだけ見ればよい」という読み方は、いまは1本も成り立たない** |
| 戻す相手 | 非公開の印を持つ **`FAILED` と `SKIPPED`**。`SKIPPED` も見るのは、一度戻して翌晩の取り込みがこけると `handle_failure` が終端へ落とすため（`FAILED` だけ見ていると二度と出てこない） |
| 何本まで戻すか | **今夜の枠の空きぶん、かつ1回5本まで。** 空きは本物の `QUERY_SELECT_TARGET_VIDEOS` を流して数える（条件を書き写さない）。戻した古い配信は `first_seen_at ASC` で**枠の先頭に並ぶ**ので、37本を一度に戻すと本物の取りこぼしが2晩ぶん後ろへ回る（[`island-misses.md` #149](./island-misses.md)） |
| 戻したあと | 窓の外の枠が翌晩に拾い、**1本につき1回試して `SUCCEEDED` か `SKIPPED` で終わる。** `WAITING` には戻らない |
| いつ走るか | **毎晩**（2026-09-19 から。`Fetch Doneru Donations` の完了に `workflow_run` で繋ぎ、cron は保険）。人が押すのを待つ形だと、**あやとが公開に戻しても誰かが押すまで永久に戻らない**——赤くならず、画面に配信が1本出ないだけで終わる。繋ぎ先は**1本だけ**（晩に2回走ると外当てが倍になり、枠も1晩10本ぶん食う）。`rebake.yml` の step にしなかったのは、あちらが master へ push して Hosting まで配るワークフローで、**落ちる理由が混ざる**ため |
| 毎晩赤くならないか | **空振りの晩は1バイトも書かず、緑で終わる**（書く道は「戻せるものが在る」回にしか開かない）。赤は「戻せるのに枠が無い」「書いたあとの数え直しが合わない」（1）と「**測れていない**」（2）だけ |

書き換えるのは `status` と `next_retry_at` の2つだけ。`attempt_count` /
`last_attempt_at` は動かさない（**試していないから**）し、
`last_error_code` / `last_error_detail` も残す。
終了コードは下見なら 0＝戻せるものは無い / 1＝見つかった / **2＝測れていない**
——「0本」と「測れなかった」を混ぜない
（[`island-standards.md` §10](./island-standards.md)）。

内訳の移りかた（777本）:

| | 2026-09-17 の朝 | 2026-09-18 |
| --- | --- | --- |
| SUCCEEDED | 684 | 691 |
| FAILED | 63 | 63 |
| WAITING | 28 | 7（うち6本は次の晩に片づくぶん、1本はその晩の配信） |
| SKIPPED | 0 | 16 |

詳しくは [`island-db-notes.md` の1](./island-db-notes.md)。

#### `chat_messages` — コメント1件＝1行（本番 135,427行）

`published_at` で日ごとにパーティション、`video_id` と `event_type` でクラスタ。

| 列 | 型 | NULL | 中身 |
| --- | --- | --- | --- |
| `video_id` | STRING | 不可 | どの配信か |
| `event_id` | STRING | 不可 | YouTube 側のID（`renderer.id`）。`video_id` と合わせて一意 |
| `event_type` | STRING | 不可 | `TEXT` / `PAID` / `MEMBERSHIP` / `SYSTEM` など |
| `timestamp_usec` | INT64 | 不可 | **エポックからのマイクロ秒。** 配信開始からの経過ではない |
| `published_at` | TIMESTAMP | 不可 | 書き込まれた時刻（`timestamp_usec` を変換したもの） |
| `author_name` | STRING | 可 | 表示名（**変わる**） |
| `author_channel_id` | STRING | 可 | チャンネルID（**人の同一性はこれで見る**） |
| `message_text` | STRING | 可 | 本文（`runs` を文字列化したもの） |
| `message_runs_json` | JSON | 可 | 絵文字などを含む元の構造 |
| `purchase_amount_text` | STRING | 可 | スパチャなどの金額表記 |
| `ingest_run_id` | STRING | 可 | 取り込み実行単位の UUID |
| `ingested_at` | TIMESTAMP | 可 | BigQuery に入れた時刻 |
| `source_file` | STRING | 可 | 元データのファイル名（デバッグ用） |
| `source_line_no` | INT64 | 可 | 元データ内の行番号（デバッグ用） |
| `raw_item_json` | JSON | 不可 | `addChatItemAction.item` の生データ |

**配信内の経過時間が要るときは `published_at − videos.actual_start_time`。**
`timestamp_usec` はエポック時刻なので使えない（`python/build_stream_peaks.py`
がそう書いてある）。

取り込みは `MERGE`（べき等）。同じ配信を何度流しても増えない。

#### `doneru_donations` — Doneru の寄付1件＝1行（本番 974行）

**スパチャは `chat_messages` に入っているが、Doneru 経由の寄付はどこにも無かった。**
`functions/src/doneruAmount.ts` で取れるのは合計額だけで、誰がいつ出したかは
取れない（`docs/nordic-fund.md` 2.2 / 2.3）。ここがその置き場所。

**列は本番のスキーマの並びで書いてある。**

| 列 | 型 | NULL | 中身 |
| --- | --- | --- | --- |
| `donation_id` | STRING | 不可 | Doneru 側のID（主キー）。無ければ中身の SHA-256 |
| `donated_at` | TIMESTAMP | 可 | 出された時刻（UTC） |
| `donor_name` | STRING | 可 | 表示名（**変わる。これで人を数えない**） |
| `amount` | NUMERIC | 可 | 視聴者が払った額 |
| `amount_text` | STRING | 可 | 元の表記（`¥1,000` など） |
| `currency` | STRING | 可 | 通貨。**本番は全件 NULL（＝円）** |
| `message_text` | STRING | 可 | 添えられた言葉 |
| `status` | STRING | 可 | `振込完了` / `振込待ち` |
| `settlement_amount` | NUMERIC | 可 | **手数料を引いた、実際に振り込まれる額**（`amount` の約95%） |
| `viewer_pk` | STRING | 可 | どねID（**人の同一性はこれで見る**） |
| `platform` | STRING | 可 | 寄付が通ったプラットフォーム。CSV の「プラットホーム」列 |
| `fetched_start` | DATE | 可 | どの期間を訊いて取れた行か（始まり） |
| `fetched_end` | DATE | 可 | 同（終わり） |
| `ingest_run_id` | STRING | 可 | 取り込み実行単位 |
| `ingested_at` | TIMESTAMP | 可 | BigQuery に入れた時刻 |
| `raw_json` | JSON | 可 | 元データそのまま |

入れているのは `python/fetch_doneru_donations.py`
（`.github/workflows/fetch_doneru_donations.yml` が毎日 20:30 UTC ＝ 日本時間 5:30 に回す）。
`donation_id` で `MERGE` するので、何度流しても増えない。

**取っているのは CSV**（`/streamer/donation-list/csv?start=…&end=…` を1回）。
既定の期間は**去年の元日から明日まで**。過去ぶんは `workflow_dispatch` の
`since` に年を入れる。**その CSV は壊れていて、組み直して読んでいる** —
[`island-db-notes.md` の2](./island-db-notes.md)。

**金額を見るときは、どの数字と突き合わせるかを先に決める。** 3通りある。

| 見たいもの | 使う列 | 絞り |
| --- | --- | --- |
| 視聴者が出してくれた額 | `amount` | なし |
| 実際に振り込まれる額 | `settlement_amount` | なし |
| もう入金された額 | `settlement_amount` | `status = '振込完了'` |

**この表から金額の順位表を作らない**（`docs/nordic-fund.md`）。人数と合計のための原本。

**列を変えたときは作り直す。** `workflow_dispatch` の `recreate` を true にすると、
取り込む前に `DROP` してから作り直す（`TRUNCATE` ではなく `DROP`。列の並びごと
作り直したいので）。**`doneru_ingest_runs` は消えない。**

#### `doneru_ingest_runs` — 取り込みを試した記録1回＝1行（本番 14行）

**セッションが何日持ったかを測るために置いてある。** 落ちたことは Actions の
通知メールで分かるが、いつからいつまで生きていたかはどこにも残らない。
`_dt` を入れ直す頻度を決めるには寿命が要る。

| 列 | 型 | NULL | 中身 |
| --- | --- | --- | --- |
| `run_id` | STRING | 可 | 実行のID |
| `ran_at` | TIMESTAMP | 可 | 走った時刻 |
| `outcome` | STRING | 可 | `ok` / `session_expired` / `error` |
| `donations` | INT64 | 可 | 入れた件数 |
| `cookie_shape` | STRING | 可 | `_dt` の長さの判定（**値は入れない**） |
| `renewed_dt` | BOOL | 可 | Doneru が `_dt` を配り直したか |
| `detail` | STRING | 可 | 失敗の理由 |
| `period` | STRING | 可 | 取りに行った期間（`2025-01-01..2026-09-07`） |

**落ちたときこそ残す。** 何日持ったかは、成功と失敗の両方が並んで初めて出る。
`--probe` と `--dry-run` は本番の実行ではないので残さない。
記録そのものが失敗しても取り込みは落とさない（記録は本題ではない）。

#### `alertbox_logs` — 投げ銭アラートの面のログ1行＝1行（2026-11-10〜。#1160）

**面（`app/alertbox`）のログの写し。** 正はあやとのスプレッドシート（`lib/log.ts` の
`sendLog` が Apps Script へ送る）で、そこはシステムの側から読めない。決めた出来事だけを
`POST /island-api/alertbox/{合言葉}/log` が1行ずつここへ入れる（`functions/src/alertLog.ts`。
表が無ければ口が作る）。読むのは `python/alert_log_report.py`、見張りは `alert_watch.yml`。
口の上限と読みかたは [`island-api.md`](./island-api.md) 9章。

| 列 | 型 | NULL | 中身 |
| --- | --- | --- | --- |
| `received_at` | TIMESTAMP | 不可 | 口が受けた時刻。**日ごとの区切り（パーティション）の軸** |
| `logged_at` | TIMESTAMP | 可 | 面が書いた時刻（面の時計。読めなければ NULL） |
| `session_id` | INT64 | 不可 | 面を開いた時刻（ms）。**配信ごとの見分け** |
| `source` | STRING | 不可 | 合言葉の sha256 の頭12桁（**合言葉そのものは入れない**） |
| `screen` | STRING | 可 | `AlertBox` |
| `event` | STRING | 不可 | 出来事の名前（`ALERT_LOG_EVENTS` の決め打ち） |
| `git_commit` | STRING | 可 | 面の版 |
| `notification_id` | STRING | 可 | `data.id`（通知のID）。Doneru の通知テストには無い |
| `data` | JSON | 可 | 面が送った `data` そのまま。**視聴者さんの名前・メッセージを含む** |
| `ua` | STRING | 可 | User-Agent。確かめの回は `alert-log-probe` が付く |

**作り直せない。** スプレッドシートの側にも同じ行があるが、引き直す道は無い。
**中身を公開の場に出さない**（読む道具が出すのは数と段と時刻だけ）。

#### `yt_desc_log` — 配信アーカイブの説明欄を書き換えた1回＝1行（2026-12-08〜。#1641）

**書き換える前の説明欄の控え。** 毎晩 `python/yt_desc.py`（`.github/workflows/yt_desc.yml`）が、説明欄を書く**前に**
1本1行を入れる（入れられなければ1本も書かない。表が無ければ道具が作る）。読むのも同じ道具で、
**割り当ての日に何本書いたか**（`DAILY_CAP`）・**戻した動画**（最後の行が `restore` の動画は書かない）・
**最初に書き換える前の説明欄**（`mode: restore` で1本戻す）を引く。決めごとは ADR 0048・0049（M-35）。

| 列 | 型 | NULL | 中身 |
| --- | --- | --- | --- |
| `video_id` | STRING | 不可 | YouTube の動画ID |
| `at` | TIMESTAMP | 不可 | 書いた（戻した）時刻 |
| `kind` | STRING | 不可 | `write`（塊を書いた）/ `restore`（控えに戻した。以後は書かない）/ `release`（戻した1本を、また書く側へ） |
| `run_id` | STRING | 可 | Actions の run |
| `before_description` | STRING | 可 | **書く前の説明欄そのまま。視聴者さんの名前を含みうる** |
| `after_sha256` | STRING | 可 | 書いた説明欄の sha256（本文は持たない。YouTube が正） |

**中身を公開の場に出さない**（道具が出すのは動画ID と数だけ）。最初の1行（`kind = 'write'` のいちばん古い行）が、
島が手を入れる前の説明欄。

### 4.2 Firestore

**本番のルートコレクションは22本**（2026-09-11 に数えた）。件数はその日のもの。

| コレクション | 件数 | 何 | 書く人 | 4.2 の節 |
| --- | --- | --- | --- | --- |
| `islandChannels` | 2,260 | チャンネルIDと名前・写真・日数 | 日次ジョブ | a |
| `islandTips` | 1,357 | 投げ銭の台帳 | 日次ジョブ | b |
| `islandRate` | 150 | 1日の上限 | 口 | c |
| `islandHearts` | 31 | 誰がどれにハートを押したか | 口 | c |
| `islandDonors` | 28 | どねID と YouTube の対応表 | 毎朝の種＋あやと | a |
| `islandNotes` | 25 | 付箋（`theme` を持つ行が読まれる。`planId` を持つ古い行は読む口が無い） | 視聴者さん | d |
| `islandStreamEvent` | 19 | その日の出来事（2026-11-23） | あやと | b |
| `islandPollVotes` | 10 | おたずね／わかれ道の票 | 口 | c |
| ~~`islandIdeas`~~ | 0 | 旧・掲示板の提案。**2026-11-23 に退避を取って消した**（8件。#1281） | — | e |
| `islandPolls` | 7 | おたずね／わかれ道 | あやと | c |
| `islandVisits` | 7 | その日の訪問者数 | 口 | c |
| `nordicDays` | 6 | 旧・その日いた人（**もう読まない**） | — | e |
| `islandCards` | 4 | 配られたカード | 日次ジョブ＋口 | b |
| ~~`islandNextPlans`~~ | 0 | 旧・企画。**2026-11-23 に退避を取って消した**（2件。#1281） | — | e |
| `islandStreamEventImage` | 2 | 出来事に付く画像 | あやと | b |
| `islandUsers` | 2 | ログインした人 | 本人＋あやと | a |
| `nordicPhotos` | 2 | 旧・北欧の写真（**新と同じ書類IDで両方に書く**） | あやと | e |
| `island` | 3 | 島の状態（`state`）・配信の控え（`onAir`）・机から入れた配信の予定（`streamPlans`） | 日次ジョブ＋口＋あやと | b |
| `islandRemote` | 1 | 島の遠隔操作の席 | あやと | f |
| `monthlyReview` | 1 | 月末配信の進行同期（島とは別の機能） | OBS とコントローラー | f |
| `rouletteSessions` | 1 | 配信のルーレットの席 | あやと | f |
| `streamChatHealth` | 1 | 配信中のコメント収集の「札」 | `collectLiveChat` | f |

**この22本に無いもの**（コードにはあるが、いま本番に書類が0件）:
`islandHere`（居場所。すぐ消える）、`streamChatMessages` / `streamChatRuns`
（配信中だけ溜まる）、`islandVotes`。`islandDrafts` は 2026-11-23 に数え直して0件で、
入れ物の名指しも消した（#1281）。
**`islandFundConfig` はこれから作る**（#639・下の b）。Doneru の鍵を
**島にひとつ**持つ書類（`doneru` の1件だけ）。
**`islandGoal` と `islandGoalHealth` は在るが、もう誰も読まない**（#639）。
`nordicLog` は**読み書きの口を外した**ので、コードからは誰も触らない
（書類は残してある。下の表を見る）。
**`islandStampLine`** は #716 で作り、**2026-10-14 に島の口を閉じた**（#860・下の a）。
LINE スタンプに乗せることばを1人1書類。**書類が在ること自体が「選ばれた」という意味**
なので、閉じたままにする。書類は記録として残す。
**島のくらし（ゲーム）の入れ物もこれから作る**（#1633・下の h）。`gamePlayers`
（下に `jewels`）・`gameIsland`（下に `shards`）・`gameListings` の3本で、どれも
口の取引だけが書き、ブラウザからは読めない。
**`islandDoneruHealth` もこれから作る**（#294）。Doneru のぶんが最後に
BigQuery へ入った日を1枚だけ持つ札で、`python/doneru_health.py` が
取り込みのあとに写す。3日以上古いと `/nordic` の応援の区画に
「Doneru のぶんは、◯月◯日まで入っています」と出る（`docs/nordic-fund.md` 9.13）。

#### a. 人

**`island/onAir`** — いま配信しているか・予約枠・直前の配信の**控え**（決定の記録 0146）。正は YouTube。
`{ checkedAt, askedAt, live: {id, title, at} \| null, booked: [{id, title, at}], last: {id, title, at, endedAt} \| null }`。
時刻は ISO、`checkedAt`・`askedAt` はミリ秒。書くのは `GET /schedule` だけで、前に引いてから 4分（日本時間 21〜3時）か10分たっていたら引き直す。**公開の配信だけ**を置く。
`checkedAt` から20分を過ぎた控えは「分からない」として返す。消えても次の1回で戻るので、控えであって記録ではない

**`island/streamPlans`** — あやとが机（`/me/desk`「休み・時刻」）から入れた、いつもと違う日（決定の記録 0146）。
`{ rows: { "YYYY-MM-DD": { kind: "live" \| "rest" \| "move", at: "HH:MM" か "", title, note } }, updatedAt }`。
日は日本時間の、その夜が始まる日。**行の無い日は「いつもどおり」**なので、空の書類が正しい状態。60日ぶんまで。
書くのは `POST /schedule`・`DELETE /schedule/{日}`（あやとだけ）で、書くついでにおとといより前を掃く。**誰でも読める**ので、発表していない予定を入れない

**`island/state`** — 島の状態（トップレベルの欄は4つ）

```
island/state
  stats: {                        python/island_daily_stats.py が毎晩
    streams: number               videos の全行数
    streamDays: number            actual_start_time のある日数（JST）
    since: "YYYY-MM-DD"           最初の配信日（JST）
    comments: number              TEXT の件数（ボットを除く）
    people: number                のべ人数
    activeFriends: number         直近90日で5日以上来てくれた人
    recentPeople: number          直近90日に来た人
    latest: [{ video_id, title, date }]   最近の配信5本。**鍵は video_id**
    updatedAt: "YYYY-MM-DD"       **文字列。数値ではない**
  }
  fund: {                         同じジョブが毎晩
    superchat: number             スパチャの合計
    people: number                出した人の数（のべではない）
    days: number                  何日ぶんで数えたか
    updatedAt: "YYYY-MM-DD"       **UTC 切り**（`fund_daily.py` が
                                  `datetime.now(timezone.utc)`。ほかは JST 切り）
  }

> **`GET /island-api/fund` の `updatedAt` は、いつ引いても `null` で返る。**
> 書く側は上のとおり日付の文字列だが、読む側（`islandApi.ts` の
> `num(f.updatedAt) || null`）が数に変換するので必ず落ちる。
> **いまは誰も困っていない。** `site/` はこの欄を1か所も読んでいないし、
> 画面に「いつの数字か」を出してもいない（2026-09-15 に本番で確認）。
>
> **次に「いつの数字か」を出したくなった人へ。** 読む側だけ直すと、
> こんどは **UTC 切りの日付を JST の画面に出す**ことになる。島のほかの
> 日付は全部 JST の0時で切ってある（2.3）。直すなら書く側から揃える。

  current: {                      **畳んだ**（3.5）。読む面も書く口も無い。古い字が残る
    place / word / week / theme / updatedAt
  }

  nordic: {                       あやとが手で（旅の事実を書く口）           
    arrivedOn: "YYYY-MM-DD"|null  ストックホルムに着いた日
    endedOn:   "YYYY-MM-DD"|null  旅が終わった日。**着いた日とは別**
    updatedAt: number
  }
```

**`islandChannels/{channelId}`** — 配信に来たことがある人ぶん（2,260人）

| 項目 | 型 | 中身 | 誰が |
| --- | --- | --- | --- |
| `name` | string | いま名乗っている名前 | `python/island_channels.py` |
| `lastAt` | string | 最後に喋った時刻 | 同上 |
| `days` | number | **一緒にいた日数**（全期間・日本時間で数えた日数）。島の状態の `residentDays` の元。**口はチャンネルIDのままでは返さない**——`islandCharacter.channelId` でキャラクターの書類IDに移し替えてから返す（`docs/island-api.md`） | 同上 |
| `photo` | string \| null | YouTube のプロフィール写真 | `python/island_channel_photos.py` |
| `photoAt` | string | 写真を入れた時刻 | 同上 |
| `updatedAt` | string | | 両方 |

**写真は1日500人まで。** 順は（1）ログインしたことがある人 →（2）まだ写真が
無くて最近来た人 →（3）残りをチャンネルID順に、日ごとに窓をずらして。
2と3は直近90日に来た人だけ。500人ずつなら5日で1周する。
**変わらなかった人には `photoAt` を書かない**（[`island-db-notes.md` の8](./island-db-notes.md)）。

**`islandUsers/{uid}`** — ログインした人

| 項目 | 型 | 中身 | 誰が書くか |
| --- | --- | --- | --- |
| `name` | string? | 島に出す名前。**ハンドル > チャンネル名**の順。どちらも無い人は持たない。**Google アカウントの表示名は入れない**（下。決定の記録 0030） | ログイン時に自動（`nameWrite`） |
| `handle` | string? | YouTube のハンドル（`@…`） | 自動。**引けなかった人は1日1回だけ追いに行く** |
| `handleAt` | string? | ハンドルを追いに行った日 | 同上 |
| `channelId` | string | YouTube のチャンネルID | **口が YouTube に訊いて確かめたぶんだけ**（下） |
| `photo` | string \| null | YouTube のアイコンURL | 同上。**確かめの取れた回だけ入れ替える** |
| `nickname` | string? | 島で出す名前（本名以外にしたいとき） | 本人 |
| `showName` | boolean | 名前を島に出すか | 本人 |
| `showPhoto` | boolean | YouTube アイコンを島に出すか | 本人 |
| `admin` | boolean | あやとか（全部の「あやとだけ」の口はこれを見る） | あやと（コンソール） |
| `canDraft` | boolean | 旧。**どこからも読まれない**（#171） | あやと（コンソール） |
| `firstSeenAt` / `lastSeenAt` | number | 初回と直近（ミリ秒） | 自動 |

**`channelId` があって、かつ `showName` か `showPhoto` のどちらかが true の人だけ**が
島の状態の `residents` に載る。何もしていない人の名前は絶対に出ない。
`showName` が false なら名前は `null`、`showPhoto` が false なら写真は `null` で返る。

#### Google アカウントの字は持たない（2026-11-29。決定の記録 0030）

Firebase Auth の利用者の記録と ID トークンには、Google アカウントの**メール・表示名・
プロフィール写真**がひとりでに入る。島はどれも持たないし、出さない。

- **島に出す名前は、ハンドル > チャンネル名だけ**（`functions/src/youtubeOwner.ts` の
  `islandName` / `nameWrite`。読む口も書く口もこの2つを通る）。どちらも無い人は名前を持たず、
  口は「名無しさん」と呼ぶ（付箋の書き手・投げ銭の名前）。名札には名前を出さない
- **島に出す顔は YouTube のアイコンだけ**（`photo` / `islandChannels.photo`）。画面は
  Firebase の `User` の表示名と写真を読まない（`site/lib/auth.tsx`）
- **ID トークンを開くのは `functions/src/idToken.ts`（`verifiedClaims()` / `verifiedUid()`）だけ。**
  uid と、島が Admin SDK で自分で付けた印（`tipTest`。応援所の試しの人）だけを名指しして取り出し、
  ほかはその場で捨てる
- **チャンネルの無い書類の `name` は読まない。** チャンネルの無い人に YouTube の名前は入らないので、
  在ればそれは 2026-11-29 より前に Google の表示名を焼いた残り
- メール・表示名・写真は、Firestore にも、公開の面にも、Functions と Actions のログにも書かない。
  読む所は `python/google_account_selftest.py` の台帳に載った所だけで、増えたら赤

**残りの直しかた。** 2026-11-29 より前は、名前が「ハンドル > チャンネル名 > Google の表示名」の順で
決まっていたので、チャンネルを結んでいない人の `name` に表示名が入っている。ログインしたまま
付箋を貼った人は、付箋の `by` にも同じ字がある。数（2026-09-11 の実測で `islandUsers` は2件。
その後は増えていて、いまの数は道具が出す）と直しは `python/admin/users_google_name.py`:

| どれを | どう |
| --- | --- |
| チャンネルが無いのに `name` がある | `name` を消す |
| チャンネルとハンドルがあり、`name` がハンドルと違う | `name` をハンドルにする |
| チャンネルはあるがハンドルが無く、`name` が `islandChannels` の名前とも違う | 数えるだけ（`{"drop_unsure": true}` のときだけ消す） |
| ログインして貼った付箋の `by` が、いまの島の名前と違う | いまの島の名前（無ければ「名無しさん」）にする |

**回すのは運営が空回し（`{}`）で数を見てから**、`{"apply": true}`。出すのは件数だけ。
Firebase Auth の記録は読まない（読めば表示名を読みに行くことになる）。

#### `channelId` は、名乗りでは入らない（2026-10-13）

**長いあいだ、ここは画面が送ってきた値をそのまま書いていた**
（`POST /me` の `clean(body.channelId, 64)`）。画面は
`youtube/v3/channels?mine=true` を自分で叩いて取っていたが、
**口は一度もそれを確かめていなかった。**

チャンネルIDは公開の値なので、島にログインできる人なら誰でも他人のIDを
名乗れた。名乗った先で開くのは3つ:

| どこ | 名乗れると何が起きたか |
| --- | --- |
| `GET /cards/mine` | その人のカードが全部返る（どの日に投げたか・絵・名乗り） |
| `POST /stampline/mine` | **`islandStampLine.lines` を上書きできる**（3.1 が「戻らない。人の字」と書いている正本。2026-10-14 に口ごと閉じた） |
| `listResidents()` | 島の名札に、その人のキャラクターの絵が出る |

**3つとも「送られた値を信じず `islandUsers` から引き直す」正しい形**で
書いてあった。引き直した先がこの欄だったので、関所が1段ぶん空回りしていた。

いまは `byOwner` と同じ形で、**画面が送るのは合言葉（Google の OAuth
アクセストークン）だけ。`channels?mine=true` は口が自分で引く**
（`functions/src/youtubeOwner.ts` の `ownedChannel()`）。
`mine=true` はトークンの持ち主のチャンネルしか返さないので、
**入口から「名乗る」という言葉が消える。**

- **`channelId` に値が入る道は、`ownedChannel()` ただ1本。**
  `handle` も `photo` も `name` も、同じ返事から取る
- **`channelId` を body に入れて送ると 400。** 黙って無視せず断るのは、
  本番で塞がりを確かめる手がかりを残すため（`island-api.md` 7章）
- **確かめが取れなかった回は、1バイトも書かない。消しもしない。**
  トークンが腐っていても YouTube が落ちていても同じ（書くかどうかは
  理由で変わらない）。すでに結んである人はそのまま。**理由は画面に返す**
  （`/me` の `link`。画面がそれで次の一手を分ける。`island-api.md` 7章・#1469）
- 見張りは `functions/selftest/me_channel_selftest.mjs`（**対照つき**。
  `mine=true` を外す・形を見なくする・`body.channelId` を読む行を戻す、で赤くなる）
- 本番に残った嘘は `python/admin/channel_claim_audit.py` で数える。
  **数えられるのは跡の残るほうだけ**——読んだだけの回はどこにも記録が無い

**`islandDonors/{viewerPk}`** — どねID と YouTube の対応表（#190）

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `viewerPk` | string | どねID（書類IDと同じ） |
| `label` / `handle` | string \| null | Doneru 側の表示名／YouTube のハンドル |
| `channelId` / `channelName` | string \| null | 結んだ相手 |
| `state` | string | 結べたか・分からないか |
| `isOwner` | boolean | あやと本人の寄付か（**カードを自分に配らないため**） |
| `note` | string \| null | あやとのメモ |
| `firstSeenAt` | string \| null | **その人が初めて投げ銭した時刻**（ISO・UTC）。`doneru_donations` の全期間の `MIN(donated_at)` |
| `addedAt` | string? | **画面から足した行だけに付く。** これがある行だけ消せる |
| `editedAt` / `editedBy` / `updatedAt` | | 種に上書きさせないための印 |

**`firstSeenAt` は「その人が来た日」で、「こちらが見つけた日」ではない。**
前は毎晩の取り込みが `now`（ジョブが走った時刻）を入れていた。ジョブは
翌朝 07:41 JST に走るので、前の晩に投げ銭してくれた人の札が必ず翌日に
なっていた。いまは `python/doneru_supporters.py` が
**全期間の `MIN(donated_at)`** を引いて入れる。`doneru_donations` に1行も
無い どねID には**入れない。** 種から入った人など、引きようが無い相手に
「たぶんこの日」を置かないため。

**引く相手は2種類**（#158）。表に無い どねID と、**書類は在るのに
`firstSeenAt` が空の人**。後者を見ていなかったので、画面から先に登録された人
（`POST /island-api/donors/{どねID}`）には永久に入らなかった。あの口は
「まだ来ていない人を先に入れておく」ためのもので、その人が実際に投げ銭した
晩には書類がもう在るため。**口は `firstSeenAt` を書かない**——登録した日
（`addedAt`）と初めて投げてくれた日は別物で、`now` を入れたら嘘になる。

入れるのは**時刻そのもの**で、日付にするのは画面の仕事
（`site/components/me/DonorLinks.tsx` が日本時間で切る。#201・#202）。

**すでに入っている値は、毎晩のほうが絶対に上書きしない**（あとの日付で塗ると
「来た日」が繰り上がる）。ずれている値を直すのは
`python/admin/donors_first_seen.py`（人が押す）。空欄を埋めるほうは
もう毎晩の仕事なので、押さなくても入る。

**`islandStampLine/{図鑑の書類ID}`** — LINE スタンプの、住人のことば（#716）

書類IDは **`islandCharacter` の書類ID**（＝絵のID）。スタンプは「絵 ＋ ことば」で
1人1枚なので、絵と同じ鍵で並べる。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `channelId` | string | **本人を引く鍵。** `islandCharacter.channelId` の**写し** |
| `suggested` | string[] | 提案（**10本**。2026-10-10 から。あやと「候補が少なくてしっくりこない」）。**機械が入れる。本人は触らない**。画面に出るのは口が切る先頭3本（`functions/src/stampLine.ts` の `SUGGEST`） |
| `suggestedFrom` | string[] | **その提案の元になった、打った形。** `suggested` と**同じ長さ・同じ順**。同じ字なら1文字も直していない |
| `suggestedAt` | number | 引いた時刻 |
| `lines` | string[] | **本人が決めたことば**（1本20字・4本まで）。空＝まだ決めていない |
| `pickedAt` | number | この入れ物に入った時刻 |
| `updatedAt` / `updatedBy` | number / string | 最後に書いた時刻と uid |

**書類が在るのは、あやとが選んだ人だけ。** 選ばれかたが「協力してくれた人」なので、
**この入れ物の書類IDを並べると、そのまま投げ銭の順位表になる**
（`docs/island-money.md`「実額は視聴者には一切見せない」）。だから

- `firestore.rules` で**名指しで閉じてある**（ブラウザからは読み書きできない）
- 島の口（`/stampline/mine`）は**2026-10-14 に閉じた**（#860。スタンプは
  2026-10-13 に申請済みで、書き直しても入らない）。**誰が送っても 410** で、
  口からは読みも書きもしない（`docs/island-api.md` 11章）。開いていた頃も
  **パスに id を取らず**、他人を名指しする道は1本も無かった。
  `/me` の欄も全員ぶん消した
- **焼き込み（`site/content/*.ts`）にも git にも入れない。**
  種をまくのは `python/admin/stamp_line_seed.py`（名簿は Actions の
  `repository_dispatch` で渡して、ジョブの頭で伏せ字にする）
- **中身を人が読める形で出すのは `python/admin/stamp_line_table.py`
  （`op: table`）と `stamp_line_dig.py`（`op: dig`。決めかねている人だけを
  深く掘って候補を増やす。**1バイトも書かない**）の2本だけ。**
  行き先は **#716 の本文ひとつ**で、公開の Actions ログには
  件数しか出さない。**強さで並べない**——点の高い順に並べると、それが
  そのまま協力の順位表になる。出す数は「その人がその字を打った回数と日数」と
  「その字を島で何人が言ったか」まで
- **あやとが「この字が名セリフだ」と挙げたぶん（採点表）も、git に書かない。**
  名前と字の組は、10人ぶんでも「選ばれた25人の一部」そのもの。
  渡すのは `repository_dispatch` の `client_payload` の `check`
- **深掘り（`op: dig`）は、名前を1つも渡さずに押せる。** 渡さなければ
  「`suggested` が2本以上残っていて、本人も `lines` を書いていない人」＝
  **まだ決めかねている人**を入れ物から自分で集める。決めた人は `arrange` が
  1本だけ置くので、決まったかどうかが入れ物の中だけで分かる
  （`repository_dispatch` は既定ブランチのものしか走らないので、枝のまま
  試せる `workflow_dispatch` から押すための道。あちらの入力は公開ログに出る）
- **手直し（`op: arrange`）は、書類IDの代わりに名前でも指せる**
  （2026-10-12）。あやとが返してくるのは名前だけで、**書類IDは
  このリポジトリのどこにも無い**（`docs/` にも置かない）。突き合わせは
  `stamp_line_suggest.people()` ＋ `fold_name()` の使い回しで、
  **同じ呼び名が2人に付いていたらどちらにも置かない**

**`suggested` に何を入れるかは `python/stamp_line_pick.py`**（2026-10-10 から
「**名セリフか**」で選ぶ。あやと「**「うん」とか出すのやめて。採用するわけない。
個性がなさすぎる**」「もっと**このセリフがその人っぽい！**ってのがあるはず」）。

```
門: 島で4人以上が言っている字は、その人の名セリフではない
点 = らしさ² × ∛回数 × 短さ
```

- **門（何人が言ったか）が、個性のない字を落とす唯一の関所。**
  重みではなく門なのは、重みだと回数の多さで押し返されるから
  （「うん」は 296回ある）。しきいは**当てて決める**——
  `stamp_line_suggest` の下見が6通り当てて、
  「あやとが挙げた名セリフが出た本数」と「個性のない字が残った本数」を並べる
- **らしさは2乗。** 2026-10-09 版はここを √ で弱めていて、
  **それが「日常度を主軸にしたら、いちばん個性のない字が上に来た」の原因**
- **回数は3乗根。** 効かせるが殴らせない。回数で殴ると、
  回数の少ない名セリフ（「まめまめキューン」の形）がいちばん先に落ちる
- **島でその人しか言っていない字は、1回でも候補にする**
- **日数は点に入れない。同点のときの並べ替えだけ**（2026-10-09 版は主軸だった）
- 日数は**配信の日**で切る（`published_at` を6時間戻してから日本時間の日付）
- **数える前に、1行を言い切りごとに切り、後ろにくっついた島のことばを剥がす。**
  「たのしかった！ おやすみなさい！」の前半と、「イケオニこんばんは」の
  「イケオニ」は、行まるごとだけを数えると**1回も数えられない**。
  剥がす相手も語の表では持たない——**島で8人以上が言っている字だけ**剥がす
- **切るのは言い切りの印（。！？）と空白。** 空白で切るのをやめてみたら、
  「◯◯ ◯◯」と繰り返す行から名セリフが**1回も数えられなくなった**
  （回数が 3 から 1 に落ちて、候補の10本から外れた。2026-10-10 の実測）。
  切れ端が丸ごとに勝つ心配は、**同点なら長いほうを先に並べる**ことと
  **言い方が重なるものを1本に畳む**ことで消えている
- **剥がすのは末尾だけ。頭は剥がさない**——頭を剥がすと語尾だけの切れ端が
  残る（「あやとちゃん」から「あやと」を剥がして「ちゃん」が1位に来た。同じ日）
- **剥がしは回数を足すだけで、新しい字を作らない。** 剥がしてよいのは
  (1) 元の行がそのままでも使える長さ（20字以内）のとき、
  (2) 残った字が**島のどこかで1行まるごと言われている**ときの両方
  （在るかどうかは**畳んだ形**で見る。片仮名と平仮名で打ち分けている人が
  居るので、鍵のままだと「いけおにー」が在るのに「イケオニ」が剥がせない）。
  どちらも 2026-10-10 に踏んだ——長い行の尻尾が落ちて
  「あとは雨の日に滑らなさ」のような**途中で切れた字**が候補の3〜10番を埋めた
- **1回しか言っていない字を候補にしてよいのは、その人がその行を丸ごと
  そう打ったときだけ。** こちらが切った・剥がした切れ端は、1回では
  「その人が言った」と言えない
- **切った字・剥がした字が候補になるのは、島のだれかが1行まるごと
  そう打っているときだけ**（畳んだ形で見る）。これで
  **候補はぜんぶ「だれかが1行まるごとそう打った字」**になる。
  無いと「あや ちゃん」の後ろ半分（「ちゃん」63回）が上位に来る
- **短さの下駄は 12字まで下駄なし**（8字だった）。8字だと、
  11字の名セリフが同じ回数の7字の字に負けて10本から落ちる（同じ日）
- **語の表（禁止ワード）は作らない。** 表を作ると、表の外でまた同じことが起きる。
  **そのうえで、落ちていることは毎回対照で当てる**
  （`stamp_line_pick_selftest.py` に `BREAK=gate`。門を外すと赤くなる）

**`suggested` の字は、打った形そのままとは限らない**（あやと 2026-10-09
「その人いいそう！！！ってならば良いから少しアレンジしてもいいよ」）。
機械が触ってよいのは**末尾の句読点を落とす1つだけ**で、送り仮名も語尾も
丁寧語も関西弁も絵文字の癖も触らない。**元の字は `suggestedFrom` に残る**——
残さないと、表で「直したもの」と「直していないもの」が見分けられない。

**`channelId` は写しで、正は `islandCharacter.channelId`**（3.4）。
写しを持つのは、本人を引くのに2回読まないため。図鑑の側が変わったら
`stamp_line_seed` を流し直して写し直す。**`channelId` が空の人は、この口から
自分のぶんを引けない**——図鑑に channelId の無い人が本番に18人いる（3.4）。

**`lines` は1本の欄にまとめてある。** 「選んだ1本」と「足した案」を別の欄にすると、
どちらがスタンプに乗るのかが欄の形で決まらない。**並びの先頭が答え。**

#### b. その日の出来事・写真・カード・投げ銭

**`islandStreamEvent/{id}`** — その日の出来事（#202）

写真・動画・カードを、日付と一緒に結ぶ入れ物。北欧◯日目も、Git 側の企画の種も
同じ入れ物に入る。**書くのは、あやと（種入れの道具・動画を結ぶ口）だけ。**
読むのは机の「配信」（`GET /island-api/nextplans`）・写真を貼る先
（`GET /island-api/streamevents?day=`）・カードの組み立て。

もとは視聴者さんが企画を出す入れ物（#161）だった。出す・育てる・ハート・段の口は
#1281 で畳み、**その欄を読む所も書く所も無い。** 採らなかった提案が `hidden` のまま
字を残して3件入っている（2026-11-23。本番19件）。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `title` | string | 題（60字） |
| `when` / `date` | string | 画面に出す言い方と、数えるための日（YYYY-MM-DD） |
| `note` `tags` `place` `about` `links` `photos` `embeds` | — | 出来事の説明。**机の「配信」は読まない**（題・日付・動画だけを読む）。口はそのまま返す |
| `planId` | string? | Git 側の企画の slug（`content/projects.ts`）。**Git 側1つに結ぶ行は1つだけ** |
| `videoIds` | string[] | **この出来事のものだと決めた配信**。あやとだけが足せる（`POST /nextplans/:id/videos`） |
| `source` | string? | `git-plan` / `nordic-day`。種から入れた行の印。**写真を貼る先として「結ばれている」とみなす印は、これか `planId`**（`eventsOnDay`） |
| `archived` | boolean | しまってあるか。しまった行は一覧に出ない |
| `mergedInto` | string? | 二重だった行を畳んだとき、残したほうのID（`plans_relink.py`） |
| `hidden` | boolean | 隠すとき。**カードの組み立てからも落ちる** |
| `createdAt` / `updatedAt` | number | ミリ秒 |
| ~~`by` `uid` `cid` `hearts` `status` `board`~~ | — | **読む所も書く所も無い**（#1281）。視聴者さんの提案だった行に字が残る。`board` は掲示板の一覧の仕分けだった |
| ~~`ip`~~ | — | **もう無い**（2026-09-13・#293） |

一度、Git 側1つに2行が結ばれていたことがある — [`island-db-notes.md` の9](./island-db-notes.md)。

**`islandStreamEventImage/{imageId}`** — 企画に付く画像（旧 `nordicPhotos`）

**書類IDは移行の前後で変えない。** カードのIDが `<画像のID>__<チャンネルID>` なので、
変えると動かしてあるカードがはぐれる。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `streamEventId` | string | どの企画のものか。**空でよい**——企画の立っていない日にも貼れるし、カードもできる。あとから結べる |
| `role` | string | `card` / `gallery` / `cover`。**カードになるのは `card` だけ** |
| `day` | string | その日（YYYY-MM-DD）。**カードの軸はここ**（1.3）。貼る口が必ず書くので、企画の有る無しに関わらず決まる。旧・北欧の画面が日ごとに並べるのにも使う |
| `videoIds` | string[] | **この写真はこの配信のもの**（11文字・40本まで）。0時をまたいで配信が2本に割れた晩に、後半を人が拾う道。**空なら、付いている企画の `videoIds` に落ちる。** 口は `POST /streamevents/images/{id}`、**画面はまだ無い** |
| `storagePath` | string | Cloud Storage の道（4.4） |
| `url` | string | 合言葉つきの URL |
| `w` / `h` | number | 寸法（0〜20000） |
| `note` | string | 一言（200字まで） |
| `takenAt` | string | 撮った日。送らなければその日 |
| `sortOrder` | number | 並び（0〜9999） |
| `uid` | string | 貼った人（あやと） |
| `at` / `createdAt` / `updatedAt` | number | ミリ秒 |

**何が写っているかのタグは、ここには持たない。** 写真の id で指す台帳 `site/content/cardPhotos/` に在る（`docs/card-import.md` 7章）。

**1枚は1つの企画にしか付かない。** 1日に企画は何本でも立つので、貼るときの
既定は「その日のいちばん古い企画」。あとから付け替えられる（カードも作り直す）。
**1本も立っていなければ空のまま貼る。** 貼る画面もそう言っている
（「この日に立っている企画はありません。写真はこのまま貼れます。」）。

**`islandCards/{cardId}`** — 配られたカード（#173・#202 で作り直し）

**書類IDは `<画像のID>__<チャンネルID>`。** 決め打ちなので、2か所から作っても
同じ書類になる。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `channelId` | string | もらった人。**誰の絵が乗るかも、まずこれで決まる**（2.4） |
| `streamEventId` | string | どの企画のカードか。**空のこともある**（企画の立っていない日。画面の札は `day` から引くので、空でも困らない） |
| `streamEventImageId` | string | どの画像か |
| `day` | string | **その写真の日**（YYYY-MM-DD）。画面が札を引く。**投げ銭の日ではない**——入れると、0時をまたいだ晩に同じ写真から出たカードが2つの日付に割れる。**1枚の写真から出たカードは全部同じ日付** |
| `earnedAt` | number | もらった時刻（＝投げ銭の時刻） |
| `nameSnapshot` | string \| null | **投げたときに名乗っていた名前**（台帳の `displayNameSnapshot` の写し）。名簿が `channelId` を持っていない人の**絵の受け皿**と、**名前を出してよいかの判定**に使う |
| `x` / `y` / `rot` / `scale` | number | 置き方。`x` `y` は 0〜1、`y` は**足元**の高さ。`rot` は ±180、`scale` は 0.2〜3 |
| `movedBy` / `movedAt` | | 本人が動かしたときだけ |
| `createdAt` / `updatedAt` | number | ミリ秒 |

| いつ作るか | 誰が |
| --- | --- |
| 画像を貼ったとき | `functions/src/streamEvents.ts` の `mintForImage` |
| 毎日 | `python/island_cards.py` |

**両側から埋めて、どちらが先でも同じ結果になるようにしてある。** 片方だけだと
「画像が先で投げ銭が後」の日か「貼った夜」のどちらかが空になる。
**当たり方の式も両側に同じものを置く**（`imageDay` / `tipDay` ↔ `image_day` /
`tip_day`）。片方だけ持っていた時期があり、本番の数字がずれていた。

**「写真はあるのに0枚の日」は、組み立てとは別に数える**（`python/card_gap_watch.py`。
毎晩 `tips_after_doneru.yml` から）。組み立ては、自分の当たり方が壊れていることを
自分では言えない（[`island-cards.md`](./island-cards.md) 2章）。

**平置きにしてあるのは索引の都合** — [`island-db-notes.md` の6](./island-db-notes.md)。

**`islandTips/{tipId}`** — 投げ銭の台帳（#202）

**YouTube のスパチャと Doneru の寄付を1本にしたもの。** あやと島カードはここから
組み上がる。`python/island_tips.py` が毎日置く。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `sourceEventId` | string | 元のID。`yt:<videoId>:<eventId>` か `doneru:<donationId>` か `island:<checkoutSessionId>`。**一意** |
| `source` | string | `youtube_superchat` / `doneru` / `island`（島で受けた投げ銭。決定の記録 0017） |
| `channelId` | string \| null | YouTube のチャンネル。Doneru は `islandDonors` を通して引く。紐付いていなければ null |
| `day` | string | **日本時間で切った、投げた瞬間の日**（YYYY-MM-DD）。**配信日ではない**——0時をまたいだ晩は、後半に投げた人がここで翌日になる。カードの当たりは下の `videoStartedAt` を先に見る（2.3） |
| `donatedAt` | number | 出された時刻（ミリ秒） |
| `videoId` | string \| null | どの配信か。**Doneru のぶんは、時刻を配信の時間帯に当てて埋めている。** 配信していない時間のものは null |
| `videoStartedAt` | number \| null | **その配信が始まった時刻。カードの「配信日」はここで決まる**（`tipDay` / `tip_day`）。落とすと補正がまるごと死ぬので、`python/island_tips.py` が BigQuery の `started_ms` から必ず入れる |
| `amount` | number \| null | 視聴者が払った額 |
| `currency` | string | `JPY` ほか。**外貨が混ざる**（本番の380件に ₪ と CA$ が1件ずつあった） |
| `settlementAmount` | number \| null | 手数料を引いた額（Doneru と島の投げ銭。島の投げ銭は Stripe の `balance_transaction.net`） |
| `displayNameSnapshot` | string \| null | そのときの表示名 |
| `viewerPk` | string \| null | どねID（Doneru だけ） |
| `createdAt` / `updatedAt` | string | ISO8601 |

**書類IDは `sourceEventId` の SHA-1 の頭32文字。** 生の値を使わないのは、
YouTube の `event_id` が Base64 風で `/` を含みうるから。
**同じ寄付なら毎回同じIDになるので、流し直しても増えない。**

**金額は持つが、外に出さない** — [`island-db-notes.md` の10](./island-db-notes.md)。

**`islandSiteTips/{checkoutSessionId}`** — 島で受けた投げ銭（決定の記録 0017・#1405）

**書くのは `functions/src/tip.ts` の `recordPaid` 1本**（決定の記録 0023）。呼ぶのは3か所——
Stripe の知らせ（`checkout.session.completed` の払い済み・`checkout.session.async_payment_succeeded`）、
払った本人の確かめ（`GET /tip/status`）、1時間ごとの照合（`functions/src/tipReconcile.ts`）。
3つとも同じ取引に入る。書類IDは Stripe の Checkout Session の ID なので、
**どの道から何回来ても1件のまま**（豚にも1回だけ足す）。
毎晩 `python/island_tips.py` がここを読み、`islandTips`（`source: island`）へ畳む。
台帳の書き手は `island_tips.py` の1本のまま。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `livemode` | boolean | Stripe の本番の支払いなら真。**Stripe の印をそのまま持つ**（署名を確かめた知らせの `livemode`・鍵で引いた Session の `livemode`。画面から来た字は見ない）。鍵を本番とテストの2本持つようになってからは（決定の記録 0029）、**偽の行は試しの人（custom claim `tipTest`）のテストの支払い**か、本番の鍵に替える前の支払い。**偽の行は、台帳・貯金箱・貢献額・机の数・本番のアラート・配信のチャットのどれにも入れない** |
| `uid` | string | 投げた人の `islandUsers` の書類ID |
| `channelId` | string | 投げた人の YouTube のチャンネル。**口が `islandUsers/{uid}.channelId` から引く。送られてきた値は見ない** |
| `displayNameSnapshot` | string | アラートに出した名前（そのときのチャンネル名） |
| `amount` | number | 払った額（円）。**Stripe が知らせてきた額**を入れる。画面から送られてきた額は使わない |
| `currency` | string | `JPY` だけ |
| `message` | string | メッセージ。**70字まで**（Doneru であやとが設定している字数。2026-11-23 に読んだ値） |
| `effect` | string \| 無し | 応援した人が選んだ配信エフェクト（決定の記録 0038）。**口がその額で選べるものかを確かめてから** Stripe の `metadata` に写し、知らせから戻す。選ばなかった・選べる前の行には無い（アラートは額の段の演出を出す）。**`none` は「演出なし」を選んだ行**（決定の記録 0050。どの額でも入る。アラートは演出を重ねない） |
| `wish` | string \| 無し | キャラクターの希望（決定の記録 0050）。**100字まで**（`TIP_WISH_MAX`）。**キャラクターがまだ島に居ない人が書いたときだけ**入る（口が `islandCharacter` を `channelId` で引いて、居れば捨てる）。Stripe の `metadata.wish` から戻す。**配信・アラートの1枚・チャット・ログには出さない。** 読むのは机の履歴（`GET /fund/feed`）とキャラクターを作る運営（`.claude/skills/viewer-keywords`） |
| `paidAt` | number | 払い終わった時刻（ミリ秒。Stripe の `created`） |
| `paymentIntentId` | string | Stripe の支払いの ID（返金・払い戻し請求を引くため） |
| `settlementAmount` | number \| null | 手数料を引いた額（Stripe の `balance_transaction.net`）。引けなければ null |
| `status` | string | `paid` / `refunded` / `disputed`。**払われていない支払い（後から確定する支払いのまだ・落ちた）の行は作らない** |
| `via` | string | どの道で書いたか。`webhook`（知らせ）/ `status`（払った本人の確かめが先に書いた）/ `reconcile`（照合。**知らせが届かなかった**。アラートもチャットも鳴らしていない）。2026-11-28 より前の行には無い（知らせで書いたもの） |
| `createdAt` / `updatedAt` | string | ISO8601 |

**ルール: 読みも書きも閉じる**（`islandTips` と同じ）。書くのは Admin SDK だけ。

**読む側は、本番で、いまも `paid` のものだけを数える。** 判定は
`python/fund_box.py` の `island_counts()` 1本（台帳・貯金箱・キャラクターの洗い出し）と、
その写しの `functions/src/fundDesk.ts` の `islandTipYen`（机の履歴・もう一度出す・内訳。
`functions/selftest/fund_docid_selftest.mjs` が同じ入力で突き合わせる）。
**`livemode` や `status` で絞りながら `paidAt` で並べない**（複合索引が要る。#168）。
`paidAt` の単一フィールドで並べ・切って読み、手元で絞る。

**`islandAlertFeed/{合言葉}`** — アラート画面がリアルタイムで購読する1枚（決定の記録 0017）

**島の投げ銭を、約1秒でアラートに届けるための1枚。** 書類IDはアラートの合言葉
（`islandUsers.alertboxId`。32桁の16進）。アラート画面はこれを Firestore の
リアルタイム購読で読む。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `seq` | number | 書くたびに1つ増える。アラート画面は、前に見た `seq` より大きいものだけ出す |
| `items` | array | 直近20件まで。1件は `{seq, who, yen, text, at}`。**配信のアラートに出すものだけ**（名前・額・メッセージ・時刻）。`channelId`・`uid`・Stripe の ID は入れない |
| `updatedAt` | string | ISO8601 |

**ルール: `get` だけ開ける。`list` と書きは閉じる**（`docs/island-standards.md` 29.4）。
合言葉を知っている人だけが1枚を読める。**テスト環境の支払いは、テスト用の合言葉の1枚にだけ書く。**

**`islandFundSuperChats/{書類ID}`** — 豚の貯金箱に入ったスパチャの控え

**入り口が3つある**（OBS のアラートボックス・毎晩の BigQuery 拾い直し・
手入れ）。3つが同じスパチャを指したときに1件へ潰れるよう、
**書類IDを中身から決める。**

| 書類IDの形 | どこから |
| --- | --- |
| 26文字の item id | アラートボックス（`LCC.…` をほどく）／BigQuery（`event_id` をほどく）。**この2つは同じところに着く** |
| `manual-<日付>-<8桁>` | 手入れ（画面 / `fund_add`）。`sha1(日付\|額\|名前)` の頭8桁 |
| `manual-1` … `manual-16` | GAS の表から移した16件。**IDを変えない**（移行を2回流すと増えるため） |

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `yen` | number | 円。**半分にする前**の、その人が出した額 |
| `at` | string \| null | ISO8601。手入れは `T00:00:00+09:00`（時刻は分からない） |
| `day` | string | JST の日。**どの入り口からも必ず書く**（並べ替えの鍵） |
| `who` | string | 出した人の名前。分からなければ空 |
| `currency` | string | `円`。**円しか入れない**（豚も GAS も円しか足していない） |
| `src` | string | `alertbox` / `bigquery` / `manual` |
| `from` | string | `gas` / `island-api`。どの道を通ったか |
| `text` | string | **投げてくれた人が書いた本文**（2026-09-25 から）。名前と同じ扱い |
| `claim` | string | `<日付>\|<額>`。**手入れにだけ付く二重よけの札**（下） |
| `claimedBy` | string \| null | その札を使った item id |

**`claim` が無いと、手で入れた1件が翌晩2件になる。** 手入れの書類IDは
`manual-…`、BigQuery のほうは26文字の item id なので、**書類IDでは重ならない。**
毎晩の掃除（`python/fund_daily.py`）は同じ日・同じ額の札を探して、
見つかれば足さずに札を使い切る。札は1件に1回しか使えないので、
同じ日に同じ額のスパチャが2つあれば2つめはちゃんと足される。

**読めるのはあやとだけ**（`GET /fund/feed`）。名前と額と本文が1件ずつ並ぶ。
`firestore.rules` でも閉じてある。

**`text` を入れはじめたのは 2026-09-25。** それより前の516件には入っていない。
口（OBS が叩く `POST /alertbox/{合言葉}/superchat`）を通ったぶんにしか
付かないので、**毎晩の掃除が BigQuery から拾ったぶんにも付かない。**
`python/superchat_text.py` が毎晩あとから足す（**既にある書類にだけ。
新しくは作らない**——入れる係を2つにすると、どちらの決めにも従わない行が残る）。

**`islandFundDonations/{donation_id}`** — Doneru の投げ銭を1件ずつ写したもの

**Doneru の API は累計1つしか返さない。** 1件ずつは BigQuery
（`doneru_donations`。2026-09-25 実測で 1,027行・2024-12-20 から）にしか無く、
Functions から BigQuery は引けないので、`python/doneru_ledger.py` が毎晩写す。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `yen` | number | 円 |
| `at` | string | ISO8601（日本時間）。**履歴の並べ替えの鍵** |
| `day` | string | JST の日。**期間で切るのはこれ** |
| `who` | string | 出した人の名前 |
| `text` | string | 書いてくれた本文 |
| `status` | string | `振込完了` / `振込待ち` ほか |
| `viewerPk` | string | どねID（`islandDonors` と同じ鍵） |
| `src` | string | `doneru` |

**額の正はここではない。** 豚に出る Doneru のぶんは、いまも向こうの
ウィジェットの累計（`doneruNow()`）。ここは**履歴と、期間で切った内訳**の
ための写しで、合計の計算には1バイトも使わない。内訳の「開始時点」は残差で
出しているので、**写しがずれても豚の額は1円も動かない。**

**「いつまで入っているか」は取り込みが決める。** `islandFundHealth/donations`
の `okDay` は `islandDoneruHealth/last.okDay`（＝Doneru の取り込みが最後に
入った日）をそのまま写したもの。cookie が3日前に切れていれば写しも3日前まで
なので、**自分が走ったことを「新しい」と言わない。**
札が無い／`count` が 0 のときは、画面が内訳を1行も出さない。

**`islandFundReplay/{アラートボックスの合言葉}`** — もう一度出す指示（2026-09-25）

書類IDが**配信の合言葉**（`islandUsers/{uid}.alertboxId` の32桁）。
`islandRemote` と同じ形で、**書くのはあやとだけ、読むのは合言葉を知っている人だけ。**

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `seq` | number | サーバーの時刻（ミリ秒）。**必ず前より大きい** |
| `kind` | string | `superchat` / `donation` / `island`（島の投げ銭。決定の記録 0017・0034） |
| `id` | string | もとの1件の書類ID（`kind` ごとに `islandFundSuperChats`・`islandFundDonations`・`islandSiteTips`） |
| `yen` / `who` / `text` | | **台帳から組んだもの**。押した人が送った字は通らない |
| `by` | string | 押した人の uid |

**同じ1件を1分のうちにもう一度頼まれても、`seq` を進めない**（二度押しで
二度出さない）。**2分より古い指示は配信へ返らない。** 詳しくは
[`island-api.md`](./island-api.md) の 1.1。

**`islandFundSpends/{書類ID}`** — 出費。**「もらったお金の行き先」の台帳**

書類IDは `<日付>-<sha1(日付|題|額) の頭8桁>`。**2回入れても増えない。**

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `day` | string | JST の日 |
| `title` | string | 何に使ったか |
| `yen` | number | 円 |

**ここがいちばん大事な台帳**（#639。あやとの決め 2026-09-24）。
「財布は1つ。**0から貯め直すのは、前の目標のぶんを支出として書くことで
起きる**」——日付で区切らないのは、そうしないと「もらったお金を何に使ったか」
の管理が漏れるから。だから**目標の切り替えも、ここに1行増える。**

合計は焼き直し（`island/state.fund.box.spend`）に乗り、符号を反転した
`start`（負の数）が豚の `startAmount` になる。

**`islandFundGoals/{開始日}`** — 目標。**書類IDが開始日そのもの**

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `from` | string | 開始日（＝書類ID） |
| `to` | string \| null | おわった日。**入っていれば終わったもの** |
| `label` | string | 名前。配信の豚のバーの上に出る |
| `yen` | number | 目標額。バーの高さ |
| `use` | string \| 無し | 使いみち（決定の記録 0050。120字まで）。机（`/me/desk` の貯金箱「いまの目標の使いみち」）が `POST /fund/goals` で書く。空の字は「無い」。焼き直しで `island/state.fund.box.goal` にそのまま写り、`GET /state` の `fundGoal` で応援所の上に出る。配信の豚には出ない |

**いまの目標は「`from` がいちばん新しい1件で、`to` が空いているもの」**
（`python/fund_box.py` の `read_goal`）。閉じていたら「いまは目標が無い」で、
1つ前へは遡らない——**目標は同時に1つ**という決まりだから。

**だから、打ち間違えた未来の日付の目標を「閉じる」と、いま走っている
目標が島から消える。** 消す口（`DELETE /fund/goals/{from}`）が在るのは
そのため。

**`islandFundHealth/{last, donations, superchatText, tipReconcile}`** — 毎晩の札と、照合の札

| 書類 | 書くもの | 何を言う札か |
| --- | --- | --- |
| `last` | `python/fund_daily.py` | 掃除が通ったか |
| `donations` | `python/doneru_ledger.py` | ドネの写しが**いつまで**入っているか（`okDay` `count` `yen`）。**画面が内訳を出してよいかは、ここで決まる** |
| `superchatText` | `python/superchat_text.py` | 本文をあとから何件足したか |
| `tipReconcile` | `functions/src/tipReconcile.ts`（定期実行。毎時） | 島の投げ銭を Stripe と突き合わせた結果（決定の記録 0023）。下の表 |

**`last`・`donations`・`superchatText` の3本に書ける道は2つだけ。** 画面（`/me/desk` の「貯金箱」→
`functions/src/fundDesk.ts`）と、GitHub Actions（`python/admin/fund_add.py`）。
**書類IDの式は `python/fund_box.py` が正で、TypeScript 側はその写し。**
ずれていないことは `functions/selftest/fund_docid_selftest.mjs` が
毎 PR で突き合わせる（同じ入力を両方に食わせて、1文字でも違えば落ちる）。
口の一覧は [`island-api.md`](./island-api.md) の 1.1。

**`islandFundHealth/tipReconcile`** — 島の投げ銭の照合の札（決定の記録 0023）

**書くのは照合（`functions/src/tipReconcile.ts`）だけ。毎回まるごと置き換える。** 読むのは
`python/tip_watch.py`（`.github/workflows/tip_watch.yml`）だけで、中身を issue 1本に映す。
**数と Stripe の ID の頭（16字）と、何が食い違ったかの名前だけ**を持つ（issue は公開）。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `checkedAt` | string | 照合した時刻（ISO8601）。3時間より古ければ `tip_watch` が「止まっている」と issue に出す |
| `ok` / `why` | boolean / string | 窓の中を全部見られたか（**回した鍵の全部で**）。見られなかった理由は `no-key`・`stripe`・`truncated`（片方の鍵だけしくじっても `ok` は偽。`stripe` を先に出す） |
| `livemode` | boolean | 本番の鍵（`sk_live_`・`rk_live_`）でも照合したか。テストの鍵だけなら偽（`python/tip_watch.py` は `modes` の無い前の札でだけ読む） |
| `modes` | string[] | 照合した鍵の種類（`live`・`test` の順。決定の記録 0029）。鍵が1本も無ければ空。`python/tip_watch.py` が issue の「見ているのは〜の支払い」（本番・テスト・本番とテストの両方）に使う |
| `windowDays` | number | 遡った日数（Session を作った日で数える） |
| `sessions` / `fresh` | number | 窓の中の島の払い済み Session の数 / 記録が無いが払って30分より新しく、触らなかった数 |
| `recoveredNow` / `recoveredCount` / `recovered` | number / number / string[] | この回に照合が書いた数 / 窓の中で `via: reconcile` の数と ID の頭（20件まで） |
| `mismatchedCount` / `mismatched` | number / `{id, what}[]` | 額（`amount`）・本番かどうか（`livemode`）・返金の状態（`status`）が食い違う数と中身。**直していない** |
| `unfixableCount` / `unfixable` | number / `{id, what}[]` | 書けなかった数と中身（`fields` 島の印はあるが欄が欠けている・`write` 書くのがしくじった） |

**ルール: 読みも書きも閉じる**（`islandFundHealth` のほかの札と同じ）。書くのは Admin SDK だけ。

**`islandFundConfig/tip`** — 島の投げ銭の設定（決定の記録 0017・#1405）

**島にひとつ。** 口（`/tip/checkout`・Stripe の知らせを受ける口）が読む。

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `ngWords` | string[] | 禁止ワード。**Doneru であやとが設定している禁止ワードを写したもの**（2026-11-23 に読んだときは191語）。メッセージに1語でも入っていれば `/tip/checkout` が断る。**リポジトリにも公開のログにも出さない** |
| `ngWordsSyncedAt` / `ngWordsSource` | string | 写した時刻と、どこから写したか（`doneru`） |
| `testAlertboxId` | string | テスト環境の支払いを書く `islandAlertFeed` の合言葉（32桁の16進）。本番のアラートの合言葉とは別 |

**`ngWords` を書くのは `python/admin/tip_ngwords_sync.py` だけ**（`run_admin_script`。既定は下見、`{"apply": true}` で書く。
取れなかった・0語のときは書かない——0語で上書きすると守りが黙って消える）。

**`islandFundConfig/doneru`** — Doneru の鍵（#639）

**島にひとつ。書類は `doneru` の1件だけ。**

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `goalKey` | string | Doneru の goal key。**32桁の16進**。形が違えば読む側が弾く |

**なぜ目標（`islandFundGoals`）の中に置かないか。** 鍵は Doneru 側の
目標ウィジェット1つを指していて、`doneruNow()` が引くのは**そのウィジェットの
累計**。貯金箱の合計はそれを丸ごと足している（2026-09-24 の実測で 194,820円）。
目標に紐づけると、`fund_add {"kind":"goal","from":"<次の日付>"}` を1回打った
だけで新しい書類に鍵が無くなり、**目標を作るというふつうの操作が、黙って
合計を 194,820円 落とす。** 島の側の実物もそう言っている——いま走っている
目標は `islandFundGoals/2026-07-27` なのに、鍵は `islandGoal/2025-10-24` に
入ったまま生き延びていた。**鍵は目標より長生きする。**

**書くのは `python/admin/doneru_key.py` だけ。** 既定は下見で、
`{"apply": true}` のときだけ旧い書類から写す。**鍵を ARGS に取らない**
（ARGS は公開の Actions ログに出る）。取り替えるときは環境変数
`DONERU_GOAL_KEY_NEW` に入れて押す。出るのは長さ・形・一致したかだけ。

**読むのは `functions/src/islandApi.ts` の `doneruKeyOnly()` だけ。**
環境変数 `DONERU_GOAL_KEY` があればそちらが勝つ（本番の書類を触らずに
差し替えられる逃げ道）。**どちらの側も 32桁の16進しか通さない。**

**読めなかったときに 0 を作らない。** 前に読めた鍵を返し続け、それも無ければ
空文字。空を受けた `doneruNow()` は `null` を返し、`GET /fund` は合計が
0 以下になって 503、`GET /alertbox/{合言葉}/fund` も 503。
**貯金箱が「0円」と出るのは、止まるより悪い**（`island-standards.md` 10章）。

**寿命は結果で違う。** 読めた回は5分、読めなかった回は**30秒**
（`KEY_RETRY_TTL_MS`）。読めなかった回まで5分据え置くと、1回の取りこぼしで
5分ぶん Doneru のぶんが欠けた額（＝503）が出る。

**読めなかった回はログに出る**（`doneru key: miss`。括弧の中が内訳で、
`kept cache`（前に読めた鍵を返した）/ `nothing readable`（1つも無い））。
**鍵そのものは1文字も出ない。**

**`islandGoal/{id}`** — **旧。もう誰も読まない**（#639）

GAS の `Goals` 表（起点・スパチャ・目標額・鍵の4欄）を写しただけの1書類
（`2025-10-24`）。#305 で額が台帳へ移り、**#639 で最後に残っていた
Doneru の鍵も `islandFundConfig/doneru` へ移った。**
`functions/src/islandApi.ts` からも `python/` からも、**もう1回も引かない。**

**消していない。** 理由は2つ——(1) 鍵の写しがそこにしか無い形で残っていて、
戻すときの最後の1本になる、(2) 毎晩の退避に入っているので置いておく害が小さい
（`python/backup/plan.py` の `KEEP`）。**新しく書く仕組みも無い**
（GAS から写していた `goal_backup_nightly.yml` / `goal_migrate.py` /
`goal_backup.py` は #639 で畳んだ。役目が終わったから）。

**次に読む人へ:** この書類の `startAmount` / `superChatAmount` /
`targetAmount` は**古い値のまま凍っている。** どれも本番の額とは関係ない。

**`islandGoalHealth/last`** — **旧。もう誰も書かない**（#639）

`goal_backup.py` が「何回続けて控えを写せていないか」を覚えていた札。
写す仕組みごと畳んだので、中身はその最後の日で止まっている。

#### c. 押した・数えた

**`islandHearts/{noteId_uid|cid}`** — 誰がどの付箋にハートを押したか

ドキュメントIDは `` `${付箋のID}_${uid ?? cid}` ``。**ログイン不要で、解除できる。**
**消す＝解除**なので、書類の有無で持つ。数そのものは `islandNotes.hearts` にある。

| 項目 | 型 |
| --- | --- |
| `at` | number（押した時刻） |
| `note` | string（どの付箋か） |

企画にハートを押す口は #1281 で畳んだ。そのころ押された書類（`plan` の欄を持つ）が
残っているが、読む口は無い。

**`islandRate/{kind_YYYY-MM-DD_uid|cid}`** — 1日の上限

| 項目 | 型 |
| --- | --- |
| `n` | number（その日の回数） |
| `kind` | string（下の表） |
| `day` | string（**UTC で切った日**） |
| `updatedAt` | number |

| `kind` | 上限／日 | 何 |
| --- | --- | --- |
| `sticky` | 20 | テーマへの付箋 |
| `heart` | 120 | ハート。**解除も1回ぶん使う** |
| `poll` | 30 | 今夜のおたずねに投票 |
| `fork` | 30 | わかれ道に投票 |
| `nphoto` | 120 | 写真を貼る（あやと） |
| `nlog` | 60 | 旅の日記を書く（あやと） |
| `visit` | 1 | 「今日はもう数えたか」の印。上限ではなく目印 |
| `ask` | 5 | 非公開の付箋（応援所の問い合わせ。#1480） |
| `askall` | 100 | 非公開の付箋の、**島ぜんぶ**の枠（書類IDの最後は `island`） |
| `step-<段>` | 1 | 応援所の道のりの「この端末はきょうこの段を数えた」の印。**`day` は日本時間**（ほかの行は UTC）。印と数は同じ取引で書く |
| `flow-<出来事>-<来かた>` | 1 | 島に着いた・YouTube へ出たの「この端末はきょう数えた」の印（#1262・決定の記録 0125）。**`day` は日本時間。書類IDの最後は端末IDではなくハッシュ**（`functions/src/flow.ts` の `markOf`）**。着いた面の道は入れない。きのうより前のものは毎晩消す**（`python/island_daily_stats.py` の `sweep_flow_marks`） |
| `tally` | 60 | どの入口が見えて押されたかを、この端末がきょう何回届けたか（決定の記録 0143）。**届けた中身は入れない。`day` は日本時間、書類IDの最後はハッシュ、きのうより前のものは毎晩消す**（`flow-` と同じ） |
| `game-me` | 1500 | 島のくらしを読む（`GET /game/me`。1人ずつ、uid で数える） |
| `game-act` | 800 | 島のくらしの1操作（`POST /game/act`）。**形の違う要求は数えない** |
| `game-market` | 300 | 市場の1操作（`POST /game/market`）。形の違う要求は数えない |
| `game-jewels` | 100 | テスト・運営のジュエルを付ける（`POST /game/jewels`。あやと） |

ハートの解除が1回ぶん使うのは、使わないと同じ付箋で押す・外すを繰り返して
書き込みを無限に起こせるから。

**`islandVisits/{YYYY-MM-DD}`** — その日の訪問者数。`{ n, day, updatedAt }`。
1日1書類なので、Firestore の「同じ書類に毎秒1回」に当たる。数千人まではこれで足りる。

**`islandSteps/{YYYY-MM-DD}`** — 応援所の道のりの、その日（日本時間）の段ごとの**人数**（2026-11-29・#1480・決定の記録 0028）。
`{ day, updatedAt, <段>: 人数 }`。段の名前は `functions/src/steps.ts` の `STEPS` のどれか。**誰が来たかは持たない**
（1日1回の印は `islandRate/step-<段>_<日>_<端末ID>` で、中身は回数と日付だけ）。書くのは `POST /steps` だけ。
**こちらの試しの回（端末IDの頭が `tiptest-`）は、印も数も書かない**（2026-11-30・決定の記録 0037。ログインの前の段も含めて。
数え始めた 2026-11-29 から配った日までの数には、試しの回が入ったまま）。
読むのは毎晩の島の集計（`python/island_daily_stats.py`。きのうの1行をログに出す）。ブラウザからは読めない
（`firestore.rules` は名指ししていない。最後の囲いの deny に落ちる）。退避は取る（`python/backup/plan.py`）。

**`islandFlow/{YYYY-MM-DD}`** — その日（日本時間）に島に着いた人と、YouTube へ出た人の**人数**（2026-12-24・#1262・決定の記録 0125）。
`{ day, updatedAt, land: { <来かた>: { <着いた面の道>: 人数 } }, out: { 同じ形 } }`。来かたは `functions/src/flow.ts` の `FLOW_SOURCES`、
道は本番の索引に在る面だけ。**`out` も着いた面に付く**（押した面ではない）ので、`out ÷ land` がそのまま率になる。**誰が来たかは持たない。**
欄が無いのは 0人、書類が無いのは「数え始める前」か「1人も来なかった・口が止まっていた」。書くのは `POST /flow` だけ、
読むのは毎晩の島の集計と週の検索の表（どちらも `python/island_flow.py` を通す）。ブラウザからは読めない・書けない（最後の囲いの deny）。退避は取る

**`islandTally/{YYYY-MM-DD}`** — その日（日本時間）に、どの入口が見えて押されたか・来た人とゲームとログインの段の**人数**（2026-12-26・決定の記録 0143）。
`{ day, updatedAt, see: { <区分>: { <場所>: { <行き先>: 人数 } } }, tap: { 同じ形 }, next: { <区分>: { <行き先>: 人数 } }, did: { <区分>: { <段>: 人数 } }, came: { <来かた>: { first, again } } }`。
字の表は `functions/src/tally.ts`（区分・場所・行き先・段）と `flow.ts` の `FLOW_SOURCES`（来かた）。**誰が来たかは持たない。1日1回にするのは端末の側**で、口は端末ごとの項目を残さない。
書くのは `POST /tally` だけ、読むのは週の表と毎晩の島の集計（どちらも `python/site_use.py`）。ブラウザからは読めない・書けない（最後の囲いの deny）。退避は取る

**`islandPolls/{id}` / `islandPollVotes/{pollId_uid|cid}`** — おたずねとわかれ道

**1つの入れ物に2つの用途が相乗りしている。** `at` を持つ書類は「わかれ道」、
持たない書類は「今夜のおたずね」。
`question` / `options[{id,label}]` / `votes{id:数}` / `createdAt` / `hidden` を持つ。
票は `islandPollVotes` に「誰がどれに入れたか」で1人1票を守る。

#### d. 付箋（`islandNotes`）

**1つの入れ物に、2つの形が入っている。** 見分けるのは `planId` があるか
`theme` があるかで、読む口も別（[`island-api.md`](./island-api.md) の「付箋」）。

**テーマに貼られた付箋**（#160。これから増えるのはこちら）

| 項目 | 型 | 中身 |
| --- | --- | --- |
| `theme` | string | 宛先。`content/themes.ts` の id（`nordic` `lithuania` `island`…）。**畳んだ宛先には新しく書けない**（`POST /stickies` が 409。写しは `functions/src/shutThemes.ts`） |
| `text` | string | 中身（2,000字まで。2026-11-04 に 120 から上げた）。**改行が残る**（「改行」） |
| `by` | string \| null | 名乗った名前（なくてもいい） |
| `cid` / `uid` | string | 端末ID／ログインしていれば本人 |
| ~~`ip`~~ | — | **もう無い**（2026-09-13・#293）。企画（上）と同じ理由で、欄ごと落とした（`python/admin/ip_purge.py`） |
| `hearts` | number | ハートの数。`islandHearts` の書類の数と同じになる |
| `byOwner` | boolean | 運営者が立てた付箋か。**おたずねの選択肢がこれになる** |
| `link` | string | 貼られたリンク。**`http(s)` だけ**（`safeLink`）・2048字。無ければ空 |
| `pic` | object \| null | 貼られた絵1枚（2026-10-08）。**ログインした人だけ**（1日6枚）。中身は `url` `w` `h`（開くほう）/ `thumb` `tw` `th`（板に並ぶほう）/ `path` `thumbPath`（置き場の道。**画面には返さない**）/ `at`。無ければ null |
| `picDroppedAt` / `picDroppedBy` | number / string | あやとが絵を外した印。**置き場の実体も消えている**ので、戻らない |
| `reply` / `repliedAt` / `repliedBy` | string / number / string | あやとからの返信。1枚に1つ。消す・直すもできる。**改行が残る**（「改行」） |
| `replyAs` | `"guide"` \| 無い | **返信の名義**（2026-12-20・決定の記録 0104）。`"guide"` は運営が毎日の付箋の見回りで返した1枚で、画面は「あやと島案内鳥」と出す。**無ければあやと**（この欄ができる前の返信は全部あやと）。書くのは返信の口だけで、名義を付けずに書き直す・取り消すと欄ごと消える |
| `seen` / `seenAt` / `seenBy` | boolean / number / string | **既読**（2026-10-13）。「読んだが、返信はしない」の印で、**まだ返していない数から外れるだけ**。板からは消えないし、ハートも返信欄もそのまま。戻せる（戻すと欄ごと消える）。**口は返さない**——下の注 |
| `archived` / `archivedAt` / `archivedBy` | boolean / number / string | しまってあるか。**消さずにしまう。戻せる** |
| `hidden` | boolean | 隠すとき（管理スクリプトから） |
| `private` | true \| 無い | **非公開の付箋**（応援所の問い合わせ。2026-11-29・#1480・決定の記録 0027）。公開の一覧の口は1枚も返さない。公開の付箋には**欄ごと無い** |
| `contact` | string \| null | 非公開の付箋だけ。返事の届け先のメール（254字まで）。**しまうと消える** |
| `env` | object \| null | 非公開の付箋だけ。本人が添えると選んだ手がかり `{device, browser, screen, error}`（どれも決まった字。`functions/src/askGuard.ts`）。**しまうと消える** |
| `createdAt` | number | ミリ秒 |

**付箋には、パスワード・カードの番号・鍵・確認コードが入らない**（公開でも非公開でも口が断る）。
**公開の付箋には、メールアドレスと電話番号も入らない**（`docs/island-api.md` 4章「どの付箋にも入れさせない字」）。

**`seen` は、貼った人に見せない。** あれは机の側の覚書で、見えると
「読まれたが、返事はされない」が本人に伝わる。閉じるところは2つあって、
`firestore.rules`（`islandNotes` は入れ物ごと `if false`）と、**口の返事**
（`stickyShape` が返す欄を名指しで並べている）。**片方だけだと漏れる**
（`docs/island-misses.md` #225）。両方が効いていることは
`functions/selftest/sticky_seen_selftest.mjs` が動かして見る。

**企画に貼られた古い付箋**: `planId` `text` `cid` `hidden` `createdAt`。読む口も書く口も #1281 で畳んだ。字は残してある。

### 改行（2026-09-13〜）

**本文の欄は、改行が入ったまま保存される。** 打つ欄が `<textarea>` の5系統
——付箋の `text`、返事の `reply`、出来事の `note` と `about[]`（いまは書く口が無い）、
`state/island` の `current.word`（畳んだ）——が対象だった。いま書く口が残っているのは
付箋の `text` と返事の `reply`（口の側は `cleanText`）。

`\r\n` と `\r` は `\n` にそろえ、**改行以外の C0 制御文字はいままでどおり落とす。**
前後の空白・空行と行末の空白も落ちる（画面の `site/components/ui/Wrote.tsx` と
同じ規則）。**長さの上限は、改行も1字として数える。**

**題（`title`）・名乗り（`by`）・ふだ・URL・id・写真の一言（`note`）は1行のまま**
（口の側は `clean`）。1行で出る前提の置き場に入るものと、`alt` や配信のチャットの
ように改行を持てない先へ渡るものが混ざっているため。

**2026-09-13 より前に書かれたものには、改行が1文字も残っていない。**
口が空白に変えずに消していたので、あとから戻せない。

**移ってきたぶんに残っている欄**: `movedFrom` `movedAt`（旧 `islandIdeas` から
#162 で移した印。元の入れ物は #1281 で退避を取って消した）、`name`（旧 `islandIdeas` の名乗り）、`heartsMovedTo`。
**新しく書かれることはない。**

**コレクションを階層分けしていない**（[`island-db-notes.md` の7](./island-db-notes.md)）。
そのぶんの複合インデックスが `firestore.indexes.json` に2本ある。

| 索引 | 何に使う |
| --- | --- |
| `theme` 昇順 + `createdAt` 降順 | テーマの中を新しい順 |
| `theme` 昇順 + `hearts` 降順 | テーマの中を押された順（国のページ） |

**読む側は、`createdAt` だけでなく書類IDでも並べている**（`cursorOf` / `pageOf`）。
同じミリ秒に2件入ったとき、ページの境目で1件飛ぶのを止めるため。
なお `firestore.indexes.json` に書いてあるのは**上の2欄だけで、`__name__` は書いていない**
（前の版のこの文書は「`__name__` を明に書いてある」としていた）。

#### e. もう書かれないもの

| コレクション | いま | どうするか |
| --- | --- | --- |
| ~~`islandIdeas`~~ | **消した**（2026-11-23。8件・全部 `hidden: true`） | 中身は #162 で付箋へ移してあった。字は期限の無い退避 `island_backup.retired_docs` に残してから消した（#1281。`docs/island-backup.md`） |
| ~~`islandNextPlans`~~ | **消した**（2026-11-23。2件） | `islandStreamEvent` へ移した残り。同じく退避を取ってから消した |
| `nordicPhotos` | 117件 | **もう読まないし書かない**（2026-10-13）。写真を消すときだけ道連れにする。**0件になったら入れ物ごと落としてよい**——そのあとも見張りは緑のまま（`python/admin/nordic_photo_pair.py`） |
| `nordicDays` | 6件 | **もう読まないし書かない**（2026-10-13。それまで毎晩2本が書いていた）。その日いた人は `islandTips` から引く |
| ~~`islandDrafts`~~ | **無い**（2026-11-23 に数え直して0件） | 移すものが無かった（#171）。`firestore.rules` の名指しも外した（#1281） |
| `islandVotes` | **無い** | 前の版のこの文書は「13件残してある」と書いていた。**いま本番に無い** |
| `islandDayPeople` | **落とす。**#409 で読む口が無くなった | 経緯は [`island-incident-2026-09-14-cards.md`](./island-incident-2026-09-14-cards.md) の6。**同じものをもう一度作る前に、そこを読む** |
| `nordicLog` | 1件（`day-depart`） | **口は外した。**日記は `site/content/nordic.ts` の `NORDIC_LOG` に焼く。入れ物と中身は残してある |
| `islandStampLine` | 25件（申請したのは23人。2人は `dropped`） | **島の口は閉じた**（2026-10-14・#860。誰が送っても 410）。**消さない**——本人が書いた字は戻らない。触るのは管理の道具（`python/admin/stamp_line_*.py`）だけ |

`islandIdeas` に入っていた欄: `text`（提案・200字）/ `name` / `uid` / `cid` /
`votes` / `movedTo`（付箋へ移した先・#162）/ `hidden` / `createdAt`。

#### f. 島の外にある入れ物

**島のページとは別の機能だが、同じ Firestore にいる。**

| コレクション | 何 | 形 |
| --- | --- | --- |
| `monthlyReview/{docId}` | 月末配信の進行同期（OBS ⇄ スマホ） | **ここだけルールが `allow read, write: if true`。** 合言葉つきの書類IDを知っている人だけが使う想定 |
| `islandHere/{uid}` | いま島にいる人（`docs/island-here.md`） | `{ at, x, y, seenAt }` の4つだけ。**ここだけブラウザから直接読み書きする** |
| `gameWalk/{島}/walkers/{uid}` | 島のくらしの近景で、いまログインしているほかの人の印（`docs/island-game.md` G-102〜G-104・決定の記録 0064） | `icon` `x` `y` `dir` `left` `walking` `gone` `seenAt` ＋手に持つときだけ `dish` `wx` `wy` `ws`、向きを変えた品だけ `wr`（傾きの度）`wf`（左右の反転）。**名前は入れない。** ブラウザが本人のぶんだけ直接書き、通行証（下の行）を持つ人だけが読む（ルールの exists()）。1人1枚で増えない |
| `gameWalkPass/{uid}` | 上の印の絵の通行証 | `icon`（本人のキャラクターの id）だけ。`GET /game/me` が置く・消す。ブラウザからは読めない・書けない（ルールの get() だけが読む） |
| `rouletteSessions/{32hex}` | 配信のルーレット | `owner` `status` `items` `wait` `duration` `turns` `theme` `sound` `result` `resultIndex` `spunAt` `postAt` |
| `islandRemote/{32hex}` | 島の遠隔操作 | `owner` `at` `view` `scrollTo` `say` `showSay` `seq` `updatedAt` |
| `streamChatMessages/{videoId_messageId}` | 配信中に溜めたコメント（#153） | `videoId` `messageId` `at` `text` `channelId` `name` `kind` ＋投げ銭だけ `amount` `amountMicros` `currency`、埋め戻しだけ `source` |
| `streamChatRuns/{videoId}` | 配信1本ぶんの栞と件数 | `videoId` `liveChatId` `next` `count` `startedAt` `lastPolledAt` `done` |
| `streamChatHealth/collectLiveChat` | **どこまで進んだかの札** | `step` `detail` `at` |

`streamChatHealth` があるのは、`collectLiveChat` が5分おきに勝手に動くので
**壊れても誰も気づかない**から。Cloud Logging は権限が足りず 403 で読めない
（#236）。札を1枚置いておけば、ログが読めなくても `firestore_read` で理由まで分かる。

**`streamChatMessages` には、本文の無いものも入る。** 投げ銭は言葉を添えなくても
投げられるので、`text` が空で `kind` が `superChatEvent` の書類がある。
そのときは `amount`（`¥500` のような字）がその人の残したものの全部になる。

**投げ銭の `text` は、その人が書いた言葉だけ**（`superChatDetails.userComment`）。
YouTube の `displayMessage` は投げ銭だと**金額入りの1文を組み立てて**返すので、
そのまま溜めると「何も書いていない人が15文字書いた」ことになる
（2026-09-13 より前の書類はそうなっている。`docs/island-misses.md` #79）。

**書類IDの `messageId` は Data API のもの**（`LCC.…`）で、BigQuery の
`chat_messages.event_id`（yt-dlp が拾う renderer の id。`ChwKGk…`）とは
**別の字。** 同じ1件でも突き合わない。両方を見るときは、人（`channelId`）と
時刻で寄せる（`python/admin/chat_paid_backfill.py`）。

#### g. セキュリティルール（`firestore.rules`）

**方針は「島のデータはブラウザから触らせない」。** 読み書きはすべて
Cloud Functions（`islandApi`）を通す。Admin SDK はルールを迂回するので、
ルール側は deny にしておけばよい。**明示していないものは全部 deny。**

⚠ **「全部 deny」ではない。例外が3つある。**

| 入れ物 | 開けてあるもの | なぜ |
| --- | --- | --- |
| `monthlyReview/{docId}` | **read も write も誰でも** | 月末配信の同期。合言葉つきの書類IDを知っている人だけが使う想定 |
| `islandHere/{uid}` | read は誰でも、write は**本人のぶんだけ** | 他の人の動きを「動いて見える」速さで出すには `onSnapshot` が要る。数秒ごとに Function へ聞きにいくのでは足りない |
| `gameWalk/{島}/walkers/{uid}` | read は**ログインした人**、write は**本人のぶんだけ**（絵は通行証と同じ・1秒に1回まで・項目を絞る・`seenAt` はサーバー時刻） | 島のくらしの近景で、ほかの人が歩いて見える（G-96 の例外。G-102〜G-104） |

`islandHere` を開けても危なくない形にしてある: **名前とアイコンを入れさせない**
（誰なのかは、島の状態が返す `residents` と `uid` で突き合わせて読む側が決める）、
**書けるのは自分のぶんだけ**、**項目は4つだけ**、**`seenAt` はサーバー時刻でないと通らない**、
**1秒に1回より速くは書かせない**（書いた回数で課金されるので、ここを開けるのは
財布を開けるのと同じ。ブラウザ側の2秒しばりは自分で外せるので、速さを決めるのは
外せないほうに置く）。

置きっぱなしは `python/island_daily_stats.py` の `sweep_here` が毎日片づける
（10分より古いものを最大500件）。

~~**`islandVisits` `islandPolls` `islandPollVotes` `streamChatHealth` には
名指しのルールが無い**~~ → **4本とも名指しで deny になった**（2026-09-13）。
振る舞いは変えていない（catch-all の deny に落ちていたものを、名指しの deny に
しただけ）。**なぜ deny でよいかを、読む口のコードを見て1本ずつ書いてある。**

島のくらし（下の h）の3本も**名指しで deny**（#1633・`docs/island-game.md` G-96）。
`gamePlayers` と `gameIsland` は下の入れ物（`jewels`・`shards`）ごと `{rest=**}` で閉じる。
開けると、コイン・品・ジュエルを手で書ける・出品から「誰が何を売っているか」が読める。

**ルールと索引は `ship.yml` では出ない。** 手で配る（`/island-ship` の5章）。

#### h. 島のくらし（ゲーム。#1633）

決まりは `docs/island-game.md`、数と計算の正本は `site/content/game.ts`
（口は機械で写した `functions/src/game/rules.gen.ts` を読む。`node functions/tools/gamerules.mjs --check`）。
**書くのは全部、口（`functions/src/game/`）の取引。** 1つの操作は1つの取引で、
同じ操作の番号の2度目は控えた結果を返して何も書かない（G-92）。島は `GAME_ISLAND`。

**`gamePlayers/{島}_{uid}`** — 1人ぶんのくらし

| 項目 | 型 |
| --- | --- |
| `island` / `uid` | string |
| `made` | number（はじめて `GET /game/me` を開いた時刻。**無ければ、まだ始めていない**。ジュエルの欄だけ先に在ることがある。作る取引が、はじめのジュエル（下の `jewels/starter`）を一緒に書く） |
| `coins` | number |
| `bag` | map（品の鍵 `m:<素材>` / `d:<料理>` → 個数。0 の鍵は消す） |
| `bagAt` | map（品の鍵 → 最後に増えた時刻。持ち物を増えた順に並べる。袋に無い鍵は持たない。G-140） |
| `recipes` / `seen` | string[]（持っているレシピ・図鑑で見た料理） |
| `cooked` | map（料理 → 自分で作った回数。着せ替えで持たせられる・ペットにあげられるのは1以上だけ） |
| `xp` | map（趣味 `errand` / `farm` / `cook` / `pet` → 累計の経験値。レベルは読むたびに `LEVEL_XP` から決める。G-108〜G-110） |
| `dex` | map（図鑑の鍵 `dexKey` → 載った時刻。初めて載ると、その趣味に +`DISCOVERY_XP`。G-110・G-141） |
| `seeds` | string[]（買った種の袋の作物。はじめの作物を含む。一度買えばずっと植えられる。G-112） |
| `hens` | map（野鳥 → `{tier, startedAt, endsAt, bonus?}`。空の野鳥は持たない。開いた野鳥の数だけ同時に出せる。G-120） |
| `stoves` | map（かまど → `{slug, startedAt, endsAt}`。空のかまどは持たない） |
| `farm` | map（畑の区画 → `{crop, fert, startedAt, endsAt}`。空の区画は持たない。決定の記録 0060） |
| `fert` | number（持っている肥料の数。`FARM.fertilizer.maxHold` まで） |
| `farmN` | number（これまでの収穫の回数。豊作のくじの何回目） |
| `wear` | 着せ替え（`site/content/game.ts` の `Wear`）。**キャラクターの有無で分けない**（G-28 を改めた。決定の記録 0070。持たない人は、あやとの決まった姿に持つ）。キャラクターへ写すのは持つ人だけ。`dish` は身に付ける品（料理の slug か、めずらしい品の id）、`pet` は連れて歩くペットの id か null（G-99。前の書類には無く、無ければ null と読む） |
| `pets` | 迎えたペットの id の並び（`PETS`。迎えた順）。足すのは `pet.buy` だけで、消す口は無い（G-99） |
| `petState` | map（迎えたペット → `{full, sick}`。満腹度 0〜100 と病気。歩いた距離で減り、0 で病気。G-125〜G-127） |
| `walkAt` | number（歩いた距離 `pet.walk` を前に受けた時刻。1回に受ける距離の上限を決める） |
| `rares` | 冒険で持ち帰っためずらしい品（id → 数。`RARE_ITEMS`）。足すのは `errand.collect` だけ。売る・出す口は無い（G-23a）。**Ver.4 では手元の数**で、売る・出すと減り、買う・受け取ると増える。見つけた記録は `dex` の `r:<珍品>`（`docs/island-game-v4-migration.md` 表1-4・決定の記録 0141） |
| `tutorial` | `{cook, errand}`（案内の印。**その用事をまだ一度も受け取っていなければ true**。`cook.collect` / `errand.collect` で false。時短の出どころではない。0051 決定5） |
| `deck` | `{seed, drawn, count}`（冒険の山札。**`seed` はどの答えにも出さない**） |
| `ads` | `{day, used}`（広告で進めた回数。`day` は日本時間の朝4時で切る `adDay`） |
| `stall` | `{day, n, sold, coins}`（売店のその日の分: 買った素材の数・売った数・売って受け取ったコイン。`day` は `adDay`。G-123） |
| `adTicket` | `{id, at, exp}` か null（広告の券。1回きり・15分。`at` は出した時刻で、`SKIP.adMinMs` たつまで時短に使えない） |
| `jewelDebt` | number（返金で負になったジュエル。0 より大きいあいだは使えない） |
| `jewelMonth` | **もう書かない・読まない**（前の版の、投げ銭で付いたジュエルの月の上限の数え。0051 決定4 で上限を外した。古い書類に残っていてもそのまま） |
| `ops` | `{op, got?}[]`（**直近32件**の操作の番号と結果。同じ番号の2度目に返す） |
| `rev` | number（書くたびに1増える） |
| `updatedAt` | number |

**第1版の欄（`errand`・`orders`・`shelf`）は書かない。** 読むときに `errand` だけを1羽目の野鳥の用事に読み替え、注文の板と棚は読まない。次に書く取引で3つとも消える（決定の記録 0068）。

**`gamePlayers/{id}/jewels/{grantId}`** — ジュエル1件

書類IDは出どころで決まる: 投げ銭は `tip_<Checkout Session の ID>`（同じ1件が何度来ても1件）、
はじめは `starter`（1人に1件。くらしを作る取引が一緒に書き、もう在れば書かない）、
テスト・運営は `test_<操作の番号>` / `operator_<操作の番号>`。

| 項目 | 型 |
| --- | --- |
| `n` | number（付いた数。投げ銭は ¥100 ごとに1つで上限なし、はじめは `SKIP.starterJewels`。一部の返金で `jewelsForTip(残った額)` まで減る） |
| `left` | number（残り。付けるときは負い目を先に埋める） |
| `usable` | boolean（`left > 0`。窓の問いの等しさの欄。`left` を書くたびに一緒に書く） |
| `source` | `tip` / `starter` / `test` / `operator` |
| `ref` | string（投げ銭は Checkout Session の ID、はじめは `starter`、ほかは操作の番号） |
| `grantedAt` / `expiresAt` | number（消えるのは付いた日から `SKIP.jewelDays` 日。延びない） |
| `revoked` / `revokedAt` | true / number（全額の返金・払い戻し請求で取り消したときだけ） |
| `cutAt` | number（一部の返金で `n` を減らしたときだけ。減らしきれないぶんは `jewelDebt` に） |

使うのは消える日の近いものから。引くのは `usable == true` かつ期限の来ていないものを、消える日の近い順に `LOTS_MAX` 件
（埋まったら `logger.error` で鳴る）。索引は `usable, expiresAt` を `firestore.indexes.json` に置く。

**`gameIsland/{島}`** — 島の開き（写し。元は下の数え札）

| 項目 | 型 |
| --- | --- |
| `island` | string |
| `cooks` | map（料理 → 島で受け取られた数） |
| `errands` | map（冒険の長さ → 島で受け取られた回数。共同クエストの中身で数える） |
| `harvests` | map（作物 → 島で収穫された個数。豊作の分も。共同クエストの中身で数える。数え札にも同じ欄。G-117） |
| `open` | map（開いた施設（かまど・畑・野鳥）・建った名所 → 開いた時刻。はじめから在る施設は載らない。**一度書いたら動かさない**） |
| `base` | map（始まった島クエスト・置かれた名所 → 中身の鍵（料理は `d:<料理>`、冒険は `e:<長さ>`、作物は `c:<作物>`。`*` はその種類の合計）→ 始まった・置かれたときの数。始まったまとめで書き、**一度書いた数は動かさない**（中身が足されて鍵が足りないときだけ、足りない鍵をそのときの数で足す）。進みは「いまの数 − これ」。島クエストは種類ごとに次の1つだけが始まる（G-120）。形の違う値（前の並びの形）は読まずに捨て、次のまとめで控え直す。置いた時刻（epoch ms）を鍵 `t:placed`（`PLACED_KEY`）に一緒に控える（待ちのあいだ1日1軒の起点。条件の鍵ではない）。`docs/island-game.md` G-35） |
| `people` | map（始まった島クエスト・置かれた名所 → そのまとめの、直近7日に遊んだ人数（最低1人）。`base` と一緒に1度だけ書き、**動かさない**。要る数の係数 `questScale`。G-121） |
| `first` | number または null（島で最初に料理か冒険を受け取ったと分かったまとめの時刻。**一度書いたら動かさない**。予定地は絵のあるものを見た日の順に、ここから待ちのあいだ1日1軒、建設中が3軒未満のときに置く（`nextPlot`）。`docs/island-game.md` G-35） |
| `rolledAt` | number（まとめた時刻。1分に1回まで） |

Ver.4 の島（`v: 4`）は、`cooks`・`errands`・`harvests` の代わりに次の欄を持つ（欄の意味は `docs/island-game-v4-migration.md` 表1-6）。

| 項目（Ver.4） | 型 |
| --- | --- |
| `counts` | map（数えの種類6つ → 回数。数え札の合計の写し） |
| `works` | map（建設中の名所 → `{n, need}`。点と建つ量の整数。最大4軒。`need` は置いたときに決め、動かすのは人が減って残りを軽くするときだけ。V-F01-4） |
| `crowd` | map（計画 → 量を最後に決めた・軽くしたときの人数。無ければ `people`。同じ減り方で二度軽くしないための控え。施設の `people` は、このとき一緒に小さくする） |
| `seen` | map（数え札の `plays` の鍵 → 名所に入れ終えた回数）。数え札との差だけを次のまとめで入れる。**消すと、まだ入れていない分が名所に入らない**ので、`works` と組で戻す。無い書類は、最初のまとめで建設中の名所を `works` に写す |
| `eats` | string（32字の16進。美食家の店の時刻表の種。島に1つで、だれが読んでも同じ店が同じ時刻に現れる。無ければ、最初のまとめの取引が乱数で1度だけ書き、**動かさない**（消すと、その日の店が全部入れ替わる）。口の答えにもログにも出さない。決定の記録 0150） |

**`gameIsland/{島}/shards/{0..}`** — 数え札。`{cooks: {料理: 数}, errands: {長さ: 回数}, harvests: {作物: 個数}}` を受け取り・収穫の取引が `increment` で足し、同じ書き込みで `active: {uid: 時刻}`（遊んだ人。人数を数えるだけで、島の開きには写さない）を書く
（書類1枚に集まらないよう `SHARD_COUNT` 枚に散らす）。Ver.4 は `{counts: {種類: 回数}, plays: {種類:対象: 回数}, active}` を、遊びの取引が読み直して足す
（`plays` は名所の進みの元。人を指す字は持たない）。

**`gameListings/{id}`** — 市場の出品

| 項目 | 型 |
| --- | --- |
| `island` / `seller` | string（`seller` は出した人の uid。**売り台の口は返さない**） |
| `key` | string（品の鍵） |
| `price` / `step` | number（1個の値段と、めやすに掛けた段） |
| `qty` / `left` / `sold` | number（出した数・残り・売れた数） |
| `proceeds` | number（受け取っていない売り上げ。手数料を引いたあと） |
| `createdAt` / `expiresAt` | number（`MARKET.hours` で売れ残りとして戻る） |
| `status` | `open` / `done` / `cancelled` |
| `live` | boolean（残りか売り上げが、まだ出した人に戻っていない） |
| `updatedAt` | number |

買う人の取引は出品だけを書き、出した人のくらしは書かない（G-94）。
出した人は `POST /game/market` の `claim`（受け取り）か `cancel`（取り下げ）で、自分の取引で受け取る。
期限の過ぎた `open` は、買う人の取引が見かけたときに `status: done` にする（`live` はそのまま。出した人の `claim` で戻る）。
1人の `live` な出品は `MARKET.maxUnclaimed` まで（出品の口が断る）。
索引は `island, key, status, price, createdAt`（買いの候補を安い順・出した順に引く）を `firestore.indexes.json` に置く。

**退避は `python/backup/plan.py` が取る**（3本は `KEEP`、下の `jewels`・`shards` は `SUBS`）。
**戻すときは、親と下を組で戻す**（`docs/island-backup.md`「5. 下の入れ物（サブコレクション）を戻す」）。

### 4.3 Git（`site/content/`）— 人が書くものと、機械が焼くもの

レビューして育てたいものは、DB ではなくコードに置く。
**分かれ目は「BigQuery を読めば答えが出るか」。** 数える・並べる・絞るは機械に
できる。**どれを載せるかは、載せる理由がいる。** 理由は BigQuery に入っていない。
仕分けの全体と、そう決めた理由は [`island-fresh.md`](./island-fresh.md)。

#### 人が書く（**機械に決めさせると嘘になる**）

| ファイル | 中身 | なぜ機械にできないか |
| --- | --- | --- |
| `recipes.ts` | 作ってきた料理（クッキング・スタンプ帳の元） | **その回に作った品の絵を1枚描く**（`dish-<slug>`。`/island-fresh` 2-2）。題名から料理名は決まらない |
| `stays.ts` | 滞在の表（いつ、どの国・街に居たか。予定を含む） | 国を移った日に1行。**居場所を手で書くのはここだけ**（#1275）。街の名簿に在る街は slug で書く（#1357） |
| `cities.ts` | 街の名簿（ガイドを書いた街の slug と名前） | ガイドを書くと決めた街。滞在の表がここを slug で指す（#1357） |
| `countries.ts` | 歩いた国の記録（紹介・見どころ・何カ国目） | 歩き終わってから書く。滞在は `stays.ts` から引く |
| `chapters.ts` | 島の連なり（章）と、その期間 | どこで区切るか |
| `projects.ts` | 企画の表（伝説はその印） | どれを企画・伝説と呼ぶか。企画の話と数字（M-20） |
| `apps.ts` | 作っているアプリ | 選定 |
| `python/data/shorts.json` | ショートの一覧（`shorts.ts` の元） | **BigQuery にショートは1本も入っていない** |
| `python/voices_picks.json` | 他己紹介の抜粋（`voices.ts` の元） | どの声を載せるか |
| `python/kitchen_talk_picks.json` | その日の台所の引用（`kitchenTalk.ts` の元） | 機械が選ぶと「こんばんは」が並ぶ |
| `site.ts` の `SITE` `PROFILE` `NOW_FALLBACK` `LINKS` ／ `voice.ts` `chatter.ts` | プロフィール・画面に出る言葉・住人のセリフ | 文章。**同じファイルの `STATS_FALLBACK` は機械が焼く**（下の (a)） |
| `streamTypes.ts` `themes.ts` `directory.ts` `roulette.ts` `nights.ts` `place.ts` `trip.ts` `tripPlaces.ts` | 配信の型・付箋の宛先（日を持つお題は月末配信の回）・目次・ルーレット・夜の言い方・場所・旅 | 決めごと |
| `kinds.ts` | 種類の表（道の型・種類・入口）。仕様の道の表（`docs/spec/routes.md` 2章）と同じ行 | 道の型を足すのは仕様を通してから（R-5）。索引・`/all`・パンくずはここから（`lib/pages.ts`） |

#### 種類の表どうしの結ばれかた（`docs/spec/model.md` 4章）

上の人が書く表は、**名前の鍵（slug）と日付だけで**結ぶ（M-6）。どちらの表も相手の行を写さない。
結ぶのは `content/stayChapters.ts`（旅と滞在）と `lib/tags.ts`（面の札。国・街・旅・企画・料理・月）の2か所だけ。

```mermaid
erDiagram
    chapters_ts ||--o{ stays_ts      : "期間で含む（stayChapters.ts）"
    chapters_ts |o--o{ chapters_ts   : "branchOf（枝の旅）"
    countries_ts ||--o{ stays_ts     : "country（slug）"
    countries_ts ||--o{ cities_ts    : "country（slug）"
    stays_ts     }o--o{ cities_ts    : "cities の slug（行った街）"
    projects_ts  |o--o| chapters_ts  : "trip（旅そのものが企画のとき）"
    recipes_ts   }o--|| countries_ts : "country（作った国）"
    recipes_ts   }o--o| stays_ts     : "date（作った日が入る滞在）"
    months_ts    }o--o{ stays_ts     : "期間で重なる"
    onThisDay_ts }o--|| stays_ts     : "配信の日（M-14）"
```

| 表 | ファイル | 指す先（鍵） |
| --- | --- | --- |
| 旅 | `chapters.ts` | 親の旅（`branchOf`。枝の旅だけ） |
| 滞在 | `stays.ts` | 国（`country`）・行った街（`cities`。名簿の街は slug）・案内の街（`guide.city`） |
| 国 | `countries.ts` | — |
| 街 | `cities.ts` | 国（`country`） |
| 企画 | `projects.ts` | 旅（`trip`。旅と1対1のときだけ） |
| 料理 | `recipes.ts` | 国（`country`）・作った日（`date`） |
| 月 | `months.ts`（焼き込み） | — |

配信1回は表を持たない（`model.md` 8章）。配信の日は毎晩焼く `onThisDay.ts` から読み、
**どの日もちょうど1つの滞在に入る**ことを `lib/tags.ts` の `modelProblems`（M-14）が書き出しの前に確かめる。

#### 機械が焼く（**手で書き換えない**）

**元のスクリプトを直してから作り直す。** 2つに分かれる。

**(a) 毎晩ひとりでに焼ける**（`rebake.yml`。この8本）

| 焼かれるもの | 元 | 回すもの |
| --- | --- | --- |
| `chapterStats.ts` `chapterStreams.ts` | BigQuery + `chapters.ts` | `python/build_chapter_stats.py` |
| `residents.ts` | BigQuery + `islandCharacter` + `islandTips` | `python/build_residents.py` |
| `streamPeaks.ts` | BigQuery | `python/build_stream_peaks.py` |
| `onThisDay.ts` | BigQuery + 滞在（`python/stays.py`）+ `streamPeaks.ts` | `python/build_on_this_day.py` |
| `cityStreams.ts` | BigQuery + 滞在（`python/stays.py`） | `python/build_city_streams.py` |
| `countryStats.ts` | BigQuery + 滞在（`python/stays.py`） | `python/build_country_stats.py` |
| `shorts.ts` | **YouTube のショートのタブ**（BigQuery ではない） | `python/build_shorts.py` |
| `site.ts` の `STATS_FALLBACK` | **公開の口**（`GET /island-api/state` の `stats`） | `python/build_site_stats.py` |

**`site.ts` だけは、人の欄と同居している。** 焼くのは `STATS_FALLBACK` の中の
5つ（`streams` `streamDays` `comments` `people` `updatedAt`）だけで、
`SITE` も `PROFILE` も、`recipes: RECIPES.length` も `since` も触らない。
塊の外が1バイトでも動いたら、焼くほうが書かずに落ちる。

**`STATS_FALLBACK` が BigQuery ではなく口を読むのは、焼きたいものが
「数え直した値」ではなく「口が返す数の写し」だから。** 画面は口が返れば
上書きする（`site/lib/liveStats.tsx`）ので、受け皿が口と食い違っていると
**口が落ちた日だけ数字が飛ぶ。** 同じ数を2通りに数えない（3章）。

`build_city_streams` だけは上流に人の書く `stays.ts`（滞在の表）があるが、
**街の一覧が止まっても街ごとの本数は機械だけで動く**ので毎晩に入れてある。
`build_residents` は BigQuery（出席）のほかに Firestore を2つ読む——
候補になる名簿（`islandCharacter`）と、投げ銭の台帳（`islandTips`）。
**どちらも読むだけ**（`python/admin/_fs.py` の `readonly` を通す）。

##### `residents.ts` が持っている列

| 列 | 何 | どこから |
| --- | --- | --- |
| `icon` | キャラクターの絵（書類ID＝もとのドライブの画像 id） | `islandCharacter` の書類ID |
| `emoji` | その人の絵文字 | `islandCharacter.emoji` |
| `days` | 直近90日で一緒にいた日数 | BigQuery（`chat_messages`）。読めなかった日は出席にも分母にも入れない |
| `on` | **どの日に島に出るか**（14日ぶんの字。桁の読み方は `python/island_cast.py`） | 下の点 |
| `home` | ゲームの島で家を持つ人（30人） | 下の点 |
| `linked` | チャットの出席が数えられる人 | **`islandCharacter.channelId` が先。** 持っていない人だけ、名簿の鍵 × チャットの名乗り（2.4）。**決められないものは結ばない** |

**チャンネルIDも、選ぶときの点も持たない**（決定の記録 0149）。サイトもリポジトリも誰でも読めるので、
配るのは絵の id と、決めた結果だけ。`python/public_data_selftest.py` が、混ざったら止める。
ログインした本人の絵は `POST /me` の `icon` が答え、BigQuery の行を絵に結ぶ焼く道具は
`python/icon_book.py` で名簿から引く。

**点は、島を歩く人を日替わりで選ぶ重み**（決まりの正は `site/components/island/roster.ts`。
焼くときに `python/island_cast.py` が使い切る）。
あやとの決め（2026-09-15）で、見るのは**2つだけ**:

- **直近90日の投げ銭の総額**（`islandTips`。スパチャと Doneru の両方が入っている）
- **直近90日の出席日数**（＝`days`）

どちらも**その3ヶ月での順位**を 0〜1 に直して、**足して2で割る。**
掛けない——掛けると額0の人の点が0になって、二度と島を歩けない。
足すので「出席だけでも出られる」と「**額1位 ≒ 皆勤**」が同時に立つ。
**何回に分けて投げたかは見ない**（総額の順位しか見ない）。
同着は全員そのかたまりの「いちばん下」の点なので、**投げ銭0円の人は額の点が0**。

**生の金額も、点も焼かない。**
通貨が混ざっていても**円に直さない**（為替の日付を決めていない）。
円以外は額に足さずに、混ざっていることをログに出す。

点をその日の顔ぶれに化かす決まりは、あやとの決め（2026-09-19 / #568）で、
**席を2つに分けてある。**

| | |
| --- | --- |
| **点0の人**（直近90日で出席0日・投げ銭0） | **島に出さない。** 本番の103人のうち59人がこれ |
| **固定席**（`FIXED_SEATS`。いま 4席） | 点の上から順に、**毎日そのまま** |
| **抽選席**（残り。11人の島なら7席） | 点を重みにした日替わりの抽選（`TOP_WEIGHT`。いま 3倍） |

**倍率（`TOP_WEIGHT`）だけでは「上位は固定気味」は作れない。** 上位と下位に
同時に効くので、上げると下も動かなくなる。実測でも、固定席を0にして倍率を
3倍→30倍にしても点0.9超の人が島にいる率は 30% → 33% しか動かなかった。
測りかたは `site/selftest/roster_selftest.mjs`、焼いた字が決まりどおりかは `site/selftest/cast_selftest.mjs`。

**名簿が痩せた日**（新しい章の頭・取り込みが落ちた日）で点>0 が定員に届かない
ときだけ、点0の人から日替わりで穴を埋める。**空の島は出さない。**

**(b) 人が上流を書いたあとに焼く** — 上流が止まっていれば、下流も止まる

| 焼かれるもの | 元 | 回すもの | 待っているもの | `rebake` から |
| --- | --- | --- | --- | --- |
| `kitchenTalk.ts` | `python/data/kitchen_*.json` + `recipes.ts` + `residents.ts` | `build_kitchen_talk.py --refresh`（BigQuery から取り直す） | `recipes.ts` と `kitchen_talk_picks.json` | **毎晩** |
| `legendDays.ts` | `python/data/legend_*.json` + `projects.ts` | `build_legend_days.py` | `projects.ts` | **回せない** |
| `voices.ts` | `python/voices_picks.json` | `build_voices.py --build` | `voices_picks.json` | **回せない** |
| `shorts.ts` | `python/data/shorts.json` | `build_shorts.py --build` | `shorts.json` | **回せない** |
| `nordic.ts` + `nordic/*.json` | 下ごしらえした JSON | `build_nordic.py` / `build_nordic_map.py` | 元の JSON（**リポジトリに無い**） | **回せない** |
| `atlas/route.json` + `atlas/c/*.json` | 世界地図データ + `countries.ts` | `build_world_route.py` | `countries.ts` | **回せない** |
| `sprites.json` | `site/public/sprites/*.webp` | `tools/sprites/manifest.mjs` | 絵の追加 | — |
| `characterBox.ts` | 住人のキャラクター画像 | `tools/sprites/avatars.py` → `charbox.py` | 絵の追加 | — |

**(b) は「取り置きの JSON を焼き直す」だけ。** 先にその JSON を取り直さないと、
**回しても同じものが出る。** 取り直す SQL は各スクリプトの `--sql` が出す。

`build_legend_days` `build_shorts` は
**`bigquery` を import すらしていない。**
（`build_country_stats` は 2026-09-16 に (a) へ移した。BigQuery を引くようになり、
毎晩ひとりでに焼ける。`python/data/country_stats.json` はもう入力ではなく、
**引いた結果の写し**として置き直しているだけ。） `build_voices` だけは BigQuery を引く道を
持っているが、それは**候補を集めるとき**で、`--build`（焼く側）は
`voices_picks.json` しか読まない。

**(c) 外に当てて分かるもの** — BigQuery にも人の頭にも無い

| 取り置き | 元 | 回すもの | 何を持っているか |
| --- | --- | --- | --- |
| `python/data/dead_streams.json` | YouTube（oembed ＋ `youtubei/v1/player`） | `build_dead_streams.py` | **押しても戻らない配信の id**（404 と、録画そのものが無い回） |
| `python/data/dead_watch_seen.json` | 同上（同じ1回の測りから書く） | 同上 | **もう知っている「押しても見られない」id ぜんぶ**（403 / 401 も入る）と、2段目で見た日 |

**2つは役目が違う。** 前者は焼くスクリプトが読む**隠す相手**で、戻らないものしか
入らない。後者は毎晩の見張りが読む**覚え**で、「知らなかった id が見られなく
なった晩だけ赤くする」ためのもの。後者に 403 を入れないと、あやとが戻すまで
**毎晩17本ぶら下がって毎晩赤くなる**（毎晩赤いものは「いつもの赤」に化けて、
本当に1本死んだ晩に見分けがつかない）。前者に 403 を入れると、戻した日に
島が知らないまま隠し続ける。**測るのは1回で、書き分けるだけ。**

焼くスクリプト（`build_city_streams` `build_on_this_day` `build_chapter_stats`
`build_country_stats` `build_legend_days`）は、これを読んで**その配信を焼き込みに
入れない**（`docs/island-misses.md` #139）。

**戻るもの（403 の非公開）は入っていない。** あやとが公開に戻せば、
次の焼き直しでひとりでに島へ戻る。だから取り置きが古くても隠しすぎることはない。
仕分けの理由は [`island-fresh.md`](./island-fresh.md) 4c 章。

**焼き直したかどうかは、commit 日では分からない。** 別の理由で触られた日が
付くだけで、中身は古いままのことがある。**中身の最新を見る。**

| ファイル | どこを見るか |
| --- | --- |
| `chapterStats.ts` `chapterStreams.ts` | 冒頭の「数えた日」 |
| `onThisDay.ts` | `LATEST_DAY` |
| `residents.ts` | `ACTIVE_FRIENDS` と `STREAM_DAYS` |
| `streamPeaks.ts` | `"k":` の数（日付を持たない） |
| ほか | 中の日付のいちばん新しいもの |

一覧を出すコマンドは `/island-fresh` の1章にある。

### 4.4 Cloud Storage

置いてあるのは、**旅の写真の実体**と、**付箋に貼られた絵**（2026-10-08〜）。

| | 旅の写真 | 付箋の絵 |
| --- | --- | --- |
| 道 | `nordic/photos/{YYYY-MM-DD}/{imageId}.{jpeg\|png\|webp}` | `notes/{YYYY-MM-DD}/{noteId}.{kind}`（開くほう）と `notes/{YYYY-MM-DD}/{noteId}-s.{kind}`（板に並ぶほう） |
| 1枚の上限 | 4MB | 開くほう 4MB / 板に並ぶほう 600KB |
| 置ける人 | あやとだけ | **ログインした人**（1日6枚） |
| 種類 | 中身のバイトで jpeg / webp | 中身のバイトで jpeg / png / webp |
| 消すのは | `DELETE /streamevents/images/{id}` | `DELETE /stickies/{id}/pic`（**あやとだけ**。1タップ） |

どちらも共通:

| | |
| --- | --- |
| キャッシュ | `public, max-age=31536000, immutable`（道に id が入っていて中身が変わらないため） |
| 読ませ方 | ファイルの metadata に付けた**ダウンロードの合言葉**（`?alt=media&token=…`） |

**付箋の絵が2枚あるのは、板が重くならないようにするため。** 掲示板は付箋が
並ぶ面なので、閉じているあいだに大きい絵を1枚ずつ落とすと、貼られるほど
重くなる（`docs/island-standards.md` 7章）。実測（2026-10-08・幅390）:
絵つき6枚が並ぶ画面で **+145.8KB**（1枚 24.3KB）、押して1枚ひらくと **+70KB**。

`storage.rules` は **`allow read, write: if false`**。

- **書きは Functions（Admin SDK）がルールを迂回する**ので、「あやとだけが書ける」を
  ルールに書く必要がない。書けるのは誰もいない、でよい
- **読みは合言葉がルールの外なので、deny のままでも写真は誰でも見られる。**
  `allow read: if true` を書くと、**合言葉なしで置き場をのぞける**ようになる。書かない

---

## 5. データの流れ

### 5.1 取り込み（毎晩）

```
YouTube                    Doneru
   │                          │
   │ discover_videos.py       │ fetch_doneru_donations.py
   ▼                          ▼
 videos ──fetch_chat_data.py──▶ chat_messages      doneru_donations
   │                                │                    │
   └────────────┬───────────────────┴────────────────────┘
                ▼
        island_daily_stats.py   → island/state.stats, .fund
        island_channels.py      → islandChannels（name, lastAt, days）
        island_channel_photos.py→ islandChannels.photo（1日500人）
        island_tips.py          → islandTips（スパチャ＋寄付を1本に）
        island_cards.py         → islandCards（写真 × 台帳）
```

配信中は別の線が動く。`collectLiveChat`（Functions・5分おき）が
`streamChatMessages` / `streamChatRuns` に溜めて、`streamChatHealth` に札を置く。
**BigQuery に入るのは翌日の取り込みで、この2つとは別物。**

#### Doneru の投げ銭に依存するものは、いつ入るか

**投げ銭したその晩に入る。** 走る口は2つあって、**どちらも同じ3本を回す。**

| いつ | どこから | 何を（走る順） |
| --- | --- | --- |
| 取り込みの中（毎晩） | `schedule_fetch_chat.yml` の `island_stats` | `island_tips.py` → `island_cards.py` →（`nordic_supporters.py`）→ `doneru_supporters.py` |
| Doneru の取り込みが終わったあと | `tips_after_doneru.yml`（`workflow_run`。cron `30 1 * * *` は保険） | `doneru_supporters.py` → `island_tips.py` → `island_cards.py` |
| 画像を貼ったとき（カードだけ） | `functions/src/streamEvents.ts` の `mintForImage` | その画像ぶんのカード |

3本が何を書くかは、

| スクリプト | 書く先 | 読む元 |
| --- | --- | --- |
| `doneru_supporters.py` | `islandDonors`（表に無い どねID を `state: "new"` で）。**`nordicDays` へはもう書かない**（2026-10-13） | `doneru_donations` |
| `island_tips.py` | `islandTips` | `doneru_donations` ＋ `chat_messages` ＋ **`islandDonors`** |
| `island_cards.py` | `islandCards` | `islandTips` × `islandStreamEventImage` |

**`tips_after_doneru.yml` は、そのあとに見張りを1本回す**（`python/card_gap_watch.py`）。
**1バイトも書かない**ので上の表には無い。「写真はあるのにカードが0枚の日」を数えて、
あれば run を赤くする。

**`islandDonors` が先。** 台帳は Doneru のぶんを対応表でチャンネルIDに直すので、
対応表が古いまま台帳を作ると、その晩に初めて紐付いた人のぶんが誰にも渡らない。

**2つ目の口が要る理由は、順番が毎晩の運だから。** この3本を回すのは1つ目だけなのに、
3本が読む `doneru_donations` を埋めるのは**別のワークフロー**
（`fetch_doneru_donations.yml`）。どちらも定時実行で遅れが1時間49分〜3時間32分
ばらつくので、**読むほうが材料より先に走る晩がある。** 2026-09-16 が実際にそれで、
22:32 に台帳を作り、23:11 に材料が入った（UTC。39分の負け）。

**`nordic_supporters.py` は2つ目の口に入っていない。** あれが引くのは
`chat_messages`（YouTube のスパチャ）だけで、`doneru_donations` を1行も読まない。
材料を入れるのは同じ `schedule_fetch_chat.yml` の中なので、そちらで既に
「入れてから読む」順になっている。

#### 紐付け待ちを数える口（`donor_calls.py`）も、その後ろ

`state: "new"` を書くのは `doneru_supporters.py` だけなので、
**`donor_calls.yml` は「それを回した2本」の後ろに繋ぐ**
（`Fetch YouTube Chat Data` と `投げ銭の台帳を入れ直す`）。

**`Fetch Doneru Donations` には繋がない。** あれは BigQuery に材料を入れるだけで
`islandDonors` を1行も書かず、しかも `投げ銭の台帳を入れ直す` と**同じ引き金**
なので、繋いだままだと2本が競争になる。2026-09-17 の晩が実際にそれで、
見張りは「紐付け待ち 0人」、同じ晩の台帳は「Doneru で紐付いていないぶん 1件」
と言っていた（`island-misses.md` #114）。

台帳は毎晩7日ぶんを引き直すので**失われはしない**が、**投げてくれた晩にカードが
出ず、翌朝になる。** `/cards` は「その日の写真が、そのまま置いてあります」と
言っているので、それは嘘になる。**赤くならない**（両方とも緑で終わる）。

**同じ晩に2回走っても、台帳は動かない。** 書類IDは `sourceEventId` の SHA-1 で
決まり、`same()` が11欄を見て同じなら書かず、書くときも `merge=True` だけで
消す道が無い。カードも鍵が `{画像ID}__{チャンネルID}` で、既にある書類の
`x/y/rot/scale`（本人が動かした置き方）には触らない。

**誰にカードが配られるかは、この口が増えても1ミリも変わらない。**
渡るのはその日に投げ銭してくれた人だけ（[`island-cards.md`](./island-cards.md)）。
変わるのは**いつ台帳に入るか**だけ。

### 5.2 焼き直し（毎晩）

**焼き込みは Hosting を配り直しても動かない**（`npm run build:web` は
expo export → public コピー → next build で、python を1行も通らない）。
置いたままにすると取り込みだけが進んで**画面の数字が止まる**（実際に 2026-09-05 で止まった）。

`.github/workflows/rebake.yml` が

- **毎晩の取り込みの完了に繋いで**（`workflow_run`。`Fetch YouTube Chat Data` /
  `Fetch Doneru Donations`）、4.3 (a) の**5本**を焼いて、変わっていれば master に
  入れ、Hosting も配る。**こちらが本線。**
- **`schedule` `0 1 * * *`（01:00 UTC ＝ 日本時間の朝10時ごろ）は保険。**
  この cron は 2026-09-10 に載せてから**一度も発火していない**（翌朝 03:45 まで
  待って来なかった）。定時実行は「書いて master に載せれば走るもの」ではないので、
  毎晩ひとりでに走ってほしいものは**実績のあるワークフローの完了に繋ぐ**
  （`CLAUDE.md`「つまずきやすいところ」）
- **`workflow_dispatch`** で手からも押せる。既定は `dry_run: true`（**見るだけ**）。
  `scripts` に名前を書けば選べる。**allowlist（7本）に無い名前は走らずに落ちる**

commit の前に止め金が2つある。**`residents.ts` の `ACTIVE_FRIENDS` が1.5倍の幅を
超えて動いたら落とす**（実際に 61 → 174 になったことがある）のと、
**焼いた TS で `next build` が通らなければ落とす**。

発火は上の cron だけではなく、**毎晩の取り込み**
（`Fetch YouTube Chat Data` / `Fetch Doneru Donations`）**の完了に `workflow_run` で
繋いである**（cron は、取り込み自体が発火しなかった晩の保険）。
取り込みのワークフローに足さなかったのは、**あちらが最後のステップで
`YOUTUBE_COOKIES` の秘密を書き換える作り**で、1行足すたびにそこを踏むから。

### 5.3 画面が読む道

```
ブラウザ
  ├─ ビルド時に焼き込んだもの（site/content/*）……… 何もしなくても出る
  ├─ 島の状態の口 …………………………… 数字・住人・字の上限
  ├─ 付箋／出来事／カードの口 …………… 掲示板・国のページ・机・カード
  └─ islandHere/{uid} に onSnapshot …… いま島にいる人（**ここだけ Firestore を直接**）
```

口ごとの一覧は [`island-api.md`](./island-api.md)。

**焼き込みは、島の状態の口が読めなかったときの受け皿でもある。**
だから焼き込みの数字が本番とかけ離れていると、読めなかった人にだけ嘘が出る。

---

## 6. 運用

### 6.1 毎晩何が走るか

| 時刻(UTC) | ワークフロー | 何を |
| --- | --- | --- |
| `0 20 * * *` | `schedule_fetch_chat.yml`（Fetch YouTube Chat Data） | 配信を探す → チャットを取る → 島の数字・チャンネル・写真・台帳・カード |
| `30 20 * * *` | `fetch_doneru_donations.yml` | Doneru の寄付（去年の元日から明日まで、毎回全件） |
| `Fetch Doneru Donations` の完了に繋いで（`30 1 * * *` は保険） | `tips_after_doneru.yml` | 投げ銭の台帳（`islandTips`）とカード（`islandCards`）を入れ直す |
| 取り込みの完了に繋いで（`0 1 * * *` は保険） | `rebake.yml` | 焼き込み5本 → 変わっていれば commit → Hosting |
| `Fetch Doneru Donations` の完了に繋いで（`45 1 * * *` は保険） | `channel_alias_nightly.yml` | 図鑑の `channelId` から YouTube の表示名を引いて、まだ引けない字を `aliases` に足す（2.4） |

**手で押すもの:** `island_update.yml`（島の数字を取り直す）、`nordic_depart.yml`（北欧の出発。旅は終わった）、
`run_admin_script.yml`（`python/admin/` の何でも）。

**定時実行の時刻はぶれる。** 実測で 20:00 指定に対して 21:49〜23:32 に走っている。
「◯時ちょうどに走る」を前提にした作りを置かない（[`island-db-notes.md` の1](./island-db-notes.md)）。

### 6.2 止まったらどうなるか

| 止まったもの | すぐ起きること | 直したら |
| --- | --- | --- |
| チャットの取り込み | 島の数字が止まる。**その日が「誰も来なかった日」ではなく「読めていない日」になる** | 7日以内なら翌晩に拾う。7日を過ぎたぶんも、窓の外の枠から1晩20本まで拾い直して `SUCCEEDED` か `SKIPPED` に落とす |
| Doneru の取り込み | 台帳とカードが止まる。**後ろに繋いである `tips_after_doneru.yml` も起きない**（起きても材料が無いので同じ） | **1回流せば止まっていた期間ごと埋まる**（毎回全件取り直しているため）。台帳は次の晩に7日ぶんを引き直して追いつく。**7日より長く止まっていたぶんは追いつかない**ので、6.4 の最後の手で入れ直す |
| 焼き直し | 画面の数字だけが古くなる（本番の島の状態そのものは動いている） | 手で押せば追いつく |
| 呼び名の追いつき（`channel_alias_nightly.yml`） | **その晩から図鑑に入った人・チャンネル名を変えた人が、ドネルの名乗りで引けない。** 配信の画面にその人の絵が出ない。**赤くはならない側の症状** | 次の晩に追いつく（毎回、図鑑ぜんぶを引き直しているため）。急ぐなら `dry_run: false` で手で押す |
| 呼び名のぶつかり検査（同じ run の後半） | **違う人どうしが OBS の目で同じ字**になったまま晩を越す。投げ銭した人と別人の絵が配信に出る | run が**赤くなる**（1＝見つかった / 2＝数えられていない）。要約の1枚目に次に何を見るかが出る |
| カードの組み立て（`island_cards.py` / `mintForImage`） | **投げてくれた人に、その日のカードが渡らない。** 写真も台帳も無事なので、画面はふつうに出る——**気づける字がどこにも出ない** | 見張り（`python/card_gap_watch.py`）が同じ晩に**赤くする**（1＝写真はあるのに0枚の日がある / 2＝数えられていない）。直したあとは次の晩に遡って作られる（鍵が決め打ちなので二重にならない） |
| `collectLiveChat` | 配信中のコメントが溜まらない。**切り抜きの材料が無くなる** | BigQuery 側は翌日の取り込みで入るので、切り抜き以外は影響しない |
| Doneru のセッション（`_dt`） | `fetch_doneru_donations` が終了コード2で落ちる | 6.4 |

### 6.3 どこを見るか

| 見たいこと | 見るところ |
| --- | --- |
| 取り込みが走ったか・何をしたか | Actions の run。**`conclusion` ではなく step を見る**（`list_workflow_jobs`） |
| いま Firestore に何が何件あるか | `run_admin_script.yml` → `collections_audit`（**読むだけ・名前と件数だけ**） |
| ある入れ物の欄の形 | 同 → `firestore_read` に `{"collection":"…","keys_only":true}`（**値も書類IDも出さない**） |
| 配信中のコメント収集が止まった理由 | `streamChatHealth/collectLiveChat` の `step` と `detail` |
| Doneru のセッションが何日持ったか | `doneru_ingest_runs`。`ok` が続いたあとの最初の `session_expired` がそのセッションの終わり |
| Doneru のぶんが、いつまで島に入っているか | `islandDoneruHealth/last` の `okDay`（`python/doneru_health.py` が写す）。3日以上古いと `/nordic` の応援の区画に出る。`docs/nordic-fund.md` 9.13 |
| 寄付の件数・合計・重なり | 同 → `doneru_audit`（**数字だけ出す**） |
| カードが配られていない日があるか | `投げ銭の台帳を入れ直す` の run の「写真はあるのにカードが0枚の日が無いか」。**日付と件数だけが出る**（誰が取りこぼされたかは出さない） |
| 焼き込みが新しいか | 4.3 の「どこを見るか」の表 |

**このリポジトリは公開で、Actions のログも誰でも読める。**
Firestore を覗くときは `keys_only`、BigQuery はスキーマと数字だけ。
**行の中身・人の名前・鍵は、ログに出さない。**

### 6.4 Doneru のセッションを入れ直す

認証はブラウザの cookie（`_dt`）だけ。**切れたら自動では戻せない**（ログインが
Google OAuth なので Actions の中では通せない）。切れると
`fetch_doneru_donations` が終了コード2で落ちるので、**Actions の失敗通知メール**で
気づく。ログの `::error::` に理由が出るため、他の失敗と区別が付く。
同じ晩に `ingest-down` の issue が `待ち-あやと` の札つきで開く（`python/ingest_down.py`）。

ログの `貼られている値の形` が「Doneru の形と一致」なのに 401 なら、
貼り損ねではなくセッションのほう。

**既定は、運営が `/doneru-cookie` で取り直す。** EC2 のログイン済み Chrome から `_dt` を読み、
`DONERU_COOKIE` に入れて、取り込みを流し直すまでが道具に入っている
（`.claude/skills/doneru-cookie/SKILL.md`）。あやとの手が要るのは、Google の本人確認で
スマホの数字を1つ押すところだけ。issue であやとに「スマホを手に持てる時刻」を1行もらい、
その時刻に本人確認を出して、押す数字を issue に書く（`docs/island-standards.md` §18）。

あやとが手元のブラウザで入れ直すとき（急ぐとき・セッションが動いていない日）は、代わりに:

1. ブラウザで https://doneru.jp にログインする
2. DevTools > Application > Cookies > `https://doneru.jp` の `_dt` の値をコピーする
3. Settings > Secrets and variables > Actions の `DONERU_COOKIE` を更新する
4. `Fetch Doneru Donations` を `workflow_dispatch` で流し直す

**どちらの道でも、7日より長く止まっていたら**、流し直したあとに `投げ銭の台帳を入れ直す`（`tips_after_doneru.yml`）を、止まっていた日数＋2日を `days` に入れて、まず `dry_run` のまま、次に `dry_run=false` で押す（毎晩ぶんは7日しか引き直さないので、それより前の投げ銭は台帳にもカードにも戻らない。`days` は 1〜60）。

**あやとが Doneru からログアウトすると、その時点で切れる。** これは Doneru が
サーバ側でセッションを破棄している証拠なので、**直すべき欠陥ではない**
（ログアウトしても生き続けるほうが危ない）。付き合う制約として扱う。

`_dt` は**どの IP からでも寄付一覧が読める鍵**。Secrets 以外の場所に置かない。
`cf_clearance` や `_ga` などは要らない（貼っても捨てられる）。

### 6.5 出席の数え方 — 読めていない日は、出席にも分母にも入れない

`python/build_residents.py`（直近90日）と月末の表彰で使う。

- **日ごとに数える。** 同じ日に2本配信していても1日
- **配信日は UTC で切る**（`published_at` から9時間引く。日本時間の朝9時が境目。
  22時開始の枠と、0時をまたいだ続きが同じ日に入る）
- **取り込めていない配信日は、出席にも分母にも入れない**

3つめは、**その日の配信がどれも `SUCCEEDED` になっていない日**。取り込みは通ったのに
コメントが1件も無かった日（`SUCCEEDED` なのにチャット0。本番に1日ある）は
**本物の0**なので分母には入れる。**読めていないのと0だったのを混ぜない**
（`docs/island-standards.md` 10）。

**分母は「読めた日」にそろえる**（配信のあった日ではない）。`videos` に開始時刻が
無いのにチャットだけある日が本番に2日あるので、配信日で割ると出席が分母を超える人が出る。

直したときの実測は [`island-db-notes.md` の4](./island-db-notes.md)。

⚠ **常連の数は3か所で数えていて、切り方が揃っていない** — 7章。

---

## 7. 気づいたこと（責務のねじれ）

**設計は直していない。** この文書を実物と突き合わせるあいだに見つけたものを並べる。
直すかどうかは別の担当の判断。

1. ~~**`islandNotes` と `islandStreamEvent` に `ip` が入っている。**~~
   → **片づけた**（2026-09-13・#293）。中身は `x-forwarded-for` の先頭で、
   **付箋と企画を書いた人ぶん全部残っていた。** `firestore.rules` で閉じては
   いたが、この文書にも `docs/` のどこにも書かれておらず、消す期限も、使って
   よい場面も決まっていなかった。付箋も企画も消さない設計なので、置いておけば
   永久に残る。**使う仕組みの無いものを持ち続ける理由が無い**ので、取るのを
   やめ（`functions/src/islandApi.ts`。助け関数 `fwd()` ごと消した）、
   溜まっていたぶんも欄ごと落とした（`python/admin/ip_purge.py`）。
   視聴者さんは「付箋を貼る」つもりで書いていて、IP が一緒に残るとは思っていない。

   ~~**`islandIdeas` にはまだ残っている。**~~ → **入れ物ごと畳んだ**（2026-11-23・#1281）。
   #162 で付箋へ移した8件の控えで、移すときに `ip` もそのまま写していた。
   控えは期限の無い退避（`island_backup.retired_docs`）へ丸ごと移した。

2. **常連の数を3か所で数えていて、日の切り方が揃っていない。**
   `island_daily_stats.py`（直近90日・**日本時間**）、
   `build_residents.py`（直近90日・**UTC**）、`island_channels.py` の `days`
   （**全期間・日本時間**）。画面に出るのは1つめで、2つめはそれが読めなかった
   ときの受け皿。**受け皿と本物が違う数え方をしている。**

3. **`islandPolls` に、用途の違う2つが相乗りしている。** 見分けは `at` を持つか
   だけで、欄の名前にはどちらのものか書いていない。両方の口が
   「自分のでないほうを読み飛ばす」を各自で実装している。

4. ~~**`islandVisits` `islandPolls` `islandPollVotes` `streamChatHealth` に、
   名指しのルールが無い。**~~ → **片づいた**（2026-09-13）。4本とも名指しの
   deny になり、なぜ閉じるかが1本ずつ書いてある。**塞がっているかどうかより、
   意図して塞いだのかが読めないことが問題だった。**

5. **`islandUsers.canDraft` が、どこからも読まれないまま残っている**（#171）。
   残す理由（記録）は書いてあるが、**残す期限が無い。**

6. ~~**`nordicPhotos` へ二重書きしている口が、いつ畳まれるか決まっていない。**~~
   → **片づけた**（2026-10-13）。「画面が移ってから」とだけ書いてあり、
   移ったかを判定する条件が無かった。**判定する条件を探すのをやめて、
   読む側を新へ移して書くのを止めた**（`GET /nordic/photos` が
   `islandStreamEventImage` を読むようになった。返す形は1バイトも変えていない
   ので、画面は触っていない）。
   **移す前に数えた**: 旧117件 / 新117件 / **旧にしか無い 0件**
   （`python/admin/nordic_photo_pair.py`。同じ道具が `backup.yml` から
   毎晩走って、旧にしか無い写真が出たら赤くする）。
   同じことが `islandNextPlans`（2件）と、企画への付箋の旧い口にも当たっていた。
   **どちらも #1281 で畳んだ**（入れ物は退避を取って消し、口は消した）。

7. **`islandTips.videoId` は、Doneru のぶんを「時刻を配信の時間帯に当てて」
   埋めている。** つまり**推測が入った値が、原本と同じ欄に入っている。**
   どちらの由来かは `source` を見れば分かるが、欄そのものは区別を持っていない。

8. **前の版のこの文書が「13件のまま残してある」と書いていた `islandVotes` が、
   本番に無い。** いつ・誰が消したかは追えなかった。
   **「残してある」と書いたものが消えても、誰も気づかない**状態だった。

9. **出席の数え方の直し（6.5）が、月末の表彰に入っていない。**
   `.claude/skills/monthly-review/SKILL.md` の3章に、まだ
   「コメント消失日は、当時すでに来ていた人（初出席がその日以前）を出席扱いにする」
   と書いてある。**`build_residents.py` でやめた数え方が、そのまま残っている。**
   あちらは皆勤賞の分母にもなるので、直すと皆勤の顔ぶれが変わる。

---

## 8. 確かめかた

**この文書の数字と欄は、2026-09-11 に本番から取り直したもの。**
書き写しではない。同じことをするコマンドを置いておく。

### BigQuery（列名・型・NULL 可否）

`mcp__Google_Cloud_BigQuery__list_table_ids` と `get_table_info`。
プロジェクト `live-streaming-d3cac`、データセット `youtube_chat`。
**返ってくる `schema.fields` が4.1 の表そのもの**（`mode: REQUIRED` が「NULL 不可」）。
行数は同じ返りの `numRows`。**行の中身は引いていない。**

### Firestore（何があるか・欄の形）

`run_admin_script.yml` を `workflow_dispatch` で。**どちらも読むだけ。**

```
script: collections_audit   args: {}
    → ルートコレクションの名前と件数（値もIDも出ない）

script: firestore_read      args: {"collection":"islandNotes","keys_only":true}
    → 件数とフィールド名だけ（値もドキュメントIDも出ない）
```

4.2 の表は `collections_audit` の返り。欄の一覧は、次の5本を `keys_only` で
実際に引いて突き合わせた: `island` `islandChannels` `islandNotes`
`islandStreamEvent` `islandTips`。
**残りの入れ物の欄は、書いている側のコード**（`functions/src/*.ts` と
`python/*.py`）から起こしてある。本番に古い欄が残っていても、その5本以外では
見えていない可能性がある。

### Git に焼いてあるもの

型定義そのもの（`site/content/*.ts`、`site/lib/api.ts` の `IslandState`）。
どれが自動生成かは `.github/workflows/rebake.yml` の `ALL` の並び。

### ルールと索引

`firestore.rules` / `storage.rules` / `firestore.indexes.json` を直に読む。
**`island-db.md` に「全部 deny」と書いてあっても、ルールを読むまで信じない**
（実際に例外が2つあった）。

### 口の1日の上限・「あやとだけ」の判定

```bash
grep -nE '^const [A-Z_]+(_PER_DAY|_LEN) =' functions/src/islandApi.ts
grep -rnoE 'takeQuota\([^,]+, *"[a-z]+"' functions/src/*.ts   # kind の一覧
grep -n 'ownerUid(req.headers.authorization)' functions/src/islandApi.ts
```

### 直したときに、前の版が間違っていたところ

**この改訂で実物と食い違っていた14か所と、書かれていなかったもの1つ**（何で確かめたかは上のとおり）:

| どこ | 前の版 | 実物 |
| --- | --- | --- |
| `chat_messages.timestamp_usec` | 配信開始からのマイクロ秒 | **エポックからのマイクロ秒** |
| `doneru_donations` | 15列 | **`platform` を入れて16列** |
| `island/state` | `stats` と `current` の2つ | **`fund` と `nordic` を入れて4つ** |
| `stats.updatedAt` | `number` | **`"YYYY-MM-DD"` の文字列** |
| `stats.latest[]` | `{ videoId, title, date }` | **`{ video_id, title, date }`** |
| `islandChannels` | 5欄 | **`days` を入れて6欄** |
| `islandUsers.character` | 「本人が選ぶ」 | **そんな欄も口も無い**。キャラクターはあやとの表が決める |
| `residents` に載る条件 | `character` があって、かつ `showName`/`showPhoto` | **`channelId` があって、かつ `showName`/`showPhoto`** |
| `islandTips.videoId` | 「Doneru は持っていない」 | **時刻を配信の時間帯に当てて埋めている** |
| `islandRate.kind` | `plan/idea/note/sticky/heart/draft/poll/fork/visit` | **`idea` と `draft` はもう使わない。`nphoto` と `nlog` が抜けていた** |
| `rebake.yml` | 21:30 UTC に4本。`cityStreams` は allowlist 外 | **01:00 UTC に5本。`cityStreams` は毎晩ぶんに入っている** |
| `islandVotes` | 「13件のまま残してある」 | **本番に無い** |
| `firestore.rules` | 「島のコレクションを全部 deny」 | **`monthlyReview` と `islandHere` は開いている** |
| `islandNotes` の索引 | `theme` + `createdAt` + **`__name__`** | **`firestore.indexes.json` は2欄だけ。`__name__` は書いていない** |
| `islandNotes` / `islandStreamEvent` | — | `ip` が入っていた（書かれていなかった）。**2026-09-13 に取るのをやめ、溜まっていたぶんも落とした**（#293） |

---

**関連**: [`island-api.md`](./island-api.md)（口の一覧）/
[`island-db-notes.md`](./island-db-notes.md)（なぜそう決めたか）/
[`island-fresh.md`](./island-fresh.md)（焼き込みの仕分け）/
[`island-here.md`](./island-here.md)（いま島にいる人）/
[`island-cards.md`](./island-cards.md)（カード）/
[`nordic-fund.md`](./nordic-fund.md)（足代と、金額を出さない決め）
