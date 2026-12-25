"""**部品の数え係（`python/deps_audit.py`）の判断を、偽の npm と偽の GitHub で当てる。**

    python3 python/deps_audit_selftest.py

終了コード 0=通った / 1=落ちた。外へは1バイトも出ない。
"""

import json
import sys
import tempfile
from datetime import date
from pathlib import Path

sys.path.insert(0, __file__.rsplit("/", 1)[0])

import deps_audit as d  # noqa: E402
import upkeep_watch  # noqa: E402

bad = 0


def ok(name, got, want):
    global bad
    if got != want:
        bad += 1
    print(f"  {'ok  ' if got == want else 'NG  '} {name}"
          + ("" if got == want else f": {got!r} ではなく {want!r} のはず"))


def reply(c, h):
    return json.dumps({"metadata": {"vulnerabilities": {"critical": c, "high": h}},
                       "vulnerabilities": {"himitsu-no-buhin": {}}})


print("# 数えられなかったことを、0件と読まない")
ok("数えられた", d.parse(reply(2, 3)), (2, 3))
ok("0件", d.parse(reply(0, 0)), (0, 0))
ok("口が落ちた返り", d.parse('{"error":{"code":"ENOTFOUND"}}'), None)
ok("空の返り", d.parse(""), None)

print("# 1か所を数える（写しに当てて、元のファイルは変えない）")
with tempfile.TemporaryDirectory() as t:
    (Path(t) / "package.json").write_text("{}")
    (Path(t) / "package-lock.json").write_text("もと")
    fixed = []

    def npm(where, *args):
        if "fix" in args:
            (where / "package-lock.json").write_text("直した")
            fixed.append("--force" in args)
            return ""
        if (where / "package-lock.json").read_text() == "直した":
            return reply(0, 1)
        return reply(5, 7) if "--omit=dev" in args else reply(6, 14)

    ok("いま・全体・直したあと", d.look(Path(t), npm),
       {"now": (5, 7), "all": (6, 14), "left": (0, 1)})
    ok("大きい版を変える --force を使わない", fixed, [False])
    ok("元のファイルはそのまま", (Path(t) / "package-lock.json").read_text(), "もと")

print("# 札に書く字")
day = date(2027, 1, 4)
row = {"now": (5, 7), "all": (6, 14), "left": (0, 0)}
zero = {"now": (0, 0), "all": (0, 0), "left": (0, 0)}
hot = d.section({"functions": row, "site": zero, "atarashii/oki": zero}, day)
cold = d.section({"functions": zero, "site": row}, day)
ok("サーバーに在れば、更新が要ると言う", "更新が要ります: 重大 5件・高 7件" in hot, True)
ok("サーバーが0なら、ほかに在っても言わない", "更新が要ります" in cold, False)
ok("0件でも、数えた日が在る", "2027-01-04" in cold, True)
ok("名前の無い置き場も、落とさず出す", "atarashii/oki" in hot, True)

print("# 札の本文は、自分の区画だけを書き換える")
body = f"手で書いた字\n{upkeep_watch.BEGIN}\nほかの区画\n{upkeep_watch.END}\n"
once = d.splice(body, "1回目")
twice = d.splice(once, "2回目")
ok("手で書いた字と、ほかの区画が残る", twice.startswith(body.rstrip()), True)
ok("区画は1つのまま", (twice.count(d.BEGIN), "1回目" in twice, "2回目" in twice), (1, False, True))
ok("ほかの係が書き換えても、こちらの区画は残る",
   "2回目" in upkeep_watch.splice(twice, "あたらしい"), True)


class Gh:
    def __init__(self, state="open"):
        self.state, self.wrote = state, []

    def issue(self, number):
        return {"state": self.state, "labels": [{"name": "整備"}], "body": body}

    def patch(self, number, payload):
        self.wrote.append((number, sorted(payload)))


gh = Gh()
ok("--apply 無しでは書かない", (d.run(gh, "字", False), gh.wrote), ("dry", []))
ok("書くのは本文だけ（通知が飛ぶ操作をしない）", (d.run(gh, "字", True), gh.wrote),
   ("update", [(upkeep_watch.ISSUE_NUMBER, ["body"])]))
try:
    d.run(Gh("closed"), "字", True)
    ok("札が閉じていたら、黙らずに落ちる", "落ちない", "落ちる")
except ValueError:
    ok("札が閉じていたら、黙らずに落ちる", "落ちる", "落ちる")

print("# 置き場は git から引く（書き並べない）")
got = d.places()
ok("サーバーが先頭", got[0], d.SERVER)
ok("呼び名の在る置き場が、全部実在する", sorted(set(d.NAMES) - set(got)), [])

print(f"\n{'通りました' if not bad else f'{bad}件 落ちました'}")
sys.exit(1 if bad else 0)
