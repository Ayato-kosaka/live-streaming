"""**ナレーションの感情の印（帳面 F-107）の見張り。** `emotion.py` の関所・`fish_web.py gen` の入口・`collect.py` の
「印を読み上げた行を落とす」を、偽の行と偽の聞き取りで当てる。EC2 にも fish.audio にも触らない。

    python3 tools/shorts/voice/emotion_selftest.py
    BREAK=unknown python3 tools/shorts/voice/emotion_selftest.py   # 守りを1つ外した版で回す（対照の子）

終了コード 0=通った / 1=落ちた / **2=数えるものが無い・外す字が見つからない**（`docs/island-standards.md` §15）。
要るのは Python だけ（Chrome も open_jtalk も使わない。`collect.py` の読みは、記号を除いた字で代える）。

## なぜ要るか（2026-11-29、#1467）

あやとがクリスマスマーケットの回で、印なしの声（v6）と印つきの声（v6emo）を聞き比べて「感情つきの方が断然良い。
次回からこれになるように永続化して」と言った。担当が印を書き忘れても、打ち間違えても（`[excitd]` は字として
読まれうる）、声は黙って作られてしまう。なので作る前に道具が止め、作ったあとは印の名前を読み上げた行を落とす。

| 足 | 確かめること |
| --- | --- |
| `list` | 公式の一覧を写した数（基本24・応用25・語気6）と、頭に置けるのが気持ちと語気だけなこと |
| `head` | 頭に印の無い行は止まる |
| `skip` | `no_emotion` に訳があれば印なしで通る。訳が空なら止まる |
| `unknown` | 知らない印（打ち間違い・大文字）は頭でも途中でも止まる。一覧の音（`[laughing]`）は途中なら通る |
| `head_kind` | 頭が音の印（`[laughing]`）だけの行は止まる（気持ちを決めていない） |
| `caption` | 字幕（`caption`）に印があれば止まる |
| `apply` | `emotion` の欄が頭に写る（前の頭の印は置き換え・bytes も直す）。写したあとは関所を通る |
| `gate` | `fish_web.py gen` が、関所に当たる行があれば Chrome を開く前に止まる。`--only` の外の行は見ない。通る行なら先へ進む |
| `compare_plain` | `collect.py` は印を除いた字と聞き取りを比べる（印を読まなかった正しい声を「合わない」にしない） |
| `compare_read_en` | 印の名前を英字で聞き取った行は合格にしない（文の後ろでも） |
| `compare_read_kana` | 頭に原稿に無い読み（サプライズド）が足された行は合格にしない |
| `real` | クリスマスマーケットの回の v6emo の16行は通り、v6（印なし）の16行は全部止まる |

## 守りを1つずつ外す（§15）

`CUTS` が本物の字を1か所だけ書き換えた写しで足を全部回し、**外した守りの足だけが落ちる**ことを確かめる。
"""
from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SKILL = ROOT / ".claude" / "skills" / "ec2-chrome"   # fish_web.py が読む cdp.py
VIDEO = ROOT / "shorts" / "videos" / "tr_YBmyLGUc" / "p1"
FILES = ("emotion.py", "fish_web.py", "fish_login.py", "collect.py")
BREAK = os.environ.get("BREAK", "")

