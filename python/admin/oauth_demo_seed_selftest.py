"""偽の Firestore と偽の島の口（Storage つき）で、`oauth_demo_seed` を動かして確かめる（#147）。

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
| 2 | apply → check | `/me` が読む形がそろう（棚2枚・カード3枚・絵の道）。キャラクターに `images` が残らない |
| 3 | apply → remove | 書類も Storage も、apply の前と1字違わない |
| 4 | 決め打ちの ID に**印なしの書類**が在る | apply は1バイトも書かず、口も叩かずに止まる。remove は残す |
| 5 | 棚に印なしの1枚・キャラクターが印なし | remove は残す。口の DELETE（棚を印を見ずに消す）も呼ばない |
| 5b | 口が断る | apply は止まり、remove で戻る。remove で断られたら「残った」と言う |
| 6 | 案内鳥のチャンネルに別のキャラクター | apply は止まる |
| 7 | 案内鳥の引き方 | islandUsers → YouTube の順。2つに当たったら決めない |
| 8 | **対照**: 印の確かめを外した写し | 4・5 が落ちる（見張りが寝ていないこと） |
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


class Bucket:
    """偽の置き場。中身は `files`（名前 → 中身）。**書けるのは口（`FakeApi`）だけ。**"""

    def __init__(self, files=None):
        self.files = files if files is not None else {}


class FakeApi:
    """島の口のそっくりさん（`functions/src/islandCharacter.ts` の POST と DELETE）。

    - POST: 無い人を名前なしでは作らない。絵は `island/characters/{id}/` に置き、
      書類に `images` と名前の欄を**混ぜて**書く
    - DELETE: `island/characters/{id}/`・`island/wardrobe/{id}/` と、棚の書類を
      **印を見ずに**全部消し、書類も消す
    """

    def __init__(self, store, bucket, refuse=()):
        self.store, self.bucket, self.refuse, self.calls = store, bucket, set(refuse), []

    def __call__(self, method, path, body):
        self.calls.append((method, path))
        if method in self.refuse:
            raise SystemExit(f"{method} {path} が 502 で返りました（本文 0 バイト）")
        cid_ = path.rsplit("/", 1)[1]
        chars = self.store.data.setdefault("islandCharacter", {})
        if method == "POST":
            had = chars.get(cid_)
            if had is None and not body.get("channelName"):
                raise SystemExit(f"POST {path} が 400 で返りました（本文 0 バイト）")
            plain = body["plain"]
            names = {"full": plain["full"], **plain.get("sizes", {})}
            urls = {}
            for k, v in names.items():
                n = f"island/characters/{cid_}/plain-{k}.png"
                self.bucket.files[n] = {"data": v, "type": "image/png", "metadata": {}}
                urls[k] = f"https://firebasestorage.googleapis.com/v0/b/x/o/{n}?token=t"
            patch = {"channelName": "", "emoji": body.get("emoji", ""), "aliases": [],
                     "channelKeys": [], "lookupKeys": [], "editedAt": "now",
                     "editedBy": "owner", "updatedAt": "now",
                     "images": {"plain": {"url": urls.pop("full"), "sizes": urls}}}
            chars[cid_] = {**(had or {}), **patch}
            return {"character": {"id": cid_}}
        if method == "DELETE":
            for n in list(self.bucket.files):
                if n.startswith((f"island/characters/{cid_}/", f"island/wardrobe/{cid_}/")):
                    del self.bucket.files[n]
            self.store.data.pop(f"islandCharacter/{cid_}/wardrobe", None)
            chars.pop(cid_, None)
            return {"deleted": cid_}
        raise AssertionError(method)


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


def http_for(store, bucket):
    """公開の口のそっくりさん。置き場の URL と、絵の口と、公開の一覧。"""
    def get(url):
        if url.startswith(seed.HOSTED):
            return 200, "image/webp", b"webp"
        if url.endswith(f"/characters/{seed.CHAR_ID}/plain-128.webp"):
            got = f"island/characters/{seed.CHAR_ID}/plain-128.png" in bucket.files
            return (200, "image/png", b"png") if got else (404, "application/json", b"{}")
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
    ok("Storage の名前はキャラクターの道の下だけ",
       all(p.startswith(seed.CHAR_DIR) for p in seed.blob_paths()), len(seed.blob_paths()))


def case_pick():
    print("\n[2] 写真の選び方 —— 新しい日から1日1枚。カード以外・URL なしは使わない")
    store, _ = world()
    got = [im["id"] for im in seed.pick_images(store)]
    ok("新しい3日の1枚ずつ", got == ["img4", "img3", "img2"], got)


def case_apply_check_remove():
    print("\n[3] apply → check → remove —— /me の形がそろい、消すと元どおり")
    store, bucket = world()
    api = FakeApi(store, bucket)
    before = snapshot(store, bucket)
    guide = seed.find_guide(store)
    wrote = seed.apply(store, api, guide, seed.pick_images(store))
    ok("書いた書類は決め打ちの6件だけ", sorted(wrote) == sorted(seed.doc_paths()), wrote)
    touched = sorted({(w["collection"], w["id"]) for w in store.writes})
    ok("こちらが書いた書類は決め打ちの6件の中だけ",
       all(f"{c}/{i}" in seed.doc_paths() for c, i in touched), touched)
    ok("口に頼んだのは POST 1回だけ", api.calls == [("POST", f"/characters/{seed.CHAR_ID}")],
       api.calls)
    ok("口が置いた Storage は決め打ちの名前ちょうど（キャラクターの道の下だけ）",
       sorted(set(bucket.files) - set(before[1])) == sorted(seed.blob_paths()),
       sorted(set(bucket.files) - set(before[1])))
    ch = store.data["islandCharacter"][seed.CHAR_ID]
    ok("口が書いた images を外してある（公開の図鑑に並ばない）", "images" not in ch)
    ok("印と channelId と着ているものが、口のあとも残る",
       seed.marked(ch) and ch["channelId"] == GUIDE and ch["wearing"]["outfit"] == seed.WORN)
    shelf = store.data[f"islandCharacter/{seed.CHAR_ID}/wardrobe"]
    ok("棚は2枚・Hosting の案内鳥の絵",
       len(shelf) == 2 and all(v["images"]["plain"]["url"].startswith(seed.HOSTED)
                               and v["images"]["plain"]["w"] > 0 for v in shelf.values()))
    cards = {k: v for k, v in store.data["islandCards"].items() if v.get("channelId") == GUIDE}
    ok("案内鳥のカード3枚", sorted(cards) == sorted(seed.CARD_IDS), sorted(cards))

    good, lines = seed.check(store, guide, http=http_for(store, bucket))
    ok("check が /me に出る形と言う", good, [ln for ln in lines if ln.startswith("NG")])
    ok("check が公開の /cards の枚数を数える",
       any("公開の /cards に出ている枚数: 3" in ln for ln in lines))

    again = seed.apply(store, api, guide, seed.pick_images(store))
    ok("2回目の apply も通る（自分の印は上書きしてよい）", len(again) == 6)

    r = seed.remove(store, api)
    ok("消したのは決め打ちの6件", sorted(r["gone"]) == sorted(seed.doc_paths()), r["gone"])
    ok("Storage は口が消した", r["storage"] == "口が消した", r["storage"])
    after = snapshot(store, bucket)
    ok("書類が apply の前と同じ", drop_empty(after[0]) == drop_empty(before[0]))
    ok("Storage が apply の前と同じ", after[1] == before[1], after[1])

    r2 = seed.remove(store, api)
    ok("もう一度 remove しても書類は何も消えない", r2["gone"] == [])

    good2, _ = seed.check(store, guide, http=http_for(store, bucket))
    ok("消したあとの check は「足りない」", not good2)


def case_api_refuses():
    print("\n[3b] 口が断る —— apply は止まって remove で戻る。remove で断られたら残ったと言う")
    store, bucket = world()
    before = snapshot(store, bucket)
    guide = seed.find_guide(store)
    try:
        seed.apply(store, FakeApi(store, bucket, refuse={"POST"}), guide,
                   seed.pick_images(store))
        ok("POST が断られたら止まる", False)
    except seed.Stop as e:
        ok("POST が断られたら止まる", "remove" in str(e), str(e)[:30])
    r = seed.remove(store, FakeApi(store, bucket))
    ok("remove で元どおり", snapshot(store, bucket)[1] == before[1]
       and drop_empty(store.data) == drop_empty(before[0]), r["gone"])

    store, bucket = world()
    guide = seed.find_guide(store)
    seed.apply(store, FakeApi(store, bucket), guide, seed.pick_images(store))
    r = seed.remove(store, FakeApi(store, bucket, refuse={"DELETE"}))
    ok("DELETE が断られても、印の付いた書類は消す", sorted(r["gone"]) == sorted(seed.doc_paths()))
    ok("残った Storage を「残る」と言う",
       "残る" in r["storage"] and seed.CHAR_DIR + "plain-128.png" in bucket.files, r["storage"])


def case_unmarked_card() -> bool:
    """決め打ちの ID に印なしのカード。apply は止まり（口も叩かない）、remove は残す。"""
    store, bucket = world()
    api = FakeApi(store, bucket)
    pinned = {"channelId": OTHER, "streamEventImageId": "img1", "keep": True}
    store.data["islandCards"][seed.CARD_IDS[0]] = dict(pinned)
    guide = seed.find_guide(store)
    good = True
    try:
        seed.apply(store, api, guide, seed.pick_images(store))
        good = False
    except seed.Stop:
        pass
    good = good and store.writes == [] and api.calls == []
    seed.remove(store, api)
    return good and store.data["islandCards"].get(seed.CARD_IDS[0]) == pinned


def case_unmarked_shelf() -> bool:
    """置いたあとに、棚へ印なしの1枚が足された。remove は残し、口の DELETE も呼ばない。"""
    store, bucket = world()
    api = FakeApi(store, bucket)
    guide = seed.find_guide(store)
    seed.apply(store, api, guide, seed.pick_images(store))
    shelf = f"islandCharacter/{seed.CHAR_ID}/wardrobe"
    store.data[shelf]["oauth147human"] = {"slot": "outfit", "name": "人が足した"}
    r = seed.remove(store, api)
    return ("oauth147human" in store.data.get(shelf, {})
            and f"{shelf}/oauth147human" in r["kept"]
            and ("DELETE", f"/characters/{seed.CHAR_ID}") not in api.calls)


def case_unmarked_character() -> bool:
    """決め打ちの書類IDに、印なしのキャラクター。書類も Storage の道も残す。"""
    store, bucket = world()
    api = FakeApi(store, bucket)
    store.data["islandCharacter"][seed.CHAR_ID] = {"channelId": OTHER, "emoji": "🐶"}
    bucket.files[seed.CHAR_DIR + "plain-128.png"] = {"data": b"h", "type": "image/png",
                                                     "metadata": {}}
    seed.remove(store, api)
    return (seed.CHAR_ID in store.data["islandCharacter"]
            and seed.CHAR_DIR + "plain-128.png" in bucket.files
            and api.calls == [])


def case_unmarked():
    print("\n[4] 印の無いものには触らない")
    ok("決め打ちの ID の印なしカード: apply は書かずに止まり、remove は残す", case_unmarked_card())
    ok("棚に足された印なしの1枚: remove は残し、口の DELETE も呼ばない", case_unmarked_shelf())
    ok("印なしのキャラクター: 書類も Storage の道も残す", case_unmarked_character())


def case_other_character():
    print("\n[5] 案内鳥のチャンネルに別のキャラクター —— 置かない")
    store, bucket = world()
    store.data["islandCharacter"]["charGuideReal"] = {"channelId": GUIDE}
    guide = seed.find_guide(store)
    try:
        seed.apply(store, FakeApi(store, bucket), guide, seed.pick_images(store))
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


def main() -> int:
    case_plan()
    case_pick()
    case_apply_check_remove()
    case_api_refuses()
    case_unmarked()
    case_other_character()
    case_find_guide()
    case_control()
    print()
    if FAILED:
        print(f"落ちた {len(FAILED)} 件: {FAILED}")
        return 1
    print("ぜんぶ通った")
    return 0


if __name__ == "__main__":
    sys.exit(main())
