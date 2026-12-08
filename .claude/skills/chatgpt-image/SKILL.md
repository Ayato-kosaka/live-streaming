---
name: chatgpt-image
description: 絵の背景透過・描き直し・新しく描くを、手元の道具か ChatGPT（EC2 の Chrome）で行う。どちらを使うかの決め方、絵を渡して頼み・できた絵を持ち帰り・島に出せる形に整えるまで。島の住人・ステッカー・グッズの絵を触るときに使う。街のガイドの絵（表紙・エリア地図・料理・土産）を一括で描くのもここ（6）。遊ぶ島の絵（設定画・街の家・名所・木・小物）もここ（8）。トリガー語:「ガイドの絵」「街のガイドの絵を描く」「背景透過」「透過PNG」「白い地を抜く」「切り抜き」「絵を描き直す」「高解像度に」「ChatGPT で絵」「画像生成」「chatgpt-image」。
---

# 絵を作る・直す（背景透過から）

**ChatGPT の操作そのものは `chatgpt` スキル。** ここは絵の話だけ。

## 0. 決まっていること（#780）

| | 決め | 出どころ |
| --- | --- | --- |
| 背景透過 | **原則は手元で抜く**（`cutout.py`）。手元で抜いて汚れが目立つときだけ ChatGPT | D1 |
| 枚数 | **上限なし**（あやとの ChatGPT の枠を使ってよい） | D2 |
| 考える深さ | **画面の既定のまま**（2026-10 は Medium）。絵1枚に 1〜2分かかるが、出来を優先する | D3 |
| 会話の置き場 | プロジェクト「あやと島案内鳥」（`chatgpt.py` の `PROJECT`） | Q2 |

## 1. どちらで作るか

**ChatGPT は絵を描き直して返す。** 「絵は変えないで」と頼んでも描き直す（2026-10-12、🃏 で実測）:

| | 手元（`cutout.py`） | ChatGPT |
| --- | --- | --- |
| 元の画素 | **1画素も変わらない**（不透明部分の差 0） | 描き直される。寸法も変わる（1600×1200 → 1402×1122）。収まり・線の細部・色の濃さも少し変わる |
| 境目 | 1〜2px のなめらかな透け。白いにじみ 0 | きれい |
| 得意なもの | 白い地の上の、輪郭線のある絵 | 写真や模様の地・ぼやけた絵をくっきりさせる・大きくする・新しく描く |
| かかる時間 | 数秒 | 1〜2分（74〜99秒） |

**決め方:**

1. もう島で知られている絵（住人・グッズ・ステッカー）の背景を抜く → **手元**
2. 手元で抜いた結果を、紺と緑の上に置いて見る。**にじみ・まだら・ぼやけが目立つ**なら → ChatGPT
   （付箋の地球の絵がこれ。届いたのが 437×480 の JPEG で、にじみで旗も名所もぼやけていた。
   ChatGPT に描き直してもらうと 1254px でくっきりし、構図・旗・名所はほぼそのまま残った）
3. 地が白でない・輪郭線が無い・大きくしたい・新しく描く → ChatGPT

**描き直した絵は、元と並べて見比べてから出す。** 人物・旗・字が変わっていないかを目で見る。

## 2. 手元で抜く

```bash
python3 .claude/skills/chatgpt-image/cutout.py <入力> <出力.png>
# 外周の透明 100.0% / 全体の透明 65.6% / 不透明部分の元画素との差 最大 0 / 境目3px の白っぽい画素 0 / 19407
```

**numpy と scipy が要る。** この箱には最初から入っていないことがある
（`python/requirements.txt` には無い）。`ModuleNotFoundError` が出たら
`python3 -m pip install numpy scipy`。

**髪の長い絵は `--gaps` を付ける。** 素の塗りつぶしは**外と繋がった白**しか
抜かない。房が交差して閉じ込めた白い楔は残り、**縮めて眺めると髪の艶に見える**
ので気づかない（2026-10-18、住人1人で 38か所・17,709画素が残っていた）。

