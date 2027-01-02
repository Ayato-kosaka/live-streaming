#!/usr/bin/env python3
"""**`week.py` の見張り。EC2・Actions・投稿先には1度も触らない。**

    python3 tools/shorts/week/week_selftest.py
    BREAK=order python3 tools/shorts/week/week_selftest.py   # 守りを1つ外した版で回す（対照の子）

終了コード 0=通った / 1=落ちた / **2=外す字が見つからない**（`docs/island-standards.md` §15）。要るのは Python だけ
（ffmpeg も numpy も呼ばない）。`post.py` は引数を控えて台帳の写しに書くだけの偽物に、`remote.py` は控えるだけの関数に替える。
本物の `posted.json` と `shorts/videos/` には書かない（書いていないことも数える）。

`CUTS` が道具の**本物の字**を1か所だけ書き換えた写しで足を全部回し、**外した守りの足だけが落ちる**ことを確かめる。
"""
import contextlib
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
LEDGER = ROOT / "tools/shorts/post/posted.json"
URL = "https://github.com/x/y/issues/1#issuecomment-2"

# 名 → (ファイル, 本物の字, 外した字, 落ちるはずの足)
CUTS = {
    "init_keep": ("wk_remote.py", "{**w.config, **B.read_json(", "{**B.read_json(", {"init"}),
    "approval": ("wk_book.py", "    ap = approval_args(a)   #", "    ap = ['--approval', 'x']   #", {"book_approval", "book_order"}),
    "order": ("wk_book.py", '(("tiktok", TT), ("youtube", YT))', '(("youtube", YT), ("tiktok", TT))', {"book_order", "book_reauth", "book_resume", "book_stop"}),
    "skip": ("wk_book.py", "        if self.done(s):\n            return\n", "", {"book_resume", "book_order", "book_reauth"}),
    "reauth": ("wk_book.py", "                    break   # YouTube だけ止める", "                    wait = None\n                    break", {"book_reauth"}),
    "related": ("wk_book.py", '"--video", self.related,', '"--video", self.vid,', {"book_related"}),
    "clips": ("wk_base.py", "sha_file(p) if p.is_file() else", "p.name if p.is_file() else", {"book_stale"}),
    "stale": ("wk_book.py", 'if B.edition(self.edit) != fin["edit"]:', "if False:", {"book_stale"}),
    "busy": ("wk_book.py", "                    if s in POSTING:   #", "                    if False:   #", {"book_stop"}),
    "badge": ("wk_draft.py", '    style["live_badge"] = {"enabled": False}', '    style.get("live_badge")', {"badge_off"}),
    "badge_gate": ("wk_remote.py", 'if (style.get("live_badge") or {}).get("enabled") is not False:', "if False:", {"badge_gate"}),
    "split": ("wk_remote.py", "range(0, len(todo), 6)", "range(0, len(todo), 99)", {"final_split"}),
    "split_slice": ("wk_remote.py", "todo[i:i + 6]", "todo[i:i + 99]", {"final_split"}),
    "asked": ("wk_remote.py", 'if run_.get("edit") == h:', "if False:", {"final_again"}),
    "voice": ("wk_remote.py", "            if not req.exists():", "            if True:", {"voice_again"}),
    "lines": ("wk_base.py", "if self.n >= self.lines - 1:", "if False:", {"screen"}),
    "private": ("wk_base.py", "if a not in PRIVATE}", "}", {"mirror"}),
    "git": ("wk_base.py", "        if g:\n", "        if False:\n", {"outside_git"}),
    "back": ("wk_check.py", "if f in seen and f != prev:", "if False:", {"check_back"}),
    "lap": ("wk_check.py", "if f == f2 and lap > .05:", "if False:", {"check_lap"}),
    "crop": ("wk_check.py", 'y + ht > LIVE["bottom"]', "False", {"check_crop"}),
    "chars": ("wk_check.py", "if n > CHARS_MAX:", "if False:", {"check_chars"}),
}


