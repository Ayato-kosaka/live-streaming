# 画面を撮って確かめる道具

Playwright はこのフォルダの `node_modules` にある（リポジトリ直下には無い）。
**必ずこのフォルダから実行すること。**

## 並列で作業するとき

複数人（複数エージェント）が同時に開発サーバーを立てると、ポートを奪い合って
「スマホ幅なのにPC表示になる」といった、見えづらい壊れ方をする。
**担当ごとに別のポートを使うこと。**

```bash
# 開発サーバー（担当ごとに違う番号にする）
cd "$(git rev-parse --show-toplevel)/site"
PORT=3011 npx next dev -p 3011

# 撮る側にも同じ番号を渡す
cd ../tools/sprites
PORT=3011 node island.mjs
PORT=3011 node page.mjs /nordic /tmp/shots/x.png 390 1200 0
```

`pkill -f "next dev"` は**使わないこと**。他の人のサーバーまで落ちる。
自分のポートだけ落とすなら:

```bash
pkill -f "next dev -p 3011"
```

## 何を撮る道具か

| ファイル | 何をする |
| --- | --- |
| `page.mjs <パス> <出力> [幅] [高さ] [スクロール]` | 好きなページを1枚 |
| `island.mjs` | 島の寄り・引きと fps |
| `gameposter.mjs` | 遊ぶ島の**止まった1枚**（`site/public/game/poster/<島>-phone.webp` / `-wide.webp`）と控え（`site/components/game/cover.gen.ts`）を、描き手に描かせて焼き直す。最初の画面はこの絵と入口のリンクだけで、描き手はあとから届く（`components/game/GameIsland.tsx`）。島の定義・道・地面・絵を変えたときと、名所が新しく建ったときに回す。**描き手（`scene.ts`）の描き方だけを変えたとき（影の色・雪・縁の太さなど）は見張りが鳴らないので、忘れずに回す**（1分ほど。書き出しは要らない）。`node tools/sprites/gameposter.mjs`（焼いたものが新しいかだけ見るなら `--check`） |
| `cover_look.mjs` | トップページの表紙の**最初の1枚と、描いたあと**を重ねて、島の違い・位置のずれ・名札のずれ・入れ替わりの途中の瞬きを数える部品。巡回（`game_tour.mjs` の `cover`）が使う |
| `bandfit.mjs "<1行>" …` | 島の上の字の帯（`.play-band`）に、1行が**390 幅で何行で入るか**を本物の `game.css` と書体で描いて測る。判定は `site/selftest/tutorial_words_selftest.mjs`（案内は2行・知らせは3行まで）。字数では見ない（文節で折るので、入る字数は 16〜20字で揺れる） |
| `gamecheck-contract.mjs` | 島のゲーム機能の作り直し（0053）の**包みのあいだの口**が切れていないか。`FAR_BOOT` が外の名前を読まない閉じた関数か（圧縮のあとも同じ答え）と、いまの島が起きて `__gameScene` の段・倍率・`data-view` の合わせ・時計の受け口・入口9つが答えるか。表1枚。`SPORT=<ポート> node tools/sprites/gamecheck-contract.mjs`（`--boot` で FAR_BOOT だけ）。各包みの検査は `gamecheck-<A〜D>.mjs` |
| `gamecheck-owner.mjs` | 島のゲーム機能の**オーナーの言葉を1行ずつ**（「？」・建設の図鑑・物の前後・着せ替えの家・市場とおつかいの字・熟練・ジュエル・歩く段の全画面と送り・HUD の絵・降り立つ位置・おつかいの絵・ペット・畑・野菜・管理の面・NPC・ほかの人・例外とはみ出しと空の枠）。390×844 と 1280×800 で測り、通る／落ちる／未実装／一部の表（JSON と Markdown）を `OUT` に出す。並行の包みの印の名前は頭の `MARK` 1か所（`MARK_JSON` で差し替え）。`SPORT=<ポート> OUT=<置き場> node tools/sprites/gamecheck-owner.mjs` |
| `walkwait.mjs` | 表紙の「島を歩く」を押してから、歩く画面の最初の絵が出るまで（じゅんび中の札・暗転の幕・歩く画面・描き終わり）を、回線と CPU を絞った 390×844 で測る。表紙を開いてすぐ押す人と、少し眺めてから押す人（先読みが効く側）を分けて中央値を出す。ビルドした面に対して回す。`SPORT=<ポート> RUNS=3 WAIT=0,6000 node tools/sprites/walkwait.mjs` |
| `gamecheck-walkers.mjs` | 近景で、いまログインしているほかの人が歩いて見えるか（`components/game/walkers.ts`・G-102〜G-104）。見本の口の2つのタブ（`?gamemock=1&walkas=<絵>`）で、互いに見える・歩くと相手の画面で動く・止まった印が届く・全景へ戻ると消える、を 390×844 と 1280×800 で表1枚。住人と同じ人が島に1人だけ描かれるか（本人の画面の近景・全景、ほかの人の画面で歩いて見えるあいだ・話し終わった直後・離れたあと。G-102・0073）も数える（`ONLY=twins` でそこだけ。直す前の書き出しに当てる対照に使う）。キャラクターの絵は置き場の控え（`public/review/c`）で答える。`SPORT=<ポート> node tools/sprites/gamecheck-walkers.mjs [撮った画の置き場]` |
| `game_tour.mjs` | 島のくらし（Ver.4）の**受入の巡回**。先頭の台本（場面・動画の配列）どおりに、スマホ（iPhone 13 縦）と PC（1280×800）×新規・既存の利用者で、場面ごとの PNG・動画（降りてからのチュートリアル・地区間の移動・メニューの開閉）・`index.json`・一覧の1枚（`contact.png`）・`summary.md` を `out/game_tour/` に出す。口は本物の Ver.4 の中身（`functions/src/game/v4/`）を手元の記憶の DB で動かして受ける。重いので Actions の `game_tour.yml` で回す。手元なら書き出しを配って `ORIGIN=http://127.0.0.1:<ポート> node tools/sprites/game_tour.mjs`。0/2 |
| `og.mjs` | 分かち合うときに出る絵（`site/public/og.png`、1200×630）を撮り直す。**顔を先に落としてから**（`avatars.py` / `chars.py`）。終わりに `ogcheck.py` を呼ぶ |
| `ogcheck.py` | その絵が**ちゃんと島に見えるか**を画素で（海・陸・ひろがり・のっぺり・色の種類）。島をかこむ水は青とはかぎらない（内陸の島は湖の翡翠）。縦のつなぎ目も見る。対照14枚。0/1/2 |
| `ogframe.mjs` | その絵の枠に、**島をどれだけの大きさで置くか**の計算だけ。`og.mjs` から切り出してある——あちらは開くだけでブラウザを起こすので、毎 PR で当てられない |
| `ogframe_selftest.mjs` | 置き方を両側から挟む（弱めると丸い島が枠を埋めず、強めると縦に細い島が動く）。ブラウザ不要。0/1/2 |
| `talk.mjs` | 住人に話しかける流れ |
| `nmap.mjs` | 北欧のルート地図だけ |
| `align.mjs` | 建物の絵と当たり判定のズレ。ズレていたら終了コード1 |
| `crawl.mjs` | 書き出した全ページの h1・JSエラー・横あふれ・リンク切れ |
| `noemoji.mjs` | 書き出したHTMLに絵文字が残っていないか |
| `acref.py` | どうぶつの森の公式スクショを `/tmp/acref` に落とす |
| `mefootpage.mjs <ポート>` | `/me` の一覧の**足元**だけの見本を組む（ログインが要る面を静的に見るため） |
| `mefoot.mjs` | その見本を 360 / 390 で撮って、足元の高さ・中黒・横あふれ・押しどころを測る |
| `mefield.mjs` | 同じ見本の**書く欄**を1つずつ。字・地・枠・押しどころの高さ・横あふれ |

