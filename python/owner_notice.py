"""**オーナー（あやと）を呼ぶ、ただ1つの関所。** すぐ鳴らすか・1日1通にまとめるか・鳴らさないかを決める。

    python3 python/owner_notice.py call            # 1件受ける（call_ayato.yml から。中身は環境変数）
    python3 python/owner_notice.py digest          # 今日の1通を組む（書かない。件数だけ出す）
    python3 python/owner_notice.py digest --apply  # 今日の1通を出す（owner_digest.yml から）
    python3 python/owner_notice.py hours           # 直近4週間の返事の時刻を数える（まとめる時刻の見直し用）

終了コード 0=済んだ / 1=届かなかった・受けられなかった。

## なぜ要るか

あやと（2026-12-25）:

> なんか私に用がないのに通知が来てることが多いので仕組みを見直してほしいです

前は「札が付いた」「システムが書き足した」のたびに `@` で鳴らしていた。用件の種類を
誰も書かないので、報告も機械の赤も、判断のお願いと同じ音で届いていた（決定の記録 0142）。

## 決まり（`verdict()`）

| 種類 | すぐ鳴らす | 1日1通に載せる | 鳴らさない |
| --- | --- | --- | --- |
| 操作 | 配信か支払いにいま影響がある・期限が今日 | それ以外 | — |
| 判断 | 期限が今日 | それ以外 | — |
| 報告 | — | — | いつも |
| 異常 | — | — | いつも（運営の札 `待ち-システム`） |

## 止めた通知が無くならない作り

**控えを別に持たない。** 開いているチケットの札 `待ち-あやと` が、そのまま「載せるもの」の
一覧になる。`call` は札を付け、`digest` は札で引く。手で札だけ付けたチケットも載る。
閉じたチケットは開き、開けない閉じた PR は札だけで載せる。
受けかたの字が読めないとき（知らない種類・過ぎた期限）も、断らずに1日1通へ回す。
`workflow_dispatch` は押した人に失敗が返らないので、断ると黙って消える。

## 0件の日は送らない

送るのは、新しいお願いがある日・期限が今日の日・前の1通から `RESEND_DAYS` 日たった日だけ。
同じ顔ぶれを毎日送ると、読まれなくなる。

## 公開のログに中身を出さない

題も本文も用件も、1文字も出さない。出すのはチケットの番号と件数だけ。
"""

import argparse
import logging
import os
import re
import sys
import urllib.error
import urllib.parse
from collections import Counter
from datetime import date, datetime, timedelta, timezone

sys.path.insert(0, __file__.rsplit("/", 1)[0])

from ticket_labels import (  # noqa: E402
    HANDLE, OWNER_LOGIN, WAIT_AYATO, WAIT_US, signed_by_system, wait_of,
)

logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger(__name__)

JST = timezone(timedelta(hours=9))
BOT = "github-actions[bot]"

JUDGE, ACT, REPORT, FAULT = "判断", "操作", "報告", "異常"
KINDS = (JUDGE, ACT, REPORT, FAULT)
# 「いま影響がある」と言ってよい先は、この2つだけ
NOW = ("配信", "支払い")

RING, QUEUE, QUIET = "ring", "queue", "quiet"

# **まとめを出してよくなる時刻（日本時間）。** 直近4週間の返事73本は 7〜10時台に26本で、
# いちばん厚い（次は 19時台の8本）。取り込みの完了に繋ぐので、実際に出るのは 7:40〜9:40 ごろ。
# 生活の時刻が変わったら `hours` で数え直して、ここだけ替える
DIGEST_FROM_JST = 7

# 新しいお願いが無くても、待っているものを1度だけ並べ直す間隔
RESEND_DAYS = 7
# 1通に並べる行の上限。超えた分は番号だけにする
MAX_LINES = 20

SIGN = "\n\n---\n_あやと島案内鳥が呼んでいます_"

_NOTICE = re.compile(r"^<!-- owner-notice (ring|queue|quiet) (\S+) (\S+) -->")
_DIGEST = re.compile(r"^<!-- owner-digest (\d{4}-\d{2}-\d{2})((?: \d+)*) -->")


# ---- 関所（外に出ない素の関数）------------------------------------------

def _day(text):
    """`YYYY-MM-DD` を日付にする。読めなければ None。"""
    try:
        return date.fromisoformat(str(text or "").strip())
    except ValueError:
        return None


