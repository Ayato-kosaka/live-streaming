# ショートを出す（YouTube Studio・TikTok・Instagram の web、EC2 の Chrome から）

投稿の道は #911 で決まっている: **あやとの依頼で、EC2 のログイン済み Chrome をこちらが操作して出す。**
YouTube の API 鍵は使わない。EC2 と Chrome の触り方は `.claude/skills/ec2-chrome/SKILL.md`、
Studio の読み書きは `.claude/skills/youtube-studio/SKILL.md`。

| ファイル | どこで動く | 何をするか |
| --- | --- | --- |
| `post.py` | 手元 | 入口。`send`（送る）・`cover`（題の札のコマを切り出して送る）・`yt-draft`・`yt-related`・`yt-thumb`・`yt-publish`・`tt-post`・`clean` |
| `yt_thumb.py` | EC2（`~/cdp/`） | Studio: サムネイルを絵のファイルに差し替えて保存 |
| `send.py` | 手元 | 動画・投稿文・題の札の絵を EC2 へ送り、EC2 で sha256 を照らす。GCS の `transfer/` に置いて、EC2 には署名付き URL を `curl` で落とさせる（下の「EC2 への送りかた」）。`clean` で送った動画を消す |
| `yt_post.py` | EC2（`~/cdp/`） | Studio: 上げる → 非公開で保存 → 関連動画 → 公開。結果は最後の `RESULT {...}` の1行 |
| `tt_post.py` | EC2（`~/cdp/`） | TikTok Studio: 上げる → キャプションを貼る → 設定を読む → 投稿（`--dry` で手前まで）。予約の日を暦で押す手の見張りは `tt_post_selftest.py`（手元で回る。EC2 に触らない） |
| `ig_post.py` | EC2（`~/cdp/`） | Instagram（web）: リールを上げる → カバーのコマを選ぶ → キャプションを貼る → 予約の日時 → Schedule（`--dry` で手前まで）・予約の一覧で読み直す（`scheduled`）。見張りは `ig_post_selftest.py`（手元で回る。EC2 に触らない） |
| `preflight.py` | 手元 | **出す前の関所**（あやとに2回以上言われた投稿・進めかたの指摘）。`send` の前に記事のリンク（F-097）・BGM とクレジット（F-038）・あやとに見せた版の数（F-044）、投稿の段の前に承認のコメント（F-002）と他の案の pending（F-085）、`clean` の前に Instagram の抜け（F-090）を数えて止める。制作 issue に出す原稿は `preflight.py issue-text <字>`（F-098）、台帳の見回りは `preflight.py audit`。帳面の `post:<関所>` はここの `GATES`。見張りは `preflight_selftest.py` |
| `posted.py` / `posted.json` | 手元（git に入れる） | 出した記録の台帳（動画の sha256 × 場所 → 状態・投稿 ID）。投稿の段が EC2 に触る前に引く。見張りは `posted_selftest.py` |
| `desktop_guard_selftest.py` | 手元 | 遠隔デスクトップの見張り（`GUARD` と、EC2 の `desktop-input`・idle-stop）の見張り。EC2 に触らない |

## 手順（1本ぶん）

**手元の mp4 は、本編集の担当が出す版を決めたその場で落としておく**。出しそうな版は、はじめの取りに行きを `python3 tools/shorts/render/remote.py fetch --name <版> --key <その担当の鍵> --out <置き場> --all` で回す（ふつうの fetch は暗号文を作業枝から下ろすので、あとから `--all` を回すと manifest を待ったまま戻らない。あとで落とすかもしれないなら、ふつうの fetch に `--keep-branch` を付けておく）。
この作業箱からは下見の置き場（`*.web.app`・`*.firebaseapp.com`）がプロキシで 403 になり、あとから下見の URL で落とせない
（2026-10-30 浸水の回。投稿の担当が EC2 に落とさせ、題の札のコマを切るためだけに作業箱へ持ち帰る回り道になった）。
ほかの担当の鍵と暗号文を投稿の担当が開き直さない。

