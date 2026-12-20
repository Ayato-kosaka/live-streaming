"""付箋の見回りの道具2本（`sticky_triage.py`・`sticky_reply.py`。決定の記録 0104）を、偽の付箋で確かめる。

    python3 python/admin/sticky_triage_selftest.py
    BREAK=nowait|noid|plain python3 python/admin/sticky_triage_selftest.py   # 守りを1つ外した写し → 1

**Firestore にも口にも1バイトも触らない。** 読む口・書く口・あやとの札を偽物に差し替えて、
道具の `main()` をそのまま通す。付箋の字・名前・uid は全部偽物。鍵はその場で作る使い捨て。

## 確かめるもの

1. waiting  まだの付箋だけを拾う（返事あり・既読・運営者・あやと自身・しまった・伏せた・宛先違いは拾わない）
2. noplain  公開に出るもの（標準出力・注記）に、本文・名乗り・uid が1つも出ない。件数は出る
3. sealed   封を手元の鍵でほどくと、本文・絵の有無・ID が入っていて、9行以内に収まっている
4. many     まだの付箋が多くても封は9行に収まり、続き（`more`・`nextSkip`）が言える
5. reply    封をした返信が、案内鳥の名義（`as: "guide"`）で口に渡り、公開に本文が出ない
6. bind     ある付箋あての封を、別の付箋の ID で流しても書かない
7. nooverwrite  返信のある付箋には、上書きを名指さないかぎり書かない
8. key      封をする鍵が替わっていたら（公開側の指紋が合わない）書かない

## 対照（`BREAK=`。`docs/island-standards.md` §15）

  nowait … 返事のある付箋も拾う写し → [1] だけが落ちる
  noid   … 封の中の ID を見ない写し → [6] だけが落ちる
  plain  … 本文をログに出す写し → [2] だけが落ちる

親は対照を子で回して、**落ちた確かめの名前が狙ったものちょうど**であることまで見る。
"""

import base64
import gzip
import io
import json
import os
import subprocess
import sys
import tempfile
import types
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))
os.environ.setdefault("BQ_PROJECT_ID", "sticky-triage-selftest-touches-nothing")
os.environ["GITHUB_ACTIONS"] = "true"  # 注記（::notice::）も公開の出口として拾う

BREAK = os.environ.get("BREAK", "")
CUTS = {
    "nowait": ("sticky_triage.py", 'and not str(v.get("reply") or "").strip()', ""),
    "noid": ("sticky_reply.py", 'if body.get("id") != note_id:', "if False:"),
    "plain": ("sticky_triage.py", 'log.info("宛先 %s のまだの付箋 %d 件。',
              'log.info("%s", [r["text"] for r in rows]); log.info("宛先 %s のまだの付箋 %d 件。'),
}
if BREAK and BREAK not in CUTS:
    print(f"知らない BREAK: {BREAK}")
    sys.exit(2)


def load(name: str):
    """道具を読み込む。対照のときは1か所だけ外した写しを読む。"""
    path = HERE / f"{name}.py"
    src = path.read_text(encoding="utf-8")
    if BREAK and CUTS[BREAK][0] == path.name:
        _, a, b = CUTS[BREAK]
        if src.count(a) != 1:
            print(f"✕ 対照を当てられない: {path.name} の字が変わった（{a}）")
            sys.exit(2)
        src = src.replace(a, b)
    mod = types.ModuleType(name)
    mod.__file__ = str(path)
    exec(compile(src, str(path), "exec"), mod.__dict__)
    return mod


st = load("sticky_triage")
sr = load("sticky_reply")
from _seal import join, keypair, pack, seal, unpack, unseal  # noqa: E402

FAILED: list = []


def ck(name: str, good: bool, got: str = "") -> None:
    print(f"  {'○' if good else '✕'} {name}" + (f" … {got}" if got and not good else ""))
    if not good:
        FAILED.append(name)


# ---------------------------------------------------------------- 偽の Firestore

class Snap:
    def __init__(self, i, v):
        self.id, self._v, self.exists = i, v, v is not None

    def to_dict(self):
        return dict(self._v) if self._v is not None else None


class Ref:
    def __init__(self, store, i):
        self.store, self.id = store, i

    def get(self):
        return Snap(self.id, self.store.get(self.id))


