"""2,000人の軌跡 p3〜p5: 段落ごとの1カット（画＋明朝の字を1行ずつ）を 1080x1920・30fps の mp4 にする。
書き出し（render.py）の札は透明を持てないので、字はここで画に焼く。書き出しはこの窓をつなぐだけ。
p5: 計画に "xf"（秒）があれば、段落の窓を xf 秒ずつ重ねて1本（flow.mp4）につなぐ（北欧旅の回と同じ、曲の長さの中で段落を重ねて流す形。帳面 F-108）。
使い方: python3 compose.py plan.json outdir [段落番号...]
"""
import json, math, os, re, subprocess, sys
from pathlib import Path
import numpy as np
import cv2
import budoux
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1080, 1920, 30
FONT = os.environ.get("K2K_FONT", "/dev/shm/tmp-E/fonts/ShipporiMinchoB1-SemiBold.ttf")
SIZE = 44
PITCH = int(SIZE * 1.85)
MAXC = 690  # 1行の幅の上限（px）。句読点のぶら下げは数えない
HEAD_NG = set("、。，．」』）)！？!?ーっゃゅょぁぃぅぇぉ・…")
TAIL_NG = set("「『（(")
parser = budoux.load_default_japanese_parser()


def wrap(text: str, maxc: int = MAXC) -> list[str]:
    """節（、。で切れる所）を単位に詰め、節が1行に入らないときだけ文節で割る。句読点は行末にぶら下げてよい。"""
    clauses = [c for c in re.split(r"(?<=[、。」])", text) if c]
    _f = ImageFont.truetype(FONT, SIZE)
    fits = lambda s: _f.getlength(s.rstrip("、。」")) <= maxc
    lines, cur = [], ""
    for c in clauses:
        if fits(cur + c):
            cur += c
            continue
        if fits(c):
            if cur:
                lines.append(cur)
            cur = c
            continue
        if cur:
            lines.append(cur)
            cur = ""
        for p in parser.parse(c):
            if fits(cur + p):
                cur += p
            else:
                if cur:
                    lines.append(cur)
                cur = p
    if cur:
        lines.append(cur)
    for i in range(1, len(lines)):
        while lines[i] and lines[i][0] in HEAD_NG:
            lines[i - 1] += lines[i][0]; lines[i] = lines[i][1:]
    return [l for l in lines if l]


def line_layers(lines, top):
    """行ごとの (字の RGBA, 暗いぼかしの alpha) を画面の大きさで返す。"""
    font = ImageFont.truetype(FONT, SIZE)
    widths = [font.getlength(l.rstrip("、。」")) for l in lines]
    bw = max(widths)
    x0 = round((W - bw) / 2) - 10
    out = []
    for i, l in enumerate(lines):
        y = top + i * PITCH
        y0, y1 = max(0, y - 50), min(H, y + SIZE + 70)
        m = Image.new("L", (W, y1 - y0), 0)
        ImageDraw.Draw(m).text((x0, y - y0), l, font=font, fill=255)
        halo = m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(22))
        h = np.asarray(halo, dtype=np.float32) / 255.0
        h = np.clip(h * 2.2, 0, 1) * 0.62
        sh = m.filter(ImageFilter.GaussianBlur(2.5))
        out.append((y0, y1, np.asarray(m, dtype=np.float32) / 255.0, h, np.asarray(sh, dtype=np.float32) / 255.0 * 0.8))
    return out, (x0, top, bw, len(lines) * PITCH)


