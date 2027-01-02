#!/usr/bin/env python3
"""サムネイルを、12本ずつの組で何十組も並べて作るときの裏方。手順は `.claude/skills/archive-thumbs/SKILL.md` 8章。

    M="/tmp/tv/bin/python tools/thumbs/mass.py"; X=<リポジトリの外の置き場>
    $M split --work X -n 120 --stop 12:10   # 残りを12本ずつの組に分け、出来事の表を作る（stop は UTC。過ぎたら新しく始めない）
    $M pump --work X                        # 裏で流す。出来事の決まった組から撮影を起こし、持ち帰って表を作り ready を置く
    $M wait|compose|tally|final <組> …      # 担当が打つ（.claude/workflows/archive-thumbs.js の依頼文の中）
    $M status --work X                      # 進みを数だけで
    $M collect --work X                     # 合格を set/ に置き、終わった組の残りを見送りにする（何度打ってもよい）
"""
import argparse, json, os, shutil, subprocess, sys, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent; ROOT = HERE.parent.parent; sys.path.insert(0, str(HERE))
PERFECT = {"vZ2O8pabk1g", "2EKBYEnv850", "9Uafe7wiY0Y"}  # 採点に混ぜる見本（batch.py の judge と同じ3枚）
now = lambda: time.strftime("%H:%M", time.gmtime())
J = lambda p, d=None: json.loads(Path(p).read_text()) if Path(p).exists() else d


def say(*a): print(now(), *a, flush=True)


def bat(*a, t=3600):
    p = subprocess.run([sys.executable, str(HERE / "batch.py"), *a], cwd=ROOT, capture_output=True, text=True, timeout=t); return p.returncode, p.stdout, p.stderr


def split(ids, size=12): return {f"b{n + 1:02d}": ids[i:i + size] for n, i in enumerate(range(0, len(ids), size))}


def late(X): return now() >= J(X / "run.json")["stop"]


def pump(X):
    """撮影は組ごとに1台。Cookie を使う段だけ、前の組が済むのを待つ（turn.py）"""
    B = J(X / "batches.json"); ref = J(X / "run.json")["ref"]; one = threading.Semaphore(3); last = ""; done = set(); T = []

    def work(b, ids, lane, after):
        s = str(X / b / "shots.json"); tries = 0
        c, o, e = bat("frames", *ids, "--work", str(X), "--shots", s, "--ref", ref, "--lane", lane, "--after", after); have = [i for i in ids if (X / i).is_dir()]; say(b, f"撮影 {len(have)}/{len(ids)}", (o + e)[-120:].replace("\n", " ") if c else "")
        if have:
            with one: c, o, e = bat("brief", *have, "--work", str(X), "--name", b, "--shots", s)
            if c: say(b, "✕ 表", e[-200:])
        (X / b / "ready").write_text(f"材料のある回 {len(have)}本: {' '.join(have)}")
    while len(done) < len(B) and not late(X):
        for b in sorted(set(B) - done):
            f = X / b / "shots.json"
            if not f.exists() or time.time() - f.stat().st_mtime < 8: continue  # 書いている途中を読まない
            try: S = {c["id"]: c for c in J(f)}
            except (ValueError, KeyError, TypeError): continue
            ids = [i for i in B[b] if not S.get(i, {}).get("skip")]; done.add(b)
            if not ids: (X / b / "ready").write_text("材料のある回 0本"); continue
            lane = os.urandom(4).hex(); T.append(threading.Thread(target=work, args=(b, ids, lane, last))); T[-1].start(); say(b, "起こす", len(ids), lane); last = lane; time.sleep(6)
        time.sleep(5)
    say("起こすのはここまで", len(done), "組"); [t.join() for t in T]


def score(X, b, new=None):
    """2人ぶんの採点 [[{sheet,n,score,note}…],[…]] を動画ID に戻して残し、2人とも90点以上だけを合格にする"""
    B = J(X / "batches.json"); f = X / b / "scores.json"; S = J(f, {}); best = {}
    for who, L in enumerate(new or []):
        for r in L:
            i = J(X / f"{b}-{r['sheet']}" / "judge_key.json", {}).get(str(r["n"]))
            if i: S.setdefault(f"{b}-{r['sheet']}", {}).setdefault(i, {})[str(who)] = [r["score"], r.get("note", "")]
    f.write_text(json.dumps(S, ensure_ascii=False, indent=0))
    for d, A in S.items():
        bad = {r["id"]: r["bad"] for r in J(X / d / "check.json", [])}; m = [v[0] for i, a in A.items() if i in PERFECT for v in a.values()]; print(f"{d}: 見本の平均 {sum(m) / max(len(m), 1):.0f}")
        for i, a in A.items():
            if i in PERFECT or i not in bad: continue
            lo = min(v[0] for v in a.values()) if len(a) == 2 else 0; lo = min(lo, 60) if bad[i] else lo
            if i not in best or lo > best[i][0]: best[i] = [lo, d, " ／ ".join(v[1] for v in a.values())]
    ok = {i: v[1] for i, v in best.items() if v[0] >= 90}; (X / b / "pass.json").write_text(json.dumps(ok))
    print("合格（2人とも90点以上）:", " ".join(f"{i}({d})" for i, d in ok.items()) or "なし"); print("届かない:")
    for i, v in sorted(best.items(), key=lambda q: -q[1][0]):
        if i not in ok: print(" ", i, v[0], v[1], v[2])
    print("カードが無い:", " ".join(i for i in B[b] if i not in best)); return ok


