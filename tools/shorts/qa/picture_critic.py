#!/usr/bin/env python3
"""**編集を知らない画の批評役を1人、`claude -p` で回し、合否を `picture_gate.py` で数える**（#1690・帳面 F-116）。

    python3 tools/shorts/qa/picture_critic.py <書き出した mp4> --name <書き出しの名前> --out <scratch>/pcritic/<名前> \
        --runs <scratch>/pcritic/runs.jsonl                        # 1人目
    python3 tools/shorts/qa/picture_critic.py <直した mp4> --name <同じ名前> --round 2 --out … --runs …   # 2人目（1回だけ）
    python3 tools/shorts/qa/picture_critic.py <mp4> --calibrate --label "#1662 p1 その1" --out …    # 物差しの合わせ（回数に数えない）

終了コード: `picture_gate.py` と同じ（0=通る / 1=落ちる / 2=回せない・JSON が読めない・回数の上限）。

原稿の批評役（`tools/shorts/script/critic.py` → `critic_gate.py`）と同じ形。違うのは、渡すのが原稿ではなく**書き出しのコマ**であること。

## 何を渡し、何を渡さないか

- 渡す: 雛形 `references/picture_critic_prompt.md` に、帳面の 分類＝画 の項目（と題の札の項目）を**毎回帳面から作った**カード（ID・題・決まり）と、
  `production.md` 3 の当て表を差し込んだ1枚。それと書き出しのコマ: **フック（0〜3秒）は 0.25秒ごとに 540x960 で1枚ずつ**、
  **本編は 0.5秒ごとに 432x768 を3コマずつ横に並べた絵**（左上に時刻）。画像の数は 60秒の動画でも 50枚に収まる（API の上限は 100枚）
- 渡さない: 原稿・spec・指示書・編集の往復・機械の検査の数・作った担当の言い分（作った人の目を入れない。F-116）。
  字幕はコマに焼いてあるので、言葉の物が写っているか（F-014）はコマから読める
- **道具を持たせない**（`--tools ""`）・MCP も設定も読ませない・**リポジトリの外の空の置き場で起こす**（中で起こすと CLAUDE.md を拾い、
  返事が空になった。2026-12-10）。画像は `--input-format stream-json` の1通に、字と交互に入れて渡す

## 回数（批評役2人・直し2回。F-044・F-115）

`--runs` の控えに、同じ `--name` の批評役（`--calibrate` でないもの）が2人いれば、3人目は回さずに 2 で止まる。
2人目で落ちた書き出しは見せない（`picture_gate.py`）。

## 控え

`--out` に `prompt.md`（渡した字）・`frames/`（渡したコマ）・`critic.json`（返した JSON）・`raw.jsonl`（`claude -p` の出力そのまま）・`gate.txt`。
"""
from __future__ import annotations

import argparse
import base64
import json
import re
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
import focus  # noqa: E402
import picture_gate as gate  # noqa: E402

REFS = ROOT / ".claude/skills/viral-shorts-creator/references"
TMPL = REFS / "picture_critic_prompt.md"
PRODUCTION = REFS / "production.md"
MARK = "<!-- ここから下が、担当に渡る字 -->"
SYSTEM = ("あなたは縦型ショートの画の批評役。渡された字とコマだけを見て、決まった型の JSON だけを返す。"
          "ファイル・道具・往復の記録は使わない。")
MODEL = "claude-opus-5-5"   # 原稿の批評役（script/critic.py）と同じ
EFFORT = "high"
HOOK_STEP = 0.25
BODY_STEP = 0.5
HOOK_SIZE = (540, 960)
BODY_SIZE = (432, 768)
PER_SHEET = 3


# ---------------------------------------------------------------- 1枚の字

def cards_block(items: list) -> str:
    out = []
    for it in items:
        rule = re.sub(r"\s+", " ", it.fields.get("決まり", "")).strip()
        times = f"（{it.times}回言われた）" if it.times > 1 else ""
        out.append(f"- **{it.id}**（{it.category}）{it.title}{times}\n  決まり: {rule}")
    return "\n".join(out)


def table_block(text: str | None = None) -> str:
    """`production.md` 3 の当て表（| 見るもの | どう見るか | 落とす例 |）。表が見つからなければ止める。"""
    text = text if text is not None else PRODUCTION.read_text(encoding="utf-8")
    m = re.search(r"^## 3\..*?$(.*?)^## 4\.", text, re.M | re.S)
    if not m:
        raise KeyError("production.md に「## 3.」の節が無い")
    rows = [ln for ln in m.group(1).splitlines() if ln.startswith("| ")]
    if len(rows) < 3:
        raise KeyError("production.md 3 に当て表が無い")
    return "\n".join(rows)


