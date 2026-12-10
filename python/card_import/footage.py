"""ショートの素材の目録（`docs/card-import.md` 7章）。共有リンクで来た写真と動画の**全部**を対象にする。

ショートの担当は、**この目録だけを読んで**どの素材を使うかを選ぶ。中身は非公開の置き場
（`live-streaming-d3cac-shorts-preview` の `uploads/<回>/`。30日で消える）にあり、リポジトリには置かない。

目録の1行: 番号・写真か動画か・撮った時刻（その土地）・長さ（動画）・縦横・何が写っているか1行・置き場。
「何が写っているか」は CLIP の文の当て（ゼロショット）で、確からしさの上位を `・` でつなぐ。
**人を名前で書かない**（「人」としか書かない）。位置は共有リンクから来ない（`album.py` の頭）ので、
場所の名前は書かない。どの街かは日付で旅程から引く。
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

FORMAT = "card-import-footage/1"

# 何が写っているか。日本語の札 → 英語の文（ViT-B-32 は英語の文で学習されている）
LABELS: dict[str, list[str]] = {
    "料理": ["a photo of a dish of food", "a photo of a meal on a table"],
    "お菓子・パン": ["a photo of pastries or bread", "a photo of cakes and sweets"],
    "飲みもの": ["a photo of a hot drink in a cup", "a photo of wine or beer in a glass"],
    "クリスマスマーケット": ["a photo of a christmas market with wooden stalls",
                       "a photo of a christmas market at night with lights"],
    "イルミネーション": ["a photo of christmas lights and illuminations", "a photo of a decorated christmas tree"],
    "屋台・市場": ["a photo of a street food stall", "a photo of a market with produce"],
    "店": ["a photo of a shop interior", "a photo of a shop window"],
    "カフェ・レストラン": ["a photo of the inside of a cafe", "a photo of a restaurant interior"],
    "街並み": ["a photo of a city street with buildings", "a photo of an old town square"],
    "夜の街": ["a photo of a city street at night", "a photo of a night view of a town"],
    "教会・歴史的な建物": ["a photo of a church or a cathedral", "a photo of a historic building or a castle"],
    "博物館・美術館": ["a photo of a museum exhibit", "a photo of paintings in a gallery"],
    "自然・公園": ["a photo of a park with trees", "a photo of nature and forest"],
    "山": ["a photo of mountains", "a photo of a mountain view"],
    "海・川・湖": ["a photo of the sea", "a photo of a river or a lake"],
    "雪": ["a photo of snow", "a photo of a snowy landscape"],
    "猫": ["a photo of a cat", "a photo of a cat on the street"],
    "犬": ["a photo of a dog", "a photo of a dog on a leash"],
    "鳥": ["a photo of birds", "a photo of pigeons"],
    "人": ["a photo of a person", "a photo of people walking"],
    "自撮り": ["a selfie", "a selfie of a person holding a phone"],
    "電車・駅": ["a photo of a train or a train station", "a photo taken inside a train"],
    "バス・車": ["a photo of a bus or a car", "a photo taken inside a bus"],
    "飛行機・空港": ["a photo of an airplane", "a photo of an airport terminal"],
    "宿の部屋": ["a photo of a hotel room with a bed", "a photo of a room in a guesthouse"],
    "看板・文字": ["a photo of a sign with text", "a photo of a menu board"],
    "画面・書類": ["a screenshot of a phone screen", "a photo of a document or a ticket"],
}
# 1行に書く札の数と、書く下限（これより低い札は書かない）
TOP = 3
FLOOR = 0.12


def describe(probs: dict[str, float]) -> str:
    top = sorted(probs.items(), key=lambda kv: -kv[1])
    words = [k for k, p in top[:TOP] if p >= FLOOR]
    return "・".join(words or [top[0][0]])


def probe_video(path: Path) -> dict:
    """長さ・縦横（回転を反映）・撮った時刻の札。ffprobe。**位置の札は読まない。**"""
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format",
                            "-show_streams", str(path)], capture_output=True, text=True, timeout=120)
    except (OSError, subprocess.SubprocessError):
        return {}
    if r.returncode != 0:
        return {}
    j = json.loads(r.stdout or "{}")
    v = next((s for s in j.get("streams", []) if s.get("codec_type") == "video"), {})
    w, h = int(v.get("width") or 0), int(v.get("height") or 0)
    rot = 0
    for sd in v.get("side_data_list") or []:
        if "rotation" in sd:
            rot = int(sd["rotation"])
    rot = int((v.get("tags") or {}).get("rotate", rot) or 0)
    if abs(rot) % 180 == 90:
        w, h = h, w
    fmt = j.get("format") or {}
    return {"duration": round(float(fmt.get("duration") or 0), 2), "w": w, "h": h,
            "created": (fmt.get("tags") or {}).get("creation_time")}


def video_frames(path: Path, duration: float, n: int = 3) -> list[Image.Image]:
    """長さの 1/4・1/2・3/4 のコマ（長辺640）。ffmpeg は回転を自分で焼く。"""
    out = []
    for k in range(1, n + 1):
        t = max(0.0, duration * k / (n + 1))
        try:
            r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", str(path), "-frames:v", "1",
                                "-vf", "scale='if(gt(iw,ih),640,-2)':'if(gt(iw,ih),-2,640)'",
                                "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True, timeout=120)
        except (OSError, subprocess.SubprocessError):
            break
        if r.returncode == 0 and r.stdout:
            import io
            out.append(Image.open(io.BytesIO(r.stdout)).convert("RGB"))
    return out


def mean_probs(rows: list[dict[str, float]]) -> dict[str, float]:
    if not rows:
        return {}
    return {k: sum(r[k] for r in rows) / len(rows) for k in rows[0]}


def entry(n: int, video: bool, sha: str, taken: str, w: int, h: int, desc: str, obj: str,
          duration: float | None = None, card: str | None = None) -> dict:
    """目録の1行。**この欄だけ**（位置・元の名前・URL を入れない）。"""
    e = {"n": n, "kind": "video" if video else "photo", "sha": sha, "takenAt": taken,
         "w": w, "h": h, "what": desc, "object": obj}
    if video:
        e["duration"] = duration
    if card:
        e["card"] = card
    return e


ENTRY_KEYS = {"n", "kind", "sha", "takenAt", "w", "h", "what", "object", "duration", "card"}


def catalog(batch: str, bucket: str, prefix: str, keep_days: int, entries: list[dict]) -> dict:
    for e in entries:
        extra = set(e) - ENTRY_KEYS
        if extra:
            raise ValueError(f"目録に約束に無い欄: {sorted(extra)}")
    return {"format": FORMAT, "batch": batch, "bucket": bucket, "prefix": prefix,
            "keepDays": keep_days,
            "counts": {"photo": sum(e["kind"] == "photo" for e in entries),
                       "video": sum(e["kind"] == "video" for e in entries)},
            "items": entries}


def markdown(cat: dict) -> str:
    """ショートの担当が読む表。1行1素材。"""
    lines = [f"# ショートの素材の目録 `{cat['batch']}`", "",
             f"写真 {cat['counts']['photo']}・動画 {cat['counts']['video']}。中身は非公開の置き場 "
             f"`gs://{cat['bucket']}/{cat['prefix']}`（{cat['keepDays']}日で消える）。",
             "", "| # | 種類 | 撮った時刻 | 長さ | 縦横 | 何が写っているか | カード |",
             "| ---: | --- | --- | ---: | --- | --- | --- |"]
    for e in cat["items"]:
        dur = f"{e['duration']:.1f}秒" if e.get("duration") else ""
        lines.append(f"| {e['n']} | {'動画' if e['kind'] == 'video' else '写真'} | {e['takenAt'][:16]} | "
                     f"{dur} | {e['w']}×{e['h']} | {e['what']} | {e.get('card', '')} |")
    return "\n".join(lines) + "\n"


def contact_sheet(thumbs: list[tuple[int, Image.Image]], out: Path, cols: int = 6, cell: int = 240) -> Path:
    """番号つきの一覧画（目録の番号と同じ）。**封をして返す側でだけ使う**（顔が写る）。"""
    rows = (len(thumbs) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell, max(1, rows) * cell), (24, 24, 24))
    d = ImageDraw.Draw(sheet)
    for i, (n, im) in enumerate(thumbs):
        im = im.copy()
        im.thumbnail((cell - 8, cell - 8))
        x, y = (i % cols) * cell, (i // cols) * cell
        sheet.paste(im, (x + (cell - im.width) // 2, y + (cell - im.height) // 2))
        d.rectangle([x + 2, y + 2, x + 44, y + 24], fill=(0, 0, 0))
        d.text((x + 6, y + 6), str(n), fill=(255, 255, 0))
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, quality=80)
    return out
