# あやと島 — API（`/island-api/*`）

種別: 台帳

島の「動くところ」を読み書きする口。**ブラウザから Firestore を直接は触らせない**
（`islandHere` だけが例外。理由は [`island-db.md`](./island-db.md) の責務の表）。

- 実体は Cloud Functions の `islandApi`（`functions/src/index.ts` が出している）。
  ルーティングは `functions/src/islandApi.ts` の1本の関数の中で、
  `method` と `path` を上から順に照合している。Express のルータは使っていない
- 口の枝は3つのファイルに分かれている。`cards.ts`（`/cards`）、
  `donors.ts`（`/donors`）、`remote.ts`（`/remote`）。島のくらし（`/game/*`）は
  `game/http.ts` に分けてある（15章）
- 入れ物（コレクション）の設計は [`island-db.md`](./island-db.md)。
  **この文書は口の一覧で、データの設計ではない**

## 誰が

| 表記 | 意味 | 見ているもの |
| --- | --- | --- |
| 誰でも | ログイン不要。端末ID（`cid`）で数える | `body.cid` |
| ログイン済み | Firebase の ID トークンが要る | `Authorization: Bearer …` を `verifyIdToken` |
| あやとだけ | `islandUsers/{uid}.admin === true` | `ownerUid(header)` |

ログインしていない人は端末IDで、ログインした人は uid で数える
（連投の上限も、1人1回のハートも、同じ鍵で数える）。

---

## 1. 島の状態

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `GET` | `/state` | 誰でも | 島を開いたときの一式（下） |
| `GET` | `/fund` | 誰でも | 北欧旅の足代。**合計と人数だけ**。個人の額も順位も返さない |
| `GET` | `/fund/history` | あやとだけ | スパチャの控え1ページぶん（`islandFundSuperChats`）。`?limit=`（既定30・最大60）・`?before=`。**キャッシュしない**。**画面からはもう呼んでいない**（2026-09-25。`/fund/feed` に寄せた）。本番で1回通す道具が使う |
| `POST` | `/nordic/arrived`<br>`/nordic/ended` | あやとだけ | 着いた日／旅が終わった日。空で送ると取り消し |

**`/fund` と `/fund/history` は、開き方がまったく違う。**
前者は合計だけなので誰でも読めて CDN にも焼く。後者は**投げ銭して
くれた人の名前と額が1件ずつ**並ぶので、あやと以外には 403 を返し、
`Cache-Control: no-store` を付けて誰の手元にも残さない。
控え（`islandFundSuperChats`）は `firestore.rules` でも閉じてある。
確かめかたは `node tools/fund/ownercheck.cjs`（本番も Firestore も触らない）。

### 1.1 豚の貯金箱の出し入れ（`/fund/…`。あやとだけ）

中身は `functions/src/fundDesk.ts`。画面は `/me/desk` の「貯金箱」。
**8本とも `ownerUid` を通る。** `Cache-Control: no-store`。

| メソッド | パス | 何を |
| --- | --- | --- |
| `GET` | `/fund/desk` | 焼き直しの合計＋Doneru＋**いま**＋**内訳**＋出費の1ページ目（12件）＋目標ぜんぶ |
| `GET` | `/fund/feed` | **スパチャと Doneru と島の投げ銭をまぜて時系列**（下） |
| `GET` | `/fund/spends` | 出費の続き。`?limit=`（既定12・最大120）・`?before=`（`<日付>_<書類ID>`） |
| `POST` | `/fund/spends` | 出費を1行。`{day, title, yen}` |
| `DELETE` | `/fund/spends/{書類ID}` | 出費を1行消す |
| `POST` | `/fund/goals` | 目標をはじめる。`{from, label, yen, use?}`。**書類IDは `from`**。前のは**ここが閉じる**。`use`（使いみち。120字まで。決定の記録 0050）は送ったときだけ書き換わり、空の字で消える |
| `DELETE` | `/fund/goals/{from}` | **打ち間違えた**目標を消す（「終わらせる」道ではない） |
| `POST` | `/fund/chats` | 取りこぼしたスパチャを1件。`{day, yen, who}` |
| `DELETE` | `/fund/chats/{書類ID}` | スパチャの控えを1件消す |
| `POST` | `/fund/replay` | **配信にもう一度アラートを出す**。`{kind, id}`。`kind` は `superchat` / `donation` / `island`（下） |

**「おわりにする」だけの口は置いていない**（2026-09-24。あやと「目標は最大1です。
なので閉じるは不要な気もする」）。単独のボタンがあると、押したあとに
「目標が無い」状態ができる。**次のを作ったら前のはサーバーが閉じる**ので、
最大1が人の手順ではなく仕組みで守られる。閉じる日は**新しい目標の前の日**——
同じ日にすると、どちらの期間にも入る1日ができて内訳の足し引きが2通りになる。

決めごとは4つ。

1. **2回入れても増えない。** 書類IDが中身から決まる（`python/fund_box.py`
   の `spend_id` / `manual_id` と**同じ式**）。返事の `already` が
   「前から在った行を上書きしただけ」を言う
2. **消すのは書類IDを指したときだけ。** まとめて消す道は無い。
   行き先を指さない `DELETE` は 405
3. **入らないもの** — 0円以下・小数・1,000万円超・空の題・
   形の違う日付・**暦に無い日**（`2026-02-31`）
4. **書いたら `island/state.fund.box` を焼き直す。** 島の豚も配信の豚も
   そこを読んでいる（#305）ので、焼き直さないと次の晩まで額が動かない。
   **焼き直しは台帳を数え直すだけで、新しい正を作らない。**
   こけたときは返事の `box` が `null`（台帳への書き込みは取り消さない）

### 内訳（`GET /fund/desk` の `split`）

あやとの言葉「今の目標に対する総金額（豚にでてるやつ）も内訳付きで出したい」。

    開始時点 ＝ いま − スパチャ（期間内） − ドネ（期間内） − 島の投げ銭（期間内） ＋ 出費（期間内）

**開始時点は測っていない。残差。** こう組むと5行の足し引きは**必ず**
「いま」（＝`GET /fund` の `total`）に戻る。**合わない内訳は無いほうがマシ**
なので、合わない形を作れなくしてある。意味のほうも正しい——目標が
始まった時点で財布に入っていた額そのもの。

**財布は1つで、日付では切らない**（#639）。**切るのは表示だけ**で、
`GET /fund` の計算には1バイトも触っていない。

スパチャの期間内は、**全体の半分から「始まる前のぶんの半分」を引く。**
期間ごとに半分にすると、両方が奇数のときに1円ずれて足して戻らなくなる。

**島の投げ銭（#1405）は5行目**（`split.island`）。期間内は、焼き直しの合計
（`fund.box.island`。「いま」に入っているのと同じ値）から**始まる前のぶん**
（`islandSiteTips` を `paidAt` の単一フィールドで切って読み、本番で、いまも
`paid` のものだけ足す）を引く。**払った額のまま**で、割らない。
行を分けないと、期間内に島で受けたぶんが「開始時点」に入って、目標の前から
あったお金に見える（足し引きは合ったまま意味だけずれる）。

**索引の要る読み方をしない。** `where` と `sum()` を組み合わせると
複合索引が要る（単一フィールドの自動索引には足す欄が入っていない）。
うちは作れない（#168）ので、**欄を絞って読んで、足すのはこちら**でやる。
2026-09-25 に本番でこれを踏んで、内訳がまるごと出なかった
（`docs/island-misses.md` #190）。

**組めなかったときは `splitWhy` に門の名前が入る**（`goal` / `total` /
`box` / `health` / `read` / `stale`）。**画面には出さない**——読む人に要るのは
「いま出せません」だけ。読むのは `python/admin/fund_desk_probe.py`。

**1つでも読めなければ `split: null`。** とくにドネの写し
（`islandFundDonations`。`python/doneru_ledger.py`）が無い日に 0 と読むと、
その日のドネがまるごと「開始時点」へ流れ込んで、**5行は足し引きが合ったまま
嘘をつく。** いちばん見つけにくい壊れ方なので、出さない側へ倒す。

### 履歴（`GET /fund/feed`）

`?since=`（それより後だけ）・`?before=`（続き）・`?limit=`（既定12・最大120）。

**3つの入れ物（スパチャの控え・ドネの写し・島の投げ銭の受け取り）から
それぞれ1ページ+1件ぶん引いて、手元で混ぜて切る**（Firestore に
コレクションをまたぐ並べ替えは無い）。並べるのは `at` で、`day` だと
同じ晩の中で順が決まらない——配信中はそこがいちばん見たい。

**島の投げ銭（`kind: "island"`。#1405）は、本番で、いまも `paid` のものだけ。**
テストの支払いと返金・払い戻しの請求は出さない（`fundDesk.ts` の `islandTipYen`。
`python/fund_box.py` の `island_counts()` と `island_yen_of()` の写しで、
`functions/selftest/fund_docid_selftest.mjs` が同じ入力で突き合わせる）。
`livemode` と `status` で絞りながら並べると複合索引が要るので、`paidAt` の
単一フィールドで並べて読み、手元で絞る。**絞って1ページに足りなければ読み足す**
（足りないまま混ぜると、ページの境目より新しい島の1件が二度と出てこない）。
名前はアラートに出した名前（`displayNameSnapshot`）、本文は払った人の
メッセージ、`at` は `paidAt` を日本時間の ISO8601 に直したもの。

**`at` を持たない控えは、この並びに出てこない**（GAS の表から移した13件）。
黙って落とさず、件数と額を `noTime` で返す。

`since` を渡した回は、`at` の**同じ単一フィールド**に範囲と並べ替えを掛ける
ので、自動でできる索引の範囲に収まる（複合索引は作れない。#168）。

### もう一度出す（`POST /fund/replay` → `GET /alertbox/{合言葉}/replay`）

あやとの言葉「たまに配信中見逃すので。…本当は即時で再アラートできる機能ほしい」。

押すのは机、置き場は `islandFundReplay/{アラートボックスの合言葉}`、
拾うのは配信の OBS（3秒ごと）。`functions/src/remote.ts` と同じ形で、
**書くのはあやとだけ、読むのは合言葉を知っている人だけ。`where` も
`orderBy` も使わない**（#168）。

**変なものを配信に出さないための守りが4つ。**

1. **送られてきた字は1文字も通らない。** 受け取るのは「どの1件か」だけで、
   出す名前も額も本文も**台帳から組む**（`remote.ts` の `PLACES` と同じ考え）。
   島の投げ銭は `islandSiteTips` から組み、**履歴に出るもの（本番で、いまも
   `paid`）だけ**を出す。テストの支払いを本番の配信に出さない（決定の記録 0017 の7）。
   配信には**島の投げ銭のアラートと同じ形**で出る（`GET /alertbox/{合言葉}/replay` の
   `show.kind` が `island`。アラートはつなぎ口と同じ `island-` の頭の通知で組むので、
   Doneru の donation と同じ描きかたで、額の後ろは呼び名。
   `app/alertbox/connectors/replay.ts`。決定の記録 0034）
2. **二度押しで二度出ない。** 同じ1件を1分のうちにもう一度頼まれたら、
   印（`seq`）を進めずに `already: true` を返す。画面のほうでも、出したあと
   1分は押しどころが戻らない（**片方が外れても配信に2回出ない**）
3. **2分より古い指示は配信へ返さない**（`seq: 0`）
4. **配信側は、起き上がって最初に受け取った印を控えるだけで出さない。**
   OBS を開き直した瞬間に、さっき押された指示が流れるのを止める

`GET /alertbox/{合言葉}/replay` は**ログインが要らない**（OBS のブラウザソースは
合言葉を持てない。`GET /alertbox/{合言葉}/fund` と同じ）。

確かめかたは3本、どれも毎 PR で走る（本番も Firestore も触らない）。

| | 見るもの |
| --- | --- |
| `functions/selftest/fund_owner_selftest.mjs` | **本物の `ownerUid` を通して** 5とおり × 10本。403 と「1バイトも書いていない」まで |
| `functions/selftest/fund_desk_selftest.mjs` | 2回入れても増えない・入らないものが入らない・消すのは書類IDだけ・焼き直しの数・**内訳の足し引き（島の投げ銭の5行目も）**・**履歴の並び（島の投げ銭も。テストの支払いが前に並んでも落ちない）**・**もう一度出すの4つの守り** |
| `functions/selftest/fund_docid_selftest.mjs` | **Python と TypeScript の書類IDが1文字も違わない**。島の投げ銭を机に出すかの判定も同じ |

`GET /state` が返すもの（`site/lib/api.ts` の `IslandState`）:

| 鍵 | 中身 |
| --- | --- |
| `stats` | 配信本数・日数・コメント数・のべ人数・常連の数・直近5本 |
| `residents` | 名前かアイコンを出してよいと言った人だけ。**チャンネルIDも uid も返さない**（下） |
| `residentDays` | **キャラクターの書類ID** → 一緒にいた日数。読めなかったときは `null` |
| `nordic` | `arrivedOn` / `endedOn` |
| `limits` | **字の長さの上限**（下） |

`current`（いまどこ・島だより・島の景色）と `notes`（企画に貼った古い付箋）は
返さなくなった（#1281）。どちらも読む画面が無い——居場所は滞在の表
（`site/content/stays.ts`）が持ち、付箋はテーマ付きの `/stickies` だけになった。
`notes` のために、島を開くたび付箋を200件読んでいた。

#### `fundGoal` — 応援所の上に出す、いまの目標（2026-12-08。決定の記録 0050）

`{label, use?}` か `null`。貯金箱の焼き直し（`island/state.fund.box.goal`）に入っている、いまの目標の**名前と使いみちだけ**
（額・日付・人を指す値は入れない）。作るのは `functions/src/tip.ts` の `tipGoalOf`。使いみち（`use`）は目標の行
（`islandFundGoals/{from}.use`）で、机（`/me/desk` の貯金箱）が `POST /fund/goals` の `use` で書く。書いていなければ欄ごと無い。
応援所は名前があれば「いまの目標は「名前」です！」の行を出し、使いみちはあるときだけその下に出す（`site/components/tip/TipUse.tsx`。
#1469 の受け入れ 2回目のあやとの文面。2026-12-09）。`null`・読めないときは、札の題と決まった1行だけ。

#### `limits` — 字の長さは、ここが正（2026-10-13）

`{note, reply, name, link, planTitle, tipYenMin, tipYenMax, tipMessageMax, tipWishMax}`。**定数だけで、人を指す値は1つも入らない**
（だから CDN にも焼いてよい）。

`tip` で始まる3つは、島で受ける投げ銭（13章）の**額の幅と字数**で、正は `functions/src/tip.ts`
（`TIP_YEN_MIN`・`TIP_YEN_MAX`・`TIP_MESSAGE_MAX`・`TIP_WISH_MAX`）。`tipYenMax` はあやとの決めた上限ではなく、
Stripe の1回の上限（13章）。`/tip` の画面は額と字数の3つがそろって届くまで払わせない（`site/components/tip/yen.ts` の `tipLimitsOf`）。
`tipWishMax`（キャラクターの希望の字数。決定の記録 0050）が無い古い口では、画面は希望の欄を出さない。

画面は長いあいだ同じ数字を自分で持っていた——`site/components/live/Notes.tsx` の
`const MAX = 120;` に「**サーバー側の `MAX_NOTE_LEN` と同じ**」と書き添えて。
**書いた人は気づいていて、止め金だけが無かった。** 同じ形が島じゅうに
**15か所**ある（`docs/island-db.md` の「同じことが2か所」）。

止め金を15本足すのではなく、**2か所であることをやめる。**
先例は `/stampline/mine`（2026-10-14 に閉じた。11章）で、あちらは返事に
`max` と `maxLen` を乗せていて、画面は数字を1つも持っていなかった。
**15か所のうち、正しい形はそこ1つだけだった。**

**届くまでは上限が付かない。** 画面側に既定の数字を置くと2か所に戻るので、
置かない。上限そのものはサーバーが必ずかける（`cleanText`）。

**一度に全部は動かしていない**（2026-10-13 に3か所）。どれを動かしてどれが
残っているかは `docs/island-db.md`。

**`residents[]` は、チャンネルIDも uid も返さない**（#133）。返す欄は4つ。

| 欄 | 中身 | なぜこの形か |
| --- | --- | --- |
| `here` | uid を潰した16字（sha256 の頭） | 「いま島にいる人」を結ぶ鍵。**逆は引けない** |
| `icon` | キャラクターの書類ID | 絵を引くのはサーバー（`islandCharacter.channelId`）。図鑑に結ばれていない人は無い |
| `name` | 出してよいと言った名前 | 言っていなければ `null` |
| `photo` | 出してよいと言ったアイコン | 同じ |

**この一覧に載る条件は「名前か顔を出してよい」で、「チャンネルを教えてよい」ではない。**
`channelId` は `youtube.com/channel/UC…` を開けば本人の顔と名前に直結する字なので、
公開のカードからも（`docs/island-incident-2026-09-14-cards.md` 8-2）、日数の鍵からも
（#115）落としてある。**ここだけ残っていた。**
向こう側が使っていたのは絵を引くためだけなので、引いた答え（`icon`）を返す。

**uid を返していたのは、突き合わせの鍵になるから外した。** 2026-09-17 の実測で、
企画の口（いまは畳んだ）の `byUid` をここの `uid` で引くと、**企画の画面には
名前を出していないのに、出した人の名前と顔が分かった**（1人ぶん・2件）。
口を2つ叩けば済む形だった。かわりに `here`（uid を潰した字）を返す。
居場所（`islandHere/{uid}`）の書類IDを読む側が同じように潰して突き合わせる
（`site/lib/hereRest.ts`）。**この字から `islandHere/{uid}` は書けないし、
uid を鍵にしている他のどこにも当たらない。**

**`residentDays` の鍵はチャンネルIDではない。** 前はそうだったが、
チャンネルIDは `youtube.com/channel/UC…` を開けば本人の顔と名前に直結するので、
ログインなしで「このチャンネルの人は N 日来ている」が誰にでも読めていた。
しかも `orderBy("days").limit(60)` で上位を返していたので、**キャラクターを
作っていない人**——島に何も出していない人——まで混ざっていた。
いまはキャラクターの書類ID（`GET /characters` の `id`・図鑑の絵の id）を鍵に、
**`islandCharacter.channelId` で結べている人ぶん**だけを返す。
図鑑がもともと見せている「この絵の人は N 日」より細かいことは言わない。

**載っていないことは「0日」ではない。** `channelId` で結べていない人は
ここに出ない。画面は数の無い人の欄を出さない（`docs/island-misses.md` #115）。
**読めなかったときは `null`。** `{}` と同じ顔で返すと、落ちた日に
図鑑ぜんぶが「数の無い人」に見える。

**`stats.latest[]` の鍵は `videoId` ではなく `video_id`。**
BigQuery の `SELECT AS STRUCT video_id, …` をそのまま焼いているため
（`python/island_daily_stats.py`）。

## 2. その日の出来事（`islandStreamEvent`）

写真・動画・カードを、日付と一緒に結ぶ入れ物。**口の名前は `/nextplans` のまま**
（視聴者さんが企画を出していたころの名前）。残っているのは、机の「配信」
（`site/components/me/PlanVideos.tsx`）が使う2本だけ。

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `GET` | `/nextplans` | 誰でも | 一覧（しまったもの・引っ込めたものは出さない）。`?events=1` は付けても付けなくても同じ答え |
| `POST` | `/nextplans/:id/videos` | あやとだけ | この出来事のものだと決めた配信。URL を貼ってもよい。**送った一覧でまるごと置き換わる** |

返すのは題・日付・場所・本文・リンク・写真・埋め込み・`planId`（Git 側の企画の
slug）・`videoIds`。**出した人も、ハートも、段（提案→これから→やった）も返さない。**
視聴者さんが企画を出す・育てる・ハートを押す口と、あやとが段を動かす・しまう口は
#1281 で畳んだ（10章）。入れ物には、採らなかった提案が `hidden` のまま字を残して
3件入っている（2026-11-23）。

