#!/usr/bin/env python3
"""**見せる前の読み手2人の返事を並べ、受け取った話が、書く前に決めた話とずれていないかを見る。**（CW-4・決定の記録 0147）

    python3 tools/shorts/script/readers.py <script.txt> --core "<何の話か（CW-2 の1文）>" --tone 良い --out <scratch>/readers
    python3 tools/shorts/script/readers.py <script.txt> --core "…" --tone 良い --reply <返事1> <返事2>     # もう届いた返事を並べるだけ

`brief.py reader` の1枚（題と原稿の行だけ）を、別々の2人に `claude -p` で渡し（空の置き場・道具なし。リポジトリも前の返事も見えない）、
2人の返事を並べる。Agent では頼まない（起こしただけで手引きを7万トークンほど読み、記録も見えてしまう。`critic.py` の頭）。

終了コード 0=見せてよい / 1=ずれている・離れた（書き直すか、話を替える） / 2=返事が決まりの形でない・届かない・2人の返事が同じファイル。

- どちらか1人でも、良い・悪いの**向き**が `--tone` と違う、または途中で**離れた**ら ✕
- **受け取った話**が同じかは、字では決められない。`--core` と2人の1文を並べて出すので、人が読む。作り手が弁護しない
- 2人とも「つまずき」に挙げた行は ✕、1人だけなら △。2人とも「面白い」に1行も挙げなければ △（一行の面白さ。帳面 F-128）
- 出た表は、plan.md の「レビューの記録」に貼る

次の段を止める関所にはしない（手続きを増やさない。経営の決まり V-13）。止まるのは、こちらが書き直すかどうかだけ。
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import lint as lint_mod  # noqa: E402

KEYS = ("話", "向き", "離れた", "つまずき", "面白い")
TONES = ("良い", "悪い", "分からない")
NONE = re.compile(r"^(なし|無し|ない|無い)[。.]?$")


def parse(text: str) -> dict:
    """返事の5行 → {欄: 字}。欄が欠ける・向きが3つのどれでもないなら ValueError。"""
    got = {}
    for ln in text.splitlines():
        k, bar, v = ln.strip().lstrip("・-* ").replace("|", "｜", 1).partition("｜")
        if bar and k.strip() in KEYS and k.strip() not in got:
            got[k.strip()] = v.strip()
    miss = [k for k in KEYS if not got.get(k)]
    if miss:
        raise ValueError(f"返事に無い欄: {'・'.join(miss)}")
    tone = next((t for t in TONES if got["向き"].startswith(t)), None)
    if tone is None:
        raise ValueError(f"向きが {'・'.join(TONES)} のどれでもない: {got['向き'][:20]}")
    return {**got, "向き": tone}


def rows(cell: str, n: int) -> list:
    """「3行目・7（訳）」→ [3, 7]。原稿に在る行だけ。「なし」は空。"""
    if NONE.match(cell):
        return []
    bare = re.sub(r"[（(][^）)]*[）)]", "", cell)
    return sorted({int(x) for x in re.findall(r"\d+", bare) if 1 <= int(x) <= n})


def judge(replies: list, n: int, tone: str) -> dict:
    fail, look = [], []
    for i, r in enumerate(replies, 1):
        if r["向き"] != tone:
            fail.append(f"{i}人目の受け取った向きが「{r['向き']}」（伝えたいのは「{tone}」）")
        if not NONE.match(r["離れた"]):
            fail.append(f"{i}人目が途中で離れた: {r['離れた']}")
    a, b = (set(rows(r["つまずき"], n)) for r in replies)
    fail += [f"{i}行目で2人ともつまずいた" for i in sorted(a & b)]
    look += [f"{i}行目で1人がつまずいた" for i in sorted(a ^ b)]
    if not any(rows(r["面白い"], n) for r in replies):
        look.append("2人とも、面白い行を1つも挙げなかった（一行の面白さ。帳面 F-128）")
    return {"fail": fail, "look": look}


def table(replies: list, core: str, res: dict) -> str:
    out = [f"| | 伝えたい話 | 1人目 | 2人目 |", "| --- | --- | --- | --- |"]
    for k in KEYS:
        out.append(f"| {k} | {core if k == '話' else ''} | " + " | ".join(r[k].replace("|", "｜") for r in replies) + " |")
    out += [""] + [f"✕ {x}" for x in res["fail"]] + [f"△ {x}" for x in res["look"]]
    out.append("結果: " + ("書き直すか、話を替える" if res["fail"] else "受け取った話が「伝えたい話」と同じなら、見せてよい"))
    return "\n".join(out)


SYSTEM = "あなたは、ふだん短い動画を見る一般の視聴者です。渡された字だけを読み、頼まれた形で答えます。"


def ask(prompt: str, model: str, timeout: int = 240) -> tuple:
    """読み手1人。→ (返事, 使ったトークンの合計)。空の置き場で、道具も手引きも渡さずに回す。"""
    cmd = ["claude", "-p", "--system-prompt", SYSTEM, "--tools", "", "--strict-mcp-config", "--disable-slash-commands",
           "--no-session-persistence", "--output-format", "json"] + (["--model", model] if model else [])
    with tempfile.TemporaryDirectory(prefix="reader-") as empty:
        r = subprocess.run(cmd, input=prompt, capture_output=True, text=True, timeout=timeout, cwd=empty, check=False)
    try:
        d = json.loads(r.stdout)
    except ValueError as e:
        raise ValueError(f"読み手の返事が届かなかった: {(r.stdout + r.stderr)[-200:]}") from e
    if d.get("is_error") or not d.get("result"):
        raise ValueError(f"読み手の返事が届かなかった: {str(d.get('result'))[:200]}")
    u = d.get("usage") or {}
    return d["result"], sum(v for k, v in u.items() if k.endswith("tokens") and isinstance(v, int))


def replies_of(a) -> list:
    if a.reply:
        if Path(a.reply[0]).resolve() == Path(a.reply[1]).resolve():
            raise ValueError("2人の返事が同じファイル（別々の2人に渡す）")
        return [Path(p).read_text(encoding="utf-8") for p in a.reply]
    import brief
    prompt = brief.build_reader(Path(a.script), Path(a.spec) if a.spec else None)
    with ThreadPoolExecutor(2) as ex:
        got = list(ex.map(lambda _: ask(prompt, a.model), range(2)))
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for i, (text, tok) in enumerate(got, 1):
        (out / f"reader{i}.txt").write_text(text + "\n", encoding="utf-8")
        print(f"{i}人目: {tok:,}トークン")
    return [t for t, _ in got]


def main(argv: list | None = None) -> int:
    ap = argparse.ArgumentParser(description="見せる前の読み手2人の返事を並べる（CW-4）")
    ap.add_argument("script")
    ap.add_argument("--spec", help="spec.json（既定は原稿の隣）")
    ap.add_argument("--reply", nargs=2, help="もう届いた2人の返事（渡すと claude -p を回さない）")
    ap.add_argument("--out", help="返事を置く所（回すときは要る。リポジトリの外でも中でもよい）")
    ap.add_argument("--model", default="", help="読み手のモデル（既定は claude の既定）")
    ap.add_argument("--core", required=True, help="書く前に決めた「何の話か」の1文")
    ap.add_argument("--tone", required=True, choices=TONES[:2], help="起きたことを、良かったと伝えたいか、悪かったと伝えたいか")
    a = ap.parse_args(argv)
    if not (a.reply or a.out):
        ap.error("--out（返事を置く所）か --reply のどちらかが要る")
    try:
        replies = [parse(t) for t in replies_of(a)]
        lines, _, _ = lint_mod.read_script(Path(a.script))
    except (OSError, ValueError, subprocess.TimeoutExpired) as e:
        print(f"✕ {e}", file=sys.stderr)
        return 2
    res = judge(replies, len(lines), a.tone)
    print(table(replies, a.core, res))
    return 1 if res["fail"] else 0


if __name__ == "__main__":
    sys.exit(main())
