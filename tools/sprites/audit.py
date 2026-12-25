"""焼いたスプライトを1枚ずつ測って、島から浮いているものを名指しする。

`docs/island-design.md` 2章の「絵の原則」は、そのまま数で測れる。

  1. 輪郭線を引かない        → 縁が、そのすぐ内側よりどれだけ暗いか（rim）
  2. 環境光をとても強くする  → いちばん暗いところの明るさ（dark = V の下位5%）
  3. 接地影を焼き込む        → 物の下に半透明の影があるか（shadow）
  4. 彩度と明度をどちらも高く → 彩度と明度の中央値（sat / val）

**目視で「浮いている」と言わない。** 306枚を並べて見ても、
どれが決まりを外しているかは分からない。数にしてから並べ替える。

  python3 tools/sprites/audit.py            # 外しているものだけ
  python3 tools/sprites/audit.py --all      # 全部を表で
  python3 tools/sprites/audit.py tree-      # 名前で絞る
"""
import json
import os
import sys

import numpy as np
from PIL import Image

SRC = os.path.join(os.path.dirname(__file__), "../../site/public/sprites")

# 物体とみなすアルファ。meta.py の SOLID と同じ
SOLID = 140
# 接地影とみなすアルファの幅。これより濃ければ物体、薄ければ影の外
SHADOW_LO, SHADOW_HI = 12, 120


# 内へ向くベクトル（8近傍の和。−3〜3）ごとの、3px 内側までの歩み。長さ 0.5 未満は内向きが決まらない（棘の先など）
_STEP = {}
for _dx in range(-3, 4):
    for _dy in range(-3, 4):
        _n = (_dx * _dx + _dy * _dy) ** 0.5
        _STEP[_dx, _dy] = (round(_dx / _n * 3), round(_dy / _n * 3)) if _n >= 0.5 else None
_STEP_X = np.array([[(_STEP[x, y] or (0, 0))[0] for y in range(-3, 4)] for x in range(-3, 4)])
_STEP_Y = np.array([[(_STEP[x, y] or (0, 0))[1] for y in range(-3, 4)] for x in range(-3, 4)])
_STEP_OK = np.array([[_STEP[x, y] is not None for y in range(-3, 4)] for x in range(-3, 4)])


