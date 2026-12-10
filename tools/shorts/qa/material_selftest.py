#!/usr/bin/env python3
"""**素材の決まり（ぼかさない・動画が先）の検査が、落ちるときに落ちるか。**

    python3 tools/shorts/qa/material_selftest.py

あやと（2026-12-03）: #1553・#1554「モザイクは不要です。今後も全て不要」（帳面 F-109）、
#1553「優先度は動画>静止画」「一カットずつが超重要」（帳面 F-094）。`check.py` の `no_blur`（`noblur.py`）と
`video_first`（`still.py` の `check_share`）が、時間割（`plan.json`）だけで決まることを当てる。動画も ffmpeg も要らない
（時間割と、絵の窓の台帳 `index.json` を一時置き場に書くだけ）。

| 足 | 時間割 | no_blur | video_first |
| --- | --- | --- | --- |
| clean | 動く配信の画 10カット。字の影の `blur`（数）・対談の帯の `fit: "blur"` はある | pass | pass（0%） |
| blur_cut | 1カットに顔のぼかしの箱（`cuts[].blur`） | **fail**（そのカットの秒を言う） | pass |
| no_plan | 時間割が無い | not-checkable | not-checkable |
| line | 10カット中 3カットが静止画（画像のファイル・カードの窓・`still` の印） | pass | pass（30% は線の上。越えたら落ちる） |
| over | 10カット中 4カットが静止画 | pass | **fail**（40%） |
| xmro | 34カット中 15カットがカードの窓（寄せで動いていても数える。クリスマスマーケット xmro-p1-v2 の形） | pass | **fail**（44%） |
| rom | 29カット中 8カットが絵の窓・撮影の素材 5カット（バス移動 rom-p5-v10 の形。あやとが通した） | pass | pass（28%） |
| sticker | 動く画 10カットの上に札を3枚（札は静止画と数えない） | pass | pass |

手で回す形（`noblur.py <edit.json …>`）も、指示書・上書き・ぼかしの帳面（`blur.json`）でそれぞれ 1 で終わり、
ぼかしの無い指示書で 0 で終わることを見る。

## 守りを1つずつ外す

| 外す守り | 何を外したか | 思ったとおりでなくなるはずの足 |
| --- | --- | --- |
| `share_line` | `still.VIDEO_FIRST_MAX = 1.0`（割合を見ない） | over・xmro |
| `art_kinds` | `still.ART_KINDS = ()`（絵の窓の印を読まない＝カードを動画と数える） | line・over・xmro・rom |
| `blur_list` | `noblur.spots` が何も見つけない | blur_cut |

終了コード 0=思ったとおり / 1=思ったとおりでない。
"""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import check as C  # noqa: E402
import noblur  # noqa: E402
import still  # noqa: E402
from common import FAIL, NA, PASS, Ctx  # noqa: E402

FPS = 30


def plan_of(box: Path, kinds: list[str], blur_at: int | None = None, stickers: int = 0) -> dict:
    """kinds の並び（video / footage / png / card / mark）で時間割を作る。どのカットも 2秒。"""
    art = box / "art"
    art.mkdir(parents=True, exist_ok=True)
    clips = []
    cuts, at = [], 0
    for k, kind in enumerate(kinds):
        c = {"in": 0, "out": 60, "at": at, "frames": 60, "fit": "cover", "row": k}
        if kind == "video":
            c["path"] = str(box / "stream" / f"v{k:02d}.mp4")
        elif kind == "footage":
            c["path"], c["footage"] = str(box / "footage" / f"f{k:02d}.mp4"), f"fa{k:08d}"
        elif kind == "png":
            c["path"] = str(box / "pics" / f"p{k:02d}.png")
        elif kind == "mark":
            c["path"], c["still"] = str(box / "stream" / f"s{k:02d}.mp4"), True
        elif kind == "card":
            name = f"{k:02d}_card.mp4"
            c["path"], c["zoom"] = str(art / name), {"from": 1.0, "to": 1.16}
            clips.append({"file": name, "art": "card", "start": 1000 + k})
        else:
            raise ValueError(kind)
        if blur_at == k:
            c["blur"] = [{"from": 0, "to": 60, "rect": [10, 10, 40, 40], "cells": 7}]
        cuts.append(c)
        at += 60
    (art / "index.json").write_text(json.dumps({"video": "artSelftest", "art": True, "clips": clips}))
    plan = {"fps": FPS, "size": [1080, 1920], "frames": at, "cuts": cuts,
            "style": {"title": {"shadow": {"blur": 4}}}, "views": {"band": {"fit": "blur"}}}
    if stickers:
        plan["stickers"] = [{"from": 60 * i, "to": 60 * i + 45, "path": str(box / "pics" / f"st{i}.png"),
                             "footprint": [100, 100, 400, 400], "shadow": {"blur": 6.0}} for i in range(stickers)]
    return plan


