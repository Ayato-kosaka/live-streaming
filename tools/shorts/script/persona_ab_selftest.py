#!/usr/bin/env python3
"""題の頭の肩書きの言い方の A/B テスト（帳面 F-119・2026-12-21 #1403 の返事 7922191472）の見張り。ネットにも EC2 にも出ない。

    python3 tools/shorts/script/persona_ab_selftest.py

| 足 | 見ること |
| --- | --- |
| `conf` | 本物の `persona_ab.json` が読める（候補3つまで・id が重ならない・言い方の字が自分の match に合う）。例の題がその言い方で始まる |
| `of` | 題がどの言い方で始まるか: 国旗が頭でも読み、どれでもない題・名乗りが途中の題は None |
| `card` | 題の札は1段目に名乗り・2段目から題、YouTube の題は名乗り＋題で、`of` がどの言い方か読める（A/B の数えが壊れない）。札を名乗りと題に分け、題の文に名乗りを入れた前の形は分けない |
| `next` | 台帳の順番: YouTube の記録（dropped を除く）のいちばん新しい言い方の次。最後の次は先頭。無ければ先頭。TikTok と言い方の無い記録は数えない |
| `posted` | 台帳の記録に head が残り（`posted.begin`）、id の字でない head は読めない台帳として止まる |
| `post` | `post.py` が手元の投稿文の YouTube の題から言い方を読む（`--dir` の post_<案>.json・`--post-json`）。読めなければ None |
| `metrics` | `shorts_metrics.by_head`: 7日の比を言い方ごとに中央値で並べ、5本ずつ揃うまでは「まだ分からない」。24時間・TikTok・台帳に無い動画は数えない。EC2 に渡すのは {動画ID: 言い方} だけ |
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


def leg_card():
    title = "宿代4000円をドヤ顔で払ったら、\n60円のお札やった"
    for h in P.heads():
        c, y = P.card(h, title), P.yt_title(h, title.replace("\n", ""))
        check(P.split_card(c) == (h["head"], title), f"{h['id']}: 札を（名乗り, 題）に分ける")
        check(P.of(c) == P.of(y) == P.of("🇷🇸" + y) == h["id"], f"{h['id']}: 札と YouTube の題から、割り当てた言い方が読める")
        check(h["head"] in P.brief_line(h) and "入れない" in P.brief_line(h), f"{h['id']}: 作文者には、題にも1行目にも入れないと書く")
    old = "脱サラ海外旅ライバーが\nセルビアの大聖堂行ったら、金ピカ！"
    check(P.split_card(old) == (None, old), "題の文に名乗りを入れた前の形は分けない")
    check(P.split_card("アプリ作り始めて1年、\nついに1日4700人突破！")[0] is None and P.split_card("脱サラ海外旅ライバー")[0] is None,
          "名乗りの無い札・名乗りだけの札は分けない")
    check(P.split_card("🇷🇸 脱サラ海外旅ライバー\n🇷🇸セルビアで…")[0] == "脱サラ海外旅ライバー", "国旗が頭の名乗りの段も読む")


def leg_next():
    ids = [h["id"] for h in P.heads()]
    check(P.next_head([])["id"] == ids[0], "台帳に言い方の付いた記録が無ければ先頭")
    check(P.next_head([yt(ids[0]), yt(ids[1])])["id"] == ids[2 % len(ids)], "いちばん新しい言い方の次")
    check(P.next_head([yt(ids[-1])])["id"] == ids[0], "最後の候補の次は先頭")
    check(P.next_head([yt(ids[0]), yt(ids[1], place="tiktok"), yt(ids[2 % len(ids)], state="dropped"), yt(None)])["id"] == ids[1 % len(ids)],
          "TikTok・dropped・言い方の無い記録は数えない")
    check(P.counts([yt(ids[0]), yt(ids[0]), yt(ids[1], place="tiktok")]) == {i: (2 if i == ids[0] else 0) for i in ids}, "本数は YouTube だけ")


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

    def row(vid, cp="7d", ev=1.0, st=1.0, platform="youtube", prov=False):
        return {"platform": platform, "video_id": vid, "checkpoint": cp, "provisional": prov,
                "engaged_views": ev * base["engaged_views_7d"], "stayed_to_watch_pct": st * base["stayed_to_watch_pct"],
                "views": ev * base["views_7d"]}
    heads = {"v1": "liver", "v2": "liver", "v3": "tabi"}
    rows = [row("v1", ev=1.0), row("v2", ev=3.0, prov=True), row("v3", ev=2.0), row("v1", cp="24h", ev=9.0),
            row("v3", platform="tiktok", ev=9.0), row("v9", ev=9.0)]
    r = M.by_head(rows, heads, ["liver", "tabi", "shinu"])
    by = {e["head"]: e for e in r["heads"]}
    check(by["liver"]["n"] == 2 and by["liver"]["engaged_x"] == 2.0 and by["liver"]["provisional"] == 1, "7日の比を言い方ごとに中央値（仮の本数も）")
    check(by["tabi"]["n"] == 1 and by["shinu"]["n"] == 0 and by["shinu"]["engaged_x"] is None, "24時間・TikTok・台帳に無い動画は数えず、0本の言い方も並ぶ")
    check(r["verdict"].startswith("まだ分からない"), "5本ずつ揃うまでは「まだ分からない」")
    full = [row(f"a{i}", ev=1.0) for i in range(5)] + [row(f"b{i}", ev=2.0) for i in range(5)]
    r2 = M.by_head(full, {**{f"a{i}": "liver" for i in range(5)}, **{f"b{i}": "tabi" for i in range(5)}}, ["liver", "tabi"])
    check("揃った" in r2["verdict"] and "tabi" in r2["verdict"], "揃えば EV の中央値がいちばん高い言い方を名指す（決めるのは人）")
    md = M.by_head_md(r, {"liver": "脱サラ海外旅ライバー"})
    check("脱サラ海外旅ライバー（liver）" in md and "まだ分からない" in md, "表は言い方の字と id・判定の1行")
    sh = M.by_head_sh(heads, ["liver", "tabi"])
    check('"v1": "liver"' in sh and "by-head --heads" in sh and "--json" in sh, "EC2 に渡すのは {動画ID: 言い方} だけで、比を RESULT の1行で返させる")


def main() -> int:
    for name, leg in (("conf", leg_conf), ("of", leg_of), ("card", leg_card), ("next", leg_next), ("posted", leg_posted), ("post", leg_post),
                      ("metrics", leg_metrics)):
        print(f"[{name}]")
        leg()
    print("\n" + ("✕ 落ちた: " + " / ".join(FAIL) if FAIL else "○ ぜんぶ通った"))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
