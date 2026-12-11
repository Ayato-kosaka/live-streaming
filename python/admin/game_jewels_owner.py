"""あやと（オーナー）のくらしに、運営のジュエルを付ける。

ARGS: {"n": 1, "op": "owner-gift-20261211"}

    n   … 付ける数。1 から口の上限（`functions/src/game/http.ts` の
          `OPERATOR_JEWELS_MAX`）まで。上限はここに書き写さず、その場で読む
    op  … 操作の番号（`[A-Za-z0-9_-]{6,64}`）。**同じ op では1回しか付かない。**
          口が `operator_<op>` の書類の有無で見るので、流し直しても増えない

## なぜ口を通すか

ジュエルの台帳（負い目の埋め方・消える日・はじめのジュエルとの順番）は
`functions/src/game/store.ts` の `grantByOperator` だけが正しく書ける。
Firestore に直に書くと、その決まりをここで二重に持つことになる。
だから `POST /island-api/game/jewels` を、あやとの札（`_owner.py`）で叩く。

## くらしがまだ無いとき

`grantByOperator` は `readBook` で読むだけで、くらしを作らない。くらしの無い人に
付けると、くらしの書類に `jewelDebt` だけが立ち、ジュエルの書類が1枚置かれる。
あとで `ensureLife` が作るときは `starterLife` がその `jewelDebt` を引き継ぎ、
置かれたジュエルも数えられるので、壊れはしない。

それでも、**付ける前に `GET /game/me` を1回通す。** あやとが画面を開いたときと
同じ道（`ensureLife`）でくらしが整い、前の数をそこで読める。

## 確かめ

前と後の `GET /game/me` の `jewels` を比べる。負い目（`debt`）があると、付けた数は
先にそちらを埋めるので、**「増えた数 + 減った負い目 = 付けた数」**で見る。
同じ op の2回目は `already` が立ち、付けた数 0・前後の数が同じになる。

## 出さないもの

**このリポジトリは公開で、Actions のログも誰でも読める。**
uid も札もメールも出さない。出すのはジュエルの数と、口の答えの真偽だけ。
"""

import os
import re
import sys

from _fs import args, db, log
from _owner import admin_uid, call, owner_token

# 口と同じ形（`functions/src/game/reducer.ts` の `OP_ID`）。
# 形の違う要求は口が 400 で断るが、札を作る前にここで止める
OP_ID = re.compile(r"^[A-Za-z0-9_-]{6,64}$")

# 上限の持ち主。**数を書き写さない**（口の上限が変わった日に、ここだけ古くなる）
HTTP_TS = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "..", "..", "functions", "src", "game", "http.ts",
)


def operator_max() -> int:
    """口の `OPERATOR_JEWELS_MAX` を読む。読めなければ止める。"""
    try:
        with open(HTTP_TS, encoding="utf-8") as f:
            src = f.read()
    except OSError as e:
        raise SystemExit(f"口の源が読めません（{type(e).__name__}）") from e
    m = re.search(r"export const OPERATOR_JEWELS_MAX\s*=\s*([0-9_]+)\s*;", src)
    if not m:
        raise SystemExit("口の源に OPERATOR_JEWELS_MAX が見つかりません")
    return int(m.group(1).replace("_", ""))


def jewels(token: str) -> dict:
    """あやとのくらしのジュエル（`{n, debt, starter}`）。**数だけ返す。**"""
    me = call("GET", "/game/me", token)
    if not isinstance(me, dict) or not isinstance(me.get("jewels"), dict):
        # 開いていない（closed）などは call が 4xx で止める。
        # 200 でくらしが返らないのは、作れなかったということ
        raise SystemExit("くらしが返ってきませんでした（GET /game/me）")
    j = me["jewels"]
    return {
        "n": int(j.get("n") or 0),
        "debt": int(j.get("debt") or 0),
        "starter": int(j.get("starter") or 0),
    }


def main() -> int:
    a = args()
    n, op = a.get("n"), a.get("op")
    cap = operator_max()
    if not (isinstance(n, int) and not isinstance(n, bool) and 1 <= n <= cap):
        log.error("n は 1〜%d の整数で渡してください", cap)
        return 1
    if not (isinstance(op, str) and OP_ID.fullmatch(op)):
        log.error("op は英数字・_・- の 6〜64 字で渡してください")
        return 1

    client = db()
    uid = admin_uid(client)
    token = owner_token(client)
    log.info("あやとの札を取りました")

    before = jewels(token)
    log.info(
        "前: ジュエル %d（うち はじめの %d）・負い目 %d",
        before["n"], before["starter"], before["debt"],
    )

    out = call(
        "POST",
        "/game/jewels",
        token,
        {"op": op, "uid": uid, "n": n, "source": "operator"},
    )
    if out.get("ok") is not True:
        raise SystemExit("口が ok を返しませんでした（POST /game/jewels）")
    granted = int(out.get("granted") or 0)
    already = out.get("already") is True
    log.info(
        "付けた数: %d（%s）",
        granted, "この op では付け済み。増やしていません" if already else "新しく付けました",
    )

    after = jewels(token)
    log.info(
        "後: ジュエル %d（うち はじめの %d）・負い目 %d",
        after["n"], after["starter"], after["debt"],
    )
    log.info("ジュエル %d → %d", before["n"], after["n"])

    # 増えた数 + 減った負い目 = 付けた数（負い目があれば先にそちらを埋める）
    moved = (after["n"] - before["n"]) + (before["debt"] - after["debt"])
    if moved != granted:
        log.error(
            "数が合いません: 付けた %d に対し、増えた数と埋まった負い目の和が %d",
            granted, moved,
        )
        return 1
    if not already and granted != n:
        log.error("頼んだ %d に対し、付いたのは %d です", n, granted)
        return 1
    log.info("合いました")
    return 0


if __name__ == "__main__":
    sys.exit(main())
