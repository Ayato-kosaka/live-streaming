"""貯金箱の目標を、決めた時刻に切り替える（#1936）。

    Actions > 管理スクリプトを実行 > script = fund_switch
    ARGS: {"from": "2027-01-01", "label": "インドを旅したい！", "yen": 80000,
           "spend_day": "2026-12-31"}
          … 下見。**1バイトも書かない**
    同じものに "apply": true を足すと書く（支出1行 → 目標1件）
    "title": "…" を足すと、支出の題を台帳から決めずにその字で書く

## なぜ要るか

オーナーの決め（2026-12-21）: バルカン半島周遊の目標は12月で終え、
**2027-01-01 0:00（日本時間）から「インドを旅したい！・80,000円」を 0円から始める。**

仕組みの決まりは「財布は1つ。0から貯め直すのは、前の目標のぶんを支出として
書くことで起きる」（#639。`docs/island-db.md` の `islandFundSpends`）。
机（`/me/desk` の貯金箱）の口がその手順を持っている。

| 順 | 口 | 起きること |
| --- | --- | --- |
| 1 | `POST /fund/spends` | いまの額を支出として1行書き、焼き直す。豚が 0円 になる |
| 2 | `POST /fund/goals` | 新しい目標を作り、前の目標を `to = 前日` で閉じ、焼き直す |

**前もって入れておけない。** いまの目標は「`from` がいちばん新しく、`to` が
空いている1件」（`python/fund_box.py` の `read_goal`）で、日付を見ない。
未来の日付の目標を置いた瞬間に、配信の豚は新しい目標に替わる。
だから時刻になったら1回流す。ここはそのための道具。

## 引く額の決め方（1円も違わずに 0 にする）

配信の豚が出している額は `起点 + スパチャの半分 + 島の投げ銭 + Doneru`
（`GET /alertbox/{合言葉}/fund`）で、起点は焼き直し（`island/state.fund.box`）
の `start`（＝支出の合計の符号を反転したもの。`fund_box.start_amount`）。

**その額をそのまま支出に書いても、0 になるとは限らない。** 机の口は書いたあとに
焼き直すが、焼き直しは**スパチャと支出を台帳から数え直し**、島の投げ銭は
前の晩の焼き直しの値を残す（`functions/src/fundDesk.ts` の `rebake`）。
配信中に OBS が台帳へ足したスパチャは、豚の起き上がりの額にはまだ入っていないのに、
焼き直したあとには入る。だから引く額は、**焼き直したあとの額**で決める。

    引く額 = fund_box.box(台帳のスパチャ, Doneru, 台帳の支出,
                          island_yen=焼き直しの島の投げ銭)

書く前に、焼き直しの欄から `fund_box.box()` で出した額が、配信の豚の額と
1円も違わないことを確かめる（式が同じであることの確かめ）。違えば書かない。

**島の投げ銭だけは、机の焼き直しが数え直さない。** 前の晩の焼き直しのあとに
島で受けたぶんがあると、次の晩（5:00）にそれが新しい目標の額に乗る。
前の目標のお金が新しい目標に流れ込むので、**そのときは書かない。**
先に `fund_sync` を `{"apply": true}` で流すと、焼き直しが台帳に追いつく。

## 守り（どれか1つでも当たれば書かない）

- 新しい目標（書類ID＝`from`）がもうある。**切り替え済み**（二度流しはここで止まる）
- いまの目標が無い。または、いまの目標の開始日が新しい `from` 以上
- いまの額が読めない（机・配信の豚のどちらかが読めない、2つが食い違う、
  焼き直しの欄が式と合わない、焼き直しの島の投げ銭が台帳より古い）
- 支出の日が、いまの目標の期間（いまの目標の開始日〜新しい `from` の前日）の外

**同じ日・同じ題の支出がもうあれば、支出は書かずに目標だけ作る。** 1回目が
支出を書いたところで落ちたとき、もう一度流しても二重に引かない。

## 支出の題

いまの目標の名前。**前の切り替えで書いた題に合わせる。** 閉じた目標のうち
いちばん新しいものについて、その名前を含む支出を台帳から探し、名前の前後に
付いていた字をそのまま使う。見つからなければ、名前そのもの。

## Firestore に直に書かない

台帳を読むのは**読むだけのクライアント**（`_fs.readonly`）で、apply でも同じ。
書くのは机の口だけ。書類IDの式も焼き直しも、口が持っている1本を通る。

## 出さないもの

**このリポジトリは公開で、Actions のログも誰でも読める。** 出すのは目標の名前と
額（配信の豚に公開で出ているもの）、支出の題（目標の名前から作ったもの）と額だけ。
スパチャの控えも島の投げ銭も、額の欄しか引かない（`select`）——
**視聴者さんの名前と本文は、読みにも行かない。** アラートボックスの合言葉は
ログに出る前に伏せる。
"""

