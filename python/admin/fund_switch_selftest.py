"""偽の Firestore と**机の口のそっくりさん**で、`fund_switch` を動かして確かめる。

    python3 python/admin/fund_switch_selftest.py

**本番には1バイトも出ない。ネットにも出ない。** Firestore も資格情報も要らない。

## 口のそっくりさん

`FakeApi` は `functions/src/fundDesk.ts` と同じ順で動く。ここを親切に作ると、
本物では 0 にならないものが手元では 0 になり、いちばん大事な足が緑で通る。

- 書いたあとの焼き直しは、**スパチャと支出を台帳から数え直し、島の投げ銭は
  前の焼き直しの値を残す**（`rebake` は `fund.box` に `merge` で書く）
- 目標を作ると、開いている目標を `to = 前日` で閉じる
- 配信の豚の額は `起点 + スパチャの半分 + 島の投げ銭 + Doneru`

## 見るもの

1. 下見が口を1回も叩かず、台帳も1文字も変わらない
2. apply が支出 → 目標の順に叩き、配信の豚が「0円 / 80,000円 / 名前」になる
3. **焼き直しのあとに台帳へスパチャが入っていても、0 になる**（対照つき:
   豚の額をそのまま引くと 0 にならないことを、同じ仕込みで落として見る）
4. 守り3つ（いまの目標の開始日・切り替え済み・額が読めない）で書かない
5. 二度流しで二重に引かない（目標まで書けたあと／支出だけ書けて落ちたあと）
6. 島の投げ銭の焼き直しが古いときは書かない
7. 書いたあとに額が動いたら赤
8. 視聴者さんの名前と本文を読みに行かない・出さない
"""

import copy
import io
import logging
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# 見張りは CI（GitHub Actions）でも走る。注記を出すと PR の確認に紛れるので外す
os.environ.pop("GITHUB_ACTIONS", None)
os.environ.setdefault("BQ_PROJECT_ID", "fund-switch-selftest")

import fund_switch as fs  # noqa: E402
from _fs import ReadOnly, log, readonly  # noqa: E402

fb = fs.fb

BUF = io.StringIO()
_h = logging.StreamHandler(BUF)
_h.setFormatter(logging.Formatter("%(levelname)s %(message)s"))
log.addHandler(_h)

FAILED: list[str] = []

# **本物の名前も本文も使わない。** 読まれたら見分けられる字にしてある
WHO = "偽のなまえ"
TEXT = "偽の本文"

BASE = {"from": "2027-01-01", "label": "つぎの旅", "yen": 80000, "spend_day": "2026-12-31"}
CUR = "いまの旅"
PREV = "まえの旅"
PREV_TITLE = f"{PREV}（目標の切り替え）"


# ---------------------------------------------------------------- 偽の Firestore


class Snap:
    def __init__(self, doc_id, v):
        self.id = doc_id
        self.exists = v is not None
        self._v = v

    def to_dict(self):
        return dict(self._v) if self._v is not None else None


class Query:
    def __init__(self, store, name, fields=None):
        self._s = store
        self._n = name
        self._f = fields

    def select(self, fields):
        self._s.selected.append((self._n, tuple(fields)))
        return Query(self._s, self._n, list(fields))

    def stream(self):
        if self._f is None:
            self._s.selected.append((self._n, ("*",)))
        for k, v in list(self._s.data.get(self._n, {}).items()):
            yield Snap(k, {f: v[f] for f in self._f if f in v} if self._f is not None else dict(v))


class Client:
    def __init__(self, store):
        self._s = store

    def collection(self, name):
        return Query(self._s, name)


class Store:
    def __init__(self):
        self.data = {}
        self.selected = []
        self.box = {}
        self.doneru = 0
        self.posts = []


