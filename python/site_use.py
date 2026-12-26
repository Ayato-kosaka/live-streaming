"""**サイトの使われ方の週の表。** どの入口が見えて押されたか・トップの次にどこへ行ったか・来かた・ゲーム・応援所・ログインを、
人数だけで1枚にして、issue の1つのコメントを書き直す（経営 E2・B1・D3。決定の記録 0143）。

    python3 python/site_use.py [--dry-run] [--today YYYY-MM-DD]

終了コード: 0=書けた / 1=まだ数えていない・一部を読めなかった（表にもそう書く） / 2=読めない・書けない（コメントに触らない）。

| 読むもの | 書いたもの |
| --- | --- |
| `islandTally/{日}` | 口 `POST /tally`（`functions/src/tally.ts`。`docs/island-api.md` 18章） |
| `islandSteps/{日}` | 口 `POST /steps`（応援所の段。14章） |

- **週は月曜から日曜（日本時間）**。月曜の朝に、終わった週を出す
- **人数は1日ごとに数えて足したもの**（同じ人が2日来れば2）。人をまたいで結ぶ手がかりは、初めから残していない
- **1人・2人の所は伏せ、率も出さない**（`island_flow.veil`）。表は公開の issue と Actions のログに出る
- **毎週コメントを足さず、同じ1つを書き直す。** 足すたびにオーナーへ知らせが飛ぶため。前の週の数は Firestore に
  残っているので、いつでも出し直せる（表の「8週の動き」も毎回そこから数える）

対照は `site_use_selftest.py`。
"""

from __future__ import annotations

import argparse
import os
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import island_flow as fl  # noqa: E402
import seo_weekly as sw  # noqa: E402

COLLECTION = "islandTally"
STEPS = "islandSteps"
ISSUE = int(os.environ.get("SITE_USE_ISSUE", "1200"))
MARK = "<!-- site-use v1 -->"
WEEKS = 8
TOP = 25

WHO = {"search": "検索から来た初めての人", "recent": "最近来た人", "usual": "前から来ている人"}
SPOTS = {
    "home-isle": "トップ・島の絵", "home-next": "トップ・これから", "home-now": "トップ・はじめまして", "home-past": "トップ・これまで",
    "home-watch": "トップ・見にいく", "home-foot": "トップ・足もと", "tonight": "今夜の配信の案内", "nav": "看板（トップのほか）",
    "foot": "足もと（トップのほか）", "game": "ゲームの中",
}
PAGES = {
    "home": "トップ", "about": "あやとって誰？", "all": "ぜんぶの一覧", "apps": "作ったアプリ", "board": "やってほしいこと", "cards": "カード", "friends": "リスナー図鑑",
    "goods": "あやとグッズ", "guide": "街のガイド", "island": "島の地図", "kitchen": "宿で作った料理", "legends": "伝説の企画", "me": "じぶんのこと",
    "months": "月のふりかえり", "play": "ゲームの遊び方", "privacy": "プライバシーポリシー", "roulette": "ルーレット", "streams": "どんな配信？",
    "tip": "応援所", "tokushoho": "特商法の表記", "travel": "旅した国", "updates": "直したところ",
}
TOS = {**PAGES, "yt": "**YouTube**", "doneru": "Doneru", "nanitabeyo": "なに食べよ", "suzuri": "SUZURI", "sns": "SNS", "ext": "そのほかのサイト",
       "walk": "ゲームを始める", "signin": "ログイン"}
DIDS = {
    "visit": "サイトを開いた", "signed": "ログインしている", "yt": "YouTube へ移った", "home": "トップを見た", "home_yt": "その日に YouTube へ移った",
    "game_open": "ゲームを開いた", "game_signed": "ログインして開いた", "game_back": "前の日にも開いていた", "game_memory": "思い出の場面を見た",
    "game_play": "思い出の動画をその場で再生した", "game_yt": "開いた日に YouTube へ移った",
    "signin_see": "ログインの案内を見た", "signin_go": "ログインを押した", "signin_ok": "ログインできた",
}
TIP = {"open": "応援所を開いた", "login_start": "ログインを押した", "login_ok": "ログインできた", "amount": "金額を選ぶ所へ進んだ",
       "confirm": "最後の確認へ進んだ", "pay": "支払いへ進んだ", "paid": "支払いを終えた"}

