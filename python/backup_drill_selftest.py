"""**毎晩の「戻せるか試す」が、本当に落ちられるのかを見る。**

    python3 python/backup_drill_selftest.py

終了コード 0=通った / 1=落ちた / **2=数えるものが無い**（`docs/island-standards.md` §15）。

BigQuery も Firestore も資格情報も要らない。**偽の置き場だけで回る。**

## なぜ要るか

`.github/workflows/backup.yml` の `drill` は、**「取れているだけでは退避では
ない」**という正しい考えで置いてある。ところが 2026-09-17 に棚卸ししたら、
その演習は**落ちられなかった。**

1. `restore.py --photo` は、置き場に写真が**1枚も無い晩**を `::warning::` と
   終了コード 0 で通していた。**0枚で緑**は「戻せた」ではなく
   「**何も戻していない**」で、いちばん見張ってほしい晩に黙る形
2. `drill` の `if: ${{ !inputs.dry_run }}` は、cron のとき `inputs.dry_run` が
   空文字になるのに賭けていた。同じ書きかたが当てにならないと `rebake.yml` に
   自分で書いてあるのに、ここだけ手当てが無かった
3. **19 run 走って、一度も捕まえたことがない。** それが「退避が健全」なのか
   「演習が何も見ていない」のかを、走った回数からは決められない

3 を決めるのがこのファイル。**演習自身に、落ちられることを証明させる。**

## 何を見るか

| | 見るもの | 落ちる条件 |
| --- | --- | --- |
| 1 | **演習の step が `run:` に在るか**（分母） | 書いただけで繋がっていない（#125） |
| 2 | **押しかたが、押した人のいない回でも決まるか** | cron の空文字に賭けている |
| 3 | **壊していない写しが先に通る** | 何にでも赤を出す演習になっている |
| 4 | **壊した写真で落ちる**（5通り） | 寝ている演習。緑が何も言っていない |
| 5 | **戻したのに中身が違うコレクションで落ちる** | 件数だけ見て通している |
| 6 | **本番へ書く道に、合言葉の関所が立っている** | 演習が本番を上書きしうる |
| 7 | **下の入れ物（`plan.SUBS`）が取れて、フルパスへ戻せる。知らないかたちは鳴る** | 親だけ取って下が漏れる・壊れた戻しを通す・取ったのに鳴り続ける・知らないものに黙る |

3 と 4・5 は**対**で見る（7 の中では 7a と 7b・7c）。片方だけだと、何にでも赤を出す演習も通る
（`docs/island-standards.md` §15、`docs/island-misses.md` #125）。

## 壊しかたを5通りにしてある理由

大きさと指紋だけでは足りない。`size` も `sha256` も**取ったときの実体から
計算して一緒に書いている**ので、**行の中で辻褄が合ったまま壊れた**実体が
入りうる。

- **1バイト違う** / **欠けた** … 置き場の中で腐った形。指紋と大きさで出る
- **空っぽ**（0 バイト・`sha256` は空のそれ）… 辻褄は合っている。
  **指紋だけ見ていると素通りする**
- **絵ではない**（合言葉の切れた URL から返った HTML）… これも辻褄が合う。
  戻した先に絵は無いのに、突き合わせは一致と出る
- **置き場が0枚** … 演習そのものが何も見ていない晩

## ログに何を出さないか

置き場の名前（`nordic/photos/<日>/<書類ID>…`）は貼った人を指しうる。
このリポジトリは公開で Actions のログも誰でも読めるので、**偽物のぶんも
含めて名前は出さない。** 出すのは枚数と 〇✕ だけ。
"""

from __future__ import annotations

import base64
import contextlib
import datetime as dt
import hashlib
import io
import json
import logging
import os
import re
import subprocess
import sys
import tempfile
import types
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

YML = ROOT.parent / ".github" / "workflows" / "backup.yml"

fails: list[str] = []
checks = 0


def say(ok: bool, line: str) -> None:
    global checks
    checks += 1
    print(("  OK   " if ok else "  NG   ") + line)
    if not ok:
        fails.append(line)


# ---------------------------------------------------------------- 切り出し


def yml_text() -> str:
    return YML.read_text(encoding="utf-8")


