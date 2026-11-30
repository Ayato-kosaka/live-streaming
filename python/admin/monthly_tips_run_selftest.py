"""月末の投げ銭ランキングの関所（`monthly_tips_run.doneru_gate()`。MR-4a）を、偽の札で確かめる。

    python3 python/admin/monthly_tips_run_selftest.py

終了コード 0=通った / 1=落ちた / **2=数えるものが無い・対照を当てられない**
（`docs/island-standards.md` §15）。

**BigQuery にも Firestore にも1バイトも触らない。** Firestore は偽物（`_fake_fs.FakeDb`）を
本物と同じ読み専用の口（`_fs.readonly`）に通して渡し、BigQuery（`monthly_tips_run.bq`）と
台帳の読み（`read_ledger`）と図鑑（`roster`）を差し替える。**判断の側は本物**——
`standing()` と `main()`、卓上カレンダーの `count()` と `main()` をそのまま呼ぶ。

## なぜ要るか（#406。決定の記録 0031）

Doneru の取り込みが 11/17 から止まっていたあいだの 11/28 に順位を数え、
11/18〜11/27 の Doneru が抜けたまま発表した。run は緑で、ログにも何も出なかった。

## 確かめるもの

| | 札（`islandDoneruHealth/last`） | 欲しい結果 |
| --- | --- | --- |
| 1 | `okDay` が期間の終わりの翌日（新しい） | 数える。`::error::` も `::warning::` も出ない |
| 2 | `okDay` が期間の終わりの日・期間の途中（古い） | `::error::` ちょうど1行で止める（1）。BigQuery を引かない。卓上カレンダーも止まる |
| 3 | 札が無い・`okDay` が読めない・未来・読みに行って落ちた | 同じく止める（1） |
| 4 | 古い・無い札に `{"doneru_stale_ok": true}` | `::warning::` で続ける。`true` 以外の字では止める |

## 対照（`BREAK=`。`docs/island-standards.md` §15）

`monthly_tips_run.py` の字を1か所ずつ当てはめた写しを読み、**落ちた確かめの名前が
狙ったものちょうど**であることまで見る。当たらなければ数字を1つも出さずに 2。

| 足 | 抜くと何が起きるか |
| --- | --- |
| `gate` | `standing()` が関所を通らない（11/28 の形） |
| `edge` | 終わりの日に入った札を「入りきった」と読む（その日の夜の寄付が抜ける） |
| `unread` | 札が無いことを見分けない |
| `stale` | `doneru_stale_ok` を見ない |
"""

import io
import logging
import os
import subprocess
import sys
import types
from contextlib import redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent          # python/admin
PY = HERE.parent                                # python
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(PY))
os.environ.setdefault("BQ_PROJECT_ID", "monthly-tips-run-selftest-reads-no-bigquery")

BREAK = os.environ.get("BREAK", "")

#: 対照 → (当てはめる字, 置きかえる字)。**どれも monthly_tips_run.py にちょうど1か所**
CUTS = {
    "gate": ("    doneru_gate(ro, d1, stale_ok)\n", "    pass\n"),
    "edge": ("elif date.fromisoformat(ok) <= end:", "elif date.fromisoformat(ok) < end:"),
    "unread": ("if not why and note is None:", "if False:"),
    "stale": ("    if stale_ok:\n", "    if False:\n"),
}

if BREAK:
    if BREAK not in CUTS:
        print(f"✕ 知らない対照: {BREAK}")
        sys.exit(2)
    _old, _new = CUTS[BREAK]
    _src = (HERE / "monthly_tips_run.py").read_text(encoding="utf-8")
    if _src.count(_old) != 1:
        print(f"✕ 対照を当てられない: monthly_tips_run.py に `{_old.strip()}` が"
              f" {_src.count(_old)} か所")
        sys.exit(2)
    _mod = types.ModuleType("monthly_tips_run")
    _mod.__file__ = str(HERE / "monthly_tips_run.py")
    exec(compile(_src.replace(_old, _new), _mod.__file__, "exec"), _mod.__dict__)
    sys.modules["monthly_tips_run"] = _mod

