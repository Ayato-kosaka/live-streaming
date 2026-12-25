"""**master を取り込んだ push で、もう済んだ依頼をもう一度回さないか**を見る見張り。

作業枝に master を取り込んで押すと、GitHub の compare には master から来た依頼も並ぶ。どれも出した枝で
もう回し終えたものなのに、前は新しい依頼と数えていた。2026-12-25 の #1998 で、取り込みは 99本で断って
PR の頭が赤くなり、付箋は2件ぶんの暗号文を、段の動画は焼き直しを、その PR の枝に積もうとした。

当てるもの:
1. 取り込み・付箋・プレビュー・数字・素材の受け口が、master に同じ中身で在る依頼を拾わず、書き換えた依頼と
   新しい依頼は拾う
2. master の側を読めないとき（置き場がまだ無い・口が落ちた）は、何も外さない
3. 書き出しは、済んだ依頼だけの push を Idle（赤くしない）で終える
4. 段の動画は、master と同じ台本だけの push で焼く段が 0・表の終了コードが 0。直した台本は焼く
対照: 外す口を潰すと 1・3・4 が落ちる

    python3 tools/shorts/ingest/settled_selftest.py
"""
from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import os
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHORTS = HERE.parent
REPO = HERE.parents[2]
sys.path.insert(0, str(HERE))
import plan  # noqa: E402

fails: list[str] = []


def check(name: str, ok: bool) -> None:
    print(("○ " if ok else "✕ ") + name)
    if not ok:
        fails.append(name)


def load(name: str, path: Path):
    """同じ名前（serve.py・run.py）の道具を、取り違えずに読む"""
    sys.path.insert(0, str(path.parent))
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


class Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def world(td: Path, d: str, *, readable: bool = True) -> Path:
    """old.json は master と同じ中身・fixed.json は書き換えた・new.json は新しい、の push を作る"""
    root = td / "root"
    (root / d).mkdir(parents=True)
    body = {"old": b"{}\n", "fixed": b'{"a": 2}\n', "new": b'{"n": 1}\n'}
    for n, b in body.items():
        (root / d / f"{n}.json").write_bytes(b)
    was = td / "was.json"
    was.write_bytes(b'{"a": 1}\n')
    tree = [{"path": "old.json", "type": "blob", "sha": plan.blob_sha(root / d / "old.json")},
            {"path": "fixed.json", "type": "blob", "sha": plan.blob_sha(was)}]
    ev = td / "event.json"
    ev.write_text(json.dumps({"before": "a" * 40, "after": "b" * 40, "repository": {"default_branch": "master"}}))
    os.environ.update(GITHUB_EVENT_PATH=str(ev), GITHUB_EVENT_NAME="push", GITHUB_REPOSITORY="o/r",
                      GITHUB_REF_NAME="claude/selftest", GITHUB_OUTPUT=str(td / "out.txt"))

    def fake(req, timeout=30):
        u = urllib.parse.unquote(req.full_url)
        if "/compare/" in u:
            return Resp(json.dumps({"files": [{"filename": f"{d}/{n}.json", "status": "added"}
                                              for n in fake.touched]}).encode())
        if readable and u.endswith(f"/git/trees/master:{d}"):
            return Resp(json.dumps({"tree": tree}).encode())
        raise urllib.error.HTTPError(u, 404, "Not Found", None, None)

    fake.touched = list(body)
    urllib.request.urlopen = fake
    return root


def quiet(fn):
    with contextlib.redirect_stdout(io.StringIO()):
        return fn()


def names(files) -> list[str]:
    return sorted(Path(f).stem for f in files)


