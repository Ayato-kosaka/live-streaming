"""共有リンク（Google フォトのアルバム）の取り込みの見張り。偽の頁・偽の写真・偽の Firestore で回す。

    python3 python/card_import_album_selftest.py

**Google にも Firestore にも GCS にも1バイトも触らない。** 資格情報も要らない。
頁は形だけを真似た作り物（本物のアルバムの中身はリポジトリに置かない）。

終了コード 0=ぜんぶ通った / 1=落ちた / 2=数えるものが無い。

## 確かめるもの（`docs/card-import.md` 1章の共有リンク・7章の素材）

| | |
| --- | --- |
| 1 | リンクの形: 短いリンクと長いリンクだけを通す（http・ほかの host・余計な道は断る） |
| 2 | 頁の一覧を読む: 写真と動画の見分け・その土地の日付・範囲は前後1日広げる |
| 3 | 頁が約束と違えば断る: 続きの頁がある（半分だけ入れない）・画の URL が googleusercontent でない・一覧が無い |
| 4 | 写真は `=d`、動画は `=dv` で落とす。型が違えば断る。**断る文にも URL を入れない** |
| 5 | 通しで: 写真は Takeout と同じ数えかたで候補になり、動画は候補にならない。全部が素材の置き場（`uploads/<回>/`）に入る |
| 6 | 目録は約束の欄だけ（位置・元の名前・URL を入れない）。候補になった写真に印 |
| 7 | **リンクと画の URL が、ログ・返り値・目録のどこにも出ない** |
| 8 | 落としたものは手元から消える（ランナーの一時の場所に残さない） |
| 9 | 素材だけ（mode `footage`）: `/cards/import` に1枚も書かず、全部が素材の置き場と目録に入る |

## わざと壊して落ちるところまで見る

最後に `album.py` の写しを壊して読み込み直し、狙った行が赤くなるかを見る（対照）。
"""

from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import sys
import tempfile
import types
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from PIL import Image  # noqa: E402

import card_import_actions as cia  # noqa: E402
import card_import_selftest as cst  # noqa: E402  偽の CLIP と偽の写真を借りる
from card_import import album as album_mod  # noqa: E402
from card_import import footage  # noqa: E402

ok = bad = 0
CONTROL = True


def check(name: str, good: bool, why: str = "") -> None:
    global ok, bad
    if good:
        ok += 1
        print(f"  ok   {name}")
    else:
        bad += 1
        print(f"  NG   {name}{' — ' + why if why else ''}")


LINK = "https://photos.app.goo.gl/AbCdEfGh1234567"
SECRET_BITS = ("photos.app.goo.gl", "AbCdEfGh1234567", "googleusercontent", "AF1QipSECRET")
TZ = 2 * 3600 * 1000


def base(n: int) -> str:
    return f"https://lh3.googleusercontent.com/pw/AP1GczSECRET{n:04d}" + "x" * 40


def page(entries: list[dict], more: str | None = None, host_ok: bool = True) -> str:
    items = []
    for e in entries:
        ext = {"15": 1, "525000002": [["AF1QipSECRET"]]}
        if e["video"]:
            ext[album_mod.VIDEO_KEY] = [None, None, None, None, None, 1]
        u = base(e["n"]) if host_ok else f"https://example.com/pw/AP1GczSECRET{e['n']:04d}" + "x" * 40
        items.append([f"AF1QipSECRET{e['n']}", [u, e["w"], e["h"]], e["ts"], "tok", TZ, e["ts"],
                      ["x"], [[2]], 2, ext])
    data = [["AF1QipSECRETALBUM"], items, more, ["meta"]]
    return ("<html><script>AF_initDataCallback({key: 'ds:0', hash: '1', data:[1], sideChannel: {}});</script>"
            "<script>AF_initDataCallback({key: 'ds:1', hash: '2', data:" + json.dumps(data)
            + ", sideChannel: {}});</script></html>")


def ms(*a) -> int:
    return int(datetime(*a, tzinfo=timezone.utc).timestamp() * 1000)


