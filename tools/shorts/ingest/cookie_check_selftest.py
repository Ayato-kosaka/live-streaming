"""cookie_check.py の見張り。偽の Cookie の写しで、ログインの印を数え分けるか・値を出さないかを見る。

    python3 tools/shorts/ingest/cookie_check_selftest.py
"""
from __future__ import annotations

import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cookie_check as cc  # noqa: E402
import cookie_down as cd  # noqa: E402

SECRET = "zz-do-not-print-zz"


def row(domain: str, name: str, exp: int = 1900000000, http_only: bool = False) -> str:
    head = "#HttpOnly_" if http_only else ""
    return f"{head}{domain}\tTRUE\t/\tTRUE\t{exp}\t{name}\t{SECRET}"


def main() -> int:
    bad: list[str] = []
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "c.txt"
        # ログインしている写し（HttpOnly の行も数える）
        p.write_text("# Netscape HTTP Cookie File\n" + "\n".join([
            row(".youtube.com", "VISITOR_INFO1_LIVE"),
            row(".youtube.com", "SID", 1800000000),
            row(".youtube.com", "__Secure-3PSID", http_only=True),
            row(".youtube.com", "LOGIN_INFO", http_only=True),
            row(".youtube.com", "__Secure-3PAPISID"),
            row(".youtube.com", "HSID"), row(".youtube.com", "SSID"), row(".youtube.com", "APISID"),
            row(".google.com", "SID"),
        ]) + "\n")
        line, ok = cc.report(p, now=1700000000)
        if not ok or "7/10 種類" not in line or "認証に使う印 1/3" not in line:
            bad.append(f"ログインの写しを数え損ねた: {line}")
        if "2027-01-15" not in line:
            bad.append(f"いちばん早い期限を出していない: {line}")
        if SECRET in line:
            bad.append("値を出した")
        # ログアウトした写し（印が2種類だけ残る。認証の印は1つ。google.com の印は数えない）。
        # 2026-12-16 の Secret の形
        p.write_text("\n".join([row(".youtube.com", "VISITOR_INFO1_LIVE"), row(".youtube.com", "YSC"),
                                row(".youtube.com", "__Secure-3PSID", http_only=True),
                                row(".youtube.com", "__Secure-3PAPISID"),
                                row(".google.com", "SAPISID"), row(".google.com", "SID"),
                                row(".google.com", "HSID"), row(".google.com", "SSID")]) + "\n")
        line, ok = cc.report(p)
        if ok or "2/10 種類" not in line or "認証に使う印 1/3" not in line or "youtube.com の行 4" not in line:
            bad.append(f"ログアウトを見分けていない: {line}")
        # 切れた印
        p.write_text("\n".join(row(".youtube.com", n, 1600000000) for n in cc.LOGIN_NAMES) + "\n")
        line, ok = cc.report(p, now=1700000000)
        if "もう切れている" not in line:
            bad.append(f"切れた期限を言っていない: {line}")
        # 写しが無い
        line, ok = cc.report(Path(d) / "none.txt")
        if ok:
            bad.append("写しが無いのに印ありと言った")
        # --strict（毎晩の書き戻しの関所）: 欠けていれば 1、揃っていれば 0。付けなければいつも 0
        import contextlib, io
        def code(*args: str) -> int:
            with contextlib.redirect_stdout(io.StringIO()):
                return cc.main(["cookie_check.py", *args])
        p.write_text("\n".join(row(".youtube.com", n) for n in cc.LOGIN_NAMES) + "\n")
        if code("--strict", str(p)) != 0:
            bad.append("--strict: 揃った写しを書き戻させない")
        p.write_text(row(".youtube.com", "SID") + "\n")
        if code("--strict", str(p)) != 1:
            bad.append("--strict: 欠けた写しを書き戻させる")
        if code(str(p)) != 0:
            bad.append("--strict を付けないのに 0 以外を返した（取り込みの形が変わる）")
        if code("--strict", str(Path(d) / "none.txt")) != 1:
            bad.append("--strict: 写しが無いのに書き戻させる")
        # --live: 印が揃っていても、YouTube がログアウトと扱っていれば見分ける。見られなければ「不明」で止めない
        full = "\n".join(row(".youtube.com", n) for n in cc.LOGIN_NAMES) + "\n"
        p.write_text(full)
        def boom(_: Path) -> str:
            raise OSError(SECRET)
        cases = [('x "LOGGED_IN":true y', True), ('x "LOGGED_IN": false y', False), ("<html></html>", None)]
        for html, want in cases:
            line, got = cc.live_report(p, fetch=lambda _, h=html: h)
            if got is not want:
                bad.append(f"--live: {html!r} を {got} と読んだ")
        line, got = cc.live_report(p, fetch=boom)
        if got is not None or "不明" not in line or SECRET in line:
            bad.append(f"--live: 見られなかったときの扱いが違う: {line}")
        real = cc.fetch_home
        try:
            for html, want in (('"LOGGED_IN":true', 0), ('"LOGGED_IN":false', 1), ("", 0)):
                cc.fetch_home = lambda _, h=html: h
                if code("--strict", "--live", str(p)) != want:
                    bad.append(f"--strict --live: {html!r} の終了コードが {want} でない")
            cc.fetch_home = lambda _: '"LOGGED_IN":false'
            if code("--live", str(p)) != 0:
                bad.append("--live だけで 0 以外を返した（取り込みの形が変わる）")
        finally:
            cc.fetch_home = real
        if p.read_text() != full:
            bad.append("--live: Cookie の写しを書き換えた")
    # cookie_down: 同じ1本を開け閉めする。ほかの ingest-down（Doneru）と PR には触らない
    def iss(n: int, state: str, body: str = cd.MARK, **kw) -> dict:
        return {"number": n, "state": state, "body": body, **kw}
    other = [iss(1, "open", "<!-- ingest-down -->"), iss(9, "open", pull_request={})]
    for issues, what, want in (
        (other, "down", ("create", None)), (other, "up", ("none", None)),
        (other + [iss(2, "closed"), iss(3, "closed")], "down", ("reopen", 3)),
        (other + [iss(2, "closed"), iss(4, "open")], "down", ("none", 4)),
        (other + [iss(4, "open")], "up", ("close", 4)),
        (other + [iss(4, "closed")], "up", ("none", None)),
    ):
        if cd.plan(issues, what) != want:
            bad.append(f"cookie_down {what}: {cd.plan(issues, what)} でなく {want} のはず")
    for b in bad:
        print("NG", b)
    print("cookie_check: " + ("OK" if not bad else f"{len(bad)} 件落ちた"))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
