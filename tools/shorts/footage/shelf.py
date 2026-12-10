#!/usr/bin/env python3
"""**素材の棚**: 回の候補の画を全部、機械で測って並べる。足切りの線より下は棚に入れない（#1690・帳面 F-116）。

    python3 tools/shorts/footage/shelf.py --out <scratch>/shelf <種類>=<ファイルか置き場> …
    python3 tools/shorts/footage/shelf.py --out <scratch>/shelf --stream-id <配信の id> \
        stream=<scratch>/ingest/<配信の id>/clips card=<あやと島カードの置き場>     # 撮影の素材は台帳から引く
    python3 tools/shorts/footage/shelf.py --out … --appeal …                    # 足切りを越えた画に、画の批評役が惹きの点を付ける

種類は `footage`（あやとが撮った写真・動画）・`card`（あやと島カード・ガイドの絵）・`photo`（ほかの写真）・`stream`（配信の区間）。
置き場を渡すと、中の写真（jpg・png・webp）と動画（mp4・mov・mkv・webm）を全部拾う。
`--stream-id` を渡すと、撮影の素材の台帳（`--footage-index`。既定 `shorts/footage/index.json`）から、その配信に結んだ素材を
手元の写し（`--footage-dir`。既定 `SHORTS_FOOTAGE_DIR` か `~/.cache/shorts/footage`）で拾う。台帳が無い枝では飛ばす。

## なぜ（#1690）

原稿を先に書き、行ごとに「名指す物が写っている画」を後から探していたので、画の無い行に人のいない石畳・ドアの横の掲示・
配信の粗い店内が入った。「あやとの動画は高画質」と出どころで決めていたが、実際は 3〜5秒の手持ちで、ピントずれ・ぶれ・
知らない人の顔を含んでいた。**原稿より先に、この棚を作る。原稿は棚に良い画がある出来事で組み、行ごとに棚の画を割り当てる。**
フック（0〜3秒）は棚の `hook_ok` の上位3つから選ぶ。

## 何を測るか（物差しは `tools/shorts/qa/focus.py`。書き出しの検査 `sharpness`・`hook_picture` と同じ）

候補の単位: 写真・カードは1枚で1つ。動画は **2秒ごとの窓**で1つ（配信の区間も同じ。窓の中の 0.33・1.0・1.67秒の3コマで鮮明さ・明るさ・顔、
1秒10コマで手ぶれ）。

| 欄 | 中身 | 足切り（下は棚に入れない） |
| --- | --- | --- |
| `sharp` | 鮮明さ（9:16 を 540x960 に縮めた升のラプラシアンの分散の 90 パーセンタイル。3コマの中央値） | **150 未満**（`focus.LINES["sharp_floor"]`） |
| `motion_ratio` | 向きの偏り（ぶれ） | 鮮明さが 300 未満で **0.35 未満** |
| `shake_px` | 手ぶれ（1秒10コマの画ぜんたいのずれの道筋の、2階差の中央値。540px あたり。画の中で動く物は数えない） | **3.0 を越える** |
| `exposure` | 明るさの平均・つぶれ・飛び | 平均 **45 未満**か、つぶれ **45% 越え**か、飛び **30% 越え** |
| `effective_short` | 1080x1920 に置くときの元の短い辺（横長は 9:16 に切った幅） | **900 未満**（配信 720px・横長の 1440x1080 の写真 608px は粗い） |
| `faces` | ぼかしていない顔の幅（画の幅の割合） | 足切りにはしない。**20% 未満の顔は知らない人**として `hook_ok` を外し、点を下げる |
| `text_share` | 焼いた字（明るい字に黒い縁）の見当の面積 | 足切りにはしない。点を下げる |
| `watermark` | 配信の「PRISM Live」の型との似ている度合い（配信だけ。`qa/watermark.py`） | 足切りにはしない（書き出しで下の帯を切り落とす） |

線の実測は `focus.py` の docstring と `tools/shorts/qa/README.md`（`sharpness`）。手ぶれの線は、あやとの撮影の素材 8本（2秒の窓 30）が
0.2〜1.8・#1662 p1 の歩いて撮った落ち着いた通りが 0.4〜0.5、目で「揺れる」と見た手持ちのカップ・壁が 4〜32 だったので、その間の 3.0。

## 点（`score`。棚の並び）

`100 ×（0.6 × 鮮明さ + 0.25 × 解像度 + 0.15 × 明るさ）− 知らない人の顔 20 − 焼いた字 10`。
鮮明さは線（150）で 0・その10倍（1500）で 1 の対数、解像度は `effective_short / 1080`（1 まで）、明るさは平均が 60〜200 で 1。
`--appeal` を付けると、足切りを越えた画を番号つきの一覧にして画の批評役（`claude -p`）に「惹き」を0〜100で付けさせ、
`score` を機械の点と惹きの平均にする。**惹きは機械では測らない。**

## 出るもの（`--out`）

- `shelf.json` — `items`（棚。点の高い順。`hook_ok`）・`excluded`（足切りで外したものと理由）・`lines`（線）・`counts`
- `shelf.jpg` — 棚の上位（既定 30）の一覧の絵（番号・点・種類・どこの何秒か）。`excluded.jpg` — 外したものの一覧（理由つき）
- 絵は `--out` に置く（リポジトリの中には置かない。顔が写る）
"""
from __future__ import annotations

