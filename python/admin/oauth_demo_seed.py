"""撮影用の島の記録を、案内鳥のチャンネルに**一時的に**置き、撮ったら**それだけ**を消す（#147）。

    script: oauth_demo_seed
    args:   {"mode": "plan"}     置くもの・消すものの一覧を出すだけ。1バイトも書かない
            {"mode": "apply"}    キャラクター1体とカード3枚を置く
            {"mode": "check"}    置いたものの有無と、`/me` が読む形に合っているかを見る
            {"mode": "remove"}   印の付いた書類と、専用の道の絵だけを消す

手元の見張りは `python3 python/admin/oauth_demo_seed_selftest.py`。

## なぜ要るか

Google の OAuth 審査（#147）で、YouTube の読み取り許可のデモ動画が2回差し戻された。
撮ったのは運営のブランドアカウント「あやと島案内鳥」で、このチャンネルには島の記録が
無いので、`/me` のキャラクターとカードが空のまま映った。チャンネル ID で結ばれた機能が
**実際に動いている画面**を見せるために、撮るあいだだけ記録を置く。

## `/me` がどこから読んでいるか（コードで確かめたもの）

| 出るところ | 読む道 | 読み元 |
| --- | --- | --- |
| 立ち位置の絵（`MeHero`） | `GET /me/wardrobe`（`functions/src/wardrobe.ts`） | Firestore `islandCharacter`（`channelId` で1人）と、その下の `wardrobe`。**棚が2枚以上のときだけ**棚の絵を出す（`canPick`） |
| 〃（棚が1枚以下のとき） | `RESIDENTS`（`site/content/residents.ts`） | **焼き込み。** 焼き直しとデプロイが要るので、この道は使わない |
| カード（`MyStuff`） | `GET /cards/mine`（`functions/src/cards.ts`） | Firestore `islandCards`（`channelId` で絞る）・`islandStreamEventImage`・`islandCharacter`（絵の引き当て。5分の控え） |
| カードに乗る絵 | `/island-api/characters/{id}/plain-128.webp` | Cloud Storage `island/characters/{id}/`（書類は読まない） |
| 誰か | `islandUsers/{uid}.channelId` | **触らない。** 2026-12-12 のログインで結ばれているものを使う |

だから**焼き込みもデプロイも要らない。** 棚を2枚にするのは、1枚だと立ち位置の絵が
焼き込みの道へ落ちて出ないから。

## 置くもの（書類の ID は全部決め打ち・全部に `demo: "oauth147"`）

- `islandCharacter/oauth147-guide-demo` — `channelId` は案内鳥。**`images` を持たせない。**
  公開の図鑑（`/friends`）は `images.plain.sizes.128` の無い人を出さないので、そこに並ばない
- `islandCharacter/oauth147-guide-demo/wardrobe/oauth147demoA`・`…/oauth147demoB` — 棚の2枚
- `islandCards/oauth147demo1__oauth147guide` ほか2枚 — 写真は `islandStreamEventImage` の
  `role: "card"` から、新しい日を3日ぶん1枚ずつ。ID にチャンネル ID を入れないので、
  毎晩のカード作り（`python/island_cards.py` の `<画像>__<チャンネル>`）とは重ならない
- Cloud Storage は `island/characters/oauth147-guide-demo/` と
  `island/wardrobe/oauth147-guide-demo/` の下だけ。どちらもこの書類ID専用の道

## 絵の置き方（本番は Functions の口に頼む）

Actions のサービスアカウントには、Firebase Storage の置き場への権限が無い（2026-12-20 の
apply が `storage.objects.create` で 403、check が `storage.objects.list` で 403）。島の絵を
Storage に書くのは Functions だけ、という今の分けかたを崩さないために、本番の apply / remove は
**あやとだけが叩ける口**に頼む（`ApiArt`。札は `_owner.owner_token`。カードの一括取り込みと同じ道）。

- 置く: 先に印つきの書類を作ってから `POST /characters/oauth147-guide-demo` に絵を2枚送る。
  いま着ている1枚（A）を `plain`、もう1枚（B）を `scene` として、どちらも
  `island/characters/oauth147-guide-demo/` の下に置かれる（カードの絵の口は `plain` を引く）。
  口が書類に書いた `images` を棚の2枚に写してから、書類を印つきの中身で**上書きし直す**
  （`images` と、口が足す呼び名・鍵の欄を残さない）
- 消す: 書類がこちらのもの（か、もう無い）ときだけ `DELETE /characters/oauth147-guide-demo`。
  口が上の2つの道の下と棚の書類とキャラクターの書類を消す

自己テストの偽の置き場（`bucket`）を渡したときは、前のとおり Storage に直に置く。

絵はリポジトリの案内鳥（`site/public/tip/bird-receive.webp`・`bird-deliver.webp`。
`/tip` で案内鳥が出てくる絵）を png に焼いて置く。

## 消すもの

印の付いた書類だけ。**決め打ちの ID でも、印が無ければ消さない。** Storage は上の2つの
道の下だけで、キャラクターの書類が印なしで在るときは道にも触らない。

## 公開の面に出るもの（置いているあいだ）

- 公開のカードの壁（`/cards`）に3枚出る。`GET /cards` は全員ぶんを返す口で、絞る欄が無い
- 公開の図鑑（`/friends`）には出ない（上の `images`）。ただし撮影中に**着せ替えを押すと**
  口が `images` を書くので出るようになる。押さない
- **焼き直し（`rebake.yml`）が走ると、図鑑の焼き込みに入って本番に出る。** 置くのは焼き直しの
  あいだを避け、次の取り込みが走る前に消す

## ログに出すもの

チャンネル ID とハンドルは1文字も出さない（`logsafe.mask` の指紋だけ）。決め打ちの ID・件数・
日付・写真の書類 ID（公開の `/cards` が `photoId` として返している字）だけを出す。
"""

