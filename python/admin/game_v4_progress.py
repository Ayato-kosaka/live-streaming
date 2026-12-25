"""島のくらし Ver.4 の**物語が、どの話まで何人進んだかを数える。読むだけ。件数だけ出す。**

    Actions > 管理スクリプトを実行 > script = game_v4_progress   ARGS = {}

## なぜ要るか

第8話から先は、公開のあとに1話ずつ足すと決まっている（`docs/island-game-v4-story.md` VS-18）。第7話を終えた人が
何人いるかが分からないと、いつまでに要るかを決められない。止まっている話が在れば、そこの詰まりを先に見る。

## 出すもの・出さないもの

このリポジトリは公開で、Actions のログも誰でも読める。**出すのは件数だけ。** uid・書類 ID・名前は出さない。
**書かない。** Firestore は `readonly()` で包む。
"""

import sys
import time
from collections import Counter

PLAYERS = "gamePlayers"
DAY_MS = 86_400_000
# 話の並び（`functions/src/game/v4/story.ts` の `STORY`）。第5話は選んだ趣味で2通り
ORDER = (("第1話", ("c1",)), ("第2話", ("c2",)), ("第3話", ("c3",)), ("第4話", ("c4",)),
         ("第5話", ("c5g", "c5p")), ("第6話", ("c6",)), ("第7話", ("c7",)), ("第8話", ("c8",)), ("第9話", ("c9",)))


def reached(done: dict) -> str:
    """終えた話のうち、いちばん先のもの。章を終えた記録（`story.done["c1"]`）だけを見る。"""
    last = "まだ1話も終えていない"
    for name, ids in ORDER:
        if any(i in done for i in ids):
            last = f"{name}を終えた"
    return last


def count(rows, now: float) -> list:
    """遊ぶ人の書類の中身の並びを数えて、出す行を返す。物語の記録が無い人は数えない。"""
    every, recent, lately = Counter(), Counter(), 0
    for d in rows:
        story = d.get("story")
        done = story.get("done") if isinstance(story, dict) else None
        if not isinstance(done, dict) or not done:
            continue
        r = reached(done)
        every[r] += 1
        at = d.get("updatedAt")
        if isinstance(at, (int, float)) and now - at <= 2 * DAY_MS:
            recent[r] += 1
        c7 = done.get("c7")
        lately += isinstance(c7, (int, float)) and now - c7 >= 3 * DAY_MS
    names = ["まだ1話も終えていない"] + [f"{n}を終えた" for n, _ in ORDER]
    out = [f"{n}: {every[n]}人（2日以内に遊んだ {recent[n]}人）" for n in names]
    return out + [f"合計 {sum(every.values())}人・第7話を終えて3日たった {lately}人"]


def main() -> int:
    from _fs import db, log, notice, readonly

    rows = (s.to_dict() or {} for s in readonly(db()).collection(PLAYERS).stream())
    for ln in count(rows, time.time() * 1000):
        log.info("%s", ln)
    notice("game_v4_progress: rc=0")
    return 0


if __name__ == "__main__":
    sys.exit(main())
