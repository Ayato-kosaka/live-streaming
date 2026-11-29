"""`users_google_name.py` を**偽の Firestore** で動かして確かめる。

    python3 python/admin/users_google_name_selftest.py

本番にも資格情報にも触らない。偽の書類はぜんぶこしらえもの。

## 何を見るか

| | 見ること |
| --- | --- |
| 1 | 空回し（既定）は**1バイトも書かない** |
| 2 | チャンネルの無い人の `name`（Google の表示名の残り）は消える。チャンネルとハンドルが在る人の違う `name` はハンドルになる。確かめられない名前は、頼まれたときだけ消える |
| 3 | ログインして貼った付箋の `by` は、いまの島の名前（無ければ「名無しさん」）になる。ログインせずに貼った付箋は触らない |
| 4 | 直したあと数え直して残り 0。**ログに名前・uid・書類ID・メールが1文字も出ない** |

## 対照（`docs/island-standards.md` §15）

守っているのが「抜く」なので、壊れていても**書かないだけ**で静かに通る形になりうる。
だから最後に、わざと緩めた道具で 2・4 を回し直して、落ちることを見る。

| | 緩めるもの | 落ちてほしい確かめ |
| --- | --- | --- |
| a | チャンネルの無い人の名前を「そのまま」にする | 2（Google の表示名が残る） |
| b | 数えを出す行に、名前をそのまま混ぜる | 4（ログに名前が出る） |

終了コード 0=通った / 1=落ちた / 2=数えるものが無い。
"""

import io
import logging
import os
import sys

# `_fs` が読む `config.py` は BQ_PROJECT_ID が無いと読み込めない。偽の値を置く
# （この確かめは BigQuery にも Firestore にも1度も触らない）
os.environ.setdefault("BQ_PROJECT_ID", "users-google-name-selftest")

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.dirname(HERE))

import users_google_name as m  # noqa: E402
from _fake_fs import cid  # noqa: E402

DELETE = object()

# Google アカウントの表示名とメール（こしらえもの）。**これがどこかに残ったら負け**
GOOGLE_A = "山田 花子にせもの"
GOOGLE_B = "Fake Person Selftest"
EMAIL = "fake.person+selftest@example.com"
HANDLE_B = "@fake-handle-b"
HANDLE_C = "@fake-handle-c"
TITLE_D = "にせもののチャンネル"
UNSURE_E = "どちらか分からない名前"
CID_B, CID_C, CID_D, CID_E = cid("b"), cid("c"), cid("d"), cid("e")
UIDS = ["fakeUidA000000000000000001", "fakeUidB000000000000000002",
        "fakeUidC000000000000000003", "fakeUidD000000000000000004",
        "fakeUidE000000000000000005", "fakeUidF000000000000000006"]


def fresh() -> dict:
    """偽の本番。人6人・付箋6枚。"""
    a, b, c, d, e, f = UIDS
    return {
        "islandUsers": {
            # チャンネルが無いのに名前（Google の表示名の残り）
            a: {"name": GOOGLE_A, "showName": False, "lastSeenAt": 1},
            # チャンネルとハンドルが在るのに、名前が Google の表示名
            b: {"name": GOOGLE_B, "handle": HANDLE_B, "channelId": CID_B},
            # 正しい形
            c: {"name": HANDLE_C, "handle": HANDLE_C, "channelId": CID_C},
            # ハンドルは無いが、名前がチャンネル名と合う
            d: {"name": TITLE_D, "channelId": CID_D},
            # ハンドルが無く、チャンネル名とも合わない（確かめられない）
            e: {"name": UNSURE_E, "channelId": CID_E},
            # 名前の無い人
            f: {"lastSeenAt": 2},
        },
        "islandChannels": {CID_D: {"name": TITLE_D}, CID_E: {"name": "別の名前"}},
        "islandNotes": {
            "noteA": {"uid": a, "by": GOOGLE_A, "text": "本文"},
            "noteB": {"uid": b, "by": GOOGLE_B, "text": "本文"},
            "noteC": {"uid": c, "by": HANDLE_C, "text": "本文"},
            "noteD": {"uid": d, "by": TITLE_D, "text": "本文"},
            "noteGone": {"uid": "fakeUidGone00000000000000", "by": "x", "text": "本文"},
            "noteAnon": {"uid": None, "by": "ログインせずに名乗った名前", "text": "本文"},
        },
    }