import calendar_top as ct  # noqa: E402
import monthly_tips_run as mtr  # noqa: E402
from _fake_fs import FakeDb, cid  # noqa: E402
from _fs import readonly  # noqa: E402
from monthly_tips import Roster  # noqa: E402

FAILED: list = []
SEEN: list = []


def ck(name: str, good: bool, got: str = "") -> None:
    """1件の確かめ。"""
    SEEN.append(name)
    print(f"  {'○' if good else '✕'} {name}" + (f" … {got}" if got and not good else ""))
    if not good:
        FAILED.append(name)


# ---------------------------------------------------------------- 偽の材料（ぜんぶ偽の字）

D0, D1 = "2026-10-31", "2026-11-27"          # 11/28 に数えた期間
ROSTER = Roster([{"id": "fake-char-aoi", "channelId": cid("aoi"), "channelName": "あおい",
                  "lookupKeys": []}])
CALLS: list = []


def fake_bq(sql: str, d0: str, d1: str) -> list:
    """問い合わせを偽の答えに差し替える。**引いたことを数える**（止めるときは0本のはず）。"""
    CALLS.append(sql)
    if sql is mtr.SQL_SC:
        return [{"cid": cid("aoi"), "handle": "あおい", "yen": 3000}]
    if sql is mtr.SQL_DN:
        return [{"name": "ちゃ", "yen": 1200}]
    if sql is mtr.SQL_FX:
        return []
    raise AssertionError("知らない問い合わせ")


mtr.bq = fake_bq
mtr.read_ledger = lambda _ro, d0, d1: []
mtr.roster = lambda _ro: ROSTER


def ro_of(note):
    """札を1枚入れた偽の Firestore を、**本物と同じ読み専用の口**に通す。None なら札なし。"""
    data = {} if note is None else {"islandDoneruHealth": {"last": dict(note)}}
    return readonly(FakeDb(data))


class Boom:
    """読みに行くと落ちる Firestore。落ちた字（偽の値）がログに出ないかも見る。"""

    def collection(self, _name):
        raise RuntimeError("fake-secret-value-must-not-leak")


def run(fn):
    """1回回して、(終了コード, 標準出力の行, 返り値) を返す。例外は名前で返す。"""
    out = io.StringIO()
    rc, got = 0, None
    CALLS.clear()
    try:
        with redirect_stdout(out):
            got = fn()
    except SystemExit as e:
        rc = e.code if isinstance(e.code, int) else 1
    except Exception as e:  # noqa: BLE001  壊した写しが落ちる形も、名前で拾う
        rc = f"例外 {type(e).__name__}"
    return rc, out.getvalue().splitlines(), got


def tagged(lines, tag: str) -> list:
    """`::error::` / `::warning::` の行だけ。"""
    return [ln for ln in lines if ln.startswith(f"::{tag}::")]


def stand(note, stale_ok=False, ro=None):
    """`standing()` を偽の札で回す。"""
    r = ro if ro is not None else ro_of(note)
    return run(lambda: mtr.standing(r, ROSTER, D0, D1, stale_ok=stale_ok))


def main_with(note, a: dict):
    """`monthly_tips_run.main()` を、偽の札と ARGS で回す。"""
    keep = (mtr.args, mtr.db)
    mtr.args = lambda: {"from": D0, "to": D1, **a}
    mtr.db = lambda: FakeDb({} if note is None else {"islandDoneruHealth": {"last": note}})
    try:
        return run(mtr.main)
    finally:
        mtr.args, mtr.db = keep


def calendar_with(note, a: dict):
    """卓上カレンダーの `main()` を、11月（11/1〜11/30）で回す。"""
    keep = (ct.args, ct.db)
    ct.args = lambda: {"from": "2026-11", "to": "2026-11", **a}
    ct.db = lambda: FakeDb({} if note is None else {"islandDoneruHealth": {"last": note}})
    try:
        return run(ct.main)
    finally:
        ct.args, ct.db = keep


