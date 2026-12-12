"""画面で起きた出来事（口 `POST /clientlog` が書いた `clientlog` の印の行）を、Cloud Logging から読む。**読むだけ。**

決定の記録 0086・`docs/island-api.md` 16章。口（`functions/src/clientLog.ts`）は Firestore に書かず、
Cloud Logging の既定の置き場（30日）に1行ずつ残す。ここはそれを窓で切って数える。

ARGS 例:
  {}                                                       直近7日
  {"days": 3}                                              直近3日（30日まで）
  {"since": "2026-12-11T00:00:00Z", "until": "2026-12-12T00:00:00Z"}
  {"kind": "gl-lost"}                                      種類で絞る（render / error / rejection / gl-lost / lite）
  {"doc": "<付箋の書類ID>"}                                 その付箋（`islandNotes`）の書き手の uid の行だけ
  {"pubkey": "<SPKI DER の base64>"}                       字・履歴・uid を封をして注記で返す

封つきで読むときは手元から押す（`pubkey` は押す側が足す。手で書かない）:

    python3 python/sealed_run.py clientlog_read '{"doc": "<付箋の書類ID>"}'

**このリポジトリは公開で、Actions のログも誰でも読める。** 公開のログに出すのは、
日（日本時間）・種類・道・版ごとの件数だけ。エラーの字・呼び出し履歴・板の名前・端末・uid は
封の中にしか出さない。付箋の書類ID は ARGS の `doc` に入れる（ワークフローが伏せる欄の名前）。
書き手の uid は、この道具の中で付箋の書類から読んで Cloud Logging の絞りに使うだけで、ログに出さない。
道は口が問い合わせの字を落としてあるが、誰でも送れる字なので、ここでも形を決めて畳む（`safe_path`）。
"""

import gzip
import json
import os
import re
import sys
import time
from collections import Counter
from datetime import datetime, timedelta, timezone

from _fs import args, log, notice

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import BQ_PROJECT_ID  # noqa: E402

API = "https://logging.googleapis.com/v2/entries:list"
SCOPE = "https://www.googleapis.com/auth/logging.read"
SERVICE = "islandapi"
#: 口が書く行の印（`logger.warn("clientlog", {…})` の jsonPayload.message）
MARK = "clientlog"
#: 種類（`functions/src/clientLog.ts` の `CLIENTLOG_KINDS`）
KINDS = ("render", "error", "rejection", "gl-lost", "lite")
#: 既定の置き場は30日で落ちる
MAX_DAYS = 30
# 1分に60回までしか引けない（entries.list の上限）。1頁ごとに少し待つ
PAGE_WAIT = 1.1
MAX_PAGES = 60
#: 封に入れる行の上限（新しい順）。注記10行に収まらなければ、さらに古いほうから落とす
SEAL_ROWS = 40
#: 注記は1つの step で10件までしか見えない（`_seal` の冒頭）
SEAL_LINES = 10

