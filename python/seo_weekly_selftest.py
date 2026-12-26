"""**週の表の道具（`python/seo_weekly.py`）が、数を正しく束ね、読めなかったものを 0 と書かないかを当てる。**

    python3 python/seo_weekly_selftest.py

    BREAK=norm    python3 python/seo_weekly_selftest.py   # 語の空白を揃えない（言い換えが束ならない）
    BREAK=zero    python3 python/seo_weekly_selftest.py   # 行の無い語を「0」と書く
    BREAK=swallow python3 python/seo_weekly_selftest.py   # 読めなかった API を「行が無い」として飲み込む
    BREAK=frag    python3 python/seo_weekly_selftest.py   # 面の錨（#see-…）を別の面として数える

    BREAK=flowzero python3 python/seo_weekly_selftest.py  # 9節: まだ数えていない日を 0人と書く
    BREAK=flownone python3 python/seo_weekly_selftest.py  # 9節: 読めなかったのを「まだ数えていない」と書く
    BREAK=flowhole python3 python/seo_weekly_selftest.py  # 9節: 書類の無い日を黙って 0人にする

終了コード 0=通った / 1=落ちた / **2=数えるものが無い**（`docs/island-standards.md` §15）。

**外に出ない。** 手元の口（127.0.0.1）に偽の Search Console・偽の本番の sitemap・偽の GitHub を立てる。

## 足（どれも1本ずつ回す）

| 足 | 偽の側でやること | 当たるはずのこと |
| --- | --- | --- |
| 束ねる | 「ソフィア 観光 マップ」と「ソフィア観光マップ」を別の行で返す | 1語にまとめて 表示 4・順位 14.0位（表示で重み付け） |
| 行なし | 絞った語に行を返さない | 「—」（0 と書かない）。見ているだけの語は行に出さず、数だけ |
| 人の語 | 狙う語以外に人の名前らしい語を混ぜる | 語は1つも出さず、数だけ |
| 錨 | 同じ面を `#see-x` 付きでも返す | 1面に束ねる |
| 載った面 | URL 検査で2面だけ PASS、表紙は Google の正が別 | 2/4・前週は前のコメントの印から・表紙の正を名指し |
| 読めない | searchAnalytics が 403 | 「読めなかった」と書き、終了コード 1 |
| 鍵なし | 鍵が読めない | 数を1つも書かず、終了コード 2 |
| 検査 403 | URL 検査が 403 | 1回で止め、載った面の節を「読めなかった」に |
| 書く | dry-run でない | 偽の GitHub に1コメント（印つき） |
| 出た人… | Firestore の `islandFlow` に、数え始めの日を変えて書類を置く・403 を返す・1日抜く | 9節が「まだ数えていない」「0人」「読めなかった」を書き分け、率と面の種類・上位の面を出す |
| 来かたの表 | — | `island_flow.SOURCES` の鍵と並びが口（`functions/src/flow.ts`）と同じ |
| 合否 | seo_audit の出力に × の行 | 「外れた」を名指し |

## 対照

`BREAK=` で道具の守りを1つずつ外し、**外した足が落ちる**ことを見る（全部の足を回して、落ちた足の名前で当てる）。
"""

from __future__ import annotations

import contextlib
import io
import json
import os
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

HERE = Path(__file__).resolve().parent


