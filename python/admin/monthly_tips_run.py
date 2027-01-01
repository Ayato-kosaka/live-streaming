"""月末配信の投げ銭ランキングを、本番の値で作る。

    script: monthly_tips_run
    args:   {"from": "2026-08-31", "to": "2026-09-24"}

**1バイトも書かない。** BigQuery と Firestore を読んで、数えて、出すだけ。

## 出す額は貢献額（スパチャ ÷ 2 + Doneru + 島の投げ銭）

式は `python/fund_box.py` の `viewer_yen()` ひとつ。**ここで割り算を
書かない。** 決め方は `python/monthly_tips.py` の冒頭。

## 島の投げ銭は台帳から（#1405）

島の `/tip` で受けた投げ銭は BigQuery に無い。**台帳（`islandTips`）の
`source: island` の行**を読む（`monthly_tips.island_rows()`）。台帳に入って
いるのは本番で払われ、いまも `paid` のものだけ（`python/island_tips.py`）。
期間の切り方は Doneru と同じ（投げた瞬間の日本時間の日 `day`）。
2026-11 より前の月は1行も無いので、順位も額も前と変わらない。

## 名寄せは図鑑（islandCharacter）

スパチャと島の投げ銭は `channelId` → `islandCharacter.channelId`
（居なければ `@…` のハンドル → `lookupKeys`。アカウントを作り直した人。0161）、
Doneru は**名乗り → `lookupKeys`**。どれもちょうど1人のときだけ寄せる。

Doneru を どねID（`islandDonors`）から引かないのは、あやとの指示
（2026-09-25）:

> Ayato arigato って人は匿名でわざとわからない名前使ってるので、
> 無理やりドネIDで突合するのではなく、名前で突合して合わないなら無視で良い

寄らなかった人は**消さない。その人ひとりで1行。**

## ログに何を出すか（**公開のログ**）

出すのは**授賞式の画面にそのまま出るもの**だけ——順位・呼び名・貢献額・
図鑑のID（絵のURLに入っている値）。このページは今日、誰でも読める場所に
出る。**出していないもの:**

- **実額**（スパチャの生の円、Doneru の生の円）。あやと 2026-09-26
  「実額は視聴者には一切見せない」
- **呼び名（`lookupKeys`）と、寄った人の Doneru の名乗り。**
  図鑑の口は絵と絵文字しか返さない決め（`functions/src/islandCharacter.ts`）
- **チャンネルID・どねID**

寄らなかった Doneru の名乗りは、**画面にその字で出る**ので出す。

## 円以外のスパチャは、**円に直した額で足す**（#951）

あやとが 2026-10-18 に決めた——「レートの取得が無料でできるなら、
Firestore に入れるときにレートを取って日本の金額を入れる。
その金額に ÷2 すれば整合性が取れる」。

**直すのは取り込みのとき1回きり**（`python/island_tips.py` の `yen_of`）。
ここは台帳（`islandTips`）に入っている `amountJpy` を読むだけで、
**集計のたびに引き直さない。** 引き直すと、同じ投げ銭が焼いた日によって
別の額になり、図鑑（`python/build_residents.py`）と順位が割れる。
取り出しは `fx_rate.row_yen()` 1本で、**図鑑も同じ1本を通す。**

`÷2` は `rank()` の `viewer_yen()` が**円に直したあとの合計**にかける。

## 直っていない行は、足さずに名指しする

対応していない通貨（TWD）・口が落ちた日・まだ埋め直していない日は
`amountJpy` が入っていない。**0 にしない。** そのぶんはランキングに入って
いないので、**誰が抜けているのかを1件ずつ出す。**

**出すもの**: 日付・通貨コード・チャンネルIDの**指紋**（`mask`）・理由・
その人が同じ期間に**円のスパチャも出しているか**。
**出さないもの**: 元の表記（`CA$2.79`）。あれは実額なので、
公開の場には1文字も出さない（`detail_lines` が手元でだけ出す）。

## Doneru が期間の終わりの翌日まで入っていなければ、数えない（MR-4a）

Doneru の取り込みは cookie ひとつで動いていて、切れると BigQuery に入らなく
なる。**入っていない日の寄付は、0円として黙って数えられる。** 2026-11-28 に
11/18〜11/27 の Doneru が抜けたまま順位を出し、2位と3位が入れ替わったまま
配信で発表した（取り込みは 11/17 から止まっていた。#406。決定の記録 0031）。
run は緑で、ログにも何も出なかった。

だから `standing()` は、BigQuery を引く前に `doneru_gate()` を通す。読むのは
`islandDoneruHealth/last` の `okDay`（Doneru のぶんが最後に BigQuery へ入った
日本時間の日。`python/doneru_health.py`）で、**読み方は `python/ingest_down.py`
の `read_note()` と `days_since()` をそのまま借りる。**

| 札 | どうするか |
| --- | --- |
| `okDay` が期間の終わりの**翌日以降** | 数える |
| `okDay` が期間の終わりの日**以前** | `::error::` を1行出して止める（終わりの日の夜の寄付が抜けうる） |
| 札が無い・`okDay` が読めない・未来の日付・読みに行って落ちた | 同じく止める（読めないことと入っていることは別。`docs/island-standards.md` 10章） |

配信の前の下見など、**わざと途中で数えるとき**だけ `{"doneru_stale_ok": true}`
を渡す。そのときは `::warning::` を出して続ける。既定は止める。
"""

