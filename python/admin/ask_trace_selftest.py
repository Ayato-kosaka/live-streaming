"""`ask_trace.py`（「運営にだけ聞く」1枚の足どり）を、偽の行で確かめる。Firestore にも Cloud Logging にも触らない。

    python3 python/admin/ask_trace_selftest.py

1. 同じ UA の要求だけを、時刻の順に返す（別の端末・接続元が違うだけの同じ端末）
2. 貼った要求が無い・2通りの端末から来たら、足どりを出さずに訳を言う
3. 公開のログに、本文・メッセージ・uid・UA・書類ID が1つも出ない。封をほどくと入っている
4. 公開の付箋は読まない
"""

import contextlib
import gzip
import io
import json
import logging
import os
import sys
from datetime import datetime, timezone

os.environ.setdefault("BQ_PROJECT_ID", "test")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import ask_trace as t  # noqa: E402
from _seal import join, keypair, unpack, unseal  # noqa: E402

AT = datetime(2026, 12, 29, 13, 0, 0, tzinfo=timezone.utc)
BAD = []


def check(name: str, ok: bool, why="") -> None:
    print(f"  {'ok' if ok else 'NG'}   {name}{'' if ok else f'  — {why}'}")
    if not ok:
        BAD.append(name)


def req(ts: str, m: str, path: str, ua: str, ip: str = "1", status: int = 200) -> dict:
    return {"timestamp": f"2026-12-29T{ts}Z", "httpRequest": {
        "requestMethod": m, "requestUrl": f"https://x/islandApi/island-api{path}?q=himitsu", "status": status,
        "userAgent": ua, "remoteIp": ip, "latency": "0.1s", "referer": "https://ayato-arigato.com/tip"}}


class Doc:
    def __init__(self, v):
        self.v, self.exists = v, v is not None

    def to_dict(self):
        return self.v


class Fake:
    """付箋1枚と投げ銭1件だけの偽物。"""

    def __init__(self, note):
        self.note, self.name = note, ""

    def collection(self, name):
        self.name = name
        return self

    def document(self, _):
        return self

    def get(self):
        return Doc(self.note)

    def where(self, *_):
        return self

    def stream(self):
        return [Doc({"paidAt": 1, "amount": 100, "message": "MSG-SECRET", "livemode": True})]


LOG = [req("12:59:00.1", "GET", "/state", "UA-SECRET", "9"), req("13:00:01.0", "POST", "/stickies", "UA-SECRET", "1"),
       req("12:58:00.0", "GET", "/state", "other")]

rows, why = t.calls_of(LOG, AT)
check("同じ端末だけ・時刻の順", [r["path"] for r in rows or []] == ["/state", "/stickies"], rows)
check("貼った要求が無ければ出さない", t.calls_of(LOG[:1], AT)[0] is None)
check("2通りの端末から来たら出さない", t.calls_of([*LOG, req("13:00:02.0", "POST", "/stickies", "other")], AT)[0] is None)
check("断られた投稿は数えない", t.calls_of([*LOG, req("13:00:02.0", "POST", "/stickies", "other", status=429)], AT)[0] is not None)

pem, pub = keypair()
NOTE = {"private": True, "uid": "UID-SECRET", "text": "TEXT-SECRET", "theme": "tip", "createdAt": AT.timestamp() * 1000,
        "env": {"device": "phone"}}
out, lines = io.StringIO(), []
h = logging.StreamHandler(out)
logging.getLogger().addHandler(h)
t.log.addHandler(h)
t.notice = lines.append
with contextlib.redirect_stdout(out):
    code = t.main({"doc": "DOC-SECRET", "pubkey": pub}, client=Fake(NOTE), pull=lambda _: LOG)
said = out.getvalue() + "".join(lines)
check("終わりは0", code == 0, code)
check("公開に出る字に、中身が1つも無い", "SECRET" not in said, said[:200])
body = json.loads(gzip.decompress(unseal(unpack(join(lines)), pem)))
check("封の中に、本文・投げ銭のメッセージ・足どり・端末が在る",
      body["note"]["text"] == "TEXT-SECRET" and body["tips"][0]["message"] == "MSG-SECRET"
      and len(body["calls"]) == 2 and body["ua"] == "UA-SECRET", body)
check("接続元は封の中にも無い", "remoteIp" not in json.dumps(body))
check("公開の付箋は読まない", t.main({"doc": "x", "pubkey": pub}, client=Fake({**NOTE, "private": False}), pull=lambda _: LOG) == 1)

print(f"\n落ちた {len(BAD)}")
sys.exit(1 if BAD else 0)