class Fake:
    """偽の向こう側。足ごとに `mode` を変える"""

    def __init__(self) -> None:
        self.mode: set[str] = set()
        self.posts: list[dict] = []
        self.inspects = 0
        self.origin = ""
        # 日 → {land: …, out: …}（人数。口 `POST /flow` が書く形）
        self.flow: dict[str, dict] = {}

    # 週の判定は startDate で（この週は 2026-11-09 始まり。対照の today=2026-11-18）
    def rows(self, body: dict) -> list[dict]:
        week = "now" if body["startDate"] == "2026-11-09" else ("prev" if body["startDate"] == "2026-11-02" else "d28")
        dims, kind = body.get("dimensions") or [], body.get("type", "web")
        o = self.origin
        if not dims:
            return [{"clicks": 3 if week == "d28" else 1, "impressions": 10, "position": 11.0}] if week != "prev" else []
        if dims == ["query"] and kind == "web":
            if week == "now":
                return [
                    {"keys": ["ソフィア 観光 マップ"], "clicks": 0, "impressions": 3, "position": 12.0},
                    {"keys": ["ソフィア観光マップ"], "clicks": 1, "impressions": 1, "position": 20.0},
                    {"keys": ["やまだたろう あやと"], "clicks": 0, "impressions": 5, "position": 4.0},
                    {"keys": ["おしんこ"], "clicks": 0, "impressions": 1, "position": 44.0},
                ]
            return [{"keys": ["ソフィア 観光 マップ"], "clicks": 0, "impressions": 1, "position": 30.0}]
        if dims == ["page"]:
            if body["startDate"] == "2026-12-12":  # 基準の週（`baseline`）
                return [{"keys": [f"{o}/travel/bulgaria/sofia"], "clicks": 0, "impressions": 7, "position": 9.0},
                        {"keys": [f"{o}/travel/late"], "clicks": 0, "impressions": 50, "position": 9.0},
                        {"keys": [f"{o}/gone"], "clicks": 0, "impressions": 4, "position": 9.0}]
            if "newpage" in self.mode and week != "d28":
                n = {"now": (3, 90, 40, 6), "prev": (2, 0, 30, 5)}[week]
                return [{"keys": [f"{o}{p}"], "clicks": c, "impressions": i, "position": 10.0} for p, i, c in (
                    ("/travel/bulgaria/sofia", n[0], 0), ("/travel/new", n[1], 1),
                    ("/travel/bulgaria/sofia/xmas", n[2], 0), ("/kitchen", n[3], 0)) if i]
            if week == "d28":
                return [{"keys": [f"{o}/travel/bulgaria/sofia"], "clicks": 0, "impressions": 5, "position": 9.0},
                        {"keys": [f"{o}/travel/new"], "clicks": 1, "impressions": 4, "position": 9.0}]
            if week == "now":
                return [
                    {"keys": [f"{o}/travel/bulgaria/sofia"], "clicks": 0, "impressions": 2, "position": 9.0},
                    {"keys": [f"{o}/travel/bulgaria/sofia#see-x"], "clicks": 0, "impressions": 1, "position": 12.0},
                ]
            return []
        if dims == ["query"] and kind == "image":
            if week == "now":
                return [
                    {"keys": ["ソフィア 見どころマップ"], "clicks": 0, "impressions": 2, "position": 5.0},
                    {"keys": ["ソフィア 見どころマップ 地区"], "clicks": 0, "impressions": 1, "position": 8.0},
                ]
            return []
        return []

    def inspect(self, url: str) -> dict:
        path = urlsplit(url).path or "/"
        if path in ("/travel/bulgaria/sofia", "/"):
            st = {"verdict": "PASS", "coverageState": "Submitted and indexed", "lastCrawlTime": "2026-11-18T01:00:00Z"}
            if path == "/":
                st |= {"googleCanonical": "https://old.example/", "userCanonical": f"{self.origin}/"}
            return st
        return {"verdict": "NEUTRAL", "coverageState": "Crawled - currently not indexed"}


