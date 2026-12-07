#!/usr/bin/env python3
"""焼いてある写真の WebP を、焼く道具（`guide_bake.WEBP_Q`）と同じ品質で詰め直す。

焼き直し（元の写真を取り直す）が要らないように、いまある -960 などを読んで書き直す。
**詰めた結果が前より小さく、輝度の SSIM が下限以上のものだけ置き換える**（手で1枚ずつ縮めない）。

  python3 python/webp_slim.py site/public/travel/egypt site/public/guide/egypt   # 詰める
  python3 python/webp_slim.py --dry <dir>                                        # 表だけ
"""
import io, sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from guide_bake import WEBP_Q  # noqa: E402

MIN_SSIM = 0.97
MIN_W = 480  # 120px の札の絵は詰めない（もともと 78 で小さい）


def _box(a, k=7):
    c = np.cumsum(np.cumsum(np.pad(a, ((1, 0), (1, 0))), 0), 1)
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


def ssim(a: Image.Image, b: Image.Image) -> float:
    a = np.asarray(a.convert("L"), float)
    b = np.asarray(b.convert("L"), float)
    c1, c2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    ma, mb = _box(a), _box(b)
    va, vb, cv = _box(a * a) - ma * ma, _box(b * b) - mb * mb, _box(a * b) - ma * mb
    return float((((2 * ma * mb + c1) * (2 * cv + c2)) / ((ma * ma + mb * mb + c1) * (va + vb + c2))).mean())


def slim(path: Path):
    """(前, 後, ssim) 置き換えられなければ後は None"""
    ref = Image.open(path)
    if ref.width < MIN_W:
        return None
    ref = ref.convert("RGB")
    b = io.BytesIO()
    ref.save(b, "WEBP", quality=WEBP_Q, method=6)
    before, after = path.stat().st_size, len(b.getvalue())
    s = ssim(ref, Image.open(io.BytesIO(b.getvalue())))
    return before, (after if after < before and s >= MIN_SSIM else None), s, b.getvalue()


def main(argv):
    dry = "--dry" in argv
    for d in [a for a in argv if not a.startswith("--")]:
        for p in sorted(Path(d).rglob("*.webp")):
            r = slim(p)
            if not r:
                continue
            before, after, s, data = r
            print(f"{p}  {before}  {after or '-'}  ssim={s:.4f}")
            if after and not dry:
                p.write_bytes(data)


if __name__ == "__main__":
    main(sys.argv[1:])
