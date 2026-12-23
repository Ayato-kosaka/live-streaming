"""自己テストの台。**足**（確かめること1つ）と、**守りを1つずつ外す対照**。

`watch_selftest.py`・`ledger_selftest.py`・`tools/shorts/script/lint_selftest.py` が使う。形は
`tools/shorts/post/posted_selftest.py` と同じで、`docs/island-standards.md` §15「対照は、足の数だけ用意する」に従う。

- 足: `name → fn(ctx) -> [(何を見たか, 通ったか)]`
- 対照: `name → (ファイル, 本物の字, 書き換えた字, 落ちるはずの足, 何を外すか)`。`BREAK=<name>` で自分を
  起こし直し、その守りを外した道具で足を全部回す。**落ちた足が、落ちるはずの足とぴったり同じ**なら通る
  （ほかの足まで落ちたら、足どうしが同じところを見ている＝足の数ほど守れていない）

**写しを置かない。** 書き換えた字をその場で読み込む（`__file__` は本物のまま）。道具は自分の置き場から
リポジトリの根を引くので、別の置き場へ写すと、その引きかたごと変わってしまう。
外す字が本物に1か所だけ無ければ 2 で落ちる（字を直したのに、対照を直し忘れた）。

## 外へ出ない・読み込みで終わらない

`python/mutation_drill.py` は道具の比較を全部ひっくり返す。そのとき `if __name__ == "__main__":` も `!=` になり、
**読み込んだだけで本物の `main()` が走る**（2026-10-21 に watch.py で踏んだ。本物の GitHub を読みに行き、
`sys.exit(0)` で自己テストごと緑で終わった）。だから2つ塞ぐ。

- この台を取り込んだ自己テストの中からは、`urllib.request.urlopen` で外へ出られない（偽物の口だけで回す約束を、字で守る）
- 読み込みの途中の `SystemExit` は飲み込み、読み込めたところまでで足を回す（足が、壊れた字の上で落ちる）
"""
from __future__ import annotations

import json
import os
import signal
import subprocess
import sys
import tempfile
import time
import traceback
import types
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


def _no_network(*_a, **_k):
    raise urllib.error.URLError("自己テストの中からは外へ出ない（legs.py）")


urllib.request.urlopen = _no_network


def load(path: Path, name: str, cut: tuple | None = None):
    """`path` の道具を、`cut`（本物の字, 書き換えた字）を当てて読み込む。`sys.modules[name]` にも置く。"""
    path = Path(path)
    text = path.read_text(encoding="utf-8")
    if cut is not None:
        old, new = cut
        n = text.count(old)
        if n != 1:
            print(f"✕ 外す字が {path.name} に {n} か所（1か所のはず）。字を直したら対照（CUTS）も直す")
            sys.exit(2)
        text = text.replace(old, new)
    mod = types.ModuleType(name)
    mod.__file__ = str(path)
    sys.modules[name] = mod
    try:
        exec(compile(text, str(path), "exec"), mod.__dict__)
    except SystemExit:
        # 読み込みで main が走って終わった（上の「読み込みで終わらない」）。定義はもう済んでいる
        print(f"（{path.name} は読み込んだだけで終了した。`__main__` の守りが崩れている）")
    return mod


_KEPT: dict = {}


def kept(key, fn):
    """`fn()` の答えを `key` で控えて使い回す。`fork=True` の対照の子は、親が足を回したときの控えをそのまま引き継ぐ。

    **置いてよいのは、外した字に関わらない答えだけ**（別に起こした道具の結果・外した道具の外で読んだ字）。`key` には答えを
    決めるもの（渡した引数・読む字）を全部入れる。呼ぶ側は、返したものを書き換えない。
    """
    if key not in _KEPT:
        _KEPT[key] = fn()
    return _KEPT[key]