def run() -> None:
    fails.clear()
    order = load("st_order", SHORTS / "stickies/order.py")
    preq = load("st_preq", SHORTS / "preview/req.py")
    metrics = load("st_metrics", SHORTS / "metrics/serve.py")
    upload = load("st_upload", SHORTS / "upload/serve.py")

    def by_reader(mod):
        got: list[str] = []
        mod.read_request = lambda req, origin: got.append(origin) or {}
        mod.requests_now()
        return got

    doors = [("取り込み", plan, "shorts/requests", plan.changed_requests),
             ("付箋", order, "shorts/stickies", order.changed_requests),
             ("プレビュー", preq, "shorts/preview", preq.changed_requests),
             ("数字", metrics, "shorts/metrics", lambda: by_reader(metrics)),
             ("素材の受け口", upload, "shorts/upload", lambda: by_reader(upload))]
    for label, mod, d, fn in doors:
        with tempfile.TemporaryDirectory() as t:
            mod.ROOT = world(Path(t), d)
            got = names(quiet(fn))
            check(f"{label}: 済んだ依頼は拾わず、書き換えと新しい依頼は拾う（{got}）", got == ["fixed", "new"])

    with tempfile.TemporaryDirectory() as t:
        plan.ROOT = world(Path(t), "shorts/requests", readable=False)
        got = names(quiet(plan.changed_requests))
        check(f"master の側を読めなければ、何も外さない（{got}）", got == ["fixed", "new", "old"])

    remote = load("st_remote", SHORTS / "render/remote.py")
    with tempfile.TemporaryDirectory() as t:
        remote.ROOT = world(Path(t), "shorts/render")
        urllib.request.urlopen.touched = ["old"]
        remote.read_request = lambda req, origin: {"name": "x"}
        try:
            quiet(remote.the_request)
            got = "書き出そうとした"
        except Exception as e:  # noqa: BLE001
            got = type(e).__name__
        check(f"書き出し: 済んだ依頼だけの push は Idle（{got}）", got == "Idle")

    fx = load("st_fx", REPO / "tools/alert-theme/fx_ci/run.py")
    here = sorted((REPO / fx.FX_DIR).rglob("t*_*.py"))[0]
    rel = here.relative_to(REPO).as_posix()
    for same, label in ((True, "master と同じ台本だけなら焼かない"), (False, "直した台本は焼く")):
        sha = plan.blob_sha(here) if same else "0" * 40

        def api(path):
            if "/compare/" in path:
                return {"files": [{"filename": rel}]}
            if "/git/trees/" in path:
                return {"tree": [{"path": rel[len(fx.FX_DIR) + 1:], "type": "blob", "sha": sha}]}
            return []

        fx.gh_api = api
        got = {}
        fx.out = lambda **kv: got.update(kv)
        os.environ.update(EVENT="push", REF_NAME="claude/selftest", BEFORE="a" * 40, SHA="b" * 40)
        quiet(lambda: fx.cmd_plan(None))
        os.environ.update(TIERS=got["tiers"], NOTES=got["notes"])
        with tempfile.TemporaryDirectory() as t:
            o = type("O", (), {"res": t, "out": str(Path(t) / "d.md")})
            code = quiet(lambda: fx.cmd_digest(o))
        ok = (got["tiers"] == "[]" and code == 0) if same else got["tiers"] != "[]"
        check(f"段の動画: {label}（段 {got['tiers']}・終了 {code}）", ok)
        if same:
            os.environ["NOTES"] = ""
            with tempfile.TemporaryDirectory() as t:
                o = type("O", (), {"res": t, "out": str(Path(t) / "d.md")})
                check("段の動画: 断り書きの無い 0段は、いまも赤", quiet(lambda: fx.cmd_digest(o)) == 1)


def main() -> int:
    run()
    real = list(fails)
    # 対照: 「済んだ」を見る口を潰すと落ちるか
    keep = plan.blob_sha
    src = plan.in_default
    plan.in_default = lambda files, root: set()
    print("--- 対照（外す口を潰す）")
    with contextlib.redirect_stdout(io.StringIO()):
        run()
    broke = list(fails)
    plan.in_default, plan.blob_sha = src, keep
    fails[:] = real
    check(f"対照: 外す口を潰すと、受け口5つと書き出しが落ちる（{len(broke)}件）", len(broke) == 6)
    print(f"\n{'✕ ' + str(len(fails)) + '件' if fails else '○ 全部通った'}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
