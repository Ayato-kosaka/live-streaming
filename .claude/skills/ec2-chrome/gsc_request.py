"""**Search Console の URL 検査で「インデックス登録をリクエスト」を押す。**（EC2 の上で動く。#1262・#332）

    # 手元から（EC2 が起きていること。札は `ytstudio` の列。止めるのは idle-stop に任せる）
    python3 .claude/skills/ec2-chrome/ec2.py put .claude/skills/ec2-chrome/gsc_request.py /home/ubuntu/cdp/gsc_request.py
    python3 .claude/skills/ec2-chrome/ec2.py run <(echo 'cd /home/ubuntu/cdp && python3 gsc_request.py https://ayato-arigato.com/travel/bulgaria/sofia') 600

1面ごとに1行: 押す前の状態（「URL is on Google」など）・押したあと（リクエスト済み／上限／読めなかった）。
最後の画面を `/home/ubuntu/shots/gsc-<n>.jpg` に撮る（`ec2.py get` で持ち帰って見る）。

## なぜ道具にしたか

2026-11-18 に2回、手で CDP を組んで押した（#1264 の街と国の面・#1295 の地図の絵を読ませ直す）。1回目は押したあとの窓を
3分の内に読み取れず、「通ったかは、あすの URL 検査で」と書いた。**同じ仕事を2回したら道具にする**（`CLAUDE.md`）。
最初の版は検査の頁へ URL で直に行って 404 だった。頭の検査の欄に打つ形に直して、同じ日にソフィアと表紙で
「Indexing requested（優先のクロールの列に入った）」まで読み取れた。

## 決めごと

- **設定は何も変えない。** 押すのは URL 検査の「インデックス登録をリクエスト」だけ（あやと島の Search Console の決め。#1262）
- 1日に押せる数には上限がある（Google の側。数は公表されていない）。**上限と出たら、同じプロパティの残りは押さない**（上限はプロパティごと。
  旧い家が上限の日に、新しい家まで止めない）
- 画面の言葉は英語と日本語の両方を見る（あやとの Chrome は英語で出ていた。2026-11-18）
- Chrome は `ytstudio` のプロファイル（あやとの Google でログイン済み。`/youtube-studio`）。ログインが切れていたら
  「入っていない」と1行出して止める（パスワードは打たない）
- **アカウントは番号で選ばない。** 番号を付けずに開くと1番目のアカウントになり、Search Console の権限が無ければ入口の案内
  （`/search-console/about`）へ回される。Google のアカウントを選ぶ画面で、控えてある印（`google_login.py` の `AYATO_SHA256`）に
  合うものだけを押し、着いた番号（`/u/1` など）で開く。順に試さない（`docs/island-standards.md` §18 の4）
- **`ytstudio` が切れていても、ほかの束は生きていることがある。** あやとが入り直すのは、そのとき画面に出ていた Chrome なので、
  別の束に入る（2026-12-24 は `doneruyt`）。`GSC_CHROME=doneruyt` で選び、`ec2.py hold` の列も同じ名前にする
- **開いたままのタブで「入れている」と判断しない。** ログアウトしたあとも、前の画面が残って見える（同じ日に読み違えた）
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import sys
import time
import urllib.parse

sys.path.insert(0, "/home/ubuntu/cdp")
from cdp import tab, up  # noqa: E402
from google_login import AYATO_SHA256, FIND  # noqa: E402

# どの Chrome で開くか。`ytstudio` のログインが切れていて、別の束（`doneruyt` など）だけ生きている日がある（2026-12-24）
CHROME = os.environ.get("GSC_CHROME", "ytstudio")
PROPERTY = "sc-domain:ayato-arigato.com"
# 引っ越す前の家。Google は旧い表紙を 2026-09-05 に読んだきりで、301（2026-11-17）を知らないまま
# 「正規のページ」として持ち続けていた（2026-12-23）。**旧い URL は旧いプロパティからしか検査できない**
OLD_HOME = "https://live-streaming-d3cac.web.app/"
BTN = ["REQUEST INDEXING", "Request indexing", "インデックス登録をリクエスト"]
DONE = ["Indexing requested", "インデックス登録をリクエスト済み", "priority crawl queue", "優先クロール キュー", "優先クロールキュー"]
# 画面の実物は「Quota Exceeded」（2026-12-23）。大文字小文字が違うだけで「4分で読めなかった」になったので、小文字で比べる
QUOTA = ["quota exceeded", "daily quota", "割り当て", "上限に達し"]
# Google の側の一時の失敗。窓が出たまま変わらないので、4分待たずに次へ行く（2026-12-25。上限ではないので、残りは押してよい）
OOPS = ["something went wrong", "had a problem submitting", "問題が発生しました"]
STATES = ["URL is on Google", "URL is not on Google", "URL is unknown to Google",
          "URL は Google に登録されています", "URL が Google に登録されていません", "URL は Google に認識されていません"]
SIGNIN = ["Sign in", "ログイン"]


def body(t) -> str:
    return t.js("document.body ? document.body.innerText : ''") or ""


def account(t) -> str | None:
    """Search Console を持っている（あやとの）アカウントの番号（`/u/1` など。1番目なら空）。入れなければ None"""
    t.go("https://accounts.google.com/AccountChooser?continue="
         + urllib.parse.quote("https://search.google.com/search-console", safe=""), wait=5)
    got = t.js(FIND) or {}
    mine = [a for a in got.get("accounts", []) if hashlib.sha256(a["id"].encode()).hexdigest() == AYATO_SHA256]
    if not mine:
        print(f"アカウントを選ぶ画面に、あやとのアカウントが無い（{got.get('kind')}・{len(got.get('accounts', []))}件）")
        return None
    t.click_at(mine[0]["x"], mine[0]["y"])
    for _ in range(15):
        time.sleep(2)
        m = re.match(r"https://search\.google\.com(/u/\d+)?/search-console(?!/about)", t.url() or "")
        if m:
            return m.group(1) or ""
    print("アカウントを選んだあと、Search Console に着かなかった（パスワードを求められているなら、打たずに止める）")
    return None


def main(urls: list[str]) -> int:
    if not urls:
        print("URL を渡してください")
        return 2
    up(CHROME, "https://search.google.com/search-console")
    t = tab(CHROME, new=True)              # ほかの人が開いたままのタブを使わない
    who = account(t)
    if who is None:
        t.shot("/home/ubuntu/shots/gsc-0.jpg")
        return 1
    code = 0
    full = set()                              # 今日の上限に当たったプロパティ
    for n, u in enumerate(urls):
        prop = OLD_HOME if u.startswith(OLD_HOME) else PROPERTY
        if prop in full:
            print(f"{u}\t押していない（このプロパティは今日の上限）", flush=True)
            continue
        home = f"https://search.google.com{who}/search-console?resource_id={urllib.parse.quote(prop, safe='')}"
        # 検査の頁へ URL で直に行くと 404 だった（2026-11-18）。人と同じく、頭の「Inspect any URL」の欄に打って Enter
        t.go(home, wait=8)
        box = ("[...document.querySelectorAll('input')].find(i => /Inspect any URL|URL を検査|URL の検査/"
               ".test((i.getAttribute('aria-label') || '') + (i.placeholder || '')) && i.getBoundingClientRect().width > 0)")
        try:
            t.click(box)
        except RuntimeError:
            b = body(t)
            signed_out = any(x in b[:400] for x in SIGNIN)
            print(f"{u}\t前: {'入っていない（ログインが切れている）' if signed_out else '検査の欄が見つからなかった'}", flush=True)
            t.shot(f"/home/ubuntu/shots/gsc-{n}.jpg")
            return 1
        time.sleep(0.5)
        t.type(u)
        time.sleep(0.5)
        t.key("Enter", "Enter", 13)
        time.sleep(6)
        st, b = None, ""
        for _ in range(60):                      # 検査の結果が出るまで（ふつう 10〜40秒）
            b = body(t)
            st = next((s for s in STATES if s in b), None)
            if st and any(x in b for x in BTN):
                break
            time.sleep(2)
        if not st:
            signed_out = any(x in b[:400] for x in SIGNIN) and "search-console" not in (t.url() or "")
            print(f"{u}\t前: {'入っていない（ログインが切れている）' if signed_out else '検査の結果が読めなかった'}")
            t.shot(f"/home/ubuntu/shots/gsc-{n}.jpg")
            code = 1
            if signed_out:
                return 1
            continue
        find = ("(() => { const want = %s; const els = [...document.querySelectorAll('span,div,button,[role=button]')];"
                " for (const w of want) { const e = els.find(x => x.childElementCount === 0 && x.textContent.trim() === w"
                " && x.getBoundingClientRect().width > 0); if (e) return e.closest('[role=button],button') || e; }"
                " return null; })()") % json.dumps(BTN)
        try:
            t.click(find)
        except RuntimeError:
            print(f"{u}\t前: {st}\t後: 押すところが見つからなかった")
            t.shot(f"/home/ubuntu/shots/gsc-{n}.jpg")
            code = 1
            continue
        res = None
        for _ in range(120):                     # リクエストの窓（ふつう 1〜2分。前回は3分で読めなかった）
            b = body(t)
            if any(x in b for x in DONE):
                res = "リクエスト済み"
                break
            if any(x in b.lower() for x in QUOTA):
                res = "上限（今日はもう押せない）"
                break
            if any(x in b.lower() for x in OOPS):
                res = "Google の側で失敗（あとで押し直す）"
                break
            time.sleep(2)
        print(f"{u}\t前: {st}\t後: {res or '4分で読めなかった'}", flush=True)
        t.shot(f"/home/ubuntu/shots/gsc-{n}.jpg")
        if res and res.startswith("上限"):
            full.add(prop)
            code = 1
        if not res or res.startswith("Google の側"):
            code = 1
        # 窓を閉じて次へ（閉じなくても次の go で消えるが、押しどころを残さない）
        t.key("Escape")
    return code


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
