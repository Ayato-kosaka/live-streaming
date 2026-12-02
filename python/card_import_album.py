"""週に1回の共有リンク（Google フォトのアルバム）を、作業箱から1コマンドで取り込む（#1551）。

    python3 python/card_import_album.py --batch 2026-12-02-album --link-file <スクラッチパッド>/link.txt \
        --out <スクラッチパッド>/album

ショートの原稿にあやとが貼った共有リンク（古い旅の写真が多い）は `--footage-only` で、**素材だけ**にする
（mode `footage`。`/cards/import` に候補を書かない。カードの週の流れに混ぜないため）。

仕様は `docs/card-import.md`（1章の流れ・7章のショートの素材）。回しかたは `/import-ayatojima-cards` の「共有リンクから」。

やること:
1. 共有リンク1行の受け取り口（`transfer/cardimport/<回>.link`、1日で消える）の URL をもらい（`card_import_url.get_url`）、リンクを上げる
2. Actions（`card_import.yml` の mode=album）を起こす。ランナーが落として数えて選び、候補を `/cards/import` に出し、
   写真と動画を全部ショートの素材の置き場に置き、目録を作業枝に平文で、一覧画を封をして置く
3. 封が届いたら開いて `--out` に置き（`counts.json` `catalog.json` `sheet_N.jpg`）、作業枝の暗号文を下ろす

**リンクは標準出力にもコミットにも出さない。** ファイルから読み、受け取り口へ PUT するだけ。
リンクの入ったファイルはリポジトリの外（スクラッチパッド）に置く。
"""

from __future__ import annotations

import argparse
import json
import secrets
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import card_import_url as ciu  # noqa: E402
from card_import import album  # noqa: E402

cia, br, decrypt = ciu.cia, ciu.br, ciu.decrypt
say = ciu.say


def put_link(url: str, link: str) -> None:
    """リンクを受け取り口へ。**curl の文に URL が入ることがあるので、失敗の文はそのまま出さない。**"""
    r = subprocess.run(["curl", "-sS", "-f", "-X", "PUT", "-H", "Content-Type: text/plain; charset=utf-8",
                        "--data-binary", "@-", "-o", "/dev/null", "-w", "%{http_code}", url],
                       input=link.encode("utf-8"), capture_output=True)
    if r.returncode != 0:
        raise RuntimeError(f"リンクを上げられなかった（curl {r.returncode}・HTTP {r.stdout.decode().strip() or '?'}）")


def run_album(batch: str, branch: str, ref: str, timeout: float, out: Path, mode: str = "album") -> dict:
    nonce = secrets.token_urlsafe(18)
    rel = cia.result_dir(nonce)
    td = Path(tempfile.mkdtemp(prefix="cardimport-album-"))
    try:
        if decrypt.inside_git(td):
            raise RuntimeError("一時の場所が git の中にある。TMPDIR をリポジトリの外にする")
        priv, pub = ciu.keypair(td)
        say(f"Actions を起こす（{batch}・{mode}）。落として数えるので20〜40分")
        ciu.dispatch(batch, pub, nonce, branch, ref, mode)
        sha = ciu.wait(branch, rel, timeout, every=30)
        say("結果が届いた。開く")
        opened = td / "out"
        opened.mkdir()
        with tempfile.TemporaryDirectory(dir=opened) as t2:
            d = br.extract(sha, rel, Path(t2))
            ok, msg = decrypt.open_one(d, priv, decrypt.pub_fp(priv), opened)
        if not ok:
            raise RuntimeError(f"開けない: {msg}")
        got = opened / "cardimport" / nonce
        out.mkdir(parents=True, exist_ok=True)
        for p in sorted(got.iterdir()):
            shutil.copy2(p, out / p.name)
        try:
            br.push_change(branch, {}, [rel], "共有リンクの取り込みの封を下ろす\n\n開き終わったので、作業枝に残さない。")
        except RuntimeError as e:
            say(f"封を下ろせなかった（残っていても鍵が無いので開けない）: {e}")
        return json.loads((out / "counts.json").read_text(encoding="utf-8"))
    finally:
        shutil.rmtree(td, ignore_errors=True)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--batch", default=f"{date.today().isoformat()}-album",
                    help="取り込みの名前（既定 <今日>-album）")
    ap.add_argument("--link-file", required=True, help="共有リンク1行のファイル（リポジトリの外）")
    ap.add_argument("--out", required=True, help="開いた結果を置く場所（リポジトリの外）")
    ap.add_argument("--branch", default=ciu.BRANCH)
    ap.add_argument("--ref", default="master", help="ワークフローを起こす枝")
    ap.add_argument("--timeout", type=float, default=5400)
    ap.add_argument("--footage-only", action="store_true",
                    help="ショートの素材だけにする（/cards/import に候補を書かない。mode footage）")
    a = ap.parse_args(argv)
    cia.inbox_object(a.batch)
    out = Path(a.out).resolve()
    if decrypt.inside_git(out.parent if not out.exists() else out):
        raise RuntimeError("--out が git の中にある（一覧画には顔が写る）。スクラッチパッドにする")
    link = album.check_link(Path(a.link_file).read_text(encoding="utf-8"))
    url = ciu.get_url(a.batch, "link", a.branch, a.ref)
    put_link(url, link)
    say("リンクを受け取り口に上げた")
    c = run_album(a.batch, a.branch, a.ref, a.timeout, out, "footage" if a.footage_only else "album")
    sel, ing = c.get("select") or {}, c.get("ingest") or {}
    say(f"写真 {c['photos']}・動画 {c['videos']} → 候補 {sel.get('selected', 0)}"
        f"（書いた {sum((ing.get('written') or {}).values())}）。目録は作業枝 {a.branch} の "
        f"{cia.CATALOG_DIR}/{a.batch}.md")
    print(json.dumps(c, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (cia.Bad, album.AlbumError, RuntimeError, TimeoutError) as e:
        say(f"!! {e}")
        sys.exit(1)