import io
import json
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

from _fs import args, log, notice

from config import BQ_PROJECT_ID  # noqa: E402  `_fs` が道を通してある
from logsafe import mask  # noqa: E402

#: 印。**消すときに見るのはこれだけ**
MARK_KEY = "demo"
MARK = "oauth147"

#: キャラクターの書類ID（`functions/src/islandCharacter.ts` の CHARACTER_ID の形）
CHAR_ID = "oauth147-guide-demo"

#: 棚の2枚。id は `wardrobe.ts` の OUTFIT_ID（英数字8〜40字）の形。
#: 古い順に並ぶので、`addedAt` で A を先に置く
OUTFITS = (
    {"id": "oauth147demoA", "name": "はじめの絵", "src": "bird-receive.webp",
     "addedAt": "2026-12-14T00:00:00.000Z"},
    {"id": "oauth147demoB", "name": "おとどけ", "src": "bird-deliver.webp",
     "addedAt": "2026-12-14T00:00:01.000Z"},
)
#: いま着ている1枚（立ち位置の絵とカードの絵）
WORN = OUTFITS[0]["id"]

#: カードの書類ID。`cards.ts` の置き方を動かす口の形（`…__…`）に合わせてある
CARD_IDS = (
    "oauth147demo1__oauth147guide",
    "oauth147demo2__oauth147guide",
    "oauth147demo3__oauth147guide",
)

#: この書類ID専用の、Storage の道
CHAR_DIR = f"island/characters/{CHAR_ID}/"
WARDROBE_DIR = f"island/wardrobe/{CHAR_ID}/"
PREFIXES = (CHAR_DIR, WARDROBE_DIR)

#: 焼く幅。元（278px・299px）より大きい幅は焼かない（引き伸ばさない）
WIDTHS = (128, 256)

#: 案内鳥。`islandUsers.handle` は `@` 付きで入る（`POST /me`）
GUIDE_HANDLE = "@ayatojima-guide"
#: YouTube のチャンネルの名前（`guide_token.py` の GUIDE と同じ）
GUIDE_NAME = "あやと島案内鳥"
#: 撮影のために案内鳥でログインした日（日本時間）。ここから後に来た人だけ YouTube に訊く
LOGIN_DAY = "2026-12-12"

#: キャラクターの絵の元
ART_DIR = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "..", "..", "site", "public", "tip")

BUCKET = f"{BQ_PROJECT_ID}.firebasestorage.app"
API = "https://live-streaming-d3cac.web.app/island-api"

USERS = "islandUsers"
CHARACTERS = "islandCharacter"
CARDS = "islandCards"
IMAGES = "islandStreamEventImage"

JST = timezone(timedelta(hours=9))


class Stop(Exception):
    """置けない・消せない。理由を1行で持つ。"""


def marked(v) -> bool:
    """印が付いているか。

    Args:
        v: 書類の中身（無ければ None）

    Returns:
        `demo: "oauth147"` が入っていれば True
    """
    return isinstance(v, dict) and v.get(MARK_KEY) == MARK


def jst_day(ms) -> str:
    """ミリ秒を日本時間の日付にする。読めなければ空。"""
    try:
        return datetime.fromtimestamp(int(ms) / 1000, JST).strftime("%Y-%m-%d")
    except (TypeError, ValueError, OverflowError, OSError):
        return ""


def _docs(query) -> list:
    """問い合わせの結果を `(id, 中身)` の一覧にする。"""
    return [(d.id, d.to_dict() or {}) for d in query.stream()]


