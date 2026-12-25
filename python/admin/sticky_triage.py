"""島のゲームあての付箋のうち、**まだ何もしていないもの**を本文つきで・封をして出す。1バイトも書かない。

    script: sticky_triage
    args:   {"theme": "game", "skip": 0, "pubkey": "<SPKI DER の base64>"}

手元からは `python3 python/sticky_run.py read`（`pubkey` はそちらが足す。手で書かない）。
毎日の回しかたは `.claude/skills/sticky-triage/SKILL.md`、決めた理由は決定の記録 0104 と 0139。

## 「まだ何もしていない」の物差し

`_sticky_wait.py` の1か所。**あやと（オーナー）がゲーム・ショート・「あやと島へ」の宛先に貼ったものも入る**（決定の記録 0139）。
封の中ではあやとの付箋が先頭に来て `owner: true` が付く。返す相手がまだ居る宛先を見落とさないよう、
頼んだ宛先のほかに残っている枚数も言う（内訳は封の中の `others`）。

## 公開のログに出るもの・出ないもの

| 出るもの | 出ないもの |
| --- | --- |
| 宛先・件数（あやとの分・1日を越えた分・ほかの宛先の合計・数えなかった立て札）・封の行数 | 本文・名乗り・uid・cid・絵の場所・リンク（全部封の中） |

封は手元の使い捨ての鍵でしかほどけない（`_seal`。`stickies_sealed` と同じ包み方）。注記は1つの step で
10件までしか読めないので、**封が10行に収まるぶんだけ**詰めて、残りは `more` と `nextSkip` で次の回に回す。

## 封の中

| 欄 | 中身 |
| --- | --- |
| `id` | 書類のID。返すとき（`sticky_reply`）に渡すのはこれ |
| `theme` | 宛先 |
| `text` | 本文（そのまま。長いものだけ `MAX_TEXT` で切り、`cut: true`） |
| `by` | 名乗り（無ければ空） |
| `pic` | 絵が付いているか |
| `picUrl` | 絵の開くほうの場所（付いていれば） |
| `link` | 貼られたリンク（あれば） |
| `private` | 非公開の付箋か |
| `owner` | `true` なら、あやとが貼ったもの。**最初に見る** |
| `late` | `true` なら、貼られてから1日を越えた |
| `createdAt` | 貼った時刻（ISO・UTC） |
"""

import gzip
import json
import time
from datetime import datetime, timezone

from _fs import args, db, log, notice, readonly
from _seal import CHUNK, chunks, pack, seal
from _sticky_wait import DAY_MS, by_owner, is_waiting, untouched

#: 1枚の本文の上限。これより長いものは切って `cut: true` を付ける（全文は机で読む）
MAX_TEXT = 1500

#: 口と同じ蓋（`islandApi.ts` の `WAITING_SCAN`）より広めに引く。当たったら止める
SCAN_CAP = 3000

#: 封の中身（gzip 後）の上限。注記は1つの step で10件までで、1件は件数の行に使うので、封は9行（`CHUNK`×9 字）。
#: 封の字は「鍵の base64（RSA 3072 で 512字）」「.」「本文の base64（gzip ＋ openssl の頭と詰め物 32バイト）」。
#: 包みの外側（宛先・件数の欄）のぶんを 200バイト見ておく
PLAIN_BUDGET = (CHUNK * 9 - 520) * 3 // 4 - 200


def row_of(doc_id: str, v: dict, owners: set, now: float) -> dict:
    """封に入れる1行。"""
    text = str(v.get("text") or "")
    pic = v.get("pic") if isinstance(v.get("pic"), dict) else None
    born = v.get("createdAt")
    when = (
        datetime.fromtimestamp(float(born) / 1000, tz=timezone.utc).isoformat()
        if isinstance(born, (int, float)) else ""
    )
    row = {
        "id": doc_id,
        "theme": str(v.get("theme") or ""),
        "text": text[:MAX_TEXT],
        "by": str(v.get("by") or ""),
        "pic": bool(pic),
        "private": v.get("private") is True,
        "createdAt": when,
    }
    if by_owner(v, owners):
        row["owner"] = True
    if isinstance(born, (int, float)) and now - born > DAY_MS:
        row["late"] = True
    if len(text) > MAX_TEXT:
        row["cut"] = True
    if pic and isinstance(pic.get("url"), str):
        row["picUrl"] = pic["url"]
    if isinstance(v.get("link"), str) and v.get("link"):
        row["link"] = v["link"]
    return row


