"""**島の投げ銭の照合（Stripe と記録）が見つけたものを、issue 1本に映す。**

    python3 python/tip_watch.py            # 札を読んで、何をするつもりかを出す
    python3 python/tip_watch.py --apply    # issue を開ける／書き換える／閉じる

終了コード **0=札を読んで issue を合わせた（見つけたものが在っても 0）/
1=GitHub に届かなかった / 2=札を読めなかった（判定していない）**
（`docs/island-standards.md` §15）。

## なぜ要るか（決定の記録 0023。#1469）

あやとの言葉:「視聴者さんがお金を支払ったにもかかわらず、自社DBに登録されない
…ということは、サービスの信用を崩壊させます」。

島の投げ銭は、Stripe の知らせ（Webhook）で `islandSiteTips` に入る。知らせが
届かなかった1件は、1時間ごとの照合（`functions/src/tipReconcile.ts`。Functions の
定期実行）が Stripe から数え直して書く。**照合は、直せないものと食い違いを
直さない**（どちらが正しいかは人が見る）。結果は Firestore の札1枚
（`islandFundHealth/tipReconcile`）に置くだけで、**札は誰も見に行かない。**
だから札の中身を、人が毎日見る issue の一覧に置く。

**Stripe の鍵はここに来ない。** 照合も書き込みも Functions の中で済んでいて、
ここは札を読むだけ（書く道を2本にしない・鍵を Actions に配らない）。

## 何を見て開くか

| 札 | issue | あやとを呼ぶか |
| --- | --- | --- |
| 書けなかったもの（`unfixable`）が1件以上 | 開く | **呼ぶ**（払われたお金が記録に無い） |
| 額・本番かどうか・返金の状態の食い違い（`mismatched`）が1件以上 | 開く | **呼ぶ**（記録の額が Stripe と違う） |
| 照合が書いたもの（`recovered`）が窓の中に1件以上 | 開く | 呼ばない（記録は入った。知らせが届いていない＝アラートとチャットが鳴っていない） |
| 窓の中を見られなかった（`ok` が偽） | 開く | 呼ばない |
| 札が無い・`STALE_HOURS` より古い | 開く（照合が止まっている） | 呼ばない |
| どれも無い | 閉じる | — |
| 札を読めなかった | **開きも閉じもしない** | — |

あやとを呼ぶのは「お金の記録が Stripe と合っていない」ときだけ
（`docs/island-tickets.md`「全部には入れない」）。直すのはシステム側なので、
待ちの札は `待ち-システム`。

## 本文に書くもの / 書かないもの

**件数と、Stripe の ID の頭（16字）と、何が食い違ったかの名前まで。**
名前・メッセージ・メール・uid・チャンネル・額は1文字も書かない（issue は公開）。
**そもそも札に入っていない**（`tipReconcile.ts` が数と頭しか書かない）が、
ここでも札から読むのは決めた欄だけにして、ほかの欄は運ばない。

**毎回変わる字（照合した時刻）を本文に入れない。** `decide()` は本文の字で比べるので、
入れると毎時「編集しました」が積まれる。

## どちらの支払いを見たか（決定の記録 0029。#1490）

照合は、ある鍵を全部回す（本番とテストの2本まで）。回した鍵の種類は札の `modes`
（`["live","test"]` など）に入る。本文の「見ているのは〜の支払い」は **`modes` から組む**
（`livemode` は「本番の鍵でも回したか」でしかなく、鍵が2本の日に「本番だけ」と読み違える）。
`modes` の無い札（#1490 より前。鍵は1本）だけ `livemode` から読む。鍵が1本も無い日
（`modes` が空）は、その行を書かない（「Functions に Stripe の鍵が無い」が先に出る）。
"""

import argparse
import logging
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, __file__.rsplit("/", 1)[0])

# **`run_watch` より先に読む**（`fx_tips_watch.py` と同じ理由。あちらは
# 取り込まれた時点で `BQ_PROJECT_ID` に仮の値を置く）
PROJECT = os.environ.get("BQ_PROJECT_ID", "")

import run_watch  # noqa: E402
from run_watch import PLAN, decide, find_issue  # noqa: E402,F401
from ticket_labels import HANDLE, WAIT_STYLE, WAIT_US, should_ping  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

# この係が住んでいるワークフロー（ログに出すだけ）
WORKFLOW_FILE = "tip_watch.yml"

# 札の置き場。**`functions/src/tipReconcile.ts` の `HEALTH` と同じ**
HEALTH = ("islandFundHealth", "tipReconcile")

