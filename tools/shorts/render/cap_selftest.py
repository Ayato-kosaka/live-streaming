#!/usr/bin/env python3
"""`remote.py up` の1本の書き出しの上限（帳面 F-085・#396）の見張り。手元だけで回る（Actions にも EC2 にも触らない）。

- 同じ指示書の本番を上限（2回）まで頼んだら、次は止める。下書き（3回）は別に数える
- 回が違えば（同じ edit_w1216.json の名前でも）別に数える
- --over-cap に理由があれば止めず、控えに理由を残す
- 作業箱の場所が変わっても（/dev/shm が消えて作り直しても）同じ指示書は同じ鍵
"""
import json
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import remote  # noqa: E402


def edit_at(root: Path, video: str, plan: str = "w1216") -> Path:
    p = root / "shorts" / "videos" / video / plan / f"edit_{plan}.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text("{}", encoding="utf-8")
    return p


def main() -> int:
    ok = True

    def say(what, cond):
        nonlocal ok
        ok &= bool(cond)
        print(f"  {'○' if cond else '✕'} {what}")
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        out = td / "render"
        out.mkdir()
        a = edit_at(td / "wt1", "Bh9SiYFRLiY")
        b = edit_at(td / "wt1", "6x-2NvUNKrI")
        for i in range(remote.CAP["final"]):
            say(f"本番 {i + 1} 回目は通す", not remote.cap_stop(out, [str(a)], False, ""))
            remote.cap_note(out, [str(a)], f"bh9-v{i + 1}", False, "")
        say("本番の上限の次は止める", remote.cap_stop(out, [str(a)], False, ""))
        say("下書きは別に数える（本番の上限のあとでも、下書き1回目は通す）", not remote.cap_stop(out, [str(a)], True, ""))
        say("回が違えば別に数える（同じ edit_w1216.json の名前でも）", not remote.cap_stop(out, [str(b)], False, ""))
        say("--over-cap に理由があれば止めない", not remote.cap_stop(out, [str(a)], False, "あやとの直しで画を2つ替える"))
        remote.cap_note(out, [str(a)], "bh9-v4", False, "あやとの直しで画を2つ替える")
        rows = [json.loads(x) for x in (out / remote.CAP_LOG).read_text(encoding="utf-8").splitlines()]
        say("控えに越えた理由が残る", rows[-1]["over_cap"] == "あやとの直しで画を2つ替える")
        moved = edit_at(td / "wt2-recreated", "Bh9SiYFRLiY")
        say("作業箱を作り直しても、同じ指示書は同じ鍵（止まったまま）", remote.cap_stop(out, [str(moved)], False, ""))
        say("鍵は回・版・指示書の名前", remote.cap_key(a) == "Bh9SiYFRLiY/w1216/w1216")
        say("控えが無ければ0回", remote.cap_count(td / "none", "x/y/z", False) == 0)
    print("○ 書き出しの上限の見張りが通った" if ok else "✕ 書き出しの上限の見張りが落ちた")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
