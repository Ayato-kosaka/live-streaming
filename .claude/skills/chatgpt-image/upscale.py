#!/usr/bin/env python3
"""**建物の絵を AI で拡大して、1単位 10px（G-130）に届かせる。**（Real-ESRGAN x4plus anime_6B・CPU）

ChatGPT の絵は長い辺 1536px までなので、背 270〜600 単位の建物は 1単位 2.3〜5px にしかならない。2026-12-09 に
島の建物 39枚を同じ型の拡大で 10px に届かせた（`docs/island-game.md` 17.1）。その手順を道具にしたもの:

1. 透明な所の色を、いちばん近い見えている画素の色で埋める（埋めないと、拡大が縁に黒いにじみを足す）
2. 色を 4倍に拡大する（384px の升に切って、縁を 16px 重ねて回す）。欲しい倍率が 4 より小さければ、先に「4倍して欲しい寸法の
   1.15 倍」まで縮めてから拡大する（計算は入力の画素に比例。2026-12-15、共用の箱で1枚 10分を超えたので）
3. **縁の黒い線を消す:** 元の絵を Lanczos で同じ寸法に伸ばした絵の、近く（7px）の最小と最大の間に色を収める
   （この型の拡大は輪郭に黒い線を足す。2026-12-09 に同じやり方で消した。元の寸法に縮めた色の差は平均 3〜8）
4. 透明度は Lanczos で伸ばす（拡大の型は透明度を知らない）
5. 欲しい寸法まで、色に透明度を掛けて縮める（透明の縁が黒ずまない）

    python3 .claude/skills/chatgpt-image/upscale.py <入力.png> <出力.png> <倍率>

重みは初回に `~/.cache/realesrgan/` へ落とす（GitHub の Real-ESRGAN の公開の重み 17MB）。torch（CPU 版）が要る:
`python3 -m pip install torch --index-url https://download.pytorch.org/whl/cpu`。4 コアで 1枚 1〜4分。
`game_art.py` の焼き（頼み書きの `ppu`）がこれを呼ぶ。見張りは `game_art_selftest.py` の 13（偽の拡大で流れを確かめる）。
"""
from __future__ import annotations

import sys
import urllib.request
from pathlib import Path

WEIGHTS_URL = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth"
WEIGHTS = Path.home() / ".cache/realesrgan/RealESRGAN_x4plus_anime_6B.pth"
NAME = "Real-ESRGAN x4plus anime_6B（CPU）→ 元の絵の近く 7px の最小・最大で切る（縁の黒い線を出さない）"
TILE, OVERLAP, CLAMP_PX = 384, 16, 7
#: 4倍の拡大の前に、4倍してちょうど欲しい寸法の何倍になるまで縮めるか（計算は入力の画素に比例する。×1.7 の家なら 1/4 で済む）
HEADROOM = 1.15

_net = None


def _model():
    global _net
    if _net is not None:
        return _net
    import torch
    from torch import nn
    import torch.nn.functional as F

    class RDB(nn.Module):
        def __init__(self, nf=64, gc=32):
            super().__init__()
            self.conv1 = nn.Conv2d(nf, gc, 3, 1, 1)
            self.conv2 = nn.Conv2d(nf + gc, gc, 3, 1, 1)
            self.conv3 = nn.Conv2d(nf + 2 * gc, gc, 3, 1, 1)
            self.conv4 = nn.Conv2d(nf + 3 * gc, gc, 3, 1, 1)
            self.conv5 = nn.Conv2d(nf + 4 * gc, nf, 3, 1, 1)
            self.lrelu = nn.LeakyReLU(0.2, True)

        def forward(self, x):
            x1 = self.lrelu(self.conv1(x))
            x2 = self.lrelu(self.conv2(torch.cat((x, x1), 1)))
            x3 = self.lrelu(self.conv3(torch.cat((x, x1, x2), 1)))
            x4 = self.lrelu(self.conv4(torch.cat((x, x1, x2, x3), 1)))
            return self.conv5(torch.cat((x, x1, x2, x3, x4), 1)) * 0.2 + x

    class RRDB(nn.Module):
        def __init__(self, nf=64, gc=32):
            super().__init__()
            self.rdb1, self.rdb2, self.rdb3 = RDB(nf, gc), RDB(nf, gc), RDB(nf, gc)

        def forward(self, x):
            return self.rdb3(self.rdb2(self.rdb1(x))) * 0.2 + x

    class RRDBNet(nn.Module):
        def __init__(self, nb=6, nf=64, gc=32):
            super().__init__()
            self.conv_first = nn.Conv2d(3, nf, 3, 1, 1)
            self.body = nn.Sequential(*[RRDB(nf, gc) for _ in range(nb)])
            self.conv_body = nn.Conv2d(nf, nf, 3, 1, 1)
            self.conv_up1 = nn.Conv2d(nf, nf, 3, 1, 1)
            self.conv_up2 = nn.Conv2d(nf, nf, 3, 1, 1)
            self.conv_hr = nn.Conv2d(nf, nf, 3, 1, 1)
            self.conv_last = nn.Conv2d(nf, 3, 3, 1, 1)
            self.lrelu = nn.LeakyReLU(0.2, True)

        def forward(self, x):
            feat = self.conv_first(x)
            feat = feat + self.conv_body(self.body(feat))
            feat = self.lrelu(self.conv_up1(F.interpolate(feat, scale_factor=2, mode="nearest")))
            feat = self.lrelu(self.conv_up2(F.interpolate(feat, scale_factor=2, mode="nearest")))
            return self.conv_last(self.lrelu(self.conv_hr(feat)))

    if not WEIGHTS.is_file():
        WEIGHTS.parent.mkdir(parents=True, exist_ok=True)
        tmp = WEIGHTS.with_suffix(".part")
        urllib.request.urlretrieve(WEIGHTS_URL, tmp)
        tmp.rename(WEIGHTS)
    sd = torch.load(WEIGHTS, map_location="cpu", weights_only=True)
    sd = sd.get("params_ema") or sd.get("params") or sd
    net = RRDBNet()
    net.load_state_dict(sd, strict=True)
    net.eval()
    _net = net
    return net


