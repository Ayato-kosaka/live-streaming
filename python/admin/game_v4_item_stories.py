"""島のくらし Ver.4 の**中身の物語（買ったレシピ・行き先など）がどこで止まっているかを数える。読むだけ。件数だけ出す。**

    Actions > 管理スクリプトを実行 > script = game_v4_item_stories   ARGS = {}

## なぜ要るか

レシピ屋で買うとレシピの物語が始まり、最後の「受け取る」でレシピが開く（決定の記録 0092）。チュートリアル
（メインの章）のあいだ、島の決めるボタンは帯の外の物語の「思い出・品をそろえる・待つ・受け取る」を出さず、買った
レシピが開かない人が出た（オーナー 2026-12-20）。直しはコード（`site/components/game/v4/story/aim.ts` の
`sideStepOf`）だけで、書類は変えない（物語は止まった手順から続く）。ここは、止まっている人の数と、止まっている
手順の種類を数えて、直しで自然に治る形かを確かめる。

## 出すもの・出さないもの

このリポジトリは公開で、Actions のログも誰でも読める。**出すのは件数だけ。** uid・書類 ID・名前・料理の名前は
出さない（種類と手順の種類だけ）。**書かない。** Firestore は `readonly()` で包む。
"""

import json
import os
import subprocess
import sys
import time
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
V4 = os.path.join(HERE, "..", "..", "functions", "src", "game", "v4")

PLAYERS = "gamePlayers"
DATA_VERSION = 4
DAY = 86_400_000
# 帯の外にあると、直す前は決めるボタンに出なかった手順の種類（`aim.ts` の wantOf。話す・押す〈台所〉・歩くは出ていた）
BLOCKED = ("memory", "own", "wait", "reward", "quiz")
LAST_MAIN = "c9"


_PROBE = """
const m = await import(process.argv[1]);
console.log(JSON.stringify(m.ITEM_STEPS4));
"""


def fixed_steps() -> dict:
    """物語ごとの手順（`itemsteps.ts` の ITEM_STEPS4。読み込みの無い1枚なので、node で型を剥がして import する。
    **書き写さない・字で読まない。** ほったらかしパンは `items.ts` に在り、ここでは型の手順として数える（並ぶのは第3話のあと）。"""
    out = subprocess.run(
        ["node", "--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", _PROBE,
         os.path.join(V4, "itemsteps.ts")],
        check=True, capture_output=True, text=True, timeout=60,
    ).stdout
    table = json.loads(out)
    if not isinstance(table, dict) or len(table) < 10:
        raise SystemExit("物語の手順の表が読めません")
    return table


def steps_of(story: str, fixed: dict) -> list:
    """物語の手順（表に無ければ種類ごとの型。`items.ts` の itemSteps4 と同じ並び）。"""
    if story in fixed:
        return fixed[story]
    kind = story.split(":", 1)[0]
    s = story
    if kind == "recipe":
        return [f"talk:fred.{s}.1", f"memory:{s}.2", f"own:{s}", "go:kitchen", f"tap:{s}.5", f"memory:{s}.6", f"reward:{s}"]
    if kind == "trip":
        return [f"talk:takashi.{s}.1", f"memory:{s}.2", f"reward:{s}"]
    if kind == "dish":
        return [f"talk:nextlevel.{s}.1", f"memory:{s}.2", f"reward:{s}"]
    if kind == "landmark":
        return [f"talk:bird.{s}.2", f"memory:{s}.3", f"reward:{s}"]
    return [f"talk:bird.{s}.1", f"memory:{s}.2", f"reward:{s}"]


def age(ms, now: float) -> str:
    if ms is None:
        return "時刻なし"
    d = now - ms
    for lim, name in ((DAY, "1日以内"), (3 * DAY, "3日以内"), (7 * DAY, "7日以内")):
        if d <= lim:
            return name
    return "7日より前"


def count(docs, fixed: dict, now: float) -> list:
    """書類の並び（中身）を数えて、出す行を返す。"""
    players = with_items = stuck_people = 0
    started, finished = Counter(), Counter()
    at_kind = Counter()        # 種類/手順の種類
    blocked = Counter()        # 種類 → 直す前は進めなかった件数
    blocked_age = Counter()
    owned_mismatch = 0         # レシピの物語を終えたのにレシピの欄に無い
    for d in docs:
        if not isinstance(d, dict) or d.get("v") != DATA_VERSION:
            continue
        players += 1
        st = d.get("story") if isinstance(d.get("story"), dict) else {}
        done = st.get("done") if isinstance(st.get("done"), dict) else {}
        items = [x for x in (st.get("items") or []) if isinstance(x, str) and ":" in x]
        if not items:
            continue
        with_items += 1
        tutorial = LAST_MAIN not in done
        recipes = set(r for r in (d.get("recipes") or []) if isinstance(r, str))
        me_stuck = False
        for story in dict.fromkeys(items):
            kind = story.split(":", 1)[0]
            started[kind] += 1
            if story in done:
                finished[kind] += 1
                if kind == "recipe" and story.split(":", 1)[1] not in recipes:
                    owned_mismatch += 1
                continue
            steps = steps_of(story, fixed)
            cur = next((x for x in steps if f"{story}:{x}" not in done), None)
            if cur is None:
                at_kind[f"{kind}/終えた手順のみ（記録待ち）"] += 1
                continue
            head = cur.split(":", 1)[0]
            at_kind[f"{kind}/{head}"] += 1
            if tutorial and head in BLOCKED:
                blocked[kind] += 1
                times = [v for k, v in done.items() if k.startswith(story + ":") and isinstance(v, (int, float))]
                blocked_age[age(max(times) if times else None, now)] += 1
                me_stuck = True
        if me_stuck:
            stuck_people += 1
    fmt = lambda c: " ".join(f"{k}={c[k]}" for k in sorted(c)) or "なし"  # noqa: E731
    return [
        f"件数| Ver.4 の書類 {players} / 中身の物語を始めた人 {with_items}",
        f"件数| 始めた物語（種類ごと） {fmt(started)}",
        f"件数| 終えた物語（種類ごと） {fmt(finished)}",
        f"件数| 途中の物語のいまの手順（種類/手順の種類） {fmt(at_kind)}",
        f"件数| チュートリアル中で、直す前は島から進めなかった手順にいる物語（種類ごと） {fmt(blocked)}",
        f"件数| うち最後に物語を進めてからの経過 {fmt(blocked_age)}",
        f"件数| 上の物語を持つ人 {stuck_people}",
        f"件数| レシピの物語を終えたのにレシピの欄に無い {owned_mismatch}",
    ]


def run(client, log, now_ms=None) -> int:
    from _fs import readonly

    fs = readonly(client)
    now = float(now_ms if now_ms is not None else time.time() * 1000)
    docs = []
    for ref in fs.collection(PLAYERS).list_documents():
        snap = ref.get()
        docs.append(snap.to_dict() if snap.exists else None)
    for ln in count(docs, fixed_steps(), now):
        log.info("%s", ln)
    return 0


def main() -> int:
    from _fs import db, log, notice

    rc = run(db(), log)
    notice(f"game_v4_item_stories: rc={rc}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