def serve(fake: Fake) -> tuple[ThreadingHTTPServer, str]:
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):  # noqa: D401
            pass

        def _send(self, code: int, obj, ctype="application/json") -> None:
            raw = obj.encode() if isinstance(obj, str) else json.dumps(obj).encode()
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def _body(self) -> dict:
            n = int(self.headers.get("Content-Length") or 0)
            return json.loads(self.rfile.read(n) or b"{}")

        def do_GET(self):  # noqa: N802
            p = unquote(self.path)
            if p == "/sitemap.xml":
                locs = "".join(f"<url><loc>{fake.origin}{x}</loc></url>"
                               for x in ("", "/travel", "/travel/bulgaria", "/travel/bulgaria/sofia"))
                return self._send(200, f'<?xml version="1.0"?><urlset>{locs}</urlset>', "application/xml")
            page = {"/travel/bulgaria/sofia": "2026-10-12", "/travel/new": "2026-11-05", "/travel/late": "2026-12-08",
                    "/travel/bulgaria/sofia/xmas": "2026-10-01", "/kitchen": ""}.get(p)
            if page is not None:
                if "page500" in fake.mode and p == "/travel/bulgaria/sofia":
                    return self._send(500, "x", "text/html")
                return self._send(200, f'<script>{{"datePublished":"{page}"}}</script>' if page else "<p>",
                                  "text/html")
            if p.endswith("/sitemaps"):
                return self._send(200, {"sitemap": [{"path": f"{fake.origin}/sitemap.xml",
                                                      "lastDownloaded": "2026-11-18T03:00:00Z", "errors": "0",
                                                      "warnings": "0", "contents": [{"submitted": "4"}]}]})
            if "/documents/islandFlow?" in p:
                if "flow403" in fake.mode:
                    return self._send(403, {"error": {"message": "Missing or insufficient permissions."}})
                return self._send(200, {"documents": [{"name": f"x/islandFlow/{d}"} for d in sorted(fake.flow)[:1]]})
            if "/issues/1262/comments" in p:
                if "issue500" in fake.mode:
                    return self._send(500, {"message": "no"})
                more = [{"body": "## 2026-11-17 Act（直した）"}] if "acted" in fake.mode else []
                if "judged" in fake.mode:
                    more.append({"created_at": "2026-11-11T00:00:00Z", "body": "本文\n### 判定 2026-11-10（続ける）"})
                if "judgeno" in fake.mode:
                    more += [{"created_at": "2026-11-11T00:00:00Z", "body": f"## {h}"} for h in (
                        "判定 2026-11-10 は来週書く", "判定 2026-11-10 の日付を動かす理由", "次に見る日（判定 2026-11-10 で続けるか）")]
                    more.append({"created_at": "2026-11-09T00:00:00Z", "body": "## 判定 2026-11-10（続ける見込み）"})
                if "judgetext" in fake.mode:
                    more.append({"body": "判定 2026-11-10 は来週書く"})
                return self._send(200, [{"created_at": "2026-11-16T00:00:00Z", "body": 'x\n<!-- seo-weekly v1 {"indexed": 1, "inspected": 4, "end": "2026-11-08"} -->'}] + more)
            return self._send(404, {"error": {"message": "no"}})

        def do_POST(self):  # noqa: N802
            p = unquote(self.path)
            body = self._body()
            if p.endswith("/searchAnalytics/query"):
                if "sa403" in fake.mode:
                    return self._send(403, {"error": {"message": "User does not have sufficient permission"}})
                return self._send(200, {"rows": fake.rows(body)} if fake.rows(body) else {})
            if p.endswith("/documents:batchGet"):
                def val(v):
                    return {"mapValue": {"fields": {k: val(x) for k, x in v.items()}}} if isinstance(v, dict) else {"integerValue": str(v)}
                return self._send(200, [
                    {"found": {"name": n, "fields": {"day": {"stringValue": d}, "updatedAt": {"integerValue": "1"}, **{k: val(x) for k, x in fake.flow[d].items()}}}}
                    if (d := n.rsplit("/", 1)[1]) in fake.flow else {"missing": n} for n in body["documents"]])
            if p.endswith("/urlInspection/index:inspect"):
                fake.inspects += 1
                if "insp403" in fake.mode:
                    return self._send(403, {"error": {"message": "forbidden"}})
                return self._send(200, {"inspectionResult": {"indexStatusResult": fake.inspect(body["inspectionUrl"])}})
            if "/issues/1262/comments" in p:
                fake.posts.append(body)
                return self._send(201, {"html_url": "https://example/c/1"})
            return self._send(404, {"error": {"message": "no"}})

    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}"


