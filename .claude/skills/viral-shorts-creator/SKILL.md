---
name: viral-shorts-creator
description: 配信アーカイブの URL から、初見の人が止まって最後まで見る縦型ショート（YouTube Shorts / TikTok、60秒未満、本人の一人称の台本を AI の声が読む）を企画・制作し、あやとに2回見せて「出して」と言われた案を出し、数字から次の企画を直す。取り込み（Actions）→ 見どころ → 企画3案 → 企画を見せる → 本編集 → 完成を見せる → 投稿 → 数字 → 改善。トリガー語:「viral-shorts-creator」「ショートを作って」「この配信をショートに」「企画3案」「バズるショート」。
---

# 配信アーカイブから、ショートを作る

```
/viral-shorts-creator <YouTube の URL>
```

**仕組みと「なぜそうしたか」は `docs/shorts.md`。** ここは手順と判断の基準。
親の issue は #907。段ごとの issue と、あやとに聞いて決まったこと（#908 声・#909 BGM・#911 投稿）はそこから引く。

## 0. 先に知っておくこと（2026-10-15 に実測）

- **あやとの指摘は、帳面 `references/ayato_feedback.md` に1か所に集めてある。通しで読まない。原稿を書く人が読むのは `references/writer_sheet.md` の30行だけで、当たったときに `references/rules_table.md` から項目を引き、完成を見せる前にその4章を上から当てる**（決定の記録 0147）。
  指摘1つ＝1項目で、決まり（する／しない）・直す前 → 直した後・どこで当てるかを持つ。あやとの返事を受けたら、**直すより先に**そこへ足す（下の 5）。
  あやと（2026-10-21）「私の毎回の指摘は以後繰り返さないようナレッジ溜まる仕組みは用意してね」。足し忘れは毎日 `shorts_feedback_watch.yml` が数え、あれば issue を立てる
- **この箱からは YouTube・TikTok・fish.audio に届かない。** YouTube を落とすのは Actions（`shorts_ingest.yml`）
- **リポジトリは公開。** 途中の結果（フレーム・文字起こし）は暗号化して作業枝に置き、手元で復号して読む。平文をリポジトリに書かない
- **あやとが出してと言った案を、そのまま出す。** 言葉は issue の返事でもチャットでもよく、書きかたは問わない（`A`・`全部`・`Aは今出して`）。書き直しを頼まない。読みかたに迷ったら1回だけ確かめる。機械の関所は置かない（`docs/island-misses.md` #283）
- **取り込みはいつ push してもよい。** 毎晩の取り込み（同じ `YOUTUBE_COOKIES` を使う）が動いていれば、取り込みの道具が Actions の中で終わるまで待つ（最長60分。`tools/shorts/ingest/gate.py`）。時刻を見て push を遅らせない。Actions のログの `判定:` の行で、待ったかどうかが分かる
- **やってはいけない:** `YOUTUBE_COOKIES` を書き換える（書き換えてよいのは、ログアウトした Cookie を運営が EC2 の Chrome から取り直して入れるときだけ。`docs/shorts.md` 5章）／あやとが企画を決める前に本編集をする（決まるのは issue の返事かチャット）／あやとが出してと言う前に投稿する／あやとの返事を AI が代わりに書く／台帳 `posted.json` が止めたのに、投稿先を見ないで `--again` で出し直す

## 1. 段と、どこまで終わったかの見分け

