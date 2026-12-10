---
name: chatgpt
description: ChatGPT（chatgpt.com）を、EC2 のログイン済み Chrome から汎用に操作する土台。新しい会話を開く・問いを送る・書き終わりを待つ・返事を Markdown で読む・ファイルを渡す。絵を作る・絵を直す（背景透過など）は chatgpt-image がこの上に乗る。トリガー語:「ChatGPT」「チャッピー」「GPT に聞く」「chatgpt.com」「chatgpt」。
---

# ChatGPT を EC2 から操作する（汎用）

**先に `ec2-chrome` を読む。** ここはその上に乗る。道具は `chatgpt.py`（EC2 の `/home/ubuntu/cdp/chatgpt.py`）。

```
このセッション ──SSM──▶ EC2 ──CDP──▶ Chrome（~/cdp-chatgpt）──▶ chatgpt.com
```

## 0. 決まっていること（#780）

| | 決め | 理由 |
| --- | --- | --- |
| アカウント | **あやとの ChatGPT**（Plus）。ログインは `~/cdp-chatgpt` の Chrome に入っている。**複製し直さない**（5） | Q1: A |
| 会話の残し場所 | **専用のプロジェクト「あやと島案内鳥」**（`chatgpt.py` の `PROJECT`）に入れる。一時チャットは使わない。会話は消さない。**`chatgpt.com/` から始めない**（下） | Q2: C。あやとの履歴・メモリに島の作業を混ぜない。長い待ちのあとでも取りに戻れる |
| 会話の題 | **返事が来たら毎回付け直す**（`rename()`）。形は下 | あやと 2026-10-13「チャット名は毎回わかりやすく」 |
| 名乗り | ChatGPT への頼みごとの中で `Claude` と名乗らない（視聴者さんに出る字に混ざりうる） | `docs/island-standards.md` §17 |

### プロジェクトの外に作らない

**`fresh()` の既定はプロジェクト**（`PROJECT`）。`fresh("https://chatgpt.com/")` や、手で `chatgpt.com/` を開いて送ると、
あやとの履歴の本流に会話ができる（2026-10-13 に別のセッションがそうなった。あやとが見つけた）。
送る前に `in_project(t)` が True かを見る（`chatgpt.py ask` と `chatgpt_image.py` は見てから送る）。
外に作ってしまったら、会話の右上の「…」（2026-11-02 の名前は「Chat actions」）→「Move to project」→「あやと島案内鳥」で戻す。

### ほかのセッションと同じ時間に使わない（鍵）

ChatGPT の Chrome（`~/cdp-chatgpt`）は1つで、`fresh()` はほかのタブを全部閉じる。2つのセッションが
同じ時間に使うと、**お互いのタブを閉じ合う**（2026-10-13 12:54〜12:59 UTC、LINE スタンプのセッションと実際にそうなった）。

- **何回にも分けて使うとき**（一括・送ったら抜けて後で取りに来る・数十分かかる）は、始める前に鍵を置き、終わったら外す:

  ```bash
  python3 .claude/skills/ec2-chrome/ec2.py run <(echo 'cd /home/ubuntu/cdp && python3 chatgpt.py lock <セッション名> <用事>') 30
  # 送るスクリプトでは export CHATGPT_OWNER=<セッション名>（または fresh(owner=…)）
  python3 .claude/skills/ec2-chrome/ec2.py run <(echo 'cd /home/ubuntu/cdp && python3 chatgpt.py unlock <セッション名>') 30
  ```

- **`fresh()` は、ほかの人の鍵があればタブを閉じる前に止まる**（`Busy`）。止まったら待つ。誰が持っているかは `chatgpt.py who`
- `/home/ubuntu/stamp/RUNNING`（LINE スタンプの一括 #716 の置き場）も鍵として見る
- 4時間より古い鍵は、消し忘れとみなして数えない
- 1回の SSM で頼んで持ち帰りまで終わるもの（`chatgpt_image.py` 1本）は、鍵を置かなくてよい。`fresh()` が呼ぶ `up("chatgpt")` が、
  列 `chatgpt` の札をそのプロセスで取る（ほかの人が持っていれば空くまで待つ。`ec2-chrome` 2.5）。SSM のコマンドは同じ箱でも
  並んで走る（2026-10-24 に2本同時を見た）ので、守っているのは札。割り込まれるのは**コマンドとコマンドのあいだ**