```bash
D=<動画と投稿文の置き場（A.mp4 post_A.json …）>
python3 tools/shorts/post/post.py send       --dir $D --video <元の動画ID> --option A --edit shorts/videos/<id>/<版>/edit_A.json   # 1分ほど（ほとんどが Actions の URL 待ち）。送る前に関所（記事・BGM・クレジット・版の数）。版が3を越えたら --rounds-why "<どこで往復が増え、頼む文のどこを直したか>"
A=<あやとが出してよいと書いたコメントの URL>   # 投稿の段は全部 --approval $A が要る（あやと本人のコメントか見て、ID を台帳に残す。F-002）
python3 tools/shorts/post/post.py yt-draft   --video <元の動画ID> --option A --sha <sha256> --approval $A   # 非公開で保存。ショートの ID が出る（sha256 は send が出す mp4_sha256）
python3 tools/shorts/post/post.py yt-related --video <元の動画ID> --id <ショートのID>   # 関連動画に元のアーカイブ
python3 tools/shorts/post/post.py cover      --dir $D --video <元の動画ID> --option A   # 題の札が見えるコマ（既定 1.0秒）を切り出して送る
python3 tools/shorts/post/post.py yt-thumb   --video <元の動画ID> --option A --id <ショートのID>   # それをサムネイルに
python3 tools/shorts/post/post.py tt-post    --video <元の動画ID> --option A --dry --cover   # 投稿の手前まで確かめる
# 出すのは、あやとが issue かチャットで「出して」と言った案だけ。EC2 の mp4 の sha256 を照らして出す
python3 tools/shorts/post/post.py yt-publish --video <元の動画ID> --option A --id <ショートのID> --sha <sha256>   # --video/--option が無いと EC2 の mp4 を引けず MISMATCH で止まる
python3 tools/shorts/post/post.py tt-post    --video <元の動画ID> --option A --cover --sha <sha256> --approval $A
python3 tools/shorts/post/post.py ig-post    --video <元の動画ID> --option A --cover --post-json $D/post_A.json --sha <sha256> --approval $A   # Instagram（2026-11-22 から。#1353）
python3 tools/shorts/post/post.py clean      --video <元の動画ID>                     # 送った動画を消す（SSM のログには触らない）。Instagram に出ていない案があれば止まる（F-090）
```

- **同じ動画を同じ場所へ2回出さない**（#920）。`yt-draft` と `tt-post` は EC2 に触る前に台帳 `posted.json` を引き、
  同じ sha256 × 同じ場所が `done` なら投稿 ID を出して止まる。`pending`（前の回が途中で切れた）でも止まるので、
  投稿先で見てから、出ていれば `post.py mark --place <youtube|tiktok> --sha <sha256> --done --id <投稿ID>`、
  出ていなければ `--again` を付けてやり直す。始める直前に `pending`、ID が取れたら `done` を書く。**台帳が変わったらコミットする**
- EC2 で Chrome を開く手は、どれも**遠隔デスクトップの本物の入力が7分止まっているのを見てから**動く（`post.py` の `GUARD`。
  数えるのは EC2 の `desktop-input`。下の「分かっていること」）。あやとが触っている最中なら `desktop_busy` で何もせずに戻る
- Chrome を触る段（`yt-*` は列 `ytstudio`、`tt-post` は列 `fish`、`ig-post` は列 `instagram`）は、列の札を取ってから動き、終わったら返す（`ec2.lease`。`ec2-chrome` 2.5）。
  **TikTok は声作り（`fish_web.py`）と同じ fish の Chrome**なので、片方が持っていればもう片方は空くまで待つ（何番目で誰かを出す）。
  前は `~/locks/shorts-post` を触っていた（2026-10-24 まで）
- 媒体の決まり（あやと）:
  - YouTube: 曲は動画に焼いてあるので付けない。子ども向けではない。改変されたコンテンツは「いいえ」（声は特定の人のまねではない AI の読み上げで、説明欄に書いてある）。**関連動画に元のアーカイブ**（2026-10-17）
  - **サムネイル（YouTube）とカバー（TikTok）は、題の札が見えるコマ**（2026-10-17。`cover` で切り出した絵を上げる。コマを選ぶ窓より、どのコマになるかが確か）
  - TikTok: キャプションは `post_*.json` の `tiktok.caption` の**題の行のすぐ下に「YouTube「@あやとグルメアプリ」の生配信から」**（2026-10-17、`post.py` の `TT_SOURCE_LINE` が足す）。音源は付けない。AI 生成の印は付けない
  - **BGM のクレジットは `post_*.json` に手で書く**（道具は足さない）。2026-10-21 からの曲（ポケットサウンドの「クシコス・ポスト」）は、
    `description` と `tiktok.caption` の「ナレーションは AI 音声を使用しています。」の次の行に `BGM：ポケットサウンド – https://pocket-se.info/`、
    `tiktok.caption` のハッシュタグの行に `#ポケットサウンド`（ポケットサウンドの規約。決めた理由は `docs/shorts.md` 4）。
    城塞の回 #977 までの `post_*.json` は `BGM: OtoLogic（CC BY 4.0）` なので、写したら書き換える

## 島の記事と双方向にリンクする（2026-11-26 から。#1453）

あやと（2026-11-26）「ショート投稿する時に、あやと島の記事書いて欲しい…あやと島カードの写真も使って…記事をショートと本編からリンクして、
記事からショートをリンクする双方向」。**予約する前に、その回の記事が本番に在ること**（説明に入れた URL が 404 のまま公開されないように）。
記事は街の話題（`/travel/<国>/<街>/<話>`）。書きかたは `python/guide_article.py` の頭、見本はソフィアの記事（メキツァ・ビリヤニ・バニツァ）。

