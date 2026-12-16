"""写真の一括登録を、裏の係（Cloud Tasks）で回す口を、あやとの札で叩いて見届ける。

ARGS: {"batch": "2026-12-09-album"}                                   … 下見（書かない）
      {"batch": "2026-12-09-album", "expect": 0, "apply": true}       … 始めて、終わりまで見届ける
      {"batch": "…", "expect": 0, "apply": true, "wait": 240}        … 見届ける長さ（秒。既定 180）

    batch  … 取り込みの回の名前
    expect … 登録する枚数。**下見の数と合わなければ始めない**（`card_import.yml` の
             `register` と同じ止め）。外したつもりの写真が外れていなかった・別の回を
             指していた、を始める前に止める
    apply  … true のときだけ `POST /cardimport/start` を押す

## 何のためか

`docs/card-import.md` 3章「裏で登録する」（決定の記録 0093）が本番で動くかを、
**危なくない形で**確かめる。いちばん小さいのは「0枚の空打ち」——もう全部登録した回に
`expect: 0` で押す。口が係に積み、係が起きて、拾えるものが無いので `done` で終わる。
積む・係を呼ぶ権限・係の宛先が、1枚も登録せずに全部通る。

画面のボタンと同じ口なので、あやとの代わりに押すこともできる（`expect` に見込みの数）。

## 出さないもの

**このリポジトリは公開で、Actions のログも誰でも読める。**
uid も札も写真も出さない。出すのは回の名前と数と状態だけ。
"""

import re
import sys
import time

from _fs import args, db, log
from _owner import call, owner_token

# 口と同じ形（`functions/src/cardImport.ts` の `BATCH`）
BATCH = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")


def show(job: dict | None) -> str:
    """job を1行に。**数と状態だけ。**"""
    if not job:
        return "まだ1回も始めていない"
    return (
        f"state={job.get('state')} total={job.get('total')} done={job.get('done')} "
        f"failed={job.get('failed')} stalled={job.get('stalled')} retryFailed={job.get('retryFailed')}"
    )


def main() -> int:
    a = args()
    batch = str(a.get("batch") or "")
    if not BATCH.match(batch):
        raise SystemExit("batch（取り込みの回の名前）が要ります")
    apply = a.get("apply") is True
    wait = max(0, min(600, int(a.get("wait") or 180)))

    token = owner_token(db())
    plan = call("POST", "/cardimport/register", token, {"batch": batch, "dryRun": True})
    total = int(plan.get("total") or 0)
    log.info("回 %s: 下見 %d枚・%d日", batch, total, len(plan.get("days") or []))
    before = call("GET", f"/cardimport/job?batch={batch}", token).get("job")
    log.info("いまの裏の登録: %s", show(before))
    if not apply:
        log.info("下見だけ（apply が無い）。何も書いていません")
        return 0
    if "expect" not in a or not str(a.get("expect")).isdigit():
        raise SystemExit("apply には expect（登録する枚数）が要ります")
    expect = int(a["expect"])
    if total != expect:
        raise SystemExit(f"下見 {total}枚が、頼まれた {expect}枚と合わない。始めない")

    t0 = time.time()
    out = call("POST", "/cardimport/start", token, {"batch": batch})
    took = time.time() - t0
    job = out.get("job") or {}
    log.info("押した: started=%s・口が返るまで %.1f秒・%s", out.get("started"), took, show(job))
    if job.get("state") != "running":
        log.error("始まっていません")
        return 1

    # 係が終わるまで、ランナーの中で待つ（作業箱はこれを待たない）
    end = time.time() + wait
    while time.time() < end:
        time.sleep(10)
        job = call("GET", f"/cardimport/job?batch={batch}", token).get("job") or {}
        if job.get("state") != "running":
            break
    log.info("押してから %.0f秒: %s", time.time() - t0, show(job))
    if job.get("state") == "done" and int(job.get("done") or 0) + int(job.get("failed") or 0) == expect:
        log.info("合格: 係が起きて、%d枚を見て done で終わった", expect)
        return 0
    log.error("係が done で終わっていません")
    return 1


if __name__ == "__main__":
    sys.exit(main())