## 3. その日の出来事に付く写真とカード

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `GET` | `/streamevents?day=YYYY-MM-DD` | 誰でも | **その日の出来事**。1日に何本でも立つので配列 |
| `GET` | `/streamevents/:id/images` | 誰でも | その出来事の画像 |
| `POST` | `/streamevents/:id/images` | あやとだけ | 画像を貼る。**貼った時点でカードも作る**（1日120枚）。**出来事が1つも無い日でも作る**（カードの軸は写真の日） |
| `POST` | `/streamevents/images/:id` | あやとだけ | どの出来事のものかを付け替える。`day`（写真の日）も直せる（1日ずれて貼ったとき。道具は `python/admin/image_day.py`）。`videoIds`（11文字・40本まで）も受ける＝**この写真はこの配信のもの**と名乗らせる（0時またぎの逃げ道。**画面はまだ無い**）。カードも作り直す |
| `DELETE` | `/streamevents/images/:id` | あやとだけ | 画像を消す。**カードも実体も消える** |
| `GET` | `/nordic/photos` | 誰でも | 日付から入る道。`days[].people[]` は**絵と名前だけ**（`channelId` は返さない）。**読むのは `islandStreamEventImage`**（2026-10-13。それまで旧 `nordicPhotos` を読んでいた） |
| `POST` | `/nordic/photos` | あやとだけ | 日付から貼る。**書く先は1つだけ**（2026-10-13。それまで新旧の両方に書いていた） |
| `DELETE` | `/nordic/photos/:id` | あやとだけ | 消す。**旧に残っている行も道連れにする** |
| `GET` | `/cards` | 誰でも | 配られたカード。**上限で切らない**（2万枚の栓だけ。鳴ったら `logger.error`）。**`channelId` を返さない**。名前は出してよいと言った人ぶんだけ |
| `GET` | `/cards/mine` | ログイン済み | **自分のカードだけ。** 未ログインは 401。`Cache-Control: no-store` |
| `POST` | `/cards/:cardId` | 本人 | 自分のカードを動かす（`cardId` は `<画像のID>__<チャンネルID>`。**`/cards/mine` から取る**） |

**口の名前は旧のまま、中身だけ新に寄せた**（2026-10-13）。
`/nordic/photos` という道はそのまま使えるので、画面は1行も触っていない。

長いあいだ、ここは**書くのは新旧の両方・読むのは旧**だった。
`island-db.md` の責務の表は 2026-10-01 から「**新が正**」と書いていたのに、
**公開の面に出ていたのは旧のほう。** しかも書くのは `Promise.all` で
まとめ書きでも取引でもないので、片方だけ失敗したらずれる——**ずれても
赤くなるものが1本も無かった。**

寄せる前に数えた（2026-10-13）: 旧 **117件** / 新 **117件** /
**旧にしか無い 0件**。道具は `python/admin/nordic_photo_pair.py` で、
同じものが `backup.yml` から毎晩走る。**向きは1つだけ見る**（旧 ⊆ 新）——
新にしか無いのは、寄せたあとのふつうの姿なので緑。

**カードを読む口が2つあるのは、`/cards` が「誰が、いつ投げ銭したか」に
なってしまうから。** カードは投げ銭の台帳からしか作られないので、
1枚ごとに `channelId` と `day` を返すことは「そのチャンネルがその日に
投げ銭した」と言うのと同じ。`/me`（`site/components/me/MyPage.tsx`）が
自分の1枚を出すためだけに、それを全ブラウザへ配っていた。

| | `GET /cards` | `GET /cards/mine` |
| --- | --- | --- |
| 誰が | 誰でも | ログイン済み（未ログインは 401） |
| 何を | 島じゅうのカード（**全部。上限で切らない**） | **その人のカードだけ** |
| 誰のぶんかの決め方 | — | `islandUsers/{uid}.channelId`。**送られてきた値は見ない** |
| チャンネルが結ばれていない人 | — | `{cards: []}` を 200 で返す（500 にしない） |
| `channelId` | **返さない**（欄ごと無い） | 返す |
| `id` | `<画像のID>__<絵>__<通し番号>`。**人を指さない** | 本当のカードID |
| それ以外の欄 | 同じ | 同じ |
| 1日の上限 | 無い（読むだけ） | 無い（読むだけ） |
| 掛け値 | `public, max-age=30, s-maxage=60` | **`no-store`**（CDN にも中間にも置かせない） |

**上限で切らない**（あやと 2026-10-01「カードは600が上限とかやめて欲しい。
大昔のカードも取得できないとおかしい」）。前は新しい順600枚で切っていて、
本番の617枚のうち**いちばん古い17枚が公開の口から取れていなかった。**
カードは**写真1枚 × その日投げてくれた人**なので、写真が96枚でも617枚になる——
写真の枚数で見積もると足りなくなる。

残してあるのは**2万枚の栓**だけで、鳴ったら `logger.error` を出す。
**栓が鳴ったら栓を上げるのではなく、送り（ページング）を入れる。**
2万枚は画面が耐えられる枚数ではない（1,000枚で生 479KB／gzip 44KB）。

**切れたことは応答では言わない。** 代わりに、毎晩の見張り
（`python/card_gap_watch.py`）が**置き場の枚数と、この口が返した枚数を
突き合わせる**。合わなければ赤。応答に「切れた」の欄を足すのは画面側と
一緒に決める話で、送りを入れるときに合わせる。

**`/cards` から `channelId` を落とすだけでは足りない。** 書類IDが
`<画像のID>__<チャンネルID>` なので、**欄を消しても ID から読める。**
だから公開の `id` も差し替えてある。入れてよいのは「その応答の中で一意」
「同じ中身なら毎回同じ」「人を指さない」の3つだけで、使い道が
**React の key しかない**（`POST /cards/:cardId` は画面のどこからも呼ばない）。
絵（`icon`）は同じ応答でもう公開しているので、そこに新しい情報は足さない。
**チャンネルIDのハッシュにはしない**——同じ人だと分かる印を新しく作ってしまう。

`/cards/mine` はログインした人ごとに中身が違うので、`s-maxage` に載せては
いけない。載せると他人のカードが誰かの手元に届く。

確かめは2本。`/cards/mine` が `POST /cards/:cardId` の照合式に食われない
ことは本体から正規表現を切り出して見ている
（`node functions/selftest/cards_mine_selftest.mjs`）。公開の応答に
`UC` で始まる字が1つも無いこと・公開の `id` が重複しないこと・
`/cards/mine` には残っていること・**写真に入れられる人が1人も変わらない**
ことは `node functions/selftest/cards_public_selftest.mjs`。

### 3.1 写真の取り込み（`/cardimport/…`。あやとだけ）

中身は `functions/src/cardImport.ts`。入出力と状態の決まりは
[`card-import.md`](./card-import.md) の2〜3章が正。

| メソッド | パス | 何を |
| --- | --- | --- |
| `GET` | `/cardimport` | 取り込みの一覧と、いちばん新しい（`?batch=`）回の候補 |
| `GET` | `/cardimport/img/<sha>` | 候補の中身（webp）。`?s=t` で一覧用。`Cache-Control: private` |
| `POST` | `/cardimport/decide` | 外す／戻す（candidate ⇄ excluded だけ） |
| `POST` | `/cardimport/calib` | 認識合わせの答え |
| `POST` | `/cardimport/register` | `max` 枚まで登録（手で貼るのと同じ `saveEventImage`。**1日120枚の枠は使わない**）。`dryRun` は1バイトも書かない。画面は下見（`dryRun`）だけに使う |
| `POST` | `/cardimport/start` | 裏の登録を始めて、すぐ返す（Cloud Tasks の係 `cardImportRun` が3枚ずつ並べて回す。画面は閉じてよい。決定の記録 0093） |
| `GET` | `/cardimport/job` | その回の裏の登録の進み具合（`?batch=`）。1書類だけ読む |
| `POST` | `/cardimport/put` | 取り込み（Actions）が候補を私有の置き場に置く |

**枝の入口で `ownerUid` を1回見て、どの口もそこで 403。**
確かめは `node functions/selftest/card_import_selftest.mjs`。

## 4. 付箋

入れ物は `islandNotes`。企画に貼る旧来の口（`/notes`）は #1281 で畳んだ（10章）。
入れ物には、あちらの `planId` を持つ古い行が残っていて、ここで読むのは
`theme` を持つ行だけ。

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `GET` | `/stickies` | 誰でも | **テーマに**貼られた付箋。`?theme=` で1つ、無ければ横断の新着。**非公開の付箋は1枚も返さない**（下）。`?archived=1` と `?seen=1` と `?private=1` は**あやとだけ** |
| `GET` | `/stickies/waiting` | あやとだけ | **まだ何もしていない**付箋の数と、その id。本文も名前も返らない（机の札のバッジ）。あやと自身の付箋は数えない（運営が返す。下の「付箋の見回りの道」） |
| `POST` | `/stickies` | 誰でも | テーマに付箋を貼る（2,000字まで。**1日の枚数は数えない**——あやと 2026-11-04「不正が出てきてからで良い。いまは性善説でまわってる」。荒れたら戻す）。**絵を付けるならログイン**（下）。**締め切った宛先は 409**（下）。リンクは1本だけで、**2,048字を超えたら `400 bad link`**（切らない。12章）。**`private: true` で非公開**（下。こちらは1日5通）。**パスワード・カード・メール・電話番号は断る**（下）。ログインした人がショートのテーマに公開で貼って、島のくらしの特典（編集がぜんぶ終わる。1人1日1回。V-A06-4）が付いたら `perk: true` と仕上がった本数 `perkN`、付かなかったら訳 `perkWhy`（編集所が空 `empty`・ひとことだけ `thin`・きょうの分は済んだ `used`。付かないときは、その日の1回も減らない。決定の記録 0138）が答えに付く。ゲームを始めていない人・ほかのテーマでは、どれも付かない |
| `POST` | `/stickies/:id/heart` | 誰でも | ハート。**もう一度押すと外れる**（1日120回） |
| `POST` | `/stickies/:id/reply` | あやとだけ | 返信する。**`as: "guide"` で「あやと島案内鳥」の名義**（下）。空で送ると取り消し。**字数では切らない**（あやと 2026-12-08「返信の文字制限解除してほしい」。前は300字で、長い返信が文の途中で黙って切れていた）。残した上限 10,000字は Firestore の書類1枚（1MiB）を守る安全柵で、**超えたら切らずに `400 too long`**（書き込み0）。画面の欄は `GET /state` の `limits.reply` から受ける |
| `POST` | `/stickies/:id/seen` | あやとだけ | **既読にする・戻す**（読んだが返さない）。付箋は1文字も変わらない |
| `POST` | `/stickies/:id/archive` | あやとだけ | しまう・戻す。**消えない** |
| `DELETE` | `/stickies/:id/pic` | あやとだけ | 貼られた絵だけを外す。**置き場の実体も消える**（字は残る） |

### 返信の名義（2026-12-20・決定の記録 0104）

返信は1枚に1つで、**誰の名で出すか**を持つ。運営が毎日の付箋の見回り（`.claude/skills/sticky-triage/SKILL.md`）で返した1枚は
「あやと島案内鳥」、それ以外は「あやと」。

| 送るもの（`POST /stickies/:id/reply`） | 書類（`replyAs`） | 一覧の返り（`replyAs`） | 画面の名前 |
| --- | --- | --- | --- |
| `{text, as: "guide"}` | `"guide"` | `"guide"` | あやと島案内鳥 |
| `{text}`（机から。書き直しも） | **欄ごと消す** | 無い | あやと |
| `{text: ""}`（取り消し） | 返信ごと消す | 無い | — |
| `as` がほかの字 | 書かない | — | `400 bad as` |
| この欄ができる前の返信 | 無い | 無い | あやと |

- **叩けるのは今までどおりあやとの札だけ。** 案内鳥の名で返す道も、この関所の内側にしか無い
- 一覧は、返信の無い付箋・知らない字の名義を返さない（取り違えても案内鳥を名乗らない向き）
- 画面の名前は `site/lib/replyName.ts` の1か所から取る。視聴者さんに見せる名前に `Claude` を使わない（`docs/island-standards.md` §17）
- 見張りは `functions/selftest/sticky_guide_selftest.mjs`（口）と `site/selftest/replyname_selftest.mjs`（画面）

### 付箋の見回りの道（Actions。2026-12-20・決定の記録 0104。オーナーの付箋は 0139）

付箋の本文と名乗りは視聴者さんの字で、**Actions のログと入力は公開。** だから読むのも返すのも封をして通す。
どちらも「管理スクリプトを実行」（`run_admin_script.yml`）を手元の `python3 python/sticky_run.py` から押す。

| 道 | スクリプト | 公開に出るもの | 封の中（公開に出ない） | 封をほどける鍵 |
| --- | --- | --- | --- | --- |
| 読む（`sticky_run.py read`） | `python/admin/sticky_triage.py` | 宛先・件数（オーナーの分・1日を越えた分・ほかの宛先の合計・数えなかった立て札の数も）・何枚目から | ID・本文・名乗り・絵の有無と場所・リンク・貼った時刻・オーナーの印（`owner`）・1日を越えた印（`late`）・ほかの宛先ごとの件数（`others`） | 手元の使い捨ての鍵（`python/sealed_run.py`。注記で受ける） |
| 返す（`sticky_run.py reply`） | `python/admin/sticky_reply.py` | 付箋のID・字数・名義・sha256 の頭8字・成否 | 返信の本文と付箋のID | Actions のサービスアカウントの鍵（公開側は `python/admin/sticky_reply_key.txt`） |
| しまう（`sticky_run.py archive`） | `python/admin/sticky_reply.py` | 付箋のID・成否 | — | — |

- **読む道の「まだ」は `python/admin/_sticky_wait.py` の1か所**（返事・既読・しまった・伏せたを外す）。口の `waitingStickies` の条件を変えたらここも直す
- **オーナーの付箋の扱いだけが、机と違う**（決定の記録 0139）。机（`GET /stickies/waiting`）はあやとが返す所なので、あやと自身の付箋を数えない。
  見回りは運営が返す所なので、**宛先が `game`・`island`（あやと島へ）・`shorts…` のものは、あやとの付箋も返事待ちに数え、先頭に出す。** ほかの宛先のものは
  読む人への立て札なので数えず、数えなかった枚数を1行に出す（黙って外さない）
- 読む道の封は注記9行に収まるぶんだけ詰め、残りは `more`・`nextSkip`（`--skip` で続き）
- 返す道は**前の返信がある付箋に書かない**（`--overwrite` を名指したときだけ）。封の中のIDが入力と違えば書かない。
  鍵が替わっていたら書かずに止まる（`sticky_run.py key` で取り直してコミット）
- 本番の数えなおし（`notes_unanswered`）も、オーナーから運営への分を別の行で出す
- 見張りは `python/admin/sticky_triage_selftest.py`

### 非公開の付箋（応援所の問い合わせ。2026-11-29・#1480・決定の記録 0027）

**同じ `POST /stickies` に `private: true` を付けて送る。** 入れ物も同じ `islandNotes`。
ログインしなくても送れる。面は応援所の「困ったとき」（`site/components/live/TipHelp.tsx`）。

| | 公開の付箋 | 非公開の付箋 |
| --- | --- | --- |
| 公開の一覧（`?theme=`・横断・ハート順） | 出る | **出ない**（落とすのは `listStickies` の1か所） |
| あやとの机 | 「付箋に返事」の棚 | 同じ棚に「非公開」の札つきで混ぜる（`GET /stickies?private=1`。あやとだけ・`no-store`） |
| まだ返していない数（`/stickies/waiting`） | 入る | 入る（**届いたことは札の数で分かる**） |
| 書いた本人の一覧（`?mine=1`） | 出る | 印（`private: true`）つきで出る。届け先と手がかりは出ない |
| ハート | 押せる | **404**（無いのと同じ） |
| リンク・絵 | 貼れる | **400 `private takes text only`** |
| 返事の届け先（`contact`。メール1つ） | 無い | 書かなくてよい。形が違えば `400 bad contact` |
| 手がかり（`env`） | 無い | 本人が選んだときだけ。`device`・`browser`・`screen` は決まった字から、`error` は小文字の英数字と `_`。ほかの欄・値は `400 bad env`（UA の字そのものは受けない） |
| 罠（`hp` が空でない・`t` が無いか 2,000ミリ秒未満） | 見ない | **`400 bad form`** |
| 1日の枠 | 数えない | **1人5通**（uid か端末ID）・**島ぜんぶで100通**。超えたら `429 too many asks today` |
| しまう（`/archive`） | 消えない | **届け先と手がかりを消す**（本文は残る。戻しても届け先は戻らない） |

**本番で1回通す**のは `tip_e2e.yml` の `what=ask`（中身は `tools/tip/tip_ask.mjs` の頭）。試しの人（`tipTest`）で `/tip` の
「困ったときはこちら」→「運営にだけ聞く」から1通送り、机の口（`?private=1`・`/stickies/waiting`）に届く・公開の一覧（お題 `tip`・横断・ハート順）と
ほかの人の口（丸腰・試しの人の 403、ハートの 404）に出ない・関所（罠の欄・カードの番号の形・公開の付箋のメール）が書き込み0件で断る、を数え、
試しの人の付箋・1日の枠・islandUsers・Auth を消して、残っていたら赤。表は job summary と注記に数と種類だけ。
付箋を書いても知らせは飛ばない（口は書くだけで、書き込みで起きる関数も無い）。同じ1本を偽の口で回す見張りと、
守りを外した写しの対照は `functions/selftest/sticky_ask_selftest.mjs` の 13・14。

### どの付箋にも入れさせない字（2026-11-29・#1480）

`functions/src/askGuard.ts`。本文と名乗りの両方を見る。見る前に全角を半角に寄せる（NFKC）。

| 字 | 公開 | 非公開 | 返り |
| --- | --- | --- | --- |
| カードの番号（13〜19桁で Luhn が通る） | 断る | 断る | `400 {error: "secret", kind: "card"}` |
| パスワード・暗証番号のあとに値（数字か記号を含む4字以上） | 断る | 断る | `kind: "password"` |
| 確認コード・認証番号・セキュリティコードのあとに3〜8桁 | 断る | 断る | `kind: "code"` |
| 鍵（JWT・`Bearer`・`sk_live_`・トークンのあとに値） | 断る | 断る | `kind: "token"` |
| メールアドレス | 断る | 通す | `400 {error: "contact", kind: "email"}` |
| 電話番号（0 で始まる10〜11桁・`+81`） | 断る | 通す | `kind: "phone"` |
| 絵（お題 `tip` だけ） | 断る | — | `400 no picture here` |

**語だけでは断らない。**「パスワードを忘れました」「確認コードが届きません」は通る
（`functions/selftest/sticky_ask_selftest.mjs` が対照として貼って見る）。

### 締め切った宛先には貼れない（2026-10-12）

**宛先を畳むのは画面の仕事ではない。** `site/content/themes.ts` で畳んだ宛先
（`closed: true` と、企画あての「日が過ぎたら」）は、`POST /stickies` が
**409 `theme shut`** で断る。2026-10-11 まではサーバーが宛先の表を知らず、
slug を直に投げれば畳んだ宛先にも貼れていた（`docs/island-misses.md` #225）。

| 当てたもの | 返り |
| --- | --- |
| 形が違う宛先（`[a-z][a-z0-9-]{1,39}` 以外） | `400 bad theme` |
| 畳んだ宛先（`closed: true`） | `409 theme shut` |
| 企画あての宛先で、その企画の終わった**翌日 0時（JST）以降** | `409 theme shut` |
| **表に無い宛先** | **通る**（200） |
| 畳んだ宛先に、あやとが立て札（`byOwner: true`） | `409 theme shut` |