def why(i, f, S, sh, X):
    sc = [min(v[0] for v in A[i].values()) for A in S.values() if len(A.get(i, {})) == 2]
    return ("最後の確かめで落とした" if i in f["ng"] else f"採点2人の低い方が最高{max(sc)}点で90点に届かず" if sc else "出来事が画にならない" if sh.get(i, {}).get("skip")
            else "" if not (X / i).is_dir() else "言葉の物がはっきり写った画が無い")


def collect(X, day):
    B = J(X / "batches.json"); q = {x["id"]: x for x in J(HERE / "queue.json")["items"]}; by, no, fin = {}, {}, set()
    for b, ids in B.items():
        f = J(X / b / "final.json")
        if not f: continue
        fin |= set(ids); S = J(X / b / "scores.json", {}); sh = {c["id"]: c for c in J(X / b / "shots.json", [])}
        for i, d in f["ok"].items():
            if i in q and not q[i]["done"]: by.setdefault(d, []).append(i)
        for i in ids:
            if i not in f["ok"] and not q[i]["done"] and not q[i].get("skip"): no.setdefault(why(i, f, S, sh, X), []).append(i)
    for d, ids in by.items():
        for i in ids:
            c, o, e = bat("accept", i, "--work", str(X), "--name", d)
            if c: print("✕", i, e.strip()[-200:])
    for w, ids in no.items():
        if w: bat("skip", *ids, "--why", f"{w}（{day}）"); print("見送り", len(ids), w)
        else: print("映像が読めなかった（見送りにせず残す）", *ids)
    q = {x["id"]: x for x in J(HERE / "queue.json")["items"]}; (X / "_before").mkdir(exist_ok=True)
    for p in subprocess.run(["git", "ls-files", "-o", "--exclude-standard", "tools/thumbs/before"], cwd=ROOT, capture_output=True, text=True).stdout.split():
        if Path(p).stem in fin and not q[Path(p).stem]["done"]: shutil.move(ROOT / p, X / "_before" / Path(p).name)  # 替えない回の控えは公開の場所に置かない
    I = list(q.values()); print("済み", sum(x["done"] for x in I), "見送り", sum(bool(x.get("skip")) for x in I), "残り", sum(not x["done"] and not x.get("skip") for x in I))


def main():
    a = argparse.ArgumentParser(formatter_class=argparse.RawDescriptionHelpFormatter, description=__doc__); a.add_argument("cmd", choices="split pump wait compose tally final status collect".split()); a.add_argument("b", nargs="?"); a.add_argument("k", nargs="?")
    a.add_argument("--work", required=True); a.add_argument("-n", type=int, default=120); a.add_argument("--stop", default="24:00"); a.add_argument("--ref", default="master"); o = a.parse_args(); X = Path(o.work).resolve(); b = o.b
    if X.is_relative_to(ROOT): sys.exit("置き場はリポジトリの外に（静止画と鍵が入る）")
    if o.cmd == "split":
        ids = [x["id"] for x in J(HERE / "queue.json")["items"] if not x["done"] and not x.get("skip")][:o.n]; B = split(ids); X.mkdir(parents=True, exist_ok=True); (X / "batches.json").write_text(json.dumps(B)); (X / "run.json").write_text(json.dumps({"stop": o.stop, "ref": o.ref}))
        for k, v in B.items(): c, _, e = bat("menu", *v, "--work", str(X), "--name", k); c and print("✕", k, e[-200:])
        print(json.dumps(list(B)))
    elif o.cmd == "pump": pump(X)
    elif o.cmd == "wait":
        t = time.time()
        while time.time() - t < 540:
            if (X / b / "ready").exists(): print("READY", now(), "UTC", (X / b / "ready").read_text()); return
            if late(X): print("時間切れ。作らずに終わる", now()); return
            time.sleep(10)
        print("まだ。もう一度同じコマンドを打つ", now())
    elif o.cmd == "compose":
        c, t, e = bat("compose", str(X / f"{b}-{o.k}" / "cards.json"), "--work", str(X), "--name", f"{b}-{o.k}", t=600); print("\n".join(l for l in t.splitlines() if " KB" not in l)[-4000:], e[-800:], now())
    elif o.cmd == "tally": score(X, b, json.loads(sys.stdin.read()))
    elif o.cmd == "final": score(X, b)
    elif o.cmd == "collect": collect(X, time.strftime("%Y-%m-%d", time.gmtime()))
    else:
        D = [X / k for k in J(X / "batches.json")]; c = lambda f: sum((d / f).exists() for d in D)
        print(now(), f"組 {len(D)} 出来事 {c('shots.json')} 撮影 {c('ready')} 採点 {c('scores.json')} 最終 {c('final.json')} ／ 合格 {sum(len(J(d / 'pass.json', {})) for d in D)} 本・出せる {sum(len(J(d / 'final.json', {'ok': {}})['ok']) for d in D)} 本")


if __name__ == "__main__": main()
