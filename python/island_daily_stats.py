"""
あやと島の数字を毎日更新するスクリプト。

BigQuery(youtube_chat)を集計して Firestore の island/state に書き込む。
サイト側は /island-api/state 経由でこれを読み、焼き込みの初期値を上書きする。

書くのは2つ。
  stats … 配信本数・コメント数など、島じゅうで出している数字
  fund  … 北欧旅の足代のうち、スパチャぶんと出した人数(docs/nordic-fund.md)
          合計は /island-api/fund が Doneru の額とここを足して作る。
          **個人の金額も順位も持たない。合計と人数だけ。**

課金を増やさないよう、BigQuery は3クエリだけ投げる(それぞれ最小課金の10MB程度)。

必要な環境変数:
  BQ_PROJECT_ID  BigQuery / Firestore のプロジェクトID
実行:
  python python/island_daily_stats.py
"""

import logging
import sys
from datetime import datetime, timedelta, timezone
from typing import Any, Dict

from google.cloud import bigquery, firestore

sys.path.insert(0, __file__.rsplit("/", 1)[0])

from config import BQ_DATASET, BQ_PROJECT_ID  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

BOT_NAME = "@あやとグルメアプリ"

VIDEOS_SQL = f"""
WITH v AS (
  SELECT video_id, title, actual_start_time
  FROM `{BQ_PROJECT_ID}.{BQ_DATASET}.videos`
)
SELECT
  (SELECT COUNT(*) FROM v) AS streams,
  (
    SELECT COUNT(DISTINCT DATE(actual_start_time, 'Asia/Tokyo'))
    FROM v WHERE actual_start_time IS NOT NULL
  ) AS stream_days,
  (
    SELECT FORMAT_TIMESTAMP('%Y-%m-%d', MIN(actual_start_time), 'Asia/Tokyo')
    FROM v WHERE actual_start_time IS NOT NULL
  ) AS since,
  ARRAY(
    SELECT AS STRUCT video_id, title,
      FORMAT_TIMESTAMP('%Y-%m-%d', actual_start_time, 'Asia/Tokyo') AS date
    FROM v WHERE actual_start_time IS NOT NULL
    ORDER BY actual_start_time DESC LIMIT 5
  ) AS latest
"""

CHAT_SQL = f"""
WITH m AS (
  SELECT author_channel_id, published_at
  FROM `{BQ_PROJECT_ID}.{BQ_DATASET}.chat_messages`
  WHERE event_type = 'TEXT' AND author_name != @bot
),
recent AS (
  SELECT author_channel_id, COUNT(DISTINCT DATE(published_at, 'Asia/Tokyo')) AS days
  FROM m
  WHERE published_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)
    AND author_channel_id IS NOT NULL
  GROUP BY author_channel_id
)
SELECT
  (SELECT COUNT(*) FROM m) AS comments,
  (SELECT COUNT(DISTINCT author_channel_id) FROM m) AS people,
  (SELECT COUNT(*) FROM recent WHERE days >= 5) AS active_friends,
  (SELECT COUNT(*) FROM recent) AS recent_people
"""


# スパチャ。外貨が数件だけ混ざっているので、円の行だけ拾う。
#
# **ここは半額にしない。貯金箱の額ではないから。** 貯金箱に入るのは半分で、
# それは仕様（`docs/nordic-fund.md` 9.1）。ここが出しているのは「直近365日に
# スパチャがいくらあったか」で、貯金箱とは別の数。
#
# **貯金箱のほうは `python/fund_daily.py` が `fund.box` に書く。**
# 同じ欄を2人で書かないよう、こちらは `fund.superchat` と `fund.people` の
# ままにしてある。
FUND_DAYS = 365
FUND_SQL = f"""
WITH p AS (
  SELECT
    author_channel_id,
    SAFE_CAST(
      REGEXP_REPLACE(purchase_amount_text, r'[^0-9]', '') AS INT64
    ) AS yen
  FROM `{BQ_PROJECT_ID}.{BQ_DATASET}.chat_messages`
  WHERE event_type = 'PAID'
    AND purchase_amount_text LIKE '¥%'
    AND published_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL @days DAY)
)
SELECT
  IFNULL(SUM(yen), 0) AS superchat,
  COUNT(DISTINCT author_channel_id) AS people
FROM p
WHERE yen IS NOT NULL
"""


