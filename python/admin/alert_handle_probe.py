"""**名乗りの末尾（`-f6x` のような自動の札）を落として引いたら、何人に当たるか**を数える。読むだけ。

ARGS 例:
  {}              … 直近400日のチャットで数える
  {"days": 120}   … 期間を変える

## なぜ要るか（2026-12-12）

同じ視聴者さんが、3日のうちに3つの別アカウントから投げてくれた。YouTube が自動で付けた
名乗りは「本人の名前 + `-` + 短い札」の形で、札だけが毎回違う。アラートは名乗りの字で
図鑑の人を引く（`app/alertbox/matching.utils.ts`）ので、新しいアカウントの1回目は必ず外れる。

札を落として引けば当たる。ただし、**同じ名前の別人にも、その人の絵が出る。**
緩めるかどうかは仕様の判断なので、先にここで数を出してから聞く（CLAUDE.md「チケットで聞く」）。

## 何を数えるか

- 図鑑の側: 自動の札つきの名乗りを持つ人 / 札を落とすと2人以上がぶつかる名前
- チャットの側（`youtube_chat.chat_messages`）: いまは誰にも当たらない名乗りのうち、
  札を落とすと図鑑の1人に当たるチャンネル。図鑑の人のチャンネル ID と同じもの（名乗りを
  変えただけ）と、別のチャンネル（別アカウントか、同じ名前の別人）に分けて数える

## 出さないもの

名乗り・名前・チャンネル ID・書類 ID は出さない。出すのは件数と、書類 ID の指紋
（`logsafe.mask()`）と絵文字だけ。
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

from _fs import args, db, log, readonly
from tip_alias import CHARACTERS, MAX_CHARACTERS

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from alertbox_names import keys_of, norm_key  # noqa: E402
from logsafe import mask  # noqa: E402

PROJECT = "live-streaming-d3cac"
TABLE = f"{PROJECT}.youtube_chat.chat_messages"

# YouTube が自動で付ける札は「-」のあとに英小文字と数字が数個（見た実物は3字と5字で、どれも数字を含む）。
# 人が自分で付けた `-` 入りの名乗り（`@ayato-kosaka` のような語）を落とさないよう、6字までで数字を含むものに限る
AUTO = re.compile(r"^@?(?P<base>.+?)-(?P<tail>(?=[a-z]*[0-9])[a-z0-9]{2,6})$")


def base_of(name: str) -> str | None:
    """自動の札つきの名乗りなら、札を落とした名前。そうでなければ None。"""
    m = AUTO.match(norm_key(name))
    if not m:
        return None
    b = m.group("base").lstrip("@")
    return b or None


def stripped(name: str) -> str:
    """札を落とした形（札が無ければ `@` を落とした形）。図鑑の側の引き当てに使う。"""
    return base_of(name) or norm_key(name).lstrip("@")


def classify(people: dict, chats: list) -> dict:
    """数えるところ。Firestore と BigQuery に触らないので、手元で確かめられる。

    Args:
        people: 書類ID -> {"names": [名前…], "channelId": str}
        chats: [{"channel": str, "name": str, "paid": int}]（チャンネルと名乗りの組で重ねない）

    Returns:
        件数の辞書（`stats`）と、新しく当たる組の持ち主ごとの件数（`per_person`）
    """
    exact: dict = {}
    loose: dict = {}
    by_channel: dict = {}
    auto_people = set()
    for pid, p in people.items():
        for n in p["names"]:
            if not isinstance(n, str) or not norm_key(n):
                continue
            for k in {norm_key(n), *keys_of([n])}:
                exact.setdefault(k, set()).add(pid)
            loose.setdefault(stripped(n), set()).add(pid)
            if base_of(n):
                auto_people.add(pid)
        if p.get("channelId"):
            by_channel.setdefault(p["channelId"], set()).add(pid)

    s = {
        "people": len(people),
        "auto_people": len(auto_people),
        "loose_clash": sum(1 for v in loose.values() if len(v) >= 2),
        "pairs": len(chats),
        "handles": sum(1 for c in chats if str(c["name"]).startswith("@")),
        "exact_hit": 0,
        "auto_unmatched": 0,
        "new_same_channel": 0,
        "new_other_channel": 0,
        "new_other_paid": 0,
        "new_ambiguous": 0,
        "generic_user": 0,
    }
    per: dict = {}
    for c in chats:
        name = c["name"]
        if exact.get(norm_key(name)) or any(exact.get(k) for k in keys_of([name])):
            s["exact_hit"] += 1
            continue
        b = base_of(name)
        if not b:
            continue
        s["auto_unmatched"] += 1
        if b == "user":
            s["generic_user"] += 1
        who = loose.get(b, set())
        if len(who) >= 2:
            s["new_ambiguous"] += 1
            continue
        if not who:
            continue
        pid = next(iter(who))
        if pid in by_channel.get(c["channel"], set()):
            s["new_same_channel"] += 1
            continue
        s["new_other_channel"] += 1
        row = per.setdefault(pid, {"channels": 0, "paid": 0})
        row["channels"] += 1
        if c["paid"] > 0:
            s["new_other_paid"] += 1
            row["paid"] += 1
    return {"stats": s, "per_person": per}


def main() -> None:
    a = args()
    days = int(a.get("days") or 400)

    client = readonly(db())
    people: dict = {}
    emoji: dict = {}
    q = (client.collection(CHARACTERS)
         .select(["channelName", "aliases", "channelId", "emoji"])
         .limit(MAX_CHARACTERS))
    for d in q.get():
        v = d.to_dict() or {}
        people[d.id] = {
            "names": [v.get("channelName"), *(v.get("aliases") or [])],
            "channelId": v.get("channelId") if isinstance(v.get("channelId"), str) else "",
        }
        emoji[d.id] = v.get("emoji") or "（絵文字なし）"
    if not people:
        log.error("図鑑が1件も返りませんでした。数えていません")
        raise SystemExit(2)

    from google.cloud import bigquery
    bq = bigquery.Client(project=PROJECT)
    sql = f"""
    SELECT author_channel_id AS channel, author_name AS name,
           COUNTIF(event_type = 'PAID') AS paid
    FROM `{TABLE}`
    WHERE published_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL @days DAY)
      AND author_name IS NOT NULL AND author_channel_id IS NOT NULL
    GROUP BY 1, 2
    """
    cfg = bigquery.QueryJobConfig(query_parameters=[
        bigquery.ScalarQueryParameter("days", "INT64", days),
    ])
    chats = [dict(r) for r in bq.query(sql, job_config=cfg).result()]
    if not chats:
        log.error("チャットが1件も返りませんでした。数えていません")
        raise SystemExit(2)

    out = classify(people, chats)
    s = out["stats"]
    log.info("期間: 直近 %d日", days)
    log.info("図鑑: %d人 / うち自動の札つきの名乗りを持つ人: %d人", s["people"], s["auto_people"])
    log.info("札を落とすと2人以上がぶつかる名前: %d個", s["loose_clash"])
    log.info("チャットの（チャンネル, 名乗り）の組: %d組 / うち @ で始まる: %d組", s["pairs"], s["handles"])
    log.info("いまの引きかたで図鑑に当たる組: %d組", s["exact_hit"])
    log.info("いまは当たらない、自動の札つきの組: %d組（うち @user-…: %d組）",
             s["auto_unmatched"], s["generic_user"])
    log.info("札を落とすと新しく当たる組:")
    log.info("  図鑑の人と同じチャンネル（名乗りを変えただけ）: %d組", s["new_same_channel"])
    log.info("  別のチャンネル（別アカウントか、同じ名前の別人）: %d組 / うち投げ銭あり: %d組",
             s["new_other_channel"], s["new_other_paid"])
    log.info("  2人以上にぶつかって決まらない: %d組", s["new_ambiguous"])
    for pid, row in sorted(out["per_person"].items(), key=lambda kv: -kv[1]["channels"]):
        log.info("    %s %s ← 別のチャンネル %d組（投げ銭あり %d）",
                 mask(pid), emoji.get(pid, ""), row["channels"], row["paid"])


if __name__ == "__main__":
    main()
