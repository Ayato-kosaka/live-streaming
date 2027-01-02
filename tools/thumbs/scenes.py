"""1本の配信から、サムネイルになりそうな時刻を機械で選び、言葉を決めるための短い表（brief）にする。AI は使わない。

もとは `streams/` の議事録（場面ごとの時刻）・facts・文字起こし（秒の時刻つき）・チャット。視聴者さんの名前は全部落とす。
"""
import json, math, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
COUNTRY = {"ジョージア": "ge", "アルメニア": "am", "アゼルバイジャン": "az", "トルコ": "tr", "イギリス": "gb", "フランス": "fr", "ベルギー": "be", "ドイツ": "de",
           "エジプト": "eg", "ヨルダン": "jo", "キプロス": "cy", "ブルガリア": "bg", "北マケドニア": "mk", "ルーマニア": "ro", "セルビア": "rs", "クロアチア": "hr",
           "アルバニア": "al", "ギリシャ": "gr", "ラトビア": "lv", "エストニア": "ee", "リトアニア": "lt", "ポーランド": "pl", "フィンランド": "fi", "スウェーデン": "se",
           "イラン": "ir", "日本": "jp", "オランダ": "nl", "イタリア": "it", "スペイン": "es", "モンテネグロ": "me", "ボスニア": "ba", "コソボ": "xk", "デンマーク": "dk", "ノルウェー": "no"}
NAME = {v: k for k, v in COUNTRY.items()}
CRY = re.compile(r"やば|まじ|マジ|えっ|うわ|なにこれ|何これ|最悪|嘘|うそ|無理|すご|うま[いっ]|めっちゃ|怖|びっくり|終わった|助け|あかん|泣")
TURN = re.compile(r"初めて|急に|無い|無く|なかった|失敗|盗|追い出|断られ|閉ま|止ま|壊れ|間違|迷|もら[いっ]|おご|招|泊め|乗せ|到着|着い|完成|見つけ|猫|犬|国境|雪|怒|泣|驚|声をかけ|話しかけ|落と|忘れ|買え|高す|安")
DULL = re.compile(r"挨拶|あいさつ|投げ銭|スパチャ|高評価|登録者|お礼|貯金箱|読み上げ|配信の(開始|終了)|締め|リアクション")


def sec(t):
    s = 0
    for x in t.split(":"): s = s * 60 + int(x)
    return s


def clock(t): return f"{int(t) // 3600}:{int(t) % 3600 // 60:02}:{int(t) % 60:02}"


def clean(s):
    """名前・絵文字・記号を落とす"""
    s = re.sub(r"@[^\s「、。）)／/]+(さん)?(が|は|の|から)?", "", s)
    s = re.sub(r"[^\s、。「]{1,20}さん(から)?の?(スパチャ|投げ銭)", "投げ銭", s)
    return re.sub(r"\s+", " ", re.sub(r"^[。、\s]+|:[a-z_]+:|[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\*`#]", "", s)).strip()


def read(x, ext):
    p = ROOT / "streams" / f"{x['stem']}.{ext}"
    return p.read_text(encoding="utf-8") if x["stem"] and p.exists() else ""


def speech(txt):
    """[(秒, ことば)]"""
    out = []
    for l in txt.splitlines():
        m = re.match(r"\[(\d+:\d\d:\d\d)\] ?(.*)", l)
        if not m: continue
        parts = re.split(r"‹(\d+:\d\d:\d\d)›", m[2])
        if parts[0].strip(): out.append((sec(m[1]), parts[0].strip()))
        out += [(sec(a), b.strip()) for a, b in zip(parts[1::2], parts[2::2]) if b.strip()]
    return [(t, w) for t, w in out if not re.fullmatch(r"(\[[^\]]*\]\s*)+", w)]


def chat(txt):
    """（チャットの秒の並び, 投げ銭の秒の並び）。字は読まない"""
    a, tips = [], []
    for m in re.finditer(r"^\[(\d+:\d\d:\d\d)\] (\S)", txt, re.M):
        a.append(sec(m[1]))
        if m[2] in "¥$€£₩" or m[2].isdigit(): tips.append(a[-1])
    return a, tips


