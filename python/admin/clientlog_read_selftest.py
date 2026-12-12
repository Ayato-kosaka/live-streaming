"""画面の出来事を読む道具（`clientlog_read.py`。決定の記録 0086）を、偽の行で確かめる。

    python3 python/admin/clientlog_read_selftest.py
    BREAK=plain python3 python/admin/clientlog_read_selftest.py   # 守りを1つ外した写しで回す → 1

**Cloud Logging にも Firestore にも1バイトも触らない。** 読む口（`pull`）と付箋の書き手を引く口
（`uid_of_note`）を偽物に差し替えて、道具の `main()` をそのまま通す。uid・字・履歴は全部偽物。

## 確かめるもの

1. counts   公開のログに、日（日本時間）・種類・道・版ごとの件数が出る。印の無い行・知らない種類は数えない
2. noplain  公開のログ（と注記）に、uid・エラーの字・呼び出し履歴・板の名前・付箋の書類ID が平文で1つも出ない。
            誰でも送れる道は、決めた形でなければ畳む
3. sealed   封（注記）を手元の鍵でほどくと、字・履歴・uid が入っている
4. doc      付箋の書類ID を渡すと、その書き手の uid で絞る（Cloud Logging の絞りにも、手元でも）。uid は出さない
5. nouid    書き手の uid が無い付箋なら、何も読まずに止まる

## 対照（`BREAK=`。`docs/island-standards.md` §15）

  plain … 公開の1行にエラーの字を足した写しを読む → [2] の1本だけが落ちる

親は対照を子で回して、**落ちた確かめの名前が狙った1本ちょうど**であることまで見る。
"""

import gzip
import io
import json
import logging
import os
import subprocess
import sys
import types
from contextlib import redirect_stdout
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent          # python/admin
PY = HERE.parent                                # python
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(PY))
os.environ.setdefault("BQ_PROJECT_ID", "clientlog-read-selftest-reads-no-logging")

BREAK = os.environ.get("BREAK", "")

#: 公開の1行を組む所。**対照はここにエラーの字を足す**
PUBLIC_LINE = 'out.append(f"  {day}  {kind:<9} {path:<36} 版 {build:<16} {n:>4}件")'

if BREAK == "plain":
    _src = (HERE / "clientlog_read.py").read_text(encoding="utf-8")
    if _src.count(PUBLIC_LINE) != 1 or _src.count("c[(jst_day(r[\"ts\"]), r[\"kind\"],") != 1:
        print("✕ 対照を当てられない: clientlog_read.py の公開の1行か数え方が変わった")
        sys.exit(2)
    _src = _src.replace(
        'c[(jst_day(r["ts"]), r["kind"],',
        'c[(jst_day(r["ts"]), f"{r[\'kind\']} {r[\'msg\']}",',
    )
    _mod = types.ModuleType("clientlog_read")
    _mod.__file__ = str(HERE / "clientlog_read.py")
    exec(compile(_src.replace("if __name__ == \"__main__\":", "if False:"), _mod.__file__, "exec"), _mod.__dict__)
    sys.modules["clientlog_read"] = _mod

import clientlog_read as cr  # noqa: E402
from _fs import log as admin_log  # noqa: E402
from _seal import join, keypair, unpack, unseal  # noqa: E402

FAILED: list = []
SEEN: list = []


def ck(name: str, good: bool, got: str = "") -> None:
    """1件の確かめ。"""
    SEEN.append(name)
    print(f"  {'○' if good else '✕'} {name}" + (f" … {got}" if got and not good else ""))
    if not good:
        FAILED.append(name)


# ---------------------------------------------------------------- 偽の行（ぜんぶ偽の字）

UID_A = "uidFakeWriterAaaaaaaaaaaaaa1"
UID_B = "uidFakeOtherBbbbbbbbbbbbbbb2"
DOC = "noteFakeDoc0123456789"
MSG_A = "TypeError: fake-secret-message-alpha (reading 'pick')"
STACK_A = ["TypeError: x", "    at fakeStackFrameAlpha (https://ayato-arigato.com/_next/a.js:1:2)"]
PART = "fake-board-名前"
BUILD = "2026-12-12T23:03:17.123Z"
NOW = datetime(2026, 12, 13, 3, 0, tzinfo=timezone.utc)