def fill(tmpl: str, values: dict) -> str:
    body = tmpl.split(MARK, 1)[-1].lstrip("\n")
    for k, v in values.items():
        body = body.replace("{{" + k + "}}", v)
    left = re.findall(r"\{\{(\w+)\}\}", body)
    if left:
        raise KeyError(f"雛形に埋めていない所がある: {left}")
    return body


def build_prompt(duration: float, hook_n: int, body_n: int, led=None, m: dict | None = None) -> str:
    items = gate.picture_items(led)
    m = m or {"hook_below": 0, "hook_n": hook_n, "body_below": 0, "body_n": body_n}
    return fill(TMPL.read_text(encoding="utf-8"), {
        "duration": f"{duration:.1f}", "hook_n": str(hook_n), "body_n": str(body_n),
        "hook_floor": f"{focus.LINES['hook_floor']:.0f}", "sharp_floor": f"{focus.LINES['sharp_floor']:.0f}",
        "hook_below": f"{m['hook_below']}/{m['hook_n']}",
        "body_below": f"{m['body_below']}/{m['body_n']}（{m['body_below'] / max(1, m['body_n']):.0%}）",
        "ids": "・".join(it.id for it in items), "cards": cards_block(items), "table": table_block()})


# ---------------------------------------------------------------- コマ

def label(img: np.ndarray, text: str) -> np.ndarray:
    import cv2
    out = img.copy()
    s = img.shape[1] / 432
    (tw, th), _ = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, 0.9 * s, max(1, int(2 * s)))
    cv2.rectangle(out, (0, 0), (tw + int(16 * s), th + int(16 * s)), (0, 0, 0), -1)
    cv2.putText(out, text, (int(8 * s), th + int(8 * s)), cv2.FONT_HERSHEY_SIMPLEX, 0.9 * s, (255, 255, 0),
                max(1, int(2 * s)), cv2.LINE_AA)
    return out


def sharp_of(rgb: np.ndarray) -> float | None:
    """そのコマの鮮明さ（`focus.frame_metrics`。字の升は外す）。一色・暗転のコマは None（判定しない）。"""
    m = focus.frame_metrics(rgb)
    return None if m["flat"] else m["sharp"]


def frames(mp4: Path, out: Path) -> tuple[list, list, float]:
    """（フックのコマ [(秒, 道, 鮮明さ)], 本編の絵 [(秒の並び, 道, 鮮明さの並び)], 長さ）。

    鮮明さは書き出しの検査（`sharpness`・`hook_picture`）と同じ物差しで、コマごとに字で添える。縮めた絵では、
    ぼけは目で見分けにくい（物差しを合わせたとき、批評役は配信の拡大の柔らかさと、ピントの外れを同じ重さで数えた）。
    """
    from PIL import Image
    dur = focus.probe(mp4)["duration"]
    out.mkdir(parents=True, exist_ok=True)
    hook = []
    for t, rgb in focus.read_every(mp4, HOOK_STEP, 0.0, min(focus.HOOK_END, dur), size=HOOK_SIZE):
        if t >= focus.HOOK_END - 1e-6:
            continue
        p = out / f"hook_{t:05.2f}.jpg"
        Image.fromarray(label(rgb, f"{t:.2f}s")).save(p, quality=90)
        hook.append((t, p, sharp_of(rgb)))
    import cv2
    full = focus.read_every(mp4, BODY_STEP, focus.HOOK_END, dur, size=focus.SIZE) if dur > focus.HOOK_END else []
    sharps = [sharp_of(rgb) for _, rgb in full]   # 測るのは検査と同じ大きさ。並べる絵だけ縮める
    body_frames = [(t, cv2.resize(rgb, BODY_SIZE, interpolation=cv2.INTER_AREA)) for t, rgb in full]
    sheets = []
    for k in range(0, len(body_frames), PER_SHEET):
        part = body_frames[k:k + PER_SHEET]
        tiles = [label(rgb, f"{t:.1f}s") for t, rgb in part]
        while len(tiles) < PER_SHEET:
            tiles.append(np.zeros_like(tiles[0]))
        gap = np.full((BODY_SIZE[1], 8, 3), 255, np.uint8)
        row = tiles[0]
        for tl in tiles[1:]:
            row = np.concatenate([row, gap, tl], axis=1)
        p = out / f"body_{part[0][0]:05.1f}.jpg"
        Image.fromarray(row).save(p, quality=88)
        sheets.append(([t for t, _ in part], p, sharps[k:k + PER_SHEET]))
    return hook, sheets, dur