```bash
python3 .claude/skills/chatgpt-image/cutout.py <入力> <出力.png> --gaps
```

付けたら**必ず紺の上で原寸を見る**。体の白（帽子・エプロン・靴下・髪に付いた星・
リボンの白）を巻き込んでいないか。見分けは「囲いが髪色だけか」と「色味が無いか」で、
星やリボンの白は暖かい（赤 − 青 15以上）ので残る——実際に髪の星・リボンの白縞・
提灯の光の4か所を当てて、残ることを確かめてある。

- 出てくる4つの数で確かめる。**外周の透明が 95% 未満・元画素との差が 0 でない・白っぽい画素が境目の 1% を超える** なら、
  そのまま出さない
- JPEG のにじみが多い絵は `--tchroma 28`、小さい絵（500px 前後）は `--min-island 200` くらいに下げる
- 輪郭線の外に浮いた小さな描きこみ（離れ小島）は捨てる。残したいものが捨てられていたら `--min-island` を下げる
- 絵の内側の白（歯・目の光・飛行機の胴）は抜けない。外とつながった白（杖と体のすき間）は抜ける

## 3. ChatGPT で作る

EC2 を起こし（`ec2-chrome` 2）、道具を置く:

```bash
python3 .claude/skills/ec2-chrome/ec2.py put .claude/skills/chatgpt/chatgpt.py /home/ubuntu/cdp/chatgpt.py
python3 .claude/skills/ec2-chrome/ec2.py put .claude/skills/chatgpt-image/chatgpt_image.py /home/ubuntu/cdp/chatgpt_image.py
python3 .claude/skills/ec2-chrome/ec2.py put <手元の絵> /home/ubuntu/chatgpt/in.png
python3 .claude/skills/ec2-chrome/ec2.py put <頼みごとを書いたファイル> /home/ubuntu/chatgpt/q.txt
```

1〜2分かかるので、**裏で回す**（120秒を超えると Bash が裏に回す。`ec2-chrome` 4）:

```bash
python3 .claude/skills/ec2-chrome/ec2.py run <(echo 'cd /home/ubuntu/cdp && python3 chatgpt_image.py /home/ubuntu/chatgpt/q.txt /home/ubuntu/chatgpt/out "2026-10-13 背景透過：○○（住人の絵）" /home/ubuntu/chatgpt/in.png') 700
python3 .claude/skills/ec2-chrome/ec2.py get /home/ubuntu/chatgpt/out-0.png <手元>
```

3つ目の引数は**会話の題**（`chatgpt` スキル 0 の形）。**絵を保存してから**付け直す。プロジェクトの外を開いていたら送らずに止まる。
最後に JSON で `url`（会話の URL）・`title`・`seconds`・`send_tries`・`images` が出る。直しを頼むときは、その URL の続きに送る
（`chatgpt_image.py --more <url> <頼みごと> <書き出しの頭> [題]`）。採用・不採用が決まったら、題の括弧に書き足す。

**書き終わりは `chatgpt.wait_reply` の1か所で見る。自前で待たない。** 絵だけの返事（字が空）も、長い会話の続き（`--more`）も、
そこで終わりと分かる（`chatgpt` スキル 2「返事の終わり」）。2026-11-03 まで、長い会話の続きで絵だけの返事を頼むと900秒の
時間切れまで待ち、描く担当2人が「いちばん後ろの絵が替わって落ち着いたら」の回避をそれぞれ書いていた。同じ見分けを2か所に
持つと、画面が変わった日に片方だけ直って片方が待ち続ける。持ち帰るのは、送る前に無かった、いちばん後ろの問いより後ろの
描き終わった絵だけ（`images(t, before=…)`。続きの会話でも、前の絵を `out-0.png` にしない）。

**題の付け直しが落ちても、絵は保存される。** 標準エラーに `警告: 会話の題を付け直せなかった…` が1行出て、JSON に
`rename_error` が入る（2026-11-02 に、右上のボタンの名前が変わって付け直しが落ち、前の作り＝題が先だと**描けた絵が保存されずに終わった**）。
警告が出たら、`chatgpt` スキルの `fresh(url)` → `rename(t, 題)` で付け直しておく。