import argparse
import base64
import json
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
QA = ROOT / "tools/shorts/qa"
sys.path.insert(0, str(QA))
import focus  # noqa: E402

KINDS = ("footage", "card", "photo", "stream")
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"}
VIDEO_EXT = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}
WINDOW = 2.0               # 動画の候補の窓（秒）
WIN_SAMPLES = (0.33, 1.0, 1.67)
SHAKE_STEP = 0.1
FOOTAGE_INDEX = ROOT / "shorts" / "footage" / "index.json"
SHEET_TOP = 30
APPEAL_MODEL = "claude-opus-5-5"


# ---------------------------------------------------------------- 候補を集める

def expand(kind: str, path: Path) -> list:
    if path.is_dir():
        files = sorted(p for p in path.rglob("*") if p.suffix.lower() in IMAGE_EXT | VIDEO_EXT and p.is_file())
    else:
        files = [path]
    return [(kind, p) for p in files if p.exists()]


def from_index(stream_id: str, index: Path, store: Path) -> tuple[list, list]:
    """撮影の素材の台帳から、その配信に結んだ素材（手元の写しがあるもの）。（[(種類, 道)], 写しが無い ID）。"""
    if not index.exists():
        return [], []
    j = json.loads(index.read_text(encoding="utf-8"))
    out, missing = [], []
    for it in j.get("items") or []:
        if ((it.get("stream") or {}).get("video")) != stream_id:
            continue
        cands = [store / f"{it['id']}{it.get('ext') or ''}", store / f"{it['id']}.mp4", store / str(it.get("sha256") or "-")]
        hit = next((c for c in cands if c.is_file()), None)
        if hit:
            out.append(("footage", hit))
        else:
            missing.append(it["id"])
    return out, missing


# ---------------------------------------------------------------- 測る

def read_image(path: Path) -> np.ndarray:
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    return np.asarray(im)


def judge(c: dict) -> list:
    """足切りの理由（無ければ空）。"""
    L = focus.LINES
    why = []
    if c.get("flat"):
        why.append("平ら（一色・暗転）")
    if c["sharp"] < L["sharp_floor"]:
        why.append(f"ぼけ（鮮明さ {c['sharp']:.0f} < {L['sharp_floor']:.0f}）")
    elif c["sharp"] < 2 * L["sharp_floor"] and c["motion_ratio"] < L["motion_ratio"]:
        why.append(f"ぶれ（向きの比 {c['motion_ratio']:.2f} < {L['motion_ratio']}・鮮明さ {c['sharp']:.0f}）")
    if c.get("shake_px") is not None and c["shake_px"] > L["shake_px"]:
        why.append(f"手ぶれ（{c['shake_px']:.1f}px > {L['shake_px']}）")
    e = c["exposure"]
    if e["mean"] < L["dark_mean"] or e["dark"] > L["dark_share"]:
        why.append(f"暗い（平均 {e['mean']:.0f}・つぶれ {e['dark']:.0%}）")
    if e["bright"] > L["bright_share"]:
        why.append(f"飛び（{e['bright']:.0%}）")
    if c["effective_short"] < L["effective_short"]:
        why.append(f"粗い（元の短い辺 {c['effective_short']}px < {L['effective_short']}）")
    return why


