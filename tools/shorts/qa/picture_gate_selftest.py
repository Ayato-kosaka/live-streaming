"""画の関所（`picture_gate.py`）と画の批評役（`picture_critic.py`）が、落とすときに落とすか（#1690）。

    python3 tools/shorts/qa/picture_gate_selftest.py

本物の `claude` は回さない（CI に無い・お金と時間）。批評役の返事は作り物の JSON と、PATH に置いた偽の `claude` で作る。
- `gate`: フック80・本編70の線ちょうどは通り、1点下は落ちる。当てていない画のカードがあれば落ちる。
  形の違う JSON（点が100を越える・知らない欄）は 2 で止まる。動画の外の時刻は 2 で止まる。2人目で落ちたら「見せない」
- `prompt`: 1枚に帳面の画の項目が全部（ID と決まり）・`production.md` 3 の当て表・コマの数が入り、`{{…}}` が残らない。
  物差しは F-123 の順（①かけ離れていない（足切り） → ②画質と綺麗さ → ③近さ）で、`brief.py` の `PICK_ORDER` と同じ並び
- `frames`: フックは 0.25秒ごと（3秒で12コマ）・本編は 0.5秒ごとを3コマずつ横に並べた絵。コマごとに鮮明さの数が付き、
  くっきりした画は線より上・同じ画をぼかすと全部が線より下（対照）
- `refuse`: 控えの置き場がリポジトリの中なら断る・同じ名前で2人回ったら3人目は断る（物差し合わせ `--calibrate` は数えない）
- `run`: 偽の `claude` の返事から critic.json・gate.txt・runs.jsonl を書き、関所の合否を終了コードで返す

終了コード 0=思ったとおり / 1=思ったとおりでない / 2=数えるものが無い（ffmpeg・OpenCV）。
"""
from __future__ import annotations

import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))

RESULTS: list = []


def ok(name: str, cond: bool, note: str = "") -> None:
    RESULTS.append((name, bool(cond)))
    print(f"  {'○' if cond else '✕'} {name}" + (f"（{note}）" if note else ""))


def critic(ids: list, hook: int = 85, body: int = 75, hits: list | None = None, checked: list | None = None) -> dict:
    return {"hits": hits or [], "weak": [], "checked": ids if checked is None else checked,
            "hook": {"score": hook, "why": "0.0〜1.0秒 くっきり"}, "body": {"score": body, "why": "3.0〜8.0秒 良い"},
            "verdict": "作り物"}


def gate_cli(d: dict, tmp: Path, *extra) -> subprocess.CompletedProcess:
    p = tmp / "c.json"
    p.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    return subprocess.run([sys.executable, str(HERE / "picture_gate.py"), str(p), *extra],
                          capture_output=True, text=True, timeout=120, check=False)


