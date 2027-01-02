"""原稿 JSON の機械の目（`week.py check`）。担当が「自分で数えて確かめる」と言われていたことを、全部ここで数える。✕だけ返す"""
from __future__ import annotations

import re
import subprocess

EMOTIONS = {"excited", "surprised", "delighted", "doubtful", "sarcastic", "embarrassed", "shouting", "sad", "relaxed", "curious"}
KINDS = {"題", "前置き", "出来事", "反応", "締め"}
TOP = ("k", "vid", "date", "title", "title_card", "story", "answer", "answer_line", "fails", "ending", "persona", "baseline", "rows")
ANSWERS, PERSONA = ("人", "自分", "物"), ("ハプニング", "トラブル", "情報", "グルメ")   # lint.py の L-STORY・L-BASE と同じ語
CHARS_MAX, ROWS = 330, (10, 18)     # 14〜18行が目安。画が足りなければ行を減らしてよいので、下の線は緩める
SECONDS_MAX = 58.0                  # 60秒未満（終わりの余白こみ）
CUT = (1.0, 3.0)                    # 依頼は 1.0〜2.8秒
HEAD_S = 10.0                       # この秒数までは、いちど離れた動画に戻らない
LIVE = {"size": (720, 1280), "top": 235, "bottom": 1130, "w": 500}   # 上のコメント欄・下の丸い飾り・右下の印を入れない
OWN = (0.9, 3.1, 3)                 # 本人の声: 1〜3秒・3か所まで
KANA_PER_S = 8.0


def probe(path):
    """(幅, 高さ, 秒)。見張りは偽物に替える"""
    o = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration",
                        "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=True).stdout.replace("\n", ",").split(",")
    return int(o[0]), int(o[1]), float(o[2])


def is_live(f, size):
    """配信の映像か。撮影動画（foot/ の下）にも 720x1280 があるので、置き場と大きさの両方で見分ける"""
    return tuple(size) == LIVE["size"] and not f.startswith("foot/")


