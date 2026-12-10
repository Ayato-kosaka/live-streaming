"""録った動画の**明滅**を数える（WCAG 2.3.1 の「一般の閃光」の考え方を、配信の縦の録画に当てた簡易版）。

    python3 tools/alert-theme/flash_check.py <動画.mp4>... --json <結果.json>

## なぜ要るか

応援の配信エフェクトの試作（#1481）の決まりに「激しい点滅をしない」がある。花火の芯・きらめき・光の筋は、
目で見て「ちらつかない」と言っても数にならない（`docs/island-standards.md` 23.8）。録画そのものを数える。

## 数えかた

- 動画を 180×320 の灰色に縮めて、1コマずつ相対輝度（sRGB を直線に戻した値、0〜1）にする。縮めるので、
  小さな粒1つの明滅は薄まる（面積の小さい明滅は害が小さい、という WCAG の考え方と同じ向き）
- 画素ごとに、前の山（谷）から **0.1 以上**逆向きに動いたら「変化」1回（暗いほうが 0.8 未満のときだけ）。
  WCAG の閃光は「逆向きの変化の対」なので、変化 2 回で閃光 1 回
- どの 1 秒（30 コマ）を取っても、**閃光が 3 回を超えた（変化が 6 回を超えた）画素**が、10 度の視野に当たる
  区画（幅の 1/3 の正方形。半分ずつずらす）の **25% 以上**を占めたら ❌
- 参考に、1 秒に 1 回以上明滅した画素の面積の最大も出す（光の粒が多いほど大きい。線は引かない）

終了コード: 0 = 線の内 / 1 = 線を越えた動画がある / 2 = 読めなかった
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys

import numpy as np

W, H, FPS = 180, 320, 30
STEP = 0.1
DARK = 0.8
LIMIT_CHANGES = 6
AREA_LINE = 0.25


def frames(path: str) -> np.ndarray:
    cmd = ["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={FPS},scale={W}:{H},format=gray", "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    n = len(raw) // (W * H)
    v = np.frombuffer(raw[: n * W * H], np.uint8).reshape(n, H, W).astype(np.float32) / 255.0
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def changes(L: np.ndarray) -> np.ndarray:
    """コマごと・画素ごとの「変化」（前の山・谷から 0.1 以上逆向きに動いた）"""
    n = L.shape[0]
    out = np.zeros(L.shape, np.uint8)
    ext = L[0].copy()
    d = np.zeros(L.shape[1:], np.int8)
    for i in range(1, n):
        x = L[i]
        ext = np.where(d > 0, np.maximum(ext, x), np.where(d < 0, np.minimum(ext, x), ext))
        dark = np.minimum(ext, x) < DARK
        up = (d <= 0) & (x - ext >= STEP) & dark
        down = (d >= 0) & (ext - x >= STEP) & dark
        hit = up | down
        out[i] = hit
        d = np.where(up, 1, np.where(down, -1, d)).astype(np.int8)
        ext = np.where(hit, x, ext)
    return out


def tile_max(mask: np.ndarray) -> float:
    """幅の 1/3 の正方形の区画（半分ずつずらす）で、mask が占める割合の最大"""
    s = W // 3
    ii = np.pad(mask.astype(np.int32).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    best = 0.0
    for y in range(0, H - s + 1, s // 2):
        for x in range(0, W - s + 1, s // 2):
            v = ii[y + s, x + s] - ii[y, x + s] - ii[y + s, x] + ii[y, x]
            best = max(best, v / (s * s))
    return best


def check(path: str) -> dict:
    L = frames(path)
    if L.shape[0] < FPS + 1:
        return {"file": path, "error": f"コマが {L.shape[0]} 枚しかない"}
    c = changes(L)
    cs = np.pad(c.astype(np.int16).cumsum(0), ((1, 0), (0, 0), (0, 0)))
    worst = 0.0
    worst_at = 0.0
    any_flash = 0.0
    for i in range(0, L.shape[0] - FPS + 1, 5):
        win = cs[i + FPS] - cs[i]
        a = tile_max(win > LIMIT_CHANGES)
        if a > worst:
            worst, worst_at = a, i / FPS
        any_flash = max(any_flash, float((win >= 2).mean()))
    return {"file": path, "frames": int(L.shape[0]), "over3": round(worst, 4), "at": round(worst_at, 1), "anyFlash": round(any_flash, 4), "ok": bool(worst < AREA_LINE)}


def control(path: str) -> bool:
    """対照: 画面いっぱいの白黒を 1 秒に 5 回入れ替える 2 秒（必ず ❌ になるはず）。❌ にならなければ数え方が壊れている"""
    p = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", "720x1280", "-r", str(FPS), "-i", "-", "-pix_fmt", "yuv420p", path],
        stdin=subprocess.PIPE,
    )
    assert p.stdin
    for i in range(2 * FPS):
        p.stdin.write(np.full((1280, 720), 255 if (i // 3) % 2 else 0, np.uint8).tobytes())
    p.stdin.close()
    p.wait()
    r = check(path)
    print(f"対照（白黒の入れ替え）: {r.get('over3', 0) * 100:.0f}% {'❌（落ちた。数え方は効いている）' if not r.get('ok', True) else '✅（落ちない。数え方が壊れている）'}")
    return r.get("ok") is False


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("videos", nargs="+")
    ap.add_argument("--json", default="")
    ap.add_argument("--control", default="", help="対照の動画を書く先。渡せば先に回し、落ちなければ 2 で抜ける")
    a = ap.parse_args()
    if a.control and not control(a.control):
        return 2
    res = []
    for v in a.videos:
        try:
            r = check(v)
        except Exception as e:  # noqa: BLE001 読めなかった動画は結果に残して続ける
            r = {"file": v, "error": str(e)[:200]}
        res.append(r)
        if "error" in r:
            print(f"{v}: 読めなかった（{r['error']}）")
        else:
            print(f"{v}: 3回/秒を超える明滅の面積 {r['over3'] * 100:.1f}%（{r['at']}秒〜）・1回/秒以上 {r['anyFlash'] * 100:.1f}% {'✅' if r['ok'] else '❌'}")
    if a.json:
        with open(a.json, "w", encoding="utf-8") as f:
            json.dump(res, f, ensure_ascii=False, indent=1)
    if any("error" in r for r in res):
        return 2
    return 0 if all(r["ok"] for r in res) else 1


if __name__ == "__main__":
    sys.exit(main())
