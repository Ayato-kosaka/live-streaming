#!/usr/bin/env python3
"""**作り方を変えたら、見本1つによいと言われるまで、2つ目を作らせない。**（`docs/spec/management.md` MG-10・決定の記録 0140）

    python3 tools/sample_gate/sample_gate.py status                      # いまの作り方と、返事を待っている見本
    python3 tools/sample_gate/sample_gate.py check shorts <回>            # この回を作ってよいか（0=よい / 1=止める）
    # 作り方を変えるとき（紙や台本を直すのと同じコミットに入れる）
    python3 tools/sample_gate/sample_gate.py change shorts --id <英数字の名前> --what "<何を変えたか>" --sample <見本にする回>
    python3 tools/sample_gate/sample_gate.py change alert  --id feb2027 --what "2月の季節" --sample t5
    # あやとが見本によいと言ったとき（ふだんの言葉のまま。書式は無い）
    python3 tools/sample_gate/sample_gate.py approve shorts --said "<あやとの言葉の原文の一部>"
    python3 tools/sample_gate/sample_gate.py approve shorts --where <あやとのコメントの URL>
    # 見本を別のものに替える（1つ目がだめで、別の回で作り直すとき）
    python3 tools/sample_gate/sample_gate.py sample shorts --to <回> --why "<訳>"
    # 紙は大きく書き直したが、作り方は変えていないとき（並べ替え・字の整理）
    python3 tools/sample_gate/sample_gate.py same shorts --why "<訳>"

## なぜ在るか

2026-12-21〜25 に、見本を見せる前に量産して作り直しになったことが2回あった（1月の貯金箱と演出7段 #433・ショート10本 #434）。
「まず1本」は決まりに在ったが、文章だけでは止まらなかった。

## 止めるもの・止めないもの

- **作り方が変わっていない日は素通り。** 毎日のショートは、何も打たずに今までどおり作れる
- 返事を待っているあいだも、**見本そのものは何度でも作り直せる**。前の作り方で作る回は `--method <前の作り方の名前>` で作れる
- 止めるのは、返事の無い作り方で作る2つ目だけ。止めるのはこちらの手で、あやとに何かを頼む文は1つも出さない
- **承認の字の中身は読まない。** 会話の記録や issue で原文を確かめられれば印を付け、確かめられなければ、どこで言われたかを残して通す。
  2026-10 に、書式の合わない返事を数えない関所で何度も書き直しを頼んだ（#283）。同じ物を作らない

## どうやって「変わった」と分かるか

- ショート: `change` で名乗る。名乗り忘れは、作り方の紙（`PAPERS`）のどれかが、よいと言われたときから**半分より多く**入れ替わったら止めて聞く
  （2026-12 の実測: 作り直しの日は作文者の紙が 88%、ほかの日は指摘を足しても最大 45%）
- 前の作り方を名指した回（`--method`）も、紙から1枚を作る段（`brief.py`）では紙を比べる。紙がもう新しい作り方に書き換わっていたら、
  名前だけ前で中身は新しい2つ目になるので止め、前の紙を戻した置き場の作り方を出す。出来た指示書を書き出す段（`remote.py`）では比べない
- 投げ銭アラート: 季節（テーマの id）が作り方の名前。台帳に無い季節は、名乗らなくても止まる

どこで呼ばれるか: `tools/shorts/script/brief.py`（writer・edit）・`tools/shorts/render/remote.py up`・
`tools/alert-theme/fx_ci/run.py plan`（Actions の alert_fx_render.yml）。台帳は隣の `methods.json`（手で直さず、上のコマンドで書く）。
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import zlib
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LEDGER = HERE / "methods.json"
ME = "python3 tools/sample_gate/sample_gate.py"
REFS = ".claude/skills/viral-shorts-creator/references/"
LINES = {"shorts": "ショート", "alert": "投げ銭アラート"}
UNIT = {"shorts": "回", "alert": "段"}
# 作り方を持つ紙。帳面（ayato_feedback.md）は毎日のように増えるので数えない
PAPERS = {"shorts": tuple(f"{REFS}{n}.md" for n in ("writer_sheet", "writer_prompt", "script_writing", "planning", "production", "editor_prompt"))}
DRIFT = 0.5
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$")


class Broken(Exception):
    """台帳が読めない・形が違う。"""


def load(path: Path | None = None) -> dict:
    p = path or LEDGER
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
        for m in d["methods"]:
            if m["line"] not in LINES or not ID.match(m["id"]) or not isinstance(m["sample"], list) or "approval" not in m:
                raise ValueError(f"行の形が違う: {str(m)[:80]}")
    except (OSError, ValueError, KeyError, TypeError) as e:
        raise Broken(f"見本の台帳 {p} が読めない（{e}）。直近のマージで壊れていないかを見る") from e
    return d


def save(d: dict, path: Path | None = None) -> None:
    rows = ",\n".join("  " + json.dumps(m, ensure_ascii=False) for m in d["methods"])
    (path or LEDGER).write_text('{"methods": [\n' + rows + "\n]}\n", encoding="utf-8")


def of(d: dict, line: str) -> list:
    return [m for m in d["methods"] if m["line"] == line]


def find(d: dict, line: str, mid: str | None) -> dict | None:
    """名前の作り方。名前が無ければ、いまの作り方（いちばん後ろの行）。"""
    rows = of(d, line)
    if mid is None:
        return rows[-1] if rows else None
    return next((m for m in rows if m["id"] == mid), None)


# ---------- 紙の入れ替わり ----------

def prints(text: str) -> list:
    return [f"{zlib.crc32(s.encode()):08x}" for s in (ln.strip() for ln in text.splitlines()) if s]


def snapshot(line: str, root: Path = ROOT) -> dict:
    out = {}
    for rel in PAPERS.get(line, ()):
        p = root / rel
        out[rel] = " ".join(prints(p.read_text(encoding="utf-8"))) if p.exists() else ""
    return out


def drift(m: dict, root: Path = ROOT, now: dict | None = None) -> list:
    """[(紙, 入れ替わった割合)]。前の行がどれだけ消えたか・いまの行のどれだけが新しいかの、大きいほう。"""
    out = []
    now = snapshot(m["line"], root) if now is None else now
    for rel, old in (m.get("papers") or {}).items():
        a, b = Counter(old.split()), Counter(now.get(rel, "").split())
        if not a:
            continue
        gone = sum((a - b).values()) / sum(a.values())
        new = sum((b - a).values()) / sum(b.values()) if b else 1.0
        out.append((rel, max(gone, new)))
    return out


def commit_of(m: dict, root: Path = ROOT) -> str | None:
    """紙がまだその作り方だった、いちばん新しいコミット（短い名前）。"""
    rels = list(m.get("papers") or {})

    def git(*a) -> str:
        return subprocess.run(["git", "-C", str(root), *a], capture_output=True, text=True, timeout=60, check=False).stdout
    for sha in git("log", "--format=%h", "-30", "--", *rels).split():
        now = {r: " ".join(prints(git("show", f"{sha}:{r}"))) for r in rels}
        if all(x <= DRIFT for _, x in drift(m, now=now)):
            return sha
    return None


# ---------- 関所 ----------

def split(line: str, items: list, method: str | None = None, ledger: Path | None = None, root: Path = ROOT,
          papers: bool = False) -> tuple:
    """（作ってよいもの, 止める訳の行）。訳が空なら全部よい。papers は、いまの紙からこれから作る段（brief.py）で真にする。"""
    items = list(dict.fromkeys(items))
    name, unit = LINES[line], UNIT[line]
    try:
        d = load(ledger)
    except Broken as e:
        return [], [str(e)]
    m = find(d, line, method)
    if m is None:
        was = "・".join(x["id"] for x in of(d, line) if x["approval"]) or "無し"
        return [], [f"{name}の作り方「{method}」は、まだ見本を見せていない（よいと言われた作り方: {was}）。"
                    f"まず見本1つを決める: {ME} change {line} --id {method} --what \"<何が新しいか>\" --sample <見本にする{unit}>"]
    if m["approval"]:
        before = find(d, line, None) is not m      # 前の作り方を名指した
        if before and not papers:
            return items, []
        big = [(r, x) for r, x in drift(m, root) if x > DRIFT]
        if not big:
            return items, []
        what = "・".join(f"{Path(r).name} {x:.0%}" for r, x in big)
        if before:
            sha = commit_of(m, root) or "<前の紙が在るコミット>"
            return [], [f"いまの紙は、もう「{m['id']}」のものではない（{what}）。このまま作ると、名前だけ前で中身は新しい2つ目になる。"
                        "前の紙に戻した置き場を作って、そこで同じコマンドを打つ:\n"
                        "   git worktree add --detach <スクラッチパッド>/before HEAD && "
                        f"git -C <スクラッチパッド>/before checkout {sha} -- {' '.join(m['papers'])}"]
        return [], [f"{name}の作り方の紙が、よいと言われたときから半分より多く入れ替わっている（{what}）。どちらかを1回打つ:\n"
                    f"   作り方を変えた → {ME} change {line} --id <名前> --what \"<何を変えたか>\" --sample <見本にする{unit}>\n"
                    f"   字の整理だけ → {ME} same {line} --why \"<訳>\""]
    ok = [i for i in items if i in m["sample"]]
    ng = [i for i in items if i not in m["sample"]]
    if not ng:
        return ok, []
    old = [x["id"] for x in of(d, line) if x["approval"]]
    msg = (f"{name}の作り方「{m['id']}」（{m['what']}）は、見本（{'・'.join(m['sample'])}）への返事を待っている。"
           f"返事の前に2つ目は作らない（MG-10）。止めたもの: {'・'.join(ng)}\n"
           f"   もうよいと言われている → {ME} approve {line} --said \"<あやとの言葉の原文の一部>\"\n"
           f"   別の{unit}を見本にする → {ME} sample {line} --to <{unit}> --why \"<訳>\"")
    if old and line == "shorts":
        msg += f"\n   前の作り方で作る{unit} → 同じコマンドに --method {old[-1]} を付ける"
    return ok, [msg]


def stops(line: str, items: list, method: str | None = None, ledger: Path | None = None, root: Path = ROOT,
          papers: bool = False) -> list:
    """道具から呼ぶ形。止める訳の行（空なら通してよい）。"""
    return split(line, items, method, ledger, root, papers)[1]


# ---------- 承認 ----------

def heard(said: str | None, where: str | None) -> tuple:
    """（承認の記録, 止める訳）。原文を確かめられれば checked、確かめられなくても、どこで言われたかが在れば通す。"""
    sys.path.insert(0, str(ROOT / "tools/shorts/post"))
    import preflight  # noqa: E402
    said, where = (said or "").strip(), (where or "").strip()
    why = "言葉も場所も無い"
    if preflight.COMMENT.fullmatch(where):
        cid, why = preflight.approval(where)
        if not why:
            return {"where": where, "said": said, "checked": True}, None
    elif said:
        rec, why = preflight.approval_chat(None, None, said)
        if not why:
            return {"where": f"チャット {rec['at']}", "said": said, "checked": True}, None
    if said and where:
        return {"where": where, "said": said, "checked": False}, None
    return None, (f"{why}\n   原文を機械で確かめられないとき（前の作業箱での会話・書き置きなど）は、--said と --where の両方を付ければ通る"
                  "（--where は「チャット 2026-12-26」のように書く）。あやとに言い直してもらわない")


def today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def names(s: str) -> list:
    return [x for x in re.split(r"[,\s]+", s or "") if x]


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="作り方を変えたら、見本1つの承認まで2つ目を作らせない")
    ap.add_argument("--ledger", type=Path, help=argparse.SUPPRESS)   # 見張りが使い捨ての台帳を渡す
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status")

    def cmd(name, **kw):
        p = sub.add_parser(name, **kw)
        p.add_argument("line", choices=list(LINES), help="shorts=ショート / alert=投げ銭アラート")
        return p
    c = cmd("check")
    c.add_argument("items", nargs="+")
    c.add_argument("--method")
    ch = cmd("change")
    ch.add_argument("--id", required=True)
    ch.add_argument("--what", required=True)
    ch.add_argument("--sample", required=True, help="見本にするもの1つ（1つの回に呼び名が2つ在るときだけ、カンマで2つまで）")
    ok = cmd("approve", help="完成した見本への「よい」を写す。原稿だけへの「よい」では、まだ打たない")
    ok.add_argument("--id", help="既定は、いまの作り方")
    ok.add_argument("--said", help="あやとの言葉の原文の一部")
    ok.add_argument("--where", help="あやとのコメントの URL か、「チャット 2026-12-26」のような場所")
    s = cmd("sample")
    s.add_argument("--to", required=True)
    s.add_argument("--why", required=True)
    same = cmd("same")
    same.add_argument("--why", required=True)
    a = ap.parse_args(argv)
    try:
        d = load(a.ledger)
    except Broken as e:
        print(f"!! {e}")
        return 2
    if a.cmd == "status":
        for line, name in LINES.items():
            m = find(d, line, None)
            st = "よいと言われている" if m["approval"] else f"見本（{'・'.join(m['sample'])}）の返事待ち"
            print(f"{name}: {m['id']}（{m['what']}・{m['at']}〜）— {st}")
        return 0
    if a.cmd == "check":
        why = stops(a.line, a.items, a.method, a.ledger)
        print("!! " + "\n!! ".join(why) if why else f"○ 作ってよい: {'・'.join(a.items)}")
        return 1 if why else 0
    got = names(getattr(a, "sample", None) or getattr(a, "to", None))
    if a.cmd in ("change", "sample") and not 1 <= len(got) <= 2:
        print("!! 見本は1つ（1つの回に呼び名が2つ在るときだけ、カンマで2つまで）")
        return 2
    m = find(d, a.line, getattr(a, "id", None))
    if a.cmd == "change":
        if not ID.match(a.id):
            print("!! --id は英数字とハイフンで（40字まで）")
            return 2
        if m:
            print(f"!! 「{a.id}」はもう台帳に在る。見本を替えるなら sample、もう一度変えたなら別の名前で")
            return 2
        cur = find(d, a.line, None)
        if cur and not cur["approval"]:
            print(f"   前の「{cur['id']}」は返事の無いまま、新しい作り方に置き換わる")
        d["methods"].append({"line": a.line, "id": a.id, "at": today(), "what": a.what, "sample": got, "approval": None})
        done = f"{LINES[a.line]}の作り方を「{a.id}」に替えた。見本は {a.sample}。返事が来るまで、ほかは作れない"
    elif m is None:
        print(f"!! {LINES[a.line]}に、その作り方が無い")
        return 2
    elif a.cmd == "approve":
        rec, why = heard(a.said, a.where)
        if why:
            print(f"!! {why}")
            return 1
        m["approval"] = {**rec, "at": today()}
        m["papers"] = snapshot(a.line)
        done = f"「{m['id']}」の見本によいと言われた、と控えた（{rec['where']}{'' if rec['checked'] else '・原文は機械で確かめていない'}）。本数を増やしてよい"
    elif a.cmd == "sample":
        if m["approval"]:
            print(f"!! 「{m['id']}」はもうよいと言われている。見本は要らない")
            return 2
        m.setdefault("samples_before", []).append({"sample": m["sample"], "why": a.why, "at": today()})
        m["sample"] = got
        done = f"見本を {a.to} に替えた"
    else:
        if not m["approval"]:
            print(f"!! 「{m['id']}」は見本の返事待ち。紙の整理は止まる訳にならない")
            return 2
        m.setdefault("same", []).append({"why": a.why, "at": today()})
        m["papers"] = snapshot(a.line)
        done = "作り方は変わっていない、と控えた（いまの紙を新しい基準にした）"
    save(d, a.ledger)
    print(f"○ {done}\n   台帳 tools/sample_gate/methods.json を、いまの作業と一緒にコミットする")
    return 0


if __name__ == "__main__":
    sys.exit(main())
