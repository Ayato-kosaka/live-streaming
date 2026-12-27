#!/usr/bin/env python3
"""年越し配信の「2026年、こんな1年でした」を書き出す（画面1枚と、写真・映像の置き場 public/2026_year_review/）。

    pip install fonttools brotli pillow
    npm pack @expo-google-fonts/m-plus-rounded-1c @expo-google-fonts/noto-serif-jp   （どちらも SIL OFL 1.1）
    FONT_DIR=<M PLUS のほどいた package> SERIF_DIR=<Noto Serif JP のほどいた package> python3 tools/year_review/build_2026.py

言葉と順番は 2026.content.json、地図・勝ち抜き戦・最後の1枚の材料は 2026.map.json。
写真と映像の正は public/2026_year_review/。差し替えるときだけ 2026/media/（リポジトリに入れない）に置く。無い物は止まらずに名前を出す。
字は、使う字だけに削って 2026/fonts/ に置く。FONT_DIR が無いときは、置いてある字をそのまま使う。
"""
import base64, glob, io, json, math, os, re, shutil, subprocess, sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
M = f"{HERE}/2026"
OUT = f"{ROOT}/public/2026_year_review.html"
DIR = f"{ROOT}/public/2026_year_review"
C = json.load(open(f"{HERE}/2026.content.json"))
G = json.load(open(f"{HERE}/2026.map.json"))
T = open(f"{HERE}/2026.template.html").read()
SHORT_CITY = {"meghri": "メグリ", "kazbegi": "カズベギ", "sevan": "セヴァン湖", "nicosia": "キプロス"}


def uri(im, w, q, fmt="JPEG"):
    im.thumbnail((w, 9999), Image.LANCZOS)
    f = io.BytesIO()
    im.save(f, fmt, quality=q, **({"optimize": True, "progressive": True} if fmt == "JPEG" else {}))
    return f"data:image/{fmt.lower()};base64," + base64.b64encode(f.getvalue()).decode()


def char(icon):
    im = Image.open(f"{M}/chars/{icon}.webp").convert("RGBA")
    # 縁のうすい影を落として、絵のある所だけに切る（描き変えはしない）
    im.putalpha(im.getchannel("A").point(lambda a: 0 if a < 110 else min(255, int((a - 110) * 255 / 110))))
    return uri(im.crop(im.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()), 460, 86, "WEBP")


def cup(c):
    """勝ち抜き戦の写真。画面の枠（3:4）に、主役の寄りで切る"""
    im = Image.open(f"{M}/cup/{c['id']}.jpg").convert("RGB")
    (w, h), (fx, fy) = im.size, [float(v.strip("%")) / 100 for v in c["pos"].split()]
    cw, ch = min(w, h * 3 / 4), min(h, w * 4 / 3)
    x, y = (w - cw) * fx, (h - ch) * fy
    return uri(im.crop((int(x), int(y), int(x + cw), int(y + ch))), 720, 80)


def panic(q):
    """焦った日の1枚。配信のコマは、焼き込まれたコメント欄と印（上と下）を切り落としてから 2026/panic/ に置く"""
    return uri(Image.open(f"{M}/panic/{q['day']}.jpg").convert("RGB"), 700, 84)


def route():
    r = json.load(open(f"{ROOT}/site/content/atlas/route.json"))
    m = json.load(open(f"{M}/map.json"))
    city = {c["id"]: {"name": SHORT_CITY.get(c["id"], c["name"]), "x": c["x"], "y": c["y"]} for c in r["cities"]}
    city.update(m["cities"])
    legs = []
    for si, s in enumerate(G["scenes"]):
        ids = s.get("leglist") or range(s["legs"][0], s["legs"][1] + 1)
        legs += [{"s": si, "d": r["legs"][i]["d"], "air": r["legs"][i]["move"] == "air", **({"back": 1} if i in s.get("back", []) else {})} for i in ids]
        ex = s.get("extra", [])
        for p, q in zip(ex, ex[1:]):
            (x1, y1), (x2, y2) = ((city[k]["x"], city[k]["y"]) for k in (p, q))
            d, k = math.hypot(x2 - x1, y2 - y1), 0.1
            legs.append({"s": si, "air": False, "d": f"M{x1} {y1}Q{(x1+x2)/2-(y2-y1)*k:.1f} {(y1+y2)/2+(x2-x1)*k:.1f} {x2} {y2}"})
    use = {c for s in G["scenes"] for c in s["cities"]} | {G["now"]["at"], G["route"]["from"]["at"]} | {q["at"] for q in G["route"]["stops"]}
    return {"land": r["land"], "lakes": r["lakes"], "borders": m["borders"], "hi": m["hi"], "cities": {k: city[k] for k in use}, "legs": legs}


