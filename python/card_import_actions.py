"""写真の取り込み（Google フォト → あやと島カード）の、Actions 側。

    python3 python/card_import_actions.py   # モードは環境変数 IN_MODE（ワークフローが渡す）

仕様は `docs/card-import.md`（2章の置き場と状態の決まり）。
ワークフローは `.github/workflows/card_import.yml`（workflow_dispatch だけ）。
作業箱から URL をもらう道具は `python/card_import_url.py`。

| モード | 何をする |
| --- | --- |
| `url` | 受け取り口（tar 1本ぶん）への署名付き PUT URL を1本作り、**依頼の公開鍵で包んで**作業枝に置く |
| `ingest` | tar を開いて manifest を検め、候補を私有の置き場（Functions 経由）と Firestore に置く。tar は消す |
| `url-link` | 共有リンク1行の受け取り口（`<回>.link`）への署名付き PUT URL を、`url` と同じく包んで置く |
| `album` | 受け取り口の共有リンクから写真と動画を落とし、写真は数えて選んで `ingest` と同じ道で候補にし、全部をショートの素材の置き場に置いて目録を作る（`docs/card-import.md` 7章） |
| `footage` | `album` から候補づくりを抜いたもの。**ショートの素材だけ**にして目録を作り、`/cards/import` に書かない（ショートの回の共有リンク） |
| `footage-take` | 目録の素材を撮影の素材の ID に載せる（音なしの作業用を `footage/<sha256>` へ・台帳の行を作業枝へ。`card_import/take.py`） |
| `album-keep` | 素材の台帳の共有アルバムの URL（「鍵 URL」の行）を私有の `footage/albums/<鍵>.link` に覚える（`card_import/need.py`） |
| `footage-need` | 素材の台帳の、使うと決めた1本だけを覚えたアルバムから落とし、`footage-take` と同じ形で返す（`card_import/need.py`） |
| `labels` | 認識合わせの答えと外したものを `{sha: "yes"|"no"|"excluded"}` で job summary に出す |
| `status` | 回ごとの範囲・数・状態の内訳を job summary に表で出す |

## このリポジトリは公開で、Actions のログも誰でも読める

**ログ・job summary・成果物に写真を置かない。** URL も出さない（持っている人なら誰でも
上げられる鍵なので、`tools/shorts/preview/serve.py` と同じく公開鍵で包んで作業枝に置く）。
ログに出すのは数だけ。summary に出すのは sha（元の写真ファイルの SHA-256。中身は
何も分からない）と数と日付の範囲だけ。

## 受け取り口は Firebase の置き場ではない

Actions のサービスアカウントは、Firebase の既定の置き場に**権限が1つも無い**
（`docs/island-misses.md` #61・#283。`python/admin/_owner.py` の頭）。そこへの署名付き URL を
作っても、上げると 403 になる。だから

- tar の受け取り口は、Actions が `roles/storage.admin` を持っている非公開バケット
  （`live-streaming-d3cac-shorts-preview`、#938）の `transfer/cardimport/` に置く。
  `transfer/` は**1日で消える**決まりが掛かっている（`tools/shorts/preview/gcs.py`）ので、
  取り込みが走らなかった tar も置き去りにならない
- 候補の本体（`cardImport/cand/` `thumb/`）は Firebase の置き場に要る（登録と一覧の口が
  Functions から読む）。**Functions に頼んで置く**（`POST /island-api/cardimport/put`。
  キャラクターの移行と同じ道）
"""

from __future__ import annotations

import base64
import datetime as dt
import json
import os
import re
import sys
import tarfile
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent

PROJECT = "live-streaming-d3cac"
# Actions が持っている非公開バケット（tools/shorts/preview/gcs.py の BUCKET）
INBOX_BUCKET = f"{PROJECT}-shorts-preview"
# `transfer/` は1日で消える（gcs.py の TRANSFER_DAYS）。その下に置く
INBOX_PREFIX = "transfer/cardimport/"
PUT_TTL = dt.timedelta(hours=1)

IMPORT = "islandCardImport"
RUNS = "islandCardImportRuns"

SHA = re.compile(r"^[0-9a-f]{64}$")
# functions/src/cardImport.ts の BATCH と同じ形
BATCH = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
NONCE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
MEMBER = re.compile(r"^([0-9a-f]{64})(\.t)?\.webp$")
KINDS = ("candidate", "calib")
STATUSES = ("candidate", "calib", "excluded", "registering", "registered", "failed", "withdrawn")
# 取り込みが**書き換えない**状態（2章）。あやとが外したもの・登録したもの・登録中のもの
PROTECTED = ("registered", "registering", "excluded")
# 同じ回の新しい manifest から消えたら withdrawn に落とすもの
WITHDRAWABLE = ("candidate", "calib", "failed")
# 写真の位置・元の名前を思わせる欄。**来たら回ごと断る**（2章「入れない」）
FORBIDDEN = {"lat", "lng", "lon", "latitude", "longitude", "gps", "geo", "location", "place",
             "path", "file", "filename", "name", "src", "original", "exif"}

MAX_TAR = 4 * 1024 ** 3
MAX_ITEMS = 5000
MAX_MANIFEST = 32 * 1024 * 1024
# functions/src/cardImport.ts の CAND_MIN / CAND_MAX / THUMB_MAX と同じ
CAND_MIN, CAND_MAX = 1024, 4 * 1024 * 1024
THUMB_MIN, THUMB_MAX = 64, 600 * 1024
# Firestore のまとめ書きは500まで。余裕をみて切る
CHUNK = 400


class Bad(Exception):
    """manifest・tar・入力が約束と違う。**回ごと断る**（半分だけ入れない）。"""


def log(msg: str) -> None:
    # 公開のログ。数と段だけを出す
    print(msg, flush=True)


def summary(md: str) -> None:
    p = os.environ.get("GITHUB_STEP_SUMMARY")
    if p:
        with open(p, "a", encoding="utf-8") as f:
            f.write(md.rstrip() + "\n")
    else:
        print(md)


def inbox_object(batch: str) -> str:
    if not BATCH.match(batch or ""):
        raise Bad(f"batch の形が違う: {batch!r}（英数字と . _ - で64字まで）")
    return f"{INBOX_PREFIX}{batch}.tar"


def link_object(batch: str) -> str:
    """共有リンク1行の受け取り口。tar と同じ `transfer/`（1日で消える）。**中身は出さない。**"""
    inbox_object(batch)
    return f"{INBOX_PREFIX}{batch}.link"


def is_day(s) -> bool:
    if not isinstance(s, str) or not re.match(r"^\d{4}-\d{2}-\d{2}$", s):
        return False
    try:
        dt.date.fromisoformat(s)
        return True
    except ValueError:
        return False