import datetime
import os
import re
import sys

import requests

from _fs import args, db, log, notice, readonly
from _owner import API_BASE, admin_uid, call, owner_token

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import fund_box as fb  # noqa: E402

# 机の口（`functions/src/fundDesk.ts`）と同じ線。**ここで切らずに断る**——口は
# 長い字を黙って切るので、切られた名前で書くと、読み直しの突き合わせが外れる
YEN_MAX = 10_000_000
TITLE_MAX = 60
LABEL_MAX = 40

KEYS = frozenset({"from", "label", "yen", "spend_day", "apply", "title"})
# 前の切り替えの支出を、閉じた日の前後何日まで探すか・何行まで出すか
NEAR_DAYS = 3
NEAR_MAX = 4
ALERTBOX_ID = re.compile(r"^[0-9a-f]{32}$")
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")


# ---------------------------------------------------------------- 入力


def is_day(v) -> bool:
    """`2027-01-01` の形で、暦に実在する日か（`fundDesk.ts` の `isDay` と同じ）。"""
    if not isinstance(v, str) or not DAY.match(v):
        return False
    try:
        datetime.date.fromisoformat(v)
    except ValueError:
        return False
    return True


def day_before(day: str) -> str:
    """前の日。机の口が前の目標を閉じる日（`fundDesk.ts` の `dayBefore`）。"""
    return (datetime.date.fromisoformat(day) - datetime.timedelta(days=1)).isoformat()


def yen_ok(v) -> bool:
    """1円以上・上限以下の整数か（`fundDesk.ts` の `yenOf`）。"""
    return isinstance(v, int) and not isinstance(v, bool) and 0 < v <= YEN_MAX


def text_ok(v, most: int) -> bool:
    """前後に空白の無い、空でない字で、口が切らない長さか。"""
    return isinstance(v, str) and v == v.strip() and 0 < len(v) <= most


def want_of(a: dict) -> tuple[dict, list]:
    """入力を確かめる。(入力, 断る理由の並び)。"""
    bad = []
    extra = sorted(set(a) - KEYS)
    if extra:
        bad.append(f"知らない入力: {' '.join(extra)}")
    if not is_day(a.get("from")):
        bad.append("from が日付ではない（2027-01-01 の形）")
    if not is_day(a.get("spend_day")):
        bad.append("spend_day が日付ではない（2026-12-31 の形）")
    if not text_ok(a.get("label"), LABEL_MAX):
        bad.append(f"label は空でない{LABEL_MAX}字まで（前後に空白を付けない）")
    if not yen_ok(a.get("yen")):
        bad.append(f"yen は 1〜{YEN_MAX:,} の整数")
    if "title" in a and not text_ok(a.get("title"), TITLE_MAX):
        bad.append(f"title は空でない{TITLE_MAX}字まで（前後に空白を付けない）")
    if "apply" in a and not isinstance(a.get("apply"), bool):
        bad.append("apply は true / false")
    return a, bad


# ---------------------------------------------------------------- 台帳


