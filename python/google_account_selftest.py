"""**Google アカウントの字（メール・表示名・写真）を読む所を、台帳に載った所だけに限る。**

    python3 python/google_account_selftest.py           # 見る
    python3 python/google_account_selftest.py --table   # 台帳を表にして出す（PR に貼る）

BigQuery も Firestore も Firebase Auth も引かない。読むのはこのリポジトリの字だけ。

## なぜ要るか（決定の記録 0030）

島は Google でログインする。Firebase Auth の利用者の記録と、ログインの合言葉
（ID トークン）には、**Google アカウントのメール・表示名・プロフィール写真**が
ひとりでに入る。島はそのどれも要らない。あやと（2026-11-29）:

> Google のメールアドレスと表示名。いままで持ってなかったと思うし、
> 持つ必要もないと思うけど、Firebase Auth に必要なのですね。
> 絶対に漏れないようにしてください

数えたら、表示名と写真を読む所が4つあって（口の `t.name` が2つ・画面の
`displayName` と `photoURL`）、口の2つ（`islandApi.ts` の `whoIs` と `POST /me`）が
表示名を「島に出す名前」の最後の候補にしていた。
チャンネルを結んでいない人がログインしたまま付箋を貼ると、**Google の表示名が
書き手として公開の掲示板に出る**形だった。

塞いだあとで開き直すのは、**新しく読む所が1つ増えた日**。読む1行は小さく、
レビューでは「名前を出しているだけ」に見える。だから読む所そのものを数えて、
台帳（下の `LEDGER`）に無い所が増えたら赤にする。

## 何を数えるか（読み方）

| 札 | 何を | 字の形 |
| --- | --- | --- |
| `email` | メール | `.email` `["email"]` `{… email …} =` `.emailVerified` |
| `displayName` | 表示名 | `.displayName` `.display_name`（Python の Admin SDK） |
| `photoURL` | プロフィール写真 | `.photoURL` `.photoUrl`（REST） `.photo_url` |
| `providerData` | Google 側の名乗りの写し | `.providerData` `.providerUserInfo`（REST） |
| `phoneNumber` | 電話番号 | `.phoneNumber` `.phone_number` |
| `claims` | ID トークンの中身 | `.identities` `.picture` `request.auth.token.…`（ルール） `getIdTokenResult` |
| `verifyIdToken` | ID トークンを開く所 | `verifyIdToken` `verify_id_token` |
| `authRecord` | Auth の記録に触る入口 | `getUser(` `listUsers(` `createUser(` ほか・`accounts:…`（REST）・`identitytoolkit`・`onAuthStateChanged`・`.currentUser`・`signInWith…` |

**注釈（`//` `/* */` `#`）は数えない。** 「読まない」と書いた注釈まで読む所に
数えると、守りを書いた行が台帳を汚す。字の中（文字列）は数える。

**字の形で数えるので、同じ名前の別物も数える。** YouTube のチャットの
`authorDetails.displayName`（配信者・視聴者の公開のチャンネル名）は Google の
利用者の字ではないが、形は同じ。台帳に「対象外」として載せてある。
**載せずに外す道を作らない**——外す道は、いつか Firebase の `User` も通す。

## ID トークンは、uid と島の印だけ名指しして開く

`functions/src/` で ID トークンを開くのは `idToken.ts` の1か所だけで、
`const {uid, tipTest} = await admin.auth().verifyIdToken(…)` の形しか許さない
（名指ししてよいのは `OPEN_NAMES`。`tipTest` は島が Admin SDK で付けた試しの人の印）。
開いたその場でほかを捨てるので、呼ぶ側は Google が入れた欄を1つも持たない
（`docs/island-standards.md` 29.1「守りは、呼ぶ側が何を書いても破れない場所に」）。

## 台帳と1対1

台帳の数と数えた数は、**多くても少なくても赤。** 少ないのは「台帳が古い」で、
古い台帳は、次に増えた1つを「前からある」の顔で通してしまう。

## 外すもの

`*_selftest.*` と `*.test.*`、`selftest/` の中。触るのはこしらえものだけで、
本物の利用者の字を1つも持たない（`logsafe_wiring_selftest.py` と同じ決め）。

## 対照（`docs/island-standards.md` §15）

| | 食わせるもの | 欲しい答え |
| --- | --- | --- |
| 1 | いまのリポジトリ | 台帳と**ぴったり**合う |
| 2 | `whoIs` で合言葉を開き直して `t.name`（表示名）を読む写し（前の形） | 赤（開く所が1か所の外に増える） |
| 2b | 開く1か所（`idToken.ts`）が、中身を丸ごと持つ写し | 赤（名指しの形が崩れる） |
| 2c | 開く1か所が、メールも名指しして取り出す写し | 赤（島の印でない名前） |
| 3 | 画面に `fbUser.displayName` を戻した写し | 赤（台帳に無い読み） |
| 4 | 新しいファイルで `user.email` を読む写し | 赤（台帳に無いファイル） |
| 5 | 台帳に載っている読みを1つ消した写し | 赤（台帳が古い） |
| 6 | `git config user.email` と、注釈の中の `user.email` | **赤にしない** |

6 が要るのは、何にでも赤を出すものは見張りではないから（#125）。

終了コード 0=通った / 1=落ちた / **2=数えるものが無い**（§15）。
"""

