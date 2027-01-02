"""原稿 JSON → 素材（切り抜き・速さ）→ spec / overrides → 指示書 → 下書き → 検査 → 一覧の画（`week.py draft`）。

1周目は速い素材で並べてカットの要る長さを測り、2周目でその長さに合わせて素材を作り直す（長さが足りない画は、
元の動画の続きを使い、それでも足りなければ 1.3倍まで遅くする）。
"""
from __future__ import annotations

import json
import subprocess
import wave
from concurrent.futures import ThreadPoolExecutor

import wk_base as B
import wk_check
from wk_base import Stop, must, run

STYLE = "Pcvcltv_69g/pC/style_p1.json"   # 様式の元。シリーズ名のテロップ（live_badge）だけは必ず切る（決定の記録 0160）
BGM = "bgm/pocket_csikos.mp3"
SLOW_MAX = 1.3


def series():
    """題の後ろのシリーズ名（persona_ab.json の id=series。投稿の題だけに付ける）"""
    heads = B.read_json(B.SHORTS / "script/persona_ab.json")["heads"]
    return next(h["head"] for h in heads if h["id"] == "series")


def clip_cmd(src, t, d, crop, slow, flip, eq, fast, out):
    (x, y, w), h = crop, round(crop[2] * 16 / 9 / 2) * 2
    dd = eq == "DEDUP"   # 同じコマが続く配信の映像（間を作る前に、重なったコマを落とす）
    vf = f"crop={w // 2 * 2}:{h}:{x}:{y}" + (",hflip" if flip and not fast else "")
    if fast:
        vf += (f",setpts={slow}*PTS,fps=30" if slow != 1 else "") + ",scale=1080:1920:flags=fast_bilinear"
    else:
        if slow > 1:
            vf += (",mpdecimate=hi=256:lo=128:frac=0.05" if dd else "") + \
                f",minterpolate=fps={int(30 * slow)}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir{':scd=none' if dd else ''},setpts={slow}*PTS,fps=30"
        elif slow < 1:
            vf += f",setpts={slow}*PTS,fps=30"
        vf += ("," + eq if eq and not dd else "") + ",scale=1080:1920:flags=lanczos,unsharp=5:5:0.5"
    return ["ffmpeg", "-v", "error", "-y", "-ss", t, "-t", d, "-i", src, "-an", "-vf", vf, "-c:v", "libx264",
            "-crf", "30" if fast else "15", "-preset", "ultrafast" if fast else "medium", "-threads", "1" if fast else "2",
            "-pix_fmt", "yuv420p", out]


def order_of(rows):
    return [(n, j) for n, r in enumerate(rows, 1) for j in range(len(r["pics"]))]


def video_name(k):
    return ("prep" + k.upper()).ljust(11, "_")