class Col:
    def __init__(self, store, where=None):
        self.store, self.w = store, where

    def where(self, f, op, v):
        return Col(self.store, (f, v))

    def limit(self, n):
        return self

    def document(self, i):
        return Ref(self.store, i)

    def stream(self):
        for i, v in self.store.items():
            if self.w is None or v.get(self.w[0]) == self.w[1]:
                yield Snap(i, v)


class DB:
    def __init__(self):
        self.cols = {"islandUsers": {"uidFakeBoss": {"admin": True}}, "islandNotes": {}}

    def collection(self, name):
        return Col(self.cols.setdefault(name, {}))


SECRET_TEXT = "偽の本文-ここが壊れていますalpha"
SECRET_BY = "偽の名乗りbeta"
SECRET_UID = "uidFakeViewerGamma0001"


def notes() -> dict:
    base = {"theme": "game", "text": SECRET_TEXT, "by": SECRET_BY, "uid": SECRET_UID, "hearts": 0,
            "createdAt": 1_766_000_000_000}
    return {
        "nWait1": dict(base, pic={"url": "https://example.invalid/a.jpg", "thumb": "t"}),
        "nWait2": dict(base, createdAt=1_766_000_100_000),
        "nReplied": dict(base, reply="ありがとう"),
        "nSeen": dict(base, seen=True),
        "nOwner": dict(base, byOwner=True),
        "nSelf": dict(base, uid="uidFakeBoss"),
        "nArch": dict(base, archived=True),
        "nHidden": dict(base, hidden=True),
        "nOther": dict(base, theme="island"),
    }


def run_tool(mod, a: dict, db: DB) -> tuple:
    """道具の main() を1回。(公開に出た字, 終了コード)"""
    os.environ["ARGS"] = json.dumps(a, ensure_ascii=False)
    mod.db = lambda: db
    mod.readonly = lambda c: c
    out, err = io.StringIO(), io.StringIO()
    code = 0
    import logging
    h = logging.StreamHandler(err)
    lg = logging.getLogger()
    lg.addHandler(h)
    try:
        with redirect_stdout(out), redirect_stderr(err):
            mod.main()
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 1
        err.write(str(e.code))
    finally:
        lg.removeHandler(h)
    return out.getvalue() + err.getvalue(), code


def notices(text: str) -> list:
    return [ln[len("::notice::"):] for ln in text.splitlines() if ln.startswith("::notice::")]


pem, pub = keypair()

# ---------------------------------------------------------------- 1〜3 読む道
print("## 読む道（sticky_triage）")
db = DB()
db.cols["islandNotes"] = notes()
public, code = run_tool(st, {"pubkey": pub, "theme": "game"}, db)
got = json.loads(gzip.decompress(unseal(unpack(join(notices(public))), pem)))
ids = [r["id"] for r in got["rows"]]
ck("1 waiting: まだの2枚だけを、新しい順に拾う", ids == ["nWait2", "nWait1"], str(ids))
leak = [s for s in (SECRET_TEXT, SECRET_BY, SECRET_UID, "example.invalid") if s in public]
ck("2 noplain: 公開に本文・名乗り・uid・絵の場所が出ない（件数は出る）",
   code == 0 and not leak and "まだの付箋 " in public, f"code={code} leak={leak}")
r1 = next((r for r in got["rows"] if r["id"] == "nWait1"), {})
lines = [n for n in notices(public) if n.startswith("SEALED-PART")]
ck("3 sealed: 封の中に本文・名乗り・絵の有無があり、9行以内",
   r1.get("text") == SECRET_TEXT and r1.get("by") == SECRET_BY and r1.get("pic") is True and len(lines) <= 9,
   f"{len(lines)}行 {list(r1)}")

db = DB()
db.cols["islandNotes"] = {f"n{i:03d}": dict(notes()["nWait2"], text=os.urandom(600).hex(), createdAt=1_766_000_000_000 + i)
                          for i in range(40)}
