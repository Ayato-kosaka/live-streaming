"""毎週の共有リンクの写真と動画を、3回のコマンドで取り込む（回しかたは `/import-ayatojima-cards` の W章）。

    python3 python/card_week.py start  --batch <日>-album --link-file <リンク1行のファイル> --out <リポジトリの外>
    #   → <out>/jobs.md の行の数だけ担当を立て、行の「依頼文」の道だけを渡す
    python3 python/card_week.py finish --batch <日>-album --out <同じ>
    python3 python/card_week.py report --out <同じ>

start … 取り込み（`card_import_album.py`）→ 登録の見込み → **候補の数と合うときだけ**登録 → 目録 → 担当に渡す補助・一覧画・依頼文。
finish … 動画と写真の台帳に足す（`library.py`・`card_photos.py`）→ 検め → 直しが無ければ `footage.py take`。
report … 週の issue に貼る3行。

なぜ在るか: まとめ役の会話は1回の呼び出しごとに文脈を全部読み直すので、**呼び出しの回数と画面に出る字の量**が費用になる
（あやと 2027-01-02「来週からトークン節約できるような磨き上げ」）。手順書を読んで10以上のコマンドを手で繋ぐのをやめ、
Actions の待ちも道具の中で済ませる。画面は1回20行・1行200字まで。長いログは `<out>/log/`。

- 済んだ段は `<out>/state.json` に控える。**落ちたら同じコマンドを打ち直すと、続きから**
- **共有リンクはファイルにだけ在る。** 画面・ログ・state.json・Actions の入力・例外の文に出る字は、全部 `mask()` を通す
- 写真を見直す段は無い（あやと 2026-12-30、決定の記録 0157）
- 作業枝 `claude/card-import-inbox` は共有の clone に取らない（約3GB）。目録だけ gh api の contents で1つ取る

終わりの値: 0 済んだ ／ 1 途中で止まった（訳は最後の1行）／ 2 finish で担当の直しが要る ／ 3 枚数が合わないので登録していない
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FOOT = ROOT / "tools" / "shorts" / "footage"
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(FOOT))
import card_photos as P  # noqa: E402
import library as L  # noqa: E402

# 道具は通しの道で書く（同じ名前の footage.py が2つ在り、末尾だけだと `watch_census_selftest.py` がどちらか決められない）
LIB_PY, PHOTO_PY = "tools/shorts/footage/library.py", "tools/shorts/footage/card_photos.py"
TAKE_PY = "tools/shorts/footage/footage.py"
REPO = "Ayato-kosaka/live-streaming"
WORKFLOW = "card_import.yml"
INBOX = "claude/card-import-inbox"
BATCH = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
LINES, WIDTH = 20, 200          # 画面に出す上限（行・1行の字）
POLL, WAIT = 30, 5400           # Actions を見に行く間隔と、待つ上限（秒）
VIDEO_SHEET = 48                # 一覧画1枚の枠の数（card_import_actions.py の _to_footage）
UNREADABLE = "（読めない）"       # 目録の what がこれのものは、一覧画に枠が無い
MAX_SHEETS, MAX_ITEMS = 12, 120  # 担当1人の上限。**絵は担当の文脈に残り続ける**ので、一覧画は12枚まで
WHY = (("exactDup", "まったく同じ写真"), ("irrelevant", "画面・書類"), ("broken", "壊れ"), ("notImage", "画像でない"),
       ("outOfRange", "時刻なし・期間の外"), ("alreadyCard", "もうカードにある"), ("lowQuality", "質"), ("nearDup", "似た写真"))
COMMIT = "shorts/footage/library/ shorts/footage/index.json site/content/cardPhotos/"


class Stop(Exception):
    def __init__(self, msg: str, code: int = 1):
        super().__init__(msg)
        self.code = code


# ---------------------------------------------------------------- 外に出してよい字だけにする

_SECRET: list[str] = []  # 共有リンクそのものと、その中の鍵（start が読んだときに入れる）
_MASKS = (
    (re.compile(r"(?i)\b(?:https?://|(?:photos\.app\.goo\.gl|photos\.google\.com|[a-z0-9-]+\.googleusercontent\.com)/)\S*"), "〔URL〕"),
    (re.compile(r"\bAF1Qip[\w-]*"), "〔写真の鍵〕"),
    (re.compile(r"-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}"), "〔位置〕"),
    # 元のファイル名。こちらが付けた一覧画の名前（sheet_1.jpg・s001.jpg）だけは残す
    (re.compile(r"(?i)(?<![\w.-])(?!sheet_\d+\.jpg|s\d{3}\.jpg)[\w.()-]+\.(?:heic|heif|jpe?g|png|webp|mp4|mov|dng)\b"), "〔ファイル〕"),
)


def learn(link: str) -> None:
    """共有リンクの字を覚え、どの出口でも伏せる。"""
    parts = [s for s in re.split(r"[/?=&#\s]+", link) if len(s) >= 12 and "." not in s]
    _SECRET[:] = sorted({s for s in (link.strip(), *parts) if s}, key=len, reverse=True)


def mask(s: str) -> str:
    for x in _SECRET:
        s = s.replace(x, "〔リンク〕")
    for pat, to in _MASKS:
        s = pat.sub(to, s)
    return s


def masked(x):
    """控えに書く前に、字を全部伏せる（JSON にしてから伏せると、引用符まで消えることがある）。"""
    if isinstance(x, dict):
        return {k: masked(v) for k, v in x.items()}
    if isinstance(x, list):
        return [masked(v) for v in x]
    return mask(x) if isinstance(x, str) else x


class Screen:
    """画面。上限を超えた行は捨て、最後の1行（`last`）の席だけ残す。"""
    n = 0

    @classmethod
    def line(cls, s: str, last: bool = False) -> None:
        if cls.n < LINES - (0 if last else 1):
            cls.n += 1
            s = mask(" ".join(str(s).split()))
            print(s if len(s) <= WIDTH else s[: WIDTH - 1] + "…", flush=True)


say = Screen.line


class Parser(argparse.ArgumentParser):
    def error(self, message: str):  # 知らない引数は、そのまま出すとリンクが出る
        raise Stop(f"引数が違う: {message}")


# ---------------------------------------------------------------- 控えと、外へ出る口

class Week:
    def __init__(self, out: Path, batch: str | None):
        self.out = L.outside(str(out / "state.json")).parent  # リポジトリの中なら断る（一覧画に顔が写る）
        (self.out / "log").mkdir(parents=True, exist_ok=True)
        f = self.out / "state.json"
        self.s = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"batch": batch, "done": []}
        if batch and self.s["batch"] != batch:
            raise Stop(f"--out は別の回（{self.s['batch']}）のもの。回ごとに置き場を分ける")
        if not self.s["batch"]:
            raise Stop("--out に state.json が無い。先に start")
        self.batch = self.s["batch"]

    def save(self, **kw) -> None:
        self.s.update(kw)
        tmp = self.out / "state.json.tmp"
        tmp.write_text(json.dumps(masked(self.s), ensure_ascii=False) + "\n", encoding="utf-8")
        tmp.replace(self.out / "state.json")

    def done(self, step: str, **kw) -> None:
        self.save(done=[*self.s["done"], step], **kw)

    def step(self, name: str, fn) -> None:
        if name not in self.s["done"]:
            fn(self)

    def run(self, name: str, cmd: list[str], bad_ok: bool = False) -> tuple[int, str]:
        """道具を1つ回す。出た字は伏せてから `<out>/log/<name>.log` へ（途中で切れても、そこまでは残る）。"""
        got = []
        with (self.out / "log" / f"{name}.log").open("a", encoding="utf-8") as f:
            f.write(f"## {time.strftime('%F %T')}\n")
            rc = spawn(cmd, lambda s: (got.append(mask(s)), f.write(got[-1]), f.flush()))
        text = "".join(got)
        if rc and not bad_ok:
            why = [x for x in text.splitlines() if x.strip()]
            why = ([x for x in why if "!!" in x] or why or ["（何も出さずに落ちた）"])[-1]
            raise Stop(f"{name} が落ちた: {why.strip()[:110]}（log/{name}.log）")
        return rc, text


def spawn(cmd: list[str], each) -> int:
    p = subprocess.Popen(cmd, cwd=ROOT, env={**os.environ, "PYTHONUNBUFFERED": "1"}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace")
    for s in p.stdout:
        each(s)
    return p.wait()


def gh(path: str, *more: str) -> tuple[int, str]:
    """gh api を1つ。返りは手元で読むだけで、ログにも画面にも出さない。"""
    r = subprocess.run(["gh", "api", path, *more], capture_output=True, text=True)
    return r.returncode, r.stdout if r.returncode == 0 else r.stderr


# ---------------------------------------------------------------- Actions を1本（起こす → 待つ → 数を読む）

def runs() -> list[dict]:
    rc, t = gh(f"repos/{REPO}/actions/workflows/{WORKFLOW}/runs?event=workflow_dispatch&per_page=50")
    try:
        return json.loads(t)["workflow_runs"] if rc == 0 else []
    except (ValueError, KeyError):
        return []


def own_log(run: int, mode: str, batch: str) -> str | None:
    """その run のログのうち、**本番の段より後ろだけ**。別の回・別の mode の run なら None。

    手前で自己点検が偽の「登録の見込み」を出している（2026-12-30 のログで、偽の24枚が本物の88枚より先に並ぶ）。"""
    rc, t = gh(f"repos/{REPO}/actions/runs/{run}/jobs")
    if rc:
        return ""
    job = json.loads(t)["jobs"][0]["id"]
    rc, t = gh(f"repos/{REPO}/actions/jobs/{job}/logs")
    i = t.rfind("IN_MODE: ") if rc == 0 else -1
    if i < 0:
        return ""
    t = t[i:]
    m, b = re.match(r"IN_MODE: (\S+)", t), re.search(r"IN_BATCH: (\S+)", t)
    return t if m and b and (m[1], b[1]) == (mode, batch) else None


def action(w: Week, mode: str, *inputs: str) -> str:
    """起こして、終わるまで待ち、ログを返す。

    起こしたことは控えるので、切れても打ち直せば同じ run を待つ（2度起こさない）。控えは、数を読み終えた側が `settled` で下ろす。"""
    key = f"run_{mode}"
    st = w.s.get(key) or {}
    if not st.get("sent"):
        if "after" not in st:
            st = {"after": max((r["id"] for r in runs()), default=0)}
            w.save(**{key: st})
        rc, t = gh(f"repos/{REPO}/actions/workflows/{WORKFLOW}/dispatches", "-X", "POST", "-f", "ref=master",
                   "-f", f"inputs[mode]={mode}", "-f", f"inputs[batch]={w.batch}", *inputs)
        if rc:
            settled(w, mode)
            raise Stop(f"Actions の {mode} を起こせなかった: {t.strip()[:100]}")
        st["sent"] = True
        w.save(**{key: st})
    other: set[int] = set()     # 別の回・別の mode の run
    blank: dict[int, int] = {}  # 終わったのに本番の段のログが無い run（道具入れか自己点検で落ちた・ログがまだ出ない）
    t0 = time.monotonic()
    while time.monotonic() - t0 < WAIT:
        time.sleep(POLL)
        new = [r for r in sorted(runs(), key=lambda r: r["id"]) if r["id"] > st["after"] and r["id"] not in other]
        for r in new:
            if r["status"] != "completed":
                continue
            log = own_log(r["id"], mode, w.batch)
            if log:
                return log
            if log is None:
                other.add(r["id"])
            else:
                blank[r["id"]] = blank.get(r["id"], 0) + 1
        left = [r["id"] for r in new if r["id"] not in other]
        if left and all(blank.get(i, 0) >= 4 for i in left):
            settled(w, mode)
            raise Stop(f"Actions の {mode} が本番の段の前に落ちた（run {left[0]}）。訳を見てから打ち直す")
    raise Stop(f"Actions の {mode} が {WAIT // 60}分で終わらない。同じコマンドを打ち直すと、起こし直さずに続きを待つ")


def settled(w: Week, mode: str) -> None:
    w.s.pop(f"run_{mode}", None)
    w.save()


def why(log: str) -> str:
    m = re.search(r"(?:##\[error\]|::error::)(.+)", log)
    return m[1].strip()[:80] if m else "訳は run のログに"


# ---------------------------------------------------------------- start の段

def do_album(w: Week, link_file: str) -> None:
    say(f"取り込みを回す（{w.batch}。20〜40分）")
    w.run("album", [sys.executable, "python/card_import_album.py", "--batch", w.batch, "--link-file", link_file,
                    "--out", str(w.out / "album")])
    c = json.loads((w.out / "album" / "counts.json").read_text(encoding="utf-8"))
    ing = c.get("ingest") or {}
    if ing.get("uploadFailed"):
        raise Stop(f"置き場に置けなかった写真が {ing['uploadFailed']}枚。同じコマンドで取り込みからやり直す")
    w.done("album", photos=c["photos"], videos=c["videos"], written=sum((ing.get("written") or {}).values()),
           cut={k: v for k, v in (c.get("select") or {}).items() if k in dict(WHY) and v}, kept=sum((ing.get("kept") or {}).values()))


def cut_line(s: dict) -> str:
    xs = [f"{name} {s['cut'][k]}" for k, name in WHY if s["cut"].get(k)] + ([f"前に外した・登録ずみ {s['kept']}"] if s["kept"] else [])
    rest = s["photos"] - s["written"] - sum(s["cut"].values()) - s["kept"]
    return "・".join(xs + ([f"訳の分からない差 {rest}"] if rest else [])) or "なし"


def untagged(w: Week) -> int:
    _, t = w.run("photos_todo", [sys.executable, PHOTO_PY, "todo"])
    m = re.search(r"まだ (\d+)枚", t)
    if not m:
        raise Stop("card_photos.py todo の数が読めない（log/photos_todo.log）")
    return int(m[1])


def do_register(w: Week) -> None:
    """見込みが「候補に書いた」と合うときだけ登録する。**合わなければ1枚も登録せずに止まる。**"""
    want = w.s["written"]
    if not want:
        return w.done("register", registered=0, failed=0)
    if "run_register" not in w.s:  # 登録をもう起こしたあとなら、見込みは変わっている。数え直さない
        log = action(w, "register-dry")
        settled(w, "register-dry")
        m = re.search(r"登録の見込み\D+(\d+)枚", log)
        if not m:
            raise Stop(f"登録していない。見込みが読めない（{why(log)}）", 3)
        if int(m[1]) != want:
            raise Stop(f"登録していない。見込み {m[1]}枚・候補に書いた {want}枚で合わない（あやとが外した・前の回の残り・登録ずみの、どれかを調べる）", 3)
        w.save(before=untagged(w))
    log = action(w, "register", "-f", f"inputs[expect]={want}")
    m = re.search(r"登録した\D+(\d+)枚・失敗 (\d+)枚", log)
    if not m:
        settled(w, "register")
        raise Stop(f"登録の run が、登録した数を言わずに終わった（{why(log)}）")
    w.s.pop("run_register")
    w.done("register", registered=int(m[1]), failed=int(m[2]))


def do_public(w: Week) -> None:
    """登録の確かめ: 公開の口に出た、まだタグの無い写真が、登録した枚数ぶん増えたか。"""
    want = w.s.get("before", 0) + w.s["registered"]
    for k in range(6):
        n = untagged(w)
        if n >= want:
            return w.done("public", todo=n)
        time.sleep(POLL)
    raise Stop(f"登録した写真が公開の口に出そろわない（タグの無い写真 {n}枚・要るのは {want}枚）。打ち直すと、ここから見直す")


def do_catalog(w: Week) -> None:
    rc, t = gh(f"repos/{REPO}/contents/shorts/footage/{w.batch}.json?ref={INBOX}", "-H", "Accept: application/vnd.github.raw")
    try:
        cat = json.loads(t) if rc == 0 else {}
    except ValueError:
        cat = {}
    if cat.get("batch") != w.batch:
        raise Stop(f"作業枝の目録 shorts/footage/{w.batch}.json が読めない")
    (w.out / f"{w.batch}.json").write_text(t, encoding="utf-8")
    w.done("catalog", clips=len(clips(cat)))


def clips(cat: dict) -> list[int]:
    return [e["n"] for e in cat["items"] if e["kind"] == "video" and 0 < (e.get("duration") or 0) <= L.MAX_SEC]


def do_aids(w: Week) -> None:
    """担当に渡す補助。滞在と配信は master から読むので、先に新しくする（落ちても手元の版で続ける）。"""
    w.run("fetch", ["git", "fetch", "-q", "origin", "master"], bad_ok=True)
    if w.s["clips"]:
        (w.out / "video" / "tags").mkdir(parents=True, exist_ok=True)
        w.run("video_context", [sys.executable, LIB_PY, "context", "--items", str(w.out / f"{w.batch}.json"),
                                "--out", str(w.out / "video" / "context.json"), "--ref", "origin/master"])
    if w.s["todo"]:
        (w.out / "photos" / "tags").mkdir(parents=True, exist_ok=True)
        w.run("photos_sheets", [sys.executable, PHOTO_PY, "sheets", "--out", str(w.out / "photos")])
    w.done("aids")


# ---------------------------------------------------------------- 担当の割りと、依頼文

def split(ns: list[int], sheet_of: dict[int, int]) -> list[list[int]]:
    """だいたい同じ数ずつ。1人 `MAX_ITEMS` 件・一覧画 `MAX_SHEETS` 枚まで。"""
    for k in range(1, len(ns) + 1):
        cut = [round(i * len(ns) / k) for i in range(k + 1)]
        got = [ns[a:b] for a, b in zip(cut, cut[1:])]
        if all(len(g) <= MAX_ITEMS and len({sheet_of[n] for n in g}) <= MAX_SHEETS for g in got):
            return got
    return []


def fill(name: str, table: dict[str, str]) -> str:
    """頼む文（`tag_prompt.md`・`photo_prompt.md`）の `---` より下を埋める。埋め残しが在れば止まる。"""
    body = (FOOT / name).read_text(encoding="utf-8").split("\n---\n", 1)[1]
    for k, v in table.items():
        body = body.replace(k, v)
    left = [x for x in re.findall(r"<[^<>\n]*[ぁ-んァ-ヶ一-龠][^<>\n]*>|<context\.json>", body) if x != "<写真の id>"]
    if left:
        raise Stop(f"{name} に埋めかたの決まっていない欄: {left[0]}（card_week.py の fill の表を直す）")
    return body.strip() + "\n"


def names(ps: list[Path]) -> str:
    """一覧画の道。置き場は1回だけ書く（jobs.md も依頼文も、読む人の文脈に残る）。"""
    return f"`{ps[0].parent}/` の " + "・".join(p.name for p in ps) if ps else "（無し）"


def do_jobs(w: Week) -> None:
    jobs: list[dict] = []

    def add(kind: str, what: str, ns: list[int], sheets: list[Path], aid: str, result: Path, text: str) -> None:
        n = len(jobs) + 1
        f = w.out / f"job_{n}.md"
        f.write_text(text, encoding="utf-8")
        jobs.append({"job": n, "kind": kind, "what": what, "n": ns, "sheets": names(sheets), "aid": aid,
                     "result": str(result), "prompt": str(f)})

    if w.s["clips"]:
        cat = json.loads((w.out / f"{w.batch}.json").read_text(encoding="utf-8"))
        cells = [e["n"] for e in cat["items"] if e.get("what") != UNREADABLE]
        have = sorted((w.out / "album").glob("sheet_*.jpg"), key=lambda p: int(p.stem[6:]))
        at = {n: i // VIDEO_SHEET for i, n in enumerate(cells)}
        if len(have) != (len(cells) + VIDEO_SHEET - 1) // VIDEO_SHEET:
            raise Stop(f"一覧画 {len(have)}枚が、目録の数（{len(cells)}枠）と合わない")
        ns, ctx = clips(cat), w.out / "video" / "context.json"
        for g in split(ns, {n: at.get(n, -1) for n in ns}):
            a, b = g[0], g[-1]
            sheets = [have[i] for i in sorted({at[n] for n in g if n in at})]
            res = w.out / "video" / "tags" / f"{a}-{b}.json"
            add("video", f"動画 {len(g)}本（n={a}〜{b}）", g, sheets, str(ctx), res, fill("tag_prompt.md", {
                "<一覧画の置き場と、n とセルの対応>": f"{names(sheets)}。黒い札の数字が n。写真と混ざって並ぶので、"
                                          f"**次の {len(g)}本だけ**に付ける: {', '.join(map(str, g))}",
                "<context.json>": str(ctx), "<結果の置き場>": str(res.parent), "<出した先>": str(res),
                "<始まり>": str(a), "<終わり>": str(b)}))
    if w.s["todo"]:
        ph = w.out / "photos"
        total = len(json.loads((ph / "order.json").read_text(encoding="utf-8")))
        for g in split(list(range(1, total + 1)), {n: (n - 1) // P.SHEET + 1 for n in range(1, total + 1)}):
            a, b = g[0], g[-1]
            sheets = [ph / "sheets" / f"s{i:03d}.jpg" for i in sorted({(n - 1) // P.SHEET + 1 for n in g})]
            res = ph / "tags" / f"{a}-{b}.json"
            add("photo", f"写真 {len(g)}枚（n={a}〜{b}）", g, sheets, str(ph / "context.txt"), res, fill("photo_prompt.md", {
                "<置き場>/sNNN.jpg": f"{ph}/sheets/sNNN.jpg", "<置き場>/context.txt": f"{ph}/context.txt", "<元の置き場>": f"{ph}/img",
                "<結果の置き場>": str(res.parent), "<始まり>": str(a), "<終わり>": str(b)}))
            add("names", f"名前の照合（n={a}〜{b}）", [], sheets, str(ph / "context.txt"), res, NAMES.format(
                res=res, ok=f"python3 -c \"import json;json.load(open('{res}'))\"", ph=ph))
    rows = [f"| {j['job']} | {j['what']} | `{j['prompt']}` | {j['sheets']} | {j['aid']} | {j['result']} |" for j in jobs]
    (w.out / "jobs.md").write_text("\n".join([
        f"# タグ付けの担当 `{w.batch}`", "",
        "1行1人。**全員をいちどに立て、渡すのは「依頼文の道を読んで、そのとおりにやる」の1行だけ。** 一覧画は担当だけが開く。", "",
        "| # | 何 | 依頼文 | 一覧画 | 補助 | 結果の置き場 |", "| --- | --- | --- | --- | --- | --- |", *rows]) + "\n", encoding="utf-8")
    w.done("jobs", jobs=jobs)


# 名所と料理の名前は、付けていない担当がもう1回画と突き合わせる（2026-12-25 からの手順）。まとめ役の呼び出しを増やさないよう、
# 付ける担当と同時に立て、結果のファイルが出るまで担当の側で待つ
NAMES = """写真に付いた**名所と料理の名前だけ**を、画と突き合わせて直してください。ほかの欄は触りません。