**400 ではなく 409。** 送られた字は正しく、受け取る側が閉じている、という話。
画面もそう読んで「この話の付箋は、もう締め切りました。」と出す
（`site/components/live/Notes.tsx`。400 だと「少し待って、もう一度」になって、
待っても二度と通らないことが言えない）。

**表に無い宛先を断らないのは、今までどおり。** 島の表に1行足した日に
Functions を配り直さなくても貼れるようにしてある（`THEME_ID` の注）。
断るのは**畳んだものだけ**で、持っているのは許す表ではなく**断る表**。

**ハートと返信は塞がない。** 締め切ったのは「新しく書く」ことで、
すでに貼ってある付箋に反応することではない。

締め切りの表の正本は島の側（`site/content/themes.ts`）で、Functions が持って
いるのはその写し（`functions/src/shutThemes.ts`。
`node functions/tools/shutthemes.mjs --write` が組み立てる）。
**ずれたら赤くなる**——`node functions/selftest/sticky_shut_selftest.mjs` が
口を直に叩いて（畳んだ宛先に 409・企画あての境の前後・あやとの立て札・
ハートは押せる）、最後に写しを島の表から組み直して突き合わせる。

### 付箋に貼る絵（2026-10-08）

**字はいままでどおりログイン不要。絵だけログインが要る。** 絵は
あやとのチャンネルに紐づく公開の面に即出るので、**誰が貼ったか辿れない
状態では受けない**（字は「しまう」で下ろせる。**絵の1日6枚の枠は、字の枠を外した 2026-11-04 のあとも残してある**——置き場に実体が残るのは絵だけ）。

送るのは `POST /stickies` の中に**2枚**。どちらもブラウザで焼いたもので、
`image`（開くほう・長辺1200）と `thumb`（板に並ぶほう・長辺480）、
それぞれの寸法（`w` `h` `tw` `th`）。**片方だけは受けない**——
板に並ぶほうを省く道を開けると、貼られるほど重い面になる。

断るものと、返る状態:

| 当てたもの | 返り |
| --- | --- |
| ログインしていない人の絵 | `401 no token` |
| 4MB を超える絵 / 512バイト未満 | `400 bad size` |
| jpeg・png・webp でない（**中身のバイトで見る**。拡張子も `Content-Type` も信じない） | `400 not an image` |
| base64 でない字 | `400 bad image` |
| 絵を2枚以上（配列） | `400 one picture only` |
| 板に並ぶほうが無い / 600KB 超 | `400 thumb …` |
| その日もう6枚貼っている | `429 too many pictures today` |

**どれに外れても、置き場には1バイトも書かない。** 守りが効いているかは
`node functions/selftest/sticky_pic_selftest.mjs`（0=通った / 1=抜けた /
2=確かめられなかった）。本物の絵3枚で**貼れることを先に**見てから、
断るほうを44件数える。

**ブラウザから Cloud Storage へは触らせない。** `storage.rules` は
`allow read, write: if false` のまま（`docs/island-db.md` 4.4）。

## 5. おたずね・わかれ道・訪問

**`islandPolls` は2つの用途に相乗りしている。** `at` を持つ書類は「わかれ道」
（`/fork`）、持たない書類は「今夜のおたずね」（`/poll`）。どちらの口も、
自分の担当でないほうを読み飛ばす。

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `GET` | `/poll` | 誰でも | 今夜のおたずね |
| `POST` | `/poll/:id/vote` | 誰でも | 投票（1日30回） |
| `GET` | `/fork` | 誰でも | わかれ道の票数だけ |
| `POST` | `/fork/:id/vote` | 誰でも | 投票（1日30回） |
| `POST` | `/visit` | 誰でも | その日の訪問者を1つ数える。**1人1日1回** |

## 6. 旅の日記 ── **ここには無い**

その日に起きたことは `site/content/nordic.ts` の `NORDIC_LOG`（焼き込み）で、
口を通らない。あやとが送ってきた一言を、受け取った側が焼いて出す
（`docs/nordic-depart.md` 2章）。`GET`/`POST`/`DELETE /nordic/log` は外した。

## 7. ログイン

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `POST` | `/me` | ログイン済み | 島での見え方を保存する（`nickname` / `showName` / `showPhoto`）＋**チャンネルを結ぶ**（`ytToken`）。返りの `icon` は**自分のキャラクターの書類ID**（図鑑の `channelId` との突き合わせ。居ない・2人当たるときは `null`、図鑑を読めなかった回は欄が無い。画面はこれで自分の絵を引く。決定の記録 0149） |
| `GET` | `/me/wardrobe` | ログイン済み | 自分のキャラクターの着せ替えの棚（`{character, wearing, outfits}`。結んでいない・居ない・2人当たるときは `{character: null}`）。`wearing.wear4` は名簿と同じ Ver.4 の写し（下の「名簿の1人が持つ着せ替え」。`/me` の上部が手に持つ品はこれを読む） |
| `POST` | `/me/wardrobe` | ログイン済み | 棚の1枚を着る（`{outfit}`）。**1日1,000回**（壊れた画面が叩き続けたときの歯止め。着替えを1日で止めるための数ではない）。いま着ている絵をもう一度押しても数えない |

**どのキャラクターが誰のものかは、本人に選ばせない。** 誰にどの絵かはあやとが
決めていて、本人の口は結んだチャンネル（`islandUsers.channelId`）と
`islandCharacter.channelId` の一致でしか引かない。本人に選ばせると、他人の絵を
自分のものにできてしまう。**本人が選べるのは、自分のキャラクターの棚の中で
「いま着る絵」だけ**（`docs/island-character.md` 5章。中身は `functions/src/wardrobe.ts`）。

棚に足す・名前を付ける・着せる・消すのは**あやとだけ**:

| メソッド | パス | 何を |
| --- | --- | --- |
| `GET` | `/characters/{id}/wardrobe` | 棚と、いま着ているもの |
| `POST` | `/characters/{id}/wardrobe` | 棚に1枚足す（役どころは1つずつ。棚が空なら先にいまの1組を1枚目に入れる） |
| `POST` | `/characters/{id}/wardrobe/{絵のid}` | 1枚に役どころを足す・名前を直す（着ている1枚なら島にも写し、そのときだけ机の一覧を差し替える1人ぶん `character` も返す） |
| `POST` | `/characters/{id}/wardrobe/{絵のid}/wear` | 着せる |
| `DELETE` | `/characters/{id}/wardrobe/{絵のid}` | 1枚を消す（着ている絵は 409） |

### チャンネルを名乗らせない（2026-10-13）

**`body.channelId` はもう見ない。** 受け取るのは `ytToken`（Google の
OAuth アクセストークン）だけで、口が
`youtube/v3/channels?part=snippet&mine=true` を自分で引く
（`functions/src/youtubeOwner.ts`）。`mine=true` はトークンの持ち主の
チャンネルしか返さないので、**他人のIDを送っても1バイトも書かれない。**

前は送られてきた `channelId` をそのまま `islandUsers` に書いていた。
あれは公開の値なので、ログインできる人なら誰でも他人を名乗れて、
`GET /cards/mine` で他人のカードが読め、`POST /stampline/mine`（2026-10-14 に閉じた）で
他人の「戻らないことば」が上書きできた。3つとも
「送られた値を信じず `islandUsers` から引き直す」形で書いてあったが、
**引き直した先が言い値だった**（`island-db.md` の `islandUsers` の節）。

- `body` から読むのは **`nickname` / `showName` / `showPhoto` / `ytToken`** の4つだけ。
  `handle` `title` `thumbnail` は**1つも読まない**
- **`channelId` が body に在ったら、400 `{"error":"channelId not accepted"}`。**
  黙って無視しても書かれはしないが、**塞がったことを外から確かめる
  手がかりが1つも残らない。** ここが 400 を返すなら、新しいほうが本番に
  出ていることが**1バイトも書かずに**分かる（締め切った宛先を 409 で
  確かめたのと同じ形）。**断る判定は合言葉を見るより前**に置いてある——
  あとに置くと、確かめるのに本物のログインが要る（＝書く側を叩かないと
  確かめられない）。合言葉を持っていない人に新しく分かることは1つも無い:

  ```bash
  curl -s -o /dev/null -w '%{http_code}\n' -X POST \
    https://live-streaming-d3cac.web.app/island-api/me \
    -H 'content-type: application/json' -d '{"channelId":"UCbbbbbbbbbbbbbbbbbbbbbb"}'
  # 400 … 新しいほうが出ている（1バイトも書いていない）
  # 401 … まだ古い（`no token`。言い値はここまで見られていない）
  ```
- **配る順は Hosting が先、Functions があと。** 逆にすると、古い画面が
  `channelId` を送って 400 で弾かれる。先に Hosting を出せば、
  そのあいだ（新しい画面 × 古い口）は結びが1回ぶん増えないだけで、
  **いま結んである人は何も変わらない**
- **合言葉が無い回（空の body ＝ `loadMe`）は YouTube を叩かない。**
  島を開くたびに往復すると割り当てを削る。そのとき `channelId` は
  **触らない**（消しもしない）
- 確かめが取れなかった回（トークンが腐っている／YouTube が落ちている）も同じ。
  **書くか書かないかは区別しない**——どちらでも「確かめられなかった」だけなので、書けば嘘になる
- **ただし理由は捨てない（#1469）。** `ytToken` が来た回だけ、答えに
  `link: {ok: true}` か `link: {ok: false, why}` を足す。`why` は5つ:
  `scope`（同意画面で YouTube のチェックが無い）・`quota`（YouTube の割り当て・混み）・
  `no-channel`（そのアカウントにチャンネルが無い）・`bad-token`（合言葉が腐っている・
  **島のクライアントに出た合言葉でない**）・`down`（それ以外）。
  画面はこれだけを見て、文とボタンを分ける（`site/components/live/SignIn.tsx` の `ChannelFix`）。
  空の body の回は `link` を返さない
- **合言葉の発行先を先に見る。** `oauth2.googleapis.com/tokeninfo` の `aud`/`azp` が
  島の OAuth クライアント（`youtubeOwner.ts` の `ISLAND_CLIENT`）でなければ、YouTube を叩かずに
  `bad-token`。`mine=true` だけだと、よそのアプリに渡した合言葉で結べた
- ログは `youtube mine failed <why> <どこで> <状態番号> <理由の英字>` と、うまくいった回の
  `youtube mine ok` だけ（合言葉・チャンネルID・Google の文面は出さない）
- 見張り: `functions/selftest/me_channel_selftest.mjs`（対照つき）

## 8. どねID の紐付け（#190）

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `GET` | `/donors` | あやとだけ | どねID と YouTube アカウントの対応表 |
| `POST` | `/donors/:viewerPk` | あやとだけ | 結ぶ・「分からない」にする |
| `DELETE` | `/donors/:viewerPk` | あやとだけ | 画面から足した行だけ消せる |

**毎朝の取り込みが置いた行は消しても翌朝また出てくる。**
`addedAt` のある行（画面から足した行）だけが消せる。

## 9. 配信の道具（ルーレット・遠隔操作・アラートボックス）

OBS に映すものと、あやとの手元のコントローラーを繋ぐ口。
**`sessionId` は推測できない32桁の16進で、それを知っていることが読む鍵。**
`firestore.rules` でコレクションごと閉じてあるのは、1つ知られたら全部読める
形にしないため。

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `POST` | `/roulette/start` | あやとだけ | ルーレットの席を開く |
| `GET` | `/roulette/:id` | 席を知っている人 | いまの状態（表示側 = OBS はログインできない） |
| `POST` | `/roulette/:id/comments` | あやとだけ | 新しく来たコメント。**栞を進めるので GET ではない** |
| `POST` | `/roulette/:id/items` | あやとだけ | 回すものを入れ替える |
| `POST` | `/roulette/:id/settings` | あやとだけ | 速さ・見た目・音 |
| `POST` | `/roulette/:id/spin` | あやとだけ | 回す。**当たりはサーバーで決める** |
| `POST` | `/roulette/:id/say` | あやとだけ | 当たった人へひとこと |
| `POST` | `/roulette/doneru` | あやとだけ | Doneru 側の下ごしらえ |
| `POST` | `/roulette/yt-token` | あやとだけ | YouTube のトークンを取り直す |
| `POST` | `/alertbox/session` | あやとだけ | アラートボックスの席を開く |
| `GET` | `/alertbox/:id/wss` | 席を知っている人 | 繋ぎ先 |
| `POST` | `/alertbox/:id/yt-token` | 席を知っている人 | トークンを取り直す |
| `POST` | `/alertbox/:id/superchat` | 席を知っている人 | スパチャ1件を豚の貯金箱の台帳へ（#305）。**同じ item id を2回投げても増えない**。入らないのは5つ（通知のテスト・円以外・0円以下・**1,000万円超**・ほどけないID。12章） |
| `POST` | `/alertbox/:id/log` | 席を知っている人 | **アラートのログの写し**を BigQuery へ1行（#1160）。決めた出来事だけ・1行 8KB まで・送り元ごとに1分 120行／1日 3,000行（下） |
| `GET` | `/alertbox/:id/fund` | 席を知っている人 | 配信の豚に出す額。**`GET /fund` を使わない**（あちらは CDN に5〜10分焼き付く） |
| `POST` | `/remote/session` | あやとだけ | 島の遠隔操作の席を開く |
| `POST` | `/remote` | 席の持ち主だけ | 島を動かす（見ている場所・ひとこと） |
| `GET` | `/remote?sessionId=…` | 席を知っている人 | いまの指示（表示側が読む） |

### OBS の名簿は、名前の**完全一致**で当てている

`GET /alertbox/:id/characters` が図鑑を全員ぶん返して、**当てるのは OBS の
手元**（`app/alertbox/matching.utils.ts`）。口の側（`GET /characters/lookup`）は
`?channel=` を `channelKeys`、`?alias=` を `lookupKeys` に当てる。
**どちらも完全一致で、2人に当たったら決めない。**

完全一致なので、**YouTube がハンドルに付けたしっぽ**（`@なまえ-r9z`
`@なまえ1234` の後ろ）を打たないかぎり当たらない。人はそこまで打たない。
落とした形を呼び名として足しておく道具が `python/admin/tail_alias.py` で、
しっぽの見分けかたと数えた結果は `docs/island-db.md` 2.4。

**口と OBS は見ている欄が違う**（口は保存された鍵、OBS は生の字）ので、
片方だけ直すと静かに食い違う。数えるのは `python/admin/alertbox_names.py`。

### 名簿の1人が持つ着せ替え（`held`・`wear4`。2026-12-15）

OBS とオーナー画面に返す1人（`functions/src/islandCharacter.ts` の `shapeFull`）には、着せ替えの写しが2つ付く。

| 欄 | 形 | 何 |
| --- | --- | --- |
| `held` | 持つ料理か null | いまの版の持つ料理（`wearing.dish`。R55）。前の版のアラートが読むので、Ver.4 が写したあとも返し続ける |
| `wear4` | `{item: {hold, x, y, s, r?, f?} \| null, pet: string \| null}` か null | 島のくらし Ver.4 の手に持つ品（料理・珍品・写真）と連れて歩く子（`wearing.item`・`wearing.pet`）。`r` は傾き（度）、`f` は左右の反転で、傾けず返さない品には無い。**Ver.4 がまだ写していない人は null**。写したあとは、品も子も無い人でも `{item: null, pet: null}` |

`wear4` は**写した人（`by`）と品の鍵（`key`）を返さない。** 形の崩れた品は持っていないことにする（写真は同じ置き場の道だけ）。形をそろえるのは `wear4Of` の1つで、`GET /me/wardrobe` の `wearing.wear4` も同じ関数から返す（自己テスト `wardrobe` の 9p）。どちらが正かは `docs/island-db.md` 3.3。

### 図鑑に人を足す口は、**書く前に YouTube を引く**（#155）

`POST /characters` と `POST /characters/{id}`（**あやとだけ**）は、
`channelName` にハンドル（`@…`）かチャンネルID（`UC…`）が来たとき、
**書く前に YouTube の表示名とチャンネルIDを引いて**、表示名を `aliases` に、
IDを `channelId` に入れる。ふつうの表示名が来たときは引かない。

ドネルは投げ銭の名乗りに**表示名**を入れてくるので、ハンドルだけで作ると
**その日のあいだ、その人は投げ銭から引けない**（`docs/island-db.md` 2.4）。

- **足すのは `aliases` だけ。** `channelKeys` には触らない
- **手で入れた呼び名は消さない。** 足すだけ
- `channelId` は**空のときだけ**入れる。すでに誰かに付いているIDは入れない
- **引けなくても作成は通る。** 返事に何が起きたかが入る

```jsonc
{
  "character": { … },
  "named": {
    "state": "added",   // added / already / skipped / failed
    "name": "えびっち", // 呼び名に足した字（added のときだけ）
    "why": ""           // 入れられなかった理由（failed のときだけ）
  }
}
```

外を1本引くので、**この口だけ返事が遅い**（実測 350ms 前後）。
引き先が黙っているときは時間切れ（8秒）で `failed` にして、作成は通す。

### コメントの口は、**落ちても 200 で返る**

`/roulette/:id/comments` と `/roulette/start` は、YouTube まで届かなかった
ときも 200 を返す。**コントローラーを止めないため**——手で足すぶんだけでも
ルーレットは回るので、面ごと下ろす理由がない。

そのぶん、**届かなかったことは本文の欄で言う。**

| 口 | 欄 | 届かなかったとき |
| --- | --- | --- |
| `/roulette/:id/comments` | `down` | `true`。`lines` は空、`live` は**見ない**（読めていないので言えない） |
| `/roulette/start` | `chatDown` | `true`。同じ回の `live` は**見ない** |

**この2つを見ないと、読めていない回が「まだ来ていません」「いま配信して
いません」に化ける**（`docs/island-standards.md` 10、`island-misses.md` #117）。
`down` は最初からこの口にあったが、画面が長いあいだ捨てていた。

### アラートのログの写し（`POST /alertbox/{合言葉}/log`。#1160）

面（`app/alertbox`）のログは `lib/log.ts` の `sendLog` がスプレッドシート（Apps Script）へ
送っている。**そこはそのまま。** 決めた出来事だけ、もう1本ここへ送り、Functions が
BigQuery **`live-streaming-d3cac.youtube_chat.alertbox_logs`** に1行ずつ入れる
（中身は `functions/src/alertLog.ts`。表が無ければ口が作る）。
**システムの側（セッション・Actions）からは、スプレッドシートは読めない。** こちらは読める。

**誰でも叩ける口**（OBS はログインできないので、32桁の合言葉を知っていることが鍵）なので、
安いものから順に断る。**Firestore を引くのは、形が通ったものだけ。**

| 順 | 見るもの | 外れたら |
| --- | --- | --- |
| 1 | 1行の大きさ **8KB**（`ALERT_LOG_MAX_BYTES`） | 413 |
| 2 | 出来事の名前（`ALERT_LOG_EVENTS` の**決め打ち**）・`sessionId` の形 | 400 |
| 3 | 口ぜんぶで1分 **600行**（Functions の実例ごとに手元で数える。知らない合言葉の総当たりの栓） | 429 |
| 4 | 1つの送り元（合言葉）で1分 **120行**（同じく手元） | 429 |
| 5 | 合言葉が誰かの OBS のものか（当たった合言葉は10分覚える） | 404 |
| 6 | 1つの送り元で1日 **3,000行**（`takeQuota(…, "alertlog", …)`。実例をまたいで数える） | 429 |

- **鍵はブラウザに渡さない。** BigQuery へは Functions のサービスアカウントで書く。
  `EXPO_PUBLIC_` は1つも足していない
- **合言葉そのものは表に入れない**（`source` は sha256 の頭12桁）。IP も入れない
- **視聴者さんの名前・メッセージは表に入る**（通知まるごとが `data` に入る。
  スパチャがすでに `chat_messages` に入っているのと同じ扱い）。
  **issue・ログ・Actions の出力には出さない**——読む道具が出すのは数と段と時刻だけ
- **1秒おきに鳴りうるもの（`connectorError`）は入れない。** つなぎ直しのたびに出るので、
  入れるとそれだけで1日の枠を食べる