def x4(rgb):
    """色（H×W×3、0〜1 の float32）を 4倍に。升に切って回す"""
    import numpy as np
    import torch
    net = _model()
    H, W = rgb.shape[:2]
    out = np.zeros((H * 4, W * 4, 3), np.float32)
    with torch.inference_mode():
        for y in range(0, H, TILE):
            for x in range(0, W, TILE):
                y0, x0 = max(0, y - OVERLAP), max(0, x - OVERLAP)
                y1, x1 = min(H, y + TILE + OVERLAP), min(W, x + TILE + OVERLAP)
                t = torch.from_numpy(np.ascontiguousarray(rgb[y0:y1, x0:x1].transpose(2, 0, 1)))[None]
                o = net(t)[0].clamp_(0, 1).numpy().transpose(1, 2, 0)
                ty, tx = (y - y0) * 4, (x - x0) * 4
                h, w = min(TILE, H - y) * 4, min(TILE, W - x) * 4
                out[y * 4:y * 4 + h, x * 4:x * 4 + w] = o[ty:ty + h, tx:tx + w]
    return out


def fill_clear(arr):
    """透明な所（alpha 0）の色を、いちばん近い見えている画素の色で埋める"""
    import numpy as np
    from scipy import ndimage as ndi
    a = arr.copy()
    seen = a[..., 3] > 0
    if seen.all() or not seen.any():
        return a
    _, (iy, ix) = ndi.distance_transform_edt(~seen, return_indices=True)
    a[..., :3] = a[iy, ix, :3]
    return a


def upscale(arr, scale: float, enlarge=None):
    """RGBA（uint8）を `scale` 倍に。`enlarge` は 4倍の拡大（既定は Real-ESRGAN。見張りは偽物を渡す）"""
    import numpy as np
    from PIL import Image
    from scipy import ndimage as ndi
    H, W = arr.shape[:2]
    filled = fill_clear(arr)
    pre = min(1.0, scale * HEADROOM / 4)
    src = filled[..., :3]
    if pre < 0.95:   # 欲しい寸法の 1.15 倍に届く分だけ拡大する。色の上限・下限は元の寸法の絵から取るので、細部は元の絵を越えない
        src = np.asarray(Image.fromarray(src).resize((max(1, round(W * pre)), max(1, round(H * pre))), Image.LANCZOS))
    rgb = src.astype(np.float32) / 255
    big = (enlarge or x4)(rgb)
    BH, BW = big.shape[:2]
    base = np.asarray(Image.fromarray(filled[..., :3]).resize((BW, BH), Image.LANCZOS)).astype(np.float32) / 255
    lo = ndi.minimum_filter(base, size=(CLAMP_PX, CLAMP_PX, 1))
    hi = ndi.maximum_filter(base, size=(CLAMP_PX, CLAMP_PX, 1))
    big = np.clip(big, lo, hi)
    alpha = np.asarray(Image.fromarray(arr[..., 3]).resize((BW, BH), Image.LANCZOS))
    rgba = np.dstack([np.round(big * 255).astype(np.uint8), alpha])
    tw, th = max(1, round(W * scale)), max(1, round(H * scale))
    im = Image.fromarray(rgba, "RGBA")
    if (tw, th) != (BW, BH):
        im = im.convert("RGBa").resize((tw, th), Image.LANCZOS).convert("RGBA")
    out = np.asarray(im).copy()
    out[..., 3][out[..., 3] >= 250] = 255
    out[..., 3][out[..., 3] <= 8] = 0
    out[..., :3][out[..., 3] == 0] = 0
    return out


def main(argv=None) -> int:
    import numpy as np
    from PIL import Image
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 3:
        print(__doc__.split("\n\n")[0])
        return 2
    src, dst, scale = Path(argv[0]), Path(argv[1]), float(argv[2])
    out = upscale(np.asarray(Image.open(src).convert("RGBA")), scale)
    Image.fromarray(out, "RGBA").save(dst)
    print(f"{src.name} → {dst}（{out.shape[1]}x{out.shape[0]}）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