| 段 | やること | 終わった印 | 手引き |
| --- | --- | --- | --- |
| 1 取り込み | **1次の原稿には待たない**（段2・3は `streams/` から）。原稿が使う区間だけを `clips`・`zoom` で作業枝に push → Actions → 復号。回まるごとの `archive` は `streams/` に字幕の無い回だけ | `shorts/.work/<id>/<mode>/manifest.json` が ok、手元に区間の mp4・コマ | `tools/shorts/ingest/README.md`・`references/planning.md` 0 |
| 2 見どころ | `streams/` の議事録・字幕・チャットから候補を8本以上。コマでの確かめは段4と並べる | 候補の表（時刻・前後の文脈・根拠・採点） | `references/highlight_rubric.md` |
| 3 企画 | 体験の違う3案（どの案にも土台 → 山 → 結末 → 問い）。**作文（`brief.py writer` の1枚。30行＋題の型＋見本＋使う区間の字幕・2万字以内）→ `lint.py` の ✕ 0 → 何も知らない視聴者役（`brief.py viewer`。ストレス1以上の行が残れば作文者が直す・2回まで）→ 事実の確かめ役（`brief.py fact`）✕ 0 → 記録を渡さない読み手2人（`readers.py`）** → main が初見で読む。急ぐ指示でも関所は飛ばさない | `shorts/videos/<id>/p1/plan.md`（視聴者役の最後の点・事実の確かめの結果つき） | `references/planning.md`・`references/script_writing.md` 7 |
| 4 企画を見せる | まとめ役が参考の台本と並べて見る人として読んでから、制作 issue に plan.md を出す（**1次レビューは原稿だけ**）→ あやとが作る案を言うのを待つ。待つあいだは別の段（取り込み・調べ）を進める。**絵コンテ（ポンチ絵）は、あやとが指示するまで作らない**（帳面 F-066）。画の確かめ（写っているか・3秒未満・カクつき）は本編集の段でやる。チャットで決まったら待たない | あやとの返事、またはチャットで決まったことの書き置き。**返事は直す前に帳面に足した** | この手引きの 5 |
| 5 本編集 | **担当には `tools/shorts/script/brief.py edit --episode <回> --pattern <案> --about "…" --scratch <scratch> -o <scratch>/brief_edit.md` の1枚のパスだけを渡す**（その回の原稿と素材の表・帳面の画・音・投稿の項目・企画の節のどこを読むか・声から下見までの道具の呼び出しの形。頼む文は `references/editor_prompt.md`）。**手引きの全文・道具のソースは渡さない。** 担当は素材（`clips`）と声（Fish Audio）を並べて取り、編集指示書を組んで YouTube・TikTok 共通の1本を Actions で書き出す（声の倍率は 1.4 まで。上限で読ませても60秒に入らない原稿は、`build_edit.py` が組む段で止まって字を何%減らすかを出すので、原稿の字を減らす）（**書き出しは1本に下書き3・本番2まで。`remote.py up` が止める。上限に来たら残った ✕ の表をまとめ役へ返す**。帳面 F-085）→ 機械の検査 → **画の関所**（画は原稿より先に作る素材の棚 `tools/shorts/footage/shelf.py` から選ぶ。書き出しは編集を知らない `tools/shorts/qa/picture_critic.py` がフック・本編を100点で付け、80・70 に届かなければ見せない。#1690・帳面 F-116） | mp4 と `edit_<案>.json`、`check.py` が顔以外すべて合格（`sharpness`・`hook_picture` を含む）、画の関所が通った（`gate.txt`） | 担当: `references/editor_prompt.md` の1枚／まとめ役: `references/production.md` |
| 6 完成を見せる | `tools/shorts/preview/put.py up` でプレビューチャンネルに置き（7日で見られなくなる）、下見の URL と案ごとの投稿文を1つのコメントにまとめて制作 issue に出す | 出す案を言ったあやとの言葉（issue の返事かチャット。`B`・`全部` など）。指摘があれば直す前に帳面に足した | `tools/shorts/preview/README.md`・この手引きの 5 |
| 7 投稿 | **先に島の記事（無ければ書く）→ ショートの説明に記事の URL → 予約（本編の説明への記事の URL は、毎晩の `yt_desc.py` が入れる。手で足さない）→ 記事の台本にショートの URL（公開の時刻つき。面は公開の翌晩から出る）**（#1453。双方向のリンク。`tools/shorts/post/README.md`「島の記事と双方向にリンクする」）。出してと言われた案だけ、EC2 の Chrome から出す。**承認は、issue ならあやとのコメントの URL（`--approval`）、チャットなら会話の記録の人の手で送った行（`--approval-chat --chat-quote "<原文の一部>"`）。チャットで決まった案を issue に書き直してもらわない**（2026-12-17。帳面 F-002）。YouTube は非公開で上げる → 関連動画（元のアーカイブ）→ サムネイル → 公開、TikTok は投稿文・カバー。台帳 `posted.json` が同じ動画（sha256）を同じ場所へ2回出すのを止める | 記事が本番に在り、ショートと本編の説明に記事の URL が入っている。予約を一覧で読み直し、媒体ごとの URL と予約の時刻を制作 issue に書いて閉じ、台帳の変わりをコミットした（公開のあとの確かめはしない。帳面 F-069） | `tools/shorts/post/README.md`・`references/production.md` 1 |
| 8 数字・改善 | 毎週月曜に `shorts_metrics.py collect` → `ship` で先週の数字を入れる（週の1枚は `shorts_weekly.yml` が出す）。**作り方の勝ち負けは4週に1回、14本ずつ、一度に1つ**（決定の記録 0147）。途中は `shorts_metrics.py by-head --ec2` が「まだ決めない」と出す。投稿の `yt-draft` に `--post-json` を付けると、出した案が台帳の `head` に残る（無いと比べに入らない） | 週の1枚に先週の本が並んでいる。決める日に、続ける・替える・差なしを書いた | `docs/shorts.md` 6章・`references/playbook.md` |

