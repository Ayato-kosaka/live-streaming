"""言葉と画の番号だけの短い「カード」から、make.py の重ね順（spec）を組み、機械で測れることを全部測る。

カード（担当の AI が返すのはこれだけ。`.claude/skills/archive-thumbs/prompt.md`）:
  {"id": "動画ID", "kind": "split|cut|view", "a": "前ふり（小さい1行）", "b": "起きたこと（大きい。/ で改行）", "hot": "b の中で目立たせる字",
   "face": "f3", "bg": "p1", "color": "赤", "flag": ["hr"], "c": "添え書き（任意）"}
  pos「上」= 言葉を上・旗を左下に（見せたい物が画の下半分に在るとき。split だけ）
  任意の直し: zoom（顔の大きさ。1が標準）, at [x,y]（bg の見せたい中心 0〜1）, bgzoom, flip（顔の左右）, ring [x,y,w,h]（1280×720 の囲み）, hide {"p1": [[x0,y0,x1,y1]]}（元の画素でつぶす）, ok（人が見て許した検査の名前）
形: split=左に出来事・右に顔（斜めの仕切り） ／ cut=出来事を全面に敷き、本人を切り抜いて右に ／ view=顔なし（景色や物だけ）
"""
import json, re, shutil
from pathlib import Path
import numpy as np
from PIL import Image, ImageFont
import make, scenes

W, H = 1280, 720
# 色: 地の暗い色, b の字（上→下）, b の縁, 字体。100点と、その後に出した絵の組み合わせから
Y = ["#fff27a", "#ffc400"]
COLOR = {"赤": ("#4a0a06", ["#fff3c4", "#ffb52e"], [[24, "#a3150c"], [32, "#ffffff"]], "rock"), "紺": ("#10204a", Y, [[20, "#c3151d"], [28, "#ffffff"]], "pop"),
         "黒": ("#0c0c0c", ["#fff56b", "#ffb300"], [[24, "#0c0c0c"], [32, "#ffffff"]], "maru"), "青": ("#0b3a5e", ["#ffffff", "#ffe94a"], [[24, "#0b3a5e"]], "pop"),
         "緑": ("#1d2b05", ["#eaff5a", "#8fd400"], [[26, "#1d2b05"], [34, "#ffffff"]], "dela"), "夜": ("#0e1838", ["#e6ff3c", "#d4ff1e"], [[22, "#0e1838"]], "maru"),
         "紫": ("#2b1050", ["#fff6c8", "#ffc93c"], [[24, "#2b1050"], [32, "#ffffff"]], "rock"), "橙": ("#4a1d00", ["#ffffff", "#ffe08a"], [[24, "#b03600"], [32, "#ffffff"]], "dela")}


def width(s, font, ls=-.05):
    """大きさ1あたりの幅"""
    f = ImageFont.truetype(str(make.fetch(make.GF + make.FONTS[font], "fonts/" + make.FONTS[font].split("/")[1])), 200); return sum(f.getlength(c) / 200 + ls for c in s)


def runs_of(line, hot, fill):
    if not hot or hot not in line: return [[line, 1, fill]]
    a, b = line.split(hot, 1); return [r for r in ([a, .84, "#ffffff"], [hot, 1.1, fill], [b, .84, "#ffffff"]) if r[0]]


def tone(im, box):
    """顔の明るさから、持ち上げる量を決める"""
    x, y, w, h = box; l = float(np.asarray(im.convert("L").crop((x, y, x + w, y + h))).mean())
    return {"bright": round(min(1.35, max(1.02, 138 / max(l, 1))), 2), "contrast": 1.1, "sat": 1.12, "sharp": .25, **({"lift": .3} if l < 95 else {})}


def window(m, aspect, zoom=1.0, want=.45):
    """顔の画の切り方。顔の高さが枠の want、帯と配信ソフトの印に掛からない範囲で"""
    x, y, w, h = m["me"]; top, low = m["band"], m["low"]; ch = min(h / (want * zoom), low - top, m["w"] / aspect); cw = ch * aspect
    x0 = min(max(0, x + w * .5 - cw * .53), m["w"] - cw); y0 = min(max(top, y + h * .5 - ch * .43), low - ch); return [round(v) for v in (x0, y0, x0 + cw, y0 + ch)]


def spread(m, aspect, at=(.5, .5), zoom=1.0):
    """背景の切り方。見せたい中心を保って、枠いっぱいに"""
    top, low = m["band"], m["low"]; cw = min(m["w"], (low - top) * aspect) / max(zoom, 1); ch = cw / aspect
    x0 = min(max(0, at[0] * m["w"] - cw / 2), m["w"] - cw); y0 = min(max(top, at[1] * m["h"] - ch / 2), low - ch); return [round(v) for v in (x0, y0, x0 + cw, y0 + ch)]


