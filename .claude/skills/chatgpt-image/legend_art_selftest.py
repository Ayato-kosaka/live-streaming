#!/usr/bin/env python3
"""`legend_art.py` のワンキックの見張り。偽の ChatGPT（make）・偽の Chrome（down）・偽の時計で、EC2 の上の一括
（`ec2_batch`）と、蹴るときの比べ（`KICK_PY`）を回す。**本物の EC2 にも ChatGPT にも触らない**（数秒）。

    python3 .claude/skills/chatgpt-image/legend_art_selftest.py     # 0 = 全部通った

足:
1. 接続が切れたら（WebSocket の時間切れ）Chrome を落として繋ぎ直し、同じ品が描ける
2. 品のせいの落ち（断り）は `tries` 回まで試してあきらめ、ほかの品は描ける
3. ログインが切れたら残りを回さずに止め、STOP に理由
4. 繋ぎ直しても繋がらない品が3つ続いたら止める（無限に回らない）
5. 描けている品は描かない（続きから）
6. 蹴るときの比べ: 文が同じなら続き・違えば STALE・前が分からなければ STALE（--trust-old で続き）
7. ChatGPT が混んでいたら（Too many requests・絵の上限の返事）休んで同じ品をやり直し、試しの数に入れない
8. 休みの合計が上限を超えたら、残りを回さずに止め、STOP に理由（EC2 を休みで抱え続けない）
9. 基本用語の絵（`word:<id>`）は料理と同じ頼みの型で、manifest の `words` から読む（#1404 2026-11-29）
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import legend_art as la  # noqa: E402


class WebSocketTimeoutException(Exception):
    pass


class Limited(RuntimeError):
    pass


def jobs(d: Path, ids) -> str:
    p = d / "jobs.json"
    p.write_text(json.dumps([{"id": i, "prompt": f"draw {i}", "title": i, "files": []} for i in ids]), encoding="utf-8")
    return str(p)


def fake(plan: dict):
    """plan[id] = 起こすことの並び（'ok'・'ws'・'refuse'・'login'）。尽きたら 'ok'"""
    calls = {}

    def make(prompt, pre, title, files=(), timeout=900):
        i = os.path.basename(pre)
        k = calls.get(i, 0)
        calls[i] = k + 1
        seq = plan.get(i, [])
        what = seq[k] if k < len(seq) else "ok"
        if what == "ws":
            raise WebSocketTimeoutException("timed out")
        if what == "busy":
            raise Limited("Too many requests")
        if what == "cap":
            return {"images": [], "url": "u", "seconds": 1,
                    "text": "You've hit the plus plan limit for image generation requests."}
        if what == "login":
            raise SystemExit("ログインしていない。chatgpt スキルの 3 を見る")
        if what == "refuse":
            return {"images": [], "url": "u", "seconds": 1, "text": "I can't help with that"}
        Path(pre + "-0.png").write_bytes(b"png")
        return {"images": [pre + "-0.png"], "url": "u", "seconds": 1, "text": ""}
    return make, calls


def case(name, ids, plan, pre_drawn=(), tries=3, **kw):
    d = Path(tempfile.mkdtemp(prefix="legend-selftest-"))
    for i in pre_drawn:
        (d / f"{i}-0.png").write_bytes(b"old")
    make, calls = fake(plan)
    downs, naps = [], []
    rc = la.ec2_batch(jobs(d, ids), str(d), tries=tries, reconnect=3, make=make, down=lambda: downs.append(1),
                      nap=naps.append, **kw)
    drawn = sorted(i for i in ids if (d / f"{i}-0.png").is_file())
    stop = (d / "STOP").read_text(encoding="utf-8") if (d / "STOP").is_file() else ""
    return {"rc": rc, "drawn": drawn, "calls": calls, "downs": len(downs), "stop": stop, "naps": naps,
            "done": (d / "DONE-jobs.json").is_file()}


def kick_py(d: Path, old: list | None, new: list, drawn=(), trust=False, prompts=None) -> str:
    if old is not None:
        (d / "jobs.json").write_text(json.dumps(old), encoding="utf-8")
    if prompts is not None:
        (d / "prompts.json").write_text(json.dumps(prompts), encoding="utf-8")
    (d / "jobs-new.json").write_text(json.dumps(new), encoding="utf-8")
    for i in drawn:
        (d / f"{i}-0.png").write_bytes(b"x")
    r = subprocess.run([sys.executable, "-", str(d), "1" if trust else "0"], input=la.KICK_PY, text=True,
                       capture_output=True)
    return r.stdout.strip() + r.stderr.strip()


def main() -> int:
    bad = []

    def want(ok, what):
        print(("✓ " if ok else "✕ ") + what)
        if not ok:
            bad.append(what)

    print("ログは偽の一括の声（そのまま流す）")
    r = case("ws", ["a", "b"], {"a": ["ws", "ws", "ok"]})
    want(r["drawn"] == ["a", "b"] and r["downs"] == 2 and r["calls"]["a"] == 3 and r["done"],
         f"1 接続が切れたら繋ぎ直して同じ品を描く（down {r['downs']}・a を {r['calls'].get('a')}回）")
    r = case("refuse", ["a", "b"], {"a": ["refuse"] * 9}, tries=3)
    want(r["drawn"] == ["b"] and r["calls"]["a"] == 3 and r["calls"]["b"] == 1 and r["rc"] == 1,
         f"2 断りは tries=3 回まで（a を {r['calls'].get('a')}回・b を {r['calls'].get('b')}回）")
    r = case("login", ["a", "b", "c"], {"a": ["login"]})
    want(r["drawn"] == [] and "ログイン" in r["stop"] and r["calls"] == {"a": 1} and r["done"],
         f"3 ログイン切れで止まる（呼んだ {r['calls']}・STOP「{r['stop'][:12]}」）")
    r = case("dead", list("abcdef"), {i: ["ws"] * 99 for i in "abcdef"})
    n = sum(r["calls"].values())
    want(r["drawn"] == [] and "接続が戻らない" in r["stop"] and n == 12,
         f"4 繋がらない品が3つ続けば止まる（呼んだ {n}回 = 3品 × 4回・STOP「{r['stop'][:8]}」）")
    r = case("resume", ["a", "b", "c"], {}, pre_drawn=["a", "b"])
    want(r["drawn"] == ["a", "b", "c"] and r["calls"] == {"c": 1}, f"5 描けている品は描かない（呼んだ {r['calls']}）")

    r = case("busy", ["a", "b"], {"a": ["busy", "cap", "busy", "busy"]}, tries=1, cool_cap=10**5)
    rests = [x for x in r["naps"] if x >= 600]
    want(r["drawn"] == ["a", "b"] and r["calls"]["a"] == 5 and rests == [600, 1200, 2400, 3600] and r["downs"] == 0,
         f"7 混んでいたら休んで同じ品をやり直す（tries=1 でも a を {r['calls'].get('a')}回・休み {rests}）")
    r = case("full", list("abc"), {i: ["busy"] * 99 for i in "abc"}, cool_cap=1800)
    n = sum(r["calls"].values())
    want(r["drawn"] == [] and "上限が戻らない" in r["stop"] and n == 3 and sum(x for x in r["naps"] if x >= 600) == 1800,
         f"8 休みの合計が上限で止まる（呼んだ {n}回・STOP「{r['stop'][:8]}」）")

    j = lambda i, p: {"id": i, "prompt": p, "title": i, "files": []}  # noqa: E731
    d = Path(tempfile.mkdtemp(prefix="legend-kick-"))
    out = kick_py(d, [j("a", "p1"), j("b", "p2")], [j("a", "p1"), j("b", "p2")], drawn=["a"])
    want(out == "RESUME 1 2" and json.loads((d / "jobs.json").read_text())[0]["id"] == "a",
         f"6a 文が同じなら続きから（{out}）")
    d = Path(tempfile.mkdtemp(prefix="legend-kick-"))
    out = kick_py(d, [j("a", "p1")], [j("a", "p1-changed")], drawn=["a"])
    want(out.startswith("STALE: a") and (d / "jobs-new.json").is_file(), f"6b 文が違えば STALE（{out}）")
    d = Path(tempfile.mkdtemp(prefix="legend-kick-"))
    out = kick_py(d, None, [j("a", "p1")], drawn=["a"])
    want(out.startswith("STALE: a"), f"6c 前の頼みが分からなければ STALE（{out}）")
    d = Path(tempfile.mkdtemp(prefix="legend-kick-"))
    out = kick_py(d, None, [j("a", "p1")], drawn=["a"], trust=True)
    want(out == "RESUME 1 1", f"6d --trust-old なら続き（{out}）")
    d = Path(tempfile.mkdtemp(prefix="legend-kick-"))
    out = kick_py(d, [j("x", "q")], [j("a", "p1")], drawn=["a"], prompts={"a": __import__("hashlib").sha1(b"p1").hexdigest()})
    want(out == "RESUME 1 1", f"6e 前の蹴りの控え（prompts.json）で続き（{out}）")
    spec = {"ja": "t", "ec2_dir": "/d", "_slug": "t", "cover": {"scene": "s"}, "map": {"prompt": "m"},
            "words": {"pav": {"v": 2, "why": "w"}}}
    order = {"style": "S.", "dishes": [{"id": "a", "title": "A", "draw": "da"}],
             "words": [{"id": "pav", "title": "パオ", "draw": "dp"}]}
    ss = {s["slot"]: s for s in la.slots(spec, order, Path("/nonexistent"), None)}
    w = ss.get("word:pav", {})
    man = {"dishes": {"a": {"job": "food-a"}}, "words": {"pav": {"job": "word-pav2"}}}
    want(w.get("id") == "word-pav2" and w.get("kind") == "word" and w["prompt"].endswith("S. Subject: dp")
         and (la.entry_of(man, w) or {}).get("job") == "word-pav2" and (la.entry_of(man, ss["dish:a"]) or {}).get("job") == "food-a",
         f"9 基本用語の絵は word:<id>（id {w.get('id')}・料理と同じ頼みの型・manifest の words から読む）")
    print("通った" if not bad else f"落ちた {len(bad)}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