`crawl.mjs` と `noemoji.mjs` は開発サーバーではなく**書き出したもの**を見る。

```bash
cd "$(git rev-parse --show-toplevel)/site"
NEXT_DIST_DIR=.next-verify npx next build
(nohup python3 -m http.server 4331 --directory .next-verify > /dev/null 2>&1 &)
cd ../tools/sprites && SPORT=4331 node crawl.mjs
```

## ログインが要る面（`/me` `/me/desk`）の足元を見る

`/me` は入っている人にしか中身が出ないので、本番をそのまま開けない。
**書き出した `me.html` の器をそのまま使い**、中の紙だけを部品の JSX から写した
markup に差し替えて撮る。頭の `<link rel=stylesheet>` は触らないので、
**本番と同じ CSS が同じ順で当たる。**

```bash
tools/build.sh 3200
node tools/sprites/mefootpage.mjs 3200
(nohup python3 -m http.server 4200 --directory site/.next-3200 > /dev/null 2>&1 &)
TAG=after node tools/sprites/mefoot.mjs        # /tmp/mefoot/after/
```

欄（`<input>` `<select>` `<textarea>`）が島の見た目から外れていないかは `mefield.mjs`。
**素の欄は白い箱とシステムの字で出る**ので、そこを機械で捕まえる。

