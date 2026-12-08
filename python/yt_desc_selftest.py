"""`python/yt_desc.py`（配信アーカイブの説明欄の塊）の見張り。**本物の YouTube にも BigQuery にも出ない。**

    python3 python/yt_desc_selftest.py

見るもの:

1. 作った説明欄で、北欧旅ナウの行・古い家・`#PRISMLiveStudio` の字・前の塊が消える（頭にあっても末尾にあっても）
2. あやとの字が1字も変わらない・並びも変わらない
3. 2回かけても同じ（冪等）。📍 が替わった日は、前の 📍 が残らない
4. 頭は 📍 の1行だけ、📝 と 🏝 は末尾（ADR 0049）
5. **本物の滞在の表で**: 12/08 の配信はベオグラード・12/19 のつもりの日付ならドゥブロヴニク・北欧旅の日は北欧旅の面・
   国境の日は入った国。切りかたは島の `site/lib/guideDay.ts` をそのまま node で呼ぶ（写しを持たない）
6. 書く口が、題・カテゴリ・タグを読んだまま送り返す（送らないとタグが消える）

最後に、守りを1本ずつ外した自分を子として起こし（`YT_DESC_BREAK=<札>`）、**どれも赤くなる**ことを見る。
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import yt_desc as Y  # noqa: E402

S = Y.SITE
PIN = f"📍ベオグラード観光ガイド・見どころマップ（あやと島） {S}/travel/serbia/belgrade"
ART = f"📝ベオグラードの物価 {S}/travel/serbia/belgrade/prices"
TOP = Y.TOP_LINE
BLOCK = [PIN, ART, TOP]

# PRISM のひな形の形（中身は作りもの。本物の説明欄はここに置かない）
TEMPLATE = "\n".join([
    "今日はベオグラードを歩きます！",
    "",
    "北欧旅ナウ👇",
    "https://live-streaming-d3cac.web.app/nordic",
    "",
    "投げ銭はこちら",
    "https://doneru.jp/example",
    "",
    "#あやと #PRISMLiveStudio",
])
TEMPLATE_WANT = "\n".join([
    PIN,
    "",
    "今日はベオグラードを歩きます！",
    "",
    "投げ銭はこちら",
    "https://doneru.jp/example",
    "",
    "#あやと",
    "",
    ART,
    TOP,
])
# 前に置いた塊（ソフィアの手の1行・頭の3行の形・末尾の形）と、古い家の別名
OLD_BLOCK = "\n".join([
    f"📍ソフィア観光ガイド・見どころマップ（あやと島） {S}/travel/bulgaria/sofia",
    f"📝ソフィアの物価 {S}/travel/bulgaria/sofia/prices",
    f"🏝️配信まるわかり「あやと島」 {S}",
    "",
    "📍ベオグラード要塞にいます",          # あやとの字（島を指していない）は残す
    "",
    "",
    "北欧旅なう https://live-streaming-d3cac.firebaseapp.com/nordic",
    "  字下げした行も　そのまま  ",
    "#PRISMLiveStudio",
    "",
    f"🏝配信まるわかり「あやと島」 {S}",
])
OLD_BLOCK_REST = "\n".join([
    "📍ベオグラード要塞にいます",
    "",
    "",
    "  字下げした行も　そのまま  ",
])

fails: list[str] = []


def check(name: str, ok: bool) -> None:
    print(("ok   " if ok else "FAIL ") + name)
    if not ok:
        fails.append(name)


def in_order(orig: str, out: str) -> bool:
    """もとの行のうち消さない行が、1字も変わらず同じ順で out に在るか"""
    keep = [ln for ln in orig.split("\n")
            if ln.strip() and not ln.strip().startswith(Y.BLOCK_HEADS) and "北欧旅" not in ln
            and "live-streaming-d3cac" not in ln and "#PRISMLiveStudio" not in ln]
    lines = out.split("\n")
    i = 0
    for ln in lines:
        if i < len(keep) and ln == keep[i]:
            i += 1
    return i == len(keep)


def text_checks() -> None:
    got = Y.want(TEMPLATE, BLOCK)
    check("1. ひな形: 北欧旅ナウ・古い家・PRISM が消え、塊が付く", got == TEMPLATE_WANT)
    check("1. 前の塊・なう・firebaseapp・PRISM だけの行が消える（頭でも末尾でも）",
          Y.strip_old(OLD_BLOCK) == OLD_BLOCK_REST)
    check("2. あやとの字が1字も変わらず、同じ順で残る", in_order(TEMPLATE, got) and in_order(OLD_BLOCK, Y.want(OLD_BLOCK, BLOCK)))
    check("2. もとから続いていた空行は触らない", "📍ベオグラード要塞にいます\n\n\n" in Y.want(OLD_BLOCK, BLOCK))
    for d in (TEMPLATE, OLD_BLOCK, "", "1行だけ", TEMPLATE_WANT):
        w = Y.want(d, BLOCK)
        check(f"3. 2回かけても同じ（{d[:6]!r}）", Y.want(w, BLOCK) == w)
    other = [f"📍セルビアの旅の記録（あやと島） {S}/travel/serbia", TOP]
    w2 = Y.want(Y.want(TEMPLATE, BLOCK), other)
    check("3. 塊が替わった日は前の塊が残らない", w2 == Y.want(TEMPLATE, other) and "belgrade" not in w2)
    check("4. 頭は 📍 の1行だけ、📝 と 🏝 は末尾", got.split("\n")[0] == PIN and got.split("\n")[1] == ""
          and got.split("\n")[-2:] == [ART, TOP])
    nopin = Y.want(TEMPLATE, [ART, TOP])
    check("4. 📍 が無い日は頭に何も置かない", nopin.startswith("今日はベオグラード") and nopin.endswith(f"{ART}\n{TOP}"))
    check("4. 説明欄が空なら塊だけ", Y.want("", [TOP]) == TOP)
    check("上限: 5,000 バイトを超えるものを数える", Y.too_long("あ" * 1667) and not Y.too_long("あ" * 1666))
    check("題: 島の名前の尻尾を落とす", Y.clean_title("ソフィアの物価【2026年11月】｜あやと島") == "ソフィアの物価【2026年11月】")
    check("日: actualStartTime を日本時間の日に", Y.jst_day("2026-12-07T15:30:00Z") == "2026-12-08")


def island(spans, pages) -> Y.Island:
    names, _, entries = Y.read_cities()
    import stays as ST
    countries = {c["slug"]: c["name"] for c in ST.read_countries()}
    for r in ST.read_stays_ts():
        if r.get("name"):
            countries.setdefault(r["country"], r["name"])
    return Y.Island(spans, pages, names, entries, countries, "/island/nordic",
                    {"v1": ["/travel/serbia/belgrade/a", "/travel/bulgaria/sofia/b", "/travel/serbia/belgrade/c",
                            "/travel/serbia/belgrade"]},
                    {"/travel/serbia/belgrade/a": "A", "/travel/bulgaria/sofia/b": "B", "/travel/serbia/belgrade/c": "C"})


def place_checks() -> None:
    import stays as ST
    rows = ST.read_stays_ts()
    _, drafts, _ = Y.read_cities()
    nordic = next(((c["from"], c["to"]) for c in ST.read_chapters_ts() if c.get("slug") == "nordic"), None)
    spans = Y.spans_of(rows, drafts, nordic)
    every = {"/island/nordic"} | {f"/travel/{r['country']}" for r in rows} | {
        f"/travel/{r['country']}/{g['city']}" for r in rows for g in r.get("guides") or [] if g.get("city")}
    isl = island(spans, every)
    want = {
        "2026-12-08": f"📍ベオグラード観光ガイド・見どころマップ（あやと島） {S}/travel/serbia/belgrade",
        "2026-12-19": f"📍ドゥブロヴニク観光ガイド・見どころマップ（あやと島） {S}/travel/croatia/dubrovnik",
        "2026-12-18": f"📍スプリト観光ガイド・見どころマップ（あやと島） {S}/travel/croatia/split",
        "2026-12-12": f"📍スプリト観光ガイド・見どころマップ（あやと島） {S}/travel/croatia/split",
        "2026-11-12": f"📍ソフィア観光ガイド・見どころマップ（あやと島） {S}/travel/bulgaria/sofia",
        "2026-09-15": f"📍北欧周遊の旅と配信（あやと島） {S}/island/nordic",
        "2025-04-01": f"📍トルコの旅の記録（あやと島） {S}/travel/turkey",
    }
    for day, line in want.items():
        got = Y.pin(day, isl)
        check(f"5. 本物の表で {day} は {line.split(' ')[0]}", bool(got) and got[1] == line)
    check("5. 滞在の無い日は 📍 を出さない", Y.pin("2024-12-30", isl) is None)
    nocity = island(spans, every - {"/travel/serbia/belgrade"})
    got = Y.pin("2026-12-08", nocity)
    check("5. 街の面が sitemap に無ければ国の面", bool(got) and got[0] == "/travel/serbia")
    check("5. 国の面も無ければ 📍 を出さない", Y.pin("2026-12-08", island(spans, set())) is None)
    fake = [{"country": "france", "from": "2030-01-01", "to": "2030-01-10", "guides": [{"city": "paris"}]}]
    sp = Y.spans_of(fake, {("france", "paris")}, None)
    s = Y.place_on("2030-01-05", sp)
    check("5. 下書きの街は指さない（国の面へ）", s is not None and s.kind == "country")
    b = Y.block_for("v1", "2026-12-08", isl)
    check("📝 は記事を最大2本・📍 の街の記事が先・📍 と同じ面を重ねない",
          b == [want["2026-12-08"], f"📝A {S}/travel/serbia/belgrade/a", f"📝C {S}/travel/serbia/belgrade/c", TOP])


def update_checks() -> None:
    sent = []

    class Fake(Y.YouTube):
        def call(self, method, path, body=None, units=1):
            sent.append(body)
            return {}

    v = {"id": "abcdefghijk", "snippet": {"title": "題", "description": "前", "categoryId": "19",
                                          "tags": ["a", "b"], "defaultLanguage": "ja", "liveBroadcastContent": "none"}}
    Fake("t").update(v, "後")
    sn = (sent[0] or {}).get("snippet", {})
    check("6. 書く口が題・カテゴリ・タグ・言語を読んだまま送り返す",
          sn == {"title": "題", "description": "後", "categoryId": "19", "tags": ["a", "b"], "defaultLanguage": "ja"})
    after = {"id": v["id"], "snippet": {**v["snippet"], "description": "後"}, "desc": "後"}
    check("6. 読み直しがちょうど同じなら通る", Y.same_after(v, after, "後"))
    check("6. 読み直しが1字違えば落とす", not Y.same_after(v, {**after, "desc": "後 "}, "後"))
    check("6. 題が動いていれば、その欄の名前を返す",
          Y.diff_after(v, {**after, "snippet": {**after["snippet"], "title": "別"}}, "後") == ["title"])

    class Stale(Y.YouTube):
        """書いた直後の1回目だけ、前の説明欄を返す"""
        n = 0

        def videos(self, ids):
            Stale.n += 1
            return [{**after, "desc": "前" if Stale.n == 1 else "後"}]

    check("6. 書いた直後に古い説明欄が返っても、間を空けた読み直しで通る",
          Y.read_back(Stale("t"), [(v, "後")], lambda _: None, waits=(0, 0)) == [])
    check("6. 最後まで違えば落ちたに数える",
          Y.read_back(Stale("t"), [(v, "別")], lambda _: None, waits=(0, 0)) == ["abcdefghijk"])


DRILLS = ("block", "now", "old", "prism", "squash", "split", "nordic", "border", "draft", "keep")


def drills() -> None:
    for d in DRILLS:
        env = {**os.environ, "YT_DESC_BREAK": d, "YT_DESC_SELFTEST_CHILD": "1"}
        r = subprocess.run([sys.executable, __file__], env=env, capture_output=True, text=True, timeout=300)
        check(f"対照: 守り {d} を外すと赤くなる", r.returncode != 0)


def main() -> int:
    text_checks()
    place_checks()
    update_checks()
    if not os.environ.get("YT_DESC_SELFTEST_CHILD"):
        drills()
    print(f"\n{len(fails)} 件落ちた" if fails else "\nぜんぶ通った")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
