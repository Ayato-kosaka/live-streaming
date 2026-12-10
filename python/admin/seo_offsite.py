"""**島の外から島へ向いている道を、動画1本ずつ数える。**（#1262・`docs/seo.md` 6章「外からのリンク」）

週の表は「面ごとに、貼っている動画のうち説明欄がその面を指している本数」しか残さない。足りない動画を直すには
**どの動画か**が要るので、同じ読みかた（`seo_score.page_videos` と `points_to`）を動画ごとに出す。
YouTube Data API（読むだけ）で説明欄を読む。**動画は1本も変えない。**

    ARGS={"max_pages": 0}      # 0 = /travel/ の面ぜんぶ

公開のログに出すのは、動画ID・面の道・当たりか・島のドメインを含む URL の字だけ。説明欄の本文は出さない。
出力は `PAGE 面 動画,…` と `VID 動画 島の道,…` と `RECENT_HOSTS 動画 字数 家,…` の行（面 → 動画、動画 → 説明欄が指している島の道）と、
チャンネルの説明・直近の動画の説明が島のどこを指しているか。
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import seo_score as S  # noqa: E402
from seo_audit import fetch  # noqa: E402

CHANNEL = "UCCwutAH6ieHNvdyJAfSld7w"
HOST = urlsplit(S.ORIGIN).netloc
ISLAND_URL = re.compile(r"(?:https?://)?(?:www\.)?" + re.escape(HOST) + r"(/[^\s)\]」』、。]*)?")


def api(path: str) -> dict:
    tok = S.yt_token()
    if not tok:
        print("YouTube の鍵が無い", file=sys.stderr)
        sys.exit(2)
    req = urllib.request.Request(f"{S.YT_API}/{path}", headers={"Authorization": f"Bearer {tok}", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"{}")


def island_paths(desc: str) -> list[str]:
    out = []
    for m in ISLAND_URL.finditer(desc):
        p = (m.group(1) or "/").rstrip("/.,") or "/"
        out.append(p)
    return list(dict.fromkeys(out))


def main() -> None:
    cfg = json.loads(os.environ.get("ARGS") or "{}")
    sm, why = S.read_sitemap(S.ORIGIN)
    if not sm:
        print("sitemap が読めない:", why)
        sys.exit(2)
    paths = sorted(p for p in sm if p.startswith("/travel/"))
    if cfg.get("max_pages"):
        paths = paths[: int(cfg["max_pages"])]
    pages: dict[str, list[str]] = {}
    for p in paths:
        got = fetch(S.ORIGIN + p)
        if got.status == 200:
            v = S.page_videos(got.text)
            if v:
                pages[p] = v
    allv = list(dict.fromkeys(v for vs in pages.values() for v in vs))
    descs, why = S.yt_api(allv)
    if descs is None:
        print("説明欄が読めない:", why)
        sys.exit(2)
    vids = {v: island_paths(d) for v, d in descs.items()}
    # **波括弧を出さない。** ARGS が `{}` のとき、Actions のログは `{` と `}` を伏せ字にする（JSON が壊れる）
    print("OFFSITE_META", len(sm), len(paths), len(pages), len(vids), "unread=" + ",".join(v for v in allv if v not in descs))
    for p, vs in pages.items():
        print("PAGE", p, ",".join(vs))
    for v, ps in vids.items():
        print("VID", v, ",".join(ps) or "-")
    # チャンネルの説明と、直近の動画（新しい動画の説明欄のひな形が、いま島のどこを指しているか）
    ch = api(f"channels?part=snippet,contentDetails&id={CHANNEL}&fields=items(snippet/description,contentDetails/relatedPlaylists/uploads)")
    it = (ch.get("items") or [{}])[0]
    print("CHANNEL_DESC_ISLAND", json.dumps(island_paths((it.get("snippet") or {}).get("description", "")), ensure_ascii=False))
    up = (((it.get("contentDetails") or {}).get("relatedPlaylists") or {}).get("uploads"))
    if up:
        pl = api(f"playlistItems?part=contentDetails&playlistId={up}&maxResults=50&fields=items/contentDetails(videoId,videoPublishedAt)")
        ids = [(x["contentDetails"]["videoId"], x["contentDetails"].get("videoPublishedAt", "")[:10]) for x in pl.get("items", [])]
        d2, _ = S.yt_api([i for i, _ in ids])
        rows = [[i, day, island_paths((d2 or {}).get(i, ""))] for i, day in ids if d2 and i in d2]
        for r in rows:
            print("RECENT", r[0], r[1], ",".join(r[2]) or "-")
        # 説明欄のひな形がどこの家を指しているか（家の名前だけ。道は島の家と web.app の1段目だけ。本文は出さない）
        for i, day in ids:
            d = (d2 or {}).get(i)
            if d is None:
                continue
            hosts = []
            for m in re.finditer(r"https?://([\w.-]+)(/[\w-]*)?", d):
                h = m.group(1).lower()
                hosts.append(h + ((m.group(2) or "") if h.endswith("web.app") or h.endswith("firebaseapp.com") or h.endswith(HOST) else ""))
            print("RECENT_HOSTS", i, len(d), ",".join(dict.fromkeys(hosts)) or "-")


if __name__ == "__main__":
    main()
