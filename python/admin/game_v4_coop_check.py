"""島のくらし Ver.4 の**島クエストの数えを、本番の書類で突き合わせる。読むだけ。件数だけ出す。**

    Actions > 管理スクリプトを実行 > script = game_v4_coop_check   ARGS = {}

## なぜ要るか

2026-12-21 にオーナーから「旅歩きの島クエストが 0 のまま進まない」と指摘があった。数えは
口（`functions/src/game/v4/serve.ts`）が、通った操作の行動を数え札（`gameIsland/{島}/shards/*`）に
足し、1分に1回のまとめ（`islandNow4`）が島の書類（`counts`・`base`・`people`・`open`）を進める。
どこで落ちているかは、本番の書類を見ないと分からない。次を件数で出す。

- 島の書類ごと（本番・試し）: 形（`v`）・戻しの印・まとめた時刻からの分・島の数え（種類ごと）
- 数え札ごとの合計（種類ごと）と、Ver.4 の形でない札の枚数（1枚でもあると、まとめが島を進めない）
- 建設中の名所ごとの点と量（`works`。決定の記録 0126）と、札に在って名所にまだ入れていない回数（`plays` − `seen`）。
  札より多く入れた種類が在れば、数えが巻き戻っている
- 始まった計画ごとの「いまの数え − 始まったときの数」（＝進み）と人数。負なら、数えが巻き戻っている
- 人ごとの書類: 旅歩きの開いた人・出ている旅・帰ったのに受け取っていない旅・控えに残る受け取りの回数

## 出さないもの

このリポジトリは公開で、Actions のログも誰でも読める。**出すのは件数と、公開の id（島・施設・名所）だけ。**
uid・書類 ID・名前は出さない。出す行に混ざったら1行も出さずに止める（`leaks`）。**書かない**
（`readonly()` で包む）。
"""

import sys
import time

PLAYERS = "gamePlayers"
ISLANDS = "gameIsland"
TRIAL = ("gameTrial", "island")
SHARDS = "shards"
KINDS = ("cook", "trip", "dine", "shot", "gather", "edit")
DAY = 86_400_000
ACTIVE_DAYS = 7


def _num(v) -> float:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else 0.0


def _map(v) -> dict:
    return {k: _num(x) for k, x in v.items()} if isinstance(v, dict) else {}


def _fmt(m: dict) -> str:
    return " ".join(f"{k}={int(m.get(k, 0)) if float(m.get(k, 0)).is_integer() else round(m.get(k, 0), 1)}"
                    for k in KINDS)


def play_sums(shards: list, counts: dict) -> dict:
    """遊びの回数（種類と対象の鍵 → 回数）。対象の無い数えは種類だけの鍵（`coop.ts` の `sumShards4` と同じ）。"""
    out: dict = {}
    for s in shards:
        for k, n in _map((s if isinstance(s, dict) else {}).get("plays")).items():
            out[k] = out.get(k, 0) + n
    named = {k: sum(n for key, n in out.items() if key.split(":")[0] == k) for k in KINDS}
    return {**out, **{k: max(0, counts.get(k, 0) - named[k]) for k in KINDS}}


def work_lines(label: str, d: dict, plays: dict) -> list:
    """建設中の名所の点と、名所に入れ残した回数。"""
    works = d.get("works") if isinstance(d.get("works"), dict) else {}
    out = [f"{label}: 建設中の名所 {pid} {_num(w.get('n')):g} / {_num(w.get('need')):g} 点"
           for pid, w in sorted(works.items()) if isinstance(w, dict)]
    if not isinstance(d.get("seen"), dict):
        return [*out, f"{label}: 名所に入れた控え（seen）なし（次のまとめで、いまの進みを写す）"]
    seen = _map(d["seen"])
    left = sum(max(0, n - seen.get(k, 0)) for k, n in plays.items())
    over = sorted({k.split(":")[0] for k, n in seen.items() if n > plays.get(k, 0) + 1e-9})
    return [*out, f"{label}: 名所に入れ残した遊び {left:g} 回・札より多く入れた種類 {','.join(over) or 'なし'}"]


