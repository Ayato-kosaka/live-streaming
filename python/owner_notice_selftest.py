"""`owner_notice.py`（オーナーを呼ぶ関所）の見張り。外に出ない。

    python3 python/owner_notice_selftest.py              # 足を当てて、対照も回す
    python3 python/owner_notice_selftest.py --no-drill   # 足だけ
    BREAK=label python3 python/owner_notice_selftest.py --no-drill  # 守りを1本外す

守るもの（決定の記録 0142）: 用がないのに鳴らさない・止めたお願いが消えない・
1日1通を超えない・0件の日に出さない・**関所を通らない呼びかけがリポジトリに無い**。
"""

import os
import re
import subprocess
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "python"))

import owner_notice as ON  # noqa: E402
import ticket_stock as TS  # noqa: E402
from ticket_labels import (  # noqa: E402
    FLIP, SIGNATURE, STOCK_LABEL, WAIT_AYATO, WAIT_US, flip_verdict, flipped_labels,
    mention_live, wait_of,
)

BREAK = os.getenv("BREAK", "")
FAILED = []
TODAY = date(2027, 2, 10)
MORNING = datetime(2027, 2, 9, 23, 0, tzinfo=timezone.utc)  # 日本時間 2/10 8:00

if BREAK == "loud":      # 報告まで鳴らす
    ON.QUIET = "ring"
elif BREAK == "defuse":  # 用件の字に入った名乗りをそのまま出す
    ON._defuse = lambda t: t
elif BREAK == "spoof":   # 人の書いた印も数える
    ON._who = lambda c: ON.BOT
elif BREAK == "daily":   # 新しいものが無い日も出す
    ON.why_send = lambda items, sent, today: "いつも"
elif BREAK == "early":
    ON.DIGEST_FROM_JST = 0


def ok(cond, name):
    print(("  ok  " if cond else "  NG  ") + name)
    if not cond:
        FAILED.append(name)


class Gh:
    """偽の GitHub。機械（`github-actions[bot]`）として書く。"""

    def __init__(self, at=MORNING):
        self.at, self.rows, self.said = at, {}, {}

    def add(self, n, title="題", labels=(), state="open", pr=False):
        self.rows[n] = {"number": n, "title": title, "state": state, "body": "",
                        "labels": [{"name": x} for x in labels]}
        if pr:
            self.rows[n]["pull_request"] = {}
        self.said[n] = []

    def say(self, n, who, body, at=None):
        self.said[n].append({"user": {"login": who}, "body": body,
                             "created_at": (at or self.at).strftime("%Y-%m-%dT%H:%M:%SZ")})

    def issue(self, n):
        return self.rows[n]

    def comments(self, n):
        return self.said[n]

    def comment(self, n, body):
        self.say(n, ON.BOT, body)

    def patch(self, n, payload):
        self.rows[n].update(payload)

    def add_label(self, n, name):
        if not (BREAK == "label" and name == WAIT_AYATO):
            self.rows[n]["labels"].append({"name": name})

    def drop_label(self, n, name):
        self.rows[n]["labels"] = [x for x in self.rows[n]["labels"] if x["name"] != name]

    def labeled(self, label):
        return [i for i in self.rows.values() if any(x["name"] == label for x in i["labels"])]

    def waiting(self, label):
        return [i for i in self.rows.values()
                if (i["state"] == "open" or "pull_request" in i) and wait_of(i["labels"]) == label]


def world(**kw):
    g = Gh(**kw)
    g.add(1, "棚卸し", [STOCK_LABEL])
    g.rows[1]["body"] = TS.MARK
    return g


def rang(g):
    """鳴った書き込みの数。"""
    return sum(mention_live(c["body"]) for v in g.said.values() for c in v if ON._who(c) == ON.BOT)


