"""島の投げ銭（Stripe）をくれた人に、まだ付いていないジュエルを付ける。

ARGS:
    {"days": 2}                       見るだけ（既定。1つも付けない）
    {"days": 2, "apply": true}        付ける
    {"days": 2, "pubkey": "<SPKI DER の base64>"}   1件ずつの中身を、封をして注記で返す

手元から:

    python3 python/sealed_run.py game_jewels_tips '{"days": 2}'

## なぜ要るか

投げ銭と同時に付ける道（`functions/src/tip.ts` の `recordPaid`）は、止めを外す（`GAME_JEWEL_TIPS`）まで
何も付けない（`docs/island-game.md` G-55）。止めているあいだに、オーナーが「この投げ銭のぶんを付けて」と
言ったときの道がここ（2026-12-24）。**ひとりでには回さない。**

## 決まり

- 相手は、本番で払われて返金されていない島の投げ銭だけ（`fund_box.island_counts`）。スパチャと Doneru には
  付かない（G-52）。どちらも件数だけ出す
- 数は `functions/src/game/rules.gen.ts` の `jewelsForTip` と同じ（¥100 ごとに1つ。端数は付かない）
- 付けるのは口（`POST /game/jewels`）。負い目と期限の決まりを、ここで二重に持たない
- **同じ投げ銭には1回だけ。** 操作の番号を投げ銭の書類の ID から作るので、流し直しても増えない。
  止めを外したあとに `recordPaid` が付けた1件（`tip_…`）も飛ばす
- 出どころは「運営」として残る。返金の知らせはここで付けたぶんを取り消さないので、返金があったら手で直す

## 出さないもの

**このリポジトリは公開で、Actions のログも誰でも読める。** ログに出すのは件数と真偽だけ。
額・名前・uid・投げ銭の ID・ジュエルの数は、封の中にしか入れない。
"""

import hashlib
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone

from _fs import args, db, log, notice

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fund_box import island_counts, island_yen_of  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, "..", "..", "functions", "src", "game")
#: 見る日数の上限。古い投げ銭をまとめて付けるのは、決めてからにする
MAX_DAYS = 14


def one(path: str, pattern: str) -> str:
    """口の源から値を1つ読む。**書き写さない。** 読めなければ止める。"""
    with open(os.path.join(GAME, path), encoding="utf-8") as f:
        m = re.search(pattern, f.read())
    if not m:
        raise SystemExit(f"口の源（{path}）から値を読めませんでした")
    return m.group(1)


def jewels_for(yen) -> int:
    """`jewelsForTip` と同じ（¥100 ごとに1つ。端数は切り捨て）。額が読めなければ 0。"""
    return yen // 100 if isinstance(yen, int) and yen >= 100 else 0


def op_of(session: str) -> str:
    """投げ銭1件の操作の番号。**同じ投げ銭からは、いつも同じ番号。** 投げ銭の ID は出さない。"""
    return "tip-" + hashlib.sha256(session.encode()).hexdigest()[:32]


def at_of(v: dict) -> datetime:
    """控えの1件の時刻。読めなければ、いちばん古い時刻（窓に入れない）。"""
    try:
        at = datetime.fromisoformat(str(v.get("at") or v.get("publishedAt")).replace("Z", "+00:00"))
    except ValueError:
        return datetime.min.replace(tzinfo=timezone.utc)
    return at if at.tzinfo else at.replace(tzinfo=timezone.utc)


def plan(tips: list, since_ms: int) -> tuple:
    """窓の中の投げ銭から、付ける相手の並びを作る。

    Args:
        tips: `(書類ID, 中身)` の並び
        since_ms: 窓の始まり（ミリ秒）

    Returns:
        (付ける行の並び, 額か uid が読めずに飛ばした件数)
    """
    rows, bad = [], 0
    for sid, v in tips:
        paid = v.get("paidAt")
        if not isinstance(paid, (int, float)) or paid < since_ms or not island_counts(v):
            continue
        yen, uid = island_yen_of(v), v.get("uid")
        if yen is None or not isinstance(uid, str) or not uid:
            bad += 1
            continue
        rows.append({"session": sid, "uid": uid, "yen": yen, "paidAt": int(paid),
                     "name": v.get("displayNameSnapshot"), "n": jewels_for(yen), "op": op_of(sid)})
    return rows, bad


def main() -> int:
    a = args()
    days = a.get("days", 2)
    if isinstance(days, bool) or not isinstance(days, int) or not 1 <= days <= MAX_DAYS:
        log.error("days は 1〜%d の整数で渡してください", MAX_DAYS)
        return 1
    apply = a.get("apply") is True
    client = db()
    now = datetime.now(timezone.utc)
    since = now - timedelta(days=days)
    rows, bad = plan([(d.id, d.to_dict() or {}) for d in client.collection("islandSiteTips").stream()],
                     int(since.timestamp() * 1000))
    log.info("直近 %d 日の島の投げ銭（本番・返金なし）: %d 件・読めずに飛ばした %d 件", days, len(rows), bad)
    for name, col in (("スパチャ", "islandFundSuperChats"), ("Doneru", "islandFundDonations")):
        log.info("同じ窓の%s（ジュエルは付かない）: %d 件", name,
                 sum(1 for d in client.collection(col).stream() if at_of(d.to_dict() or {}) >= since))

    prefix = one("v4/shape.ts", r'export const LEDGER_PREFIX(?:\s*:\s*string)?\s*=\s*"([^"]+)"')
    cap = int(one("http.ts", r"export const OPERATOR_JEWELS_MAX\s*=\s*([0-9_]+)\s*;").replace("_", ""))
    todo = 0
    for r in rows:
        player = client.collection("gamePlayers").document(f"{prefix}_{r['uid']}")
        r["plays"] = player.get().exists
        lots = {d.id: d.to_dict() or {} for d in player.collection("jewels").stream()}
        r["had"] = f"operator_{r['op']}" in lots or any(v.get("ref") == r["session"] for v in lots.values())
        r["todo"] = not r["had"] and 1 <= r["n"] <= cap
        todo += r["todo"]
    log.info("まだ付いていない: %d 件・もう付いている: %d 件・遊び始めている人: %d 件",
             todo, sum(r["had"] for r in rows), sum(r["plays"] for r in rows))

    failed = 0
    if apply and todo:
        from _owner import call, owner_token

        token = owner_token(client)
        for r in rows:
            if not r["todo"]:
                continue
            out = call("POST", "/game/jewels", token,
                       {"op": r["op"], "uid": r["uid"], "n": r["n"], "source": "operator"})
            # 口の答えではなく、置かれた書類を読んで確かめる
            lot = client.collection("gamePlayers").document(f"{prefix}_{r['uid']}") \
                .collection("jewels").document(f"operator_{r['op']}").get()
            r["ok"] = out.get("ok") is True and lot.exists and (lot.to_dict() or {}).get("n") == r["n"]
            r["lot"] = {k: v for k, v in (lot.to_dict() or {}).items() if isinstance(v, (int, float, str, bool))}
            failed += not r["ok"]
        log.info("付けた: %d 件・合わない: %d 件", todo - failed, failed)
    elif not apply:
        log.info("見るだけ（apply が無い）。1つも付けていません")

    pubkey = a.get("pubkey")
    if pubkey:
        from _seal import chunks, pack, seal

        for line in chunks(pack(seal(json.dumps(rows, ensure_ascii=False).encode(), pubkey))):
            notice(line)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