- 面は名前の並びと 8KB を口と同じに持っていて、無い名前は送りもしない・大きければ
  `data` を `{tooBig: 長さ}` に替えて送る・429 なら1分休む。**送れなくてもアラートは
  1ミリも止めない**（待たない・投げない）
- **試し表示（`?preview=`）は写さない**（`copyAlertLogs` を呼ぶのは試し表示の枝を抜けた後ろ）

表の列（`ALERT_LOG_SCHEMA` が正）:

| 列 | 型 | 中身 |
| --- | --- | --- |
| `received_at` | TIMESTAMP | 口が受けた時刻。**日ごとの区切りの軸** |
| `logged_at` | TIMESTAMP | 面が書いた時刻（面の時計） |
| `session_id` | INT64 | 面を開いた時刻（ms）。**配信ごとの見分け** |
| `source` | STRING | 合言葉の sha256 の頭12桁 |
| `screen` / `event` | STRING | `AlertBox` / 出来事の名前 |
| `git_commit` | STRING | 面の版 |
| `notification_id` | STRING | `data.id`（通知のID）。無ければ NULL |
| `data` | JSON | 面が送った `data` そのまま |
| `ua` | STRING | User-Agent（PRISM のスマホか、PC の OBS か） |

**読みかた**（BigQuery の権限があるところで。Actions なら `alert_watch.yml`）:

```bash
python3 python/alert_log_report.py --hours 24      # 配信ごとの表。異常があれば終了 1、読めなければ 2
python3 python/alert_log_report.py --since 2026-11-10T13:00:00Z --json /tmp/a.json
python3 python/alert_log_report.py --session <session_id> --include-probe --expect mount,initSuccess,fxPlan
```

配信ごとに、受けた投げ銭・演出が出た・出なかった（理由つき）・動画の段でない・
`fxPlan` 抜け・待った ms（中央／最大）・`fxPrepLate`・`fxVideoFailed`・試しともう一度・版。
数えかたは道具の頭に書いてある。見張りは `python/alert_log_report_selftest.py`、
口の断りの試験は `node functions/selftest/alert_log_selftest.mjs`（大量・大きい行・知らない名前と、守りを1本ずつ外す対照）。

## 10. 畳んだ口

| 口 | いつ | なぜ |
| --- | --- | --- |
| `GET/POST /ideas`、`POST /ideas/:id/vote` | #171 | 一言の提案は企画（`/nextplans`）に一本化した |
| `GET/POST /drafts` | #171 | 下書きも同じ。本番は0件だった |
| `/state` の `ideas` | #171 | 誰も出していない8件のために、島を開くたび Firestore を1回よけいに読んでいた |
| `POST /nextplans`・`POST /nextplans/:id`・`POST /nextplans/:id/heart`・`GET /nextplans/:id` | #1281 | 視聴者さんが企画を出す・育てる・ハートを押す道。画面は #1277 で外していた |
| `POST /nextplans/:id/status`・`POST /nextplans/:id/archive`・`GET /nextplans?mine=1`・`?archived=1` | #1281 | あやとが段を動かす・しまう道と、自分の企画の一覧。画面は #1277 で外していた |
| `GET/POST /notes` | #1281 | 企画に貼る旧来の付箋。付箋はテーマ付きの `/stickies` に一本化した |
| `POST /current`、`/state` の `current` と `notes` | #1281 | いまどこ・島だより・島の景色。居場所は滞在の表（`site/content/stays.ts`）が持つ（#1278） |

**#1281 で畳んだ口は、畳む前に本番の呼ばれた回数を数えた**（2026-10-24〜11-23 の
30日。Cloud Run の要求のログ。`python/admin/api_calls.py`）。書く口はどれも0回。
読む口のうち `GET /nextplans?mine=1`（43回）と `?events` の無い `GET /nextplans`
（59回）は、ぜんぶ #1277 を出す前の `/me` と `/me/desk` からで、最後は 11-22。
`GET /notes` の3回は、ぜんぶ見回り（`python/public_ids_selftest.py`）からだった。

**残すのをやめた理由も同じ**。Functions と Hosting は別々に手で起動するので、
片方だけ先に出た日に掲示板がまるごと 404 になる。#171 は両方が本番に出て3日たってから畳んだ。
#1281 は、画面（#1277）が本番に出てから口を畳んだ。

## 11. スタンプのことば（#716。**2026-10-14 に閉じた**。#860）

住人が `/me` で、LINE スタンプに乗せる自分の1行を言い直す口だった。
スタンプは 2026-10-13 に LINE へ申請し、もう書き直しても入らないので、
`/me` の欄を全員から消して（あやとの決定。#860）、口も閉じた。
中身は `functions/src/stampLine.ts`。

| メソッド | パス | 誰が | 返事 |
| --- | --- | --- | --- |
| `GET` | `/stampline/mine` | 誰でも | **410** `{"error":"closed"}` |
| `POST` | `/stampline/mine` | 誰でも | **410** `{"error":"closed"}`。**1バイトも書かない** |

- **誰が送っても同じ返事。** 選ばれた人・外した人・選ばれていない人・
  未ログインのどれでも 410 で、字も同じ。返事が人で変わると、閉じたあとも
  「誰が選ばれたか」が口から割れる（選ばれかたは投げ銭の順位そのもの。
  `docs/island-money.md`）
- **合言葉を見るより前に返す。** だから本番で閉じたことを、
  ログインせず・1バイトも書かずに確かめられる（`POST /me` が言い値を
  400 で断るのと同じ形。開いていた頃の未ログインは 401 だった）:

  ```bash
  curl -s -o /dev/null -w '%{http_code}\n' -X POST \
    "https://live-streaming-d3cac.web.app/island-api/stampline/mine?cb=$(date +%s)"   # 410
  ```

- **404 にしない・409 にしない。** 道ごと消すと、配り替えの途中で道が無いのと
  見分けがつかない。409 は付箋の締め切り（宛先の状態しだい）に使っていて、
  こちらは開け直す予定が無い
- 掛け値は **`no-store`** のまま
- **入れ物（`islandStampLine`）の書類は消さない。** 本人が書いた字は戻らない
  （`docs/island-db.md` 3.1）。口からは読みも書きもしない。触るのは
  管理の道具（`python/admin/stamp_line_*.py`）だけ

確かめかたは `node functions/selftest/stampline_mine_selftest.mjs`
（**本番にも資格情報にも触らない**）。見るのは「5通りの人が `GET` / `POST` して
全部 410・返事が1通り」「偽の Firestore に1バイトも書かず、開きもしない」
「`no-store`」「ほかのパス・動詞は扱わない」の4つ。**先に、偽の Firestore に
わざと1件書いて数に出ることを見てから**本体を叩く（書いたことを数える仕掛けが
壊れていても「0件」になるので）。開いていた頃の本体に当てると、
11件落ちることを確かめてある（2026-10-14）。

## 12. ブラウザから来た値を、どこまで信じているか（2026-10-14）

`POST /me` が**言い値の `channelId`** を書いていた穴（7章）を塞いだあと、
**同じ形が他に無いか**を口ぜんぶで洗った。見たのは4つ。

| | 何を | 見つかったもの |
| --- | --- | --- |
| 1 | 本人のものかを確かめずに、送られた id で書く／読む | **0件**（下の「誰のぶんかの決め方」） |
| 2 | 長さ・型・値域を確かめていない | **2件**（リンクの切り落とし・台帳の額） |
| 3 | 数の上限に当たったことが分からない | **12か所**（窓が黙って切れる。残り2か所は下の断り） |
| 4 | 人の素性が、返ってはいけないところから出る | **2件**（どちらも**ログ**。応答は0件） |

### 口の一覧は、照合式そのものから起こす

```bash
node functions/selftest/api_trust_selftest.mjs --routes
```

`functions/src/*.ts` の `if (method === …)` を全部数えて並べる。
**この一覧が見張りの中にも持たせてあって、1本でも増減すると赤くなる**
（`docs/island-standards.md` §8。手で並べた表は、口が増えた日に黙って
見張りの外に落ちる）。増やしたら、見張りの `KNOWN_ROUTES` と
`OWNER_ONLY` と、下の表を同じ回に直す。

照合式を持たない枝が4本ある（`POST /characters`・`POST /characters/{id}`
は `||` でまとめてあり、`POST /public-purge`・`POST /donors/{どねID}` は
上の `GET` を抜けた先の落ち口）。
**数には入らないが、関所は枝の入口で通っている。**

**`/stampline/mine` は 2026-10-14 に畳んだ**（#860。11章）ので、
いまは照合式を1本も持たず、GET でも POST でも 410 を返す。
見張りは**閉じたままであること**を見る——開いているつもりの行を残すと、
開き直した日に誰も気づかない。

### 誰のぶんかの決め方（1の答え）

**「送られてきた id で持ち主を決める」口は、いま1本も無い。**
人に結びつく読み書きは、ぜんぶ下のどれか。

| 口 | 誰のぶんかを、何で決めているか |
| --- | --- |
| `GET /cards/mine` | `islandUsers/{uid}.channelId`。**送られてきた値は見ない** |
| `POST /cards/{カードID}` | 同じ。カードの `channelId` と突き合わせて、違えば 403 |
| `GET/POST /stampline/mine` | — **畳んだ**（#860。誰が叩いても 410） |
| `GET /stickies?mine=1` | `where("uid","==",合言葉の uid)` |
| `POST /me` | 合言葉で `youtube/v3/channels?mine=true` を**こちらが引く**（7章） |
| `POST /remote` | 席の `owner` と `uid` を取引の中で突き合わせ |
| `POST /roulette/{席}/…` | 同じ（5本とも `owner !== uid` なら 404） |
| `POST /fund/replay` | **送られてきた字は1文字も通らない。** 受け取るのは「どの1件か」だけ |
| `GET /tip/status` | 記録の `uid`、無ければ Stripe の Session の `metadata.uid`（この口が入れた印）を、合言葉の uid と突き合わせ。**違えば、無いときと同じ 404**（13章） |
| `POST /tip/checkout` | 合言葉の uid と `islandUsers/{uid}.channelId`。**送られてきた `channelId`・名前・uid は見ない**（13章） |

### 塞いだもの（2と4の答え）

| | いままで | いま |
| --- | --- | --- |
| **付箋のリンクが 2,048字を超えたとき** | `clean` が先に切っていたので、`safeLink` の長さの門に**届いていなかった**。2,049字の URL が、2,048字の**別の URL** として貼られる（貼った人にも読む人にも分からない） | `safeLink(body.link)` に生の値を渡す。超えていたら落として `400 bad link` |
| **`POST /alertbox/{合言葉}/superchat` の額** | 上限が無かった。同じ台帳（`islandFundSuperChats`）に書く机の口（`POST /fund/chats`）は 1,000万円超を断っているのに、**口を1つ替えるだけで素通り**できた | `fundDesk.ts` の `YEN_MAX` を借りて 400。**2か所に別の数を置かない**（`MAX_FUND_TEXT` と同じ） |
| **ハンドルを引き損ねたときのログ** | `logger.warn("handle lookup failed", channelId, …)`。落ちた回だけ、その人のチャンネルIDが1件ずつログに並ぶ | チャンネルIDを出さない |
| **500 になった回のログ** | `logger.error("islandApi failed", {path})`。`POST /cards/{画像ID}__{チャンネルID}` の道がそのまま出る | 道の `UC…22字` を潰してから出す |

**応答のほうは0件だった。** 誰でも読める10本を端まで歩いて、uid・
チャンネルID・端末ID・それらを名乗る欄名を数えて0
（見張りの5章。同じことを本番に対して `python python/public_ids_selftest.py`）。

### 窓が埋まったら鳴る（3の答え）

`.limit(N)` は、N 件を超えた日に**黙って N 件で返す。** 返した側は
「これで全部」の顔をする。鳴らす口を1本（`functions/src/capWatch.ts`）に
まとめて、**12か所**に付けた。

| 窓 | 大きさ | 埋まると |
| --- | --- | --- |
| `waitingStickies`（机の札の数） | 3,000 | 札が本当より小さい数を言う（前からここだけ鳴っていた） |
| `seenStickies`（既読の一覧） | 3,000 | **兄弟なのに鳴っていなかった** |
| `GET /stickies?theme=` | 300 | `more: false` のまま古いぶんが消える |
| `GET /stickies?mine=1` | 300 | 同じ |
| `listResidents`（島に立てる人） | 500 | 島の名札とカードの名前が黙って減る |
| `eventsOnDay`（その日の出来事） | 30 | その日の出来事が落ちる |
| `GET /streamevents/{id}/images` | 600 | 写真が落ちる |
| `GET /nordic/photos`（写真の一覧） | 10,000 | 古い写真が一覧から落ちる。**2026-12-25 まで600で切っていて、鳴ってもいなかった**（974枚のうち374枚が落ち、投げ銭の無かった日の写真が画面から消えていた） |
| `GET /characters` | 500 | 図鑑が減り、`total` まで嘘になる |
| `GET /alertbox/{合言葉}/characters` | 500 | OBS の当てが外れて、絵の出ないアラートになる |
| `charactersByChannel`（カードの絵） | 500 | カードの絵が既定に落ちる |
| `GET /donors` | 300 | 結べていない行が表から消える |

**`streamEvents.ts` の2か所（`resyncCardsOfImage` / `dropCardsOfImage`、
どちらも 1,000）だけ付けていない。** あのファイルは島の見張り
（`site/selftest/cardplace_selftest.mjs`）が**単独で `tsc --noResolve` に通して**
偽の `require` で読み込む作りなので、`import` を1本足すと**あちらが
読み込めずに落ちる**（当ててみて落ちた）。鳴らすなら、あちらの偽の
`require` に `./capWatch` を足すのが先——`site/` を触る回に合わせる。

**鳴ったら窓を広げるのではなく、送り（ページング）を入れる**
（`/cards` の `CARDS_HARD_CAP` と同じ決め）。`>=` で見るのは、`.limit(N)` に
対して「ちょうど N 件」と「N 件より多い」が区別できないから——
**鳴らしすぎて困るのは人の手間だけで、鳴らさずに切れるのは数が狂う。**

### 塞いでいないもの（分かったうえで残した1件）

**`GET /characters/lookup` は、ログインも上限も無い。** 名乗りを1つ打つと
「その名前の人の絵はこれ」が返る——図鑑（`GET /characters`）は101人の絵を
**名前なしで**出しているので、この口は**名前と絵を結ぶ**ことになる。
（実測 2026-10-14: 丸腰で10回続けて 200。上限に当たらない）

**残したのは、塞ぐと配信が止まるから。** 絵を引いているのはスパチャと
ドネルの名乗りで（`python/admin/characters_add.py` ほか3本が合言葉なしで
叩いている）、ここを閉じると図鑑に人を足す手順がその日から通らない。

直すなら**口の側ではなく、呼ぶ側に合言葉を持たせてから**閉じる。
`python/admin/*` を触る回に合わせる。

### 見張り

```bash
node functions/selftest/api_trust_selftest.mjs
```

**本物のルータを動かす。** `onRequest` を差し替えて `islandApi.ts` が
登録しようとした関数を掴み、Firestore と YouTube を手元の偽物に差し替えて
叩く（**本番にも資格情報にも1バイトも触らない**）。字を読む確かめ
（`me_channel_selftest.mjs`）は「無いこと」しか言えず、欄の名前を変えられたら
黙って通るので、こちらは**叩いて断られることを見る。**

- **どの断りも「4xx」と「書き込み0」の2つで見る。** 400 を返しながら
  先に1件書いていたら、塞がっていない
- **先に「通る」ことを6本見てから**、断るほうを数える。偽の Firestore が
  壊れていると**どの口も 500 で落ちて「全部拒まれた」に見える**
  （`docs/island-standards.md` §15）。通る本数が4本未満なら、
  数字を1つも出さずに 2 で落ちる
- あやとだけの口は**49本 × 2（丸腰・よその人）= 98回**を一度に当てる
- **畳んだ口（#1281）が 404・書き込み0であること**も、あやとの合言葉で叩いて見る
- 対照は10本。`POST /me` の断り・カードの持ち主・ことばの名簿・台帳の額・
  畳んだ口の 404・本文の切り落とし・窓の鳴り・道のログ・ハンドルのログ・
  リンクの長さを1つずつ外した写しで回して、**狙った行が赤くなるか**を見る


## 13. 島で受ける投げ銭（`/tip/*`。決定の記録 0017・#1405）

**名前**（決定の記録 0024）: 面（`/tip`）は「あやと配信の応援所」、投げ銭の呼び名は「ちゅ～る」（**1円＝1ちゅ～る**）、掛け声は「ないちゅ～る👏👏👏」。
視聴者さんに見える字は、サイトと配信のアラート（`app/alertbox`。書き出しが同じファイルを読み込む。決定の記録 0033）は `site/content/tip.ts`、
Functions は `functions/src/tip.ts` の `TIP_NAME`・`TIP_PLACE`・`TIP_CHEER` から引く
（2か所が同じ字かは `functions/selftest/tip_selftest.mjs` の 3b）。道・口・表・コードの名前は「tip」のまま。

**公開のしかた**（決定の記録 0035）: **つないだ（2026-12-24）。** Google の審査（#147）が通ったので、島の中から `/tip` へ入口を置き、
検索にも出す（sitemap・`/all`・`llms.txt`）。入口は、表紙の「見にいく」（Doneru の行のすぐ下）・全部の面の足もと・
「Doneru で応援する」と並ぶ所（`/friends` と北欧の旅の「応援する」）。カードの「もらいかた」（`/cards`）は、投げ銭のしかたの1つとして名前を言う。
**Doneru の入口は消さず、並べて置く。** 入口が外れたら `site/selftest/tipdoor_selftest.mjs` が落ちる。
PayPay は使わない（決定の記録 0077）。

**配信エフェクト**（決定の記録 0036・0038）: エフェクトは**島の応援（通知の `id` の頭が `island-`）にだけ**出し、スパチャと Doneru には出さない。
**どの演出を出すかは、応援する人が応援所で選ぶ。選べる演出は額で変わる**（試作の10個は全部残す）。
選んだ演出は支払いと一緒に運び、`islandSiteTips` の `effect` に残す（机の「もう一度出す」も同じ演出）。
**選べるのは、その額までの段の演出すべて**（決定の記録 0039）。選ばなかったときは、下の表の太字の演出を出す。
**「なし」（`effect: "none"`）はどの額でも選べる**（決定の記録 0050）。選んだ1件は演出を重ねず、名前・額・メッセージのアラートだけが出る
（`app/alertbox/tipfx/pick.ts`）。「なし」は演出の表（`TIP_EFFECTS`）に入れない印で、サイトと Functions に1つずつ（`TIP_FX_NONE`。3c が突き合わせる）。

| 段 | この段で増える演出 | 選べる数 |
| --- | --- | --- |
| 100〜 | なし（演出は出さない。アラートは出る） | 0 |
| 200〜 | **ふわふわハート** | 1 |
| 500〜 | **ふちのきらめき** | 2 |
| 1,000〜 | 星のシャワー・流れ星・**粉雪** | 5 |
| 2,000〜 | **雪のうず** | 6 |
| 5,000〜 | 虹と紙吹雪・**大輪の花火** | 8 |
| 10,000〜 | **オーロラと光の精**・後光と金の花びら | 10 |

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `POST` | `/tip/checkout` | ログイン済みで、**YouTube のチャンネルを結んだ人だけ** | Stripe の支払い画面（Checkout Session）を作り、その URL を返す |
| `POST` | `/stripe/webhook` | **Stripe だけ**（`Stripe-Signature` の署名で見分ける） | 払い終わった知らせを受け、`islandSiteTips` と `islandAlertFeed` に書く。本番の支払いで、そのとき配信していれば、配信のチャットに案内鳥として1行書く（下） |
| `GET` | `/tip/status?session={Session の ID}` | ログイン済みで、**その支払いを払った本人だけ** | 届いたかを答える。Stripe で払い済みなのに記録が無ければ、知らせと同じ1本で書いてから `recorded` を返す（下「届いたかを確かめる」） |
| — | 定期実行 `tipReconcile`（毎時17分） | Functions だけ（口ではない） | Stripe と `islandSiteTips` を突き合わせ、知らせが届かなかった1件を書く（下「Stripe と照合する」） |

