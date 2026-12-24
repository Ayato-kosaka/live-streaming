"""**島のくらしの毎晩の長いプレイが赤いあいだ、issue を1本だけ開いておく。**

    python3 python/game_long_down.py --results "play-long=success,text-play=failure"
    python3 python/game_long_down.py --results "..." --run-url URL --apply   # 実際に issue を触る

終了コード 0=この仕組みは動いた（赤くても 0）/ **1=GitHub に届かなかった**。

## なぜ要るか（2026-12-22。記録 #407）

毎晩の長い回（`game_tour.yml` の `play-long`・`text-play`）は PR では回らないので、赤くなる場所が
Actions の一覧だけだった。12/17 から6晩続けて不合格だったのに、だれも気づかなかった。

形は `python/heavy_down.py`（同じ run の中の `needs.*.result` を受け取る）と同じで、結果の読み方と
「分からない晩は開きも閉じもしない」はあちらの関数をそのまま使う。違うのは1つだけで、**もう開いている
issue には、赤い晩ごとに run のリンクを1行足す**（どの晩から何が赤いかを、1本の issue で追えるように）。

**赤くしない。** 長い回が赤くても 0 で終わる。赤くなるのは「GitHub に届かない」ときだけ（`run_watch.act()`）。
本文にもコメントにも、job の名前と run の番号しか入れない（視聴者さんの名前・ID は受け取らない）。
"""

import argparse
import logging
import os
import re
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])

import run_watch  # noqa: E402
from heavy_down import assess, parse_results  # noqa: E402
from run_watch import PLAN, decide, find_issue  # noqa: E402
from ticket_labels import WAIT_STYLE, WAIT_US  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

# 見ている相手。**ログに出すだけ**（run は読まない）
WORKFLOW_FILE = "game_tour.yml"

# 同じ1本を引くための、見えない印。題では引かない（人が書き換える）
MARK = "<!-- game-long-down -->"

# 一覧で色分けするための札
LABEL = "game-long-down"

# 題は**作るときだけ**送る（`run_watch.apply_plan`）
TITLE = "島のくらしの毎晩の長いプレイが不合格です"

# どの job が何を見ているか。**本文に出して、開いた人がどこを直すか分かるように**
WHAT = {
    "play-long": "日をまたいで、5つの趣味が開くまで（成果物 `game-play-long`）",
    "text-play": "画面の字だけで、第1話〜第9話の終わりまで（美食家・名所写真家の2道）と、買い物・旅・料理の道"
                 "（成果物 `game-textplay-<道>`）",
}


def body(a: dict) -> str:
    """issue の本文。**run の番号や時刻のように毎晩変わる字を入れない**（`decide()` が本文の字で比べる）。

    Args:
        a: `assess()` の返り値

    Returns:
        issue の本文
    """
    lines = [
        MARK, "",
        "**毎晩の長いプレイ（`島のくらしの受入の巡回` の定期の回）が不合格です。**", "",
        "PR では回らないので、赤くてもマージは止まりません。", "",
        "落ちているもの:", "",
    ]
    for j in a["red"]:
        lines.append(f"- `{j}` — {WHAT.get(j, '（何を見ている job か、表に無い）')}")
    lines += [
        "",
        "run の要約の表で止まった帯を見て、成果物の録画で、ゲーム側か道具側かを決めてください。"
        "字だけのプレイは話ごとの控え（`save-<道>-<話>.json`）を残すので、`SAVE_FROM` で止まった話から回し直せます"
        "（`tools/sprites/game_textplay.mjs`）。",
        "",
        "次の晩に全部通れば、この issue はひとりでに閉じます。",
    ]
    return "\n".join(lines) + "\n"


class Gh(run_watch.Gh):
    """GitHub を触る口。**中身は `run_watch.Gh`。ここが持つのは札の見た目だけ。**"""

    # ほかの係の札とどれとも違う色
    LABEL_COLOR = "0e8a6b"
    LABEL_DESC = "島のくらしの毎晩の長いプレイが不合格"

    # **こちらで直せる。** あやと待ちではない
    WAIT = WAIT_US
    STYLE = WAIT_STYLE


def note(a: dict, run_url: str) -> str:
    """もう開いている issue に足す1行。run の URL の形でなければ、リンクを付けない。"""
    red = "・".join(f"`{j}`" for j in a["red"])
    ok = re.fullmatch(r"https://github\.com/[\w.-]+/[\w.-]+/actions/runs/(\d+)", run_url or "")
    return f"不合格: {red}" + (f"（[run {ok.group(1)}]({run_url})）" if ok else "")


def run(gh, a: dict, run_url: str, apply: bool = False) -> dict:
    """見た結果に、issue を合わせる。**読むのは毎回。書くのは `apply` のときだけ。**

    Args:
        gh: `Gh` か、同じ口を持つ偽物
        a: `assess()` の返り値
        run_url: この run の URL
        apply: 本当に書くか

    Returns:
        {"action": ..., "planned": ..., "number": issue 番号か None}
    """
    issue = find_issue(gh.list_issues(LABEL), MARK)
    want = body(a)
    what = decide(issue, want, a["down"])
    if not apply:
        logger.info("--apply を付けていないので GitHub には書きません（付けると: %s）", PLAN[what])
        return {"action": "dry", "planned": what,
                "number": issue["number"] if issue else None}
    out = run_watch.apply_plan(gh, what, issue, TITLE, want, LABEL, log=logger)
    # 赤い晩は、立てたばかりの1本にも、前から開いている1本にも、その晩の run を1行足す
    if a["down"] and out.get("number"):
        gh.comment(out["number"], note(a, run_url))
    return out


def act(results: dict, run_url: str, apply: bool) -> int:
    """GitHub に当たって、**終了コードを返す。** *赤い*は 0 のまま。*届かない*は 1。"""
    a = assess(results)
    logger.info("毎晩の長いプレイは%s（%s）",
                {True: "不合格です", False: "合格です"}.get(a["down"], "どうなっているか分かりません"),
                " / ".join(f"{j}={r}" for j, r in sorted(results.items())) or "結果が1つも渡っていない")
    return run_watch.act(lambda gh: run(gh, a, run_url, apply=apply), WORKFLOW_FILE,
                         lambda repo, token: Gh(repo, token), log=logger)


def main() -> int:
    ap = argparse.ArgumentParser(description="毎晩の長いプレイが赤いあいだ、issue を1本だけ開いておく")
    ap.add_argument("--results", default=os.environ.get("RESULTS", ""),
                    help='"play-long=success,text-play=failure" の形')
    ap.add_argument("--run-url", default=os.environ.get("RUN_URL", ""), help="この run の URL")
    ap.add_argument("--apply", action="store_true", help="issue を実際に開く／書き換える／閉じる")
    a = ap.parse_args()
    return act(parse_results(a.results), a.run_url, a.apply)


if __name__ == "__main__":
    sys.exit(main())
