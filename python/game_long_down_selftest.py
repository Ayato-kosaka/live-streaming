"""`python/game_long_down.py` の見張り。

    python3 python/game_long_down_selftest.py

**毎晩の長いプレイが赤いまま、だれも知らないこと**を作らない（記録 #406）。見るのは4つ:
赤い晩に1本だけ立てる・もう開いていれば立てずに1行足す・読めない晩は触らない・本物の
`game_tour.yml` が、定期の回で2つの job の結果を渡している。

対照（`BREAK=`）: `twice`＝開いていても立て直す → [2] が落ちる／`cancel`＝打ち切りを合格に数える → [3] が落ちる／
`nowire`＝見る先を在りもしないワークフローにする → [4] が落ちる

終了コード 0=通った / 1=落ちた。
"""

import os
import sys
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import game_long_down as G  # noqa: E402
import heavy_down  # noqa: E402

BREAK = os.environ.get("BREAK", "")
if BREAK == "twice":
    G.find_issue = lambda issues, mark: None
if BREAK == "cancel":
    heavy_down.GREEN = ("success", "cancelled")
if BREAK == "nowire":
    G.WORKFLOW_FILE = "game_tour_nope.yml"

bad = 0
checks = 0


def ok(name, got, want):
    global bad, checks
    checks += 1
    good = got == want
    bad += not good
    print(f"  {'○' if good else '✕'} {name}: {got}" + ("" if good else f"（欲しかったのは {want}）"))


class FakeGh:
    """`run_watch.Gh` と同じ口を持つ偽物。**1バイトも外に出ない。**"""

    def __init__(self, issues=None):
        self.issues = issues or []
        self.did = []

    def list_issues(self, label):
        return self.issues

    def create(self, title, text, label):
        self.did.append(("create", text))
        return {"number": 999}

    def patch(self, number, payload):
        self.did.append(("patch", payload.get("state")))
        return {"number": number}

    def comment(self, number, text):
        self.did.append(("comment", text))
        return {}


URL = "https://github.com/o/r/actions/runs/12"
red = G.assess({"play-long": "success", "text-play": "failure"})
green = G.assess({"play-long": "success", "text-play": "success"})
kinds = lambda g: [d[0] for d in g.did]  # noqa: E731

print("[1] 赤い晩に、1本だけ立てる")
g = FakeGh()
ok("立てて、その晩の run を1行足す", (G.run(g, red, URL, apply=True)["action"], kinds(g)), ("create", ["create", "comment"]))
ok("赤い job だけを名指しする", ("`text-play`" in g.did[0][1], "`play-long`" in g.did[0][1]), (True, False))
ok("run のリンクが出る", "[run 12](" in g.did[1][1], True)
ok("run の URL の形でなければリンクにしない", "http" in G.note(red, "https://example.invalid/x"), False)
ok("本文に毎晩変わる字を入れない", "actions/runs" in G.body(red), False)
g = FakeGh()
ok("--apply が無ければ書かない", (G.run(g, red, URL)["action"], g.did), ("dry", []))

print("[2] もう開いていれば、立てずに足すだけ")
g = FakeGh([{"number": 7, "state": "open", "body": G.body(red), "labels": []}])
G.run(g, red, URL, apply=True)
ok("1行足すだけ", kinds(g), ["comment"])
g = FakeGh([{"number": 7, "state": "closed", "body": G.body(red), "labels": []}])
G.run(g, red, URL, apply=True)
ok("閉じていれば同じ1本を開け直す", g.did[0], ("patch", "open"))

print("[3] 通ったら閉じる・分からない晩は触らない")
opened = [{"number": 7, "state": "open", "body": G.body(red), "labels": []}]
g = FakeGh(opened)
G.run(g, green, URL, apply=True)
ok("通ったら閉じる", g.did, [("patch", "closed")])
for r in ({"play-long": "cancelled", "text-play": "success"}, {"play-long": "skipped", "text-play": "skipped"}, {}):
    g = FakeGh(opened)
    G.run(g, G.assess(r), URL, apply=True)
    ok(f"触らない（{r}）", g.did, [])

print("[4] 本物の game_tour.yml と食い違っていないか")
wf = HERE.parent / ".github" / "workflows" / G.WORKFLOW_FILE
jobs = (yaml.safe_load(wf.read_text(encoding="utf-8")) if wf.is_file() else {}).get("jobs") or {}
wd = jobs.get("long_down") or {}
needs = wd.get("needs") or []
ok("見ている job と本文の表がそろっている", sorted(needs), sorted(G.WHAT))
cond = str(wd.get("if") or "")
ok("前が落ちても走る・定期の回で走る", ("always()" in cond, "schedule" in cond), (True, True))
ok("issue を書ける", (wd.get("permissions") or {}).get("issues"), "write")
text = " ".join(f"{s.get('run', '')} {' '.join(map(str, (s.get('env') or {}).values()))}" for s in wd.get("steps") or [])
for j in G.WHAT:
    ok(f"{j} の結果を渡している", f"needs.{j}.result" in text, True)
ok("この道具を呼んでいる", "python/game_long_down.py" in text, True)
route = str((((jobs.get("text-play") or {}).get("strategy") or {}).get("matrix") or {}).get("route"))
ok("定期の回は、選ぶ趣味の2道とも回す", '"tutorial","tutorial-photo"' in route and "schedule" in route, True)

print(f"\n見た項目 {checks}\n{'✕ ' + str(bad) + '件 落ちた' if bad else '○ ぜんぶ通った'}")
sys.exit(1 if bad else 0)
