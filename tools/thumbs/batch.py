#!/usr/bin/env python3
"""アーカイブのサムネイルを、まとめて安く作る。AI が要るのは「言葉と画を選ぶ」と「1回見る」だけで、ほかは全部ここ。

    python3 tools/thumbs/batch.py queue                       # 対象の一覧（queue.json）を作り直す
    python3 tools/thumbs/batch.py next -n 15                  # 次の15本の動画ID
    python3 tools/thumbs/batch.py menu <ID…> --work W         # 先に出来事を決めるための表（menu.md。文字だけ）→ 担当が shots.json を書く
    python3 tools/thumbs/batch.py frames <ID…> --work W       # （--shots shots.json で、決めた出来事の時刻だけを撮る） Actions を起こして配信の静止画を取り、封をしたまま持ち帰って開く（終わるまで待つ）
    python3 tools/thumbs/batch.py brief <ID…> --work W        # 写真を足し、表（brief.md）と番号つきの一覧（sheet*.jpg）を作る
    python3 tools/thumbs/batch.py look <ID:f3…> --work W      # 迷った画だけ大きく
    python3 tools/thumbs/batch.py compose cards.json --work W # カードから組んで測り、採点用の1枚（judge.jpg。100点の3枚も混ぜる）を作る
    python3 tools/thumbs/batch.py before <ID…> --work W       # 替える前の絵を before/ に控える（コメントの帯などを塗りつぶす）
    python3 tools/thumbs/batch.py accept <ID…> --work W       # 合格した絵を set/ に置き、一覧に印を付ける
    python3 tools/thumbs/batch.py skip <ID…> --why 理由        # 作らないと決めた回（next に出なくなる）

W はリポジトリの外。担当を並べるときは brief / compose / accept に --name <担当> を付ける（W/<担当>/ に分かれる）。
YouTube を替えるのは `archive_thumb.yml` だけ（ここは替えない）。手順は `.claude/skills/archive-thumbs/SKILL.md`。
要るもの: pip install -r tools/thumbs/requirements.txt
"""
import argparse, base64, io, json, os, random, re, shutil, subprocess, sys, tempfile, time, urllib.error, urllib.request, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
os.environ.setdefault("OPENCV_LOG_LEVEL", "ERROR")
import listing, scenes  # noqa: E402

REPO, FLOW = "Ayato-kosaka/live-streaming", "thumbs_batch.yml"
PERFECT = ["vZ2O8pabk1g", "2EKBYEnv850", "9Uafe7wiY0Y"]


def queue(): return json.loads((HERE / "queue.json").read_text(encoding="utf-8"))


def pick(ids):
    q = {x["id"]: x for x in queue()["items"]}; lost = [i for i in ids if i not in q]
    if lost: sys.exit(f"一覧に無い: {' '.join(lost)}")
    return [q[i] for i in dict.fromkeys(ids)]


def outside(w):
    p = Path(w).resolve()
    if p == ROOT or ROOT in p.parents and not os.environ.get("GITHUB_ACTIONS"): sys.exit("--work はリポジトリの外に（公開の場所に静止画を混ぜない）")
    p.mkdir(parents=True, exist_ok=True); return p


def gh(*a, **k): return subprocess.run(["gh", "api", *a], check=True, capture_output=True, **k).stdout


def aim(p):
    """shots.json → {動画ID: 1本ぶん}"""
    return {c["id"]: c for c in json.loads(Path(p).read_text())} if p else {}