**落ちた段だけをやり直す。** 段の出力が揃っていれば、前の段は回し直さない。

**作り方（題・原稿の組み立て・画の選び方・編集の形）を変えたら、見本1本によいと言われるまで2本目に入らない**（MG-10・帳面 F-125・決定の記録 0140）。
道具が止める（`brief.py` の writer・edit、`remote.py up`）。ふだんは何も打たなくてよい。

```bash
python3 tools/sample_gate/sample_gate.py status        # いまの作り方と、返事を待っている見本
python3 tools/sample_gate/sample_gate.py change shorts --id <英数字の名前> --what "<何を変えたか>" --sample <見本の videoId>
python3 tools/sample_gate/sample_gate.py approve shorts --said "<あやとの言葉の原文の一部>"   # 完成した見本への返事。issue なら --where <URL>
```

- 毎日の1本は、返事を待つあいだも前の作り方で作る（`--method <前の名前>` を付ける。止まったときの字に出る）。
  紙がもう新しい作り方に書き換わっていれば `brief.py` が止め、前の紙に戻した置き場の作り方を出す
- 台帳 `tools/sample_gate/methods.json` は、その作業と一緒にコミットする

## 2. 取り込み

### 視聴者さんの頼み（島の付箋）

どの回を作るかの頼みは、島の付箋（テーマ `shorts-idea`）に来る。「この回のこのあたりをショートに」と、配信のリンクつきで貼られる。

- **読むのは Actions の「付箋を読む」（`stickies_pull.yml`）。EC2 を起こして curl しない。** この箱から島には届かないが、Actions からは届く。依頼（`{"theme": "shorts-idea", "limit": 300, "pubkey": …}`）を作業枝の `shorts/stickies/<名前>.json` に push → 暗号文が `shorts/.work/stickies/shorts-idea/` に届く → `python3 tools/shorts/stickies/read.py --key <秘密鍵> --ref FETCH_HEAD` で手元に表を出す。手順は `tools/shorts/stickies/README.md`
- **依頼を `shorts/requests/` に置かない。** そこは取り込み（`shorts_ingest.yml`）が見ている
- **視聴者さんの名前は、どこにも出さない。** issue・コミット・企画・台本・投稿文のどれにも。本文もそのまま写さず、「どの回の、どのあたりか」を自分の言葉で書く。リンクは動画IDと時刻だけにする（`si=` は共有した人を指す。`read.py` は落として出す）