def measured(hook: list, sheets: list) -> dict:
    """1枚に入れる、物差しの数（線より下のコマの数）。"""
    hv = [x for _, _, x in hook if x is not None]
    bv = [x for _, _, xs in sheets for x in xs if x is not None]
    return {"hook_below": sum(x < focus.LINES["hook_floor"] for x in hv), "hook_n": len(hv),
            "body_below": sum(x < focus.LINES["sharp_floor"] for x in bv), "body_n": len(bv)}


def message(prompt: str, hook: list, sheets: list) -> dict:
    """stream-json の1通（字・コマを交互に）。"""
    def img(p: Path) -> dict:
        return {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg",
                                            "data": base64.b64encode(p.read_bytes()).decode()}}
    content = [{"type": "text", "text": prompt}, {"type": "text", "text": "## フック（0〜3秒・0.25秒ごと）"}]
    def sv(x):
        return "鮮明さ 測らない（一色）" if x is None else f"鮮明さ {x:.0f}"
    for t, p, x in hook:
        content += [{"type": "text", "text": f"{t:.2f}秒（{sv(x)}）"}, img(p)]
    content.append({"type": "text", "text": "## 本編（3秒〜・0.5秒ごと・3コマずつ横に並べた絵）"})
    for ts, p, xs in sheets:
        content += [{"type": "text", "text": "・".join(f"{t:.1f}秒（{sv(x)}）" for t, x in zip(ts, xs))}, img(p)]
    content.append({"type": "text", "text": "以上が全部のコマです。決まった型の JSON だけを返してください。"})
    return {"type": "user", "message": {"role": "user", "content": content}}


# ---------------------------------------------------------------- 回す

def usage_of(res: dict) -> dict:
    mu = res.get("modelUsage") or {}
    tot = {"input_tokens": 0, "cache_read_input_tokens": 0, "cache_creation_input_tokens": 0, "output_tokens": 0}
    for v in mu.values():
        tot["input_tokens"] += v.get("inputTokens") or 0
        tot["cache_read_input_tokens"] += v.get("cacheReadInputTokens") or 0
        tot["cache_creation_input_tokens"] += v.get("cacheCreationInputTokens") or 0
        tot["output_tokens"] += v.get("outputTokens") or 0
    if not mu:
        u = res.get("usage") or {}
        tot = {k: u.get(k) or 0 for k in tot}
    return tot


def run(msg: dict, model: str, effort: str, timeout: int, raw_path: Path) -> dict:
    schema = (HERE / "picture_critic_schema.json").read_text(encoding="utf-8")
    cmd = ["claude", "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
           "--system-prompt", SYSTEM, "--tools", "", "--strict-mcp-config", "--disable-slash-commands",
           "--no-session-persistence", "--json-schema", schema, "--model", model]
    if effort:
        cmd += ["--effort", effort]
    with tempfile.TemporaryDirectory(prefix="pcritic-") as empty:
        r = subprocess.run(cmd, input=json.dumps(msg, ensure_ascii=False) + "\n", capture_output=True, text=True,
                           timeout=timeout, cwd=empty, check=False)
    raw_path.write_text(r.stdout + ("\n# stderr\n" + r.stderr[-4000:] if r.stderr else ""), encoding="utf-8")
    res = {}
    for ln in r.stdout.splitlines():
        try:
            d = json.loads(ln)
        except ValueError:
            continue
        if d.get("type") == "result":
            res = d
    return res


def prior_rounds(runs: Path | None, name: str) -> int:
    if not runs or not runs.exists():
        return 0
    n = 0
    for ln in runs.read_text(encoding="utf-8").splitlines():
        try:
            d = json.loads(ln)
        except ValueError:
            continue
        if d.get("name") == name and not d.get("calibrate") and d.get("ok"):
            n += 1
    return n


