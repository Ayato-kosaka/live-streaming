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
| 4b | 動画が一覧の縦横の半分に届かない縮小版なら `=m37` を試し、それでも小さければ回ごと断る（上げてすぐは Google がまだ作り直していない） |
| 5 | 通しで: 写真は Takeout と同じ数えかたで候補になり、動画は候補にならない。全部が素材の置き場（`uploads/<回>/`）に入る |
| 6 | 目録は約束の欄だけ（位置・元の名前・URL を入れない）。候補になった写真に印 |
| 7 | **リンクと画の URL が、ログ・返り値・目録のどこにも出ない** |
| 8 | 落としたものは手元から消える（ランナーの一時の場所に残さない） |
| 9 | 素材だけ（mode `footage`）: `/cards/import` に1枚も書かず、全部が素材の置き場と目録に入る |
| 10 | 撮影の素材の ID に載せる（mode `footage-take`。`--take` でこれだけ）: 作業用に音の流れが無い・名指した1本だけ音を残した窓がある・上げるのは `footage/<中身の sha256>` だけ・台帳の行は公開の欄だけで置き場の道が出ない・写真の位置（EXIF）を落とす・手元に残さない・音が残る組なら止まる |
| 11 | 素材の台帳の1本を載せる（mode `album-keep`・`footage-need`。`--take` でも回る）: URL は私有の道にだけ覚え、返すのは本数だけ・頼まれた1本だけを落とす・同じ秒の別の動画と取り違えない・取れないものは理由つきで返す |

## わざと壊して落ちるところまで見る