> `chatgpt_image.py` は、2026-10-13 にほかのセッションで使って通った（あやと）。
> 題の付け直し（`rename`）とプロジェクトの確かめ（`in_project`）は、そのあと足した。

### 何十枚も描かせるとき（2026-10-13、LINE スタンプ 72枚 #716 で測った）

- **1枚 1.5〜5分**（Medium、絵を2枚付けて）。2本並べて流しても1本あたりは遅くならなかった
- **断り・失敗は1割ほど出る**: 「画像生成でエラーが発生しました」（字だけの返事）と、8分待っても書き終わらないもの。
  **済んだものを飛ばす作り**にしておき、最後に同じものをもう一度流して埋める
- **`chatgpt.fresh()` はほかのタブを全部閉じる。** 同じ Chrome をほかのセッションが使っていると、お互いの返事待ちが
  `WebSocketConnectionClosedException` で落ちる。一括は**自分のタブだけを作って閉じる**（`Target.createTarget`）か、
  鍵（`chatgpt` スキルの1）を置いてから流す
- **EC2 の上で一括を流すときは、列 `chatgpt` の札を持つ:** `nohup /usr/local/sbin/ec2-queue hold chatgpt --who … --purpose … -- python3 …`
  （`ec2-chrome` 2.5）。札は一括の pid に付き、終われば消える。見張り（idle-stop）も `ec2.py stop` も札を見る。
  `chatgpt.py` の鍵（`/home/ubuntu/chatgpt/LOCK`）は `fresh()` が見るので、鍵も置いてよい（置いたら終わりに消す）
- **字は、元の大きさで1文字ずつ数えて突き合わせる**（`docs/island-misses.md` #249）。縮めた一覧で「眺める」と見落とす。
  72枚で見つかった崩れ: 長音「ー」が下にずれて「_」「、」に見える・頭に余計な「ー」が付く・
  最後の「イ」が小さい「ィ」になる・**縦書きで小さい「っ」が2つになる**（「ゆっっくり」。これは一覧で見落として申請まで出た）

### 頼みかた

- **残してほしいものを名指しする。** 「構図・人物・国旗・名所・色をできるだけそのままに」と書くと、旗も名所も残った
- **寸法は「長い辺 1024px 以上」と書く。** 返ってきたのは 1254×1254
- **「透過PNGで」と書く。** 書けば透過で返る（地球の絵・🃏 とも、外周は透明だった）
- **余白は頼まない。** 「余白をとって」と頼み直すと、かえって端が切れ、中身もまた描き直された。余白は手元で足す（下の 4）
- 頼みごとの中で `Claude` と名乗らない

## 4. 持ち帰った絵を整える

```bash
python3 .claude/skills/chatgpt-image/tidy.py <持ち帰った.png> <出力.png> [--square]
# 端に掛かっていた画素（上・下・左・右）[0, 241, 0, 0] → 1292×1292、見えている画素のうち完全に不透明 96.4%
```

- **中の透明度を 255 にそろえる。** ChatGPT の絵は中身が 254 で入ってくる。見た目は同じだが、
  「完全に不透明か」で数える道具がずれる
- **端に掛かっている画素があれば、余白を足す。** 地球の絵は、円の底がちょうど端（1254.2px）に接していた。
  円を当てはめて測ったら欠けは無く、余白を足すだけで直った。**欠けているかは、測ってから決める**

## 5. 出す前に見る

- **スタンプ・キャラクターの絵は、まず「スタンプとして成り立つか」を1枚ずつ見る**（`docs/island-misses.md` #250）。
  顔（両目と口）が見える／その人のキャラに見える／表情と場面がセリフの使われ方に合う／字が1文字ずつ合う（#249）。
  1つでも外れたら出さない。頼みごとには毎回「顔はこちら向きで、両目と口が見える」を入れる（直しの指示を足すと、
  ChatGPT は景色のほうを向いた後ろ姿で描いた）

