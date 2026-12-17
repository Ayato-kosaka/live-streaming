"""島のくらし Ver.4 の**一般公開の戻し**（決定の記録 0098・移行の仕様 VM-39・#1872）。

    Actions > 管理スクリプトを実行 > script = game_v4_release_reset
    ARGS: {}                 … 試しの実行（何も書かない。件数だけ）
    ARGS: {"apply": true}    … 戻す（目印が stop か check のときだけ）

## なぜ要るか

移行は「取り上げない」を守るため、前の版で遊べていた趣味・買ったレシピ・島の共同クエストで開いた
コンロや枠を写す。受入（#1872）で、前の版でみんなが開けたコンロが4台空いており、オーナーは
「コンロははじめ1台・旅歩きははじめ自分が歩く1枠から、島クエストで増える」形に揃えると決めた。
同じく、レシピと趣味は物語の順に開き直し、全員がチュートリアルから始める。

## 戻すもの・残すもの

- 人ごとの書類（`gamePlayers`。`v` が 4）: `recipes` をはじめの1品（K-66）だけ・`hobbies` を空・
  `intro` と `story` を始めた人の形・`residentXp` を 0。**ほかの欄は1つも変えない**（コイン・持ち物・
  図鑑・着せ替え・ペット・習熟度 `xp`・進んでいる用事）。ジュエルの台帳は読みもしない
- 島の書類（`gameIsland`。`v` が 4）: `open`・`base`・`people` を空。`first` は残す（無ければ流した時刻）。
  数え札・`counts`・`cooks` は変えない
- `v` が 4 でない書類（移行の前）は書かない。試しの実行では「移行のあとに流すと戻る」見込みを数える

## 退避と冪等

書く前に、戻す欄の前の値を同じ書類の `releaseReset` に写す。`releaseReset` が在る書類は書かない。

## 出さないもの

このリポジトリは公開で、Actions のログも誰でも読める。**出すのは件数だけ。** uid・書類 ID・名前は
出さない。出す行に混ざったら1行も出さずに止める（`leaks`）。
"""

import json
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
V4 = os.path.join(HERE, "..", "..", "functions", "src", "game", "v4")

PLAYERS = "gamePlayers"
ISLANDS = "gameIsland"
CONFIG = "gameConfig"
SWITCH = "switch"
MARK = "releaseReset"
DATA_VERSION = 4
# 書いてよい目印（5-5b は変換のあと・検証の前。`v4` では遊んだ分とぶつかる）
WRITE_MODES = ("stop", "check")

# 戻す欄（人ごと）。戻したあとの値は `fresh_player` が組む（`engine.ts` の `blank4` と同じ形）
PLAYER_FIELDS = ("recipes", "hobbies", "intro", "story", "residentXp")
# 戻す欄（島）
ISLAND_FIELDS = ("open", "base", "people", "first")


def _src(name: str) -> str:
    try:
        with open(os.path.join(V4, name), encoding="utf-8") as f:
            return f.read()
    except OSError as e:
        raise SystemExit(f"口の源が読めません（{name}・{type(e).__name__}）") from e


def ledger_prefix() -> str:
    """口の `LEDGER_PREFIX`（`shape.ts`）。**書き写さない。**"""
    m = re.search(r'export const LEDGER_PREFIX = "([a-z0-9_-]+)";', _src("shape.ts"))
    if not m:
        raise SystemExit("shape.ts に LEDGER_PREFIX が見つかりません")
    return m.group(1)


def starter_recipe() -> str:
    """はじめの1品（K-66 の `recipe`。`k.gen.ts`）。**書き写さない。**"""
    # 生成物は K を1行に1つずつ書く（`"K-66": {…},`）。正規表現で欄を拾わず、行の頭で当てて JSON で読む
    line = next((ln.strip() for ln in _src("k.gen.ts").splitlines()
                 if ln.strip().startswith('"K-66"')), None)
    if not line:
        raise SystemExit("k.gen.ts に K-66 が見つかりません")
    r = json.loads(line.split(":", 1)[1].strip().rstrip(",")).get("recipe")
    if not isinstance(r, str) or not r:
        raise SystemExit("K-66 に recipe がありません")
    return r