### 配信の材料

```bash
# 鍵はセッションごとに作る（秘密鍵はスクラッチパッドから出さない）
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out <scratch>/keys/ref_private.pem
openssl pkey -in <scratch>/keys/ref_private.pem -pubout -out <scratch>/keys/ref_public.pem
```

依頼ファイルの形・mode（`archive` / `reference` / `zoom` / `channel`）・復号のしかたは `tools/shorts/ingest/README.md`。
master からは `workflow_dispatch` でも回せる。

**取り込みを使う担当を何人も並べるときは、依頼文に「push の前に `shorts_ingest` の run に queued / waiting / pending が無いのを確かめる」を必ず入れる。**同じ枝の取り込みの枠は「走っている1本＋待っている1本」までで、3本目の push が待っていた run を取り消す（`tools/shorts/ingest/README.md`。2026-10-29、イギリスの4本を5人で並べて、参考調査の push がエディンバラの zoom を消した）。

**文字は2系統を突き合わせて読む。** whisper は固有名詞に強く、自動字幕は数字と英単語に強かった（実測: 「SIM」を whisper は「新聞」と書いた）。

配信チャットは BigQuery（`youtube_chat.chat_messages`、配信開始 `videos.actual_start_time` からの秒）。**出来事の 15〜35秒あと**に付く。
視聴者さんの名前はチャットから読まない・どこにも書かない。

### あやとの旅の写真と動画（週1回の共有リンク）

あやとが毎週渡す Google フォトの共有リンクの写真と動画は、**全部ショートの素材にしてよい**（あやと 2026-12-02。#1551）。
取り込むのはカードの担当（`/import-ayatojima-cards` の W章）。ショートの担当は**目録だけを読む**:
`git show origin/claude/card-import-inbox:shorts/footage/<回>.md`（1行1素材。撮った時刻・長さ・縦横・何が写っているか）。
中身は非公開の置き場 `gs://live-streaming-d3cac-shorts-preview/uploads/<回>/`（30日で消える）にあり、書き出しの Actions の中で読む。
**元の動画・顔の写る画をリポジトリに置かない**（`docs/card-import.md` 7章）。

**週の共有アルバムに無い画は、まず登録済みのあやと島カードから探す**（あやと 2026-12-02 #1551）。一覧は誰でも読める `GET https://live-streaming-d3cac.web.app/island-api/nordic/photos`（日ごと。メモの無い日は `site/content/stays.ts` と `streams/` の議事録で居た所を当て、画を見て確かめる）。カードにも無ければ、その画だけ送ってもらうよう回の issue に1行書く。

## 3. 見どころ（いちばん大事な段）

`references/highlight_rubric.md` に従う。要点だけ:

- **チャットの山＝初見に刺さる、ではない。** 北マケドニアの回の最大の山は登録者1900人のお祝い（常連向け）だった
- **前後の文脈（原因と結末）を必ず確かめる。** 結末の無いハプニングは面白くならない
- **依頼文の説明を信じない。元動画で確かめる。** 北マケドニアの回は「国境を越える」と説明されていたが、アーカイブに国境越えは入っていなかった
- 外の事実（建物の由来・値段・歴史）は出典を付ける。チャットの「〜らしい」は事実ではない
- 1候補に、元動画の区間・冒頭に置ける画の時刻・根拠（字幕の時刻・見たコマ・チャット）を付ける

コマを切り出す・並べる道具: `tools/shorts/plan/frame_at.py`（指定の秒の1コマ）、`tools/shorts/plan/mont.py`（並べて1枚に）

**刺し素材（コードで描く差し込み）: `tools/shorts/hookmap/`。** 国の地図に街の位置を出して寄り、その日の道のりを線で伸ばすアニメーションを、回ごとの `hookmap.json`（街・場所・絵・時間）から mp4 にして、`build_edit.py --clips` で行の画として使う。
街を回る回のフックは必ずこれ（帳面 F-060）。場所や道のりを見せると伝わる回なら、ほかの行でも使う。あやと（2026-10-31）「刺し素材すごく良い！これからも必要に応じて使えるようにしたい」。手本はリーズ `shorts/videos/S5yf_Ir50xU/p3/hookmap.json`

