"""島の書類の戻し（`game_v4_coop_repair.py`）と突き合わせ（`game_v4_coop_check.py`）を、偽の書類で確かめる。

    python3 python/admin/game_v4_coop_repair_selftest.py

**Firestore にも資格情報にも触らない。** 島の書類は、2026-12-21 に本番で見た形（いまの版のまとめに置き換えられた
Ver.4 の島。件数と公開の id だけ）をまねた偽物。

## 確かめるもの

1. 戻すと Ver.4 の形になる（`v` が 4・`counts` が数え札の合計・`open` と `first` はそのまま・前の値が `coopRepair` に残る）
2. 次の段の始まりの数が戻る（コンロ3 = コンロ2 の始まり + 要る量。旅枠2 はそのまま残る）
3. いまの版の計画（`field-2`・`hen-2`・形の違う名所）を `people` ごと外す
4. 突き合わせの道具が、島の数えと札の合計の食い違いを言う／出す行に uid が混ざらない
5. 突き合わせの道具が、建設中の名所の点・入れ残した回数・札より多く入れた種類を言う（決定の記録 0126）

## 対照（`BREAK=`。`docs/island-standards.md` §15）

  rebuild … 次の段の始まりの数を戻さない → [2] の1本だけが落ちる
  filter  … いまの版の計画を外さない → [3] の1本だけが落ちる
  plays   … 対象の無い数えを足さない → [5] の1本だけが落ちる
"""

import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
os.environ.setdefault("BQ_PROJECT_ID", "game-v4-coop-repair-selftest")

import game_v4_coop_check as chk  # noqa: E402
import game_v4_coop_repair as rp  # noqa: E402

BREAK = os.environ.get("BREAK", "")
UID = "fakeuid-alpha-0001"


def clobbered():
    """いまの版のまとめに置き換えられた島（本番 2026-12-21 の形をまねる）。"""
    return {
        "island": "balkans", "first": 1, "rolledAt": 9, "cooks": {"pasta": 3}, "errands": {}, "harvests": {},
        "open": {"stove-2": 5},
        "base": {"stove-2": {"cook": 24}, "stove-3": {"c:pasta": 1}, "trip-2": {"trip": 18},
                 "lane-3": {"edit": 0}, "white-stairs": {k: 0 for k in rp.COUNTS},
                 "field-2": {"c:wheat": 2}, "hen-2": {"e:near": 1}, "queue-diner": {"c:pasta": 4}},
        "people": {"stove-2": 4, "stove-3": 5, "trip-2": 4, "lane-3": 4, "white-stairs": 4,
                   "field-2": 2, "hen-2": 2, "queue-diner": 9},
    }


def shards():
    return [{"v": 4, "counts": {"cook": 100, "trip": 30, "gather": 800, "edit": 4}, "cooks": {"pasta": 100},
             "active": {UID: 1e15}},
            {"v": 4, "counts": {"cook": 63, "trip": 14, "dine": 16, "gather": 70}, "cooks": {"stew": 63}}]


def run_checks():
    fails = []

    def check(name, ok):
        print(("ok   " if ok else "FAIL ") + name)
        if not ok:
            fails.append(name)

    plan = rp.projects()
    d = clobbered()
    new, c = rp.repair(d, shards(), plan)
    check("[1] 戻すと Ver.4 の形になる",
          new["v"] == 4 and new["counts"]["cook"] == 163 and new["counts"]["trip"] == 44
          and new["open"] == d["open"] and new["first"] == d["first"]
          and new[rp.MARK]["before"]["base"] == d["base"] and new["cooks"] == {"pasta": 100, "stew": 63})
    need2 = rp.goal(plan["stove-2"]["base"], 4)
    check("[2] 次の段の始まりの数が戻る",
          new["base"].get("stove-3") == {"cook": 24 + need2} and new["people"].get("stove-3") == 5
          and new["base"].get("trip-2") == {"trip": 18} and "stove-3" in c["rebuilt"])
    check("[3] いまの版の計画を外す",
          not ({"field-2", "hen-2", "queue-diner"} & (set(new["base"]) | set(new["people"])))
          and "white-stairs" in new["base"] and "lane-3" in new["base"])
    secrets = set()
    lines = chk.island_lines("本番の島 balkans", d, shards(), 1e15, secrets)
    lines += chk.player_lines([("gp_" + UID, {"v": 4, "uid": UID, "hobbies": {"travel": 1},
                                             "trips": {"trip-1": {"endsAt": 1}},
                                             "ops": [{"op": "x", "got": {"trip": {}}}]})], 1e15, secrets)
    check("[4] 突き合わせが食い違いを言い、uid を出さない",
          any("食い違い cook,trip" in ln for ln in lines) and not chk.leaks(lines, secrets)
          and any("受け取っていない 1 件" in ln for ln in lines) and UID in secrets)
    sh = [{"v": 4, "counts": {"cook": 5, "gather": 3}, "plays": {"cook:d:stew": 3, "gather:m:tomato": 3}}]
    book = {"v": 4, "works": {"white-stairs": {"n": 40, "need": 5250}},
            "seen": {"cook": 1, "cook:d:stew": 1, "gather:m:tomato": 4}}
    works = chk.work_lines("島", book, chk.play_sums(sh, {"cook": 5, "gather": 3}))
    check("[5] 建設中の名所と、入れ残し・入れすぎを言う",
          works == ["島: 建設中の名所 white-stairs 40 / 5250 点",
                    "島: 名所に入れ残した遊び 3 回・札より多く入れた種類 gather"]
          and "控え（seen）なし" in chk.work_lines("島", {"works": {}}, {})[0])
    return fails


def drill():
    """対照: 壊した子が、狙った1本だけで落ちるか。"""
    want = {"rebuild": "[2] 次の段の始まりの数が戻る", "filter": "[3] いまの版の計画を外す",
            "plays": "[5] 建設中の名所と、入れ残し・入れすぎを言う"}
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
    if BREAK == "rebuild":
        plan0 = rp.projects()
        rp.projects = lambda: plan0
        rp.FACILITY = {}
    if BREAK == "filter":
        real = rp.repair

        def keep_all(d, sh, plan):
            new, c = real(d, sh, plan)
            new["base"] = {**d["base"], **new["base"]}
            return new, c
        rp.repair = keep_all
    if BREAK == "plays":
        sums = chk.play_sums
        chk.play_sums = lambda sh, counts: {k: n for k, n in sums(sh, counts).items() if ":" in k}
    fails = run_checks()
    if BREAK:
        return 1 if fails else 0
    if fails:
        return 1
    return 1 if drill() else 0


if __name__ == "__main__":
    sys.exit(main())