- 何回にも分けるときは、鍵に加えて `ec2.py hold chatgpt --who … --purpose …` で札を持つと、ほかの道具（`up("chatgpt")` を呼ぶもの）も待つ
- 使い終わって EC2 を止めるときは、ほかのセッションが待っていないかを確かめてから（`ec2-chrome` 2）

### 会話の題

ChatGPT が自分で付ける題は「イラスト作成」「絵の描き直し依頼」ばかりで、あとから何の会話か分からない
（2026-10-13 にプロジェクトを見ると、38本のほとんどがそれだった）。**返事が来たら `rename(t, 題)` で付け直す。**

```
<日付> <用事>：<何を>（<どこで使うか・どうなったか>）
2026-10-12 背景透過：🃏 住人の絵（試し・手元版を採用）
2026-10-12 描き直し：地球をめぐるあやと（ステッカー・採用）
```

- 日付は頼んだ日（JST）。並べたときに順に並ぶ
- 用事は「背景透過」「描き直し」「新しく描く」「調べもの」など、動詞1つ
- 視聴者さんの名前・ハンドルは入れない（あやとの画面に並ぶだけだが、念のため）
- 採用・不採用が決まったら、括弧の中を書き足して付け直す

**付け直しで、その前後の大事な処理を巻き添えにしない。** 2026-11-02、右上のボタンの名前が「More」から
「Chat actions」に変わっていて付け直しが落ち、`chatgpt_image.py` が**描けた絵を保存せずに終わった**
（題を先に付け直していたため）。いまは:

- 道具の中では `rename_or_warn(t, 題)` を使う。落ちても止めず、`警告: 会話の題を付け直せなかった（2回）。<何がどう落ちたか> ／
  付けたかった題・いまの題・会話の URL` を標準エラーに**1行**出して先へ進む。戻り値は落ちた理由（通れば None）
- 絵は**保存してから**題を付け直す（保存が落ちても、題は付け直す）。`chatgpt.py ask` は付け直しが落ちても返事を出す
- 警告が出たら、その会話を `fresh(会話のURL)` で開き直して `rename` し直す。**黙って題無しのまま置かない**

## 1. 使いかた

最初に置く（`cdp.py` と一緒に）:

```bash
python3 .claude/skills/ec2-chrome/ec2.py put .claude/skills/ec2-chrome/cdp.py /home/ubuntu/cdp/cdp.py
python3 .claude/skills/ec2-chrome/ec2.py put .claude/skills/chatgpt/chatgpt.py /home/ubuntu/cdp/chatgpt.py
```

1往復だけなら、問いを**ファイルで**渡す（SSM のコマンドに日本語や引用符を直に入れると崩れる）:

```bash
python3 .claude/skills/ec2-chrome/ec2.py put /tmp/…/q.txt /home/ubuntu/chatgpt/q.txt
python3 .claude/skills/ec2-chrome/ec2.py run <(echo 'cd /home/ubuntu/cdp && python3 chatgpt.py ask /home/ubuntu/chatgpt/q.txt "2026-10-13 調べもの：○○"') 700
```

続けて何往復かするときは python で:

```python
from chatgpt import *
t = fresh()                 # タブを1枚だけ残して、プロジェクトの中の新しい会話を開く（既定が PROJECT）
print(logged_in(t), in_project(t))   # どちらかが False なら止まる（下の 3・上の 0）
a = ask(t, "……")            # 返事の本文（Markdown。絵だけの返事なら ""）。同じ t で続けて呼べば同じ会話の続き
rename(t, "2026-10-13 調べもの：○○")  # 返事が来たら毎回（上の 0）
print(turns(t))             # [(role, 本文, 書き終わったか), …]
print(where(t.url()))       # 会話の URL（…/g/g-p-…/c/…）。あとで fresh(url) で戻れる
```