def ctx_of(box: Path, plan: dict | None) -> Ctx:
    return Ctx(mp4=box / "x.mp4", work=None, style={}, out_dir=box / "qa", plan=plan, fps=FPS,
               W=1080, H=1920, nframes=(plan or {}).get("frames", 0))


def legs(box: Path) -> dict:
    """足の名前 → （時間割, no_blur の判定, video_first の判定, 形を見る関数）。"""
    vf = lambda r: r["video_first"]["measured"]  # noqa: E731
    ten = ["video"] * 10
    return {
        "clean": (plan_of(box / "clean", ten), PASS, PASS,
                  lambda r: vf(r)["still_cuts"] == 0 and r["no_blur"]["measured"]["blur_regions"] == 0),
        "blur_cut": (plan_of(box / "blur", ten, blur_at=4), FAIL, PASS,
                     lambda r: r["no_blur"]["measured"]["blur_regions"] == 1 and "8.00秒" in r["no_blur"]["problems"][0]
                     and "F-109" in r["no_blur"]["problems"][0]),
        "no_plan": (None, NA, NA, lambda r: True),
        "line": (plan_of(box / "line", ["png", "card", "mark"] + ["video"] * 7), PASS, PASS,
                 lambda r: vf(r)["still_cuts"] == 3 and vf(r)["still_share"] == 0.3),
        "over": (plan_of(box / "over", ["png", "card", "mark", "card"] + ["video"] * 6), PASS, FAIL,
                 lambda r: vf(r)["still_cuts"] == 4 and "F-094" in r["video_first"]["problems"][0]),
        "xmro": (plan_of(box / "xmro", ["card"] * 15 + ["video"] * 19), PASS, FAIL,
                 lambda r: vf(r)["still_cuts"] == 15 and vf(r)["cuts"] == 34 and len(r["video_first"]["problems"]) == 16),
        "rom": (plan_of(box / "rom", ["card"] * 8 + ["footage"] * 5 + ["video"] * 16), PASS, PASS,
                lambda r: vf(r)["still_cuts"] == 8 and vf(r)["footage_cuts"] == 5 and vf(r)["video_cuts"] == 16),
        "sticker": (plan_of(box / "stk", ten, stickers=3), PASS, PASS, lambda r: vf(r)["still_cuts"] == 0),
    }


def run_legs(box: Path) -> tuple[list[tuple], set]:
    rows, broke = [], set()
    for name, (plan, want_nb, want_vf, shape) in legs(box).items():
        rep = {r["id"]: r for r in C.run_checks(ctx_of(box, plan), only=["no_blur", "video_first"])["checks"]}
        got = (rep["no_blur"]["status"], rep["video_first"]["status"])
        try:
            fits = bool(shape(rep))
        except (KeyError, IndexError, TypeError):
            fits = False
        ok = got == (want_nb, want_vf) and fits
        if not ok:
            broke.add(name)
        rows.append((name, ok, f"no_blur {got[0]}（欲しいのは {want_nb}）・video_first {got[1]}（欲しいのは {want_vf}）"
                               f" ／ {rep['video_first']['summary']}"))
    return rows, broke