def fetch_fund() -> Dict[str, Any]:
    """スパチャの合計と、出した人の数を取る。

    人数は延べではなく人。名前も個人の額も取らない。

    Returns:
        Firestore に書き込む fund の辞書
    """
    client = bigquery.Client(project=BQ_PROJECT_ID)
    job_config = bigquery.QueryJobConfig(
        query_parameters=[
            bigquery.ScalarQueryParameter("days", "INT64", FUND_DAYS)
        ]
    )
    row = list(client.query(FUND_SQL, job_config=job_config).result())[0]
    client.close()
    return {
        "superchat": int(row["superchat"]),
        "people": int(row["people"]),
        "days": FUND_DAYS,
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
    }


def fetch_stats() -> Dict[str, Any]:
    """BigQuery から島の数字を取る。

    Returns:
        Firestore に書き込む stats の辞書
    """
    client = bigquery.Client(project=BQ_PROJECT_ID)

    logger.info("videos を集計中...")
    v = list(client.query(VIDEOS_SQL).result())[0]

    logger.info("chat_messages を集計中...")
    job_config = bigquery.QueryJobConfig(
        query_parameters=[bigquery.ScalarQueryParameter("bot", "STRING", BOT_NAME)]
    )
    c = list(client.query(CHAT_SQL, job_config=job_config).result())[0]

    client.close()

    return {
        "streams": int(v["streams"]),
        "streamDays": int(v["stream_days"]),
        "since": v["since"],
        "latest": [dict(row) for row in v["latest"]],
        "comments": int(c["comments"]),
        "people": int(c["people"]),
        "activeFriends": int(c["active_friends"]),
        "recentPeople": int(c["recent_people"]),
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
    }


def sweep_here(db: firestore.Client) -> int:
    """置きっぱなしの「いま島にいる人」を片づける。

    islandHere はブラウザが自分で消していく(docs/island-here.md)。
    ただし電池切れや圏外では消えずに残る。読む側は 60秒より古いものを
    無視するので画面には出ないが、ドキュメントは溜まる一方になる。
    1日1回ここでまとめて消す。**中身は居場所と時刻しか無いので、
    消して失うものは何も無い。**
    """
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=10)
    gone = 0
    for doc in db.collection("islandHere").where("seenAt", "<", cutoff).limit(500).stream():
        doc.reference.delete()
        gone += 1
    if gone:
        logger.info("islandHere の置きっぱなしを %s 件消しました", gone)
    return gone


STEPS_TS = __file__.rsplit("/", 2)[0] + "/functions/src/steps.ts"


def step_order() -> list:
    """応援所の段の並び。**正は `functions/src/steps.ts` の `STEPS`**（ここに写しを持たない）。

    読めなければ空を返し、呼ぶ側は書類にある名前を字の順で並べる（数は落とさない）。
    """
    import re

    try:
        src = open(STEPS_TS, encoding="utf-8").read()
    except OSError:
        return []
    m = re.search(r"export const STEPS = \[(.*?)\] as const", src, re.S)
    return re.findall(r'"([a-z_]+)"', m.group(1)) if m else []


def steps_line(day: str, doc: Dict[str, Any], order: list) -> str:
    """1日ぶんの段の数を1行にする。**数と段の名前だけ**（書類には、そもそもそれしか無い）。

    このログは公開なので、1人・2人の段は伏せる（決定の記録 0143）。
    """
    import island_flow

    counts = {k: v for k, v in doc.items() if k not in ("day", "updatedAt") and isinstance(v, int)}
    names = [k for k in order if k in counts] + sorted(k for k in counts if k not in order)
    body = " → ".join(f"{k} {island_flow.veil(counts[k])}" for k in names) or "0件"
    return f"応援所の道のり {day}（JST）: {body}"


def log_tip_steps(db: firestore.Client) -> None:
    """きのう（日本時間）の応援所の道のりを、毎晩のログに1行出す（#1480。決定の記録 0028）。

    **数を毎日見る道は、この晩の島の集計のログ**（`/nightly-check` が読む）。
    出すのは段の名前と人数だけ。読めなくても、この晩の集計は止めない（警告1行）。
    書類が無い日は「書類なし」と出す——0件と、まだ1度も数えていないを分ける。
    """
    import os

    jst = timezone(timedelta(hours=9))
    day = (datetime.now(jst) - timedelta(days=1)).strftime("%Y-%m-%d")
    try:
        snap = db.collection("islandSteps").document(day).get()
    except Exception as e:  # noqa: BLE001
        logger.warning("応援所の道のりを読めませんでした: %s", type(e).__name__)
        return
    if snap.exists:
        line = steps_line(day, snap.to_dict() or {}, step_order())
    else:
        line = f"応援所の道のり {day}（JST）: 書類なし"
    logger.info("%s", line)
    if os.getenv("GITHUB_ACTIONS") == "true":
        print(f"::notice::{line}", flush=True)


