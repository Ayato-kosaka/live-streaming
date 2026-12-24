#!/usr/bin/env python3
"""**初見役の採点を回す道具。** 3案の採点と仕上げ・題の大会の、渡す1枚を作り、返事の点を平均する（#1985、帳面 F-124）。

    # 原稿: 3案（`brief.py writer --way 1〜3` で書かせた script_1.txt …）→ 初見役3人 → 仕上げの作家
    python3 tools/shorts/script/panel.py sheet 1.txt 2.txt 3.txt --viewer 1 -o <scratch>/panel_1.md      # --viewer 2・3 も
    python3 tools/shorts/script/panel.py score 1.txt 2.txt 3.txt --reply r1.txt r2.txt r3.txt            # 案ごと・行ごとの平均
    python3 tools/shorts/script/panel.py finish 1.txt 2.txt 3.txt --reply r1.txt r2.txt r3.txt \\
        --writer <scratch>/brief_writer.md -o <scratch>/finish.md                                        # 仕上げの作家への1枚
    #   確かめ役の指摘を直させるときは --checks <指摘.txt>（案は仕上げ前の1本だけを渡し、--reply は付けない）

    # 題: 切り口ごとに出す → 数字の分かっている題を混ぜて6人が採点 → 足切り
    python3 tools/shorts/script/panel.py title-writer --lens 1 --seeds <話の種.md> -o <scratch>/title_1.md   # 1〜7
    python3 tools/shorts/script/panel.py title-sheet <題.txt> --viewer 1 [--part 1] -o <scratch>/t1.md       # 1〜6。60本ごとに分ける
    python3 tools/shorts/script/panel.py title-score <題.txt> --reply r1.txt … r6.txt                        # 平均の高い順

終了コード **0=できた / 2=返事の形が違う・点の欠けた行がある・読めない**。

- 頼む文は固定のファイル（`references/panel_prompt.md`・`finish_prompt.md`・`title_writer_prompt.md`・`title_viewer_prompt.md`）
- 案の並びは人ごとに1つずつ回す（1人目 1・2・3、2人目 2・3・1、3人目 3・1・2）。返事は人の順に渡す
- `score` は 55点未満の行に「消す・書き直す」の印を付ける。原稿の頭の `# 背骨: …` の行は、仕上げの1枚に背骨として写す（読み上げの行には数えない）
- 「人に送りたいか」も聞いて並べる（`reference_shorts_2026-12_blind.md`。目安で、足切りの線は置かない）
- **点は伸びる見込みではない**（`reference_shorts_2026-12_cheethann3.md` 9章の5）。案を選んで直す目安と、題の足切りに使う。伸びたかは出したあとの数字で見る
"""
from __future__ import annotations

import argparse
import json
import random
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import brief as brief_mod  # noqa: E402
import lint as lint_mod  # noqa: E402

REFS = brief_mod.REFS
TAGS = ("甲", "乙", "丙")
LOW = 55         # この点に届かない行は、仕上げの作家が消すか書き直す
TITLE_OK = 5.0   # できごとの題の、採る目安
PART = 60        # 題の1枚に並べる本数
KNOWN = HERE / "title_known.json"
VIEWERS = ("23歳・会社員・女性。お笑いが好きで、つまらないとすぐ飛ばす", "37歳・男性。旅に詳しくない。時間の無駄に厳しい",
           "45歳・女性。人情話と暮らしの話が好き")
TITLE_VIEWERS = ("24歳・女性・会社員。帰りの電車でショートをだらだら見る。海外は行ったことがない",
                 "34歳・男性・営業職。昼休みに見る。旅は好きだが海外は2回だけ。無駄な動画には厳しい",
                 "19歳・大学生・男性。お笑いとゲームばかり見る。テンポが悪いとすぐ飛ばす",
                 "42歳・女性・子ども2人。家事のあいまに見る。生活の知恵や人情話が好き",
                 "28歳・女性。旅行系の動画をよく保存する。綺麗な景色には見飽きている",
                 "31歳・男性。ニュースと雑学が好き。答えが気になると最後まで見る")