def load(base: str):
    os.environ["SEO_WEEKLY_API_BASE"] = base
    os.environ["GITHUB_API_URL"] = base
    os.environ["SEO_WEEKLY_FS_BASE"] = base
    sys.path.insert(0, str(HERE))
    import importlib

    import seo_weekly
    m = importlib.reload(seo_weekly)
    m.INSPECT_PAUSE = 0
    # 点数（8節）は本番・YouTube・検索の結果を読みに行くので切る。採点そのものの対照は seo_score_selftest.py
    m.SCORE = False
    brk = os.environ.get("BREAK", "")
    if brk == "norm":
        m.norm_q = lambda s: s
    if brk == "zero":
        orig = m.cell
        m.cell = lambda a, b, k: orig(a, b, k).replace("—", "0")
    if brk == "swallow":
        q = m.Console.query

        def swallow(self, *a, **k):
            try:
                return q(self, *a, **k)
            except m.Unread:
                return []
        m.Console.query = swallow
    import island_flow
    f = importlib.reload(island_flow)
    if brk == "flowzero":
        sec = f.section
        f.section = lambda first, docs, now, prev, table: sec(prev[0], docs, now, prev, table)
    if brk == "flowhole":
        sec2 = f.section
        f.section = lambda first, docs, now, prev, table: sec2(
            first, {**{d: {} for d in f._span(prev) + f._span(now)}, **docs}, now, prev, table)
    if brk == "flownone":
        rd = f.read

        def quiet(call, days):
            try:
                return rd(call, days)
            except m.Unread:
                return None, {}
        f.read = quiet
    if brk == "age":
        m.OLD_DAYS = -999
    if brk == "judge":
        m.judge_section = lambda *a: ([], [])
    if brk == "frag":
        m.norm_path = lambda url, origin: (urlsplit(url).path or "/") + (("#" + urlsplit(url).fragment) if urlsplit(url).fragment else "")
    return m


def run(m, fake: Fake, args: list[str], token: str = "tok", env: dict | None = None) -> tuple[int, str]:
    tmp = Path(tempfile.mkdtemp())
    cfg = json.loads((HERE / "data" / "seo_targets.json").read_text(encoding="utf-8"))
    cfg["origin"] = fake.origin
    # 本物の判定の週が動いても、対照は落ちない
    cfg["targets"] = [{"label": "ソフィア 観光 マップ／地図", "page": "/travel/bulgaria/sofia", "image": True,
                       "queries": ["ソフィア 観光 マップ", "ソフィア 地図"]},
                      {"label": "ブルガリア ヨーグルト 本場", "page": "/travel/bulgaria/sofia", "focus": True,
                       "queries": ["ブルガリア ヨーグルト 本場"]},
                      {"label": "行の無い語", "page": "/travel/bulgaria", "queries": ["行の無い語"]}]
    cfg["baseline"] = ["2026-12-12", "2026-12-18"]
    cfg["seasonal"] = ["/travel/bulgaria/sofia/xmas"]
    cfg["judge"] = [{"on": "2026-11-10", "what": "続けるか", "line": "20位"}, {"on": "2026-12-01", "what": "次", "line": "10位"}]
    (tmp / "t.json").write_text(json.dumps(cfg, ensure_ascii=False), encoding="utf-8")
    os.environ["SEO_WEEKLY_FAKE_TOKEN"] = token
    os.environ["GITHUB_TOKEN"] = "gh"
    os.environ["GITHUB_REPOSITORY"] = "o/r"
    os.environ.pop("GITHUB_STEP_SUMMARY", None)
    for k, v in (env or {}).items():
        os.environ[k] = v
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        code = m.main(["--today", "2026-11-18", "--targets", str(tmp / "t.json"), *args])
    return code, out.getvalue()


def _mid(m, near: Path) -> str:
    """stderr の1行が、線の途中に割り込んだ形（2026-12-24 の本番の出力）"""
    f = near.with_name("mid.txt")
    f.write_text("\n== 合否（--expect） ==\n  ○ a=0  0/3\n\n外れた線が 1本（3本中）。\n  ○ b=0  0/3\n  × photo-claim=0  7/9\n", encoding="utf-8")
    lines, ok = m.audit_lines(str(f))
    return " ".join(lines) if ok and len(lines) == 3 else ""