def fresh_player(starter: str) -> dict:
    """戻したあとの値（始めた人の形。`engine.ts` の `blank4`）。"""
    return {"recipes": [starter], "hobbies": {}, "intro": {"done": {}, "seen": {}},
            "story": {"done": {}}, "residentXp": 0}


def kind_of(fid: str) -> str:
    """島の `open` の鍵の種類（数えるだけ）。"""
    for pre, k in (("stove-", "stove"), ("trip-", "trip"), ("hen-", "trip"), ("lane-", "lane")):
        if fid.startswith(pre):
            return k
    return "other"


def _num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def plan(fs, prefix: str, starter: str) -> dict:
    """読んで、書く中身と件数を組む。**書かない。**"""
    c = {"p_v4": 0, "p_todo": 0, "p_done": 0, "p_pre": 0, "p_other": 0,
         "recipes": 0, "hobbies": 0, "intro": 0, "story": 0, "xp_res": 0,
         "pre_recipes": 0, "pre_hobbies": 0,
         "i_v4": 0, "i_todo": 0, "i_done": 0, "i_pre": 0,
         "stove": 0, "trip": 0, "lane": 0, "other": 0, "base": 0,
         "pre_stove": 0, "pre_trip": 0, "pre_lane": 0, "pre_other": 0}
    writes = []
    secrets = set()
    for ref in fs.collection(PLAYERS).list_documents():
        snap = ref.get()
        d = snap.to_dict() if snap.exists else None
        secrets.add(ref.id)
        if not isinstance(d, dict) or not ref.id.startswith(prefix + "_"):
            c["p_other"] += 1
            continue
        if isinstance(d.get("uid"), str):
            secrets.add(d["uid"])
        recipes = [r for r in (d.get("recipes") or []) if r != starter]
        if d.get("v") != DATA_VERSION:
            if not _num(d.get("made")):
                c["p_other"] += 1
                continue
            # 移行の前: 移行は旅歩きとクッキングを開き（VM-15）、ペットを持つ人はペットも開く
            c["p_pre"] += 1
            c["pre_recipes"] += len(recipes)
            c["pre_hobbies"] += 2 + (1 if d.get("pets") else 0)
            continue
        c["p_v4"] += 1
        if MARK in d:
            c["p_done"] += 1
            continue
        c["p_todo"] += 1
        c["recipes"] += len(recipes)
        c["hobbies"] += len(d.get("hobbies") or {})
        c["intro"] += len((d.get("intro") or {}).get("done") or {})
        c["story"] += len((d.get("story") or {}).get("done") or {})
        c["xp_res"] += 1 if (d.get("residentXp") or 0) > 0 else 0
        before = {k: d.get(k) for k in PLAYER_FIELDS}
        new = {**d, **fresh_player(starter), MARK: {"at": None, "before": before}}
        writes.append((PLAYERS, ref.id, new))
    for ref in fs.collection(ISLANDS).list_documents():
        snap = ref.get()
        d = snap.to_dict() if snap.exists else None
        if not isinstance(d, dict):
            continue
        opened = d.get("open") if isinstance(d.get("open"), dict) else {}
        if d.get("v") != DATA_VERSION:
            c["i_pre"] += 1
            for fid in opened:
                k = kind_of(fid)
                if k == "stove" and fid == "stove-1":
                    continue
                c["pre_" + k] += 1
            continue
        c["i_v4"] += 1
        if MARK in d:
            c["i_done"] += 1
            continue
        c["i_todo"] += 1
        for fid in opened:
            c[kind_of(fid)] += 1
        c["base"] += len(d.get("base") or {})
        before = {k: d.get(k) for k in ISLAND_FIELDS}
        first = d.get("first") if _num(d.get("first")) else None
        new = {**d, "open": {}, "base": {}, "people": {}, "first": first,
               MARK: {"at": None, "before": before}}
        writes.append((ISLANDS, ref.id, new))
    return {"counts": c, "writes": writes, "secrets": secrets}