| 関数 | 何をするか |
| --- | --- |
| `fresh(url)` | 新しいタブを作り、**ほかのタブは全部閉じて**から開く（前の send-command のタブは固まっていることがある＝`ec2-chrome` 4） |
| `mark(t)` / `send(t, text)` / `wait_reply(t, m)` / `ask(t, text)` | 送る前の会話の終わりを控える・送る・書き終わりを待つ・その3つ。**送る前に `m = mark(t)` を取って `wait_reply` に渡す**（前の呼び方＝送る前の往復の数も受ける）。字だけ・絵だけ・字と絵の両方の返事を、どれも終わりと分かる（2「返事の終わり」） |
| `turns(t)` | 会話を読む。返事は DOM から Markdown に戻す（コードブロック・表・箇条書き） |
| `busy(t)` | 書いている途中か |
| `logged_in(t)` / `in_project(t)` | ログインしているか・プロジェクトの中か |
| `lock(名前, 用事)` / `unlock(名前)` / `holder()` | 鍵を置く・外す・いま誰が持っているか（上の「鍵」） |
| `rename(t, 題)` | 会話の題を付け直す（右上の「Chat actions」→「Rename」→「Chat title」→「Save」）。落ちたら例外 |
| `rename_or_warn(t, 題)` | 同じことを2回まで試し、落ちたら警告を1行出して先へ進む（上の 0「会話の題」） |
| `ask_once(問い, 題, url=PROJECT)` | `chatgpt.py ask` の中身。開いて1往復して題を付け直し、返事を返す |
| `attach(t, [EC2のパス])` | ファイルを入力欄に付ける（無いパスは先に弾く） |
| `images(t, before=m)` / `save_image(t, src, out)` | いちばん後ろの問いより後ろの、描き終わった絵を並べる（`before` を渡すと送る前からあった絵も外す）・ページの中から取ってファイルに書く（絵を作るのは `chatgpt-image`） |

## 2. 画面のつくり（2026-10-12 に見たもの）

**class では探さない。** 2026-10 の画面は class が stylex の乱数（`x1gnnqk1 x9f619 …`）で、
出し直しのたびに変わる。aria-label と data-* 属性で探す。

**ただし aria-label も変わる**（右上の「More」が 2026-11-02 に「Chat actions」になり、題の付け直しが落ちた）。
押すものを名前1つで決め打ちしない。**知っている名前で探し、当たらなければ形（どこにあって何をするボタンか）で探す。**
押したあとは、開いたもの（メニューの項目・ダイアログの欄）で当たりかを確かめる。

**ログインの有無で、画面のつくりが別物になる。** `chatgpt.py` は両方を読む。