def pick(rows: list, skip: int, budget: int = PLAIN_BUDGET) -> tuple:
    """封に収まるぶんだけ、渡された順に `skip` 枚目から詰める。(詰めた行, 残りがあるか)。

    1枚でも収まらないときは、その1枚の本文を縮めて入れる（**空の封を返して止まらない**）。
    """
    out = []
    for r in rows[skip:]:
        trial = out + [r]
        if len(gzip.compress(json.dumps(trial, ensure_ascii=False).encode())) <= budget:
            out = trial
            continue
        if not out:
            small = dict(r, text=r["text"][:300], cut=True)
            out = [small]
        break
    return out, skip + len(out) < len(rows)


def main() -> None:
    a = args()
    pubkey = str(a.get("pubkey") or "")
    if not pubkey:
        log.error("入力 'pubkey' が要ります（python/sticky_run.py が足します）")
        raise SystemExit(1)
    theme = str(a.get("theme") or "game")
    skip = max(0, int(a.get("skip") or 0))
    client = readonly(db())

    # 誰があやとか。**uid を打ち込まない**（`islandUsers/{uid}.admin` が正本。口の `ownerUid()` と同じ1か所）
    owners = {d.id for d in client.collection("islandUsers").where("admin", "==", True).stream()}
    if not owners:
        log.error("admin の立っている islandUsers が1人もいない。数えずに止めます")
        raise SystemExit(2)

    # 索引を作る権限が無い（#168）ので `where` を組まず、引いてから選り分ける
    docs = list(client.collection("islandNotes").limit(SCAN_CAP + 1).stream())
    if len(docs) > SCAN_CAP:
        log.error("蓋(%d枚)に当たりました。数が小さく出るので止めます", SCAN_CAP)
        raise SystemExit(2)
    now = time.time() * 1000
    rows, others, signs = [], {}, 0
    for d in docs:
        v = d.to_dict() or {}
        if not is_waiting(v, owners):
            # 立て札として数えなかったあやとの付箋。黙って外さず、枚数を言う
            signs += untouched(v)
            continue
        if v["theme"] == theme:
            rows.append((by_owner(v, owners), float(v.get("createdAt") or 0), row_of(d.id, v, owners, now)))
        else:
            others[str(v["theme"])] = others.get(str(v["theme"]), 0) + 1
    # あやとの付箋が先、それぞれ新しい順
    rows.sort(key=lambda x: (not x[0], -x[1]))
    rows = [r for _, _, r in rows]
    got, more = pick(rows, skip)
    mine = sum(1 for r in rows if r.get("owner"))
    late = sum(1 for r in rows if r.get("late"))

    # **件数だけログに出す。** 名前も本文も出さない
    log.info("宛先 %s のまだの付箋 %d 件。%d 枚目から %d 件を封に入れます", theme, len(rows), skip, len(got))
    notice(
        f"宛先 {theme} のまだの付箋 {len(rows)} 件（うちオーナー {mine} 件・1日を越えた {late} 件。"
        f"{skip} 枚目から {len(got)} 件を封に入れた）／ほかの宛先のまだ {sum(others.values())} 件／"
        f"立て札として数えなかったオーナーの付箋 {signs} 件"
    )

    plain = gzip.compress(json.dumps({
        "theme": theme, "total": len(rows), "skip": skip, "rows": got,
        "more": more, "nextSkip": skip + len(got), "others": others,
    }, ensure_ascii=False).encode())
    # **平文はここまで。** 以降、ログにも注記にも暗号文しか出ない
    lines = chunks(pack(seal(plain, pubkey)))
    if len(lines) > 9:
        # 注記は1つの step で10件まで。件数の1行と合わせて10に収まらなければ、足りないまま返さない
        log.error("封が %d 行になりました（9行まで）。PLAIN_BUDGET を見直してください", len(lines))
        raise SystemExit(1)
    for line in lines:
        notice(line)


if __name__ == "__main__":
    main()