def run_lines() -> str:
    """ワークフローの `run:` だけを、**注釈を落として**繋いだ字。

    注釈を落とすのが要。名前がコメントにだけ出ているものを「走る」と読んで、
    1晩見のがしたことがある（`docs/island-misses.md` #125 の数えかた）。
    """
    return "\n".join(re.sub(r"\s#.*", "", ln) for ln in yml_text().split("\n"))


def shell_of(step: str) -> str:
    """step の `run: |` の中身を取り出す（**PyYAML を使わない**）。

    この演習は、ワークフローの `pip install` より前でも回せるようにしてある。
    毎晩の箱に何が入っているかに寄りかからない。
    """
    text = yml_text()
    head = text.index(f"- name: {step}")
    lo = text.index("run: |\n", head) + len("run: |\n")
    out = []
    for ln in text[lo:].split("\n"):
        if ln.strip() and not ln.startswith(" " * 10):
            break
        out.append(ln[10:] if len(ln) > 10 else "")
    return "\n".join(out)


# ---------------------------------------------------------------- 1. 繋ぎ（分母）

# **毎晩の演習が呼ぶもの。** ここに並べたものが `run:` に無ければ、
# それは「書いてあるだけ」（`docs/island-misses.md` #125）
WIRED = [
    ("戻す本体（コレクション）", "backup_restore_test.py"),
    ("戻す本体（写真）", "restore.py --photo"),
    ("この対照そのもの", "backup_drill_selftest.py"),
    ("取るほうの対照", "photos_selftest.py"),
]


def check_admin_verify() -> None:
    """手で押す側（`{"verify": true}`）も、毎晩と同じ見かたを通るか。

    出る口が2つあるなら見張りも2つ要る、と同じ話で、**見かたが2つあると
    片方だけ古いまま残る。** 実際に `restore_photo`（大きさと指紋だけ）が
    こちらに残っていた。
    """
    src = (ROOT / "admin/backup_photos.py").read_text(encoding="utf-8")
    body = "\n".join(ln for ln in src.split("\n") if not ln.strip().startswith("#"))
    say("restore.drill_photos(" in body,
        "手で押す `verify` が、毎晩と同じ `drill_photos` を通る")
    say("restore.restore_photo(" not in body,
        "大きさと指紋だけを見る古い口（`restore_photo`）が残っていない")


def check_wiring() -> None:
    print("\n1. 演習の step が、ワークフローの `run:` に在るか（分母）")
    text = run_lines()
    for label, needle in WIRED:
        say(needle in text, f"{label}: `{needle}` が `run:` に在る")

    # **`if:` に `inputs.dry_run` を直に書かない。** cron の空文字に賭ける形
    # **job の `drill:` を取る。** `take` の outputs にも `drill:` が在るので、
    # 字面の最初の当たりを拾うと、そちらを見てしまう（実際に1回はまった）
    drill = text[re.search(r"^  drill:$", text, re.M).start():]
    cond = [ln for ln in drill.split("\n")[:14] if ln.strip().startswith("if:")]
    say(bool(cond), f"`drill` に `if:` が在る（{cond or 'なし'}）")
    say(all("inputs.dry_run" not in c for c in cond),
        "`drill` の `if:` が `inputs.dry_run` を直に見ていない"
        f"（いま: {' '.join(c.strip() for c in cond)}）")


# ---------------------------------------------------------------- 2. 押しかた

# (イベント, inputs.dry_run の来かた, 取るか, 戻す試しをするか)
#
# **cron と workflow_run は `inputs.*` が空文字で来る。** そこを「false と
# 読まれるから大丈夫」で済ませない、というのがこの表の全部
PUSHES = [
    ("schedule", "", "0", "1"),
    ("workflow_run", "", "0", "1"),
    ("workflow_dispatch", "true", "1", "0"),
    ("workflow_dispatch", "false", "0", "1"),
    ("workflow_dispatch", "", "0", "1"),
]


