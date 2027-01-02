"""静止画の封。配信の画には視聴者さんのコメントが写ることがあり、公開リポジトリの成果物は誰でも読めるので、包んで渡す。

包み方はショートの取り込み（`tools/shorts/ingest/seal.py`・`decrypt.py`）と同じもの。秘密鍵は頼んだセッションの外に出ない。

    python3 tools/thumbs/seal_io.py seal <中身> <置き場>     # Actions の中。公開鍵は環境変数 PUBKEY（base64）
"""
import base64, hashlib, os, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "shorts" / "ingest"))


def newkey(p):
    subprocess.run(["openssl", "genpkey", "-algorithm", "RSA", "-pkeyopt", "rsa_keygen_bits:3072", "-out", str(p)], check=True, capture_output=True); os.chmod(p, 0o600)


def public(p): return subprocess.run(["openssl", "pkey", "-in", str(p), "-pubout"], check=True, capture_output=True).stdout


def seal(pub, src, dest):
    import seal as S
    return S.seal({"key": "thumbs", "mode": "thumbs", "dest": "frames", "pubkey": pub.decode(), "pubkey_sha256": fp(pub)}, Path(src), Path(dest), {"stages": {"frames": "ok"}})


def fp(pub):
    return hashlib.sha256(subprocess.run(["openssl", "pkey", "-pubin", "-outform", "DER"], input=pub, check=True, capture_output=True).stdout).hexdigest()


def unseal(d, key, into):
    """開けて、動画ごとの置き場を into の直下に移す"""
    import decrypt as D, shutil, tempfile
    with tempfile.TemporaryDirectory(dir=into) as t:
        good, why = D.open_one(Path(d), Path(key), D.pub_fp(Path(key)), Path(t))
        if not good: raise SystemExit(f"開けない: {why}")
        for p in (Path(t) / "frames").iterdir():
            q = Path(into) / p.name  # 動画ごとの置き場と、直下の一覧画（ファイル）の両方が来る
            if q.is_dir(): shutil.rmtree(q)
            shutil.move(str(p), str(q))


if __name__ == "__main__":
    m = seal(base64.b64decode(os.environ["PUBKEY"]), sys.argv[2], sys.argv[3]); print("封をした", m["counts"], m["bytes"])
