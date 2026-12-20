"""偽の Firestore と偽の Storage で、`oauth_demo_seed` を動かして確かめる（#147）。

    python3 python/admin/oauth_demo_seed_selftest.py

**本番には1バイトも出ない。ネットにも出ない。** Firestore も Storage も資格情報も要らない。
絵を焼くところ（Pillow）だけは本物を通す。

## 何を見るか

この道具の約束は「撮るあいだだけ置いて、撮ったら**それだけ**を消す」の1つ。
だから見るのは、置けたかよりも**消したあとに元へ戻っているか**と、
**印の無いものに指1本触れていないか**。

| | 仕込み | 欲しい答え |
| --- | --- | --- |
| 1 | 下見（plan） | 1回も書かない。書く書類は決め打ちの6件 |
| 2 | apply → check | `/me` が読む形がそろう（棚2枚・カード3枚・絵の道） |
| 3 | apply → remove | 書類も Storage も、apply の前と1字違わない |
| 4 | 決め打ちの ID に**印なしの書類**が在る | apply は1バイトも書かずに止まる。remove は残す |
| 5 | 棚に印なしの1枚・キャラクターが印なし | remove は残す。Storage の道にも触らない |
| 6 | 案内鳥のチャンネルに別のキャラクター | apply は止まる |
| 7 | 案内鳥の引き方 | islandUsers → YouTube の順。2つに当たったら決めない |
| 8 | **対照**: 印の確かめを外した写し | 4・5 が落ちる（見張りが寝ていないこと） |
| 9 | 絵を口に頼む形（`ApiArt`。本番の形） | 書類が先・口に2枚・棚に写す・書類は images なしに戻す・消すと元どおり。印なしの棚があれば口を呼ばない |
"""

import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
# 本番の名前を使わない（BigQuery も Firestore も引かない）
os.environ.setdefault("BQ_PROJECT_ID", "oauth-demo-seed-selftest")

import oauth_demo_seed as seed  # noqa: E402
from _fake_fs import FakeCollection, FakeDb, FakeDoc, FakeSnap, cid  # noqa: E402

FAILED: list = []
GUIDE = cid("guide")
OTHER = cid("other")


def ok(name: str, cond: bool, got="") -> None:
    print(f"    {'○' if cond else '✕'} {name}{': ' + str(got) if got != '' else ''}")
    if not cond:
        FAILED.append(name)


# ---------------- 偽物（`_fake_fs` に、この道具が使う口だけ足す） ----------------


class Doc(FakeDoc):
    """消す口と、下の入れ物を足した書類。"""

    def delete(self):
        self._store.writes.append({"collection": self._name, "id": self.id, "delete": True})
        self._store.data.get(self._name, {}).pop(self.id, None)

    def collection(self, name):
        return Col(self._store, f"{self._name}/{self.id}/{name}")


class Query:
    """`where` 1本ぶん（== だけ）。"""

    def __init__(self, col, field, value):
        self._col, self._field, self._value = col, field, value

    def stream(self):
        return [s for s in self._col.stream()
                if (s.to_dict() or {}).get(self._field) == self._value]

    get = stream


class Col(FakeCollection):
    """問い合わせと、ぜんぶ読む口を足した入れ物。"""

    def document(self, doc_id):
        return Doc(self._store, self._name, doc_id)

    def list_documents(self):
        return [self.document(k) for k in list(self._store.data.get(self._name, {}))]

    def stream(self):
        return [FakeSnap(k, v) for k, v in self._store.data.get(self._name, {}).items()]

    def where(self, field, op, value):
        assert op == "==", op
        return Query(self, field, value)


class Db(FakeDb):
    def collection(self, name):
        return Col(self, name)


class Blob:
    def __init__(self, bucket, name):
        self._bucket, self.name, self.metadata = bucket, name, None

    def upload_from_string(self, data, content_type=None):
        self._bucket.files[self.name] = {"data": data, "type": content_type,
                                         "metadata": dict(self.metadata or {})}

    def delete(self):
        del self._bucket.files[self.name]


class Bucket:
    """偽の置き場。中身は `files`（名前 → 中身）。"""

    def __init__(self, files=None):
        self.files = files if files is not None else {}

    def blob(self, name):
        return Blob(self, name)

    def list_blobs(self, prefix=""):
        out = []
        for n in sorted(self.files):
            if n.startswith(prefix):
                b = Blob(self, n)
                b.metadata = self.files[n]["metadata"]
                out.append(b)
        return out


