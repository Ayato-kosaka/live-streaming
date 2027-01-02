"""配信アーカイブの対象の一覧（`queue.json`）を作る。AI も鍵も使わない。

公開の「ライブ」タブを読むので、非公開・限定公開・配信中の回は初めから入らない。再生数もここから（1万以上は概数）。
"""
import csv, datetime, io, json, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CHANNEL = "UCCwutAH6ieHNvdyJAfSld7w"
UA = {"User-Agent": "Mozilla/5.0", "Accept-Language": "ja"}


def walk(o, key):
    for k, v in (o.items() if isinstance(o, dict) else enumerate(o) if isinstance(o, list) else ()):
        if k == key: yield v
        else: yield from walk(v, key)


def number(s):
    """「1.6万」「9485」「9,485 回視聴」を数に。視聴中（配信中）は None"""
    m = re.match(r"([\d,.]+)\s*(万|億)?", s or "")
    return None if not m or "視聴中" in s or "待機" in s else round(float(m[1].replace(",", "")) * {"万": 1e4, "億": 1e8}.get(m[2], 1))


def rows_in(d):
    for v in walk(d, "lockupViewModel"):
        m = v["metadata"]["lockupMetadataViewModel"]
        t = [x.get("content", "") for x in walk(m.get("metadata") or {}, "text") if isinstance(x, dict)]
        badge = [b.get("text", "") for b in walk(v, "thumbnailBadgeViewModel")]
        length = next((b for b in badge if re.fullmatch(r"[\d:]+", b)), "")
        limited = any("メンバー" in json.dumps(b, ensure_ascii=False) for b in walk(v, "badgeViewModel"))
        yield {"id": v["contentId"], "title": m["title"]["content"], "views": number(t[0] if t else ""), "len": length, "open": bool(length) and not limited,
               "new": bool(re.search(r"(時間|日|週間) ?前", " ".join(t)))}


def channel():
    """公開中の配信の全部"""
    url = f"https://www.youtube.com/channel/{CHANNEL}/streams?hl=ja"
    s = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read().decode()
    d = json.loads(re.search(r"var ytInitialData = (\{.*?\});</script>", s)[1])
    ver = re.search(r'"INNERTUBE_CLIENT_VERSION":"([^"]+)"', s)[1]
    out = {}
    while True:
        new = [r for r in rows_in(d) if r["id"] not in out]
        out.update((r["id"], r) for r in new)
        # 先頭の札（新しい順・人気順）も同じ形で入っているので、いちばん長いものが続き
        tok = max((c["continuationEndpoint"]["continuationCommand"]["token"] for c in walk(d, "continuationItemRenderer")
                   if "continuationCommand" in c.get("continuationEndpoint", {})), key=len, default="")
        if not new or not tok: return out
        b = json.dumps({"context": {"client": {"clientName": "WEB", "clientVersion": ver, "hl": "ja"}}, "continuation": tok}).encode()
        q = urllib.request.Request("https://www.youtube.com/youtubei/v1/browse?prettyPrint=false", b, {**UA, "Content-Type": "application/json"})
        d = json.load(urllib.request.urlopen(q, timeout=60))


def flags_of(title):
    """題の国旗の絵文字 → 国の2文字"""
    r = [chr(ord(c) - 0x1F1E6 + 97) for c in title if 0x1F1E6 <= ord(c) <= 0x1F1FF]
    return list(dict.fromkeys(a + b for a, b in zip(r[::2], r[1::2])))


def is_screen(im):
    """左右が黒いか、うしろが暗くぼけた写し＝縦の配信の画がそのまま出ている"""
    g = im.convert("L").resize((320, 180)); m = lambda b: sum(g.crop(b).getdata()) / ((b[2] - b[0]) * (b[3] - b[1]))
    return (m((5, 0, 95, 180)) + m((225, 0, 315, 180))) / 2 < .6 * m((122, 0, 198, 180))