def read_ledger(client) -> dict:
    """台帳を数える。**額の欄しか引かない**（名前と本文を読みに行かない）。

    式は `fund_box.read_sums` / `read_island` と同じで、違うのは引く欄だけ。
    あちらは書類を丸ごと読む（人数を数えるために名前も読む）ので借りない。
    入れてよい島の投げ銭の決めは `fund_box.island_counts` / `island_yen_of` の1本。

    Returns:
        `full`（スパチャの合計。半分にする前）・`spend`・`spends`（日・題・額）・
        `island`（足してよい島の投げ銭）・`islandBroken`（額が読めず足せないもの）
    """
    full = 0
    for d in client.collection(fb.C_SUPERCHAT).select(["yen"]).stream():
        full += int((d.to_dict() or {}).get("yen") or 0)
    spends = []
    for d in client.collection(fb.C_SPEND).select(["day", "title", "yen"]).stream():
        v = d.to_dict() or {}
        spends.append({"id": d.id, "day": str(v.get("day") or ""),
                       "title": str(v.get("title") or ""),
                       "yen": int(v.get("yen") or 0)})
    island = 0
    broken = 0
    fields = ["livemode", "status", "amount", "currency"]
    for d in client.collection(fb.C_ISLAND).select(fields).stream():
        v = d.to_dict() or {}
        if not fb.island_counts(v):
            continue
        got = fb.island_yen_of(v)
        if got is None:
            broken += 1
            continue
        island += got
    return {"full": full, "spend": sum(s["yen"] for s in spends),
            "spends": spends, "island": island, "islandBroken": broken}


# ---------------------------------------------------------------- 口


class Api:
    """机の口と、配信の豚の口。**本物の外への道はここだけ**（見張りは偽物に差し替える）。"""

    def __init__(self, client):
        self.token = owner_token(client)
        # 合言葉の欄だけ引く（オーナーの控えのほかの欄は要らない）
        me = client.collection("islandUsers").document(admin_uid(client)).get(
            field_paths=["alertboxId"])
        key = str(((me.to_dict() if me.exists else None) or {}).get("alertboxId") or "")
        self.key = key if ALERTBOX_ID.match(key) else ""
        if self.key and os.getenv("GITHUB_ACTIONS"):
            # 合言葉は URL に載る。落ちた理由の文に混ざっても出ないよう、先に伏せる
            print(f"::add-mask::{self.key}", flush=True)

    def desk(self) -> dict:
        return call("GET", "/fund/desk", self.token)

    def piggy(self):
        """配信の豚が起き上がるときに読む額。読めなければ None。**URL を出さない。**"""
        if not self.key:
            log.warning("アラートボックスの合言葉がありません")
            return None
        try:
            res = requests.get(f"{API_BASE}/alertbox/{self.key}/fund", timeout=60)
        except requests.RequestException as e:
            log.warning("配信の豚の口に届きません（%s）", type(e).__name__)
            return None
        if res.status_code != 200:
            log.warning("配信の豚の口が %d で返りました", res.status_code)
            return None
        return res.json()

    def spend(self, body: dict) -> dict:
        return call("POST", "/fund/spends", self.token, body)

    def goal(self, body: dict) -> dict:
        return call("POST", "/fund/goals", self.token, body)


def num(v):
    """整数にできる数なら整数、でなければ None（0 を作らない）。"""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    return int(v) if v == int(v) else None


def read_now(api) -> tuple[dict, dict | None]:
    """机と配信の豚を読む。**2つの額が食い違えば、1回だけ読み直す。**

    どちらも Doneru を生で引くので、そのあいだに1件入れば食い違う。
    """
    desk, pig = {}, None
    for _ in range(2):
        desk = api.desk()
        pig = api.piggy()
        if pig is not None and num(pig.get("currentAmount")) is not None \
                and num(pig.get("currentAmount")) == num(desk.get("total")):
            break
    return desk, pig


# ---------------------------------------------------------------- 決める