LENSES = (
    "やりたいこと型 — 「〜したい！」の短い願い1つ。誰でも知っている物・場所と、やったことの無い動詞。結果は言わない。10〜22字",
    "日本との差型 — 日本では当たり前のことが、海外で急に成り立たなくなる瞬間。見る人の毎日の行動から入る。22〜34字",
    "小さい欲・せこさ型 — お金・食い意地・見栄・面倒くささなど、人に言えない小さな欲で動いて、しっぺ返しを食う。22〜34字",
    "ランキング・まとめ型 — いくつもの回から3〜5つを並べる。並べる物差し自体がおかしいもの。中身が材料に3つ以上あること。16〜30字",
    "ミステリー型 — 「なんで？」が立ち、答えを最後まで待ちたくなる矛盾。何が起きたかは具体に言い、理由か結末だけを空ける。20〜34字",
    "人とのやりとり型 — 海外の人のひと言・友達・店の人との食い違いが芯。言葉は材料に在るものだけ。20〜34字",
    "今週の話型 — 今週の話だけから。切り口は自由。14〜34字",
)


def read_draft(p: Path) -> tuple:
    """（読み上げる行, 背骨）。背骨は `# 背骨: …` の行（無ければ空）。"""
    lines, _, _ = lint_mod.read_script(Path(p))
    m = re.search(r"^#\s*背骨[:：]\s*(.+)$", Path(p).read_text(encoding="utf-8"), re.M)
    if not lines:
        raise ValueError(f"{p}: 読み上げる行が無い")
    return lines, m.group(1).strip() if m else ""


def order(n: int, viewer: int) -> list:
    """viewer 人目（1から）に見せる案の並び（0からの番号）。"""
    return [(i + viewer - 1) % n for i in range(n)]


def sheet(drafts: list, viewer: int) -> str:
    if not 1 <= len(drafts) <= len(TAGS):
        raise ValueError(f"案は1〜{len(TAGS)}本")
    text = brief_mod.fill(brief_mod.fixed_text(REFS / "panel_prompt.md"), {"WHO": VIEWERS[viewer - 1]})
    out = []
    for tag, k in zip(TAGS, order(len(drafts), viewer)):
        out += [f"【{tag}】"] + [f"{i}. {ln}" for i, ln in enumerate(drafts[k][0], 1)] + [""]
    return text + "\n".join(out)


def parse(text: str, drafts: list, viewer: int) -> dict:
    """1人の返事 → {案の番号: {"hook", "watch", "send", "voice", "lines": [点]}}。欠けた行・決まりに無い形は ValueError。"""
    got: dict = {}
    for raw in text.splitlines():
        f = [x.strip() for x in raw.strip().strip("`").split("|", 2)]
        if len(f) == 3 and f[0].strip("【】") in TAGS:
            got.setdefault(f[0].strip("【】"), {})[f[1]] = f[2]
    out = {}
    for tag, k in zip(TAGS, order(len(drafts), viewer)):
        r, n = got.get(tag, {}), len(drafts[k][0])
        want = ["最初の3行", "最後まで", "送りたい"] + [str(i) for i in range(1, n + 1)]
        miss = [w for w in want if not re.fullmatch(r"\d+(?:\.\d+)?", r.get(w, ""))]
        if miss:
            raise ValueError(f"初見役{viewer}の【{tag}】に、点の無い欄がある: {'・'.join(miss[:8])}")
        out[k] = {"hook": float(r["最初の3行"]), "watch": float(r["最後まで"]), "send": float(r["送りたい"]), "voice": r.get("声", ""),
                  "lines": [float(r[str(i)]) for i in range(1, n + 1)]}
    return out


def average(drafts: list, replies: list) -> list:
    """案ごとの平均: [{"hook", "watch", "send", "line", "lines", "voices"}]。"""
    per = [parse(t, drafts, v) for v, t in enumerate(replies, 1)]
    mean = lambda xs: sum(xs) / len(xs)  # noqa: E731
    out = []
    for k, (lines, _) in enumerate(drafts):
        rs = [p[k] for p in per]
        ls = [mean([r["lines"][i] for r in rs]) for i in range(len(lines))]
        out.append({"hook": mean([r["hook"] for r in rs]), "watch": mean([r["watch"] for r in rs]), "send": mean([r["send"] for r in rs]),
                    "line": mean(ls), "lines": ls,
                    "voices": [r["voice"] for r in rs if r["voice"]]})
    return out