from __future__ import annotations

import io
import os
import re
import sys
import tokenize
from collections import Counter
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent

# 探す所。**Expo の画面（`app/` ほか直下）も見る。** 島の外の面でも、
# Firebase の `User` を手にすれば同じ字が読める
ROOTS = (
    "functions/src", "site", "app", "lib", "components", "hooks", "python",
    "tools", "scripts", "web", ".github/workflows", ".claude/skills",
    "firestore.rules", "storage.rules",
)
SKIP_DIRS = {"node_modules", ".next", "out", "__pycache__", "selftest", ".git"}
EXTS = {".ts", ".tsx", ".js", ".mjs", ".cjs", ".jsx", ".py", ".yml", ".yaml",
        ".rules", ".html", ".sh"}

READS = {
    "email": r"\.(?:email|emailVerified|email_verified)\b"
             r"|\[\s*['\"]email(?:Verified|_verified)?['\"]\s*\]"
             r"|\{[^{}]*\bemail\b[^{}]*\}\s*=",
    "displayName": r"\.(?:displayName|display_name)\b"
                   r"|\[\s*['\"]displayName['\"]\s*\]"
                   r"|\{[^{}]*\bdisplayName\b[^{}]*\}\s*=",
    "photoURL": r"\.(?:photoURL|photoUrl|photo_url)\b"
                r"|\[\s*['\"]photo(?:URL|Url)['\"]\s*\]"
                r"|\{[^{}]*\bphotoURL\b[^{}]*\}\s*=",
    "providerData": r"\.(?:providerData|provider_data|providerUserInfo)\b"
                    r"|\[\s*['\"](?:providerData|providerUserInfo)['\"]\s*\]",
    "phoneNumber": r"\.(?:phoneNumber|phone_number)\b"
                   r"|\[\s*['\"]phoneNumber['\"]\s*\]",
    "claims": r"\.(?:identities|picture)\b|request\.auth\.token\.\w+"
              r"|\bgetIdTokenResult\b",
    "verifyIdToken": r"\bverify_?[iI]d_?[tT]oken\b",
    "authRecord": r"\b(?:getUser|getUsers|getUserByEmail|getUserByPhoneNumber"
                  r"|getUserByProviderUid|listUsers|createUser|updateUser"
                  r"|importUsers|get_user|get_users|get_user_by_email"
                  r"|get_user_by_phone_number|list_users|create_user"
                  r"|update_user|import_users)\s*\("
                  r"|\baccounts:\w+|\bidentitytoolkit\b"
                  r"|\bonAuthStateChanged\b|\bonIdTokenChanged\b|\.currentUser\b"
                  r"|\bsignInWith(?:Popup|Redirect|Credential|CustomToken)\b"
                  r"|\bgetRedirectResult\b",
}
KINDS = tuple(READS)
_RX = {k: re.compile(v) for k, v in READS.items()}

