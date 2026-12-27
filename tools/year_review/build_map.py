#!/usr/bin/env python3
"""地図の国境と、場面ごとに色を付ける国の形を 2026/map.json に焼く（年に1度・ふだんは回さない）。

    npm pack world-atlas@2.0.2 && tar xzf world-atlas-2.0.2.tgz
    python3 -I tools/year_review/build_map.py package/countries-50m.json

投影は site/content/atlas/route.json（海岸線・街の点）と同じ。素材は Natural Earth（パブリックドメイン）。
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
R = json.load(open(f"{ROOT}/site/content/atlas/route.json"))
B, W, H = R["bounds"], R["view"]["w"], R["view"]["h"]
merc = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2))


def P(lo, la):
    return (
        (lo - B["lonMin"]) / (B["lonMax"] - B["lonMin"]) * W,
        (merc(B["latMax"]) - merc(la)) / (merc(B["latMax"]) - merc(B["latMin"])) * H,
    )


# route.json にまだ無い、11月末からの街（緯度経度）
MORE = {
    "bucharest": ("ブカレスト", 26.10, 44.43), "timisoara": ("ティミショアラ", 21.23, 45.75),
    "belgrade": ("ベオグラード", 20.46, 44.79), "split": ("スプリット", 16.44, 43.51),
    "dubrovnik": ("ドゥブロヴニク", 18.09, 42.65), "shkoder": ("シュコドラ", 19.51, 42.07),
    "athens": ("アテネ", 23.73, 37.98), "bath": ("バース", -2.36, 51.38),
}
NAMES = {
    "s25": "Czechia,United Kingdom,Georgia", "s01": "Georgia,Armenia", "s05": "Armenia", "s06": "Georgia",
    "s09": "Poland,Lithuania,Latvia,Estonia,Finland,Sweden", "s10": "Macedonia,Albania",
    "s12": "Bulgaria,Romania,Serbia,Croatia,Albania,Greece",
}


def main():
    T = json.load(open(sys.argv[1]))
    sx, sy = T["transform"]["scale"]
    tx, ty = T["transform"]["translate"]
    arcs = []
    for a in T["arcs"]:
        x = y = 0
        o = []
        for dx, dy in a:
            x += dx
            y += dy
            o.append((x * sx + tx, y * sy + ty))
        arcs.append(o)
    G = T["objects"]["countries"]["geometries"]
    rings = lambda g: [r for p in (g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]) for r in p] if g["type"] else []
    use = {}
    for g in G:
        for r in rings(g):
            for i in r:
                k = i if i >= 0 else ~i
                use.setdefault(k, set()).add(g["properties"]["name"])
    inside = lambda pts: any(B["lonMin"] - 2 < lo < B["lonMax"] + 2 and B["latMin"] - 2 < la < B["latMax"] + 1 for lo, la in pts)

    def path(pts, close=False):
        o, last = [], None
        for lo, la in pts:
            x, y = P(lo, max(min(la, 80), -60))
            q = (round(x, 1), round(y, 1))
            if q != last:
                o.append(f"{'L' if o else 'M'}{q[0]:g} {q[1]:g}")
                last = q
        return "".join(o) + ("Z" if close else "") if len(o) > 1 else ""

    borders = "".join(path(arcs[k]) for k, v in use.items() if len(v) > 1 and inside(arcs[k]))
    hi = {}
    for sid, names in NAMES.items():
        d = ""
        for n in names.split(","):
            g = [g for g in G if g["properties"]["name"] == n]
            assert g, n
            for r in rings(g[0]):
                pts = []
                for i in r:
                    a = arcs[i] if i >= 0 else arcs[~i][::-1]
                    pts += a[1:] if pts else a
                if inside(pts):
                    d += path(pts, True)
        hi[sid] = d
    cities = {k: {"name": n, "x": round(P(a, b)[0], 1), "y": round(P(a, b)[1], 1)} for k, (n, a, b) in MORE.items()}
    json.dump({"borders": borders, "hi": hi, "cities": cities}, open(f"{HERE}/2026/map.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print("国境", len(borders), "色の国", {k: len(v) for k, v in hi.items()})


main()