def manuscript(k="a1", vid="kebab9"):
    """通る原稿。画は全部ちがう動画"""
    rows = [{"line": f"{i}行目の、ふつうの字。", "read": "ふつうの、よみ。", "emotion": "excited", "kind": "出来事", "src": "x 0:01", "own": None,
             "pics": [{"file": f"raw/{i}.mp4", "start": 1.0, "dur": 2.0, "crop": [110, 238, 500], "shows": "画"}]} for i in range(1, 13)]
    rows[0]["line"] = "題の字！"
    return {"k": k, "vid": vid, "date": "2027-01-01", "title": "題の字！", "title_card": "題の\n字！", "story": "話", "answer": "自分", "answer_line": 9, "fails": 0,
            "ending": "問い", "persona": "海外グルメの人", "baseline": ["あ"] * 5, "titles": [{"title": "題"}], "rows": rows, "voices": [],
            "own_note": "ひみつの覚え書き", "facts": ["ひみつの事実"]}


FAKE_POST = '''import json, os, sys
sys.path.insert(0, %(post)r)
import posted, preflight
posted.LEDGER = %(ledger)r
a = sys.argv[1:]
with open(%(calls)r, "a") as f:
    f.write(json.dumps(a) + "\\n")
v = lambda n: a[a.index(n) + 1] if n in a else None
name = a[0] if "--dry" not in a else "tt-dry"
mode = json.load(open(%(mode)r)).get(f"{v('--option')}/{name}")
if name in ("yt-draft", "tt-post"):
    place = "youtube" if name == "yt-draft" else "tiktok"
    plan, ap = f"{v('--video')}/{v('--option')}", "1"
    busy = preflight.others_pending(posted.load(posted.LEDGER), plan)
    if busy:
        print("止めた: ほかの案の投稿が pending のまま"); sys.exit(1)
    rec = posted.begin(v("--sha"), place, plan, bool(v("--resume")), approval=ap)
    if mode == "reauth":
        print('RESULT {"ok": false, "error": "reauth", "video_id": null}'); sys.exit(1)
    if mode:
        print("!! 途中で切れた"); sys.exit(1)
    posted.finish(rec, v("--resume") or ("V" + v("--sha")[:10] if place == "youtube" else "7" * 19), True)
    sys.exit(0)
if mode:
    print("!! 落ちた " + name); sys.exit(1)
print('RESULT {"ok": true, "dry": true}' if name == "tt-dry" else 'RESULT {"ok": true}')
'''


class Box:
    """使い捨ての置き場・案の置き場・台帳。道具は src から読む"""

    def __init__(self, td, M):
        self.td, self.M = Path(td), M
        self.d, self.videos = self.td / "week", self.td / "videos"
        self.d.mkdir()
        M["B"].VIDEOS = self.videos
        self.ledger, self.calls, self.mode = self.td / "posted.json", self.td / "calls.jsonl", self.td / "mode.json"
        self.ledger.write_text("[]\n")
        self.fail()
        M["wk_book"].posted.LEDGER = str(self.ledger)
        fake = self.td / "fake_post.py"
        fake.write_text(FAKE_POST % dict(post=str(ROOT / "tools/shorts/post"), ledger=str(self.ledger), calls=str(self.calls), mode=str(self.mode)))
        M["wk_book"].POST = [sys.executable, str(fake)]
        M["wk_check"].probe = lambda p: (1080, 1920, 20.0) if "tall" in str(p) else (720, 1280, 20.0)
        st = self.videos / "Pcvcltv_69g/pC/style_p1.json"
        st.parent.mkdir(parents=True)
        st.write_text(json.dumps({"fonts": {}, "live_badge": {"enabled": True, "text": "シリーズ名"}}))

    def fail(self, **kw):
        self.mode.write_text(json.dumps({a.replace("__", "/").replace("_", "-"): b for a, b in kw.items()}))

    def plan(self, k, vid=None, final=True):
        """原稿と、本番まで済んだ版"""
        B, j = self.M["B"], manuscript(k, vid or f"kebab{k}")
        B.write_json(self.d / f"{k}.json", j)
        h = self.videos / j["vid"] / k
        B.write_json(h / "style_p1.json", {"live_badge": {"enabled": False}})
        (h / "clip.mp4").write_bytes(b"1")
        B.write_json(h / f"edit_{k}.json", {"style": "style_p1.json", "cuts": [], "sources": {"c01": {"path": "clip.mp4"}}})
        B.write_json(h / f"post_{k}.json", {"youtube": {"title": "題", "related_video": "https://www.youtube.com/watch?v=RELATED_9-9"}, "tiktok": {"caption": "字"}})
        if final:
            m = self.d / "post" / j["vid"] / f"{k}.mp4"
            m.parent.mkdir(parents=True, exist_ok=True)
            m.write_bytes(k.encode())
            B.Week(self.d).touch(k, final={"sha": B.sha_file(m), "edit": B.edition(h / f"edit_{k}.json"), "mp4": str(m)})
        return j

    def run(self, *a):
        """week.py を1回。(終了コード, 画面, 新しく呼んだ post.py の段)"""
        n, o = len(self.seen()), io.StringIO()
        with contextlib.redirect_stdout(o):
            rc = self.M["week"].main(["--dir", str(self.d), *a])
        return rc, o.getvalue(), self.seen()[n:]

    def seen(self):
        return [json.loads(x) for x in self.calls.read_text().splitlines()] if self.calls.exists() else []


