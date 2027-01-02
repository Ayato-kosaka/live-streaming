"""投稿の予約（`week.py book`）。**post.py を1段ずつ呼ぶだけで、承認・台帳・二重投稿の関所は post.py の中のものを必ず通る。**

- 1段終わるごとに印を <dir>/state/<案>.json に残す。打ち直しても、済んだ段は飛ばす
- 順番は「全部の案の TikTok → 全部の案の YouTube」。YouTube が本人確認（reauth）で止まると、その案は台帳に pending で残り、
  関所（F-085「1本ずつ」）が6時間ほかの案の投稿を止める。TikTok を先に終えておけば、止まるのは YouTube だけになる
- `--again`（台帳に記録があっても出す）は、ここからは付けない。要るのは人が投稿先で見たときだけ
"""
from __future__ import annotations

import datetime as dt
import re
import shlex
import shutil
import sys

import wk_base as B
from wk_base import Stop, run, say

sys.path.insert(0, str(B.SHORTS / "post"))
import posted  # noqa: E402
import preflight  # noqa: E402

POST = B.py(B.SHORTS / "post/post.py")
TIME = "21:30"   # 日本時間。毎日この時刻（docs/shorts.md 7章）
TT = ("send", "cover", "tt-dry", "tt-post")
YT = ("send", "cover", "yt-draft", "yt-related", "yt-thumb", "yt-publish")
SOFT = ("yt-related", "yt-thumb")   # 落ちても予約は止めない。✕ を出し、打ち直せばその段だけやり直す
POSTING = ("yt-draft", "tt-post")
ID = re.compile(r"[\w-]{11}")
REAUTH = 3


class Reauth(Exception):
    pass


def approval_args(a):
    """承認の引数をそのまま post.py に渡す形。無ければ止める（あやと本人の言葉かは post.py が確かめる）"""
    if a.approval and a.approval_chat is None:
        return ["--approval", a.approval]
    if a.approval_chat is not None and not a.approval and (a.chat_quote or a.chat_uuid):
        return ["--approval-chat", *([a.approval_chat] if a.approval_chat else []), *(["--chat-quote", a.chat_quote] if a.chat_quote else []),
                *(["--chat-uuid", a.chat_uuid] if a.chat_uuid else [])]
    raise Stop("承認が無いので止めた。--approval <あやとのコメントのURL> か、--approval-chat と --chat-quote / --chat-uuid を付ける", code=2)