def prep(w, k, rows, need, fast, log):
    """画ごとに 1080x1920 の素材を作って並べる。作ってある物は、中身が同じなら作り直さない。(窓の一覧の道, 長さ不足)"""
    D = w.d / "clips" / (k + ("_fast" if fast else ""))
    D.mkdir(parents=True, exist_ok=True)
    jobs, short = [], []
    for i, (n, j) in enumerate(order_of(rows)):
        p = rows[n - 1]["pics"][j]
        w0, h0, d0 = wk_check.probe(w.d / p["file"])
        y = p["crop"][1]
        x, wd = wk_check.fit(*p["crop"], w0, h0)
        want, du, sp = need.get((n, j), p["dur"]), p["dur"], p.get("speed", 1)
        if want * sp > du:
            du = min(max(.3, d0 - p["start"] - .05), max(du, min(want * sp, p.get("max", want * sp))))
        sl = max(1., round(want * sp / du, 2)) / sp
        if sl > SLOW_MAX:
            short.append(f"{n}行目の画{j + 1} 要る{want:.1f}秒・在る{du:.1f}秒")
        sl = round(sl, 3) if abs(sl - 1) > .04 else 1
        jobs.append((i, f"{i + 1:02d}_r{n:02d}{'abcdefgh'[j]}.mp4", p, round(du, 3), (x, y, wd), sl))

    def one(a):
        _, o, p, du, crop, sl = a
        sig = json.dumps([p["file"], p["start"], du, *crop, sl, 1 if p.get("flip") else 0, p.get("eq")])
        f, s = D / o, D / (o + ".sig")
        if not (f.exists() and s.exists() and s.read_text() == sig):
            s.unlink(missing_ok=True)
            must(clip_cmd(w.d / p["file"], p["start"], du, crop, sl, p.get("flip"), p.get("eq"), fast, f), log, f"{o} の切り出し")
            s.write_text(sig)
        return int(subprocess.check_output(["ffprobe", "-v", "error", "-count_packets", "-show_entries", "stream=nb_read_packets",
                                            "-of", "csv=p=0", str(f)]).decode().strip().strip(","))
    with ThreadPoolExecutor(3) as ex:
        frames = list(ex.map(one, jobs))
    clips = []
    for (i, o, *_), n in zip(jobs, frames):
        n = 240 if fast else n   # 1周目は、どの画も足りることにして要る長さだけを測る
        clips.append(dict(n=i + 1, range="x", start=60. * i, end=60. * i + n / 30, file=o, ok=True, fps=30.0, frames=n, width=1080, height=1920))
    B.write_json(D / "index.json", dict(video=video_name(k), watermark=False, clips=clips))
    return D / "index.json", short


def voices(w, k, j, log):
    """行 → 声。無い行があれば止める。本人の声は素材から切り出す"""
    got, out, own, miss = B.voice_lines(w, k, j), [], {}, []
    for n, r in enumerate(j["rows"], 1):
        line = r["line"]
        if r.get("own"):
            o, f = r["own"], w.d / f"voice/own/{k}_{n:02d}.wav"
            f.parent.mkdir(parents=True, exist_ok=True)
            must(["ffmpeg", "-v", "error", "-y", "-ss", o["start"], "-to", o["end"], "-i", w.d / o["file"], "-ac", 1, "-ar", 44100,
                  "-af", o.get("af", "highpass=f=90"), f], log, f"{n}行目の本人の声")
            with wave.open(str(f)) as q:
                du = q.getnframes() / q.getframerate()
            own[n] = o.get("src") or r["src"]
            out.append({"key": f"{k}/{n:02d}", "plan": k, "n": n, "caption": line, "tts_text": line, "file": str(f), "wav": str(f),
                        "duration_s": du, "wav_duration_s": du, "match": "yes", "emotion": "", "own_voice": True})
            continue
        ln = got.get(line.strip("「」"))
        if ln:
            out.append(dict(ln, n=n, key=f"{k}/{n:02d}", file=ln["wav"]))
        else:
            miss.append(n)
    if miss:
        raise Stop(f"声が無い行 {','.join(map(str, miss))}。先に voice {k}:{','.join(map(str, miss))}")
    B.write_json(w.d / f"voice/{k}_all.json", out)
    return {v["n"]: v for v in out}, own