| 順 | すること | どこに |
| --- | --- | --- |
| 1 | **その回の記事を探す。無ければ書く。** facts（`/guide-facts`）→ 台本 `python/data/guide/<国>/<街>/<話>.json`（その日の あやと島カードの写真を `photos` に。取るのは `python3 python/guide_bake.py <国>/<街>/<話> --photos`）→ `python3 python/guide_article.py <国>/<街>/<話>` → 面 `site/app/travel/<国>/<街>/<話>/page.tsx` と名簿（`content/travel.ts`・`content/travel/articles.ts`・`tools/fonts/subset.py`・`python/dead_stream_watch.py`）→ 札 `出す` | master から切った枝の PR |
| 2 | **ショートの説明に記事の URL**（`https://ayato-arigato.com/travel/<国>/<街>/<話>`） | `post_<案>.json` の `youtube.description` と `tiktok.caption`（Instagram は TikTok と同じ字）。「配信のアーカイブ:」の段の次に「あやと島の記事:」の段 |
| 3 | 予約（上の「手順」と下の「予約投稿」） | — |
| 4 | **本編（配信アーカイブ）の説明に記事の URL** | Studio の動画の編集（`/youtube-studio`）。説明の終わりに「あやと島の記事:」の段を1つ足す。前の字は消さない |
| 5 | **予約したら、記事にショートの URL** | 台本の `shorts`: `[{"youtube": "<ショートの id>", "tiktok": "<投稿の URL>", "instagram": "<リールの URL>", "at": "<公開の時刻 2026-11-27T21:30:00+09:00>"}]` → 焼き直す → 札 `出す`。**面は名簿（`content/shorts.ts`。公開されたショートだけを、公開の翌晩に `rebake.yml` の `build_shorts.py` が取り直す）に在るものだけを出す**——予約中のショートは開けないので、記事から先にリンクしない。名簿に入った晩の書き出しから欄がひとりでに出る（焼き直しは要らない）。Instagram のリールの URL は公開まで無いので、公開のあとに足す。`at` が無いのに名簿に無い・`at` から3日過ぎても名簿に無い id は、焼く道具が止める |

- 記事がもう在る回（①ムサカ = `sofia/nevsky`、④クリスマスマーケット = `sofia/xmas`）は、在る記事に 2〜5 だけ当てる
- 記事の欄は `components/travel/article/Article.tsx` の `Shorts`（街のガイドの動画の欄と同じ縦の枠・押すまでサムネイル・`VideoObject`。`docs/guide-design.md` ★4）。
  **`shorts` が空の間は、欄も目次の行も出ない**
- 記事に視聴者さんの名前・チャットの本文を書かない（`docs/README.md` D-9）。チャットの助言を本人の話にしない（`/guide-facts` 3）

## EC2 への送りかた（2026-10-18 から）

**中身を SSM のコマンドに載せない。** 前の `send.py` は動画を base64 に割って SSM の send-command に載せていて、
動画がそのまま EC2 の SSM エージェントのログに残った。送ったあとにログを消していたが、2026-10-18 に
「監査ログの改ざん」として安全確認に止められたので、**ログは消さない**（消す・空にする・回すのどれもしない）。
いまは:

1. `send.py` が Actions（「ショートの下見を置く」、依頼の place は `transfer`）に署名付き URL を頼む。
   結果はこの回だけの鍵で包んで作業枝に返り、開いたら作業枝から下ろす
2. 作業箱から GCS の `transfer/` に直に上げる（上げる URL は1時間）
3. EC2 に `curl` で落とさせ、EC2 の上で sha256 を照らす。**SSM のコマンドに載るのは URL だけ**
4. 照らし終わったら（落ちても）GCS のものをすぐ消す

- **URL は EC2 のログに残る。それは仕方ないとする。** 見る URL の寿命は3時間で、4 で消したあとは 404。
  置いたものも1日で消える（バケットの寿命の決まり。`uploads/` の30日・`preview/` `render/` の14日はそのまま）
- **URL は標準出力・コミット・issue に出さない。** `send.py` は名前・大きさ・秒・sha256・HTTP の数だけを出す。
  鍵と開いた URL は一時の場所（リポジトリの外）に置き、終わったら消す
- `post.py` の道具（`yt_post.py` など）は `ec2.py put` のまま。中身はリポジトリの公開物と同じなので、ログに残っても困らない
- 確かめたこと（2026-10-18、作り物の動画 21MB）: 起動から52秒（URL が来るまで44秒・上げる0.6秒・EC2 が落とす7秒）。
  前の小分けは 30MB で約15分。EC2 の sha256 が一致し、消したあとの見る URL は 404。
  EC2 の上でその動画の base64 から48字の断片を50本作り（断片をコマンドに載せないため）、SSM のログと
  `/var/lib/amazon/ssm/*/document/orchestration` を数えて**どちらも0**。同じ数えかたで、`ec2.py put` で送った
  乱数の字（4KB）はログの3行・orchestration の1ファイルに当たった（数えかたが見えている証拠）。ログは消さずに
  6,711行 → 10,146行（1行目は同じ）