```bash
SPORT=4200 TAG=after node tools/sprites/mefield.mjs   # /tmp/mefield/after/
python3 tools/sprites/inkpx.py after _mefield          # 欄の中の字の濃さ
```

`inkpx.mjs` は文字ノードを辿るので、**閉じた `<select>` の中身と placeholder を
測れない**（箱が 0x0、そもそも文字ノードでない）。`mefield.mjs` が欄そのものを
1箱として撮って `inkpx.py` に渡す。

`CHIP=1 node tools/sprites/mefootpage.mjs 3200` で足元に `.chip` を混ぜて組める。
**足元は札を入れない場所**なので、混ぜても同じ絵になるのが正しい
（`site/app/me/me.css` の `.mp-note-foot > span.chip`）。混ぜた絵と混ぜない絵を
画素で比べて、1画素でも違えば決めごとが効いていない。

字の濃さは `inkpx.mjs` にそのまま渡せる。

```bash
PORT=4200 PAGES=/mefoot.html TAG=mefoot360 W=360 DPR=3 node tools/sprites/inkpx.mjs
python3 tools/sprites/inkpx.py mefoot360 _mefoot
```

## スプライトを焼く（**もう使わない。** いまの絵は `.claude/skills/chatgpt-image/sprite_art.py`。決定の記録 0166）

`bake.mjs` は止めてある（焼くと、描いた絵を前の角ばった部品で上書きする）。

**焼く前に、元の素材と three を落とす。** どちらも `.gitignore` に入っていて
clone にも worktree にも無い（`tools/sprites/models/` と `tools/sprites/vendor/`）。
`.gitignore` は「README.md の手順で取得する」と書いているのに、**その手順が
どこにも無かった**（2026-10-13 に書いた。無いあいだは、絵を1枚足すだけで
行き止まりになる）。

```bash
cd tools/sprites
# three（r155 以降なら動く。実際に焼いて確かめたのは 0.168.0）
mkdir -p vendor/jsm/loaders vendor/jsm/utils
V=0.168.0
curl -sS -o vendor/three.module.js            "https://unpkg.com/three@$V/build/three.module.js"
curl -sS -o vendor/jsm/loaders/GLTFLoader.js  "https://unpkg.com/three@$V/examples/jsm/loaders/GLTFLoader.js"
curl -sS -o vendor/jsm/utils/BufferGeometryUtils.js \
  "https://unpkg.com/three@$V/examples/jsm/utils/BufferGeometryUtils.js"

# Kenney のキット5つ（CC0）。zip の在りかは各ページの中に書いてある
#   https://kenney.nl/assets/{nature-kit,holiday-kit,fantasy-town-kit,food-kit,mini-characters}
#   curl -sS "https://kenney.nl/assets/nature-kit" | grep -oE 'https://[^\x27]*\.zip'
# 置き場（`manifest.mjs` の NK / HK / BK / CK / FK と同じ。表は kits.json の dest）
#   models/gltf/       ← nature-kit の「GLTF format」
#   models/holiday/    ← holiday-kit の「GLB format」
#   models/            ← fantasy-town-kit の「GLB format」（町の建物・屋台）
#   models/characters/ ← mini-characters の「GLB format」
#   models/food/       ← food-kit の「GLB format」
```

