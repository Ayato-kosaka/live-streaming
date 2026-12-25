"""**Search Console の週の数を API で読んで、#1262 に表を1コメント書く。**（SEO・AIO の PDCA の Check）

    python3 python/seo_weekly.py --dry-run                 # 表を標準出力へ（issue に書かない）
    python3 python/seo_weekly.py                           # 表を #1262 に1コメント
    python3 python/seo_weekly.py --dry-run --inspect 5     # URL 検査を5面だけ（試すとき）
    python3 python/seo_weekly.py --audit audit.txt         # seo_audit の合否を表に添える

終了コード 0=全部読めた / 1=読めなかった節がある（表には「読めなかった」と書いて出す） /
**2=1つも読めなかった**（鍵・権限・API が止まっている。`docs/island-standards.md` §15）。

## なぜ要るか

あやと（2026-11-18）「SEO・AIO はできる対策は全部やって、PDCA 回せるようにしてね」。
それまで Search Console の数は、EC2 の Chrome で画面の字を読んで issue に手で写していた（#1200 #1262）。
**人が読みに行く週は数が残り、行かない週は何も残らない。** Check を人の手から外す。

## 何を読むか（`python/data/seo_targets.json` が決める。語を足すのはそちら）

| 節 | API | 中身 |
| --- | --- | --- |
| 島ぜんたい | searchAnalytics（次元なし・`page`）＋ 本番の面の `datePublished` | この週・前週・28日の クリック／表示／平均順位。**公開から4週以上の面だけの数**・クリックのあった面・先に決めた判定の日 |
| 狙う語 | searchAnalytics（`query`） | 狙う語ごと（言い換えは束ねる）の 表示・クリック・平均順位（前週比） |
| 面ごと | searchAnalytics（`page`）＋ URL 検査 | 決めた面の 表示・クリック・順位と、Google の台帳での状態 |
| 画像検索 | searchAnalytics（`type: image`） | 画像検索ぜんたいと、「見どころマップ」を含む語・地図の語 |
| 載った面 | URL 検査（sitemap の全面） | Google に載っている面の数（前週比は前の週のコメントの印から） |
| sitemap | sitemaps.list | 最終読み込み・送った数・エラー |
| YouTube へ出た人 | Firestore の `islandFlow`（口 `POST /flow` が数えた日ごとの人数） | 検索・AI から着いた人数 → YouTube へ出た人数・率。来かた別・着いた面の種類別・着いた面の上位（`python/island_flow.py`） |
| 点数 | `seo_score.py`（YouTube Data API で説明欄も） | 決めた面の 100点満点と、いちばん失っている3つ |

**手元の採点（`python3 python/seo_score.py`）が引く数も、ここで印に残す**（#1262）。この箱からは Search Console も
YouTube の説明欄も読めないので、週の表の印から引く:

- `impr` — 面ごとの週の表示（**表示のあった面だけ**。印に無い面は 0。`impr_ok` が無い週は読めなかった）
- `yt` — `/travel/` の面ぜんぶの［説明欄がその面を指している本数, 読めた本数］（貼っている動画の説明欄。API で読む）

週は「3日前まで」の7日（Search Console の数は2〜3日遅れて固まる）。前週はその前の7日。

## 「0」を答えにしない

- **API が読めなかった節は「読めなかった（理由）」と書く。** 0 と書かない。終了コードも 1 にする
- 読めたのに行が無い語は **「—」**。Search Console は打った人の少ない語を伏せる（#1262 で 13表示のうち
  語が出たのは3語）ので、「表示 0」と「少なくて伏せられた」を見分けられない。見分けられないものを 0 と書かない

## 公開のログ・issue に出さないもの

- **狙う語以外の語は、1つも出さない**（数と表示の合計だけ）。打たれた語には人の名前が混ざりうる
- 鍵の値。認証は `GOOGLE_APPLICATION_CREDENTIALS`（`google-github-actions/auth` が置く）から読むだけで、出さない

## 鍵

新しい秘密は作らない。`FIREBASE_SERVICE_ACCOUNT` のサービスアカウントを Search Console の
`sc-domain:ayato-arigato.com` に「制限付き」で足し（2026-11-18）、プロジェクト `live-streaming-d3cac` で
Search Console API を有効にした（同じ日）。読むだけの scope（`webmasters.readonly`）しか求めない。
9節の Firestore も同じサービスアカウントで読む（毎晩の島の集計がもう使っている鍵）。Firestore には読むだけの
scope が無いので、**札を分けて作る**（Search Console の札は読むだけのまま）。こちらが送るのは読む要求2本だけ。

## 対照

`python/seo_weekly_selftest.py`。手元の口に偽の Search Console と偽の GitHub を立てて回す（外に出ない）。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGETS = ROOT / "python" / "data" / "seo_targets.json"

SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
# 偽の口へ向けるのは対照だけ（`seo_weekly_selftest.py`）。本番では読まない
API = os.environ.get("SEO_WEEKLY_API_BASE", "https://searchconsole.googleapis.com").rstrip("/")
FS_SCOPE = "https://www.googleapis.com/auth/datastore"
FS_API = os.environ.get("SEO_WEEKLY_FS_BASE", "https://firestore.googleapis.com").rstrip("/")
GH_API = os.environ.get("GITHUB_API_URL", "https://api.github.com").rstrip("/")
REPO = os.environ.get("GITHUB_REPOSITORY", "Ayato-kosaka/live-streaming")

# 前の週のコメントを見分ける印。**中の JSON を前週比に使う**（載った面の数は API が履歴を持たない）
MARK = "<!-- seo-weekly v1 "
# 8節（点数）を付けるか。点数は本番・YouTube・検索の結果を読みに行くので、対照（偽の Search Console）では切る
SCORE = os.environ.get("SEO_WEEKLY_SCORE", "1") != "0"
LAG_DAYS = 3
# URL 検査は 1プロパティ 1分 600回・1日 2,000回まで。1回 5秒ほどかかる（2026-11-18、本物の鍵で 149面に
# 約14分）ので、4本ずつ並べる（1分 50回ほど。上限の 1/10）。1本ごとに少し待つ
INSPECT_PAUSE = 0.25
INSPECT_WORKERS = 4
# 名前の検索（0節）を1語につき何回引くか。同じ語でも、出る回と出ない回がある（2026-12-23、PC で3回中1回だけ1位・
# 2回は圏外）。1回だけ引くと、たまたま出た週に「出ている」と書いてしまう
BRAND_TRIES = 3
# 「前から在る面」と呼ぶ、公開からの日数（`docs/seo.md` 3章の4週の線と同じ）
OLD_DAYS = 28
# 判定のコメントの見出しに要る、結論の字
JUDGE_WORDS = "合格|不合格|続ける|変える|やめる"
# 語の順位を引くとき、次の語まで空ける秒
RANK_PAUSE = 5
BRAND_PAUSE = 6
# 理由の字は長いと表が崩れる。API の返事には鍵は入らない（入るのはサービスアカウントの名前まで）
WHY_MAX = 140


class Unread(Exception):
    """読めなかった。**0 として扱わない**ための印"""


# ---- 字をそろえる ------------------------------------------------------

def norm_q(s: str) -> str:
    """打たれた語を比べる形に。全角半角・大小・空白の違いは同じ語として数える"""
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", s)).lower()


def norm_path(url: str, origin: str) -> str | None:
    """Search Console の URL を島の道に。錨（`#see-…`）は同じ面として束ねる。島の外は None"""
    u = urllib.parse.urlsplit(url)
    o = urllib.parse.urlsplit(origin)
    if u.netloc.lower() != o.netloc.lower():
        return None
    p = u.path or "/"
    return p.rstrip("/") or "/"


# ---- 外に出る ----------------------------------------------------------

def http(method: str, url: str, token: str | None = None, body: dict | None = None,
         timeout: float = 60) -> tuple[int, dict | list | None, dict]:
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Accept", "application/json")
    req.add_header("User-Agent", "seo-weekly/1.0")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read()
            return r.status, (json.loads(raw) if raw else None), dict(r.headers)
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            got = json.loads(raw)
        except ValueError:
            got = {"error": {"message": raw[:WHY_MAX].decode("utf-8", "replace")}}
        return e.code, got, dict(e.headers or {})


def why(code: int, got) -> str:
    msg = ""
    if isinstance(got, dict):
        err = got.get("error")
        msg = err.get("message", "") if isinstance(err, dict) else str(err or got.get("message", ""))
    msg = re.sub(r"\s+", " ", msg).strip()
    return f"HTTP {code}" + (f": {msg[:WHY_MAX]}" if msg else "")


def google_token(scope: str = SCOPE) -> str:
    """鍵は `GOOGLE_APPLICATION_CREDENTIALS` から。**値はどこにも出さない**"""
    fake = os.environ.get("SEO_WEEKLY_FAKE_TOKEN")
    if fake is not None:  # 対照だけ
        if not fake:
            raise Unread("鍵が読めない（対照: 空の鍵）")
        return fake
    try:
        import google.auth
        import google.auth.transport.requests
    except ImportError as e:
        raise Unread(f"google-auth が入っていない（{e.name}）") from None
    try:
        creds, _ = google.auth.default(scopes=[scope])
        creds.refresh(google.auth.transport.requests.Request())
    except Exception as e:  # noqa: BLE001 — どの形で落ちても「読めなかった」に寄せる
        raise Unread(f"鍵が読めない（{type(e).__name__}）") from None
    return creds.token


class Console:
    def __init__(self, site: str, token: str):
        self.site = site
        self.token = token
        self.calls = 0

    def _site(self) -> str:
        return urllib.parse.quote(self.site, safe="")

    def query(self, start: date, end: date, dims: list[str], kind: str = "web") -> list[dict]:
        rows: list[dict] = []
        start_row = 0
        while True:
            body = {"startDate": start.isoformat(), "endDate": end.isoformat(), "dimensions": dims,
                    "type": kind, "rowLimit": 25000, "startRow": start_row}
            code, got, _ = http("POST", f"{API}/webmasters/v3/sites/{self._site()}/searchAnalytics/query",
                                self.token, body)
            self.calls += 1
            if code != 200 or not isinstance(got, dict):
                raise Unread(why(code, got))
            page = got.get("rows") or []
            rows += page
            if len(page) < 25000:
                return rows
            start_row += len(page)

    def sitemaps(self) -> list[dict]:
        code, got, _ = http("GET", f"{API}/webmasters/v3/sites/{self._site()}/sitemaps", self.token)
        self.calls += 1
        if code != 200 or not isinstance(got, dict):
            raise Unread(why(code, got))
        return got.get("sitemap") or []

    def inspect(self, url: str) -> dict:
        body = {"inspectionUrl": url, "siteUrl": self.site, "languageCode": "ja"}
        code, got, _ = http("POST", f"{API}/v1/urlInspection/index:inspect", self.token, body)
        self.calls += 1
        if code != 200 or not isinstance(got, dict):
            raise Unread(why(code, got))
        return (got.get("inspectionResult") or {}).get("indexStatusResult") or {}


def sitemap_urls(origin: str) -> list[str]:
    """本番の sitemap.xml の `<loc>`。読めなければ Unread"""
    req = urllib.request.Request(f"{origin}/sitemap.xml", headers={"User-Agent": "seo-weekly/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            xml = r.read().decode("utf-8", "replace")
    except (urllib.error.URLError, TimeoutError) as e:
        raise Unread(f"sitemap が読めない（{getattr(e, 'code', '') or type(e).__name__}）") from None
    locs = [unicodedata.normalize("NFC", m.strip()) for m in re.findall(r"<loc>\s*([^<]+?)\s*</loc>", xml)]
    if not locs:
        raise Unread("sitemap に `<loc>` が1つも無い")
    seen: dict[str, None] = {}
    for u in locs:
        seen.setdefault(u, None)
    return list(seen)


# ---- 数える ------------------------------------------------------------

def weeks(today: date) -> dict[str, tuple[date, date]]:
    end = today - timedelta(days=LAG_DAYS)
    return {
        "now": (end - timedelta(days=6), end),
        "prev": (end - timedelta(days=13), end - timedelta(days=7)),
        "d28": (end - timedelta(days=27), end),
    }


def total(rows: list[dict]) -> dict:
    """行を足す。順位は表示で重み付けした平均（Search Console の画面と同じ平均のしかた）"""
    imp = sum(r.get("impressions", 0) for r in rows)
    clk = sum(r.get("clicks", 0) for r in rows)
    pos = (sum(r.get("position", 0) * r.get("impressions", 0) for r in rows) / imp) if imp else None
    return {"impressions": imp, "clicks": clk, "position": pos, "rows": len(rows)}


def by_query(rows: list[dict]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for r in rows:
        out.setdefault(norm_q((r.get("keys") or [""])[0]), []).append(r)
    return out


def by_page(rows: list[dict], origin: str) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for r in rows:
        p = norm_path((r.get("keys") or [""])[0], origin)
        if p is not None:
            out.setdefault(p, []).append(r)
    return out


def pick(groups: dict[str, list[dict]], queries: list[str]) -> dict:
    want = {norm_q(q) for q in queries}
    return total([r for k, rs in groups.items() if k in want for r in rs])


def containing(groups: dict[str, list[dict]], words: list[str]) -> dict:
    ws = [norm_q(w) for w in words]
    return total([r for k, rs in groups.items() if any(w in k for w in ws) for r in rs])


# ---- 表にする ----------------------------------------------------------

def num(n: int | float) -> str:
    return f"{n:,}"


def pos_s(p: float | None) -> str:
    return "—" if p is None else f"{p:.1f}位"


def cell(now: dict | None, prev: dict | None, key: str) -> str:
    """この週（前週）。行が無ければ「—」。**0 は行があって 0 のときだけ**"""
    def one(t: dict | None) -> str:
        if t is None:
            return "読めなかった"
        if not t["rows"]:
            return "—"
        return pos_s(t["position"]) if key == "position" else num(t[key])
    a, b = one(now), one(prev)
    # どちらの週も行が無いなら「—」だけ（15語の表がほとんど「—（前週 —）」で埋まると、動いた行が見えない）
    return "—" if a == b == "—" else f"{a}（前週 {b}）"


def table(head: list[str], rows: list[list[str]]) -> str:
    out = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    out += ["| " + " | ".join(c.replace("|", "／") for c in r) + " |" for r in rows]
    return "\n".join(out)


STATE_JA = {
    "PASS": "載っている",
    "NEUTRAL": "載っていない",
    "FAIL": "載っていない（問題あり）",
    "PARTIAL": "載っている（一部に問題）",
    "VERDICT_UNSPECIFIED": "分からない",
}


def inspect_word(st: dict) -> str:
    v = STATE_JA.get(st.get("verdict", ""), st.get("verdict", "") or "分からない")
    bits = []
    cov = st.get("coverageState")
    if cov and st.get("verdict") != "PASS":
        bits.append(cov)
    if st.get("indexingState") in ("BLOCKED_BY_META_TAG", "BLOCKED_BY_HTTP_HEADER"):
        bits.append("noindex")
    crawl = (st.get("lastCrawlTime") or "")[:10]
    if crawl:
        bits.append(f"最終クロール {crawl}")
    g, u = st.get("googleCanonical"), st.get("userCanonical")
    if g and u and g.rstrip("/") != u.rstrip("/"):
        bits.append(f"Google の正は {g}")
    return v + (f"（{'・'.join(bits)}）" if bits else "")


def comments(issue: int, repo: str, gh_token: str | None) -> list[dict] | None:
    """issue のコメントぜんぶ（古い順）。**途中で読めなくなったら None**（欠けた一覧から「書かれていない」と言わない）"""
    if not (repo and gh_token):
        return None
    out: list[dict] = []
    for page in range(1, 50):
        code, got, _ = http("GET", f"{GH_API}/repos/{repo}/issues/{issue}/comments?per_page=100&page={page}",
                            gh_token)
        if code != 200 or not isinstance(got, list):
            return None
        out += got
        if len(got) < 100:
            return out
    return None


def read_prev(coms: list[dict] | None) -> dict | None:
    """前の週のコメントの印（JSON）。無い・読めないなら None（前週比を「—」にする）"""
    last = None
    for c in coms or []:
        body = c.get("body") or ""
        i = body.find(MARK)
        if i >= 0:
            j = body.find("-->", i)
            try:
                last = json.loads(body[i + len(MARK):j].strip())
            except ValueError:
                pass
    return last


def brand_section(cfg: dict, unread: list[str], serp, images, pause: float = BRAND_PAUSE) -> tuple[list[str], list[str]]:
    """0節の「名前で探した人が着くか」。(表の行, 要対応の行)

    Search Console は、打った人が少ない語を伏せる。「あやと島」は28日で1行も出ない（2026-12-23）ので、
    **Search Console だけを見ていると、名前で出なくなっても分からない。** 検索結果を実際に引いて順位を見る。
    0件しか返らなかった回は「圏外」ではなく「読めなかった」に数える（止められたときも0件になる）。
    """
    b = cfg.get("brand")
    if not b:
        return [], []
    host = urllib.parse.urlsplit(cfg["origin"]).netloc
    rows, act = [], []
    for q in b["queries"]:
        tries = []
        for _ in range(BRAND_TRIES):
            got = serp(q)
            if got:
                tries.append(got)
            time.sleep(pause)
        if len(tries) < BRAND_TRIES:
            unread.append(f"名前の検索「{q}」: {BRAND_TRIES}回のうち {BRAND_TRIES - len(tries)}回は結果が0件（止められたか、画面の形が変わった）")
        if not tries:
            rows.append([q, "読めなかった", "読めなかった", "読めなかった"])
            continue
        ranks = [next((r["rank"] for r in t if urllib.parse.urlsplit(r["url"]).netloc == host), None) for t in tries]
        old = any(urllib.parse.urlsplit(r["url"]).netloc == b["old"] for t in tries for r in t)
        top = sum(1 for r in ranks if r == 1)
        rows.append([q, f"{top}/{len(tries)}回", "・".join("圏外" if r is None else f"{r}位" for r in ranks),
                     "**出ている**" if old else "出ていない"])
        if top < len(tries):
            act.append(f"「{q}」で {len(tries)}回中 {len(tries) - top}回、公式サイトが1位に出ていない")
        if old:
            act.append(f"「{q}」で旧ドメイン（{b['old']}）が出ている。`/sitemap-old.xml` が旧ドメインで 200 か・旧い表紙の最後のクロール日を見る（`docs/seo.md` 4章）")
        time.sleep(pause)
    q = b["queries"][0]
    pics = images(q)
    if not pics:
        unread.append(f"画像検索「{q}」: 結果が0件")
        line = "画像検索は**読めなかった**。"
    else:
        own = [p for p in pics if urllib.parse.urlsplit(p["page"]).netloc == host]
        line = (f"画像検索「{q}」の上位{len(pics)}枚のうち、自分の絵は {len(own)}枚"
                + (f"（先頭は {own[0]['rank']}番目の `{urllib.parse.urlsplit(own[0]['img']).path}`）。" if own else "。"))
        if not own:
            act.append(f"画像検索「{q}」に自分の絵が1枚も出ていない")
    return [table(["語", "1位に出た回", "引いた回ごとの順位", "旧ドメイン"], rows), "", line], act


def acted(coms: list[dict] | None) -> str | None:
    """前の週の表のあとに、次の手（Act）のコメントが書かれたか。書かれていなければ、その表の日付を返す。

    毎週の定時の表は 2026-11-23〜12-21 に5回出たが、Act は 12-08 の1回だけだった（12-23 に数えた）。**表は出ていたのに、誰も手を決めていなかった。**
    見分けるのは見出し: `## ` か `### ` の行に `Act` が入っているコメント（`docs/seo.md` 4章）
    """
    last, done = None, False
    for c in coms or []:
        body = c.get("body") or ""
        if MARK in body:
            last, done = (c.get("created_at") or "")[:10] or "前の週", False
        elif re.search(r"^#{2,3} .*\bAct\b", body, re.M):
            done = True
    return last if last and not done else None


def judge_section(cfg: dict, today: date, coms: list[dict] | None) -> tuple[list[str], list[str]]:
    """先に決めた判定の日。(表に出す行, 要対応の行)

    11月の計画にあった 12-02 と 12-16 の判定は、どこにも書かれないまま過ぎた（2026-12-24 に数えた）。日付が文書の中に
    あるだけでは、過ぎても何も起きない。**過ぎた判定日は、見出し「判定 YYYY-MM-DD（結論）」のコメントが出るまで、
    毎週「要対応」に出す。** 結論の字（`JUDGE_WORDS`）が無い見出し（「来週書く」「日付を動かす理由」）は数えない。
    """
    rows, act = [], []
    said = [((c.get("created_at") or "")[:10], ln) for c in coms or [] if MARK not in (c.get("body") or "")
            for ln in re.findall(r"^#{2,3} (.*)$", c.get("body") or "", re.M)]
    for g in sorted(cfg.get("judge") or [], key=lambda g: g["on"]):
        # 見出しの頭が「判定 日付」で、続きに結論の字が在り、判定日より前に書かれたのではないものだけ
        done = any(at >= g["on"] and re.match(rf"判定 {g['on']}\b.*({JUDGE_WORDS})", h) for at, h in said)
        left = (date.fromisoformat(g["on"]) - today).days
        if done:
            word = "書いた"
        elif left > 0:
            word = f"あと{left}日"
        elif coms is None:
            word = "書いたか読めなかった"
        else:
            word = "**まだ書いていない**"
            act.append(f"{g['on']} の判定が書かれていない（{g['what']}。合格の線: {g['line']}）。"
                       f"見出しを「## 判定 {g['on']}（合格／不合格・続ける／変える）」の形にして書く")
        rows.append([g["on"], g["what"], g["line"], word])
    return ([table(["判定日", "何を決めるか", "合格の線", "いま"], rows)] if rows else []), act


# ---- 面を、公開からの長さで分ける ----------------------------------------

def published(html: str) -> date | None:
    """面の名札（JSON-LD）の `datePublished`。2つ以上あれば古いほう。無ければ None"""
    got = []
    for d in re.findall(r'"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})', html):
        try:
            got.append(date.fromisoformat(d))
        except ValueError:
            pass
    return min(got) if got else None


def read_published(origin: str, paths: list[str]) -> tuple[dict[str, date | None], list[str]]:
    """本番の面を読んで、公開日を拾う。（道 → 日付。名札に日付が無ければ None, 読めなかった道）"""
    def one(p: str) -> tuple[str, str | None]:
        req = urllib.request.Request(origin + urllib.parse.quote(p), headers={"User-Agent": "seo-weekly/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return p, r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            # 404・410 は「もう無い面」。読めなかったのではない（畳んだ面の表示は、しばらく残る）
            return p, "" if e.code in (404, 410) else None
        except (OSError, ValueError):
            return p, None

    out: dict[str, date | None] = {}
    bad: list[str] = []
    with ThreadPoolExecutor(INSPECT_WORKERS) as ex:
        for p, html in ex.map(one, paths):
            if html is None:
                bad.append(p)
            else:
                out[p] = published(html)
    return out, bad


def age_section(p_now: dict, p_prev: dict, p_base: dict | None, base: list[date], pub: dict[str, date | None],
                bad: list[str], start: date, seasonal: list[str]) -> list[str]:
    """面を足した分と、前から在る面の伸びを分ける。**同じ面の集まりを、この週と前週で比べる。**

    表示が 36 → 261 に増えたとき、増えた分の 92% は途中で足した面だった（2026-12-24 の診断）。ぜんたいの数だけを
    読むと、面を足し続けるかぎり「伸びている」に見える。季節の面（クリスマスなど）は、時季が過ぎれば下がるので別の行にする。

    **基準の週と比べるのは、いちばん下の「動かさない集まり」の行だけ**（`seo_targets.json` の `baseline`）。
    「この週に4週以上」の面を基準の週に当てると、基準の週には公開したばかりだった面が大半になり（1/17 の表なら
    60面のうち50面）、公開直後の立ち上がりが「直したから伸びた」に化ける。基準の週の始まりに4週以上だった面で固定する。
    """
    def kind(p: str, d: date | None, day: date) -> str:
        return "季節" if p in seasonal else "日付なし" if d is None else (
            "4週以上" if d <= day - timedelta(days=OLD_DAYS) else "4週未満")

    old = start - timedelta(days=OLD_DAYS)
    names = {"4週以上": f"**公開から4週以上**（{old.month}/{old.day} までに公開）", "4週未満": "公開から4週未満",
             "季節": "季節の面（クリスマスなど）", "日付なし": "公開日の書いていない面（表紙・料理・記事だけの街など）",
             "読めなかった": "読めなかった面"}
    seen = {p for p in pub if p in p_now or p in p_prev}
    sets = {k: [p for p in seen if kind(p, pub[p], start) == k] for k in list(names)[:4]}
    if bad:
        sets["読めなかった"] = bad

    def row(name: str, ps: list[str], other: dict) -> list[str]:
        a = total([r for p in ps for r in p_now.get(p, [])])
        b = total([r for p in ps for r in other.get(p, [])])
        return [name, num(len(ps)), cell(a, b, "impressions"), cell(a, b, "clicks"), cell(a, b, "position")]

    out = [table(["表示のあった面", "面の数", "表示", "クリック", "平均順位"],
                 [row(names[k], ps, p_prev) for k, ps in sets.items()]),
           "\n**伸びたかどうかは「4週以上」の行で読む。** 面の集まりはこの週の始まりで決めて、前週も同じ面で数えている"
           "（国の面だけは、公開日の代わりに旅の初日で数えている）。"]
    if base:
        day = base[0] - timedelta(days=OLD_DAYS)
        if p_base is None:
            return out + ["\n基準の週との比べは**読めなかった**。"]
        fixed = [p for p in pub if (p in p_now or p in p_base) and kind(p, pub[p], base[0]) == "4週以上"]
        a, b = (total([r for p in fixed for r in g.get(p, [])]) for g in (p_now, p_base))
        out.append(f"\n**基準の週との比べ**（参考。面が少ないので合否には使わない。{day.month}/{day.day} までに公開した面で固定。季節の面と公開日の無い面は入れない。"
                   f"基準の週は {base[0].month}/{base[0].day}〜{base[1].month}/{base[1].day}）: "
                   f"表示 **{num(a['impressions'])}**（基準 {num(b['impressions'])}）・"
                   f"クリック {num(a['clicks'])}（基準 {num(b['clicks'])}）"
                   + (f"・読めなかった面 {len(bad)}（この数に入っていない）" if bad else ""))
    return out


def click_section(p_now: dict, p_28: dict | None, t: dict) -> list[str]:
    """クリックのあった面ぜんぶ。**どの面か分からないクリックも、数で書く**（面ごとの足し算は、ぜんたいと合わない）"""
    now = {k: total(v) for k, v in p_now.items()}
    d28 = {k: total(v) for k, v in (p_28 or {}).items()}
    hit = sorted({k for g in (now, d28) for k, v in g.items() if v["clicks"]},
                 key=lambda k: (-(d28.get(k) or {}).get("clicks", 0), -(now.get(k) or {}).get("clicks", 0), k))
    one = lambda g, k, key: num(g[k][key]) if k in g else "—"  # noqa: E731
    d = (lambda k, key: one(d28, k, key)) if p_28 is not None else (lambda k, key: "読めなかった")
    rows = [[f"`{k}`", one(now, k, "clicks"), d(k, "clicks"), d(k, "impressions")] for k in hit]
    lines = [table(["クリックのあった面", "この週のクリック", "28日のクリック", "28日の表示"], rows)] if rows else [
        "クリックのあった面は無い。" if p_28 is not None else "この週にクリックのあった面は無い。28日の分は**読めなかった**。"]
    gap = [f"{lbl} {t[k]['clicks'] - sum(v['clicks'] for v in g.values())}回"
           for lbl, k, g, ok in (("この週", "now", now, True), ("28日", "d28", d28, p_28 is not None))
           if ok and t.get(k) and t[k]["clicks"] > sum(v["clicks"] for v in g.values())]
    if gap:
        lines.append("\nどの面か分からないクリック（ぜんたいとの差）: " + "・".join(gap))
    return lines


def rank_of(q: str, host: str, serp) -> tuple[int | None, str]:
    """1語を引いて、上位20件での自分の順位（1枚目と2枚目）。（順位, 道）。**圏外は 0、読めなければ None**"""
    got: list[dict] = []
    for start in (1, 11):
        page = serp(q, start)
        if not page:
            return None, ""
        got += page
        me = next((r for r in got if urllib.parse.urlsplit(r["url"]).netloc == host and r["rank"] <= 20), None)
        if me:
            return me["rank"], urllib.parse.urlsplit(me["url"]).path or "/"
        time.sleep(RANK_PAUSE)
    return 0, ""


def rank_section(cfg: dict, unread: list[str], prev_mark: dict | None, mark: dict, serp) -> list[str]:
    """絞った語（`focus` の印）の順位を、検索結果を実際に引いて数える（語ごとに `queries` の先頭の1つ）。

    **合否の物差しはこれ1つ。** Search Console の平均順位は、表示が無い語と打つ人の少ない語を出さない
    （2026-12-21 の表は 58語のうち6語しか行が無かった）ので、20位以内かどうかを言えない。
    """
    host = urllib.parse.urlsplit(cfg["origin"]).netloc
    want = [t for t in cfg["targets"] if t.get("focus")]
    before = (prev_mark or {}).get("rank") or {}
    say = lambda n: "圏外" if n == 0 else f"{n}位" if n else "—"  # noqa: E731
    now: dict[str, int] = {}
    rows, lost = [], []
    for t in want:
        n, path = rank_of(t["queries"][0], host, serp)
        time.sleep(RANK_PAUSE)
        if n is None:
            lost.append(t["queries"][0])
        else:
            now[t["label"]] = n
        rows.append([t["queries"][0], f"`{t['page']}`",
                     ("読めなかった" if n is None else say(n)) + (f"（別の面 `{path}`）" if path and path != t["page"] else ""),
                     say(before.get(t["label"]))])
    if lost:
        unread.append(f"絞った語の順位: {len(lost)}語 読めなかった（{lost[0]}）")
    mark["rank"] = now
    hit = sum(1 for n in now.values() if n)
    return [f"**絞った語のうち20位以内 {hit}語／{len(want)}語**" + (f"（読めなかった {len(lost)}語）" if lost else "")
            + "。Yahoo! JAPAN の検索結果を1回ずつ引いた順位（Google の順位そのものではない）。\n",
            table(["引いた語", "狙う面", "順位", "前週"], rows), "\nSearch Console の数（言い換えを束ねた。絞った語と、行の在った語だけ）:\n"]


def audit_lines(path: str | None) -> tuple[list[str], bool]:
    """`seo_audit.py --expect` の出力から、合否の行だけを拾う。（行, 読めたか）"""
    if not path:
        return [], True
    try:
        text = Path(path).read_text(encoding="utf-8")
    except OSError:
        return ["seo_audit の結果が読めなかった"], False
    i = text.find("== 合否")
    if i < 0:
        tail = [ln for ln in text.strip().splitlines() if ln.strip()][-1:] or ["（出力が空）"]
        return [f"seo_audit が合否まで行かなかった: {tail[0][:WHY_MAX]}"], False
    # **空行で読み終わりにしない。** 前はそこで止めていて、途中に割り込んだ1行のせいで後ろの線を読まず、
    # × が在る週も「ぜんぶ通った」と書いた（2026-12-24 に見つけた。143行のうち102行しか読んでいなかった）
    out = []
    for ln in text[i:].splitlines()[1:]:
        if ln.startswith("=="):
            break
        if ln.strip().startswith(("○", "×", "？")):
            out.append(ln.strip())
    # 道具の側が数えた本数と合わなければ、読み落とし。「通った」と書かない
    for mark, pat in (("×", r"外れた線が (\d+)本"), ("？", r"測れなかった線が (\d+)本")):
        m = re.search(pat, text[i:])
        if m and int(m.group(1)) != sum(1 for ln in out if ln.startswith(mark)):
            return [f"{mark} の行を読み落とした（道具は {m.group(1)}本と言っている）"], False
    return out, True


def score_section(cfg: dict, origin: str, p_now: dict | None, insp: dict, prev_mark: dict | None,
                  mark: dict, unread: list[str]) -> list[str]:
    """8節。面ごとの点（前週比）と、いちばん点を失っている項目3つ。採点は `seo_score.py`（#332）。

    週の表が持っている2つ（その面の週の表示・URL 検査で載っているか）を採点に渡す。**読めなかったものは渡さない**
    （採点の側で「？ 測れない」になり、0点に数えて「？」を付けて出る）。"""
    import seo_score
    pages = [p for p in cfg["pages"] if p.get("kind")]
    extra: dict = {}
    for pg in pages:
        e: dict = {}
        if p_now is not None:
            e["impr"] = int(total(p_now.get(pg["path"], []))["impressions"])
        st = insp.get(origin + (pg["path"] if pg["path"] != "/" else ""))
        if st is not None:
            e["indexed"] = st.get("verdict") in ("PASS", "PARTIAL")
        extra[pg["path"]] = e
    out = ["\n### 8. 点数（`seo_score.py`。上位の面と同じ物差しで 100点満点）\n"]
    try:
        res = seo_score.measure(origin, pages, youtube=True, targets=cfg["targets"], extra=extra)
    except Exception as e:  # noqa: BLE001 — 採点が転んでも、ほかの節は書く
        unread.append(f"点数: {type(e).__name__}: {str(e)[:WHY_MAX]}")
        return out + ["**読めなかった**。"]
    # 手元の採点が引く2つ（`seo_score.py` の `week_facts`）。**読めなかった週は印に置かない**（0 と書かない）
    if p_now is not None:
        mark["impr_ok"] = True
        mark["impr"] = {k: n for k, v in sorted(p_now.items()) if (n := int(total(v)["impressions"]))}
    yt = {p["path"]: [p["site"]["yt_hit"], p["site"]["yt_read"]] for p in res["pages"]
          if "items" in p and p["site"].get("yt_read") and not p["site"].get("yt_note")}
    try:
        sm, _ = seo_score.read_sitemap(origin)
        more, ywhy = seo_score.yt_sweep(origin, [x for x in sorted(sm) if x.startswith("/travel/") and x not in yt])
    except Exception as e:  # noqa: BLE001 — 採点の表は書く
        more, ywhy = {}, f"{type(e).__name__}"
    if ywhy:
        unread.append(f"YouTube の説明欄（/travel/ の面）: {ywhy[:WHY_MAX]}")
    yt.update(more)
    if yt:
        mark["yt"] = yt
    before = (prev_mark or {}).get("score") or {}
    mark["score"] = {}
    rows = []
    for p in res["pages"]:
        if "items" not in p:
            rows.append([f"{p['label']} `{p['path']}`", "読めなかった", "", p.get("error", "")])
            continue
        mark["score"][p["path"]] = p["points"]
        b = before.get(p["path"])
        lost = sorted((r for r in p["items"]), key=lambda r: -(r["weight"] - (r["got"] or 0)))[:3]
        label = {it.id: it.label for it in seo_score.CARD}
        rows.append([f"{p['label']} `{p['path']}`", f"**{p['points']:g}**",
                     f"{b:g}" if isinstance(b, (int, float)) else "—",
                     "・".join(f"{label[r['id']].split('（')[0]}（{r['value']}）" for r in lost)])
    out.append(table(["面", "点", "前週", "いちばん失っている3つ"], rows))
    out.append("\n項目と重みは [`docs/seo.md`](https://github.com/" + REPO + "/blob/master/docs/seo.md) の6章。"
               "「測れない」は0点に数えている（0 と書いていない）。")
    return out


def flow_section(w: dict, unread: list[str]) -> list[str]:
    """9節。検索・AI から着いた人が YouTube へ出たか（`island_flow.py`）。**読めなかった・まだ数えていない・0人を書き分ける**"""
    import island_flow

    out = ["\n### 9. 検索・AI から着いた人が、YouTube へ出たか（島が数えた人数）\n"]
    try:
        token = google_token(FS_SCOPE)

        def call(method: str, path: str, body: dict | None):
            code, got, _ = http(method, f"{FS_API}/v1/{path}", token, body)
            if code != 200:
                raise Unread(why(code, got))
            return got

        days = [w[k][0] + timedelta(days=i) for k in ("prev", "now") for i in range(7)]
        first, docs = island_flow.read(call, days)
        return out + island_flow.section(first, docs, w["now"], w["prev"], table)
    except (Unread, OSError, ValueError, KeyError, TypeError, AttributeError) as e:
        unread.append(f"YouTube へ出た人（Firestore）: {e if isinstance(e, Unread) else type(e).__name__}")
        return out + ["**読めなかった**。0 ではない。"]


def build(cfg: dict, today: date, con: Console | None, auth_err: str | None,
          prev_mark: dict | None, inspect_n: int | None, audit: str | None,
          coms: list[dict] | None = None, gh: bool = False) -> tuple[str, int, dict]:
    origin = cfg["origin"]
    w = weeks(today)
    unread: list[str] = []
    mark: dict = {"end": w["now"][1].isoformat()}

    def get(name: str, fn):
        if con is None:
            unread.append(name)
            return None
        try:
            return fn()
        except Unread as e:
            unread.append(f"{name}: {e}")
            return None

    q_now = get("語（この週）", lambda: by_query(con.query(*w["now"], ["query"])))
    q_prev = get("語（前週）", lambda: by_query(con.query(*w["prev"], ["query"])))
    p_now = get("面（この週）", lambda: by_page(con.query(*w["now"], ["page"]), origin))
    p_prev = get("面（前週）", lambda: by_page(con.query(*w["prev"], ["page"]), origin))
    p_28 = get("面（28日）", lambda: by_page(con.query(*w["d28"], ["page"]), origin))
    t = {k: get(f"島ぜんたい（{k}）", lambda k=k: total(con.query(*w[k], []))) for k in w}
    i_now = get("画像検索（この週）", lambda: by_query(con.query(*w["now"], ["query"], "image")))
    i_prev = get("画像検索（前週）", lambda: by_query(con.query(*w["prev"], ["query"], "image")))
    sm = get("sitemap", con.sitemaps if con else None)

    # 載った面: sitemap の全面を URL 検査
    insp: dict[str, dict] = {}
    insp_err: list[str] = []
    urls = get("sitemap.xml（本番）", lambda: sitemap_urls(origin))
    want_pages = [origin + (p["path"] if p["path"] != "/" else "") for p in cfg["pages"]]
    if urls is not None and con is not None:
        todo = list(dict.fromkeys([u for u in want_pages] + urls))
        if inspect_n is not None:
            todo = todo[:inspect_n]
        def one(u: str) -> tuple[str, dict | None, str | None]:
            err = ""
            # 向こうの 5xx は、続けて引くと通る（2026-12-24 は 309面のうち5面が HTTP 500）。1回だけやり直す
            for _ in range(2):
                try:
                    return u, con.inspect(u), None
                except Unread as e:
                    err = str(e)
                finally:
                    time.sleep(INSPECT_PAUSE)
                if not err.startswith("HTTP 5"):
                    break
            return u, None, err

        # 1本目だけ先に。権限・止められた（401/403/429）は、続けても同じ答えなので、そこで止める
        first = one(todo[0]) if todo else None
        rest = todo[1:] if first and not (first[2] and re.match(r"HTTP (401|403|429)", first[2])) else []
        with ThreadPoolExecutor(INSPECT_WORKERS) as ex:
            for u, st, err in ([first] if first else []) + list(ex.map(one, rest)):
                if err:
                    insp_err.append(err)
                else:
                    insp[u] = st
        if insp_err:
            unread.append(f"URL 検査: {len(insp_err)}面 読めなかった（{insp_err[0]}）")

    def md(r: tuple[date, date]) -> str:
        return f"{r[0].month}/{r[0].day}〜{r[1].month}/{r[1].day}"

    out: list[str] = []
    out.append(f"## 検索の週の数（{w['now'][0].year}年 {md(w['now'])}・前週 {md(w['prev'])}）")
    out.append("")
    out.append(f"Search Console（`{cfg['site']}`）を API で読んだ。数が固まるのを待って、{LAG_DAYS}日前までの7日。"
               f"読みかたと「効いた／効いていない」の決めかたは [`docs/seo.md`](https://github.com/{REPO}/blob/master/docs/seo.md) の Check。")
    if auth_err:
        out.append("")
        out.append(f"**読めなかった**: {auth_err}。数はどれも書いていない（0 ではない）。")

    # 0. 名前で探した人が着くか。**ここだけは、数ではなく合否で読む**
    if coms is None and gh:
        unread.append(f"#{cfg['issue']} のコメント（前週比・次の手・判定の日を、確かめられない）")
    no_act = acted(coms)
    todo_lines = [f"{no_act} の表に、次の手（Act）が書かれていない"] if no_act else []
    judge_lines, act = judge_section(cfg, today, coms)
    todo_lines += act
    if SCORE:
        import seo_compete
        lines, act = brand_section(cfg, unread, seo_compete.serp, lambda q: seo_compete.images(q, 20))
        todo_lines += act
        if lines:
            out += ["\n### 0. 名前で探した人が着くか（検索結果を実際に引いた）\n", *lines]
    if todo_lines:
        out += ["\n**要対応**\n", *(f"- {x}" for x in todo_lines)]

    # 1. 島ぜんたい
    out.append("\n### 1. 島ぜんたい（ウェブ検索）\n")
    def tot(k: str, key: str) -> str:
        v = t.get(k)
        if v is None:
            return "読めなかった"
        return pos_s(v["position"]) if key == "position" else num(v[key])
    out.append(table(["", "この週", "前週", "28日"], [
        [lbl, tot("now", key), tot("prev", key), tot("d28", key)]
        for lbl, key in (("表示", "impressions"), ("クリック", "clicks"), ("平均順位", "position"))
    ]))

    if p_now is not None and p_prev is not None:
        bl = [date.fromisoformat(d) for d in cfg.get("baseline") or []]
        p_base = get("面（基準の週）", lambda: by_page(con.query(*bl, ["page"]), origin)) if bl else None
        pub, bad = read_published(origin, sorted(set(p_now) | set(p_prev) | set(p_base or {})))
        if bad:
            unread.append(f"公開日: {len(bad)}面 読めなかった（{bad[0]}）")
        if pub or bad:
            out += ["", *age_section(p_now, p_prev, p_base, bl, pub, bad, w["now"][0],
                                     cfg.get("seasonal") or [])]
    if p_now is not None:
        out += ["", *click_section(p_now, p_28, t)]
    if judge_lines:
        out += ["\n先に決めた判定の日（`python/data/seo_targets.json` の `judge`）:\n", *judge_lines]

    # 2. 狙う語
    focus = sum(1 for t in cfg["targets"] if t.get("focus"))
    out.append(f"\n### 2. 狙う語（絞った {focus}語と、見ているだけの {len(cfg['targets']) - focus}語・`python/data/seo_targets.json`）\n")
    if SCORE:
        out += rank_section(cfg, unread, prev_mark, mark, lambda q, start: seo_compete.serp(q, start=start))
    rows, silent = [], 0
    for tg in cfg["targets"]:
        a = pick(q_now, tg["queries"]) if q_now is not None else None
        b = pick(q_prev, tg["queries"]) if q_prev is not None else None
        # 見ているだけの語は、行の在るものだけ（「—」が50行並ぶと、絞った語が読めない）
        if not tg.get("focus") and not any((x or {}).get("impressions") for x in (a, b)):
            silent += 1
            continue
        rows.append([("**絞** " if tg.get("focus") else "") + tg["label"], f"`{tg['page']}`", cell(a, b, "impressions"), cell(a, b, "clicks"),
                     cell(a, b, "position")])
    out.append(table(["語", "狙う面", "表示", "クリック", "平均順位"], rows))
    if silent:
        out.append(f"\n見ているだけの語のうち {silent}語は" + ("行が無い。" if q_now is not None else "**読めなかった**。"))
    if q_now is not None:
        hit = {norm_q(q) for tg in cfg["targets"] for q in tg["queries"]}
        others = [r for k, rs in q_now.items() if k not in hit for r in rs]
        o = total(others)
        # 狙う語以外は、語そのものを出さない（人の名前が混ざりうる）。数だけ
        out.append(f"\n狙う語以外: この週 {num(len({norm_q((r.get('keys') or [''])[0]) for r in others}))}語・"
                   f"表示 {num(o['impressions'])}・クリック {num(o['clicks'])}（語は出さない。Search Console の画面で見る）。"
                   "「—」は行が無い＝表示が無いか、打った人が少なくて Search Console が伏せた。")

    # 3. 面ごと
    out.append("\n### 3. 面ごと\n")
    rows = []
    for pg in cfg["pages"]:
        a = total(p_now.get(pg["path"], [])) if p_now is not None else None
        b = total(p_prev.get(pg["path"], [])) if p_prev is not None else None
        st = insp.get(origin + (pg["path"] if pg["path"] != "/" else ""))
        rows.append([f"{pg['label']} `{pg['path']}`", cell(a, b, "impressions"), cell(a, b, "clicks"),
                     cell(a, b, "position"), inspect_word(st) if st is not None else "読めなかった"])
    out.append(table(["面", "表示", "クリック", "平均順位", "Google の台帳（URL 検査）"], rows))
    if p_now is not None:
        top = sorted(((k, total(v)) for k, v in p_now.items()), key=lambda x: -x[1]["impressions"])[:5]
        if top:
            out.append("\nこの週に表示のあった面（上位5）: " + "・".join(
                f"`{k}` {num(v['impressions'])}" for k, v in top))

    # 4. 画像検索
    out.append("\n### 4. 画像検索\n")
    rows = []
    a = total([r for rs in i_now.values() for r in rs]) if i_now is not None else None
    b = total([r for rs in i_prev.values() for r in rs]) if i_prev is not None else None
    rows.append(["画像検索ぜんたい", cell(a, b, "impressions"), cell(a, b, "clicks"), cell(a, b, "position")])
    words = cfg.get("image_contains") or []
    if words:
        a = containing(i_now, words) if i_now is not None else None
        b = containing(i_prev, words) if i_prev is not None else None
        rows.append([f"「{'」「'.join(words)}」を含む語", cell(a, b, "impressions"), cell(a, b, "clicks"),
                     cell(a, b, "position")])
    for tg in cfg["targets"]:
        if tg.get("image"):
            a = pick(i_now, tg["queries"]) if i_now is not None else None
            b = pick(i_prev, tg["queries"]) if i_prev is not None else None
            rows.append([tg["label"], cell(a, b, "impressions"), cell(a, b, "clicks"), cell(a, b, "position")])
    out.append(table(["", "表示", "クリック", "平均順位"], rows))

    # 5. 載った面
    out.append("\n### 5. Google に載った面（sitemap の面を URL 検査）\n")
    sm_insp = {u: insp[u] for u in (urls or []) if u in insp}
    if urls is None or not sm_insp:
        out.append("**読めなかった**（" + ("sitemap.xml" if urls is None else "URL 検査") + "）。0 ではない。")
    else:
        on = [u for u, s in sm_insp.items() if s.get("verdict") == "PASS"]
        mark["indexed"], mark["inspected"], mark["sitemap"] = len(on), len(sm_insp), len(urls)
        pv = prev_mark or {}
        prev_s = (f"（前週 {pv['indexed']}/{pv['inspected']}・{pv.get('end', '')} の表）"
                  if isinstance(pv.get("indexed"), int) and isinstance(pv.get("inspected"), int)
                  else "（前週の表を読めなかった）" if gh and coms is None else "（前週の表が無い）")
        part = "" if len(sm_insp) == len(urls) else f"（sitemap {len(urls)}面のうち {len(sm_insp)}面を検査）"
        out.append(f"載っている **{len(on)}/{len(sm_insp)}**{part}{prev_s}")
        # 「載っている」は URL 検査の verdict が PASS（Search Console の「有効」）。内訳の字（coverageState）も
        # 並べて、数が何から来たかを読めるようにする（画面の「ページ」の表は数日遅れて固まるので、数が合わないことがある）
        for label, want in (("載っている内訳", True), ("載っていない理由", False)):
            n: dict[str, int] = {}
            for st in sm_insp.values():
                if (st.get("verdict") == "PASS") == want:
                    k = st.get("coverageState") or st.get("verdict") or "分からない"
                    n[k] = n.get(k, 0) + 1
            if n:
                out.append(f"\n{label}: " + "・".join(f"{k} {v}" for k, v in sorted(n.items(), key=lambda x: -x[1])))
        odd = [(u, s.get("googleCanonical")) for u, s in sm_insp.items()
               if s.get("googleCanonical") and s.get("userCanonical")
               and s["googleCanonical"].rstrip("/") != s["userCanonical"].rstrip("/")]
        if odd:
            out.append("\nGoogle が別の URL を正と見ている面: " + "・".join(
                f"`{norm_path(u, origin)}` → {g}" for u, g in odd[:5]) + (" …" if len(odd) > 5 else ""))

    # 6. sitemap
    out.append("\n### 6. sitemap\n")
    if sm is None:
        out.append("**読めなかった**。")
    elif not sm:
        out.append("Search Console に送った sitemap が1本も無い。")
    else:
        for s in sm:
            sub = sum(int(c.get("submitted", 0) or 0) for c in s.get("contents") or [])
            out.append(f"- `{s.get('path', '')}`: 最終読み込み {(s.get('lastDownloaded') or '—')[:10]}・"
                       f"送った {num(sub)}面・エラー {s.get('errors', 0)}・警告 {s.get('warnings', 0)}"
                       + ("・**読み込み待ち**" if s.get("isPending") else ""))

    # 7. サイトの作り（seo_audit の線）
    a_lines, a_ok = audit_lines(audit)
    if audit:
        out.append("\n### 7. サイトの作り（`seo_audit.py --expect prod` を本番へ）\n")
        if not a_ok:
            unread.append("seo_audit")
        # seo_audit の印は ○（通った）× （外れた）？（測れなかった）。頭の「（読めた面）」も1本に数える
        bad = [ln for ln in a_lines if ln.startswith(("×", "？"))]
        good = [ln for ln in a_lines if ln.startswith("○")]
        if a_ok and not bad:
            out.append(f"線 {len(good)}本、ぜんぶ通った。")
        else:
            out.append(f"通った {len(good)}本・**外れた／測れなかった {len(bad)}本**:")
            out += [f"- {ln}" for ln in (bad or a_lines)[:12]]

    # 8. 点数（seo_score の採点表。上位の面と同じ物差しで 100点満点）
    if SCORE:
        out += score_section(cfg, origin, p_now, insp, prev_mark, mark, unread)

    # 9. 着いた人が YouTube へ出たか。Search Console が読めない週も、こちらは別に読む
    out += flow_section(w, unread)

    if unread:
        out.append("\n### 読めなかったもの\n")
        out += [f"- {u}" for u in unread]
    out.append("")
    out.append(f"{MARK}{json.dumps(mark, ensure_ascii=False)} -->")
    out.append("---")
    out.append("_毎週 `seo_weekly.yml` が書いた表。手で押すときは Actions の「検索の週の数」_")
    body = "\n".join(out)
    # 1つも読めなかった（鍵・権限）なら 2。一部なら 1
    code = 2 if (auth_err or con is None) else (1 if unread else 0)
    return body, code, mark


def post(issue: int, repo: str, token: str, body: str) -> str:
    code, got, _ = http("POST", f"{GH_API}/repos/{repo}/issues/{issue}/comments", token, {"body": body})
    if code not in (200, 201) or not isinstance(got, dict):
        raise Unread(f"issue に書けなかった（{why(code, got)}）")
    return got.get("html_url", "")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Search Console の週の数を読んで、issue に表を1コメント書く")
    ap.add_argument("--dry-run", action="store_true", help="issue に書かずに、表を標準出力へ")
    ap.add_argument("--inspect", type=int, metavar="N", help="URL 検査を N 面まで（既定は sitemap の全面）")
    ap.add_argument("--audit", metavar="FILE", help="`seo_audit.py --expect prod` の出力。合否の行を表に添える")
    ap.add_argument("--today", help="今日の日付（対照用。YYYY-MM-DD）")
    ap.add_argument("--targets", default=str(TARGETS))
    a = ap.parse_args(argv)

    cfg = json.loads(Path(a.targets).read_text(encoding="utf-8"))
    today = date.fromisoformat(a.today) if a.today else datetime.now(timezone.utc).date()
    repo = os.environ.get("GITHUB_REPOSITORY", "Ayato-kosaka/live-streaming")
    gh_token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")

    auth_err = None
    con = None
    try:
        con = Console(cfg["site"], google_token())
    except Unread as e:
        auth_err = str(e)

    coms = comments(cfg["issue"], repo, gh_token)
    body, code, mark = build(cfg, today, con, auth_err, read_prev(coms), a.inspect, a.audit, coms,
                             bool(repo and gh_token))

    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write(body + "\n")
    if a.dry_run:
        print(body)
    else:
        if not gh_token:
            print("::error::GITHUB_TOKEN が無いので issue に書けない", file=sys.stderr)
            return 2
        try:
            url = post(cfg["issue"], repo, gh_token, body)
        except Unread as e:
            print(f"::error::{e}", file=sys.stderr)
            return 2
        print(f"#{cfg['issue']} に書いた: {url}")
    print(f"API を {con.calls if con else 0}回・終了コード {code}"
          f"（{ {0: '全部読めた', 1: '読めなかった節がある', 2: '1つも読めなかった'}[code] }）", file=sys.stderr)
    return code


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