## 分かっていること（2026-10-17 に1本目で踏んだ）

- **市販の曲（媒体の音源にしか無い曲）は、YouTube では web から付けられない**（2026-10-24、北欧×蜃気楼 #1025）。
  Studio のエディタの「音声」は YouTube のオーディオライブラリ（著作権フリー）だけで、上げたあとのショートに媒体の音源は付かない。
  **YouTube はあやとがアプリで、無音の mp4 から作って音源を選ぶ。** 非公開の下書きを先に上げても使い道が無いので、上げない。
  TikTok は web の編集画面の「Sounds」で付けられる（`tt_post.py post … --sound <曲名> <歌い手> --draft`）。
  音源の切り出しは媒体ごとに違う（TikTok の「mirage · hakane」は曲の頭からの60秒）ので、拍は媒体の音源に合わせて書き出す

- **アップロードの画面で Escape を押すと、画面ごと閉じる。** 下書きは残るが、その先を押せない。
  閉じたら `yt_post.py resume <ID> <post.json>`（詳細のページの「ドラフトを編集」から続き）
- **チャンネルにアップロードの既定（説明欄の定型文）が入っている。** 説明欄は全部選んで消してから打つ（`set_text`）。
  読み直しは `get_creator_videos` の `title` / `description` を投稿文と1字ずつ比べる
- **関連動画はアップロードの画面に無い。** 詳細のページの `ytcp-shorts-content-links-picker #linked-video-editor-link` →
  「特定の動画の選択」→ `#search-yours` に元の題 → `ytcp-entity-card` を押す → 保存。
  読み直しは `videoLinkageShortsAttribution.links[].targetExternalVideoId`
- 改変されたコンテンツのラジオは `VIDEO_HAS_ALTERED_CONTENT_NO`、子ども向けでないは `VIDEO_MADE_FOR_KIDS_NOT_MFK`、
  公開設定は `PRIVATE` / `PUBLIC`（`tp-yt-paper-radio-button[name=…]`）
- アップロードの画面の右の「動画リンク」は `youtube.com/shorts/<ID>`。説明欄の手引きのリンク（creatoracademy）を拾わないよう行き先で絞る
- `get_creator_videos` の mask に知らない列を入れても落ちない（黙って返さない）
- **公開設定の窓は position: fixed の `tp-yt-paper-dialog` の中で、offsetParent が null。** 見えている窓を offsetParent で
  探すと拾えない。中身の `ytcp-video-visibility-select` を直に見る
- ショートでも詳細のページに「サムネイル → ファイルをアップロード」（`ytcp-thumbnail-uploader input#file-loader`）が在る
- **TikTok のキャプションには、上げた直後にファイル名（`A`）が入っている。** CDP の Ctrl+A（modifiers だけ）は Linux の
  Chrome で全選択にならないので、`commands: ["selectAll"]` を付けて送り、残れば末尾から字数ぶん Backspace
- TikTok の「When to post」のラジオは2つとも字が `Now\nSchedule` になる。並びの先頭が Now
- TikTok のカバーは「Edit cover」→ 窓の中の file input（`accept` に image）に絵を渡す → 右上の「Save」（button ではないことがある）
- TikTok にログインしてあるのは `~/cdp-fish` の Chrome（`tt_post.py` の `NAME`）。画面は英語。EC2 の Chrome の時計は UTC
  （TikTok の一覧の時刻が UTC で出る）
- **遠隔デスクトップの見張り（`GUARD`）は、X に入った本物の入力だけを数える**（2026-10-23。前は xprintidle をそのまま見ていて、
  こちらの手で止まり、1手ごとに7分待っていた。#1011）。EC2 で測った原因は2つ:
  - **こちらの Chrome が動画を止める・閉じると、表示 :20 の無操作の時間が0に戻る。** TikTok の再生画面を30秒流して閉じると
    79,028ms → 4,944ms、使い捨ての Chrome で動画を60秒流して消すと 311,899ms → 965ms。そのあいだ X の生の入力（XI2）は0件。
    セッションバスを切った Chrome でも戻り、Chrome を別の表示（Xvfb :99）で起こすと、同じ Inhibit が飛んでも :20 は戻らなかった
    （戻しているのは Chrome が :20 に繋いでいる X の線。動画の間の画面の消灯止めを外すところ）
  - **起こした直後は、X が立ってからの時間しか無い**（起動27秒で 21,647ms）
  - 遠隔デスクトップの接続が無かったことは、XI2 の生の入力が起動から1件も来ていない（来たのは自分で入れた xdotool だけ）ことで確かめた