def verdict(kind: str, now: str, due, today: date) -> str:
    """**すぐ鳴らすか・まとめるか・鳴らさないか。** 決めるのはここ1か所。

    Args:
        kind: `KINDS` のどれか。**知らない字は「判断」と読む**（断ると黙って消える）
        now: いま影響がある先（`NOW` のどれか。それ以外は「なし」）
        due: 期限の日付（日本時間）か None
        today: 今日（日本時間）
    """
    if kind in (REPORT, FAULT):
        return QUIET
    if due == today:
        return RING
    if kind == ACT and now in NOW:
        return RING
    return QUEUE


def _defuse(text: str) -> str:
    """オーナーの名乗りから `@` を落とす。**鳴らさないはずの字で鳴らさない。**"""
    return re.sub(re.escape(HANDLE), HANDLE.lstrip("@"), text or "", flags=re.I)


def notice(kind: str, now: str, due_text: str, text: str, today: date) -> tuple:
    """1件ぶんの（答え, コメントの本文）。

    頭の見えない印を `digest` が読む。過ぎた期限・読めない期限は「無し」にする。
    """
    kind = kind if kind in KINDS else JUDGE
    due = _day(due_text)
    if due and due < today:
        due = None
    v = verdict(kind, now, due, today)
    head = f"<!-- owner-notice {v} {kind} {due or '-'} -->\n"
    when = f"（期限: {due.month}/{due.day}{'・今日' if due == today else ''}）" if due else ""
    ask = "ご本人の操作" if kind == ACT else "ご判断"
    lead = {
        RING: f"{HANDLE} {ask}をお願いします{when}。",
        QUEUE: f"{ask}をお願いします{when}。次のまとめのお知らせに載せます。",
        QUIET: "運営からの報告です。ご対応は要りません。" if kind == REPORT
               else "運営が対応します。ご対応は要りません。",
    }[v]
    return v, f"{head}\n{lead}\n\n{_defuse(text).strip()}{SIGN}"


def queued(what: str, today: date | None = None) -> str:
    """機械の見張り（`donor_calls`・`ingest_down`）が、操作のお願いを1日1通へ回す字。"""
    return notice(ACT, "", "", what, today or datetime.now(JST).date())[1]


def _at(text) -> datetime:
    return datetime.fromisoformat(str(text).replace("Z", "+00:00"))


def _who(c) -> str:
    return ((c or {}).get("user") or {}).get("login") or ""


def _is_answer(c) -> bool:
    """あやと本人の返事か。セッションも同じアカウントで書くので、末尾の署名で分ける。"""
    return (_who(c).lower() == OWNER_LOGIN.lower()
            and not signed_by_system(c.get("body")))


def digests(comments) -> list:
    """出したまとめの（日付, 載せた番号, 書いた時刻）。**機械が書いた印だけ数える。**

    公開のリポジトリなので、誰でも同じ印を書ける。人の書いた印で止まると、
    1通も届かない日が作れてしまう。
    """
    out = []
    for c in comments or []:
        m = _DIGEST.match(c.get("body") or "")
        if m and _who(c) == BOT:
            out.append((_day(m[1]), {int(n) for n in m[2].split()}, _at(c["created_at"])))
    return out


def _short(text: str, n: int) -> str:
    """1行に収まる素の字にする。記号で表示が崩れたり、名乗りで鳴ったりしないように。"""
    s = re.sub(r"\s+", " ", re.sub(r"[@`<>\[\]|*]", "", text or "")).strip()
    return s if len(s) <= n else s[:n - 1] + "…"


def item(issue, comments, sent, today: date) -> dict:
    """待っているチケット1本を、まとめの1行ぶんにする。

    `new` は「前の返事のあと、まだ1度も知らせていない」か
    「知らせたあとに、もう1度お願いが積まれた」。
    """
    n = issue["number"]
    answered = max([_at(c["created_at"]) for c in comments if _is_answer(c)], default=None)
    kind, due, text, told, asked = None, None, "", [], None
    for c in comments:
        m = _NOTICE.match(c.get("body") or "")
        if not m or _who(c) != BOT or m[1] == QUIET:
            continue
        at = _at(c["created_at"])
        if answered and at <= answered:
            continue
        kind, due = m[2], _day(m[3])
        text = (c["body"].split(SIGN)[0].split("\n\n") + ["", ""])[2]
        (told if m[1] == RING else []).append(at)
        asked = at if m[1] == QUEUE else asked
    told += [at for _, nums, at in sent if n in nums and not (answered and at <= answered)]
    last = max(told, default=None)
    title = issue.get("title") or ""
    return {
        "number": n, "title": _short(title, 44), "text": _short(text, 90),
        "kind": kind or (ACT if "操作" in title else JUDGE), "due": due,
        "new": last is None or bool(asked and asked > last),
        "told": last and last.astimezone(JST).date(),
    }


