#!/usr/bin/env python3
"""映像の口の診断（Actions の中だけ）。動画ごと・口ごとに、どの形式が読めるかを1行で出す。URL と Cookie は出さない。

    python3 tools/thumbs/probe.py <動画ID…>
"""
import json, subprocess, sys, urllib.error, urllib.parse, urllib.request
import frames


def hit(url, head, rng):
    try: return urllib.request.urlopen(urllib.request.Request(url, headers={**head, **({"Range": rng} if rng else {})}), timeout=20).status
    except urllib.error.HTTPError as e: return e.code
    except OSError as e: return type(e).__name__


def one(C, vid, client):
    p = subprocess.run([a for a in C.base_args(client) if a != "--no-warnings"] + ["--skip-download", "-J", C.source_url(vid)], capture_output=True, text=True, timeout=150)
    warn = [l[:150] for l in p.stderr.splitlines() if "http" not in l][:4]
    if p.returncode: return f"{vid} {client}: 出ない {warn or p.stderr[-150:]}"
    d = json.loads(p.stdout); out = []
    for f in d["formats"]:
        if f.get("vcodec") in (None, "none") or (f.get("height") or 0) not in (360, 720, 1080): continue
        u = f["url"]; q = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(u).query)); h = f.get("http_headers") or {}
        out.append(f"{f['format_id']}/{f['protocol']}{'/pot' if 'pot' in q or '/pot/' in u else ''}{'/c=' + q['c'] if 'c' in q else ''}={hit(u, h, 'bytes=0-1023')},{hit(u, h, None) if 'm3u8' in f['protocol'] else hit(u, h, 'bytes=0-')}")
    return f"{vid} {client}: {d.get('live_status')} {d.get('availability')} | " + " ".join(out[:14]) + (f" | 注意 {warn}" if warn else "")


def alt(C, vid, args, ck=True):
    """断られた URL を、URL に書いてある予備の配信サーバーで試す。取り方を変えた一覧も出す"""
    import os
    b = C.base_args("default"); i = b.index("youtube:player_client=default"); b[i] = "youtube:" + args
    if not ck and "--cookies" in b: j = b.index("--cookies"); del b[j:j + 2]
    p = subprocess.run(b + ["--skip-download", "-J", C.source_url(vid)], capture_output=True, text=True, timeout=150)
    if p.returncode: return f"{vid} {args} ck={ck}: 出ない {p.stderr.strip().splitlines()[-1][:110] if p.stderr.strip() else ''}"
    out = []
    for f in json.loads(p.stdout)["formats"]:
        if f.get("vcodec") in (None, "none"): continue
        u = f["url"]; s = urllib.parse.urlsplit(u); q = dict(urllib.parse.parse_qsl(s.query)); h = f.get("http_headers") or {}
        r = [hit(u, h, "bytes=0-1023")]; node = s.netloc.split("---")[-1].split(".")[0]
        if "m3u8" not in f["protocol"]:
            for mn in q.get("mn", "").split(","):
                for n in {q.get("fvip", "1"), s.netloc.split("---")[0].lstrip("r")}:
                    r.append(f"{mn[-6:]}:{hit(urllib.parse.urlunsplit(s._replace(netloc=f'rr{n}---{mn}.googlevideo.com')), h, 'bytes=0-1023')}")
        out.append(f"{f['format_id']}/{f['protocol'][:5]}@{node[-6:]}={r}")
    return f"{vid} {args} ck={ck}: {len(out)}形式 " + " ".join(out[:3] + out[-3:])


if __name__ == "__main__":
    C = frames.clip()
    for v in sys.argv[1:]:
        for a, ck in (("player_client=default", 1), ("player_client=tv_downgraded", 1), ("player_client=web_safari;formats=missing_pot", 1), ("player_client=web;formats=missing_pot", 1), ("player_client=web_creator", 1),
                      ("player_client=tv_simply", 0), ("player_client=android_vr", 0), ("player_client=tv", 0), ("player_client=web_embedded", 0)):
            try: print(alt(C, v, a, bool(ck)), flush=True)
            except Exception as e: print(v, a, type(e).__name__, str(e)[:80], flush=True)
