#!/usr/bin/env python3
"""**島の部品（`site/public/sprites`）・宿の料理・伝説の企画の絵を、格子の1枚にまとめて ChatGPT（EC2 の Chrome）に描かせ、切り分けて焼く。**

    python3 .claude/skills/chatgpt-image/sprite_art.py plan  [--only b1 d1 …]
    python3 .claude/skills/chatgpt-image/sprite_art.py kick  --work <スクラッチ> [--only …]
    python3 .claude/skills/chatgpt-image/sprite_art.py take  --work <スクラッチ> [--wait]      # 持ち帰るだけ。--wait は run_in_background で
    python3 .claude/skills/chatgpt-image/sprite_art.py sheet --work <スクラッチ> [--only …]    # 切り分けた見え方を1枚に（焼く前に見る）
    python3 .claude/skills/chatgpt-image/sprite_art.py bake  --work <スクラッチ> [--only …]    # sprites/*.png・hero/*.png を置いて meta.py を回す

1枚に 4〜16 品を描かせるので、163 品が 28 回の頼みで済む（1回 1.5〜5分）。品と描写は `sprites/world.json`。
`redraw` の品は、いまの絵を同じ格子に並べて渡し、同じ物・同じ向きのまま画風だけを替えさせる（島の置き場と足元が動かない）。
EC2 の一括・混雑の休み・持ち帰りは `legend_art.py` のもの。描き直しは頼み書きのシートに `"v": 2` と `"fix"`（英語の一言）を書いて `kick --only`。
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import legend_art as la  # noqa: E402

la.ga.PACK_PY = la.ga.PACK_PY.replace('convert("RGB")', 'convert("RGBA")')   # 透過のまま持ち帰る（RGB にすると、透明の下のごみが見える）
ROOT = la.ROOT
SPRITES = ROOT / "site/public/sprites"
DISH_REF = ("biryani", "okonomiyaki", "chicken-sukiyaki", "chicken-curry")


def spec_() -> dict:
    s = json.loads((HERE / "sprites/world.json").read_text(encoding="utf-8"))
    s["_slug"] = "sprites-world"
    return s


def names_of(s: dict) -> list[str]:
    return s.get("redraw") or list(s.get("cells", {}))


def grid_image(files: list[Path], cols: int, rows: int, cell: int, out: Path) -> Path:
    from PIL import Image
    im = Image.new("RGB", (cols * cell, rows * cell), "white")
    for i, f in enumerate(files):
        p = Image.open(f).convert("RGBA")
        k = cell * 0.78 / max(p.size)
        p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)
        im.paste(p, ((i % cols) * cell + (cell - p.width) // 2, (i // cols) * cell + (cell - p.height) // 2), p)
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, quality=93)
    return out


def prompt_of(spec: dict, s: dict) -> str:
    st = spec["style"][s.get("style", "cover" if s.get("cover") else "tile" if s.get("tile") else "toy")]
    fix = s.get("fix", "")
    if s.get("cover"):
        return f"{fix}{st} SCENE: {s['scene']} {spec['notext']}"
    if s.get("tile"):
        return f"{fix}{st} CONTENT: {s['scene']} {spec['notext']}"
    cols, rows = s["grid"]
    n = len(names_of(s))
    lay = (f"Make ONE PNG with a fully transparent background containing exactly {n} separate items laid out in a strict grid of "
           f"{cols} columns and {rows} rows, one item per cell, each centred in its cell, all at the same visual size, filling about "
           f"80% of the cell, with clear empty transparent space between items so that nothing touches or overlaps. ")
    lay += "Canvas: square 1024x1024 or larger. " if cols == rows else "Canvas: wide 1536x1024. "
    if s.get("redraw"):
        st = st.replace("It is a mild sunny season: NO snow,", "Snow is allowed only on the snowy items;") if s.get("snow") else st
        return (f"{fix}The first attached image is a sheet of {n} simple old objects. Redraw every one of them as a beautiful new asset: keep the "
                f"same object, the same position in the grid, the same viewing angle, direction and proportions, but replace the crude "
                f"flat-faceted look completely with the style of the second attached image. Trees get lush rounded layered foliage, "
                f"flowers get soft petals, rocks get smooth natural shapes with moss, wood gets warm grain. Only a tiny soft contact shadow directly under each item; "
                f"no grass base. {lay}{st} {spec['notext']}")
    items = " ".join(f"({i + 1}) {d}." for i, d in enumerate(s["cells"].values()))
    return f"{fix}{lay}{st} {s.get('pre', '')} ITEMS in reading order, left to right, top to bottom: {items} {spec['notext']}"


def files_of(spec: dict, key: str, s: dict, work: Path) -> list[tuple[str, str]]:
    D = spec["ec2_dir"]
    inn = work / "in"
    inn.mkdir(parents=True, exist_ok=True)
    loc: list[Path] = []
    if s.get("cover"):
        loc = [la.white(ROOT / "site/public/play/art/travel.webp", inn / "ref-travel.webp"),
               la.white(ROOT / "site/public/characters/ayato.webp", inn / "ayato.webp")]
    elif s.get("redraw"):
        cols, rows = s["grid"]
        old = inn / f"old-{key}.webp"
        if not old.is_file():   # 焼いたあとに蹴り直しても、渡すのは前の絵（焼いた絵を渡すと、にじみが重なる）
            grid_image([SPRITES / f"{n}.webp" for n in s["redraw"]], cols, rows, 1024 // max(cols, rows), old)
        loc = [old, la.white(ROOT / "site/public/tip/station.webp", inn / "station.webp")]
    elif s.get("style") == "dish":
        loc = [grid_image([ROOT / f"site/public/game/dish/{n}.webp" for n in DISH_REF], 2, 2, 512, inn / "dish-ref.webp")]
    else:
        loc = [la.white(ROOT / r, inn / Path(r).name) for r in s.get("refs", [])]
    return [(str(p), f"{D}/in/{p.stem}.png") for p in loc]


def slots(spec: dict, work: Path, only=None) -> list[dict]:
    out = []
    for key, s in spec["sheets"].items():
        if only and key not in only:
            continue
        v = s.get("v", 1)
        out.append({"slot": key, "key": key, "id": key + (f"-{v}" if v > 1 else ""), "prompt": prompt_of(spec, s),
                    "files": files_of(spec, key, s, work) if work else [], "label": s.get("label", key),
                    "title": f"{time.strftime('%Y-%m-%d')} {'新しく描く' if v == 1 else '描き直し'}：{spec['ja']}（{s.get('label', key)}）"})
    return out


def raw_of(work: Path, key: str, s: dict) -> Path | None:
    v = s.get("v", 1)
    for x in (".png", ".webp"):
        p = work / "raw" / f"{key}{f'-{v}' if v > 1 else ''}-0{x}"
        if p.is_file():
            return p
    return None


def alpha_image(p: Path):
    """透過で来なければ、白い地を抜く"""
    from PIL import Image
    import numpy as np
    im = Image.open(p).convert("RGBA")
    a = np.asarray(im.getchannel("A"))
    if (a < 12).mean() > 0.15:
        return im
    out = p.parent / f"{p.stem}.cut.png"
    if not out.is_file():
        subprocess.run([sys.executable, str(HERE / "cutout.py"), str(p), str(out)], check=True, capture_output=True)
    return Image.open(out).convert("RGBA")


def split(p: Path, grid: list[int], names: list[str]) -> dict:
    """つながった塊ごとに、いちばん近いマスへ配る（マスの線をはみ出した枝や煙を切らない）"""
    import numpy as np
    from PIL import Image
    from scipy import ndimage as ndi
    im = alpha_image(p)
    A = np.asarray(im).copy()
    A[..., 3][A[..., 3] < 10] = 0
    A[..., 3][A[..., 3] > 247] = 255
    cols, rows = grid
    H, W = A.shape[:2]
    lab, n = ndi.label(ndi.binary_dilation(A[..., 3] > 40, iterations=max(2, W // 400)))
    own = np.zeros(n + 1, int) - 1
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        cy, cx = (sl[0].start + sl[0].stop) / 2, (sl[1].start + sl[1].stop) / 2
        own[i] = min(rows - 1, int(cy / H * rows)) * cols + min(cols - 1, int(cx / W * cols))
        if (sl[1].stop - sl[1].start) > W / cols * 1.35 or (sl[0].stop - sl[0].start) > H / rows * 1.35:
            print(f"  ！ {p.name}: 品どうしがつながっている（マス {own[i] + 1}）")
    # 影などの薄い画素は、いちばん近い塊のもの
    idx = ndi.distance_transform_edt(lab == 0, return_distances=False, return_indices=True)
    cell = own[lab[tuple(idx)]]
    out = {}
    for k, name in enumerate(names):
        m = (cell == k) & (A[..., 3] > 0)
        if m.sum() < 400:
            print(f"  ✕ {p.name}: {name} が無い")
            continue
        B = A.copy()
        B[~m] = 0
        q = Image.fromarray(B)
        out[name] = q.crop(Image.fromarray((m * 255).astype("uint8")).getbbox())
    return out


def pieces(spec: dict, work: Path, only=None):
    for key, s in spec["sheets"].items():
        if (only and key not in only) or s.get("cover") or s.get("tile"):
            continue
        p = raw_of(work, key, s)
        if p:
            yield key, s, {k: v for k, v in split(p, s["grid"], names_of(s)).items() if k not in s.get("drop", [])}


def sheet(spec: dict, work: Path, only=None) -> int:
    from PIL import Image, ImageDraw
    got = [(f"{n}", im) for _, _, d in pieces(spec, work, only) for n, im in d.items()]
    if not got:
        print("切り分けるものが無い")
        return 2
    c, cols = 190, 10
    o = Image.new("RGB", (c * cols, (c + 14) * ((len(got) + cols - 1) // cols)), (246, 240, 214))
    d = ImageDraw.Draw(o)
    for i, (n, im) in enumerate(got):
        q = im.copy()
        q.thumbnail((c - 12, c - 12))
        x, y = (i % cols) * c, (i // cols) * (c + 14)
        o.paste(q, (x + (c - q.width) // 2, y + (c - q.height) // 2), q)
        d.text((x + 4, y + c), f"{n[:24]} {max(im.size)}", fill=(70, 50, 20))
    o.save(work / "sheet.jpg", quality=86)
    print(f"{len(got)} 品 → {work / 'sheet.jpg'}")
    return 0


def seamless(im, size: int, band: float = 0.18):
    """端を反対側の中身とぼかしてつなぎ、継ぎ目の無い1枚にする"""
    import numpy as np
    from PIL import Image
    A = np.asarray(im.convert("RGB").resize((size + int(size * band),) * 2, Image.LANCZOS)).astype(float)
    b = A.shape[0] - size
    t = np.linspace(0, 1, b)
    A[:b] = A[:b] * t[:, None, None] + A[size:] * (1 - t)[:, None, None]
    A[:, :b] = A[:, :b] * t[None, :, None] + A[:, size:] * (1 - t)[None, :, None]
    return A[:size, :size]


def bake_tile(p: Path, kind: str) -> None:
    """草は明暗だけを取り出す（色は島ごとの変数が持つ）。石畳は色ごと"""
    import numpy as np
    from PIL import Image
    from scipy import ndimage as ndi
    A = seamless(Image.open(p), 384)
    out = ROOT / "site/public/sprites/ground"
    out.mkdir(exist_ok=True)
    if kind == "path":
        Image.fromarray(A.clip(0, 255).astype("uint8")).save(out / "path.webp", quality=80, method=6)
        return
    L = A @ np.array([0.3, 0.59, 0.11])
    D = L - ndi.gaussian_filter(L, 40, mode="wrap")
    D = D / (np.percentile(np.abs(D), 98) + 1e-6)
    O = np.zeros(A.shape[:2] + (4,))
    O[..., :3] = np.where(D[..., None] > 0, np.array([255, 255, 214]), np.array([14, 62, 30]))
    O[..., 3] = (np.abs(D).clip(0, 1) * 120)
    Image.fromarray(O.astype("uint8")).save(out / "grass.webp", quality=70, alpha_quality=60, method=6)


def bake(spec: dict, work: Path, only=None) -> int:
    from PIL import Image, ImageOps
    n = 0
    for _, s, d in pieces(spec, work, only):
        for name, im in d.items():
            im.save(SPRITES / f"{name}.png")
            if name.startswith(("dish-", "legend-")) or (SPRITES / "hero" / f"{name}.webp").is_file():
                im.save(SPRITES / "hero" / f"{name}.png")
            n += 1
    for key, s in spec["sheets"].items():
        if not s.get("cover") or (only and key not in only):
            continue
        p = raw_of(work, key, s)
        if not p:
            continue
        out = ROOT / "site/public" / s["cover"]
        out.mkdir(parents=True, exist_ok=True)
        im = Image.open(p).convert("RGB")
        for name, w in (("cover", 1440), ("cover-720", 720)):
            q = ImageOps.fit(im, (w, w * 2 // 3), Image.LANCZOS)
            q.save(out / f"{name}.webp", quality=84, method=6)
        ImageOps.fit(im, (1200, 630), Image.LANCZOS, centering=(0.5, s.get("bias", 0.5))).save(out / "cover-1200x630.jpg", quality=86)
        n += 1
    for key, s in spec["sheets"].items():
        if s.get("tile") and (not only or key in only) and raw_of(work, key, s):
            bake_tile(raw_of(work, key, s), s["tile"])
            n += 1
    for slug in spec.get("from_game", []):   # ゲームの図鑑に在る料理は、同じ絵を使う（2枚目を描かない）
        im = Image.open(ROOT / f"site/public/game/dish/{slug}.webp").convert("RGBA")
        im.save(SPRITES / f"dish-{slug}.png")
        im.save(SPRITES / "hero" / f"dish-{slug}.png")
        n += 1
    print(f"置いた {n} 品")
    return subprocess.run([sys.executable, str(ROOT / "tools/sprites/meta.py"), str(SPRITES), str(ROOT / "site/content/sprites.json")], cwd=ROOT).returncode


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("cmd", choices=["plan", "kick", "take", "status", "sheet", "bake"])
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--work")
    ap.add_argument("--wait", action="store_true")
    ap.add_argument("--every", type=int, default=240)
    a = ap.parse_args()
    spec = spec_()
    if a.cmd == "plan":
        for s in slots(spec, None, a.only):
            print(f"{s['id']:<18} {len(s['prompt']):>5}字 {s['label']}")
        return 0
    if a.cmd == "status":
        return la.status(spec)
    if not a.work:
        la.die("--work が要る")
    work = Path(a.work)
    la.select = lambda spec, order, root, work, only=None, all_=False: slots(spec, work, only or a.only)   # 品の出どころだけ替える
    if a.cmd == "kick":
        return la.kick(spec, {}, ROOT, work, a.only)
    if a.cmd == "take":
        r = la.wait_done(spec, {}, ROOT, work, a.every, 6600) if a.wait else 0
        return r or la.fetch(spec, {}, ROOT, work)
    return (sheet if a.cmd == "sheet" else bake)(spec, work, a.only)


if __name__ == "__main__":
    sys.exit(main())