def write_spec(w, k, j, vo, own):
    """spec.json・overrides.json・script.txt・style_p1.json を、指示書の置き場に書く"""
    rows, name, ix, R2, ov = j["rows"], video_name(k), {q: i for i, q in enumerate(order_of(j["rows"]))}, [], {}
    for n, r in enumerate(rows, 1):
        tot, cuts = sum(p["dur"] for p in r["pics"]), []
        for c, p in enumerate(r["pics"]):
            q = ix[(n, c)]
            cuts.append({"t": f"{name} {q // 60}:{q % 60:02d}:00.0", "shows": p["shows"], "note": "写っている物: " + p["shows"],
                         "share": round(p.get("share", p["dur"] / tot), 3), **{a: p[a] for a in ("zoom", "order_ok") if a in p}})
        d = {"line": r["line"], "tts_text": "", "emotion": "", "why": "", "kind": r["kind"], "turn": "c" if r["kind"] == "反応" else "o",
             "orig_voice": "", "visual": cuts[0]["shows"], "telop": "", "mood": "plain", "src": [x["t"] for x in cuts],
             **{a: r[a] for a in ("telop", "event", "caption_parts") if a in r}}
        if n == 1:
            d["card"] = True
        if n in own:
            d["voice_src"] = own[n]
        else:
            d["tts_text"], d["emotion"] = vo[n]["tts_text"].split("]", 1)[-1], vo[n]["emotion"]
        R2.append(d)
        hl = (j.get("hl") or {}).get(str(n))
        ov[str(n - 1)] = {"cuts": cuts, **({"highlight": hl} if hl else {}), **({"telop_keep": True} if n in (j.get("telop_keep") or []) else {})}
    spec = {"id": k, "title_card_seconds": 4.0, "shape": "配信", "head": "series", "_note": j.get("note", ""), "title_card": j["title_card"],
            "title": j["title"] + "｜" + series(), "persona": j["persona"], "baseline": j["baseline"],
            "story": {"answer": j["answer"], "answer_line": j["answer_line"], "slips": j["fails"]}, "videos": {j["vid"]: j["story"]},
            "titles": j.get("titles") or [{"title": j["title"]}], "ending": j["ending"], "narration_cps_target": 9.0, "voice_speed_max": 1.4, "next_stream": "",
            "style": "style_p1.json", "tour": False, "rows": R2}
    D = w.home(j, k)
    style = B.read_json(B.VIDEOS / (w.config.get("style") or STYLE))
    style["live_badge"] = {"enabled": False}   # 何が来ても出さない（0160）
    B.write_json(D / "spec.json", spec)
    B.write_json(D / "overrides.json", {"rows": ov})
    B.write_json(D / "style_p1.json", style)
    (D / "script.txt").write_text("\n".join(r["line"].strip("「」") if n in own else r["line"] for n, r in enumerate(rows, 1)) + "\n", encoding="utf-8")
    return D


def build_edit(w, k, D, index, log):
    """指示書を組む。最後に出る1行（秒・カット・声の速さ）を返す"""
    bgm = w.d / BGM
    if not bgm.is_file():
        raise Stop(f"BGM が無い（{bgm}）。docs/shorts.md 4 のポケットサウンド「クシコス・ポスト」をここに置く")
    out = must(B.py(B.SHORTS / "plan/build_edit.py", D / "spec.json", "--clips", index, "--voice", w.d / f"voice/{k}_all.json", "--plan", k,
                    "--bgm", bgm, "--overrides", D / "overrides.json", "--style", D / "style_p1.json", "--gap", "0.1", "--max-pause", "0.08",
                    "--tail", "0.3", "--out", D / f"edit_{k}.json"), log, "指示書の組み立て")
    try:
        return json.loads(next(x for x in reversed(out.splitlines()) if x.startswith("{")))
    except (StopIteration, ValueError):
        raise Stop("指示書の組み立ての結果が読めない", log)


def needs(edit):
    """1周目の指示書から、画ごとに要る秒"""
    seen, need = {}, {}
    for c in edit["cuts"]:
        r = c["row"] + 1
        j = seen.get(r, 0)
        seen[r] = j + 1
        need[(r, j)] = (c["out"] - c["in"]) / 30 + .07
    return need


def captions(f, br):
    """字幕の改行を決める（字は変えない）"""
    if not br:
        return
    e = B.read_json(f)
    for n, t in br.items():
        ln = e["narration"]["lines"][int(n) - 1]
        o = ln.get("caption") or ln["text"]
        if o.replace(" ", "").replace("、", "") != t.replace("\n", "").replace("、", ""):
            raise Stop(f"br の {n} 行目の字が、字幕「{o}」と違う（改行のほかは変えない）")
        ln["caption"] = t
    B.write_json(f, e)


