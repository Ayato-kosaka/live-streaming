"""共有リンクで来たショートの素材（`uploads/<回>/`）を、撮影の素材の ID に載せる（mode `footage-take`）。

**Actions の中だけで回す。** 目録（`shorts/footage/<回>.json`）の1本ずつを置き場から落とし、
`tools/shorts/footage/footage.py` の pull と同じ形の**音なしの作業用**（30コマ/秒・縦 1080x1920 に収める・
音と付け札を外す）と1秒ごとの一覧の絵を作り、私有の置き場 `footage/<sha256>`（寿命の決まりの掛からない道）へ
上げて、手元から消す。1本ずつ落として消すので、ランナーの小さいディスクで回る。

返すのは台帳（`shorts/footage/index.json`）にそのまま足せる公開の欄だけ（`PUBLIC_KEYS`。footage.py と同じ）。
`audio` に名指した素材だけ、**音を残した窓**（h264 30コマ/秒・AAC 48kHz 2ch。`tools/shorts/ingest` の窓・
`hookmap.py` の窓と同じ組）も作って同じ置き場に上げる。音を残すのは、あやとが名指したときだけ（F-094 の例外）。

ID は `f` + sha256(`upload:` + 元の中身の sha256) の頭9桁。Google の写真の ID から作る pull の ID と道が違うので
重ならず、同じ中身は回をまたいでも同じ ID になる（台帳に在れば足さない）。
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import subprocess
from pathlib import Path

FORMAT = "footage-take/1"
FPS = 30
BOX = (1080, 1920)
JST = dt.timezone(dt.timedelta(hours=9))
STORE = "footage/"
# tools/shorts/footage/footage.py の PUBLIC_KEYS と同じ（台帳に書いてよい欄）
PUBLIC_KEYS = ("id", "kind", "taken_utc", "taken_local", "tz", "taken_jst", "seconds", "w", "h", "desc",
               "sha256", "bytes", "ext", "sheet", "stream", "added")
# footage.py の STRIP と同じ: 画の流れ1本だけ。音・字幕・データの流れと付け札・章は外す
STRIP = ["-map", "0:v:0", "-an", "-sn", "-dn", "-map_metadata", "-1", "-map_chapters", "-1"]


class TakeError(Exception):
    pass


def take_id(orig_sha: str) -> str:
    return "f" + hashlib.sha256(f"upload:{orig_sha}".encode()).hexdigest()[:9]


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def ffprobe(p: Path) -> dict:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(p)],
                         check=True, capture_output=True, text=True).stdout
    return json.loads(out)


def audio_streams(p: Path) -> int:
    return sum(1 for s in ffprobe(p).get("streams", []) if s.get("codec_type") == "audio")


def fit_box(w: int, h: int) -> tuple[int, int]:
    bw, bh = BOX if h >= w else BOX[::-1]
    s = min(1.0, bw / w, bh / h)
    return (int(round(w * s / 2)) * 2, int(round(h * s / 2)) * 2)


def video_plan(info: dict) -> dict:
    """footage.py の video_plan と同じ: 写すだけで済むか、符号化し直すか。"""
    v = next(s for s in info["streams"] if s.get("codec_type") == "video")
    w, h = int(v["width"]), int(v["height"])
    rot = 0
    for sd in v.get("side_data_list", []) or []:
        if "rotation" in sd:
            rot = int(sd["rotation"])
    rot = rot or int((v.get("tags") or {}).get("rotate", 0) or 0)
    if rot % 180:
        w, h = h, w
    num, den = (v.get("r_frame_rate") or "0/1").split("/")
    anum, aden = (v.get("avg_frame_rate") or "0/1").split("/")
    fps = int(num) / max(1, int(den))
    afps = int(anum) / max(1, int(aden))
    fw, fh = fit_box(w, h)
    copy = (v.get("codec_name") == "h264" and v.get("pix_fmt") == "yuv420p" and abs(fps - FPS) < 1e-6
            and abs(afps - FPS) < 1e-3 and (fw, fh) == (w, h) and rot % 360 == 0)
    return {"copy": copy, "w": fw, "h": fh, "fps": fps, "codec": v.get("codec_name")}


X264 = ["-c:v", "libx264", "-preset", "slow", "-crf", "14", "-profile:v", "high", "-color_primaries", "bt709",
        "-color_trc", "bt709", "-colorspace", "bt709"]


def strip_audio(src: Path, dst: Path) -> dict:
    """音なしの作業用（footage.py の strip_audio と同じ組）。作ったあと音の流れを数え、1本でもあれば止まる。"""
    plan = video_plan(ffprobe(src))
    tmp = dst.with_suffix(".part.mp4")
    common = [*STRIP, "-movflags", "+faststart"]
    if plan["copy"]:
        cmd = ["ffmpeg", "-v", "error", "-y", "-i", str(src), *common, "-c:v", "copy", str(tmp)]
    else:
        vf = f"fps={FPS},scale={plan['w']}:{plan['h']}:flags=lanczos,format=yuv420p"
        cmd = ["ffmpeg", "-v", "error", "-y", "-i", str(src), *common, "-vf", vf, *X264, str(tmp)]
    subprocess.run(cmd, check=True)
    n = audio_streams(tmp)
    if n:
        tmp.unlink(missing_ok=True)
        raise TakeError(f"作業用に音の流れが {n}本残った。作業用は作らない")
    tmp.replace(dst)
    return plan


def audio_window(src: Path, dst: Path) -> dict:
    """音を残した窓（取り込みの窓・hookmap の窓と同じ組: h264 30コマ/秒・AAC 48kHz 2ch・付け札なし）。
    元に音の流れが無ければ止まる（音を残すと名指したのに無音の窓を渡さない）。"""
    if audio_streams(src) < 1:
        raise TakeError("音を残すと名指した素材に、音の流れが無い")
    plan = video_plan(ffprobe(src))
    vf = f"fps={FPS},scale={plan['w']}:{plan['h']}:flags=lanczos,format=yuv420p"
    tmp = dst.with_suffix(".part.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-map", "0:v:0", "-map", "0:a:0",
                    "-sn", "-dn", "-map_metadata", "-1", "-map_chapters", "-1", "-vf", vf, *X264,
                    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart",
                    str(tmp)], check=True)
    info = ffprobe(tmp)
    if sum(1 for s in info["streams"] if s.get("codec_type") == "audio") != 1:
        tmp.unlink(missing_ok=True)
        raise TakeError("音を残した窓に音の流れが1本でない")
    tmp.replace(dst)
    secs = float(info["format"]["duration"])
    v = next(s for s in info["streams"] if s.get("codec_type") == "video")
    frames = int(v.get("nb_frames") or round(secs * FPS))
    return {"w": plan["w"], "h": plan["h"], "fps": FPS, "frames": frames, "seconds": round(frames / FPS, 3)}


def strip_sheet(mp4: Path, out: Path, secs: float) -> None:
    """footage.py の strip_sheet と同じ: 1秒ごとのコマを横に並べた1枚（私有。顔が写る）。"""
    n = max(1, int(secs) + (1 if secs - int(secs) > 0.3 else 0))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(mp4), "-vf",
                    f"fps=1,scale=180:-2,tile={n}x1:padding=4:color=white", "-frames:v", "1",
                    "-q:v", "4", str(out)], check=True)


def photo_work(src: Path, dst: Path) -> tuple[int, int]:
    """footage.py の photo_work と同じ: 向きを直して箱に収め、EXIF（位置）を書かない JPEG。"""
    from PIL import Image, ImageOps
    try:
        import pillow_heif  # noqa: F401
        pillow_heif.register_heif_opener()
    except ImportError:
        pass
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    w, h = fit_box(*im.size)
    if (w, h) != im.size:
        im = im.resize((w, h), Image.LANCZOS)
    im.save(dst, "JPEG", quality=92)
    return w, h


def times(taken_at: str) -> dict:
    t = dt.datetime.fromisoformat(taken_at)
    if t.tzinfo is None:
        raise TakeError("撮った時刻に時差が無い")
    u = t.astimezone(dt.timezone.utc)
    return {"taken_utc": u.isoformat(timespec="seconds"), "taken_local": t.strftime("%Y-%m-%d %H:%M:%S"),
            "tz": t.strftime("%z"), "taken_jst": u.astimezone(JST).strftime("%Y-%m-%d %H:%M:%S")}


def take_core(catalog: dict, batch: str, *, get_obj, put_obj, has_obj, work: Path, audio: set[str],
              today: str) -> dict:
    """目録の全部を作業用にして `footage/<sha256>` に上げ、台帳の行（公開の欄だけ）と音の窓を返す。

    `get_obj(object, path)` `put_obj(name, path, content_type)` `has_obj(name)` は selftest が偽物を渡す。
    `audio` は元の sha256 の頭16字（目録の置き場の名前）か `all`。1本ずつ落として、上げたら手元から消す。"""
    prefix = f"uploads/{batch}/"
    rows, windows, seen = [], [], set()
    for e in catalog.get("items", []):
        obj, orig = str(e.get("object", "")), str(e.get("sha", ""))
        if not obj.startswith(prefix) or Path(obj).name[:16] != orig[:16]:
            raise TakeError("目録の置き場が回の置き場でない")
        i = str(e.get("id") or take_id(orig))  # 素材の台帳から来た1本は、台帳の ID のまま載せる（need.py）
        if i in seen:
            continue
        seen.add(i)
        video = e.get("kind") == "video"
        src = work / f"src{Path(obj).suffix.lower()}"
        get_obj(obj, src)
        try:
            if sha256_file(src) != orig:
                raise TakeError("置き場の中身が目録の sha256 と違う")
            row = {"id": i, "kind": "video" if video else "photo", **times(e["takenAt"]),
                   "desc": str(e.get("what") or "")[:60], "added": today}
            made: list[Path] = []
            if video:
                wk = work / f"{i}.mp4"
                plan = strip_audio(src, wk)
                secs = round(float(ffprobe(wk)["format"]["duration"]), 3)
                row.update(w=plan["w"], h=plan["h"], seconds=secs, ext=".mp4")
                sheet = work / f"{i}.sheet.jpg"
                strip_sheet(wk, sheet, secs)
                made += [wk, sheet]
                if "all" in audio or orig[:16] in audio:
                    win = work / f"{i}.audio.mp4"
                    wi = audio_window(src, win)
                    made.append(win)
                    windows.append({"id": i, "batch": batch, **wi, "sha256": sha256_file(win),
                                    "bytes": win.stat().st_size})
            else:
                wk = work / f"{i}.jpg"
                w, h = photo_work(src, wk)
                row.update(w=w, h=h, seconds=0, ext=".jpg")
                sheet = wk
                made.append(wk)
            row.update(sha256=sha256_file(wk), bytes=wk.stat().st_size, sheet=sha256_file(sheet))
            for p in made:
                h = sha256_file(p)
                if not has_obj(STORE + h):
                    put_obj(STORE + h, p, "image/jpeg" if p.suffix == ".jpg" else "video/mp4")
            rows.append({k: row[k] for k in PUBLIC_KEYS if k in row})
        finally:
            src.unlink(missing_ok=True)
            for p in work.glob("f*.*"):
                p.unlink()
    return {"format": FORMAT, "batch": batch, "rows": rows, "windows": windows}