def fit(x, y, w, W, H):
    """縦が足りない素材に縦長の全体（[0,0,1080] など）を頼んだときは、入る幅に寄せる。素材を作るときも同じ"""
    if y + w * 16 / 9 <= H + 1:
        return x, w
    w2 = int((H - y) * 9 / 16)
    return max(0, min(x + (w - w2) // 2, W - w2)), w2


def need_seconds(read):
    """読みの長さの見込み。漢字は2かなに数える"""
    s = re.sub(r"[\s、。！？!?・「」『』…〜ー]", "", read or "")
    return sum(2 if "\u4e00" <= c <= "\u9fff" else 1 for c in s) / KANA_PER_S


def problems(k, j, base):
    """✕ の行の並び（空なら通り）"""
    out = [f"{a} が無い" for a in TOP if j.get(a) in (None, "", [])]
    if out:
        return out
    R = j["rows"]
    if j["k"] != k:
        out.append(f"k が {j['k']}（ファイルの名前は {k}）")
    if j["answer"] not in ANSWERS:
        out.append(f"answer は {'・'.join(ANSWERS)} のどれか（いまは「{j['answer']}」）")
    if not any(x in j["persona"] for x in PERSONA):
        out.append(f"persona に {'・'.join(PERSONA)} のどれも無い（誰に向けた話か）")
    if not 5 <= len(j["baseline"]) <= 7:
        out.append(f"baseline が {len(j['baseline'])} 行（5〜7）")
    if R[0].get("line") != j["title"]:
        out.append(f"1行目「{R[0].get('line')}」が、承認された題「{j['title']}」と違う")
    if not ROWS[0] <= len(R) <= ROWS[1]:
        out.append(f"{len(R)} 行（{ROWS[0]}〜{ROWS[1]}）")
    n = sum(len(r.get("line") or "") for r in R)
    if n > CHARS_MAX:
        out.append(f"題を含めて {n} 字（{CHARS_MAX} まで）")
    if not 1 <= int(j["answer_line"]) <= len(R):
        out.append(f"answer_line {j['answer_line']} が行の外")
    for a in ("hl", "br"):
        out += [f"{a} の {x} 行目が無い" for x in j.get(a) or {} if not (x.isdigit() and 1 <= int(x) <= len(R))]
    out += [f"telop_keep の {x} 行目が無い" for x in j.get("telop_keep") or [] if not 1 <= x <= len(R)]
    out += [f"br の {x} 行目の字が、行と違う（改行のほかは変えない）" for x, t in (j.get("br") or {}).items()
            if x.isdigit() and 1 <= int(x) <= len(R) and "caption_parts" not in R[int(x) - 1]
            and re.sub(r"[\s、]", "", t) != re.sub(r"[\s、]", "", R[int(x) - 1].get("line") or "")]
    sizes, cuts, at, owns = {}, [], 0.0, 0
    for i, r in enumerate(R, 1):
        h = f"{i}行目"
        out += [f"{h}: {a} が無い" for a in ("line", "emotion", "kind", "src", "pics") if not r.get(a)]
        if r.get("emotion") and r["emotion"] not in EMOTIONS:
            out.append(f"{h}: emotion「{r['emotion']}」は無い言い方")
        if r.get("kind") and r["kind"] not in KINDS:
            out.append(f"{h}: kind「{r['kind']}」は無い種類")
        o = r.get("own")
        if o:
            owns += 1
            if not (o.get("file") and "start" in o and "end" in o):
                out.append(f"{h}: own は file・start・end が要る")
            else:
                if not OWN[0] <= o["end"] - o["start"] <= OWN[1]:
                    out.append(f"{h}: 本人の声が {o['end'] - o['start']:.1f}秒（1〜3秒）")
                if not (base / o["file"]).is_file():
                    out.append(f"{h}: 本人の声の素材が無い {o['file']}")
        elif not r.get("read"):
            out.append(f"{h}: read が無い")
        elif re.search(r"[0-9０-９]", r["read"]):
            out.append(f"{h}: 読みに数字（かなにする）「{r['read']}」")
        room = 0.0
        for c, p in enumerate(r.get("pics") or [], 1):
            hc = f"{h}の画{c}"
            miss = [a for a in ("file", "start", "dur", "crop", "shows") if p.get(a) in (None, "", [])]
            if miss or len(p["crop"]) != 3:
                out.append(f"{hc}: {'・'.join(miss) or 'crop は [x,y,幅]'} が無い")
                continue
            f, s, d, (x, y, wd) = p["file"], p["start"], p["dur"], p["crop"]
            cuts.append((i, c, f, s, d, at))
            at += d
            if not CUT[0] <= d <= CUT[1]:
                out.append(f"{hc}: {d}秒（{CUT[0]}〜2.8秒）")
            if not (base / f).is_file():
                out.append(f"{hc}: 素材が無い {f}")
                continue
            if f not in sizes:
                sizes[f] = probe(base / f)
            W, H, D = sizes[f]
            if s + d > D + .05:
                out.append(f"{hc}: {s}+{d}秒 が動画の長さ {D:.1f}秒 を越える {f}")
            room += min(max(d, D - s), p.get("max", 99))
            ht = wd * 16 / 9
            live = is_live(f, (W, H))
            fx, fw = (x, wd) if live else fit(x, y, wd, W, H)
            if x < 0 or y < 0 or fx + fw > W:
                out.append(f"{hc}: 切り抜き {p['crop']} が {W}x{H} の外")
            elif live and (y < LIVE["top"] or y + ht > LIVE["bottom"] or wd > LIVE["w"]):
                out.append(f"{hc}: 配信の切り抜き {p['crop']} の y は {y}〜{y + ht:.0f}・幅 {wd}"
                           f"（y {LIVE['top']}〜{LIVE['bottom']}・幅 {LIVE['w']} まで。コメント欄か飾りが入る）")
        need = (o["end"] - o["start"]) if o and "end" in o and "start" in o else need_seconds(r.get("read")) / 1.3
        have = sum(p.get("dur") or 0 for p in r.get("pics") or [])
        if room and max(have, room) * 1.3 < need:
            out.append(f"{h}: 画を伸ばしても {room:.1f}秒しか無い（読みは約 {need:.1f}秒）。カットを足す")
    if owns > OWN[2]:
        out.append(f"本人の声が {owns} か所（{OWN[2]} まで）")
    if at > SECONDS_MAX:
        out.append(f"画の合計が {at:.1f}秒（{SECONDS_MAX:.0f} まで）")
    for a, (i, c, f, s, d, _) in enumerate(cuts):          # 同じ瞬間を2回使わない
        for i2, c2, f2, s2, d2, _ in cuts[a + 1:]:
            lap = min(s + d, s2 + d2) - max(s, s2)
            if f == f2 and lap > .05:
                out.append(f"{i}行目の画{c} と {i2}行目の画{c2} が同じ瞬間（{lap:.1f}秒 重なる）{f}")
    seen, prev = {}, None
    for i, c, f, s, d, t in cuts:                          # はじめの10秒は、離れた動画に戻らない
        if t >= HEAD_S:
            break
        if f in seen and f != prev:
            out.append(f"はじめの10秒で、{seen[f]} に使った動画に {i}行目の画{c} で戻る（{t:.1f}秒）{f}")
        seen.setdefault(f, f"{i}行目の画{c}")
        prev = f
    return out
