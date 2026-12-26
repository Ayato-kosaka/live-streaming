"""**`build_kitchen_talk.py` の取り直し（`--refresh`）と空の品の見張りが、本当に効くかを見る。**

    python3 python/build_kitchen_talk_selftest.py

BigQuery も資格情報も要らない（偽の client を渡す）。置き場は一時の写しで、
本物の `python/data/` は1バイトも触らない。終了コード 0=通った / 1=外した。

見るのは5つ。

1. 空の品の判定（`unfilled`）— 人数 0 は赤、`kitchen_no_chat.json` の配信は通る
2. 取り直した結果の書き込み（`store`）— 0行・大きく縮んだ晩は**書かない**
3. SQL の上限 — 4本とも `maximum_bytes_billed` = 1GB が付いている
4. 届かない晩（`refresh`）— 取り置きは前のまま・終了コード 3・焼き直しは続く
5. 本物の置き場の見張り（`stale_content_watch.kitchen_empty`）— 空の品があれば赤
"""

import json
import shutil
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_kitchen_talk as bk  # noqa: E402
import stale_content_watch as sw  # noqa: E402

FAILS: list[str] = []


def ck(ok: bool, what: str) -> None:
    print(("  ok  " if ok else "  NG  ") + what)
    if not ok:
        FAILS.append(what)


def snapshot(d: Path) -> dict[str, bytes]:
    return {p.name: p.read_bytes() for p in sorted(d.glob("kitchen_*.json"))}


class FakeJob:
    def __init__(self, rows):
        self._rows = rows
        self.total_bytes_billed = 1234

    def result(self):
        return iter(self._rows)


class FakeClient:
    """4本の SQL に、決めた行を返す。渡された設定を控える。"""

    def __init__(self, by_table, fail=None):
        self.by_table, self.fail, self.cfgs = by_table, fail, []

    def query(self, sql, job_config=None):
        if self.fail:
            raise self.fail
        self.cfgs.append(job_config)
        for key, rows in self.by_table.items():
            if key in sql:
                return FakeJob(rows)
        raise AssertionError("知らない SQL")


class FakeCfg:
    def __init__(self, query_parameters=None, maximum_bytes_billed=None):
        self.query_parameters, self.maximum_bytes_billed = query_parameters, maximum_bytes_billed


FAKE_BQ = SimpleNamespace(
    ArrayQueryParameter=lambda n, t, v: (n, t, list(v)), QueryJobConfig=FakeCfg
)

# 見本の対応。**本物のチャンネルIDは置かない**
FAKE_ICONS = {"UCmihon00000000000000001": "mihon-b", "UCmihon00000000000000002": "mihon-a"}


def tables(day: str, msgs: int | None = None) -> dict:
    # いま入っている数字をそのまま返し、対象の1本だけ値を変える（ほかの本を縮ませない）
    old = [{"video_id": r["v"], "msgs": r["msgs"], "people": r["people"], "paid": r["paid"],
            "mins": r["mins"]} for r in bk.load("kitchen_video_stats.json") if r["v"] != day]
    was = {r["v"]: r["msgs"] for r in bk.load("kitchen_video_stats.json")}
    msgs = was.get(day, 100) + 1 if msgs is None else msgs
    return {
        "COUNTIF(event_type='TEXT')": old + [
            {"video_id": day, "msgs": msgs, "people": 7, "paid": 0, "mins": 90}],
        "STRING_AGG": [{"video_id": day, "chans": ",".join(FAKE_ICONS)}],
        "ARRAY_AGG": [],
        "last_error_code": [],
    }