veil = fl.veil
rate = fl.rate
HID = fl.HID


def ratio(base: int, n: int, *cells: str) -> str:
    """率。**伏せた数のある行には出さない**"""
    return "—" if HID in cells else rate(base, n)


def spot_name(s: str) -> str:
    return SPOTS.get(s) or f"{PAGES.get(s, s)}の本文"


def add(into: dict, doc: dict) -> dict:
    """入れ子のまま足す"""
    for k, v in doc.items():
        if isinstance(v, dict):
            add(into.setdefault(k, {}), v)
        elif isinstance(v, int) and k != "updatedAt":
            into[k] = into.get(k, 0) + v
    return into


def week_sum(docs: dict[date, dict], start: date) -> dict:
    out: dict = {}
    for i in range(7):
        add(out, docs.get(start + timedelta(days=i)) or {})
    return out


def did(w: dict, name: str, who: str | None = None) -> int:
    d = w.get("did") or {}
    return sum((d.get(k) or {}).get(name, 0) for k in ([who] if who else WHO))


def line(day: str, doc: dict | None) -> str:
    """毎晩のログの1行。口が止まった日に、週の表を待たずに気づくため"""
    head = f"サイトの使われ方 {day}（JST）: "
    if doc is None:
        return head + "書類なし"
    return head + "・".join(f"{n} {veil(did(doc, k))}" for k, n in (
        ("visit", "開いた"), ("yt", "YouTube へ"), ("game_open", "ゲーム"), ("signin_go", "ログインを押した")))


def monday(today: date) -> date:
    """終わったばかりの週の月曜"""
    return today - timedelta(days=today.weekday() + 7)


def _md(d: date) -> str:
    return f"{d.month}/{d.day}"


def funnel(names: dict[str, str], now, prev, base: str) -> str:
    """段ごとの人数と、`base` の人に占める割合。`now`・`prev` は 段 → 人数"""
    return sw.table(["段", "人数", f"「{names[base]}」に占める割合", "前週"],
                    [[t, veil(now(k)), "" if k == base else rate(now(base), now(k)), prev(k)] for k, t in names.items()])


def places(w: dict, kind: str) -> dict[tuple[str, str], dict[str, int]]:
    """（場所, 行き先）→ 区分 → 人数"""
    out: dict[tuple[str, str], dict[str, int]] = {}
    for who, spots in (w.get(kind) or {}).items():
        for s, tos in spots.items():
            for to, n in tos.items():
                c = out.setdefault((s, to), {})
                c[who] = c.get(who, 0) + n
    return out


def doors(w: dict, want) -> list[str]:
    """入口ごとの表。`want(場所)` が真のものだけ。押した人の多い順"""
    see, tap = places(w, "see"), places(w, "tap")
    keys = [k for k in {*see, *tap} if want(k[0])]
    tot = lambda box, k: sum((box.get(k) or {}).values())  # noqa: E731
    keys.sort(key=lambda k: (-tot(tap, k), -tot(see, k), k))
    if not keys:
        return ["この週は 0人。"]
    rows = [[spot_name(s), TOS.get(to, to), veil(tot(see, (s, to))), veil(tot(tap, (s, to))), rate(tot(see, (s, to)), tot(tap, (s, to))),
             *fl.split([(tap.get((s, to)) or {}).get(w_, 0) for w_ in WHO])] for s, to in keys[:TOP]]
    out = [sw.table(["場所", "行き先", "見えた人", "押した人", "率", *(f"うち{n}" for n in WHO.values())], rows)]
    if len(keys) > TOP:
        dead = sum(tot(tap, k) == 0 for k in keys[TOP:])
        out.append(f"\nほか {len(keys) - TOP}件（うち1人も押していないもの {dead}件）。")
    return out