def words(c, pal, face, left):
    """下から積む。顔の横の行は顔の手前まで、顔より下の行は広く使う。返すのは（部品, 字の枠）"""
    dark, fill, edge, font = pal; L, box = [], []; bottom = 708; rows = []
    if c.get("c"): rows.append(("c", c["c"]))
    rows += [("b", s) for s in reversed(c["b"].split("/"))]
    if c.get("a"): rows += [("a", s) for s in reversed(c["a"].split("/"))]
    nb = c["b"].count("/") + 1; most = {"a": 104, "b": 190 if nb == 1 else 140, "c": 52}; up = c.get("pos") == "上"; room = (430 if up else bottom - 236) if c.get("flag") else bottom - 20
    def stack(k):
        y = bottom; out = []
        for t, s in rows:
            rs = runs_of(s, c.get("hot"), fill) if t == "b" else [[s, 1, "#ffffff"]]; u = sum(width(r[0], font) * r[1] for r in rs); z = most[t] * k
            lim = lambda z: (face[0] - 16 if face and y - z * 1.1 < face[1] + face[3] - 6 else 1236 if not left or y > 560 else left) if face else 1236
            z = min(z, (lim(z) - 24 - 26) / u); z = min(z, (lim(z) - 24 - 26) / u); out.append((t, rs, z, y - z * 1.1, u)); y -= z * (1.13 if t != "c" else 1.5)
        return out, bottom - y
    k = 1.0
    while (r := stack(k))[1] > room and k > .4: k -= .03
    lift = r[1] - bottom + 16 if up else 0  # 上に置くときは、積んだ形のまま上へ運ぶ
    for t, rs, z, y, u in r[0]:
        y += lift; x = 22; L0 = {"t": "text", "x": x, "y": round(y - .1 * z), "size": round(z), "font": font, "ls": -.05, "runs": rs}
        if t == "c":
            L.append({"t": "plate", "box": [x, round(y - 6), round(u * z + 34), round(z * 1.34)], "c": "#ffffff", "r": 12, "shadow": [0, 5, 8, .4]}); L0.update(x=x + 16, y=round(y - .17 * z), line=[], shadow=None, runs=[[rs[0][0], 1, dark]])
        else: L0["line"] = edge if t == "b" else [[max(14, round(z * .18)), dark]]
        L.append(L0); big = max(q[1] for q in rs); box.append({"k": t, "box": [x, y + z * (.98 - .88 * big), u * z, z * .9 * big], "size": z, "fill": [q[2] for q in rs], "line": min(L0["line"], default=[0, "#ffffff"])[1]})
    return L, box


