#!/usr/bin/env python3
"""musiclen（帳面 F-108）の見張り: 曲より長い尺は落ち、曲に収まる尺と、曲に乗せない回は合格。"""
from __future__ import annotations

import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent))
import musiclen  # noqa: E402


def ctx(dur, clip):
    st = {} if clip is None else {"music_clip_sec": clip}
    return SimpleNamespace(style=st, probe={"format": {"duration": str(dur)}})


CASES = [
    ("k2k-p4-v1 の 71秒・曲 23秒 → 落ち", 71.17, 23.0, "fail"),
    ("北欧旅と同じ 23秒 → 合格", 23.0, 23.0, "pass"),
    ("余韻の 0.2秒 → 合格", 23.2, 23.0, "pass"),
    ("曲に乗せない回（声の回）→ 対象外で合格", 58.0, None, "pass"),
]


def main() -> int:
    bad = 0
    for name, dur, clip, want in CASES:
        got = musiclen.check(ctx(dur, clip))["status"]
        ok = got == want
        bad += not ok
        print(f"{'○' if ok else '✕'} {name}: {got}")
    print("musiclen_selftest:", "OK" if not bad else f"{bad} 件ずれ")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