def find_guide(store, ask=None, titles=None) -> dict:
    """案内鳥のチャンネルを引く。**入力には書かせない。**

    上から順に、当たったところで止める。どの道も**1つに決まらなければ止める。**

    1. `islandUsers` の `handle` / `name` / `nickname`（ログインのときに YouTube へ
       `mine=true` で確かめた値から入る）
    2. `islandUsers` のうち 2026-12-12 以降に来た人のチャンネルを YouTube に訊き、
       名前が「あやと島案内鳥」ちょうどのもの（`guide_token.py` と同じ決め）
    3. YouTube の `channels.list(forHandle)`

    Args:
        store: Firestore（読むだけで足りる）
        ask: ハンドル → チャンネルIDの集合 を返す関数。None なら訊かない
        titles: チャンネルIDの一覧 → {ID: 名前} を返す関数。None なら訊かない

    Returns:
        `channelId`・引いた道・結んでいるログインの数・最後に来た日・島に名前か顔を出しているか

    Raises:
        Stop: 1つに決まらない
    """
    users_col = store.collection(USERS)
    hits = (_docs(users_col.where("handle", "==", GUIDE_HANDLE))
            + _docs(users_col.where("name", "==", GUIDE_HANDLE))
            + _docs(users_col.where("name", "==", GUIDE_NAME))
            + _docs(users_col.where("nickname", "==", GUIDE_NAME)))
    cids = {v.get("channelId") for _, v in hits if v.get("channelId")}
    via = "islandUsers の名乗り"
    recent = [v for _, v in _docs(users_col)
              if jst_day(v.get("lastSeenAt")) >= LOGIN_DAY]
    linked = sorted({v.get("channelId") for v in recent if v.get("channelId")})
    if not cids and titles is not None and linked:
        got = titles(linked)
        cids = {c for c, t in got.items() if t == GUIDE_NAME}
        via = f"{LOGIN_DAY} 以降のログインを YouTube の名前で"
    if not cids and ask is not None:
        cids = set(ask(GUIDE_HANDLE))
        via = "YouTube のハンドル"
    if len(cids) != 1:
        raise Stop(f"{len(cids)} つに当たりました（{via}。{LOGIN_DAY} 以降のログイン "
                   f"{len(recent)} 件・うちチャンネルを結んだもの {len(linked)} 件）。決めません")
    cid = next(iter(cids))
    users = _docs(users_col.where("channelId", "==", cid))
    seen = sorted(jst_day(v.get("lastSeenAt")) for _, v in users if v.get("lastSeenAt"))
    first = sorted(jst_day(v.get("firstSeenAt")) for _, v in users if v.get("firstSeenAt"))
    return {
        "channelId": cid,
        "via": via,
        "users": len(users),
        "firstSeen": first[0] if first else "",
        "lastSeen": seen[-1] if seen else "",
        "shown": any(v.get("showName") or v.get("showPhoto") for _, v in users),
    }


def pick_images(store) -> list:
    """カードにする写真を3枚選ぶ。**新しい日から、1日1枚ずつ。**

    毎晩のカード作り（`python/island_cards.py`）と同じく、`role` が空なら `card`、
    `url` の無いものは使わない。日付は写真の `day`（カードの軸）。

    Returns:
        `{"id", "day", "at", "streamEventId"}` の一覧（新しい順）

    Raises:
        Stop: 3日ぶん無い
    """
    rows = []
    for d in store.collection(IMAGES).stream():
        v = d.to_dict() or {}
        if (v.get("role") or "card") != "card" or not v.get("url"):
            continue
        day = v.get("day")
        if not isinstance(day, str) or len(day) != 10:
            continue
        rows.append({"id": d.id, "day": day, "at": int(v.get("at") or 0),
                     "streamEventId": v.get("streamEventId") or ""})
    rows.sort(key=lambda r: (r["day"], r["at"], r["id"]), reverse=True)
    out, days = [], set()
    for r in rows:
        if r["day"] in days:
            continue
        days.add(r["day"])
        out.append(r)
        if len(out) == len(CARD_IDS):
            return out
    raise Stop(f"カードの写真が {len(out)} 日ぶんしかありません（{len(CARD_IDS)} 日要る）")


def storage_url(path: str, token: str) -> str:
    """Storage の1ファイルを合言葉つきで開ける URL（`islandCharacter.ts` の `storageUrl`）。"""
    return ("https://firebasestorage.googleapis.com/v0/b/"
            f"{BUCKET}/o/{quote(path, safe='')}?alt=media&token={token}")


