"""島のくらし Ver.4 の一般公開の戻し（`game_v4_release_reset`）の**あと**、導入の手順で止まっている人を数える。
**読むだけ。件数だけ。**

    Actions > 管理スクリプトを実行 > script = game_v4_tutorial_census   ARGS = {}

## なぜ要るか

公開の日（2026-12-19）、オーナーの遊びで「チュートリアルの途中で旅に出せない」「オリーブを揺すれない」が出た。
撮影の巡回（見本の書類）では最後まで進むので、戻しのあとの本番の書類の形でだけ起きる見込みが高い。戻しは
`recipes`・`hobbies`・`intro`・`story`・`residentXp` と島の `open` だけを戻し、ほかの欄（出ている旅・スタミナ・
島ごとの採集の控え・ペット・始めた1回…）は残した。残した欄が導入の手順の前提と食い違う人を数える。

## 出さないもの

このリポジトリは公開で、Actions のログも誰でも読める。**出すのは件数だけ。** uid・書類 ID・名前は出さない。
出す行に混ざったら1行も出さずに止める（`leaks`）。
"""

import re
import sys
import time

from game_v4_release_reset import (DATA_VERSION, ISLANDS, MARK, PLAYERS, leaks,
                                   ledger_prefix)

# スタミナ（K-12 の揺する・K-13 の戻りの速さ）。数えるだけなので写しで足りる（外れても書かない）
SHAKE_COST = 9
SEC_PER_POINT = 150


def _num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def stamina_now(d: dict, now_ms: int) -> float:
    m = d.get("stamina") if isinstance(d.get("stamina"), dict) else {}
    v = m.get("v") if _num(m.get("v")) else 0
    at = m.get("at") if _num(m.get("at")) else now_ms
    return v + max(0, now_ms - at) / (SEC_PER_POINT * 1000)


def census(fs, prefix: str, now_ms: int) -> dict:
    c = {k: 0 for k in (
        "v4", "reset", "not_reset",
        "trips_any", "trips_over", "trips_ready", "trips_old", "trips_total",
        "stamina_low", "pets", "play", "rest", "edit", "local", "buffs", "wear",
        "seen_pick", "seen_shake", "seen_dispatch", "c1", "c2", "story_any",
        "i_v4", "i_slots_gt1")}
    secrets = set()
    groups = {}
    isl = {}
    for ref in fs.collection(PLAYERS).list_documents():
        secrets.add(ref.id)
        snap = ref.get()
        d = snap.to_dict() if snap.exists else None
        if not isinstance(d, dict) or not ref.id.startswith(prefix + "_"):
            continue
        if isinstance(d.get("uid"), str):
            secrets.add(d["uid"])
        if d.get("v") != DATA_VERSION:
            continue
        c["v4"] += 1
        if MARK not in d:
            c["not_reset"] += 1
            continue
        c["reset"] += 1
        trips = d.get("trips") if isinstance(d.get("trips"), dict) else {}
        trips = {k: t for k, t in trips.items() if isinstance(t, dict)}
        if trips:
            c["trips_any"] += 1
            c["trips_total"] += len(trips)
            if any(k != "trip-1" for k in trips):
                c["trips_over"] += 1
            if any(_num(t.get("endsAt")) and t["endsAt"] <= now_ms for t in trips.values()):
                c["trips_ready"] += 1
            if any(t.get("old") for t in trips.values()):
                c["trips_old"] += 1
        if stamina_now(d, now_ms) < SHAKE_COST:
            c["stamina_low"] += 1
        c["pets"] += 1 if d.get("pets") else 0
        c["play"] += 1 if d.get("play") else 0
        c["rest"] += 1 if d.get("rest") else 0
        e = d.get("edit") if isinstance(d.get("edit"), dict) else {}
        c["edit"] += 1 if (e.get("queue") or e.get("lanes") or e.get("done")) else 0
        c["local"] += 1 if d.get("local") else 0
        c["buffs"] += 1 if d.get("buffs") else 0
        w = d.get("wear") if isinstance(d.get("wear"), dict) else {}
        c["wear"] += 1 if (w.get("item") or w.get("pet")) else 0
        seen = ((d.get("intro") or {}).get("seen") or {})
        for ev in ("pick", "shake", "dispatch"):
            c["seen_" + ev] += 1 if seen.get(ev) else 0
        done = ((d.get("story") or {}).get("done") or {})
        c["story_any"] += 1 if done else 0
        c["c1"] += 1 if "c1" in done else 0
        c["c2"] += 1 if "c2" in done else 0
        # 進みの形ごとの人数（物語の手順の id・欄の名前だけ。値は出さない）
        steps = sorted(k for k in done if re.fullmatch(r"c\d[a-z]?(:[a-z0-9:.\-]+)?", k))
        last = max(steps, key=lambda k: done[k] if _num(done[k]) else 0) if steps else "-"
        loc = d.get("local") if isinstance(d.get("local"), dict) else {}
        lk = ",".join(sorted(f"{i}.{k}" for i, v in enumerate(loc.values()) if isinstance(v, dict) for k in v)) or "-"
        tr = ",".join(sorted(f"{k}:{'ready' if _num(t.get('endsAt')) and t['endsAt'] <= now_ms else 'out'}"
                             for k, t in trips.items())) or "-"
        pl = ",".join(sorted((d.get("play") or {}).keys())) if isinstance(d.get("play"), dict) else "-"
        key = (f"見た={','.join(sorted(k for k in seen if seen.get(k)))}|章の手順 {len(steps)}・最後={last}|"
               f"旅={tr}|始めた1回={pl or '-'}|採集の控え={lk}")
        groups[key] = groups.get(key, 0) + 1
    for ref in fs.collection(ISLANDS).list_documents():
        snap = ref.get()
        d = snap.to_dict() if snap.exists else None
        if not isinstance(d, dict):
            continue
        kinds = {}
        for k in (d.get("open") or {}) if isinstance(d.get("open"), dict) else {}:
            kk = re.sub(r"-\d+$", "", k)
            kinds[kk] = kinds.get(kk, 0) + 1
        isl_key = f"v={d.get('v')}|開いている={sorted(kinds.items())}|欄={sorted(d.keys())}"
        isl[isl_key] = isl.get(isl_key, 0) + 1
        if d.get("v") != DATA_VERSION:
            continue
        c["i_v4"] += 1
        opened = d.get("open") if isinstance(d.get("open"), dict) else {}
        if any(k.startswith("trip-") and k != "trip-1" for k in opened):
            c["i_slots_gt1"] += 1
    return {"counts": c, "secrets": secrets, "groups": groups, "isl": isl}


