"""**検索と AI の入口を数える道具（`python/seo_audit.py`）の、線の引きかたを当てる。**

    python3 python/seo_audit_selftest.py

    BREAK=canon    python3 python/seo_audit_selftest.py  # canonical を「いつも在る」と読む足にする
    BREAK=dup      python3 python/seo_audit_selftest.py  # sitemap の重複を数えない足にする
    BREAK=lastmod  python3 python/seo_audit_selftest.py  # 更新日が1通りでも「ばらけている」と読む
    BREAK=type     python3 python/seo_audit_selftest.py  # 構造化データの型を「いつも在る」と読む
    BREAK=time     python3 python/seo_audit_selftest.py  # datetime を「いつも在る」と読む
    BREAK=zero     python3 python/seo_audit_selftest.py  # 測れなかった線を「通った」にする
    BREAK=html     python3 python/seo_audit_selftest.py  # 手元の口で `.html` を先に試さない
    BREAK=glob     python3 python/seo_audit_selftest.py  # noindex の glob を「何にでも当たる」にする
    BREAK=short    python3 python/seo_audit_selftest.py  # 題と一文の長さを「いつも長い」と読む
    BREAK=yt       python3 python/seo_audit_selftest.py  # YouTube へのリンクを「いつも在る」と読む
    BREAK=alt      python3 python/seo_audit_selftest.py  # main の絵の alt を「いつも在る」と読む
    BREAK=unlinked python3 python/seo_audit_selftest.py  # 親の街の面が「どの記事も指している」と読む
    BREAK=photo    python3 python/seo_audit_selftest.py  # 中身の写真の alt を「いつも在る」と読む
    BREAK=ldimg    python3 python/seo_audit_selftest.py  # Article の image を「いつも在る」と読む
    BREAK=big      python3 python/seo_audit_selftest.py  # HTML の量を「いつも 0」と読む

終了コード 0=通った / 1=落ちた / **2=数えるものが無い**（`docs/island-standards.md` §15）。

**本番にも外にも出ない。** 手元の空いた口（127.0.0.1）に偽の島を配って、そこへ道具を向ける。

## なぜ要るか

`seo_audit.py` は `--expect` を付けると判定器になる（配る前に手元の書き出しへ、
配ったあとに本番へ向ける）。**判定器が黙って通すようになると、
「canonical 149/149」と言いながら1面も見ていない**、がいちばん高くつく。

## 守りを1つずつ外す（偽の島のほうを壊す）

健全な偽の島では、線がぜんぶ通る。そこから**1か所だけ**壊して、
**壊した足の線だけが落ち、ほかの線は通る**ことを見る。「どれかが落ちた」では足りない
——別の線が身代わりに落ちているだけなら、その線は何も見ていない。

| 壊すところ | 落ちるはずの線 |
| --- | --- |
| `/about` の canonical を消す | `canonical=all` |
| `/kitchen/egg` の canonical を `/kitchen` に向ける | `canonical-other<=0` |
| sitemap に `/about` を2回載せる | `sitemap-dup=0` |
| sitemap の更新日を全部同じ値にする | `lastmod-distinct>=2` |
| 更新日を1つ、2999年にする | `lastmod-future=0` |
| 更新日を1つ、日付でない字にする | `lastmod-bad=0` |
| `<priority>` を付ける | `priority=0` |
| 表紙の `WebSite` を消す | `jsonld:/=WebSite` |
| `/about` の `ProfilePage` を消す | `jsonld:/about=ProfilePage+Person` |
| 表紙の `WebSite` から `name` を消す | `jsonld-bad=0` |
| `/kitchen` の `BreadcrumbList` を消す | `crumbs=jsonld` |
| `/kitchen` の `<time>` から `datetime` を消す | `time-plain<=0` |
| 道具の面を1つ、`X-Robots-Tag` なしで返す | `tools-noindex=all` |
| `/kitchen/egg` の題を短くする | `title-short<=0` |
| `/about` の一文を短くする | `desc-short<=0` |
| `/kitchen` の main の絵を alt 空にする | `img-main-blank<=0` |
| `/kitchen/egg` から YouTube へのリンクを外す | `youtube-none<=0` |
| `/llms.txt` を消す | `file:/llms.txt=200` |
| `/kitchen/egg` の `Article` から `author` を消す | `jsonld-bad=0` |
| 街の面 `/travel/bg/sofia` から記事 `/travel/bg/sofia/wine` へのリンクを外す | `article-unlinked=0` |
| 街の面の写真（`/photos/`）を alt 空にする（飾りの絵は alt を持ったまま） | `img-photo-blank=0` |
| 記事の `Article` から `image` を消す | `article-no-image=0` |
| 借りた写真だけの面に「あやとがその日に撮ったもの」と書く | `photo-claim=0` |
| 1面だけ HTML を 150KB にする（線は 100KB） | `html-max<=100000` |

## 測れないものを、通さない

sitemap が読めない・1面が 200 で返らない・線が名指しした面が無い・構造化データが1つも無い・
道具の面が1つも返らない・読めない線——どれも **2**。0 でも 1 でもない。

## 足を1本ずつ抜く（道具のほうを壊す）

上は「偽の島を壊して、線が落ちるか」。こちらは逆に**道具の足を折って、この見張りが
赤くなるか**（§15「対照は、足の数だけ用意する」）。頭の `BREAK=` の8本。

## `firebase.json` の noindex は、道具の面にだけ当たるか

配信ヘッダは Hosting の層なので、手元の書き出しには出ない。**配る前に分かるのは、
glob が何に当たるか**まで。ここで3つ見る:

1. 道具の面（Expo の4面・古い授賞式・OBS の部品）に当たる
2. **島の面には1枚も当たらない**（`site/app/**/page.tsx` の道ぜんぶと、動く段の見本）
3. `public/` の HTML のうち当てていないものは、**理由つきで名指ししてある**（`LEFT_OPEN`）。
   `public/` に1枚足して何も決めなければ、ここが赤くなる
"""