| もの | ログイン（ふだんはこちら） | 未ログイン |
| --- | --- | --- |
| 入力欄 | `div.ProseMirror[contenteditable=true]`（aria-label「Ask ChatGPT」／プロジェクトでは「New chat in …」） | `textarea[name=prompt]` |
| 送る | `button[aria-label="Send"]` | `button[aria-label="Send message"]` |
| 1往復 | `div[data-talvt-turn-state="in_progress"→"complete"]` | `li[data-message-role]`。書き終わると `data-message-complete` |
| 問い | `[data-user-message-bubble]` | 「You said:」の見出しを外した `li` |
| 返事 | `h4[data-conversation-role=assistant]` の次の箱 | `section[aria-label="DIL content"]` |
| 書いている途中 | **止めるボタンが出ないことがある**。箱が `in_progress` | `button[aria-label="Stop generating"]` |
| 作った絵 | `[data-testid=generated-image-gallery] img`（alt「Generated image N」、src は `blob:`） | 作れない |
| ファイルを渡す | `input[type=file][aria-label="Attach files"]`。同じ form に絵だけの口が3つ並ぶ（Take a photo など。どれも `accept=image/*…`）。名前で当たらなければ、`accept` の無い口 | 渡せない |
| 右上のメニュー | `main header` の `button[aria-haspopup=menu]`。aria-label は **2026-10「More」→ 2026-11-02「Chat actions」**。名前（`MENU_LABELS`）で当たらなければ形（`MENU_SHAPE`）で探し、開いた中に目当ての項目（「Rename」など）があるかで確かめる。**項目の名前は innerText の1行目**で比べる（2026-11-23 から押す鍵の字が2行目に付く: `"Rename\nR"`。前方一致にはしない） | — |
| 題を付け直す | 「Rename」で出るダイアログの `input[aria-label="Chat title"]`（無ければ、送る（submit）ボタンのあるダイアログのただ1つの字の欄）→「Save」（無ければ submit）。**2026-11-29 からはダイアログが出ず、会話の頭の題がその場で `main header input[aria-label="Chat title"]` に替わる**（保存のボタンは無く Enter で決まる）。`rename()` は両方を拾う | — |

- **会話を読む印も、名前1つで決め打ちしない**（2026-11-02、`data-message-author-role` が無くなって `turns()` が空を返し、
  `wait_reply` が時間切れまで待った）。`turns()` は名前（`data-talvt-turn-state`・`data-message-author-role`・
  `li[data-message-role]`）で探し、どれも当たらなければ**形で拾う**: 会話の中の読み上げ用の見出し（`h4.sr-only`
  「You said:」「ChatGPT said:」）の次の箱が本文。役は見出しか先祖の属性（値が user / assistant）、無ければ見出しの字から。
  書き終わったかは、1往復の箱の状態が無ければ「止めるボタンが出ていないか」で見て、`wait_reply` は**返事の字が
  1回ぶん落ち着いて、空でない**（絵なら絵が出た）ことも待つ。確かめ方: ページの中で名前を消し続ける
  （`Page.addScriptToEvaluateOnNewDocument` で MutationObserver を入れる）と、直す前の `turns()` は `[]`、
  直したものは同じ中身を返し、`ask()` が 10 秒で返事を返した（2026-11-02）
