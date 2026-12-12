"""**美食家のクイズの在庫（`tools/game/quiz/stock/`）と、焼いた `quizStock.ts` の確かめ。**

    python3 tools/game/quiz/quiz_stock_selftest.py
    BREAK=identity python3 tools/game/quiz/quiz_stock_selftest.py   # 在庫を1か所わざと壊した写しで回す → 1

## 何を見ているか（足は6本。中身は `quiz_stock.py` の頭の表）

1. floor     一覧の料理（規則で数える）が全部在り、1品の在庫が K-36 の下限以上。A と B の両方。A の割合
2. source    どの問いにも出所。行の中に引用がそのまま在る。B は食べた配信の出所を持つ
3. identity  視聴者さんの名前・ハンドル・チャットの本文・投げ銭の語・チャンネル ID が、問い・項目・ヒント・引用に無い
4. dup       問いの id・同じ料理の同じ問い・同じ正しい項目の組・1問の選択肢の重なりが無い
5. correct   正しい項目と誤りの項目の数が K-34 に足りる（選択肢は操作盤の幅の上限で数える）
6. bake      `site/components/game/v4/quizStock.ts` が材料から焼いたものと同じ

本物の在庫で回す（写しを置くと、在庫を直したのに確かめが古いまま通る）。

## 対照（わざと壊すと、その足だけが落ちる）

下の `CONTROLS` が、在庫を1か所ずつ壊した写しを作り、狙った足だけが落ちて、ほかの足は通ることを見る。
壊した写しを焼いた字を「焼いたもの」として渡すので、bake の足は材料の壊れに巻き込まれない（bake の対照だけが焼いた字を壊す）。
`BREAK=<名前>` を渡すと、その写しだけで回して終了コード 1 を返す（手で赤を見るため）。

視聴者さんの名前は出力に出さない（このログは Actions で公開される。CLAUDE.md「やってはいけないこと」）。

終了コード: 0=通った / 1=落ちた / 2=見るものが無い（材料か一覧が0件）。
"""

from __future__ import annotations

import copy
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import quiz_stock as qs  # noqa: E402


def _first(stock: list[dict]) -> tuple[dict, dict]:
    x = stock[0]
    return x, x["questions"][0]


def c_floor(stock, out, k, forms):
    x, _ = _first(stock)
    x["questions"] = x["questions"][: k["minStock"] - 1]
    return stock, qs.render(stock)


def c_source(stock, out, k, forms):
    _, q = _first(stock)
    q["src"][0]["quote"] += "（出所の行に無い字）"
    return stock, qs.render(stock)


def c_identity(stock, out, k, forms):
    _, q = _first(stock)
    # 本物のチャットの投稿者の名前を1つ、ヒントに混ぜる（どの名前かは出さない）
    for n in sorted(forms["long"]):
        if "チャットの投稿者の名前" in qs.identity_bad("x" + n + "x", forms):
            q["hint"] += n
            break
    else:
        raise SystemExit("対照 identity: 混ぜる名前が見つからない（チャットが読めていない？）")
    return stock, qs.render(stock)


def c_dup(stock, out, k, forms):
    x, q = _first(stock)
    twin = copy.deepcopy(q)
    twin["id"] = q["id"] + "x"
    x["questions"].append(twin)
    return stock, qs.render(stock)


def c_correct(stock, out, k, forms):
    _, q = _first(stock)
    q["right"] = q["right"][: k["correct"] - 1]
    return stock, qs.render(stock)


def c_bake(stock, out, k, forms):
    return stock, out + "// 手で直した\n"


# [名前, 落ちるはずの足, 壊しかた]
CONTROLS = [
    ("floor", "floor", c_floor),
    ("source", "source", c_source),
    ("identity", "identity", c_identity),
    ("dup", "dup", c_dup),
    ("correct", "correct", c_correct),
    ("bake", "bake", c_bake),
]


def failing(result: dict) -> set[str]:
    return {leg for leg, why in result.items() if why}


def show(result: dict) -> None:
    for leg in qs.LEGS:
        why = result[leg]
        print(f"{'ok' if not why else '✕ '}  {leg}" + (f"（{len(why)}件。先頭: {why[0]}）" if why else ""))


def main() -> int:
    stock = qs.load_stock()
    expected = qs.dish_list()
    if not stock or not expected:
        print(f"見るものが無い（材料 {len(stock)} 品・一覧 {len(expected)} 品）")
        return 2
    k = qs.read_k()
    out = qs.OUT.read_text(encoding="utf-8")
    vids = set()
    for x in stock:
        vids |= {x["dish"].get("v", "")} | set(x["dish"].get("also", []))
    forms = qs.viewer_forms({v for v in vids if v})

    brk = os.environ.get("BREAK", "").strip()
    if brk:
        hit = [c for c in CONTROLS if c[0] == brk]
        if not hit:
            print(f"BREAK={brk} は無い（{'・'.join(c[0] for c in CONTROLS)}）")
            return 2
        name, _, fn = hit[0]
        s, o = fn(copy.deepcopy(stock), out, k, forms)
        r = qs.legs(s, out_text=o, k=k, expected=expected)
        print(f"[BREAK={name}] 在庫を1か所壊した写しで回す")
        show(r)
        return 1 if failing(r) else 0

    # 素の在庫（焼いたものは本物のファイル）
    clean = qs.legs(stock, out_text=None, k=k, expected=expected)
    show(clean)
    nq = sum(len(x["questions"]) for x in stock)
    na = sum(q["kind"] == "A" for x in stock for q in x["questions"])
    print(f"料理 {len(stock)} 品（一覧 {len(expected)} 品）・問題 {nq} 問（A {na}・B {nq - na}）・下限 {k['minStock']} 問")
    bad = bool(failing(clean))

    for name, want, fn in CONTROLS:
        s, o = fn(copy.deepcopy(stock), out, k, forms)
        got = failing(qs.legs(s, out_text=o, k=k, expected=expected))
        good = got == {want}
        bad |= not good
        tail = f"{want} だけが落ちる" if good else f"落ちたのは {'・'.join(sorted(got)) or '無し'}（{want} だけのはず）"
        print(f"[対照] BREAK={name} → {'○' if good else '✕'} {tail}")

    if bad:
        print("美食家の在庫の確かめが落ちた（`python3 tools/game/quiz/quiz_stock.py check` で中身を見る）")
        return 1
    print("美食家の在庫は、下限・出所・素性・重複・正しい数・焼いたものの6つを守っている")
    return 0


if __name__ == "__main__":
    sys.exit(main())