# ---------------------------------------------------------------- 偽物

class Clip(cst.FakeClip):
    def zero_shot(self, vec, table):
        k = list(table)
        i = int(abs(vec[0]) * 1000) % len(k)
        return {x: (0.6 if j == i else 0.4 / (len(k) - 1)) for j, x in enumerate(k)}


class Store:
    def __init__(self, docs=None):
        self.docs = dict(docs or {})
        self.runs_: dict = {}

    def all_items(self):
        return dict(self.docs)

    def get_many(self, shas):
        return {s: self.docs.get(s) for s in shas}

    def by_batch(self, batch):
        return {s: d for s, d in self.docs.items() if d.get("batch") == batch}

    def write(self, sets, withdraw, now):
        for s, f in sets.items():
            self.docs[s] = {**(self.docs.get(s) or {}), **f}
        for s in withdraw:
            self.docs[s]["status"] = "withdrawn"

    def set_run(self, b, f):
        self.runs_[b] = {**self.runs_.get(b, {}), **f}

    def get_run(self, b):
        return self.runs_.get(b)


def fixture():
    """写真6枚（良い3・ブレ1・良い1枚の撮り直しで中身が同じもの1・時刻もカメラも無い画1）と動画1本。2日に分ける。"""
    day1, day2 = (2026, 11, 29, 12, 0), (2026, 11, 30, 9, 0)
    first = cst.scene(1, "street", 0.9, 1, size=(1200, 900))
    photos = [
        (0, first, "2026:11:29 14:00:00", day1),
        (1, cst.scene(2, "food", 0.9, 2, size=(1200, 900)), "2026:11:29 15:00:00", day1),
        (2, cst.scene(3, "building", 0.9, 3, size=(1200, 900)), "2026:11:30 11:00:00", day2),
        (3, cst.scene(4, "nature", 0.9, 4, size=(1200, 900), blur=12), "2026:11:30 12:00:00", day2),
        (5, cst.scene(5, "screenshot", 0.9, 5, size=(1200, 900)), None, day2),
    ]
    files, entries = {}, []
    for n, im, dto, t in photos:
        files[n] = (cst.jpeg(im, dto, "+02:00"), "image/jpeg")
        entries.append({"n": n, "w": 1200, "h": 900, "ts": ms(*t), "video": False})
    # 0 と中身が同じで、書き出しだけ違う1枚（バイトが違うので sha も違う）
    ex = Image.Exif()
    ex.get_ifd(0x8769)[36867] = "2026:11:29 14:00:01"
    ex[271] = "FakeCam"
    b = io.BytesIO()
    first.save(b, "JPEG", quality=88, exif=ex.tobytes())
    files[6] = (b.getvalue(), "image/jpeg")
    entries.append({"n": 6, "w": 1200, "h": 900, "ts": ms(*day1), "video": False})
    files[4] = (b"\x00\x00\x00\x18ftypqt  not-a-real-movie", "video/quicktime")
    entries.insert(4, {"n": 4, "w": 320, "h": 568, "ts": ms(2026, 11, 30, 10, 0), "video": True})
    return entries, files


def fake_get(entries, files, calls: list):
    html = page(entries)

    def get(url, cap):
        calls.append(url)
        if url == LINK:
            return html.encode(), "text/html; charset=utf-8"
        for e in entries:
            b = base(e["n"])
            if url.startswith(b):
                suf = url[len(b):]
                want = "=dv" if e["video"] else "=d"
                if suf != want:
                    raise album_mod.AlbumError(f"約束に無い落としかた（{suf}）")
                return files[e["n"]]
        raise album_mod.AlbumError("知らない URL")

    return get


# ---------------------------------------------------------------- 足