def src_frames(p, n):
    """素材から n コマ（1080x1920 の BGR）。cover・透かしの帯は切る・寄せは後で。"""
    s = p["src"]
    if s.get("kind") == "graph":
        return None
    crop = s.get("crop")  # [x, y, w, h] 元の画素
    vf = []
    if crop:
        vf.append(f"crop={crop[2]}:{crop[3]}:{crop[0]}:{crop[1]}")
    vf.append(f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos")
    vf.append(f"crop={W}:{H}:(iw-{W})*{s.get('fx', 0.5)}:(ih-{H})*{s.get('fy', 0.5)}")
    vf.append(f"fps={FPS}")
    if s.get("place") == "bottom_fill":
        c0 = f"crop={crop[2]}:{crop[3]}:{crop[0]}:{crop[1]}," if crop else ""
        fw = int(s.get("fg_w", W))  # 手前の画の幅（狭めると画が下へ下がり、上の字から顔を離せる）
        fc = (f"[0:v]{c0}fps={FPS},split[a][b];"
              f"[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=40:2,eq=brightness=-0.08[bg];"
              f"[b]scale={fw}:-2:flags=lanczos,format=yuva444p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='min(255,Y*255/140)'[fg];[bg][fg]overlay={(W - fw) // 2}:H-h,format=yuv420p[v]")
        cmd = ["ffmpeg", "-v", "error", "-ss", str(s["t"]), "-i", s["path"], "-an", "-filter_complex", fc, "-map", "[v]",
               "-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", "bgr24", "-"]
    else:
        cmd = None
    cmd = cmd or ["ffmpeg", "-v", "error", "-ss", str(s["t"]), "-i", s["path"], "-an", "-vf", ",".join(vf),
           "-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", "bgr24", "-"]
    return Frames(cmd, n, p["n"])


class Frames:
    """ffmpeg の出すコマを、頭から1コマずつ読む（全部を RAM に積まない。1段落 316コマで 2GB を越え、箱ごと落ちた）。"""

    def __init__(self, cmd, n, pn):
        self.pr = subprocess.Popen(cmd, stdout=subprocess.PIPE)
        self.n, self.pn, self.i, self.last = n, pn, -1, None

    def __getitem__(self, f):
        while self.i < f:
            raw = self.pr.stdout.read(W * H * 3)
            if len(raw) < W * H * 3:
                sys.exit(f"段落{self.pn}: 素材が {self.i + 1}/{self.n} コマしか無い")
            self.last = np.frombuffer(raw, dtype=np.uint8).reshape(H, W, 3)
            self.i += 1
        return self.last

    def close(self):
        self.pr.stdout.close()
        self.pr.wait()


def soft_bg(img):
    """図の後ろに敷く、前の段落の続き（ぼかして暗く沈める）。黒い止め絵にしないため（検査 black・frozen）。"""
    sm = cv2.resize(img, (W // 6, H // 6), interpolation=cv2.INTER_AREA)
    sm = cv2.GaussianBlur(sm, (0, 0), 5)
    x = cv2.resize(sm, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) * 0.42
    x[..., 0] *= 1.10; x[..., 2] *= 0.92  # 少し青く
    return cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_BGR2RGB)


def graph_frame(f, n, bg=None):
    """P4: 登録者の増減（配信で本人が言った値だけ）。+712 → 6月 −12・7月 −11 → 1,800人台が続く。"""
    t = f / FPS
    im = Image.fromarray(soft_bg(bg)) if bg is not None else Image.new("RGB", (W, H), (10, 14, 26))
    d = ImageDraw.Draw(im)
    fl = ImageFont.truetype(FONT, 44)
    fs = ImageFont.truetype(FONT, 36)
    base = 1160  # 0 の線（字は 380〜1000 の帯に乗る。グラフは字の下）
    # 0 の線
    d.line([(130, base), (880, base)], fill=(90, 100, 130), width=3)
    # +712 の棒（0〜1.2秒で伸びる）
    g = min(1, t / 1.2)
    g = 1 - (1 - g) ** 3
    hmax = 220
    x = 170
    top = base - hmax * g
    col = (236, 196, 110)
    d.rectangle([x, top, x + 150, base], fill=col)
    if t > 0.9:
        d.text((x + 75, top - 64), "+712", font=fl, fill=(255, 232, 170), anchor="ma")
    d.text((x + 75, base + 24), "イランまで\n歩いた旅", font=fs, fill=(200, 205, 220), anchor="ma", align="center")
    # 6月 −12・7月 −11（1.6〜2.6秒で下へ）
    for k, (lab, v, t0) in enumerate((("6月", 12, 1.6), ("7月", 11, 2.1))):
        g2 = min(1, max(0, (t - t0) / 0.6))
        xx = 380 + k * 150
        dh = v * 4 * g2
        if g2 > 0:
            d.rectangle([xx, base, xx + 110, base + dh], fill=(110, 140, 200))
            d.text((xx + 55, base + dh + 18), f"−{v}", font=fs, fill=(170, 190, 235), anchor="ma")
        d.text((xx + 55, base - 54), lab, font=fs, fill=(150, 160, 185), anchor="ma")
    # 1,800人台（3.0秒から右へ伸びる線）
    g3 = min(1, max(0, (t - 3.0) / 2.5))
    if g3 > 0:
        x1 = 690
        x2 = x1 + 140 * g3
        d.line([(x1, base), (x2, base)], fill=(200, 210, 235), width=8)
        d.text((x1 + 70, base + 24), "1,800人台のまま", font=fs, fill=(190, 198, 222), anchor="ma")
    return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)


def grade(img, g):
    if not g:
        return img
    x = img.astype(np.float32)
    x *= g.get("gain", 1.0)
    b, gg, r = g.get("tint", [1, 1, 1])  # BGR の倍率
    x[..., 0] *= b; x[..., 1] *= gg; x[..., 2] *= r
    return np.clip(x, 0, 255).astype(np.uint8)


def zoom(img, s, cx=0.5, cy=0.5):
    if abs(s - 1) < 1e-6:
        return img
    M = np.array([[s, 0, (1 - s) * W * cx], [0, s, (1 - s) * H * cy]], dtype=np.float64)
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def compose(p, outdir: Path):
    n = round(p["sec"] * FPS)
    lines = wrap(p["text"], p.get("maxc", MAXC))
    nl = len(lines)
    if p.get("anchor") == "top":
        top = p.get("top", 430)
    elif p.get("anchor") == "bottom":
        top = p.get("bottom", 1230) - nl * PITCH + (PITCH - SIZE)
    else:
        top = round(p.get("center", 900) - (nl * PITCH - (PITCH - SIZE)) / 2)
    layers, box = line_layers(lines, top)
    # 行の出る時刻: 0.25秒から、全部が段落の 55% までに出る。1行 0.45秒でふわっと
    tm = p.get("timing", {})
    fin = tm.get("fin", 0.45) * FPS
    t0 = tm.get("t0", 0.25) * FPS
    span = max(1, tm.get("by", 0.55) * n - t0 - fin)
    starts = [t0 + span * i / max(1, nl - 1) if nl > 1 else t0 for i in range(nl)]
    out_f = tm.get("out", 0.35) * FPS  # 終わりに薄くなる（p5 は次の段落と重なる xf 秒）
    frames = src_frames(p, n)
    bgf = src_frames({"n": p["n"], "src": p["bg"]}, n) if p.get("bg") else None
    # 段落の途中で画を替える（p4 の2段落目: 大雨の広場 → 次の日のお祝い）。xf 秒でとける
    s2 = p.get("src2")
    a2 = round(s2["at"] * FPS) if s2 else n
    f2 = src_frames({"n": p["n"], "src": s2}, n - a2) if s2 else None
    xf2 = max(1, round((s2 or {}).get("xf", 0.6) * FPS))
    z0, z1 = p.get("zoom", [1.0, 1.06])
    tmp = outdir / f"p{p['n']}.mp4"
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}",
                            "-r", str(FPS), "-i", "-", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
                            "-shortest", "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p",
                            "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", str(tmp)], stdin=subprocess.PIPE)
    for f in range(n):
        img = (graph_frame(f, n, bgf[f] if bgf is not None else None)) if frames is None else \
            (frames[f] if f < a2 + xf2 else None)
        if f2 is not None and f >= a2:
            w = min(1.0, (f - a2) / xf2)
            w = w * w * (3 - 2 * w)
            img = f2[f - a2] if img is None else \
                (img.astype(np.float32) * (1 - w) + f2[f - a2].astype(np.float32) * w).astype(np.uint8)
        u = f / max(1, n - 1)
        e = u * u * (3 - 2 * u)
        img = zoom(img, z0 + (z1 - z0) * e, *p.get("zc", [0.5, 0.5]))
        img = grade(img, p.get("grade")).astype(np.float32)
        tail = min(1.0, (n - 1 - f) / out_f)
        for k, (y0, y1, txt, halo, sh) in enumerate(layers):
            a = min(1.0, max(0.0, (f - starts[k]) / fin))
            a = (a * a * (3 - 2 * a)) * tail
            if a <= 0:
                continue
            reg = img[y0:y1]
            ha = (halo * a)[..., None]
            reg = reg * (1 - ha)
            sa = (sh * a)[..., None]
            reg = reg * (1 - sa * 0.7)
            ta = (txt * a)[..., None]
            img[y0:y1] = reg * (1 - ta) + 250 * ta
        enc.stdin.write(np.clip(img, 0, 255).astype(np.uint8).tobytes())
    enc.stdin.close()
    enc.wait()
    for fr in (frames, bgf, f2):
        if fr is not None:
            fr.close()
    return {"n": p["n"], "file": str(tmp), "frames": n, "lines": lines, "box": box, "starts": [round(s) for s in starts]}


