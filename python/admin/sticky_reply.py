"""付箋に**あやと島案内鳥の名で**返す（と、運営の試しの付箋をしまう）。返信の本文は公開のログに出さない。

    script: sticky_reply
    args:   {"id": "<付箋のID>", "sealed": "<封>"}               … 返す（封の中に本文と同じID）
    args:   {"id": "<付箋のID>", "sealed": "<封>", "overwrite": true}   … 前の返信の上に書く
    args:   {"id": "<付箋のID>", "archive": true}                … しまう（試しの付箋の片づけ）
    args:   {"key": true}                                       … 封をする公開鍵を出す（鍵が替わったとき）

手元からは `python3 python/sticky_run.py reply|archive|key`。封はそちらが作る（手で書かない）。
毎日の回しかたは `.claude/skills/sticky-triage/SKILL.md`、決めた理由は決定の記録 0104。

## 返信の本文を、どう公開のログに出さずに渡すか

ワークフローの入力（`args`）は公開のログと実行の記録に残る。だから本文は**封をして**入力に載せる。

- 封をする鍵は、**Actions が既に持っている Firebase のサービスアカウントの鍵**（`FIREBASE_SERVICE_ACCOUNT`）。
  公開側は `python/admin/sticky_reply_key.txt`（`{"key": true}` の回が出したものを置いた。公開してよい字）。
  手元はその公開側で包み（`_seal.seal`）、ここで秘密側でほどく（`_seal.unseal`）
- **新しい秘密を足さない理由**: この箱からはリポジトリの秘密を足せない（口が 403）。あやとの手を毎回借りない形にした
- **署名の鍵を包みにも使う危うさ**は、中身が「数分後に公開の板に出る返信の字」なので小さいと見た（決定の記録 0104）。
  中身に視聴者さんの素性が入る用途には、この道を使わない
- 封の中には**付箋のIDも入れ**、入力の `id` と食い違えば書かない（ある付箋あての封を、別の付箋に流用させない）
- 鍵が替わっていたら（公開側の指紋が合わない）、何も書かずに止まる。`sticky_run.py key` で取り直す

## 書く前に見ること

- 付箋が在り、宛先を持ち、伏せていない
- **前の返信が在れば書かない**（あやとが返した1枚に、運営が上書きしない）。上書きは `overwrite: true` を名指したときだけ
- 名義は口に `as: "guide"` で渡す（口があやとの札を見る関所の内側。`functions/src/islandApi.ts`）
- 書いたあと書類を読み直し、返信の字の sha256 と名義が合っているかを見る

## 公開のログに出るもの

付箋のID・字数・名義・返信の sha256 の頭8字・成否だけ。本文・名乗り・uid は出さない。
"""

import base64
import hashlib
import json
import os
import subprocess
import tempfile

from _fs import args, db, log, notice, readonly
from _owner import call, owner_token
from _seal import unpack, unseal

HERE = os.path.dirname(os.path.abspath(__file__))
#: 封をする公開鍵（SPKI DER の base64）。`{"key": true}` の回が出したものを置く
KEY_FILE = os.path.join(HERE, "sticky_reply_key.txt")
#: 名義の字。口の `REPLY_AS_GUIDE` と同じ
AS_GUIDE = "guide"


def _sa_private_pem() -> bytes:
    """Actions の認証が置いたサービスアカウントの鍵（PEM）。**値はどこにも出さない。**"""
    path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS") or os.getenv("CLOUDSDK_AUTH_CREDENTIAL_FILE_OVERRIDE")
    if not path or not os.path.exists(path):
        raise SystemExit("サービスアカウントの鍵のファイルが見つかりません（Google Cloud 認証の段を通っているか）")
    with open(path, encoding="utf8") as f:
        pem = (json.load(f).get("private_key") or "").encode()
    if b"PRIVATE KEY" not in pem:
        raise SystemExit("サービスアカウントの鍵の形が違います")
    return pem


def public_der_b64(pem: bytes) -> str:
    """秘密鍵から公開側（SPKI DER の base64）を作る。"""
    with tempfile.TemporaryDirectory() as t:
        p = os.path.join(t, "k.pem")
        with open(p, "wb") as f:
            f.write(pem)
        os.chmod(p, 0o600)
        der = subprocess.run(["openssl", "pkey", "-in", p, "-pubout", "-outform", "DER"],
                             check=True, capture_output=True).stdout
    return base64.b64encode(der).decode()


