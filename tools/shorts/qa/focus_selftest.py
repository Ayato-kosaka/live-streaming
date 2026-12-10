"""画の物差し（`focus.py`）と、品質チェックの `sharpness`・`hook_picture` が落ちるときに落ちるか（#1690）。

    python3 tools/shorts/qa/focus_selftest.py

作り物の動画（ffmpeg の testsrc2）で回す。**くっきりした画は通り、同じ画をぼかすと落ちる**のが対照の組。
- `sharp`: くっきりは通る・ぼかした同じ画は落ちる（`sharpness` と `hook_picture` の両方）
- `motion`: 横にだけ流した画は `motion_ratio` が線より下・元の画は上
- `shake`: 一定の速さで流す画は `shake_px` が線より下・細かく揺らした画は上
- `mask`: ぼけた地に縁のくっきりした字を置いた画は、字の升を外すと鮮明さが線より下（外さなければ上）
- `light`: 暗い画は暗い・ふつうの画は暗くない・一色の画は「平ら」
- `res`: 横長 1440x1080 は粗い（608px）・縦の 1080x1920 は粗くない
- `face`: 0〜3秒の小さな顔（画の幅の 1〜2割）は `hook_picture` が「人が見る」・大きな顔（本人の自撮りの大きさ）は何も言わない
  （顔の検出器が無い箱では飛ばして、そう書く）

終了コード 0=思ったとおり / 1=思ったとおりでない / 2=数えるものが無い（ffmpeg・OpenCV）。
"""
from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

FACE = HERE / "assets" / "face_public_domain.jpg"
RESULTS: list = []


def ok(name: str, cond: bool, note: str = "") -> None:
    RESULTS.append((name, bool(cond)))
    print(f"  {'○' if cond else '✕'} {name}" + (f"（{note}）" if note else ""))


def ffmpeg(args: list) -> None:
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True, timeout=300)


def make(out: Path, vf: str | None = None, face: tuple | None = None, secs: float = 4.0) -> Path:
    """testsrc2 の縦 1080x1920。vf はかける絵の加工、face は (幅, 高さ, x, y) で 0.5〜2.5秒に顔を重ねる。"""
    src = ["-f", "lavfi", "-i", f"testsrc2=size=1080x1920:rate=30:duration={secs}"]
    if face:
        w, h, x, y = face
        chain = f"[1:v]scale={w}:{h}[f];[0:v][f]overlay={x}:{y}:enable='between(t,0.5,2.5)'"
        if vf:
            chain += f",{vf}"
        args = [*src, "-loop", "1", "-t", str(secs), "-i", str(FACE), "-filter_complex", chain]
    else:
        args = [*src] + (["-vf", vf] if vf else [])
    ffmpeg([*args, "-t", str(secs), "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", "-an", str(out)])
    return out