def run_legs(legs: dict, ctx, quiet: bool) -> tuple:
    failed, checked = [], 0
    for name, fn in legs.items():
        try:
            res = fn(ctx)
        except Exception:
            res = [("例外で止まった: " + traceback.format_exc(limit=4).strip().splitlines()[-1], False)]
        checked += len(res)
        bad = [what for what, ok in res if not ok]
        if bad:
            failed.append(name)
        if not quiet:
            print(f"[{name}]")
            for what, ok in res:
                print(f"  {'○' if ok else '✕'} {what}")
    return failed, checked


def _child(script: Path, name: str):
    env = dict(os.environ, BREAK=name)
    return subprocess.run([sys.executable, str(script)], capture_output=True, text=True, env=env,
                          timeout=300, check=False)


def drill_jobs() -> int:
    """対照の子を何本並べるか。`LEGS_JOBS` で変えられる（混んだ箱なら 1）。

    1本ずつだと、brief_selftest（対照74個）が回し役の1本の上限（300秒）を越えた（PR #1283 の CI）。並べても子どうしは
    同じ物を書き壊さない: 置き場は子ごとに TemporaryDirectory・mkdtemp で別にし、brief.py の字幕の控え
    （brief-corpus-*.txt）は pid つきの写しに書いてから os.replace で差し替える。足を足すとき、子どうしで同じ道に
    書くなら、先に置き場を分ける（並べた子が互いの書きかけを読むと、守りと関係の無い足が落ちて対照が外れる）。
    """
    try:
        n = int(os.environ.get("LEGS_JOBS", ""))
    except ValueError:
        n = min(4, os.cpu_count() or 1)
    return max(1, n)


def broken(name: str, legs: dict, cuts: dict, setup) -> int:
    """対照の子の中身: 守りを1つ外した道具で足を全部回し、落ちた足の名前を出す。"""
    failed, checked = run_legs(legs, setup(name), quiet=True)
    print("LEGS_FAILED " + json.dumps(sorted(failed)))
    return 2 if checked == 0 else (1 if failed else 0)


CHILD_SEC = 300   # 子1本の上限（`_child` と同じ）


def _fork(name: str, legs: dict, cuts: dict, setup, fresh: set) -> tuple:
    """自分の写しを1つ作り、その中で対照を1つ回す。`(pid, 出した字を受けるファイル)`。

    **起こし直す（`_child`）のと同じ所から始める**: 足を回す前に読んでいた部品（`fresh`）のほかの、このリポジトリの部品を
    忘れてから読み直す。忘れないと、外す字のある道具を読み直しても、親が先に読んだ別の道具が外す前のほうを握ったままになる。
    """
    out = tempfile.TemporaryFile()
    sys.stdout.flush()
    sys.stderr.flush()
    pid = os.fork()
    if pid:
        return pid, out
    rc = 1
    try:
        os.dup2(out.fileno(), 1)
        os.dup2(out.fileno(), 2)
        sys.stdout = open(1, "w", encoding="utf-8", closefd=False)
        sys.stderr = open(2, "w", encoding="utf-8", closefd=False)
        os.environ["BREAK"] = name
        root = str(Path(__file__).resolve().parents[3]) + os.sep
        for k in [k for k, m in sys.modules.items() if k not in fresh and str(getattr(m, "__file__", "") or "").startswith(root)]:
            del sys.modules[k]
        rc = broken(name, legs, cuts, setup)
    except SystemExit as e:
        rc = e.code if isinstance(e.code, int) else 1
    except BaseException:
        traceback.print_exc()
    finally:
        try:
            sys.stdout.flush()
            sys.stderr.flush()
        finally:
            os._exit(rc)   # 親の後始末（atexit・一時置き場）を子で走らせない


