"""Ver.4 への移行の下見（`game_v4_dryrun.py`）を、偽の書類で確かめる。

    python3 python/admin/game_v4_dryrun_selftest.py

**Firestore にも資格情報にも触らない。** 遊ぶ人・ジュエル・島・出品は全部ここで作った偽物。
変換そのもの（見本15件・冪等・突き合わせ・落とし穴）は `functions/selftest/game_v4_migrate_selftest.mjs`
が見る。ここは本番を読む側（写しの作り方・書かないこと・出す字）だけを見る。

## 確かめるもの

1. 写しの道: 人ごとの書類・ジュエルの台帳・島（書類の無い章の島の数え札も）・出品を、
   移行の道具（`store.ts` の `readSnapshot`）と同じ道で読む
2. Firestore の値（時刻・字の並び・参照）を JSON にできる形にする
3. 書く口を塞いだクライアント（`readonly`）で読め、書こうとすると止まる
4. 出す行に uid・書類 ID が1つも混ざらない。混ざったら止める側（`leaks`）が拾う
5. 写しを下見の道具（`functions/tools/game_v4_dryrun.mjs`）に通すと、件数の行だけが返る
   （`functions/lib` を tsc で書き出してから回す。そのため `selftest_runner.py` の
   `functions/lib` の列で1本ずつ回る）

## 対照（`BREAK=`。`docs/island-standards.md` §15）

  jewels … ジュエルの台帳を読まない → [1] の1本だけが落ちる
  plain  … 時刻をそのまま通す → [2] の1本だけが落ちる
  write  … 下見が読んだあとに目印を書きに行く → [3] の1本だけが落ちる
  leak   … `leaks` を何も拾わない形に差し替える → [4] の1本だけが落ちる
  tag    … 道具の行の頭を読み違える → [5] の1本だけが落ちる

親は対照を子で回して、**落ちた確かめの名前が狙った1本ちょうど**であることまで見る。
"""

import datetime
import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
# `_fs` は読み込むときに置き場の名前を要る。この見張りは BigQuery にも Firestore にも触らない
os.environ.setdefault("BQ_PROJECT_ID", "game-v4-dryrun-selftest")

import game_v4_dryrun as dry  # noqa: E402
from _fs import ReadOnly, readonly  # noqa: E402

BREAK = os.environ.get("BREAK", "")
T = 1_797_735_600_000  # 2026-12-20 03:00 UTC（移行の時刻の見本）
H = 3_600_000
U1, U2 = "fakeuid-alpha-0001", "fakeuid-bravo-0002"
G1 = "grant-zz-0001"
L1 = "listing-zz-0001"


class Snap:
    """読んだ書類1件。"""

    def __init__(self, doc_id, data):
        self.id = doc_id
        self._d = data
        self.exists = data is not None

    def to_dict(self):
        return None if self._d is None else dict(self._d)


class Coll:
    """偽の入れ物（道 → 中身の辞書を引く）。"""

    def __init__(self, store, path):
        self.store = store
        self.path = path

    def stream(self):
        depth = self.path.count("/") + 2
        for p in sorted(self.store):
            if p.startswith(self.path + "/") and p.count("/") + 1 == depth:
                yield Snap(p.rsplit("/", 1)[1], self.store[p])

    def document(self, doc_id):
        return Doc(self.store, f"{self.path}/{doc_id}")


class Doc:
    """偽の書類。書く口も持つ（塞がれていることを確かめるため）。"""

    def __init__(self, store, path):
        self.store = store
        self.path = path

    def get(self):
        return Snap(self.path.rsplit("/", 1)[1], self.store.get(self.path))

    def collection(self, name):
        return Coll(self.store, f"{self.path}/{name}")

    def set(self, v, merge=False):
        self.store[self.path] = v


class Client:
    """偽の Firestore。"""

    def __init__(self, store):
        self.store = store

    def collection(self, name):
        return Coll(self.store, name)


def player(uid, extra=None):
    """始めた人の書類（いまの形）。"""
    d = {"island": "balkans", "uid": uid, "made": T - 100 * H, "coins": 50,
         "bag": {"m:flour": 2}, "recipes": [], "xp": {"errand": 0, "cook": 0, "farm": 0, "pet": 0},
         "seeds": ["flour", "tomato"], "fert": 1, "tutorial": {"cook": False, "errand": False},
         "ops": [], "rev": 1}
    d.update(extra or {})
    return d