def cli_legs(box: Path) -> list[tuple[str, bool, str]]:
    """手で回す形（noblur.py <json …>）。"""
    d = box / "cli"
    d.mkdir(parents=True)
    files = {
        "edit_clean.json": ({"sources": {"a": {"path": "x.mp4"}}, "cuts": [{"src": "a", "in": 0, "out": 30}],
                             "stickers": [{"shadow": {"blur": 6}}]}, 0),
        "edit_blur.json": ({"cuts": [{"src": "a", "in": 0, "out": 30, "blur": [{"rect": [1, 1, 2, 2]}]}]}, 1),
        "overrides.json": ({"rows": {"2": {"cuts": [{"t": "0:01:00", "blur": [{"from_t": "0:01:00", "to_t": "0:01:02",
                                                                              "rect": [1, 1, 2, 2]}]}]}}}, 1),
        "blur.json": ({"footage": {}, "regions": [{"from_t": "0:00:01", "to_t": "0:00:02", "rect": [1, 1, 2, 2]}]}, 1),
    }
    out = []
    for fn, (doc, want) in files.items():
        (d / fn).write_text(json.dumps(doc, ensure_ascii=False))
        r = subprocess.run([sys.executable, str(HERE / "noblur.py"), str(d / fn)], capture_output=True, text=True, check=False)
        out.append((f"noblur.py {fn} → {r.returncode}（欲しいのは {want}）", r.returncode == want, r.stdout.strip()[-120:]))
    return out


BREAKS = {
    "share_line": ((still, "VIDEO_FIRST_MAX", 1.0), {"over", "xmro"}, "静止画の割合を見ない"),
    "art_kinds": ((still, "ART_KINDS", ()), {"line", "over", "xmro", "rom"}, "絵の窓（カード）の印を読まない"),
    "blur_list": ((noblur, "spots", lambda doc, path="": []), {"blur_cut"}, "ぼかしの指定を何も見つけない"),
}


def main() -> int:
    bad = []
    with tempfile.TemporaryDirectory(prefix="material_selftest_") as td:
        box = Path(td)
        reg = [("no_blur と video_first が check.py の CHECKS に在る", all(k in C.CHECKS for k in ("no_blur", "video_first"))),
               ("どちらも下書きで回る（DRAFT_CHECKS）", all(k in C.DRAFT_CHECKS for k in ("no_blur", "video_first"))),
               ("顔の検査（faces）は合否に人の目を使わない（needs-human を返す字が無い）",
                "HUMAN" not in (HERE / "faces.py").read_text(encoding="utf-8"))]
        print("[登録]")
        for what, ok in reg:
            print(f"  {'○' if ok else '✕'} {what}")
            if not ok:
                bad.append(what)
        rows, broke = run_legs(box / "base")
        print("[足]")
        for name, ok, line in rows:
            print(f"  {'○' if ok else '✕'} {name}: {line}")
        bad += sorted(broke)
        print("[手で回す形]")
        for what, ok, tail in cli_legs(box):
            print(f"  {'○' if ok else '✕'} {what}")
            if not ok:
                bad.append(f"{what} {tail}")
        print("[対照] 守りを1つずつ外すと、その守りを見る足だけが思ったとおりでなくなるか")
        off = []
        for name, ((mod, attr, value), want, why) in BREAKS.items():
            keep = getattr(mod, attr)
            setattr(mod, attr, value)
            try:
                _, got = run_legs(box / f"break_{name}")
            finally:
                setattr(mod, attr, keep)
            hit = got == want
            print(f"  {'○' if hit else '✕'} {name}（{mod.__name__}.{attr}。{why}）→ 崩れた足 {sorted(got)}（欲しいのは {sorted(want)}）")
            if not hit:
                off.append(name)
    if bad or off:
        if bad:
            print(f"\n✕ 思ったとおりでない: {' / '.join(bad)}")
        if off:
            print(f"\n✕ 対照が外れた: {' / '.join(off)}")
        return 1
    print(f"\n○ 足 {len(rows)}本・手で回す形 4本が思ったとおり。守り {len(BREAKS)}個を1つずつ外すと、その足だけが崩れた")
    return 0


if __name__ == "__main__":
    sys.exit(main())
