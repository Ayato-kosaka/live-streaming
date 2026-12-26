"""サイトの使われ方の週の表（`site_use.py`。決定の記録 0143）の対照。

    python3 python/site_use_selftest.py

0=通った / 1=落ちた / 2=確かめられなかった。**ネットには出ない**（`seo_weekly.http` を偽物に差し替える）。

見るもの: 週の区切り（月曜から）・足し算・1人と2人を伏せる・率から伏せた数が出ない・まだ数えていない／書類なし／読めなかったの書き分け・
2回目からは同じコメントを書き直す・読めない回に前の表を消さない・表の名前が口の表（`functions/src/tally.ts`・`steps.ts`）とそろっている。
"""

import contextlib
import io
import itertools
import os
import re
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
os.environ["SEO_WEEKLY_FAKE_TOKEN"] = "x"
os.environ["GITHUB_TOKEN"] = "x"
os.environ.pop("GITHUB_STEP_SUMMARY", None)

import site_use as m  # noqa: E402

bad = 0


def check(name: str, good: bool, why: str = "") -> None:
    global bad
    print(f"  {'○' if good else '×'} {name}{'' if good else f'  {why}'}")
    bad += not good


# ---- 表の名前が、口の表とそろっているか ----
SRC = (Path(__file__).resolve().parent.parent / "functions/src/tally.ts").read_text(encoding="utf-8")


def names(which: str) -> list[str]:
    got = re.search(rf"export const {which} = \[(.*?)\] as const", SRC, re.S)
    if not got:
        print(f"確かめられません: functions/src/tally.ts の {which} が読めない")
        sys.exit(2)
    return re.findall(r'"([a-z_-]+)"', re.sub(r"/\*.*?\*/", "", got.group(1), flags=re.S))


for which, mine in (("TALLY_WHO", m.WHO), ("TALLY_PAGES", m.PAGES), ("TALLY_DIDS", m.DIDS)):
    check(f"{which} の名前がそろっている", set(names(which)) == set(mine), str(set(names(which)) ^ set(mine)))
check("TALLY_SPOTS の名前がそろっている", set(names("TALLY_SPOTS")) == set(m.SPOTS), str(set(names("TALLY_SPOTS")) ^ set(m.SPOTS)))
check("TALLY_TOS の名前がそろっている", set(names("TALLY_TOS")) == set(m.TOS) - set(m.PAGES), str(names("TALLY_TOS")))
STEPS_TS = (Path(__file__).resolve().parent.parent / "functions/src/steps.ts").read_text(encoding="utf-8")
check("応援所の段が、口の表に在る", all(f'"{k}"' in STEPS_TS for k in m.TIP))

# ---- 偽の1週 ----
TODAY = date(2027, 1, 11)  # 月曜。終わった週は 1/4〜1/10
MON = date(2027, 1, 4)


def doc(k: int = 1) -> dict:
    return {
        "day": "x", "updatedAt": 1_800_000_000_000,
        "did": {"search": {"visit": 10 * k, "home": 3 * k, "yt": 1}, "recent": {"visit": 5 * k, "home": 4 * k, "home_yt": 2 * k, "yt": 2 * k},
                "usual": {"visit": 20 * k, "home": 13 * k, "game_open": 6 * k, "game_yt": 3 * k, "signin_see": 4 * k, "signin_go": 1}},
        "see": {"usual": {"home-now": {"yt": 9 * k, "about": 8 * k}, "nav": {"streams": 7 * k}, "me": {"signin": 4 * k}}},
        "tap": {"usual": {"home-now": {"yt": 3 * k}, "nav": {"streams": 1}, "me": {"signin": 1}}, "recent": {"home-now": {"yt": 1}}},
        "next": {"usual": {"yt": 2 * k, "walk": 6 * k}},
        "came": {"search": {"first": 9 * k, "again": 1}, "none": {"again": 20 * k}},
    }


one = {MON: doc()}
text, code = m.report(TODAY, MON, one, {MON: {"open": 8, "pay": 2, "paid": 1, "day": "x", "updatedAt": 5}})
check("週は月曜から日曜", "2027-01-04 〜 1/10" in text and m.monday(date(2027, 1, 17)) == MON, text[:200])
check("全員は3つの区分の和", "| **全員** | 35 | 20 | 3 | 9% | 6 | 0 |" in text, text[:900])
check("1人・2人は伏せ、率も出さない", "| 検索から来た初めての人 | 10 | 3 | 伏せた | — | 0 | 0 |" in text, text[:900])
check("入口は、押した人の多い順に、見えた・押した・率", "| トップ・はじめまして | **YouTube** | 9 | 4 | 44% | 0 | 伏せた | 伏せた |" in text and
      "| トップ・はじめまして | あやとって誰？ | 8 | 0 | 0% |" in text, text)
