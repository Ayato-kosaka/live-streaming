"""**島に着いた人と、YouTube へ出た人の数（`islandFlow`）を、読める形にする。**（#1262・決定の記録 0125）

数えるのは口（`functions/src/flow.ts`）、読むのは2か所だけで、どちらもここを通す。

- 毎晩の島の集計（`island_daily_stats.py`）が、きのうの1行をログに出す（`line`）
- 週の表（`seo_weekly.py`）が、9節に1週ぶんを出す（`read`・`section`）

書類は1日1枚 `{day, updatedAt, land: {来かた: {面の道: 人数}}, out: {同じ形}}`。人の印は無い。

## 4つを書き分ける

| 状態 | 見分けかた | 書く字 |
| --- | --- | --- |
| まだ数えていない | いちばん古い書類より前の日・書類が1枚も無い | 「まだ数えていない」 |
| 0人 | 数え始めたあとの日で、その来かたの欄が無い | 0 |
| 読めなかった | Firestore が答えない・鍵が無い | 「読めなかった」 |
| 書類が無い | 数え始めたあとの日なのに、書類が無い（今週も前週も見る） | 「書類の無い日 N日」。1週まるごと無ければ、数を1つも書かない |

**数え始めた日を、日付で書き置かない。** 配った日はこちらの都合で動くので、いちばん古い書類から読む。

対照は `seo_weekly_selftest.py`（9節の足）と `island_daily_stats_selftest.py`。
"""

from __future__ import annotations

import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ts_read import read_array  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
KINDS_TS = ROOT / "site" / "content" / "kinds.ts"

DOCS = "projects/live-streaming-d3cac/databases/(default)/documents"
COLLECTION = "islandFlow"
# 1日1回の印（`islandRate/<種別>_<日>_<ハッシュ>`）の種別。字は口の `markOf`（`functions/src/flow.ts`）と同じ
EVENTS = ("land", "out")

# 来かたの名前。鍵と並びは口の `FLOW_SOURCES`（`functions/src/flow.ts`）と同じ（対照が突き合わせる）
SOURCES = {"search": "検索", "ai": "AI の回答", "youtube": "YouTube", "other": "そのほかのサイト", "none": "分からない（参照元なし）"}
# この表の主役。面ごとの表はこの2つだけで数える
GOAL = ("search", "ai")
TOP = 10
MARKS = tuple(f"flow-{e}-{s}" for e in EVENTS for s in SOURCES)


def total(doc: dict, event: str, source: str) -> int:
    """1日の書類から、来かた1つの人数（面をまたいで足す）"""
    return sum(int(n) for n in ((doc.get(event) or {}).get(source) or {}).values())


def line(day: str, doc: dict | None) -> str:
    """毎晩のログの1行。**書類が無い日は「書類なし」**（0人と、まだ数えていないを分ける）"""
    head = f"島に着いた人→YouTube へ出た人 {day}（JST）: "
    if doc is None:
        return head + "書類なし"
    return head + "・".join(f"{name} {total(doc, 'land', s)}→{total(doc, 'out', s)}" for s, name in SOURCES.items())


# ---- Firestore を読む（REST。週の表の job には google-cloud-firestore を入れていない） ----

def plain(v: dict):
    """REST の値を、ふつうの値に"""
    if "mapValue" in v:
        return {k: plain(x) for k, x in ((v["mapValue"] or {}).get("fields") or {}).items()}
    if "integerValue" in v:
        return int(v["integerValue"])
    return next(iter(v.values()), None)


def read(call, days: list[date]) -> tuple[date | None, dict[date, dict]]:
    """（いちばん古い書類の日, 日 → 書類）。`call(method, path, body)` は読めなければ投げる"""
    got = call("GET", f"{DOCS}/{COLLECTION}?pageSize=1&mask.fieldPaths=day", None) or {}
    names = [d["name"].rsplit("/", 1)[1] for d in got.get("documents") or []]
    if not names:
        return None, {}
    rows = call("POST", f"{DOCS}:batchGet", {"documents": [f"{DOCS}/{COLLECTION}/{d.isoformat()}" for d in days]}) or []
    docs = {date.fromisoformat(r["found"]["name"].rsplit("/", 1)[1]): plain({"mapValue": r["found"]})
            for r in rows if "found" in r}
    return date.fromisoformat(names[0]), docs


# ---- 表にする ----

def kind_of(path: str, kinds: list[tuple[str, str]]) -> str:
    """面の種類（`site/content/kinds.ts` の表）。名前の段の少ない型から当てる"""
    a = [s for s in path.split("/") if s]
    for route, kind in kinds:
        b = [s for s in route.split("/") if s]
        if len(a) == len(b) and all(y.startswith("<") or x == y for x, y in zip(a, b)):
            return kind
    return "そのほか"


