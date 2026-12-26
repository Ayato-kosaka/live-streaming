"""チャンネルID → キャラクターの絵の id。**名簿（Firestore の `islandCharacter`）から引く。読むだけ。**

焼き込み（`site/content/residents.ts`）はチャンネルIDを持たない（決定の記録 0149）。BigQuery の行を
絵に結ぶ焼く道具（`build_kitchen_talk.py`・`build_monthly.py`・`admin/chatter_voices.py`）は、全部ここを通す。
**写しの表を作らない。** 引いた対応は、ファイルにもログにも書かない（ここは何も印字しない）。

結ぶのは `channelId` だけ。名乗りでは結ばない。
"""

PROJECT = "live-streaming-d3cac"
CHARACTERS = "islandCharacter"
#: 読む上限（`build_residents.py` の `MAX_CHARACTERS` と同じ）
MAX_CHARACTERS = 500


def icons_by_channel(client=None) -> dict:
    """`{チャンネルID: 絵の id}`。**同じ `channelId` が2人に付いていたら、どちらにも結ばない。**

    Args:
        client: Firestore クライアント（見張りが偽物を渡す）

    Raises:
        RuntimeError: 1人も引けない（空の対応で焼くと、住人が黙って消える）
    """
    if client is None:
        from google.cloud import firestore  # noqa: PLC0415 引くときだけ要る

        client = firestore.Client(project=PROJECT)
    owners: dict = {}
    for d in client.collection(CHARACTERS).limit(MAX_CHARACTERS).get():
        cid = str((d.to_dict() or {}).get("channelId") or "").strip()
        if cid:
            owners.setdefault(cid, []).append(d.id)
    out = {cid: ids[0] for cid, ids in owners.items() if len(ids) == 1}
    if not out:
        raise RuntimeError(f"名簿（{CHARACTERS}）から、チャンネルと絵の対応が1つも引けなかった")
    return out