# **拾ってはいけないもの。** GitHub の bot の名乗り（`git config user.email …` /
# `git -c user.email=…`）は Google の利用者の字ではない。ワークフローに11行ある
NOISE = re.compile(r"(?:git\s+config\s+|-c\s+)user\.email\b")

# ID トークンを開いてよい形。**取り出す名前を `{…}` で名指しして、uid と島の印だけ。**
# 島の印は、島が Admin SDK で自分で付けた custom claim（`tipTest` は応援所の試しの人）。
# Google が入れた欄（email・name・picture・firebase）はここに足さない
OPEN_SHAPE = re.compile(
    r"const\s*\{([^{}]*)\}\s*=\s*await\s+admin\.auth\(\)\.verifyIdToken\(")
OPEN_NAMES = {"uid", "tipTest"}
OPEN_HOME = "functions/src/idToken.ts"


def _open_ok(line: str) -> bool:
    m = OPEN_SHAPE.search(line)
    if not m:
        return False
    names = {x.strip() for x in m.group(1).split(",") if x.strip()}
    return "uid" in names and names <= OPEN_NAMES

# 行き先の札
PUB, FS, SELF, EXT, LOG, NONE = ("公開の面", "Firestore", "本人の画面",
                                 "外のサービス", "ログ", "どこへも")

# ---------------------------------------------------------------- 台帳
#
# `(ファイル, 札): (数, 何を読むか, どこへ行くか, 漏れるか)`。
# **漏れるかは「いま」の答え。** 直す前に漏れていた所は、決定の記録 0030 に数で残してある。
LEDGER = {
    # --- 島の口。ID トークンを開くのはここだけ
    ("functions/src/idToken.ts", "verifyIdToken"):
        (1, "ID トークンを開いて uid と島の印（tipTest）だけ取り出す。メール・表示名・写真は"
            "その場で捨てる",
         f"{NONE}（uid と印だけ返す。`islandApi.ts` の3か所と `tip.ts` の試しの人の印が使う）",
         "漏れない"),
    # --- 島の画面。Firebase の `User` が生まれる所
    ("site/lib/auth.tsx", "authRecord"):
        (5, "ログインの状態（onAuthStateChanged・currentUser・signInWith…・getRedirectResult）。"
            "読むのは uid と ID トークンだけ",
         f"{NONE}（uid と合言葉を口へ）", "漏れない"),
    # --- 管理の道具（Actions）。あやとの札を作るだけ
    ("python/admin/_owner.py", "authRecord"):
        (5, "サービスアカウントで作った札を identitytoolkit で ID トークンに替える。"
            "返事から読むのは idToken だけ",
         f"{NONE}（札は口へ。ログには出さない）", "漏れない"),
    ("python/admin/oauth_demo_flow.py", "authRecord"):
        (2, "審査の撮影で、案内鳥の uid の custom claim（customAttributes）だけを identitytoolkit で"
            "読み書きする（accounts:lookup・accounts:update）。メール・表示名・写真は読まない",
         f"{NONE}（印の有無と人数だけ。uid もログに出さない）", "漏れない"),
    # --- 試し（こしらえものの利用者）
    ("tools/fund/ownercheck.cjs", "verifyIdToken"):
        (1, "偽の verifyIdToken に差し替える（`{uid}` しか返さない）",
         f"{NONE}（手元の試し）", "漏れない"),
    ("tools/purge/purgecheck.cjs", "verifyIdToken"):
        (1, "偽の verifyIdToken に差し替える（`{uid}` しか返さない）",
         f"{NONE}（手元の試し）", "漏れない"),
    ("tools/sprites/asme.mjs", "authRecord"):
        (1, "撮るために identitytoolkit の返事を偽の利用者（a@example.com）で差し替える",
         f"{NONE}（この箱の中の撮影）", "漏れない"),
    ("tools/tip/tip_e2e.mjs", "authRecord"):
        (4, "試しの利用者を作って（表示名は決まった札）・在るか確かめて・"
            "札で入る。`/tip` の担当の持ち物",
         f"{FS}・Firebase Auth（試しの人だけ。終わると消す）", "漏れない"),
    ("tools/monthly_review/202612.template.html", "authRecord"):
        (2, "月末配信のコントローラーでログインしているかだけ見る",
         f"{NONE}（入っているか・いないか）", "漏れない"),
    ("tools/year_review/2026.template.html", "authRecord"):
        (2, "年越し配信の1年の振り返りのコントローラーで、ログインしているかだけ見る（月末配信と同じ形）",
         f"{NONE}（入っているか・いないか）", "漏れない"),
    ("tools/year_review/check.mjs", "authRecord"):
        (2, "検査のために、ログインの口を偽物（`{uid:'t'}` を返すだけ）に差し替える",
         f"{NONE}（この箱の中の検査）", "漏れない"),
    ("tools/monthly_review/202611.template.html", "authRecord"):
        (2, "月末配信のコントローラーでログインしているかだけ見る",
         f"{NONE}（入っているか・いないか）", "漏れない"),
    # --- 対象外: YouTube のチャットの名前（配信者・視聴者の公開のチャンネル名）
    ("functions/src/chatCapture.ts", "displayName"):
        (1, "対象外。YouTube のチャットの authorDetails.displayName",
         "streamChatMessages（チャットの名前）", "対象外"),
    ("functions/src/liveChat.ts", "displayName"):
        (1, "対象外。YouTube のチャットの authorDetails.displayName",
         "配信のチャットの読み", "対象外"),
    ("site/lib/youtubeChat.ts", "displayName"):
        (1, "対象外。YouTube のチャットの authorDetails.displayName",
         "配信画面のチャット", "対象外"),
    ("app/alertbox/connectors/YouTubeConnector.ts", "displayName"):
        (1, "対象外。YouTube のチャットの authorDetails.displayName",
         "投げ銭アラート", "対象外"),
    # --- 対象外: git の名乗り（Google のアカウントではない）
    ("tools/shorts/preview/branch.py", "email"):
        (1, "対象外。一時の置き場で commit するとき、共有の clone の git の設定 `user.email` を読んで"
            "GIT_AUTHOR_EMAIL / GIT_COMMITTER_EMAIL に渡す（Google のアカウントは読まない）",
         "commit の名乗り（共有の clone と同じ）", "対象外"),
}


