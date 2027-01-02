"""`week.py` の土台: 置き場・続きの印・ログ・画面に出す量。**どのコマンドも、外の道具はここの run() で呼ぶ。**"""
from __future__ import annotations

import datetime as dt
import fcntl
import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

ROOT = Path(os.environ.get("SHORTS_WEEK_ROOT") or Path(__file__).resolve().parents[3])
VIDEOS = Path(os.environ.get("SHORTS_WEEK_VIDEOS") or ROOT / "shorts/videos")   # 見張りは使い捨ての置き場に替える
SHORTS = ROOT / "tools/shorts"
JST = dt.timezone(dt.timedelta(hours=9))
MAX_LINES, MAX_CHARS = 40, 300
# 控え（リポジトリ）に写さない欄。リポジトリは公開なので、話の字に出ない覚え書きは手元だけに置く
PRIVATE = ("own_note", "facts")
NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,15}")   # remote.py の item_id（16字まで）と同じ形


class Stop(Exception):
    """その段を止める。字は画面に出す1行。log があればログの道も出す"""

    def __init__(self, msg, log=None, code=1):
        super().__init__(msg)
        self.log, self.code = log, code


class Screen:
    """画面に出す量の上限。越えた分は <dir>/log/screen.log にだけ書き、最後に何行あふれたかを1行で言う"""

    def __init__(self, lines=MAX_LINES, chars=MAX_CHARS):
        self.lines, self.chars, self.n, self.over, self.log = lines, chars, 0, 0, None
        self.lock = threading.Lock()

    def say(self, s=""):
        with self.lock:
            for ln in str(s).split("\n"):
                if self.log:
                    with open(self.log, "a", encoding="utf-8") as f:
                        f.write(ln + "\n")
                if self.n >= self.lines - 1:   # 最後の1行は、あふれた数のために空けておく
                    self.over += 1
                    continue
                self.n += 1
                print(ln if len(ln) <= self.chars else ln[:self.chars - 1] + "…", flush=True)

    def end(self):
        if self.over:
            print(f"…ほか {self.over} 行は {self.log}")


SCREEN = Screen()
say = SCREEN.say


