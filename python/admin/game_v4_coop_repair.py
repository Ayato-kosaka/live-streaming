"""島のくらし Ver.4 の**島の書類を、いまの版のまとめに上書きされる前の形へ戻す**（2026-12-21 の指摘）。

    Actions > 管理スクリプトを実行 > script = game_v4_coop_repair
    ARGS: {}                 … 試しの実行（何も書かない。件数と公開の id だけ）
    ARGS: {"apply": true}    … 戻す

## なぜ要るか

目印が Ver.4 のあいだも、誰でも読む島の開き（いまの版の `GET /game/island`・`functions/src/game/store.ts` の
`islandNow`）が1分に1回、本番の島の書類（`gameIsland/{島}`）を**いまの版の形で丸ごと置き換えていた。**
Ver.4 の印（`v: 4`）と数え（`counts`）が消え、Ver.4 のまとめ（`v4/serve.ts` の `islandNow4`）は形の違う
書類を書かないので、島クエストの帯が全部止まった。いまの版のまとめは、いまの版の計画（`field-2`・`hen-2`・
名所の予定地）を自分の形で置き、同じ id のコンロ（`stove-3`）の始まりの数を自分の形に書き換えていた。

口は直した（Ver.4 の形の書類を書かない）。**この道具は、口を出したあとに1回だけ流す。** 先に流すと、
次の1分でまた置き換えられる。

## 戻しかた（数え札は Ver.4 の形のまま残っているので、数えは失っていない）

対象は、本番の島の書類で `v` が 4 でなく、数え札が全部 Ver.4 の形のもの（Ver.4 で遊んだあとに置き換えられた島）。

- `v` を 4 に、`counts`・`cooks` を数え札の合計にする（Ver.4 のまとめが次の1分で同じ値に組み直す）
- `base` は Ver.4 の計画で、その計画が数える種類を全部持つものだけ残す。ほか（いまの版の計画）は `people` ごと外す
- 施設（旅枠・コンロ・同時処理枠）で、1つ前の段が開いていて、次の段の始まりの数が壊れているものは、
  **1つ前の段の始まりの数 + 要る量** に戻す。Ver.4 のまとめは、開いた段の超えた分を次の段に持ち越すので、
  次の段の始まりの数は、開いた時刻によらずこの値になる（`coop.ts` の `step4`）。人数は残っている `people` を使う
- `open`・`first` は変えない。置き換えたあとの値は同じ書類の `coopRepair` に写し、在れば2度目は書かない

## 出さないもの

出すのは件数と公開の id（島・施設・名所）だけ。uid・書類 ID・名前は出さない。混ざったら1行も出さずに止める。
"""

import json
import math
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
V4 = os.path.join(HERE, "..", "..", "functions", "src", "game", "v4")

ISLANDS = "gameIsland"
SHARDS = "shards"
MARK = "coopRepair"
COUNTS = ("cook", "trip", "dine", "shot", "gather", "edit")
FACILITY = {"tripSlot": "trip", "stove": "stove", "editSlot": "lane"}


def _k(name: str):
    """`k.gen.ts` の1行（`"K-60": {…},`）を JSON で読む。**書き写さない。**"""
    with open(os.path.join(V4, "k.gen.ts"), encoding="utf-8") as f:
        for ln in f:
            if ln.strip().startswith(f'"{name}"'):
                return json.loads(ln.strip().split(":", 1)[1].strip().rstrip(","))
    raise SystemExit(f"k.gen.ts に {name} が見つかりません")


def projects() -> dict:
    """施設の計画（`catalog.ts` の `projects4` と同じ id）: id → {kind, count, base, tier}。"""
    out = {}
    for p in _k("K-60")["projects"]:
        if p["kind"] not in FACILITY:
            continue
        tier = int(re.search(r"(\d+)$", p["id"]).group(1))
        out[f"{FACILITY[p['kind']]}-{tier}"] = {"kind": p["kind"], "count": p["count"],
                                               "base": p["base"], "tier": tier}
    return out


def weight(kind: str) -> float:
    w = _k("K-60")["weights"]
    return float(w.get("photo" if kind == "shot" else kind, 0))


def goal(base: float, people: float) -> int:
    """`catalog.ts` の `goal4`（基準 × 人数^K-59。切り上げ。1以上）。"""
    n = max(1.0, people if isinstance(people, (int, float)) and people > 0 else 1.0)
    return max(1, math.ceil(base * n ** _k("K-59")["alpha"]))


def _num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _map(v) -> dict:
    return {k: x for k, x in v.items() if _num(x)} if isinstance(v, dict) else {}


