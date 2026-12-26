"""`archive_thumb.py` の見張り。網へは出ない。`BREAK=before|channel|same` で壊して、落ちるかも見られる"""
from __future__ import annotations

import io
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import archive_thumb as T  # noqa: E402
from PIL import Image  # noqa: E402

BREAK = os.environ.get("BREAK", "")
bad = 0


def ok(cond: bool, what: str) -> None:
    global bad
    bad += not cond
    print(("○" if cond else "✕"), what)


def raises(fn) -> bool:
    try:
        fn()
    except ValueError:
        return True
    return False


def jpg(w=1280, h=720, c=(200, 30, 30), q=90, fmt="JPEG") -> bytes:
    im = Image.new("RGB", (w, h), c)
    im.paste((20, 200, 60), (0, 0, w // 2, h // 3))
    b = io.BytesIO()
    im.save(b, fmt, **({"quality": q} if fmt == "JPEG" else {}))
    return b.getvalue()


A, B = "AAAAAAAAAAA", "BBBBBBBBB-_"
ok(T.ids_of(f" {A}, {B} {A}\n") == [A, B], "動画ID を分けて、重なりを1つにする")
ok(raises(lambda: T.ids_of("")), "空は止める")
ok(raises(lambda: T.ids_of(f"{A} ../../x")), "形の違う ID は止める")
ok(raises(lambda: T.ids_of(" ".join(f"{i:011d}" for i in range(T.MAX_RUN + 1)))), "多すぎたら止める")

with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    (root / "set").mkdir()
    (root / "before").mkdir()
    (root / "set" / f"{A}.jpg").write_bytes(jpg())
    if BREAK == "before":
        (root / "before" / f"{A}.jpg").write_bytes(jpg())
    ok(T.image_of("set", A, root)[:2] == b"\xff\xd8", "正しい絵は通る")
    ok(raises(lambda: T.image_of("before", A, root)), "替える前の絵が無ければ止める")
    (root / "set" / f"{B}.jpg").write_bytes(jpg(1280, 960))
    ok(raises(lambda: T.image_of("set", B, root)), "16:9 でない絵は止める")
    (root / "set" / f"{B}.jpg").write_bytes(jpg(640, 360))
    ok(raises(lambda: T.image_of("set", B, root)), "小さい絵は止める")
    (root / "set" / f"{B}.jpg").write_bytes(jpg(fmt="PNG"))
    ok(raises(lambda: T.image_of("set", B, root)), "JPEG でない絵は止める")

v = {"id": A, "snippet": {"channelId": T.CHANNEL}, "live": "none", "privacy": "public"}
ok(T.ready([v], [A]) == [], "自分の公開のアーカイブは替えられる")
ok(len(T.ready([v], [A, B])) == 1, "見つからない動画は止める")
other = {**v, "snippet": {"channelId": T.CHANNEL if BREAK == "channel" else "UCother"}}
ok(len(T.ready([other], [A])) == 1, "よそのチャンネルの動画は止める")
ok(len(T.ready([{**v, "live": "live"}], [A])) == 1, "配信中は止める")
ok(len(T.ready([{**v, "privacy": "private"}], [A])) == 1, "公開していない動画は止める")

new, old = jpg(), jpg(c=(30, 30, 200))
ok(T.gap(new, jpg(q=60)) <= T.SAME, "圧縮し直しただけなら、同じ絵と読む")
ok(T.gap(new, new if BREAK == "same" else old) > T.SAME, "別の絵は、違うと読む")
seen: list[int] = []


def later(_v: str) -> bytes:
    seen.append(1)
    return new if len(seen) >= 3 else old


ok(T.settle({A: new}, later, lambda _s: None) == {} and len(seen) == 3, "公開の絵が替わるまで待つ")
ok(list(T.settle({A: new}, lambda _v: old, lambda _s: None)) == [A], "替わらないままなら、残りとして返す")

for p in sorted((T.THUMBS / "set").glob("*.jpg")):
    ok(not raises(lambda: (T.ids_of(p.stem), T.image_of("set", p.stem), T.image_of("before", p.stem))),
       f"置いてある絵 {p.stem} は、替える前の絵とそろっている")

print("落ちた", bad)
sys.exit(1 if bad else 0)
