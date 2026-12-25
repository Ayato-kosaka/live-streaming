#!/usr/bin/env python3
"""見本の関所（`sample_gate.py`・決定の記録 0140）の見張り。使い捨ての台帳と紙で当てる。外には何も書かない。

守ること:
- 作り方が変わっていない日は素通り（毎日のショートを止めない）
- 変えたら、見本だけ作れて2つ目は止まる。前の作り方を名指した回は作れる
- よいと言われたら（書式の無い言葉のまま・確かめられない場所でも）全部作れる
- 名乗り忘れは、紙が半分より多く入れ替わったとき・台帳に無い季節のときに止まる
- 3つの道具（brief.py・remote.py up・fx_ci/run.py plan）が、本当に関所を通っている
"""
import contextlib
import io
import json
import os
import re
import subprocess
import sys
import tempfile
from argparse import Namespace
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
for p in ("tools/sample_gate", "tools/shorts/post", "tools/shorts/render", "tools/shorts/script", "tools/alert-theme/fx_ci"):
    sys.path.insert(0, str(ROOT / p))
import sample_gate as g  # noqa: E402

bad = []


def say(what, cond):
    print(f"  {'○' if cond else '✕'} {what}")
    if not cond:
        bad.append(what)


def run(*a) -> tuple:
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        try:
            rc = g.main(list(a))
        except SystemExit as e:
            rc = e.code
    return rc, buf.getvalue()


