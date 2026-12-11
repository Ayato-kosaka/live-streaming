"""**別のアカウントから投げてくれた人を、アラートの記録だけで図鑑の呼び名に結ぶ。**

ARGS 例:
  {"known_at": "2026-12-10T13:13:00Z", "new_at": "2026-12-11T13:23:56Z"}                 … 下見。1バイトも書かない
  {"known_at": "2026-12-10T13:13:00Z", "new_at": "2026-12-11T13:23:56Z", "apply": true}  … 呼び名として足す

## なぜ要るか（2026-12-11）

配信中に、いつもとは別のアカウントからスパチャが来た。アラートは名乗りで図鑑の人を
引く（`app/alertbox/matching.utils.ts`）ので、別のアカウントの名乗りは誰にも当たらず、
その人の絵が出なかった。直すには、その名乗りを本人の呼び名（`aliases`）に足せばよい。

ただ、**名乗りは ARGS に書けない**（ARGS は公開のログに出る）。だから時刻を2つだけ受け取る:

- `known_at` … 同じ人が、いつものアカウントで投げた時刻（その名乗りは図鑑の誰かに当たる）
- `new_at`   … 別のアカウントで投げた時刻（その名乗りは誰にも当たらない）

それぞれの時刻の前後 `window_sec` 秒の `notificationDisplayed` を BigQuery
`youtube_chat.alertbox_logs` から引き、名乗りを1つずつ読む。**どちらも1つに決まらなければ書かない。**
「同じ人か」は人（あやと・本人の申告）が決めたことで、この道具は名乗りを運ぶだけ。

## 出さないもの

名乗り・書類ID は出さない。出すのは件数と書類ID の指紋（`logsafe.mask()`）だけ。
書き込みは `tip_alias.write`（口に頼む。鍵は向こうが作る）をそのまま使う。
"""
from __future__ import annotations

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from _fs import args, db, log, need, readonly
from tip_alias import CHARACTERS, MAX_CHARACTERS, roster, write

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from alertbox_names import keys_of, norm_key  # noqa: E402
from logsafe import mask  # noqa: E402

PROJECT = "live-streaming-d3cac"
TABLE = f"{PROJECT}.youtube_chat.alertbox_logs"


def when(v: str) -> datetime:
    """ISO の時刻（`Z` 付き）を読む。"""
    return datetime.fromisoformat(str(v).replace("Z", "+00:00")).astimezone(timezone.utc)


def names_near(bq, at: datetime, window: int) -> list:
    """その時刻の前後に出した投げ銭の名乗り（重ねない）。試し（`test: true`）は数えない。"""
    from google.cloud import bigquery

    sql = f"""
    SELECT DISTINCT JSON_VALUE(data, '$.nickname') AS n
    FROM `{TABLE}`
    WHERE received_at BETWEEN @a AND @b
      AND event = 'notificationDisplayed'
      AND JSON_VALUE(data, '$.type') IN ('superchat', 'donation')
      AND IFNULL(JSON_VALUE(data, '$.test'), 'false') != 'true'
    """
    cfg = bigquery.QueryJobConfig(query_parameters=[
        bigquery.ScalarQueryParameter("a", "TIMESTAMP", at - timedelta(seconds=window)),
        bigquery.ScalarQueryParameter("b", "TIMESTAMP", at + timedelta(seconds=window)),
    ])
    return [r["n"] for r in bq.query(sql, job_config=cfg).result() if r["n"]]


def main() -> None:
    a = args()
    known_at, new_at = (when(v) for v in need(a, "known_at", "new_at"))
    window = int(a.get("window_sec") or 90)
    apply = a.get("apply") is True

    from google.cloud import bigquery

    bq = bigquery.Client(project=PROJECT)
    known = names_near(bq, known_at, window)
    new = names_near(bq, new_at, window)
    log.info("known_at の前後 %d秒の名乗り: %d個 / new_at の前後: %d個", window, len(known), len(new))
    if len(known) != 1 or len(new) != 1:
        log.error("どちらかが1つに決まりません。**何も書いていません**（時刻か window_sec を見直す）")
        raise SystemExit(1)

    client = db()
    src = client if apply else readonly(client)
    owners, _by_channel, info = roster(src)
    log.info("図鑑: %d人", len(info))
    if not info:
        log.error("図鑑が1件も返りませんでした。**何も書いていません**")
        raise SystemExit(2)

    # **配信の OBS と同じ見かたでも引く。** OBS は鍵（lookupKeys）ではなく、チャンネル名と呼び名の
    # 生の字を正規化して当てる（`matching.utils.ts`）。鍵が焼き直されていない人は、鍵では引けないのに
    # 配信では当たる（`alertbox_names.py` の頭）。どちらかで当たった人を持ち主とする
    raw: dict = {}
    q = src.collection(CHARACTERS).select(["channelName", "aliases"]).limit(MAX_CHARACTERS)
    for d in q.get():
        v = d.to_dict() or {}
        for n in [v.get("channelName"), *(v.get("aliases") or [])]:
            if isinstance(n, str) and norm_key(n):
                raw.setdefault(norm_key(n), set()).add(d.id)

    def who(name: str) -> set:
        hit: set = set(raw.get(norm_key(name), set()))
        for k in keys_of(name):
            hit |= owners.get(k, set())
        return hit

    target = who(known[0])
    taken = who(new[0])
    log.info("いつもの名乗りの持ち主: %d人 / 新しい名乗りの持ち主: %d人", len(target), len(taken))
    if len(target) != 1:
        log.error("いつもの名乗りが1人に決まりません。**何も書いていません**")
        raise SystemExit(1)
    doc_id = next(iter(target))
    if taken == {doc_id}:
        log.info("新しい名乗りは、もうその人に当たります。足すものはありません")
        return
    if taken:
        log.error("新しい名乗りは別の人が持っています。**何も書いていません**")
        raise SystemExit(1)

    log.info("足す先: %s %s ← 1件", mask(doc_id), info[doc_id].get("emoji") or "（絵文字なし）")
    if not apply:
        log.info("---- 下見です。1バイトも書いていません ----")
        return
    people, added, full = write(src, {doc_id: [new[0]]})
    log.info("書いた人数 %d / 足した呼び名 %d / 上限で足せなかった %d", people, added, full)
    if added != 1:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
