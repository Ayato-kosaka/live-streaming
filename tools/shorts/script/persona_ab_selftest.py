#!/usr/bin/env python3
"""題の頭の肩書きの言い方の A/B テスト（帳面 F-119・2026-12-21 #1403 の返事 7922191472）の見張り。ネットにも EC2 にも出ない。

    python3 tools/shorts/script/persona_ab_selftest.py

| 足 | 見ること |
| --- | --- |
| `conf` | 本物の `persona_ab.json` が読める（比べる案は2つまで・id が重ならない・言い方の字が自分の match に合う）。例の題がその言い方で始まる |
| `of` | 題がどの言い方で始まるか: 国旗が頭でも読み、どれでもない題・名乗りが途中の題は None |
| `next` | 台帳の順番: YouTube の記録（dropped を除く）のいちばん新しい言い方の次。最後の次は先頭。無ければ先頭。TikTok と言い方の無い記録は数えない |
| `posted` | 台帳の記録に head が残り（`posted.begin`）、id の字でない head は読めない台帳として止まる |
| `post` | `post.py` が手元の投稿文の YouTube の題から言い方を読む（`--dir` の post_<案>.json・`--post-json`）。読めなければ None |
| `metrics` | `shorts_metrics.by_head`: 公開24時間の比を案ごとに中央値で並べ、14本ずつ揃うまでは「まだ決めない」。7日・TikTok・台帳に無い動画・終わった言い方は数えない。EC2 に渡すのは {動画ID: 言い方} だけ |
| `test` | 比べるのは一度に1つ・2案（3案は読まない）。期間・本数・倍率が数える道具と同じ。終わった言い方は割り当てない（決定の記録 0147） |
"""
from __future__ import annotations

import json
import os
import sys
import tempfile
import types
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(ROOT / "tools" / "shorts" / "post"))
sys.path.insert(0, str(ROOT / "tools" / "shorts" / "metrics"))
sys.modules.setdefault("ec2", types.ModuleType("ec2"))   # post.py は EC2 の道具を読むが、ここでは触らない
import persona_ab as P  # noqa: E402
import posted  # noqa: E402
import post  # noqa: E402
import shorts_metrics as M  # noqa: E402

FAIL: list = []


def check(cond, what):
    print(("  ○ " if cond else "  ✕ ") + what)
    if not cond:
        FAIL.append(what)


def yt(head, state="done", place="youtube"):
    return {"plan": "x/A", "place": place, "state": state, "head": head}


def leg_conf():
    c = P.load()
    hs = c["heads"]
    check(1 <= len(hs) <= 3 and len({h["id"] for h in hs}) == len(hs), "候補は3つまで・id が重ならない")
    check(all(P.of(h["example"], c) == h["id"] for h in hs), "例の題が、それぞれの言い方で始まる")
    with tempfile.TemporaryDirectory() as td:
        bad = Path(td) / "bad.json"
        bad.write_text(json.dumps({"heads": [{"id": "a", "head": "脱サラ", "match": "海外"}]}), encoding="utf-8")
        try:
            P.load(bad)
            ok = False
        except ValueError:
            ok = True
    check(ok, "言い方の字が自分の match に合わない候補は読まない")


def leg_of():
    check(P.of("🇷🇸脱サラ海外旅ライバーがセルビアの大聖堂行ったら、金ピカ！") == "liver", "国旗が頭の「脱サラ海外旅ライバーが…」は liver")
    check(P.of("脱サラして海外を旅してる私が🇷🇸セルビアで…") == "tabi", "「脱サラして海外を旅してる…」は tabi")
    check(P.of("脱サラ旅人が死ぬまでにやりたいこと。セルビアで…") == "shinu", "「脱サラ旅人が死ぬまでにやりたいこと」は shinu")
    check(P.of("🇷🇸セルビアの大聖堂に入ったら…") is None and P.of("セルビアで脱サラ海外旅ライバーが…") is None,
          "名乗りの無い題・名乗りが途中の題は None")


def two():
    """比べているとき（2案）の形。いまは1案なので、前の2案で順番の仕組みを見る。"""
    c = P.load()
    return dict(c, heads=[h for h in c["retired"] if h["id"] in ("shinu", "tabi")], retired=[h for h in c["retired"] if h["id"] == "liver"])


def leg_next():
    c = two()
    ids = [h["id"] for h in P.heads(c)]
    P_next = lambda rows: P.next_head(rows, c)  # noqa: E731
    check(P_next([])["id"] == ids[0], "台帳に言い方の付いた記録が無ければ先頭")
    check(P_next([yt(ids[0]), yt(ids[1])])["id"] == ids[2 % len(ids)], "いちばん新しい言い方の次")
    check(P_next([yt(ids[-1])])["id"] == ids[0], "最後の候補の次は先頭")
    check(P_next([yt(ids[0]), yt(ids[1], place="tiktok"), yt(ids[2 % len(ids)], state="dropped"), yt(None)])["id"] == ids[1 % len(ids)],
          "TikTok・dropped・言い方の無い記録は数えない")
    check(P.counts([yt(ids[0]), yt(ids[0]), yt(ids[1], place="tiktok")], c) == {i: (2 if i == ids[0] else 0) for i in ids}, "本数は YouTube だけ")


def leg_posted():
    with tempfile.TemporaryDirectory() as td:
        p = os.path.join(td, "posted.json")
        posted.save([], p)
        rec = posted.begin("a" * 64, "youtube", "vid/A", path=p, head="tabi")
        rows = posted.load(p)
        check(rec.get("head") == "tabi" and rows[-1].get("head") == "tabi", "台帳の記録に head が残る")
        rows.append(dict(rows[-1], head="脱サラ 旅"))
        posted.save(rows, p)
        try:
            posted.load(p)
            ok = False
        except posted.Broken:
            ok = True
        check(ok, "id の字でない head は、読めない台帳として止まる")