def log_flow(db: firestore.Client) -> None:
    """きのう（日本時間）の、島に着いた人→YouTube へ出た人を、毎晩のログに1行出す（#1262。決定の記録 0125）。

    週の表は週に1回なので、口が止まった日に気づくのはこちら。出すのは来かたの種類と人数だけ。
    """
    import os

    import island_flow

    jst = timezone(timedelta(hours=9))
    day = (datetime.now(jst) - timedelta(days=1)).strftime("%Y-%m-%d")
    try:
        snap = db.collection(island_flow.COLLECTION).document(day).get()
        line = island_flow.line(day, (snap.to_dict() or {}) if snap.exists else None)
    except Exception as e:  # noqa: BLE001
        logger.warning("島に着いた人の数を読めませんでした: %s", type(e).__name__)
        return
    logger.info("%s", line)
    if os.getenv("GITHUB_ACTIONS") == "true":
        print(f"::notice::{line}", flush=True)


def log_tally(db: firestore.Client) -> None:
    """きのう（日本時間）のサイトの使われ方を、毎晩のログに1行出す（決定の記録 0143）。週の表を待たずに、口が止まった日に気づくため"""
    import os

    import site_use

    jst = timezone(timedelta(hours=9))
    day = (datetime.now(jst) - timedelta(days=1)).strftime("%Y-%m-%d")
    try:
        snap = db.collection(site_use.COLLECTION).document(day).get()
        line = site_use.line(day, (snap.to_dict() or {}) if snap.exists else None)
    except Exception as e:  # noqa: BLE001
        logger.warning("サイトの使われ方を読めませんでした: %s", type(e).__name__)
        return
    logger.info("%s", line)
    if os.getenv("GITHUB_ACTIONS") == "true":
        print(f"::notice::{line}", flush=True)


def sweep_flow_marks(db: firestore.Client) -> int:
    """「この端末はきょう数えた」の印（`islandRate/flow-…`・`tally_…`）のうち、きのうより前の日のものを消す（決定の記録 0125・0143）。

    **残すと「誰が来たかは残さない」（/privacy）が破れる。** 印は端末と日と来かたを結ぶので、
    票や付箋の書類に並んだ端末IDから計算し直すと、誰の動きかが当たる。口が見るのは
    きょうときのうの印だけなので、消しても数は変わらない。

    書類IDの範囲で引く（種別・日の順に並ぶので索引が要らず、読むのは消す分だけ）。
    消せなくても、この晩の集計は止めない——次の晩が、残った分もまとめて消す。
    """
    import os

    import island_flow

    jst = timezone(timedelta(hours=9))
    keep = (datetime.now(jst) - timedelta(days=1)).strftime("%Y-%m-%d")
    marks = db.collection("islandRate")
    gone = 0
    try:
        for kind in island_flow.SWEEP:
            old = marks.where("__name__", ">=", marks.document(f"{kind}_")).where(
                "__name__", "<", marks.document(f"{kind}_{keep}"))
            # 1回の書き込みに載るのは500件まで。無くなるまで回す
            while docs := list(old.limit(400).stream()):
                batch = db.batch()
                for doc in docs:
                    batch.delete(doc.reference)
                batch.commit()
                gone += len(docs)
    except Exception as e:  # noqa: BLE001
        line = f"着いた・出たの印を消し切れませんでした: {type(e).__name__}"
        logger.warning("%s", line)
        if os.getenv("GITHUB_ACTIONS") == "true":
            print(f"::warning::{line}", flush=True)
    logger.info("着いた・出たの印のうち、%s より前のものを %s 件消しました", keep, gone)
    return gone


def main() -> int:
    """エントリポイント。"""
    stats = fetch_stats()
    logger.info(
        "配信 %s本 / %s日 / コメント %s件 / のべ %s人 / 島の住人 %s人",
        stats["streams"],
        stats["streamDays"],
        stats["comments"],
        stats["people"],
        stats["activeFriends"],
    )

    fund = fetch_fund()
    logger.info(
        "スパチャ %s円 / %s人(直近%s日)",
        fund["superchat"],
        fund["people"],
        fund["days"],
    )

    db = firestore.Client(project=BQ_PROJECT_ID)
    db.collection("island").document("state").set(
        {"stats": stats, "fund": fund}, merge=True
    )
    logger.info("Firestore island/state の stats と fund を更新しました")

    sweep_here(db)
    log_tip_steps(db)
    log_flow(db)
    log_tally(db)
    sweep_flow_marks(db)
    return 0


if __name__ == "__main__":
    sys.exit(main())
