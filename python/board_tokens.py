#!/usr/bin/env python3
"""**決裁で承認された案件ごとに、トークンの見込みと実績を控え、見込みの1.5倍で止める。**（`docs/spec/management.md` MG-6・決定の記録 0140）

    python3 python/board_tokens.py check F2 F3       # 配る前に。0=配ってよい / 3=1.5倍を越えた（配らず、報告する） / 2=番号が台帳に無い
    python3 python/board_tokens.py collect           # この作業箱の会話の記録から実績を拾い、台帳に書く（区切りごと・issue を閉じる前）
    python3 python/board_tokens.py collect --who     # 書かずに、どの担当をどの案件に数えたかを出す
    python3 python/board_tokens.py report --top 5    # 月の決裁資料に載せる表（Markdown）。--all で全部
    python3 python/board_tokens.py done F2           # 案件が終わった
    python3 python/board_tokens.py raise F2 --to 25 --where "<承認のコメントの URL か、チャット 2026-12-26>"   # 見込みを決め直してもらった
    python3 python/board_tokens.py add P3-01 --budget 15   # 決裁なしで進める小さな改善（MG-13。1件20万・月の合計100万まで）

台帳は `.claude/skills/board-review/tokens.json`。**公開の場所なので、番号と数だけを置く。** 案件の名前・中身・金額は書かない
（何の案件かは、親の issue の表と非公開の決裁資料が持つ）。手で直さず、上のコマンドで書く。

## 実績の数えかた

- 会話の記録（`~/.claude/projects/<作業場所>/<セッション>/subagents/**/agent-*.jsonl`）を読む。Agent で立てた担当も、
  ワークフローの担当も入る。**担当の説明の字に案件番号を入れておけば、あとは手で書かなくてよい**（「作る F2」「点検 S4」）。
  説明に無ければ、依頼文の頭の「ID: F2」「案件: F2・F3」を読む
- 1人の数は、文脈がいちばん大きくなったところの入力＋出力（Claude Code が終わりに出す「N tokens」と同じ物差し。見込みもこれで立てている）。
  途中で文脈が畳まれた担当は、畳まれる前も足す
- 1人が2つ以上の案件を持ったら、見込みの比で分ける。まとめて呼ぶ名前（`F23` = F2 と F3）は台帳の `groups` に置く
- **まとめ役（セッション本体）の分は入らない。** どの案件に使ったかを、記録から分けられないため。同じ理由で、番号の無い担当は「番号なし」に出す
- 作業箱が替わると記録は消える。だから台帳にはセッションごとに数を持ち、`collect` は同じセッションの数だけを置き換える
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LEDGER = ROOT / ".claude/skills/board-review/tokens.json"
sys.path.insert(0, str(ROOT / "tools/shorts/cost"))
import tally  # noqa: E402  会話の記録の読みかた（同じ呼び出しを1つにまとめる）は、ショートの費用の道具と同じ

STOP, WARN = 1.5, 1.0
P3_ONE, P3_MONTH = 20, 100   # MG-13（万トークン）
CASE = re.compile(r"^(?:R\d+-\d{2}|P3-\d{2}|[A-Z]\d{1,2})$")
WORD = re.compile(r"(?<![A-Za-z0-9-])(?:R\d+-\d{2}|P3-\d{2}|[A-Z][A-Z0-9]{1,11})(?![A-Za-z0-9-])")
WHERE = re.compile(r"https://github\.com/\S+|チャット \d{4}-\d{2}-\d{2}")   # 決めてもらった場所。中身の字は書かせない
HEAD = re.compile(r"(?:\bID|案件)\s*[:：]\s*([^\n。（）()]{1,80})")


def load(path: Path | None = None) -> dict:
    d = json.loads((path or LEDGER).read_text(encoding="utf-8"))
    for i, c in d["cases"].items():
        if not CASE.match(i) or not isinstance(c["budget"], (int, float)) or c["budget"] <= 0:
            raise ValueError(f"台帳の {i} の形が違う")
        if set(c) - {"budget", "at", "done", "used", "raised"}:
            raise ValueError(f"台帳の {i} に、置いてよい欄（番号・見込み・実績・状態）の外の字が在る: {sorted(set(c))}")
        if any(not WHERE.fullmatch(r["where"]) for r in c.get("raised", [])):
            raise ValueError(f"台帳の {i} の raised に、場所（URL か「チャット 日付」）の外の字が在る")
    return d


def save(d: dict, path: Path | None = None) -> None:
    """1案件1行（並べて動く枝がぶつかりにくい）。"""
    rows = ",\n".join(f"  {json.dumps(i)}: {json.dumps(c, ensure_ascii=False)}" for i, c in sorted(d["cases"].items(), key=order))
    (path or LEDGER).write_text(f'{{"groups": {json.dumps(d["groups"], ensure_ascii=False)},\n "cases": {{\n{rows}\n}}}}\n', encoding="utf-8")


def order(kv) -> tuple:
    m = re.match(r"([A-Z]+)(\d*)-?(\d*)", kv[0])
    return m.group(1), int(m.group(2) or 0), int(m.group(3) or 0)


def used(c: dict) -> float:
    """実績（万トークン）。"""
    return sum((c.get("used") or {}).values())


# ---------- 記録から拾う ----------

def ids_in(text: str, d: dict) -> list:
    """字の中の、台帳に在る案件番号（まとめて呼ぶ名前は開く）。"""
    out = []
    for w in WORD.findall(text or ""):
        out += d["groups"].get(w) or ([w] if w in d["cases"] else [])
    return list(dict.fromkeys(out))


def first_prompt(path: Path) -> str:
    """担当が最初に受けた頼み（依頼文）。途中で差し込まれた背景の字は読まない。"""
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            if '"type":"user"' not in line:
                continue
            try:
                x = json.loads(line)
            except ValueError:
                continue
            c = (x.get("message") or {}).get("content") if x.get("type") == "user" else None
            if c:
                return c if isinstance(c, str) else "\n".join(b.get("text") or "" for b in c if isinstance(b, dict))
    return ""


def cases_of(path: Path, d: dict) -> tuple:
    """（説明の字, 案件番号の並び）。説明の字 → 依頼文の「ID:」「案件:」の順に見る。"""
    desc = ""
    try:
        desc = json.loads(path.with_name(path.stem + ".meta.json").read_text(encoding="utf-8")).get("description") or ""
    except (OSError, ValueError):
        pass
    ids = ids_in(desc, d)
    if not ids:
        ids = ids_in(" ".join(HEAD.findall(first_prompt(path))), d)
    return desc, ids


def tokens(path: Path) -> int:
    """その担当の表示のトークン。文脈が半分より小さくなったら畳まれたとみなし、畳まれる前の山も足す。"""
    calls = tally.read_calls(path)[0]
    a, b = tally.FALLBACK
    total = peak = 0
    for c in calls:
        n = c.prompt + round(a * c.sig + b * c.vis)
        if peak and c.prompt and n < peak / 2:
            total += peak
            peak = 0
        peak = max(peak, n)
    return total + peak


def scan(d: dict, projects: Path | None = None) -> tuple:
    """（{案件: {セッション: 万トークン}}, 担当の行）。"""
    got: dict = defaultdict(lambda: defaultdict(float))
    rows = []
    for p in sorted((projects or tally.PROJECTS).glob("*/*/subagents/**/agent-*.jsonl")):
        sid = p.parts[len(p.parts) - 1 - p.parts[::-1].index("subagents") - 1][:8]
        desc, ids = cases_of(p, d)
        n = tokens(p)
        if not n:
            continue
        rows.append((desc or p.stem, ids, n))
        whole = sum(d["cases"][i]["budget"] for i in ids)
        for i in ids:
            got[i][sid] += n * d["cases"][i]["budget"] / whole / 1e4
    return {i: {s: round(v, 1) for s, v in m.items()} for i, m in got.items()}, rows


def merge(d: dict, live: dict) -> list:
    """記録の数を台帳に重ねる。同じセッションは大きいほうを採る（記録が途中から消えても減らさない）。変わった案件を返す。"""
    changed = []
    for i, m in live.items():
        u = d["cases"][i].setdefault("used", {})
        for s, v in m.items():
            if v > u.get(s, 0):
                u[s] = v
                changed.append(i)
    return list(dict.fromkeys(changed))


# ---------- 見る ----------

def state(c: dict) -> str:
    r = used(c) / c["budget"]
    if c.get("done"):
        return "完了"
    if r >= STOP:
        return "止める（1.5倍）"
    if r >= WARN:
        return "見込みを越えた"
    return "進行中" if used(c) else "着手前"


def verdict(d: dict, ids: list) -> tuple:
    """（終了コード, 言う行）。"""
    rc, out = 0, []
    for i in ids:
        c = d["cases"].get(i)
        if c is None:
            rc = rc or 2
            out.append(f"!! {i} は台帳に無い。承認された案件なら見込みを足す: python3 python/board_tokens.py add {i} --budget <万>")
            continue
        r = used(c) / c["budget"]
        line = f"{i}: 見込み {c['budget']:g}万・実績 {used(c):.1f}万（{r:.0%}）"
        if r >= STOP:
            rc = 3
            out.append(f"!! {line}。1.5倍を越えた。新しく配らず、できた所・残り・あといくら要るかを issue と決裁資料に書いて、"
                       "決め直してもらう（MG-6）。決まったら raise")
        elif r >= WARN:
            out.append(f"△ {line}。見込みを越えた。あと {c['budget'] * STOP - used(c):.1f}万で止まる")
        else:
            out.append(f"○ {line}")
    return rc, out


def table(d: dict, top: int | None) -> str:
    cs = d["cases"]
    rows = sorted(cs.items(), key=lambda kv: -used(kv[1])) if top else sorted(cs.items(), key=order)
    out = ["| 案件 | 見込み（万） | 実績（万） | 比 | 状態 |", "| --- | ---: | ---: | ---: | --- |"]
    for i, c in rows[:top]:
        out.append(f"| {i} | {c['budget']:g} | {used(c):.1f} | {used(c) / c['budget']:.0%} | {state(c)} |" if used(c)
                   else f"| {i} | {c['budget']:g} | — | — | {state(c)} |")
    began = [c for c in cs.values() if used(c) or c.get("done")]
    both = [c for c in began if used(c)]
    out.append("")
    out.append(f"見込みの合計 {sum(c['budget'] for c in cs.values()):g}万・実績の合計 {sum(used(c) for c in cs.values()):.1f}万。"
               f"始めた案件 {len(began)}件のうち、実績もあるもの {len(both)}件。まとめ役の分は入らない")
    return "\n".join(out)


def hook(stdin: str, ledger: Path | None = None, projects: Path | None = None) -> tuple:
    """Claude Code の PreToolUse（Agent・Workflow）から呼ぶ形。止めるのは、越えた案件の番号が説明か依頼に在るときだけ。
    読めないものは止めない（台帳や記録の都合で、ほかの仕事を止めない）。"""
    try:
        x = json.loads(stdin).get("tool_input") or {}
        d = load(ledger)
        ids = ids_in(str(x.get("description") or ""), d) or ids_in(" ".join(HEAD.findall(str(x.get("prompt") or ""))), d)
        ids = ids or ids_in(" ".join(re.findall(r"\bid\s*:\s*'([^']{1,20})'", str(x.get("script") or ""))), d)
        if not ids:
            return 0, ""
        merge(d, scan(d, projects)[0])
        rc, out = verdict(d, ids)
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return 0, ""
    return (2, "\n".join(o for o in out if o.startswith("!!"))) if rc == 3 else (0, "")


def today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="案件ごとのトークンの見込みと実績")
    ap.add_argument("--ledger", type=Path, help=argparse.SUPPRESS)      # 見張りが使い捨てを渡す
    ap.add_argument("--projects", type=Path, help=argparse.SUPPRESS)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("check").add_argument("ids", nargs="+")
    sub.add_parser("collect").add_argument("--who", action="store_true")
    r = sub.add_parser("report")
    r.add_argument("--top", type=int)
    r.add_argument("--all", action="store_true")
    sub.add_parser("done").add_argument("id")
    a_ = sub.add_parser("add")
    a_.add_argument("id")
    a_.add_argument("--budget", type=float, required=True, help="万トークン")
    ra = sub.add_parser("raise")
    ra.add_argument("id")
    ra.add_argument("--to", type=float, required=True, help="万トークン")
    ra.add_argument("--where", required=True, help="決めてもらった場所")
    sub.add_parser("hook")
    a = ap.parse_args(argv)
    if a.cmd == "hook":
        rc, msg = hook(sys.stdin.read(), a.ledger, a.projects)
        if msg:
            print(msg, file=sys.stderr)
        return rc
    d = load(a.ledger)
    if a.cmd in ("check", "collect", "report"):
        live, rows = scan(d, a.projects)
        changed = merge(d, live)
    if a.cmd == "check":
        ids = [x for i in a.ids for x in d["groups"].get(i, [i])]
        rc, out = verdict(d, ids)
        print("\n".join(out))
        return rc
    if a.cmd == "report":
        print(table(d, None if a.all else a.top))
        return 0
    if a.cmd == "collect":
        if a.who:
            for desc, ids, n in rows:
                print(f"{n / 1e4:6.1f}万  {'・'.join(ids) or '番号なし'}  {desc}")
            return 0
        save(d, a.ledger)
        none = [n for _, ids, n in rows if not ids]
        print(f"○ 担当 {len(rows)}人を読み、{len(changed)}件の実績を書いた。番号なし {len(none)}人・{sum(none) / 1e4:.1f}万（--who で名前が出る）")
        over = [i for i, c in d["cases"].items() if used(c) / c["budget"] >= STOP and not c.get("done")]
        if over:
            print("\n".join(verdict(d, over)[1]))
        return 3 if over else 0
    if a.cmd == "add":
        if not CASE.match(a.id) or a.id in d["cases"] or a.budget <= 0:
            print(f"!! {a.id} は足せない（番号の形が違うか、もう在る）")
            return 2
        if a.id.startswith("P3-"):
            month = sum(c["budget"] for i, c in d["cases"].items() if i.startswith("P3-") and c["at"][:7] == today()[:7])
            if a.budget > P3_ONE or month + a.budget > P3_MONTH:
                print(f"!! 決裁なしで進めてよい枠（1件{P3_ONE}万・月{P3_MONTH}万。今月は{month:g}万）を越える。決裁資料に載せる（MG-13）")
                return 1
        d["cases"][a.id] = {"budget": a.budget, "at": today()}
    else:
        c = d["cases"].get(a.id)
        if c is None:
            print(f"!! {a.id} は台帳に無い")
            return 2
        if a.cmd == "done":
            c["done"] = today()
        elif a.to <= 0 or not WHERE.fullmatch(a.where):
            print("!! --to は 0 より大きい数、--where は承認のコメントの URL か「チャット 2026-12-26」の形だけ（公開の台帳なので、中身の字は書かない）")
            return 2
        else:
            c.setdefault("raised", []).append({"from": c["budget"], "at": today(), "where": a.where})
            c["budget"] = a.to
    save(d, a.ledger)
    print(f"○ {a.id}: 見込み {d['cases'][a.id]['budget']:g}万・{state(d['cases'][a.id])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
