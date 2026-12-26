#!/usr/bin/env python3
"""**ショートの週の1枚。** 先週の本の比・4週の途中・ショートから配信に来た視聴を、1つの表にする（#2017・決定の記録 0147）。

    python3 tools/shorts/metrics/weekly.py --dry-run        # issue に書かずに、表を標準出力へ（Actions の上。BigQuery に届く所）
    python3 tools/shorts/metrics/weekly.py --rows x.json    # BigQuery の代わりに、行の JSON から（手元の確かめ用。issue には書かない）

回すのは `.github/workflows/shorts_weekly.yml`（月曜の朝と、数字が BigQuery に入ったあと）。

- 出すのは**比と本数だけ**（リポジトリも issue も Actions のログも公開。生の数字は出さない）
- issue の**1つのコメントを書き直す**。足さない（足すとオーナーへ毎週知らせが飛ぶ）。同じ表を run の要約にも出す
- **読めなかったことを 0 と書かない。** 先週の行が無ければ「まだ読んでいません」、途中までなら「途中までしか読んでいません」と書いて終了コード 1
  （ワークフローは 1 を注意の1行にして、赤くしない。赤い run はメールになる）
- 勝ち負けは決めない。決めるのは4週に1回だけ（`docs/shorts.md` 6章）

0=書いた / 1=先週の数字がまだ無い・途中までしか無い（表にもそう書く） / 2=読めなかった・書けなかった（前の表は触らない）
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path[:0] = [str(HERE), str(ROOT / "python"), str(ROOT / "tools" / "shorts" / "script")]
import persona_ab  # noqa: E402
import seo_weekly as sw  # noqa: E402
import shorts_metrics as m  # noqa: E402

ISSUE = int(os.environ.get("SHORTS_WEEKLY_ISSUE", "2017"))


def read_rows() -> list:
    """BigQuery の行（週の1枚に要る列だけ）"""
    from google.cloud import bigquery
    return [dict(r) for r in bigquery.Client(project=m.PROJECT).query(m.week_sql()).result()]


def write(body: str, token: str) -> str:
    """自分の印のあるコメントを書き直す。無い回だけ1つ足す。一覧を読めなければ書かない"""
    coms = sw.comments(ISSUE, sw.REPO, token)
    if coms is None:
        raise sw.Unread("前のコメントを読めないので書かない（2つ目を足さないため）")
    mine = [c for c in coms if str(c.get("body", "")).startswith(m.WEEK_MARK)]
    if not mine:
        return sw.post(ISSUE, sw.REPO, token, body)
    code, got, _ = sw.http("PATCH", f"{sw.GH_API}/repos/{sw.REPO}/issues/comments/{mine[-1]['id']}", token, {"body": body})
    if code != 200 or not isinstance(got, dict):
        raise sw.Unread(f"コメントを書き直せなかった（{sw.why(code, got)}）")
    return got.get("html_url", "")


def main(argv: list | None = None) -> int:
    ap = argparse.ArgumentParser(description="ショートの週の1枚")
    ap.add_argument("--dry-run", action="store_true", help="issue に書かずに、表を標準出力へ")
    ap.add_argument("--rows", help="BigQuery の代わりに読む行の JSON（issue には書かない）")
    ap.add_argument("--today", help="今日の日付（日本時間。YYYY-MM-DD）")
    a = ap.parse_args(argv)
    today = a.today or datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d")
    try:
        rows = json.loads(Path(a.rows).read_text(encoding="utf-8")) if a.rows else read_rows()
        body, has_week = m.week_md(rows, m.ledger_heads(), persona_ab.load(), today)
    except Exception as e:  # noqa: BLE001  読めない訳は型の名前だけ（返事に数字が混ざりうる）
        print(f"::error::ショートの数字を読めなかった: {type(e).__name__}", file=sys.stderr)
        return 2
    code = 0 if has_week else 1
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write(body + "\n")
    if a.dry_run or a.rows:
        print(body)
        return code
    gh = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not gh:
        print("::error::GITHUB_TOKEN が無いので issue に書けない", file=sys.stderr)
        return 2
    try:
        print(f"#{ISSUE} に書いた: {write(body, gh)}")
    except sw.Unread as e:
        print(f"::error::{e}", file=sys.stderr)
        return 2
    return code


if __name__ == "__main__":
    sys.exit(main())