- 紺（#282840）と緑（#6c6）の上に置いて、**縮めた全体**と**境目の4倍拡大**を Read で見る。白いふち・穴・ゴミの粒が無いこと
- 描き直した絵は、元と同じ大きさに並べて見る（人物・旗・字）
- 島に出す先ごとの手順は、それぞれのスキル・道具にある:
  - 住人の背景なし → `python/admin/characters_plain_swap.py`（`python/admin/plain_swap/README.md`）。そのあと SUZURI の住人グッズ（`suzuri` の characters.md）
  - あやとのステッカー → `site/content/goods.ts` の `STICKERS`（`file` は大きいまま、`art` は長い辺 480 の webp `quality=86`）

## 6. 街のガイドの絵を一括で描く（表紙・エリア地図・料理・土産）

道具は `guide_art.py`、街ごとに変わるのは**頼み書き** `guide/<国>/<街>.json` だけ（ソフィア・スコピエのを写して、
`scene`・地図の `prompt` と `areas`・品ごとの `desc`（英語）と `alt`（面に出す字）を書き換える）。字を入れない・トーン・
手本の1枚（ソフィアのショプスカ・サラダ／バラのオイル）を渡す、は道具が持つ。品の鍵は guidebook.json（無い街は面の TS）から読む。
**料理と土産に布を描かせない**（ナプキン・ハンカチ・テーブルクロス・敷物。あやと 2026-11-19「全部ハンカチ（布）が写っていて AI 生成っぽい」）。
道具が頼み文に `NOCLOTH` を入れ、手本の布巾も写させない。`desc` にも布を書かない（品そのものが布のときだけ、品として書く）。

```bash
G=.claude/skills/chatgpt-image/guide_art.py; C=bulgaria/sofia; W=<スクラッチ>/guide-art/$C   # 地図の下敷き（layout）は $W に置く
python3 $G $C plan                 # 品・id・頼む文の長さ・後回し（手本や下敷きが無い）を1行ずつ
python3 $G $C layout --work $W     # 地図の下敷き（OpenStreetMap の道・川・公園＋頼み書きの地区の色と目印の番号）を $W に作る
python3 $G $C run --work $W        # manifest に無い品だけ EC2 へ。済んだ品は EC2 が飛ばす。描き直しは頼み書きの v を上げて --only food:<鍵>
python3 $G $C status               # 待つのは send_later で（1件 1.5〜5分）。ポーリングしない
python3 $G $C fetch --work $W && python3 $G $C finalize --work $W && python3 $G $C sheet --work $W   # 新しい街は --with bulgaria/sofia でトーンを混ぜて見る
python3 $G $C check                # 頼み書きから manifest を作り直して、いまのと同じか（EC2 を使わない）
```

目安: EC2 は1枚1.5〜5分で、30品なら1.5〜2.5時間・断りが1割（2周目で埋まる。2026-11-15、ソフィア35品・スコピエ27品）。
こちらが読むのは各段の数行と見比べの絵2枚（`sheet-items.png`・`sheet-tone.png`）で、回すぶんは見込み1〜2万トークン。
頼み書き（2万字ほど）を書くのに見込み5〜8万トークン。手で回していたときは1人30万〜65万トークンだった。
見比べで違った品は `fix`（描写の前に足す注意）か `desc` を直し、`v` を上げて `run --only` で描き直す。
**`run` が「EC2 に前の絵が在る品」で止まったら、その品の `v` をもう1つ上げる**（manifest に載らなかった前の試し描きが同じ id で
EC2 に残っていると、一括は描かずに古い絵を返す。2026-11-18 のスコピエの地図 v10 がそれで、家と木のある前の型が返ってきた）。
見張りは `guide_art_selftest.py`（偽の EC2 で回す）。