上の手順は `bash fetchkits.sh food-kit [nature-kit …]` に1本にしてある（three も一緒に落とす）。

**kenney.nl がページを断ったら（2026-11-12 から GitHub のランナーにも 403。#1351）、
`fetchkits.sh` は控えた写しから取る。** 出口や名乗りを替えて取り直しには行かない。
写しは CC0 のまま再配布されている2か所（`kits.json` の `mirrors`。commit で版を止めてある）で、
`kits.json` の `files` に、2か所で全部一致した sha256 を控えてある（`kitmirror.py` が1点ずつ確かめ、
合わなければ置かずに止まる）。控えたのは Food Kit 2.0 / Holiday Kit 2.0 / Fantasy Town Kit 2.0 /
Mini Characters 1.0 / Nature Kit 2.1 の形式のフォルダぜんぶ（使っていない部品も入れてある。
新しい料理は、まだ使っていない部品から選ぶので）。見張りは `kitmirror_selftest.py`。

- **町の建物は Fantasy Town Kit。** 以前ここに `building-kit` と書いていたが、あちらは別のキットで
  部品の名前が違う（`wall-window-small.glb` などが無いのはそのため。版が新しくなったのではなかった）
- **テクスチャを持つキットは置き場を分ける。** Fantasy Town Kit と Mini Characters はどちらも
  `Textures/colormap.png` を読むので、同じ `models/` に置くと後に置いたほうの色で両方が焼ける。
  住人は `models/characters/` に分けた。`fetchkits.sh` は、別のキットの colormap を上書きしそうなら止まる
- **町の建物は、キット自身のではなく Kenney 共通の色見本（Mini Characters と同じ）で焼く。**
  いまの町の絵19枚は、同じ置き場で取り合っていた頃にこの色見本で焼かれ、`render.html` の色相帯
  （green=壁・blue=柱・neutral=屋根）もそれに合わせてある。キット自身の色見本で焼くと屋根が
  塗り替わらない（`hut-home` で物の差 28.1。共通の色見本なら19枚とも「同じ」。2026-11-21 に測った）。
  `kits.json` の `borrow` に書いてあり、zip から取った回も写しから取った回も `kitmirror.py borrow` が置く

### 作業箱から届かないときは、Actions で焼く

**この作業箱からは kenney.nl に届かない**（プロキシで 000/403。迂回しない）。
写しには届くので手元でも `fetchkits.sh` は通るが、焼くのは重いので、ふつうは `.github/workflows/bake_sprites.yml` が、ランナーで素材を落として焼き、
**焼けた絵と寸法表（`sprites.json`・`heroWide.json`）だけ**を起こした枝にコミットして戻す。
起こしかたはどちらも1手:

```bash
# 作業枝（claude/…）から。bake-request.json を書いて push すると走る
#   names = 焼いてコミットする絵 / check = 見比べに焼くだけの絵（コミットしない）
cat tools/sprites/bake-request.json   # {"why": "…", "names": ["food-cheese-cut"], "check": ["food-pepper"]}
git add tools/sprites/bake-request.json && git commit -m "…" && git push

# master に入ったあとは、ボタンでも
gh workflow run bake_sprites.yml --ref <claude/…> -f names=food-cheese-cut
```

終わると github-actions[bot] のコミットが枝に積まれるので、`git pull --rebase` で受け取る。
主役（`recipes.ts` などの `icon`）なら `hero/` の2枚もいっしょに焼ける。