def now():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sha_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def sha_obj(x):
    return hashlib.sha256(json.dumps(x, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def read_json(p, default=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default


def write_json(p, x):
    """書きかけを残さない（途中で切れても、前の印が読める）"""
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    t = p.with_name(f".{p.name}.{os.getpid()}.{threading.get_ident()}")
    t.write_text(json.dumps(x, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    os.replace(t, p)


def edition(edit):
    """指示書の版の印。指示書の字だけでなく、指している素材・声・曲・様式の中身も数える
    （切り抜きだけを直すと、素材は変わるのに指示書の字は1字も変わらない）。無ければ None"""
    edit = Path(edit)
    if not edit.exists():
        return None
    e = read_json(edit)
    ps = [(e.get("style") or ""), (e.get("bgm") or {}).get("path")]
    ps += [s.get("path") for s in (e.get("sources") or {}).values()]
    ps += [x.get("audio") for x in (e.get("narration") or {}).get("lines") or []]
    ps = [edit.parent / p for p in ps if p]   # 絶対の道なら、そのまま
    return sha_obj([sha_file(edit), *[sha_file(p) if p.is_file() else f"無い {p.name}" for p in ps]])


def inside_git(p):
    p = Path(p).resolve()
    return next((q for q in (p, *p.parents) if (q / ".git").exists()), None)


BAD = re.compile(r"止めた|✕|!!|Error|error|assert|無い|NG|Traceback")


def last_line(text):
    """落ちた段の、要る1行。訳を言っている最後の行、無ければ最後の行"""
    ls = [x.strip() for x in text.splitlines() if x.strip() and not x.lstrip().startswith(("at ", "File ", "^"))]
    s = next((x for x in reversed(ls) if BAD.search(x)), ls[-1] if ls else "（何も出さずに落ちた）")
    return s if len(s) <= 180 else s[:179] + "…"   # うしろに付くログの道が、1行の上限で切れないように


def run(cmd, log, env=None, timeout=None):
    """外の道具を呼ぶ。出力は全部ログへ。(終了コード, 出力) を返す"""
    log = Path(log)
    log.parent.mkdir(parents=True, exist_ok=True)
    cmd = [str(c) for c in cmd]
    try:
        r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, text=True,
                           errors="replace", cwd=ROOT, env={**os.environ, **(env or {})}, timeout=timeout)
        rc, out = r.returncode, r.stdout or ""
    except subprocess.TimeoutExpired as e:
        rc, out = 124, (e.stdout.decode(errors="replace") if isinstance(e.stdout, bytes) else e.stdout or "") + \
            f"\n!! {timeout}秒で切った"
    with open(log, "a", encoding="utf-8") as f:
        f.write(f"$ {now()} {' '.join(Path(c).name if os.sep in c else c for c in cmd)[:400]}\n{out.rstrip()}\n[rc {rc}]\n")
    return rc, out


def must(cmd, log, what, **kw):
    rc, out = run(cmd, log, **kw)
    if rc:
        raise Stop(f"{what}で落ちた: {last_line(out)}", log)
    return out


class Lock:
    """同じ仕事を2つ走らせない。names のうち空いている1つを取る（wait なら空くまで待つ）"""

    def __init__(self, d, names, wait=False, busy="もう走っている"):
        self.paths, self.wait, self.busy = [Path(d) / "log" / f".lock_{n}" for n in names], wait, busy

    def __enter__(self):
        while True:
            for p in self.paths:
                p.parent.mkdir(parents=True, exist_ok=True)
                f = open(p, "w")
                try:
                    fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    self.f = f
                    return self
                except OSError:
                    f.close()
            if not self.wait:
                raise Stop(self.busy)
            time.sleep(2)

    def __exit__(self, *a):
        self.f.close()


class Week:
    """作業の置き場。<dir>/<案>.json が原稿、<dir>/state/<案>.json が続きの印"""

    def __init__(self, d):
        if not d:
            raise Stop("作業の置き場が無い。--dir <道> か環境変数 SHORTS_WEEK_DIR を付ける", code=2)
        self.d = Path(d).expanduser().resolve()
        g = inside_git(self.d)
        if g:
            raise Stop(f"{self.d} はリポジトリ（{g}）の中。素材・下見のURL・鍵を置くので、外にする", code=2)
        (self.d / "log").mkdir(parents=True, exist_ok=True)
        SCREEN.log = self.d / "log/screen.log"
        self.config = read_json(self.d / "config.json", {})

    def log(self, name):
        return self.d / "log" / f"{name}.log"

    def plans(self):
        """置き場に在る案（<案>.json の k が名前と同じもの。控えの y1_old.json などは数えない）"""
        out = []
        for p in self.d.glob("*.json"):
            try:
                j = read_json(p)
            except ValueError:
                out.append(p.stem)   # 壊れた原稿を黙って落とさない
                continue
            if isinstance(j, dict) and "rows" in j and j.get("k", p.stem) == p.stem:
                out.append(p.stem)
        return sorted(out, key=lambda k: [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", k)])

    def load(self, k):
        if not NAME.fullmatch(k):
            raise Stop(f"案の名前が英数字 16字まででない: {k}", code=2)
        p = self.d / f"{k}.json"
        if not p.exists() and not self.restore(k):
            raise Stop(f"{k} の原稿が無い（{p}）", code=2)
        try:
            j = read_json(p)
        except ValueError as e:
            raise Stop(f"{k} の原稿が JSON として読めない: {e}")
        if not isinstance(j, dict) or not isinstance(j.get("rows"), list):
            raise Stop(f"{k} の原稿に rows が無い")
        if not re.fullmatch(r"[\w-]+", str(j.get("vid") or "")):
            raise Stop(f"{k} の原稿に vid（shorts/videos/<vid>/ の名前）が無い")
        return j

    # ---- 続きの印 ----
    def state(self, k):
        return read_json(self.d / "state" / f"{k}.json", {})

    def save(self, k, st, j=None):
        write_json(self.d / "state" / f"{k}.json", st)
        j = j or read_json(self.d / f"{k}.json")
        home = self.home(j, k)
        if home.is_dir():
            write_json(home / f"week_{k}.json", {"_note": "week.py の控え。作業の置き場が消えたときに、ここから戻す",
                                                 "plan": slim(j), "state": slim_state(st)})

    def home(self, j, k):
        """指示書・投稿文の置き場（リポジトリ）"""
        return VIDEOS / j["vid"] / k

    def mirrors(self, k="*"):
        return sorted(VIDEOS.glob(f"*/{k}/week_{k}.json"), key=lambda p: (read_json(p, {}).get("state") or {}).get("touched", ""))

    def restore(self, k):
        """置き場が消えたとき、リポジトリの控えから原稿と印を戻す"""
        ms = self.mirrors(k)
        if not ms:
            return False
        m = read_json(ms[-1])
        write_json(self.d / f"{k}.json", m["plan"])
        if not (self.d / "state" / f"{k}.json").exists():
            write_json(self.d / "state" / f"{k}.json", m["state"])
        say(f"{k}: 置き場に無いので、リポジトリの控え（{ms[-1].relative_to(VIDEOS.parent)}）から戻した")
        return True

    def touch(self, k, **kw):
        st = self.state(k)
        st.update(kw, touched=now())
        self.save(k, st)
        return st


def slim(j):
    """公開のリポジトリに写す原稿。覚え書き（own_note・facts・画を選んだ訳）は写さない"""
    out = {a: b for a, b in j.items() if a not in PRIVATE}
    out["rows"] = [{**r, "pics": [{a: b for a, b in p.items() if a not in ("why", "alt")} for p in r.get("pics") or []]}
                   for r in j["rows"]]
    return out


def slim_state(st):
    """手元の道・承認の中身・見せた先は写さない（承認は台帳 posted.json に残る）"""
    out = {a: b for a, b in st.items() if a not in ("approved", "shown", "voice")}
    for a in ("draft", "final"):
        if isinstance(out.get(a), dict):
            out[a] = {x: y for x, y in out[a].items() if not (isinstance(y, str) and y.startswith("/"))}
    return out


def voice_lines(w, k, j):
    """行の字（「」を外す）→ 声。あとの回が前の回を上書きする（作り直した行）"""
    g = {}
    for t in j.get("voices") or []:
        f = w.d / "voice" / t / "lines.json"
        for ln in read_json(f, []):
            if ln["plan"] == k and ln.get("wav"):
                g[ln["caption"].strip("「」")] = dict(ln, wav=str(f.parent / ln["wav"]))
    return g


def py(*a):
    return [sys.executable, *a]
