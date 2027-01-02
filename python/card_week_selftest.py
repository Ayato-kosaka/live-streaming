"""**毎週の写真の取り込み（`card_week.py`）が、順番どおり・続きから・数が合うときだけ登録し、共有リンクを1字も漏らさないか。**

    python3 python/card_week_selftest.py
    BREAK=expect python3 python/card_week_selftest.py   # 守りを1つ外した版で回す（対照の子）

外へは出ない。道具を起こす口（`spawn`）と `gh` を偽物に差し替える。台帳に足す・検める・登録の数を言う所は
**本物の道具を同じプロセスで呼ぶ**（字を写すと、あちらの文が変わった日にこちらだけ緑になる）。

終了コード 0=通った / 1=落ちた / 2=外す字が見つからない（`docs/island-standards.md` §15）。

| 足 | 確かめること |
| --- | --- |
| `order` | start → finish → report が決まった順に1回ずつ回り、登録は候補の数で頼み、画面は20行・200字までに収まる |
| `resume` | 登録の待ちが切れて打ち直しても、取り込みも登録も2度起こさない。take は返った行を先に当てる |
| `gate` | 見込みが候補の数と合わなければ、登録を起こさずに 3 で止まる |
| `link` | 道具・gh・例外・引数の誤りがリンクを吐いても、画面・ログ・控え・Actions の入力に1字も出ない（写真の鍵・URL・元の名前・位置も） |
| `fix` | 抜けと誤りが、持っていた担当の `fix_<n>.md` に分かれ、画面には数だけ。直るまで take を起こさない |
| `early` | 本番の段の前に落ちた run を待ち続けない。打ち直せばもう1回起こす |
| `share` | 担当1人の一覧画は12枚まで・120件まで。どの番号も1人だけが持つ |
| `pipe` | 道具を起こす本物の口が、出た字と終わりの値を落とさない |
"""
from __future__ import annotations

import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
import types
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "card_week.py"
BREAK = os.environ.get("BREAK", "")
sys.path.insert(0, str(HERE))
import card_import_actions as cia  # noqa: E402

REACH = {"order", "resume", "gate", "link", "fix", "early"}
# 名前: (本物の字, 外した字, 落ちるはずの足)
CUTS: dict[str, tuple[str, str, set[str]]] = {
    "gate": ("        if int(m[1]) != want:\n", "        if False:\n", {"gate"}),
    # 手前の自己点検が言う偽の数まで読む・別の回の run の数を読む、は登録まで届かない
    "marker": ('    return t if m and b', '    t = gh(f"repos/{REPO}/actions/jobs/{job}/logs")[1]\n    return t if m and b', REACH),
    "same_run": ('if m and b and (m[1], b[1]) == (mode, batch) else None', "if m and b else None", REACH),
    "expect": ('"-f", f"inputs[expect]={want}"', '"-f", "inputs[expect]=0"', {"order"}),
    "sent": ('        st["sent"] = True\n', "", {"resume"}),
    "done": ('        if name not in self.s["done"]:\n', "        if True:\n", {"resume"}),
    "reuse": ('again = w.s.get("take_sent") and', "again = False and", {"resume"}),
    "secret": ("    for x in _SECRET:\n        s = s.replace(x, \"〔リンク〕\")\n", "", {"link"}),
    "masks": ("    for pat, to in _MASKS:\n        s = pat.sub(to, s)\n", "", {"link"}),
    "log": ("got.append(mask(s))", "got.append(s)", {"link"}),
    "trace": ("    except Exception as e:  # noqa: BLE001", "    except ZeroDivisionError as e:  # noqa: BLE001", {"link"}),
    "argv": ('        raise Stop(f"引数が違う: {message}")', "        super().error(message)", {"link"}),
    "fix_first": ("    if fix or lost:\n", "    if False:\n", {"fix"}),
    "missing": ('[f"n={n}: タグが無い" for n in j["n"] if n not in got]', "[]", {"fix"}),
    "early": ("if left and all(blank.get(i, 0) >= 4 for i in left):", "if False:", {"early"}),
    "sheets": ("MAX_SHEETS, MAX_ITEMS = 12, 120", "MAX_SHEETS, MAX_ITEMS = 99, 120", {"share"}),
    "width": ("LINES, WIDTH = 20, 200", "LINES, WIDTH = 20, 2000", {"link"}),
}

