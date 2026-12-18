"""あやとの「島のくらし Ver.4」の試しの書類を初期化する。

ARGS: {}                 … 下見（何を消すかを数えるだけ。書かない）
ARGS: {"apply": true}    … 消す

## なぜ要るか

オーナーの受入（2026-12-16）で、前の試しで進めた物語・持ち物が残ったまま新しい版を開き、
導入が途中から始まって「チュートリアルがバグっている」ように見えた。オーナーから
「私のアカウントを初期化してよい」と言われたので、新しく始めた人と同じ状態に戻す。

## 何を消すか・消さないか

- 消す: 試しの入れ物 `gameTrial` の下の、あやと1人ぶんの書類 `gameTrial/{接頭辞}_{uid}` と、その下の入れ物
  （ジュエルの台帳 `jewels` ほか）。書類が無ければ、口は新しく始めた人として作る
  （`functions/src/game/v4/serve.ts` の `pathOf`）
- 消さない: 本番の書類 `gamePlayers`（前の版のくらし・既存の利用者の書類。決まり VM-38）・
  試しの島の書類 `gameTrial/island`（ほかの試しの人と共有）・試しの市場 `gameTrial/market`・
  ほかの人の試しの書類

## 出さないもの

このリポジトリは公開で、Actions のログも誰でも読める。uid も書類の名前もログに出さない。
出すのは、書類が在るか・その下の入れ物の名前と件数・消したかどうかだけ。
"""

import os
import re
import sys

from _fs import args, db, log, readonly
from _owner import admin_uid

# 書類の接頭辞の持ち主（`functions/src/game/v4/shape.ts` の `LEDGER_PREFIX`）。**書き写さない**
SHAPE_TS = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "..", "..", "functions", "src", "game", "v4", "shape.ts",
)

TRIAL = "gameTrial"


def ledger_prefix() -> str:
    """口の `LEDGER_PREFIX` を読む。読めなければ止める。"""
    try:
        with open(SHAPE_TS, encoding="utf-8") as f:
            src = f.read()
    except OSError as e:
        raise SystemExit(f"口の源が読めません（{type(e).__name__}）") from e
    m = re.search(r'export const LEDGER_PREFIX = "([a-z0-9_-]+)";', src)
    if not m:
        raise SystemExit("口の源に LEDGER_PREFIX が見つかりません")
    return m.group(1)


def census(ref) -> dict:
    """書類の下の入れ物ごとの件数（名前は入れ物の名前だけ。uid を含まない）。"""
    out = {}
    for col in ref.collections():
        out[col.id] = sum(1 for _ in col.list_documents())
    return out


def main() -> int:
    a = args()
    apply = a.get("apply") is True
    client = db()
    uid = admin_uid(client)
    doc_id = f"{ledger_prefix()}_{uid}"
    if doc_id.startswith(f"{TRIAL}/") or "/" in doc_id:
        log.error("書類の名前の形が違います（止めます）")
        return 1

    look = readonly(client) if not apply else client
    ref = look.collection(TRIAL).document(doc_id)
    snap = ref.get()
    subs = census(ref)
    log.info("試しの書類: %s", "在る" if snap.exists else "無い")
    for name, n in sorted(subs.items()):
        log.info("  下の入れ物 %s: %d 件", name, n)
    if not snap.exists and not subs:
        log.info("消すものがありません（すでに新しく始めた人と同じ状態です）")
        return 0
    if not apply:
        log.info('下見です。消すときは {"apply": true} を渡してください')
        return 0

    client.recursive_delete(client.collection(TRIAL).document(doc_id))
    after = client.collection(TRIAL).document(doc_id)
    left = after.get().exists or bool(census(after))
    if left:
        log.error("消し残りがあります（書類か下の入れ物が残っています）")
        return 1
    log.info("消しました。次に島を開くと、新しく始めた人として最初の会話から始まります")
    return 0


if __name__ == "__main__":
    sys.exit(main())