# **同じ1本を引くための、見えない印。** 題では引かない（人が書き換える）
MARK = "<!-- tip-watch -->"
LABEL = "tip-watch"
TITLE = "島の投げ銭が、Stripe と記録で合っていません"

# 照合は毎時17分に回る。2回続けて札が新しくならなければ「止まっている」
STALE_HOURS = 3

# 札に並ぶ ID の頭の形（`cs_live_` / `cs_test_` と英数字）。**これ以外の字は本文に運ばない**
_HEAD_OK = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_")
# 食い違い・書けなかったものの名前。**決めた名前だけ**を本文に運ぶ
WHAT = {
    "amount": "額",
    "livemode": "本番かテストか",
    "status": "返金・払い戻し請求の状態",
    "fields": "島の印はあるが欄が欠けている",
    "write": "書くのがしくじった",
}
WHY = {
    "no-key": "Functions に Stripe の鍵が無い",
    "stripe": "Stripe に届かなかった",
    "truncated": "窓の中を引き切れなかった（ページの上限）",
}
# 照合した鍵の種類。**決めた字だけを、この順で**運ぶ（`tipReconcile.ts` の `modes`）
MODES = ("live", "test")
MODE_NAME = {"live": "本番", "test": "テスト"}
# 宛先。**本文から必ず指す**（届いていないとき、まず見るところ）
WEBHOOK = "https://ayato-arigato.com/island-api/stripe/webhook"


def _head(v) -> str:
    """ID の頭を、決めた字だけで返す。形が違えば空。"""
    s = str(v or "")[:16]
    return s if s and set(s) <= _HEAD_OK and s.startswith("cs_") else ""


def _findings(rows) -> list:
    """`[{id, what}]` を `(頭, 名前の並び)` にする。**決めた欄だけ運ぶ。**"""
    out = []
    for r in rows or []:
        if not isinstance(r, dict):
            continue
        h = _head(r.get("id"))
        whats = [w for w in str(r.get("what") or "").split(",") if w in WHAT]
        if h and whats:
            out.append((h, tuple(whats)))
    return sorted(out)


def _modes(doc) -> tuple:
    """照合した鍵の種類を `MODES` の順で返す。知らない字は捨てる。

    `modes` の無い札（#1490 より前。鍵は1本だけだった）は `livemode` から読む。
    """
    raw = doc.get("modes")
    if isinstance(raw, (list, tuple)):
        got = {str(m) for m in raw}
        return tuple(m for m in MODES if m in got)
    return ("live",) if doc.get("livemode") is True else ("test",)


def _count(v) -> int:
    try:
        return max(0, int(v))
    except (TypeError, ValueError):
        return 0


def survey(doc, now: datetime) -> dict:
    """札から、**数と ID の頭と名前だけ**を持ち帰る。

    Args:
        doc: 札（`islandFundHealth/tipReconcile`）の中身。無ければ None
        now: いま（UTC）

    Returns:
        {"down": 開くか, "ayato": 呼ぶか, "stale": 止まっているか, "why": 見られなかった理由,
         "modes": 照合した鍵の種類（`MODES` の順）, "days": 窓の日数,
         "sessions": 窓の中の払い済み,
         "unfixable": [(頭, 名前)], "mismatched": [...], "recovered": [頭],
         "n": {"unfixable": 件数, "mismatched": 件数, "recovered": 件数}}
    """
    if doc is None:
        return {"down": True, "ayato": False, "stale": "never", "why": "",
                "modes": (), "days": None, "sessions": None,
                "unfixable": [], "mismatched": [], "recovered": [],
                "n": {"unfixable": 0, "mismatched": 0, "recovered": 0}}
    stale = ""
    try:
        at = datetime.fromisoformat(str(doc.get("checkedAt") or "").replace("Z", "+00:00"))
        if at.tzinfo is None:
            at = at.replace(tzinfo=timezone.utc)
        if (now - at).total_seconds() > STALE_HOURS * 3600:
            stale = "old"
    except ValueError:
        stale = "old"
    unfixable = _findings(doc.get("unfixable"))
    mismatched = _findings(doc.get("mismatched"))
    recovered = sorted(h for h in (_head(x) for x in doc.get("recovered") or []) if h)
    n = {
        "unfixable": max(_count(doc.get("unfixableCount")), len(unfixable)),
        "mismatched": max(_count(doc.get("mismatchedCount")), len(mismatched)),
        "recovered": max(_count(doc.get("recoveredCount")), len(recovered)),
    }
    why = "" if doc.get("ok") is True else (str(doc.get("why") or "") if
                                             str(doc.get("why") or "") in WHY else "unknown")
    ayato = bool(n["unfixable"] or n["mismatched"])
    down = bool(ayato or n["recovered"] or why or stale)
    return {"down": down, "ayato": ayato, "stale": stale, "why": why,
            "modes": _modes(doc),
            "days": _count(doc.get("windowDays")) or None,
            "sessions": _count(doc.get("sessions")),
            "unfixable": unfixable, "mismatched": mismatched, "recovered": recovered,
            "n": n}