- いまの形: EC2 の `desktop-input`（`.claude/skills/ec2-chrome/desktop_input.py`、systemd）が `xinput test-xi2 --root` を読み、
  生の入力（Raw*）の時刻だけを控える。GUARD はそれを聞く。遠隔デスクトップの入力は XTest で X に入るので数えられる
  （:20 に xdotool で1回入れると2秒後に 2,035ms、直後の手は `desktop_busy`）。CDP の入力とタブの開け閉め（FocusIn/Out）は数えない。
  X が立ってから入力が無ければ「一度も無い」と答えるので、起こした直後も待たない。**見張りは外していない**
  - 見張りが居ない・X が立ち直した・印が古いときは前の xprintidle に戻る（待つ側に倒れる）。`desktop-input` が無ければ
    `desktop_busy` で止まり、入れ直す一手 `python3 .claude/skills/ec2-chrome/ec2.py guard`（idle-stop と一緒に入る）を出す
  - 2026-10-23 に、起こして約40秒後から公開しない手（`~/cdp-fish` で動画を30秒流してタブを閉じる）を2回続けて回し、
    2回とも待たずに通った（1回目の前の xprintidle は 34,284ms、2回目の前は 8,671ms。前の見張りならどちらも7分待っていた）。
    1回目は TikTok が埋め込みを断った（overload-protect）ので、同じ Chrome でページの中で作った動画を流した
  - 見張りの見張りは `desktop_guard_selftest.py`（判定を偽の値で回し、GUARD と idle-stop の本物の字を sh で回す。EC2 に触らない）

## 予約投稿（2026-10-21 に最安ホステルの回 p2 で両方とも通した）

あやとの「19時に出して」のように時刻の指定があれば、**投稿先の予約で出す**（こちらのセッションが止まっていても、その時刻に出る）。
`--at` は **UTC の ISO**（19:00 JST なら `2026-10-21T10:00:00Z`）。EC2 の Chrome の時計は UTC なので、両方とも UTC のまま入れる。

```bash
# YouTube: 非公開の下書き（yt-draft → yt-related → yt-thumb）を作ってから、予約にする
python3 tools/shorts/post/post.py yt-publish --video <元の動画ID> --option <案> --id <ショートのID> --sha <sha256> --at 2026-10-21T10:00:00Z
# TikTok: 上げて、キャプション・カバー・予約の日時を入れて「Schedule」を押す（--dry で押す手前まで）
python3 tools/shorts/post/post.py tt-post --video <元の動画ID> --option <案> --cover --sha <sha256> --at 2026-10-21T10:00
```

- **YouTube**（`yt_post.py publish <ID> --at <ISO>`。`--dry` で欄を入れて「キャンセル」まで）: 詳細のページ → 公開設定 →
  「スケジュールを設定」（`#second-container-expand-button`）→ 日付は `#datepicker-trigger` を開いて「日付を入力」の箱
  （`ytcp-date-picker tp-yt-paper-input#textbox input`）に `2026/10/21` を打って Enter、時刻は `ytcp-datetime-picker` の中の
  `H:MM` の箱に `10:00` を打って Enter → 完了 → 保存
  - **タイムゾーンの札は「（GMT+0000）現地時間」**（窓の「タイムゾーン」を開くと選ばれている行が読める）。Chrome の時計と札の
    両方が UTC であることを確かめてから入れる。違えば押さずに止まる
  - 読み直しは `get_creator_videos` の `scheduledPublishingDetails.scheduledPublishings[]`（`scheduledTimeSeconds` が UTC の秒、
    `action` が `SCHEDULED_PUBLISHING_ACTION_SET_PUBLIC`、`status` が `SCHEDULED_PUBLISHING_STATUS_SCHEDULED`）。
    秒が `--at` と1秒でも違えば ok にしない。同じ時刻で予約済みなら何もしない。予約のあいだ `privacy` は `VIDEO_PRIVACY_PRIVATE` のまま