def main() -> int:
    d = g.load()
    say("本物の台帳が読めて、どちらの線にも、よいと言われた作り方が在る", all(any(m["approval"] for m in g.of(d, ln)) for ln in g.LINES))
    say("本物の台帳の名前が重なっていない", len({(m["line"], m["id"]) for m in d["methods"]}) == len(d["methods"]))
    src = (ROOT / "app/alertbox/themes.ts").read_text(encoding="utf-8")
    themes = set(re.findall(r'^\s{4}id: "([a-z0-9]+)",$', src, re.M))
    say(f"いま在る季節（{len(themes)}）は、どれも台帳に在る", themes and themes <= {m["id"] for m in g.of(d, "alert")})
    say("紙が全部在る", all((ROOT / p).exists() for ps in g.PAPERS.values() for p in ps))

    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        led = td / "methods.json"
        papers = {}
        for rel in g.PAPERS["shorts"]:
            f = td / rel
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text("\n".join(f"決まり {i}" for i in range(50)), encoding="utf-8")
        papers = g.snapshot("shorts", td)
        base = {"line": "shorts", "id": "base", "at": "2026-12-01", "what": "前の", "sample": [],
                "approval": {"where": "x", "said": "", "checked": True, "at": "2026-12-01"}, "papers": papers}
        season = {**base, "line": "alert", "id": "jan2027", "papers": {}}
        g.save({"methods": [base, season]}, led)
        L = ["--ledger", str(led)]
        ask = lambda items, m=None, line="shorts": g.stops(line, items, m, led, td)  # noqa: E731

        say("変わっていない日は素通り（何本でも）", not ask(["a", "b", "c"]))
        paper = td / g.PAPERS["shorts"][0]
        rows = [f"決まり {i}" for i in range(50)]
        paper.write_text("\n".join(rows[:28] + [f"指摘で足した決まり {i}" for i in range(22)]), encoding="utf-8")
        say("指摘で紙を4割直した日も素通り", not ask(["a", "b"]))
        paper.write_text("\n".join(rows[:10] + [f"新しい決まり {i}" for i in range(40)]), encoding="utf-8")
        why = ask(["a"])
        say("名乗らずに紙を8割書き直したら止まり、打つコマンドが2つ出る", why and "change shorts" in why[0] and "same shorts" in why[0])

        rc, _ = run(*L, "change", "shorts", "--id", "new", "--what", "ゼロから", "--sample", "a")
        say("change で名乗れる", rc == 0 and g.find(g.load(led), "shorts", None)["id"] == "new")
        say("見本は通る（何度でも）", not ask(["a"]) and not ask(["a", "a"]))
        say("2つ目は止まる", ask(["b"]))
        say("見本と2つ目を1回にまとめても止まる", ask(["a", "b"]))
        say("前の作り方を名指した回は作れる", not ask(["b"], "base"))
        named = lambda: g.stops("shorts", ["b"], "base", led, td, papers=True)  # noqa: E731
        why = named()
        say("紙がもう新しい作り方なら、前の名前でも1枚は作らせず、前の紙の戻し方を出す", why and "worktree add" in why[0] and "名前だけ前" in why[0])
        now = paper.read_text(encoding="utf-8")
        paper.write_text("\n".join(rows), encoding="utf-8")
        say("前の紙を戻した置き場なら、前の作り方の1枚を作れる", not named())
        paper.write_text(now, encoding="utf-8")
        say("名前の無い作り方を名指しても通らない", ask(["b"], "nazo"))
        rc, _ = run(*L, "change", "shorts", "--id", "new", "--what", "x", "--sample", "a")
        say("同じ名前で2回は名乗れない", rc == 2)
        rc, _ = run(*L, "change", "shorts", "--id", "many", "--what", "x", "--sample", "a,b,c")
        say("見本を3つは名乗れない", rc == 2)
        run(*L, "sample", "shorts", "--to", "b", "--why", "a がだめだった")
        say("見本を替えたら、前の見本の回は止まり、新しい見本だけ通る", ask(["a"]) and not ask(["b"]))

        import preflight
        real = preflight.approval_chat, preflight.approval
        try:
            preflight.approval_chat = lambda t, u, q: (None, "止めた: 行が無い")
            preflight.approval = lambda ref: (None, "止めた: 本人の言葉ではない")
            rc, out = run(*L, "approve", "shorts", "--said", "まあええんちゃう")
            say("原文を確かめられなければ、場所を足せと言う（あやとには頼まない）", rc == 1 and "--where" in out and "言い直してもらわない" in out)
            rc, _ = run(*L, "approve", "shorts", "--said", "まあええんちゃう", "--where", "チャット 2026-12-26")
            ap = g.find(g.load(led), "shorts", None)["approval"]
            say("場所を足せば、どんな言い方でも通り、確かめていない印が残る", rc == 0 and ap["checked"] is False and ap["said"] == "まあええんちゃう")
            say("よいと言われたら、何本でも作れる", not [w for w in g.stops("shorts", ["x", "y", "z"], None, led)])
            run(*L, "change", "shorts", "--id", "new2", "--what", "x", "--sample", "q")
            preflight.approval_chat = lambda t, u, q: ({"at": "2026-12-26T00:00:00Z", "quote": q}, None)
            rc, _ = run(*L, "approve", "shorts", "--said", "A")
            say("チャットの1文字の返事でも、原文が在れば場所なしで通る", rc == 0 and g.find(g.load(led), "shorts", None)["approval"]["checked"] is True)
        finally:
            preflight.approval_chat, preflight.approval = real

        say("いま在る季節は、何段でも通る", not ask(["t1", "t2"], "jan2027", "alert"))
        say("台帳に無い季節は、名乗らなくても止まる", ask(["t1"], "feb2027", "alert"))
        run(*L, "change", "alert", "--id", "feb2027", "--what", "2月", "--sample", "t5")
        ok, held = g.split("alert", ["t1", "t5", "t6"], "feb2027", led, td)
        say("新しい季節は、見本の段だけを残して、ほかを外す", ok == ["t5"] and held)
        led_bad = td / "bad.json"
        led_bad.write_text("<<<<<<< HEAD", encoding="utf-8")
        say("台帳が壊れていたら、黙って通さない", g.stops("shorts", ["a"], None, led_bad))

        # ---- 道具が本当に通っているか ----
        keep = g.LEDGER
        wired = td / "wired.json"
        g.save({"methods": [base, {**base, "id": "new", "sample": ["vidA"], "approval": None},
                            {**season, "id": "castle", "sample": ["t2"], "approval": None}]}, wired)
        g.LEDGER = wired
        try:
            import brief
            A = lambda **k: Namespace(**{"who": "writer", "video": [], "episode": None, "method": None, **k})  # noqa: E731
            say("作文者の1枚: 見本は通り、2つ目は止まる", not brief.sample_stops(A(video=["vidA"])) and brief.sample_stops(A(video=["vidB"])))
            say("作文者の1枚: 回をまたぐ原稿は、見本の回を含めば通る", not brief.sample_stops(A(video=["vidB", "vidA"])))
            ep = "shorts/videos/vidA/p1", "shorts/videos/vidA", "shorts/videos/vidB/w53"
            say("本編集の1枚: 版の置き場でも回の名前で見る", [bool(brief.sample_stops(A(who="edit", episode=e))) for e in ep] == [False, False, True])
            argv, sys.argv = sys.argv, ["brief.py", "writer", "--video", "vidB", "--range", "0:00:00-0:01:00"]
            err = io.StringIO()
            with contextlib.redirect_stderr(err):
                rc = brief.main()
            sys.argv = argv
            say("brief.py の入口が 2 で止まる", rc == 2 and "見本" in err.getvalue())

            import remote
            pushed = []
            real_push, remote.br.push_change = remote.br.push_change, lambda *a, **k: pushed.append(a) or (_ for _ in ()).throw(RuntimeError("頼んだ"))
            real_miss, remote.missing_flags = remote.missing_flags, lambda e: (_ for _ in ()).throw(RuntimeError("関所を抜けた"))

            def up(vid, method=None):
                e = td / "wt" / "shorts" / "videos" / vid / "p1" / f"edit_{vid}.json"
                e.parent.mkdir(parents=True, exist_ok=True)
                e.write_text("{}", encoding="utf-8")
                ns = Namespace(out=str(td / "out"), edits=[str(e)], draft=True, over_cap="", method=method, name="x", key="k", branch="b")
                with contextlib.redirect_stdout(io.StringIO()):
                    try:
                        return remote.cmd_up(ns)
                    except RuntimeError as x:
                        return str(x)
            say("remote.py up: 見本は通り、2つ目は 2 で止まり、前の作り方の名指しは通る",
                [up("vidA"), up("vidB"), up("vidB", "base")] == ["関所を抜けた", 2, "関所を抜けた"] and not pushed)
            remote.br.push_change, remote.missing_flags = real_push, real_miss

            import run as fx
            fx.gh_api = lambda path: None
            out = td / "gh_out"
            env = {"EVENT": "workflow_dispatch", "GITHUB_REPOSITORY": "x/y", "SHA": "0" * 40, "IN_REF": "master", "IN_THEME": "castle",
                   "IN_TIERS": "all", "GITHUB_OUTPUT": str(out)}
            old = dict(os.environ)
            os.environ.update(env)
            with contextlib.redirect_stdout(io.StringIO()):
                fx.cmd_plan(None)
            os.environ.clear()
            os.environ.update(old)
            got = dict(ln.split("=", 1) for ln in out.read_text(encoding="utf-8").splitlines())
            say("Actions の plan: 見本の段だけを焼き、訳を1行で返す", json.loads(got["tiers"]) == ["2"] and "返事を待っている" in got["notes"])
        finally:
            g.LEDGER = keep
    r = subprocess.run([sys.executable, str(HERE / "sample_gate.py"), "status"], capture_output=True, text=True, check=False)
    say("status が動く", r.returncode == 0 and "ショート" in r.stdout)
    print(f"{'○ 通った' if not bad else '✕ 落ちた: ' + ' / '.join(bad)}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