def fingerprint(pub_b64: str) -> str:
    """公開鍵の指紋（sha256 の頭16字）。"""
    return hashlib.sha256(base64.b64decode(pub_b64)).hexdigest()[:16]


def read_key_file(path: str = KEY_FILE) -> str:
    with open(path, encoding="utf8") as f:
        return "".join(ln.strip() for ln in f if ln.strip() and not ln.startswith("#"))


def open_letter(sealed: str, note_id: str, pem: bytes) -> str:
    """封をほどいて本文を返す。封の中のIDが `note_id` と違えば止める。"""
    try:
        plain = unseal(unpack(sealed), pem)
        body = json.loads(plain.decode("utf8"))
    except (Exception, SystemExit) as e:  # noqa: BLE001
        raise SystemExit(f"封がほどけません（{type(e).__name__}）。鍵が替わっていないか見てください")
    if body.get("id") != note_id:
        raise SystemExit("封の中の付箋IDが入力の id と違います。書きません")
    text = str(body.get("text") or "").strip()
    if not text:
        raise SystemExit("封の中の本文が空です。取り消しはこの道具ではしません（机から）")
    return text


def main() -> None:
    a = args()
    if a.get("key"):
        pub = public_der_b64(_sa_private_pem())
        log.info("封をする公開鍵の指紋 %s", fingerprint(pub))
        # 公開鍵は公開してよい字。sticky_run.py key が拾って sticky_reply_key.txt に置く
        for i in range(0, len(pub), 600):
            notice(f"STICKY-REPLY-KEY {i // 600 + 1}/{(len(pub) + 599) // 600} {pub[i:i + 600]}")
        return

    note_id = str(a.get("id") or "")
    if not note_id or not note_id.replace("-", "").replace("_", "").isalnum():
        raise SystemExit("入力 'id'（付箋のID）が要ります")
    ref_ro = readonly(db()).collection("islandNotes").document(note_id)
    cur = ref_ro.get()
    v = cur.to_dict() if cur.exists else None
    if not v or not v.get("theme") or v.get("hidden") is True:
        raise SystemExit(f"付箋 {note_id} が無いか、宛先が無いか、伏せてあります。書きません")

    token = owner_token(db())

    if a.get("archive"):
        call("POST", f"/stickies/{note_id}/archive", token, {"on": True})
        after = (ref_ro.get().to_dict() or {})
        ok = after.get("archived") is True
        notice(f"しまった 付箋 {note_id} {'ok' if ok else 'NG（しまえていない）'}")
        if not ok:
            raise SystemExit(1)
        return

    sealed = str(a.get("sealed") or "")
    if not sealed:
        raise SystemExit("入力 'sealed'（封をした返信）が要ります（python/sticky_run.py reply が作ります）")
    if str(v.get("reply") or "").strip() and not a.get("overwrite"):
        notice(f"付箋 {note_id} にはもう返信があります。書きませんでした（上書きは overwrite）")
        raise SystemExit(1)

    pem = _sa_private_pem()
    want = read_key_file()
    if fingerprint(public_der_b64(pem)) != fingerprint(want):
        raise SystemExit("封をする鍵が替わっています（sticky_reply_key.txt と合わない）。"
                         "python3 python/sticky_run.py key で取り直してください。書きません")
    text = open_letter(sealed, note_id, pem)
    del pem

    res = call("POST", f"/stickies/{note_id}/reply", token, {"text": text, "as": AS_GUIDE})
    after = ref_ro.get().to_dict() or {}
    sha = hashlib.sha256(text.encode()).hexdigest()
    same = hashlib.sha256(str(after.get("reply") or "").encode()).hexdigest() == sha
    named = after.get("replyAs") == AS_GUIDE and res.get("replyAs") == AS_GUIDE
    notice(f"返信 付箋 {note_id} 字数 {len(text)} 名義 {after.get('replyAs') or 'なし'} "
           f"sha256 {sha[:8]} {'ok' if same and named else 'NG'}")
    if not (same and named):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
