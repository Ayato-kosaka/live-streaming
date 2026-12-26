"""**配信アーカイブのサムネイルを、オーナーが合格にした絵に替える。**（決定の記録 0152・#2033）

    python3 python/archive_thumb.py --mode check --videos "<ID> <ID>"     # 書かずに、絵と動画がそろっているかを見る
    python3 python/archive_thumb.py --mode set --videos "<ID> <ID>"       # 替えて、公開の絵が替わったかを見る
    python3 python/archive_thumb.py --mode restore --videos "<ID>"        # 替える前の絵に戻す

- 替える絵は `tools/thumbs/set/<動画ID>.jpg`、替える前の絵は `tools/thumbs/before/<動画ID>.jpg`。
  **替える前の絵が無い動画は替えない**（戻せなくなるため）。
- 相手が自分のチャンネルの公開中の動画で、配信中でないことを、替える前に確かめる。
- `thumbnails.set` は1本 50 単位。1回に `MAX_RUN` 本まで。
- ログに出すのは動画ID と結果だけ。題・説明欄は出さない（公開のログ）。

ワークフローは `.github/workflows/archive_thumb.yml`、見張りは `python/archive_thumb_selftest.py`。鍵は説明欄の道具（`yt_desc.py`）と同じ。
"""
from __future__ import annotations

import argparse
import io
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from yt_desc import CHANNEL, KeyDead, YouTube, YtError, access_token  # noqa: E402

THUMBS = HERE.parent / "tools" / "thumbs"
UPLOAD = "https://www.googleapis.com/upload/youtube/v3/thumbnails/set?uploadType=media&videoId="
PUBLIC = "https://i.ytimg.com/vi/%s/maxresdefault.jpg"
MAX_RUN = 20
MAX_BYTES = 2 * 1024 * 1024   # YouTube の上限
SAME = 6.0                    # 公開の絵と渡した絵の、1点あたりの差（0〜255）。YouTube が圧縮し直すぶんの幅
ID = re.compile(r"[A-Za-z0-9_-]{11}")


def ids_of(raw: str) -> list[str]:
    """空白かコンマで区切った動画ID。形の違うもの・多すぎる・空は止める"""
    ids = list(dict.fromkeys(x for x in re.split(r"[\s,]+", raw.strip()) if x))
    bad = [x for x in ids if not ID.fullmatch(x)]
    if bad or not ids or len(ids) > MAX_RUN:
        raise ValueError(f"動画ID は 11 字で、1〜{MAX_RUN} 本（渡ったのは {len(ids)} 本、形の違うもの {len(bad)} 本）")
    return ids


def image_of(kind: str, video: str, root: Path = THUMBS) -> bytes:
    """渡す絵。16:9 の JPEG で、2MB まで"""
    from PIL import Image
    p = root / kind / f"{video}.jpg"
    if not p.is_file():
        raise ValueError(f"{video}: tools/thumbs/{kind}/ に絵が無い")
    raw = p.read_bytes()
    im = Image.open(io.BytesIO(raw))
    if im.format != "JPEG" or im.width < 1280 or abs(im.width * 9 - im.height * 16) > 16 or len(raw) > MAX_BYTES:
        raise ValueError(f"{video}: 絵の形が違う（{im.format} {im.width}×{im.height} {len(raw):,} バイト）")
    return raw


def gap(a: bytes, b: bytes) -> float:
    """2枚の差。小さくそろえた灰色の、1点あたりの差の平均"""
    from PIL import Image, ImageChops, ImageStat
    x, y = (Image.open(io.BytesIO(r)).convert("RGB").resize((160, 90)) for r in (a, b))
    return sum(ImageStat.Stat(ImageChops.difference(x, y)).mean) / 3


def ready(vids: list[dict], ids: list[str]) -> list[str]:
    """替えてよくない動画の理由（無ければ空）"""
    by = {v["id"]: v for v in vids}
    out = []
    for i in ids:
        v = by.get(i)
        if not v:
            out.append(f"{i}: 動画が見つからない")
        elif v["snippet"].get("channelId") != CHANNEL:
            out.append(f"{i}: 自分のチャンネルの動画でない")
        elif v["live"] != "none":
            out.append(f"{i}: 配信中か、配信の前")
        elif v["privacy"] != "public":
            out.append(f"{i}: 公開されていない")
    return out


def put(token: str, video: str, raw: bytes) -> None:
    req = urllib.request.Request(UPLOAD + video, data=raw, method="POST",
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "image/jpeg"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            if not (json.loads(r.read() or b"{}").get("items")):
                raise YtError(200, "empty")
    except urllib.error.HTTPError as e:
        reason = ""
        try:
            reason = ((json.load(e).get("error") or {}).get("errors") or [{}])[0].get("reason", "")
        except Exception:  # noqa: BLE001
            pass
        raise YtError(e.code, reason) from None


def public_image(video: str) -> bytes:
    req = urllib.request.Request(f"{PUBLIC % video}?cb={time.time_ns()}", headers={"Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def settle(want: dict[str, bytes], fetch=public_image, sleep=time.sleep, waits=(5, 15, 30, 60, 60)) -> dict[str, float]:
    """公開の絵が、渡した絵になるまで待つ。返すのは、まだ違う動画と差"""
    left: dict[str, float] = {v: 999.0 for v in want}
    for w in (0, *waits):
        if w:
            sleep(w)
        for v in list(left):
            try:
                g = gap(fetch(v), want[v])
            except (OSError, urllib.error.URLError):
                continue
            if g <= SAME:
                del left[v]
            else:
                left[v] = g
        if not left:
            break
    return left


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["check", "set", "restore"], default="check")
    ap.add_argument("--videos", required=True)
    a = ap.parse_args()
    try:
        ids = ids_of(a.videos)
        imgs = {v: image_of("before" if a.mode == "restore" else "set", v) for v in ids}
        for v in ids:
            image_of("before", v)
        token = access_token()
        bad = ready(YouTube(token).videos(ids), ids)
        if bad:
            raise ValueError(" / ".join(bad))
        if a.mode == "check":
            print(f"{len(ids)} 本とも、替えられる")
            return 0
        done = []
        for v in ids:
            put(token, v, imgs[v])
            done.append(v)
            print(f"{v}: 渡した")
    except KeyDead as e:
        print(f"::error::鍵が使えない: {e}")
        return 1
    except YtError as e:
        print(f"::error::YouTube が断った: {e}")
        return 1
    except ValueError as e:
        print(f"::error::{e}")
        return 1
    left = settle({v: imgs[v] for v in done})
    for v in done:
        print(f"{v}: " + ("公開の絵が替わった" if v not in left else f"公開の絵がまだ違う（差 {left[v]:.1f}）"))
    if left:
        print("::error::渡したが、公開の絵がまだ替わっていない動画がある")
    return 1 if left else 0


if __name__ == "__main__":
    sys.exit(main())