def flow(plan, outdir: Path):
    """段落の窓を xf 秒ずつ重ねて1本にする（画も字も、前の段落が薄くなるところへ次が出る）。"""
    xf = plan["xf"]
    paras = plan["paras"]
    ins, chain, off, last = [], [], 0.0, "0:v"
    for i, p in enumerate(paras):
        ins += ["-i", str(outdir / f"p{p['n']}.mp4")]
    for i in range(1, len(paras)):
        off += paras[i - 1]["sec"] - xf
        out = f"v{i}"
        chain.append(f"[{last}][{i}:v]xfade=transition=fade:duration={xf}:offset={off:.4f}[{out}]")
        last = out
    total = off + paras[-1]["sec"]
    dst = outdir / "flow.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
                    "-filter_complex", ";".join(chain), "-map", f"[{last}]", "-map", f"{len(paras)}:a",
                    "-t", f"{total:.4f}", "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p",
                    "-r", str(FPS), "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", str(dst)], check=True)
    return {"flow": str(dst), "sec": round(total, 3)}


if __name__ == "__main__":
    plan = json.loads(Path(sys.argv[1]).read_text())
    outdir = Path(sys.argv[2]); outdir.mkdir(parents=True, exist_ok=True)
    only = {int(x) for x in sys.argv[3:]}
    res = []
    for p in plan["paras"]:
        if only and p["n"] not in only:
            continue
        r = compose(p, outdir)
        print(json.dumps(r, ensure_ascii=False))
        res.append(r)
    if plan.get("xf") and not only:
        print(json.dumps(flow(plan, outdir), ensure_ascii=False))