def legs(album) -> None:
    print("# 1 リンクの形")
    good = [LINK, "https://photos.google.com/share/AF1QipABCDEFGHIJKLMNOPQRSTUV?key=abcdEFGH1234",
            "https://photos.app.goo.gl/AbCdEfGh1234567/"]
    badl = ["http://photos.app.goo.gl/AbCdEfGh1234567", "https://evil.example/AbCdEfGh1234567",
            "https://photos.app.goo.gl/AbCdEfGh1234567/../x", "https://photos.app.goo.gl/ab", ""]
    check("短いリンクと長いリンクを通す", all(_ok(album.check_link, g) for g in good))
    check("ほかの形は断る", not any(_ok(album.check_link, b) for b in badl))

    print("# 2 頁の一覧")
    entries, files = fixture()
    items = album.parse(page(entries))
    check("写真と動画を見分ける", [i.video for i in items] == [e["video"] for e in entries])
    check("その土地の日付（UTC 23時 + 2時間 = 翌日）",
          album.Item(0, base(0), 1, 1, ms(2026, 11, 29, 23, 0), TZ, False).day == "2026-11-30")
    check("範囲は前後1日広げる", album.span(items) == ("2026-11-28", "2026-12-01"))

    print("# 3 頁が約束と違えば断る")
    check("続きの頁があれば断る（半分だけ入れない）",
          not _ok(album.parse, page(entries, more="NEXTPAGETOKEN")))
    check("画の URL が googleusercontent でなければ断る", not _ok(album.parse, page(entries, host_ok=False)))
    check("一覧が無ければ断る", not _ok(album.parse, "<html>nothing</html>"))

    print("# 4 落としかた")
    calls: list = []
    with tempfile.TemporaryDirectory() as td:
        try:
            got = album.download(items, Path(td), fake_get(entries, files, calls), log=lambda *_: None)
        except album_mod.AlbumError:
            got = []
        check("写真は =d・動画は =dv", bool(got) and sorted(c.rsplit("=", 1)[1] for c in calls) == sorted(
            ("dv" if e["video"] else "d") for e in entries))
        check("写真は p/、動画は v/ に置く",
              all((f["path"].parent.name == ("v" if f["video"] else "p")) for f in got))

        def wrong(url, cap):
            return b"<html>", "text/html"
        try:
            album.download(items[:1], Path(td) / "w", wrong, log=lambda *_: None)
            check("型が違えば断る", False, "断らなかった")
        except album.AlbumError as e:
            check("型が違えば断る", True)
            check("断る文に URL を入れない", not any(b in str(e) for b in SECRET_BITS), str(e))

    print("# 5〜8 通し（album_core）")
    run_core(album)
    print("# 9 素材だけ（footage）")
    run_footage(album)


def run_footage(album) -> None:
    """ショートの原稿に貼られたリンクは、カードの週の流れに混ぜない（#1554）。"""
    entries, files = fixture()
    put: dict = {}
    uploads: list = []
    store = Store()
    with tempfile.TemporaryDirectory() as td:
        work = Path(td)
        logbuf = io.StringIO()
        real_log = cia.log
        cia.log = lambda m: logbuf.write(m + "\n")
        import card_import as pkg
        sys.modules["card_import.album"] = album
        pkg.album = album
        try:
            with contextlib.redirect_stdout(logbuf):
                r = cia.album_core(
                    "2026-12-02-nightlife-club", LINK, get=fake_get(entries, files, []), store=store,
                    upload=lambda s, c, t: uploads.append(s) or True,
                    put_footage=lambda o, p, ct: put.__setitem__(o, (p.read_bytes(), ct)),
                    embedder=Clip(), work=work, existing_photos=[], cards=False)
        finally:
            cia.log = real_log
            sys.modules["card_import.album"] = album_mod
            pkg.album = album_mod
        left = [p for p in (work / "media").rglob("*") if p.is_file()]
    cat = r["catalog"]
    check("素材だけ: /cards/import に1枚も書かない", not store.docs and not uploads and r["ingest"] is None,
          f"書いた {len(store.docs)}・置いた {len(uploads)}")
    check("素材だけ: 全部が素材の置き場と目録に入る", len(put) == len(entries) == len(cat["items"])
          and all(o.startswith("uploads/2026-12-02-nightlife-club/") for o in put))
    check("素材だけ: 候補の印が付かない", not any(e.get("card") for e in cat["items"]))
    check("素材だけ: 一覧画を作り、手元に残さない", bool(r["sheets"]) and not left)
    blob = json.dumps({k: v for k, v in r.items() if k != "sheets"}, ensure_ascii=False) + footage.markdown(cat)
    check("素材だけ: リンクと画の URL が返り値・目録・ログに出ない",
          not any(b in blob or b in logbuf.getvalue() for b in SECRET_BITS))
    check("素材だけ: summary が数えていない欄を0と書かない",
          "写真で数えたもの" not in cia.album_summary("2026-12-02-nightlife-club", r))