- **返事の終わりは、絵だけの返事（字が空）も読む**（下の「返事の終わり」）
- **`innerText` で読まない。** コードブロックの囲い（```）が落ち、言語名の札（`python`）が
  本文の1行に混ざる。`turns()` が DOM を Markdown に戻している
- **画面の字をまるごと出さない。** ログインした画面のサイドバーには、あやとの会話の題が並んでいる。
  調べるときも `main` の中か、ボタンの aria-label だけを出す
- **送るボタンは「入力欄と同じ form の中で、見えているもの」を押す。** `document.querySelector` で
  最初の1つを取ると、見えていない別の「Send」を押して何も送られない
- **絵を付けた直後の1回目の「送る」は、黙って無視されることがある**（2回に2回。ボタンは押せる見た目のまま）。
  `send()` は入力欄が空になるまで押し直し、何回目で通ったかを返す
- **送りそこねた問いは下書きとして残る。** 開き直しても戻ってくるので、`send()` は入れる前に入力欄を空にする
- **別の会話へ移るときは `fresh(url)`。同じタブで `t.go(url)` しない。** 会話をまたぐとタブの中身が
  別のプロセスに替わり、CDP の接続が切れる（`socket is already closed`。2026-10-13 に一覧を回して踏んだ）
- 中の API（`/backend-api/…`）は、ページの中の `fetch` でも **Bearer の札が要る**（cookie だけだと 401）。
  画面の操作で足りるうちは叩かない

### 返事の終わり（字だけ・絵だけ・字と絵。2026-11-03）

**送る前に `m = mark(t)`、送ったら `wait_reply(t, m)`。** 待つ道具は `chatgpt.py` のこの1か所だけ
（`chatgpt_image.py` もここで待つ）。2026-11-03 まで、絵だけの返事を長い会話の続きで頼むと900秒の時間切れまで待ち、
描く担当2人が「いちばん後ろの絵が替わって落ち着いたら終わり」の回避をそれぞれ自前で書いていた。

**返事は、往復の数ではなく「いちばん後ろの問いより後ろ」で探す。** 長い会話は画面の外の往復を外す。
2026-11-03 に続きの会話を数えると、`turns()` の数は いちばん下で 10・上へ送って 12・下へ戻して 8 で、
「送る前の往復の数より後ろ」は、送ったあとも空のままになりうる（時間切れの2回は、どちらもその長い会話の続きだった。
新しい会話では前の作りでも、絵が出たところで終わりと読めていた）。自分の問いかは、いちばん後ろの問いの字が
送る前と違うかで見る（同じ問いを送り直したときだけ、往復の数か、その後ろの返事の字が変わったかで見る）。

**終わり**は、止めるボタンも、1往復の箱の `in_progress` も、問いより後ろの読み込みの箱（`[data-testid*=loading]`・
`[aria-busy=true]`・`[role=progressbar]`）も無いときの、次のどちらか:

| 返事 | 終わりと読む形 |
| --- | --- |
| 字（字と絵の両方を含む） | 字が空でなく、書き終わりの印があり、前の見回りと同じ。絵もあれば、下の形で描き終わっている |
| 絵だけ（字が空） | 送る前に無かった絵（alt「Generated image」）が問いより後ろにあり、どれも読み込み済み（256px 以上）で、ぼかし（絵か先祖の `filter`・`backdrop-filter` の blur、重なった覆い）も `aria-busy` も無く、**3秒おきの見回りで3回続けて（6秒）識別と大きさが同じ** |

**描いている途中で終わりにしない根拠**（2026-11-03、本物で「白地に青い丸」を頼んで画面を2秒ごとに控えた。Medium）:
送って 5〜26秒のあいだ、返事には絵の img が無く、`[data-testid=image-gen-loading-game-board]`（canvas の遊び）と
「Creating image 13%」→「Sketching it out 37%」→「Making the first draft 53%」が出て、止めるボタン「Stop」と
`in_progress` も出ていた。34秒で一度に絵（1536×1024・ぼかし無し）に替わり、止めるボタンと `in_progress` が消えた。
このとき下絵は img で出なかったが、ぼんやりした下絵を img で出す画面に替わっても、ぼかしのある絵は数えない。
印の名前がまた変わって3つとも読めなくなったときの最後の守りが「3回続けて同じ」。

- **読み直した直後は、絵が出るまで数秒「Loading images…」だけになる**（`span[role=status]`。2〜8秒）。
  読み上げ用の知らせ（`role=status`）は本文に入れない（字の返事と読まないため）
- 読み直すのは、返事に45秒なにも変わりが無いときだけ（4）。描いているあいだは「13%」などの進みの字が変わるので読み直さない
- 返事の絵の識別は src（blob: は読み直すと変わる）。送る前からあった絵は、識別が送る前と同じか、問いより前に居るので外れる。
  `images(t, before=m)` も同じ見分けで、続きの会話でも新しい絵だけを返す
- 本物で確かめた（2026-11-03、直した版。どれも時間切れ無し）: 字だけの問い（`chatgpt.py ask`）は 26.5秒で「47」。
  絵だけの頼み（`chatgpt_image.py`・新しい会話）は送る前から保存まで 31.6秒（開くところから 43.4秒）。同じ会話の続きで
  もう1枚（赤い丸）は 47.9秒（60.1秒）で、持ち帰ったのは新しい赤い丸の1枚だけ
- 見張りは `wait_reply_selftest.py`（手元の Chromium に偽の画面を出し、本物の `chatgpt.py` を当てる。名前を剥がした画面・
  ぼかした下絵・読み込みの遊び・続きの会話・長い会話・前の呼び方の7本と、守りを1つずつ外した対照。4分ほど）。
  回し役（`python/selftest_runner.py`）は `.claude/skills/chatgpt` を降りないので、**待ちかたを触ったら手で回す**。
  要るのは `/opt/pw-browsers` の Chromium（か `$CHROME`）と `websocket-client`

## 3. ログイン

- **ログインしているかは `logged_in(t)` で見る**（未ログインの画面は「Log in」のボタンを出す）。
  cookie を中身で調べに行かない（`ec2-chrome` 3）
- **ログインしていなくても、文字の問いには答えが返る**（2026-10-12 に実測。2〜7秒）。ただし
  **絵を作る・ファイルを渡す・会話を残す はできない**（画面に「Log in to … create images and upload files」）。
  未ログインの会話（`chatgpt.com/uc/…`）は、タブを閉じると戻れない（開き直すと `/` に飛ぶ）
- 切れたら**こちらからログインしに行かない。** issue であやとに頼む（`/ask-ayato`）。頼む前に `up("chatgpt", "https://chatgpt.com/")`
  で窓を開いておき、「Chrome リモートデスクトップで入ると見える、chatgpt.com を開いた窓でログインして」と書く
  （そのログインは `~/cdp-chatgpt` に入り、以後そのまま使える。既定のプロファイルからの複製は要らない）。
  `google_login.py` で「Continue with Google」を押す形は使わない——あやとの ChatGPT が Google で
  作ったものでなければ別のアカウントができてしまうのと、Google のログインを使う Chrome を増やすと
  まとめて切れた前例があるため（#768）

## 4. 待ちかた（返事が止まって見えるとき・インスタンスを止めるか）

**タブの上の返事は、途中で止まって見えることがある。** ログインして考える型（Medium など）で頼むと、
サーバーでは書き終わっているのに、タブは「Thinking」のまま7分動かなかった（2026-10-12。あやとの画面には届いていた）。
`wait_reply()` は、返事に **45秒なにも変わりが無ければページを読み直して**確かめる（前は変わっていても45秒ごとに読み直していた。
動いているあいだに読み直しても得が無く、読み直すたびに絵の識別（blob:）が変わるので、2026-11-03 から「止まって見えるときだけ」）。読み直しても返事は消えない
（ログインして、ふつうの会話かプロジェクトで頼んだとき。未ログインの会話は読み直すと消える）。

**返事を待つあいだ、EC2 は止めない。** 止めて得になるのは待ちが1時間を超えるときだけ。

| 待つもの | 長さ（実測） | EC2 |
| --- | --- | --- |
| 文字の返事（未ログイン） | 2〜7秒 | 止めない |
| 絵1枚（ログイン・Medium） | 74〜99秒 | 止めない |
| Deep research など | 数十分になりうる | 止めない。ただし SSM を握ったまま待たない（下） |
| **人の返事**（あやとのログイン・ヒアリング） | 分からない | **止める**（`ec2-chrome` 2） |

- t3.medium は1時間 約8円。30分待っても4円。起こし直しは**箱が立つまで1〜2分 + Chrome の起動 +
  SSM が繋がるまで**かかり、`/tmp` も消える。数分〜数十分の待ちで止めると、時間を払って何も浮かない
- **SSM のコマンドを握ったまま長く待たない。** 同じ箱への send-command は1本ずつしか流れない
  （`ec2-chrome` 4）。長い返事は「送ったら、いったん抜ける」→「あとで `fresh(会話のURL)` で開き直して
  `turns()` を読む」にする

## 5. ログインを消さない

- **あやとが「ログインした」と言ったら、複製し直す前に、いま開いている窓がログインしているかを先に見る。**
  2026-10-12 に、あやとがこちらの窓（`~/cdp-chatgpt`）でログインしたあと、こちらが既定のプロファイルから
  複製し直して、そのログインを消した。あやとにもう一度ログインしてもらうことになった
- 閉じるときは `down("chatgpt")`（セッションを書き戻させる）。pkill だけにしない
