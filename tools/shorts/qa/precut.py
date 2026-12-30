#!/usr/bin/env python3
"""書き出す前に、指示書の字だけで「フックの止め絵」と「同じ素材の使い回し」を止める（帳面 F-139）。

    python3 tools/shorts/qa/precut.py <edit_*.json> …     # 0=よい / 1=直す所を出す

あやと（2026-12-30、12/29 に出した回を見て）「同じ素材を使い回してる」「一番初めのフックがまず質が悪い。あれ動画じゃないですよね」
「3枚目のカットが1枚目のカットと被ってる」。仕上がりの検査（`hook_still`・`shot_reuse`）は書き出しのあとに走るので、直すたびに
書き出しと検査の1周が要る。並びの字だけで分かることは、`render/remote.py up` が書き出す前にここで止める。

| 見る所 | 止めるもの |
| --- | --- |
| はじめの 3秒 | 写真・作った画（`kind` が card・art）。動きを付けても止め絵 |
| はじめの 10秒 | 間に別のカットを挟んで戻ってくる、同じ素材。配信は元の時刻が 10秒より離れていれば別の画 |
| 全部 | 写真・作った画の2回目。撮った動画・配信の同じ瞬間（元の時刻が 1秒以内）の2回目 |

続けて並べた同じ素材は1回と数える（行の境で割っただけ）。
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HOOK_S, EARLY_S = 3.0, 10.0
NEAR_S, MOMENT_S = 10.0, 1.0
STILL = ("card", "art")


def problems(edit: dict) -> list[str]:
    fps = float(edit.get("fps") or 30)
    runs: list[dict] = []
    at, out = 0.0, []
    for i, c in enumerate(edit.get("cuts") or []):
        a, b = float(c.get("in", 0)) / fps, float(c.get("out", 0)) / fps
        kind, name = c.get("kind") or "stream", (c.get("shows") or c.get("note") or "")[:40]
        if at < HOOK_S and kind in STILL:
            out.append(f"{at:.1f}秒・{i + 1}カット目「{name}」: フックに{'写真' if kind == 'card' else '作った画'}が在る → 撮った動画に替える")
        if runs and runs[-1]["src"] == c.get("src"):
            runs[-1]["spans"].append((a, b))
        else:
            runs.append({"src": c.get("src"), "at": at, "spans": [(a, b)], "kind": kind, "n": i + 1, "name": name})
        at += b - a
    for j, r in enumerate(runs):
        for q in runs[:j]:
            if q["src"] != r["src"]:
                continue
            gap = min(max(x[0], y[0]) - min(x[1], y[1]) for x in q["spans"] for y in r["spans"])
            why = None
            if r["kind"] in STILL:
                why = "同じ写真・作った画の2回目"
            elif gap <= MOMENT_S:
                why = "同じ瞬間の2回目"
            elif r["at"] < EARLY_S and (r["kind"] != "stream" or gap <= NEAR_S):
                why = f"はじめの {EARLY_S:g}秒に同じ素材が戻ってくる"
            if why:
                out.append(f"{r['at']:.1f}秒・{r['n']}カット目「{r['name']}」: {why}（前は {q['at']:.1f}秒・{q['n']}カット目） → 別の画に替える")
                break
    return out


def stops(edits: list) -> list[str]:
    """`remote.py up` が書き出す前に呼ぶ。1行でも返れば書き出さない。"""
    out = []
    for e in edits:
        ps = problems(json.loads(Path(e).read_text(encoding="utf-8")))
        if ps:
            out.append(f"{e}: 書き出す前に、画の並びを直す（帳面 F-139）\n     " + "\n     ".join(ps))
    return out


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__)
        return 2
    s = stops(argv)
    print("\n".join(s) if s else f"○ {len(argv)} 本とも、フックは撮った動画で、同じ画の使い回しは無い")
    return 1 if s else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
