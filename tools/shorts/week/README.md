# ショートの週の制作を、1段=1コマンドで回す（`week.py`）

まとめ役の費用は「呼び出しの回数 × 画面に出た字」で決まる。鎖は全部ここに入れ、画面は1本1〜2行（合計40行まで）、長いログは `<dir>/log/` に置く。
**新しいセッションは `status` を1回打てば、全部の本の今の段と、次に打つコマンドが出る。** コマンドの一覧は `week.py` の頭。

## 置き場（`--dir` か `SHORTS_WEEK_DIR`。リポジトリの外）

| 道 | 中身 |
| --- | --- |
| `<案>.json` | 原稿。下の形 |
| `config.json` | `voice_model`（声のID。必須。`init` が EC2 の `~/shorts/week_kit/` から取る）・`branch`（書き出しを頼む枝）・`style`（様式の元）・`key`（書き出しの秘密鍵。無ければ作る） |
| `foot/footage/<ID>.mp4`・`raw…/` | 撮影動画と配信の切れ端。原稿の `file` は置き場からの道 |
| `bgm/pocket_csikos.mp3` | 曲（`docs/shorts.md` 4。これも `init` が取る） |
| `draft/<案>_sheet.jpg`・`<案>.txt`・`<案>_1.jpg` | 一覧の画／読み手に渡す台本と画 |
| `state/`・`voice/`・`clips/`・`render/`・`post/` | 道具が書く |

続きの印と原稿は、`shorts/videos/<vid>/<案>/week_<案>.json` にも写る（覚え書き `own_note`・`facts` は写さない。公開のため）。
置き場が消えたら、そこから戻る。**声・素材・本番の動画は戻らない**ので、置き場は消えない所に置き、控えはコミットする。

## 原稿の形

`k` `vid`（`shorts/videos/<vid>/`）`date` `title`（承認された字）`title_card`（改行つき）`story` `answer`（山を言うのは 人・自分・物）`answer_line` `fails` `ending` `persona`（ハプニング・トラブル・情報・グルメのどれかを入れる）`baseline`（5〜7行）`rows`、
任意で `hl` `br`（行 → 色を付ける字／改行を入れた字幕）`telop_keep` `facts` `note`。`voices` は `voice` が足す。
`rows[]`: `line` `read`（数字はかな）`emotion` `kind`（題・前置き・出来事・反応・締め）`src` `own`（`{file,start,end}` か null）
`pics[]`: `{file,start,dur,crop:[x,y,幅],shows}`、任意で `max` `speed` `flip` `eq` `share` `zoom`

## 知っておくこと

- `draft` の ✕ は止める印ではない（出して見て、直すか決める）。同時に走るのは2本まで。新しい箱では先に `tools/shorts/render/fetch_fonts.sh`
- `voice`・`final`・`book` は、切れても同じコマンドで続きから始まる。頼み直しはしない。声を同じ字で作り直すときだけ `--retake`
- `final` で中身（sha256）が変わると、見せた・承認・投稿の印は消える。見せ直す
- `book` は全部の案の TikTok → YouTube の順。**終了コード3は YouTube の本人確認待ち**で、画面に出たコマンドをそのまま打つ。
  残った下書きの動画ID は、Studio の全部の一覧（ショートの一覧ではない）のいちばん新しい1本。題は案の名のまま。
  承認・台帳・二重投稿は `post.py` の関所がそのまま見る。`--again` はここからは付けない
- 予約が終わったら `tools/shorts/post/posted.json` と `shorts/videos/` をコミットする
