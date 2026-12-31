"""応援所などの「運営にだけ聞く」（非公開の付箋）1枚について、**そのとき画面と口で何が起きていたか**を集める。読むだけ。

    python3 python/sealed_run.py ask_trace '{"doc": "<付箋の書類ID>"}'
    python3 python/sealed_run.py ask_trace '{"doc": "<付箋の書類ID>", "before": 180, "after": 60}'

`pubkey` は押す側が足す（手で書かない）。`before`・`after` は付箋を貼った時刻の前後の分（既定 180・60、上限 1440）。

## 集めるもの（全部、封の中）

| 欄 | 中身 |
| --- | --- |
| `note` | 貼った時刻・宛先・本文・端末の手がかり（`env`。端末・ブラウザ・画面・エラーの種類） |
| `tips` | その人の島の投げ銭（`islandSiteTips`）。時刻・額・台帳に残ったメッセージ・演出・状態 |
| `calls` | 同じ端末から口に来た要求。時刻・動詞・口の形・応答の番号・秒・開いていた面 |
| `ua` | その端末の UA |

**画面に打った字の記録は、どこにも無い。** 打ちかけの字はその端末のタブの中だけに置く（`site/components/tip/api.ts` の
`DRAFT`）。残るのは「払った1件に付いてきたメッセージ」だけなので、`tips` の `message` が空なら、
送られる前に消えたか、書いていないかのどちらか。

## 同じ端末の拾いかた

要求のログに uid は無い。付箋を貼った要求（`POST /stickies`、貼った時刻の前後30秒に**ちょうど1本**）の UA と
**一字ちがわず同じ UA** の要求を拾う。接続元は使わない（Hosting を通るので、同じ人でも要求ごとに変わる。
2026-12-31 に接続元も合わせて絞ったら、貼った1本しか残らなかった）。**同じ機種・同じ版の別の人が混ざりうる**ので、
足どりは目安として読む。1本に決まらなければ `calls` は出さず、訳を書く。

## 公開のログに出るもの

件数だけ。本文・uid・UA・時刻・書類ID は出さない。
"""

import gzip
import json
import sys
from datetime import datetime, timedelta, timezone

from _fs import args, log, notice
from api_calls import page_of, shape
from clientlog_read import BQ_PROJECT_ID, DOC, SERVICE, UID, pull_logging

#: 貼った時刻と、要求のログの時刻のずれの許し（秒）
NEAR = 30
MAX_MIN = 1440
#: 注記は1つの step で10件まで（`_seal` の冒頭）
SEAL_LINES = 10
FMT = "%Y-%m-%dT%H:%M:%SZ"


def iso(ms) -> str:
    """ミリ秒を ISO に。読めなければ空。"""
    if not isinstance(ms, (int, float)):
        return ""
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime(FMT)


def req_filter(since: str, until: str) -> str:
    """口の要求のログの絞り。接続元は入れない（手元で比べる）。"""
    return " AND ".join([
        'resource.type="cloud_run_revision"',
        f'resource.labels.service_name="{SERVICE}"',
        f'logName="projects/{BQ_PROJECT_ID}/logs/run.googleapis.com%2Frequests"',
        f'timestamp>="{since}"',
        f'timestamp<"{until}"',
    ])


def seat_of(req: dict) -> str:
    """端末を見分ける字（UA）。"""
    return req.get("userAgent") or ""


def path_of(req: dict) -> str:
    """口の形（id は畳む・問い合わせの字は落とす）。"""
    url = str(req.get("requestUrl") or "")
    return shape("/" + url.split("://", 1)[-1].split("/", 1)[-1].split("?", 1)[0])


