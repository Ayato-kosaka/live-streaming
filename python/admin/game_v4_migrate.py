"""島のくらし Ver.4 への**移行を書く入口**（移行の仕様 `docs/island-game-v4-migration.md` 表3-4 の 5-5。VM-32）。

    Actions > 管理スクリプトを実行 > script = game_v4_migrate
    ARGS: {}                 … 下見（`runMigrate(db, "dry", …)`。1件も書かない。目印がどの段でも回る）
    ARGS: {"apply": true}    … 書く（`runMigrate(db, "apply", …)`。目印が stop で読めるときだけ）

## なぜ要るか

変換と書き込みは `functions/src/game/v4/store.ts` の `runMigrate`（口と同じコード）が持つ。ここは
それを本番の置き場で呼ぶための入口で、判断は持たない。持つのは2つだけ:

- **目印が `stop` で読めるときだけ、書く形を呼ぶ。** それ以外では Node を起こしもしない
  （`runMigrate` も書く前に目印を読み直して断る。守りは2重）
- 返る `wrote` と `checks` を、**件数だけ**出す。出す行に長い字（uid・書類 ID の形）が混ざったら
  1行も出さずに止める（`leaks`）。このリポジトリは公開で、Actions のログも誰でも読める

`functions/lib` が無い箱では、下見の入口（`game_v4_dryrun.py`）と同じく依存を入れて書き出してから回す。
実行の記録は `gameMigration/{実行の番号}` に `runMigrate` が書く（件数と合否だけ）。
"""

import os
import re
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
ROOT = HERE.parent.parent
TOOL = ROOT / "functions" / "tools" / "game_v4_migrate.mjs"

TAG = "件数|"
CONFIG = "gameConfig"
SWITCH = "switch"
# uid（28字）・書類 ID（接頭辞_uid）の形。件数の行には、これほど長い英数字の並びは出ない
LONG = re.compile(r"[A-Za-z0-9_-]{16,}")


def leaks(lines) -> list:
    """出す行のうち、人を指しうる長い字が混ざった行。"""
    return [ln for ln in lines if LONG.search(ln)]


def switch_mode(fs):
    """目印の段。読めなければ None（`shape.ts` の `switchOf` の「読めない」と同じ扱い）。"""
    s = fs.collection(CONFIG).document(SWITCH).get()
    d = s.to_dict() if s.exists else None
    m = d.get("mode") if isinstance(d, dict) else None
    return m if m in ("v3", "stop", "check", "v4") else None


def may_apply(mode) -> bool:
    """書く形を呼んでよいか（VM-32: 目印が stop で読めるときだけ）。"""
    return mode == "stop"


def node_runner(mode: str, now_ms: int, run_id: str):
    """本物の Node の道具を回す。(終了コード, `件数|` の行) を返す。"""
    p = subprocess.run(["node", str(TOOL), mode, str(now_ms), run_id],
                       capture_output=True, text=True, timeout=1800)
    lines = [ln[len(TAG):] for ln in (p.stdout + p.stderr).splitlines() if ln.startswith(TAG)]
    return p.returncode, lines


def run(fs, apply: bool, log, runner, now_ms: int) -> int:
    """目印を読む → 書いてよいか決める → 道具を回す → 件数だけ出す。"""
    mode = switch_mode(fs)
    log.info("%s目印: %s", TAG, mode or "読めない")
    if apply and not may_apply(mode):
        log.error("%s書きません: 目印が stop でない（%s）。下見は ARGS {} で回せます",
                  TAG, mode or "読めない")
        return 1
    run_id = f"{'apply' if apply else 'dry'}-{now_ms}"
    rc, lines = runner("apply" if apply else "dry", now_ms, run_id)
    if not lines:
        log.error("%s道具が何も出しませんでした（終了コード %d）", TAG, rc)
        return 2
    if leaks(lines):
        log.error("%s出す行に、人を指しうる字が混ざりました。%d 行。1行も出さずに止めます",
                  TAG, len(leaks(lines)))
        return 2
    for ln in lines:
        log.info("%s%s", TAG, ln)
    log.info("%s実行の番号: %s", TAG, run_id)
    return rc


def main() -> int:
    from _fs import args, db, log, notice, readonly
    from game_v4_dryrun import ensure_lib

    a = args()
    extra = set(a) - {"apply"}
    if extra or a.get("apply") not in (None, True, False):
        log.error("%s入力は {} か {\"apply\": true} だけです", TAG)
        return 1
    apply = a.get("apply") is True
    client = db()
    # 目印を読むのは読むだけの写しで。書くのは Node の道具（runMigrate）だけ
    fs = readonly(client)
    if apply and not may_apply(switch_mode(fs)):
        return run(fs, apply, log, lambda *_: (2, []), int(time.time() * 1000))
    ensure_lib(log)
    rc = run(fs, apply, log, node_runner, int(time.time() * 1000))
    notice(f"game_v4_migrate: {'書く' if apply else '下見'} 終了コード {rc}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