CUTS = {
    # 名前: (ファイル, 本物の字, 外した字, 落ちるはずの足, 何を外すか)
    "head": ("emotion.py", '            out.append("頭に感情の印が無い（印を付けないなら no_emotion に訳を書く）")\n', "            pass\n",
             {"head", "gate", "real"}, "頭に印の無い行を通す（gate の足も、印の無い行で止まるかを見ている）"),
    "skip": ("emotion.py", "    if skip is not None and not str(skip).strip():\n", "    if False:\n", {"skip"},
             "no_emotion の訳が空でも通す"),
    "unknown": ("emotion.py", "x.lower() != x or x not in KNOWN]", "False]", {"unknown"}, "知らない印を通す"),
    "head_kind": ("emotion.py", "        elif h not in HEAD_OK:\n", "        elif False:\n", {"head_kind"},
                  "頭が音の印だけの行を通す"),
    "caption": ("emotion.py", "    if any(x in KNOWN for x in tags_in(line.get(\"caption\") or \"\")):\n", "    if False:\n",
                {"caption"}, "字幕の印を見ない"),
    "apply": ("emotion.py", '            ln["tts_text"] = f"[{emo}]{body}"\n', '            ln["tts_text"] = body\n', {"apply"},
              "emotion の欄を頭に写さない"),
    "gate": ("fish_web.py", "    emotion_gate(lines, only)\n", "    pass\n", {"gate"}, "声を作る前に印を見ない"),
    "plain": ("collect.py", "    plain = emotion.strip_tags(sent)\n", "    plain = sent\n", {"compare_plain", "compare_read_kana"},
              "印のついた字のまま聞き取りと比べる（頭に足された読みも、印を除いた字と比べて見つけている）"),
    "read_en": ("collect.py", "    read = emotion.read_aloud(sent, heard)\n", "    read = []\n", {"compare_read_en"},
                "英字で聞き取った印の名前を見ない"),
    "read_kana": ("collect.py",
                  '    if tags and emotion.head_tag(sent) and ops and ops[0][0] == "insert" and not read:\n',
                  "    if False:\n", {"compare_read_kana"}, "頭に足された読みを見ない"),
}


