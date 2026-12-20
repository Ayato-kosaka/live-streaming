"""`oauth_demo_flow` の付け外し（custom claim `tipTest`）を、偽の Auth で確かめる（#147）。

    python3 python/admin/oauth_demo_flow_selftest.py

**本番にもネットにも出ない。** 資格情報も要らない。

| | 仕込み | 欲しい答え |
| --- | --- | --- |
| 1 | ほかの claim を持つ人に on → off | on で印が立ち、off で**元の辞書と1字違わない**ものに戻る |
| 2 | 印の無い人に off | 書かない（書く回数 0） |
| 3 | 2人のうち1人が読めない | **誰にも書かない**（読みを全部済ませてから書く） |
| 4 | 結んだログインが0件 | 止まる |
| 5 | 案内鳥のチャット | SQL がチャンネル ID で絞っている（名前で引かない） |
| 6 | **対照**: 外すときにほかの欄も落とす写し | 1 が落ちる（見張りが寝ていないこと） |
"""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ.setdefault("BQ_PROJECT_ID", "oauth-demo-flow-selftest")

import oauth_demo_flow as flow  # noqa: E402

FAILED: list = []


def ok(name: str, cond: bool, got="") -> None:
    print(f"    {'○' if cond else '✕'} {name}{': ' + str(got) if got != '' else ''}")
    if not cond:
        FAILED.append(name)


class FakeAuth:
    """uid → claim の辞書。読めない uid を持てる。"""

    def __init__(self, data: dict, broken=()):
        self.data = {k: dict(v) for k, v in data.items()}
        self.broken = set(broken)
        self.writes = []

    def claims(self, uid):
        if uid in self.broken:
            raise flow.Stop("accounts:lookup が 500")
        return dict(self.data.get(uid, {}))

    def set_claims(self, uid, claims):
        self.writes.append(uid)
        self.data[uid] = dict(claims)


def case_roundtrip(with_claim=flow.with_claim) -> bool:
    print("1. ほかの claim を持つ人に on → off")
    orig = {"admin": False, "beta": "x"}
    auth = FakeAuth({"u1": orig})
    keep = flow.with_claim
    flow.with_claim = with_claim
    try:
        got = flow.flip(auth, ["u1"], True)
        on_ok = got == [("u1", False, True)] and auth.data["u1"].get("tipTest") is True
        flow.flip(auth, ["u1"], False)
    finally:
        flow.with_claim = keep
    back = auth.data["u1"] == orig
    ok("on で印が立つ", on_ok, got)
    ok("off で元の辞書に戻る", back, auth.data["u1"])
    return on_ok and back


def case_noop():
    print("2. 印の無い人に off")
    auth = FakeAuth({"u1": {}})
    got = flow.flip(auth, ["u1"], False)
    ok("書かない", auth.writes == [], auth.writes)
    ok("前も後も印なし", got == [("u1", False, False)], got)


def case_partial():
    print("3. 2人のうち1人が読めない")
    auth = FakeAuth({"u1": {}, "u2": {}}, broken={"u2"})
    try:
        flow.flip(auth, ["u1", "u2"], True)
        stopped = False
    except flow.Stop:
        stopped = True
    ok("止まる", stopped)
    ok("誰にも書かない", auth.writes == [], auth.writes)


def case_empty():
    print("4. 結んだログインが0件")
    try:
        flow.flip(FakeAuth({}), [], True)
        stopped = False
    except flow.Stop:
        stopped = True
    ok("止まる", stopped)


def case_chat_sql():
    print("5. 案内鳥のチャット")
    sql = flow.chat_sql()
    ok("author_channel_id で絞る", "author_channel_id = @cid" in sql)
    ok("名前で引かない", "author_name" not in sql)


def case_control():
    print("6. 対照: 外すときにほかの欄も落とす写し")

    def sloppy(claims, on):
        return {flow.CLAIM: True} if on else {}

    n = len(FAILED)
    caught = not case_roundtrip(with_claim=sloppy)
    # 対照の中の ✕ は見張りが起きている証拠なので、数えない（対照より前の ✕ は残す）
    del FAILED[n:]
    ok("対照で 1 が落ちる", caught)


def main() -> int:
    case_roundtrip()
    case_noop()
    case_partial()
    case_empty()
    case_chat_sql()
    case_control()
    print()
    if FAILED:
        print(f"✕ {len(FAILED)} 件: {FAILED}")
        return 1
    print("○ oauth_demo_flow: 付け外しは元に戻る・読めなければ書かない")
    return 0


if __name__ == "__main__":
    sys.exit(main())
