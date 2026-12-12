"""Ver.4 の移行の件数を数える道具（`game_v4_census.py`）を、偽の書類で確かめる。

    python3 python/admin/game_v4_census_selftest.py

**Firestore にも資格情報にも触らない。** 遊ぶ人・ジュエル・島・出品は全部ここで作った偽物。

## 確かめるもの

1. 始めた人と、ジュエルの欄だけの人を分けて数える
2. 進んでいる用事（野鳥冒険・調理・畑）を、残り時間の帯で数える
3. 払い戻しの見込み（種の袋・肥料）を、いまの値段の表から数える
4. 落とし穴: いまの `lifeOf` が読むときに落とす鍵（一覧に無い素材・趣味・ペット・`m:veg`）を数える
5. ジュエルは件数だけで、数の合計を出さない（投げ銭の額に戻せるため）
6. 出す行に uid・書類 ID が1つも混ざらない。混ざったら止める側（`leaks`）が拾う
7. 書く口を塞いだクライアント（`readonly`）で読んでいる
8. いまの一覧を `rules.gen.ts` から node で読める（node が無い箱では飛ばす）

## 対照（`BREAK=`。`docs/island-standards.md` §15）

  drop … 一覧に無い素材を一覧に入れてしまう → [4] の1本だけが落ちる
  leak … `leaks` を何も拾わない形に差し替える → [6] の1本だけが落ちる

親は対照を子で回して、**落ちた確かめの名前が狙った1本ちょうど**であることまで見る。
"""

import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import game_v4_census as census  # noqa: E402

BREAK = os.environ.get("BREAK", "")
NOW = 1_800_000_000_000.0
H = census.HOUR

C = {
    "materials": ["flour", "tomato", "onion"],
    "crops": ["flour", "tomato", "onion"],
    "recipes": ["pasta", "stew"],
    "rares": ["gear"],
    "pets": ["kuro"],
    "tiers": ["s", "m", "l"],
    "stoves": ["stove-1"],
    "fields": ["field-1"],
    "hens": ["hen-1"],
    "hobbies": [["errand", 8], ["farm", 8], ["cook", 10], ["pet", 6]],
    "levelXp": [0, 100, 250, 550],
    "starterSeeds": ["flour"],
    "seedPrice": {"flour": 0, "tomato": 360, "onion": 210},
    "fertPrice": 20,
}
if BREAK == "drop":
    C["materials"] = C["materials"] + ["gone"]

U1, U2, U3 = "fakeuid-alpha-0001", "fakeuid-bravo-0002", "fakeuid-charl-0003"
P = [
    (f"balkans_{U1}", {
        "island": "balkans", "uid": U1, "made": NOW - 30 * census.DAY, "coins": 777,
        "bag": {"m:flour": 3, "m:veg": 2, "m:gone": 1, "d:pasta": 2},
        "xp": {"errand": 120, "farm": 300, "cook": 0, "pet": 10, "ghost": 5},
        "seeds": ["flour", "tomato"], "fert": 3,
        "hens": {"hen-1": {"tier": "m", "startedAt": NOW - H, "endsAt": NOW + 2 * H}},
        "stoves": {"stove-1": {"slug": "pasta", "startedAt": NOW - H, "endsAt": NOW - 1}},
        "farm": {"field-1": {"crop": "tomato", "fert": True, "startedAt": NOW, "endsAt": NOW + 9 * H}},
        "wear": {"dish": "pasta", "x": 0.5, "y": 0.5, "s": 0.3, "pet": "kuro"},
        "pets": ["kuro", "ghostpet"], "petState": {"kuro": {"full": 0, "sick": True}},
        "rares": {"gear": 1}, "tutorial": {"cook": True, "errand": False},
        "ops": [{"op": "a"}], "rev": 9, "updatedAt": NOW - 2 * H,
    }),
    (f"balkans_{U2}", {"island": "balkans", "uid": U2, "jewelDebt": 2}),
    (f"balkans_{U3}", {
        "island": "balkans", "uid": U3, "made": NOW - 200 * census.DAY, "coins": 0,
        "errand": {"tier": "l", "startedAt": NOW - 9 * H, "endsAt": NOW - H},
        "orders": [], "updatedAt": NOW - 100 * census.DAY,
    }),
]
J = [
    (f"balkans_{U1}", {"source": "tip", "n": 1234, "left": 1234, "usable": True, "expiresAt": NOW + 3 * census.DAY}),
    (f"balkans_{U2}", {"source": "tip", "n": 4321, "left": 0, "usable": False, "revoked": True}),
    (f"balkans_{U1}", {"source": "starter", "n": 3, "left": 3, "usable": True, "expiresAt": NOW - 1}),
]
ISL = [("balkans", {"cooks": {"pasta": 4}, "errands": {"s": 2, "l": 1}, "harvests": {"tomato": 5},
                    "open": {"stove-2": NOW, "field-2": NOW, "lm-bridge": NOW},
                    "base": {"q-farm-1": {"c:tomato": 3}, "lm-bridge": {"d:pasta": 1}},
                    "people": {"q-farm-1": 1}, "first": NOW})]
