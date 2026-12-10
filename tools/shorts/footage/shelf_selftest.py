"""素材の棚（`shelf.py`）が、足切りの線より下の画を外し、くっきりした画を上に並べるか（#1690）。

    python3 tools/shorts/footage/shelf_selftest.py

作り物の画（ffmpeg の testsrc2）で回す。**くっきりした画は棚に入り、同じ画をぼかす・暗くする・横長で粗くする・揺らすと外れる**のが対照の組。
- `image`: くっきり（入る・フックに使える）／少しだけ柔らかい（入るが下）／ぼかした（ぼけ）／暗い（暗い）／横長 1440x1080（粗い）
- `video`: くっきりした6秒は 2秒の窓3つが入る／ぼかした6秒は全部ぼけで外れる／細かく揺らした6秒は手ぶれで外れる
- `index`: 撮影の素材の台帳から、その配信に結んだ素材だけを足す（手元に写しの無いものは footage_missing）
- `refuse`: 置き場がリポジトリの中なら断る・<種類>=<道> の形でなければ断る・台帳が無ければ黙らずに言う

終了コード 0=思ったとおり / 1=思ったとおりでない / 2=数えるものが無い（ffmpeg・OpenCV・Pillow）。
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
RESULTS: list = []


def ok(name: str, cond: bool, note: str = "") -> None:
    RESULTS.append((name, bool(cond)))
    print(f"  {'○' if cond else '✕'} {name}" + (f"（{note}）" if note else ""))


def ff(*args) -> None:
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True, timeout=300)


def still(out: Path, size: str = "1080x1920", vf: str | None = None) -> Path:
    ff("-f", "lavfi", "-i", f"testsrc2=size={size}:rate=1:duration=1", *(["-vf", vf] if vf else []), "-frames:v", "1", str(out))
    return out


def clip(out: Path, vf: str | None = None, size: str = "1080x1920") -> Path:
    ff("-f", "lavfi", "-i", f"testsrc2=size={size}:rate=30:duration=6", *(["-vf", vf] if vf else []),
       "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", str(out))
    return out


def shelf(*args) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, str(HERE / "shelf.py"), *map(str, args)],
                          capture_output=True, text=True, timeout=900, check=False)


def main() -> int:
    try:
        import cv2  # noqa: F401
        import numpy  # noqa: F401
        import PIL  # noqa: F401
    except ImportError:
        print("✕ 回せない: OpenCV・numpy・Pillow が無い")
        return 2
    if not shutil.which("ffmpeg"):
        print("✕ 回せない: ffmpeg が無い")
        return 2
    tmp = Path(tempfile.mkdtemp(prefix="shelf_selftest_"))
    try:
        src = tmp / "src"
        src.mkdir()
        print("[image]")
        still(src / "a_sharp.png")
        still(src / "b_soft.png", vf="gblur=sigma=0.5")
        still(src / "c_blur.png", vf="gblur=sigma=10")
        still(src / "d_dark.png", vf="lutrgb=r=val*0.15:g=val*0.15:b=val*0.15")
        still(src / "e_wide.png", size="1440x1080")
        r = shelf("--out", tmp / "o1", f"photo={src}")
        d = json.loads((tmp / "o1" / "shelf.json").read_text(encoding="utf-8")) if r.returncode in (0, 1) else {}
        keep = {Path(c["file"]).name: c for c in d.get("items") or []}
        exc = {Path(c["file"]).name: c["excluded"] for c in d.get("excluded") or []}
        ok("棚の JSON と一覧の絵ができる", r.returncode == 0 and (tmp / "o1" / "shelf.jpg").exists(), r.stderr.strip()[-120:])
        ok("くっきりした画が1番で、フックに使える", keep.get("a_sharp.png", {}).get("rank") == 1 and keep["a_sharp.png"]["hook_ok"])
        ok("少しだけ柔らかい画は入るが、くっきりより下",
           "b_soft.png" in keep and keep["b_soft.png"]["score"] < keep["a_sharp.png"]["score"],
           f"{keep.get('b_soft.png', {}).get('score')} < {keep.get('a_sharp.png', {}).get('score')}")
        ok("ぼかした画は「ぼけ」で外れる", any(w.startswith("ぼけ") for w in exc.get("c_blur.png", [])), f"{exc.get('c_blur.png')}")
        ok("暗い画は「暗い」で外れる", any(w.startswith("暗い") for w in exc.get("d_dark.png", [])), f"{exc.get('d_dark.png')}")
        ok("横長 1440x1080 は「粗い」で外れる", any(w.startswith("粗い") for w in exc.get("e_wide.png", [])), f"{exc.get('e_wide.png')}")
        ok("外した画は excluded.jpg に並ぶ", (tmp / "o1" / "excluded.jpg").exists())

        print("[video]")
        vs = tmp / "vid"
        vs.mkdir()
        clip(vs / "sharp.mp4")
        clip(vs / "blur.mp4", vf="gblur=sigma=9")
        clip(vs / "shake.mp4", size="1240x2080",
             vf="crop=1080:1920:x='80+60*sin(n*2.1)':y='80+60*cos(n*2.9)'")
        r = shelf("--out", tmp / "o2", f"stream={vs}")
        d = json.loads((tmp / "o2" / "shelf.json").read_text(encoding="utf-8")) if (tmp / "o2" / "shelf.json").exists() else {}
        kept = [c for c in d.get("items") or [] if Path(c["file"]).name == "sharp.mp4"]
        ok("くっきりした6秒は、2秒の窓3つが棚に入る", len(kept) == 3, f"{len(kept)}")
        bl = [c for c in d.get("excluded") or [] if Path(c["file"]).name == "blur.mp4"]
        ok("ぼかした6秒は全部「ぼけ」で外れる", len(bl) == 3 and all(c["excluded"][0].startswith("ぼけ") for c in bl))
        sh = [c for c in d.get("excluded") or [] if Path(c["file"]).name == "shake.mp4"]
        ok("細かく揺らした6秒は「手ぶれ」で外れる", len(sh) >= 2 and all(any(w.startswith("手ぶれ") for w in c["excluded"]) for c in sh),
           f"{[c.get('shake_px') for c in sh]}")
        ok("揺らした動画は棚に残らない", not [c for c in d.get("items") or [] if Path(c["file"]).name == "shake.mp4"])

        print("[index]")
        store = tmp / "store"
        store.mkdir()
        shutil.copy(src / "a_sharp.png", store / "f1.png")
        idx = tmp / "index.json"
        idx.write_text(json.dumps({"items": [
            {"id": "f1", "ext": ".png", "stream": {"video": "VID00000001"}},
            {"id": "f2", "ext": ".mp4", "stream": {"video": "VID00000001"}},
            {"id": "f3", "ext": ".png", "stream": {"video": "OTHER000001"}}]}), encoding="utf-8")
        r = shelf("--out", tmp / "o3", "--stream-id", "VID00000001", "--footage-index", idx, "--footage-dir", store)
        d = json.loads((tmp / "o3" / "shelf.json").read_text(encoding="utf-8")) if (tmp / "o3" / "shelf.json").exists() else {}
        ok("台帳の、その配信に結んだ素材だけが候補に入る（種類は footage）",
           [(c["kind"], Path(c["file"]).name) for c in d.get("items") or []] == [("footage", "f1.png")])
        ok("手元に写しが無い素材は footage_missing", d.get("footage_missing") == ["f2"])

        print("[refuse]")
        inside = ROOT / "shorts" / "shelf_selftest_tmp"
        r = shelf("--out", inside, f"photo={src / 'a_sharp.png'}")
        ok("置き場がリポジトリの中なら断る（2）", r.returncode == 2 and not inside.exists())
        r = shelf("--out", tmp / "o4", f"nope={src}")
        ok("<種類>=<道> の形でなければ断る（2）", r.returncode == 2)
        r = shelf("--out", tmp / "o5", "--stream-id", "VID00000001", "--footage-index", tmp / "none.json",
                  f"photo={src / 'a_sharp.png'}")
        ok("台帳が無ければ、黙らずに言う", r.returncode == 0 and "台帳が無い" in r.stderr)
        r = shelf("--out", tmp / "o6", f"photo={src / 'c_blur.png'}")
        ok("全部外れたら 1（棚が空）", r.returncode == 1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        shutil.rmtree(ROOT / "shorts" / "shelf_selftest_tmp", ignore_errors=True)

    bad = [n for n, good in RESULTS if not good]
    print(f"\n{'○' if not bad else '✕'} {len(RESULTS) - len(bad)}/{len(RESULTS)}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
