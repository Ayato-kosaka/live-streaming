"""Google フォトの**共有リンク（アルバム）**を源にする（`docs/card-import.md` 1章の「共有リンク」）。

あやとが毎週1回、旅の写真と動画のアルバムを共有リンクで渡す（#1551）。Takeout と違って
ログインが要らないので、Actions のランナーから直に落とす（`card_import_actions.py` の `album`）。

## 落としかた（2026-12-02 に本物のアルバム1つで測った）

| 何を | どう | 残るもの |
| --- | --- | --- |
| 一覧 | リンクの頁の `AF_initDataCallback({key: 'ds:1'…})` の JSON | 1枚ごとの画の URL・元の縦横・撮った時刻（UTC の ms）・その土地の時差（ms）・動画の印 |
| 写真 | 画の URL に `=d` | **元の画素・EXIF の撮った時刻と時差・機種が残る。** `=s0` や `=w…-h…` は EXIF を落とす（タグ13個 → 2個） |
| 動画 | 画の URL に `=dv` | Google が作り直した mov / mp4（撮った時刻の札つき）。**元のファイルではない**（入れ物の札が「Google」・ビットレートは元の 1/3〜1/4）。縦横と長さは元のまま |

**上げてすぐの動画は、`=dv` が縮小版で返る**（2026-12-03 に測った）。12/02 12:39 UTC に足された50本を
20分後に落としたら 44本が 320×568 だった。同じ動画を翌日落とすと、一覧の縦横どおり 1080×1920 で返る。
Google がまだ作り直し終えていないので、落とした動画の縦横を一覧の縦横と比べ、短い辺が半分に届かなければ
`=m37`（1080p の作り直し）を試し、それでも小さければ**回ごと断る**（縮小版を素材にしない。時間をおいて落とし直す）。
半分より上の違い（一覧 1080×1920 に 720×1280 が返る、など）は、Google がそれしか持っていないので受ける。

**位置（GPS）は、どの落としかたでも来ない。** 持ち主の設定（リンクで共有したものから位置を隠す）が
効いているため。カードは位置を使わない（2章で落とす）ので困らない。撮った日は EXIF の時刻と時差で決まる。

一覧は1頁ぶん（300枚ほど）しか頁に埋まっていない。続きの札（`data[2]`）があれば**回ごと断る**
（半分だけ取り込まない）。そのときはアルバムを2つに分けてもらう。

## 出さないもの

**リンクも画の URL も、ログ・summary・成果物・コミットに出さない。** リンクを知っている人は誰でも
アルバムを見られる。ここで返すのは数と、手元にだけ置くファイルの道だけ。
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Callable

# 共有リンクの形。短いリンク（photos.app.goo.gl）か、長いリンク（photos.google.com/share/…?key=…）
LINK = re.compile(
    r"^https://(?:photos\.app\.goo\.gl/[A-Za-z0-9]{8,40}"
    r"|photos\.google\.com/share/[A-Za-z0-9_-]{20,200}(?:\?key=[A-Za-z0-9_-]{8,200})?)/?$")
# 画の URL の頭。ほかの host を指していたら使わない
BASE = re.compile(r"^https://lh3\.googleusercontent\.com/pw/[A-Za-z0-9_-]{20,2000}$")
# 動画の印（その項目の最後の辞書に、この鍵がある）
VIDEO_KEY = "76647426"
MARK = "AF_initDataCallback({key: 'ds:1'"

# 1枚の上限。写真は HEIC → JPEG で 1〜8MB、動画は 4K の1分で 400MB ほど
MAX_PHOTO = 80 * 1024 * 1024
MAX_VIDEO = 2 * 1024 ** 3
EXT = {"image/jpeg": ".jpg", "image/png": ".png", "image/heic": ".heic", "image/heif": ".heif",
       "image/gif": ".gif", "image/webp": ".webp", "video/quicktime": ".mov", "video/mp4": ".mp4",
       "video/3gpp": ".3gp", "video/webm": ".webm"}


class AlbumError(Exception):
    """リンク・頁が約束と違う。**中身（リンク・URL）は文に入れない。**"""


@dataclass
class Item:
    n: int          # アルバムの中の並び（0 から）。手元のファイルの名前に使う
    base: str       # 画の URL の頭（`=d` / `=dv` を足して落とす）。**出さない**
    w: int
    h: int
    ts: int         # 撮った時刻（UTC の ms）
    tz: int         # その土地の時差（ms）
    video: bool

    @property
    def local(self) -> datetime:
        return datetime.fromtimestamp(self.ts / 1000, timezone(timedelta(milliseconds=self.tz)))

    @property
    def day(self) -> str:
        return self.local.date().isoformat()


def check_link(s: str) -> str:
    s = (s or "").strip()
    if not LINK.match(s):
        raise AlbumError("共有リンクの形でない（photos.app.goo.gl/… か photos.google.com/share/…）")
    return s


def _data(html: str) -> list:
    i = html.find(MARK)
    if i < 0:
        raise AlbumError("頁に写真の一覧が無い（リンクが切れた・非公開になった・形が変わった）")
    j = html.find("data:", i)
    k = html.find(", sideChannel:", j)
    if j < 0 or k < 0:
        raise AlbumError("頁の一覧の形が変わった（data / sideChannel が無い）")
    try:
        d = json.loads(html[j + 5:k])
    except json.JSONDecodeError:
        raise AlbumError("頁の一覧が JSON として読めない") from None
    if not isinstance(d, list) or len(d) < 2 or not isinstance(d[1], list):
        raise AlbumError("頁の一覧の形が変わった（items が無い）")
    return d


def parse(html: str) -> list[Item]:
    d = _data(html)
    if len(d) > 2 and d[2]:
        raise AlbumError("アルバムが1頁に収まらない（300枚ほどを超える）。2つに分けてもらう")
    out: list[Item] = []
    for n, it in enumerate(d[1]):
        try:
            base, w, h = it[1][0], int(it[1][1]), int(it[1][2])
            ts, tz = int(it[2]), int(it[4] or 0)
        except (TypeError, ValueError, IndexError):
            raise AlbumError(f"{n}番目の項目の形が違う") from None
        if not isinstance(base, str) or not BASE.match(base):
            raise AlbumError(f"{n}番目の画の URL が googleusercontent でない")
        ext = it[-1] if isinstance(it[-1], dict) else {}
        out.append(Item(n, base, w, h, ts, tz, VIDEO_KEY in ext))
    if not out:
        raise AlbumError("アルバムが空")
    return out


def span(items: list[Item]) -> tuple[str, str]:
    """写真の日の範囲（その土地の日付）。前後1日広げる（EXIF の時刻と一覧の時刻のずれを吸う）。"""
    days = sorted(i.local.date() for i in items)
    return ((days[0] - timedelta(days=1)).isoformat(), (days[-1] + timedelta(days=1)).isoformat())


# 一覧の縦横に対して、落とした動画の短い辺がこれより小さければ縮小版（まだ作り直し中）とみる
SMALL = 0.5
# 縮小版のときに試す、作り直しの指定（1080p）
FALLBACK = ("=m37",)


def video_size(path: Path) -> tuple[int, int] | None:
    """ffprobe で縦横（回転を反映）。測れなければ None（そのときは比べない）。"""
    import subprocess
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-print_format", "json",
                            "-show_streams", str(path)], capture_output=True, text=True, timeout=120)
        v = (json.loads(r.stdout or "{}").get("streams") or [{}])[0]
    except (OSError, subprocess.SubprocessError, json.JSONDecodeError, IndexError):
        return None
    w, h = int(v.get("width") or 0), int(v.get("height") or 0)
    rot = 0
    for sd in v.get("side_data_list") or []:
        if "rotation" in sd:
            rot = int(sd["rotation"])
    rot = int((v.get("tags") or {}).get("rotate", rot) or 0)
    if abs(rot) % 180 == 90:
        w, h = h, w
    return (w, h) if w and h else None


def too_small(got: tuple[int, int] | None, it: Item) -> bool:
    return bool(got) and min(got) < SMALL * min(it.w, it.h)


def download(items: list[Item], dest: Path, get: Callable[[str, int], tuple[bytes, str]],
             log=print, probe: Callable[[Path], tuple[int, int] | None] = video_size) -> list[dict]:
    """1枚ずつ落とす。`get(url, 上限) -> (中身, content-type)`。写真は `p/`、動画は `v/` に置く。

    動画は `probe(path) -> (w, h)` で縦横を測り、一覧の縦横の半分に届かない縮小版なら `FALLBACK` を試し、
    それでも小さければ断る（上げてすぐの動画は Google がまだ作り直していない）。

    返すのは `{n, video, path, ctype, bytes}`。**URL は返さない。**
    """
    out = []
    for p in ("p", "v"):
        (dest / p).mkdir(parents=True, exist_ok=True)
    for i, it in enumerate(items, 1):
        suffix, cap = ("=dv", MAX_VIDEO) if it.video else ("=d", MAX_PHOTO)
        body, ctype = get(it.base + suffix, cap)
        ctype = (ctype or "").split(";")[0].strip().lower()
        want = "video/" if it.video else "image/"
        if not ctype.startswith(want):
            raise AlbumError(f"{it.n}番目が{'動画' if it.video else '写真'}として返らない（{ctype or '?'}）")
        path = dest / ("v" if it.video else "p") / f"{it.n:04d}{EXT.get(ctype, '.bin')}"
        path.write_bytes(body)
        if it.video and too_small(got := probe(path), it):
            for alt in FALLBACK:
                try:
                    b2, c2 = get(it.base + alt, cap)
                except AlbumError:
                    continue
                c2 = (c2 or "").split(";")[0].strip().lower()
                if not c2.startswith("video/"):
                    continue
                p2 = path.with_name(f"{it.n:04d}{EXT.get(c2, '.bin')}")
                path.unlink()
                p2.write_bytes(b2)
                path, body, ctype, got = p2, b2, c2, probe(p2)
                if not too_small(got, it):
                    break
            if too_small(got, it):
                path.unlink(missing_ok=True)
                raise AlbumError(f"{it.n}番目の動画が縮小版でしか返らない（{got[0]}×{got[1]}・一覧は {it.w}×{it.h}）。"
                                 "Google がまだ作り直している。時間をおいて落とし直す")
        out.append({"n": it.n, "video": it.video, "path": path, "ctype": ctype, "bytes": len(body)})
        if i % 20 == 0:
            log(f"  落とした {i}/{len(items)}")
    return out


def http_get(session=None) -> Callable[[str, int], tuple[bytes, str]]:
    """本物の取りかた（requests）。**落ちても URL を文に入れない。**"""
    import time

    import requests

    s = session or requests.Session()
    s.headers["User-Agent"] = "Mozilla/5.0 (X11; Linux x86_64) card-import/1.0"

    def get(url: str, cap: int) -> tuple[bytes, str]:
        last = "?"
        for k in range(3):
            try:
                with s.get(url, stream=True, timeout=(30, 600), allow_redirects=True) as r:
                    if r.status_code != 200:
                        last = f"HTTP {r.status_code}"
                    else:
                        buf = bytearray()
                        for chunk in r.iter_content(1 << 20):
                            buf += chunk
                            if len(buf) > cap:
                                raise AlbumError("1枚が上限より大きい")
                        return bytes(buf), r.headers.get("content-type", "")
            except requests.RequestException as e:
                last = type(e).__name__
            time.sleep(2 + 3 * k)
        raise AlbumError(f"落とせなかった（{last}）")

    return get


def fetch_page(link: str, get: Callable[[str, int], tuple[bytes, str]]) -> str:
    body, _ = get(check_link(link), 32 * 1024 * 1024)
    return body.decode("utf-8", "replace")