- **名前はぴったり当てる**（`EXACT=1`）。手元の `bake.mjs` は「名前の一部」で絞るので、
  `food-cheese` が `food-cheese-cut` や `food-burger-cheese` まで拾って、頼んでいない絵を
  いまのキットで焼き直してしまう
- **`check` の絵は別の置き場に焼き、いまの絵と画素で比べる**（`bakecheck.py`）。
  色が抜けていたら止めてコミットしない（`Textures/` が置けていない）。形や色が違うだけなら
  止めずに「違う」と出す——キットの版が違う、という知らせなので、出た絵を自分で見る。
  比べるのは**接地影を除いた物そのもの**。影の薄い裾は焼く箱で数px動く
  （作業箱で焼いた `food-pepper` 320x173 が、ランナーでは 320x177）ので、外枠で比べると
  形も色も同じなのに「違う」と出る
- **並べた絵はログに base64 で出る。** この箱からは artifact もログの zip も落とせない
  （blob の宛先で 403）。`mcp__github__get_job_logs`（`return_content: true`）で読んで
  ファイルに置き、`python3 bakecheck.py unsheet <ログ> /tmp/sheet.png` で絵に戻す
- 焼くのに使ったキットの zip の在りか（＝版）は、run の要約に残る。写しから取った回は「HTTP 403。写しから Food Kit (2.0)」と残る

**zip の `Textures/` も一緒に置く。無いと、焼いた絵が色を失う。**
food-kit の glb は色を持っておらず、`Textures/colormap.png` の1枚を全員で
共有している（`models/food/Textures/colormap.png`）。これが欠けていても
**焼くほうは何も言わずに通る**ので、まっ白な料理の絵が焼ける
（2026-10-17 に人参がそうなった。まっ白な人参が `hero/` に入りかけた）。
`node bake.mjs /tmp/bake-test food-pepper` で**色の付いているはずの絵を1枚**
焼いて、オレンジに出るかを先に見る。

**manifest の部品は、ぜんぶ `kits.json` の控えに在る**（`kitmirror_selftest.py` の [4] が
`bakeplan.mjs --parts` で数えて見ている）。以前「building-kit が新しくなって
`wall-window-small.glb` がもう無い」と書いていたのは、別のキット（Building Kit）を
落としていたから。Fantasy Town Kit 2.0 には在り、`legend-kazbegi` の礼拝堂も焼ける。

焼けることの確かめは、**すでに在る絵を1枚、別の場所へ焼いて見比べる**のが早い
（`legend-newyear-24h` は箱と円盤だけなのでキットが要らない）。

```bash
cd tools/sprites
(nohup python3 -m http.server 8904 > /dev/null 2>&1 &)
node bake.mjs /tmp/bake-test legend-newyear-24h   # 1枚だけ焼いて見比べる
node bake.mjs && python3 meta.py                  # ぜんぶ焼く
```

**1枚だけ足すときも `meta.py` まで通す。** webp に直して
`site/content/sprites.json` に寸法を書くのがあちらで、通さないと画面に出ない。
図鑑の主役（`recipes.ts` / `legends.ts` / `streamTypes.ts` の `icon`）は
`hero/` にも要る——`bake.mjs` がその2枚を焼き、
`node tools/sprites/heroicon_selftest.mjs` が通し忘れを捕まえる。

## 配信で使う3面（`/roulette` `/me/remote` `/me/roulette`）を数える

`/roulette` は**ログインが要らない**（表示側は session を読むだけ）。見本を
組まずに素で開ける。`liveraw.mjs` でまずそれを確かめる。

```bash
tools/build.sh 3500
(nohup python3 -m http.server 4500 --directory site/.next-3500 > /dev/null 2>&1 &)
SPORT=4500 node tools/sprites/liveraw.mjs    # 素で開けるか（差し込み無し）
SPORT=4500 node tools/sprites/livecheck.mjs  # 素の欄・48px・横あふれ・動くものの外接矩形
SPORT=4500 TAG=live node tools/sprites/liveink.mjs
python3 tools/sprites/inkpx.py live rl-cand-1920
SPORT=4500 node tools/sprites/livecpu.mjs    # 結果の札の回る光を A/B（交互に3回）
```

