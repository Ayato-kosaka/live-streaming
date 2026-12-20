"""OAuth 審査（#147）の4回目の撮影で、案内鳥のチャンネルに**一時的に**付けて外すものと、撮る前後の確かめ。

    script: oauth_demo_flow
    args:   {"mode": "check"}                 案内鳥の印（tipTest）と、お金の数の写しを読むだけ。1バイトも書かない
            {"mode": "on"}                    案内鳥の uid に custom claim `tipTest: true` を付ける
            {"mode": "off"}                   `tipTest` だけを外す（ほかの claim は残す）
            {"mode": "alertkey", "pubkey": "<SPKI DER の base64>"}
                                              テスト用のアラートの合言葉（`islandFundConfig/tip.testAlertboxId`）を
                                              渡された公開鍵で封をして注記に出す（`_seal.py`）
            {"mode": "chat"}                  案内鳥のチャンネルが配信のチャットに書いた行を読む（BigQuery。読むだけ）

撮影の道具（キャラクター・カード）は `oauth_demo_seed.py`。こちらはそれ以外の、投げ銭と付箋の場面のためのもの。
手元の見張りは `python3 python/admin/oauth_demo_flow_selftest.py`。

## なぜ要るか

12/19 の差し戻しで、Google は「チャンネルの情報が島の機能でどう使われるか」を実際の操作で見せるよう求めた
（キャラクターとの結びつき・付箋・投げ銭の名前）。投げ銭は本番のお金を動かさずに見せたいので、
**決定の記録 0029 の試しの印（`tipTest`）を案内鳥の uid に撮るあいだだけ付ける。** 口（`functions/src/tip.ts`
の `isTipTester`）は、この印が ID トークンにある人の支払い画面だけをテストの鍵で作る。テストの支払いは
台帳・豚・本番のアラートに入らず、`islandSiteTips`（`livemode: false`）とテスト用の合言葉の1枚にだけ書かれる。

## 誰に付けるか

`oauth_demo_seed.find_guide` で案内鳥のチャンネルを1つに決め、そのチャンネルを結んだ `islandUsers` の書類
（書類ID が uid）**全部**に付け外しする。1つも無ければ止める。**入力で uid を受けない**（打ち間違いが
ほかの人に当たらないように）。

## 外すとき

`tipTest` の欄だけを消す。ほかの claim（あれば）はそのまま書き戻す。付けたときに claim が空だった人は空に戻る。

## ログに出すもの

uid・チャンネル ID・合言葉・額は1文字も出さない（`logsafe.mask` の指紋か、同じか違うかだけ）。
案内鳥のハンドルは運営のチャンネルの公開の名前なので、合っているかの真偽だけを出す。
チャットの行は**案内鳥自身の発言だけ**を出す（視聴者さんの行は引かない。`author_channel_id` で絞る）。
"""

import hashlib
import json
import os
import sys

from _fs import args, log, notice

from logsafe import mask  # noqa: E402  `_fs` が道を通してある

#: 付け外しする印（`tools/tip/tip_e2e.mjs` の TIP_TEST_CLAIM と同じ字）
CLAIM = "tipTest"

USERS = "islandUsers"
SITE_TIPS = "islandSiteTips"
TIPS = "islandTips"
FEED = "islandAlertFeed"

PROJECT = os.environ.get("BQ_PROJECT_ID", "live-streaming-d3cac")
DATASET = os.environ.get("BQ_DATASET", "youtube_chat")

#: Identity Toolkit（firebase-admin の setCustomUserClaims が叩くのと同じ口）
IDT = "https://identitytoolkit.googleapis.com/v1/projects/{project}/accounts:{verb}"


class Stop(Exception):
    """付け外しできない。理由を1行で持つ。"""


def fp(v) -> str:
    """値の指紋（同じか違うかだけ分かる）。"""
    return hashlib.sha256(json.dumps(v, sort_keys=True, default=str).encode()).hexdigest()[:8]


def guide_uids(store, cid: str) -> list:
    """案内鳥のチャンネルを結んだログイン（uid）全部。並びは決め打ち。"""
    return sorted(d.id for d in store.collection(USERS).where("channelId", "==", cid).stream())


def with_claim(claims: dict, on: bool) -> dict:
    """claim の辞書に印を足す／外す。**ほかの欄には触らない。**"""
    out = {k: v for k, v in (claims or {}).items() if k != CLAIM}
    if on:
        out[CLAIM] = True
    return out