def unknown() -> dict:
    """**読めなかった**ときの見立て。`down` だけ None（0件と同じ顔にしない）。"""
    return {"down": None, "ayato": False, "stale": "", "why": "",
            "modes": (), "days": None, "sessions": None,
            "unfixable": [], "mismatched": [], "recovered": [],
            "n": {"unfixable": 0, "mismatched": 0, "recovered": 0}}


def look(db, now: datetime | None = None) -> dict:
    """札を読んで数える。**読めなければ「分からない」。**"""
    now = now or datetime.now(timezone.utc)
    try:
        snap = db.collection(HEALTH[0]).document(HEALTH[1]).get()
        doc = snap.to_dict() if snap.exists else None
    except Exception as e:  # noqa: BLE001
        # 何で落ちたかは出すが、**中身は出さない**（ログは公開）
        logger.error("照合の札（%s/%s）を読めませんでした: %s", *HEALTH, str(e)[:200])
        return unknown()
    return survey(doc, now)


def _ids(rows) -> str:
    """ID の頭を並べる。多ければ先頭だけ。"""
    heads = [f"`{h}…`" for h in rows[:10]]
    more = f" ほか{len(rows) - 10}件" if len(rows) > 10 else ""
    return "、".join(heads) + more if heads else "—"


def _found(rows) -> str:
    """`(頭, 名前の並び)` を並べる。多ければ先頭だけ。"""
    out = [f"`{h}…`（{'・'.join(WHAT[w] for w in ws)}）" for h, ws in rows[:10]]
    more = f" ほか{len(rows) - 10}件" if len(rows) > 10 else ""
    return "、".join(out) + more if out else "—"


def body(a: dict) -> str:
    """issue の本文。**毎回まるごと組み直して、前と同じなら触らない。**"""
    lines = [MARK, ""]
    if a["ayato"]:
        lines += ["**島の投げ銭で、Stripe の支払いと記録（`islandSiteTips`）が"
                  "合っていないものがあります。払われたお金の記録に関わります。**", "",
                  f"{HANDLE} お知らせです。直すのはシステム側です"
                  "（この issue は直ればひとりでに閉じます）。", ""]
    elif a["n"]["recovered"]:
        lines += ["**Stripe の知らせ（Webhook）が届かず、1時間ごとの照合が記録に書いた"
                  "投げ銭があります。** 記録と貯金箱には入っていますが、"
                  "**その投げ銭はアラートにも配信のチャットにも出ていません。**", ""]
    else:
        lines += ["**島の投げ銭の照合（Stripe と記録の突き合わせ）が止まっています。**"
                  "止まっているあいだ、知らせが届かなかった投げ銭は記録に入りません。", ""]

    rows = ["| 見つけたもの | 件数 | Stripe の ID の頭 |", "| --- | ---: | --- |"]
    if a["n"]["unfixable"]:
        rows.append(f"| 記録に書けなかった | {a['n']['unfixable']} | "
                    f"{_found(a['unfixable'])} |")
    if a["n"]["mismatched"]:
        rows.append(f"| 食い違い（直していない） | {a['n']['mismatched']} | "
                    f"{_found(a['mismatched'])} |")
    if a["n"]["recovered"]:
        rows.append(f"| 知らせが届かず、照合が書いた | {a['n']['recovered']} | "
                    + _ids(a["recovered"]) + " |")
    if len(rows) > 2:
        lines += rows + [""]

    state = []
    if a["stale"] == "never":
        state.append("照合の札（`islandFundHealth/tipReconcile`）がまだ1枚もありません。")
    elif a["stale"]:
        state.append(f"照合の札が {STALE_HOURS} 時間より古いままです（照合は毎時17分）。")
    if a["why"]:
        state.append(f"照合が窓の中を見られませんでした: {WHY.get(a['why'], '理由が読めない')}。")
    if state:
        lines += state + [""]
    if a["days"] and a["modes"]:
        seen = "と".join(MODE_NAME[m] for m in a["modes"])
        lines += [f"見ているのは、Session を作ってから {a['days']} 日以内の{seen}"
                  f"{'の両方' if len(a['modes']) > 1 else ''}の支払い。", ""]

    lines += [
        "### 直しかた",
        "",
        "1. **書けなかった・食い違い**: Stripe のダッシュボードで ID の頭から支払いを開き"
        "（頭が `cs_test_` ならテストの画面）、"
        "`islandSiteTips/{Session の ID}` と比べる。照合は直さない"
        "（どちらが正しいかを人が決める）",
        f"2. **知らせが届いていない**: Stripe の Webhook の宛先（`{WEBHOOK}`）が生きているか、"
        "種類が5つ（`checkout.session.completed`・`checkout.session.async_payment_succeeded`・"
        "`checkout.session.async_payment_failed`・`charge.refunded`・"
        "`charge.dispute.created`）入っているか、署名の鍵（`STRIPE_WEBHOOK_SECRET`）が"
        "合っているかを見る",
        "3. **照合が止まっている**: Functions の `tipReconcile` のログ（`tip reconcile:` の行）",
        "",
        "仕組みは決定の記録 0023（`docs/adr/0023-island-tip-reconcile.md`）と"
        "`docs/island-api.md` 13章。直れば、この issue はひとりでに閉じます。",
    ]
    return "\n".join(lines) + "\n"