from __future__ import annotations

import contextlib
import http.server
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
from pathlib import Path
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))

import seo_audit as SA  # noqa: E402

BREAK = os.environ.get("BREAK", "")
LEGS = ("canon", "dup", "lastmod", "type", "time", "zero", "html", "glob", "short", "yt", "alt",
        "unlinked", "photo", "ldimg", "big")
FAILED: list[str] = []
CHECKED = 0

# 待たない。向ける先は自分の口なので、連打を気にする相手がいない
SA.PAUSE = 0


def ok(name: str, got, want) -> None:
    global CHECKED
    CHECKED += 1
    if got == want:
        print(f"  ○ {name}: {got}")
        return
    FAILED.append(name)
    print(f"  ✕ {name}: {got}（欲しかったのは {want}）")


# ---- 足を抜く（対照）。本物の関数を差し替える ------------------------

if BREAK and BREAK not in LEGS:
    print(f"✕ 知らない BREAK={BREAK}（{' / '.join(LEGS)}）")
    sys.exit(2)

_measure, _facts, _types, _judge = SA.measure, SA.sitemap_facts, SA.ld_types, SA.judge


class _Every(set):
    """何を聞かれても「在る」と答える集まり（`BREAK=unlinked`）。並べたときは、本当に在るものだけ"""

    def __contains__(self, x) -> bool:
        return True

if BREAK in ("canon", "time", "short", "yt", "alt", "unlinked", "photo", "ldimg"):
    def _bent_measure(html, public_url, hosts):
        row = _measure(html, public_url, hosts)
        if BREAK == "unlinked":
            # どの面も、どの道でも指していることにする（「指しているか」を見ない足）
            row["_out"] = _Every(row["_out"])
        elif BREAK == "photo":
            row["img_photo_noalt"] = 0
        elif BREAK == "ldimg":
            row["article_noimage"] = 0
        elif BREAK == "canon":
            row.update(canon_count=1, canon_abs=1, canon_self=1)
        elif BREAK == "short":
            row.update(title_len=max(row["title_len"], 99), desc_len=max(row["desc_len"], 99))
        elif BREAK == "yt":
            row["links_youtube"] = max(1, row["links_youtube"])
        elif BREAK == "alt":
            row["img_main_noalt"] = 0
        else:
            row["time_datetime"] = max(1, row["time_datetime"])
        return row
    SA.measure = _bent_measure

if BREAK == "big":
    _fetch_page = SA.fetch_page

    def _bent_fetch_page(base, e, try_html):
        row = _fetch_page(base, e, try_html)
        row["html_bytes"] = 0
        return row
    SA.fetch_page = _bent_fetch_page

if BREAK in ("dup", "lastmod"):
    def _bent_facts(entries, now=None):
        sm = _facts(entries, now)
        if BREAK == "dup":
            sm["dup"] = []
        else:
            sm["distinct"] = max(sm["distinct"], 2)
        return sm
    SA.sitemap_facts = _bent_facts

if BREAK == "type":
    SA.ld_types = lambda blocks: (["WebSite", "ProfilePage", "Person", "BreadcrumbList"], 0)

if BREAK == "zero":
    SA.judge = lambda *a, **k: [(raw, "ok" if st == "na" else st, said) for raw, st, said in _judge(*a, **k)]

if BREAK == "html":
    SA.is_local = lambda base: False

if BREAK == "glob":
    SA.glob_re = lambda glob: re.compile(".*")


# ---- 偽の島 -----------------------------------------------------------

