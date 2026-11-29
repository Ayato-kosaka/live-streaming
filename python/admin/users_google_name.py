"""島に出す名前の候補から外した **Google アカウントの表示名**を、本番の書類から抜く。

決定の記録 0030。2026-11-29 まで、`islandUsers/{uid}.name` は
「ハンドル > チャンネル名 > **Google の表示名**」の順で決まっていて、
チャンネルを結んでいない人には Google の表示名がそのまま入った。
ログインしたまま付箋を貼ると、同じ名前が書き手（`islandNotes.by`）として
公開の掲示板に出た。表示名は本名のことが多いのに、本人は「島の名前」の
つもりでそこに書いていない。

口（`functions/src/youtubeOwner.ts` の `islandName`）はもう、チャンネルの無い
書類の `name` を読まない。**読まなくなっただけで、書類には残っている。**
持っているだけで責任が増える（`ip_purge.py` と同じ考え）ので、抜く。

## 何を直すか

| 入れ物 | どれを | どう |
| --- | --- | --- |
| `islandUsers` | チャンネルを結んでいないのに `name` が在る | `name` を消す。**チャンネルの無い人にはハンドルもチャンネル名も入らない**ので、これは必ず Google の表示名の残り |
| `islandUsers` | チャンネルとハンドルが在り、`name` がハンドルと違う | `name` をハンドルにする（`POST /me` が書く形） |
| `islandUsers` | チャンネルは在るがハンドルが無く、`name` が `islandChannels` の名前とも違う | **数えるだけ**。確かめられない（チャンネル名かもしれない）。`{"drop_unsure": true}` のときだけ消す |
| `islandNotes` | ログインして貼った付箋（`uid` が在る）で、`by` がいまの島の名前と違う | `by` をいまの島の名前にする（無ければ「名無しさん」。いまの口が新しく貼る付箋に付けるのと同じ） |

**Firebase Auth の記録は読まない。** 「これは Google の表示名か」を Auth と
突き合わせれば確かに分かるが、それは表示名を読みに行くことで、この道具が
新しい読み口になる（`python/google_account_selftest.py` が止める）。
決め手は**書類の形**（チャンネルが在るか・ハンドルと同じか）だけにしてある。

付箋の `by` は、チャンネルを結んだ人でも「前のハンドル」と「チャンネルを結ぶ前に
貼った Google の表示名」を見分けられない。**どちらも、いまの島の名前で書き直す**
（`notes_theme.py` と同じ決め。同じ人の付箋が貼った時期で違う名前にならない）。
いまの島の名前は YouTube から来たものだけなので、書き直して漏れることは無い。

## 使いかた

ワークフロー「管理スクリプトを実行」から:

    script: users_google_name
    args:   {}                                … 数えるだけ（既定。1バイトも書かない）
    args:   {"apply": true}                   … 直す。直したあと数え直して、残り 0 を確かめる
    args:   {"apply": true, "drop_unsure": true}  … 確かめられない名前も消す

**回すのは運営（Claude Code）が数を見てから。** PR では回さない。

## 出すのは件数だけ

このリポジトリは公開で、Actions のログも誰でも読める。名前も uid も
書類IDも1文字も出さない。引くときも `select()` で要る欄だけにする。
出したものを実際に数えて確かめてあるのが `users_google_name_selftest.py`。
"""

from _fs import args, db, log

USERS = "islandUsers"
NOTES = "islandNotes"
CHANNELS = "islandChannels"

# 名前の無い人に付く名前。`islandApi.ts` の `whoIs` と同じ字
NO_NAME = "名無しさん"

# 1回のまとめ書きで触る数。Firestore の上限は 500
BATCH = 400


def delete_mark():
    """欄そのものを消す印（`firestore.DELETE_FIELD`）。

    確かめ（`users_google_name_selftest.py`）がここを偽物に差し替えるので、
    google-cloud-firestore が入っていない箱でも振る舞いを再現できる。
    """
    from google.cloud import firestore

    return firestore.DELETE_FIELD


def _s(v) -> str:
    return v.strip() if isinstance(v, str) else ""


def island_name(v: dict) -> str:
    """島に出す名前。**`functions/src/youtubeOwner.ts` の `islandName` と同じ決め。**

    ハンドル > （チャンネルが在るときだけ）`name`。Google の表示名は候補に無い。
    """
    if _s(v.get("handle")):
        return _s(v.get("handle"))
    if not _s(v.get("channelId")):
        return ""
    return _s(v.get("name"))


def classify(client, users: dict) -> dict:
    """`islandUsers` の1件ずつに、直し方を決める。

    Returns:
        `{uid: ("drop" | "handle" | "unsure" | "keep" | "none", 直したあとの書類)}`
    """
    out = {}
    for uid, v in users.items():
        name = _s(v.get("name"))
        handle = _s(v.get("handle"))
        cid = _s(v.get("channelId"))
        if not name:
            out[uid] = ("none", v)
        elif not cid:
            # チャンネルの無い人の名前は、Google の表示名の残りしかありえない
            out[uid] = ("drop", {k: x for k, x in v.items() if k != "name"})
        elif handle:
            out[uid] = ("keep", v) if name == handle else (
                "handle", {**v, "name": handle})
        else:
            ch = client.collection(CHANNELS).document(cid).get()
            known = _s((ch.to_dict() or {}).get("name")) if ch.exists else ""
            out[uid] = ("keep", v) if name == known else ("unsure", v)
    return out