def store():
    """偽の本番。"""
    return {
        f"gamePlayers/balkans_{U1}": player(U1, {
            "hens": {"hen-1": {"tier": "s", "startedAt": T - 2 * H, "endsAt": T - H}}}),
        f"gamePlayers/balkans_{U2}": {"island": "balkans", "uid": U2, "jewelDebt": 3},
        f"gamePlayers/balkans_{U1}/jewels/{G1}": {"n": 30, "left": 30, "source": "tip"},
        f"gamePlayers/balkans_{U2}/jewels/grant-zz-0002": {"n": 5, "left": 0},
        "gameIsland/balkans/shards/0": {"cooks": {"assassins-pasta": 2}, "errands": {"s": 1},
                                        "harvests": {}, "active": {U1: T - H}},
        f"gameListings/{L1}": {"key": "m:flour", "price": 30, "step": 0, "qty": 1, "left": 1,
                               "sold": 0, "proceeds": 0, "live": True, "status": "open",
                               "seller": U1, "expiresAt": T + H},
    }


def run_checks():
    """確かめを全部回し、落ちたものの名前を返す。"""
    fails = []

    def check(name, ok):
        print(("ok   " if ok else "FAIL ") + name)
        if not ok:
            fails.append(name)

    src = store()
    snap, secrets = dry.snapshot(Client(dict(src)))
    check("[1] 写しの道（人・台帳・書類の無い島の数え札・出品）",
          set(snap) == set(src) and {U1, U2, G1, L1, f"balkans_{U1}"} <= secrets)

    when = datetime.datetime(2026, 12, 20, 3, 0, tzinfo=datetime.timezone.utc)
    got = dry.plain({"at": when, "xs": [when, b"\x01\x02"], "n": 3, "s": "x"})
    check("[2] 時刻は ms の数・字の並びは16進", got == {"at": T, "xs": [T, "0102"], "n": 3, "s": "x"})

    blocked = False
    try:
        readonly(Client({})).collection("gamePlayers").document("x").set({"a": 1})
    except ReadOnly:
        blocked = True
    try:
        snap2, _ = dry.snapshot(readonly(Client(dict(src))))
        through = snap2 == snap   # 塞いでも、塞がないときと同じものが読める
    except Exception as e:  # noqa: BLE001
        print("     塞いだクライアントで読めませんでした:", type(e).__name__, e)
        through = False
    body = (HERE / "game_v4_dryrun.py").read_text(encoding="utf-8")
    check("[3] 塞いだクライアントで読み、書けば止まる",
          blocked and through and "readonly(db())" in body)

    control = dry.leaks(["遊んだ人 " + U1], secrets)
    check("[4] uid・書類IDが出ない／混ざったら拾う", len(control) == 1)

    tsc = dry.FUNCTIONS / "node_modules" / ".bin" / "tsc"
    if shutil.which("node") and tsc.exists():
        subprocess.run([str(tsc), "-b"], cwd=dry.FUNCTIONS, check=True, capture_output=True,
                       timeout=600)
        rc, lines = dry.run_tool(snap, T)
        ok = (rc == 0 and any(ln.startswith("写す: 人=1 ") for ln in lines)
              and any(ln.startswith("突き合わせ C-12: 通る") for ln in lines)
              and len(lines) >= 12 and not dry.leaks(lines, secrets))
        if not ok:
            print("     下見の道具の行:", rc, lines[:4])
        check("[5] 下見の道具が件数の行だけを返す", ok)
    else:
        print("skip [5] node か functions の依存が無い")
    return fails


def drill():
    """対照: 壊した子が、狙った1本だけで落ちるか。"""
    want = {
        "jewels": "[1] 写しの道（人・台帳・書類の無い島の数え札・出品）",
        "plain": "[2] 時刻は ms の数・字の並びは16進",
        "write": "[3] 塞いだクライアントで読み、書けば止まる",
        "leak": "[4] uid・書類IDが出ない／混ざったら拾う",
        "tag": "[5] 下見の道具が件数の行だけを返す",
    }
    bad = []
    for b, name in want.items():
        r = subprocess.run([sys.executable, __file__], env={**os.environ, "BREAK": b},
                           capture_output=True, text=True, timeout=300)
        failed = [x[5:] for x in r.stdout.splitlines() if x.startswith("FAIL ")]
        ok = r.returncode == 1 and failed == [name]
        print(("ok   " if ok else "FAIL ") + f"対照 {b}: 落ちたもの {failed}")
        if not ok:
            bad.append(b)
    return bad


def main():
    if BREAK == "jewels":
        dry.JEWELS = "jewelz"
    if BREAK == "plain":
        orig = dry.plain
        dry.plain = lambda v: v if isinstance(v, datetime.datetime) else orig(v)
    if BREAK == "write":
        orig_snap = dry.snapshot

        def wrote(fs):
            out = orig_snap(fs)
            fs.collection("gameConfig").document("switch").set({"mode": "stop"})
            return out
        dry.snapshot = wrote
    if BREAK == "leak":
        dry.leaks = lambda lines, secrets: []
    if BREAK == "tag":
        dry.TAG = "件数:"
    fails = run_checks()
    if BREAK:
        return 1 if fails else 0
    if fails:
        return 1
    return 1 if drill() else 0


if __name__ == "__main__":
    sys.exit(main())
