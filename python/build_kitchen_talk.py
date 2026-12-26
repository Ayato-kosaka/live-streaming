"""作った料理の1枚に出す「その日の台所」を焼く（`site/content/kitchenTalk.ts`）。

料理の1枚は、名前と絵と一行の添え書きしか持っていなかった。
32枚ぜんぶが同じ形で、面の9割が「よその料理へ行く格子」だった。
足りないのは飾りではなく**その日そこで何があったか**なので、
配信のチャット（BigQuery）から3つだけ引いてくる。

1. **その日、台所にいた人の数**（`people`）とコメントの数（`msgs`）と長さ（`mins`）
2. **その日いた住人**（`there`）。`content/residents.ts` に絵のある人だけ。
   島を歩いているキャラクターが、そのまま料理の面に出る
3. **その日の声**（`talk`）。書かれたままの引用。手で選ぶ

**3 だけは手で選ぶ。** 機械で選ぶと「こんばんは」と「おいしそう」が並ぶ。
料理の話として、初めて読む人にも意味の通るものだけを採る
（`python/kitchen_talk_picks.json`。選びかたはそのファイルの `_note`）。

## 数字は毎晩 BigQuery から取り直す（`--refresh`）

この箱には application default credentials が無いので、**手元では引けない。**
引くのは `rebake.yml` の毎晩の焼き直しで、`--refresh` が

1. `recipes.ts` の videoId・名簿（Firestore）のチャンネル・`kitchen_talk_picks.json` の名前から
   4つの SQL（`SQL_STATS` `SQL_RESIDENTS` `SQL_ICONS` `SQL_NOCHAT`）を回し、
2. **4つとも取れたときだけ**取り置きを書き、
3. 焼く（`--build` と同じ）。

    python/data/kitchen_video_stats.json   動画ごとの msgs / people / paid / mins
    python/data/kitchen_residents.json     動画ごとの、住人の絵の id。**チャンネルIDは書かない**（0149）
    python/data/kitchen_icons.json         引用した人の YouTube アイコン
    python/data/kitchen_no_chat.json       チャットが**もう来ない**配信

**人がやるのは、品を `recipes.ts` に足して、引用を `kitchen_talk_picks.json` の
`picks` に足すことだけ。** 数字・住人・アイコン・チャットの来ない配信は次の晩に入る。

終わりかた（`--refresh`）:

    0  取り直せて、焼けて、空の品も無い
    3  BigQuery に届かなかった（資格情報・通信）。**取り置きは前のまま**で焼く。赤にしない
    4  届いたが取り置きに書けない中身だった（0行・大きく縮んだ・1GB 超）。**前のまま**。赤
    5  焼けたが、チャットが来る配信なのに人数が 0 の品がある（名指しで出る）。赤

1回の SQL は `maximum_bytes_billed` で 1GB に止める。何バイト読んだかは毎回ログに出る。
`--sql` で SQL だけ見られる。`@vids` `@chans` `@names` は配列パラメータ。

## 「まだ来ていない」と「もう来ない」を分ける

数字に使うのは**作った日**の配信で、買い出しの日とは混ぜない（画面は
「この晩の台所にいた」と言う。別の晩の人数をそこに置いたら嘘になる）。
だから作った日のチャットが1行も無いと、数字も住人も空になる。
そこで引用まで無いと、前は品ごと落としていた。

落とすと**焼き込みにその品の行が無くなる。** 行が無いことは
「まだ焼いていない」の印で、見張り（`stale_content_watch.py` の `KEYS`）は
それを見ている。つまり焼いても永久に赤いままになる——`french-toast` が
実際に115日そうだった（作った日の `_Azl32caALw` が `NO_CHAT_FILE`。
YouTube 側にチャットの記録そのものが無い。買い出しの日は取れている）。

なので、**もう来ないと分かっている品だけ、空のまま行を残す。**
取り込み待ちの品はこれまでどおり落とす。空の行を置いてしまうと、
あとから数字が来たことに誰も気づけなくなる。
その区別は `kitchen_no_chat.json` が持っていて、**こちらでは判定しない。**
"""