def read_users(client) -> dict:
    """要る3欄だけ引く。**ほかの欄は手元へ持ってこない。**"""
    return {d.id: d.to_dict() or {}
            for d in client.collection(USERS)
            .select(["handle", "name", "channelId"]).stream()}


def read_notes(client) -> list:
    """ログインして貼った付箋の `uid` と `by` だけ。本文は読まない。"""
    out = []
    for d in client.collection(NOTES).select(["uid", "by"]).stream():
        v = d.to_dict() or {}
        if _s(v.get("uid")):
            out.append((d.reference, _s(v.get("uid")), _s(v.get("by"))))
    return out


def tally(client, drop_unsure: bool) -> tuple:
    """数える。**出すのは件数だけ。**

    Returns:
        （人ごとの決め、付箋の直す先の一覧、数え）
    """
    users = read_users(client)
    plan = classify(client, users)
    if drop_unsure:
        plan = {u: (("drop", {k: x for k, x in v.items() if k != "name"})
                    if k == "unsure" else (k, v))
                for u, (k, v) in plan.items()}
    notes = read_notes(client)
    fix_notes = []
    orphans = 0
    for ref, uid, by in notes:
        if uid not in plan:
            orphans += 1
            continue
        want = island_name(plan[uid][1]) or NO_NAME
        if by != want:
            fix_notes.append((ref, want))
    n = {k: sum(1 for x, _ in plan.values() if x == k)
         for k in ("drop", "handle", "unsure", "keep", "none")}
    n.update({"users": len(users), "notes": len(notes),
              "fix_notes": len(fix_notes), "orphans": orphans})
    return plan, fix_notes, n


def report(head: str, n: dict) -> None:
    """数えを出す。名前・uid・書類IDは出さない。"""
    log.info("%s islandUsers 全部 %d 人 / 名前なし %d / そのまま %d", head,
             n["users"], n["none"], n["keep"])
    log.info("%s   チャンネルが無いのに名前がある（Google の表示名の残り）: %d 人",
             head, n["drop"])
    log.info("%s   ハンドルと違う名前（ハンドルに直す）: %d 人", head, n["handle"])
    log.info("%s   確かめられない名前（チャンネル名かもしれない）: %d 人", head,
             n["unsure"])
    log.info("%s islandNotes ログインして貼った付箋 %d 枚 / いまの島の名前と違う %d 枚 /"
             " 書き手の書類が無い %d 枚", head, n["notes"], n["fix_notes"],
             n["orphans"])


def write(client, items: list) -> None:
    """まとめ書き。`update` なので、渡した欄のほかは読みも書きもしない。"""
    for i in range(0, len(items), BATCH):
        batch = client.batch()
        for ref, patch in items[i:i + BATCH]:
            batch.update(ref, patch)
        batch.commit()


def run(client, apply: bool, drop_unsure: bool, mark) -> dict:
    """空回しと本番を1本にしたもの。**既定は1バイトも書かない。**

    Returns:
        直す前の数え
    """
    plan, fix_notes, before = tally(client, drop_unsure)
    report("いま", before)
    todo = before["drop"] + before["handle"] + before["fix_notes"]
    if not todo:
        log.info("直すものはありません")
        return before
    if not apply:
        log.info('dry-run。直すには {"apply": true} を渡す（人 %d / 付箋 %d）',
                 before["drop"] + before["handle"], before["fix_notes"])
        return before

    users = []
    for uid, (k, v) in plan.items():
        ref = client.collection(USERS).document(uid)
        if k == "drop":
            users.append((ref, {"name": mark}))
        elif k == "handle":
            users.append((ref, {"name": v["name"]}))
    write(client, users)
    write(client, [(ref, {"by": want}) for ref, want in fix_notes])

    # **「直したつもり」を作らない。** 同じ実行の中でもう一度数える
    _, left, after = tally(client, drop_unsure)
    report("あと", after)
    rest = after["drop"] + after["handle"] + after["fix_notes"]
    if rest or after["users"] != before["users"] or after["notes"] != before["notes"]:
        log.error("**直しきれていません**（残り %d 件 / 人 %d→%d / 付箋 %d→%d）", rest,
                  before["users"], after["users"], before["notes"], after["notes"])
        raise SystemExit(1)
    log.info("人 %d・付箋 %d を直しました。残り 0 件", len(users), len(fix_notes))
    return before


def main() -> None:
    """エントリポイント。**既定は dry-run。**"""
    a = args()
    apply = bool(a.get("apply", False))
    drop_unsure = bool(a.get("drop_unsure", False))
    client = db()
    run(client, apply, drop_unsure, delete_mark() if apply else None)


if __name__ == "__main__":
    main()