最後に `album.py` の写しを壊して読み込み直し、狙った行が赤くなるかを見る（対照）。
"""

from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import shutil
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

    print("# 4b 縮小版の動画（上げてすぐは =dv が縮小版で返る。2026-12-03）")
    vid = album.Item(9, base(9), 1080, 1920, ms(2026, 11, 30, 10, 0), TZ, True)

    def shrunk(sizes: dict, calls: list):
        def get(url, cap):
            suf = url[len(base(9)):]
            calls.append(suf)
            if suf not in sizes:
                raise album_mod.AlbumError(f"HTTP 404（{suf}）")
            return b"FAKEMOVIE" + suf.encode(), "video/mp4"

        def probe(path):
            return sizes.get(path.read_bytes()[len(b"FAKEMOVIE"):].decode())
        return get, probe

    with tempfile.TemporaryDirectory() as td:
        calls = []
        g, pr = shrunk({"=dv": (320, 568), "=m37": (1080, 1920)}, calls)
        try:
            got = album.download([vid], Path(td) / "a", g, log=lambda *_: None, probe=pr)
        except album_mod.AlbumError:
            got = []
        check("縮小版なら 1080p の作り直しを試して受ける", calls == ["=dv", "=m37"] and len(got) == 1
              and got[0]["path"].read_bytes().endswith(b"=m37") and len(list((Path(td) / "a" / "v").iterdir())) == 1,
              str(calls))
        calls = []
        g, pr = shrunk({"=dv": (320, 568)}, calls)
        try:
            album.download([vid], Path(td) / "b", g, log=lambda *_: None, probe=pr)
            check("どれも縮小版なら回ごと断る", False, "断らなかった")
        except album_mod.AlbumError as e:
            check("どれも縮小版なら回ごと断る", not list((Path(td) / "b" / "v").iterdir()))
            check("縮小版で断る文に URL を入れない", not any(b in str(e) for b in SECRET_BITS), str(e))
        calls = []
        g, pr = shrunk({"=dv": (720, 1280), "=m37": (1080, 1920)}, calls)
        got = album.download([vid], Path(td) / "c", g, log=lambda *_: None, probe=pr)
        check("半分より上の違い（720×1280）は =dv のまま受ける", calls == ["=dv"] and len(got) == 1, str(calls))
        calls = []
        g, _ = shrunk({"=dv": (320, 568)}, calls)
        got = album.download([vid], Path(td) / "d", g, log=lambda *_: None, probe=lambda p: None)
        check("縦横を測れないときは比べずに受ける", calls == ["=dv"] and len(got) == 1, str(calls))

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
    ("縮小版を見ない", "SMALL = 0.5\n", "SMALL = 0.0\n", "縮小版なら 1080p の作り直しを試して受ける"),
]


def load_broken(text: str):
    spec = importlib.util.spec_from_loader("card_import.album", loader=None)
    m = types.ModuleType(spec.name)
    m.__package__ = "card_import"
    exec(compile(text, "album_broken.py", "exec"), m.__dict__)  # noqa: S102
    return m


def run_take() -> None:
    """footage-take の芯（card_import/take.py）を、ffmpeg で作った小さな動画と写真で回す（GCS は偽物）。"""
    import hashlib
    import subprocess
    from card_import import take

    print("# 10 撮影の素材の ID に載せる（footage-take）")
    batch = "2026-12-02-nightlife-test"
    with tempfile.TemporaryDirectory() as td:
        d = Path(td)
        src = {}
        # 音つき・30コマ・h264（写すだけの道）と、音つき・25コマ・mpeg4（符号化し直す道）
        for name, args in (("a.mov", ["-f", "lavfi", "-i", "testsrc2=s=720x1280:r=30:d=2", "-f", "lavfi", "-i",
                                      "sine=f=440:d=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac"]),
                           ("b.mov", ["-f", "lavfi", "-i", "testsrc2=s=320x568:r=25:d=2", "-f", "lavfi", "-i",
                                      "sine=f=220:d=2", "-c:v", "mpeg4", "-c:a", "aac"])):
            subprocess.run(["ffmpeg", "-v", "error", "-y", *args, "-shortest", "-metadata",
                            "location=+44.4268+026.1025/", str(d / name)], check=True)
            src[name] = (d / name).read_bytes()
        im = Image.new("RGB", (400, 300), (200, 120, 40))
        ex = Image.Exif()
        ex[0x8825] = {1: "N", 2: (44.0, 25.0, 0.0)}
        im.save(d / "c.jpg", "JPEG", exif=ex)
        src["c.jpg"] = (d / "c.jpg").read_bytes()
        shas = {k: hashlib.sha256(v).hexdigest() for k, v in src.items()}
        bucket = {f"uploads/{batch}/{shas[k][:16]}{Path(k).suffix}": v for k, v in src.items()}
        cat = {"batch": batch, "items": [
            {"n": i, "kind": "photo" if k.endswith(".jpg") else "video", "sha": shas[k], "what": "人・店",
             "takenAt": "2026-12-02T21:14:33+02:00", "object": f"uploads/{batch}/{shas[k][:16]}{Path(k).suffix}"}
            for i, k in enumerate(sorted(src))]}
        work = d / "work"
        work.mkdir()
        put: dict[str, bytes] = {}

        def get_obj(o, path):
            path.write_bytes(bucket[o])

        r = take.take_core(cat, batch, get_obj=get_obj, put_obj=lambda n, p, ct: put.__setitem__(n, p.read_bytes()),
                           has_obj=lambda n: n in put, work=work, audio={shas["a.mov"][:16]}, today="2026-12-02")

        def probe(b: bytes) -> dict:
            f = d / "probe.mp4"
            f.write_bytes(b)
            return take.ffprobe(f)
        rows = {x["id"]: x for x in r["rows"]}
        vids = [x for x in r["rows"] if x["kind"] == "video"]
        check("載せる: 目録の全部が ID になる（ID は元の中身から決まる）",
              set(rows) == {take.take_id(h) for h in shas.values()}, f"{sorted(rows)}")
        check("載せる: 作業用の動画に音の流れが無い",
              len(vids) == 2 and all(not any(s["codec_type"] == "audio" for s in probe(put["footage/" + x["sha256"]])["streams"])
                                     for x in vids))
        check("載せる: 作業用は 30コマ/秒・付け札（位置）なし",
              all(probe(put["footage/" + x["sha256"]])["streams"][0]["r_frame_rate"] == "30/1"
                  and "location" not in json.dumps(probe(put["footage/" + x["sha256"]])["format"].get("tags", {}))
                  for x in vids))
        w = r["windows"]
        check("載せる: 名指した1本だけ、音を残した窓がある",
              len(w) == 1 and w[0]["id"] == take.take_id(shas["a.mov"])
              and sum(s["codec_type"] == "audio" for s in probe(put["footage/" + w[0]["sha256"]])["streams"]) == 1)
        check("載せる: 上げるのは footage/<中身の sha256> だけ",
              all(n.startswith("footage/") and hashlib.sha256(b).hexdigest() == n[8:] for n, b in put.items()))
        blob = json.dumps(r, ensure_ascii=False)
        check("載せる: 台帳の行は公開の欄だけ・置き場の道も元の sha も出ない",
              all(set(x) <= set(take.PUBLIC_KEYS) for x in r["rows"]) and "uploads/" not in blob
              and not any(h in blob for h in shas.values()))
        ph = next(x for x in r["rows"] if x["kind"] == "photo")
        with Image.open(io.BytesIO(put["footage/" + ph["sha256"]])) as pim:
            check("載せる: 写真の位置（EXIF）を落とす", 0x8825 not in pim.getexif())
        check("載せる: 日本時間に直す", ph["taken_jst"] == "2026-12-03 04:14:33" and ph["tz"] == "+0200")
        check("載せる: 手元（ランナーの一時の場所）に残さない", not any(work.iterdir()))
        # 音が残る組で作業用を作ったら、置かずに止まるか
        real = take.STRIP
        take.STRIP = ["-map", "0"]
        put.clear()
        try:
            take.take_core(cat, batch, get_obj=get_obj, put_obj=lambda n, p, ct: put.__setitem__(n, p.read_bytes()),
                           has_obj=lambda n: n in put, work=work, audio=set(), today="2026-12-02")
            stopped = False
        except take.TakeError:
            stopped = True
        finally:
            take.STRIP = real
        check("載せる: 作業用に音が残る組なら止まり、その1本を置かない",
              stopped and not any(n == "footage/" + x["sha256"] for n in put for x in vids))


def run_need() -> None:
    """素材の台帳（#1985）の album-keep・footage-need の芯（card_import/need.py）を、偽の頁と小さな動画で回す。"""
    import hashlib
    import subprocess
    from card_import import need, take

    print("# 11 素材の台帳の、使うと決めた1本だけを載せる（album-keep・footage-need）")
    sec = ms(2024, 9, 13, 8, 0, 0)
    with tempfile.TemporaryDirectory() as td:
        d = Path(td)
        files = {}
        for n, (dur, size) in enumerate(((2, "720x1280"), (4, "720x1280"), (2, "720x1280"), (2.1, "720x1280"),
                                          (4, "360x640"), (4, "720x1280"))):
            f = d / f"{n}.mov"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"testsrc2=s={size}:r=30:d={dur}",
                            "-f", "lavfi", "-i", f"sine=f={300 + n}:d={dur}", "-c:v", "libx264", "-pix_fmt", "yuv420p",
                            "-c:a", "aac", "-shortest", str(f)], check=True)
            files[n] = (f.read_bytes(), "video/quicktime")
        # 0・1・3 は同じ秒の別の動画（0 と 3 は長さが 0.1秒しか違わない）。4・5 は同じ動画の小さい写しと元。2 は別の秒
        entries = [{"n": n, "video": True, "w": w, "h": h, "ts": t} for n, (t, w, h) in
                   enumerate(((sec + 100, 720, 1280), (sec + 700, 720, 1280), (sec + 60_000, 720, 1280), (sec + 300, 720, 1280),
                              (sec + 9_000, 360, 640), (sec + 9_000, 720, 1280)))]
        calls: list = []
        get = fake_get(entries, files, calls)
        kept: dict[str, str] = {}
        got = need.keep_core({"gp-2024-09-1": LINK}, get=get, put_text=kept.__setitem__)
        check("覚える: 鍵ごとの本数だけを返し、URL は私有の道にだけ置く",
              got == {"gp-2024-09-1": {"items": 6, "videos": 6}} and kept == {"footage/albums/gp-2024-09-1.link": LINK})

        def refuse(url, cap):
            raise album_mod.AlbumError("落とせなかった（HTTP 404）")
        gone = need.keep_core({"gp-x": LINK}, get=refuse, put_text=kept.__setitem__)
        check("覚える: 開けないリンクは覚えない", "error" in gone["gp-x"] and len(kept) == 1)
        for what, text in (("鍵が無い", LINK), ("鍵が重なる", f"a {LINK}\na {LINK}"), ("リンクの形が違う", "a https://example.com/x")):
            try:
                need.read_lines(text)
                why = ""
            except need.NeedError as e:
                why = str(e)
            check(f"覚える: {what}と断る（URL は言わない）", bool(why) and "http" not in why)

        def run(spec: str) -> tuple[dict, dict]:
            put: dict[str, bytes] = {}
            work = d / "work"
            work.mkdir(exist_ok=True)
            r = need.need_core(need.parse_spec(spec), "need-1", link_of=lambda k: kept.get(need.link_name(k)), get=get,
                               put_obj=lambda n, p, ct: put.__setitem__(n, p.read_bytes()), has_obj=lambda n: n in put,
                               work=work, today="2026-12-24")
            return r, put

        calls.clear()
        r, put = run(f"f000000001:gp-2024-09-1:{sec // 1000}:4.0,f000000002:gp-none:{sec // 1000}:2.0,"
                     f"f000000003:gp-2024-09-1:{sec // 1000 + 5}:2.0")
        rows = r["rows"]
        check("載せる: 同じ秒の2本のうち、長さの合うほうを台帳の ID のまま載せる",
              len(rows) == 1 and rows[0]["id"] == "f000000001" and abs(rows[0]["seconds"] - 4) < 0.15)
        near, _ = run(f"f000000004:gp-2024-09-1:{sec // 1000}:2.1")
        check("載せる: 同じ秒に長さの近い2本が在れば、いちばん近いほう", abs(near["rows"][0]["seconds"] - 2.1) < 0.03)
        big, _ = run(f"f000000005:gp-2024-09-1:{sec // 1000 + 9}:4.0")
        check("載せる: 同じ秒・同じ長さなら、縦横の大きいほう", (big["rows"][0]["w"], big["rows"][0]["h"]) == (720, 1280))
        far, _ = run(f"f000000006:gp-2024-09-1:{sec // 1000}:3.0")
        check("載せる: 同じ秒でも長さがどれも合わなければ載せない", not far["rows"] and "長さが違う" in far["missing"][0]["why"])
        check("載せる: 頼まれていない動画は落とさない", not any(u.startswith(base(2)) for u in calls))
        check("載せる: 取れないものは理由つきで返し、ほかは止めない",
              [m["id"] for m in r["missing"]] == ["f000000002", "f000000003"] and all(m["why"] for m in r["missing"]))
        check("載せる: 置くのは footage/<中身の sha256> だけ・作業用に音が無い",
              len(put) == 2 and all(hashlib.sha256(b).hexdigest() == n[8:] for n, b in put.items()))
        (d / "p.mp4").write_bytes(put["footage/" + rows[0]["sha256"]])
        check("載せる: 作業用に音の流れが無い", take.audio_streams(d / "p.mp4") == 0)
        blob = json.dumps(r, ensure_ascii=False)
        check("載せる: 返す行に URL も鍵も出ない", "http" not in blob and "AF1Qip" not in blob
              and set(rows[0]) <= set(take.PUBLIC_KEYS))
        check("載せる: 手元に残さない", not [p for p in (d / "work").rglob("*") if p.is_file()])
        for what, spec in (("形が違う", "f000000001:gp:1"), ("空", ""), ("同じ ID が2つ", ",".join([f"f000000001:gp:{sec // 1000}:2.0"] * 2))):
            try:
                need.parse_spec(spec)
                refused = False
            except need.NeedError:
                refused = True
            check(f"載せる: 頼みの{what}なら断る", refused)
        # 対照: 長さの線を外すと、長さの合わない動画を載せてしまう
        real, need.SAME_SEC = need.SAME_SEC, 99
        try:
            wrong, _ = run(f"f000000006:gp-2024-09-1:{sec // 1000}:3.0")
        finally:
            need.SAME_SEC = real
        check("対照: 長さの線を外すと、違う動画が載る（この見張りが赤くなる）", len(wrong["rows"]) == 1)


def main() -> int:
    global ok, bad
    have_ff = shutil.which("ffmpeg") is not None and shutil.which("ffprobe") is not None
    if "--take" in sys.argv[1:]:
        if not have_ff:
            print("✕ 回せない: ffmpeg・ffprobe が無い（footage-take の前に入れる）")
            return 2
        run_take()
        run_need()
        print(f"\n通った {ok}件 / 落ちた {bad}件")
        return 1 if bad or not ok else 0
    legs(album_mod)
    if have_ff:
        run_take()
        run_need()
    else:
        # 見張りをまとめて回す箱には ffmpeg が無い。10 は card_import.yml の footage-take が --take で回す
        print("# 10 撮影の素材の ID に載せる（footage-take）: ffmpeg が無いので飛ばす（footage-take の前に --take で回る）")
        print("# 11 素材の台帳の1本を載せる（footage-need）: 同じ理由で飛ばす")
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