class Snap:
    def __init__(self, store, col, doc_id, fields=None):
        self.id = doc_id
        v = store.data.get(col, {}).get(doc_id)
        self.exists = v is not None
        if v is not None and fields is not None:
            v = {k: x for k, x in v.items() if k in fields}
        self._v = v
        self.reference = Ref(store, col, doc_id)

    def to_dict(self):
        return dict(self._v) if self._v is not None else None


class Ref:
    def __init__(self, store, col, doc_id):
        self._store, self._col, self.id = store, col, doc_id

    def get(self):
        return Snap(self._store, self._col, self.id)


class Col:
    def __init__(self, store, name):
        self._store, self._name, self._fields = store, name, None

    def select(self, fields):
        self._fields = list(fields)
        return self

    def stream(self):
        return [Snap(self._store, self._name, k, self._fields)
                for k in list(self._store.data.get(self._name, {}))]

    def document(self, doc_id):
        return Ref(self._store, self._name, doc_id)


class Batch:
    def __init__(self, store):
        self._store, self._ops = store, []

    def update(self, ref, patch):
        self._ops.append((ref, dict(patch)))

    def commit(self):
        for ref, patch in self._ops:
            self._store.writes.append((ref._col, ref.id, patch))
            doc = self._store.data[ref._col][ref.id]
            for k, v in patch.items():
                if v is DELETE:
                    doc.pop(k, None)
                else:
                    doc[k] = v


class Db:
    def __init__(self, data):
        self.data, self.writes = data, []

    def collection(self, name):
        return Col(self, name)

    def batch(self):
        return Batch(self)


class Catch(logging.Handler):
    def __init__(self):
        super().__init__()
        self.buf = io.StringIO()

    def emit(self, record):
        self.buf.write(record.getMessage() + "\n")


def go(mod, apply: bool, drop_unsure: bool = False):
    """1回まわす。**出た字も返す。**"""
    client = Db(fresh())
    h = Catch()
    mod.log.addHandler(h)
    old = mod.log.propagate
    mod.log.propagate = False
    try:
        try:
            mod.run(client, apply, drop_unsure, DELETE)
            code = 0
        except SystemExit as e:
            code = e.code
    finally:
        mod.log.removeHandler(h)
        mod.log.propagate = old
    return client, h.buf.getvalue(), code


FAILED = []
SEEN = []


def ck(label: str, good: bool, why: str = "") -> bool:
    SEEN.append(label)
    print(f"  {'○' if good else '✕'} {label}{'' if good else ' — ' + why}")
    if not good:
        FAILED.append(label)
    return good


# 字で残っていてはいけないもの（名前・uid・書類ID・メール）
SECRET = [GOOGLE_A, GOOGLE_B, UNSURE_E, TITLE_D, HANDLE_B, HANDLE_C, EMAIL,
          *UIDS, "noteA", "noteB", "noteGone"]


def leaks(text: str) -> int:
    return sum(1 for s in SECRET if s in text)


def check_dry(mod) -> None:
    client, out, code = go(mod, apply=False)
    ck("1. 空回しは1バイトも書かない", client.writes == [] and code == 0,
       f"書いた {len(client.writes)} 件 / 終了 {code}")