def calls_of(entries: list, posted: datetime) -> tuple:
    """貼った要求を1本見つけ、同じ端末の要求だけを返す。

    Returns:
        (行, 訳)。1本に決まらなければ (None, 訳)
    """
    rows, posts = [], set()
    for e in entries:
        q = e.get("httpRequest") or {}
        ts = str(e.get("timestamp") or "")
        rows.append((ts, q))
        if q.get("requestMethod") != "POST" or path_of(q) != "/stickies" or int(q.get("status") or 0) != 200:
            continue
        at = datetime.fromisoformat(ts[:19] + "+00:00")
        if abs((at - posted).total_seconds()) <= NEAR:
            posts.add(seat_of(q))
    if len(posts) != 1:
        return None, f"貼った要求が1本に決まらない（{len(posts)}本）"
    seat = posts.pop()
    if not seat:
        return None, "貼った要求に UA が無い"
    out = [{
        "ts": ts, "m": q.get("requestMethod"), "path": path_of(q), "status": q.get("status"),
        "sec": q.get("latency"), "page": page_of(q.get("referer") or ""),
    } for ts, q in sorted(rows, key=lambda r: r[0]) if seat_of(q) == seat]
    return out, ""


def tip_row(v: dict) -> dict:
    """投げ銭1件。"""
    return {
        "paidAt": iso(v.get("paidAt")) or str(v.get("paidAt") or ""),
        "live": v.get("livemode"), "amount": v.get("amount"), "message": v.get("message"),
        "effect": v.get("effect"), "wish": bool(v.get("wish")), "status": v.get("status"), "via": v.get("via"),
    }


def sealed(body: dict, pubkey: str) -> list:
    """封をする。注記に収まるまで、古い要求から落とす（落とした数を書く）。"""
    from _seal import chunks, pack, seal

    while True:
        lines = chunks(pack(seal(gzip.compress(json.dumps(body, ensure_ascii=False).encode()), pubkey)))
        calls = body.get("calls") or []
        if len(lines) <= SEAL_LINES or not calls:
            return lines
        cut = max(1, len(calls) // 5)
        body["calls"] = calls[cut:]
        body["dropped"] = body.get("dropped", 0) + cut


def main(a=None, client=None, pull=None) -> int:
    """集めて、封をして注記で返す。`client`・`pull` は試験で差し替える。"""
    a = args() if a is None else a
    doc, pubkey = a.get("doc"), a.get("pubkey")
    before, after = a.get("before", 180), a.get("after", 60)
    if not isinstance(doc, str) or not DOC.match(doc) or not pubkey:
        log.error("doc（付箋の書類ID）と pubkey が要ります（sealed_run.py から押す）")
        return 2
    if not all(isinstance(n, int) and 0 < n <= MAX_MIN for n in (before, after)):
        log.error("before・after は 1〜%d の分です", MAX_MIN)
        return 2
    if client is None:
        from _fs import db, readonly
        client = readonly(db())

    snap = client.collection("islandNotes").document(doc).get()
    v = (snap.to_dict() or {}) if snap.exists else {}
    if not v.get("private"):
        log.error("非公開の付箋ではありません（この道具は「運営にだけ聞く」だけを見る）")
        return 1
    uid = v.get("uid")
    body = {"note": {"at": iso(v.get("createdAt")), "theme": v.get("theme"), "text": v.get("text"),
                     "env": v.get("env"), "signedIn": bool(uid)}}
    if isinstance(uid, str) and UID.match(uid):
        tips = [tip_row(d.to_dict() or {}) for d in
                client.collection("islandSiteTips").where("uid", "==", uid).stream()]
        body["tips"] = sorted(tips, key=lambda t: t["paidAt"])

    posted = datetime.fromtimestamp(v["createdAt"] / 1000, tz=timezone.utc)
    since = (posted - timedelta(minutes=before)).strftime(FMT)
    until = (posted + timedelta(minutes=after)).strftime(FMT)
    got = list((pull or pull_logging)(req_filter(since, until)))
    calls, why = calls_of(got, posted)
    body["calls"], body["why"] = calls, why
    body["ua"] = next((seat_of(e.get("httpRequest") or {}) for e in got
                       if path_of(e.get("httpRequest") or {}) == "/stickies"
                       and abs((datetime.fromisoformat(str(e["timestamp"])[:19] + "+00:00") - posted).total_seconds()) <= NEAR), "")

    # **公開に出すのは件数だけ**
    log.info("投げ銭 %d 件・要求 %s", len(body.get("tips", [])), why or f"{len(calls)} 本")
    for line in sealed(body, pubkey):
        notice(line)
    return 0


if __name__ == "__main__":
    sys.exit(main())
