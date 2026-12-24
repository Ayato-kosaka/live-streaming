#!/usr/bin/env python3
"""**耳の確かめ役の返事から、✕ を数える。** 「耳で1回で意味が取れない行が無くなるまで直す」を、目で数えずに機械で数える。

    python3 tools/shorts/script/critic_viewer.py <確かめ役の返事.txt> <script.txt>          # ✕ と △ の表
    python3 tools/shorts/script/critic_viewer.py <確かめ役の返事.txt> <script.txt> --json   # 1行の JSON（plan.md の記録用）
    python3 tools/shorts/script/critic_viewer.py <確かめ役の返事.txt> <script.txt> --keep   # 通ったら、原稿の隣に viewer*.txt で置く

終了コード **0=通る（✕ が無い） / 1=落ちる / 2=返事の形が違う・行の数が原稿と合わない**。

返事の形は頼む文（`references/viewer_critic_prompt.md`「返す形」）の通り、1行に1つ
`行番号|聞いて分かったこと|○△×|なぜ|直し`。

帳面 F-070・F-100 の「初見で意味が分かる」を、全部の行で見る。× の行は ✕、△（一拍考えたが分かった）の行は △（直しを求めない）。

**2026-12-24（#1985、帳面 F-124）に、耳だけへ絞った。** 前は「前の行を受けた訳が無い」「言い足し」のストレスと「次」の点も ✕ に数え、
独り言・ボケ・屁理屈の行が消えた。「続きが気になる」（F-070 のもう半分）は、初見役が1行ずつ点を付け、55点未満の行を仕上げの作家が
消すか書き直す（`panel.py`）。

1行目が名乗り「脱サラ海外旅ライバー」で始まる前の形の題（帳面 F-119。いまは札の1段目に置き、声では読まない）で、× の訳が名乗りを挙げているときは、
✕ にせず △ にする。あやとが決めた字で、作文者が消してよい字ではない（#1865・#1861・#1862・#1669）。

## 本編集の1枚の関所（`brief.py` の `viewer_pass`。2026-11-27、帳面 F-100）

確かめ役の返事は作業の置き場に残り、本編集に進むときに誰も数えていなかった。いまは、通った返事を `--keep` で原稿の隣
（`script.txt` なら `viewer.txt`・`script_A.txt` なら `viewer_A.txt`）に、原稿の指紋（読み上げる行の sha1 の頭16桁）を頭に付けて置く。
`brief.py edit` は `gate` を通してから1枚を作る: 返事が無い・指紋が今の原稿と違う（返事のあとで原稿を直した）・形が崩れている・
✕ が1つでも残る、のどれでも作らない。2026-12-24 より前の9つの欄の返事は形が違うので、もう一度回す。
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import lint as lint_mod  # noqa: E402

UNDERSTOOD = ("○", "△", "×")
KEEP_HEAD = "# 耳の確かめ役の返事（critic_viewer.py --keep）。原稿の指紋 "
ROW = re.compile(r"^\s*(\d+)\s*\|")
# 前の形の題（文の頭に名乗り）で、確かめ役が名乗りを「耳で取れない造語」と挙げても ✕ にしない。名乗りの語が、なぜ・直しの欄に出たときだけ
NAME_WORDS = re.compile(r"脱サラ|海外旅|無帰国|ライバー")


def parse(text: str) -> tuple:
    """（行番号 → 欄, 形の崩れ）。"""
    rows, bad = {}, []
    for no, raw in enumerate(text.splitlines(), 1):
        ln = raw.strip().strip("`")
        if not ROW.match(ln):
            continue
        f = [x.strip() for x in ln.split("|")]
        if len(f) != 5:
            bad.append(f"{no}行目: 欄が{len(f)}つ（5つのはず）")
            continue
        i = int(f[0])
        if f[2] not in UNDERSTOOD:
            bad.append(f"{no}行目: 3つ目の欄（{f[2]}）が ○・△・× でない")
            continue
        if i in rows:
            bad.append(f"{no}行目: 行 {i} が2回ある")
            continue
        rows[i] = {"got": f[2], "why": f[3], "fix": f[4]}
    return rows, bad


def judge(rows: dict, lines: list) -> dict:
    """{"fail": [(行, 理由)], "look": [...]}。"""
    fail, look = [], []
    for i in sorted(rows):
        r = rows[i]
        if r["got"] == "×":
            if i == 1 and lint_mod.title_head(lines[0]) and NAME_WORDS.search(r["why"] + r["fix"]):
                look.append((i, f"題の頭の名乗りが耳で取れない（{r['why'] or '理由なし'}）。名乗りはあやとの決まりなので消さない（F-119）"))
            else:
                fail.append((i, f"耳で1回で取れない（{r['why'] or '理由なし'}）。直し: {r['fix'] or '—'}（F-070 初見で意味が分かる）"))
        elif r["got"] == "△":
            look.append((i, f"一拍考えた（{r['why'] or '△'}）"))
    return {"fail": fail, "look": look, "n": len(lines)}


def script_sha(lines: list) -> str:
    """原稿の指紋: 読み上げる行（空行・# の行・【】の印を除いた字）の sha1 の頭16桁。"""
    return hashlib.sha1("\n".join(lines).encode("utf-8")).hexdigest()[:16]


