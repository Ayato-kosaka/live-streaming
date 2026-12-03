#!/usr/bin/env python3
"""ぼかしの検査（`no_blur`）: 顔をぼかす指定が1つでもあれば落とす（帳面 F-109）。

    python3 tools/shorts/qa/noblur.py <edit_*.json | overrides*.json | blur.json | plan.json> …   # 書き出す前に

あやと（2026-12-03、#1553・#1554）:

> 海外友人のモザイクは不要です。
> モザイクは不要です。今後も全て不要。

クリスマスマーケットの回 xmro-p1-v2 で海外の友人の顔を、ナイトライフの回 night-p1-v5 で通りがかりの人の顔をぼかしていた。
前の決まり（第三者の顔はぼかす）のまま、組む道具（`build_edit.py`）が撮影の素材の顔を必ずぼかし、顔の検査（`faces`）が
「ぼかしていない顔」を人に回していた。いまは顔をそのまま出す。組む道具は `blur` を入れず、ここが残りを落とす。

## 何を「ぼかしの指定」とするか

読んだ文書の中を全部たどり、**`blur` の鍵に、空でない並び（箱の一覧）**があれば1つと数える。並びでない `blur`
（字の影のぼかし `shadow.blur` の数・対談の帯の `fit: "blur"`＝背景を埋める書き方）は顔のぼかしではないので数えない。
ぼかしの帳面（`face_scan.py` が書く `blur.json`）は、`regions` に箱が1つでもあれば数える。

- 品質チェックの中（`check.py` の `no_blur`）: 書き出しの時間割（`plan.json`）。書き出しは指示書のカットを
  そのまま写す（`render.py` の `plan`）ので、指示書の `cuts[].blur` はここに出る。時間割が無ければ not-checkable
- 手で回すとき（上の呼びかた）: 指示書・上書き（`rows.*.cuts[].blur`）・ぼかしの帳面を、書き出す前に見る。1つでもあれば 1 で終わる
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from common import FAIL, NA, PASS, Ctx, result

TITLE = "ぼかしの指定（F-109）"


def spots(doc, path: str = "") -> list[tuple[str, int]]:
    """文書の中の、顔をぼかす指定（場所, 箱の数）。"""
    out: list[tuple[str, int]] = []
    if isinstance(doc, dict):
        regs = doc.get("regions")
        if isinstance(regs, list) and regs and ("footage" in doc or all(isinstance(r, dict) and "from_t" in r for r in regs)):
            out.append((f"{path}regions", len(regs)))   # ぼかしの帳面（blur.json）
        for k, v in doc.items():
            if k == "blur" and isinstance(v, list) and v:
                out.append((f"{path}blur", len(v)))
            elif isinstance(v, (dict, list)) and k != "regions":
                out += spots(v, f"{path}{k}.")
    elif isinstance(doc, list):
        for i, v in enumerate(doc):
            out += spots(v, f"{path}{i}.")
    return out


def check(ctx: Ctx) -> dict:
    cid = "no_blur"
    th = {"max_blur_regions": 0, "where": "plan.json の中の、空でない blur の並び（cuts[].blur ほか）"}
    if not ctx.plan or not ctx.plan.get("cuts"):
        return result(cid, TITLE, NA, "時間割（plan.json の cuts）が無く、ぼかしの指定を見られない", thresholds=th)
    # 様式（style）は字の影の blur（数）を持つだけなので見ない。たどるのは時間割の中身
    found = spots({k: v for k, v in ctx.plan.items() if k != "style"})
    fps = float(ctx.plan.get("fps") or 30)
    m = {"cuts": len(ctx.plan["cuts"]), "blur_specs": [{"where": w, "regions": n} for w, n in found],
         "blur_regions": sum(n for _, n in found)}
    if found:
        probs = []
        for w, n in found:
            parts = w.split(".")
            if len(parts) >= 3 and parts[0] == "cuts" and parts[1].isdigit():
                c = ctx.plan["cuts"][int(parts[1])]
                at = c.get("at")
                when = f"{at / fps:.2f}秒〜（{c.get('row', '?')}行目・{Path(str(c.get('path', ''))).name}）" if at is not None else ""
                probs.append(f"{when} カット {parts[1]} にぼかしの箱 {n} 個 → 指示書と上書きの blur を消して組み直す"
                             "（顔はそのまま出す。F-109）")
            else:
                probs.append(f"{w} にぼかしの箱 {n} 個 → 消す（顔はそのまま出す。F-109）")
        return result(cid, TITLE, FAIL, f"ぼかしの指定 {len(found)} か所・箱 {m['blur_regions']} 個（{m['cuts']} カット中）",
                      measured=m, thresholds=th, problems=probs)
    return result(cid, TITLE, PASS, f"ぼかしの指定は無い（{m['cuts']} カット）", measured=m, thresholds=th)


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__.splitlines()[2].strip())
        return 2
    bad = 0
    for a in argv:
        try:
            doc = json.loads(Path(a).read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            print(f"✕ 読めない: {a}（{e}）")
            return 2
        if isinstance(doc, dict):
            doc = {k: v for k, v in doc.items() if k != "style"}
        found = spots(doc)
        bad += len(found)
        print(("✕ " if found else "○ ") + f"{a}: ぼかしの指定 {len(found)} か所"
              + "".join(f"\n  - {w}（箱 {n} 個）" for w, n in found))
    if bad:
        print("→ 顔はぼかさない（帳面 F-109）。blur を消して組み直す")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
