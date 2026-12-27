# 撮影の素材（あやとが自分で撮った動画）

あやと（2026-11-25、#1441・帳面 F-094）「今回から動画素材を自分で撮影して、ショートの画質向上作戦とします」
「※ルール 動画の音声はミュートにすること」。

Google フォトの共有アルバムに入った動画を、**音を外した作業用**にして私有の置き場に置き、指示書から ID で呼べるようにする。
道具は `footage.py` 1本。見張りは `footage_selftest.py`。

## 置き場

| 何 | どこ | 公開 |
| --- | --- | --- |
| 台帳（ID・撮った時刻・長さ・縦横・1行の説明・中身の sha256・どの配信の何分目か） | `shorts/footage/index.json` | する |
| 作業用の動画（音の流れなし・付け札なし）・1本ごとの一覧の絵・回ごとの1枚の一覧の絵 | GCS の非公開バケット `live-streaming-d3cac-shorts-preview` の `footage/<sha256>`（寿命の決まりの掛からない道。`tools/shorts/preview/gcs.py`） | しない |
| 同じものの手元の写し | 作業箱の `~/.cache/shorts/footage/`（`SHORTS_FOOTAGE_DIR`。**リポジトリの外**。中に向けると断る） | しない |
| アルバムの URL | 手元のファイル（既定 `~/.cache/shorts/footage/album.url`）だけ。**リポジトリ・issue・PR に書かない** | しない |

元の動画（Google フォトから落としたもの）は作業用を作ったら消す。元は Google フォトに在る。
位置・Google の写真の ID・元のファイル名は台帳に書かない（`public_row`）。顔の写る絵は私有の置き場にしか置かない。

## 取り直し（アルバムに足されたとき）

```bash
F=tools/shorts/footage/footage.py
python3 $F scan  --album ~/.cache/shorts/footage/album.url     # 何本あり、台帳に無いのが何本か
python3 $F pull  --album ~/.cache/shorts/footage/album.url --ref origin/master
#   台帳に無い ID だけ落とす → 音を外した作業用・1秒ごとの一覧の絵 → 配信に結ぶ → 回ごとの1枚
python3 $F desc  <ID> '<何が写っているか1行>'                   # 一覧の絵を見て、こちらが書く（60字まで）
python3 $F stash --key <秘密鍵.pem> --out <リポジトリの外>       # 私有の置き場（GCS の footage/）へ上げる
```

- **ID で差分を取る。** ID は Google の写真の ID の sha256 の頭9桁に `f`（`f3a9c21b0…`）。台帳に在る ID は落とさない
- アルバムの URL が手元に無いセッションは、運営（main）に聞く。URL はあやとの依頼（帳面 F-094 の会話）にある
- `--ref origin/master`: 作業枝の `streams/` が古いとき、配信の開始と長さを master から読む。配信が取り込まれる前に撮った素材は
  「配信の外」になる。毎晩の取り込みのあとで `python3 $F link --ref origin/master` を回すと結び直す
- `stash` は `remote.py` と同じ道（作業枝に依頼 → `shorts_render.yml` の prepare が上げる URL を公開鍵で包んで返す →
  作業箱から直に上げる）。私有の置き場に在るものは上げない。**作業枝に push してある版の `remote.py` が動く**
- 作業用: 元が縦 1080x1920（横なら 1920x1080）に収まり 30コマ/秒・h264 の 8bit なら、**画は符号化し直さずに写す**。
  そうでなければ 30コマ/秒・箱に収めて x264（CRF 14・slow）。どちらも音・字幕・データの流れと付け札を外し、作ったあと
  音の流れを数えて、1本でも残れば作業用を置かずに止まる

### 取れる画質（2026-11-25 に測った）

共有リンクからログインせずに落とすと（`=dv`）、Google が変換したものが返る。17本のうち14本は 1080x1920・約10Mbps、
**3本（11-23 の街の3本）は 720x1280・約1Mbps** だった（アルバムの一覧の縦横は 1080x1920 と出ていても）。
元の画質は、あやとのアカウントで入った Chrome から落とすしかない。EC2 の `~/cdp-gphotos` は 2026-11-25 には
共有のページで「Sign in」が出ていて、入れていなかった。

## 台帳から引く（10秒以内の動画。`library.py`・#1985）

2024年9月からの10秒以内の動画に、国・街・配信・写っている物のタグを付けた台帳が `shorts/footage/library/<YYYY-MM>.json` に在る。
決まりは `docs/card-import.md` 7章「素材の台帳」。上の `index.json` は「もう私有の置き場に在って、指示書から呼べるもの」、
こちらは「引けるもの全部」。**素材さがしは、まずここから。**

```bash
L=tools/shorts/footage/library.py
python3 $L find フィッシュ&チップス --country イギリス        # 語はタグ・1行・国・街に当てる。いくつ書いても全部に当たるものだけ
python3 $L find 猫 --quality 4 --hook 2 --from 2026-09       # 画の質 4 以上・出だしに使える強さ 2 以上
python3 $L find --stream <配信の id>                          # その配信の最中と前後
python3 $L need <ID…>                                        # 使う1本を私有の置き場に載せ、index.json に行を足す
```

`find` の「使う」の欄: `` `f…` で使える `` はその ID を指示書に書くだけ（先に載った同じ動画は、別の ID で在る）。`need` は `need` を1回。
`take <回>` は毎週の回の素材で `footage.py take --batch <回>`。`アルバム待ち` は共有アルバムにまだ入っていない。

**台帳を作る・足す**（毎週の回は `/import-ayatojima-cards` の W章）:

1. `context --items <一覧> --out <リポジトリの外>` … 担当に渡す補助。担当は `context --in … --show 1-60` で読む
2. `tag_prompt.md` を埋めて担当に渡す（欄・個人的とする線はそこ）
3. `build --items <一覧> --tags <結果の置き場> --batch <名前>` … 足りない行だけ足す。同じ ID は触らない。個人的なものは件数だけ
4. `check`（`--free 50` で自由語の多い順。よく出る語は `vocab.json` に足す）
5. `albums --items <一覧> --out <リポジトリの外>/albums.json` … 共有アルバムの割り（鍵 → 一覧の n）。その割りで共有する
6. `album-put --links <「鍵 URL」を1行ずつ書いたファイル>` … リンクを私有の置き場に覚えさせる。**ファイルはリポジトリの外に置く**

**台帳の語**は `vocab.json` の1か所。言い換え（`alias`）は `build` が統制語に寄せ、`find` も同じ表で当てる。
見張りは `library_selftest.py`（ffmpeg 不要）。Actions の側（`python/card_import/need.py`）は `python/card_import_album_selftest.py --take`。

## 写真を引く（あやと島カード。`card_photos.py`）

カードの写真の全部に、場所・料理・色・雰囲気・使いどころのタグを付けた台帳が `site/content/cardPhotos/<YYYY-MM>.json` に在る。
決まりは `docs/card-import.md` 7章「カードの写真の台帳」。語の表は動画と同じ `vocab.json`。

```bash
P=tools/shorts/footage/card_photos.py
python3 $P find ピザ --quality 4                         # 語はタグ・1行・国・街・場所・料理名に当てる
python3 $P find --use 名所 --country クロアチア --json     # 1行1枚の JSON。写真の URL を添える
python3 $P find --use 背景 --time 夜 --people なし         # 使いどころ・時間帯・人の写りかたで絞る
python3 $P todo                                         # 本番に在って、まだタグの無い写真の数
```

`（使う前に人が見る）` の付いた写真は、ほかの人の顔や番号が読めないかを元の写真で見てから使う。足しかたは `/import-ayatojima-cards` の W章8。
見張りは `card_photos_selftest.py`。

## 共有リンクの回を載せる（毎週の回・原稿に貼られたリンク。`docs/card-import.md` 7章）

```bash
python3 tools/shorts/footage/footage.py take --batch 2026-12-02-nightlife-club [--batch …] [--audio <置き場の頭16字>]
```

`card_import.yml` の mode `footage-take` が、目録（`shorts/footage/<回>.json`）の素材を1本ずつ落として pull と同じ組の
音なしの作業用を `footage/<sha256>` に置き、台帳の行を返す（作業箱には落とさない）。ID は `f` + sha256(`upload:` + 元の中身の sha256) の頭9桁。
`--audio` に名指した素材だけ、音つきの窓（`<置き場>/windows/<ID>/index.json`・`build_edit.py --clips` に足す。秒は 25:00:00 から）も渡す。

## 使いかた（制作の担当）

その回に撮った素材は、配信の id で引く。読むのは表と1枚の絵だけでよい。

```bash
python3 tools/shorts/footage/footage.py table <配信の id>
python3 tools/shorts/footage/footage.py look  <配信の id> --key <秘密鍵.pem> --out <リポジトリの外>
#   → <out>/footage/stream_<配信の id>.jpg（1本1行・1秒ごとのコマ）。--videos で作業用の動画も落とす（7日の URL）
python3 tools/shorts/footage/footage.py look --ids f4f755b8b0 … --key <秘密鍵.pem> --out <リポジトリの外>   # `library.py need` で載せた素材は配信に付いていないので、ID で落とす
```

`table` は、その配信の時間帯に撮ったもの（配信の何分目か）と、配信の前後12時間に配信の外で撮ったものを分けて出す。
`brief_section(<配信の id>)` が同じ表を `brief.py edit` の1枚に差し込む形で返す。

当てかた: spec の行の `src`（か overrides の `cuts[].t`）に **ID と作業用の頭からの秒**を書く（`"src": ["ffdb9709b1 0.3"]`。
区間なら `ffdb9709b1 0.3–2.0`）。`build_edit.py` が `sources` の `{"footage": ID}` と作業用のコマ番号のカットを組む（道は書かない）。
顔はぼかさない（2026-12-03、帳面 F-109）。顔の検出もぼかしの帳面も要らない（`build_edit.py` は `blur` を入れず、
`--blur` を渡しても読まない。書きかたは `tools/shorts/plan/build_edit.py` の頭「顔はぼかさない」）。

- 書き出し（`render.py`）は、手元では `SHORTS_FOOTAGE_DIR` の `<ID>.mp4` を読む。Actions（`remote.py up`）では
  作業箱から上げず、prepare が私有の置き場から CAS に写す（私有の置き場に無ければ止まる。先に `stash`）
- **音は必ず無い。** 撮影の素材のカットに `audio_db` を書くと、書き出しが断る。音の流れの残ったファイルを
  撮影の素材として渡しても断る。声と BGM はふつうどおり足す
- 作業用は 30コマ/秒。`in`/`out` は作業用のコマ番号

## 見張り

`python3 tools/shorts/footage/footage_selftest.py`（ffmpeg・numpy・Pillow。`.github/workflows/shorts_selftest.yml` が名指しで回す）。
作業用に音が残らない・残ったら止まる・付け札を外す・書き出しが `audio_db` と音の流れを断る・音の束が撮影の素材を読まない・
本物の書き出しで画が出て声の無い所が無音・台帳が決まった欄だけ・置き場がリポジトリの外・書き出しの依頼で撮影の素材を
作業箱から上げない、と、本物のリポジトリに動画・絵・アルバムの URL が入っていないこと。守り10個を1つずつ外して、
その足だけが落ちるかも当てる。
