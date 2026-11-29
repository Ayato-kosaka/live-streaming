"""`python/tip_watch.py` の見張り。**偽の札と偽の GitHub だけで回す。**

    python3 python/tip_watch_selftest.py

## 何を守っているか

**島の投げ銭で「払ったのに記録が無い」「記録の額が Stripe と違う」が起きたとき、
人が気づけること**（決定の記録 0023。#1469）。照合（`functions/src/tipReconcile.ts`）は
札を書くだけで、札は誰も見に行かない。issue に映すのがこの係で、
**映らなくなっても赤くならない。** だから両側から当てる。

| | 足 | 黙って効かなくなると |
| --- | --- | --- |
| 1 | 書けなかった・食い違い → 開いて、あやとを呼ぶ | お金の記録の穴に誰も気づかない |
| 2 | 照合が書いた（知らせが届いていない）→ 開く（呼ばない） | アラートが鳴らない晩が続く |
| 3 | 札が古い・無い・見られなかった → 開く | 照合が止まったことに気づかない |
| 4 | 何も無い → 閉じる | issue が背景になる |
| 5 | 札が読めない → 開きも閉じもしない | 読めなかった朝に「直った」と閉じる |
| 6 | 照合した時刻が変わっても本文は同じ | 毎時「編集しました」が積まれる |
| 7 | 本文に名前・uid・チャンネル・額・メッセージ・ID の全部が出ない | 公開の issue に素性が出る |
| 8 | 呼ぶのは変わり目だけ | 毎時メンションが飛ぶ／1通も飛ばない |
| 9 | 「見ているのは〜の支払い」を札の `modes` から組む（本番だけ・テストだけ・両方・前の札・鍵なし） | 鍵が2本の日に「本番の支払い」と書き、テストの見張りが抜けて見える |

## 対照（`BREAK=`）

**足の数だけ用意して、毎回ひとりでに当てる。** 守りを1本ずつ外した自分を子として
起こし、**狙った足だけが落ちる**ことを見る（外したのに落ちない守りは、最初から効いていない）。

終了コード 0=通った / 1=落ちた / 2=確かめられなかった。
"""

import os
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import tip_watch as H  # noqa: E402
from ticket_labels import mention_live  # noqa: E402

BREAK = os.environ.get("BREAK", "")

# **対照：仕込みを先に刺す。** 本物を1つも測る前に、判定の足を折っておく
if BREAK == "money":
    _survey = H.survey
    H.survey = lambda doc, now: {**_survey(doc, now), "ayato": False}
if BREAK == "recovered":
    _survey2 = H.survey

    def _norec(doc, now):
        got = _survey2(doc, now)
        n = {**got["n"], "recovered": 0}
        down = bool(n["unfixable"] or n["mismatched"] or got["why"] or got["stale"])
        return {**got, "n": n, "recovered": [], "down": down}

    H.survey = _norec
if BREAK == "stale":
    H.STALE_HOURS = 10_000
if BREAK == "unknown":
    H.unknown = lambda: H.survey({"ok": True, "checkedAt": datetime.now(
        timezone.utc).isoformat()}, datetime.now(timezone.utc))
if BREAK == "clock":
    _body = H.body
    H.body = lambda a: _body(a) + f"\n照合: {datetime.now(timezone.utc).isoformat()}\n"
if BREAK == "leak":
    H._head = lambda v: str(v or "")       # 頭で切らず、字も選ばずに運ぶ
if BREAK == "ping":
    H.should_ping = lambda action, prev, needs: needs
if BREAK == "modes":
    # #1490 より前の読みかた（`livemode` で本番かテストかを決め打ち）に戻す
    H._modes = lambda doc: ("live",) if doc.get("livemode") is True else ("test",)
if BREAK == "modename":
    H.MODE_NAME = {"live": "テスト", "test": "本番"}

bad = 0
checks = 0
fell = []


def ok(name, good, why=""):
    global bad, checks
    checks += 1
    print(f"  {'ok  ' if good else 'NG  '} {name}" + ("" if good else f" — {why}"))
    if not good:
        bad += 1
        fell.append(name)


class Snap:
    def __init__(self, v):
        self.v = v
        self.exists = v is not None

    def to_dict(self):
        return dict(self.v) if self.v is not None else None


