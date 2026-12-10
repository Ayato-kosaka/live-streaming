#!/usr/bin/env python3
"""**ショートへのあやとの指摘が、帳面に入っているかを見張る。**

    python3 tools/shorts/feedback/watch.py                     # GitHub を読み、手元の帳面と突き合わせる
    python3 tools/shorts/feedback/watch.py --branches          # 全部の枝の帳面を合わせて突き合わせる（Actions はこれ）
    python3 tools/shorts/feedback/watch.py --save 置き場.json   # 読んだ issue とコメントを置いておく
    python3 tools/shorts/feedback/watch.py --from 置き場.json   # 置いておいたもので突き合わせる（issue は読みに出ない）
    python3 tools/shorts/feedback/watch.py --ledger 写し.md      # 帳面をこのファイルにする（何本でも。合わせて数える）
    python3 tools/shorts/feedback/watch.py --branches --apply  # issue を開く／書き換える／閉じる
    python3 tools/shorts/feedback/watch.py --guard [--apply]   # 帳面の形と機械の関所（ledger.py --check）を数え、別の issue に合わせる

`--branches` は、もう1つ数える（**枝の帳面の食い違い**。下の「作業枝にだけ在る項目」）。

終了コード **0=全部入っている / 1=帳面に入っていないあやとのコメントがある / 2=数えられなかった**
（GitHub に届かない・帳面を1つも読めない・札 `shorts` の issue か、あやとのコメントが1つも無い。
**0 を答えにしない**——置き場が動いて読めていないのを「取りこぼし無し」と言わない）。

## なぜ要るか（2026-10-21）

あやと:「私の毎回の指摘は以後繰り返さないようナレッジ溜まる仕組みは用意してね。」
指摘は帳面（`.claude/skills/viral-shorts-creator/references/ayato_feedback.md`）に集め、書く段・読む段・lint で当てる。
**帳面に入れ忘れた指摘は、どの段にも届かない。** 入れるのは人（セッション）の仕事で、人は忘れる。
だから「入っていないもの」を機械が数える。

## 何を「あやと本人のコメント」と読むか

このリポジトリでは、セッションも**あやとのアカウントで**書く。書き手の名前では見分けられない。

- 書き手が `ticket_labels.OWNER_LOGIN` でないもの（`github-actions[bot]` の呼び出しを含む）は数えない
- **末尾がこちらの署名**（`ticket_labels.signed_by_system()`。引用の中の署名は数えない）のものは数えない
- bot の呼び出しの字（`あやと島案内鳥が呼んでいます`）を持つものは数えない
- 見分けの決まりは `python/ticket_labels.py` の1か所にある。写さずに借りる（片方だけ直る日を作らない）

**書いてから3時間（`--grace-hours`）は数えない。** 帳面に足すのは返事を読んだその場だが、毎日の見張りが
その数分前に走ると、足す前の1件で issue が立って翌日に閉じる、を繰り返す。

## 帳面は、どの枝にあってもよい（`--branches`）

ショートの作業は作業枝で進み、master に入るのは何日かあと。帳面に足したのが作業枝だけのあいだも、
**入れたことは入れたこと**なので、全部の枝の帳面を合わせて数える。枝が消えれば、その枝だけにあった行も消え、
また数えられる（入れ直す）。読むのは GitHub の API（`contents?ref=<枝>`）で、git の履歴は取らない。

## 作業枝にだけ在る項目（`--branches` のとき。2026-12-10）

**帳面は master が正。** 作業枝で足した項目は、同じ日に master へ入れる。2026-11-20（PR #1348）から 12-10 まで、
F-087〜F-113 の27項目が作業枝 `claude/serene-darwin-sf09tt` にだけ在り、master の道具（画の批評役・素材の棚）に
届いていなかった（`docs/island-misses.md` #365）。取りこぼしの見張りは「どの枝に在っても入れたこと」と数えるので、
これでは赤くならない。だから、`claude/` の枝の帳面に在って master の帳面に無い ID（`### F-NNN`）を数え、在れば
別の印・題の issue（札 `shorts-feedback` と `待ち-システム`）を1本立てる。master に入れば、次の回でひとりでに閉じる。
数えるのは ID だけ（題の書き換えは、古い枝が古い題を持っているのと見分けられない）。master の帳面を読めない日は、開きも閉じもしない。
終了コードには混ぜない（取りこぼしの見張りの赤と見分けるため。知らせは issue）。

## 書くもの・書かないもの

issue の本文に書くのは、issue の番号と題・コメントの日付と URL だけ。**コメントの字は写さない**
（読めば分かるし、写した字が公開の本文に残り続ける）。直れば、次の回でひとりでに閉じる。
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(ROOT / "python"))
import ledger  # noqa: E402
import run_watch  # noqa: E402
from ticket_labels import OWNER_LOGIN, WAIT_STYLE, WAIT_US, signed_by_system  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger("shorts_feedback_watch")

SRC_LABEL = "shorts"
LABEL = "shorts-feedback"
MARK = "<!-- shorts-feedback-watch -->"
TITLE = "【見張り】ショートへのあやとの指摘が帳面に入っていない"
WORKFLOW_FILE = "shorts_feedback_watch.yml"
CALL = "あやと島案内鳥が呼んでいます"
GRACE_HOURS = 3.0
# 帳面の形と機械の関所（`ledger.py --check`）の見張り（2026-11-27）。札は同じ、印と題で別の1本
GUARD_MARK = "<!-- shorts-ledger-guard -->"
GUARD_TITLE = "【見張り】ショートの帳面: 2回以上言われた指摘が、機械の関所を持っていない"
PER_PAGE = 100
# 作業枝にだけ在る帳面の項目の見張り（2026-12-10。上の「作業枝にだけ在る項目」）。札は同じ、印と題で別の1本
DRIFT_MARK = "<!-- shorts-ledger-drift -->"
DRIFT_TITLE = "【見張り】ショートの帳面: 作業枝にだけ在って master に無い指摘がある"
DEFAULT_BRANCH = "master"
WORK_PREFIX = "claude/"
ITEM_ID = re.compile(r"^### (F-\d{3})\b", re.M)


class Gh(run_watch.Gh):
    """GitHub の口。書く口（`create` / `patch` / `list_issues`）は `run_watch.Gh` のまま。読む口を足す。

    **鍵が無くても読める**（このリポジトリは公開）。手元で回すときに鍵を要らなくするため、鍵が空なら
    Authorization を付けない。書くときは鍵が要る（`--apply` は鍵が無ければ止まる）。
    """

    # 一覧で見張りごとに見分けられるよう、ほかの札（bake-down 5319e7 / donor-calls d93f0b / fx-tips d4c5f9 /
    # watch-down 1d76db / ingest-down b60205 / ship-down 006b75 / ticket-stock bfd4f2）と違う色
    LABEL_COLOR = "f9d0c4"
    LABEL_DESC = "ショートへのあやとの指摘が、帳面に入っていない"
    # **あやと待ちにしない。** 帳面に足すのはシステム（セッション）の仕事
    WAIT = WAIT_US
    STYLE = WAIT_STYLE

    def _open(self, method: str, path: str, payload=None, accept="application/vnd.github+json") -> bytes:
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        req = urllib.request.Request(run_watch.API + path, data=data, method=method)
        req.add_header("Accept", accept)
        req.add_header("X-GitHub-Api-Version", "2022-11-28")
        if self.token:
            req.add_header("Authorization", f"Bearer {self.token}")
        if data is not None:
            req.add_header("Content-Type", "application/json")
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read()

    def _call(self, method: str, path: str, payload=None):
        raw = self._open(method, path, payload)
        return json.loads(raw) if raw else {}

    def pages(self, path: str) -> list:
        out, page = [], 1
        sep = "&" if "?" in path else "?"
        while True:
            got = self._call("GET", f"{path}{sep}per_page={PER_PAGE}&page={page}")
            if not isinstance(got, list):
                raise ValueError(f"一覧の形でない返事: {path}")
            out += got
            if len(got) < PER_PAGE:
                return out
            page += 1

    def shorts_issues(self) -> list:
        """札 `shorts` の issue を、閉じたものも含めて。PR は除く。"""
        got = self.pages(f"/repos/{self.repo}/issues?labels={SRC_LABEL}&state=all")
        return [i for i in got if "pull_request" not in i]

    def comments(self, number: int) -> list:
        return self.pages(f"/repos/{self.repo}/issues/{number}/comments")

    def branches(self) -> list:
        return [b["name"] for b in self.pages(f"/repos/{self.repo}/branches")]

    def ledger_at(self, branch: str):
        """その枝の帳面の字。**無ければ None**（帳面がまだ無い枝のほうが多い）。"""
        path = urllib.parse.quote(ledger.REL)
        ref = urllib.parse.quote(branch, safe="")
        try:
            raw = self._open("GET", f"/repos/{self.repo}/contents/{path}?ref={ref}", accept="application/vnd.github.raw")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            raise
        return raw.decode("utf-8")


def gather(gh) -> list:
    """札 `shorts` の issue と、そのコメント（数えるのに要る欄だけ）。"""
    out = []
    for i in gh.shorts_issues():
        cs = gh.comments(i["number"]) if i.get("comments") else []
        out.append({
            "number": i["number"], "title": i.get("title", ""),
            "comments": [{"id": c["id"], "html_url": c.get("html_url", ""),
                          "user": {"login": (c.get("user") or {}).get("login", ""),
                                   "type": (c.get("user") or {}).get("type", "")},
                          "created_at": c.get("created_at", ""), "body": c.get("body") or ""} for c in cs],
        })
    return out


def is_ayato(c: dict) -> bool:
    """あやと本人が書いたコメントか（モジュールの頭の3つ）。"""
    login = (c.get("user") or {}).get("login") or ""
    # bot（github-actions[bot] の呼び出し）も、書き手があやとでないのでここで外れる
    if login.lower() != OWNER_LOGIN.lower():
        return False
    body = c.get("body") or ""
    if signed_by_system(body):
        return False
    if CALL in body:
        return False
    return True


def _at(s: str):
    try:
        return datetime.fromisoformat((s or "").replace("Z", "+00:00"))
    except ValueError:
        return None


def survey(issues, refs: dict, now: datetime, grace_hours: float = GRACE_HOURS) -> dict:
    """数えて、見立てる。GitHub に触らない素の関数。

    Args:
        issues: `gather()` の返り値（読めなかったら None）
        refs: 帳面に入っているコメント。コメントID → issue 番号の集合（`--branches` なら全部の枝を合わせたもの）。
            帳面を1つも読めなかったら None
        now: いま
        grace_hours: 書いてから何時間は数えないか

    Returns:
        {"down": True（入っていないものがある）/ False / None（数えられない）, "why", "issues", "ayato",
         "young", "missing": [{issue, title, id, url, at}]}
    """
    a = {"down": None, "why": "", "issues": 0, "ayato": 0, "young": 0, "missing": []}
    if refs is None:
        a["why"] = "帳面を1つも読めなかった"
        return a
    got = issues or []
    a["issues"] = len(got)
    counted = []
    for i in got:
        for c in i.get("comments") or []:
            if not is_ayato(c):
                continue
            at = _at(c.get("created_at", ""))
            e = {"issue": i["number"], "title": i.get("title", ""), "id": int(c["id"]),
                 "url": c.get("html_url", ""), "at": c.get("created_at", "")}
            if at is not None and now - at < timedelta(hours=grace_hours):
                a["young"] += 1
                continue
            counted.append(e)
    a["ayato"] = len(counted)
    # **読めなかった・0本・0件は、どれも「取りこぼし無し」ではない。** 開きも閉じもしない
    if not got or not (counted or a["young"]):
        a["why"] = ("札 shorts の issue を読めなかった" if issues is None
                    else "札 shorts の issue が1本も無い" if not got else "あやとのコメントが1つも無い")
        return a
    # **issue の番号まで合っていて、入っている。** 番号の写し違いは、別のコメントを指していることがある
    a["missing"] = sorted((e for e in counted if e["issue"] not in refs.get(e["id"], ())),
                          key=lambda e: (e["at"], e["id"]))
    a["down"] = bool(a["missing"])
    return a


def read_refs(texts: list):
    """帳面の字（何本でも）から、入っているコメントを合わせる。1本も無ければ None。"""
    if not texts:
        return None
    refs: dict = {}
    for t in texts:
        for cid, nums in ledger.parse(t).refs().items():
            refs.setdefault(cid, set()).update(nums)
    return refs


def body(a: dict) -> str:
    """issue の本文。**毎回まるごと組み直す**（同じなら `decide()` が触らない）。日付の動く字を入れない。"""
    rows = ["| issue | 書いた日 | コメント |", "| --- | --- | --- |"]
    for e in a["missing"]:
        title = (e["title"] or "").replace("|", "／")
        rows.append(f"| #{e['issue']} {title} | {e['at'][:10]} | {e['url']} |")
    return "\n".join([
        MARK,
        "",
        f"**ショートの issue に、帳面に入っていないあやとのコメントが {len(a['missing'])} 件あります。**",
        "",
        f"同じ指摘をもう一度言わせないために、あやとのコメントは全部、帳面（`{ledger.REL}`）の"
        "「指摘」か「指摘ではないコメント」に入れます。",
        "",
        *rows,
        "",
        "### 直しかた",
        "",
        "1. コメントを読み、指摘なら「指摘」の節に1項目（同じ決まりなら、その項目の「言われた」に1行）、"
        "承認・時刻・素材などなら「指摘ではないコメント」に URL を1行足す",
        "2. 字で拾える指摘なら、`tools/shorts/script/lint.py` に規則を足す（帳面の「当てる場所」に `lint:<規則>`）",
        "3. どの枝に push してもよい（見張りは全部の枝の帳面を合わせて読む）。入っていれば、次の回でこの issue はひとりでに閉じる",
    ]) + "\n"


def run(gh, a: dict, apply: bool) -> dict:
    """数えた結果に issue を合わせる。**読むのは毎回、書くのは `apply` のときだけ。**"""
    issues = gh.list_issues(LABEL)
    issue = run_watch.find_issue(issues, MARK)
    want = body(a) if a["down"] else ""
    what = run_watch.decide(issue, want, a["down"])
    if not apply:
        logger.info("--apply を付けていないので GitHub には書きません（付けると: %s）", run_watch.PLAN[what])
        return {"action": "dry", "planned": what, "number": issue["number"] if issue else None}
    return run_watch.apply_plan(gh, what, issue, TITLE, want, LABEL, log=logger)


def guard_survey(path, allow_path) -> dict:
    """帳面の形と機械の関所の崩れ（`ledger.py --check` と同じもの）。読めなければ down は None。"""
    try:
        led = ledger.load(path)
        allow = Path(allow_path).read_text(encoding="utf-8")
    except OSError as e:
        return {"down": None, "why": str(e)[:200], "problems": []}
    probs = led.problems + ledger.guard(led, allow, ledger.code_names())[0]
    return {"down": bool(probs), "why": "", "problems": probs}


def guard_body(g: dict) -> str:
    return "\n".join([
        GUARD_MARK,
        "",
        f"**ショートの帳面（`{ledger.REL}`）の検査 `ledger.py --check` が {len(g['problems'])} 件で落ちています。**",
        "",
        "2回以上言われた指摘と「絶対」の決まりは、当てる場所にコードに在る機械の名前（`lint:`・`check:`・`brief:`・`post:`）を持つ。"
        "持てない項目は控え（`tools/shorts/feedback/unguarded.txt`）に在るものだけで、控えは減ることしか許さない。",
        "",
        *[f"- {x}" for x in g["problems"]],
        "",
        "### 直しかた",
        "",
        "1. 控えに無い違反: その指摘を当てる機械の関所（lint の規則・check.py の検査・brief.py か post の GATES）を足し、"
        "帳面の当てる場所に名前を書く。機械にできない項目は関所に `- **機械にできない理由:**` の欄を添える",
        "2. 「もう違反していない」: 控えから、その行を消す",
        "3. 手元で `python3 tools/shorts/feedback/ledger.py --check` が 0 を返せば、次の回でこの issue はひとりでに閉じる",
    ]) + "\n"


def guard_run(gh, g: dict, apply: bool) -> dict:
    issues = gh.list_issues(LABEL)
    issue = run_watch.find_issue(issues, GUARD_MARK)
    want = guard_body(g) if g["down"] else ""
    what = run_watch.decide(issue, want, g["down"])
    if not apply:  # --guard の見るだけ
        logger.info("--apply を付けていないので GitHub には書きません（付けると: %s）", run_watch.PLAN[what])
        return {"action": "dry", "planned": what, "number": issue["number"] if issue else None}
    return run_watch.apply_plan(gh, what, issue, GUARD_TITLE, want, LABEL, log=logger)


def item_ids(text) -> set:
    """帳面の字から、項目の ID（`### F-NNN` の見出し）の集まり。"""
    return set(ITEM_ID.findall(text or ""))


def drift_survey(got) -> dict:
    """[(枝, 帳面の字か None)] から、`claude/` の枝にだけ在って master に無い ID を枝ごとに。master が読めなければ down は None。"""
    if got is None:
        return {"down": None, "why": "枝の帳面を読めなかった", "rows": []}
    have = item_ids(dict(got).get(DEFAULT_BRANCH))
    if not have:
        return {"down": None, "why": f"{DEFAULT_BRANCH} の帳面を読めなかった（項目が0）", "rows": []}
    rows = []
    for name, text in got:
        if not name.startswith(WORK_PREFIX) or text is None:
            continue
        extra = sorted(item_ids(text) - have)
        if extra:
            rows.append({"branch": name, "ids": extra})
    return {"down": bool(rows), "why": "", "rows": rows}


def drift_body(d: dict) -> str:
    ids = sorted({i for r in d["rows"] for i in r["ids"]})
    return "\n".join([
        DRIFT_MARK,
        "",
        f"**ショートの帳面（`{ledger.REL}`）に、作業枝にだけ在って `{DEFAULT_BRANCH}` に無い項目が {len(ids)} 件あります。**",
        "",
        f"帳面は `{DEFAULT_BRANCH}` が正です。`{DEFAULT_BRANCH}` の道具（作文者・批評役・画の批評役・素材の棚の1枚）は "
        f"`{DEFAULT_BRANCH}` の帳面しか読まないので、作業枝にだけ在る指摘は、次の制作に届きません（`docs/island-misses.md` #365）。",
        "",
        "| 枝 | master に無い項目 |", "| --- | --- |",
        *[f"| `{r['branch']}` | {'・'.join(r['ids'])} |" for r in d["rows"]],
        "",
        "### 直しかた",
        "",
        f"1. その枝の項目を、`{DEFAULT_BRANCH}` 起点の枝で帳面に入れて PR を出す（同じ日に）。項目を当てる道具（lint・check.py・brief.py）も一緒に",
        "2. 番号がぶつかったら（作業枝と master で同じ ID に別の項目）、後から足したほうを末尾の新しい ID に付け直し、ほかの手引きの指す ID も直す",
        f"3. `{DEFAULT_BRANCH}` に入れば、次の回でこの issue はひとりでに閉じる",
    ]) + "\n"


def drift_run(gh, d: dict, apply: bool) -> dict:
    issues = gh.list_issues(LABEL)
    issue = run_watch.find_issue(issues, DRIFT_MARK)
    want = drift_body(d) if d["down"] else ""
    what = run_watch.decide(issue, want, d["down"])
    if not apply:  # 食い違いの見るだけ
        logger.info("--apply を付けていないので GitHub には書きません（付けると: %s）", run_watch.PLAN[what])
        return {"action": "dry", "planned": what, "number": issue["number"] if issue else None}
    return run_watch.apply_plan(gh, what, issue, DRIFT_TITLE, want, LABEL, log=logger)


def say_drift(d: dict) -> None:
    if d["down"] is None:
        logger.error("作業枝にだけ在る帳面の項目を数えられませんでした: %s（issue は開きも閉じもしません）", d["why"])
    elif d["down"]:
        for r in d["rows"]:
            logger.warning("✕ %s の帳面にだけ在って %s に無い: %s", r["branch"], DEFAULT_BRANCH, "・".join(r["ids"]))
    else:
        logger.info("○ 作業枝の帳面の項目は、全部 %s に在ります", DEFAULT_BRANCH)


def say(a: dict) -> None:
    if a["down"] is None:
        logger.error("数えられませんでした: %s（issue は開きも閉じもしません）", a["why"])
        return
    logger.info("札 shorts の issue %d本・あやとのコメント %d件（書いてから%g時間未満で数えていない %d件）",
                a["issues"], a["ayato"], GRACE_HOURS, a["young"])
    if not a["missing"]:
        logger.info("○ 全部、帳面のどちらかの節に入っています")
        return
    logger.warning("✕ 帳面に入っていない: %d件", len(a["missing"]))
    for e in a["missing"]:
        logger.warning("  #%s %s %s", e["issue"], e["at"][:10], e["url"])


def main(argv=None, gh=None, now=None) -> int:
    ap = argparse.ArgumentParser(description="ショートへのあやとの指摘が、帳面に入っているかを見張る")
    ap.add_argument("--branches", action="store_true", help="全部の枝の帳面を合わせて数える")
    ap.add_argument("--ledger", action="append", default=[], help="帳面のファイル（何本でも）。既定は手元の帳面")
    ap.add_argument("--from", dest="src", help="置いておいた issue とコメント（--save で作ったもの）")
    ap.add_argument("--save", help="読んだ issue とコメントを置いておく")
    ap.add_argument("--grace-hours", type=float, default=GRACE_HOURS, help="書いてから何時間は数えないか")
    ap.add_argument("--apply", action="store_true", help="issue を実際に開く／書き換える／閉じる")
    ap.add_argument("--guard", action="store_true", help="帳面の形と機械の関所（ledger.py --check）を数えて、別の issue に合わせる")
    ap.add_argument("--allow", default=str(ledger.UNGUARDED), help="--guard の控え")
    a = ap.parse_args(argv)

    now = now or datetime.now(timezone.utc)
    token = os.getenv("GITHUB_TOKEN") or os.getenv("GH_TOKEN") or ""
    gh = gh or Gh(os.getenv("GITHUB_REPOSITORY") or ledger.REPO, token)

    if a.guard:
        g = guard_survey((a.ledger or [str(ledger.PATH)])[0], a.allow)
        if g["down"] is None:
            logger.error("帳面か控えを読めませんでした: %s（issue は開きも閉じもしません）", g["why"])
            return 2
        for x in g["problems"]:
            logger.warning("✕ %s", x)
        logger.info("帳面の形と機械の関所: 崩れ %d件", len(g["problems"]))
        if a.apply:
            if not getattr(gh, "token", "x"):
                logger.error("--apply には GITHUB_TOKEN が要ります")
                return 2
            try:
                guard_run(gh, g, apply=True)
            except (urllib.error.URLError, OSError, ValueError) as e:
                logger.error("issue を合わせられませんでした（権限 issues: write を見る）: %s", str(e)[:200])
                return 2
        return 1 if g["down"] else 0

    issues = None
    try:
        if a.src:
            issues = json.loads(Path(a.src).read_text(encoding="utf-8"))
        else:
            issues = gather(gh)
    except (urllib.error.URLError, OSError, ValueError, KeyError) as e:
        # 返ってきた本文は出さない（ログは公開）
        logger.error("issue を読めませんでした: %s", str(e)[:200])
    if a.save and issues is not None:
        Path(a.save).write_text(json.dumps(issues, ensure_ascii=False, indent=1), encoding="utf-8")

    texts = []
    for p in a.ledger or ([] if a.branches and not ledger.PATH.exists() else [str(ledger.PATH)]):
        try:
            texts.append(Path(p).read_text(encoding="utf-8"))
        except OSError as e:
            logger.error("帳面を読めません: %s", e)
    got = None
    if a.branches:
        try:
            names = gh.branches()
            got = [(n, gh.ledger_at(n)) for n in names]
            have = [t for _, t in got if t is not None]
            logger.info("枝 %d本のうち %d本に帳面があります", len(names), len(have))
            texts += have
        except (urllib.error.URLError, OSError, ValueError, KeyError) as e:
            logger.error("枝の帳面を読めませんでした: %s", str(e)[:200])
            texts, got = [], None
    s = survey(issues, read_refs(texts), now, a.grace_hours)
    say(s)
    d = drift_survey(got) if a.branches else None
    if d is not None:
        say_drift(d)

    if a.apply:
        if not getattr(gh, "token", "x"):
            logger.error("--apply には GITHUB_TOKEN が要ります")
            return 2
        try:
            run(gh, s, apply=True)
            if d is not None:
                drift_run(gh, d, apply=True)
        except (urllib.error.URLError, OSError, ValueError) as e:
            logger.error("issue を合わせられませんでした（権限 issues: write を見る）: %s", str(e)[:200])
            return 2
    if s["down"] is None:
        return 2
    return 1 if s["down"] else 0


if __name__ == "__main__":
    sys.exit(main())