# ---------------------------------------------------------------- 数える


def _strip_js(src: str) -> str:
    """注釈（`/* */` `//` `<!-- -->`）を落とす。**行の数は変えない。**"""
    keep_lines = lambda m: "\n" * m.group(0).count("\n")  # noqa: E731
    src = re.sub(r"/\*[\s\S]*?\*/", keep_lines, src)
    src = re.sub(r"<!--[\s\S]*?-->", keep_lines, src)
    # `https://` の `//` は注釈ではない（直前が `:`）
    return re.sub(r"(?<![:\\])//.*", "", src)


def _strip_hash(src: str) -> str:
    """yml / sh の `#` の注釈を落とす（行頭か空白のあと）。"""
    return re.sub(r"(?:^|(?<=\s))#.*", "", src, flags=re.M)


def _strip_py(src: str) -> str:
    """Python の注釈だけを落とす。**文字列（docstring も）は残す。**"""
    lines = src.splitlines(keepends=True)
    try:
        toks = list(tokenize.generate_tokens(io.StringIO(src).readline))
    except (tokenize.TokenError, IndentationError, SyntaxError):
        return src
    for t in reversed([t for t in toks if t.type == tokenize.COMMENT]):
        r, c = t.start
        lines[r - 1] = lines[r - 1][:c] + "\n"
    return "".join(lines)


def strip(rel: str, src: str) -> str:
    ext = os.path.splitext(rel)[1]
    if ext == ".py":
        return _strip_py(src)
    if ext in (".yml", ".yaml", ".sh"):
        return _strip_hash(src)
    return _strip_js(src)


def files(root: Path):
    """探す所のファイル（`ROOT` からの相対）。"""
    for r in ROOTS:
        p = root / r
        if p.is_file():
            yield r
            continue
        if not p.is_dir():
            continue
        for d, ds, fs in os.walk(p):
            # `.next-3130` など、`tools/build.sh` の書き出し先も外す（書き出した JS は字が潰れている）
            ds[:] = sorted(x for x in ds if x not in SKIP_DIRS
                           and not x.startswith(".next")
                           and not (Path(d).name == "functions" and x == "lib"))
            for f in sorted(fs):
                if os.path.splitext(f)[1] not in EXTS:
                    continue
                if "selftest" in f or ".test." in f:
                    continue
                yield str((Path(d) / f).relative_to(root))