## 4. 企画3案

`references/planning.md` に従う。要点だけ:

- **題材は、先週出した最後の回（`posted.json`）の次のアーカイブから配信の日の順に。山場が配信に映っている話だけ**（山場の画と声の時刻を先に書く。あやと 2026-12-25。帳面 F-126）
- **回の中のどの話で作るかは、あやとの仮の題と、制作 issue に残る前の週の頼みから読む。迷ったら、書く前に制作 issue に1行で合わせる**（「この回は◯◯の話で書きます」。あやと 2026-12-18 #1669「認識ズレてます」。帳面 F-120）。**題は名乗り（肩書き）で始め、選び直しても名乗りは残す。入り方は2案を1本おきに比べている最中で、`brief.py writer` が台帳の順番で割り当てた1つで3案とも書く（候補と期間は `tools/shorts/script/persona_ab.json`。週にまとめて書くときは `--head <id>` で回す）。2026-12-18 16:41Z より前に決まった「無帰国二年ライバー」の題は、見てもらった字のまま**（帳面 F-119。lint の T-HEAD。あやと 2026-12-21「ここはABテストで良い文言を探りたい」）
- **書く前に「誰に向けてか」（ペルソナ3つ: 海外ハプニング／海外旅の情報／海外グルメ）と「基本線」（その回で実際にした行動の流れ5〜7行）を書き、山と情報はそこへ散らす。ハプニングの無い回は「〜してみた！」でよく、起きていない山を作らない**（あやと 2026-11-26 #1446。帳面 F-099・`references/planning.md` 0.55）
- 3案は**視聴体験が違う**もの（ハプニング／グルメ／日本との違い／発見／クイズ など、素材に合わせる）。
  **ただし話の強みは案ごとに分けない。どの案にも「土台（なぜ応援したくなるか）→ 山 → 結末 → 問い」を全部持たせる**
  （体験で割って、土台を C・山を A に分けたら、どれも弱くなった。`references/planning.md` 1.5、`docs/island-misses.md` #287）
