"""一般公開の戻し（`game_v4_release_reset.py`）を、偽の書類で確かめる。

    python3 python/admin/game_v4_release_reset_selftest.py

**Firestore にも資格情報にも触らない。** 人・島の書類は全部ここで作った偽物（`_fake_fs.FakeDb`）。

## 確かめるもの

1. 戻すものが戻る（レシピははじめの1品・趣味・導入・物語・島民経験値・島の open/base/people）
2. 残すものが1つも変わらない（コイン・持ち物・図鑑・着せ替え・ペット・習熟度ほか、戻す欄の外の全部。
   移行の前の書類は1バイトも変わらない）
3. 2回流しても同じ（2回目は1件も書かない）
4. 退避が残る（`releaseReset.before` が戻す前の値と同じ）
5. 試しの実行は何も書かない（書いた跡が0件・書く口が塞がれている）
6. 出す行に uid・書類 ID が混ざらない／目印が v4 のときは書かない

## 対照（`BREAK=`。`docs/island-standards.md` §15）

  keep … 戻したあとの値にコインを混ぜる（「残す」の守りを1つ外す）→ [2] の1本だけが落ちる
"""

import copy
import logging
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
os.environ.setdefault("BQ_PROJECT_ID", "game-v4-release-reset-selftest")

import game_v4_release_reset as rr  # noqa: E402
from _fake_fs import FakeDb  # noqa: E402

BREAK = os.environ.get("BREAK", "")
PRE = rr.ledger_prefix()
STARTER = rr.starter_recipe()
U1, U2, U3 = "fakeuid-alpha-0001", "fakeuid-bravo-0002", "fakeuid-charl-0003"


class Cap(logging.Handler):
    """出した行を拾う。"""

    def __init__(self):
        super().__init__()
        self.lines = []

    def emit(self, record):
        self.lines.append(record.getMessage())


def player(uid, v=4):
    return {
        "island": PRE, "uid": uid, "made": 1_700_000_000_000, "v": v, "rev": 3,
        "residentXp": 420, "xp": {"travel": 900, "cook": 1300, "gourmet": 0, "photo": 0, "pet": 50},
        "hobbies": {"travel": {"at": 1, "by": "switch"}, "cook": {"at": 1, "by": "switch"},
                    "pet": {"at": 1, "by": "switch"}},
        "recipes": [STARTER, "pasta", "stew", "lazy-bread"],
        "dex": {"d:pasta": 5, "m:flour": 6}, "best": {"d:pasta": 3}, "cooked": {"pasta": 4},
        "seen": ["d:pasta"], "coins": 12345, "bag": {"m:flour": 7, "d:pasta:3": 2},
        "bagAt": {"m:flour": 9}, "wear": {"item": "d:pasta", "x": 1, "y": 2, "s": 1, "pet": "kuro"},
        "pets": ["kuro"], "petState": {"kuro": {"bond": 30}}, "rares": {"gear": 1},
        "intro": {"done": {"walk": 5, "cook": 6}, "seen": {"walk": 1}},
        "story": {"done": {"trip:sofia": 7}, "items": ["recipe:stew"]},
        "trips": {"t1": {"city": None, "endsAt": 2}}, "edit": {"queue": [], "lanes": {}, "done": []},
        "legacy": {"x": 1}, "pre": {"v": 3},
    }


def island(v=4):
    return {
        "island": "balkans", "v": v, "first": 1_700_000_000_500, "rolledAt": 9,
        "counts": {"cook": 50, "trip": 30, "dine": 0, "shot": 0, "gather": 9, "edit": 2},
        "cooks": {"pasta": 50},
        "open": {"stove-2": 1, "stove-3": 2, "stove-4": 3, "stove-5": 4, "trip-2": 5,
                 "lane-2": 6, "plot-castle": 7},
        "base": {"stove-6": {"cook": 40}}, "people": {"stove-6": 3}, "legacy": {"field-9": 1},
    }


def world(mode="stop"):
    data = {
        "gamePlayers": {f"{PRE}_{U1}": player(U1), f"{PRE}_{U2}": player(U2),
                        f"{PRE}_{U3}": player(U3, v=3)},
        "gameIsland": {"balkans": island()},
        "gameConfig": {"switch": {"mode": mode}},
    }
    return FakeDb(data)


