"""**初見役の採点の道具（`panel.py`）の見張り。** 要るのは Python だけ。

    python3 tools/shorts/script/panel_selftest.py
    BREAK=rotate python3 tools/shorts/script/panel_selftest.py   # 守りを1つ外した版で回す（対照の子）

終了コード 0=通った / 1=落ちた / 2=数えるものが無い・外す字が見つからない（`docs/island-standards.md` §15）。台は `tools/shorts/feedback/legs.py`。

| 足 | 確かめること |
| --- | --- |
| `sheet` | 初見役の1枚に、見る人・3案の行が番号つきで入る。背骨と案の番号は見せない。並びは人ごとに1つずつ回る |
| `score` | 返事の点（送りたいを含む）を、並びを戻して案ごとに平均する。55点未満の行に印。点の欠けた行があれば止まる |
| `finish` | 仕上げの1枚は、作文者の1枚の後ろに、3案と点・背骨・初見の声。確かめ役の指摘を渡すとその節が入り、点の無い1本でも作れる |
| `titles` | 題の1枚に、数字の分かっている題が混ざり（どれかは書かない）、並びは人ごとに違い、同じ人なら同じ。分けても番号は続き |
| `tscore` | 題の平均を、人ごとの並びを戻して出す。点の欠けた題があれば止まる。混ぜた題の、実際の数字との順位の相関も出す |
| `lens` | 題を出す担当の1枚に、切り口と話の種が入る |
"""
from __future__ import annotations

import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "feedback"))
sys.path.insert(0, str(HERE))
import legs  # noqa: E402

CUTS = {
    "rotate": ("panel.py", "    return [(i + viewer - 1) % n for i in range(n)]\n", "    return list(range(n))\n", {"sheet", "score", "finish"}, "案の並びを人ごとに回さない"),
    "back": ("panel.py", '        out[k] = {"hook"', '        out[TAGS.index(tag)] = {"hook"', {"score", "finish"}, "返事の並びを案の番号に戻さない"),
    "miss": ("panel.py", '        if miss:\n            raise ValueError(f"初見役{viewer}の', '        if False:\n            raise ValueError(f"初見役{viewer}の', {"score"},
             "点の欠けた行を黙って読む"),
    "low": ("panel.py", "LOW = 55 ", "LOW = 0 ", {"score", "finish"}, "55点未満の行に印を付けない"),
    "checks": ("panel.py", "    if checks.strip():\n", "    if False:\n", {"finish"}, "確かめ役の指摘を仕上げの1枚に入れない"),
    "mix": ("panel.py", '    xs = titles + [k["t"] for k in known() if k["t"] not in titles]\n', "    xs = list(titles)\n", {"titles", "tscore"},
            "数字の分かっている題を混ぜない"),
    "shuffle": ("panel.py", "    random.Random(viewer).shuffle(xs)\n", "", {"titles", "tscore"}, "題の並びを人ごとに変えない"),
    "tmiss": ("panel.py", '        if miss:\n            raise ValueError(f"初見役{v}の', '        if False:\n            raise ValueError(f"初見役{v}の', {"tscore"},
              "点の欠けた題を黙って読む"),
}

A = ["題", "みはりのA2", "みはりのA3", "みはりのA4"]
DRAFTS = [(A, "みはりの背骨A"), (["題", "みはりのB2", "みはりのB3"], ""), (["題", "みはりのC2", "みはりのC3"], "")]


def setup(cut):
    c = CUTS[cut] if cut else None
    return legs.load(HERE / "panel.py", "panel", (c[1], c[2]) if c else None)


def reply(viewer, points):
    """viewer 人目の返事。points は案の番号（0から）→（最初の3行, 最後まで, 行の点, 送りたい）。並びは決まりどおりに人ごとに回す。"""
    out = []
    for tag, i in zip("甲乙丙", range(3)):
        hook, watch, ls, send = points[(i + viewer - 1) % 3]
        out += [f"{tag}|最初の3行|{hook}"] + [f"{tag}|{n}|{p}" for n, p in enumerate(ls, 1)] + [f"{tag}|最後まで|{watch}", f"{tag}|送りたい|{send}", f"{tag}|声|みはりの声{viewer}"]
    return "\n".join(out)


POINTS = {0: (120, 70, [80, 40, 90, 60], 25), 1: (60, 30, [50, 50, 50], 5), 2: (90, 50, [70, 70, 54], 15)}
REPLIES = [reply(v, POINTS) for v in (1, 2, 3)]


def stops(fn) -> str:
    try:
        fn()
    except ValueError as e:
        return str(e)
    except Exception:  # noqa: BLE001
        return ""
    return ""


def leg_sheet(M):
    s1, s2 = M.sheet(DRAFTS, 1), M.sheet(DRAFTS, 2)
    first = lambda s: s.split("【甲】", 1)[1].split("【乙】", 1)[0]  # noqa: E731
    return [("見る人と、3案の全部の行が番号つきで入る", M.VIEWERS[0] in s1 and all(ln in s1 for d in DRAFTS for ln in d[0]) and "2. みはりのA2" in s1),
            ("背骨と案の番号は見せない・差し込み口が残らない", "みはりの背骨" not in s1 and "案1" not in s1 and "{{" not in s1),
            ("1人目の甲は案1・2人目の甲は案2", "みはりのA2" in first(s1) and "みはりのB2" in first(s2))]