def days(ks, start, dates, hm):
    """案 → 出す時刻（UTC の YYYY-MM-DDTHH:MM）。--from は1日1本ずつ。無ければ空（前に決めた日時を使う）"""
    if not (start or dates):
        return {}
    try:
        ds = [dt.date.fromisoformat(x) for x in dates.split(",")] if dates else \
            [dt.date.fromisoformat(start) + dt.timedelta(i) for i in range(len(ks))]
        t = dt.time.fromisoformat(hm)
    except ValueError as e:
        raise Stop(f"日付・時刻の形が違う: {e}", code=2)
    if len(ds) != len(ks):
        raise Stop(f"--dates が {len(ds)} 日、案が {len(ks)} 本", code=2)
    if t.minute % 5:
        raise Stop("TikTok の予約は5分おき", code=2)
    return {k: dt.datetime.combine(d, t, B.JST).astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M") for k, d in zip(ks, ds)}


def jst(at):
    return dt.datetime.fromisoformat(at).replace(tzinfo=dt.timezone.utc).astimezone(B.JST).strftime("%Y-%m-%d %H:%M")


def related_id(post):
    """関連動画の動画ID。案の置き場の名（kebab3e・xmas9-4）は動画IDではないので使わない"""
    s = str((post.get("youtube") or {}).get("related_video") or "")
    m = re.search(r"(?:[?&]v=|youtu\.be/|/live/|/shorts/)([\w-]{11})(?![\w-])", s) or re.fullmatch(r"([\w-]{11})", s)
    return m and m.group(1)


class Plan:
    """1本の投稿。印・道・post.py の呼び方"""

    def __init__(self, w, k, at, ap, resume=None, rounds=None):
        self.w, self.k, self.ap, self.resume, self.rounds = w, k, ap, resume, rounds
        self.j = w.load(k)
        self.st = w.state(k)
        self.home, self.vid = w.home(self.j, k), self.j["vid"]
        self.edit, self.pj = self.home / f"edit_{k}.json", self.home / f"post_{k}.json"
        self.dir = w.d / "post" / self.vid
        fin = self.st.get("final") or {}
        mp4 = self.dir / f"{k}.mp4"
        if not fin.get("sha"):
            raise Stop(f"{k} の本番が無い。先に final {k}")
        if not mp4.exists() or B.sha_file(mp4) != fin["sha"]:
            raise Stop(f"{k} の本番の動画が、控えの sha256 と違うか手元に無い（{mp4}）")
        if B.edition(self.edit) != fin["edit"]:
            raise Stop(f"{k} の指示書か素材が、本番の書き出しのあとで変わっている。final を打ち直して、見せ直す")
        self.sha, self.post = fin["sha"], B.read_json(self.pj)
        if not self.post:
            raise Stop(f"{k} の投稿文が無い（{self.pj}）")
        self.related = related_id(self.post)
        b = self.st.get("book") or {}
        self.b = b if b.get("sha") == self.sha else {"sha": self.sha, "steps": {}}
        self.st["book"] = self.b
        self.ledger()
        booked = [s for s in ("tt-post", "yt-publish") if self.done(s)]
        if at and self.b.get("at") and at != self.b["at"] and booked:
            raise Stop(f"{k} はもう {jst(self.b['at'])} で予約してある（{','.join(booked)}）。日時を変えるのは投稿先で、ここからはしない")
        if at and at != self.b.get("at"):
            self.b["steps"].pop("tt-dry", None)
            self.b["at"] = at
        if not self.b.get("at"):
            raise Stop(f"{k} の出す日が無い。--from か --dates を付ける", code=2)
        txt = B.sha_obj(self.post)
        if self.b.get("post") != txt and not any(self.done(s) for s in POSTING):   # 投稿文を直したら、送り直す
            for s in ("send", "cover", "tt-dry"):
                self.b["steps"].pop(s, None)
        self.b["post"] = txt
        self.save()

    def save(self):
        self.st["touched"] = B.now()
        self.w.save(self.k, self.st, self.j)

    def done(self, s):
        return bool(self.b["steps"].get(s))

    def mark(self, s):
        self.b["steps"][s] = B.now()
        self.save()

    def last(self, place):
        return posted.latest(posted.load(posted.LEDGER), self.sha, place)

    def ledger(self):
        """台帳に done が在れば、手元の印が無くても済んだものにする（置き場が消えたあと）"""
        for place, s in (("youtube", "yt-draft"), ("tiktok", "tt-post")):
            r = self.last(place)
            if r and r["state"] == "done":
                self.b["steps"].setdefault(s, r["at"])
                if place == "youtube":
                    self.b["id"] = r["id"]

    def args(self, s):
        D, V, sha = ["--dir", self.dir], ["--video", self.vid, "--option", self.k], ["--sha", self.sha]
        pj, at = ["--post-json", self.dir / f"post_{self.k}.json"], self.b["at"]
        return {
            "send": ["send", *D, *V, "--edit", self.edit, *self.ap, *(["--rounds-why", self.rounds] if self.rounds else [])],
            "cover": ["cover", *D, *V, *(["--cover-at", str(self.post["cover_at_s"])] if self.post.get("cover_at_s") else [])],
            "tt-dry": ["tt-post", *V, "--cover", *pj, *sha, "--at", at, "--dry"],
            "tt-post": ["tt-post", *V, "--cover", *pj, *sha, "--at", at, *self.ap],
            "yt-draft": ["yt-draft", *V, *sha, *pj, *self.ap, *(["--resume", self.resume] if self.resume else [])],
            "yt-related": ["yt-related", "--video", self.related, "--id", self.b.get("id")],
            "yt-thumb": ["yt-thumb", *V, "--id", self.b.get("id")],
            "yt-publish": ["yt-publish", *V, "--id", self.b.get("id"), *sha, *self.ap, "--at", at + ":00Z"],
        }[s]

    def clear(self, post_step):
        """ほかの案の投稿が途中のままなら、送る前に止める（関所は post.py にも在る。ここは EC2 を回す前に気づくため）"""
        busy = [] if self.done(post_step) else preflight.others_pending(posted.load(posted.LEDGER), f"{self.vid}/{self.k}")
        if busy:
            raise Stop(f"{self.k}: ほかの案の投稿が途中のまま（" + "・".join(f"{r['plan']} の {r['place']}" for r in busy) + "）。それを終えてから（F-085）")

    def step(self, s):
        """1段。済んでいれば何もしない"""
        if self.done(s):
            return
        log = self.w.log(f"book_{self.k}_{s}")
        if s in POSTING:
            r = self.last("youtube" if s == "yt-draft" else "tiktok")
            if r and r["state"] == "pending" and not (s == "yt-draft" and self.resume):
                if s == "yt-draft" and self.b.get("reauth"):
                    raise Reauth
                raise Stop(f"{self.k} の {r['place']} は、前の回が途中で切れたまま。{posted.next_step(r).splitlines()[0].strip()}", log)
        if s in ("tt-dry", "tt-post", "yt-publish") and dt.datetime.fromisoformat(self.b["at"]) < dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) + dt.timedelta(minutes=20):
            raise Stop(f"{self.k} の出す時刻 {jst(self.b['at'])} まで20分も無い。--from で決め直す")
        if s == "send":
            self.dir.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(self.pj, self.dir / f"post_{self.k}.json")
        if s == "yt-related" and not self.related:
            raise Stop(f"{self.k} の投稿文の youtube.related_video に動画IDが無い")
        rc, out = run([*POST, *self.args(s)], log)
        if rc == 0 and s == "tt-dry" and not ('"dry": true' in out and '"ok": true' in out):
            rc = 1
        if s.startswith("yt-") and '"error": "reauth"' in out:
            if s == "yt-draft":
                self.b["reauth"] = True
                self.save()
            raise Reauth
        if s == "yt-draft":
            self.ledger()
            if rc == 0 and not ID.fullmatch(self.b.get("id") or ""):
                raise Stop(f"{self.k} の YouTube の動画IDが台帳に無い", log)
        if rc:
            raise Stop(f"{self.k} {s}: {B.last_line(out)}", log)
        if s == "yt-draft":
            self.b.pop("reauth", None)
        if s == "send":
            self.st["approved"] = self.ap[1] if self.ap[0] == "--approval" else "チャット"
        self.mark(s)