def table(drafts: list, avg: list | None) -> str:
    """案ごとの原稿と点。avg が無ければ点なし（確かめ役の指摘を直すとき）。"""
    out = []
    best = max(range(len(avg)), key=lambda k: avg[k]["watch"]) if avg else None
    for k, (lines, spine) in enumerate(drafts):
        head = f"【案{k + 1}】" + ("（いちばん最後まで見られた）" if k == best else "") + (f"背骨: {spine}" if spine else "")
        if avg:
            a = avg[k]
            head += f" ／最後まで見る確率 {a['watch']:.0f}% ／人に送る確率 {a['send']:.0f}% ／最初の3行 {a['hook']:.0f}/150 ／行の平均 {a['line']:.0f}/100"
        out.append(head)
        out += [f"{i}. " + (f"[{avg[k]['lines'][i - 1]:.0f}{'▼' if avg[k]['lines'][i - 1] < LOW else ''}] " if avg else "") + ln
                for i, ln in enumerate(lines, 1)]
        if avg and avg[k]["voices"]:
            out.append("初見の声: " + " ／ ".join(avg[k]["voices"]))
        out.append("")
    return "\n".join(out).rstrip("\n") + "\n"


def finish(drafts: list, avg: list | None, writer: str, checks: str = "") -> str:
    note = ""
    if checks.strip():
        note = ("**今回は、確かめ役の指摘を直す回。** 「事実」の指摘は必ず直す（直し案より面白く、守る線は越えない）。「耳」の指摘は、もっともなら直す。"
                "直したあと声に出すつもりで通して読み、いちばん弱い2行をもう一度だけ書き直す。\n\n" + checks.strip())
    return writer.rstrip("\n") + "\n\n" + brief_mod.fill(brief_mod.fixed_text(REFS / "finish_prompt.md"), {"CHECKS": note, "PANEL": table(drafts, avg)})


def titles_of(p: Path) -> list:
    """題の並び。1行に1題。題を出す担当の返事（`題|種|…`）はそのまま渡してよい。空行と # の行は読まない。"""
    out = []
    for ln in Path(p).read_text(encoding="utf-8").splitlines():
        t = ln.split("|", 1)[0].strip()
        if t and not t.startswith("#") and t not in out:
            out.append(t)
    return out


def known() -> list:
    return json.loads(KNOWN.read_text(encoding="utf-8"))["titles"]


def pool(titles: list, viewer: int) -> list:
    """viewer 人目に見せる並び: 新しい題と、数字の分かっている題を混ぜて、人ごとに並べ替える（同じ人なら毎回同じ並び）。"""
    xs = titles + [k["t"] for k in known() if k["t"] not in titles]
    random.Random(viewer).shuffle(xs)
    return xs


