"""配信の静止画と本人の写真を集め、使えないもの（ぼけ・真っ暗・似た画・コメントの帯・他人の顔）を機械で落とし、番号つきの一覧にする。

静止画は Actions でだけ取れる（この箱から YouTube の映像は取れない）。選ぶところ・写真・一覧はどこでも動く。
顔は YuNet、本人かどうかは SFace（どちらも opencv_zoo）。本人の見本は `set/` と、渡した絵から毎回作る（特徴の数は残さない）。
"""
import importlib.util, io, json, math, os, random, re, subprocess, sys, tempfile, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
import make, scenes

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ZOO = "https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/"
SAME_FACE = .30  # これより似ていれば本人（公式の目安は .363。横顔・サングラスがあるので少し下げる）
_net = {}


def net(k):
    if k not in _net:
        if k == "det": _net[k] = cv2.FaceDetectorYN.create(str(make.fetch(ZOO + "face_detection_yunet/face_detection_yunet_2023mar.onnx", "yunet.onnx")), "", (320, 320), .72)
        else: _net[k] = cv2.FaceRecognizerSF.create(str(make.fetch(ZOO + "face_recognition_sface/face_recognition_sface_2021dec.onnx", "sface.onnx")), "")
    return _net[k]


def bgr_of(im): return cv2.cvtColor(np.asarray(im.convert("RGB")), cv2.COLOR_RGB2BGR)


def bgr(p): return bgr_of(Image.open(p))


def faces(im, least=.045):
    """[(x,y,w,h), 特徴]。高さが画面の least より小さい顔（通りすがり）は数えない"""
    z = 640 / max(im.shape[:2]); s = cv2.resize(im, None, fx=z, fy=z); d = net("det"); d.setInputSize((s.shape[1], s.shape[0])); r = d.detect(s)[1]
    out = []
    for f in r if r is not None else []:
        if f[3] < least * s.shape[0]: continue
        out.append(([int(v / z) for v in f[:4]], net("rec").feature(net("rec").alignCrop(s, f)).copy()))
    return sorted(out, key=lambda q: -q[0][2] * q[0][3])


def owner():
    """本人の見本（合格した絵の、いちばん大きい顔）"""
    if "own" not in _net: _net["own"] = [f[0][1] for p in sorted((HERE / "set").glob("*.jpg"))[:40] if (f := faces(bgr(p)))]
    return _net["own"]


def is_me(v):
    s = sorted((net("rec").match(v, o, cv2.FaceRecognizerSF_FR_COSINE) for o in owner()), reverse=True)
    return bool(s) and float(np.mean(s[:3])) >= SAME_FACE


def bands(im):
    """縦の配信の画の、コメントの帯 [(上, 下)]。帯は、左右の端がそろった、まっすぐな暗い板（高さ 5〜16%）。置き場は回によって上にも胸のあたりにも来る"""
    h, w = im.shape[:2]
    if h < w * 1.3: return []
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); g = cv2.resize(g, (180, 320), interpolation=cv2.INTER_AREA).astype(np.float32); d = g[2:] - g[:-2]; got = []
    for x0, x1 in ((12, 168), (22, 155), (30, 110), (36, 145), (60, 155)):
        top, bot = (d[:270, x0:x1] < -4).mean(1), (d[:270, x0:x1] > 4).mean(1); need = .68
        for a in np.flatnonzero(top > need):
            for b in np.flatnonzero(bot[a + 14:a + 52] > need) + a + 14:
                in_ = g[a + 3:b, x0:x1]  # 板の中は、字の白を除けば暗く平ら
                if np.percentile(in_, 40) < 120 and in_.std() < 62 and (a < 66 or np.percentile(in_, 60) - np.percentile(in_, 10) < 40): got.append((top[a] + bot[b], a, b))
    out = []
    for _, a, b in sorted(got, reverse=True):
        if all(b < p or a > q for p, q in out): out.append((a, b))
    return sorted((max(0, int((a - 3) / 320 * h)), int((b + 6) / 320 * h)) for a, b in out)


def band(im):
    """上の帯の下端（無ければ 0）"""
    return max([b for a, b in bands(im) if a < .21 * im.shape[0]], default=0)


