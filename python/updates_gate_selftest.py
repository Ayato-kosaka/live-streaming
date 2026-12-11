"""「島をなおしたところ」の関所（`python/updates_gate.py`）を、こしらえた PR の形で確かめる。

    python3 python/updates_gate_selftest.py

**GitHub に1バイトも出ない。** 素の関数と、使い捨ての git の置き場だけを使う。

終了コード 0=通った / 1=落ちた / **2=数えるものが無い**。

## 両側から当てる（`docs/island-standards.md` §15）

- **止まる側（対照）**: 2026-12-09 に実際に起きた2つの形——
  ゲームの直しのように見える置き場を触って行が無い（#1677〜#1725）／
  公開の行を次の PR が消した（#1659）。理由の空な逃がし・`<!-- -->` の中の逃がしでも止まる
- **通る側**: 行を足した・「なし（理由）」がある・記事を足して行も足した・表だけ足した・
  内側だけ（`python/` `functions/` `docs/` `.github/`）・焼き込みだけ・あやとの机だけ・絵だけ

片側だけだと、`judge()` を `return Verdict(1)` に書き換えても通る。

## 実物にも当てる

- いまの `site/content/updates.ts` の行を、`on:` の字と同じ数だけ読めるか（読み違えたら 2）
- 外すと名指しした置き場（`NOT_VISIBLE`）が、リポジトリに実在するか（§25.1。消えたら赤）
- 焼き込みの表（`stale_content_watch.BOOKS`）から、外す焼き込みが1本以上引けて、実在するか
- 使い捨ての git の置き場でマージコミットを作り、PR の merge ref と同じ `HEAD^1 → HEAD` で回す
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import updates_gate as g  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
FAILS: list[str] = []
N = 0


def ck(name: str, ok: bool, got: object = "") -> None:
    global N
    N += 1
    print(f"  {'ok  ' if ok else 'FAIL'} {name}" + ("" if ok else f"  → {got}"))
    if not ok:
        FAILS.append(name)


def table(*rows: tuple[str, str]) -> str:
    """こしらえた `updates.ts`。行は (on, text)。"""
    body = "".join(
        f'  {{\n    on: "{on}",\n    /* 注 */\n    text: "{text}",\n  }},\n' for on, text in rows
    )
    return "export type Update = { on: string; text: string };\n" \
        f"export const UPDATES: Update[] = [\n{body}];\n"


OLD = ("2026-12-08", "スプリト観光ガイドを、検索からも見つかるようにしました。")
GAME = ("2026-12-09", "表紙を、歩いて回れる冬のバルカンの島にしました。")
FIX = ("2026-12-10", "島を歩くを押した直後に、歩き出すようにしました。")
BASE = table(OLD)
GAME_FILES = ["site/components/game/GameIsland.tsx", "site/app/play/page.tsx", "site/content/game.ts",
              "functions/src/game/rules.gen.ts", "docs/island-game.md"]
NONE_OK = "島をなおしたところ: なし（中の直しだけで、画面は変わらない）"
BAKED = {"site/content/cityStreams.ts", "site/content/onThisDay.ts"}


def cases() -> None:
    print("[1] 止まる側（対照）")
    v = g.judge(GAME_FILES, BASE, BASE, "", BAKED)
    ck("ゲームの直しの形（見える置き場を触って行が無い）で止まる", v.code == 1, v.lines)
    ck("  見える置き場の数を言う（game・play・game.ts の3本）", len(v.visible) == 3, v.visible)
    v = g.judge(GAME_FILES, table(GAME, OLD), BASE, "", BAKED)
    ck("公開の行を次の PR が消した形（#1659）で止まる", v.code == 1 and v.removed == 1, (v.code, v.removed))
    ck("  消したことと、書いていないことの両方を言う", len(v.lines) == 2, v.lines)
    v = g.judge(["site/content/updates.ts"], table(GAME, OLD), BASE, "", BAKED)
    ck("表から行を消すだけでも止まる", v.code == 1, v.lines)
    v = g.judge(["site/content/updates.ts"], table(GAME, OLD), table(("2026-12-09", "書き換えた"), OLD), "", BAKED)
    ck("行の字の書き換えは「消して足した」で止まる", v.code == 1 and v.removed == 1 and v.added == 1, v.lines)
    v = g.judge(GAME_FILES, BASE, BASE, "島をなおしたところ: なし（）", BAKED)
    ck("理由の空な「なし」では通さない", v.code == 1, v.lines)
    v = g.judge(GAME_FILES, BASE, BASE, f"<!--\n{NONE_OK}\n-->", BAKED)
    ck("`<!-- -->` の中の「なし」では通さない（テンプレートの見本）", v.code == 1, v.lines)
    v = g.judge(GAME_FILES, BASE, BASE, "島をなおしたところ: 消す（重複）", BAKED)
    ck("「消す」では、書いていないぶんは通さない", v.code == 1, v.lines)
    v = g.judge(["site/app/me/page.tsx"], BASE, BASE, "", BAKED)
    ck("本人の面（/me）は見える側", v.code == 1, v.lines)
    v = g.judge(["site/lib/pages.ts"], BASE, BASE, "", BAKED)
    ck("`site/lib` も見える側（全部拾って、外すものだけ断る）", v.code == 1, v.lines)

    print("[2] 通る側")
    v = g.judge(GAME_FILES, BASE, table(FIX, OLD), "", BAKED)
    ck("行を足せば通る", v.code == 0 and v.added == 1, v.lines)
    for body in (NONE_OK, "島をなおしたところ：なし（字の直し）", "- 島をなおしたところ: なし(下書きのまま)",
                 "## 確かめたこと\n\n島をなおしたところ: なし（noindex のまま。公開の PR で書く）\n"):
        v = g.judge(GAME_FILES, BASE, BASE, body, BAKED)
        ck(f"「なし（理由）」で通る: {body.splitlines()[-1][:30]}", v.code == 0, v.lines)
    v = g.judge(GAME_FILES, table(GAME, OLD), table(FIX, OLD), "島をなおしたところ: 消す（言いかえた）", BAKED)
    ck("「消す（理由）」と行の足しで通る", v.code == 0 and v.removed == 1, v.lines)
    v = g.judge(["site/content/travel/romania/bucharest-pancake.ts", "site/app/travel/[country]/page.tsx",
                 "site/content/updates.ts"], BASE, table(FIX, OLD), "", BAKED)
    ck("記事を足して行も足した PR は通る", v.code == 0, v.lines)
    v = g.judge(["site/content/updates.ts"], BASE, table(FIX, OLD), "", BAKED)
    ck("表に行を足すだけの PR は通る", v.code == 0, v.lines)
    v = g.judge(["site/content/updates.ts"], BASE.replace("/* 注 */", "/* 注を直した */"), BASE, "", BAKED)
    ck("表の注だけ直しても通る（画面の字は同じ）", v.code == 0 and v.removed == 0, v.lines)
    v = g.judge(["python/x.py", "functions/src/a.ts", "docs/a.md", ".github/workflows/x.yml",
                 "tools/sprites/a.mjs", ".claude/skills/x/SKILL.md"], BASE, BASE, "", BAKED)
    ck("内側だけの PR は通る", v.code == 0 and not v.visible, v.visible)
    v = g.judge(sorted(BAKED), BASE, BASE, "", BAKED)
    ck("焼き込みだけの PR は通る", v.code == 0, v.lines)
    v = g.judge(["site/app/me/desk/page.tsx", "site/app/me/roulette/page.tsx", "site/app/me/game-rules/page.tsx",
                 "site/app/design/page.tsx", "site/public/game/a.webp", "site/selftest/a.mjs",
                 "site/package.json", "site/package-lock.json", "site/tsconfig.json", "site/next.config.mjs"],
                BASE, BASE, "", BAKED)
    ck("机・見本・絵・見張り・設定だけの PR は通る", v.code == 0 and not v.visible, v.visible)

    print("[3] 数えられないときは 2")
    v = g.judge(GAME_FILES, None, BASE, "", BAKED)
    ck("前の表が読めない → 2", v.code == 2, v.lines)
    v = g.judge(GAME_FILES, BASE, "export const UPDATES = [];\n// on: \"x\"\n", "", BAKED)
    ck("行が1つも読めない → 2", v.code == 2, v.lines)
    v = g.judge(GAME_FILES, BASE, BASE.replace("];", '  { on: "2026-12-11", text: x },\n];') + 'const y = { on: "z" };\n', "", BAKED)
    ck("`on:` の字の数と読めた行の数が合わない → 2", v.code == 2, v.lines)


def real() -> None:
    print("[4] 実物")
    src = (ROOT / g.UPDATES_TS).read_text(encoding="utf-8")
    rows = g.rows_of(src)
    n_on = src.count('on: "')
    ck(f"いまの表を `on:` と同じ数だけ読める（{len(rows)} 行）", len(rows) == n_on and len(rows) > 0, (len(rows), n_on))
    for pre in g.NOT_VISIBLE:
        ck(f"外す置き場が在る: {pre}", (ROOT / pre).exists(), "無い（置き場を動かしたら、表も直す）")
    baked = g.baked_files()
    ck(f"焼き込みの表から外すものが引ける（{len(baked)} 本）", len(baked) >= 5, baked)
    ck("引いた焼き込みが全部在る", all((ROOT / f).is_file() for f in baked),
       [f for f in baked if not (ROOT / f).is_file()])
    ck("焼き込みに `updates.ts`（人が書く表）が入っていない", g.UPDATES_TS not in baked, baked)
    ck("`cityStreams.ts`（CLAUDE.md が名指す自動生成）は外す側", "site/content/cityStreams.ts" in baked, baked)


def git_e2e() -> None:
    print("[5] git の置き場で、PR の merge ref と同じ形（HEAD^1 → HEAD）")
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        env = {**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t",
               "GIT_COMMITTER_EMAIL": "t@t"}

        def run(*a: str) -> None:
            subprocess.run(["git", "-C", d, *a], check=True, capture_output=True, env=env)

        def put(path: str, text: str) -> None:
            p = root / path
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(text, encoding="utf-8")

        run("init", "-q", "-b", "master")
        put(g.UPDATES_TS, table(GAME, OLD))
        put("site/components/game/Walk.tsx", "export const a = 1;\n")
        run("add", "-A")
        run("commit", "-qm", "base")

        def pr(branch: str, files: dict[str, str]) -> g.Verdict:
            run("checkout", "-q", "-b", branch, "master")
            for p, t in files.items():
                put(p, t)
            run("add", "-A")
            run("commit", "-qm", branch)
            run("checkout", "-q", "master")
            run("checkout", "-q", "-b", f"merge-{branch}", "master")
            run("merge", "-q", "--no-ff", "-m", f"merge {branch}", branch)
            v = g.check("HEAD^1", "HEAD", "", root)
            run("checkout", "-q", "master")
            return v

        v = pr("walk-tap", {"site/components/game/Walk.tsx": "export const a = 2;\n"})
        ck("歩く画面だけ直して行が無い → 止まる", v.code == 1 and v.visible == ["site/components/game/Walk.tsx"], v.lines)
        v = pr("walk-tap-row", {"site/components/game/Walk.tsx": "export const a = 3;\n",
                                g.UPDATES_TS: table(FIX, GAME, OLD)})
        ck("同じ直しに行を足す → 通る", v.code == 0 and v.added == 1, v.lines)
        v = pr("drop-row", {"site/components/game/Walk.tsx": "export const a = 4;\n",
                            g.UPDATES_TS: table(OLD)})
        ck("公開の行を消した → 止まる", v.code == 1 and v.removed == 1, v.lines)
        v = g.check("no-such-rev", "HEAD", "", root)
        ck("履歴が読めない → 2", v.code == 2, v.lines)


def main() -> int:
    cases()
    real()
    git_e2e()
    print(f"\n{N - len(FAILS)}/{N} 通った")
    if N == 0:
        return 2
    return 1 if FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
