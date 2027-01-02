#!/usr/bin/env python3
"""ショートの週の制作を、1段=1コマンド・1本=1行で回す。**新しいセッションは `status` 1回で続きから始められる。**

    export SHORTS_WEEK_DIR=<リポジトリの外の置き場>        # または --dir
    python3 tools/shorts/week/week.py init                  # 新しい箱で1回。声のIDと曲を EC2 から取る（--save で置き直す）
    python3 tools/shorts/week/week.py status                # 全部の本の1表。次に打つ段つき
    python3 tools/shorts/week/week.py check  y5 y8          # 原稿 <dir>/<案>.json の機械の目。✕だけ
    python3 tools/shorts/week/week.py voice  y5 y8:3,7      # 声（EC2。行を選べる）
    python3 tools/shorts/week/week.py draft  y5 y8 [--est]  # 素材 → 指示書 → 下書き → 検査 → 一覧の画
    python3 tools/shorts/week/week.py final  y5 y8          # 本番（Actions）。sha256 を控え、下見のURLを出す
    python3 tools/shorts/week/week.py mark   y5 --shown "#1985" | --approved <URL>
    python3 tools/shorts/week/week.py book   y5 y8 --approval <URL> --from 2027-01-05

終了コード 0=通った / 1=✕ が在る・落ちた段が在る / 2=頼み方が足りない（承認・日付・原稿） / 3=YouTube だけ本人確認待ち。
置き場の中身・原稿の形・落ちたときは README.md。見張りは `week_selftest.py`。
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import wk_base as B  # noqa: E402
from wk_base import SCREEN, Stop, say  # noqa: E402


def cmd_check(w, a):
    import wk_check
    bad = 0
    for k in a.plans:
        j = w.load(k)
        ng = wk_check.problems(k, j, w.d)
        w.touch(k, check={"plan": B.sha_obj(j), "ng": len(ng)})
        bad |= bool(ng)
        for x in ng:
            say(f"✕ {k} {x}")
    ok = [k for k in a.plans if not (w.state(k).get("check") or {}).get("ng")]
    if ok:
        say(f"○ {' '.join(ok)}")
    return int(bad)


def cmd_voice(w, a):
    import wk_remote
    return wk_remote.voice(w, a.plans, a.retake)


def cmd_draft(w, a):
    import wk_draft
    return wk_draft.drafts(w, a.plans, a.est, a.step)


def cmd_final(w, a):
    import wk_remote
    return wk_remote.final(w, a.plans, a.over_cap, a.branch)


def cmd_book(w, a):
    import wk_book
    return wk_book.book(w, a.plans, a)


def cmd_init(w, a):
    import wk_remote
    return wk_remote.init(w, a.save)


def cmd_mark(w, a):
    """見せた先・承認の控え（status に出すだけ。投稿の関所はこれを読まない）"""
    if not (a.shown or a.approved):
        raise Stop("--shown <見せた先> か --approved <承認のURL> が要る", code=2)
    for k in a.plans:
        w.load(k)
        w.touch(k, **{x: y for x, y in (("shown", a.shown), ("approved", a.approved)) if y})
    say(f"○ {' '.join(a.plans)} 控えた")
    return 0


# ---------- status ----------

def row(w, k, rows):
    """1本の1行。ディスクと台帳だけから読む"""
    import posted
    import preflight
    j = w.load(k)
    st, plan = w.state(k), B.sha_obj(j)
    home = w.home(j, k)
    edit = home / f"edit_{k}.json"
    eh = B.edition(edit)
    c, d, f, b = (st.get(x) or {} for x in ("check", "draft", "final", "book"))
    need = [r["line"].strip("「」") for r in j["rows"] if not r.get("own")]
    have = B.voice_lines(w, k, j)
    nv = sum(x in have for x in need)
    cell = {"原稿": "未検" if c.get("plan") != plan else f"✕{c['ng']}" if c["ng"] else "○",
            "声": "○" if nv == len(need) else f"{nv}/{len(need)}"}
    if not d:
        cell["下書き"] = "−" if not eh else "前に作った"
    elif d.get("est") or d.get("plan") != plan or d.get("edit") != eh:
        cell["下書き"] = "見積り" if d.get("est") else "古い"
    else:
        cell["下書き"] = f"{d['seconds']:.0f}秒" + (f"✕{d['ng']}" if d.get("ng") else "")
    run_ = st.get("final_run") or {}
    stale = f and f.get("edit") != eh
    cell["本番"] = "待ち" if run_ and run_.get("edit") == eh and f.get("edit") != eh else "−" if not f else "古い" if stale else f["sha"][:8]
    cell["見せた"], cell["承認"] = str(st.get("shown") or "−")[:12], "○" if st.get("approved") else "−"
    # 控えの sha256 で引く。控えが無ければ、案の名前（<置き場>/<案>）のいちばん新しい記録
    at = {}
    for place in ("youtube", "tiktok"):
        r = posted.latest(rows, f["sha"], place) if f.get("sha") else \
            next((x for x in reversed(rows) if x["plan"] == f"{j['vid']}/{k}" and x["place"] == place), None)
        at[place] = r
    steps, yt, tt = b.get("steps") or {}, at["youtube"], at["tiktok"]
    cell["YouTube"] = "−" if not yt else ("本人確認待ち" if b.get("reauth") else "途中") if yt["state"] == "pending" else \
        "出さない" if yt["state"] == "dropped" else "予約" if steps.get("yt-publish") or not b else "非公開"
    cell["TikTok"] = "−" if not tt else {"pending": "途中", "dropped": "出さない", "done": "予約"}[tt["state"]]
    post = B.read_json(home / f"post_{k}.json")
    cell["記事"] = "投稿文なし" if not post else "○" if not preflight.article_why(post) else "リンクなし"
    if b.get("at"):
        import wk_book
        cell["出す日時"] = wk_book.jst(b["at"])[5:]
    else:
        cell["出す日時"] = "−"
    done = cell["YouTube"] == cell["TikTok"] == "予約"
    cell["次"] = "済み" if done else "check" if cell["原稿"] != "○" and cell["本番"] == "−" else "voice" if cell["声"] != "○" and cell["本番"] == "−" \
        else "draft" if cell["下書き"] in ("−", "見積り", "古い") and cell["本番"] in ("−", "古い") else "final" if cell["本番"] in ("−", "古い", "待ち") \
        else "見せる" if cell["見せた"] == "−" and cell["承認"] == "−" else "承認待ち" if cell["承認"] == "−" \
        else "投稿文と記事" if cell["記事"] != "○" else "book --resume" if cell["YouTube"] == "本人確認待ち" else "book"
    return [k, j.get("title", "")[:20], *cell.values()], list(cell)


def cmd_status(w, a):
    import json
    import wk_book  # noqa: F401  道具の道（posted・preflight）を通す
    import posted
    rows = posted.load(posted.LEDGER)
    ks = a.plans or w.plans()
    if not ks:   # 置き場が空。リポジトリの控えから、まだ出し切っていない案を戻す
        for m in w.mirrors():
            s = (json.loads(m.read_text(encoding="utf-8")).get("state") or {}).get("book", {}).get("steps") or {}
            if not {"yt-publish", "tt-post"} <= set(s):
                ks.append(m.stem[5:])
        ks = list(dict.fromkeys(ks))
    if not ks:
        say(f"案が無い（{w.d}/<案>.json）")
        return 2
    table, head = [], None
    for k in ks:
        try:
            r, cols = row(w, k, rows)
            head = head or ["案", "題", *cols]
            table.append(r)
        except Stop as e:
            say(f"✕ {k} {e}")
    if head:
        say("｜".join(head))
    for r in table:
        say("｜".join(r))
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--dir", default=os.environ.get("SHORTS_WEEK_DIR"))
    p.add_argument("--max-lines", type=int, default=B.MAX_LINES, help="画面に出す行の上限（全部は <dir>/log/screen.log）")
    s = p.add_subparsers(dest="cmd", required=True)
    add = {}
    for c, fn in (("init", cmd_init), ("status", cmd_status), ("check", cmd_check), ("voice", cmd_voice), ("draft", cmd_draft), ("final", cmd_final),
                  ("mark", cmd_mark), ("book", cmd_book)):
        add[c] = s.add_parser(c)
        add[c].add_argument("plans", nargs="*" if c in ("init", "status") else "+", metavar="案")
        add[c].set_defaults(fn=fn)
    add["init"].add_argument("--save", action="store_true", help="いまの置き場の1組を EC2 へ置き直す")
    add["voice"].add_argument("--retake", action="store_true", help="同じ字のまま作り直す（クレジットを使う）")
    add["draft"].add_argument("--est", action="store_true", help="長さの見積りと指示書まで（書き出さない）")
    add["draft"].add_argument("--step", type=float, default=1.0, help="一覧の画のコマの間（秒）")
    add["final"].add_argument("--over-cap", default="", help="1本の書き出しの上限（F-085）を越えて回す理由")
    add["final"].add_argument("--branch", help="依頼を積む作業枝（既定は config.json の branch か、いまの枝）")
    add["mark"].add_argument("--shown")
    add["mark"].add_argument("--approved")
    b = add["book"]
    b.add_argument("--approval", help="あやとが出してよいと書いたコメントの URL")
    b.add_argument("--approval-chat", nargs="?", const="", metavar="記録")
    b.add_argument("--chat-quote")
    b.add_argument("--chat-uuid")
    b.add_argument("--from", dest="start", metavar="YYYY-MM-DD", help="はじめの日（日本時間）。案の順に1日1本")
    b.add_argument("--dates", help="案ごとの日をカンマで。--from の代わり")
    b.add_argument("--time", default="21:30", help="日本時間（既定 21:30）")
    b.add_argument("--only", choices=("tiktok", "youtube"))
    b.add_argument("--resume", action="append", metavar="案=動画ID", help="本人確認のあと、残った下書きの続きから")
    b.add_argument("--rounds-why", help="見せた版が上限を越えた訳（post.py send へそのまま渡す）")
    a = p.parse_args(argv)
    SCREEN.lines, SCREEN.n, SCREEN.over, SCREEN.log = a.max_lines, 0, 0, None
    try:
        return a.fn(B.Week(a.dir), a)
    except Stop as e:
        say(f"✕ {e}" + (f"  ログ {e.log}" if e.log else ""))
        return e.code
    finally:
        SCREEN.end()


if __name__ == "__main__":
    sys.exit(main())
