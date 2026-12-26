"""日替わりで島を歩く人を、**焼くときに決めて、結果だけを渡す。**

`site/content/residents.ts` は誰でも読める。選ぶ重み（点）をそこに置くと、決まりの材料まで配ることになるので、
重みはここで使い切り、書き出すのは「どの日に出るか」「家を持つか」だけにする（決定の記録 0149）。

**選びかたの決まりは変えていない。** 正は `site/components/island/roster.ts` の `rosterOf`（席の分けかた・倍率・
日替わりの乱数）で、ここはその写し。同じ重みと同じ日を渡して同じ顔ぶれになることは
`site/selftest/cast_selftest.mjs` が両方を動かして突き合わせる。

## 書き出す字（`on`）

1人1本、`PERIOD` 日ぶんの数字。通算日数（日本時間）を `PERIOD` で割った余りの桁を読む。

| 桁 | 意味 |
| --- | --- |
| `0` | 出ない |
| `1` | 10人歩く島（ゲームの近景）から出る |
| `2` | 11人歩く島（表紙）から出る |
| `3` | 12人歩く島（手で作った島・図鑑の「今日いる」）だけに出る |

焼き直しが何日か止まっても、桁は `PERIOD` 日でひと回りするので、顔ぶれは毎日入れ替わり続ける。
毎日出る固定席の人のなかの順番は、字に残らない（人数の少ない島の3通りしか区別しない）。
"""

from datetime import datetime, timedelta, timezone

#: 何日ぶんを焼くか。`roster.ts` は字の長さから読むので、ここだけで決まる
PERIOD = 14

#: 一度に歩く人数の種類。`roster.ts` の `SEAT_BASE`（桁 k は `SEAT_BASE + k` 人の島から出る）と揃える。
#: 使う側: `game/scene.ts` の `FOLK_MAX`・`isle/folk.ts` の `outToday`（表紙）・`island/villagers.ts` の `OUT_TODAY`
SEATS = (10, 11, 12)

#: 家を持つ人の数。`game/v4/district.ts` の `ISLAND4.homes` の一般住宅の数
HOMES = 30

#: `roster.ts` の `FIXED_SEATS` / `TOP_WEIGHT`
FIXED_SEATS = 4
TOP_WEIGHT = 3

_M = 0xFFFFFFFF


def rng(seed: int):
    """`site/components/island/geometry.ts` の `rng` と同じ数の列。"""
    a = seed & _M

    def r() -> float:
        nonlocal a
        a = (a + 0x6D2B79F5) & _M
        t = a
        t = ((t ^ (t >> 15)) * (t | 1)) & _M
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & _M)) & _M
        return ((t ^ (t >> 14)) & _M) / 4294967296

    return r


def jst_day(now: datetime | None = None) -> int:
    """日本時間で数えた通算日数（画面の `jstDay` と同じ）。"""
    now = now or datetime.now(timezone.utc)
    return int((now + timedelta(hours=9)).timestamp() // 86400)


def _draw(idx: list, w: list, n: int, r) -> list:
    """重み付きの復元なし抽選（`roster.ts` の `draw`）。"""
    if n <= 0:
        return []
    if len(idx) <= n:
        return list(idx)
    keyed = [(max(r(), 1e-9) ** (1 / w[k]), i) for k, i in enumerate(idx)]
    keyed.sort(key=lambda x: -x[0])
    return [i for _, i in keyed[:n]]


def chosen(points: list, seats: int, day: int) -> set:
    """その日に出る人の番号（並びは決めない。立つ場所は画面が日替わりで決める）。"""
    if len(points) <= seats:
        return set(range(len(points)))
    r = rng((day * 2654435761) & _M)
    order = sorted(range(len(points)), key=lambda i: (-points[i], i))
    live = [i for i in order if points[i] > 0]
    rest = [i for i in order if points[i] <= 0]
    if len(live) < seats:
        return set(live + _draw(rest, [1] * len(rest), seats - len(live), r))
    fixed = live[: min(FIXED_SEATS, seats)]
    pool = live[len(fixed):]
    return set(fixed + _draw(pool, [1 + (TOP_WEIGHT - 1) * points[i] for i in pool], seats - len(fixed), r))


def marks(points: list, day: int | None = None) -> list:
    """1人ずつの `on`。`PERIOD` 日のどこにも出ない人は空の字。

    Args:
        points: 選ぶ重み（0〜1）。並びは書き出す名簿と同じ
        day: 焼く日（日本時間の通算日数）。渡さなければ今日
    """
    first = jst_day() if day is None else day
    rows = [["0"] * PERIOD for _ in points]
    for d in range(first, first + PERIOD):
        for k in range(len(SEATS), 0, -1):  # 人数の少ない島の桁を、あとから上に書く
            for i in chosen(points, SEATS[k - 1], d):
                rows[i][d % PERIOD] = str(k)
    return ["" if set(r) == {"0"} else "".join(r) for r in rows]


def housed(points: list, days: list) -> set:
    """家を持つ人の番号。重みの大きい順に `HOMES` 人（同点は出席の多い順、名簿の並び順）。"""
    order = sorted(range(len(points)), key=lambda i: (-points[i], -days[i], i))
    return set(order[:HOMES])