def score(c: dict) -> float:
    L = focus.LINES
    qs = min(1.0, max(0.0, math.log10(max(c["sharp"], 1e-6) / L["sharp_floor"])))
    res = min(1.0, c["effective_short"] / 1080)
    m = c["exposure"]["mean"]
    ex = 1.0 if 60 <= m <= 200 else max(0.0, 1 - min(abs(m - 60), abs(m - 200)) / 60)
    s = 100 * (0.6 * qs + 0.25 * res + 0.15 * ex)
    if c.get("stranger_face"):
        s -= 20
    if c.get("text_share", 0) > 0.10:
        s -= 10
    return round(max(0.0, s), 1)


def faces_of(rgbs: list) -> tuple[list, bool | None]:
    seen, det = [], False
    for rgb in rgbs:
        fb = focus.face_boxes(rgb)
        if fb is None:
            return [], None
        det = True
        seen += [b[4] for b in fb]
    return seen, det


def watermark_of(rgb_native: np.ndarray) -> float | None:
    try:
        import cv2
        import watermark as wm
    except ImportError:
        return None
    tpl, _, meta = wm.load_template()
    big = cv2.resize(rgb_native, (1080, 1920), interpolation=cv2.INTER_CUBIC)
    s, *_ = wm.scan(cv2, cv2.cvtColor(big, cv2.COLOR_RGB2GRAY), tpl, meta["scale"])
    return round(float(s), 3)


def measure_image(kind: str, path: Path) -> dict:
    rgb = read_image(path)
    h, w = rgb.shape[:2]
    small = focus.to_size(rgb)
    fm = focus.frame_metrics(small)
    tm = focus.text_mask(small)
    fw, det = faces_of([small])
    c = {"kind": kind, "file": str(path), "t": None, "w": w, "h": h, "sharp": fm["sharp"], "sharp_min": fm["sharp"],
         "motion_ratio": fm["motion_ratio"], "shake_px": None, "exposure": fm["exposure"], "flat": fm["flat"],
         "effective_short": focus.effective_short(w, h), "faces": fw, "face_detector": det,
         "stranger_face": any(x < focus.LINES["stranger_face_w"] for x in fw), "text_share": round(float(tm.mean()), 3),
         "watermark": None, "_thumb": small}
    return c