SH = [("balkans", {"active": {U1: NOW}, "cooks": {"pasta": 1}}), ("balkans", {"active": {U3: NOW}})]
L = [("listing-zz-0001", {"seller": U1, "status": "open", "live": True, "key": "d:pasta", "left": 1,
                          "proceeds": 0, "expiresAt": NOW - 1}),
     ("listing-zz-0002", {"seller": U3, "status": "done", "live": False, "key": "m:flour", "left": 0})]


def line(lines, head):
    """見出しで始まる行（無ければ空）。"""
    return next((x for x in lines if x.startswith(head)), "")


def run_checks():
    """確かめを全部回し、落ちたものの名前を返す。"""
    fails = []

    def check(name, ok):
        print(("ok   " if ok else "FAIL ") + name)
        if not ok:
            fails.append(name)

    lines, started = census.players(P, C, NOW)
    check("[1] 始めた人とジュエルの欄だけの人",
          "全部=3 始めた=2 始めていない（ジュエルの欄だけ）=1" in line(lines, "遊ぶ人の書類: 全部"))
    check("[2] 進んでいる用事の帯",
          "残り 1〜4時間=1" in line(lines, "出かけ中の野鳥冒険")
          and "済み=1" in line(lines, "調理中:")
          and "8時間以上=1" in line(lines, "畑で育っている")
          and "用事=2" in line(lines, "出かけ中の野鳥冒険"))   # 第1版の errand も1件として読む
    check("[3] 払い戻しの見込み",
          "種の袋 合計=360" in line(lines, "払い戻しの見込み")
          and "払い戻し 合計=60" in line(lines, "肥料:"))
    drop = line(lines, "読むときに落ちる鍵")
    check("[4] 落とし穴（lifeOf が落とす鍵）",
          "bag m:veg（野菜に配り直す）=1" in drop and "bag m:（一覧に無い素材）=1" in drop
          and "xp.ghost（一覧に無い趣味）=1" in drop and "pets（一覧に無いペット）=1" in drop)
    jl = census.jewels(J, started, NOW)
    joined = "\n".join(jl)
    check("[5] ジュエルは件数だけ",
          "件数=3 持っている人=2 うちゲームを始めていない人=1" in jl[0]
          and "tip=2" in joined and "期限切れ（usable のまま）=1" in joined
          and not any(x in joined for x in ("1234", "4321", "5555", "1237")))
    allo = lines + jl + census.islands(ISL, SH) + census.listings(L, C, NOW)
    secrets = {i for i, _ in P} | {U1, U2, U3} | {i for i, _ in L}
    control = census.leaks(["遊んだ人 " + U1], secrets)
    check("[6] uid・書類IDが出ない／混ざったら拾う",
          census.leaks(allo, secrets) == [] and len(control) == 1)
    src = (HERE / "game_v4_census.py").read_text(encoding="utf-8")
    check("[7] 書く口を塞いだクライアントで読む", "readonly(db())" in src and ".set(" not in src)
    if shutil.which("node") and census.RULES.exists():
        try:
            real = census.content()
            ok = all(real.get(k) for k in ("materials", "recipes", "hobbies", "levelXp", "seedPrice"))
        except (subprocess.SubprocessError, ValueError) as e:
            print("     node で読めませんでした:", e)
            ok = False
        check("[8] いまの一覧を rules.gen.ts から読める", ok)
    else:
        print("skip [8] node か rules.gen.ts が無い")
    return fails


def drill():
    """対照: 壊した子が、狙った1本だけで落ちるか。"""
    want = {"drop": "[4] 落とし穴（lifeOf が落とす鍵）", "leak": "[6] uid・書類IDが出ない／混ざったら拾う"}
    bad = []
    for b, name in want.items():
        r = subprocess.run([sys.executable, __file__], env={**os.environ, "BREAK": b},
                           capture_output=True, text=True, timeout=120)
        failed = [x[5:] for x in r.stdout.splitlines() if x.startswith("FAIL ")]
        ok = r.returncode == 1 and failed == [name]
        print(("ok   " if ok else "FAIL ") + f"対照 {b}: 落ちたもの {failed}")
        if not ok:
            bad.append(b)
    return bad


def main():
    if BREAK == "leak":
        census.leaks = lambda lines, secrets: []
    fails = run_checks()
    if BREAK:
        return 1 if fails else 0
    if fails:
        return 1
    return 1 if drill() else 0


if __name__ == "__main__":
    sys.exit(main())
