#!/usr/bin/env python3
"""**文書の節を出す道具（`python/doc_part.py`）が、違う節・欠けた節を黙って出さないかを当てる。**

    python3 python/doc_part_selftest.py
    BREAK=lost python3 python/doc_part_selftest.py   # 無い節を黙る
    BREAK=item python3 python/doc_part_selftest.py   # 条の終わりを見ない（次の条まで出す）
    BREAK=cut  python3 python/doc_part_selftest.py   # 切ったことを言わない

終了コード 0=通った / 1=落ちた / 2=当て先が見つからない。
"""
from __future__ import annotations

import contextlib
import io
import os
import sys
import tempfile
import types
from pathlib import Path

SRC = Path(__file__).resolve().parent / "doc_part.py"
BREAKS = {
    "lost": ("            lost.append(want)\n", "            pass\n"),
    "item": ("nxt.start() if nxt else len(body)", "len(body)"),
    "cut": ("            if len(g) > a.max:\n", "            if False:\n"),
}
DOC = """# 題

前書き

## 1. 一つ目

あ

## 3. **三つ目**

- **3.1** さの一
- **3.2** さの二
  続き
- **3.12** さの十二

## 出す前のチェック

- 見る
"""


def load(brk: str) -> types.ModuleType:
    text = SRC.read_text(encoding="utf-8")
    if brk:
        old, new = BREAKS[brk]
        if text.count(old) != 1:
            print(f"BREAK={brk} の当て先が {text.count(old)} か所", file=sys.stderr)
            sys.exit(2)
        text = text.replace(old, new)
    m = types.ModuleType("doc_part")
    exec(compile(text, str(SRC), "exec"), m.__dict__)  # noqa: S102
    return m


def run(m, *argv: str) -> tuple[int, str, str]:
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        rc = m.main(list(argv))
    return rc, out.getvalue(), err.getvalue()


def check(brk: str = "") -> list[str]:
    m = load(brk)
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "a.md"
        p.write_text(DOC, encoding="utf-8")
        d = str(p)
        rows = [
            ("一覧に3節", lambda: len(run(m, d)[1].splitlines()) == 3),
            ("1節だけ", lambda: "あ" in run(m, d, "1")[1] and "さの一" not in run(m, d, "1")[1]),
            ("条は次の条の手前まで", lambda: run(m, d, "3.2")[1].strip() == "- **3.2** さの二\n  続き"),
            ("3.1 と 3.12 を取り違えない", lambda: "十二" in run(m, d, "3.12")[1] and "さの一" not in run(m, d, "3.12")[1]),
            ("番号の無い節は題で引ける", lambda: "見る" in run(m, d, "出す前")[1]),
            ("無い節は 1 で名を言う", lambda: (lambda r: r[0] == 1 and "9" in r[2])(run(m, d, "1", "9"))),
            ("切ったら残りを言う", lambda: "あと" in run(m, d, "3", "--max", "10")[1]),
            ("無い文書は 1 で道を言う", lambda: (lambda r: r[0] == 1 and "a.mdx" in r[2])(run(m, d + "x"))),
        ]
        return [name for name, f in rows if not f()]


if __name__ == "__main__":
    brk = os.environ.get("BREAK", "")
    if brk:
        bad = check(brk)
        print(f"BREAK={brk}: 落ちた {bad}")
        sys.exit(1 if bad else 0)
    bad = check()
    dull = [b for b in BREAKS if not check(b)]
    print(f"{'○' if not bad else '✕'} 8件のうち落ちた {bad} ／ 壊しても落ちない {dull}")
    sys.exit(1 if bad or dull else 0)