class FakeDb:
    """札1枚だけを持つ偽の Firestore。`boom=True` で読めなくする。"""

    def __init__(self, doc, boom=False):
        self.doc, self.boom = doc, boom

    def collection(self, name):
        assert name == H.HEALTH[0], name
        if self.boom:
            raise RuntimeError("置き場に届かない（偽物）")
        return self

    def document(self, name):
        assert name == H.HEALTH[1], name
        return self

    def get(self):
        return Snap(self.doc)


class FakeGh:
    """`run_watch.Gh` と同じ口を持つ偽物。**1バイトも外に出ない。**"""

    WAIT = H.Gh.WAIT
    STYLE = H.Gh.STYLE

    def __init__(self, issues=None):
        self.issues = issues or []
        self.did = []

    def list_issues(self, label):
        return self.issues

    def create(self, title, text, label):
        self.did.append(("create", text))
        return {"number": 999}

    def patch(self, number, payload):
        self.did.append(("patch", payload))
        return {"number": number}

    def comment(self, number, text):
        self.did.append(("comment", text))
        return {}


NOW = datetime(2026, 11, 28, 12, 0, tzinfo=timezone.utc)


def card(**o):
    """照合の札。**偽の字だけ。** 頭は16字（`cs_live_` と8字）。"""
    base = {"checkedAt": (NOW - timedelta(minutes=20)).isoformat(), "ok": True,
            "why": "", "livemode": True, "modes": ["live"], "windowDays": 7, "sessions": 12,
            "fresh": 0, "recoveredNow": 0, "recoveredCount": 0, "recovered": [],
            "mismatchedCount": 0, "mismatched": [], "unfixableCount": 0,
            "unfixable": []}
    base.update(o)
    return base


# 素性の付いた字。**本文にも出力にも1文字も出てはいけない**
UID = "uid-selftest-zzzz"
NAME = "テスト視聴者さん"
FULL = "cs_live_a1b2c3d4e5f6g7h8i9j0secret"


def watch(doc, issues=None, boom=False, now=NOW):
    a = H.look(FakeDb(doc, boom=boom), now=now)
    g = FakeGh(issues)
    return a, g, H.run(g, a, apply=True)


print("[1] 書けなかった・食い違い → 開いて、あやとを呼ぶ")
money = card(unfixableCount=1, unfixable=[{"id": "cs_live_a1b2c3d4", "what": "write"}],
             mismatchedCount=1,
             mismatched=[{"id": "cs_live_e5f6g7h8", "what": "amount,status"}])
a, g, r = watch(money)
text = g.did[0][1] if g.did and g.did[0][0] == "create" else ""
ok("書けなかった・食い違い → 開いて、あやとを呼ぶ（本文のメンションが飛ぶ形）",
   r["action"] == "create" and a["ayato"] and mention_live(text) and
   "`cs_live_a1b2c3d4…`（書くのがしくじった）" in text and
   "`cs_live_e5f6g7h8…`（額・返金・払い戻し請求の状態）" in text and
   "| 記録に書けなかった | 1 |" in text and "| 食い違い（直していない） | 1 |" in text,
   f"{r['action']} ayato={a['ayato']} live={mention_live(text)}")

print("[2] 照合が書いた（知らせが届いていない）→ 開く（呼ばない）")
a, g, r = watch(card(recoveredCount=2, recovered=["cs_live_k1l2m3n4", "cs_live_o5p6q7r8"]))
text = g.did[0][1] if g.did else ""
ok("照合が書いた → 開く・あやとは呼ばない・届いていない旨と宛先を書く",
   r["action"] == "create" and not a["ayato"] and not mention_live(text) and
   "| 知らせが届かず、照合が書いた | 2 |" in text and H.WEBHOOK in text and
   "アラートにも配信のチャットにも出ていません" in text,
   f"{r['action']} ayato={a['ayato']}")

print("[3] 札が古い・無い・見られなかった → 開く")
seen = []
for name, doc in [("古い", card(checkedAt=(NOW - timedelta(hours=4)).isoformat())),
                  ("無い", None), ("Stripe に届かない", card(ok=False, why="stripe")),
                  ("引き切れない", card(ok=False, why="truncated"))]:
    a, g, r = watch(doc)
    seen.append((name, r["action"], a["ayato"]))
