"""切り替えの入口2つ（`game_v4_switch.py`・`game_v4_migrate.py`）の守りを、偽の書類で確かめる。

    python3 python/admin/game_v4_cutover_selftest.py

**Firestore にも資格情報にも Node にも触らない。** 目印の書類は `_fake_fs.FakeDb`、移行の道具は偽の回し役。

## 確かめるもの

1. 目印: 読むだけ（`{}`）は1バイトも書かない
2. 目印: 知らない段・知らない入力・読めない T を断る
3. 目印: `v4` からは戻さない（`v3`・`stop`・`v4` の書き直しを全部断る。VM-35）
4. 目印: 段の順に進む（無い → stop → check → v4）。段を飛ばさない・T を変えない・市場を止める時刻を消さない
5. 移行: 目印が `stop` で読めるときだけ書く形を呼ぶ（それ以外は道具を起こしもしない）。下見はどの段でも回る
6. 移行: 出す行に、人を指しうる長い字が混ざったら1行も出さない

## 対照（`BREAK=`。`docs/island-standards.md` §15）

  read   … 読むだけのときに、いまの段を書き戻す            → [1] の1本だけが落ちる
  mode   … 知らない段を受ける                              → [2] の1本だけが落ちる
  v4back … いまの v4 を check と読み違える（戻せてしまう） → [3] の1本だけが落ちる
  gate   … 移行の入口の「stop のときだけ」を外す           → [5] の1本だけが落ちる
"""

import copy
import logging
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
os.environ.setdefault("BQ_PROJECT_ID", "game-v4-cutover-selftest")

import game_v4_migrate as mg  # noqa: E402
import game_v4_switch as sw  # noqa: E402
from _fake_fs import FakeDb  # noqa: E402

BREAK = os.environ.get("BREAK", "")
T = 1_797_778_800_000  # 偽の T
MARKET = 1_797_000_000_000


class Cap(logging.Handler):
    def __init__(self):
        super().__init__()
        self.lines = []

    def emit(self, record):
        self.lines.append(record.getMessage())


def logger(tag):
    log = logging.getLogger(f"cut-{tag}")
    log.propagate = False
    cap = Cap()
    log.handlers = [cap]
    log.setLevel(logging.INFO)
    return log, cap


def world(doc):
    return FakeDb({"gameConfig": {"switch": copy.deepcopy(doc)}} if doc is not None else {})


def put(db, a):
    log, cap = logger(f"sw-{id(db)}-{len(db.writes)}")
    return sw.run(db, a, log), cap.lines


def migrate(mode_doc, apply):
    db = world(mode_doc)
    calls = []

    def runner(mode, now_ms, run_id):
        calls.append(mode)
        return 0, ["回し方: x 通った: はい", "書いた: 3"]

    log, cap = logger(f"mg-{id(db)}")
    rc = mg.run(db, apply, log, runner, 1_800_000_000_000)
    return rc, calls, db.writes, cap.lines