def store_of() -> Store:
    """仕込み。焼き直しは台帳と同じところまで追いついている。"""
    s = Store()
    chats = [1000, 501, 3000, 777, 120]
    s.data[fb.C_SUPERCHAT] = {f"c{i}": {"yen": y, "who": WHO, "text": TEXT}
                              for i, y in enumerate(chats)}
    s.data[fb.C_ISLAND] = {
        "t1": {"livemode": True, "status": "paid", "amount": 1500, "currency": "JPY",
               "who": WHO, "message": TEXT},
        # テストの支払い・返金は数えない
        "t2": {"livemode": False, "status": "paid", "amount": 9999, "currency": "JPY"},
        "t3": {"livemode": True, "status": "refunded", "amount": 700, "currency": "JPY"},
    }
    spends = [("2026-08-02", "宿代", 4000), ("2026-10-31", PREV_TITLE, 61234),
              ("2026-11-20", "バス代", 2500)]
    s.data[fb.C_SPEND] = {fb.spend_id(d, t, y): {"day": d, "title": t, "yen": y}
                          for d, t, y in spends}
    s.data[fb.C_GOAL] = {
        "2026-08-01": {"from": "2026-08-01", "to": "2026-10-31", "label": PREV, "yen": 50000},
        "2026-11-01": {"from": "2026-11-01", "to": None, "label": CUR, "yen": 100000},
    }
    s.doneru = 143210
    api = FakeApi(s)
    api.rebake()
    s.box["island"] = 1500  # 毎晩の焼き直しが置いた値
    return s


# ---------------------------------------------------------------- 机の口のそっくりさん


class FakeApi:
    def __init__(self, store, piggy_off=0, piggy_dead=False, fail_goal=0, on_spend=None):
        self.s = store
        self.piggy_off = piggy_off
        self.piggy_dead = piggy_dead
        self.fail_goal = fail_goal
        self.on_spend = on_spend

    def rebake(self):
        """`fundDesk.ts` の `rebake`。**島の投げ銭は残す**（merge）。"""
        full = sum(v["yen"] for v in self.s.data[fb.C_SUPERCHAT].values())
        spend = sum(v["yen"] for v in self.s.data[fb.C_SPEND].values())
        goals = self.s.data[fb.C_GOAL]
        top = goals[max(goals)] if goals else None
        self.s.box = {**self.s.box, "superchat": full // 2, "superchatFull": full,
                      "spend": spend, "start": -spend,
                      "goal": dict(top) if top and not top.get("to") else None}
        return dict(self.s.box)

    def _total(self):
        b = self.s.box
        if self.s.doneru is None:
            return None
        return b["start"] + b["superchat"] + (b.get("island") or 0) + self.s.doneru

    def desk(self):
        goals = sorted(({"id": k, **v} for k, v in self.s.data[fb.C_GOAL].items()),
                       key=lambda g: g["from"], reverse=True)
        return {"box": dict(self.s.box), "doneru": self.s.doneru, "total": self._total(),
                "goals": goals}

    def piggy(self):
        t = self._total()
        if self.piggy_dead or t is None:
            return None
        g = self.s.box.get("goal") or {}
        return {"currentAmount": t + self.piggy_off, "targetAmount": g.get("yen") or 0,
                "label": g.get("label") or ""}

    def spend(self, body):
        self.s.posts.append(("spend", dict(body)))
        assert fs.is_day(body["day"]) and fs.text_ok(body["title"], fs.TITLE_MAX)
        assert fs.yen_ok(body["yen"])
        sid = fb.spend_id(body["day"], body["title"], body["yen"])
        had = sid in self.s.data[fb.C_SPEND]
        self.s.data[fb.C_SPEND][sid] = dict(body)
        box = self.rebake()
        if self.on_spend:
            self.on_spend(self.s)
        return {"spend": {"id": sid, **body}, "already": had, "box": box}

    def goal(self, body):
        self.s.posts.append(("goal", dict(body)))
        if self.fail_goal:
            self.fail_goal -= 1
            raise SystemExit("POST /fund/goals が 502 で返りました（本文 0 バイト）")
        goals = self.s.data[fb.C_GOAL]
        f = body["from"]
        had = f in goals
        opened = [k for k, v in goals.items() if not v.get("to") and k != f]
        for k in opened:
            goals[k] = {**goals[k], "to": fs.day_before(f)}
        goals[f] = {**goals.get(f, {}), "from": f, "label": body["label"], "yen": body["yen"]}
        goals[f].setdefault("to", None)
        return {"goal": dict(goals[f]), "closed": len(opened), "already": had,
                "box": self.rebake()}


