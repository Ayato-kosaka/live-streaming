#!/usr/bin/env bash
# **セッションの頭で、読み落としやすいものを突きつける。**
#
# ## なぜ要るか
#
# あやとの言葉（2026-09-21）:
#
#   > 私確認してコメントしましたよ？
#
# チャットで「確認しました」と言われて、それで終わったと思い込み、
# **同じ日に issue へ書かれていた9本ぶんの実質的な指示を読まなかった。**
# 2回やった。当時の CLAUDE.md には「必ず既存 issue のコメントを読む」と書いてあった。
# **書いてあるのに読み飛ばすので、頭で突きつける。**
#
# GitHub から引くのは、止まっている取り込み（札 `ingest-down`）と、
# こちらの番の札（`待ち-システム`）の一覧だけ。
# ほかは取ってくる代わりに、取りに行く手順を出す。
# **黙って失敗する見張りは、無いほうがまし**（`docs/island-misses.md` #87）なので、
# 引けなかったときは「読めなかった（理由）」と言う。
set -uo pipefail
cd "$(git rev-parse --show-toplevel 2>/dev/null || echo .)" || exit 0

# ── 出す量（2027-01-02。トークンの節約） ──
#
# **ここに出した字は、そのセッションの間ずっと文脈に残り、呼び出しのたびに読み直される。**
# 札 `待ち-システム` が約110本に増え、1回で約13,000字を出していた。しかも起動・再開・要約のたびに
# もう1回ずつ積まれ、1日に十数回になっていた（数え方は `python3 tools/shorts/cost/tally.py --short`）。
#
#   - 起動（startup・clear・分からないとき）: 約束3行と、動いた順の上から10本
#   - 再開（resume）: 動いた順の上から5本だけ（返事を見落とさないため。#330）
#   - 要約のあと（compact）: 枝と未コミットだけ。一覧は要約の前に読んでいるので引かない
#
# 止まっている取り込みは、何本でも全部出す
src=""
[ -t 0 ] || src=$(timeout 1 cat 2>/dev/null | grep -o '"source"[^,}]*' | grep -oE 'startup|resume|compact|clear')
case "$src" in compact) top=0 ;; resume) top=5 ;; *) top=10 ;; esac

# ── 止まっている取り込み（札 `ingest-down`）と、こちらの番の issue（札 `待ち-システム`）を並べる ──
#
# 札 `待ち-システム` は「あやとが答えて、こちらの番」の印。あやとが返事をすると
# `待ち-あやと` からひとりでに裏返る（`docs/island-tickets.md` 5章）。
# ところが**裏返った札を探しに行くのは、セッションの記憶に預けられていた。**
# #147 で、あやとの「やって良いよ」を2日拾わなかった（`island-misses.md` #330）。
# 1. が「1本ずつ見ろ」と言うだけだったので、こちらの番のものは頭で並べる。
#
# **止まっている取り込みは、その前に、待ちの札が何であっても出す。**
# 2026-11-17 から Doneru が13日止まっていたのに、開き直された `ingest-down` の
# issue に待ちの札が1枚も無く、ここ（`待ち-システム` しか引いていなかった）にも
# 毎週の棚卸しにも出なかった。止まっている取り込みは、札が付いていてもいなくても、
# あやと待ちでも、取り直しの段取りを持っているのは運営（`/doneru-cookie`）。
#
# - **引けなかったら、理由を1行出して進む。「0本」と黙らない。** 引けなかったのと
#   本当に0本なのが同じ字になると、#147 と同じ見落としに戻る
# - 1本5秒で切る。セッションの頭を待たせない。**1本目が5秒で返らなかったら、
#   2本目は引かずにそう言う**（ネットの悪い日に、頭を10秒止めない）
# - CI の上では引かない（ブラウザの段と同じ。そこはセッションの頭ではない）
# - 札の名前を URL に直に書かない。gh は URL を符号化しないので、日本語の札は
#   400 が返る（2026-11-17 に踏んだ）。`-f` で渡すと gh が符号化する
# - **PR も並べる（頭に「（PR）」）。** 出せなかった PR には `python/ship.py` が同じ札を付ける。
#   オーナーには知らせないので、ここに出ないと誰も気づかない（決定の記録 0142）
# - 並びは動いた順。答えが来たばかりのものが上に来る
# - この箱の GH_TOKEN は14文字のダミーだが、外へ出る道が本物の鍵を差し込むので
#   `gh api` は通る（2026-11-17 に確かめた）
#
# 見張りは `python/session_start_waits_selftest.py`（偽の gh を PATH の先頭に置いて回す）。