import argparse
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

# **`site/content/*.ts` を字で読むのは、このリポジトリで1本だけ**（`python/ts_read.py`）
import ts_read  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
HERE = Path(__file__).resolve().parent
DATA = HERE / "data"
PICKS = HERE / "kitchen_talk_picks.json"
RECIPES_TS = ROOT / "site" / "content" / "recipes.ts"
RESIDENTS_TS = ROOT / "site" / "content" / "residents.ts"
OUT_TS = ROOT / "site" / "content" / "kitchenTalk.ts"

BOT = "@あやとグルメアプリ"

# 引用のアイコンは 32px の丸で出す。網膜の画面のぶんで2倍を頼む
# （`.avoice-face` と同じ寸法。`build_voices.py` の ICON_PX と揃えてある）
ICON_PX = 64

SQL_STATS = f"""
-- 料理に紐づく配信ぜんぶ。@vids は recipes.ts の videoId の配列
SELECT video_id,
  COUNTIF(event_type='TEXT') AS msgs,
  COUNT(DISTINCT IF(event_type='TEXT', author_channel_id, NULL)) AS people,
  COUNTIF(event_type='PAID') AS paid,
  TIMESTAMP_DIFF(MAX(published_at), MIN(published_at), MINUTE) AS mins
FROM `live-streaming-d3cac.youtube_chat.chat_messages`
WHERE video_id IN UNNEST(@vids) AND author_name != '{BOT}'
GROUP BY video_id
"""

SQL_RESIDENTS = """
-- その配信にコメントした人のうち、島に絵のある人だけ。@chans は名簿（`icon_book.icons_by_channel`）のチャンネルの配列
SELECT video_id, STRING_AGG(DISTINCT author_channel_id ORDER BY author_channel_id) AS chans
FROM `live-streaming-d3cac.youtube_chat.chat_messages`
WHERE event_type='TEXT' AND video_id IN UNNEST(@vids) AND author_channel_id IN UNNEST(@chans)
GROUP BY video_id
"""

SQL_ICONS = """
-- 引用した人のアイコン。列になっていないので生データから URL を拾う（build_voices.py と同じ道）
SELECT author_name,
  ARRAY_AGG(u IGNORE NULLS ORDER BY pa DESC LIMIT 1)[SAFE_OFFSET(0)] AS pic
FROM (
  SELECT author_name, published_at AS pa,
    REGEXP_EXTRACT(TO_JSON_STRING(raw_item_json),
      r'https://(?:yt[0-9]*[.]ggpht[.]com|lh3[.]googleusercontent[.]com)/[^"]+') AS u
  FROM `live-streaming-d3cac.youtube_chat.chat_messages`
  WHERE event_type='TEXT' AND author_name IN UNNEST(@names)
)
GROUP BY author_name
"""

SQL_NOCHAT = """
-- チャットが**もう来ない**配信。@vids は recipes.ts の videoId の配列。
-- `NO_CHAT_FILE` は YouTube 側にチャットの記録そのものが無いということなので、
-- 待っても増えない。**取り込み待ち（PENDING / WAITING）はここに入れない。**
SELECT video_id, status, last_error_code AS err,
  FORMAT_TIMESTAMP('%Y-%m-%d', actual_start_time, 'Asia/Tokyo') AS d
FROM `live-streaming-d3cac.youtube_chat.videos`
WHERE video_id IN UNNEST(@vids)
  AND status IN ('SKIPPED', 'FAILED') AND last_error_code = 'NO_CHAT_FILE'
ORDER BY d
"""