def book(w, ks, a):
    ap = approval_args(a)   # いちばん先に見る。承認が無ければ、何も始めない
    resume = {}
    for x in a.resume or []:
        k, _, i = x.partition("=")
        if k not in ks or not ID.fullmatch(i):
            raise Stop(f"--resume は <案>=<11字の動画ID>: {x}", code=2)
        resume[k] = i
    at = days(ks, a.start, a.dates, a.time)
    with B.Lock(w.d, ["book"], busy="予約がもう走っている"):
        before, code, plans, wait = B.sha_file(posted.LEDGER), 0, [], None
        for k in ks:
            try:
                plans.append(Plan(w, k, at.get(k), ap, resume.get(k), a.rounds_why))
            except Stop as e:
                if e.code == 2:
                    raise
                say(f"✕ {e}")
                code = 1
        dup = {}
        for k, t in [(p.k, p.b["at"]) for p in plans] + [(k, (w.state(k).get("book") or {}).get("at")) for k in w.plans() if k not in ks]:
            if t:
                dup.setdefault(t, []).append(k)
        if any(len(v) > 1 for v in dup.values()):
            raise Stop("同じ時刻に2本: " + " / ".join(f"{jst(t)} {','.join(v)}" for t, v in dup.items() if len(v) > 1), code=2)
        dead = set()
        for place, steps in (("tiktok", TT), ("youtube", YT)):
            if a.only and a.only != place:
                continue
            # 続きから始める案を先に。その pending が残っていると、関所がほかの案を止める
            for p in sorted(plans, key=lambda p: not p.resume) if place == "youtube" else plans:
                if p.k in dead:
                    continue
                soft, s = [], None
                try:
                    p.clear("tt-post" if place == "tiktok" else "yt-draft")
                    for s in steps:
                        try:
                            p.step(s)
                        except Stop as e:
                            if s not in SOFT:
                                raise
                            soft.append(f"{e}  ログ {e.log or w.log(f'book_{p.k}_{s}')}")
                except Reauth:
                    wait = p
                    break   # YouTube だけ止める
                except Stop as e:
                    say(f"✕ {e}" + (f"  ログ {e.log}" if e.log else ""))
                    code = 1
                    dead.add(p.k)
                    if s in POSTING:   # 途中のままの投稿を残して、次の案を始めない（F-085）
                        say("投稿の段で落ちたので、ここで止めた。直してから同じコマンドを打つと、続きから始まる")
                        return finish(before, 1, None, ks, ap)
                    continue
                for x in soft:
                    say(f"✕ {x}")
                    code = 1
                say(f"{'✕' if soft else '○'} {p.k} {'TikTok' if place == 'tiktok' else 'YouTube ' + p.b['id']} {jst(p.b['at'])} に予約")
        return finish(before, code, wait, ks, ap)


def finish(before, code, wait, ks, ap):
    if B.sha_file(posted.LEDGER) != before:
        say("台帳 tools/shorts/post/posted.json が変わった。コミットする")
    if wait:
        res = "" if wait.done("yt-draft") else f" --resume {wait.k}=<残った下書きの動画ID>"
        say(f"YouTube だけ本人確認（reauth）待ち。あやとに遠隔デスクトップで済ませてもらってから: book {' '.join(ks)} --only youtube{res} {shlex.join(ap)}")
        return REAUTH
    return code
