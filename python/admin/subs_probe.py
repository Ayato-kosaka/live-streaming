"""チャンネル登録者数を、アラートボックスが持てる口で**1人単位で読めるか**を1回だけ測る。

  {}    … 読むだけ（1バイトも書かない）

## なぜ要るか

2,000人の手前で、アラートボックスにチャンネル登録者数の札（ピポがめくる）を
出したい（2026-12-02 あやと）。公開の数は「1.99K」と**10人単位に丸められて**
いて、1,991 → 1,992 のような1人ずつの動きは見えない。

アラートボックスが持てるのは、スパチャを拾うのと同じ
`POST /island-api/alertbox/{k}/yt-token` のトークン（Doneru が出した、
あやと本人のチャンネルの読み取り）。その札で

  1. `channels.list?part=statistics&mine=true`（持ち主として引く）
  2. `channels.list?part=statistics&id=…`（だれでも引ける形）
  3. `subscriptions.list?mySubscribers=true` の `pageInfo.totalResults`
  4. YouTube Analytics の `subscribersGained` / `subscribersLost`（札の範囲外なら断られる）

を1回ずつ叩き、**1人単位の数が返るのはどれか**を見る。

## 出すもの・出さないもの

出すのは**数と、HTTP の状態だけ**。合言葉・トークン・登録してくれた人の
名前やチャンネルIDは1文字も出さない（ログは公開）。
"""

import datetime as dt
import re

import requests

from _fs import args, db, log
from _owner import API_BASE, admin_uid

YT = "https://www.googleapis.com/youtube/v3"
YTA = "https://youtubeanalytics.googleapis.com/v2/reports"


def _get(url: str, token: str, params: dict) -> requests.Response:
    return requests.get(url, params=params, headers={"Authorization": f"Bearer {token}"}, timeout=30)


def main() -> None:
    """エントリポイント。"""
    args()
    client = db()
    uid = admin_uid(client)
    doc = client.collection("islandUsers").document(uid).get()
    k = str((doc.to_dict() or {}).get("alertboxId") or "")
    if not re.fullmatch(r"[0-9a-f]{32}", k):
        log.error("合言葉（alertboxId）が入っていません")
        raise SystemExit(1)

    r = requests.post(f"{API_BASE}/alertbox/{k}/yt-token", json={"refresh": False}, timeout=60)
    if r.status_code != 200:
        log.error("yt-token が %d で返りました", r.status_code)
        raise SystemExit(1)
    tok = str(r.json().get("at") or "")
    if not tok:
        log.error("yt-token にトークンが入っていません")
        raise SystemExit(1)
    log.info("トークン: 取れました（アラートボックスと同じ口）")

    # 1. 持ち主として
    m = _get(f"{YT}/channels", tok, {"part": "id,statistics", "mine": "true"})
    mine = None
    cid = ""
    if m.status_code == 200 and m.json().get("items"):
        it = m.json()["items"][0]
        cid = it.get("id", "")
        st = it.get("statistics", {})
        mine = int(st.get("subscriberCount", "0"))
        log.info(
            "1. channels mine=true: subscriberCount=%d（10で割り切れる: %s）/ hidden=%s",
            mine, mine % 10 == 0, st.get("hiddenSubscriberCount"),
        )
    else:
        log.warning("1. channels mine=true: %d", m.status_code)

    # 2. だれでも引ける形（同じ札で id 指定）
    if cid:
        p = _get(f"{YT}/channels", tok, {"part": "statistics", "id": cid})
        if p.status_code == 200 and p.json().get("items"):
            pub = int(p.json()["items"][0]["statistics"].get("subscriberCount", "0"))
            log.info("2. channels id=…: subscriberCount=%d（1. と同じ: %s）", pub, pub == mine)
        else:
            log.warning("2. channels id=…: %d", p.status_code)

    # 3. 登録してくれた人の一覧の総数（公開で登録している人だけのはず）
    s = _get(f"{YT}/subscriptions", tok, {"part": "id", "mySubscribers": "true", "maxResults": 1})
    if s.status_code == 200:
        log.info("3. subscriptions mySubscribers: totalResults=%s", s.json().get("pageInfo", {}).get("totalResults"))
    else:
        log.warning("3. subscriptions mySubscribers: %d", s.status_code)

    # 4. Analytics（札の範囲に入っていなければ 403）
    today = dt.date.today()
    a = _get(YTA, tok, {
        "ids": "channel==MINE",
        "startDate": (today - dt.timedelta(days=7)).isoformat(),
        "endDate": today.isoformat(),
        "metrics": "subscribersGained,subscribersLost",
        "dimensions": "day",
    })
    if a.status_code == 200:
        rows = a.json().get("rows") or []
        log.info("4. Analytics: %d日ぶん。いちばん新しい日=%s", len(rows), rows[-1][0] if rows else "-")
    else:
        log.warning("4. Analytics: %d", a.status_code)


if __name__ == "__main__":
    main()
