"""**月のページの投げ銭の順位が、どの JSON から焼かれるか**を見る。

    python3 python/build_monthly_selftest.py
    # 0=通った / 1=落ちた / 2=数えるものが無い（`docs/island-standards.md` §15）

BigQuery も資格情報も要らない。**この箱で回る。** 焼き込み・置き場・材料は
ぜんぶ一時の置き場にこしらえて、`build_monthly` の向き先だけ差し替える。

## なぜ要るか

`python/build_monthly.py` は順位を **`--tips` の置き場 → `tools/monthly_review/<月>.tips.json`**
の順に読み、**どちらにも無い月は焼いてあるものを据え置く。**
2026-11 は置き場に誰も置かず、`/months/2026-11` の順位が 0 のままだった。
授賞式の材料（git に入っている）を読む道を足したので、足したことで
**据え置きと縮みの関所（`rebake.yml`「中の数が縮んでいないか」）の前提が崩れていないか**を見る。

## 見るもの

| | 月 | 置き場 | 材料 | 焼けてほしいもの |
| --- | --- | --- | --- | --- |
| 1 | 材料だけ在る（2026-11 の形） | 無い | 在る | **材料の値**。`handle` は焼かない |
| 2 | どちらにも無い | 無い | 無い | **前に焼いた値を1バイトも変えずに**据え置く。ログに名指し |
| 3 | 置き場にも在る | 在る | 在る（別の値） | **置き場の値**（順は変えない） |
| 4 | 1 の月を、授賞式の日の 23:59 に焼く | 無い | 在る | まだ読まない（MR-31 と同じ日付）。次の日の 0:00 には読む |
| 5 | 材料が**在って空** | 無い | 空 | 0 円。据え置かない |
| 6 | 材料の `period` が隣の月 | 無い | 取り違え | **焼かずに止まる** |
| 7 | リポジトリに在る本物の JSON | — | — | ぜんぶ、ファイル名の月と `FINALS` の期間が合う |

1〜3 は縮みの関所と同じ物差し（投げ銭の行の数・貢献額の合計）でも、
焼く前より減っていないことを見る。
"""

import contextlib
import datetime as dt
import io
import json
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import build_monthly as b  # noqa: E402
from ts_read import count_objects  # noqa: E402

bad: list = []
seen = 0


def ck(name: str, ok: bool, got) -> None:
    """1つ見て、外れたら控える。"""
    global seen
    seen += 1
    print(("○ " if ok else "✕ ") + name + "（" + str(got) + "）")
    if not ok:
        bad.append(name)


def row(p: dict) -> dict:
    """BigQuery の1行の代わり。順位の確かめに要る欄だけ。"""
    return {
        "mk": p["key"], "d0": p["from"], "d1": p["to"], "fin": p["final"],
        "denom": 1, "lost_list": "", "people": 1, "newcomers": 0,
        "att": [{"n": "@来た人", "c": "UCselftest", "d": 2}],
        "streams": [{"d": p["from"], "t": p["from"] + " 20:00", "ti": "配信",
                     "v": "selftest", "p": 1}],
    }


def tips(p: dict, yens: list, period: str = None) -> dict:
    """`monthly_tips_run` が出す形の JSON（`handle` つき）。"""
    rows = [{"handle": "@h%d" % i, "display": "@見せる名%d" % i, "yen": y,
             "rank": i + 1, "icon": None} for i, y in enumerate(yens)]
    return {"period": period or "%s〜%s" % (p["from"], p["to"]),
            "total": sum(yens), "rows": rows}


def put(d: Path, name: str, obj: dict) -> None:
    d.mkdir(parents=True, exist_ok=True)
    (d / name).write_text(json.dumps(obj, ensure_ascii=False), encoding="utf-8")


def bake(rows: list, tips_dir: Path, now: dt.datetime) -> tuple:
    """焼いて書き、焼き込みから読み返す。

    Returns:
        `(月ごとの {"total","body"}, ログ)`
    """
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        ts = b.build(rows, tips_dir, now)
    b.OUT_TS.write_text(ts, encoding="utf-8")
    return b.baked_tips(), out.getvalue()