def render(src: str) -> dict:
    """案内鳥の絵を、置く形（png・幅ごと）に焼く。

    Args:
        src: 元の絵のファイル名（`site/public/tip/` の中）

    Returns:
        置き場の名前の後ろ（`plain-128.png` ほか）→ (中身, 幅, 高さ)
    """
    from PIL import Image

    with Image.open(os.path.join(ART_DIR, src)) as im:
        im = im.convert("RGBA")
        w0, h0 = im.size
        out = {}

        def put(name, pic):
            buf = io.BytesIO()
            pic.save(buf, format="PNG", optimize=True)
            out[name] = (buf.getvalue(), pic.size[0], pic.size[1])

        put("plain-full.png", im)
        for w in WIDTHS:
            if w < w0:
                put(f"plain-{w}.png", im.resize((w, round(h0 * w / w0)), Image.LANCZOS))
    return out


def upload(bucket, path: str, data: bytes) -> str:
    """1ファイル置いて、合言葉つきの URL を返す。置いたものにも印を付ける。"""
    token = str(uuid.uuid4())
    blob = bucket.blob(path)
    blob.metadata = {"firebaseStorageDownloadTokens": token, MARK_KEY: MARK}
    blob.upload_from_string(data, content_type="image/png")
    return storage_url(path, token)


def place_art(bucket, src: str, dirs: list) -> dict:
    """1枚ぶんの絵を、渡された道ぜんぶに置く。

    Returns:
        最初の道に置いたものの、書類に書く形（`saveRole` が返すのと同じ欄）
    """
    files = render(src)
    pic = None
    for d in dirs:
        urls = {name: upload(bucket, d + name, data) for name, (data, _, _) in files.items()}
        if pic is None:
            full, w, h = files["plain-full.png"]
            pic = {
                "url": urls["plain-full.png"],
                "bytes": len(full),
                "sizes": {str(x): urls[f"plain-{x}.png"] for x in WIDTHS
                          if f"plain-{x}.png" in urls},
                "w": w,
                "h": h,
            }
    return pic


class ApiArt:
    """絵を Functions の口に置いてもらう（あやとだけの `POST`・`DELETE /characters/{id}`）。

    Actions のサービスアカウントは Storage に直に書けない（上の「絵の置き方」）。
    札（ID トークン）は使うときに1回だけ取る。**札も uid もログに出さない**（`_owner`）。
    """

    def __init__(self, client, call=None, token=None):
        self._client = client
        self._call = call
        self._token = token

    def _req(self, method: str, path: str, body: dict | None = None) -> dict:
        if self._call is None:
            from _owner import call  # noqa: E402  道は `_fs` が通してある

            self._call = call
        if self._token is None:
            from _owner import owner_token  # noqa: E402

            self._token = owner_token(self._client)
        return self._call(method, path, self._token, body)

    def place(self, char_ref) -> dict:
        """棚の2枚の絵を置いて、棚の書類に書く形（`saveRole` が返す欄）を返す。

        **書類が先に在ること**（口は呼び名も名前も無い新しい書類を断る）。
        """
        import base64

        body = {}
        for o, role in zip(OUTFITS, ("plain", "scene")):
            files = render(o["src"])
            full, w, h = files["plain-full.png"]
            body[role] = {
                "full": base64.b64encode(full).decode("ascii"),
                "sizes": {str(x): base64.b64encode(files[f"plain-{x}.png"][0]).decode("ascii")
                          for x in WIDTHS if f"plain-{x}.png" in files},
                "w": w,
                "h": h,
            }
        self._req("POST", f"/characters/{CHAR_ID}", body)
        imgs = (char_ref.get().to_dict() or {}).get("images") or {}
        pics = {OUTFITS[0]["id"]: imgs.get("plain"), OUTFITS[1]["id"]: imgs.get("scene")}
        if not all(isinstance(v, dict) and v.get("url") for v in pics.values()):
            raise Stop("口が絵を置かなかった（書類に images.plain / images.scene が無い）")
        return pics

    def clear(self) -> int:
        """この書類ID専用の2つの道の下・棚・書類を、口に消してもらう。消した道の数（口は数を返さない）。"""
        self._req("DELETE", f"/characters/{CHAR_ID}")
        return len(PREFIXES)


def card_doc(cid: str, im: dict, now_ms: int) -> dict:
    """カード1枚の中身。欄は毎晩のカード作りと同じ（置き方は書かず、口の既定に任せる）。"""
    return {
        "channelId": cid,
        "streamEventImageId": im["id"],
        "streamEventId": im["streamEventId"],
        "day": im["day"],
        "earnedAt": im["at"] or now_ms,
        # 名乗りは持たせない。**名前で引ける道を作らない**（絵は channelId で引ける）
        "nameSnapshot": None,
        "createdAt": now_ms,
        "updatedAt": now_ms,
        MARK_KEY: MARK,
    }