# 確かめの名前（対照の表と同じ字を使う）
FRESH = "okDay が期間の終わりの翌日なら数える（BigQuery を引き、::error:: も ::warning:: も出ない）"
FRESH_MAIN = "main() も数えて JSON を出す（終了コード 0）"
EDGE = "okDay が期間の終わりの日と同じなら止める（その日の夜の寄付が抜けうる）"
OLD = "okDay が期間の途中（11/17）なら止める（終了コード 1）"
OLD_LINE = "止めるときは ::error:: ちょうど1行。入っている日・終わりの日・翌日・戻しかた（#406 / /doneru-cookie）つき"
OLD_NO_BQ = "止めるときは BigQuery を1本も引かない"
OLD_MAIN = "main() も止まり、JSON を出さない（終了コード 1）"
OLD_CAL = "卓上カレンダー（calendar_top）も同じ関所で止まる"
NONE = "札が無ければ止める（::error:: 1行・終了コード 1）"
BAD = "okDay が無い・日付でない・未来の日付でも止める（3とおり）"
BOOM = "読みに行って落ちても止める（型の名前だけ出し、落ちた字は出さない）"
STALE = "doneru_stale_ok なら古い札でも ::warning:: 1行で続ける（::error:: なし・順位は出る）"
STALE_NONE = "札が無くても doneru_stale_ok なら ::warning:: で続ける"
STALE_MAIN = "main() に {\"doneru_stale_ok\": true} で続き、JSON を出す"
STALE_STRICT = "true 以外（\"true\" の字・1）では止める"
STALE_CAL = "卓上カレンダーも {\"doneru_stale_ok\": true} を受けて続ける"


def main() -> int:
    print("=== 月末の投げ銭ランキングの関所（Doneru がいつまで入っているか）を確かめる ===")
    logging.getLogger("admin").setLevel(logging.CRITICAL)   # 数えた中身のログは見ない

    print("\n[1] 札が新しい")
    rc, lines, got = stand({"okDay": "2026-11-28"})
    ck(FRESH, rc == 0 and len(CALLS) == 3 and not tagged(lines, "error")
       and not tagged(lines, "warning") and bool(got) and len(got["rows"]) == 2,
       f"rc={rc} / 引いた {len(CALLS)} / {lines[:2]}")
    rc, lines, _ = main_with({"okDay": "2026-11-30"}, {})
    ck(FRESH_MAIN, rc == 0 and any(ln.startswith("JSON=") for ln in lines)
       and not tagged(lines, "error"), f"rc={rc} / {lines[:2]}")

    print("\n[2] 札が古い")
    rc, lines, _ = stand({"okDay": D1})
    ck(EDGE, rc == 1 and len(tagged(lines, "error")) == 1, f"rc={rc} / {lines[:2]}")
    rc, lines, _ = stand({"okDay": "2026-11-17"})
    ck(OLD, rc == 1, f"rc={rc}")
    err = tagged(lines, "error")
    ck(OLD_LINE, len(err) == 1 and len(lines) == 1
       and all(s in err[0] for s in ("2026-11-17", D1, "2026-11-28", "#406", "/doneru-cookie")),
       str(lines))
    ck(OLD_NO_BQ, rc == 1 and not CALLS, f"引いた {len(CALLS)}")
    rc, lines, _ = main_with({"okDay": "2026-11-17"}, {})
    ck(OLD_MAIN, rc == 1 and not any(ln.startswith("JSON=") for ln in lines)
       and len(tagged(lines, "error")) == 1, f"rc={rc} / {lines[:2]}")
    rc, lines, _ = calendar_with({"okDay": "2026-11-20"}, {})
    ck(OLD_CAL, rc == 1 and len(tagged(lines, "error")) == 1
       and not any(ln.startswith("JSON=") for ln in lines), f"rc={rc} / {lines[:2]}")

    print("\n[3] 札が無い・読めない")
    rc, lines, _ = stand(None)
    ck(NONE, rc == 1 and len(tagged(lines, "error")) == 1 and not CALLS, f"rc={rc} / {lines[:2]}")
    stops = 0
    for note in ({"lastOutcome": "ok"}, {"okDay": "11月17日"}, {"okDay": "2999-01-01"}):
        rc, lines, _ = stand(note)
        stops += rc == 1 and len(tagged(lines, "error")) == 1 and not CALLS
    ck(BAD, stops == 3, f"{stops} / 3")
    rc, lines, _ = stand(None, ro=Boom())
    text = "\n".join(lines)
    ck(BOOM, rc == 1 and len(tagged(lines, "error")) == 1 and "RuntimeError" in text
       and "fake-secret-value" not in text, text[:200])

    print("\n[4] doneru_stale_ok（下見）")
    rc, lines, got = stand({"okDay": "2026-11-17"}, stale_ok=True)
    ck(STALE, rc == 0 and len(tagged(lines, "warning")) == 1 and not tagged(lines, "error")
       and len(CALLS) == 3 and bool(got) and len(got["rows"]) == 2, f"rc={rc} / {lines[:2]}")
    rc, lines, _ = stand(None, stale_ok=True)
    ck(STALE_NONE, rc == 0 and len(tagged(lines, "warning")) == 1 and not tagged(lines, "error"),
       f"rc={rc} / {lines[:2]}")
    rc, lines, _ = main_with({"okDay": "2026-11-17"}, {"doneru_stale_ok": True})
    ck(STALE_MAIN, rc == 0 and any(ln.startswith("JSON=") for ln in lines)
       and len(tagged(lines, "warning")) == 1 and not tagged(lines, "error"),
       f"rc={rc} / {lines[:2]}")
    stops = 0
    for v in ("true", 1):
        rc, lines, _ = main_with({"okDay": "2026-11-17"}, {"doneru_stale_ok": v})
        stops += rc == 1 and len(tagged(lines, "error")) == 1
    ck(STALE_STRICT, stops == 2, f"{stops} / 2")
    rc, lines, _ = calendar_with({"okDay": "2026-11-20"}, {"doneru_stale_ok": True})
    ck(STALE_CAL, rc == 0 and len(tagged(lines, "warning")) == 1
       and any(ln.startswith("JSON=") for ln in lines), f"rc={rc} / {lines[:2]}")

    print()
    if not SEEN:
        print("✕ 確かめが1つもありませんでした")
        return 2
    if FAILED:
        print(f"✕ 通らなかった確かめ {len(FAILED)} 件: {', '.join(FAILED)}")
        return 1
    print(f"○ {len(SEEN)} 件ぜんぶ通りました")
    return 0


