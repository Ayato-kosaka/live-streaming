"""島の投げ銭の照合の札（`islandFundHealth/tipReconcile`）の、**種類と数だけ**を読む。

    ワークフロー「管理スクリプトを実行」: script=tip_reconcile_read  args={}
    手元: python3 python/admin/tip_reconcile_read.py

本番の鍵に切り替えた日の段6（`docs/island-api.md` 13章「本番の鍵に切り替える」）で、
照合が両方の鍵を回したか（`modes` が `["live","test"]`）と `ok` を見るためのもの。
`firestore_read` は公開のログに値を1つも出さない作りなので、`modes` の中身が読めない。

**出すのは、札がもともと数と種類しか持たない欄だけ**（`checkedAt`・`ok`・`why`・`livemode`・`modes`・数）。
札の `recovered`・`mismatched`・`unfixable` の中身（Stripe の ID の頭）は出さない。数だけ。
注記（`::notice::`）に1行出すので、押したあと `check-runs/{id}/annotations` から読める。
"""

from datetime import datetime, timezone

from _fs import db, log, notice

FIELDS_COUNT = ("windowDays", "sessions", "fresh", "recoveredNow", "recoveredCount", "mismatchedCount", "unfixableCount")
MODES = ("live", "test")
WHYS = ("", "no-key", "stripe", "truncated")


def line(d: dict | None, now: datetime) -> str:
    """札を1行にする。**種類は決まった字だけ通し、それ以外は `?` にする**（札が壊れていても値を写さない）。"""
    if d is None:
        return "照合の札: まだ1枚も無い"
    modes = d.get("modes")
    modes = [m if m in MODES else "?" for m in modes] if isinstance(modes, list) else "?"
    why = d.get("why")
    why = why if why in WHYS else "?"
    at = d.get("checkedAt")
    try:
        t = datetime.fromisoformat(str(at).replace("Z", "+00:00"))
        age = f"{int((now - t).total_seconds() // 60)}分前"
        at = t.strftime("%Y-%m-%dT%H:%MZ")
    except ValueError:
        at, age = "?", "?"
    ok = d.get("ok") if isinstance(d.get("ok"), bool) else "?"
    live = d.get("livemode") if isinstance(d.get("livemode"), bool) else "?"
    nums = " ".join(f"{k}={d[k]}" if isinstance(d.get(k), int) else f"{k}=?" for k in FIELDS_COUNT)
    return f"照合の札: checkedAt={at}（{age}） ok={ok} why={why or '-'} modes={modes} livemode={live} {nums}"


def main() -> None:
    snap = db().collection("islandFundHealth").document("tipReconcile").get()
    out = line(snap.to_dict() if snap.exists else None, datetime.now(timezone.utc))
    log.info(out)
    notice(out)


if __name__ == "__main__":
    main()