def load(name: str):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def recipes() -> list[dict]:
    """recipes.ts から slug と配信の対応だけを読む。TS を1つの正にするため、写しを作らない。

    **字を読むのは `python/ts_read.py` の1本だけ。** ここは前、
    `src.split('\\n  {\\n    slug: "')` で塊に割って、塊ごとに
    `{ label: "…", date: "…", videoId: "…"` を当てていた。
    **欄が3つ、この順で隣り合っていること**を当てにしていたので、
    `label` と `date` のあいだに注釈が1行入るだけでその配信が黙って消える
    （`chapters.ts` の北欧がそれで消えた。`ts_read.py` の頭）。
    """
    got = ts_read.read_array(
        RECIPES_TS.read_text(encoding="utf-8"),
        "RECIPES",
        keys=("slug",),
        nested={"streams": ("label", "date", "videoId")},
    )
    # **止め金。** 読み落としは例外を出さず、料理が黙って減るだけ。
    # 減ると、その料理の回は `kitchenTalk.ts` に1行も焼かれない
    if got.declared == 0:
        raise SystemExit("recipes.ts に料理が1つもありません（置き場が変わった？）")
    if got.missed:
        raise SystemExit(
            f"recipes.ts の {got.declared} 件のうち {got.missed} 件を読み落としました"
        )
    return [
        {
            "slug": r["slug"],
            "streams": [
                {"label": x["label"], "date": x["date"], "v": x["videoId"]}
                for x in r["streams"]
                if x["videoId"]
            ],
        }
        for r in got.rows
    ]


def resident_icons() -> list[str]:
    """島に絵のある人の、キャラクターの絵の id（`residents.ts`）。

    読むのは `ts_read` の1本。前は1行の並びを正規表現で当てにしていて、
    行の折り方が変わればその人が黙って消えた。
    """
    got = ts_read.read_array(
        RESIDENTS_TS.read_text(encoding="utf-8"), "RESIDENTS", keys=("icon",), id_key="icon",
    )
    if got.declared == 0:
        raise SystemExit("residents.ts に住人が1人もいません（置き場が変わった？）")
    if got.missed:
        raise SystemExit(
            f"residents.ts の {got.declared} 人のうち {got.missed} 人を読み落としました"
        )
    return [r["icon"] for r in got.rows if r["icon"]]


def icon_url(u: str) -> str:
    """アイコンの URL を、画面に出す大きさに直す（寸法の指定を差し替える）。"""
    return f"{u.split('=')[0]}=s{ICON_PX}-c-k-c0x00ffffff-no-rj" if u else ""


def ts_str(s: str) -> str:
    return json.dumps(s, ensure_ascii=False)


def cook_day(r: dict) -> str | None:
    """「その日」の配信。調理の日（無ければ最初の配信）。企画会議や買い出しは別の日なので混ぜない。"""
    cook = [s for s in r["streams"] if s["label"] in ("調理", "リベンジ")]
    return cook[0]["v"] if cook else (r["streams"][0]["v"] if r["streams"] else None)