def island_lines(label: str, d: dict | None, shards: list, now: float, secrets: set) -> list:
    """島の書類1つと、その数え札（件数と公開の id だけ）。"""
    out = []
    if not isinstance(d, dict):
        out.append(f"{label}: 島の書類なし・数え札 {len(shards)} 枚")
        if not shards:
            return out
        d = {}
    rolled = _num(d.get("rolledAt"))
    out.append(f"{label}: 形 v={d.get('v')}・戻しの印={'あり' if 'releaseReset' in d else 'なし'}・"
               f"first={'あり' if _num(d.get('first')) else 'なし'}・"
               f"まとめ={'%d 分前' % ((now - rolled) / 60000) if rolled else 'なし'}")
    counts = _map(d.get("counts"))
    out.append(f"{label}: 島の数え {_fmt(counts)}")
    total = {k: 0.0 for k in KINDS}
    bad = 0
    seen = {}
    for s in shards:
        s = s if isinstance(s, dict) else {}
        if s.get("v") != 4:
            bad += 1
        c = _map(s.get("counts"))
        for k in KINDS:
            total[k] += c.get(k, 0)
        for uid, t in _map(s.get("active")).items():
            secrets.add(uid)
            seen[uid] = max(seen.get(uid, 0), t)
    act = sum(1 for t in seen.values() if t > now - ACTIVE_DAYS * DAY)
    out.append(f"{label}: 数え札 {len(shards)} 枚（Ver.4 の形でない {bad} 枚）・合計 {_fmt(total)}・"
               f"直近{ACTIVE_DAYS}日に遊んだ人 {act} 人・遊んだことのある人 {len(seen)} 人")
    diff = [k for k in KINDS if abs(total[k] - counts.get(k, 0)) > 1e-9]
    out.append(f"{label}: 島の数えと札の合計の食い違い {','.join(diff) or 'なし'}")
    op = d.get("open") if isinstance(d.get("open"), dict) else {}
    out.append(f"{label}: 開いたもの {len(op)} 件 id={','.join(sorted(op)) or 'なし'}")
    out += work_lines(label, d, play_sums(shards, total))
    base = d.get("base") if isinstance(d.get("base"), dict) else {}
    people = _map(d.get("people"))
    for pid in sorted(base):
        b = _map(base[pid])
        got = {k: counts.get(k, 0) - b[k] for k in KINDS if k in b}
        st = "開いた" if pid in op else "進行中"
        out.append(f"{label}: 計画 {pid}（{st}）人数 {int(people.get(pid, 0))}・進み " +
                   (" ".join(f"{k}={round(v, 1)}" for k, v in got.items()) or "なし"))
    return out


def player_lines(docs, now: float, secrets: set) -> list:
    """人ごとの書類（Ver.4 の形）の旅（件数だけ）。"""
    c = {"v4": 0, "travel": 0, "out": 0, "back": 0, "people_back": 0, "ops_take": 0, "people_take": 0}
    for doc_id, d in docs:
        secrets.add(doc_id)
        if not isinstance(d, dict) or d.get("v") != 4:
            continue
        if isinstance(d.get("uid"), str):
            secrets.add(d["uid"])
        c["v4"] += 1
        if (d.get("hobbies") or {}).get("travel"):
            c["travel"] += 1
        trips = d.get("trips") if isinstance(d.get("trips"), dict) else {}
        back = 0
        for t in trips.values():
            if not isinstance(t, dict):
                continue
            c["out"] += 1
            if _num(t.get("endsAt")) and _num(t.get("endsAt")) <= now:
                back += 1
        c["back"] += back
        c["people_back"] += 1 if back else 0
        took = 0
        for o in d.get("ops") or []:
            got = o.get("got") if isinstance(o, dict) else None
            if isinstance(got, dict) and isinstance(got.get("trip"), dict):
                took += 1
        c["ops_take"] += took
        c["people_take"] += 1 if took else 0
    return [f"人ごとの書類: Ver.4 の形 {c['v4']} 人・旅歩きの開いた人 {c['travel']} 人",
            f"  出ている旅 {c['out']} 件（帰ったのに受け取っていない {c['back']} 件・{c['people_back']} 人）",
            f"  操作の控えに残る、旅の受け取り {c['ops_take']} 回（{c['people_take']} 人）"]


def leaks(lines: list, secrets) -> list:
    """出す行に、出してはいけない字（uid・書類 ID）が混ざっていないか。"""
    s = [x for x in secrets if isinstance(x, str) and len(x) >= 4]
    return [ln for ln in lines if any(x in ln for x in s)]


def collect(fs, now: float) -> tuple:
    """読んで、出す行と伏せる字を組む（自己テストからも呼ぶ）。"""
    secrets: set = set()
    lines = []
    live = fs.collection(ISLANDS)
    trial = fs.collection(TRIAL[0]).document(TRIAL[1]).collection(ISLANDS)
    for name, col in (("本番", live), ("試し", trial)):
        refs = list(col.list_documents())
        if not refs:
            lines.append(f"{name}: 島の書類なし")
        for ref in refs:
            snap = ref.get()
            d = snap.to_dict() if snap.exists else None
            sh = [s.to_dict() for s in ref.collection(SHARDS).stream()]
            lines += island_lines(f"{name}の島 {ref.id}", d, sh, now, secrets)
    pdocs = [(s.id, s.to_dict()) for s in fs.collection(PLAYERS).stream()]
    lines += player_lines(pdocs, now, secrets)
    return lines, secrets


def run(client, log, now_ms=None) -> int:
    """本体。"""
    from _fs import readonly

    now = float(now_ms if now_ms is not None else time.time() * 1000)
    lines, secrets = collect(readonly(client), now)
    if leaks(lines, secrets):
        log.error("出す行に、人を指す字が混ざりました。1行も出さずに止めます")
        return 2
    for ln in lines:
        log.info("%s", ln)
    return 0


def main() -> int:
    from _fs import db, log, notice

    rc = run(db(), log)
    notice(f"game_v4_coop_check: rc={rc}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
