"""島にログインした人の一覧と、**同じ Google アカウントに結ばれたチャンネル**を、封をして返す。**読むだけ。**

    python3 python/sealed_run.py users_who '{}'

`pubkey` は押す側（`sealed_run.py`）が足す。手で書かない。

## 何を「同じ人」とみなすか

島のログインは Google アカウントで、Firebase の `uid` は **Google アカウント1つに1つ**。
だから「同じ Google アカウント」＝「同じ `uid`」で見る。IP・端末・メールアドレスは使わない
（IP はそもそも持っていない。#293。メールアドレスは `/privacy` で使わないと約束している）。

突き合わせる先は2つだけ。どちらも `uid` と `channelId` を両方持っている:

| 入れ物 | いつの値か |
| --- | --- |
| `islandUsers/{uid}.channelId` | **いま**結んであるチャンネル（ログインし直すと上書き。前の値は残らない） |
| `islandSiteTips.uid / channelId` | **島で投げ銭した瞬間**に結んであったチャンネル（1件ごとに残る） |

そのため「1つの Google アカウントで、チャンネルを切り替えてログインし直した」は、
**島で投げ銭をしていない人だと見えない。** 見えないものを「いなかった」と言わない。

逆向き（1つのチャンネルに、複数の Google アカウント）も出す。ブランドアカウントを
何人かで管理しているとき、または 2026-10-13 より前の「名乗り」の名残（`channel_claim_audit.py`）。

## 出すもの

公開のログ・注記には**件数だけ。** uid・チャンネルID・名前は封の中にしか出さない。
"""

import gzip
import json
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from _fs import args, db, log, need, notice, readonly
from _seal import chunks, pack, seal

JST = timezone(timedelta(hours=9))
LIMIT = 20000


def jst(ms) -> str:
    """ミリ秒の時刻を日本時間の分までにする。無ければ空。"""
    try:
        return datetime.fromtimestamp(int(ms) / 1000, JST).strftime("%Y-%m-%d %H:%M")
    except (TypeError, ValueError, OSError):
        return ""


def main() -> None:
    (pubkey,) = need(args(), "pubkey")
    client = readonly(db())

    users = {}
    for d in client.collection("islandUsers").limit(LIMIT).stream():
        u = d.to_dict() or {}
        users[d.id] = {
            "uid": d.id,
            "channelId": u.get("channelId") or "",
            "handle": u.get("handle") or "",
            "name": u.get("name") or "",
            "nickname": u.get("nickname") or "",
            "first": jst(u.get("firstSeenAt")),
            "last": jst(u.get("lastSeenAt")),
        }

    # uid → そのアカウントで結ばれていたことのあるチャンネル
    chans = defaultdict(set)
    for uid, u in users.items():
        if u["channelId"]:
            chans[uid].add(u["channelId"])
    tips = 0
    for d in client.collection("islandSiteTips").select(["uid", "channelId"]).limit(LIMIT).stream():
        t = d.to_dict() or {}
        if t.get("uid") and t.get("channelId"):
            chans[t["uid"]].add(t["channelId"])
            tips += 1

    # チャンネル → 名前（いま結んでいる人の書類から）
    label = {u["channelId"]: (u["handle"] or u["name"]) for u in users.values() if u["channelId"]}

    same_account = [
        {"uid": uid, "channels": [{"channelId": c, "name": label.get(c, "")} for c in sorted(cs)]}
        for uid, cs in chans.items() if len(cs) > 1
    ]
    owners = defaultdict(set)
    for uid, cs in chans.items():
        for c in cs:
            owners[c].add(uid)
    same_channel = [
        {"channelId": c, "name": label.get(c, ""), "uids": sorted(us)}
        for c, us in owners.items() if len(us) > 1
    ]

    rows = sorted(users.values(), key=lambda u: u["last"], reverse=True)
    linked = sum(1 for u in rows if u["channelId"])

    # **公開に出すのは件数だけ**
    notice(f"ログインした Google アカウント {len(rows)} 件（チャンネルを結んだもの {linked} 件）")
    notice(f"突き合わせた投げ銭 {tips} 件")
    notice(f"1つのアカウントに複数のチャンネル {len(same_account)} 件／1つのチャンネルに複数のアカウント {len(same_channel)} 件")

    plain = gzip.compress(json.dumps({
        "users": rows, "sameAccount": same_account, "sameChannel": same_channel,
    }, ensure_ascii=False, separators=(",", ":")).encode())
    blob = pack(seal(plain, pubkey))
    lines = chunks(blob)
    log.info("封を %d 行で出します（封 %d 字）", len(lines), len(blob))
    if len(lines) > 10:
        log.error("注記は10行までしか読めません。封が大きすぎます")
    for line in lines:
        notice(line)


main()
