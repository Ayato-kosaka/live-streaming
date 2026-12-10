"""画の鮮明さ・ぶれ・明るさ・顔を数える物差し（素材の棚 `footage/shelf.py` と、品質チェックの `sharpness`・`hook_picture` が同じものを使う）。

あやと（2026-12-10、#1690・帳面 F-116）:

> 画質が低くて離脱してるというのが、これまでのショート動画投稿の中での1番の反省点のはずですが、
> なぜここを品質高く作れないのか仕組みをゼロベースで見直して欲しい

`check.py` の21項目は「壊れていないか」だけを見ていて、ぼけ・ぶれ・暗さ・粗さを測る項目が0だった。
#1662 スタバ p1 は 0〜2秒がピントの合わないカップで、どの検査も通った。

## 何を数えるか（全部、**縦 9:16 に切って 540x960 に縮めた画**で数える）

縮める大きさを固定するのは、素材（写真 4032px・配信 720px・あやとの動画 1080px）と書き出し（1080px・下書き 540px）を
同じ物差しで比べるため。横長の素材は、ショートに置くときと同じく真ん中の 9:16 を切ってから縮める。

- **鮮明さ（`sharp`）** — 白黒の画を 90x120 の升 48個に割り、升ごとのラプラシアン（4近傍）の分散を出し、
  その **上から1割（90 パーセンタイル）**。ピントの合った物が画のどこかに1つあれば高く、画ぜんたいがぼけていれば低い
  （背景をぼかした寄りは、写っている物の升が高いので落ちない）。**字の升は数えない**: 時間割の字の箱（`overlays`）か、
  無ければ「明るい字に黒い縁」の形（`text_mask`）を探して、そこに掛かる升を外す。字は縁がくっきりしているので、
  数えると、ぼけたカップの画でも字幕の升だけで高く出る（#1662 p1 の0秒目で、外さないと 67・外すと 14）
- **平ら（`flat`）** — 明るさの標準偏差が 8 未満のコマ（真っ黒・一色の地・場面の変わりめの暗転）。鮮明さを判定しない
  （黒いコマは `black` が見る）
- **ぶれ（`motion_ratio`）** — 横・縦・斜め2方向の2階微分の強さの、最小 ÷ 最大。動いた向きだけ細かさが消えると小さい。
  鮮明さが線より上の画には使わない（縦の線が多い街並みでも小さく出るので、ぼけと重なったときだけ「ぶれ」と言う）
- **手ぶれ（`shake_px`）** — 1秒に10コマで、隣のコマとの画ぜんたいのずれ（角の点を追い、外れ値を除いた平行移動。画の中で動く物は数えない）を足して道筋にし、その2階差の大きさの中央値
  （540px あたりの画素）。ゆっくり寄せる・流す動きは2階差が小さく、手で持った細かな揺れだけが残る
- **明るさ（`exposure`）** — 明るさの平均・20 未満の画素の割合（つぶれ）・245 より上の割合（飛び）
- **顔（`faces`）** — `faces.detector` と肌色の割合（`faces.SKIN_MIN`）。箱の幅を画の幅の割合で返す。
  画の幅の **20% 未満の顔は「知らない人」として扱う**（あやとの自撮りの顔は 28〜70%。後ろに写り込んだ人・通りすがりは 5〜15%）
- **実の解像度（`effective_short`）** — 素材を 1080x1920 に cover で置くときの、元の画素での短い辺。
  横長の 1440x1080 の写真は 9:16 に切ると 608px しか無く、1.78倍に広げることになる。配信（720x1280）は 720px

線（どこから「ぼけ」「暗い」とするか）と、その線を決めた実測は `LINES` と、下の「線」。

## 線（2026-12-10 に実測して決めた。`python3 tools/shorts/qa/check.py <mp4> --only sharpness,hook_picture --json …` で同じ数が出る）

測ったもの: あやとが「フック20・本編50」と言った #1662 p1（手元の書き出し・28.0秒）、出したショート4本（いちばん伸びた北マケドニア A
`Do04EoViYdU`・あやとが「完璧です」と言った山奥の動物 `3Z2Kq-H0BCo`・野良猫 `2vKj9g3BAdA`・全館浸水 `wDtTjwEd0Pg`。YouTube に上げたものを
取り込みの `clips` で落とした版）、あやとの撮影の素材 8本。表と、どこで線を割ったかは `tools/shorts/qa/README.md` の
「画の鮮明さ（sharpness・hook_picture）の実測」。線の値と、それぞれの根拠は下の `LINES` の注。
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

SIZE = (540, 960)          # 測る大きさ（幅, 高さ）。縦 9:16
TILE = (90, 120)           # 升（幅, 高さ）。6 x 8 = 48升
TILE_MASKED = 0.10         # 升の 1割より多く字が掛かれば、その升は数えない
SHARP_PCT = 90             # 升の鮮明さの、上から1割
FLAT_STD = 8.0             # 明るさの標準偏差がこれ未満は「平ら」（判定しない）
RENDER = (1080, 1920)      # 書き出しの大きさ

# 線。値と理由は README（tools/shorts/qa/README.md の sharpness・hook_picture）と、上の docstring の「線」
LINES = {
    # 鮮明さ（sharp）。#1662 p1 で目で「ぼけ」と付けたコマは 7〜121（0〜2.5秒のカップ・ぼけた壁・寄りすぎたラベル）、
    # 「合っている」と付けたコマは 179〜3434。あやとの撮影の素材 8本の2秒の窓 38 は全部 173 以上。線はその間に置いた
    "sharp_floor": 150.0,
    # フック（0〜3秒）は本編より厳しく見る。#1662 p1 の 0〜1.5秒が 12〜22・1.5〜2.5秒（ラベルの字がかろうじて読める）が 91〜121
    # （あやとの点はフック20）。いちばん伸びた Do04EoViYdU のフックの窓は全部 206 以上
    "hook_floor": 200.0,
    # ぶれ: 鮮明さが線の 2倍より下で、向きの比がこれ未満なら「ぶれ」（#1662 p1 の 15.5秒の振り回しで 0.2 台）
    "motion_ratio": 0.35,
    # 手ぶれ: 1秒10コマの道筋の2階差の中央値（540px あたり）。あやとの撮影の素材 8本（2秒の窓 30）は 0.2〜1.8、
    # #1662 p1 の歩いて撮った落ち着いた通り（3〜5秒）は 0.4〜0.5、手で振り回したカップ・壁（6〜9秒・14〜21秒）は 4〜32
    "shake_px": 3.0,
    # 暗い: 平均がこれ未満か、20 未満の画素が 45% を越える
    "dark_mean": 45.0,
    "dark_share": 0.45,
    # 飛び: 245 を越える画素が 30% を越える
    "bright_share": 0.30,
    # 知らない人の顔: 画の幅に対する顔の幅がこれ未満
    "stranger_face_w": 0.20,
    # 実の解像度: 1080x1920 に置くときの元の短い辺がこれ未満は「粗い」（配信の 720px は落ちる。1.2倍までの広げは許す）
    "effective_short": 900,
}


# ---------------------------------------------------------------- 画を揃える

def portrait_crop(w: int, h: int) -> tuple[int, int, int, int]:
    """(x, y, cw, ch): 真ん中の 9:16 を切る箱（cover で置くときに見える所）。"""
    if w * 16 >= h * 9:              # 横に余る
        cw, ch = int(round(h * 9 / 16)), h
    else:                            # 縦に余る
        cw, ch = w, int(round(w * 16 / 9))
    return (w - cw) // 2, (h - ch) // 2, cw, ch


def effective_short(w: int, h: int) -> int:
    """1080x1920 に cover で置いたときの、元の画素での短い辺（広げる前）。"""
    _, _, cw, _ = portrait_crop(w, h)
    return int(cw)


def to_size(rgb: np.ndarray) -> np.ndarray:
    """真ん中の 9:16 を切って SIZE に縮める（面積で平均）。"""
    import cv2
    h, w = rgb.shape[:2]
    x, y, cw, ch = portrait_crop(w, h)
    crop = rgb[y:y + ch, x:x + cw]
    interp = cv2.INTER_AREA if cw >= SIZE[0] else cv2.INTER_CUBIC
    return cv2.resize(np.ascontiguousarray(crop), SIZE, interpolation=interp)


def gray_of(rgb: np.ndarray) -> np.ndarray:
    import cv2
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY) if rgb.ndim == 3 else rgb


# ---------------------------------------------------------------- 字を外す

def text_mask(rgb: np.ndarray) -> np.ndarray:
    """焼いた字（白か黄の字に黒い縁）の在りそうな所を True。時間割の字の箱が無いときに使う見当。

    明るい画素（明るさ 215 より上か、黄色）と黒い画素（45 未満）が 7px 以内に隣り合う所を拾い、31px 広げる。
    本物の画の明暗の境目も少し拾うが、外れるのは数えない升が増えるだけ（鮮明さが低く出る側には倒れない）。
    """
    import cv2
    g = gray_of(rgb)
    if rgb.ndim == 3:
        hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
        yellow = (hsv[..., 1] > 120) & (hsv[..., 2] > 200) & (hsv[..., 0] > 15) & (hsv[..., 0] < 40)
    else:
        yellow = np.zeros(g.shape, bool)
    bright = (g > 215) | yellow
    dark = g < 45
    k = np.ones((7, 7), np.uint8)
    m = cv2.dilate(bright.astype(np.uint8), k) & cv2.dilate(dark.astype(np.uint8), k)
    s = max(3, int(round(31 * g.shape[1] / SIZE[0])) | 1)
    return cv2.dilate(m, np.ones((s, s), np.uint8)).astype(bool)


def box_mask(boxes: list, shape: tuple, src: tuple = RENDER) -> np.ndarray:
    """書き出しの座標（src の大きさ）の箱 [(x, y, w, h)] を、shape（高さ, 幅）の面の True にする。"""
    H, W = shape[:2]
    sx, sy = W / src[0], H / src[1]
    m = np.zeros((H, W), bool)
    for (x, y, w, h) in boxes:
        x0, y0 = max(0, int(x * sx) - 2), max(0, int(y * sy) - 2)
        x1, y1 = min(W, int((x + w) * sx) + 2), min(H, int((y + h) * sy) + 2)
        m[y0:y1, x0:x1] = True
    return m


# ---------------------------------------------------------------- 数える

def tiles(gray: np.ndarray, mask: np.ndarray | None = None) -> np.ndarray:
    """升ごとのラプラシアンの分散（字の掛かる升は外す）。gray は SIZE。"""
    import cv2
    lap = cv2.Laplacian(gray.astype(np.float32), cv2.CV_32F)
    tw, th = TILE
    out = []
    for y in range(0, gray.shape[0] - th + 1, th):
        for x in range(0, gray.shape[1] - tw + 1, tw):
            if mask is not None and mask[y:y + th, x:x + tw].mean() > TILE_MASKED:
                continue
            out.append(float(lap[y:y + th, x:x + tw].var()))
    return np.array(out, dtype=np.float64)


def flat(gray: np.ndarray, mask: np.ndarray | None = None) -> bool:
    g = gray[~mask] if mask is not None and (~mask).sum() > 1000 else gray
    return float(g.std()) < FLAT_STD


def motion_ratio(gray: np.ndarray, mask: np.ndarray | None = None) -> float:
    """4つの向きの2階微分の強さの、最小 ÷ 最大（1 に近いほど向きに偏りが無い）。"""
    import cv2
    g = gray.astype(np.float32)
    ks = [np.array([[0, 0, 0], [1, -2, 1], [0, 0, 0]], np.float32),
          np.array([[0, 1, 0], [0, -2, 0], [0, 1, 0]], np.float32),
          np.array([[1, 0, 0], [0, -2, 0], [0, 0, 1]], np.float32),
          np.array([[0, 0, 1], [0, -2, 0], [1, 0, 0]], np.float32)]
    keep = ~mask if mask is not None else np.ones(g.shape, bool)
    e = []
    for k in ks:
        r = cv2.filter2D(g, cv2.CV_32F, k)
        e.append(float(np.mean(r[keep] ** 2)) if keep.any() else 0.0)
    return float(min(e) / max(e)) if max(e) > 0 else 1.0


def exposure(gray: np.ndarray, mask: np.ndarray | None = None) -> dict:
    g = gray[~mask] if mask is not None and (~mask).sum() > 1000 else gray.ravel()
    return {"mean": round(float(g.mean()), 1), "dark": round(float(np.mean(g < 20)), 3),
            "bright": round(float(np.mean(g > 245)), 3)}


def frame_metrics(rgb: np.ndarray, mask: np.ndarray | None = None, use_text_mask: bool = True) -> dict:
    """1コマ（SIZE に揃えた RGB）の数。mask は外す所（字の箱）。無ければ text_mask の見当で外す。"""
    if rgb.shape[1] != SIZE[0] or rgb.shape[0] != SIZE[1]:
        rgb = to_size(rgb)
    g = gray_of(rgb)
    m = mask
    how = "boxes" if mask is not None else "none"
    if m is None and use_text_mask:
        m, how = text_mask(rgb), "text_mask"
    t = tiles(g, m)
    sharp = float(np.percentile(t, SHARP_PCT)) if t.size else 0.0
    return {"sharp": round(sharp, 1), "sharp_mid": round(float(np.median(t)) if t.size else 0.0, 1),
            "tiles": int(t.size), "flat": flat(g, m), "motion_ratio": round(motion_ratio(g, m), 3),
            "exposure": exposure(g, m), "mask": how, "masked": round(float(m.mean()) if m is not None else 0.0, 3)}


def _step_of(a: np.ndarray, b: np.ndarray, win) -> tuple[float, float]:
    """隣り合う2コマ（半分の大きさ）の、画ぜんたいのずれ（画素）。

    角の点を追って（Lucas-Kanade）、外れ値を除いて（RANSAC）平行移動を出す。画の中で動く物（人・車・作り物の動く玉）は
    外れ値として落ちるので、止めて撮った画の中で物が動いても「手ぶれ」にならない。追える点が少ない画（空・壁）だけ位相相関。
    """
    import cv2
    pa = cv2.goodFeaturesToTrack(a, maxCorners=300, qualityLevel=0.01, minDistance=8)
    if pa is not None and len(pa) >= 12:
        pb, st, _ = cv2.calcOpticalFlowPyrLK(a, b, pa, None, winSize=(21, 21), maxLevel=3)
        good = st.reshape(-1) == 1
        if good.sum() >= 12:
            M, inl = cv2.estimateAffinePartial2D(pa[good], pb[good], method=cv2.RANSAC, ransacReprojThreshold=2.0)
            if M is not None and inl is not None and inl.sum() >= 8:
                return float(M[0, 2]), float(M[1, 2])
    (dx, dy), _ = cv2.phaseCorrelate(a.astype(np.float32), b.astype(np.float32), win)
    return float(dx), float(dy)


def shake_px(grays: list) -> float:
    """隣り合うコマ（SIZE の白黒）の画ぜんたいのずれを足した道筋の、2階差の大きさの中央値（540px あたりの画素）。

    ゆっくり寄せる・流す動き（1階差が一定）は2階差が小さく、手で持った細かな揺れだけが残る。
    """
    import cv2
    if len(grays) < 4:
        return 0.0
    hw = (SIZE[0] // 2, SIZE[1] // 2)
    win = cv2.createHanningWindow(hw, cv2.CV_32F)
    small = [cv2.resize(g, hw, interpolation=cv2.INTER_AREA) for g in grays]
    path = [(0.0, 0.0)]
    for a, b in zip(small, small[1:]):
        dx, dy = _step_of(a, b, win)
        px, py = path[-1]
        path.append((px + dx * 2, py + dy * 2))
    d2 = np.linalg.norm(np.diff(np.array(path), n=2, axis=0), axis=1)
    # 二乗平均でなく中央値: 窓の中の場面の変わりめ（配信の切り替え）や、1組の読み違いの大きな跳びに引っぱられない。
    # 手で持った揺れは、ほとんどのコマの組に出る
    return round(float(np.median(d2)), 2)


# ---------------------------------------------------------------- 顔

_DET: dict = {}


def face_boxes(rgb: np.ndarray) -> list:
    """SIZE の RGB から顔の箱 [(x, y, w, h, 幅の割合)]。肌色でないものは捨てる。検出器が無ければ None。"""
    import cv2
    import faces as F
    if "d" not in _DET:
        _DET["d"] = F.detector(cv2)
    d = _DET["d"]
    if d is None:
        return None
    _, run_det, wants_gray = d
    img = gray_of(rgb) if wants_gray else cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    out = []
    for (x, y, w, h) in run_det(img):
        if F.skin_share(cv2, rgb, x, y, w, h) < F.SKIN_MIN:
            continue
        g = gray_of(rgb)
        inner, outer = F.sharpness(cv2, g, x, y, w, h)
        blurred = inner < F.BLUR_ABS and (outer <= 0 or inner < F.BLUR_RATIO * outer)
        if blurred:
            continue
        out.append((int(x), int(y), int(w), int(h), round(w / rgb.shape[1], 3)))
    return out


def detector_name() -> str:
    import cv2
    import faces as F
    if "d" not in _DET:
        _DET["d"] = F.detector(cv2)
    return _DET["d"][0] if _DET["d"] else "none"


# ---------------------------------------------------------------- 読む

def read_frames(path: Path, times: list, size: tuple = SIZE, crop: bool = True) -> list:
    """動画の times（秒）のコマを、9:16 に切って size に縮めた RGB で返す（1回の復号）。"""
    if not times:
        return []
    pr = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                         "-of", "json", str(path)], capture_output=True, text=True)
    st = (json.loads(pr.stdout or "{}").get("streams") or [{}])[0]
    w, h = int(st.get("width") or 0), int(st.get("height") or 0)
    if not w or not h:
        raise RuntimeError(f"{path} の縦横が読めない")
    x, y, cw, ch = portrait_crop(w, h) if crop else (0, 0, w, h)
    W, H = size
    out = []
    for t in times:
        # 1コマずつ頭出しする（-ss を -i の前に置くと速い。間の長い times でも全部を復号しない）
        r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(0.0, t):.3f}", "-i", str(path), "-frames:v", "1",
                            "-vf", f"crop={cw}:{ch}:{x}:{y},scale={W}:{H}:flags=area", "-f", "rawvideo",
                            "-pix_fmt", "rgb24", "-"], capture_output=True)
        buf = r.stdout
        if len(buf) < W * H * 3:
            continue
        out.append((t, np.frombuffer(buf[:W * H * 3], np.uint8).reshape(H, W, 3)))
    return out


def read_every(path: Path, step: float, start: float = 0.0, end: float | None = None, size: tuple = SIZE) -> list:
    """動画を step 秒ごとに（1回の復号で）。[(秒, RGB)]。"""
    pr = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                         "-show_entries", "format=duration", "-of", "json", str(path)], capture_output=True, text=True)
    j = json.loads(pr.stdout or "{}")
    st = (j.get("streams") or [{}])[0]
    w, h = int(st.get("width") or 0), int(st.get("height") or 0)
    dur = float((j.get("format") or {}).get("duration") or 0)
    if not w or not h:
        raise RuntimeError(f"{path} の縦横が読めない")
    end = dur if end is None else min(end, dur)
    x, y, cw, ch = portrait_crop(w, h)
    W, H = size
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{start:.3f}", "-i", str(path), "-t", f"{max(0.0, end - start):.3f}",
           "-vf", f"fps=1/{step}:start_time=0,crop={cw}:{ch}:{x}:{y},scale={W}:{H}:flags=area",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    raw = subprocess.run(cmd, capture_output=True).stdout
    n = len(raw) // (W * H * 3)
    arr = np.frombuffer(raw[:n * W * H * 3], np.uint8).reshape(n, H, W, 3)
    return [(round(start + i * step, 3), arr[i]) for i in range(n)]


def probe(path: Path) -> dict:
    pr = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,avg_frame_rate",
                         "-show_entries", "format=duration", "-of", "json", str(path)], capture_output=True, text=True)
    j = json.loads(pr.stdout or "{}")
    v = next((s for s in j.get("streams") or [] if s.get("codec_type") == "video"), {})
    return {"w": int(v.get("width") or 0), "h": int(v.get("height") or 0),
            "duration": float((j.get("format") or {}).get("duration") or 0)}


# ---------------------------------------------------------------- 品質チェック（check.py）

CHECK_STEP = 0.25          # 書き出しを何秒ごとに測るか（1秒4コマ。いちばん短いカット 0.5秒にも2コマ入る）
HOOK_END = 3.0             # フック（0〜3秒）。3.0 ちょうどのコマは本編に入れる
HOOK_WIN = 0.5             # フックは 0.5秒の窓ごとに判定する（1コマのぶれで落とさず、0.5秒続くぼけを落とす）
SHOT_DIFF = 28.0           # 時間割の無い動画で、カットの変わりめとみなす隣のコマとの差（1/8 の白黒の平均の差）


def _overlay_boxes(ctx, frame: int) -> list:
    """そのコマに出ている字の箱（書き出しの座標）。"""
    from common import overlays
    return [(o["x"], o["y"], o["w"], o["h"]) for o in overlays(ctx.plan) if o["from"] <= frame < o["to"]]


def _cuts_of(ctx) -> tuple[list, str]:
    """[(始め秒, 終わり秒, 名前)]。時間割があればそのカット、無ければ隣のコマとの差で割る。"""
    from common import segments, where
    segs = segments(ctx.plan)
    if segs:
        return [(s["from_s"], s["to_s"], where(s)) for s in segs], "plan"
    g = ctx.gray_small.astype(np.float32)
    if len(g) < 2:
        return [(0.0, ctx.nframes / ctx.fps, "全体")], "whole"
    d = np.abs(np.diff(g, axis=0)).mean(axis=(1, 2))
    cuts, start = [], 0
    for i, v in enumerate(d, 1):
        if v >= SHOT_DIFF and i - start >= 3:
            cuts.append((start / ctx.fps, i / ctx.fps, f"{start / ctx.fps:.2f}〜{i / ctx.fps:.2f} 秒"))
            start = i
    cuts.append((start / ctx.fps, len(g) / ctx.fps, f"{start / ctx.fps:.2f}〜{len(g) / ctx.fps:.2f} 秒"))
    return cuts, "diff"


def _measure_video(ctx) -> list:
    """0.25秒ごとのコマの数（字なしの版があればそれで、無ければ字を外して）。check と hook が使い回す。"""
    def run():
        use_plate = ctx.plate is not None and Path(ctx.plate).exists()
        rows = []
        for t, rgb in read_every(Path(ctx.plate if use_plate else ctx.mp4), CHECK_STEP):
            f = int(round(t * ctx.fps))
            if not use_plate:
                bx = _overlay_boxes(ctx, f) if ctx.plan else None
                m = box_mask(bx, (SIZE[1], SIZE[0]), (ctx.W, ctx.H)) if bx is not None else None
                fm = frame_metrics(rgb, m, use_text_mask=bx is None)
            else:
                fm = frame_metrics(rgb, None, use_text_mask=False)
                fm["mask"] = "plate"
            rows.append({"t": t, **fm})
        return rows
    return ctx.memo("focus_rows", run)


def check_sharpness(ctx) -> dict:
    """カットごとの鮮明さ。0.25秒ごとのコマの中央値が線（`sharp_floor`）より下のカットを落とす。"""
    from common import FAIL, NA, PASS, result
    title = "鮮明さ（ぼけ・ぶれ）"
    floor = LINES["sharp_floor"]
    th = {"sharp_floor": floor, "measure": f"9:16 を {SIZE[0]}x{SIZE[1]} に縮め、{TILE[0]}x{TILE[1]} の升のラプラシアンの分散の "
          f"{SHARP_PCT} パーセンタイル（字の升は外す）", "step_s": CHECK_STEP, "flat_std": FLAT_STD}
    try:
        import cv2  # noqa: F401
    except ImportError:
        return result("sharpness", title, NA, "OpenCV が無い", thresholds=th)
    rows = _measure_video(ctx)
    if not rows:
        return result("sharpness", title, NA, "コマが読めない", thresholds=th)
    cuts, how = _cuts_of(ctx)
    out, bad = [], []
    for (a, b, name) in cuts:
        vals = [r for r in rows if a <= r["t"] < b and not r["flat"]]
        if not vals:
            # 0.25秒より短いカット・平らなコマだけのカットは、まん中の1コマで測る
            mid = (a + b) / 2
            near = [r for r in rows if abs(r["t"] - mid) <= CHECK_STEP / 2 + 1e-6 and not r["flat"]]
            vals = near[:1]
        if not vals:
            out.append({"cut": name, "from": round(a, 2), "to": round(b, 2), "sharp": None, "note": "平らなコマだけ（判定しない）"})
            continue
        med = float(np.median([r["sharp"] for r in vals]))
        worst = min(vals, key=lambda r: r["sharp"])
        mr = float(np.median([r["motion_ratio"] for r in vals]))
        row = {"cut": name, "from": round(a, 2), "to": round(b, 2), "sharp": round(med, 1), "worst": worst["sharp"],
               "worst_t": worst["t"], "motion_ratio": round(mr, 3), "frames": len(vals)}
        out.append(row)
        if med < floor:
            kind = "ぶれ" if mr < LINES["motion_ratio"] else "ぼけ"
            bad.append(f"{name}: 鮮明さ {med:.0f}（線 {floor:.0f}。{kind}。いちばん低いコマ {worst['t']:.2f}秒 {worst['sharp']:.0f}）")
    m = {"cuts": out, "cut_source": how, "mask": rows[0]["mask"], "frames": len(rows)}
    if bad:
        return result("sharpness", title, FAIL,
                      f"{len(bad)}/{len(out)} カットが鮮明さの線 {floor:.0f} より下（素材の棚から選び直す。#1690）",
                      measured=m, thresholds=th, problems=bad)
    vals = [c["sharp"] for c in out if c.get("sharp") is not None]
    return result("sharpness", title, PASS,
                  f"{len(out)} カットとも線 {floor:.0f} 以上（いちばん低いカット {min(vals) if vals else 0:.0f}）",
                  measured=m, thresholds=th)


def _title_cover(ctx, t: float) -> float | None:
    """題の札の箱が、字なしの版のいちばん細かい所（升の上位1割）にどれだけかぶるか（0〜1）。測れなければ None。"""
    from common import overlays
    if ctx.plate is None or not Path(ctx.plate).exists() or not ctx.plan:
        return None
    f = int(round(t * ctx.fps))
    tb = [(o["x"], o["y"], o["w"], o["h"]) for o in overlays(ctx.plan) if o.get("kind") == "title" and o["from"] <= f < o["to"]]
    if not tb:
        return None
    got = read_frames(Path(ctx.plate), [t])
    if not got:
        return None
    import cv2
    g = gray_of(got[0][1])
    lap = cv2.Laplacian(g.astype(np.float32), cv2.CV_32F)
    m = box_mask(tb, g.shape, (ctx.W, ctx.H))
    tw, th = TILE
    cells = []
    for y in range(0, g.shape[0] - th + 1, th):
        for x in range(0, g.shape[1] - tw + 1, tw):
            cells.append((float(lap[y:y + th, x:x + tw].var()), float(m[y:y + th, x:x + tw].mean())))
    cells.sort(reverse=True)
    top = cells[:max(1, len(cells) // 10)]
    return round(float(np.mean([c[1] for c in top])), 3)


def check_hook(ctx) -> dict:
    """フック（0〜3秒）: ピントが合っているか・知らない人の顔が無いか・題の札が細かい所（答えの物）にかぶらないか。"""
    from common import FAIL, HUMAN, NA, PASS, result
    title = "フックの画（ピント・知らない人の顔・題の札）"
    th = {"hook_floor": LINES["hook_floor"], "window_s": HOOK_WIN, "hook_end_s": HOOK_END,
          "stranger_face_w": LINES["stranger_face_w"], "title_cover": 0.5}
    try:
        import cv2  # noqa: F401
    except ImportError:
        return result("hook_picture", title, NA, "OpenCV が無い", thresholds=th)
    rows = [r for r in _measure_video(ctx) if r["t"] < HOOK_END - 1e-6]
    if not rows:
        return result("hook_picture", title, NA, "0〜3秒のコマが読めない", thresholds=th)
    problems, look = [], []
    wins = []
    t = 0.0
    while t < HOOK_END - 1e-6:
        vals = [r["sharp"] for r in rows if t - 1e-6 <= r["t"] < t + HOOK_WIN - 1e-6 and not r["flat"]]
        if vals:
            med = float(np.median(vals))
            wins.append({"from": round(t, 2), "to": round(t + HOOK_WIN, 2), "sharp": round(med, 1)})
            if med < LINES["hook_floor"]:
                problems.append(f"{t:.1f}〜{t + HOOK_WIN:.1f}秒: ピントが合っていない（鮮明さ {med:.0f}・線 {LINES['hook_floor']:.0f}）")
        t = round(t + HOOK_WIN, 6)
    # 顔は仕上がり（見る人が見る画）で探す。字なしの版の顔は字に隠れていても、仕上がりで見えなければ数えない
    times = [r["t"] for r in rows]
    # 知らない人の顔は「人が見る」（落としはしない）。顔の検出器は動物の顔も拾う（野良猫の回 2vKj9g3BAdA の 1.25〜2.25秒、
    # 猫の顔を幅 17% の顔と読んだ）。本人・動物なら記録に書いて通し、本当に後ろの人ならフックを替える。画の批評役も見る
    faces_seen, det = [], detector_name()
    if det != "none":
        for tt, rgb in read_frames(ctx.mp4, times):
            fb = face_boxes(rgb) or []
            for (x, y, w, h, share) in fb:
                faces_seen.append({"t": tt, "box": [x, y, w, h], "w_share": share})
                if share < LINES["stranger_face_w"]:
                    look.append(f"{tt:.2f}秒: 知らない人の顔に見える（幅 {share:.0%}・線 {LINES['stranger_face_w']:.0%} 未満）。"
                                "後ろの人ならフックを替える。本人・動物の顔なら記録に書いて通す")
    cover = None
    tcs = [r["t"] for r in rows][::2]
    covers = [c for c in (_title_cover(ctx, x) for x in tcs) if c is not None]
    if covers:
        cover = max(covers)
        if cover >= th["title_cover"]:
            look.append(f"題の札が、画のいちばん細かい所の {cover:.0%} にかぶる（答えの物か、画の批評役が見る）")
    m = {"windows": wins, "faces": faces_seen, "face_detector": det, "title_cover": cover,
         "answer_object": "機械では探さない。題の札が答えの物にかぶるかは画の批評役（picture_critic.py）が見る"}
    if det == "none":
        m["note"] = "顔の検出器が無い（知らない人の顔は画の批評役だけが見る）"
    if problems:
        return result("hook_picture", title, FAIL, f"0〜3秒に {len(problems)} 件（フックは棚の上位3つから選び直す。#1690）",
                      measured=m, thresholds=th, problems=problems + look)
    if look:
        return result("hook_picture", title, HUMAN, f"人が見る {len(look)} 件: {look[0]}", measured=m, thresholds=th, problems=look)
    if det == "none":
        return result("hook_picture", title, NA, "ピントは合っているが、顔の検出器が無く知らない人の顔を数えていない",
                      measured=m, thresholds=th)
    lo = min((w["sharp"] for w in wins), default=0)
    return result("hook_picture", title, PASS, f"0〜3秒のピント（いちばん低い窓 {lo:.0f}）・小さな顔 0",
                  measured=m, thresholds=th)


def main() -> int:
    import argparse
    ap = argparse.ArgumentParser(description="画の数を、コマごとに表で出す（線を決めるときの実測）")
    sub = ap.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("measure", help="動画を step 秒ごとに測る")
    m.add_argument("mp4")
    m.add_argument("--step", type=float, default=0.5)
    m.add_argument("--json", help="コマごとの数を JSON に書く")
    a = ap.parse_args()
    rows = []
    for t, rgb in read_every(Path(a.mp4), a.step):
        fm = frame_metrics(rgb)
        fb = face_boxes(rgb)
        fm["faces_w"] = [b[4] for b in fb] if fb is not None else None
        rows.append({"t": t, **fm})
        print(f"{t:6.2f}  鮮明さ {fm['sharp']:8.1f}（中 {fm['sharp_mid']:7.1f}・升 {fm['tiles']:2d}）  向き {fm['motion_ratio']:.2f}  "
              f"明るさ {fm['exposure']['mean']:5.1f}  {'平ら ' if fm['flat'] else ''}顔 {fm['faces_w']}")
    if a.json:
        Path(a.json).write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
