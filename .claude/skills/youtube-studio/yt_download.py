#!/usr/bin/env python3
"""配信から要る区間だけを、YouTube Studio の公式の「ダウンロード」で取り出す（EC2 の上で動く）。

    python3 yt_download.py <区間の表.json> [置き場]     # 表は {"動画ID": [[始めの秒, 終わりの秒], …]}

取り込み（shorts_ingest.yml）が「ボット確認」で断られているときの、映像の道（2026-12-27）。持ち主が自分の動画を
保存する機能なので断られない。720×1280・音つきで、置き場に <動画ID>_<番号>.mp4 ができる（在るものは飛ばす）。

- 画面は押さない。「オプション」の中で「ダウンロード」のすぐ下が「削除」なので、開いたメニューからリンク先だけを読む
- 保存先の URL をブラウザの外から取ると 403。ブラウザに保存させる（ログインの情報を外へ持ち出さない）
- EC2 の空きは3GBほど。届いた途中のファイルから切り、読み終えた前のほうは場所を返し、要る分がそろったら保存を止めて消す
"""
import sys, json, signal, time, os, subprocess, shutil, glob
sys.path.insert(0, "/home/ubuntu/cdp")
from yt_studio import *
from yt_studio import _browser, _bcall, _port
OUT = sys.argv[2] if len(sys.argv) > 2 else "/home/ubuntu/yt_download"; DL = OUT + "/dl"; os.makedirs(DL, exist_ok=True); os.chmod(DL, 0o777)   # 道具は root、Chrome は ubuntu で動く
KEEP = 700e6   # 箱に必ず残す空き

def free(): return shutil.disk_usage("/").free
def clean():
    for f in glob.glob(DL + "/*"): os.remove(f)

def link(t, vid):
    t.go(url_of(f"video/{vid}/edit"), wait=9)
    if t.js("location.pathname") != f"/video/{vid}/edit": return ""
    t.js("""document.querySelector('#overflow-menu-button')?.click()""")
    for _ in range(12):
        time.sleep(1)
        h = t.js("""[...document.querySelectorAll('a')].map(a=>a.href).find(h=>h.includes('/download_my_video?v='))||''""")
        if h: return h if f"v={vid}" in h else ""
    return ""

def cut(src, vid, i, a, d):
    o = f"{OUT}/{vid}_{i}.mp4"
    if os.path.exists(o): return True
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(a), "-i", src, "-t", str(d), "-c", "copy", "-avoid_negative_ts", "make_zero", o + ".part.mp4"], capture_output=True, text=True, timeout=200)
    p = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", o + ".part.mp4"], capture_output=True, text=True).stdout.strip()
    if p and p != "N/A" and float(p) > d - 4: os.rename(o + ".part.mp4", o); return True
    if os.path.exists(o + ".part.mp4"): os.remove(o + ".part.mp4")
    return False

def one(t, vid, rs):
    """1本。保存を始め、要る区間が切れたら止める。どう終わっても、保存しかけの物は消す"""
    clean(); href = link(t, vid)
    if not href: return "リンクが無い"
    b = _browser(_port(NAME)); b.settimeout(20)
    _bcall(b, "Browser.setDownloadBehavior", behavior="allowAndName", downloadPath=DL, eventsEnabled=True)
    tid = _bcall(b, "Target.createTarget", url=href)["targetId"]
    guid = None; total = got = 0; state = ""; t0 = time.time(); last = 0; done = set(); dur = None; punched = 0
    try:
        while time.time() - t0 < 1500:
            try: m = json.loads(b.recv())
            except Exception:
                if not guid and time.time() - t0 > 60: return "始まらない"
                continue
            p = m.get("params", {})
            if m.get("method") == "Browser.downloadWillBegin": guid = p["guid"]
            if m.get("method") != "Browser.downloadProgress" or p.get("guid") != guid: continue
            total, got, state = p["totalBytes"], p["receivedBytes"], p["state"]
            if not last: print(vid, f"全体 {total/1e6:.0f}MB  空き {free()/1e6:.0f}MB", flush=True); last = time.time()
            if state == "completed": break
            if state == "canceled": return f"途中で切れた {got/1e6:.0f}MB"
            if time.time() - last < 8: continue
            last = time.time()
            src = next(iter(glob.glob(f"{DL}/{guid}*")), None)
            if not src: continue
            # 途中まで届いたファイルから切る（頭に目次が在る形なら読める）。時間の割合で見当をつけ、早すぎれば cut が断る
            if dur is None:
                q = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], capture_output=True, text=True).stdout.strip()
                dur = float(q) if q and q != "N/A" else None
                if dur: print(vid, f"長さ {dur/60:.0f}分", flush=True)
            if dur and total:
                for i, (a, z) in enumerate(rs):
                    if i not in done and got > total * min(1, (z + 90) / dur * 1.03) and cut(src, vid, i, a, z - a): done.add(i)
                if len(done) == len(rs): state = "要る分だけ"; break
                # 要る区間より前の、もう読まない部分の置き場を返す（目次は頭の 40MB に収まる）
                nxt = min(rs[i][0] for i in range(len(rs)) if i not in done)
                hole = int(min(got, total * max(0, (nxt - 120) / dur) * 0.93) - 40e6)
                if hole > punched + 100e6: subprocess.run(["fallocate", "--punch-hole", "-o", str(int(40e6)), "-l", str(hole), src]); punched = hole
            if free() < KEEP: state = "空きが足りない"; break
        src = next(iter(glob.glob(f"{DL}/{guid}*")), None)
        if not src: return "ファイルが無い"
        for i, (a, z) in enumerate(rs):
            if i not in done and cut(src, vid, i, a, z - a): done.add(i)
        return f"{len(done)}/{len(rs)} {state} {got/1e6:.0f}MB {time.time()-t0:.0f}秒"
    finally:
        for m_, a_ in (("Browser.cancelDownload", {"guid": guid or "x"}), ("Target.closeTarget", {"targetId": tid})):
            try: _bcall(b, m_, **a_)
            except Exception: pass
        b.close(); time.sleep(1); clean()

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    # 止められても finally を通し、Chrome の保存を取り消す。残すと裏で保存が続き、箱の空きを食いつぶす（2026-12-27）
    signal.signal(signal.SIGTERM, lambda *_: sys.exit("止めた"))
    jobs = json.load(open(sys.argv[1])); t = studio(url_of("videos/live"), wait=6)
    for vid, rs in jobs.items():
        if all(os.path.exists(f"{OUT}/{vid}_{i}.mp4") for i in range(len(rs))): print(vid, "済", flush=True); continue
        try: print(vid, one(t, vid, rs), flush=True)
        except Exception as e: print(vid, "×", repr(e)[:160], flush=True); clean()
    print("おわり", flush=True)