# sitemap が名乗る origin。**配っている口とは別のホスト**にしておく
# （道具は `<loc>` の道だけを取って `--base` に付け替える。その足も一緒に当たる）
SAYS = "https://fake-island.example"

LD_SITE = {"@context": "https://schema.org", "@type": "WebSite", "name": "偽の島", "url": SAYS}
LD_PROFILE = {"@context": "https://schema.org", "@type": "ProfilePage", "url": f"{SAYS}/about",
              "mainEntity": {"@type": "Person", "name": "だれか"}}
# 記事（`site/lib/jsonld.tsx` の `articleLd`。#1262）。`@graph` の形で、著者は島・島の持ち主が人
LD_ARTICLE = {"@context": "https://schema.org", "@graph": [{
    "@type": "Article", "headline": "卵サンド", "datePublished": "2025-02-03", "image": [f"{SAYS}/og/kitchen.png"],
    "author": {"@type": "Organization", "name": "偽の島", "founder": {"@type": "Person", "name": "だれか"}}}]}
# 同じ記事の名札から、絵（`image`）だけを抜いたもの（`article-no-image`）
LD_ARTICLE_BARE = {"@context": "https://schema.org", "@graph": [
    {k: v for k, v in LD_ARTICLE["@graph"][0].items() if k != "image"}]}


def ld_crumbs(*names: str) -> dict:
    """見えるパンくずと同じ並び。いちばん奥だけ `item` を持たない"""
    return {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n,
         **({"item": f"{SAYS}/x{i}"} if i + 1 < len(names) else {})}
        for i, n in enumerate(names)]}


DESC = ("偽の島の面の一文。検索結果に出る長さ（80字）に届くように、この面に何が在って、読んだ人がこれから何をするかを書いてある一文です。"
        "いつ・どこで・何をしたかの事実も足してある。")
YT = '<a href="https://www.youtube.com/@fake">配信</a>'
IMG = '<img src="/x.webp" alt="イラスト：卵サンドのスタンプ">'
# 中身の写真（借りた写真の置き場 `/photos/`）と、街の面から記事へのリンク（`img-photo-blank`・`article-unlinked`）
PHOTO = ('<img src="/travel/bg/photos/nevsky-960.webp" alt="金色の屋根の大聖堂"><a href="#">写真: <!-- -->だれか</a>'
         '<ul><li>写真は、ほかの人が撮ったもの</li></ul>')
TO_ARTICLE = '<a href="/travel/bg/sofia/wine">ホットワインの記事</a>'


def city(photo: str = PHOTO, link: str = TO_ARTICLE) -> str:
    """偽の街の面（`/travel/bg/sofia`）。飾りの絵（alt あり）・中身の写真・記事へのリンク"""
    return page("/travel/bg/sofia", ld=(LD_ARTICLE,), crumbs=("歩いた国", "ソフィア"), img=IMG + photo + link)


def page(path: str, *, canon: str | None = "self", ld: tuple = (), crumbs: tuple = (),
         times: str = '<time datetime="2026-08-21">2026/08/21</time>', title: str | None = None,
         desc: str = DESC, yt: str = YT, img: str = IMG) -> str:
    """偽の面1枚。`canon="self"` は自分の URL、`None` は無し、ほかはその道"""
    href = SAYS + ("" if path == "/" else path) if canon == "self" else (SAYS + canon if canon else "")
    blocks = list(ld) + ([ld_crumbs("島", *crumbs)] if crumbs else [])
    nav = ('<nav class="crumbs" aria-label="現在地"><a href="/">島</a>'
           + "".join(f"<span><i>›</i><b>{c}</b></span>" for c in crumbs) + "</nav>") if crumbs else ""
    return ("<!doctype html><html lang=\"ja\"><head><meta charset=\"utf-8\">"
            f"<title>{title or f'{path} の面 — 偽の島の、中身が分かる長さの題'}｜偽の島</title>"
            + (f'<meta name="description" content="{desc}">' if desc else "")
            + (f'<link rel="canonical" href="{href}">' if href else "")
            + "</head><body><main>" + nav + f"<h1>{path}</h1><p>本文。</p>{img}{times}"
            + "".join(f'<script type="application/ld+json">{json.dumps(b, ensure_ascii=False)}</script>'
                      for b in blocks)
            + f"</main><footer>{yt}</footer></body></html>")


def sitemap(rows: list[tuple[str, str]], extra: str = "") -> str:
    return ('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            + "".join(f"<url><loc>{SAYS}{'' if p == '/' else p}</loc>"
                      + (f"<lastmod>{m}</lastmod>" if m else "") + extra + "</url>" for p, m in rows)
            + "</urlset>")