def char_doc(cid: str, now_iso: str) -> dict:
    """キャラクターの中身。**`images` も名前も持たせない**（公開の図鑑と名前の引き当てに出さない）。"""
    return {
        "channelId": cid,
        "emoji": "🐦",
        "wearing": {"outfit": WORN, "at": now_iso, "by": "oauth_demo_seed"},
        "createdBy": "oauth_demo_seed",
        "updatedAt": now_iso,
        "note": "OAuth 審査の撮影用（#147）。撮ったら oauth_demo_seed の remove で消す",
        MARK_KEY: MARK,
    }


def outfit_doc(o: dict, pic: dict) -> dict:
    """棚の1枚の中身（`wardrobe.ts` の `keepCurrent` と同じ欄）。"""
    return {
        "slot": "outfit",
        "name": o["name"],
        "images": {"plain": pic},
        "addedAt": o["addedAt"],
        "addedBy": "oauth_demo_seed",
        MARK_KEY: MARK,
    }


def doc_paths() -> list:
    """置く書類の道ぜんぶ（決め打ち）。"""
    return ([f"{CHARACTERS}/{CHAR_ID}"]
            + [f"{CHARACTERS}/{CHAR_ID}/wardrobe/{o['id']}" for o in OUTFITS]
            + [f"{CARDS}/{c}" for c in CARD_IDS])


def blob_paths() -> list:
    """apply が置く Storage の名前ぜんぶ（決め打ち）。"""
    names = ["plain-full.png"] + [f"plain-{w}.png" for w in WIDTHS]
    out = [CHAR_DIR + n for n in names]
    for o in OUTFITS:
        out += [f"{WARDROBE_DIR}{o['id']}/{n}" for n in names]
    return out


def _ref(store, path: str):
    """`a/b/c/d` の形の道から書類を指す。"""
    parts = path.split("/")
    ref = store.collection(parts[0]).document(parts[1])
    for i in range(2, len(parts), 2):
        ref = ref.collection(parts[i]).document(parts[i + 1])
    return ref


def blockers(store, guide: dict) -> list:
    """置く前に止める理由。**ほかの書類を書き換えることになるなら、置かない。**"""
    why = []
    for p in doc_paths():
        snap = _ref(store, p).get()
        if snap.exists and not marked(snap.to_dict()):
            why.append(f"{p} が印なしで在ります（上書きしない）")
    if guide["users"] < 1:
        why.append("案内鳥のチャンネルを結んだログインが islandUsers に無い（/me に出ない）")
    others = [i for i, _ in _docs(store.collection(CHARACTERS)
                                  .where("channelId", "==", guide["channelId"]))
              if i != CHAR_ID]
    if others:
        why.append(f"案内鳥のチャンネルに結ばれたキャラクターが既に {len(others)} 人います"
                   "（2人になると /me にもカードにも出ない）")
    return why


def plan(store, guide: dict, images: list) -> list:
    """書く書類と欄の一覧。**書かない。**"""
    now = datetime.now(timezone.utc)
    now_iso = now.strftime("%Y-%m-%dT%H:%M:%S.000Z")
    now_ms = int(now.timestamp() * 1000)
    pic = {"url": "<置いた絵の URL>", "sizes": {str(w): "<URL>" for w in WIDTHS}}
    rows = [(f"{CHARACTERS}/{CHAR_ID}", char_doc(guide["channelId"], now_iso))]
    rows += [(f"{CHARACTERS}/{CHAR_ID}/wardrobe/{o['id']}", outfit_doc(o, pic))
             for o in OUTFITS]
    rows += [(f"{CARDS}/{c}", card_doc(guide["channelId"], im, now_ms))
             for c, im in zip(CARD_IDS, images)]
    return rows


