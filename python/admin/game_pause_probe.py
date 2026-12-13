"""島のくらしの緊急停止（2026-12-13・ADR 0088）が、本番で効いているかを見る。**読むだけ。**

ARGS: {"since_ms": 1797154151444}
    since_ms … この時刻（ミリ秒）より後に書き換わった書類を数える。省くと、
               切り替えの目印（`gameConfig/switch`）の `stoppedAt` を使う

## 見るもの

1. **あやとの札（ログイン済み・既存プレイヤー）で、ゲームの口が全部 503 `maintenance` を返すか。**
   いまの版（`/game/me` `/game/act` `/game/market` `/game/jewels`）と Ver.4（`/game/v4/me` `/game/v4/act`）、
   名乗らない読み（`/game/island` `/game/market`）。書く口に送る本文は**わざと形を崩す**。
   止まっていれば 503、止まっていなければ形の検査で 400 になるので、どちらに転んでも何も書かない
2. **持ち物の書類が残っているか、止めたあとに書き換わっていないか。** 置き場ごとに数と、
   `since_ms` より後に書き換わった数を出す。目印と歩いている人の位置（見せるだけの書類）は別に数える

## 出さないもの

**このリポジトリは公開で、Actions のログも誰でも読める。**
uid も札も書類の ID も出さない。出すのは、口の答えの番号と理由の字、書類の数だけ。
"""

import json
import sys
import time

import requests

from _fs import args, db, log
from _owner import API_BASE, owner_token

# 書く口には、わざと形を崩した本文を送る（止まっていなければ 400 で断られ、何も書かない）
BROKEN = {"op": "x", "type": "x"}
CALLS = [
    ("GET", "/game/island", False, None),
    ("GET", "/game/market", False, None),
    ("GET", "/game/me", True, None),
    ("POST", "/game/act", True, BROKEN),
    ("POST", "/game/market", True, BROKEN),
    ("POST", "/game/jewels", True, BROKEN),
    ("GET", "/game/v4/me", True, None),
    ("POST", "/game/v4/act", True, BROKEN),
]
# 理由の字は、決まった字だけ出す（ほかは長さだけ）
WHYS = {"maintenance", "closed", "signin", "bad", "quota", "down"}

# 人ごとの持ち物（書き換わってはいけない）と、見せるだけのもの
KEEP = [
    ("くらし（gamePlayers）", "col", "gamePlayers"),
    ("ジュエル（jewels）", "group", "jewels"),
    ("市場の出品（gameListings）", "col", "gameListings"),
    ("島・共同クエスト（gameIsland）", "col", "gameIsland"),
    ("共同クエストの数え札（shards）", "group", "shards"),
    ("Ver.4 の試し（gameTrial）", "col", "gameTrial"),
]
SHOWN = [("歩いている人の位置（walkers・見せるだけ）", "group", "walkers")]


def poke(method: str, path: str, token: str | None, body: dict | None) -> str:
    headers = {"content-type": "application/json"}
    if token:
        headers["authorization"] = f"Bearer {token}"
    res = requests.request(
        method, API_BASE + path, headers=headers,
        data=json.dumps(body) if body is not None else None,
        params={"cb": "pause-probe"}, timeout=60,
    )
    try:
        why = res.json().get("why")
    except ValueError:
        why = None
    shown = why if why in WHYS else f"本文 {len(res.content)} バイト"
    cache = res.headers.get("cache-control", "")
    return f"{res.status_code} {shown}" + (f"（cache-control: {cache}）" if cache else "")


def ms(t) -> float | None:
    """書類の書き換わった時刻（ミリ秒）。置き場の引きかたで型が違う（日時か、protobuf の Timestamp）"""
    if t is None:
        return None
    if isinstance(getattr(t, "seconds", None), int):
        return t.seconds * 1000 + t.nanos / 1e6
    return t.timestamp() * 1000


def count(client, kind: str, name: str, since_ms: int) -> tuple[int, int]:
    q = client.collection(name) if kind == "col" else client.collection_group(name)
    n = after = 0
    for d in q.select([]).stream():
        n += 1
        t = ms(d.update_time)
        if t is not None and t > since_ms:
            after += 1
    return n, after


def main() -> int:
    a = args()
    client = db()
    sw = client.document("gameConfig/switch").get()
    data = sw.to_dict() if sw.exists else {}
    log.info("目印: %s・mode=%s", "あり" if sw.exists else "無し", data.get("mode"))
    since = a.get("since_ms") or data.get("stoppedAt")
    if not isinstance(since, int):
        log.error("since_ms が無く、目印にも stoppedAt がありません")
        return 1

    token = owner_token(client)
    log.info("あやとの札を取りました（ログイン済み・既存プレイヤー）")
    bad = 0
    for method, path, auth, body in CALLS:
        got = poke(method, path, token if auth else None, body)
        ok = got.startswith("503 maintenance")
        bad += 0 if ok else 1
        log.info("%s %s %s → %s", "○" if ok else "✕", method, path, got)

    # 止めているあいだも進むジュエルの消える日（G-53。補正は再開のときに決める）。数と日付だけ出す
    left = []
    for d in client.collection_group("jewels").stream():
        g = d.to_dict() or {}
        exp, n_left = g.get("expiresAt"), g.get("left")
        if isinstance(exp, (int, float)) and isinstance(n_left, (int, float)) and n_left > 0 and not g.get("revoked"):
            left.append((exp, n_left))
    if left:
        first = time.strftime("%Y-%m-%d", time.gmtime(min(e for e, _ in left) / 1000))
        soon = sum(n for e, n in left if e < since + 90 * 86400000)
        log.info("使えるジュエル: %d 口・%d 個。いちばん早く消える日 %s（UTC）・90日以内に消える %d 個",
                 len(left), sum(n for _, n in left), first, soon)
    else:
        log.info("使えるジュエル: 0 口")

    for label, kind, name in KEEP + SHOWN:
        n, after = count(client, kind, name, since)
        log.info("%s: %d 件・止めたあとに書き換わった %d 件", label, n, after)
    if bad:
        log.error("止まっていない口が %d 本あります", bad)
        return 1
    log.info("口は全部止まっています")
    return 0


if __name__ == "__main__":
    sys.exit(main())