def measure(path):
    # 画素は numpy にまとめて渡す（`inkpx.py` と同じ理由。1画素ずつ回すと、大きい絵1枚で4秒かかり、
    # 絵の検査の自己テストがここだけで2分を超えていた）。式は1画素ずつのときと同じで、答えも同じ
    im = Image.open(path).convert("RGBA")
    W, H = im.size
    px = np.asarray(im)
    alpha = px[..., 3]
    solid = alpha >= SOLID
    shadow = int(((alpha >= SHADOW_LO) & (alpha < SHADOW_HI) & ~solid).sum())
    if not solid.any():
        return None

    # 足元の幅。物体のいちばん下から 12% の帯の横幅
    ys, xs = np.nonzero(solid)
    lo, hi = int(ys.min()), int(ys.max())
    band = hi - max(lo, hi - max(2, (hi - lo) * 0.12))
    foot_xs = xs[ys >= hi - band]
    foot = int(foot_xs.max() - foot_xs.min() + 1) if len(foot_xs) else 1

    # 色相・彩度・明度（`colorsys.rgb_to_hsv` と同じ式）
    r, g, b = (px[..., k][solid] / 255 for k in range(3))
    vs = np.maximum(np.maximum(r, g), b)
    span = vs - np.minimum(np.minimum(r, g), b)
    flat = span == 0
    div = np.where(flat, 1.0, span)
    ss = np.where(flat, 0.0, span / np.where(vs == 0, 1.0, vs))
    rc, gc, bc = (vs - r) / div, (vs - g) / div, (vs - b) / div
    hs = np.where(r == vs, bc - gc, np.where(g == vs, 2.0 + rc - bc, 4.0 + gc - rc))
    hs = np.where(flat, 0.0, (hs / 6.0) % 1.0)
    dark = float(np.sort(vs)[max(0, int(len(vs) * 0.05))])

    # 縁が暗いか。
    #
    # **縁の明るさを「絵ぜんたいの中央値」と比べてはいけない。**
    # 最初そう測って、誕生日ケーキ（下段がチョコ）やパン（耳が茶色）が
    # 「輪郭線あり」に出た。物の中に暗い部分があるだけで引っかかる。
    #
    # 輪郭線というのは「縁だけが、そのすぐ内側より暗い」ことなので、
    # 1画素ずつ、内側へ3px 入ったところと比べる。
    lit = np.zeros((H, W))
    lit[solid] = vs
    # 内向き。8近傍のうち物体側へ向くベクトルの平均（まわりに1px の余白を足して、絵の外は「物体でない」）
    m = np.pad(solid, 1).astype(int)
    col = m[:-2] + m[1:-1] + m[2:]        # 縦3つの和
    row = m[:, :-2] + m[:, 1:-1] + m[:, 2:]   # 横3つの和
    dx = (col[:, 2:] - col[:, :-2])[ys, xs]
    dy = (row[2:] - row[:-2])[ys, xs]
    full = (col[:, :-2] + col[:, 1:-1] + col[:, 2:])[ys, xs] == 9
    pick = ~full & _STEP_OK[dx + 3, dy + 3]    # 縁で、内向きが決まるところだけ
    ey, ex, dx, dy = ys[pick], xs[pick], dx[pick], dy[pick]
    iy, ix = ey + _STEP_Y[dx + 3, dy + 3], ex + _STEP_X[dx + 3, dy + 3]
    keep = (ix >= 0) & (ix < W) & (iy >= 0) & (iy < H)
    ey, ex, iy, ix = ey[keep], ex[keep], iy[keep], ix[keep]
    keep = solid[iy, ix]
    steps = lit[iy[keep], ix[keep]] - lit[ey[keep], ex[keep]]
    rim = float(np.median(steps)) if len(steps) else 0.0

    return {
        "w": W, "h": H,
        "px": len(vs),
        "hue": float(np.median(hs)), "sat": float(np.median(ss)), "val": float(np.median(vs)),
        "dark": dark,
        "rim": rim,
        # 影の広さは、物の面積ではなく**足元の幅**で割る。
        # 面積で割ると、岩のように「広くて平べったい物」が
        # 影を持っているのに「影がうすい」に出る（実際そうなっていた）。
        # 影は足元にできるので、比べる相手は横幅のほう
        "shadow": shadow / max(1, foot),
    }


# 外していると呼ぶ線。
#
# **どれも「この値を割ると絵が変わって見える」ところに置いた。**
# 手で決めた見栄えの好みではなく、決まりを外しているかどうか。
LIMITS = {
    # 接地影の画素が、足元の幅の 2倍を切ると、島に置いたとき浮いて見える
    # （きちんと影のある岩で 6〜10、影を焼き忘れた絵で 0〜1）
    "shadow": ("接地影がうすい", lambda m: m["shadow"] < 2.0),
    # 縁が、そのすぐ内側より 0.06 以上暗いと、輪郭線を引いたのと同じに見える
    "rim": ("縁が暗い（輪郭線に見える）", lambda m: m["rim"] > 0.06),
    # いちばん暗いところが 0.26 を割ると、環境光が効いていない
    "dark": ("暗く沈んでいる", lambda m: m["dark"] < 0.26),
    # 彩度 0.06 を切ると、階調のある島の中で1枚だけ灰色に見える
    "sat": ("彩度が無い", lambda m: m["sat"] < 0.06),
}


