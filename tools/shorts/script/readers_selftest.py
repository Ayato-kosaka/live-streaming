#!/usr/bin/env python3
"""見せる前の読み手（`readers.py`・`brief.py reader`）の見張り。ネットに出ない。

    python3 tools/shorts/script/readers_selftest.py

良い返事を通すことと、ずれた返事・離れた返事・2人がつまずいた行・形の崩れを落とすことの両方を見る。
読み手の1枚に、画の説明・根拠・企画の字が入らないこと（CW-4「出す字だけ」）も見る。
"""
from __future__ import annotations

import contextlib
import io
import json
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import brief as B  # noqa: E402
import readers as R  # noqa: E402

FAIL: list = []
GOOD = "話｜旅の人が、鍋で米を炊いて友達に褒められた話\n向き｜良い\n離れた｜なし\nつまずき｜なし\n面白い｜3（鍋の行）\n"


def check(cond, what):
    print(("  ○ " if cond else "  ✕ ") + what)
    if not cond:
        FAIL.append(what)


def run(a: str, b: str, tone="良い", same=False) -> tuple:
    with tempfile.TemporaryDirectory() as td:
        d = Path(td)
        (d / "a.txt").write_text(a, encoding="utf-8")
        (d / "b.txt").write_text(b, encoding="utf-8")
        (d / "script.txt").write_text("題\n2行目。\n3行目。\n4行目。\n", encoding="utf-8")
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = R.main([str(d / "script.txt"), "--reply", str(d / "a.txt"), str(d / ("a.txt" if same else "b.txt")), "--core", "伝えたい話", "--tone", tone])
    return rc, out.getvalue()


def main() -> int:
    rc, out = run(GOOD, GOOD)
    check(rc == 0 and "伝えたい話" in out and out.count("鍋で米") == 2, "2人とも向きが同じで最後まで読めば通し、受け取った話を並べて出す")
    rc, out = run(GOOD, GOOD.replace("向き｜良い", "向き｜悪い"))
    check(rc == 1 and "2人目の受け取った向きが「悪い」" in out, "1人でも向きが違えば ✕")
    check(run(GOOD, GOOD, tone="悪い")[0] == 1, "伝えたい向きのほうが違うときも ✕")
    rc, out = run(GOOD.replace("離れた｜なし", "離れた｜3 長い"), GOOD)
    check(rc == 1 and "1人目が途中で離れた" in out, "1人でも途中で離れたら ✕")
    trip = GOOD.replace("つまずき｜なし", "つまずき｜2行目・4（急に変わる）")
    rc, out = run(trip, trip.replace("4（急に変わる）", "3（9回目）"))
    check(rc == 1 and "✕ 2行目で2人とも" in out and "△ 3行目" in out and "△ 4行目" in out and "9行目" not in out, "2人がつまずいた行は ✕、1人なら △（括弧の中の数は読まない）")
    dull = GOOD.replace("面白い｜3（鍋の行）", "面白い｜なし")
    rc, out = run(dull, dull)
    check(rc == 0 and "面白い行を1つも" in out, "2人とも面白い行が無ければ △")
    check(run(GOOD.replace("向き｜良い\n", ""), GOOD)[0] == 2, "欄の欠けた返事は読まない")
    check(run(GOOD, GOOD, same=True)[0] == 2, "同じファイルを2人ぶんに数えない")

    with tempfile.TemporaryDirectory() as td:
        sc = Path(td) / "script.txt"
        sc.write_text("題の行\n2行目。\n", encoding="utf-8")
        (Path(td) / "spec.json").write_text(json.dumps({"title_card": "🇷🇸題の行", "persona": "みはりの相手", "rows": [
            {"line": "題の行", "visual": "みはりの画", "why": "0:01:00 みはりの根拠"}, {"line": "2行目。", "visual": "みはりの画"}]}), encoding="utf-8")
        t = B.build_reader(sc)
    check("題: 🇷🇸題の行" in t and "2. 2行目。" in t and "みはり" not in t, "読み手の1枚は題と原稿の行だけ（画・根拠・誰に向けてかを入れない）")
    check(all(f"\n{k}｜" in t for k in R.KEYS), "頼む文の答えの欄が、読む側の欄と同じ")
    print("\n" + ("✕ 落ちた: " + " / ".join(FAIL) if FAIL else "○ ぜんぶ通った"))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