import json
import os
import sys
from datetime import date, datetime, timedelta, timezone

from _fs import args, db, log, need, readonly
from _seal import chunks

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import fx_rate  # noqa: E402
from config import BQ_DATASET, BQ_PROJECT_ID  # noqa: E402
from doneru.dedup import dedup_sql  # noqa: E402
# **札の読み方は、同じ札を読む `ingest_down` から借りる。** 写すと、
# 片方だけ直した日に「issue は閉じたのに、ここは止まる」が起きる
from ingest_down import COLLECTION as DONERU_NOTE_COLL  # noqa: E402
from ingest_down import DOCUMENT as DONERU_NOTE_DOC  # noqa: E402
from ingest_down import days_since, read_note  # noqa: E402
from logsafe import detail_lines, mask  # noqa: E402
from monthly_tips import (  # noqa: E402
    Roster, read_ledger, standings, total,
)

#: 止まったときに読む人へ渡す、戻しかた（`/doneru-cookie` が #406 の手順）
DONERU_FIX = "取り込みを戻してから回してください（#406 の手順 / `/doneru-cookie`）"

#: 下見でわざと数えるときの合図（`ARGS` の鍵）。**`true` のときだけ**効く
STALE_OK = "doneru_stale_ok"

# **円の行だけ拾う。** 外貨が数件混ざっていて、豚も GAS も円しか
# 足していない（`python/fund_box.py` の `bq_superchats`）。ここで拾うと
# ランキングの合計と貯金箱がずれる
SQL_SC = """
SELECT
  author_channel_id AS cid,
  ANY_VALUE(author_name) AS handle,
  SUM(SAFE_CAST(REGEXP_REPLACE(purchase_amount_text, r'[^0-9]', '') AS INT64)) AS yen,
  COUNT(*) AS n
FROM `{p}.{d}.chat_messages`
WHERE event_type = 'PAID'
  AND author_channel_id IS NOT NULL
  AND STARTS_WITH(purchase_amount_text, '¥')
  AND DATE(published_at, 'Asia/Tokyo') BETWEEN @d0 AND @d1
GROUP BY cid
"""

# **寄せる口を通してから足す。** `donation_id` だけでは1件に寄らない——
# 主キーに精算状態が入っているので、振り込まれた寄付は**別の鍵で生え直して
# 2行になる**（`python/doneru/dedup.py`。#1067）。
# `GROUP BY donation_id` は残す。寄せたあとでも同じ鍵が2行ありうる
_DN_ROWS = dedup_sql(
    "{p}", "{d}",
    columns=["donation_id", "donor_name", "CAST(amount AS INT64) AS yen"],
    where="donated_at IS NOT NULL\n"
          "    AND DATE(donated_at, 'Asia/Tokyo') BETWEEN @d0 AND @d1",
)

SQL_DN = f"""
SELECT donor_name AS name, SUM(yen) AS yen, COUNT(*) AS n
FROM (
  SELECT donation_id,
         ANY_VALUE(donor_name) AS donor_name,
         ANY_VALUE(yen) AS yen
  FROM (
{_DN_ROWS}
  )
  GROUP BY donation_id
)
GROUP BY name
"""