def main() -> int:
    try:
        import cv2  # noqa: F401
        import numpy  # noqa: F401
    except ImportError:
        print("✕ 回せない: OpenCV・numpy が無い")
        return 2
    if not shutil.which("ffmpeg"):
        print("✕ 回せない: ffmpeg が無い")
        return 2
    import picture_critic as PC
    import picture_gate as G

    ids = G.card_ids()
    tmp = Path(tempfile.mkdtemp(prefix="pgate_selftest_"))
    try:
        print("[gate]")
        ok("帳面の画の項目が1つ以上ある", len(ids) > 0, f"{len(ids)}項目")
        r = gate_cli(critic(ids, G.HOOK_MIN, G.BODY_MIN), tmp)
        ok(f"フック {G.HOOK_MIN}・本編 {G.BODY_MIN} ちょうどは通る（0）", r.returncode == 0, r.stdout.strip().splitlines()[-1])
        r = gate_cli(critic(ids, G.HOOK_MIN - 1, 90), tmp)
        ok(f"フック {G.HOOK_MIN - 1} は落ちる（1）", r.returncode == 1 and "フック" in r.stdout)
        r = gate_cli(critic(ids, 95, G.BODY_MIN - 1), tmp)
        ok(f"本編 {G.BODY_MIN - 1} は落ちる（1）", r.returncode == 1 and "本編" in r.stdout)
        r = gate_cli(critic(ids, 95, 95, checked=ids[1:]), tmp)
        ok("当てていない画のカードがあれば落ちる（1）", r.returncode == 1 and ids[0] in r.stdout)
        r = gate_cli(critic(ids, 95, 95, checked=ids[1:], hits=[{"id": ids[0], "times": [1.0], "why": "1.0秒 ぼけ"}]), tmp)
        ok("hits に挙げたカードは当てたことになる（△で通る）", r.returncode == 0 and "△" in r.stdout)
        bad = critic(ids, 120, 75)
        r = gate_cli(bad, tmp)
        ok("点が 100 を越える JSON は形の違いで止まる（2）", r.returncode == 2)
        extra = dict(critic(ids), note="余計な欄")
        r = gate_cli(extra, tmp)
        ok("知らない欄のある JSON は止まる（2）", r.returncode == 2)
        far = critic(ids, hits=[{"id": ids[0], "times": [99.0], "why": "99秒"}])
        r = gate_cli(far, tmp, "--duration", "20")
        ok("動画の外の時刻は止まる（2）", r.returncode == 2)
        r = gate_cli(critic(ids, 30, 40), tmp, "--round", str(G.ROUNDS))
        ok(f"{G.ROUNDS}人目で落ちたら「見せない」と言う", r.returncode == 1 and "見せない" in r.stdout)
        r = gate_cli(critic(ids, 30, 40), tmp, "--round", "1")
        ok("1人目で落ちたら、2人目に1回だけ回すと言う", r.returncode == 1 and "2人目" in r.stdout and "見せない" not in r.stdout)

        print("[prompt]")
        text = PC.build_prompt(20.0, 12, 34)
        items = G.picture_items()
        ok("画の項目の ID が全部入る", all(f"**{it.id}**" in text for it in items))
        ok("決まりの字が入る（最初の項目）", items[0].fields.get("決まり", "")[:20].strip() in text.replace("\n", " ")
           or not items[0].fields.get("決まり"))
        table = PC.table_block()
        ok("production.md 3 の当て表が入る", table.splitlines()[0] in text and len(table.splitlines()) >= 3)
        ok("埋めていない {{…}} が残らない", "{{" not in text)
        ok("担当に渡す字だけ（雛形の頭の説明は入らない）", PC.MARK not in text)
        # 物差しの並びは、本編集の1枚の選ぶ順（brief.py の PICK_ORDER。帳面 F-123）と同じ。かけ離れた画だけが足切り
        order = ["① かけ離れていない", "② 画質が良く綺麗", "③ 近さ"]
        pick = re.search(r'^PICK_ORDER = \((.*?)\)\n', (ROOT / "tools/shorts/script/brief.py").read_text(encoding="utf-8"),
                         re.M | re.S)
        pick = pick.group(1) if pick else ""
        ok("物差しは F-123 の順（① かけ離れていない＝足切り → ② 画質が良く綺麗 → ③ 近さ）で、brief.py の PICK_ORDER と同じ並び",
           all(o in text for o in order) and text.index(order[0]) < text.index(order[1]) < text.index(order[2])
           and "足切り" in text and bool(pick) and pick.index("かけ離れていない") < pick.index("画質が良く綺麗") < pick.index("近い"))
        steps = text.split("付けかたの順番", 1)[-1].split("付けるときの決まり", 1)[0]
        ok("付けかたは「かけ離れていないか」で帯を決めてから画質で下げ、綺麗さは帯の中だけ（上の帯に上げない）、近さは最後",
           all(x in steps for x in ("① かけ離れていないか", "② 画質", "② 綺麗さ", "③ 近さ"))
           and steps.index("① かけ離れていないか") < steps.index("② 画質") < steps.index("② 綺麗さ") < steps.index("③ 近さ")
           and "上の帯には上げない" in steps)
        # 2026-12-21 の順（① その物に合う → ② 綺麗 → ③ 画質が悪すぎない）が残ると、綺麗でない合う画を選ばせる
        ok("前の順（その物に合うかが先）の物差しが残っていない", "その物に合う" not in text and "③ 画質" not in text)
        ok("「見て惹かれるかが先」の古い物差しが残っていない", "だけでは高くしない" not in text and "ぼけ・ぶれ・暗さが無いか**が先" not in text)
        try:
            PC.table_block("# x\n## 3. y\n本文だけ\n## 4. z\n")
            ok("当て表の無い production.md なら止まる", False)
        except KeyError:
            ok("当て表の無い production.md なら止まる", True)

        print("[frames]")
        mp4 = tmp / "v.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=1080x1920:rate=30:duration=8",
                        "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "20", str(mp4)], check=True, timeout=300)
        hook, sheets, dur = PC.frames(mp4, tmp / "frames")
        n_body = sum(len(sh[0]) for sh in sheets)
        ok("フックは 0.25秒ごと（0〜3秒で12コマ）", len(hook) == 12 and abs(hook[1][0] - hook[0][0] - 0.25) < 1e-6,
           f"{len(hook)}コマ")
        ok("本編は 3秒から 0.5秒ごと（8秒の動画で10コマ）", n_body == 10, f"{n_body}コマ・{len(sheets)}枚")
        ok("本編は3コマずつ横に並べる", all(len(sh[0]) <= PC.PER_SHEET for sh in sheets) and len(sheets) == 4)
        ok("コマごとに鮮明さの数が付く（作り物のくっきりした画は線より上）",
           all(x is not None and x >= PC.focus.LINES["hook_floor"] for _, _, x in hook)
           and all(x is not None for sh in sheets for x in sh[2]))
        m = PC.measured(hook, sheets)
        msg = json.dumps(PC.message(PC.build_prompt(dur, len(hook), n_body, m=m), hook, sheets), ensure_ascii=False)
        ok("1枚に線より下のコマの数、コマの字に鮮明さが入る",
           f"フック {m['hook_below']}/{m['hook_n']}" in msg and msg.count("鮮明さ ") >= len(hook) + n_body)
        blur = tmp / "b.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(mp4), "-vf", "gblur=sigma=9", "-c:v", "libx264",
                        "-crf", "20", str(blur)], check=True, timeout=300)
        hb, sb, _ = PC.frames(blur, tmp / "frames_b")
        mb = PC.measured(hb, sb)
        ok("ぼかした同じ動画は、線より下のコマが全部（対照）",
           mb["hook_below"] == mb["hook_n"] == len(hb) and mb["body_below"] == mb["body_n"], f"{mb}")

        print("[refuse]")
        base = [sys.executable, str(HERE / "picture_critic.py"), str(mp4)]
        r = subprocess.run(base + ["--name", "x", "--out", str(ROOT / "shorts" / "pc_selftest_tmp")],
                           capture_output=True, text=True, timeout=120, check=False)
        ok("控えの置き場がリポジトリの中なら断る（2）", r.returncode == 2 and not (ROOT / "shorts" / "pc_selftest_tmp").exists())
        r = subprocess.run(base + ["--out", str(tmp / "o")], capture_output=True, text=True, timeout=120, check=False)
        ok("--name が無ければ断る（回数を数えられない）", r.returncode == 2)
        runs = tmp / "pc" / "runs.jsonl"
        runs.parent.mkdir(parents=True)
        rows = [{"name": "ep:A", "ok": True, "calibrate": False}, {"name": "ep:A", "ok": True, "calibrate": False}]
        runs.write_text("".join(json.dumps(x) + "\n" for x in rows), encoding="utf-8")
        r = subprocess.run(base + ["--name", "ep:A", "--out", str(tmp / "pc" / "ep")],
                           capture_output=True, text=True, timeout=120, check=False)
        ok(f"同じ名前で {G.ROUNDS}人回ったら、3人目は断る（--runs を付けなくても、置き場の runs.jsonl で数える）",
           r.returncode == 2 and "上限" in r.stderr)
        runs.write_text("".join(json.dumps(dict(x, calibrate=True)) + "\n" for x in rows), encoding="utf-8")
        r = subprocess.run(base + ["--name", "ep:A", "--out", str(tmp / "pc" / "ep"), "--prompt-only"],
                           capture_output=True, text=True, timeout=300, check=False)
        ok("物差し合わせ（--calibrate）の回は数えない", r.returncode == 0, r.stdout.strip()[-60:])

        print("[run]")
        fake = tmp / "bin"
        fake.mkdir()
        answer = tmp / "answer.json"
        (fake / "claude").write_text(
            "#!/bin/sh\ncat > /dev/null\n"
            f"printf '%s\\n' '{{\"type\":\"system\"}}'\n"
            f"python3 -c 'import json,sys; print(json.dumps({{\"type\":\"result\",\"structured_output\":json.load(open(sys.argv[1])),"
            f"\"duration_ms\":1}}))' '{answer}'\n", encoding="utf-8")
        (fake / "claude").chmod((fake / "claude").stat().st_mode | stat.S_IEXEC)
        env = dict(os.environ, PATH=f"{fake}:{os.environ.get('PATH', '')}")
        runs2 = tmp / "pc2" / "runs.jsonl"

        def go(hook, body, n):
            answer.write_text(json.dumps(critic(ids, hook, body), ensure_ascii=False), encoding="utf-8")
            return subprocess.run(base + ["--name", "ep:B", "--out", str(tmp / "pc2" / f"r{n}")],
                                  capture_output=True, text=True, timeout=600, check=False, env=env)
        r1 = go(40, 50, 1)
        ok("落ちる返事なら 1 を返し、critic.json と gate.txt を書く",
           r1.returncode == 1 and (tmp / "pc2" / "r1" / "critic.json").exists() and (tmp / "pc2" / "r1" / "gate.txt").exists(),
           r1.stdout.strip().splitlines()[-1] if r1.stdout.strip() else r1.stderr[-200:])
        r2 = go(85, 75, 2)
        ok("2人目で通る返事なら 0", r2.returncode == 0)
        logged = [json.loads(x) for x in runs2.read_text(encoding="utf-8").splitlines()] if runs2.exists() else []
        ok("runs.jsonl に1回1行（点・何人目か）", [(x["round"], x["hook"]) for x in logged] == [(1, 40), (2, 85)], f"{logged and [(x['round'], x['hook']) for x in logged]}")
        r3 = go(99, 99, 3)
        ok("3人目は、返事が良くても回さずに断る", r3.returncode == 2 and not (tmp / "pc2" / "r3" / "critic.json").exists())
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        shutil.rmtree(ROOT / "shorts" / "pc_selftest_tmp", ignore_errors=True)

    bad = [n for n, good in RESULTS if not good]
    print(f"\n{'○' if not bad else '✕'} {len(RESULTS) - len(bad)}/{len(RESULTS)}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