- **1次レビューは原稿だけ。絵コンテ（ポンチ絵）は、あやとが指示するまで作らない**（あやと 2026-11-04「次回からこっちが指示するまでポンチ絵なくして良いよ」。帳面 F-066。作るときはコマにその行の原稿を必ず入れる。`references/planning.md` 5）
- **0秒目にいちばんの画と、1行で言い切ったタイトル。4〜8秒に2つ目の山。** あやとの過去ショートは4〜8秒で離れていた（`references/playbook.md` の H1）
- 0秒目の画は原稿の1行目の画のまま決めない。`tools/shorts/plan/hook.py` で素材から候補3つを測って並べ、その動画の答え（オチ）を先に見せる画を選ぶ（`references/production.md` 3）
- 見る人の頭に「？」を残さない。話の前提が見る人の常識と食い違うところは、先に前提をそろえてから違いを見せる（`references/script_writing.md` 0.7）
- **原稿の流れ（2026-11-26 #1457、帳面 F-100・F-101）**: 作文 → lint → 視聴者役 → 事実の確かめ役 → 読み手2人。頼む文はどれもリポジトリの固定のファイル（`references/writer_sheet.md`・`writer_pairs.md`・`viewer_critic_prompt.md`・`fact_check_prompt.md`・`reader_prompt.md`。`--method base-2026-12` の回だけ `writer_prompt.md`）で、変えるのはチケットで
  1. **作文**: `python3 tools/shorts/script/brief.py writer --video <id> --range <区間> --about "<誰に向けてか・基本線>" -o <scratch>/brief.md` の1枚だけを `claude -p` に渡す（頼む文・見本3,000字・材料8,000字・合わせて2万字を道具が数え、越えたら止まる。材料が多ければ `--spec`・`--plan` で使う区間に切る。チャットの本文は入れない。F-048）。返った原稿を `script.txt`（1行目は題の札をそのまま読む）と `spec.json`（`persona`・`baseline`・`title_card`・**`titles`**（題の3案。`type`・`title`・`why`。推す1案が `title_card`。lint の T-TRIO。F-122）・**`head`**（割り当てられた肩書きの言い方の id。lint の T-HEAD。F-119）・**`shape`**（回の型。配信アーカイブを本人の声で語る回は「配信」）・**`story`**（話の形。答えは人・自分・物か・途中の失敗の数。F-121）・`rows` の line・why・visual（作文者は画を選ばない。「確認中」。F-123）・orig_voice・**`kind`**（題・出来事・引っ張り・数・前置き・説明・反応・味・締め）・**`turn`**（o・c・oc・-））に置く。`shape`・`kind`・`turn`・`story` が無いと lint が ✕ にする（L-SHAPE・L-KIND・L-STORY。F-052・F-093・F-121）。本編集でカットの種類を書くときは `cut_kind`（footage・card・island…）で、行の `kind` とは別の欄
  2. **lint**: `python3 tools/shorts/script/lint.py shorts/videos/<id>/<版>/script.txt` の ✕ 0。**✕ を「あやとの指定だから」で外せるのは、あやと本人の言葉がその決まりを名指しで外しているときだけ**（`docs/island-misses.md` #305）
  3. **視聴者役**: `brief.py viewer <script.txt> -o <scratch>/viewer.md` の1枚（題の札・行・画の短い説明だけ）を `claude -p` に渡す。1行ずつ「ここまでの話」「この行が来る訳」とストレス0〜3が返る。**ストレス1以上の行が残れば作文者が直し、もう1回だけ回す（上限2回）。** 2回で残ったら、行ではなく、何の話かの1文から書き直すか、別の出来事に選び直す（`references/script_writing.md` 7.3）
  4. **事実の確かめ役**: `brief.py fact <script.txt> --video <id> -o <scratch>/fact.md` の1枚（原稿の行と根拠の時刻の字幕）。起きたか・言ったか・順番・呼び名の ✕ が0になるまで直す
  5. **読み手2人**: `python3 tools/shorts/script/readers.py <script.txt> --core "<何の話か>" --tone 良い --out <scratch>/readers`（題と原稿の行だけを、別々の2人に渡して返事を並べる。Agent では頼まない）。受け取った話・向きが狙いと違えば書き直す（7.45）
  - 前の批評役（`critic.py` → `critic_gate.py`。帳面のカードと字幕を読む）は、初見のつまずき（前提・唐突）に気づけなかったので流れから外した
- **原稿は `references/writer_sheet.md` の30行で書く。`script_writing.md` は、直しかたに迷ったときに引く。** あやとが自分の言葉（関西弁）で喋る一人称の台本を AI の声が読む。
  事実1行→反応1行を2〜3秒ごと、終わりは回に合わせる（帳面 F-091）。外の語り手の説明口調（「あやとは〜」「本人いわく」）は使わない（`docs/island-misses.md` #275）
- **配信の文字起こしは材料。** 字幕の文を起きた順につなげて行にしない（F-050）。残すのは本人の擬音・口ぐせ・味の言い方・ツッコミで、文の形は見る人に向けて組み直す。
  原稿は1行ずつ根拠の時刻を持つ。言い切れないことは「〜とも」にする
- **原稿はあやとに先に見せてから声を作る**（声の無料枠は月 8,000 クレジットで、作り直すほど減る）
- 尺は行の間を含めて毎秒6.7字前後で見積もり（声を速める倍率の上限 1.4 で読んだ実測。60秒未満なら 390字・26行前後まで）、声を作ったら実物の長さで測り直す。**上限を越える原稿は、倍率ではなく字を減らす**（`script_writing.md` 6、`docs/island-misses.md` #285）