# 円で始まらないスパチャを**1件ずつ**引く（`SQL_SC` は円しか拾わない）。
# **円に直した額は台帳のほうから当てる**ので、ここで引くのは
# 「誰が・いつ・どの表記で」と、**台帳に当てるための鍵**だけ。
#
# 鍵は `video_id` と `event_id`。台帳の `sourceEventId`（`yt:{動画}:{イベント}`）
# がこの2つから決まる（`python/monthly_tips.py` の `ledger_key()`）。
# **日付とチャンネルIDで当てない**——同じ人が同じ日に2回投げた回に、
# どちらが当たるか決まらない。
#
# **`author_channel_id IS NOT NULL` で絞らない。** 絞ると、誰だか読めない
# 行が件数からも消えて、「外貨は無かった」に化ける（§15）。
SQL_FX = """
SELECT
  author_channel_id AS cid,
  author_name AS handle,
  video_id,
  event_id,
  FORMAT_DATE('%Y-%m-%d', DATE(published_at, 'Asia/Tokyo')) AS day,
  purchase_amount_text AS amt
FROM `{p}.{d}.chat_messages`
WHERE event_type = 'PAID'
  AND NOT STARTS_WITH(purchase_amount_text, '¥')
  AND DATE(published_at, 'Asia/Tokyo') BETWEEN @d0 AND @d1
"""


def bq(sql: str, d0: str, d1: str) -> list:
    """BigQuery を1本引く。"""
    from google.cloud import bigquery

    client = bigquery.Client(project=BQ_PROJECT_ID)
    cfg = bigquery.QueryJobConfig(query_parameters=[
        bigquery.ScalarQueryParameter("d0", "DATE", d0),
        bigquery.ScalarQueryParameter("d1", "DATE", d1),
    ])
    rows = [dict(r) for r in client.query(
        sql.format(p=BQ_PROJECT_ID, d=BQ_DATASET), cfg).result()]
    client.close()
    return rows


def roster(client) -> Roster:
    """図鑑を1回だけ全件読む。**索引を作らない**（#168）。"""
    out = []
    for doc in client.collection("islandCharacter").stream():
        v = doc.to_dict() or {}
        out.append({
            "id": doc.id,
            "channelId": v.get("channelId") or "",
            "channelName": v.get("channelName") or "",
            "lookupKeys": v.get("lookupKeys") or [],
        })
    return Roster(out)


def today_jst() -> str:
    """今日（日本時間の `YYYY-MM-DD`）。日本は夏時間を持たないので足し算でよい。"""
    return (datetime.now(timezone.utc) + timedelta(hours=9)).date().isoformat()


def doneru_gate(ro, d1: str, stale_ok: bool = False, today: str = "") -> None:
    """**Doneru が期間の終わりの翌日まで入っているか**を見る。入っていなければ止める（MR-4a）。

    `okDay` は「最後に入った実行の日」なので、`okDay` が `d1` 以前なら、
    `d1` の夜（またはそれより前から）の寄付が BigQuery に無い。**0円として
    黙って数えることになる**ので、数える前に止める。札が無い・読めないときも
    止める（読めないことと入っていることは別。`docs/island-standards.md` 10章）。

    未来の `okDay` は札のほうが壊れているので、読めないと同じに扱う
    （`ingest_down.days_since()` が None を返す決めをそのまま使う）。

    Args:
        ro: 読み専用のクライアント
        d1: 期間の終わりの日（この日を含む。日本時間の `YYYY-MM-DD`）
        stale_ok: 下見でわざと数えるとき True。止めずに `::warning::` を出す
        today: 今日（日本時間）。空なら `today_jst()`

    Returns:
        なし。止めるときは `::error::` を1行出して `SystemExit(1)`
    """
    end = date.fromisoformat(d1)
    nxt = (end + timedelta(days=1)).isoformat()
    note_name = f"{DONERU_NOTE_COLL}/{DONERU_NOTE_DOC}"
    ok, why = None, ""
    try:
        note = read_note(ro)
    except Exception as e:  # noqa: BLE001  何で落ちても、値そのものは出さない
        note, why = None, f"読みに行って落ちた（{type(e).__name__}）"
    if not why and note is None:
        why = "札がまだ1度も書かれていない"
    if not why:
        ok = note.get("okDay")
        if days_since(ok, today or today_jst()) is None:
            ok, why = None, "`okDay` が無いか、日付として読めない（未来の日付を含む）"

    if why:
        head = (f"Doneru がいつまで入っているかが読めません（{note_name}: {why}）。"
                "読めないことと入っていることは別なので")
        fix = "札を書く Fetch Doneru Donations（最後の step の doneru_health）を確かめてから回してください"
    elif date.fromisoformat(ok) <= end:
        head = (f"Doneru は {ok} までしか入っていません。"
                f"期間の終わり {d1} の翌日（{nxt}）より前なので")
        fix = DONERU_FIX
    else:
        log.info("Doneru は %s まで入っている（期間の終わり %s の翌日以降）。数えます", ok, d1)
        return

    if stale_ok:
        print(f"::warning::{head}本来は数えませんが、{STALE_OK} なので数えます。"
              "この順位は Doneru のぶんが足りないかもしれない下見で、授賞式には使えません", flush=True)
        return
    print(f"::error::{head}数えません。{fix}", flush=True)
    raise SystemExit(1)