HTML = "text/html; charset=utf-8"
ROWS = [("/", ""), ("/about", "2026-08-01"), ("/kitchen", "2026-11-09"), ("/kitchen/egg", "2025-02-03"),
        ("/travel/bg/sofia", "2026-11-20"), ("/travel/bg/sofia/wine", "2026-12-05")]
# 道具の面。**本物の `firebase.json` と `public/` から数えたもの**を、偽の島がヘッダつきで返す
WANT, LEFT = SA.tool_pages()


def island(**over) -> dict:
    """健全な偽の島。`over` で1か所だけ差し替える。

    置きかたは `python3 -m http.server` で書き出しを配ったときと同じにしてある:
    `/about` は無くて `/about.html` が在る。`/kitchen` は**下の段の置き場**でもあるので、
    301 → 置き場の一覧（200 の HTML。面ではない）。
    """
    pages = {
        "/": page("/", ld=(LD_SITE,)),
        "/about": page("/about", ld=(LD_PROFILE,), crumbs=("あやとのこと",)),
        "/kitchen": page("/kitchen", crumbs=("作った料理",)),
        "/kitchen/egg": page("/kitchen/egg", ld=(LD_ARTICLE,), crumbs=("作った料理", "卵サンド")),
        "/travel/bg/sofia": city(),
        "/travel/bg/sofia/wine": page("/travel/bg/sofia/wine", ld=(LD_ARTICLE,), crumbs=("歩いた国", "ソフィア", "ホットワイン")),
    }
    pages.update(over.get("pages", {}))
    site: dict[str, tuple] = {"/sitemap.xml": (200, "application/xml", over.get("sitemap", sitemap(ROWS)), {})}
    for path, body in pages.items():
        site["/" if path == "/" else path + ".html"] = (200, HTML, body, {})
    site["/kitchen"] = (301, HTML, "", {"Location": "/kitchen/"})
    site["/llms.txt"] = (200, "text/plain; charset=utf-8", "# 偽の島\n\n> 一文\n", {})
    site["/kitchen/"] = (200, HTML, "<html><head><title>Directory listing</title></head>"
                         "<body><h1>Directory listing for /kitchen/</h1></body></html>", {})
    for path in WANT:
        tag = {} if path in over.get("untagged", ()) else {"X-Robots-Tag": "noindex"}
        site[path] = (200, HTML, "<html><body>道具</body></html>", tag)
    for path in over.get("drop", ()):
        site.pop(path, None)
    site.update(over.get("raw", {}))
    return site


class Fake(http.server.BaseHTTPRequestHandler):
    site: dict = {}

    def _answer(self, with_body: bool) -> None:
        st, ctype, body, heads = self.site.get(urlsplit(self.path).path, (404, HTML, "<h1>404</h1>", {}))
        data = body.encode("utf-8")
        self.send_response(st)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        for k, v in heads.items():
            self.send_header(k, v)
        self.end_headers()
        if with_body:
            self.wfile.write(data)

    def do_GET(self):  # noqa: N802
        self._answer(True)

    def do_HEAD(self):  # noqa: N802
        self._answer(False)

    def log_message(self, *args):
        pass