def case_verdict():
    print("[1] すぐ鳴らす・まとめる・鳴らさない")
    tomorrow = TODAY + timedelta(days=1)
    want = [
        ("操作・配信に影響", (ON.ACT, "配信", None), "ring"),
        ("操作・支払いに影響", (ON.ACT, "支払い", None), "ring"),
        ("操作・影響なし", (ON.ACT, "なし", None), "queue"),
        ("操作・期限が今日", (ON.ACT, "なし", TODAY), "ring"),
        ("判断・期限が今日", (ON.JUDGE, "なし", TODAY), "ring"),
        ("判断・期限が明日", (ON.JUDGE, "なし", tomorrow), "queue"),
        ("判断に影響先を書いても、すぐは鳴らさない", (ON.JUDGE, "配信", None), "queue"),
        ("報告", (ON.REPORT, "配信", TODAY), "quiet"),
        ("異常", (ON.FAULT, "支払い", TODAY), "quiet"),
    ]
    for name, args, w in want:
        v = ON.verdict(*args, TODAY)
        ok(v == w, f"{name} → {w}")
        body = ON.notice(args[0], args[1], str(args[2] or ""), "字", TODAY)[1]
        ok(mention_live(body) == (w == "ring"), f"{name} → 書いた字も{'鳴る' if w == 'ring' else '鳴らない'}")
    ok(ON.notice("なにか", "", "", "字", TODAY)[0] == "queue", "知らない種類は、断らずにまとめへ")
    ok(ON.notice(ON.JUDGE, "", "2027-02-01", "字", TODAY)[0] == "queue", "過ぎた期限も、断らずにまとめへ")
    ok(ON.notice(ON.JUDGE, "", "あした", "字", TODAY)[0] == "queue", "読めない期限も、断らずにまとめへ")
    ok(not mention_live(ON.notice(ON.REPORT, "", "", "@Ayato-kosaka 見て", TODAY)[1]),
       "用件の字に名乗りが入っていても鳴らない")


def case_lossless():
    print("[2] 止めたお願いが、次の1通に載る")
    g = world(at=MORNING - timedelta(hours=10))
    g.add(5, "色を決める")
    g.add(6, "閉じた用件", state="closed")
    g.add(7, "手で札だけ付けた", [WAIT_AYATO])
    g.add(8, "配りが赤い", state="closed")
    g.add(9, "閉じた PR", [WAIT_US], state="closed", pr=True)
    ON.run_call(g, 5, ON.JUDGE, "なし", "", "A か B か", TODAY)
    ON.run_call(g, 6, ON.ACT, "なし", "", "数字を1つ", TODAY)
    ON.run_call(g, 8, ON.FAULT, "なし", "", "直します", TODAY)
    ON.run_call(g, 9, ON.JUDGE, "なし", "", "戻すか残すか", TODAY)
    ok(rang(g) == 0, "受けただけでは1回も鳴らない")
    ok(g.rows[6]["state"] == "open", "閉じたチケットへのお願いは、開いて残す")
    ok(wait_of(g.rows[8]["labels"]) == WAIT_US and g.rows[8]["state"] == "open",
       "異常は運営の札になり、閉じていたら開く（セッションの頭に並ぶ）")
    ok([x["name"] for x in g.rows[9]["labels"]] == [WAIT_AYATO],
       "お願いしたら、運営の番の札は外れる")
    g.at = MORNING
    got = ON.run_digest(g, MORNING, True)
    text = g.said[1][-1]["body"] if g.said[1] else ""
    ok(got["sent"] and rang(g) == 1, "朝に1通だけ鳴る")
    ok(all(f"#{n} " in text for n in (5, 6, 7, 9)) and "#8" not in text,
       "閉じた PR も入れて4件とも載り、異常は載らない")
    ok("A か B か" in text and "数字を1つ" in text, "用件の字も載る")
    ok("\n\n---\n" in text, "署名の線の上が空いている（詰めると最後の1行が大見出しになる）")
    ON.run_digest(g, MORNING + timedelta(hours=2), True)
    ok(rang(g) == 1, "同じ日に何回起きても1通")


def case_quiet_days():
    print("[3] 新しい用が無い日は出さない")
    g = world()
    ok(not ON.run_digest(g, MORNING, True)["sent"], "0件の日は出さない")
    g.add(5, labels=[WAIT_AYATO])
    ON.run_digest(g, MORNING, True)
    days = []
    for d in range(1, 9):
        g.at = MORNING + timedelta(days=d)
        if ON.run_digest(g, g.at, True)["sent"]:
            days.append(d)
    ok(days == [7], f"同じ顔ぶれは7日に1度だけ並べ直す（出た日 {days}）")

    g = world()
    g.add(5, labels=[WAIT_AYATO])
    got = ON.run_digest(g, MORNING - timedelta(hours=3), True)
    ok(not got["sent"] and got["new"] == 1, "朝より前に起きた回は出さず、次の回に残す")