def grams(s): return {s[i:i + 2] for i in range(len(s) - 1) if not re.search(r"[ぁ-ん\s、。！？!?・]{2}|\W", s[i:i + 2])}


def about(x):
    """要点（ひとことで）と場所"""
    md = read(x, "md"); a = re.search(r"^## ひとことで\n+(.+?)(?=\n#|\n\n)", md, re.M | re.S); b = re.search(r"^- 場所: (.+)$", md, re.M)
    return clean(a[1]) if a else "", clean(b[1]) if b else ""


def country(x):
    """国の2文字。題の国旗 → 議事録の場所 → 題の国の名前。分からなければ空（facts の place_line も見る）"""
    f = [c for c in x.get("flags", []) if c in NAME]
    if f: return f
    j = read(x, "facts.json"); place = about(x)[1] + " " + (json.loads(j).get("place_line") or "" if j else "") + " " + x["title"]
    hit = sorted((place.find(n), c) for n, c in COUNTRY.items() if n in place and not (n == "日本" and "日本語" in place))
    return [hit[0][1]] if hit else []


def plan(x, n=12, gap=150):
    """見どころの候補 [{t, text, say, w}] を時刻の順で。題と重なる場面・話の変わり目・チャットと声の山を上に"""
    sp = speech(read(x, "transcript.txt")); ch, tips = chat(read(x, "chat.txt")); end = sec(x["len"]) if x["len"] else 3600
    title = grams(clean(x["title"])) | grams(about(x)[0][:70]); ev = []
    for m in re.finditer(r"^(?:- |### )\[(\d+:\d\d:\d\d)\] (.+)$", read(x, "md"), re.M): ev.append((sec(m[1]), clean(m[2]), m[0][0] == "#"))
    j = read(x, "facts.json")
    for i in json.loads(j).get("items", []) if j else []:
        if i.get("t") is not None: ev.append((int(i["t"]), clean(i["text"]), False))
    if not ev:  # 議事録が無い回: 声とチャットの山を60秒ずつ。それも無ければ等間隔
        ev = [(t, clean("".join(w for s, w in sp if t <= s < t + 40))[:60], False) for t in range(60, max(end - 60, 61), 60)] if sp or ch else \
             [(int(end * (i + .5) / n), "", False) for i in range(n)]
    base = len(ch) / max(end, 1) * 60 or 1; out = []
    for t, text, head in ev:
        if not 15 <= t < end - 20: continue
        cry = sum(len(CRY.findall(w)) for s, w in sp if t - 10 <= s < t + 50); busy = sum(t - 5 <= c < t + 55 for c in ch) / base
        w = 1.1 * min(len(title & grams(text)), 5) + 1.2 * min(len(TURN.findall(text)), 3) + .6 * min(cry, 5) + .8 * min(busy, 3) - 4 * bool(DULL.search(text)) - head
        # 投げ銭の演出（名前と額）が出ている時間は避ける
        w -= 2 * any(t - 30 <= c < t + 40 for c in tips)
        say = max((w_ for s, w_ in sp if t - 5 <= s < t + 45 and 3 < len(w_) <= 24 and "スピーチ" not in w_), key=lambda q: (len(CRY.findall(q)), len(q)), default="")
        out.append({"t": t, "text": text, "say": clean(say), "w": round(w, 2)})
    keep = []
    for e in sorted(out, key=lambda e: -e["w"]):
        if all(abs(e["t"] - k["t"]) >= gap for k in keep): keep.append(e)
        if len(keep) == n: break
    return sorted(keep, key=lambda e: e["t"])