def measure_video(kind: str, path: Path, step: float = WINDOW) -> list:
    pr = focus.probe(path)
    w, h, dur = pr["w"], pr["h"], pr["duration"]
    out = []
    t = 0.0
    while t + 0.5 <= dur:
        end = min(dur, t + step)
        fr = focus.read_every(path, SHAKE_STEP, t, end)
        if not fr:
            break
        picks = []
        for off in WIN_SAMPLES:
            want = t + off * (end - t) / WINDOW
            picks.append(min(fr, key=lambda x: abs(x[0] - want)))
        fms = [focus.frame_metrics(rgb) for _, rgb in picks]
        sh = [f["sharp"] for f in fms]
        mid = picks[len(picks) // 2][1]
        fw, det = faces_of([rgb for _, rgb in picks])
        wmk = None
        if kind == "stream":
            nat = focus.read_frames(path, [picks[len(picks) // 2][0]], size=(w, h), crop=False)
            wmk = watermark_of(nat[0][1]) if nat else None
        c = {"kind": kind, "file": str(path), "t": round(t, 2), "to": round(end, 2), "w": w, "h": h,
             "sharp": round(float(np.median(sh)), 1), "sharp_min": round(float(min(sh)), 1),
             "motion_ratio": round(float(np.median([f["motion_ratio"] for f in fms])), 3),
             "shake_px": focus.shake_px([focus.gray_of(rgb) for _, rgb in fr]),
             "exposure": fms[len(fms) // 2]["exposure"], "flat": all(f["flat"] for f in fms),
             "effective_short": focus.effective_short(w, h), "faces": fw, "face_detector": det,
             "stranger_face": any(x < focus.LINES["stranger_face_w"] for x in fw),
             "text_share": round(float(focus.text_mask(mid).mean()), 3), "watermark": wmk, "_thumb": mid}
        out.append(c)
        t = round(t + step, 6)
    return out


# ---------------------------------------------------------------- 一覧の絵

def sheet(items: list, path: Path, note) -> None:
    import cv2
    from PIL import Image
    if not items:
        return
    tw, th = 180, 320
    cols = 6
    rows = (len(items) + cols - 1) // cols
    img = np.full((rows * (th + 44), cols * tw, 3), 24, np.uint8)
    for k, c in enumerate(items):
        x, y = (k % cols) * tw, (k // cols) * (th + 44)
        img[y:y + th, x:x + tw] = cv2.resize(c["_thumb"], (tw, th), interpolation=cv2.INTER_AREA)
        lines = note(k, c)
        for j, ln in enumerate(lines[:2]):
            cv2.putText(img, ln, (x + 4, y + th + 18 + 20 * j), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1, cv2.LINE_AA)
    Image.fromarray(img).save(path, quality=85)


def where(c: dict) -> str:
    name = Path(c["file"]).name
    name = name if len(name) <= 18 else name[:8] + "…" + name[-8:]
    return f"{name}" + (f" {c['t']:.0f}s" if c.get("t") is not None else "")


# ---------------------------------------------------------------- 惹き（画の批評役）

APPEAL_SCHEMA = {"type": "object", "properties": {"items": {"type": "array", "items": {
    "type": "object", "properties": {"n": {"type": "integer"}, "appeal": {"type": "integer", "minimum": 0, "maximum": 100},
                                     "why": {"type": "string"}},
    "required": ["n", "appeal", "why"], "additionalProperties": False}}}, "required": ["items"], "additionalProperties": False}


def appeal(items: list, about: str, timeout: int = 900) -> dict:
    """足切りを越えた画に、画の批評役が「惹き」の点を付ける。{番号: (点, 理由)}。"""
    from io import BytesIO
    from PIL import Image
    content = [{"type": "text", "text": (
        "あなたは縦型ショートの画の批評役。下の番号つきの画（素材の候補）を1枚ずつ見て、スクロールしてきた初めての視聴者が"
        "この画で指を止めるか（惹き）を0〜100で付ける。90以上=一目で何か分かり見たくなる（料理の寄り・景色・表情・出来事の瞬間）、"
        "50=何が写っているか分かるが止まる理由が無い（平凡な街・壁・掲示）、20以下=何か分からない・意味が無い。"
        f"動画の話: {about or '（書いていない）'}。全部の番号に1つずつ返す。JSON だけ。")}]
    for k, c in enumerate(items, 1):
        buf = BytesIO()
        Image.fromarray(c["_thumb"]).resize((270, 480)).save(buf, format="JPEG", quality=85)
        content += [{"type": "text", "text": f"{k}番"},
                    {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg",
                                                 "data": base64.b64encode(buf.getvalue()).decode()}}]
    msg = {"type": "user", "message": {"role": "user", "content": content}}
    cmd = ["claude", "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--tools", "",
           "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
           "--json-schema", json.dumps(APPEAL_SCHEMA), "--model", APPEAL_MODEL]
    with tempfile.TemporaryDirectory(prefix="shelf-appeal-") as empty:
        r = subprocess.run(cmd, input=json.dumps(msg) + "\n", capture_output=True, text=True, timeout=timeout, cwd=empty)
    data = None
    for ln in r.stdout.splitlines():
        try:
            d = json.loads(ln)
        except ValueError:
            continue
        if d.get("type") == "result":
            data = d.get("structured_output")
    return {x["n"]: (x["appeal"], x["why"]) for x in (data or {}).get("items", [])}


# ---------------------------------------------------------------- まとめ

def build(sources: list, appeal_about: str | None = None, appeal_max: int = 90) -> dict:
    cands = []
    for kind, p in sources:
        if p.suffix.lower() in IMAGE_EXT:
            cands.append(measure_image(kind, p))
        elif p.suffix.lower() in VIDEO_EXT:
            cands += measure_video(kind, p)
    keep, out = [], []
    for c in cands:
        why = judge(c)
        c["score"] = score(c)
        c["hook_ok"] = not why and c["sharp"] >= focus.LINES["hook_floor"] and not c["stranger_face"]
        if why:
            c["excluded"] = why
            out.append(c)
        else:
            keep.append(c)
    keep.sort(key=lambda c: -c["score"])
    if appeal_about is not None and keep:
        top = keep[:appeal_max]
        got = appeal(top, appeal_about)
        for k, c in enumerate(top, 1):
            if k in got:
                c["appeal"], c["appeal_why"] = got[k]
                c["machine_score"] = c["score"]
                c["score"] = round((c["score"] + c["appeal"]) / 2, 1)
        keep.sort(key=lambda c: -c["score"])
    for k, c in enumerate(keep, 1):
        c["rank"] = k
    return {"items": keep, "excluded": out}


def strip(c: dict) -> dict:
    return {k: v for k, v in c.items() if not k.startswith("_")}


def main() -> int:
    ap = argparse.ArgumentParser(description="素材の棚: 回の候補の画を全部測って並べ、足切りの線より下を外す")
    ap.add_argument("sources", nargs="*", help="<種類>=<ファイルか置き場>（種類は footage / card / photo / stream）")
    ap.add_argument("--out", required=True, help="置き場（リポジトリの外）。shelf.json・shelf.jpg・excluded.jpg")
    ap.add_argument("--stream-id", help="撮影の素材の台帳から、この配信に結んだ素材を足す")
    ap.add_argument("--footage-index", type=Path, default=FOOTAGE_INDEX, help="撮影の素材の台帳（既定 shorts/footage/index.json）")
    ap.add_argument("--footage-dir", type=Path,
                    default=Path(os.environ.get("SHORTS_FOOTAGE_DIR") or "~/.cache/shorts/footage").expanduser(),
                    help="撮影の素材の手元の写し")
    ap.add_argument("--appeal", action="store_true", help="足切りを越えた画に、画の批評役（claude -p）が惹きの点を付ける")
    ap.add_argument("--about", default="", help="動画の話（--appeal の批評役に渡す1行）")
    ap.add_argument("--top", type=int, default=SHEET_TOP, help="一覧の絵に並べる数")
    a = ap.parse_args()

    out = Path(a.out).expanduser()
    if out.resolve().is_relative_to(ROOT.resolve()):
        print("✕ 置き場がリポジトリの中（顔の写る絵を置かない）", file=sys.stderr)
        return 2
    srcs, bad = [], []
    for s in a.sources:
        kind, eq, p = s.partition("=")
        if not eq or kind not in KINDS:
            bad.append(s)
            continue
        srcs += expand(kind, Path(p).expanduser())
    if bad:
        print(f"✕ <種類>=<道> の形でない（種類は {'/'.join(KINDS)}）: {bad}", file=sys.stderr)
        return 2
    missing = []
    if a.stream_id:
        if not a.footage_index.exists():
            # 台帳はまだ master に無い（session 枝 claude/serene-darwin-sf09tt の footage.py が作る）。黙って空にしない
            print(f"注意: 撮影の素材の台帳が無い（{a.footage_index}）。あやとの動画・写真は候補に入っていない。"
                  "footage=<置き場> で足すか、台帳を作ってから回す", file=sys.stderr)
        got, missing = from_index(a.stream_id, a.footage_index, a.footage_dir)
        srcs += got
    if not srcs:
        print("✕ 測る候補が無い", file=sys.stderr)
        return 2
    out.mkdir(parents=True, exist_ok=True)
    res = build(srcs, a.about if a.appeal else None)
    keep, exc = res["items"], res["excluded"]
    sheet(keep[:a.top], out / "shelf.jpg",
          lambda k, c: [f"#{k + 1} {c['score']:.0f}{' H' if c['hook_ok'] else ''} {c['kind']}", where(c)])
    sheet(exc[:60], out / "excluded.jpg", lambda k, c: [c["excluded"][0][:24], where(c)])
    doc = {"version": 1, "lines": focus.LINES, "window_s": WINDOW,
           "counts": {"candidates": len(keep) + len(exc), "shelf": len(keep), "excluded": len(exc),
                      "hook_ok": sum(c["hook_ok"] for c in keep)},
           "footage_missing": missing, "items": [strip(c) for c in keep], "excluded": [strip(c) for c in exc]}
    (out / "shelf.json").write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    n = doc["counts"]
    print(f"棚: 候補 {n['candidates']}・棚に入った {n['shelf']}（フックに使える {n['hook_ok']}）・外した {n['excluded']}"
          + (f"・台帳にあるが手元に無い {len(missing)}" if missing else ""))
    for c in keep[:5]:
        print(f"  #{c['rank']} {c['score']:5.1f}{' フック可' if c['hook_ok'] else ''}  {c['kind']}  {where(c)}  鮮明さ {c['sharp']:.0f}")
    reasons: dict = {}
    for c in exc:
        r = c["excluded"][0].split("（")[0]
        reasons[r] = reasons.get(r, 0) + 1
    if reasons:
        print("  外した理由: " + "・".join(f"{k} {v}" for k, v in sorted(reasons.items(), key=lambda x: -x[1])))
    print(f"{out / 'shelf.json'}・{out / 'shelf.jpg'}")
    return 0 if keep else 1


if __name__ == "__main__":
    sys.exit(main())