def world() -> tuple:
    """本番に似せた、こしらえの島。案内鳥・ほかの人・写真・ほかのカード。"""
    data = {
        "islandUsers": {
            "uGuide": {"handle": "@ayatojima-guide", "channelId": GUIDE,
                       "firstSeenAt": 1796958000000, "lastSeenAt": 1797044400000},
            "uOther": {"handle": "@someone", "channelId": OTHER, "showName": True},
        },
        "islandCharacter": {
            "charOther0001": {"channelId": OTHER, "emoji": "🐱",
                              "images": {"plain": {"sizes": {"128": "u"}}}},
        },
        "islandCharacter/charOther0001/wardrobe": {
            "o1": {"slot": "outfit", "name": "x"},
        },
        "islandStreamEventImage": {
            "img1": {"role": "card", "url": "u1", "day": "2026-12-10", "at": 1},
            "img2": {"role": "card", "url": "u2", "day": "2026-12-11", "at": 2},
            "img3": {"role": "card", "url": "u3", "day": "2026-12-12", "at": 3},
            "img3b": {"role": "card", "url": "u3b", "day": "2026-12-12", "at": 1},
            "img4": {"role": "card", "url": "u4", "day": "2026-12-13", "at": 4,
                     "streamEventId": "ev4"},
            "gal": {"role": "gallery", "url": "g", "day": "2026-12-14", "at": 9},
            "nourl": {"role": "card", "day": "2026-12-14", "at": 9},
        },
        "islandCards": {
            f"img1__{OTHER}": {"channelId": OTHER, "streamEventImageId": "img1"},
        },
    }
    files = {"island/characters/charOther0001/plain-128.png":
             {"data": b"o", "type": "image/png", "metadata": {}}}
    return Db(data), Bucket(files)


def http_for(store):
    """公開の口のそっくりさん。置き場の URL と、絵の口と、公開の一覧。"""
    def get(url):
        if url.startswith("https://firebasestorage.googleapis.com/"):
            return 200, "image/png", b"png"
        if url.split("?")[0].endswith(f"/characters/{seed.CHAR_ID}/plain-128.webp"):
            return 200, "image/png", b"png"
        if url.endswith("/cards"):
            n = len([1 for v in store.data.get("islandCards", {}).values()
                     if v.get("channelId") == GUIDE])
            return 200, "application/json", json.dumps(
                {"cards": [{"icon": seed.CHAR_ID}] * n}).encode()
        if url.endswith("/characters"):
            return 200, "application/json", json.dumps(
                {"characters": [{"id": seed.CHAR_ID, "plain": None}]}).encode()
        return 404, "text/html", b""
    return get


def snapshot(store, bucket):
    return copy.deepcopy(store.data), sorted(bucket.files)


def drop_empty(data):
    """入れ物が空になっただけのものは、無いのと同じに数える。"""
    return {k: v for k, v in data.items() if v}


# ---------------- 確かめ ----------------


def case_plan():
    print("[1] 下見 —— 1回も書かない。書く書類は決め打ちの6件")
    store, bucket = world()
    before = snapshot(store, bucket)
    guide = seed.find_guide(store)
    rows = seed.plan(store, guide, seed.pick_images(store))
    ok("書く書類の道が決め打ちの6件", [p for p, _ in rows] == seed.doc_paths(),
       [p for p, _ in rows])
    ok("どの書類にも印", all(seed.marked(f) for _, f in rows))
    ok("1回も書いていない", store.writes == [] and snapshot(store, bucket) == before)
    ok("Storage の名前は専用の道の下だけ",
       all(p.startswith(seed.PREFIXES) for p in seed.blob_paths()), len(seed.blob_paths()))


def case_pick():
    print("\n[2] 写真の選び方 —— 新しい日から1日1枚。カード以外・URL なしは使わない")
    store, _ = world()
    got = [im["id"] for im in seed.pick_images(store)]
    ok("新しい3日の1枚ずつ", got == ["img4", "img3", "img2"], got)


