"""**タップ数の道具が、略した数（`6.0万`）を台帳へ流さないか**を見る（#1526）。

    python3 python/yt_taps_selftest.py
    BREAK=rough python3 python/yt_taps_selftest.py   # 守りを1本外す（落ちるのが正しい）

ネットにも EC2 にも出ない。偽の画面の字と偽の口の返事を、本物の判定
（`.claude/skills/youtube-studio/yt_taps.py` の `decide()` と `total()`）と、
本物の台帳を書く道具（`tools/youtube_taps.py` の `take()`）に通し、
**一時の台帳に何が書かれたか**で見る。
終了コード 0=通った / 1=落ちた / 2=対照が外れた（見張りが落ちられない）。

## なぜ要るか

Studio の画面は1万を超えるとリアクション数を `6.0万` と略す。10月の回がそうで、
前の道具は数の型（数字とカンマだけ）に合わずに**黙って無しになっていた。**
略した数は丸めた数なので、**数にして台帳へ入れてはいけない**（`yt_taps.py` の頭）。
11月が 7,546 で読めたのは1万を切っていたからで、5万を超える月に必ず踏む。

## 判定の足（`BREAK=<足>` で1本ずつ外す）

| 足 | 守り | 外すとどうなるか |
| --- | --- | --- |
| `rough` | 略した数を見分けて、それ**しか無い**ときは「略した数しか無い」で止まる | 前の形に戻る。`6.0万` を黙って捨て、`how` は「画面の字 無し」になる |
| `cross` | 口の内訳の合計を使うのは、**略した数と桁が合うときだけ** | `6.0万` の画面に 75,000 の内訳が来ても、そのまま台帳に入る |
| `exact` | 指標の合計（`LIVE_TOTAL_REACTIONS` の total。略さない整数）を返事から読み、ほかの道と食い違えば出さない | `6.0万` の回が、また「略した数しか無い」で止まる。画面と食い違う合計も見逃す |

**`9,999` はどの足を外しても読める**（守りが、略していない数まで止めていないか）。
外した足の受け持ちだけが落ち、ほかは通ることを、`BREAK=` を当てずに回したときも
足ごとに1回ずつ実測してから本番の判定を出す（`docs/island-standards.md` §15）。
"""

from __future__ import annotations

import contextlib
import io
import os
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / ".claude" / "skills" / "youtube-studio"))

import youtube_taps  # noqa: E402
import yt_taps  # noqa: E402
from monthly_taps import load, save  # noqa: E402

LEGS = ("rough", "cross", "exact")

# 偽の月と月末配信の日。**本物の `FINALS` から切り離す**（来月ひとりでに意味が変わらない）
MONTH, DAY = "2099-12", "2099-12-26"


def screen(n: str) -> str:
    """Studio の概要タブのライブ配信カードと同じ並び（数がラベルの前）。"""
    return f"ライブ配信中\n1,010\nチャット メッセージ\n{n}\nリアクション\n0:00\n"


def api(*kinds: int) -> list:
    """`yta_web/get_cards` の返事の形（種類ごとの内訳）。"""
    top = [{"reactionType": f"R{i}", "numberOfReactions": str(n)} for i, n in enumerate(kinds)]
    return [{"url": "yta_web/get_cards", "resp": {"cards": [{"topLiveReactionsCardData": {"topReactions": top}}]}}]


def total(n: int) -> list:
    """`yta_web/get_cards` に指標 `LIVE_TOTAL_REACTIONS` を聞いた返事の形（`yt_taps.reactions()` が足すもの）。"""
    tab = {"primaryContent": {"metric": yt_taps.TOTAL_METRIC, "total": n}}
    return [{"url": "yta_web/get_cards", "resp": {"cards": [{"keyMetricCardData": {"keyMetricTabs": [tab]}}]}}]


# (名前, 画面の字, 口の返事, 台帳に入ってほしい数（None=入らない）, how に要る字, 受け持つ足)
#
# **受け持つ足**は「その足を外すと落ちてよい」もの。空のものは、どの足を外しても通らないといけない
CASES = [
    ("画面 6.0万・内訳なし", screen("6.0万"), [], None, "略した数しか無い", {"rough"}),
    ("画面 1.2万・内訳なし", screen("1.2万"), [], None, "略した数しか無い", {"rough"}),
    ("画面 9,999・内訳なし", screen("9,999"), [], 9999, "画面の字", set()),
    ("画面 6.0万・内訳 60,247（桁が合う）", screen("6.0万"), api(41000, 12000, 7247), 60247, "内訳の合計", set()),
    ("画面 6.0万・内訳 75,000（桁が合わない）", screen("6.0万"), api(75000), None, "食い違い", {"rough", "cross"}),
    # 指標の合計（#1526 で見つけた略さない出どころ）。数は 2026-12-02 に本物で読んだ値
    ("画面 6.0万・指標 60,247（10月の回）", screen("6.0万"), total(60247), 60247, "指標の合計", {"exact"}),
    ("画面 7,546・指標 7,546（11月の回）", screen("7,546"), total(7546), 7546, "一致", {"exact"}),
    ("画面 6.0万・指標 75,000（桁が合わない）", screen("6.0万"), total(75000), None, "食い違い",
     {"rough", "cross", "exact"}),
    ("画面 7,546・指標 7,500（画面と食い違う）", screen("7,546"), total(7500), None, "食い違い", {"exact"}),
    ("画面 6.0万・内訳 60,247・指標 60,300（口どうしが食い違う）", screen("6.0万"),
     api(41000, 12000, 7247) + total(60300), None, "食い違い", {"exact"}),
]