def layers(c, meta, src):
    """カード → (spec, 字の枠)"""
    M = {m["n"]: m for m in meta}; pal = COLOR[c.get("color", "黒")]; dark = pal[0]; kind = c["kind"]; L = []; hide = c.get("hide", {}); face = None
    flags = c.get("flag") or []; flags = [flags] if isinstance(flags, str) else flags
    def pic(n, **k):
        m = M[n]; im = Image.open(Path(src) / m["file"]); return dict(src=m["file"], **({"hide": hide[n]} if hide.get(n) else {}), **k), m, im
    soft = {"contrast": 1.13, "bright": 1.1, "sat": 1.25, "sharp": .25}
    if c.get("lift"): soft["lift"] = c["lift"]  # 背景の暗い所だけを持ち上げる（日陰の物が沈むとき）
    if kind in ("split", "cut"):
        f, m, im = pic(c["face"]); assert m["me"], f"{c['face']} に本人の顔が無い"; z = c.get("zoom", 1)
    if kind == "split":
        b, bm, _ = pic(c["bg"]); L.append({"t": "photo", **b, "crop": spread(bm, 760 / 720, c.get("at", (.5, .5)), c.get("bgzoom", 1)), "box": [0, 0, 760, 720], **soft})
        L.append({"t": "shade", "dir": "t" if c.get("pos") == "上" else "b", "c": dark, "a": .86, "frm": 0, "to": .62}); q = window(m, 690 / 732, z); k = 732 / (q[3] - q[1]); x, y, w, h = m["me"]
        L.append({"t": "photo", **f, "crop": q, "box": [600, -6, 690, 732], **({"flip": True} if c.get("flip") else {}), "poly": [[690, -6], [1290, -6], [1290, 726], [600, 726]],
                  "edge": [9, "#ffffff"], "shadow": [-4, 0, 14, .55], **tone(im, m["me"])})
        fx = (q[2] - x - w if c.get("flip") else x - q[0]) * k + 600; face = [fx, (y - q[1]) * k - 6, w * k, h * k]; left = 760
    elif kind == "cut":
        b, bm, _ = pic(c["bg"]); L.append({"t": "photo", **b, "crop": spread(bm, W / H, c.get("at", (.5, .5)), c.get("bgzoom", 1)), "box": [0, 0, W, H], **soft})
        L += [{"t": "shade", "dir": "b", "c": dark, "a": .8, "frm": 0, "to": .5}, {"t": "shade", "dir": "l", "c": dark, "a": .35, "frm": 0, "to": .6}]
        x, y, w, h = m["me"]; k = 330 * z / h; top, low = m["band"], m["low"]; cy = max(290 - (y + h / 2 - top) * k, H + 4 - (low - top) * k); cx = 985 - (x + w / 2) * k
        if c.get("flip"): cx = 985 - (m["w"] - x - w / 2) * k
        L.append({"t": "cut", **f, "crop": [0, top, m["w"], low], "x": round(cx), "y": round(cy), "h": round((low - top) * k), "cut": [.2, .88], **({} if c.get("edge") else {"fade": 70}), **({"flip": True} if c.get("flip") else {}),
                  **({"edge": [9, "#ffffff", 5]} if c.get("edge") else {}), **tone(im, m["me"])})
        face = [985 - w * k / 2, cy + (y - top) * k, w * k, h * k]; left = 800
    else:
        b, bm, _ = pic(c["bg"]); L.append({"t": "photo", **b, "crop": spread(bm, W / H, c.get("at", (.5, .5)), c.get("bgzoom", 1)), "box": [0, 0, W, H], **soft}); L.append({"t": "shade", "dir": "b", "c": dark, "a": .85, "frm": 0, "to": .5}); left = 1236
    if c.get("ring"): L.append({"t": "ring", "box": c["ring"], "c": "#ff2d6b", "w": 10})
    name = c.get("place") or [scenes.NAME.get(f, "") for f in flags]; name = [name] if isinstance(name, str) else name; fw = 226 if len(flags) < 2 else 208
    if c.get("pos") == "上" and flags:
        L += [{"t": "flag", "c": flags[0], "x": 24, "y": 556, "w": 200}, {"t": "text", "s": name[0], "x": 226, "y": 590, "size": min(56, round(330 / max(len(name[0]), 1))), "font": "maru", "line": [[11, dark]]}]; flags = []
    for i, f in enumerate(flags): L.append({"t": "flag", "c": f, "x": 18 + i * (fw + 44), "y": 12, "w": fw, "name": name[i] if i < len(name) else "", "size": min(50, round((fw + 26) / max(len(name[i]) if i < len(name) else 1, 1))), "line": dark, "dx": max(0, len(name[i] if i < len(name) else "") * 6 - 26)})
    if len(flags) > 1: L.append({"t": "arrow", "x": 18 + fw + 22, "y": 84, "r": 32, "c": "#ffcf1a", "ink": dark})
    T, box = words(c, pal, face, left); return {"word": (c.get("a", "") + c["b"]).replace("/", ""), "card": c, "layers": L + T}, box


# --- 検査 -------------------------------------------------------------------
def lum(c):
    v = [(x / 255 / 12.92 if x / 255 <= .03928 else ((x / 255 + .055) / 1.055) ** 2.4) for x in make.rgb(c)[:3]]; return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]


def ratio(a, b): x, y = sorted((lum(a), lum(b)), reverse=True); return (x + .05) / (y + .05)


def cross(a, b):
    """b のうち a に隠れる割合"""
    w = min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]); h = min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]); return max(w, 0) * max(h, 0) / (b[2] * b[3])


