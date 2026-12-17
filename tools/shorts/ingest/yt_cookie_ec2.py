"""YouTube の Cookie（Secret `YOUTUBE_COOKIES`。yt-dlp 専用アカウント）を、EC2 の Chrome で取り直す（#1811）。
EC2 の上で root として走らせる（`ec2.py run`）。`cdp.py`・`cookie_check.py` と同じ置き場（ubuntu の家の `cdp/`）に置く。

    python3 <置き場>/yt_cookie_ec2.py open     # ログインの窓を出し、見張りを裏で起こして戻る
    python3 <置き場>/yt_cookie_ec2.py status   # 見張りの記録（値は無い。数と伏せた印だけ）

**流れ。** `open` は、何も入っていない使い捨てのプロファイル（`~/cdp-ytdlp`。既定のプロファイルを写さない）で
Chrome を起こし、Google のログインの「メールアドレス」の画面を遠隔デスクトップに出す。ここから先
（メール・パスワード・本人確認）は**あやとの手**。こちらはパスワードを打たない。
同時に裏で見張り（`watch`）を起こす。見張りは5秒ごとにタブの行き先だけを読み、ログインが済んで
`www.youtube.com` に着いた（= youtube.com を一度開いた）ら、すぐに:

1. 入っているアカウントを `ListAccounts` で読み、**あやと本人のアカウント（sha256 で照らす）なら何も書かずに止める**。
   入っているのが1つでなければ止める
2. youtube.com と google.com の Cookie を CDP で読み、Netscape 形式で `/dev/shm` に書く（600）
3. **その場で Chrome を閉じる。** 開いたままだと YouTube が Cookie を回し、書き出したものが数時間で無効になる
4. `cookie_check.py` と同じ数え方で、ログインの印が 10/10 種類あるかを見る。揃っていれば
   base64 にして `gh secret set YOUTUBE_COOKIES` に stdin で渡す（毎晩の取り込みが base64 で読む）。揃っていなければ入れない
5. ファイルを消す。入れたら、プロファイルも消す（そのセッションを二度と開かない）

**値は1字も出さない。** 記録（`~/ytdlp_cookie.log`）に書くのは、伏せたアカウントの形・行数・印の数だけ。

**30分の自動停止を外さない。** 見張りは札も鍵も持たない（`cdp.up()` を呼ばず、ポートに直に繋ぐ）。
あやとが遠隔デスクトップに来なければ、いつもどおり idle-stop が EC2 を止め、見張りも一緒に消える。
来ていれば、あやとの入力が EC2 を起こしたままにする。EC2 が止まったあとにやり直すときは、もう一度 `open`。
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.request

# cdp.py・cookie_check.py は、この道具と同じ置き場に在る
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

NAME = "ytdlp"
HOME = "/home/ubuntu"
UDD = f"{HOME}/cdp-{NAME}"
LOG = f"{HOME}/ytdlp_cookie.log"
OUT = "/dev/shm/.ytdlp_cookies.txt"
REPO = "Ayato-kosaka/live-streaming"
SECRET = "YOUTUBE_COOKIES"
# あやと本人の Google アカウント（メールを小文字にした sha256。google_login.py の AYATO_SHA256 と同じ）。
# **これで入っていたら書かない**（列 ytstudio の Chrome は本人のチャンネル。yt-dlp に本人のログインを渡さない）
AYATO_SHA256 = "fc610098750871be3c2dbc1490ffff5de0e60d720b520366f993698fa8bb4adc"
LOGIN_URL = ("https://accounts.google.com/ServiceLogin?service=youtube&uilel=3&passive=true&hl=ja"
             "&continue=https%3A%2F%2Fwww.youtube.com%2Fsignin%3Faction_handle_signin%3Dtrue%26app%3Ddesktop"
             "%26hl%3Dja%26next%3Dhttps%253A%252F%252Fwww.youtube.com%252F")
WATCH_SECONDS = 3 * 3600


def log(msg: str) -> None:
    line = time.strftime("%Y-%m-%dT%H:%M:%SZ ", time.gmtime()) + msg
    print(line, flush=True)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def mask(email: str) -> str:
    e = email.strip().lower()
    h = hashlib.sha256(e.encode()).hexdigest()
    user, _, dom = e.partition("@")
    return f"{user[:1]}***@{'gmail' if dom == 'gmail.com' else 'other'}(h={h[:8]})"


def port() -> int:
    import cdp
    return cdp._port(NAME)


def page_targets() -> list[dict]:
    # cdp.pages() は札を取るので使わない（見張りが EC2 を起こしたままにしないように）
    return [t for t in json.load(urllib.request.urlopen(f"http://localhost:{port()}/json/list", timeout=5))
            if t.get("type") == "page"]


def where(url: str) -> str:
    return re.sub(r"[?#].*", "", url or "")


def cmd_open() -> int:
    import cdp
    fresh = not os.path.isdir(UDD)
    if fresh:
        # 空の Default を先に作る。無いと up() が既定のプロファイル（あやと本人のログイン入り）を写す
        subprocess.run(["sudo", "-u", "ubuntu", "mkdir", "-p", f"{UDD}/Default"], check=True)
    cdp.up(NAME, LOGIN_URL)
    time.sleep(6)
    ps = page_targets()
    t = cdp.Tab(port(), ps[0], timeout=30, strict=False)
    if "youtube.com" not in (t.js("location.host") or "") and "accounts.google.com" not in (t.js("location.host") or ""):
        t.call("Page.navigate", url=LOGIN_URL)
        time.sleep(6)
    t.call("Page.bringToFront")
    t.shot(f"{HOME}/shots/ytdlp_login.jpg")
    log(f"open: profile={'new' if fresh else 'reuse'} tab={where(t.js('location.href'))}")
    # 見張りを裏で。札は持たない（docstring）
    subprocess.Popen(["setsid", "nohup", sys.executable, os.path.abspath(__file__), "watch"],
                     stdout=open(f"{HOME}/ytdlp_watch.out", "ab"), stderr=subprocess.STDOUT,
                     stdin=subprocess.DEVNULL, start_new_session=True)
    log("open: 見張りを起こした。ログインが済んで youtube.com に着いたら、ひとりでに書き出して閉じる")
    return 0


def list_accounts(t) -> list[str]:
    """入っている Google アカウントのメール（伏せる前）。読めなければ空"""
    pat = r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"
    # ListAccounts は POST でしか答えない（GET は 400）。同じ origin のページから fetch で投げる
    t.call("Page.navigate", url="https://accounts.google.com/robots.txt")
    time.sleep(3)
    body = t.js("fetch('/ListAccounts?gpsia=1&source=ChromiumBrowser&json=standard',"
                "{method:'POST',credentials:'include'}).then(r=>r.text()).catch(e=>'')", await_promise=True) or ""
    found = set(m.lower() for m in re.findall(pat, body))
    if not found:
        # ListAccounts が読めないときは、アカウントのページに出ているメールで見る
        t.call("Page.navigate", url="https://myaccount.google.com/")
        time.sleep(6)
        html = t.js("document.documentElement ? document.documentElement.innerHTML : ''") or ""
        found = set(m.lower() for m in re.findall(pat, html) if not m.lower().endswith(("google.com", "gstatic.com")))
    return sorted(found)


def to_netscape(cookies: list[dict]) -> tuple[str, int]:
    lines = ["# Netscape HTTP Cookie File", ""]
    n = 0
    for c in cookies:
        dom = c.get("domain", "")
        if not (dom.endswith("youtube.com") or dom.endswith("google.com")):
            continue
        sub = "TRUE" if dom.startswith(".") else "FALSE"
        exp = 0 if c.get("session") else int(c.get("expires") or 0)
        prefix = "#HttpOnly_" if c.get("httpOnly") else ""
        lines.append("\t".join([prefix + dom, sub, c.get("path", "/"), "TRUE" if c.get("secure") else "FALSE",
                                str(max(exp, 0)), c["name"], c.get("value", "")]))
        n += 1
    return "\n".join(lines) + "\n", n


def close_chrome() -> None:
    import cdp
    # down() は札を取らない（Browser.close → pkill）
    cdp.down(NAME)


def export(t) -> int:
    from cookie_check import LOGIN_NAMES, scan
    # 1. あやと本人ではないか・1つだけか
    emails = list_accounts(t)
    log(f"accounts: {len(emails)} 件 {[mask(e) for e in emails]}")
    if any(hashlib.sha256(e.encode()).hexdigest() == AYATO_SHA256 for e in emails):
        close_chrome()
        log("STOP: あやと本人のアカウントで入っている。書き出さない（yt-dlp 専用のアカウントで入り直す）")
        return 3
    if len(emails) != 1:
        close_chrome()
        log("STOP: 入っているアカウントが1つでない（読めない）。書き出さない")
        return 3
    # 2. youtube.com をもう一度踏んでから（LOGIN_INFO を確かめる）Cookie を読む
    t.call("Page.navigate", url="https://www.youtube.com/")
    time.sleep(6)
    logged = t.js("(window.ytcfg && ytcfg.get) ? ytcfg.get('LOGGED_IN') : null")
    t.call("Network.enable")
    cookies = t.call("Network.getAllCookies").get("cookies", [])
    # 3. すぐ閉じる
    close_chrome()
    text, n = to_netscape(cookies)
    fd = os.open(OUT, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(text)
    found, soonest, yt = scan(text)
    when = time.strftime("%Y-%m-%d", time.gmtime(soonest)) if soonest else "期限なし"
    log(f"cookies: LOGGED_IN={logged} 行 {n}（youtube.com {yt}）・ログインの印 {len(found)}/{len(LOGIN_NAMES)} 種類・"
        f"いちばん早い期限 {when}")
    try:
        if len(found) != len(LOGIN_NAMES):
            log("STOP: ログインの印が揃っていない。Secret は入れない")
            return 4
        # **base64 にして入れる。** 毎晩の取り込みの `AnimMouse/setup-yt-dlp/cookies` は `base64 -d` で読み、
        # 生のままだと落ちる（書き戻す `cookies/update` も base64 で入れる）。ショートの取り込みはどちらも読める
        import base64
        with open(OUT, "rb") as f:
            b64 = base64.b64encode(f.read())
        r = subprocess.run(["sudo", "-u", "ubuntu", "-i", "--", "gh", "secret", "set", SECRET, "--repo", REPO],
                           input=b64, capture_output=True)
        del b64
        if r.returncode != 0:
            log(f"STOP: gh secret set が {r.returncode} で落ちた（{r.stderr.decode(errors='replace').strip()[:120]}）")
            return 5
        upd = subprocess.run(["sudo", "-u", "ubuntu", "-i", "--", "gh", "secret", "list", "--repo", REPO],
                             capture_output=True, text=True).stdout
        row = next((l for l in upd.splitlines() if l.startswith(SECRET + "\t") or l.split()[:1] == [SECRET]), "")
        log(f"OK: {SECRET} を入れた（{' '.join(row.split()[1:])}）")
        subprocess.run(["rm", "-rf", UDD])
        log("OK: 使い捨てのプロファイルを消した（このセッションは二度と開かない）")
        return 0
    finally:
        os.remove(OUT)


def cmd_watch() -> int:
    import cdp
    end = time.time() + WATCH_SECONDS
    log(f"watch: start pid={os.getpid()}")
    while time.time() < end:
        try:
            ps = page_targets()
        except Exception:
            log("watch: Chrome が居ない。終わる")
            return 2
        hit = next((p for p in ps if where(p.get("url", "")).startswith("https://www.youtube.com/")), None)
        if hit:
            time.sleep(4)
            t = cdp.Tab(port(), hit, timeout=30, strict=False)
            if t.js("(window.ytcfg && ytcfg.get) ? ytcfg.get('LOGGED_IN') : null") is True:
                log("watch: ログインが済んで youtube.com に着いた。書き出す")
                return export(t)
        time.sleep(5)
    log("watch: 時間切れ")
    return 2


def cmd_status() -> int:
    if os.path.exists(LOG):
        print("".join(open(LOG, encoding="utf-8").readlines()[-12:]), end="")
    alive = subprocess.run(["pgrep", "-f", "yt_cookie_ec2.py watch"], capture_output=True, text=True).stdout.split()
    print(f"watch pids: {alive or 'なし'}  profile: {'在る' if os.path.isdir(UDD) else '無い'}")
    return 0


if __name__ == "__main__":
    sub = sys.argv[1] if len(sys.argv) > 1 else ""
    sys.exit({"open": cmd_open, "watch": cmd_watch, "status": cmd_status}.get(sub, lambda: print(__doc__) or 2)())