def lines_of(c: dict) -> list:
    return [
        f"人ごとの書類: Ver.4 {c['v4']} 件（戻し済み {c['reset']}・戻していない {c['not_reset']}）",
        f"  出ている旅のある人 {c['trips_any']}（旅 {c['trips_total']} 件・2つ目より後の枠 {c['trips_over']} 人・"
        f"帰っている {c['trips_ready']} 人・前の版から移した旅 {c['trips_old']} 人）",
        f"  揺するのにスタミナが足りない人 {c['stamina_low']}",
        f"  残した欄: ペット {c['pets']}・始めた1回 {c['play']}・休んでいる {c['rest']}・編集所 {c['edit']}・"
        f"採集の控え {c['local']}・効果 {c['buffs']}・着せ替え {c['wear']}",
        f"  導入の進み: 拾った {c['seen_pick']}・揺すった {c['seen_shake']}・旅に出した {c['seen_dispatch']}・"
        f"物語を進めた {c['story_any']}・第1話を終えた {c['c1']}・第2話を終えた {c['c2']}",
        f"島の書類: Ver.4 {c['i_v4']} 件（旅枠が2つ以上 {c['i_slots_gt1']}）",
    ]


def run(client, log, now_ms=None) -> int:
    from _fs import readonly

    fs = readonly(client)
    now = int(now_ms if now_ms is not None else time.time() * 1000)
    p = census(fs, ledger_prefix(), now)
    lines = lines_of(p["counts"])
    lines += [f"  形 {n} 人: {k}" for k, n in sorted(p["groups"].items())]
    lines += [f"  島 {n} 件: {k}" for k, n in sorted(p["isl"].items())]
    if leaks(lines, p["secrets"]):
        log.error("出す行に、人を指す字が混ざりました。1行も出さずに止めます")
        return 2
    for ln in lines:
        log.info("%s", ln)
    return 0


def main() -> int:
    from _fs import db, log, notice

    rc = run(db(), log)
    notice(f"game_v4_tutorial_census: rc={rc}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