def case_apply_check_remove():
    print("\n[3] apply → check → remove —— /me の形がそろい、消すと元どおり")
    store, bucket = world()
    before = snapshot(store, bucket)
    guide = seed.find_guide(store)
    wrote = seed.apply(store, bucket, guide, seed.pick_images(store))
    ok("書いた書類は決め打ちの6件だけ", sorted(wrote) == sorted(seed.doc_paths()), wrote)
    touched = sorted({(w["collection"], w["id"]) for w in store.writes})
    ok("ほかの書類には書いていない",
       all(f"{c}/{i}" in seed.doc_paths() for c, i in touched), touched)
    ok("置いた Storage は決め打ちの名前ちょうど",
       sorted(set(bucket.files) - set(before[1])) == sorted(seed.blob_paths()),
       len(set(bucket.files) - set(before[1])))
    ok("置いた Storage にも印・合言葉",
       all(bucket.files[p]["metadata"].get("demo") == "oauth147"
           and bucket.files[p]["metadata"].get("firebaseStorageDownloadTokens")
           for p in seed.blob_paths()))
    ch = store.data["islandCharacter"][seed.CHAR_ID]
    ok("キャラクターは images を持たない（公開の図鑑に並ばない）", "images" not in ch)
    ok("着ているのは棚の A", ch["wearing"]["outfit"] == seed.WORN)
    shelf = store.data[f"islandCharacter/{seed.CHAR_ID}/wardrobe"]
    ok("棚は2枚・256 の絵つき",
       len(shelf) == 2 and all(v["images"]["plain"]["sizes"].get("256") for v in shelf.values()))
    cards = {k: v for k, v in store.data["islandCards"].items() if v.get("channelId") == GUIDE}
    ok("案内鳥のカード3枚", sorted(cards) == sorted(seed.CARD_IDS), sorted(cards))

    good, lines = seed.check(store, bucket, guide, http=http_for(store))
    ok("check が /me に出る形と言う", good, [ln for ln in lines if ln.startswith("NG")])
    ok("check が公開の /cards の枚数を数える",
       any("公開の /cards に出ている枚数: 3" in ln for ln in lines))

    again = seed.apply(store, bucket, guide, seed.pick_images(store))
    ok("2回目の apply も通る（自分の印は上書きしてよい）", len(again) == 6)

    r = seed.remove(store, bucket)
    ok("消したのは決め打ちの6件", sorted(r["gone"]) == sorted(seed.doc_paths()), r["gone"])
    after = snapshot(store, bucket)
    ok("書類が apply の前と同じ", drop_empty(after[0]) == drop_empty(before[0]))
    ok("Storage が apply の前と同じ", after[1] == before[1], after[1])

    r2 = seed.remove(store, bucket)
    ok("もう一度 remove しても何も起きない", r2["gone"] == [] and r2["blobs"] == 0)

    good2, _ = seed.check(store, bucket, guide, http=http_for(store))
    ok("消したあとの check は「足りない」", not good2)


def case_unmarked_card() -> bool:
    """決め打ちの ID に印なしのカード。apply は止まり、remove は残す。"""
    store, bucket = world()
    pinned = {"channelId": OTHER, "streamEventImageId": "img1", "keep": True}
    store.data["islandCards"][seed.CARD_IDS[0]] = dict(pinned)
    guide = seed.find_guide(store)
    good = True
    try:
        seed.apply(store, bucket, guide, seed.pick_images(store))
        good = False
    except seed.Stop:
        pass
    good = good and store.writes == [] and sorted(bucket.files) == [
        "island/characters/charOther0001/plain-128.png"]
    seed.remove(store, bucket)
    return good and store.data["islandCards"].get(seed.CARD_IDS[0]) == pinned


def case_unmarked_shelf() -> bool:
    """置いたあとに、棚へ印なしの1枚が足された。remove は残す。"""
    store, bucket = world()
    guide = seed.find_guide(store)
    seed.apply(store, bucket, guide, seed.pick_images(store))
    shelf = f"islandCharacter/{seed.CHAR_ID}/wardrobe"
    store.data[shelf]["oauth147human"] = {"slot": "outfit", "name": "人が足した"}
    r = seed.remove(store, bucket)
    return ("oauth147human" in store.data[shelf]
            and f"{shelf}/oauth147human" in r["kept"])


def case_unmarked_character() -> bool:
    """決め打ちの書類IDに、印なしのキャラクター。書類も Storage の道も残す。"""
    store, bucket = world()
    store.data["islandCharacter"][seed.CHAR_ID] = {"channelId": OTHER, "emoji": "🐶"}
    bucket.files[seed.CHAR_DIR + "plain-128.png"] = {"data": b"h", "type": "image/png",
                                                     "metadata": {}}
    r = seed.remove(store, bucket)
    return (seed.CHAR_ID in store.data["islandCharacter"]
            and seed.CHAR_DIR + "plain-128.png" in bucket.files
            and r["blobs"] == 0 and not r["storage"])


def case_unmarked():
    print("\n[4] 印の無いものには触らない")
    ok("決め打ちの ID の印なしカード: apply は書かずに止まり、remove は残す", case_unmarked_card())
    ok("棚に足された印なしの1枚: remove は残す", case_unmarked_shelf())
    ok("印なしのキャラクター: 書類も Storage の道も残す", case_unmarked_character())