def current_goal(goals: list):
    """いまの目標。`from` がいちばん新しい1件で、`to` が空いているもの（`read_goal`）。"""
    top = max(goals, key=lambda g: str(g.get("from") or ""), default=None)
    return top if top and not top.get("to") else None


def last_switch(goals: list, spends: list):
    """前の切り替え。閉じた目標のうちいちばん新しいものと、その名前を含む支出。

    名前を含む支出が無いときは、閉じた日の前後 `NEAR_DAYS` 日の支出を `near` に並べる
    （題は人が見て合わせる。支出の題は運営が書いた字で、視聴者さんの字ではない）。

    Returns:
        `{"goal", "spend", "near"}`（支出が見つからなければ `spend` は None）。
        閉じた目標が無ければ None
    """
    closed = sorted((g for g in goals if g.get("to")),
                    key=lambda g: str(g.get("from") or ""), reverse=True)
    if not closed:
        return None
    g = closed[0]
    label = str(g.get("label") or "")

    def far(s, to=str(g["to"])):
        try:
            return abs((datetime.date.fromisoformat(s["day"])
                        - datetime.date.fromisoformat(to)).days)
        except ValueError:
            return 10 ** 6
    hits = [s for s in spends if label and label in s["title"]]
    near = sorted((s for s in spends if far(s) <= NEAR_DAYS), key=far)[:NEAR_MAX]
    return {"goal": g, "spend": min(hits, key=far) if hits else None, "near": near}


def title_of(label: str, last) -> str:
    """支出の題。前の切り替えの題の、名前の前後に付いていた字をそのまま使う。"""
    if last and last.get("spend"):
        old = str(last["goal"].get("label") or "")
        head, _, tail = last["spend"]["title"].partition(old)
        made = f"{head}{label}{tail}"
        if text_ok(made, TITLE_MAX):
            return made
    return label


