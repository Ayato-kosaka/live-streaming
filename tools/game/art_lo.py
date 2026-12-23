#!/usr/bin/env python3
"""
建物の絵（家・施設・名所。1単位 10px。G-130）の**小さい写し**と**中くらいの写し**を焼いて、目録に並べる。

島の描き手（`components/game/scene.ts`）は、引きと遠くの建物を小さい写し（`lo`。1単位 `LO_PPU` px 前後）で描き、
近景のカメラの周りに入った建物だけ、細かい絵を後から読んで差し替える。元の絵は 62枚で 25MB あり、島に入るたびに
全部を読むとスマホで出せなかった（#1660）。差し替える細かい絵は、近景が1単位 `MD_PPU` px で足りる端末（スマホ）では
中くらいの写し（`md`）、足りない端末（PC・タブレット）では元の絵。元の絵を開くと1枚 31〜42MB になり、スマホで
近景を歩くと描くプロセスが落ちた（#375・G-156）

**スマホがはじめに読むのは、もう一段小さい写し（`xs`。1単位 `XS_PPU` px）。** Ver.4 の島は建物が 33枚に増え、`lo` だけで
開くと 78MB になって記憶の予算を超えた（#944・記録 #410）。スマホの引き（1単位 0.3px）と見わたす（1.6px）は `xs` で足り、
近景のカメラの周りは `md` に差し替わるので、映る細かさは変わらない

- 写すのは `site/public/game/{house,facility,plot}/` の絵のうち、長い辺が `MIN_SIDE` px を超えるもの
  （1単位 10px の建物の絵。古い端末の絵の上限 2048px を越える）。屋台や小物の小さい絵は写さない
- 写しは `site/public/game/<lo|md>/<元と同じ置き場>/<元と同じ名>.webp`。縮める割合は `LO_PPU`（`MD_PPU`）÷
  `ART_PX_PER_UNIT`（`layout.ts` の数を読む）。縮めるときは透明の縁が黒ずまないよう、色に透明度を掛けてから縮める
- 目録の行に `lo: {src, w, h, of}` と `md: {src, w, h, of}` を足す（`of` は元の絵の中身のハッシュの頭 12 字）。
  元の絵が描き直されてハッシュが合わなくなった写しは焼き直す。目録の行を書き直す道具（`game_art.py`・`plotbefore.mjs`）は
  `lo`・`md` を持ち越さないので、その行は写しが無いまま（描き手は元の絵を読む）になり、`--check` と `gamedef.mjs` が落ちる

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
DIRS = ("/game/house/", "/game/facility/", "/game/plot/")
#: 写しの細かさ（1 ワールド単位あたりの px）。引きは 1単位 0.5px 以下、近景のスマホでも 5px なので、
#: 遠くの建物はこれで足り、近くの建物だけ元の絵（10px）に差し替える
LO_PPU = 2.5
#: 中くらいの写しの細かさ。スマホの近景（画面の横幅 390px・画素比 2 で 1単位 5px）にちょうど足りる。開くと元の絵の 1/4
MD_PPU = 5.0
#: いちばん小さい写しの細かさ。スマホの「見わたす」（1単位 1.6px）にちょうど足りる
XS_PPU = 1.6
#: 写しの段（目録の鍵 → 細かさ・置き場）
TIERS = {"xs": (XS_PPU, "/game/xs/"), "lo": (LO_PPU, "/game/lo/"), "md": (MD_PPU, "/game/md/")}
#: これより長い辺を持つ絵だけ写す
MIN_SIDE = 2048
#: 長い辺が `MIN_SIDE` 以下の絵（置き物と、公園の東屋・城壁）で、島に映る大きさより細かすぎる絵 → その絵の、島での細かさ（1単位あたりの px。Ver.4 の島の背から
#: 出した値）。`md` だけを焼き、描き手は足りる端末（スマホ）でだけ元の絵の代わりに読む（足りるかは描き手が見る。ここの数が
#: 古くなっても、重くなるだけで粗くは映らない）
PROPS = {
    "/game/facility/gazebo.webp": 11.0,
    "/game/facility/city-wall.webp": 10.3,
    "/game/prop/xmas-tree-plaza.webp": 5.9,
    "/game/prop/gather-olive-ripe.webp": 9.1,
    "/game/prop/gather-olive-idle.webp": 9.1,
    "/game/prop/gather-mill-idle.webp": 13.6,
    "/game/prop/gather-mill-ripe.webp": 13.6,
    "/game/stove/stove-1-open.webp": 10.0,
    "/game/stove/stove-1-closed.webp": 10.1,
    "/game/facility/errand-post.webp": 9.5,
    "/game/prop/eatery-bazaar.webp": 8.8,
    "/game/prop/eatery-newtown.webp": 8.1,
    "/game/prop/eatery-oldtown.webp": 8.1,
    "/game/prop/gather-rack-idle.webp": 8.2,
    "/game/prop/gather-rack-ripe.webp": 8.2,
    "/game/prop/gather-hive-ripe.webp": 8.2,
    "/game/prop/gather-hive-idle.webp": 8.2,
    "/game/prop/gather-spice-ripe.webp": 9.3,
    "/game/prop/gather-spice-idle.webp": 12.7,
    **{
        f"/game/prop/{n}.webp": 7.8
        for n in (
            "crop-tomato-ripe",
            "crop-tomato-grow",
            "crop-paprika-ripe",
            "crop-paprika-grow",
            "crop-potato-ripe",
            "crop-carrot-ripe",
            "crop-onion-ripe",
            "crop-garlic-ripe",
            "farm-plot-empty",
        )
    },
}
#: 通りの小さな店（V-D05-10）の閉まった姿 → 島での細かさ（目録の `k` = 0.1818 の逆数）。長い辺は `MIN_SIDE` に届かないが、8軒が島の
#: 端から端まで散っていて、写しが無いと1軒も見えない所でも8枚とも開いたままになり、記憶の予算を超えた。`lo` だけを焼く:
#: 近くの店は元の絵に差し替わる（`md` は元の絵とほとんど同じ細かさなので焼かない）。`xs` から始めると、細かい絵へ差し替えない軽い段で
#: 看板と窓がぼける
FRONTS = {
    f"/game/eat/{n}-shut.webp": 5.5
    for n in ("byrek", "gjelltore", "doner", "chorba", "banitsa", "mekitsa", "papanasi", "musaka")
}
#: 焼き栗の屋台（降り立つ所の脇）。前は細かさを 18.1 と書いていて（実際は 1単位 8px。`art.ts` の 0.125 の逆数）、写しが粗すぎて
#: スマホでは使われず、元の絵のまま開いていた。軽い段は `lo`、ふつうのスマホは近くで `md`
CARTS = {"/game/prop/chestnut-cart.webp": 8.0}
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


def tiers_of(src: str) -> tuple[str, ...]:
    """その絵に焼く段。写さない絵は空"""
    return ("md",) if src in PROPS else ("lo",) if src in FRONTS else ("lo", "md") if src in CARTS else tuple(TIERS)


def tier_src(tier: str, src: str) -> str:
    return TIERS[tier][1] + src[len("/game/") :]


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

    ppu = art_ppu()
    art = json.loads(a.art.read_text(encoding="utf-8"))
    by_src: dict[str, list[str]] = {}
    for k, e in art.items():
        want = wants_lo(e) or e.get("src") in PROPS or e.get("src") in FRONTS or e.get("src") in CARTS
        if want:
            by_src.setdefault(e["src"], []).append(k)
        for tier in TIERS:
            if tier in e and not (want and tier in tiers_of(e["src"])):
                if a.check:
                    print(f"余り: {k} は写さない絵なのに {tier} を持つ")
                else:
                    del e[tier]

    bad = 0
    total = {"hi": 0, **{t: 0 for t in TIERS}}
    rows = []
    for src, keys in sorted(by_src.items()):
        path = PUB / src.lstrip("/")
        if not path.is_file():
            print(f"絵が無い: {src}（{', '.join(keys)}）")
            bad += 1
            continue
        e0 = art[keys[0]]
        of = digest(path)
        row = [src, e0["w"], e0["h"], path.stat().st_size]
        total["hi"] += row[-1]
        for tier in TIERS:
            if tier not in tiers_of(src):
                row += ["—", 0]
                continue
            f = TIERS[tier][0] / (PROPS.get(src) or FRONTS.get(src) or CARTS.get(src) or ppu)
            w, h = max(1, round(e0["w"] * f)), max(1, round(e0["h"] * f))
            want = {"src": tier_src(tier, src), "w": w, "h": h, "of": of}
            out = PUB / want["src"].lstrip("/")
            fresh = out.is_file() and all(art[k].get(tier) == want for k in keys)
            if a.check:
                if not fresh:
                    print(f"古い・無い: {src} の {tier}（{', '.join(keys)}）")
                    bad += 1
            elif a.force or not fresh:
                bake(path, out, w, h)
            if not a.check:
                for k in keys:
                    art[k][tier] = want
            size = out.stat().st_size if out.is_file() else 0
            total[tier] += size
            row += [f"{w}×{h}", size]
        rows.append(row)

    for tier, (_, tdir) in TIERS.items():
        used = {tier_src(tier, s) for s in by_src if tier in tiers_of(s)}
        root = PUB / tdir.strip("/")
        for p in sorted(root.rglob("*.webp")) if root.is_dir() else []:
            rel = "/" + p.relative_to(PUB).as_posix()
            if rel not in used:
                if a.check:
                    print(f"余りの写し: {rel}")
                    bad += 1
                else:
                    p.unlink()

    if not a.check:
        ART.write_text(json.dumps(dict(sorted(art.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    print("\n| 元の絵 | 元（px） | 元（KB） | 極小（px） | 極小（KB） | 小（px） | 小（KB） | 中（px） | 中（KB） |")
    print("| --- | --- | --- | --- | --- | --- | --- | --- | --- |")
    for src, w0, h0, hi, xs_wh, xs, lo_wh, lo, md_wh, md in rows:
        print(f"| {src} | {w0}×{h0} | {hi // 1024} | {xs_wh} | {xs // 1024} | {lo_wh} | {lo // 1024} | {md_wh} | {md // 1024} |")
    print(
        f"\n{len(rows)}枚: 元 {total['hi'] / 1e6:.1f}MB → 極小の写し {total['xs'] / 1e6:.2f}MB（1単位 {XS_PPU}px）・小さい写し {total['lo'] / 1e6:.2f}MB（1単位 {LO_PPU}px）"
        f"・中くらいの写し {total['md'] / 1e6:.2f}MB（1単位 {MD_PPU}px）"
    )
    if a.check:
        print(f"落ちた行: {bad}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