CODE, ALBUM_KEY, PHOTO_KEY = "Zk7QpW3vXn9TbLr2c", "AF1QipN0tARealKey_abc-123", "AF1QipPhotoKeyXyz987"
LINK = f"https://photos.app.goo.gl/{CODE}"
SPILL = (f"curl: ({LINK}) {CODE} https://lh3.googleusercontent.com/pw/{PHOTO_KEY}=d IMG_20270101_0912.HEIC PXL_1234.MP4 "
         f"44.43214, 26.10312 {ALBUM_KEY}")
LEAK = (CODE, PHOTO_KEY, ALBUM_KEY, "googleusercontent", "goo.gl", "IMG_2027", "PXL_1234", "44.43214", "26.10312")
ALB, TAKE = "python/card_import_album.py", "tools/shorts/footage/footage.py"
LIB, PHO = "tools/shorts/footage/library.py", "tools/shorts/footage/card_photos.py"
BATCH = "2027-01-06-album"


def module() -> types.ModuleType:
    src = SRC.read_text(encoding="utf-8")
    if BREAK:
        a, b, _ = CUTS[BREAK]
        if src.count(a) != 1:
            print(f"!! 外す字が {src.count(a)} 個（{BREAK}）")
            sys.exit(2)
        src = src.replace(a, b)
    m = types.ModuleType("week_under_test")
    m.__file__ = str(SRC)
    exec(compile(src, str(SRC), "exec"), m.__dict__)
    return m


W = module()
SPAWN = W.spawn
V = W.L.vocab()
WORD = sorted(V["words"])[0]


def register_log(mode: str, batch: str, total: int) -> str:
    """本物の `mode_register` に偽の口を渡して、本物の文で数を言わせる。"""
    left = [total]

    def post(body: dict) -> dict:
        if body.get("dryRun"):
            return {"total": total, "days": ["2027-01-01"], "people": 1}
        n, left[0] = left[0], 0
        return {"registered": n, "remaining": 0, "results": [], "failed": []}
    f = io.StringIO()
    with contextlib.redirect_stdout(f):
        cia.mode_register(batch, mode == "register-dry", total, post=post)
    return f"IN_MODE: {mode}\n  IN_BATCH: {batch}\n" + f.getvalue()