def standing(ro, r: Roster, d0: str, d1: str, stale_ok: bool = False) -> dict:
    """1つの期間の順位を、本番の値で組む。**月末と卓上カレンダーが同じ1本を通す。**

    材料（BigQuery の3本と台帳）を読んで、`monthly_tips.standings()` に渡すだけ。
    卓上カレンダー（`admin/calendar_top.py`）は暦の月ごとにここを呼ぶ。
    **問い合わせも組み方も、ここ以外に写さない**（前は卓上カレンダーが
    BigQuery の中に式ごと写していて、島の投げ銭が抜けた。#1405）。

    **BigQuery を引く前に、Doneru が期間の終わりの翌日まで入っているかを見る**
    （`doneru_gate()`。MR-4a）。借りる側（卓上カレンダー）も、ここを通るだけで
    同じ関所を通る。

    Args:
        ro: 読み専用のクライアント（`_fs.readonly(db())`）
        r: 図鑑（`roster()`）
        d0: 始まりの日（この日を含む。日本時間）
        d1: 終わりの日（この日を含む）
        stale_ok: Doneru が入りきっていなくても数える（下見だけ。`doneru_stale_ok`）

    Returns:
        `monthly_tips.standings()` の返り値に、材料の `superchats`（円のスパチャ）と
        `doneru` を足したもの
    """
    doneru_gate(ro, d1, stale_ok)
    sc = [{"channelId": x["cid"], "handle": x["handle"] or "",
           "yen": int(x["yen"] or 0)} for x in bq(SQL_SC, d0, d1)]
    dn = [{"name": x["name"] or "", "yen": int(x["yen"] or 0)}
          for x in bq(SQL_DN, d0, d1)]
    # 台帳は1回だけ読む。円以外のスパチャの換算と、島の投げ銭の両方がここにある
    led = read_ledger(ro, d0, d1)
    # **円に直せたぶんを、円のスパチャと同じ土俵に足す**のは `standings()` の中。
    # ÷2 は `rank()` の `viewer_yen()` が合計にかける（1件ずつ半分にしない）
    st = standings(sc, dn, bq(SQL_FX, d0, d1), led, r)
    return {**st, "superchats": sc, "doneru": dn}


