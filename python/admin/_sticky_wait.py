"""**付箋の「まだ返していない」の物差し。** 見回り（`sticky_triage.py`）と数え（`notes_unanswered.py`）が引く1か所。

外すのは、口の `waitingStickies`（`functions/src/islandApi.ts`。机の札の数）と同じ: 返事のあるもの・既読にしたもの
（`seen`）・しまったもの・伏せたもの・宛先の無いもの。口の条件を足し引きしたら、ここも直す。

## 机と違うのは、オーナーの付箋だけ（決定の記録 0139）

机は、あやと自身の付箋（`uid`）と、あやとが立てた付箋（`byOwner`）を数えない。あそこはあやとが返す机で、自分の付箋に
自分で返す用事は無いため。**見回りは運営が返す。** ゲーム・ショート・「あやと島へ」の宛先にあやとが貼ったものは、運営への不具合の知らせと
要望なので、返事を待つ1枚として数える。前は机の条件をそのまま写していて、あやとの4枚が1度も見回りに出てこなかった。

ほかの宛先（国・旅・グッズほか）のあやとの付箋は、読む人への立て札なので数えない。ただし**黙って外さない**——外した枚数を
見回りの1行に出す。
"""

import re

#: あやとの付箋も「返事待ち」に数える宛先。ゲーム・「あやと島へ」（`island`。サイトへの要望の宛先。`site/content/themes.ts`）と、
#: ショート（`functions/src/game/v4/tip4.ts` の `SHORT_THEME` と同じ形）
OWNER_WAITS = re.compile(r"^(game|island|shorts(-[a-z0-9]+)*)$")

#: 返事をしないまま越えさせない時間（ミリ秒）
DAY_MS = 86_400_000


def by_owner(v: dict, owners: set) -> bool:
    """あやとが貼った（立てた）1枚か。名前では見分けない（同じ名前の人が居る）。"""
    return v.get("byOwner") is True or v.get("uid") in owners


def untouched(v: dict) -> bool:
    """誰が貼ったかに関わらず、まだ何もしていない1枚か。"""
    return (
        bool(v.get("theme"))
        and v.get("hidden") is not True
        and v.get("archived") is not True
        and v.get("seen") is not True
        and not str(v.get("reply") or "").strip()
    )


def owner_waits(v: dict, owners: set) -> bool:
    """あやとが貼って、運営の返事を待っている1枚か。"""
    return untouched(v) and by_owner(v, owners) and bool(OWNER_WAITS.match(str(v.get("theme"))))


def is_waiting(v: dict, owners: set) -> bool:
    """運営が返す付箋のうち、まだ何もしていない1枚か（宛先の絞りは別）。"""
    return untouched(v) and (not by_owner(v, owners) or owner_waits(v, owners))