def case_new_again():
    print("[4] 返事のあと・積み直しのあとは、また新しい")
    g = world()
    g.add(5, labels=[WAIT_AYATO])
    ON.run_digest(g, MORNING, True)
    g.say(5, "Ayato-kosaka", "A で", MORNING + timedelta(hours=1))
    g.at = MORNING + timedelta(days=1)
    ok(ON.run_digest(g, g.at, True)["sent"], "返事のあとに札を付け直したら載る")
    g.say(5, "Ayato-kosaka", f"途中です\n\n---\n{SIGNATURE}", g.at + timedelta(hours=1))
    g.at += timedelta(days=1)
    ok(not ON.run_digest(g, g.at, True)["sent"], "システムの経過の書き込みだけでは出さない")
    ON.run_call(g, 5, ON.JUDGE, "", "", "もう1点", TODAY)
    g.at += timedelta(days=1)
    ok(ON.run_digest(g, g.at, True)["sent"], "お願いを積み直したら載る")

    g = world()
    g.add(5)
    ON.run_call(g, 5, ON.JUDGE, "", str(TODAY + timedelta(days=2)), "期限つき", TODAY)
    ON.run_digest(g, MORNING + timedelta(minutes=5), True)
    sent = []
    for d in (1, 2, 3):
        g.at = MORNING + timedelta(days=d)
        if ON.run_digest(g, g.at, True)["sent"]:
            sent.append(d)
    ok(sent == [2], f"期限の日にもう1度だけ載る（出た日 {sent}）")

    g = world(at=MORNING - timedelta(minutes=30))
    g.add(5)
    ON.run_call(g, 5, ON.ACT, "配信", "", "いま", TODAY)
    ok(not ON.run_digest(g, MORNING, True)["sent"], "すぐ鳴らしたものを、まとめで鳴らし直さない")


def case_spoof():
    print("[5] ほかの人が書いた印で、止まらない・載らない")
    g = world()
    g.add(5, labels=[WAIT_AYATO])
    g.say(1, "someone", f"<!-- owner-digest {TODAY} 5 -->", MORNING - timedelta(hours=1))
    ok(ON.run_digest(g, MORNING, True)["sent"], "人の書いた「今日はもう出した」を信じない")


def case_reply_here():
    print("[6] お知らせのチケットに付いた返事を拾う")
    labels = [{"name": STOCK_LABEL}]
    ok(flip_verdict("created", "Ayato-kosaka", "User", "1 は A", labels) == FLIP,
       "お知らせに付いたあやとの返事は拾う")
    ok(flipped_labels(labels) == [STOCK_LABEL, WAIT_US], "運営の札が付いて、セッションの頭に並ぶ")
    ok(flip_verdict("created", ON.BOT, "Bot", "…", labels) != FLIP, "お知らせそのものでは付かない")
    ok(flipped_labels(["donor-calls"]) == ["donor-calls"], "ほかのチケットの札は変えない")


def loose_calls():
    """関所を通らずに `@` で呼ぶ書きかた。`ticket_labels` の名乗りか、字の直書き。"""
    out = []
    # 文字列の頭か、yaml の行の頭に在るもの。説明の中の `@…` は数えない
    literal = re.compile(r"""["']@Ayato-kosaka|^\s*@Ayato-kosaka""", re.I | re.M)
    for p in sorted([*ROOT.glob("python/**/*.py"), *ROOT.glob("tools/**/*.py"),
                     *ROOT.glob(".github/workflows/*.yml")]):
        if (p.name.endswith("_selftest.py") or "node_modules" in p.parts
                or p.name in ("owner_notice.py", "ticket_labels.py", "logident.py")):
            continue
        src = p.read_text(encoding="utf-8")
        code = "\n".join(x for x in src.splitlines() if not x.lstrip().startswith("#"))
        if (literal.search(code) or re.search(r"from ticket_labels import[^)]*?\bHANDLE\b", code)
                or re.search(r"ticket_labels\.HANDLE", code)):
            out.append(p.relative_to(ROOT).as_posix())
    return out


def case_only_gate():
    print("[7] 関所を通らない呼びかけが、リポジトリに無い")
    if BREAK == "loose":
        global loose_calls
        loose_calls = lambda: ["python/x.py"]  # noqa: E731
    got = loose_calls()
    ok(got == [], f"`@` で直に呼ぶ道具・ワークフロー: {got or '無し'}")


def main():
    for c in (case_verdict, case_lossless, case_quiet_days, case_new_again,
              case_spoof, case_reply_here, case_only_gate):
        c()
    if "--no-drill" not in sys.argv:
        print("[8] 対照: 守りを1本ずつ外すと、必ず落ちる")
        for b in ("loud", "defuse", "spoof", "daily", "early", "label", "loose"):
            r = subprocess.run([sys.executable, __file__, "--no-drill"], text=True,
                               capture_output=True, env={**os.environ, "BREAK": b})
            ok(r.returncode == 1 and "  NG  " in r.stdout, f"BREAK={b} で落ちる")
    print(f"\n{'NG ' + str(len(FAILED)) + '件' if FAILED else '全部通りました'}")
    return 1 if FAILED else 0


if __name__ == "__main__":
    sys.exit(main())
