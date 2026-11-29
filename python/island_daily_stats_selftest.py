"""毎晩の島の集計が出す「応援所の道のり」の1行を確かめる（#1480。決定の記録 0025）。

    python3 python/island_daily_stats_selftest.py

終了コード 0=通った / 1=抜けた / 2=確かめられなかった。

見ているもの:
  1. 段の並びを `functions/src/steps.ts` から読める（写しを持たない。読めなければ 2）
  2. 1行が道のりの順に並び、`day` `updatedAt` を出さない
  3. 表に無い名前も落とさず、後ろに並べる（数を黙って消さない）
  4. 対照: 並びを渡さないと字の順になる（並びが本当に効いていることを見る）
"""

import sys
import types
from pathlib import Path

import os

sys.path.insert(0, str(Path(__file__).resolve().parent))
# `config.py` は読み込んだ時点でプロジェクトIDを求める。**どこにもつながない**ので、名前だけ置く
os.environ.setdefault("BQ_PROJECT_ID", "selftest-none")

# **BigQuery と Firestore には触らない。** 読み込みだけ通すため、無い箱では偽の箱を置く
try:
    from google.cloud import bigquery, firestore  # noqa: F401
except ImportError:
    g = types.ModuleType("google")
    c = types.ModuleType("google.cloud")
    c.bigquery = types.ModuleType("google.cloud.bigquery")
    c.firestore = types.ModuleType("google.cloud.firestore")
    c.firestore.Client = object
    g.cloud = c
    sys.modules.update({
        "google": g, "google.cloud": c,
        "google.cloud.bigquery": c.bigquery, "google.cloud.firestore": c.firestore,
    })

import island_daily_stats as m  # noqa: E402

bad = 0


def check(name: str, good: bool, why: str = "") -> None:
    global bad
    print(f"  {'ok' if good else 'NG'}   {name}{'' if good else f' — {why}'}")
    if not good:
        bad += 1


order = m.step_order()
if not order or order[0] != "open":
    print(f"確かめられません: functions/src/steps.ts の STEPS が読めない（{order}）")
    sys.exit(2)
check("段の並びを steps.ts から読める", "pay" in order and "ask" in order, ",".join(order))

doc = {"day": "2026-11-28", "updatedAt": 1, "pay": 2, "amount": 5, "open": 12, "zzz_new": 1}
line = m.steps_line("2026-11-28", doc, order)
check("道のりの順に並び、表に無い名前は後ろ", line.endswith("open 12 → amount 5 → pay 2 → zzz_new 1"), line)
check("day と updatedAt を出さない", "updatedAt" not in line and "day " not in line, line)
plain = m.steps_line("2026-11-28", doc, [])
check("対照: 並びを渡さなければ字の順（並びが効いている）",
      plain.endswith("amount 5 → open 12 → pay 2 → zzz_new 1"), plain)
check("空の日は 0件と言う", m.steps_line("2026-11-28", {"day": "x"}, order).endswith("0件"))

sys.exit(1 if bad else 0)