def leg_post():
    with tempfile.TemporaryDirectory() as td:
        Path(td, "post_A.json").write_text(json.dumps({"youtube": {"title": "🇷🇸脱サラして海外を旅してる私がセルビアで…"}}, ensure_ascii=False),
                                           encoding="utf-8")
        Path(td, "post_B.json").write_text(json.dumps({"youtube": {"title": "セルビアで…"}}, ensure_ascii=False), encoding="utf-8")
        ns = lambda **kw: types.SimpleNamespace(**{"post_json": None, "dir": None, "option": "A", **kw})  # noqa: E731
        got = [post.head_of(ns(dir=td)), post.head_of(ns(post_json=os.path.join(td, "post_A.json"))),
               post.head_of(ns(dir=td, option="B")), post.head_of(ns())]
    check(got[:2] == ["tabi", "tabi"], "--dir の post_<案>.json・--post-json の YouTube の題から言い方を読む")
    check(got[2:] == [None, None], "名乗りの無い題・投稿文が無いときは None（head を付けない）")


def leg_metrics():
    base = M.BASELINE

    def row(vid, cp="24h", st=1.0, platform="youtube", prov=False):
        return {"platform": platform, "video_id": vid, "checkpoint": cp, "provisional": prov, "engaged_views": base["engaged_views_24h"],
                "stayed_to_watch_pct": st * base["stayed_to_watch_pct"], "views": base["views_24h"]}
    heads = {"v1": "shinu", "v2": "shinu", "v3": "tabi", "v4": "liver"}
    rows = [row("v1"), row("v2", st=3.0, prov=True), row("v3", st=2.0), row("v1", cp="7d", st=9.0),
            row("v3", platform="tiktok", st=9.0), row("v9", st=9.0), row("v4", st=9.0)]
    r = M.by_head(rows, heads, ["shinu", "tabi"])
    by = {e["head"]: e for e in r["heads"]}
    check(by["shinu"]["n"] == 2 and by["shinu"]["stayed_x"] == 2.0 and by["shinu"]["provisional"] == 1, "公開24時間の比を案ごとに中央値（仮の本数も）")
    check(by["tabi"]["n"] == 1 and set(by) == {"shinu", "tabi"}, "7日・TikTok・台帳に無い動画・終わった言い方は数えない")
    check(M.MIN_PER_HEAD == 14 and "まだ決めない（14本ずつ" in r["verdict"], "14本ずつ揃うまでは「まだ決めない」")
    md = M.by_head_md(r, {"shinu": "脱サラ旅人が死ぬまでにやりたいこと"})
    check("脱サラ旅人が死ぬまでにやりたいこと（shinu）" in md and "まだ決めない" in md, "表は言い方の字と id・判定の1行")
    sh = M.by_head_sh(heads, ["shinu", "tabi"])
    check('"v1": "shinu"' in sh and "by-head --heads" in sh and "--json" in sh, "EC2 に渡すのは {動画ID: 言い方} だけで、比を RESULT の1行で返させる")


def leg_test():
    """決定の記録 0147: 比べるのは一度に1つ・2案。終わった言い方は割り当てず、過去の題の検査だけが読む。"""
    c = P.load()
    ab = two()
    check([h["id"] for h in c["heads"]] == ["series"] and c["test"].get("stopped") and c["test"]["per_head"] == M.MIN_PER_HEAD and c["test"]["ratio"] == M.AB_RATIO,
          "いまは1案で、比べは止めたと書いてある。14本ずつ・1.2倍は、数える道具と同じ")
    check(M.add_days(c["test"]["since"], M.BLOCK_DAYS - 1) == c["test"]["until"] and M.BLOCK_DAYS == 2 * M.MIN_PER_HEAD, "期間は4週28本")
    check([P.next_head([yt(h)], ab)["id"] for h in ("liver", "shinu", "tabi")] == ["shinu", "tabi", "shinu"],
          "終わった言い方の次は願いから、そのあとは1本おき")
    check(P.of("脱サラ海外旅ライバーがセルビアで…") == "liver" and P.by_id("liver") and "liver" not in [h["id"] for h in c["heads"]], "終わった言い方も、過去の題からは読める")
    check(P.wish(ab["heads"][0]["example"]) and not P.wish(ab["heads"][1]["example"]) and not P.wish(c["heads"][0]["example"]) and not P.wish(None), "願いから入る題を見分ける")
    with tempfile.TemporaryDirectory() as td:
        three = Path(td) / "x.json"
        three.write_text(json.dumps({"heads": c["heads"] + c["retired"]}, ensure_ascii=False), encoding="utf-8")
        try:
            P.load(three)
            ok = False
        except ValueError:
            ok = True
    check(ok, "3案を並べた設定は読まない")
    s = c["heads"][0]
    check(P.tail(s) and not P.name_first() and P.name_first(ab) and P.of(s["head"] + "｜クロアチア") is None and "行ってみた！｜" in s["example"],
          "シリーズ名は投稿の題の後ろだけ（頭に置いた題は、その案に数えない）")
    check("題の頭に名乗りを置かない" in P.brief_line(s) and "読み上げない" in P.brief_line(s), "作文者に、名乗りを置かない・シリーズ名を読まないと渡す")


def main() -> int:
    for name, leg in (("conf", leg_conf), ("of", leg_of), ("next", leg_next), ("posted", leg_posted), ("post", leg_post),
                      ("metrics", leg_metrics), ("test", leg_test)):
        print(f"[{name}]")
        leg()
    print("\n" + ("✕ 落ちた: " + " / ".join(FAIL) if FAIL else "○ ぜんぶ通った"))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