def dispatch(ids, W, ref, shots=None, lane="", after=""):
    """Actions で取り、封を開ける。秘密鍵は W の外に出ない"""
    import seal_io
    key = W / "key.pem"
    if not key.exists(): seal_io.newkey(key)
    tag = lane or os.urandom(4).hex()
    gh("-X", "POST", f"repos/{REPO}/actions/workflows/{FLOW}/dispatches", "-f", f"ref={ref}", "-f", "inputs[stage]=frames", "-f", f"inputs[videos]={' '.join(ids)}",
       "-f", f"inputs[pubkey]={base64.b64encode(seal_io.public(key)).decode()}", "-f", f"inputs[tag]={tag}", *(["-f", f"inputs[lane]={lane}", "-f", f"inputs[after]={after}"] if lane else []),
       # 公開のログに出るので、渡すのは時刻だけ（出来事の言葉は手元に残す）
       *(["-f", "inputs[cards]=" + base64.b64encode(json.dumps({i: [{"t": s["t"]} for s in c["shots"]] for i, c in shots.items() if i in ids and c.get("shots")}).encode()).decode()] if shots else []))
    print("起こした", tag, flush=True); run = None
    for _ in range(720 if lane else 240):  # 取り込みの枠が空くのを待つぶんも込みで4時間
        time.sleep(20 if lane else 60)
        try:
            runs = json.loads(gh(f"repos/{REPO}/actions/workflows/{FLOW}/runs?per_page=50"))["workflow_runs"]
        except (subprocess.CalledProcessError, ValueError, KeyError): continue  # GitHub がたまに途中で切れた返事を返す
        run = next((r for r in runs if tag in r["display_title"]), None)
        if run and run["status"] == "completed": break
    else: sys.exit("4時間待っても終わらない")
    arts = json.loads(gh(f"repos/{REPO}/actions/runs/{run['id']}/artifacts"))["artifacts"]
    if not arts: sys.exit(f"成果物が無い（{run['conclusion']} {run['html_url']}）")
    d = W / f"_pull_{tag}"; shutil.rmtree(d, ignore_errors=True); zipfile.ZipFile(io.BytesIO(gh(f"repos/{REPO}/actions/artifacts/{arts[0]['id']}/zip"))).extractall(d)
    seal_io.unseal(d, key, W); shutil.rmtree(d); print(f"{run['conclusion']}: 開いた → {W}")


def before(items, W):
    """替える前の絵。縦の配信の画がそのまま出ているものは、コメントの帯・配信ソフトの印・貯金箱の段をつぶしてから置く"""
    from PIL import Image
    import frames
    done = []
    for x in items:
        p = HERE / "before" / f"{x['id']}.jpg"
        if p.exists(): continue
        for q in ("maxresdefault", "hqdefault"):
            try: im = Image.open(io.BytesIO(urllib.request.urlopen(f"https://i.ytimg.com/vi/{x['id']}/{q}.jpg", timeout=30).read())).convert("RGB"); break
            except urllib.error.HTTPError: im = None
        if im is None: print(x["id"], "いまの絵が取れない"); continue
        if q == "hqdefault": im = im.crop((0, 45, 480, 315))
        im = im.resize((1280, 720), Image.LANCZOS)
        if listing.is_screen(im):
            def mosaic(b): s = im.crop(b); im.paste(s.resize((3, 2), Image.BOX).resize(s.size, Image.BICUBIC), b[:2])
            # 帯の検出が外れても名前が残らないように、帯の出る高さと下の段は必ずつぶす。うしろのぼけた写しも同じ高さ
            fs = [f[0] for f in frames.faces(frames.bgr_of(im), .1)]; top = min([f[1] for f in fs] + [205]); mosaic((0, 20, 1280, max(60, min(205, top)))); mosaic((0, 470, 1280, 720))
        im.save(p, quality=88); done.append(p)
    if done:
        import make
        make.sheet(done, W / "before.jpg", 256, 5); print("↑ 名前・投げ銭・コメントが残っていないかを目で見る。残っていたら: before --mask ID x0,y0,x1,y1")


def slot(n=None):
    """組むのは同時に n 本まで（1本 2.7GB まで使う。2027-01-02 に4コアの箱で25本が重なった）。握ったファイルは終われば離れる"""
    import fcntl
    n = n or max(1, min(5, os.cpu_count() or 1)); d = Path(tempfile.gettempdir()) / "ayato-thumbs-slot"; d.mkdir(exist_ok=True)
    while True:
        for k in range(n):
            f = open(d / str(k), "w")
            try: fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB); return f
            except OSError: f.close()
        time.sleep(1)