def _short(m, near: Path) -> bool:
    f = near.with_name("short.txt")
    f.write_text("\n== 合否（--expect） ==\n  ○ a=0  0/3\n\n外れた線が 2本（3本中）。\n  × b=0  1/3\n", encoding="utf-8")
    return not m.audit_lines(str(f))[1]


def legs(m, fake: Fake) -> dict[str, str | None]:
    """足ごとに、落ちたら理由（通れば None）"""
    res: dict[str, str | None] = {}

    def leg(name: str, cond: bool, why: str) -> None:
        res[name] = None if cond else why

    fake.mode = set()
    code, out = run(m, fake, ["--dry-run"])
    row = next((ln for ln in out.splitlines() if ln.startswith("| ソフィア 観光 マップ／地図 |")), "")
    leg("束ねる", "4（前週 1）" in row and "14.0位（前週 30.0位）" in row, f"束ねた行が違う: {row!r}")
    yog = next((ln for ln in out.splitlines() if ln.startswith("| **絞** ブルガリア ヨーグルト 本場 |")), "")
    leg("行なし", yog.endswith("| — | — | — |") and "| 0" not in yog, f"行の無い語: {yog!r}")
    leg("見ているだけの語", "| 行の無い語 |" not in out and "のうち 1語は行が無い" in out, "行の無い語を表に並べたか、数が違う")
    leg("人の語", "やまだたろう" not in out and "この週 2語" in out, "狙う語以外の語が出たか、数が違う")
    sofia = next((ln for ln in out.splitlines() if ln.startswith("| ソフィア `/travel/bulgaria/sofia` |")), "")
    leg("錨", sofia.count("3（前週 —）") == 1 and "載っている" in sofia, f"面の行: {sofia!r}")
    leg("内訳", "載っている内訳: Submitted and indexed 2" in out and "載っていない理由: Crawled - currently not indexed 2" in out,
        "載った面の内訳が違う")
    leg("載った面", "載っている **2/4**（前週 1/4" in out and "`/` → https://old.example/" in out
        and '"indexed": 2' in out, "載った面の節が違う")
    img = next((ln for ln in out.splitlines() if ln.startswith("| 「見どころマップ」を含む語 |")), "")
    leg("画像", img.startswith("| 「見どころマップ」を含む語 | 3（前週 —）"), f"画像の行: {img!r}")
    leg("全部読めた", code == 0 and "読めなかった" not in out, f"終了コード {code}")

    leg("Actなし", "2026-11-16 の表に、次の手（Act）が書かれていない" in out, "Act の無い週に、そう書いていない")
    fake.mode = {"acted"}
    _, out = run(m, fake, ["--dry-run", "--inspect", "0"])
    leg("Actあり", "次の手（Act）が書かれていない" not in out, "Act を書いた週にも、無いと書いた")

    # 先に決めた判定の日。過ぎたら、見出しに書かれるまで毎週出る
    late = "- 2026-11-10 の判定が書かれていない"
    fake.mode = set()
    _, out = run(m, fake, ["--dry-run", "--inspect", "0"])
    leg("判定が無い", late in out and "あと13日" in out and "- 2026-12-01" not in out, "過ぎた判定日が要対応に出ないか、先の日まで出た")
    fake.mode = {"judgetext"}
    _, out = run(m, fake, ["--dry-run", "--inspect", "0"])
    leg("本文に日付だけ", late in out, "見出しでない字を、判定を書いたと数えた")
    fake.mode = {"judgeno"}
    _, out = run(m, fake, ["--dry-run", "--inspect", "0"])
    leg("結論の無い見出し", late in out, "結論の無い見出しか、判定日の前の見出しを、判定を書いたと数えた")
    fake.mode = {"judged"}
    _, out = run(m, fake, ["--dry-run", "--inspect", "0"])
    leg("判定を書いた", late not in out and "| 書いた |" in out, "書いた判定を、書いていないと言った")
    fake.mode = {"issue500"}
    code, out = run(m, fake, ["--dry-run", "--inspect", "0"])
    leg("issue が読めない", late not in out and "書いたか読めなかった" in out and code == 1, f"読めない issue から、書いていないと言った（{code}）")

    # 公開からの長さ。足した面の 90 を「前から在る面が伸びた」に混ぜない
    fake.mode = {"newpage"}
    _, out = run(m, fake, ["--dry-run", "--inspect", "0"])
    def line(head: str) -> str:
        return next((ln for ln in out.splitlines() if ln.startswith(head)), "")
    leg("4週以上", line("| **公開から4週以上**（10/12 まで").startswith("| **公開から4週以上**（10/12 までに公開） | 1 | 3（前週 2） |"), line("| **公開から4週以上**"))
    # 基準の週の始まり（12/12）に4週以上だったのは、ソフィア（この週3・基準7）と new（90・0）。直前に公開した late の 50 は入れない
    leg("動かさない集まり", "表示 **93**（基準 7）" in out, line("**基準の週との比べ**"))
    leg("4週未満", "| 1 | 90（前週 —） | 1（前週 —） |" in line("| 公開から4週未満 |"), line("| 公開から4週未満"))
    leg("季節の面", "| 1 | 40（前週 30） |" in line("| 季節の面"), line("| 季節の面"))
    leg("公開日なし", "| 1 | 6（前週 5） |" in line("| 公開日の書いていない面"), line("| 公開日の書いていない面"))
    leg("クリックの面", "| `/travel/new` | 1 | 1 | 4 |" in out and "28日 2回" in out, "クリックの面の表か、どの面か分からない分が違う")
    fake.mode = {"page500"}
    code, out = run(m, fake, ["--dry-run", "--inspect", "0"])
    leg("面が読めない", code == 1 and "公開日: 1面 読めなかった" in out and "| 読めなかった面 | 1 |" in out, f"終了コード {code}")

    leg("28日が読めない", "28日の分は**読めなかった**" in m.click_section({}, None, {"now": None, "d28": {"clicks": 28}})[0],
        "28日の面が読めないのに、クリックは無いと言い切った")

    # 狙う語の順位。20位の外（21番目）は圏外、0件は「読めなかった」
    m.RANK_PAUSE = 0
    rc = {"origin": "https://a.example", "targets": [{"label": x, "page": "/p", "queries": [x], "focus": True} for x in "いろはに"]
          + [{"label": "見るだけ", "page": "/q", "queries": ["見"]}]}
    def fakeserp(q, start):
        mine = {"い": 3, "ろ": 15, "は": 21}.get(q)
        if q == "に":
            return []
        rs = [{"rank": n, "url": "https://b.example/"} for n in range(start, start + 10)]
        return rs + ([{"rank": mine, "url": "https://a.example/p"}] if mine and (mine > 10) == (start > 1) else [])
    un, mk = [], {}
    txt = "\n".join(m.rank_section(rc, un, {"rank": {"い": 9}}, mk, fakeserp))
    leg("順位", "20位以内 2語／4語" in txt and "読めなかった 1語" in txt and mk["rank"] == {"い": 3, "ろ": 15, "は": 0}
        and "| 3位 | 9位 |" in txt and len(un) == 1, f"{txt} {mk}")

    # 名前の検索（0節）。本物の検索結果は引かない
    cfg = {"origin": "https://a.example", "brand": {"queries": ["名"], "old": "old.example"}}
    A, B, O = ({"rank": n, "url": u} for n, u in ((1, "https://a.example/"), (1, "https://b.example/"), (2, "https://old.example/")))
    pic = [{"rank": 1, "img": "https://a.example/og/x.jpg", "page": "https://a.example/"}]
    def brand(seq, pics):
        it, un = iter(seq), []
        lines, act = m.brand_section(cfg, un, lambda q: next(it), lambda q: pics, 0)
        return "\n".join(lines), " ".join(act), un
    txt, act, un = brand([[A]] * 3, pic)
    leg("名前が出る", "3/3回" in txt and not act and not un, f"{act} {un}")
    txt, act, un = brand([[A], [B], [B]], pic)
    leg("名前が揺れる", "1/3回" in txt and "圏外" in txt and "3回中 2回" in act, f"{txt} {act}")
    txt, act, un = brand([[A, O]] * 3, [])
    leg("旧い家", "旧ドメイン" in act and len(un) == 1 and "画像検索は**読めなかった**" in txt, f"{act} {un}")
    txt, act, un = brand([[], [], []], pic)
    leg("0件は圏外でない", "圏外" not in txt and "1位に出ていない" not in act and un, f"{txt} {act}")

    # 9節。検索・AI から着いた人が YouTube へ出たか
    S, X = "/travel/bulgaria/sofia", "/kitchen/x"
    one = {"land": {"search": {S: 3, X: 1}, "ai": {S: 1}, "youtube": {"/": 9}}, "out": {"search": {S: 1}, "ai": {S: 1}}}

    def flow(days, mode=frozenset()):
        fake.mode, fake.flow = set(mode), {f"2026-11-{d:02d}": one for d in days}
        code, out = run(m, fake, ["--dry-run", "--inspect", "0"])
        i = out.find("### 9.")
        return code, out, out[i:out.find("<!--", i)]
    _, _, txt = flow(range(1, 16))
    leg("出た人の率", "| **検索と AI** | 35 | 14 | 40% | 35 → 14（40%） |" in txt and "| 検索 | 28 | 7 | 25% |" in txt
        and "まだ数えていない" not in txt and "書類の無い日" not in txt, txt[:400])
    leg("出た人が0人", "| そのほかのサイト | 0 | 0 | — | 0 → 0（—） |" in txt and "| YouTube | 63 | 0 | 0% |" in txt, txt[:600])
    leg("着いた面", "| 街 | 1 | 28 | 14 | 50% |" in txt and "| 料理 | 1 | 7 | 0 | 0% |" in txt
        and f"| `{S}` | 21 | 7 | 14 | 50% |" in txt, txt[-900:])
    code, _, txt = flow([])
    leg("まだ数えていない", code == 0 and "**まだ数えていない**" in txt and "| 0" not in txt and "読めなかった" not in txt, f"{code} {txt}")
    code, _, txt = flow([20])
    leg("この週のあとから", code == 0 and "**まだ数えていない**（数え始めは 2026-11-20）" in txt and "|" not in txt, f"{code} {txt}")
    _, _, txt = flow(range(12, 16))
    leg("週の途中から", "この週のうち 3日は**まだ数えていない**" in txt and "| **検索と AI** | 20 | 8 | 40% | まだ数えていない |" in txt, txt[:500])
    _, _, txt = flow(range(5, 16))
    leg("前週の途中から", "20 → 8（40%）・途中から |" in txt, txt[:500])
    _, _, txt = flow([1, 9, 10, 12, 13, 14, 15])
    leg("書類の無い日", "書類の無い日が 1日ある**（11/11）" in txt, txt[:300])
    _, _, txt = flow([1, 2, *range(9, 16)])
    leg("前週に書類の無い日", "| 5 → 3人未満（—）・書類の無い日 6日 |" in txt and "書類の無い日が" not in txt, txt[:600])
    _, _, txt = flow([1, *range(9, 16)])
    leg("前週が全部無い", "| **検索と AI** | 35 | 14 | 40% | 書類なし |" in txt and "0 → 0" not in txt, txt[:600])
    _, _, txt = flow([9])
    leg("合計から引いて出ない", "| **検索と AI** | 5 | 3人未満 | — |" in txt and "| 検索 | 伏せた |" in txt and "| AI の回答 | 伏せた |" in txt, txt[:700])
    code, _, txt = flow(range(1, 9))
    leg("この週が全部無い", code == 0 and "**書類が1枚も無い**（11/9〜11/15）" in txt and "|" not in txt and "この週は 0人" not in txt, f"{code} {txt}")
    code, out, txt = flow(range(1, 16), {"flow403"})
    leg("出た人が読めない", code == 1 and "**読めなかった**" in txt and "まだ数えていない" not in txt and "|" not in txt
        and "YouTube へ出た人（Firestore）: HTTP 403" in out, f"{code} {txt}")
    fake.flow = {}
    import ts_read
    import island_flow
    want = ts_read._strings_in(ts_read.array_body((HERE.parent / "functions/src/flow.ts").read_text(encoding="utf-8"), "FLOW_SOURCES"))
    leg("来かたの表", bool(want) and want == list(island_flow.SOURCES), f"{want}")

    fake.mode = {"sa403"}
    code, out = run(m, fake, ["--dry-run"])
    row = next((ln for ln in out.splitlines() if ln.startswith("| ソフィア 観光 マップ／地図 |")), "")
    leg("読めない", code == 1 and "読めなかった（前週 読めなかった）" in row and "HTTP 403" in out,
        f"終了コード {code}・行 {row!r}")

    fake.mode = set()
    code, out = run(m, fake, ["--dry-run"], token="")
    nums = [ln for ln in out.splitlines() if ln.startswith("| 表示 |")]
    leg("鍵なし", code == 2 and "**読めなかった**" in out and nums and "読めなかった" in nums[0]
        and "| 10 |" not in out, f"終了コード {code}")

    fake.mode = {"insp403"}
    fake.inspects = 0
    code, out = run(m, fake, ["--dry-run"])
    leg("検査403", code == 1 and fake.inspects == 1 and "**読めなかった**（URL 検査）" in out,
        f"終了コード {code}・検査 {fake.inspects}回")

    fake.mode = set()
    fake.posts = []
    code, out = run(m, fake, [])
    leg("書く", code == 0 and len(fake.posts) == 1 and "<!-- seo-weekly v1 " in fake.posts[0]["body"],
        f"終了コード {code}・書いた {len(fake.posts)}本")

    tmp = Path(tempfile.mkdtemp()) / "a.txt"
    tmp.write_text("…\n== 合否（--expect） ==\n  ○ （読めた面）  4/4\n  × title-short<=5  9/143\n"
                   "  ○ canonical=all  4/4\n\n外れた線が 1本\n", encoding="utf-8")
    code, out = run(m, fake, ["--dry-run", "--audit", str(tmp)])
    leg("合否の途中の空行", "× photo" in _mid(m, tmp), "空行の後ろの × を読み落とした")
    leg("合否の数が合わない", _short(m, tmp), "道具の本数と合わないのに、読めたと言った")
    leg("合否", "通った 2本・**外れた／測れなかった 1本**" in out and "- × title-short<=5" in out, "合否の節が違う")
    return res