def _forked(legs: dict, cuts: dict, setup, fresh: set):
    """対照を `drill_jobs()` 本まで並べて回し、対照の並び順に `(名前, 終了コード, 出した字)` を返す。"""
    todo, alive, done = list(cuts), {}, {}
    for want in cuts:
        while want not in done:
            while todo and len(alive) < drill_jobs():
                name = todo.pop(0)
                pid, out = _fork(name, legs, cuts, setup, fresh)
                alive[pid] = (name, out, time.monotonic())
            for pid, (name, out, t0) in list(alive.items()):
                got, st = os.waitpid(pid, os.WNOHANG)
                if not got:
                    if time.monotonic() - t0 > CHILD_SEC:
                        os.kill(pid, signal.SIGKILL)
                    continue
                out.seek(0)
                done[name] = (os.waitstatus_to_exitcode(st), out.read().decode("utf-8", "replace"))
                out.close()
                del alive[pid]
            if want not in done:
                time.sleep(0.01)
        yield want, *done.pop(want)


def drill(script: Path, cuts: dict, forked=None) -> list:
    print("[対照] 守りを1つずつ外すと、その足だけが落ちるか")
    bad = []

    def judge(name, rc, text):
        fname, _, _, want, why = cuts[name]
        line = [ln for ln in text.splitlines() if ln.startswith("LEGS_FAILED ")]
        got = set(json.loads(line[-1][len("LEGS_FAILED "):])) if line else None
        hit = got == set(want) and rc == 1
        shown = sorted(got) if got is not None else "（読めない: " + text.strip()[-300:] + "）"
        print(f"  {'○' if hit else '✕'} BREAK={name}（{fname}: {why}）→ 落ちた足 {shown}（欲しいのは {sorted(want)}）",
              flush=True)
        if not hit:
            bad.append(name)

    if forked is not None:
        for name, rc, text in forked:
            judge(name, rc, text)
        return bad
    # 子は並べて回し、出すのは対照の並び順のまま（上から順に、終わるのを待って1行ずつ）
    with ThreadPoolExecutor(max_workers=drill_jobs()) as pool:
        runs = {name: pool.submit(_child, script, name) for name in cuts}
        for name in cuts:
            r = runs[name].result()
            judge(name, r.returncode, r.stdout + r.stderr)
    return bad


def main(script: Path, legs: dict, cuts: dict, setup, fork: bool = False) -> int:
    """`setup(対照の名前か None)` が、足に渡すもの（読み込んだ道具など）を返す。

    `fork=True` は、対照の子を起こし直さずに自分の写しで回す（`_fork`）。対照が100を越える自己テストは、子の1本ずつが
    標準の部品の読み込みと、**外した字に関わらない答え**（別に起こした道具の終了コード・字幕の置き場の全部の字）を
    取り直すだけで時間の半分を使い、混んだ実行機の日に検査ぜんぶの上限へ届いた（2026-12-23。brief 246秒・lint 155秒）。
    写しなら、そういう答えを自己テストの側の控えに置いておけば、子がそのまま引き継ぐ。
    **控えに置いてよいのは、外した字に関わらない答えだけ。** 自己テストが読み込まれたときに作る一時置き場へ書く
    ものには使わない（写しどうしが同じ所へ書く）。手で回す `BREAK=<名前>` は、どちらでも起こし直した形で回る。

    終了コード 0=足が全部通り、対照も全部その足だけを落とした / 1=どちらかが外れた / 2=数えるものが無い。
    """
    brk = os.environ.get("BREAK", "")
    if brk:
        if brk not in cuts:
            print(f"✕ BREAK={brk} という対照は無い（{' / '.join(cuts)}）")
            return 2
        return broken(brk, legs, cuts, setup)
    fresh = set(sys.modules)
    failed, checked = run_legs(legs, setup(None), quiet=False)
    print()
    bad = drill(script, cuts, _forked(legs, cuts, setup, fresh) if fork and hasattr(os, "fork") else None)
    print()
    if checked == 0:
        print("✕ 1つも数えなかった。**「通りました」とは言わない**")
        return 2
    if failed or bad:
        if failed:
            print(f"✕ 落ちた足: {' / '.join(failed)}")
        if bad:
            print(f"✕ 対照が外れた: {' / '.join(bad)}（外しても、その足だけが落ちる形になっていない）")
        return 1
    print(f"○ {len(legs)}本の足（{checked}件）が通り、守り {len(cuts)}個を1つずつ外すと、その足だけが落ちた")
    return 0