class Auth:
    """Firebase Authentication の口（REST）。手元の見張りでは偽物に差し替える。"""

    def __init__(self, project: str):
        import google.auth
        from google.auth.transport.requests import AuthorizedSession

        cred, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
        self._s = AuthorizedSession(cred)
        self._p = project

    def _post(self, verb: str, body: dict) -> dict:
        r = self._s.post(IDT.format(project=self._p, verb=verb), json=body, timeout=30)
        if r.status_code != 200:
            # 本文は返さない（uid が入っている）。状態と Google の error の札だけ
            try:
                why = r.json().get("error", {}).get("message", "")
            except ValueError:
                why = ""
            raise Stop(f"accounts:{verb} が {r.status_code} {str(why)[:60]}")
        return r.json()

    def claims(self, uid: str) -> dict:
        """いまの custom claim。無ければ空。"""
        got = self._post("lookup", {"localId": [uid]}).get("users") or []
        if len(got) != 1:
            raise Stop(f"accounts:lookup が {len(got)} 件")
        raw = got[0].get("customAttributes") or "{}"
        v = json.loads(raw)
        return v if isinstance(v, dict) else {}

    def set_claims(self, uid: str, claims: dict) -> None:
        """custom claim を丸ごと書く（firebase-admin と同じく、渡したものが全部になる）。"""
        self._post("update", {"localId": uid, "customAttributes": json.dumps(claims)})


def flip(auth, uids: list, on: bool) -> list:
    """全員に付ける／外す。**書く前に全員の今を読む**（1人でも読めなければ、誰にも書かない）。

    Returns:
        (uid, 前に印があったか, 後に印があるか) の一覧
    """
    if not uids:
        raise Stop("案内鳥のチャンネルを結んだログインが islandUsers に1件もありません")
    now = {u: auth.claims(u) for u in uids}
    out = []
    for u in uids:
        nxt = with_claim(now[u], on)
        if nxt != now[u]:
            auth.set_claims(u, nxt)
        after = auth.claims(u)
        out.append((u, now[u].get(CLAIM) is True, after.get(CLAIM) is True))
    return out


def money(store) -> dict:
    """本番のお金の数の写し（読むだけ）。撮る前と後で比べ、テストの支払いが入っていないことを見る。

    額そのものは出さない。指紋と件数だけ。
    """
    state = (store.collection("island").document("state").get().to_dict() or {})
    box = ((state.get("fund") or {}).get("box") or {})
    tips = [d.to_dict() or {} for d in store.collection(TIPS).stream()]
    admins = [d.to_dict() or {} for d in store.collection(USERS).where("admin", "==", True).stream()]
    keys = [a.get("alertboxId") for a in admins if a.get("alertboxId")]
    conf = (store.collection("islandFundConfig").document("tip").get().to_dict() or {})
    test_key = conf.get("testAlertboxId") or ""

    def seq(k):
        if not k:
            return None
        v = store.collection(FEED).document(k).get().to_dict() or {}
        return int(v.get("seq") or 0)

    live = [d.to_dict() or {} for d in
            store.collection(SITE_TIPS).where("livemode", "==", True).stream()]
    return {
        "box_island_fp": fp(box.get("island")),
        "box_fp": fp(box),
        "tips": len(tips),
        "tips_island": sum(1 for t in tips if t.get("source") == "island"),
        "live_site_tips": len(live),
        "live_feed_seq": seq(keys[0]) if len(keys) == 1 else f"keys={len(keys)}",
        "test_feed_seq": seq(test_key),
        "test_key_set": bool(test_key) and test_key not in keys,
    }


def guide_tips(store, uids: list, handle: str) -> dict:
    """案内鳥の uid の、島の投げ銭（テストも本番も）。**額と時刻と名前の真偽だけ。**"""
    rows = []
    for u in uids:
        rows += [d.to_dict() or {} for d in store.collection(SITE_TIPS).where("uid", "==", u).stream()]
    rows.sort(key=lambda r: str(r.get("createdAt") or ""))
    last = rows[-1] if rows else {}
    return {
        "n": len(rows),
        "n_live": sum(1 for r in rows if r.get("livemode") is True),
        "last_livemode": last.get("livemode") if rows else None,
        "last_yen": last.get("amount") if rows else None,
        "last_at": last.get("createdAt") if rows else None,
        "last_name_is_handle": (last.get("displayNameSnapshot") == handle) if rows else None,
    }


