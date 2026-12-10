#!/usr/bin/env python3
"""**歌の場面の検査（`sing_len`）と、歌のカットを3秒の決まりから外す形（`cut_length`）が、思ったとおりに動くか。**

    python3 tools/shorts/qa/sing_selftest.py

あやと: 1回目（2026-12-03 #1554）「いよいよ僕の番の後に歌ってるシーンが聞こえないし、カットしない」、
2回目（2026-12-04 チャット）「歌ってるシーン長すぎる。ワンピースって腕を上げてるところで終わりで切ってください」（帳面 F-110）。
night-p1-v8 は歌を 16秒流した。`sing_len`（`sing.py`）は時間割の `sing: true` のカットで、隣り合うものを1場面とし、
8.0秒を越えたら落とす。`cut_length`（`cuts.py`）は歌のカットに3秒の決まり（F-028）を当てず、当てた場合の値を measured に残す。
どちらも時間割（`plan.json`）だけで決まるので、動画も ffmpeg も要らない（素材のファイルは無くてよい。別々のファイルは
同じ配信と読まず、つなぎで1つにまとめない）。

| 足 | 時間割 | sing_len | cut_length |
| --- | --- | --- | --- |
| clean | 2秒のカット 6本・歌の印なし | pass（対象外） | pass |
| sing16 | 2秒の歌のカット 8本が隣り合う（16秒。night-p1-v8 の形） | **fail**（1場面 16秒） | pass |
| sing7 | 歌のカット 3.5秒＋3.5秒（7秒） | pass | pass（対象外。当てた場合は不合格を measured に） |
| sing8 | 歌のカット 4秒＋4秒（ちょうど 8.0秒） | pass（線は「越えたら」） | pass（対象外） |
| split | 歌 6秒・歌でないカット 2秒・歌 6秒（場面が2つ） | pass（2場面とも 6秒） | pass（対象外） |
| sing4 | 歌のカット 4秒が1本 | pass | pass（対象外） |
| plain4 | 同じ 4秒のカットに歌の印なし | pass（対象外） | **fail**（4.00秒） |
| lead_in | 同じ素材の続きで、歌でない 2.5秒 → 歌 5秒（絵が変わらないので1つのカットにまとまる） | pass | pass（歌でない続き 2.5秒だけを当てる） |
| lead_long | 同じ素材の続きで、歌でない 3.5秒 → 歌 4秒 | pass | **fail**（歌のぶんを除いて 3.50秒） |
| no_plan | 時間割が無い | not-checkable | not-checkable |

手で回す形（`sing.py <edit.json>`。指示書は `at` を持たないので、並びの順に長さを足す）も、16秒の場面で 1、7秒で 0 で終わることを見る。

## 守りを1つずつ外す

| 外す守り | 何を外したか | 思ったとおりでなくなるはずの足 |
| --- | --- | --- |
| `line` | `sing.SING_MAX_SEC = 99`（場面の長さを見ない） | sing16 |
| `join` | 隣り合う歌のカットを1場面にまとめない（`sing.scenes` が1カットずつ） | sing16（落ちない）・sing7・sing8・split（場面の秒が変わる） |
| `exempt` | `cuts.judged_sec` が歌のカットも数える（3秒の決まりを歌にも当てる） | sing7・sing8・split・sing4・lead_in・lead_long（歌のぶんまで数えて 7.50秒と言う） |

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
import cuts  # noqa: E402
import sing  # noqa: E402
from common import FAIL, NA, PASS, Ctx  # noqa: E402

FPS = 30


def plan_of(box: Path, parts: list[tuple[float, bool]], same_src: bool = False) -> dict:
    """（秒, 歌か）の並びで時間割を作る。same_src なら1本の素材の続き（in が前の out）で、絵が変わらないつなぎになる。"""
    box.mkdir(parents=True, exist_ok=True)
    out, at, src_in = [], 0, 0
    for k, (sec, is_sing) in enumerate(parts):
        n = round(sec * FPS)
        path = box / ("one.mp4" if same_src else f"c{k:02d}.mp4")
        c = {"path": str(path), "in": src_in if same_src else 0, "out": (src_in if same_src else 0) + n, "at": at,
             "frames": n, "fit": "cover", "row": k}
        if is_sing:
            c["sing"] = True
        out.append(c)
        at += n
        src_in += n
    return {"fps": FPS, "size": [1080, 1920], "frames": at, "cuts": out}


def ctx_of(box: Path, plan: dict | None) -> Ctx:
    return Ctx(mp4=box / "x.mp4", work=None, style={}, out_dir=box / "qa", plan=plan, fps=FPS,
               W=1080, H=1920, nframes=(plan or {}).get("frames", 0))


def legs(box: Path) -> dict:
    """足の名前 → （時間割, sing_len の判定, cut_length の判定, 形を見る関数）。"""
    sm = lambda r: r["sing_len"]["measured"]  # noqa: E731
    cm = lambda r: r["cut_length"]["measured"]  # noqa: E731
    return {
        "clean": (plan_of(box / "clean", [(2.0, False)] * 6), PASS, PASS,
                  lambda r: sm(r)["sing_cuts"] == 0 and "対象外" in r["sing_len"]["summary"]),
        "sing16": (plan_of(box / "s16", [(2.0, True)] * 8), FAIL, PASS,
                   lambda r: len(sm(r)["scenes"]) == 1 and sm(r)["longest_sec"] == 16.0
                   and "16.00秒" in r["sing_len"]["problems"][0] and "F-110" in r["sing_len"]["problems"][0]),
        "sing7": (plan_of(box / "s7", [(2.0, False), (3.5, True), (3.5, True), (2.0, False)]), PASS, PASS,
                  lambda r: sm(r)["longest_sec"] == 7.0 and cm(r)["exempt_sing"]["status_if_applied"] == FAIL
                  and len(cm(r)["exempt_sing"]["rows"]) == 2),
        "sing8": (plan_of(box / "s8", [(4.0, True), (4.0, True)]), PASS, PASS, lambda r: sm(r)["longest_sec"] == 8.0),
        "split": (plan_of(box / "split", [(3.0, True), (3.0, True), (2.0, False), (3.0, True), (3.0, True)]), PASS, PASS,
                  lambda r: [s["sec"] for s in sm(r)["scenes"]] == [6.0, 6.0]),
        "sing4": (plan_of(box / "s4", [(2.0, False), (4.0, True), (2.0, False)]), PASS, PASS,
                  lambda r: "exempt_sing" in cm(r) and cm(r)["exempt_sing"]["rows"][0]["sec"] == 4.0
                  and "歌の場面（F-110）で対象外 1" in r["cut_length"]["summary"]),
        "plain4": (plan_of(box / "p4", [(2.0, False), (4.0, False), (2.0, False)]), PASS, FAIL,
                   lambda r: "exempt_sing" not in cm(r) and len(cm(r)["over"]) == 1),
        "lead_in": (plan_of(box / "lead", [(2.5, False), (5.0, True)], same_src=True), PASS, PASS,
                    lambda r: cm(r)["cuts"] == 1 and cm(r)["rows"][0]["judged_sec"] == 2.5
                    and cm(r)["rows"][0]["sing_sec"] == 5.0),
        "lead_long": (plan_of(box / "leadl", [(3.5, False), (4.0, True)], same_src=True), PASS, FAIL,
                      lambda r: cm(r)["cuts"] == 1 and "3.50秒" in r["cut_length"]["problems"][0]
                      and "F-110" in r["cut_length"]["problems"][0]),
        "no_plan": (None, NA, NA, lambda r: True),
    }


def run_legs(box: Path) -> tuple[list[tuple], set]:
    rows, broke = [], set()
    for name, (plan, want_s, want_c, shape) in legs(box).items():
        rep = {r["id"]: r for r in C.run_checks(ctx_of(box, plan), only=["sing_len", "cut_length"])["checks"]}
        got = (rep["sing_len"]["status"], rep["cut_length"]["status"])
        try:
            fits = bool(shape(rep))
        except (KeyError, IndexError, TypeError):
            fits = False
        ok = got == (want_s, want_c) and fits
        if not ok:
            broke.add(name)
        rows.append((name, ok, f"sing_len {got[0]}（欲しいのは {want_s}）・cut_length {got[1]}（欲しいのは {want_c}）"
                               f" ／ {rep['sing_len']['summary']}"))
    return rows, broke


def cli_legs(box: Path) -> list[tuple[str, bool, str]]:
    """手で回す形（sing.py <edit.json>）。指示書のカットは at を持たない。"""
    d = box / "cli"
    d.mkdir(parents=True)
    files = {
        "edit_16.json": ({"cuts": [{"src": "a", "in": 0, "out": 60, "sing": True}] * 8}, 1),
        "edit_7.json": ({"cuts": [{"src": "a", "in": 0, "out": 60}, {"src": "a", "in": 0, "out": 105, "sing": True},
                                  {"src": "a", "in": 0, "out": 105, "sing": True}]}, 0),
        "edit_none.json": ({"cuts": [{"src": "a", "in": 0, "out": 600}]}, 0),
    }
    out = []
    for fn, (doc, want) in files.items():
        (d / fn).write_text(json.dumps(doc, ensure_ascii=False))
        r = subprocess.run([sys.executable, str(HERE / "sing.py"), str(d / fn)], capture_output=True, text=True, check=False)
        out.append((f"sing.py {fn} → {r.returncode}（欲しいのは {want}）", r.returncode == want, r.stdout.strip()[-160:]))
    return out


def _one_by_one(cs: list[dict], fps: float) -> list[dict]:
    """守り join を外した形: 歌のカットを1本ずつ別の場面にする。"""
    out = []
    for c in sing.placed(cs):
        if c["sing"]:
            out.append({"cuts": [c["k"]], "from": c["at"], "to": c["at"] + c["frames"], "rows": [c["row"]],
                        "from_s": round(c["at"] / fps, 2), "to_s": round((c["at"] + c["frames"]) / fps, 2),
                        "sec": round(c["frames"] / fps, 2), "shows": None})
    return out


def _count_all(ctx: Ctx, segs: list[dict], idx: list[int]) -> tuple[float, float]:
    """守り exempt を外した形: 歌のカットも3秒の線に当てる。"""
    fps = float(ctx.plan["fps"])
    return round(sum(segs[i]["frames"] for i in idx) / fps, 2), 0.0


BREAKS = {
    "line": ((sing, "SING_MAX_SEC", 99.0), {"sing16"}, "場面の長さを見ない"),
    "join": ((sing, "scenes", _one_by_one), {"sing16", "sing7", "sing8", "split"}, "隣り合う歌のカットを1場面にまとめない"),
    "exempt": ((cuts, "judged_sec", _count_all), {"sing7", "sing8", "split", "sing4", "lead_in", "lead_long"},
               "歌のカットにも3秒の決まりを当てる"),
}


def main() -> int:
    bad = []
    with tempfile.TemporaryDirectory(prefix="sing_selftest_") as td:
        box = Path(td)
        reg = [("sing_len が check.py の CHECKS に在る", "sing_len" in C.CHECKS),
               ("sing_len が下書きで回る（DRAFT_CHECKS）", "sing_len" in C.DRAFT_CHECKS),
               ("線は 8.0秒（v8 の 16秒が長すぎ）", sing.SING_MAX_SEC == 8.0)]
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
    print(f"\n○ 足 {len(rows)} 本と手で回す形が思ったとおり。守り {len(BREAKS)} 個を1つずつ外すと、その足だけが崩れた")
    return 0


if __name__ == "__main__":
    sys.exit(main())
