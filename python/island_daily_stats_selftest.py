"""毎晩の島の集計が出す「応援所の道のり」の1行を確かめる（#1480。決定の記録 0028）。

    python3 python/island_daily_stats_selftest.py

終了コード 0=通った / 1=抜けた / 2=確かめられなかった。

見ているもの:
  1. 段の並びを `functions/src/steps.ts` から読める（写しを持たない。読めなければ 2）
  2. 1行が道のりの順に並び、`day` `updatedAt` を出さない
  3. 表に無い名前も落とさず、後ろに並べる（数を黙って消さない）
  4. 島に着いた人→YouTube へ出た人の1行（#1262。決定の記録 0125）が、面をまたいで足し、
     面の道を出さず、書類の無い日を 0 と書かない
  5. 着いた・出たの1日1回の印のうち、きのうより前のものを全部消す。きのう・きょうの印と、
     ほかの種別の印には触らない。消せない晩も集計は止めない（決定の記録 0125・/privacy）
  6. 対照: 並びを渡さないと字の順になる（並びが本当に効いていることを見る）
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

doc = {"day": "2026-11-28", "updatedAt": 1, "pay": 3, "amount": 5, "open": 12, "zzz_new": 1}
line = m.steps_line("2026-11-28", doc, order)
check("道のりの順に並び、表に無い名前は後ろ", line.endswith("open 12 → amount 5 → pay 3 → zzz_new 3人未満"), line)
check("day と updatedAt を出さない", "updatedAt" not in line and "day " not in line, line)
plain = m.steps_line("2026-11-28", doc, [])
check("対照: 並びを渡さなければ字の順（並びが効いている）",
      plain.endswith("amount 5 → open 12 → pay 3 → zzz_new 3人未満"), plain)
check("空の日は 0件と言う", m.steps_line("2026-11-28", {"day": "x"}, order).endswith("0件"))

import island_flow  # noqa: E402

flow = {"day": "2026-12-24", "updatedAt": 1, "land": {"search": {"/a": 3, "/b": 1}, "none": {"/": 5}}, "out": {"search": {"/b": 3}}}
line = island_flow.line("2026-12-24", flow)
check("着いた→出たを、来かたごとに面をまたいで足す", "検索 4→3・" in line and "AI の回答 0→0" in line and "5→0" in line, line)
few = island_flow.line("2026-12-24", {"land": {"search": {"/a": 2}}, "out": {"search": {"/a": 1}}})
check("1人・2人は伏せる（ログは公開）", "検索 3人未満→3人未満・" in few and "AI の回答 0→0" in few, few)
check("面の道を出さない", "/a" not in line and "/b" not in line, line)
none = island_flow.line("2026-12-24", None)
check("書類の無い日は「書類なし」（0 と書かない）", none.endswith("書類なし") and "→0" not in none, none)



# ---- 印の片づけ。書類IDの範囲で引く、偽の置き場 ----

class Doc:
    def __init__(self, box, name):
        self.box, self.name, self.reference = box, name, self


class Query:
    def __init__(self, box, terms=(), top=None):
        self.box, self.terms, self.top = box, terms, top

    def where(self, field, op, ref):
        assert field == "__name__" and op in (">=", "<"), (field, op)
        return Query(self.box, (*self.terms, (op, ref.name)), self.top)

    def limit(self, n):
        return Query(self.box, self.terms, n)

    def document(self, name):
        return Doc(self.box, name)

    def stream(self):
        hit = [n for n in sorted(self.box) if all(n >= v if op == ">=" else n < v for op, v in self.terms)]
        return iter([Doc(self.box, n) for n in hit[:self.top]])


class Batch:
    def __init__(self):
        self.docs = []

    def delete(self, ref):
        self.docs.append(ref)

    def commit(self):
        assert len(self.docs) <= 500, "1回に載るのは500件まで"
        for d in self.docs:
            d.box.discard(d.name)


class Db:
    def __init__(self, box, broken=False):
        self.box, self.broken = box, broken

    def collection(self, name):
        assert name == "islandRate", name
        return Query(self.box)

    def batch(self):
        if self.broken:
            raise RuntimeError("no")
        return Batch()


from datetime import datetime, timedelta, timezone  # noqa: E402

today = datetime.now(timezone(timedelta(hours=9)))
ago = [(today - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(5)]
if len(island_flow.SWEEP) != 11 or island_flow.SWEEP[-1] != "tally":
    print(f"確かめられません: 印の種別が11でない（{island_flow.SWEEP}）")
    sys.exit(2)
old = {f"{k}_{d}_{i:032x}" for k in island_flow.SWEEP for d in ago[2:] for i in range(3)}
old |= {f"flow-land-search_{ago[2]}_{i:032x}" for i in range(900)}
kept = {f"{k}_{d}_{1:032x}" for k in island_flow.SWEEP for d in ago[:2]}
kept |= {f"{k}_{ago[4]}_x" for k in ("step-open", "visit", "flown", "game-me")}
box = old | kept
n = m.sweep_flow_marks(Db(box))
check("きのうより前の印が1枚も残らない", not box & old and n == len(old), f"{len(box & old)}枚 残った・消した {n}")
check("きのう・きょうの印と、ほかの種別には触らない", box == kept, str(sorted(kept - box)[:3]))
box = set(old)
check("消せない晩も、集計を止めない", m.sweep_flow_marks(Db(box, broken=True)) == 0 and box == old)
src = (Path(__file__).resolve().parent / "island_daily_stats.py").read_text(encoding="utf-8")
check("毎晩の集計が、片づけを呼んでいる", "\n    sweep_flow_marks(db)\n" in src.split("def main()", 1)[1])
ts = (Path(__file__).resolve().parent.parent / "functions/src/flow.ts").read_text(encoding="utf-8")
check("印の種別と書類IDの字が、口と同じ", "const kind = `flow-${ev}-${from}`;" in ts and "id: `${kind}_${day}_${hash}`" in ts)
tally = (Path(__file__).resolve().parent.parent / "functions/src/tally.ts").read_text(encoding="utf-8")
check("届けた回数の印の書類IDの字が、口と同じ", "doc(`tally_${day}_${hash}`)" in tally)

sys.exit(1 if bad else 0)