# ---------------------------------------------------------------- 回す


def go(store, a, api=None):
    """1回流す。(終了コード, 出力)。SystemExit（口が落ちた）は 1 として受ける。"""
    BUF.seek(0)
    BUF.truncate()
    api = api or FakeApi(store)
    try:
        rc = fs.run(readonly(Client(store)), api, a)
    except SystemExit:
        rc = 1
    return rc, BUF.getvalue()


def check(name: str, ok: bool, detail: str = "") -> None:
    print(f"  {'○' if ok else '✕'} {name}{('  ' + detail) if detail and not ok else ''}")
    if not ok:
        FAILED.append(name)


def piggy_of(store):
    return FakeApi(store).piggy()


def spend_sum(store):
    return sum(v["yen"] for v in store.data[fb.C_SPEND].values())


def case_preview():
    print("[1] 下見")
    s = store_of()
    before = copy.deepcopy(s.data), copy.deepcopy(s.box)
    shown = piggy_of(s)["currentAmount"]
    rc, out = go(s, dict(BASE))
    check("終了コード 0", rc == 0, f"rc={rc}")
    check("口を1回も叩かない", s.posts == [], str(s.posts))
    check("台帳も焼き直しも1文字も変わらない", (s.data, s.box) == before)
    for word in (f"いまの目標: 「{CUR}」 目標 100,000円 / 2026-11-01 から",
                 f"いまの額: 配信の豚 {shown:,}円",
                 f"書く支出: 2026-12-31 「{CUR}（目標の切り替え）」 {shown:,}円",
                 "新しい目標: 「つぎの旅」 80,000円 / 2027-01-01 から（いまの目標は 2026-12-31 で閉じる）",
                 f"前の切り替え: 「{PREV}」（2026-08-01〜2026-10-31）→ 支出 2026-10-31 「{PREV_TITLE}」",
                 "判定: 書けます（下見なので書きません）"):
        check(f"出る: {word[:40]}…", word in out, out)


def case_apply():
    print("[2] apply（支出 → 目標）と二度流し")
    s = store_of()
    shown = piggy_of(s)["currentAmount"]
    rc, out = go(s, {**BASE, "apply": True})
    check("終了コード 0", rc == 0, out)
    check("支出 → 目標の順に1回ずつ", [k for k, _ in s.posts] == ["spend", "goal"], str(s.posts))
    sp = s.posts[0][1] if s.posts else {}
    check("支出の額は配信の豚の額そのもの（焼き直しが追いついているとき）", sp.get("yen") == shown)
    check("支出の題は前の切り替えに合わせる", sp.get("title") == f"{CUR}（目標の切り替え）", str(sp))
    p = piggy_of(s)
    check("配信の豚が 0円 / 80,000円 / つぎの旅",
          p == {"currentAmount": 0, "targetAmount": 80000, "label": "つぎの旅"}, str(p))
    check("前の目標は 2026-12-31 で閉じる", s.data[fb.C_GOAL]["2026-11-01"]["to"] == "2026-12-31")
    total = spend_sum(s)
    posts = list(s.posts)
    rc2, out2 = go(s, {**BASE, "apply": True})
    check("二度流し: 終了コード 0（切り替え済みは失敗ではない）", rc2 == 0, out2)
    check("二度流し: 口を叩かない", s.posts == posts, str(s.posts[len(posts):]))
    check("二度流し: 支出の合計が動かない", spend_sum(s) == total)
    check("二度流し: 切り替え済みと言う", "切り替え済み" in out2, out2)