def fixed(ims):
    """どのコマでも動かない所＝配信ソフトの印・貯金箱。返すのは画の下側の、使ってよい下端（0〜1）"""
    if len(ims) < 12: return .66
    s = np.stack([cv2.cvtColor(cv2.resize(i, (90, 160)), cv2.COLOR_BGR2GRAY) for i in ims]).astype(np.float32); med = np.median(s, 0)
    still = (np.abs(s - med) < 14).mean(0) > .8; edge = np.abs(cv2.Laplacian(med, cv2.CV_32F)) > 9
    m = cv2.dilate((still & edge).astype(np.uint8), np.ones((5, 5))); n, _, st, _ = cv2.connectedComponentsWithStats(m)
    y = [st[i][1] for i in range(1, n) if st[i][4] > 60 and st[i][1] > 88]
    # カメラを置いた回は全部が動かないので、ふだんの位置（貯金箱の上）にする
    return .66 if (still.mean() > .5) else min([.9] + [(v - 3) / 160 for v in y])


def quality(im, box=None):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    if box: x, y, w, h = [max(0, v) for v in box]; g = g[y:y + h, x:x + w]
    g = cv2.resize(g, (200, max(1, 200 * g.shape[0] // max(g.shape[1], 1)))); return float(cv2.Laplacian(g, cv2.CV_32F).var()), float(g.mean())


def tiny(im): return cv2.resize(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (16, 16), interpolation=cv2.INTER_AREA).astype(np.float32)


def choose(cand, me=7, view=4):
    """cand=[{ev, t, im}] から、本人の顔の画を me 枚・景色や物の画を view 枚"""
    low = fixed([c["im"] for c in cand if c["im"].shape[0] > c["im"].shape[1]]) if cand and cand[0]["im"].shape[0] > cand[0]["im"].shape[1] else .93
    A, B = [], []
    for c in cand:
        im = c["im"]; h = im.shape[0]; fs = faces(im); mine = next((f for f in fs if is_me(f[1])), None); other = [f for f in fs if f is not mine]
        bs = bands(im); c["band"] = max([b for a, b in bs if a < .21 * h], default=0); c["low"] = min([int(low * h)] + [a for a, b in bs if a >= .21 * h]); c["other"] = [f[0] for f in other]; c["me"] = mine and mine[0]
        s, l = quality(im, c["me"]); c["sharp"] = s
        if l < 38 or l > 232 or s < (12 if c["me"] else 60) or c["low"] - c["band"] < .38 * h: continue
        if c["me"] and (c["band"] > c["me"][1] + .12 * c["me"][3] or c["low"] < c["me"][1] + 1.05 * c["me"][3]): continue  # 帯が顔に掛かる
        size = c["me"][3] / h if c["me"] else 0
        c["score"] = c["ev"]["w"] * .5 + math.log(s) + (4 * min(size, .3) / .3 if size else 0) - 1.5 * bool(c["band"]) - 4 * bool(other) - .02 * abs(l - 120)
        (A if c["me"] else B).append(c)
    out = []
    for L, n in ((A, me), (B, view)):
        got = []
        for c in sorted(L, key=lambda c: -c["score"]) if n else []:
            c["tiny"] = tiny(c["im"])
            if sum(g["ev"] is c["ev"] for g in got) < 2 and sum(g["ev"].get("k", -1) == c["ev"].get("k") != -1 for g in got) < n // 2 + 1 and all(np.abs(c["tiny"] - g["tiny"]).mean() > 13 for g in got): got.append(c)
            if len(got) == n: break
        out += got
    return sorted(out, key=lambda c: c["t"])


def keep(x, work, cand):
    d = Path(work) / x["id"]; d.mkdir(parents=True, exist_ok=True); meta = [m for m in load(x, work) if m["n"][0] == "p"]
    aim = any("k" in c["ev"] for c in cand)
    far = [c for c in cand if c["ev"].get("k") == -1]  # 配信全体から探した顔。出来事の画とは別に、顔だけを残す
    for i, c in enumerate(choose([c for c in cand if c["ev"].get("k") != -1], 9, 9) + choose(far, 8, 0) if aim else choose(cand), 1):
        cv2.imwrite(str(d / f"f{i}.jpg"), c["im"], [cv2.IMWRITE_JPEG_QUALITY, 93])
        meta.append({"n": f"f{i}", "t": round(c["t"]), "t0": c["ev"]["t"], "text": c["ev"]["text"], "say": c["ev"]["say"], "w": c["im"].shape[1], "h": c["im"].shape[0],
                     "me": c["me"], "other": c["other"], "band": c["band"], "low": c["low"], **({"k": c["ev"]["k"]} if aim else {})})
    save(x, work, meta); return sum(m["n"][0] == "f" for m in meta)


def load(x, work):
    p = Path(work) / x["id"] / "meta.json"; return json.loads(p.read_text()) if p.exists() else []


def save(x, work, meta): (Path(work) / x["id"] / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=0))


# --- 配信の静止画（Actions の中だけ） ---------------------------------------
def clip():
    s = importlib.util.spec_from_file_location("clip_fetch", ROOT / "tools/clip/fetch.py"); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def stream_url(C, vid, client, ck=None):
    """映像の直の URL。切り抜きの道具と同じ口・同じ Cookie（読むだけ）で聞く。
    `protocol^=http` と書くと、切れ端の並び（http_dash_segments。1本の URL では読めない）まで拾う"""
    me = os.environ.get("CLIP_COOKIES_FILE")  # ck は、同時に聞くときの写し（yt-dlp は読んだファイルに書き戻すので、1つを分け合わない）
    p = subprocess.run([ck if ck and a == me else a for a in C.base_args(client)] + ["--skip-download", "-f", "bv*[protocol=https]/bv*[protocol^=m3u8]", "-S", "res:1080,vcodec:h264", "--print", "%(url)s\t%(http_headers.User-Agent)s\t%(protocol)s %(format_id)s",
                                              C.source_url(vid)], capture_output=True, text=True, timeout=120)
    r = (p.stdout or "").strip().split("\t"); return r if p.returncode == 0 and r[0].startswith("http") else None


def moments(u, e, raw, why=None):
    """候補1か所の前後45秒から、キーフレームだけを取り出す"""
    raw.mkdir(parents=True, exist_ok=True); t = max(0, e["t"] - 6)
    try:
        p = subprocess.run(["ffmpeg", "-v", "info", "-nostdin", *(["-user_agent", u[1]] if u[1] else []), "-skip_frame", "nokey", "-ss", str(t), "-t", str(e.get("sec", 45)), "-i", u[0], "-an",
                            "-vf", "showinfo", "-fps_mode", "passthrough", "-frames:v", str(e.get("max", 14)), str(raw / "%02d.png")], capture_output=True, text=True, timeout=150)
    except subprocess.TimeoutExpired: return []
    if p.returncode and why is not None: why.append(re.sub(r"https?://\S+", "<URL>", (p.stderr.strip().splitlines() or [""])[-1])[:120])  # URL はログに出さない
    at = [float(v) for v in re.findall(r"pts_time:([\d.]+)", p.stderr)]
    return [{"ev": e, "t": t + s, "im": cv2.imread(str(q))} for q, s in zip(sorted(raw.glob("*.png")), at)]


WAIT = (0, 8, 12, 20)  # 読み直すまでの秒


def one(a):
    """並べて撮るときの1本ぶん（別のプロセス）。住所（u）は先にもらってあるので、ここで Cookie は使わない"""
    x, u, work, side, ev, stop = a; cv2.setNumThreads(1); t1 = time.time(); first = []
    if t1 > stop: print(f"{x['id']}: 時間なので次の回に回す", flush=True); return x["id"], 0
    with tempfile.TemporaryDirectory() as raw:
        for w in WAIT:
            time.sleep(w); why = []; first = [m for m in moments(u, ev[0], Path(raw) / "0", why) if m["im"] is not None]
            if first or not any("403" in y for y in why): break
        if not first: print(f"{x['id']}: 読めない（{' '.join(u[2:])} {' '.join(why)}）", flush=True); return x["id"], 0
        with ThreadPoolExecutor(side) as ex:
            cand = first + [c for L in ex.map(lambda b: moments(u, b[1], Path(raw) / str(b[0])), enumerate(ev[1:], 1)) for c in L if c["im"] is not None]
        got = keep(x, work, cand)
    print(f"{x['id']}: コマ {len(cand)} → {got}（{time.time() - t1:.0f}秒）", flush=True); return x["id"], got


def urls(items, out):
    """映像の住所を先に全部もらって控える。**Cookie を使うのはここだけ**で、列（ランナー）どうしは `turn.py` で1台ずつにする。
    住所は数時間もち、もらったランナーの中でしか使えない。作業箱の外（/tmp）に置き、ログにも成果物にも出さない"""
    C = clip(); t0 = time.time(); me = os.environ.get("CLIP_COOKIES_FILE")

    def ask(x):
        ck = None
        if me and os.path.exists(me): ck = f"{me}.{x['id']}"; Path(ck).write_bytes(Path(me).read_bytes())
        try:
            for c in C.CLIENTS:
                try: u = stream_url(C, x["id"], c, ck)
                except subprocess.TimeoutExpired: u = None
                if u: return u
        finally:
            if ck: os.unlink(ck)
    with ThreadPoolExecutor(3) as ex: U = {x["id"]: u for x, u in zip(items, ex.map(ask, items)) if u}
    Path(out).write_text(json.dumps(U)); print(f"住所 {len(U)}／{len(items)} 本（{time.time() - t0:.0f}秒）", flush=True)


def grab_many(items, work, shots, U, many=4, side=4, until=40 * 60):
    """控えた住所から、many 本ずつ並べて撮る（Cookie は使わない）"""
    from concurrent.futures import ProcessPoolExecutor
    t0 = time.time()
    for f in ("face_detection_yunet/face_detection_yunet_2023mar.onnx", "yunet.onnx"), ("face_recognition_sface/face_recognition_sface_2021dec.onnx", "sface.onnx"): make.fetch(ZOO + f[0], f[1])
    L = [(x, u, work, side, scenes.aimed(shots[x["id"]]) + scenes.roam(x) if shots.get(x["id"]) else scenes.plan(x), t0 + until) for x in items for u in [U.get(x["id"])] if u]
    with ProcessPoolExecutor(many) as ex: got = dict(ex.map(one, L))
    return [x["id"] for x in items if got.get(x["id"], 0) < 3]


def grab(items, work, rounds=3, pause=120, src=None, side=4, until=55 * 60, shots=None):
    """動画ごとに、候補の時刻を side か所ずつ同時に読んで選ぶ。src は手元の確かめ用（mp4）。
    shots={動画ID: [出来事]} があれば、機械の候補ではなくその時刻を撮る。
    until 秒を過ぎたら新しい動画に入らず、取れた分だけで先へ進む（ジョブごと時間切れになると、取れた分も消える）"""
    C = clip(); good = None; bad = []; t0 = time.time()
    for k, x in enumerate(items):
        if time.time() - t0 > until: bad.append(x["id"]); print(f"{x['id']}: 時間なので次の回に回す", flush=True); continue
        t1 = time.time(); ev = scenes.aimed(shots[x["id"]]) + scenes.roam(x) if (shots or {}).get(x["id"]) else scenes.plan(x); cand = []; u = None
        with tempfile.TemporaryDirectory() as raw:
            for r in range(1 if src else rounds):
                for c in ["手元"] if src else dict.fromkeys(([good] if good else []) + C.CLIENTS):
                    try: u = [src, ""] if src else stream_url(C, x["id"], c)
                    except subprocess.TimeoutExpired: u = None
                    if not u: continue
                    # URL は、もらった直後は 403 で、数秒〜十数秒たつと同じ URL のまま読めるようになる動画がある
                    # （2027-01-02、32本中17本がこれで0コマ。口や形式のせいではなかった）。断られたら待って同じ URL を読み直す
                    for w in WAIT:
                        time.sleep(0 if src else w); why = []; first = [m for m in moments(u, ev[0], Path(raw) / "0", why) if m["im"] is not None]
                        if first or src or not any("403" in y for y in why): break
                    if first: good = c; break
                    print(f"{x['id']}: {c} は読めない（{' '.join(u[2:])} {' '.join(why)}）", flush=True); u = None
                if u or k or src: break  # 2本目からは1周だけ（通る口は分かっている）
                time.sleep(pause)
            if not u: bad.append(x["id"]); print(f"{x['id']}: 映像の口が通らない", flush=True); continue
            with ThreadPoolExecutor(side) as ex:
                cand = first + [c for L in ex.map(lambda a: moments(u, a[1], Path(raw) / str(a[0])), enumerate(ev[1:], 1)) for c in L if c["im"] is not None]
        got = keep(x, work, cand) if cand else 0; print(f"{x['id']}: コマ {len(cand)} → {got}（{time.time() - t1:.0f}秒）", flush=True)
        if got < 3: bad.append(x["id"])
        if not src and k < len(items) - 1: time.sleep(random.uniform(6, 14))
    return bad


# --- 本人の写真（公開の口から。どこでも動く） -------------------------------
def shelf(items):
    """{動画ID: その日の写真（よい順に12枚まで）}"""
    sys.path.insert(0, str(ROOT / "tools/shorts/footage")); import card_photos as P
    rows = P.rows_of(P.load()); return {x["id"]: sorted([p for p in rows if x["day"] and p["day"] == x["day"] and p["id"] and p["quality"] >= 3], key=lambda p: (-rank(x, p), p["id"]))[:12] for x in items}


def rank(x, p):
    key = scenes.grams(scenes.clean(x["title"]) + scenes.about(x)[0])
    return p["quality"] + .5 * min(len(key & scenes.grams(p["desc"] + "".join(p["tags"]) + p.get("dish", ""))), 6) - 2 * (p["people"] in ("人が主役", "本人と人")) - bool(p.get("check"))


def photos(items, work, n=4, want=None):
    """want={動画ID: [棚の番号]} があれば、先に選んだ写真だけを入れる"""
    sys.path.insert(0, str(ROOT / "tools/shorts/footage")); import card_photos as P
    rows = P.rows_of(P.load()); live = None
    for x in items:
        r = [p for p in rows if x["day"] and p["day"] == x["day"] and p["id"] and p["quality"] >= 3]
        if not r: continue
        live = live or P.live(); mine = (want or {}).get(x["id"])
        if mine is not None: s = shelf([x])[x["id"]]; r = [s[i - 1] for i in mine if 0 < i <= len(s)]
        d = Path(work) / x["id"]; d.mkdir(parents=True, exist_ok=True); meta = [m for m in load(x, work) if m["n"][0] != "p"]; got = []
        for p in r if mine is not None else sorted(r, key=lambda p: -rank(x, p)):
            if p["id"] not in live or mine is None and sum(g["shot"] == p["shot"] and g.get("dish") == p.get("dish") for g in got) > 1: continue
            i = len(got) + 1; q = urllib.request.Request(live[p["id"]]["url"], headers={"User-Agent": "Mozilla/5.0"})
            im = Image.open(io.BytesIO(urllib.request.urlopen(q, timeout=60).read())).convert("RGB"); im.save(d / f"p{i}.jpg", quality=95); a = bgr(d / f"p{i}.jpg"); fs = faces(a)
            me = next((f for f in fs if is_me(f[1])), None)
            got.append(p); meta.append({"n": f"p{i}", "photo": p["id"], "text": p["desc"], "say": "", "w": im.width, "h": im.height, "me": me and me[0],
                                        "other": [f[0] for f in fs if f is not me], "band": 0, "low": im.height, "people": p["people"]})
            if len(got) == (n if mine is None else 6): break
        save(x, work, sorted(meta, key=lambda m: (m["n"][0], int(m["n"][1:]))))


# --- 番号つきの一覧 ----------------------------------------------------------
def font(z): return ImageFont.truetype(str(make.fetch(make.GF + make.FONTS["maru"], "fonts/MPLUSRounded1c-Black.ttf")), z)


def sheets(items, work, out, per=6, cw=112, cols=24):
    """1本＝1段。コメントの帯は切り落として見せる"""
    res = []; ch = round(cw * 1.6)
    items = [x for x in items if load(x, work)]
    for s in range(0, len(items), per):
        part = items[s:s + per]; c = Image.new("RGB", (cols * cw, len(part) * (ch + 20)), "#111"); d = ImageDraw.Draw(c)
        for r, x in enumerate(part):
            y = r * (ch + 20); d.text((4, y + 2), f"{x['id']}  {x['day']}", font=font(13), fill="#ffd23c")
            for i, m in enumerate(load(x, work)[:cols]):
                im = Image.open(Path(work) / x["id"] / f"{m['n']}.jpg").convert("RGB"); im = im.crop((0, m["band"], im.width, max(m["low"], m["band"] + 50)))
                im.thumbnail((cw - 4, ch)); c.paste(im, (i * cw + 2, y + 20)); d.rectangle((i * cw + 2, y + 20, i * cw + 34, y + 37), fill="#000"); d.text((i * cw + 5, y + 20), m["n"], font=font(13), fill="#f66" if m["other"] else "#fff")
        p = Path(out) / f"sheet{s // per + 1}.jpg"; p.parent.mkdir(parents=True, exist_ok=True); c.save(p, quality=86); res.append(p)
    return res


def look(pairs, work, out, w=300):
    """迷った画だけ大きく。pairs=["ID:f3", …]"""
    ims = []
    for q in pairs:
        v, n = q.split(":"); m = next(m for m in load({"id": v}, work) if m["n"] == n); im = Image.open(Path(work) / v / f"{n}.jpg").convert("RGB").crop((0, m["band"], m["w"], m["low"]))
        im.thumbnail((w, 420)); ImageDraw.Draw(im).text((6, 4), q, font=font(18), fill="#fff", stroke_width=3, stroke_fill="#000"); ims.append(im)
    c = Image.new("RGB", (min(len(ims), 5) * (w + 6), -(-len(ims) // 5) * 426), "#111")
    for i, im in enumerate(ims): c.paste(im, (i % 5 * (w + 6), i // 5 * 426))
    c.save(out, quality=88); return out
