"""島のゲームあての付箋を、**手元から**読む・あやと島案内鳥の名で返す・試しの付箋をしまう。

    python3 python/sticky_run.py read [--theme game] [--skip 0] [--out 外の置き場/x.json]
    python3 python/sticky_run.py reply <付箋のID> --text-file 外の置き場/reply.txt [--overwrite]
    python3 python/sticky_run.py archive <付箋のID>
    python3 python/sticky_run.py key          # 封をする公開鍵が替わったときだけ

毎日の回しかた: `.claude/skills/sticky-triage/SKILL.md`。決めた理由: 決定の記録 0104・0139。
どれも「管理スクリプトを実行」（`run_admin_script.yml`）を1回押して、注記を読んで帰る。`--ref` を
付けなければ master のスクリプトで回る。

## 公開の場に出るもの

| 道 | 入力（公開） | 注記（公開） |
| --- | --- | --- |
| read | 宛先・何枚目から・使い捨ての公開鍵 | 件数（オーナーの分・1日を越えた分・ほかの宛先の合計も）と、封（手元の秘密鍵でしかほどけない） |
| reply | 付箋のID・封（サービスアカウントの鍵でしかほどけない） | ID・字数・名義・sha256 の頭8字・成否 |
| archive | 付箋のID | ID・成否 |

本文・名乗りは公開の場に1文字も出ない。**`read` の結果（本文つき）は手元だけのもの**——
リポジトリの中・issue・PR・報告に写さない（件数と ID まで）。
"""

import argparse
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "admin"))
sys.path.insert(0, HERE)

from _seal import pack, seal  # noqa: E402
import sealed_run  # noqa: E402

KEY_FILE = os.path.join(HERE, "admin", "sticky_reply_key.txt")
WAIT = 1800


def dispatch(script: str, args: dict, ref: str) -> datetime:
    since = datetime.now(timezone.utc) - timedelta(seconds=20)
    sealed_run.gh(
        f"repos/{sealed_run.REPO}/actions/workflows/{sealed_run.WORKFLOW}/dispatches", "POST",
        [f"ref={ref}", f"inputs[script]={script}", "inputs[args]=" + json.dumps(args, ensure_ascii=False)],
    )
    print(f"押しました: {script}（枝 {ref}）", file=sys.stderr)
    return since


def wait_notice(ref: str, since: datetime, pick, wait: int = WAIT):
    """自分の実行の注記から `pick(lines)` が値を返したものを返す。他人の実行は飛ばす。"""
    seen, end = set(), time.time() + wait
    while time.time() < end:
        time.sleep(15)
        for r in sealed_run.candidates(ref, since):
            if r["id"] in seen or r.get("status") != "completed":
                continue
            got = pick(sealed_run.annotations(r["id"]))
            seen.add(r["id"])
            if got is not None:
                print(f"  実行 {r['id']}（{r.get('conclusion')}）", file=sys.stderr)
                return got, r
        print(f"  まだ終わっていません（あと {int(end - time.time())} 秒まで待ちます）", file=sys.stderr)
    raise SystemExit(f"返りが見つかりませんでした。枝 {ref} の「管理スクリプトを実行」を見てください")


def read_key() -> str:
    with open(KEY_FILE, encoding="utf8") as f:
        return "".join(ln.strip() for ln in f if ln.strip() and not ln.startswith("#"))