def build() -> list[str]:
    stats = {r["v"]: r for r in load("kitchen_video_stats.json")}
    res_by_video = load("kitchen_residents.json")
    icons = load("kitchen_icons.json")
    picks = json.loads(PICKS.read_text(encoding="utf-8"))["picks"]
    # チャットが**もう来ない**と分かっている配信（頭の「まだ来ていないと、もう来ない」）
    gone = {r["v"] for r in load("kitchen_no_chat.json")}
    known = set(resident_icons())

    rows = []
    for r in recipes():
        slug = r["slug"]
        day = cook_day(r)
        st = stats.get(day, {})
        # 島に絵のある人だけ。順番は residents.ts の並び（よく来ている人が先）
        # **並びは id 順にする。** 前は `residents.ts` の並び（よく来ている人が先）を
        # 借りていたが、あちらは直近90日の日数で毎晩並び替わる。借りると、
        # **この面の中身が1文字も変わっていない晩まで差分が出る**
        # （2026-09-16 の焼き直しで 12行。文字の集合は同着だった）。
        # ここの並びは画面に出るだけで、意味を持たない——`KitchenDay` は
        # `there` を**全部**丸に並べる。上位いくつかを切って見せてはいない。
        there = sorted(set(res_by_video.get(day) or []) & known)
        talk = [
            {
                "v": q["v"],
                "name": q["name"],
                "icon": icon_url(icons.get(q["name"], "")),
                "text": q["t"],
            }
            for q in picks.get(slug, [])
        ]
        # 出すものが1つも無くても、**その日のチャットがもう来ないと分かって
        # いる品は、空のまま行を残す。** 行が無いのは「まだ焼いていない」の印で、
        # 見張りはそれを見ている（頭の「まだ来ていないと、もう来ない」）。
        # 取り込み待ちの品は落としたままにする
        if not (st or there or talk or day in gone):
            continue
        rows.append(
            {
                "slug": slug,
                "people": st.get("people", 0),
                "msgs": st.get("msgs", 0),
                "mins": st.get("mins", 0),
                "there": there,
                "talk": talk,
            }
        )

    body = []
    for x in rows:
        talk = ", ".join(
            "{ v: %s, name: %s, icon: %s, text: %s }"
            % (ts_str(t["v"]), ts_str(t["name"]), ts_str(t["icon"]), ts_str(t["text"]))
            for t in x["talk"]
        )
        there = ", ".join(ts_str(t) for t in x["there"])
        body.append(
            "  %s: { people: %d, msgs: %d, mins: %d, there: [%s], talk: [%s] },"
            % (ts_str(x["slug"]), x["people"], x["msgs"], x["mins"], there, talk)
        )

    OUT_TS.write_text(HEADER + "\n".join(body) + FOOTER, encoding="utf-8")
    print(
        f"{OUT_TS} … {len(rows)}品 / 引用 {sum(len(x['talk']) for x in rows)}件 / "
        f"住人の出た品 {sum(1 for x in rows if x['there'])} / "
        # 作った日のチャットがもう来ない品。**数を出しておく**——黙って増えると、
        # 「焼けている」と「中身がある」の区別がまた付かなくなる
        f"数字の取れない品 {sum(1 for x in rows if not x['people'])}"
    )
    return unfilled(OUT_TS.read_text(encoding="utf-8"))


def unfilled(baked: str) -> list[str]:
    """**チャットが来る配信なのに、人数が 0 のまま焼かれている品。** 焼き込みの字から読む。

    取り置きが古いまま焼くと、チャットの書き起こしがあるのに「0人・0コメント」が
    本番に出る（2026-12 に6品がそうなっていた。BigQuery を引けないセッションで足した品で、
    毎晩の焼き直しは取り置きを焼き直すだけだった）。**画面は赤くならない。**
    なので焼く道具と `stale_content_watch.py` の両方から、この1つの判定を呼ぶ。

    空でよいのは `kitchen_no_chat.json` の配信（YouTube 側にチャットの記録そのものが無い）だけ。
    行そのものが無い品（取り込み待ち）は、ここでは数えない（凍りの見張りの `KEYS` が見る）。
    """
    gone = {r["v"] for r in load("kitchen_no_chat.json")}
    day_of = {r["slug"]: cook_day(r) for r in recipes()}
    out = []
    # **字で読むのは `ts_read` の1本だけ**（正規表現を生やさない）
    for slug, val in ts_read.read_map(baked, "KITCHEN_TALK"):
        people = ts_read.fields(val).get("people", "")
        if people.isdigit() and int(people) == 0 and day_of.get(slug) not in gone:
            out.append(slug)
    return out


# ---------------------------------------------------------------- BigQuery から取り直す

BYTES_CAP = 1_000_000_000  # 1回の SQL が読んでよい上限（1GB）
DOWN, REFUSED, UNFILLED = 3, 4, 5


class Refused(Exception):
    """BigQuery には届いたが、取り置きに書いてはいけない中身だった。"""