**払われた1件を書くのは `tip.ts` の `recordPaid` 1本**（決定の記録 0023）。知らせ・確かめの口・照合の3つが同じ取引に入るので、
どの順に何回来ても1件・豚は1回。どの道で書いたかは `islandSiteTips.via` に残る。

### `/tip/checkout` が受け取るもの・受け取らないもの

- `body` から読むのは **`yen` と `message` と `effect` と `wish` と `attempt` の5つだけ**
- `effect` は、その額で選べる演出の id か `none`（上の表）。それ以外は払う前に 400 `{"error":"bad effect"}`。無ければ今までどおり（額の段の演出）
- `wish` は**キャラクターの希望**（決定の記録 0050）。無くてよい。**100字まで**（`TIP_WISH_MAX`。数え方は `message` と同じ）。
  字でなければ 400 `{"error":"bad wish"}`、長すぎれば切らずに 400 `{"error":"wish too long"}`。
  **そのチャンネルのキャラクターがもう島に居れば、黙って捨てる**（`islandCharacter` を `channelId` で引く。読めなければ残す）。
  残したものは Stripe の `metadata.wish` と `islandSiteTips.wish` にだけ入る。**配信のアラート・チャット・アラートの1枚・ログには出さない。**
  読むのはキャラクターを作る運営とあやと（机の履歴 `GET /fund/feed` の島の1件に `wish` が付く）
- `attempt` は**1回ぶんの合言葉**（16〜64字の英数字と `-` `_`。画面が「送る」を1回押すごとに作り、連打・送り直しでは同じ字を送る）。
  Stripe の idempotency key（`tip-checkout-{uid}-{attempt}`）にするので、**同じ合言葉なら支払い画面は1枚。**
  同じ合言葉で額やメッセージが違えば 409 `{"error":"attempt reused"}`（画面は合言葉を作り直す）。形が違えば 400 `{"error":"bad attempt"}`。
  無ければ鍵なしで作る（古い画面）
- 払い終わったあとの戻り先は `/tip?session={CHECKOUT_SESSION_ID}`（Stripe が Session の ID に置き換える）。
  画面は `session` で `GET /tip/status` に聞いてから「届いた」を出す（下「画面が戻ってきたときに出すもの」）。
  前に付けていた `done=1` は外した（画面はもう読まない。#1476・#1477）
- **支払い方法はコードで絞らない**（決定の記録 0025）。出すものは Stripe のダッシュボードの支払い方法の設定が決める
  （カード・Apple Pay・Google Pay。**Link は出さない**（決定の記録 0050。ダッシュボードで切る）。コンビニ払いは出さない。**PayPay は使わない**（決定の記録 0077））。設定の ID（`pmc_…`）は環境変数
  `STRIPE_TIP_PMC`（テストの鍵の行は `STRIPE_TIP_PMC_TEST`。下「Stripe の鍵」）で受け、支払い画面を作る鍵と同じ行のものを
  `payment_method_configuration` に渡す。**無い・形が違うときは渡さない**（アカウントの既定の設定が出る）。
  後から確定する支払いが設定に入っても、書くのは払い終わった知らせだけ（下「`/stripe/webhook` が守ること」）
- 支払いの画面の品名は `500ちゅ～る（あやと配信の応援所）`（数は `yen`）、その下の1行は「メッセージを、あやとの配信のアラートに出します」。
  額は Stripe が円で出す。**「寄付」「ドネーション」と書かない**（決定の記録 0017）
- **名前は送らせない。** アラートに出す名前は、口が `islandUsers/{uid}.channelId` のチャンネル名を引く（スパチャと同じ）。
  `channelId` を送ってきても見ない（7章「チャンネルを名乗らせない」と同じ）
- `yen` は整数で ¥100 以上。**1回の上限は置かない**（Doneru も上限なし。あやと 2026-11-23「上限はなくていいですよ」）。守りとして Stripe の1回の上限（¥99,999,999）だけを持つ。外れたら 400
- `message` は **70字まで**（Doneru であやとが設定している字数）。外れたら 400
- `message` に禁止ワード（`islandFundConfig/tip.ngWords`。Doneru の禁止ワードを写したもの）が入っていれば 400 `{"error":"ng word"}`。払う前に直せるように、ここで断る。知らせを受けたときにも当て、当たればアラートにはメッセージを出さない（名前と額だけ）
- チャンネルを結んでいない人は 403（`{"error":"channel required"}`）。画面は「チャンネルを結ぶ」へ案内する
- 1人1日に作れる支払い画面は100枚まで（`takeQuota`。投げ銭の額の上限ではなく、口を叩きすぎないための栓）
- 最小額・上限・字数は `GET /state` の `limits`（`tipYenMin`・`tipYenMax`・`tipMessageMax`・`tipWishMax`）で画面に配る。画面は数字を持たない（1章 `limits`）
- **支払い画面をどちらの鍵で作るかは、下「Stripe の鍵」の表だけで決める。** 鍵が1本も無いあいだは、3本とも
  503 `{"error":"tip not configured"}`（未ログインでも）。試しの人なのにテストの鍵が無いときも 503（本番の画面にしない）

### Stripe の鍵（本番とテスト。決定の記録 0029）

鍵は本番とテストの**2本まで**。GitHub Secrets から Functions を配るときに `functions/.env` へ書く（`.github/workflows/firebase-functions-deploy.yml`。
**空なら書かない・落ちない**）。署名の秘密と支払い方法の設定は、鍵と**同じ行の対**として読む。

| 行 | 鍵 | 署名の秘密（その鍵の Webhook の宛先の `whsec_…`） | 支払い方法の設定（`pmc_…`） |
| --- | --- | --- | --- |
| 上 | `STRIPE_SECRET_KEY` | `STRIPE_WEBHOOK_SECRET` | `STRIPE_TIP_PMC` |
| 下 | `STRIPE_SECRET_KEY_TEST` | `STRIPE_WEBHOOK_SECRET_TEST` | `STRIPE_TIP_PMC_TEST` |

- **本番かテストかは、変数の名前ではなく鍵の字の頭で決める**（`sk_live_`・`rk_live_` は本番、`sk_test_`・`rk_test_` はテスト）。
  **頭の分からない鍵は使わない。** 同じ種類の鍵が2行にあれば、名前どおりの行（本番は上、テストは下）を使う。
  いまの「上の行にテストの鍵」は、何もしなくても今までどおり動く
- **テストの支払いになるのは、試しの人だけ。** 試しの人は、ID トークンの custom claim `tipTest` が真そのもの（`true`）の人
  （付けられるのは Admin SDK だけ。いまは `tools/tip/tip_e2e.mjs` が作った人だけ）。**体・ヘッダ・クエリは見ない**

  | 鍵 | ふつうの人の支払い画面 | 試しの人の支払い画面 |
  | --- | --- | --- |
  | 本番とテストの両方 | 本番 | テスト |
  | 本番だけ | 本番 | 503（本番の支払い画面を作らない） |
  | テストだけ（いまの形） | テスト | テスト |
  | どちらも無い | 503 | 503 |

- **知らせは両方の秘密で照らす**（下「`/stripe/webhook` が守ること」）。対の鍵の頭が分からない秘密では照らさない
- **Stripe に聞くときは、相手の種類の鍵で聞く**: 確かめの口は Session の ID の頭（`cs_live_`・`cs_test_`）の鍵、手数料は書く1件の `livemode` の鍵。
  照合は両方の鍵を回す
- テストの支払いは、どの鍵の形でも**どの合計にも入らない**（豚・`GET /fund`・台帳・机・本番のアラート・配信のチャット。`docs/island-money.md` 1章）
- 確かめは `functions/selftest/tip_selftest.mjs` の12章（守りを1つずつ外す対照10本つき）

### 本番の鍵に切り替える（決定の記録 0029）

**鍵の値はここにも、issue にも、ログにも書かない。** Secrets の画面に直に入れる。

| 段 | どこで | すること | 確かめ |
| --- | --- | --- | --- |
| 1 | GitHub Secrets | いま上の行に入っているテストの3つ（`STRIPE_SECRET_KEY`・`STRIPE_WEBHOOK_SECRET`・あれば `STRIPE_TIP_PMC`）と同じ値を、下の行（`STRIPE_SECRET_KEY_TEST`・`STRIPE_WEBHOOK_SECRET_TEST`・`STRIPE_TIP_PMC_TEST`）に入れる | ここで配り直しても動きは同じ（同じテストの鍵が2行にあるだけ） |
| 2 | Stripe の本番のダッシュボード | 本番の Webhook の宛先（`https://ayato-arigato.com/island-api/stripe/webhook`）に、知らせの種類5つ（下の表）を入れて作り、その秘密を控える。本番の支払い方法の設定を作る（決定の記録 0025） | テストの宛先は消さない（試しの人の知らせが来る） |
| 3 | GitHub Secrets | 上の行を本番に入れ替える: `STRIPE_SECRET_KEY` に本番の鍵（`sk_live_…` か `rk_live_…`）、`STRIPE_WEBHOOK_SECRET` に段2の本番の宛先の秘密、`STRIPE_TIP_PMC` に本番の設定の ID（無ければ空） | — |
| 4 | GitHub Actions | `Deploy Firebase Functions` を回す（`.env` は配るときにだけ書かれる） | ログの `::notice::` に、6つのうち空のものだけが出る |
| 5 | GitHub Actions | `島の投げ銭を通しで確かめる`（`tip_e2e.yml`）を、入力 `live_smoke` を入れて回す | 支払い画面が `cs_test_`・3回払えてテストのアラートに出る・本番の豚・`/fund`・台帳・本番のアラートが動かない・**印の無い人の支払い画面が `cs_live_`**（下「本番で通して確かめる」） |
| 6 | 本番 | 次の毎時17分のあと、照合の札（`islandFundHealth/tipReconcile`）を読む（「管理スクリプトを実行」で `tip_reconcile_read`。種類と数だけを注記に1行出す） | `modes` が `["live","test"]`・`ok` が真 |

戻すとき: 上の行にテストの3つを入れ直して（か、上の行を空にして）、段4から回す。

### `/stripe/webhook` が守ること

- **署名が合わなければ 400 で断り、1バイトも書かない。** 本文は署名を確かめる前に JSON にしない（生の本文で確かめる）
- **本番とテストの秘密を順に当てる**（決定の記録 0029）。**照らせた秘密の対の鍵の種類と、知らせの `livemode` が違えば 400 `{"error":"mode mismatch"}`**
  （何も書かない。秘密の入れ違いのまま受けると、テストの支払いが豚に入る・本番の支払いが抜ける）。どちらでも照らせなければ 400 `{"error":"bad signature"}`。
  照らせる秘密が1つも無ければ 503（Stripe が3日送り直してくるので、入れたあとに受け取れる）
- **額は Stripe が知らせてきた額だけを使う。** 支払い画面を作るときに画面から来た額は使わない
- **同じ知らせが何度来ても1件**（書類IDが Checkout Session の ID）
- **書けなかったら 503 `{"error":"try again"}` を返す。200 で飲まない。** Stripe は 2xx を受け取るまで3日送り直してくる。
  取引の途中で落ちたなら何も入っていないし、書いた直後に落ちたなら送り直しは `already`（二重にならない）。
  返金・払い戻し請求を書くのが落ちたときも同じ
- 受ける知らせの種類は5つ:

  | 種類 | 扱い（ログの札） |
  | --- | --- |
  | `checkout.session.completed` | `payment_status` が `paid` なら書く（`written` / `already`）。`unpaid`（後から確定する支払いのまだ）は書かない（`processing`） |
  | `checkout.session.async_payment_succeeded` | 後から確定する支払いが払い終わった。**completed の払い済みと同じ道で書く** |
  | `checkout.session.async_payment_failed` | 後から確定する支払いが落ちた。**書かない**（「失敗」の行も作らない。`failed`） |
  | `charge.refunded`（全額だけ） | `status` を `refunded` に |
  | `charge.dispute.created` | `status` を `disputed` に |
- **`livemode` が偽（テスト環境）なら、テスト用の合言葉の `islandAlertFeed` にだけ書く。** 台帳・貯金箱・本番のアラートに入れない
- 返金（`charge.refunded`）と払い戻し請求（`charge.dispute.created`）は、`islandSiteTips.status` を直す。アラートには出さない

### 届いたかを確かめる（`GET /tip/status`。決定の記録 0023）

払ったあとに戻ってきた画面が、**記録に入ったことを確かめてから**「届いた」を出すための口。

- ログイン必須（無ければ 401）。**答えるのは払った本人だけ**: 記録があれば `islandSiteTips.uid`、無ければ Stripe の Session の
  `metadata.uid`（この口が支払い画面に入れた印。鍵で引くので言い値ではない）が、呼んだ人の uid と同じとき
- **よその人の支払い・でたらめの ID・形の違う ID・`session` なしは、どれも同じ 404 `{"error":"not found"}`。** 記録が在るかどうかを渡さない。書かない
- 返すのは `{"state": …, "yen": …}` の2つだけ。額は Stripe の額（記録の `amount` か Session の `amount_total`）。聞く側が額を付けても見ない

| Stripe の Session | 支払い（PaymentIntent） | `state` | 書くか |
| --- | --- | --- | --- |
| 記録が在る | — | `recorded` | 書かない（Stripe も引かない） |
| `complete` かつ `paid` | — | `recorded` | **記録が無ければ `recordPaid` で書く。アラートとチャットも鳴らす**（払った直後の画面なので。あとの知らせは `already`） |
| `complete` かつ `unpaid` | `processing`・`requires_action` | `processing` | 書かない |
| `complete` かつ `unpaid` | `requires_payment_method`・`canceled` | `failed` | 書かない |
| `expired` | — | `expired` | 書かない |
| `open` | — | `unpaid` | 書かない |

- Stripe を引くのは、記録が無いときだけ。1人1日300回まで（`takeQuota` の `tipstatus`。超えたら 429）
- **引く鍵は Session の ID の頭**（`cs_live_` は本番の鍵、`cs_test_` はテストの鍵。決定の記録 0029）。頭の分からない ID は 404、
  その種類の鍵が無ければ 503（Stripe を引かない・書かない）
- Stripe に届かない・書くのが落ちた → 503（画面は聞き直せばよい）
- 確かめは `functions/selftest/tip_selftest.mjs` の9章

#### 画面が戻ってきたときに出すもの（`site/components/tip/TipBack.tsx`・`back.ts`。#1469）

**「届きました」を出してよいのは、この口が `recorded` と答えたときだけ。** 戻り先の `done=1`・支払いの画面の終わり・
演出の終わりでは出さない（あやと「単なるアニメーションの終了をもって、決済完了やお届け完了と判定しないでください」）。
呼び名（ちゅ～る）は `site/content/tip.ts` の `TIP_NAME` 1か所から引く。

| 口の答え | 紙の字 | 押しどころ |
| --- | --- | --- |
| まだ答えが無い | お支払いを確認しています。 | 無い（押しどころの形の薄い板） |
| `processing` | ちゅ～るをお届けしています！ | 無い（聞き直しを続ける） |
| `recorded` | ちゅ～るが届きました！応援ありがとうございます。 | もう一回届ける・島へもどる |
| `unpaid`・`failed`・`expired` | お支払いは、完了していません。 | 入力にもどる（打ちかけのまま）・島へもどる |
| 404・約1分聞き直しても決まらない（通信の失敗・時間切れ・503・429） | お届け状況を確認できていません。もう一度お支払いせず、確認ボタンを押してください。 | 確認する（押すと1回聞く。答えまで押せない）・島へもどる |

- 聞き直しは、戻ってすぐ1回、決まらなければ 1・2・4・8・15・30秒あけて（足すと約1分）。1回の待ちは8秒まで。404 は聞き直さない
- 入っていなければ、まず入ってもらう（この口はログインが要る）
- **打ちかけ（額とメッセージ）は、打つたびにこの端末のこのタブ（`sessionStorage`）に控え、`recorded` のときだけ捨てる。**
  読み直し・ログインの行き来・支払いの画面から戻る（`cancel_url`・ブラウザの戻る）で打ち直させない。メッセージは端末の外に出さない
- **「払う」は1本**: 最終確認の紙を開くたびに `attempt` を1つ作り、その紙で何回押しても同じ字を送る。同じ瞬間の2回目の押下は
  描き直しより先に止める（`api.ts` の `makeGate`）。409 `attempt reused` なら、次は新しい `attempt`
- 確かめは `site/selftest/tipback_selftest.mjs`（字・聞き直し・打ちかけ・連打・動画で見る。対照つき）と `tools/tip/tip_screens.mjs`
  （書き出した面を本物のブラウザで動かして、状態ごとに 390px と PC で撮る。数の欄の打つ・消す・ボタン・全角・カンマも、
  iPhone・Android・PC の真似で始めの数 100・500・1,000 から動かす。#1477）
- **「困ったときはこちら」の「動画で見る」**（#1480）: 応援所を開いてから「届きました」までを、iPhone・Android・LINE・パソコンの
  真似で1本ずつ（テストの支払い。字幕は焼いてあり、音は無い）。開いた人の端末の1本を先に出し、**押すまで読まない**
  （畳んであるあいだは描かない・`preload="none"` とポスター）。置き場は `site/public/tip/howto/`（`device-<端末>.mp4` と
  ポスター `device-<端末>.webp`。1本 2MB まで）。撮るのは `tools/tip/tip_devices.mjs`（`tip_e2e.yml` を `what=devices`。
  枝 `review-media/tip-devices` に出る）。**面の押しどころや字を変えたら撮り直して、8つを置き替える**
- **練習の道を置かない**（決定の記録 0032）: 支払わずに最後まで試す道は作らない。練習の役は、④の最終確認までの本物の面
  （③に「まだお支払いはされません」）と、上の「動画で見る」が持つ。払っていない1件に「届きました」の紙を出さない

### Stripe と照合する（定期実行 `tipReconcile`。決定の記録 0023）

**知らせ（Webhook）だけに頼らない。** 毎時17分に、Stripe の「Session を作ってから7日以内・`complete`・島の印つき・払い済み」を全部引き
（100件ずつ、上限20ページ）、`islandSiteTips` と1件ずつ合わせる。中身は `functions/src/tipReconcile.ts`。

| 見つけたもの | すること |
| --- | --- |
| 記録が無い | **`recordPaid` で書く（`via: reconcile`）。アラートもチャットも鳴らさない。** 豚には1回だけ足す |
| 記録が無いが、払ってから30分より新しい | **触らない**（知らせと確かめの口に任せる） |
| 額・本番かどうか・返金の状態が食い違う | **直さない。** 札に残す |
| 島の印はあるのに欄が欠けている・書くのがしくじった | 札に残す（しくじりは次の回にもう一度） |

- 結果は札 `islandFundHealth/tipReconcile` 1枚（`docs/island-db.md`）。**数と Stripe の ID の頭（16字）だけ。** 名前・メッセージ・uid・額は書かない
- 札は `python/tip_watch.py`（`.github/workflows/tip_watch.yml`）が issue 1本に映す（札 `tip-watch`）。
  書けなかったもの・食い違いがあれば開く（あやとは呼ばない。直すのは運営。決定の記録 0142）。照合が書いたもの（知らせが届いていない）・札が3時間より古い・見られなかったときも開く。
  何も無ければ閉じる（`docs/island-tickets.md`「全部には入れない」）
- **照合は、ある鍵を全部回す**（本番とテスト。決定の記録 0029）。どちらの鍵も、その鍵で見える Session だけを引く。片方の鍵がしくじっても、
  もう片方は見る（札は `ok` にしない・`why` は `stripe`）。テストの Session は `livemode: false` で書き、豚にも台帳にも入れない
