"""**授賞式へのリンクが、月末配信より先に出ないか**を見る。

    python3 python/monthly_review_gate_selftest.py
    # 0=通った / 1=見張りが鳴るべきところで鳴らない

`python/build_monthly.py` の `review_pages()` は、`public/` に授賞式のページが
在っても、**月末配信の次の日の 0:00（JST）より前は**その月を返さない
（`docs/spec/monthly-review.md` MR-31）。2026-11 は配信の前日にページを置き、
`/months` から先に答えが見えていた。

両側で取る（`docs/island-standards.md` §15）。「出さない」だけを見ると、
いつまでも出ない壊れ方でも緑になる。

| いつ | 出てほしい |
| --- | --- |
| 月末配信の日の 23:59 | その月は**出ない** |
| 次の日の 0:00 | その月が**出る** |
| 1ヶ月前 | 出ない |
"""
import datetime as dt
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_monthly as b  # noqa: E402


def main() -> int:
    bad = []
    have = {p.name[:4] + "-" + p.name[4:6] for p in b.PUBLIC_DIR.glob("??????_monthly_review.html")}
    finals = {x["key"]: x["final"] for x in b.periods()}
    keys = sorted(k for k in have if k in finals)
    if not keys:
        print("見るものが無い（授賞式のページが public/ に1枚も無い）")
        return 1
    for key in keys:
        final = dt.date.fromisoformat(finals[key])
        before = dt.datetime.combine(final, dt.time(23, 59), b.JST)
        after = dt.datetime.combine(final + dt.timedelta(days=1), dt.time(0, 0), b.JST)
        early = dt.datetime.combine(final - dt.timedelta(days=30), dt.time(12, 0), b.JST)
        if key in b.review_pages(before):
            bad.append(f"{key}: 月末配信の日 {final} の 23:59 にもうリンクが出る（フライング）")
        if key not in b.review_pages(after):
            bad.append(f"{key}: 次の日の 0:00 を過ぎてもリンクが出ない")
        if key in b.review_pages(early):
            bad.append(f"{key}: 1ヶ月前にリンクが出る")
    for x in bad:
        print("✕", x)
    print(f"{'○' if not bad else '✕'} 授賞式 {len(keys)} 枚、リンクの出る日を両側で見た（ずれ {len(bad)}件）")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
