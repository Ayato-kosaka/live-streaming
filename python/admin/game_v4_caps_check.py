"""島のくらし Ver.4 の**1日の上限に当たった人が何人いるかを数える。読むだけ。件数だけ出す。**

    Actions > 管理スクリプトを実行 > script = game_v4_caps_check   ARGS = {}

## なぜ要るか

オーナーが配信で「本日はもうこれ以上遊べません」と出る話を聞いた（2026-12-22）。口は1日の呼び出しの数
（`islandRate`）が上限に届くと断り、画面が「続きはまた明日」と出していた。遊びを1日で止める仕様は頼まれていない。
何人が当たったか・上限をなくしたあと当たる人が居ないかを、ここで数える。

## 出すもの・出さないもの

このリポジトリは公開で、Actions のログも誰でも読める。**出すのは件数だけ。** uid・書類 ID・名前は出さない
（`islandRate` の書類 ID には uid が入るので、ID も出さない）。**書かない。** Firestore は `readonly()` で包む。
"""

import sys
from collections import defaultdict

RATE = "islandRate"
# 口の1日の上限（`functions/src/game/v4/http4.ts` の `V4_QUOTA`。この道具を書いた時の値）
CAPS = {"game4-me": 1500, "game4-act": 800, "game4-play": 8000}
BANDS = (0.25, 0.5, 0.75, 1.0)


def count(rows) -> list:
    """`islandRate` の書類の中身の並びを、日と種類ごとに数えて、出す行を返す。"""
    by = defaultdict(list)
    for d in rows:
        kind, day, n = d.get("kind"), d.get("day"), d.get("n")
        if kind in CAPS and isinstance(day, str) and isinstance(n, (int, float)):
            by[(day, kind)].append(n / CAPS[kind])
    out = []
    for (day, kind), xs in sorted(by.items()):
        bands = "・".join(f"{int(b * 100)}%以上 {sum(x >= b for x in xs)}人" for b in BANDS)
        out.append(f"{day}（UTC） {kind}: {len(xs)}人・{bands}")
    return out or ["数える書類がありません"]


def run(client, log) -> int:
    from _fs import readonly

    col = readonly(client).collection(RATE)
    rows = [s.to_dict() or {} for kind in CAPS for s in col.where("kind", "==", kind).stream()]
    for ln in count(rows):
        log.info("%s", ln)
    return 0


def main() -> int:
    from _fs import db, log, notice

    rc = run(db(), log)
    notice(f"game_v4_caps_check: rc={rc}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