def main() -> int:
    try:
        import cv2
        import numpy as np
    except ImportError:
        print("✕ 回せない: OpenCV・numpy が無い")
        return 2
    if not shutil.which("ffmpeg"):
        print("✕ 回せない: ffmpeg が無い")
        return 2
    import check as C
    import focus as F
    from common import FAIL, HUMAN, NA, PASS

    tmp = Path(tempfile.mkdtemp(prefix="focus_selftest_"))
    try:
        sharp = make(tmp / "sharp.mp4")
        blur = make(tmp / "blur.mp4", "gblur=sigma=9")

        print("[sharp]")
        cs, cb = C.make_ctx(sharp, None), C.make_ctx(blur, None)
        rs, rb = F.check_sharpness(cs), F.check_sharpness(cb)
        ok("くっきりした作り物の動画は sharpness を通る", rs["status"] == PASS, rs["summary"])
        ok("同じ動画をぼかすと sharpness が落ちる", rb["status"] == FAIL, rb["summary"])
        hs, hb = F.check_hook(cs), F.check_hook(cb)
        ok("くっきりした動画は hook_picture のピントで落ちない",
           hs["status"] in (PASS, NA) and not any("ピント" in p for p in hs.get("problems") or []), hs["summary"])
        ok("ぼかした動画は hook_picture がピントで落とす",
           hb["status"] == FAIL and any("ピント" in p for p in hb.get("problems") or []), hb["summary"])
        ok("check.py の表に sharpness・hook_picture が在る（下書きでも回る）",
           {"sharpness", "hook_picture"} <= set(C.CHECKS) and {"sharpness", "hook_picture"} <= set(C.DRAFT_CHECKS))

        # `sharpness` は focus.py（ぼけ・ぶれ）と sharp.py（粗い配信の画。F-094）を1つの id で見る（2026-12-10 に寄せた）。
        # どちらかが落ちれば落ち・線はそれぞれのまま・下書きでは sharp.py を測らない
        print("[unified]")
        import sharp as S

        def stub(status):
            return lambda ctx: {"id": "sharpness", "title": status, "status": status, "summary": status,
                                "measured": {"n": 1}, "thresholds": {"t": 1}, "problems": [status], "artifacts": []}
        real = (F.check_sharpness, S.check)
        try:
            got = {}
            for fs, ss in ((PASS, FAIL), (FAIL, PASS), (PASS, PASS), (NA, FAIL), (PASS, HUMAN)):
                F.check_sharpness, S.check = stub(fs), stub(ss)
                got[(fs, ss)] = C.CHECKS["sharpness"](cs)
            F.check_sharpness, S.check = stub(PASS), stub(FAIL)
            draft = C.CHECKS["sharpness"](C.Ctx(**{**cs.__dict__, "plan": {"draft": True}}))
        finally:
            F.check_sharpness, S.check = real
        ok("check.py の sharpness は、sharp.py だけが落としても落ちる", got[(PASS, FAIL)]["status"] == FAIL)
        ok("focus.py だけが落としても落ちる", got[(FAIL, PASS)]["status"] == FAIL)
        ok("両方通れば通る・片方が人が見るなら人が見る・片方が測れなくても、もう片方の落ちで落ちる",
           got[(PASS, PASS)]["status"] == PASS and got[(PASS, HUMAN)]["status"] == HUMAN and got[(NA, FAIL)]["status"] == FAIL)
        ok("数と線は focus・stream に分けて残る", set(got[(PASS, FAIL)]["measured"]) == {"focus", "stream"}
           and set(got[(PASS, FAIL)]["thresholds"]) == {"focus", "stream"})
        ok("下書きでは sharp.py を測らない（focus.py だけで決める）", draft["status"] == PASS and "stream" not in draft["measured"])

        # 1コマを取り出して、加工の組で数を比べる
        rgb = F.read_frames(sharp, [1.0])[0][1]
        base = F.frame_metrics(rgb)

        print("[motion]")
        streak = cv2.blur(rgb, (41, 1))
        ms = F.frame_metrics(streak)
        ok(f"横にだけ流した画は motion_ratio が線 {F.LINES['motion_ratio']} より下",
           ms["motion_ratio"] < F.LINES["motion_ratio"], f"{ms['motion_ratio']}")
        ok("元の画は線より上", base["motion_ratio"] >= F.LINES["motion_ratio"], f"{base['motion_ratio']}")

        print("[shake]")
        g = F.gray_of(rgb)
        H, W = g.shape
        rng = np.random.default_rng(7)

        def shifted(dx, dy):
            M = np.float32([[1, 0, dx], [0, 1, dy]])
            return cv2.warpAffine(g, M, (W, H), borderMode=cv2.BORDER_REFLECT)
        pan = [shifted(3 * i, 0) for i in range(12)]
        jit = [shifted(*rng.uniform(-12, 12, 2)) for _ in range(12)]
        sp, sj = F.shake_px(pan), F.shake_px(jit)
        ok(f"一定の速さで流す画は shake_px が線 {F.LINES['shake_px']} より下", sp < F.LINES["shake_px"], f"{sp}")
        ok("細かく揺らした画は線より上", sj > F.LINES["shake_px"], f"{sj}")

        print("[mask]")
        soft = cv2.GaussianBlur(rgb, (0, 0), 9)
        cap = soft.copy()
        for i, word in enumerate(["SHORT", "TITLE"]):
            org = (40, 380 + 140 * i)
            cv2.putText(cap, word, org, cv2.FONT_HERSHEY_SIMPLEX, 3.2, (0, 0, 0), 22, cv2.LINE_AA)
            cv2.putText(cap, word, org, cv2.FONT_HERSHEY_SIMPLEX, 3.2, (255, 255, 255), 8, cv2.LINE_AA)
        with_mask = F.frame_metrics(cap)
        without = F.frame_metrics(cap, use_text_mask=False)
        ok("ぼけた地に字を置いた画: 字の升を外すと線より下", with_mask["sharp"] < F.LINES["sharp_floor"], f"{with_mask['sharp']}")
        ok("字の升を外さないと線より上に出る（外すことの意味）", without["sharp"] >= F.LINES["sharp_floor"], f"{without['sharp']}")

        print("[light]")
        dark = (rgb.astype(np.float32) * 0.12).astype(np.uint8)
        ed, eb = F.frame_metrics(dark)["exposure"], base["exposure"]
        ok("暗くした画は暗い", ed["mean"] < F.LINES["dark_mean"], f"平均 {ed['mean']}")
        ok("元の画は暗くない", eb["mean"] >= F.LINES["dark_mean"], f"平均 {eb['mean']}")
        one = np.full_like(rgb, 128)
        ok("一色の画は「平ら」（鮮明さを判定しない）", F.frame_metrics(one)["flat"] is True)
        ok("元の画は平らでない", base["flat"] is False)

        print("[res]")
        ok("横長 1440x1080 は粗い（9:16 に切ると 608px）", F.effective_short(1440, 1080) < F.LINES["effective_short"],
           f"{F.effective_short(1440, 1080)}")
        ok("縦の 1080x1920 は粗くない", F.effective_short(1080, 1920) >= F.LINES["effective_short"])
        ok("配信の 720x1280 は粗い", F.effective_short(720, 1280) < F.LINES["effective_short"])

        print("[face]")
        if F.detector_name() == "none":
            print("  - 顔の検出器が無い（飛ばす。CI は OpenCV 4 の Haar で回る）")
        else:
            small = make(tmp / "small_face.mp4", face=(170, 200, 160, 260))
            big = make(tmp / "big_face.mp4", face=(680, 800, 200, 300))
            r1, r2 = F.check_hook(C.make_ctx(small, None)), F.check_hook(C.make_ctx(big, None))
            ok("0〜3秒の小さな顔（知らない人）は hook_picture が「人が見る」にする（動物の顔の誤検出があるので落とさない）",
               r1["status"] == HUMAN and any("知らない人" in p for p in r1.get("problems") or []), r1["summary"])
            seen = r2["measured"].get("faces") or []
            ok("大きな顔（本人の自撮りの大きさ）では何も言わない（顔は見つかっている）",
               r2["status"] == PASS and bool(seen), f"{r2['summary']}・顔 {len(seen)}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    bad = [n for n, good in RESULTS if not good]
    print(f"\n{'○' if not bad else '✕'} {len(RESULTS) - len(bad)}/{len(RESULTS)}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
