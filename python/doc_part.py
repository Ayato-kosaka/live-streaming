#!/usr/bin/env python3
"""**文書の、要る節だけを出す。** 長い仕様を通しで読まないための道具（決定の記録 0166）。

    python3 python/doc_part.py docs/island-standards.md            # 節の番号・字数・題の一覧
    python3 python/doc_part.py docs/island-standards.md 1 4 32     # その節だけ
    python3 python/doc_part.py docs/island-standards.md 32.13      # 節の中の条（行頭が「13. 」「- **13**」「32.13」など）
    python3 python/doc_part.py docs/shorts.md 7 --max 4000         # 1節の上限（既定 6,000字。超えたら残りの字数を言う）

文書や名指しの節が無ければ、無い物の名を出して 1 で終わる。
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

HEAD = re.compile(r"(?m)^## +(?:([0-9]+|[A-Z])[.．]? *)?(.*)$")


def sections(text: str) -> list[tuple[str, str, str]]:
    """(番号, 題, 本文)。番号の無い節は、題の頭の語を番号の代わりにする"""
    at = list(HEAD.finditer(text))
    out = []
    for i, m in enumerate(at):
        end = at[i + 1].start() if i + 1 < len(at) else len(text)
        title = re.sub(r"[*`]", "", m.group(2)).strip()
        out.append((m.group(1) or title.split(" ")[0][:12], title, text[m.start():end].rstrip()))
    return out


def item(body: str, sec: str, no: str) -> str | None:
    """節の中の1条。次の条か見出しの手前まで"""
    start = re.compile(rf"(?m)^(?:#+ +|[-*] +)?\**(?:{re.escape(sec)}\.)?{re.escape(no)}(?![0-9])[.．)）*　 ]")
    m = start.search(body, body.find("\n") + 1)
    if not m:
        return None
    nxt = re.compile(rf"(?m)^(?:#+ |(?:[-*] +)?\**(?:{re.escape(sec)}\.)?[0-9]+[.．)）*])").search(body, m.end())
    return body[m.start():nxt.start() if nxt else len(body)].rstrip()


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="文書の、要る節だけを出す")
    ap.add_argument("doc")
    ap.add_argument("part", nargs="*")
    ap.add_argument("--max", type=int, default=6000)
    a = ap.parse_args(argv)
    p = Path(a.doc)
    if not p.is_file():
        print(f"文書が無い: {a.doc}", file=sys.stderr)
        return 1
    secs = sections(p.read_text(encoding="utf-8"))
    if not secs:
        print(f"「## 」の節が無い: {a.doc}", file=sys.stderr)
        return 1
    if not a.part:
        for n, t, b in secs:
            print(f"{n:>4}  {len(b):>6,}字  {t[:60]}")
        return 0
    lost = []
    for want in a.part:
        sec, _, no = want.lstrip("§").partition(".")
        hit = [b for n, t, b in secs if n == sec or (not sec.isdigit() and len(sec) > 1 and sec in t)]
        got = [item(b, sec, no) for b in hit] if no else hit
        got = [g for g in got if g]
        if not got:
            lost.append(want)
            continue
        for g in got:
            print(g[:a.max])
            if len(g) > a.max:
                print(f"…（あと {len(g) - a.max:,}字。--max で広げる）")
            print()
    if lost:
        print(f"無い節: {' '.join(lost)}（一覧は、節を付けずに打つ）", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