ok("札が古い・無い・Stripe に届かない・引き切れない → どれも開く（呼ばない）",
   all(act == "create" and not ay for _, act, ay in seen), str(seen))

print("[4] 何も無い → 閉じる")
OPEN = [{"number": 7, "state": "open", "body": f"{H.MARK}\n前の本文", "labels": []}]
a, g, r = watch(card(), issues=OPEN)
ok("何も無い・新しい → 開いている1本を自分で閉じる", r["action"] == "close",
   r["action"])

print("[5] 札が読めない → 開きも閉じもしない")
a, g, r = watch(card(), issues=OPEN, boom=True)
ok("札が読めない → 開いている1本を閉じない・1バイトも書かない",
   r["action"] == "noop" and g.did == [] and a["down"] is None, f"{r['action']} {g.did}")

print("[6] 照合した時刻が変わっても本文は同じ")
a1 = H.look(FakeDb(money), now=NOW)
later = dict(money, checkedAt=(NOW - timedelta(minutes=5)).isoformat())
a2 = H.look(FakeDb(later), now=NOW + timedelta(hours=1, minutes=1))
same = H.body(a1)
g = FakeGh([{"number": 7, "state": "open", "body": same, "labels": []}])
r = H.run(g, a2, apply=True)
ok("1時間あとの同じ中身の札 → 本文は同じ・触らない", r["action"] == "noop" and g.did == [],
   r["action"])

print("[7] 本文に素性・額・ID の全部が出ない")
dirty = card(unfixableCount=1,
             unfixable=[{"id": FULL, "what": "write", "uid": UID, "name": NAME}],
             mismatchedCount=1,
             mismatched=[{"id": "cs_live_e5f6g7h8", "what": f"amount,{NAME}",
                          "amount": 1234}],
             recoveredCount=1, recovered=[f"<b>{NAME}</b>"], uid=UID, message=NAME)
text = H.body(H.look(FakeDb(dirty), now=NOW))
leaked = [n for n, x in [("uid", UID), ("名前", NAME), ("額", "1234"),
                         ("ID の全部", FULL)] if x in text]
ok("札に余計な欄が混ざっても、本文に出るのは決めた欄だけ（頭16字・名前の決まった字）",
   not leaked and "`cs_live_a1b2c3d4…`" in text, " / ".join(leaked))

print("[8] 呼ぶのは変わり目だけ")
a = H.look(FakeDb(money), now=NOW)
g = FakeGh([{"number": 7, "state": "open", "body": H.body(H.look(FakeDb(card(
    recoveredCount=1, recovered=["cs_live_k1l2m3n4"])), now=NOW)), "labels": []}])
r1 = H.run(g, a, apply=True)
g2 = FakeGh([{"number": 7, "state": "open", "body": H.body(
    H.look(FakeDb(card(mismatchedCount=1, mismatched=[
        {"id": "cs_live_zzzzzzzz", "what": "amount"}])), now=NOW)), "labels": []}])
r2 = H.run(g2, a, apply=True)
ok("呼ばない本文 → 呼ぶ本文に変わった → コメントで1回鳴らす／もう呼んであれば重ねない",
   r1["action"] == "update" and r1["pinged"] and
   any(k == "comment" and mention_live(t) for k, t in
       [(x[0], x[1] if isinstance(x[1], str) else "") for x in g.did]) and
   r2["action"] == "update" and not r2["pinged"],
   f"{r1['action']}/{r1['pinged']} {r2['action']}/{r2['pinged']}")

print("[9] どちらの支払いを見たかを、札の modes から書く")


def seen_line(**o):
    """札から組んだ本文の「見ているのは〜」の1行（無ければ空）。照合が書いた1件で開いた本文から読む。"""
    doc = card(recoveredCount=1, recovered=["cs_live_k1l2m3n4"], **o)
    text = H.body(H.look(FakeDb(doc), now=NOW))
    return next((ln for ln in text.splitlines() if ln.startswith("見ているのは")), "")


line = seen_line(modes=["live"], livemode=True)
ok("modes が live だけ → 「本番の支払い」（テストと書かない）",
   line == "見ているのは、Session を作ってから 7 日以内の本番の支払い。", line)