- **TikTok**（`tt_post.py post … --at`。`--dry` で押す手前、`--probe` で時刻の欄を開いて中身を書き出すだけ）:
  `input[type=radio][value=schedule]` を押すと、時刻（`HH:MM`）と日付（`YYYY-MM-DD`）の欄が出る。既定は今日・いまから20分ほど先
  - **日付を先に、時刻をあとに入れる。** 日付の欄（`YYYY-MM-DD`）を押すと暦（`.calendar-wrapper`）が開く。見出しは
    `.month-title`「October」と `.year-title`「2026」、左右の `.month-header-wrapper .arrow`（左が前の月・右が次の月）、
    日は `.day-span-container > span.day`（押せる日は class に `valid`、選んでいる日に `selected`）。
    **頭に前の月の日が並ぶ**（10月なら頭の「27 28 29 30」は9月）ので、字だけで探さない。週は日曜はじまりで、
    1日の曜日ぶんずらした位置の字が日と同じで、`valid` が付いているときだけ押す（`pick_day`）。月が違えば矢印で送る
    （2か月より先は `date_too_far` で押さない）。押すと暦は閉じ、欄の値が変わる（2026-10-21 に 10/22 で通した）
  - 時刻の欄は左の列が時（00〜23）・右の列が分（**5分おき**。`--at` の分が5の倍数でなければ `bad_at` で止まる）。
    `.tiktok-timepicker-option-item` の中の span（class に `tiktok-timepicker-le` / `-ri`）の字で押す。
    閉じるのは Escape（blur だけでは開いたまま）。**翌日の日を押したあとは Escape でも開いたまま残った**ので、
    そのときは時刻の欄をもう一度押して閉じる（外を押しても閉じる）。閉じたのを見るまで ok にしない（開いたまま
    「Schedule」を押すと、1回目が欄を閉じるだけになりうる）
  - **開いているかは、ますの高さで見る**（`TIME_OPEN`）。閉じた欄もますは DOM に残り、幅 84px のまま高さだけ 0 になる。
    幅で見ると、一度も開いていないうちから「開いている」と出る（2026-10-21 に1回それで止まった。押してはいない）
  - 押すボタンの字が **Schedule であることを確かめてから押す**（Post は今すぐ出る）。予約のときは念押しの窓が出ても押さない
  - 読み直しは投稿の一覧（`tt_post.py scheduled <題の字> <UTC の ISO>`）。予約の行は公開範囲が灰色で、作った日の代わりに
    時計の印と `Oct 21, 10:00 AM`（UTC。時刻と AM のあいだは細い空白 U+202F のことがある）が出る。投稿 ID（`/video/…`）は
    予約の時点で出るので、台帳は `done` になる
- **Instagram**（`ig_post.py post … --at`。2026-11-22 にヨーグルトの回から入れた。#1353）: あやとのアカウント ayato.arigato は
  プロアカウント（クリエイター）で、**web の投稿の窓に予約がある**（Meta Business Suite は Facebook のログインが要るので使わない）。
  入っているのは `~/cdp-instagram` の Chrome（あやとが既定のプロファイルで入っていたものを `up("instagram")` で複製）、列も `instagram`
  ```bash
  python3 tools/shorts/post/post.py ig-post --video <元の動画ID> --option <案> --cover --post-json <手元の post_<案>.json> --sha <sha256> --at 2026-11-22T12:30:00Z [--dry]
  ```
  - 字は TikTok と同じキャプション（`send` が置く `tt_caption_<案>.txt`。題・説明・クレジット・ハッシュタグ）。2,200字まで（数えは UTF-16 で、🇧🇬 は4）
  - 窓は「New post → Post → 動画を渡す →（初回だけ「Video posts are now shared as reels」の OK）→ Crop → Next → Edit（Cover photo）→ Next → 最後の段」。
    最後の段で「Add AI label」「Facebook にもシェア（小坂 彩人）」がオフ、字が1字も違わないのを読んでから押す
  - **Crop の段で比率を「Original」にする。** 既定は 1:1 で、何もしないと正方形に切られる（2026-11-22〜26 に出した7本が全部 720x720 か 1080x1080 だった。予約中の4本も同じ手で入れていた。
    あやと 2026-11-26「インスタの投稿縦長16:9になってないやん」）。左下の「Select crop」→「Original」（並びは Original / 1:1 / 9:16 / 16:9）。
    Crop・Edit・最後の段で、見えている枠の幅 ÷ 高さ（`FRAME_RATIO`。video の箱ではなく、はみ出しを切っている祖先と重なる所）が 0.5〜0.6 でなければ捨てて止める（`crop_not_original`）。
    測った値は結果の `ratios`（9:16 で 331x590・0.561）
  - **カバーは「Select from computer」に絵を渡しても替わらない**（欄に直に渡しても、ファイル選びの窓を横取りして渡しても、カバーの欄は前のまま）。
    なので投稿文の `cover_at_s` の秒のコマを、「Cover photo」の枠を引いて選ぶ（枠の video の `currentTime` で読み直す。±0.25秒）。
    **枠は、指の動きの頭の 3px では動かない**（2026-11-26 に ±8〜40px 引いて測った。どれも枠は 3px 少なく動き、往き来しても同じ位置に戻る）。
    なので狙いは枠の位置（0秒の位置 + 秒 ÷ 長さ × 帯の幅）で決め、動かしたい px に 3px を足して1回で引く。前は動いた秒から 1px の秒を測り直していて、
    毎回 3px ずつ外れて的の両側を行き来した（クリスマスマーケットの回の 2.5秒）。枠の video の秒は、同じ位置でもキーフレームに寄って読めることがあるので、
    狙いの位置で秒が飛んだら、隣の位置（±1・±2px）を当たる（55秒の動画で 0.5秒の位置が 2.36秒と読め、隣の 0.39秒で通った）。
    題の札が見えている同じ場面が続く回は、投稿文に `cover_tol_s`（ok にする秒の幅。既定 0.25）を書く
  - 予約は「Schedule content」をオン → 日付の箱（「Sun, Nov 22, 2026」。押すと暦。尻に次の月の日が並ぶ）→ 時刻の欄（Hours / Minutes / AM PM の
    spinbutton。12時間制で、打つと入る）。欄の時刻は Chrome の時計（UTC）。押すボタンの字が **Schedule** であることを見てから押す（Share は今すぐ出る）。
    少し先からしか予約できないので、15分を切る予約は窓を開く前に止める
  - 予約の時点で `/reel/<符号>/` の符号は返らない。台帳の ID は、押した応答（`/api/v1/media/configure_to_clips/`）の media の **pk**（数字）
  - 読み直しは `python3 ig_post.py scheduled <題の行> <UTC の ISO>`（web の「Scheduled content」`https://www.instagram.com/scheduled_content/`。
    週の暦で、列の頭「Sun 22」と札の時刻「12:30 PM」を読む。月をまたぐ週の見出しは後ろの月（11/29〜12/5 は「December 2026」）。
    **時刻だけでなく比率も見る**: 札を開いた編集の窓の枠の縦横比を `ratio` に出し、縦（0.5〜0.6）でなければ ok にしない（時刻だけ読んで、正方形を見落とした）。
    正方形の予約ではこの枠が 590x590・1.0、Original で入れ直した4本は 331x590・0.561 だった（2026-11-26）
  - 出したあとの縦横は、ログインした Chrome のページの中から `/api/v1/media/<pk>/info/`（`X-IG-App-ID` 付き）の `original_width` / `original_height` で読める
  - 予約を消すのは `python3 ig_post.py delete <題の行> <UTC の ISO> [--dry]`（札が1枚だけのとき。札 →「Delete scheduled content」→ 念押しの窓「Delete scheduled content?」の Delete →
    一覧で札が0枚なのを読み直す）。台帳は同じ sha256 が `done` のままなので、消して0枚を読んだあとにだけ `post.py ig-post … --again` で入れ直し、古い行の `note` に消したことを足す