def case_stale_chats():
    print("[3] 焼き直しのあとに台帳へスパチャが入っている（配信中に OBS が足した）")
    def make():
        s = store_of()
        s.data[fb.C_SUPERCHAT]["late1"] = {"yen": 333, "who": WHO}
        s.data[fb.C_SUPERCHAT]["late2"] = {"yen": 1000, "who": WHO}
        return s
    s = make()
    shown = piggy_of(s)["currentAmount"]
    rc, out = go(s, {**BASE, "apply": True})
    sp = s.posts[0][1] if s.posts else {}
    full = sum(v["yen"] for v in s.data[fb.C_SUPERCHAT].values())
    plus = full // 2 - (full - 1333) // 2
    check("引く額 = 配信の豚の額 + 焼き直しのあとのスパチャ（半分）",
          sp.get("yen") == shown + plus, f"{sp.get('yen')} != {shown}+{plus}")
    check("出る: 焼き直しのあとに台帳へ入ったスパチャ", f"スパチャ {plus:+,}円" in out, out)
    check("書いたあと 0円 で、終了コード 0", rc == 0 and piggy_of(s)["currentAmount"] == 0, out)

    # 対照: 配信の豚の額をそのまま引くと 0 にならず、赤くなる
    real = fs.plan

    def naive(*a, **k):
        p = real(*a, **k)
        if p.get("spend"):
            p["spend"]["yen"] = p["shown"]
        return p
    fs.plan = naive
    try:
        s2 = make()
        rc2, _ = go(s2, {**BASE, "apply": True})
    finally:
        fs.plan = real
    check("対照: 豚の額をそのまま引くと 0 にならず赤", rc2 == 1
          and piggy_of(s2)["currentAmount"] == plus, f"rc={rc2} {piggy_of(s2)}")


def case_guards():
    print("[4] 守り（書かない）")
    # いまの目標の開始日が新しい from 以上
    s = store_of()
    s.data[fb.C_GOAL]["2027-01-02"] = {"from": "2027-01-02", "to": None, "label": "はやすぎ", "yen": 1}
    FakeApi(s).rebake()
    rc, out = go(s, {**BASE, "apply": True})
    check("いまの目標の開始日が from 以上 → 書かない", rc == 1 and s.posts == [], out)
    # 切り替え済み（新しい目標がもうある）
    s = store_of()
    s.data[fb.C_GOAL]["2027-01-01"] = {"from": "2027-01-01", "to": None, "label": "つぎの旅", "yen": 80000}
    FakeApi(s).rebake()
    rc, out = go(s, {**BASE, "apply": True})
    check("新しい目標がもうある → 書かない", s.posts == [] and "切り替え済み" in out, out)
    # 額が読めない（配信の豚が 503）
    s = store_of()
    rc, out = go(s, {**BASE, "apply": True}, FakeApi(s, piggy_dead=True))
    check("配信の豚が読めない → 書かない", rc == 1 and s.posts == [], out)
    # 額が読めない（Doneru が読めず、机の額が null）
    s = store_of()
    s.doneru = None
    rc, out = go(s, {**BASE, "apply": True})
    check("机の額が読めない → 書かない", rc == 1 and s.posts == [], out)
    # 机と配信の豚が食い違い続ける
    s = store_of()
    rc, out = go(s, {**BASE, "apply": True}, FakeApi(s, piggy_off=1))
    check("机と配信の豚が1円違う → 書かない", rc == 1 and s.posts == [] and "食い違" in out, out)
    # 島の投げ銭の焼き直しが古い
    s = store_of()
    s.data[fb.C_ISLAND]["t4"] = {"livemode": True, "status": "paid", "amount": 300, "currency": "JPY"}
    rc, out = go(s, {**BASE, "apply": True})
    check("島の投げ銭の焼き直しが古い → 書かず、fund_sync を言う",
          rc == 1 and s.posts == [] and "fund_sync" in out, out)
    # 支出の日が期間の外
    s = store_of()
    rc, out = go(s, {**BASE, "spend_day": "2027-01-01", "apply": True})
    check("支出の日が期間の外 → 書かない", rc == 1 and s.posts == [], out)
    # 入力
    for name, bad in (("label が空", {**BASE, "label": ""}),
                      ("yen が字", {**BASE, "yen": "80000"}),
                      ("知らない入力", {**BASE, "who": "x"}),
                      ("from が無い", {k: v for k, v in BASE.items() if k != "from"})):
        s = store_of()
        rc, out = go(s, {**bad, "apply": True})
        check(f"入力が違う（{name}）→ 何もしない", rc == 1 and s.posts == [], out)