def compose(path, W, O):
    held = slot()  # noqa: F841（離すまで持つ）
    import card, frames, make
    cards = json.loads(Path(path).read_text()); cards = cards if isinstance(cards, list) else cards["cards"]; [print(c["id"], "－ 作らない:", c["skip"]) for c in cards if c.get("skip")]; cards = [c for c in cards if not c.get("skip")]; out = O / "out"
    see = lambda p: [(f, frames.is_me(v)) for f, v in frames.faces(frames.bgr(p), .12)]
    res = card.compose(cards, W, out, see); (O / "check.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
    for r in res: print(r["id"], "○" if not r["bad"] else "✕ " + " / ".join(r["bad"]), ("（見る: " + " / ".join(r["see"]) + "）") if r["see"] else "")
    good = [r["id"] for r in res if (out / f"{r['id']}.jpg").exists() and not any("組めない" in b for b in r["bad"])]
    if good: judge(good, out, O, make)


def judge(ids, out, W, make):
    """採点用の1枚。100点の3枚を混ぜて番号だけを振る（どれが混ぜたものかは judge_key.json にだけ）"""
    from PIL import Image, ImageDraw
    import frames
    f = [(i, out / f"{i}.jpg") for i in ids] + [(i, HERE / "set" / f"{i}.jpg") for i in PERFECT if i not in ids]
    random.Random("".join(ids)).shuffle(f); w, h, cols = 384, 216, 4; c = Image.new("RGB", (cols * (w + 8) + 8, -(-len(f) // cols) * (h + 8) + 8), "#0f0f0f"); d = ImageDraw.Draw(c)
    for n, (i, p) in enumerate(f):
        x, y = 8 + n % cols * (w + 8), 8 + n // cols * (h + 8); c.paste(Image.open(p).convert("RGB").resize((w, h), Image.LANCZOS), (x, y))
        d.rectangle((x + w - 42, y, x + w, y + 30), fill="#000"); d.text((x + w - 36, y + 1), str(n + 1), font=frames.font(22), fill="#fff")
    c.save(W / "judge.jpg", quality=90); (W / "judge_key.json").write_text(json.dumps({n + 1: i for n, (i, _) in enumerate(f)})); print(W / "judge.jpg")


def accept(ids, O):
    chk = {r["id"]: r for r in json.loads((O / "check.json").read_text())}; q = queue()
    for i in ids:
        if chk.get(i, {"bad": ["測っていない"]})["bad"]: sys.exit(f"{i}: 検査に残りがある {chk.get(i)}")
        if not (HERE / "before" / f"{i}.jpg").exists(): sys.exit(f"{i}: before/ が無い")
        shutil.copy(O / "out" / f"{i}.jpg", HERE / "set" / f"{i}.jpg"); shutil.copy(O / "spec" / f"{i}.json", HERE / "spec" / f"{i}.json")
    for x in q["items"]: x["done"] = x["done"] or x["id"] in ids
    [x.pop("skip", None) for x in q["items"] if x["id"] in ids]  # 一度見送った回が、作り直しで届いたとき
    (HERE / "queue.json").write_text(listing.dump(q), encoding="utf-8"); print(f"{len(ids)} 本を set/ に置いた。残り {sum(not x['done'] and not x.get('skip') for x in q['items'])} 本")


def main():
    a = argparse.ArgumentParser(formatter_class=argparse.RawDescriptionHelpFormatter, description=__doc__); a.add_argument("cmd", choices="queue next menu frames urls grab brief look compose before accept skip".split()); a.add_argument("ids", nargs="*")
    a.add_argument("--work", default=str(Path(tempfile.gettempdir()) / "thumbs")); a.add_argument("--name", default="", help="担当の名前。表・一覧・出来た絵を W/<名前>/ に分ける"); a.add_argument("-n", type=int, default=15); a.add_argument("--since"); a.add_argument("--least", type=int, default=700)
    a.add_argument("--ref", default="master"); a.add_argument("--lane", default="", help="frames を並べて起こす列の印（8字の16進。1台で4本ずつ同時に撮る）"); a.add_argument("--after", default="", help="前の列の印。その列が Cookie を使い終わるまで待つ"); a.add_argument("--why", default="場面が弱い"); a.add_argument("--shots", default="", help="先に決めた出来事（shots.json）"); a.add_argument("--src", help="grab の確かめ用の mp4"); a.add_argument("--mask", nargs=2, metavar=("ID", "x0,y0,x1,y1"))
    # 「-」で始まる動画ID を、指定と読み違えない（空白が入った語は位置の引数になる）
    o = a.parse_args([" " + v if re.fullmatch(r"-[\w-]{10}(:[fp]\d+)?", v) else v for v in sys.argv[1:]]); ids = [i for s in o.ids for i in s.split()]
    if o.cmd == "queue":
        q = listing.make(o.since, o.least); I = q["items"]; print(f"{len(I)} 本（300日 {sum(x['why'] == '300日' for x in I)}・再生数 {sum(x['why'] == '再生数' for x in I)}・済み {sum(x['done'] for x in I)}） 外した {q['skip']}"); return
    if o.cmd == "next": print(" ".join(x["id"] for x in [x for x in queue()["items"] if not x["done"] and not x.get("skip")][:o.n])); return
    if o.cmd == "skip":
        q = queue(); [x.update(skip=o.why) for x in q["items"] if x["id"] in ids]; (HERE / "queue.json").write_text(listing.dump(q), encoding="utf-8"); return
    W = outside(o.work)
    O = W / o.name if o.name else W; O.mkdir(exist_ok=True)
    if o.cmd == "menu":
        import frames
        I = pick(ids); s = frames.shelf(I); t = "\n\n".join(scenes.menu(x, [p["desc"] for p in s[x["id"]]]) for x in I); (O / "menu.md").write_text(t + "\n"); print(O / "menu.md", f"{len(t) // len(I)} 字／本")
    elif o.cmd == "frames": dispatch([x["id"] for x in pick(ids)], W, o.ref, aim(o.shots), o.lane, o.after)
    elif o.cmd == "urls": import frames; frames.urls(pick(ids), os.environ["URLS"])
    elif o.cmd == "grab":
        import frames
        S = json.loads(base64.b64decode(os.environ.get("SHOTS") or "e30=")); bad = frames.grab_many(pick(ids), W, S, json.loads(Path(os.environ["URLS"]).read_text())) if os.environ.get("LANE") else frames.grab(pick(ids), W, src=o.src, shots=S)
        if bad: print("取り切れなかった:", " ".join(bad)); sys.exit(1 if len(bad) == len(ids) else 0)
    elif o.cmd == "brief":
        import frames
        I = pick(ids); A = aim(o.shots); frames.photos(I, W, want={i: c.get("photos", []) for i, c in A.items()}); t = "\n\n".join(scenes.brief(x, frames.load(x, W), 600 if x["id"] not in A else 1200, A.get(x["id"], {}).get("shots")) for x in I); (O / "brief.md").write_text(t + "\n"); print(O / "brief.md", f"{len(t) // len(I)} 字／本")
        for p in frames.sheets(I, W, O): print(p)
    elif o.cmd == "look":
        import frames
        print(frames.look(ids, W, O / "look.jpg"))
    elif o.cmd == "compose": compose(o.ids[0], W, O)
    elif o.cmd == "before":
        if o.mask:
            from PIL import Image
            p = HERE / "before" / f"{o.mask[0]}.jpg"; b = [int(v) for v in o.mask[1].split(",")]; im = Image.open(p); s = im.crop(b); im.paste(s.resize((3, 2), Image.BOX).resize(s.size, Image.BICUBIC), b[:2]); im.save(p, quality=88)
        else: before(pick(ids), W)
    elif o.cmd == "accept": accept(ids, O)


if __name__ == "__main__": main()