def check(c, spec, box, path, meta, found):
    """(直さないと出せない, 見ておく)。found=出来た絵の顔 [(枠, 本人か)]"""
    bad, see = [], []; im = Image.open(path); M = {m["n"]: m for m in meta}; ok = set(c.get("ok") or [])
    if im.size != (W, H) or Path(path).stat().st_size > 2_000_000: bad.append("大きさ")
    for b in box:
        least = {"a": 54, "b": 96, "c": 34}[b["k"]]
        if b["size"] < least: bad.append(f"字が小さい（{b['k']} {b['size']:.0f} < {least}。字を減らす）")
        fills = [x for f in b["fill"] for x in (f if isinstance(f, list) else [f])]; r = min(ratio(x, b["line"]) for x in fills) if b["k"] != "c" else 9
        if r < 3.5: bad.append(f"字と縁の差が足りない（{r:.1f}）")
        x, y, w, h = [int(v) for v in b["box"]]; s = np.asarray(im.convert("L").resize((320, 180), Image.LANCZOS).crop((x // 4, y // 4, max((x + w) // 4, x // 4 + 2), max((y + h) // 4, y // 4 + 2))), float)
        if s.std() < 38: bad.append(f"320px で読みにくい（{b['k']}）")
        for f, _ in found:
            if cross(b["box"], f) > .06: bad.append("字が顔に掛かっている")
        if b["k"] == "b" and x + w > 1110 and y + h > 640: see.append("右下の時間の札に字が掛かる")
    if c["kind"] != "view":
        mine = [f for f, me in found if me]
        if not mine: see.append("本人の顔を見つけられない（横顔・手で隠れているなら可）")
        elif mine[0][3] < 190: bad.append("顔が小さい（zoom を上げる）")
    if any(not me for _, me in found) and "他人" not in ok: bad.append("本人以外の顔が写っている（フレッドさんと確かめたら ok に「他人」）")
    if not any(l["t"] == "flag" for l in spec["layers"]) and "旗" not in ok: bad.append("旗が無い")
    n = len(re.sub(r"[/\s]", "", c.get("a", "") + c["b"]))
    if n > 17: bad.append(f"言葉が長い（{n}字。10〜14字に）")
    elif n > 14 or n < 5: see.append(f"言葉 {n}字")
    if c.get("hot") and c["hot"] not in c["b"]: bad.append("hot が b に無い")
    if re.search(r"さん[がにと]|@|円の?スパチャ|投げ銭", c.get("a", "") + c["b"]) and "名前" not in ok: see.append("人の名前・投げ銭が入っていないか")
    for n_ in {c.get("face"), c.get("bg")} - {None}:
        m = M[n_]; crop = next((l["crop"] for l in spec["layers"] if l.get("src") == m["file"]), None)
        if crop and (crop[1] < m["band"] - 2 or crop[3] > m["low"] + 2): bad.append(f"{n_}: コメントの帯か配信ソフトの印に掛かる")
        if m["n"][0] == "f" and m["h"] < m["w"]: see.append(f"{n_}: 横の画。配信の飾り・コメント欄を目で見る")
        if m.get("people") in ("人が主役", "本人と人"): see.append(f"{n_}: 写真に人がいる")
    return list(dict.fromkeys(bad)), list(dict.fromkeys(see))


def slim(p, most=260_000):
    """リポジトリに何百枚も置くので 260KB までに（YouTube はどのみち圧縮し直す）"""
    im = Image.open(p).convert("RGB")
    for q in (90, 86, 82, 78):
        if p.stat().st_size <= most: break
        im.save(p, quality=q, optimize=True)


def compose(cards, work, out, faces):
    """組む → 測る。faces=画像の道 → [(枠, 本人か)]。返すのは [{id, bad, see}]"""
    src = Path(work) / "_src"; src.mkdir(parents=True, exist_ok=True); res = []
    for c in cards:
        try:
            meta = json.loads((Path(work) / c["id"] / "meta.json").read_text())
            for m in meta:  # 置き場の名前は、前の版と同じ「写真の id」か「動画ID_秒」
                m["file"] = f"{m.get('photo') or c['id'] + '_' + str(m['t'])}.jpg"
                if m["n"] in (c.get("face"), c.get("bg")): shutil.copy(Path(work) / c["id"] / f"{m['n']}.jpg", src / m["file"])
            spec, box = layers(c, meta, src); p = Path(out).parent / "spec" / f"{c['id']}.json"; p.parent.mkdir(exist_ok=True)  # 下書きは作業箱に。リポジトリに入るのは accept したものだけ
            p.write_text("{" + json.dumps({k: v for k, v in spec.items() if k != "layers"}, ensure_ascii=False)[1:-1] + ', "layers": [\n ' + ",\n ".join(json.dumps(l, ensure_ascii=False) for l in spec["layers"]) + "\n]}\n")
            if c["kind"] == "cut":  # 頭や腕が画の端で切れていると、切り抜いた形がまっすぐになる
                l = next(l for l in spec["layers"] if l["t"] == "cut"); al = np.asarray(make.matte(make.load(src, l), l).getchannel("A"), float) / 255; h2 = int(al.shape[0] * .55)
                if al[:4].mean() > .04 or max(al[:h2, :4].mean(), al[:h2, -4:].mean()) > .25: raise AssertionError("頭か腕が画の端で切れていて切り抜けない。split にするか別の f に")
            make.build(c["id"], src, out, p.parent); slim(Path(out) / f"{c['id']}.jpg"); q = Path(out) / f"{c['id']}.jpg"; bad, see = check(c, spec, box, q, meta, faces(q))
        except (AssertionError, KeyError, FileNotFoundError, StopIteration) as e: bad, see = [f"組めない: {type(e).__name__} {e}"], []
        res.append({"id": c["id"], "bad": bad, "see": see})
    return res