def report(today: date, first: date | None, docs: dict[date, dict], tips: dict[date, dict] | None) -> tuple[str, int]:
    """（表, 終了コード）。`tips` が None なら、応援所の段を読めなかった"""
    start = monday(today)
    end = start + timedelta(days=6)
    out = [MARK, f"## サイトの使われ方（{start.isoformat()} 〜 {_md(end)}）\n"]
    if first is None or first > end:
        out.append(f"**まだ数えていない**（{f'数え始めは {first.isoformat()}' if first else '数えた日が1日も無い'}）。0 ではない。")
        return "\n".join(out), 1
    week = [start + timedelta(days=i) for i in range(7)]
    hole = [d for d in week if d >= first and d not in docs]
    if first > start:
        out.append(f"数え始めは {first.isoformat()}。この週のうち {(first - start).days}日は**まだ数えていない**。\n")
    if hole:
        out.append(f"**書類の無い日が {len(hole)}日ある**（{'・'.join(map(_md, hole))}）。1人も来なかったか、口が止まっていた。\n")
    w, p = week_sum(docs, start), week_sum(docs, start - timedelta(days=7))
    known = first <= start - timedelta(days=7)
    prev = lambda k: veil(did(p, k)) if known else "—"  # noqa: E731
    now = lambda k: did(w, k)  # noqa: E731

    out.append("### 1. 来た人と、YouTube へ移った人\n")
    heads = ("visit", "home", "yt", "game_open", "signed")
    by = {k: [veil(now(k)), *fl.split([did(w, k, who) for who in WHO])] for k in heads}
    out.append(sw.table(["だれ", "サイトを開いた", "トップを見た", "YouTube へ移った", "率", "ゲームを開いた", "ログインしている"],
                        [[n, *(by[k][i] for k in heads[:3]), ratio(did(w, "visit", who), did(w, "yt", who), by["visit"][i], by["yt"][i]),
                          *(by[k][i] for k in heads[3:])]
                         for i, (who, n) in enumerate([(None, "**全員**"), *WHO.items()])]))
    came = w.get("came") or {}
    out.append("\n来かたごとの、初めての人と2回目以降の人:\n")
    out.append(sw.table(["来かた", "初めて", "2回目以降"],
                        [[n, veil((came.get(s) or {}).get("first", 0)), veil((came.get(s) or {}).get("again", 0))] for s, n in fl.SOURCES.items()]))

    out.append("\n### 2. トップを見た人が、次にどこへ行ったか\n")
    nxt: dict[str, dict[str, int]] = {}
    for who, tos in (w.get("next") or {}).items():
        for to, n in tos.items():
            nxt.setdefault(to, {})[who] = n
    moved = sum(sum(c.values()) for c in nxt.values())
    seen = now("home")
    order = sorted(nxt.items(), key=lambda x: (-sum(x[1].values()), x[0]))
    # 縦に足すと「トップを見た」人数、横に足すと左の人数になる。どちらから引いても、伏せた数が出ないように
    totals = [*(sum(c.values()) for _, c in order), max(seen - moved, 0)]
    down = fl.split(totals)
    out.append(sw.table(["次の行き先", "人数", "トップを見た人に占める割合", *(f"うち{n}" for n in WHO.values())],
                        [[TOS.get(to, to), cell, ratio(seen, n, cell), *(([HID] * len(WHO)) if cell == HID else fl.split([c.get(x, 0) for x in WHO]))]
                         for (to, c), n, cell in zip(order, totals, down)]
                        + [["どこも押さなかった", down[-1], ratio(seen, totals[-1], down[-1]), *([""] * len(WHO))]]))
    out.append(f"\nトップを見た日に YouTube へ移った人: {veil(now('home_yt'))}（{rate(seen, now('home_yt'))}。前週 {prev('home_yt')}）")

    out.append("\n### 3. トップの入口\n")
    out += doors(w, lambda s: s.startswith("home"))
    out.append("\n### 4. ほかのページの入口\n")
    out += doors(w, lambda s: not s.startswith("home") and s != "game")

    out.append("\n### 5. ゲーム\n")
    out.append(funnel({k: v for k, v in DIDS.items() if k.startswith("game_")}, now, prev, "game_open"))

    out.append("\n### 6. 応援所\n")
    if tips is None:
        out.append("**読めなかった**。0 ではない。")
    else:
        t, q = week_sum(tips, start), week_sum(tips, start - timedelta(days=7))
        out.append(funnel(TIP, lambda k: t.get(k, 0), lambda k: veil(q.get(k, 0)), "open"))

    out.append("\n### 7. ログイン\n")
    out.append(funnel({k: v for k, v in DIDS.items() if k.startswith("signin_")}, now, prev, "signin_see"))
    out.append("\nログインのボタンが在る場所:\n")
    s, g = places(w, "see"), places(w, "tap")
    at = sorted({k for k in (*s, *g) if k[1] == "signin"}, key=lambda k: -sum((s.get(k) or {}).values()))
    out.append(sw.table(["場所", "見た人", "押した人"], [[spot_name(k[0]), veil(sum((s.get(k) or {}).values())), veil(sum((g.get(k) or {}).values()))] for k in at])
               if at else "この週は 0人。")

    out.append(f"\n### 8. {WEEKS}週の動き\n")
    keys = ("visit", "yt", "home", "home_yt", "game_open", "game_yt", "signin_see", "signin_ok")
    rows = []
    for i in range(WEEKS - 1, -1, -1):
        a = start - timedelta(days=7 * i)
        if a + timedelta(days=6) < first:
            continue
        x = week_sum(docs, a)
        rows.append([f"{_md(a)}の週" + ("（途中から）" if a < first else ""), *(veil(did(x, k)) for k in keys)])
    out.append(sw.table(["週", *(DIDS[k] for k in keys)], rows))
    out.append(f"\n人数は1日ごとに数えて足したもの（同じ人が2日来れば2）。{fl.FEW}人未満は伏せ、率も出さない（合計から引くと分かる所は、ほかの数も「{HID}」）。オーナー・機械・試しの端末は入っていない。"
               "「初めて」はその端末で初めて、という意味（機種を替えた人・ブラウザの記録を消した人は初めてに入る）。"
               "最近来た人は、初めて来た日から28日まで。毎週この1つを書き直す（`python/site_use.py`）。")
    return "\n".join(out), 1 if tips is None else 0