def entry(ts: str, **p) -> dict:
    """Cloud Logging の1行（口が書く形。jsonPayload に欄が並ぶ）。"""
    payload = {"message": "clientlog", "kind": "error", "path": "/island/bulgaria", "build": BUILD,
               "device": "phone/youtube", "at": ts}
    payload.update(p)
    return {"timestamp": ts, "severity": "WARNING", "jsonPayload": payload,
            "resource": {"type": "cloud_run_revision", "labels": {"service_name": "islandapi"}}}


ENTRIES = [
    # 2026-12-11（日本時間）の書き手 A
    entry("2026-12-11T11:51:00Z", kind="gl-lost", path="/", lite=1, uid=UID_A),
    entry("2026-12-11T11:52:00Z", kind="lite", path="/", lite=2, uid=UID_A),
    entry("2026-12-11T11:53:00Z", kind="error", msg=MSG_A, stack=STACK_A, uid=UID_A),
    # 同じ日の別の人
    entry("2026-12-11T12:00:00Z", kind="render", path="/me/game-v4", part=PART, msg="fake-render-msg-beta",
          uid=UID_B),
    # 日本時間で日をまたぐ（UTC 15:30 は翌日 0:30）・ログインしていない
    entry("2026-12-11T15:30:00Z", kind="rejection", msg="fake-rejection-gamma"),
    # 誰でも送れる道に、名前らしい字
    entry("2026-12-12T01:00:00Z", kind="error", path="/island/fake person name?x", msg="fake-weird-delta"),
    # 印の無い行・知らない種類は数えない
    {"timestamp": "2026-12-12T02:00:00Z", "jsonPayload": {"message": "islandApi failed", "path": "/x"}},
    entry("2026-12-12T02:01:00Z", kind="drop-table"),
]
SECRETS = [UID_A, UID_B, DOC, "fake-secret-message-alpha", "fakeStackFrameAlpha", "fake-board",
           "fake-render-msg-beta", "fake-rejection-gamma", "fake-weird-delta", "fake person name"]


def run(a: dict, uid_map=None) -> dict:
    """道具を1回通して、公開に出たもの（ログ・標準出力）と、絞りと、終了の値を持ち帰る。"""
    filters: list = []
    asked: list = []

    def pull(filt):
        filters.append(filt)
        return iter(ENTRIES)

    def uid_of_note(doc):
        asked.append(doc)
        return (uid_map or {}).get(doc)

    buf = io.StringIO()
    handler = logging.StreamHandler(buf)
    handler.setFormatter(logging.Formatter("%(levelname)s %(message)s"))
    admin_log.addHandler(handler)
    out = io.StringIO()
    old = os.environ.get("GITHUB_ACTIONS")
    os.environ["GITHUB_ACTIONS"] = "true"  # 注記を出させる（公開の場と同じ）
    code = None
    try:
        with redirect_stdout(out):
            try:
                code = cr.main(a, pull=pull, uid_of_note=uid_of_note, now=NOW)
            except SystemExit as e:
                code = e.code
    finally:
        admin_log.removeHandler(handler)
        if old is None:
            os.environ.pop("GITHUB_ACTIONS", None)
        else:
            os.environ["GITHUB_ACTIONS"] = old
    return {"log": buf.getvalue(), "stdout": out.getvalue(), "filters": filters, "asked": asked, "code": code}


def plain_of(r: dict) -> str:
    """公開に出た字のうち、封（暗号文）を除いたもの。"""
    lines = (r["log"] + r["stdout"]).splitlines()
    return "\n".join(x for x in lines if "SEALED-PART" not in x)