def is_webp(b: bytes) -> bool:
    return len(b) >= 12 and b[:4] == b"RIFF" and b[8:12] == b"WEBP"


def _short(v, n: int) -> str:
    return re.sub(r"[\x00-\x1f\x7f]", " ", str(v if v is not None else ""))[:n]


def _int(v, lo: int, hi: int) -> int:
    try:
        n = int(v)
    except (TypeError, ValueError):
        raise Bad(f"数でない: {v!r}") from None
    if not lo <= n <= hi:
        raise Bad(f"範囲の外: {n}")
    return n


# ---------------------------------------------------------------- tar と manifest

def read_tar(path: Path) -> tuple[dict, dict[str, dict[str, bytes]]]:
    """tar を開いて (manifest, {sha: {"cand": 中身, "thumb": 中身}})。

    **ふつうのファイルだけ・決まった名前だけ**を受ける。リンク・ディレクトリの外へ出る名前・
    知らない名前が1つでもあれば回ごと断る（展開はしない。中身はメモリで読む）。
    """
    if path.stat().st_size > MAX_TAR:
        raise Bad(f"tar が大きすぎる（{path.stat().st_size} バイト）")
    try:
        return _read_tar(path)
    except (tarfile.TarError, UnicodeDecodeError, json.JSONDecodeError) as e:
        raise Bad(f"tar か manifest.json が読めない（{type(e).__name__}）") from None


def _read_tar(path: Path) -> tuple[dict, dict[str, dict[str, bytes]]]:
    manifest = None
    files: dict[str, dict[str, bytes]] = {}
    with tarfile.open(path, mode="r:") as tf:
        for m in tf:
            name = m.name[2:] if m.name.startswith("./") else m.name
            if m.isdir() and name in ("", "."):
                continue
            if not m.isreg():
                raise Bad("tar にふつうのファイルでないものがある（リンク・ディレクトリなど）")
            if name == "manifest.json":
                if manifest is not None or m.size > MAX_MANIFEST:
                    raise Bad("manifest.json が2つある・大きすぎる")
                manifest = json.loads(tf.extractfile(m).read().decode("utf-8"))
                continue
            hit = MEMBER.match(name)
            if not hit:
                # 名前は出さない（元のファイル名が混ざっているかもしれない）
                raise Bad("tar に約束に無い名前のファイルがある")
            sha, thumb = hit.group(1), bool(hit.group(2))
            lo, hi = (THUMB_MIN, THUMB_MAX) if thumb else (CAND_MIN, CAND_MAX)
            if not lo <= m.size <= hi:
                raise Bad(f"{sha[:12]}… の{'一覧用' if thumb else '本体'}の大きさが範囲の外（{m.size}）")
            data = tf.extractfile(m).read()
            if not is_webp(data):
                raise Bad(f"{sha[:12]}… の{'一覧用' if thumb else '本体'}が webp でない")
            slot = files.setdefault(sha, {})
            key = "thumb" if thumb else "cand"
            if key in slot:
                raise Bad(f"{sha[:12]}… が2つある")
            slot[key] = data
    if manifest is None:
        raise Bad("tar に manifest.json が無い")
    return manifest, files


def check_manifest(m: dict, batch: str, files: dict[str, dict[str, bytes]]) -> dict:
    """manifest を検めて、**Firestore に書いてよい欄だけ**に絞ったものを返す。"""
    if not isinstance(m, dict):
        raise Bad("manifest がオブジェクトでない")
    if m.get("batch") != batch:
        raise Bad("manifest の batch が、頼まれた batch と違う")
    rng = m.get("range") or {}
    if not (is_day(rng.get("from")) and is_day(rng.get("to")) and rng["from"] <= rng["to"]):
        raise Bad("range の from / to が日付でない・逆")
    missing = []
    for x in m.get("missing") or []:
        if not (isinstance(x, dict) and is_day(x.get("from")) and is_day(x.get("to"))):
            raise Bad("missing の from / to が日付でない")
        missing.append({"from": x["from"], "to": x["to"], "why": _short(x.get("why"), 120)})
    counts = {}
    for k, v in (m.get("counts") or {}).items():
        if not re.match(r"^[A-Za-z][A-Za-z0-9]{0,31}$", str(k)):
            raise Bad("counts の名前が変")
        counts[str(k)] = _int(v, 0, 10 ** 7)
    items = m.get("items")
    if not isinstance(items, list) or not items or len(items) > MAX_ITEMS:
        raise Bad(f"items が空・{MAX_ITEMS}を超える")
    out_items = []
    seen = set()
    for it in items:
        if not isinstance(it, dict):
            raise Bad("items の中にオブジェクトでないものがある")
        bad_keys = {k.lower() for k in it} & FORBIDDEN
        if bad_keys:
            raise Bad(f"items に入れない約束の欄がある: {sorted(bad_keys)}（位置・名前・道は入れない）")
        sha = it.get("sha")
        if not isinstance(sha, str) or not SHA.match(sha):
            raise Bad("sha が64桁の16進でない")
        if sha in seen:
            raise Bad(f"{sha[:12]}… が items に2回ある")
        seen.add(sha)
        if not is_day(it.get("day")):
            raise Bad(f"{sha[:12]}… の day が日付でない")
        if it.get("kind") not in KINDS:
            raise Bad(f"{sha[:12]}… の kind が candidate / calib でない")
        slot = files.get(sha) or {}
        if "cand" not in slot or "thumb" not in slot:
            raise Bad(f"{sha[:12]}… の本体か一覧用が tar に無い")
        reasons = it.get("reasons") or []
        if not isinstance(reasons, list):
            raise Bad(f"{sha[:12]}… の reasons が並びでない")
        try:
            score = float(it.get("score") or 0)
        except (TypeError, ValueError):
            raise Bad(f"{sha[:12]}… の score が数でない") from None
        out_items.append({
            "sha": sha,
            "kind": it["kind"],
            "day": it["day"],
            "takenAt": _short(it.get("takenAt"), 40),
            "w": _int(it.get("w") or 0, 0, 20000), "h": _int(it.get("h") or 0, 0, 20000),
            "tw": _int(it.get("tw") or 0, 0, 20000), "th": _int(it.get("th") or 0, 0, 20000),
            "category": _short(it.get("category"), 32),
            "score": score,
            "group": _short(it.get("group"), 40),
            "ambiguous": it.get("ambiguous") is True,
            "reasons": [_short(r, 80) for r in reasons[:12]],
        })
    extra = set(files) - seen
    if extra:
        raise Bad(f"manifest に無い写真が tar に {len(extra)}枚ある")
    return {"batch": batch, "source": _short(m.get("source"), 32),
            "range": {"from": rng["from"], "to": rng["to"]}, "missing": missing,
            "counts": counts, "items": out_items}