#: 対照 → 落ちてほしい確かめ（**ちょうどこれだけ**。並びは確かめの順）。
#: 関所を外すと、止める側も下見の側（`::warning::` を出すのも関所）も全部落ちる
CONTROLS = {
    "gate": [EDGE, OLD, OLD_LINE, OLD_NO_BQ, OLD_MAIN, OLD_CAL, NONE, BAD, BOOM,
             STALE, STALE_NONE, STALE_MAIN, STALE_STRICT, STALE_CAL],
    "edge": [EDGE],
    "unread": [NONE, STALE_NONE],
    "stale": [STALE, STALE_NONE, STALE_MAIN, STALE_CAL],
}


def controls() -> int:
    """対照を子で回す。落ちた確かめの名前が、狙ったものちょうどかを見る。"""
    print("\n=== 対照（壊した写しで回して、狙ったものだけが赤くなるか） ===")
    bad = 0
    for key, want in CONTROLS.items():
        p = subprocess.run([sys.executable, __file__], capture_output=True, text=True,
                           env={**os.environ, "BREAK": key}, timeout=120)
        red = [ln.strip()[2:].split(" … ")[0] for ln in p.stdout.splitlines()
               if ln.strip().startswith("✕ ") and "通らなかった" not in ln]
        good = p.returncode == 1 and red == want
        print(f"  {'○' if good else '✕'} BREAK={key}: 終了コード {p.returncode} / 赤 {len(red)}本"
              + ("" if good else f" … {red}"))
        bad += 0 if good else 1
    return bad


if __name__ == "__main__":
    rc = main()
    if rc == 0 and not BREAK:
        rc = 1 if controls() else 0
    sys.exit(rc)
