"""**視聴者さんに見える変更を、「島をなおしたところ」（`/updates`）に書かずに出させない。** PR の関所。

    python3 python/updates_gate.py                                  # PR の merge ref（HEAD^1 → HEAD）。本文は PR_BODY
    python3 python/updates_gate.py --base A --head B --body-file b.md
    python3 python/updates_gate.py --history 2026-11-15             # master のマージに当てて数える（読むだけ）

終了コード 0=通る / 1=**止める** / 2=数えられない。

## なぜ要るか（`docs/island-misses.md` #370・決定の記録 0075）

2026-12-09 に島のくらし（ゲーム）を表紙で公開した。公開の PR（#1656）は
`site/content/updates.ts` に1行足していたのに、**2時間後の次の PR（#1659）がその行を消して**
マージされた。そのあと 12-10・12-11 の直しも1行も書かれず、オーナーに言われるまで誰も気づかなかった。

それまでの見張り（`python/upkeep_watch.py` の `updates_behind`）は、毎晩
「表のいちばん新しい日付が、見える変更の日付より古いか」だけを見ていた。
**同じ日に記事の行が足されていれば、ゲームの公開が丸ごと抜けても鳴らない。**
日付1つで「全部書いたか」は言えない。**変更1件ごとに、出す前に止める。**

## 何を見て止めるか

| 止める | いつ | 逃がし方（PR の本文に1行） |
| --- | --- | --- |
| 書いていない | 見える置き場（下の `VISIBLE`）を触ったのに、`UPDATES` に行が1つも増えていない | `島をなおしたところ: なし（理由）` |
| 消している | `UPDATES` の行が減った・書き換わった（#1659 の形） | `島をなおしたところ: 消す（理由）` |

**理由を空にすると通さない。** 「なし」だけでは、書かない判断をしたのか、忘れたのかが分からない。
本文の `<!-- -->` の中は読まない（テンプレートの見本の行で通らないように）。

## うるさくしないために（`docs/island-standards.md` §25.4）

- **内側だけの PR では鳴らない。** `python/`・`functions/`・`docs/`・`.github/`・`tools/` は見ない
- **焼き込みでは鳴らない。** 機械が書く `site/content/*.ts` は、だれが書くかの表
  （`python/stale_content_watch.py` の `BOOKS`）で `機械` / `機械/上流が人` のものを外す。
  **表を書き写さない**——同じ答えが要るものは、同じ表を引く
- **記事・ガイドを足す PR は、もう行を足している**ので、そのまま通る
- **行の中身の良し悪しは見ない。** 機械で言えるのは「増えたか・減ったか」だけ（§25.4）。
  何を書くかは `site/content/updates.ts` の頭の決まりが持つ

## 置き場の拾いかた（§25.1「全部拾って、外すものだけ名前で断る」）

`site/` の下は**全部**拾う。外すのは `NOT_VISIBLE` に理由つきで並べたものだけ。
外した名前が消えたら（置き場を動かしたら）`updates_gate_selftest.py` が赤くなる。

## 毎晩の見張りとの分担

`upkeep_watch.py` の `updates_behind` は残す（PR を通らずに master に入ったもの・この関所を
外した日のための裏の網。§25.2）。**PR を止めるのはここだけ。**
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import stale_content_watch as stale  # noqa: E402
import ts_read  # noqa: E402

REPO_ROOT = Path(__file__).resolve().parent.parent
UPDATES_TS = "site/content/updates.ts"
CONTENT = "site/content/"

# **見える置き場。** `site/` の下は全部拾う（外すのは下の表だけ）
VISIBLE = ("site/",)

# **見えない置き場。** → なぜ外すか。**理由を空にしない**（読む人が調べ直すことになる）
#
# **`/me` そのものは外さない。** 本人の面（じぶんのこと・着せ替え）は視聴者さんが使う。
# 外すのは、あやとしか開けない3つの道だけ。部品（`site/components/me/`）は本人の面と机の
# 両方が使うので外さない（机だけの直しは「なし（机だけ）」と1行。直近の17本で1本）
NOT_VISIBLE: dict[str, str] = {
    UPDATES_TS: "表そのもの。行が増えた・減ったで別に見る（注だけの直しで止めない）",
    "site/app/me/desk/": "あやとの机（島の管理）。視聴者さんからは開けない",
    "site/app/me/roulette/": "あやとのルーレットの操作",
    "site/app/me/game-rules/": "島のくらしの決まり（管理だけの定数の面）",
    "site/app/design/": "作るとき用の見本の面（索引に出さない）",
    "site/public/": "絵と書体の束。書体は fontbake・絵は bake_sprites が焼く。絵を差し替える変更は面の字も一緒に動く",
    "site/selftest/": "見張り",
    "site/package.json": "道具の版",
    "site/package-lock.json": "道具の版",
    "site/tsconfig.json": "型の設定",
    "site/next.config.mjs": "書き出しの設定",
}

# 焼き込み（機械が書く `site/content/*.ts`）。**表は `stale_content_watch.BOOKS` が正**
BAKED_WHO = (stale.MACHINE, stale.MACHINE_HUMAN)

# 本文の逃がし方。`<!-- -->` の中は読まない
#
# 「消す」は、行を消す・字を書き換える（読む人には消えて別の行が出る）のどちらにも使う。
# 直近357本のマージで、行を減らしたのは3本（#1659 の消し忘れの戻り1本と、言いかえ2本）
ESCAPE = re.compile(
    r"^[ \t>*-]*島をなおしたところ[ \t]*[:：][ \t]*(なし|消す)[ \t]*[（(]([^）)\n]*)[）)]",
    re.M,
)
COMMENT = re.compile(r"<!--.*?-->", re.S)


def baked_files() -> set[str]:
    """機械が書く焼き込み（`site/content/<名前>`）。"""
    return {CONTENT + name for name, b in stale.BOOKS.items() if b.who in BAKED_WHO}


def why_hidden(path: str, baked: set[str]) -> str:
    """見えない置き場なら、その理由。見える置き場なら空。"""
    if not path.startswith(VISIBLE):
        return "site/ の外"
    for pre, why in NOT_VISIBLE.items():
        if path == pre or (pre.endswith("/") and path.startswith(pre)):
            return why
    if path in baked:
        return "焼き込み（機械が書く。`stale_content_watch.BOOKS`）"
    return ""


def visible_of(files: list[str], baked: set[str] | None = None) -> list[str]:
    """触ったファイルのうち、視聴者さんに見える置き場のもの。"""
    b = baked_files() if baked is None else baked
    return [f for f in files if not why_hidden(f, b)]


def rows_of(src: str) -> list[str]:
    """`UPDATES` の行を、**コメントを除いて空白を詰めた字**で（書いた順）。

    行の同じ・違うは字で見る。コメントだけ直したのは同じ行、`text` を1字でも
    直したのは「消して足した」に数える（書き換えも、読む人には別の行）。
    """
    body = ts_read.array_body(ts_read.code_only(src), "UPDATES")
    return [" ".join(o.split()) for o in ts_read.objects(body)]


def escapes(body: str) -> dict[str, str]:
    """本文の逃がし方 → {"なし"|"消す": 理由}。理由が空のものは入れない。"""
    out: dict[str, str] = {}
    for kind, why in ESCAPE.findall(COMMENT.sub("", body or "")):
        if why.strip():
            out.setdefault(kind, why.strip())
    return out


@dataclass
class Verdict:
    """1本の PR の判定。"""

    code: int                      # 0 通る / 1 止める / 2 数えられない
    lines: list[str] = field(default_factory=list)
    visible: list[str] = field(default_factory=list)
    added: int = 0
    removed: int = 0


def judge(files: list[str], base_src: str | None, head_src: str | None, body: str,
          baked: set[str] | None = None) -> Verdict:
    """触ったファイル・前後の `updates.ts`・本文から決める。**ここは何も読まない。**"""
    vis = visible_of(files, baked)
    if base_src is None or head_src is None:
        return Verdict(2, [f"`{UPDATES_TS}` が読めない（前: {base_src is not None} / 後: {head_src is not None}）"], vis)
    rb, rh = rows_of(base_src), rows_of(head_src)
    for name, src, rows in (("前", base_src, rb), ("後", head_src, rh)):
        n_on = len(re.findall(r"\bon:\s*\"", ts_read.code_only(src)))
        if not rows or len(rows) != n_on:
            return Verdict(2, [f"`{UPDATES_TS}`（{name}）の行を読み違えている: 読めた {len(rows)} 行 / `on:` の字 {n_on}個"], vis)
    cb, ch = Counter(rb), Counter(rh)
    added = sum((ch - cb).values())
    removed = sum((cb - ch).values())
    esc = escapes(body)
    v = Verdict(0, [], vis, added, removed)

    if removed and "消す" not in esc:
        v.code = 1
        v.lines.append(
            f"止める: 「島をなおしたところ」の行が {removed} 行消えている（書き換えも消したに数える）。"
            f"master を取り込み直して戻すか、わざとなら本文に `島をなおしたところ: 消す（理由）` を1行")
    if vis and not added and "なし" not in esc:
        v.code = 1
        head = "・".join(sorted({_area(f) for f in vis})[:6])
        v.lines.append(
            f"止める: 視聴者さんに見える置き場を {len(vis)} 本触っている（{head}）のに、"
            f"`{UPDATES_TS}` に行が1つも増えていない。"
            f"その人に何ができるようになったかを1行足すか（書きかたはファイルの頭）、"
            f"書くほどでなければ本文に `島をなおしたところ: なし（理由）` を1行")
    if v.code == 0:
        if added:
            v.lines.append(f"通る: 行を {added} 本足している（見える置き場 {len(vis)} 本）")
        elif "なし" in esc and vis:
            v.lines.append(f"通る: 書かない理由がある（{esc['なし']}）。見える置き場 {len(vis)} 本")
        else:
            v.lines.append("通る: 視聴者さんに見える置き場を触っていない")
        if removed:
            v.lines.append(f"  行を {removed} 本消している（理由: {esc['消す']}）")
    return v


def _area(path: str) -> str:
    """出力用に、置き場を2〜3段で丸める（`site/app/play/page.tsx` → `site/app/play`）。"""
    parts = path.split("/")
    return "/".join(parts[:3]) if len(parts) > 3 else path


def git(*args: str, root: Path = REPO_ROOT) -> subprocess.CompletedProcess:
    return subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, check=False)


def changed(base: str, head: str, root: Path = REPO_ROOT) -> list[str] | None:
    """base → head で触ったファイル（名前を変えたものは前と後の両方）。読めなければ None。"""
    r = git("diff", "--name-only", "--no-renames", base, head, root=root)
    if r.returncode != 0:
        return None
    return [ln for ln in r.stdout.splitlines() if ln.strip()]


def show(rev: str, path: str, root: Path = REPO_ROOT) -> str | None:
    r = git("show", f"{rev}:{path}", root=root)
    return r.stdout if r.returncode == 0 else None


def check(base: str, head: str, body: str, root: Path = REPO_ROOT) -> Verdict:
    files = changed(base, head, root)
    if files is None:
        return Verdict(2, [f"`git diff {base} {head}` が読めない（履歴が浅い？）"])
    return judge(files, show(base, UPDATES_TS, root), show(head, UPDATES_TS, root), body)


def history(since: str, root: Path = REPO_ROOT) -> int:
    """master の first-parent のマージに当てて数える（本文は見ない＝逃がし方が無い前提）。"""
    r = git("log", "--first-parent", "--merges", f"--since={since}", "--format=%H %cd %s",
            "--date=format-local:%Y-%m-%d", "origin/master", root=root)
    if r.returncode != 0:
        print(r.stderr.strip())
        return 2
    n = vis = red = 0
    for ln in r.stdout.splitlines():
        sha, day, subj = ln.split(" ", 2)
        m = re.search(r"#(\d+)", subj)
        v = check(f"{sha}^1", sha, "", root)
        n += 1
        if v.visible:
            vis += 1
        if v.code == 1:
            red += 1
            why = "消した" if v.removed else "書いていない"
            print(f"{day} #{m.group(1) if m else '?'} {why}（見える {len(v.visible)} 本・足した {v.added}・消した {v.removed}）")
        elif v.code == 2:
            print(f"{day} {sha[:8]} 数えられない: {v.lines[0]}")
    print(f"マージ {n} 本 / 見える置き場を触った {vis} 本 / 止まる {red} 本")
    return 0


def main() -> int:
    os.environ.setdefault("TZ", "Asia/Tokyo")
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--base", default="HEAD^1", help="比べる前（既定は PR の merge ref の master 側）")
    ap.add_argument("--head", default="HEAD", help="比べる後")
    ap.add_argument("--body-file", help="PR の本文（無ければ環境変数 PR_BODY）")
    ap.add_argument("--history", metavar="YYYY-MM-DD", help="master のマージに当てて数える")
    a = ap.parse_args()
    if a.history:
        return history(a.history)
    body = Path(a.body_file).read_text(encoding="utf-8") if a.body_file else os.environ.get("PR_BODY", "")
    v = check(a.base, a.head, body)
    for ln in v.lines:
        print(ln)
    if v.visible:
        print(f"見える置き場（{len(v.visible)} 本）: " + "・".join(sorted({_area(f) for f in v.visible})))
    return v.code


if __name__ == "__main__":
    sys.exit(main())