def case_other_character():
    print("\n[5] 案内鳥のチャンネルに別のキャラクター —— 置かない")
    store, bucket = world()
    store.data["islandCharacter"]["charGuideReal"] = {"channelId": GUIDE}
    guide = seed.find_guide(store)
    try:
        seed.apply(store, bucket, guide, seed.pick_images(store))
        ok("止まる", False)
    except seed.Stop as e:
        ok("止まる", True, str(e)[:40])
    ok("1バイトも書いていない", store.writes == [])


def case_find_guide():
    print("\n[6] 案内鳥の引き方")
    store, _ = world()
    g = seed.find_guide(store)
    ok("islandUsers のハンドルで引ける", g["channelId"] == GUIDE and g["via"] == "islandUsers の名乗り"
       and g["users"] == 1 and g["lastSeen"] == "2026-12-12", g["lastSeen"])

    store.data["islandUsers"]["uGuide"].pop("handle")
    asked = []
    g = seed.find_guide(store, ask=lambda h: (asked.append(h), {GUIDE})[1])
    ok("無ければ YouTube に訊く", g["channelId"] == GUIDE and g["via"] == "YouTube のハンドル"
       and asked == [seed.GUIDE_HANDLE] and g["users"] == 1)
    store.data["islandUsers"]["uOther"]["lastSeenAt"] = 1797044400000
    named = []
    g = seed.find_guide(store, titles=lambda ids: (named.append(list(ids)),
                                                    {GUIDE: "あやと島案内鳥", OTHER: "別の人"})[1])
    ok("名乗りが無ければ、12-12 以降のログインを YouTube の名前で引く",
       g["channelId"] == GUIDE and named == [sorted([GUIDE, OTHER])], g["via"])
    g = seed.find_guide(store, ask=lambda h: {OTHER},
                        titles=lambda ids: {GUIDE: "あやと島案内鳥", OTHER: "別の人"})
    ok("名前で引けたらハンドルには訊かない", g["channelId"] == GUIDE)
    try:
        seed.find_guide(store, titles=lambda ids: {GUIDE: "あやと島案内鳥 ", OTHER: "x"})
        ok("名前が1字でも違えば当てない", False)
    except seed.Stop:
        ok("名前が1字でも違えば当てない", True)
    try:
        seed.find_guide(store)
        ok("訊けないなら止まる", False)
    except seed.Stop:
        ok("訊けないなら止まる", True)

    store, _ = world()
    store.data["islandUsers"]["uTwin"] = {"handle": "@ayatojima-guide", "channelId": OTHER}
    try:
        seed.find_guide(store)
        ok("2つのチャンネルに当たったら決めない", False)
    except seed.Stop:
        ok("2つのチャンネルに当たったら決めない", True)


def case_control():
    print("\n[7] 対照 —— 印の確かめを外した写しなら、[4] が落ちる")
    real = seed.marked
    seed.marked = lambda v: True
    try:
        ok("印なしカードを守れなくなる（＝見張りが効いている）", not case_unmarked_card())
        ok("印なしの棚を守れなくなる", not case_unmarked_shelf())
        ok("印なしのキャラクターを守れなくなる", not case_unmarked_character())
    finally:
        seed.marked = real
    ok("戻したら通る", case_unmarked_card() and case_unmarked_shelf()
       and case_unmarked_character())


class FakeApi:
    """あやとだけの口（`POST`・`DELETE /characters/{id}`）のそっくりさん。口と同じく書類と置き場を書く。"""

    def __init__(self, store, bucket):
        self.store, self.bucket, self.calls = store, bucket, []

    def __call__(self, method, path, token, body=None):
        self.calls.append((method, path, sorted(body) if body else None))
        assert token == "tok" and path == f"/characters/{seed.CHAR_ID}", (token, path)
        chars = self.store.data.setdefault("islandCharacter", {})
        if method == "POST":
            # 口は、名前も呼び名も無い**新しい**書類を断る
            if seed.CHAR_ID not in chars:
                raise SystemExit("POST /characters/... が 400 で返りました")
            images = {}
            for role, sent in body.items():
                urls = {}
                for name in ["full"] + sorted(sent["sizes"]):
                    f = f"{seed.CHAR_DIR}{role}-{name}.png"
                    self.bucket.files[f] = {"data": b"x", "type": "image/png", "metadata": {}}
                    urls[name] = "https://firebasestorage.googleapis.com/v0/b/x/o/" + f
                images[role] = {"url": urls["full"], "bytes": 1, "w": sent["w"], "h": sent["h"],
                                "sizes": {k: v for k, v in urls.items() if k != "full"}}
            chars[seed.CHAR_ID] = {**chars[seed.CHAR_ID], "images": images, "aliases": [],
                                   "lookupKeys": [], "editedBy": "owner"}
            return {"character": {"id": seed.CHAR_ID}}
        if method == "DELETE":
            for f in [f for f in self.bucket.files if f.startswith(seed.PREFIXES)]:
                del self.bucket.files[f]
            self.store.data.pop(f"islandCharacter/{seed.CHAR_ID}/wardrobe", None)
            chars.pop(seed.CHAR_ID, None)
            return {"deleted": seed.CHAR_ID}
        raise AssertionError(method)