def kept_path(script: Path) -> Path:
    """原稿の隣に置く返事の道（script.txt → viewer.txt・script_A.txt → viewer_A.txt）。"""
    stem = script.stem
    return script.with_name("viewer" + (stem[len("script"):] if stem.startswith("script") else "") + ".txt")


def check(text: str, lines: list) -> tuple:
    """（judge の結果, 形の崩れ）。返事に無い行・原稿に無い行も崩れに数える。"""
    rows, bad = parse(text)
    miss = sorted(set(range(1, len(lines) + 1)) - set(rows))
    if miss:
        bad.append(f"返事に無い行: {miss}")
    extra = sorted(set(rows) - set(range(1, len(lines) + 1)))
    if extra:
        bad.append(f"原稿に無い行: {extra}")
    return judge(rows, lines), bad


def gate(script: Path, reply: Path | None = None) -> None:
    """本編集の1枚を作る前の関所（F-100）。通らなければ ValueError（何が足りないか）。"""
    lines, _, _ = lint_mod.read_script(Path(script))
    p = Path(reply) if reply else kept_path(Path(script))
    how = f"耳の確かめ役に回し、通った返事を `critic_viewer.py <返事> {Path(script).name} --keep` で置く（F-100）"
    if not p.is_file():
        raise ValueError(f"耳の確かめ役の返事 {p.name} が原稿の隣に無い。{how}")
    text = p.read_text(encoding="utf-8")
    head = text.splitlines()[0] if text else ""
    if not head.startswith(KEEP_HEAD):
        raise ValueError(f"耳の確かめ役の返事 {p.name} の頭に原稿の指紋が無い（手で写した返事は数えない）。{how}")
    if head[len(KEEP_HEAD):].strip() != script_sha(lines):
        raise ValueError(f"耳の確かめ役の返事 {p.name} は、今の原稿より前の原稿のもの（返事のあとで原稿を直した）。{how}")
    res, bad = check(text, lines)
    if bad:
        raise ValueError(f"耳の確かめ役の返事 {p.name} が決まりの形でない: {' / '.join(bad[:4])}。{how}")
    if res["fail"]:
        raise ValueError(f"耳の確かめ役の返事 {p.name} に ✕ が {len(res['fail'])} 行残る（"
                         + "・".join(f"{i}行目" for i, _ in res["fail"][:6]) + "）。書き直して、耳の確かめ役にもう一度回す（F-100）")


def main() -> int:
    ap = argparse.ArgumentParser(description="耳の確かめ役の返事から ✕ を数える（F-070）")
    ap.add_argument("reply")
    ap.add_argument("script")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--keep", action="store_true", help="通ったら、原稿の指紋を頭に付けて原稿の隣（viewer*.txt）に置く（本編集の1枚の関所が読む）")
    a = ap.parse_args()
    try:
        text = Path(a.reply).read_text(encoding="utf-8")
        lines, _, _ = lint_mod.read_script(Path(a.script))
    except OSError as e:
        print(f"読めない: {e}", file=sys.stderr)
        return 2
    res, bad = check(text, lines)
    if bad:
        print("✕ 耳の確かめ役の返事が決まりの形でない: " + " / ".join(bad[:8]), file=sys.stderr)
        return 2
    if a.json:
        print(json.dumps({"pass": not res["fail"], "fail": len(res["fail"]), "look": len(res["look"]),
                          "fail_lines": sorted({x[0] for x in res["fail"]})}, ensure_ascii=False))
    else:
        for i, why in res["fail"]:
            print(f"✕ {i}行目: {why}")
        for i, why in res["look"]:
            print(f"△ {i}行目: {why}")
        print(f"結果: {'落ちる' if res['fail'] else '通る'}（✕ {len(res['fail'])}・△ {len(res['look'])}）"
              + ("。✕ の行を、面白さを残したまま直して、もう一度回す（5回まで）" if res["fail"] else ""))
    if a.keep and not res["fail"]:
        dest = kept_path(Path(a.script))
        dest.write_text(f"{KEEP_HEAD}{script_sha(lines)}\n" + text.rstrip("\n") + "\n", encoding="utf-8")
        print(f"置いた: {dest}（本編集の1枚の関所 brief.py の viewer_pass が読む）", file=sys.stderr)
    elif a.keep:
        print("置かない: ✕ が残っている返事は、本編集の関所を通らない", file=sys.stderr)
    return 1 if res["fail"] else 0


if __name__ == "__main__":
    sys.exit(main())