def route_kinds() -> list[tuple[str, str]]:
    got = read_array(KINDS_TS.read_text(encoding="utf-8"), "KINDS", keys=("route", "kind"), id_key="route")
    return sorted(((r["route"], r["kind"]) for r in got.rows), key=lambda r: r[0].count("<"))


def rate(land: int, out: int) -> str:
    return f"{out / land:.0%}" if land else "—"


def _span(rng: tuple[date, date]) -> list[date]:
    return [rng[0] + timedelta(days=i) for i in range((rng[1] - rng[0]).days + 1)]


def _md(d: date) -> str:
    return f"{d.month}/{d.day}"


def section(first: date | None, docs: dict[date, dict], now: tuple[date, date], prev: tuple[date, date], table) -> list[str]:
    """9節の中身。`table(head, rows)` は週の表の組みかた"""
    if first is None or first > now[1]:
        since = f"数え始めは {first.isoformat()}" if first else "数えた日が1日も無い"
        return [f"**まだ数えていない**（{since}）。0 ではない。"]
    week = [d for d in _span(now) if d >= first]
    before = [d for d in _span(prev) if d >= first]
    out = []
    if first > now[0]:
        out.append(f"数え始めは {first.isoformat()}。この週のうち {(first - now[0]).days}日は**まだ数えていない**（下の数に入っていない）。\n")
    # 数え始めたあとに書類の無い日。1人も来ない日はまず無いので、0 と書いて終わりにしない
    hole = [d for d in week if d not in docs]
    if len(hole) == len(week):
        return [f"**書類が1枚も無い**（{_md(week[0])}〜{_md(week[-1])}）。口が止まっていたか、1人も来なかった。0人とは言えない。"]
    if hole:
        out.append(f"**書類の無い日が {len(hole)}日ある**（{'・'.join(map(_md, hole))}）。1人も来なかったか、口が止まっていた。\n")

    def sums(days: list[date], sources) -> tuple[int, int]:
        return tuple(sum(total(docs.get(d, {}), e, s) for d in days for s in sources) for e in ("land", "out"))

    lost = sum(d not in docs for d in before)

    def row(name: str, sources) -> list[str]:
        land, went = sums(week, sources)
        if not before:
            was = "まだ数えていない"
        elif lost == len(before):
            was = "書類なし"
        else:
            a, b = sums(before, sources)
            was = f"{a:,} → {b:,}（{rate(a, b)}）" + ("・途中から" if len(before) < 7 else "") + (f"・書類の無い日 {lost}日" if lost else "")
        return [name, f"{land:,}", f"{went:,}", rate(land, went), was]

    out.append(table(["来かた", "着いた人", "YouTube へ出た人", "率", "前週"],
                     [row("**検索と AI**", GOAL)] + [row(name, (s,)) for s, name in SOURCES.items()]))

    # 着いた面ごと。検索と AI から着いた分だけ
    pages: dict[str, dict[str, int]] = {}
    for d in week:
        for s in GOAL:
            for e in ("land", "out"):
                for p, n in (((docs.get(d) or {}).get(e) or {}).get(s) or {}).items():
                    c = pages.setdefault(p, {"search": 0, "ai": 0, "land": 0, "out": 0})
                    c[e] += int(n)
                    if e == "land":
                        c[s] += int(n)
    if not pages:
        return out + ["\n検索と AI から着いた人は、この週は 0人。"]
    kinds = route_kinds()
    by: dict[str, list[int]] = {}
    for p, c in pages.items():
        t = by.setdefault(kind_of(p, kinds), [0, 0, 0])
        t[0], t[1], t[2] = t[0] + 1, t[1] + c["land"], t[2] + c["out"]
    out.append("\n検索と AI から着いた面の種類:\n")
    out.append(table(["面の種類", "面の数", "着いた人", "YouTube へ出た人", "率"],
                     [[k, f"{n:,}", f"{a:,}", f"{b:,}", rate(a, b)]
                      for k, (n, a, b) in sorted(by.items(), key=lambda x: (-x[1][1], x[0]))]))
    rank = sorted(pages.items(), key=lambda x: (-x[1]["land"], -x[1]["out"], x[0]))
    out.append(f"\n検索と AI から着いた面（多い順に{TOP}まで）:\n")
    out.append(table(["着いた面", "検索から", "AI から", "YouTube へ出た人", "率"],
                     [[f"`{p}`", f"{c['search']:,}", f"{c['ai']:,}", f"{c['out']:,}", rate(c["land"], c["out"])]
                      for p, c in rank[:TOP]]))
    if len(rank) > TOP:
        rest = rank[TOP:]
        out.append(f"\nほか {len(rest)}面: {sum(c['land'] for _, c in rest):,}人 → {sum(c['out'] for _, c in rest):,}人")
    out.append("\n人数は1日ごとに数えて足したもの（同じ人が2日来れば2）。YouTube へ出た人は、押した面ではなく着いた面に付けている。")
    return out