def cmd_read(a) -> int:
    got = sealed_run.run("sticky_triage", {"theme": a.theme, "skip": a.skip}, a.ref)
    body = json.dumps(got, ensure_ascii=False, indent=1)
    if a.out:
        if os.path.realpath(a.out).startswith(os.path.realpath(os.path.join(HERE, "..")) + os.sep):
            raise SystemExit("本文つきの結果をリポジトリの中に置きません。外の置き場を指してください")
        with open(a.out, "w", encoding="utf8") as f:
            f.write(body)
        print(f"書いた {a.out}（{got.get('total')} 件中 {len(got.get('rows') or [])} 件。"
              f"続き {'あり' if got.get('more') else 'なし'}）", file=sys.stderr)
        rows = got.get("rows") or []
        # 先に見るもの。オーナーの付箋と、1日を越えたもの（決定の記録 0139）
        for name, key in (("オーナーの付箋", "owner"), ("1日を越えた付箋", "late")):
            ids = [r["id"] for r in rows if r.get(key)]
            if ids:
                print(f"先に見る {name} {len(ids)} 件: {' '.join(ids)}", file=sys.stderr)
        for t, n in sorted((got.get("others") or {}).items(), key=lambda x: -x[1]):
            print(f"ほかの宛先にも、まだが在る: --theme {t}（{n} 件）", file=sys.stderr)
    else:
        print(body)
    return 0


def cmd_reply(a) -> int:
    with open(a.text_file, encoding="utf8") as f:
        text = f.read().strip()
    if not text:
        raise SystemExit("本文が空です")
    if "claude" in text.lower():
        raise SystemExit("返信に Claude の字が入っています。視聴者さんに見せる名前は「あやと島案内鳥」です")
    sealed = pack(seal(json.dumps({"id": a.id, "text": text}, ensure_ascii=False).encode(), read_key()))
    args = {"id": a.id, "sealed": sealed}
    if a.overwrite:
        args["overwrite"] = True
    since = dispatch("sticky_reply", args, a.ref)

    def pick(lines):
        hit = [ln for ln in lines if a.id in ln and ("返信 付箋" in ln or "もう返信" in ln)]
        return hit[0] if hit else None

    line, run = wait_notice(a.ref, since, pick)
    print(line)
    return 0 if line.endswith(" ok") and run.get("conclusion") == "success" else 1


def cmd_archive(a) -> int:
    since = dispatch("sticky_reply", {"id": a.id, "archive": True}, a.ref)
    line, run = wait_notice(a.ref, since, lambda ls: next((ln for ln in ls if ln.startswith("しまった") and a.id in ln), None))
    print(line)
    return 0 if line.endswith(" ok") and run.get("conclusion") == "success" else 1


def cmd_key(a) -> int:
    since = dispatch("sticky_reply", {"key": True}, a.ref)

    def pick(lines):
        parts = {}
        for ln in lines:
            w = ln.split()
            if len(w) == 3 and w[0] == "STICKY-REPLY-KEY":
                i, n = (int(x) for x in w[1].split("/"))
                parts[i] = w[2]
        if parts and len(parts) == n:
            return "".join(parts[i] for i in range(1, n + 1))
        return None

    pub, _ = wait_notice(a.ref, since, pick)
    with open(KEY_FILE, "w", encoding="utf8") as f:
        f.write("# 付箋の返信に封をする公開鍵（Firebase のサービスアカウントの公開側。SPKI DER の base64）。\n"
                "# 公開してよい字。python3 python/sticky_run.py key が書く。決定の記録 0104\n")
        f.write(pub + "\n")
    print(f"書いた {KEY_FILE}（{len(pub)} 字）。コミットして master に入れてください", file=sys.stderr)
    return 0


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--ref", default="master", help="スクリプトが載っている枝（既定 master）")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("read")
    r.add_argument("--theme", default="game")
    r.add_argument("--skip", type=int, default=0)
    r.add_argument("--out", default=None, help="書き出す先（リポジトリの外）。無ければ標準出力")
    r = sub.add_parser("reply")
    r.add_argument("id")
    r.add_argument("--text-file", required=True)
    r.add_argument("--overwrite", action="store_true")
    r = sub.add_parser("archive")
    r.add_argument("id")
    sub.add_parser("key")
    a = p.parse_args()
    return {"read": cmd_read, "reply": cmd_reply, "archive": cmd_archive, "key": cmd_key}[a.cmd](a)


if __name__ == "__main__":
    raise SystemExit(main())