def leg_score(M):
    avg = M.average(DRAFTS, REPLIES)
    t = M.table(DRAFTS, avg)
    broken = REPLIES[0].replace("甲|3|90\n", "")
    return [("並びを戻して、案ごとに平均する", [round(a["watch"]) for a in avg] == [70, 30, 50] and [round(a["hook"]) for a in avg] == [120, 60, 90]
             and avg[0]["lines"] == [80, 40, 90, 60]),
            ("人に送る確率も案ごとに平均して並べる", [round(a["send"]) for a in avg] == [25, 5, 15] and "人に送る確率 25%" in t),
            ("送りたいの欠けた返事は止まる", "送りたい" in stops(lambda: M.average(DRAFTS, [REPLIES[0].replace("甲|送りたい|25\n", "")]))),
            ("55点未満の行（40点・54点）に印、60点には付けない", "2. [40▼] みはりのA2" in t and "3. [54▼] みはりのC3" in t and "4. [60] みはりのA4" in t),
            ("点の欠けた行（甲の3行目）があれば止まり、欄を名指す", "3" in stops(lambda: M.average(DRAFTS, [broken])))]


def leg_finish(M):
    f = M.finish(DRAFTS, M.average(DRAFTS, REPLIES), "みはりの作文者の1枚")
    c = M.finish(DRAFTS[:1], None, "みはりの作文者の1枚", "3行目（事実）: みはりの指摘")
    return [("作文者の1枚の後ろに、点つきの3案・背骨・初見の声", f.startswith("みはりの作文者の1枚") and "みはりの背骨A" in f and "みはりの声2" in f
             and "[40▼]" in f and "{{" not in f),
            ("いちばん最後まで見られた案（案1）に印", "【案1】（いちばん最後まで見られた）" in f),
            ("確かめ役の指摘を渡すと入る（点の無い1本でも作れる）", "みはりの指摘" in c and "必ず直す" in c and "2. みはりのA2" in c),
            ("指摘の無い回には、その節を書かない", "確かめ役の指摘を直す回" not in f)]


NEW = ["みはりの題その一", "みはりの題その二", "みはりの題その三"]


def leg_titles(M):
    full = lambda v: "\n".join(M.title_sheet(NEW, v, p).split("## 題\n", 1)[1] for p in range(1, -(-len(M.pool(NEW, v)) // M.PART) + 1))  # noqa: E731
    known = [k["t"] for k in M.known()]
    s = M.title_sheet(NEW, 1)
    real, M.PART = M.PART, 10
    try:
        second = M.title_sheet(NEW, 1, 2)
        over = stops(lambda: M.title_sheet(NEW, 1, 99))
    finally:
        M.PART = real
    return [("新しい題と、数字の分かっている題が全部混ざる", all(t in full(1) for t in NEW + known) and len(known) >= 20),
            ("どれが混ぜた題かは書かない", "own" not in s and "ref" not in s and "再生" not in s and "{{" not in s),
            ("並びは人ごとに違い、同じ人なら同じ", M.pool(NEW, 1) != M.pool(NEW, 2) and M.pool(NEW, 1) == M.pool(NEW, 1)),
            ("分けた2枚目の番号は続き（11 から）で、無い枚は止まる", "\n11. " in second and "\n1. " not in second and "--part" in over)]


def leg_tscore(M):
    want = {NEW[0]: 6, NEW[1]: 2, NEW[2]: 5}
    vals = {k["t"]: k["v"] for k in M.known()}
    top = max(vals.values())

    def rep(v):
        # 並びは道具と別に組む（混ぜる・並べ替えるを外したら、点が別の題に付く）
        import random
        xs = NEW + [t for t in vals if t not in NEW]
        random.Random(v).shuffle(xs)
        return "\n".join(f"{i}|{want.get(t, format(vals.get(t, 0) / top * 4, ".6f"))}|{want.get(t, 0) / 2}" for i, t in enumerate(xs, 1))
    reps = [rep(v) for v in (1, 2)]
    msg = stops(lambda: M.title_score(NEW, [reps[0].split("\n", 1)[1]]))
    try:
        r = M.title_score(NEW, reps)
        md = M.title_md(r)
    except ValueError:
        return [("点の揃った返事を読む", False)]
    return [("平均の高い順（6・5・2）", [(round(s, 1), t) for s, t in r["new"]] == [(6.0, NEW[0]), (5.0, NEW[2]), (2.0, NEW[1])]),
            ("混ぜた題は、実際の数字どおりに点を付ければ相関 +1", abs(r["known"]["own"][1] - 1) < 1e-6 and abs(r["known"]["ref"][1] - 1) < 1e-6),
            ("5点以上に ○・足切りに使うと書く", f"○ 6.0（送る 3.0） {NEW[0]}" in md and f"・ 2.0（送る 1.0） {NEW[1]}" in md and "最後の1本は決めない" in md),
            ("送る点の無い返事は止まる", "点の無い題" in stops(lambda: M.title_score(NEW, [reps[0].replace("|3.0", "")]))),
            ("点の欠けた題があれば止まる", "点の無い題" in msg)]


def leg_lens(M):
    with tempfile.TemporaryDirectory() as td:
        p, o = Path(td) / "seeds.md", Path(td) / "out.md"
        p.write_text("みはりの話の種\n", encoding="utf-8")
        argv, sys.argv = sys.argv, ["panel.py", "title-writer", "--lens", "7", "--seeds", str(p), "-o", str(o)]
        try:
            rc = M.main()
        finally:
            sys.argv = argv
        t = o.read_text(encoding="utf-8") if o.exists() else ""
    return [("切り口（7つ目）と話の種が入る", rc == 0 and M.LENSES[6] in t and "みはりの話の種" in t and "{{" not in t)]


LEGS = {"sheet": leg_sheet, "score": leg_score, "finish": leg_finish, "titles": leg_titles, "tscore": leg_tscore, "lens": leg_lens}

if __name__ == "__main__":
    sys.exit(legs.main(Path(__file__).resolve(), LEGS, CUTS, setup))