@contextlib.contextmanager
def broken(ban: frozenset):
    """足を外す。**本物の判定の部品を差し替える**（判定を写した偽物ではなく）。"""
    keep = (yt_taps.ROUGH, yt_taps._near, yt_taps._from_total)
    try:
        if "rough" in ban:
            yt_taps.ROUGH = __import__("re").compile(r"(?!)")  # 何にも当たらない＝見分けない
        if "cross" in ban:
            yt_taps._near = lambda n, shown: True  # 桁を見ない
        if "exact" in ban:
            yt_taps._from_total = lambda got: []  # 指標の合計を読まない
        yield
    finally:
        yt_taps.ROUGH, yt_taps._near, yt_taps._from_total = keep


def through(txt: str, got: list) -> tuple:
    """偽の画面と返事を、本物の `take()` まで通す。→ `(台帳の行, how, take の終了コード)`"""
    part = dict({"title": "試し", "start": 0}, **yt_taps.decide("TEST", txt, got))
    with tempfile.TemporaryDirectory() as d:
        led = Path(d) / "taps.json"
        led.write_text('{"_": "試し", "months": {}}', encoding="utf-8")
        keep = (youtube_taps.push, youtube_taps.fetch, youtube_taps.finals,
                youtube_taps.load, youtube_taps.save)
        try:
            youtube_taps.push = lambda: None
            youtube_taps.fetch = lambda day: yt_taps.total(day, [part])
            youtube_taps.finals = lambda: {MONTH: DAY}
            youtube_taps.load = lambda: load(led)
            youtube_taps.save = lambda months: save(months, led)
            with contextlib.redirect_stdout(io.StringIO()):
                code = youtube_taps.take([MONTH], False)
        finally:
            (youtube_taps.push, youtube_taps.fetch, youtube_taps.finals,
             youtube_taps.load, youtube_taps.save) = keep
        return load(led).get(MONTH), part["how"], code


def run(ban: frozenset, loud: bool) -> list:
    """全部の場合を回して、外れた場合の名前を返す。"""
    ng = []
    with broken(ban):
        for name, txt, got, want, word, _legs in CASES:
            row, how, code = through(txt, got)
            n = row["taps"] if row else None
            ok = n == want and word in how and code == (0 if want is not None else 1)
            if loud:
                print(f"  {'○' if ok else '✕'} {name} → 台帳 {n if n is not None else '入らない'}"
                      f"（欲しいのは {want if want is not None else '入らない'}）/ {how}")
            if not ok:
                ng.append(name)
    return ng


def drill() -> list:
    """足を1本ずつ外して、**その足の受け持ちだけが落ちる**かを見る。→ 外れたこと"""
    bads = []
    if run(frozenset(), False):
        bads.append("守りを外していないのに落ちる")
    for leg in LEGS:
        ng = set(run(frozenset({leg}), False))
        mine = {c[0] for c in CASES if leg in c[5]}
        print(f"  BREAK={leg} → 落ちた {len(ng)} 件（受け持ち {len(mine)} 件）")
        if not ng:
            bads.append(f"BREAK={leg} を外しても1件も落ちない（その足は何も守っていない）")
        if ng - mine:
            bads.append(f"BREAK={leg} で受け持ちの外が落ちた: {'・'.join(sorted(ng - mine))}")
    return bads


def main() -> int:
    ban = frozenset(x.strip() for x in os.environ.get("BREAK", "").split(",") if x.strip())
    if ban - set(LEGS):
        print(f"BREAK に知らない足があります: {' '.join(sorted(ban - set(LEGS)))}（在るのは {' '.join(LEGS)}）")
        return 2
    print("[対照] 足を1本ずつ外して、落ちるときに落ちるか")
    bads = drill()
    if bads:
        for b in bads:
            print(f"NG 対照: {b}")
        return 2
    print("対照 OK")
    if ban:
        print(f"  ** BREAK={','.join(sorted(ban))} —— 守りを外してある。ここは落ちるのが正しい **")
    print(f"[本番の判定] {len(CASES)} 件")
    ng = run(ban, True)
    if ng:
        print(f"NG {len(ng)} 件: {'・'.join(ng)}")
        return 1
    print(f"OK {len(CASES)} 件（略した数は台帳に入らず、略していない数は読める）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