# そう焼いてあるのが正しいもの。
#
# **消すのではなく、理由を添えて別に出す。** 黙って外すと、あとから
# 同じところが本当に壊れたときに気づけない。
# 名前の前方一致で拾う。
#
# ピザを「影がうすい」に足したのは、数字が動いたからではなく、
# **動いた理由が分かったから。** 主役の絵を縮めずに焼いていたころ、
# ピザの「影」は 3.55 あった。縮めるようにしたら 1.87 に落ちた。
# 減ったのは影ではなく、**縁のギザギザ（半透明の画素）**のほう。
# ここは alpha 12〜120 を影として数えるので、均していない縁がそのまま
# 影の水増しになっていた。平らな物ほど縁が長いので、水増しも大きい。
# ベーコンと目玉焼きと同じ「地面に寝ている物」で、影の出る場所が無い。
EXCUSED = [
    (("villager-",), "dark",
     "住人。髪と服が黒い人がいる。キットの素の色で、暗いのが本人の姿"),
    (("food-avocado", "food-maki", "food-cookie-chocolate", "food-sushi-egg",
      "food-cake-birthday", "food-rice-ball"), "dark",
     "食べもの側が暗い（海苔・チョコ・アボカドの種）。地の明るさの話ではない"),
    (("food-bowl", "food-cup-", "food-plate", "food-glass", "food-egg-cooked",
      "food-pizza-box", "food-rice-ball"), "sat",
     "白い器と白身。彩度が無いのが本来の色"),
    (("food-bacon", "food-egg-cooked", "food-pizza"), "shadow",
     "地面に貼り付いて寝ている物。高さが無いので影の出る場所が無い"),
    (("food-pizza", "food-sub"), "rim",
     "縁が耳（パンの皮・ピザの耳）。輪郭線ではなく、物のかたち"),
]


def excused(name, key):
    # `hero/` 付きの名前で来ることがある。理由は絵ごとに付いているので、
    # どちらの1枚かは関係ない。頭の `hero/` を落としてから照らす
    base = name.split("/")[-1]
    for pres, k, why in EXCUSED:
        if k == key and any(base.startswith(p) for p in pres):
            return why
    return None


def all_names():
    """測る絵の名前。**`hero/` の下も測る。**

    ここは長いあいだ `os.listdir` 1回だけで、`sprites/hero/` の45枚が
    1枚も測られていなかった。同じ物を別の大きさで焼き直したものなので、
    焼き方を間違えれば原則も一緒に外れる。図鑑の面でいちばん大きく出るのは
    そちらなので、**測らないでいい理由が無い。**
    """
    names = [f[:-5] for f in os.listdir(SRC) if f.endswith(".webp")]
    hero = os.path.join(SRC, "hero")
    if os.path.isdir(hero):
        names += ["hero/" + f[:-5] for f in os.listdir(hero) if f.endswith(".webp")]
    return sorted(names)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    show_all = "--all" in sys.argv
    names = all_names()
    if args:
        names = [n for n in names if any(a in n for a in args)]

    rows = []
    for n in names:
        m = measure(os.path.join(SRC, n + ".webp"))
        if m:
            rows.append((n, m))

    print(f"{'名前':33} {'色相':>6} {'彩度':>6} {'明度':>6} {'暗5%':>6} {'縁差':>6} {'影':>6}")
    bad = 0
    ok_reasons = {}
    for n, m in rows:
        hits, waived = [], []
        for key, (msg, f) in LIMITS.items():
            if not f(m):
                continue
            why = excused(n, key)
            (waived if why else hits).append(why or msg)
        for w in waived:
            ok_reasons.setdefault(w, []).append(n)
        if hits:
            bad += 1
        if not (show_all or hits):
            continue
        print(f"{n:33} {m['hue']:6.3f} {m['sat']:6.3f} {m['val']:6.3f} "
              f"{m['dark']:6.3f} {m['rim']:6.3f} {m['shadow']:6.3f}"
              + ("  ← " + " / ".join(hits) if hits else ""))
    print(f"\n{len(rows)} 枚のうち {bad} 枚が決まりを外している")
    if ok_reasons:
        print("\nそう焼いてあるのが正しいもの:")
        for why, ns in ok_reasons.items():
            print(f"  {len(ns):3}枚  {why}")
            print(f"        {', '.join(ns[:6])}{' …' if len(ns) > 6 else ''}")
    if "--json" in sys.argv:
        with open("/tmp/sprite-audit.json", "w") as fp:
            json.dump({n: m for n, m in rows}, fp)
        print("→ /tmp/sprite-audit.json")


main()