- 確かめは `functions/selftest/tip_selftest.mjs` の11章と `python/tip_watch_selftest.py`

### 配信のチャットに書く（決定の記録 0019・0024）

**本番の支払いを `written` で書けたとき、そのとき配信していれば、** 配信のチャットに
チャンネル「あやと島案内鳥」として1行書く（`functions/src/tip.ts` の `tipChatLine`）。

```
〇〇さん、500ちゅ～る、「今日も配信ありがとう！」ないちゅ～る👏👏👏
〇〇さん、500ちゅ～る、ないちゅ～る👏👏👏
```

| ところ | 入れるもの |
| --- | --- |
| 〇〇さん | アラートに出す名前（口が `islandUsers` から引いたもの）に「さん」。無ければ「名無しさん」。**名前がもう「さん」で終わっていれば足さない** |
| 500ちゅ～る | Stripe が知らせてきた額（1円＝1ちゅ～る）。3桁で区切る（`1,000ちゅ～る`）。アラートの `yen` と同じ数 |
| 「メッセージ」 | アラートに出す字。無い・禁止ワードに当たったときは「」ごと出さない（2行目の形） |
| ないちゅ～る👏👏👏 | 掛け声。いつも最後に付ける |

いちばん長くても 166字（UTF-16。名前 64字・99,999,999・メッセージ 70字。絵文字は2つずつ）で、YouTube のチャットの1行の上限（200字）に収まる。切らない。

| こうなら | チャット | ログ（`tip chat: …`） | 知らせへの返事 |
| --- | --- | --- | --- |
| 本番の支払い・`written`・配信中 | 1回書く | `said`（info） | 200 |
| 配信していない | **書かない。あとからまとめもしない** | `not-live`（info） | 200 |
| テストの支払い（`livemode` が偽） | 書かない。配信も探さない | 出さない | 200 |
| Stripe の再送（`already`） | 書かない | 出さない | 200 |
| 確かめの口（`GET /tip/status`）が先に書いた | 確かめの口が1回書く（あとの知らせは `already` で書かない） | `said` など | 確かめの口は 200 |
| 照合（`tipReconcile`）が書いた | **書かない**（知らせない札） | 出さない | — |
| 案内鳥の鍵（`YOUTUBE_GUIDE_REFRESH_TOKEN`）が無い | 書かない。配信も探さない | `no-key`（warn）を1行 | 200 |
| YouTube が断った | 書き直さない | `failed (403 forbidden)` の形。状態番号と理由の札だけ（warn） | 200 |
| YouTube が `TIP_CHAT_WAIT_MS`（4秒）で返ってこない | 待たずに返す | `timeout`（warn） | 200 |

- **配信を探すのはあやとの鍵（`YOUTUBE_REFRESH_TOKEN`）、書くのだけ案内鳥の鍵。** `liveBroadcasts.list` の `broadcastStatus` は鍵の持ち主の配信を返すので、案内鳥の鍵で探すと案内鳥の（無い）配信を探してしまう
- 案内鳥の鍵は、あやとの鍵と同じ OAuth のクライアント（`YOUTUBE_CLIENT_ID`）で出したもの。GitHub Secrets から Functions を配るときに `.env` へ書く（空なら書かない）。口は呼ばれたときに鍵を読む
- **書くのは取引が済んだあと。** 書けなくても知らせには 200 を返す（台帳・豚・アラートはもう入っている）。待つのは `TIP_CHAT_WAIT_MS` まで
- **1回の支払いで書くのは1回だけ。** 書くのは `written` のときだけ。同じ知らせが2通、どちらも取引の手前の「もう在るか」をすり抜けても、取引の中で `written` になるのは1通
- **ログに名前・額・メッセージ・書いた1行を出さない。** 出すのは結果の名前と、断られたときの状態番号・理由の札だけ
- YouTube の1日の割り当て（2026-11-23 に YouTube の表で確かめた）: 配信を探す `liveBroadcasts.list` が1単位、書く `liveChatMessages.insert` が20単位。**配信は投げ銭ごとに探し直す**（使い回すと、配信を始めてから5分のあいだ「配信していない」が残る）。配信中の投げ銭1件で21単位、配信していないときの1件で1単位
- 案内鳥は、あやとのチャンネルでモデレーターにする（書いた1行が確認待ちに回されないように。#1405）
- 確かめは `functions/selftest/tip_selftest.mjs` の5章（字の形・3桁・「さん」・いちばん長い1行）。守りを1本ずつ外す対照は `TIP_BREAK=chat…`

### アラート画面へは、この口を通さない

アラート画面は `islandAlertFeed/{合言葉}` を Firestore のリアルタイム購読で直に読む（約1秒）。
口を何秒かおきに読む形にしないのは、あやとが「12秒では遅い」と退けたから（決定の記録 0017）。

### 配信のアラートの字（決定の記録 0033）

**島の投げ銭だけ、額の後ろを呼び名にする。** スパチャと Doneru は円のまま。

| 出どころ | 名前の札の2行目（¥1,000 のとき） |
| --- | --- |
| 島の投げ銭 | `1,000ちゅ～る ありやとう！！`（数は `islandAlertFeed` の `yen`。1円＝1ちゅ～る） |
| スパチャ | `1,000円 ありやとう！！`（通貨の字。JPY は「円」） |
| Doneru | `1,000円 ありやとう！！` |

- 3桁の区切りは、どの出どころも同じ形（`1,000`・`10,000`）
- 呼び名は `site/content/tip.ts` の `TIP_NAME` を、アラートの書き出しがそのまま読み込む。**アラートの中に字で写さない**
- 島の投げ銭かどうかは、つなぎ口（`app/alertbox/connectors/IslandTipConnector.ts`）が付けた通知の `id` の頭 `island-` だけで見る（`connectors/sources.ts` の `isIslandTip`）。通知に出どころの欄は無い
- 机の「もう一度出す」も同じ字で出る（決定の記録 0034）。口（`GET /alertbox/{合言葉}/replay`）が島の1件を `show.kind: "island"` で返し、
  アラートが `island-replay-<印>` の通知で組む（`app/alertbox/connectors/replay.ts`）。スパチャと Doneru のもう一度出すは `replay-<印>` で、円
- 確かめは `app/alertbox/__tests__/islandUnit.test.ts`（3つの出どころ・分けを外した写しの対照・字を写していないこと・もう一度出すの3つと対照）と、
  投げ銭アラートの確かめ（`.github/workflows/alert_check.yml`）の字の切れの行（長い組を島の投げ銭で撮る）・島とスパチャの見比べ（`from-<テーマ>.png`）

### 本番で通して確かめる

テストの Stripe で払ってから、テスト用の合言葉のアラートに出るまでを、本番の面と口で通すのは
`.github/workflows/tip_e2e.yml`（手で押す。中身と、本番に何を書いて何を消すかは `tools/tip/tip_e2e.mjs` の頭）。
試しの人には custom claim `tipTest: true` を付けるので、**本番の鍵に替えたあとも、この回はテストの支払いで回る**（上「Stripe の鍵」）。
ID トークンに印が載らなかったとき・支払い画面が `cs_live_` だったときは、払わずに止まる。
異常系（払った直後にタブを閉じる・支払いの画面で戻る・「払う」の連打・でたらめの `session`・よその人の `session`）も同じ回で数える。
表は job summary、録画は枝 `review-media/tip-e2e`。

**本番の口**（入力 `live_smoke`。**既定は切ってある**。本番の鍵に切り替えた日に入れる）: 印の**無い**試しの人をもう1人作り、
`POST /tip/checkout` で支払い画面を1枚だけ作って、**Session の ID の頭が `cs_live_` か**を見る。画面は開かない・払わない
（本番の Session は払わずに置けば24時間で切れる。払われないので `islandSiteTips` にも照合にも入らない）。ID と URL は印字せず、頭の字だけを表に出す。
試しの人は終わりに消す。上の行がまだテストの鍵なら `cs_test_` になり、この行は落ちる。

**合格の線（5秒）は、払ってからアラートが出始めるまで**（面のログ `notificationDisplayed`。#1477）。高い段は名前の札が
演出のあとに出る作り（札は4秒遅れて出る）なので、札が見えるまでは線にせず、表に控える。

---

## 14. 応援所の道のり（`/steps`。2026-11-29・#1480・決定の記録 0028）

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `POST` | `/steps` | 誰でも | 段を1つ数える。受け取るのは `step`（`functions/src/steps.ts` の `STEPS` のどれか）と `cid` だけ。**同じ端末・同じ段・同じ日（日本時間）は1回だけ**（2回目は `{counted: false}`）。表に無い段は `400 bad step`、端末IDの形が違えば `400 bad cid` |

- **ほかの欄は読まない。** 本文・名前・メール・カード・トークン・uid を載せて送っても、どこにも入らない
  （`sticky_ask_selftest.mjs` が仕込んで、置き場ぜんぶを探して0を見る）
- 書くのは `islandSteps/{日}` の段の人数と、`islandRate/step-<段>_<日>_<端末ID>` の印だけ（`docs/island-db.md`）
- **読む口は無い。** 数は毎晩の島の集計（`python/island_daily_stats.py`）が、きのうの1行をログと `::notice::` に出す
- 画面は `site/lib/steps.ts` の `step("open")` の1行で呼ぶ（返事を待たない・`keepalive`）

### 試しの回は数えない（2026-11-30・決定の記録 0037）

- **端末IDの頭が `tiptest-`（`functions/src/steps.ts` の `TEST_DEVICE.prefix`）の端末の段は、どの段も数えない。** 印も数も書かず、
  返りは `{counted: false}`（2回目と同じ形）。ログインの前の段も同じ。決めるのは `countStep` の1か所。ふつうの端末の ID
  （`crypto.randomUUID()`）はこの頭にならない
- 本番の面を開く道具（`tools/tip/`）は、ブラウザの箱を `tools/tip/test_device.mjs` の `tipContext` でだけ作り、面より先に端末IDをこの頭に置く。
  回したあと、その回の端末の印が0枚かを表に出す（`tip_e2e.yml` の job summary）
- 見張りは `sticky_ask_selftest.mjs` の 12・13（試しはどの段も数えない／対照のふつうの端末は同じ送りかたでどの段も数える／分けない写しと落としすぎる写しで狙った足だけが赤い）

## 15. 島のくらし（`/game/*`。#1633・`docs/island-game.md`）

ブラウザで遊ぶ「島のくらし」の口。決まりは `docs/island-game.md`（G-20〜G-143。第2版の趣味のレベル・島クエスト・売店・ペットは G-108〜G-143 と決定の記録 0068）、
送る形・返す形（`Act`・`MarketAct`・`ActResult`・`Me`・`IslandState`・`MarketBoard`）と数は
`site/content/game.ts` が正で、口は機械で写した `functions/src/game/rules.gen.ts` を読む。
入れ物は `docs/island-db.md` 4.2 の h。中身は `functions/src/game/`（`islandApi.ts` は振り分けだけ）。

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `GET` | `/game/island` | 誰でも（CDN に60秒） | 島の開き（`IslandState`: 島ぜんぶの数え（受け取った料理の皿数 `cooks`・冒険の長さごとの回数 `errands`・収穫した作物の個数 `harvests`。豊作の分も）・開いた施設と建った名所の時刻 `open`・共同クエストが始まったときの数 `base`（中身の鍵 → 数）と人数 `people`・`first`）。前のまとめから1分たっていれば、数え札をまとめ直してから返す（`stepIsland`）。施設の島クエストは種類ごと（かまど・畑・野鳥）に、次の1つ（`nextFacility`）だけが進む。名所の予定地は一斉に置かない: 島で最初に受け取ったまとめの時刻（`first`）から、見た日の順に1日に1軒、建設中が `QUEST.maxBuilding`（3）軒より少ないときだけ置く（`nextPlot`）。始まった・置かれたまとめで、中身の鍵ごとのそのときの数と、直近 `QUEST.activeDays`（7）日に遊んだ人数（最低1人）を控える（遊んだ人の uid は返さない）。進みは鍵ごとに「いまの数 − `base`」（`questProgress`。冒険は長さごとに数え、長い冒険で短い冒険の数は埋まらない。`*` はその種類の合計）、要る数は基準の数 × 人数の係数（`questGoal`・`questScale`）。**始まった・置かれたまとめでは開かない。開いたものは閉じない。`base`・`people` に一度書いた数は変えない。** 切り替えの目印（`gameConfig/switch`）が `v4` のときだけ `v4: true` を足す（ログインしていない人の画面が、いまの版の島と Ver.4 の島のどちらを描くかに読む。`site/components/game/v4/gate4.ts`・移行の文書 表8-12）。目印が無い・`v3` のときは前と1字も変えない。**`stop`・`check`・形が違う・読めないときは 503 `maintenance`**（下の「切り替えの目印による答え」） |
| `GET` | `/game/market` | 誰でも（CDN に30秒・温かいインスタンスでも30秒） | 売り台（`MarketBoard`）。品と段ごとの残りだけで、**出した人は返さない**。期限の過ぎたものは数えない。目印が `stop`・`check`・形が違う・読めないときは 503 `maintenance`（下の「切り替えの目印による答え」） |
| `GET` | `/game/me` | ログイン済み・関所つき | 自分のくらし（`Me`）。はじめての人には `STARTER`（はじめの作物の種の袋を含む）と最初のレシピと、はじめのジュエル（`SKIP.starterJewels`。台帳の `starter`）で作る。第2版の欄は、趣味ごとの累計の経験値 `xp`（レベルは `hobbyLevel`・`levelOf` で読む）・図鑑 `dex`・種の袋 `seeds`・開いている野鳥ごとの用事 `hens`・ペットの満腹度と病気 `petState`・売店のきょうの残り `stall`（買える数・売れる数・受け取れるコイン）。`errand` は第1版の画面のための写し（出かけている用事のうち、いちばん早く終わるもの。画面の組み直しで消す）。第1版のくらしは読むときに読み替える（冒険の1本は1羽目の野鳥へ。注文の板と棚は読まず、次に書くときに消す）。`character`（描いたキャラクターを持つ人か。近景で描いた姿で歩くか、あやとの決まった姿で歩くかを分ける。着せ替えで持った品をキャラクターへ写すかと同じ引き当て）は、この答えにだけ付ける。持っていれば近景の印の通行証（`gameWalkPass/{uid}`。`docs/island-game.md` G-103）を置き、持っていなければ消す。**山札の種は返さない** |
| `POST` | `/game/act` | ログイン済み・関所つき | 1操作（`Act`）→ `ActResult`。操作の一覧は下の「操作（`POST /game/act`）」。歩いた距離（`pet.walk`）だけは、1日の枠をほかの操作と分ける（`game-walk`） |
| `POST` | `/game/market` | ログイン済み・関所つき | 市場の1操作（`MarketAct`: `list` / `cancel` / `buy` / `claim`）→ `ActResult` |
| `POST` | `/game/jewels` | あやとだけ | テスト・運営のジュエルを付ける（下） |
| `GET` | `/game/v4/me` | ログイン済み。**切り替えまではあやとと `GAME_TESTERS` だけ**（下の「Ver.4 の口」） | Ver.4 のくらし。**名前は仮** |
| `POST` | `/game/v4/act` | 同じ | Ver.4 の1操作。**名前は仮** |

### 操作（`POST /game/act`。第2版。決定の記録 0068）

送る形と断る言葉の正は `site/content/game.ts` の `Act` の注記。口は知っている欄だけを形を確かめて組み直し（`reducer.ts` の `parseAct`）、
読めなければ 400 `bad-request`（枠も使わない）。値段・持ち帰り・経験値・満腹度は口が決める（G-90）。
経験値の入った操作は `got.xp`（趣味 → 数。図鑑に初めて載った分の +`DISCOVERY_XP` を含む）、上がったレベルは `got.up`、図鑑に初めて載ったものは `got.found` に返す（G-108・G-110・G-141）。

| `type` | 送るもの | 何をする | 遊びの決まりで断る（200） |
| --- | --- | --- | --- |
| `errand.start` | `tier`・`hen`（省ける） | 野鳥を出す。開いた野鳥の数だけ同時に出せる（G-120）。時間と持ち帰りの上乗せは出したときの野鳥冒険のレベル（G-111・G-115）。`hen` を省けば、開いていて空いている最初の野鳥 | `locked`（その長さに野鳥冒険のレベルが届かない）・`busy`（空いた野鳥が無い。帰っていても受け取るまでは次を出せない） |
| `errand.collect` | `hen`（省ける） | 帰った野鳥の持ち帰り（素材とコイン）を受け取る。まれにめずらしい品を1つ持ち帰り `got.rare` に返す（G-23a）。島の数え札に1回足す | `not-done` |
| `cook.start` / `cook.collect` | `stove`・`slug` / `stove` | かまどで作る・受け取る。時間は始めたときのクッキングのレベル（G-115）。経験値は基準の調理時間から（時短しても変わらない。G-110）。受け取った1皿を島の数え札に足す | `no-recipe`・`stove-closed`・`busy`・`no-material` / `not-done` |
| `recipe.buy` | `slug` | レシピを買う（`recipePrice`）。並ぶ幅はクッキングのレベル（G-113。星の関所は無い） | `locked`・`coins` |
| `seed.buy` | `crop` | 種の袋を買う（`seedPrice`）。作物ごとに一度だけで、ずっと植えられる（G-112） | `owned`・`locked`・`coins` |
| `farm.plant` | `field`・`crop`・`fert` | 手持ちの作物を1つ畑に植える（`fert` なら肥料も1つ）。時間は園芸のレベル | `field-closed`・`busy`・`no-seed`（種の袋が無い）・`no-material` |
| `farm.harvest` | `field` | 収穫する。豊作のくじつき。収穫した個数を島の数え札に足す（豊作の分も。G-117） | `not-done` |
| `fert.buy` | `n`（1〜`FARM.fertilizer.maxBuy`） | 肥料をコインで買う（コインは島から出る） | `limit`（持てる数を超える）・`coins` |
| `stall.buy` | `key`（素材 `m:` だけ）・`n`（1〜`STALL.perDay`） | 売店で素材を買う（`stallPrice`。コインは島から出る。G-123） | `limit`（きょうの買った数と合わせて `STALL.perDay` を超える）・`coins` |
| `stall.sell` | `key`（素材・作物 `m:` か料理 `d:`）・`n`（1〜`STALL.sellPerDay`） | 売店に売る（`stallSellPrice`。コインは島に入る。G-123・G-124） | `limit`（きょうの売った数と合わせて `STALL.sellPerDay` を超える、または受け取るコインがきょうの分と合わせて `STALL.sellCoins`（200）を超える。超える1個は売れない）・`no-material` |
| `skip` | `job`（野鳥かかまどの id。`errand` は出かけている野鳥のうちいちばん早く終わるもの）・`source`（`jewel` / `ad`）・`ticket` | 時短。ジュエルは、はじめのジュエルから使う | `jewels`・`not-done`（下） |
| `tutorial.end` | なし | 案内の最後の段: はじめのジュエルが残っていれば、`tutorialSkip` が返す用事を1つ終わらせ、なお残る分を0にそろえる（投げ銭のジュエルは減らさない。残りが無ければ何も変えずに通る。運営の決定 6-5） | なし |
| `ad.ticket` | なし | 広告の券を出す | `ad-off`・`ad-limit` |
| `wear` | `wear`（品 `dish` とペット `pet` の2枠と、位置・大きさ） | 着せ替え。品は一度自分で作った料理か持っているめずらしい品、ペットは迎えた子（持っていなければ 400 `bad-request`）。**キャラクターの有無で分けない**（G-28 を改めた。決定の記録 0070）。持った品をキャラクターへ写すのは、キャラクターを持つ人だけ（この操作のときだけキャラクターを引く） | `sick`（病気の子は連れられない。G-127） |
| `pet.buy` | `pet` | ペット屋で迎える（値段は `PETS`。手放す口は無い。G-99）。満腹度 100 で始まる。キャラクターの無い人も迎えられる（G-28 を改めた） | `owned`・`locked`（ペットのレベル。G-114）・`coins` |
| `pet.feed` | `slug` | 連れている子に、自分で作ったことのある料理を1皿あげる（G-126）。経験値は料理の時間から（`DISH_MARKUP.maxMinutes` で切る） | `full`（満腹度が `PET.feedAt` より上）・`no-material`・`sick`。連れている子がいない・作ったことの無い料理は 400 |
| `pet.walk` | `d`（0〜`WALK_SPEED` × `PET.walkMaxGapSec`） | 近景で連れて歩いた距離を送る（画面は30秒ごとと近景を離れるとき）。受けるのは前の報告からの時間（`PET.walkMaxGapSec` で切る）× `WALK_SPEED` まで。満腹度が 0 になったら病気になり、着せ替えから外れて `got.sick`（キャラクターへの写しも直す。G-125・G-127）。**1日の枠は `game-walk`** | なし。連れている子がいない・病気なら 400 |
| `pet.heal` | `pet` | 動物病院で病院代（`healPrice`）を払って治す。満腹度 `PET.healFull` で戻る（G-127） | `coins`。病気でない子は 400 |