def load(src: Path, name: str):
    """src の写しのモジュールを読み込む（同じ名前の前の読み込みは捨てる。中の `import emotion` も写しを読む）"""
    for m in ("emotion", "fish_login", "cdp"):
        sys.modules.pop(m, None)
    for p in (str(src), str(SKILL)):
        while p in sys.path:
            sys.path.remove(p)
    sys.path[:0] = [str(src), str(SKILL)]
    spec = importlib.util.spec_from_file_location(f"{name}_under_test_{abs(hash(str(src)))}", src / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def ln(tts, caption="匂いする！", **kw):
    return {"key": "D/01", "plan": "D", "n": 1, "caption": caption, "tts_text": tts, **kw}


def leg_list(E, W, C):
    return [("基本と応用の気持ちが49・語気が6", len(E.EMOTIONS) == 49 and len(set(E.EMOTIONS)) == 49 and len(E.TONES) == 6),
            ("頭に置けるのは気持ちと語気だけ（音は途中だけ）", "excited" in E.HEAD_OK and "whispering" in E.HEAD_OK
             and "laughing" not in E.HEAD_OK and "laughing" in E.KNOWN)]


def leg_head(E, W, C):
    return [("頭に印の無い行は止まる", bool(E.problems(ln("匂いする！")))),
            ("頭に [surprised] の行は通る", not E.problems(ln("[surprised]匂いする！")))]


def leg_skip(E, W, C):
    return [("no_emotion に訳があれば印なしで通る", not E.problems(ln("匂いする！", no_emotion="本人の声のつなぎ"))),
            ("no_emotion の訳が空なら止まる", bool(E.problems(ln("匂いする！", no_emotion=" "))))]


def leg_unknown(E, W, C):
    return [("打ち間違い [excitd] は止まる", bool(E.problems(ln("[excitd]匂いする！")))),
            ("大文字 [Excited] は止まる", bool(E.problems(ln("[Excited]匂いする！")))),
            ("途中の知らない印 [giggle] も止まる", bool(E.problems(ln("[happy]匂い[giggle]する！")))),
            ("途中の一覧の音 [laughing] は通る", not E.problems(ln("[happy]匂い[laughing]する！")))]


def leg_head_kind(E, W, C):
    return [("頭が [laughing] だけの行は止まる", bool(E.problems(ln("[laughing]匂いする！")))),
            ("頭が語気 [whispering] の行は通る", not E.problems(ln("[whispering]匂いする！")))]


def leg_caption(E, W, C):
    return [("字幕に [excited] があれば止まる", bool(E.problems(ln("[excited]匂いする！", caption="[excited]匂いする！")))),
            ("字幕に印の無い行は通る", not E.problems(ln("[excited]匂いする！")))]


def leg_apply(E, W, C):
    a = E.apply([ln("匂いする！", emotion="surprised"), ln("[happy]匂いする！", emotion="scared"),
                 ln("匂いする！", emotion="happy", no_emotion="訳")])
    return [("emotion の欄が頭に写る", a[0]["tts_text"] == "[surprised]匂いする！"
             and a[0]["bytes"] == len("[surprised]匂いする！".encode("utf-8"))),
            ("前の頭の印は置き換える", a[1]["tts_text"] == "[scared]匂いする！"),
            ("no_emotion の行は触らない", a[2]["tts_text"] == "匂いする！"),
            ("写したあとは関所を通る", not E.check_lines(a[:2]))]


class Opened(Exception):
    pass


def _gen(W, lines, only=""):
    """cmd_gen を回す。Chrome を開こうとしたら Opened。止まったら SystemExit の字を返す"""
    def no_tab(*_a, **_k):
        raise Opened()
    W.fresh_tab = no_tab
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "lines.json"
        p.write_text(json.dumps(lines, ensure_ascii=False), encoding="utf-8")
        a = type("A", (), {"lines": str(p), "only": only, "out": td, "speed": 0, "model": "m", "budget_credits": 0,
                           "attempt_limit": 2})()
        try:
            W.cmd_gen(a)
        except SystemExit as e:
            return "stop", str(e)
        except Opened:
            return "opened", ""
    return "none", ""


def leg_gate(E, W, C):
    bad = [ln("[excited]ブルガリア！"), {**ln("匂いする！"), "key": "D/02"}]
    st, why = _gen(W, bad)
    st2, _ = _gen(W, bad, only="D/01")
    st3, _ = _gen(W, [ln("[excited]ブルガリア！")])
    return [("印の無い行があれば、Chrome を開く前に止まる（どの行かを言う）", st == "stop" and "D/02" in why and "F-107" in why),
            ("--only の外の行は見ない（D/01 だけなら先へ進む）", st2 == "opened"),
            ("全部の行が通れば先へ進む", st3 == "opened")]


def fake_reading(C):
    """open_jtalk の代わり: 記号と空白を除き、英字は大文字にした字（読みの辞書を使わずに印の扱いだけを当てる）"""
    C.reading = lambda t: C.PUNCT.sub("", unicodedata.normalize("NFKC", t or "")).upper()


def leg_compare_plain(E, W, C):
    fake_reading(C)
    r = C.compare("店が90軒ある！", "[happy]店が九十軒ある！", "店が九十軒ある")
    return [("印を読まなかった正しい声は合格（字幕と聞き取りの字が違っても、印を除いた字と読みが合えば）",
             r["ok"] and r["match"] == "yes" and not r.get("tag_read"))]


def leg_compare_read_en(E, W, C):
    fake_reading(C)
    r = C.compare("匂いする！", "[surprised]匂いする！", "匂いする surprised")
    r2 = C.compare("OKって言った！", "[happy]OKって言った！", "OKって言った")
    return [("後ろで英字の印の名前を聞き取った行は合格にしない", not r["ok"] and r.get("tag_read") == ["surprised"]
             and "印を読み上げた" in r["match"]),
            ("原稿に在る英字（OK）は印の読み上げに数えない", r2["ok"] and not r2.get("tag_read"))]


def leg_compare_read_kana(E, W, C):
    fake_reading(C)
    r = C.compare("匂いする！", "[surprised]匂いする！", "サプライズド匂いする")
    return [("頭に原稿に無い読みが足された行は合格にしない", not r["ok"] and bool(r.get("tag_read")))]


def leg_real(E, W, C):
    emo = json.loads((VIDEO / "voice_lines_D_emo.json").read_text(encoding="utf-8"))
    old = json.loads((VIDEO / "voice_lines_D.json").read_text(encoding="utf-8"))
    bad = E.check_lines(old)
    return [("v6emo の16行は通る", len(emo) == 16 and not E.check_lines(emo)),
            ("v6（印なし）の16行は全部止まる", len(old) == 16 and len({k for k, _ in bad}) == 16)]


LEGS = {"list": leg_list, "head": leg_head, "skip": leg_skip, "unknown": leg_unknown, "head_kind": leg_head_kind,
        "caption": leg_caption, "apply": leg_apply, "gate": leg_gate, "compare_plain": leg_compare_plain,
        "compare_read_en": leg_compare_read_en, "compare_read_kana": leg_compare_read_kana, "real": leg_real}


def run_legs(src: Path, quiet: bool) -> tuple[list[str], int]:
    E = load(src, "emotion")
    W = load(src, "fish_web")
    C = load(src, "collect")
    failed, checked = [], 0
    for name, fn in LEGS.items():
        try:
            res = fn(E, W, C)
        except Exception as e:  # 足の中で落ちたら、その足の負け
            res = [(f"例外: {e!r}"[:200], False)]
        checked += len(res)
        if any(not ok for _, ok in res):
            failed.append(name)
        if not quiet:
            print(f"[{name}]")
            for what, ok in res:
                print(f"  {'○' if ok else '✕'} {what}")
    return failed, checked


def cut_copy(name: str, dst: Path) -> None:
    f, old, new = CUTS[name][:3]
    for g in FILES:
        text = (HERE / g).read_text(encoding="utf-8")
        if g == f:
            if text.count(old) != 1:
                print(f"✕ BREAK={name}: 外す字が {g} に {text.count(old)} か所（1か所のはず）。字を直したら CUTS も直す")
                sys.exit(2)
            text = text.replace(old, new)
        (dst / g).write_text(text, encoding="utf-8")


def child(name: str) -> int:
    if name not in CUTS:
        print(f"✕ BREAK={name} という守りは無い（{' / '.join(CUTS)}）")
        return 2
    with tempfile.TemporaryDirectory() as td:
        cut_copy(name, Path(td))
        failed, checked = run_legs(Path(td), quiet=False)
    print("LEGS_FAILED " + json.dumps(sorted(failed)))
    return 2 if checked == 0 else (1 if failed else 0)


def drill() -> list[str]:
    print("[対照] 守りを1つずつ外すと、その足だけが落ちるか")
    bad = []
    for name, (_, _, _, want, why) in CUTS.items():
        r = subprocess.run([sys.executable, str(Path(__file__).resolve())], capture_output=True, text=True,
                           env=dict(os.environ, BREAK=name), timeout=300, check=False)
        line = [x for x in r.stdout.splitlines() if x.startswith("LEGS_FAILED ")]
        got = set(json.loads(line[-1][len("LEGS_FAILED "):])) if line else None
        hit = got == want and r.returncode == 1
        print(f"  {'○' if hit else '✕'} BREAK={name}（{why}）→ 落ちた足 "
              f"{sorted(got) if got is not None else '（読めない: ' + (r.stdout + r.stderr).strip()[-200:] + '）'}"
              f"（欲しいのは {sorted(want)}）")
        if not hit:
            bad.append(name)
    return bad


def main() -> int:
    if BREAK:
        return child(BREAK)
    failed, checked = run_legs(HERE, quiet=False)
    print()
    bad = drill()
    print()
    if checked == 0:
        print("✕ 1つも数えなかった。**「通りました」とは言わない**")
        return 2
    if failed or bad:
        if failed:
            print(f"✕ 落ちた足: {' / '.join(failed)}")
        if bad:
            print(f"✕ 対照が外れた: {' / '.join(bad)}（外しても、その足だけが落ちる形になっていない）")
        return 1
    print(f"○ {len(LEGS)}本の足（{checked}件）が通り、守りを1つずつ外すと、その足だけが落ちた")
    return 0


if __name__ == "__main__":
    sys.exit(main())