1. 結果のファイルが出るまで待つ（別の担当が書いている。10分で切れたら、もう1回打つ）:
   `until {ok} 2>/dev/null; do sleep 30; done`
2. `{res}` の行のうち、`place` か `dish` に名前の在る行だけを見る。一覧画は `{ph}/sheets/sNNN.jpg`
   （n = NNN*10-9 〜 NNN*10。黄色い札が n）。**その行の在る枚だけ開く**。迷った1枚は `{ph}/img/<写真の id>.jpg`（id は `{ph}/context.txt`）
3. 画か補助（context.txt のその日の滞在と配信）で確かめられない名前は、`dish` なら見て分かる一般名に、`place` なら `null` に直し、
   `{res}` を上書きする。n を消さない。`desc` と `tags` に同じ誤りの名前が在れば、そこも直す

返すのは、見た行の数と直した行の数だけ。中身を貼らない。
"""


def start(a) -> int:
    if not BATCH.match(a.batch):
        raise Stop("--batch は英数字と . _ -（64字まで）")
    if a.link_file:
        f = Path(a.link_file).expanduser()
        if not f.is_file():
            raise Stop("--link-file が無い（リンクそのものではなく、リンク1行のファイルの道を渡す）")
        L.outside(str(f))
        learn(f.read_text(encoding="utf-8"))
    w = Week(Path(a.out), a.batch)
    if "album" not in w.s["done"] and not a.link_file:
        raise Stop("--link-file が要る")
    w.step("album", lambda w: do_album(w, str(f.resolve())))
    say(f"アルバム: 写真 {w.s['photos']}枚・動画 {w.s['videos']}本 → 候補 {w.s['written']}枚。外した: {cut_line(w.s)}")
    w.step("register", do_register)
    say(f"登録した {w.s['registered']}枚・失敗 {w.s['failed']}枚" + ("（/cards/import の「失敗したものだけもう一度」）" if w.s["failed"] else ""))
    for name, fn in (("public", do_public), ("catalog", do_catalog), ("aids", do_aids), ("jobs", do_jobs)):
        w.step(name, fn)
    say(f"タグを付けるもの: 10秒以内の動画 {w.s['clips']}本・写真 {w.s['todo']}枚")
    n = len(w.s["jobs"])
    for j in w.s["jobs"][:12]:
        say(f"担当 {j['job']}: {j['what']} … {j['prompt']}")
    say(f"次: {n}人をいちどに立て、上の依頼文の道だけを渡す（表は {w.out}/jobs.md）。全員が返したら finish" if n else "次: 付けるものが無い。finish へ", last=True)
    return 0


# ---------------------------------------------------------------- finish

def read_results(jobs: list[dict]) -> tuple[dict[int, list[str]], set[str]]:
    """担当の結果の読める・足りないを先に見る。返すのは 担当 → 直し と、道具に渡せない種類（JSON が壊れている）。"""
    fix: dict[int, list[str]] = {}
    broken = set()
    for j in jobs:
        try:
            rows = json.loads(Path(j["result"]).read_text(encoding="utf-8"))
            got = [r["n"] for r in rows]
            if any(type(n) is not int for n in got):
                raise TypeError
        except FileNotFoundError:
            fix[j["job"]] = [f"結果のファイルが無い（{len(j['n'])}件ぶん）"]
            continue
        except (ValueError, TypeError, KeyError):
            fix[j["job"]] = ["JSON の配列として読めない行か、n の無い行が在る"]
            broken.add(j["kind"])
            continue
        bad = [f"n={n}: タグが無い" for n in j["n"] if n not in got] + [f"n={n}: 受け持ちの外" for n in sorted(set(got) - set(j["n"]))]
        if bad:
            fix[j["job"]] = bad
    return fix, broken


def finish(a) -> int:
    w = Week(Path(a.out), a.batch)
    if "jobs" not in w.s["done"]:
        raise Stop("start がまだ終わっていない。同じ start を打ち直す")
    jobs = [j for j in w.s["jobs"] if j["kind"] != "names"]
    fix, broken = read_results(jobs)
    lost: list[str] = []      # どの担当のものか決まらない直し
    hidden = 0                # 道具が画面の上限で出し切らなかった直し

    def take_bad(kind: str, text: str, total: int) -> None:
        nonlocal hidden
        xs = [x.strip()[1:].strip() for x in text.splitlines() if x.strip().startswith("✕ ") and not re.match(r"✕ \d+件", x.strip())]
        hidden += max(0, total - len(xs))
        for x in xs:
            m = re.search(r"\bn=(\d+)", x)
            j = next((j for j in jobs if m and j["kind"] == kind and int(m[1]) in j["n"]), None)
            if j is None:
                lost.append(x)
            elif x not in fix.setdefault(j["job"], []):
                fix[j["job"]].append(x)

    def count(text: str, pat: str) -> int:
        m = re.search(pat, text)
        return int(m[1]) if m else 0

    py, lib, pho = sys.executable, LIB_PY, PHOTO_PY
    kinds = {j["kind"] for j in jobs} - broken
    if "video" in kinds and list((w.out / "video" / "tags").glob("*.json")):
        rc, t = w.run("video_build", [py, lib, "build", "--items", str(w.out / f"{w.batch}.json"), "--tags", str(w.out / "video" / "tags"),
                                      "--batch", w.batch, "--album", w.batch, "--private-out", str(w.out / "video" / "private.json"),
                                      "--ref", "origin/master"], bad_ok=True)
        if "直しが要る" not in t:
            raise Stop("library.py build が落ちた（log/video_build.log）")
        take_bad("video", t, count(t, r"直しが要る (\d+)"))
        if n := count(t, r"滞在の表と国が違う (\d+)本"):
            say(f"滞在の表と国が違う動画 {n}本（日帰りか見まちがい。log/video_build.log）")
    if "photo" in kinds and list((w.out / "photos" / "tags").glob("*.json")):
        rc, t = w.run("photos_build", [py, pho, "build", "--work", str(w.out / "photos"), "--tags", str(w.out / "photos" / "tags")], bad_ok=True)
        if "○" not in t and "✕" not in t:
            raise Stop("card_photos.py build が落ちた（log/photos_build.log）")
        take_bad("photo", t, count(t, r"✕ (\d+)件"))
    for name, tool in (("video_check", lib), ("photos_check", pho)):
        rc, t = w.run(name, [py, tool, "check"], bad_ok=True)
        take_bad("", t, count(t, r"✕ (\d+)件"))
        if rc and "✕" not in t:
            raise Stop(f"{name} が落ちた（log/{name}.log）")
    for f in w.out.glob("fix_*.md"):
        f.unlink()
    if lost:
        (w.out / "fix_0.md").write_text("# 担当の決まらない直し（台帳の行か、一覧に無い番号）\n\n" + "\n".join(f"- {mask(x)}" for x in lost) + "\n", encoding="utf-8")
    for n, xs in sorted(fix.items()):
        j = next(j for j in jobs if j["job"] == n)
        (w.out / f"fix_{n}.md").write_text(
            f"# 担当 {n} の直し: {j['what']}\n\n下の行だけを直して `{j['result']}` を上書きしてください（ほかの行は触らない・n を消さない）。"
            f"欄の決まりは `{j['prompt']}`。返すのは直した数だけ。\n\n" + "\n".join(f"- {mask(x)}" for x in xs) + "\n", encoding="utf-8")
    if fix or lost:
        for n, xs in sorted(fix.items())[:12]:
            say(f"直しが要る: 担当 {n} … {len(xs)}件 → {w.out}/fix_{n}.md")
        if lost:
            say(f"担当の決まらない直し {len(lost)}件 → {w.out}/fix_0.md（まとめ役が見る）")
        if hidden:
            say(f"ほかに {hidden}件（いまのを直して打ち直すと出る）")
        say("次: fix_<n>.md の道を担当 n に渡し、返ったら同じ finish を打ち直す", last=True)
        return 2
    if "take" not in w.s["done"]:
        # 元は30日で消えるので、その週のうちに載せる。前に起こしていれば、返った行を先に当てる（起こし直さない）
        cmd = [py, TAKE_PY, "take", "--batch", w.batch]
        again = w.s.get("take_sent") and w.run("take", [*cmd, "--reuse"], bad_ok=True)[0] == 0
        if not again:
            w.save(take_sent=True)
            say("素材を ID に載せる（1本ずつ落とすので、数十分かかることがある）")
            w.run("take", cmd)
        w.done("take")
    months = L.load_library(LIB_DIR)
    mine = {p["id"] for p in json.loads((w.out / "photos" / "order.json").read_text(encoding="utf-8"))} if w.s["todo"] else set()
    w.save(finished=True, added=sum(r.get("album") == w.batch for r in L.rows_of(months)),
           private=sum(d.get("private", {}).get(w.batch, 0) for d in months.values()),
           tagged=sum(r["id"] in mine for r in P.rows_of(P.load(PHOTO_DIR))))
    say(f"台帳に足した: 動画 {w.s['added']}本（個人的として外した {w.s['private']}本）・写真 {w.s['tagged']}枚")
    say(f"次: {COMMIT} をコミットし、report を打つ", last=True)
    return 0


LIB_DIR, PHOTO_DIR = L.LIB, P.DIR


def report(a) -> int:
    w = Week(Path(a.out), None)
    if not w.s.get("finished"):
        raise Stop("finish がまだ通っていない")
    s = w.s
    say(f"- 登録した写真 {s['registered']}枚（アルバムの写真 {s['photos']}枚・動画 {s['videos']}本" + (f"・登録に失敗 {s['failed']}枚" if s["failed"] else "") + "）")
    say(f"- 機械が外した写真: {cut_line(s)}")
    say(f"- 素材の台帳に足した動画 {s['added']}本（個人的として外した {s['private']}本）・タグを付けた写真 {s['tagged']}枚", last=True)
    return 0


def main(argv: list[str] | None = None) -> int:
    Screen.n = 0
    try:
        ap = Parser(description=__doc__.split("\n")[0])
        sub = ap.add_subparsers(dest="cmd", required=True)
        for name in ("start", "finish", "report"):
            p = sub.add_parser(name)
            p.add_argument("--out", required=True, help="作業の置き場（リポジトリの外）")
            if name != "report":
                p.add_argument("--batch", required=True, help="回の名（例 2027-01-06-album）")
            if name == "start":
                p.add_argument("--link-file", help="共有リンク1行のファイル（リポジトリの外。取り込みが済んだあとの続きには要らない）")
        a = ap.parse_args(argv)
        return {"start": start, "finish": finish, "report": report}[a.cmd](a)
    except Stop as e:
        say(f"!! {e}", last=True)
        return e.code
    except SystemExit as e:  # 借りた道具の sys.exit("!! …") と --help
        if isinstance(e.code, str):
            say(e.code, last=True)
            return 1
        return e.code or 0
    except Exception as e:  # noqa: BLE001  跡（traceback）は引数ごと出るので、伏せた1行だけにする
        say(f"!! {type(e).__name__}: {e}", last=True)
        return 1


if __name__ == "__main__":
    sys.exit(main())
