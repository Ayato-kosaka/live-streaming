"""**部品（npm）の安全上の不具合を数えて、整備の札（#664）の区画に映す。**

    python3 python/deps_audit.py --no-github   # 数えて出すだけ
    python3 python/deps_audit.py               # 数えて、何を書くつもりかを出す
    python3 python/deps_audit.py --apply       # #664 の区画を書き換える

終了コード **0=数えた（不具合が在っても 0）/ 1=GitHub に届かなかった /
2=数えられなかった（区画は書き換えない）**（`docs/island-standards.md` §15）。

## なぜ要るか（2026-12-25。#2012）

応援と個人情報を扱うサーバーの部品（`functions/package-lock.json`）に、重大・高が
20件溜まるまで誰も気づかなかった。更新を知らせる仕組みが1つも無かったため。

## オーナーに通知を飛ばさない

Dependabot は使わない。あれは PR を立てるたびに、リポジトリの持ち主へ通知が飛ぶ。
ここは**常設の札の本文を書き換えるだけ**にする。本文の書き換えでは通知は1通も飛ばない
（`docs/island-tickets.md`「本文を書き換えても飛ばない」）。issue も PR もコメントも作らない。

## 公開の場所に書くのは、件数だけ

部品の名前・不具合の題は、ログにも札にも出さない。リポジトリもログも公開で、直していない弱点の
中身は書かない決まり（`docs/spec/management.md` MG-9）。中身は手元で `npm audit` を引いて読む。
"""

import argparse
import json
import logging
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

sys.path.insert(0, __file__.rsplit("/", 1)[0])

import run_watch  # noqa: E402
import upkeep_watch  # noqa: E402

logger = logging.getLogger("deps_audit")

ROOT = Path(__file__).resolve().parent.parent
BEGIN = "<!-- deps:begin -->"
END = "<!-- deps:end -->"

# 本番のサーバーで動くのはここだけ。直すのを急ぐのもここだけ
SERVER = "functions"
# 置き場の呼び名。**ここに無い置き場も、道の名前のまま数える**（足し忘れで漏れない）
NAMES = {
    "functions": "サーバー（functions）",
    "site": "サイト（site。書き出すときだけ使う）",
    ".": "配信画面のアプリ（直下）",
    "tools/shorts/render/editor": "ショートの編集の道具",
    "tools/sprites": "画面の検査の道具",
}


def places(root: Path = ROOT) -> list:
    """git が持っている `package-lock.json` の置き場ぜんぶ。サーバーが先頭。"""
    got = subprocess.run(["git", "ls-files", "*package-lock.json"], cwd=root,
                         capture_output=True, text=True, check=True).stdout
    dirs = [str(Path(p).parent) for p in got.split()]
    return sorted(dirs, key=lambda d: (d != SERVER, d))


def parse(text: str):
    """`npm audit --json` の返りから（重大, 高）。**数えられていなければ None。**

    0 と「引けなかった」を混ぜない。口が落ちた回の返りは `error` を持ち、
    `metadata` を持たない。
    """
    try:
        v = json.loads(text)["metadata"]["vulnerabilities"]
        return int(v["critical"]), int(v["high"])
    except (ValueError, KeyError, TypeError):
        return None


def _npm(where: Path, *args) -> str:
    # `npm audit` は不具合が在ると 1 で終わる。終了コードでは判定しない（`parse` が見る）。
    # stderr は出さない（部品の名前が混じる。ログは公開）
    return subprocess.run(["npm", *args], cwd=where, capture_output=True,
                          text=True, timeout=600).stdout


def look(where: Path, npm=_npm) -> dict:
    """1か所を数える。`left` は、大きい版を変えない更新を当てたあとに残る数。

    当てるのは写しのほう。リポジトリのファイルは1文字も変えない。
    """
    ask = ("audit", "--package-lock-only", "--json")
    with tempfile.TemporaryDirectory() as tmp:
        for n in ("package.json", "package-lock.json", ".npmrc"):
            if (where / n).is_file():
                shutil.copy(where / n, tmp)
        box = Path(tmp)
        now = parse(npm(box, *ask, "--omit=dev"))
        every = parse(npm(box, *ask))
        npm(box, "audit", "fix", "--package-lock-only", "--ignore-scripts")
        left = parse(npm(box, *ask, "--omit=dev"))
    return {"now": now, "all": every, "left": left}


def section(rows: dict, today: date) -> str:
    """区画に書く字。`rows` は {置き場: look() の返り}。"""
    c, h = rows[SERVER]["now"]
    lines = ["## 部品（npm）の安全上の不具合", ""]
    if c + h:
        lines.append(f"**サーバーの部品の更新が要ります: 重大 {c}件・高 {h}件。** "
                     "直しかたは `docs/island-tickets.md` 4章「部品の更新」。")
    else:
        lines.append("サーバーの部品に、重大・高の不具合はありません。")
    lines += ["", "| 置き場 | 本番の重大 | 本番の高 | 同じ大きい版の中で直したあとに残る数 "
              "| 開発用も入れた重大・高 |", "| --- | ---: | ---: | ---: | ---: |"]
    for d, r in rows.items():
        lines.append(f"| {NAMES.get(d, d)} | {r['now'][0]} | {r['now'][1]} "
                     f"| {sum(r['left'])} | {sum(r['all'])} |")
    lines += ["", f"数えた日: {today}（毎週1回。10日より古ければ、数える仕組み "
              "`deps_audit.yml` が止まっている）。部品の名前と中身はここに書かない"
              "（手元で `npm audit` を引く）。"]
    return "\n".join(lines)


def splice(body: str, text: str) -> str:
    """本文の、**この区画の中だけ**を入れ替える。無ければ末尾に足す。"""
    block = f"{BEGIN}\n{text}\n{END}"
    body = body or ""
    a, b = body.find(BEGIN), body.find(END)
    if a < 0 or b < a:
        return body.rstrip() + "\n\n" + block + "\n"
    return body[:a] + block + body[b + len(END):]


def run(gh, text: str, apply: bool) -> str:
    """#664 の区画を合わせる。書いてよいかの見かたは `upkeep_watch` と同じ1本。"""
    n = upkeep_watch.ISSUE_NUMBER
    issue = gh.issue(n)
    ok, why = upkeep_watch.writable(issue)
    if not ok:
        # 書く先が無いまま緑で終わると、数えたものを誰も見られない
        raise ValueError(f"#{n} に書けません: {why}")
    want = splice(issue.get("body") or "", text)
    if not apply:
        logger.info("--apply を付けていないので書きません（付けると #%s の区画を書き換えます）", n)
        return "dry"
    gh.patch(n, {"body": want})
    logger.info("#%s の区画を書き換えました", n)
    return "update"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="#664 の区画を実際に書き換える")
    ap.add_argument("--no-github", action="store_true", help="数えて出すだけ")
    a = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(message)s")

    rows = {d: look(ROOT / d) for d in places()}
    blind = [d for d, r in rows.items() if None in r.values()]
    if blind or SERVER not in rows:
        print(f"::error::数えられませんでした: {', '.join(blind) or SERVER}（区画は書き換えません）")
        return 2
    text = section(rows, date.today())
    print(text)
    if a.no_github:
        return 0
    return run_watch.act(lambda gh: run(gh, text, a.apply),
                         f"issue #{upkeep_watch.ISSUE_NUMBER}", upkeep_watch.Gh, log=logger)


if __name__ == "__main__":
    sys.exit(main())