def lines_of(c: dict) -> list:
    """出す行（件数だけ）。"""
    return [
        f"人ごとの書類: Ver.4 の形 {c['p_v4']} 件（戻す {c['p_todo']}・戻し済み {c['p_done']}）・"
        f"移行の前 {c['p_pre']} 件・対象外 {c['p_other']} 件",
        f"  戻すレシピ {c['recipes']} 件・閉じる趣味 {c['hobbies']} 件・導入の手順 {c['intro']} 件・"
        f"物語の記録 {c['story']} 件・島民経験値のある人 {c['xp_res']} 人",
        f"  移行の前の見込み: 戻すレシピ {c['pre_recipes']} 件・閉じる趣味 {c['pre_hobbies']} 件（移行が開く分）",
        f"島の書類: Ver.4 の形 {c['i_v4']} 件（戻す {c['i_todo']}・戻し済み {c['i_done']}）・移行の前 {c['i_pre']} 件",
        f"  戻す島クエストの成果: コンロ {c['stove']}・旅の枠 {c['trip']}・同時の枠 {c['lane']}・"
        f"名所ほか {c['other']}・進んでいる計画 {c['base']}",
        f"  移行の前の見込み: コンロ（2台目から） {c['pre_stove']}・旅の枠 {c['pre_trip']}・同時の枠 {c['pre_lane']}・"
        f"名所と畑の区画 {c['pre_other']}",
    ]


def leaks(lines, secrets) -> list:
    """出す行に、出してはいけない字（uid・書類 ID）が混ざっていないか。"""
    s = [x for x in secrets if isinstance(x, str) and len(x) >= 4]
    return [ln for ln in lines if any(x in ln for x in s)]


def mode_of(fs) -> str:
    """切り替えの目印の段（読めなければ空）。"""
    snap = fs.collection(CONFIG).document(SWITCH).get()
    d = snap.to_dict() if snap.exists else None
    return d.get("mode") if isinstance(d, dict) and isinstance(d.get("mode"), str) else ""


def run(client, apply: bool, log, now_ms=None) -> int:
    """本体（自己テストからも呼ぶ）。"""
    from _fs import readonly

    fs = client if apply else readonly(client)
    p = plan(fs, ledger_prefix(), starter_recipe())
    lines = lines_of(p["counts"])
    if leaks(lines, p["secrets"]):
        log.error("出す行に、人を指す字が混ざりました。1行も出さずに止めます")
        return 2
    for ln in lines:
        log.info("%s", ln)
    if not apply:
        log.info('試しの実行です（何も書いていません）。戻すときは {"apply": true}')
        return 0
    if not p["writes"]:
        log.info("戻すものがありません（すでに戻してあるか、Ver.4 の形の書類がありません）")
        return 0
    mode = mode_of(client)
    if mode not in WRITE_MODES:
        log.error("切り替えの目印が stop か check のときだけ書きます（いま: %s）。書かずに止めます",
                  mode or "読めない")
        return 1
    at = int(now_ms if now_ms is not None else time.time() * 1000)
    n = 0
    for col, doc_id, new in p["writes"]:
        new = dict(new)
        new[MARK] = {**new[MARK], "at": at}
        if col == ISLANDS and new.get("first") is None:
            new["first"] = at
        client.collection(col).document(doc_id).set(new)
        n += 1
    log.info("戻しました: %d 件（人と島の書類。前の値は各書類の %s に写しました）", n, MARK)
    return 0


def main() -> int:
    from _fs import args, db, log, notice

    a = args()
    rc = run(db(), a.get("apply") is True, log)
    notice(f"game_v4_release_reset: {'apply' if a.get('apply') is True else 'dry'} rc={rc}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