def check_mode() -> None:
    print("\n2. 押しかたが、押す人のいない回でも決まるか")
    src = shell_of("今回の押しかたを決める")
    print(f"  backup.yml の step「今回の押しかたを決める」を切り出した"
          f"（{len(src.splitlines())} 行）")
    for event, dry_in, want_dry, want_drill in PUSHES:
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / "out"
            env = Path(td) / "env"
            out.write_text("")
            env.write_text("")
            r = subprocess.run(
                ["bash", "-c", src],
                env={**os.environ, "EVENT": event, "IN_DRY": dry_in,
                     "GITHUB_OUTPUT": str(out), "GITHUB_ENV": str(env)},
                capture_output=True, text=True,
            )
            got = dict(ln.split("=", 1) for ln in out.read_text().split("\n") if "=" in ln)
            shown = f"{event} / dry_run={dry_in or '（空文字）'}"
            ok = (r.returncode == 0 and got.get("dry") == want_dry
                  and got.get("drill") == want_drill)
            say(ok, f"{shown} → 取る {want_dry == '0'} ・戻す試し "
                    f"{want_drill == '1'}（実際: dry={got.get('dry')} "
                    f"drill={got.get('drill')} 終了コード {r.returncode}）")


# ---------------------------------------------------------------- 偽の置き場

# 頭が本物の JPEG になっている実体。**中身が絵かどうかまで見るので、
# ここを `FAKE-JPEG-` のような字にすると、壊していない写しが落ちる**
JPEG_HEAD = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
PNG_HEAD = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"


def photo_body(i: int) -> bytes:
    head = PNG_HEAD if i % 3 == 0 else JPEG_HEAD
    return head + (f"-{i:04d}-".encode() * 400)


def photo_row(i: int, body: bytes | None = None, size: int | None = None,
              sha: str | None = None) -> dict:
    b = photo_body(i) if body is None else body
    return {
        # 名前は出さないが、形は本番と同じにしておく
        "path": f"nordic/photos/2026-09-1{i % 9}/doc{i:04d}.jpg",
        "taken_at": f"2026-09-1{i % 9}T02:00:00+00:00",
        "size": len(b) if size is None else size,
        "sha256": hashlib.sha256(b).hexdigest() if sha is None else sha,
        "content_type": "image/jpeg",
        "body": b,
    }


def fake_store(rows: list[dict]):
    """`photos.stats_bq` / `photos.read_sample_bq` / `photos.read_row_bq` の代わり。

    **1行も外へ出ない。** 引く順は本番と同じく「salt で並べ替え」に寄せて、
    枚数だけ本物と同じ形で返す。
    """
    def stats(_c):
        return {"n": len(rows), "paths": len({r["path"] for r in rows}),
                "bytes": sum(int(r["size"]) for r in rows)}

    def sample(_c, n, salt):
        order = sorted(rows, key=lambda r: hashlib.sha256((r["path"] + salt).encode()).digest())
        return order[:n]

    def read_row(_c):
        def read(path):
            for r in rows:
                if path is None or r["path"] == path:
                    return r
            return None
        return read

    return stats, sample, read_row


def run_photo_drill(rows: list[dict], n: int = 5) -> tuple[int, str]:
    """`restore.py --photo` を、偽の置き場に当てて1回回す。"""
    from backup import photos, restore  # noqa: PLC0415

    stats, sample, read_row = fake_store(rows)
    keep = (photos.stats_bq, photos.read_sample_bq, photos.read_row_bq, sys.argv)
    buf = io.StringIO()
    # **logging は `redirect_stdout` では拾えない。** ハンドラは作られた時点の
    # `sys.stdout` を握っているので、袋にも流す枝を1本足す。
    # ここを足さずに「分母がログに在る」を見ると、**いつも空の袋を grep する
    # ことになって、対照が何も言わなくなる**（`docs/island-standards.md` §15）
    tap = logging.StreamHandler(buf)
    tap.setFormatter(logging.Formatter("%(levelname)s - %(message)s"))
    try:
        photos.stats_bq, photos.read_sample_bq, photos.read_row_bq = stats, sample, read_row
        restore.sink.client = lambda: "偽の置き場"
        restore.log.addHandler(tap)
        sys.argv = ["restore.py", "--photo", "--photo-n", str(n)]
        with contextlib.redirect_stdout(buf):
            code = restore.main()
    finally:
        restore.log.removeHandler(tap)
        photos.stats_bq, photos.read_sample_bq, photos.read_row_bq, sys.argv = keep
    return code, buf.getvalue()


# ---------------------------------------------------------------- 3・4. 写真