# ---------------------------------------------------------------- 状態の決まり（2章）

def plan(man: dict, existing: dict[str, dict | None], batch_docs: dict[str, dict],
         now: int) -> dict:
    """何を書くか。**書く前に全部決める**（決まりはここ1か所）。

    - `registered` `registering` `excluded` の書類には**1文字も触らない**
    - それ以外（無い・candidate・calib・failed・withdrawn）は manifest の中身で上書きする。
      `calibAnswer` と `imageId` は触らない（merge で書くので残る）
    - 同じ batch で、新しい manifest から消えた candidate / calib / failed は `withdrawn`
    """
    sets: dict[str, dict] = {}
    uploads: list[str] = []
    kept: dict[str, int] = {}
    shas = set()
    for it in man["items"]:
        sha = it["sha"]
        shas.add(sha)
        cur = existing.get(sha)
        st = (cur or {}).get("status")
        if st in PROTECTED:
            kept[st] = kept.get(st, 0) + 1
            # 外したものは画面から戻せる。戻したときに本体が要るので、置き直しはする
            if st == "excluded":
                uploads.append(sha)
            continue
        fields = {k: it[k] for k in ("day", "takenAt", "w", "h", "tw", "th", "category",
                                     "score", "group", "ambiguous", "reasons")}
        fields.update(batch=man["batch"], status=it["kind"], error=None, updatedAt=now)
        if cur is None:
            fields["createdAt"] = now
        sets[sha] = fields
        uploads.append(sha)
    withdraw = sorted(s for s, d in batch_docs.items()
                      if s not in shas and (d or {}).get("status") in WITHDRAWABLE)
    return {"sets": sets, "uploads": uploads, "withdraw": withdraw, "kept": kept}


def labels_of(docs: dict[str, dict]) -> dict[str, str]:
    """`{sha: "yes"|"no"|"excluded"}`。**sha と答えのほかは何も出さない。**"""
    out = {}
    for sha, d in sorted(docs.items()):
        if not SHA.match(sha):
            continue
        if d.get("status") == "excluded":
            out[sha] = "excluded"
        elif d.get("calibAnswer") in ("yes", "no"):
            out[sha] = d["calibAnswer"]
    return out


def status_md(runs: dict[str, dict], docs: dict[str, dict]) -> str:
    by: dict[str, dict[str, int]] = {}
    for d in docs.values():
        b = str(d.get("batch") or "?")
        st = str(d.get("status") or "?")
        by.setdefault(b, {})
        by[b][st] = by[b].get(st, 0) + 1
    order = sorted(set(runs) | set(by),
                   key=lambda b: -(runs.get(b, {}).get("createdAt") or 0))
    cols = list(STATUSES)
    lines = ["## 写真の取り込み", "",
             "| 回 | 範囲 | 選んだ | " + " | ".join(cols) + " | 登録した日 |",
             "| --- | --- | ---: | " + " | ".join("---:" for _ in cols) + " | --- |"]
    for b in order:
        r = runs.get(b, {})
        rng = r.get("range") or {}
        span = f"{rng.get('from', '?')} 〜 {rng.get('to', '?')}" if rng else "—"
        cnt = by.get(b, {})
        reg = r.get("registeredAt")
        when = (dt.datetime.fromtimestamp(reg / 1000, dt.timezone(dt.timedelta(hours=9)))
                .strftime("%Y-%m-%d") if reg else "—")
        name = b if BATCH.match(b) else "?"
        lines.append(f"| {name} | {span} | {r.get('items', '—')} | "
                     + " | ".join(str(cnt.get(c, 0)) for c in cols) + f" | {when} |")
    if not order:
        lines.append("| （まだ1回も無い） |" + " |" * (len(cols) + 3))
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------- Firestore（本物）

class FsStore:
    """Firestore に触るところ。selftest は同じ形の偽物を渡す。"""

    def __init__(self, client=None):
        if client is None:
            from google.cloud import firestore
            client = firestore.Client(project=PROJECT)
        self.c = client

    def _by(self, col: str, field: str, value) -> dict[str, dict]:
        from google.cloud.firestore_v1.base_query import FieldFilter
        q = self.c.collection(col).where(filter=FieldFilter(field, "==", value))
        return {d.id: d.to_dict() or {} for d in q.stream()}

    def get_many(self, shas: list[str]) -> dict[str, dict | None]:
        out: dict[str, dict | None] = {}
        col = self.c.collection(IMPORT)
        for i in range(0, len(shas), 300):
            for snap in self.c.get_all([col.document(s) for s in shas[i:i + 300]]):
                out[snap.id] = snap.to_dict() if snap.exists else None
        return out

    def by_batch(self, batch: str) -> dict[str, dict]:
        return self._by(IMPORT, "batch", batch)

    def all_items(self) -> dict[str, dict]:
        return {d.id: d.to_dict() or {} for d in self.c.collection(IMPORT).stream()}

    def runs(self) -> dict[str, dict]:
        return {d.id: d.to_dict() or {} for d in self.c.collection(RUNS).stream()}

    def write(self, sets: dict[str, dict], withdraw: list[str], now: int) -> None:
        col = self.c.collection(IMPORT)
        ops = [("set", s, f) for s, f in sets.items()] + [("w", s, None) for s in withdraw]
        for i in range(0, len(ops), CHUNK):
            b = self.c.batch()
            for kind, sha, f in ops[i:i + CHUNK]:
                if kind == "set":
                    b.set(col.document(sha), f, merge=True)
                else:
                    b.update(col.document(sha), {"status": "withdrawn", "updatedAt": now})
            b.commit()

    def set_run(self, batch: str, fields: dict) -> None:
        self.c.collection(RUNS).document(batch).set(fields, merge=True)

    def get_run(self, batch: str) -> dict | None:
        s = self.c.collection(RUNS).document(batch).get()
        return s.to_dict() if s.exists else None


# ---------------------------------------------------------------- 取り込み