- 予約は出したのと同じに数える。台帳（`posted.json`）は予約の時点で `done`、`note` に予約の時刻を書く
- **予約が入って一覧で読み直せたら、その場で制作 issue に媒体ごとの URL と予約の時刻を書いて閉じる。**
  EC2 に送った動画も、読み直したあとの同じ回で `post.py clean --video <元の動画ID>` で消す。
  **公開の時刻のあとに確かめるための予約（send_later）は置かない。確かめるためだけに EC2 を起こさない**
  （あやと 2026-11-09「予約投稿さたらクローズで良いですよ。投稿確認のためにec 2開くほどリスクはないでしょ？」・帳面 F-069）
- **投稿や予約のために EC2 を起こしたときは、ついでに、時点を過ぎた本の数字を取る**（2026-11-11 から）。公開から数字が作りに戻るまで約5日かかっていて、
  24時間で勝負がつくのに、学びが次の本に入らない（`docs/shorts-analytics-2026-11.md` 8章の論点15）。予約を読み直して `post.py clean` まで済ませたら、
  同じ回で `tools/shorts/metrics/shorts_metrics.py` の `plan` → `collect` → `ship` を回す（`collect` は投稿と同じ `ytstudio` の札を自分で取る。
  使いかたと、生の数字を公開側に書かない決まりは、その道具の頭）。**数字のためだけに EC2 は起こさない**（F-069 と同じ考え）。
  取れた比は `playbook.md` の台帳の「結果」に足す
- 出たかを見る必要が出たとき（あやとが聞いた・数字が来ない）の見かた（2026-10-21 に最安ホステルの回 p2 で、予約中の城塞の回と並べて見分けた）。
  どちらも EC2 で、ログインしない `curl` で見る（この箱からは youtube.com・tiktok.com に届かない）
  - YouTube: `https://www.youtube.com/oembed?url=https://www.youtube.com/shorts/<ID>&format=json` が **200 で題を返せば公開**、
    予約中（非公開）は 403。動画のページを開くと、公開済みでも「bot ではないことを確認」でログインを求められるので使わない
  - TikTok: **oEmbed は使えない**（予約中でも 200 を返し、題も作者も空）。`https://www.tiktok.com/embed/v2/<ID>` が
    **200 で `secret` が false なら公開**、予約中は 400
  - 最後に Studio（`get_creator_videos` の `privacy` が `VIDEO_PRIVACY_PUBLIC`・`scheduledPublishingDetails` が null）と
    TikTok Studio の一覧（予約の時計の札が外れて、公開範囲が選べる「Everyone」の行）でも読み直す