def names(calls):
    def opt(c):
        return c[c.index("--option") + 1] if "--option" in c else "?"
    return [f"{opt(c)} {'tt-dry' if '--dry' in c else c[0]}" for c in calls]


TT = ["send", "cover", "tt-dry", "tt-post"]
BOOK = ("--approval", URL, "--from", "2099-01-01")


def leg_book_approval(x):
    x.plan("a1")
    yield "承認なしは終了コード2で、post.py を1度も呼ばない", (lambda r: r[0] == 2 and not r[2])(x.run("book", "a1", "--from", "2099-01-01"))
    yield "--approval-chat だけ（言葉も行も無い）も同じ", (lambda r: r[0] == 2 and not r[2])(x.run("book", "a1", "--approval-chat", "--from", "2099-01-01"))


def leg_book_order(x):
    x.plan("a1"), x.plan("a2")
    rc, out, c = x.run("book", "a1", "a2", *BOOK)
    want = [f"{k} {s}" for k in ("a1", "a2") for s in TT] + [s for k in ("a1", "a2") for s in (f"{k} yt-draft", "? yt-related", f"{k} yt-thumb", f"{k} yt-publish")]
    yield f"TikTok を全部終えてから YouTube: {names(c)}", rc == 0 and names(c) == want
    at = [y[y.index("--at") + 1] for y in c if "--at" in y]
    yield f"21:30 JST を1日1本: {at}", at == ["2099-01-01T12:30"] * 2 + ["2099-01-02T12:30"] * 2 + ["2099-01-01T12:30:00Z", "2099-01-02T12:30:00Z"]
    need = [y for y in c if y[0] in ("send", "yt-draft", "yt-publish") or y[0] == "tt-post" and "--dry" not in y]
    yield "承認を、要る段の全部に渡す。--again は付けない", len(need) == 8 and all(URL in y for y in need) and not any("--again" in y for y in c)
    yield "画面は案ごとに1行と、台帳の1行", len(out.splitlines()) == 5


def leg_book_related(x):
    x.plan("a1")
    _, _, c = x.run("book", "a1", *BOOK)
    r = next(y for y in c if y[0] == "yt-related")
    yield f"関連動画は投稿文の動画ID（置き場の名 kebaba1 ではない）: {r}", r[r.index("--video") + 1] == "RELATED_9-9"


def leg_book_resume(x):
    x.plan("a1")
    x.fail(a1__yt_publish="x")
    r1 = x.run("book", "a1", *BOOK)
    x.fail()
    r2 = x.run("book", "a1", *BOOK)
    r3 = x.run("book", "a1", *BOOK)
    yield f"落ちた段だけやり直す: {names(r2[2])}", r1[0] == 1 and r2[0] == 0 and names(r2[2]) == ["a1 yt-publish"]
    yield "済んだ案を打ち直しても、何も呼ばない", r3[0] == 0 and not r3[2]
    yield "済んだ案の日時は変えない", (lambda r: r[0] == 1 and not r[2])(x.run("book", "a1", "--approval", URL, "--from", "2099-02-01"))


