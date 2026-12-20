"""島のくらし Ver.4 で、**オーナー（あやと）本人の書類にだけ**コインを足す（確かめ用。2026-12-20）。

    Actions > 管理スクリプトを実行 > script = game_v4_owner_coins
    ARGS: {"n": 500, "op": "check-1220"}                 … 試しの実行（何も書かない）
    ARGS: {"n": 500, "op": "check-1220", "apply": true}  … 足す

## なぜ要るか

オーナーが本番で「レシピを買っても料理できるようにならない」不具合を自分で確かめるのに、
レシピを買うコインが要る。足す相手は `islandUsers` で `admin` の立っている1人だけで、
ほかの人の書類は読みも書きもしない（`_owner.py` の `admin_uid` と同じ決め方。uid を決め打ちしない）。

## 冪等

同じ `op` は1回だけ足す。足したことは書類の外（`gameAdminOps/coins_<op>`）に残すので、
口が読む書類の形（`shape.ts`）は変えない。

## 出さないもの

uid・書類 ID はログに出さない。出すのは足す前と後のコインの数だけ（オーナー本人のもの）。
"""

import re
import sys

from _fs import args, db, log, notice
from _owner import admin_uid

PLAYERS = "gamePlayers"
OPS = "gameAdminOps"
OP_ID = re.compile(r"^[a-z0-9-]{1,40}$")
MAX = 5000


def run(client, n, op: str, apply: bool, prefix: str = "balkans") -> int:
    if not (isinstance(n, int) and not isinstance(n, bool) and 1 <= n <= MAX) or not OP_ID.match(op or ""):
        log.error("n は 1〜%d の整数、op は英小文字・数字・ハイフンで40字まで", MAX)
        return 2
    uid = admin_uid(client)
    ref = client.collection(PLAYERS).document(f"{prefix}_{uid}")
    snap = ref.get()
    d = snap.to_dict() if snap.exists else None
    if not isinstance(d, dict) or d.get("v") != 4:
        log.error("オーナーの Ver.4 の書類がありません（一度島を開くとできます）。書かずに止めます")
        return 1
    mark = client.collection(OPS).document(f"coins_{op}")
    if mark.get().exists:
        log.info("op=%s はもう足してあります。書きません", op)
        return 0
    before = d.get("coins") or 0
    log.info("いまのコイン: %s → 足したあと: %s（%s）", before, before + n, "足す" if apply else "試しの実行")
    if not apply:
        return 0
    from google.cloud import firestore

    @firestore.transactional
    def tx(t):
        cur = ref.get(transaction=t).to_dict() or {}
        if mark.get(transaction=t).exists:
            return None
        c = (cur.get("coins") or 0) + n
        t.update(ref, {"coins": c})
        t.set(mark, {"n": n, "at": firestore.SERVER_TIMESTAMP, "before": cur.get("coins") or 0})
        return c

    after = tx(client.transaction())
    log.info("足しました。いまのコイン: %s", after)
    return 0


def main() -> int:
    a = args()
    rc = run(db(), a.get("n"), str(a.get("op") or ""), a.get("apply") is True)
    notice(f"game_v4_owner_coins: {'apply' if a.get('apply') is True else 'dry'} rc={rc}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
