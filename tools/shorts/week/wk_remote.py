"""外の箱で作る段: 声（EC2。`week.py voice`）と本番の書き出し（GitHub Actions。`week.py final`）。
どちらも、頼んだ印を先に残す。途中で切れて打ち直したら、頼み直さずに受け取りから続ける（声は作るたびにクレジットを使う）。"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import time

import wk_base as B
from wk_base import Stop, must, run, say

EC2 = B.py(B.ROOT / ".claude/skills/ec2-chrome/ec2.py")
EC2_HOME = "/home/ubuntu"   # EC2 の家。下の道は全部ここから組む（tools/sprites/rootcheck.mjs）
VOICE = f"{EC2_HOME}/voice"
GEN = """cat > {V}/{T}.sh <<'X'
cd {H}/cdp
B=$(python3 fish_web.py backup | python3 -c "import sys,json;print(json.load(sys.stdin)['backup'])")
python3 fish_web.py gen --model {model} --lines {V}/{T}-lines_in.json --out {V}/out/{T} --budget-credits {budget}
python3 fish_web.py restore --backup $B && rm -f $B
pkill -f cdp-fish || true
M=$(find {H} -maxdepth 4 -type d -name '*int8*' | head -1)
{V}/asr-venv/bin/python asr_check.py {V}/out/{T} {V}/out/{T}/asr.json --model "$M" --pack 26
tar czf {V}/{T}.tgz -C {V}/out {T}; echo ALL_DONE
X
nohup /usr/local/sbin/ec2-queue hold fish --who shorts-week --purpose 'voice {T}' -- bash {V}/{T}.sh > {V}/{T}.log 2>&1 &
sleep 1; echo ok
"""
POLL = """grep -q ALL_DONE {V}/{T}.log && echo STATE_DONE || {{ pgrep -f {T}.sh >/dev/null && echo STATE_RUNNING || echo STATE_GONE; }}
tail -c 300 {V}/{T}.log
"""


KIT = f"{EC2_HOME}/shorts/week_kit"   # 声のID と曲。リポジトリには置けず、手元の箱は週で消えるので、EC2 に1組だけ置く
KIT_FILES = {"kit.json": "kit.json", "pocket_csikos.mp3": "bgm/pocket_csikos.mp3"}


def init(w, save=False):
    """新しい箱の置き場に、声のID と曲をそろえる。--save は、いまの置き場の1組を EC2 へ置き直す"""
    log, have = w.log("init"), (w.d / KIT_FILES["pocket_csikos.mp3"]).is_file()
    ok = bool(re.fullmatch(r"[0-9a-f]{32}", w.config.get("voice_model") or ""))
    if save:
        if not (ok and have):
            raise Stop("置く物が揃っていない（config.json の voice_model と bgm/pocket_csikos.mp3）", code=2)
        B.write_json(w.d / "kit.json", {"voice_model": w.config["voice_model"]})
        must([*EC2, "start"], log, "EC2 の起動", timeout=900)
        must(B.py(B.SHORTS / "post/send.py", "put", *[y for n, p in KIT_FILES.items() for y in (w.d / p, f"{KIT}/{n}")]), log, "EC2 へ置く段", timeout=900)
        say("○ 声のID と曲を EC2 に置いた")
        return 0
    if ok and have:
        say("○ 声のID と曲は、もう在る")
        return 0
    must([*EC2, "start"], log, "EC2 の起動", timeout=900)
    got = w.d / "kit"
    must(B.py(B.SHORTS / "post/send.py", "get", got, *[f"{KIT}/{n}" for n in KIT_FILES]), log, "EC2 から取る段", timeout=900)
    B.write_json(w.d / "config.json", {**w.config, **B.read_json(got / "kit.json")})
    (w.d / "bgm").mkdir(exist_ok=True)
    shutil.copyfile(got / "pocket_csikos.mp3", w.d / KIT_FILES["pocket_csikos.mp3"])
    say("○ 声のID と曲を取った。次は status")
    return 0


def wanted(w, spec):
    """`y5` か `y5:3,7` → 作る行の並び（本人の声の行は飛ばす）"""
    k, _, only = spec.partition(":")
    only = {int(x) for x in only.split(",")} if only else None
    out = []
    for n, r in enumerate(w.load(k)["rows"], 1):
        if r.get("own") or (only and n not in only):
            continue
        t = f"[{r['emotion']}]{r['read']}"
        out.append(dict(key=f"{k}/{n:02d}", plan=k, n=n, caption=r["line"], emotion=r["emotion"], tts_text=t, bytes=len(t.encode())))
    if only and only - {x["n"] for x in out}:
        raise Stop(f"{k} の {sorted(only - {x['n'] for x in out})} 行目は、無いか本人の声の行", code=2)
    return k, out


def voice(w, specs, retake=False, budget=20000):
    got = [wanted(w, s) for s in specs]
    lines = [x for _, L in got for x in L]
    if not lines:
        raise Stop("作る行が無い", code=2)
    # 札は中身から決める。同じ行を打ち直しても、同じ札の続きになる（作り直すときだけ --retake で番を上げる）
    base = "wk" + re.sub(r"[^a-z0-9]", "", w.d.name.lower())[:12] + B.sha_obj(lines)[:8]
    n = len(list((w.d / "voice").glob(f"{base}*.req.json")))
    T = base + (f"r{n}" if retake and n else f"r{n - 1}" if n > 1 else "")
    log, out, raw = w.log(f"voice_{T}"), w.d / "voice" / T, w.d / "voice" / f"{T}_raw"
    req = w.d / "voice" / f"{T}.req.json"
    with B.Lock(w.d, [f"voice_{T}"], busy=f"声 {T} はもう走っている"):
        if not (out / "lines.json").exists():
            if not req.exists():
                model = os.environ.get("SHORTS_VOICE_MODEL") or w.config.get("voice_model")
                if not re.fullmatch(r"[0-9a-f]{32}", model or ""):
                    raise Stop(f"声のIDが無い。{w.d}/config.json に {{\"voice_model\": \"<32桁>\"}}（リポジトリには置かない）。先に week.py init", code=2)
                lin, sh = w.d / "voice" / f"{T}.lines.json", w.d / "voice" / f"{T}.sh"
                B.write_json(lin, lines)
                sh.write_text(GEN.format(H=EC2_HOME, V=VOICE, T=T, model=model, budget=budget), encoding="utf-8")
                must([*EC2, "start"], log, "EC2 の起動", timeout=900)
                must([*EC2, "put", lin, f"{VOICE}/{T}-lines_in.json"], log, "原稿を送る段")
                B.write_json(req, {"at": B.now(), "lines": [x["key"] for x in lines]})   # 頼む前に印を残す（二重に作らない）
                must([*EC2, "run", sh, "30"], log, "声を頼む段")
                time.sleep(20)
            poll = w.d / "voice" / f"{T}.poll.sh"
            poll.write_text(POLL.format(V=VOICE, T=T), encoding="utf-8")
            end = time.time() + 3 * 3600   # 列の順番待ちもある
            deaf = 0
            while True:
                _, o = run([*EC2, "run", poll, "40"], log, timeout=90)
                deaf = 0 if "STATE_" in o else deaf + 1
                if deaf >= 10:
                    raise Stop(f"EC2 が10回続けて返事をしない: {B.last_line(o)}（打ち直すと、待つところから続く）", log)
                if "STATE_DONE" in o:
                    break
                if "STATE_GONE" in o:
                    raise Stop(f"声の段が EC2 で終わっていない: {B.last_line(o)}（作り直すなら --retake）", log)
                if time.time() > end:
                    raise Stop("3時間待っても声が終わらない。打ち直すと、待つところから続く", log)
                time.sleep(15)
            raw.mkdir(parents=True, exist_ok=True)
            must([*EC2, "get", f"{VOICE}/{T}.tgz", raw / "v.tgz"], log, "声を受け取る段", timeout=1500)
            must(["tar", "xzf", raw / "v.tgz", "-C", raw], log, "声をほどく段")
            must(B.py(B.SHORTS / "voice/collect.py", "--lines", w.d / "voice" / f"{T}.lines.json", "--attempts", raw / T / "attempts.jsonl",
                      "--asr", raw / T / "asr.json", "--raw", raw / T, "--out", out), log, "声をそろえる段")
        made = B.read_json(out / "lines.json")
    for k, L in got:
        j = w.load(k)
        j["voices"] = [t for t in j.get("voices") or [] if t != T] + [T]   # あとの声が前の声を上書きする
        B.write_json(w.d / f"{k}.json", j)
        mine = [x for x in made if x["plan"] == k]
        bad = [x["n"] for x in mine if x.get("match") != "yes" or not x.get("wav")]
        w.touch(k, voice=T)
        say(f"{'✕' if bad or len(mine) < len(L) else '○'} {k} 声 {len(mine)}/{len(L)} 行"
            + (f"  聞き取りが合わない行 {','.join(map(str, bad))}（聞いて、直すなら読みを替えて voice {k}:{','.join(map(str, bad))}）" if bad else ""))
    return 0 if all(x.get("match") == "yes" for x in made) and len(made) == len(lines) else 1


# ---------- 本番の書き出し ----------

def key_of(w):
    """結果を開く秘密鍵。無ければこの置き場に作る（公開鍵だけが依頼に載る）"""
    p = w.d / "keys/render.pem"
    p = B.Path(os.environ.get("SHORTS_WEEK_KEY") or w.config.get("key") or p)
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["openssl", "genpkey", "-algorithm", "RSA", "-pkeyopt", "rsa_keygen_bits:3072", "-out", str(p)], check=True, capture_output=True)
        p.chmod(0o600)
    return p


def ready(w, k):
    """本番に出せる指示書か。シリーズ名のテロップが付いた版は出さない（決定の記録 0160）"""
    j = w.load(k)
    f = w.home(j, k) / f"edit_{k}.json"
    e = B.read_json(f)
    if not e:
        raise Stop(f"{k} の指示書が無い。先に draft {k}")
    st = B.Path(e["style"])
    style = B.read_json(st if st.is_absolute() else f.parent / st, {})
    if (style.get("live_badge") or {}).get("enabled") is not False:
        raise Stop(f"{k} の様式でシリーズ名のテロップ（live_badge）が切れていない（決定の記録 0160）。draft を打ち直す")
    return j, f


def final(w, ks, over="", branch=None):
    remote, out, key = B.SHORTS / "render/remote.py", w.d / "render", key_of(w)
    env = {"SHORTS_FOOTAGE_DIR": str(w.d / "foot/footage")}
    br = ["--branch", branch or w.config["branch"]] if branch or w.config.get("branch") else []
    todo, groups = [], {}
    with B.Lock(w.d, ["final"], busy="本番の書き出しがもう走っている"):
        for k in ks:
            _, f = ready(w, k)
            st = w.state(k)
            h, run_, got = B.edition(f), st.get("final_run") or {}, st.get("final") or {}
            if got.get("edit") == h and B.Path(got.get("mp4") or "無い").is_file():
                say(f"○ {k} は、この版の本番がもう在る（sha {got['sha'][:12]}）")
            elif run_.get("edit") == h:
                groups.setdefault(run_["name"], []).append(k)   # 頼んである。受け取りから続ける
            else:
                todo.append((k, f, h))
        stem = re.sub(r"[^A-Za-z0-9]", "", w.d.name)[:16] + time.strftime("-%m%d%H%M%S", time.gmtime())
        for i in range(0, len(todo), 6):   # 1回の依頼は6本まで（remote.py の MAX_ITEMS）
            part, name = todo[i:i + 6], f"{stem}{'abcdefgh'[i // 6]}"
            must(B.py(remote, "up", "--name", name, "--key", key, "--out", out, "--detach", *br,
                      *(["--over-cap", over] if over else []), *[f for _, f, _ in part]), w.log(f"final_{name}"),
                 f"本番の依頼（{','.join(k for k, *_ in part)}）", env=env)
            for k, _, h in part:
                w.touch(k, final_run={"name": name, "edit": h})
            groups[name] = [k for k, *_ in part]
        bad = 0
        for name, mine in groups.items():
            log = w.log(f"final_{name}")
            rc, o = run(B.py(remote, "fetch", "--name", name, "--key", key, "--out", out, "--all", *br), log)
            summ = B.read_json(out / name / "summary.json")
            if not summ:
                say(f"✕ {','.join(mine)} 本番の受け取りで落ちた: {B.last_line(o)}  ログ {log}")
                bad = 1
                continue
            bad |= receive(w, name, mine, summ, out)
        return bad


def receive(w, name, mine, summ, out):
    bad = 0
    for it in summ["items"]:
        k = it["id"]
        if k not in mine:
            continue
        mp4 = out / name / k / f"{k}.mp4"
        sha = B.sha_file(mp4) if mp4.exists() else None
        if it.get("status") != "ok" or not sha or sha != it.get("sha256"):
            st = w.state(k)
            st.pop("final_run", None)   # 次に打ったら、頼み直す
            w.save(k, st)
            say(f"✕ {k} 本番が出来ていない（{it.get('status')}・sha256 {'一致' if sha and sha == it.get('sha256') else '合わない'}）  ログ {w.log(f'final_{name}')}")
            bad = 1
            continue
        (mp4.parent / f"{k}.work.tgz").unlink(missing_ok=True)   # 1本 90MB。使わない
        cs = (it.get("qa") or {}).get("checks") or []
        ng = [c["id"] for c in cs if c["status"] == "fail"]
        j = w.load(k)
        dest = w.d / "post" / j["vid"] / f"{k}.mp4"
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(mp4, dest)
        st = w.state(k)
        if (st.get("final") or {}).get("sha") != sha:
            for a in ("shown", "approved", "book"):   # 中身が変わった。見せた・承認・投稿の段は前の版のもの
                st.pop(a, None)
        st["final"] = {"sha": sha, "edit": st.pop("final_run")["edit"], "name": name, "seconds": it.get("seconds"), "at": B.now(), "mp4": str(dest)}
        st["touched"] = B.now()
        w.save(k, st)
        twin = it.get("twin_same")
        bad |= 1 if twin is False else 0
        say(f"{'✕' if ng or twin is False else '○'} {k} 本番 {it.get('seconds')}秒 sha {sha[:12]} 検査 {sum(c['status'] == 'pass' for c in cs)}/{len(cs)}"
            + (f" ✕{len(ng)}: {','.join(ng)}" if ng else "") + (" 双子 不一致" if twin is False else "") + f"  画 {mp4.parent}/{k}.sheet1s.jpg")
    pv = summ.get("preview") or {}
    say(f"下見（7日）: {pv.get('page') or '無い: ' + ' / '.join(pv.get('problems') or ['作られていない'])}")
    return bad
