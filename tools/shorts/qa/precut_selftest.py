#!/usr/bin/env python3
"""`precut.py`（書き出す前に止める、フックの止め絵と使い回し）の見張り。帳面 F-139。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import precut  # noqa: E402


def cut(src, a, b, kind=None):
    c = {"src": src, "in": int(a * 30), "out": int(b * 30), "note": src}
    return {**c, "kind": kind} if kind else c


def fill(n, start=0):
    return [cut(f"x{start + i}", 0, 2, "footage") for i in range(n)]


CASES = [
    ("全部ちがう動画は通す", fill(8), 0),
    ("0秒目の写真（1.4秒でも）を止める", [cut("p", 0, 1.4, "card")] + fill(6), 1),
    ("フックの2カット目の作った画を止める", fill(1) + [cut("p", 0, 2, "art")] + fill(6, 1), 1),
    ("4秒より後の写真1枚は通す", fill(2) + [cut("p", 0, 2, "card")] + fill(6, 2), 0),
    ("写真の2回目は、離れていても止める", fill(2) + [cut("p", 0, 2, "card")] + fill(6, 2) + [cut("p", 3, 5, "card")], 1),
    ("3カット目に、1カット目の動画が戻れば止める（別の時刻でも）", [cut("a", 0, 1.5, "footage"), cut("b", 0, 2, "footage"), cut("a", 20, 22, "footage")] + fill(5), 1),
    ("配信の1本から、離れた時刻を2回は通す", [cut("c", 0, 2), cut("b", 0, 2), cut("c", 60, 62)] + fill(5), 0),
    ("配信の同じ場面が、はじめの10秒に戻れば止める", [cut("c", 0, 2), cut("b", 0, 2), cut("c", 6, 8)] + fill(5), 1),
    ("10秒より後なら、同じ動画の別の時刻は通す", [cut("a", 0, 2, "footage")] + fill(6) + [cut("a", 5, 7, "footage")], 0),
    ("同じ瞬間の2回目は、10秒より後でも止める", [cut("a", 0, 2, "footage")] + fill(6) + [cut("a", 1, 3, "footage")], 1),
    ("続けて並べた同じ素材は1回", [cut("a", 0, 2, "footage"), cut("a", 2, 4, "footage")] + fill(5), 0),
]


def main() -> int:
    bad = 0
    for name, cuts, want in CASES:
        got = precut.problems({"fps": 30, "cuts": cuts})
        ok = bool(got) == bool(want)
        bad += not ok
        print(f"  {'○' if ok else '✕'} {name}" + ("" if ok else f"（出たもの: {got}）"))
    print("○ 書き出す前の画の並びの見張りが通った" if not bad else f"✕ {bad} 個ちがう")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
