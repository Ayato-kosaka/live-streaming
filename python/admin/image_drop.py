"""貼った写真を、ID を指して消す（あやと島カード）。

ARGS 例:
    {"ids": ["…"], "days": ["2024-11-13"], "expect": 1}                … 下見。**1バイトも消さない**
    {"ids": ["…"], "days": ["2024-11-13"], "expect": 1, "apply": true}  … 消す

## なぜ要るか

写真を消すのは、ふだんはあやとが `/cards` の画面から押す。頼まれてこちらで消すときの道。
Firestore を直には触らず、画面と同じ口（`DELETE /nordic/photos/<id>`）を叩く。
カードと Storage の実体の片づけは、口の側（`dropEventImage`）がやる。

**元に戻せない。** あやとが「この写真を消してよい」と言ったものだけに使う（`docs/spec/management.md` 2章）。

## 取り違えを止める3つ

- `ids` の全部が公開の一覧に在り、数が `expect` と合い、日が `days` と順に合うこと
- 消したあとの一覧が、消した枚数ぶんだけ減り、ほかの写真が1枚も消えていないこと
- 一度に消せるのは `MAX` 枚まで
"""

import sys
import time

import requests

from _fs import args, db, log, need
from _owner import API_BASE, call, owner_token

MAX = 10


def listed() -> dict:
    """公開の一覧の写真。{書類ID: 日}"""
    res = requests.get(
        f"{API_BASE}/nordic/photos", params={"t": int(time.time())}, timeout=60
    )
    res.raise_for_status()
    return {
        p["id"]: p.get("day")
        for g in res.json().get("days") or []
        for p in g.get("photos") or []
    }


def refuse(ids, days, expect, have: dict) -> str:
    """消してはいけない理由。消してよければ空。"""
    if not isinstance(ids, list) or not ids or len(set(ids)) != len(ids):
        return "ids は、重なりの無い1つ以上の並びで渡す"
    if len(ids) > MAX:
        return f"一度に消せるのは {MAX}枚まで"
    if expect != len(ids):
        return f"expect（{expect}）と数（{len(ids)}）が合わない"
    if not isinstance(days, list) or [have.get(i) for i in ids] != days:
        return "一覧に無いか、写真の日が days と合わない"
    return ""


def main() -> None:
    a = args()
    ids, days = need(a, "ids", "days")
    have = listed()
    why = refuse(ids, days, a.get("expect"), have)
    if why:
        log.error("%s。1枚も消しません", why)
        sys.exit(1)
    log.info("一覧 %d枚。消すのは %d枚（日: %s）", len(have), len(ids), "・".join(days))
    if a.get("apply") is not True:
        log.info("下見なので消していません（消すなら apply: true）")
        return

    tok = owner_token(db())
    for i in ids:
        call("DELETE", f"/nordic/photos/{i}", tok)
    now = listed()
    lost = set(have) - set(now)
    log.info("消したあと: 一覧 %d枚（消えたのは %d枚）", len(now), len(lost))
    if lost != set(ids):
        log.error("消えた写真が、頼んだものと一致しません")
        sys.exit(1)


if __name__ == "__main__":
    main()