**第1版の `deliver`（予定地に料理を届ける）・`order`（住人の注文）は外した**（形の違う要求として 400）。名所と施設は、受け取った数え札だけで進む（G-117）。

### 出す前の関所（`GAME_OPEN`・`GAME_TESTERS`。#1632 Q5）

- Functions の環境の変数 `GAME_OPEN` が `"1"` でないあいだ、**ログインの要る口に入れるのは、あやとと
  `GAME_TESTERS`（uid をカンマで並べる）だけ。** ほかの人は 403 `{ok: false, why: "closed"}`
- 誰でも読む2本（`/game/island`・`/game/market`）は関所の外（読むだけで、名前も持ち物も返さない）。切り替えの目印では止まる（下の「切り替えの目印による答え」）
- 変数は呼ばれたときに読む。本番の値は `functions/.env.live-streaming-d3cac`（秘密でない設定だけを置く。配るときに `.env` と合わせて読まれる）。**2026-12-09 から `GAME_OPEN=1`（全員に開いた。0051 決定7）。** 閉じるときは `0` にして Functions を配り直す。投げ銭のジュエル（`GAME_JEWEL_TIPS=1`。G-55）も同じファイルに置く

### 切り替えの目印による答え（いまの版の口。#1840・決定の記録 0088）

いまの版の口も、切り替えの目印 `gameConfig/switch` を読む（`functions/src/game/store.ts` の `Gate3`。移行の仕様 VM-8）。
ゲームを止めるときは目印を `stop` にし、画面の旗 `GAME_PAUSED` と組で使う（`docs/island-game.md` G-157）。Ver.4 の口の行き先は下の「Ver.4 の口」の表。

| 目印 | いまの版の遊ぶ口（`GET /game/me`・`POST /game/act`・`POST /game/market`・`POST /game/jewels`。運営のジュエルだけは下の注） | 誰でも読む2本（`GET /game/island`・`GET /game/market`） |
| --- | --- | --- |
| 無い・`v3` | 通す（関所は上の `GAME_OPEN`・`GAME_TESTERS` のとおり） | 開いたまま（島の開きは前と1字も変えない） |
| `v4` | 503 `maintenance`（切り替えたあとは Ver.4 の口だけが人ごとの書類を書く）。**`POST /game/jewels` だけは通す** | 開いたまま（島の開きに `v4: true`） |
| `check` | 503 `maintenance` | 503 `maintenance` |
| `stop`・形が違う・読めない | 503 `maintenance` | 503 `maintenance` |

- 遊ぶ口は目印を毎回読み（控えない）、**名乗り（401）と1日の枠より前に断る。** 枠を使わず、何も書かない（はじめての人のくらしも作らない）
- 書く取引（くらしを作る・操作・市場・運営のジュエル）は、取引の最初の読みで目印を読み直し、`v3` でなければ取引ごと捨てて 503（`mustPlay3`・`GamePaused`。運営のジュエルは `v3`・`v4` のどちらでもなければ。`mustOpen`）。入口で通したあとに止めても、その取引は1字も書かない
- 誰でも読む2本は、目印を温かいインスタンスで30秒控える（`GATE_CACHE_MS`。売り台の控えと同じ長さ）。止めてから最大30秒は開いた答えを返しうるが、2本とも遊ぶ人の書類を書かない。保守中の答えは `Cache-Control: no-store`（CDN に置かない）
- `check` のあいだ運営の操作を通すのは Ver.4 の口だけ。いまの版の口は、運営のジュエル（`/game/jewels`）も含めて保守中と答える
- **運営のジュエル（`/game/jewels`）は、`v4` でも通す**（2026-12-22）。ジュエルの台帳（`gamePlayers/{接頭辞}_{uid}/jewels`）は版をまたいで1つで、Ver.4 の口も同じ書類を読む。付けた数は `GET /game/v4/me` の `boost.jewels.n` に見える。叩けるのはあやとだけ（403）・同じ `op` は1回・1日の枠（`game-jewels`）は変わらない
- **目印の書類を消さない。** 書類が無いのは切り替えの前（`v3`）と同じに読むので、止めているあいだに消すと、いまの版の口が開く。止めるのも開けるのも `mode` の書き換えで行う（`run_admin_script.yml` の `firestore_write`。merge で書く）
- 見張りは `node functions/selftest/game_play_selftest.mjs` の 24〜26（下の「見張り」）

### ほかの止め

| 変数 | `"1"` のとき | 既定（`"1"` でない） |
| --- | --- | --- |
| `GAME_ADS_MOCK` | 広告の見本を出せる（`ad.ticket` → `skip` の `source: "ad"`） | `ad-off`。`Me.ads.enabled` は false。**本物の広告は入れない**（G-57） |
| `GAME_JEWEL_TIPS` | 島の投げ銭（Stripe）を書く取引の中で、本番の支払いにジュエルを付ける（`tip.ts` の `recordPaid`）。付けるのはこの取引の中だけなので、島の投げ銭の導線をつないで倒せば、付与は投げ銭と一緒に動く | 付けない（G-55）。返金・払い戻し請求での取り消しは、止めていても見る（付けていなければ何もしない）。**本番は `functions/.env.live-streaming-d3cac` で `1`**（G-55 の条件が 2026-12-30 にそろった。#2045） |

投げ銭のジュエルは**払った人のログイン（`metadata.uid`）と結べた本番の支払いだけ**で、**鳴らす道（`webhook`・`status`）で、いま配信している1件だけ**（`liveChatId(true)` で探す。探せない・`TIP_LIVE_WAIT_MS`（2秒）で答えが無ければ付けず、付け直さない。照合 `reconcile` では付けない。G-52）。数は `jewelsForTip`
（¥100 ごとに1つ・**上限なし**。¥20,000 なら 200。0051 決定4）。番号は Checkout Session の ID で、同じ1件が何度来ても1回。
全額の返金・払い戻し請求の知らせで取り消す。**一部の返金は、その1件を `jewelsForTip(払った額 − 返した額)` まで減らす**
（いま付いている数より増やさない。同じ知らせが何度来ても、2度目は減らすものが無く何もしない。0058 決定3）。
どちらも、使ってしまったぶんは負い目（`Me.jewels.debt`）になる。
負い目のあるあいだはジュエルで進められず、次に付いたジュエルがまず負い目を埋める。

ジュエルを読む窓は**期限の来ていない使い残しだけを、消える日の近い順に `LOTS_MAX`（200）件まで**
（`functions/src/game/ledger.ts` の `lotsQuery`。索引は `firestore.indexes.json` の `jewels`: `usable`・`expiresAt`）。
窓は件数で数える（1回の投げ銭がいくら大きくても1件）。超えて持てるのは、期限の来ていない使い残しを200件より多く持つ人（180日のうちに200回より多く投げ銭をした人など）だけで、そのときも使う順は崩れず、`Me.jewels.n` が少なめに出るだけ。
窓が満ちたら記録に1行（`capHit`）。

### 1つの操作は1つの取引（G-92）

- 画面は操作ごとに番号（`op`。英数字と `-` `_` の6〜64字）を付ける。**同じ番号の2度目は、控えた結果を返して何も書かない**
  （二度押し・送り直し・2つの端末）。控えは1人につき直近32件（`OPS_KEEP`）なので、**同じ番号で2度目にならないと言えるのは、
  そのあとの操作が32件より少ないあいだ。** 画面は、届かなかった操作を数秒のうちに同じ番号で送り直す（あとから古い番号を送らない）
- 取引が「閉じている」と答えられたら（`3 INVALID_ARGUMENT: Transaction is invalid or closed`。SDK はやり直さない）、
  口が同じ中身でもう1回だけ回す。1回目は何も書いていない。2回目も落ちたら 500（0058 決定6）
- 結果（持ち帰り・できた皿・値段・約定）はサーバーが決める。送られてきた結果の欄は読まない（G-90）
- 市場の買いは、候補の出品と買う人の残高を同じ取引で読む。最後の1個を2人が同時に買っても売れるのは1回
  （ぶつかった片方はやり直して `sold-out`）。売れたコインは出品に貯め、出した人が `claim` か `cancel` で受け取る（G-94）
- 買いが読むのは安い順・早い順に `BUY_SCAN`（40）件。**その中の期限切れは、買えなかった回も売り台から下げて書き終える**
  （出した人は `claim` で受け取れる）。下げて何も買えなかったときは、口が同じ番号でもう1回だけ探し直す（G-44。0058 決定1）
- 1人の受け取っていない出品（売り中・売れ残り・売り上げの残っているもの）は `MARKET.maxUnclaimed` まで。上限なら `list` は
  `listing-limit`（先に `claim`）。口が1人の出品を読む幅（`OWN_MAX`）はその3倍で、`Me.listings` から欠けない（G-42）

### 断りかた

本文はいつも `ActResult` の形（`{ok: false, why, me?}`）。画面は `why` で文を選ぶ。

| HTTP | `why` | いつ |
| --- | --- | --- |
| 401 | `signin` | ログインしていない |
| 403 | `closed` | 関所の外の人（`/game/jewels` はあやとでない人） |
| 400 | `bad-request` | 形の違う要求（**1日の枠も使わず、何も書かない**。G-95）。形は合っていても、いまのくらしでは意味の無い要求（無い用事を受け取る・使った広告の券など）も 400（枠は使う。何も書かない） |
| 429 | `limit` | 口の1日の枠（下の表） |
| 503 | `maintenance` | 切り替えの目印が止めている・`v4` に切り替えた（上の「切り替えの目印による答え」）。名乗りより前に断り、1日の枠も使わず、何も書かない。`me` を付けない |
| 200 | `no-recipe` `locked` `no-material` `no-seed` `full` `sick` `busy` `not-done` `stove-closed` `field-closed` `coins` `jewels` `no-character` `owned` `ad-limit` `ad-off` `limit` `listing-limit` `sold-out` `gone` | 遊びの決まりで断った。`me` に、いまのくらしを付けて返す。何も書かない。`limit` は 200 のときは遊びの1日の上限（売店・肥料）で、429 の `limit`（口の1日の枠）とは HTTP の番号で分かれる |

`not-done` は、広告の券を出してから `SKIP.adMinMs` たたないうちの `skip`（`source: "ad"`）にも返す。券は残るので、時間がたてば同じ券で進む（G-56）。

`no-character` は、前の決まりで描いたキャラクターを持たない人の `wear`・`pet.buy` を断っていた答え。**いまの口は返さない**（G-28 を改めた。決定の記録 0070）。画面は古い口の答えを読むために字を残す。キャラクターの引き当て（`wardrobe.ts` の `hasCharacter`: 結んだチャンネルで1人だけ当たる。C-4）は `wear` のときだけ行い、持った品をキャラクターへ写すかだけを決める（持たない人は写さない）。

`skip` の `source` は `jewel` と `ad` だけ。前の「はじめの1回」（`tutorial`）は形の違う要求で 400（枠も使わない）。案内の時短は、はじめのジュエルで行う（0051 決定5）。

### 1日の上限（`islandRate`。日は UTC で切る）

| `kind` | 上限／日 | 数える口 |
| --- | --- | --- |
| `game-me` | 1500 | `GET /game/me` |
| `game-act` | 800 | `POST /game/act`（`pet.walk` を除く） |
| `game-walk` | 3000 | `POST /game/act` の `pet.walk`（歩いているあいだ30秒に1回。16時間歩き続けて1,920回。歩いてほかの操作の枠を使い切らない） |
| `game-market` | 300 | `POST /game/market` |
| `game-jewels` | 100 | `POST /game/jewels`（あやと） |
| `game4-me` | 100000 | `GET /game/v4/me`（Ver.4 の口。いまの口の枠と分ける） |
| `game4-act` | 100000 | `POST /game/v4/act`（同じ。ミニゲームの段の呼び出しを除く） |
| `game4-play` | K-63 × 16（400,000） | `POST /game/v4/act` のうち、ミニゲームの始めた1回の中の段の呼び出し（操作の `inPlay`。クッキングの合図を出した・押した・終える、美食家の答える・終える）。段の呼び出しは始めた1回の中で数える（V-X08-2）ので、始める呼び出しの枠を使わない。1回の数は K-63 で数える |

`game-*` は、15分の冒険と開いたかまどを、起きているあいだ回し続けても届かない数にしてある。
**`game4-*` は遊ぶ量の上限ではない。** 機械の連打の歯止めだけで、24時間休まず1秒に1回押し続けても届かない（`docs/island-game-v4.md` V-X08-7・決定の記録 0106）。達したときは 429 `quota`。
`/game/*` の口は、数える記録そのものが失敗したときは通す（`functions/src/quota.ts` の `onFail`）。ほかの口は断る。
近景の印（`gameWalk/{島}/walkers/{uid}`）はこの口を通らずブラウザが直接書く（`firestore.rules`。1秒に1回まで・位置 x・y は −500〜20,000。島を広げる分まで受ける。決定の記録 0068）。**ルールは `ship.yml` では出ない。手で配る**（`/island-ship` の5章）。
数は `functions/src/game/http.ts` の `GAME_QUOTA`（Ver.4 の口の2つは `functions/src/game/v4/http4.ts` の `V4_QUOTA`）。

### テスト・運営のジュエルを付ける（`POST /game/jewels`。あやとだけ）

試しの人に時短を試してもらう・運営のおわびに付ける、のための口。**投げ銭のジュエルとは出どころが分かれて残る**
（`source: "test"` / `"operator"`。書類IDは `<source>_<op>`）。

```bash
# あやとの ID トークンで叩く。uid は付ける相手（Firebase の uid）。n は 1〜1000（OPERATOR_JEWELS_MAX。打ち間違いの歯止め）
curl -sS -X POST "https://<島のホスト>/island-api/game/jewels" \
  -H "Authorization: Bearer <あやとの ID トークン>" -H "Content-Type: application/json" \
  -d '{"op":"grant-YYYYMMDD-01","uid":"<相手の uid>","n":10,"source":"test"}'
# → {"ok":true,"granted":10,"already":false}。同じ op をもう一度送ると {"ok":true,"granted":0,"already":true}
```

- 期限は投げ銭と同じ（付いた日から `SKIP.jewelDays` 日）。負い目があれば先に埋める
- 切り替えの目印が `v4` でも付けられる。`stop`・`check` のあいだは 503 で、何も書かない
- あやと自身に付けて前後を確かめるのは `python/admin/game_jewels_owner.py`（`run_admin_script.yml`）
- 自動の付与（`GAME_JEWEL_TIPS`）を止めているあいだの島の投げ銭に、オーナーの指示があったときに付けるのは `python/admin/game_jewels_tips.py`。
  `{"days": N}` で見るだけ、`"apply": true` を足すと付ける。同じ投げ銭には1回だけ。出どころは「運営」なので、返金で自動では取り消されない（手で直す）
- まだ遊び始めていない人にも付けられる（はじめて `/game/v4/me` を開いたときに見える）
- 形が違えば 400、あやとでなければ 403。どちらも何も書かない

### Ver.4 の口（`/game/v4/*`。段2 #1763・PR #1785。**名前は仮**）

島のくらし Ver.4（`docs/island-game-v4.md`）の口。いまの口（`game/http.ts`）は、道が `/game/v4/` で始まるときだけ
`functions/src/game/v4/http4.ts` へ渡し、ほかの道の動きは変えない。**道の名前と書類の置き場は仮で、切り替えの決定の記録で決める**
（移行の仕様 `docs/island-game-v4-migration.md` VM-7・`docs/island-game-v4.md` V-X07-6）。運営とテスターの確かめ台は `/me/game-v4`（索引に載せない）。

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `GET` | `/game/v4/me` | ログイン済み。**切り替えまではあやとと `GAME_TESTERS` だけ**（下の表） | くらし（`{ok, me}`）。はじめての人には書類を作り、その日の初回にデイリーを作る（同じ日の2度目は作らず書かない。VM-11）。`me.now` は答えた時刻（ミリ秒。画面は端末の時計とのずれをこれで直す。VU-92）。`?ops=<操作の番号>,…`（8つまで）を付けると、もう済んでいるものの結果 `landed`（番号 → `got`）も返す。何も実行しない（返事が消えた操作の確かめ。V-X08-2） |
| `POST` | `/game/v4/act` | 同じ | 1操作（`{op, type, named: 1, …}`。部品は `functions/src/game/v4/parts.ts`。`named` は、依頼の対象を見せる画面からの印で、無ければデイリーを種類だけで数える。V-F01-6）→ `{ok, got?, me}`。同じ `op` の2度目は前の答えを返し、何も足さない（G-92）。段2 の操作は `choose`（選ぶ段）と、試しの書類だけで受ける `trial.event`・`trial.xp`・`trial.reset` |

どの書類を読み書きするかは、切り替えの目印 `gameConfig/switch` と、叩いた人で決まる（`functions/src/game/v4/serve.ts` の `routeOf`。移行の仕様 VM-8・VM-38）。

| 目印 | あやと | `GAME_TESTERS` | ほかの人 |
| --- | --- | --- | --- |
| 無い・`v3`（**いま**） | 試しの書類 `gameTrial/{接頭辞}_{uid}` | 試しの書類 | 403 `closed`（1日の枠を使わず、何も書かない） |
| `stop`・読めない・形が違う | 503 `maintenance` | 503 `maintenance` | 503 `maintenance` |
| `check` | 本番の書類 `gamePlayers` | 503 `maintenance` | 503 `maintenance` |
| `v4` | 本番の書類 | 本番の書類 | 本番の書類（`GAME_OPEN` のとき。いまの口と同じ関所） |

- **切り替えの目印が立つまで、いまの遊ぶ人の書類（`gamePlayers`）には1つも書かない。** 試しの書類は退避しない（`python/backup/plan.py` の `SKIP`）。ブラウザからは読み書きできない（`firestore.rules` の終わりの全部拒否）
- 断りの番号はいまの口と同じ（401 `signin`・403 `closed`・400 `bad-request`・429 `limit`）。足したのは 503 `maintenance` だけ。形の違う要求と、本番の書類で試しだけの操作（403 `closed`）は、**1日の枠を使わず何も書かない**（G-95）。遊びの決まりで断ったもの（`locked`・`not-now`）は 200
- 目印は取引の外で1度読んで行き先を決め（枠を使う前に断るため）、取引の中でもう一度読む。食い違えば何も書かずに 503 `maintenance`
- 1日の枠は `game4-me`・`game4-act`・`game4-play`（上の「1日の上限」の表）。いまの口の `game-me`・`game-act` とは分けて数える。ミニゲームの段の呼び出しは `game4-play` で数え、始める呼び出しの枠を使わない（見張りは `game_v4_cook_selftest.mjs` の QT-1 と `game_v4_gourmet_selftest.mjs` の GM-11）
- 見張りは `node functions/selftest/game_v4_level_selftest.mjs`（切り替えの前に書く先・関所・保守中・いまの口の道を変えないこと。SW-1〜SW-4・OP-1〜OP-6）