def _count(rel: str, src: str):
    """1ファイルぶん。（`Counter{札: 数}`, ID トークンを開く行の形が合うかの一覧）"""
    got = Counter()
    opens = []
    for line in strip(rel, src).splitlines():
        line = NOISE.sub("", line)
        for k, rx in _RX.items():
            n = len(rx.findall(line))
            if n:
                got[k] += n
        if rel.startswith("functions/src/") and re.search(r"\bverifyIdToken\s*\(", line):
            opens.append(_open_ok(line))
    return got, opens


# いまのリポジトリを数えた結果。**対照は写したファイルだけ数え直す**（全部を7回読まない）
_BASE: dict = {}


def _base(root: Path) -> dict:
    if root not in _BASE:
        per = {}
        for rel in files(root):
            try:
                src = (root / rel).read_text(encoding="utf-8")
            except (UnicodeDecodeError, OSError):
                continue
            per[rel] = _count(rel, src)
        _BASE[root] = per
    return _BASE[root]


def scan(root: Path = REPO, overlay: dict | None = None):
    """読む所を数える。

    Args:
        root: リポジトリ
        overlay: `{相対パス: 中身}`。**対照はここで写しを食わせる**
            （リポジトリのファイルは1つも変えない）。`None` の中身はファイルが無いことにする

    Returns:
        （`Counter{(ファイル, 札): 数}`, ID トークンを開く所 `[(ファイル, 形が合うか)]`）
    """
    per = dict(_base(root))
    for rel, src in (overlay or {}).items():
        if src is None:
            per.pop(rel, None)
        else:
            per[rel] = _count(rel, src)
    got = Counter()
    opens = []
    for rel, (c, o) in per.items():
        for k, n in c.items():
            got[(rel, k)] += n
        opens += [(rel, ok) for ok in o]
    return got, opens


def judge(got: Counter, opens: list) -> list:
    """台帳と食い違う所を、1件1行の字で返す。**値は出さない**（数とファイル名だけ）。"""
    bad = []
    want = {k: v[0] for k, v in LEDGER.items()}
    for key in sorted(set(got) | set(want)):
        g, w = got.get(key, 0), want.get(key, 0)
        if g == w:
            continue
        f, k = key
        if w == 0:
            bad.append(f"台帳に無い読み: {f} の {k} が {g} か所")
        elif g > w:
            bad.append(f"増えた: {f} の {k} が 台帳 {w} → いま {g}")
        else:
            bad.append(f"台帳が古い: {f} の {k} が 台帳 {w} → いま {g}"
                       "（読む所が減ったなら台帳も減らす）")
    for f, ok in opens:
        if f != OPEN_HOME:
            bad.append(f"ID トークンを開く所が {OPEN_HOME} の外にある: {f}")
        elif not ok:
            bad.append(f"ID トークンを uid と島の印のほかも取り出す形で開いている: {f}")
    if not any(f == OPEN_HOME and ok for f, ok in opens):
        bad.append(f"ID トークンを開く1か所（{OPEN_HOME}）が見つからない")
    return bad


# ---------------------------------------------------------------- 対照


def _read(rel: str) -> str:
    return (REPO / rel).read_text(encoding="utf-8")


def _swap(rel: str, old: str, new: str) -> dict | None:
    src = _read(rel)
    if old not in src:
        return None
    return {rel: src.replace(old, new, 1)}