def main() -> None:
    a = args()
    d0, d1 = need(a, "from", "to")
    log.info("期間: %s 〜 %s（日本時間）", d0, d1)

    # **Firestore は1回だけ開く。** 台帳（円に直した額）と図鑑（名寄せ）を
    # 同じ読み専用のクライアントから引く
    ro = readonly(db())
    r = roster(ro)
    # **`true` のときだけ**下見として通す（"true" の字や 1 では通さない。既定は止める）
    st = standing(ro, r, d0, d1, stale_ok=a.get(STALE_OK) is True)
    sc, dn = st["superchats"], st["doneru"]
    fx, stuck, add = st["fx"], st["fx_stuck"], st["fx_added"]
    log.info("スパチャ %d 人 / Doneru の名乗り %d 通り / 円以外 %d件"
             "（円に直して足した %d件 / 直っていない %d件）",
             len(sc), len(dn), len(fx), len(add), len(stuck))

    # 島の投げ銭（#1405）。**足せない行は 0 にしない**——件数だけ出す
    isl, isl_stuck = st["island"], st["island_stuck"]
    log.info("島の投げ銭 %d件（チャンネル %d通り）",
             len(isl), len({x["channelId"] for x in isl}))
    if isl_stuck:
        log.warning("**島の投げ銭 %d件 は額かチャンネルが読めず、ランキングに入っていない**"
                    "（台帳 islandTips の source=island の行を見る）", isl_stuck)

    # **直っていないぶんを、名指しで出す。** 件数だけだと、月末に
    # ページを作る人が「誰が抜けているか」を自力で探すことになる（#951）。
    #
    # 出すのは**日付・通貨・指紋・理由・円のスパチャも在るか**まで。
    # チャンネルIDは公開の場では指紋になり（`python/logsafe.py` の `mask`）、
    # **元の表記（実額）は公開の場に1文字も出さない**
    # （`docs/island-money.md` 2章。`detail_lines` が手元でだけ出す）。
    if stuck:
        log.warning("--- 円に直せていないスパチャ "
                    "（**ランキングに入っていない**。足りないぶんがある） ---")
        # 回す名前は `r` にしない（上で図鑑を `r` に入れてある）
        for x in stuck:
            log.warning("  %s  %-4s  %s  %s  %s", x["day"], x["currency"],
                        mask(x["cid"]), fx_rate.WHY.get(x["why"], x["why"]),
                        "円のスパチャもある（順位には載る。外貨のぶんが足りない）"
                        if x["yen_too"] else
                        "**この期間は外貨だけ**（順位に1行も無い）")
        log.warning("  直すには python/admin/fx_backfill.py を "
                    "{\"apply\": true} で流してから、ここをもう一度回す")
        for line in detail_lines([(x["day"], x["cid"], x["amt"]) for x in stuck]):
            log.info("%s", line)

    log.info("図鑑 %d 人（チャンネルIDの入っている人 %d）",
             len(r.by_id), sum(1 for c in r.by_id.values() if c["channelId"]))

    rows = st["rows"]
    hit = sum(1 for x in rows if x["char"])
    log.info("ランキング %d 行（図鑑に当たった %d / 当たらなかった %d）",
             len(rows), hit, len(rows) - hit)

    # **ここから下が画面に出るもの。** 実額は1つも出さない
    log.info("--- 貢献額（スパチャ ÷ 2 + Doneru + 島の投げ銭。実額ではない） ---")
    for x in rows:
        log.info("%2d位 %-28s %7d円  %s",
                 x["rank"], x["display"], x["yen"], x["char"] or "（図鑑なし）")
    log.info("合計 %d円 / %d人", total(rows), len(rows))

    # 焼き込みに貼る形。**`data.js` にそのまま入れる**
    out = json.dumps(
        {"period": f"{d0}〜{d1}", "total": total(rows),
         "rows": [{"handle": x["handle"] or None, "display": x["display"],
                   "yen": x["yen"], "rank": x["rank"], "icon": x["char"]}
                  for x in rows]},
        ensure_ascii=False)
    print("JSON=" + out)

    # **注記にも同じものを出す。** ログの本体は Azure Blob から配られるので、
    # 作業箱の gh では読めない（`refusing a redirect to results-receiver…`）。
    # 注記だけは `check-runs/{id}/annotations` から読めるので、月末に
    # ページを作る担当が、ここを押して結果を持ち帰れる。
    #
    # **封はしない。** ここに出るのは授賞式の画面にそのまま出るもの
    # （順位・呼び名・貢献額・図鑑のID）だけで、実額もチャンネルIDも
    # 入っていない（上の「ログに何を出すか」）。封が要るのは
    # オーナーの表の実額のほうで、それは `tips_sealed` の役。
    for line in chunks(out):
        print("::notice::" + line)


# **読み込んだだけでは走らない。** 卓上カレンダー（`calendar_top.py`）が
# `standing()` と問い合わせを借りるため（前は読み込むと main() が走ったので、
# 借りる側が問い合わせを写していた）
if __name__ == "__main__":
    main()