def write(body: str, token: str) -> str:
    """前に書いた1つがあれば書き直し、無ければ足す"""
    coms = sw.comments(ISSUE, sw.REPO, token)
    if coms is None:
        raise sw.Unread("前のコメントを読めなかった（2つ目を足さない）")
    mine = [c for c in coms if str(c.get("body", "")).startswith(MARK)]
    if not mine:
        return sw.post(ISSUE, sw.REPO, token, body)
    code, got, _ = sw.http("PATCH", f"{sw.GH_API}/repos/{sw.REPO}/issues/comments/{mine[-1]['id']}", token, {"body": body})
    if code != 200 or not isinstance(got, dict):
        raise sw.Unread(f"コメントを書き直せなかった（{sw.why(code, got)}）")
    return got.get("html_url", "")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="サイトの使われ方の週の表")
    ap.add_argument("--dry-run", action="store_true", help="issue に書かずに、表を標準出力へ")
    ap.add_argument("--today", help="今日の日付（日本時間。YYYY-MM-DD）")
    a = ap.parse_args(argv)
    today = date.fromisoformat(a.today) if a.today else datetime.now(timezone(timedelta(hours=9))).date()
    start = monday(today)
    days = [start + timedelta(days=i) for i in range(-7 * (WEEKS - 1), 7)]
    try:
        token = sw.google_token(sw.FS_SCOPE)

        def call(method: str, path: str, body: dict | None):
            code, got, _ = sw.http(method, f"{sw.FS_API}/v1/{path}", token, body)
            if code != 200:
                raise sw.Unread(sw.why(code, got))
            return got

        first, docs = fl.read(call, days, COLLECTION)
        try:
            tips = fl.read(call, days, STEPS)[1]
        except sw.Unread:
            tips = None
    except (sw.Unread, OSError, ValueError, KeyError) as e:
        said = re.sub(r"\s+", " ", str(e))[:160]
        print(f"::error::サイトの使われ方を読めなかった: {said}", file=sys.stderr)
        return 2
    body, code = report(today, first, docs, tips)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write(body + "\n")
    if a.dry_run:
        print(body)
        return code
    if first is None:
        return code  # 数え始める前は、issue に何も書かない
    gh = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not gh:
        print("::error::GITHUB_TOKEN が無いので issue に書けない", file=sys.stderr)
        return 2
    try:
        print(f"#{ISSUE} に書いた: {write(body, gh)}")
    except sw.Unread as e:
        print(f"::error::{e}", file=sys.stderr)
        return 2
    return code


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
