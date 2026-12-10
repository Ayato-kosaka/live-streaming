"""**Search Console の数を、面と語の組で深く読んで、生のまま出す。**（SEO の「測る段」。#1262）

    python3 python/seo_gsc_deep.py --out <置き場> [--months 16] [--inspect N]

週の表（`seo_weekly.py`）は**狙う語だけ**を出す（公開のログ・issue に語を出さないため）。
こちらは**打たれた語ぜんぶ**を読む。語には人の名前が混ざりうるので、**ここでは1字もログに出さない**。
出すのは `--out` に置くファイルだけで、そのあとの `seo_gsc_deep.yml` が**暗号化して**作業枝に置く
（公開のリポジトリに平文を置かない。`docs/shorts.md` の「途中の結果は暗号化して作業枝」と同じ形）。

## 置くもの（`--out` の中。どれも JSON）

| ファイル | 中身 |
| --- | --- |
| `meta.json` | 読んだ日・期間・島の sitemap の数・読めなかった節（理由の字だけ） |
| `sitemaps.json` | `sitemaps.list` の返事そのまま（`contents` の型ごとの送った数・載った数を含む） |
| `sitemap_urls.json` | 本番の sitemap.xml の `<loc>` |
| `inspect.json` | URL 検査（sitemap の全面＋表示の出ている面）。`indexStatusResult` の要るところだけ |
| `web_page_query.json` | 面×語（web）。`[page, query, clicks, impressions, position]` |
| `web_page.json` / `web_query.json` / `web_date.json` | 面だけ／語だけ／日ごと（web）。伏せられた語の分は面だけの表に残る |
| `image_page_query.json` ほか | 画像検索（同じ形） |
| `discover_page.json` / `discover_date.json` | Discover（面だけ。語は無い） |

## なぜ週の表と別の道具か

週の表は**公開に出す表**で、狙う語しか出さない。こちらは**非公開で全部読む**。同じ読み口
（`seo_weekly.py` の `http`・`google_token`・`sitemap_urls`）を使い、物差しを2本作らない。

## 上限

URL 検査は 1日 2,000・1分 600（4本並べて 1分 50回ほど。`seo_weekly.INSPECT_*` と同じ）。
401/403/429 は続けても同じなので、そこで止める（読めた分は置く）。

## ログ

数と節の名前と理由の字だけ。**面の道も語も出さない**（面の道は島の中の公開の道だが、
表示の出ている面を並べると「どの面が検索に出ているか」の一覧になるので、ここでは数にとどめる）。
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import seo_weekly as W  # noqa: E402

ROWS = 25000


def query_all(con: W.Console, start: date, end: date, dims: list[str], kind: str) -> list[list]:
    """searchAnalytics を最後まで読んで `[*keys, clicks, impressions, position]` の行にする"""
    out: list[list] = []
    start_row = 0
    while True:
        body = {"startDate": start.isoformat(), "endDate": end.isoformat(), "dimensions": dims,
                "type": kind, "rowLimit": ROWS, "startRow": start_row, "dataState": "all"}
        code, got, _ = W.http("POST", f"{W.API}/webmasters/v3/sites/{con._site()}/searchAnalytics/query",
                              con.token, body)
        con.calls += 1
        if code != 200 or not isinstance(got, dict):
            raise W.Unread(W.why(code, got))
        page = got.get("rows") or []
        for r in page:
            out.append([*(r.get("keys") or []), r.get("clicks", 0), r.get("impressions", 0),
                        round(r.get("position", 0), 2)])
        if len(page) < ROWS:
            return out
        start_row += len(page)


KEEP = ("verdict", "coverageState", "indexingState", "robotsTxtState", "pageFetchState",
        "googleCanonical", "userCanonical", "lastCrawlTime", "crawledAs", "sitemap")


def slim(st: dict) -> dict:
    d = {k: st[k] for k in KEEP if k in st}
    d["referring"] = len(st.get("referringUrls") or [])
    return d


def write(out: Path, name: str, data) -> None:
    (out / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--months", type=int, default=16)
    ap.add_argument("--inspect", type=int, metavar="N", help="URL 検査を N 面まで（試すとき）")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    cfg = json.loads(W.TARGETS.read_text(encoding="utf-8"))
    site, origin = cfg["site"], cfg["origin"]
    today = datetime.now(timezone.utc).date()
    end = today - timedelta(days=1)  # dataState=all で新しい日まで読む
    start = today - timedelta(days=int(a.months * 30.4))
    meta: dict = {"read_on": today.isoformat(), "start": start.isoformat(), "end": end.isoformat(),
                  "site": site, "unread": [], "calls": 0}
    unread: list[str] = meta["unread"]

    try:
        con = W.Console(site, W.google_token())
    except W.Unread as e:
        print(f"鍵が読めない: {e}")
        return 2

    def get(name: str, fn):
        try:
            v = fn()
            print(f"{name}: 読めた")
            return v
        except W.Unread as e:
            unread.append(f"{name}: {e}")
            print(f"{name}: 読めなかった（{e}）")
            return None

    jobs = [
        ("web_page_query", ["page", "query"], "web"),
        ("web_page", ["page"], "web"),
        ("web_query", ["query"], "web"),
        ("web_date", ["date"], "web"),
        ("image_page_query", ["page", "query"], "image"),
        ("image_page", ["page"], "image"),
        ("image_query", ["query"], "image"),
        ("image_date", ["date"], "image"),
        ("discover_page", ["page"], "discover"),
        ("discover_date", ["date"], "discover"),
    ]
    page_rows: dict[str, list] = {}
    for name, dims, kind in jobs:
        rows = get(name, lambda d=dims, k=kind: query_all(con, start, end, d, k))
        if rows is None:
            continue
        write(out, f"{name}.json", rows)
        print(f"  行数 {len(rows)}")
        if name in ("web_page", "image_page", "discover_page"):
            page_rows[name] = rows

    sm = get("sitemaps", con.sitemaps)
    if sm is not None:
        write(out, "sitemaps.json", sm)
    urls = get("sitemap.xml", lambda: W.sitemap_urls(origin))
    if urls is not None:
        write(out, "sitemap_urls.json", urls)
        meta["sitemap_locs"] = len(urls)

    # URL 検査: sitemap の全面 ＋ 表示の出ている面（sitemap に無いものも）
    insp: dict[str, dict] = {}
    if urls is not None:
        seen_pages = {r[0] for rs in page_rows.values() for r in rs}
        todo = list(dict.fromkeys(list(urls) + sorted(seen_pages)))
        meta["inspect_todo"] = len(todo)
        meta["pages_with_impressions_not_in_sitemap"] = len([u for u in seen_pages if u not in set(urls)])
        if a.inspect is not None:
            todo = todo[:a.inspect]
        errs: list[str] = []

        def one(u: str):
            try:
                return u, slim(con.inspect(u)), None
            except W.Unread as e:
                return u, None, str(e)
            finally:
                time.sleep(W.INSPECT_PAUSE)

        first = one(todo[0]) if todo else None
        stop = bool(first and first[2] and first[2].startswith(("HTTP 401", "HTTP 403", "HTTP 429")))
        rest = [] if stop else todo[1:]
        with ThreadPoolExecutor(W.INSPECT_WORKERS) as ex:
            for u, st, err in ([first] if first else []) + list(ex.map(one, rest)):
                if err:
                    errs.append(err)
                else:
                    insp[u] = st
        write(out, "inspect.json", insp)
        meta["inspected"] = len(insp)
        if errs:
            unread.append(f"URL 検査: {len(errs)}面 読めなかった（{errs[0]}）")
        print(f"URL 検査: {len(insp)}/{len(todo)}面")

    meta["calls"] = con.calls
    write(out, "meta.json", meta)
    print(json.dumps({k: v for k, v in meta.items() if k != "unread"}, ensure_ascii=False))
    print(f"読めなかった節: {len(unread)}")
    return 0 if not unread else 1


if __name__ == "__main__":
    sys.exit(main())