def fonts(chars, serif):
    kana = "".join(map(chr, [*range(0x20, 0x7F), *range(0x3041, 0x30FF), *range(0xFF01, 0xFF5E)])) + "、。「」『』〜～…・ー　♫♪"
    # 当日に直す字と、手元で打つ「今夜はじめて来た人」の名前のために、JIS 第1水準の漢字も入れておく（丸ゴシックだけ）
    jis1 = "".join(bytes((r + 0xA0, c + 0xA0)).decode("euc_jp", "ignore") for r in range(16, 48) for c in range(1, 95))
    d, sd = os.environ.get("FONT_DIR"), os.environ.get("SERIF_DIR")
    css = ""
    for fam, w, base, f, t in [("MPR", 700, d, "700Bold/MPLUSRounded1c_700Bold.ttf", chars + kana + jis1), ("MPR", 900, d, "900Black/MPLUSRounded1c_900Black.ttf", chars + kana + jis1), ("NSJ", 900, sd, "900Black/NotoSerifJP_900Black.ttf", serif + kana)]:
        out = f"{M}/fonts/{fam}-{w}.woff2"
        if base:
            subprocess.run([sys.executable, "-m", "fontTools.subset", f"{base}/{f}", f"--text={t}", "--flavor=woff2", f"--output-file={out}", "--layout-features=kern,palt,liga"], check=True)
        css += f'@font-face{{font-family:"{fam}";font-weight:{w};font-display:block;src:url(data:font/woff2;base64,{base64.b64encode(open(out, "rb").read()).decode()}) format("woff2")}}'
    from fontTools.ttLib import TTFont

    for f, t in (("MPR-900", chars), ("NSJ-900", serif)):
        have = TTFont(f"{M}/fonts/{f}.woff2").getBestCmap()
        lost = sorted({c for c in t if ord(c) not in have and not c.isspace()})
        if lost:
            sys.exit(f"{f} に字が足りない（FONT_DIR と SERIF_DIR を渡して作り直す）: {''.join(lost)}")
    return css


def media(story):
    """使う写真と映像だけを、出す置き場へ写す"""
    need = []
    for q in story:
        for k in [q.get("bg", "")] + [x["bg"] for x in q.get("items", []) if isinstance(x, dict)]:
            if k:
                need += [k[2:] + ".jpg"] + ([k[2:] + ".mp4"] if k[0] == "v" else [])
        need += [q["v"] + ".mp4", q["v"] + ".jpg"] if "v" in q else []
        need += [x[0] + ".jpg" for x in q.get("items", []) if isinstance(x, list)]
        need += ["days.jpg"] if q["t"] == "mosaic" else []
    os.makedirs(DIR, exist_ok=True)
    need = list(dict.fromkeys(need))
    for f in need:  # 作業用の置き場（2026/media/。リポジトリに入れない）に在れば写す。無ければ、出してある物をそのまま使う
        if os.path.exists(f"{M}/media/{f}"):
            shutil.copy(f"{M}/media/{f}", DIR)
    for f in set(os.listdir(DIR)) - set(need):
        os.remove(f"{DIR}/{f}")
    lost = [f for f in need if not os.path.exists(f"{DIR}/{f}")]
    spare = sorted({os.path.basename(f) for f in glob.glob(f"{M}/media/*")} - set(need))
    return lost, spare


def main():
    lost, spare = media(C["story"])
    data = {k: C[k] for k in ("year", "title", "cup_title", "cup_ask", "cup_win", "panic_title", "panic_win", "end", "chapters", "story", "days")}
    data["cup"] = [{k: c[k] for k in ("id", "day", "place", "title", "memo")} for c in G["cup"]]
    data["panic"], data["route"], data["now"], data["scenes"], data["map"] = G["panic"], G["route"], G["now"], G["scenes"], route()
    data["people"] = [{k: p[k] for k in ("name", "short", "ch") if k in p} for p in G["people"]]
    img = {f"ch:{p['ch']}": char(p["ch"]) for p in G["people"] if "ch" in p}
    img.update({f"cu:{c['id']}": cup(c) for c in G["cup"]})
    img.update({f"pa:{i}": panic(q) for i, q in enumerate(G["panic"])})
    seen = lambda o: [y for k, v in o.items() if k not in ("map", "key") for y in seen(v)] if isinstance(o, dict) else [y for v in o for y in seen(v)] if isinstance(o, list) else [str(o)]
    texts = "".join(seen(data)) + "".join(c["name"] for c in data["map"]["cities"].values())
    css = fonts("".join(sorted(set(re.sub(r"/\*.*?\*/", "", T, flags=re.S) + texts))), "".join(sorted(set("".join(seen(C))))))
    dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    h = T.replace("/*__FONTS__*/", css).replace("/*__DATA__*/ {}", dump(data)).replace("/*__IMG__*/ {}", dump(img)).replace("/*__DIR__*/ ", "")
    h = re.sub(r"\n\s*/\* ?[-=─].*?\*/", "", h, flags=re.S)  # 書き出したものに、作り手のための注は残さない
    open(OUT, "w").write(h)
    if "--demo" in sys.argv:  # 1台で配信の画面と手元の操作を並べて試す見本（リポジトリの外に置く）
        o = sys.argv[sys.argv.index("--demo") + 1]
        open(o, "w").write(h.replace("<html ", '<html data-demo="1" ', 1).replace("</title>", '</title><meta name="claude:search" content="こんな1年でした、の見本。上に配信の画面、下に手元の操作を並べ、1年の出来事を当時の映像と写真で順に見ていく。最後に写真の勝ち抜き戦と、いちばん焦った日の投票がある。">', 1))
        shutil.copytree(DIR, f"{os.path.dirname(o)}/2026_year_review", dirs_exist_ok=True)
    size = sum(os.path.getsize(f) for f in glob.glob(f"{DIR}/*"))
    print(f"{len(C['story'])}面 ／ 画面 {len(h)/1e6:.1f}MB ／ 写真と映像 {len(os.listdir(DIR))}個 {size/1e6:.1f}MB\nまだ無い {lost}\n使っていない {spare}")


main()