def case_partial():
    print("[5] 支出だけ書けて落ちたあとに、もう一度流す")
    s = store_of()
    rc, _ = go(s, {**BASE, "apply": True}, FakeApi(s, fail_goal=1))
    check("1回目は赤", rc == 1)
    once = spend_sum(s)
    n = len(s.posts)
    rc2, out2 = go(s, {**BASE, "apply": True})
    check("2回目は目標だけ叩く", [k for k, _ in s.posts[n:]] == ["goal"], str(s.posts[n:]))
    check("支出の合計が動かない（二重に引かない）", spend_sum(s) == once)
    check("2回目は 0円 / 80,000円 で緑", rc2 == 0 and piggy_of(s)["currentAmount"] == 0, out2)


def case_after_moves():
    print("[6] 書いたあとに額が動いた")
    s = store_of()

    def tip(st):
        st.doneru += 500
    rc, out = go(s, {**BASE, "apply": True}, FakeApi(s, on_spend=tip))
    check("ドネが入って 0円 でない → 赤", rc == 1 and "合いません" in out, out)


def case_title_and_privacy():
    print("[7] 支出の題と、名前を読まないこと")
    s = store_of()
    del s.data[fb.C_SPEND][fb.spend_id("2026-10-31", PREV_TITLE, 61234)]
    FakeApi(s).rebake()
    rc, out = go(s, {**BASE, "apply": True})
    sp = s.posts[0][1] if s.posts else {}
    check("前の切り替えの支出が無ければ、題はいまの目標の名前", sp.get("title") == CUR, str(sp))
    check("出る: その名前を含む支出は台帳に無い", "その名前を含む支出は台帳に無い" in out, out)
    s = store_of()
    rc, out = go(s, {**BASE, "title": "べつの題", "apply": True})
    check("title を渡せばその字で書く", s.posts and s.posts[0][1]["title"] == "べつの題")
    s = store_of()
    _, o = go(s, dict(BASE))
    all_out = out + o
    fields = {f for _, fs_ in s.selected for f in fs_}
    check("台帳から引く欄に名前・本文・全部（*）が無い",
          not fields & {"who", "text", "message", "*"}, str(sorted(fields)))
    check("出力に名前も本文も出ない", WHO not in all_out and TEXT not in all_out)


def case_readonly():
    print("[8] Firestore に直に書かない")
    s = store_of()
    ro = readonly(Client(s))
    try:
        ro.collection(fb.C_SPEND).set({})
        blocked = False
    except ReadOnly:
        blocked = True
    check("読むだけのクライアントは書く口で止まる", blocked)


def main() -> int:
    print("=== fund_switch を偽の Firestore と机の口のそっくりさんで動かす ===")
    print("（本番にもネットにも1バイトも出ません）")
    case_preview()
    case_apply()
    case_stale_chats()
    case_guards()
    case_partial()
    case_after_moves()
    case_title_and_privacy()
    case_readonly()
    print()
    if FAILED:
        print(f"✕ 通らなかった確かめ {len(FAILED)} 件: {', '.join(FAILED)}")
        return 1
    print("○ ぜんぶ通りました")
    return 0


if __name__ == "__main__":
    sys.exit(main())