def make_edit(w, k, j, log):
    """見積りまで。(指示書の道, 秒などの1行, 長さ不足)"""
    vo, own = voices(w, k, j, log)
    fast, _ = prep(w, k, j["rows"], {}, True, log)
    D = write_spec(w, k, j, vo, own)
    f = D / f"edit_{k}.json"
    build_edit(w, k, D, fast, log)
    need = needs(B.read_json(f))
    index, short = prep(w, k, j["rows"], need, False, log)
    info = build_edit(w, k, D, index, log)
    captions(f, j.get("br"))
    return f, info, short


def frames(mp4, times, size):
    """その秒のコマを PIL の絵で"""
    import io

    from PIL import Image

    def one(t):
        b = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", str(mp4), "-frames:v", "1", "-vf", f"scale={size[0]}:{size[1]}",
                            "-f", "image2pipe", "-c:v", "mjpeg", "-q:v", "3", "-"], capture_output=True).stdout
        return Image.open(io.BytesIO(b)).convert("RGB") if b else Image.new("RGB", size)
    with ThreadPoolExecutor(4) as ex:
        return list(ex.map(one, times))


def sheets(w, k, mp4, edit, step):
    """一覧の画（1枚。まとめ役が見る）と、読み手に渡す1組（字の台本 .txt と、0.5秒おきの画 _1.jpg・_2.jpg）"""
    from PIL import Image, ImageDraw
    d, rows, t = w.d / "draft", {}, 0.0
    for c in edit["cuts"]:
        n = (c["out"] - c["in"]) / 30
        rows.setdefault(c["row"], []).append((t, t + n, c["shows"]))
        t += n
    spec = B.read_json(edit["meta"]["spec"])
    o = ["題の札: " + spec["title_card"].replace("\n", " / ")]
    for i, r in enumerate(spec["rows"]):
        cs = rows[i]
        o.append(f"{i + 1}. {cs[0][0]:.1f}〜{cs[-1][1]:.1f}秒 {'（本人の声）' if r.get('voice_src') else ''}{r['line']}  ／画: "
                 + " → ".join(f"{a:.1f}秒 {s}" for a, _, s in cs))
    (d / f"{k}.txt").write_text("\n".join(o) + "\n", encoding="utf-8")

    def tile(out, times, size, cols):
        im = Image.new("RGB", (size[0] * cols, (size[1] + 13) * -(-len(times) // cols)))
        for i, (s, m) in enumerate(zip(times, frames(mp4, times, size))):
            x, y = i % cols * size[0], i // cols * (size[1] + 13)
            im.paste(m, (x, y + 13))
            ImageDraw.Draw(im).text((x + 3, y), f"{s:.1f}s", fill="yellow")
        im.save(out, quality=86)
    half = [.1 + .5 * i for i in range(int(t * 2))]
    for i, part in enumerate((half[:56], half[56:]), 1):
        if part:
            tile(d / f"{k}_{i}.jpg", part, (190, 338), 10)
    tile(d / f"{k}_sheet.jpg", [.35 + i * step for i in range(int(t / step))], (200, 356), 13)
    return d / f"{k}_sheet.jpg"


def draft(w, k, est=False, step=1.0):
    """1本。画面に出す行（2行まで）と、終了コードを返す"""
    log, j = w.log(f"draft_{k}"), w.load(k)
    with B.Lock(w.d, [k], busy=f"{k} はもう走っている"), B.Lock(w.d, ["slot0", "slot1"], wait=True):
        log.write_text("")
        ng = wk_check.problems(k, j, w.d)
        seen = len(ng)
        edit, info, short = make_edit(w, k, j, log)
        ng = [f"check {x}" for x in ng] + [f"長さ不足 {x}" for x in short]
        rc, out = run(B.py(B.SHORTS / "qa/precut.py", edit), log)
        ng += ["precut " + B.last_line(out)] if rc else []
        rc, out = run(B.py(B.SHORTS / "script/lint.py", edit.parent / "script.txt", "--spec", edit.parent / "spec.json"), log)
        hit = list(dict.fromkeys(x.split()[2] for x in out.splitlines() if x.startswith("✕ ") and len(x.split()) > 2))
        # 題の決まり（T-）は当てない。題はあやとが一覧で承認した字で、変えられない。3案を並べていた頃の決まりなので、1案の週では必ず赤くなる
        hit = [x for x in hit if not x.startswith("T-")] if rc == 1 else hit
        if rc == 2 or hit:   # 2 は原稿が読めない。当てずに通ったことにしない
            ng.append("lint " + (",".join(hit) or B.last_line(out)))
        head = f"{k} {info['seconds']:.1f}秒・{info['cuts']}カット・{info['chars']}字"
        ok = "見積りだけ"
        st = {"at": B.now(), "plan": B.sha_obj(j), "edit": B.edition(edit), "seconds": info["seconds"], "est": est, "ng": len(ng)}
        if not est:
            d = w.d / "draft"
            d.mkdir(exist_ok=True)
            mp4 = d / f"{k}.mp4"
            must(B.py(B.SHORTS / "render/render.py", edit, "--out", mp4, "--draft"), log, "下書きの書き出し",
                 env={"SHORTS_FOOTAGE_DIR": str(w.d / "foot/footage")})
            qj = d / f"{k}.qa.json"
            qj.unlink(missing_ok=True)   # 前の回の結果を読まない
            _, out = run(B.py(B.SHORTS / "qa/check.py", mp4, d / f"{k}.work", "--draft", "--json", qj, "--md", d / f"{k}.qa.md"), log)
            if not qj.exists():
                raise Stop(f"検査が落ちた: {B.last_line(out)}", log)
            cs = B.read_json(qj)["checks"]
            bad = [c for c in cs if c["status"] == "fail"]
            ok = f"検査 {sum(c['status'] == 'pass' for c in cs)}/{len(cs)}"
            ng = [f"{c['id']} {c['summary']}" for c in bad] + ng
            st.update(ng=len(ng), sheet=str(sheets(w, k, mp4, B.read_json(edit), step)))
        w.touch(k, draft=st, check={"plan": st["plan"], "ng": seen})
        with open(log, "a", encoding="utf-8") as f:
            f.write("✕ の一覧:\n" + "\n".join(ng) + "\n")
        room = max(30, (B.SCREEN.chars - len(head) - len(ok) - 40) // max(1, len(ng)) - 3)
        L = [f"{'✕' if ng else '○'} {head} {ok}" + (f" ✕{len(ng)}: " + " / ".join(x[:room] for x in ng) if ng else "")]
        L.append(f"   画 {st.get('sheet') or '（書き出していない）'}  ログ {log}")
        return L, 1 if ng else 0


def drafts(w, ks, est, step):
    def one(k):
        try:
            L, rc = draft(w, k, est, step)
        except Stop as e:
            L, rc = [f"✕ {k} {e}", f"   ログ {e.log or w.log(f'draft_{k}')}"], 1
        except Exception as e:   # 1本の思わぬ落ちで、もう1本の結果を捨てない
            import traceback
            with open(w.log(f"draft_{k}"), "a", encoding="utf-8") as f:
                f.write(traceback.format_exc())
            L, rc = [f"✕ {k} {type(e).__name__}: {e}", f"   ログ {w.log(f'draft_{k}')}"], 1
        B.say("\n".join(L))
        return rc
    with ThreadPoolExecutor(2) as ex:   # 4コアの箱で、並べて回すのは2本まで
        return max(ex.map(one, ks))