def run_core(album) -> None:
    entries, files = fixture()
    calls: list = []
    put: dict = {}
    uploads: list = []
    store = Store({"f" * 64: {"batch": "old", "status": "excluded"}})
    with tempfile.TemporaryDirectory() as td:
        work = Path(td)
        logbuf = io.StringIO()
        real = {k: getattr(cia, k) for k in ("log",)}
        cia.log = lambda m: logbuf.write(m + "\n")
        import card_import as pkg
        sys.modules["card_import.album"] = album
        pkg.album = album
        try:
            with contextlib.redirect_stdout(logbuf):
                r = cia.album_core(
                    "2026-12-02-album", LINK, get=fake_get(entries, files, calls), store=store,
                    upload=lambda s, c, t: uploads.append(s) or True,
                    put_footage=lambda o, p, ct: put.__setitem__(o, (p.read_bytes(), ct)),
                    embedder=Clip(), work=work, existing_photos=[],
                    cfg_override={"read": {"minFreeGB": 0}})
        finally:
            cia.log = real["log"]
            sys.modules["card_import.album"] = album_mod
            pkg.album = album_mod
        out = logbuf.getvalue()
        left = [p for p in (work / "media").rglob("*") if p.is_file()]
    cat = r["catalog"]
    cands = {s for s, d in store.docs.items() if d.get("status") == "candidate"}
    vid = next(e for e in cat["items"] if e["kind"] == "video")
    photo_shas = {e["sha"] for e in cat["items"] if e["kind"] == "photo"}
    sel = r["select"]
    shas = {e["n"]: e["sha"] for e in cat["items"]}
    check("ブレた写真も候補に残す（B: 外すのはあやと）", shas[3] in cands, json.dumps(sel))
    check("良い写真は全部候補になる（1日の上限を当てない）", {shas[1], shas[2]} <= cands, json.dumps(sel))
    check("中身が同じ撮り直しは1枚にする", len({shas[0], shas[6]} & cands) == 1 and sel.get("nearDup") == 1,
          json.dumps(sel))
    check("時刻もカメラも無い画は候補にならない", shas[5] not in cands
          and sel.get("irrelevant", 0) + sel.get("outOfRange", 0) == 1, json.dumps(sel))
    check("候補の数 = 写真 − 外したもの", len(cands) == 4 and sel.get("selected") == 4 and sel.get("scanned") == 6,
          json.dumps(sel))
    check("動画は候補にならない", vid["sha"] not in cands)
    check("外したもの（excluded）に触らない", store.docs["f" * 64] == {"batch": "old", "status": "excluded"})
    check("候補は置き場に置いてから書く", set(uploads) >= cands)
    check("全部が素材の置き場に入る", len(put) == len(entries)
          and all(o.startswith("uploads/2026-12-02-album/") for o in put))
    check("素材は元のまま（写真の中身が同じ）",
          any(v[0] == files[0][0] for v in put.values()))
    check("目録は約束の欄だけ", all(set(e) <= footage.ENTRY_KEYS for e in cat["items"]))
    check("候補になった写真に印", {e["sha"] for e in cat["items"] if e.get("card") == "候補"} == cands)
    check("目録の時刻はその土地の時刻（+02:00）", all(e["takenAt"].endswith("+02:00") for e in cat["items"]))
    blob = json.dumps({k: v for k, v in r.items() if k != "sheets"}, ensure_ascii=False) + footage.markdown(cat)
    check("リンクと画の URL が返り値・目録に出ない", not any(b in blob for b in SECRET_BITS))
    check("リンクと画の URL がログに出ない", not any(b in out for b in SECRET_BITS))
    check("落としたものを手元に残さない", not left, f"{len(left)}個残った")
    check("一覧画を作る", bool(r["sheets"]))
    sys.path.insert(0, str(HERE.parent / "tools/shorts/preview"))
    import branch as br
    paths = [f"{cia.CATALOG_DIR}/2026-12-02-album.json", f"{cia.CATALOG_DIR}/2026-12-02-album.md"]
    try:
        for p in paths:
            br.check_path(p, 1000)
        check("目録の道は作業枝に積める", True)
    except RuntimeError as e:
        check("目録の道は作業枝に積める", False, str(e))
    try:
        br.check_path(f"{cia.CATALOG_DIR}/x.jpg", 1000)
        check("目録の道でも絵は積めない", False, "積めた")
    except RuntimeError:
        check("目録の道でも絵は積めない", True)