def main() -> int:
    fake = Fake()
    srv, base = serve(fake)
    fake.origin = base
    try:
        m = load(base)
        res = legs(m, fake)
    finally:
        srv.shutdown()
    if not res:
        print("足が1本も回らなかった")
        return 2
    bad = {k: v for k, v in res.items() if v}
    for k, v in res.items():
        print(f"  {'○' if not v else '×'} {k}" + (f"  {v}" if v else ""))
    brk = os.environ.get("BREAK")
    if brk:
        # 対照: 外した守りに対応する足が落ちていれば「見張りは効いている」
        want = {"norm": "束ねる", "zero": "行なし", "swallow": "読めない", "frag": "錨", "age": "4週未満",
                "judge": "判定が無い", "flowzero": "まだ数えていない", "flownone": "出た人が読めない", "flowhole": "書類の無い日"}[brk]
        print(f"\n対照 BREAK={brk}: 「{want}」が" + ("落ちた（見張りは効いている）" if want in bad else "**落ちなかった**"))
        return 0 if want in bad else 1
    if bad:
        print(f"\n{len(bad)}/{len(res)}本 落ちた")
        return 1
    # 対照を子で回す（守りを外すと、その足が落ちること）
    import subprocess
    fails = []
    drills = ("norm", "zero", "swallow", "frag", "age", "judge", "flowzero", "flownone", "flowhole")
    for b in drills:
        r = subprocess.run([sys.executable, __file__], env={**os.environ, "BREAK": b}, capture_output=True, text=True)
        if r.returncode != 0:
            fails.append(b)
    if fails:
        print(f"\n対照で落ちなかった: {', '.join(fails)}（見張りが空回りしている）")
        return 1
    print(f"\n{len(res)}本とも通った。対照{len(drills)}つは、それぞれ外した守りの足が落ちた")
    return 0


if __name__ == "__main__":
    sys.exit(main())