def ingest_core(tar: Path, batch: str, store, upload, now: int | None = None) -> dict:
    """tar → 検め → 置き場 → Firestore。`upload(sha, cand, thumb)` は置けたら True。

    **置き場に置けなかった1枚は、候補として書かない**（画面に中身の無い1枚が並ぶ）。
    1枚でも置けなければ tar を残す（呼ぶ側が消さない）ために、結果に数を返す。
    """
    now = now or int(time.time() * 1000)
    m, files = read_tar(tar)
    man = check_manifest(m, batch, files)
    shas = [it["sha"] for it in man["items"]]
    existing = store.get_many(shas)
    batch_docs = store.by_batch(batch)
    p = plan(man, existing, batch_docs, now)
    failed = []
    for i, sha in enumerate(p["uploads"], 1):
        if not upload(sha, files[sha]["cand"], files[sha]["thumb"]):
            failed.append(sha)
        if i % 50 == 0:
            log(f"  置いた {i}/{len(p['uploads'])}")
    sets = {s: f for s, f in p["sets"].items() if s not in failed}
    store.write(sets, p["withdraw"], now)
    run = store.get_run(batch)
    fields = {"range": man["range"], "missing": man["missing"], "counts": man["counts"],
              "source": man["source"], "items": len(man["items"]), "updatedAt": now}
    if not run or not run.get("createdAt"):
        fields["createdAt"] = now
    store.set_run(batch, fields)
    by_kind: dict[str, int] = {}
    for s, f in sets.items():
        by_kind[f["status"]] = by_kind.get(f["status"], 0) + 1
    return {"items": len(man["items"]), "written": by_kind, "kept": p["kept"],
            "withdrawn": len(p["withdraw"]), "uploaded": len(p["uploads"]) - len(failed),
            "uploadFailed": len(failed)}


def api_uploader():
    """Functions の `POST /cardimport/put` に、あやとの札で頼む（`python/admin/_owner.py`）。"""
    import requests
    sys.path.insert(0, str(HERE / "admin"))
    from _owner import API_BASE, owner_token  # noqa: E402

    token = owner_token(FsStore().c)
    sess = requests.Session()

    def up(sha: str, cand: bytes, thumb: bytes) -> bool:
        body = {"sha": sha, "cand": base64.b64encode(cand).decode("ascii"),
                "thumb": base64.b64encode(thumb).decode("ascii")}
        for i in range(3):
            try:
                r = sess.post(f"{API_BASE}/cardimport/put", json=body, timeout=120,
                              headers={"authorization": f"Bearer {token}"})
                if r.status_code == 200:
                    return True
                # 本文は出さない。状態番号だけ
                log(f"  !! 置けなかった {sha[:12]}…: HTTP {r.status_code}")
                if r.status_code < 500:
                    return False
            except requests.RequestException as e:
                log(f"  !! 置けなかった {sha[:12]}…: {type(e).__name__}")
            time.sleep(2 + 3 * i)
        return False

    return up


def gcs_bucket():
    import google.auth
    from google.cloud import storage

    creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
    return storage.Client(project=PROJECT, credentials=creds).bucket(INBOX_BUCKET)


def mode_ingest(batch: str) -> int:
    obj = inbox_object(batch)
    blob = gcs_bucket().blob(obj)
    if not blob.exists():
        raise Bad("受け取り口に tar が無い（上げ終わっていない・1日たって消えた・batch 違い）")
    with tempfile.TemporaryDirectory(dir=os.environ.get("RUNNER_TEMP")) as td:
        tar = Path(td) / "in.tar"
        blob.download_to_filename(str(tar))
        log(f"tar を受け取った（{tar.stat().st_size // 1024 // 1024}MB）")
        res = ingest_core(tar, batch, FsStore(), api_uploader())
    log("取り込んだ: " + json.dumps(res, ensure_ascii=False))
    summary("\n".join([
        f"## 写真の取り込み `{batch}`", "",
        "| 何 | 数 |", "| --- | ---: |",
        f"| manifest の写真 | {res['items']} |",
        *[f"| 書いた（{k}） | {v} |" for k, v in sorted(res["written"].items())],
        *[f"| 触らなかった（{k}） | {v} |" for k, v in sorted(res["kept"].items())],
        f"| 取り下げた（withdrawn） | {res['withdrawn']} |",
        f"| 置き場に置けなかった | {res['uploadFailed']} |",
    ]))
    if res["uploadFailed"]:
        log("::error::置けなかった写真がある。tar は残した（1日で消える。その前に流し直す）")
        return 1
    blob.delete()
    log("tar を消した")
    return 0


# ---------------------------------------------------------------- 受け取り口の URL（url）

def sign_put(batch: str, what: str = "tar") -> dict:
    obj = link_object(batch) if what == "link" else inbox_object(batch)
    blob = gcs_bucket().blob(obj)
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    url = blob.generate_signed_url(version="v4", method="PUT", expiration=PUT_TTL)
    return {"format": "card-import-inbox/1", "batch": batch, "bucket": INBOX_BUCKET,
            "object": obj, "put": url,
            "put_expires": (now + PUT_TTL).isoformat(), "keep_days": 1}


def result_dir(nonce: str) -> str:
    return f"shorts/.work/cardimport/{nonce}"


def mode_url(batch: str, pubkey: str, nonce: str, branch: str, sign=sign_put, what: str = "tar") -> int:
    """URL を作って、依頼の公開鍵で包んで作業枝に置く。**URL はログに出さない。**"""
    sys.path.insert(0, str(ROOT / "tools/shorts/preview"))
    sys.path.insert(0, str(ROOT / "tools/shorts/ingest"))
    import branch as br  # noqa: E402
    import seal  # noqa: E402
    from plan import norm_pem  # noqa: E402

    inbox_object(batch)
    if not NONCE.match(nonce or ""):
        raise Bad("nonce が無い・形が違う")
    if not re.match(r"^claude/[A-Za-z0-9._/-]+$", branch or ""):
        raise Bad("結果を置く枝は claude/ で始まる名前にする")
    pem, fp = norm_pem(pubkey)
    body = sign(batch) if what == "tar" else sign(batch, what)
    with tempfile.TemporaryDirectory(dir=os.environ.get("RUNNER_TEMP")) as td:
        dest = seal_url(body, pem, fp, nonce, Path(td), seal)
        rel = result_dir(nonce)
        adds = {f"{rel}/{p.name}": p for p in sorted(dest.iterdir())}
        ensure_branch(br, branch)
        br.push_change(branch, adds, [],
                       f"写真の取り込みの受け取り口（{batch}）を暗号化して置く"
                       f"（run {os.environ.get('GITHUB_RUN_ID', '?')}）\n\n"
                       "署名付き URL は持っている人なら誰でも上げられる鍵なので、"
                       "依頼の公開鍵で包んだものだけを置く。")
    log("受け取り口の URL を1本作って、包んで置いた（1時間で切れる・置いたものは1日で消える）")
    return 0


def seal_url(body: dict, pem: str, fp: str, nonce: str, tmp: Path, seal) -> Path:
    out = tmp / "res"
    out.mkdir()
    (out / "inbox.json").write_text(json.dumps(body, ensure_ascii=False), encoding="utf-8")
    dest = tmp / "sealed"
    item = {"key": f"cardimport__{nonce}", "mode": "cardimport", "dest": f"cardimport/{nonce}",
            "pubkey": pem, "pubkey_sha256": fp, "req": "workflow_dispatch"}
    man = seal.seal(item, out, dest, {"stages": {"url": "ok"}, "counts": {}})
    man["nonce"] = nonce
    seal.write_json(dest / "manifest.json", man)
    return dest