def apply(store, bucket, guide: dict, images: list) -> list:
    """置く。**止める理由が1つでもあれば、1バイトも書かずに止める。**

    Returns:
        書いた書類の道

    Raises:
        Stop: 止める理由があった
    """
    why = blockers(store, guide)
    if why:
        raise Stop(" / ".join(why))
    now = datetime.now(timezone.utc)
    now_iso = now.strftime("%Y-%m-%dT%H:%M:%S.000Z")
    now_ms = int(now.timestamp() * 1000)
    char = _ref(store, f"{CHARACTERS}/{CHAR_ID}")
    if isinstance(bucket, ApiArt):
        # 口に頼むときは書類が先（口は名前の無い新しい書類を断る）。棚が無いあいだは
        # /me が焼き込みの絵に落ちるだけで、ほかの人には出ない
        char.set(char_doc(guide["channelId"], now_iso))
        pics = bucket.place(char)
    else:
        # 絵が先。書類が先だと、絵の無いキャラクターを口が返す瞬間ができる
        pics = {}
        for o in OUTFITS:
            dirs = [f"{WARDROBE_DIR}{o['id']}/"]
            if o["id"] == WORN:
                # いま着ている1枚は、いまの置き場にも（カードの絵はここから出る）
                dirs.append(CHAR_DIR)
            pics[o["id"]] = place_art(bucket, o["src"], dirs)
    wrote = []
    for o in OUTFITS:
        char.collection("wardrobe").document(o["id"]).set(outfit_doc(o, pics[o["id"]]))
        wrote.append(f"{CHARACTERS}/{CHAR_ID}/wardrobe/{o['id']}")
    char.set(char_doc(guide["channelId"], now_iso))
    wrote.append(f"{CHARACTERS}/{CHAR_ID}")
    for c, im in zip(CARD_IDS, images):
        store.collection(CARDS).document(c).set(card_doc(guide["channelId"], im, now_ms))
        wrote.append(f"{CARDS}/{c}")
    return wrote


def remove(store, bucket) -> dict:
    """印の付いたものだけ消す。**印の無いものは、決め打ちの ID でも残す。**

    Returns:
        消した書類・残した書類（印なし）・消した Storage の数
    """
    gone, kept = [], []
    char = _ref(store, f"{CHARACTERS}/{CHAR_ID}")
    csnap = char.get()
    ours = (not csnap.exists) or marked(csnap.to_dict())
    for c in CARD_IDS:
        ref = store.collection(CARDS).document(c)
        snap = ref.get()
        if not snap.exists:
            continue
        if marked(snap.to_dict()):
            ref.delete()
            gone.append(f"{CARDS}/{c}")
        else:
            kept.append(f"{CARDS}/{c}")
    for ref in char.collection("wardrobe").list_documents():
        snap = ref.get()
        if not snap.exists:
            continue
        if marked(snap.to_dict()):
            ref.delete()
            gone.append(f"{CHARACTERS}/{CHAR_ID}/wardrobe/{ref.id}")
        else:
            kept.append(f"{CHARACTERS}/{CHAR_ID}/wardrobe/{ref.id}")
    if csnap.exists:
        if ours:
            char.delete()
            gone.append(f"{CHARACTERS}/{CHAR_ID}")
        else:
            kept.append(f"{CHARACTERS}/{CHAR_ID}")
    blobs = 0
    # **道は、書類がこちらのもの（か、もう無い）ときだけ消す。**
    # 着せ替えを押すと口がいまの置き場へ写すので、apply が置いた名前の外にも
    # 増えることがある。どちらもこの書類ID専用の道なので、道の下ごと消す
    if ours and isinstance(bucket, ApiArt):
        # 口は棚の書類も消すので、印なしで残した棚が1枚でもあれば頼まない
        if any(k.startswith(f"{CHARACTERS}/{CHAR_ID}/") for k in kept):
            return {"gone": gone, "kept": kept, "blobs": 0, "storage": False}
        blobs = bucket.clear()
    elif ours:
        for prefix in PREFIXES:
            for b in list(bucket.list_blobs(prefix=prefix)):
                b.delete()
                blobs += 1
    return {"gone": gone, "kept": kept, "blobs": blobs, "storage": ours}


def _get(url: str):
    """公開の口を1回叩く。(ステータス, 種類, 中身)。落ちたら (0, 理由, b"")。"""
    import requests

    try:
        r = requests.get(url, timeout=60)
        return r.status_code, r.headers.get("content-type", ""), r.content
    except Exception as e:  # noqa: BLE001 見に行けなかったことも結果
        return 0, type(e).__name__, b""