**エリア地図（見どころマップ）は、地区の色と名前を絵に焼く**（#1262。画像検索に出るのは絵だけ）。字は ChatGPT に描かせず、
`finalize` がこちらの道具（`guide_layout.py`。面と同じ丸ゴシック）で焼く。頼み書きの `areas[].label` に札の行を書き、
位置（x・y）は描けた絵を見て決める（札が重なる・はみ出すときは `finalize` が止まる）。出す前に、絵を横 240px に縮めて地区名が読めるかを見る。
地区の名前の決めかたは `docs/guide-copy.md` 5章（日本語のガイドの字。作った呼び名を使わない）。

**表紙にも題を焼く**（#1228・`docs/island-misses.md` #332・#333。画像検索で水彩の絵だけが出て、誰も押さなかった）。頼み書きの頭に `title`
（`name` 街・`label` 観光ガイド・`catch` 面のキャッチと同じ字・`kicker` 国）、`cover` `cover_tall` に札の置き場 `title`（`x` `y` `anchor` `scale`）と
`file`（ソフィアは「ソフィア-観光ガイド」）。札は街の主役（大聖堂・像）を隠さない空・水・広場へ。`finalize` が焼く。焼く前の1枚は頼み書きの隣
（`<街>-cover-base.webp`・`<街>-cover-tall-base.webp`）に残るので、キャッチを変えた日は `finalize` だけで焼き直す。出す前に横 240px に縮めて街の名前が読めるかを見る。

**貼られたときの絵（og の 1200x630）と記事の構造化データの絵（16:9・4:3・1:1）は、字の無い表紙から切る**（`finalize` の `share_pics`。
`<街>-cover-1200x630.jpg`・`<街>-cover-16x9.jpg`…。英数字の名前）。Google は og:image と構造化データの絵に字の多い絵を避けるよう言っている
（#332 の決めごと3）。題を焼いた絵は面の表紙だけ。主役が切れる比は頼み書きの `cover.share.<形>` に `from`（`cover`／`cover_tall`）と `bias`。

**見どころマップには題の帯と目印の名前も焼く**（#332。画像検索の上位の地図の形）。頼み書きの `areamap.title`（`name` 街・`label`「見どころマップ」）と
`areamap.names[]`（`label` 行の並び・札の中心 `x` `y`。描けた絵を見て目印の絵の真下か脇へ）。**番号の点は足さない**。名前を焼くのは描いてある目印だけ。

## 7. 企画の面の絵を一括で描く（料理の100枚・表紙・地域の地図）

道具は `legend_art.py`、企画ごとに変わるのは**頼み書き** `legend/<企画>.json` だけ。品と描写は材料担当の注文書
（`python/data/legends/<企画>/art_order.json`）から読み、描き直しの `v`・`fix` は頼み書きに書く（材料担当の字は直さない）。
頼む文の型・EC2 の一括・持ち帰り・札の焼きかたは `guide_art.py` と `guide_layout.py` から借りる（街の絵の動きは変えない）。
置き場は `site/public/legends/<企画>/`（`dishes/<id>.webp`・`cover.webp`（題を焼いた）・`cover-base.webp`・
`cover-1200x630.jpg`・`map.webp`・`map-base.webp`・`manifest.json`。manifest の `job` `v` `prompt_sha` がどの頼みで描けたか）。

```bash
L=.claude/skills/chatgpt-image/legend_art.py; P=india-street-food; W=<スクラッチ>/legend-art
python3 $L $P layout --work $W     # 地図の下敷き（OpenStreetMap の海岸線と州の境界に、地域の色）
python3 $L $P kick --work $W       # ワンキック。manifest に無い品を全部 EC2 へ送り、札 chatgpt の下で EC2 の上だけで回す
python3 $L $P take --work $W --wait   # run_in_background で。終われば持ち帰り → 置き場に焼く → 番号つきの1枚（sheet-tone.png）
```

- **落ちても続きから。** EC2 の上の一括（`ec2-batch`）は、ChatGPT との接続が切れたら Chrome を落として繋ぎ直し、同じ品を
  3回まで試し直す。品ごとの試しは `--tries`（既定3）回まで。ログイン切れ・繋がらないままは止まって `STOP` に理由を書く。
  `take --wait` は一括が死んでいたら（EC2 の再起動など）`kick` し直す。もう一度 `kick` しても、同じ頼みで描けた品は描かない