def leg_book_reauth(x):
    x.plan("a1"), x.plan("a2")
    x.fail(a1__yt_draft="reauth")
    rc, out, c = x.run("book", "a1", "a2", *BOOK)
    yield f"TikTok は2本とも出し、YouTube は1本目で止まる: {names(c)}", rc == 3 and names(c) == [f"{k} {s}" for k in ("a1", "a2") for s in TT] + ["a1 yt-draft"]
    yield "案内は1行で、打つコマンドが入っている", sum("reauth）待ち" in y and "--resume a1=" in y for y in out.splitlines()) == 1
    r = x.run("book", "a1", "a2", "--approval", URL)
    yield "本人確認の前に打ち直しても、上げ直さない", r[0] == 3 and not r[2]
    x.fail()
    rc, _, c = x.run("book", "a2", "a1", "--only", "youtube", "--resume", "a1=AbCdEfGhI_1", "--approval", URL)
    yield f"残った下書きの続きから。残りの案も出る: {names(c)}", rc == 0 and names(c)[0] == "a1 yt-draft" and "AbCdEfGhI_1" in c[0] and "a2 yt-publish" in names(c)


def leg_book_stale(x):
    x.plan("a1")
    e = x.videos / "kebaba1/a1/edit_a1.json"
    e.write_text(e.read_text() + " ")
    rc, _, c = x.run("book", "a1", *BOOK)
    yield "本番のあとで指示書が変わった案は出さない", rc == 1 and not c
    x.plan("a2")
    (x.videos / "kebaba2/a2/clip.mp4").write_bytes(b"2")
    rc, _, c = x.run("book", "a2", *BOOK)
    yield "指示書の字は同じでも、素材が変わった案は出さない", rc == 1 and not c


def leg_book_stop(x):
    x.plan("a1"), x.plan("a2")
    x.fail(a1__tt_post="x")
    rc, out, c = x.run("book", "a1", "a2", *BOOK)
    yield f"投稿の段で落ちたら、次の案を始めない（F-085）: {names(c)}", rc == 1 and names(c) == [f"a1 {s}" for s in TT] and "✕ a2" not in out


def leg_badge_off(x):
    B, D = x.M["B"], x.M["wk_draft"]
    j = manuscript()
    w = B.Week(x.d)
    d = D.write_spec(w, "a1", j, {n: {"tts_text": "[excited]よみ", "emotion": "excited"} for n in range(1, 13)}, {})
    yield "様式の元でオンでも、シリーズ名のテロップは切る（0160）", B.read_json(d / "style_p1.json")["live_badge"] == {"enabled": False}
    yield "投稿の題には付ける", B.read_json(d / "spec.json")["title"].startswith("題の字！｜")


def leg_badge_gate(x):
    x.plan("a1", final=False)
    x.M["B"].write_json(x.videos / "kebaba1/a1/style_p1.json", {"live_badge": {"enabled": True}})
    called = fake_remote(x)
    rc, *_ = x.run("final", "a1")
    yield "テロップの付いた様式は、本番を頼む前に止める", rc == 1 and not called


def fake_remote(x, cut=False):
    """remote.py の代わり。up と fetch を控え、fetch は全部の品目の結果を置く。cut なら受け取りだけ落ちる"""
    called, R, B = [], x.M["wk_remote"], x.M["B"]
    R.key_of = lambda w: w.d / "k.pem"
    state = {"cut": cut}

    def do(cmd, log, *a, **kw):
        cmd = [str(c) for c in cmd]
        op, name, out = cmd[2], cmd[cmd.index("--name") + 1], Path(cmd[cmd.index("--out") + 1])
        ks = [Path(c).stem[5:] for c in cmd if Path(c).name.startswith("edit_")]
        called.append((op, name, ks))
        if op == "up":
            B.write_json(out / name / "asked.json", ks)
        elif not state["cut"]:
            items = []
            for k in B.read_json(out / name / "asked.json"):
                (out / name / k).mkdir(exist_ok=True)
                (out / name / k / f"{k}.mp4").write_bytes(k.encode())
                items.append({"id": k, "status": "ok", "sha256": hashlib.sha256(k.encode()).hexdigest(), "seconds": 40, "twin_same": True, "qa": {"checks": []}})
            B.write_json(out / name / "summary.json", {"items": items, "preview": {"page": f"https://example.invalid/{name}"}})
        return (0, "") if a == () and "what" not in kw else ""
    R.run, R.must = do, do
    called.append(state)
    called.pop()
    do.state = state
    return called