def now(i):
    """いま出ている絵の種類。「画面」＝配信の画がそのまま（替える効き目が大きい） ／「絵」＝作った絵・横の画"""
    from PIL import Image
    try: return "画面" if is_screen(Image.open(io.BytesIO(urllib.request.urlopen(f"https://i.ytimg.com/vi/{i}/mqdefault.jpg", timeout=30).read()))) else "絵"
    except OSError: return ""


def build(since, least, live, rows, photos, done, today, look=lambda i: ""):
    """live=公開の一覧, rows=台帳（manifest.tsv）, photos={日: 枚数}。since より前は再生 least 回以上だけ"""
    out, skip = [], {"非公開・限定公開・削除": 0, "1分未満・会員限定": 0}
    # 台帳に無い公開の回（議事録の仕組みより前の外配信と、きのうの回）も見る。日付は分からないので空
    for r in rows + [{"video_id": i, "start_jst": "", "stem": ""} for i in live if i not in {r["video_id"] for r in rows}]:
        v = live.get(r["video_id"]); day = r["start_jst"][:10]
        if not v:
            skip["非公開・限定公開・削除"] += day >= since; continue
        if not v["open"] or v["views"] is None or v["len"].count(":") == 1 and int(v["len"].split(":")[0]) < 1:
            skip["1分未満・会員限定"] += day >= since; continue
        has = [n for n, e in (("議事録", "md"), ("facts", "facts.json"), ("文字起こし", "transcript.txt"), ("チャット", "chat.txt"))
               if r["stem"] and (ROOT / "streams" / f"{r['stem']}.{e}").exists()]
        out.append({"id": r["video_id"], "day": day, "title": v["title"], "views": v["views"], "len": v["len"], "flags": flags_of(v["title"]),
                    "stem": r["stem"], "has": has, "photos": photos.get(day, 0), "why": "300日" if day >= since or not day and v["new"] else "再生数", "done": r["video_id"] in done})
    out = [x for x in out if x["why"] == "300日" or x["views"] >= least]
    for x, k in zip(out, ThreadPoolExecutor(16).map(look, [x["id"] for x in out])): x["now"] = k
    # 優先順: 再生数の順位と新しさの順位を足す。作った絵が既に在る回は少し後ろ、議事録の無い回は最後（言葉を決める材料が無い）
    by_v = {x["id"]: i for i, x in enumerate(sorted(out, key=lambda x: -x["views"]))}
    by_d = {x["id"]: i for i, x in enumerate(sorted(out, key=lambda x: x["day"], reverse=True))}
    out.sort(key=lambda x: (x["done"], "議事録" not in x["has"], .6 * by_v[x["id"]] + .4 * by_d[x["id"]] + .15 * len(out) * (x["now"] == "絵")))
    for i, x in enumerate(out, 1): x["rank"] = i
    return {"made": today, "since": since, "least": least, "skip": skip, "items": out}


def dump(q):
    """1行1本。差分で1本ずつ見える形"""
    head = json.dumps({k: v for k, v in q.items() if k != "items"}, ensure_ascii=False)[1:-1]
    return "{" + head + ',\n"items": [\n' + ",\n".join(json.dumps(x, ensure_ascii=False) for x in q["items"]) + "\n]}\n"


def make(since=None, least=700):
    today = datetime.date.today()
    since = since or str(today - datetime.timedelta(days=300))
    rows = list(csv.DictReader((ROOT / "streams/manifest.tsv").open(encoding="utf-8"), delimiter="\t"))
    photos = {}
    for p in (ROOT / "site/content/cardPhotos").glob("*.json"):
        for i in json.loads(p.read_text())["items"]: photos[i["day"]] = photos.get(i["day"], 0) + 1
    q = build(since, least, channel(), rows, photos, {p.stem for p in (HERE / "set").glob("*.jpg")}, str(today), now)
    old = {x["id"]: x["skip"] for x in json.loads((HERE / "queue.json").read_text())["items"] if x.get("skip")} if (HERE / "queue.json").exists() else {}
    for x in q["items"]: x.update({"skip": old[x["id"]]} if x["id"] in old else {})
    (HERE / "queue.json").write_text(dump(q), encoding="utf-8")
    return q