def run_checks():
    fails = []

    def check(name, ok):
        print(("ok   " if ok else "FAIL ") + name)
        if not ok:
            fails.append(name)

    docs = [None, {"mode": "v3"}, {"mode": "stop", "cutoverAt": T},
            {"mode": "check", "cutoverAt": T}, {"mode": "v4", "cutoverAt": T}]

    ok1 = True
    for d in docs:
        db = world(d)
        rc, lines = put(db, {})
        ok1 = ok1 and rc == 0 and db.writes == [] and any("読むだけ" in x for x in lines)
    check("[1] 読むだけは書かない", ok1)

    ok2 = True
    for a in ({"mode": "open"}, {"mode": "v5", "cutoverAt": T}, {"mode": None},
              {"mode": "stop", "cutoverAt": T, "force": True},
              {"mode": "stop", "cutoverAt": "2026-12-20T00:00:00"},
              {"mode": "stop", "cutoverAt": True}):
        db = world({"mode": "v3"})
        rc, _ = put(db, a)
        ok2 = ok2 and rc == 1 and db.writes == []
    check("[2] 知らない段・入力・T を断る", ok2)

    ok3 = True
    for a in ({"mode": "v3"}, {"mode": "stop", "cutoverAt": T}, {"mode": "check"},
              {"mode": "v4"}, {"mode": "v4", "cutoverAt": T + 1}):
        db = world({"mode": "v4", "cutoverAt": T})
        rc, lines = put(db, a)
        ok3 = ok3 and rc == 1 and db.writes == []
    check("[3] v4 からは戻さない", ok3)

    db = world({"mode": "v3", "marketStopAt": MARKET})
    steps = [put(db, {"mode": "stop", "cutoverAt": "2026-12-20T00:00:00+09:00"})[0],
             put(db, {"mode": "check"})[0], put(db, {"mode": "v4"})[0]]
    final = db.data["gameConfig"]["switch"]
    want_t = sw.parse_t("2026-12-20T00:00:00+09:00")
    skip = world({"mode": "stop", "cutoverAt": T})
    rs = put(skip, {"mode": "v4"})[0]
    rt = put(world({"mode": "stop", "cutoverAt": T}), {"mode": "check", "cutoverAt": T + 1})[0]
    rn = put(world(None), {"mode": "stop"})[0]
    rc0 = put(world(None), {"mode": "check", "cutoverAt": T})[0]
    check("[4] 段の順に進む・飛ばさない・T を変えない",
          steps == [0, 0, 0] and final == {"mode": "v4", "cutoverAt": want_t, "marketStopAt": MARKET}
          and len(db.writes) == 3 and all(w["merge"] for w in db.writes)
          and set(db.writes[1]["patch"]) == {"mode"}
          and rs == 1 and skip.writes == [] and rt == 1 and rn == 1 and rc0 == 1)

    ok5 = True
    for d in docs:
        rc, calls, writes, _ = migrate(d, True)
        is_stop = d is not None and d.get("mode") == "stop"
        ok5 = ok5 and writes == [] and (
            (rc == 0 and calls == ["apply"]) if is_stop else (rc == 1 and calls == []))
        rcd, callsd, writesd, _ = migrate(d, False)
        ok5 = ok5 and rcd == 0 and callsd == ["dry"] and writesd == []
    check("[5] 移行は stop のときだけ書く", ok5)

    db = world({"mode": "stop", "cutoverAt": T})
    log, cap = logger("leak")
    rcl = mg.run(db, True, log, lambda *_: (0, ["書いた: 2", "x fakeuidAlphaBravoCharlie0001"]),
                 1_800_000_000_000)
    check("[6] 人を指しうる字を出さない",
          rcl == 2 and not any("fakeuid" in x for x in cap.lines)
          and mg.leaks(["突き合わせ C-01: 通る", "予定: players=6 island=1"]) == [])
    return fails


def drill():
    want = {"read": "[1] 読むだけは書かない", "mode": "[2] 知らない段・入力・T を断る",
            "v4back": "[3] v4 からは戻さない", "gate": "[5] 移行は stop のときだけ書く"}
    bad = []
    for b, name in want.items():
        r = subprocess.run([sys.executable, __file__], env={**os.environ, "BREAK": b},
                           capture_output=True, text=True, timeout=120)
        failed = [x[5:] for x in r.stdout.splitlines() if x.startswith("FAIL ")]
        ok = r.returncode == 1 and failed == [name]
        print(("ok   " if ok else "FAIL ") + f"対照 {b}: 落ちたもの {failed}")
        if not ok:
            bad.append(b)
    return bad


def main():
    real = sw.decide
    if BREAK == "read":
        sw.decide = lambda cur, a: real(cur, a) if a else ({"mode": cur["mode"] or "v3"}, "書く")
    elif BREAK == "mode":
        sw.MODES = sw.MODES + ("open", "v5")
        sw.FROM = {**sw.FROM, "open": (None, "v3"), "v5": (None, "v3")}
    elif BREAK == "v4back":
        sw.decide = lambda cur, a: real({**cur, "mode": "check" if cur["mode"] == "v4" else cur["mode"]}, a)
    elif BREAK == "gate":
        mg.may_apply = lambda mode: True
    fails = run_checks()
    if BREAK:
        return 1 if fails else 0
    if fails:
        return 1
    return 1 if drill() else 0


if __name__ == "__main__":
    sys.exit(main())