| ファイル | 何をする |
| --- | --- |
| `liveseed.mjs` | `asme.mjs` に**島の遠隔操作（`/island-api/remote`）だけ**を足す差し込み口。あちらが返さないと `/me/remote` が灰色の骨のまま出る |
| `liveraw.mjs` | `/roulette` を**差し込み無し**で3通り開く |
| `livecheck.mjs` | 8場面 × 幅ぶん撮って数える。**測る前に素の欄4つ・台の外の `.nph-post-row`・20x20 の押しどころを仕込んで、検出が拾うかを毎回出す**（`docs/island-misses.md` #19） |
| `liveink.mjs` | 字の濃さの2枚組。**欄の中（placeholder と閉じた `<select>`）も測る**（`inkpx.mjs` は文字ノードを辿るので測れない）。動くものは**その場で**止める（頭に巻き戻すと、終わった結果の札が 0.28倍で輪に重なる） |
| `livecpu.mjs` | 結果の札の後ろで回る光の代金。A と B を交互に3回 |

出るもの: `/tmp/live/<場面>/w<幅>.png`・`/tmp/live/report.json`・`/tmp/ink/live/*`

**素の `<button>` は、この島では既定の顔にならない**（`app/css/tokens.css` 564行が
全ボタンから地・枠・字を落としている）。「ブラウザ既定のボタン」を探しても
原理的に0件なので、代わりに**「reset のまま板になっていない」**（地も枠も厚みも
無い）を数えること。

## じぶんのことと机（`/me` `/me/desk`）を、道具9つ ×4つの状態で見る

机は**札を押した道具しか作られない**ので、押さずに撮ると9つのうち1つしか見ていない。
`mesweep.mjs` が札を1つずつ押して、0件・待ち・落ちたも含めて撮る。

```bash
tools/build.sh 3600
(nohup python3 -m http.server 4600 --directory site/.next-3600 > /dev/null 2>&1 &)
SPORT=4600 node tools/sprites/mesweep.mjs                  # うまくいった日
for m in empty down wait; do SPORT=4600 MEMODE=$m node tools/sprites/mesweep.mjs; done
OPENALL=1 SPORT=4600 node tools/sprites/mesweep.mjs        # 畳みを全部開けて、もう一度
python3 tools/sprites/mestates.py                          # 4つを横に並べて1枚に
SPORT=4600 node tools/sprites/meink.mjs                    # 字の濃さ（欄の中も）
python3 tools/sprites/inkpx.py meink _desk-plan
SPORT=4600 node tools/sprites/mefaces.mjs                  # 書く欄の顔が何種類あるか
```

| ファイル | 何をする |
| --- | --- |
| `meseed.mjs` | `asme.mjs` を包んで、一覧の口を **0件 / 返らない / 500** に差し替える。`/me` だけはどの状態でも返す（落とすと机ごと1枚に化けて、道具の中が撮れない）。`/alertbox/session` は POST だが「読みに行っている口」なので落とす側に入れる |
| `mesweep.mjs` | 13場面 × 360/390 を撮って、素の欄・OS が描く印と矢印・48px・横あふれを数える。**測るたびに素の部品4つと `.dform` の外の `.nph-post-row` 1つを仕込んで、挙がったかを毎回出す**（`docs/island-misses.md` #19） |
| `meink.mjs` | 字の濃さの2枚組。**欄の中（placeholder と閉じた `<select>`）も別に撮る** |
| `mefaces.mjs` | 書く欄の顔（地・枠・角・彫り・字）を数え上げて、何種類に割れているかを出す |
| `mestates.py` | `mesweep` の4状態を横に並べて1枚にする。**0件と落ちたは、並べないと見分けられない** |

