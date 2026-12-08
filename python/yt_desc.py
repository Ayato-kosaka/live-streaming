"""**配信アーカイブの説明欄の頭に、島の面へのリンクの塊を置く。毎日ひとりでに書き直す。**

決めごとは `docs/adr/0048-stream-archive-description-block.md` と `docs/spec/model.md` M-35（#1641）。
ワークフローは `.github/workflows/yt_desc.yml`、見張りは `python/yt_desc_selftest.py`。

    python3 python/yt_desc.py --mode count            # 書かずに数える（何本が変わるか・上限超え）
    python3 python/yt_desc.py --mode write --limit 3  # 3本だけ書いて、読み直す
    python3 python/yt_desc.py --mode scope            # 鍵の scope の名前と、鍵のチャンネルID だけ出す
    python3 python/yt_desc.py --mode quota            # 島の OAuth クライアントのプロジェクトが、日ごとに何単位使ったか
    python3 python/yt_desc.py --mode restore --video <ID>  # 1本を、最初に書き換える前の説明欄に戻す（以後は書かない）
    python3 python/yt_desc.py --mode release --video <ID>  # 戻した1本を、また書く側へ戻す

## 塊（頭に 📍 の1行、末尾に 📝 と 🏝。無い行は出さない。ADR 0049）

    📍〈街〉観光ガイド・見どころマップ（あやと島） https://ayato-arigato.com/travel/<国>/<街>
    （空行）
    あやとが書いた残り
    （空行）
    📝〈記事の題〉 https://ayato-arigato.com/travel/<国>/<街>/<記事>
    🏝配信まるわかり「あやと島」 https://ayato-arigato.com

頭は「もっと見る」の前に見える行なので、いちばん効く 📍 だけを置く。📍 が無い日は頭に何も置かない。

- 📍 は**配信の日（日本時間）にいた所**。滞在の表（`site/content/stays.ts`）の案内を、足もとと同じ
  `site/lib/guideDay.ts` の `cutGuides` で切る。**切りかたは書き写さない**——node でその TS をそのまま呼ぶ
  （3本目の写しを作ると、片方だけ直った日に黙って食い違う）。境目の日は入った国が取る（`components/cards/cards.ts`
  の `briefsOn` と同じ「いちばんあとに着いた滞在」）。街のガイドが無ければ国の面、北欧旅のあいだは北欧旅の面。
  下書きの街（`cities.ts` の `draft`）は指さない。本番の sitemap に無い面も指さない
- 📝 はその動画を貼っている記事（`/travel/<国>/<街>/<記事>`）を最大2本。📍 の街の記事が先
- 🏝 は毎回1行

**消すもの**（`strip_old`。頭にあっても末尾にあっても）: 前の塊の行・「北欧旅ナウ／なう」の行・古い家を指す行・`#PRISMLiveStudio` の字。
消したせいで続いた空行は1つに、頭と末尾の空行は詰める。**ほかの字は1字も変えない・並びも変えない。**

## 公開のログに出すもの

動画ID・数・島の道だけ。**説明欄の本文・題は出さない**（視聴者さんの名前が入りうる。リポジトリもログも公開）。
書く前の説明欄は BigQuery の `youtube_chat.yt_desc_log` に控える（`docs/island-db.md` 4.1）。

## 割り当て

YouTube Data API の1日の割り当て 10,000 は、島の Functions（配信を探す・チャットに書く）と同じ OAuth クライアントの
プロジェクトの枠。日は太平洋時間の0時で替わる。`videos.update` は1本 50 なので、書くのは**割り当ての日1つで
`DAILY_CAP` 本まで**（控えの表で数える。繋ぎと保険の cron が同じ日に2回走っても増えない）。残りは、配信の日の
Functions が使った量（`--mode quota` で測る）より大きく取ってある。**配信中は1本も書かない。** 割り当て切れが返ったら
そこで止める。古いアーカイブは数日かけて追いつく。
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

SITE = "https://ayato-arigato.com"
HOST = "ayato-arigato.com"
CHANNEL = "UCCwutAH6ieHNvdyJAfSld7w"
GUIDE_DAY = ROOT / "site" / "lib" / "guideDay.ts"
CITIES_TS = ROOT / "site" / "content" / "cities.ts"

#: YouTube の説明欄の上限（バイト）。超えるなら書かずに数える
MAX_BYTES = 5000
#: 割り当ての日1つで書く本数の上限（1本 50 単位で 7,500）。読む分（1回 40 ほど・繋ぎと保険で2回）を足しても 7,600 で、
#: **島の Functions に 2,400 残る。** 2026-12-08 に `--mode quota` で測った直近31日の日ごとの最大は 408（ふだん 100〜250。
#: 配信を探す `liveBroadcasts.list` とチャットに書く `liveChatMessages.insert`）なので、その6倍ほど。
#: 割り当ての 10,000 を上げるには YouTube の審査が要るので、上げずにこの内で回す（815本は6日ほどで追いつく）
DAILY_CAP = 150
#: 1回にまとめて読む本数（API の上限）
PAGE = 50

TOP_LINE = f"🏝配信まるわかり「あやと島」 {SITE}"
#: 前の塊の行の頭（この字で始まり、島を指す行を消す）
BLOCK_HEADS = ("📍", "📝", "🏝")
#: 配信ソフトのひな形の取り残し
NOW_WORDS = ("北欧旅ナウ", "北欧旅なう")
#: 古い家（島が ayato-arigato.com に移る前の道）
OLD_HOSTS = ("live-streaming-d3cac.web.app", "live-streaming-d3cac.firebaseapp.com")
PRISM = re.compile(r"[ \t　]*#PRISMLiveStudio", re.I)
ARTICLE = re.compile(r"^/travel/[a-z0-9-]+/[a-z0-9-]+/[a-z0-9-]+$")
VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
TITLE_TAIL = re.compile(r"\s*[｜|]\s*あやと島\s*$")

#: 見張りが守りを1本ずつ外すための札（`yt_desc_selftest.py`）。**本番では空**
BREAK = set(filter(None, os.environ.get("YT_DESC_BREAK", "").split(",")))


# ---------------------------------------------------------------- 説明欄（素の関数）

def strip_old(desc: str, stats: dict | None = None) -> str:
    """いまの説明欄から、前の塊・北欧旅ナウ・古い家・PRISM の字を消した**残り**。

    消したせいで空行が2つ続いたところだけ1つにする（もとから続いていた空行は触らない）。
    頭と末尾の空行は詰める。`stats` を渡すと、消した行の数を種類ごとに足す（ログには数だけ出す）
    """
    def note(k: str) -> None:
        if stats is not None:
            stats[k] = stats.get(k, 0) + 1

    out: list[str] = []
    cut_since = False  # 前に残した行のあと、何か消したか
    for ln in desc.split("\n"):
        body = ln.strip()
        drop = False
        if body.startswith(BLOCK_HEADS) and HOST in ln and "block" not in BREAK:
            drop = True
            note("block")
        elif any(w in ln for w in NOW_WORDS) and "now" not in BREAK:
            drop = True
            note("now")
        elif any(h in ln for h in OLD_HOSTS) and "old" not in BREAK:
            drop = True
            note("old")
        elif PRISM.search(ln) and "prism" not in BREAK:
            new = PRISM.sub("", ln)
            if not ln[:1].isspace():
                new = new.lstrip()
            note("prism")
            if new.strip():
                ln = new
            else:
                drop = True
        if drop:
            cut_since = True
            continue
        if not body and cut_since and out and not out[-1].strip() and "squash" not in BREAK:
            note("squash")
            continue
        out.append(ln)
        cut_since = False
    while out and not out[0].strip():
        out.pop(0)
    while out and not out[-1].strip():
        out.pop()
    return "\n".join(out)


def want(desc: str, block: list[str]) -> str:
    """書くべき説明欄。頭に 📍 の1行・空行・あやとが書いた残り・空行・末尾に 📝 と 🏝。**2回かけても同じ**

    `block` は `block_for` の並び（📍 があれば先頭）。📍 は頭へ、ほかは末尾へ分ける。
    """
    rest = strip_old(desc)
    head = [ln for ln in block if ln.startswith("📍")]
    tail = [ln for ln in block if not ln.startswith("📍")]
    if "split" in BREAK:
        head, tail = head + tail, []
    parts = ["\n".join(head)] if head else []
    if rest:
        parts.append(rest)
    if tail:
        parts.append("\n".join(tail))
    return "\n\n".join(parts)


def too_long(text: str) -> bool:
    return len(text.encode("utf-8")) > MAX_BYTES


# ---------------------------------------------------------------- その日にいた所（📍）

@dataclass(frozen=True)
class Span:
    """その日にいた所の候補1つ。`stay` はその滞在の着いた日（境目の日はあとに着いたほうが取る）"""
    start: str
    end: str            # 空＝まだ閉じていない
    kind: str           # city / country / nordic
    country: str = ""
    city: str = ""
    stay: str = ""
    rank: int = 0       # 同じ滞在の中では、案内（1）が国の受け皿（0）より先

    def has(self, day: str) -> bool:
        return self.start <= day and (not self.end or day <= self.end)


_NODE_CUT = r"""
import { pathToFileURL } from "node:url";
const { cutGuides } = await import(pathToFileURL(process.argv[1]).href);
let raw = "";
for await (const c of process.stdin) raw += c;
process.stdout.write(JSON.stringify(JSON.parse(raw).map(([span, guides]) => cutGuides(span, guides))));
"""


def cut_all(jobs: list) -> list:
    """`[[滞在の期間, 案内の並び], …]` を、**島と同じ `cutGuides`（TS）**で切る。node でそのファイルを読む"""
    r = subprocess.run(["node", "--no-warnings", "--input-type=module", "-e", _NODE_CUT, str(GUIDE_DAY)],
                       input=json.dumps(jobs), capture_output=True, text=True, timeout=120)
    if r.returncode != 0:
        raise RuntimeError(f"guideDay.ts の cutGuides を node で呼べない（{r.stderr.strip()[:200]}）")
    got = json.loads(r.stdout)
    if len(got) != len(jobs):
        raise RuntimeError("cutGuides の答えの数が合わない")
    return got


def read_cities() -> tuple[dict, set, set]:
    """街の名簿から（{(国, slug): 名前}, 下書きの街, 入口の面の街）"""
    import ts_read as T
    code = T.code_only(CITIES_TS.read_text(encoding="utf-8"))
    names, drafts, entries = {}, set(), set()
    for obj in T.objects(T.array_body(code, "CITIES")):
        f = T.fields(obj)
        k = (f.get("country", ""), f.get("slug", ""))
        if not all(k):
            continue
        names[k] = f.get("name", "")
        if f.get("draft") == "true":
            drafts.add(k)
        if f.get("entry") == "true":
            entries.add(k)
    return names, drafts, entries


def spans_of(rows: list, drafts: set, nordic: tuple[str, str] | None, cut=cut_all) -> list[Span]:
    """滞在の表の行から、日ごとの候補を組む。**北欧旅の期間は別の札**（`place_on` が先に見る）"""
    jobs = []
    for r in rows:
        gs = [{"city": g.get("city") or "", **({"from": g["from"]} if g.get("from") else {})}
              for g in r.get("guides") or []
              if not (g.get("city") and (r["country"], g["city"]) in drafts and "draft" not in BREAK)]
        jobs.append([{"from": r["from"], **({"to": r["to"]} if r.get("to") else {})}, gs])
    out: list[Span] = []
    for r, (span, _), got in zip(rows, jobs, cut(jobs)):
        # 案内の当たらない日の受け皿（街のガイドが無ければ国の面）
        out.append(Span(span["from"], span.get("to", ""), "country", r["country"], "", r["from"], 0))
        for g in got:
            out.append(Span(g["from"], g.get("to", ""), "city" if g.get("city") else "country",
                            r["country"], g.get("city") or "", r["from"], 1))
    if nordic and nordic[0]:
        out.append(Span(nordic[0], nordic[1], "nordic", stay=nordic[0], rank=9))
    return out


def place_on(day: str, spans: list[Span]) -> Span | None:
    """その日にいた所。北欧旅の期間なら北欧旅。ほかは、その日が入る滞在のうち**いちばんあとに着いたもの**"""
    if "nordic" not in BREAK:
        for s in spans:
            if s.kind == "nordic" and s.has(day):
                return s
    hit = [s for s in spans if s.kind != "nordic" and s.has(day)]
    if not hit:
        return None
    if "border" in BREAK:
        return min(hit, key=lambda s: (s.stay, -s.rank, s.start))
    return max(hit, key=lambda s: (s.stay, s.rank, s.start))


@dataclass
class Island:
    """塊を組む材料。どれも島の表と本番の sitemap・面から読む"""
    spans: list
    pages: set              # 本番の sitemap の道
    city_names: dict        # (国, slug) → 名前
    entries: set            # 入口の面の街
    country_names: dict     # 国 → 名前
    nordic_path: str        # 北欧旅の面の道
    articles: dict          # 動画 → [記事の道, …]（面の上の順）
    titles: dict            # 記事の道 → 題


def pin(day: str, isl: Island) -> tuple[str, str] | None:
    """（📍 の道, 1行）。指せる面が無ければ None"""
    s = place_on(day, isl.spans)
    if s is None:
        return None
    if s.kind == "nordic":
        p = isl.nordic_path
        return (p, f"📍北欧周遊の旅と配信（あやと島） {SITE}{p}") if p in isl.pages else None
    if s.kind == "city":
        p = f"/travel/{s.country}/{s.city}"
        name = isl.city_names.get((s.country, s.city), "")
        if p in isl.pages and name:
            if (s.country, s.city) in isl.entries:
                return p, f"📍{name}の旅の記録（あやと島） {SITE}{p}"
            return p, f"📍{name}観光ガイド・見どころマップ（あやと島） {SITE}{p}"
    p = f"/travel/{s.country}"
    name = isl.country_names.get(s.country, "")
    if p in isl.pages and name:
        return p, f"📍{name}の旅の記録（あやと島） {SITE}{p}"
    return None


def block_for(video: str, day: str, isl: Island) -> list[str]:
    """その動画の塊（行の並び）"""
    out = []
    here = pin(day, isl)
    if here:
        out.append(here[1])
    near = here[0] + "/" if here else "\0"
    arts = [a for a in isl.articles.get(video, []) if a != (here[0] if here else "") and a in isl.titles]
    arts.sort(key=lambda a: (not a.startswith(near), a))
    for a in arts[:2]:
        out.append(f"📝{isl.titles[a]} {SITE}{a}")
    out.append(TOP_LINE)
    return out


def jst_day(iso: str) -> str:
    """`actualStartTime`（UTC）を日本時間の日に"""
    t = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    return (t.astimezone(timezone.utc) + timedelta(hours=9)).strftime("%Y-%m-%d")


def clean_title(raw: str) -> str:
    """面の `<title>` から、島の名前の尻尾を落とした題。YouTube が受けない `<` `>` は全角に"""
    t = TITLE_TAIL.sub("", html.unescape(raw).strip())
    return t.replace("<", "＜").replace(">", "＞")


# ---------------------------------------------------------------- 島を読む

def load_island(log) -> Island:
    """島の表（滞在・街・国・章）と、本番の sitemap・記事の面を読む。**読めない面が1つでもあれば止める**
    （欠けたまま書くと、翌日に戻す揺れになる）"""
    import stays as ST
    import seo_score as S
    from seo_audit import fetch

    rows = ST.read_stays_ts()
    names, drafts, entries = read_cities()
    countries = {c["slug"]: c["name"] for c in ST.read_countries()}
    for r in rows:
        if r.get("name"):
            countries.setdefault(r["country"], r["name"])
    nordic = next(((c["from"], c["to"]) for c in ST.read_chapters_ts() if c.get("slug") == "nordic"), None)

    sm, why = S.read_sitemap(S.ORIGIN)
    if not sm:
        raise RuntimeError(f"sitemap が読めない（{why}）")
    pages = set(sm)
    arts, titles, unread = {}, {}, []
    for p in sorted(x for x in pages if ARTICLE.match(x)):
        got = fetch(S.ORIGIN + p)
        if got.status != 200:
            unread.append(p)
            continue
        text = got.text
        if re.search(r'<meta[^>]+name="robots"[^>]+noindex', text):
            continue
        m = re.search(r"<title>([^<]*)</title>", text)
        if not m:
            unread.append(p)
            continue
        titles[p] = clean_title(m.group(1))
        for v in S.page_videos(text):
            arts.setdefault(v, []).append(p)
    if unread:
        raise RuntimeError(f"記事の面が {len(unread)} 枚読めない（{', '.join(unread[:5])}）")
    log(f"ISLAND stays={len(rows)} pages={len(pages)} articles={len(titles)} videos_on_articles={len(arts)}")
    return Island(spans_of(rows, drafts, nordic), pages, names, entries, countries,
                  "/island/nordic", arts, titles)


# ---------------------------------------------------------------- YouTube

class KeyDead(Exception):
    """鍵が切れた・取り消された（`invalid_grant`）"""


class YtError(Exception):
    def __init__(self, status: int, reason: str):
        super().__init__(f"HTTP {status} {reason}".strip())
        self.status, self.reason = status, reason


def access_token() -> str:
    cid, sec, rt = (os.environ.get(k, "") for k in ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN"))
    if not (cid and sec and rt):
        raise KeyDead("鍵が渡っていない（YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN）")
    data = urllib.parse.urlencode({"client_id": cid, "client_secret": sec, "refresh_token": rt,
                                   "grant_type": "refresh_token"}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request("https://oauth2.googleapis.com/token", data=data),
                                    timeout=30) as r:
            tok = json.load(r).get("access_token") or ""
    except urllib.error.HTTPError as e:
        try:
            err = json.load(e).get("error")
        except Exception:  # noqa: BLE001
            err = None
        raise KeyDead(f"札を取り直せない（HTTP {e.code} {err if isinstance(err, str) else ''}）") from None
    if not tok:
        raise KeyDead("札が空")
    return tok


class YouTube:
    """YouTube Data API の口。**返すのは中身だけ。失敗は状態番号と理由の名前だけ**（本文は出さない）"""

    API = "https://www.googleapis.com/youtube/v3"

    def __init__(self, token: str):
        self.token = token
        self.units = 0

    def call(self, method: str, path: str, body=None, units: int = 1) -> dict:
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(f"{self.API}/{path}", data=data, method=method,
                                     headers={"Authorization": f"Bearer {self.token}", "Accept": "application/json",
                                              **({"Content-Type": "application/json"} if data else {})})
        self.units += units
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            reason = ""
            try:
                errs = (json.load(e).get("error") or {}).get("errors") or []
                reason = (errs[0] or {}).get("reason", "") if errs else ""
            except Exception:  # noqa: BLE001
                pass
            raise YtError(e.code, reason) from None

    def my_channels(self) -> list[dict]:
        return self.call("GET", "channels?part=id,contentDetails&mine=true").get("items") or []

    def archives(self) -> tuple[list[dict], bool]:
        """（配信だった動画, いま配信中か）。動画は新しい順"""
        chans = self.my_channels()
        if [c.get("id") for c in chans] != [CHANNEL]:
            raise YtError(0, f"wrong-channel:{len(chans)}")
        up = chans[0]["contentDetails"]["relatedPlaylists"]["uploads"]
        ids, tok = [], ""
        while True:
            got = self.call("GET", f"playlistItems?part=contentDetails&maxResults={PAGE}&playlistId={up}"
                                   + (f"&pageToken={tok}" if tok else ""))
            ids += [i["contentDetails"]["videoId"] for i in got.get("items") or []]
            tok = got.get("nextPageToken") or ""
            if not tok:
                break
        vids = self.videos(list(dict.fromkeys(ids)))
        live = any(v["live"] == "live" for v in vids)
        arch = [v for v in vids if v["start"] and v["live"] == "none"]
        arch.sort(key=lambda v: v["start"], reverse=True)
        return arch, live

    def videos(self, ids: list[str]) -> list[dict]:
        out = []
        for i in range(0, len(ids), PAGE):
            got = self.call("GET", "videos?part=snippet,liveStreamingDetails,status&id=" + ",".join(ids[i:i + PAGE]))
            for it in got.get("items") or []:
                sn = it.get("snippet") or {}
                out.append({"id": it["id"], "snippet": sn, "desc": sn.get("description", ""),
                            "live": sn.get("liveBroadcastContent", ""),
                            "start": (it.get("liveStreamingDetails") or {}).get("actualStartTime", ""),
                            "privacy": (it.get("status") or {}).get("privacyStatus", "")})
        return out

    def update(self, v: dict, desc: str) -> None:
        """説明欄だけ替える。**snippet は丸ごと置き換わる**ので、題・カテゴリ・タグ・言語は読んだまま送り返す
        （送らないとタグが消える）"""
        sn = v["snippet"]
        body = {"title": sn.get("title", ""), "description": desc, "categoryId": sn.get("categoryId", "")}
        for k in ("tags", "defaultLanguage", "defaultAudioLanguage"):
            if k in sn and "keep" not in BREAK:
                body[k] = sn[k]
        self.call("PUT", "videos?part=snippet", {"id": v["id"], "snippet": body}, units=50)


def diff_after(before: dict, after: dict, desc: str) -> list[str]:
    """読み直した1本で、違っていた欄の名前（説明欄が書くべきものとちょうど同じか・題・カテゴリ・タグが動いていないか）"""
    a, b = after["snippet"], before["snippet"]
    out = [] if after["desc"] == desc else ["description"]
    out += [k for k in ("title", "categoryId") if a.get(k) != b.get(k)]
    if (a.get("tags") or []) != (b.get("tags") or []):
        out.append("tags")
    return out


def same_after(before: dict, after: dict, desc: str) -> bool:
    return not diff_after(before, after, desc)


def read_back(yt: "YouTube", written: list, log, waits=(5, 15, 30, 60)) -> list[str]:
    """書いた動画を読み直し、**ちょうど同じにならなかった動画ID**を返す。

    書いた直後の `videos.list` は、しばらく前の説明欄を返すことがある（2026-12-08、3本のうち2本。1分後の読み直しでは
    3本とも同じだった）。だから間を空けて、違っていた動画だけ数回読み直す。最後まで違えば、違った欄の名前を出す"""
    import time
    left = {v["id"]: (v, w) for v, w in written}
    why: dict[str, list[str]] = {}
    for wait in waits:
        if not left:
            break
        time.sleep(wait)
        back = {x["id"]: x for x in yt.videos(list(left))}
        for vid in list(left):
            v, w = left[vid]
            got = back.get(vid)
            d = ["missing"] if got is None else diff_after(v, got, w)
            if d:
                why[vid] = d
            else:
                left.pop(vid)
    for vid in left:
        log(f"MISMATCH {vid} {','.join(why.get(vid, []))}")
    return list(left)


# ---------------------------------------------------------------- 控え（BigQuery）

class Ledger:
    """`youtube_chat.yt_desc_log`。書くたびに、**書く前の説明欄**を1行。公開でない置き場（`docs/island-db.md` 4.1）。

    **列 `at` は BigQuery の予約語**なので、SQL の中では必ず `` `at` `` と囲む（囲まないと構文の誤りで落ちる。2026-12-08）。
    """

    SCHEMA = (("video_id", "STRING", "REQUIRED"), ("at", "TIMESTAMP", "REQUIRED"), ("kind", "STRING", "REQUIRED"),
              ("run_id", "STRING", "NULLABLE"), ("before_description", "STRING", "NULLABLE"),
              ("after_sha256", "STRING", "NULLABLE"))

    def __init__(self, project: str):
        from google.cloud import bigquery
        self.bq = bigquery
        self.c = bigquery.Client(project=project)
        self.table = f"{project}.youtube_chat.yt_desc_log"

    def exists(self) -> bool:
        from google.api_core.exceptions import NotFound
        try:
            self.c.get_table(self.table)
            return True
        except NotFound:
            return False

    def ensure(self) -> None:
        t = self.bq.Table(self.table, schema=[self.bq.SchemaField(n, ty, mode=m) for n, ty, m in self.SCHEMA])
        t.description = "配信アーカイブの説明欄を書き換える前の控え（python/yt_desc.py。ADR 0048）。公開の場に出さない"
        self.c.create_table(t, exists_ok=True)

    def q(self, sql: str, params: list | None = None) -> list:
        cfg = self.bq.QueryJobConfig(query_parameters=params or [])
        return list(self.c.query(sql, job_config=cfg).result())

    def written_today(self) -> int:
        """この割り当ての日（太平洋時間の0時から）に書いた本数"""
        if not self.exists():
            return 0
        r = self.q(f"SELECT COUNT(*) n FROM `{self.table}` WHERE kind IN ('write','restore') "
                   "AND `at` >= TIMESTAMP(DATETIME(CURRENT_DATE('America/Los_Angeles')), 'America/Los_Angeles')")
        return int(r[0]["n"])

    def held(self) -> set[str]:
        """戻した動画（最後の行が restore）。**毎日の書き直しから外す**"""
        if not self.exists():
            return set()
        r = self.q(f"SELECT video_id FROM `{self.table}` WHERE kind IN ('write','restore','release') "
                   "QUALIFY ROW_NUMBER() OVER (PARTITION BY video_id ORDER BY `at` DESC) = 1 AND kind = 'restore'")
        return {x["video_id"] for x in r}

    def first_before(self, video: str) -> str | None:
        r = self.q(f"SELECT before_description d FROM `{self.table}` WHERE video_id = @v AND kind = 'write' "
                   "ORDER BY `at` LIMIT 1", [self.bq.ScalarQueryParameter("v", "STRING", video)])
        return r[0]["d"] if r else None

    def put(self, rows: list[dict]) -> None:
        if not rows:
            return
        job = self.c.load_table_from_json(rows, self.table, job_config=self.bq.LoadJobConfig(
            write_disposition="WRITE_APPEND"))
        job.result()


def sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


# ---------------------------------------------------------------- 回す

@dataclass
class Result:
    down: bool | None = None   # 知らせるか（None＝分からない・書かなかった）
    why: str = ""
    written: list | None = None
    failed: list | None = None
    counts: dict | None = None


def plan(arch: list[dict], isl: Island, held: set[str]) -> tuple[list, dict]:
    """（書く動画の並び [(動画, 書くべき説明欄)]、数）。並びは新しい順"""
    todo, c = [], {"archives": len(arch), "private": 0, "same": 0, "change": 0, "over": 0, "held": 0}
    cut: dict = {}
    for v in arch:
        if v["privacy"] == "private":
            c["private"] += 1
            continue
        rest = strip_old(v["desc"], cut)
        # 消さずに残った、島を指す行（あやとが手で書いた行）。塊と重なっていないかを数で見る（行の頭の字だけ出す）
        for ln in rest.split("\n"):
            if HOST in ln:
                k = "rest_island_" + (ln.strip()[:1] or "_")
                cut[k] = cut.get(k, 0) + 1
        w = want(v["desc"], block_for(v["id"], jst_day(v["start"]), isl))
        if w == v["desc"]:
            c["same"] += 1
        elif too_long(w):
            c["over"] += 1
            c.setdefault("over_ids", []).append(v["id"])
        elif v["id"] in held:
            c["held"] += 1
        else:
            c["change"] += 1
            todo.append((v, w))
    c.update({f"cut_{k}": n for k, n in sorted(cut.items())})
    return todo, c


def quota(log, days: int = 30) -> None:
    """島の OAuth クライアントのプロジェクトで、YouTube Data API を**日ごとに何単位使ったか**（太平洋時間の日）。
    Cloud Monitoring の `serviceruntime.googleapis.com/quota/rate/net_usage` を読む。プロジェクトは client ID の頭の番号
    （値は出さない）。あわせて直近7日の口（method）ごとの呼んだ回数"""
    import google.auth
    import google.auth.transport.requests
    from zoneinfo import ZoneInfo
    cid = os.environ.get("YT_CLIENT_ID", "")
    proj = cid.split("-", 1)[0]
    if not proj.isdigit():
        raise RuntimeError("client ID からプロジェクトの番号が読めない")
    creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/monitoring.read"])
    creds.refresh(google.auth.transport.requests.Request())
    end = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)

    def series(metric: str, rtype: str, start: datetime, group: str = "") -> list:
        q = {"filter": f'metric.type="{metric}" AND resource.type="{rtype}" AND resource.label.service="youtube.googleapis.com"',
             "interval.startTime": start.isoformat().replace("+00:00", "Z"),
             "interval.endTime": end.isoformat().replace("+00:00", "Z"),
             "aggregation.alignmentPeriod": "3600s", "aggregation.perSeriesAligner": "ALIGN_SUM",
             "aggregation.crossSeriesReducer": "REDUCE_SUM"}
        if group:
            q["aggregation.groupByFields"] = group
        out, tok = [], ""
        while True:
            url = f"https://monitoring.googleapis.com/v3/projects/{proj}/timeSeries?" + urllib.parse.urlencode(
                {**q, **({"pageToken": tok} if tok else {})})
            req = urllib.request.Request(url, headers={"Authorization": f"Bearer {creds.token}"})
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    got = json.load(r)
            except urllib.error.HTTPError as e:
                raise RuntimeError(f"Cloud Monitoring が HTTP {e.code}") from None
            out += got.get("timeSeries") or []
            tok = got.get("nextPageToken") or ""
            if not tok:
                return out

    pt = ZoneInfo("America/Los_Angeles")
    by_day: dict[str, int] = {}
    peak: dict[str, int] = {}
    for ts in series("serviceruntime.googleapis.com/quota/rate/net_usage", "consumer_quota",
                     end - timedelta(days=days)):
        for pnt in ts.get("points") or []:
            t = datetime.fromisoformat(pnt["interval"]["endTime"].replace("Z", "+00:00")) - timedelta(minutes=1)
            d = t.astimezone(pt).strftime("%Y-%m-%d")
            n = int((pnt.get("value") or {}).get("int64Value") or 0)
            by_day[d] = by_day.get(d, 0) + n
            peak[d] = max(peak.get(d, 0), n)
    for d in sorted(by_day):
        log(f"QUOTA_DAY {d} units={by_day[d]} peak_hour={peak[d]}")
    if by_day:
        log(f"QUOTA_MAX units={max(by_day.values())} days={len(by_day)}")
    for ts in series("serviceruntime.googleapis.com/api/request_count", "consumed_api",
                     end - timedelta(days=7), "resource.label.method"):
        m = ((ts.get("resource") or {}).get("labels") or {}).get("method", "?").rsplit(".", 2)[-2:]
        n = sum(int((p.get("value") or {}).get("int64Value") or 0) for p in ts.get("points") or [])
        log(f"QUOTA_METHOD {'.'.join(m)} calls7d={n}")


def run(mode: str, limit: int, video: str, log) -> Result:
    if mode == "quota":
        quota(log)
        return Result(down=None)
    if mode == "scope":
        tok = access_token()
        with urllib.request.urlopen("https://oauth2.googleapis.com/tokeninfo?access_token="
                                    + urllib.parse.quote(tok), timeout=30) as r:
            scopes = (json.load(r).get("scope") or "").split()
        log("SCOPES " + ",".join(s.rsplit("/", 1)[-1] for s in scopes))
        yt = YouTube(tok)
        log("CHANNELS " + ",".join(c.get("id", "") for c in yt.my_channels()))
        return Result(down=None)

    project = os.environ.get("BQ_PROJECT_ID", "")
    ledger = Ledger(project) if project else None
    run_id = os.environ.get("GITHUB_RUN_ID", "local")
    now = datetime.now(timezone.utc).isoformat()

    if mode in ("restore", "release"):
        if not VIDEO_ID.match(video or "") or ledger is None:
            raise SystemExit("--video <11字の動画ID> と BQ_PROJECT_ID が要ります")
        if mode == "release":
            ledger.put([{"video_id": video, "at": now, "kind": "release", "run_id": run_id}])
            log(f"RELEASED {video}")
            return Result(down=None)
        before = ledger.first_before(video)
        if before is None:
            raise SystemExit(f"{video} は控えに無い（まだ書いていない）")
        yt = YouTube(access_token())
        v = (yt.videos([video]) or [None])[0]
        if v is None:
            raise SystemExit(f"{video} が読めない")
        ledger.put([{"video_id": video, "at": now, "kind": "restore", "run_id": run_id,
                     "before_description": v["desc"], "after_sha256": sha(before)}])
        yt.update(v, before)
        ok = not read_back(yt, [(v, before)], log)
        log(f"RESTORED {video} readback={'ok' if ok else 'MISMATCH'}")
        return Result(down=not ok, why="" if ok else "write", written=[video], failed=[] if ok else [video])

    isl = load_island(log)
    yt = YouTube(access_token())
    arch, live = yt.archives()
    held = ledger.held() if ledger else set()
    todo, c = plan(arch, isl, held)
    log("COUNT " + " ".join(f"{k}={v}" for k, v in c.items() if k != "over_ids"))
    if c.get("over_ids"):
        log("OVER " + ",".join(c["over_ids"]))
    for v, _ in todo[:5]:
        # 島の道だけ（塊の行の URL。題も説明欄の本文も出さない）
        log("SAMPLE " + v["id"] + " " + jst_day(v["start"]) + " "
            + ",".join(ln.split(" ")[-1].replace(SITE, "") or "/"
                       for ln in block_for(v["id"], jst_day(v["start"]), isl)))
    if mode == "count":
        return Result(down=None, counts=c)

    if ledger is None:
        raise SystemExit("BQ_PROJECT_ID が要ります（書く前の控えを置けない）")
    if live:
        log("LIVE 配信中なので書かない（チャットの割り当てを食わない）")
        return Result(down=None, counts=c)
    ledger.ensure()
    room = max(0, DAILY_CAP - ledger.written_today())
    n = min(room, limit) if limit > 0 else room
    batch = todo[:n]
    log(f"PLAN room={room} write={len(batch)} left={len(todo) - len(batch)}")
    if not batch:
        return Result(down=False, written=[], failed=[], counts=c)
    # **書く前に控える。** 控えが置けなければ1本も書かない
    ledger.put([{"video_id": v["id"], "at": now, "kind": "write", "run_id": run_id,
                 "before_description": v["desc"], "after_sha256": sha(w)} for v, w in batch])
    written, failed, stop = [], [], ""
    for v, w in batch:
        try:
            yt.update(v, w)
            written.append((v, w))
        except YtError as e:
            log(f"FAILED {v['id']} {e}")
            failed.append(v["id"])
            # 割り当て・権限で落ちたら、残りも同じ理由で落ちる。叩き続けない
            if e.reason in ("quotaExceeded", "rateLimitExceeded"):
                stop = "quota"
            elif e.status in (401, 403):
                stop = "scope"
            if stop:
                break
    # **書いたあとに読み直す。** ちょうど同じでなければ落ちたに数える
    failed += read_back(yt, written, log)
    ok_ids = [v["id"] for v, _ in written if v["id"] not in failed]
    log("WRITTEN " + (",".join(ok_ids) or "-"))
    log(f"DONE written={len(ok_ids)} failed={len(failed)} units~{yt.units}")
    return Result(down=bool(failed), why=(stop or "write") if failed else "", written=ok_ids, failed=failed, counts=c)


# ---------------------------------------------------------------- 落ちたときの issue（`docs/island-tickets.md`）

MARK = "<!-- yt-desc-down -->"
LABEL = "yt-desc-down"
TITLE = "配信アーカイブの説明欄を書き直せていない"
WHY = {
    "key": "鍵（`YOUTUBE_REFRESH_TOKEN`）で札を取り直せない。切れたか取り消された",
    "scope": "鍵に説明欄を書く権限が無い（`youtube.force-ssl`）",
    "channel": "鍵のチャンネルが、あやとのチャンネル（`UCCwutAH6ieHNvdyJAfSld7w`）の1つではない",
    "quota": "YouTube の1日の割り当てを使い切った（島の Functions と同じ枠）",
    "write": "書けなかった・書いたあと読み直したら違っていた動画がある",
    "island": "島の表か本番の面が読めず、塊を組めなかった",
    "youtube": "YouTube を読めなかった",
    "other": "控えの表（BigQuery）か道具そのものが落ちた（ログの `OTHER` の行に型の名前）",
}


def issue_body(res: Result) -> str:
    lines = [MARK, "", f"**{WHY.get(res.why, res.why)}。**（`python/yt_desc.py`・`.github/workflows/yt_desc.yml`）", ""]
    if res.failed:
        lines += ["落ちた動画（ID だけ。説明欄の本文はここに出さない）: " + ", ".join(f"`{i}`" for i in res.failed), ""]
    if run_url := os.environ.get("RUN_URL"):
        lines += [f"走った回: {run_url}", ""]
    lines += ["直しかたは `docs/island-handover.md` の「配信アーカイブの説明欄」。",
              "書く前の説明欄は BigQuery の `youtube_chat.yt_desc_log` に控えてある（1本を戻すのは `--mode restore`）。",
              "", "次に通った回で、この issue はひとりでに閉じる。"]
    return "\n".join(lines)


def watch(res: Result, log) -> int:
    """結果を issue 1本に映す。**分からない回は開きも閉じもしない**（`run_watch.decide`）"""
    import run_watch
    from ticket_labels import WAIT_STYLE, WAIT_US

    class Gh(run_watch.Gh):
        LABEL_COLOR = "c5def5"
        LABEL_DESC = "配信アーカイブの説明欄を書き直せていない（yt_desc）"
        WAIT = WAIT_US
        STYLE = WAIT_STYLE

    def once(gh):
        issues = gh.list_issues(LABEL)
        issue = run_watch.find_issue(issues, MARK)
        text = issue_body(res)
        what = run_watch.decide(issue, text, res.down)
        got = run_watch.apply_plan(gh, what, issue, TITLE, text, LABEL)
        log(f"ISSUE {got['action']} {got.get('number') or '-'}")

    return run_watch.act(once, "yt_desc.yml", lambda repo, token: Gh(repo, token))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", default="count", choices=["count", "write", "scope", "quota", "restore", "release"])
    ap.add_argument("--limit", type=int, default=0, help="1回に書く本数（0＝24時間の上限まで）")
    ap.add_argument("--video", default="")
    ap.add_argument("--watch", action="store_true", help="結果を issue に映す（無人の回）")
    a = ap.parse_args()

    def log(s: str) -> None:
        print(s, flush=True)
        if p := os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(p, "a", encoding="utf-8") as f:
                f.write(f"- `{s}`\n")

    try:
        res = run(a.mode, a.limit, a.video, log)
    except KeyDead as e:
        log(f"KEY {e}")
        res = Result(down=True, why="key")
    except YtError as e:
        log(f"YOUTUBE {e}")
        why = ("channel" if str(e.reason).startswith("wrong-channel") else
               "quota" if e.reason in ("quotaExceeded", "rateLimitExceeded") else
               "scope" if e.reason in ("insufficientPermissions", "forbidden") or e.status == 403 else "youtube")
        res = Result(down=True, why=why)
    except RuntimeError as e:
        log(f"ISLAND {e}")
        res = Result(down=True, why="island")
    except Exception as e:  # noqa: BLE001 — 控えの表（BigQuery）ほか。型の名前だけ出す（本文が混じりうる）
        log(f"OTHER {type(e).__module__}.{type(e).__name__}")
        res = Result(down=True, why="other")
    rc = 1 if res.down else 0
    if a.watch:
        rc = max(rc, watch(res, log))
    return rc


if __name__ == "__main__":
    sys.exit(main())