def case_api():
    print("\n[9] 絵を口に頼む形（本番の形） —— 書類が先・棚に写す・images なしに戻す・消すと元どおり")
    store, bucket = world()
    before = snapshot(store, bucket)
    guide = seed.find_guide(store)
    api = FakeApi(store, bucket)
    art = seed.ApiArt(store, call=api, token="tok")
    wrote = art_wrote = seed.apply(store, art, guide, seed.pick_images(store))
    ok("書いた書類は決め打ちの6件だけ", sorted(wrote) == sorted(seed.doc_paths()), art_wrote)
    ok("口は POST を1回だけ（plain と scene の2枚）",
       api.calls == [("POST", f"/characters/{seed.CHAR_ID}", ["plain", "scene"])], api.calls)
    ch = store.data["islandCharacter"][seed.CHAR_ID]
    ok("書類は印つきの中身に戻っている（images・呼び名・鍵の欄なし）",
       seed.marked(ch) and not ({"images", "aliases", "lookupKeys", "editedBy"} & set(ch)), sorted(ch))
    shelf = store.data[f"islandCharacter/{seed.CHAR_ID}/wardrobe"]
    ok("棚 A は口が置いた plain、B は scene",
       shelf[seed.OUTFITS[0]["id"]]["images"]["plain"]["url"].endswith("plain-full.png")
       and shelf[seed.OUTFITS[1]["id"]]["images"]["plain"]["url"].endswith("scene-full.png"))
    ok("棚は2枚・256 の絵つき・印つき",
       len(shelf) == 2 and all(v["images"]["plain"]["sizes"].get("256") and seed.marked(v)
                               for v in shelf.values()))
    ok("置き場はこの書類ID専用の道の下だけ",
       all(f.startswith(seed.CHAR_DIR) for f in set(bucket.files) - set(before[1])))
    good, lines = seed.check(store, art, guide, http=http_for(store))
    ok("check が /me に出る形と言う（道の一覧は引かない）", good, [ln for ln in lines if ln.startswith("NG")])
    r = seed.remove(store, art)
    ok("remove は口の DELETE を1回", api.calls[-1][:2] == ("DELETE", f"/characters/{seed.CHAR_ID}"), api.calls)
    after = snapshot(store, bucket)
    ok("書類が apply の前と同じ", drop_empty(after[0]) == drop_empty(before[0]))
    ok("Storage が apply の前と同じ", after[1] == before[1], after[1])
    ok("消した書類は決め打ちの6件", sorted(r["gone"]) == sorted(seed.doc_paths()), r["gone"])

    # 印なしの棚が足されていたら、口（棚ごと消す）は呼ばない
    store, bucket = world()
    api = FakeApi(store, bucket)
    art = seed.ApiArt(store, call=api, token="tok")
    seed.apply(store, art, guide, seed.pick_images(store))
    store.data[f"islandCharacter/{seed.CHAR_ID}/wardrobe"]["oauth147human"] = {"slot": "outfit"}
    n = len(api.calls)
    r = seed.remove(store, art)
    ok("印なしの棚があれば口を呼ばず、棚も置き場も残す",
       len(api.calls) == n and not r["storage"]
       and "oauth147human" in store.data[f"islandCharacter/{seed.CHAR_ID}/wardrobe"], api.calls[n:])


def main() -> int:
    case_plan()
    case_pick()
    case_apply_check_remove()
    case_unmarked()
    case_other_character()
    case_find_guide()
    case_control()
    case_api()
    print()
    if FAILED:
        print(f"落ちた {len(FAILED)} 件: {FAILED}")
        return 1
    print("ぜんぶ通った")
    return 0


if __name__ == "__main__":
    sys.exit(main())