check("ほかのページの入口は、別の表", "| 看板（トップのほか） | どんな配信？ | 7 | 3人未満 | — |" in text.split("### 4.")[1], text)
check("トップの次の行き先と、どこも押さなかった人", "| ゲームを始める | 伏せた | — | 伏せた | 伏せた | 伏せた |" in text and "| どこも押さなかった | 12 | 60% |" in text, text)
check("来かたごとの初めて・2回目以降", "| 検索 | 9 | 3人未満 |" in text and "| 分からない（参照元なし） | 0 | 20 |" in text, text)
check("応援所の段", "| 応援所を開いた | 8 |" in text and "| 支払いを終えた | 3人未満 | — |" in text, text)
check("更新時刻を人数に足さない", "1,800,000" not in text and "1800000000" not in text)
naked = [c.strip() for row in text.splitlines() if row.startswith("|") for c in row.split("|") if c.strip() in ("1", "2")]
check("表のどこにも、1と2がそのまま出ない", not naked, str(naked))
check("書類の無い日を言う", "書類の無い日が 6日ある" in text, text[:300])


def leaks(top: int = 9) -> list:
    """合計と、出した字の並びから、伏せた所の数が1通りに決まるもの。3つに1人ずつの3人だけは、伏せる相手が残っていないので除く"""
    same: dict[tuple, list] = {}
    for p in itertools.product(range(top), repeat=3):
        if sum(p) >= m.fl.FEW and p != (1, 1, 1):
            same.setdefault((sum(p), *m.fl.split(list(p))), []).append(p)
    return [(k, v) for k, v in same.items() for i in range(3) if k[i + 1] == m.HID and len({p[i] for p in v}) == 1]


check("合計から引いても、伏せた数が出ない（3つの内訳を総当たり）", not leaks(), str(leaks()[:3]))
full = {MON - timedelta(days=i): doc(2) for i in range(-6, 60)}
text2, code2 = m.report(TODAY, min(full), full, {})
check("8週の動きが8行", len([r for r in text2.splitlines() if re.match(r"\| \d+/\d+の週 \|", r)]) == 8 and code2 == 0, text2[-900:])
check("前週の数が並ぶ", "| ゲームを開いた | 84 |  | 84 |" in text2, text2)
check("本文が issue の上限より十分短い", len(text2) < 30000, str(len(text2)))
none, code3 = m.report(TODAY, None, {}, {})
check("まだ数えていない（0と書かない）", code3 == 1 and "まだ数えていない" in none and "| 0" not in none, none)
lost, code4 = m.report(TODAY, MON, one, None)
check("応援所だけ読めなかった回は、そう書いて 1", code4 == 1 and "**読めなかった**" in lost)
check("毎晩の1行", m.line("2027-01-04", doc()).endswith("開いた 35・YouTube へ 3・ゲーム 6・ログインを押した 3人未満") and m.line("x", None).endswith("書類なし"),
      m.line("2027-01-04", doc()))

# ---- 書きこみ ----
sent: list[tuple[str, str]] = []


def fake(coms, fs=200):
    def http(method, url, token=None, body=None, timeout=60):
        if "firestore" in url:
            if fs != 200:
                return fs, {"error": {"message": "no"}}, {}
            name = f"projects/p/databases/(default)/documents/x/{MON}"
            if url.endswith(":batchGet"):
                return 200, [{"found": {"name": name, "fields": {"did": {"mapValue": {"fields": {"usual": {"mapValue": {"fields": {
                    "visit": {"integerValue": "12"}}}}}}}}}}], {}
            return 200, {"documents": [{"name": name}]}, {}
        if method == "GET":
            return (200, coms, {}) if coms is not None else (500, None, {})
        sent.append((method, url.rsplit("/repos/", 1)[1]))
        assert body["body"].startswith(m.MARK) and "| **全員** | 12 |" in body["body"], body["body"][:400]
        return 200, {"html_url": "u"}, {}
    return http


def run(coms, fs=200, argv=()):
    sent.clear()
    m.sw.http = fake(coms, fs)
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        return m.main(["--today", TODAY.isoformat(), *argv])


check("初めての回は、1つ足す", run([]) == 0 and [x[0] for x in sent] == ["POST"], str(sent))
check("2回目からは、同じ1つを書き直す（知らせが飛ばない）", run([{"id": 7, "body": "ほか"}, {"id": 9, "body": m.MARK + "x"}]) == 0 and
      sent == [("PATCH", f"{m.sw.REPO}/issues/comments/9")], str(sent))
check("前のコメントを読めない回は、2つ目を足さない", run(None) == 2 and not sent, str(sent))
check("数を読めない回は、前の表に触らない", run([], fs=403) == 2 and not sent, str(sent))
check("--dry-run は書かない", run([], argv=["--dry-run"]) == 0 and not sent, str(sent))

print(f"\n{bad}本 落ちた" if bad else "\nぜんぶ通った")
sys.exit(1 if bad else 0)