def ensure_branch(br, branch: str) -> None:
    """結果を置く枝が無ければ、いまの commit から作る（初めての1回だけ）。"""
    try:
        br.fetch(branch)
    except RuntimeError:
        br.git("push", "--quiet", "origin", f"{os.environ.get('GITHUB_SHA', 'HEAD')}:refs/heads/{branch}")


# ---------------------------------------------------------------- 共有リンク（album）

# ショートの素材の置き場。録画の受け取り口と同じ `uploads/`（30日で消える。tools/shorts/upload/store.py）
FOOTAGE_PREFIX = "uploads/"
FOOTAGE_DAYS = 30
# 目録を平文で置く道（作業枝）。中身（写真・動画）とリンクは入らない
CATALOG_DIR = "shorts/footage"


def footage_object(batch: str, sha: str, ext: str) -> str:
    inbox_object(batch)
    if not SHA.match(sha) or not re.match(r"^\.[a-z0-9]{2,5}$", ext):
        raise Bad("素材の名前の形が違う")
    return f"{FOOTAGE_PREFIX}{batch}/{sha[:16]}{ext}"


def album_core(batch: str, link: str, *, get, store, upload, put_footage, embedder, work: Path,
               existing_photos=None, cfg_override=None, cards: bool = True) -> dict:
    """共有リンク → 落とす → 写真を数えて選ぶ → 候補を置く → 全部を素材の置き場へ → 目録。

    `cards=False`（mode `footage`）は**ショートの素材だけ**: 数えも選びもせず、`/cards/import` に
    1枚も書かない。ショートの原稿にあやとが貼った古い旅の写真を、カードの週の流れに混ぜないため（#1554）。

    `get` `store` `upload` `put_footage(object, path, content_type)` `embedder` は selftest が偽物を渡す。
    **リンクと画の URL は、返り値にもログにも入れない。**
    """
    sys.path.insert(0, str(HERE))
    from card_import import album, conf, existing, pack, scan, sources  # noqa: E402
    from card_import.choose import select  # noqa: E402
    from card_import.store import open_db  # noqa: E402

    items = album.parse(album.fetch_page(link, get))
    n_video = sum(i.video for i in items)
    log(f"アルバム: {len(items)}（写真 {len(items) - n_video}・動画 {n_video}）")
    files = album.download(items, work / "media", get, log=log)
    log(f"落とした: {len(files)}・{sum(f['bytes'] for f in files) // 1024 // 1024}MB")

    if not cards:
        return _to_footage(batch, items, files, set(), put_footage, embedder, work, album.span(items), {}, None)

    # 写真 → カードの候補。数えかたは Takeout と同じ（4章）。選びかたは config.json の `album` を重ねる:
    # ほぼ全部を候補にし、要らないものはあやとが外す（docs 4章の終わり）。認識合わせは混ぜない
    cfg = conf.load()
    cfg = conf._merge(cfg, {k: v for k, v in (cfg.get("album") or {}).items() if k != "_"})
    if cfg_override:
        cfg = conf._merge(cfg, cfg_override)
    root = conf.root(str(work / "cardimport"))
    db = open_db(root)
    lab = labels_of(store.all_items())
    for sha, ans in lab.items():
        db.execute("INSERT OR REPLACE INTO labels VALUES(?,?,?)", (sha, ans, time.time()))
    db.commit()
    ex = existing.refresh(db, cfg, embedder, photos=existing_photos, log=log)
    log(f"既存のカードの写真: {ex['total']}（読めない {ex['unreadable']}）")
    rng = album.span(items)
    st = scan.scan(db, root, cfg, sources.Folder(work / "media" / "p"), embedder, rng, log=log)
    if not st.get("done"):
        raise Bad("写真を数えきれなかった（ディスクの空きが足りない）。半分では選ばない")
    sel = select(db, root, cfg, batch, rng, calib=False)
    picked = {it["sha"] for it in sel["items"] if it["kind"] == "candidate"}
    res = None
    if picked:
        tar, _ = pack.pack(db, root, cfg, batch, out=work / "batch.tar", source="album")
        res = ingest_core(tar, batch, store, upload)
        tar.unlink(missing_ok=True)
    return _to_footage(batch, items, files, picked, put_footage, embedder, work, rng, sel["counts"], res)


