#!/usr/bin/env python3
"""一歩ごとの思い出（docs/island-game-v4-story.md VS-4-1）を焼く道具。

    python3 tools/game/story/moments.py            # moments.tsv → 台本 moments.data.ts
    python3 tools/game/story/moments.py --photos   # 写真も切り直す（公開のカードと、配信のコマを取りに行く）
    python3 tools/game/story/moments.py --photos --cache <dir>   # 取ったものをためておく置き場

- 元の表は同じ場所の moments.tsv（一歩ごとの思い出）と memory_photos.tsv（思い出の場面の写真）。ここだけを直す
- 写真は 5:4（640×512）。思い出の場面の写真は、カードの枠に合わせて 16:9（960×540）
- 中身の確かめ（根拠・一言・写真の有無・手順の抜け）は site/selftest/story_moments_selftest.mjs
"""
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "python"))
import ts_read  # noqa: E402  TS を読む口はここ1本（自前の正規表現で読まない）
OUT = ROOT / "site/components/game/v4/story/moments.data.ts"
ALBUM = ROOT / "site/public/game/album"
STORY = ROOT / "site/public/game/story"
CARDS = "https://ayato-arigato.com/island-api/cards"


def rows(name):
    """表を読む（# の行と見出しを除く）"""
    lines = [l for l in (HERE / name).read_text().splitlines() if l and not l.startswith("#")]
    head = lines[0].split("\t")
    return [dict(zip(head, l.split("\t"))) for l in lines[1:]]


def slug(key):
    return re.sub(r"[:.|]", "-", key)


def item_steps():
    """中身の物語の手順の並び（サーバーの itemsteps.ts の ITEM_STEPS4 の写し。アルバムが「どこまで済んだか」を数えるのに使う）"""
    src = (ROOT / "functions/src/game/v4/itemsteps.ts").read_text()
    out = {}
    for key, val in ts_read.entries(ts_read.object_body(ts_read.code_only(src), "ITEM_STEPS4")):
        out[key] = [val[i:j] for i, j in ts_read.string_spans(val)]
    if not out or not all(out.values()):
        raise SystemExit("itemsteps.ts の ITEM_STEPS4 を読めない")
    return out


def bake():
    """表を台本（TypeScript）に写す"""
    q = lambda s: json.dumps(s, ensure_ascii=False)
    out = [
        "/**",
        " * 一歩ごとの思い出の中身。**手で直さない。**元は `tools/game/story/moments.tsv`、",
        " * 焼くのは `python3 tools/game/story/moments.py`。型と使いかたは `moments.ts`。",
        " */",
        "",
        'import type { Moment4 } from "./moments";',
        "",
        "export const MOMENTS: Record<string, Moment4> = {",
    ]
    for r in rows("moments.tsv"):
        quote = f", quote: {q(r['一言'])}" if r["一言"] else ""
        out.append(
            f"  {q(r['鍵'])}: {{ date: {q(r['日付'])}, place: {q(r['場所'])}, title: {q(r['題'])}, "
            f"text: [{q(r['文1'])}, {q(r['文2'])}]{quote}, video: {q(r['動画'])}, at: {r['秒']}, "
            f"photo: {q('/game/album/' + slug(r['鍵']) + '.webp')} }},"
        )
    out += [
        "};",
        "",
        "/** 中身の物語の手順の並び（`functions/src/game/v4/itemsteps.ts` の写し） */",
        "export const ITEM_STEPS: Readonly<Record<string, readonly string[]>> = {",
    ]
    out += [f"  {q(k)}: {q(v)}," for k, v in item_steps().items()]
    out += ["};", ""]
    OUT.write_text("\n".join(out))
    print("焼いた", OUT.relative_to(ROOT), len(rows("moments.tsv")))


def fetch(url, path):
    if path and path.exists():
        return path.read_bytes()
    body = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "island-tools"}), timeout=60).read()
    if path:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(body)
    return body


def cut(im, ratio, size, focus, zoom):
    """焦点（縦の中心か、横,縦 の中心）で、横:縦 = ratio に切る"""
    *fx, fy = (float(v) for v in focus.split(","))
    w, h = im.size
    cw = w / zoom
    ch = min(cw / ratio, h)
    cw = ch * ratio
    x = min(max(w * (fx[0] if fx else 0.5) - cw / 2, 0), w - cw)
    y = min(max(h * fy - ch / 2, 0), h - ch)
    return im.crop((round(x), round(y), round(x + cw), round(y + ch))).resize(size)


def photos(cache):
    from PIL import Image

    urls = {}

    def card_url(name):
        if not urls:
            body = json.loads(fetch(CARDS, None))
            stack = [body]
            while stack:
                o = stack.pop()
                if isinstance(o, dict):
                    if "photoId" in o and "url" in o:
                        urls[f"{o['day']}_{o['photoId']}"] = o["url"]
                    stack += o.values()
                elif isinstance(o, list):
                    stack += o
        return urls[name]

    def load(src):
        kind, name = src.split(":", 1)
        if kind == "card":
            path = cache / "cards" / f"{name}.webp" if cache else None
            url = None if path and path.exists() else card_url(name)
            return Image.open(io.BytesIO(fetch(url, path))).convert("RGB")
        video, frame = name.rsplit(".", 1)
        path = cache / "yt" / f"{name}.jpg" if cache else None
        im = Image.open(io.BytesIO(fetch(f"https://i.ytimg.com/vi/{video}/{frame}.jpg", path))).convert("RGB")
        # 縦の配信は 1280×720 のまんなかに縦で入っている。左右のぼかしを落とす
        w, h = im.size
        side = round(h * 9 / 16)
        return im.crop(((w - side) // 2 + 1, 0, (w + side) // 2 - 1, h))

    def save(im, path, cap):
        for quality in (78, 72, 66, 58, 50):
            im.save(path, "WEBP", quality=quality, method=6)
            if path.stat().st_size <= cap:
                return

    ALBUM.mkdir(parents=True, exist_ok=True)
    STORY.mkdir(parents=True, exist_ok=True)
    for r in rows("moments.tsv"):
        save(cut(load(r["写真"]), 5 / 4, (640, 512), r["焦点"], float(r["寄り"])), ALBUM / f"{slug(r['鍵'])}.webp", 60_000)
    for r in rows("memory_photos.tsv"):
        save(cut(load(r["写真"]), 16 / 9, (960, 540), r["焦点"], float(r["寄り"])), STORY / f"memory-{slug(r['場面'])}.webp", 120_000)
    print("切った", len(rows("moments.tsv")), "+", len(rows("memory_photos.tsv")))


if __name__ == "__main__":
    bake()
    if "--photos" in sys.argv:
        photos(Path(sys.argv[sys.argv.index("--cache") + 1]) if "--cache" in sys.argv else None)