作る順: 原稿（plan.md。題の3案（`lint.py <script.txt> --titles` の節をそのまま）・1行ずつ根拠）を書いて出す → あやとの返事 → 本編集（画は原稿のあと、`production.md` 3 の順で選ぶ。F-123）。絵コンテは、あやとが指示したときだけ（F-066）。

```bash
python3 tools/shorts/plan/storyboard.py <spec_A.json> <復号した材料/videoId> <出力>   # 表と絵コンテの絵（コマの下に秒・元動画の時刻・原稿）
python3 tools/shorts/plan/assemble.py <本体.md> <出力> <spec の接頭辞> shorts/videos/<videoId>/p1   # 3案の本体に表と絵を差し込むとき
```

spec の still は `H:MM:SS`（その回）か `videoId@H:MM:SS`（同じ置き場に復号したほかの回）。前提を画で埋めるのに、ほかの回の画を混ぜられる。
行の秒は、声を様式の上限の倍率で読んだ速さ（毎秒6.8字）で割り付ける。字を読ませたい行は `crop`（0〜1 の比の箱）で寄せる。

## 5. あやとに見せる（企画と完成）

見せるのは2回——企画（3案）と、完成動画。どちらも制作 issue に出して、あやとが「出して」と言った案を作る・出す。

1. 制作 issue を立てる（札 `shorts`）。題は「【ショート制作】<回の名前>（<videoId>）」
2. plan.md の中身をそのままコメントに貼る（絵は raw.githubusercontent.com のコミット固定の URL）。頭に付ける印は無い。題は3案（◎ が推す1案と根拠）を並べ、あやとが別の案を選んだら題の札と1行目をその字に替える（F-122）。
   **1次は原稿だけで出す。** 絵コンテ（コマに原稿入り）は、あやとが指示したときだけ作り、同じ issue に別のコメントで足す（F-066）
3. 札 `待ち-あやと` を付け、`call_ayato.yml`（`kind=判断`。今日出す回だけ `due` に今日の日付）で通知する（`ask-ayato` スキル。**自分のアカウントの @ は飛ばない**）
4. **あやとが決めるまで本編集に進まない。** 決まるのは issue の返事かチャット。**返事はあやとの言葉をそのまま読む**（`A`・`全部`・`Aがいい`・`Aは今出して`、ひとこと付きでも、あとで書き足してあっても同じ）。チャットで決まったら、issue に「あやと（日付・チャット）: …」と書き残して進む——**issue で書き直してもらわない**。読みかたに迷ったときだけ、1回確かめる。待つあいだは別の段（取り込み・調べ）を進める
5. **返事を受けたら、直すより先に帳面（`references/ayato_feedback.md`）に足す。** 指摘は「指摘」の節に1項目（同じ決まりを前にも言われていたら、
   新しい ID を作らずその項目の「言われた」に1行）。承認・時刻・素材などは「指摘ではないコメント」に URL を1行。チャットで受けた指摘も同じで、
   issue に「あやと（日付・チャット）: …」と書き置きを残し、その URL を出どころにする。足したら、字で拾えるか（`tools/shorts/script/lint.py` の規則に
   できるか）を見て、できるなら規則・帳面の `lint:<規則>`・`lint_selftest.py` の例を一緒に足す。形は `python3 tools/shorts/feedback/ledger.py --check`。
   足し忘れたコメントは、毎日 `tools/shorts/feedback/watch.py` が数えて issue（`待ち-システム`）を立てる