def leg_final_split(x):
    ks = [f"a{i}" for i in range(8)]
    for k in ks:
        x.plan(k, final=False)
    called = fake_remote(x)
    rc, out, _ = x.run("final", *ks)
    yield f"1回の依頼は6本まで: {[len(c[2]) for c in called if c[0] == 'up']}", rc == 0 and [c[2] for c in called if c[0] == "up"] == [ks[:6], ks[6:]]
    yield "sha256 を控える", all(x.M["B"].Week(x.d).state(k)["final"]["sha"] == hashlib.sha256(k.encode()).hexdigest() for k in ks)
    yield "下見のURLは依頼ごとに1回", out.count("https://example.invalid/") == 2


def leg_final_again(x):
    x.plan("a1", final=False)
    called = fake_remote(x, cut=True)
    r1 = x.run("final", "a1")
    x.M["wk_remote"].run.state["cut"] = False
    r2 = x.run("final", "a1")
    yield f"受け取りで切れたら、頼み直さずに受け取る: {[c[0] for c in called]}", r1[0] == 1 and r2[0] == 0 and [c[0] for c in called] == ["up", "fetch", "fetch"]
    yield "出来ている版は、頼みも受け取りもしない", x.run("final", "a1")[0] == 0 and len(called) == 3


def leg_voice_lines(x):
    j = x.plan("a1", final=False)
    j["rows"][2]["own"] = {"file": "raw/1.mp4", "start": 1, "end": 2}
    B, R = x.M["B"], x.M["wk_remote"]
    B.write_json(x.d / "a1.json", j)
    w = B.Week(x.d)
    yield "本人の声の行は作らない", [q["n"] for q in R.wanted(w, "a1")[1]] == [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    yield "行を選べる", [q["n"] for q in R.wanted(w, "a1:2,5")[1]] == [2, 5]


def leg_voice_again(x):
    x.plan("a1", final=False)
    (x.d / "config.json").write_text(json.dumps({"voice_model": "0" * 32}))
    R, B, did, cut = x.M["wk_remote"], x.M["B"], [], {"on": True}
    R.time = type("T", (), dict(sleep=staticmethod(lambda s: None), time=staticmethod(lambda: 0), strftime=R.time.strftime, gmtime=R.time.gmtime))

    def do(cmd, log, *a, **kw):
        cmd = [str(c) for c in cmd]
        did.append("collect" if "collect.py" in cmd[1] else "ask" if cmd[-1] == "30" else cmd[2])
        if did[-1] == "get" and cut["on"]:
            raise B.Stop("切れた")
        if did[-1] == "collect":
            ls = B.read_json(cmd[cmd.index("--lines") + 1])
            B.write_json(Path(cmd[cmd.index("--out") + 1]) / "lines.json", [dict(y, wav="a.wav", match="no" if y["n"] == 3 else "yes") for y in ls])
        return 0, "STATE_DONE"
    R.run = R.must = do
    r1 = x.run("voice", "a1")
    cut["on"] = False
    r2 = x.run("voice", "a1")
    yield f"受け取りで切れても、声を頼むのは1回だけ（クレジットを使う）: {did}", r1[0] == 1 and did.count("ask") == 1
    yield f"合わない行だけを1行で出す: {r2[1]}", r2[0] == 1 and "a1:3" in r2[1] and len(r2[1].splitlines()) == 1
    yield "出来た声を原稿に足す", len(B.Week(x.d).load("a1")["voices"]) == 1


def leg_init(x):
    R, B, did = x.M["wk_remote"], x.M["B"], []

    def do(cmd, log, *a, **kw):
        cmd = [str(c) for c in cmd]
        did.append(cmd[2])
        if cmd[2] == "get":
            d = Path(cmd[3])
            d.mkdir(parents=True)
            B.write_json(d / "kit.json", {"voice_model": "a" * 32})
            (d / "pocket_csikos.mp3").write_bytes(b"x")
        return 0, ""
    R.must = do
    (x.d / "config.json").write_text(json.dumps({"branch": "b"}))
    r = x.run("init")
    c = B.read_json(x.d / "config.json")
    yield "声のID と曲をそろえ、ほかの設定は残す", r[0] == 0 and c == {"branch": "b", "voice_model": "a" * 32} and (x.d / "bgm/pocket_csikos.mp3").is_file()
    yield "声のID を画面に出さない", "a" * 32 not in r[1]
    n = len(did)
    yield "揃っていれば EC2 に触らない", x.run("init")[0] == 0 and len(did) == n


def leg_screen(x):
    for i in range(3):
        j = x.plan(f"a{i}", final=False)
        for r in j["rows"]:
            r["pics"][0]["crop"], r["read"] = [0, 0, 720], "0" * 900
        x.M["B"].write_json(x.d / f"a{i}.json", j)
    _, out, _ = x.run("check", "a0", "a1", "a2")
    L = out.splitlines()
    yield f"画面は40行・1行300字まで（{len(L)} 行）", 20 < len(L) <= 41 and "ほか" in L[-1]
    yield "1行は300字まで", max(map(len, L)) == 300


def leg_mirror(x):
    x.plan("a1")
    x.run("book", "a1", *BOOK)
    m = (x.videos / "kebaba1/a1/week_a1.json").read_text()
    yield "リポジトリの控えに、覚え書き・手元の道・承認の中身を写さない", "ひみつ" not in m and str(x.td) not in m and URL not in m
    shutil.rmtree(x.d)
    x.d.mkdir()
    rc, out, _ = x.run("status", "a1")
    yield "置き場が消えても、控えから原稿と印が戻る", rc == 0 and "済み" in out and (x.d / "a1.json").exists()


def leg_outside_git(x):
    x.plan("a1", final=False)
    yield "外なら通る", x.run("status")[0] == 0
    (x.d / ".git").mkdir()
    yield "リポジトリの中を置き場にしない", x.run("status")[0] == 2


def check_leg(change, word):
    """原稿を1か所だけ変えて、その ✕ だけが出る"""
    def leg(x):
        C, j = x.M["wk_check"], manuscript()
        for i in range(1, 13):
            (x.d / "raw").mkdir(exist_ok=True)
            (x.d / f"raw/{i}.mp4").touch()
        ok = C.problems("a1", j, x.d)
        yield f"変える前は通る: {ok}", not ok
        change(j)
        ng = C.problems("a1", j, x.d)
        yield f"「{word}」の ✕ だけが出る: {ng}", len(ng) == 1 and word in ng[0]
    return leg


def pic(n, **kw):
    return lambda j: j["rows"][n]["pics"][0].update(kw)


LEGS = {n[4:]: f for n, f in list(globals().items()) if n.startswith("leg_")}
LEGS.update(
    check_answer=check_leg(lambda j: j.update(answer="出来事"), "answer は"),
    check_persona=check_leg(lambda j: j.update(persona="旅が気になる人"), "persona に"),
    check_back=check_leg(pic(2, file="raw/1.mp4", start=9.0), "戻る"),
    check_lap=check_leg(pic(9, file="raw/1.mp4", start=2.5), "同じ瞬間"),
    check_crop=check_leg(pic(7, crop=[110, 300, 500]), "配信の切り抜き"),
    check_chars=check_leg(lambda j: j["rows"][5].update(line="字" * 300), "330"),
    check_file=check_leg(pic(7, file="raw/none.mp4"), "素材が無い"),
    check_digit=check_leg(lambda j: j["rows"][5].update(read="3ユーロ"), "読みに数字"),
    check_title=check_leg(lambda j: j["rows"][0].update(line="ちがう題"), "承認された題"),
    check_long=check_leg(lambda j: [p["pics"][0].update(dur=3.0) for p in j["rows"]] + [j["rows"].extend([dict(j["rows"][4], pics=[dict(j["rows"][4]["pics"][0], start=5 + 4 * i, dur=3.0)]) for i in range(3)])] +
                         [j["rows"][4]["pics"].extend([dict(j["rows"][4]["pics"][0], file="raw/6.mp4", start=5 + 4 * i, dur=3.0) for i in range(3)]),
                          j["rows"][7]["pics"].extend([dict(j["rows"][4]["pics"][0], file="raw/7.mp4", start=5 + 4 * i, dur=3.0) for i in range(3)])], "画の合計"),
)


def load(src):
    """道具を src から読む（守りを外した写しでも、リポジトリの道は本物を使う）"""
    os.environ["SHORTS_WEEK_ROOT"] = str(ROOT)
    sys.path.insert(0, str(src))
    import week
    import wk_base
    import wk_book
    import wk_check
    import wk_draft
    import wk_remote
    return dict(B=wk_base, week=week, wk_book=wk_book, wk_check=wk_check, wk_draft=wk_draft, wk_remote=wk_remote)


def legs(src, quiet=False):
    """足を全部回して、落ちた足の名前"""
    M, bad = load(src), set()
    keep = {a: getattr(M["wk_remote"], a) for a in ("run", "must", "key_of", "time")}
    for name, f in LEGS.items():
        for a, b in keep.items():
            setattr(M["wk_remote"], a, b)
        with tempfile.TemporaryDirectory() as td:
            try:
                got = list(f(Box(td, M)))
            except Exception as e:   # 足の中で例外が出たのも、落ちたうちに数える
                got = [(f"{type(e).__name__}: {e}", False)]
        for what, ok in got or [("何も数えていない", False)]:
            if not ok:
                bad.add(name)
            if not quiet and not ok:
                print(f"  ✕ {name}: {what[:400]}")
    return bad


def main():
    brk = os.environ.get("BREAK")
    if brk:
        f, a, b, _ = CUTS[brk]
        with tempfile.TemporaryDirectory() as td:
            for p in HERE.glob("w*.py"):
                shutil.copy(p, td)
            t = (Path(td) / f).read_text(encoding="utf-8")
            if t.count(a) != 1:
                print(f"外す字が {t.count(a)} か所（1か所のはず）: {f} {a!r}")
                return 2
            (Path(td) / f).write_text(t.replace(a, b), encoding="utf-8")
            bad = legs(Path(td), quiet=True)
        print("BROKEN " + json.dumps(sorted(bad)))
        return 1 if bad else 0
    before = LEDGER.read_bytes()
    bad = legs(HERE)
    print(f"足 {len(LEGS)}本: {'全部通った' if not bad else '✕ ' + ' '.join(sorted(bad))}")
    miss = 0
    def child(name):
        return subprocess.run([sys.executable, __file__], capture_output=True, text=True, env={**os.environ, "BREAK": name})
    with ThreadPoolExecutor(os.cpu_count() or 2) as ex:
        done = dict(zip(CUTS, ex.map(child, CUTS)))
    for name, (*_, want) in CUTS.items():
        r = done[name]
        if r.returncode == 2:
            print(f"  ✕ 対照 {name}: {r.stdout.strip()}")
            return 2
        got = next((set(json.loads(x[7:])) for x in r.stdout.splitlines() if x.startswith("BROKEN ")), None)
        if got != want:
            print(f"  ✕ 対照 {name}: 落ちた足 {sorted(got) if got is not None else r.stderr[-300:]}・落ちるはず {sorted(want)}")
            miss += 1
    print(f"対照 {len(CUTS)}本: {'外した守りの足だけが落ちた' if not miss else f'✕ {miss}本'}")
    clean = LEDGER.read_bytes() == before
    if not clean:
        print("  ✕ 本物の台帳 posted.json が変わった")
    return 1 if bad or miss or not clean else 0


if __name__ == "__main__":
    sys.exit(main())
