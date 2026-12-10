#!/usr/bin/env python3
"""歌の場面の長さの検査（`sing_len`）: あやとが歌う場面を長く流したら落とす（帳面 F-110）。

    python3 tools/shorts/qa/sing.py <plan.json | edit_*.json> …   # 書き出す前に（指示書でも測れる）

あやと:

> いよいよ僕の番の後に歌ってるシーンが聞こえないし、カットしない。（2026-12-03 #1554。1回目）
>
> 歌ってるシーン長すぎる。ワンピースって腕を上げてるところで終わりで切ってください（2026-12-04 チャット。2回目）

1回目は「歌を切らない・聞かせる」だった。ナイトライフの回 night-p1-v8 は歌を **16秒** 流し、2回目で「長すぎる。
山（腕を上げた所）で終える」になった。声は切らずに聞かせるが、歌い切るまでは流さない。

## 何を「歌の場面」とするか

時間割（`plan.json` の `cuts`）で **`"sing": true`** の付いたカット。出来上がりで隣り合う（前の終わりのコマ＝次の頭のコマ）
歌のカットは、寄りや素材が替わっても**1つの場面**と数える（見る人には、歌がひと続きに流れている）。
印は組む道具（`plan/build_edit.py`）が spec の行・上書きの行・上書きのカットの `sing` から指示書のカットへ運び、
書き出し（`render.py`）が指示書のカットをそのまま時間割に写す。

## 線（`SING_MAX_SEC` = 8.0秒）

1場面が **8.0秒を越えたら**落とす（ちょうど 8.0秒は通す）。night-p1-v8 の 16秒が「長すぎる」と言われ、
1回目の night-p1-v5 は歌が数秒で切れて「聞こえない」と言われた。その間で、歌の山（サビの頭から腕を上げる所）が
入る長さとして、言われた 16秒の半分に置いた。ショートの1行は3秒前後（F-028）なので、8秒は行の2〜3本ぶんになる。

`sing` が1つも無い回は**対象外（合格）**。時間割が無ければ測れない。

3秒の決まり（`cut_length`。F-028）は、歌のカットには当てない（声を切らずに置くと、1カットが3秒を越える。
1回目に歌を切らずに置いたら `cut_length` が落とした）。当てた場合の値は `cut_length` の measured の `exempt_sing` に残る。
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from common import FAIL, NA, PASS, Ctx, result

TITLE = "歌の場面の長さ（F-110）"
# 歌の1場面の上限（秒）。これを越えたら落とす。night-p1-v8 の 16秒が「長すぎる。腕を上げてるところで終わりで切って」
# （あやと 2026-12-04）と言われ、v5 の数秒は「聞こえない・カットしない」（12/03）と言われた。歌の山が入る長さとして 16秒の半分
SING_MAX_SEC = 8.0


def cut_frames(c: dict) -> int:
    return int(c.get("frames") or (int(c["out"]) - int(c["in"])))


def placed(cuts: list[dict]) -> list[dict]:
    """カットに出来上がりの頭のコマ（at）を付けた写し。時間割は at を持つ。指示書（edit）は並びの順に足していく
    （書き出しの plan と同じ数えかた）。"""
    out, t = [], 0
    for k, c in enumerate(cuts):
        if not isinstance(c, dict) or "in" not in c or "out" not in c and "frames" not in c:
            continue
        at = int(c["at"]) if "at" in c else t
        n = cut_frames(c)
        out.append({"k": k, "at": at, "frames": n, "sing": bool(c.get("sing")), "row": c.get("row"),
                    "shows": c.get("shows")})
        t = at + n
    return sorted(out, key=lambda c: c["at"])


def scenes(cuts: list[dict], fps: float) -> list[dict]:
    """歌の場面（隣り合う `sing` のカットをまとめたもの）。出来上がりの順。"""
    out: list[dict] = []
    prev_end = None
    for c in placed(cuts):
        if not c["sing"]:
            prev_end = None
            continue
        if out and prev_end == c["at"]:
            out[-1]["cuts"].append(c["k"])
            out[-1]["to"] = c["at"] + c["frames"]
            if c["row"] is not None and c["row"] not in out[-1]["rows"]:
                out[-1]["rows"].append(c["row"])
        else:
            out.append({"cuts": [c["k"]], "from": c["at"], "to": c["at"] + c["frames"],
                        "rows": [c["row"]] if c["row"] is not None else [], "shows": c["shows"]})
        prev_end = c["at"] + c["frames"]
    for s in out:
        s["from_s"], s["to_s"] = round(s["from"] / fps, 2), round(s["to"] / fps, 2)
        s["sec"] = round((s["to"] - s["from"]) / fps, 2)
    return out


def judge(cuts: list[dict], fps: float) -> tuple[str, str, dict, list[str]]:
    sc = scenes(cuts, fps)
    m = {"cuts": len(cuts), "sing_cuts": sum(len(s["cuts"]) for s in sc), "scenes": sc,
         "longest_sec": max((s["sec"] for s in sc), default=0.0)}
    if not sc:
        return PASS, f"対象外: 歌の印（`sing: true`）のカットが無い（{len(cuts)} カット）", m, []
    bad = [s for s in sc if s["sec"] > SING_MAX_SEC + 1e-6]
    probs = []
    for s in bad:
        rows = "・".join(f"{r}行目" for r in s["rows"]) or "?"
        probs.append(f"{s['from_s']:.2f}〜{s['to_s']:.2f}秒（{rows}・カット {s['cuts'][0]}〜{s['cuts'][-1]}）の歌の場面が "
                     f"{s['sec']:.2f}秒（線 {SING_MAX_SEC:g}秒まで） → 声は切らずに、歌の山（腕を上げた所など）で場面を終える（F-110）")
    summ = (f"歌の場面 {len(sc)}・いちばん長い場面 {m['longest_sec']:.2f}秒／線 {SING_MAX_SEC:g}秒を越える場面 {len(bad)}")
    return (FAIL if bad else PASS), summ, m, probs


def check(ctx: Ctx) -> dict:
    cid = "sing_len"
    th = {"max_scene_sec": SING_MAX_SEC, "scene": "時間割の `sing: true` のカットで、出来上がりで隣り合うものを1場面"}
    if not ctx.plan or not ctx.plan.get("cuts"):
        return result(cid, TITLE, NA, "時間割（plan.json の cuts）が無く、歌の場面を見られない", thresholds=th)
    status, summ, m, probs = judge(ctx.plan["cuts"], float(ctx.plan.get("fps") or 30))
    return result(cid, TITLE, status, summ, measured=m, thresholds=th, problems=probs)


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__.split("\n\n")[1])
        return 2
    worst = 0
    for p in argv:
        doc = json.loads(Path(p).read_text(encoding="utf-8"))
        fps = float(doc.get("fps") or 30)
        status, summ, _, probs = judge(doc.get("cuts") or [], fps)
        print(f"{'✕' if status == FAIL else '○'} {p}: {summ}")
        for x in probs:
            print(f"  - {x}")
        worst = max(worst, 1 if status == FAIL else 0)
    return worst


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