# 札 $1 の開いている issue を引いて、`wo`（`#番号 題` の行）と `why`（引けなかった理由）に置く。
# 2本とも同じ道で引く。片方だけ直したときに、もう片方が黙って古い形で残らないように
slow=""
pull() {
  local wl="$1" we rc
  wo="" why=""
  if [ -n "$slow" ]; then
    why="上が5秒で返らなかったので、引いていない"
    return
  fi
  if ! command -v gh >/dev/null 2>&1; then
    why="gh が無い"
    return
  fi
  we=$(mktemp 2>/dev/null) || we=/dev/null
  wo=$(timeout -k 1 5 gh api -X GET repos/Ayato-kosaka/live-streaming/issues --paginate \
         -f state=open -f labels="$wl" -f sort=updated -f per_page=100 \
         --jq '.[] | "#\(.number) \(if .pull_request then "（PR）" else "" end)\(.title[0:40])"' 2>"$we")
  rc=$?
  if [ "$rc" -eq 124 ] || [ "$rc" -eq 137 ]; then
    why="5秒で返らなかった"
    slow=1
  elif [ "$rc" -ne 0 ]; then
    # gh は1行目に中身を言う（「HTTP 401: Bad credentials」など）
    why=$(grep -m1 . "$we" 2>/dev/null)
    why="${why:0:80}"
    why="${why:-gh が終了コード $rc で終わった}"
  fi
  [ "$we" != /dev/null ] && rm -f "$we"
}

# 見出し $1・札 $2 で引いて並べる。$3 は1本以上あるときの添え書き、$4 は並べる本数（無ければ全部）
show() {
  local name="$1" note="$3" max="${4:-999}" n
  pull "$2"
  if [ -n "$why" ]; then
    echo "   $name: 読めなかった（$why）"
  elif [ -z "$wo" ]; then
    echo "   $name: 0本"
  else
    n=$(printf '%s\n' "$wo" | wc -l)
    echo "   $name: $n本（$note）"
    printf '%s\n' "$wo" | sed -n "1,${max}p" | sed 's/^/     /'
    [ "$n" -gt "$max" ] && echo "     ほか$((n - max))本は、これより前に動いたもの（見るのは /board-review と棚卸しのときだけ）"
  fi
}

waits_us() {
  show "止まっている取り込み" "ingest-down" "札が何であっても先に見る。することは本文の「運営へ」"
  show "待ち-システム" "待ち-システム" "あやとが答えて、こちらの番。動いた順" "$top"
}

echo "──────── 始める前に ────────"
if [ "$top" -eq 10 ]; then
  echo "- 作業の前に docs/spec/management.md（誰が何を決めるか・判断の基準）。読むものは CLAUDE.md 2章の表の、その仕事の行だけ"
  echo "- **あやとの返事は issue に在る。** チャットの一言で止めず、下の上のほうは最後のコメントまで見る"
  echo "- 待ち札（\`待ち-あやと\`）を付けるなら、何を待っているかを1行書く"
fi
[ "$top" -eq 0 ] && echo "要約のあとの続き。要約の「〜待ち」は、その issue の最後のコメントを見るまで信じない（island-standards §32.8）"
[ "$top" -gt 0 ] && [ -z "${CI:-}${GITHUB_ACTIONS:-}" ] && waits_us

b=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '-')
echo "いまの枝: $b"
d=$(git status --porcelain 2>/dev/null | wc -l)
[ "$d" -gt 0 ] && echo "**未コミットが $d 件ある。** 前のセッションの置き土産かもしれない。中身を見る"

# ── 道具が名指しするブラウザを、いまの箱の本物へ繋ぐ ──
#
# 確かめる道具の多くは `/opt/pw-browsers/chromium-1194/chrome-linux/chrome` を
# **直に名指し**している。2026-10-22 に作業箱のイメージが替わり、そこに在るのは
# `chromium-1243`（`chrome-linux64/chrome`）だけになった。`/opt/pw-browsers/chromium`
# がその本物を指している。道具を1本ずつ書き換える代わりに、**名指しの場所に
# 本物への link を置く。** 箱は毎回イメージから起きるので、毎回ここで置き直す。
# （`tools/sprites/chrome.mjs` は `chrome-linux/chrome` しか探さないので、
# 版を名指ししない道具もこの link で見つかるようになる）
#
# 何もしないとき:
#   - CI の上（`CI` / `GITHUB_ACTIONS`）。runner は playwright-core に 1194 を
#     自分で入れている。ここで繋ぐと、入れ損ねたことが隠れる
#   - 名指しの場所に、もう何かが在る（1194 が実在する箱・2回目からの起動）
#   - `chromium` が実行ファイルに行き着かない（繋ぐ先が無い）
# **作れなかったら黙って進む。** セッションの頭は止めない。
#
# `SESSION_HOOK_PW_ROOT` は見張り（`python/session_start_browser_selftest.py`）が
# 偽の置き場で回すための口。ふだんは渡さない。
pw="${SESSION_HOOK_PW_ROOT:-/opt/pw-browsers}"
want="$pw/chromium-1194/chrome-linux/chrome"
if [ -z "${CI:-}" ] && [ -z "${GITHUB_ACTIONS:-}" ] && [ ! -e "$want" ]; then
  # 行き先の消えた link（前のイメージの置き土産）は `-e` が偽になるので、ここへ来て
  # `ln -sfn` が置き換える
  real=$(readlink -f "$pw/chromium" 2>/dev/null)
  # `-x` だけだと置き場（ディレクトリ）も通るので、ふつうのファイルであることも見る
  if [ -n "$real" ] && [ -f "$real" ] && [ -x "$real" ] \
     && mkdir -p "${want%/*}" 2>/dev/null \
     && ln -sfn "$real" "$want" 2>/dev/null; then
    echo "ブラウザ: この箱に chromium-1194 が無いので、道具の名指し先 $want を $real へ繋いだ"
  fi
fi

echo "────────────────────────────"
exit 0