def check_apply(mod, quiet: bool = False) -> bool:
    """2〜4。**対照もここを通す**（確かめを2つに割らない）。"""
    a, b, c, d, e, _ = UIDS
    client, out, code = go(mod, apply=True)
    u = client.data["islandUsers"]
    n = client.data["islandNotes"]
    # 対照のときは印字せず、**同じ確かめの答えだけ**を返す
    say = (lambda label, good, why="": good) if quiet else ck
    oks = [
        say("2. チャンネルの無い人の名前（Google の表示名の残り）が消える",
            "name" not in u[a], "残っている"),
        say("2. ハンドルの在る人の違う名前は、ハンドルになる",
            u[b].get("name") == HANDLE_B, "ハンドルになっていない"),
        say("2. 正しい形・チャンネル名と合う名前は触らない",
            u[c]["name"] == HANDLE_C and u[d]["name"] == TITLE_D),
        say("2. 確かめられない名前は、頼まれなければ消さない",
            u[e].get("name") == UNSURE_E),
        say("2. 名前のほかの欄は触らない",
            u[a].get("lastSeenAt") == 1 and u[a].get("showName") is False),
        say("3. 付箋の書き手が、いまの島の名前になる（無ければ名無しさん）",
            n["noteA"]["by"] == m.NO_NAME and n["noteB"]["by"] == HANDLE_B),
        say("3. いまの島の名前と同じ付箋・書き手の書類が無い付箋・ログインせずに貼った付箋は触らない",
            n["noteC"]["by"] == HANDLE_C and n["noteD"]["by"] == TITLE_D
            and n["noteGone"]["by"] == "x"
            and n["noteAnon"]["by"] == "ログインせずに名乗った名前"),
        say("3. 付箋の本文は触らない",
            all(v["text"] == "本文" for v in n.values())),
        say("4. 直したあと数え直して、残り 0（終了 0）", code == 0, f"終了 {code}"),
        say("4. 書いたのは、人2人と付箋2枚だけ", len(client.writes) == 4,
            f"{len(client.writes)} 件"),
        say("4. ログに名前・uid・書類ID・メールが出ない", leaks(out) == 0,
            f"{leaks(out)} 種類出ている"),
        say("4. ログに件数は出る（黙っていない）", "2 枚" in out or "2 人" in out
            or "人 2" in out, "件数が無い"),
    ]
    good = all(oks)
    if not quiet:
        # Google の表示名が、どの書類のどの欄にも残っていない
        flat = repr(client.data["islandUsers"]) + repr(client.data["islandNotes"])
        ck("4. Google の表示名が、どの書類にも残っていない",
           GOOGLE_A not in flat and GOOGLE_B not in flat)
    return good


def check_unsure(mod) -> None:
    client, out, code = go(mod, apply=True, drop_unsure=True)
    e = UIDS[4]
    ck("2. 頼まれたときだけ、確かめられない名前も消す",
       "name" not in client.data["islandUsers"][e] and code == 0)


def control() -> None:
    print("\n[対照] わざと緩めた道具で回し直す")

    # a. チャンネルの無い人の名前を「そのまま」にする
    real = m.classify

    def loose(client, users):
        got = real(client, users)
        return {u: (("keep", users[u]) if k == "drop" else (k, v))
                for u, (k, v) in got.items()}

    m.classify = loose
    try:
        bad = check_apply(m, quiet=True)
    finally:
        m.classify = real
    ck("a. 残りの名前を見逃す道具は、2 で落ちる", not bad)

    # b. 数えを出す行に、名前をそのまま混ぜる
    real_report = m.report

    def chatty(head, n):
        real_report(head, n)
        m.log.info("  %s", GOOGLE_A)

    m.report = chatty
    try:
        bad = check_apply(m, quiet=True)
    finally:
        m.report = real_report
    ck("b. 名前をログに出す道具は、4 で落ちる", not bad)

    # 戻せていること（戻し忘れると、次から緩めた道具を見て通る）
    ck("戻したあとは、また通る", check_apply(m, quiet=True))


def main() -> int:
    print("=== users_google_name を偽の Firestore で回す ===")
    check_dry(m)
    check_apply(m)
    check_unsure(m)
    control()
    if not SEEN:
        print("数えるものがありませんでした")
        return 2
    if FAILED:
        print(f"\n✕ 落ちた {len(FAILED)} 件")
        return 1
    print(f"\n○ {len(SEEN)} 件ぜんぶ通りました")
    return 0


if __name__ == "__main__":
    sys.exit(main())