def plan(want: dict, desk: dict, pig, led: dict) -> dict:
    """書くかどうかと、書く中身を決める。**外に1回も出ない**（見張りがここを当てる）。

    Returns:
        `stop`（書かない理由。空なら書ける）・`done`（切り替え済み）・`cur`・`shown`・
        `spend`（書く支出。書かないなら None）・`goal`・`notes`・`last`
    """
    out = {"stop": [], "done": False, "notes": [], "cur": None, "shown": None,
           "spend": None, "last": None,
           "goal": {"from": want["from"], "label": want["label"], "yen": want["yen"]}}
    goals = desk.get("goals") or []
    if any(g.get("from") == want["from"] for g in goals):
        out["done"] = True
        out["stop"].append(f"目標 {want['from']} がもうあります（切り替え済み）")
        return out
    cur = current_goal(goals)
    out["cur"] = cur
    if not cur:
        out["stop"].append("いま走っている目標がありません（閉じる目標が無い）")
    elif str(cur.get("from") or "") >= want["from"]:
        out["stop"].append(f"いまの目標の開始日 {cur.get('from')} が、新しい from 以上です")
    elif not (str(cur.get("from")) <= want["spend_day"] < want["from"]):
        out["stop"].append(
            f"支出の日 {want['spend_day']} が、いまの目標の期間"
            f"（{cur.get('from')}〜{day_before(want['from'])}）の外です")

    # ---- いまの額。机と配信の豚が1円も違わないこと、式が fund_box と同じこと ----
    box = desk.get("box") if isinstance(desk.get("box"), dict) else None
    doneru = num(desk.get("doneru"))
    total = num(desk.get("total"))
    shown = num((pig or {}).get("currentAmount"))
    out["shown"] = shown
    if shown is None:
        out["stop"].append("配信の豚の額が読めません")
        return out
    if box is None or doneru is None or total is None:
        out["stop"].append("机の額が読めません（焼き直しか Doneru）")
        return out
    if shown != total:
        out["stop"].append(f"机 {total:,}円 と配信の豚 {shown:,}円 が食い違います")
        return out
    full_b, spend_b = num(box.get("superchatFull")), num(box.get("spend"))
    island_b = num(box.get("island")) if box.get("island") is not None else 0
    if full_b is None or spend_b is None or island_b is None:
        out["stop"].append("焼き直しに欄が足りません（superchatFull / spend / island）")
        return out
    baked = fb.box(full_b, doneru, spend_b, island_yen=island_b)
    if (baked != shown or num(box.get("superchat")) != fb.viewer_yen(full_b, 0, island_yen=0)
            or num(box.get("start")) != fb.start_amount(spend_b)):
        out["stop"].append(
            f"焼き直しの欄から fund_box の式で出した額 {baked:,}円 が、配信の豚 {shown:,}円 と合いません")
        return out

    # ---- 焼き直したあとの額＝引く額 ----
    chat_d = fb.viewer_yen(led["full"], 0, island_yen=0) - fb.viewer_yen(full_b, 0, island_yen=0)
    spend_d = led["spend"] - spend_b
    x = fb.box(led["full"], doneru, led["spend"], island_yen=island_b)
    out["x"], out["chatD"], out["spendD"] = x, chat_d, spend_d
    if chat_d:
        out["notes"].append(f"焼き直しのあとに台帳へ入ったスパチャ {chat_d:+,}円（半分にしたあと）")
    if spend_d:
        out["notes"].append(f"焼き直しのあとに台帳へ入った支出 {spend_d:+,}円")
    if led["island"] != island_b:
        out["stop"].append(
            f"焼き直しの島の投げ銭が台帳と {led['island'] - island_b:+,}円 ずれています"
            "（先に fund_sync を {\"apply\": true} で流してから、もう一度）")
    if led["islandBroken"]:
        out["notes"].append(f"額の読めない島の投げ銭 {led['islandBroken']}件（毎晩の焼き直しと同じく数えない）")
    if x < 0:
        out["stop"].append(f"引く額が負です（{x:,}円）")
    elif x > YEN_MAX:
        out["stop"].append(f"引く額が上限を超えます（{x:,}円）")

    # ---- 支出の題と、もう書いてあるか ----
    out["last"] = last_switch(goals, led["spends"])
    title = want.get("title") or title_of(str((cur or {}).get("label") or ""), out["last"])
    if not text_ok(title, TITLE_MAX):
        out["stop"].append("支出の題が作れません（いまの目標の名前が空か長すぎる）")
        return out
    out["title"] = title
    had = [s for s in led["spends"] if s["day"] == want["spend_day"] and s["title"] == title]
    if had:
        out["notes"].append(f"同じ日・同じ題の支出がもうあります（{had[0]['yen']:,}円）。支出は書かずに目標だけ作ります")
    elif x == 0:
        out["notes"].append("引く額が 0円 です。支出は書かずに目標だけ作ります")
    elif 0 < x <= YEN_MAX:
        out["spend"] = {"day": want["spend_day"], "title": title, "yen": x,
                        "id": fb.spend_id(want["spend_day"], title, x)}
    return out


# ---------------------------------------------------------------- 出す


def say(text: str) -> None:
    """ログと注記の両方に1行。**注記だけが口（REST）から読める。**"""
    log.info("%s", text)
    notice(f"fund_switch: {text}")


