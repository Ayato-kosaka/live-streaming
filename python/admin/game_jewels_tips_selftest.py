"""投げ銭のジュエルを後から付ける道具（`game_jewels_tips.py`）の、相手と数の決めかたを偽の行で確かめる。

    python3 python/admin/game_jewels_tips_selftest.py

本番には触らない。見るのは、付ける相手（本番・払い済み・窓の中）、数（¥100 ごとに1つ。端数なし）、
操作の番号（同じ投げ銭からは同じ・投げ銭の ID を含まない・口の形に合う）、口の源の値が読めること。
対照は、守りを1つ外した形（返金・テスト・窓の外・額が読めない）を混ぜて、どれも残らないことで見る。
"""

import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

os.environ.setdefault("BQ_PROJECT_ID", "dummy")
import game_jewels_tips as T  # noqa: E402

OK = {"livemode": True, "status": "paid", "amount": 1250, "currency": "JPY", "uid": "u1", "paidAt": 2000}
bad = []


def ok(name: str, cond: bool) -> None:
    print(("ok  " if cond else "NG  ") + name)
    if not cond:
        bad.append(name)


rows, skipped = T.plan([
    ("cs_live_good", OK),
    ("cs_refund", {**OK, "status": "refunded"}),
    ("cs_dispute", {**OK, "status": "disputed"}),
    ("cs_test", {**OK, "livemode": False}),
    ("cs_old", {**OK, "paidAt": 999}),
    ("cs_yen", {**OK, "amount": "1000"}),
    ("cs_nouid", {**OK, "uid": ""}),
], 1000)
ok("付けるのは、本番で払われて返金されていない、窓の中の1件だけ", [r["session"] for r in rows] == ["cs_live_good"])
ok("額か uid が読めないものは、数えて飛ばす", skipped == 2)
ok("数は ¥100 ごとに1つで、端数は付かない", [T.jewels_for(y) for y in (0, 99, 100, 199, 1250, None)] == [0, 0, 1, 1, 12, 0])
op = T.op_of("cs_live_good")
ok("同じ投げ銭からは同じ番号。違えば違う番号", op == T.op_of("cs_live_good") != T.op_of("cs_live_other"))
ok("番号に投げ銭の ID が入らず、口の形に合う", "good" not in op and re.fullmatch(r"[A-Za-z0-9_-]{6,64}", op) is not None)
ok("台帳の接頭辞と、1回の上限を、口の源から読める",
   bool(T.one("v4/shape.ts", r'export const LEDGER_PREFIX(?:\s*:\s*string)?\s*=\s*"([^"]+)"'))
   and int(T.one("http.ts", r"export const OPERATOR_JEWELS_MAX\s*=\s*([0-9_]+)\s*;").replace("_", "")) > 0)
sys.exit(1 if bad else 0)