class World:
    """偽の外の世界。時計は `sleep` だけで進む。"""

    def __init__(self, tmp: Path, photos: int = 5, videos: int = 3, dry: int | None = None):
        self.tmp, self.out = tmp, tmp / "out"
        self.link = tmp / "link.txt"
        self.link.write_text(LINK + "\n", encoding="utf-8")
        self.lib, self.pho = tmp / "lib", tmp / "pho"
        self.lib.mkdir(), self.pho.mkdir()
        old = {"id": "before1", "day": "2026-12-01", "w": 3, "h": 4, "tags": [WORD], "desc": "前からある1枚", "shot": next(iter(V["shot"])), "quality": 3,
               "mood": [next(iter(V["photo"]["mood"]))], "people": next(iter(V["photo"]["people"])), "use": [next(iter(V["photo"]["use"]))]}
        (self.pho / "2026-12.json").write_text(W.P.dump({"month": "2026-12", "items": [old]}), encoding="utf-8")
        self.photos, self.videos, self.dry = photos, videos, photos - 1 if dry is None else dry
        self.calls: list[str] = []
        self.sent: list[list[str]] = []
        self.runs: list[dict] = [{"id": 100, "status": "completed", "log": register_log("register-dry", BATCH, 999)}]
        self.public = 0
        self.now, self.naps = 0.0, []
        self.stuck = self.die_early = self.spill = self.take_fails = False
        items = [{"n": n, "kind": "video" if n <= videos else "photo", "sha": f"{n:064x}", "takenAt": f"2027-01-0{1 + n % 5}T1{n % 10}:00:{n % 60:02d}+02:00",
                  "duration": 4.0 + n if n <= videos else None, "w": 1080, "h": 1920, "what": "街並み", "object": f"uploads/{BATCH}/{n}"}
                 for n in range(1, photos + videos + 1)]
        self.cat = {"batch": BATCH, "items": items}
        W._SECRET[:] = []
        W.spawn, W.gh, W.LIB_DIR, W.PHOTO_DIR = self.spawn, self.gh, self.lib, self.pho
        W.time = types.SimpleNamespace(sleep=self.sleep, monotonic=lambda: self.now, strftime=lambda f: "t")
        W.L.F.stream_windows = lambda ref: {}
        W.L.notes = lambda ref: {}
        W.P.live = lambda: {i: p for i, p in self.live().items()}

    def sleep(self, s: float) -> None:
        self.naps.append(s)
        self.now += s
        if self.stuck and self.now > 300:
            raise KeyboardInterrupt  # まとめ役の側で、待っている途中に切られた

    def live(self) -> dict:
        return {f"photo{k:03d}": {"id": f"photo{k:03d}", "day": "2027-01-02", "w": 3, "h": 4, "url": "u"} for k in range(self.public)}

    # ------------------------------------------------ 道具

    def spawn(self, cmd: list[str], each) -> int:
        if cmd[0] == "git" and any("inbox" in c for c in cmd):
            raise AssertionError("作業枝を取りに行った")
        name = " ".join(c for c in cmd if c.endswith(".py")) + " " + next((c for c in cmd if c in ("context", "build", "check", "take", "todo", "sheets")), "")
        name = name.strip() if name.strip() else " ".join(cmd[:2])
        self.calls.append(name + (" --reuse" if "--reuse" in cmd else ""))
        if self.spill:
            each(SPILL + "\n")
        opt = {cmd[i]: cmd[i + 1] for i in range(len(cmd) - 1) if cmd[i].startswith("--")}
        if ALB in name:
            d = Path(opt["--out"])
            d.mkdir(parents=True, exist_ok=True)
            n = self.photos - 1
            (d / "counts.json").write_text(json.dumps({"photos": self.photos, "videos": self.videos, "select": {"scanned": self.photos, "irrelevant": 1, "pool": n},
                                                       "ingest": {"written": {"candidate": n}, "kept": {}, "uploadFailed": 0}}), encoding="utf-8")
            for k in range((self.photos + self.videos + 47) // 48):
                (d / f"sheet_{k + 1}.jpg").write_bytes(b"x")
            if self.spill == "fall":
                each(f"!! 落ちた {SPILL}\n")
                return 1
            if self.spill == "crash":
                raise ValueError(SPILL)
            return 0
        if TAKE in name:
            if self.take_fails and "--reuse" not in cmd:
                each("!! 3600秒待っても来ない\n")
                return 1
            return 0
        if name.endswith("sheets"):
            d, order = Path(opt["--out"]), sorted(self.live().values(), key=lambda p: p["id"])
            (d / "order.json").write_text(json.dumps([{k: p[k] for k in ("id", "day", "w", "h")} for p in order]), encoding="utf-8")
            return 0
        if name.startswith("git"):
            return 0
        mod, d = (W.L, self.lib) if LIB in name else (W.P, self.pho)
        args = cmd[2:]
        args = ["--dir", str(d), *args] if mod is W.P else args if args[0] == "context" else [*args, "--dir", str(d)]
        f = io.StringIO()
        with contextlib.redirect_stdout(f), contextlib.redirect_stderr(f):
            try:
                rc = mod.main(args)
            except SystemExit as e:
                f.write(str(e.code))
                rc = 1
        for s in f.getvalue().splitlines(True):
            each(s)
        return rc

    # ------------------------------------------------ gh

    def gh(self, path: str, *more: str) -> tuple[int, str]:
        if path.endswith("/dispatches"):
            kv = dict(x.split("=", 1) for x in more if "=" in x)
            mode = kv["inputs[mode]"]
            self.calls.append(f"gh {mode}")
            self.sent.append([path, *more])
            if self.spill == "gh":
                return 1, SPILL
            # 手前の自己点検が、偽の数を先に言う。並んで別の回の run も走る（数が違う）
            drill = register_log(mode, "selftest", 24).split("\n", 2)[2]
            i = self.runs[-1]["id"]
            self.runs.append({"id": i + 1, "status": "completed", "log": drill + register_log(mode, "other-batch", 7)})
            self.runs.append({"id": i + 2, "status": "in_progress" if self.stuck else "completed",
                              "log": drill if self.die_early else drill + register_log(mode, BATCH, self.dry if mode == "register-dry" else self.photos - 1)})
            if mode == "register" and not self.die_early:
                self.public = self.photos - 1
            return 0, ""
        if "/runs?" in path:
            return 0, json.dumps({"workflow_runs": [{"id": r["id"], "status": r["status"]} for r in self.runs]})
        if "/runs/" in path:
            return 0, json.dumps({"jobs": [{"id": int(path.split("/")[-2])}]})
        if "/jobs/" in path:
            return 0, next(r["log"] for r in self.runs if r["id"] == int(path.split("/")[-2]))
        if "/contents/" in path:
            self.calls.append("gh contents")
            return 0, json.dumps(self.cat)
        raise AssertionError(path)

    # ------------------------------------------------ 打つ

    def cmd(self, *argv: str) -> tuple[int | str, str]:
        f = io.StringIO()
        with contextlib.redirect_stdout(f), contextlib.redirect_stderr(f):
            try:
                rc: int | str = W.main(list(argv))
            except KeyboardInterrupt:
                rc = "切れた"
            except SystemExit as e:
                rc = f"exit {e.code}"
            except Exception as e:  # noqa: BLE001  本番なら traceback が出る
                rc = "落ちた"
                print(repr(e), file=f)
        return rc, f.getvalue()

    def start(self) -> tuple[int | str, str]:
        return self.cmd("start", "--batch", BATCH, "--link-file", str(self.link), "--out", str(self.out))

    def finish(self) -> tuple[int | str, str]:
        return self.cmd("finish", "--batch", BATCH, "--out", str(self.out))

    def jobs(self) -> list[dict]:
        return json.loads((self.out / "state.json").read_text(encoding="utf-8"))["jobs"]

    def tag(self, **skip) -> None:
        """担当のかわりに結果を置く。"""
        for j in self.jobs():
            if j["kind"] == "names":
                continue
            row = {"tags": [WORD], "desc": "街の広場を歩く", "shot": next(iter(V["shot"])), "quality": 3}
            row |= {"country": "ブルガリア", "city": None, "hook": 1, "private": False} if j["kind"] == "video" else \
                   {"mood": [next(iter(V["photo"]["mood"]))], "people": next(iter(V["photo"]["people"])), "use": [next(iter(V["photo"]["use"]))]}
            Path(j["result"]).write_text(json.dumps([{"n": n, **row} for n in j["n"]], ensure_ascii=False), encoding="utf-8")


@contextlib.contextmanager
def world(**kw):
    with tempfile.TemporaryDirectory() as td:
        yield World(Path(td).resolve(), **kw)


def fits(text: str) -> bool:
    xs = text.splitlines()
    return 0 < len(xs) <= 20 and all(len(x) <= 200 for x in xs)


def order() -> bool:
    with world() as w:
        a = w.start()
        made = list(w.calls)
        md = (w.out / "jobs.md").read_text(encoding="utf-8") if (w.out / "jobs.md").exists() else ""
        if a[0] != 0:
            return False
        w.tag()
        b, c = w.finish(), w.cmd("report", "--out", str(w.out))
        return (made == [ALB, "gh register-dry", PHO + " todo", "gh register", PHO + " todo", "gh contents",
                         "git fetch", LIB + " context", PHO + " sheets"]
                and "inputs[expect]=4" in w.sent[1] and min(w.naps) >= 30
                and [j["kind"] for j in w.jobs()] == ["video", "photo", "names"] and md.count("\n| ") == 2 + 3
                and all(Path(j["prompt"]).read_text(encoding="utf-8").count(j["result"].split("/tags/")[0]) for j in w.jobs())
                and w.calls[len(made):] == [LIB + " build", PHO + " build", LIB + " check", PHO + " check", TAKE + " take"]
                and b[0] == c[0] == 0 and all(fits(x[1]) for x in (a, b, c)) and len(c[1].splitlines()) == 3
                and "登録した写真 4枚" in c[1] and "画面・書類 1" in c[1] and "足した動画 3本（個人的として外した 0本）・タグを付けた写真 4枚" in c[1])


def resume() -> bool:
    with world() as w:
        real = w.gh

        def gh(path: str, *more: str):
            got = real(path, *more)
            if path.endswith("/dispatches") and "inputs[mode]=register" in more:
                w.stuck, w.runs[-1]["status"] = True, "in_progress"
            return got
        W.gh = gh
        cut = w.start()[0]
        w.stuck, w.runs[-1]["status"] = False, "completed"
        W.gh = real
        again = w.start()[0]
        third = w.start()[0]
        if again != 0 or third != 0:
            return False
        w.tag()
        w.take_fails = True
        f1, f2 = w.finish()[0], w.finish()[0]
        return (cut == "切れた" and [w.calls.count(x) for x in (ALB, "gh register-dry", "gh register", PHO + " sheets")] == [1, 1, 1, 1]
                and (f1, f2) == (1, 0) and w.calls.count(TAKE + " take") == 1 and w.calls.count(TAKE + " take --reuse") == 1)


def gate() -> bool:
    with world(dry=3) as w:
        rc, t = w.start()
        rc2, _ = w.start()  # 打ち直しても、数え直すだけで登録しない
        return rc == rc2 == 3 and "gh register" not in w.calls and "3枚" in t and "4枚" in t and fits(t) and not (w.out / "jobs.md").exists()


def clean(w: World, *texts: str) -> bool:
    files = [p.read_text(encoding="utf-8", errors="replace") for p in w.out.rglob("*") if p.is_file()] if w.out.exists() else []
    sent = [" ".join(x) for x in w.sent]
    return not any(k in t for k in LEAK for t in (*texts, *files, *sent)) and all(fits(t) for t in texts)


def link() -> bool:
    ok = True
    for spill in (True, "fall", "crash", "gh"):
        with world() as w:
            w.spill = spill
            rc, t = w.start()
            ok &= clean(w, t) and (rc == 0) == (spill is True)
            if spill is True and rc == 0:
                w.tag()
                f, r = w.finish(), w.cmd("report", "--out", str(w.out))
                ok &= f[0] == r[0] == 0 and clean(w, f[1], r[1]) and "〔" in (w.out / "log" / "album.log").read_text(encoding="utf-8")
    with world() as w:  # リンクそのものを引数に渡してしまったとき
        base = ("--batch", BATCH, "--out", str(w.out))
        for argv in (("start", *base, "--link-file", LINK), ("start", *base, LINK), ("start", "--batch", LINK, "--out", str(w.out), "--link-file", str(w.link)), (LINK,)):
            rc, t = w.cmd(*argv)
            ok &= rc == 1 and clean(w, t)
        W.learn(LINK)
        W.Screen.n = 0
        f = io.StringIO()
        with contextlib.redirect_stdout(f):
            for _ in range(50):
                W.say("長い" * 300 + LINK)
            W.say("最後", last=True)
        ok &= clean(w, f.getvalue()) and f.getvalue().endswith("最後\n")
    return bool(ok)


def fix() -> bool:
    with world(photos=131, videos=3) as w:
        if w.start()[0] != 0:
            return False
        w.tag()
        js = [j for j in w.jobs() if j["kind"] != "names"]
        v, p2 = js[0], js[2]
        rows = json.loads(Path(v["result"]).read_text(encoding="utf-8"))
        Path(v["result"]).write_text(json.dumps(rows[1:]), encoding="utf-8")           # 1本抜けた
        rows2 = json.loads(Path(p2["result"]).read_text(encoding="utf-8"))
        rows2[3]["shot"] = "でたらめ"
        Path(p2["result"]).write_text(json.dumps(rows2, ensure_ascii=False), encoding="utf-8")
        rc, t = w.finish()
        files = {p.name: p.read_text(encoding="utf-8") for p in w.out.glob("fix_*.md")}
        ok = (rc == 2 and set(files) == {f"fix_{v['job']}.md", f"fix_{p2['job']}.md"} and "タグが無い" in files[f"fix_{v['job']}.md"]
              and "でたらめ" in files[f"fix_{p2['job']}.md"] and "でたらめ" not in t and fits(t) and TAKE + " take" not in w.calls)
        Path(js[1]["result"]).write_text("[{", encoding="utf-8")                        # 読めない JSON でも落ちない
        ok &= w.finish()[0] == 2 and (w.out / f"fix_{js[1]['job']}.md").exists()
        w.tag()
        return ok and w.finish()[0] == 0 and not list(w.out.glob("fix_*.md")) and TAKE + " take" in w.calls


def early() -> bool:
    with world() as w:
        w.die_early = True
        rc, t = w.start()
        ok = rc == 1 and "本番の段の前に落ちた" in t and w.now < 600
        w.die_early = False
        return ok and w.start()[0] == 0 and w.calls.count("gh register-dry") == 2 and w.calls.count("gh register") == 1


def share() -> bool:
    ok = W.split([], {}) == []
    for ns, per in ((list(range(1, 101)), 1), (list(range(1, 301)), 10), (list(range(5, 290, 7)), 48), ([3], 48)):
        sheet = {n: n // per for n in ns}
        got = W.split(ns, sheet)
        ok &= sum(got, []) == ns and all(0 < len(g) <= 120 and len({sheet[n] for n in g}) <= 12 for g in got)
    return ok


def pipe() -> bool:
    """本物の `spawn`: 標準出力とエラーを1行ずつ受け、終わりの値を返す。"""
    got: list[str] = []
    rc = SPAWN([sys.executable, "-c", "import sys; print('a'); sys.exit('!! b')"], got.append)
    return rc == 1 and sorted(got) == ["!! b\n", "a\n"]


LEGS = {f.__name__: f for f in (order, resume, gate, link, fix, early, share, pipe)}


def main() -> int:
    fell = set()
    for n, f in LEGS.items():
        try:
            good = f()
        except (Exception, KeyboardInterrupt) as e:  # noqa: BLE001  壊した版は、どこで落ちてもその足が落ちたと数える
            if not BREAK:
                print(f"  {n}: {type(e).__name__} {e}")
            good = False
        if not good:
            fell.add(n)
    if BREAK:
        print("FELL " + " ".join(sorted(fell)))
        return 0
    for n in LEGS:
        print(f"  {'✕' if n in fell else '○'} {n}")
    kids = {n: subprocess.Popen([sys.executable, __file__], env={**os.environ, "BREAK": n}, stdout=subprocess.PIPE, text=True) for n in CUTS}
    bad = 0
    for n, p in kids.items():
        out = p.communicate()[0].strip().splitlines()
        if p.returncode == 2:
            print("\n".join(out))
            return 2
        got = set(out[-1].split()[1:]) if out and out[-1].startswith("FELL") else {"起きない"}
        ok = bool(got) and CUTS[n][2] == got
        bad += not ok
        print(f"  {'○' if ok else '✕'} 守り {n} を外すと落ちる足: {' '.join(sorted(got)) or 'なし'}")
    print("✕ 落ちた" if fell or bad else "○ 全部通った")
    return 1 if fell or bad else 0


if __name__ == "__main__":
    sys.exit(main())