def line(log: str, word: str) -> str:
    """ログのうち、その字を含む1行（無ければ空）。"""
    return next((x for x in log.splitlines() if word in x), "")


def shrink(got: dict) -> tuple:
    """縮みの関所の物差し（投げ銭の行の数・貢献額の合計）。"""
    return (sum(count_objects(v["body"]) for v in got.values()),
            sum(v["total"] for v in got.values()))


def fixtures(tmp: Path) -> None:
    """1〜6。焼き込みも置き場も、一時の置き場の中だけ。"""
    b.OUT_TS = tmp / "months.ts"
    b.RESIDENTS_TS = tmp / "residents.ts"   # 無い（絵は付かない）
    b.TAPS_JSON = tmp / "monthly_taps.json"  # 無い
    b.PUBLIC_DIR = tmp / "public"            # 授賞式のページは無い
    b.PUBLIC_DIR.mkdir()
    review = b.REVIEW_DIR = tmp / "review"
    review.mkdir()

    ps = b.periods()
    if len(ps) < 3:
        print("見るものが無い（FINALS の月が3つに満たない）")
        raise SystemExit(2)
    keep, both, only = ps[-3], ps[-2], ps[-1]  # only が 2026-11 の形（いちばん新しい月）
    rows = [row(keep), row(both), row(only)]
    opened = b.review_opens(only["final"])
    after = opened + dt.timedelta(hours=10)  # 毎晩の焼き直しの時刻（10:00 JST ごろ）

    # 前の晩: 置き場に keep と both だけ。only は 0 円で焼けている（2026-11 のいま）
    old = tmp / "old"
    put(old, keep["key"] + ".json", tips(keep, [3000, 2000, 1000]))
    put(old, both["key"] + ".json", tips(both, [500, 400]))
    before, _ = bake(rows, old, after)
    before_ts = b.OUT_TS.read_text(encoding="utf-8")
    ck("前の晩の焼き込みに、材料だけの月の順位はまだ無い",
       before[only["key"]]["total"] == 0 and not before[only["key"]]["body"],
       before[only["key"]]["total"])

    # 今夜: 置き場には both だけ。材料には only と both（both は置き場と別の値）
    new = tmp / "new"
    put(new, both["key"] + ".json", tips(both, [900, 800, 700]))
    put(review, only["key"] + ".tips.json", tips(only, [14000, 8080, 6500, 3500]))
    put(review, both["key"] + ".tips.json", tips(both, [1, 1]))
    got, log = bake(rows, new, after)

    # 1. 材料だけの月
    o = got[only["key"]]
    ck("1. 材料だけの月は、材料の合計で焼ける", o["total"] == 32080, o["total"])
    ck("1. 材料だけの月は、材料の行の数だけ並ぶ", count_objects(o["body"]) == 4,
       count_objects(o["body"]))
    ck("1. 見せる名で焼ける", '"@見せる名0"' in o["body"], o["body"][:40])
    ck("1. `handle` は焼かない", "@h0" not in o["body"] and "handle" not in o["body"],
       "@h0" in o["body"])
    ck("1. 材料から焼いた月をログに名指しする",
       line(log, "授賞式の材料（").endswith(only["key"]), line(log, "授賞式の材料（"))

    # 2. どちらにも無い月
    k0, k1 = before[keep["key"]], got[keep["key"]]
    ck("2. どちらにも無い月は、前の合計のまま", k1["total"] == k0["total"] == 6000, k1["total"])
    ck("2. どちらにも無い月は、順位の字を1バイトも変えない", k1["body"] == k0["body"],
       len(k1["body"]))
    ck("2. 据え置いた月をログに名指しする",
       line(log, "据え置いた月").endswith(": " + keep["key"]), line(log, "据え置いた月"))

    # 3. 置き場にも在る月
    c = got[both["key"]]
    ck("3. 置き場にも在る月は、置き場の値（材料ではない）", c["total"] == 2400, c["total"])

    # 縮みの関所の物差しで、減っていない
    (r0, y0), (r1, y1) = shrink(before), shrink(got)
    ck("1〜3. 投げ銭の行が焼く前より減らない", r1 >= r0, "%d → %d" % (r0, r1))
    ck("1〜3. 貢献額の合計が焼く前より減らない", y1 >= y0, "%d → %d" % (y0, y1))

    # 4. 授賞式の前には読まない（両側で見る）。前の晩の焼き込みに戻してから焼く
    eve = opened - dt.timedelta(minutes=1)
    early = b.tips_of(only["key"], new, eve)
    ontime = b.tips_of(only["key"], new, opened)
    ck("4. 月末配信の日の 23:59 には、材料の順位をまだ読まない", early is None,
       None if early is None else early["total"])
    ck("4. 次の日の 0:00 には読む", ontime is not None and ontime["total"] == 32080,
       None if ontime is None else ontime["total"])
    b.OUT_TS.write_text(before_ts, encoding="utf-8")
    got4, log4 = bake(rows, new, eve)
    ck("4. 授賞式の前の晩は、材料だけの月を前の値（0 円）のまま焼く",
       got4[only["key"]]["total"] == 0 and not got4[only["key"]]["body"],
       got4[only["key"]]["total"])
    ck("4. まだ焼かない月をログに名指しする",
       line(log4, "まだ焼かない月").endswith(": " + only["key"]), line(log4, "まだ焼かない月"))

    # 5. 材料が在って空の月は 0 円（据え置かない）
    put(review, keep["key"] + ".tips.json", tips(keep, []))
    got5, log5 = bake(rows, new, after)
    ck("5. 材料が空の月は 0 円で焼く", got5[keep["key"]]["total"] == 0
       and not got5[keep["key"]]["body"], got5[keep["key"]]["total"])
    ck("5. 空の月を「据え置いた」と言わない", not line(log5, "据え置いた月"), line(log5, "据え置いた月"))
    (review / (keep["key"] + ".tips.json")).unlink()

    # 6. 期間を取り違えた材料は焼かない（材料・置き場の両方）
    put(review, only["key"] + ".tips.json",
        tips(only, [100], "%s〜%s" % (both["from"], both["to"])))
    try:
        b.tips_of(only["key"], new, after)
        stopped = False
    except SystemExit:
        stopped = True
    ck("6. 材料の期間が隣の月なら止まる", stopped, stopped)
    put(review, only["key"] + ".tips.json", tips(only, [100]))
    put(new, only["key"] + ".json", tips(only, [100], "%s〜%s" % (keep["from"], keep["to"])))
    try:
        b.tips_of(only["key"], new, after)
        stopped = False
    except SystemExit:
        stopped = True
    ck("6. 置き場の期間が違っても止まる", stopped, stopped)


def real_files() -> int:
    """7. リポジトリに在る本物の JSON が、ファイル名の月と期間で合っているか。"""
    finals = {p["key"]: "%s〜%s" % (p["from"], p["to"]) for p in b.periods()}
    found = sorted(b.REVIEW_DIR.glob("*.tips.json")) + sorted(b.TIPS_DIR.glob("*.json"))
    for f in found:
        key = f.name[:7]
        d = json.loads(f.read_text(encoding="utf-8"))
        rel = f.relative_to(b.ROOT)
        ck("7. %s は FINALS に在る月" % rel, key in finals, key)
        ck("7. %s の期間が %s の期間と合う" % (rel, key),
           d.get("period") == finals.get(key), d.get("period"))
    return len(found)


def main() -> int:
    n = real_files()  # 向き先を差し替える前に、本物を見る
    if n == 0:
        print("見るものが無い（順位の JSON がリポジトリに1枚も無い）")
        return 2
    with tempfile.TemporaryDirectory() as t:
        fixtures(Path(t))
    print("%s 順位の出どころ %d 件を見た（本物の JSON %d 枚・外れ %d 件）"
          % ("○" if not bad else "✕", seen, n, len(bad)))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