- **予約を差し替える**（2026-10-21 に銅像の回 p2 の v7 → v8 で通した）: YouTube は上げた動画のファイルを差し替えられない。
  **先に古い予約を消し、消えたのを読み直してから、新しい版を上げて同じ時刻で予約する**（逆だと、消し損ねたときに2本出る）。
  上げる段の同じ題の見張り（`dup` / `find_posts`）も、古いほうが残っていると止まる
  - **YouTube の古い版を消さずに残すとき**（2026-11-01 にエディンバラ A の v4 → v5b で通した）: `post.py yt-unschedule --id <古いID> --post-json <手元の post_*.json> [--dry]` で
    予約を外して非公開のまま残し（窓は「保存または公開」の見出しを押してから「非公開」。予約中でも「非公開」は選ばれて見えるので、押すだけでは保存できない）、
    新しい版は `post.py yt-draft … --replaces <古いID>` で上げる（同じ題の見張りを、その1本が非公開・予約なしのときだけ通す）。読み直しは古いほうの `scheduledPublishingDetails` が null
  - YouTube: `yt_post.py delete <ID> <題>`（`--dry` で窓を開いてキャンセル）。一覧の行（ID で探す）→「オプション」→「完全に削除」→
    窓の「了解しました」にチェック →「完全に削除」。**公開済みと、題が控えと違う動画は消さない**。
    読み直しは `yt_post.py status <ID>` が `VIDEO_STATUS_DELETED`、`yt_post.py dup <題>` が0本
  - TikTok: `tt_post.py delete <投稿ID> <題の行> <予約の UTC の ISO>`（`--probe` で行の押せるものを書き出すだけ、`--dry` で念押しの窓まで）。
    行の右の「操作」の4つの丸いボタンのいちばん右（「…」。字も aria-label も無い）→「Delete」→ 窓「Delete post?」の「Delete」。
    **予約の時刻の札が出ている行だけ消す**（札は行の字を丸ごと見て探す。キャプションが長いと300字より後ろに出る）。読み直しは `tt_post.py scheduled` が見つからない・`check` が0件・ログインなしの `embed/v2/<ID>` が 400
  - 台帳は、消した行を消さずに `note` に「消したこと・理由・読み直した値」を足す。新しい版は sha256 が違うので、別の行として入る
- **予約の時刻だけを変える**（2026-11-03 にエディンバラ B とバゲットの 11/4・11/5 を入れ換えて通した）: 動画は差し替えない
  - YouTube: 予約済みの動画にも `yt_post.py publish <ID> --at <新しい ISO>`（先に `--dry`）。予約済みの窓は「スケジュールを設定」がもう開いていて、
    開くボタンが幅0で隠れているので押さない（押すと (0,0) を押して `timezone_not_utc` で止まった）。読み直しは `scheduledTimeSeconds` が新しい秒
  - TikTok: **予約中の行は編集できない**（TikTok Studio の一覧で鉛筆・グラフ・吹き出しが灰色、「…」は Download と Delete だけ）。
    なので上の差し替えと同じく、**古い予約を `tt_post.py delete` で消し、一覧（`check`）に同じ題の行が0本なのを読んでから**、EC2 に残っている同じ mp4・
    `tt_caption_*.txt`・`*_cover.jpg`（sha256 を控えと照らす）で `post.py tt-post … --cover --at <新しい時刻> --again` を入れる（`--again` は台帳が同じ sha256 を止めるため）。投稿 ID は新しくなる。
    入れ換えのように2本を動かすときは、途中で落ちても近い日に2本出ないよう、近い日から外へ動かすほうを先にする
- **関連動画の元の配信が、同じ題で何本もある**（2026-11-03、ジョージアの「…マーケットいきます」は3本）。選ぶ窓の札（`ytcp-entity-card`）は
  `video.videoId` を持つので、`related()` は ID で札を選ぶ。題で選ぶと先頭の別の回に付く（読み直しの `ok: false` で止まる）
- **YouTube の本人確認**（2026-10-21）: 上げる画面で「本人確認 — 続行するには、本人確認を行う必要があります」の窓が出て、
  「次へ」は Google のパスワードの画面だった。「別の方法」はパスキー・アカウント復元（再設定用のメール）だけで、スマホの
  確認（dp）は無かった。**こちらでは打たない・アカウント復元は選ばない。** あやとに遠隔デスクトップの ytstudio の Chrome で
  本人確認をしてもらった。窓が出たまま進めると、題だけ入って説明欄の改行・改変コンテンツの問いが入らず、動画も保存されない

## 1本目（2026-10-17）

北マケドニアの回の A を、この道具で出した（YouTube https://youtube.com/shorts/Do04EoViYdU ・TikTok の投稿 7697445174338751765）。
初めての手を回すときは、画面の写し（`~/shots/post/`）を持ち帰って見る。