def repair(d: dict, shards: list, plan: dict) -> tuple:
    """1つの島の書類の、戻したあとの中身と件数（純粋な関数）。"""
    counts = {k: 0 for k in COUNTS}
    cooks: dict = {}
    for s in shards:
        for k, n in _map((s or {}).get("counts")).items():
            if k in counts:
                counts[k] += n
        for k, n in _map((s or {}).get("cooks")).items():
            cooks[k] = cooks.get(k, 0) + n
    base_in = d.get("base") if isinstance(d.get("base"), dict) else {}
    people_in = _map(d.get("people"))
    opened = d.get("open") if isinstance(d.get("open"), dict) else {}
    base, people, c = {}, {}, {"kept": [], "dropped": [], "rebuilt": []}
    for pid, b in base_in.items():
        b = _map(b)
        need = [plan[pid]["count"]] if pid in plan else list(COUNTS)
        is_v4 = pid in plan or not re.match(r"^(stove|trip|hen|lane|field|queue)-\d+$", pid)
        if is_v4 and all(k in b for k in need):
            base[pid] = b
            if pid in people_in:
                people[pid] = people_in[pid]
            c["kept"].append(pid)
        else:
            c["dropped"].append(pid)
    for kind in FACILITY:
        rows = sorted((p for p in plan.items() if p[1]["kind"] == kind), key=lambda x: x[1]["tier"])
        for (prev_id, prev), (pid, p) in zip(rows, rows[1:]):
            if pid in opened or pid in base or prev_id not in opened or prev_id not in base:
                continue
            if pid not in people_in or prev_id not in people:
                continue
            k = p["count"]
            need_prev = goal(prev["base"], people[prev_id]) / (weight(prev["count"]) or 1)
            base[pid] = {k: base[prev_id].get(prev["count"], 0) + need_prev}
            people[pid] = people_in[pid]
            c["rebuilt"].append(pid)
            if pid in c["dropped"]:
                c["dropped"].remove(pid)
    new = {**d, "v": 4, "counts": counts, "cooks": cooks, "base": base, "people": people,
           MARK: {"at": None, "before": {k: d.get(k) for k in ("v", "counts", "cooks", "base", "people")}}}
    return new, c


def progress_lines(label: str, new: dict, plan: dict) -> list:
    """戻したあとの進み（件数だけ）。"""
    out = []
    counts = new["counts"]
    for pid, b in sorted(new["base"].items()):
        if pid in (new.get("open") or {}):
            continue
        have = sum(weight(k) * (counts.get(k, 0) - b[k]) for k in b if k in COUNTS)
        need = goal(plan[pid]["base"], new["people"].get(pid, 1)) if pid in plan else None
        out.append(f"{label}: {pid} 戻したあとの進み {int(max(0, have))}" + (f" / {need}" if need else ""))
    return out


def run(client, apply: bool, log, now_ms=None) -> int:
    from _fs import readonly

    fs = client if apply else readonly(client)
    plan = projects()
    lines, writes = [], []
    for ref in fs.collection(ISLANDS).list_documents():
        snap = ref.get()
        d = snap.to_dict() if snap.exists else None
        if not isinstance(d, dict):
            continue
        sh = [s.to_dict() for s in ref.collection(SHARDS).stream()]
        label = f"本番の島 {ref.id}"
        if d.get("v") == 4:
            lines.append(f"{label}: Ver.4 の形（戻すものなし）")
            continue
        if MARK in d:
            lines.append(f"{label}: 戻し済みの印あり（書かない）")
            continue
        if not sh or not all(isinstance(s, dict) and s.get("v") == 4 for s in sh):
            lines.append(f"{label}: 数え札が Ver.4 の形でない（移行の前の島。書かない）")
            continue
        new, c = repair(d, sh, plan)
        lines.append(f"{label}: 戻す。残す計画 {len(c['kept'])} 件 id={','.join(sorted(c['kept'])) or 'なし'}・"
                     f"外す {len(c['dropped'])} 件 id={','.join(sorted(c['dropped'])) or 'なし'}・"
                     f"始まりの数を戻す {len(c['rebuilt'])} 件 id={','.join(sorted(c['rebuilt'])) or 'なし'}")
        lines += progress_lines(label, new, plan)
        writes.append((ref.id, new))
    for ln in lines:
        log.info("%s", ln)
    if not apply:
        log.info('試しの実行です（何も書いていません）。戻すときは {"apply": true}（口を出したあとに）')
        return 0
    at = int(now_ms if now_ms is not None else time.time() * 1000)
    for doc_id, new in writes:
        new = dict(new)
        new[MARK] = {**new[MARK], "at": at}
        client.collection(ISLANDS).document(doc_id).set(new)
    log.info("戻しました: %d 件（前の値は各書類の %s に写しました）", len(writes), MARK)
    return 0


def main() -> int:
    from _fs import args, db, log, notice

    a = args()
    rc = run(db(), a.get("apply") is True, log)
    notice(f"game_v4_coop_repair: {'apply' if a.get('apply') is True else 'dry'} rc={rc}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