def check(store, bucket, guide: dict, http=_get) -> tuple:
    """置いたものが在るか、`/me` が読む形に合っているかを見る。**書かない。**

    Returns:
        (`/me` に出る形か, 結果の行)
    """
    lines, ok = [], True

    def say(good: bool, text: str):
        nonlocal ok
        ok = ok and good
        lines.append(("OK " if good else "NG ") + text)

    cid = guide["channelId"]
    say(guide["users"] >= 1, f"案内鳥のチャンネルを結んだログイン {guide['users']} 件"
        f"（引いた道 {guide['via']}・初回 {guide['firstSeen'] or '不明'}・"
        f"最後 {guide['lastSeen'] or '不明'}）")
    chars = _docs(store.collection(CHARACTERS).where("channelId", "==", cid))
    say(len(chars) == 1 and chars[0][0] == CHAR_ID,
        f"案内鳥のチャンネルのキャラクター {len(chars)} 人"
        f"（/me/wardrobe は1人のときだけ返す）{[i for i, _ in chars]}")
    cv = dict(chars[0][1]) if len(chars) == 1 else {}
    say(marked(cv), f"{CHARACTERS}/{CHAR_ID} に印")
    shelf = _docs(_ref(store, f"{CHARACTERS}/{CHAR_ID}").collection("wardrobe"))
    worn = (cv.get("wearing") or {}).get("outfit")
    say(len(shelf) >= 2, f"棚 {len(shelf)} 枚（2枚以上で立ち位置に棚の絵が出る）")
    say(any(i == worn for i, _ in shelf), f"着ている1枚（{worn}）が棚に在る")
    for i, v in shelf:
        plain = ((v.get("images") or {}).get("plain") or {})
        src = (plain.get("sizes") or {}).get("256") or plain.get("url")
        st, ty, body = http(src) if src else (0, "URL なし", b"")
        say(marked(v) and st == 200 and ty.startswith("image/") and len(body) > 0,
            f"棚 {i}: 印 {marked(v)}・256 の絵 {st} {ty} {len(body)}B")
    on_friends = bool((((cv.get("images") or {}).get("plain") or {}).get("sizes") or {})
                      .get("128"))
    lines.append(f"-- 公開の図鑑（/friends）に並ぶ形か: {on_friends}"
                 "（images.plain.sizes.128 が在ると並ぶ。着せ替えを押すと立つ）")
    if not isinstance(bucket, ApiArt):
        # 口に頼む形では道の一覧を引けない（権限が無い）。下の絵の口で確かめる
        blobs = [b.name for p in PREFIXES for b in bucket.list_blobs(prefix=p)]
        say(any(n.startswith(CHAR_DIR + "plain-128") for n in blobs),
            f"Storage の専用の道に {len(blobs)} 個（カードの絵は {CHAR_DIR}plain-128）")
    # 手前の控え（1時間）を避けるため、毎回ちがう問いを付ける（口は道だけを見る）
    st, ty, body = http(f"{API}/characters/{CHAR_ID}/plain-128.webp?t={int(datetime.now().timestamp())}")
    say(st == 200 and ty.startswith("image/"),
        f"カードに乗る絵の口: {st} {ty} {len(body)}B")
    cards = _docs(store.collection(CARDS).where("channelId", "==", cid))
    say(sorted(i for i, _ in cards) == sorted(CARD_IDS) and all(marked(v) for _, v in cards),
        f"案内鳥のチャンネルのカード {len(cards)} 枚・うち印 {sum(marked(v) for _, v in cards)} 枚")
    for i, v in cards:
        im = store.collection(IMAGES).document(v.get("streamEventImageId") or "-").get()
        iv = im.to_dict() or {}
        say(im.exists and bool(iv.get("url")) and (iv.get("role") or "card") == "card",
            f"カード {i}: 写真 {v.get('streamEventImageId')}（{v.get('day')}）")
    # 公開の面。**チャンネル ID は返さない口**なので、絵の書類 ID で数える
    st, _, body = http(f"{API}/cards")
    try:
        pub = sum(1 for c in json.loads(body).get("cards", []) if c.get("icon") == CHAR_ID)
        lines.append(f"-- 公開の /cards に出ている枚数: {pub}（口は最大60秒控える）")
    except (ValueError, AttributeError):
        lines.append(f"-- 公開の /cards を読めませんでした（{st}）")
    st, _, body = http(f"{API}/characters")
    try:
        got = [c for c in json.loads(body).get("characters", []) if c.get("id") == CHAR_ID]
        lines.append(f"-- 公開の /characters に {len(got)} 件"
                     f"・図鑑の絵（128）: {bool(got and ((got[0].get('plain') or {}).get('sizes') or {}).get('128'))}"
                     "（口は最大30分控える）")
    except (ValueError, AttributeError):
        lines.append(f"-- 公開の /characters を読めませんでした（{st}）")
    lines.append(f"-- 案内鳥のログインが島に名前か顔を出す設定か: {guide['shown']}"
                 "（True なら島の「いまいる人」に出うる）")
    return ok, lines


def _youtube():
    """YouTube に訊く2つの関数（`characters_link` と同じ道。Doneru の札で枠を食わない）。

    Returns:
        (ハンドル → チャンネルIDの集合, チャンネルIDの一覧 → {ID: 名前})
    """
    def client():
        from youtube_api.client import get_youtube_client

        return get_youtube_client(log)

    def run(req):
        from youtube_api.client import execute_api_request

        return execute_api_request(req, logger=log)

    def ask(handle: str) -> set:
        r = run(client().channels().list(part="id", forHandle=handle))
        return {str(i.get("id")) for i in (r.get("items") or []) if i.get("id")}

    def titles(ids: list) -> dict:
        out = {}
        yt = client()
        for i in range(0, len(ids), 50):
            r = run(yt.channels().list(part="snippet", id=",".join(ids[i:i + 50]),
                                       maxResults=50))
            for it in r.get("items") or []:
                out[str(it.get("id"))] = ((it.get("snippet") or {}).get("title") or "")
        return out

    return ask, titles


