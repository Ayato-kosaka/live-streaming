"""遊ぶ島の口（`/island-api/game/*`）に、ある時間帯に何が来て、何を返したかを数える。**読むだけ。**

なぜ要るか。「ゲームを始めようとしたら、じゅんび中のあとクルクルになって閉じた」という報告（2026-12-11）は、
**口が落ちた・遅かった**のか、**端末の中で落ちた**のかで直す所が違う。`functions_log` は直近の何時間を
新しい順に 500 行までしか読めず、報告の時間帯（その日の朝）を窓で切れない。要求の行（応答の番号・かかった時間）も
読まない。ここは窓を切って、要求の行とアプリの行を**数えて表にする**。

ARGS 例:
  {"since": "2026-12-10T22:00:00Z", "until": "2026-12-11T04:00:00Z"}
  {"since": "...", "until": "...", "heads": ["game", "me"]}    数える口の頭（既定は game だけ）
  {"since": "...", "until": "...", "every": "YouTube"}          その種類の端末ごとに、要求の並びを出す（"all" で全部）

出すもの（全部、数と形だけ）:
  1. 口の形 × 応答の番号ごとの回数・かかった時間の中央値／95%／最長、10秒・12秒（画面が待つ上限）を超えた回数
  2. 1時間ごとの回数と 5xx
  3. **同じ端末から `/game/island` が何度も来たか**（描き手を起こすたびに1回来る。読み直しが繰り返されると数が積もる）。
     端末は「IP と UA を、回ごとに作る塩で混ぜた指紋」で見分け、**指紋そのものも出さない**（#1, #2… と番号だけ）
  4. アプリの行（Functions が自分で書いた字）を重さごとに数え、警告と誤りは `logsafe.scrub()` に通してから形ごとに数える
  5. 入れ物の起動（冷えた起動）の回数

**このリポジトリは公開で、Actions のログも誰でも読める。** IP・UA の生の字・本文・書類ID・問い合わせの字は出さない。
UA は種類（iOS の Safari／iOS のアプリの中／Android の Chrome／Android のアプリの中／PC）にだけ畳む。
"""

import hashlib
import os
import re
import secrets
import sys
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone
from urllib.parse import urlparse

from _fs import args, log

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from logsafe import scrub  # noqa: E402