def _write_json(name: str, data) -> None:
    (DATA / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _write_no_chat(rows: list[dict]) -> None:
    """`kitchen_no_chat.json` は1行1件の形で置いてある。その形のまま書く。"""
    body = ",\n".join(
        "  { " + ", ".join(f'"{k}": {ts_str(r[k])}' for k in ("v", "status", "err", "d")) + " }"
        for r in rows
    )
    (DATA / "kitchen_no_chat.json").write_text("[\n" + body + "\n]\n" if rows else "[]\n", encoding="utf-8")


def fetch(client=None, bq=None, icon_of=None) -> dict:  # どれも見張りが偽物を渡すため
    """4つの SQL を回して、**メモリの上で**結果を組む。ここでは1バイトも書かない。

    返すのは `{"stats": …, "residents": …, "icons": …, "no_chat": …, "bytes": {…}}`。
    書くのは `store()` で、4つとも取れたあとにまとめて。途中で落ちて
    取り置きが半分だけ新しい、にしないため。
    """
    if bq is None:
        from google.cloud import bigquery as bq  # noqa: PLC0415 引くときだけ要る
    if client is None:
        client = bq.Client(project=os.environ.get("BQ_PROJECT_ID") or "live-streaming-d3cac")

    vids = sorted({s["v"] for r in recipes() for s in r["streams"]})
    if icon_of is None:
        from icon_book import icons_by_channel  # noqa: PLC0415 引くときだけ要る

        icon_of = icons_by_channel()
    chans = sorted(icon_of)
    names = sorted({q["name"] for qs in json.loads(PICKS.read_text(encoding="utf-8"))["picks"].values() for q in qs})
    for v in vids:
        if not re.fullmatch(r"[A-Za-z0-9_-]{11}", v):
            raise Refused(f"videoId の形が違います: {v}")

    used: dict[str, int] = {}

    def run(tag: str, sql: str, **arrays) -> list:
        params = [bq.ArrayQueryParameter(k, "STRING", v) for k, v in arrays.items()]
        cfg = bq.QueryJobConfig(query_parameters=params, maximum_bytes_billed=BYTES_CAP)
        job = client.query(sql, job_config=cfg)
        rows = [dict(r) for r in job.result()]
        used[tag] = int(job.total_bytes_billed or 0)
        print(f"  {tag}: {len(rows)}行 / 課金 {used[tag] / 1e6:.1f}MB")
        return rows

    stats = run("stats", SQL_STATS, vids=vids)
    # **チャンネルIDはここで絵の id に替える。** 取り置きは公開の置き場に入る
    residents = [
        {"video_id": r["video_id"],
         "icons": sorted({icon_of[c] for c in (r["chans"] or "").split(",") if c in icon_of})}
        for r in run("residents", SQL_RESIDENTS, vids=vids, chans=chans)
    ]
    icons = run("icons", SQL_ICONS, names=names)
    no_chat = run("no_chat", SQL_NOCHAT, vids=vids)
    return {
        "stats": stats, "residents": residents, "icons": icons, "no_chat": no_chat,
        "vids": vids, "bytes": used,
    }


def store(got: dict) -> None:
    """取れた中身を取り置きに書く。**書く前に、書いてはいけない形を断る**（`Refused`）。"""
    old = {r["v"]: r for r in load("kitchen_video_stats.json")}
    new = {
        r["video_id"]: {"v": r["video_id"], "msgs": r["msgs"], "people": r["people"],
                        "paid": r["paid"], "mins": r["mins"]}
        for r in got["stats"]
    }
    # 0行で返った晩は、チャットが消えたのではなく、引けていない。0 を焼くと全品が空になる
    if not new:
        raise Refused("動画ごとの数字が0行で返りました（取り置きは前のまま）")
    # 取り込み直しの途中などで大きく縮んだ晩は書かない。数字は増えるのが正常
    shrunk = [v for v, o in old.items()
              if v in got["vids"] and o["msgs"] >= 50 and new.get(v, {}).get("msgs", 0) < o["msgs"] * 0.5]
    if shrunk:
        raise Refused(f"コメント数が半分未満に縮んだ配信が {len(shrunk)}本あります: {', '.join(shrunk)}")

    # 引いていない配信（recipes.ts から消えた品の分）は残す。引いたぶんは丸ごと入れ替える
    stats = {**{v: o for v, o in old.items() if v not in got["vids"]}, **new}
    _write_json("kitchen_video_stats.json",
                sorted(stats.values(), key=lambda r: (-r["msgs"], r["v"])))

    res_old = load("kitchen_residents.json")
    res = {v: c for v, c in res_old.items() if v not in got["vids"]}
    res.update({r["video_id"]: r["icons"] for r in got["residents"] if r["icons"]})
    _write_json("kitchen_residents.json", dict(sorted(res.items())))

    # アイコンは、取れた人だけ入れ替える（取れなかった人の前の URL は残す）
    icons = load("kitchen_icons.json")
    icons.update({r["author_name"]: r["pic"] for r in got["icons"] if r["pic"]})
    _write_json("kitchen_icons.json", dict(sorted(icons.items())))

    _write_no_chat([{"v": r["video_id"], "status": r["status"], "err": r["err"], "d": r["d"]}
                    for r in got["no_chat"]])


def refresh() -> int:
    """取り直して、焼く。**落ちても、焼き直しの他の本を巻き込まない**（終わりかたは頭の表）。"""
    code = 0
    try:
        got = fetch()
        store(got)
        total = sum(got["bytes"].values())
        print(f"取り置きを取り直しました（課金 合計 {total / 1e6:.1f}MB / 上限 {BYTES_CAP / 1e6:.0f}MB・1回あたり）")
    except Refused as e:
        print(f"::warning::台所の取り置きを書きませんでした（前のまま）: {e}")
        code = REFUSED
    except Exception as e:  # noqa: BLE001 資格情報・通信・権限・上限超え。名前だけ出す
        kind = type(e).__name__
        print(f"::warning::BigQuery から台所の数字を取れませんでした（{kind}）。取り置きは前のままで焼きます")
        code = REFUSED if "BadRequest" in kind else DOWN
    bad = build()
    if bad:
        print(f"::error::チャットが来る配信なのに人数が 0 の品が {len(bad)} 品あります: {', '.join(bad)}")
        return REFUSED if code == REFUSED else UNFILLED
    return code


HEADER = '''/**
 * 作った料理の1枚に出す「その日の台所」。**手で直さない。**
 * `python/build_kitchen_talk.py` が BigQuery のチャットから焼く。
 *
 * `people` `msgs` `mins` は、その品を**作った日**の配信の数字
 * （企画会議や買い出しは別の日なので混ぜない）。
 * `there` はその日コメントしていた人のうち、島に絵のある人のキャラクター。
 * `talk` は書かれたままの引用。**1文字も直さない**（`docs/island-design.md` 1章の例外）。
 */
export type KitchenTalkQuote = {
  /** その言葉が出た配信 */
  v: string;
  /** YouTube の表示名 */
  name: string;
  /** YouTube のアイコン。取れなかったときは空 */
  icon: string;
  /** 書かれたままの本文 */
  text: string;
};

export type KitchenTalk = {
  /** その日、チャットに書いた人の数 */
  people: number;
  /** その日のコメントの数 */
  msgs: number;
  /** 最初と最後のコメントの間（分）。配信のおおよその長さ */
  mins: number;
  /** その日いた住人のキャラクター（`content/residents.ts` の icon） */
  there: string[];
  /** その日の声 */
  talk: KitchenTalkQuote[];
};

const KITCHEN_TALK: Record<string, KitchenTalk> = {
'''

FOOTER = """};

export const kitchenTalk = (slug: string): KitchenTalk | undefined => KITCHEN_TALK[slug];
"""


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true", help="BigQuery から取り置きを取り直して、焼く（毎晩）")
    ap.add_argument("--build", action="store_true", help="取り置きのまま焼く")
    ap.add_argument("--check", action="store_true", help="焼いてある kitchenTalk.ts の、空の品を数える")
    ap.add_argument("--sql", action="store_true", help="取り直す SQL を出す")
    a = ap.parse_args()
    if a.sql:
        print(SQL_STATS, SQL_RESIDENTS, SQL_ICONS, SQL_NOCHAT)
    elif a.check:
        bad = unfilled(OUT_TS.read_text(encoding="utf-8"))
        print(f"チャットが来る配信なのに人数が 0 の品: {len(bad)}品 {', '.join(bad)}")
        sys.exit(UNFILLED if bad else 0)
    elif a.refresh:
        sys.exit(refresh())
    else:
        bad = build()
        if bad:
            print(f"::error::チャットが来る配信なのに人数が 0 の品が {len(bad)} 品あります: {', '.join(bad)}")
            sys.exit(UNFILLED)