def why_send(items, sent, today: date) -> str:
    """今日出す理由。**空なら出さない。**"""
    if not items or any(d == today for d, _, _ in sent):
        return ""
    if any(i["new"] for i in items):
        return "新しいお願いがある"
    if any(i["due"] == today and i["told"] != today for i in items):
        return "期限が今日のものがある"
    # ここまで来たら全部1度は知らせてある（`told` は空でない）
    last = max([d for d, _, _ in sent] + [i["told"] for i in items])
    if (today - last).days >= RESEND_DAYS:
        return "待っているものを並べ直す"
    return ""


def digest_body(items, today: date) -> str:
    """今日の1通。**期限の近い順、操作が先。前から待っているものは番号だけ。**"""
    def line(i):
        due = i["due"]
        when = "" if not due else (
            "**今日まで** " if due == today else
            f"**{due.month}/{due.day} を過ぎました** " if due < today else
            f"**{due.month}/{due.day} まで** ")
        return f"- {when}#{i['number']} {i['title']}" + (f"\n  {i['text']}" if i["text"] else "")

    hot = [i for i in items if i["new"] or (i["due"] and i["due"] <= today)] or list(items)
    hot.sort(key=lambda i: (i["due"] or date.max, i["number"]))
    shown = hot[:MAX_LINES]
    rest = sorted(i["number"] for i in items if i not in shown)
    out = [f"<!-- owner-digest {today}{''.join(' %d' % i['number'] for i in items)} -->", "",
           f"{HANDLE} お願いしたいことが {len(shown)}件 あります。", ""]
    for kind, head in ((ACT, "ご本人の操作"), (JUDGE, "ご判断")):
        rows = [i for i in shown if (i["kind"] == ACT) == (kind == ACT)]
        if rows:
            out += [f"**{head}（{len(rows)}件）**", ""] + [line(i) for i in rows] + [""]
    if rest:
        out += ["前からお待ちしているもの: " + " ".join(f"#{n}" for n in rest), ""]
    # 空行を挟む。詰めると、GitHub は上の1行を大見出しとして描く
    out += ["返事は、ここでも、それぞれのチケットでも構いません。", "", SIGN.strip()]
    return "\n".join(out) + "\n"


# ---- GitHub に当てるところ ------------------------------------------------

def run_call(gh, number: int, kind: str, now: str, due: str, text: str,
             today: date) -> str:
    """1件受けて、書いて、札を揃える。返すのは `verdict()` の答え。"""
    issue = gh.issue(number)
    names = [x.get("name") for x in issue.get("labels") or []]
    v, body = notice(kind, now, due, text, today)
    if kind != REPORT and issue.get("state") == "closed" and not issue.get("pull_request"):
        # **閉じたチケットは、まとめにもセッションの頭にも載らない。** 用が残っているなら開く
        gh.patch(number, {"state": "open"})
    if v == QUIET:
        # 異常は運営の札へ。あやと待ちの札が在れば、そちらの用件は残す
        if kind == FAULT and not wait_of(names):
            gh.add_label(number, WAIT_US)
    else:
        if WAIT_AYATO not in names:
            gh.add_label(number, WAIT_AYATO)
        if WAIT_US in names:
            # 残すと、あやとの答えを待つあいだも「運営の番」としてセッションの頭に並ぶ
            gh.drop_label(number, WAIT_US)
    gh.comment(number, body)
    return v