API = "https://logging.googleapis.com/v2/entries:list"
SCOPE = "https://www.googleapis.com/auth/logging.read"
SERVICE = "islandapi"
# 1分に60回までしか引けない（entries.list の上限）。1頁ごとに少し待つ
PAGE_WAIT = 1.1
MAX_PAGES = 120
# 画面（`site/components/game/api.ts` の WAIT_MS）が答えを待つ上限
CLIENT_WAIT_S = 12.0
# 同じ端末の `/game/island` を「読み直しの繰り返し」の候補と見る間隔（秒）
REPEAT_WINDOW_S = 15 * 60
# id らしい段（数字を含むか、12字以上）。`island` `market` のような口の名前は畳まない
ID_SEG = re.compile(r"^(?=.*\d)[A-Za-z0-9_-]{4,}$|^[A-Za-z0-9_-]{12,}$")
WHEN = re.compile(r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$")


def shape(path: str) -> str:
    """id を `:id` に畳んだ口の形。頭の `/islandApi` と `/island-api` は落とす（`api_calls.shape` と同じ頭の決め）。"""
    p = re.sub(r"^(/islandApi)?(/island-api)?", "", path) or "/"
    segs = []
    for i, s in enumerate(p.split("/")):
        segs.append(":id" if i >= 2 and ID_SEG.match(s) else s)
    return "/".join(segs)


def ua_kind(ua: str) -> str:
    """UA を種類にだけ畳む。生の字は出さない。"""
    u = ua or ""
    lo = u.lower()
    if not u:
        return "なし"
    if "headlesschrome" in lo or "playwright" in lo:
        return "自動のブラウザ"
    if not lo.startswith("mozilla"):
        return "ブラウザ以外"
    app = ""
    for tok, name in (("youtube", "YouTube"), ("gsa/", "Google"), ("fban", "Facebook"), ("fbav", "Facebook"),
                      ("instagram", "Instagram"), ("line/", "LINE"), ("twitter", "X"), ("micromessenger", "WeChat")):
        if tok in lo:
            app = name
            break
    if "iphone" in lo or "ipad" in lo or "ipod" in lo:
        # iOS のアプリの中（WKWebView）は「Safari/」の字を持たない。SFSafariViewController は Safari と同じ字
        inapp = app or ("" if "safari/" in lo else "WebView")
        return f"iOS（アプリの中: {inapp}）" if inapp else "iOS の Safari 系"
    if "android" in lo:
        inapp = app or ("WebView" if "; wv)" in lo else "")
        return f"Android（アプリの中: {inapp}）" if inapp else "Android の Chrome 系"
    return "PC"


def secs(lat: str | None) -> float | None:
    """`"0.123s"` → 0.123"""
    if not lat:
        return None
    try:
        return float(str(lat).rstrip("s"))
    except ValueError:
        return None


def pct(xs: list, q: float) -> float:
    if not xs:
        return float("nan")
    s = sorted(xs)
    return s[min(len(s) - 1, int(round(q * (len(s) - 1))))]


def summarize(entries, heads: list, salt: bytes) -> dict:
    """Cloud Logging の行（dict）の並びから、出す表を作る。**外へ出ない**（自己テストで偽の行を渡す）。"""
    req: Counter = Counter()
    lat: dict = defaultdict(list)
    slow10: Counter = Counter()
    slow12: Counter = Counter()
    hourly: dict = defaultdict(Counter)
    kinds: Counter = Counter()
    sev: Counter = Counter()
    msgs: Counter = Counter()
    starts: Counter = Counter()
    seq: dict = defaultdict(list)
    who_kind: dict = {}
    first_ts = last_ts = ""
    for e in entries:
        ts = e.get("timestamp", "")
        first_ts = min(first_ts, ts) if first_ts else ts
        last_ts = max(last_ts, ts)
        ln = e.get("logName", "").rsplit("/", 1)[-1]
        h = e.get("httpRequest")
        if h:
            p = shape(urlparse(h.get("requestUrl", "")).path)
            head = p.split("/")[1] if p.count("/") >= 1 else ""
            if head not in heads:
                continue
            st = str(h.get("status", "?"))
            key = (h.get("requestMethod", "?"), p, st)
            req[key] += 1
            s = secs(h.get("latency"))
            if s is not None:
                lat[key].append(s)
                if s >= 10:
                    slow10[key] += 1
                if s >= CLIENT_WAIT_S:
                    slow12[key] += 1
            hr = ts[:13]
            hourly[hr]["要求"] += 1
            k0 = ua_kind(h.get("userAgent", ""))
            hourly[hr][k0] += 1
            if st.startswith("5"):
                hourly[hr]["5xx"] += 1
            k = ua_kind(h.get("userAgent", ""))
            kinds[k] += 1
            fp = hashlib.sha256(salt + (h.get("remoteIp", "") + "|" + h.get("userAgent", "")).encode()).hexdigest()
            seq[fp].append((ts, p, st, s))
            who_kind[fp] = k
            continue
        if "varlog%2Fsystem" in ln or ln.endswith("system"):
            m = str(e.get("textPayload") or (e.get("jsonPayload") or {}).get("message") or "")
            if re.search(r"start", m, re.I):
                starts[ts[:13]] += 1
            continue
        sv = e.get("severity", "DEFAULT")
        sev[sv] += 1
        if sv in ("WARNING", "ERROR", "CRITICAL", "ALERT", "EMERGENCY"):
            m = e.get("textPayload")
            if m is None:
                p = e.get("jsonPayload") or {}
                m = p.get("message") or ""
            # 伏せてから、数字と長い id を畳んで形にする（伏せてから切る）
            t = scrub(str(m))
            t = re.sub(r"[A-Za-z0-9_-]{16,}", "…", t)
            t = re.sub(r"\d+", "N", t)
            msgs[(sv, t[:110])] += 1
    # 同じ端末から `/game/island` が窓の中で2回以上
    repeats = []
    for fp, rows in seq.items():
        isl = [r for r in rows if r[1] == "/game/island"]
        if len(isl) < 2:
            continue
        t = [datetime.strptime(r[0][:19], "%Y-%m-%dT%H:%M:%S") for r in isl]
        best = 1
        j = 0
        for i in range(len(t)):
            while (t[i] - t[j]).total_seconds() > REPEAT_WINDOW_S:
                j += 1
            best = max(best, i - j + 1)
        if best >= 2:
            span = (t[-1] - t[0]).total_seconds()
            calls = Counter(r[1] + " " + r[2] for r in rows)
            repeats.append({"kind": who_kind[fp], "island": len(isl), "best15": best, "span_s": span,
                            "first": isl[0][0][:19], "calls": ", ".join(f"{k}×{n}" for k, n in calls.most_common(6))})
    repeats.sort(key=lambda r: (-r["best15"], r["first"]))
    # 端末ごとの並び（時刻・口・番号・秒）。最初の時刻の順
    seqs = sorted(({"kind": who_kind[fp], "rows": rows} for fp, rows in seq.items()), key=lambda x: x["rows"][0][0])
    return {"seqs": seqs, "req": req, "lat": lat, "slow10": slow10, "slow12": slow12, "hourly": hourly, "kinds": kinds,
            "sev": sev, "msgs": msgs, "starts": starts, "repeats": repeats, "clients": len(seq),
            "first": first_ts, "last": last_ts}


def report(r: dict, since: str, until: str, every: str = "") -> None:
    log.info("窓 %s 〜 %s（読めた行の最初 %s・最後 %s）", since, until, r["first"][:19] or "なし", r["last"][:19] or "なし")
    total = sum(r["req"].values())
    log.info("要求 %d 回・端末 %d（IP と UA の指紋。出さない）", total, r["clients"])
    log.info("── 口の形 × 応答（回数・秒の中央値/95%%/最長・10秒以上・%.0f秒以上）", CLIENT_WAIT_S)
    for key in sorted(r["req"], key=lambda k: (k[1], k[0], k[2])):
        xs = r["lat"].get(key, [])
        log.info("  %-5s %-22s %s %5d回  %.2f / %.2f / %.2f  %d  %d", key[0], key[1], key[2], r["req"][key],
                 pct(xs, 0.5), pct(xs, 0.95), max(xs) if xs else float("nan"), r["slow10"][key], r["slow12"][key])
    log.info("── 1時間ごと（UTC）")
    for hr in sorted(r["hourly"]):
        c = r["hourly"][hr]
        kk = " / ".join(f"{k} {n}" for k, n in c.most_common() if k not in ("要求", "5xx"))
        log.info("  %s  要求 %d  5xx %d  入れ物の起動 %d  （%s）", hr, c["要求"], c["5xx"], r["starts"].get(hr, 0), kk)
    log.info("── 端末の種類")
    for k, n in r["kinds"].most_common():
        log.info("  %-28s %d", k, n)
    log.info("── 同じ端末から /game/island が2回以上（15分の中のいちばん多い回数の順）: %d 台", len(r["repeats"]))
    for i, x in enumerate(r["repeats"][:30], 1):
        log.info("  #%d %s  island %d回（15分の中で最大 %d）・最初 %s・幅 %.0f秒  %s", i, x["kind"], x["island"], x["best15"],
                 x["first"], x["span_s"], x["calls"])
    if every:
        pick = [x for x in r["seqs"] if every == "all" or every in x["kind"]]
        log.info("── 端末ごとの並び（%s。%d 台。時刻・口・番号・秒）", every, len(pick))
        for i, x in enumerate(pick[:60], 1):
            line = "  ".join(f"{t[11:19]} {p} {st} {sec if sec is not None else '?'}" for t, p, st, sec in x["rows"][:12])
            log.info("  @%d %s  %s", i, x["kind"], line)
    log.info("── アプリの行（重さごと）: %s", " / ".join(f"{k} {n}" for k, n in r["sev"].most_common()))
    for (sv, t), n in r["msgs"].most_common(40):
        log.info("  %-8s %4d  %s", sv, n, t)


def main() -> None:
    a = args()
    since = str(a.get("since", ""))
    until = str(a.get("until", ""))
    if not WHEN.match(since) or not WHEN.match(until):
        log.error('since と until は "2026-12-10T22:00:00Z" の形で渡してください')
        raise SystemExit(2)
    heads = [str(x) for x in a.get("heads", ["game"])]
    for h in heads:
        if not re.fullmatch(r"[a-z0-9_-]+", h):
            log.error("口の頭に使えるのは英小文字・数字・-_ だけです: %r", h)
            raise SystemExit(2)

    from config import BQ_PROJECT_ID
    import google.auth
    from google.auth.transport.requests import AuthorizedSession

    creds, _ = google.auth.default(scopes=[SCOPE])
    sess = AuthorizedSession(creds)
    filt = " AND ".join([
        'resource.type="cloud_run_revision"',
        f'resource.labels.service_name="{SERVICE}"',
        f'timestamp>="{since}"',
        f'timestamp<"{until}"',
    ])

    def pull():
        token = None
        for _ in range(MAX_PAGES):
            body = {"resourceNames": [f"projects/{BQ_PROJECT_ID}"], "filter": filt, "orderBy": "timestamp asc", "pageSize": 1000}
            if token:
                body["pageToken"] = token
            res = sess.post(API, json=body, timeout=90)
            if res.status_code == 429:
                time.sleep(20)
                continue
            if res.status_code != 200:
                log.error("Cloud Logging が %d を返しました", res.status_code)
                log.error("%s", scrub(res.text)[:300])
                raise SystemExit(2)
            j = res.json()
            yield from j.get("entries", [])
            token = j.get("nextPageToken")
            if not token:
                return
            time.sleep(PAGE_WAIT)
        log.warning("頁の上限（%d）で切りました。数は下限です", MAX_PAGES)

    rows = list(pull())
    log.info("読めた行 %d（要求・アプリ・入れ物の行を合わせて）", len(rows))
    report(summarize(rows, heads, secrets.token_bytes(16)), since, until, str(a.get("every", "")))


if __name__ == "__main__":
    main()