def _ok(fn, *a) -> bool:
    try:
        fn(*a)
        return True
    except album_mod.AlbumError:
        return False
    except Exception:  # noqa: BLE001
        return False


# ---------------------------------------------------------------- 対照

BREAKS = [
    ("続きの頁を見ない", "    if len(d) > 2 and d[2]:\n", "    if False:\n", "続きの頁があれば断る（半分だけ入れない）"),
    ("host を見ない", "if not isinstance(base, str) or not BASE.match(base):",
     "if not isinstance(base, str):", "画の URL が googleusercontent でなければ断る"),
    ("動画も =d で落とす", 'suffix, cap = ("=dv", MAX_VIDEO) if it.video else ("=d", MAX_PHOTO)',
     'suffix, cap = ("=d", MAX_VIDEO) if it.video else ("=d", MAX_PHOTO)', "写真は =d・動画は =dv"),
    ("断る文に型の代わりに URL", "（{ctype or '?'}）\")", "（{it.base}）\")", "断る文に URL を入れない"),
]


def load_broken(text: str):
    spec = importlib.util.spec_from_loader("card_import.album", loader=None)
    m = types.ModuleType(spec.name)
    m.__package__ = "card_import"
    exec(compile(text, "album_broken.py", "exec"), m.__dict__)  # noqa: S102
    return m


def main() -> int:
    global ok, bad
    legs(album_mod)
    print("\n# 対照（壊した写しで回して、狙った行が赤くなるか）")
    src = (HERE / "card_import" / "album.py").read_text(encoding="utf-8")
    for what, frm, to, want in BREAKS:
        if frm not in src:
            check(f"{what}: 壊す字が当たる", False, f"「{frm.strip()}」が無い")
            continue
        keep = (ok, bad)
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            try:
                legs(load_broken(src.replace(frm, to, 1)))
            except Exception as e:  # noqa: BLE001
                print(f"  NG   落ちた {type(e).__name__}")
        ok, bad = keep
        check(f"{what}: 「{want}」が赤くなる", f"NG   {want}" in buf.getvalue())
    # album の重ね（config.json の `album`）を外すと、Takeout の選びかたに戻って赤くなるか
    from card_import import conf
    real_load = conf.load

    def no_album(override=None):
        c = real_load(override)
        c.pop("album", None)
        return c
    keep = (ok, bad)
    buf = io.StringIO()
    conf.load = no_album
    try:
        with contextlib.redirect_stdout(buf):
            run_core(album_mod)
    finally:
        conf.load = real_load
    ok, bad = keep
    check("album の重ねを外す: 「ブレた写真も候補に残す」が赤くなる", "NG   ブレた写真も候補に残す" in buf.getvalue())
    print(f"\n通った {ok}件 / 落ちた {bad}件")
    if ok == 0:
        return 2
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
