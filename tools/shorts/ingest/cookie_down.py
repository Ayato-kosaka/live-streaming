"""YouTube の Cookie がログアウトしている晩に、チケットを1本だけ開けておく（#1811）。

    python3 tools/shorts/ingest/cookie_down.py down    # 開く（閉じていれば開け直す。開いていれば何もしない）
    python3 tools/shorts/ingest/cookie_down.py up      # 開いていれば閉じる

呼ぶのは毎晩の取り込み（`schedule_fetch_chat.yml`）の、Cookie を数えた次の step。

**なぜ要るか。** 2026-12-26 から3晩、取り込みは「欠けているので書き戻さない」と正しく判断していたのに、
言った先がログの1行だけで、取り込み全体は緑のままだった。運営が気づくまで配信のコメントと字幕が止まっていた。
札 `ingest-down` は、セッションの頭（`.claude/hooks/session-start.sh`）がいちばん先に並べる。

オーナーはここからは呼ばない。運営が EC2 で画面を用意してから呼ぶ（`docs/island-standards.md` §18）。
届かなかったときは 1 で終わる。
"""
from __future__ import annotations

import json
import subprocess
import sys

MARK = "<!-- yt-cookie-down -->"
LABELS = ["ingest-down", "待ち-システム"]
TITLE = "YouTube の取り込みが止まっています（ログインの取り直しが必要）"
BODY = f"""{MARK}
YouTube が、取り込み専用アカウントのログインを受け付けていません。直るまで、配信のコメント・字幕・ショートの映像が入りません。

**運営へ**: `docs/shorts.md` 5章の手順で、EC2 の画面を出してからオーナーにログインをお願いする。
入ったあと、`streams/manifest.tsv` で3回失敗した行の回数を戻す。直った晩に、このチケットは自動で閉じます。
"""


def plan(issues: list[dict], what: str) -> tuple[str, int | None]:
    """(すること, 番号)。することは create / reopen / close / none。"""
    hit = [i for i in issues if "pull_request" not in i and MARK in (i.get("body") or "")]
    opened = sorted(i["number"] for i in hit if i["state"] == "open")
    closed = sorted(i["number"] for i in hit if i["state"] != "open")
    if what == "up":
        return ("close", opened[0]) if opened else ("none", None)
    if opened:
        return "none", opened[0]
    return ("reopen", closed[-1]) if closed else ("create", None)


def gh(*args: str, body: dict | None = None):
    r = subprocess.run(["gh", "api", *args, *(["--input", "-"] if body is not None else [])],
                       input=None if body is None else json.dumps(body), text=True,
                       capture_output=True, check=True)
    return json.loads(r.stdout) if r.stdout.strip() else None


def main(argv: list[str]) -> int:
    if len(argv) != 2 or argv[1] not in ("down", "up"):
        print(__doc__.splitlines()[0])
        return 2
    base = "repos/{owner}/{repo}/issues"
    try:
        do, n = plan(gh(f"{base}?labels=ingest-down&state=all&per_page=100"), argv[1])
        if do == "create":
            gh(base, body={"title": TITLE, "body": BODY, "labels": LABELS})
        elif do == "reopen":
            gh("-X", "PATCH", f"{base}/{n}", body={"state": "open", "body": BODY})
            gh(f"{base}/{n}/labels", body={"labels": LABELS})
        elif do == "close":
            gh("-X", "PATCH", f"{base}/{n}", body={"state": "closed", "state_reason": "completed"})
    except subprocess.CalledProcessError as e:
        print(f"::error::Cookie のチケットを合わせられなかった（gh の終了コード {e.returncode}）")
        return 1
    print(f"Cookie のチケット: {do}" + (f"（#{n}）" if n else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