def main() -> int:
    real_data, real_out = bk.DATA, bk.OUT_TS
    recs = bk.recipes()
    day = bk.cook_day(recs[0])
    slug = recs[0]["slug"]

    print("1. 空の品の判定")
    tmp = Path(tempfile.mkdtemp())
    try:
        d = tmp / "data"
        shutil.copytree(real_data, d, ignore=shutil.ignore_patterns("*"), dirs_exist_ok=True)
        for f in real_data.glob("kitchen_*.json"):
            shutil.copy(f, d / f.name)
        bk.DATA = d
        wrap = "const KITCHEN_TALK: Record<string, KitchenTalk> = {\n%s};\n"
        zero = f'  "{slug}": {{ people: 0, msgs: 0, mins: 0, there: [], talk: [] }},\n'
        full = f'  "{slug}": {{ people: 9, msgs: 50, mins: 60, there: [], talk: [] }},\n'
        ck(bk.unfilled(wrap % zero) == [slug], "人数 0 で、チャットが来る配信 → 赤")
        ck(bk.unfilled(wrap % full) == [], "人数が入っている → 通る")
        gone = d / "kitchen_no_chat.json"
        bk._write_no_chat([{"v": day, "status": "SKIPPED", "err": "NO_CHAT_FILE", "d": "2026-01-01"}])
        ck(bk.unfilled(wrap % zero) == [], "チャットがもう来ない配信（kitchen_no_chat.json）は空でよい")
        shutil.copy(real_data / "kitchen_no_chat.json", gone)

        print("2. 取り直した結果の書き込み")
        before = snapshot(d)
        client = FakeClient(tables(day))
        got = bk.fetch(client, FAKE_BQ, FAKE_ICONS)
        ck(len(client.cfgs) == 4, f"SQL は4本 {len(client.cfgs)}")
        ck(all(c.maximum_bytes_billed == 1_000_000_000 for c in client.cfgs),
           "4本とも maximum_bytes_billed が 1GB")
        bk.store(got)
        after = snapshot(d)
        ck(after["kitchen_video_stats.json"] != before["kitchen_video_stats.json"], "取れたら取り置きが動く")
        ck(f'"v": "{day}"' in after["kitchen_video_stats.json"].decode(), "取れた動画の行が入る")
        folk = after["kitchen_residents.json"].decode()
        ck(json.loads(folk)[day] == ["mihon-a", "mihon-b"], "その日いた住人は、絵の id で入る")
        ck(not any(c in folk for c in FAKE_ICONS), "チャンネルIDは取り置きに1つも入らない")
        ck(bk.fetch(FakeClient(tables(day)), FAKE_BQ, FAKE_ICONS)["bytes"]["stats"] == 1234, "読んだバイト数を控える")

        keep = snapshot(d)
        try:
            bk.store({**got, "stats": []})
            ck(False, "0行のとき断る")
        except bk.Refused:
            ck(snapshot(d) == keep, "0行のときは断り、取り置きは1バイトも動かない")
        try:
            small = [{**r, "msgs": 10} for r in got["stats"]]
            bk.store({**got, "stats": small})
            ck(False, "コメント数が半分未満に縮んだとき断る")
        except bk.Refused:
            ck(snapshot(d) == keep, "半分未満に縮んだときは断り、取り置きは1バイトも動かない")

        print("4. 届かない晩")
        bk.OUT_TS = tmp / "kitchenTalk.ts"
        keep = snapshot(d)

        def boom(*a, **k):
            raise RuntimeError("DefaultCredentialsError 相当")

        orig = bk.fetch
        bk.fetch = boom
        try:
            rc = bk.refresh()
        finally:
            bk.fetch = orig
        ck(rc in (bk.DOWN, bk.UNFILLED), f"届かない晩の終了コード {rc}（3 か、空の品が出れば 5）")
        ck(snapshot(d) == keep, "届かない晩は、取り置きが前のまま")
        ck(bk.OUT_TS.exists(), "届かなくても、焼き直しは続く（kitchenTalk.ts が出る）")

        print("5. 本物の置き場の見張り")
        ts = tmp / "kitchenTalk.ts"
        ts.write_text(wrap % zero, encoding="utf-8")
        ck(len(sw.kitchen_empty(ts)) == 1, "空の品があれば赤を1件返す")
        ts.write_text(wrap % full, encoding="utf-8")
        ck(sw.kitchen_empty(ts) == [], "空の品が無ければ何も返さない")
    finally:
        bk.DATA, bk.OUT_TS = real_data, real_out
        shutil.rmtree(tmp, ignore_errors=True)

    print()
    if FAILS:
        print(f"外したもの {len(FAILS)}件: " + " / ".join(FAILS))
        return 1
    print("ぜんぶ通った")
    return 0


if __name__ == "__main__":
    sys.exit(main())