def main() -> int:
    mode = args().get("mode")
    if mode not in ("plan", "apply", "remove", "check"):
        log.error('入力は {"mode": "plan" | "apply" | "remove" | "check"} です')
        return 1
    from _fs import db, readonly

    client = db()
    # 下見と確かめは**書く口を塞いだ写し**で回す（`_fs.readonly`）
    store = client if mode in ("apply", "remove") else readonly(client)
    # 絵は Functions の口に頼む（上の「絵の置き方」）。下見と確かめは口を叩かない
    bucket = ApiArt(client)

    if mode == "remove":
        r = remove(store, bucket)
        for p in r["gone"]:
            log.info("消した: %s", p)
        for p in r["kept"]:
            log.warning("印が無いので残した: %s", p)
        if not r["storage"]:
            log.warning("キャラクターの書類が印なしで在るので、Storage の道には触っていません")
        line = (f"remove: 書類 {len(r['gone'])} 件を消した・印なしで残した {len(r['kept'])} 件・"
                + (f"Storage の道 {r['blobs']} つの下を口に消してもらった" if r["storage"]
                   else "Storage には触っていない"))
        log.info(line)
        notice(line)
        return 0

    try:
        guide = find_guide(store, *_youtube())
    except Stop as e:
        log.error("案内鳥のチャンネルを引けません: %s", e)
        notice(f"{mode}: 止めた（案内鳥のチャンネルを引けない: {e}）")
        return 1
    log.info("案内鳥のチャンネル %s（%s で引いた・ログイン %d 件・初回 %s・最後 %s）",
             mask(guide["channelId"]), guide["via"], guide["users"],
             guide["firstSeen"] or "不明", guide["lastSeen"] or "不明")
    notice(f"{mode}: 案内鳥のチャンネル {mask(guide['channelId'])}（{guide['via']}）・"
           f"ログイン {guide['users']} 件・初回 {guide['firstSeen'] or '不明'}・"
           f"最後 {guide['lastSeen'] or '不明'}")

    if mode == "check":
        ok, lines = check(store, bucket, guide)
        for ln in lines:
            log.info("%s", ln)
        bad = [ln for ln in lines if ln.startswith("NG ")]
        pub = [ln for ln in lines if ln.startswith("-- ")]
        notice(f"check: {'/me に出る形' if ok else '足りない'}（NG {len(bad)} 件）")
        for ln in bad[:4]:
            notice(f"check: {ln}")
        for ln in pub:
            notice(f"check: {ln}")
        return 0 if ok else 1

    try:
        images = pick_images(store)
    except Stop as e:
        log.error("%s", e)
        notice(f"{mode}: 止めた（{e}）")
        return 1

    if mode == "plan":
        why = blockers(store, guide)
        for p, fields in plan(store, guide, images):
            shown = {k: (mask(v) if k == "channelId" else v) for k, v in fields.items()}
            log.info("書く %s %s", p, json.dumps(shown, ensure_ascii=False, default=str))
        for p in blob_paths():
            log.info("置く gs://%s/%s", BUCKET, p)
        log.info("消すとき: 上の書類のうち印（%s: %s）の付いたものと、%s・%s の下",
                 MARK_KEY, MARK, CHAR_DIR, WARDROBE_DIR)
        notice(f"plan: 書く書類 {len(doc_paths())} 件 {doc_paths()}")
        notice("plan: カードの写真 " + " / ".join(f"{im['id']}（{im['day']}）" for im in images))
        notice(f"plan: Storage {len(blob_paths())} 個（{CHAR_DIR}・{WARDROBE_DIR} の下だけ）")
        notice(f"plan: 止める理由 {len(why)} 件" + (f" {why}" if why else ""))
        for w in why:
            log.warning("止める理由: %s", w)
        return 0

    try:
        wrote = apply(store, bucket, guide, images)
    except Stop as e:
        log.error("置きません: %s", e)
        notice(f"apply: 止めた（{e}）")
        return 1
    for p in wrote:
        log.info("書いた: %s", p)
    notice(f"apply: 書類 {len(wrote)} 件 {wrote}")
    notice("apply: カードの写真 " + " / ".join(f"{im['id']}（{im['day']}）" for im in images))
    return 0


if __name__ == "__main__":
    sys.exit(main())
