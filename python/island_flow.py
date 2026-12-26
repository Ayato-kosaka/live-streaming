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
# 毎晩消す印。`tally` は「この端末はきょう何回届けたか」（`functions/src/tally.ts`。決定の記録 0143）
SWEEP = (*MARKS, "tally")


def total(doc: dict, event: str, source: str) -> int:
    """1日の書類から、来かた1つの人数（面をまたいで足す）"""
    return sum(int(n) for n in ((doc.get(event) or {}).get(source) or {}).values())


# 公開の場所（Actions のログ・issue）に出してよい、いちばん小さい人数。これより少ない数は、誰のことか当てられうる（決定の記録 0143）
FEW = 3


def veil(n: int) -> str:
    """人数を、公開してよい字に。**1人・2人は伏せる。0 は 0**（誰のことでもない）"""
    return f"{n:,}" if n == 0 or n >= FEW else f"{FEW}人未満"


HID = "伏せた"


def split(parts: list[int]) -> list[str]:
    """合計と並べて出す内訳を、公開してよい字に。**合計から引いて伏せた数が出ないように**、足りなければ小さいほうからもう1つ伏せる。

    伏せた所は全部同じ字にする（どれが1人・2人かも言わない）。合計そのものが伏せてあるときは、1つずつ伏せるだけでよい
    """
    few = [n for n in parts if 0 < n < FEW]
    if not few or sum(parts) < FEW:
        return [veil(n) for n in parts]
    floor = 0
    # 1つだけ・全部1人・全部2人なら、合計との差でちょうどの数が出る
    if len(few) == 1 or sum(few) in (len(few), 2 * len(few)):
        floor = min((n for n in parts if n >= FEW), default=0)
    return [HID if 0 < n < FEW or n == floor > 0 else f"{n:,}" for n in parts]


def line(day: str, doc: dict | None) -> str:
    """毎晩のログの1行。**書類が無い日は「書類なし」**（0人と、まだ数えていないを分ける）"""
    head = f"島に着いた人→YouTube へ出た人 {day}（JST）: "
    if doc is None:
        return head + "書類なし"
    return head + "・".join(f"{name} {veil(total(doc, 'land', s))}→{veil(total(doc, 'out', s))}" for s, name in SOURCES.items())


# ---- Firestore を読む（REST。週の表の job には google-cloud-firestore を入れていない） ----

def plain(v: dict):
    """REST の値を、ふつうの値に"""
    if "mapValue" in v:
        return {k: plain(x) for k, x in ((v["mapValue"] or {}).get("fields") or {}).items()}
    if "integerValue" in v:
        return int(v["integerValue"])
    return next(iter(v.values()), None)


def read(call, days: list[date], collection: str = COLLECTION) -> tuple[date | None, dict[date, dict]]:
    """（いちばん古い書類の日, 日 → 書類）。日ごとの人数の入れ物なら、どれでも読める（`collection`）。`call(method, path, body)` は読めなければ投げる"""
    got = call("GET", f"{DOCS}/{collection}?pageSize=1&mask.fieldPaths=day", None) or {}
    names = [d["name"].rsplit("/", 1)[1] for d in got.get("documents") or []]
    if not names:
        return None, {}
    rows = call("POST", f"{DOCS}:batchGet", {"documents": [f"{DOCS}/{collection}/{d.isoformat()}" for d in days]}) or []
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
    """率。**どちらかを伏せるなら、率も出さない**（率と片方の数から、伏せた数が出る）"""
    if 0 < land < FEW or 0 < out < FEW:
        return "—"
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

    # 「検索と AI」の行は、下の2行の合計。片方だけ伏せると、引けば出る
    def shown(days: list[date]) -> dict[str, list[str]]:
        both = [split([sums(days, (s,))[i] for s in GOAL]) for i in (0, 1)]
        return {s: [both[0][n], both[1][n]] for n, s in enumerate(GOAL)}

    def row(name: str, sources) -> list[str]:
        def cells(days: list[date]) -> tuple[str, str, str]:
            a, b = sums(days, sources)
            x, y = shown(days)[sources[0]] if len(sources) == 1 and sources[0] in GOAL else (veil(a), veil(b))
            return x, y, "—" if HID in (x, y) else rate(a, b)

        if not before:
            was = "まだ数えていない"
        elif lost == len(before):
            was = "書類なし"
        else:
            a, b, r = cells(before)
            was = f"{a} → {b}（{r}）" + ("・途中から" if len(before) < 7 else "") + (f"・書類の無い日 {lost}日" if lost else "")
        return [name, *cells(week), was]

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
    kinds_ = sorted(by.items(), key=lambda x: (-x[1][1], x[0]))
    # 縦に足すと、上の「検索と AI」の数になる
    lands, outs = split([t[1] for _, t in kinds_]), split([t[2] for _, t in kinds_])
    out.append(table(["面の種類", "面の数", "着いた人", "YouTube へ出た人", "率"],
                     [[k, f"{n:,}", x, y, "—" if HID in (x, y) else rate(a, b)]
                      for (k, (n, a, b)), x, y in zip(kinds_, lands, outs)]))
    rank = sorted(pages.items(), key=lambda x: (-x[1]["land"], -x[1]["out"], x[0]))
    out.append(f"\n検索と AI から着いた面（多い順に{TOP}まで）:\n")
    out.append(table(["着いた面", "検索から", "AI から", "YouTube へ出た人", "率"],
                     [[f"`{p}`", veil(c['search']), veil(c['ai']), veil(c['out']), rate(c["land"], c["out"])]
                      for p, c in rank[:TOP]]))
    if len(rank) > TOP:
        rest = rank[TOP:]
        out.append(f"\nほか {len(rest)}面: 着いた人 {veil(sum(c['land'] for _, c in rest))} → YouTube へ出た人 {veil(sum(c['out'] for _, c in rest))}")
    out.append("\n人数は1日ごとに数えて足したもの（同じ人が2日来れば2）。YouTube へ出た人は、押した面ではなく着いた面に付けている。"
               f"1人・2人の所は「{FEW}人未満」と伏せ、率も出さない。合計から引くと分かる所は、ほかの数も「{HID}」にしている。")
    return out