def main() -> int:
    ap = argparse.ArgumentParser(description="編集を知らない画の批評役を1人、claude -p で回す")
    ap.add_argument("mp4", type=Path, help="書き出した mp4（字つきの仕上がり）")
    ap.add_argument("--name", default="", help="書き出しの名前（回数を数える鍵。版を変えても同じ回なら同じ名前）")
    ap.add_argument("--round", type=int, choices=range(1, gate.ROUNDS + 1), default=1, help="何人目の批評役か")
    ap.add_argument("--calibrate", action="store_true", help="物差しの合わせ（回数に数えない。#1690 の表を作るとき）")
    ap.add_argument("--out", required=True, help="控えを置く場所（リポジトリの外）")
    ap.add_argument("--label", default="", help="控えの名前")
    ap.add_argument("--runs", type=Path, help="1回1行の控え（.jsonl）に足す。回数もここで数える（既定は --out の親の runs.jsonl）")
    ap.add_argument("--model", default=MODEL)
    ap.add_argument("--effort", default=EFFORT, help="low / medium / high / xhigh（空なら既定）")
    ap.add_argument("--timeout", type=int, default=1500)
    ap.add_argument("--prompt-only", action="store_true", help="1枚の字とコマだけ作って止まる（claude -p を回さない）")
    a = ap.parse_args()

    out = Path(a.out)
    a.runs = a.runs or out.parent / "runs.jsonl"   # 回数を数え漏らさない（--runs を付け忘れても、同じ置き場なら数える）
    if out.resolve().is_relative_to(ROOT.resolve()):
        print("控えの置き場がリポジトリの中（コマ・顔をリポジトリに置かない）", file=sys.stderr)
        return 2
    if not a.mp4.exists():
        print(f"無い: {a.mp4}", file=sys.stderr)
        return 2
    if not a.calibrate:
        if not a.name:
            print("--name が要る（回数を数える鍵）", file=sys.stderr)
            return 2
        done = prior_rounds(a.runs, a.name)
        if done >= gate.ROUNDS:
            print(f"✕ {a.name} はもう批評役が {done} 人回った（上限 {gate.ROUNDS}。F-044・F-115）。見せずに素材を選び直す",
                  file=sys.stderr)
            return 2
        if a.round <= done:
            a.round = done + 1
    out.mkdir(parents=True, exist_ok=True)
    try:
        hook, sheets, dur = frames(a.mp4, out / "frames")
        prompt = build_prompt(dur, len(hook), sum(len(sh[0]) for sh in sheets), m=measured(hook, sheets))
    except (OSError, KeyError, RuntimeError) as e:
        print(f"1枚を作れない: {e}", file=sys.stderr)
        return 2
    (out / "prompt.md").write_text(prompt, encoding="utf-8")
    if a.prompt_only:
        print(f"{out / 'prompt.md'}（{len(prompt):,}字・フック {len(hook)}コマ・本編 {len(sheets)}枚）")
        return 0
    msg = message(prompt, hook, sheets)
    start = datetime.now(timezone.utc)
    t0 = time.time()
    try:
        res = run(msg, a.model, a.effort, a.timeout, out / "raw.jsonl")
    except subprocess.TimeoutExpired:
        print(f"画の批評役が {a.timeout} 秒で返さなかった", file=sys.stderr)
        return 2
    data = res.get("structured_output")
    if data is None:
        try:
            data = json.loads(res.get("result") or "")
        except ValueError:
            data = None
    u = usage_of(res)
    rec = {"id": out.name, "name": a.name, "label": a.label or f"picture critic {out.name}", "round": a.round,
           "calibrate": a.calibrate, "start": start.isoformat(), "end": datetime.now(timezone.utc).isoformat(),
           "model": a.model, "effort": a.effort, "usage": u, "duration_ms": res.get("duration_ms") or round((time.time() - t0) * 1000),
           "cost_usd": res.get("total_cost_usd"), "images": len(hook) + len(sheets), "ok": data is not None,
           "hook": (data or {}).get("hook", {}).get("score"), "body": (data or {}).get("body", {}).get("score")}
    if a.runs:
        a.runs.parent.mkdir(parents=True, exist_ok=True)
        with open(a.runs, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    shown = sum(u.values())
    print(f"画の批評役: {a.model}・{a.effort or '既定'}  コマ {len(hook)}+{len(sheets)}枚  トークン {shown:,}（出力 {u['output_tokens']:,}）  "
          f"{rec['duration_ms'] / 1000:.0f}秒")
    if data is None:
        print(f"画の批評役の返事が JSON でない: {str(res.get('result'))[:300]}", file=sys.stderr)
        return 2
    (out / "critic.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    g = subprocess.run([sys.executable, str(HERE / "picture_gate.py"), str(out / "critic.json"), "--duration", f"{dur:.3f}"]
                       + ([] if a.calibrate else ["--round", str(a.round)]),
                       capture_output=True, text=True, timeout=120, check=False)
    (out / "gate.txt").write_text(g.stdout + g.stderr, encoding="utf-8")
    print(g.stdout + g.stderr, end="")
    return g.returncode


if __name__ == "__main__":
    sys.exit(main())