def call(db, apply, mode=None):
    log = logging.getLogger(f"rr-{id(db)}-{apply}")
    log.propagate = False
    cap = Cap()
    log.handlers = [cap]
    log.setLevel(logging.INFO)
    rc = rr.run(db, apply, log, now_ms=1_800_000_000_000)
    return rc, cap.lines


def run_checks():
    fails = []

    def check(name, ok):
        print(("ok   " if ok else "FAIL ") + name)
        if not ok:
            fails.append(name)

    db = world()
    orig = copy.deepcopy(db.data)
    rc, lines = call(db, True)
    p1 = db.data["gamePlayers"][f"{PRE}_{U1}"]
    isl = db.data["gameIsland"]["balkans"]
    check("[1] 戻すものが戻る",
          rc == 0 and p1["recipes"] == [STARTER] and p1["hobbies"] == {}
          and p1["intro"] == {"done": {}, "seen": {}} and p1["story"] == {"done": {}}
          and p1["residentXp"] == 0 and isl["open"] == {} and isl["base"] == {}
          and isl["people"] == {} and isl["first"] == orig["gameIsland"]["balkans"]["first"])

    def kept(col, doc_id, fields):
        a, b = orig[col][doc_id], db.data[col][doc_id]
        return all(a.get(k) == b.get(k) for k in set(a) | set(b) if k not in fields + (rr.MARK,))

    check("[2] 残すものが変わらない",
          kept("gamePlayers", f"{PRE}_{U1}", rr.PLAYER_FIELDS)
          and kept("gamePlayers", f"{PRE}_{U2}", rr.PLAYER_FIELDS)
          and kept("gameIsland", "balkans", rr.ISLAND_FIELDS)
          and db.data["gamePlayers"][f"{PRE}_{U3}"] == orig["gamePlayers"][f"{PRE}_{U3}"]
          and p1["xp"] == orig["gamePlayers"][f"{PRE}_{U1}"]["xp"] and p1["coins"] == 12345)

    after1 = copy.deepcopy(db.data)
    n1 = len(db.writes)
    rc2, lines2 = call(db, True)
    check("[3] 2回流しても同じ",
          rc2 == 0 and n1 == 3 and len(db.writes) == n1 and db.data == after1
          and any("戻し済み 2" in x for x in lines2))

    bp = p1.get(rr.MARK, {})
    bi = isl.get(rr.MARK, {})
    o1 = orig["gamePlayers"][f"{PRE}_{U1}"]
    oi = orig["gameIsland"]["balkans"]
    check("[4] 退避が残る",
          bp.get("at") == 1_800_000_000_000
          and bp.get("before") == {k: o1[k] for k in rr.PLAYER_FIELDS}
          and bi.get("before") == {k: oi.get(k) for k in rr.ISLAND_FIELDS})

    dry = world()
    dorig = copy.deepcopy(dry.data)
    rc3, lines3 = call(dry, False)
    check("[5] 試しの実行は何も書かない",
          rc3 == 0 and dry.writes == [] and dry.data == dorig
          and any("戻す 2" in x for x in lines3) and any("コンロ 4" in x for x in lines3)
          and any("戻すレシピ 6 件" in x for x in lines3)
          and any("移行の前 1 件" in x for x in lines3))

    v4 = world(mode="v4")
    rc4, _ = call(v4, True)
    secrets = {U1, U2, U3, f"{PRE}_{U1}", f"{PRE}_{U2}", f"{PRE}_{U3}"}
    allo = lines + lines2 + lines3
    check("[6] 素性が出ない／目印が v4 なら書かない",
          rr.leaks(allo, secrets) == [] and len(rr.leaks(["x " + U1], secrets)) == 1
          and rc4 == 1 and v4.writes == [])
    return fails


def drill():
    """対照: 壊した子が、狙った1本だけで落ちるか。"""
    want = {"keep": "[2] 残すものが変わらない"}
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
    if BREAK == "keep":
        real = rr.fresh_player
        rr.fresh_player = lambda s: {**real(s), "coins": 0}
    fails = run_checks()
    if BREAK:
        return 1 if fails else 0
    if fails:
        return 1
    return 1 if drill() else 0


if __name__ == "__main__":
    sys.exit(main())