class Gh(run_watch.Gh):
    """GitHub を触る口。**中身は `run_watch.Gh`。ここが持つのは札の見た目だけ。**"""

    # どの係の札とも違う色（`fx-tips` d4c5f9 / `bake-down` 5319e7 ほか）
    LABEL_COLOR = "fbca04"
    LABEL_DESC = "島の投げ銭が、Stripe と記録で合っていない"
    # **あやと待ちにしない。** 直すのはシステム側
    WAIT = WAIT_US
    STYLE = WAIT_STYLE


def run(gh, a: dict, apply: bool = False) -> dict:
    """数えた結果に、issue を合わせる。**読むのは毎回。書くのは `apply` のときだけ。**"""
    issues = gh.list_issues(LABEL)
    logger.info("GitHub の issue を読めました（ラベル %s で %d件）", LABEL, len(issues))
    issue = find_issue(issues, MARK)
    want = body(a) if a["down"] else ""
    what = decide(issue, want, a["down"])
    if not apply:
        logger.info("--apply を付けていないので GitHub には書きません")
        logger.info("付けると: %s", PLAN[what])
        return {"action": "dry", "planned": what,
                "number": issue["number"] if issue else None, "pinged": False}
    prev = (issue or {}).get("body") or ""
    out = run_watch.apply_plan(gh, what, issue, TITLE, want, LABEL, log=logger)
    # **本文を書き換えても通知は飛ばない。** あやとの番になった変わり目でだけ、
    # コメントを1本足して鳴らす（`ticket_labels.should_ping`）
    pinged = False
    if out.get("number") and should_ping(what, prev, a["ayato"]):
        gh.comment(out["number"], f"{HANDLE} 島の投げ銭で、Stripe と記録が合っていない"
                                  "ものが見つかりました（本文の表）。直すのはシステム側です。")
        pinged = True
    return {**out, "pinged": pinged}


def say(a: dict) -> None:
    """見立てを1行にして出す。**件数だけ。**"""
    if a["down"] is None:
        logger.info("照合の札を読めていないので、issue は開きも閉じもしません")
        return
    logger.info("照合: 書けなかった %d件 / 食い違い %d件 / 照合が書いた %d件 / 鍵 %s / %s",
                a["n"]["unfixable"], a["n"]["mismatched"], a["n"]["recovered"],
                ",".join(a["modes"]) or "—",
                "止まっている" if a["stale"] else (f"見られなかった（{a['why']}）"
                                                    if a["why"] else "回っている"))


def act(a: dict, apply: bool) -> int:
    """GitHub に当たって、終了コードを返す。見つけたものが在っても 0。"""
    say(a)

    def once(gh):
        run(gh, a, apply=apply)

    rc = run_watch.act(once, WORKFLOW_FILE, lambda repo, token: Gh(repo, token),
                       log=logger)
    if rc:
        return rc
    return 2 if a["down"] is None else 0


def main() -> int:
    ap = argparse.ArgumentParser(
        description="島の投げ銭の照合が見つけたものを、issue 1本に映す")
    ap.add_argument("--apply", action="store_true",
                    help="issue を実際に開く／書き換える／閉じる")
    a = ap.parse_args()
    if not PROJECT:
        logger.error("BQ_PROJECT_ID が要ります（札を読む先）")
        return 2
    from google.cloud import firestore

    return act(look(firestore.Client(project=PROJECT)), a.apply)


if __name__ == "__main__":
    sys.exit(main())
