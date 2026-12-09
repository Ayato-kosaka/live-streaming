#!/usr/bin/env python3
"""
**建物の絵の小さい写し（目録の `lo`）が、いまの元の絵から焼かれているか。**

島の描き手は建物の絵をまず写しで読み、近景のカメラの周りだけ元の絵に差し替える（`scene.ts` の `stepSharp`。#1660）。
目録の行を書き直す道具（`game_art.py` の `take`・`plotbefore.mjs`）は `lo` を持ち越さないので、焼き直しを忘れると、
その建物は島に入るたびに元の絵（1枚 200〜900KB）で読まれ、見た目は変わらないまま重くなる。それを赤にする。
直しかたは `python3 tools/game/art_lo.py`。

対照: 観覧車の写しの指紋を1字ずらした目録で、`--check` が落ちることを見る。

  python3 tools/sprites/artlo_selftest.py
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
TOOL = REPO / "tools" / "game" / "art_lo.py"
ART = REPO / "site" / "public" / "game" / "art.json"


def check(art: Path | None = None) -> subprocess.CompletedProcess:
    cmd = [sys.executable, str(TOOL), "--check"] + (["--art", str(art)] if art else [])
    return subprocess.run(cmd, capture_output=True, text=True)


def main() -> int:
    bad = 0
    r = check()
    if r.returncode != 0:
        lines = [x for x in r.stdout.splitlines() if x.startswith(("古い", "絵が無い", "余り"))]
        print(f"::error::建物の絵の小さい写しが古い・無い（{len(lines)}件）。python3 tools/game/art_lo.py で焼き直す")
        for x in lines[:8]:
            print("  " + x)
        bad += 1
    art = json.loads(ART.read_text(encoding="utf-8"))
    key = "ferris-wheel:built"
    if not art.get(key, {}).get("lo"):
        print(f"::error::対照に使う {key} の写しが無い")
        return 1
    art[key]["lo"]["of"] = "x" + art[key]["lo"]["of"][1:]
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "art.json"
        p.write_text(json.dumps(art, ensure_ascii=False), encoding="utf-8")
        if check(p).returncode == 0:
            print("::error::対照: 写しの指紋をずらした目録で --check が落ちない（確かめが効いていない）")
            bad += 1
    if not bad:
        print("ok 建物の絵の小さい写しは、いまの元の絵から焼かれている（対照も落ちる）")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