public, code = run_tool(st, {"pubkey": pub, "theme": "game"}, db)
lines = [n for n in notices(public) if n.startswith("SEALED-PART")]
ok4 = False
if code == 0 and lines:
    g = json.loads(gzip.decompress(unseal(unpack(join(notices(public))), pem)))
    ok4 = g["total"] == 40 and g["more"] is True and g["nextSkip"] == len(g["rows"]) > 0 and len(lines) <= 9
ck("4 many: 多くても封は9行に収まり、続きが言える", ok4, f"code={code} {len(lines)}行")

# ---------------------------------------------------------------- 5〜8 返す道
print("## 返す道（sticky_reply）")
tmp = tempfile.mkdtemp()
sa_pem, sa_pub = keypair()
cred = os.path.join(tmp, "sa.json")
with open(cred, "w", encoding="utf8") as f:
    json.dump({"type": "service_account", "private_key": sa_pem.decode()}, f)
os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = cred
keyfile = os.path.join(tmp, "key.txt")
with open(keyfile, "w", encoding="utf8") as f:
    f.write("# 試しの鍵\n" + sa_pub + "\n")
sr.KEY_FILE = keyfile
sr.read_key_file.__defaults__ = (keyfile,)
CALLS: list = []


def fake_call(method, path, token, body=None):
    CALLS.append((method, path, body))
    nid = path.split("/")[2]
    v = DBR.cols["islandNotes"][nid]
    if path.endswith("/reply"):
        v["reply"], v["replyAs"] = body["text"], body.get("as")
        return {"reply": body["text"], "replyAs": body.get("as")}
    if path.endswith("/archive"):
        v["archived"] = True
        return {"archived": True}
    return {}


sr.call = fake_call
sr.owner_token = lambda client: "fake-token"
REPLY = "直しました。また遊んでくださいね。偽の返信delta"


def letter(nid, text=REPLY, key=sa_pub):
    return pack(seal(json.dumps({"id": nid, "text": text}, ensure_ascii=False).encode(), key))


DBR = DB()
DBR.cols["islandNotes"] = notes()
public, code = run_tool(sr, {"id": "nWait1", "sealed": letter("nWait1")}, DBR)
v = DBR.cols["islandNotes"]["nWait1"]
ck("5 reply: 案内鳥の名義で口に渡り、公開に本文が出ない",
   code == 0 and v.get("reply") == REPLY and CALLS and CALLS[-1][2].get("as") == "guide"
   and REPLY not in public and any(" ok" in n for n in notices(public)),
   f"code={code} calls={len(CALLS)}")

CALLS.clear()
public, code = run_tool(sr, {"id": "nWait2", "sealed": letter("nWait1")}, DBR)
ck("6 bind: 別の付箋あての封では書かない", code != 0 and not CALLS and "reply" not in DBR.cols["islandNotes"]["nWait2"],
   f"code={code} calls={len(CALLS)}")

CALLS.clear()
public, code = run_tool(sr, {"id": "nReplied", "sealed": letter("nReplied")}, DBR)
ck("7 nooverwrite: 返信のある付箋には書かない", code != 0 and not CALLS
   and DBR.cols["islandNotes"]["nReplied"]["reply"] == "ありがとう", f"code={code}")

CALLS.clear()
other_pem, other_pub = keypair()
with open(keyfile, "w", encoding="utf8") as f:
    f.write(other_pub + "\n")
public, code = run_tool(sr, {"id": "nWait2", "sealed": letter("nWait2", key=other_pub)}, DBR)
ck("8 key: 鍵が替わっていたら書かない", code != 0 and not CALLS, f"code={code}")

# ---------------------------------------------------------------- 対照
if not BREAK:
    print("## 対照")
    want = {"nowait": ["1 waiting"], "noid": ["6 bind"], "plain": ["2 noplain"]}
    for name, legs in want.items():
        r = subprocess.run([sys.executable, __file__], env={**os.environ, "BREAK": name},
                           capture_output=True, text=True)
        red = [ln.split("✕ ")[1].split(":")[0] for ln in r.stdout.splitlines() if ln.strip().startswith("✕ ")]
        ck(f"対照 BREAK={name} は {legs} だけが落ちる", r.returncode == 1 and red == legs, f"rc={r.returncode} {red}")

print(f"\n落ちた {len(FAILED)}: {FAILED}" if FAILED else "\nぜんぶ通った")
sys.exit(1 if FAILED else 0)