WHEN = re.compile(r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$")
UID = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
DOC = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
PATH = re.compile(r"^/[A-Za-z0-9/_.-]{0,80}$")
BUILD = re.compile(r"^[0-9A-Za-z:.-]{1,40}$")
JST = timezone(timedelta(hours=9))


def safe_path(p) -> str:
    """公開のログに出してよい道。決めた形でなければ畳む（誰でも送れる字なので）。"""
    p = str(p or "")
    return p if PATH.match(p) else "(形の違う道)"


def safe_build(b) -> str:
    """版は分までに丸める（ビルドの時刻。秒は数えても意味が無い）。"""
    b = str(b or "")
    return b[:16] if BUILD.match(b) else "(?)"


def jst_day(ts: str) -> str:
    """ログの時刻（UTC の ISO）を、日本時間の日にする。読めなければ頭10字。"""
    try:
        t = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        return t.astimezone(JST).strftime("%Y-%m-%d")
    except ValueError:
        return ts[:10]


def row_of(e: dict):
    """Cloud Logging の1行から、読む欄だけを取り出す。印の行でなければ None。"""
    p = e.get("jsonPayload") or {}
    if p.get("message") != MARK or p.get("kind") not in KINDS:
        return None
    stack = p.get("stack")
    return {
        "ts": str(e.get("timestamp") or ""),
        "kind": p.get("kind"),
        "path": str(p.get("path") or ""),
        "part": p.get("part"),
        "msg": p.get("msg"),
        "stack": stack if isinstance(stack, list) else None,
        "build": str(p.get("build") or ""),
        "device": p.get("device"),
        "lite": p.get("lite"),
        "at": p.get("at"),
        "uid": p.get("uid"),
    }


def tally(rows: list) -> Counter:
    """日・種類・道・版ごとの件数。**公開に出すのはこれだけ。**"""
    c: Counter = Counter()
    for r in rows:
        c[(jst_day(r["ts"]), r["kind"], safe_path(r["path"]), safe_build(r["build"]))] += 1
    return c


def public_lines(c: Counter) -> list:
    """件数の表を、ログの行にする。"""
    out = []
    for (day, kind, path, build), n in sorted(c.items()):
        out.append(f"  {day}  {kind:<9} {path:<36} 版 {build:<16} {n:>4}件")
    return out


def sealed_lines(rows: list, pubkey: str, window: tuple) -> tuple:
    """字・履歴・uid を封をして、注記の行にする。収まるまで古い行から落とす。

    Returns:
        (注記の行, 封に入れた行数)
    """
    from _seal import chunks, pack, seal

    keep = sorted(rows, key=lambda r: r["ts"], reverse=True)[:SEAL_ROWS]
    while True:
        plain = gzip.compress(json.dumps({"window": list(window), "rows": keep},
                                         ensure_ascii=False).encode())
        lines = chunks(pack(seal(plain, pubkey)))
        if len(lines) <= SEAL_LINES or not keep:
            return lines, len(keep)
        keep = keep[: max(0, len(keep) - max(1, len(keep) // 4))]


def logging_filter(since: str, until: str, uid=None, kind=None) -> str:
    """Cloud Logging の絞り。uid と種類は形を確かめてから入れる（絞りの字に混ぜ物をさせない）。"""
    parts = [
        'resource.type="cloud_run_revision"',
        f'resource.labels.service_name="{SERVICE}"',
        f'jsonPayload.message="{MARK}"',
        f'timestamp>="{since}"',
        f'timestamp<"{until}"',
    ]
    if uid:
        parts.append(f'jsonPayload.uid="{uid}"')
    if kind:
        parts.append(f'jsonPayload.kind="{kind}"')
    return " AND ".join(parts)


def pull_logging(filt: str):
    """Cloud Logging から読む（`api_calls.py` と同じ引き方）。"""
    import google.auth
    from google.auth.transport.requests import AuthorizedSession

    creds, _ = google.auth.default(scopes=[SCOPE])
    sess = AuthorizedSession(creds)
    token = None
    for _ in range(MAX_PAGES):
        body = {
            "resourceNames": [f"projects/{BQ_PROJECT_ID}"],
            "filter": filt,
            "orderBy": "timestamp asc",
            "pageSize": 1000,
        }
        if token:
            body["pageToken"] = token
        res = sess.post(API, json=body, timeout=90)
        if res.status_code == 429:
            time.sleep(20)
            continue
        if res.status_code != 200:
            # **返りの本文は出さない**（絞りの字＝uid が混ざって返ることがある）
            log.error("Cloud Logging が %d を返しました", res.status_code)
            raise SystemExit(2)
        j = res.json()
        yield from j.get("entries", [])
        token = j.get("nextPageToken")
        if not token:
            return
        time.sleep(PAGE_WAIT)
    log.warning("頁の上限（%d）で切りました。数は下限です", MAX_PAGES)


def note_uid(doc: str):
    """付箋の書類から、書き手の uid を読む。**ログに出さない。** 無ければ None。"""
    from _fs import db, readonly

    snap = readonly(db()).collection("islandNotes").document(doc).get()
    if not snap.exists:
        return None
    uid = (snap.to_dict() or {}).get("uid")
    return uid if isinstance(uid, str) and UID.match(uid) else None


def window_of(a: dict, now: datetime) -> tuple:
    """窓。since/until があればそれ、無ければ直近 days 日。"""
    since = str(a.get("since") or "")
    until = str(a.get("until") or "")
    if since or until:
        if not WHEN.match(since) or not WHEN.match(until):
            log.error('since と until は "2026-12-10T22:00:00Z" の形で、両方渡してください')
            raise SystemExit(2)
        return since, until
    days = a.get("days", 7)
    if not isinstance(days, int) or not 1 <= days <= MAX_DAYS:
        log.error("days は 1〜%d の整数で渡してください（置き場は30日で落ちる）", MAX_DAYS)
        raise SystemExit(2)
    fmt = "%Y-%m-%dT%H:%M:%SZ"
    return (now - timedelta(days=days)).strftime(fmt), (now + timedelta(minutes=1)).strftime(fmt)


def main(a=None, pull=None, uid_of_note=None, now=None) -> int:
    """読む。`pull`・`uid_of_note`・`now` は試験で差し替える。"""
    a = args() if a is None else a
    pull = pull or pull_logging
    uid_of_note = uid_of_note or note_uid
    now = now or datetime.now(timezone.utc)

    since, until = window_of(a, now)
    kind = a.get("kind") or None
    if kind is not None and kind not in KINDS:
        log.error("kind は %s のどれかです", " / ".join(KINDS))
        raise SystemExit(2)

    uid = None
    doc = a.get("doc")
    if doc is not None:
        if not isinstance(doc, str) or not DOC.match(doc):
            log.error("doc は付箋の書類ID（英数字と -_）で渡してください")
            raise SystemExit(2)
        uid = uid_of_note(doc)
        if not uid:
            # **書類IDも uid も出さない。** 「書き手を引けなかった」だけ
            log.error("付箋の書き手の uid がありません（書類が無いか、ログインせずに貼った付箋）。絞れません")
            return 1

    log.info("窓 %s 〜 %s・種類 %s・%s", since, until, kind or "すべて",
             "付箋の書き手の行だけ" if uid else "全員")
    rows = []
    for e in pull(logging_filter(since, until, uid=uid, kind=kind)):
        r = row_of(e)
        if r is None:
            continue
        # 絞りは Cloud Logging がかけるが、ここでも同じ形で落とす（絞りの書き方を間違えても混ざらない）
        if uid and r["uid"] != uid:
            continue
        if kind and r["kind"] != kind:
            continue
        rows.append(r)

    c = tally(rows)
    log.info("行 %d 件（日・種類・道・版ごと %d 通り。日は日本時間）", len(rows), len(c))
    if not rows:
        log.info("1件もありません")
    for line in public_lines(c):
        log.info("%s", line)

    pubkey = a.get("pubkey")
    if pubkey and rows:
        lines, kept = sealed_lines(rows, pubkey, (since, until))
        # **平文はここまで。** 以降、ログにも注記にも暗号文しか出ない
        log.info("字・履歴・uid は封をして注記で返します（新しい順に %d 件・注記 %d 行）", kept, len(lines))
        for line in lines:
            notice(line)
    return 0


if __name__ == "__main__":
    sys.exit(main())
