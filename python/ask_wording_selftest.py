"""**下書きの内輪の言い方を拾う道具（`python/ask_wording.py`）が、表どおりに拾い、拾ってはいけないものを拾わないかを見る。**

    python3 python/ask_wording_selftest.py

終了コード 0=通った / 1=落ちた / **2=数えられなかった・対照が外れた**（`docs/island-standards.md` §15）。

## なぜ要るか（2026-12-12 / `docs/island-misses.md` #379）

あやとに出す問いに仕様の内輪の言い方が残り、問いの意味が伝わらなかった。言い換えの表（§32.15）と
下書きを突き合わせる道具を足したが、**道具が表の行を読み落とす・ふつうの文で鳴り続ける**と、
拾えていないのに「残っていない」と出るか、誰も読まなくなる。ここはその両方を見る。

## 見るもの

| 足 | 見るもの | 崩れると |
| --- | --- | --- |
| `pick` | 表の `○` の言い方は、どれも短い文に置けば拾う。`—` の言い方は拾わない（表はこちらでも別に読む） | 表に足した行を道具が読まない・`—` の行で鳴る |
| `bound` | 別の語の一部（「画面」「入口」「道具」「面白い」「引き続き」「遊び方」「案内鳥」「段階」など）を拾わず、語として立つもの（「この面の」「段1」「焼く前」）は拾う | ふつうの文で鳴り続ける・拾うべきものを落とす |
| `mask` | コード・引用・タグ・注釈の中を拾わず、行の番号をずらさない | 引いたあやとの言葉とコードの名前で鳴る |
| `case` | #379 の問い（J-6・U-13 の元の文）を拾い、言い直した文を拾わない | 今回の形を拾えない |
| `table` | 表の崩れた写し（条が無い・3列目が無い・印が ○ と — 以外・○ が1つも無い）で 2 を返す | 表が崩れても「残っていない」で通る |

## 対照

本物を見る前に、道具の判定を1つずつ外した形で同じ確かめを回し、**外した判定を見ている足が落ちる**ことを見る。
落ちなければ、その足は何も見ていないので、本物の結果を出さずに 2 で落ちる。

| 外すもの | 落ちるべき足 |
| --- | --- |
| 表の `○` の行を1つ読まない | `pick` |
| 表の `—` の行も拾う | `pick` |
| 語の切れ目を見ない | `bound` |
| 読まないところを消さない | `mask` |
| 今回足した言い方（ログアウト型・段）を表から外す | `case` |
| 表が崩れていても止まらない | `table` |
"""

from __future__ import annotations

import io
import re
import sys
import tempfile
from contextlib import contextmanager, redirect_stderr, redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import ask_wording as aw  # noqa: E402

LEGS = ("pick", "bound", "mask", "case", "table")

# 別の語の一部。拾ってはいけない（表の 面・口・道・引き・遊び・段・担当・絵・札・見張り がそれぞれ入っている）
NOT_WORDS = [
    "画面を開きます", "入口に立ちます", "道具を使います", "面白いです", "引き続き進めます", "遊び方を見ます",
    "あやと島案内鳥です", "北海道の話です", "段階を分けます", "手段を選びます", "値段を見ます", "担当者に聞きます",
    "絵文字を使います", "名札を付けます", "口調を直します", "見張り役を置きます", "画<b>面</b>を見ます",
]
# 語として立っている。拾う（言い方, 文）
WORDS = [("面", "この面の頭"), ("口", "口を叩く"), ("段", "段1 に着手"), ("焼く", "焼く前に"),
         ("ログアウト型", "ログアウト型の人")]

J6_OLD = "| J-6 | ログアウト型の解放 | A 趣味は1度遊んで開く（ログアウト型はクッキングから先が開かない）／B 受け取るだけの手順で開く段を足す | A |"
U13_OLD = "| U-13 | 導入クエストで、趣味が1つずつ開くようにする条件 | C 段の終わりに、その段で開いた趣味を決まった回数遊ぶ | C |"
J6_NEW = "J-6 は「毎日短い時間だけ開いて、旅の成果を受け取るだけの利用者にも、クッキングから先の趣味を開くか」の問いです。"
U13_NEW = "U-13 は「導入クエストの中で、趣味を1つずつ開く条件をどうするか」の問いです。"


class Drift(Exception):
    """対照が外れた・数えられなかった。"""


def own_table(std: str) -> tuple[list[str], list[str]]:
    """§32.15 の表を、道具とは別に読む。返すのは (○ の言い方, — の言い方)。頭の 〜 は残す。"""
    lines = std.splitlines()
    i = next((k for k, s in enumerate(lines) if s.strip().startswith("| 仕様の中の言い方 |")), None)
    if i is None:
        raise Drift("§32.15 の表の見出しが見つからない")
    on, off = [], []
    for s in lines[i + 2:]:
        if not s.strip().startswith("|"):
            break
        cells = [c.strip() for c in s.strip().strip("|").split("|")]
        words = [w.strip() for w in re.sub(r"（[^）]*）", "", cells[0]).split("・") if w.strip()]
        (on if cells[-1] == "○" else off).extend(words)
    if not on:
        raise Drift("§32.15 の表に ○ の行が無い")
    return on, off


def labels(text: str, terms: list[aw.Term]) -> list[str]:
    return [h.term.label for h in aw.scan(text, terms)]