def run_digest(gh, now: datetime, apply: bool) -> dict:
    """待っているものを読み、出す日なら1通出す。"""
    import ticket_stock as ts  # 置き場（毎週の棚卸しの1本）は、あちらが持つ

    today = now.astimezone(JST).date()
    home = ts.find_issue(gh.labeled(ts.LABEL))
    sent = digests(gh.comments(home["number"])) if home else []
    waits = [i for i in gh.waiting(WAIT_AYATO)
             if not home or i["number"] != home["number"]]
    items = [item(i, gh.comments(i["number"]), sent, today) for i in waits]
    why = why_send(items, sent, today)
    if why and now.astimezone(JST).hour < DIGEST_FROM_JST:
        why = ""
        logger.info("%d時より前なので、まだ出しません", DIGEST_FROM_JST)
    got = {"waiting": len(items), "new": sum(i["new"] for i in items),
           "why": why, "sent": False}
    if why and apply:
        if not home:
            home = gh.create(ts.TITLE, ts.MARK + "\n", ts.LABEL)
        elif home.get("state") != "open":
            gh.patch(home["number"], {"state": "open"})
        gh.comment(home["number"], digest_body(items, today))
        got["sent"] = True
    return got


def _gh():
    import ticket_stock as ts

    class Gh(ts.Gh):
        """棚卸しの口に、関所が使うぶんだけ足す。"""

        def issue(self, n):
            return self._call("GET", f"/repos/{self.repo}/issues/{n}")

        def add_label(self, n, name):
            self._call("POST", f"/repos/{self.repo}/issues/{n}/labels", {"labels": [name]})

        def drop_label(self, n, name):
            try:
                self._call("DELETE", f"/repos/{self.repo}/issues/{n}/labels/"
                                     f"{urllib.parse.quote(name)}")
            except urllib.error.HTTPError as e:
                if e.code != 404:  # もう外れている
                    raise

        def waiting(self, label):
            # 閉じた PR は開き直せないので、札が在るあいだは待っているものに数える
            merged = [i for i in self.labeled(label)
                      if i.get("pull_request") and i.get("state") == "closed"]
            return [i for i in self.open_issues() + merged if wait_of(i.get("labels")) == label]

        def since(self, at):
            out = []
            for page in range(1, 41):
                got = self._call("GET", f"/repos/{self.repo}/issues/comments"
                                        f"?since={at:%Y-%m-%dT%H:%M:%SZ}&per_page=100&page={page}")
                out += got
                if len(got) < 100:
                    break
            return out

    repo = os.getenv("GITHUB_REPOSITORY", "Ayato-kosaka/live-streaming")
    return Gh(repo, os.getenv("GITHUB_TOKEN") or os.getenv("GH_TOKEN") or "")


def _summary(line: str) -> None:
    logger.info(line)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(line + "\n")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=("call", "digest", "hours"))
    ap.add_argument("--apply", action="store_true", help="digest を本当に出す")
    a = ap.parse_args()
    now = datetime.now(timezone.utc)
    try:
        gh = _gh()
        if a.what == "call":
            num = os.environ["ISSUE"]
            if not re.fullmatch(r"[0-9]{1,7}", num):
                raise ValueError("issue は番号だけ")
            v = run_call(gh, int(num), os.getenv("KIND", ""), os.getenv("NOW", ""),
                         os.getenv("DUE", ""), os.environ["TEXT"],
                         now.astimezone(JST).date())
            _summary(f"#{num}: " + {RING: "すぐ呼びました", QUEUE: "1日1通に載せます",
                                    QUIET: "鳴らさずに書きました"}[v])
        elif a.what == "digest":
            g = run_digest(gh, now, a.apply)
            _summary(f"待っているもの {g['waiting']}件（新しいもの {g['new']}件）: "
                     + ("出しました" if g["sent"] else "出しません")
                     + f"（{g['why'] or '出す理由が無い'}）")
        else:
            start = now - timedelta(days=28)
            at = [_at(c["created_at"]) for c in gh.since(start) if _is_answer(c)]
            hours = Counter(t.astimezone(JST).hour for t in at if t >= start)
            _summary(f"返事 {sum(hours.values())}本（日本時間）: " + " ".join(
                f"{h}時={hours[h]}" for h in range(24) if hours[h]))
    except urllib.error.HTTPError as e:
        logger.error("GitHub に断られました（HTTP %s）", e.code)
        return 1
    except (urllib.error.URLError, OSError, KeyError, ValueError) as e:
        logger.error("済ませられませんでした: %s", str(e)[:200])
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