def controls() -> list:
    """`(名前, 写し, 赤くなってほしいか)`。写しが作れなければ写しは `None`。"""
    out = []
    out.append(("2. whoIs で合言葉を開き直して、表示名（t.name）を読む（前の形）", _swap(
        "functions/src/islandApi.ts",
        "const uid = await verifiedUid(m[1]);\n    const snap = await USERS.doc(uid).get();\n"
        "    const saved = snap.exists ? snap.data() ?? {} : {};",
        "const t = await admin.auth().verifyIdToken(m[1]);\n    const uid = t.uid;\n"
        "    const snap = await USERS.doc(uid).get();\n"
        "    const saved = {name: t.name, ...(snap.exists ? snap.data() ?? {} : {})};"), True))
    out.append(("2b. 開く1か所が、中身を丸ごと持つ", _swap(
        "functions/src/idToken.ts",
        "const {uid, tipTest} = await admin.auth().verifyIdToken(idToken);",
        "const t = await admin.auth().verifyIdToken(idToken);\n  const {uid, tipTest} = t;"),
        True))
    out.append(("2c. 開く1か所が、メールも取り出す", _swap(
        "functions/src/idToken.ts",
        "const {uid, tipTest} = await admin.auth().verifyIdToken(idToken);",
        "const {uid, tipTest, email} = await admin.auth().verifyIdToken(idToken);"),
        True))
    out.append(("3. 画面に fbUser.displayName を戻す", _swap(
        "site/lib/auth.tsx",
        'name: mine?.name || "名無しさん",',
        'name: mine?.name || (fbUser.displayName ?? "名無しさん"),'), True))
    out.append(("4. 新しいファイルで user.email を読む",
                {"site/lib/newthing.ts": "export const who = (user) => user.email;\n"},
                True))
    out.append(("5. 台帳に載っている読みを1つ消す", _swap(
        "functions/src/liveChat.ts", "authorDetails?.displayName", "authorDetails?.name"),
        True))
    out.append(("6. bot の名乗りと注釈の中の user.email は拾わない", {
        "tools/fake_noise.sh": 'git config user.email "bot@users.noreply.github.com"\n'
                               'git -c user.email=t@t commit -m x\n'
                               '# user.email は読まない\n',
        "site/lib/fake_noise.ts": "// user.email は読まない\n/* user.displayName も */\n"
                                  "const url = 'https://example.com//x';\n",
        "python/fake_noise.py": "x = 1  # user.email は読まない\n",
    }, False))
    return out


def table() -> str:
    """台帳を、PR に貼る Markdown の表にする。"""
    rows = ["| どこで読むか | 読み方 | 数 | 何を読むか | どこへ行くか | 漏れるか |",
            "| --- | --- | --- | --- | --- | --- |"]
    for (f, k), (n, what, to, leak) in LEDGER.items():
        rows.append(f"| `{f}` | `{k}` | {n} | {what} | {to} | {leak} |")
    return "\n".join(rows)


def main(argv: list) -> int:
    if "--table" in argv:
        print(table())
        return 0
    print("=== Google アカウントの字を読む所が、台帳に載った所だけか ===")
    got, opens = scan()
    if not got:
        print("✕ 読む所が1つも数えられませんでした（探す所が無いか、数え方が壊れている）")
        return 2
    bad = judge(got, opens)
    print(f"  数えた: {sum(got.values())} か所 / {len({f for f, _ in got})} ファイル"
          f"（台帳 {sum(v[0] for v in LEDGER.values())} か所）")
    print(f"  {'○' if not bad else '✕'} 台帳とぴったり合う")
    for b in bad:
        print(f"      ✕ {b}")
    leak = [k for k, v in LEDGER.items() if v[3] not in ("漏れない", "対象外")]
    print(f"  {'○' if not leak else '✕'} 台帳の中で漏れる所: {len(leak)}")

    print("\n[対照] 写しを食わせて、両側から当てる")
    failed = list(bad) + [f"漏れる所 {f} {k}" for f, k in leak]
    for name, over, want_red in controls():
        if over is None:
            print(f"  ✕ {name}: 写しが作れない（崩す字がファイルに無い）")
            failed.append(name)
            continue
        # 赤かどうかは**写しで増えた食い違い**で見る。いまのリポジトリが赤い日に、
        # 対照まで「赤いから効いている」の顔で通らないように
        red = bool(set(judge(*scan(overlay=over))) - set(bad))
        ok = red == want_red
        print(f"  {'○' if ok else '✕'} {name}: {'赤' if red else '緑'}")
        if not ok:
            failed.append(name)
    if failed:
        print(f"\n✕ 落ちた {len(failed)} 件")
        return 1
    print("\n○ 台帳とぴったり合い、対照も両側から当たった")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
