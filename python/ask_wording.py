"""**あやとに出す問い・報告の下書きに、仕様の内輪の言い方が残っていないかを見る。**

    python3 python/ask_wording.py 下書き.md          # 残っている言い方を、行と言い換え先つきで並べる
    python3 python/ask_wording.py 資料.html          # アーティファクトの HTML もそのまま渡せる（タグは読まない）
    gh api repos/Ayato-kosaka/live-streaming/issues/1713 --jq .body | python3 python/ask_wording.py -
    python3 python/ask_wording.py --terms            # 表から読んだ言い方（道具で拾うものだけ）を並べる

終了コード 0=残っていない / 1=残っている / 2=表か下書きが読めなかった（`docs/island-standards.md` §15）。

## なぜ要るか（2026-12-12 / `docs/island-misses.md` #379）

#1713 でゲームの再設計の論点をお伺いしたとき、仕様の表から写した問いに「ログアウト型」「段の終わり」
「仕込み」がそのまま残り、あやとが問いの意味を読み取れなかった。言い換えの表（§32.15）は在ったが、
写した文を表と突き合わせる手立てが無く、仕様を読んだ読み手には内輪の言い方が内輪に見えなかった。
**出す前に、下書きを表と機械で突き合わせるための道具。** 問いの中身（利用者の側から書いているか）は
見ない。それは §3「聞きかた」と §32.14 の6の読み手の仕事。

## 何を拾うか

- 言い方は `docs/island-standards.md` §32.15 の表から読む。**ここに写さない**（表は1か所。行を足せば道具も拾う）
- 拾うのは3列目が `○` の行だけ。`—` の行（「出す」「手順」など）は、ふつうの日本語と重なって外れが多いので目で見る
- 1つの欄に `・` で並んだ言い方は1つずつ。`（…）` は注なので読まない。頭の `〜` は「前に何か付く」の印
  （`〜分の型` は「30分の型」を拾う）
- 漢字・カタカナで始まる言い方は、前に漢字・カタカナが続くとき拾わない。漢字・カタカナで終わる言い方は、
  後ろに漢字・カタカナが続くとき拾わない。どちらも別の語の一部だから（「画面」の「面」・「入口」の「口」・「道具」の「道」）。
  かなで終わる言い方も、言い切りの形（う段）でなければ、後ろに漢字が続くとき拾わない（「遊び方」「引き続き」）
- 重なって拾えたときは、長いほうを1つだけ出す（「見本の口」と「口」）
- 読まないところ: コード（```` ``` ```` の囲い・`` ` `` の中・`<code>`・`<pre>`）・引用（行頭の `>`・`<blockquote>`）・
  `<script>`・`<style>`。コードの名前は原文のまま引いてよく（§32.13）、引用はあやとの言葉だから
"""

from __future__ import annotations

import argparse
import html
import re
import sys
from dataclasses import dataclass
from pathlib import Path

HERE = Path(__file__).resolve().parent
STANDARDS = HERE.parent / "docs" / "island-standards.md"

CLAUSE = "- **32.15** "
HEAD_LEFT = "仕様の中の言い方"
HEAD_PICK = "道具で拾う"
NOTE_RE = re.compile(r"（[^）]*）|\([^)]*\)")
# 言い切りの形（う段）。これで終わる言い方は、後ろに漢字が続いても別の語の一部ではない（「焼く前」）
PLAIN_END = set("うくぐすずつづぬふぶむゆる")
# 文の中のタグ。消したあと前後の字をつなぐ（「<b>画</b>面」を「画面」として読む）
INLINE_TAG_RE = re.compile(r"</?(?:a|b|strong|em|i|u|span|mark|small|sub|sup|abbr)\b[^>]*>", re.I)


class Broken(Exception):
    """表か下書きが読めない。2 で落とす。"""


@dataclass(frozen=True)
class Term:
    word: str      # 拾う字（頭の 〜 は外したもの）
    wild: bool     # 頭に 〜 が在った（前の字を見ない）
    to: str        # 言い換え先（表の2列目）

    @property
    def label(self) -> str:
        return ("〜" if self.wild else "") + self.word


@dataclass(frozen=True)
class Hit:
    line: int
    term: Term
    around: str


def _cells(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip("|").split("|")]


def load_terms(text: str) -> tuple[list[Term], int]:
    """§32.15 の表から、道具で拾う言い方を読む。返すのは (言い方, 表の行の数)。"""
    lines = text.splitlines()
    start = next((i for i, s in enumerate(lines) if s.startswith(CLAUSE)), None)
    if start is None:
        raise Broken("§32.15 の条が見つからない")
    i = start + 1
    while i < len(lines) and not lines[i].lstrip().startswith("|"):
        if lines[i].startswith("- **") or lines[i].startswith("#"):
            raise Broken("§32.15 の条の下に表が無い")
        i += 1
    if i >= len(lines):
        raise Broken("§32.15 の条の下に表が無い")
    head = _cells(lines[i])
    if len(head) != 3 or head[0] != HEAD_LEFT or head[2] != HEAD_PICK:
        raise Broken(f"§32.15 の表の見出しが「{HEAD_LEFT} | … | {HEAD_PICK}」でない: {head}")
    terms: list[Term] = []
    rows = 0
    for s in lines[i + 2:]:
        if not s.lstrip().startswith("|"):
            break
        cells = _cells(s)
        if len(cells) != 3:
            raise Broken(f"§32.15 の表の行が3列でない: {s.strip()}")
        rows += 1
        left, to, pick = cells
        if pick not in ("○", "—"):
            raise Broken(f"§32.15 の表の3列目が ○ か — でない: {s.strip()}")
        if pick != "○":
            continue
        for w in NOTE_RE.sub("", left).split("・"):
            w = w.strip()
            wild = w.startswith("〜")
            w = w.lstrip("〜").strip()
            if w:
                terms.append(Term(w, wild, to))
    if not terms:
        raise Broken("§32.15 の表に、道具で拾う（○）言い方が1つも無い")
    return terms, rows