def show_plan(want: dict, p: dict, apply: bool) -> None:
    cur = p.get("cur")
    if cur:
        say(f"いまの目標: 「{cur.get('label')}」 目標 {int(cur.get('yen') or 0):,}円 / {cur.get('from')} から")
    if p.get("shown") is not None:
        say(f"いまの額: 配信の豚 {p['shown']:,}円")
    if "x" in p:
        say(f"確かめ: 焼き直しの欄から fund_box の式で出した額は配信の豚と1円も違わない。"
            f"焼き直したあとの額（引く額）{p['x']:,}円"
            + (f"（{' / '.join(p['notes'])}）" if p["notes"] else ""))
    last = p.get("last")
    if last:
        g, s = last["goal"], last.get("spend")
        near = " / ".join(f"{n['day']} 「{n['title']}」 {n['yen']:,}円"
                          for n in last.get("near") or [])
        tail = (f"支出 {s['day']} 「{s['title']}」 {s['yen']:,}円" if s
                else "その名前を含む支出は台帳に無い。閉じた日の前後"
                     f"{NEAR_DAYS}日の支出: {near or '無し'}")
        say(f"前の切り替え: 「{g.get('label')}」（{g.get('from')}〜{g.get('to')}）→ {tail}")
    elif "x" in p:
        say("前の切り替え: 閉じた目標がありません")
    if p.get("spend"):
        s = p["spend"]
        say(f"書く支出: {s['day']} 「{s['title']}」 {s['yen']:,}円（書類ID {s['id']}）")
    g = p["goal"]
    say(f"新しい目標: 「{g['label']}」 {g['yen']:,}円 / {g['from']} から"
        f"（いまの目標は {day_before(g['from'])} で閉じる）")
    if p["stop"]:
        say(f"判定: 書きません — {' / '.join(p['stop'])}")
    else:
        say("判定: 書けます" + ("（これから書きます）" if apply else "（下見なので書きません）"))


def check_after(api, want: dict) -> bool:
    """書いたあと、配信の豚が「0円 / 目標額 / 名前」を出し、机の目標が替わったか。"""
    pig = api.piggy() or {}
    desk = api.desk()
    amount = num(pig.get("currentAmount"))
    target = num(pig.get("targetAmount"))
    label = pig.get("label")
    cur = current_goal(desk.get("goals") or [])
    ok = (amount == 0 and target == want["yen"] and label == want["label"]
          and cur is not None and cur.get("from") == want["from"])
    say(f"読み直し: 配信の豚 {yen_s(amount)} / {yen_s(target)} / 「{label}」"
        f" — {'合っています' if ok else '合いません'}")
    return ok


def yen_s(v) -> str:
    return "読めない" if v is None else f"{v:,}円"


def run(client, api, a: dict) -> int:
    """読む → 決める → 書く → 読み直す。0=下見できた・書けた / 1=断った・合わない。"""
    want, bad = want_of(a)
    if bad:
        for b in bad:
            log.error("入力: %s", b)
        notice("fund_switch: 入力が違うので何もしません")
        return 1
    apply = want.get("apply") is True
    led = read_ledger(client)
    desk, pig = read_now(api)
    p = plan(want, desk, pig, led)
    show_plan(want, p, apply)
    if not apply:
        return 0
    if p["done"]:
        # 二度流し。書かずに、いま出ているものが新しい目標かだけ見る（額は動いていてよい）
        pig = api.piggy() or {}
        same = pig.get("label") == want["label"] and num(pig.get("targetAmount")) == want["yen"]
        say("二度流し: 書きません。配信の豚の目標は" + ("新しい目標です" if same else "**新しい目標ではありません**"))
        return 0 if same else 1
    if p["stop"]:
        return 1
    if p["spend"]:
        s = p["spend"]
        got = api.spend({"day": s["day"], "title": s["title"], "yen": s["yen"]})
        say(f"支出を書きました（{'既にあった' if got.get('already') else '新しい行'}。"
            f"焼き直し {'済み' if got.get('box') else 'できず'}）")
    got = api.goal({"from": want["from"], "label": want["label"], "yen": want["yen"]})
    say(f"目標を書きました（閉じた目標 {int(got.get('closed') or 0)}件。"
        f"焼き直し {'済み' if got.get('box') else 'できず'}）")
    return 0 if check_after(api, want) else 1


def main() -> int:
    a = args()
    # **apply でも読むだけのクライアント。** 書くのは机の口だけ
    client = readonly(db())
    return run(client, Api(client), a)


if __name__ == "__main__":
    sys.exit(main())
