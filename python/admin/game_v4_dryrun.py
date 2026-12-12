"""島のくらし（ゲーム）Ver.4 への移行の**下見**。読むだけ。件数だけを出す。

なぜ要るか。移行の設計（`docs/island-game-v4-migration.md` 4.3 の3・表3-1 の 5-4）は、
本番に書く前に、移行の道具を書かない形で本番に回し、写す件数と表4-2 の「前」と「後」の
突き合わせを出すと決めている。変換は `functions/src/game/v4/migrate.ts`（口と同じコード）で、
ここは本番を読むだけのクライアントで読んで写しにし、`functions/tools/game_v4_dryrun.mjs` に渡す。

    Actions > 管理スクリプトを実行 > script = game_v4_dryrun   ARGS = {}

**このリポジトリは公開で、Actions のログも誰でも読める。** 出すのは件数と合否だけ。
uid・書類 ID・名前・出品した人・ジュエルの数の合計は1つも出さない。出す行に混ざったら
1行も出さずに止める（`leaks`）。写しは一時の置き場に書き、終わったら消す。
**書かない。** Firestore は `readonly()` で包み、書く口を叩いたら止まる。

`functions/lib` が無い箱（Actions の管理スクリプトの箱）では、`functions/` の依存を入れて
`tsc` で書き出してから回す（`npm ci --ignore-scripts` → `npm run build`。1〜2分）。
"""

import datetime
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
FUNCTIONS = ROOT / "functions"
TOOL = FUNCTIONS / "tools" / "game_v4_dryrun.mjs"
LIB = FUNCTIONS / "lib" / "game" / "v4" / "migrate.js"

TAG = "件数|"
PLAYERS = "gamePlayers"
JEWELS = "jewels"
ISLANDS = "gameIsland"
SHARDS = "shards"
LISTINGS = "gameListings"
# 章の島（`GAME_ISLAND`）。島の書類が無くても、数え札だけは在ることがあるので名指しで読む
HOME_ISLAND = "balkans"


def plain(v):
    """Firestore の値を JSON にできる形にする（時刻は ms の数・参照は道の字）。"""
    if isinstance(v, dict):
        return {str(k): plain(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [plain(x) for x in v]
    if isinstance(v, datetime.datetime):
        if v.tzinfo is None:
            v = v.replace(tzinfo=datetime.timezone.utc)
        return int(v.timestamp() * 1000)
    if isinstance(v, (bytes, bytearray)):
        return bytes(v).hex()
    if v is None or isinstance(v, (str, bool, int, float)):
        return v
    path = getattr(v, "path", None)
    if isinstance(path, str):
        return path
    return str(v)


def snapshot(fs) -> tuple[dict, set]:
    """移行に要る書類を全部読み、「道 → 中身」の写しと、出してはいけない字の組を返す。

    読むのは `functions/src/game/v4/store.ts` の `readSnapshot` と同じもの
    （人ごとの書類とジュエルの台帳・島の書類と数え札・出品）。
    """
    snap: dict = {}
    secrets: set = set()
    players = fs.collection(PLAYERS)
    for s in players.stream():
        d = s.to_dict() or {}
        snap[f"{PLAYERS}/{s.id}"] = plain(d)
        secrets.add(s.id)
        if isinstance(d.get("uid"), str):
            secrets.add(d["uid"])
        for j in players.document(s.id).collection(JEWELS).stream():
            snap[f"{PLAYERS}/{s.id}/{JEWELS}/{j.id}"] = plain(j.to_dict() or {})
            secrets.add(j.id)
    islands = fs.collection(ISLANDS)
    ids = {s.id for s in islands.stream()} | {HOME_ISLAND}
    for isl in sorted(ids):
        ref = islands.document(isl)
        top = ref.get()
        if getattr(top, "exists", False):
            snap[f"{ISLANDS}/{isl}"] = plain(top.to_dict() or {})
        for s in ref.collection(SHARDS).stream():
            d = s.to_dict() or {}
            snap[f"{ISLANDS}/{isl}/{SHARDS}/{s.id}"] = plain(d)
            if isinstance(d.get("active"), dict):
                secrets.update(str(k) for k in d["active"])
    for s in fs.collection(LISTINGS).stream():
        d = s.to_dict() or {}
        snap[f"{LISTINGS}/{s.id}"] = plain(d)
        secrets.add(s.id)
        if isinstance(d.get("seller"), str):
            secrets.add(d["seller"])
    return snap, secrets


def leaks(lines: list[str], secrets) -> list[str]:
    """出す行に、出してはいけない字（uid・書類 ID）が混ざっていないか。混ざった行を返す。"""
    s = [x for x in secrets if isinstance(x, str) and len(x) >= 4]
    return [ln for ln in lines if any(x in ln for x in s)]


def ensure_lib(log) -> None:
    """`functions/lib` の移行の道具が無ければ、依存を入れて書き出す。"""
    if LIB.exists():
        return
    if not (FUNCTIONS / "node_modules" / ".bin" / "tsc").exists():
        log.info("%sfunctions の依存を入れます（npm ci --ignore-scripts）", TAG)
        subprocess.run(["npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund"],
                       cwd=FUNCTIONS, check=True, capture_output=True, timeout=600)
    log.info("%sfunctions を書き出します（npm run build）", TAG)
    subprocess.run(["npm", "run", "build"], cwd=FUNCTIONS, check=True,
                   capture_output=True, timeout=600)


def run_tool(snap: dict, now_ms: int) -> tuple[int, list[str]]:
    """写しを一時の置き場に書き、下見の道具に渡す。`件数|` の行だけを返す。"""
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "snap.json"
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(snap, f, ensure_ascii=False)
        p = subprocess.run(["node", str(TOOL), str(path), str(now_ms)],
                           capture_output=True, text=True, timeout=300)
    lines = [ln[len(TAG):] for ln in (p.stdout + p.stderr).splitlines() if ln.startswith(TAG)]
    return p.returncode, lines


def main() -> int:
    from _fs import db, log, notice, readonly

    fs = readonly(db())
    snap, secrets = snapshot(fs)
    ensure_lib(log)
    rc, lines = run_tool(snap, int(time.time() * 1000))
    if not lines:
        log.error("%s下見の道具が何も出しませんでした（終了コード %d）", TAG, rc)
        return 2
    bad = leaks(lines, secrets)
    if bad:
        log.error("%s出す行に、人を指す字が混ざりました。%d 行。1行も出さずに止めます", TAG, len(bad))
        return 2
    for ln in lines:
        log.info("%s%s", TAG, ln)
    notice(f"game_v4_dryrun: {lines[2] if len(lines) > 2 else lines[0]}")
    # 止まる理由か落ちた行があっても、下見としては読めた（0 で終える）。2 だけが「読めない」
    return 2 if rc == 2 else 0


if __name__ == "__main__":
    sys.exit(main())
