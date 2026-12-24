"""素材の台帳（`shorts/footage/library/`）の1本を、共有アルバムから撮影の素材の ID に載せる（mode `album-keep`・`footage-need`。#1985）。

**Actions の中だけで回す。** Google フォトの10秒以内の動画は数千本あり、全部を置き場に写すと保存の料金がかかる。
だから写すのは**使うと決めた1本だけ**にし、残りは共有アルバムに置いたままにする。

- `album-keep` … 「アルバムの鍵 URL」の行を読み、1冊ずつ頁を開いて数え、`footage/albums/<鍵>.link` に覚える
  （寿命の決まりの掛からない私有の道）。返すのは鍵ごとの本数だけ
- `footage-need` … `ID:鍵:撮った秒:長さ` の並びを受け、覚えた URL から頁を開いて、その1本だけを落とす。
  作業用を作って置くのは `take.py` の `take_core`（footage-take と同じ組）。ID は台帳の ID のまま

**同じ動画でも、共有アルバムの中の鍵はライブラリの鍵と違う**（2026-12-24 に測った。一致0本）ので、ID では引けない。
頁の一覧の撮った時刻（秒）で選び、落とした動画の長さで確かめる。**同じ秒に何本か在れば全部落として、長さの
いちばん近い1本を取る**（同じ長さなら縦横の大きいほう。0.15秒より離れていれば、どれも取らない）。

URL はログにも返り値にも出さない（`album.py` の「出さないもの」）。
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

from . import album, take

PREFIX = "footage/albums/"
KEY = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
SPEC = re.compile(r"^(f[0-9a-f]{9}):([A-Za-z0-9][A-Za-z0-9._-]{0,63}):(\d{9,11}):(\d{1,2}(?:\.\d{1,3})?)$")
LINE = re.compile(r"^([A-Za-z0-9][A-Za-z0-9._-]{0,63}) (https://\S+)$")
# =dv は Google の作り直しで、長さが最大 0.07秒ずれる（tools/shorts/footage/library.py の SAME_SEC と同じ幅）
SAME_SEC = 0.15
MAX = 60  # 1回に落とす数の上限（書き間違いで全部を落とさない）


class NeedError(Exception):
    """入力が約束と違う。**中身（URL）は文に入れない。**"""


def link_name(key: str) -> str:
    if not KEY.match(key):
        raise NeedError("アルバムの鍵の形が違う")
    return f"{PREFIX}{key}.link"


def read_lines(text: str) -> dict[str, str]:
    out = {}
    for n, ln in enumerate(text.splitlines(), 1):
        m = LINE.match(ln.strip())
        if not ln.strip():
            continue
        if not m or m[1] in out:
            raise NeedError(f"{n}行目が「鍵 URL」の形でない（か、鍵が重なっている）")
        try:
            out[m[1]] = album.check_link(m[2])
        except album.AlbumError as e:
            raise NeedError(f"{n}行目: {e}") from None
    if not out:
        raise NeedError("共有リンクが1本も無い")
    return out


def keep_core(links: dict[str, str], *, get, put_text) -> dict[str, dict]:
    """1冊ずつ頁を開いて数え、読めたものだけ覚える。返すのは鍵ごとの本数か、断った理由。"""
    out = {}
    for key, link in sorted(links.items()):
        try:
            items = album.parse(album.fetch_page(link, get))
        except album.AlbumError as e:
            out[key] = {"error": str(e)}
            continue
        put_text(link_name(key), link)
        out[key] = {"items": len(items), "videos": sum(i.video for i in items)}
    return out


@dataclass(frozen=True)
class Want:
    id: str
    album: str
    ts: int
    sec: float


def parse_spec(s: str) -> list[Want]:
    out = []
    for part in filter(None, (s or "").split(",")):
        m = SPEC.match(part.strip())
        if not m:
            raise NeedError("need は ID:鍵:撮った秒:長さ を , でつないだもの")
        out.append(Want(m[1], m[2], int(m[3]), float(m[4])))
    if not out:
        raise NeedError("need が空")
    if len(out) > MAX or len({w.id for w in out}) != len(out):
        raise NeedError(f"need は重なりなしで {MAX}本まで（来たのは {len(out)}本）")
    return out


def need_core(wants: list[Want], batch: str, *, link_of, get, put_obj, has_obj, work: Path, today: str,
              probe=album.video_size) -> dict:
    """`link_of(鍵) -> URL か None`・`get`・`put_obj`・`has_obj` は selftest が偽物を渡す。

    1本が取れなくても、ほかは載せる（`missing` に ID と理由）。"""
    rows, missing = [], []
    pages: dict[str, list | str] = {}
    for w in wants:
        if w.album not in pages:
            link = link_of(w.album)
            if link is None:
                pages[w.album] = "アルバムの URL を覚えていない（album-put がまだ）"
            else:
                try:
                    pages[w.album] = album.parse(album.fetch_page(link, get))
                except album.AlbumError as e:
                    pages[w.album] = str(e)
        items = pages[w.album]
        if isinstance(items, str):
            missing.append({"id": w.id, "why": items})
            continue
        cand = [i for i in items if i.video and i.ts // 1000 == w.ts]
        why = "アルバムに、撮った時刻の合う動画が無い"
        got = []
        try:
            for it in cand:
                try:
                    p = album.download([it], work / "media", get, log=lambda *_: None, probe=probe)[0]["path"]
                except album.AlbumError as e:
                    why = str(e)
                    continue
                got.append((abs(float(take.ffprobe(p)["format"]["duration"]) - w.sec), -it.w * it.h, it.n, it, p))
            got.sort(key=lambda g: (round(g[0], 2), g[1], g[2]))
            if got and got[0][0] <= SAME_SEC:
                it, path = got[0][3:]
                sha = take.sha256_file(path)
                obj = f"uploads/{batch}/{sha[:16]}{path.suffix.lower()}"
                cat = {"items": [{"id": w.id, "kind": "video", "sha": sha, "object": obj,
                                  "takenAt": it.local.isoformat(timespec="seconds"), "what": ""}]}
                r = take.take_core(cat, batch, get_obj=lambda _o, p: path.replace(p), put_obj=put_obj, has_obj=has_obj,
                                   work=work, audio=set(), today=today)
                rows += r["rows"]
                continue
            if got:
                why = f"撮った時刻は合うが、長さが違う（いちばん近いもので {got[0][0]:.2f}秒の差）"
        finally:
            for g in got:
                g[4].unlink(missing_ok=True)
        missing.append({"id": w.id, "why": why})
    return {"format": take.FORMAT, "batch": batch, "rows": rows, "windows": [], "missing": missing}