6. 直してほしいと言われたら、直して次の版（p2）として出し直す
7. 完成動画も同じ形で見せる。`tools/shorts/preview/put.py up` で下見の URL を作り（7日で見られなくなる）、案ごとの URL と投稿文を1つのコメントにまとめる。URL は issue に貼ってよい（あやと 2026-10-16）。あやとが「B」「A C」「全部」のように言った案を出す。出す時刻・順番の指示（「Bは14時に」）もそのまま守る（その場で予約するか、その時刻に起きる仕掛けを置く。帳面 F-017）
8. **投稿の担当は、出す前にあやと本人の言葉を読んで、出す案を確かめる。** 読むのは issue のあやとのコメントか、チャットのあやとの言葉（書き置きはその写しで、原文は会話の記録）。こちらが書いたコメント（提出・書き置き）を、あやとの返事として数えない。
   道具（`post.py` の send・yt-draft・yt-publish・tt-post・ig-post）に渡す承認は、issue なら `--approval <コメントの URL>`、チャットなら `--approval-chat --chat-quote "<あやとの言葉の原文の一部>"`
   （会話の記録の人の手で送った行だけを数え、その行を台帳に残す。行を探すのは `preflight.py find`）。**チャットで決まったことを、道具のために issue へ書き直してもらわない**（あやと 2026-12-17「このチケットに出してって書かないと進まない不具合、いい加減直してくださいよ」。帳面 F-002・F-003）。
   書き置きは帳面の出どころとして残す。どの案・いつ出すかを読むのは担当で、道具は字の中身を読まない。出したら媒体ごとの URL を制作 issue に書く（手順と台帳は `tools/shorts/post/README.md`）
9. **制作 issue では、出す案のほかの問い（声・BGM の選択など）を混ぜない。** 別の issue で聞く——同じ issue の `B` がどの問いへの返事か、読み分けられなくなる

## 6. 学びの置き場

- **あやとの指摘: `references/ayato_feedback.md`**（指摘1つ＝1項目。決まり・直す前 → 直した後・当てる場所つき）。分類ごとの一覧は
  `python3 tools/shorts/feedback/ledger.py`。原稿の機械の検査は `tools/shorts/script/lint.py`（規則は帳面の ID を持つ）
- **あやとの指摘を受けたら、帳面に足すのと同じ PR で機械の関所を足す。2回目からは人の目だけにしない**（2026-11-27）。
  「言われた」が2行以上か「絶対」の項目は、当てる場所にコードに在る名前（`lint:<規則>`・`check:<検査>`・`brief:<札>`・`post:<関所>`）を持つ。
  機械が当否を決められない項目（承認の読みかた・進めかた・好みの選択）は、担当が埋める欄や止まる段を関所にし、`- **機械にできない理由:**` を書く。
  `python3 tools/shorts/feedback/ledger.py --check` が名前をコードから引いて確かめ、まだ持たない項目は控え `tools/shorts/feedback/unguarded.txt`
  に在るものだけ通す（減ることしか許さない。直したら行を消す）。作業枝への push でも `shorts_selftest.yml` が回し、毎日 `shorts_feedback_watch.yml` が数える
- **頼む1枚（`tools/shorts/script/brief.py`）は、上限を越えたら渡さない。** 作文者・本編集・事実の確かめ役 2万字・視聴者役 6,000字・読み手 2,000字・批評役 5万字と、
  固定の頼む文（`references/*_prompt.md`・`writer_pairs.md`）のファイルごとの上限。止まったら、出た節ごとの字数の大きい所から削る（上限は上げない。変えるときはチケットで）
- 動画ごとの制作記録: `shorts/videos/<videoId>/`（企画・原稿・絵コンテ・編集指示書・投稿の URL・確かめる仮説）
- **作り方の学び（本編集〜完成を見せるまで）: `references/production.md`。直しが出るたびに、決めたことと人の目の検査の表に足す**
- **参考の見た目と音（書体・大きさ・位置・縁・色・動き・BGM の差）: `references/style_reference.md`。参考を渡されたら、台本だけでなくここも測ってから作る**（`docs/island-misses.md` #278）
- 仮説とベストプラクティス: `references/playbook.md`。**複数の動画で支持されたものだけを上げる。** 矛盾したら規則のほうを疑う
- 参考ショートの分析（日付つきの記録。あとから直さない）: `references/reference_shorts_2026-10.md`