def check_photo_clean(n: int) -> None:
    print("\n3. 壊していない写しが、先に通る（写真）")
    rows = [photo_row(i) for i in range(n)]
    code, out = run_photo_drill(rows)
    say(code == 0, f"終了コード 0（実際: {code}）")
    say(f"{n} 枚" in out, f"**分母を出す**——置き場の枚数（{n} 枚）がログに在る")
    say("大きさ一致 5 ・指紋一致 5 ・中身が絵 5 ・空 0" in out,
        "何枚を大きさ・指紋・中身まで見たかを出す")
    for ln in out.splitlines():
        if "置き場の写真" in ln or "戻した" in ln or "バイト列が記録" in ln:
            print("       " + ln.split("INFO - ")[-1])


# 壊しかた。(名前, 行を壊す関数, 期待する終了コード)
#
# **どれも「行の中では辻褄が合う」ものを混ぜてある。** 空っぽと HTML は
# `size` も `sha256` もその中身どおりなので、指紋だけ見ていると素通りする
BREAKS = [
    # **真ん中の1バイト。** 頭を潰すと「絵ではない」でも落ちるので、
    # 指紋だけで捕まえられるかが見えない
    ("1バイト違う（頭は絵のまま）",
     lambda r: {**r, "body": r["body"][:600] + bytes([r["body"][600] ^ 0xFF])
                + r["body"][601:]}, 1),
    ("欠けた（途中で切れている）",
     lambda r: {**r, "body": r["body"][: len(r["body"]) // 2]}, 1),
    ("空っぽ（0 バイト・大きさも指紋もそれに合わせてある）",
     lambda r: {**r, "body": b"", "size": 0,
                "sha256": hashlib.sha256(b"").hexdigest()}, 1),
    ("絵ではない（合言葉の切れた URL から返った HTML）",
     lambda r: (lambda b: {**r, "body": b, "size": len(b),
                           "sha256": hashlib.sha256(b).hexdigest()})(
         b"<!doctype html><html><body>403 Forbidden</body></html>"), 1),
]


def check_photo_broken(n: int) -> None:
    print("\n4. 壊した写しで、落ちるか（写真）")
    print(f"     {n} 枚のうち**1枚だけ**を壊す。全部壊すと、"
          "1枚でも見ていれば通ってしまう")
    for label, break_it, want in BREAKS:
        rows = [photo_row(i) for i in range(n)]
        # **いちばん最後に引かれる1枚**を壊す。先頭だけ見て打ち切る作りを弾く
        _, sample, _ = fake_store(rows)
        victim = sample(None, n, dt.date.today().isoformat())[-1]
        rows = [break_it(r) if r is victim else r for r in rows]
        code, out = run_photo_drill(rows)
        hit = [ln for ln in out.splitlines() if ln.startswith("::error::戻せない写真")]
        say(code == want and len(hit) == 1,
            f"{label} → 終了コード {want}（実際: {code} / ::error:: {len(hit)} 行）")
        if hit:
            print("       " + hit[0].replace("::error::", "→ "))

    print("\n4e. 置き場が0枚の晩")
    code, out = run_photo_drill([])
    err = [ln for ln in out.splitlines() if ln.startswith("::error::")]
    say(code == 2, f"0枚は**緑にしない**——終了コード 2（実際: {code}）")
    say(bool(err), f"何が無かったかを言う（{err[:1] or 'なし'}）")
    say("::warning::" not in out, "警告で済ませていない")


# ---------------------------------------------------------------- 偽の Firestore


class FakeRef:
    """書類1枚の在りか。`path` は本物と同じ「データベースからの相対パス」。"""

    def __init__(self, fs, path):
        self.fs, self.path = fs, path
        self.id = path.rsplit("/", 1)[-1]

    def collections(self):
        head = self.path + "/"
        names = sorted({p[len(head):].split("/")[0] for p in self.fs.store if p.startswith(head)})
        return [FakeCollection(self.fs, head + n) for n in names]


class FakeDoc:
    def __init__(self, fs, path, data):
        self.reference = FakeRef(fs, path)
        self.id, self._d = self.reference.id, data

    def to_dict(self):
        return self._d


class FakeCollection:
    def __init__(self, fs, path):
        self.fs, self.path = fs, path
        self.id = path.rsplit("/", 1)[-1]

    def stream(self):
        # **どの深さの入れ物を読んだか**を控える。下の入れ物を親ごとに
        # 問い合わせていないか（代金が遊んだ人の数に比例しないか）を見るため
        self.fs.calls.append(("stream", self.path))
        head, depth = self.path + "/", self.path.count("/") + 1
        return [FakeDoc(self.fs, p, d) for p, d in sorted(self.fs.store.items())
                if p.startswith(head) and p.count("/") == depth]

    def document(self, doc_id):
        return FakeRef(self.fs, f"{self.path}/{doc_id}")


class FakeGroup:
    """`collection_group(名前)`。**どの親の下でも、その名前の入れ物の書類を全部返す**（本物と同じ）。"""

    def __init__(self, fs, sub):
        self.fs, self.sub = fs, sub

    def stream(self):
        return [FakeDoc(self.fs, p, d) for p, d in sorted(self.fs.store.items())
                if p.count("/") >= 3 and p.split("/")[-2] == self.sub]


class FakeBatch:
    """戻し先の Firestore。`twist` で、**書いたつもりの書き損じ**を作れる。"""

    def __init__(self, fs):
        self.fs, self.pending = fs, []

    def set(self, ref, data):
        self.pending.append((ref.path, data))

    def commit(self):
        for path, data in self.pending:
            keep, data = (self.fs.twist or (lambda i, d: (True, d)))(path, data)
            if keep:
                self.fs.store[path] = data
        self.pending = []


class FakeFirestore:
    """`store` は {書類のフルパス: 中身}。上の入れ物も下の入れ物も同じ1枚の辞書に入る。"""

    def __init__(self, store, twist=None):
        self.store, self.twist, self.calls = store, twist, []

    def collections(self):
        return [FakeCollection(self, n) for n in sorted({p.split("/")[0] for p in self.store})]

    def collection(self, name):
        return FakeCollection(self, name)

    def collection_group(self, sub):
        self.calls.append(("group", sub))
        return FakeGroup(self, sub)

    def document(self, path):
        return FakeRef(self, path)

    def batch(self):
        return FakeBatch(self)


@contextlib.contextmanager
def fake_firestore(fs):
    """`from google.cloud import firestore` を偽物に差し替える。

    **`sys.modules` と `google.cloud` の属性の両方**を差す。片方だけだと、
    同じ回のどこかで本物が一度でも読み込まれていたときに本物を掴む
    （掴んだ先は `127.0.0.1:9` で、偽物の判定を何も見ないまま落ちる）
    """
    import google.cloud as gc  # noqa: PLC0415

    m = types.ModuleType("google.cloud.firestore")
    m.Client = lambda project=None, **_kw: fs
    keep_mod = sys.modules.get("google.cloud.firestore")
    keep_attr = gc.__dict__.get("firestore")
    sys.modules["google.cloud.firestore"] = m
    gc.firestore = m
    try:
        yield fs
    finally:
        if keep_mod is None:
            sys.modules.pop("google.cloud.firestore", None)
        else:
            sys.modules["google.cloud.firestore"] = keep_mod
        if keep_attr is None:
            gc.__dict__.pop("firestore", None)
        else:
            gc.firestore = keep_attr


def snapshot_rows(n: int) -> list[dict]:
    from backup import codec  # noqa: PLC0415

    rows = []
    for i in range(n):
        data = {"text": f"島のひとこと {i}", "n": i, "blob": b"\x01\x02"}
        rows.append({
            "collection": "islandNotes",
            "doc_id": f"note{i:03d}",
            "doc_json": codec.data_json(data),
            "digest": codec.digest(f"note{i:03d}", data),
            "taken_at": _FakeTs(),
        })
    return rows


class _FakeTs:
    def isoformat(self):
        return "2026-09-17T02:00:00+00:00"


class FakeBQ:
    """`restore.py --list` が読む置き場。**渡された絞りの値を控える**だけ。"""

    def __init__(self, rows):
        self.rows, self.params = rows, []

    def query(self, _q, job_config=None, location=None):
        self.params += [(p.name, p.value) for p in (job_config.query_parameters or [])]
        want = dict(self.params).get("c")
        hit = [r for r in self.rows if want is None or r["collection"] == want]
        return types.SimpleNamespace(result=lambda: hit)


def tapped(logger, buf):
    """**logging は `redirect_stdout` では拾えない**（ハンドラが作られた時点の
    `sys.stdout` を握っている）。袋にも流す枝を1本足す。"""
    tap = logging.StreamHandler(buf)
    tap.setFormatter(logging.Formatter("%(levelname)s - %(message)s"))
    logger.addHandler(tap)
    return tap


def run_collection_drill(rows, twist=None, env=None, collection="islandNotes",
                         store=None, apply=True, extra=None, bq=None):
    """`restore.py --collection <名前> --apply` を、偽の戻し先に当てる。

    引いてくる側（BigQuery）と戻す側（Firestore）の**両方**が偽物。
    見るのは**突き合わせの判定**そのもの——「件数だけ合っていて中身が違う」を
    通さないか。退避の行は `collection` が同じものだけ引く（本物の絞りと同じ）。

    返すのは (終了コード, 出力とログ, 戻し先の偽物)。
    """
    from backup import restore  # noqa: PLC0415

    fs = FakeFirestore({} if store is None else store, twist)
    keep_read, keep_argv, keep_client = restore.read_snapshot, sys.argv, restore.sink.client
    keep_env = {k: os.environ.get(k) for k in ("FIRESTORE_EMULATOR_HOST",
                                               "RESTORE_TO_PRODUCTION")}
    buf = io.StringIO()
    tap = tapped(restore.log, buf)
    try:
        restore.read_snapshot = lambda c, col, at, table=None: [
            {**r, "taken_at": _FakeTs()} for r in rows if r["collection"] == col]
        restore.sink.client = (lambda: bq) if bq is not None else (lambda: "偽の置き場")
        os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:9"
        os.environ.pop("RESTORE_TO_PRODUCTION", None)
        for k, v in (env or {}).items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        sys.argv = (["restore.py", "--collection", collection]
                    + (["--apply"] if apply else []) + (extra or []))
        with fake_firestore(fs), contextlib.redirect_stdout(buf):
            try:
                code = restore.main()
            except SystemExit as e:                      # target() の関所
                code = e.code
    finally:
        restore.log.removeHandler(tap)
        restore.read_snapshot, sys.argv, restore.sink.client = keep_read, keep_argv, keep_client
        for k, v in keep_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
    return code, buf.getvalue(), fs


# ---------------------------------------------------------------- 5・6. コレクション


def check_collection(n: int) -> None:
    print("\n5. 戻したのに中身が違うコレクションで、落ちるか")
    rows = snapshot_rows(n)

    code, _, _ = run_collection_drill(rows)
    say(code == 0, f"壊していない写しが**先に**通る（終了コード {code}）")

    # 件数は合うが、1件だけ中身が違う。**いちばん通しやすい壊れかた**
    def bend(doc_id, data):
        return True, ({**data, "n": -999} if doc_id.endswith("2") else data)
    code, _, _ = run_collection_drill(rows, twist=bend)
    say(code == 1, f"件数は合うが1件だけ中身が違う → 落ちる（終了コード {code}）")

    # 1件が書けていない
    def drop(doc_id, data):
        return (not doc_id.endswith("3")), data
    code, _, _ = run_collection_drill(rows, twist=drop)
    say(code == 1, f"1件だけ書けていない → 落ちる（終了コード {code}）")

    print("\n6. 本番へ書く道に、合言葉の関所が立っているか")
    code, _, _ = run_collection_drill(
        rows, env={"FIRESTORE_EMULATOR_HOST": None, "RESTORE_TO_PRODUCTION": None})
    say(code == 2, f"エミュレータでも合言葉でもないと、書く前に止まる（終了コード {code}）")
    code, _, _ = run_collection_drill(
        rows, env={"FIRESTORE_EMULATOR_HOST": None,
                   "RESTORE_TO_PRODUCTION": "yes-i-mean-it"})
    say(code == 0, f"合言葉を渡したときだけ通る（終了コード {code}）")


# ---------------------------------------------------------------- 7. 下の入れ物

# 偽の uid。**ログに出ていないか**を、この字で探す（下の入れ物のパスには uid が入る）
FAKE_UID = "fake-uid-7f3a"


def game_store() -> dict:
    """島のくらしの形をなぞった、偽の本番。親と下の入れ物が同じ辞書に入る。"""
    a, b = f"isle_{FAKE_UID}-a", f"isle_{FAKE_UID}-b"
    at = dt.datetime(2026, 12, 8, 2, 0, tzinfo=dt.timezone.utc)
    lot = {"usable": True, "grantedAt": 1, "expiresAt": 2}
    return {
        "islandNotes/n1": {"text": "ひとこと"},
        f"gamePlayers/{a}": {"coins": 10, "jewelDebt": 0},
        f"gamePlayers/{a}/jewels/tip_cs_fake1": {**lot, "n": 3, "left": 2, "source": "tip"},
        f"gamePlayers/{a}/jewels/test_op1": {**lot, "n": 1, "left": 0, "source": "test",
                                             "usable": False},
        f"gamePlayers/{b}": {"coins": 4, "jewelDebt": 1},
        f"gamePlayers/{b}/jewels/operator_op2": {**lot, "n": 2, "left": 2, "source": "operator"},
        "gameIsland/isle": {"island": "isle", "cooks": {"soup": 7}, "open": {"stove2": 1},
                            "rolledAt": 1},
        # **時刻の型も通す。** 字に落ちて戻ると、指紋が合わずに落ちる
        "gameIsland/isle/shards/0": {"cooks": {"soup": 3}, "at": at},
        "gameIsland/isle/shards/1": {"cooks": {"soup": 4}, "at": at},
        "islandCharacter/c1": {"name": "x"},
        "islandCharacter/c1/wardrobe/o1": {"slot": "outfit", "name": "冬"},
    }


def run_dump(store):
    """`run.py` の `dump_firestore` を偽の本番に当てる。返すのは (まとめ, 行, 出力とログ, 偽物)。"""
    from backup import run  # noqa: PLC0415

    fs = FakeFirestore(store)
    rows, out = io.StringIO(), io.StringIO()
    tap = tapped(run.log, out)
    try:
        with fake_firestore(fs), contextlib.redirect_stdout(out):
            summary = run.dump_firestore(False, "2026-12-08T02:00:00+00:00", rows)
    finally:
        run.log.removeHandler(tap)
    return summary, [json.loads(ln) for ln in rows.getvalue().splitlines()], out.getvalue(), fs


def check_subs() -> None:
    from backup import plan  # noqa: PLC0415

    print("\n7. 下の入れ物（サブコレクション）が、取れて・戻せて・知らないものは知らせるか")
    src = game_store()
    summary, rows, out, fs = run_dump(src)
    logs = [out]
    want = {pat: sorted(p for p in src if plan.shape_of(p) == pat) for pat in plan.SUBS}
    jew, shards = "gamePlayers/*/jewels", "gameIsland/*/shards"

    print("\n7a. 取って戻す（**壊していない写しが先に通る**）")
    for pat, paths in want.items():
        got = sorted(r["doc_id"] for r in rows if r["collection"] == pat)
        say(bool(paths) and got == paths,
            f"{pat}: {len(paths)} 件が、フルパスを書類IDにして退避の行になる（実際 {len(got)} 件）")
    nsub = sum(len(v) for v in want.values())
    say(summary.get("subs") == {k: len(v) for k, v in want.items()}
        and summary.get("sub_docs") == nsub,
        f"下の入れ物の件数がまとめに入る（`sub_docs` {summary.get('sub_docs')} / 期待 {nsub}）")
    say(summary["docs"] == len(rows),
        f"まとめの件数 = 書き出した行（{summary['docs']} / {len(rows)}）——載せたあとの突き合わせに入る")
    groups = [c for c in fs.calls if c[0] == "group"]
    deep = [c for c in fs.calls if c[0] == "stream" and "/" in c[1]]
    say(len(groups) == len(plan.SUBS) and not deep,
        f"かたちごとに collection_group 1本（{len(groups)} 本）・親の書類ごとの問い合わせ "
        f"{len(deep)} 本")
    say("サブコレクションが増えています" not in out, "取っているかたちでは、見張りが鳴らない")

    for pat, paths in want.items():
        code, log_out, dst = run_collection_drill(rows, collection=pat)
        logs.append(log_out)
        same = set(dst.store) == set(paths) and all(dst.store[p] == src[p] for p in paths)
        say(code == 0 and same and "件数も中身も一致しました" in log_out,
            f"{pat}: 空の戻し先へ戻して、フルパスの場所に同じ中身（終了コード {code}）")

    # 下見の4つの数。そのまま・違う・足す・戻し先にだけある、を1件ずつ作る
    pre = {p: src[p] for p in want[jew]}
    pre[want[jew][1]] = {**src[want[jew][1]], "left": 99}
    del pre[want[jew][2]]
    pre[f"gamePlayers/isle_{FAKE_UID}-c/jewels/test_x"] = {"n": 1}
    # 同じ名前の、別の親の下。**数えない**（数えると「戻し先にだけある」が2になる）
    pre["islandNotes/n1/jewels/j1"] = {"n": 1}
    before = dict(pre)
    code, log_out, dst = run_collection_drill(rows, collection=jew, store=pre, apply=False)
    logs.append(log_out)
    say(code == 0 and dst.store == before
        and "そのまま 1 / 中身が違う 1 / 無いので足す 1 / 退避に無いのに戻し先にある 1" in log_out,
        f"下見: 4つの数を1件ずつ数えて、1件も書かない（終了コード {code}）")

    bq = FakeBQ([{"taken_at": _FakeTs(), "collection": jew, "n": 3},
                 {"taken_at": _FakeTs(), "collection": "islandNotes", "n": 1}])
    code, log_out, _ = run_collection_drill(rows, collection=jew, apply=False,
                                            extra=["--list"], bq=bq)
    logs.append(log_out)
    say(code == 0 and ("c", jew) in bq.params and jew in log_out
        and "islandNotes" not in log_out,
        f"`--list --collection '{jew}'`: そのかたちの世代だけ並ぶ（終了コード {code}）")

    print("\n7b. 壊した戻し先で、落ちるか")

    def bend(path, data):
        return True, ({**data, "cooks": {"soup": 0}} if path.endswith("shards/1") else data)
    code, log_out, _ = run_collection_drill(rows, collection=shards, twist=bend)
    logs.append(log_out)
    say(code == 1, f"数え札1枚だけ中身が違う（件数は合う）→ 落ちる（終了コード {code}）")

    def drop(path, data):
        return (not path.endswith("operator_op2")), data
    code, log_out, _ = run_collection_drill(rows, collection=jew, twist=drop)
    logs.append(log_out)
    say(code == 1, f"ジュエル1件だけ書けていない → 落ちる（終了コード {code}）")

    stray = [r for r in rows if r["collection"] == jew]
    stray = [{**stray[0], "doc_id": "islandNotes/n1"}] + stray[1:]
    code, log_out, dst = run_collection_drill(stray, collection=jew)
    logs.append(log_out)
    say(code == 2 and not dst.store,
        f"退避の行がかたちの外を指す → 1件も書かずに止まる（終了コード {code} / 書いた "
        f"{len(dst.store)} 件）")

    print("\n7c. 分類していない下の入れ物は、まだ知らせるか")
    odd = {**src,
           # 親の下の新しい入れ物（見張りが頭の数件で見つける）
           f"gamePlayers/isle_{FAKE_UID}-a/pets/p1": {"name": "x"},
           # 同じ名前の、別の親の下（collection_group が一緒に返してくる）
           "islandNotes/n1/jewels/j1": {"n": 1}}
    _, rows2, out2, _ = run_dump(odd)
    logs.append(out2)
    warn = [ln for ln in out2.splitlines()
            if ln.startswith("::warning::サブコレクションが増えています")]
    say(len(warn) == 1 and "gamePlayers/*/pets" in warn[0] and "islandNotes/*/jewels" in warn[0],
        f"知らないかたち2つで `::warning::` が鳴る（{len(warn)} 行）")
    say(bool(warn) and all(k not in warn[0] for k in plan.SUBS),
        "鳴る字に、取っているかたちは混ざらない")
    say(sorted(r["doc_id"] for r in rows2 if r["collection"] == jew) == want[jew],
        "同じ名前の別の親の下のものは、ジュエルの台帳に混ざらない")

    say(all(FAKE_UID not in s for s in logs),
        f"7 のどの出力にも uid が出ない（{len(logs)} 回ぶんの出力とログ）")


# ---------------------------------------------------------------- 回す


def main() -> int:
    if not YML.exists():
        print(f"::error::{YML} が見つかりません。数えるものがありません")
        return 2
    os.environ.setdefault("BQ_PROJECT_ID", "demo-drill-selftest")

    check_wiring()
    check_admin_verify()
    check_mode()

    n = 5
    check_photo_clean(n)
    check_photo_broken(n)
    check_collection(6)
    check_subs()

    print()
    if not checks:
        print("::error::1件も見ていません（数えるものが無い）")
        return 2
    if fails:
        print(f"{checks} 件みて、落ちたのは {len(fails)} 件")
        for f in fails:
            print("  - " + f)
        return 1
    print(f"{checks} 件みて、落ちたのは 0 件")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
