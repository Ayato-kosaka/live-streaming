"""表紙の看板ロゴ（`site/public/logos/ayato-island.webp`）の、切り落とされた下の辺を閉じる。

    python3 tools/sprites/logo_foot.py <元の絵 900x410> <出す絵>

元の看板は下に帯と吊り板が続く絵で、読めない帯を運ばないよう上の 410px だけを使っていた（`app/page.tsx`）。
切り口がまっすぐな線のまま出て、看板が途中でちぎれて見えた（レビュー 2026-12-22）。字の札の下までを元の絵から取り、
下のふちだけを同じ色の角の丸い縁で描き足す。元の絵が替わったときに、もう一度かける。
"""

import sys

from PIL import Image, ImageDraw

W, H = 900, 440
S = 4
CREAM = (254, 242, 212, 255)
EDGE = (246, 232, 196, 255)
ORANGE = (233, 134, 6, 255)


def main(src: str, out: str) -> None:
    im = Image.open(src).convert("RGBA")
    if im.size != (900, 410):
        sys.exit(f"元の絵は 900x410 のはず: {im.size}")
    big = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)

    def rr(x0: float, y1: float, x1: float, r: float, color: tuple) -> None:
        d.rounded_rectangle([x0 * S, 200 * S, x1 * S, y1 * S], r * S, fill=color)

    rr(1, 439, 899, 58, EDGE)
    rr(1, 435, 899, 56, CREAM)
    rr(12, 426, 888, 46, ORANGE)
    rr(22, 416, 878, 37, CREAM)
    foot = big.resize((W, H), Image.LANCZOS)
    o = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    o.paste(foot.crop((0, 362, W, H)), (0, 362))
    # 上は元の絵。字の札（下の端 y 388）と両わきの点も元の絵から
    o.paste(im.crop((0, 0, W, 362)), (0, 0))
    o.paste(im.crop((44, 362, 856, 392)), (44, 362))
    o.save(out, "WEBP", quality=88, method=6)
    print(out, o.size)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
