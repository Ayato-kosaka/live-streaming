"""島のくらし（ゲーム）が、いま何人に・どれだけ遊ばれているかを数える。**読むだけ。**

なぜ要るか。経済の全面見直し（#1685）の試算は、島の人数・1日に開く回数・
趣味の偏りを仮定で置いている。仮定のままにせず、**取れる数は実測で置く**ために、
`gamePlayers` と `gameIsland` を数だけにして出す。

**このリポジトリは公開で、Actions のログも誰でも読める。** 出すのは件数・
日数の分布（中央値・四分位）・割合・合計だけ。**書類ID・uid・名前・値の並びは
1つも出さない。** 1人ずつの行も出さない（人数が少ないので、並びから人が割れる）。
人数が5人未満の区分は、数を伏せて「5未満」と書く。

ARGS 例:
  {}                    既定の島（balkans）
  {"island": "balkans"}

手元からは回さない（資格情報が要る）。`run_admin_script.yml` に script=game_activity。
"""

import json
import statistics
import sys
import time

from _fs import args, db, log, readonly

DAY_MS = 86_400_000
HOBBIES = ("errand", "farm", "cook", "pet")


def _q(xs, p):
    """分位（0〜1）。空なら None"""
    if not xs:
        return None
    s = sorted(xs)
    k = (len(s) - 1) * p
    lo = int(k)
    hi = min(lo + 1, len(s) - 1)
    return round(s[lo] + (s[hi] - s[lo]) * (k - lo), 2)


def _dist(xs):
    """分布を伏せた形で: 件数・四分位・中央値。5人未満なら件数だけを伏せて返す"""
    n = len(xs)
    if n < 5:
        return {"n": "5未満"}
    return {"n": n, "p25": _q(xs, 0.25), "med": _q(xs, 0.5), "p75": _q(xs, 0.75)}


def _count(n):
    return n if n >= 5 or n == 0 else "5未満"


def main() -> None:
    a = args()
    island = str(a.get("island") or "balkans")
    if not island.isalnum():
        log.error("island は英数字だけ")
        sys.exit(1)
    fs = readonly(db())
    now = int(time.time() * 1000)

    players = []
    for d in fs.collection("gamePlayers").stream():
        v = d.to_dict() or {}
        if v.get("island") != island or not isinstance(v.get("made"), (int, float)):
            continue
        players.append(v)

    started = len(players)
    ages = [(now - p["made"]) / DAY_MS for p in players]
    upd = [p.get("updatedAt") for p in players if isinstance(p.get("updatedAt"), (int, float))]
    since = [(now - u) / DAY_MS for u in upd]
    active = {f"{d}日以内": _count(sum(1 for s in since if s <= d)) for d in (1, 3, 7, 14, 30)}

    # 書いた回数（操作の数）を、始めてからの日数で割る（1日あたりの操作の多さ）
    per_day = [p.get("rev", 0) / max(1.0, (now - p["made"]) / DAY_MS) for p in players]
    # 遊んでいた日数のめやす: 始めてから最後に書くまで
    span = [max(0.0, (p.get("updatedAt", p["made"]) - p["made"]) / DAY_MS) for p in players]

    xp_tot = {h: 0 for h in HOBBIES}
    xp_share_top = []
    for p in players:
        xp = p.get("xp") or {}
        vals = {h: float(xp.get(h, 0) or 0) for h in HOBBIES}
        for h in HOBBIES:
            xp_tot[h] += vals[h]
        tot = sum(vals.values())
        if tot > 0:
            xp_share_top.append(max(vals.values()) / tot)

    deck_count = [((p.get("deck") or {}).get("count", 0) or 0) for p in players]
    farm_n = [p.get("farmN", 0) or 0 for p in players]
    cooked = [sum((p.get("cooked") or {}).values()) for p in players]
    coins = [p.get("coins", 0) or 0 for p in players]
    pets = [len(p.get("pets") or []) for p in players]
    recipes = [len(p.get("recipes") or []) for p in players]
    hens = [len(p.get("hens") or {}) for p in players]
    stoves = [len(p.get("stoves") or {}) for p in players]
    plots = [len(p.get("farm") or {}) for p in players]

    isl = fs.collection("gameIsland").document(island).get()
    iv = isl.to_dict() if isl.exists else {}
    open_ = iv.get("open") or {}
    tally = iv.get("tally") or iv.get("t") or {}

    out = {
        "島": island,
        "始めた人": _count(started),
        "最後に操作した日": active,
        "始めてからの日数": _dist(ages),
        "始めてから最後の操作までの日数": _dist(span),
        "1日あたりの操作の数（書いた回数÷始めてからの日数）": _dist(per_day),
        "趣味の経験値の合計の割合": {h: (round(xp_tot[h] / sum(xp_tot.values()), 3) if sum(xp_tot.values()) else 0) for h in HOBBIES},
        "1人の経験値のうち、いちばん多い趣味の割合": _dist(xp_share_top),
        "冒険を受け取った回数": _dist(deck_count),
        "畑で収穫した回数": _dist(farm_n),
        "自分で作った料理の皿数": _dist(cooked),
        "手持ちのコイン": _dist(coins),
        "迎えたペットの数": _dist(pets),
        "持っているレシピの数": _dist(recipes),
        "いま出ている冒険・かまど・畑（同時の数）": {"冒険": _dist(hens), "かまど": _dist(stoves), "畑": _dist(plots)},
        "島で開いた施設・名所の数": len(open_) if isinstance(open_, dict) else None,
        "島の合計（数えた欄の数）": len(tally) if isinstance(tally, dict) else None,
        "数えた時刻": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()),
    }
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
