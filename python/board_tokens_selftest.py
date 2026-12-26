#!/usr/bin/env python3
"""案件ごとのトークンの台帳（`python/board_tokens.py`・決定の記録 0140）の見張り。使い捨ての記録と台帳で当てる。

守ること: 担当の記録から案件番号と数を拾える（ワークフローの担当も・まとめて呼ぶ名前も）／同じ呼び出しを2度数えない／
2回拾っても増えない／記録が消えても減らない／1.5倍で 3 を返す／台帳に番号と数の外の字を置かせない
"""
import contextlib
import io
import json
import re
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import board_tokens as b  # noqa: E402

bad = []


def say(what, cond):
    print(f"  {'○' if cond else '✕'} {what}")
    if not cond:
        bad.append(what)


def agent(root: Path, sid: str, name: str, ctx: list, desc: str = "", prompt: str = "", sub: str = "") -> Path:
    """担当1人の記録。ctx は呼び出しごとの入力の大きさ。1つの呼び出しを2行に分けて書く（本物と同じ）。"""
    d = root / "-w" / sid / "subagents" / sub
    d.mkdir(parents=True, exist_ok=True)
    rows = [{"type": "attachment", "timestamp": "2026-12-25T00:00:00Z", "attachment": {"prompt": "背景に S4 と書いてあっても数えない。ID: S4"}},
            {"type": "user", "timestamp": "2026-12-25T00:00:01Z", "message": {"content": prompt}}]
    for i, n in enumerate(ctx):
        for _ in range(2):
            rows.append({"type": "assistant", "timestamp": f"2026-12-25T00:01:{i:02d}Z",
                         "message": {"id": f"{name}-{i}", "content": [], "usage": {"input_tokens": 0, "cache_read_input_tokens": n}}})
    p = d / f"agent-{name}.jsonl"
    p.write_text("\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows), encoding="utf-8")
    if desc:
        p.with_name(f"agent-{name}.meta.json").write_text(json.dumps({"description": desc}), encoding="utf-8")
    return p


def main() -> int:
    real = b.load()
    say("本物の台帳が読める（番号・見込み・実績・状態のほかの欄が無い）", real["cases"])
    say("まとめて呼ぶ名前は、台帳に在る案件だけを指す", all(i in real["cases"] for g in real["groups"].values() for i in g))
    say("公開の台帳に、円・万円・日本語の説明が無い", not re.search(r"円|[ぁ-んァ-ヶ]", re.sub(r'"where": "[^"]*"', "", b.LEDGER.read_text(encoding="utf-8"))))

    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        led, pj = td / "t.json", td / "projects"
        b.save({"groups": {"F23": ["F2", "F3"]}, "cases": {i: {"budget": n, "at": "2026-12-25"} for i, n in
                                                          (("F2", 10), ("F3", 30), ("S4", 10), ("A1", 10))}}, led)

        def run(*a):
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                rc = b.main(["--ledger", str(led), "--projects", str(pj), *a])
            return rc, buf.getvalue()

        def u(i):
            return round(b.used(b.load(led)["cases"][i]), 1)

        agent(pj, "s1", "a1", [30000, 60000, 80000], desc="作る F23", sub="workflows/wf_x")
        agent(pj, "s1", "a2", [40000], prompt="長い前置き\n# この回の仕事（ID: S4。目安 10万）\nS4 のほかに A1 の話も出る", sub="")
        agent(pj, "s1", "a3", [50000], desc="財務", prompt="部門を調べる")
        agent(pj, "s1", "a4", [90000, 20000, 30000], desc="点検 A1")
        rc, out = run("collect")
        say("ワークフローの担当の数を拾い、見込みの比で分ける（8万 → 2万と6万）", (u("F2"), u("F3")) == (2.0, 6.0))
        say("説明に番号が無ければ、依頼文の「ID:」を読む（背景・本文の字は数えない）", u("S4") == 4.0)
        say("文脈が畳まれた担当は、畳まれる前も足す（9万＋3万）", u("A1") == 12.0)
        say("番号の無い担当は、番号なしに出す", rc == 0 and "番号なし 1人・5.0万" in out)
        run("collect")
        say("2回拾っても増えない", (u("F2"), u("A1")) == (2.0, 12.0))
        for f in pj.rglob("agent-a4*"):
            f.unlink()
        agent(pj, "s2", "a5", [20000], desc="直す A1")
        rc, out = run("check", "A1")
        say("記録が消えても減らず、次のセッションの分は足される（14万・見込みを越えた・まだ配れる）", rc == 0 and "14.0万" in out and "△" in out)
        agent(pj, "s2", "a6", [15000], desc="直す A1 の続き")
        rc, out = run("check", "A1")
        say("1.5倍で 3 を返し、報告して決め直してもらうと言う", rc == 3 and "決め直してもらう" in out)
        say("まとめて呼ぶ名前でも引ける", run("check", "F23")[0] == 0)
        say("台帳に無い番号は 2", run("check", "X9")[0] == 2)
        ask = lambda **k: b.hook(json.dumps({"tool_input": k}), led, pj)[0]  # noqa: E731
        say("hook: 越えた案件を配ろうとしたら止め、ほかと読めない入力は止めない",
            (ask(description="作る A1", prompt="x"), ask(prompt="ID: A1。続き"), ask(script="{id:'A1',tok:'5万'}"),
             ask(description="作る S4"), ask(description="財務", prompt="A1 の話"), b.hook("壊れた", led, pj)[0]) == (2, 2, 2, 0, 0, 0))
        run("collect")
        rc, out = run("raise", "A1", "--to", "20", "--where", "チャット 2026-12-26")
        was = led.read_text(encoding="utf-8")
        say("raise: 0 の見込みと、場所のところに書いた中身の字は断り、台帳を変えない",
            (run("raise", "A1", "--to", "0", "--where", "チャット 2026-12-26")[0], run("raise", "A1", "--to", "30", "--where", "中身")[0]) == (2, 2)
            and led.read_text(encoding="utf-8") == was)
        say("決め直してもらえば、また配れる", rc == 0 and run("check", "A1")[0] == 0)
        say("小さな改善は、1件20万・月100万まで", [run("add", f"P3-{n:02d}", "--budget", str(x))[0] for n, x in
                                    ((1, 21), (1, 20), (2, 20), (3, 20), (4, 20), (5, 20), (6, 1))] == [1, 0, 0, 0, 0, 0, 1])
        rc, out = run("report", "--top", "2")
        say("報告の表は、使った順の上位だけ", rc == 0 and out.count("\n| ") == 4 - 1 and "| A1 | 20 |" in out)
        d = json.loads(led.read_text(encoding="utf-8"))
        d["cases"]["A1"]["note"] = "中身"
        led.write_text(json.dumps(d), encoding="utf-8")
        try:
            b.load(led)
            say("台帳に中身の字を置かせない", False)
        except ValueError:
            say("台帳に中身の字を置かせない", True)
    print("○ 通った" if not bad else "✕ 落ちた: " + " / ".join(bad))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