def chat_sql() -> str:
    """案内鳥のチャンネルの発言だけ（`author_channel_id` で絞る）。配信の頭からの秒を添える。"""
    return f"""
    SELECT m.video_id AS v,
           FORMAT_TIMESTAMP('%Y-%m-%dT%H:%M:%SZ', m.published_at) AS ts,
           TIMESTAMP_DIFF(m.published_at, ANY_VALUE(s.actual_start_time), SECOND) AS off,
           ANY_VALUE(m.message_text) AS t
    FROM `{PROJECT}.{DATASET}.chat_messages` m
    LEFT JOIN `{PROJECT}.{DATASET}.videos` s ON s.video_id = m.video_id
    WHERE m.author_channel_id = @cid
    GROUP BY m.video_id, m.published_at
    ORDER BY m.published_at
    LIMIT 20
    """


def chat(cid: str) -> list:
    """案内鳥の発言を引く（BigQuery。読むだけ）。"""
    from google.cloud import bigquery

    bq = bigquery.Client(project=PROJECT)
    cfg = bigquery.QueryJobConfig(
        query_parameters=[bigquery.ScalarQueryParameter("cid", "STRING", cid)])
    return [dict(r) for r in bq.query(chat_sql(), job_config=cfg).result()]


def main() -> int:
    a = args()
    mode = a.get("mode")
    if mode not in ("check", "on", "off", "alertkey", "chat"):
        log.error('入力は {"mode": "check" | "on" | "off" | "alertkey" | "chat"} です')
        return 1

    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import oauth_demo_seed as seed
    from _fs import db, readonly

    client = db()
    # 書くのは Auth だけ。Firestore はどのモードでも読むだけ
    store = readonly(client)
    try:
        guide = seed.find_guide(store, *seed._youtube())
    except seed.Stop as e:
        notice(f"{mode}: 止めた（案内鳥のチャンネルを引けない: {e}）")
        log.error("案内鳥のチャンネルを引けません: %s", e)
        return 1
    cid = guide["channelId"]
    uids = guide_uids(store, cid)
    notice(f"{mode}: 案内鳥のチャンネル {mask(cid)}（{guide['via']}）・結んだログイン {len(uids)} 件 "
           f"{[mask(u) for u in uids]}")

    if mode == "chat":
        rows = chat(cid)
        notice(f"chat: 案内鳥の発言 {len(rows)} 行")
        for r in rows:
            # 案内鳥自身の発言と、公開の動画 ID・時刻だけ
            notice(f"chat: video={r.get('v')} at={r.get('ts')} offset_s={r.get('off')} text={r.get('t')}")
        return 0

    if mode == "alertkey":
        from _seal import chunks, pack, seal

        pub = a.get("pubkey") or ""
        if not pub:
            log.error("pubkey が要ります")
            return 1
        conf = store.collection("islandFundConfig").document("tip").get().to_dict() or {}
        key = conf.get("testAlertboxId") or ""
        admins = [d.to_dict() or {} for d in store.collection(USERS).where("admin", "==", True).stream()]
        if not key or key in [x.get("alertboxId") for x in admins]:
            notice("alertkey: テスト用の合言葉が無いか、本番と同じ。封をしない")
            return 1
        for line in chunks(pack(seal(key.encode(), pub))):
            notice(line)
        notice(f"alertkey: 封をした（合言葉の指紋 {fp(key)}）")
        return 0

    if mode in ("on", "off"):
        try:
            got = flip(Auth(PROJECT), uids, mode == "on")
        except Stop as e:
            notice(f"{mode}: 止めた（{e}）")
            log.error("%s", e)
            return 1
        for u, before, after in got:
            notice(f"{mode}: {mask(u)} の {CLAIM}: {before} → {after}")
        want = mode == "on"
        return 0 if all(after is want for _, _, after in got) else 1

    # check
    try:
        auth = Auth(PROJECT)
        for u in uids:
            notice(f"check: {mask(u)} の {CLAIM}: {auth.claims(u).get(CLAIM) is True}")
    except Stop as e:
        notice(f"check: claim を読めない（{e}）")
    m = money(store)
    notice("check: お金 " + " ".join(f"{k}={v}" for k, v in m.items()))
    g = guide_tips(store, uids, seed.GUIDE_HANDLE)
    notice("check: 案内鳥の島の投げ銭 " + " ".join(f"{k}={v}" for k, v in g.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