def menu(x, photos=(), n=34, limit=2300):
    """先に出来事を決めるための表（文字だけ）。議事録と facts を時刻の順に全部並べ、多ければ弱いものから落とす"""
    what, place = about(x); c = country(x); L = [f"## {x['id']} {x['day'][5:].replace('-', '/')} 国={'→'.join(c) or '？'} 長さ {x['len']}", f"題 {clean(x['title'])}"]
    L += [f"場所 {cut(place, 60)}"] * bool(place) + [f"要点 {cut(what, 160)}"] * bool(what) + [f"写真{i} {cut(d, 34)}" for i, d in enumerate(photos, 1)]
    if x["stem"] and read(x, "transcript.txt"): L.append(f"文字起こし streams/{x['stem']}.transcript.txt")
    ev = sorted(sorted(plan(x, n, 45), key=lambda e: -e["w"])[:n], key=lambda e: e["t"]); L += [f"{clock(e['t'])} {cut(e['text'], 52)}" for e in ev if e["text"]]
    while sum(map(len, L)) > limit and len(L) > 12:
        weak = min((e for e in ev if e["text"]), key=lambda e: e["w"]); ev.remove(weak); L.remove(f"{clock(weak['t'])} {cut(weak['text'], 52)}")
    return "\n".join(L)


def aimed(shots):
    """先に決めた出来事（shots.json の1本ぶん）→ 撮る場所 [{t, w, k}]。k は何番目の出来事か"""
    return [{"t": sec(t), "text": "", "say": "", "w": 6 - k, "k": k} for k, s in enumerate(shots) for t in s["t"][:5]]


def roam(x, n=36):
    """配信全体から本人の顔を探す場所。出来事の時刻は外向きのカメラが多く、顔が写らない（2027-01-02、15本中11本が顔なし）"""
    end = sec(x["len"]) if x.get("len") else 3600; return [{"t": int(end * (.02 + .95 * i / (n - 1))), "text": "", "say": "", "w": 0, "k": -1, "sec": 8, "max": 2} for i in range(n)]


def cut(s, n): return s if len(s) <= n else s[:n - 1] + "…"


def brief(x, meta=None, limit=600, shots=None):
    """1本ぶんの表。meta は画を取ってあるときの一覧（f=配信の静止画・p=本人の写真）"""
    what, place = about(x); c = country(x); photos = [m for m in meta or [] if m["n"][0] == "p"]; frames = [m for m in meta or [] if m["n"][0] == "f"]
    L = [f"## {x['id']} {x['day'][5:].replace('-', '/')} 国={'→'.join(c) or '？'} {x['views']}回",
         f"題 {cut(clean(x['title']), 42)}", f"場所 {cut(place, 34)}" if place else "", f"要点 {cut(what, 150)}" if what else "要点 （議事録なし。題と画から）"]
    L += [f"{m['n']}{'＋顔' if m.get('me') else ''}{'＋他人' if m.get('other') else ''} {cut(m['text'], 30)}" for m in photos]
    by = {}
    if shots and any("k" in m for m in frames):  # 狙って撮った回: 出来事ごとに、撮れた画の番号を並べる
        for k, s in enumerate(shots): L.append(f"出来事{k + 1} {s['what']}（欲しい画: {s['want']}） → " + (",".join(f"{m['n']}{'顔' if m.get('me') else ''}{'他' if m.get('other') else ''}" for m in frames if m.get("k") == k) or "撮れず"))
        r = [f"{m['n']}顔({clock(m['t'])})" for m in frames if m.get("k") == -1]; L.append("ほかの時刻の顔 → " + (",".join(r) or "なし"))
        return "\n".join(l for l in L if l)
    for m in frames: by.setdefault(m["t0"], []).append(m)
    ev = [(",".join(m["n"] + ("他" if m.get("other") else "") for m in v), v[0]) for _, v in sorted(by.items())] or [("-", e) for e in sorted(plan(x, 6), key=lambda e: -e["w"])]
    L = [l for l in L if l]
    for n, e in ev:
        l = f"{n} {clock(e.get('t', 0))} {cut(e['text'], 38)}" + (f"「{cut(e['say'], 16)}」" if e.get("say") else "")
        if sum(map(len, L)) + len(l) <= limit: L.append(l)
    return "\n".join(L)