出るもの: `/tmp/mesweep/{ok,empty,down,wait,ok-open}/`・`/tmp/mesweep/states/`・`/tmp/ink/meink/`

**比べる相手は「規則の当たらないところに置いた素の部品」にする。** 同じ親に置くと
`.dform input` が子孫に当たって素の部品にも効き、**正しい欄27件が全部「否」**と出る。

## 公開している面ぜんぶを、**PC の幅で**見る

全面を回る道具は `crawl.mjs` 1本しかなく、それが `390x844` の1本きりだった。
PC 幅を使う道具は29本あるが、どれも手で選んだ面を数枚見るためのもので、
**公開している面ぜんぶを PC の幅で見たことは一度も無かった**（`docs/island-misses.md` #77）。

見る幅は `1440x900`（ふつうのノート）/ `1920x1080`（大きい画面）/
`820x1180`（タブレットの縦。**スマホと PC の境目**）。
比べる相手として `390x844` も回す。**「PC 幅でだけ悪いもの」は
スマホと突き合わせないと分けられない。**

```bash
tools/build.sh 4100
(nohup python3 -m http.server 5400 --directory site/.next-4100 > /dev/null 2>&1 &)

# **撮る前に必ず通す。** 料理・伝説・国の面が使うキャラクターの絵は 256 で、
# chars.py は 128 と 640 しか落とさない。落ちていないと route.mjs が
# ayato.webp に落として、1面に並ぶ8〜26人が全員そっくり同じに写る
curl -s https://live-streaming-d3cac.web.app/island-api/characters > /tmp/ch.json
python3 tools/sprites/pcchars.py

cd tools/sprites
node pagescheck.mjs              # まず「何面を測ることになるか」を見る
SPORT=5400 node pcsweep.mjs      # 全面×3幅を撮る＋数える（約20分）
SPORT=5400 node pchit.mjs        # 押しどころ 48px
SPORT=5400 node pcink.mjs        # 字の濃さ（重い。1面20〜30秒）
SPORT=5400 node pcnav.mjs        # 入口が出たり消えたりする境目
python3 pcsheet.py 1920          # 撮った絵を16面ずつ1枚に貼る
```

| ファイル | 何をする |
| --- | --- |
| `pcsweep.mjs` | 全面×3幅を `/tmp/pcsweep/<幅>/` に撮って、横あふれ・本文1行の字数・字の柱の幅と左右の空き・絵の引き伸ばしを数える。`NOSHOT=1` で撮らずに数だけ、`CAP=` で1面の時計 |
| `pchit.mjs` | 押しどころを `elementFromPoint` で測る。**390 も回して「PC 幅でだけ割れたもの」を分けて出す** |
| `pcink.mjs` + `pcink.py` | 字の濃さ。`inkpx` と同じ計算で、撮った2枚を**その場で読んですぐ消す**（dpr2 の全面の絵を残すと箱の空きが尽きる） |
| `pcnav.mjs` | 幅を1pxずつ動かして、頭のバーに並ぶ入口の数が変わる境目を出す |
| `pcchars.py` | キャラクターの絵の **256** を `/tmp/chars` に足す |
| `pcsheet.py` | 撮った面を16面ずつ1枚に貼る。**数で絞ったあと、必ず元の絵を開くこと** |
| `pages.mjs` | **測る面を書き出しから集める。**`pcsweep` / `pchit` / `pcink` / `navcw` / `navuse` の5本がここを呼ぶ。除く面は**理由ごとここに書いて毎回出す** |
| `pagescheck.mjs` | 集めた面と手書きの一覧を**両側とも**突き合わせる。`SPORT=` を渡すと配っているものに当たるかまで見る |
| `pcpages.txt` | **凍らせた記録。いまの一覧ではない。** 本番の sitemap から取った109面で、`LIST=` で渡すと当時の数字を出し直せる |