- `take --wait` は 6600 秒（裏の待ちの2時間の手前）で 3 を返す。まだなら、もう一度 `take --wait` を裏に置く
- 描き直しは頼み書きの `dishes.<id>.v` を上げて `kick --only dish:<id> …`。見比べの写真つきの表は `sheet --work $W`
- ばらばらの段（`run`・`wait`・`fetch`・`finalize`・`sheet`）も残してある

- 料理は街のガイドと同じ手本（ソフィアのショプスカ・サラダ）を渡す。並べると街のガイドの料理と同じ卓・角度・光になる
- 表紙にあやとを描くなら、島に在るあやとの絵（`site/public/characters/ayato.webp`・`ayato-walk.webp`）を手本に渡す。
  手本は白い地に置いてから送る（透過のまま PNG に直すと、抜けたところが黒になる）。題は `finalize` が上の空に焼く
- 地図は、ChatGPT に描かせるのは海岸・地域の色・地域ごとの料理の小さな絵だけ。回る街の点・点線・地域と街の名前は
  `finalize` が緯度経度から焼く（点と名前がずれない）。札の位置は頼み書きの `map.labels` `map.cities` で、重なれば止まる

## 8. 遊ぶ島の絵を一括で描く（設定画・街の家・遊びの場所・名所・木・小物。#1650）

道具は `game_art.py`、島ごとに変わるのは**頼み書き** `game/<島>.json` だけ。品・寸法・縮尺の仲間（k）・足元の型・頼み文は
絵の目録（`assets.json`。頼み書きの `assets`）から読み、**目録の文は言い換えない**（STYLE ＋ NEGATIVE ＋（REFERENCE）＋ subject）。
頼み書きに書くのは、描き直しの版 `v`・足す一言 `fix`・設定画の切り抜きの箱 `box`・段ごとの参照画像と会話の分け方（目録の表 8）だけ。
EC2 の一括は `legend_art.py` の `ec2_batch` に乗り（繋ぎ直し・混雑の休み・STOP・札 `chatgpt`）、同じ会話で続けて描く品は
前の会話の URL の続きへ送る（1つの会話は8枚まで）。

```bash
A=.claude/skills/chatgpt-image/game_art.py; W=<スクラッチ>/art_work
python3 $A balkans plan --step 0 1 2                 # 品・頼み文の長さ・添える絵の数・会話・後回し
python3 $A balkans kick --work $W --step 0           # 段ごとに蹴る（段ぜんぶを一度に蹴らない。見てから次へ）
python3 $A balkans take --work $W --wait             # run_in_background で。持ち帰り → 焼く → 測る（A1・A6〜A9・A11・A12）
python3 $A balkans check --work $W --only <鍵> …     # 測り直し。紺と緑の見比べ（$W/compare-navy-green.png）
```

- 焼き: 透過で来なければ `cutout.py` で地を抜く（ChatGPT は透過で返すことが多く、地に alpha 1〜4 のざらつきが乗る。
  8 以下を地と数える。0 だけで数えると透過の絵を白抜きにかけ、黒い地ごと不透明にする）→ `tidy.py` の整え → 影を除いた物の背を h ÷ k px に縮める（拡大しない）→
  webp q85 → 足元を測る → `site/public/game/art.json` に `src` `w` `h` `anchor`。設定画は島に置かないので、作業箱に元の png と
  横 1200 の jpg だけ。描けたものの控え（job・v・会話の URL・測った数）は `game/<島>.drawn.json`
- 落ちたら頼み書きのその品の `v` を上げ（`fix` を足して）`kick --only <鍵>`。A4（字）・A5（旗・印）・戸口の向きは 100% で目で見る
- 見張りは `game_art_selftest.py`（偽の EC2・偽の ChatGPT。数秒）
