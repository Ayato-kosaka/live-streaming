#!/usr/bin/env python3
"""
建物の絵（家・施設・名所。1単位 10px。G-130）の**小さい写し**を焼いて、目録に並べる。

島の描き手（`components/game/scene.ts`）は、引きと遠くの建物をこの写し（1単位 `LO_PPU` px 前後）で描き、
近景のカメラの周り（画面の外の1画面ぶんまで）に入った建物だけ、元の絵を後から読んで差し替える。
元の絵は 62枚で 25MB あり、島に入るたびに全部を読むとスマホで出せなかった（#1660）。

- 写すのは `site/public/game/{house,facility,plot}/` の絵のうち、長い辺が `MIN_SIDE` px を超えるもの
  （1単位 10px の建物の絵。古い端末の絵の上限 2048px を越える）。屋台や小物の小さい絵は写さない
- 写しは `site/public/game/lo/<元と同じ置き場>/<元と同じ名>.webp`。縮める割合は `LO_PPU ÷ ART_PX_PER_UNIT`
  （`layout.ts` の数を読む）。縮めるときは透明の縁が黒ずまないよう、色に透明度を掛けてから縮める
- 目録の行に `lo: {src, w, h, of}` を足す（`of` は元の絵の中身のハッシュの頭 12 字）。元の絵が描き直されて
  ハッシュが合わなくなった写しは焼き直す。目録の行を書き直す道具（`game_art.py`・`plotbefore.mjs`）は `lo` を
  持ち越さないので、その行は写しが無いまま（描き手は元の絵を読む）になり、`--check` と `gamedef.mjs` が落ちる

  python3 tools/game/art_lo.py            # 焼く（変わっていない写しは焼き直さない）・目録に並べる・重さの表
  python3 tools/game/art_lo.py --force    # 全部焼き直す
  python3 tools/game/art_lo.py --check    # 焼かずに確かめる。足りない・古い・余った写しがあれば終了コード 1

見張りは `tools/sprites/artlo_selftest.py`（`--check` と、写しの指紋を1字ずらした目録で落ちる対照）。
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
PUB = REPO / "site" / "public"
ART = PUB / "game" / "art.json"
LAYOUT = REPO / "site" / "components" / "game" / "layout.ts"
LO_DIR = "/game/lo/"
DIRS = ("/game/house/", "/game/facility/", "/game/plot/")
#: 写しの細かさ（1 ワールド単位あたりの px）。引きは 1単位 0.5px 以下、近景のスマホでも 5px なので、
#: 遠くの建物はこれで足り、近くの建物だけ元の絵（10px）に差し替える
LO_PPU = 2.5
#: これより長い辺を持つ絵だけ写す
MIN_SIDE = 2048
#: webp の質（色・透明度）。写しは引きで 1単位 1px 前後に縮めて映すので、元の絵（q70〜85）より下げても見分けが付かない。
#: 観覧車の細い輻（や）のように透明の所が多い絵は透明度の層が重さの半分を占めるので、透明度も同じ帯に下げる
QUALITY = 70
ALPHA_QUALITY = 70


def art_ppu() -> float:
    m = re.search(r"export const ART_PX_PER_UNIT = ([0-9.]+);", LAYOUT.read_text(encoding="utf-8"))
    if not m:
        sys.exit(f"{LAYOUT} に ART_PX_PER_UNIT が無い")
    return float(m.group(1))


def digest(path: Path) -> str:
    return hashlib.sha1(path.read_bytes()).hexdigest()[:12]


def wants_lo(e: dict) -> bool:
    s = e.get("src") or ""
    return s.startswith(DIRS) and max(e.get("w", 0), e.get("h", 0)) > MIN_SIDE


def lo_src(src: str) -> str:
    return LO_DIR + src[len("/game/") :]


def bake(src_path: Path, out: Path, w: int, h: int) -> None:
    im = Image.open(src_path).convert("RGBA")
    small = im.convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")
    out.parent.mkdir(parents=True, exist_ok=True)
    small.save(out, "WEBP", quality=QUALITY, method=6, alpha_quality=ALPHA_QUALITY)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    ap.add_argument("--check", action="store_true", help="焼かずに確かめる")
    ap.add_argument("--force", action="store_true", help="全部焼き直す")
    ap.add_argument("--art", type=Path, default=ART, help="確かめる目録（見張りの対照が、ずらした目録を渡す。--check のときだけ）")
    a = ap.parse_args()
    if a.art != ART and not a.check:
        sys.exit("--art は --check のときだけ")

    f = LO_PPU / art_ppu()
    art = json.loads(a.art.read_text(encoding="utf-8"))
    by_src: dict[str, list[str]] = {}
    for k, e in art.items():
        if wants_lo(e):
            by_src.setdefault(e["src"], []).append(k)
        elif "lo" in e:
            if a.check:
                print(f"余り: {k} は写さない絵なのに lo を持つ")
            else:
                del e["lo"]

    bad = 0
    hi_total = lo_total = 0
    rows = []
    for src, keys in sorted(by_src.items()):
        path = PUB / src.lstrip("/")
        if not path.is_file():
            print(f"絵が無い: {src}（{', '.join(keys)}）")
            bad += 1
            continue
        e0 = art[keys[0]]
        w, h = max(1, round(e0["w"] * f)), max(1, round(e0["h"] * f))
        want = {"src": lo_src(src), "w": w, "h": h, "of": digest(path)}
        out = PUB / want["src"].lstrip("/")
        fresh = out.is_file() and all(art[k].get("lo") == want for k in keys)
        if a.check:
            if not fresh:
                print(f"古い・無い: {src}（{', '.join(keys)}）")
                bad += 1
        elif a.force or not fresh:
            bake(path, out, w, h)
        if not a.check:
            for k in keys:
                art[k]["lo"] = want
        hi, lo = path.stat().st_size, out.stat().st_size if out.is_file() else 0
        hi_total += hi
        lo_total += lo
        rows.append((src, e0["w"], e0["h"], w, h, hi, lo))

    used = {lo_src(s) for s in by_src}
    for p in sorted((PUB / LO_DIR.strip("/")).rglob("*.webp")) if (PUB / LO_DIR.strip("/")).is_dir() else []:
        rel = "/" + p.relative_to(PUB).as_posix()
        if rel not in used:
            if a.check:
                print(f"余りの写し: {rel}")
                bad += 1
            else:
                p.unlink()

    if not a.check:
        ART.write_text(json.dumps(dict(sorted(art.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    print(f"\n| 元の絵 | 元（px） | 写し（px） | 元（KB） | 写し（KB） |")
    print("| --- | --- | --- | --- | --- |")
    for src, w0, h0, w, h, hi, lo in rows:
        print(f"| {src} | {w0}×{h0} | {w}×{h} | {hi // 1024} | {lo // 1024} |")
    print(f"\n{len(rows)}枚: 元 {hi_total / 1e6:.1f}MB → 写し {lo_total / 1e6:.2f}MB（1単位 {LO_PPU}px）")
    if a.check:
        print(f"落ちた行: {bad}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