def main() -> int:
    print("=== 画面の出来事を読む道具（偽の行） ===")
    priv, pub = keypair()

    # [1] 件数
    r = run({"days": 7, "pubkey": pub})
    text = plain_of(r)
    want = {
        ("2026-12-11", "gl-lost", "/"): 1,
        ("2026-12-11", "lite", "/"): 1,
        ("2026-12-11", "error", "/island/bulgaria"): 1,
        ("2026-12-11", "render", "/me/game-v4"): 1,
        ("2026-12-12", "rejection", "/island/bulgaria"): 1,
        ("2026-12-12", "error", "(形の違う道)"): 1,
    }
    rows = [ln for ln in text.splitlines() if "件" in ln and "版 2026-12-12T23:03" in ln]
    hit = sum(1 for (d, k, p), n in want.items()
              if any(d in ln and f" {k} " in ln and f" {p} " in ln and f"{n:>4}件" in ln for ln in rows))
    ck("[1] 日（日本時間）・種類・道・版ごとの件数が出る（印の無い行・知らない種類は数えない）",
       r["code"] == 0 and hit == len(want) and len(rows) == len(want) and "行 6 件" in text,
       f"code={r['code']} 当たり {hit}/{len(want)} 行 {len(rows)}")

    # [2] 平文が出ない
    leaked = [s for s in SECRETS if s in text]
    ck("[2] 公開のログに uid・字・履歴・板の名前・書類ID が平文で出ない（形の違う道は畳む）",
       not leaked and "(形の違う道)" in text, f"出たもの {leaked}")

    # [3] 封をほどくと中身がある
    try:
        blob = join(r["stdout"].splitlines())
        got = json.loads(gzip.decompress(unseal(unpack(blob), priv)))
        body = json.dumps(got, ensure_ascii=False)
        good = (len(got["rows"]) == 6 and UID_A in body and "fake-secret-message-alpha" in body
                and "fakeStackFrameAlpha" in body and PART in body and got["rows"][0]["ts"] >= got["rows"][-1]["ts"])
        ck("[3] 封をほどくと、字・履歴・板の名前・uid が入っている（新しい順）", good, body[:120])
    except SystemExit as e:
        ck("[3] 封をほどくと、字・履歴・板の名前・uid が入っている（新しい順）", False, f"封が無い: {e}")

    # [4] 付箋の書き手で絞る
    r4 = run({"days": 7, "doc": DOC, "pubkey": pub}, uid_map={DOC: UID_A})
    t4 = plain_of(r4)
    ok_filter = len(r4["filters"]) == 1 and f'jsonPayload.uid="{UID_A}"' in r4["filters"][0]
    blob4 = join(r4["stdout"].splitlines())
    got4 = json.loads(gzip.decompress(unseal(unpack(blob4), priv)))
    uids = {x.get("uid") for x in got4["rows"]}
    ck("[4] 付箋の書類ID で、その書き手の uid の行だけを読む（uid も書類ID も出さない）",
       r4["code"] == 0 and r4["asked"] == [DOC] and ok_filter and "行 3 件" in t4 and uids == {UID_A}
       and not any(s in t4 for s in (UID_A, DOC)),
       f"code={r4['code']} 絞り {ok_filter} uid {uids}")

    # [5] uid の無い付箋
    r5 = run({"days": 7, "doc": DOC}, uid_map={})
    t5 = plain_of(r5)
    ck("[5] 書き手の uid が無い付箋なら、何も読まずに止まる（書類ID は出さない）",
       r5["code"] not in (0, None) and not r5["filters"] and DOC not in t5, f"code={r5['code']}")

    # 形の違う入力は断る（絞りの字に混ぜ物をさせない）
    bad = [run({"kind": 'error" OR x="y'})["code"], run({"doc": 'a" OR b="c'})["code"],
           run({"days": 90})["code"], run({"since": "yesterday", "until": "today"})["code"]]
    ck("[6] 形の違う入力（種類・書類ID・日数・窓）は読む前に断る", all(c == 2 for c in bad), f"{bad}")

    print()
    if FAILED:
        print(f"✕ 通らなかった確かめ {len(FAILED)} 件: {', '.join(FAILED)}")
        return 1
    print(f"○ {len(SEEN)} 件、ぜんぶ通りました")
    return 0


def controls() -> int:
    """対照を子で回す。落ちた確かめが狙った1本ちょうどか。"""
    print("\n=== 対照（守りを外した写しで、狙った1本だけが落ちる） ===")
    bad = 0
    for name, want in (("plain", "[2]"),):
        p = subprocess.run([sys.executable, __file__], env={**os.environ, "BREAK": name},
                           capture_output=True, text=True)
        fell = [ln.split(" ", 4)[3] for ln in p.stdout.splitlines() if ln.startswith("  ✕ ")]
        good = p.returncode == 1 and fell == [want]
        bad += 0 if good else 1
        print(f"  {'○' if good else '✕'} BREAK={name} → 落ちたのは {fell or 'なし'}（{want} のはず。終了 {p.returncode}）")
    return 1 if bad else 0


if __name__ == "__main__":
    code = main()
    if not BREAK:
        code = code or controls()
    sys.exit(code)