### 見張り

- `node functions/selftest/game_v4_level_selftest.mjs` — Ver.4 の口: 切り替えの前は試しの書類にだけ書く・関所・保守中・いまの口の道を変えない・島民レベルと導入クエスト（K-04 の段の終わりの書き方 A・B・C）・デイリー・クールダウン・ミニゲームの途中の保存（段2。条ごとの確かめと、守りを1本ずつ外した対照）
- `node functions/selftest/game_play_selftest.mjs` — はじめての配り（はじめのジュエルつき）・二重送信・できる前の受け取り・レシピ（クッキングのレベルの関所・値段）・調理の時短と経験値と図鑑・かまど・種を返さない・持ち帰り・形の違う要求（外した `deliver`・`order` も 400）・関所・島の開き・名所（置かれたときの数と人数から数える）・冒険の長さを島で数える・野鳥（同時に出す・行ける長さ・上がったレベル）・第1版のくらしの読み替え・案内の時短（はじめのジュエル。`tutorial` は 400）・着せ替え・キャラクターの無い人の着せ替え（通って写さない。本物の `hasCharacter`）・はじめのジュエルは1回だけ（同時の2通・くらしの作り直し）・切り替えの目印による保守中（24 止めている段〈`stop`・`check`・壊れた目印〉で全部の口が 503・枠を使わず何も書かない・`v3` に戻すと続きから。25 `v4` のときのいまの版の遊ぶ口。26 入口で読んだあとに止めた取引）
- `node functions/selftest/game_market_selftest.mjs` — 最後の1個の取り合い・取り下げと買いのぶつかり・残高・自分の出品・出品の上限・売り上げと手数料と期限・売り台・形の違う要求・売る順・期限切れで埋まった買いの窓・受け取っていない出品の上限・売り台の控え
- `node functions/selftest/game_jewel_selftest.mjs` — ジュエルの期限・使う順・返金の負い目・投げ銭の止めと上限なし（¥20,000 で 200）・広告の券と1日の上限・広告の止め・運営のジュエル・広告の券の最短・一部の返金・ジュエルの窓・閉じた取引のやり直し・はじめのジュエルの期限
- `node functions/selftest/game_held_selftest.mjs` — 持たせた料理をキャラクターへ写す道が、続けて持ち替えても、くらしのいまの料理を残す（読みと書きを1つの取引で）
- `node functions/selftest/game_farm_selftest.mjs` — 畑と売店: 植える・収穫・ふさがった区画・種の袋（`no-seed`・園芸のレベル・1度だけ）・開いていない区画（島クエストが届いたら次のまとめで開く）・肥料・売店（素材を買う・買い取り・1日の数と受け取るコインの上限）・収穫を島で1回だけ個数で数える・豊作・経験値と図鑑
- `node functions/selftest/game_pets_selftest.mjs` — ペット: 迎える（コイン・2度目・キャラクター）・着せ替えの2枠・めずらしい品・歩いた距離（時間で切る・0 で病気・着せ替えから外れる）・ご飯・病院・歩いた距離の枠（`game-walk`）
- `node site/selftest/game_rules_selftest.mjs` — 決まりの数と表（`docs/island-game.md` の G-109・G-118・G-121 の表を game.ts から作り直して突き合わせる）と、試算（`tools/game/econ_sim.mjs`）の全部の筋 × 種20 が帯に入るか（帯ごとに外した対照つき。約80秒）
- `node functions/selftest/gamerules_selftest.mjs` — 決まりの写しが正本とずれていない（`node functions/tools/gamerules.mjs --check`）

`functions/selftest/` の見張りは、どれも本物の `functions/lib/game/*` を偽の Firestore（取引がぶつかればやり直す）に差して叩き、守りを1本ずつ
外した写しで狙った確かめだけが赤くなるかまで見る。

**12章の口の一覧（`api_trust_selftest.mjs --routes`）には入らない。** あちらは `functions/src/*.ts` の照合式を数えるので、
`functions/src/game/` の下の口は数の外。口を足したら、上の表と見張りを同じ回に直す。

## 16. 画面で起きた出来事（`/clientlog`。決定の記録 0086）

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `POST` | `/clientlog` | 誰でも（ログインしていれば ID トークンを付ける） | 画面で起きた出来事を1件、Cloud Logging に `clientlog` の印で1行書く。返事は中身の無い 204。**Firestore には書かない** |

- 体: `{kind, path, part?, msg?, stack?, build, device, lite?, at, cid?}`。`kind` は `render`・`error`・`rejection`・`gl-lost`・`lite` のどれか。`path` は問い合わせの字と `#` から先を落とした道。`msg` は先頭200字、`stack` は先頭8行（改行で区切った字で送り、口は行の並びで書く）。`device` は `phone/youtube` の形（端末の種類／アプリの中のブラウザ。並びは `askGuard.ts` の `ENV_DEVICES`・`ENV_BROWSERS`）。`cid` はログインしていないときの数えにだけ使い、ログには書かない
- uid は ID トークンから読む（体の uid は信じない）。ログインしていなければ端末ID（`cid`）で数える
- 上限: 体は2KB まで。端末ID または uid ごとに1日50件（`islandRate`）。口ぜんぶで1分300件（端末ID を作り直す連打への栓。`alertLog.ts` と同じ作り）。超えたものと、形の違うものは黙って捨てて 204 を返す（画面は何もしない）
- **名前・メール・入力した字・URL の問い合わせ・IP・端末ID は、送らない・書かない。** 字（`msg`・`stack`）の中の問い合わせの字・メール・二重引用符の中の入力は、画面と口の両方で削る（`scrub`）
- 画面の側は、同じ出来事（`kind` と `msg` が同じもの）を1回の読み込みで1回、1回の読み込みで5件まで送る。`error`・`rejection` を拾うのは島の道（表紙 `/`〈歩く画面はここで遊ぶ〉・`/island`・`/play`・`/me/game-v4`）だけ（`site/components/clientlog/send.ts` の `onIslandPath`）。`render` は Ver.4 の板の受け止め、`gl-lost`・`lite` は歩く画面の段上げ（`guard.ts` の `onRaise`）から送る
- **本番（`ayato-arigato.com`）を人が開いているときだけ送る。** 手元の配り・撮影の台と、機械が動かすブラウザ（`navigator.webdriver`）からは送らない（`send.ts` の `env.live`。2026-12-22、見張りの分で人の分が見えなくなっていた。決定の記録 0113）
- ログインしている人の `gl-lost` は、読み直しより先に ID トークンが取れないと uid なしで届くことがある
- 「運営にだけ聞く」1枚の前後に何が起きていたか（端末・投げ銭の記録・口への足どり）は `python/admin/ask_trace.py`。打ちかけの字は端末の外に出ないので、どこにも残らない
- 読むのは `python/admin/clientlog_read.py`（`run_admin_script.yml`）。公開のログに出すのは日付・種類・道・版ごとの件数だけ。字・履歴・uid は `_seal.py` で暗号化して受け取る

## 17. 島に着いた・YouTube へ出た（`/flow`。2026-12-24・#1262・決定の記録 0125）

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `POST` | `/flow` | 誰でも | 人数を1つ数える。受け取るのは `event`（`land`＝外から着いた・`out`＝YouTube へのリンクを押した）・`from`（来かたの種類。`functions/src/flow.ts` の `FLOW_SOURCES` のどれか）・`page`（**着いた面**の道）・`day`（**着いた日**。日本時間の `YYYY-MM-DD`）・`cid` だけ。**同じ端末・同じ出来事・同じ来かた・同じ日（日本時間）は1回だけ**（2回目は `{counted: false}`） |

- 断り: 表に無い字は `400 bad event`・`400 bad from`、端末IDが画面の作る形（UUID）でなければ `400 bad cid`、着いた日がきょうでもきのうでもなければ `400 bad day`、索引に無い道・問い合わせの字の付いた道は `400 bad page`、口ぜんぶで1分300件（実例ごと。**取引まで行くものだけを数える**ので、重ね送りとでたらめの道は枠を食わない）を超えたら `429`（1分に1回、警告を記録に残す）、索引が1度も読めていなければ `503 pages unread`。**どの断りも1バイトも書かない**
- **ほかの欄は読まない。** 参照元の URL・検索語・ホストの字・uid を載せて送っても、どこにも入らない
- 在る面かは、配られている `sitemap.xml` で見る（1実例が1時間に1回読む。知らない道が来たときと読めなかったときは5分に1回まで読み直す）。索引に出さない面（`/tip`・`/me` など）に着いた人は数えない
- 書くのは `islandFlow/{日}` の人数と、`islandRate/flow-<出来事>-<来かた>_<日>_<ハッシュ>` の印だけ（`docs/island-db.md`）。**印に着いた面の道も端末IDの字も入れない。きのうより前の印は、毎晩の島の集計が消す**
- `out` が先に届いたら `land` も同じ取引で数える。日をまたいで出た人は、画面が言う着いた日（きのうまで）に入れる。**口は前の日の印から当てない**（毎日来る人のきょうの分が、きのうに付く）
- 試しの端末（14章の `TEST_DEVICE`）は、印も数も書かず `{counted: false}`
- **読む口は無い。** 毎晩の島の集計（`python/island_daily_stats.py`）がきのうの1行をログに出し、週の表（`python/seo_weekly.py` の9節）が Firestore を直に読む
- 画面は `site/lib/flow.ts`（`components/flow/Flow.tsx` がサイトで1回組む）。参照元はここで種類に落として捨てる（古いドメインと1往復した人は、`site/lib/handoff.ts` が出る前に控えた参照元の頭を1回だけ使う）。読み直しと「戻る」は、着いたことにしない。**本番を人が開いているときだけ送る**（機械が動かすブラウザ・クローラ・あやとの端末からは送らない）。返事を待たない・`keepalive`
- 見張りは `functions/selftest/flow_selftest.mjs`（口）と `site/selftest/flow_selftest.mjs`（画面）

## 18. どの入口が見えて、押されたか（`/tally`。2026-12-26・#2018・#2020・#2043・決定の記録 0143）

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `POST` | `/tally` | 誰でも | 人数をまとめて足す。受け取るのは `day`（日本時間の `YYYY-MM-DD`）・`cid`・`who`（人の区分。`TALLY_WHO` のどれか）・`items`（項目の並び。100まで）だけ。返りは `{counted: 数えた項目の数}` |

- **項目は、表の字を空白でつないだもの**（表は `functions/src/tally.ts`）: `see <場所> <行き先>`・`tap <場所> <行き先>`・`next <行き先>`・`did <段>`・`came <来かた> <first か again>`。表に無い項目は、その1つだけを捨てる。1つも残らなければ `400 bad items`
- 断り: 端末IDが UUID でなければ `400 bad cid`、日がきょうでもきのうでもなければ `400 bad day`、区分が表に無ければ `400 bad who`、1台で1日60回を超えたら `429 too many today`、口ぜんぶで1分300回（実例ごと）を超えたら `429 too many now`（1分に1回、警告を記録に残す）。**どの断りも1バイトも書かない**
- **1日1回にするのは端末の側**（`site/lib/tally.ts` の覚え書き。その日の分だけ）。**口は、どの端末が何を見た・押したを残さない。** 書くのは `islandTally/{日}` の人数と、`islandRate/tally_<日>_<ハッシュ>` の回数だけ（`docs/island-db.md`）。印はきのうより前の分を毎晩消す
- **ほかの欄は読まない。** URL・問い合わせの字・uid・名前を載せて送っても、どこにも入らない。試しの端末（14章の `TEST_DEVICE`）は何も書かない
- **読む口は無い。** 週の表（`python/site_use.py`。`site_use.yml` が月曜の朝に issue の1つのコメントを書き直す）が Firestore を直に読み、毎晩の島の集計がきのうの1行をログに出す。**どちらも1人・2人は「3人未満」と伏せる**
- **入口を足したとき**: リンクは何もしなくても数えられる。まとまりに名前を付けたければ、箱に `data-spot`（`TALLY_SPOTS` に1行）。リンクでないボタンは `data-to`（`TALLY_TOS`）。見たこと・押したことを段として数えるなら `data-see`・`data-tap`（`TALLY_DIDS`）。表は口と画面の両方に同じ回に足す（見張りが突き合わせる）。名前は変えない（前の週の数と並ばなくなる）
- 見張りは `functions/selftest/tally_selftest.mjs`（口・表の突き合わせ）と `site/selftest/tally_selftest.mjs`（画面・印の有無）

---

## 19. これからの配信（`/schedule`。2026-12-26・#2018・#2035・決定の記録 0146）

| メソッド | パス | 誰が | 何を |
| --- | --- | --- | --- |
| `GET` | `/schedule` | 誰でも（CDN に60秒） | `{known, live, booked, last, plans}`。`live`・`booked`・`last` は YouTube の公開の配信（`{id, title, at}`。`last` は `endedAt` も）。`plans` は机から入れた日（`{date, kind, at, title, note}`。きのうから先） |
| `POST` | `/schedule` | あやと | 1日ぶんを入れる（同じ日は置き換え）。`date`・`kind`（`live`・`rest`・`move`）・`at`（日本時間の `HH:MM` か空）・`title`（30字）・`note`（60字）。返りは入れたあとの `{plans}` |
| `DELETE` | `/schedule/{YYYY-MM-DD}` | あやと | その日を「いつもどおり」に戻す。返りは `{plans}` |

- **`known` が `false` のときは、配信中かどうかが分からない**（YouTube を引けない・控えが20分より古い）。`live`・`booked`・`last` は空で返り、画面は時刻だけを言う
- YouTube を引くのは、前に引いてから 4分（日本時間 21〜3時）か10分たった回だけ。1回に一覧を2つ引く。4秒待っても返らなければ、前の控えで返す
- **限定公開と非公開の配信は返さない。** 誰でも読めるので、発表していない予定を入れない
- **口は混ぜない。** どれを勝たせるかは画面の1か所（`site/lib/schedule.ts`。`spec/model.md` M-36）が決める
- 断り: あやと以外は `403`、日が暦に無い・おとといより前・400日より先は `400 bad date`、種類か時刻の形が違う・休みに時刻が付いているときは `400 bad input`、60日ぶんを超えたら `409`
- 見張りは `functions/selftest/schedule_selftest.mjs`（口）と `site/selftest/schedule_selftest.mjs`（重ねる順と言葉）

---

## 確かめかた

### 配ったあと、本番で見るところ（2026-10-13 の3件）

**どれも GET か、書く前に断られる側。1バイトも書かない。**
左が配る前に実測した値で、右が配ったあとに見たい値。

```bash
B=https://live-streaming-d3cac.web.app/island-api

# 1. チャンネルを名乗れないこと（**書く側を叩かない。断られる側だけ**）
curl -s -o /dev/null -w '%{http_code}\n' -X POST "$B/me" \
  -H 'content-type: application/json' -d '{"channelId":"UCbbbbbbbbbbbbbbbbbbbbbb"}'
#   配る前 401（no token。言い値はそこまで見られていない）→ 配ったあと **400**

# 2. 旅の写真が、新しい入れ物から出ていること（枚数が変わらないこと）
curl -s "$B/nordic/photos" | python3 -c \
  'import json,sys;d=json.load(sys.stdin)["days"];print(len(d),sum(len(x["photos"]) for x in d))'
#   配る前 **27 117** → 配ったあとも **27 117**（減ったら旧にしか無い写真があった）

# 3. 字の長さが口から出ていること
curl -s "$B/state" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("limits"))'
#   配る前 None → 配ったあと {"note":120,"reply":300,"name":20,"link":2048,"planTitle":60}
```

### 配ったあと、本番で見るところ（2026-10-14 の2件）

**どちらも、書く前に断られる側。1バイトも書かない。**

```bash
B=https://live-streaming-d3cac.web.app/island-api

# 4. 2,048字を超えるリンクが、切られずに断られること
L=$(python3 -c 'print("https://x.invalid/" + "a"*2048)')
curl -s -o /dev/null -w '%{http_code}\n' -X POST "$B/stickies" \
  -H 'content-type: application/json' \
  -d "{\"theme\":\"zatsudan\",\"text\":\"かくにん\",\"cid\":\"$(python3 -c 'print("c"*36)')\",\"link\":\"$L\"}"
#   **配ったあとにだけ叩く。** 配る前は 200 が返って、掲示板に1枚貼られる
#   （それが直した中身そのもの）。配ったあとは **400**（bad link）で、1バイトも書かない
#   ※ 200 が返ってしまったら、貼られた1枚を `POST /stickies/{id}/archive` で下ろす

# 5. 台帳に 1,000万円超が入らないこと（**合言葉が要るので 404 で止まる**）
curl -s -o /dev/null -w '%{http_code}\n' -X POST "$B/alertbox/$(python3 -c 'print("9"*32)')/superchat" \
  -H 'content-type: application/json' -d '{"currency":"円","jpy":99999999,"id":"LCC.x"}'
#   配る前も配ったあとも **404**（知らない合言葉。額の門はその先）
#   額の門そのものは `node functions/selftest/api_trust_selftest.mjs` が
#   **本物のルータを動かして**見る——本番の台帳に1円も入れずに確かめられる
```

**配る順は Hosting が先、Functions があと**（1の理由。上の7章）。

---

この文書の口の一覧は、**コードの照合式そのもの**から起こしてある（2026-09-11）。
**2026-10-14 から、起こすのは手ではなく見張り**——下の `--routes` が同じ
一覧を書き出し、**1本でも増減すると `api_trust_selftest.mjs` が赤くなる**（12章）。

```bash
# 口の一覧を、照合式から起こす（本数は python3 python/counts.py の「口」）
node functions/selftest/api_trust_selftest.mjs --routes

# 信じてはいけない値を送ったら拒まれるか（**本物のルータを偽の置き場で動かす**）
node functions/selftest/api_trust_selftest.mjs

# 誰でも読める口に、素性が乗っていないか（**GET だけ。対照つき**）
python python/public_ids_selftest.py

# 口の一覧（path === と、正規表現の照合）
grep -nE 'method === "(GET|POST|DELETE|PUT)"' functions/src/islandApi.ts
grep -nE 'const (photoMatch|eventImages|imageOne|logMatch|factMatch|pollMatch|forkMatch|heartMatch|replyMatch|archiveMatch|planVideos|abWss|abTok|rlOne|rlChat|rlItems|rlSet|rlSpin|rlPost) = path.match' functions/src/islandApi.ts
grep -nE 'q.method === "(GET|POST|DELETE)"' functions/src/cards.ts functions/src/donors.ts functions/src/remote.ts

# ログインが要る口（`whoIs` を通っているところ）
grep -n 'deps.whoIs(q.auth)' functions/src/cards.ts

# 「あやとだけ」の印
grep -n 'ownerUid(req.headers.authorization)' functions/src/islandApi.ts

# 1日の上限
grep -nE '^const [A-Z_]+(_PER_DAY|_LEN|MAX_[A-Z_]+) =' functions/src/islandApi.ts
grep -rnoE 'takeQuota\([^,]+, *"[a-z]+"' functions/src/*.ts
```

**`/state` の着せ替え**は2つ（決定の記録 0139）。`held` はキャラクターの書類ID → 持つ料理（図鑑・カード・表紙の島が読む。
Ver.4 が写した人は、いま手に持つ料理。料理のほかの品なら入れない）、`wear4` は書類ID → `{item, pet}`（名簿の `wear4` と同じ形で、
品か子のある人だけ。Ver.4 の島に立つ住人が読む）。どちらも名簿の1回の読み（5分の控え）から作り、読めなければ `null`。
見張りは `functions/selftest/state_worn_selftest.mjs`。

**`/state` の返り**は `site/lib/api.ts` の `IslandState` と、
`functions/src/islandApi.ts` の `GET /state` の `res.json({…})` の両方で突き合わせた。