def _to_footage(batch: str, items, files, picked: set, put_footage, embedder, work: Path, rng,
                counts: dict, res) -> dict:
    """全部 → ショートの素材の置き場と目録。落としたものは置いたら手元から消す。"""
    from card_import import footage  # noqa: E402
    from card_import.measure import _fit, sha256  # noqa: E402
    from PIL import Image, ImageOps  # noqa: E402

    n_video = sum(i.video for i in items)
    by_n = {i.n: i for i in items}
    entries, thumbs = [], []
    for f in files:
        it = by_n[f["n"]]
        path = f["path"]
        sha = sha256(path.read_bytes())
        taken = it.local.isoformat(timespec="seconds")
        if f["video"]:
            info = footage.probe_video(path)
            frames = footage.video_frames(path, info.get("duration") or 0)
            probs = footage.mean_probs([embedder.zero_shot(embedder.analyze(_fit(fr, 512))[0], footage.LABELS)
                                        for fr in frames])
            w, h, dur = info.get("w") or it.w, info.get("h") or it.h, info.get("duration")
            thumb = frames[len(frames) // 2] if frames else None
        else:
            try:
                with Image.open(path) as im:
                    small = _fit(ImageOps.exif_transpose(im).convert("RGB"), 512)
                probs = embedder.zero_shot(embedder.analyze(small)[0], footage.LABELS)
            except Exception:  # noqa: BLE001
                small, probs = None, {}
            w, h, dur, thumb = it.w, it.h, None, small
        obj = footage_object(batch, sha, path.suffix.lower())
        put_footage(obj, path, f["ctype"])
        desc = footage.describe(probs) if probs else "（読めない）"
        entries.append(footage.entry(f["n"], f["video"], sha, taken, w, h, desc, obj, dur,
                                     "候補" if sha in picked else None))
        if thumb is not None:
            thumbs.append((f["n"], thumb))
        path.unlink()
    cat = footage.catalog(batch, INBOX_BUCKET, f"{FOOTAGE_PREFIX}{batch}/", FOOTAGE_DAYS, entries)
    sheets = []
    for k in range(0, len(thumbs), 48):
        sheets.append(footage.contact_sheet(thumbs[k:k + 48], work / "sealed" / f"sheet_{k // 48 + 1}.jpg"))
    return {"items": len(items), "photos": len(items) - n_video, "videos": n_video,
            "range": {"from": rng[0], "to": rng[1]}, "select": counts,
            "ingest": res, "catalog": cat, "sheets": sheets}


def album_summary(batch: str, r: dict) -> str:
    c = r["select"]
    ing = r["ingest"] or {}
    rows = [("アルバム（写真・動画）", f"{r['photos']}・{r['videos']}"),
            ("写真で数えたもの", c.get("scanned", 0)),
            ("外した: 期間の外", c.get("outOfRange", 0)), ("外した: 同じ写真", c.get("exactDup", 0)),
            ("外した: 読めない", c.get("broken", 0)), ("外した: ブレ・暗い・白飛び・小さい", c.get("lowQuality", 0)),
            ("外した: 画面・書類・カメラでない", c.get("irrelevant", 0)), ("外した: 似た写真の束で負けた", c.get("nearDup", 0)),
            ("外した: もうカードにある", c.get("alreadyCard", 0)), ("残った（選ぶ前）", c.get("pool", 0)),
            ("選んだ（候補）", c.get("selected", 0)),
            ("候補に書いた", sum((ing.get("written") or {}).values())),
            ("置き場に置けなかった", ing.get("uploadFailed", 0)),
            ("素材の置き場に置いた", len(r["catalog"]["items"]))]
    if not c:  # mode footage: 数えも選びもしていない
        rows = [rows[0], ("候補に書いた", "（素材だけの回なので書かない）"), rows[-1]]
    return "\n".join([f"## 共有リンクの取り込み `{batch}`", "",
                      f"範囲 {r['range']['from']} 〜 {r['range']['to']}", "",
                      "| 何 | 数 |", "| --- | ---: |", *[f"| {k} | {v} |" for k, v in rows]]) + "\n"


def mode_album(batch: str, pubkey: str, nonce: str, branch: str, cards: bool = True) -> int:
    """本物の配線。受け取り口のリンクを読み、`album_core` を回し、目録と封を作業枝に置く。

    `cards=False` は mode `footage`（ショートの素材だけ。`/cards/import` に書かない）。"""
    sys.path.insert(0, str(ROOT / "tools/shorts/preview"))
    sys.path.insert(0, str(ROOT / "tools/shorts/ingest"))
    import branch as br  # noqa: E402
    import seal  # noqa: E402
    from plan import norm_pem  # noqa: E402

    sys.path.insert(0, str(HERE))
    from card_import import album, embed, footage  # noqa: E402

    if not NONCE.match(nonce or ""):
        raise Bad("nonce が無い・形が違う")
    if not re.match(r"^claude/[A-Za-z0-9._/-]+$", branch or ""):
        raise Bad("結果を置く枝は claude/ で始まる名前にする")
    pem, fp = norm_pem(pubkey)
    bucket = gcs_bucket()
    lb = bucket.blob(link_object(batch))
    if not lb.exists():
        raise Bad("受け取り口に共有リンクが無い（上げていない・1日たって消えた・batch 違い）")
    try:
        link = album.check_link(lb.download_as_bytes().decode("utf-8"))
    except album.AlbumError as e:
        raise Bad(str(e)) from None
    # 万一どこかの段がリンクを出しても、ログでは伏せる
    print(f"::add-mask::{link}", flush=True)

    def put_footage(obj: str, path: Path, ctype: str) -> None:
        bucket.blob(obj).upload_from_filename(str(path), content_type=ctype)

    with tempfile.TemporaryDirectory(dir=os.environ.get("RUNNER_TEMP")) as td:
        work = Path(td)
        try:
            r = album_core(batch, link, get=album.http_get(), store=FsStore(), upload=api_uploader(),
                           put_footage=put_footage, embedder=embed.load(None), work=work, cards=cards)
        except album.AlbumError as e:
            raise Bad(str(e)) from None
        summary(album_summary(batch, r))
        log("数: " + json.dumps({"select": r["select"], "ingest": r["ingest"]}, ensure_ascii=False))
        out = work / "sealed"
        out.mkdir(exist_ok=True)
        cat = r["catalog"]
        (out / "catalog.json").write_text(json.dumps(cat, ensure_ascii=False, indent=1), encoding="utf-8")
        (out / "counts.json").write_text(json.dumps({k: r[k] for k in ("items", "photos", "videos", "range",
                                                                         "select", "ingest")},
                                                    ensure_ascii=False, indent=1), encoding="utf-8")
        dest = work / "dest"
        item = {"key": f"cardimport__{nonce}", "mode": "cardimport-album", "dest": f"cardimport/{nonce}",
                "pubkey": pem, "pubkey_sha256": fp, "req": "workflow_dispatch"}
        man = seal.seal(item, out, dest, {"stages": {"album" if cards else "footage": "ok"},
                                          "counts": {"photos": r["photos"], "videos": r["videos"]}})
        man["nonce"] = nonce
        seal.write_json(dest / "manifest.json", man)
        rel = result_dir(nonce)
        adds: dict = {f"{rel}/{p.name}": p for p in sorted(dest.iterdir())}
        # 目録は平文（写っているものの札・時刻・置き場だけ。リンク・URL・顔は入らない）
        adds[f"{CATALOG_DIR}/{batch}.json"] = (json.dumps(cat, ensure_ascii=False, indent=1) + "\n").encode()
        adds[f"{CATALOG_DIR}/{batch}.md"] = footage.markdown(cat).encode()
        ensure_branch(br, branch)
        br.push_change(branch, adds, [],
                       f"共有リンクの取り込み（{batch}）の目録と、一覧画の封を置く"
                       f"（run {os.environ.get('GITHUB_RUN_ID', '?')}）\n\n"
                       "ショートの担当が目録だけで素材を選べるように。一覧画は顔が写るので封をする。")
    lb.delete()
    log("共有リンクの受け取り口を消した")
    if r["ingest"] and r["ingest"].get("uploadFailed"):
        log("::error::置き場に置けなかった候補がある。同じ batch で流し直す（リンクを上げ直す）")
        return 1
    return 0


# ---------------------------------------------------------------- 撮影の素材の ID に載せる（footage-take）

AUDIO = re.compile(r"^(all|[0-9a-f]{16}(,[0-9a-f]{16})*)?$")


def mode_take(batch: str, nonce: str, branch: str, audio: str) -> int:
    """目録（作業枝の `shorts/footage/<回>.json`）の素材を、撮影の素材の ID に載せる。

    作業用（音なし）と一覧の絵は私有の置き場 `footage/<sha256>` へ。台帳の行（公開の欄だけ）と音の窓の札を
    作業枝の `shorts/footage/<回>.take.json` に平文で置く。作業箱は `footage.py take` でそれを台帳に足す。"""
    sys.path.insert(0, str(ROOT / "tools/shorts/preview"))
    import branch as br  # noqa: E402

    sys.path.insert(0, str(HERE))
    from card_import import take  # noqa: E402

    inbox_object(batch)
    if not NONCE.match(nonce or ""):
        raise Bad("nonce が無い・形が違う")
    if not re.match(r"^claude/[A-Za-z0-9._/-]+$", branch or ""):
        raise Bad("結果を置く枝は claude/ で始まる名前にする")
    if not AUDIO.match(audio or ""):
        raise Bad("audio は all か、目録の置き場の頭16字を , でつないだもの")
    cat = br.read_json(br.fetch(branch), f"{CATALOG_DIR}/{batch}.json")
    if not cat or cat.get("batch") != batch:
        raise Bad("作業枝にその回の目録が無い（先に album か footage で流す）")
    bucket = gcs_bucket()

    def get_obj(obj: str, path: Path) -> None:
        b = bucket.blob(obj)
        if not b.exists():
            raise Bad("置き場に素材が無い（30日たって消えた・回の名前違い）。共有リンクから流し直す")
        b.download_to_filename(str(path))

    with tempfile.TemporaryDirectory(dir=os.environ.get("RUNNER_TEMP")) as td:
        try:
            r = take.take_core(cat, batch, get_obj=get_obj,
                               put_obj=lambda n, p, ct: bucket.blob(n).upload_from_filename(str(p), content_type=ct),
                               has_obj=lambda n: bucket.blob(n).exists(), work=Path(td),
                               audio=set(filter(None, (audio or "").split(","))),
                               today=dt.datetime.now(take.JST).strftime("%Y-%m-%d"))
        except take.TakeError as e:
            raise Bad(str(e)) from None
    r["nonce"] = nonce
    log(f"載せた {len(r['rows'])}本・音を残した窓 {len(r['windows'])}本")
    summary(f"## 撮影の素材の ID に載せた `{batch}`\n\n| ID | 種類 | 長さ | 縦横 |\n| --- | --- | ---: | --- |\n"
            + "".join(f"| {x['id']} | {x['kind']} | {x['seconds']} | {x['w']}x{x['h']} |\n" for x in r["rows"])
            + (f"\n音を残した窓: {', '.join(w['id'] for w in r['windows'])}\n" if r["windows"] else ""))
    br.push_change(branch, {f"{CATALOG_DIR}/{batch}.take.json":
                            (json.dumps(r, ensure_ascii=False, indent=1) + "\n").encode()}, [],
                   f"共有リンクの素材（{batch}）を撮影の素材の ID に載せた行を置く"
                   f"（run {os.environ.get('GITHUB_RUN_ID', '?')}）\n\n"
                   "作業箱が footage.py take で台帳に足す。中身は私有の置き場の footage/ にだけ在る。")
    return 0


# ---------------------------------------------------------------- 素材の台帳（album-keep・footage-need）

def _out_branch(nonce: str, branch: str) -> None:
    if not NONCE.match(nonce or ""):
        raise Bad("nonce が無い・形が違う")
    if not re.match(r"^claude/[A-Za-z0-9._/-]+$", branch or ""):
        raise Bad("結果を置く枝は claude/ で始まる名前にする")


def mode_album_keep(batch: str, nonce: str, branch: str) -> int:
    """受け取り口の「鍵 URL」の行を読み、私有の置き場に覚える。返事は鍵ごとの本数だけ（`docs/card-import.md` 7章）。"""
    sys.path.insert(0, str(ROOT / "tools/shorts/preview"))
    import branch as br  # noqa: E402

    sys.path.insert(0, str(HERE))
    from card_import import album, need  # noqa: E402

    _out_branch(nonce, branch)
    bucket = gcs_bucket()
    lb = bucket.blob(link_object(batch))
    if not lb.exists():
        raise Bad("受け取り口に共有リンクが無い（上げていない・1日たって消えた・batch 違い）")
    text = lb.download_as_bytes().decode("utf-8")
    # 形を検める前に伏せる（断るときの文にも出さないが、万一に備える）
    for w in re.findall(r"https://\S+", text):
        print(f"::add-mask::{w}", flush=True)
    try:
        got = need.keep_core(need.read_lines(text), get=album.http_get(),
                             put_text=lambda n, t: bucket.blob(n).upload_from_string(t, content_type="text/plain"))
    except need.NeedError as e:
        raise Bad(str(e)) from None
    lb.delete()
    bad = sum("error" in g for g in got.values())
    log(f"覚えたアルバム {len(got) - bad}冊・断った {bad}冊")
    summary(f"## 素材の台帳の共有アルバム `{batch}`\n\n| 鍵 | 動画 |\n| --- | --- |\n"
            + "".join(f"| {k} | {g.get('error') or g['videos']} |\n" for k, g in got.items()))
    ensure_branch(br, branch)
    br.push_change(branch, {f"{result_dir(nonce)}/manifest.json":
                            (json.dumps({"nonce": nonce, "albums": got}, ensure_ascii=False) + "\n").encode()}, [],
                   f"素材の台帳の共有アルバムを覚えた（run {os.environ.get('GITHUB_RUN_ID', '?')}）\n\n"
                   "鍵ごとの本数だけ。URL は私有の置き場にだけ在る。")
    return 0


def mode_need(batch: str, nonce: str, branch: str, spec: str) -> int:
    """台帳の、使うと決めた1本だけを共有アルバムから落とし、`<回>.take.json` に行を返す（footage-take と同じ形）。"""
    sys.path.insert(0, str(ROOT / "tools/shorts/preview"))
    import branch as br  # noqa: E402

    sys.path.insert(0, str(HERE))
    from card_import import album, need, take  # noqa: E402

    inbox_object(batch)
    _out_branch(nonce, branch)
    bucket = gcs_bucket()

    def link_of(key: str) -> str | None:
        b = bucket.blob(need.link_name(key))
        if not b.exists():
            return None
        link = b.download_as_bytes().decode("utf-8")
        print(f"::add-mask::{link}", flush=True)
        return link

    with tempfile.TemporaryDirectory(dir=os.environ.get("RUNNER_TEMP")) as td:
        try:
            r = need.need_core(need.parse_spec(spec), batch, link_of=link_of, get=album.http_get(),
                               put_obj=lambda n, p, ct: bucket.blob(n).upload_from_filename(str(p), content_type=ct),
                               has_obj=lambda n: bucket.blob(n).exists(), work=Path(td),
                               today=dt.datetime.now(take.JST).strftime("%Y-%m-%d"))
        except (need.NeedError, take.TakeError) as e:
            raise Bad(str(e)) from None
    r["nonce"] = nonce
    log(f"載せた {len(r['rows'])}本・取れなかった {len(r['missing'])}本")
    ensure_branch(br, branch)
    br.push_change(branch, {f"{CATALOG_DIR}/{batch}.take.json":
                            (json.dumps(r, ensure_ascii=False, indent=1) + "\n").encode()}, [],
                   f"素材の台帳から使う素材（{batch}）を載せた行を置く（run {os.environ.get('GITHUB_RUN_ID', '?')}）\n\n"
                   "作業箱が library.py need で index.json に足す。中身は私有の置き場の footage/ にだけ在る。")
    return 0


# ---------------------------------------------------------------- labels / status

def mode_labels(batch: str, store=None) -> int:
    store = store or FsStore()
    docs = store.by_batch(batch) if batch else store.all_items()
    lab = labels_of(docs)
    tally: dict[str, int] = {}
    for v in lab.values():
        tally[v] = tally.get(v, 0) + 1
    log("答え: " + json.dumps(tally, ensure_ascii=False))
    # 作業箱は job summary を API で読めない（check-run の output に載らない）。1行1枚で
    # ログにも出す。出るのは sha（写真の中身の指紋）と答えだけで、写真も日付も出ない。
    # 波かっこで包むと、複数行の秘密を伏せる GitHub が "{" の行を *** に化かすので包まない。
    for sha in sorted(lab):
        log(f"LABEL {sha} {lab[sha]}")
    summary("## 認識合わせの答えと外したもの" + (f"（`{batch}`）" if batch else "") + "\n\n"
            "```json\n" + json.dumps(lab, indent=1, sort_keys=True) + "\n```\n")
    return 0


def mode_status(store=None) -> int:
    store = store or FsStore()
    runs, docs = store.runs(), store.all_items()
    log(f"回 {len(runs)} / 候補 {len(docs)}")
    summary(status_md(runs, docs))
    return 0


def mode_register(batch: str, dry: bool, expect: int, post=None) -> int:
    """登録する（画面の「残り N 枚を登録」と同じ口）。**先に dryRun で数え、`expect` と合わなければ1枚も登録しない。**

    画面のボタンはあやとのブラウザでしか押せない。あやとに「外したので登録して」と頼まれたときに、
    こちらから同じ口を同じ順で呼ぶためのもの。数を合わせる止めは、外したつもりの写真が
    外れていなかった・別の回を指していた、を登録の前に止めるため。
    """
    if post is None:
        import requests
        sys.path.insert(0, str(HERE / "admin"))
        from _owner import API_BASE, owner_token  # noqa: E402

        token = owner_token(FsStore().c)
        sess = requests.Session()

        def post(body: dict) -> dict:
            for i in range(3):
                try:
                    r = sess.post(f"{API_BASE}/cardimport/register", json=body, timeout=300,
                                  headers={"authorization": f"Bearer {token}"})
                    if r.status_code == 200:
                        return r.json()
                    log(f"  !! 登録の口が HTTP {r.status_code}")
                    if r.status_code < 500:
                        break
                except requests.RequestException as e:
                    log(f"  !! 登録の口に届かない: {type(e).__name__}")
                time.sleep(3 + 5 * i)
            raise Bad("登録の口が答えない")

    plan = post({"batch": batch, "dryRun": True})
    total = int(plan.get("total") or 0)
    days = plan.get("days") or []
    log(f"登録の見込み: {total}枚・{len(days)}日・カードが渡る延べ {plan.get('people', 0)}人")
    summary(f"## 登録（`{batch}`）\n\n見込み {total}枚・{len(days)}日・カードが渡る延べ {plan.get('people', 0)}人\n")
    if dry:
        return 0
    if total != expect:
        raise Bad(f"見込み {total}枚が、頼まれた {expect}枚と合わない。登録しない")
    done, failed, rounds = 0, {}, 0
    for retry in (False, True):
        while rounds < 200:
            rounds += 1
            r = post({"batch": batch, "max": 5, "retryFailed": retry})
            got = int(r.get("registered") or 0)
            done += got
            for f in r.get("failed") or []:
                failed[f.get("sha", "")] = str(f.get("error", ""))[:40]
            for x in r.get("results") or []:
                if x.get("status") == "registered":
                    failed.pop(x.get("sha", ""), None)
            log(f"  登録 {done}枚・残り {r.get('remaining')}")
            if not r.get("remaining") or got == 0:
                break
        if not failed:
            break
    log(f"登録した: {done}枚・失敗 {len(failed)}枚")
    for sha, err in failed.items():
        log(f"  失敗 {sha[:12]}… {err}")
    summary(f"\n登録した {done}枚・失敗 {len(failed)}枚\n")
    return 1 if failed else 0


def main() -> int:
    g = os.environ.get
    mode = (g("IN_MODE") or "").strip()
    batch = (g("IN_BATCH") or "").strip()
    if mode in ("url", "url-link"):
        return mode_url(batch, g("IN_PUBKEY", ""), (g("IN_NONCE") or "").strip(),
                        (g("IN_BRANCH") or "").strip(), what="link" if mode == "url-link" else "tar")
    if mode in ("album", "footage"):
        return mode_album(batch, g("IN_PUBKEY", ""), (g("IN_NONCE") or "").strip(),
                          (g("IN_BRANCH") or "").strip(), cards=mode == "album")
    if mode == "footage-take":
        return mode_take(batch, (g("IN_NONCE") or "").strip(), (g("IN_BRANCH") or "").strip(),
                         (g("IN_AUDIO") or "").strip())
    if mode == "album-keep":
        return mode_album_keep(batch, (g("IN_NONCE") or "").strip(), (g("IN_BRANCH") or "").strip())
    if mode == "footage-need":
        return mode_need(batch, (g("IN_NONCE") or "").strip(), (g("IN_BRANCH") or "").strip(),
                         (g("IN_NEED") or "").strip())
    if mode == "ingest":
        inbox_object(batch)
        return mode_ingest(batch)
    if mode == "labels":
        if batch:
            inbox_object(batch)
        return mode_labels(batch)
    if mode == "status":
        return mode_status()
    if mode in ("register-dry", "register"):
        if not BATCH.match(batch):
            raise Bad("batch が要る")
        exp = (g("IN_EXPECT") or "").strip()
        if mode == "register" and not exp.isdigit():
            raise Bad("register には expect（登録する枚数）が要る")
        return mode_register(batch, mode == "register-dry", int(exp or 0))
    raise Bad(f"mode は url / url-link / album / footage / footage-take / album-keep / footage-need / ingest / labels / status / register-dry / register（来たのは {mode!r}）")


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Bad as e:
        print(f"::error::{e}")
        sys.exit(1)