def title_sheet(titles: list, viewer: int, part: int = 1) -> str:
    xs = pool(titles, viewer)
    parts = -(-len(xs) // PART)
    if not 1 <= part <= parts:
        raise ValueError(f"--part は 1〜{parts}（題 {len(xs)}本を {PART}本ずつ）")
    text = brief_mod.fill(brief_mod.fixed_text(REFS / "title_viewer_prompt.md"), {"WHO": TITLE_VIEWERS[viewer - 1]})
    at = (part - 1) * PART
    return text + "\n".join(f"{i}. {t}" for i, t in enumerate(xs[at:at + PART], at + 1)) + "\n"


def ranks(xs: list) -> list:
    """同じ値は平均の順位。"""
    s = sorted(xs)
    return [s.index(x) + (s.count(x) + 1) / 2 for x in xs]


def spearman(a: list, b: list) -> float:
    ra, rb = ranks(a), ranks(b)
    ma, mb = sum(ra) / len(ra), sum(rb) / len(rb)
    va, vb = sum((x - ma) ** 2 for x in ra), sum((y - mb) ** 2 for y in rb)
    return sum((x - ma) * (y - mb) for x, y in zip(ra, rb)) / (va * vb) ** 0.5 if va and vb else 0.0


def title_score(titles: list, replies: list) -> dict:
    """{"new": [(見るの平均, 題)], "send": {題: 送るの平均}, "known": {src: (平均, 実際の数字との順位の相関)}}。"""
    pts: dict = {}
    send: dict = {}
    for v, text in enumerate(replies, 1):
        xs = pool(titles, v)
        got = {int(m.group(1)): (float(m.group(2)), float(m.group(3)))
               for m in re.finditer(r"^\s*(\d+)\s*\|\s*(\d+(?:\.\d+)?)\s*\|\s*(\d+(?:\.\d+)?)\s*$", text, re.M)}
        miss = [str(i) for i in range(1, len(xs) + 1) if i not in got]
        if miss:
            raise ValueError(f"初見役{v}の返事に、点の無い題がある: {'・'.join(miss[:12])}（{len(miss)}本）")
        for i, t in enumerate(xs, 1):
            pts.setdefault(t, []).append(got[i][0])
            send.setdefault(t, []).append(got[i][1])
    mean = {t: sum(p) / len(p) for t, p in pts.items()}
    base = {}
    for src in ("own", "ref"):
        ks = [k for k in known() if k["src"] == src]
        base[src] = (sum(mean[k["t"]] for k in ks) / len(ks), spearman([mean[k["t"]] for k in ks], [k["v"] for k in ks]))
    return {"new": sorted(((mean[t], t) for t in titles), key=lambda x: -x[0]),
            "send": {t: sum(send[t]) / len(send[t]) for t in titles}, "known": base}


def title_md(r: dict) -> str:
    out = [f"{'○' if s >= TITLE_OK else '・'} {s:.1f}（送る {r['send'][t]:.1f}） {t}" for s, t in r["new"]]
    for src, who in (("own", "こちらの公開済み"), ("ref", "参考チャンネル")):
        m, rho = r["known"][src]
        out.append(f"混ぜた題（{who}）: 平均 {m:.1f}・実際の数字との順位の相関 {rho:+.2f}")
    out.append(f"○ はできごとの題の目安（{TITLE_OK:.0f}点以上）。足切りに使い、最後の1本は決めない。「〜したい！」の題は低く出るので、同じ型の中だけで比べる")
    return "\n".join(out)


def main() -> int:
    ap = argparse.ArgumentParser(description="初見役の採点を回す（原稿の3案・題の大会）")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("sheet", "score", "finish"):
        p = sub.add_parser(name)
        p.add_argument("draft", nargs="+", help="案の原稿（1行1文。1行目は題）")
        if name == "sheet":
            p.add_argument("--viewer", type=int, required=True, choices=range(1, len(VIEWERS) + 1))
        else:
            p.add_argument("--reply", nargs="+", default=[], help="初見役の返事（1人目から順に）")
        if name == "finish":
            p.add_argument("--writer", required=True, help="作文者に渡した1枚（brief.py writer）")
            p.add_argument("--checks", help="事実・耳の確かめ役の指摘（字のまま）")
    tw = sub.add_parser("title-writer")
    tw.add_argument("--lens", type=int, required=True, choices=range(1, len(LENSES) + 1))
    tw.add_argument("--seeds", required=True)
    for name in ("title-sheet", "title-score"):
        p = sub.add_parser(name)
        p.add_argument("titles", help="題の並び（1行1題。`題|…` の形のままでよい）")
        if name == "title-sheet":
            p.add_argument("--viewer", type=int, required=True, choices=range(1, len(TITLE_VIEWERS) + 1))
            p.add_argument("--part", type=int, default=1)
        else:
            p.add_argument("--reply", nargs="+", required=True, help="初見役の返事（1人目から順に。分けた回は1つにつなぐ）")
    for p in sub.choices.values():
        p.add_argument("-o", "--out")
    a = ap.parse_args()
    read = lambda p: Path(p).read_text(encoding="utf-8")  # noqa: E731
    try:
        if a.cmd in ("sheet", "score", "finish"):
            drafts = [read_draft(Path(p)) for p in a.draft]
            avg = average(drafts, [read(p) for p in a.reply]) if getattr(a, "reply", None) else None
            if a.cmd == "sheet":
                text = sheet(drafts, a.viewer)
            elif a.cmd == "score":
                if avg is None:
                    raise ValueError("--reply が無い")
                text = table(drafts, avg)
            else:
                text = finish(drafts, avg, read(a.writer), read(a.checks) if a.checks else "")
        elif a.cmd == "title-writer":
            text = brief_mod.fill(brief_mod.fixed_text(REFS / "title_writer_prompt.md"), {"LENS": LENSES[a.lens - 1], "SEEDS": read(a.seeds).strip()})
        elif a.cmd == "title-sheet":
            text = title_sheet(titles_of(Path(a.titles)), a.viewer, a.part)
        else:
            text = title_md(title_score(titles_of(Path(a.titles)), [read(p) for p in a.reply]))
    except (OSError, ValueError) as e:
        print(f"✕ {e}", file=sys.stderr)
        return 2
    if a.out:
        Path(a.out).write_text(text.rstrip("\n") + "\n", encoding="utf-8")
        print(f"書いた: {a.out}（{len(text):,}字）")
    else:
        print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