**面の一覧を手で書かない。** `pcpages.txt` は本番の sitemap から取った109面だったが、
同じ書き出しを `crawl.mjs` が歩くと130面あった。`/about` `/atlas` `/design`
`/island/*` `/nordic/photos` `/me*` `/404` `/apps/spelieve` `/roulette` の21面が
**一度も測られないまま「0件」に数えられていた。**
いまは `pages.mjs` が書き出しを歩くので、面を1つ作れば次の回から測られる。
**除く面があるときは一覧から抜かず、`pages.mjs` の `EXCLUDE` に理由ごと書く**
——5本とも、いちばん上と終わりに「何面測ったか・何面を何の理由で除いたか」を出す
（`docs/island-misses.md` #79）。

**4本とも `PROBE=1` で自己確認が回る。** 落ちるはずの仕込みと通るはずの仕込みを
両方置いて、毎回どちらも出す。**挙がらない仕込みがあれば、その数え方は届いていない**
（`docs/island-misses.md` #19）。

**測り方で4回はまったので、理由はコードのコメントに残してある。**

- `<p>` の箱で行長を測ると109面が109面とも「123.4ch」と揃う（測っているのは入れ物）
- 塗ってある帯で中身の幅を測るとどの面も「100%」と出る
- `object-fit: cover` を歪みと数えると 249種挙がる（cover は切るだけ）
- `pcink` が「1920でだけ45か所が薄い」と言ったが、同じ字の色も地も4つの幅で
  1バイトも違わなかった

**幅を変えて数が増えたら、まず測り方を疑う。**

## 図鑑の「もらったカード」から、その人のカードぜんぶへ行けるか

```bash
node tools/sprites/cardgo.mjs                  # 本番の面を見る（既定。**ビルド要らず**）
PORT=4170 node tools/sprites/cardgo.mjs        # 手元の書き出しを見る（先に tools/build.sh 3170）
```

0＝通った / 1＝行けない人がいた・札の字が行き先と食い違っていた /
2＝数えるものが無い（本番の口が引けない・図鑑が出ない・外に出られなかった先がある）。

**枚数のもとは、どちらのモードでも本番の口**（`GET /cards`）から取る。差し込み
（`asme.mjs`）のカードは1人3枚までなので、**43枚の人が居ない**まま「溜まったときに
壊れるもの」を測ることになる（`docs/island-misses.md` #177）。

対照（当てると落ちる。**足は1本ずつ折る**）:

| | 何を壊す | 落ちかた（本番の実測。2026-09-19） |
| --- | --- | --- |
| `BREAK=cut2` | 3枚目から先と押しどころを隠す（直す前の姿） | 1 / 行けない人 17件だけ |
| `BREAK=golink` | 欄に「この人のカードを、ぜんぶ見る」→ `/cards` を置く | 1 / 札の字 22件だけ |
| `STARVE='_next/static'` | 本番モードで、束ねた JS を止める | 2 / 外に出られなかった先（数字を1つも出さない） |
| `CHROME=/nowhere/chrome` | ブラウザの在りかを外す | 2 / 「ブラウザが無い（見た先: …）」 |

判定だけは `cardgo_selftest.mjs` が毎 PR で当てている（ブラウザも本番も要らない）。

**版を名指ししない。** ブラウザの在りかは `tools/sprites/chrome.mjs` が探す
（`CHROME=` で1本を名指しもできる）。置き場に在る `chromium-<番号>` のうち
**番号のいちばん大きいもの**を採るので、`playwright-core` を上げても外れない。
無ければ 2（測れていない）で止まる——**1 にしない。**
道具が配りの後ろ（`firebase-hosting-deploy-prod.yml`）で走るようになって、
あそこは**その場でブラウザを落としている**ので、番号を書くと上げた日に静かに死ぬ。
**他の 213本は、まだ直に書いてある**（2026-09-19 の実測。うち 206本は
`executablePath:` に直に置いている）。`CLAUDE.md` のとおり版は 1.56.0 で止めて
あるので今は合っているが、**CI で無人で走るのはここだけ**なので先にこちらを外した。