SRV = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fake)
threading.Thread(target=SRV.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{SRV.server_address[1]}"

# 健全な偽の島で、ぜんぶ通るはずの線
LINES = ["canonical=all", "canonical-other<=0", "sitemap-dup=0", "priority=0", "lastmod-distinct>=2",
         "lastmod-future=0", "lastmod-bad=0", "jsonld:/=WebSite", "jsonld:/about=ProfilePage+Person",
         "jsonld-bad=0", "crumbs=jsonld", "time-plain<=0", "tools-noindex=all",
         "jsonld:/kitchen/egg=Article", "title-short<=0", "desc-short<=0", "img-main-blank<=0", "youtube-none<=0",
         "file:/llms.txt=200", "article-unlinked=0", "img-photo-blank=0", "article-no-image=0", "photo-claim=0",
         "html-max<=100000"]


def run(site: dict, lines: list[str] | None = None) -> tuple[int, list[str], list[str]]:
    """道具を偽の島へ向ける。（終了コード, 落ちた線, 測れなかった線）"""
    Fake.site = site
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        code = SA.main(["--base", BASE, "--no-site", "--expect", ",".join(lines or LINES)])
    marks = re.findall(r"^  ([○×？]) (\S+)  ", out.getvalue().split("== 合否（--expect） ==")[-1], re.M)
    return code, [t for m, t in marks if m == "×"], [t for m, t in marks if m == "？"]


# ---- 1. 健全な偽の島 --------------------------------------------------

print("[1] 健全な偽の島では、線がぜんぶ通る")
if not WANT:
    print("✕ `firebase.json` から、noindex を付ける道具の面が1つも読めない。数えられないので 2 で止めます")
    sys.exit(2)
code, ng, na = run(island())
ok("終了コード", code, 0)
ok("落ちた線", ng, [])
ok("測れなかった線", na, [])


# ---- 2. 守りを1つずつ外す ---------------------------------------------

print("[2] 守りを1つ外すと、その足の線だけが落ちる")
P = island  # 短く書くため
FAULTS: list[tuple[str, dict, str]] = [
    ("canonical 無し", {"pages": {"/about": page("/about", canon=None, ld=(LD_PROFILE,), crumbs=("あやとのこと",))}},
     "canonical=all"),
    ("canonical が別の面", {"pages": {"/kitchen/egg": page("/kitchen/egg", canon="/kitchen", ld=(LD_ARTICLE,),
                                                         crumbs=("作った料理", "卵サンド"))}},
     "canonical-other<=0"),
    ("sitemap の重複", {"sitemap": sitemap(ROWS + [("/about", "2026-08-01")])}, "sitemap-dup=0"),
    ("更新日が1通り", {"sitemap": sitemap([(p, "2026-11-13T13:43:09.000Z") for p, _ in ROWS])}, "lastmod-distinct>=2"),
    ("更新日が未来", {"sitemap": sitemap(ROWS[:3] + [("/kitchen/egg", "2999-01-01")] + ROWS[4:])}, "lastmod-future=0"),
    ("更新日が読めない", {"sitemap": sitemap(ROWS[:3] + [("/kitchen/egg", "きのう")] + ROWS[4:])}, "lastmod-bad=0"),
    ("priority つき", {"sitemap": sitemap(ROWS, "<priority>0.8</priority>")}, "priority=0"),
    ("`WebSite` 無し", {"pages": {"/": page("/")}}, "jsonld:/=WebSite"),
    ("`ProfilePage` 無し", {"pages": {"/about": page("/about", crumbs=("あやとのこと",))}},
     "jsonld:/about=ProfilePage+Person"),
    ("必須の欄が無い", {"pages": {"/": page("/", ld=({k: v for k, v in LD_SITE.items() if k != "name"},))}},
     "jsonld-bad=0"),
    ("`BreadcrumbList` 無し", {"pages": {"/kitchen": page("/kitchen").replace(
        "<h1>", '<nav class="crumbs" aria-label="現在地"><a href="/">島</a></nav><h1>')}}, "crumbs=jsonld"),
    ("`datetime` 無し", {"pages": {"/kitchen": page("/kitchen", crumbs=("作った料理",), times="<time>2026/08/21</time>")}},
     "time-plain<=0"),
    ("道具の面に noindex 無し", {"untagged": (WANT[0],)}, "tools-noindex=all"),
    ("題が短い", {"pages": {"/kitchen/egg": page("/kitchen/egg", ld=(LD_ARTICLE,), crumbs=("作った料理", "卵サンド"),
                                                 title="卵サンド")}}, "title-short<=0"),
    ("一文が短い", {"pages": {"/about": page("/about", ld=(LD_PROFILE,), crumbs=("あやとのこと",), desc="短い")}},
     "desc-short<=0"),
    ("main の絵がぜんぶ alt 空", {"pages": {"/kitchen": page("/kitchen", crumbs=("作った料理",),
                                                         img='<img src="/a.webp" alt=""><img src="/b.webp">')}},
     "img-main-blank<=0"),
    ("YouTube へのリンク無し", {"pages": {"/kitchen/egg": page("/kitchen/egg", ld=(LD_ARTICLE,), crumbs=("作った料理", "卵サンド"),
                                                           yt="")}}, "youtube-none<=0"),
    ("llms.txt 無し", {"drop": ("/llms.txt",)}, "file:/llms.txt=200"),
    ("`Article` に author が無い", {"pages": {"/kitchen/egg": page("/kitchen/egg", crumbs=("作った料理", "卵サンド"), ld=(
        {"@context": "https://schema.org", "@graph": [{"@type": "Article", "headline": "卵サンド",
                                                       "datePublished": "2025-02-03", "image": "x.png"}]},))}}, "jsonld-bad=0"),
    # 2026-12-08（SEO の技術の穴・第1便）の4本
    ("親の街の面から記事へのリンクが無い", {"pages": {"/travel/bg/sofia": city(link="")}}, "article-unlinked=0"),
    ("中身の写真の alt が空（飾りの絵は alt あり）", {"pages": {"/travel/bg/sofia": city(
        photo=PHOTO.replace('alt="金色の屋根の大聖堂"', 'alt=""'))}}, "img-photo-blank=0"),
    ("`Article` に image が無い", {"pages": {"/travel/bg/sofia/wine": page(
        "/travel/bg/sofia/wine", ld=(LD_ARTICLE_BARE,), crumbs=("歩いた国", "ソフィア", "ホットワイン"))}}, "article-no-image=0"),
    ("借りた写真だけの面が「あやとがその日に撮ったもの」と言う", {"pages": {"/travel/bg/sofia": city(
        photo=PHOTO.replace("ほかの人が撮ったもの", "あやとがその日に撮ったもの"))}}, "photo-claim=0"),
    ("1面の HTML が 150KB（線は 100KB）", {"pages": {"/about": page("/about", ld=(LD_PROFILE,), crumbs=("あやとのこと",))
                                                + "<!--" + "x" * 150_000 + "-->"}}, "html-max<=100000"),
]
for name, over, line in FAULTS:
    code, ng, na = run(P(**over))
    ok(f"{name} → 終了コード 1 で、落ちるのは {line} だけ", (code, ng, na), (1, [line], []))


# ---- 3. 測れないものを、通さない --------------------------------------

print("[3] 測れなかったら 2（0 でも 1 でもない）")
ok("sitemap が読めない", run(P(drop=("/sitemap.xml",)))[0], 2)
ok("sitemap に <url> が1件も無い", run(P(sitemap=sitemap([])))[0], 2)
# 500 にしない。道具は 5xx を「向こうの一時的な不調」と見て間を空けてやり直すので、見張りが9秒伸びる
code, ng, na = run(P(raw={"/about.html": (410, HTML, "<h1>410</h1>", {})}))
ok("1面が 200 で返らない → 読めた面の線が「測れない」", (code, "（読めた面）" in na), (2, True))
code, ng, na = run(P(), ["canonical=all", "jsonld:/nope=WebSite"])
ok("線が名指しした面が sitemap に無い", (code, na), (2, ["jsonld:/nope=WebSite"]))
bare = {p: page(p, crumbs=() if p == "/" else ("どこか",)).replace('<script type="application/ld+json">', "<script>")
        for p, _ in ROWS}
code, ng, na = run(P(pages=bare), ["canonical=all", "jsonld-bad=0"])
ok("構造化データが1つも無いとき、`jsonld-bad=0` は通らない", (code, na), (2, ["jsonld-bad=0"]))
code, ng, na = run(P(pages={p: page(p, ld=(LD_SITE,)) for p, _ in ROWS}), ["canonical=all", "crumbs=jsonld"])
ok("見えるパンくずが1つも無いとき、`crumbs=jsonld` は通らない", (code, na), (2, ["crumbs=jsonld"]))
code, ng, na = run(P(drop=tuple(WANT)), ["canonical=all", "tools-noindex=all"])
ok("道具の面が1つも返らないとき、`tools-noindex=all` は通らない", (code, na), (2, ["tools-noindex=all"]))
prod = SA.parse_expect("prod")
NEW = {"title-short", "desc-short", "img-main-blank", "youtube-none", "file",
       "article-unlinked", "img-photo-blank", "article-no-image", "photo-claim", "html-max"}
ok("本番の線の束（`--expect prod`）が読めて、新しい線を持つ",
   sorted({t.get("name") or t["kind"] for t in prod} & NEW), sorted(NEW))
ok("本番の HTML の線は、Google が読む上限（2MiB）より手前",
   [int(t["val"]) < SA.HTML_LIMIT for t in prod if t.get("name") == "html-max"], [True])
code, ng, na = run(P(), ["canonical=all", "html-max<=500"])
ok("HTML の線を下げると、その線だけ落ちる（偽の島の面はどれも 500B より大きい）", (code, ng, na), (1, ["html-max<=500"], []))
code, ng, na = run(P(pages={"/travel/bg/sofia": city(photo="")}), ["canonical=all", "img-photo-blank=0"])
ok("中身の写真が1枚も無いとき、`img-photo-blank=0` は通らない", (code, na), (2, ["img-photo-blank=0"]))
with contextlib.redirect_stderr(io.StringIO()):
    ok("読めない線は、測る前に 2", SA.main(["--base", BASE, "--expect", "canonical"]), 2)
    ok("知らない線も 2", SA.main(["--base", BASE, "--expect", "h1=all"]), 2)
    ok("置き場でない所を `--dist` に渡すと 2", SA.main(["--dist", str(Path(__file__).parent), "--expect", "canonical=all"]), 2)


# ---- 4. 手元の口の読み替え --------------------------------------------

print("[4] 手元の口では `.html` を先に試す（置き場の一覧を面として測らない）")
Fake.site = island()
row = SA.fetch_page(BASE, SA.Entry(loc=f"{SAYS}/kitchen"), True)
ok("/kitchen は置き場の一覧ではなく、面のほうを読む", (row["_ok"], row.get("h1_text"), row.get("canon_self")),
   (True, "/kitchen", 1))
ok("sitemap が名乗る URL のまま比べている（付け替えた先とは比べない）", row["url"], f"{SAYS}/kitchen")


# ---- 5. 数えかたの部品 ------------------------------------------------

print("[5] 部品")
NOW = SA.datetime(2026, 11, 13, 20, 0, tzinfo=SA.timezone.utc)
ok("日付だけの更新日は日で比べる（きょうは未来ではない）", SA.lastmod_state("2026-11-13", NOW), "ok")
ok("あしたは未来", SA.lastmod_state("2026-11-14", NOW), "future")
ok("時刻つきは時刻で比べる", SA.lastmod_state("2026-11-13T21:00:00Z", NOW), "future")
ok("時差つきも読む", SA.lastmod_state("2026-11-14T00:00:00+09:00", NOW), "ok")
ok("暦に無い日は読めない", SA.lastmod_state("2026-02-30", NOW), "bad")
ok("パンくずの途中の段に item が無いと困る",
   len(SA.ld_problems([json.dumps({**ld_crumbs("島", "a", "b"), "itemListElement": [
       {"@type": "ListItem", "position": 1, "name": "島"},
       {"@type": "ListItem", "position": 2, "name": "a", "item": "x"},
       {"@type": "ListItem", "position": 3, "name": "b"}]})])), 1)
ok("いちばん奥の段は item が無くてよい", SA.ld_problems([json.dumps(ld_crumbs("島", "a", "b"))]), [])
# 街の見どころの一覧（`site/lib/jsonld.tsx` の `attractionListLd`。#1262）
def ld_spots(*rows):
    return {"@context": "https://schema.org", "@type": "ItemList", "numberOfItems": len(rows), "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "item": r} for i, r in enumerate(rows)]}


SPOT = {"@type": "TouristAttraction", "name": "a", "url": "https://x/p#see-a",
        "geo": {"@type": "GeoCoordinates", "latitude": 42.69, "longitude": 23.32}}
ok("見どころの一覧が揃っていれば困らない", SA.ld_problems([json.dumps(ld_spots(SPOT, {**SPOT, "name": "b"}))]), [])
ok("見どころに座標が無いと困る", len(SA.ld_problems([json.dumps(ld_spots({k: v for k, v in SPOT.items() if k != "geo"}))])), 1)
ok("座標の片方が欠けると困る",
   len(SA.ld_problems([json.dumps(ld_spots({**SPOT, "geo": {"@type": "GeoCoordinates", "latitude": 42.69}}))])), 1)
ok("一覧の行に position が無いと困る",
   len(SA.ld_problems([json.dumps({**ld_spots(SPOT), "itemListElement": [{"@type": "ListItem", "item": SPOT}]})])), 1)
ok("一覧の行に中身が無いと困る",
   len(SA.ld_problems([json.dumps({**ld_spots(SPOT), "itemListElement": [{"@type": "ListItem", "position": 1}]})])), 1)
ok("一覧の数の欄と行の数が違うと困る", len(SA.ld_problems([json.dumps({**ld_spots(SPOT), "numberOfItems": 22})])), 1)
ok("`@context` が無いと困る", len(SA.ld_problems([json.dumps({"@type": "WebSite", "name": "x", "url": "y"})])), 1)
ok("JSON として読めないと困る", len(SA.ld_problems(["{"])), 1)

# 正の URL は `site/content/site.ts` の1行から。道具がドメインを持ち直すと、移した日に
# 測る先が黙って古いほうに残る（#1202）
ok("ORIGIN は原点だけの https", bool(re.fullmatch(r"https://[^/]+", SA.ORIGIN)), True)
with tempfile.TemporaryDirectory() as _d:
    (Path(_d) / "site/content").mkdir(parents=True)
    _site = Path(_d) / "site/content/site.ts"
    _site.write_text('export const SITE = {\n  name: "x",\n  url: "https://right.example",\n};\n'
                     'export const PROFILE = {\n  url: "https://wrong.example",\n};\n', encoding="utf-8")
    ok("SITE の url を読む", SA.site_url(Path(_d)), "https://right.example")
    _site.write_text('export const SITE = {\n  /* 書き方の例 url: "https://comment.example" */\n'
                     '  url: "https://right.example",\n};\n', encoding="utf-8")
    ok("注釈の中の url を拾わない", SA.site_url(Path(_d)), "https://right.example")
    _site.write_text('export const SITE = {\n  name: "x",\n};\n'
                     'export const PROFILE = {\n  url: "https://wrong.example",\n};\n', encoding="utf-8")
    try:
        ok("SITE に url が無ければ投げる（下の塊の url を拾わない）", SA.site_url(Path(_d)), "RuntimeError")
    except RuntimeError:
        ok("SITE に url が無ければ投げる（下の塊の url を拾わない）", "RuntimeError", "RuntimeError")


# ---- 6. firebase.json の noindex --------------------------------------

print("[6] `firebase.json` の noindex は、道具の面にだけ当たる")

# `public/` の HTML のうち、noindex を**付けないと決めてある**面。理由を書く。
# ここに無い面が「付けていない側」に出たら赤くなる（＝決め忘れ）。
# `/nordic/review`（北欧旅のふりかえり）は 2026-12-08 に、同じ形の古い月のふりかえり（`/2026xx_monthly_review`）に
# 合わせて noindex を付けた（`MUST` へ）。200 で開き、sitemap にも canonical にも無く、検索に出せる形のまま残っていた
LEFT_OPEN = {
    "/nanitabeyo-improvement-theme-survey": "なに食べよの利用者に答えてもらうアンケート。OBS の道具ではなく、"
                                            "人が開いて読む面（別サービスの面をどう扱うかは未定。2026-11-13）",
}
MUST = ["/alertbox", "/daily_user_stats", "/ve-comment", "/ve-postit", "/expo-app",
        "/202601_donation_ceremony", "/202610_monthly_review", "/202610_monthly_review_v2",
        "/alert/probe", "/alert/perf", "/donut-progress", "/nordic/review", "/2026_year_review"]
conf = json.loads((SA.ROOT / "firebase.json").read_text(encoding="utf-8"))
try:
    rules = SA.noindex_rules(conf)
except ValueError as e:
    rules = []
    ok("noindex の glob が読める", str(e), "")
hits = lambda path: any(r.match(path) for r in rules)  # noqa: E731
if not rules:
    print("✕ `firebase.json` に `X-Robots-Tag: noindex` の行が1つも無い。数えられないので 2 で止めます")
    sys.exit(2)
ok("道具の面に当たる", [p for p in MUST if not hits(p)], [])
ok("拡張子つきで来ても当たる（`cleanUrls` が 301 する前の道）",
   [p for p in ("/202610_monthly_review.html", "/expo-app.html", "/alert/probe.html", "/alertbox/x", "/nordic/review.html")
    if not hits(p)], [])
ok("付けていない `public/` の面は、理由つきで名指ししてある", LEFT, sorted(LEFT_OPEN))
ok("その面の部品（`/review/**`）にも当てていない", [p for p in ("/review/manifest.json", "/review/c/x.webp") if hits(p)], [])

APP = SA.ROOT / "site" / "app"
routes = sorted({"/" + ("" if f.parent == APP else f.parent.relative_to(APP).as_posix())
                 for f in APP.rglob("page.tsx") if "[" not in f.as_posix()})
moving = ["/months/2026-10", "/kitchen/egg-sandwich", "/travel/france", "/apps/nanitabeyo", "/legends/nordic",
          "/streams/cooking", "/island/europe", "/island/europe/streams", "/island/nordic/day/1", "/travel/sweden",
          "/sitemap.xml", "/robots.txt", "/og.png", "/_next/static/chunks/x.js", "/island-api/state"]
if len(routes) < 20:
    print(f"✕ 島の面が {len(routes)}枚しか見つからない（`site/app/**/page.tsx`）。数えられないので 2 で止めます")
    sys.exit(2)
ok(f"島の面（{len(routes)}枚）と動く段の見本（{len(moving)}本）には、1つも当たらない",
   [p for p in routes + moving if hits(p)], [])
if not BREAK:
    try:
        SA.glob_re("/x?(.html)")
        ok("読めない glob は、当てずに落とす", "落ちなかった", "ValueError")
    except ValueError:
        ok("読めない glob は、当てずに落とす", "ValueError", "ValueError")

SRV.shutdown()
SRV.server_close()


# ---- 7. 対照（この見張りが、落ちるときに落ちるか） -------------------

if not BREAK:
    print("[7] 対照（道具の足を1本ずつ抜くと、ここが赤くなるか）")
    bad = []
    for leg in LEGS:
        r = subprocess.run([sys.executable, str(Path(__file__).resolve())],
                           capture_output=True, text=True, env=dict(os.environ, BREAK=leg),
                           timeout=300, check=False)
        mark = "○" if r.returncode == 1 else "✕"
        if r.returncode != 1:
            bad.append(leg)
        print(f"  {mark} BREAK={leg} → 終了コード {r.returncode}（1 ならよい）")
    if bad:
        FAILED.append("対照: " + " / ".join(bad) + " を抜いても赤くならない")
    CHECKED += len(LEGS)


# ---- まとめ ----------------------------------------------------------

print()
if CHECKED == 0:
    print("✕ 1つも数えなかった。**「通りました」とは言わない**")
    sys.exit(2)
if FAILED:
    print(f"✕ {CHECKED}件みて、{len(FAILED)}件 落ちた")
    for n in FAILED:
        print(f"   - {n}")
    sys.exit(1)
print(f"○ {CHECKED}件ぜんぶ通った")
sys.exit(0)
