#!/usr/bin/env python3
"""
**建物の絵の小さい写し（目録の `lo`）と中くらいの写し（`md`）が、いまの元の絵から焼かれているか。**

島の描き手は建物の絵をまず小さい写しで読み、近景のカメラの周りだけ細かい絵に差し替える（`scene.ts` の `stepSharp`。
#1660）。スマホの細かい絵は中くらいの写し（元の絵を開くと1枚 31〜42MB で、描くプロセスが落ちた。#375・G-156）。
目録の行を書き直す道具（`game_art.py` の `take`・`plotbefore.mjs`）は `lo`・`md` を持ち越さないので、焼き直しを忘れると、
その建物は島に入るたびに元の絵（1枚 200〜900KB・開くと 30MB 超）で読まれ、見た目は変わらないまま重くなる。それを赤にする。
直しかたは `python3 tools/game/art_lo.py`。

対照: 観覧車の小さい写し・中くらいの写しの指紋をそれぞれ1字ずらした目録で、`--check` が落ちることを見る。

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
        print(f"::error::建物の絵の写しが古い・無い（{len(lines)}件）。python3 tools/game/art_lo.py で焼き直す")
        for x in lines[:8]:
            print("  " + x)
        bad += 1
    key = "ferris-wheel:built"
    for tier, name in (("xs", "極小の写し"), ("lo", "小さい写し"), ("md", "中くらいの写し")):
        art = json.loads(ART.read_text(encoding="utf-8"))
        if not art.get(key, {}).get(tier):
            print(f"::error::対照に使う {key} の{name}が無い")
            return 1
        art[key][tier]["of"] = "x" + art[key][tier]["of"][1:]
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "art.json"
            p.write_text(json.dumps(art, ensure_ascii=False), encoding="utf-8")
            if check(p).returncode == 0:
                print(f"::error::対照: {name}の指紋をずらした目録で --check が落ちない（確かめが効いていない）")
                bad += 1
    if not bad:
        print("ok 建物の絵の極小・小さい・中くらいの写しは、いまの元の絵から焼かれている（対照も3つとも落ちる）")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