line = seen_line(modes=["test"], livemode=False)
ok("modes が test だけ → 「テストの支払い」（本番と書かない）",
   line == "見ているのは、Session を作ってから 7 日以内のテストの支払い。", line)
both = [seen_line(modes=m, livemode=True) for m in
        (["live", "test"], ["test", "live"], ["live", "test", "prod"])]
ok("modes が両方 → 「本番とテストの両方の支払い」（並びが逆でも・知らない字が混ざっても同じ）",
   both == ["見ているのは、Session を作ってから 7 日以内の本番とテストの両方の支払い。"] * 3,
   " / ".join(both))
old = seen_line(livemode=True, modes=None)
old_test = seen_line(livemode=False, modes=None)
nokey = seen_line(livemode=False, modes=[], ok=False, why="no-key")
ok("modes の無い前の札は livemode から読む／鍵が1本も無い札（modes が空）はその行を書かない",
   old.endswith("以内の本番の支払い。") and old_test.endswith("以内のテストの支払い。") and
   nokey == "", f"前の札 {old!r} / {old_test!r} / 鍵なし {nokey!r}")

# ---- 対照 ----------------------------------------------------------------
WANT = {
    "money": ["書けなかった・食い違い → 開いて、あやとを呼ぶ（本文のメンションが飛ぶ形）",
              "呼ばない本文 → 呼ぶ本文に変わった → コメントで1回鳴らす／もう呼んであれば重ねない"],
    "recovered": ["照合が書いた → 開く・あやとは呼ばない・届いていない旨と宛先を書く"],
    "stale": ["札が古い・無い・Stripe に届かない・引き切れない → どれも開く（呼ばない）"],
    "unknown": ["札が読めない → 開いている1本を閉じない・1バイトも書かない"],
    "clock": ["1時間あとの同じ中身の札 → 本文は同じ・触らない"],
    "leak": ["札に余計な欄が混ざっても、本文に出るのは決めた欄だけ（頭16字・名前の決まった字）"],
    # 重ねない守りは、毎時の「変わっていない」回にも効いている
    "ping": ["1時間あとの同じ中身の札 → 本文は同じ・触らない",
             "呼ばない本文 → 呼ぶ本文に変わった → コメントで1回鳴らす／もう呼んであれば重ねない"],
    # 前の読みかた: 鍵が2本でも「本番」、鍵が無くても「テスト」と書く
    "modes": ["modes が両方 → 「本番とテストの両方の支払い」（並びが逆でも・知らない字が混ざっても同じ）",
              "modes の無い前の札は livemode から読む／鍵が1本も無い札（modes が空）はその行を書かない"],
    # 呼び名の取り違え: 本番だけ・テストだけ・両方・前の札のどれでも落ちる
    "modename": ["modes が live だけ → 「本番の支払い」（テストと書かない）",
                 "modes が test だけ → 「テストの支払い」（本番と書かない）",
                 "modes が両方 → 「本番とテストの両方の支払い」（並びが逆でも・知らない字が混ざっても同じ）",
                 "modes の無い前の札は livemode から読む／鍵が1本も無い札（modes が空）はその行を書かない"],
}
if not BREAK and "--no-drill" not in sys.argv:
    print("[対照] 守りを1本ずつ外して、狙った足だけが落ちる")
    for name, want in WANT.items():
        p = subprocess.run([sys.executable, __file__, "--no-drill"], capture_output=True,
                           text=True, env={**os.environ, "BREAK": name}, timeout=60,
                           check=False)
        got = [ln.split("NG   ", 1)[1].split(" — ")[0] for ln in p.stdout.splitlines()
               if ln.startswith("  NG   ")]
        ok(f"BREAK={name} → 落ちるのは狙った {len(want)} 本だけ",
           p.returncode == 1 and sorted(got) == sorted(want),
           f"終了 {p.returncode} / 落ちた {got}" + (p.stderr[-200:] if p.returncode == 2
                                                   else ""))

print()
print(f"見た項目 {checks} / 落ちた {bad}")
if fell:
    print("落ちた足: " + " / ".join(fell))
sys.exit(1 if bad else 0)