def _blank(m: re.Match) -> str:
    """消すところを、改行だけ残して空白にする（行番号をずらさない）。"""
    return re.sub(r"[^\n]", " ", m.group(0))


def _tag(m: re.Match) -> str:
    """タグを消す。文の中のタグ（太字・リンクなど）は字をつなぎ、ほかは区切りにする。"""
    s = m.group(0)
    if "\n" in s:
        return _blank(m)
    return "" if INLINE_TAG_RE.match(s) else " "


def visible(text: str) -> str:
    """読まないところ（コード・引用・タグ）を空白にした下書き。行の数は変えない。"""
    t = re.sub(r"(?is)<(script|style|code|pre|blockquote)\b.*?</\1\s*>", _blank, text)
    t = re.sub(r"(?s)<!--.*?-->", _blank, t)
    t = re.sub(r"(?ms)^[ \t]*(```|~~~).*?^[ \t]*\1[^\n]*$", _blank, t)
    t = re.sub(r"`[^`\n]*`", _blank, t)
    # タグに見えるものだけ消す（「<下書き>」のような字や、行をまたぐ不等号で本文を消さない）
    t = re.sub(r"</?[A-Za-z][^<>]*>|<![^<>]*>", _tag, t)
    out = []
    for s in t.split("\n"):
        out.append(" " * len(s) if s.lstrip().startswith(">") else html.unescape(s))
    return "\n".join(out)


def _wordy(c: str) -> bool:
    """漢字・カタカナ（語がつながる字）か。"""
    return bool(c) and ("一" <= c <= "鿿" or "㐀" <= c <= "䶿" or c in "々〆ヶ"
                        or "ァ" <= c <= "ヺ" or c == "ー")


def _kanji(c: str) -> bool:
    return bool(c) and ("一" <= c <= "鿿" or "㐀" <= c <= "䶿" or c == "々")


def _stands(line: str, a: int, b: int, t: Term) -> bool:
    """[a, b) の字が、別の語の一部ではなく、その言い方として立っているか。"""
    prev = line[a - 1] if a > 0 else ""
    nxt = line[b] if b < len(line) else ""
    if not t.wild and _wordy(t.word[0]) and _wordy(prev):
        return False
    last = t.word[-1]
    if _wordy(last) and _wordy(nxt):
        return False
    if not _wordy(last) and last not in PLAIN_END and _kanji(nxt):
        return False
    return True


def scan(text: str, terms: list[Term]) -> list[Hit]:
    hits: list[Hit] = []
    for n, line in enumerate(visible(text).split("\n"), 1):
        found: list[tuple[int, int, Term]] = []
        for t in terms:
            for m in re.finditer(re.escape(t.word), line):
                a, b = m.start(), m.end()
                if _stands(line, a, b, t):
                    found.append((a, b, t))
        # 重なったら長いほうだけ
        found.sort(key=lambda x: (-(x[1] - x[0]), x[0]))
        kept: list[tuple[int, int, Term]] = []
        for a, b, t in found:
            if all(b <= ka or a >= kb for ka, kb, _ in kept):
                kept.append((a, b, t))
        for a, b, t in sorted(kept, key=lambda x: x[0]):
            around = line[max(0, a - 15): b + 15].strip()
            hits.append(Hit(n, t, re.sub(r"\s+", " ", around)))
    return hits


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("draft", nargs="?", help="下書きのファイル（- で標準入力）")
    ap.add_argument("--terms", action="store_true", help="表から読んだ言い方を並べて帰る")
    ap.add_argument("--standards", type=Path, default=STANDARDS, help="表を読む文書（対照を作るとき）")
    a = ap.parse_args(argv)
    try:
        try:
            std = a.standards.read_text(encoding="utf-8")
        except OSError as e:
            raise Broken(f"{a.standards} が読めない: {e}")
        terms, rows = load_terms(std)
        if a.terms:
            for t in terms:
                print(f"{t.label}\t{t.to}")
            print(f"（§32.15 の表 {rows} 行のうち、道具で拾う言い方 {len(terms)} 語）")
            return 0
        if not a.draft:
            raise Broken("下書きを渡してください（ファイルか - ）")
        try:
            draft = sys.stdin.read() if a.draft == "-" else Path(a.draft).read_text(encoding="utf-8")
        except OSError as e:
            raise Broken(f"{a.draft} が読めない: {e}")
        if not draft.strip():
            raise Broken("下書きが空")
    except Broken as e:
        print(f"ask_wording: 数えられなかった: {e}", file=sys.stderr)
        return 2
    hits = scan(draft, terms)
    nlines = draft.count("\n") + 1
    for h in hits:
        print(f"{h.line}行: 「{h.term.label}」 → {h.term.to}　｜ {h.around}")
    if hits:
        words = sorted({h.term.label for h in hits})
        print(f"残っている内輪の言い方: {len(hits)} か所（{'・'.join(words)}）。"
              f"§32.15 の言い換えで書き直してください（{nlines} 行を、{len(terms)} 語で見た）")
        return 1
    print(f"残っていない（{nlines} 行を、§32.15 の表の道具で拾う {len(terms)} 語で見た。"
          f"— の行と、問いが利用者の側から書けているかは目で見る）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