def check(std: str) -> dict[str, list[str]]:
    """足ごとの外れを返す。"""
    bad: dict[str, list[str]] = {k: [] for k in LEGS}
    terms, _ = aw.load_terms(std)
    on, off = own_table(std)

    for w in on:
        # 頭の 〜 は「前に何か付く」の印なので、数を付けて置く（「〜分の型」は「30分の型」）
        if w not in labels(f"これは{re.sub(r'^〜', '30', w)}です", terms):
            bad["pick"].append(f"○ の「{w}」を拾わない")
    for w in off:
        got = [x for x in labels(f"これは{w}です", terms) if x == w]
        if got:
            bad["pick"].append(f"— の「{w}」を拾った")

    for s in NOT_WORDS:
        got = labels(s, terms)
        if got:
            bad["bound"].append(f"「{s}」で {got} を拾った")
    for w, s in WORDS:
        if w not in labels(s, terms):
            bad["bound"].append(f"「{s}」で「{w}」を拾わない")

    masked = {
        "`ログアウト型`": 0, "```\nログアウト型\n```": 0, "> 受け取り？仕込み？": 0,
        "<code>ログアウト型</code>": 0, "<blockquote>仕込み</blockquote>": 0, "<script>const 段 = 1</script>": 0,
        "<!-- 段 -->": 0, "<td>ログアウト型</td>": 1, "ログアウト型": 1,
    }
    for s, want in masked.items():
        got = labels(s, terms)
        if len(got) != want:
            bad["mask"].append(f"{s!r} で {len(got)} か所（欲しいのは {want}）")
    hits = aw.scan("```\n段\n```\n\n段の話", terms)
    if [h.line for h in hits] != [5]:
        bad["mask"].append(f"囲いのあとの行番号がずれた: {[h.line for h in hits]}（欲しいのは [5]）")

    for s, want in ((J6_OLD, {"ログアウト型", "段"}), (U13_OLD, {"段の終わり", "段"})):
        miss = want - set(labels(s, terms))
        if miss:
            bad["case"].append(f"元の文で {sorted(miss)} を拾わない: {s[:30]}…")
    for s in (J6_NEW, U13_NEW):
        got = labels(s, terms)
        if got:
            bad["case"].append(f"言い直した文で {got} を拾った: {s[:30]}…")

    clause = next(s for s in std.splitlines() if s.startswith(aw.CLAUSE))
    broken = {
        "条が無い": std.replace(clause, clause.replace("**32.15**", "**32.99**")),
        "3列目が無い": re.sub(r"(?m)^(  \|[^\n]*?)\s*\|\s*(?:○|—|道具で拾う|---)\s*\|$", r"\1 |", std),
        "印が ○ と — 以外": re.sub(r"(?m)^(  \|.*\|\s*)○(\s*\|)$", r"\1x\2", std, count=1),
        "○ が1つも無い": re.sub(r"(?m)^(  \|.*\|\s*)○(\s*\|)$", r"\1—\2", std),
    }
    for name, text in broken.items():
        if text == std:
            raise Drift(f"表の崩れた写し（{name}）が作れない。表の形が変わった")
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "s.md"
            p.write_text(text, encoding="utf-8")
            q = Path(d) / "q.md"
            q.write_text("ログアウト型", encoding="utf-8")
            with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
                rc = aw.main(["--standards", str(p), str(q)])
        if rc != 2:
            bad["table"].append(f"{name}の写しで {rc}（欲しいのは 2）")
    return bad


@contextmanager
def patched(name: str, value):
    old = getattr(aw, name)
    setattr(aw, name, value)
    try:
        yield
    finally:
        setattr(aw, name, old)


def drills(std: str):
    """（外すもの, 落ちるべき足, 外し方）。"""
    real_load = aw.load_terms

    def drop_last(text):
        terms, rows = real_load(text)
        return terms[:-1], rows

    def take_all(text):
        terms, rows = real_load(text.replace("| — |", "| ○ |"))
        return terms, rows

    def drop_new(text):
        terms, rows = real_load(text)
        return [t for t in terms if t.word not in ("ログアウト型", "段", "段の終わり")], rows

    def lenient(text):
        try:
            return real_load(text)
        except aw.Broken:
            return [aw.Term("ログアウト型", False, "")], 1

    return [
        ("表の ○ の行を1つ読まない", "pick", patched("load_terms", drop_last)),
        ("表の — の行も拾う", "pick", patched("load_terms", take_all)),
        ("語の切れ目を見ない", "bound", patched("_stands", lambda *a: True)),
        ("読まないところを消さない", "mask", patched("visible", lambda t: t)),
        ("今回足した言い方を表から外す", "case", patched("load_terms", drop_new)),
        ("表が崩れていても止まらない", "table", patched("load_terms", lenient)),
    ]


def main() -> int:
    try:
        std = aw.STANDARDS.read_text(encoding="utf-8")
        for what, leg, ctx in drills(std):
            with ctx:
                bad = check(std)
            if not bad[leg]:
                raise Drift(f"対照が外れた: 「{what}」で `{leg}` が落ちない")
        bad = check(std)
        terms, rows = aw.load_terms(std)
    except (Drift, aw.Broken, OSError, StopIteration) as e:
        print(f"ask_wording_selftest: 数えられなかった: {e}", file=sys.stderr)
        return 2
    fails = [(k, m) for k in LEGS for m in bad[k]]
    for k, m in fails:
        print(f"✗ {k}: {m}")
    if fails:
        print(f"落ちた: {len(fails)} 件（§32.15 の表 {rows} 行・道具で拾う {len(terms)} 語）")
        return 1
    print(f"✓ 5本の足が通った（§32.15 の表 {rows} 行・道具で拾う {len(terms)} 語。対照 6 通りで、外した判定を見ている足が落ちた）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
